import { beam } from './cargo';
import { imprint, inkplate } from '../realism/imprint';
import { hash2 } from '../../../shared/level';
import {
  spec,
  form,
  Construction,
  furnish,
  coated,
  glass,
  alloy,
  timber,
  type Placement,
} from './surfaces';
import { nickel, brushed, pitch, trim, pale } from './joinery';
import { M, tint, mixPaint, type Point, type Paint, type V } from '../realism/forge';
import { Supply, ink, iron, brass, rub, paper, chalk, plastic, sides } from '../realism/supply';

import { canvas, steel, seam } from '../realism/garments';

const { sin, cos, floor, round, min, max, PI, ceil } = Math;

const chalked = timber(0xd7d1be),
  creosote = timber(0x4a3930),
  sea = timber(0x2e585d),
  coral = plastic(0xc34725),
  twine = canvas(0xcebfa1);
const wash = (value = 1): Paint => [tint(0xffffff, value), M.siding];

// A moulded lifering with four reflective bands and a loose grab line.
export function buoy(f: Supply, p: Point, r = 0.32, tilt = 0) {
  const [x, y, z] = p,
    section = r * 0.241,
    n = f.near ? 12 : 6;
  f.lathe(
    (u) => (cos((u * PI * 2 + tilt) * 4) > 0.765 ? pale : coral),
    p,
    2,
    Array.from({ length: n }, (_, i) => {
      const a = (i * PI * 2) / n;
      return [sin(a) * section, r - section * (1 - cos(a))] as [number, number];
    }),
    f.near ? 64 : 24,
    false,
    true,
  );
  if (!f.near) return;
  for (let i = 0; i < 4; i++) {
    const ang = i * PI * 0.5 - tilt;
    const point = (s: number, d: number, front = 0): V => [
      x + r * d * cos(s),
      y + r * d * sin(s),
      z + front,
    ];
    seam(
      f,
      twine,
      (u) => point(ang + PI * 0.5 * u, 0.94 + 0.186 * sin(PI * u), r * 0.064 * sin(u * 11)),
      14,
      0.0125,
    );
    const path: V[] = [];
    for (let j = 0; j <= 12; j++) {
      let a = (j * PI) / 6;
      path.push(point(ang, 0.759 + 0.264 * cos(a), 0.254 * r * sin(a)));
    }
    f.tube(twine, path, 0.009, 5, false);
  }
}

function shade(
  f: Construction,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  stain: Paint,
) {
  const a = w / 2;
  f.block(creosote, [x, y, z], [w, h, 0.033], 0.005);
  for (const s of sides) {
    f.block(stain, [x + s * (a - 0.029), y, z + 0.027], [0.053, h, 0.063], 0.005);
    f.block(stain, [x, y + s * (h * 0.5 - 0.044), z + 0.031], [w - 0.096, 0.076, 0.054], 0.005);
  }
  const n = f.near ? floor((h - 0.14) / 0.067) : 5,
    gap = (h - 0.15) / n;
  for (let i = 0; i < n; i++) {
    const g = new Supply(f.near);
    g.block(stain, [0, 0, 0], [w - 0.099, gap * 0.98, 0.029], f.near ? 0.004 : 0);
    f.put(g.g, [x, y - (n - 1) * gap * 0.5 + i * gap, z + 0.035], 0, -0.399);
  }
  if (f.near) for (const s of sides) f.pin(iron, x, y + h * s * 0.414, z + 0.061, 0.014);
}

