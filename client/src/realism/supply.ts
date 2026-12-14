// Field stores. Metres, Y up, positive Z toward the label. Every generator
// starts on the ground plane, so a case, a shelf or a character can share it.
import type { Geo } from '../geo';
import { Forge, M, mixPaint, tint, tau, samplePath, type V, type Paint, type Point } from './forge';
import { letter } from './lettering';
import { canvas, weave, steel, rubber, seam, patch, tailor, leather } from './garments';
import { machined, oxide, grip } from './workshop';
const { cos, sin, PI, abs, min, max } = Math;
export const paper = (v: number): Paint => [v, M.paper];
export const plastic = (v: number): Paint => [v, M.plastic];
export const strip = (v: number): Paint => [v, M.marker];
export const brass = machined(0x9c825b),
  iron = steel(0x67655e),
  graphite = oxide(0x363939),
  rub = rubber(0x292725),
  chalk = paper(0xe3dac0),
  ink = paper(0x39332a),
  china: Paint = [0xd9d4c2, M.ceramic];
export const sides = [-1, 1];
export const tagColour = (key: string) => {
  if (key === 'ammo') return 0xbcd470;
  if (key === 'armor') return 0x539af0;
  if (key === 'medkit') return 0xf06352;
  if (['cocoa', 'espresso', 'vitamins', 'plaster'].includes(key)) return 0x63d7c2;
  if (['firebomb', 'rattle', 'duck'].includes(key)) return 0xf67f32;
  return 0xf3b550;
};

