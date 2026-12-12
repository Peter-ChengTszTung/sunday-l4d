// Field clothes, workwear and the four original squad professions. A garment
// is cut around the torso frame. Harnesses, tape, buttons and patches inherit
// that surface instead of sitting on a fixed axis-aligned plane.
import {
  Forge,
  M,
  add,
  mix,
  ease,
  tau,
  samplePath,
  mixPaint,
  tint,
  type V,
  type Paint,
  type Section,
} from './forge';
import {
  B,
  NECK,
  PIVOT,
  THROAT,
  SHOULDER,
  frame,
  type Frame,
  type Segment,
  type Weights,
} from './skeleton';
import { type Person, casting } from './profile';
import { letter } from './lettering';
import {
  canvas,
  steel,
  weave,
  gunmetal,
  brass,
  zipper,
  tailor,
  fabric,
  patch,
  pouch,
  seam,
  fold,
  type Ellipse,
  trousers,
} from './garments';
import { distinctive, infectedVest, infectionMap } from './infection';
import { sleeves } from './hands';
import { Skull } from './portrait';
import { groom } from './groom';
import type { ChibiLook } from './cast';

const { sin, cos, exp, abs, max, PI } = Math;
const gauss = (x: number) => exp(-x * x);
const lerp = (x: number, y: number, t: number) => x + (y - x) * t;
const fabricColour = (p: Person) => (p.look.zombie === 'hardhat' ? 0xbb6220 : p.shirt);
const medic = 0x934638;

function collar(f: Forge, p: Person, b: Frame, at: Ellipse, near: boolean) {
  const material = p.look.zombie === 'raincoat' ? M.hide : M.canvas;
  const c = fabricColour(p),
    shade = tint(c, 0.7);
  const hood = p.look.style === 'hood' || (!p.infected && [1, 4, 7].includes(p.seed));
  const wrap = p.look.zombie === 'snatcher' || (!p.infected && p.seed === 3);
  const open = !p.infected || p.look.zombie === 'charger';
  const dark = 0x272926;
  const neck = tailor(
    f,
    [
      [0.407, 0.081, 0.083, 0, -0.013],
      [0.427, 0.078, 0.079, 0, -0.014],
      [0.452, 0.077, 0.075, 0, -0.014],
      [0.466, 0.07, 0.073, 0, -0.012],
      [0.477, 0.063, 0.069, 0, -0.012],
      [0.478, 0.045, 0.052, 0, -0.013],
    ],
    near,
    29,
    (a, y) => weave(tint(open ? dark : shade, y > 0.451 ? 1.39 : 0.94)),
    (a, y) => 0.002 * sin(a * 5 + 23 * y),
    67,
    (q, a, y) => {
      q[1] -= 0.009 * cos(a) * ease((y - 0.411) / 0.036);
      return q;
    },
  );
  if (near) seam(f, canvas(tint(shade, 1.33)), (t) => neck(t * tau, 0.476, 0.0012), 31, 0.0016);
  if (open) {
    for (const s of [-1, 1]) {
      const leaf = (u: number, v: number, d = 0): V => {
        const a = s * lerp(0.056, 0.977, u);
        const root = at(a, 0.328 + 0.061 * u, 0.004);
        const end: V = [s * (0.042 + 0.053 * u), 0.449 + 0.016 * u, -0.093 + 0.054 * u];
        const q = mix(root, end, v);
        q[2] -= 0.017 * sin(PI * v) + d;
        q[1] += 0.033 * sin(v * PI) * u;
        return q;
      };
      f.surface(
        (u, v) => [tint(c, 0.74 + 0.38 * v + 0.083 * sin(v * 6.2)), material],
        near ? 9 : 4,
        near ? 7 : 3,
        (u, v) => leaf(u, v),
        { reverse: s > 0 },
      );
      f.surface(
        [tint(c, 0.49), material],
        near ? 9 : 4,
        near ? 7 : 3,
        (u, v) => leaf(u, v, -0.00169),
        { reverse: s < 0 },
      );
      if (near) {
        seam(f, weave(tint(c, 1.35)), (t) => leaf(1, t, 0.0001), 8, 0.00147);
        seam(f, weave(shade), (t) => leaf(t, 1, 0.0001), 9, 0.00196);
        seam(f, canvas(tint(c, 1.32)), (t) => leaf(0, t), 9, 0.0023);
      }
    }
  }
  if (hood || wrap) {
    const cloth = wrap ? (p.infected ? 0x83353d : 0x445349) : tint(c, 0.88);
    const ring = tailor(
      f,
      [
        [0.398, 0.086, 0.108, 0, 0.003],
        [0.418, 0.096, 0.119, 0, 0.004],
        [0.441, 0.095, 0.113, 0, 0.004],
        [0.458, 0.086, 0.101, 0, 0.002],
        [0.471, 0.073, 0.089, 0, 0.002],
        [0.476, 0.058, 0.073],
      ],
      near,
      32,
      (a, y, w) => fabric(p, cloth, a, y, w, 0.012),
      (a, y) => 0.0068 * fold(a, y, 144, 0),
      112,
      (q, a, y) => {
        q[1] += wrap ? 0.006 * cos(a * 3) + 0.017 * sin(a) : -0.031 * cos(a);
        if (hood) q[2] += 0.063 * max(0, -cos(a));
        return q;
      },
    );
    if (near) {
      seam(f, canvas(tint(cloth, 1.31)), (t) => ring(t * tau, 0.466, 0.0021), 39, 0.00168);
      if (wrap)
        for (const u of [0.428, 0.456])
          patch(f, weave(tint(0xb69980, 0.76)), ring, -PI, PI, u, u + 0.004, 0.003, 33, 2);
      else
        for (const s of [-1, 1]) {
          const end = at(0.39 * s, 0.299, 0.021);
          f.tube(
            weave(0x998877),
            samplePath(
              [
                ring(0.34 * s, 0.449, 0.002),
                at(0.36 * s, 0.382, 0.019),
                at(0.41 * s, 0.322, 0.029),
                end,
              ],
              3,
            ),
            0.0022,
            5,
          );
          f.tube(gunmetal, [end, add(end, [0, -0.011, 0])], 0.0031, 6);
        }
    }
  }
}

