/** Speech-free performance synthesis. A source-filter voice with separate
 * controls for larynx effort, articulation, turbulence and emotional contour.
 * Each control point is in time/pressure, not a pitched note in a scale. */
import { Band, clip, rate, tau, type Take, type Recipe } from './pcm';
const { min, max, abs, sin, PI, round, sqrt } = Math;
type Shape = readonly [
  time: number,
  effort: number,
  foldHz: number,
  opening: number,
  front: number,
  aspiration: number,
];
interface Texture {
  rough: number;
  length: number;
  pitch: number;
  wobble: number;
  vibrato: number;
  wet: number;
}
const lerp = (x: number, y: number, v: number) => x + (y - x) * v;
const sm = (v: number) => v * v * (3 - 2 * v);

/** Slow, irregular variations in muscle tension and airflow. Never repeat
 * an LFO for both pitch and level, or use per-sample jitter as a vibrato. */
class Drift {
  from = 0;
  to = 0;
  t = 1;
  speed = 0;
  constructor(
    private random: () => number,
    private frequency: number,
  ) {}
  tick() {
    if (this.t >= 1) {
      this.t -= 1;
      this.from = this.to;
      this.to = this.random() * 2 - 1;
      this.speed = (this.frequency * (0.67 + 0.81 * this.random()) * 32) / rate;
    }
    const y = lerp(this.from, this.to, sm(this.t));
    this.t += this.speed;
    return y;
  }
}

/** Unit flow derivative. Longer, softer opening and a much faster closure
 * for a pressed voice. Pulse length, shape and amplitude vary from cycle
 * to cycle. Alternating closures model period doubling in a distressed fold. */
class Fold {
  phase = 1;
  private amplitude = 0;
  private odd = 1;
  private rise = 0.44;
  private shut = 0.21;
  private jitter = 1;
  private noise = 0;
  gate = 0;
  constructor(private random: () => number) {}
  tick(f0: number, air: number, rough: number, force: number, tremor: number) {
    if (this.phase >= 1) {
      this.phase -= 1;
      this.odd = -this.odd;
      const rnd = this.random;
      const fry = clip((130 - f0) / 100 + rough * 0.35);
      this.jitter = 1 + (rnd() + rnd() - 1) * (0.009 + 0.111 * rough + 0.059 * fry);
      this.rise = 0.356 + 0.114 * air + 0.065 * (rnd() - 0.5);
      this.shut = 0.087 + 0.172 * air + 0.044 * (1 - force) + 0.04 * rnd();
      const irregular = rough * (0.42 + 0.55 * fry);
      this.amplitude =
        (1 + this.odd * irregular * (0.35 + 0.21 * tremor)) *
        (1 + (rnd() - 0.5) * (0.091 + 0.49 * rough));
      if (rnd() < irregular * 0.115) this.amplitude *= 0.19;
    }
    const t = this.phase;
    this.phase += (f0 * this.jitter) / rate;
    const a = this.rise,
      b = this.shut;
    const u = (t - a) / b;
    this.gate = clip(1 - abs(u) * 0.68);
    const wave = t < a ? (b / a) * sin((PI * t) / a) : u < 1 ? -sin(PI * u) : 0;
    // A little glottal return after closure changes the spectral tilt.
    this.noise += (wave - this.noise) * (0.39 + 0.39 * force);
    return (wave + 0.42 * this.noise) * this.amplitude;
  }
}