export function transom(
  f: Construction,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  panes: number,
  rail: Paint = chalked,
  awning = false,
  shutters = false,
) {
  const a = w * 0.5,
    b = h * 0.5;
  f.block(creosote, [x, y, z], [w + 0.095, h + 0.087, 0.049], 0.008);
  f.block(glass(0x536b74), [x, y, z + 0.026], [w, h, 0.012], 0.004);
  for (const s of sides) {
    f.block(rail, [x + s * a, y, z + 0.044], [0.062, h + 0.07, 0.074], 0.007);
    f.block(rail, [x, y + s * b, z + 0.051], [w + 0.134, 0.069, s === 1 ? 0.083 : 0.136], 0.006);
    if (shutters) shade(f, x + s * (a + 0.259), y, z + 0.008, 0.387, h + 0.048, sea);
  }
  for (let i = 1; i < panes; i++)
    f.block(rail, [x - a + (i * w) / panes, y, z + 0.038], [0.036, h - 0.04, 0.028], 0.003);
  if (h > 0.582) f.block(rail, [x, y + b * 0.39, z + 0.04], [w - 0.05, 0.027, 0.033], 0.003);
  if (awning) {
    for (const s of sides)
      beam(
        f,
        iron,
        [x + s * a, y + b * 0.59, z + 0.066],
        [x + s * a, y + b - 0.028, z + 0.341],
        0.022,
        0.017,
      );
    const g = new Supply(f.near);
    g.block(wash(0.85), [0, 0, 0], [w + 0.174, 0.028, 0.354], 0.004);
    if (f.near)
      for (let i = 0; i < panes * 3; i++)
        g.block(
          nickel,
          [((i + 0.5) / (panes * 3) - 0.5) * w, 0.017, 0],
          [0.014, 0.017, 0.359],
          0.004,
        );
    f.put(g.g, [x, y + b + 0.062, z + 0.177], 0, 0.41);
  }
}

function doorway(
  f: Construction,
  x: number,
  y: number,
  z: number,
  height: number,
  marine: boolean,

  red = false,
) {
  const deep = red ? timber(0x953d2d) : marine ? sea : creosote;
  const rim = marine ? chalked : timber(0xbd9d72);
  const h = height - 0.068;
  f.block(creosote, [x, y + height * 0.5, z], [1.062, height, 0.09], 0.01);
  for (let s of sides)
    f.block(rim, [x + 0.483 * s, y + height * 0.5, z + 0.04], [0.087, height, 0.127], 0.008);
  f.block(rim, [x, y + height - 0.011, z + 0.051], [1.109, 0.092, 0.123], 0.008);
  f.block(iron, [x, y + 0.02, z + 0.096], [0.88, 0.037, 0.142], 0.007);
  const n = f.near ? 7 : 1;
  for (let i = 0; i < n; i++)
    f.block(
      deep,
      [x + ((0.5 + i) * 0.86) / n - 0.43, y + 0.017 + h * 0.5, z + 0.046],
      [0.86 / n - 0.004, h - 0.02, 0.051],
      0.005,
    );
  for (let side of sides) {
    f.block(deep, [x, y + h * (side < 0 ? 0.14 : 0.946), z + 0.083], [0.84, 0.116, 0.037], 0.006);
    for (const k of [-1, 1])
      if (f.near) f.pin(brass, x + 0.306 * k, y + h * (side < 0 ? 0.14 : 0.946), z + 0.102, 0.011);
    f.block(
      iron,
      [x - 0.369, y + h * (side < 0 ? 0.18 : 0.766), z + 0.082],
      [0.182, 0.048, 0.021],
      0.004,
    );
  }
  f.block(nickel, [x + 0.33, y + h * 0.472, z + 0.085], [0.071, 0.169, 0.021], 0.008);
  f.tube(
    brass,
    [
      [x + 0.33, y + h * 0.49, z + 0.081],
      [x + 0.33, y + h * 0.49, z + 0.161],
      [x + 0.207, y + h * 0.49, z + 0.161],
    ],
    0.016,
    f.near ? 10 : 5,
  );
  if (f.near) f.pin(pitch, x + 0.33, y + h * 0.449, z + 0.092, 0.014);
  if (red) {
    transom(f, x, y + h * 0.738, z + 0.096, 0.498, 0.367, 1);
  } else {
    f.block(wash(0.857), [x, y + h * 0.742, z + 0.082], [0.453, 0.271, 0.021], 0.008);
    f.block(chalked, [x, y + h * 0.742, z + 0.09], [0.413, 0.232, 0.017], 0.009);
    imprint(f, inkplate.address, [x, y + h * 0.742, z + 0.1], 0.357, 0.19);
    f.block(iron, [x, y + 0.123, z + 0.102], [0.732, 0.119, 0.009], 0.003);
  }
}

