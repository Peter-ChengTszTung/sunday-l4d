// Profession, sleepwear and damage cues on the infected. Large identifying
// features survive the distance switch. Small stitches, enamel chips, hair,
// lesions and metal fasteners are only generated for the closer mesh.
import {
  Forge,
  M,
  tint,
  mixPaint,
  tau,
  clamp,
  ease,
  samplePath,
  spow,
  add,
  sub,
  mad,
  mix,
  unit,
  cross,
  mul,
  type V,
  type Point,
  type Paint,
} from './forge';
import { B, type Segment, type Frame } from './skeleton';
import { sampler, type Person } from './profile';
import { Skull } from './portrait';
import { letter } from './lettering';
import {
  canvas,
  weave,
  steel,
  leather,
  rubber,
  gunmetal,
  brass,
  zipper,
  patch,
  tailor,
  pouch,
  seam,
  type Ellipse,
} from './garments';
const { sin, cos, abs, exp, PI, max, min } = Math;
const stain = (x: number) => exp(-x * x);
const sides = [-1, 1];
const headOn: V = [-1, 0, 0],
  up: V = [0, 1, 0];
const thread = canvas(0xb8a784),
  bruise: Paint = [0x6f3329, M.scar],
  tar = rubber(0x242321);

function abscess(f: Forge, q: V, r: number, green: boolean, near: boolean) {
  const col = green ? 0x666442 : 0x572824;
  f.loft(
    [col, M.infected],
    [
      [-0.75, 0.28],
      [-0.53, 0.91],
      [-0.1, 1.04],
      [0.39, 0.93],
      [0.64, 0.33],
    ].map(([h, w]) => [q[1] + h * r, r * w, r * w * 0.816, q[0], q[2]] as const),
    near ? 12 : 7,
    true,
    (p, a, i, j) => {
      p[0] += r * 0.076 * sin(a * 3 + j);
      p[1] += r * 0.083 * cos(5 * a + j);
      return p;
    },
  );
  if (near)
    f.oval(
      [green ? 0x777144 : 0x70342d, M.wet],
      add(q, [r * 0.119, r * 0.32, -r * 0.423]),
      [r * 0.421, r * 0.37, r * 0.497],
      8,
      4,
    );
}
/** Raised islands of tissue displace the base mesh across the shirt.
 * Shade and silhouette are driven by the same scalar field. */
