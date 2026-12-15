/** Procedural late field, listener-space early reflections and a moving
 * binaural direct path. All distances in metres and time in seconds. */
import { randomStream } from './random';

export const soundSpeed = 343;
export const range = 28;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export type Room = 'street' | 'room' | 'tunnel';
const tails = {
  // Delay to the first diffuse energy, RT60, initial HF rolloff, close pulses.
  street: { delay: 0.061, decay: 2.18, cut: 3150, slaps: [0.087, 0.143, 0.219, 0.378, 0.45] },
  room: { delay: 0.022, decay: 1.04, cut: 8700, slaps: [0.039, 0.057, 0.084, 0.117] },
  tunnel: {
    delay: 0.035,
    decay: 3.39,
    cut: 4290,
    slaps: [0.104, 0.21, 0.315, 0.419, 0.522, 0.627, 0.73, 0.837],
  },
};
/** Late energy gets denser and loses treble faster than bass. Each
 * channel is independently generated and energy matched at every rate. */
export function diffuse(field: Room, sr: number, channel: number) {
  const { delay, decay, cut, slaps } = tails[field],
    noise = randomStream((cut + 7343) * (channel + 31));
  const samples = new Float32Array(Math.ceil(sr * (delay + decay)));
  let lp = 0,
    body = 0,
    dc = 0;
  const low = 1 - Math.exp((-2 * Math.PI * 475) / sr),
    high = 1 - Math.exp((-2 * Math.PI * 99) / sr);
  for (let i = Math.round(delay * sr); i < samples.length; i++) {
    const t = i / sr - delay,
      u = t / decay,
      density = Math.min(1, 0.15 + t * 9);
    const v = noise() < density ? noise() * 2 - 1 : 0;
    const alpha = 1 - Math.exp((-2 * Math.PI * cut * (1 - 0.8 * u)) / sr);
    lp += alpha * (v - lp);
    body += low * (lp - body);
    dc += high * (body - dc);
    samples[i] =
      ((lp - body) * Math.exp(-10.7 * u) + (body - dc) * 1.48 * Math.exp(-6.91 * u)) *
      clamp(t / 0.017);
  }
  // Distinct scattered clusters of reflections. Preserve irregular side
  // differences. Only the underpass has a regular flutter period.
  for (let j = 0; j < slaps.length; j++) {
    const time = slaps[j] + (channel ? 1 : -1) * (j % 2 ? -0.003 : 0.002);
    let y = 0;
    const amplitude =
      (field === 'street' ? 1.7 : field === 'tunnel' ? 1.23 : 1.0) * Math.exp(-0.34 * j);
    for (let i = Math.floor(time * sr), end = i + Math.floor(sr * 0.021); i < end; i++) {
      const t = i / sr - time;
      y += 0.53 * (noise() * 2 - 1 - y);
      samples[i] += y * amplitude * Math.exp(-t * 290);
    }
  }
  let e = 0;
  for (const v of samples) e += v * v;
  const scale = 0.865 / Math.sqrt(e);
  for (let i = 0; i < samples.length; i++) samples[i] *= scale;
  return samples;
}
export function impulse(c: AudioContext, field: Room) {
  const a = diffuse(field, c.sampleRate, 0);
  const b = c.createBuffer(2, a.length, c.sampleRate);
  b.copyToChannel(a, 0);
  b.copyToChannel(diffuse(field, c.sampleRate, 1), 1);
  return b;
}

export interface ListenerPose {
  x: number;
  z: number;
  y?: number;
  fx: number;
  fz: number;
  indoor: boolean;
}
export type RoomProbe = (dx: number, dy: number, dz: number) => number;
type Blocked = (x: number, z: number, y: number | null) => boolean;
type Vector = readonly [number, number, number];

const axes: Vector[] = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 0, 1],
  [0, 0, -1],
  [0, 1, 0],
  [0, -1, 0],
];
export function returnPath(axis: Vector, d: number, l: ListenerPose) {
  const [x, y, z] = axis;
  const wall = clamp(Number.isFinite(d) ? d : range, 0.24, range);
  const delay = clamp((2 * wall + 0.42) / soundSpeed, 0.004, 0.172);
  const pan = y === 0 ? clamp((-x * l.fz + z * l.fx) * 0.86, -0.86, 0.86) : y * 0.15;
  const gain = wall >= range ? 0 : (y < 0 ? 0.3 : l.indoor ? 0.66 : 0.51) / (1 + 0.182 * wall);
  return { delay, pan, gain };
}
function target(p: AudioParam, v: number, now: number, smooth: number) {
  if (!Number.isFinite(v)) return;
  if (smooth > 0) p.setTargetAtTime(v, now, smooth);
  else p.value = v;
}

