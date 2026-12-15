import {
  spec,
  form,
  ornament,
  Construction,
  furnish,
  coated,
  lit,
  type Placement,
} from './surfaces';
import { nickel, brushed } from './joinery';
import { tint, mixPaint, spow } from '../realism/forge';
import { ink, iron, graphite, brass, paper, plastic, sides } from '../realism/supply';

import { canvas, rubber, seam } from '../realism/garments';

import { sampler } from '../realism/profile';
const { sin, cos, sqrt, floor, round, PI } = Math;

import { along } from './surfaces';
import { linen } from './bedding';

const soot = rubber(0x322f29),
  chrome = brushed;

const tau = PI * 2;
// Pressed seat shell and two fitted pads. The profile, lip and
// connecting rail are common to the coach, waiting room and theatre.
type Bank = 'auditorium' | 'shuttle' | 'airport' | 'clinic';
function seat(f: Construction, id: Bank, x: number, fold: boolean) {
  const screen = id === 'auditorium',
    coach = id === 'shuttle',
    metal = id === 'airport',
    near = f.near;
  const base = metal ? coated(0.779) : plastic(0x3a3840);
  const textile = metal ? coated() : linen(0.961);
  const high = coach ? 1.28 : screen ? 1.152 : 0.973;
  const pad = new Construction(near, {});
  const y = screen ? 0.113 : 0.015;
  if (near) {
    pad.loft(
      base,
      [
        [0, 0.226, 0.219, 0, 0, 0.22],
        [0.038, 0.238, 0.234, 0, 0, 0.21],
        [0.078, 0.243, 0.237, 0, 0, 0.27],
      ],
      16,
    );
    pad.loft(
      textile,
      [
        [0.054, 0.231, 0.214, 0, 0, 0.258],
        [0.103, 0.245, 0.239, 0, 0, 0.27],
        [0.14, 0.237, 0.235, 0, 0, 0.346],
        [0.153, 0.182, 0.208, 0, 0, 0.354],
        [0.149, 0.118, 0.139, 0, 0, 0.532],
      ],
      20,
      true,
      ([x, y, z]) => [x, y + 0.027 * z + 0.087 * x * x, z],
    );
    if (!metal)
      seam(
        pad,
        linen(0.728),
        (t) => [
          0.243 * spow(cos(t * tau), 0.271),
          0.113 + 0.0061 * sin(t * tau),
          0.24 * spow(sin(t * tau), 0.271),
        ],
        27,
        0.0036,
      );
  } else pad.block(textile, [0, 0.077, 0], [0.483, 0.141, 0.462], 0.053);
  f.put(pad.g, [x, y + (fold ? 0.634 : 0.328), fold ? -0.019 : 0.081], 0, fold ? -1.321 : -0.033);
  const back = new Construction(near, {});
  const h = high - 0.341;
  if (near) {
    back.loft(
      base,
      [
        [0.016, 0.213, 0.043, 0, -0.027, 0.298],
        [0.102, 0.239, 0.065, 0, -0.032, 0.21],
        [h - 0.117, 0.241, 0.061, 0, -0.054, 0.274],
        [h - 0.043, 0.223, 0.053, 0, -0.041, 0.323],
        [h - 0.009, 0.169, 0.042, 0, -0.04, 0.36],
      ],
      16,
    );
    back.loft(
      textile,
      [
        [0.098, 0.17, 0.043, 0, 0.035, 0.364],
        [0.129, 0.214, 0.062, 0, 0.021, 0.337],
        [0.223, 0.229, 0.068, 0, 0.029, 0.381],
        [h - 0.234, 0.227, 0.063, 0, 0.021, 0.382],
        [h - 0.104, 0.229, 0.066, 0, 0.02, 0.355],
        [h - 0.045, 0.201, 0.061, 0, 0.026, 0.51],
        [h - 0.021, 0.136, 0.046, 0, 0.022, 0.406],
      ],
      20,
      true,
      ([x, y, z]) => [x, y, z + 0.447 * x * x + 0.008 * cos(11 * y)],
    );
    if (metal) {
      for (let j = 0; j < 7; j++)
        back.block(iron, [0, 0.227 + j * 0.038, 0.088], [0.245, 0.013, 0.014], 0.003);
    } else {
      for (let s of sides) {
        seam(
          back,
          linen(0.712),
          (t) => [
            s * (0.179 + 0.022 * sin(t * PI)),
            0.167 + (h - 0.218) * t,
            0.102 + 0.005 * sin(3 * t * PI),
          ],
          11,
          0.004,
        );
      }
      if (coach || screen) {
        back.block(linen(0.943), [0, h - 0.114, 0.075], [0.384, 0.174, 0.102], 0.047);
        if (coach) {
          back.tube(
            chrome,
            [
              [-0.181, h - 0.06, -0.068],
              [-0.168, h + 0.052, -0.102],
              [-0.131, h + 0.084, -0.101],
              [0.129, h + 0.084, -0.101],
              [0.157, h + 0.051, -0.101],
              [0.168, h - 0.083, -0.079],
            ],
            0.021,
            9,
          );
          back.block(tape, [0, 0.303, -0.089], [0.364, 0.191, 0.063], 0.017);
          for (let j = -2; j <= 2; j++)
            back.block(graphite, [j * 0.062, 0.31, -0.121], [0.021, 0.151, 0.021], 0.005);
        }
        if (screen) {
          back.block(linen(0.733), [0, h * 0.551, -0.089], [0.377, h * 0.67, 0.063], 0.029);
          back.block(brass, [0, h - 0.112, -0.116], [0.102, 0.057, 0.006], 0.002);
          back.print(ink, String(round(x / 0.627 + 3.5)), 0, h - 0.111, -0.121, 0.034, false, -1);
        }
      }
    }
    back.block(iron, [0, 0.031, 0], [0.37, 0.101, 0.113], 0.031);
  } else {
    back.block(textile, [0, h * 0.5, 0.007], [0.462, h - 0.021, 0.152], 0.058);
    if (screen) back.block(base, [0, h * 0.43, -0.055], [0.452, h * 0.849, 0.11]);
  }
  f.put(back.g, [x, y + 0.324, -0.154], 0, screen ? -0.213 : -0.16);
  if (near)
    for (let s of sides) {
      f.pin(nickel, x + s * 0.231, y + 0.367, -0.171, 0.044, 0);
      f.block(iron, [x + s * 0.219, y + 0.31, -0.103], [0.057, 0.157, 0.178], 0.016);
    }
}
const tape = canvas(0x323437);
function armrest(f: Construction, x: number, id: Bank, y: number) {
  const screen = id === 'auditorium',
    metal = id === 'airport';
  const cap = metal ? chrome : soot;
  const c = screen ? plastic(0x28262a) : iron;
  f.block(c, [x, y + 0.466, -0.106], [0.058, 0.358, 0.122], 0.012);
  if (!f.near) {
    f.block(cap, [x, y + 0.639, 0.025], [0.084, 0.063, 0.446]);
    return;
  }
  if (!screen) {
    f.tube(
      chrome,
      [
        [x, y + 0.616, -0.227],
        [x, y + 0.646, -0.164],
        [x, y + 0.644, 0.169],
        [x, y + 0.61, 0.203],
        [x, y + 0.408, 0.194],
        [x, y + 0.306, 0.084],
      ],
      0.025,
      8,
    );
  }
  f.block(cap, [x, y + 0.661, -0.023], [0.087, 0.072, 0.346], 0.021);
  if (screen) {
    f.block(c, [x, y + 0.62, 0.119], [0.074, 0.073, 0.122], 0.014);
    f.lathe(
      c,
      [x, y + 0.644, 0.188],
      1,
      [
        [-0.072, 0.045],
        [0.03, 0.061],
        [0.038, 0.057],
        [0.034, 0.049],
        [-0.058, 0.04],
      ],
      12,
      false,
      true,
    );
    f.lathe(
      ink,
      [x, y + 0.584, 0.188],
      1,
      [
        [-0.003, 0.046],
        [0.006, 0.046],
      ],
      10,
    );
  }
}

