import { ornament, settle, Construction, porcelain, timber } from './surfaces';
import { brushed } from './joinery';
import { type Point, type V } from '../realism/forge';
import { ink, iron, graphite, brass, paper, chalk, plastic } from '../realism/supply';

import { imprint, inkplate, printed } from '../realism/imprint';

import { sampler } from '../realism/profile';
const { sin, cos, floor, max, pow } = Math;

// +Z faces out into the street or ward. All fittings share a wall datum
// at z=0 so a print, board or sign can be hung on any of the four faces.
export function slip(
  f: Construction,
  cell: number,
  p: Point,
  w: number,
  h: number,
  angle = 0,
  rip = false,
) {
  const a = new Construction(f.near, {}),
    r = sampler(227 + cell),
    n = f.near && rip ? 32 : f.near ? 9 : 4,
    m = f.near ? 13 : 3;
  const corner = cell % 2 ? 1 : 0;
  const depth = [0.096, 0.176, 0.052, 0.213, 0.11][cell % 5];
  const edge = Array.from({ length: n + 1 }, (_, i) =>
    rip
      ? (r() > 0.7 ? r() * 0.069 : r() * 0.014) +
        depth * pow(max(0, 1 - Math.abs(i / n - corner) * 4), 2)
      : 0,
  );
  const heightAt = (v: number, i: number) => v + edge[i] * pow(1 - v, 6);
  const field = (u: number, v: number, i: number): V => {
    const b = heightAt(v, i);
    const curl = pow(max(0, 1 - Math.abs(u - (1 - corner)) * 4.7 - v * 5.5), 2) * 0.075;
    const z =
      h * (curl + 0.002 + 0.004 * cos(11 * u + 0.42 * cell + v * 2) + 0.002 * sin(v * 13 + u * 4));
    return [(u - 0.5) * w, (b - 0.5) * h, z];
  };
  a.surface((u, v, i) => printed(cell, u, 1 - heightAt(v, i)), n, m, field);
  if (f.near) {
    for (const s of [-1, 1]) {
      const x = s * w * 0.44;
      const b = new Construction(true, {});
      b.block(paper(0xd1b892), [0, 0, 0], [w * 0.247, h * 0.051, 0.002]);
      a.put(b.g, [x, h * 0.469, h * 0.009], 0, 0, -s * 0.47 + 0.08 * r());
    }
    if (rip)
      for (let j = 0; j < 8; j++) {
        const k = floor(r() * n),
          u = k / n;
        const [x, y, z] = field(u, 0, k);
        a.face(
          paper(0x997c52),
          [
            [x, y, z],
            [x + w * 0.015, y, z + 0.002],
            [x + w * 0.04, y - h * (0.009 + r() * 0.026), z + 0.008],
          ],
          [0, 0, 1],
        );
      }
  }
  f.put(a.g, p, 0, 0, angle);
}
function flyer(f: Construction, id: number) {
  // A fragment of a previous bill can still be seen beneath the new one.
  const r = sampler(174 + id);
  f.block(paper(0x7e765f), [0, 0.408, 0.002], [0.544, 0.816, 0.004]);
  if (f.near) {
    const b = new Construction(true, {});
    for (let j = 0; j < 5; j++) {
      const y = 0.16 + 0.637 * r();
      const c = paper(j % 2 ? 0x907e62 : 0xbdb69c);
      const x = j % 2 ? -0.251 : 0.262,
        s = Math.sign(x);
      b.face(
        c,
        [
          [x - s * 0.04, y - 0.124, 0],
          [x + s * 0.041, y - 0.131, 0.001],
          [x + s * 0.027, y + 0.023, 0],
          [x - s * 0.05, y + 0.061, 0],
        ],
        [0, 0, 1],
      );
    }
    f.put(b.g, [0, 0.007, 0.005]);
  }
  slip(f, id, [0, 0.441, 0.012], 0.581, 0.806, (sampler(501811 + id)() - 0.5) * 0.06, true);
  settle(f);
}
function framed(f: Construction, id: number) {
  const w = 0.812,
    h = 0.582;
  f.block(timber(0x443020), [0, h * 0.5, 0.023], [w, h, 0.046], 0.009);
  f.block(paper(0xc8b997), [0, h * 0.5, 0.047], [w - 0.062, h - 0.063, 0.005]);
  imprint(f, id, [0, h * 0.5, 0.052], w - 0.121, h - 0.12);
  for (const s of [-1, 1]) {
    f.block(lacquered, [s * (w / 2 - 0.016), h * 0.5, 0.052], [0.032, h - 0.058, 0.023], 0.004);
    f.block(lacquered, [0, h * 0.5 + s * (h / 2 - 0.015), 0.052], [w, 0.03, 0.023], 0.004);
    if (f.near)
      f.block(brass, [s * (w / 2 - 0.035), h * 0.5, 0.051], [0.004, h - 0.063, 0.008], 0.001);
  }
}
const lacquered = timber(0x5d402a);
function cork(f: Construction) {
  const w = 1.32,
    h = 0.856;
  f.block(timber(0x8b6642), [0, h * 0.5, 0.022], [w, h, 0.044], 0.011);
  f.block(paper(0x886643), [0, h * 0.5, 0.044], [w - 0.052, h - 0.051, 0.008]);
  for (const s of [-1, 1]) {
    f.block(lacquered, [s * (w / 2 - 0.019), h * 0.5, 0.045], [0.038, h - 0.071, 0.045], 0.006);
    f.block(lacquered, [0, h * 0.5 + s * (h / 2 - 0.018), 0.045], [w, 0.036, 0.045], 0.006);
    if (f.near)
      for (const t of [-1, 1])
        f.pin(iron, s * (w / 2 - 0.061), h * 0.5 + t * (h / 2 - 0.019), 0.071, 0.008);
  }
  const articles = [
    inkplate.quarantine,
    inkplate.file,
    inkplate.postcard,
    inkplate.route,
    inkplate.notice,
    inkplate.manifest,
    inkplate.ferry,
  ];
  for (let j = 0; j < 7; j++) {
    let x = ((j % 4) - 1.5) * 0.291 + (j >= 4 ? 0.105 : 0),
      y = j < 4 ? 0.587 : 0.252;
    let z = 0.053 + j * 0.004,
      h = j === 0 ? 0.366 : j === 1 ? 0.32 : j === 2 ? 0.152 : j === 5 ? 0.248 : 0.311;
    slip(f, articles[j], [x, y, z], h > 0.31 ? 0.24 : 0.25, h, 0.14 * cos(j * 8));
    if (f.near) f.pin(j % 2 ? brass : plastic(0x8f3829), x, y + h * 0.412, z + 0.004, 0.011);
  }
}
export const placards = [
  ...['quarantine', 'ferry', 'wash', 'concert', 'pier'].map((label, i) =>
    ornament('bill-' + label, 0.691, 0.917, 0.086, 9, (f) => flyer(f, inkplate.quarantine + i)),
  ),
  ornament('gallery-range', 0.812, 0.582, 0.073, 11, (f) => framed(f, inkplate.mountain)),
  ornament('gallery-harbour', 0.812, 0.582, 0.073, 11, (f) => framed(f, inkplate.postcard)),
  ornament('duty-board', 1.32, 0.856, 0.096, 13, cork),
  ornament('shift-sheets', 1.09, 0.391, 0.04, 8, (f) => {
    [inkplate.file, inkplate.notice, inkplate.manifest].forEach((id, k) =>
      slip(f, id, [(k - 1) * 0.359, 0.191, 0.008], 0.247, 0.342, sin(6.3 * k - 1.8 * k) * 0.132),
    );
    settle(f);
  }),
  ornament('bill-dreamwell', 0.691, 0.914, 0.086, 9, (f) => flyer(f, inkplate.sleepClinic)),
];
function cropped(
  f: Construction,
  cell: number,
  p: Point,
  width: number,
  height: number,
  i: number,
  d: boolean,
) {
  f.surface(
    (u, v) =>
      printed(
        cell,
        d ? 0.032 + 0.936 * u : (i % 2) * 0.5 + 0.028 + 0.443 * u,
        (d ? i : floor(i * 0.5)) * 0.5 + 0.023 + 0.454 * (1 - v),
      ),
    1,
    1,
    (u, v) => [p[0] + (u - 0.5) * width, p[1] + (v - 0.5) * height, p[2]],
  );
}
function sign(f: Construction, id: number) {
  const dir = id === 1 || id >= 4,
    h = [0.497, 0.301, 0.41, 0.245][id] ?? 0.332;
  const w = [0.497, 0.733, 0.41, 0.618][id] ?? 0.903;
  const l = id >= 4 ? (id - 4) % 2 : 1;
  const a = dir ? h * 1.03 : 0;
  f.block(graphite, [0, h * 0.5, 0.009], [w * 0.83, h * 0.79, 0.018], 0.009);
  f.block(brushed, [0, h * 0.5, 0.024], [w, h, 0.023], 0.011);
  const field =
    id === 0
      ? 0xb58b36
      : id === 1
        ? 0x1b5142
        : id === 2
          ? 0xe0dbcb
          : id === 3
            ? 0x912919
            : id >= 6
              ? 0x99322a
              : 0x234648;
  f.block(plastic(field), [0, h * 0.5, 0.037], [w - 0.013, h - 0.013, 0.008], 0.003);
  const facing = l ? 1 : -1;
  const x = (id === 1 ? 1 : facing) * a * 0.5;
  cropped(
    f,
    id >= 4 ? inkplate.emergency : inkplate.safety,
    [-x, h * 0.5, 0.042],
    w - a - 0.029,
    h - 0.028,
    id >= 4 ? floor((id - 4) * 0.5) : id,
    id >= 4,
  );
  if (dir) {
    const cx = facing * (w - a) * 0.5;
    const shape = [
      [-0.35, -0.069],
      [0.067, -0.069],
      [-0.097, -0.23],
      [-0.003, -0.314],
      [0.326, 0],
      [-0.003, 0.314],
      [-0.097, 0.23],
      [0.067, 0.069],
      [-0.35, 0.069],
    ];
    f.contour(
      chalk,
      shape.map(([x, y]): V => [cx + facing * x * h, (0.5 + y) * h, 0.043]),
      [0, 0, 1],
    );
  }
  if (f.near)
    for (const s of [-1, 1])
      for (const t of [-1, 1])
        f.pin(brushed, s * (w * 0.5 - 0.022), h * 0.5 + t * (h * 0.5 - 0.021), 0.043, 0.007);
}
export const wayplates = [
  'warning',
  'exit',
  'medical',
  'no-entry',
  'ward-l',
  'ward-r',
  'er-l',
  'er-r',
].map((id, i) => ornament('enamel-' + id, 0.91, 0.501, 0.069, 10, (f) => sign(f, i)));
export const hospitalRooms = [301, 303, 305, 308, 312, 315].map((id, i) =>
  ornament('bay-' + id, 0.414, 0.199, 0.041, 9, (f) => {
    f.block(brushed, [0, 0.0995, 0.017], [0.414, 0.199, 0.034], 0.01);
    f.block(porcelain(0xd2cebb), [0, 0.1, 0.035], [0.404, 0.185, 0.005]);
    f.block(plastic(0x215054), [-0.164, 0.1, 0.038], [0.066, 0.186, 0.004]);
    f.print(ink, String(id), 0.027, 0.097, 0.04, 0.1);
    for (const s of [-1, 1]) f.pin(brushed, s * 0.184, 0.1, 0.041, 0.0063);
  }),
);
