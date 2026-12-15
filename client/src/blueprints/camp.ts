import {
  spec,
  form,
  Construction,
  furnish,
  coated,
  glass,
  timber,
  type Placement,
} from './surfaces';
import { nickel, brushed, pitch } from './joinery';
import { M, tint, mixPaint, add, mix, type Point, type Paint, type V } from '../realism/forge';
import { ink, iron, brass, rub, paper, chalk, plastic, sides } from '../realism/supply';

import { canvas, weave, seam } from '../realism/garments';

import { linen } from './bedding';

const { sin, cos, PI, pow, ceil, max, round } = Math;
const white = canvas(0xdacead),
  basin = canvas(0x3a3e35),
  tape = canvas(0x252727),
  rope = canvas(0x736351),
  flash = canvas(0xb54227),
  mesh = weave(0x344043);
function cord(f: Construction, p: Point, q: Point) {
  const [x, , z] = q;
  const tip: V = [x, 0.115, z];
  f.tube(iron, [[x, 0.017, z], tip, [x * 0.983, 0.129, z * 0.98]], 0.016, f.near ? 8 : 4);
  f.tube(rope, [p, tip], 0.006, f.near ? 6 : 4);
  if (f.near) {
    const u = mix(p, tip, 0.713);
    f.block(plastic(0x9c3e1c), u, [0.046, 0.087, 0.035], 0.009);
    f.tube(twine, [u, [x, 0.092, z]], 0.005, 5);
  }
}
const twine = canvas(0xd2ccb2);

