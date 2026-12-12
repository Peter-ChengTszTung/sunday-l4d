// Coin laundry. A recessed door with a rolled rim, layered seals and
// recessed glass. Keep the low bank below counter height and individual
// machines within one metre, so runs tile the existing collision exactly.
import {
  form,
  spec,
  coated,
  glass,
  lit,
  glow,
  alloy,
  Construction,
  type Placement,
  furnish,
} from './surfaces';
import { M, tau, tint, mixPaint, type V } from '../realism/forge';
import {
  Supply,
  iron,
  rub,
  graphite,
  plastic,
  chalk,
  ink,
  paper,
  sides,
  brass,
} from '../realism/supply';
import { oxide, grip, light } from '../realism/workshop';
import { canvas, steel, weave, rubber } from '../realism/garments';
import { cushion, drape } from '../realism/linen';
import { hash2 } from '../../../shared/level';
import { trestle, castor, carton, mug, documentPile } from './joinery';
import { spow, type Point } from '../realism/forge';

const { PI, sin, cos, abs } = Math;
const chrome = alloy(0xa6aeaf);
const tin = oxide(0x757975);
const brand = plastic(0x2d6267);
const umber = paper(0x8a4930);

function gasket(f: Construction, free: boolean) {
  const n = f.near ? 48 : 18;
  f.lathe(
    rub,
    [0, 0, 0],
    2,
    [
      [-0.012, 0.337],
      [0.006, 0.333],
      [0.014, 0.295],
      [0.016, 0.284],
      [0.003, 0.271],
      [-0.011, 0.268],
    ],
    n,
    false,
    true,
  );
  f.lathe(
    chrome,
    [0, 0, 0],
    2,
    [
      [0.008, 0.324],
      [0.019, 0.329],
      [0.026, 0.328],
      [0.036, 0.316],
      [0.041, 0.285],
      [0.035, 0.265],
      [0.018, 0.26],
    ],
    n,
    false,
    true,
  );
  if (f.near)
    f.lathe(
      tin,
      [0, 0, 0],
      2,
      [
        [0.038, 0.301],
        [0.041, 0.302],
        [0.041, 0.298],
        [0.038, 0.297],
      ],
      n,
      false,
      true,
    );
  f.lathe(
    grip(0x343837),
    [0, 0, 0],
    2,
    [
      [0.019, 0.271],
      [0.038, 0.269],
      [0.044, 0.257],
      [0.041, 0.241],
      [0.024, 0.231],
      [0.005, 0.233],
    ],
    n,
    false,
    true,
  );
  if (free) return;
  const shade = Number(f.slots.glass);
  f.lathe(
    [shade, M.port],
    [0, 0, 0],
    2,
    [
      [0.006, 0.234],
      [0.013, 0.234],
      [0.027, 0.193],
      [0.048, 0.159],
      [0.058, 0.113],
      [0.066, 0.057],
      [0.067, 0.021],
    ],
    n,
    true,
  );
  if (f.near) {
    for (const j of [-1, 1]) {
      // Etched highlights in the rolled edge of the inset glass.
      const v: V[] = [];
      for (let i = 0; i < 19; i++) {
        const a = 0.24 + (0.87 * i) / 18;
        v.push([j * 0.198 * cos(a), j * 0.198 * sin(a), 0.026]);
      }
      f.tube(alloy(0x596667), v, 0.0021, 6);
    }
  }
  f.block(oxide(0x4d5554), [0.284, 0.021, 0.051], [0.071, 0.18, 0.032], 0.014);
  f.cord(
    alloy(0xc0c2bd),
    [
      [0.272, -0.063, 0.051],
      [0.288, -0.042, 0.083],
      [0.286, 0.077, 0.083],
      [0.272, 0.099, 0.048],
    ],
    0.014,
  );
  f.block(iron, [-0.319, 0, 0.034], [0.051, 0.138, 0.041], 0.008);
  f.lathe(
    chrome,
    [-0.332, 0, 0.051],
    1,
    [
      [-0.071, 0.012],
      [0.074, 0.012],
    ],
    f.near ? 13 : 7,
  );
}
function laundryBody(f: Construction) {
  const z = 0.63;
  const paint = coated(0.934);
  // Levelling feet and a separate kick plate.
  for (const s of sides) {
    for (const k of sides)
      f.lathe(
        rub,
        [0.408 * s, 0, 0.499 * k],
        1,
        [
          [0, 0.049],
          [0.064, 0.046],
        ],
        8,
      );
    f.block(graphite, [0, 0.101, s * (z - 0.062)], [0.908, 0.13, 0.089], 0.012);
    f.block(paint, [0.477 * s, 0.597, 0], [0.035, 0.994, 2 * z - 0.026], 0.012);
    f.block(tin, [0.469 * s, 0.233, 0], [0.009, 0.194, 1.124]);
    f.block(coated(0.78), [0, 0.113, s * (z - 0.011)], [0.951, 0.122, 0.027], 0.012);
    if (f.near) {
      for (let i = -2; i <= 2; i++)
        f.block(coated(0.88), [0.494 * s, 0.553, i * 0.196], [0.009, 0.713, 0.054], 0.003);
      for (const k of sides) f.pin(iron, 0.422 * k, 0.102, s * (z + 0.003), 0.01);
    }
  }
  f.block(oxide(0x353937), [0, 0.617, 0], [0.954, 0.931, 1.229], 0.018);
  f.block(coated(), [0, 0.521, 0.616], [0.958, 0.684, 0.04], 0.013);
  f.block(paint, [0, 0.534, -0.61], [0.938, 0.713, 0.041], 0.009);
  f.block(coated(0.704), [0, 1.092, 0], [0.972, 0.039, 1.253], 0.009);
  f.block(coated(), [0, 1.118, -0.002], [0.996, 0.041, 1.302], 0.013);
  f.block(coated(0.863), [0, 0.972, 0.606], [0.961, 0.209, 0.071], 0.014);
  f.block(brand, [0, 0.872, 0.642], [0.94, 0.011, 0.002]);
  // Service panel at the base of the drum.
  f.vents(-0.236, 0.114, 0.633, 0.313, 0.079, 5, tin);
  f.lathe(
    iron,
    [0.328, 0.115, 0.631],
    2,
    [
      [0, 0.053],
      [0.007, 0.053],
      [0.009, 0.042],
    ],
    f.n,
  );
  f.lathe(
    coated(0.744),
    [0.328, 0.115, 0.642],
    2,
    [
      [0, 0.039],
      [0.006, 0.039],
    ],
    f.n,
  );
  f.block(graphite, [0.328, 0.115, 0.649], [0.049, 0.007, 0.003]);
  if (!f.near) return;
  // Rear inspection panel, loops of drain hose, elbows and wiring.
  f.vents(0, 0.613, -0.637, 0.61, 0.439, 17, iron);
  for (const k of sides) {
    f.lathe(
      k > 0 ? oxide(0x495e6c) : oxide(0x894738),
      [k * 0.316, 0.937, -0.628],
      2,
      [
        [-0.082, 0.043],
        [0.027, 0.043],
      ],
      12,
    );
    f.cord(
      rubber(0x484952),
      [
        [k * 0.316, 0.937, -0.686],
        [k * 0.319, 0.924, -0.732],
        [k * 0.23, 0.231, -0.749],
        [k * 0.18, 0.165, -0.78],
        [k * 0.113, 0.201, -0.78],
        [k * 0.099, 0.82, -0.766],
        [k * 0.062, 0.921, -0.631],
      ],
      0.021,
    );
    for (const y of [0.231, 0.806, 1.047]) f.pin(iron, k * 0.447, y, 0.642, 0.008);
  }
  f.serial(-0.381, 0.263, 0.637);
  f.cord(
    rub,
    [
      [0.181, 0.493, -0.629],
      [0.214, 0.422, -0.698],
      [0.315, 0.093, -0.704],
      [0.366, 0.129, -0.738],
      [0.329, 0.571, -0.745],
    ],
    0.012,
  );
}
function washerControls(f: Construction) {
  const out = Number(f.slots.mode) === 2;
  // Pull-out drawer and recessed finger hold.
  f.block(tin, [-0.306, 0.988, 0.644], [0.264, 0.139, 0.022], 0.006);
  f.block(coated(), [-0.306, 0.988, 0.653], [0.254, 0.128, 0.019], 0.007);
  f.block(graphite, [-0.306, 0.963, 0.665], [0.211, 0.055, 0.011], 0.005);
  f.block(coated(0.736), [-0.306, 0.984, 0.674], [0.218, 0.024, 0.023], 0.003);
  f.print(brand, 'TIDEWAY', -0.306, 1.022, 0.663, 0.026);
  f.block(plastic(0x252929), [0.129, 0.978, 0.647], [0.244, 0.121, 0.013], 0.004);
  f.block(glass(0x153333), [0.094, 0.984, 0.656], [0.149, 0.074, 0.006]);
  f.dial(-0.084, 0.978, 0.64, 0.059, 1.94 + Number(f.slots.mode), true);
  f.block(iron, [0.338, 0.981, 0.643], [0.125, 0.166, 0.019], 0.007);
  f.block(rub, [0.316, 1.014, 0.654], [0.012, 0.063, 0.007]);
  f.lathe(
    steel(0xa6a698),
    [0.361, 0.952, 0.654],
    2,
    [
      [0, 0.029],
      [0.027, 0.029],
    ],
    f.n,
  );
  if (!f.near) {
    if (!out) f.block(glow(0x73d9ad), [0.082, 0.989, 0.658], [0.081, 0.018, 0.006]);
    return;
  }
  f.print(
    out ? paper(0x556666) : light(0x80ddae),
    out ? '  -  ' : Number(f.slots.mode) === 1 ? '0 08' : '0 31',
    0.093,
    0.992,
    0.6599,
    0.029,
  );
  f.print(ink, 'START', 0.349, 1.036, 0.654, 0.009);
  f.print(ink, 'GENTLE', -0.094, 0.896, 0.642, 0.012);
  f.print(chalk, 'CYCLE  4', 0.094, 0.932, 0.655, 0.009);
  for (let i = 0; i < 3; i++) {
    f.block(
      i === 1 && !out ? lit(0x74c498) : rub,
      [0.216, 1.012 - i * 0.033, 0.659],
      [0.039, 0.016, 0.011],
      0.003,
    );
    f.pin(chrome, 0.358, 0.975 + i * 0.023, 0.655, 0.0049);
  }
}
function washed(f: Construction) {
  const variant = Number(f.slots.mode);
  const door = new Construction(f.near, f.slots);
  gasket(door, false);
  const y = 0.524,
    z = 0.638;
  if (variant === 3) {
    f.lathe(
      iron,
      [0, y, z],
      2,
      [
        [0, 0.307],
        [0.016, 0.304],
        [0.032, 0.281],
        [0.038, 0.241],
      ],
      f.n,
    );
    f.lathe(
      rub,
      [0, y, z],
      2,
      [
        [0.026, 0.257],
        [0.054, 0.229],
        [0.059, 0.214],
      ],
      f.n,
    );
    f.lathe(
      oxide(0x161a1b),
      [0, y, z],
      2,
      [
        [0.045, 0.214],
        [0.061, 0.211],
      ],
      f.n,
    );
    const a = -0.625;
    f.put(door.g, [-0.326 + 0.326 * cos(a), y, z - 0.326 * sin(a) + 0.023], a);
    for (let i = 0; i < 3; i++) {
      cushion(
        f,
        [0x706562, 0x394a51, 0x70614c][i],
        [0.049 * i - 0.101, 0.413 + i * 0.061, 0.711],
        [0.199, 0.078, 0.14],
        0.41 * i - 0.69,
        0.172 * i - 0.259,
        11 + i,
        0,
      );
    }
  } else f.put(door.g, [0, y, z]);
  if (variant === 2) {
    const note = new Supply(f.near);
    note.block(paper(0xcfb776), [0, 0, 0], [0.353, 0.182, 0.007], 0.003);
    note.block(paper(0xa98f56), [0.033, 0.094, 0.003], [0.123, 0.049, 0.003], 0.001);
    note.print(umber, 'OUT OF', 0, 0.039, 0.0041, 0.034);
    note.print(ink, 'SERVICE', 0, -0.028, 0.0041, 0.034);
    f.put(note.g, [0.019, 0.523, 0.711], 0, 0, -0.157);
  }
}
export function washer(mode: number) {
  return spec(
    'wash-' + mode,
    ['counter', 'shelf'],
    { mode, glass: [0x36414a, 0x494441, 0x303637, 0x3c4246][mode] },
    13,
    form('shell', [0, 0.57, 0], [1, 1.14, 1.6], laundryBody),
    form('controls', [0, 0.57, 0], [1, 1.14, 1.49], washerControls),
    form('port', [0, 0.57, 0], [1, 1.14, 1.98], washed),
  );
}