export class Supply extends Forge {
  constructor(readonly near: boolean) {
    super();
  }
  get n() {
    return this.near ? 20 : 8;
  }
  print(
    c: Paint,
    text: string,
    x: number,
    y: number,
    z: number,
    size: number,
    onTop = false,
    s = 1,
  ) {
    if (!this.near) return;
    letter(this, c, text, [x, y, z], [s, 0, 0], onTop ? [0, 0, -s] : [0, 1, 0], size);
  }
  stamp(c: Paint, x: number, y: number, z: number, w: number, h: number, onTop = false) {
    const d = 0.0006;
    this.block(c, [x, y, z], onTop ? [w, d, h] : [w, h, d]);
  }
  cross(c: Paint, x: number, y: number, z: number, w: number, top = false) {
    this.stamp(c, x, y, z, w, w * 0.282, top);
    for (const s of sides)
      this.stamp(
        c,
        x,
        top ? y : y + w * 0.32 * s,
        top ? z + w * 0.32 * s : z,
        w * 0.282,
        w * 0.362,
        top,
      );
  }
  cord(c: Paint, path: V[], r: number) {
    this.tube(c, samplePath(path, this.near ? 4 : 1), r, this.near ? 8 : 5);
  }
  pin(c: Paint, x: number, y: number, z: number, r: number, axis: 0 | 1 | 2 = 2) {
    if (!this.near) return;
    this.lathe(
      c,
      [x, y, z],
      axis,
      [
        [-r * 0.27, r],
        [0, r],
        [r * 0.16, r * 0.73],
      ],
      7,
    );
  }
  put(g: Geo, center: Point, yaw = 0, pitch = 0, roll = 0, scale = 1) {
    const co = cos(yaw),
      si = sin(yaw),
      cx = cos(pitch),
      sx = sin(pitch),
      cz = cos(roll),
      sz = sin(roll);
    const rotate = (v: V): V => {
      const x = v[0],
        y = v[1],
        z = v[2];
      const a = x * cz - y * sz,
        b = x * sz + y * cz,
        c = b * sx + z * cx;
      v[0] = a * co + c * si;
      v[1] = b * cx - z * sx;
      v[2] = c * co - a * si;
      return v;
    };
    this.place(
      g,
      (v) => {
        rotate(v);
        v[0] = center[0] + v[0] * scale;
        v[1] = center[1] + v[1] * scale;
        v[2] = center[2] + v[2] * scale;
        return v;
      },
      rotate,
    );
  }
  /** Offset lid, corner protectors, web handle, and two closure straps. */
  case(
    w: number,
    h: number,
    d: number,
    paint: number,
    accent: number,
    stamp: string,
    kind: 'steel' | 'resin' | 'paper' = 'resin',
  ) {
    const c = kind === 'steel' ? oxide : kind === 'paper' ? paper : plastic;
    const half = w * 0.5,
      depth = d * 0.5,
      seamY = 0.753 * h;
    const lid = c(tint(paint, 1.094)),
      edge = c(tint(paint, 0.621));
    const b = min(0.021, h * 0.076);
    this.block(c(paint), [0, seamY * 0.5, 0], [w - 0.009, seamY, d - 0.008], b);
    this.block(rub, [0, seamY, 0], [w - 0.004, 0.015, d - 0.004], 0.004);
    this.block(lid, [0, seamY + (h - seamY) * 0.5 + 0.002, 0], [w, h - seamY - 0.004, d], b * 0.81);
    const ht = seamY - 0.015;
    const labelW = min(w * 0.41, 0.31),
      labelH = min(h * 0.24, 0.072);
    for (const s of sides) {
      const nearZ = depth * s;
      this.block(edge, [0, 0.016, nearZ - 0.002 * s], [w - 0.011, 0.026, 0.016], 0.004);
      this.block(
        strip(accent),
        [0, h * 0.879, nearZ + 0.0007 * s],
        [w * 0.495, min(h * 0.077, 0.023), 0.002],
      );
      this.stamp(paper(0xd0bfa0), 0, h * 0.439, (depth - 0.003) * s, labelW, labelH);
      this.print(
        ink,
        stamp,
        0,
        h * 0.438,
        (depth - 0.0024) * s,
        min(labelH * 0.5, labelW / (stamp.length + 1)),
        false,
        s,
      );
      this.block(edge, [s * (half - 0.003), ht * 0.69, 0], [0.016, ht * 1.23, d * 0.54], 0.007);
      this.block(strip(accent), [s * (half + 0.0056), ht * 0.89, 0], [0.002, 0.026, d * 0.44]);
      if (this.near) {
        for (const k of sides) {
          const l = w * 0.337 * k;
          this.block(edge, [l, h * 0.432, nearZ], [0.048, h * 0.762, 0.024], 0.006);
          this.block(graphite, [l, ht, nearZ + s * 0.016], [0.053, 0.069, 0.018], 0.004);
          this.block(iron, [l, ht + 0.019, nearZ + s * 0.028], [0.038, 0.051, 0.013], 0.003);
          this.lathe(
            machined(0x918774),
            [l, ht - 0.017, nearZ + s * 0.031],
            0,
            [
              [-0.024, 0.009],
              [0.024, 0.009],
            ],
            9,
          );
          this.pin(rub, l, ht + 0.028, nearZ + s * 0.035, 0.0049);
          this.block(
            edge,
            [k * (half - 0.033), ht * 0.585, nearZ - 0.022 * s],
            [0.054, ht * 1.037, 0.064],
            0.014,
          );
        }
        for (const j of [-1, 0, 1])
          this.block(
            tint(paint, 0.87),
            [s * (half - 0.003), 0.11 * h + 0.134 * h * (j + 1), 0],
            [0.02, 0.016, d * 0.743],
            0.006,
          );
        this.block(iron, [0.099 * s, h * 0.516, depth + 0.006], [0.031, 0.049, 0.017], 0.003);
      }
    }
    if (this.near) {
      this.cord(
        rub,
        [
          [-0.098, h * 0.507, depth + 0.018],
          [-0.078, h * 0.501, depth + 0.047],
          [0.078, h * 0.501, depth + 0.047],
          [0.098, h * 0.507, depth + 0.018],
        ],
        0.009,
      );
      this.lathe(
        grip(0x32322f),
        [0, h * 0.501, depth + 0.051],
        0,
        [
          [-0.066, 0.014],
          [0.066, 0.014],
        ],
        10,
      );
      for (const i of [-1, 1])
        for (let j = 0; j < 4; j++)
          this.block(
            paper(0xaaa079),
            [i * w * 0.247, h * 0.284 + 0.012 * j, depth - 0.003],
            [0.023 + 0.009 * (j % 3), 0.005, 0.001],
          );
    }
    return h;
  }
}

