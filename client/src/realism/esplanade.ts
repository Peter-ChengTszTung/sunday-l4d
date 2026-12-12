// The promenade and festival grounds use the same surveying marks
// as the ride foundations. Paint large shapes on the streamed floor
// in world metres. Metal fastenings and junction boxes are separate.
import { F, hash2, type ChapterDef } from '../../../shared/level';
import { TILE } from '../../../shared/constants';

const { PI, sin, cos, floor, max, min } = Math;
const turn = 2 * PI;
const iron = '#2b3739',
  ochre = '#d9a94f',
  salmon = '#ab4b39',
  sea = '#256862',
  bone = '#dac69c';
export function paving(
  g: CanvasRenderingContext2D,
  d: ChapterDef,
  px: number,
  lv: number,
  cx: number,
  cz: number,
  x1: number,
  z1: number,
) {
  if (lv !== 1 || (d.id !== 'ch6a' && d.id !== 'ch6b')) return;
  const coast = d.id === 'ch6a';
  if ((coast && (cz > 79 || cx > 259)) || (!coast && cz > 173)) return;
  g.save();
  g.beginPath();
  let busy = false;
  for (let j = max(0, cz - 1); j <= min(z1, d.H - 1); j++) {
    let start = -1;
    const end = min(x1, d.W - 1);
    for (let i = max(0, cx - 1); i <= end + 1; i++) {
      const n = (d.H + j) * d.W + i,
        f = d.floor[n];
      const valid =
        i <= end &&
        (coast
          ? f === F.SIDEWALK
          : f === F.ASPHALT ||
            f === F.CONCRETE ||
            (f === F.SIDEWALK && d.floor[j * d.W + i] !== F.WATER));
      if (start === -1 && valid) start = i;
      if (start !== -1 && (!valid || d.ramp[n])) {
        g.rect(px * start, px * j, px * (i - start), px);
        busy = true;
        start = -1;
      }
    }
  }
  if (!busy) {
    g.restore();
    return;
  }
  g.clip();
  g.scale(px / TILE, px / TILE);
  const touches = (x: number, z: number, w: number, h: number) =>
    x + w > (cx - 1) * TILE &&
    z + h > (cz - 1) * TILE &&
    x < (x1 + 1) * TILE &&
    z < (z1 + 1) * TILE;
  function stroke(col: string, width: number, alpha: number) {
    g.globalAlpha = alpha;
    g.strokeStyle = col;
    g.lineWidth = width;
    g.stroke();
  }
  function line(
    x: number,
    z: number,
    u: number,
    v: number,
    col: string,
    width: number,
    alpha: number,
  ) {
    g.beginPath();
    g.moveTo(x, z);
    g.lineTo(u, v);
    stroke(col, width, alpha);
  }
  function fill(col: string, a: number) {
    g.fillStyle = col;
    g.globalAlpha = a;
    g.fill();
  }
  function strip(x: number, z: number, w: number, len: number, horizontal: boolean, ink = sea) {
    if (!touches(x - w, z - w, horizontal ? len + 2 * w : 2 * w, horizontal ? 2 * w : len + 2 * w))
      return;
    g.save();
    g.translate(x, z);
    g.rotate(horizontal ? 0 : PI / 2);
    for (const a of [-w, w]) {
      line(0, a, len, a, ink, 0.667, 0.691);
      line(0, a - 0.008, len, a + 0.004, bone, 0.153, 0.716);
      line(0, a + Math.sign(a) * 0.64, len, a + Math.sign(a) * 0.64, iron, 0.142, 0.65);
      for (let i = 1; i < len; i += 3.18) {
        const shade = hash2(floor(100 * a), floor(10 * i));
        if (shade < 0.1) continue;
        line(i, a - 0.497, i + 0.398, a, ink, 0.183, 0.52 + 0.331 * shade);
        line(i, a + 0.497, i + 0.398, a, ink, 0.183, 0.52 + 0.331 * shade);
        line(i + 0.806, a - 0.206, i + 0.806, a + 0.206, ochre, 0.353, 0.71);
      }
    }
    g.restore();
  }
  function dial(x: number, z: number, r: number, n: number, drawHub: boolean, red = salmon) {
    if (!touches(x - r - 2, z - r - 2, 2 * r + 4, 2 * r + 4)) return;
    g.save();
    g.translate(x, z);
    function arc(rad: number, width: number, c: string, k: number, start = 0, end = turn) {
      g.beginPath();
      g.arc(0, 0, rad, start, end);
      stroke(c, width, k);
    }
    arc(r * 0.582, r * 0.902, iron, 0.423);
    arc(r * 0.982, r * 0.147, red, 0.792);
    arc(r * 0.888, r * 0.021, ochre, 0.836);
    arc(r * 1.078, r * 0.02, iron, 0.7);
    arc(r * 1.102, 0.162, red, 0.677);
    arc(r * 0.46, r * 0.067, sea, 0.843);
    arc(r * 0.424, 0.218, bone, 0.713);
    arc(r * 0.502, 0.162, ochre, 0.732);
    for (let i = 0; i < n; i++) {
      const a = (turn * (i + 0.5)) / n;
      const k = hash2(i + 45, floor(z + 91));
      const w = (r * PI) / n;
      g.save();
      g.rotate(a);
      g.beginPath();
      g.moveTo(r * 0.518, -w * 0.453);
      g.lineTo(r * (i % 2 ? 0.719 : 0.864), 0);
      g.lineTo(r * 0.519, w * 0.453);
      g.lineTo(r * 0.626, 0);
      g.closePath();
      fill(i % 2 ? red : bone, 0.396 + 0.422 * k);
      if (i % 2 === 0) stroke(ochre, 0.101, 0.63);
      if (i % 2) {
        g.beginPath();
        g.arc(0.791 * r, 0, w * 0.396, 0, turn);
        fill(iron, 0.368);
        stroke(ochre, 0.109, 0.643);
      }
      const half = (PI * (0.91 + 0.062 * k)) / n;
      if (k > 0.071) arc(0.981 * r, 0.077 * r, i % 2 ? bone : sea, 0.548 + 0.234 * k, -half, half);
      if (i % 4 === 0)
        line(0.98 * r, (-0.252 * r) / n, 0.981 * r, (0.229 * r) / n, iron, 0.127 * r, 0.65);
      g.restore();
    }
    if (drawHub) {
      g.beginPath();
      g.arc(0, 0, 0.379 * r, 0, turn);
      fill(sea, 0.638);
      arc(0.312 * r, 0.017 * r, ochre, 0.82);
      for (let i = 0; i < 8; i++) {
        g.rotate(PI * 0.25);
        const h = i % 2 ? 0.245 : 0.415;
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(0.137 * r, -0.048 * r);
        g.lineTo(r * h, 0);
        g.closePath();
        fill(bone, 0.856);
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(0.137 * r, 0.048 * r);
        g.lineTo(r * h, 0);
        g.closePath();
        fill(iron, 0.712);
      }
    }
    // Broad trampling on the outward curve and at gate locations.
    for (let j = 0; j < 48; j++) {
      const a = hash2(j + floor(x), 79),
        b = hash2(j * 3, 153);
      arc(
        (0.62 + a * 0.492) * r,
        0.054 + 0.143 * b,
        iron,
        0.039 + 0.108 * a,
        turn * b,
        turn * b + 0.211 * a + 0.458 * b,
      );
    }
    g.restore();
  }
  if (coast) {
    strip(40, 53, 4.97, 217, true);
    strip(294, 62, 4.687, 76, false, salmon);
    strip(410, 53, 4.117, 103, true);
    dial(294, 46, 13.071, 24, false);
    dial(294, 86, 5.674, 16, true);
  } else {
    strip(29, 173, 6.7, 249, true, salmon);
    strip(391, 108, 3.23, 24, false);
    strip(522, 322, 8.86, 165, true, salmon);
    dial(304, 174, 15.723, 32, false);
    dial(391, 120, 7.802, 16, true);
    dial(474, 118, 14.379, 28, false, sea);
    dial(618, 182, 21.76, 32, true, sea);
    dial(663, 322, 8.86, 20, true);
    // Curtain strips along the sides of the queue. Cracks and paint
    // damage continue into them from the underlying concrete.
    if (touches(454, 90, 42, 67)) {
      for (let k = 0; k < 3; k++)
        for (const s of [-1, 1]) {
          line(
            474 + s * (7.03 + k * 0.337),
            120.3,
            474 + s * (7.03 + k * 0.337),
            134,
            k === 1 ? ochre : iron,
            0.189,
            0.783,
          );
        }
    }
  }
  g.restore();
}
