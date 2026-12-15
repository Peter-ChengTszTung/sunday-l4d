import {
  ornament,
  settle,
  Construction,
  coated,
  furnish,
  form,
  spec,
  type Placement,
} from './surfaces';
import { nickel, brushed, pitch, profile } from './joinery';
import { M, type Paint, type V, samplePath, unit, mixPaint } from '../realism/forge';
import { ink, iron, graphite, brass, rub, paper, sides } from '../realism/supply';
import { machined, oxide } from '../realism/workshop';
import { steel } from '../realism/garments';

const { sin, cos, abs, floor, PI } = Math;

// Roof equipment. Hard mechanical details have separate LOD budgets
// from the ducts and flashing shared by both roof and ward machines.
const dark = oxide(0x282c29),
  silver = machined(0xa3aba8),
  rust = oxide(0x7b4832);
const tau = 2 * PI;
function fan(f: Construction, x: number, y: number) {
  const n = f.near ? 38 : 14;
  f.lathe(
    dark,
    [x, y, 0],
    1,
    [
      [0, 0.352],
      [0.023, 0.348],
      [0.046, 0.34],
    ],
    n,
  );
  f.lathe(
    iron,
    [x, y, 0],
    1,
    [
      [0.012, 0.366],
      [0.029, 0.364],
      [0.093, 0.344],
      [0.102, 0.345],
      [0.103, 0.328],
      [0.084, 0.316],
      [0.046, 0.314],
      [0.023, 0.313],
    ],
    n,
    false,
  );
  f.lathe(
    shadowMetal,
    [x, y, 0],
    1,
    [
      [0.04, 0.073],
      [0.076, 0.072],
      [0.097, 0.049],
      [0.099, 0.027],
    ],
    n,
  );
  const blade: Paint = [0x656954, x === 0 ? M.fan : M.twins];
  for (let i = 0; i < 5; i++) {
    const u0 = (tau * i) / 5;
    const at = (u: number, v: number): V => {
      const a = u0 + u * (0.614 + 0.31 * v) - 0.731 * v;
      const r = 0.068 + v * (0.241 - 0.019 * abs(2 * u - 1) ** 3);
      return [x + r * sin(a), y + 0.063 + 0.034 * (u - 0.5) + 0.011 * sin(v * PI), r * cos(a)];
    };
    f.surface(blade, f.near ? 6 : 2, f.near ? 8 : 3, at, { reverse: true });
  }
  if (!f.near) return;
  for (let i = 0; i < 8; i++) {
    const a = (i * tau) / 8;
    const r = (d: number, h: number): V => [x + d * sin(a), y + h, d * cos(a)];
    f.tube(dark, [r(0.012, 0.118), r(0.307, 0.122), r(0.34, 0.105)], 0.0037, 6);
    f.pin(brushed, x + 0.346 * sin(a), y + 0.104, 0.346 * cos(a), 0.009, 1);
  }
  for (let i = 0; i < 10; i++) {
    const d = 0.041 + 0.031 * i;
    f.lathe(
      silver,
      [x, y + 0.117, 0],
      1,
      [
        [0, d - 0.002],
        [0.0027, d],
        [0.001, d + 0.002],
        [-0.002, d],
      ],
      n,
      false,
      true,
    );
  }
  f.lathe(
    pitch,
    [x, y + 0.119, 0],
    1,
    [
      [0, 0.043],
      [0.006, 0.047],
      [0.012, 0.041],
    ],
    n,
  );
  f.pin(brushed, x, y + 0.134, 0, 0.012, 1);
}
const shadowMetal = steel(0x313638);

function boot(f: Construction, x: number, z: number, w: number, d: number) {
  f.block(rub, [x, 0.014, z], [w, 0.028, d], 0.006);
  f.block(oxide(0x555752), [x, 0.041, z], [w - 0.071, 0.031, d - 0.071], 0.006);
  for (const s of sides)
    for (const t of sides) {
      f.lathe(
        nickel,
        [x + s * (w * 0.5 - 0.059), 0.056, z + t * (d * 0.5 - 0.059)],
        1,
        [
          [0, 0.014],
          [0.011, 0.015],
          [0.015, 0.013],
        ],
        6,
      );
    }
}

