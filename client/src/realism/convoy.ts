// Dot's No. 9 and the two tenders. Parked traffic faces +Z. Bake the
// half turn into these meshes so the quest root remains in carPose space.
import type { VehicleKind } from '../../../shared/level';
import { VEHICLES } from '../../../shared/quests';
import { make, merge, trs, type Geo } from '../geo';
import { Forge, M, type Paint, type V, tau } from './forge';
import { letter } from './lettering';
import { commercial } from './haulage';

const metal: Paint = [0x77776b, M.steel],
  seal: Paint = [0x222321, M.rubber],
  caution: Paint = [0xd99832, M.dye],
  red: Paint = [0xb72e1c, M.dye],
  silver: Paint = [0xe6dfbf, M.dye],
  signal: Paint = [0xdd7730, M.brake];
const sides = [-1, 1];
const up: V = [0, 1, 0];

/** Folded flat with a vertical hinge. Keep legible from either direction. */
export function paddle() {
  const f = new Forge();
  for (const y of [-0.085, 0.085]) f.block(metal, [0, y, -0.109], [0.03, 0.037, 0.221], 0.009);
  f.lathe(
    metal,
    [0, 0, 0],
    1,
    [
      [-0.139, 0.033],
      [-0.12, 0.043],
      [0.12, 0.043],
      [0.139, 0.033],
    ],
    12,
  );
  for (const [r, x, p] of [
    [0.331, 0.017, metal],
    [0.321, 0.019, red],
    [0.307, 0.021, silver],
    [0.295, 0.023, red],
  ] as const) {
    for (const s of sides) {
      const ring = Array.from({ length: 8 }, (_, j): V => [
        s * x,
        r * Math.sin(((j + 0.5) * tau) / 8),
        -0.422 + r * Math.cos(((j + 0.5) * tau) / 8),
      ]);
      f.face(p, ring, [s, 0, 0]);
      if (s === 1)
        for (let i = 0; i < 8; i++) {
          const a = ring[i],
            b = ring[(i + 1) % 8];
          f.face(
            p,
            [a, b, [-x, b[1], b[2]], [-x, a[1], a[2]]],
            [0, a[1] + b[1], a[2] + b[2] + 0.844],
          );
        }
    }
  }
  for (const s of sides) {
    letter(f, silver, 'STOP', [s * 0.026, 0, -0.422], [0, 0, -s], up, 0.124, 0.184);
    for (const y of [-0.178, 0.178]) {
      f.lathe(
        seal,
        [0, y, -0.422],
        0,
        [
          [-0.032, 0.055],
          [0.032, 0.055],
        ],
        14,
      );
      f.lathe(
        [0xf33116, M.brake],
        [0, y, -0.422],
        0,
        [
          [-0.05, 0.037],
          [-0.033, 0.048],
          [0.033, 0.048],
          [0.05, 0.037],
        ],
        16,
      );
    }
  }
  return f.orient().g;
}

