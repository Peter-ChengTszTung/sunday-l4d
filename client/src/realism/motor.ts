// Local +Z is the nose. Wheel stations, glass surrounds, wings and door
// shut lines share the same body curves, including on the distance model.
import {
  Forge,
  M,
  add,
  sub,
  mul,
  mix,
  mad,
  clamp,
  ease,
  tau,
  unit,
  cross,
  type V,
  type Point,
  type Paint,
} from './forge';
import type { Geo } from '../geo';
import { letter } from './lettering';

const paint: Paint = [0xffffff, M.enamel],
  gasket: Paint = [0x191b1b, M.rubber],
  arch: Paint = [0x161815, M.trim],
  rubber: Paint = [0x252624, M.rubber],
  alloy: Paint = [0xc1c3c1, M.alloy],
  rim: Paint = [0x9da19f, M.steel],
  glass: Paint = [0x1c2a31, M.window],
  chrome: Paint = [0xe1dfcf, M.alloy],
  black: Paint = [0x262727, M.trim],
  marker: Paint = [0xa22c1c, M.brake],
  amber: Paint = [0xd68c37, M.brake],
  diode: Paint = [0xe3d7b9, M.lamp],
  headlamp: Paint = [0x737671, M.glass],
  hub: Paint = [0x665f54, M.steel];
const signs = [-1, 1] as const;

/** Wheel centre. Face coordinate is the outer sidewall. Revolved tyre and
 * rim sections leave real apertures between the spokes of the cast wheel. */
export function wheel(
  f: Forge,
  side: number,
  face: number,
  z: number,
  r: number,
  w: number,
  detail: boolean,
  commercial = false,
) {
  const cx = side * (face - w / 2);
  const tyrePoint: V = [cx, r, z];
  const seg = detail ? 24 : 12;
  if (!detail) {
    f.lathe(
      rubber,
      tyrePoint,
      0,
      [
        [-w * 0.5, r * 0.87],
        [-w * 0.36, r],
        [w * 0.36, r],
        [w * 0.5, r * 0.87],
      ],
      seg,
    );
    f.lathe(
      rim,
      [side * face, r, z],
      0,
      [
        [-0.012, r * 0.56],
        [0.012, r * 0.56],
      ],
      seg,
    );
    return;
  }
  // Profile runs from the outer tread across the shoulder into the bead.
  f.lathe(
    rubber,
    tyrePoint,
    0,
    [
      [-0.48 * w, 0.61 * r],
      [-0.5 * w, 0.77 * r],
      [-0.41 * w, 0.965 * r],
      [-0.31 * w, r],
      [0.31 * w, r],
      [0.41 * w, 0.965 * r],
      [0.5 * w, 0.776 * r],
      [0.48 * w, 0.61 * r],
    ],
    seg,
    true,
  );
  const point = (x: number, a = 0, d = 0): V => [
    side * (face + x),
    r + Math.cos(a) * d * r,
    z + Math.sin(a) * d * r,
  ];
  // Local profile runs inside to outside with mirrored offsets on the left.
  const lathe = (c: Paint, profile: [number, number][], segments = seg, cap = true) => {
    const rows = profile.map(([x, d]): [number, number] => [side * x, r * d]);
    if (side < 0) rows.reverse();
    f.lathe(c, point(0), 0, rows, segments, cap);
  };
  lathe(black, [
    [-0.027, 0.62],
    [0.004, 0.623],
    [0.008, 0.541],
    [0.003, 0.47],
  ]);
  lathe(
    hub,
    [
      [0.007, 0.456],
      [0.011, 0.462],
    ],
    16,
  );
  lathe(
    alloy,
    [
      [-0.002, 0.639],
      [0.014, 0.619],
      [0.018, 0.571],
      [0.007, 0.553],
    ],
    seg,
    false,
  );
  const count = commercial ? 8 : 5;
  for (let i = 0; i < count; i++) {
    const a = (tau * i) / count,
      sw = commercial ? 0.198 : 0.164;
    const pa = point(0.019, a - sw, 0.594),
      pb = point(0.019, a + sw, 0.594);
    const pc = point(0.025, a + 0.316, 0.174),
      pd = point(0.025, a - 0.316, 0.174);
    f.face(rim, [pa, pb, pc, pd], [side, 0, 0]);
    f.face(
      hub,
      [pa, pd, mad(pd, [side, 0, 0], -0.016), mad(pa, [side, 0, 0], -0.016)],
      [0, Math.sin(a), -Math.cos(a)],
    );
    f.face(
      hub,
      [pb, pc, mad(pc, [side, 0, 0], -0.016), mad(pb, [side, 0, 0], -0.016)],
      [0, -Math.sin(a), Math.cos(a)],
    );
    f.lathe(
      black,
      point(0.027, a, 0.177),
      0,
      [
        [-0.006, 0.034 * r],
        [0.006, 0.034 * r],
      ],
      5,
    );
  }
  lathe(
    rim,
    [
      [0.009, 0.227],
      [0.024, 0.214],
      [0.029, 0.206],
    ],
    14,
  );
  lathe(
    black,
    [
      [0.029, 0.107],
      [0.032, 0.091],
    ],
    10,
  );
  for (const s of signs) {
    const d = 0.69 + 0.02 * s;
    lathe(
      s < 0 ? arch : [0x373835, M.rubber],
      [
        [0.001, d - 0.012],
        [0.003, d],
        [0.001, d + 0.012],
      ],
      seg,
      false,
    );
  }
}

