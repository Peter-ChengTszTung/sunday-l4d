// Environmental control and ticket cabinets. The client draws the sign
// and indicator lamps. Interactions, reach and progression live in shared/.
import { hash2 } from '../../../shared/level';
import {
  spec,
  form,
  Construction,
  furnish,
  paintFor,
  coated,
  glass,
  lit,
  type Placement,
} from './surfaces';
import { nickel, brushed, pitch, pale } from './joinery';
import { M, mixPaint, type Point, type Paint } from '../realism/forge';
import { Supply, ink, iron, graphite, rub, paper, chalk, plastic, sides } from '../realism/supply';
import { oxide } from '../realism/workshop';

import { imprint, inkplate } from '../realism/imprint';

const { sin, cos, abs, floor, PI } = Math;

import { screen, keyboard, telephone } from './office';

const almond = plastic(0xc9c6b2),
  dark = plastic(0x333737);
const live = lit(0x6acf94),
  stop = lit(0xff7340);
export function push(f: Supply, p: Point, c: Paint, r = 0.026, axis: 1 | 2 = 2) {
  const n = f.near ? 14 : 7;
  f.lathe(
    iron,
    p,
    axis,
    [
      [-0.21 * r, r * 1.21],
      [0.118 * r, r * 1.19],
      [0.261 * r, r],
    ],
    n,
  );
  f.lathe(
    c,
    p,
    axis,
    [
      [0.248 * r, r * 0.817],
      [0.578 * r, r * 0.81],
      [0.693 * r, r * 0.717],
    ],
    n,
  );
}
export function dialFace(f: Supply, p: Point, r: number, angle: number, glow = false) {
  const [x, y, z] = p,
    n = f.near ? 24 : 9;
  f.lathe(
    nickel,
    p,
    2,
    [
      [-r * 0.2, r],
      [r * 0.216, r],
      [r * 0.29, r * 0.943],
    ],
    n,
  );
  f.lathe(
    pitch,
    p,
    2,
    [
      [r * 0.288, r * 0.912],
      [r * 0.329, r * 0.886],
    ],
    n,
  );
  const depth = r * 0.344;
  f.lathe(
    glow ? [0xd5bd8c, M.lamp] : pale,
    p,
    2,
    [
      [r * 0.327, r * 0.804],
      [depth, r * 0.805],
    ],
    n,
  );
  if (!f.near) return;
  for (let i = 0; i < 19; i++) {
    const a = -2.06 + (i / 18) * 4.12;
    const len = i % 3 ? 0.55 : 0.413;
    f.tube(
      i > 14 ? oxide(0xb54735) : ink,
      [
        [x + sin(a) * len * r, y + cos(a) * len * r, z + depth + 0.0009],
        [x + sin(a) * 0.716 * r, y + cos(a) * 0.716 * r, z + depth + 0.0009],
      ],
      r * (i % 3 ? 0.012 : 0.021),
      5,
    );
  }
  f.tube(
    oxide(0x8e3428),
    [
      [x - sin(angle) * 0.173 * r, y - cos(angle) * 0.173 * r, z + depth + 0.002],
      [x + sin(angle) * 0.706 * r, y + cos(angle) * 0.706 * r, z + depth + 0.002],
    ],
    r * 0.027,
    6,
  );
  f.pin(pitch, x, y, z + depth + 0.004, 0.089 * r);
  f.print(ink, 'BAR', x, y - 0.37 * r, z + depth + 0.0007, r * 0.15);
}
/** Folded steel base, common front and service access on the other side. */
export function cabinets(f: Construction, w: number, d: number, h: number, split = true) {
  const r = w * 0.5,
    b = d * 0.5;
  const c = coated(0.89);
  f.block(pitch, [0, 0.061, 0], [w - 0.104, 0.122, d - 0.123], 0.018);
  f.block(c, [0, 0.067, 0], [w, 0.048, d], 0.014);
  f.block(coated(0.818), [0, 0.5 * h + 0.057, 0], [w - 0.044, h - 0.114, d - 0.038], 0.024);
  f.block(iron, [0, h - 0.02, 0], [w - 0.021, 0.033, d - 0.026], 0.009);
  for (const a of sides) {
    f.block(c, [a * (r - 0.031), h * 0.5 + 0.037, 0], [0.057, h - 0.141, d - 0.073], 0.015);
    for (const s of sides) {
      f.block(
        brushed,
        [a * (r - 0.077), h * 0.5 + 0.048, s * (b - 0.023)],
        [0.037, h - 0.131, 0.038],
        0.009,
      );
    }
  }
  for (const side of sides) {
    const front = new Construction(f.near, {});
    const count = side > 0 && split ? 2 : 1;
    const panel = (w - 0.17) / count;
    for (let i = 0; i < count; i++) {
      const x = panel * (i - (count - 1) * 0.5);
      const y = h * 0.5 + 0.037;
      front.block(pitch, [x, y, -0.011], [panel - 0.006, h - 0.183, 0.029], 0.006);
      front.block(coated(), [x, y, 0.004], [panel - 0.023, h - 0.196, 0.033], 0.009);
      const anchor = x + panel * 0.5;
      front.block(graphite, [anchor - 0.081, y + 0.093, 0.027], [0.064, 0.147, 0.028], 0.009);
      front.block(brushed, [anchor - 0.081, y + 0.093, 0.041], [0.039, 0.11, 0.016], 0.005);
      front.pin(pitch, anchor - 0.081, y + 0.139, 0.052, 0.009);
      if (f.near)
        for (const s of sides) {
          front.block(
            coated(0.713),
            [x - panel * 0.5 + 0.016, y + 0.271 * h * s, 0.03],
            [0.063, 0.076, 0.009],
            0.003,
          );
          front.lathe(
            nickel,
            [x - panel * 0.5 + 0.015, y + 0.271 * h * s, 0.04],
            1,
            [
              [-0.051, 0.011],
              [0.051, 0.011],
            ],
            9,
          );
          front.pin(iron, x - panel * 0.5 + 0.034, y + 0.271 * h * s, 0.036, 0.008);
        }
      if ((side < 0 || i === 1) && h > 0.613)
        front.vents(x, 0.289, 0.023, panel * 0.663, 0.163, 8, c);
      if (f.near && i === 0 && panel > 0.386) {
        imprint(
          front,
          side === -1 ? inkplate.manifest : inkplate.numbers,
          [x - 0.039, y - 0.021, 0.0214],
          0.153,
          0.131,
        );
      }
    }
    f.put(front.g, [0, 0, b * side], side === -1 ? PI : 0);
  }
}
function rack(f: Construction, medical: boolean) {
  const top = 1.93;
  const edge = medical ? almond : graphite;
  const w = 1.293,
    r = w * 0.5;
  const paint = coated();
  // Plinth and the recessed upper instrument bay.
  const lower = new Construction(f.near, {});
  cabinets(lower, w, 0.945, 0.939);
  f.put(lower.g, [0, 0, -0.062]);
  f.block(coated(0.88), [0, 1.411, -0.238], [w - 0.022, 1.006, 0.594], 0.027);
  f.block(edge, [0, 1.476, 0.067], [w - 0.096, 0.84, 0.039], 0.013);
  f.block(paint, [0, top - 0.043, -0.165], [w, 0.086, 0.799], 0.016);
  f.block(iron, [0, top - 0.087, 0.187], [w - 0.096, 0.021, 0.116], 0.007);
  f.block(
    medical ? lit(0xb6d5c7) : [0xffc678, M.lamp],
    [0, top - 0.101, 0.192],
    [w - 0.165, 0.018, 0.061],
    0.003,
  );
  for (const s of sides) {
    const x = s * (r - 0.038);
    f.block(paint, [x, 1.421, -0.117], [0.076, 0.921, 0.812], 0.019);
    f.block(brushed, [x, 1.43, 0.278], [0.049, 0.846, 0.026], 0.007);
    for (let i = 0; i < 4; i++) f.pin(iron, x, 1.14 + 0.215 * i, 0.293, 0.009);
    const vent = new Construction(f.near, {});
    vent.vents(0, 0, 0, 0.491, 0.154, 7, coated(0.849));
    f.put(vent.g, [s * r, 1.603, -0.107], (s * PI) / 2);
  }
  const rear = new Construction(f.near, {});
  rear.vents(0, 1.158, 0, 0.91, 0.209, 9, coated(0.734));
  rear.block(coated(), [0, 1.578, -0.002], [1.09, 0.372, 0.027], 0.012);
  rear.serial(0.315, 1.696, 0.012);
  imprint(rear, medical ? inkplate.notice : inkplate.alert, [0, 1.568, 0.0123], 0.217, 0.191);
  f.put(rear.g, [0, 0, -0.536], PI);
  f.block(iron, [0, 0.941, 0.036], [w + 0.006, 0.077, 1.155], 0.021);
  f.block(edge, [0, 1.003, 0.251], [w - 0.065, 0.101, 0.728], 0.016);
  f.block(paint, [0, 1.052, 0.263], [w - 0.051, 0.034, 0.722], 0.011);
  f.block(rub, [0, 1.026, 0.619], [w - 0.083, 0.043, 0.029], 0.007);
}
function power(f: Construction) {
  rack(f, false);
  const accented = oxide(f.colour('accent'));
  const m = new Construction(f.near, {});
  screen(m, inkplate.console, 0.662, 0.411);
  f.put(m.g, [-0.159, 1.509, 0.168], 0, -0.088);
  f.block(pitch, [0.357, 1.503, 0.099], [0.307, 0.612, 0.053], 0.006);
  f.block(coated(0.889), [0.357, 1.503, 0.13], [0.288, 0.594, 0.02], 0.005);
  f.block(brushed, [-0.163, 1.775, 0.111], [0.682, 0.093, 0.061], 0.011);
  f.block(dark, [-0.163, 1.775, 0.146], [0.661, 0.078, 0.011], 0.005);
  f.print(chalk, f.text('signText'), -0.163, 1.775, 0.152, 0.046);
  for (const s of sides)
    dialFace(f, [0.354, 1.577 + s * 0.111, 0.146], 0.099, s < 0 ? 0.493 : -0.8);
  f.print(ink, 'LINE', 0.354, 1.763, 0.141, 0.032);
  for (let i = 0; i < 4; i++) {
    push(
      f,
      [0.263 + 0.065 * i, 1.286, 0.144],
      i === 1 ? live : i === 3 ? stop : glass(0x482c23),
      0.023,
    );
  }
  // Breakers and warning lamps below the diagram.
  f.block(iron, [-0.16, 1.191, 0.106], [0.668, 0.127, 0.043], 0.006);
  for (let j = 0; j < 7; j++) {
    const x = -0.415 + j * 0.089;
    f.block(pitch, [x, 1.189, 0.134], [0.078, 0.091, 0.033], 0.005);
    f.block(
      j === 4 ? accented : almond,
      [x, 1.189 + (j === 4 ? -0.021 : 0.023), 0.155],
      [0.069, 0.042, 0.023],
      0.005,
    );
  }
  const keys = new Supply(f.near);
  keyboard(keys);
  f.put(keys.g, [-0.138, 1.069, 0.473], 0.018);
  const crash = new Construction(f.near, {});
  crash.block(dark, [0, 0.071, 0], [0.324, 0.142, 0.294], 0.011);
  crash.block(accented, [0, 0.146, 0], [0.318, 0.037, 0.285], 0.009);
  crash.lathe(
    pitch,
    [0, 0.163, 0],
    1,
    [
      [0, 0.092],
      [0.013, 0.087],
      [0.023, 0.063],
    ],
    f.n,
  );
  crash.lathe(
    plastic(0xb84027),
    [0, 0.183, 0],
    1,
    [
      [0, 0.043],
      [0.021, 0.044],
      [0.036, 0.077],
      [0.065, 0.076],
      [0.072, 0.064],
    ],
    f.n,
  );
  crash.print(ink, 'STOP', 0, 0.1655, 0.111, 0.031, true);
  f.put(crash.g, [0.389, 1.069, 0.412]);

  if (f.near) {
    f.block(graphite, [-0.493, 1.134, 0.438], [0.129, 0.136, 0.236], 0.013);
    f.dial(-0.493, 1.146, 0.554, 0.045, 0.67);
    f.serial(0.167, 0.758, 0.4313);
    f.cord(
      rub,
      [
        [-0.546, 1.084, 0.307],
        [-0.581, 1.142, 0.513],
        [-0.634, 1.047, 0.544],
        [-0.72, 0.869, 0.473],
        [-0.723, 0.653, 0.09],
        [-0.628, 0.612, -0.134],
      ],
      0.011,
    );
  }
}

