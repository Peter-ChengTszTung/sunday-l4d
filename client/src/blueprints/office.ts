// Desktop modules. Origins coincide with the writing surface.

import {
  spec,
  form,
  Construction,
  furnish,
  paintFor,
  coated,
  glass,
  lit,
  timber,
  type Placement,
} from './surfaces';
import { nickel, brushed, pitch, trim, mug, documentPile } from './joinery';
import { tint, mixPaint, type Point, type V } from '../realism/forge';
import { Supply, ink, graphite, brass, rub, paper, chalk, plastic, sides } from '../realism/supply';

import { canvas, weave, seam } from '../realism/garments';
import { imprint, inkplate } from '../realism/imprint';
import { cushion } from '../realism/linen';
import { drink } from './sundries';
const { sin, cos, abs, PI } = Math;

const ABS = plastic(0x313331),
  slate = plastic(0x474b4c),
  bone = plastic(0xc2bca6);

// The seat back bows around the spine. Piping follows the cushion perimeter.
export function swivel(f: Construction, tone = 0x494b4a) {
  const n = f.near ? 14 : 7;
  const shell = plastic(0x303333);
  for (let j = 0; j < 5; j++) {
    const a = j * PI * 0.4;

    const v = new Supply(f.near);
    v.tube(
      shell,
      [
        [0.02, 0.134, 0],
        [0.109, 0.129, 0],
        [0.227, 0.094, 0],
        [0.288, 0.085, 0],
      ],
      [0.037, 0.031, 0.021, 0.02],
      n,
    );
    v.lathe(
      graphite,
      [0.281, 0.039, 0],
      1,
      [
        [0, 0.017],
        [0.049, 0.02],
      ],
      n,
    );
    for (const side of sides)
      v.lathe(
        rub,
        [0.291, 0.031, side * 0.015],
        2,
        [
          [-0.012, 0.031],
          [0.012, 0.031],
        ],
        n,
      );
    f.put(v.g, [0, 0, 0], a);
  }
  f.lathe(
    shell,
    [0, 0, 0],
    1,
    [
      [0.074, 0.046],
      [0.126, 0.063],
      [0.187, 0.05],
      [0.302, 0.043],
    ],
    n,
  );
  f.lathe(
    nickel,
    [0, 0, 0],
    1,
    [
      [0.299, 0.037],
      [0.387, 0.037],
    ],
    n,
  );
  f.block(graphite, [0, 0.396, 0], [0.214, 0.061, 0.171], 0.025);
  f.block(shell, [0, 0.433, 0.012], [0.451, 0.032, 0.403], 0.014);
  if (f.near) cushion(f, tone, [0, 0.478, 0.012], [0.49, 0.098, 0.441], 0, 0, 0.74, 0.71);
  else f.block(canvas(tone), [0, 0.478, 0.012], [0.49, 0.098, 0.441], 0.042);
  for (const s of sides) {
    f.tube(
      ABS,
      [
        [0.142 * s, 0.429, -0.016],
        [0.251 * s, 0.44, -0.036],
        [0.278 * s, 0.492, -0.052],
        [0.278 * s, 0.66, -0.063],
      ],
      0.021,
      n,
    );
    f.block(shell, [0.281 * s, 0.661, 0.018], [0.066, 0.039, 0.241], 0.016);
  }
  f.tube(
    graphite,
    [
      [0, 0.405, -0.06],
      [0, 0.417, -0.187],
      [0, 0.462, -0.253],
      [0, 0.71, -0.267],
    ],
    0.031,
    n,
  );
  if (f.near) {
    f.tube(
      slate,
      [
        [0.061, 0.39, 0.068],
        [0.117, 0.378, 0.142],
        [0.191, 0.378, 0.155],
      ],
      0.009,
      7,
    );
    f.block(ABS, [0.208, 0.378, 0.155], [0.061, 0.027, 0.056], 0.012);
  }
  const back = new Supply(f.near);
  const w = 0.239,
    h = 0.222;
  const point = (u: number, v: number, back = false): V => {
    const x = 2 * u - 1,
      y = 2 * v - 1;
    return [
      w * x * (1 - 0.075 * y ** 4),
      h * y * (1 - 0.047 * x ** 6),
      0.086 * x * x + 0.014 * cos(y * 3) - (back ? 0.064 : 0),
    ];
  };
  const cols = f.near ? 16 : 5;
  back.surface(canvas(tone), cols, cols, (u, v) => point(u, v));
  back.surface(shell, cols, cols, (u, v) => point(u, v, true), { reverse: true });
  for (let j = 0; j < 4; j++) {
    const at = (u: number, rear: boolean) =>
      point(
        j === 0 ? u : j === 1 ? 1 : j === 2 ? 1 - u : 0,
        j === 0 ? 0 : j === 1 ? u : j === 2 ? 1 : 1 - u,
        rear,
      );
    back.surface(shell, cols, 1, (u, v) => at(u, v === 0));
    if (f.near) seam(back, weave(tint(tone, 1.378)), (t) => at(t, false), cols, 0.0026);
  }
  back.block(shell, [0, -0.054, -0.057], [0.213, 0.148, 0.046], 0.016);
  f.put(back.g, [0, 0.811, -0.193], 0, -0.118);
}

