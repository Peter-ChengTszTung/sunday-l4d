// Operable doors. All dimensions are in door-local metres. The portal,
// seals and tracks stay fixed while only the leaf enters the cassette.
// A separate unsupported gap would give away information through a locked door.
import type { Door } from '../../../shared/level';
import { Construction, timber } from '../blueprints/surfaces';
import { brushed, nickel, pitch } from '../blueprints/joinery';
import { type Paint, type V, M, tint } from './forge';
import { canvas } from './garments';
import { Supply, ink, chalk, iron, rub, sides } from './supply';
import { oxide } from './workshop';
import { letter } from './lettering';
import { hash2 } from '../../../shared/level';

const { floor, cos, sin, round, max, min, ceil, PI, hypot } = Math;
const patina = oxide(0x535956),
  dark = oxide(0x323533),
  rust = oxide(0x74462e);
const bone = oxide(0xbab5a1),
  yellow = oxide(0xbb8839),
  red = oxide(0x9e3d28);
const paint = (c: number): Paint => [c, M.dye];
import type { Closure } from '../door-plan';
export type { Closure } from '../door-plan';

/** Paint confined to a single surface. Clip the bars at both ends. */
export function chevrons(
  f: Supply,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  step: number,
  c: Paint = yellow,
  edge: Paint = pitch,
  s = 1,
) {
  f.block(edge, [x, y, z], [w, h, 0.005]);
  const count = max(1, round((0.5 * w) / step));
  const dx = w / (2 * count);
  const a = y - h * 0.5,
    b = y + h * 0.5,
    d = z + s * 0.0031;
  for (let j = 0; j < count; j++) {
    const u = x - w * 0.5 + j * 2 * dx;
    f.face(
      c,
      [
        [u, a, d],
        [u + dx, a, d],
        [u + 2 * dx, b, d],
        [u + dx, b, d],
      ],
      [0, 0, s],
    );
  }
}
function bolts(f: Construction, w: number, y: number, z: number, s: number, count: number) {
  for (let i = 0; i <= count; i++)
    f.pin(i % 4 ? nickel : rust, (i / count - 0.5) * w, y, z * s, 0.012);
}
function label(
  f: Construction,
  x: number,
  y: number,
  z: number,
  w: number,
  warning: boolean,
  s: number,
) {
  const h = w * 0.477;
  f.block(iron, [x, y, z * s], [w, h, 0.017], 0.006);
  f.block(
    oxide(warning ? 0xc2974e : 0xb9b596),
    [x, y, (z + 0.009) * s],
    [w - 0.029, h - 0.023, 0.004],
  );
  f.block(
    warning ? pitch : red,
    [x, y + 0.092 * w, (z + 0.012) * s],
    [w - 0.057, h * 0.459, 0.004],
  );
  f.print(
    chalk,
    warning ? 'CAUTION' : 'STOP',
    x,
    y + 0.094 * w,
    (z + 0.015) * s,
    w * (warning ? 0.128 : 0.143),
    false,
    s,
  );
  f.print(ink, 'KEEP CLEAR', x, y - 0.105 * w, (z + 0.013) * s, 0.082 * w, false, s);
  if (f.near)
    for (const a of sides)
      for (const b of sides)
        f.pin(nickel, x + a * (w * 0.5 - 0.036), y + b * (h * 0.5 - 0.03), s * (z + 0.015), 0.009);
}
/** Portal and drum. Leave the full tile width visually open to the floor. */
export function aperture(kind: Closure, w: number, h: number, tone: number, near = true) {
  const f = new Construction(near, {});
  const roller = kind === 'shutter',
    lift = kind === 'lift';
  const r = w * 0.5;
  const coating = paint(tint(tone, 0.75));
  const boxH = roller ? 0.44 : lift ? 0.283 : 0.161;
  const z = roller ? 0.246 : lift ? 0.196 : 0.155;
  for (const a of sides) {
    const x = a * (r - 0.048);
    f.block(dark, [x, h * 0.5 + 0.098, 0], [0.095, h - 0.206, 0.335], 0.009);
    for (const s of sides) {
      f.block(
        coating,
        [x - s * 0.002, h * 0.5 + 0.091, s * 0.174],
        [0.103, h - 0.218, 0.041],
        0.012,
      );
      f.block(
        brushed,
        [x - a * 0.052, h * 0.5 + 0.079, s * 0.127],
        [0.022, h - 0.185, 0.132],
        0.004,
      );
      if (near) for (let y = 0.188; y < h - 0.33; y += 0.533) f.pin(iron, x, y, s * 0.198, 0.013);
    }
    // At the jamb, impact guards and a toe plate.
    f.block(patina, [x, 0.1115, 0], [0.132, 0.223, 0.446], 0.009);
    for (const s of sides) {
      f.block(yellow, [x, 0.351, s * 0.207], [0.127, 0.219, 0.044], 0.007);
      f.block(pitch, [x, 0.323, s * 0.23], [0.128, 0.044, 0.006]);
    }
  }
  if (roller || lift) {
    f.block(pitch, [0, h - boxH * 0.509, 0], [w, boxH * 0.968, 2 * z - 0.031], 0.018);
    f.block(coating, [0, h - boxH * 0.49, 0], [w - 0.022, boxH * 0.92, 2 * z], 0.033);
    const count = max(2, round(w / 1.77));
    for (let i = 0; i <= count; i++) {
      const x = (i / count - 0.5) * (w - 0.164);
      f.block(
        i === 0 || i === count ? brushed : dark,
        [x, h - boxH * 0.506, 0],
        [i === 0 || i === count ? 0.126 : 0.046, boxH * 0.969, z * 2 + 0.018],
        0.012,
      );
    }
    for (const s of sides) {
      f.block(brushed, [0, h - boxH * 0.902, s * z], [w - 0.027, 0.039, 0.034], 0.005);
      f.block(dark, [0, h - boxH * 0.839, s * z], [w - 0.03, 0.019, 0.013]);
      if (near) bolts(f, w - 0.18, h - 0.07, z + 0.014, s, count * 2);
      if (roller) {
        const xx = (r - 0.511) * s;
        for (let j = 0; j < 8; j++)
          f.block(iron, [xx + j * 0.039, h - 0.204, z * s], [0.018, 0.136, 0.018], 0.003);
      }
    }
  }
  return f.g;
}
function roller(f: Construction, w: number, h: number, tone: number, route?: string) {
  const width = w - 0.085;
  const n = max(11, round((h - 0.084) / 0.16)),
    dh = (h - 0.069) / n,
    r = width * 0.5;
  f.block(rub, [0, 0.038, 0], [w - 0.233, 0.076, 0.207], 0.016);
  for (let i = 0; i < n; i++) {
    const q = hash2(i, tone),
      y = 0.068 + dh * (i + 0.5);
    const paint0 = paint(tint(tone, 0.976 + 0.067 * q - 0.18 * max(0, 1 - i * 0.33)));
    // Turned lips, shallow fold on either side of each stiffener. The
    // paired edges tuck into each other without openings between slats.
    f.block(dark, [0, y, 0], [width, dh, 0.109]);
    for (const s of sides) {
      const profile = [
        [0, 0.061],
        [0.076, 0.071],
        [0.169, 0.088],
        [0.299, 0.086],
        [0.351, 0.076],
        [0.716, 0.074],
        [0.785, 0.084],
        [0.892, 0.084],
        [0.963, 0.065],
      ];
      f.surface(
        paint0,
        1,
        profile.length - 1,
        (u, _v, _j, k) => [(u - 0.5) * width, y + (profile[k][0] - 0.5) * dh, profile[k][1] * s],
        { reverse: s < 0 },
      );
      f.block(i % 6 === 0 ? patina : dark, [0, y - 0.457 * dh, 0.069 * s], [width, 0.011, 0.014]);
      if (i < 2 && i === 1)
        chevrons(f, 0, y, s * 0.09, w - 0.16, dh * 0.809, 0.184, yellow, dark, s);
      if (f.near && i % 2 === 0) {
        const count = max(2, round(width / 1.461));
        for (let j = 0; j <= count; j++) {
          const x = (j / count - 0.5) * (width - 0.188);
          f.block(patina, [x, y - 0.034, 0.085 * s], [0.046, 0.038, 0.007]);
          f.pin(q > 0.3 ? nickel : rust, x, y - 0.034, 0.092 * s, 0.009);
        }
      }
    }
  }
  for (const s of sides) {
    // Painted route number and warning plaque. Nothing is baked into the
    // opening itself, so they roll out with the corresponding slats.
    const id = (route ?? String((round(w * 13.49 + h * 11.92) % 97) + 1)).padStart(2, '0');
    label(f, 0, min(h * 0.529, 1.778), 0.106, min(0.87, w * 0.36), true, s);
    if (f.near && w >= 3.53) {
      const x = -s * (r - 0.589);
      f.print(paint(0xe0dbc5), id, x, min(h * 0.579, 1.883), s * 0.091, 0.447, false, s);
      f.print(
        paint(0xc9baa4),
        route ? 'NO' : 'BAY',
        x,
        min(h * 0.579, 1.883) - 0.371,
        s * 0.094,
        0.123,
        false,
        s,
      );
    }
    for (const a of sides) {
      const x = a * (r * 0.464);
      f.block(dark, [x, 0.541, 0.095 * s], [0.422, 0.202, 0.035], 0.009);
      f.block(pitch, [x, 0.551, 0.114 * s], [0.314, 0.093, 0.013], 0.004);
      for (const j of sides)
        f.block(iron, [x + 0.148 * j, 0.565, 0.14 * s], [0.029, 0.044, 0.067], 0.005);
      f.lathe(
        brushed,
        [x, 0.565, 0.17 * s],
        0,
        [
          [-0.166, 0.019],
          [0.166, 0.019],
        ],
        8,
      );
      if (f.near)
        for (const j of sides)
          for (const k of sides) f.pin(nickel, x + 0.192 * j, 0.541 + 0.078 * k, 0.118 * s, 0.009);
    }
  }
}
function elevator(f: Construction, w: number, h: number, tone: number) {
  const r = w * 0.5 - 0.077;
  for (const a of sides) {
    const x = a * (r * 0.5 + 0.004);
    f.block(dark, [x, h * 0.5, 0], [r + 0.006, h - 0.009, 0.18], 0.007);
    for (const s of sides) {
      const z = 0.099 * s;
      for (let j = 0; j < 3; j++) {
        const ux = x + (a * (j - 1) * r) / 3;
        f.block(
          paint(j === 1 ? tone : tint(tone, 0.861)),
          [ux, h * 0.5, z],
          [r / 3 - 0.013, h - 0.063, 0.027],
          0.008,
        );
        for (const y of [0.184, 1.102, h - 0.371]) {
          f.block(brushed, [ux, y, z + s * 0.016], [r / 3 - 0.014, 0.053, 0.011], 0.004);
        }
        if (j === 2 && f.near)
          for (let k = 0; k < 9; k++)
            f.block(pitch, [ux, 1.613 + k * 0.036, z + 0.014 * s], [0.296, 0.017, 0.005]);
      }
      label(f, x, 1.697, 0.127, 0.72, false, s);
      f.block(pitch, [a * 0.076, h * 0.5, 0.121 * s], [0.147, h, 0.057], 0.018);
      f.block(brushed, [a * 0.101, h * 0.5, 0.154 * s], [0.031, h, 0.012]);
    }
  }
}
function paling(f: Construction, w: number, h: number) {
  const n = ceil(w / 0.34),
    t = w / n,
    base = timber(0x70523a);
  f.block(base, [0, h * 0.5, 0], [w, h - 0.012, 0.092]);
  for (let i = 0; i < n; i++) {
    const c = timber(tint(0x986940, 0.66 + 0.53 * hash2(i, 33))),
      x = ((i + 0.5) / n - 0.5) * w;
    f.block(c, [x, h * 0.5, 0], [t - 0.009, h, 0.14 + 0.041 * hash2(28, i)], 0.006);
  }
  for (const s of sides) {
    for (const y of [0.241, h * 0.5, h - 0.337]) {
      f.block(base, [0, y, 0.101 * s], [w, 0.181, 0.061], 0.016);
      if (f.near) bolts(f, w - 0.376, y, 0.137, s, n - 1);
    }
    const count = ceil(w / 2.57),
      size = w / count;
    for (let i = 0; i < count; i++) {
      const x = (i + 0.5) * size - w * 0.5;
      for (const a of sides) {
        const d = hypot(size - 0.199, h - 0.49);
        const b = new Supply(f.near);
        b.block(timber(a === 1 ? 0x73472f : 0x91704e), [0, 0, 0], [d, 0.155, 0.045], 0.01);
        f.put(
          b.g,
          [x, h * 0.5, (a > 0 ? 0.152 : 0.195) * s],
          0,
          0,
          a * Math.atan2(h - 0.49, size - 0.199),
        );
      }
    }
    label(f, 0, h * 0.55, 0.229, 0.861, false, s);
  }
}
/** Construction fencing over heavy fabric. The steel backing remains
 * opaque, as the simulation treats these gates as solid when shut. */