function vest(p: Person, b: Frame, near: boolean): Segment {
  const f = new Forge();
  const z = p.look.zombie;
  const heavy = z === 'puffer' || z === 'snacker' || z === 'snorer';
  const bulky = z === 'brute' || z === 'charger';
  const slim =
    z === 'weeper' ||
    z === 'drooler' ||
    z === 'nurse' ||
    z === 'toothfairy' ||
    (!p.infected && [2, 4, 7].includes(p.seed));
  const gown = z === 'weeper' || z === 'drooler' || z === 'alarm' || z === 'nurse';
  const naked = z === 'brute' || z === 'floatie';
  const uniform = z === 'hardhat';
  const open = !p.infected || z === 'charger';
  const c = fabricColour(p);
  const n = near ? (z === 'brute' || z === 'puffer' ? 63 : 42) : 28;
  const waist = 0.131 * b.bulk,
    chest = 0.145 * p.muscle + (heavy ? 0.04 : 0);
  const rows: Section[] = [
    [0.047, waist * 0.94, 0.097, 0, 0.001, 0.78],
    [0.071, waist + 0.008, 0.106, 0, 0.002, 0.79],
    [0.09, waist + 0.009, 0.108, 0, 0.003, 0.8],
    [0.097, waist + 0.014, 0.113, 0, 0.002, 0.8],
    [0.112, waist + 0.006, 0.108, 0, 0.001, 0.79],
    [0.137, waist + 0.005, 0.111, 0, -0.001, 0.813],
    [0.166, waist, 0.108, 0, -0.002, 0.82],
    [0.204, waist - (slim ? 0.009 : 0), 0.098, 0, -0.002, 0.81],
    [0.238, waist * 0.53 + chest * 0.47, 0.097, 0, 0.001, 0.83],
    [0.286, chest * 0.946, 0.098, 0, 0.008, 0.79],
    [0.323, chest, 0.105, 0, 0.003, 0.81],
    [0.363, chest * 1.09, 0.103, 0, 0.006, 0.78],
    [0.387, chest * 1.14, 0.099, 0, 0.011, 0.76],
    [0.407, b.shoulder + 0.025, 0.091, 0, 0.01, 0.71],
    [0.425, b.shoulder + 0.013, 0.079, 0, 0.009, 0.71],
    [0.442, b.shoulder - 0.008, 0.069, 0, 0.008, 0.779],
    [0.452, b.shoulder - 0.046, 0.061, 0, 0.003, 0.816],
    [0.467, 0.073, 0.053, 0, -0.003, 0.898],
    [0.469, 0.048, 0.043, 0, -0.005, 0.89],
  ];
  const skin = p.infected ? M.infected : M.skin;
  const print = (a: number, y: number, w: number): Paint => {
    if (z === 'puffer' || z === 'brute') {
      const patch = infectionMap(a, y);
      const green = z === 'puffer';
      const c = green
        ? mixPaint(0x536332, 0x6a562a, patch)
        : mixPaint(p.skin, 0x783831, 0.232 + 0.54 * patch);
      const vein = gauss(sin(13 * a + sin(y * 43) * 0.977) * 5.6) * ease((patch - 0.126) * 3);
      return [
        tint(
          mixPaint(c, green ? 0x372a1b : 0x441b1b, vein * 0.62),
          0.821 + w * 9 + patch * 0.222 + 0.074 * sin(y * 32 + a * 9),
        ),
        M.infected,
      ];
    }
    if (naked) {
      const shade = 0.813 + 0.14 * abs(sin(a * 4.1 + y * 8.2)) - 0.106 * gauss((y - 0.285) / 0.012);
      return [
        tint(mixPaint(p.skin, 0x661d1a, 0.19 + 0.21 * sin(y * 38) * cos(a * 5)), shade),
        skin,
      ];
    }
    const pits = 0.31 * gauss((abs(a) - 1.55) * 3.47) * gauss((y - 0.35) * 13);
    const fabricId =
      z === 'raincoat' ? M.hide : z === 'alarm' || z === 'piggyback' ? M.cloth : M.weave;
    let colour = fabric(p, c, a, y, w, pits + 0.16 * gauss((y - 0.102) * 43), fabricId);
    if (open && abs(a) < 0.34 * ease((y - 0.316) * 8)) colour = weave(0x2c302f);
    if (z === 'underbed' || z === 'piggyback') {
      const pin = cos(a * 24 + y * 3);
      const col = z === 'underbed' ? 0x7b8195 : p.shirt;
      return weave(tint(col, (pin > 0.58 ? 1.03 : 0.731) + 0.09 * cos(y * 21) - pits));
    }
    if (gown && z === 'alarm' && Math.cos(a * 24) > 0.5) colour = canvas(0x837e6e);
    return colour;
  };
  const wrinkle = (a: number, y: number) => {
    const folds =
      0.0018 +
      0.00462 * gauss((y - 0.16) * 12) +
      0.0034 * gauss((y - 0.273) * 13) +
      0.002 * gauss((y - 0.376) * 51);
    return (naked ? 0.32 : 1) * folds * fold(a, y, 94 + 2 * sin(a * 3.5), (0.257 * p.seed) % 5);
  };
  const at = tailor(f, rows, near, n, print, wrinkle, 99, (q, a, y) => {
    if (z === 'puffer' || z === 'brute') {
      const d = infectionMap(a, y) * (z === 'puffer' ? 0.068 : 0.023);
      q[0] += sin(a) * d;
      q[2] -= cos(a) * d;
    }
    const fr = max(0, cos(a));
    const chestLine = gauss((y - 0.331) / 0.052);
    const bulk = (heavy ? 0.087 : bulky ? 0.04 : 0) * gauss((y - (heavy ? 0.2 : 0.307)) / 0.146);
    q[2] -= cos(a) * bulk * (0.57 + 0.46 * fr);
    q[0] += sin(a) * bulk * (heavy ? 0.64 : 0.32);
    q[2] -= fr * (slim ? 0.021 : 0.015) * chestLine * (1 - 0.43 * gauss(a / 0.14));
    if (naked) {
      const abs = gauss((y - 0.191) / 0.109);
      q[2] -= fr * (0.008 * sin(102 * y) * abs + 0.009 * chestLine) * gauss(a / 0.78);
    }
    if (y < 0.136) {
      // Tuck into the waistband with clearance for the twist between
      // pelvis and chest. The trouser shell remains the outer layer.
      const t = ease((0.136 - y) / 0.038);
      q[0] *= 1 - t * (heavy ? 0.46 : 0.229);
      q[2] *= 1 - t * (heavy ? 0.61 : 0.341);
    }
    return q;
  });
  if (!naked) {
    collar(f, p, b, at, near);
    const dark = tint(c, 0.68),
      light = tint(c, 1.19);
    const mat = z === 'raincoat' ? M.hide : M.canvas;
    patch(f, [dark, mat], at, -PI, PI, 0.067, 0.077, 0.0038, near ? 46 : 14);
    patch(
      f,
      [dark, mat],
      at,
      -0.099,
      0.099,
      0.067,
      open ? 0.354 : 0.423,
      0.004,
      near ? 4 : 2,
      near ? 28 : 9,
    );
    if (near) {
      seam(f, canvas(light), (t) => at(t * tau, 0.073, 0.0054), 51, 0.00121);
      const height = open ? 0.341 : 0.415;
      for (const s of [-1, 1]) {
        seam(
          f,
          canvas(tint(c, 1.39)),
          (u) => at(s * 0.077, lerp(0.07, height, u), 0.0057),
          34,
          0.00111,
        );
        seam(f, canvas(light), (u) => at(s * 1.59, lerp(0.09, 0.34, u), 0.0023), 27, 0.00118);
        seam(
          f,
          canvas(tint(c, 0.68)),
          (u) => at(s * (0.22 + 1.12 * u), 0.362 + 0.041 * u, 0.0036),
          16,
          0.0021,
        );
      }
      if (open || z === 'leaper' || z === 'raincoat') {
        patch(
          f,
          (u, v, i, j) => steel(tint(0x877e68, j % 2 ? 0.56 : 1.11)),
          at,
          -0.036,
          0.036,
          0.073,
          height,
          0.0069,
          3,
          67,
        );
        f.block(brass, at(0, height - 0.007, 0.008), [0.011, 0.019, 0.005], 0.0016);
        f.block(zipper, at(-0.008, height - 0.018, 0.013), [0.007, 0.021, 0.004], 0.0013);
      } else {
        for (let i = 0; i < 5; i++)
          f.oval(
            [0xb7ad96, M.plastic],
            at(0.036, 0.119 + 0.063 * i, 0.007),
            [0.0059, 0.006, 0.0023],
            8,
            4,
          );
      }
      if (open || uniform || z === 'tinpot') {
        for (const s of [-1, 1])
          pouch(f, tint(c, 1.04), at, s * 0.176, s * 0.747, 0.233, 0.328, 0.011, near);
        if (!p.infected) {
          const name = at(0.457, 0.346, 0.011);
          f.block(canvas(0x393932), name, [0.062, 0.019, 0.008], 0.0024);
          letter(
            f,
            canvas(0xb3ab83),
            'MB-' + (p.seed + 1),
            add(name, [0, 0, -0.0042]),
            [-1, 0, 0],
            [0, 1, 0],
            0.0097,
            0.179,
          );
        }
      }
    }
    if (uniform || (!p.infected && [0, 5].includes(p.seed))) {
      for (const y of uniform ? [0.172, 0.219] : [0.21])
        patch(
          f,
          canvas(0xb6ae8e),
          at,
          -PI,
          PI,
          y,
          y + (uniform ? 0.024 : 0.01),
          0.005,
          near ? 48 : 13,
          near ? 5 : 2,
        );
      if (uniform)
        for (const s of [-1, 1])
          patch(
            f,
            canvas(0xddd1a4),
            at,
            s * 0.51,
            s * 0.782,
            0.229,
            0.429,
            0.007,
            5,
            near ? 19 : 4,
          );
    }
    if (!p.infected) harness(f, p, b, at, near);
  }
  if (p.infected) infectedVest(f, p, near, at);
  const weight: Weights = (x, y, z) => {
    if (y < 0.229) return [B.pelvis, 1 - ease((y - 0.105) / 0.124), 0, 0, 0];
    if (y > 0.336 && abs(x) > b.shoulder * 0.57)
      return [
        x > 0 ? B.armR : B.armL,
        0.24 * ease((abs(x) - b.shoulder * 0.57) / 0.111) * ease((y - 0.336) / 0.078),
        -Math.sign(x) * b.shoulder,
        -SHOULDER,
        0,
      ];
    return null;
  };
  return [f.g, B.spine, weight];
}

