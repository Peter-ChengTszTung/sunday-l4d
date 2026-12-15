/** Offline-in-miniature synthesis for transient foley and creature calls.
 * Use a fixed render rate so filters and seeds give the same take on a
 * 44.1 or 48 kHz device. Web Audio resamples on playback. All times in s. */
import { hashSound, randomStream } from './random';
export const rate = 32000;
export const tau = Math.PI * 2;
const { min, max, exp, sin, cos, abs, round, sqrt } = Math;
export const clip = (n: number, lo = 0, hi = 1) => min(hi, max(lo, n));

export interface Recipe {
  name: string;
  variants: number;
  seconds: number;
  render: (take: Take, variant: number) => void;
  /** Drive before the smooth saturation stage. */
  drive?: number;
  /** High-pass corner. */
  bass?: number;
}

/** Resonant bandpass, unity gain at centre. Coefficients may move between
 * voiced frames. Direct form with explicit histories makes glides stable. */
export class Band {
  private x = 0;
  private x2 = 0;
  private y = 0;
  private y2 = 0;
  private a = 0;
  private b = 0;
  private g = 0;
  set(hz: number, q: number) {
    const w = (tau * clip(hz, 24, rate * 0.45)) / rate;
    const alpha = sin(w) / max(0.34, 2 * q),
      k = 1 / (1 + alpha);
    this.a = 2 * cos(w) * k;
    this.b = (alpha - 1) * k;
    this.g = alpha * k;
    return this;
  }
  tick(v: number) {
    const z = this.g * (v - this.x2) + this.a * this.y + this.b * this.y2;
    this.x2 = this.x;
    this.x = v;
    this.y2 = this.y;
    this.y = z;
    return z;
  }
  /** Equal RMS for unit variance input noise across resonance and pitch. */
  scale() {
    return 1 / sqrt(max(0.0001, this.g));
  }
}
export class Take {
  readonly pcm: Float32Array<ArrayBuffer>;
  readonly random: () => number;
  constructor(
    readonly seconds: number,
    seed: number,
  ) {
    this.pcm = new Float32Array(Math.ceil(seconds * rate));
    this.random = randomStream(seed);
  }
  range(a: number, b: number) {
    return a + (b - a) * this.random();
  }
  /** Sliding, decaying, band-limited turbulence or a short grain. Tilt
   * the centre, preserve the punch while the high frequencies die away. */
  dust(
    start: number,
    seconds: number,
    gain: number,
    hz: number,
    q = 0.65,
    attack = 0.001,
    end = hz,
    tail = 5.4,
  ) {
    const b = new Band().set(hz, q);
    const o = round(start * rate),
      n = round(seconds * rate),
      limit = min(n, this.pcm.length - o);
    const a = max(1, round(attack * rate)),
      inv = 1 / a,
      release = exp(-tail / max(1, n - a));
    const rand = this.random,
      level = gain * b.scale() * 0.92;
    let amp = 1;
    for (let i = 0; i < limit; i++) {
      if (end !== hz && (i & 63) === 0) b.set(hz + ((end - hz) * i) / n, q);
      const f = i < a ? i * inv : (amp *= release);
      this.pcm[i + o] += b.tick(rand() + rand() - 1) * level * f * min(1, (limit - i) * 0.021);
    }
  }
  /** A damped mechanical mode. The drop in frequency from elastic contact
   * is concentrated at the beginning, so it settles instead of whistling. */
  ring(
    start: number,
    seconds: number,
    gain: number,
    hz: number,
    end = hz,
    attack = 0.0008,
    tail = 6.5,
    phase = 0,
  ) {
    const o = round(start * rate),
      n = round(seconds * rate),
      limit = min(n, this.pcm.length - o);
    const a = max(1, round(attack * rate)),
      inv = 1 / a,
      release = exp(-tail / max(1, n - a));
    let amp = gain,
      delta = ((hz - end) * tau) / rate;
    const w = (end * tau) / rate,
      k = exp(-13 / n);
    for (let i = 0; i < limit; i++) {
      const f = i < a ? i * inv : 1;
      this.pcm[o + i] += sin(phase) * amp * f * min(1, (limit - i) * 0.027);
      phase += w + delta;
      delta *= k;
      if (i >= a) amp *= release;
    }
  }
  /** Natural resonances share the same impulse, detuned independently. */
  modes(start: number, seconds: number, gain: number, hz: readonly number[], spread = 0.022) {
    const step = this.range(0.96, 1.04);
    for (let i = 0; i < hz.length; i++) {
      const f = hz[i] * step * this.range(1 - spread, 1 + spread);
      this.ring(
        start + this.range(0, 0.0005),
        (seconds * this.range(0.81, 1.17)) / (1 + 0.115 * i),
        (gain * this.range(0.57, 1.12)) / (1 + 0.346 * i),
        f,
        f,
        0.00048,
        6.4,
        this.range(-1.32, 1.32),
      );
    }
  }
  /** Remove subsonic content, soften outliers and peak match takes.
   * Volume between actions is intentionally set at the event, outside this pass. */
  finish(drive = 1.14, bass = 34) {
    const p = this.pcm,
      n = p.length,
      dcRate = 1 - exp((-tau * bass) / rate);
    // Asymmetric airflow can regain a DC offset after soft saturation.
    // A final subsonic high-pass keeps repeated cues centred.
    const servo = 1 - exp((-tau * 19) / rate);
    let bias = 0,
      dc = 0,
      peak = 0;
    for (let i = 0; i < n; i++) {
      dc += (p[i] - dc) * dcRate;
      const z = (p[i] - dc) * drive;
      const voiced = z / sqrt(1 + z * z);
      bias += (voiced - bias) * servo;
      const v = (voiced - bias) * min(1, i / 11, (n - i - 1) / 134);
      p[i] = v;
      peak = max(peak, abs(v));
    }
    if (!(peak > 0.00001) || !Number.isFinite(peak)) throw Error('Invalid synthesised take');
    const amount = 0.94 / peak;
    for (let i = 0; i < n; i++) p[i] *= amount;
    return p;
  }
}

export function synthesize(recipe: Recipe, variant: number) {
  const t = new Take(recipe.seconds, hashSound(recipe.name + '@' + variant));
  recipe.render(t, variant);
  return t.finish(recipe.drive, recipe.bass);
}
