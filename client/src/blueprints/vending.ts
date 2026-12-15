// Street vending and provisioners. Raised tin surround, food-safe
// dispensing recess and interchangeable merchandise behind steel lips.
import {
  form,
  spec,
  coated,
  glass,
  lit,
  glow,
  porcelain,
  Construction,
  type Placement,
  furnish,
  paintFor,
} from './surfaces';
import { tint, mixPaint } from '../realism/forge';
import { iron, rub, graphite, plastic, chalk, ink, paper, sides } from '../realism/supply';
import { oxide, grip, light } from '../realism/workshop';

import { nickel, brushed, pitch, pale } from './joinery';
import { hash2 } from '../../../shared/level';
const { min } = Math;
const offwhite = paper(0xdbd3b9);
const coffeeBrown = plastic(0x4d3529);

function frame(f: Construction) {
  const body = coated(0.913);
  const dark = grip(mixPaint(f.colour('trim'), 0x303431, 0.621));
  for (const s of sides) {
    for (const k of sides) {
      f.lathe(
        rub,
        [s * 0.493, 0, k * 0.306],
        1,
        [
          [0, 0.056],
          [0.012, 0.057],
          [0.065, 0.048],
          [0.094, 0.035],
        ],
        f.near ? 14 : 7,
      );
    }
    f.block(body, [s * 0.579, 0.993, -0.041], [0.061, 1.792, 0.927], 0.014);
    f.block(iron, [s * 0.568, 0.196, 0], [0.073, 0.249, 0.811], 0.018);
    f.block(brushed, [s * 0.573, 0.997, 0.482], [0.018, 1.778, 0.041], 0.008);
    if (f.near) {
      for (let i = 0; i < 11; i++) {
        f.block(dark, [s * 0.61, 0.223 + i * 0.035, -0.168], [0.008, 0.019, 0.401], 0.004);
        f.block(body, [s * 0.615, 0.23 + i * 0.035, -0.168], [0.012, 0.014, 0.399], 0.004);
      }
    }
  }
  f.block(oxide(0x494d49), [0, 0.961, -0.283], [1.14, 1.79, 0.454], 0.026);
  f.block(body, [0, 0.214, -0.015], [1.182, 0.261, 0.947], 0.021);
  f.block(dark, [0, 0.068, -0.014], [1.196, 0.054, 0.969], 0.012);
  f.block(body, [0, 1.891, -0.011], [1.213, 0.071, 0.977], 0.014);
  f.block(dark, [0, 1.098, 0.157], [1.134, 1.496, 0.623], 0.023);
  f.block(coated(), [0, 0.228, 0.472], [1.149, 0.226, 0.059], 0.014);
  f.vents(-0.122, 0.221, 0.503, 0.821, 0.144, 8, dark);
  f.block(body, [0, 1.718, 0.443], [1.151, 0.353, 0.109], 0.014);
  f.block(coated(), [0.404, 0.956, 0.472], [0.323, 1.27, 0.071], 0.019);
  f.block(coated(0.869), [-0.514, 0.946, 0.473], [0.129, 1.239, 0.089], 0.016);
  f.block(iron, [0, 0.113, 0.466], [1.134, 0.021, 0.095], 0.008);
  for (const y of [0.157, 0.932, 1.807]) {
    f.block(iron, [-0.589, y, 0.463], [0.031, 0.132, 0.066], 0.011);
    f.lathe(
      brushed,
      [-0.586, y, 0.492],
      1,
      [
        [-0.061, 0.024],
        [0.061, 0.024],
      ],
      10,
    );
  }
  f.lathe(
    brushed,
    [0.471, 0.214, 0.502],
    2,
    [
      [0, 0.028],
      [0.018, 0.028],
    ],
    f.n,
  );
  if (f.near) {
    f.block(rub, [0.471, 0.214, 0.521], [0.006, 0.03, 0.004]);
    f.serial(0.373, 0.139, 0.503);
    f.vents(0, 0.579, -0.516, 0.873, 0.432, 17, iron);
    for (const k of sides)
      for (const y of [0.151, 0.501, 1.246, 1.711]) f.pin(nickel, k * 0.546, y, -0.51, 0.0081);
    f.block(iron, [0, 1.441, -0.508], [0.812, 0.469, 0.029], 0.017);
    f.block(paper(0xc4baa6), [0, 1.523, -0.523], [0.422, 0.133, 0.002]);
    f.print(ink, '14 A   240 V', 0, 1.528, -0.525, 0.026, false, -1);
    f.cord(
      rub,
      [
        [-0.43, 0.817, -0.511],
        [-0.398, 0.237, -0.661],
        [-0.134, 0.052, -0.652],
        [0.164, 0.106, -0.621],
        [0.308, 0.788, -0.561],
        [0.38, 0.964, -0.508],
      ],
      0.016,
    );
  }
}
function marquee(f: Construction) {
  const word = f.text('signText').slice(0, 10);
  const coffee = word === 'ROAST',
    meds = word === 'PHARMA';
  const bg = mixPaint(f.colour('glow'), 0xf1d098, 0.227);
  const dark = paper(coffee ? 0x51321c : 0x26343b);
  f.block(iron, [0, 1.722, 0.503], [1.051, 0.262, 0.047], 0.024);
  f.block(glow(bg), [0, 1.723, 0.53], [1.023, 0.231, 0.016], 0.007);
  f.block(lit(tint(bg, 0.911)), [0, 1.63, 0.54], [0.882, 0.009, 0.004]);
  f.print(dark, word, 0.082, 1.742, 0.541, min(0.111, 0.764 / word.length));
  if (coffee) {
    f.lathe(
      coffeeBrown,
      [-0.391, 1.728, 0.54],
      2,
      [
        [0, 0.086],
        [0.002, 0.084],
      ],
      f.n,
    );
    f.block(lit(bg), [-0.392, 1.714, 0.544], [0.077, 0.053, 0.003], 0.001);
    f.block(lit(bg), [-0.39, 1.671, 0.544], [0.107, 0.007, 0.003]);
    f.cord(
      lit(bg),
      [
        [-0.358, 1.731, 0.543],
        [-0.338, 1.737, 0.544],
        [-0.337, 1.715, 0.544],
        [-0.356, 1.706, 0.543],
      ],
      0.005,
    );
    for (const j of [-1, 0, 1])
      f.tube(
        lit(bg),
        [
          [-0.397 + j * 0.021, 1.75, 0.544],
          [-0.39 + j * 0.021, 1.766, 0.544],
          [-0.398 + j * 0.021, 1.786, 0.544],
        ],
        0.0036,
        5,
      );
  } else if (meds) {
    f.cross(paper(0x9e3a34), -0.374, 1.725, 0.541, 0.136);
  } else {
    f.lathe(
      dark,
      [-0.389, 1.732, 0.541],
      2,
      [
        [0, 0.078],
        [0.003, 0.078],
      ],
      f.n,
    );
    f.print(glow(0xf4dfae), '24', -0.389, 1.733, 0.545, 0.044);
  }
  f.print(
    dark,
    coffee ? 'HOT    COLD    24 H' : meds ? 'PERSONAL CARE' : 'VENDING   24 H',
    0.103,
    1.651,
    0.541,
    0.017,
  );
}
function payment(f: Construction) {
  f.block(pitch, [0.401, 1.278, 0.519], [0.237, 0.457, 0.046], 0.014);
  f.block(iron, [0.403, 1.265, 0.544], [0.214, 0.391, 0.019], 0.005);
  f.block(glass(0x173832), [0.403, 1.394, 0.556], [0.178, 0.088, 0.009], 0.003);
  f.print(light(0xc1e9ae), '12 00', 0.402, 1.398, 0.561, 0.033);
  f.vents(0.404, 1.104, 0.557, 0.151, 0.052, 4, iron);
  f.block(rub, [0.364, 1.242, 0.556], [0.096, 0.145, 0.019], 0.009);
  f.lathe(
    nickel,
    [0.364, 1.246, 0.564],
    2,
    [
      [0, 0.046],
      [0.012, 0.045],
      [0.017, 0.039],
    ],
    f.n,
  );
  f.block(pitch, [0.364, 1.246, 0.582], [0.009, 0.061, 0.003]);
  f.lathe(
    hazard(),
    [0.462, 1.246, 0.561],
    2,
    [
      [0, 0.039],
      [0.029, 0.039],
      [0.034, 0.034],
    ],
    f.n,
  );
  f.print(ink, 'BACK', 0.463, 1.245, 0.596, 0.013);
  f.block(pitch, [0.407, 0.856, 0.511], [0.232, 0.286, 0.043], 0.013);
  for (let j = 0; j < 4; j++) {
    for (let i = 0; i < 3; i++) {
      const x = 0.341 + i * 0.066,
        y = 0.947 - j * 0.061;
      f.block(
        j === 3 && i !== 1 ? glow(i === 0 ? 0x9e412a : 0x528961) : plastic(0x77796f),
        [x, y, 0.536],
        [0.051, 0.044, 0.019],
        0.006,
      );
      f.print(chalk, String((i + j * 3 + 1) % 10), x, y, 0.547, 0.021);
    }
  }
  f.block(brushed, [0.41, 0.537, 0.516], [0.214, 0.174, 0.047], 0.011);
  f.block(rub, [0.41, 0.529, 0.538], [0.157, 0.096, 0.018], 0.008);
  f.block(iron, [0.41, 0.56, 0.548], [0.162, 0.041, 0.019], 0.009);
  f.serial(0.409, 0.393, 0.513);
}
function hazard() {
  return oxide(0xc98639);
}