function diagnostics(f: Construction) {
  rack(f, true);
  const q = new Construction(f.near, {});
  screen(q, inkplate.pulse, 0.977, 0.545, true);
  f.put(q.g, [0, 1.504, 0.184], 0, -0.086);
  const k = new Supply(f.near);
  keyboard(k, true);
  f.put(k.g, [-0.016, 1.069, 0.443]);
  const desk = new Construction(f.near, {});
  telephone(desk);
  f.put(desk.g, [0.403, 1.069, 0.424], -0.21);
  f.block(coated(0.534), [-0.417, 1.091, 0.441], [0.208, 0.048, 0.246], 0.009);
  for (let i = 0; i < 6; i++) {
    const x = -0.466 + 0.088 * (i % 2),
      z = 0.369 + floor(i / 2) * 0.068;
    push(f, [x, 1.116, z], i === 4 ? live : i === 3 ? stop : almond, 0.026, 1);
  }
  f.print(ink, 'REM 04', 0, 1.157, 0.088, 0.041);
  if (!f.near) return;
  f.block(brushed, [-0.178, 1.157, 0.101], [0.037, 0.093, 0.052], 0.009);
  f.pin(pitch, -0.178, 1.158, 0.132, 0.014);
  f.cord(
    rub,
    [
      [-0.178, 1.158, 0.128],
      [-0.19, 1.151, 0.207],
      [-0.164, 1.082, 0.306],
      [-0.09, 1.079, 0.349],
      [0, 1.084, 0.379],
    ],
    0.006,
  );
  const pocket = new Construction(true, {});
  pocket.block(almond, [0, 0, 0], [0.311, 0.244, 0.066], 0.012);
  pocket.block(dark, [0, 0.085, 0.004], [0.291, 0.079, 0.049], 0.009);
  pocket.block(paper(0xd2cbb4), [0, 0.149, 0.005], [0.249, 0.156, 0.021], 0.003);
  imprint(pocket, inkplate.file, [0, 0.148, 0.0161], 0.238, 0.149);
  f.put(pocket.g, [0.673, 1.202, 0.024], PI / 2);
}