type Hut = 'chalet' | 'bungalow' | 'mess' | 'changing' | 'lifesaving' | 'roost';
function siding(
  f: Construction,
  w: number,
  base: number,
  h: number,
  stripe: boolean,
  white: boolean,
  salt: number,
) {
  const n = round(w / (f.near ? 0.144 : 0.272));
  const gap = w / n;
  for (let j = 0; j < n; j++) {
    let k = hash2(j + 4, salt + 772);
    const b = (j + 0.5) * gap - w * 0.5;
    const color = white
      ? timber(tint(0xddd6c2, 0.88 + k * 0.118))
      : stripe && floor(((j + 0.51) * w) / n / 0.435) & 1
        ? timber(tint(0xe7e1cb, 0.92 + 0.08 * k))
        : wash(0.83 + 0.17 * k);
    f.block(
      color,
      [b, base + h * 0.5, 0.008 + k * 0.007],
      [gap - 0.003, h, 0.048],
      f.near ? 0.005 : 0,
    );
    if (f.near)
      for (const a of [0.126, h - 0.079])
        f.pin(iron, b + gap * 0.317, base + a, 0.037 + k * 0.007, 0.0064);
  }
  for (const s of sides)
    f.block(
      white ? sea : chalked,
      [s * (w * 0.5 - 0.028), base + h * 0.5, 0.047],
      [0.093, h, 0.07],
      f.near ? 0.006 : 0,
    );
  f.block(white ? sea : chalked, [0, base + 0.035, 0.055], [w - 0.136, 0.07, 0.043], 0.003);
}

// The dimensional roof seam is visible from the cliffs and upper storeys.
export function seamRoof(
  f: Construction,
  w: number,
  d: number,
  h: number,
  rise: number,
  finish: Paint,
  edge: Paint,
  station = false,
) {
  const span = w * 0.5;
  const top = h + rise;
  const z = d * 0.5,
    fall = rise / span;
  const n = f.near ? ceil(span / 0.339) : 4;
  for (let s of sides) {
    beam(f, finish, [0, top, 0], [s * span, h, 0], 0.074, d, 0.009);
    for (let u of sides)
      beam(
        f,
        edge,
        [0, top - 0.036, u * (z - 0.016)],
        [s * span, h - 0.034, u * (z - 0.016)],
        0.139,
        0.065,
        0.007,
      );
    for (let i = 0; i < n; i++) {
      const r = ((i + 0.873) * span) / n;
      f.block(
        finish,
        [s * r, top + 0.044 - fall * r, 0],
        [0.028, 0.04, d - 0.036],
        f.near ? 0.006 : 0,
      );
    }
    f.block(edge, [s * (span - 0.053), h - 0.065, 0], [0.068, 0.105, d - 0.094], 0.006);
    if (station) f.block(sea, [s * (span - 0.031), h - 0.046, 0], [0.061, 0.119, d - 0.083], 0.005);
    if (f.near) {
      const x = s * (span + 0.044),
        d1 = z - 0.096;
      f.lathe(
        brushed,
        [x, h - 0.051, 0],
        2,
        [
          [-d1, 0.059],
          [d1, 0.059],
        ],
        10,
      );
      // Drop runs to the back wall.
      f.tube(
        brushed,
        [
          [x, h - 0.048, -d1 + 0.207],
          [x, h - 0.21, -d1 + 0.207],
          [x - s * 0.174, h - 0.346, -d1 + 0.207],
          [x - s * 0.174, 0.185, -d1 + 0.207],
          [x - s * 0.271, 0.115, -d1 + 0.207],
        ],
        0.039,
        9,
      );
      for (let j = 0; j < ceil(d / 1.043); j++) {
        const v = ((j + 0.5) * d) / ceil(d / 1.043) - z;
        f.block(iron, [s * (span + 0.008), h - 0.067, v], [0.149, 0.054, 0.039], 0.006);
      }
    }
  }
  f.block(edge, [0, top + 0.04, 0], [0.143, 0.075, d + 0.048], 0.018);
}