function utter(
  t: Take,
  at: number,
  duration: number,
  level: number,
  skin: Texture,
  shape: Shape[],
) {
  const rnd = t.random,
    raw = t.pcm;
  const offset = round(at * rate);
  const n = min(raw.length - offset, round(duration * rate));
  if (n < 64) return;
  // Mouth formants and parallel nasal and chest cavities.
  const jaw = new Band(),
    oral = new Band(),
    throat = new Band(),
    presence = new Band(),
    teeth = new Band(),
    chest = new Band(),
    nose = new Band(),
    asp = new Band(),
    rasp = new Band();
  const fold = new Fold(rnd);
  const tremor = new Drift(rnd, skin.wobble),
    airCurrent = new Drift(rnd, 27),
    tension = new Drift(rnd, 8.3),
    shake = new Drift(rnd, 48),
    flutter = new Drift(rnd, 4.24);
  const { rough: grit, wet } = skin;
  const size = skin.length * t.range(0.976, 1.013),
    shift = skin.pitch * t.range(0.941, 1.075);
  const nasal = t.range(0.48, 1.17),
    onset = t.range(0.13, 1.2),
    vibrato = t.range(4.36, 6.74);
  let k = 0,
    gain = 0,
    ramp = 0,
    pitch = 0,
    air = 0,
    rough = 0,
    rumble = 0,
    energy = 0,
    turbulence = 0,
    flow = 0,
    growl = 0,
    rawOpen = 0,
    oldAir = 0,
    gargle = 0,
    vibration = t.range(0, tau);
  for (let i = 0; i < n; i++) {
    if ((i & 31) === 0) {
      const u = i / n;
      while (k + 2 < shape.length && u >= shape[k + 1][0]) k++;
      const a = shape[k],
        b = shape[k + 1],
        p = sm(clip((u - a[0]) / (b[0] - a[0])));
      const breath = airCurrent.tick(),
        shiver = tremor.tick(),
        quiver = shake.tick(),
        stress = tension.tick(),
        lento = flutter.tick();
      const time = i / rate;
      const lift = lerp(a[1], b[1], p);
      const vibr = sin(tau * time * vibrato + onset + 0.51 * stress);
      air = clip(lerp(a[5], b[5], p) + 0.066 * shiver + 0.039 * quiver);
      const open = clip(lerp(a[3], b[3], p) + (0.025 + 0.066 * grit) * lento + 0.023 * breath);
      const front = clip(lerp(a[4], b[4], p) + 0.064 * stress + 0.025 * shiver);
      rough = clip(grit * (0.89 + 0.28 * stress + 0.28 * shiver) + 0.035);
      const f = lerp(a[2], b[2], p) * shift;
      pitch = max(
        36,
        f *
          (1 +
            0.043 * lento +
            skin.vibrato * vibr +
            0.032 * breath +
            (0.021 + 0.089 * rough) * shiver +
            0.018 * quiver),
      );
      vibration += (tau * (23 + 9 * lento + 3 * stress) * 32) / rate;
      rumble = sin(vibration);
      energy = clip(0.12 + lift * 0.78 + grit * 0.17 - 0.31 * air);
      growl = (0.56 + 0.44 * rumble) * rough;
      const close = clip(1 - air * air);
      flow = close * (0.98 - 0.39 * air) * (0.86 + 0.14 * open);
      turbulence =
        (0.019 + 0.428 * air * air + 0.138 * rough + 0.075 * growl) * (1 + 0.33 * breath);
      const amp =
        level *
        lift *
        (1 + 0.086 * breath + 0.086 * stress + 0.16 * grit * quiver + 0.14 * grit * rumble);
      ramp = (amp - gain) / 32;
      rawOpen = open;
      const f1 = size * (265 + open * (507 - 119 * front) + 0.054 * f);
      const f2 = max(
        f1 * 1.49,
        size * (641 + 1466 * front + open * (460 - 663 * front) + 136 * open * stress),
      );
      const f3 = size * (2267 + 447 * front + 198 * open + 24 * shiver);
      const f4 = size * (3361 + 325 * front + 209 * open);
      const broad = 1 + 0.51 * rough + 0.43 * air;
      jaw.set(f1, f1 / (74 * broad));
      oral.set(f2, f2 / (105 * broad));
      throat.set(f3, f3 / (168 * broad));
      presence.set(f4, f4 / (276 * broad));
      teeth.set(size * (4940 + 667 * front), 3.41);
      chest.set((116 + open * 66) * size, 1.07);
      nose.set(274 * size, 4.67);
      asp.set((736 + 1807 * front) * size, 1.12);
      rasp.set((420 + 147 * breath + 231 * open) * size, 2);
    }
    gain += ramp;
    const source = fold.tick(pitch, air, rough, energy, rumble);
    const hiss = rnd() + rnd() - 1;
    oldAir += (hiss - oldAir) * 0.18;
    const puff = turbulence * (hiss + 0.57 * oldAir) * (0.74 + 0.61 * fold.gate);
    gargle += ((rnd() < 0.0011 ? 1 : 0) - gargle) * 0.127;
    const dry = flow * source;
    const voice = dry + puff + wet * rasp.tick(oldAir) * (growl + 0.61 + gargle * 8);
    const core =
      jaw.tick(voice) * 1.22 +
      oral.tick(voice) * (0.87 + 0.17 * energy) +
      throat.tick(voice) * (0.47 + 0.214 * energy) +
      presence.tick(voice) * 0.32;
    const body =
      chest.tick(dry + 0.3 * puff) * 0.264 +
      nose.tick(voice) * (0.156 + 0.46 * (1 - rawOpen)) * nasal;
    const breath = asp.tick(puff) * 0.27 + teeth.tick(puff) * (0.111 + 0.14 * air);
    const v = 2.345 * (core + body + breath + dry * 0.046);
    raw[i + offset] +=
      gain * (v / sqrt(1 + (0.86 + 1.16 * rough) * v * v)) * min(1, i / 90, (n - i) / 241);
  }
}