import { profile } from './joinery';
/** The original Night Shift cabinet. Cut vinyl, counter hand-rest and
 * sprung coin return, all under an overhanging speaker marquee. */
function machine(f: Construction, number: number) {
  const dead = number < 0;
  const index = Math.max(0, number);
  const name = ['NIGHT SHIFT', 'TIDELINE', 'HOT RAIL', 'ORBIT'][index];
  const primary = [0xdbac7e, 0x6ea8ac, 0xb84b35, 0x9968bd][index];
  const w = 0.974,
    a = w * 0.5,
    edge = coated();
  const cut: [number, number][] = [
    [0.03, -0.656],
    [1.671, -0.656],
    [1.893, -0.474],
    [1.93, -0.368],
    [1.93, 0.338],
    [1.828, 0.567],
    [1.676, 0.553],
    [1.61, 0.284],
    [1.147, 0.401],
    [1.12, 0.657],
    [1.044, 0.731],
    [0.937, 0.724],
    [0.899, 0.66],
    [0.857, 0.571],
    [0.748, 0.457],
    [0.097, 0.457],
    [0.03, 0.413],
  ];
  f.block(pitch, [0, 0.043, -0.116], [w - 0.015, 0.086, 1.046], 0.019);
  for (const s of sides) {
    const x = a * s;
    profile(f, edge, rub, x, 0.044, cut);
    const v = new Supply(f.near);
    const c = paper(dead ? 0x925c46 : primary);
    const black = oxide(0x1f2225);
    // Translucent-looking screenprinted skyline in metallic vinyl.
    const bands = new Supply(f.near);
    for (let i = 0; i < 4; i++) {
      const y = 0.296 + i * 0.127;
      bands.face(
        i === 1 ? c : black,
        [
          [-0.418, y, 0],
          [0.481, y + 0.238, 0],
          [0.481, y + 0.342, 0],
          [-0.418, y + 0.104, 0],
        ],
        [0, 0, 1],
      );
    }
    v.put(bands.g, [0, 0, 0.0007]);
    v.lathe(
      black,
      [-0.077, 1.267, 0.001],
      2,
      [
        [0, 0.307],
        [0.001, 0.307],
      ],
      f.near ? 40 : 18,
    );
    v.lathe(
      c,
      [-0.077, 1.267, 0.002],
      2,
      [
        [0, 0.266],
        [0.001, 0.266],
      ],
      f.near ? 40 : 18,
    );
    v.lathe(
      black,
      [-0.001, 1.319, 0.003],
      2,
      [
        [0, 0.196],
        [0.001, 0.196],
      ],
      f.near ? 40 : 18,
    );
    v.block(black, [0.031, 1.172, 0.004], [0.531, 0.106, 0.002]);
    v.print(chalk, name, 0.033, 1.172, 0.0057, 0.052);
    for (let i = 0; i < 13; i++) {
      const h = 0.182 * hash2(i * 79 + 11, 94) + 0.043;
      v.block(black, [-0.333 + 0.055 * i, 0.935 + h * 0.5, 0.006], [0.056, h, 0.001]);
    }
    for (const y of [0.194, 1.632])
      for (const t of sides) v.pin(brushed, 0.349 * t, y, 0.001, 0.016);
    // Printable area is centred behind the screen to fit either handed side.
    f.put(v.g, [s * (a + 0.022), 0, -0.139], (s * PI) / 2);
  }
  f.block(oxide(0x2f3133), [0, 0.477, -0.129], [w - 0.042, 0.884, 1.14], 0.019);
  f.block(rub, [0, 1.364, -0.238], [w - 0.042, 0.979, 0.817], 0.019);
  f.block(edge, [0, 1.804, -0.011], [w - 0.039, 0.23, 0.883], 0.017);
  const hood = new Construction(f.near, {});
  hood.block(rub, [0, 0, 0], [w - 0.034, 0.229, 0.137], 0.012);
  hood.block(
    dead ? plastic(0x754837) : [primary, M.lamp],
    [0, 0, 0.066],
    [w - 0.071, 0.19, 0.021],
    0.009,
  );
  hood.stamp(pitch, 0, 0.002, 0.077, 0.746, 0.124);
  if (dead) hood.print(chalk, name, 0, 0.002, 0.078, 0.066);
  else imprint(hood, inkplate.marquee + index, [0, 0.002, 0.078], 0.804, 0.182);
  for (const s of sides) hood.pin(iron, 0.419 * s, 0, 0.077, 0.009);
  f.put(hood.g, [0, 1.772, 0.45], 0, -0.055);
  f.block(iron, [0, 1.672, 0.283], [w - 0.046, 0.059, 0.471], 0.006);
  f.block(edge, [0, 0.988, 0.128], [w - 0.03, 0.119, 1.123], 0.018);
  f.block(dark, [0, 1.04, 0.456], [w - 0.048, 0.038, 0.522], 0.014);
  const tube = new Construction(f.near, {});
  const id = dead ? -1 : [inkplate.arcade, inkplate.tide, inkplate.rail, inkplate.orbit][index];
  tube.block(rub, [0, 0, -0.117], [w - 0.042, 0.589, 0.226], 0.019);
  screen(tube, id, 0.761, 0.466);
  f.put(tube.g, [0, 1.358, 0.336], 0, -0.236);
  for (const s of sides) {
    const x = s * 0.211;
    f.lathe(
      rub,
      [x - 0.094, 1.058, 0.561],
      1,
      [
        [0, 0.057],
        [0.012, 0.061],
        [0.019, 0.031],
      ],
      f.n,
    );
    f.lathe(
      nickel,
      [x - 0.094, 1.058, 0.561],
      1,
      [
        [0.017, 0.014],
        [0.111, 0.014],
      ],
      f.n,
    );
    f.oval(
      plastic(s < 0 ? 0x9b3729 : 0x415b5c),
      [x - 0.094, 1.18, 0.561],
      [0.038, 0.038, 0.038],
      f.n,
      f.near ? 10 : 4,
    );
    for (let i = 0; i < 3; i++)
      push(
        f,
        [x + 0.062 + i * 0.058, 1.058, 0.519 + 0.021 * abs(i - 1)],
        plastic([0xb14a39, 0xceb85c, 0x3d7776][i]),
        0.022,
        1,
      );
    f.block(iron, [x, 0.584, 0.46], [0.213, 0.324, 0.062], 0.009);
    f.block(pitch, [x, 0.586, 0.494], [0.187, 0.297, 0.018], 0.005);
    f.block(
      dead ? plastic(0x8f482a) : [0xff7e37, M.lamp],
      [x, 0.647, 0.507],
      [0.089, 0.073, 0.019],
      0.006,
    );
    f.block(rub, [x, 0.647, 0.517], [0.008, 0.052, 0.003]);
    f.block(rub, [x, 0.49, 0.505], [0.117, 0.067, 0.011], 0.004);
    f.block(brushed, [x, 0.462, 0.517], [0.134, 0.017, 0.032], 0.005);
    f.print(chalk, '1P', x, 0.582, 0.505, 0.032);
    if (f.near)
      for (const j of sides)
        for (const i of sides) f.pin(nickel, x + i * 0.078, 0.581 + j * 0.126, 0.504, 0.006);
  }
  const back = new Construction(f.near, {});
  back.block(coated(0.653), [0, 0.932, -0.01], [w - 0.037, 1.451, 0.036], 0.009);
  for (const i of [0.416, 1.385]) back.vents(0, i, 0.016, w - 0.191, 0.19, 9, graphite);
  back.serial(0.212, 0.931, 0.009);
  if (f.near) imprint(back, inkplate.alert, [-0.1, 0.918, 0.009], 0.149, 0.149);
  f.put(back.g, [0, 0, -0.639], PI);
  f.block(rub, [0, 0.224, 0.456], [w - 0.115, 0.052, 0.016], 0.006);
}

