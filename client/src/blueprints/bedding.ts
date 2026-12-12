// Local bed coordinates. The foot faces +Z. Pleats track the turned
// edges throughout the drop so the cover can be tailored to a narrow
// trolley, a wide room bed or the recessed liner of a sleep capsule.

import { form, Construction } from './surfaces';

import { M, tint, spow, ease, clamp, type Point, type Paint, type V } from '../realism/forge';
import { Supply, paper, sides } from '../realism/supply';

import { canvas, weave, seam } from '../realism/garments';
import { imprint, inkplate } from '../realism/imprint';
import { cushion } from '../realism/linen';

const { sin, cos, abs, min, PI, pow } = Math;

const bell = (x: number) => Math.exp(-x * x);
export const linen = (value = 1): Paint => [tint(0xffffff, value), M.linen];
export const lacquer = (value = 1): Paint => [tint(0xffffff, value), M.hardwood];
const edge = (f: Supply, p: Paint, at: (u: number) => V, n: number, r = 0.0032) => {
  if (f.near) seam(f, p, at, n, r);
};

export function mattress(
  f: Construction,
  p: Point,
  w: number,
  d: number,
  h: number,
  c: number,
  trim: number,
  used = false,
) {
  const [x, y, z] = p,
    r = w * 0.5,
    q = d * 0.5,
    b = min(0.057, h * 0.281);
  const n = f.near ? 56 : 20;
  const soft = weave(c);
  // The middle row is fractionally proud. The under-roll and upper welt
  // pinch against piping with a flatter zone carrying a woven size label.
  f.loft(
    (u, v) => weave(tint(c, 0.722 + 0.241 * v + 0.016 * cos(94 * u))),
    [
      [y, r - b, q - b, x, z, 0.239],
      [y + 0.026, r - 0.01, q - 0.01, x, z, 0.21],
      [y + h * 0.5, r, q, x, z, 0.198],
      [y + h - 0.028, r - 0.008, q - 0.008, x, z, 0.208],
      [y + h, r - b, q - b, x, z, 0.236],
    ],
    n,
  );
  if (!f.near) return;
  for (const top of [true, false]) {
    const at = (t: number): V => [
      x + (r - 0.008) * spow(sin(t * PI * 2), 0.207),
      y + (top ? h - 0.028 : 0.026),
      z + (q - 0.008) * spow(cos(t * PI * 2), 0.207),
    ];
    const path: V[] = [];
    for (let j = 0; j <= n; j++) path.push(at(j / n));
    path[n] = path[0];
    f.tube(weave(trim), path, 0.0061, 6, false);
  }
  const v = new Supply(true);
  v.block(paper(0xc6c0aa), [0, 0, 0], [0.179, 0.078, 0.011], 0.003);
  imprint(v, inkplate.numbers, [0, 0, 0.0061], 0.17, 0.072);
  f.put(v.g, [x + r - 0.003, y + h * 0.5, z - 0.317 * d], PI * 0.5);
  if (used) {
    const top = (u: number, v: number): V => {
      const a = cos(PI * (u * 5 + 0.134 * v)),
        b = cos(PI * v * 9);
      const dent = bell(4.1 * a) * bell(4.1 * b);
      return [
        x + (u - 0.5) * (w - 0.121) * (1 - 0.079 * pow(2 * v - 1, 8)),
        y + h + 0.011 + 0.006 * cos(18 * u + 11 * v) - 0.016 * dent,
        z + (v - 0.5) * (d - 0.12) * (1 - 0.041 * pow(2 * u - 1, 6)),
      ];
    };
    f.surface(soft, 30, 40, top, { reverse: true });
  }
}

/** A biased, turned-back duvet. All surface samples use the same developed
 * length around the edge. Tuck and bunching alter where each side falls. */