export function laundry(place: Placement) {
  if (
    place.p.type === 'desk' &&
    place.area === 'laundry' &&
    (!place.p.look || place.p.look === 'desk_kit')
  ) {
    const full = place.len >= 4;
    furnish(place, washTable(full), 0xbdbfb4);
    return true;
  }
  if (
    place.p.look !== 'dryers' &&
    !(place.p.type === 'counter' && !place.p.look && place.area === 'laundry')
  )
    return false;
  const { p, len } = place;
  const n = Math.round(len);
  for (let j = 0; j < (p.type === 'shelf' ? 2 : 1); j++) {
    for (let i = 0; i < n; i++) {
      const r = hash2(7 * p.x + i, 11 * p.z + j);
      const mode = i === n - 3 && j === 0 ? 2 : i === 3 && !j && n > 5 ? 3 : r > 0.55 ? 1 : 0;
      const c = [0xb7bbba, 0xcacad0, 0xd2d1c4, 0xc0c1bc][Math.floor(4 * r)];
      furnish(
        place,
        washer(mode),
        p.color ? mixPaint(p.color, c, 0.77) : c,
        i + 0.5 - n * 0.5,
        -0.151,
        1.115 * j,
        0,
        1,
        0.978,
        1,
      );
    }
  }
  const step = [0, 2, 0, 1, 3, 1];
  if (p.type === 'counter')
    for (let i = 0; i < n / 2; i++) {
      furnish(
        place,
        washingLine(step[i % step.length]),
        0xc7c8be,
        2 * i + 1 - n * 0.5,
        -0.151,
        1.114,
      );
    }
  return true;
}

