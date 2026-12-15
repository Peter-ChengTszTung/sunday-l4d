// The real openings are 8 metres. The slip of columns starts just
// outside the jamb, with relief only a hand's breadth deep at eye level.
import { M, type Paint, type V } from '../realism/forge';
import { brass, iron, sides } from '../realism/supply';
import { industrial, blackIron, ash } from './bogie';
import { ornament, coated, glow, type Construction } from './surfaces';
const { PI, sin, cos, abs, pow } = Math;
const gilt = industrial(0xc39041);
const parchment = industrial(0xe0c392);
const oxidised = industrial(0x35504f);
const wine = industrial(0x6f3731);
const dull: Paint = [0x48382e, M.glass];
const bulb: Paint = [0xf8d683, M.opal];
const gem = glow(0xe3984f);
const ink = coated(0.421);

function finial(f: Construction, x: number, y: number, h: number, dark: boolean) {
  const near = f.near;
  const n = near ? 20 : 8;
  const outline: V = [x, y, 0.021];
  f.lathe(
    oxidised,
    outline,
    1,
    [
      [0, 0.64],
      [0.106 * h, 0.596],
      [0.121 * h, 0.68],
      [0.178 * h, 0.641],
      [0.387 * h, 0.564],
      [0.527 * h, 0.362],
      [0.686 * h, 0.153],
      [0.85 * h, 0.063],
      [0.943 * h, 0.019],
    ],
    n,
  );
  f.lathe(
    gilt,
    outline,
    1,
    [
      [h * 0.297, 0.628],
      [h * 0.314, 0.634],
      [h * 0.331, 0.606],
    ],
    n,
  );
  if (near) {
    for (let j = 0; j < 8; j++) {
      const a = j * PI * 0.25;
      const point = (v: number, r: number): V => [x + cos(a) * r, y + h * v, 0.021 + sin(a) * r];
      f.tube(
        brass,
        [
          point(0.18, 0.639),
          point(0.398, 0.561),
          point(0.531, 0.367),
          point(0.688, 0.155),
          point(0.845, 0.066),
        ],
        0.027,
        5,
      );
    }
  }
  f.oval(gilt, [x, y + 0.927 * h, 0.021], [0.112, 0.156, 0.112], near ? 14 : 7, near ? 8 : 4);
  if (dark)
    f.tube(
      blackIron,
      [
        [x, y + h * 0.872, 0.02],
        [x, y + h * 1.116, 0.02],
      ],
      [0.049, 0.006],
      6,
    );
}

function medallion(f: Construction, x: number, y: number, z: number, night: boolean) {
  const at: V = [x, y, z];
  const n = f.near ? 44 : 14;
  f.lathe(
    gilt,
    at,
    2,
    [
      [-0.191, 1.194],
      [0.033, 1.279],
      [0.094, 1.229],
      [0.124, 1.082],
      [0.146, 1.122],
      [0.176, 1.061],
    ],
    n,
  );
  f.lathe(
    ink,
    at,
    2,
    [
      [0.142, 1.047],
      [0.193, 1.032],
    ],
    n,
  );
  const crown = night ? gem : parchment;
  if (night) {
    // A waning crescent in raised repoussé metal.
    f.surface(crown, 4, n, (u, v): V => {
      const a = (v - 0.5) * 4.116;
      const q = (v - 0.5) * 2.208;
      const X = -0.838 * cos(a) * (1 - u) + (0.943 - 1.318 * cos(q)) * u;
      const Y = 0.814 * sin(a) * (1 - u) + 0.816 * sin(q) * u;
      return [x + X, y + Y, z + 0.208 + 0.141 * sin(u * PI) * sin(v * PI)];
    });
    for (let j = 0; j < 4; j++) {
      const p = [0.18, 0.471, 0.731, 0.338][j];
      f.oval(bulb, [x + p, y + 0.496 * sin(4 * j + 0.317), z + 0.241], [0.057, 0.057, 0.046], 8, 4);
    }
  } else {
    for (let j = 0; j < 18; j++) {
      const a = (j * PI) / 9;
      const pt = (b: number, r: number): V => [x + cos(b) * r, y + sin(b) * r, z + 0.218];
      f.face(
        j % 2 ? gilt : bulb,
        [pt(a - 0.137, 0.412), pt(a, j % 2 ? 0.92 : 0.731), pt(a + 0.137, 0.412)],
        [0, 0, 1],
      );
    }
    f.oval(gem, [x, y, z + 0.197], [0.374, 0.374, 0.092], n, 8);
  }
  if (f.near)
    for (let j = 0; j < 41; j++) {
      const a = (2 * PI * j) / 41;
      f.pin(brass, x + 1.178 * cos(a), y + 1.178 * sin(a), z + 0.116, 0.039);
    }
}