export function cover(
  f: Construction,
  p: Point,
  w: number,
  len: number,
  drop: number,
  phase: number,
  clinic = false,
) {
  const [px, py, pz] = p;
  const nu = f.near ? 48 : 14,
    nv = f.near ? 36 : 10;
  const bias = 0.35 + 0.13 * sin(phase);
  const point = (u: number, v: number, d = 0): V => {
    const t = 2 * u - 1,
      x = abs(t);
    const s = Math.sign(t);
    const line = 2 * PI * v;
    const rumple =
      0.011 * cos(6 * line + phase) +
      0.008 * sin(8 * line + 3 * t + 0.71 * phase) +
      0.006 * cos(11 * line + 4 * t);
    const left = t < 0 ? 0.812 + 0.188 * sin(phase + v) : 0.721 - 0.279 * cos(phase + v);
    const k = clamp((x - 0.673) / 0.206);
    const angle = k * PI * 0.5;
    const loose = clamp((x - 0.879) / 0.121);

    const corner = 0.078;
    const width = w * 0.5 - corner + 0.018;
    const arc = corner + d;
    const lift = bell((v - 0.091) * 12) * 0.052 + 0.034 * bell((v - 0.033) * 29);
    const big = bell((v - 0.35 - 0.159 * t - 0.17 * sin(phase)) * 4.8) * bell((t + 0.111) * 1.614);
    const ripple =
      0.017 * sin(21 * u + 3.23 * cos(7 * v + phase) + phase) +
      0.01 * cos(32 * u - 14 * v + 0.49 * phase) +
      0.006 * cos(67 * u - 7 * v + phase);
    const tuck = ease((v - 0.812) / 0.188) * (1 - k);
    const y =
      py +
      0.048 -
      0.021 * tuck +
      arc * (cos(angle) - 1) +
      d +
      (ripple * (0.582 + 1.15 * big) + 0.058 * big + lift) * (1 - k * 0.78) * (1 - 0.938 * tuck) -
      drop * loose * left * (0.847 + 0.134 * sin(line * 0.711 + phase)) +
      rumple * (0.31 + loose * 0.77) * (1 - tuck);
    const lateral =
      s *
      (width * min(x / 0.673, 1) +
        arc * sin(angle) +
        (loose * 0.029 + rumple * (0.361 + loose * 0.862)) * k);
    const z =
      pz +
      (v - 0.5) * len +
      0.024 * sin(phase + 9 * u + v * 4.28) +
      0.013 * sin(4.51 * u + phase) +
      bias * 0.511 * t * (1 - v) +
      0.061 * cos(t * 4.6 + phase) * loose;
    // Ease the crest below the cover-height contract without clipping the sheet.
    const free = y - py - 0.119;
    return [px + lateral, free > 0 ? py + 0.119 + 0.038 * Math.tanh(free / 0.038) : y, z];
  };
  const cloth = (u: number, v: number) => {
    const hem = v < 0.104,
      thread = (v > 0.136 && v < 0.145) || (v > 0.91 && v < 0.934);
    const shade =
      1 -
      0.119 * abs(2 * u - 1) ** 4 -
      0.068 * sin(8 * v + 4 * u + phase) -
      0.057 * cos(36 * u - 11 * v);
    if (hem) return weave(tint(clinic ? 0xc2c4b9 : 0xbbb5a9, shade));
    if (thread) return canvas(clinic ? 0x3e625b : 0x6a655e);
    return linen(shade);
  };
  f.surface(cloth, nu, nv, (u, v) => point(u, v), { reverse: true });
  // The hem has thickness. Only the near underside contributes visible
  // folds. The mattress hides that surface in the reduced model.
  const low = -0.029;
  if (f.near) f.surface(linen(0.61), nu, nv, (u, v) => point(u, v, low));
  for (const s of [0, 1]) {
    f.surface(linen(0.71), nu, 1, (u, v) => point(u, s, low * v), { reverse: s === 1 });
    f.surface(linen(0.71), nv, 1, (v, d) => point(s, v, low * d), { reverse: s === 0 });
    edge(f, canvas(0x898980), (u) => point(u, s), nu, 0.004);
    edge(f, linen(0.73), (v) => point(s, v), nv, 0.004);
  }
  edge(f, weave(0xdbd5bd), (u) => point(u, 0.112), nu, 0.0047);
}
export function quilt(wide: boolean, clinic: boolean, phase: number) {
  const w = wide ? 1.95 : 1.13;
  const d = wide ? 2.513 : 2.377;
  return form('duvet', [0, 0.416, 0], [w + 0.267, 0.832, d + 0.094], (f) => {
    mattress(
      f,
      [0, 0.482, 0],
      w,
      d,
      0.209,
      clinic ? 0xacbbb4 : 0xc2baa7,
      clinic ? 0x556365 : 0x96876b,
    );
    if (wide) {
      for (const s of sides)
        cushion(
          f,
          0xd0c7ab,
          [s * 0.462, 0.729, -0.871],
          [0.926, 0.187, 0.559],
          s * 0.052,
          0.028 * s,
          phase + 2 * s,
          +f.near,
        );
    } else
      cushion(
        f,
        0xc9cfbf,
        [0.044 * sin(phase), 0.737, -0.813],
        [0.884, 0.178, 0.586],
        0.11 * cos(phase),
        0,
        phase * 1.21,
        +f.near,
      );
    cover(
      f,
      [0, 0.688, wide ? 0.258 : 0.274],
      w + 0.033,
      wide ? 1.826 : 1.713,
      clinic ? 0.211 : 0.342,
      phase,
      clinic,
    );
  });
}