function veil(f: Construction, w: number, h: number, tone: number) {
  const n = ceil(w / 2.32),
    size = w / n;
  f.block(dark, [0, h * 0.5, 0], [w, h - 0.012, 0.063]);
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * size - w * 0.5;
    for (const s of sides) {
      f.surface(
        (u, v) => canvas(tint(tone, 0.795 + 0.186 * v + 0.097 * sin(26 * u + v * 4))),
        f.near ? 21 : 8,
        f.near ? 14 : 6,
        (u, v) => [
          x + (u - 0.5) * size,
          h * v,
          s *
            (0.039 +
              (0.031 + 0.025 * sin(u * 23 + v * 6) + 0.007 * cos(u * 44 - v * 17)) *
                sin(PI * u) *
                sin(PI * v)),
        ],
        { reverse: s < 0 },
      );
      // Galvanised welded grid offset from the fabric.
      const dx = size / ceil(size / 0.157);
      for (let j = 1; j * dx < size - 0.01; j++) {
        const ux = x + j * dx - size * 0.5;
        f.block(iron, [ux, h * 0.5, 0.111 * s], [0.008, h, 0.009]);
      }
      for (let y = 0.196; y < h; y += 0.197)
        f.block(patina, [x, y, 0.118 * s], [size, 0.009, 0.009]);
      for (const y of [0.169, h - 0.162])
        f.block(brushed, [x, y, 0.121 * s], [size, 0.039, 0.05], 0.008);
    }
  }
  for (let j = 0; j <= n; j++) {
    const x = w * (j / n - 0.5);
    f.block(patina, [x, h * 0.5, 0], [0.078, h - 0.024, 0.259], 0.012);
    f.block(brushed, [x, h - 0.076, 0], [0.127, 0.135, 0.279], 0.008);
    for (const s of sides) {
      f.block(yellow, [x, min(1.555, h - 0.311), s * 0.134], [0.078, 0.284, 0.026], 0.005);
      f.pin(dark, x, 0.169, 0.161 * s, 0.018);
    }
  }
  for (const s of sides) {
    label(f, 0, 1.327, 0.146, 0.838, false, s);
    chevrons(f, 0, h - 0.324, 0.147, w - 0.168, 0.098, 0.151, bone, red, s);
  }
}
export function leaf(
  kind: Closure,
  w: number,
  h: number,
  tone: number,
  near = true,
  route?: string,
) {
  const f = new Construction(near, {});
  if (kind === 'shutter') roller(f, w, h, tone, route);
  else if (kind === 'lift') elevator(f, w, h, tone);
  else if (kind === 'barricade') paling(f, w - 0.222, h);
  else veil(f, w - 0.09, h, tone);
  return f.g;
}
export function closureTone(kind: Door['kind'], k: number) {
  return kind === 'lift'
    ? 0x737873
    : kind === 'fence'
      ? [0x455755, 0x48463d, 0x415668][k % 3]
      : [0x667672, 0x705146, 0x61707a, 0x756c54, 0x6e756f][k % 5];
}