function harness(f: Forge, p: Person, b: Frame, at: Ellipse, near: boolean) {
  const straps = 0x38342c;
  for (const s of [-1, 1]) {
    const line = (u: number, v: number, h = 0) => {
      const q = at(
        (0.648 + 0.223 * u + 0.084 * sin(v * PI)) * s,
        0.107 + v * 0.293,
        0.0029 + 0.0071 * sin(v * PI) + h,
      );
      q[2] -= 0.0041 * sin(PI * u);
      q[0] += 0.009 * u * s;
      return q;
    };
    f.surface(
      (u, v) => canvas(tint(straps, 0.91 + 0.26 * sin(u * 15.13))),
      6,
      near ? 28 : 8,
      (u, v) => line(u, v),
      { reverse: s > 0 },
    );
    const back = (u: number, v: number) => {
      const q = line(u, 1);
      const to: V = [s * (0.066 + 0.034 * u), 0.389, 0.119];
      const at = mix(q, to, v);
      at[1] += 0.071 * sin(PI * v);
      return at;
    };
    f.surface((u, v) => canvas(tint(straps, 0.89 + 0.27 * sin(u * 15.1))), 6, near ? 17 : 4, back, {
      reverse: s > 0,
    });
    if (near) {
      for (const x of [0.04, 0.96]) {
        seam(f, canvas(tint(straps, 1.61)), (v) => line(x, v, 0.0017), 25, 0.00174);
        seam(f, canvas(tint(straps, 1.64)), (v) => back(x, v), 19, 0.0019);
      }
      const k = line(0.46, 0.444, 0.011);
      f.block([0x242426, M.plastic], k, [0.039, 0.045, 0.013], 0.004);
      f.block(canvas(0x544b3b), add(k, [0, 0.002, -0.008]), [0.023, 0.037, 0.006], 0.002);
      f.block(gunmetal, add(k, [0, 0.004, -0.012]), [0.036, 0.006, 0.005], 0.0013);
    }
  }
}
function backpack(p: Person, b: Frame, near: boolean): Segment {
  const f = new Forge();
  const c = [0x743533, 0x323938, 0x394242, 0x69604e, 0x614939, 0x353b41, 0x42463e, 0x444243][
    p.seed
  ];
  const size = p.seed === 0 ? 1.13 : p.seed === 3 ? 1.05 : 0.94;
  const bag = tailor(
    f,
    [
      [0.072, 0.08, 0.038, 0, 0.154, 0.58],
      [0.089, 0.111, 0.069, 0, 0.157, 0.49],
      [0.111, 0.121, 0.077, 0, 0.157, 0.53],
      [0.193, 0.122, 0.078, 0, 0.158, 0.63],
      [0.294, 0.116, 0.074, 0, 0.158, 0.59],
      [0.347, 0.112, 0.073, 0, 0.149, 0.59],
      [0.377, 0.102, 0.064, 0, 0.141, 0.68],
      [0.398, 0.083, 0.058, 0, 0.135, 0.77],
      [0.405, 0.057, 0.043, 0, 0.13, 0.74],
    ],
    near,
    28,
    (a, y, w) => fabric(p, c, a, y, w, y < 0.117 ? 0.35 : 0, M.canvas),
    (a, y) => 0.00292 * fold(a, y, 76, 1),
    64,
    (q, a, y) => [q[0] * size, q[1], q[2] * size],
  );
  pouch(f, tint(c, 0.91), bag, PI - 1.036, PI + 1.036, 0.118, 0.294, 0.039, near);
  if (near) {
    for (const s of [-1, 1]) {
      pouch(f, tint(c, 0.86), bag, s * 1.014, s * 1.942, 0.127, 0.262, 0.023, near);
      for (const y of [0.198, 0.212, 0.277, 0.298]) {
        seam(f, canvas(tint(c, 0.54)), (u) => bag(s * (1.381 + 0.782 * u), y, 0.026), 14, 0.006);
      }
      seam(f, zipper, (v) => bag(s * 1.941, lerp(0.242, 0.368, v), 0.0041), 11, 0.0021);
      seam(
        f,
        weave(tint(c, 0.61)),
        (v) => bag(s * 2.073, lerp(0.228, 0.366, v), 0.004),
        10,
        0.00571,
      );
      f.block(steel(0x696256), bag(s * 1.942, 0.265, 0.0091), [0.01, 0.021, 0.007], 0.0023);
    }
    const path = samplePath(
      [
        [-0.056, 0.388, 0.146],
        [-0.043, 0.428, 0.151],
        [0, 0.434, 0.154],
        [0.046, 0.425, 0.151],
        [0.052, 0.391, 0.146],
      ],
      3,
    );
    f.tube(canvas(0x302d28), path, 0.0087, 6);
    f.block(canvas(0x2c302c), [0, 0.329, 0.238 * size], [0.108, 0.036, 0.012], 0.004);
    letter(
      f,
      canvas(0xbba67e),
      ['COURIER', 'NORTH', 'MED', 'WATCH', 'BAY', 'RESCUE', 'MT-7', 'FIELD'][p.seed],
      [0, 0.329, 0.245 * size],
      [1, 0, 0],
      [0, 1, 0],
      0.0127,
      0.173,
    );
    if (p.seed === 2 || p.seed === 5) {
      f.block(weave(0xb8aa8b), [0, 0.199, 0.283 * size], [0.061, 0.065, 0.009], 0.0021);
      f.block(weave(medic), [0, 0.199, 0.29 * size], [0.015, 0.049, 0.005], 0.0013);
      f.block(weave(medic), [0, 0.199, 0.291 * size], [0.049, 0.015, 0.006], 0.0013);
    }
  }
  return [f.g, B.pack];
}