function stoop(
  f: Construction,
  w: number,
  d: number,
  base: number,
  stilt: boolean,
  dx: number,
  rail: boolean,
) {
  const a = w * 0.5,
    b = d * 0.5,
    ht = 0.093;
  for (let s of sides) {
    const x = (a - 0.14) * s;
    for (let h of [-b + 0.12, 0.1, b - 0.142]) {
      f.block(creosote, [x, base * 0.5, h], [0.167, base, 0.162], 0.009);
      if (f.near) f.block(iron, [x, 0.062, h], [0.174, 0.124, 0.173], 0.004);
    }
    if (stilt) {
      beam(f, trim, [x, 0.056, -b + 0.086], [x, base - 0.121, -0.211], 0.093, 0.096);
      beam(f, trim, [x, 0.056, b - 0.096], [x, base - 0.121, -0.148], 0.087, 0.097);
      f.block(creosote, [x, base - 0.114, 0], [0.132, 0.127, d - 0.052], 0.004);
    }
    f.block(
      rail ? timber(0x764330) : trim,
      [0, base - 0.076, s * (b - 0.032)],
      [w, 0.159, 0.073],
      0.005,
    );
  }
  if (!stilt)
    f.block(iron, [0, (base - 0.069) * 0.5, 0], [w - 0.288, base - 0.069, d - 0.218], 0.016);
  const n = f.near ? ceil(d / 0.172) : 1,
    step = d / n;
  for (let j = 0; j < n; j++)
    f.block(
      timber(tint(0x8f7759, 0.789 + 0.179 * sin(j * 744.4))),
      [0, base - ht * 0.5, -b + (j + 0.5) * step],
      [w - 0.041, ht, step - 0.004],
      f.near ? 0.004 : 0,
    );
  if (stilt) {
    const steps = 2;
    for (let j = 0; j < steps; j++) {
      const y = (base * (2 - j)) / 3,
        z = b + 0.13 + 0.263 * j;
      f.block(timber(0x927757), [dx, y - 0.037, z], [1.004, 0.074, 0.261], 0.009);
      for (const s of sides) {
        f.block(trim, [dx + s * 0.399, y * 0.5, z], [0.081, y - 0.059, 0.247], 0.006);
        if (f.near) f.pin(iron, dx + s * 0.411, y - 0.03, z + 0.13, 0.011);
      }
    }
    // Open space in front of the Under-Bed is centred on local X=0.
  }
  if (rail) {
    const l = b - 0.136;
    for (const u of [-0.488 * a, 0.194 * a, 0.944 * a]) {
      f.block(chalked, [u, base + 0.452, l], [0.067, 0.904, 0.067], 0.005);
      if (f.near) f.block(nickel, [u, base + 0.093, l], [0.082, 0.189, 0.081], 0.004);
    }
    for (const s of [0.481, 0.896])
      f.block(chalked, [0.218 * a, base + s, l], [1.493 * a, 0.056, 0.08], 0.006);
    const sign = plastic(0xa13427);
    f.block(sign, [-0.884, base + 0.692, l + 0.059], [0.61, 0.534, 0.038], 0.012);
    f.cross(paper(0xfff1dc), -0.884, base + 0.692, l + 0.079, 0.374);
    f.block(sign, [0.733, base + 0.692, l + 0.058], [2.49, 0.524, 0.036], 0.012);
    f.print(chalk, 'SAR 04', 0.737, base + 0.692, l + 0.078, 0.281);
    if (f.near)
      for (const s of sides)
        for (let y of [0.483, 0.901]) f.pin(nickel, 0.733 + 1.191 * s, base + y, l + 0.078, 0.013);
  }
}

