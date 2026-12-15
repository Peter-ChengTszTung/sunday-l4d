// Reuse the generated vocal take as the animation track. The pass runs once
// per short, mono phrase, before Web Audio acquires the buffer. The track
// holds no AudioNodes and the weak cache follows the PCM bank's eviction.
const Hz = 80;
type Sample = Pick<AudioBuffer, 'getChannelData' | 'sampleRate'>;
const contours = new WeakMap<Sample, Float32Array>();
const { min, max, round, exp, sqrt } = Math;

export function envelope(pcm: Float32Array, sampleRate: number) {
  const out = new Float32Array(Math.ceil((pcm.length * Hz) / sampleRate) + 1);
  // A fricative or a radio click can be very loud with the jaw closed.
  // Follow voiced energy below the upper formants, in 12.5 ms windows.
  const k = 1 - exp((-2 * Math.PI * 1160) / sampleRate);
  let p = 0,
    low = 0,
    peak = 0;
  for (let i = 1; i < out.length; i++) {
    const start = p;
    let energy = 0;
    const end = min(pcm.length, round((i * sampleRate) / Hz));
    for (; p < end; p++) {
      low += (pcm[p] - low) * k;
      energy += low * low;
    }
    out[i] = sqrt(energy / max(1, p - start));
    peak = max(peak, out[i]);
  }
  const scale = 1 / max(0.02, peak);
  // Subtract the breath floor before interpolating across glottal pulses.
  for (let i = out.length - 1; i > 0; i--)
    out[i] = min(1, max(0, ((out[i] * 0.51 + out[i - 1] * 0.49) * scale - 0.097) * 1.39));
  return out;
}

export class Reading {
  private index = 0;
  private readonly phrases: { t: number; speed: number; values: Float32Array }[] = [];
  constructor(readonly who: string) {}
  cue(buffer: Sample, time: number, rate: number) {
    let track = contours.get(buffer);
    if (!track) {
      track = envelope(buffer.getChannelData(0), buffer.sampleRate);
      contours.set(buffer, track);
    }
    this.phrases.push({ t: time, speed: rate * Hz, values: track });
  }
  at(now: number) {
    // Allow time for the muscle filter and image scanout, including a
    // brief anticipatory opening before the first audible vowel.
    while (this.index < this.phrases.length) {
      const { t, speed, values } = this.phrases[this.index];
      const x = (now + 0.049 - t) * speed;
      if (x < 0) return 0;
      if (x < values.length - 1) {
        const k = Math.floor(x);
        return values[k] + (values[k + 1] - values[k]) * (x - k);
      }
      this.index++;
    }
    return 0;
  }
}
