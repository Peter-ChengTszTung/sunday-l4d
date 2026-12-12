// Adult sleepwalkers at rest. Local -Z is towards the head. A small
// turn at the neck, curled legs, lowered lids and a slow displacement of
// the chest and coverlet replace the symbolic sleep effect.
import { hash2 } from '../../../shared/level';
import { spec, form, Construction, furnish, type Placement } from './surfaces';

import {
  M,
  tint,
  mixPaint,
  add,
  mul,
  sub,
  mix,
  unit,
  ease,
  type Paint,
  type V,
} from '../realism/forge';
import { Supply, plastic } from '../realism/supply';

import { canvas, weave, seam } from '../realism/garments';

import { cushion } from '../realism/linen';

const { sin, cos, abs, floor, round, max, PI, pow } = Math;

import { survivorLook } from '../realism/cast';
import { casting } from '../realism/profile';
import { Skull } from '../realism/portrait';
import { groom } from '../realism/groom';
import { hand } from '../realism/hands';
const bell = (x: number) => Math.exp(-x * x);
const clothes = (c: number): Paint => [c, M.sleepwear];
const cloth = (k: number): Paint => [tint(0xf9faf6, k), M.coverlet];
function citizen(f: Construction, k: number) {
  const near = f.near,
    turned = k % 2 === 1,
    lean = k === 0 || k === 3 ? 1 : -1;
  const seed = [3, 4, 0, 1][k];
  const person = casting({
    ...survivorLook(seed),
    style: (['bob', 'buns', 'spiky', 'bob'] as const)[k],
  });
  const p = {
    ...person,
    skin: [0xa7795f, 0x885745, 0xcca182, 0xae7761][k],
    hair: [0x625950, 0x231e1c, 0x35251a, 0x835644][k],
    beard: [0.193, 0, 0.47, 0][k],
    seed: 4205 + k * 73,
  };
  const face = groom(new Skull(p, near).make(true));
  face.f.orient();
  const theta = lean * (turned ? 1.13 : 0.466);
  const shade = tint(p.skin, 0.866);
  const top = [0x807868, 0x8da4a3, 0x536975, 0x856c72][k];
  const skin: Paint = [p.skin, M.skin];
  // Rotate the skull about its own long axis before laying it back.
  const q = new Supply(near);
  q.put(face.geo(), [0, 0, 0], theta, 0.051, -0.134 * lean);
  f.put(q.g, [0, 0.256, -0.495], PI, PI * 0.5);
  f.tube(
    [shade, M.skin],
    [
      [0, 0.237, -0.511],
      [0, 0.223, -0.446],
      [0, 0.212, -0.374],
    ],
    [0.062, 0.062, 0.091],
    near ? 16 : 8,
  );
  const shirt = new Supply(near);
  shirt.loft(
    (u, v) => clothes(tint(top, 0.918 + 0.052 * sin(41 * u + 7 * v) + 0.041 * cos(29 * v - 6 * u))),
    [
      [-0.17, 0.143, 0.102, 0, 0, 0.897],
      [0.012, 0.144, 0.113, 0, 0, 0.88],
      [0.143, 0.155, 0.121, 0, 0, 0.814],
      [0.274, 0.159, 0.124, 0, 0, 0.803],
      [0.338, 0.171, 0.109, 0, 0, 0.804],
      [0.391, 0.126, 0.084, 0, 0, 0.869],
      [0.409, 0.078, 0.072, 0, 0, 0.911],
    ],
    near ? 24 : 12,
  );
  shirt.loft(
    clothes(tint(top, 0.56)),
    [
      [0.381, 0.116, 0.093],
      [0.397, 0.106, 0.091],
      [0.431, 0.086, 0.081],
      [0.434, 0.081, 0.079],
    ],
    near ? 20 : 10,
  );
  shirt.block(clothes(tint(top, 0.796)), [0, 0.214, -0.123], [0.027, 0.312, 0.009], 0.004);
  if (near)
    for (let j = 0; j < 3; j++) {
      shirt.lathe(
        plastic(0xafa99b),
        [0, 0.292 - j * 0.072, -0.129],
        2,
        [
          [-0.003, 0.006],
          [0.003, 0.006],
        ],
        8,
      );
    }
  const rotated = new Supply(near);
  rotated.put(shirt.g, [0, 0, 0], lean * (turned ? 0.777 : 0.197));
  f.put(rotated.g, [0, 0.206, 0], PI, PI / 2);

  const arm = clothes(tint(top, 1.03));

  const sleeve = (shoulder: V, elbow: V, wrist: V) => {
    const n = near ? 16 : 7;
    // Fit the sleeve to two lengths of bone. The outside of a closed elbow
    // stays round while there is a deep crease on the inside of the fold.
    const segment = (a: V, b: V, upper: boolean) => {
      const rs = upper
        ? [0.069, 0.075, 0.071, 0.067, 0.061, 0.064, 0.057, 0.054]
        : [0.054, 0.056, 0.058, 0.055, 0.051, 0.05, 0.049, 0.039];
      const path = (t: number) => mix(a, b, t);
      if (near) {
        f.tube(
          (u, v) =>
            clothes(tint(top, 0.923 + 0.096 * cos(11 * u + v * 4.83) + 0.043 * sin(32 * v))),
          rs.map((r, i) => path(i / 7)),
          rs,
          n,
        );
      } else
        f.tube(arm, [a, path(0.57), b], upper ? [0.071, 0.066, 0.053] : [0.056, 0.051, 0.039], n);
    };
    segment(shoulder, elbow, true);
    segment(elbow, wrist, false);
    f.oval(arm, shoulder, [0.076, 0.073, 0.076], n, near ? 9 : 5);
    f.oval(arm, elbow, [0.055, 0.054, 0.055], n, near ? 8 : 5);
    const axis = unit(sub(wrist, elbow));
    const band = [mix(elbow, wrist, 0.82), wrist, add(wrist, mul(axis, 0.012))];
    f.tube(clothes(tint(top, 0.756)), band, [0.048, 0.042, 0.037], n);
    f.tube(skin, [wrist, add(wrist, mul(axis, 0.04))], [0.031, 0.027], n);
    return add(wrist, mul(axis, 0.032));
  };
  const flip = -lean;
  const wrist = sleeve(
    [flip * (turned ? 0.119 : 0.161), turned ? 0.298 : 0.224, -0.315],
    [flip * (turned ? 0.157 : 0.247), turned ? 0.321 : 0.187, -0.086],
    [flip * 0.019, turned ? 0.358 : 0.344, turned ? -0.219 : -0.176],
  );
  const fist = hand({ s: flip, near, skin: p.skin, grip: 'slack' });
  f.put(fist, wrist, PI - lean * (turned ? 0.731 : 1.059), -PI * 0.5 + 0.102, 0.01, 0.959);
  const down = sleeve(
    [lean * 0.143, 0.166, -0.331],
    [lean * 0.316, 0.132, turned ? -0.214 : -0.176],
    [lean * 0.231, turned ? 0.187 : 0.178, turned ? -0.422 : -0.391],
  );
  const fingers = hand({ s: lean, near, skin: p.skin, grip: 'slack' });
  f.put(fingers, down, PI + lean * 0.451, -PI * 0.5 - 0.038, 0, 0.944);
}