function cage(f: Construction, w: number) {
  const count = round(w / 1.394);
  const bay = (w - 0.317) / count;
  for (let j = 0; j < count; j++) {
    const x = (j + 0.5 - count * 0.5) * bay;
    f.block(creosote, [x, 1.367, 0.071], [bay - 0.024, 1.361, 0.045], 0.006);
    const col = timber(0xc2bb9d);
    for (let i = 0; i < 3; i++) {
      const y = 0.973 + 0.387 * i;
      for (const s of sides) {
        const u = x + bay * 0.25 * s;
        f.block(
          timber(tint(0x987c58, 0.821 + 0.13 * sin(j * 273 + i * 394))),
          [u, y, 0.099],
          [bay * 0.5 - 0.059, 0.353, 0.041],
          0.005,
        );
        f.lathe(
          pitch,
          [u, y, 0.122],
          2,
          [
            [0, 0.119],
            [0.012, 0.113],
          ],
          f.near ? 15 : 7,
        );
        if (f.near) {
          f.lathe(
            iron,
            [u, y, 0.131],
            2,
            [
              [-0.006, 0.124],
              [0.01, 0.117],
              [0.01, 0.111],
              [-0.013, 0.114],
            ],
            16,
            false,
            true,
          );
          f.pin(nickel, u + 0.173, y + 0.088, 0.124, 0.013);
        }
      }
      f.block(col, [x, y - 0.167, 0.178], [bay - 0.041, 0.052, 0.271], 0.003);
    }
    for (let i = -1; i <= 1; i++)
      f.block(col, [x + i * (bay * 0.5 - 0.016), 1.372, 0.126], [0.043, 1.321, 0.067], 0.004);
    for (const s of sides)
      f.block(col, [x, 1.369 + 0.652 * s, 0.137], [bay - 0.033, 0.085, 0.094], 0.004);
    if (f.near)
      for (const s of sides)
        beam(
          f,
          iron,
          [x + s * bay * 0.42, 0.774, 0.304],
          [x + s * bay * 0.42, 0.563, 0.036],
          0.027,
          0.029,
        );
  }
}

