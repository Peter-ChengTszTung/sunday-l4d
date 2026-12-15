import { timberAt } from '../realism/deck';
import { deckFoot } from '../realism/venues';
/** Foot, clothing and impact synthesis. A time-ordered series of contacts
 * excites the surface. Material definitions store no waveform data. */
import { F, type Level } from '../../../shared/level';
import type { Surface } from '../realism/contact';
import { type Recipe, type Take, clip } from './pcm';

export type Ground =
  | 'concrete'
  | 'tar'
  | 'gravel'
  | 'lawn'
  | 'sand'
  | 'tile'
  | 'wood'
  | 'wet'
  | 'mat'
  | 'steel'
  | 'vinyl';
export type ContactMaterial = Surface | 'infected' | 'armour';
export interface Step {
  x: number;
  y: number;
  z: number;
  speed: number;
  foot: number;
  crouch?: boolean;
  drag?: number;
  mass?: number;
  infected?: boolean;
}
/** Uses the campaign's real storey, floor and area style at each sole.
 * The rain in Last Stop darkens exterior pavement. */
export function footing(level: Level, area: string, x: number, y: number, z: number): Ground {
  if (level.speedAt(x, y, z, 0.5) < 1) return 'steel';
  const f = level.floorAt(x, y, z);
  switch (f) {
    case F.ASPHALT:
      return level.def.id === 'ch1' ? 'wet' : 'tar';
    case F.SIDEWALK: {
      if (timberAt(level.def, x, y, z)) return 'wood';
      return level.def.id === 'ch1' ? 'wet' : 'concrete';
    }
    case F.CONCRETE:
      return 'concrete';
    case F.DIRT:
      return level.def.id === 'ch6a' ? 'sand' : 'gravel';
    case F.GRASS:
      return 'lawn';
    case F.TILES:
      return 'tile';
    case F.SAFE:
      return deckFoot(level.def, x, y, z) ?? 'tile';
    case F.WATER:
      return 'wet';
    case F.WOOD:
      return 'wood';
  }
  switch (area) {
    case 'cineplex':
    case 'arcade':
    case 'office':
      return 'mat';
    case 'garage':
    case 'underpass':
    case 'industrial':
      return 'concrete';
    case 'laundry':
    case 'lab':
    case 'pizzeria':
    case 'diner':
      return 'tile';
    case 'plant':
      return 'steel';
    case 'pavilion':
    case 'boardwalk_shop':
    case 'wardrobe':
      return 'wood';
    case 'fish market':
      return 'wet';
  }
  return 'vinyl';
}
const grounds: Record<
  Ground,
  {
    body: number;
    tap: number;
    high: number;
    bite: number;
    decay: number;
    res: number[];
    grit: number;
    weight: number;
  }
> = {
  // Contact resonance, centre of the initial crack and the shoe texture.
  concrete: {
    body: 126,
    tap: 1160,
    high: 3150,
    bite: 0.45,
    decay: 0.083,
    res: [367, 653, 1028, 2781],
    grit: 13,
    weight: 0.056,
  },
  tar: {
    body: 103,
    tap: 845,
    high: 2240,
    bite: 0.38,
    decay: 0.053,
    res: [244, 447, 998],
    grit: 34,
    weight: 0.08,
  },
  gravel: {
    body: 83,
    tap: 661,
    high: 2160,
    bite: 0.31,
    decay: 0.044,
    res: [212, 418],
    grit: 83,
    weight: 0.15,
  },
  lawn: {
    body: 89,
    tap: 430,
    high: 4590,
    bite: 0.18,
    decay: 0.05,
    res: [170, 344],
    grit: 43,
    weight: 0.083,
  },
  sand: {
    body: 77,
    tap: 355,
    high: 1560,
    bite: 0.23,
    decay: 0.038,
    res: [142],
    grit: 95,
    weight: 0.048,
  },
  tile: {
    body: 133,
    tap: 1420,
    high: 4670,
    bite: 0.58,
    decay: 0.132,
    res: [445, 918, 1614, 3365, 4820],
    grit: 4,
    weight: 0.027,
  },
  wood: {
    body: 121,
    tap: 727,
    high: 2352,
    bite: 0.39,
    decay: 0.196,
    res: [176, 276, 394, 766, 1532],
    grit: 7,
    weight: 0.044,
  },
  wet: {
    body: 103,
    tap: 822,
    high: 3650,
    bite: 0.34,
    decay: 0.08,
    res: [193, 554, 907],
    grit: 21,
    weight: 0.069,
  },
  mat: {
    body: 98,
    tap: 468,
    high: 1850,
    bite: 0.14,
    decay: 0.064,
    res: [182, 328],
    grit: 11,
    weight: 0.033,
  },
  steel: {
    body: 148,
    tap: 1532,
    high: 4126,
    bite: 0.62,
    decay: 0.365,
    res: [229, 447, 795, 1125, 2137, 3461],
    grit: 9,
    weight: 0.036,
  },
  vinyl: {
    body: 111,
    tap: 880,
    high: 2910,
    bite: 0.415,
    decay: 0.1,
    res: [318, 543, 964, 1658],
    grit: 5,
    weight: 0.038,
  },
};