// Pitch contour and throat length are independent. The head size of a
// particular caller shouldn't breathe in and out along with effort.
export const roles = {
  // duration, variants, roughness, formant shift, folds, wobble, vibrato, fluid
  moan: [1.28, 8, 0.73, 0.95, 1.0, 14, 0.032, 0.58],
  rasp: [0.93, 6, 0.91, 0.9, 1.17, 21, 0.046, 0.68],
  sleep: [1.56, 4, 0.46, 0.978, 0.92, 9, 0.014, 0.49],
  lunge: [0.476, 6, 0.91, 0.959, 1.17, 17, 0.03, 0.49],
  last: [0.618, 6, 0.86, 0.994, 1, 14, 0.05, 0.78],
  roar: [1.739, 4, 0.92, 0.817, 0.83, 17, 0.022, 0.3],
  pack: [1.961, 5, 0.78, 0.977, 1.07, 15, 0.049, 0.42],
  chitter: [0.797, 4, 0.59, 1.11, 1.06, 15, 0.027, 0.47],
  snort: [1.178, 3, 0.93, 0.791, 0.92, 14, 0.028, 0.71],
  phlegm: [1.014, 4, 0.81, 0.973, 0.91, 19, 0.02, 1],
  wheeze: [1.545, 3, 0.727, 0.896, 1.13, 12, 0.021, 0.78],
  cough: [0.888, 4, 0.53, 0.953, 1.021, 13, 0.047, 0.64],
  laugh: [0.955, 4, 0.54, 1.09, 1.09, 14, 0.043, 0.19],
  sob: [1.79, 4, 0.29, 1.134, 1.14, 8, 0.062, 0.21],
  wail: [1.612, 3, 0.51, 1.09, 0.972, 11, 0.048, 0.38],
  shriek: [1.83, 3, 0.636, 1.16, 1.034, 17, 0.066, 0.32],
  sting: [0.434, 4, 0.35, 1, 1, 16, 0.019, 0.14],
  gasp: [0.522, 4, 0.17, 1, 0.943, 17, 0.021, 0.18],
  inhale: [0.731, 4, 0.14, 1, 1, 9, 0.004, 0.052],
  exhale: [0.887, 4, 0.215, 1, 1, 13, 0.006, 0.143],
  sigh: [1.4, 3, 0.136, 1, 1, 7, 0.018, 0.12],
  effort: [0.323, 4, 0.41, 1, 0.95, 21, 0.016, 0.148],
  choke: [0.373, 3, 0.861, 0.803, 0.86, 23, 0.017, 0.726],
  bark: [0.219, 5, 0.636, 0.967, 0.93, 18, 0.027, 0.81],
  hiss: [0.843, 3, 0.027, 0.942, 1, 11, 0.006, 0.06],
} as const;
export type Call = keyof typeof roles;
const chatter: Shape[] = [
  [0, 0, 235, 0.14, 0.94, 0.73],
  [0.152, 1, 361, 0.32, 0.95, 0.19],
  [0.36, 0.77, 391, 0.27, 0.98, 0.33],
  [0.682, 0.66, 288, 0.46, 0.75, 0.44],
  [1, 0, 178, 0.21, 0.77, 0.82],
];
const choke: Shape[] = [
  [0, 0, 69, 0.23, 0.4, 0.84],
  [0.115, 0.46, 106, 0.37, 0.38, 0.49],
  [0.164, 1, 120, 0.54, 0.31, 0.115],
  [0.421, 0.85, 102, 0.58, 0.52, 0.21],
  [0.46, 0.61, 91, 0.34, 0.37, 0.32],
  [0.585, 0.67, 98, 0.243, 0.31, 0.16],
  [1, 0, 71, 0.16, 0.27, 0.98],
];
const wheeze: Shape[] = [
  [0, 0, 87, 0.21, 0.22, 1],
  [0.21, 0.69, 117, 0.44, 0.73, 0.94],
  [0.486, 0.93, 139, 0.38, 0.89, 0.85],
  [0.71, 0.753, 158, 0.53, 0.91, 0.843],
  [0.888, 0.5, 199, 0.617, 0.881, 0.76],
  [1, 0, 193, 0.48, 0.94, 0.97],
];
function clicks(t: Take, start: number, span: number, n: number, volume: number) {
  for (let i = 0; i < n; i++) {
    const at = start + t.random() * span;
    const f = t.range(338, 1581);
    t.dust(at, t.range(0.009, 0.023), volume * t.range(0.37, 1), f * 2.48, 2, 0.00041, f * 1.8);
    t.ring(at, t.range(0.009, 0.04), volume * 0.67, f, f * 1.69, 0.00057);
  }
}