export function bank(f: Construction, id: Bank, n: number, pattern: number) {
  const screen = id === 'auditorium',
    coach = id === 'shuttle',
    y = screen ? 0.113 : 0.015;
  const pitch = coach ? 0.649 : screen ? 0.627 : 0.612;
  const w = pitch * n;
  if (screen) {
    f.block(tape, [0, 0.057, -0.017], [w + 0.047, 0.114, 1.368], f.near ? 0.008 : 0);
    for (let s of sides) {
      f.block(iron, [0, 0.046, s * 0.682 - 0.017], [w + 0.044, 0.088, 0.036]);
      const g = new Construction(f.near, {});
      g.block(lit(0xe48238), [0, 0.076, 0], [0.312, 0.018, 0.014]);
      g.block(iron, [0, 0.093, 0], [0.348, 0.021, 0.018]);
      f.put(g.g, [(w * 0.5 + 0.025) * s, 0, 0.354], PI * 0.5 * s);
    }
  }
  const total = n < 3 ? 2 : 3;
  for (let i = 0; i < total; i++) {
    const x = (i / (total - 1) - 0.5) * (w - 0.504);
    f.block(iron, [x, y + 0.153, -0.051], [0.107, 0.287, 0.119], f.near ? 0.008 : 0);
    f.block(pitchMetal, [x, y + 0.006, 0.019], [0.136, 0.042, 0.581], f.near ? 0.007 : 0);
    if (f.near) for (let s of sides) f.pin(brass, x, y + 0.023, s * 0.213, 0.016, 1);
  }
  if (!screen) f.block(ink, [0, 0.014, 0.018], [w - 0.453, 0.028, 0.187], 0.006);
  f.block(pitchMetal, [0, y + 0.305, -0.044], [w + 0.021, 0.074, 0.17], f.near ? 0.013 : 0);
  for (let i = 0; i <= n; i++) {
    const x = (i - n * 0.5) * pitch;
    armrest(f, x, id, y);
    if (i < n) seat(f, id, x + pitch * 0.5, screen && pattern >= 0 && (i + pattern * 3) % 5 === 1);
  }
}
const pitchMetal = iron;
const seating = (
  id: string,
  w: number,
  h: number,
  d: number,
  build: (f: Construction) => void,
  detail = 10,
) => spec(id, ['bench'], {}, detail, form('section', [0, h * 0.5, 0], [w, h, d], build));
export const rows = [
  ...[0, 1, 2].map((k) =>
    seating('stalls-' + k, 3.95, 1.31, 1.493, (f) => bank(f, 'auditorium', 6, k), 8),
  ),
  seating('shuttle', 1.411, 1.42, 1.116, (f) => bank(f, 'shuttle', 2, 0), 11),
  ...(['clinic', 'airport'] as const).flatMap((id) =>
    [4, 6].map((n) =>
      seating(id + '-' + n, n * 0.637 + 0.14, 1.017, 1.022, (f) => bank(f, id, n, 0)),
    ),
  ),
];