function duvet(f: Construction, index: number) {
  const n = f.near ? 32 : 12,
    m = f.near ? 39 : 13;
  const phase = index * 1.313;
  const turned = index % 2;
  const s = index === 0 || index === 3 ? 1 : -1;
  const point = (u: number, v: number, back = 0): V => {
    const x = u * 2 - 1;
    const peak = 0.146 * turned + 0.059;
    const knee = bell((v - 0.594) * 6.432);
    const offset = peak * knee * s;
    const angle = 1.56 * x;
    const puff = pow(max(0.001, cos(angle)), 0.771);
    const creases =
      0.027 * cos(31 * u + 6.71 * sin(v * 4.226) + phase) * sin(6.68 * u - 5.68 * v) +
      0.013 * sin(53 * u - 21 * v + sin(17 * v)) +
      0.012 * sin(14 * v + phase + u * 6);
    const foot = bell((v - 0.914) * 14);
    const crest =
      0.264 +
      0.046 * turned -
      0.112 * v +
      (0.062 + 0.079 * turned) * knee +
      0.071 * foot +
      0.025 * bell((v - 0.052) * 22) +
      0.019 * bell(v * 10);
    const width =
      0.329 + 0.076 * ease(v * 4) + 0.029 * cos(9 * v + phase) + 0.032 * knee - 0.097 * bell(v * 9);
    const turn = ease((v - 0.897) * 10);
    const edge = offset + width * sin(angle) + 0.012 * cos(v * 19 + phase) * (1 - puff);
    const hem =
      0.072 + 0.006 * abs(sin(u * 13 + phase)) - 0.061 * ease((abs(edge) - 0.424) / 0.106);
    const y = hem + puff * (crest + creases - back) * (1 - 0.962 * turn);
    return [
      edge,
      y,
      -0.031 + 0.925 * v + 0.029 * sin(3.17 * u + phase) * (1 - v) + 0.021 * cos(u * 8 + phase),
    ];
  };
  const paint = (u: number, v: number) => {
    const k = 0.841 + 0.073 * sin(u * 26.16 + v * 6.714 + phase) + 0.046 * sin(53 * u + v * 3.14);
    if (v < 0.083) return clothes(tint(0xb7b3a4, k));
    if (v < 0.126 || (v > 0.855 && v < 0.882)) return cloth(0.45 * k);
    return cloth(k);
  };
  f.surface(paint, n, m, (u, v) => point(u, v), { reverse: true });
  f.surface(cloth(0.688), n, 2, (u, v) => {
    const a = point(u, 0);
    return [a[0] * (1 - 0.17 * v), a[1] * (1 - v) + 0.052 * v, a[2] + 0.024 * v];
  });
  if (f.near) {
    seam(f, cloth(0.67), (u) => point(u, 0.085), n, 0.0037);
    for (const i of [0, 1]) seam(f, cloth(0.71), (v) => point(i, v), m, 0.0037);
  }
}
export function sleeper(id: number) {
  return spec(
    'rest-' + id,
    ['bed'],
    {},
    6.5,
    form('person', [0, 0.24, 0], [0.827, 0.48, 1.672], (f) => citizen(f, id)),
    form('pallet', [0, 0.103, 0], [0.93, 0.206, 1.896], (f) => {
      f.block(canvas(0x615f56), [0, 0.019, 0], [0.889, 0.038, 1.854], 0.014);
      f.block(weave(0xa4a08f), [0, 0.053, 0], [0.866, 0.051, 1.844], 0.019);
      cushion(
        f,
        0xc1bba6,
        [0.013, 0.113, -0.603],
        [0.724, 0.151, 0.543],
        0.121 * sin(id),
        0.018,
        id,
        +f.near,
      );
    }),
    form('coverlet', [0, 0.217, 0], [1.18, 0.434, 1.911], (f) => duvet(f, id)),
  );
}

export function resting(a: Placement) {
  const { p, seed } = a;
  if (p.look !== 'sleeper') return false;
  // Two adults occupy the long footprint. Each uses its own animation
  // phase and orientation, independent of the map's hider selection.
  const n = round(a.len * 0.5);
  const yaw = p.rot ?? (p.w > p.d ? PI / 2 : 0);
  for (let i = 0; i < n; i++) {
    const id = floor(hash2(311 * p.x + 17 * i, 127 * p.z + 11 * i) * 4);
    const colour = mixPaint(
      [0x67705e, 0x61797a, 0x795c4c, 0x635759][id],
      p.color ?? 0x958773,
      0.356,
    );
    const z = (i - (n - 1) * 0.5) * (a.len / n);
    const angle = (seed < 0.5 ? i : 1 - i) * PI + 0.026 * cos(11 * seed + i);
    furnish({ ...a, yaw }, sleeper(id), colour, 0.081 * sin(29 * seed + i), z, 0, angle);
  }
  return true;
}
