// Encountered letters are still read via the original localized panels.
// Ruled forms, folded sheets, notices, old ledgers and shop order tickets
// supply distinct visual silhouettes on the floor.
import type { Model } from './stock';
import { M, tau, tint, type Paint, type V } from './forge';
import {
  Supply,
  brass,
  iron,
  rub,
  graphite,
  strip,
  ink,
  chalk,
  paper,
  plastic,
  sides,
} from './supply';
import { canvas, leather, steel, weave } from './garments';
import { machined, oxide, varnish } from './workshop';
const { sin, cos, PI, abs } = Math;
const alert = strip(0xe0d4a0);
const red = paper(0x92442f),
  umber = paper(0x6a503e),
  tan = paper(0xc1a67c);
const gray = paper(0x898373);
export const archiveList = [
  'paper',
  'flyer',
  'whiteboard',
  'chalkboard',
  'card',
  'book',
  'spike',
  'clipboard',
  'mask',
];
function notice(f: Supply, title: string) {
  f.block(chalk, [0, 0, 0.001], [0.216, 0.289, 0.002], 0.00085);
  f.stamp(red, 0, 0.103, 0.0027, 0.189, 0.041);
  f.print(chalk, title, 0, 0.102, 0.00315, 0.0215);
  f.stamp(ink, -0.048, 0.066, 0.0026, 0.092, 0.009);
  if (!f.near) return;
  for (let i = 0; i < 12; i++) {
    const y = 0.044 - i * 0.0129;
    for (let j = 0; j < 4; j++) {
      if ((i === 4 && j > 2) || (i === 11 && j > 0)) continue;
      const w = 0.04 + 0.003 * sin(j * 53 + i * 75);
      f.stamp(i === 4 ? red : gray, -0.071 + j * 0.047, y, 0.00257, w, i === 4 ? 0.006 : 0.0045);
    }
  }
  f.stamp(ink, 0.042, -0.12, 0.0027, 0.086, 0.002);
  f.cord(
    red,
    [
      [0.018, -0.124, 0.003],
      [0.038, -0.111, 0.003],
      [0.028, -0.127, 0.003],
      [0.024, -0.119, 0.003],
      [0.067, -0.127, 0.003],
    ],
    0.001,
  );
  for (const x of [-0.077, -0.057]) f.block(ink, [x, -0.114, 0.003], [0.01, 0.01, 0.001]);
}

function board(f: Supply, style: string) {
  const black = style === 'chalkboard',
    poster = style === 'flyer';
  const wide = poster ? 0.642 : 1.079,
    h = poster ? 0.95 : 0.722;
  const y = 1.06;
  const frame = black ? varnish(0x795438) : oxide(0x575c5b);
  for (const s of sides) {
    const x = wide * 0.416 * s;
    f.block(frame, [x, 0.612, 0], [0.031, 1.133, 0.029], 0.005);
    f.block(graphite, [x, 0.058, 0], [0.038, 0.032, 0.56], 0.006);
    for (const k of sides)
      f.lathe(
        rub,
        [x, 0.032, k * 0.23],
        0,
        [
          [-0.021, 0.032],
          [0.021, 0.032],
        ],
        12,
      );
    f.block(frame, [s * wide * 0.5, y, 0], [0.044, h + 0.055, 0.054], 0.007);
    f.block(frame, [0, y + s * h * 0.5, 0], [wide + 0.038, 0.041, 0.056], 0.004);
    for (const j of sides) f.pin(iron, wide * 0.5 * s, y + h * 0.5 * j, 0.029, 0.0061);
  }
  f.block(
    black ? canvas(0x233c34) : poster ? [0x764f36, M.cork] : plastic(0xd0cdbf),
    [0, y, 0],
    [wide - 0.018, h - 0.015, 0.033],
  );
  for (const s of sides) {
    f.block(alert, [s * (wide * 0.5 - 0.067), y + h * 0.5, s * 0.03], [0.083, 0.017, 0.004]);
    if (!f.near) continue;
    const g = new Supply(true);
    if (poster) {
      for (let j = 0; j < 4; j++) {
        const n = new Supply(true);
        notice(n, ['CLOSED', 'SHIFT', 'NOTICE', 'LOST'][j]);
        const x = j % 2 ? 0.132 : -0.114;
        const y1 = (j < 2 ? 0.178 : -0.16) - j * 0.018;
        g.put(n.g, [x, y1, 0.003 * j], 0, 0, 0.139 * sin(j * 17));
        for (const k of sides)
          g.pin(k === s ? brass : graphite, x + 0.072 * k, y1 + 0.133, 0.003 * j + 0.007, 0.005);
      }
      g.print(chalk, 'BULLETIN', 0, 0.392, 0.002, 0.051);
    } else {
      const marker = black ? chalk : ink;
      const accent = black ? paper(0xd4b56e) : red;
      g.print(marker, black ? 'TONIGHT' : 'ROSTER', -0.106, 0.222, 0.002, 0.074);
      g.stamp(accent, -0.098, 0.155, 0.003, 0.704, 0.011);
      for (let i = 0; i < 5; i++) {
        const y1 = 0.096 - i * 0.077;
        const end = 0.025 + 0.123 * cos(i * 3);
        g.cord(
          marker,
          [
            [-0.444, y1, 0.003],
            [-0.245, y1 + 0.012 * sin(i), 0.003],
            [end, y1 - 0.004, 0.003],
          ],
          0.0038,
        );
        for (const k of sides) {
          g.stamp(marker, 0.294 + k * 0.019, y1, 0.002, 0.004, 0.041);
          g.stamp(marker, 0.294, y1 + k * 0.019, 0.002, 0.041, 0.004);
        }
        if (i < 3)
          g.cord(
            accent,
            [
              [0.27, y1, 0.004],
              [0.283, y1 - 0.014, 0.004],
              [0.332, y1 + 0.041, 0.004],
            ],
            0.005,
          );
      }
      const slip = new Supply(true);
      notice(slip, 'READ');
      g.put(slip.g, [0.383, 0.178, 0.01], 0, 0, -0.104, 0.688);
      g.pin(brass, 0.392, 0.261, 0.015, 0.008);
    }
    f.put(g.g, [0, y, s * 0.017], s > 0 ? 0 : PI);
  }
  f.block(frame, [0, y - h * 0.5, 0.051], [wide, 0.026, 0.105], 0.004);
  f.lathe(
    plastic(0xaa3e29),
    [0.153, y - h * 0.5 + 0.023, 0.058],
    0,
    [
      [-0.067, 0.009],
      [0.067, 0.009],
    ],
    10,
  );
  f.block(rub, [-0.131, y - h * 0.5 + 0.026, 0.042], [0.112, 0.036, 0.051], 0.007);
}