function cottage(f: Construction, style: Hut, W: number, D: number) {
  const island = style === 'changing',
    shore = style === 'chalet' || island,
    station = style === 'lifesaving',
    loft = style === 'roost',
    mess = style === 'mess',
    forest = style === 'bungalow' || mess;
  const h = station ? 2.286 : shore ? 2.326 : 2.199;
  const base = shore ? 0.547 : station ? 0.157 : 0.182;
  const offset = shore ? 0.247 : 0.271;
  const w = W - 0.838,
    d = D - (shore ? 1.519 : 1.428),
    dx = -w * 0.5 + 0.814;
  const pw = W - 0.546,
    pd = D - 0.254;
  const floor = new Construction(f.near, {});
  stoop(floor, pw, pd - (shore ? 0.788 : 0), base, shore, dx, station);
  f.put(floor.g, [0, 0, shore ? -0.178 : 0]);
  const g = new Construction(f.near, {});
  g.block(creosote, [0, (h + base) * 0.5, 0], [w, h - base, d], 0.004);
  const ht = h - base;
  const raised = 2.526 - h;
  const roof = station
    ? alloy(0x3c6d70)
    : forest
      ? ([0x804a37, M.rust] as Paint)
      : loft
        ? steel(0x565953)
        : steel(0x697573);
  const edge = station ? timber(0xb24e38) : loft || forest ? creosote : chalked;
  const bw = W - 0.277,
    bd = D - 0.965;
  seamRoof(g, bw, bd, h, raised, roof, edge, station);
  for (const s of sides) {
    const front = s > 0;
    const v = new Construction(f.near, {});
    siding(v, w, base, ht, shore, station, s + 45);
    v.face(
      station ? chalked : forest ? trim : wash(0.9),
      [
        [-w * 0.5, h - 0.032, 0.016],
        [w * 0.5, h - 0.032, 0.016],
        [0, h + raised, 0.016],
      ],
      [0, 0, 1],
    );
    v.block(edge, [0, h - 0.016, 0.079], [w + 0.128, 0.119, 0.141], 0.004);
    if (f.near && raised > 0.214)
      for (let j = 0; j < 3; j++)
        v.block(iron, [0, h + 0.081 + j * 0.034, 0.028], [0.493 - j * 0.054, 0.022, 0.044], 0.003);
    if (front && loft) cage(v, w);
    else {
      const showDoor = front || (!front && mess);
      if (showDoor)
        doorway(
          v,
          dx,
          base,
          0.039,
          ht - 0.078,
          shore || station,

          station,
        );
      const middle = showDoor ? 0.665 : 0;
      const wide = station
        ? w - (showDoor ? 2.303 : 0.485)
        : mess
          ? w - 3.577
          : loft
            ? 2.957
            : min(w - 0.442 - (showDoor ? 1.569 : 0), 1.61);
      const shutters = !station && !loft && w > 4.24 && !mess;
      transom(
        v,
        middle,
        base + 0.619 * ht,
        0.044,
        wide,
        station ? 0.764 : 0.594,
        max(2, ceil(wide / 0.924)),
        station ? sea : chalked,
        station || mess,
        shutters,
      );
      if (shore && front && w > 4) buoy(v, [w * 0.5 - 0.52, 0.986, 0.184], 0.278, 0.28);
      if (forest && front && f.near) {
        for (let i = 0; i < 5; i++) {
          let x = 0.128 + i * 0.236;
          v.tube(
            timber(tint(0x966b44, 0.93 + 0.15 * cos(i * 15))),
            [
              [x, base + 0.108, 0.13],
              [x + 0.02, base + 0.108, 0.412],
            ],
            0.1,
            10,
          );
          v.tube(
            timber(0xac824f),
            [
              [x + 0.106, base + 0.274, 0.115],
              [x + 0.114, base + 0.274, 0.36],
            ],
            0.103,
            11,
          );
        }
      }
    }
    g.put(v.g, [0, 0, d * 0.5 * s], front ? 0 : PI);
    const side = new Construction(f.near, {});
    siding(side, d, base, ht, shore, station, 19 + s);
    side.block(edge, [0, h - 0.044, 0.087], [d + 0.173, 0.16, 0.103], 0.006);
    if (station) {
      transom(side, 0, base + 0.619 * ht, 0.044, d - 0.409, 0.764, 3, sea);
      buoy(side, [0.593, 0.756, 0.137], 0.32, 0.609);
      side.block(timber(0xad402f), [0, 0.337, 0.051], [d - 0.154, 0.163, 0.063], 0.003);
    } else if (shore || forest) {
      const width = min(1.24, d - 0.676);
      transom(
        side,
        -s * d * 0.124,
        base + 0.623 * ht,
        0.044,
        width,
        0.623,
        2,
        chalked,
        false,
        d > 3.33,
      );
      if (d > 3.231 && shore) buoy(side, [s * d * 0.331, base + 0.87, 0.169], 0.32, 0.242);
      if (shore && d < 3) buoy(side, [s * 0.77, base + 0.694, 0.176], 0.268, 0.25);
    } else transom(side, 0, 1.41, 0.044, d - 0.591, 0.657, 3, sea);
    g.put(side.g, [s * w * 0.5, 0, 0], s * PI * 0.5);
  }
  f.put(g.g, [0, 0, -offset]);
}