function seal(f: Forge, c: Paint, points: Point[], r: number) {
  f.tube(c, points, r, 6, false);
}
export function plate(f: Forge, dir: number, y: number, z: number, width = 0.47) {
  f.block(black, [0, y, z], [width + 0.032, 0.142, 0.035], 0.009);
  f.block([0xd5cbb2, M.ceramic], [0, y, z + dir * 0.02], [width, 0.114, 0.012], 0.004);
  f.block([0x273c4c, M.trim], [-dir * width * 0.435, y, z + dir * 0.027], [0.04, 0.102, 0.006]);
  letter(
    f,
    arch,
    'NW 752',
    [dir * 0.014, y, z + dir * 0.027],
    [dir, 0, 0],
    [0, 1, 0],
    0.063,
    0.143,
  );
  for (const s of signs)
    f.lathe(
      hub,
      [s * width * 0.446, y + 0.031, z + 0.027 * dir],
      2,
      [
        [-0.002, 0.006],
        [0.002, 0.006],
      ],
      6,
    );
}
export function lightbar(f: Forge, y: number, z: number, police: boolean) {
  for (const s of signs) f.block(gasket, [s * 0.4, y + 0.027, z], [0.11, 0.059, 0.172], 0.012);
  f.block(black, [0, y + 0.05, z], [1.05, 0.037, 0.22], 0.016);
  for (const s of signs) {
    f.block(
      [police && s > 0 ? 0x285b97 : 0xb8281e, M.brake],
      [s * 0.334, y + 0.097, z],
      [0.372, 0.077, 0.208],
      0.031,
    );
    for (let j = 0; j < 4; j++)
      f.block([0x262327, M.trim], [s * (0.175 + 0.087 * j), y + 0.096, z], [0.008, 0.055, 0.211]);
  }
  f.block([0x818783, M.glass], [0, y + 0.095, z], [0.283, 0.065, 0.202], 0.019);
  f.block(black, [0, y + 0.145, z], [0.967, 0.019, 0.186], 0.007);
}
export function mirror(f: Forge, s: number, p: Point, commercial = false) {
  f.tube(black, [p, mad(p, [s, 0.52, -0.54], 0.074)], 0.027, 7);
  const q = mad(p, [s, 0.38, -0.61], 0.083);
  const w = commercial ? 0.146 : 0.171,
    h = commercial ? 0.34 : 0.111;
  f.block(black, q, [w, h, 0.121], 0.049);
  f.block([0x788787, M.glass], add(q, [0, 0, -0.061]), [w * 0.77, h * 0.76, 0.018], 0.008);
  f.block(paint, add(q, [0, 0.013, 0.026]), [w + 0.006, h * 0.83, 0.106], 0.033);
}
const CAR_END = 1.916;
export type CarStyle = 'saloon' | 'hatch' | 'taxi' | 'patrol' | 'staff' | 'salvage' | 'coach';
/** The same glazing, pillars and lens curves carry the alarm equipment.
 * Never approximate the hatchback with a saloon window or vice versa. */