export function trauma(f: Supply) {
  const c = 0x912f29;
  const bag = tailor(
    f,
    [
      [0, 0.172, 0.09, 0, 0, 0.46],
      [0.012, 0.182, 0.098, 0, 0, 0.46],
      [0.032, 0.184, 0.101, 0, 0, 0.415],
      [0.085, 0.19, 0.109, 0, 0.001, 0.398],
      [0.157, 0.183, 0.101, 0, 0, 0.331],
      [0.173, 0.189, 0.105, 0, 0, 0.44],
      [0.197, 0.186, 0.102, 0, 0, 0.43],
      [0.215, 0.162, 0.092, 0, 0, 0.521],
      [0.217, 0.129, 0.075, 0, 0, 0.52],
    ],
    f.near,
    f.near ? 32 : 16,
    (a, y, w) => weave(tint(c, 0.947 + w * 16 + 0.044 * cos(a * 7))),
    (a, y) => 0.00167 * sin(a * 15 + sin(y * 33)),
    74,
  );
  f.block(canvas(c), [0, 0.21, 0], [0.269, 0.015, 0.154], 0.005);
  if (f.near) {
    patch(f, canvas(0x443b33), bag, -PI, PI, 0.156, 0.173, 0.00185, 44, 2);
    for (const y of [0.021, 0.152, 0.178, 0.201])
      seam(f, canvas(0x5a2521), (t) => bag(t * tau, y, 0.0023), 42, 0.0026);
    for (let i = 0; i < 72; i++) {
      const p = bag((i * tau) / 72, 0.166, 0.0039);
      f.block(iron, p, [0.0043, 0.009, 0.005]);
    }
  }
  for (const s of sides) {
    f.block(canvas(0x78322a), [s * 0.195, 0.099, 0.001], [0.069, 0.149, 0.176], 0.026);
    f.block(weave(0x9f3629), [s * 0.199, 0.133, 0.001], [0.076, 0.067, 0.189], 0.018);
    f.block(strip(0xcb5c46), [s * 0.238, 0.122, 0], [0.004, 0.015, 0.142]);
    f.block(canvas(0x262424), [s * 0.232, 0.087, 0], [0.011, 0.058, 0.036], 0.004);
    f.block(rub, [s * 0.239, 0.097, 0], [0.008, 0.027, 0.029], 0.004);
    f.block(weave(0xbc4031), [0, 0.084, 0.11 * s], [0.192, 0.113, 0.053], 0.014);
    f.block(weave(0xa23329), [0, 0.118, 0.118 * s], [0.188, 0.062, 0.04], 0.013);
    f.stamp(chalk, 0, 0.092, s * 0.14, 0.081, 0.081);
    f.cross(strip(0xe24438), 0, 0.092, 0.141 * s, 0.067);
    f.cross(strip(0xebd6ae), s * 0.115, 0.22, 0, 0.053, true);
    for (const k of sides) {
      const x = k * 0.13;
      f.block(canvas(0x312c29), [x, 0.099, 0.101 * s], [0.042, 0.178, 0.024], 0.006);
      f.block(strip(0xf4916d), [x, 0.111, 0.115 * s], [0.035, 0.027, 0.006]);
      if (f.near) {
        f.block(rub, [x, 0.062, 0.113 * s], [0.053, 0.044, 0.009], 0.004);
        f.block(steel(0x68615d), [x, 0.062, 0.12 * s], [0.039, 0.021, 0.009], 0.004);
        f.print(chalk, k === s ? 'EMS' : '019', k * 0.067, 0.104, 0.139 * s, 0.013, false, s);
      }
    }
    f.cord(
      canvas(0x35302b),
      [
        [-0.071, 0.199, s * 0.058],
        [-0.059, 0.249, s * 0.018],
        [-0.039, 0.267, s * 0.013],
        [0.048, 0.266, s * 0.013],
        [0.078, 0.21, s * 0.06],
      ],
      0.009,
    );
  }
  f.block(leather(0x503a2b), [0, 0.266, 0], [0.105, 0.025, 0.045], 0.011);
}

