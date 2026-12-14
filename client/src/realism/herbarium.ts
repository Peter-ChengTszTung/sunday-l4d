// One deterministic sheet. Local coordinates are pixels, with the rachis
// growing up from (0, 0) and room for 248 px of spread either side of it.
import { sampler } from './profile';
import { mixPaint, tint } from './forge';
const { sin, cos, PI, abs, sqrt, hypot, atan2, max, min } = Math;
const css = (rgb: number) => '#' + rgb.toString(16).padStart(6, '0');
export const sheetSize = 2048;
let prepared: ImageBitmap | undefined;
let used = false;
let bitmapPaint = false;
export function leafBitmap(onCanvas?: () => void) {
  const cv = new OffscreenCanvas(sheetSize, sheetSize);
  const c = cv.getContext('2d')!;
  onCanvas?.();
  paintLeaves(c);
  return cv.transferToImageBitmap();
}
export function resetLeaves() {
  used = false;
  bitmapPaint = false;
  prepared?.close();
  prepared = undefined;
}
export function stageLeaves(art?: ImageBitmap) {
  prepared?.close();
  if (used) {
    art?.close();
    return;
  }
  prepared = art;
}

export function herbarium() {
  used = true;
  const cv = document.createElement('canvas');
  cv.width = cv.height = sheetSize;
  let first = prepared;
  // On restoration, repaint on the same kind of canvas when available.
  if (!first && bitmapPaint) {
    try {
      first = leafBitmap();
    } catch {
      bitmapPaint = false;
    }
  }
  prepared = undefined;
  if (first) {
    try {
      const transfer = cv.getContext('bitmaprenderer');
      if (transfer) transfer.transferFromImageBitmap(first);
      else cv.getContext('2d')!.drawImage(first, 0, 0);
      bitmapPaint = true;
      return cv;
    } catch {
      bitmapPaint = false;
      // Some engines expose bitmaprenderer but cannot transfer this source.
      const fallback = document.createElement('canvas');
      fallback.width = fallback.height = sheetSize;
      paintLeaves(fallback.getContext('2d')!);
      return fallback;
    } finally {
      first.close();
    }
  }
  paintLeaves(cv.getContext('2d')!);
  return cv;
}

