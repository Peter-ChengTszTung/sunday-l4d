/** Acoustic scenery. Locations are derived from the chapter's actual
 * geometry. Only the nearest cells are visited, on the ambient clock. */
import { TILE, STOREY } from '../../../shared/constants';
import type { Level } from '../../../shared/level';
import { randomStream, hashSound } from './random';
import type { Recipe, Take } from './pcm';
import { rate, tau, Band } from './pcm';
const { min, sin, round, floor } = Math;
export const textures = {
  drip: [0.57, 5],
  shower: [1.78, 3],
  drain: [1.497, 2],
  leaves: [1.86, 2],
  cover: [1.274, 3],
  line: [1.593, 3],
  timber: [1.065, 2],
  steel: [1.769, 2],
  turbine: [2.41, 2],
  static: [1.1, 2],
  lamp: [1.023, 2],
  wave: [2.89, 3],
  colony: [1.48, 2],
  wing: [0.83, 2],
  gull: [1.67, 3],
  groan: [2.836, 2],
} as const;
export type Texture = keyof typeof textures;
type Site = { x: number; y: number; z: number; texture: Texture; drop: number; pitch: number };
const kinds: Partial<Record<string, Texture>> = {
  leak: 'drain',
  fountain: 'drain',
  tankreef: 'drain',
  bilgepump: 'drain',
  souppot: 'drain',
  tent: 'cover',
  canopy: 'cover',
  awning: 'cover',
  lanterns: 'cover',
  wire: 'line',
  mast: 'line',
  siren: 'line',
  traffic_sign_kit: 'line',
  billboard: 'line',
  wirekit: 'line',
  swing: 'line',
  radio: 'static',
  terminal: 'static',
  console_kit: 'lamp',
  tv: 'static',
  vending_kit: 'turbine',
  hvac: 'turbine',
  dryers: 'turbine',
  pump: 'turbine',
  coffee: 'turbine',
  lift: 'turbine',
  gen: 'turbine',
  hopper: 'steel',
  cabin: 'timber',
  boxcar: 'steel',
  container: 'steel',
  forklift: 'steel',
  crane: 'steel',
  door: 'timber',
  bedframes: 'steel',
  tram: 'steel',
  logs: 'timber',
  pallet: 'timber',
  climber: 'steel',
  beachhut: 'timber',
  stilt: 'timber',
  bench: 'timber',
  pier: 'timber',
  carousel: 'steel',
  ferris: 'steel',
  guideway: 'steel',
  monorail: 'steel',
  tree: 'leaves',
  bush: 'leaves',
  pine: 'leaves',
  junctionbox: 'lamp',
  lightbox: 'lamp',
  marquee: 'lamp',
};
export const areaAir: Record<string, Texture> = {
  arcade: 'static',
  retail: 'lamp',
  cineplex: 'turbine',
  office: 'lamp',
  aquarium: 'drain',
  lab: 'lamp',
  laundry: 'turbine',
  pizzeria: 'turbine',
  diner: 'lamp',
  garage: 'steel',
  plant: 'turbine',
  'fish market': 'drip',
  mirrorhouse: 'timber',
  underpass: 'drip',
  haunted: 'timber',
  pavilion: 'cover',
  wardrobe: 'timber',
};
const size = 12;
const key = (x: number, z: number) => z * 2048 + x;
export class Landmarks {
  private cells = new Map<number, Site[]>();
  private prev?: Site;
  readonly count: number;
  constructor(
    readonly level: Level,
    readonly zone: (x: number, y: number, z: number) => string,
  ) {
    const { def } = level;
    const r = randomStream(hashSound(def.id));
    let n = 0;
    const insert = (texture: Texture | undefined, x: number, y: number, z: number) => {
      if (!texture) return;
      const cell = key(floor(x / size), floor(z / size));
      let items = this.cells.get(cell);
      if (!items) this.cells.set(cell, (items = []));
      const drop = r() * 0.55 + (texture === 'lamp' ? 0.23 : 0.65);
      items.push({ x, y, z, texture, drop, pitch: 0.758 + 0.427 * r() });
      n++;
    };
    for (const p of def.props) {
      const s = p.look ?? p.type;
      const texture =
        kinds[s] ??
        (def.id === 'ch1' && ['car', 'car_kit', 'van_kit', 'dumpster'].includes(s)
          ? 'shower'
          : undefined);
      insert(texture, (p.x + p.w / 2) * TILE, (p.lv ?? 0) * STOREY, (p.z + p.d / 2) * TILE);
    }
    for (const d of def.decos) insert(kinds[d.kind], d.x, d.y ?? 0, d.z);
    for (const l of def.lamps) insert('lamp', l.x, l.y ?? 0, l.z);
    this.count = n;
  }
  /** Alternate two neighbouring objects to avoid a fixed repeating point. */
  nearest(x: number, y: number, z: number) {
    const cx = floor(x / size),
      cz = floor(z / size);
    let best: Site | undefined,
      cost = 115;
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const cell = this.cells.get(key(cx + i, cz + j));
        if (!cell) continue;
        for (const s of cell) {
          const dist = (x - s.x) ** 2 + (z - s.z) ** 2 + 3 * (y - s.y) ** 2;
          if (dist > 119) continue;
          const score = (dist + 1) / s.drop + (s === this.prev ? 41 : 0);
          if (score < cost) {
            best = s;
            cost = score;
          }
        }
      }
    this.prev = best;
    return best;
  }
}
function droplet(t: Take, time: number, g: number, scale: number, hard: number) {
  const f = t.range(818, 4531) * scale;
  const at = time + t.range(0.0005, 0.0046);
  t.dust(time, 0.009, g * 1.6, f * 2.3, 1.263, 0.00024, f * 0.93);
  t.dust(time, 0.032, g * 0.613, f, 1.263, 0.0011, f * 0.52);
  t.ring(at, 0.026, g * 0.47, f * 0.913, f * 1.348, 0.00061);
  t.ring(at, 0.047, g * 0.38, f * 0.437, f * 0.521, 0.00139);
  if (t.random() < hard) t.modes(time, 0.079, g * 0.61, [644, 1311, 4216, 6193], 0.119);
}
function water(t: Take, texture: Texture) {
  const l = t.seconds;
  if (texture === 'drip') {
    droplet(t, 0.003, 1.267, t.range(0.336, 0.681), 0.36);
    droplet(t, 0.014, 0.37, 0.576, 0.17);
    if (t.random() < 0.654) droplet(t, t.range(0.157, 0.331), 0.363, 0.71, 0.08);
    t.dust(0.017, 0.293, 0.126, 816, 1.386, 0.018, 178);
    return;
  }
  const rain = texture === 'shower',
    surf = texture === 'wave';
  const strongest = t.range(0.184, 0.442);
  const attack = strongest * l;
  const n = rain ? 581 : surf ? 389 : 99;
  for (let j = 0; j < n; j++) {
    const u = t.random();
    const w = min(1, u / strongest, (1 - u) / (1 - strongest));
    const scale = (rain ? 0.217 : surf ? 0.145 : 0.27) * w * w * (0.13 + 0.87 * t.random() ** 2.79);
    droplet(t, u * l, scale, rain ? 0.996 : surf ? 0.866 : 0.451, rain ? 0.51 : 0.061);
  }
  if (surf) {
    t.dust(0, l, 0.393, 176, 1.498, attack, 389, 4.147);
    t.dust(0, l, 0.415, 744, 0.759, attack * 1.14, 411, 3.556);
    t.dust(0.154, l * 0.94, 0.296, 3901, 0.463, attack * 1.039, 922, 3.271);
    t.dust(0.8, l - 0.818, 0.143, 2614, 0.852, attack * 0.886, 1644, 2.863);
  } else {
    t.dust(0.013, l * 0.933, 0.147, rain ? 4836 : 712, 0.67, attack, rain ? 1769 : 451, 2.196);
    t.dust(0.037, l * 0.947, 0.116, rain ? 1734 : 273, 1.336, attack * 1.37, 693, 2.464);
  }
}
function bend(t: Take, id: Texture) {
  const steel = id === 'steel',
    wire = id === 'line';
  const start = wire ? t.range(598, 892) : steel ? t.range(322, 507) : t.range(129, 236);
  const l = t.seconds,
    at = wire ? 0.37 : steel ? 0.238 : 0.112;
  const f = t.range(0.526, 1.429) * start;
  const n = new Band().set(start, 15),
    rasp = new Band().set(start * 3.92, 14),
    body = new Band().set(start * 0.446, 5);
  let w = 0,
    pressure = 0,
    phase = 0,
    depth = 0;
  for (let i = 0; i < t.pcm.length; i++) {
    if ((i & 63) === 0) {
      const a = i / rate,
        u = a / l;
      const force = sin(u * 3.14 + 0.194 * sin(13.456 * u));
      const v = (start + (f - start) * force) * (1 + 0.031 * sin(a * 16.16) + 0.014 * sin(a * 98));
      w = (tau * v) / rate;
      pressure =
        min(1, a / at) *
        min(1, (1 - u) * 1.41) *
        (0.537 + 0.264 * sin(u * 8.35) + 0.197 * sin(u * 24));
      depth = 0.34 + 0.189 * sin(u * 31.956) + 0.15 * sin(u * 67.3);
      n.set(v, wire ? 33 : steel ? 18 : 11);
      rasp.set(v * 3.56, 12);
    }
    const g = t.random() + t.random() - 1;
    const rough = depth + 0.146 * t.random();
    const stick = (sin(phase) + 0.41 * sin(phase * 1.987)) * 0.141;
    const noise = n.tick(g) + 0.361 * rasp.tick(g) + 0.946 * body.tick(g);
    t.pcm[i] += (stick * depth + noise * (1.883 + rough)) * pressure;
    phase += w;
  }
  if (!wire) {
    for (let i = 0; i < 9; i++) {
      const o = t.range(0.03, l * 0.83);
      t.dust(o, t.range(0.019, 0.054), t.range(0.11, 0.237), start * 4.1, 1.173, 0.0007, start);
      t.modes(o, 0.129, 0.126, steel ? [387, 982, 1237] : [173, 347, 925], 0.026);
    }
  }
}
function brush(t: Take, cover: boolean) {
  const l = t.seconds;
  const n = cover ? 71 : 298;
  const rising = 0.33 + t.random() * 0.32;
  for (let j = 0; j < n; j++) {
    const u = t.random();
    const a = min(u / rising, (1 - u) / (1 - rising));
    const f = t.range(773, cover ? 2812 : 6741);
    const len = t.range(0.021, 0.143);
    const when = l * u;
    const gain = a * t.range(0.021, 0.233);
    t.dust(when, len, gain, f, 1.02, 0.011, f * t.range(0.58, 2.071));
    if (j % 3 === 0) t.dust(when + 0.016, 0.124, gain * 0.67, f * 0.366, 0.791, 0.016, f * 0.816);
  }
  t.dust(0, l, 0.193, 598, 1.46, l * 0.265, 154, 3.18);
  if (cover) {
    for (let i = 0; i < 12; i++) {
      const when = 0.13 + i * 0.071 + t.range(0.005, 0.041);
      const edge = t.range(0.144, 0.416);
      t.ring(when, 0.11, edge, 191, 58, 0.003);
      t.dust(when, 0.09, edge, 329, 0.877, 0.002, 107);
    }
  }
}
function electric(t: Take, id: Texture) {
  const l = t.seconds,
    fan = id === 'turbine',
    lamp = id === 'lamp';
  const f = fan ? t.range(43, 57) : t.range(59.77, 60.17);
  if (fan || lamp) {
    for (let j = 1; j <= 21; j++) {
      const freq = j * f * t.range(0.997, 1.003);
      const level = (lamp ? (j % 2 ? 0.038 : 0.263) : 0.446) / (1 + 0.24 * j);
      t.ring(
        0.014,
        l - 0.014,
        level,
        freq * t.range(0.977, 1.017),
        freq,
        l * 0.316,
        3.263,
        t.range(0, tau),
      );
    }
    t.dust(
      0.018,
      l - 0.018,
      0.138,
      fan ? 383 : 3428,
      fan ? 2.359 : 8.397,
      l * 0.341,
      fan ? 178 : 2357,
      3.667,
    );
  }
  for (let i = 0; i < (fan ? 21 : 81); i++) {
    const at = t.range(0.006, l * 0.91);
    const v = t.range(0.011, fan ? 0.079 : 0.273);
    const f = t.range(lamp ? 1726 : 532, fan ? 1493 : 4726);
    t.dust(at, t.range(0.002, 0.039), v, f, t.range(0.47, 4.163), 0.0009, f * 0.81);
  }
  if (!fan && !lamp) {
    const offset = t.range(0.048, 0.27);
    t.dust(offset, 0.346, 0.269, 2252, 0.63, 0.009, 589, 4.129);
    t.dust(offset + 0.316, 0.319, 0.142, 1983, 1.916, 0.002, 4035, 3.583);
    t.dust(offset + 0.451, 0.068, 0.236, 2467, 2.471, 0.011, 2776);
  }
}
function sky(t: Take, id: Texture) {
  if (id === 'colony') {
    const count = 3 + floor(t.random() * 4),
      f = t.range(3392, 4742);
    for (let j = 0; j < count; j++) {
      const time = 0.011 + 0.192 * j;
      for (let k = 0; k < 4; k++) {
        const at = time + k * 0.0157;
        t.ring(at, 0.022, t.range(0.124, 0.381), f * 0.931, f, 0.002);
        t.dust(at, 0.027, 0.098, f, 11.379, 0.002, f * 0.95);
      }
    }
  } else if (id === 'wing') {
    for (let j = 0; j < 6; j++) {
      const at = 0.017 + 0.103 * j + t.range(-0.009, 0.011);
      const l = t.range(0.101, 0.198);
      t.dust(at, l, 0.393, 476, 0.72, l * 0.25, 126);
      t.dust(at, l, 0.241, 1326, 1.142, l * 0.21, 3066);
      t.dust(at, l, 0.093, 6223, 0.967, l * 0.226, 1244);
    }
  } else {
    const h = t.range(563, 837);
    let offset = 0.012;
    for (let j = 0; j < 3; j++) {
      const n = t.range(0.312, 0.51);
      const start = round(offset * rate);
      const d = round(n * rate);
      let phase = 0;
      for (let i = 0; i < d; i++) {
        const s = i / d;
        const pressure = min(1, s * 6, (1 - s) * 1.443);
        const wobble = 0.117 * sin(2.15 * s) + 0.037 * sin(15.34 * s);
        const f = h * (0.629 + 0.588 * min(1, s * 6) - 0.367 * s + wobble);
        phase += (tau * f) / rate;
        const v =
          sin(phase) + 0.51 * sin(phase * 2) + 0.342 * sin(phase * 3) + 0.097 * sin(phase * 4);
        t.pcm[start + i] += 0.472 * v * pressure * (1 - 0.216 * j);
      }
      t.dust(offset, n, 0.14, h * 2, 2.83, 0.035, h * 1.35, 4.171);
      offset += n + t.range(0.044, 0.121);
      if (offset > 1.127) break;
    }
  }
}
export function weather(id: Texture): Recipe {
  const [seconds, variants] = textures[id];
  return {
    name: 'weather/' + id,
    variants,
    seconds,
    bass: 42,
    drive: 1.349,
    render(t) {
      switch (id) {
        case 'drip':
        case 'shower':
        case 'wave':
        case 'drain':
          water(t, id);
          break;
        case 'timber':
        case 'steel':
        case 'line':
          bend(t, id);
          break;
        case 'cover':
        case 'leaves':
          brush(t, id === 'cover');
          break;
        case 'turbine':
        case 'lamp':
        case 'static':
          electric(t, id);
          break;
        case 'wing':
        case 'gull':
        case 'colony':
          sky(t, id);
          break;
        case 'groan': {
          const base = t.range(119, 136),
            l = t.seconds;
          for (const h of [1, 1.492, 2.005, 2.994, 4.17, 5.41, 6.168]) {
            const f = base * h;
            t.ring(0.083, l - 0.083, 0.451 / h, f * 0.972, f, 0.546, 2.87, t.random() * tau);
            t.ring(
              0.012,
              l - 0.012,
              0.246 / h,
              f * 1.072,
              f * 1.021,
              0.647,
              3.817,
              t.random() * tau,
            );
          }
          t.dust(0.02, l - 0.02, 0.141, 452, 1.19, 0.333, 193, 3.74);
          break;
        }
      }
    },
  };
}