export function infectionMap(a: number, y: number) {
  const scale = stain((y - 0.297) * 8.1);
  const ridge =
    sin(a * 8.21 + sin(y * 63) * 0.7) +
    0.569 * cos(a * 4.3 - 49 * y) +
    0.47 * sin(a * 7.2 + 28 * y);
  return scale * ease((ridge + 0.51) * 0.468) * ease((1.65 - abs(a)) * 2.73);
}
/** Torso accessories use the existing vest's exact map and skin weights. */
export function infectedVest(f: Forge, p: Person, near: boolean, at: Ellipse) {
  const z = p.look.zombie;
  const series = sampler(p.seed);
  const stripes = near ? 31 : 9;
  if (z === 'puffer' || z === 'brute') {
    const green = z === 'puffer';
    for (let i = 0; i < (green ? 12 : 5); i++) {
      const a = (i % 2 ? 1 : -1) * (0.19 + series() * 0.896);
      const h = 0.234 + series() * 0.177;
      const r = 0.008 + series() * (green ? 0.027 : 0.008);
      abscess(f, at(a, h, -r * 0.22), r, green, near);
      if (near) {
        for (let k = -1; k <= 1; k += 2)
          seam(
            f,
            green ? leather(0x545035) : bruise,
            (t) => at(a + k * (0.246 * t + 0.084 * sin(8 * t + i)), h - 0.122 * t, 0.003),
            16,
            0.00091 + series() * 0.00086,
          );
      }
    }
    for (const s of sides) {
      if (!green) {
        seam(
          f,
          leather(0x622f2b),
          (u) => at(s * (0.51 + 0.364 * sin(2.87 * u)), 0.122 + 0.323 * u, 0.008),
          stripes,
          0.022,
        );
        seam(
          f,
          leather(0x422f23),
          (u) => at(s * (PI - 0.24 - 0.914 * u), 0.097 + 0.339 * u, 0.005),
          stripes,
          0.019,
        );
        if (near) {
          const mid = at(s * 0.823, 0.287, 0.024);
          f.block(steel(0x877966), mid, [0.056, 0.047, 0.023], 0.006);
          f.block(leather(0x47291e), add(mid, [0, 0, -0.014]), [0.035, 0.062, 0.01], 0.002);
          for (let i = 0; i < 7; i++) {
            const h = 0.326 - i * 0.023;
            seam(
              f,
              [0x77332e, M.scar],
              (t) => at(s * (0.116 + 0.416 * t), h + 0.026 * sin(t * 2.1), 0.004),
              9,
              0.0027,
            );
          }
        }
      } else {
        seam(
          f,
          canvas(0x604224),
          (u) => at(s * (0.169 + 0.068 * sin(u * 21)), 0.122 + 0.264 * u, 0.004),
          stripes,
          0.005,
        );
      }
    }
    patch(
      f,
      leather(green ? 0x54442b : 0x341f19),
      at,
      -PI,
      PI,
      0.097,
      0.137,
      0.01,
      near ? 36 : 13,
      3,
    );
  }
  if (z === 'tinpot') {
    const steelBlue = steel(0x868373);
    for (const s of sides) {
      seam(
        f,
        leather(0x432d28),
        (u) => at(s * (0.419 + 0.49 * u), 0.098 + 0.349 * u, 0.011),
        stripes,
        0.019,
      );
      f.block(steelBlue, [0.121 * s, 0.29, -0.116], [0.054, 0.145, 0.044], 0.011);
    }
    // Dented colander with a kicked-out rim strapped over the ribs.
    const pos: V = [0, 0.288, -0.112];
    f.lathe(
      steelBlue,
      pos,
      2,
      [
        [-0.081, 0.045],
        [-0.078, 0.061],
        [-0.063, 0.091],
        [-0.027, 0.119],
        [-0.013, 0.121],
        [-0.012, 0.132],
        [0.003, 0.131],
        [0.008, 0.112],
      ],
      near ? 31 : 12,
    );
    if (near) {
      for (let i = 0; i < 28; i++) {
        const a = i * 2.398,
          r = 0.024 + (0.065 * i) / 27;
        f.oval(
          rubber(0x2c2926),
          [r * sin(a), 0.288 + r * cos(a), -0.194 + max(0, r - 0.046) * 0.41],
          [0.0043, 0.0043, 0.0029],
          7,
          4,
        );
      }
      seam(
        f,
        steel(0xa4a69d),
        (u) => [0.129 * sin(tau * u), 0.288 + 0.129 * cos(tau * u), -0.128],
        37,
        0.004,
      );
      for (const s of sides)
        seam(f, steelBlue, (u) => at(PI + s * 0.576, 0.083 + 0.329 * u, 0.012), 21, 0.021);
    }
  }
  if (z === 'snatcher' || z === 'leaper' || z === 'raincoat') {
    const trim = z === 'leaper' ? 0xd47732 : z === 'snatcher' ? 0x993c45 : 0xdcc28b;
    for (const s of sides) {
      seam(
        f,
        canvas(trim),
        (u) => at(s * (0.31 + 0.567 * u), 0.341 + 0.103 * u, 0.008),
        near ? 14 : 4,
        0.005,
      );
      if (z !== 'snatcher' && near) {
        seam(
          f,
          thread,
          (u) => at(s * (0.283 + 0.091 * cos(6 * u)), 0.429 - u * 0.177, 0.01),
          18,
          0.002,
        );
        f.oval(steel(0x987252), at(0.37 * s, 0.252, 0.01), [0.004, 0.011, 0.005], 7, 4);
      }
    }
    if (z === 'raincoat')
      patch(f, canvas(0xbcb895), at, -PI, PI, 0.206, 0.238, 0.008, near ? 47 : 13, 4);
  }
  if (z === 'walker') {
    switch (p.look.extra) {
      case 'badge': {
        const pos = at(-0.534, 0.284, 0.016);
        for (const s of sides)
          seam(
            f,
            canvas(0x416779),
            (t) => at(s * 0.808 * (1 - t) - t * 0.48, 0.432 - t * 0.119, 0.006),
            stripes,
            0.004,
          );
        f.block([0xc9c4af, M.plastic], pos, [0.061, 0.084, 0.006], 0.002);
        if (near) {
          f.block([0x27434a, M.paper], add(pos, [0, 0.032, -0.004]), [0.059, 0.012, 0.002]);
          f.block([0x766952, M.paper], add(pos, [0.012, 0.006, -0.004]), [0.024, 0.027, 0.002]);
          letter(f, canvas(0x363b3f), 'S-71', add(pos, [0, -0.024, -0.005]), headOn, up, 0.012);
          for (const s of sides)
            pouch(f, 0x737679, at, 0.321 * s, 0.94 * s, 0.112, 0.187, 0.018, true);
        }
        break;
      }
      case 'teddy':
      case 'phones': {
        for (const s of sides) {
          patch(
            f,
            canvas(p.look.extra === 'teddy' ? 0x3c4956 : 0x442e3a),
            at,
            s * 0.57,
            s * 0.841,
            0.076,
            0.438,
            0.01,
            near ? 7 : 3,
            near ? 32 : 7,
          );
          if (near) f.oval(brass, at(0.7 * s, 0.314, 0.013), [0.006, 0.006, 0.005], 7, 4);
        }
        break;
      }
      case 'bandage': {
        for (let i = 0; i < 4; i++) {
          const y = 0.206 + i * 0.037;
          patch(
            f,
            weave(i % 2 ? 0x998d78 : 0xbeb19b),
            at,
            -PI,
            PI,
            y,
            y + 0.038,
            0.011 + i * 0.00087,
            near ? 37 : 12,
            near ? 5 : 2,
          );
        }
        if (near)
          for (let i = 0; i < 5; i++)
            seam(f, bruise, (u) => at(0.097 * i + 0.116 * u, 0.335 - u * 0.128, 0.018), 13, 0.004);
        break;
      }
      default:
        if (near) pouch(f, 0x5c5449, at, 0.274, 1.04, 0.224, 0.321, 0.013, true);
    }
  }
}

/** Gathered hood from the cut face opening, over the crown and down
 * behind the occiput. The rolled opening must clear the blinking lids. */