const whites = [0xc4baa5, 0xd3d0c3, 0x77837d, 0xa09a98, 0xa9b8b8, 0xa0adbd, 0x8c7a6e];
function linens(f: Supply, p: Point, n: number, a: number, seed = 0) {
  const t = new Supply(f.near);
  if (t.near) {
    for (let i = 0; i < n; i++) {
      const c = whites[(seed + i * 2) % whites.length];
      const folded = new Supply(f.near);
      const w = 0.357 + sin(i * 7 + 0.2) * 0.017,
        d = 0.288 + 0.033 * cos(seed + i * 2);
      const band = canvas(tint(c, 0.631));
      const base = new Supply(true);
      const knots = [-0.5, -0.482, -0.421, -0.313, -0.15, 0, 0.14, 0.24, 0.33, 0.427, 0.488, 0.5];
      base.loft(
        (u, v, i, j) =>
          j === 1 || j === 10 ? band : weave(tint(c, 0.929 + 0.071 * sin(u * 8 + v * 3 + seed))),
        knots.map(
          (x) =>
            [
              w * x,
              0.031 - 0.009 * abs(x * 2) ** 6,
              d * (0.5 - 0.031 * abs(2 * x) ** 4),
              0,
              0,
              0.41,
            ] as const,
        ),
        18,
        true,
        ([x, y, z], phi, k, j) => [
          x + 0.0014 * sin(2.63 * j + i) + 0.0013 * cos(7 * phi),
          y,
          z + 0.005 * cos(y * 23 + i * 9.6) + 0.00351 * sin(j * 2.34 + phi * 0.93),
        ],
      );
      folded.put(base.g, [0, 0.029, 0], 0, 0, -0.5 * PI);
      folded.cord(
        band,
        [
          [-w * 0.441, 0.028, d * 0.49],
          [0, 0.032, d * 0.501 + 0.003 * cos(i * 9.6)],
          [w * 0.443, 0.027, d * 0.482],
        ],
        0.0017,
      );
      if (i === n - 1)
        folded.block(weave(0xddd2b9), [w * 0.471, 0.024, -d * 0.31], [0.058, 0.005, 0.033], 0.001);
      t.put(
        folded.g,
        [0.012 * sin(i + seed), i * 0.057, 0.011 * cos(seed + i)],
        sin(seed * 31 + i * 14) * 0.103,
      );
    }
  } else
    t.block(canvas(whites[(seed + n) % 7]), [0, 0.0285 * n, 0], [0.352, n * 0.057, 0.297], 0.017);
  f.put(t.g, p, a);
}