// Integrated groundsheet and fly. The lower wall tapers slowly up to
// shoulder height, then three gored panels carry the arc over the ridge.
function scout(f: Construction, run: number, medic = false, low = false) {
  const r = low ? 0.786 : 1.71,
    b = run * 0.5 - 0.43;
  const h = low ? 2.386 : medic ? 2.545 : 2.474;
  const edge = low ? 0.91 : medic ? 1.782 : 1.279;
  const e = edge / h;
  const n = f.near ? 28 : 11;
  const curve = (v: number) => {
    if (v < e) return r * (1 - (0.089 * v) / e);
    const t = (v - e) / (1 - e);
    return r * (0.911 - pow(t, medic ? 1.47 : 2.07) * 0.88);
  };
  const count = ceil(run / 2);
  const offset = (u: number, v: number) => sin(u * PI) * sin(v * PI);
  const radius = (u: number, v: number) =>
    curve(v) +
    sin(PI * ((u * count) % 1)) * (0.017 + 0.032 * sin(v * PI)) +
    sin(PI * u) * (0.011 * sin(u * 68 + v * 6) + 0.012 * sin(v * 26 + u * 14)) * pow(1 - v, 0.7);
  const front = (u: number, v: number) =>
    b +
    offset(u, v) * (0.048 + 0.014 * sin(u * 48 - 0.31 * cos(v * 3)) + 0.018 * cos(12 * v + 22 * u));
  const side = (s: number, u: number, v: number): V => [s * radius(u, v), v * h, (u * 2 - 1) * b];
  const wall = (s: number, u: number, v: number): V => [
    s * curve(v) * (u * 2 - 1),
    h * v,
    s * front(u, v),
  ];
  for (const s of sides) {
    const bands = medic ? [0, 0.071, 0.652, 0.72, 1] : [0, 0.071, 1];
    for (let j = 1; j < bands.length; j++) {
      const lo = bands[j - 1],
        hi = bands[j];
      const rows = max(1, round((hi - lo) * n));
      const dye = j === 1 ? basin : medic && j === 3 ? flash : linen(0.961);
      const lift = (v: number) => lo + (hi - lo) * v;
      f.surface(dye, f.near ? count * 20 : count * 6, rows, (u, v) => side(s, u, lift(v)), {
        reverse: s === 1,
      });
      f.surface(dye, f.near ? 45 : 12, rows, (u, v) => wall(s, u, lift(v)));
    }
    seam(f, tape, (t) => add(side(s, t, 0.027), [s * 0.018, 0, 0]), n, 0.023);
    for (let j = 0; j <= count; j++) {
      const u = j / count;
      seam(
        f,
        medic ? white : tape,
        (t) => add(side(s, u, t), [s * 0.013, 0.011 * (1 - t), 0]),
        n,
        0.027,
      );
      if (j === 0 || j === count) continue;
      cord(f, side(s, u, 0.498), [s * (low ? 0.953 : 1.959), 0, (u * 2 - 1) * b + 0.116 * s]);
    }
    if (f.near || medic) {
      // Storm vent. The lower lip stands clear of the netting below it.
      for (let k = 0; k < count; k++) {
        const p = (a: number, v: number, d: number): V =>
          add(
            side(
              s,
              (k + 0.201 + a * 0.598) / count,
              (low ? 0.218 : 0.307) + v * (low ? 0.122 : 0.16),
            ),
            [s * d, 0, 0],
          );
        f.surface(mesh, 6, 6, (u, v) => p(u, v, 0.022), { reverse: s === 1 });
        f.surface(
          linen(0.803),
          8,
          5,
          (u, v) => p(u, v * 0.563 + 0.517, 0.134 * (1 - v) + 0.033 + sin(u * PI) * 0.027),
          { reverse: s === 1 },
        );
        if (f.near) for (const v of [0, 1]) seam(f, tape, (t) => p(t, v, 0.026), 11, 0.017);
      }
    }
    if (medic) {
      const x = s * (r - 0.227);
      f.block(nickel, [x, 0.866, b + 0.106], [0.027, 1.732, 0.027], 0.006);
      f.block(white, [s * 1.099, 1.236, b + 0.053], [0.553, 0.579, 0.025], 0.009);
      f.cross(flash, s * 1.099, 1.236, b + 0.068, 0.403);
      f.block(white, [s * 1.099, 1.236, -b - 0.053], [0.553, 0.579, 0.025], 0.009);
      f.cross(flash, s * 1.099, 1.236, -b - 0.068, 0.403);
    }
  }
  for (let s of sides)
    for (let m of sides) {
      cord(f, side(s, m === 1 ? 1 : 0, e), [s * r * 1.102, 0, m * (b + 0.348)]);
      if (f.near) {
        f.block(tape, [s * r * 0.997, 0.071, m * b], [0.115, 0.103, 0.082], 0.014);
        f.tube(
          tape,
          [side(s, m === 1 ? 1 : 0, 0.117), [s * r * 1.102, 0.076, m * (b + 0.348)]],
          0.013,
          6,
        );
      }
    }
  // Capped ridge and strapped fabric door. Two tapes over the central zip.
  f.block(basin, [0, 0.058, 0], [2 * r, 0.116, 2 * b], 0.039);
  f.block(tape, [0, h - 0.005, 0], [r * 0.091, 0.079, b * 2 + 0.109], 0.021);
  const w = low ? 0.478 : 0.699;
  const high = low ? 1.593 : 1.877;
  const door = (u: number, v: number): V => [
    (2 * u - 1) * w * (1 - 0.241 * pow(v, 6)),
    0.072 + v * high,
    b + 0.098 + 0.028 * sin(u * 43 + v * 3) + 0.026 * sin(u * 8 - v * 3) * sin(v * PI),
  ];
  const rolled = medic ? white : canvas(0x53534b);
  f.surface(medic ? white : linen(0.741), f.near ? 38 : 12, f.near ? 14 : 5, door);
  for (const u of [0, 1]) {
    f.surface(
      linen(0.584),
      3,
      12,
      (v, t) => {
        const p = door(u, t);
        return [p[0], p[1], b - 0.023 + v * (p[2] - b + 0.023)];
      },
      { reverse: u === 1 },
    );
  }
  for (let u of [0, 0.5, 1])
    seam(f, tape, (t) => add(door(u, t), [0, 0, 0.012]), 12, u === 0.5 ? 0.017 : 0.024);
  const corner = door(0.5, 0.04);
  f.tube(iron, [corner, add(corner, [0.014, -0.017, 0.051])], 0.01, 7);
  if (f.near)
    f.cord(
      flash,
      [
        add(corner, [0.012, -0.017, 0.045]),
        add(corner, [0.035, -0.104, 0.084]),
        add(corner, [0.014, -0.017, 0.042]),
      ],
      0.008,
    );
  seam(f, rolled, (t) => add(door(t, 1), [0, 0, 0.041]), f.near ? 28 : 8, 0.08);
  for (let u of [0.16, 0.77])
    f.block(tape, add(door(u, 1), [0, 0, 0.054]), [0.049, 0.178, 0.164], 0.02);
  if (medic || f.near)
    for (let s of sides)
      f.block(rub, [s * w * 0.91, 0.142, b + 0.041], [0.062, 0.282, 0.109], 0.011);
}