export function stores(f: Supply) {
  f.case(0.509, 0.315, 0.306, 0x535d3c, tagColour('ammo'), 'SUPPLY  04', 'steel');
  for (const s of sides) {
    f.block(oxide(0x3d4433), [s * 0.173, 0.321, 0], [0.065, 0.017, 0.274], 0.006);
    f.block(strip(0xb8c65f), [s * 0.173, 0.331, 0.059], [0.056, 0.004, 0.073]);
    f.block(iron, [s * 0.104, 0.319, 0], [0.039, 0.011, 0.052], 0.004);
  }
  f.print(chalk, 'STORES', 0, 0.316, -0.094, 0.039, true);
  f.tube(
    iron,
    [
      [-0.102, 0.318, 0],
      [-0.084, 0.349, 0],
      [0.085, 0.349, 0],
      [0.103, 0.318, 0],
    ],
    0.009,
    8,
  );
  f.lathe(
    grip(0x332f2a),
    [0, 0.348, 0],
    0,
    [
      [-0.073, 0.015],
      [0.073, 0.015],
    ],
    f.n,
  );
}

// A folded protective vest. The web loops and the ceramic envelope share
// the same silhouette at a distance, but panels come apart in close view.
export function vest(f: Supply) {
  const c = 0x464e50;
  const base = tailor(
    f,
    [
      [0, 0.149, 0.092, 0, 0, 0.52],
      [0.034, 0.185, 0.117, 0, 0, 0.423],
      [0.114, 0.179, 0.111, 0, -0.009, 0.472],
      [0.183, 0.154, 0.094, 0, -0.016, 0.52],
      [0.246, 0.138, 0.073, 0, -0.039, 0.611],
      [0.295, 0.106, 0.056, 0, -0.056, 0.678],
      [0.304, 0.093, 0.044, 0, -0.056, 0.722],
    ],
    f.near,
    30,
    (a, y, b) => weave(tint(c, 0.899 + 0.12 * cos(9 * a) + b * 21)),
    (a, y) => 0.00162 * cos(a * 7 + y * 11),
    87,
  );
  if (f.near)
    for (const y of [0.024, 0.133, 0.223, 0.287])
      seam(f, weave(0x272d2c), (t) => base(t * tau, y, 0.0032), 34, 0.0021);
  for (const s of sides) {
    f.cord(
      canvas(0x364143),
      [
        [s * 0.131, 0.147, 0.074],
        [s * 0.119, 0.278, 0.017],
        [s * 0.101, 0.344, -0.05],
        [s * 0.116, 0.291, -0.106],
        [s * 0.142, 0.171, -0.091],
      ],
      0.029,
    );
    f.block(weave(0x333b3b), [s * 0.175, 0.089, 0], [0.077, 0.163, 0.183], 0.024);
    f.block(rub, [s * 0.215, 0.088, 0], [0.014, 0.071, 0.092], 0.004);
    f.block(strip(0x4d95bb), [s * 0.222, 0.087, 0.002], [0.003, 0.018, 0.072]);
    f.block(canvas(0x38413d), [0, 0.131, s * 0.092 - 0.027], [0.309, 0.214, 0.079], 0.031);
    f.block(weave(0x222928), [0, 0.187, s * 0.131 - 0.027], [0.249, 0.065, 0.014], 0.006);
    f.print(chalk, 'SECURITY', 0, 0.187, s * 0.1392 - 0.027, 0.024, false, s);
    f.block(strip(0x619abe), [0, 0.139, s * 0.132 - 0.027], [0.219, 0.014, 0.008]);
    for (const k of [-1, 0, 1]) {
      const x = k * 0.102;
      f.block(
        weave(k === 0 ? 0x545953 : 0x454b4a),
        [x, 0.073, s * 0.157 - 0.027],
        [0.093, 0.118, 0.057],
        0.011,
      );
      if (f.near)
        for (let j = 0; j < 3; j++) {
          f.block(
            canvas(0x393b35),
            [x, 0.044 + j * 0.036, s * 0.186 - 0.027],
            [0.094, 0.025, 0.009],
            0.003,
          );
          for (const l of sides)
            f.block(
              weave(0x6f7066),
              [x + l * 0.027, 0.045 + j * 0.036, s * 0.191 - 0.027],
              [0.002, 0.021, 0.001],
            );
        }
    }
  }
}

