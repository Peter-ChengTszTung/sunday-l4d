import { hash2 } from '../../../shared/level';
import {
  along,
  spec,
  form,
  Construction,
  furnish,
  paintFor,
  coated,
  alloy,
  timber,
  type Placement,
} from './surfaces';
import { nickel, brushed } from './joinery';
import { mixPaint, type Point, type V } from '../realism/forge';
import { ink, iron, graphite, paper, chalk, plastic, sides } from '../realism/supply';

import { weave } from '../realism/garments';
import { imprint, inkplate } from '../realism/imprint';

import { sampler } from '../realism/profile';
const { sin, cos, abs, floor, round, min, PI, pow } = Math;

import { labelTile } from '../realism/ledger';
import { lacquer } from './bedding';
import { folded } from './rounds';

// Double-sided case in the authored two metre cell. A central spine
// occludes the opposite side even when the shelves are half bare.
export type Contents =
  | 'reading'
  | 'files'
  | 'clinic'
  | 'pantry'
  | 'grocer'
  | 'laundry'
  | 'gifts'
  | 'service'
  | 'wear';

type Dice = () => number;
const pools = [0xb2a384, 0xb9ae98, 0x938670, 0xbfaf8e, 0xd4be98];
function tinted(id: number) {
  return labelTile(id, 0, 0);
}
export function jacket(
  f: Construction,
  id: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
) {
  f.surface(
    (u, v) => labelTile(id, u, 1 - v),
    1,
    1,
    (u, v) => [x + (u - 0.5) * w, y + v * h, z],
  );
}
// A binding is rounded at the spine. A book can lean into a gap. Measure
// the room occupied by its upper corner before placing the next one.
export function volume(
  f: Construction,
  p: Point,
  w: number,
  h: number,
  d: number,
  key: number,
  lean = 0,
) {
  const [x, y, z] = p,
    co = cos(lean),
    si = sin(lean),
    half = w * 0.5;
  const cover = tinted(64 + key),
    pages = paper(pools[key % pools.length]);
  const at = (a: number, b: number, c: number): V => [
    x + a * co + b * si,
    y + abs(si) * half + b * co - a * si,
    z + c,
  ];
  const leanFace = (s: number) =>
    f.face(
      cover,
      [at(s * half, 0, -d), at(s * half, h, -d), at(s * half, h, 0), at(s * half, 0, 0)],
      [s * co, -s * si, 0],
    );
  if (f.near) {
    leanFace(-1);
    leanFace(1);
    f.face(
      pages,
      [at(-half, h, -d), at(-half, h, 0), at(half, h, 0), at(half, h, -d)],
      [si, co, 0],
    );
    f.face(
      pages,
      [at(-half, 0, -d), at(half, 0, -d), at(half, 0, 0), at(-half, 0, 0)],
      [-si, -co, 0],
    );
    f.face(
      pages,
      [at(half, 0, -d), at(-half, 0, -d), at(-half, h, -d), at(half, h, -d)],
      [0, 0, -1],
    );
    for (const s of sides) {
      const a = half * s,
        b = (half - 0.003) * s;
      f.face(
        cover,
        [at(a, h + 0.001, -d), at(b, h + 0.001, -d), at(b, h + 0.001, 0), at(a, h + 0.001, 0)],
        [si, co, 0],
      );
    }
  } else {
    f.face(
      pages,
      [at(-half, h, -d), at(-half, h, 0), at(half, h, 0), at(half, h, -d)],
      [si, co, 0],
    );
    leanFace(-1);
    leanFace(1);
  }
  f.surface(
    (u, v) => labelTile(64 + key, u, 1 - v),
    f.near ? 4 : 1,
    1,
    (u, v) => at((u - 0.5) * w, v * h, sin(u * PI) * min(0.006, w * 0.177)),
  );
}
export function faceBooks(
  f: Construction,
  y: number,
  offset: number,
  left: number,
  right: number,
  r: Dice,
  files = false,
) {
  let i = 0,
    x = left;
  // A run of titles does not repeat after the per-bay cyclic edition shift.
  const recent: number[] = [];
  const edition = () => {
    let id = floor(r() * 64);
    while (recent.includes(id % 32)) id = (id + 11) % 64;
    recent.push(id % 32);
    if (recent.length > 17) recent.shift();
    return id;
  };
  // A sloping volume rests its upper-right corner on a taller, upright one.
  let brace = 0;

  while (x < right - 0.041) {
    const chance = brace ? 0.5 : r();
    const w = files ? 0.074 + r() * 0.025 : 0.027 + pow(r(), 1.34) * 0.049;
    const h = Math.max(brace, files ? 0.283 + r() * 0.009 : 0.203 + 0.099 * r());
    if (chance < 0.063 && x + 0.35 < right && !files) {
      const count = 2 + floor(r() * 3);
      let up = y;
      for (let j = 0; j < count; j++) {
        const thickness = 0.041 + 0.018 * r();
        const a = new Construction(f.near, {});
        volume(a, [0, 0, 0], thickness, 0.253, 0.205, edition());
        f.put(
          a.g,
          [x + 0.294, up + thickness * 0.5, offset + 0.018 * r()],
          (r() - 0.5) * 0.109,
          0,
          PI * 0.5,
        );
        up += thickness + 0.001;
      }
      x += 0.329;
      continue;
    }
    if (chance < 0.154 && x + 0.227 < right) x += 0.031 + r() * 0.118;
    const lean = chance > 0.923 && x + 0.32 < right ? 0.173 + r() * 0.224 : 0;
    const d = files ? 0.243 : 0.153 + r() * 0.071;
    const span = w * cos(lean) + h * sin(lean);
    if (x + span > right) break;
    const z = offset - 0.028 + r() * 0.052;
    if (files) {
      const id = 40 + (floor(i * 0.43) % 8);
      const c = paper([0x42534f, 0x917552, 0x574e3e, 0x334454, 0x9c8e74][i % 5]);
      const a = new Construction(f.near, {});
      a.block(c, [0, h * 0.5, -d * 0.5], [w, h, d], f.near ? 0.002 : 0);
      jacket(a, id, 0, 0.113, 0.0006, w * 0.886, 0.138);
      if (f.near) {
        a.lathe(
          nickel,
          [0, 0.065, 0],
          2,
          [
            [0, 0.017],
            [0.004, 0.015],
          ],
          8,
        );
        a.lathe(
          ink,
          [0, 0.065, 0.004],
          2,
          [
            [0, 0.011],
            [0.001, 0.011],
          ],
          8,
        );
        a.stamp(chalk, 0, h - 0.031, 0.001, w * 0.84, 0.007);
      }
      f.put(a.g, [x + w * cos(lean) * 0.5, y + w * sin(lean), z], 0, 0, -lean);
    } else volume(f, [x + w * cos(lean) * 0.5, y, z], w, h, d, edition(), lean);
    brace = lean > 0 ? h * cos(lean) + 0.0015 : 0;
    x += span + (brace ? 0.0004 : 0.002 + r() * 0.004);
    i++;
  }
}
function bayHeight(k: Contents) {
  return k === 'reading' || k === 'files' ? 6 : k === 'service' || k === 'wear' ? 4 : 5;
}
function shell(f: Construction, k: Contents) {
  const woodwork = k === 'reading' || k === 'wear',
    side = woodwork ? lacquer() : coated(0.918);
  const base = woodwork ? timber(0x473324) : graphite;
  f.block(base, [0, 0.068, 0], [1.946, 0.136, 1.564], 0.012);
  f.block(side, [0, 2.193, 0], [1.997, 0.092, 1.721], 0.012);
  f.block(base, [0, 1.134, 0], [1.922, 2.035, woodwork ? 0.978 : 0.352], 0.007);
  const cap = woodwork ? timber(0x7a5337) : coated(1.02);
  for (const s of sides) {
    f.block(side, [s * 0.968, 1.117, 0], [0.052, 2.234, 1.693], 0.009);
    f.block(cap, [s * 0.963, 2.207, 0], [0.071, 0.052, 1.729], 0.008);
    f.block(side, [0, 0.109, 0.81 * s], [1.936, 0.121, 0.061], 0.004);
    for (const t of sides) {
      f.block(cap, [s * 0.96, 1.136, 0.842 * t], [0.068, 2.11, 0.047], 0.008);
      f.block(base, [s * 0.967, 0.072, t * 0.839], [0.062, 0.142, 0.044], 0.006);
    }
    if (f.near) {
      f.block(woodwork ? timber(0x996947) : iron, [s * 0.995, 1.11, 0.021], [0.003, 1.961, 1.368]);
      f.block(side, [s * 0.997, 1.11, 0.021], [0.003, 1.926, 1.33]);
    }
  }
}
function shelves(f: Construction, k: Contents, r: Dice) {
  const woodwork = k === 'reading' || k === 'wear';
  const n = bayHeight(k),
    dy = (2.151 - 0.134) / n;
  for (let i = 0; i < n; i++) {
    const y = 0.166 + i * dy;
    const top = woodwork ? timber(0x704a2d) : alloy(0x9b9a88);
    f.block(top, [0, y - 0.018, 0.526], [1.878, 0.036, 0.681], 0.003);
    f.block(
      woodwork ? lacquer() : coated(0.801),
      [0, y - 0.015, 0.867],
      [1.869, 0.038, 0.031],
      0.005,
    );
    if (f.near) {
      for (let j = 0; j < 7; j++) f.pin(iron, (j - 3) * 0.285, y - 0.015, 0.884, 0.0046);
      if (!woodwork)
        for (let j = 0; j < 7; j++) {
          if (hash2(j * 5161, i * 31) < 0.31) continue;
          const x = (j - 3) * 0.276;
          f.stamp(paper(0xd3c5a5), x, y - 0.016, 0.884, 0.103, 0.024);
          const id = 33 + floor(hash2(j * 3123, i * 53) * 846);
          f.print(ink, String(id), x - 0.023, y - 0.016, 0.885, 0.014);
          f.stamp(ink, x + 0.022, y - 0.016, 0.885, 0.03, 0.01);
        }
    }
    if (k === 'reading' || k === 'files') faceBooks(f, y, 0.812, -0.903, 0.909, r, k === 'files');
    else merchandise(f, k, r, y, i);
  }
}
// Retail stock is grouped into short runs of a single size and label,
// with depleted rows and the odd carton put back at an angle.
export function wrappedTin(a: Construction, id: number, w: number, h: number, bottle: boolean) {
  const r = w * 0.5;
  const n = a.near ? 13 : 6;
  const neck = r * (bottle ? 0.424 : 1);
  const shoulder = h * (bottle ? 0.761 : 0.946);
  const c = bottle ? plastic(id > 31 ? 0xdedaca : 0x34483e) : nickel;
  const profile: [number, number][] = [
    [0.0, r * 0.944],
    [0.008, r],
    [shoulder, r],
  ];
  if (bottle)
    profile.push(
      [0.88 * h, neck],
      [0.903 * h, neck * 0.945],
      [h * 0.912, neck * 1.08],
      [h, neck * 1.08],
    );
  else profile.push([h, r * 0.942]);
  if (a.near) {
    a.lathe(c, [0, 0, 0], 1, profile, n);
    for (const yy of bottle ? [0] : [0, h - 0.005]) {
      a.lathe(
        nickel,
        [0, yy, 0],
        1,
        [
          [0, r * 0.993],
          [0.0014, r + 0.0017],
          [0.005, r + 0.0017],
        ],
        n,
      );
    }
    if (bottle)
      a.lathe(
        plastic(0x404643),
        [0, 0, 0],
        1,
        [
          [0.902 * h, neck * 1.01],
          [0.911 * h, neck * 1.123],
          [h + 0.002, neck * 1.1],
        ],
        n,
      );
    else
      a.lathe(
        brushed,
        [0, h + 0.0003, 0],
        1,
        [
          [0, r * 0.837],
          [0.001, r * 0.803],
        ],
        n,
      );
  } else {
    a.lathe(
      c,
      [0, 0, 0],
      1,
      bottle
        ? [
            [0, r],
            [0.74 * h, r],
            [h, neck],
          ]
        : [
            [0, r],
            [h, r],
          ],
      n,
    );
  }
  // A paper band wraps the front and both sides of the tin.
  const radius = r * (a.near ? 1.036 : 1.164);
  a.surface(
    (u, v) => labelTile(id, u, 1 - v),
    a.near ? 12 : 6,
    1,
    (u, v) => {
      const angle = (u - 0.5) * 4.04;
      return [sin(angle) * radius, 0.011 + v * (shoulder - 0.017), cos(angle) * radius];
    },
  );
}
function pack(a: Construction, id: number, w: number, h: number, d: number) {
  const c = paper(pools[(id + 4) % pools.length]);
  a.block(c, [0, h * 0.5, 0], [w, h, d], a.near ? 0.003 : 0);
  jacket(a, id, 0, 0.003, d * 0.5 + 0.0007, w - 0.004, h - 0.006);
  if (!a.near) return;
  const band = paper(
    [0x712d26, 0x544932, 0x563a32, 0x294d48, 0x374e51, 0x714945, 0x374a5d, 0x62502b][id >> 3],
  );
  a.block(band, [0, h - 0.003, 0], [w - 0.001, 0.005, d + 0.001], 0.0008);
  a.block(c, [0, h + 0.0007, 0.013], [w - 0.004, 0.002, d * 0.278]);
  for (const s of sides) {
    const x = (w * 0.5 + 0.0006) * s;
    imprint(a, inkplate.serial, [x, h * 0.296, 0], d * 0.726, min(h * 0.312, 0.056), s * PI * 0.5);
    a.block(band, [x, h * 0.772, 0], [0.0015, h * 0.171, d - 0.007]);
  }
}
const linens = [
  0x798582, 0x545960, 0x96676a, 0x604b3b, 0x74755e, 0x965437, 0xb3a78c, 0x777069, 0x3d4955,
];
function merchandise(f: Construction, k: Contents, r: Dice, y: number, i: number) {
  if (k === 'wear') {
    for (let j = 0; j < 4; j++) {
      if (r() < 0.23) continue;
      const x = (j - 1.5) * 0.459;
      const layers = 2 + floor(r() * 4),
        h = 0.062 + 0.014 * r();
      const dye = floor(r() * linens.length);
      for (let t = 0; t < layers; t++) {
        const tone = linens[(dye + (t === layers - 1 ? 1 : 0)) % linens.length];
        const px = x + (r() - 0.5) * 0.023;
        if (f.near && t >= layers - 2)
          folded(f, tone, [px, y + t * h, 0.665], 0.379, h, 0.297, (r() - 0.5) * 0.088, i + 23 * t);
        else {
          r();
          f.block(weave(tone), [px, y + (t + 0.5) * h, 0.665], [0.373, h - 0.0014, 0.298], 0.009);
        }
        if (f.near && t === layers - 1)
          f.stamp(paper(0xdbcfae), px + 0.074, y + t * h + 0.023, 0.823, 0.045, 0.029);
      }
    }
    return;
  }
  const family =
    k === 'gifts'
      ? [6, 6, 1, 6, 1]
      : k === 'grocer'
        ? [0, 2, 2, 1, 0]
        : k === 'pantry'
          ? [2, 2, 0, 1, 1]
          : k === 'laundry'
            ? [3, 3, 3, 3, 3]
            : k === 'service'
              ? [7, 7, 7, 7]
              : [4, 4, 4, 4, 4];
  const group = family[i];
  let x = -0.898 + r() * 0.063;
  while (x < 0.803) {
    const id = group * 8 + floor(r() * 8);
    const count = 2 + floor(r() * 4);
    const t = r();
    const bottle =
      (group === 4 && t < 0.337) || (group === 3 && t < 0.633) || (group === 6 && t < 0.29);
    const tin = bottle || group === 2 || (group === 7 && t < 0.68);
    const w =
      (group === 7
        ? 0.174
        : group === 0
          ? 0.172
          : group === 4
            ? 0.106
            : group === 2
              ? 0.094
              : group === 6
                ? 0.124
                : 0.145) +
      0.043 * r();
    const h =
      group === 2
        ? w * 1.365
        : group === 4 && !bottle
          ? w * (0.71 + 0.74 * r())
          : group === 7
            ? 0.22 + 0.091 * r()
            : group === 6
              ? 0.145 + 0.132 * r()
              : group === 1
                ? 0.142 + 0.086 * r()
                : 0.241 + 0.068 * r();
    const d = tin ? w : w * (0.481 + r() * 0.39);
    if (x + w > 0.901) break;
    for (let n = 0; n < count && x + w < 0.904; n++) {
      const left = r() < 0.204;
      const deep = !left && r() < 0.291;
      const z = 0.832 - d * 0.5 - 0.064 * r();
      const yaw = (r() - 0.5) * (left ? 0.549 : 0.153);
      const a = new Construction(f.near, {});
      if (tin) wrappedTin(a, id, w, h, bottle);
      else pack(a, id, w, h, d);
      f.put(a.g, [x + w * 0.5, y, z - (left ? d + 0.095 : 0)], yaw);
      if (deep) f.put(a.g, [x + w * 0.5, y, z - d - 0.041], yaw * 0.424);
      x += w + 0.013 + 0.018 * r();
      if (r() < 0.18) x += w * 0.919;
    }
    x += 0.021 + r() * 0.058;
  }
}
export function rack(k: Contents, variant: number) {
  return spec(
    'shelving-' + k + '-' + variant,
    ['shelf'],
    {},
    9,
    form('case', [0, 1.121, 0], [1.998, 2.242, 1.798], (f) => {
      shell(f, k);
      for (const s of sides) {
        const a = new Construction(f.near, {});
        shelves(a, k, sampler(978137 * (variant + 3) + s * 14567 + 13 * k.length));
        f.put(a.g, [0, 0, 0], s === 1 ? 0 : PI);
      }
    }),
  );
}