/** HDPE, including a separately cast handle and measuring cap. */
export function soap(f: Supply, p: Point, a: number, c: number, size = 1) {
  const t = new Supply(f.near),
    coat = plastic(c),
    n = f.n;
  t.loft(
    coat,
    [
      [0, 0.072, 0.051, 0, 0, 0.71],
      [0.012, 0.081, 0.056, 0, 0, 0.67],
      [0.061, 0.078, 0.057, 0.001, 0, 0.67],
      [0.179, 0.077, 0.056, 0.002, 0, 0.74],
      [0.218, 0.068, 0.051, 0.004, 0, 0.78],
      [0.249, 0.05, 0.042, 0.009],
      [0.272, 0.031, 0.031, 0.017],
      [0.293, 0.029, 0.029, 0.017],
    ],
    n,
  );
  t.cord(
    coat,
    [
      [-0.036, 0.236, 0],
      [-0.082, 0.237, 0],
      [-0.102, 0.212, 0],
      [-0.113, 0.134, 0],
      [-0.095, 0.115, 0],
      [-0.056, 0.112, 0],
    ],
    0.013,
  );
  const label = paper(0xc4c7be);
  t.lathe(
    plastic(0xede5cf),
    [0.017, 0.288, 0],
    1,
    [
      [-0.009, 0.034],
      [0, 0.035],
      [0.011, 0.03],
      [0.041, 0.032],
    ],
    n,
  );
  if (t.near) {
    for (let i = 0; i < 20; i++) {
      const phi = (i * tau) / 20;
      t.block(
        plastic(0xc3bdac),
        [0.017 + 0.031 * sin(phi), 0.311, 0.031 * cos(phi)],
        [0.003, 0.033, 0.003],
      );
    }
    t.surface(
      (u, v) => (v < 0.28 ? brand : label),
      12,
      10,
      (u, v) => {
        const k = 2 * u - 1;
        return [0.062 * k, 0.058 + 0.121 * v, 0.0598 - 0.014 * abs(k) ** 3];
      },
    );
    t.print(brand, 'FRESH', 0, 0.142, 0.061, 0.018);
    t.print(chalk, 'PLUS', 0, 0.074, 0.061, 0.011);
  }
  f.put(t.g, p, a, 0, 0, size);
}

