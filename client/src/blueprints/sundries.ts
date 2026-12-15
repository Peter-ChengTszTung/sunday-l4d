// Everyday small goods and refuse. All objects have a real floor pivot.
// Also reused as loose debris and by the shelf layouts.
import { type Point, type V, type Paint, type Section, M, tint, tau, ease } from '../realism/forge';
import { Supply, brass, plastic, paper, sides } from '../realism/supply';
import { canvas, rubber } from '../realism/garments';
import { glass } from './surfaces';
import { pitch, brushed, nickel } from './joinery';

const { sin, cos, min, max, PI, pow } = Math;

/** Use a closed profile even with a low step count. The shadow of a
 * wrinkled PET bottle should still follow its centre of pressure. */
export function drink(
  f: Supply,
  p: Point,
  angle: number,
  color: number,
  kind: 'water' | 'tin' | 'glass' | 'meal' = 'water',
  crush = 0,
  fallen = false,
  size = 1,
) {
  const a = new Supply(f.near);
  const bottle = kind === 'water' || kind === 'glass';
  const meal = kind === 'meal';
  const r = bottle ? 0.039 : meal ? 0.047 : 0.033;
  const h = bottle ? (kind === 'glass' ? 0.267 : 0.234) : meal ? 0.114 : 0.129;
  const stamp = paper(color);
  const cap = plastic(color);
  const body = kind === 'water' ? plastic(0x8ca6a3) : kind === 'glass' ? glass(0x455443) : brushed;
  const bright = paper(0xddd7c2);
  const labelBase = h * (bottle ? 0.223 : 0.051),
    labelTop = h * (bottle ? 0.549 : 0.94);
  const n = f.near ? 18 : 8;
  const rings = [
    0, 0.029, 0.075, 0.166, 0.227, 0.387, 0.533, 0.583, 0.641, 0.685, 0.741, 0.793, 0.882, 0.921, 1,
  ];
  function shape(t: number) {
    if (!bottle) return t < 0.038 ? 0.926 : t > 0.916 ? (meal ? 0.98 : 0.885) : 1;
    if (t <= 0.665) return t < 0.023 ? 0.904 : 1;
    return (
      1 - (kind === 'glass' ? 0.574 : 0.647) * ease((t - 0.68) * (kind === 'glass' ? 5.57 : 5.25))
    );
  }
  function point(u: number, t: number, eps = 0): V {
    const phi = tau * u;
    const k = crush * pow(max(0, 4 * t * (1 - t)), 1.74);
    const fold = 0.166 * sin(14 * tau * t + phi * 3) + 0.115 * cos(6 * phi + 32 * t);
    const w = r * shape(t) * (1 + k * (fold - 0.152));
    return [
      w * sin(phi) * (1 - k * 0.367) + r * k * 0.437 * sin(t * 6) + eps * sin(phi),
      t * h * (1 - crush * 0.171) + k * 0.007 * cos(phi * 3.0 + t * 13),
      w * cos(phi) * (1 + k * 0.113) + eps * cos(phi),
    ];
  }
  const m = f.near ? rings : bottle ? [0, 0.128, 0.667, 0.891, 1] : [0, 0.18, 0.78, 1];
  a.surface(body, n, m.length - 1, (u, _v, _i, j) => point(u, m[j]), { loop: true });
  const rim = (j: number) => Array.from({ length: n }, (_, i) => point(i / n, j));
  a.face(body, rim(0), [0, -1, 0]);
  a.face(body, rim(1), [0, 1, 0]);
  const base = labelBase / h,
    top = labelTop / h;
  // Use the same sampling rings for the ink as for the glass so labels
  // stay on the substrate even after denting.
  const paperAt = (t: number) => (u: number) => point(u, t, 0.0017);
  const bands = [base, ...m.filter((t) => t > base && t < top), top];
  a.surface(stamp, n, bands.length - 1, (u, _v, _i, j) => paperAt(bands[j])(u), { loop: true });
  const y = h * (1 - 0.171 * crush);
  if (bottle) {
    const width = r * (kind === 'glass' ? 0.49 : 0.417);
    a.lathe(
      kind === 'glass' ? brass : cap,
      [0, y, 0],
      1,
      [
        [-0.016, width],
        [-0.001, width],
        [0.003, width * 0.908],
      ],
      n,
    );
    if (f.near)
      a.lathe(
        kind === 'glass' ? brass : cap,
        [0, y - 0.021, 0],
        1,
        [
          [0, width],
          [0.003, width],
        ],
        n,
      );
  } else {
    a.lathe(
      nickel,
      [0, y, 0],
      1,
      [
        [-0.004, r * 0.923],
        [0.001, r * 0.921],
        [0.002, r * 0.856],
        [0, r * 0.831],
      ],
      n,
    );
    if (f.near) {
      a.oval(pitch, [0, y + 0.00061, -0.011], [0.011, 0.0019, 0.009], 9, 4);
      a.block(nickel, [0, y + 0.002, 0.006], [0.014, 0.002, 0.021], 0.0009);
    }
  }
  if (f.near) {
    if (bottle)
      for (const t of [0.097, 0.152, 0.61, 0.649])
        a.surface(body, n, 2, (u, v) => point(u, t + v * 0.013, 0.0012 * sin(PI * v)), {
          loop: true,
        });
    a.surface(bright, n, 2, (u, v) => point(u, base + (top - base) * (0.061 + 0.063 * v), 0.0021), {
      loop: true,
    });
    if (crush < 0.25)
      a.print(
        bright,
        bottle ? 'BAY' : meal ? 'SOUP' : 'COLA',
        0,
        h * (base + top) * 0.5,
        r + 0.0024,
        bottle ? 0.017 : 0.012,
      );
  }
  // Translate the rotated vertices by their exact rest height.
  if (fallen) {
    let lowest = Infinity;
    for (let j = 2; j < a.g.pos.length; j += 3) lowest = min(lowest, a.g.pos[j]);
    f.put(a.g, [p[0], p[1] - lowest * size, p[2]], angle, -PI * 0.5, 0, size);
  } else f.put(a.g, p, angle, 0, 0, size);
}