export function smallMed(f: Supply, key: string, open = false) {
  if (key === 'plaster') {
    f.block(chalk, [0, 0.028, 0], [0.116, 0.056, 0.043], 0.003);
    f.block(paper(0x486f67), [0, 0.047, 0], [0.1167, 0.014, 0.044]);
    f.block(paper(0x627363), [0, 0.012, 0], [0.1169, 0.012, 0.044]);
    f.cross(paper(0x9f4335), -0.038, 0.029, 0.0222, 0.017);
    f.print(ink, 'PLASTER', 0.009, 0.029, 0.022, 0.0072);
    f.print(chalk, 'FLEX', -0.026, 0.047, 0.0226, 0.0067);
    f.print(ink, '24', 0.039, 0.029, 0.022, 0.0082);
    f.print(ink, 'DERMA', 0, 0.0566, 0, 0.011, true);
    if (f.near) {
      for (let j = 0; j < 18; j++)
        f.block(
          ink,
          [-0.044 + j * 0.0024, 0.025, -0.0219],
          [0.00072 + (j % 4) * 0.00024, 0.018, 0.00063],
        );
      f.stamp(strip(0x71c7ac), 0.021, 0.0568, -0.016, 0.048, 0.006, true);
      f.block(paper(0x984134), [0.043, 0.057, 0.003], [0.018, 0.0021, 0.024], 0.001);
    }
    return;
  }
  if (key === 'vitamins' || key === 'medicine') {
    const glass = key === 'medicine';
    const c = glass ? 0x39968b : 0xc27531;
    f.lathe(
      [glass ? 0x407875 : 0x7d4228, M.glass],
      [0, 0, 0],
      1,
      [
        [0, 0.031],
        [0.003, 0.034],
        [0.009, 0.035],
        [0.087, 0.035],
        [0.091, 0.034],
        [0.099, 0.029],
        [0.101, 0.022],
        [0.113, 0.022],
      ],
      f.n,
    );
    f.lathe(
      chalk,
      [0, 0, 0],
      1,
      [
        [0.015, 0.0355],
        [0.083, 0.0355],
      ],
      f.n,
      false,
    );
    for (const y of [0.016, 0.071])
      f.lathe(
        paper(c),
        [0, 0, 0],
        1,
        [
          [y, 0.03573],
          [y + 0.011, 0.03573],
        ],
        f.n,
        false,
      );
    if (open) {
      f.lathe(
        iron,
        [0, 0, 0],
        1,
        [
          [0.104, 0.022],
          [0.111, 0.023],
          [0.113, 0.023],
          [0.114, 0.02],
          [0.114, 0.017],
          [0.108, 0.017],
        ],
        f.n,
        false,
        true,
      );
      f.lathe(
        rub,
        [0, 0, 0],
        1,
        [
          [0.1141, 0.016],
          [0.1145, 0.016],
        ],
        f.n,
      );
    } else bottleCap(f);
    if (f.near) {
      f.print(paper(0x215651), glass ? 'RX' : 'VIT', 0, 0.057, 0.036, 0.009);
      f.print(ink, glass ? '04' : 'C', 0, 0.039, 0.036, 0.014);
      for (let i = 0; i < 13; i++) {
        const y = 0.031 + i * 0.00294;
        f.surface(ink, 15, 1, (u, v) => {
          const a = u * (3.436 + (i % 3) * 0.226) + 0.937;
          return [0.03581 * sin(a), y + v * 0.0009, 0.03581 * cos(a)];
        });
      }
    }
    return;
  }
  const coffee = key === 'espresso',
    h = coffee ? 0.123 : 0.16,
    r = coffee ? 0.045 : 0.049;
  const c = coffee ? 0x77432c : 0x8d4233;
  f.lathe(
    chalk,
    [0, 0, 0],
    1,
    [
      [0, r * 0.756],
      [0.007, r * 0.788],
      [h - 0.008, r],
      [h, r + 0.001],
    ],
    f.n,
  );
  f.lathe(
    paper(c),
    [0, 0, 0],
    1,
    [
      [h * 0.183, r * 0.851],
      [h * 0.232, r * 0.863],
      [h * 0.713, r * 0.991],
      [h * 0.752, r * 0.994],
    ],
    f.n,
    false,
  );
  f.lathe(
    plastic(coffee ? 0x2e211a : 0xddd2c3),
    [0, 0, 0],
    1,
    [
      [h - 0.002, r + 0.002],
      [h + 0.001, r + 0.005],
      [h + 0.006, r + 0.005],
      [h + 0.008, r],
      [h + 0.012, r - 0.002],
      [h + 0.019, r - 0.004],
      [h + 0.02, r - 0.007],
    ],
    f.n,
  );
  f.block(rub, [0, h + 0.02, 0.029], [0.019, 0.002, 0.006], 0.001);
  if (f.near) {
    const edging = plastic(coffee ? 0x4a3127 : 0xc2b9aa);
    f.lathe(
      edging,
      [0, h + 0.02, 0],
      1,
      [
        [0, 0.022],
        [0.0017, 0.022],
        [0.003, 0.019],
        [0.0017, 0.018],
        [0, 0.018],
      ],
      29,
      false,
      true,
    );
    f.print(edging, 'HOT', 0, h + 0.0206, 0, 0.009, true);
    for (let j = 0; j < 24; j++) {
      const a = (j * tau) / 24;
      f.block(
        edging,
        [sin(a) * (r - 0.01), h + 0.0204, cos(a) * (r - 0.01)],
        [0.002, 0.001, 0.002],
        0.00043,
      );
    }
    f.oval([0x532f1b, M.wet], [0.007, h + 0.021, 0.025], [0.006, 0.00068, 0.0026], 13, 5);
  }
  for (const s of sides) {
    f.oval(
      paper(0xdfc698),
      [0, h * 0.457, 0.898 * r * s],
      [0.031, 0.032, 0.006],
      f.near ? 17 : 9,
      f.near ? 9 : 4,
    );
    f.print(
      paper(0x643526),
      coffee ? 'BEAN' : 'COCOA',
      0,
      h * 0.477,
      (0.898 * r + 0.0064) * s,
      0.009,
      false,
      s,
    );
    f.print(
      paper(0x643526),
      coffee ? 'W 9' : 'MILK',
      0,
      h * 0.401,
      (0.898 * r + 0.0064) * s,
      0.0049,
      false,
      s,
    );
  }
}