const basketColours = [0x385e63, 0x7b827f, 0x948978, 0x7c4931];
/** Open topped baskets. Rails are tangent to the same tapered form
 * as the vertical ribs, so the cutouts are real negative space. */
export function hamper(f: Supply, p: Point, a: number, seed = 0, scale = 1) {
  const t = new Supply(f.near),
    k = seed % 4;
  const paint = plastic(basketColours[k]);
  const h = 0.294,
    detail = f.near;
  const at = (u: number, v: number): V => {
    const phi = tau * u;
    return [
      (0.272 + v * 0.052) * spow(sin(phi), 0.422),
      v * h,
      (0.181 + 0.043 * v) * spow(cos(phi), 0.422),
    ];
  };
  t.block(paint, [0, 0.028, 0], [0.537, 0.056, 0.359], 0.019);
  const n = detail ? 48 : 20;
  const rail = (v: number, r: number, c = paint) =>
    t.tube(
      c,
      Array.from({ length: n + 1 }, (_, i) => at(i / n, v)),
      r,
      detail ? 7 : 5,
      false,
    );
  if (detail) {
    for (let i = 0; i < 48; i++) {
      const u = i / 48;
      const start = at(u, 0.093),
        end = at(u, 0.98);
      const middle = abs(start[2]) < 0.108;
      t.tube(paint, [start, middle ? at(u, 0.721) : end], i % 6 === 0 ? 0.012 : 0.0076, 6);
    }
    for (const j of [0.126, 0.341, 0.518, 0.729, 0.948]) rail(j, 0.0087);
    for (const s of sides) t.block(rub, [s * 0.32, 0.289, 0], [0.032, 0.031, 0.18], 0.012);
  } else {
    t.surface(paint, n, 1, (u, v) => at(u, v), { loop: true });
  }
  rail(0.972, 0.017);
  const count = detail ? 9 : 4;
  for (let i = 0; i < count; i++) {
    const v = (i + 0.5) / count;
    const c = whites[(seed + i * 3) % 7];
    const da = hash2(seed + 13, i + 3);
    const y = 0.126 + 0.259 * v;
    cushion(
      t,
      c,
      [0.077 * sin(i * 4 + seed), y, 0.033 * cos(i * 8)],
      [0.37, 0.136, 0.236],
      da * 0.97 - 0.41,
      0.49 * sin(i * 4),
      i + seed,
      0,
    );
  }
  if (detail) {
    const folded = new Supply(true);
    drape(folded, 0x97a8ab, [-0.056, 0.391, 0.054], 0.254, 0.306, 0.319, seed);
    t.put(folded.g, [0, 0, 0], PI);
  }
  f.put(t.g, p, a, 0, 0, scale);
}