function neck(p: Person, b: Frame, near: boolean): Segment {
  const f = new Forge(),
    w = 0.051 * p.muscle;
  const skin = p.infected ? M.infected : M.skin;
  tailor(
    f,
    [
      [-0.064, w * 1.56, 0.049, 0, 0.017],
      [-0.039, w * 1.38, 0.048, 0, 0.016],
      [-0.013, w * 1.12, 0.044, 0, 0.012],
      [0.016, w, 0.042, 0, 0.004],
      [0.034, w * 0.94, 0.046, 0, 0.001],
      [0.056, w * 0.955, 0.054, 0, 0.002],
      [0.076, w * 0.986, 0.061, 0, 0.007],
      [0.092, w * 0.944, 0.058, 0, 0.003],
      [0.113, w * 0.711, 0.049, 0, -0.003],
      [0.129, w * 0.486, 0.036, 0, -0.009],
    ],
    near,
    24,
    (a, y) => [tint(p.skin, 0.74 + 0.096 * sin(a * 3) + 0.081 * cos(67 * y)), skin],
    (a, y) =>
      0.0045 * gauss((abs(a) - (0.969 + y * 5.1)) * 4.37) +
      0.0053 * gauss(a * 3) * gauss((y - 0.035) / 0.016),
    68,
  );
  return [
    f.g,
    B.neck,
    // The nape rides up the occiput, the front stays below the jaw.
    // Upper rings follow the head even on a large sideways lurch.
    (_x, y, z) => {
      if (y < 0.019) return [B.spine, 1 - ease((y + 0.034) / 0.053), 0, NECK, -THROAT];
      const blend = ease((y - 0.019) / 0.077);
      return [B.head, blend, 0, NECK - PIVOT, 0.003 + 0.007 * ease(-z / 0.056)];
    },
  ];
}

