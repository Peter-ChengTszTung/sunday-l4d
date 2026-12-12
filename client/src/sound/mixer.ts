/** User trim belongs before each strip's split to the dry and reflection
 * paths. Changing the bed level must never cancel a scripted fade or duck. */
export const strips = ['master', 'music', 'environment', 'effects', 'radio', 'interface'] as const;
export type Strip = (typeof strips)[number];
export type Levels = Record<Strip, number>;
const key = 'chibi.mix.1';
const clamp = (x: number) => Math.max(0, Math.min(1, x));

export function levels(saved?: Partial<Levels>): Levels {
  const v = {} as Levels;
  for (const k of strips) {
    const n = saved?.[k];
    v[k] = typeof n === 'number' && Number.isFinite(n) ? clamp(n) : 1;
  }
  return v;
}
function read() {
  try {
    return levels(JSON.parse(localStorage.getItem(key) ?? '{}'));
  } catch {
    return levels();
  }
}
export class Mixer {
  readonly levels = read();
  private muted = false;
  private readonly inputs: { strip: Strip; node: GainNode; scale: number }[] = [];
  private value(strip: Strip, scale: number) {
    return this.muted && strip === 'master' ? 0 : scale * this.levels[strip] ** 2;
  }
  private apply(strip: Strip) {
    for (const e of this.inputs)
      if (e.strip === strip) {
        const p = e.node.gain,
          t = e.node.context.currentTime;
        p.cancelScheduledValues(t);
        p.setValueAtTime(p.value, t);
        p.linearRampToValueAtTime(this.value(strip, e.scale), t + 0.018);
      }
  }
  set(strip: Strip, volume: number) {
    if (!strips.includes(strip) || !Number.isFinite(volume)) return;
    this.levels[strip] = clamp(volume);
    this.apply(strip);
    try {
      localStorage.setItem(key, JSON.stringify(this.levels));
    } catch {
      /* storage blocked */
    }
  }
  mute(on: boolean) {
    this.muted = on;
    this.apply('master');
  }
  bind(c: AudioContext, strip: Strip, to?: AudioNode, scale = 1) {
    const node = c.createGain();
    node.gain.value = this.value(strip, scale);
    if (to) node.connect(to);
    this.inputs.push({ strip, node, scale });
    return node;
  }
  detach() {
    this.inputs.length = 0;
  }
}

/** Soft overload ceiling at the final output, after the slow compressor.
 * Oversample only this stereo transfer. Quiet and medium signals are linear. */
export function ceiling(c: AudioContext) {
  const n = c.createWaveShaper();
  const curve = new Float32Array(4097);
  for (let i = 0; i < curve.length; i++) {
    const x = i / 2048 - 1,
      a = Math.abs(x);
    curve[i] = Math.sign(x) * (a <= 0.64 ? a : 0.64 + 0.16 * Math.tanh((a - 0.64) / 0.16));
  }
  n.curve = curve;
  n.oversample = '2x';
  return n;
}