function linenTrolley(f: Construction) {
  const tube = steel(0x9a9e98);
  for (const s of sides) {
    for (const k of sides) castor(f, [s * 0.32, 0, k * 0.208], s * k * 0.58);
    f.tube(
      iron,
      [
        [-0.377, 0.154, s * 0.208],
        [0.38, 0.154, s * 0.208],
      ],
      0.022,
      8,
    );
    f.cord(
      tube,
      [
        [s * 0.321, 0.15, -0.212],
        [s * 0.378, 0.816, -0.243],
        [s * 0.372, 0.889, -0.19],
        [s * 0.372, 0.886, 0.18],
        [s * 0.378, 0.82, 0.235],
        [s * 0.319, 0.15, 0.206],
      ],
      0.018,
    );
    f.tube(
      iron,
      [
        [s * 0.317, 0.155, -0.23],
        [s * 0.317, 0.155, 0.23],
      ],
      0.022,
      8,
    );
  }
  f.block(oxide(0x616963), [0, 0.192, 0], [0.704, 0.051, 0.451], 0.017);
  hamper(f, [0, 0.214, 0], -0.066, 0, 1.145);
  linens(f, [0.08, 0.671, -0.022], 3, 0.14, 1);
  f.block(grip(0x353739), [0.39, 0.885, 0], [0.062, 0.049, 0.232], 0.021);
}

export function washCart() {
  return spec(
    'service-cart',
    ['desk'],
    {},
    7,
    form('truck', [0, 0.5, 0], [0.927, 1, 0.681], linenTrolley),
  );
}
export function washBasket() {
  return spec(
    'service-basket',
    ['desk'],
    {},
    7,
    form('bag', [0, 0.261, 0], [0.71, 0.522, 0.56], (f) => hamper(f, [0, 0, 0], 0, 3)),
  );
}
export function washTable(long: boolean) {
  const w = long ? 3.736 : 1.601,
    d = long ? 1.304 : 0.84,
    h = 0.801;
  const work = (f: Construction) => {
    trestle(f, w, d, h, coated(), oxide(0x5a6867));
    if (long) {
      for (const s of sides) {
        f.block(iron, [0, 0.471, d * 0.422 * s], [w * 0.814, 0.036, 0.031], 0.006);
        f.tube(
          iron,
          [
            [-1.342, 0.471, d * 0.422 * s],
            [-1.646, 0.281, d * 0.418 * s],
          ],
          0.019,
          8,
        );
        f.tube(
          iron,
          [
            [1.342, 0.471, d * 0.422 * s],
            [1.646, 0.281, d * 0.418 * s],
          ],
          0.019,
          8,
        );
      }
      carton(f, [1.133, 0, -0.006], -0.214, [0.76, 0.421, 0.798], 0xa48461);
      carton(f, [0.494, 0, 0.22], 0.139, [0.536, 0.284, 0.533], 0x947857);
      hamper(f, [-0.834, 0, -0.127], 0.45, 2);
    }
  };
  const surface = (f: Construction) => {
    if (long) {
      hamper(f, [-1.274, 0, -0.081], 0.41, 0, 1.174);
      linens(f, [-0.557, 0, -0.306], 4, 0.275, 1);
      linens(f, [1.375, 0, 0.279], 3, -0.08, 3);
      linens(f, [0.978, 0, 0.189], 1, 0.05, 5);
      soap(f, [1.412, 0, -0.313], -0.221, 0x8e5935, 1.257);
      soap(f, [1.11, 0, -0.382], 0.381, 0x596d76);
      if (f.near) {
        mug(f, [-0.213, 0, -0.411], 0.68, 0x9fada6);
        documentPile(f, [0.48, 0, -0.19], 0.681, 0.014);
        drape(f, 0xa9917c, [0.173, 0.008, -0.217], 0.677, 0.435, 0.583, 0.51);
        drape(f, 0x7b9493, [-0.934, 0.008, -0.311], 0.409, 0.341, 0.432, 2.1);
        const draped = new Supply(true);
        drape(draped, 0x73716c, [0.17, 0.008, -0.144], 0.671, 0.508, 0.617, 2.57);
        f.put(draped.g, [0.149, 0, 0], PI);
      } else f.block(canvas(0x7f7764), [-0.27, 0, 0], [0.882, 0.019, 1.391], 0.007);
    } else {
      linens(f, [0.12, 0, -0.072], 3, 0.16, 1);
      linens(f, [-0.389, 0, 0.118], 2, -0.26, 0);
      soap(f, [0.546, 0, 0.113], -0.461, 0x525d81);
      if (f.near) drape(f, 0xb6c0be, [-0.317, 0.008, -0.041], 0.446, 0.379, 0.451, 3.49);
    }
  };
  return spec(
    long ? 'linen-station' : 'folding-table',
    ['desk'],
    {},
    9,
    form('legs', [0, 0.4005, 0], [w, h, d], work),
    form('towels', [0, h + 0.32, 0], [w, 0.64, d + 0.316], surface),
  );
}