// Shared by the one-shot worker, synchronous fallback and context restore.
function paintLeaves(c: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D) {
  const R = sampler(34713);
  const range = (a: number, b: number) => a + (b - a) * R();
  // Elliptic blades with a fold down the midrib. Preserve the two lobes at
  // smaller mips using a colour step alongside a thin vein.
  function blade(
    x: number,
    y: number,
    a: number,
    l: number,
    r: number,
    k: number,
    base = 0x74813d,
    veins = true,
  ) {
    const u = sin(a),
      v = cos(a),
      X = x + u * l,
      Y = y + v * l,
      b = range(-0.21, 0.21) * r,
      end = mixPaint(base, 0xa58439, R() ** 6 * 0.89),
      col = tint(end, k);
    const du = x + u * l * 0.34,
      dv = y + v * l * 0.34;
    for (const sign of [1, -1]) {
      const w = (b + sign * r) * 1.38;
      c.beginPath();
      c.moveTo(x, y);
      c.bezierCurveTo(
        du + w * v,
        dv - w * u,
        X - u * l * 0.36 + w * v,
        Y - v * l * 0.36 - w * u,
        X,
        Y,
      );
      c.quadraticCurveTo(du + b * v, dv - b * u, x, y);
      c.fillStyle = css(sign === 1 ? col : tint(col, range(0.52, 0.86)));
      c.fill();
    }
    if (!veins || l < 21) return;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(X - u * l * 0.113, Y - v * l * 0.113);
    if (l > 33) {
      for (let j = 2; j <= 6; j++) {
        const t = j * 0.1,
          h = sin(t * PI) * r * 0.82;
        c.moveTo(x + u * l * (t + 0.125) - v * h, y + v * l * (t + 0.125) + u * h);
        c.lineTo(x + u * l * t, y + v * l * t);
        c.lineTo(x + u * l * (t + 0.17) + v * h, y + v * l * (t + 0.17) - u * h);
      }
    }
    c.strokeStyle = css(tint(col, 1.37));
    c.globalAlpha = 0.67;
    c.lineWidth = 0.84;
    c.stroke();
    c.globalAlpha = 1;
  }
  // Bent, tapered branch. The scatter callback follows the actual chord of
  // the branch. Use it to raise side shoots or individual alternate leaves.
  function axis(
    x: number,
    y: number,
    X: number,
    Y: number,
    t: number,
    curve: number,
    color: number,
    n = 0,
    scatter?: (x: number, y: number, a: number, s: number, j: number) => void,
  ) {
    const dx = X - x,
      dy = Y - y,
      l = max(0.01, hypot(dx, dy)),
      u = dx / l,
      v = dy / l;
    const mx = (x + X) * 0.5 + v * curve,
      my = (y + Y) * 0.5 - u * curve;
    c.beginPath();
    c.moveTo(x + v * t * 0.5, y - u * t * 0.5);
    c.quadraticCurveTo(mx + v * t * 0.35, my - u * t * 0.35, X, Y);
    c.quadraticCurveTo(mx - v * t * 0.35, my + u * t * 0.35, x - v * t * 0.5, y + u * t * 0.5);
    c.fillStyle = css(color);
    c.fill();
    if (scatter)
      for (let i = 0; i < n; i++) {
        const f = (i + R() * 0.68 + 0.32) / n,
          q = 1 - f,
          b = 2 * q * f,
          turn = (1 - 2 * f) * 2 * curve;
        scatter(
          x + dx * f + v * curve * b,
          y + dy * f - u * curve * b,
          atan2(dx + v * turn, dy - u * turn),
          f,
          i,
        );
      }
  }
  function pine(long: boolean) {
    // Fanned sprays with flat-growing combs on the newer twigs.
    function comb(x: number, y: number, a: number, len: number, k: number) {
      const u = sin(a),
        v = cos(a);
      axis(
        x,
        y,
        x + u * len,
        y + v * len,
        3.6,
        range(-5, 5),
        tint(0x555239, k),
        17,
        (x, y, a, f, i) => {
          for (let j = 0; j < 3; j++) {
            const b =
              a + (j === 2 ? range(-0.52, 0.52) : range(0.6, 1.38) * (j ? -1 : 1)) * (1 - 0.31 * f);
            const l = range(9, long ? 24 : 18) * (1.1 - 0.27 * f);
            const s = sin(b),
              t = cos(b);
            c.beginPath();
            c.moveTo(x + t * 1.93, y - s * 1.93);
            c.lineTo(x - t * 1.93, y + s * 1.93);
            c.lineTo(x + s * l, y + t * l);
            c.fillStyle = css(
              tint(long ? 0x557348 : 0x5e6638, k * range(0.62, 1.52) * (0.8 + 0.46 * f)),
            );
            c.fill();
          }
        },
      );
    }
    const x0 = range(-22, 22);
    axis(0, 0, x0, 445, 11, -x0 * 1.6, 0x574430, long ? 25 : 32, (x, y, a, f, i) => {
      if (f < 0.086) return;
      const s = (i % 2) * 2 - 1;
      const r = (168 - 143 * f ** 1.63) * range(0.51, 1.031);
      const k = range(0.59, 1.07) * (0.81 + 0.28 * f);
      const X = x + s * r,
        Y = y + range(0.29, 0.73) * r;
      axis(
        x,
        y,
        X,
        Y,
        6 * (1 - 0.63 * f),
        s * range(-24, 22),
        tint(0x57432b, k),
        long ? 8 : 12,
        (x, y, a, t, j) => {
          const h = range(26, 64) * (1 - 0.4 * f);
          comb(x, y, a + (j % 2 ? 1 : -1) * range(0.3, 1.13), h, k * range(0.78, 1.08));
        },
      );
      comb(X, Y, s * 0.73, 18 + 15 * (1 - f), k * 1.33);
      comb(x, y, range(-0.19, 0.19), range(26, 57), k * 1.23);
    });
  }
  function broad(kind: number) {
    const yellow = kind === 3,
      shrub = kind === 4,
      base = yellow ? 0x999349 : shrub ? 0x648145 : 0x708844;
    const node = range(-22, 22);
    axis(0, 0, node, 432, 9, -node * 1.42, 0x553f28, shrub ? 17 : 14, (x, y, a, t, i) => {
      if (i === 0) return;
      const s = (i % 2) * 2 - 1,
        w = (159 - 145 * t ** 2) * range(0.71, 1.06);
      const x1 = x + w * s,
        y1 = y + (0.4 + 0.28 * R()) * w,
        k = range(0.7, 0.98) + t * 0.24;
      axis(x, y, x1, y1, 4.1, range(-25, 25), 0x675339, shrub ? 9 : 6, (x, y, a, t, i) => {
        let b = a + (i % 2 ? 1 : -1) * range(0.29, 1.29);
        const l = range(26, 60) * (shrub ? 0.83 : 1);
        const vx = x + sin(b) * l,
          vy = y + cos(b) * l;
        axis(x, y, vx, vy, 1.8, range(-9, 9), 0x675339, shrub ? 5 : 3, (x, y, a, t, i) => {
          const l = range(23, shrub ? 34 : 52);
          blade(
            x,
            y,
            a + (i % 2 ? 1 : -1) * (1.9 - 1.03 * t),
            l,
            l * range(0.2, 0.39),
            k * range(0.45, 1.22) * (0.65 + 0.57 * t),
            base,
          );
        });
        if (shrub && R() < 0.11) flower(vx, vy, 3.2, 0xb4351f);
      });
      blade(x, y, range(-0.53, 0.53), range(28, 49), 14, k * 1.09, base);
    });
  }
  function flower(x: number, y: number, l: number, col: number) {
    for (let j = 0; j < 5; j++) blade(x, y, j * 1.257, l, l * 0.43, range(0.67, 1.27), col, false);
    c.fillStyle = '#b99541';
    c.beginPath();
    c.arc(x, y, l * 0.31, 0, 2 * PI);
    c.fill();
  }
  function fern() {
    const h = 445;
    axis(0, 0, -11, h, 5, 66, 0x817738, 36, (x, y, a, t, i) => {
      if (i < 2) return;
      const s = i % 2 ? 1 : -1;
      const w = range(124, 159) * (1 - t ** 1.71),
        dx = sin(a) * 0.91 + s * cos(a),
        dy = cos(a) * 0.91 - s * sin(a);
      axis(x, y, x + dx * w, y + dy * w, 3.5, 8 * s, 0x6a7529, 27, (x, y, a, f, i) => {
        blade(
          x,
          y,
          a + (0.94 + 0.44 * R()) * (i % 2 ? 1 : -1),
          3.7 + (0.8 + R() * 0.31) * w * 0.192 * (1 - f ** 1.5),
          min(5, 1.72 + w * 0.025) * (1 - 0.32 * f),
          range(0.63, 1.16),
          0x718738,
          false,
        );
      });
    });
  }
  function trailing() {
    for (let i = 0; i < 8; i++) {
      const x = (i - 3.5) * 47;
      const Y = range(217, 443),
        X = x + range(-34, 34);
      axis(x, 0, X, Y, 4, range(-64, 64), 0x474527, Math.floor(Y / 11), (x, y, a, f, i) => {
        const k = range(0.49, 1.27);
        const l = range(24, 55) * (1 - 0.4 * f);
        blade(x, y, a + (i % 2 ? 1 : -1) * range(0.27, 1.31), l, l * 0.37, k, 0x587234);
      });
    }
  }

  function grass(kind: number) {
    const dry = kind === 9,
      wild = kind === 10,
      reed = kind === 11,
      shrub = kind === 7;
    const meadow = shrub || wild;
    for (let j = 0; j < (meadow ? 17 : 8); j++) {
      const x = range(-117, 117),
        b = range(-0.51, 0.51),
        Y = range(264, 439),
        X = x * 0.92 + b * 154;
      const k = range(0.66, 1.39);
      const col = tint(dry ? 0xaa8346 : 0x777945, k);
      if (meadow) {
        axis(x, 0, X, Y, range(2, 5), range(-63, 63), col, 11, (x, y, a, t, i) => {
          if (!i || t > 0.89) return;
          const l = range(23, 82) * (1 - 0.6 * t);
          blade(
            x,
            y,
            a + (i % 2 ? 1 : -1) * range(0.39, 1.01),
            l,
            l * (shrub ? 0.23 : 0.1),
            k * range(0.49, 1.25),
            0x65843c,
          );
        });
        for (let i = 0; i < 6; i++)
          flower(X + range(-17, 17), Y + range(-13, 17), range(3, 11), shrub ? 0xb4a3b4 : 0xe1dac1);
      } else {
        axis(x, 0, X, Y, 2.6, range(-47, 47), col, 24, (x, y, a, t, i) => {
          if (t > 0.76)
            blade(
              x,
              y,
              a + (i % 2 ? 1 : -1) * range(0.12, 0.58),
              range(12, 33),
              range(1.71, 4.5),
              k * range(0.73, 1.32),
              reed ? 0x968462 : 0xc2a666,
              false,
            );
        });
      }
    }
    const n = reed ? 48 : meadow ? 74 : 128;
    for (let i = 0; i < n; i++) {
      const x = range(-163, 163),
        y = range(-4, 17);
      const Y = range(0.16, 0.98) * (meadow ? 230 : 399) * (1 - (0.51 * i) / n);
      const d = range(-1, 1);
      const X = x + d * (220 - abs(x)) * (0.25 + 0.64 * R());
      const b = range(-0.88, 0.88) * min(232 - max(abs(X), abs(x)), 113);
      const t = range(3.2, reed ? 21 : 10.4) * (meadow ? 0.67 : 1);
      const col = tint(mixPaint(dry ? 0xb2915b : 0x839042, 0xa27d46, R() ** 4), range(0.57, 1.06));
      const g = c.createLinearGradient(x, y, X, Y);
      g.addColorStop(0, css(tint(col, 0.29)));
      g.addColorStop(0.55, css(col));
      g.addColorStop(1, css(tint(col, 1.44)));
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(0.5 * (X + x) + b, Y * 0.88, X, Y);
      c.quadraticCurveTo(0.5 * (X + x) + b + t, Y * 0.88, x + t, y);
      c.fillStyle = g;
      c.fill();
      c.beginPath();
      c.moveTo(x + 0.54 * t, y);
      c.quadraticCurveTo(0.5 * (X + x) + b + 0.54 * t, Y * 0.88, X, Y);
      c.strokeStyle = css(tint(col, 0.87));
      c.lineWidth = 1;
      c.stroke();
    }
  }
  // Dense stepped sprays for the outer crowns seen at long range. Their
  // irregular outline survives a 16:1 minification without a hard pyramid.
  function crown(kind: number) {
    const leaf = kind >= 14,
      sparse = kind === 13;
    const x0 = range(-25, 25),
      curve = range(-17, 17);
    axis(0, 0, x0, 448, 11, curve, 0x463423, sparse ? 39 : 61, (x, y, a, f, i) => {
      if (f < 0.1 || R() < (sparse ? 0.23 : 0.04)) return;
      const s = i % 2 ? 1 : -1,
        w = (leaf ? sqrt(1 - f ** 4) * 159 : 183 - 177 * f ** 1.5) * range(0.49, 1.06);
      const k = range(0.63, 1.18) * (f * 0.41 + 0.76);
      const X = x + w * s,
        Y = y + (leaf ? range(0.06, 0.39) : range(-0.27, 0.35)) * w;
      const base = leaf ? (kind === 15 ? 0x9b8543 : 0x687e41) : 0x536743;
      axis(x, y, X, Y, 6, range(-17, 15), 0x483b24, Math.ceil(w / 6) + 4, (x, y, a, t, j) => {
        const d = j % 2 ? 1 : -1,
          l = range(17, 49);
        const b = a + d * range(0.27, 1.25);
        const hue = k * range(0.65, 1.13) * (0.76 + 0.27 * t);
        if (leaf) {
          for (let q = 0; q < 14; q++) {
            const u = R() * l * 0.71;
            blade(
              x + u * sin(b),
              y + u * cos(b),
              b + range(-1.28, 1.28),
              range(9, 23),
              range(3, 8),
              hue * range(0.72, 1.28),
              base,
              false,
            );
          }
        } else {
          for (let q = 0; q < 11; q++) {
            const u = (q * l) / 11;
            blade(
              x + u * sin(b),
              y + u * cos(b),
              b + range(-0.83, 0.83),
              range(6, 16),
              range(1.8, 4.2),
              hue * range(0.75, 1.25),
              base,
              false,
            );
          }
        }
      });
      blade(x, y, range(-0.9, 0.9), range(16, 33), 8, k, base, false);
    });
  }
  for (let i = 0; i < 16; i++) {
    c.save();
    c.translate((i % 4) * 512 + 256, Math.floor(i / 4) * 512 + 503);
    c.scale(0.957, -1);
    c.beginPath();
    c.rect(-254, 0, 508, 494);
    c.clip();
    if (i < 2) pine(i === 0);
    else if (i <= 4) broad(i);
    else if (i === 5) fern();
    else if (i === 6) trailing();
    else if (i <= 11) grass(i);
    else crown(i);
    c.restore();
  }
}