function coffeeVendor(f: Construction) {
  const c = porcelain(0xcab58e);
  f.block(coffeeBrown, [-0.102, 0.954, 0.472], [0.731, 1.216, 0.044], 0.017);
  f.block(c, [-0.102, 1.227, 0.496], [0.696, 0.603, 0.026], 0.009);
  f.block(brushed, [-0.104, 0.898, 0.506], [0.712, 0.053, 0.083], 0.012);
  const specials = ['HOUSE', 'LATTE', 'BLACK', 'TEA'];
  for (let i = 0; i < 4; i++) {
    const y = 1.445 - i * 0.141;
    f.block(
      plastic(i === 1 ? 0x794f3c : 0x564332),
      [-0.152, y, 0.513],
      [0.531, 0.118, 0.017],
      0.005,
    );
    f.block(ink, [0.171, y, 0.514], [0.093, 0.105, 0.023], 0.006);
    f.lathe(
      i === 1 ? light(0xeab261) : glow(0xb39056),
      [0.171, y, 0.525],
      2,
      [
        [0, 0.034],
        [0.01, 0.036],
        [0.014, 0.031],
      ],
      f.n,
    );
    f.print(offwhite, specials[i], -0.127, y + 0.01, 0.523, 0.039);
    f.print(glow(0xeabd74), i === 1 ? '16 00' : '12 00', 0.04, y, 0.524, 0.019);
    f.lathe(
      pale,
      [-0.347, y, 0.521],
      2,
      [
        [0, 0.039],
        [0.004, 0.041],
      ],
      f.n,
    );
    f.lathe(
      i === 1 ? hazard() : coffeeBrown,
      [-0.347, y, 0.526],
      2,
      [
        [0, 0.029],
        [0.002, 0.026],
      ],
      f.n,
    );
    f.block(pale, [-0.309, y, 0.527], [0.021, 0.014, 0.002]);
  }
  f.block(graphite, [-0.102, 0.598, 0.484], [0.681, 0.469, 0.041], 0.014);
  f.block(pitch, [-0.102, 0.612, 0.507], [0.592, 0.366, 0.023], 0.006);
  for (const s of sides) {
    f.block(c, [-0.102 + s * 0.313, 0.621, 0.568], [0.041, 0.417, 0.208], 0.013);
    f.lathe(
      iron,
      [-0.102 + s * 0.105, 0.772, 0.553],
      1,
      [
        [-0.024, 0.028],
        [0.039, 0.029],
      ],
      12,
    );
  }
  f.block(brushed, [-0.102, 0.815, 0.609], [0.697, 0.049, 0.229], 0.014);
  f.block(light(0xf5bc69), [-0.102, 0.789, 0.657], [0.481, 0.009, 0.027], 0.004);
  f.block(pitch, [-0.102, 0.431, 0.623], [0.67, 0.061, 0.257], 0.014);
  if (f.near) {
    for (let j = 0; j < 15; j++)
      f.block(brushed, [j * 0.036 - 0.351, 0.462, 0.625], [0.018, 0.009, 0.214], 0.002);
    f.lathe(
      paper(0xd6c2a6),
      [-0.21, 0.467, 0.622],
      1,
      [
        [0, 0.043],
        [0.117, 0.061],
        [0.122, 0.064],
        [0.127, 0.061],
        [0.123, 0.058],
        [0.01, 0.042],
      ],
      18,
    );
    f.lathe(
      coffeeBrown,
      [-0.21, 0.527, 0.622],
      1,
      [
        [-0.031, 0.049],
        [0.023, 0.057],
      ],
      18,
      false,
    );
    f.print(offwhite, 'ROAST', -0.21, 0.53, 0.683, 0.014);
  }
}
const colours = [0x8d3929, 0xaf6038, 0x465c5e, 0xc9b77b, 0x40586e, 0x6c7b5c, 0x97493a];
function goods(f: Construction) {
  const cold = f.text('signText') === 'SNOOZLE',
    meds = f.text('signText') === 'PHARMA';
  const inner = oxide(0x363736);
  f.block(pitch, [-0.102, 1.098, 0.386], [0.716, 0.924, 0.071], 0.009);
  for (const k of sides)
    f.block(iron, [-0.105 + k * 0.331, 1.09, 0.488], [0.029, 0.903, 0.224], 0.009);
  for (let j = 0; j < 4; j++) {
    const y = 0.682 + j * 0.216;
    f.block(inner, [-0.104, y, 0.514], [0.665, 0.031, 0.171], 0.006);
    f.block(glow(0xc5b488), [-0.104, y + 0.009, 0.606], [0.642, 0.019, 0.013], 0.003);
    f.block(brushed, [-0.104, y + 0.075, 0.586], [0.651, 0.008, 0.009], 0.003);
    for (let i = 0; i < 5; i++) {
      const x = -0.347 + 0.121 * i,
        v = (j * 5 + i) % 7;
      const c = meds ? (j % 2 ? 0xc0c6c4 : 0xb4a898) : colours[v];
      if (hash2(i * 8 + 1, j * 9 + 3) < 0.106) continue;
      if (cold) {
        const n = f.near ? 12 : 6;
        f.lathe(
          plastic(c),
          [x, y, 0.511],
          1,
          [
            [0.016, 0.038],
            [0.026, 0.05],
            [0.157, 0.05],
            [0.163, 0.043],
          ],
          n,
        );
        f.lathe(
          nickel,
          [x, y, 0.511],
          1,
          [
            [0.159, 0.046],
            [0.165, 0.046],
          ],
          n,
        );
        if (f.near) {
          f.lathe(
            paper(tint(c, 1.287)),
            [x, y, 0.511],
            1,
            [
              [0.057, 0.051],
              [0.121, 0.051],
            ],
            12,
            false,
          );
          f.print(v === 3 ? ink : chalk, v % 2 ? 'ICE' : 'SODA', x, y + 0.097, 0.565, 0.015);
        }
      } else {
        f.block(paper(c), [x, y + 0.089, 0.501], [0.103, 0.145, 0.087], meds ? 0.004 : 0.017);
        f.block(paper(meds ? 0x74506a : 0xe4c685), [x, y + 0.114, 0.546], [0.101, 0.047, 0.005]);
        if (f.near) {
          if (meds) f.cross(chalk, x, y + 0.114, 0.55, 0.044);
          else f.print(ink, v % 2 ? 'DIP' : 'NUTS', x, y + 0.114, 0.551, 0.014);
        }
      }
      if (f.near) f.print(ink, j + '' + i, x, y + 0.01, 0.614, 0.012);
    }
  }
  f.block(iron, [-0.102, 0.464, 0.521], [0.616, 0.169, 0.101], 0.011);
  f.block(rub, [-0.102, 0.466, 0.576], [0.539, 0.135, 0.036], 0.013);
  f.block(brushed, [-0.102, 0.488, 0.602], [0.541, 0.092, 0.017], 0.007);
  f.print(ink, 'PUSH', -0.102, 0.486, 0.611, 0.036);
  f.block(lit(tint(f.colour('glow'), 0.764)), [-0.102, 1.531, 0.556], [0.657, 0.026, 0.067], 0.007);
}
export function vending() {
  return spec(
    'vending_kit',
    ['terminal', 'gen'],
    {},
    12,
    form('frame', [0, 0.966, 0], [1.27, 1.932, 1.34], frame),
    form('sign', [0, 1, 0], [1.14, 2, 1.11], marquee),
    form('payment', [0, 0.78, 0], [1.22, 1.56, 1.22], payment),
    form('items', [0, 0.79, 0], [1.23, 1.58, 1.534], (f) =>
      f.text('signText') === 'ROAST' ? coffeeVendor(f) : goods(f),
    ),
  );
}

// Decorative cabinets fit the narrower 94 × 72 cm wall dressing
// envelope. Include the cable at the rear in the installed depth.
export const cabinetScale = [0.756, 1.012, 0.524] as const;

export function vendor(p: Placement) {
  if (p.p.look !== 'vending_kit' && p.p.look !== 'coffee') return false;
  const coffee = p.p.look === 'coffee';
  const body = paintFor(p.p) ?? 0x744f38;
  furnish(
    p,
    vending(),
    mixPaint(body, 0x686458, 0.421),
    0,
    0,
    0,
    0,
    1,
    1,
    1,
    coffee ? 'coffee' : p.p.skin,
  );
  return true;
}