export const contents: Contents[] = [
  'reading',
  'files',
  'clinic',
  'pantry',
  'grocer',
  'laundry',
  'gifts',
  'service',
  'wear',
];
function assortment({ p, area, dressing, seed, chapter }: Placement): Contents {
  const skin = p.skin;
  if (p.look === 'books' || skin === 'library' || area === 'library' || dressing === 'library')
    return 'reading';
  if (
    skin === 'pharmacy' ||
    ['hospital', 'clinic'].includes(dressing ?? '') ||
    ['lab', 'sleep clinic'].includes(area)
  )
    return 'clinic';
  if (dressing === 'office' || area === 'office') return 'files';
  if (area === 'wardrobe') return 'wear';
  if (area === 'diner' || dressing === 'diner' || area === 'fish market' || dressing === 'cabin')
    return 'pantry';
  if (
    area === 'industrial' ||
    dressing === 'garage' ||
    area === 'plant' ||
    dressing === 'industrial' ||
    skin === 'warehouse'
  )
    return 'service';
  if (area === 'arcade' || dressing === 'arcade' || dressing === 'boardwalk') return 'gifts';
  if (dressing === 'retail' || area === 'boardwalk_shop') {
    if (seed < 0.241) return 'laundry';
    if (seed > 0.785) return 'wear';
    return seed > 0.419 ? 'grocer' : 'gifts';
  }
  if (dressing === 'transit' || area === 'transit') return seed < 0.45 ? 'files' : 'service';
  if (chapter === 'ch2' && seed < 0.529) return 'clinic';
  return seed < 0.26 ? 'laundry' : 'grocer';
}
export function shelve(raw: Placement) {
  const { p } = raw;
  if (p.type !== 'shelf' || (p.look && p.look !== 'books' && p.look !== 'shelf_kit')) return false;
  const a = along(raw);
  const count = round(a.len * 0.5),
    k = assortment(a);
  const woodwork = k === 'reading' || k === 'wear';
  const base = woodwork
    ? 0x754930
    : k === 'clinic'
      ? 0xa4b8ad
      : k === 'files'
        ? 0x6f817b
        : 0x7b776b;
  const dye = mixPaint(base, paintFor(p, 'frame') ?? base, 0.217);
  const start = floor(a.seed * 3);
  for (let j = 0; j < count; j++) {
    const style = (start + j + floor(j / 3)) % 3;
    furnish(a, rack(k, style), dye, 2 * j + 1 - count);
  }
  return true;
}