/** A pair of inlet/outlet lines, individual tied-in drain, and left-behind
 * objects on top of the workbench. Line lengths match one bank module. */
export function washingLine(mode: number) {
  return spec(
    'service-demount-' + mode,
    ['counter'],
    { mode },
    9,
    form('rail', [0, 0.492, 0], [2, 0.984, 1.621], (f) => {
      for (const s of sides) {
        const c = s < 0 ? oxide(0x985b3f) : oxide(0x55707b);
        const h = 0.574 + s * 0.056;
        f.lathe(
          c,
          [0, h, -0.729],
          0,
          [
            [-1, 0.033],
            [1, 0.033],
          ],
          f.near ? 12 : 6,
        );
        if (f.near) {
          for (const x of [-0.831, -0.25, 0.391, 0.839]) {
            f.lathe(
              iron,
              [x, h, -0.729],
              0,
              [
                [-0.033, 0.034],
                [-0.022, 0.044],
                [0.022, 0.044],
                [0.033, 0.034],
              ],
              12,
            );
            f.block(iron, [x, h, -0.758], [0.022, 0.051, 0.124]);
          }
        }
        const x = s * 0.493;
        f.tube(
          rub,
          [
            [x, 0.0, -0.754],
            [x, 0.403, -0.747],
          ],
          0.022,
          f.near ? 9 : 6,
        );
        f.lathe(
          brass,
          [x, 0.415, -0.751],
          1,
          [
            [-0.032, 0.031],
            [0.043, 0.037],
          ],
          f.n,
        );
        f.lathe(
          oxide(0x824539),
          [x, 0.418, -0.711],
          2,
          [
            [0, 0.051],
            [0.026, 0.051],
          ],
          f.n,
        );
        f.pin(chrome, x, 0.419, -0.692, 0.011);
        f.block(steel(0x636660), [x - 0.104, 0.381, -0.741], [0.05, 0.759, 0.05], 0.008);
        f.tube(
          c,
          [
            [x, 0.413, -0.742],
            [x, h, -0.729],
          ],
          0.023,
          9,
        );
      }
      if (mode === 1) {
        soap(f, [-0.332, 0, 0.14], 0.364, 0xb67b4d);
        soap(f, [-0.11, 0, 0.244], -0.683, 0xc3baa7, 0.878);
        linens(f, [0.58, 0, -0.141], 3, -0.41, 2);
      } else if (mode === 2) {
        hamper(f, [0.326, 0, -0.074], 0.353, 2);
      } else if (mode === 3 && f.near) {
        const cloth = new Supply(true);
        drape(cloth, 0x879da8, [0.271, 0.009, -0.402], 0.609, 0.25, 0.261, 3.517);
        f.put(cloth.g, [0, 0, 0], PI);
        soap(f, [0.68, 0, -0.103], 0.737, 0x597478);
      }
    }),
  );
}