/** A pair of fixed taps per return. Crossfade at room edges without
 * dragging the delay head (which sweeps in pitch or clicks at a door). */
class Return {
  private taps: { g: GainNode; d: DelayNode }[] = [];
  private p: StereoPannerNode;
  private current = 0;
  private time = -1;
  constructor(
    c: AudioContext,
    from: AudioNode,
    to: AudioNode,
    readonly axis: Vector,
  ) {
    this.p = c.createStereoPanner();
    this.p.connect(to);
    for (let i = 0; i < 2; i++) {
      const g = c.createGain(),
        d = c.createDelay(0.18);
      g.gain.value = 0;
      from.connect(d).connect(g).connect(this.p);
      this.taps.push({ g, d });
    }
  }
  tick(l: ListenerPose, d: number, now: number) {
    const { delay, pan, gain } = returnPath(this.axis, d, l);
    target(this.p.pan, pan, now, this.time < 0 ? 0 : 0.046);
    if (Math.abs(this.time - delay) > 0.0035) {
      target(this.taps[this.current].g.gain, 0, now, 0.019);
      this.current = 1 - this.current;
      this.taps[this.current].d.delayTime.setValueAtTime(delay, now);
      this.time = delay;
    }
    target(this.taps[this.current].g.gain, gain, now, 0.023);
  }
}

export interface Placement {
  pos: readonly [number, number];
  y: number | null;
  reach: number;
  wet: number;
  occlude: boolean;
}
/** Delay for the far ear of a spherical head, followed by a broad high
 * shelf there. Keep the bass centred enough to survive a mono downmix. */
export function earPath(lateral: number, side: number, behind: number) {
  const s = clamp(lateral, -1, 1) * side,
    far = Math.max(-s, 0);
  return {
    delay: (0.0875 * (Math.asin(far) + far)) / soundSpeed,
    tilt: -14.2 * far - 3.3 * behind,
    gain: Math.sqrt(0.5 + 0.364 * s),
  };
}
export function sourcePath(l: ListenerPose, source: Placement, blocked: boolean) {
  const { pos, y, reach, wet } = source;
  const x = pos[0] - l.x,
    z = pos[1] - l.z,
    dy = y === null ? 0 : y - (l.y ?? 0);
  const d = Math.sqrt(x * x + z * z + dy * dy),
    inv = 1 / Math.max(0.88, d);
  const front = clamp((x * l.fx + z * l.fz) * inv, -1, 1) || 0;
  const lateral = clamp((-x * l.fz + z * l.fx) * inv, -1, 1) || 0;
  const behind = Math.max(0, -front);
  const a = 1 / (1 + (d / (9 * reach)) ** 2);
  const throughFloor = blocked && Math.abs(dy) > 2.9;
  const roll = blocked
    ? throughFloor
      ? 490
      : 925
    : Math.max(1030, 19300 * Math.exp(-d / (36 * Math.sqrt(reach))));
  const cutoff = roll * (1 - 0.47 * behind) * (1 - 0.24 * clamp(Math.abs(dy) * inv));
  return {
    d,
    lateral,
    behind,
    cutoff,
    travel: Math.min(0.091, d / soundSpeed),
    gain: a * (blocked ? (throughFloor ? 0.235 : 0.417) : 1),
    send: Math.sqrt(a) * wet * (blocked ? 0.69 : 1),
  };
}

type Ear = { side: number; delay: DelayNode; shade: BiquadFilterNode; gain: GainNode };
export interface Routing {
  dry: AudioNode;
  wet: AudioNode;
}
/** Multiple components of one event (body, crack and grit) share one
 * spatial path. The path keeps turning with the camera during long calls. */