function machine(f: Construction, pair: boolean) {
  const w = pair ? 1.824 : 1.066;
  const h = pair ? 0.918 : 0.81;
  const c = coated();
  for (const s of sides) {
    const x = s * (w * 0.5 - 0.138);
    f.block(dark, [x, 0.049, 0], [0.122, 0.098, 0.804], 0.008);
    for (const q of sides) f.block(iron, [x, 0.093, 0.316 * q], [0.131, 0.045, 0.141], 0.006);
  }
  f.block(dark, [0, 0.121, 0], [w - 0.021, 0.051, 0.845], 0.009);
  f.block(coated(0.647), [0, 0.164, 0], [w, 0.057, 0.862], 0.009);
  f.block(c, [0, (h + 0.181) * 0.5, 0], [w - 0.034, h - 0.181, 0.842], 0.011);
  f.block(coated(1.031), [0, h - 0.027, 0], [w, 0.054, 0.879], 0.009);
  for (const s of sides) {
    for (const t of sides)
      f.block(
        coated(0.89),
        [s * (w * 0.5 - 0.045), (h + 0.128) * 0.5, t * 0.405],
        [0.066, h - 0.213, 0.061],
        0.011,
      );
    const p = new Construction(f.near, {});
    const width = w - 0.365;
    p.vents(-0.107, (0.171 + h) * 0.5, 0, width, h - 0.301, 22, oxide(0x464945));
    if (f.near) {
      const count = floor(width / 0.084);
      for (let i = 0; i <= count; i++)
        p.block(
          brushed,
          [-0.107 + width * (i / count - 0.5), (0.171 + h) * 0.5, 0.016],
          [0.005, h - 0.274, 0.006],
        );
    }
    const r = width * 0.5 + 0.019;
    for (const q of sides) {
      p.block(c, [-0.107 + q * r, (h + 0.171) * 0.5, 0.007], [0.053, h - 0.281, 0.027], 0.006);
      if (f.near)
        for (const dy of [0.281, h - 0.121]) p.pin(nickel, -0.107 + q * r, dy, 0.023, 0.007);
    }
    f.put(p.g, [0, 0, s * 0.425], s === 1 ? 0 : PI);
    const fins = new Construction(f.near, {});
    fins.vents(0, (h + 0.171) * 0.5, 0, 0.682, h - 0.336, 19, graphite);
    fins.block(nickel, [0, (h + 0.171) * 0.5, 0.014], [0.027, h - 0.312, 0.027], 0.005);
    f.put(fins.g, [s * (w * 0.5 - 0.012), 0, 0], s * PI * 0.5);
  }
  const x = 0.5 * w - 0.158;
  f.block(coated(0.912), [x, 0.547, 0.436], [0.197, 0.339, 0.04], 0.003);
  if (f.near) {
    f.serial(x, h - 0.192, 0.46);
    f.stamp(paper(0xc4923b), x, 0.418, 0.459, 0.156, 0.072);
    f.print(pitch, '410A', x, 0.421, 0.461, 0.024);
    f.pin(iron, x, 0.571, 0.458, 0.011);
  }
  for (const spot of pair ? [-0.438, 0.438] : [0]) fan(f, spot, h);
  f.cord(
    graphite,
    [
      [x - 0.032, 0.318, 0.406],
      [x - 0.036, 0.318, 0.502],
      [x - 0.038, 0.283, 0.552],
      [x - 0.027, 0.191, 0.561],
      [x - 0.018, 0.111, 0.538],
      [x + 0.049, 0.066, 0.427],
      [x + 0.079, 0.064, 0.181],
    ],
    0.021,
  );
  f.cord(
    rust,
    [
      [x + 0.04, 0.29, 0.42],
      [x + 0.039, 0.29, 0.495],
      [x + 0.04, 0.251, 0.526],
      [x + 0.051, 0.169, 0.516],
      [x + 0.081, 0.121, 0.467],
      [x + 0.09, 0.103, 0.372],
      [x + 0.09, 0.103, 0.291],
    ],
    0.013,
  );
  f.block(iron, [x, 0.305, 0.455], [0.171, 0.113, 0.061], 0.006);
}

