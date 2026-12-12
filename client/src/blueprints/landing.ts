import { ornament, Construction, glass, lit } from './surfaces';
import { nickel, brushed } from './joinery';
import { M, type Paint, type V } from '../realism/forge';
import { iron, rub, sides } from '../realism/supply';
import { oxide } from '../realism/workshop';
import { steel } from '../realism/garments';

const { sin, cos, PI, ceil } = Math;

import { letter } from '../realism/lettering';
const bronze = oxide(0x98672c);
const shadow = steel(0x23292c);
const cream: Paint = [0xd5d1c0, M.marking],
  yellow: Paint = [0xbd8d36, M.marking],
  char: Paint = [0x3c3a38, M.marking];
export function markerLight(green: boolean) {
  const c = green ? 0x72ebc4 : 0xffaf48,
    s = green ? 0x28766c : 0xac5120;
  return ornament('marker-' + (green ? 'green' : 'amber'), 0.426, 0.22, 0.426, 9, (f) => {
    const n = f.near ? 32 : 10;
    f.lathe(
      shadow,
      [0, 0, 0],
      1,
      [
        [0, 0.168],
        [0.006, 0.186],
        [0.024, 0.184],
        [0.031, 0.161],
        [0.036, 0.108],
        [0.042, 0.103],
        [0.059, 0.086],
      ],
      n,
    );
    f.lathe(
      bronze,
      [0, 0.03, 0],
      1,
      [
        [0.006, 0.111],
        [0.009, 0.119],
        [0.021, 0.118],
        [0.024, 0.107],
        [0.03, 0.097],
        [0.057, 0.093],
        [0.061, 0.088],
      ],
      n,
    );
    f.lathe(
      iron,
      [0, 0.064, 0],
      1,
      [
        [0.003, 0.098],
        [0.007, 0.101],
        [0.014, 0.101],
        [0.017, 0.099],
      ],
      n,
    );
    f.lathe(
      glass(s),
      [0, 0.08, 0],
      1,
      [
        [0.008, 0.083],
        [0.028, 0.083],
        [0.089, 0.064],
        [0.102, 0.042],
        [0.109, 0.013],
      ],
      n,
    );
    f.lathe(
      lit(c),
      [0, 0.08, 0],
      1,
      [
        [0.016, 0.083],
        [0.027, 0.084],
        [0.056, 0.079],
        [0.089, 0.068],
        [0.099, 0.047],
      ],
      n,
    );
    f.lathe(
      shadow,
      [0, 0.08, 0],
      1,
      [
        [0.096, 0.059],
        [0.101, 0.067],
        [0.112, 0.061],
        [0.117, 0.035],
        [0.121, 0.027],
      ],
      n,
    );
    for (let i = 0; i < 6; i++) {
      const a = (2 * PI * i) / 6;
      const at = (r: number, y: number): V => [r * sin(a), y, r * cos(a)];
      f.lathe(
        nickel,
        at(0.151, 0.027),
        1,
        [
          [0, 0.011],
          [0.012, 0.011],
          [0.014, 0.009],
        ],
        6,
      );
      f.tube(
        shadow,
        [at(0.096, 0.074), at(0.088, 0.124), at(0.071, 0.181), at(0.06, 0.186)],
        0.0049,
        f.near ? 7 : 3,
      );
    }
    if (f.near) {
      for (let i = 0; i < 7; i++) {
        const y = 0.108 + i * 0.008,
          r = 0.085 - 0.0021 * i;
        f.lathe(
          i % 2 ? lit(c) : glass(s),
          [0, y, 0],
          1,
          [
            [0, r - 0.002],
            [0.001, r],
            [0.003, r - 0.001],
          ],
          n,
          false,
        );
      }
      f.pin(iron, 0, 0.202, 0, 0.013, 1);
    }
  });
}
function stripe(f: Construction, c: Paint, x: number, z: number, w: number, d: number, y = 0.005) {
  f.face(
    c,
    [
      [x - w / 2, y, z - d / 2],
      [x - w / 2, y, z + d / 2],
      [x + w / 2, y, z + d / 2],
      [x + w / 2, y, z - d / 2],
    ],
    [0, 1, 0],
  );
}
function arc(f: Construction, c: Paint, a0: number, a1: number, r: number, w: number, y: number) {
  f.surface(c, ceil((a1 - a0) * (f.near ? 34 : 18)), 1, (u, v) => {
    const a = a0 + u * (a1 - a0);
    return [(r - v * w) * sin(a), y, (r - v * w) * cos(a)];
  });
}
/** An overpainted medical landing pad, power linking all twelve lights.
 * Y=0 is the roof. The rings sit above the roof art by a few mm. */
