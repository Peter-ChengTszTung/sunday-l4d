// Plywood transit cases, broken-down supplies and wrapped loads share
// the original colliding envelopes. Clearance for the tines, straps,
// cladding, lid screws and labels derives from the actual case dimensions.
import { hash2 } from '../../../shared/level';
import { spec, form, furnish, coated, timber, type Placement } from './surfaces';
import { nickel, brushed, pitch, carton } from './joinery';
import {
  M,
  tint,
  mixPaint,
  clamp,
  sub,
  mix,
  type Point,
  type Paint,
  type Section,
} from '../realism/forge';
import { Supply, ink, iron, rub, paper, sides } from '../realism/supply';
import { machined, oxide } from '../realism/workshop';

import { imprint, inkplate } from '../realism/imprint';

const { sin, cos, abs, hypot, floor, round, min, PI, atan2, pow, ceil } = Math;

import { along } from './surfaces';
import { lacquer } from './bedding';
import { skid } from './shelter';

const oxidised = oxide(0x685342),
  steelBand = machined(0x49514b),
  film = (c: number): Paint => [c, M.wrap];
const ash = timber(0xa57d4e),
  heart = timber(0x79543a);

export function beam(
  f: Supply,
  c: Paint,
  p: Point,
  q: Point,
  width: number,
  depth: number,
  r = 0.003,
) {
  const [dx, dy, dz] = sub(q, p);
  const g = new Supply(f.near);
  g.block(c, [0, 0, 0], [hypot(dx, dy, dz), width, depth], f.near ? r : 0);
  f.put(g.g, mix(p, q, 0.5), atan2(-dz, dx), 0, atan2(dy, hypot(dx, dz)));
}
export function crate(
  f: Supply,
  p: Point,
  yaw: number,
  w: number,
  d: number,
  h: number,
  style = 0,
  k = 0,
) {
  const g = new Supply(f.near);
  const fil = f.near ? 0.004 : 0,
    frame = style === 1 ? lacquer(0.863) : style === 2 ? coated(0.78) : timber(0x835733);
  const facing = style === 1 ? lacquer() : style === 2 ? coated(0.93) : timber(0xa87d4d);
  const m = clamp(h * 0.119, 0.066, 0.14),
    a = min(0.061, h * 0.059),
    base = clamp(h * 0.106, 0.039, 0.128);
  const r = w * 0.5,
    t = d * 0.5,
    b = h - base;
  const span = w - 0.04;
  // Runners. The skins and battens rest on them instead of the floor.
  for (const i of [-1, 0, 1])
    g.block(heart, [span * i * 0.4, base / 2, 0], [0.112 * w, base, d - 0.054], fil);
  g.block(
    style === 2 ? pitch : timber(0x44301e),
    [0, h - b / 2, 0],
    [w - 2 * a - 0.039, b - 0.023, d - 2 * a - 0.039],
    fil,
  );
  for (const s of sides) {
    g.block(
      frame,
      [0, h - b / 2 + s * (b * 0.5 - (s === 1 && f.near ? 0.042 : 0.017)), 0],
      [w - 2 * a, 0.034, d - 2 * a],
      fil,
    );
  }
  if (f.near)
    for (let j = 0; j < 6; j++) {
      g.block(
        facing,
        [((j + 0.5) / 6 - 0.5) * (w - 2 * a), h - 0.012, 0],
        [(w - 2 * a) / 6 - 0.007, 0.024, d - 0.019],
        0.003,
      );
    }
  for (let j = 0; j < 4; j++) {
    const z = j % 2 ? r : t,
      extent = j % 2 ? d : w;
    const face = new Supply(f.near);
    const l = extent * 0.5 - 0.006;
    const n = round(extent / 0.162);
    if (f.near) {
      for (let i = 0; i < n; i++) {
        const c =
          style === 1
            ? lacquer(1.087 - 0.176 * hash2(i, k))
            : style === 2
              ? coated(1 - 0.137 * hash2(i + j, k))
              : timber(tint(0xa87d4d, 0.923 + 0.171 * hash2(i + j, k)));
        face.block(
          c,
          [((i - (n - 1) * 0.5) * (extent - 0.056)) / n, b * 0.5, -a - 0.012],
          [(extent - 0.056) / n - 0.004, b - 0.009, 0.024],
          0.003,
        );
      }
    } else face.block(facing, [0, b * 0.5, -a - 0.012], [extent - 0.039, b - 0.006, 0.024]);
    const posts = [-1, 1];
    for (const s of posts) {
      const end = s * (l - 0.5 * m);
      face.block(frame, [end, b * 0.5, -a * 0.5], [m, b, a], fil);
      face.block(
        frame,
        [0, b * 0.5 + s * (b - m) * 0.5, -a * 0.5],
        [2 * l - 2 * m - 0.002, m, a],
        fil,
      );
      if (f.near) {
        for (const y of [0.027, m - 0.025, b * 0.5, b - m + 0.029, b - 0.029])
          face.pin(oxidised, end + (y < b * 0.5 ? -0.016 : 0.011), y, 0.001, 0.0071);
        face.block(oxidised, [end, m * 0.5, 0.004], [m - 0.019, 0.023, 0.008], 0.0028);
      }
    }
    if (style === 0 || (style === 1 && j % 2)) {
      const a = -l + m + 0.046,
        bx = l - m - 0.046,
        sign = j % 2 ? -1 : 1;
      beam(
        face,
        frame,
        [sign * a, m + 0.027, -0.026],
        [sign * bx, b - m - 0.027, -0.026],
        m * 0.87,
        0.048,
      );
      if (f.near)
        for (const t of [0.076, 0.924])
          face.pin(
            iron,
            sign * (a + (bx - a) * t),
            m + 0.027 + (b - 2 * m - 0.054) * t,
            -0.002,
            0.0075,
          );
    } else {
      const y = b * 0.5;
      face.block(
        style === 2 ? steelBand : frame,
        [0, y, -a * 0.542],
        [extent - m * 2 - 0.02, m * 0.586, a * 0.891],
        fil,
      );
    }
    if (style === 2) {
      const h1 = b - 0.081;
      for (const side of sides) {
        const x = side * extent * 0.297;
        face.block(brushed, [x, h1, 0.011], [0.083, 0.149, 0.023], fil);
        face.block(iron, [x, h1 - 0.019, 0.026], [0.069, 0.082, 0.015], fil);
        if (f.near) face.pin(pitch, x, h1 - 0.037, 0.034, 0.008);
      }
      face.block(pitch, [0, b * 0.61, -a], [0.281, 0.092, 0.016], 0.008);
      face.cord(
        nickel,
        [
          [-0.123, b * 0.61, -a],
          [-0.123, b * 0.592, -0.017],
          [0, b * 0.586, -0.025],
          [0.123, b * 0.592, -0.017],
          [0.123, b * 0.61, -a],
        ],
        0.009,
      );
    }
    if (f.near) {
      if ((j + k) % 3 !== 1) {
        const size = min(0.271, b * 0.262, extent * 0.22),
          x = (j % 2 ? 1 : -1) * extent * 0.217,
          y = b * 0.694;
        const cell = j % 2 === 0 ? inkplate.freight + ((k + j) % 4) : inkplate.numbers;
        face.block(paper(0xad9773), [x, y, -a + 0.001], [size * 1.072, size * 0.927, 0.003]);
        imprint(face, cell, [x, y, -a + 0.003], size * 1.032, size * 0.893, 0, 0, 0.026);
      }
      if (style === 0 || j % 2 === 0)
        face.print(ink, k % 2 ? '34 HN' : 'PORT 7', 0, m * 0.501, 0.0014, m * 0.48);
    }
    const angle = j * PI * 0.5;
    g.put(face.g, [sin(angle) * z, base, cos(angle) * z], angle);
  }
  if (style !== 2) {
    for (const s of sides) {
      const x = w * 0.369 * s;
      g.block(steelBand, [x, h + 0.002, 0], [0.026, 0.004, d + 0.014], 0.001);
      for (const t of sides) {
        const z = t * (d * 0.5 + 0.006);
        g.block(steelBand, [x, base + b * 0.5, z], [0.024, b + 0.012, 0.005], 0.002);
        if (f.near) {
          g.block(brushed, [x, b * 0.321 + base, z], [0.041, 0.059, 0.019], 0.007);
          g.block(iron, [x, b * 0.321 + base, z + t * 0.008], [0.031, 0.027, 0.011], 0.004);
        }
      }
    }
  }
  f.put(g.g, p, yaw);
}

