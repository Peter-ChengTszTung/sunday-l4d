/** Fictional equipment and blasts. One event mixes its immediate body
 * and microphone detail into one seeded transient. Wall, tunnel and open
 * air responses are computed separately by the room at playback time. */
import { type Recipe, type Take, Band, rate } from './pcm';
const { pow, min, exp } = Math;
type Report = {
  length: number;
  weight: number;
  body: number;
  brightness: number;
  tone: number;
  level: number;
  variants: number;
};
function shape(
  length: number,
  weight: number,
  body: number,
  brightness: number,
  tone: number,
  level: number,
  variants = 5,
): Report {
  return { length, weight, body, brightness, tone, level, variants };
}
export const reports = {
  // Length, weight, low register, consonant, colour, headroom, takes
  pistol: shape(0.479, 0.688, 136, 3945, 2260, 0.545, 7),
  smg: shape(0.273, 0.488, 159, 5148, 2891, 0.467, 8),
  rifle: shape(0.438, 0.79, 108, 5261, 1830, 0.428, 8),
  shotgun: shape(0.738, 1.12, 97, 2671, 1431, 0.618),
  autoshotgun: shape(0.529, 0.917, 124, 3249, 1661, 0.524),
  magnum: shape(0.637, 1.04, 102, 4380, 1124, 0.611),
  deagle: shape(0.758, 1.164, 81, 3721, 1219, 0.564),
  minigun: shape(0.212, 0.547, 121, 3310, 1376, 0.341, 7),
  cannon: shape(1.279, 1.46, 62, 3420, 741, 0.731, 4),
  launcher: shape(0.58, 0.925, 126, 1442, 622, 0.623, 4),
  rockets: shape(0.697, 0.65, 156, 2215, 1789, 0.498, 4),
  stargazer: shape(0.993, 1.24, 85, 6633, 1957, 0.618, 4),
  blast: shape(2.123, 1.76, 57, 3443, 611, 0.946, 4),
  thunder: shape(2.64, 1.847, 76, 2580, 388, 0.821, 3),
} as const;
export type ReportID = keyof typeof reports;
export const reportKey = (id: string): ReportID =>
  Object.hasOwn(reports, id) ? (id as ReportID) : 'pistol';

/** Material mode groups. Separate dull mass from the bright, short surface
 * ring. Small pieces hit in sequence and settle in a cluster. */