function extractor(f: Construction, round: boolean) {
  boot(f, 0, 0, 0.522, 0.522);
  const n = f.near ? 36 : 12;
  f.lathe(
    coated(0.952),
    [0, 0.042, 0],
    1,
    [
      [0, 0.163],
      [0.069, 0.191],
      [0.12, 0.164],
      [0.352, 0.153],
      [0.38, 0.19],
      [0.46, 0.184],
    ],
    n,
  );
  for (const y of [0.201, 0.428, 0.476])
    f.lathe(
      iron,
      [0, y, 0],
      1,
      [
        [0, y > 0.4 ? 0.192 : 0.173],
        [0.012, y > 0.4 ? 0.192 : 0.173],
      ],
      n,
    );
  if (round) {
    f.lathe(
      dark,
      [0, 0.472, 0],
      1,
      [
        [0, 0.144],
        [0.171, 0.124],
      ],
      n,
    );
    f.lathe(
      coated(),
      [0, 0.473, 0],
      1,
      [
        [0.061, 0.271],
        [0.07, 0.279],
        [0.09, 0.279],
        [0.096, 0.269],
        [0.107, 0.256],
        [0.14, 0.238],
        [0.172, 0.201],
        [0.206, 0.132],
        [0.221, 0.031],
      ],
      n,
    );
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4;
      f.tube(
        silver,
        [
          [sin(a) * 0.143, 0.478, cos(a) * 0.143],
          [sin(a) * 0.177, 0.533, cos(a) * 0.177],
          [sin(a) * 0.179, 0.571, cos(a) * 0.179],
        ],
        0.0065,
        f.near ? 7 : 4,
      );
    }
    f.lathe(
      silver,
      [0, 0.686, 0],
      1,
      [
        [0, 0.034],
        [0.006, 0.039],
        [0.013, 0.029],
      ],
      n,
    );
    f.pin(shadowMetal, 0, 0.702, 0, 0.012, 1);
  } else {
    f.block(dark, [0, 0.592, 0], [0.428, 0.211, 0.428], 0.008);
    for (let j = 0; j < 4; j++) {
      const m = new Construction(f.near, {});
      m.vents(0, 0.59, 0, 0.418, 0.201, 6, coated(0.86));
      f.put(m.g, [sin(j * PI * 0.5) * 0.214, 0, cos(j * PI * 0.5) * 0.214], j * PI * 0.5);
    }
    f.block(coated(1.04), [0, 0.706, 0], [0.493, 0.041, 0.493], 0.01);
  }
}
function collar(f: Construction) {
  boot(f, 0, 0, 0.372, 0.372);
  const n = f.near ? 25 : 9;
  f.lathe(
    iron,
    [0, 0, 0],
    1,
    [
      [0.054, 0.111],
      [0.091, 0.114],
      [0.13, 0.092],
    ],
    n,
  );
  const bend = (a: number, v: number): V => [
    0.087 * sin(a),
    0.678 + (0.202 + 0.087 * cos(a)) * sin(v),
    0.2 - (0.202 + 0.087 * cos(a)) * cos(v),
  ];
  f.lathe(
    coated(),
    [0, 0, -0.002],
    1,
    [
      [0.098, 0.087],
      [0.68, 0.087],
    ],
    n,
  );
  f.surface(coated(), n, f.near ? 21 : 8, (u, v) => bend(tau * u, 2.47 * v), {
    loop: true,
    reverse: true,
  });
  for (const y of [0.158, 0.539, 0.622])
    f.lathe(
      y > 0.6 ? iron : brushed,
      [0, y, -0.002],
      1,
      [
        [0, 0.094],
        [0.019, 0.094],
      ],
      n,
    );
  for (const v of [0.47, 1.03, 1.678, 2.431]) {
    const points = Array.from({ length: n + 1 }, (_, i) => bend((tau * i) / n, v));
    f.tube(v > 2 ? iron : coated(0.8), points, 0.006, f.near ? 6 : 3, false);
  }
  f.face(
    rub,
    Array.from({ length: n }, (_, i) => bend((tau * i) / n, 2.455)),
    [0, -1, 0.6],
  );
}
function fusebox(f: Construction) {
  for (const s of sides) {
    f.block(graphite, [0.261 * s, 0.021, 0], [0.143, 0.042, 0.255], 0.008);
    f.block(iron, [0.261 * s, 0.23, 0], [0.063, 0.431, 0.069], 0.007);
    for (const t of sides) f.pin(brass, 0.261 * s, 0.048, t * 0.093, 0.013, 1);
  }
  f.block(dark, [0, 0.578, 0], [0.695, 0.601, 0.337], 0.011);
  f.block(coated(0.87), [0, 0.571, -0.012], [0.708, 0.586, 0.314], 0.009);
  f.block(coated(), [0, 0.574, 0.163], [0.669, 0.543, 0.051], 0.009);
  f.block(coated(1.091), [0, 0.884, 0], [0.776, 0.056, 0.407], 0.008);
  f.block(brushed, [0, 0.866, 0.206], [0.778, 0.027, 0.011], 0.003);
  f.vents(-0.137, 0.42, 0.19, 0.299, 0.114, 5, coated(0.88));
  for (const y of [0.413, 0.751]) f.block(nickel, [-0.328, y, 0.184], [0.028, 0.079, 0.031], 0.006);
  f.block(graphite, [0.246, 0.592, 0.191], [0.047, 0.191, 0.033], 0.01);
  f.block(nickel, [0.247, 0.62, 0.21], [0.023, 0.089, 0.021], 0.006);
  f.pin(brass, 0.247, 0.553, 0.208, 0.014);
  f.serial(0.114, 0.789, 0.191);
  f.stamp(paper(0xd8a33c), -0.177, 0.673, 0.192, 0.174, 0.167);
  f.face(
    ink,
    [
      [-0.175, 0.743, 0.193],
      [-0.243, 0.616, 0.193],
      [-0.109, 0.616, 0.193],
    ],
    [0, 0, 1],
  );
  f.face(
    paper(0xd8a33c),
    [
      [-0.175, 0.728, 0.194],
      [-0.231, 0.623, 0.194],
      [-0.121, 0.623, 0.194],
    ],
    [0, 0, 1],
  );
  f.face(
    ink,
    [
      [-0.165, 0.704, 0.195],
      [-0.188, 0.664, 0.195],
      [-0.168, 0.665, 0.195],
    ],
    [0, 0, 1],
  );
  f.face(
    ink,
    [
      [-0.186, 0.629, 0.195],
      [-0.165, 0.673, 0.195],
      [-0.179, 0.672, 0.195],
    ],
    [0, 0, 1],
  );
  for (let i = 0; i < 3; i++) {
    const x = 0.171 - i * 0.071;
    f.lathe(
      iron,
      [x, 0.249, 0],
      1,
      [
        [0, 0.029],
        [0.041, 0.031],
      ],
      8,
    );
    f.cord(
      i ? graphite : rub,
      [
        [x, 0.28, 0],
        [x, 0.211, 0],
        [x, 0.143, -0.061],
        [x, 0.094, -0.171],
        [x + 0.094, 0.023, -0.228 - i * 0.057],
        [0.416, 0.022, -0.247 - i * 0.066],
        [0.727, 0.022, -0.238 - i * 0.068],
      ],
      0.021,
    );
  }
  settle(f);
}
export const rooftop = [
  ornament('condenser', 1.27, 0.96, 1.26, 10, (f) => machine(f, false)),
  ornament('chiller', 1.94, 1.094, 1.27, 10, (f) => machine(f, true)),
  ornament('extractor', 0.61, 0.756, 0.616, 7, (f) => extractor(f, true)),
  ornament('airbox', 0.61, 0.756, 0.616, 7, (f) => extractor(f, false)),
  ornament('gooseneck', 0.482, 1, 0.997, 8, collar),
  ornament('disconnect', 1.57, 0.99, 0.899, 8, fusebox),
];

