// Utility runs for dressing kits. X along a two-metre bay, positive Z
// into the room. The mounting face of each design is local Z = 0.
import { dryingLine } from './airing';
import { Construction, coated, glass } from '../blueprints/surfaces';
import { tint, type V, tau } from '../realism/forge';
import { Supply, graphite, iron, paper, rub, sides, brass, ink, chalk } from '../realism/supply';
import { oxide, grip } from '../realism/workshop';
import { nickel, pitch, brushed, pale } from '../blueprints/joinery';
import { steel } from '../realism/garments';
import type { Model } from '../realism/stock';
const { PI, sin, cos } = Math;
const dark = oxide(0x373934);
const dust = oxide(0x7f7e71);
const copper = oxide(0x875334);
const orange = oxide(0x96502c);
const red = oxide(0x933d29);

/** A run of galvanised ventilation duct. The tapered folds stiffen the
 * side panels. Both transverse joints have channel, seal and clamps. */
function air(f: Construction, vent: boolean) {
  const c = coated();
  const h = 0.256,
    z = 0.416;
  f.block(c, [0, h, z], [1.993, 0.419, 0.648], 0.014);
  for (const k of sides) {
    const x = 0.956 * k;
    f.block(dark, [x, h, z], [0.082, 0.424, 0.651], 0.006);
    f.block(brushed, [x, h, z], [0.067, 0.444, 0.681], 0.013);
    if (f.near) {
      // Cross brakes and external seam below.
      for (const s of sides) {
        const y = h + s * 0.187;
        f.tube(
          oxide(0x82867d),
          [
            [x, y, 0.742],
            [0.0, h, 0.754],
          ],
          0.0028,
          5,
        );
        f.tube(
          oxide(0x82867d),
          [
            [x, 0.046, z + s * 0.292],
            [0.0, 0.027, z],
          ],
          0.0031,
          5,
        );
        f.pin(nickel, x, y, 0.758, 0.009);
      }
      for (let j = 0; j < 4; j++) f.pin(brushed, x, 0.034, z + (j - 1.5) * 0.155, 0.009, 1);
    }
  }
  f.block(iron, [-0.486, 0.017, 0.419], [0.067, 0.034, 0.813], 0.006);
  for (const d of [0.051, 0.789])
    f.tube(
      brushed,
      [
        [-0.485, 0.011, d],
        [-0.485, 0.76, d],
      ],
      0.012,
      8,
    );
  f.block(iron, [-0.484, 0.742, 0.42], [0.087, 0.036, 0.812], 0.008);
  f.block(dust, [0, 0.052, 0.726], [1.921, 0.019, 0.033], 0.006);
  if (vent) {
    f.block(dark, [0.251, h, 0.751], [0.837, 0.282, 0.041], 0.014);
    f.vents(0.251, h, 0.775, 0.774, 0.241, 12, brushed);
    f.block(iron, [0.254, h, 0.798], [0.012, 0.254, 0.024], 0.002);
    if (f.near)
      for (const t of sides)
        for (const b of sides) f.pin(iron, 0.251 + t * 0.397, h + b * 0.124, 0.773, 0.0075);
  } else if (f.near) {
    f.serial(0.789, 0.143, 0.743);
    f.block(paper(0x90743c), [-0.528, 0.331, 0.742], [0.399, 0.083, 0.003], 0.0012);
    f.print(ink, 'EXTRACT', -0.533, 0.331, 0.744, 0.039);
  }
}
/** Different diameters and sleeve details give the lines different
 * weights in silhouette, even when no light is falling on them. */