const steel = [674, 1273, 2094, 3679, 4726, 8924];
const spring = [1455, 2427, 3975, 6427, 8301];
const cast = [241, 384, 726, 1079, 1756, 2549];
const fibre = [378, 817, 1392, 2148, 4876];
function clack(
  t: Take,
  o: number,
  g: number,
  p: number,
  tones: number[],
  duration = 0.073,
  edge = 0.9,
) {
  const f = tones.map((x) => x * p),
    centre = t.range(0.91, 1.137) * f[1];
  t.modes(o, duration, g * 0.55, f, 0.034);
  t.ring(o, 0.051, g * 0.224, f[0] * 0.666, f[0] * 0.441);
  t.dust(o, duration * 0.631, g * 0.936, centre, 1.06, 0.00034, centre * 0.56);
  t.dust(o + 0.0006, duration * 0.372, g * edge, centre * 3.9, 1.186, 0.00024, centre * 2.6);
}
function rub(t: Take, o: number, duration: number, g: number, p: number, up = true) {
  const start = (up ? 1376 : 3580) * p,
    end = (up ? 3571 : 1511) * p;
  t.dust(o, duration, g * 0.53, start, 0.975, 0.35 * duration, end, 3.945);
  t.dust(o + 0.0037, duration, g * 0.28, start * 1.93, 1.94, 0.37 * duration, end * 1.664, 4.68);
  for (let i = 0; i < 23; i++) {
    const u = i / 24;
    const at = o + duration * (0.093 + 0.79 * u) + t.range(-0.002, 0.002);
    const f = (start + (end - start) * u) * t.range(0.63, 1.58);
    t.dust(at, 0.019, g * t.range(0.132, 0.54), f, 2.188, 0.00042, f * 1.31);
    if (i % 4 === 0) t.modes(at, 0.044, g * 0.073, [f * 0.36, f * 0.69, f * 1.923], 0.09);
  }
}
function throwOff(
  t: Take,
  when: number,
  portion: number,
  amount: number,
  level: number,
  heavy: boolean,
) {
  for (let i = 0; i < amount; i++) {
    const u = t.random() ** 1.68;
    const at = when + u * portion,
      f = t.range(218, 3681);
    const g = level * (1 - 0.73 * u) * t.range(0.21, 0.97);
    if (i % 9 === 0 && heavy)
      clack(t, at, g * 0.866, t.range(0.53, 1.102), i % 2 ? cast : steel, 0.189);
    else {
      t.dust(at, t.range(0.028, 0.067), g, f, 1.63, 0.00074, f * 0.581);
      if (i % 4 === 0) t.ring(at, 0.036, g * 0.63, f, f * 0.81);
    }
  }
}
function pulse(t: Take, id: ReportID, r: Report) {
  const { length: n, weight: w, body: b, brightness: v, tone: m } = r;
  const huge = id === 'blast' || id === 'thunder',
    heavy = huge || id === 'cannon',
    compact = id === 'minigun' || id === 'smg',
    far = id === 'thunder';
  const scale = t.range(0.951, 1.076);
  const edge = t.range(0.874, 1.063) * (far ? 0.27 : 1);
  const punch = t.range(0.851, 1.113) * w;
  const o = far ? 0.021 : 0.0011;
  // Asymmetric front, followed by a chaotic second wave. Short enough to
  // stay distinct at high repetition rates. No sampled impulses.
  const width = t.range(0.00119, 0.00213) * (0.54 + w);
  const len = Math.ceil(width * rate * 5);
  const at = Math.round(o * rate);
  for (let i = 0; i < len; i++) {
    const u = i / (width * rate);
    const p = 2.21 * punch * (1 - 2.87 * u) * exp(-2.21 * u);
    t.pcm[i + at] += p * (0.779 + t.random() * 0.446);
  }
  t.dust(o, n * 0.096, 2.46 * edge, v, 0.681, 0.0003, v * 0.463, 6.67);
  t.dust(o + 0.00061, n * 0.135, 1.212 * edge, 8117, 0.91, 0.00033, 4721, 7.312);
  t.dust(o + 0.00034, n * 0.274, 1.798, m * scale, 0.71, 0.00073, m * 0.375, 7.381);
  t.dust(o + 0.0013, n * 0.412, 1.63 * punch, m * 0.431, 0.78, 0.00143, b, 7.05);
  t.dust(o + 0.0018, n * 0.564, 0.891 * punch, b * 1.72, 1.121, 0.0021, b * 0.892, 5.473);
  t.ring(o + 0.00027, n * 0.391, 1.14 * punch, b * 2.19 * scale, b * 0.716, 0.00127, 5.861);
  t.ring(o + 0.004, n * 0.426, 0.714 * punch, b * 1.139 * scale, b * 0.612, 0.0034, 6.891);
  // Extremely short first reflections belong to the near object. Avoid
  // burning in a particular room response to the distant portion.
  const times = [0.0027, 0.0065, 0.013, 0.031, 0.051, 0.096];
  for (let i = 0; i < times.length; i++) {
    const a = o + times[i] * t.range(0.38, 0.746) * (w + 0.72);
    const reg = t.range(0.51, 1.114);
    const g = (1.263 - 0.159 * i) * t.range(0.81, 1.083);
    t.dust(a, n * 0.276, g * edge, reg * m, 1.273, 0.00091, m * 0.43);
    t.dust(a + 0.003, n * 0.415, g * punch, reg * m * 0.371, 0.736, 0.00142, b * 0.79);
  }
  const tail = 0.034 + w * 0.019;
  t.dust(tail, n * 0.869, punch * 0.454, 552, 0.68, 0.021, 94, 6.794);
  t.dust(tail, n * 0.753, 0.232, 1560, 0.72, 0.011, 324, 7.133);
  if (heavy) {
    for (let i = 0; i < (huge ? 12 : 6); i++) {
      const u = t.random() ** 1.38;
      const onset = 0.013 + n * 0.55 * u;
      t.dust(
        onset,
        n * 0.393,
        punch * t.range(0.235, 0.828) * (1 - u),
        t.range(86, 417),
        1.21,
        0.003 + u * 0.06,
        65,
        6.921,
      );
    }
    t.ring(0.004, n * 0.562, punch * 0.823, 83, 34, 0.008, 5.978);
    throwOff(t, 0.043, n * 0.837, huge ? 94 : 34, 0.315, true);
  } else if (id === 'rockets') {
    t.dust(0.01, 0.508, 0.53, 1020, 0.976, 0.082, 2973, 3.769);
    t.dust(0.016, 0.536, 0.612, 528, 1.629, 0.046, 1552);
  } else if (id === 'launcher') {
    t.modes(0.013, 0.247, 0.468, [196, 453, 702, 1023, 1834]);
    t.dust(0.013, 0.284, 0.56, 322, 0.89, 0.012, 1083);
  } else if (id === 'stargazer') {
    t.dust(0.0018, 0.065, 1.69, 8382, 0.878, 0.00022, 3872, 7.17);
    t.dust(0.064, 0.831, 0.39, 979, 0.872, 0.012, 196);
    throwOff(t, 0.004, 0.064, 16, 0.214, false);
  }
  if (!huge) {
    clack(t, 0.00044, 0.328, scale, steel, 0.092);
    clack(t, t.range(0.03, 0.047), 0.367, scale, cast, 0.072);
    clack(t, t.range(0.058, 0.067), compact ? 0.18 : 0.32, scale, fibre, 0.062);
  }
}
export function report(id: ReportID): Recipe {
  const r = reports[id];
  return {
    name: 'burst/' + id,
    seconds: r.length,
    variants: r.variants,
    drive: id === 'blast' ? 0.939 : id === 'thunder' ? 0.774 : 1.177,
    bass: id === 'blast' || id === 'cannon' ? 29 : 46,
    render(t) {
      pulse(t, id, r);
    },
  };
}