// Packaged roof plant. The blade pivot must stay on the local Y axis.
// Spread the shroud in the horizontal plane while keeping its height
// inside the gameplay cover. A return elbow fills the remaining bay.
function elbow(f: Construction, x: number, d: number) {
  const w = Math.min(0.881, d * 0.431);
  boot(f, x + 0.533, 0, 0.792, w + 0.262);
  f.block(dark, [x + 0.533, 0.108, 0], [0.679, 0.137, w + 0.132], 0.017);
  const g = new Construction(f.near, {});
  const folded = machined(0x929893);
  const h: [number, number][] = [
    [0.572, -0.014],
    [0.572, 0.124],
    [0.506, 0.227],
    [0.143, 0.227],
    [0.143, 0.819],
    [0.771, 0.819],
  ];
  for (let i = 1; i <= 7; i++) {
    const a = (i * PI) / 14;
    h.push([0.771 + 0.336 * sin(a), 0.483 + 0.336 * cos(a)]);
  }
  h.push([1.107, -0.014]);
  profile(g, folded, steel(0x717a77), 0, w, h);
  for (let s of sides) {
    const a = s * (w * 0.5 - 0.013);
    g.tube(
      brushed,
      h.slice(5).map(([y, z]): V => [a, y, z]),
      0.016,
      7,
    );
    g.block(iron, [a, 0.392, 0.514], [0.028, 0.546, 0.042], 0.007);
  }
  g.block(iron, [0, 0.31, 0.521], [w + 0.049, 0.039, 0.637], 0.009);
  g.block(shadowMetal, [0, 0.821, 0.032], [w + 0.076, 0.614, 0.072], 0.012);
  g.block(brushed, [0, 0.841, 0.071], [w + 0.039, 0.578, 0.041], 0.009);
  f.put(g.g, [x, 0, 0], PI / 2);
}
function exchanger(f: Construction, L: number, D: number) {
  const duct = L > 2,
    w = L - (duct ? 1.407 : 0.568),
    d = D - 0.613,
    offset = duct ? -0.338 : 0;
  const h = 1.207,
    top = h + 0.016;
  const radius = Math.min(offset + w / 2 - 0.061, d * 0.5 - 0.087, 1.372);
  for (let s of sides) {
    const z = s * (d * 0.5 - 0.172);
    f.block(dark, [offset, 0.0665, z], [w + 0.085, 0.132, 0.241], 0.016);
    f.block(iron, [offset, 0.132, z], [w + 0.047, 0.07, 0.277], 0.017);
    f.block(
      shadowMetal,
      [offset + s * (w * 0.5 - 0.156), 0.088, 0],
      [0.144, 0.091, d - 0.084],
      0.009,
    );
  }
  f.block(dark, [offset, 0.673, 0], [w - 0.061, 1.013, d - 0.057], 0.039);
  f.block(coated(0.829), [offset, 0.197, 0], [w + 0.024, 0.103, d + 0.017], 0.016);
  f.block(coated(), [offset, h - 0.063, 0], [w + 0.046, 0.126, d + 0.044], 0.018);
  f.block(coated(1.035), [offset, top - 0.019, 0], [w, 0.038, d], 0.007);
  // Segment grilles in narrow bays with corner stiles and deep returns.
  function bank(width: number) {
    const g = new Construction(f.near, {});
    const N = Math.max(1, Math.round(width / 1.126)),
      span = width / N;
    g.block(iron, [0, 0.65, 0], [width - 0.019, 0.91, 0.061]);
    for (let i = 0; i < N; i++) {
      const x = (i + 0.5 - N * 0.5) * span;
      g.vents(x, 0.665, 0.033, span - 0.076, 0.767, 19, oxide(0x666f69));
      if (f.near) {
        const count = Math.max(6, Math.round(span / 0.084));
        for (let j = 1; j < count; j++)
          g.block(
            shadowMetal,
            [x + (span - 0.057) * (j / count - 0.5), 0.669, 0.049],
            [0.006, 0.763, 0.019],
          );
      }
    }
    for (let i = 0; i <= N; i++) {
      const x = (width - 0.046) * (i / N - 0.5);
      g.block(coated(0.943), [x, 0.666, 0.047], [0.064, 0.872, 0.064], 0.013);
      if (f.near) for (let y of [0.297, 1.038]) g.pin(nickel, x, y, 0.081, 0.012);
    }
    for (let s of sides)
      g.block(coated(), [0, 0.672 + 0.405 * s, 0.033], [width, 0.057, 0.104], 0.013);
    return g.g;
  }
  const wall = bank(w),
    end = bank(d);
  for (let s of sides) {
    f.put(wall, [offset, 0, s * d * 0.5], s < 0 ? PI : 0);
    f.put(end, [offset + s * w * 0.5, 0, 0], (s * PI) / 2);
  }
  const fanUnit = new Construction(f.near, {});
  fan(fanUnit, 0, -0.008);
  const scale = radius / 0.366;
  f.place(
    fanUnit.g,
    ([x, y, z]) => [x * scale, top + y * 1.246, z * scale],
    ([x, y, z]) => unit([x / scale, y / 1.246, z / scale]),
  );
  if (duct) elbow(f, offset + w * 0.5, d);
  // Rainproof disconnect with a flexible power conduit.
  const c = new Construction(f.near, {});
  c.block(iron, [0, 0.77, -0.013], [0.558, 0.694, 0.136], 0.018);
  c.block(coated(0.709), [0, 0.759, 0.051], [0.531, 0.637, 0.139], 0.036);
  c.block(coated(1.053), [0, 0.777, 0.114], [0.512, 0.616, 0.058], 0.021);
  c.block(coated(), [0, 1.079, 0.069], [0.578, 0.043, 0.203], 0.012);
  c.serial(0, 0.956, 0.148);
  c.vents(-0.044, 0.604, 0.144, 0.29, 0.108, 4, iron);
  c.block(pitch, [0.167, 0.727, 0.153], [0.044, 0.129, 0.033], 0.008);
  c.pin(brass, 0.167, 0.774, 0.176, 0.012);
  c.face(
    [0xe3ac3b, M.tape],
    [
      [-0.117, 0.723, 0.148],
      [0.063, 0.723, 0.148],
      [-0.027, 0.875, 0.148],
    ],
    [0, 0, 1],
  );
  c.contour(
    ink,
    [
      [-0.032, 0.845, 0.15],
      [0.007, 0.845, 0.15],
      [-0.029, 0.803, 0.15],
      [-0.008, 0.803, 0.15],
      [-0.06, 0.741, 0.15],
      [-0.037, 0.788, 0.15],
      [-0.058, 0.788, 0.15],
    ],
    [0, 0, 1],
  );
  c.tube(
    rub,
    samplePath(
      [
        [-0.126, 0.493, 0.079],
        [-0.142, 0.29, 0.109],
        [-0.012, 0.156, 0.123],
        [0.282, 0.113, 0.061],
        [0.426, 0.198, -0.132],
      ],
      f.near ? 5 : 2,
    ),
    0.026,
    f.near ? 11 : 6,
  );
  f.put(c.g, [offset - w * 0.5 - 0.054, 0, 0], -PI / 2);
  if (f.near && duct) {
    const x = offset - w * 0.5 + 0.247;
    f.block(coated(0.786), [x, h + 0.013, 0], [0.317, 0.043, d - 0.219], 0.024);
    for (let z of [-0.28, -0.14, 0, 0.14, 0.28])
      f.block(shadowMetal, [x, h + 0.037, z], [0.252, 0.018, 0.031], 0.006);
  }
  settle(f);
  f.orient();
}
const sizes = [
  [2, 2],
  [4, 2],
  [4, 4],
  [6, 4],
];
export const airHandlers = sizes.map(([w, d]) =>
  spec(
    'climate-' + w + '-' + d,
    ['gen'],
    {},
    15,
    form('roof', [0, 0.7005, 0], [w, 1.401, d], (f) => exchanger(f, w, d)),
  ),
);
export function climate(a: Placement) {
  const { p } = a;
  if (p.type !== 'gen' || p.look !== 'hvac') return false;
  const i = sizes.findIndex(([w, d]) => w === a.len && d === a.wid);
  if (i < 0) return false;
  a.yaw = p.rot ?? (p.d > p.w ? PI / 2 : 0);
  furnish(a, airHandlers[i], mixPaint(p.color ?? 0x929fa1, 0x797c72, 0.547));
  return true;
}