const fly = (l = 1): Paint => [tint(0xffffff, l), M.fly];
const cloud: Paint = [0xe7d9ba, M.sheet];
const scallop = (f: Construction, w: number, height: number, d: number, n: number) => {
  for (let j = 0; j < n; j++) {
    const q = (u: number, v: number): V => [
      w * ((j + u) / n - 0.5),
      height - (1 - v) * (0.14 + 0.104 * 4 * u * (1 - u)),
      d + (1 - v) * (0.026 * sin((j + u) * 9.81) + 0.023 * sin(u * PI)),
    ];
    const c = j % 2 ? cloud : fly(0.82);
    for (const reverse of [false, true])
      f.surface(c, f.near ? 12 : 4, f.near ? 3 : 1, q, { reverse });
    if (f.near) seam(f, cloud, (t) => q(t, 0), 8, 0.008);
  }
};
function pavilion(f: Construction) {
  const a = PI / 8,
    r = 1.493,
    w = 2 * r * Math.tan(a);
  const eave = 1.928;
  // Eight ribs from the finial into the eave. Both sides of the canvas
  // are sewn to the walls so they stay opaque on grazing views.
  for (let i = 0; i < 8; i++) {
    const k = (i * PI) / 4;
    const g = new Construction(f.near, {});
    const sheet = i % 2 ? cloud : fly();
    const skin = (u: number, v: number): V => {
      const sag = sin(u * PI) * sin(v * PI);
      return [
        (u - 0.5) * w * (1.065 - 0.065 * v),
        v * eave,
        r * (1.065 - 0.065 * v) +
          sag * (0.032 * sin(26 * u + v * 1.71) + 0.012 * cos(14 * v + 7 * u)) +
          0.022 * sin(u * PI),
      ];
    };
    g.surface(sheet, f.near ? 20 : 6, f.near ? 14 : 5, skin);
    g.tube(twine, [add(skin(0, 0), [0, 0.006, 0]), skin(0, 1)], 0.021, f.near ? 9 : 5);
    seam(g, basin, (u) => add(skin(u, 0.021), [0, 0, 0.003]), f.near ? 13 : 5, 0.039);
    if (i === 0) {
      g.surface(tape, 6, 14, (u, v) => [
        (u - 0.5) * 1.101,
        0.011 + 1.778 * v,
        r + 0.182 - 0.069 * v,
      ]);
      for (let s of sides) {
        const flap = (u: number, v: number): V => [
          s * (w * 0.51 - u * 0.524 + (1 - u) * 0.053 * (1 - v)),
          0.039 + 1.784 * v,
          r + 0.166 + 0.062 * (1 - v) + sin(u * 4 * PI + v * 2) * 0.017,
        ];
        g.surface(
          fly(0.744),
          3,
          9,
          (u, v) =>
            mix(add(skin(s === -1 ? 0 : 1, v * 0.94), [-s * 0.025, 0, -0.019]), flap(0, v), u),
          { reverse: s === 1 },
        );
        g.surface(fly(0.836), f.near ? 17 : 6, f.near ? 15 : 5, flap, { reverse: s > 0 });
        seam(g, cloud, (t) => flap(1, t), f.near ? 17 : 6, 0.021);
        g.tube(brass, [flap(1, 0.423), add(flap(1, 0.423), [-s * 0.014, -0.077, 0.022])], 0.009, 7);
        g.tube(rope, [flap(0, 0.1), flap(0, 0.817)], 0.015, 6);
      }
      g.tube(
        cloud,
        [
          [-w * 0.49, 1.736, r + 0.159],
          [0, 1.683, r + 0.196],
          [w * 0.49, 1.736, r + 0.159],
        ],
        0.079,
        f.near ? 13 : 8,
      );
      for (let x of sides)
        g.block(fly(0.657), [x * 0.436, 1.731, r + 0.154], [0.052, 0.173, 0.182], 0.026);
    } else if (i % 2 === 0) {
      const window = (u: number, v: number) =>
        add(skin(0.157 + 0.686 * u, 0.466 + 0.281 * v), [0, 0, 0.026]);
      g.surface(mesh, 13, 7, window);
      for (let b of [0, 1]) {
        seam(g, cloud, (t) => window(b, t), 7, 0.025);
        seam(g, cloud, (t) => window(t, b), 13, 0.024);
      }
      if (f.near) {
        for (let j = 0; j < 7; j++) seam(g, basin, (t) => window(t, (j + 1) * 0.125), 13, 0.008);
        g.surface(fly(0.814), 12, 7, (u, v) =>
          add(window(u, 0.811 + 0.224 * v), [0, 0, 0.037 + 0.128 * (1 - v)]),
        );
      }
    }
    const wheel = r + 0.211;
    scallop(g, 2 * wheel * Math.tan(a), eave, wheel, 4);
    const roof = (u: number, v: number): V => {
      const size = wheel * (1 - v) + 0.047 * v;
      return [
        (2 * u - 1) * size * Math.tan(a),
        eave + 0.567 * v - 0.053 * sin(PI * u) * sin(PI * v),
        size,
      ];
    };
    for (let reverse of [false, true])
      g.surface(i % 2 ? fly(0.936) : cloud, f.near ? 9 : 3, f.near ? 8 : 3, roof, { reverse });
    g.tube(twine, [roof(0, 0), roof(0, 1)], 0.013, f.near ? 7 : 4);
    if (i % 2) cord(g, skin(0.5, 0.91), [0, 0, 1.911]);
    f.put(g.g, [0, 0, 0], k);
  }
  f.lathe(
    brass,
    [0, 2.48, 0],
    1,
    [
      [-0.021, 0.127],
      [0.019, 0.102],
      [0.044, 0.036],
      [0.116, 0.019],
    ],
    f.n,
  );
  f.lathe(
    rub,
    [0, 0.043, 0],
    1,
    [
      [-0.043, 1.593],
      [0.044, 1.597],
    ],
    16,
  );
}