function lines(f: Construction, utility: boolean) {
  const colors = [
    utility ? red : coated(0.793),
    utility ? steel(0x535951) : oxide(0x48767a),
    copper,
  ];
  const radii = [0.064, 0.039, 0.022],
    centers = [0.129, 0.285, 0.393];
  const n = f.near ? 14 : 7;
  for (let i = 0; i < 3; i++) {
    const p = colors[i],
      r = radii[i],
      h = centers[i];
    const axis: V = [0, h, 0.119];
    f.lathe(
      p,
      axis,
      0,
      [
        [-1, r],
        [1, r],
      ],
      n,
      true,
    );
    const x = i === 0 ? 0.392 : i === 1 ? -0.348 : 0.721;
    f.lathe(
      iron,
      [x, h, 0.119],
      0,
      [
        [-r * 1.54, r * 1.059],
        [-r * 1.273, r * 1.231],
        [r * 1.273, r * 1.231],
        [r * 1.54, r * 1.059],
      ],
      n,
    );
    if (f.near) {
      for (const k of sides) {
        f.lathe(
          dark,
          [x + k * r, h, 0.119],
          0,
          [
            [-0.011, r * 1.274],
            [0.011, r * 1.274],
          ],
          12,
        );
        f.lathe(
          brushed,
          [k * 0.809, h, 0.119],
          0,
          [
            [-0.021, r * 1.16],
            [0.021, r * 1.16],
          ],
          12,
        );
        f.block(iron, [k * 0.809, h, 0.072], [0.042, 0.038, 0.097], 0.007);
      }
      if (i === 0) {
        f.lathe(
          paper(0xb59a53),
          [-0.213, h, 0.119],
          0,
          [
            [-0.149, 0.065],
            [0.149, 0.065],
          ],
          n,
          false,
        );
        f.print(ink, 'RETURN', -0.214, h, 0.186, 0.031);
      }
    }
  }
  for (const x of [-0.806, 0.807]) {
    f.block(steel(0x373b35), [x, 0.24, 0.019], [0.076, 0.476, 0.038], 0.009);
    if (f.near) for (const y of [0.029, 0.451]) f.pin(brushed, x, y, 0.041, 0.012);
  }
  if (!utility) return;
  // Pendant distribution leads tied to the feed at intervals.
  for (const k of sides) {
    f.block(dark, [k * 0.826, 0.273, 0.18], [0.04, 0.064, 0.127], 0.008);
    f.block(iron, [k * 0.826, 0.281, 0.234], [0.048, 0.064, 0.038], 0.009);
  }
  const drop = f.near ? 0.343 : 0.302;
  for (const i of [0, 1]) {
    const c = i === 0 ? rub : grip(0x575c58);
    f.cord(
      c,
      [
        [-1, 0.301, 0.211],
        [-0.82, 0.279, 0.211],
        [-0.326, -drop * 0.371, 0.318],
        [0.231, -drop * i, 0.274],
        [0.843, 0.271, 0.203],
        [1, 0.301, 0.211],
      ],
      i === 0 ? 0.009 : 0.014,
    );
  }
}
function wallMeter(f: Construction) {
  const frame = coated(0.868);
  f.block(pitch, [0, 0.552, 0.068], [0.873, 1.038, 0.136], 0.029);
  f.block(frame, [0, 0.549, 0.166], [0.831, 1.073, 0.104], 0.019);
  for (const s of sides) {
    const x = s * 0.178;
    f.lathe(
      iron,
      [x, 0.824, 0.219],
      2,
      [
        [0, 0.126],
        [0.036, 0.133],
        [0.07, 0.111],
      ],
      f.n,
    );
    f.lathe(
      glass(0x868571),
      [x, 0.824, 0.29],
      2,
      [
        [0, 0.094],
        [0.01, 0.094],
      ],
      f.n,
    );
    f.lathe(
      paper(0xb2ab92),
      [x, 0.824, 0.301],
      2,
      [
        [0, 0.082],
        [0.001, 0.082],
      ],
      f.n,
    );
    f.block(graphite, [x, 0.847, 0.304], [0.116, 0.043, 0.004], 0.001);
    f.print(chalk, s === 1 ? '01432' : '44016', x, 0.847, 0.307, 0.02);
    f.tube(
      red,
      [
        [x, 0.793, 0.307],
        [x + 0.036 * s, 0.809, 0.307],
      ],
      0.003,
      6,
    );
    f.pin(iron, x, 0.793, 0.308, 0.011);
    f.block(iron, [x, 0.53, 0.224], [0.311, 0.156, 0.024], 0.008);
    f.block(pitch, [x, 0.551, 0.243], [0.276, 0.068, 0.035], 0.005);
    if (!f.near) f.block(pale, [x, 0.512, 0.256], [0.254, 0.084, 0.043], 0);
    else
      for (let j = 0; j < 6; j++) {
        const xx = x + (j - 2.5) * 0.043;
        f.block(pale, [xx, 0.512, 0.256], [0.039, 0.084, 0.043], 0.004);
        f.block(j === 2 ? red : rub, [xx, 0.532, 0.283], [0.029, 0.026, 0.033], 0.003);
      }
    f.block(paper(0xafa690), [x, 0.39, 0.221], [0.277, 0.066, 0.005], 0.002);
    f.print(ink, s > 0 ? 'LIGHTS' : 'SERVICE', x, 0.391, 0.224, 0.024);
    for (const k of sides) f.pin(brass, 0.386 * k, 0.551 + s * 0.471, 0.219, 0.013);
    for (const k of sides) {
      const ax = 0.257 * s + 0.057 * k;
      f.lathe(
        dark,
        [ax, 0, 0.088],
        1,
        [
          [1.027, 0.037],
          [2.072, 0.037],
          [2.073, 0.049],
          [2.129, 0.049],
        ],
        f.near ? 12 : 6,
      );
      f.lathe(
        brushed,
        [ax, 0, 0.088],
        1,
        [
          [1.053, 0.046],
          [1.16, 0.046],
        ],
        f.near ? 12 : 6,
      );
      if (f.near)
        f.cord(
          k === 1 ? orange : rub,
          [
            [ax, 1.76, 0.094],
            [ax + 0.026, 1.913, 0.071],
            [ax + 0.029, 2.106, 0.054],
            [ax - 0.098 * s, 2.132, 0.011],
          ],
          0.011,
        );
    }
  }
  f.lathe(
    rub,
    [0, 0.198, 0.225],
    2,
    [
      [0, 0.103],
      [0.026, 0.107],
    ],
    f.n,
  );
  f.lathe(
    red,
    [0, 0.198, 0.257],
    2,
    [
      [0, 0.079],
      [0.037, 0.08],
    ],
    f.n,
  );
  f.block(dark, [0, 0.201, 0.295], [0.037, 0.172, 0.041], 0.007);
  f.block(frame, [0, 2.082, 0.057], [0.791, 0.137, 0.114], 0.019);
  f.block(pitch, [0, 2.081, 0.118], [0.744, 0.031, 0.009], 0.003);
  f.serial(0.26, 0.133, 0.221);
  f.cord(
    rub,
    [
      [0.241, 0.096, 0.127],
      [0.335, -0.062, 0.176],
      [0.397, -0.126, 0.159],
      [0.437, -0.088, 0.134],
      [0.491, 0.314, 0.097],
      [0.469, 1.876, 0.087],
      [0.364, 2.119, 0.069],
    ],
    0.016,
  );
}
/** Sprung hands and individual minute marks under the outer lip. */
function timepiece(f: Construction) {
  const n = f.near ? 60 : 18;
  f.lathe(
    rub,
    [0, 0.321, 0],
    2,
    [
      [0, 0.301],
      [0.028, 0.317],
      [0.094, 0.321],
      [0.119, 0.309],
      [0.119, 0.274],
      [0.081, 0.269],
    ],
    n,
    false,
    true,
  );
  f.lathe(
    paper(0xceccb5),
    [0, 0.321, 0],
    2,
    [
      [0.036, 0.277],
      [0.106, 0.275],
    ],
    n,
  );
  for (let j = 0; j < 60; j++) {
    if (!f.near && j % 5) continue;
    const a = (j * PI) / 30,
      r = j % 5 ? 0.233 : 0.211;
    f.tube(
      ink,
      [
        [r * sin(a), 0.321 + r * cos(a), 0.107],
        [0.252 * sin(a), 0.321 + 0.252 * cos(a), 0.107],
      ],
      j % 5 ? 0.0024 : 0.006,
      f.near ? 7 : 4,
    );
    if (!(j % 5))
      f.print(ink, String(j ? j / 5 : 12), 0.183 * sin(a), 0.321 + 0.183 * cos(a), 0.109, 0.033);
  }
  f.tube(
    pitch,
    [
      [0, 0.321, 0.113],
      [-0.119, 0.36, 0.113],
    ],
    [0.009, 0.007],
    8,
  );
  f.tube(
    pitch,
    [
      [0, 0.321, 0.119],
      [0.14, 0.185, 0.119],
    ],
    [0.008, 0.005],
    8,
  );
  f.tube(
    red,
    [
      [0.045, 0.346, 0.124],
      [-0.19, 0.224, 0.124],
    ],
    0.0031,
    6,
  );
  f.lathe(
    brass,
    [0, 0.321, 0.113],
    2,
    [
      [0, 0.016],
      [0.016, 0.016],
    ],
    12,
  );
  f.print(ink, 'PACIFIC', 0, 0.417, 0.108, 0.016);
}
/** The counterweight on a fire hose, reel, inspection plate and glazed
 * cabinet. A wall fixture, separate from all interactive switches. */