export function screen(f: Construction, cell: number, w = 0.54, h = 0.319, cream = false) {
  const shell = cream ? bone : ABS,
    r = w * 0.5;
  f.block(shell, [0, 0, -0.017], [w, h, 0.046], 0.013);
  f.block(cream ? plastic(0x887f6d) : slate, [0, 0, -0.045], [w - 0.061, h - 0.042, 0.051], 0.019);
  f.block(rub, [0, 0.004, 0.007], [w - 0.02, h - 0.027, 0.009], 0.004);
  f.block(glass(0x162226), [0, 0.004, 0.012], [w - 0.027, h - 0.033, 0.004], 0.001);
  if (cell >= 0) imprint(f, cell, [0, 0.004, 0.0146], w - 0.034, h - 0.039);
  if (!f.near) return;
  f.stamp(
    cell >= 0 ? lit(0x86c158) : lit(0xbd5a2d),
    r - 0.029,
    -h * 0.5 + 0.007,
    0.00671,
    0.008,
    0.0021,
  );
  for (let i = 0; i < 5; i++)
    f.block(
      cream ? slate : graphite,
      [r - 0.046 - i * 0.015, -h * 0.5 + 0.007, 0.0067],
      [0.009, 0.004, 0.003],
      0.001,
    );
  f.print(cream ? ink : chalk, 'VISTA', 0, -h * 0.5 + 0.009, 0.0063, 0.009);
  const vent = new Construction(true, {});
  vent.vents(0, 0, 0, w * 0.75, 0.059, 5, slate);
  f.put(vent.g, [0, h * 0.5 - 0.077, -0.071], PI);
  f.block(ink, [-0.021, -0.057, -0.073], [w * 0.36, 0.052, 0.009], 0.004);
  f.block(brushed, [0.002, -0.05, -0.078], [0.037, 0.013, 0.006]);
  f.pin(rub, -0.051, -0.053, -0.078, 0.008);
  f.pin(rub, -0.071, -0.053, -0.078, 0.008);
}
export function monitor(f: Construction, cell: number, cream = false) {
  const desk = cream ? bone : graphite;
  f.block(rub, [0, 0.009, 0], [0.268, 0.018, 0.178], 0.007);
  f.block(desk, [0, 0.018, 0], [0.261, 0.016, 0.167], 0.007);
  f.block(desk, [0, 0.145, -0.043], [0.083, 0.252, 0.047], 0.014);
  f.lathe(
    slate,
    [0, 0.241, -0.037],
    0,
    [
      [-0.063, 0.023],
      [0.063, 0.023],
    ],
    f.near ? 12 : 6,
  );
  f.block(ABS, [0, 0.272, -0.015], [0.102, 0.097, 0.055], 0.009);
  const s = new Construction(f.near, {});
  screen(s, cell, 0.591, 0.341, cream);
  f.put(s.g, [0, 0.275, 0.072], 0, -0.072);
  if (f.near) {
    const note = new Supply(true);
    note.block(paper(0xdac369), [0, 0, 0], [0.079, 0.071, 0.0008]);
    note.print(ink, '02 15', 0.002, 0, 0.00066, 0.012);
    note.stamp(paper(0xae8a4d), -0.008, -0.009, 0.00066, 0.043, 0.0013);
    if (cell === inkplate.roster || cell === inkplate.feed)
      f.put(note.g, [-0.223, 0.097, 0.105], 0, 0.147, 0.137);
    for (const s of sides)
      f.cord(
        rub,
        [
          [s * 0.045, 0.214, -0.005],
          [s * 0.058, 0.139, -0.03],
          [s * 0.078, 0.061, -0.092],
          [s * 0.143, 0.009, -0.124],
          [s * 0.089, 0.006, -0.16],
        ],
        s === 1 ? 0.004 : 0.003,
      );
  }
}
export function keyboard(f: Supply, cream = false) {
  const rim = cream ? bone : slate;
  f.block(rim, [0, 0.009, 0], [0.439, 0.018, 0.147], 0.007);
  f.block(rub, [0, 0.018, 0.001], [0.429, 0.006, 0.13], 0.003);
  if (!f.near) {
    f.block(cream ? bone : ABS, [0, 0.023, 0.001], [0.417, 0.011, 0.118]);
    return;
  }
  const keys = cream ? plastic(0xd3cbb6) : ABS;
  const tab = cream ? plastic(0x939186) : slate;
  for (let j = 0; j < 6; j++) {
    const z = (j - 2.5) * 0.0191 + (j === 0 ? -0.009 : 0.001);
    const y = 0.023 + 0.00061 * (5 - j);
    for (let i = 0; i < 21; i++) {
      if (i === 16 || (j === 5 && i > 3 && i < 10) || (j === 0 && i > 14)) continue;
      const lift = j === 5 && i === 3 ? 7 : 1;
      const x = -0.198 + 0.01973 * (i + 0.5 * (lift - 1));
      const functionKey = i === 0 || i >= 14 || j === 0 || j === 5;
      f.block(functionKey ? tab : keys, [x, y, z], [0.01973 * lift - 0.002, 0.011, 0.0168], 0.002);
      if (lift === 1 && j !== 5) {
        const glyph = [
          'E1234567890',
          ' 1234567890-     */-+',
          ' QWERTYUIOP      789+',
          ' ASDFGHJKL       456-',
          ' ZXCVBNM         123.',
        ][j][i];
        if (glyph && glyph !== ' ')
          f.print(cream ? ink : chalk, glyph, x - 0.0027, y + 0.00577, z - 0.002, 0.004, true);
        else f.stamp(cream ? ink : chalk, x - 0.003, y + 0.00578, z - 0.003, 0.00327, 0.0013, true);
      }
    }
  }
  for (let i = 0; i < 3; i++)
    f.stamp(!i ? lit(0x86bd62) : rub, 0.163 + 0.013 * i, 0.0186, -0.067, 0.006, 0.002, true);
}
function mouse(f: Supply) {
  f.block(rub, [0, 0.0015, 0], [0.266, 0.003, 0.223], 0.001);
  const mat = new Supply(f.near);
  mat.loft(
    ABS,
    [
      [0, 0.028, 0.046, 0, 0, 0.675],
      [0.011, 0.033, 0.057, 0, 0, 0.74],
      [0.023, 0.032, 0.056, 0, 0, 0.772],
      [0.038, 0.026, 0.041, 0, 0.012, 0.831],
      [0.043, 0.009, 0.015, 0, 0.021, 0.926],
    ],
    f.n,
  );
  mat.lathe(
    slate,
    [0, 0.033, -0.021],
    0,
    [
      [-0.004, 0.01],
      [0.004, 0.01],
    ],
    f.near ? 14 : 6,
  );
  if (f.near)
    mat.tube(
      graphite,
      [
        [0, 0.016, -0.054],
        [0, 0.027, -0.048],
        [0, 0.034, -0.03],
        [0, 0.037, -0.017],
      ],
      0.001,
      6,
    );
  f.put(mat.g, [0.008, 0.003, 0.009], 0.116);
}
export function telephone(f: Construction) {
  f.block(ABS, [0, 0.016, 0], [0.204, 0.032, 0.199], 0.009);
  f.block(slate, [0, 0.03, 0], [0.197, 0.027, 0.187], 0.011);
  f.block(rub, [0.037, 0.044, -0.057], [0.105, 0.007, 0.044], 0.003);
  f.stamp(glass(0x88977a), 0.037, 0.048, -0.057, 0.09, 0.03, true);
  if (f.near) {
    f.print(ink, '02 15', 0.036, 0.0486, -0.057, 0.011, true);
    for (let i = -1; i < 3; i++)
      for (let j = -1; j < 3; j++) {
        const key = i === 2 ? plastic(j === 2 ? 0x9d392e : 0x527065) : ABS;
        const x = 0.023 + i * 0.024,
          z = 0.014 + j * 0.024;
        f.block(key, [x, 0.048, z], [0.021, 0.012, 0.018], 0.003);
        if (i < 2) f.stamp(chalk, x, 0.0541, z, 0.005, 0.002, true);
      }
  }
  const shell = plastic(0x383737);
  for (const s of sides) {
    f.oval(ABS, [-0.055, 0.062, s * 0.073], [0.037, 0.029, 0.04], f.n, f.near ? 8 : 4);
    f.block(shell, [-0.055, 0.075, s * 0.073], [0.063, 0.031, 0.068], 0.014);
  }
  f.block(shell, [-0.055, 0.087, 0.001], [0.048, 0.024, 0.158], 0.011);
  f.block(ABS, [-0.055, 0.093, 0], [0.044, 0.014, 0.118], 0.006);
  if (f.near) {
    f.cord(
      rub,
      [
        [-0.054, 0.062, 0.106],
        [-0.072, 0.037, 0.132],
        [-0.12, 0.006, 0.124],
        [-0.143, 0.006, 0.08],
      ],
      0.003,
    );
    const coil = new Construction(true, {});
    coil.coil([0, 0, 0], [0, 0.193, 0], 0.0063, 26, rub, 0.0024);
    f.put(coil.g, [-0.149, 0.009, 0.081], 0, -PI * 0.5);
    f.cord(
      rub,
      [
        [-0.143, 0.009, -0.112],
        [-0.098, 0.008, -0.129],
        [-0.056, 0.016, -0.091],
      ],
      0.004,
    );
  }
}
export function clipboard(f: Supply, cell: number, p: Point, yaw: number) {
  const q = new Supply(f.near);
  q.block(timber(0x89684d), [0, 0.002, 0], [0.243, 0.004, 0.334], 0.001);
  q.block(paper(0xd6cfb2), [0, 0.008, 0], [0.212, 0.008, 0.291], 0.002);
  if (f.near) {
    imprint(q, cell, [0, 0.0126, 0], 0.21, 0.288, 0, -PI * 0.5);
    q.block(brushed, [0, 0.014, -0.147], [0.105, 0.009, 0.031], 0.003);
    q.tube(
      nickel,
      [
        [-0.043, 0.014, -0.139],
        [-0.042, 0.016, -0.119],
        [0.043, 0.016, -0.119],
        [0.043, 0.014, -0.139],
      ],
      0.0027,
      7,
    );
  }
  f.put(q.g, p, yaw);
}

