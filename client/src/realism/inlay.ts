// Local trade history on the floor. The streamed base texture holds the
// layout and wear in metres. Relief, gloss and tilework live in the shader.
import { hash2 } from '../../../shared/level';
import { TILE } from '../../../shared/constants';
import type { Venue } from './venues';
const { PI, min, max, cos, sin } = Math;
const paint = (n: number) => '#' + n.toString(16).padStart(6, '0');
export function inlay(
  g: CanvasRenderingContext2D,
  v: Venue,
  pixels: number,
  belongs: (x: number, z: number) => boolean,
) {
  const { x, z, d, w, deck, style } = v;
  if (style === 'quay') return;
  g.save();
  g.beginPath();
  for (let j = 0; j < d; j++)
    for (let i = 0; i < w; i++)
      if (belongs(x + i, z + j)) g.rect((x + i) * pixels, (z + j) * pixels, pixels, pixels);
  g.clip();
  g.translate((x + w * 0.5) * pixels, (z + d * 0.5) * pixels);
  g.scale(pixels / TILE, pixels / TILE);
  if (d > w) g.rotate(PI * 0.5);
  const W = max(w, d) * 0.5 * TILE,
    D = min(w, d) * 0.5 * TILE;
  const trim = paint(v.trim),
    body = paint(v.dado),
    chalk = '#e5d1a9';
  const line = (c: string, s: number) => {
    g.strokeStyle = c;
    g.lineWidth = s;
  };
  function rect(c: string, x: number, z: number, w: number, d: number) {
    g.fillStyle = c;
    g.fillRect(x, z, w, d);
  }
  function frame(c: string, h: number, off: number) {
    line(c, h);
    g.strokeRect(off - W, off - D, 2 * (W - off), 2 * (D - off));
  }
  function ring(c: string, h: number, r: number) {
    line(c, h);
    g.beginPath();
    g.arc(0, 0, r, 0, PI * 2);
    g.stroke();
  }
  function leaf(c: string, r: number, s: number, h: number) {
    g.beginPath();
    g.moveTo(r, 0);
    g.lineTo((r + s) * 0.5, h);
    g.lineTo(s, 0);
    g.lineTo((r + s) * 0.5, -h);
    g.closePath();
    g.fillStyle = c;
    g.fill();
  }
  if (style === 'carriage') {
    // Non-slip ribbed strips either side of a centre aisle and two
    // lines at each boarding sill. Dimensions are in vehicle coordinates.
    const centre = v.lv === 0 ? -0.62 : 0;
    g.globalAlpha = 0.764;
    rect('#38403e', -W, centre - 1.291, W * 2, 2.582);
    for (let i = -9; i <= 9; i++) rect('#252520', -W, centre + i * 0.127, W * 2, 0.061);
    for (const k of [-1, 1]) {
      rect('#202621', -W, centre + k * 1.211 - 0.086, W * 2, 0.172);
      rect('#b69e6a', -W, centre + k * 1.225 - 0.042, W * 2, 0.084);
      if (v.lv === 2) {
        rect('#233131', -W, k * 3.46 - 0.7, W * 2, 1.4);
        rect('#d7bd7d', -W, k * 2.7 - 0.06, W * 2, 0.12);
      }
    }
    g.globalAlpha = 0.893;
    if (v.lv === 0) {
      rect('#292c26', 6, -D, 6, 0.331);
      rect('#d4a031', 6, -D + 0.021, 6, 0.18);
    } else {
      const r = v.lv === 2 ? 2 : 0;
      rect('#292c26', -W + r, -D, 0.31, 2 * D);
      rect('#d4a031', -W + r + 0.043, -D, 0.171, 2 * D);
    }
    g.restore();
    return;
  }
  const seed = x * 53 + z * 13;
  const ceremonial =
    style === 'stacks' ||
    style === 'refuge' ||
    style === 'concourse' ||
    style === 'shop' ||
    style === 'midway' ||
    style === 'suite';
  const care = style === 'ward' || style === 'glass';
  const shop = deck === 'slab' || deck === 'tread' || style === 'fuel' || style === 'sentry';
  const saddle =
    style === 'baths' ||
    style === 'linen' ||
    style === 'soap' ||
    style === 'diner' ||
    style === 'surf';
  g.globalAlpha = 0.669;
  if (ceremonial) {
    const ink = '#40281e';
    frame(ink, 0.425, 1.618);
    frame(trim, 0.083, 1.625);
    frame(ink, 0.094, 1.21);
    frame(ink, 0.094, 2.051);
    const inner = min(D * 0.37, 3.4);
    g.scale(inner, inner);
    ring(ink, 0.107, 1.06);
    ring(trim, 0.031, 1.06);
    ring(ink, 0.038, 0.922);
    ring(trim, 0.076, 0.35);
    ring(ink, 0.034, 0.414);
    ring(ink, 0.035, 0.19);
    const n = style === 'midway' ? 12 : style === 'concourse' ? 16 : 8;
    for (let i = 0; i < n; i++) {
      leaf(ink, 0.231, 0.891, 0.118);
      leaf(chalk, 0.27, 0.813, 0.062);
      g.rotate(PI / n);
      leaf(trim, 0.469, 0.811, 0.058);
      g.rotate(PI / n);
    }
    g.scale(1 / inner, 1 / inner);
  } else if (care) {
    // Vinyl intake spine and returns in two colours.
    frame(body, 0.419, 1.456);
    frame(chalk, 0.115, 1.823);
    for (const k of [-1, 1]) {
      rect(body, -W, 1.607 * k - 0.283, 2 * W, 0.566);
      rect(chalk, -W, 1.607 * k - 0.047, 2 * W, 0.094);
      rect('#ab7c36', -W, 1.027 * k - 0.067, 2 * W, 0.134);
      for (let i = -W + 2; i < W - 1; i += 2) {
        rect(body, i - 0.068, 2.327 * k, 0.136, 0.734 * k);
        rect(body, i - 0.128, 2.327 * k, 0.256, 0.087 * k);
      }
    }
    g.globalAlpha = 0.48;
    ring(body, 0.126, 0.872);
    rect(body, -0.586, -0.185, 1.172, 0.37);
    rect(body, -0.185, -0.586, 0.37, 1.172);
  } else if (shop) {
    // Safety stock on a depot floor. Charcoal wheels, worn corner and
    // centre lines. The original directional markings remain on top.
    const stripe = '#dda738',
      ink = '#362919';
    const gap = min(2.467, D * 0.315);
    for (const k of [-1, 1]) {
      g.globalAlpha = 0.701;
      rect(stripe, -W + 0.592, gap * k - 0.095, 2 * W - 1.184, 0.19);
      rect(chalk, -W + 0.592, (gap + 0.261) * k - 0.048, 2 * W - 1.184, 0.096);
      for (let i = -W + 2; i < W - 1; i += 4) {
        rect(stripe, i - 0.071, (gap + 0.391) * k, 0.142, min(1.45, D - gap - 0.8) * k);
        rect(stripe, i - 0.212, (gap + 0.391) * k, 0.424, 0.165 * k);
      }
      g.globalAlpha = 0.21;
      for (let j = 0; j < 7; j++) {
        const edge = (0.79 + 0.19 * hash2(seed, j + 9 * k)) * k;
        const bend = (hash2(seed + 77, j + 205 * k) - 0.5) * 1.564;
        g.beginPath();
        g.moveTo(-W, edge);
        g.bezierCurveTo(-W * 0.5, edge, 0, edge + bend, W, edge + bend);
        line(ink, 0.071 + hash2(j, seed) * 0.107);
        g.stroke();
      }
      g.globalAlpha = 0.443;
      for (let j = -4; j <= 4; j++) {
        g.save();
        g.translate(k * (W - 1.24), gap * j * 0.207);
        g.transform(1, -k * 0.72, 0, 1, 0, 0);
        rect(stripe, -0.305, -0.105, 0.61, 0.21);
        g.restore();
      }
    }
    g.globalAlpha = 0.53;
    frame('#423728', 0.153, 0.6);
  } else if (saddle) {
    // Inset mosaic border interrupted by corner squares. In a bathhouse
    // smaller waves travel along the seams.
    frame(body, 0.534, 1.254);
    frame(trim, 0.072, 1.768);
    frame(trim, 0.072, 0.756);
    for (const k of [-1, 1]) {
      for (let j = 2; j < W * 2 - 1; j += 0.5) {
        g.save();
        g.translate(j - W, k * (D - 1.254));
        g.rotate(0.25 * PI);
        rect(chalk, -0.111, -0.111, 0.222, 0.222);
        g.restore();
      }
      for (let j = 2; j < D * 2 - 1; j += 0.5) {
        g.save();
        g.translate(k * (W - 1.254), j - D);
        g.rotate(0.25 * PI);
        rect(chalk, -0.111, -0.111, 0.222, 0.222);
        g.restore();
      }
    }
    if (style === 'baths' || style === 'surf') {
      const bands = style === 'baths' ? 5 : 3;
      for (let k = 0; k < bands; k++) {
        line(k % 2 ? chalk : body, k % 2 ? 0.083 : 0.112);
        g.beginPath();
        for (let j = 2; j <= W * 2 - 2; j += 0.125)
          g.lineTo(j - W, (k - (bands - 1) * 0.5) * 0.25 + sin(j * PI) * 0.129);
        g.stroke();
      }
    }
  } else {
    frame(body, 0.313, 1.137);
    frame(trim, 0.088, 1.497);
    for (const k of [-1, 1]) {
      g.globalAlpha = 0.36;
      rect(body, k * (W - 2.254), -D, 1.063 * k, D * 2);
    }
  }
  // Relocations of heavy furniture show through as dark rectangular pads
  // with cleaner islands. Mud and heel scuffs are concentrated in paths.
  const n = W * D;
  for (let i = 0; i < n * 0.051; i++) {
    const x = (hash2(i, seed) - 0.5) * W * 1.45,
      z = (hash2(i + 36, seed) - 0.5) * D * 1.49;
    const w = 1.136 + 1.287 * hash2(i + 71, seed),
      d = 0.531 + 0.58 * hash2(i + 99, seed);
    g.globalAlpha = 0.102;
    rect('#362e23', x - w / 2, z - d / 2, w, d);
    g.globalAlpha = 0.178;
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        rect('#261905', x + w * 0.5 * a - 0.102, z + d * 0.5 * b - 0.073, 0.204, 0.146);
  }
  for (let i = 0; i < 4; i++) {
    const width = (hash2(seed, i + 21) - 0.5) * D * 1.32;
    const reach = W * 0.234 + hash2(seed, i + 7) * W * 0.652;
    const bend = (hash2(i + 104, seed) - 0.5) * D * 0.668;
    const begin = (hash2(i + 329, seed) - 0.5) * W * 0.913;
    for (let j = -reach; j <= reach; j += 0.636) {
      const r = hash2(seed + i, (j + reach) * 23);
      g.save();
      g.translate(begin + j, width + cos(j * 0.311) * bend + (r - 0.52) * 0.394);
      g.rotate(-0.322 * sin(j * 0.311) * bend + (r - 0.5) * 0.539);
      g.globalAlpha = 0.069 + 0.189 * r;
      rect('#271f1b', -0.154, -0.057, 0.095, 0.114);
      rect('#221c13', 0.016, -0.061, 0.147, 0.122);
      g.restore();
    }
  }
  for (let i = 0; i < n * 1.37; i++) {
    const r = hash2(i + 211, seed),
      x = (hash2(seed, 13 * i) - 0.5) * 2 * W,
      y = (hash2(57 * i + 1, seed) - 0.5) * 2 * D;
    g.fillStyle = i % 7 ? '#1b1512' : chalk;
    g.globalAlpha = 0.126;
    g.beginPath();
    g.ellipse(x, y, 0.075 + 0.48 * r, 0.035 + 0.06 * r, hash2(seed, i + 133) * PI, 0, 2 * PI);
    g.fill();
  }
  g.restore();
}