// Short gestures shared by the perspective and spatial versions. Align
// them to the existing equipment animations in the Sfx event handler.
export const gestures = {
  latch: 0.137,
  click: 0.166,
  open: 0.318,
  seat: 0.278,
  slide: 0.357,
  heavy: 0.43,
  light: 0.178,
  shift: 0.232,
  brass: 0.79,
  arc: 0.359,
  slash: 0.278,
  shove: 0.351,
  brace: 0.286,
  wood: 0.218,
  meat: 0.169,
  bite: 0.201,
  jet: 0.237,
  globe: 0.372,
  sizzle: 0.921,
  coal: 0.541,
  catch: 1.169,
  splinter: 1.11,
  break: 0.517,
  escapement: 0.16,
  reed: 0.306,
  droplets: 0.367,
  ratchet: 0.401,
  chime: 1.087,
  machine: 1.17,
} as const;
export type Gesture = keyof typeof gestures;
export function gesture(id: Gesture): Recipe {
  return {
    name: 'gesture/' + id,
    seconds: gestures[id],
    variants: id === 'brass' ? 6 : id === 'coal' ? 8 : 4,
    drive: 1.246,
    render(t) {
      const p = t.range(0.96, 1.074);
      switch (id) {
        case 'latch':
        case 'click': {
          const key = id === 'click';
          clack(t, 0.001, 0.586, p, key ? spring : steel, 0.058);
          clack(t, t.range(0.014, 0.023), 0.93, p, key ? steel : cast, 0.091, 0.61);
          clack(t, t.range(0.035, 0.054), 0.327, 0.88 * p, spring, 0.045);
          break;
        }
        case 'open':
          clack(t, 0.002, 0.75, p, steel);
          clack(t, 0.025, 0.647, p, fibre);
          rub(t, 0.026, 0.122, 0.46, p, false);
          clack(t, 0.129, 0.47, p, cast, 0.144, 0.312);
          clack(t, 0.15, 0.37, 0.89 * p, steel);
          t.dust(0.086, 0.222, 0.197, 262, 0.96, 0.093, 487, 3.4);
          break;
        case 'seat':
          rub(t, 0, 0.091, 0.401, 0.93 * p, true);
          clack(t, 0.073, 1.124, p, cast, 0.114);
          clack(t, 0.084, 0.882, p, steel, 0.086);
          t.dust(0.071, 0.16, 0.442, 229, 0.92, 0.001, 121);
          clack(t, 0.147, 0.428, p, fibre, 0.091);
          break;
        case 'slide':
          clack(t, 0.002, 0.626, p, cast);
          rub(t, 0.003, 0.119, 0.52, 0.89 * p);
          clack(t, 0.087, 0.651, p, steel);
          rub(t, 0.121, 0.071, 0.37, p, false);
          clack(t, 0.183, 1, p, cast, 0.119, 0.731);
          clack(t, 0.197, 0.747, p, steel, 0.089);
          clack(t, 0.228, 0.39, p, spring);
          break;
        case 'heavy':
          rub(t, 0.001, 0.189, 0.483, 0.416 * p);
          clack(t, 0.053, 0.65, 0.79 * p, steel, 0.111);
          clack(t, 0.102, 1, 0.72 * p, cast, 0.221);
          clack(t, 0.113, 0.735, 0.43 * p, steel, 0.31);
          clack(t, 0.184, 0.46, 0.91 * p, steel, 0.172);
          t.ring(0.102, 0.317, 0.38, 123, 74);
          t.dust(0.101, 0.244, 0.73, 224, 0.736, 0.001, 104);
          break;
        case 'light':
          clack(t, 0.002, 0.511, 0.962 * p, spring, 0.086);
          rub(t, 0.013, 0.051, 0.23, p);
          clack(t, 0.056, 0.88, p, fibre);
          clack(t, 0.062, 0.461, p, steel);
          break;
        case 'shift':
          rub(t, 0.001, 0.147, 0.59, p, false);
          clack(t, 0.118, 0.82, p, fibre, 0.081, 0.34);
          clack(t, 0.133, 0.31, p, steel, 0.076, 0.44);
          break;
        case 'brass': {
          let time = 0.003,
            interval = t.range(0.151, 0.238);
          for (let j = 0; j < 7; j++) {
            const gain = 0.907 * pow(0.755, j);
            t.modes(time, 0.232, gain, [2221, 4086, 5191, 7711, 9281], 0.044);
            t.dust(time, 0.024, gain * 0.861, 3197, 0.742, 0.00037, 6824);
            if (j < 3) t.modes(time + 0.007, 0.082, gain * 0.247, [732, 1272, 1875]);
            time += interval;
            interval *= t.range(0.531, 0.734);
          }
          throwOff(t, min(0.58, time), 0.124, 12, 0.04, false);
          break;
        }
        case 'arc':
        case 'slash':
        case 'shove': {
          const thin = id === 'slash',
            hand = id === 'shove';
          const f = thin ? 1594 : hand ? 729 : 398,
            stop = thin ? 0.079 : hand ? 0.137 : 0.113;
          t.dust(0, stop + 0.17, 0.746, f * 0.71, 0.8, stop, f * 1.633, 5.633);
          t.dust(
            stop * 0.51,
            0.215,
            thin ? 0.854 : 0.277,
            f * 1.61,
            1.362,
            stop * 0.52,
            f * 2.814,
            5.783,
          );
          t.dust(stop * 0.884, 0.177, 0.43, 623, 0.61, 0.007, 137);
          t.dust(stop * 0.261, 0.164, 0.257, 193, 0.719, 0.045, 87);
          if (thin) t.modes(0.001, 0.218, 0.107, [2041, 3126, 4681, 5982]);
          break;
        }
        case 'brace': {
          // Palm, compressed cloth, the mass underneath and a sleeve
          // sliding away. The movement swish is a separate event.
          t.dust(0.001, 0.059, 0.698, 1856 * p, 0.623, 0.00111, 539);
          t.dust(0.003, 0.116, 0.947, 361 * p, 0.887, 0.00233, 137);
          t.ring(0.006, 0.158, 0.684, 137 * p, 57);
          t.ring(0.013, 0.091, 0.243, 211 * p, 118);
          t.dust(0.038, 0.201, 0.359, 504 * p, 0.637, 0.042, 1591);
          for (let i = 0; i < 9; i++) {
            const o = t.range(0.048, 0.148);
            t.dust(o, 0.011, 0.106, t.range(683, 2393), 1.227, 0.00273, 363);
          }
          break;
        }
        case 'wood':
        case 'meat':
        case 'bite': {
          const wet = id !== 'wood',
            b = id === 'bite';
          t.ring(0.002, 0.123, 0.661, b ? 237 : 192, b ? 123 : 75);
          t.dust(0.001, 0.107, 0.937, b ? 2631 : 1252, 0.79, 0.00063, 273);
          t.dust(0.006, 0.139, 0.687, 331, 0.82, 0.0017, 135);
          clack(t, 0.002, b ? 0.91 : 0.51, p, wet ? fibre : cast, 0.105, b ? 1.242 : 0.673);
          throwOff(t, 0.008, 0.106, wet ? 26 : 8, b ? 0.336 : 0.264, false);
          if (wet)
            for (let i = 0; i < 12; i++) {
              const f = t.range(122, 633);
              t.ring(t.range(0.012, 0.083), 0.034, t.range(0.025, 0.153), f, f * 1.846);
            }
          break;
        }
        case 'jet':
        case 'globe': {
          const soap = id === 'globe';
          t.dust(0.001, 0.18, 0.764, 912, 0.918, 0.007, 2897, 3.639);
          t.ring(0.002, 0.135, 0.549, 341, 137);
          for (let i = 0; i < (soap ? 13 : 43); i++) {
            const f = t.range(256, 1922),
              o = t.range(0.006, soap ? 0.277 : 0.163);
            t.ring(
              o,
              t.range(0.011, 0.056),
              t.range(0.062, soap ? 0.191 : 0.112),
              f,
              f * 1.674,
              0.00071,
            );
            t.dust(o, 0.027, 0.126, f * 1.613, 3.74);
          }
          if (soap) {
            clack(t, 0.005, 0.49, 0.763 * p, steel);
            t.dust(0.092, 0.253, 0.195, 1102, 1.42, 0.041, 4345);
          }
          break;
        }
        case 'sizzle':
        case 'coal':
        case 'catch': {
          const flame = id === 'catch',
            ash = id === 'coal',
            s = gestures[id];
          t.dust(
            0.001,
            s * 0.959,
            0.561,
            ash ? 494 : flame ? 151 : 1567,
            1.036,
            ash ? 0.079 : 0.129,
            flame ? 326 : 841,
            3.46,
          );
          t.dust(0, s * 0.92, 0.384, flame ? 438 : 4288, 0.814, 0.051, flame ? 176 : 6119, 3.869);
          t.dust(0.024, s * 0.953, 0.173, 7341, 0.622, 0.219, 2761, 3.47);
          if (flame) {
            t.ring(0.002, 0.438, 0.711, 162, 57, 0.006, 6.137);
            t.dust(0.008, 0.493, 0.867, 552, 0.868, 0.033, 141, 3.91);
            throwOff(t, 0.016, 0.284, 47, 0.299, true);
          }
          for (let i = 0; i < (ash ? 12 : 64); i++) {
            const f = t.range(746, 6444),
              o = t.range(0.006, 0.91 * s);
            t.dust(
              o,
              t.range(0.005, 0.03),
              t.range(0.028, ash ? 0.86 : 0.36),
              f,
              0.781,
              0.00033,
              f * 0.56,
            );
            if (i % 7 === 0) t.ring(o, 0.029, 0.13, f * 0.456, f * 0.31, 0.00031);
          }
          break;
        }
        case 'splinter':
        case 'break': {
          const glass = id === 'break';
          t.dust(0.001, 0.19, 0.933, glass ? 3812 : 1576, 0.72, 0.0006, 173);
          t.dust(0.007, 0.37, 0.622, 387, 0.829, 0.0046, 136);
          throwOff(t, 0.001, glass ? 0.41 : 0.866, 78, 0.337, true);
          for (let i = 0; i < 16; i++) {
            const time = t.random() ** 2 * (glass ? 0.25 : 0.48);
            clack(
              t,
              0.004 + time,
              t.range(0.21, 0.64),
              p * t.range(0.69, 1.36),
              glass ? spring : fibre,
              t.range(0.076, glass ? 0.393 : 0.141),
            );
          }
          break;
        }
        case 'escapement':
          clack(t, 0.001, 0.571, p * 1.12, fibre, 0.041);
          clack(t, 0.017, 0.716, p * 1.29, spring, 0.081, 0.513);
          t.modes(0.002, 0.129, 0.277, [721, 1163, 1932, 2781], 0.014);
          t.dust(0.018, 0.046, 0.139, p * 3613, 1.071, 0.00073, 2701);
          break;
        case 'reed': {
          // Air escapes through the toy's reed. The slot closes for
          // part of each oscillation and squeals as the pressure falls.
          const amount = t.range(0.139, 0.193),
            n = Math.floor(amount * rate);
          let phase = 0,
            flutter = 0;
          const horn = new Band().set(962, 3.11),
            tube = new Band().set(1691, 4.72);
          for (let i = 0; i < n; i++) {
            const u = i / n,
              age = i / rate;
            const open = (1 - exp(-age * 240)) * (1 - exp(-86 * (amount - age)));
            flutter += 0.207 * (t.random() - 0.5 - flutter);
            const pressure =
              open * (0.98 - 0.27 * u + 0.083 * Math.sin(154 * age) + 0.122 * flutter);
            const f = p * (241 + 113 * pressure + 38 * Math.sin(6.18 * u) + 29 * flutter);
            phase += (6.283185 * f) / rate;
            const flow = Math.max(
              0,
              Math.sin(phase) + 0.296 * Math.sin(phase * 2) - 0.47 + 0.519 * pressure,
            );
            const v = flow * pressure + 0.117 * pressure * flutter;
            if (!(i & 31)) horn.set(754 + pressure * 241, 3.23);
            t.pcm[i + 211] += 0.173 * v + 0.711 * horn.tick(v) + 0.517 * tube.tick(v);
          }
          t.dust(0.001, 0.168, 0.117, p * 2471, 1.36, 0.024, p * 891, 3.26);
          t.modes(0.006 + amount, 0.082, 0.098, [1054, 1948, 2697]);
          break;
        }
        case 'droplets':
          t.dust(0, 0.074, 0.671, 4522, 0.519, 0.0005, 1847);
          t.ring(0.001, 0.089, 0.742, 1361 * p, 211 * p, 0.0014);
          for (let i = 0; i < 13; i++) {
            const f = t.range(937, 3619);
            const at = 0.006 + 0.225 * t.random() ** 2;
            t.ring(
              at,
              t.range(0.021, 0.114),
              t.range(0.081, 0.231),
              f,
              f * t.range(1.11, 1.74),
              0.0018,
            );
            t.dust(at, 0.047, 0.063, f, 0.91, 0.0014);
          }
          break;
        case 'ratchet': {
          const n = 7 + Math.floor(t.random() * 4);
          for (let i = 0; i < n; i++) {
            const u = i / n;
            clack(
              t,
              0.001 + 0.287 * u ** 1.27,
              0.44 + t.range(0, 0.367),
              p * (1 - u * 0.25),
              i % 2 ? steel : fibre,
              0.077,
            );
          }
          break;
        }
        case 'chime':
          t.modes(0.001, 1.051, 0.417, [778, 1083, 1570, 2134, 3111, 5409], 0.002);
          clack(t, 0.001, 0.397, 0.87 * p, fibre, 0.051);
          break;
        case 'machine':
          t.dust(0, 1.091, 0.483, 426, 0.8, 0.093, 176, 3.59);
          t.dust(0.041, 1.014, 0.267, 2614, 1.076, 0.214, 619, 4.47);
          for (let i = 0; i < 13; i++) {
            const u = i / 13;
            clack(t, 0.012 + 0.891 * u ** 1.66, 0.123 * (1 - 0.824 * u), 0.62 * p, cast, 0.138);
          }
          for (let i = 1; i < 11; i++) {
            const f = 126 * p * i * t.range(0.99, 1.012);
            t.ring(0.004, 1.083, 0.361 / i, f, 0.22 * f, 0.031, 3.646);
          }
          break;
      }
    },
  };
}
