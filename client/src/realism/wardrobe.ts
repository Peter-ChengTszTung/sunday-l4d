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
  LAYER,
  type Layer,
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
import { harness, backpack } from './packs';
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
import { fitted, facing, drape, outerwear } from './workwear';
import { streetWear, streetDye, streetShape, civilians } from './civilians';
import { sleeves } from './hands';
import { Skull } from './portrait';
import { groom } from './groom';
import type { ChibiLook } from './cast';

const { sin, cos, exp, abs, max, PI } = Math;
const gauss = (x: number) => exp(-x * x);
const lerp = (x: number, y: number, t: number) => x + (y - x) * t;
const fabricColour = (p: Person) => (p.look.zombie === 'hardhat' ? 0xbb6220 : p.shirt);

function collar(f: Forge, p: Person, b: Frame, at: Ellipse, near: boolean) {
  const cut = fitted(p);
  const material = p.look.zombie === 'raincoat' ? M.hide : (cut?.finish ?? M.canvas);
  const c = fabricColour(p),
    shade = tint(c, 0.7);
  const hood = p.look.style === 'hood' || (!p.infected && [1, 4, 7].includes(p.seed));
  const wrap = p.look.zombie === 'snatcher' || (!p.infected && p.seed === 3);
  const open = !p.infected || p.look.zombie === 'charger';
  const dark = cut?.key === 'apron' || cut?.key === 'fleece' ? shade : (cut?.lining ?? 0x272926);
  const neck = tailor(
    f,
    cut
      ? [
          [0.42, 0.061, 0.054, 0, -0.008],
          [0.438, 0.067, 0.061, 0, -0.01],
          [0.45, 0.071, 0.067, 0, -0.011],
          [0.468, 0.069, 0.061, 0, -0.013],
          [0.475, 0.065, 0.057, 0, -0.014],
          [0.478, 0.051, 0.05, 0, -0.015],
        ]
      : [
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
      q[1] -= (cut ? 0.006 * cos(a) : 0.009 * cos(a)) * ease((y - 0.411) / 0.036);
      return q;
    },
  );
  if (near) seam(f, canvas(tint(shade, 1.33)), (t) => neck(t * tau, 0.476, 0.0012), 31, 0.0016);
  if (open && !cut) {
    for (const s of [-1, 1]) {
      const leaf = (u: number, v: number, d = 0): V => {
        const a = s * lerp(0.039, 0.774, u);
        const root = at(a, 0.326 + 0.069 * u, 0.005);
        const end: V = [s * (0.032 + 0.052 * u), 0.45 + 0.012 * u, -0.091 + 0.043 * u];
        const q = mix(root, end, v);
        const fold = sin(v * PI);
        q[2] -= (0.009 + 0.007 * u - 0.008 * sin(PI * u)) * fold + d;
        q[1] += 0.009 * fold * u + 0.002 * sin(3 * PI * u) * v;
        q[0] += s * (0.011 * u - 0.005 * fold) * fold;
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
          const end = at(0.34 * s, 0.283 + 0.016 * s, 0.011);
          const eye = at(0.337 * s, 0.391, 0.018);
          f.oval(gunmetal, eye, [0.005, 0.006, 0.003], 8, 5);
          f.tube(
            weave(0x998877),
            samplePath(
              [
                eye,
                at(0.284 * s, 0.383, 0.022),
                at(0.28 * s, 0.361, 0.021),
                at(0.337 * s, 0.322, 0.021),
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
  const cut = fitted(p);
  const street = streetWear(p);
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
  const space = cut?.ease ?? street?.space ?? 0;
  const waist = 0.131 * b.bulk + space,
    chest = 0.145 * p.muscle + (heavy ? 0.04 : space * 0.74);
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
    [0.323, chest, 0.105 + space * 0.5, 0, 0.003, 0.858],
    [0.363, chest * 1.067, 0.102 + space * 0.5, 0, 0.006, 0.846],
    [0.387, chest * 1.118, 0.097 + space * 0.4, 0, 0.01, 0.843],
    [0.405, b.shoulder + 0.024, 0.091 + space * 0.38, 0, 0.01, 0.786],
    [0.422, b.shoulder + 0.012, 0.082 + space * 0.3, 0, 0.009, 0.795],
    [0.437, b.shoulder - 0.012, 0.071, 0, 0.007, 0.825],
    [0.447, b.shoulder - 0.044, 0.063, 0, 0.003, 0.85],
    [0.458, 0.087, 0.059, 0, -0.003, 0.898],
    [0.466, 0.063, 0.049, 0, -0.01, 0.94],
    [0.467, 0.045, 0.037, 0, -0.014, 0.962],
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
      z === 'raincoat'
        ? M.hide
        : z === 'alarm' || z === 'piggyback'
          ? M.cloth
          : (cut?.finish ?? M.weave);
    const cast = cut
      ? 0.094 * gauss((abs(a) - 0.774) / 0.22) * gauss((y - 0.274) * 5.2) +
        0.141 * gauss((y - 0.424) * 28) * gauss(a / 0.47)
      : 0;
    let colour = fabric(
      p,
      cut ? facing(p, cut, a, y) : street ? streetDye(p, a, y) : c,
      a,
      y,
      w,
      cast + pits + 0.16 * gauss((y - 0.102) * 43),
      fabricId,
    );
    if (!cut && open && abs(a) < 0.274 * ease((y - 0.316) * 8))
      colour = weave(tint(0x2c302f, 0.782));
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
    const w = (naked ? 0.32 : 1) * folds * fold(a, y, 94 + 2 * sin(a * 3.5), (0.257 * p.seed) % 5);
    return cut ? drape(cut, a, y, w) : w;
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
    if (street) return streetShape(q, p.look.extra!, street, a, y);
    if (cut) {
      const tuck = ease((y - cut.length) / 0.054);
      const belly = gauss((y - 0.196) / 0.14);
      const slope = ease((y - 0.324) / 0.109);
      q[2] -= cos(a) * space * (belly + 0.233);
      const overlap = ease((abs(q[0]) - b.shoulder + 0.045) / 0.06) * slope;
      q[0] += 0.0026 * overlap * Math.sign(q[0]);
      q[1] += 0.004 * overlap;
      q[1] -= 0.0093 * slope * gauss((abs(q[0]) - 0.165) / 0.062);
      const edge = gauss((y - cut.length - 0.021) / 0.013);
      q[0] += sin(a) * 0.009 * edge;
      q[2] -= cos(a) * 0.007 * edge;
      q[0] *= 0.768 + 0.232 * tuck;
      q[2] *= 0.747 + 0.253 * tuck;
      q[1] += (0.006 * cos(3 * a) + 0.004 * sin(a + p.seed)) * (1 - ease((y - 0.119) / 0.117));
    } else if (y < 0.136) {
      // Tuck into the waistband with clearance for the twist between
      // pelvis and chest. The trouser shell remains the outer layer.
      const t = ease((0.136 - y) / 0.038);
      q[0] *= 1 - t * (heavy ? 0.46 : 0.229);
      q[2] *= 1 - t * (heavy ? 0.61 : 0.341);
    }
    return q;
  });
  if (cut) {
    collar(f, p, b, at, near);
    outerwear(f, p, cut, at, near);
    harness(f, p, b, at, near);
  } else if (street) {
    civilians(f, p, street, at, near);
  } else if (!naked) {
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
      }
    }
    if (uniform) {
      for (const y of [0.172, 0.219])
        patch(f, canvas(0xb6ae8e), at, -PI, PI, y, y + 0.024, 0.005, near ? 48 : 13, near ? 5 : 2);
      for (const s of [-1, 1])
        patch(f, canvas(0xddd1a4), at, s * 0.51, s * 0.782, 0.229, 0.429, 0.007, 5, near ? 19 : 4);
    }
  }
  const attachments = f.g.pos.length / 3;
  if (p.infected) infectedVest(f, p, near, at);
  const layers: Layer[] | undefined =
    street && p.look.extra === 'badge'
      ? [[attachments, f.g.pos.length / 3, LAYER.belonging]]
      : undefined;
  const weight: Weights = (x, y, z) => {
    if (y < 0.229) return [B.pelvis, 1 - ease((y - 0.105) / 0.124), 0, 0, 0];
    if (y > 0.301 && abs(x) > b.shoulder * 0.58)
      return [
        x > 0 ? B.armR : B.armL,
        0.376 * ease((abs(x) - b.shoulder * 0.58) / 0.098) * ease((y - 0.301) / 0.086),
        -Math.sign(x) * b.shoulder,
        -SHOULDER,
        0,
      ];
    return null;
  };
  return [f.g, B.spine, weight, layers];
}

function neck(p: Person, b: Frame, near: boolean): Segment {
  const f = new Forge(),
    w = 0.051 * p.muscle;
  const skin = p.infected ? M.infected : M.skin;
  tailor(
    f,
    [
      [-0.064, w * 1.56, 0.049, 0, 0.017],
      [-0.039, w * 1.38, 0.049, 0, 0.016],
      [-0.013, w * 1.12, 0.044, 0, 0.012],
      [0.013, w * 0.969, 0.043, 0, 0.006],
      [0.032, w * 0.91, 0.046, 0, 0.005],
      [0.048, w * 0.913, 0.049, 0, 0.004],
      [0.063, w * 0.911, 0.052, 0, 0.003],
      [0.082, w * 0.897, 0.055, 0, 0.002],
      [0.107, w * 0.843, 0.053, 0, 0.001],
      [0.124, w * 0.67, 0.046, 0, -0.006],
      [0.14, w * 0.49, 0.034, 0, -0.009],
    ],
    near,
    31,
    (a, y, wave) => {
      const jaw = gauss((y - 0.055) / 0.042) * ease(1.19 + cos(a) * 1.04);
      const occiput = ease((y - 0.046) / 0.048) * ease(0.08 - cos(a));
      const collar = 1 - ease((y + 0.002) / 0.034);
      return [
        tint(
          p.skin,
          0.811 +
            0.034 * cos(4 * a + 0.29) +
            wave * 11 -
            0.158 * jaw -
            0.224 * occiput -
            0.18 * collar,
        ),
        skin,
      ];
    },
    (a, y) => {
      const tendon = abs(a) - (0.571 + 8.46 * y);
      const turn = gauss((y - 0.037) / 0.069);
      return (
        0.00413 * gauss(tendon * 4.62) * turn -
        0.0026 * gauss((tendon - 0.39) * 4.32) * turn +
        0.00252 * gauss(a * 3.81) * gauss((y - 0.03) / 0.012) +
        0.00172 * gauss((abs(a) - 2.38) * 3.6)
      );
    },
    106,
    (q, a, y) => {
      // Slope the nape into the occiput instead of capping it behind the
      // jaw. Draw the skin forward where it joins the underside of the chin.
      const back = ease(0.5 - cos(a));
      const front = ease(cos(a));
      q[1] += back * 0.013 * ease((y + 0.026) / 0.106);
      q[2] -= front * 0.013 * gauss((y - 0.049) / 0.022);
      return q;
    },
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
  const skull = groom(new Skull(p, near, true).make());
  const geo = skull.geo();
  const skin: Weights = (x, y, z, i, g) => {
    const range = skull.mobileLocks;
    if (range && i >= range[0] && i < range[1]) {
      const weight = ease((0.126 - y) / 0.137) * (0.49 + 0.46 * ease((0.091 - y) / 0.11));
      return weight > 0 ? [B.ends, weight, 0, 0, 0] : null;
    }
    const iris = skull.pupil.get(i);
    if (iris) return [B.gaze, 0, iris[0], iris[1], iris[2]];
    const lip = skull.mandible.get(i);
    if (lip !== undefined) return lip > 0 ? [B.jaw, lip, 0, 0, 0] : null;
    if (
      y > 0.03 &&
      y < 0.079 &&
      z < -0.037 &&
      skull.eyes.some((pair) => i >= pair[0] && i < pair[1])
    )
      return [B.lid, skull.crease.get(i) ?? 1, 0, 0, 0];
    if (y > 0.056 && y < 0.097 && z < -0.059) {
      // Move the entire ridge and surrounding tissue, easing out into
      // the forehead and temples. An inward furrow moves most at the nose.
      const ridge =
        (1 - ease((Math.abs(y - 0.073) - 0.007) / 0.014)) * ease((0.061 - Math.abs(x)) / 0.041);
      if (ridge > 0) return [B.brow, ridge, 0, 0, 0];
    }
    if (y < 0.022 && z < 0.012 && g.finish?.[i] !== M.hair && g.finish?.[i] !== M.lock) {
      const edge = p.infected ? -0.006 : -0.002 + skull.shape.rise * 0.00041;
      const w = (1 - ease((y - edge + 0.011) / 0.019)) * ease((0.007 - z) / 0.042);
      return w > 0 ? [B.jaw, w, 0, 0, 0] : null;
    }
    return null;
  };
  return [geo, B.head, skin, skull.layers];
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
  if (!p.infected) parts.push(backpack(p, near));
  else parts.push(...distinctive(p, b, near));
  return parts;
}