function fileBox(f: Supply) {
  f.block(tan, [0, 0.156, 0], [0.476, 0.312, 0.453], 0.01);
  f.block(paper(0x8d6841), [0, 0.294, 0], [0.487, 0.016, 0.462], 0.005);
  f.block(paper(0xab865d), [0, 0.328, 0], [0.503, 0.061, 0.487], 0.005);
  f.stamp(paper(0xb4936e), 0, 0.359, 0, 0.059, 0.482, true);
  for (const s of sides) {
    f.block(umber, [s * 0.238, 0.191, 0], [0.002, 0.051, 0.117], 0.00085);
    f.block(alert, [s * 0.241, 0.246, 0], [0.005, 0.023, 0.151]);
    f.block(chalk, [0, 0.148, 0.227 * s], [0.271, 0.136, 0.003]);
    f.stamp(red, 0, 0.19, 0.229 * s, 0.24, 0.031);
    f.print(chalk, 'ARCHIVE', 0, 0.19, 0.23 * s, 0.021, false, s);
    f.print(ink, 'D   490', 0, 0.131, 0.23 * s, 0.031, false, s);
    f.block(alert, [0, 0.325, s * 0.244], [0.213, 0.021, 0.002]);
  }
  return 0.359;
}

function roadMask(f: Supply) {
  f.block(oxide(0x4a504b), [0, 0.013, 0], [0.239, 0.026, 0.241], 0.005);
  f.lathe(
    iron,
    [0, 0, 0],
    1,
    [
      [0, 0.064],
      [0.057, 0.055],
      [0.058, 0.044],
      [0.834, 0.044],
      [0.858, 0.039],
    ],
    16,
  );
  for (let j = 0; j < 7; j++) {
    f.block(graphite, [0, 0.095 + j * 0.067, 0.044], [0.013, 0.022, 0.004]);
  }
  for (const s of sides) f.pin(brass, 0.081 * s, 0.027, 0.079 * s, 0.013, 1);
  const rim = machined(0x858b89);
  f.block(rim, [0.195, 0.59, -0.059], [0.623, 0.243, 0.023], 0.006);
  for (const s of sides)
    f.block(rim, [0.195, 0.59 + s * 0.083, -0.044], [0.627, 0.057, 0.052], 0.019);
  const soft = weave(0x98799c);
  f.cord(
    canvas(0x332735),
    [
      [-0.145, 0.511, 0.099],
      [-0.097, 0.642, 0.058],
      [-0.037, 0.816, -0.057],
      [0.04, 0.831, -0.052],
      [0.105, 0.669, 0.08],
      [0.151, 0.521, 0.099],
    ],
    0.012,
  );
  const at = (u: number, v: number): V => {
    const a = u * 2 - 1;
    const edge = Math.sqrt(0.11 + 0.89 * Math.max(0, 1 - a * a));
    const h = (0.055 + 0.029 * Math.sin(abs(a) * 3.41)) * edge;
    return [
      a * 0.164,
      0.543 + (v * 2 - 1) * h + 0.018 * (1 - abs(a)),
      0.094 + 0.023 * sin(v * PI) - 0.028 * a * a,
    ];
  };
  f.surface(soft, f.near ? 29 : 12, 8, at);
  f.surface(
    canvas(0x45334b),
    f.near ? 29 : 12,
    8,
    (u, v) => {
      const p = at(u, v);
      p[2] -= 0.004;
      return p;
    },
    { reverse: true },
  );
  for (const v of [0, 1])
    f.tube(
      canvas(0x503651),
      Array.from({ length: 21 }, (_, i) => at(i / 20, v)),
      0.005,
      6,
    );
  f.print(brass, 'D', 0.079, 0.548, 0.114, 0.042);
  f.cord(
    tan,
    [
      [0.154, 0.54, 0.076],
      [0.187, 0.479, 0.082],
      [0.176, 0.381, 0.123],
    ],
    0.002,
  );
  f.block(alert, [0.176, 0.354, 0.124], [0.081, 0.11, 0.004], 0.002);
  f.print(ink, '09', 0.176, 0.362, 0.1265, 0.022);
}
function archive(f: Supply, key: string) {
  if (key === 'whiteboard' || key === 'flyer' || key === 'chalkboard') return board(f, key);
  if (key === 'mask') return roadMask(f);
  const base = fileBox(f);
  const g = new Supply(f.near);
  if (key === 'spike') {
    f.lathe(
      oxide(0x43403f),
      [0, base, 0],
      1,
      [
        [0, 0.091],
        [0.009, 0.098],
        [0.026, 0.082],
        [0.035, 0.019],
        [0.04, 0.014],
      ],
      f.n,
    );
    f.lathe(
      iron,
      [0, base, 0],
      1,
      [
        [0.035, 0.005],
        [0.249, 0.005],
        [0.279, 0.001],
      ],
      10,
    );
    for (let k = 0; k < 6; k++) {
      const slip = new Supply(f.near);
      notice(slip, 'ORDER');
      f.put(
        slip.g,
        [0, base + 0.044 + k * 0.021, 0],
        sin(k * 2.41),
        -PI * 0.5 + cos(k * 1.68) * 0.093,
        0,
        0.624,
      );
    }
    return;
  }
  if (key === 'book') {
    for (let i = 0; i < 3; i++) {
      const b = new Supply(f.near);
      const c = leather([0x343936, 0x603523, 0x384742][i]);
      b.block(paper(0xc5b096), [0.008, 0.02, 0], [0.227, 0.033, 0.322], 0.003);
      for (const s of sides) b.block(c, [0, 0.02 + s * 0.019, 0], [0.257, 0.007, 0.341], 0.003);
      b.block(c, [-0.12, 0.021, 0], [0.021, 0.044, 0.342], 0.008);
      for (const s of sides) b.stamp(brass, 0, 0.0433, 0.134 * s, 0.211, 0.006, true);
      b.print(brass, 'LEDGER', 0, 0.0434, -0.076, 0.029, true);
      b.print(tan, '9', 0, 0.0434, 0.016, 0.056, true);
      b.stamp(red, -0.056, 0.0435, 0.173, 0.024, 0.079, true);
      f.put(b.g, [0, base + 0.0027 + i * 0.045, 0], -0.292 + 0.253 * i);
    }
    return;
  }
  let thick = 0;
  if (key === 'clipboard') {
    g.block(varnish(0x9a623d), [0, 0, -0.007], [0.271, 0.362, 0.012], 0.006);
    g.block(iron, [0, 0.15, 0.006], [0.137, 0.043, 0.011], 0.003);
    g.lathe(
      steel(0xa89c8f),
      [0, 0.144, 0.011],
      0,
      [
        [-0.078, 0.009],
        [0.078, 0.009],
      ],
      f.n,
    );
    g.lathe(
      paper(0xc99439),
      [0.122, 0, 0.006],
      1,
      [
        [-0.117, 0.001],
        [-0.103, 0.006],
        [0.099, 0.006],
      ],
      7,
    );
    thick = 0.014;
  } else if (key === 'card') {
    g.block(paper(0xb5916f), [0, 0, -0.007], [0.291, 0.256, 0.014], 0.006);
    g.face(
      tan,
      [
        [-0.145, 0.127, 0.001],
        [0.145, 0.127, 0.001],
        [0, -0.02, 0.001],
      ],
      [0, 0, 1],
    );
    g.stamp(red, 0.115, 0.086, 0.003, 0.036, 0.056);
    thick = 0.016;
  }
  notice(g, key === 'card' ? 'POST' : 'NOTICE');
  f.put(g.g, [0, base + thick + 0.001, 0], 0.198, -PI / 2, 0, key === 'card' ? 0.812 : 1.053);
}
export function archiveModel(key: string): Model {
  return {
    key: 'archive/' + key,
    radius: 1.92,
    detail: 13,
    build(near) {
      const f = new Supply(near);
      archive(f, key);
      return f.g;
    },
  };
}