function hood(f: Forge, p: Person, near: boolean) {
  const rain = p.look.zombie === 'raincoat',
    animal = p.look.zombie === 'piggyback';
  const c = rain ? 0xc09126 : animal ? 0x995774 : 0x222c3f,
    trim = animal ? 0xcd9e98 : rain ? 0xab7729 : 0xd37935;
  const pts = [
    [0.068, 0.098, -0.074, 0.038],
    [0.073, 0.111, -0.092, 0.041],
    [0.084, 0.118, -0.094, 0.042],
    [0.096, 0.129, -0.069, 0.045],
    [0.107, 0.136, -0.031, 0.046],
    [0.113, 0.139, 0.008, 0.041],
    [0.108, 0.13, 0.052, 0.039],
    [0.096, 0.118, 0.084, 0.043],
    [0.073, 0.088, 0.113, 0.051],
    [0.043, 0.049, 0.126, 0.061],
    [0.009, 0.012, 0.133, 0.064],
  ];
  const shape = (a: number, j: number, s = 0): V => {
    const [rx, ry, z, y] = pts[j],
      c = cos(a);
    const d = (near ? 0.004 : 0) * cos(8 * a + j * 0.9) + s;
    const visor = rain ? 0.059 : 0.018;
    return [
      spow(sin(a), 0.944) * (rx + d),
      y + c * (ry + d),
      z + d + (0.038 * min(c, 0) * -1 - visor * max(0, c) ** 2) * stain((j - 2) * 0.54),
    ];
  };
  const n = near ? 37 : 15;
  f.surface(
    (u, v, i, j) => [
      tint(
        j === 0 ? 0x352d28 : j < 3 ? trim : c,
        1 + 0.139 * sin(u * 61 + 9 * v) - 0.076 * cos(u * 17 - v * 9),
      ),
      rain ? M.hide : M.canvas,
    ],
    n,
    pts.length - 1,
    (u, v, i, j) => shape(tau * u, j),
    { reverse: true, loop: true },
  );
  f.oval(canvas(c), [0, 0.064, 0.129], [0.018, 0.019, 0.008], 7, 4);
  if (near) {
    seam(f, canvas(trim), (t) => shape(tau * t, 2, 0.002), 37, 0.003);
    for (const s of sides) {
      seam(
        f,
        canvas(tint(c, 0.68)),
        (t) => shape(s * 0.681, Math.round(3 + 6 * t), 0.003),
        6,
        0.002,
      );
      f.oval(brass, shape(s * 2.39, 2, -0.002), [0.005, 0.005, 0.006], 9, 6);
    }
  }
  if (animal) {
    for (const s of sides) {
      f.tube(
        canvas(c),
        [
          [0.062 * s, 0.132, 0.004],
          [0.086 * s, 0.174, 0.009],
          [0.101 * s, 0.223, 0.014],
          [0.106 * s, 0.237, 0.016],
        ],
        [0.042, 0.037, 0.018, 0.002],
        near ? 12 : 7,
      );
      f.oval(
        canvas(0x96584b),
        [0.086 * s, 0.176, -0.015],
        [0.021, 0.038, 0.011],
        near ? 12 : 6,
        near ? 6 : 4,
      );
      if (near)
        f.oval([0x2d1913, M.glass], [0.048 * s, 0.15, -0.063], [0.008, 0.011, 0.007], 11, 6);
    }
  }
}
export function helmet(f: Forge, near: boolean, c: number, industrial = true) {
  const paint: Paint = [c, M.plastic];
  const n = near ? 33 : 14;
  const at = tailor(
    f,
    [
      [0.059, 0.096, 0.111, 0, 0.001],
      [0.069, 0.102, 0.113],
      [0.081, 0.101, 0.111],
      [0.111, 0.098, 0.106],
      [0.144, 0.087, 0.094],
      [0.165, 0.067, 0.079],
      [0.176, 0.046, 0.051],
      [0.18, 0.021, 0.026],
    ],
    near,
    n,
    () => paint,
  );
  f.loft(
    paint,
    [
      [0.061, 0.111, 0.138, 0, -0.013, 0.824],
      [0.067, 0.114, 0.142, 0, -0.016, 0.82],
      [0.073, 0.101, 0.12, 0, -0.003],
    ],
    n,
    true,
    (q, a) => {
      q[1] -= 0.018 * max(0, -cos(a)) ** 3;
      return q;
    },
  );
  patch(f, [0xe0d9aa, M.tape], at, -PI, PI, 0.084, 0.1, 0.003, n, 3);
  if (near) {
    for (const s of sides) {
      seam(
        f,
        [tint(c, 0.91), M.plastic],
        (t) => [s * 0.027, 0.077 + 0.104 * sin(PI * t), 0.106 * cos(PI * t)],
        22,
        0.007,
      );
      if (industrial) {
        f.block(rubber(0x4c473a), [0.098 * s, 0.061, 0.002], [0.017, 0.031, 0.062], 0.003);
        seam(
          f,
          canvas(0x564b38),
          (u) => [s * (0.087 - 0.044 * u * u), 0.056 - 0.099 * u, -0.014 - 0.029 * u],
          13,
          0.004,
        );
      }
    }
    f.block([0x30413b, M.plastic], [0, 0.122, -0.102], [0.055, 0.026, 0.007], 0.003);
    letter(f, canvas(0xe0e1c6), 'MT', [0, 0.122, -0.106], headOn, up, 0.017);
  }
}
/** Wind-up clock mounted in the gripping hand rather than in the chest. */
function alarm(f: Forge, near: boolean) {
  const casePaint = steel(0xae773b),
    center: V = [-0.012, -0.096, -0.076];
  const n = near ? 36 : 14;
  f.lathe(
    casePaint,
    center,
    2,
    [
      [-0.031, 0.054],
      [-0.028, 0.066],
      [-0.024, 0.069],
      [0.021, 0.068],
      [0.029, 0.062],
      [0.032, 0.046],
    ],
    n,
  );
  f.lathe(
    [0xd9c49a, M.paper],
    center,
    2,
    [
      [-0.033, 0.057],
      [-0.027, 0.057],
    ],
    n,
  );
  const face = (a: number, r: number, d = -0.034): V => add(center, [r * sin(a), r * cos(a), d]);
  for (let i = 0; i < 12; i++) {
    const a = (i * PI) / 6;
    f.tube(tar, [face(a, 0.044), face(a, 0.052)], i % 3 ? 0.0017 : 0.003, 4);
  }
  for (const a of [-1.19, 1.476])
    f.tube(
      gunmetal,
      [face(a + PI, 0.008, -0.037), face(a, a > 0 ? 0.043 : 0.029, -0.037)],
      [0.003, 0.0019],
      6,
    );
  f.oval([0xb73324, M.lit], face(0, 0, -0.039), [0.005, 0.005, 0.004], 9, 5);
  for (const s of sides) {
    f.tube(brass, [face(2.685 * s, 0.053, 0), face(2.685 * s, 0.086, 0)], 0.006, 6);
    const a = s * 0.49;
    f.tube(gunmetal, [face(a, 0.054, 0), face(a, 0.089, 0)], 0.005, 6);
    f.oval(casePaint, face(a, 0.086, 0), [0.032, 0.021, 0.025], near ? 14 : 7, near ? 8 : 5);
  }
  seam(f, brass, (u) => face(0.408 * (u - 0.5), 0.104, 0.007), 9, 0.004);
}