function entrance(dark: boolean) {
  return ornament(dark ? 'crypt-proscenium' : 'park-proscenium', 14.176, 11.092, 3.048, 38, (f) => {
    const n = f.near ? 16 : 5;
    const band = dark ? wine : parchment;
    const p = coated();
    for (const s of sides) {
      const x = s * 5.06;
      // Galvanised fluted pilasters, high lantern and cap.
      f.block(ink, [x, 3.319, -0.271], [1.993, 6.638, 0.79], 0.061);
      f.block(p, [x, 3.36, 0.061], [1.767, 6.59, 0.171], 0.029);
      for (const u of sides) f.block(gilt, [x + 0.783 * u, 3.41, 0.157], [0.073, 5.333, 0.029]);
      f.block(ash, [x, 0.283, -0.137], [1.986, 0.566, 0.656], 0.026);
      f.block(gilt, [x, 0.605, 0.074], [1.94, 0.116, 0.242], 0.018);
      for (let j = -2; j <= 2; j++) {
        const px = x + j * 0.272;
        f.lathe(
          j % 2 === 0 ? p : ink,
          [px, 0.671, 0.098],
          1,
          [
            [0, 0.125],
            [0.17, 0.113],
            [2.41, 0.096],
            [2.57, 0.134],
          ],
          n,
        );
        if (f.near)
          f.lathe(
            brass,
            [px, 0.737, 0.098],
            1,
            [
              [0, 0.133],
              [0.053, 0.132],
            ],
            n,
          );
      }
      f.block(ink, [x, 3.314, 0.026], [1.93, 0.266, 0.517], 0.035);
      f.block(gilt, [x, 3.462, 0.122], [1.888, 0.069, 0.477], 0.014);
      f.lathe(
        oxidised,
        [x, 6.331, 0.01],
        1,
        [
          [0, 0.843],
          [0.27, 0.776],
          [0.368, 0.846],
          [0.479, 0.817],
          [0.543, 0.614],
        ],
        n,
      );
      f.lathe(
        dark ? gem : bulb,
        [x, 6.81, 0.01],
        1,
        [
          [0, 0.548],
          [0.291, 0.591],
          [0.748, 0.497],
          [1.009, 0.402],
        ],
        n,
      );
      for (let i = 0; i < 8; i++) {
        const a = (i * PI) / 4;
        f.tube(
          blackIron,
          [
            [x + cos(a) * 0.581, 6.773, 0.012 + sin(a) * 0.581],
            [x + cos(a) * 0.542, 7.909, 0.012 + sin(a) * 0.542],
          ],
          0.051,
          5,
        );
      }
      f.block(gilt, [x, 7.852, 0], [1.439, 0.149, 1.439], 0.03);
      finial(f, x, 7.91, dark ? 2.623 : 1.746, dark);
      f.block(ink, [x, 4.962, 0.082], [1.43, 2.639, 0.332], 0.066);
      for (let i = 0; i < 8; i++) {
        const y = 3.943 + 0.281 * i;
        f.block(gilt, [x, y, 0.277], [1.09, 0.097, 0.097], 0.017);
        f.oval(i % 3 ? bulb : dull, [x, y, 0.342], [0.094, 0.093, 0.094], n, 4);
      }
    }
    f.block(ink, [0, 5.037, -0.092], [8.494, 2.947, 1.332], 0.11);
    // Eave projects, the dark ribbed soffit is visible from inside.
    f.block(gilt, [0, 3.746, 0.424], [12.942, 0.181, 1.628], 0.061);
    f.block(ink, [0, 3.989, 0.38], [13.219, 0.422, 1.926], 0.089);
    f.block(band, [0, 4.196, 0.276], [13.007, 0.073, 2.184], 0.026);
    if (f.near)
      for (let k = -8; k <= 8; k++)
        f.block(ash, [k * 0.742, 3.633, 0.582], [0.072, 0.066, 1.223], 0.01);
    for (let i = 0; i < 51; i++) {
      const x = (i - 25) * 0.251;
      const off = (i > 27 && i < 33) || i === 9 || i === 14;
      if (f.near)
        f.lathe(
          blackIron,
          [x, 3.967, 1.33],
          2,
          [
            [-0.062, 0.093],
            [0.04, 0.093],
          ],
          8,
        );
      f.oval(
        off ? dull : bulb,
        [x, 3.967, 1.39],
        [0.079, 0.079, 0.084],
        f.near ? 10 : 4,
        f.near ? 4 : 3,
      );
    }
    f.block(p, [0, 5.049, 0.634], [8.231, 1.862, 0.414], 0.036);
    for (const k of sides)
      f.block(gilt, [0, 5.049 + k * 0.806, 0.861], [8.117, 0.082, 0.082], 0.019);
    for (const k of sides) f.block(gilt, [k * 4.002, 5.049, 0.862], [0.084, 1.601, 0.093], 0.011);
    // Pressed metal sunburst and curved cornice. In the dark ride
    // the highest point is a steep gable, with a separate moon insert.
    const count = dark ? 24 : 32;
    const r = (u: number) => (dark ? 2.576 * pow(1 - abs(u), 2.16) : 1.839 * pow(1 - u * u, 0.721));
    const at = (u: number, h: number, z: number): V => [u * 4.481, 5.974 + h * (0.638 + r(u)), z];
    for (let j = 0; j < count; j++) {
      const a = (2 * j) / count - 1,
        b = (2 * (j + 1)) / count - 1;
      f.face(
        j % 2 ? p : ink,
        [at(a, 0, 0.442), at(b, 0, 0.442), at(b, 1, 0.442), at(a, 1, 0.442)],
        [0, 0, 1],
      );
      f.face(ink, [at(a, 0, -0.46), at(b, 0, -0.46), at(b, 1, -0.46), at(a, 1, -0.46)], [0, 0, -1]);
      f.face(
        oxidised,
        [at(a, 1, -0.46), at(b, 1, -0.46), at(b, 1, 0.442), at(a, 1, 0.442)],
        [0, 1, 0],
      );
      if (f.near) f.tube(brass, [at(a, 0.049, 0.471), at(a, 0.969, 0.471)], 0.029, 6);
    }
    const edge = (h: number, z: number) =>
      Array.from({ length: count + 1 }, (_, i) => at((2 * i) / count - 1, h, z));
    f.tube(gilt, edge(1, 0.462), 0.107, n);
    f.tube(band, edge(0.886, 0.498), 0.06, n);
    f.tube(
      gilt,
      [
        [-4.403, 5.982, 0.619],
        [4.403, 5.982, 0.619],
      ],
      0.053,
      n,
    );
    medallion(f, 0, 7.049, 0.713, dark);
  });
}
export const playhouses = [entrance(true), entrance(false)];