export class PointSource {
  // A long ally action follows the interpolated network target. Short
  // transients keep the position they had at the instant of emission.
  actor?: { tx: number; ty: number; tz: number };
  readonly input: BiquadFilterNode;
  readonly outlets: readonly AudioNode[];
  private send: GainNode;
  private direct: GainNode;
  private ears?: Ear[];
  private pan?: StereoPannerNode;
  private travel: DelayNode;
  private checkAt = -1;
  private obstructed = false;
  private voices = 0;
  constructor(
    c: AudioContext,
    private placement: Placement,
    route: Routing,
    detailed: boolean,
    private live: Set<PointSource>,
  ) {
    const input = (this.input = c.createBiquadFilter());
    input.type = 'lowpass';
    input.Q.value = -2;
    input.channelCount = 1;
    input.channelCountMode = 'explicit';
    const travel = (this.travel = c.createDelay(0.1));
    const dry = (this.direct = c.createGain()),
      send = (this.send = c.createGain());
    input.connect(travel).connect(dry);
    travel.connect(send).connect(route.wet);
    if (!detailed) {
      this.pan = c.createStereoPanner();
      dry.connect(this.pan).connect(route.dry);
      this.outlets = [this.pan, send];
      return;
    }
    const merge = c.createChannelMerger(2);
    merge.connect(route.dry);
    this.outlets = [merge, send];
    this.ears = [-1, 1].map((side, i) => {
      const shade = c.createBiquadFilter(),
        delay = c.createDelay(0.002),
        gain = c.createGain();
      shade.type = 'highshelf';
      shade.frequency.value = 1830;
      dry.connect(shade).connect(delay).connect(gain);
      gain.connect(merge, 0, i);
      return { side, delay, shade, gain };
    });
  }
  hold() {
    if (++this.voices === 1) this.live.add(this);
  }
  release() {
    // VoiceTails retains both outputs until sound has passed through the ear delays.
    if (--this.voices === 0) this.live.delete(this);
  }
  tick(l: ListenerPose, now: number, test: Blocked | null, initial = false) {
    const s = this.placement;
    if (this.actor) {
      s.pos = [this.actor.tx, this.actor.tz];
      s.y = this.actor.ty;
    }
    if (now >= this.checkAt && s.occlude) {
      this.checkAt = now + 0.162;
      const dx = s.pos[0] - l.x,
        dz = s.pos[1] - l.z;
      this.obstructed =
        !!test &&
        (dx * dx + dz * dz > 1.4 || Math.abs((s.y ?? 0) - (l.y ?? 0)) > 2.9) &&
        test(s.pos[0], s.pos[1], s.y);
    }
    const path = sourcePath(l, s, this.obstructed),
      tc = initial ? 0 : 0.035;
    if (!Number.isFinite(path.d)) return;
    // Travel is fixed at emission, ear asymmetry follows head rotation.
    if (initial) this.travel.delayTime.value = path.travel;
    target(
      this.input.frequency,
      Math.min(this.input.context.sampleRate * 0.47, path.cutoff),
      now,
      tc,
    );
    target(this.direct.gain, path.gain, now, tc);
    target(this.send.gain, path.send, now, tc);
    if (this.pan) target(this.pan.pan, path.lateral * 0.86, now, tc);
    if (this.ears)
      for (const e of this.ears) {
        const p = earPath(path.lateral, e.side, path.behind);
        target(e.gain.gain, p.gain, now, tc);
        target(e.shade.gain, p.tilt, now, tc);
        target(e.delay.delayTime, p.delay, now, tc);
      }
  }
}

export class Soundfield {
  readonly live = new Set<PointSource>();
  private surfaces: Return[];
  private distances = axes.map(() => range);
  private updateAt = -1;
  private sampleAt = -1;
  private room?: boolean;
  constructor(
    private c: AudioContext,
    from: AudioNode,
    to: AudioNode,
  ) {
    // The shared, sanitised wet feed approximates early returns at the
    // listener. Late convolution is a parallel path. Downmix before pan.
    const wall = c.createBiquadFilter();
    wall.type = 'lowpass';
    wall.Q.value = -3;
    wall.channelCount = 1;
    wall.channelCountMode = 'explicit';
    wall.frequency.value = 6020;
    from.connect(wall);
    this.surfaces = axes.map((axis) => new Return(c, wall, to, axis));
  }
  voice(
    l: ListenerPose,
    p: Placement,
    d: number,
    test: Blocked | null,
    route: Routing,
    important: boolean,
  ) {
    const detailed = this.live.size < 16 && (d < 23 || important);
    const src = new PointSource(this.c, p, route, detailed, this.live);
    src.tick(l, this.c.currentTime, test, true);
    return src;
  }
  update(l: ListenerPose, test: Blocked | null, probe: RoomProbe | null) {
    const now = this.c.currentTime;
    if (now < this.updateAt || !Number.isFinite(l.x + l.z + (l.y ?? 0) + l.fx + l.fz)) return;
    this.updateAt = now + 0.045;
    for (const s of this.live) s.tick(l, now, test);
    if (now >= this.sampleAt || this.room !== l.indoor) {
      this.room = l.indoor;
      this.sampleAt = now + 0.143;
      for (let i = 0; i < axes.length; i++) {
        this.distances[i] = probe?.(...axes[i]) ?? (l.indoor ? 3 : range);
      }
    }
    for (let i = 0; i < this.surfaces.length; i++) this.surfaces[i].tick(l, this.distances[i], now);
  }
}