import { F, type ChapterDef } from '../../../shared/level';
import { STOREY } from '../../../shared/constants';
import { desks } from '../blueprints/outpatients';
import { trials } from '../blueprints/clinical';

// Wheel-worn contrasting vinyl courses around the registration islands,
// and the floor fixings at each bed in the upstairs trial ward.
export function hospitalInlay(
  g: CanvasRenderingContext2D,
  def: ChapterDef,
  pixels: number,
  lv: number,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
) {
  if (def.id !== 'ch2') return;
  const intersects = (x: number, z: number, u: number, v: number) =>
    x + u >= (x0 - 1) * TILE &&
    x - u <= (x1 + 1) * TILE &&
    z + v >= (z0 - 1) * TILE &&
    z - v <= (z1 + 1) * TILE;
  const desksHere = desks(def).filter(
    (b) =>
      b.y === lv * STOREY &&
      intersects(
        b.x,
        b.index === 3 ? b.z - 4 : b.z,
        b.angle ? 6 : b.span * 0.5 + 6,
        b.angle ? b.span * 0.5 + 6 : b.index === 3 ? 11 : 6,
      ),
  );
  const beds = trials(def).filter(
    (b) => b.y === lv * STOREY && intersects(b.x, b.z, 4, b.state === 'vacant' ? 9 : 5),
  );
  if (!beds.length && !desksHere.length) return;
  g.save();
  g.beginPath();
  for (let z = max(0, z0 - 1); z <= min(def.H - 1, z1); z++)
    for (let x = max(0, x0 - 1); x <= min(def.W - 1, x1); x++) {
      const idx = (lv * def.H + z) * def.W + x,
        f = def.floor[idx];
      if ((f === F.TILES || f === F.INTERIOR) && !def.ramp[idx])
        g.rect(x * pixels, z * pixels, pixels, pixels);
    }
  g.clip();
  g.scale(pixels / TILE, pixels / TILE);
  const rail = (
    colour: string,
    thick: number,
    x: number,
    z: number,
    r: number,
    opacity: number,
  ) => {
    g.beginPath();
    g.moveTo(-x + r, -z);
    g.arcTo(x, -z, x, z, r);
    g.arcTo(x, z, -x, z, r);
    g.arcTo(-x, z, -x, -z, r);
    g.arcTo(-x, -z, x, -z, r);
    g.closePath();
    g.strokeStyle = colour;
    g.globalAlpha = opacity;
    g.lineWidth = thick;
    g.stroke();
  };
  for (const b of desksHere) {
    // The information and lobby counters are joined by a shorter return.
    if (b.index === 2) continue;
    const double = b.index === 3;
    g.save();
    g.translate(b.x, b.z - (double ? 4 : 0));
    g.rotate(-b.angle);
    const w = b.span * 0.5,
      depth = double ? 5 : 1,
      body = paint(b.ink);
    rail(body, 1.63, w + 1, depth + 1, 1.875, 0.302);
    rail(body, 0.32, w + 2, depth + 2, 2.875, 0.917);
    rail('#d6c79d', 0.122, w + 2.22, depth + 2.22, 3.095, 0.79);
    rail(body, 0.131, w + 2.431, depth + 2.431, 3.306, 0.804);
    for (const side of [-1, 1]) {
      g.save();
      g.scale(side, side);
      g.translate(0, depth + 2);
      g.globalAlpha = 0.87;
      g.fillStyle = body;
      g.beginPath();
      g.arc(0, 0, 1.193, 0, PI * 2);
      g.fill();
      g.lineWidth = 0.07;
      g.strokeStyle = '#e1d4b6';
      g.beginPath();
      g.arc(0, 0, 0.998, 0, PI * 2);
      g.stroke();
      g.fillStyle = '#dddbc1';
      if (b.y === 2 * STOREY) {
        g.beginPath();
        g.arc(0, 0, 0.69, -0.34, PI * 1.55);
        g.bezierCurveTo(
          -0.431,
          -0.137,
          0.261,
          0.404,
          0.69 * Math.cos(-0.34),
          0.69 * Math.sin(-0.34),
        );
        g.fill();
      } else {
        g.fillRect(-0.192, -0.675, 0.384, 1.35);
        g.fillRect(-0.675, -0.192, 1.35, 0.384);
      }
      // Abrasion follows the two queue lanes rather than the UV tile.
      for (let i = 0; i < 85; i++) {
        const a = hash2(23 * i + 9, b.index + side),
          k = hash2(239 * i, b.index * 51 + 117 * side);
        g.globalAlpha = 0.274 * k;
        g.fillStyle = i % 3 ? '#cecbb2' : '#4a403c';
        g.fillRect((2 * a - 1) * w - 0.23, (2 * k - 1) * 0.52, 0.145 + 0.504 * k, 0.07);
      }
      g.restore();
    }
    g.restore();
  }
  for (const b of beds) {
    g.save();
    g.translate(b.x, b.z);
    rail('#2d3554', 0.178, 2.246, 3.26, 0.341, 0.772);
    rail('#dfd4b9', 0.089, 2.426, 3.44, 0.521, 0.783);
    if (b.state === 'vacant') {
      g.fillStyle = '#565043';
      g.globalAlpha = 0.49;
      g.fillRect(-1.913, -2.77, 3.826, 5.54);
      rail('#2c2a30', 0.16, 1.841, 2.729, 0.184, 0.66);
      for (const side of [-1, 1]) {
        for (const end of [-1, 1]) {
          const x = 1.634 * side,
            z = 2.512 * end;
          g.globalAlpha = 0.78;
          g.fillStyle = '#5e4231';
          g.fillRect(x - 0.188, z - 0.188, 0.376, 0.376);
          g.fillStyle = '#171819';
          g.fillRect(x - 0.069, z - 0.069, 0.138, 0.138);
        }
        for (let i = 0; i < 7; i++) {
          const x = 1.61 * side + (i - 3) * 0.069;
          g.beginPath();
          g.moveTo(x, 2.423);
          g.bezierCurveTo(x + 0.36, 5, x + 0.09, 5, x + 1, 6.15 + 2.35 * hash2(32 * i + 7, side));
          g.globalAlpha = 0.12 + 0.205 * hash2(14, 23 * i + 7);
          g.lineWidth = 0.046 + 0.116 * hash2(13, i + 18);
          g.stroke();
        }
      }
    }
    g.restore();
  }
  g.restore();
}