function scatter(
  t: Take,
  start: number,
  duration: number,
  n: number,
  gain: number,
  lo: number,
  hi: number,
  sustain = 0.016,
) {
  for (let i = 0; i < n; i++) {
    const life = t.random(),
      at = start + duration * life ** 1.42;
    const size = t.range(0.51, 1.4),
      hz = t.range(lo, hi) / size;
    const v = gain * (1 - 0.69 * life) * t.range(0.25, 1.4);
    t.dust(at, sustain * size, v, hz, t.range(0.71, 2.7), 0.00035);
    if (i % 4 === 0) t.ring(at, sustain * 1.5 * size, v * 0.376, hz * 0.71, hz * 0.68);
  }
}
function spray(t: Take, start: number, size: number, gain: number, n: number) {
  t.dust(start, 0.142 * size, 0.33 * gain, 732, 1.2, 0.007, 294);
  t.dust(start + 0.016, 0.218 * size, 0.21 * gain, 3200, 0.88, 0.012, 5480);
  for (let i = 0; i < n; i++) {
    const r = t.random(),
      at = start + size * (0.007 + 0.34 * r * r),
      v = gain * t.range(0.017, 0.12) * (1 - 0.65 * r);
    const f = t.range(554, 3600) / size;
    t.ring(at, t.range(0.013, 0.059), v, f * 0.62, f);
    t.dust(at, 0.021, v * 0.74, f * 1.4, 2, 0.001);
  }
}
function compress(t: Take, ground: Ground, start: number, amplitude: number, heel: boolean) {
  const g = grounds[ground],
    k = amplitude,
    rate = t.range(0.86, 1.16) * (heel ? 1 : 1.23);
  const attack = heel ? 0.002 : 0.007;
  const age = heel ? 1 : 1.36;
  t.dust(start, 0.184 * age, 0.435 * k, g.body * rate, 0.96, attack * 1.5, 73);
  t.dust(start + 0.004, 0.104 * age, 0.32 * k, g.tap * 0.42 * rate, 0.79, attack * 2, g.body);
  t.ring(start, 0.097 * age, 0.345 * k, g.body * rate * 1.52, g.body * 0.65, attack * 2, 4.67);
  t.dust(start + 0.002, 0.037 * age, g.bite * k, g.tap * rate, 1.2, attack * 0.47, g.tap * 0.81);
  t.dust(start, 0.057 * age, g.bite * 0.77 * k, g.high * rate, 0.61, attack, g.high * 0.61);
  t.modes(start + 0.002, g.decay, k * g.bite * 0.48, g.res);
  scatter(
    t,
    start + 0.004,
    0.115 * age,
    g.grit,
    g.weight * k,
    g.high * 0.45,
    g.high * 1.63,
    ground === 'lawn' ? 0.033 : 0.014,
  );
  if (ground === 'sand' || ground === 'gravel' || ground === 'lawn') {
    t.dust(start + 0.004, 0.221, 0.21 * k, g.high * 0.52, 0.93, 0.017, g.high * 0.88);
    t.dust(start + 0.006, 0.147, 0.13 * k, g.high * 1.41, 0.75, 0.016, g.high * 0.64);
  }
  if (ground === 'wood' && t.random() < 0.42) {
    const h = t.range(586, 891);
    for (let i = 0; i < 7; i++) {
      const v = t.range(0.009, 0.045) * k;
      t.ring(start + 0.053 + i * (0.0055 + 0.00023 * i), 0.036, v, h, h * 0.95, 0.001);
    }
  }
  if (ground === 'wet') spray(t, start + 0.006, 0.86, k, 30);
}