export function carBody(style: CarStyle) {
  const compact = style === 'hatch' || style === 'salvage';
  const end = CAR_END,
    front = 1.175,
    rear = -1.183,
    radius = 0.313;
  const roofY = compact ? 1.522 : 1.421;
  const roofFront = 0.303,
    roofRear = compact ? -1.204 : -0.782;
  const cabFront = 0.937,
    cabRear = compact ? -1.646 : -1.421;
  const belt = (z: number) => 0.886 - 0.025 * z + 0.016 * Math.cos(z * 2);
  const width = (z: number) =>
    0.865 -
    0.091 * ease((Math.abs(z) - 1.55) / 0.436) +
    0.025 * ease(1 - Math.min(Math.abs(z - front), Math.abs(z - rear)) / 0.73);
  const sideX = (z: number, h: number) =>
    width(z) +
    0.014 * Math.sin(h * Math.PI) -
    0.033 * ease(1 - h * 4) -
    0.036 * ease((h - 0.86) * 7);
  const shoulder = (z: number) =>
    belt(z) - 0.016 - 0.039 * ease((z - 0.92) / 1.06) - 0.075 * ease((-z - 1.421) / 0.51);
  // Side glazing and the curved windscreen meet on the same A/C pillar.
  const span = (dir: number, v: number) => {
    const z0 = dir > 0 ? cabFront : cabRear,
      z1 = dir > 0 ? roofFront : roofRear;
    return z0 + (z1 - z0) * v + dir * 0.045 * Math.sin(Math.PI * v);
  };
  const side = (s: number, z: number, v: number, offset = 0): V => {
    const x = sideX(z, 1),
      wx = 0.624 + 0.028 * Math.cos(1.7 * z);
    return [
      s * (x * (1 - v) + wx * v + 0.034 * Math.sin(v * Math.PI) + offset),
      (shoulder(z) - 0.012) * (1 - v) + (roofY - 0.061) * v,
      z,
    ];
  };
  const win = (dir: number, t: number, v: number): V => {
    const z = span(dir, v);
    const a = side(1, z, v);
    return [
      a[0] * t,
      a[1] + (0.054 + 0.008 * v) * (1 - t * t),
      z + dir * (1 - t * t) * (0.071 - 0.059 * v),
    ];
  };

  return {
    compact,
    end,
    front,
    rear,
    radius,
    roofY,
    roofFront,
    roofRear,
    cabFront,
    cabRear,
    sideX,
    shoulder,
    span,
    side,
    win,
  };
}
export function projector(s: number, j: number, z: number): V {
  return [s * (0.469 + 0.143 * j), 0.63 + j * 0.024, CAR_END + z];
}
export function lampPoint(
  s: number,
  dir: number,
  x: number,
  v: number,
  lo: number,
  hi: number,
  d: number,
): V {
  const at = (x: number, v: number) => {
    const t = (x - 0.36) / 0.42;
    return (
      0.009 * Math.sin(t * Math.PI) +
      (dir > 0 ? 0.043 * t : -0.024 * t) +
      (dir > 0 ? -0.046 * t * v : 0.024 * t * v)
    );
  };
  return [
    s * (x - 0.037 * ease((x - 0.619) / 0.151)),
    lo + (hi - lo) * v + at(x, v),
    dir * (CAR_END + d + 0.004 * Math.sin(v * Math.PI)),
  ];
}
export function motor(style: CarStyle, detail = true): Geo {
  const f = new Forge();
  const {
    compact,
    end,
    front,
    rear,
    radius,
    roofY,
    roofFront,
    roofRear,
    cabFront,
    cabRear,
    sideX,
    shoulder,
    span,
    side,
    win,
  } = carBody(style);
  const police = style === 'patrol',
    taxi = style === 'taxi';
  const archR = 0.368;
  const well = (z: number) =>
    Math.sqrt(Math.max(0, archR * archR - Math.min(Math.abs(z - front), Math.abs(z - rear)) ** 2));
  const bottom = (z: number) => 0.208 + 0.105 * ease((Math.abs(z) - 1.635) / 0.31);
  const stations = [-end, -1.81, -1.66];
  const n = detail ? 14 : 8;
  for (const cz of [rear, front]) {
    stations.push(cz - archR - 0.013);
    for (let j = 0; j <= n; j++) stations.push(cz - archR * Math.cos((Math.PI * j) / n));
    stations.push(cz + archR + 0.013);
  }
  stations.push(-0.524, -0.14, 0.39, 0.689, 1.68, 1.817, end);
  const zs = stations.sort((a, b) => a - b);
  const archY = (z: number) => {
    const d = Math.min(Math.abs(z - front), Math.abs(z - rear));
    return d <= archR + 1e-5 ? radius + well(z) : bottom(z);
  };
  const profile = detail ? [0, 0.08, 0.34, 0.57, 0.702, 0.746, 0.91, 1] : [0, 0.38, 0.88, 1];
  for (const s of signs) {
    // Rolled rocker and wheel well, swept up to the sill line.
    f.surface(
      paint,
      profile.length - 1,
      zs.length - 1,
      (_u, _v, i, j) => {
        const z = zs[j],
          y = archY(z) + (shoulder(z) - archY(z)) * profile[i];
        return [s * sideX(z, (y - 0.208) / (shoulder(z) - 0.208)), y, z];
      },
      { reverse: s < 0 },
    );
    f.block(arch, [s * 0.813, 0.215, 0], [0.084, 0.082, 1.61], 0.015);
    for (const z of [rear, front]) {
      const lip: V[] = [];
      for (let k = 0; k <= n; k++) {
        const a = (Math.PI * k) / n,
          pz = z - archR * Math.cos(a);
        const y = radius + 0.002 + Math.sin(a) * archR;
        lip.push([s * (sideX(pz, (y - 0.208) / (shoulder(pz) - 0.208)) + 0.003), y, pz]);
      }
      f.surface(arch, 1, n, (_u, _v, i, j) => [i ? lip[j][0] : s * 0.5, lip[j][1], lip[j][2]], {
        reverse: s < 0,
      });
      f.face(
        arch,
        [
          [s * 0.52, 0.191, z - archR],
          ...lip.map(([_, y, k]): V => [s * 0.52, y, k]),
          [s * 0.52, 0.191, z + archR],
        ],
        [s, 0, 0],
      );
      if (detail) {
        seal(f, paint, lip, 0.014);
        seal(
          f,
          black,
          lip.map(([x, y, z]) => [x * 0.982, y - 0.011, z]),
          0.016,
        );
      }
      wheel(f, s, 0.871, z, radius, 0.211, detail);
    }
  }
  f.block(arch, [0, 0.244, 0], [1.343, 0.189, 3.513], 0.051);
  // Curved bonnet and deck surfaces. Shallow creases follow the crown.
  const cap = (z: number, t: number): V => {
    const arch = 1 - t * t;
    const ridge = 0.014 * Math.exp(-Math.pow((Math.abs(t) - 0.69) * 17, 2));
    return [t * sideX(z, 1), shoulder(z) + 0.049 * arch + ridge, z];
  };
  f.surface(paint, detail ? 20 : 8, zs.length - 1, (u, _v, _i, j) => cap(zs[j], 2 * u - 1), {
    reverse: true,
  });
  for (const dir of signs) {
    const z = dir * end;
    f.surface(
      paint,
      detail ? 20 : 8,
      profile.length - 1,
      (u, _v, _i, j) => {
        const p = cap(z, 2 * u - 1),
          v = profile[j];
        return [(2 * u - 1) * sideX(z, v), bottom(z) * (1 - v) + p[1] * v, z];
      },
      { reverse: dir < 0 },
    );
    f.block(black, [0, 0.266, z - 0.046 * dir], [1.59, 0.094, 0.161], 0.039);
    f.block(paint, [0, 0.377, z - 0.057 * dir], [1.638, 0.214, 0.207], 0.067);
  }

  const rails = detail ? 12 : 6;
  for (const dir of signs) {
    f.surface(glass, rails, detail ? 6 : 3, (u, v) => win(dir, u * 2 - 1, v), { reverse: dir < 0 });
    if (detail) {
      for (const v of [0.019, 0.972]) {
        const path = Array.from({ length: rails + 1 }, (_, i) => win(dir, (2 * i) / rails - 1, v));
        seal(f, gasket, path, 0.024);
      }
      // Wipers lie on the actual curved glass, a little above its lower seal.
      for (const a of [-0.89, 0.035]) {
        seal(
          f,
          black,
          [
            ...Array.from({ length: 7 }, (_, i) =>
              win(dir, a + i * 0.108, 0.121 + (0.049 * i) / 6),
            ).map((p) => mad(p, [0, 0.67, dir], 0.009)),
          ],
          0.011,
        );
        seal(
          f,
          gasket,
          [win(dir, a + 0.45, 0.034), mad(win(dir, a + 0.212, 0.13), [0, 0.013, 0.013 * dir], 1)],
          0.013,
        );
      }
      for (const s of signs) {
        const start = dir > 0 ? cabFront + 0.094 : cabRear - 0.094;
        const seam = Array.from({ length: 12 }, (_, i) =>
          cap(start + ((dir * (end - 0.012) - start) * i) / 11, s * (0.832 + 0.007 * i)),
        );
        seal(f, gasket, seam, 0.005);
      }
    }
  }
  for (const s of signs) {
    const mid = compact ? -0.209 : -0.137;
    for (const [a, b] of [
      [-1, mid],
      [mid, 1],
    ]) {
      const curve = (u: number, v: number): V => {
        const lo = a === -1 ? span(-1, v) : a;
        const hi = b === 1 ? span(1, v) : b;
        return side(s, lo * (1 - u) + hi * u, v);
      };
      f.surface(glass, detail ? 7 : 3, detail ? 6 : 3, curve, { reverse: s > 0 });
    }
    const upright = (c: Paint, z: (v: number) => number, w: number, w2 = w, off = 0.006) => {
      f.surface(
        c,
        3,
        detail ? 6 : 3,
        (u, v) =>
          side(
            s,
            z(v) + (u - 0.5) * (w * (1 - v) + w2 * v),
            v,
            off + 0.013 * Math.sin(Math.PI * u),
          ),
        { reverse: s > 0 },
      );
    };
    upright(black, () => mid, 0.104, 0.138, 0.013);
    upright(paint, (v) => span(1, v) - 0.014, 0.103, 0.11);
    upright(paint, (v) => span(-1, v) + 0.066, 0.261, 0.236);
    for (const dir of signs) {
      const path = Array.from({ length: 8 }, (_, j) => win(dir, s, j / 7));
      seal(f, paint, path, dir > 0 ? 0.038 : 0.054);
      if (detail)
        seal(
          f,
          gasket,
          path.map(([x, y, z]) => [x * 0.933, y + 0.007, z]),
          0.013,
        );
    }
    const beltPath = Array.from({ length: 16 }, (_, j) =>
      side(s, cabRear + ((cabFront - cabRear) * j) / 15, 0, 0.006),
    );
    seal(f, gasket, beltPath, 0.023);
    if (detail) {
      seal(
        f,
        style === 'salvage' ? hub : chrome,
        beltPath.map(([x, y, z]) => [x + s * 0.024, y - 0.011, z]),
        0.007,
      );
      upright(black, (v) => span(-1, v) + 0.427 - 0.197 * v, 0.037, 0.037);
      const post = (z: number, t: number, off = 0.002): V => [
        s * (sideX(z, t) + off),
        0.208 + (shoulder(z) - 0.208) * t,
        z,
      ];
      // Door skins and seals follow both the flare and the curved belt line.
      for (const [x, lower, until] of [
        [0.808, 0.753, 0],
        [mid, mid + 0.018, 0],
        [-1.011, -0.731, 0.176],
      ]) {
        const path = Array.from({ length: 11 }, (_, i) => {
          const a = i / 10,
            t = 1 - (1 - until) * a;
          const q = post(x + ease(a) * (lower - x), t);
          q[1] = Math.max(q[1], archY(q[2]) + 0.009);
          return q;
        });
        seal(f, arch, path, 0.0055);
      }
      for (const z of [mid + 0.158, -0.844]) {
        const [x, y] = post(z, 0.827);
        f.block(black, [x, y, z], [0.021, 0.049, 0.206], 0.009);
        f.block(
          style === 'salvage' ? paint : rim,
          [x + s * 0.016, y + 0.009, z],
          [0.03, 0.026, 0.169],
          0.009,
        );
      }
      for (const h of [0.163, 0.675]) {
        const path = Array.from({ length: 17 }, (_, i) => post(-0.804 + (1.61 * i) / 16, h));
        seal(f, h > 0.5 ? paint : black, path, h > 0.5 ? 0.009 : 0.011);
      }
      if (s === 1) {
        f.block(hub, [0.883, 0.79, -1.338], [0.016, 0.13, 0.177], 0.007);
        f.block(paint, [0.893, 0.79, -1.338], [0.011, 0.119, 0.168], 0.004);
      }
      mirror(f, s, side(s, 0.672, 0.119));
    }
    if (taxi || police || style === 'staff') {
      const c: Paint = taxi ? black : police ? [0xbfc1b6, M.dye] : [0x9a3c52, M.dye];
      if (taxi) {
        const at = (z: number, h: number): V => [
          s * (sideX(z, h) + 0.009),
          0.208 + (shoulder(z) - 0.208) * h,
          z,
        ];
        for (let j = 0; j < (detail ? 24 : 12); j++) {
          const z = j * (detail ? 0.071 : 0.142) - 0.846;
          const h = 0.758 + 0.092 * (j % 2);
          f.face(
            c,
            [at(z, h), at(z + 0.069, h), at(z + 0.069, h + 0.094), at(z, h + 0.094)],
            [s, 0, 0],
          );
        }
      } else {
        f.surface(
          c,
          14,
          3,
          (u, v) => {
            const z = -0.827 + 1.655 * u,
              t = police ? 0.243 + v * 0.659 : 0.611 + v * 0.179;
            return [s * (sideX(z, t) + 0.007), 0.208 + (shoulder(z) - 0.208) * t, z];
          },
          { reverse: s > 0 },
        );
      }
    }
  }
  const top = (u: number, v: number): V => {
    const t = u * 2 - 1,
      z = roofRear + (roofFront - roofRear) * v;
    const sides = side(1, z, 1);
    return [
      sides[0] * t,
      sides[1] + 0.062 * (1 - t * t) + Math.sin(v * Math.PI) * 0.016,
      z + (2 * v - 1) * (1 - t * t) * 0.012,
    ];
  };
  f.surface(paint, rails, detail ? 7 : 3, top, { reverse: true });
  for (const s of signs) {
    const rail = Array.from({ length: 9 }, (_, i) => top(s < 0 ? 0 : 1, i / 8));
    seal(f, paint, rail, 0.034);
    if (detail)
      seal(
        f,
        black,
        rail.map(([x, y, z]) => [x - s * 0.044, y + 0.018, z]),
        0.011,
      );
    if (compact)
      seal(
        f,
        black,
        rail.map(([x, y, z], i) => [
          x - s * 0.105,
          y + 0.057 + 0.028 * Math.sin((i * Math.PI) / 8),
          z,
        ]),
        0.022,
      );
  }
  if (police) lightbar(f, roofY + 0.011, -0.214, true);
  if (taxi || style === 'staff') {
    f.block(black, [0, roofY + 0.019, -0.051], [0.568, 0.053, 0.27], 0.022);
    f.loft(
      taxi ? paint : [0x65244d, M.dye],
      [
        [roofY + 0.027, 0.267, 0.124, 0, -0.051, 0.33],
        [roofY + 0.167, 0.213, 0.078, 0, -0.051, 0.33],
      ],
      12,
    );
    for (const s of signs) {
      const y = roofY + 0.051;
      f.face(
        taxi ? diode : [0xcfa0a2, M.lamp],
        [
          [-0.207, y, -0.051 + s * 0.122],
          [0.207, y, -0.051 + s * 0.122],
          [0.183, y + 0.093, -0.051 + s * 0.091],
          [-0.183, y + 0.093, -0.051 + s * 0.091],
        ],
        [0, 0, s],
      );
      if (detail) {
        const paths = [
          [
            [-0.129, 0.12],
            [-0.073, 0.12],
          ],
          [
            [-0.101, 0.12],
            [-0.101, 0.063],
          ],
          [
            [-0.052, 0.065],
            [-0.033, 0.12],
            [-0.012, 0.065],
          ],
          [
            [-0.046, 0.084],
            [-0.018, 0.084],
          ],
          [
            [0.018, 0.12],
            [0.064, 0.065],
          ],
          [
            [0.017, 0.065],
            [0.063, 0.12],
          ],
          [
            [0.097, 0.12],
            [0.097, 0.065],
          ],
        ];
        for (const path of paths)
          seal(
            f,
            black,
            path.map(([x, k]) => [s * x, roofY + k, -0.051 + s * (0.145 - 0.33 * k)]),
            0.006,
          );
      }
    }
  }
  // The grille, lights and bumper seams share a rolled nose. Subdivide
  // the trim before bending it around the corner of the body.
  const fascia = (
    c: Paint,
    dir: number,
    a: number,
    b: number,
    lo: number,
    hi: number,
    depth: number,
    rise = 0,
    tip = 0,
  ) => {
    f.surface(
      c,
      detail ? 9 : 3,
      1,
      (u, v) => [a + (b - a) * u, lo + (hi - lo) * v + rise * u + tip * v * u, dir * (end + depth)],
      { reverse: dir < 0 },
    );
  };
  fascia(black, 1, -0.383, 0.383, 0.53, 0.753, 0.019);
  fascia(arch, 1, -0.52, 0.52, 0.316, 0.446, 0.049);
  fascia(rim, 1, -0.394, 0.394, 0.74, 0.759, 0.025);
  fascia(hub, 1, -0.393, 0.393, 0.513, 0.533, 0.024);
  if (detail) {
    for (let i = -2; i <= 2; i++)
      fascia(i === 2 ? rim : hub, 1, -0.351, 0.351, 0.623 + i * 0.041, 0.631 + i * 0.041, 0.025);
    for (let i = -5; i <= 5; i++)
      f.block(hub, [i * 0.085, 0.383, end + 0.054], [0.009, 0.119, 0.008]);
    f.block(chrome, [0, 0.649, end + 0.043], [0.114, 0.053, 0.021], 0.01);
    f.block(black, [0, 0.649, end + 0.055], [0.068, 0.018, 0.01]);
    plate(f, 1, 0.476, end + 0.058);
    plate(f, -1, 0.602, -end - 0.033);
    fascia(rim, -1, -0.425, 0.425, 0.734, 0.751, 0.024);
    fascia(black, -1, -0.729, 0.729, 0.781, 0.789, 0.022);
  }
  for (const s of signs) {
    const lens = (
      c: Paint,
      dir: number,
      a: number,
      b: number,
      lo: number,
      hi: number,
      d: number,
    ) => {
      f.surface(c, detail ? 8 : 3, 2, (u, v) => lampPoint(s, dir, a + (b - a) * u, v, lo, hi, d), {
        reverse: s !== dir,
      });
    };
    lens(gasket, 1, 0.367, 0.762, 0.511, 0.751, 0.025);
    lens(headlamp, 1, 0.379, 0.756, 0.531, 0.736, 0.033);
    lens(black, -1, 0.381, 0.748, 0.564, 0.797, 0.024);
    lens(marker, -1, 0.398, 0.739, 0.574, 0.786, 0.032);
    lens([0x761815, M.brake], -1, 0.4, 0.741, 0.571, 0.633, 0.038);
    lens(amber, 1, 0.698, 0.755, 0.53, 0.699, 0.043);
    lens(diode, 1, 0.391, 0.741, 0.716, 0.727, 0.043);
    lens([0xb8b2a1, M.glass], -1, 0.402, 0.515, 0.657, 0.722, 0.041);
    if (detail) {
      for (let j = 0; j < 2; j++) {
        const x = s * (0.469 + 0.143 * j);
        f.lathe(
          hub,
          [x, 0.627 + j * 0.024, end + 0.039],
          2,
          [
            [-0.014, 0.072],
            [0.002, 0.071],
            [0.008, 0.059],
          ],
          14,
        );
        f.lathe(
          [0xc7cece, M.glass],
          [x, 0.628 + j * 0.024, end + 0.048],
          2,
          [
            [-0.004, 0.055],
            [0.004, 0.046],
          ],
          12,
        );
        f.lathe(
          j ? diode : [0x737d78, M.glass],
          projector(s, j, 0.053),
          2,
          [
            [0.001, 0.035],
            [0.004, 0.029],
          ],
          10,
        );
        lens(
          j ? amber : [0xc02e25, M.brake],
          -1,
          0.542 + j * 0.09,
          0.623 + j * 0.09,
          0.654,
          0.724,
          0.044,
        );
      }
      for (let k = 0; k < 5; k++) {
        const y = 0.574 + k * 0.029;
        lens([0xc34c3b, M.brake], -1, 0.4, 0.742, y, y + 0.006, 0.055);
        lens([0xc3a778, M.glass], 1, 0.704, 0.751, y, y + 0.006, 0.053);
      }
      f.block(arch, [s * 0.656, 0.36, end + 0.046], [0.188, 0.089, 0.038], 0.016);
      f.lathe(
        headlamp,
        [s * 0.654, 0.365, end + 0.067],
        2,
        [
          [-0.012, 0.038],
          [0.007, 0.034],
        ],
        10,
      );
      f.block(marker, [s * 0.685, 0.356, -end - 0.047], [0.151, 0.028, 0.018], 0.008);
      // Repeaters sit on the fender rather than extending the lens through it.
      const z = 1.553,
        h = 0.721;
      f.block(
        amber,
        [s * (sideX(z, (h - 0.208) / (shoulder(z) - 0.208)) + 0.005), h, z],
        [0.018, 0.039, 0.087],
        0.008,
      );
    }
  }
  if (detail) {
    f.lathe(
      hub,
      [-0.588, 0.216, -1.848],
      2,
      [
        [-0.135, 0.044],
        [0.058, 0.043],
      ],
      12,
    );
    f.lathe(
      arch,
      [-0.588, 0.216, -1.848],
      2,
      [
        [-0.138, 0.036],
        [-0.133, 0.036],
      ],
      12,
    );
  }
  formPanels(style, f.g);
  return f.g;
}