function cinemaRemainder(f: Construction, soda: boolean) {
  const stripes = (u: number) => (floor(16 * u) % 2 ? paper(0xa43124) : paper(0xece1cb));
  f.lathe(
    stripes,
    [0, 0, 0],
    1,
    [
      [0, 0.083],
      [0.213, 0.119],
      [0.237, 0.124],
    ],
    f.near ? 32 : 12,
  );
  f.lathe(
    paper(0xdc9c51),
    [0, 0.224, 0],
    1,
    [
      [-0.002, 0.126],
      [0.012, 0.126],
    ],
    f.near ? 28 : 11,
  );
  f.lathe(
    paper(0xcaa867),
    [0, 0.232, 0],
    1,
    [
      [-0.001, 0.122],
      [0.024, 0.069],
    ],
    f.near ? 19 : 9,
  );
  if (f.near) {
    const rnd = sampler(5942);
    for (let i = 0; i < 46; i++) {
      let a = rnd() * tau,
        r = 0.111 * sqrt(rnd());
      f.oval(
        canvas(tint(0xe7ce91, 0.82 + 0.174 * rnd())),
        [sin(a) * r, 0.272 - 0.224 * r + rnd() * 0.007, cos(a) * r],
        [0.016, 0.018, 0.019],
        7,
        4,
      );
    }
  }
  if (soda) {
    const x = 0.183,
      z = 0.084;
    f.lathe(
      paper(0x6a999a),
      [x, 0, z],
      1,
      [
        [0, 0.047],
        [0.162, 0.071],
      ],
      f.near ? 18 : 8,
    );
    f.lathe(
      whiteRim,
      [x, 0, z],
      1,
      [
        [0.157, 0.074],
        [0.166, 0.078],
        [0.183, 0.061],
      ],
      f.near ? 18 : 8,
    );
    f.tube(
      whiteRim,
      [
        [x, 0.173, z],
        [x, 0.207, z],
        [x + 0.027, 0.289, z],
      ],
      0.006,
      6,
    );
  }
}
const whiteRim = plastic(0xd3cebc);
export const corn = ornament('matinee', 0.579, 0.321, 0.4, 6, (f) => cinemaRemainder(f, true));
export const cornBag = ornament('kernels', 0.326, 0.309, 0.348, 7, (f) =>
  cinemaRemainder(f, false),
);
export function banks(raw: Placement) {
  const { p, len, chapter, seed, dressing, area } = raw;
  if (p.type !== 'bench') return false;
  let a = along(raw);
  if (p.look === 'busseats') {
    const coach = { ...raw, yaw: PI * 0.5 };
    const n = round(len / 1.308);
    for (let i = 0; i < n; i++)
      furnish(coach, rows[3], 0x3a777b, 0, ((i + 0.5 - n * 0.5) * len) / n);
    return true;
  }
  if (p.look) return false;
  if (chapter === 'ch2' && p.color === 0x8a2b4a) {
    a = { ...a, yaw: p.rot === 0 ? -PI * 0.5 : PI * 0.5 };
    const sx = len / 4;
    furnish(a, rows[floor(seed * 2.997)], mixPaint(p.color, 0x5a302c, seed * 0.37), 0, 0, 0, 0, sx);
    if (seed > 0.877)
      furnish(a, corn, 0xe2b479, (seed > 0.961 ? 0.517 : -0.647) * sx, 0.483, 0.114, seed * 5);
    else if (seed < 0.122) furnish(a, cornBag, 0xaaa08a, -0.319 * sx, 0.094, 0.588, 0.51);
    return true;
  }
  const clinic = dressing === 'clinic' || dressing === 'hospital' || area === 'sleep clinic';
  let transit =
    dressing === 'transit' ||
    area === 'office' ||
    area === 'industrial' ||
    dressing === 'industrial';
  if (chapter === 'ch4' && p.z === 5) transit = true;
  if (len >= 2.99 && (clinic || transit) && p.color !== 0x8a2b4a) {
    const seat = rows[(clinic ? 4 : 6) + (len > 3.25 ? 1 : 0)];
    const dye = clinic
      ? mixPaint(0x3b696c, p.color ?? 0x9aafa2, 0.273)
      : mixPaint(0x738387, p.color ?? 0x5b6c6e, 0.212);
    furnish(a, seat, dye);
    return true;
  }
  return false;
}