interface Pair {
  geo: Geo;
  y: number;
  z: number;
  r: number;
}
export function convoy(kind: VehicleKind) {
  const { len, wid } = VEHICLES[kind],
    bus = kind === 'bus',
    end = len * 0.5 - 0.172,
    w = bus ? 1.237 : 1.166;
  const fit = (g: Geo) =>
    make(g, undefined, trs(0, 0, 0, 0, Math.PI, 0, bus ? 0.957 : 0.962, 1, 1));
  const pairs: Pair[] = [];
  const shell = commercial(
    bus ? 'citybus' : 'relief',
    len,
    true,
    (g, y, z, r) => {
      pairs.push({ geo: pairs[0]?.geo ?? fit(g), y, z: -z, r });
    },
    true,
  );
  const f = new Forge(),
    hazard = new Forge(),
    brake = new Forge();
  // LED arrays behind the rear glazing, amber repeaters at wheel height.
  for (const s of sides) {
    const out = s * (w + 0.027),
      frontX = s * w * 0.892,
      frontY = bus ? 0.708 : 0.745;
    for (let i = -1; i <= 1; i++) {
      hazard.block(
        0xffae33,
        [frontX, frontY + 0.035 * i, end + 0.085],
        [0.039, 0.025, 0.01],
        0.003,
      );
      const rx = bus ? 1.061 : 1.108;
      hazard.block(
        0xff9b24,
        [s * rx, (bus ? 1.276 : 0.669) + i * 0.032, -end - 0.098],
        [bus ? 0.108 : 0.067, 0.024, 0.009],
        0.004,
      );
      for (let k = 0; k < 2; k++)
        brake.block(
          0xff3922,
          [
            s * (bus ? rx : 0.93 + k * 0.076),
            (bus ? 0.916 + k * 0.18 : 0.673) + i * 0.033,
            -end - 0.099,
          ],
          [bus ? 0.11 : 0.064, 0.026, 0.009],
          0.003,
        );
    }
    for (const z of [end - 0.526, bus ? -end + 0.353 : 1.362]) {
      const y = bus ? 1.238 : 1.019;
      f.block(seal, [out, y, z], [0.042, 0.097, 0.192], 0.016);
      f.block(signal, [out + s * 0.023, y, z], [0.016, 0.072, 0.161], 0.007);
      for (const a of [-0.049, 0, 0.049])
        hazard.block(0xffb544, [out + s * 0.032, y, z + a], [0.009, 0.054, 0.034], 0.004);
    }
    // High visibility panels, mitred around the rear centreline.
    const y = bus ? 0.883 : 1.24;
    f.block(silver, [s * 0.431, y, -end - 0.057], [0.801, 0.16, 0.022], 0.01);
    for (let i = 0; i < 5; i++) {
      const x = s * (i * 0.148 + 0.045);
      f.face(
        red,
        [
          [x, y + 0.08, -end - 0.071],
          [x + s * 0.073, y + 0.08, -end - 0.071],
          [x + s * 0.16, y - 0.08, -end - 0.071],
          [x + s * 0.087, y - 0.08, -end - 0.071],
        ],
        [0, 0, -1],
      );
    }
    if (bus) {
      // Route badge and evacuation plates under the glass.
      for (const j of [-1, 1]) {
        const z = j * (end - 0.514);
        for (const a of [-1, 1])
          f.block([0x343631, M.trim], [out, 0.601 + a * 0.127, z], [0.025, 0.028, 0.502], 0.01);
        f.block([0x273331, M.dye], [out, 0.601, z], [0.018, 0.244, 0.471], 0.008);
        letter(f, silver, '09', [out + 0.014 * s, 0.604, z], [0, 0, -s], up, 0.151);
      }
      for (const dir of [-1, 1]) {
        const z = dir === 1 ? end - 0.171 : -end - 0.028;
        f.block(seal, [s * 0.969, 2.543, z], [0.326, 0.171, 0.093], 0.041);
        for (const a of [-1, 1]) {
          const x = s * (0.969 + a * 0.071);
          f.lathe(
            a === 1 ? signal : [0x8c2318, M.brake],
            [x, 2.543, z],
            2,
            [
              [-0.059, 0.056],
              [0.059, 0.056],
            ],
            16,
          );
          const lamp = a === 1 ? hazard : brake;
          lamp.lathe(
            a === 1 ? 0xffb440 : 0xff3428,
            [x, 2.543, z + dir * 0.06],
            2,
            [
              [-0.005, 0.053],
              [0.005, 0.053],
            ],
            16,
          );
        }
      }
    } else {
      // Lapped, strapped rear flap over the canopy.
      for (let j = 0; j < 2; j++)
        f.block(metal, [s * 0.964, 1.263 + j * 0.94, -end - 0.075], [0.071, 0.138, 0.061], 0.014);
      f.tube(
        [0x5d5844, M.canvas],
        [
          [s * 0.963, 1.26, -end - 0.104],
          [s * 0.916, 1.74, -end - 0.091],
          [s * 0.962, 2.214, -end - 0.101],
        ],
        0.029,
        7,
      );
    }
  }
  if (bus) {
    f.block(seal, [0, 2.522, -end - 0.008], [1.39, 0.265, 0.105], 0.046);
    letter(f, [0xffbd64, M.lamp], '09   EVAC', [0, 2.529, -end - 0.071], [-1, 0, 0], up, 0.143);
    for (const x of [-0.83, 0.83])
      f.block(seal, [x, 1.537, -end - 0.078], [0.225, 0.035, 0.041], 0.015);
    f.block(metal, [w + 0.012, 1.506, end - 1.836], [0.073, 0.32, 0.14], 0.021);
    for (const k of [-1, 1])
      f.block(seal, [w + 0.037, 1.506 + k * 0.107, end - 1.836], [0.058, 0.063, 0.122], 0.012);
  } else {
    f.surface(
      [0x555a41, M.canvas],
      24,
      8,
      (u, v) => [
        (u - 0.5) * 1.73,
        1.48 + v * 1.115 - 0.06 * Math.sin(u * Math.PI) * (1 - v),
        -end - 0.055 - (0.014 * Math.sin(u * 23 + v) + 0.009 * Math.cos(u * 41)) * (1 - v),
      ],
      { reverse: true },
    );
    f.block([0x3c4339, M.canvas], [0, 2.043, -end - 0.094], [1.388, 0.318, 0.032], 0.013);
    letter(f, silver, 'KEEP BACK', [0, 2.049, -end - 0.119], [-1, 0, 0], up, 0.135);
  }
  f.lathe(
    metal,
    [-0.83, 0.333, -end],
    2,
    [
      [-0.121, 0.066],
      [0.475, 0.062],
    ],
    12,
  );
  f.lathe(
    seal,
    [-0.83, 0.333, -end - 0.122],
    2,
    [
      [-0.002, 0.057],
      [0.002, 0.057],
    ],
    12,
  );
  const body = merge([shell, f.orient().g]);
  // The truck's fabric crown compresses to fit the three metre ceiling.
  if (!bus)
    for (let i = 1; i < body.pos.length; i += 3)
      if (body.pos[i] > 2.615) body.pos[i] = 2.615 + (body.pos[i] - 2.615) * 0.728;
  // Ambient contact pad with a dense patch under each tyre. A moving
  // vehicle cannot be included in the chapter's static visibility bake.
  const shade = new Forge();
  const pad = (x: number, z: number, rx: number, rz: number, k: number, round: number) => {
    const exp = (x: number) => Math.sign(x) * Math.pow(Math.abs(x), round);
    shade.surface(
      (_u, v) => [0x07090c, Math.round(k * (1 - v * v * (3 - 2 * v)))],
      28,
      6,
      (u, v) => [
        x + exp(Math.cos(tau * u)) * rx * (0.105 + 0.895 * v),
        0.021,
        z + exp(Math.sin(tau * u)) * rz * (0.105 + 0.895 * v),
      ],
      { loop: true },
    );
    shade.face(
      [0x07090c, k],
      Array.from({ length: 28 }, (_, i) => shade.get(shade.g.pos.length / 3 - 28 * 7 + i)),
      up,
    );
  };
  pad(0, 0, wid * 0.718, len * 0.619, 171, 0.411);
  for (const a of pairs)
    for (const s of sides) pad(s * (wid * 0.5 - 0.197), a.z, 0.44, 0.637, 186, 0.81);
  return {
    body: fit(body),
    hazard: fit(hazard.g),
    brake: fit(brake.g),
    pairs,
    shade: shade.orient().g,
  };
}