function portable(f: Construction) {
  const full = 1.531,
    a = 0.691;
  f.block(rub, [0, 0.087, 0], [full, 0.174, full], 0.043);
  f.block(coated(0.88), [0, 1.227, 0], [full - 0.116, 2.194, full - 0.116], 0.084);
  for (let i = 0; i < 4; i++) {
    const g = new Construction(f.near, {});
    for (let s of sides)
      g.block(coated(0.971), [s * 0.644, 1.241, 0], [0.134, 2.171, 0.134], 0.027);
    if (i) {
      g.block(coated(), [0, 1.232, 0.028], [1.13, 2.106, 0.089], 0.042);
      for (let s of [-1, 0, 1])
        g.block(coated(0.966), [s * 0.347, 1.221, 0.081], [0.268, 1.737, 0.068], 0.032);
    } else {
      g.block(ink, [0, 1.228, 0.025], [1.138, 2.061, 0.085], 0.027);
      g.block(coated(), [0, 1.239, 0.075], [1.102, 2.013, 0.101], 0.045);
      for (let s of sides) {
        g.block(coated(0.938), [0, 1.232 + s * 0.488, 0.126], [0.891, 0.795, 0.083], 0.043);
        g.block(iron, [-0.523, 1.316 + 0.661 * s, 0.141], [0.133, 0.105, 0.041], 0.003);
      }
      g.block(ink, [0.414, 1.207, 0.161], [0.176, 0.203, 0.04], 0.006);
      g.block(chalk, [0.414, 1.25, 0.183], [0.121, 0.062, 0.016], 0.005);
      g.block(plastic(0x98493b), [0.412, 1.25, 0.196], [0.1, 0.035, 0.012], 0.004);
      g.tube(
        nickel,
        [
          [0.411, 1.201, 0.184],
          [0.411, 1.201, 0.244],
          [0.287, 1.201, 0.244],
        ],
        0.019,
        7,
      );
      g.block(pale, [0, 1.728, 0.161], [0.451, 0.271, 0.028], 0.012);
      g.print(ink, 'WC', 0, 1.728, 0.176, 0.151);
    }
    g.block(rub, [0, 2.295, 0.059], [1.26, 0.094, 0.027], 0.01);
    if (f.near)
      for (let i = 0; i < 23; i++)
        g.block(coated(), [(i - 11) * 0.054, 2.301, 0.077], [0.014, 0.101, 0.036], 0.006);
    f.put(g.g, [sin(i * PI * 0.5) * a, 0, cos(i * PI * 0.5) * a], i * PI * 0.5);
  }
  f.loft(
    plastic(0xd7d4bf),
    [
      [2.329, 0.81, 0.81, 0, 0, 0.182],
      [2.392, 0.808, 0.808, 0, 0, 0.182],
      [2.514, 0.717, 0.711, 0, 0, 0.193],
      [2.579, 0.273, 0.283, 0, 0, 0.399],
    ],
    f.near ? 40 : 16,
  );
  f.lathe(
    iron,
    [-0.577, 2.428, -0.486],
    1,
    [
      [0, 0.082],
      [0.146, 0.082],
      [0.146, 0.101],
      [0.191, 0.101],
    ],
    f.n,
  );
}
const sheds = [
  ['chalet', 6, 4],
  ['changing', 4, 6],
  ['lifesaving', 6, 4],
  ['bungalow', 6, 4],
  ['mess', 8, 6],
  ['roost', 8, 4],
] as const;
export const stations = [
  ...sheds.map(([style, w, d]) =>
    spec(
      style,
      ['cabin'],
      {},
      20,
      form('cottage', [0, 1.31, 0], [w, 2.62, d], (f) => cottage(f, style, w, d)),
    ),
  ),
  spec('portable', ['cabin'], {}, 13, form('washroom', [0, 1.31, 0], [2, 2.62, 2], portable)),
];
export function cabin(a: Placement) {
  const { p } = a;
  if (p.type !== 'cabin') return false;
  const i =
    p.look === 'beachhut'
      ? a.chapter === 'ch6a'
        ? 1
        : 0
      : p.look === 'lifeguard'
        ? 2
        : a.chapter === 'ch1'
          ? 5
          : p.w === 1
            ? 6
            : p.w === 4
              ? 4
              : 3;
  const yaw = i === 1 ? -PI * 0.5 : 0;
  let col = p.color ?? 0xac8c67;
  if (i === 3 || i === 4) col = mixPaint(col, 0x9f7142, 0.554);
  else if (i === 5) col = 0x8d8c82;
  else if (i < 2) col = mixPaint(col, 0x4c504e, 0.269);
  furnish({ ...a, yaw }, stations[i], col);
  return true;
}