export function padArt() {
  return ornament('landing', 11.76, 0.069, 11.76, 13, (f) => {
    for (const s of sides) {
      stripe(f, char, 1.3 * s, 0, 0.82, 4.7, 0.006);
      stripe(f, cream, 1.3 * s, 0, 0.63, 4.51, 0.009);
    }
    stripe(f, char, 0, 0, 1.78, 0.83, 0.0063);
    stripe(f, cream, 0, 0, 1.994, 0.642, 0.0089);
    arc(f, char, 0, 2 * PI, 5.069, 0.423, 0.004);
    arc(f, cream, 0, 2 * PI, 5, 0.291, 0.007);
    for (let i = 0; i < 12; i++) {
      const a = (2 * PI * i) / 12;
      for (let j = 0; j < 3; j++) {
        arc(f, yellow, a + 0.037 + j * 0.174, a + 0.14 + j * 0.174, 5.394, 0.079, 0.008);
      }
      const x = sin(a) * 3.985,
        z = cos(a) * 3.985;
      const at = (r: number, turn = 0, y = 0.024): V => [sin(a + turn) * r, y, cos(a + turn) * r];
      if (i % 3 === 0) {
        const g = new Construction(f.near, {});
        for (const s of sides) stripe(g, yellow, 0.291 * s, 0, 0.321, 0.11);
        stripe(g, yellow, 0, 0, 0.129, 0.87, 0.005);
        f.put(g.g, [x, 0, z], a);
      }
      const cable = Array.from({ length: 17 }, (_, j) =>
        at(5.606 - 0.043 * sin((j * PI) / 16) + 0.021 * sin((j * PI) / 4), (j * PI) / 96, 0.0083),
      );
      f.tube(rub, cable, 0.0083, f.near ? 7 : 4, false);
      if (i % 3 === 0) continue;
      const hook = at(4.312, 0, 0);
      f.lathe(
        shadow,
        hook,
        1,
        [
          [0.002, 0.14],
          [0.007, 0.139],
          [0.011, 0.12],
        ],
        f.near ? 20 : 8,
      );
      f.lathe(
        iron,
        hook,
        1,
        [
          [0.008, 0.115],
          [0.01, 0.11],
          [0.014, 0.11],
        ],
        f.near ? 22 : 8,
      );
      f.lathe(
        rub,
        hook,
        1,
        [
          [0.013, 0.094],
          [0.015, 0.092],
        ],
        f.near ? 16 : 8,
      );
      f.tube(
        brushed,
        [at(4.244, 0, 0.017), at(4.27), at(4.354), at(4.38, 0, 0.017)],
        0.011,
        f.near ? 10 : 5,
      );
      if (f.near)
        for (let j = 0; j < 4; j++) {
          const phi = a + PI * 0.5 * j;
          f.pin(nickel, hook[0] + sin(phi) * 0.121, 0.012, hook[2] + cos(phi) * 0.121, 0.011, 1);
        }
    }
    for (const s of sides) {
      letter(f, yellow, '03', [0, 0.008, 3.024 * s], [s, 0, 0], [0, 0, -s], 0.491, 0.155);
      for (const z of [-1, 1]) {
        stripe(f, cream, 2.367 * s, 1.91 * z, 0.331, 0.057);
        stripe(f, cream, 2.367 * s, 1.72 * z, 0.214, 0.057);
      }
    }
  });
}