function paypoint(f: Construction, rail: boolean) {
  const w = 0.993;
  const foot = new Construction(f.near, {});
  cabinets(foot, w, 0.778, 0.849, false);
  f.put(foot.g, [0, 0, -0.044]);
  const body = coated();
  f.block(graphite, [0, 1.328, -0.062], [w - 0.038, 1.121, 0.723], 0.032);
  f.block(body, [0, 1.362, -0.138], [w - 0.005, 1.134, 0.608], 0.036);
  const head = new Construction(f.near, {});
  head.block(body, [0, 0, -0.107], [w, 0.991, 0.312], 0.028);
  head.block(iron, [0, 0.003, 0.047], [w - 0.063, 0.913, 0.044], 0.021);
  head.block(dark, [0, 0.003, 0.067], [w - 0.095, 0.865, 0.023], 0.019);
  screenInside(head, rail ? inkplate.station : inkplate.cinema);
  head.print(chalk, rail ? 'TRANSIT' : 'TICKETS', -0.174, 0.346, 0.083, 0.068);
  for (let i = 0; i < 4; i++) push(head, [0.413, 0.169 - i * 0.079, 0.083], almond, 0.022);
  head.block(brushed, [-0.097, -0.283, 0.077], [0.464, 0.116, 0.081], 0.012);
  head.block(rub, [-0.097, -0.282, 0.113], [0.421, 0.031, 0.018], 0.006);
  head.block(paper(0xd6c8a8), [-0.106, -0.282, 0.158], [0.188, 0.002, 0.088]);
  head.block(body, [0.28, -0.284, 0.103], [0.167, 0.192, 0.073], 0.009);
  head.block(graphite, [0.28, -0.261, 0.144], [0.141, 0.041, 0.018], 0.003);
  head.stamp(live, 0.28, -0.265, 0.154, 0.119, 0.008);
  head.stamp(lit(0xf59032), 0.28, 0.351, 0.081, 0.113, 0.024);
  f.put(head.g, [0, 1.361, 0.323], 0, -0.151);
  f.block(dark, [0, 0.836, 0.393], [w - 0.038, 0.091, 0.378], 0.013);
  f.block(body, [0, 0.884, 0.386], [w, 0.024, 0.376], 0.009);
  const back = new Construction(f.near, {});
  back.vents(0, 1.532, 0, 0.637, 0.182, 11, coated(0.713));
  back.serial(-0.268, 1.333, 0.002);
  f.put(back.g, [0, 0, -0.443], PI);
}
function screenInside(f: Construction, cell: number) {
  const box = new Construction(f.near, {});
  screen(box, cell, 0.723, 0.413);
  f.put(box.g, [0, 0.055, 0.107]);
}
export const instruments = [
  'power',
  'diagnostics',
  'machine',
  'dead',
  'rail',
  'ticket',
  'tide',
  'express',
  'orbit',
] as const;
type Unit = (typeof instruments)[number];
export function controls(id: Unit) {
  const name = id === 'power' ? 'console_kit' : 'console-' + id;
  return spec(
    name,
    ['terminal'],
    { signText: 'CONTROL' },
    9,
    form('bay', [0, 0.965, 0], [1.52, 1.93, 1.51], (f) => {
      if (id === 'machine' || id === 'dead' || id === 'tide' || id === 'express' || id === 'orbit')
        machine(f, ['machine', 'tide', 'express', 'orbit'].indexOf(id));
      else if (id === 'diagnostics') diagnostics(f);
      else if (id === 'power') power(f);
      else paypoint(f, id === 'rail');
    }),
  );
}
export function controlRoom(a: Placement) {
  const { p, chapter, area, dressing, seed } = a;
  if (p.type !== 'terminal' || (p.look && p.look !== 'console_kit')) return false;
  const arcade = dressing === 'arcade' || area === 'arcade';
  const clinic = !p.look && (chapter === 'ch2' || area === 'sleep clinic' || area === 'lab');
  const rail = !p.look && (chapter === 'ch6b' || area === 'station');
  const id: Unit = arcade
    ? seed < 0.167
      ? 'dead'
      : seed < 0.36
        ? 'machine'
        : seed < 0.55
          ? 'tide'
          : seed < 0.762
            ? 'express'
            : 'orbit'
    : rail
      ? 'rail'
      : area === 'cineplex'
        ? 'ticket'
        : clinic
          ? 'diagnostics'
          : 'power';
  const painted = paintFor(p);
  const base = arcade
    ? id === 'orbit'
      ? 0x4a374d
      : id === 'express'
        ? 0x753e3b
        : id === 'machine'
          ? 0x323e4e
          : 0x244449
    : rail
      ? 0x58646b
      : clinic
        ? 0xb1b9ae
        : 0x585e56;
  const body = mixPaint(base, painted ?? base, arcade ? 0.23 : clinic ? 0.14 : 0.34);
  furnish(a, controls(id), body, 0, 0, 0, 0, 1, 1, 1, id === 'power' ? p.skin : undefined);
  return true;
}