/** Rigid parts for existing two-arm gate and drawbridge pivots. */
export function pivotStand(h: number) {
  const f = new Construction(true, {});
  f.block(iron, [0, 0.052, 0], [0.529, 0.104, 0.522], 0.019);
  for (const s of sides)
    for (const k of sides) f.pin(nickel, 0.211 * s, 0.106, 0.215 * k, 0.026, 1);
  f.block(paint(0x896333), [0, h * 0.56, 0], [0.384, h * 1.087, 0.395], 0.034);
  f.block(pitch, [0, h + 0.016, 0], [0.411, 0.289, 0.426], 0.039);
  for (const s of sides) {
    f.lathe(
      brushed,
      [0, h, 0],
      0,
      s > 0
        ? [
            [0.19, 0.1],
            [0.211, 0.127],
            [0.274, 0.108],
          ]
        : [
            [-0.274, 0.108],
            [-0.211, 0.127],
            [-0.19, 0.1],
          ],
      12,
    );
    f.lathe(
      dark,
      [0, h, 0],
      0,
      [
        [s * 0.278 - 0.004, 0.079],
        [s * 0.278 + 0.004, 0.079],
      ],
      10,
    );
    f.block(dark, [s * 0.196, 0.503, 0], [0.018, 0.681, 0.357], 0.008);
    f.block(patina, [s * 0.214, 0.521, 0], [0.029, 0.667, 0.337], 0.011);
    for (let j = 0; j < 6; j++)
      f.block(pitch, [s * 0.233, 0.213 + 0.023 * j, 0], [0.019, 0.017, 0.271]);
    f.block(iron, [s * 0.238, 0.503, 0.116], [0.011, 0.152, 0.031], 0.004);
    f.block(bone, [s * 0.235, 0.761, 0], [0.013, 0.073, 0.273]);
  }
  f.lathe(
    brushed,
    [0, h, 0],
    1,
    [
      [0.151, 0.079],
      [0.183, 0.084],
      [0.198, 0.072],
    ],
    14,
  );
  f.lathe(
    [0xff5a23, M.lamp],
    [0, h, 0],
    1,
    [
      [0.194, 0.061],
      [0.247, 0.072],
      [0.298, 0.067],
      [0.319, 0.046],
    ],
    14,
  );
  for (let i = 0; i < 6; i++) {
    const a = (i * PI) / 3;
    f.tube(
      pitch,
      [
        [0.075 * sin(a), h + 0.183, 0.075 * cos(a)],
        [0.075 * sin(a), h + 0.334, 0.075 * cos(a)],
        [0, h + 0.339, 0],
      ],
      0.004,
      5,
    );
  }
  return f.g;
}
export function pivotArm(len: number) {
  const f = new Construction(true, {});
  f.block(dark, [0, 0, len * 0.5 - 0.035], [0.109, 0.147, len], 0.017);
  f.block(bone, [0, 0, len * 0.5 - 0.01], [0.119, 0.138, len - 0.139], 0.012);
  const n = max(2, floor((len - 0.344) / 0.894));
  for (let i = 0; i < n; i++)
    f.block(red, [0, 0, ((i + 0.5) * (len - 0.35)) / n + 0.258], [0.122, 0.142, 0.448], 0.009);
  for (const s of sides) {
    f.block(brushed, [s * 0.079, 0, 0.113], [0.034, 0.187, 0.636], 0.009);
    f.pin(iron, 0.106 * s, 0.013, 0.327, 0.024, 0);
    f.pin(nickel, 0.106 * s, 0, 0, 0.041, 0);
    if (len > 2.81) {
      const a = len * 0.614;
      if (s > 0)
        f.lathe(
          brushed,
          [0, 0, a],
          0,
          [
            [-0.099, 0.27],
            [0.099, 0.27],
          ],
          8,
        );
      f.lathe(
        paint(0x9a3520),
        [s * 0.104, 0, a],
        0,
        [
          [-0.01, 0.248],
          [0.01, 0.248],
        ],
        8,
      );
      letter(f, chalk, 'STOP', [0.1147 * s, 0, a], [0, 0, -s], [0, 1, 0], 0.089);
    }
  }
  f.block(rub, [0, 0, len - 0.044], [0.149, 0.171, 0.123], 0.018);
  return f.g;
}