// Smaller medical supplies come in a zip roll, drinks on a beat-up paper
// carrier. No need to infer what a box contains from a hovering symbol.
export function zipRoll(f: Supply, accent: number) {
  const c = 0x44595a;
  const shell = tailor(
    f,
    [
      [0, 0.176, 0.124, 0, 0, 0.359],
      [0.01, 0.193, 0.143, 0, 0, 0.411],
      [0.025, 0.212, 0.163, 0, 0, 0.471],
      [0.078, 0.21, 0.153, 0, -0.002, 0.441],
      [0.107, 0.217, 0.161, 0, 0, 0.378],
      [0.126, 0.211, 0.16, 0, 0, 0.411],
      [0.138, 0.187, 0.144, 0, 0, 0.339],
      [0.142, 0.164, 0.119, 0, 0, 0.511],
    ],
    f.near,
    28,
    (a, y, w) => weave(tint(c, 0.931 + 0.132 * cos(7 * a) + w * 23)),
    (a, y) => 0.0022 * cos(13 * a + 43 * y),
    126,
  );
  f.block(canvas(0x516363), [0, 0.136, 0], [0.347, 0.013, 0.254], 0.006);
  if (f.near) {
    for (const y of [0.022, 0.122])
      seam(f, canvas(0x334847), (t) => shell(t * tau, y, 0.0023), 36, 0.00189);
    patch(f, weave(0x262c2c), shell, -PI, PI, 0.086, 0.098, 0.003, 45, 2);
    for (let i = 0; i < 72; i++)
      f.block(iron, shell((i * tau) / 72, 0.093, 0.004), [0.003, 0.006, 0.003]);
  }
  for (const s of sides) {
    f.block(canvas(0x252c2f), [s * 0.126, 0.073, 0], [0.034, 0.146, 0.302], 0.011);
    f.block(plastic(0x242425), [s * 0.126, 0.083, s * 0.156], [0.051, 0.047, 0.019], 0.004);
    f.block(iron, [s * 0.126, 0.083, s * 0.166], [0.031, 0.011, 0.003], 0.001);
    f.block(weave(0x263b3d), [0, 0.066, s * 0.154], [0.171, 0.069, 0.012], 0.005);
    f.block(strip(accent), [0, 0.066, s * 0.161], [0.142, 0.026, 0.003]);
    f.block(strip(accent), [0.214 * s, 0.069, 0], [0.006, 0.021, 0.081]);
    f.block(strip(accent), [0.214 * s, 0.069, 0], [0.006, 0.073, 0.021]);
  }
  return 0.146;
}