/** Shape body, glazing, attached fittings and light origins together.
 * Pass model-space data once, before placement in the parking bay. */
export function formPanels(style: CarStyle, g: { pos: number[]; nor?: number[] }) {
  // Blend the body and all trim into the rolled front and rear flanks,
  // and pull the leading tips below the bonnet. Keep the wheel arches round.
  for (let i = 0; i < g.pos.length; i += 3) {
    const x = g.pos[i],
      z = g.pos[i + 2],
      s = Math.sign(z);
    const a = ease((Math.abs(x) - 0.18) / 0.76);
    const b = ease((Math.abs(z) - 1.645) / 0.221);
    g.pos[i + 2] -= s * a * b * (s > 0 ? 0.128 : 0.093);
    g.pos[i + 1] += (s > 0 ? 0.019 : -0.026) * b * a;
    const n = g.nor;
    if (!n) continue;
    const r = unit([
      n[i] +
        (s > 0 ? 0.156 : 0.109) *
          s *
          b *
          Math.sin(Math.PI * clamp((Math.abs(x) - 0.18) / 0.76)) *
          Math.sign(x) *
          n[i + 2],
      n[i + 1],
      n[i + 2],
    ]);
    n[i] = r[0];
    n[i + 1] = r[1];
    n[i + 2] = r[2];
  }
  if (style === 'salvage') {
    // Dented panels are continuous across all adjacent fittings.
    const p = g.pos;
    for (let i = 0; i < p.length; i += 3) {
      const x = p[i],
        y = p[i + 1],
        z = p[i + 2];
      const t = ease((z - 1.46) / 0.61) * ease((x + 0.34) / 1.12) * ease((y - 0.22) / 0.26);
      p[i + 2] -= t * 0.283;
      p[i + 1] += t * 0.122 * Math.sin(x * 11);
      p[i] -= t * 0.065;
    }
  }
  for (let i = 2; i < g.pos.length; i += 3) g.pos[i] *= 0.984;
}