/** Welded steel bascule. The structural lattice is on the underside so
 * the travelling surface stays a few centimetres above walk height. */
export function deck(w: number, d: number, rail = false) {
  const f = new Construction(true, {});
  f.block(pitch, [0, 0.083, d * 0.5], [w, 0.106, d], 0.012);
  const nx = max(2, round(w / 1.92)),
    nz = max(1, round(d / 1.72));
  const dx = w / nx,
    dz = d / nz;
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      const x = (i + 0.5) * dx - w * 0.5,
        z = (j + 0.5) * dz;
      f.block(
        oxide(tint(0x6b665a, 0.891 + 0.127 * hash2(i, j))),
        [x, 0.137, z],
        [dx - 0.014, 0.039, dz - 0.014],
        0.012,
      );
      for (const a of sides)
        for (const b of sides)
          f.pin(brushed, x + a * (dx * 0.5 - 0.085), 0.157, z + b * (dz * 0.5 - 0.085), 0.022, 1);
      const dark = oxide((i + j) % 2 ? 0x574c42 : 0x49463f);
      f.block(dark, [x, 0.022, z], [dx - 0.076, 0.019, dz - 0.064], 0.006);
      for (const a of sides) {
        const brace = new Supply(true);
        brace.block(a > 0 ? patina : iron, [0, 0, 0], [0.078, 0.049, hypot(dx, dz) - 0.128], 0.007);
        f.put(brace.g, [x, a === 1 ? -0.028 : -0.082, z], a * Math.atan2(dx, dz));
      }
    }
  for (let j = 0; j <= nz; j++) {
    const z = j === nz ? d - 0.081 : j === 0 ? 0.081 : j * dz;
    f.block(patina, [0, -0.036, z], [w, 0.168, 0.099], 0.013);
    f.block(dark, [0, -0.127, z], [w, 0.023, 0.151], 0.004);
    for (let i = 0; i < nx * 3; i++)
      f.pin(nickel, ((i + 0.5) / (nx * 3) - 0.5) * w, -0.142, z, 0.017, 1);
  }
  for (let i = 0; i <= nx; i++) {
    const x = (i / nx - 0.5) * (w - 0.131);
    f.block(rust, [x, -0.041, d * 0.5], [0.091, 0.141, d], 0.008);
    f.block(dark, [x, -0.123, d * 0.5], [0.129, 0.021, d]);
  }
  for (const s of sides) {
    const x = (w * 0.5 - 0.167) * s;
    f.block(yellow, [x, 0.158, d * 0.5], [0.143, 0.007, d - 0.025]);
    if (rail) {
      // Match the approach tracks. The rails and fishplates rise with the deck.
      f.block(iron, [s * 0.72, 0.164, d * 0.5], [0.159, 0.017, d]);
      f.block(nickel, [s * 0.72, 0.179, d * 0.5], [0.084, 0.019, d], 0.004);
      for (let j = 0; j < round(d / 0.7); j++) {
        const z = (d * (j + 0.5)) / round(d / 0.7);
        for (const k of sides) f.pin(pitch, s * 0.72 + k * 0.061, 0.174, z, 0.013, 1);
      }
    } else
      for (let i = 0; i < floor(d / 1.6); i++)
        f.block(bone, [s * 0.116, 0.159, (i + 0.5) * 1.6], [0.088, 0.007, 0.671]);
    const caution = new Construction(true, {});
    chevrons(caution, 0, 0, 0.015, w - 0.141, 0.171, 0.263, yellow, dark, 1);
    f.put(caution.g, [0, -0.131, s < 0 ? 0.193 : d - 0.193], 0, PI * 0.5);
  }
  return f.g;
}