export function voice(id: Call): Recipe {
  const [seconds, variants, rough, length, pitch, wobble, vibrato, wet] = roles[id];
  return {
    name: 'call/' + id,
    seconds,
    variants,
    bass: 47,
    drive: 1.06,
    render(t, index) {
      const skin: Texture = { rough, length, pitch, wobble, vibrato, wet };
      const say = (at: number, seconds: number, level: number, shape: Shape[]) =>
        utter(t, at, seconds, level, skin, shape);
      const end = t.range(0.805, 1);
      const high = index % 2 === 0;
      switch (id) {
        case 'moan':
        case 'rasp': {
          skin.length *= high ? t.range(1.011, 1.19) : t.range(0.87, 1.023);
          skin.pitch *= high ? t.range(1.15, 1.56) : t.range(0.933, 1.17);
          const jaw = t.range(0.53, 0.98),
            front = t.range(0.17, 0.74),
            y = t.range(94, 127);
          const wide = t.range(0.24, 0.68),
            hold = t.range(0.705, 0.87);
          const strong = id === 'rasp';
          const s = strong ? 0.024 : 0.161;
          if (!strong) say(0, 0.176, 0.35, wheeze);
          say(s, (seconds - s) * end, 1, [
            [0, 0, 75, 0.21, 0.47, 0.79],
            [strong ? 0.048 : 0.092, 0.43, 84, 0.277, 0.5, 0.59],
            [0.136, 0.816, 107, 0.411, 0.28, 0.24],
            [wide, 1, y, jaw, front, strong ? 0.46 : 0.27],
            [hold - 0.016, 0.543, 87, jaw * 0.72, front * 0.88, 0.42],
            [hold, 0.701, 93, jaw * 0.784, front * 0.86, 0.36],
            [1, 0, 62, 0.21, 0.21, 0.89],
          ]);
          clicks(t, 0.02, seconds - 0.106, strong ? 16 : 7, 0.064);
          break;
        }
        case 'sleep':
          say(0.006, 0.694 * end, 0.64, wheeze);
          say(0.744, 0.747 * end, 1, [
            [0, 0, 87, 0.18, 0.45, 0.81],
            [0.061, 1, 97, 0.39, 0.44, 0.46],
            [0.412, 0.88, 81, 0.36, 0.38, 0.37],
            [0.55, 0.64, 73, 0.26, 0.31, 0.66],
            [0.82, 0.37, 69, 0.17, 0.54, 0.97],
            [1, 0, 55, 0.08, 0.71, 1],
          ]);
          clicks(t, 0.535, 0.318, 6, 0.07);
          break;
        case 'lunge':
          skin.pitch *= high ? 1.193 : 0.927;
          say(0, 0.464 * end, 1, [
            [0, 0, 168, 0.46, 0.46, 0.83],
            [0.106, 0.58, 189, 0.54, 0.74, 0.62],
            [0.147, 0.96, 216, 0.677, 0.721, 0.31],
            [0.28, 1, 193, 0.948, 0.48, 0.29],
            [0.536, 0.76, 138, 0.743, 0.47, 0.46],
            [0.75, 0.48, 95, 0.52, 0.57, 0.73],
            [1, 0, 87, 0.38, 0.71, 0.94],
          ]);
          clicks(t, 0.024, 0.193, 9, 0.073);
          break;
        case 'last':
          skin.pitch *= high ? 1.437 : 0.971;
          say(0, 0.614 * end, 1, [
            [0, 0, 129, 0.57, 0.57, 0.37],
            [0.074, 1, 178, 0.82, 0.71, 0.17],
            [0.173, 0.822, 161, 0.947, 0.56, 0.26],
            [0.421, 0.606, 96, 0.631, 0.45, 0.51],
            [0.521, 0.418, 79, 0.465, 0.52, 0.79],
            [0.631, 0.511, 71, 0.314, 0.67, 0.63],
            [1, 0, 57, 0.179, 0.4, 0.994],
          ]);
          clicks(t, 0.047, 0.297, 14, 0.105);
          break;
        case 'roar':
        case 'pack': {
          const swarm = id === 'pack';
          skin.length *= swarm ? t.range(0.83, 1.19) : 1;
          skin.pitch *= swarm ? t.range(0.84, 1.45) : 1;
          const contour: Shape[] = [
            [0, 0, 76, 0.19, 0.27, 0.86],
            [0.08, 0.24, 96, 0.26, 0.35, 0.52],
            [0.17, 0.68, 122, 0.74, 0.59, 0.27],
            [0.267, 1, swarm ? 249 : 155, 0.91, 0.49, 0.24],
            [0.46, 0.86, swarm ? 278 : 143, 0.99, 0.39, 0.35],
            [0.557, 0.64, swarm ? 221 : 130, 0.77, 0.44, 0.2],
            [0.61, 0.81, swarm ? 214 : 120, 0.83, 0.52, 0.274],
            [0.834, 0.55, swarm ? 144 : 86, 0.68, 0.42, 0.541],
            [1, 0, 75, 0.32, 0.38, 0.98],
          ];
          say(0, seconds * end, 1, contour);
          // A second, irregular subharmonic and a breathy release.
          skin.length *= 0.924;
          skin.pitch *= 0.611;
          skin.rough = 0.956;
          say(0.061, seconds * end * 0.88, 0.56, contour);
          t.dust(0.12, seconds * 0.561, 0.135, 377, 1.61, 0.094, 935, 3.37);
          break;
        }
        case 'chitter': {
          const n = high ? 4 : 3;
          let at = 0;
          for (let i = 0; i < n; i++) {
            skin.pitch = t.range(1.02, 1.19) * (1 - i * 0.059);
            say(at, t.range(0.099, 0.161), i === 1 ? 1 : 0.73, chatter);
            clicks(t, at + 0.009, 0.041, 4, 0.15);
            at += t.range(0.112, 0.153);
          }
          say(at, 0.174, 0.43, choke);
          break;
        }
        case 'snort': {
          for (let i = 0; i < 2; i++) {
            const a = 0.278 * i;
            say(a, 0.214 * end, 0.71, choke);
            t.dust(a + 0.01, 0.251, 0.47, 656, 1.46, 0.033, 397, 4.09);
            clicks(t, a, 0.084, 8, 0.147);
          }
          say(0.49, 0.673 * end, 1, [
            [0, 0, 80, 0.23, 0.43, 0.95],
            [0.17, 0.74, 133, 0.47, 0.35, 0.46],
            [0.28, 1, 118, 0.46, 0.21, 0.17],
            [0.7, 0.54, 86, 0.25, 0.28, 0.31],
            [1, 0, 69, 0.27, 0.263, 0.97],
          ]);
          break;
        }
        case 'phlegm':
          for (let i = 0; i < 2; i++) {
            const at = i * 0.297;
            say(at, i ? 0.638 : 0.327, i ? 1 : 0.61, choke);
            clicks(t, at, t.range(0.17, 0.28), 19, 0.168);
            for (let r = 0; r < 12; r++) {
              const x = at + t.range(0.06, 0.303),
                f = t.range(144, 494);
              t.ring(x, 0.064, t.range(0.056, 0.174), f, f * t.range(1.28, 2.84), 0.001);
              t.dust(x + 0.003, 0.053, 0.129, f * 6, 2.48);
            }
          }
          break;
        case 'wheeze':
          say(0.016, 0.736, 0.93, wheeze);
          t.dust(0.159, 0.638, 0.128, 1642, 8, 0.384, 2086, 3.51);
          say(0.831, 0.698 * end, 1, choke);
          clicks(t, 0.789, 0.33, 12, 0.096);
          break;
        case 'cough':
          say(0, 0.263, 0.44, wheeze);
          say(0.261, 0.174 * end, 1, choke);
          t.dust(0.282, 0.169, 0.219, 1342, 1.51, 0.01, 776);
          skin.pitch = 1.25;
          say(0.498, 0.333 * end, 0.85, choke);
          t.dust(0.51, 0.187, 0.169, 1849, 1.02, 0.014, 971);
          clicks(t, 0.281, 0.38, 9, 0.103);
          break;
        case 'laugh': {
          const count = high ? 3 : 4;
          for (let i = 0; i < count; i++) {
            skin.pitch = t.range(0.66, 0.911) - 0.041 * i;
            say(i * 0.193, t.range(0.184, 0.226), 1 - 0.087 * i, [
              [0, 0, 299, 0.18, 0.52, 0.91],
              [0.261, 1, 376, 0.513, 0.74, 0.164],
              [0.533, 0.81, 391, 0.66, 0.786, 0.29],
              [1, 0, 264, 0.321, 0.67, 0.89],
            ]);
          }
          say(0.713, 0.241, 0.48, wheeze);
          break;
        }
        case 'sob': {
          const n = high ? 2 : 3;
          for (let i = 0; i < n; i++) {
            const a = 0.149 * i;
            skin.pitch *= 1.038;
            say(a, 0.139, 0.589, [
              [0, 0, 168, 0.33, 0.39, 0.93],
              [0.38, 0.94, 213, 0.42, 0.69, 0.83],
              [0.66, 1, 278, 0.34, 0.83, 0.39],
              [1, 0, 286, 0.17, 0.92, 0.73],
            ]);
          }
          const start = n * 0.149 + t.range(0.023, 0.098);
          say(start, 1.187 * end, 1, [
            [0, 0, 174, 0.24, 0.71, 0.74],
            [0.12, 0.58, 225, 0.28, 0.783, 0.394],
            [0.41, 1, 288, 0.461, 0.47, 0.219],
            [0.526, 0.67, 292, 0.24, 0.534, 0.233],
            [0.612, 0.916, 268, 0.34, 0.38, 0.148],
            [0.843, 0.3, 222, 0.126, 0.21, 0.749],
            [1, 0, 190, 0.11, 0.23, 0.941],
          ]);
          clicks(t, 0.016, 0.421, 9, 0.039);
          break;
        }
        case 'wail':
        case 'shriek': {
          const cry = id === 'shriek',
            off = cry ? 0.039 : 0.16;
          say(0, off + 0.014, 0.56, wheeze);
          const peak = t.range(373, 474);
          const arc: Shape[] = [
            [0, 0, 203, 0.12, 0.86, 0.97],
            [0.06, 0.42, 243, 0.411, 0.63, 0.34],
            [0.13, 0.851, 349, 0.641, 0.58, 0.3],
            [0.27, 1, peak, 0.96, 0.63, 0.26],
            [0.49, 0.84, peak * 0.93, 0.92, 0.671, 0.191],
            [0.6, 0.917, peak * 0.94, 0.938, 0.631, 0.23],
            [0.75, 0.56, 308, 0.76, 0.61, 0.43],
            [0.855, 0.684, 257, 0.66, 0.55, 0.44],
            [1, 0, 174, 0.433, 0.38, 0.97],
          ];
          if (!cry) skin.pitch *= 0.797;
          const seconds = cry ? 1.75 : 1.417;
          say(off, seconds * end, 1, arc);
          if (cry) {
            skin.pitch *= 0.548;
            skin.rough = 0.89;
            skin.length *= 0.877;
            say(0.141, 1.61 * end, 0.64, arc);
          }
          break;
        }
        case 'sting':
          say(0.001, 0.422 * end, 1, [
            [0, 0, 116, 0.46, 0.23, 0.56],
            [0.045, 1, 192, 0.79, 0.39, 0.22],
            [0.217, 0.89, 208, 0.73, 0.47, 0.17],
            [0.543, 0.49, 139, 0.43, 0.28, 0.54],
            [0.749, 0.306, 102, 0.313, 0.58, 0.684],
            [1, 0, 93, 0.221, 0.43, 0.97],
          ]);
          clicks(t, 0.048, 0.059, 4, 0.078);
          break;
        case 'effort':
          say(0, 0.319 * end, 1, [
            [0, 0, 98, 0.15, 0.46, 0.84],
            [0.115, 0.69, 146, 0.273, 0.27, 0.3],
            [0.284, 1, 167, 0.417, 0.48, 0.17],
            [0.54, 0.883, 142, 0.377, 0.43, 0.24],
            [1, 0, 94, 0.21, 0.3, 0.88],
          ]);
          break;
        case 'gasp':
          say(0, 0.484 * end, 1, [
            [0, 0, 145, 0.17, 0.37, 0.94],
            [0.187, 0.74, 183, 0.463, 0.566, 0.82],
            [0.288, 1, 216, 0.567, 0.62, 0.511],
            [0.61, 0.82, 178, 0.74, 0.66, 0.668],
            [0.772, 0.753, 139, 0.519, 0.719, 0.74],
            [1, 0, 144, 0.217, 0.833, 1],
          ]);
          clicks(t, 0.05, 0.12, 6, 0.046);
          break;
        case 'inhale':
          say(0.003, 0.709 * end, 1, [
            [0, 0, 121, 0.18, 0.57, 1],
            [0.13, 0.39, 111, 0.32, 0.39, 1],
            [0.43, 0.81, 137, 0.49, 0.62, 0.985],
            [0.67, 1, 151, 0.544, 0.73, 0.957],
            [0.8, 0.873, 155, 0.469, 0.891, 0.918],
            [0.93, 0.31, 146, 0.344, 0.87, 0.979],
            [1, 0, 129, 0.24, 0.793, 1],
          ]);
          clicks(t, 0.048, 0.136, 5, 0.029);
          break;
        case 'exhale':
        case 'sigh': {
          const deep = id === 'sigh';
          say(0.006, (seconds - 0.009) * end, 1, [
            [0, 0, 146, 0.19, 0.4, 0.94],
            [0.093, 1, deep ? 129 : 156, 0.691, 0.62, deep ? 0.542 : 0.839],
            [0.19, 0.942, deep ? 114 : 129, 0.727, 0.49, deep ? 0.641 : 0.759],
            [0.433, 0.79, 105, 0.619, 0.37, 0.882],
            [0.717, 0.493, 94, 0.453, 0.391, 0.98],
            [1, 0, 86, 0.312, 0.487, 0.998],
          ]);
          clicks(t, 0.019, 0.047, 6, 0.043);
          break;
        }
        case 'choke':
          say(0, 0.359 * end, 1, choke);
          clicks(t, 0.019, 0.174, 7, 0.077);
          break;
        case 'bark':
          say(0.005, 0.213 * end, 1, choke);
          clicks(t, 0.036, 0.103, 8, 0.102);
          break;
        case 'hiss':
          say(0, 0.813 * end, 0.54, wheeze);
          t.dust(0.022, 0.785, 0.44, 2883, 1.6, 0.132, 4631, 3.6);
          t.dust(0.091, 0.704, 0.127, 6312, 2.81, 0.291, 3845, 3.1);
          break;
      }
    },
  };
}