// Midway prize stalls. The playable alley looks into alternating
// closed ring-toss and milk-can counters.
function prize(f: Construction, k: number) {
  const chest = plastic(k % 2 === 1 ? 0xe6a239 : 0xb34b36),
    leg = canvas(0x534537);
  f.oval(chest, [0, 0.157, 0], [0.154, 0.182, 0.122], 13, 9);
  for (let s of sides) {
    f.oval(leg, [s * 0.076, 0.063, 0.021], [0.064, 0.063, 0.078], 10, 7);
    f.oval(chest, [s * 0.124, 0.397, -0.012], [0.061, 0.065, 0.054], 10, 7);
    f.oval(leg, [s * 0.124, 0.397, 0.024], [0.043, 0.044, 0.032], 9, 6);
    f.oval(chest, [s * 0.14, 0.208, 0.044], [0.047, 0.073, 0.043], 10, 7);
  }
  f.oval(chest, [0, 0.324, 0], [0.157, 0.133, 0.139], 14, 10);
  f.oval(white, [0, 0.296, 0.114], [0.083, 0.061, 0.042], 11, 7);
  f.oval(ink, [0, 0.319, 0.156], [0.029, 0.019, 0.013], 10, 7);
  for (let s of sides) f.oval(rub, [s * 0.076, 0.354, 0.118], [0.016, 0.018, 0.014], 9, 6);
}
function target(f: Construction, x: number, y: number, z: number, k: number, ring: boolean) {
  if (ring) {
    f.lathe(
      glass(k % 2 ? 0x2a4434 : 0x864f27),
      [x, y, z],
      1,
      [
        [0, 0.05],
        [0.183, 0.054],
        [0.222, 0.025],
        [0.299, 0.024],
        [0.309, 0.026],
      ],
      f.near ? 12 : 7,
    );
    if (f.near)
      f.lathe(
        paper(0xe0c992),
        [x, y, z],
        1,
        [
          [0.037, 0.052],
          [0.146, 0.056],
        ],
        12,
      );
  } else {
    f.lathe(
      k % 2 ? coated(0.928) : plastic(0xb3462e),
      [x, y, z],
      1,
      [
        [0, 0.072],
        [0.188, 0.071],
      ],
      f.near ? 15 : 8,
    );
    if (f.near) {
      for (let v of [0.012, 0.175])
        f.lathe(
          nickel,
          [x, y + v, z],
          1,
          [
            [-0.006, 0.073],
            [0.006, 0.073],
          ],
          15,
        );
      f.print(chalk, '50', x, y + 0.097, z + 0.073, 0.048);
    }
  }
}
function midway(f: Construction, ring: boolean) {
  const w = 5.557,
    d = 3.56,
    b = d * 0.5,
    a = w * 0.5;
  const y = 2.263,
    depth = 1.268;
  for (let s of sides) {
    f.tube(
      iron,
      [
        [-a, y - 0.024, b * s],
        [a, y - 0.024, b * s],
      ],
      0.043,
      f.near ? 9 : 5,
    );
    const g = new Construction(f.near, {});
    // The outer closure is rolled up over the counter. There is still
    // a solid back behind the game displays, as per the authored cover.
    if (s > 0) {
      g.block(woodTrim, [0, 0.474, 0.0], [w - 0.08, 0.934, 0.651], 0.021);
      g.block(timber(0x82543e), [0, 0.968, 0], [w, 0.087, 0.773], 0.013);
      const panels = 20;
      for (let j = 0; j < panels; j++) {
        const k = (j + 0.5) / panels;
        g.block(
          j % 2 ? white : linen(0.858),
          [(k - 0.5) * (w - 0.153), 0.514, 0.342],
          [(w - 0.153) / panels - 0.003, 0.811, 0.072],
          0.013,
        );
      }
      g.block(iron, [0, 0.079, 0.322], [w - 0.084, 0.119, 0.091], 0.01);
      // Rings on the play counter.
      if (f.near)
        for (let i = 0; i < 5; i++) {
          const xx = 0.916 + i * 0.178;
          if (ring)
            g.lathe(
              i % 2 ? plastic(0xebbc36) : plastic(0xbd4437),
              [xx, 1.029 + 0.02 * (i % 3), 0.041],
              1,
              [
                [-0.009, 0.131],
                [0.009, 0.132],
                [0.009, 0.114],
                [-0.009, 0.114],
              ],
              24,
              false,
              true,
            );
          else
            g.oval(
              i % 2 ? canvas(0xa75037) : white,
              [xx, 1.096, 0.142 * sin(i * 4.9)],
              [0.083, 0.083, 0.083],
              14,
              9,
            );
        }
      if (f.near) {
        for (let s of sides)
          g.tube(
            iron,
            [
              [s * 2.11, 1.013, -0.053],
              [s * 2.11, 1.166, -0.053],
            ],
            0.017,
            8,
          );
        g.block(pitch, [-2.11, 1.261, -0.053], [0.701, 0.274, 0.054], 0.007);
        g.print(chalk, ring ? '20 / 3' : '10 / 3', -2.11, 1.261, -0.024, 0.113);
      }
    } else {
      g.block(pitch, [0, 1.164, 0], [w - 0.087, 2.304, 0.053]);
      if (f.near) {
        g.surface(linen(0.74), 64, 14, (u, v) => [
          (u - 0.5) * w,
          2.261 * v,
          0.072 + 0.034 * sin(u * 76 + sin(v * 3) * 0.66) + 0.008 * cos(34 * v + 64 * u),
        ]);
        for (let x of [-a + 0.509, 0.251, a - 0.519])
          g.tube(
            tape,
            [
              [x, 0.053, 0.124],
              [x, 2.201, 0.12],
            ],
            0.018,
            7,
          );
      }
    }
    scallop(g, w + 0.227, y + 0.035, s === 1 ? 0.624 : 0.129, 16);
    f.put(g.g, [0, 0, s === 1 ? depth : -b + 0.044], s === 1 ? 0 : PI);
    f.block(ink, [s * a, 1.111, -0.056], [0.046, 2.222, d - 0.036], 0.012);
    for (let v of sides) {
      const x = s * a,
        z = v * (b - 0.071);
      f.block(iron, [x, 0.061, z], [0.17, 0.122, 0.182], 0.019);
      f.tube(
        brushed,
        [
          [x, 0.104, z],
          [x, y + 0.021, z],
        ],
        0.041,
        f.near ? 14 : 7,
      );
      for (let u of [0.101, 1.071, y - 0.046])
        f.lathe(
          nickel,
          [x, u, z],
          1,
          [
            [-0.054, 0.056],
            [0.054, 0.056],
          ],
          f.near ? 12 : 6,
        );
    }
    // Tailored sidewalls with rain streaks.
    const q = new Construction(f.near, {});
    for (let j = 0; j < 10; j++) {
      q.surface(j % 2 ? cloud : fly(0.86), f.near ? 7 : 2, f.near ? 13 : 3, (u, v) => [
        ((j + u) / 10 - 0.5) * (d - 0.058),
        y * v,
        0.038 +
          sin(u * PI) * (0.027 + 0.014 * cos(4 * v + u * 3)) +
          0.012 * cos(u * 6 * PI) * sin(v * 7 + j * 2),
      ]);
    }
    q.block(tape, [0, 0.127, 0.062], [d - 0.065, 0.179, 0.094], 0.016);
    q.tube(
      rope,
      [
        [-1.572, 0.203, 0.109],
        [1.639, 2.197, 0.106],
      ],
      0.012,
      7,
    );
    q.tube(
      rope,
      [
        [1.572, 0.203, 0.109],
        [-1.639, 2.197, 0.106],
      ],
      0.012,
      7,
    );
    f.put(q.g, [s * a, 0, 0], s * PI * 0.5);
  }
  for (let i = 0; i < 16; i++) {
    const roof = (u: number, v: number): V => [
      ((i + u) / 16 - 0.5) * (w + 0.232),
      2.298 + 0.254 * sin(v * PI) - 0.058 * sin(PI * u) * sin(v * PI),
      1.895 - v * 3.761,
    ];
    for (const reverse of [false, true])
      f.surface(i % 2 ? cloud : fly(0.904), f.near ? 6 : 2, f.near ? 13 : 5, roof, { reverse });
    const x = ((i - 7.5) * (w + 0.18)) / 16;
    const hook = 1.891 + 0.093 * (x / a) ** 2 + 0.024 * sin(i * 6.73);
    f.tube(
      rub,
      [
        [x, hook + 0.034, 1.774],
        [x, 2.209, 1.739],
      ],
      0.008,
      5,
    );

    if (f.near) {
      seam(f, white, (t) => roof(0, t), 13, 0.013);
      f.lathe(
        brass,
        [x, hook + 0.029, 1.774],
        1,
        [
          [0, 0.052],
          [0.099, 0.031],
        ],
        8,
      );
    }
    f.oval(
      i % 5 === 2 ? glass(0x875034) : [i % 4 ? 0xffb273 : 0xef582b, M.tube],
      [x, hook, 1.774],
      [0.053, 0.061, 0.052],
      f.near ? 9 : 6,
      f.near ? 6 : 4,
    );
  }
  for (let s of sides) {
    for (const reverse of [true, false])
      f.surface(
        linen(0.622),
        f.near ? 16 : 6,
        1,
        (u, v) => [s * (a + 0.013), 2.138 + v * (0.179 + 0.245 * sin(u * PI)), 1.819 - 3.66 * u],
        { reverse },
      );
    f.block(timber(0x73523e), [s * a, 2.14, 0], [0.111, 0.149, d + 0.012]);
    f.block(ink, [s * (a - 0.061), 1.299, -0.021], [0.103, 1.889, d - 0.1], 0.012);
    f.block(ink, [s * (a - 0.061), 0.211, -0.021], [0.098, 0.399, d - 0.12], 0.016);
  }
  f.block(brushed, [0, 2.206, 1.726], [w + 0.058, 0.098, 0.11], 0.012);
  f.block(timber(0x60442d), [0, 0.101, 0], [w - 0.1, 0.201, d - 0.103], 0.012);
  f.block(timber(0x68482f), [0, 1.389, -1.401], [w - 0.21, 0.089, 0.601], 0.012);
  for (let x of [-2.531, -1, 1, 2.531]) {
    f.block(iron, [x, 0.807, -1.317], [0.082, 1.211, 0.09], 0.009);
  }
  for (let s of sides)
    for (let j = 0; j < 3; j++) {
      const x = (j * 0.313 - 1.783) * s;
      if (f.near) {
        const bear = new Construction(f.near, {});
        prize(bear, j + (s === 1 ? 1 : 0));
        f.put(bear.g, [x, 1.434, -1.336], sin(j * 641 + s * 91) * 0.19);
      } else {
        const col = plastic((j + (s > 0 ? 1 : 0)) % 2 ? 0xd18c2e : 0xa84424);
        f.oval(col, [x, 1.583, -1.336], [0.136, 0.15, 0.133], 6, 4);
        f.oval(col, [x, 1.761, -1.336], [0.149, 0.137, 0.124], 7, 5);
        f.oval(white, [x, 1.738, -1.233], [0.076, 0.055, 0.061], 6, 4);
        for (const u of sides)
          f.oval(col, [x + 0.119 * u, 1.837, -1.347], [0.057, 0.065, 0.057], 6, 4);
      }
    }
  f.block(timber(0x813b32), [0, 0.912, -0.593], [w - 0.21, 0.221, 0.823], 0.026);
  for (let s of [-1, 0, 1]) {
    f.block(iron, [s * 1.705, 0.504, -0.541], [0.117, 0.642, 0.626], 0.012);
    if (f.near || s !== 0)
      for (let j = 0; j < 3; j++) {
        for (let k = 0; k < 4 - j; k++)
          target(
            f,
            s * 1.42 + (k - (3 - j) * 0.5) * (ring ? 0.216 : 0.184),
            1.023 + (ring ? 0 : 0.188) * j,
            -0.51 - (ring ? 0.184 * j : 0),
            k + j + s,
            ring,
          );
      }
  }
}
const woodTrim = timber(0x5c4032);