/** Heel strike, rolling transfer to the forefoot, loose aggregate
 * settling, then a short pivot/scuff. Cloth follows on the off-beat. */
export function sole(ground: Ground): Recipe {
  return {
    name: 'sole/' + ground,
    variants: 7,
    seconds: 0.47,
    drive: 1.46,
    render(t, index) {
      const g = grounds[ground],
        offset = t.range(0.048, 0.097);
      compress(t, ground, 0.001, t.range(0.91, 1.06), true);
      compress(t, ground, offset, t.range(0.46, 0.81), false);
      const scuff = offset + t.range(0.035, 0.063);
      t.dust(scuff, 0.16, 0.076, g.high, 0.73, 0.019, g.high * 0.51);
      t.dust(scuff - 0.021, 0.19, 0.118, g.tap * 0.6, 1.12, 0.013, 221);
      if ((ground === 'tile' || ground === 'vinyl') && index % 3 === 1) {
        const f = t.range(1470, 2156);
        t.ring(scuff, 0.047, 0.042, f, f * 0.71, 0.006, 3.25);
        t.dust(scuff, 0.06, 0.06, f, 7.3, 0.004, f * 0.74);
      }
    },
  };
}
function brush(t: Take, o: number, duration: number, v: number, body: number) {
  for (let i = 0; i < 5; i++) {
    const at = o + duration * t.range(0, 0.33);
    const base = body * t.range(0.63, 1.7);
    t.dust(
      at,
      duration * t.range(0.45, 0.92),
      v * t.range(0.32, 0.68),
      base,
      t.range(0.59, 1.35),
      duration * 0.16,
      base * t.range(0.53, 1.26),
    );
  }
  scatter(t, o + 0.033, duration * 0.53, 16, v * 0.23, body * 1.1, body * 2.3, 0.029);
}
export type Cloth =
  | 'paper'
  | 'belt'
  | 'rush'
  | 'turn'
  | 'crouch'
  | 'drag'
  | 'tape'
  | 'bag'
  | 'jump'
  | 'settle';