// Wind the cloth on the same head cross-sections as its wearer.
// All distances up to the return from gauze() are in the portrait's mm.
function capBand(f: Forge, p: Person, near: boolean, c: number, y: number) {
  const head = new Skull(p, near);
  const hair = p.look.style === 'bald' ? 0 : 7;
  const binding = p.look.extra === 'bandage';
  const gauze = (u: number, v: number, layer: number, raised = 0): V => {
    const a = tau * u;
    const tilt =
      layer === 0
        ? 4.6 * sin(a - 0.42)
        : layer === 1
          ? 15.3 * sin(a - 0.94)
          : -13.51 * cos(a + 0.87);
    const h = 47 + 1000 * y + tilt + (v - 0.5) * (layer === 0 ? 31.1 : 26.4) - layer * 9.31;
    const fold = (1 + 0.28 * cos(3 * a)) * sin(v * 18 + 5 * sin(a * 3.61 + v));
    const d =
      3.3 +
      hair +
      3.14 * layer +
      0.71 * fold +
      raised +
      (binding ? 2.77 * stain((sin(a) - 0.46) / 0.53) * max(0, cos(a)) : 0);
    const [x, b, z] = head.around(a, h, d);
    return [0.001 * x, 0.001 * (b - 47), 0.001 * (z - 11)];
  };
  const n = near ? 62 : 24;
  for (let j = 0; j < (binding ? 3 : 1); j++) {
    const paint = (u: number, v: number) => {
      const a = tau * u;
      const soak =
        stain((sin(a) - 0.49 + 0.061 * sin(14 * v)) / 0.27) *
        max(0, cos(a)) *
        (0.71 + 0.29 * sin(v * 11.51 - 3 * a));
      const d =
        0.86 +
        0.11 * sin(27 * v + 4 * cos(a * 2.4)) -
        0.079 * sin(a * 13.4 + v * 11.3) -
        0.15 * stain((v - 0.12) / 0.094);
      return weave(
        tint(binding ? mixPaint(c, 0x67251d, clamp(soak * (j === 0 ? 0.56 : 1.61))) : c, d),
      );
    };
    f.surface(paint, n, near ? 11 : 3, (u, v) => gauze(u, v, j), { loop: true, reverse: true });
    if (!near) continue;
    for (const edge of [0, 1])
      f.tube(
        (u, v) => paint(v, edge),
        Array.from({ length: n + 1 }, (_, i) => gauze(i / n, edge, j, -0.23)),
        0.00122,
        4,
        false,
      );
  }
  if (binding && near) {
    for (let i = 0; i < 8; i++) {
      const top = gauze(0.207 + i * 0.0041, 0, 2, -1.4);
      seam(
        f,
        weave(tint(c, 0.62 + i * 0.037)),
        (u) =>
          add(top, [
            0.011 * u + 0.003 * sin(PI * u),
            -(0.031 + 0.019 * sin(i * 1.34)) * u,
            0.0021 * sin(PI * u) + 0.013 * u,
          ]),
        7,
        0.00085,
      );
    }
  }
}
function walker(f: Forge, parts: Segment[], p: Person, near: boolean) {
  const w = p.look.extra;
  switch (w) {
    case 'bandage': {
      capBand(f, p, near, 0xbca990, 0.103);
      break;
    }
    case 'teddy': {
      const h = new Forge(),
        c = canvas(0x916a48),
        faded = weave(0xd2b484);
      const n = near ? 13 : 7,
        m = near ? 9 : 4;
      h.oval(c, [0.018, -0.143, 0.021], [0.069, 0.084, 0.049], n, m);
      h.oval(faded, [0.018, -0.143, -0.003], [0.044, 0.053, 0.031], n, m);
      h.oval(c, [0.014, -0.072, -0.002], [0.064, 0.062, 0.056], n, m);
      for (const s of sides) {
        h.oval(c, [s * 0.056 + 0.012, -0.036, -0.006], [0.027, 0.026, 0.015], n, m);
        h.oval(tar, [s * 0.021 + 0.014, -0.067, -0.056], [0.006, 0.006, 0.004], 8, 4);
        h.oval(c, [s * 0.054 + 0.018, -0.209, -0.007], [0.028, 0.037, 0.052], n, m);
        h.tube(
          c,
          [
            [0.045 * s + 0.016, -0.122, 0.029],
            [0.08 * s + 0.023, -0.138, 0.005],
            [0.096 * s + 0.024, -0.162, -0.013],
          ],
          [0.023, 0.025, 0.011],
          n,
        );
      }
      h.oval(faded, [0.014, -0.091, -0.048], [0.031, 0.025, 0.019], n, m);
      h.oval(leather(0x341f15), [0.014, -0.081, -0.067], [0.011, 0.008, 0.005], 8, 4);
      parts.push([h.g, B.handL]);
      break;
    }
    case 'bow': {
      // Two hollow satin loops gathered into a seam at the pin. The
      // returned tails settle on the crown and fold down behind the ear.
      const dye = (u: number, v: number) =>
        canvas(
          tint(
            0x792025,
            0.781 + 0.21 * sin(11 * v + 0.6) + 0.14 * cos(17 * u) + 0.27 * stain((v - 0.93) * 31),
          ),
        );
      const knot: V = [0.053, 0.148, 0.031];
      const onCap = (x: number, y: number, z: number): V =>
        add(knot, [0.55 * x + 0.72 * y, -0.74 * x + 0.48 * y, z + 0.27 * x + 0.41 * y]);
      for (const s of sides) {
        const loop = (u: number, v: number, d = 0): V => {
          const angle = tau * u;
          const r = 0.5 - 0.5 * cos(angle);
          const w = (v - 0.5) * (0.018 + 0.025 * r);
          const x = s * (0.005 + 0.043 * r + 0.003 * sin(PI * v));
          const y = 0.002 + 0.016 * r + 0.013 * sin(angle) + 0.0021 * sin(21 * v + 3 * u) + d;
          return onCap(x, y, w + 0.0023 * sin(PI * u));
        };
        f.surface(dye, near ? 24 : 10, near ? 9 : 4, (u, v) => loop(u, v), {
          loop: true,
          reverse: s < 0,
        });
        if (near) {
          f.surface(dye, 21, 7, (u, v) => loop(u, v, 0.00047 * cos(tau * u)), {
            loop: true,
            reverse: s > 0,
          });
          for (const edge of [0, 1]) seam(f, weave(0x962b26), (u) => loop(u, edge), 26, 0.00078);
          f.surface(
            dye,
            12,
            6,
            (u, v) => {
              const t = u * (0.89 + 0.11 * abs(2 * v - 1)),
                r = sin(t * PI);
              return add(knot, [
                0.024 * r + 0.018 * t + s * 0.009 * t,
                -0.126 * t + 0.011 * s * r + 0.004 * sin(7 * v + 11 * t),
                0.022 * (v - 0.5) + s * 0.022 * t + 0.016 * r + 0.011 * t,
              ]);
            },
            { reverse: true },
          );
        }
      }
      f.oval(canvas(0x731f22), knot, [0.017, 0.014, 0.013], near ? 13 : 8, near ? 8 : 4);
      break;
    }
    case 'phones':
      seam(
        f,
        tar,
        (u) => [0.092 * cos(PI * u), 0.047 + 0.133 * sin(PI * u), 0.021 - 0.009 * cos(4 * u)],
        near ? 23 : 11,
        0.011,
      );
      for (const s of sides) {
        f.oval(
          rubber(0x312d33),
          [0.086 * s, 0.044, 0.009],
          [0.018, 0.048, 0.036],
          near ? 17 : 8,
          near ? 8 : 5,
        );
        f.lathe(
          [0x404144, M.plastic],
          [0.099 * s, 0.046, 0.008],
          0,
          [
            [-0.014, 0.029],
            [-0.011, 0.033],
            [0.011, 0.033],
            [0.014, 0.029],
          ],
          near ? 22 : 9,
        );
        f.lathe(
          [0xbf7947, M.trim],
          [0.111 * s, 0.046, 0.008],
          0,
          [
            [-0.005, 0.024],
            [0.005, 0.024],
          ],
          near ? 17 : 8,
        );
      }
      if (near)
        seam(
          f,
          rubber(0x292723),
          (u) => [0.101 + 0.022 * sin(u * 6), 0.026 - 0.216 * u, 0.008 - 0.037 * sin(u * 4.7)],
          19,
          0.0016,
        );
      break;
    case 'specs':
      for (const s of sides) {
        const lens = (a: number): V => [
          s * (0.034 + 0.026 * spow(sin(a), 0.694)),
          0.056 + 0.019 * spow(cos(a), 0.711) + s * 0.005,
          -0.108 + 0.009 * sin(a),
        ];
        seam(f, tar, (t) => lens(t * tau), near ? 26 : 13, 0.00204);
        f.tube(
          tar,
          [
            lens(PI * 0.5),
            [0.071 * s, 0.061, -0.071],
            [0.079 * s, 0.062, 0.021],
            [0.073 * s, 0.041, 0.036],
          ],
          0.0028,
          6,
        );
        if (s > 0 && near) {
          f.tube(steel(0xc3bca9), [lens(PI), [0.04, 0.056, -0.107], lens(0.952)], 0.0009, 4);
        }
      }
      f.tube(
        tar,
        [
          [-0.008, 0.053, -0.117],
          [-0.003, 0.057, -0.121],
          [0, 0.059, -0.121],
          [0.003, 0.06, -0.121],
          [0.008, 0.062, -0.117],
        ],
        0.0024,
        6,
      );
      break;
  }
}
function putHead(f: Forge, parts: Segment[], p: Person, near: boolean) {
  const z = p.look.zombie;
  const n = near ? 23 : 10;
  switch (z) {
    case 'walker':
      walker(f, parts, p, near);
      break;
    case 'tinpot': {
      f.lathe(
        steel(0x83837b),
        [0, 0, 0.009],
        1,
        [
          [0.068, 0.099],
          [0.071, 0.105],
          [0.078, 0.105],
          [0.084, 0.096],
          [0.181, 0.093],
          [0.192, 0.083],
          [0.194, 0.033],
        ],
        n,
      );
      f.lathe(
        gunmetal,
        [0, 0, 0.009],
        1,
        [
          [0.19, 0.024],
          [0.211, 0.016],
          [0.216, 0.032],
          [0.225, 0.029],
        ],
        n,
      );
      for (const s of sides) {
        f.tube(
          tar,
          [
            [s * 0.087, 0.12, -0.026],
            [s * 0.135, 0.128, -0.032],
            [s * 0.143, 0.128, 0.012],
            [s * 0.139, 0.126, 0.048],
            [s * 0.089, 0.121, 0.036],
          ],
          0.011,
          near ? 9 : 5,
        );
        if (near) {
          for (let i = 0; i < 6; i++)
            f.oval(
              [0x72472e, M.rust],
              [
                s * (0.09 - 0.003 * cos(i)),
                0.107 + 0.049 * sin(i * 3.24),
                0.006 + 0.035 * sin(i * 3.59),
              ],
              [0.007, 0.006, 0.0045],
              7,
              4,
            );
        }
      }
      break;
    }
    case 'hardhat':
      helmet(f, near, 0xc99721);
      break;
    case 'leaper':
    case 'piggyback':
    case 'raincoat':
      hood(f, p, near);
      break;
    case 'charger': {
      capBand(f, p, near, 0x442627, 0.105);
      const pad = (u: number, v: number, off = 0): V => {
        const t = 2 * u - 1;
        const h = 1.44 + 26 * stain((abs(t) - 0.42) / 0.511) + 10 * stain((abs(t) - 0.71) / 0.316);
        const arch = 12 * stain(t / 0.178) + 5.3 * t;
        const z = -0.106 + 0.069 * t * t - 0.004 * sin(v * PI) * stain((abs(t) - 0.41) / 0.463);
        return [
          0.081 * t,
          0.107 + 0.001 * (h * (2 * v - 1) + arch),
          z + off - 0.00116 * sin(v * 9 + t * 9) - 0.0041 * sin(v * PI),
        ];
      };
      const edging = leather(0x382c26);
      f.surface(
        (u, v) =>
          weave(tint(0x503733, 0.69 + 0.18 * sin(21 * u + 3 * v) + 0.097 * cos(34 * u - 7 * v))),
        near ? 32 : 14,
        near ? 13 : 5,
        (u, v) => pad(u, v),
        { reverse: true },
      );
      f.surface(
        () => leather(0x2a1f1d),
        near ? 27 : 14,
        near ? 9 : 5,
        (u, v) => pad(u, v, 0.0031),
      );
      for (const edge of [0, 1]) {
        seam(f, edging, (t) => pad(t, edge), near ? 32 : 14, 0.0036);
        if (near) seam(f, weave(0xaf8662), (t) => pad(t, 0.09 + edge * 0.82, -0.0019), 39, 0.00093);
      }
      if (near) {
        for (const s of sides) {
          const start = 0.5 + s * 0.226;
          for (let j = 0; j < 7; j++)
            seam(
              f,
              weave(0x8a6e53),
              (t) => pad(start + 0.022 * (j - 3) + 0.011 * t, 0.5 + 0.053 * sin(t * PI), -0.0011),
              4,
              0.00084,
            );
        }
      }
      break;
    }
    case 'alarm': {
      // A single cloth surface turns over the crown and falls down to
      // the bobble. Independently shape the inside and outside of the fold.
      const head = new Skull(p, near);
      const m = near ? 4 : 2;
      const center = samplePath(
        [
          [0, 0.097, -0.002],
          [0, 0.118, -0.002],
          [0, 0.145, 0.002],
          [0.005, 0.169, 0.004],
          [0.019, 0.193, 0.007],
          [0.048, 0.205, 0.013],
          [0.082, 0.204, 0.019],
          [0.115, 0.185, 0.027],
          [0.139, 0.152, 0.032],
          [0.147, 0.118, 0.039],
          [0.146, 0.076, 0.042],
        ],
        m,
      );
      const rings = samplePath(
        [
          [0.079, 0.096, 0],
          [0.081, 0.097, 0.043],
          [0.081, 0.093, 0.139],
          [0.074, 0.084, 0.279],
          [0.064, 0.071, 0.697],
          [0.048, 0.059, 1.29],
          [0.034, 0.041, 1.81],
          [0.028, 0.032, 2.26],
          [0.022, 0.023, 2.739],
          [0.016, 0.017, 3.037],
          [0.009, 0.01, 3.16],
        ],
        m,
      );
      const cap = (u: number, v: number, i: number, j: number): V => {
        const a = tau * u;
        const [x, y, z] = center[j],
          [rx, rz, turn] = rings[j];
        const fold =
          (0.78 + 0.22 * cos(a * 13 + v * 7)) * 0.0043 * (1 - v) + 0.0011 * cos(9 * a + v * 13);
        const contracted = 1 - 0.72 * ease((sin(a) - 0.42) / 0.58) * stain((v - 0.415) / 0.171);
        const lateral = sin(a) * (rx + fold) * contracted;
        const top: V = [x + cos(turn) * lateral, y - sin(turn) * lateral, z - (rz + fold) * cos(a)];
        if (v > 0.26) return top;
        const [xx, yy, zz] = head.around(a, 139 + 244 * v + 1.81 * sin(a), 4.22 + v * 32);
        return mix([0.001 * xx, 0.001 * (yy - 47), 0.001 * (zz - 11)], top, ease(v * 5));
      };
      const night = (u: number, v: number) =>
        weave(mixPaint(0x27456b, 0x878e90, ease((sin(tau * (u * 9 + 0.17 * v)) - 0.37) * 6)));
      f.surface(night, near ? 79 : 31, rings.length - 1, cap, { loop: true, reverse: true });
      capBand(f, p, near, 0x9ba5a6, 0.097);
      f.oval(thread, [0.146, 0.064, 0.042], [0.021, 0.026, 0.022], n, near ? 9 : 5);
      const g = new Forge();
      alarm(g, near);
      parts.push([g.g, B.handR]);
      break;
    }
    case 'drooler': {
      for (let i = -2; i <= 2; i++) {
        const x = i * 0.039,
          y = 0.163 - 0.0026 * i * i,
          z = -0.019 + 0.009 * i;
        f.lathe(
          [i % 2 ? 0x8f9e43 : 0x728053, M.plastic],
          [x, y, z],
          2,
          [
            [-0.046, 0.02],
            [-0.041, 0.021],
            [-0.036, 0.014],
            [0.037, 0.015],
            [0.043, 0.021],
            [0.046, 0.02],
          ],
          near ? 15 : 8,
        );
        f.lathe(
          [p.hair, M.hair],
          [x, y, z],
          2,
          [
            [-0.033, 0.02],
            [-0.022, 0.023],
            [0.03, 0.019],
          ],
          12,
        );
        if (near) f.oval(tar, [x, y, z - 0.046], [0.011, 0.011, 0.003], 8, 4);
      }
      for (let i = -2; i <= 2; i++) {
        const h = -0.062 - 0.039 * cos(i * 3.42);
        const pos: V = [0.012 * i, h, -0.097 + 0.009 * sin(i * 4)];
        f.tube(
          [0x72882d, M.wet],
          [[0.009 * i, 0.011, -0.095], [0.011 * i, -0.021, -0.103], pos],
          [0.007, 0.005, 0.0015],
          near ? 7 : 4,
        );
        f.oval([0x87974c, M.lit], pos, [0.0029, 0.006, 0.0029], 7, 4);
      }
      break;
    }
    case 'puffer':
    case 'brute': {
      for (let i = 0; i < (near ? 13 : 4); i++) {
        const a = 0.822 + i * 2.43,
          y = 0.046 + sin(4 * a) * 0.056;
        abscess(
          f,
          [0.069 * sin(a), y, 0.069 * cos(a)],
          0.006 + 0.01 * abs(sin(a * 4)),
          z === 'puffer',
          near,
        );
      }
      if (z === 'puffer')
        f.oval(
          [0x747045, M.infected],
          [0.007, -0.049, -0.021],
          [0.077, 0.054, 0.067],
          n,
          near ? 11 : 5,
        );
      break;
    }
    case 'weeper':
      for (const s of sides) {
        const count = near ? 23 : 5;
        for (let j = 0; j < count; j++) {
          const d = j / count,
            l = 0.207 + 0.192 * abs(cos(11.8 * d + 2 * s));
          const line = samplePath(
            [
              [0.051 * s, 0.103, 0.02],
              [0.083 * s, 0.042, 0.07 - 0.123 * d],
              [s * (0.077 + 0.042 * d), -0.052, 0.084 - 0.199 * d],
              [s * (0.097 + 0.053 * d), -0.135, 0.096 - 0.232 * d],
              [s * (0.069 + 0.064 * d + 0.028 * sin(26 * d)), 0.05 - l, 0.101 - 0.219 * d],
            ],
            near ? 11 : 5,
          );
          f.tube(
            [tint(0xb5ad9f, 0.824 + 0.149 * sin(j * 71)), M.hair],
            line,
            line.map(
              (q, i) =>
                (near ? 0.011 : 0.024) * (0.1 + 0.89 * Math.sqrt(1 - i / (line.length - 1))),
            ),
            near ? 5 : 4,
          );
        }
        if (near) {
          seam(
            f,
            bruise,
            (t) => [s * (0.028 + 0.011 * sin(t * 4)), 0.049 - 0.032 * t, -0.082 + 0.004 * t],
            7,
            0.0023,
          );
        }
      }
      break;
    case 'toothfairy':
      capBand(f, p, near, 0x9f8053, 0.119);
      for (let i = -2; i <= 2; i++) {
        const x = 0.0315 * i;
        f.tube(
          brass,
          [
            [x, 0.108, -0.076 + 0.007 * i * i],
            [x, 0.137, -0.078 + 0.007 * i * i],
            [x, 0.192 - 0.014 * abs(i), -0.079 + 0.007 * i * i],
          ],
          [0.013, 0.016, 0.002],
          near ? 9 : 5,
        );
        f.oval([0x698485, M.lit], [x, 0.146, -0.089 + 0.007 * i * i], [0.004, 0.009, 0.004], 7, 4);
      }
      break;
  }
}