// Narrow setback at the brick cornice, stepped skirt and curving
// finials. Cut short whenever a doorway interrupts the wall run.
export const valance = ornament('park-gallery', 8.02, 2.47, 2.253, 31, (f) => {
  const shade = coated();
  f.block(ink, [0, 0.213, -0.133], [8, 0.354, 1.09], 0.056);
  f.block(gilt, [0, 0.064, -0.093], [8, 0.128, 1.3], 0.018);
  f.block(shade, [0, 0.434, -0.059], [7.991, 0.25, 1.028]);
  f.block(brass, [0, 0.509, 0.481], [7.992, 0.076, 0.084], 0.013);
  const path: V[] = [];
  for (let j = 0; j < 16; j++) {
    const p = -4 + j * 0.5;
    const v = (x: number, h: number, z: number): V => [p + x * 0.5, h + 0.562, z];
    const a = ((j + 1) * PI) / 16,
      b = (j * PI) / 16;
    const hi = 0.183 + 0.811 * pow(sin(b), 1.389),
      lo = 0.183 + 0.811 * pow(sin(a), 1.389);
    f.face(
      j % 4 === 0 ? ink : shade,
      [v(0, 0, 0.261), v(1, 0, 0.261), v(1, lo, 0.261), v(0, hi, 0.261)],
      [0, 0, 1],
    );
    f.face(ink, [v(0, 0, 0.1), v(1, 0, 0.1), v(1, lo, 0.1), v(0, hi, 0.1)], [0, 0, -1]);
    path.push(v(0, hi, 0.177));
    if (j === 15) path.push(v(1, lo, 0.177));
    if (f.near) f.oval(iLamp(j), [p + 0.25, 0.232, 0.441], [0.045, 0.045, 0.049], 7, 4);
  }
  f.tube(oxidised, path, 0.134, f.near ? 12 : 6);
  f.tube(
    gilt,
    path.map(([x, y, z]): V => [x, y, z + 0.142]),
    0.039,
    6,
  );
  f.oval(brass, [0, 1.621, 0.179], [0.193, 0.277, 0.193], 10, 6);
  f.oval(bulb, [0, 2.009, 0.179], [0.156, 0.182, 0.156], 10, 6);
  function iLamp(j: number) {
    return j === 7 || j === 4 ? dull : bulb;
  }
});
export const facades = [
  { x: 386, z: 108, yaw: 0, ink: 0x71302d, title: 'HAUNTED HOUSE', night: true, span: 4 },
  { x: 386, z: 132, yaw: PI, ink: 0x327371, title: 'MIRROR HOUSE', night: false, span: 4 },
  { x: 344, z: 174, yaw: -PI / 2, ink: 0x327371, title: 'MIRROR HOUSE', night: false, span: 3 },
  { x: 686, z: 296, yaw: 0, ink: 0x655d80, title: 'NAP PAVILION', night: false, span: 0 },
];

