// Narrow engraved capitals on metal plates, switch panels and machine labels.
// Coordinates are in a 4-by-6 drafting grid with the origin at the baseline.
// Each path is a sequence of grid coordinates encoded as pairs of digits.
import { Forge, type Point, type Paint, mad, mul, add, unit, cross } from './forge';

export const glyphPaths: Record<string, string> = {
  A: '00163640 1333',
  B: '00063645433403 3342413000',
  C: '4536160501103041',
  D: '00062645413000',
  E: '46060040 0333',
  F: '460600 0333',
  G: '45361605011030414323',
  H: '0006 4046 0343',
  I: '06163646 2620 0040',
  J: '06464641301001',
  K: '0006 0246 1340',
  L: '060040',
  M: '0006234640',
  N: '00064046',
  O: '011030414536160501',
  P: '00063645443303',
  Q: '011030414536160501 2240',
  R: '00063645443303 2340',
  S: '453616050413334241301001',
  T: '0646 2620',
  U: '060110304146',
  V: '062046',
  W: '0610233046',
  X: '0640 0046',
  Y: '062346 2320',
  Z: '06460040',
  0: '011030414536160501 0145',
  1: '152620 1030',
  2: '0516364544330140',
  3: '063645442342413000',
  4: '3036 360242',
  5: '460603334241301001',
  6: '4536160501103041423303',
  7: '064610',
  8: '13334445361605041302011030414233',
  9: '0110304145361605041343',
  '-': '0343',
  '/': '0046',
  '.': '1020',
  '?': '0516364544322322 2030',
  '+': '0343 2125',
};

/** Centre of the inscription, horizontal and vertical unit axes. */
export function letter(
  f: Forge,
  paint: Paint,
  text: string,
  center: Point,
  x: Point,
  y: Point,
  h: number,
  weight = 0.16,
) {
  const pitch = 0.943 * h,
    wd = h * 0.574;
  const n = unit(cross(x, y));
  for (let i = 0; i < text.length; i++) {
    const glyph = glyphPaths[text[i]];
    if (!glyph) continue;
    const origin = mad(mad(center, x, pitch * (i - (text.length - 1) / 2) - wd * 0.5), y, -h * 0.5);
    for (const path of glyph.split(' ')) {
      const v = (j: number) =>
        mad(mad(origin, x, Number(path[j]) * 0.25 * wd), y, (Number(path[j + 1]) * h) / 6);
      for (let j = 2; j < path.length; j += 2) {
        const a = v(j - 2),
          b = v(j);
        const dir = unit(add(b, mul(a, -1)));
        const rise = mul(cross(n, dir), weight * h * 0.5);
        const l = mad(a, dir, -weight * h * 0.37),
          r = mad(b, dir, weight * h * 0.37);
        f.face(paint, [mad(l, rise, -1), mad(r, rise, -1), add(r, rise), add(l, rise)], n);
      }
    }
  }
}