function standpipe(f: Construction) {
  f.block(oxide(0x663c31), [0, 0.571, 0.066], [0.874, 1.142, 0.131], 0.024);
  f.block(pitch, [0, 0.589, 0.126], [0.773, 0.872, 0.048], 0.012);
  f.block(coated(), [0, 1.075, 0.142], [0.837, 0.096, 0.058], 0.012);
  f.print(chalk, 'FIRE HOSE', 0, 1.074, 0.173, 0.058);
  f.lathe(
    dark,
    [0, 0.563, 0.161],
    2,
    [
      [0, 0.361],
      [0.017, 0.374],
    ],
    f.n,
  );
  const n = f.near ? 34 : 16;
  for (let j = 0; j < (f.near ? 7 : 3); j++) {
    const r = 0.151 + j * (f.near ? 0.032 : 0.093);
    f.lathe(
      grip(0x665849),
      [0, 0.563, 0.176],
      2,
      [
        [0, r],
        [0.028, r + 0.006],
        [0.046, r],
        [0.03, r - 0.024],
        [0.004, r - 0.026],
      ],
      n,
      false,
      true,
    );
  }
  f.lathe(
    coated(0.874),
    [0, 0.563, 0.216],
    2,
    [
      [0, 0.147],
      [0.017, 0.153],
      [0.026, 0.146],
    ],
    n,
  );
  for (let i = 0; i < 6; i++) {
    const a = (i * PI) / 3;
    f.tube(
      red,
      [
        [0, 0.563, 0.224],
        [0.344 * cos(a), 0.563 + 0.344 * sin(a), 0.224],
      ],
      0.018,
      7,
    );
  }
  f.lathe(
    brass,
    [0, 0.563, 0.244],
    2,
    [
      [0, 0.046],
      [0.037, 0.041],
    ],
    f.n,
  );
  f.lathe(
    red,
    [0, 0.563, 0.194],
    2,
    [
      [0, 0.366],
      [0.041, 0.369],
      [0.051, 0.342],
      [0, 0.338],
    ],
    n,
    false,
    true,
  );
  for (const k of sides) {
    f.block(coated(0.913), [k * 0.408, 0.573, 0.179], [0.044, 1.097, 0.142], 0.007);
    for (const s of sides) f.pin(nickel, k * 0.408, 0.573 + s * 0.493, 0.249, 0.006);
  }
  f.block(coated(0.884), [0, 0.069, 0.171], [0.82, 0.115, 0.104], 0.012);
  f.serial(0.298, 0.054, 0.224);
}
function ventFan(f: Construction) {
  const n = f.near ? 32 : 14;
  f.block(coated(), [0, 0.438, 0.067], [0.938, 0.876, 0.126], 0.018);
  f.block(dark, [0, 0.437, 0.139], [0.876, 0.827, 0.037], 0.019);
  f.lathe(
    pitch,
    [0, 0.438, 0.152],
    2,
    [
      [0, 0.391],
      [0.03, 0.393],
    ],
    n,
  );
  for (let j = 0; j < 5; j++) {
    const a = (j * tau) / 5;
    const rot = new Supply(f.near);
    rot.surface(
      (u, v) => oxide(tint(0x77776b, 0.797 + 0.223 * v)),
      6,
      7,
      (u, v) => {
        const r = 0.078 + 0.278 * v;
        return [(u - 0.5) * (0.061 + 0.167 * v) + 0.088 * v * v, r, 0.033 * (0.5 - u)];
      },
      { reverse: false },
    );
    f.put(rot.g, [0, 0.438, 0.214], 0, 0, a);
  }
  f.lathe(
    brushed,
    [0, 0.438, 0.189],
    2,
    [
      [0, 0.101],
      [0.048, 0.094],
      [0.061, 0.053],
    ],
    n,
  );
  f.lathe(
    iron,
    [0, 0.438, 0.18],
    2,
    [
      [0, 0.416],
      [0.093, 0.418],
      [0.095, 0.381],
      [0, 0.374],
    ],
    n,
    false,
    true,
  );
  for (let j = 0; j < (f.near ? 7 : 3); j++) {
    const r = 0.111 + j * (f.near ? 0.042 : 0.117);
    f.lathe(
      dark,
      [0, 0.438, 0.261],
      2,
      [
        [0, r + 0.005],
        [0.011, r + 0.005],
        [0.013, r - 0.004],
        [0, r - 0.004],
      ],
      n,
      false,
      true,
    );
  }
  for (const s of sides) {
    for (const k of sides) f.pin(dark, s * 0.414, 0.439 + 0.391 * k, 0.139, 0.012);
    f.tube(
      dark,
      [
        [0.28 * s, 0.157, 0.277],
        [-0.28 * s, 0.719, 0.277],
      ],
      0.007,
      7,
    );
  }
  f.cord(
    rub,
    [
      [0.462, 0.21, 0.078],
      [0.571, 0.107, 0.038],
      [0.617, 0.273, 0.041],
      [0.621, 0.629, 0.054],
      [0.584, 1.154, 0.049],
    ],
    0.012,
  );
  f.block(dust, [0.584, 1.135, 0.038], [0.127, 0.094, 0.076], 0.014);
  f.pin(dark, 0.584, 1.135, 0.078, 0.013);
}
export const services = [
  'duct',
  'outlet',
  'supply',
  'steam',
  'meter',
  'clock',
  'reel',
  'exhaust',
  'towels',
  'shirt',
] as const;
export type Service = (typeof services)[number];
export function service(k: Service): Model {
  return {
    key: 'service/' + k,
    radius: 2.43,
    detail: k === 'duct' || k === 'outlet' || k === 'supply' ? 11 : 8,
    build(near) {
      const f = new Construction(near, {});
      switch (k) {
        case 'duct':
        case 'outlet':
          air(f, k === 'outlet');
          break;
        case 'steam':
        case 'supply':
          lines(f, k === 'steam');
          break;
        case 'meter':
          wallMeter(f);
          break;
        case 'clock':
          timepiece(f);
          break;
        case 'reel':
          standpipe(f);
          break;
        case 'towels':
        case 'shirt':
          dryingLine(f, k === 'towels');
          break;
        case 'exhaust':
          ventFan(f);
          break;
      }
      return f.g;
    },
  };
}