// Strip of renovated and abandoned shopfronts. The upper screen
// hides piping behind it. Vary the position of the illuminated bays.
export const hood = ornament('carnival-bay', 8.1, 2.1, 5.2, 24, (f) => {
  const base = coated(),
    n = f.near ? 14 : 5;
  f.block(blackIron, [0, 0.716, 0.638], [7.979, 0.271, 1.774], 0.037);
  f.block(gilt, [0, 0.622, 1.542], [7.997, 0.079, 0.11], 0.014);
  f.block(base, [0, 0.842, 1.512], [7.977, 0.324, 0.102], 0.008);
  f.block(gilt, [0, 1.037, 1.558], [7.997, 0.061, 0.092], 0.009);
  for (let z = -3; z <= 3; z += 2) {
    f.tube(
      oxidised,
      [
        [z, 0.061, 0.035],
        [z, 0.411, 0.676],
        [z, 0.711, 1.447],
      ],
      0.064,
      n,
    );
    f.block(ink, [z, 0.331, -0.019], [0.157, 0.662, 0.191], 0.01);
    f.block(iron, [z, 0.421, 0.571], [0.074, 0.42, 0.068]);
  }
  const m = f.near ? 20 : 10;
  for (let k = 0; k < m; k++) {
    const x = (8 * k) / m - 4,
      dx = 8 / m;
    f.face(
      (f.near ? k % 4 < 2 : k % 2 === 1) ? base : ink,
      [
        [x, 1.036, 1.583],
        [x + dx, 1.036, 1.583],
        [x + dx, 1.888, -0.051],
        [x, 1.888, -0.051],
      ],
      [0, 1, 0],
    );
    if (f.near || !(k % 2))
      f.oval(
        k % 5 === 1 ? dull : bulb,
        [x + 0.2, 0.777, 1.557],
        [0.056, 0.056, 0.068],
        f.near ? 8 : 4,
        3,
      );
  }
  f.block(ink, [0, 1.194, 0.048], [8, 1.368, 0.383], 0.012);
  f.block(gilt, [0, 1.929, 0.041], [8, 0.121, 0.419], 0.02);
  for (const s of sides)
    f.face(
      ink,
      [
        [s * 3.996, 0.853, 0.005],
        [s * 3.996, 0.853, 1.586],
        [s * 3.996, 1.044, 1.586],
        [s * 3.996, 1.881, 0.033],
      ],
      [s, 0, 0],
    );
});
export const rim = ornament('rooftop-letterboard', 17.5, 4.361, 3.827, 44, (f) => {
  const n = f.near ? 14 : 6;
  for (const s of sides) {
    for (let j = 1; j <= 3; j++) {
      const x = s * (3.831 + 1.416 * j);
      f.block(ink, [x, 1.348, 0], [0.188, 2.696, 0.227]);
      f.tube(
        ash,
        [
          [x, 2.112, -0.013],
          [x, 0.064, -1.517],
        ],
        0.054,
        n,
      );
    }
    for (let i = 0; i < 3; i++) {
      const w = 2.88 - i * 0.616;
      const j = s * (5.531 + w * 0.5);
      f.block(gilt, [j, 0.79 + i * 0.53, 0.137], [w, 0.506, 0.181], 0.046);
      f.block(ink, [j, 0.79 + i * 0.53, 0.236], [w - 0.132, 0.379, 0.097], 0.014);
    }
    const x = s * 5.631;
    finial(f, x, 2.149, 1.996, false);
    f.block(ink, [x, 1.23, 0.167], [0.647, 2.442, 0.341]);
    for (let j = 0; j < 6; j++)
      f.oval(j === 1 ? dull : bulb, [x, 0.297 + 0.318 * j, 0.352], [0.094, 0.095, 0.069], n, 3);
  }
  f.block(ink, [0, 1.619, -0.041], [11.121, 2.218, 0.339], 0.048);
  for (const k of sides)
    f.block(brass, [0, 1.619 + 0.993 * k, 0.127], [10.985, 0.139, 0.127], 0.022);
  f.block(oxidised, [0, 0.444, 0.074], [11.906, 0.207, 0.489], 0.038);
  f.block(oxidised, [0, 2.706, 0.036], [11.514, 0.14, 0.509], 0.044);
  if (f.near)
    for (const k of sides) {
      for (let i = 0; i < 24; i++) {
        const x = i * 0.443 - 5.156;
        f.oval(
          (i + 2 * k) % 9 ? bulb : dull,
          [x, 1.624 + 0.993 * k, 0.214],
          [0.051, 0.051, 0.055],
          8,
          4,
        );
      }
    }
  f.oval(gilt, [0, 2.761, 0], [1.076, 0.857, 0.144], n * 2, n);
  f.oval(ink, [0, 2.801, 0.088], [0.934, 0.681, 0.144], n * 2, n);
  for (let k = 0; k < 5; k++) {
    const a = (k * 2 * PI) / 5;
    const v = (b: number, r: number): V => [sin(b) * r, 2.947 + cos(b) * r, 0.253];
    f.face(bulb, [v(a, 0.548), v(a + 0.628, 0.234), v(a, 0.063), v(a - 0.628, 0.234)], [0, 0, 1]);
  }
});
export const fronts = [
  { x: 304, z: 208, a: PI, title: 'SNOOZELAND', n: 4, h: 6.5, ink: 0x8e3e2c },
  { x: 304, z: 140, a: 0, title: '', n: 1, h: 6.5, ink: 0x916333 },
  { x: 608, z: 296, a: 0, title: 'MIDWAY CARNIVAL', n: 8, h: 6.8, ink: 0x80403a },
  { x: 601, z: 342, a: PI, title: 'SNOOZELAND', n: 3, h: 6.8, ink: 0x3a635f },
];
