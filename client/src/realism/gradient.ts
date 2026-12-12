// Sloped road surface for runs that the simulation treats as asphalt.
// Local s is distance uphill and u spans the carriageway. Embed paint in
// that surface so there is no coplanar overlay or stepped geometry.
import { STOREY } from '../../../shared/constants';
import { Forge, M, unit, type Paint, type V } from './forge';
const { min } = Math;
export function roadGrade(
  low: number,
  length: number,
  sgn: number,
  w0: number,
  w1: number,
  base: number,
  xAxis: boolean,
  basePaint: number,
) {
  const f = new Forge();
  const point = (s: number, u: number, lift = 0): V =>
    xAxis
      ? [low + sgn * s, base + (STOREY * s) / length + lift, u]
      : [u, base + (STOREY * s) / length + lift, low + sgn * s];
  const h = (-sgn * STOREY) / length;
  const up: V = unit(xAxis ? [h, 1, 0] : [0, 1, h]);
  const mid = (w0 + w1) * 0.5;
  const bands = [
    w0,
    w0 + 0.241,
    w0 + 0.343,
    mid - 0.141,
    mid - 0.038,
    mid + 0.038,
    mid + 0.141,
    w1 - 0.343,
    w1 - 0.241,
    w1,
  ];
  const marks = [0, 0xbcb6a4, 0, 0xd99941, 0, 0xd99941, 0, 0xbcb6a4, 0];
  const asphalt: Paint = [basePaint, M.carriageway];
  for (let s = 0; s < length; s += 2) {
    const end = min(s + 2, length);
    for (let i = 0; i < bands.length - 1; i++) {
      const line = marks[i],
        c: Paint = !line || s < 2 || end > length - 2 ? asphalt : [line, M.carriageway];
      const a = bands[i],
        b = bands[i + 1];
      f.face(c, [point(s, a), point(end, a), point(end, b), point(s, b)], up);
    }
    for (const u of [w0, w1]) {
      const out = u === w0 ? -1 : 1;
      const wall: V = xAxis ? [0, 0, out] : [out, 0, 0];
      const q = point(end, u),
        p = point(s, u);
      const bottom: V = [q[0], base, q[2]],
        start: V = [p[0], base, p[2]];
      f.face([0x484441, M.stone], s ? [p, q, bottom, start] : [p, q, bottom], wall);
    }
    if (s > 3 && s + 4 < length && s % 8 === 0) {
      const p = point(s, mid, 0.009),
        a = xAxis ? 0.099 : 0.056,
        b = xAxis ? 0.056 : 0.099;
      f.block([0x412f21, M.rubber], p, [a, 0.019, b], 0.005);
      f.block([0xc18237, M.opal], point(s, mid, 0.018), [a * 0.86, 0.009, b * 0.83], 0.002);
    }
  }
  const a = point(length, w0),
    b = point(length, w1);
  const pa: V = [a[0], base, a[2]],
    pb: V = [b[0], base, b[2]];
  f.face([0x434139, M.stone], [a, b, pb, pa], xAxis ? [sgn, 0, 0] : [0, 0, sgn]);
  return f.g;
}