/** File pedestal centred just under the desk, removable drawers clear of
 * the floor. The open middle drawer carries indexed folders. */
export function pedestal(f: Construction, open = false) {
  f.block(pitch, [0, 0.046, 0], [0.416, 0.092, 0.563], 0.009);
  f.block(coated(0.76), [0, 0.38, 0], [0.465, 0.66, 0.621], 0.014);
  f.block(ABS, [0, 0.377, 0.308], [0.431, 0.612, 0.026], 0.008);
  f.block(brushed, [0, 0.717, 0], [0.431, 0.045, 0.588], 0.009);
  for (let i = 0; i < 3; i++) {
    const h = i === 0 ? 0.269 : 0.16;
    const y = i === 0 ? 0.216 : i === 1 ? 0.441 : 0.61;
    const z = open && i === 1 ? 0.549 : 0.332;
    if (z > 0.4) {
      f.block(graphite, [0, y - h * 0.456, 0.423], [0.403, 0.018, 0.211], 0.004);
      for (const s of sides)
        f.block(nickel, [s * 0.193, y - 0.01, 0.423], [0.013, h - 0.025, 0.223], 0.004);
      for (let j = 0; j < 10; j++) {
        const dz = 0.339 + j * 0.0188;
        const c = paper([0xb39d75, 0x8c937d, 0xaea99a][j % 3]);
        f.block(c, [0, y + 0.003, dz], [0.36, 0.14, 0.018]);
        f.block(c, [((j % 3) - 1) * 0.109, y + 0.079, dz], [0.096, 0.026, 0.009], 0.003);
      }
    }
    f.block(coated(0.907 + 0.029 * i), [0, y, z], [0.418, h, 0.026], 0.005);
    f.block(graphite, [0, y + 0.024, z + 0.013], [0.137, 0.038, 0.011], 0.005);
    f.block(nickel, [0, y + 0.036, z + 0.029], [0.148, 0.013, 0.038], 0.005);
    if (!f.near) continue;
    f.pin(brass, 0.162, y + 0.03, z + 0.014, 0.011);
    f.stamp(chalk, -0.119, y - 0.039, z + 0.014, 0.118, 0.037);
    f.print(ink, ['R14', 'B17', 'S12'][i], -0.119, y - 0.037, z + 0.0145, 0.018);
  }
}
function tower(f: Construction) {
  f.block(rub, [0, 0.01, 0], [0.188, 0.02, 0.347], 0.007);
  f.block(slate, [0, 0.231, 0], [0.205, 0.436, 0.412], 0.011);
  f.block(ABS, [0, 0.231, 0.209], [0.198, 0.431, 0.023], 0.011);
  f.block(pitch, [0, 0.371, 0.222], [0.172, 0.049, 0.015], 0.004);
  f.block(rub, [0, 0.374, 0.23], [0.152, 0.005, 0.003]);
  if (f.near) {
    f.pin(lit(0x73a28f), 0.049, 0.299, 0.221, 0.012);
    f.vents(0, 0.124, 0.22, 0.172, 0.166, 18, slate);
    f.serial(-0.018, 0.25, 0.221);
  }
}
function dividers(f: Construction) {
  const base = ABS;
  f.block(base, [0, 0.009, 0], [0.392, 0.018, 0.274], 0.005);
  for (const x of [-0.19, 0.19]) f.block(base, [x, 0.099, 0], [0.011, 0.19, 0.271], 0.004);
  for (let i = 0; i < 7; i++) {
    const k = [0x697771, 0x7d5540, 0x9c9369, 0x9c8e72, 0x896647, 0x6a766d, 0x7f453a][i];
    const x = -0.148 + i * 0.049;
    const h = 0.261 + 0.047 * cos(i * 2);
    f.block(paper(0xcfc3a5), [x, 0.017 + h * 0.5, -0.004], [0.043, h, 0.216]);
    f.block(paper(k), [x, 0.017 + h * 0.5, 0.11], [0.045, h + 0.004, 0.014], 0.003);
    f.stamp(chalk, x, h * 0.71, 0.1176, 0.032, 0.061);
    f.pin(nickel, x, h * 0.33, 0.117, 0.012);
    f.pin(pitch, x, h * 0.33, 0.12, 0.008);
  }
}
const face = inkplate;
export const deskCases = ['clerk', 'watch', 'office', 'compact', 'board'] as const;
type DeskCase = (typeof deskCases)[number];
export function desk(id: DeskCase) {
  const small = id === 'compact' || id === 'clerk',
    watch = id === 'watch',
    board = id === 'board';
  const w = small ? 1.791 : 3.586,
    d = 1.031;
  const x = small ? -0.171 : watch ? -0.046 : -0.117;
  const loc = small ? -0.079 : -0.19;
  const chairX = small ? 0.129 : 0.427;
  return spec(
    'desk-' + id,
    ['desk'],
    { accent: board ? 0x674732 : 0x405d5a },
    9,
    form('carcass', [0, 0.4, loc], [w, 0.8, d], (f) => {
      f.block(board ? trim : pitch, [0, 0.735, 0], [w - 0.02, 0.067, d - 0.019], 0.013);
      f.block(board ? timber(0x75543d) : coated(), [0, 0.775, 0], [w, 0.05, d], 0.016);
      f.block(board ? trim : coated(0.754), [0, 0.419, -0.421], [w - 0.174, 0.561, 0.049], 0.009);
      for (const s of sides) {
        const a = s * (w * 0.5 - 0.065);
        f.block(board ? trim : brushed, [a, 0.367, 0], [0.062, 0.716, d - 0.119], 0.009);
        for (const t of sides) f.block(rub, [a, 0.018, 0.403 * t], [0.078, 0.036, 0.117], 0.005);
        if ((s === 1 && !small) || s === -1) {
          const file = new Construction(f.near, {});
          pedestal(file, s === -1 && (watch || id === 'compact' || board));
          f.put(file.g, [a - 0.297 * s, 0, 0.054]);
        }
      }
      if (!small) {
        const pc = new Construction(f.near, {});
        tower(pc);
        f.put(pc.g, [-0.827, 0, 0.158], -0.036);
        if (f.near) {
          f.cord(
            rub,
            [
              [-0.809, 0.33, -0.047],
              [-0.76, 0.117, -0.128],
              [-0.546, 0.011, -0.263],
              [-0.247, 0.101, -0.321],
              [-0.106, 0.546, -0.378],
              [-0.079, 0.72, -0.38],
            ],
            0.007,
          );
        }
      }
    }),
    form('equipment', [0, 1.05, loc], [w, 0.5, d], (f) => {
      const used = watch || id === 'clerk';
      const displays = watch
        ? [face.feed, face.console]
        : [id === 'clerk' ? face.roster : id === 'office' ? face.feed : board ? -1 : face.console];
      for (let i = 0; i < displays.length; i++) {
        const a = i - 0.5 * (displays.length - 1);
        const s = new Construction(f.near, {});
        monitor(s, displays[i], id === 'clerk');
        const offset = x + a * 0.629,
          theta = -0.11 - a * 0.373;
        f.put(s.g, [offset, 0, -0.203], theta);
        if (f.near)
          for (const side of sides) {
            const px = offset + side * 0.089 * cos(theta) - 0.16 * sin(theta),
              pz = -0.203 - side * 0.089 * sin(theta) - 0.16 * cos(theta);
            f.cord(
              rub,
              [
                [px, 0.006, pz],
                [px - side * 0.037, 0.006, pz - 0.032],
                [x + a * 0.42, 0.006, -0.426],
                [x + 0.031 + side * 0.009, 0.006, -0.424],
                [x + 0.041 + side * 0.009, 0.001, -0.417],
              ],
              0.003,
            );
          }
      }
      const key = new Supply(f.near);
      keyboard(key, id === 'clerk');
      f.put(key.g, [x - 0.061, 0, 0.21], -0.073);
      if (f.near) {
        f.lathe(
          graphite,
          [x + 0.04, 0, -0.415],
          1,
          [
            [-0.002, 0.052],
            [0.004, 0.052],
            [0.007, 0.045],
          ],
          21,
        );
        f.lathe(
          rub,
          [x + 0.04, 0.007, -0.415],
          1,
          [
            [-0.004, 0.04],
            [0.0003, 0.038],
          ],
          21,
        );
        const mat = new Supply(true);
        mouse(mat);
        f.put(mat.g, [x + 0.349, 0, 0.201], 0.051);
        f.cord(
          rub,
          [
            [x - 0.016, 0.02, 0.142],
            [x + 0.037, 0.004, 0.031],
            [x - 0.087, 0.006, -0.088],
            [x - 0.154, 0.01, -0.139],
            [x - 0.199, 0.006, -0.331],
            [x + 0.051, 0.01, -0.409],
          ],
          0.0031,
        );
        f.cord(
          rub,
          [
            [x + 0.351, 0.027, 0.157],
            [x + 0.334, 0.006, 0.053],
            [x + 0.278, 0.006, -0.052],
            [x + 0.223, 0.004, -0.187],
            [x + 0.13, 0.005, -0.339],
            [x + 0.043, 0.009, -0.42],
          ],
          0.0027,
        );
      }
      const phone = new Construction(f.near, {});
      telephone(phone);
      const line = small ? 0.509 : 1.089;
      f.put(phone.g, [line, 0, -0.174], -0.154);
      if (f.near)
        f.cord(
          rub,
          [
            [line + 0.039, 0.022, -0.258],
            [line + 0.056, 0.006, -0.344],
            [line - 0.039, 0.007, -0.453],
            [line - 0.246, 0.006, -0.461],
            [x + 0.17, 0.007, -0.444],
            [x + 0.04, 0.008, -0.422],
          ],
          0.0031,
        );
      clipboard(
        f,
        used ? face.file : face.route,
        [small ? -0.661 : -0.804, 0, 0.171],
        small ? -0.157 : 0.336,
      );
      mug(f, [small ? 0.584 : 0.625, 0, 0.233], -0.641, used ? 0xd3d4c9 : 0x597e73);
      if (!small) {
        const rack = new Construction(f.near, {});
        dividers(rack);
        f.put(rack.g, [-1.432, 0, -0.211], 0.12);
        documentPile(f, [-1.323, 0, 0.2], -0.27, 0.057);
        documentPile(f, [1.346, 0, 0.22], -0.187, 0.032, 2);
        clipboard(f, face.manifest, [1.524, 0, -0.172], -0.178);
        if (f.near) {
          documentPile(f, [1.03, 0, 0.203], 0.172, 0.024, 1);
          const pad = new Supply(true);
          pad.stamp(paper(0xe6d6a3), 0, 0.001, 0, 0.104, 0.131, true);
          imprint(pad, face.postcard, [0, 0.0019, 0], 0.104, 0.131, 0, -PI / 2);
          f.put(pad.g, [0.633, 0, -0.189], -0.337);
          drink(f, [-0.941, 0, -0.241], -0.213, 0x54746c, 'water');
        }
      }
    }),
    form(
      'swivel',
      [chairX, 0.541, 0.582],
      [0.724, 1.082, 0.743],
      (f) => swivel(f, board ? 0x613d2a : watch ? 0x282b2a : 0x4b5450),
      [0, small ? 151 : board ? 214 : 134, 0],
    ),
  );
}

export function office(a: Placement) {
  const { p, area, seed, len } = a;
  if (p.type !== 'desk' || (p.look && p.look !== 'desk_kit')) return false;
  const big = len > 2;
  const id: DeskCase = big
    ? p.skin === 'executive'
      ? 'board'
      : area === 'industrial' || area === 'lab' || seed < 0.417
        ? 'watch'
        : 'office'
    : area === 'office' || seed < 0.567
      ? 'clerk'
      : 'compact';
  const body = mixPaint(0x87755e, paintFor(p) ?? 0x999486, 0.326);
  const turn = p.w !== p.d && p.w > p.d !== abs(cos(a.yaw)) > 0.5 ? PI / 2 : 0;
  furnish({ ...a, yaw: a.yaw + turn }, desk(id), body);
  return true;
}