// A hem follows the pelvis at the waistband and each leg at the side.
// Blending smoothly across the middle keeps the skirt in one piece.
function hem(p: Person, b: Frame, near: boolean): Segment {
  const z = p.look.zombie;
  const fairy = z === 'toothfairy',
    slick = z === 'raincoat',
    long = z === 'weeper';
  const h = long ? -0.476 : z === 'drooler' ? -0.327 : fairy ? -0.15 : slick ? -0.189 : -0.239;
  const w = fairy ? 0.257 : long ? 0.242 : 0.23;
  const c = long ? 0xc7c7bf : fairy ? 0xa57a7b : slick ? 0xb08a24 : p.shirt;
  const f = new Forge(),
    frequ = near ? 47 : 14;
  const at = tailor(
    f,
    [
      [h, w, slick ? 0.19 : 0.212],
      [h * 0.9, w * 0.979, 0.19],
      [-0.092, 0.203, 0.173],
      [0.008, 0.183, 0.141],
      [0.062, 0.157, 0.121],
      [0.121, 0.151, 0.117],
      [0.139, 0.127, 0.104],
    ],
    near,
    frequ,
    (a, y, d) => {
      const worn = stain((a - 0.347 + sin(11 * y) * 0.217) * 1.26) * stain((y + 0.116) * 7);
      return [
        tint(mixPaint(c, 0x592620, 0.53 * worn), 0.913 + d * 12 + 0.047 * sin(26 * a + 11 * y)),
        slick ? M.hide : M.weave,
      ];
    },
    (a, y) =>
      0.003 * cos(a * 7 - 21 * y) + (0.003 - 0.028 * y) * sin((fairy ? 26 : 14) * a + 2 * y),
    71,
    (q, a, y) => {
      const edge = ease((-0.06 - y) / (-0.06 - h));
      q[1] +=
        edge * (0.016 * sin(4 * a) + 0.009 * cos(12 * a)) +
        (long || fairy ? 0.024 * sin(a * 9) * edge : 0);
      q[2] -= 0.023 * edge;
      return q;
    },
  );
  patch(
    f,
    slick ? canvas(0xb5ae92) : weave(tint(c, 0.71)),
    at,
    -PI,
    PI,
    h + 0.013,
    h + 0.034,
    0.006,
    frequ,
    near ? 4 : 1,
  );
  patch(f, canvas(tint(c, 0.72)), at, -PI, PI, 0.068, 0.1, 0.005, frequ, 3);
  if (near) {
    seam(f, thread, (u) => at(u * tau, h + 0.022, 0.008), 54, 0.002);
    for (let i = 0; i < 8; i++)
      seam(
        f,
        weave(tint(c, 0.67)),
        (t) => at((i * PI) / 4 + 0.08 * sin(7 * t), h + t * (-h + 0.07), 0.0028),
        24,
        0.0018,
      );
    if (fairy) {
      for (let i = 0; i < 35; i++) {
        const a = (tau * i) / 35;
        const edge = at(a, h, 0.022);
        f.tube(
          weave(tint(0xd7a9ab, 0.82 + 0.16 * sin(i * 4))),
          [
            at(a, 0.022, 0.008),
            at(a, -0.091, 0.031),
            edge,
            mad(edge, [sin(a), -0.6, -cos(a)], 0.024),
          ],
          [0.012, 0.024, 0.019, 0.004],
          7,
        );
      }
    }
  }
  return [
    f.g,
    B.pelvis,
    (x, y) => [
      x > 0 ? B.legR : B.legL,
      ease((0.116 - y) * 5.33) * ease(abs(x) * 21) * 0.973,
      -Math.sign(x) * b.hip,
      0,
      0,
    ],
  ];
}
function fairyKit(f: Forge, near: boolean) {
  for (const s of sides) {
    // Tarnished wire wings, with separate vanes hanging from each side.
    for (const j of [0, 1]) {
      const at = (u: number, v: number): V => {
        const t = u * PI;
        return [
          s * (0.042 + 0.354 * u + 0.015 * sin(t) + 0.035 * sin(t * 1.5) * v),
          0.308 + u * (j ? -0.22 : 0.277) + 0.167 * spow(sin(t), 0.7) * (v - 0.44),
          0.091 + 0.164 * u + 0.036 * sin(t + v * 4),
        ];
      };
      f.surface(
        (u, v) => weave(tint(j ? 0xa88c84 : 0xb6b8a4, 0.8 + 0.16 * sin(u * 18 + v * 3))),
        near ? 18 : 7,
        near ? 6 : 2,
        (u, v) => at(0.016 + 0.967 * u, v),
        { reverse: s < 0 },
      );
      f.surface(
        [0x8d8277, M.cloth],
        near ? 18 : 7,
        near ? 6 : 2,
        (u, v) => add(at(0.016 + 0.967 * u, v), [0, 0, 0.004]),
        { reverse: s > 0 },
      );
      for (const k of [0, 1]) seam(f, brass, (t) => at(t, k), near ? 19 : 7, 0.004);
      if (near)
        for (let i = 1; i < 5; i++) seam(f, thread, (t) => at(0.149 * i + 0.167 * t, t), 8, 0.002);
    }
  }
  f.tube(
    leather(0x54402a),
    [
      [0.079, 0.251, 0.094],
      [0.159, 0.148, 0.118],
      [0.209, 0.086, 0.093],
      [0.231, -0.022, 0.052],
    ],
    0.012,
    8,
  );
  const q: V = [0.218, -0.012, 0.062];
  f.loft(
    leather(0x997439),
    [
      [-0.066, 0.047, 0.038, 0.215, 0.05],
      [-0.039, 0.076, 0.064, 0.216, 0.061],
      [0.014, 0.079, 0.069, 0.214, 0.061],
      [0.043, 0.06, 0.052, 0.216, 0.061],
      [0.061, 0.039, 0.037, 0.217, 0.06],
      [0.083, 0.06, 0.057, 0.218, 0.064],
    ],
    near ? 19 : 9,
  );
  f.oval(
    [0x967538, M.lit],
    add(q, [0.018, 0.012, -0.061]),
    [0.026, 0.026, 0.012],
    near ? 14 : 7,
    near ? 8 : 4,
  );
  if (near)
    for (let i = 0; i < 8; i++) {
      const p: V = [0.218 + 0.023 * sin(i * 2.32), 0.081, 0.064 + 0.034 * cos(i * 2.8)];
      f.tube(
        [0xdfcd9d, M.tooth],
        [p, add(p, [0.003, 0.017, 0.003]), add(p, [0.007, 0.03, 0.008])],
        [0.006, 0.009, 0.004],
        7,
      );
    }
}