/** Broken, unintelligible speech under the subtitles. A take is one breath
 * group. Shape a single continuous vocal tract across the whole group to
 * keep pitch inflections and the transitions between vowels connected. */
export type Dispatch = 'dot' | 'team' | 'voice';
export function transmission(id: Dispatch): Recipe {
  const dot = id === 'dot',
    deep = id === 'voice';
  const seconds = deep ? 1.118 : dot ? 0.841 : 0.712;
  return {
    name: 'dispatch/' + id,
    seconds,
    variants: 6,
    bass: 178,
    drive: 1.54,
    render(t, variant) {
      const stressed = variant % 3;
      const skin: Texture = {
        rough: deep ? 0.428 : dot ? 0.069 : 0.217,
        length: deep ? 0.906 : dot ? 1.11 : 1.013,
        pitch: 1,
        wobble: deep ? 5.97 : 10,
        vibrato: deep ? 0.055 : 0.013,
        wet: 0.033,
      };
      const n = (deep ? 3 : 4) + (variant % 2);
      const f = deep ? 102 : dot ? 193 : 144;
      const seg = Array.from(
        { length: n },
        (_, i) => t.range(0.657, 1.191) * (i === stressed ? 1.52 : 1),
      );
      const length = seg.reduce((a, b) => a + b);
      let front = t.range(0.24, 0.9),
        u = 0,
        f0 = f;
      const shape: Shape[] = [[0, 0, f, 0.09, front, 0.71]];
      for (let i = 0; i < n; i++) {
        const d = seg[i] / length;
        const a = t.range(0.16, 0.89),
          b = t.range(0.038, 0.973);
        const end = i === n - 1,
          accent = i === stressed;
        const p = f * (end ? (variant === 4 ? 1.17 : 0.85) : accent ? 1.19 : t.range(0.913, 1.063));
        const pressure = accent ? 0.97 : t.range(0.55, 0.81);
        const stop = i === 0 || t.random() < 0.4;
        const time = u * seconds,
          s = d * seconds;
        if (stop || t.random() < 0.38) {
          const air = t.random() < 0.42;
          const corner = air ? t.range(3514, 5702) : t.range(1047, 2689);
          t.dust(
            time,
            air ? s * 0.45 : 0.021,
            air ? 0.3 : 0.224,
            corner,
            1.43,
            air ? 0.014 : 0.001,
            corner * 0.69,
          );
        }
        shape.push(
          [u + d * 0.133, stop ? 0.038 : 0.29, f0, 0.14, front, stop ? 0.78 : 0.26],
          [u + d * 0.31, pressure * 0.88, lerp(f0, p, 0.67), a * 0.67, lerp(front, b, 0.72), 0.26],
          [u + d * 0.55, pressure, p, a, b, 0.092],
          [u + d * 0.791, pressure * 0.83, p * t.range(0.936, 1.05), a * 0.88, b, 0.153],
          [u + d, end ? 0 : 0.22, p, 0.135, b, end ? 0.86 : 0.28],
        );
        front = b;
        u += d;
        f0 = p;
      }
      utter(t, 0, seconds, 1, skin, shape);
    },
  };
}

/** Find breaths near phrase boundaries in either locale. Playback time is
 * still defined by the HUD. No string, speaker or cadence goes on the wire. */
export function phrases(caption: string, length: number, voice: Dispatch) {
  const parts = (caption.match(/[^,.;:!?。！？，；：…]+/gu) ?? [])
    .map((p) => p.trim().length)
    .filter(Boolean);
  if (!parts.length) parts.push(1);
  const slot = transmission(voice).seconds;
  const out: { start: number; rate: number }[] = [];
  const count = parts.reduce((a, b) => a + b, 0);
  let elapsed = 0,
    next = 0.135;
  for (const size of parts) {
    elapsed += size;
    const end = (elapsed / count) * length;
    while (end - next > slot * 0.566) {
      const space = end - next;
      const fit = clip(space / (space > slot * 1.62 ? 2 : 1) / slot, 0.85, 1.11);
      const span = slot * fit;
      out.push({ start: next, rate: 1 / fit });
      next += span + 0.028;
    }
    if (next > end - slot * 0.36) next = max(end + 0.121, next + 0.044);
  }
  return out;
}
