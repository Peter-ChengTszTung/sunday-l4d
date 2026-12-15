import { spec, form, Construction, furnish, lit, timber, type Placement } from './surfaces';
import { pitch } from './joinery';
import { tint, add, type V } from '../realism/forge';
import { ink, iron, graphite, brass, rub, sides } from '../realism/supply';

import { canvas, weave, seam } from '../realism/garments';
import { inkplate, printed } from '../realism/imprint';

const { sin, cos, PI } = Math;

import { auditorium } from '../realism/picturehouse';

function wing(f: Construction) {
  // Sharp flutes grouped under held-back arches.
  const w = 9.784;
  const drop = (u: number, v: number): V => {
    const t = 2 * PI * (u * 16.91 + 0.163 * sin(v * 3.7 + u * 8.31));
    return [
      (u - 0.5) * w - 0.197 * sin(v * PI) * sin(u * 6.14),
      0.97 + 3.141 * v,
      0.09 +
        0.157 * sin(t) +
        0.052 * cos(2 * t + 0.367 * v) -
        0.091 * sin(5.13 * u + 1.087) +
        0.051 * sin(v * 6 + u * 37),
    ];
  };
  const folds = f.near ? 149 : 74;
  f.surface(
    (u, v) => weave(tint(0x67242e, 0.839 + 0.148 * sin(u * 67 + 0.269) + 0.071 * sin(v * 4.3))),
    folds,
    f.near ? 18 : 6,
    drop,
  );
  if (f.near) {
    for (let v of [0.018, 0.029])
      seam(f, canvas(0x945a2c), (t) => add(drop(t, v), [0, 0.004, 0.016]), folds, 0.009);
  }
  const valance = (u: number, v: number): V => {
    const b = sin(PI * ((u * 4) % 1));
    return [
      w * (u - 0.5),
      4.171 - (1 - v) * (0.241 + 0.384 * b),
      0.317 + 0.056 * sin(u * 161.29 + v * 0.41) + 0.116 * b,
    ];
  };
  f.surface(canvas(0x913b37), f.near ? 127 : 56, 5, valance);
  seam(f, canvas(0xc8904a), (u) => valance(u, 0), f.near ? 146 : 61, 0.027);
}
function speaker(f: Construction) {
  f.block(rub, [0, 1.104, 0], [0.717, 2.208, 0.419], 0.038);
  f.block(pitch, [0, 1.106, 0.194], [0.664, 2.137, 0.072], 0.019);
  for (let j = 0; j < 2; j++) {
    f.lathe(
      graphite,
      [0, 0.42 + 0.69 * j, 0.23],
      2,
      [
        [0, 0.311],
        [0.041, 0.307],
        [0.047, 0.286],
        [0.044, 0.261],
        [0.011, 0.239],
        [0.017, 0.132],
        [0.035, 0.09],
      ],
      f.near ? 28 : 12,
    );
  }
  f.loft(
    ink,
    [
      [1.531, 0.198, 0.098, 0, 0.239, 0.241],
      [1.807, 0.291, 0.096, 0, 0.226, 0.173],
      [1.941, 0.311, 0.089, 0, 0.224, 0.213],
    ],
    f.near ? 20 : 8,
  );
  if (f.near)
    for (let i = 0; i < 9; i++) f.block(iron, [0, 1.581 + i * 0.041, 0.333], [0.424, 0.009, 0.016]);
}
function stage(f: Construction) {
  f.block(graphite, [0, 0.499, -0.028], [35.893, 0.998, 1.881], 0.024);
  f.block(timber(0x5c4032), [0, 0.969, -0.039], [35.932, 0.121, 1.909], 0.012);
  f.block(tape, [0, 2.41, -0.817], [35.79, 3.432, 0.173], 0.016);
  for (const s of sides) {
    const drape = new Construction(f.near, {});
    wing(drape);
    f.put(drape.g, [s * 12.939, 0, -0.539]);
    const stack = new Construction(f.near, {});
    speaker(stack);
    f.put(stack.g, [s * 8.617, 1.031, 0.347], -0.118 * s);
    for (let j = 0; j < 3; j++) {
      const x = s * (10.14 + j * 3.271);
      f.block(rub, [x, 1.096, 0.451], [0.421, 0.131, 0.282], 0.016);
      f.block(lit(0xd66943), [x, 1.159, 0.407], [0.337, 0.014, 0.146], 0.003);
    }
  }
  for (let i = 0; i < 16; i++) {
    const x = (i - 7.5) * 2.233;
    f.block(tape, [x, 0.534, 0.919], [2.219, 0.786, 0.042], f.near ? 0.005 : 0);
    if (f.near)
      for (let v of [0.173, 0.894])
        for (let s of sides) f.pin(brass, x + s * 1.067, v, 0.936, 0.013);
    if (i % 2) {
      f.block(pitch, [x, 0.157, 0.935], [0.443, 0.107, 0.067]);
      f.block(lit(0xf79246), [x, 0.156, 0.971], [0.36, 0.024, 0.009]);
    }
  }
  const canvasAt = (u: number, v: number): V => [
    (u - 0.5) * 16.233,
    1.05 + v * 2.992,
    -0.706 + 0.291 * (2 * u - 1) ** 2,
  ];
  f.surface((u, v) => printed(inkplate.feature, u, 1 - v), 32, 1, canvasAt);
  for (let s of sides) seam(f, iron, (t) => canvasAt(t, (1 + s) * 0.5), f.near ? 32 : 12, 0.047);
}
const tape = canvas(0x262328);
export const proscenium = spec(
  'proscenium',
  ['counter'],
  {},
  19,
  form('theatre', [0, 2.093, 0], [36, 4.186, 2], stage),
);
export function projection(a: Placement) {
  if (
    a.p.type !== 'counter' ||
    a.len !== 36 ||
    auditorium(a.chapter, a.p.lv ?? 0, a.p.x, a.p.z) !== 2
  )
    return false;
  furnish({ ...a, yaw: -PI / 2 }, proscenium, 0x792837);
  return true;
}