function poolRing(f: Forge, near: boolean) {
  // A stitched inflatable ring with an air valve and canvas repair.
  const circle = (a: number, b: number, d = 0): V => {
    const r = 0.255 + (0.099 + d) * cos(b);
    return [sin(a) * r, 0.058 + (0.088 + d) * sin(b) + 0.047 * cos(a), cos(a) * r * 0.89];
  };
  f.surface(
    (u, v, i, j) => [
      tint(cos(5 * tau * u) > 0.35 ? 0xd4b78a : 0xb14325, 0.9 + 0.064 * sin(v * 21 + 4 * u)),
      M.plastic,
    ],
    near ? 62 : 24,
    near ? 21 : 8,
    (u, v) => circle(tau * u, tau * v),
    { loop: true, loopV: true },
  );
  if (near) {
    seam(f, rubber(0x873621), (t) => circle(tau * t, 0, 0.003), 59, 0.0031);
    f.surface(canvas(0x796353), 9, 7, (u, v) => circle(2.57 + 0.248 * u, 0.65 + 0.791 * v, 0.005));
    f.lathe(
      rubber(0x55422e),
      circle(2.733, 1.28),
      1,
      [
        [0, 0.012],
        [0.016, 0.011],
        [0.026, 0.014],
      ],
      9,
    );
  }
}
export function distinctive(p: Person, b: Frame, near: boolean): Segment[] {
  const parts: Segment[] = [],
    head = new Forge(),
    body = new Forge(),
    drape = new Forge();
  const z = p.look.zombie;
  putHead(head, parts, p, near);
  if (head.g.pos.length) parts.push([head.g, B.head]);
  if (
    z === 'toothfairy' ||
    z === 'weeper' ||
    z === 'raincoat' ||
    z === 'drooler' ||
    z === 'charger'
  )
    parts.push(hem(p, b, near));
  if (z === 'toothfairy') fairyKit(drape, near);
  if (z === 'floatie') poolRing(drape, near);
  if (z === 'snatcher') {
    const scarf = tailor(
      body,
      [
        [0.389, 0.093, 0.118, 0, -0.031],
        [0.421, 0.118, 0.099, 0, -0.024],
        [0.453, 0.109, 0.106, 0, -0.027],
        [0.491, 0.086, 0.084, 0, -0.026],
      ],
      near,
      37,
      (a, h) => canvas(tint(0x973b49, 0.78 + 0.24 * sin(187 * h + sin(a * 2)))),
      (a, h) => 0.004 * cos(163 * h - 2 * a),
      146,
    );
    for (const s of sides) {
      const at = (u: number, v: number): V => [
        s * (0.05 + 0.057 * v + 0.043 * sin(u * 7)) + 0.093 * u,
        0.431 - 0.491 * u + 0.008 * sin(v * 4),
        -0.157 - 0.02 * cos(u * 9 + v * 3),
      ];
      drape.surface(
        (u) => canvas(cos(u * 74) > 0.23 ? 0x9b4954 : 0xac7771),
        near ? 43 : 17,
        near ? 7 : 3,
        (u, v) => at(u, v),
        { reverse: s > 0 },
      );
      drape.surface(
        weave(0x6e3738),
        near ? 32 : 16,
        near ? 7 : 3,
        (u, v) => add(at(u, v), [0, 0, 0.004]),
        { reverse: s < 0 },
      );
      if (near)
        for (let i = 0; i < 9; i++) {
          const q = at(1, i / 8);
          drape.tube(
            canvas(0xba7e76),
            [q, add(q, [0.009, -0.018 + 0.008 * cos(i), 0.008])],
            0.0016,
            4,
          );
        }
    }
    if (near) seam(body, thread, (u) => scarf(u * tau, 0.467, 0.005), 34, 0.0033);
  }
  if (z === 'underbed') {
    for (const s of sides) {
      const leg = new Forge();
      leg.oval(
        weave(0xc07f86),
        [0, -0.006, -0.093],
        [0.051, 0.033, 0.052],
        near ? 14 : 7,
        near ? 9 : 4,
      );
      for (const j of sides) {
        leg.tube(
          weave(0xbe8285),
          [
            [j * 0.018, 0.009, -0.101],
            [j * 0.024, 0.032, -0.091],
            [j * 0.019, 0.038, -0.052],
          ],
          [0.014, 0.011, 0.004],
          near ? 8 : 5,
        );
        leg.oval(leather(0x392529), [j * 0.017, 0.005, -0.142], [0.004, 0.004, 0.004], 6, 4);
      }
      parts.push([leg.g, s > 0 ? B.bootR : B.bootL]);
    }
  }
  if (z === 'brute' || z === 'charger') {
    const arm = new Forge();
    const size = b.arms[1].size;
    for (let i = 0; i < (near ? 11 : 4); i++) {
      const a = i * 1.76;
      abscess(
        arm,
        [0.043 * size * sin(a), -0.026 - 0.024 * i, 0.048 * size * cos(a)],
        (0.011 + 0.006 * sin(6.3 * i + 4)) * size,
        false,
        near,
      );
    }
    parts.push([arm.g, B.armR]);
  }
  if (drape.g.pos.length) parts.push([drape.g, B.loose]);
  if (body.g.pos.length) parts.push([body.g, B.spine]);
  return parts;
}