// Plastic under tension around individual cartons. The shrinkage at
// each join is renewed when the cloth winds around the next carton.
export function wrapped(
  f: Supply,
  p: Point,
  yaw: number,
  w: number,
  d: number,
  h: number,
  c: number,
  k: number,
) {
  const g = new Supply(f.near);
  const n = ceil(h / 0.42),
    r = w * 0.5,
    q = d * 0.5;
  const a = film(c);
  const rings: Section[] = [];
  const centre = (j: number) => 0.008 * cos(j * 17 + 9 * k);
  const sample = (u: number, v: number, j: number): Section => [
    (h * (j + v)) / n,
    r + u,
    q + u,
    centre(j),
    0.004 * cos(j + 12 * k),
    0.138,
  ];
  for (let i = 0; i < n; i++) {
    rings.push(sample(-0.036, 0.004, i), sample(-0.012, 0.051, i));
    if (f.near)
      rings.push(
        sample(-0.008, 0.116, i),
        sample(-0.009, 0.203, i),
        sample(-0.003, 0.224, i),
        sample(-0.003, 0.239, i),
        sample(-0.011, 0.262, i),
        sample(-0.009, 0.523, i),
        sample(-0.007, 0.731, i),
      );
    rings.push(sample(-0.014, 0.946, i), sample(-0.036, 0.99, i));
  }
  g.loft(
    (u, v, i, j) =>
      film(
        tint(
          c,
          0.91 + 0.096 * hash2(k, floor((v + 0.017) * n)) + 0.036 * cos(i * 7) + 0.022 * cos(j),
        ),
      ),
    rings,
    f.near ? 64 : 16,
    true,
    ([x, y, z], a, i, j) => {
      const k =
        j === 0 || j === rings.length - 1
          ? 1
          : 1 - 0.025 * pow(abs(sin(2 * a)), 9) + 0.004 * cos(i * 3);
      return [x * k, y, z * k];
    },
  );
  const cover = paper(0xdfd1ae);
  for (let s = 0; s < 4; s++) {
    const yaw = (s * PI) / 2,
      depth = s % 2 ? r : q,
      span = s % 2 ? q : r;
    const t = new Supply(f.near),
      x = span * 0.591,
      y = h * 0.531;
    for (const sign of sides) {
      t.block(steelBand, [sign * x, h * 0.5, 0.007], [0.026, h, 0.007], f.near ? 0.003 : 0);
      if (f.near) {
        t.block(brushed, [sign * x, h * 0.29, 0.012], [0.037, 0.062, 0.011], 0.004);
        t.block(oxidised, [sign * x, h - 0.024, 0.01], [0.068, 0.044, 0.012], 0.003);
      }
    }
    if (f.near) {
      const w1 = min(0.342, span * 0.694),
        h1 = min(h * 0.687, w1 * 0.778);
      const slip = new Supply(true);
      slip.block(cover, [0, 0, 0], [w1, h1, 0.004], 0.001);
      imprint(slip, inkplate.freight + ((k + s) % 4), [0, 0, 0.003], w1 * 0.979, h1 * 0.962);
      for (const h of sides)
        slip.block(paper(0xb9a074), [w1 * 0.364 * h, h1 * 0.483, 0.004], [0.058, 0.049, 0.001]);
      t.put(
        slip.g,
        [(hash2(k, s) - 0.5) * span * 0.372, y + 0.126 * cos(k * 11 + s), 0.011],
        0,
        0,
        0.091 * sin(k * 6.7 + s),
      );
    }
    g.put(t.g, [depth * sin(yaw), 0, depth * cos(yaw)], yaw);
  }
  for (const s of sides) {
    g.block(steelBand, [s * r * 0.591, h + 0.001, 0], [0.026, 0.003, d + 0.017], 0.0013);
    g.block(steelBand, [0, h + 0.004, s * q * 0.591], [w + 0.024, 0.003, 0.026], 0.0012);
  }
  f.put(g.g, p, yaw);
}
function skidUnit(f: Supply, p: Point, yaw: number, w: number, d: number, h = 0.135) {
  const g = new Supply(f.near);
  if (f.near) skid(g, w, d, h);
  else {
    for (let j = -1; j <= 1; j++)
      g.block(heart, [j * w * 0.412, h * 0.451, 0], [w * 0.164, h * 0.902, d]);
    g.block(ash, [0, h * 0.916, 0], [w, h * 0.168, d]);
  }
  f.put(g.g, p, yaw);
}
export function consignment(k: number) {
  return spec(
    'cargo-' + k,
    ['crate'],
    {},
    18,
    form('base', [0, 0.95, 0], [1.962, 1.9, 1.962], (f) => {
      if (k === 1 || k === 3) {
        skidUnit(f, [0, 0, 0], 0, 1.871, 1.811, 0.128);
        wrapped(f, [0.013, 0.128, 0], -0.01, 1.812, 1.78, 1.767, k === 1 ? 0x685945 : 0x637074, k);
      } else {
        crate(f, [0, 0, 0], 0, 1.866, 1.84, 1.896, k === 2 ? 2 : k === 4 ? 1 : 0, k);
      }
    }),
    form('load', [0, 2.55, 0], [1.893, 1.3, 1.89], (f) => {
      if (k === 0) {
        crate(f, [0.063, 0, -0.156], 0.139, 1.338, 1.217, 1.294, 1, 6);
      } else if (k === 1) {
        crate(f, [-0.067, 0, 0.034], -0.05, 1.591, 1.526, 1.294, 0, 3);
      } else if (k === 2 || k === 5) {
        const a = k === 2 ? 0.076 : -0.034;
        skidUnit(f, [0.048, 0, 0.051], a, 1.529, 1.429);
        wrapped(
          f,
          [0.048, 0.135, 0.051],
          a,
          1.433,
          1.383,
          1.059 + 0.001 * (k % 2),
          k === 2 ? 0x475650 : 0x948064,
          k,
        );
        f.block(steelBand, [0, 1.173, 0], [0.041, 0.034, 0.037]);
        // Two timber dunnage battens let the next lift clear the banding.
        for (const s of sides)
          beam(f, heart, [s * 0.508, 1.248, -0.693], [s * 0.527, 1.248, 0.719], 0.103, 0.092);
      } else if (k === 3) {
        for (const s of sides)
          for (const t of sides)
            for (let i = 0; i < 3; i++) {
              const w = i === 2 ? 0.679 : 0.735;
              if (s === -1 && t === -1 && i === 2) continue;
              const col = mixPaint(0x96704b, 0xb89669, hash2(s * 3 + i, t * 7));
              carton(
                f,
                [s * 0.379, 0.433 * i, t * 0.344],
                0.039 * sin(12 * i + 7 * s * t),
                [w, 0.429, i === 2 ? 0.608 : 0.646],
                col,
              );
            }
      } else {
        crate(f, [-0.084, 0, 0.163], -0.214, 1.287, 1.183, 1.3, 2, 4);
      }
    }),
  );
}
export function loaded(id: number) {
  return spec(
    'skid-' + id,
    ['pallet'],
    {},
    13,
    form('skid', [0, 0.623, 0], [1.954, 1.246, 1.94], (f) => {
      skidUnit(f, [0, 0, 0], 0, 1.792, 1.649, 0.137);
      if (id === 0) crate(f, [0.039, 0.137, 0], 0.08, 1.472, 1.406, 0.931, 1, 3);
      else if (id === 1) {
        for (let i = 0; i < 5; i++)
          skidUnit(
            f,
            [0.021 * sin(61 * i), 0.137 * (i + 1), 0.047 * cos(11 * i)],
            0.031 * sin(4 * i),
            1.711,
            1.584,
            0.137,
          );
        if (f.near)
          for (const s of sides) {
            f.block(rub, [0.532 * s, 0.492, 0], [0.041, 0.675, 1.704], 0.003);
            f.block(steelBand, [0.53 * s, 0.614, 0.846], [0.061, 0.087, 0.018], 0.006);
          }
      } else if (id === 2) {
        for (const s of sides)
          for (const t of sides)
            carton(
              f,
              [s * 0.397, 0.138, t * 0.355],
              0.017 * t - 0.013 * s,
              [0.778, 0.52, 0.677],
              s < 0 ? 0x936641 : 0xa8845a,
            );
        carton(f, [-0.316, 0.662, -0.037], 0.122, [0.602, 0.298, 0.583], 0x99754f, true);
        carton(f, [0.347, 0.662, 0.291], -0.131, [0.599, 0.281, 0.448], 0x927957);
      } else
        wrapped(
          f,
          [0, 0.137, 0.022],
          -0.021,
          1.699,
          1.501,
          0.928,
          id === 3 ? 0x85755d : 0x455457,
          id,
        );
    }),
  );
}
const dyes = [0x89653e, 0x805d46, 0x576251, 0x60786e, 0x866644, 0x746044];
export function freight(place: Placement) {
  const { p, seed, len, wid } = place;
  if (p.look || (p.type !== 'pallet' && p.type !== 'crate')) return false;
  const a = along(place);
  const nx = round(len / 2),
    nz = round(wid / 2);
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < nx; j++) {
      const roll = hash2(p.x * 47 + j, p.z * 73 + k),
        slot = hash2(p.x * 31 + j * 7 + 3, p.z * 53 + k * 19);
      const id = p.type === 'pallet' ? floor(roll * 5) : floor(roll * 6);
      const paint = mixPaint(dyes[id], p.color ?? 0x9a805c, p.color ? 0.32 : 0.094);
      const turn = floor(seed * 4);
      const yaw = (slot - 0.5) * 0.054 + turn * PI * 0.5;
      const w = len / nx,
        d = wid / nz;
      furnish(
        a,
        p.type === 'pallet' ? loaded(id) : consignment(id),
        paint,
        (j + 0.5 - nx * 0.5) * w,
        (k + 0.5 - nz * 0.5) * d,
        0,
        yaw,
        (turn % 2 ? d : w) * 0.5,
        1,
        (turn % 2 ? w : d) * 0.5,
      );
    }
  return true;
}