export function carrier(f: Supply, accent: number) {
  const card = paper(0x9e7852);
  const fold = paper(0xbe9b74);
  f.block(card, [0, 0.052, 0], [0.393, 0.104, 0.311], 0.008);
  f.block(paper(0xc8a274), [0, 0.106, 0], [0.403, 0.009, 0.318], 0.003);
  for (const s of sides) {
    f.block(fold, [0, 0.037, 0.157 * s], [0.386, 0.049, 0.008], 0.002);
    f.stamp(paper(0x70442b), 0, 0.085, 0.156 * s, 0.379, 0.029);
    f.print(chalk, 'NIGHT  SHIFT', 0, 0.084, 0.1568 * s, 0.019, false, s);
    for (const x of sides) {
      f.block(strip(accent), [x * 0.152, 0.034, s * 0.162], [0.057, 0.014, 0.003]);
      f.block(fold, [s * 0.196, 0.07, 0.097 * x], [0.009, 0.082, 0.087], 0.003);
    }
    f.block(strip(accent), [s * 0.197, 0.063, 0], [0.003, 0.013, 0.099]);
    if (f.near) {
      for (let k = 0; k < 8; k++)
        f.block(paper(0x876342), [s * 0.199, 0.037, 0.035 - 0.01 * k], [0.002, 0.029, 0.004]);
      for (let k = 0; k < 19; k++)
        f.block(
          ink,
          [-0.048 + 0.005 * k, 0.036, s * 0.1616],
          [0.0016 + 0.001 * sin(k * 4), 0.031, 0.001],
        );
    }
  }
  f.block(paper(0x896847), [0, 0.11, 0], [0.338, 0.004, 0.27], 0.001);
  f.lathe(
    card,
    [0, 0.111, 0],
    1,
    [
      [0, 0.087],
      [0.031, 0.081],
      [0.036, 0.079],
      [0.037, 0.068],
      [0.006, 0.061],
    ],
    f.n,
    false,
  );
  return 0.113;
}

export function bottleCap(f: Supply) {
  f.lathe(
    plastic(0xd8ceba),
    [0, 0, 0],
    1,
    [
      [0.105, 0.026],
      [0.108, 0.029],
      [0.127, 0.029],
      [0.131, 0.024],
    ],
    f.n,
  );
  f.cross(strip(0x4fb292), 0, 0.1314, 0, 0.028, true);
  if (f.near) {
    for (let i = 0; i < 27; i++) {
      const a = (tau * i) / 27;
      f.block(plastic(0xc1bfb5), [sin(a) * 0.028, 0.118, cos(a) * 0.028], [0.003, 0.017, 0.003]);
    }
  }
}