export function foley(id: Cloth): Recipe {
  return {
    name: 'cloth/' + id,
    variants: 5,
    seconds: id === 'tape' ? 1.36 : 0.55,
    render(t) {
      const g = t.range(0.92, 1.19);
      switch (id) {
        case 'paper': {
          // One hard crease and the staccato release of buckled fibres,
          // then the quieter dragging of one edge on the surface.
          const f = 2106 * g;
          t.dust(0.001, 0.058, 0.19, f * 1.43, 1.4, 0.001, 0.69 * f);
          scatter(t, 0.005, 0.082, 18, 0.294, f, 6220, 0.017);
          for (let n = 0; n < 4; n++) {
            const x = 0.013 + n * 0.036 + t.range(0.001, 0.022);
            t.dust(x, 0.061, 0.16, f, 0.71, 0.004, 317);
            t.dust(x + 0.005, 0.068, 0.193, 548 * g, 1.31, 0.003, 148);
            scatter(t, x, 0.043, 7, 0.074, 971, 4000, 0.022);
          }
          brush(t, 0.108, 0.214, 0.123, 1340 * g);
          break;
        }
        case 'belt':
          brush(t, 0.003, 0.213, 0.38, 1330);
          brush(t, 0.051, 0.186, 0.25, 3570);
          for (let i = 0; i < 4; i++) {
            const a = t.range(0.063, 0.185);
            t.dust(a, 0.021, 0.24, 2621, 1.4);
            t.modes(a, 0.068, 0.12, [1726, 3141, 5470, 9100]);
          }
          break;
        case 'rush':
        case 'turn':
          brush(t, 0.003, 0.286, 0.58, 548 * g);
          brush(t, 0.022, 0.253, 0.33, 1997);
          t.dust(0.012, 0.313, 0.31, 251, 0.69, 0.039, 98);
          if (id === 'turn') brush(t, 0.049, 0.247, 0.41, 3286);
          break;
        case 'drag':
          brush(t, 0.004, 0.35, 0.51, 1886);
          scatter(t, 0.021, 0.28, 29, 0.28, 1540, 5950, 0.03);
          t.dust(0.032, 0.29, 0.42, 557, 1.87, 0.03, 270);
          break;
        case 'crouch':
          brush(t, 0.005, 0.329, 0.58, 980);
          brush(t, 0.091, 0.316, 0.27, 3375);
          t.dust(0.069, 0.296, 0.31, 365, 0.76, 0.05, 170);
          break;
        case 'bag':
          brush(t, 0.007, 0.229, 0.47, 880);
          t.modes(0.01, 0.103, 0.28, [146, 284, 671]);
          for (let j = 0; j < 3; j++) {
            const a = 0.107 + 0.028 * j + t.range(0, 0.019);
            t.modes(a, 0.12, 0.23, [325, 786, 1323, 2350]);
            t.dust(a, 0.039, 0.35, 970, 1.1);
          }
          brush(t, 0.124, 0.242, 0.33, 2351);
          break;
        case 'tape':
          brush(t, 0.002, 0.181, 0.27, 2460);
          for (const a of [0.097, 0.623]) {
            brush(t, a, 0.364, 0.45, 1574);
            for (let j = 0; j < 65; j++) {
              const d = j / 65;
              const time = a + 0.033 + 0.21 * (1 - (1 - d) ** 1.38);
              const hz = 830 + 1231 * d + t.range(0, 1433);
              t.dust(
                time,
                t.range(0.009, 0.023),
                t.range(0.095, 0.27),
                hz,
                2.1,
                0.00045,
                hz * 1.35,
              );
            }
            t.dust(a + 0.27, 0.096, 0.41, 911, 0.96, 0.007);
            brush(t, a + 0.22, 0.248, 0.22, 1961);
          }
          brush(t, 1.03, 0.281, 0.36, 805);
          break;
        case 'jump':
          t.dust(0, 0.182, 0.375, 151, 1.31, 0.015, 236);
          brush(t, 0.004, 0.263, 0.41, 796);
          brush(t, 0.081, 0.277, 0.25, 2408);
          t.modes(0.12, 0.15, 0.061, [637, 1771, 2123]);
          break;
        case 'settle':
          for (const [at, v] of [
            [0.002, 1],
            [0.065, 0.76],
            [0.19, 0.265],
          ]) {
            t.ring(at, 0.251, v * 0.61, 143 * g, 58 * g, 0.004, 5.1);
            t.dust(at, 0.23, 0.46 * v, 151, 1.1, 0.005, 92);
            t.dust(at, 0.173, 0.32 * v, 480, 0.73, 0.011, 287);
            t.modes(at, 0.127, 0.16 * v, [197, 347, 1160]);
          }
          brush(t, 0.027, 0.324, 0.28, 1161);
          break;
      }
    },
  };
}

const tones: Record<
  Exclude<ContactMaterial, 'infected' | 'water'>,
  [number, number, number, number[]]