const tent = (id: string, w: number, d: number, build: (f: Construction) => void) =>
  spec(id, ['tent'], {}, 17, form('fly', [0, 1.31, 0], [w, 2.62, d], build));
export const tarp = [
  tent('cabana', 4, 4, pavilion),
  tent('ridge', 4, 4, (f) => scout(f, 4)),
  tent('field', 4, 6, (f) => scout(f, 6)),
  tent('triage', 4, 4, (f) => scout(f, 4, true)),
  tent('leanto', 2, 4, (f) => scout(f, 4, false, true)),
  tent('ringtoss', 6, 4, (f) => midway(f, true)),
  tent('tinpan', 6, 4, (f) => midway(f, false)),
];

export function midwayYaw(x: number) {
  return x === 285 || x === 313 ? PI * 0.5 : -PI * 0.5;
}

export function camp(a: Placement) {
  const { p, chapter, seed } = a;
  if (p.type !== 'tent') return false;
  const game = chapter === 'ch6b';
  const i = game
    ? p.z % 8 === 2
      ? 5
      : 6
    : chapter === 'ch6a'
      ? 0
      : chapter === 'ch2'
        ? 3
        : p.d === 1
          ? 4
          : a.len === 6
            ? 2
            : 1;
  let yaw = p.d === p.w ? a.yaw : p.w > p.d ? PI / 2 : 0;
  if (i === 0) yaw = (seed - 0.5) * 1.08 - PI * 0.5;
  if (i === 3) yaw = PI * 0.5;
  if (game) yaw = midwayYaw(p.x);
  const raw = p.color ?? 0xc7a783;
  const col =
    i === 3
      ? 0xd8d4bf
      : i === 1
        ? mixPaint(raw, 0x6b5c40, 0.434)
        : i === 2 || i === 4
          ? mixPaint(raw, 0x3a412c, 0.352)
          : mixPaint(raw, 0x7b4533, 0.297);
  furnish({ ...a, yaw }, tarp[i], col);
  return true;
}