/** Crinkled refuse sacks, asymmetrical mass and a cinched neck. */
export function sack(f: Supply, p: Point, size: Point, c: number, k: number) {
  const [rx, h, rz] = [size[0] * 0.462, size[1], size[2] * 0.46];
  const liner: Paint = [c, M.plastic];
  const n = f.near ? 28 : 11;
  const levels = f.near
    ? [
        0, 0.05, 0.121, 0.253, 0.34, 0.446, 0.527, 0.611, 0.688, 0.74, 0.788, 0.827, 0.866, 0.888,
        0.931, 0.988,
      ]
    : [0, 0.164, 0.425, 0.608, 0.768, 0.852, 0.894, 0.964];
  const radius = (t: number) =>
    t >= 0.854
      ? 0.105 + 0.168 * ease((t - 0.889) / 0.1)
      : t < 0.25
        ? 0.71 + 0.29 * ease(t * 4)
        : 1 - 0.915 * ease((t - 0.421) / 0.464);
  const cx = (t: number) => rx * (0.075 * sin(5 * t + k) + 0.256 * ease(t));
  const cz = (t: number) => rz * (0.07 * cos(7 * t + k) - 0.21 * ease(t));
  const rows: Section[] = levels.map((t) => [
    h * t,
    rx * radius(t),
    rz * radius(t),
    cx(t),
    cz(t),
    0.81 + 0.19 * t,
  ]);
  const fluted = (a: number, t: number) =>
    0.082 * sin(6 * a + k + t * 2) +
    0.04 * sin(7 * a + 9 * t + k) +
    0.051 * cos(4 * a + 17 * t + k) +
    t * 0.083 * sin(11 * a + k);
  const warp = ([x, y, z]: V, a: number, i: number, j: number): V => {
    if (j === 0 || j === levels.length - 1) return [x, y, z];
    const t = levels[j],
      r = fluted(a, t);
    return [
      x + (x - cx(t)) * r,
      y + h * 0.023 * (sin(3 * a + k + t * 17) + 0.4 * sin(6 * a + k)) * ease(t * 9),
      z + (z - cz(t)) * r,
    ];
  };
  const a = new Supply(f.near);
  a.loft(
    (u, v, i, j) => [tint(c, 0.9 + fluted(u * tau, levels[j]) * 0.913 + 0.118 * v), M.plastic],
    rows,
    n,
    true,
    warp,
  );
  a.lathe(
    rubber(0x42362b),
    [cx(0.863), h * 0.872, cz(0.863)],
    1,
    [
      [-0.014, rx * 0.145],
      [0.013, rx * 0.133],
    ],
    n,
  );
  const neck: V = [cx(0.867), h * 0.885, cz(0.867)];
  for (const s of sides)
    a.tube(
      liner,
      [
        neck,
        [neck[0] + s * 0.177 * rx, h * 0.927, neck[2] - 0.023],
        [neck[0] + s * 0.291 * rx, h * 0.881, neck[2] + 0.011],
      ],
      [0.022, 0.041, 0.019],
      6,
    );
  f.put(a.g, p);
}

/** Wound roll with layers of batting, two cinches and brass fasteners. */
export function bedroll(f: Supply, p: Point, yaw: number, cloth: number, r: number, w: number) {
  const a = new Supply(f.near),
    n = f.near ? 22 : 10;
  const body = canvas(cloth);
  a.lathe(
    body,
    [0, r, 0],
    0,
    [
      [-0.5 * w, 0.916 * r],
      [-0.46 * w, r],
      [-0.143 * w, r * 0.967],
      [0.381 * w, r],
      [0.5 * w, 0.94 * r],
    ],
    n,
  );
  for (const s of sides) {
    const x = w * s * 0.337;
    const band = canvas(0x483d2b);
    a.lathe(
      band,
      [x, r, 0],
      0,
      [
        [-0.023, r * 1.004],
        [0.023, r * 1.006],
      ],
      n,
      false,
    );
    a.block(brass, [x, r, r * 1.008], [0.058, 0.049, 0.01], 0.004);
    a.block(band, [x, r, r * 1.014], [0.038, 0.036, 0.009], 0.002);
    if (f.near) {
      const spiral = Array.from({ length: 75 }, (_, j): V => {
        const t = j / 74,
          ang = tau * t * 4.27,
          k = r * (0.088 + 0.799 * t);
        return [s * (0.499 * w + 0.0029 * cos(ang * 3)), r + k * sin(ang), k * cos(ang)];
      });
      a.tube(canvas(tint(cloth, 0.703)), spiral, 0.007, 5);
    }
  }
  a.cord(
    canvas(0x423628),
    [
      [-0.337 * w, r * 1.977, 0],
      [-0.16 * w, r * 2.13, 0.021],
      [0.24 * w, r * 2.22, -0.015],
      [0.337 * w, r * 1.987, 0.017],
    ],
    0.009,
  );
  f.put(a.g, [p[0], p[1] + 0.006 * r, p[2]], yaw);
}