> = {
  // Resonant rattle duration, bite, reflection centre, modal frequencies.
  stone: [0.091, 0.52, 2311, [384, 831, 1102, 2026]],
  tile: [0.186, 0.7, 3407, [817, 1529, 2290, 2798, 4655]],
  metal: [0.731, 0.671, 4073, [408, 793, 1773, 2879, 3645, 6250]],
  armour: [0.362, 0.851, 4880, [606, 1140, 2197, 3797, 5781]],
  glass: [0.601, 0.63, 5910, [1053, 1894, 2262, 3871, 6753, 7308]],
  timber: [0.182, 0.476, 1207, [185, 340, 626, 1482, 2127]],
  earth: [0.052, 0.219, 902, [145, 247, 453]],
  cloth: [0.078, 0.176, 605, [213, 363]],
};
function rupture(t: Take) {
  t.ring(0, 0.131, 0.68, 223, 81, 0.003);
  t.dust(0, 0.162, 0.91, 203, 0.71, 0.002, 118);
  t.dust(0.006, 0.132, 0.73, 713, 1.32, 0.004, 318);
  for (let i = 0; i < 11; i++) {
    const w = t.range(0.053, 0.172),
      at = t.range(0.002, 0.054),
      v = t.range(0.061, 0.238);
    const center = t.range(418, 2152);
    t.dust(at, w, v, center, 1.081, 0.003, center * 0.67);
    t.ring(at, w * 0.67, v * 0.76, center, center * 0.31);
  }
  spray(t, 0.026, 0.65, 0.82, 30);
  scatter(t, 0.016, 0.157, 16, 0.235, 1111, 6130, 0.017);
  brush(t, 0.045, 0.24, 0.132, 998);
}
export function contact(material: ContactMaterial): Recipe {
  const seconds =
    material === 'metal' || material === 'glass'
      ? 0.87
      : material === 'cloth' || material === 'infected'
        ? 0.381
        : 0.57;
  return {
    name: 'contact/' + material,
    seconds,
    variants: 6,
    drive: 1.63,
    render(t) {
      if (material === 'infected') {
        rupture(t);
        return;
      }
      if (material === 'water') {
        t.dust(0.002, 0.116, 0.75, 317, 0.81, 0.004);
        spray(t, 0.004, 1.31, 1.65, 83);
        return;
      }
      const [duration, power, hz, modes] = tones[material];
      const soft = material === 'earth' || material === 'cloth';
      const shard = material === 'tile' || material === 'glass';
      const unit = t.range(0.89, 1.12);
      t.dust(0, 0.052, 0.87, hz, 0.55, 0.00063, hz * 0.51);
      t.dust(0.002, 0.12, 0.61, 466, 0.96, 0.0018, 175);
      t.ring(0.002, 0.13, 0.36, 247 * unit, 98 * unit, 0.002);
      t.dust(0.001, 0.069, power * 0.86, hz * 1.72, 0.54, 0.001, hz * 1.35);
      t.modes(0.004, duration, power * (material === 'metal' ? 0.69 : 0.397), modes);
      if (material === 'timber') {
        for (let j = 0; j < 9; j++) {
          const a = 0.005 + j * 0.004 + t.range(0, 0.006);
          t.dust(a, 0.027, 0.413, 1818, 1.7, 0.0004);
          t.modes(a, 0.053, 0.136, [342, 925, 1650]);
        }
      } else if (soft) {
        brush(t, 0.002, 0.214, 0.46, 856);
      } else if (material === 'armour' || material === 'metal') {
        t.dust(0.002, 0.255, 0.41, hz * 1.05, 0.74, 0.001);
        const f = t.range(1950, 3930);
        if (t.random() > 0.37) t.ring(0.037, 0.26, 0.091, f, f * 0.67, 0.035, 3.83);
      }
      const delay = shard ? 0.002 : 0.035;
      scatter(t, delay, soft ? 0.26 : 0.148, soft ? 51 : 27, 0.227, 1058, hz * 1.27, 0.018);
      if (!soft)
        for (let i = 0, n = shard ? 26 : 7; i < n; i++) {
          const offset = t.random(),
            a = 0.035 + offset ** 1.5 * (shard ? 0.374 : 0.313);
          const f = t.range(0.76, 1.51) * (shard ? 3241 : 1465);
          const v = (shard ? 0.23 : 0.159) * t.range(0.39, 1.3) * (1 - 0.67 * offset);
          t.ring(a, 0.126, v, f, f, 0.00045);
          if (shard) t.ring(a, 0.173, v * 0.8, f * 1.59, f * 1.59, 0.001);
          t.dust(a, 0.029, 0.8 * v, f, 0.861, 0.001);
        }
    },
  };
}
export function cadence(speed: number, isCrouched: boolean) {
  const pace = clip((speed - 0.63) / 5.48);
  return { gain: (0.096 + 0.156 * pace) * (isCrouched ? 0.49 : 1), pitch: 0.9 + 0.157 * pace };
}