function head(p: Person, near: boolean): Segment {
  const skull = groom(new Skull(p, near).make());
  const geo = skull.geo();
  const skin: Weights = (x, y, z, i, g) => {
    if (
      y > 0.03 &&
      y < 0.079 &&
      z < -0.037 &&
      skull.eyes.some((pair) => i >= pair[0] && i < pair[1])
    )
      return [B.lid, skull.crease.get(i) ?? 1, 0, 0, 0];
    if (y < 0.022 && z < 0.012 && g.finish?.[i] !== M.hair && g.finish?.[i] !== M.lock) {
      const edge = p.infected ? -0.006 : -0.002;
      const w = (1 - ease((y - edge + 0.011) / 0.019)) * ease((0.007 - z) / 0.042);
      return w > 0 ? [B.jaw, w, 0, 0, 0] : null;
    }
    return null;
  };
  return [geo, B.head, skin];
}

export function citizen(look: ChibiLook, near = true): Segment[] {
  const p = casting(look),
    b = frame(p);
  const parts: Segment[] = [
    vest(p, b, near),
    neck(p, b, near),
    head(p, near),
    ...trousers(p, b, near),
    ...sleeves(p, b, near),
  ];
  if (!p.infected) parts.push(backpack(p, b, near));
  else parts.push(...distinctive(p, b, near));
  return parts;
}
