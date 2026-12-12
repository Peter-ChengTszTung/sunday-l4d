// The wayfinding scenery (docs/wayfinding-and-story-props.md "Way signs", "Trails"), drawn for world.ts `drawDeco`:
//   - way signs in seven looks, each with an arrow and an optional destination. On a wall: 'spray' (paint straight on
//     it), 'neon' (tubes on a dark backing, with a halo) and 'plate' (a stencilled steel plate on two bolts). Standing
//     free in the middle of a tile: 'board' (a cream A-frame sandwich board), 'road' (a road-sign plate on two posts,
//     over the car roofs), 'post' (a ranger's timber fingerpost, whose finger is the arrow) and 'hang' (a blade hung
//     from the ceiling on two rods);
//   - the sleepwalkers' trail: dropped slippers, sometimes a pillow or a dressing gown, flat on the floor.
// The lettering and the painted arrows are quads cut from the chapter's sign atlas (world.ts), painted here; the solid
// parts go into the chunk batches like every other deco. Nothing here adds a draw call.
import { discardedPillow, mule, robe } from './realism/sleeptrail';
import * as pc from 'playcanvas';
import { CEIL_H, TILE } from '../../shared/constants';
import { hash2, type Deco, type Level } from '../../shared/level';
import { type Geo, make, box, cylinder, sphere, trs } from './geo';
import { type Batch, INK } from './gfx';
import { t as tr } from './i18n';

export const SIGN_FONT =
  '"Helvetica Neue", Arial, "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", system-ui, sans-serif';

/** Paints one sprite of the sign atlas: the context is moved to its top-left corner and clipped to its `pw` x `ph` pixels. Must be repeatable. */
export type SignPaint = (c: CanvasRenderingContext2D, pw: number, ph: number) => void;
/** What `drawWaySign` needs of world.ts. */
export interface WayKit {
  b: Batch;
  /** How dark the chapter is (0 day, 1 night). */ night: number;
  /** The sign's frame: origin at its (x, y, z), +z the way its face looks, +x the reader's right. */
  f(m: pc.Mat4): pc.Mat4;
  /** A painted quad `w` x `h` m centred on `m`'s origin in its xy plane, read from +z; `k` its brightness. `key` names the picture. */
  art(key: string, m: pc.Mat4, w: number, h: number, paint: SignPaint, k: number): void;
  /** Unlit, unfogged geometry (a lit tube), in the sign's frame. */
  glow(g: Geo, color: number, m: pc.Mat4): void;
  /** An additive halo at a point of the sign's frame. */
  halo(x: number, y: number, z: number, size: number, color: number, k: number): void;
}

const PINK = 0xff5ca8,
  TEAL = 0x5ff2e0,
  GUARD = 0xf2be37,
  CREAM = 0xeee8d9,
  DARK = 0x1b2529,
  RAIL = 0xf2c14e, // rail yellow: Mallow Bay Rail's and the port's plates
  HIGHWAY = 0x175e48, // the highways authority's green
  RANGER = 0x4a7a5a, // the ranger service's finger boards
  MINT = 0x2a9d8f, // St. Marigold's wayfinding
  STEEL = 0x828788,
  TIMBER = 0x8a6a48;
const cube = box(),
  ball = sphere(8, 5),
  pyramid = cylinder(4, 0, 1);
const css = (c: number): string => '#' + c.toString(16).padStart(6, '0');
/** How bright a colour is, 0 to 1. */
const luma = (c: number): number =>
  (0.299 * ((c >> 16) & 255) + 0.587 * ((c >> 8) & 255) + 0.114 * (c & 255)) / 255;
/** `a` mixed `k` of the way to `b`. */
const mixc = (a: number, b: number, k: number): number => {
  const f = (sh: number) =>
    Math.round(((a >> sh) & 255) + (((b >> sh) & 255) - ((a >> sh) & 255)) * k) << sh;
  return f(16) | f(8) | f(0);
};
/** A small repeatable random stream. */
const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
/** A whole number from a place (metres), the same every time the chapter is built. */
const placeSeed = (d: Deco, salt = 0): number =>
  Math.floor(hash2(Math.round(d.x * 8) + salt * 131, Math.round(d.z * 8) + Math.round(d.y)) * 1e6);

/**
 * Which way the arrow on a face points, from the world yaw `to` it must show and the yaw `rot` the face looks along:
 * 0 up ("ahead": into the wall, away from the reader), 1 right, 2 down ("behind you"), 3 left.
 */
export function wayDir(to: number, rot: number): number {
  const rel = Math.atan2(Math.sin(to - rot), Math.cos(to - rot));
  return Math.abs(rel) > 2.4 ? 0 : rel > 0.6 ? 1 : rel < -0.6 ? 3 : 2;
}

let ruler: CanvasRenderingContext2D | null = null;
/** Width of `text` in ems, in the sign font. */
function ems(text: string): number {
  ruler ??= document.createElement('canvas').getContext('2d');
  if (!ruler) return text.length * 0.66;
  ruler.font = `900 100px ${SIGN_FONT}`;
  return Math.max(0.3, ruler.measureText(text).width / 100);
}
/** `text` on as few lines as keep each within `max` characters (at most `maxLines`), broken at spaces, the lines as even as they go. */
function wrap(text: string, max: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  let best: string[] = [text];
  for (let n = 1; n <= Math.min(maxLines, words.length); n++) {
    let cost = Infinity;
    const cut = (from: number, left: number, acc: string[]): void => {
      if (left === 1) {
        const all = [...acc, words.slice(from).join(' ')],
          c = Math.max(...all.map((l) => l.length));
        if (c < cost) [cost, best] = [c, all];
        return;
      }
      for (let k = from + 1; k <= words.length - left + 1; k++)
        cut(k, left - 1, [...acc, words.slice(from, k).join(' ')]);
    };
    cut(0, n, []);
    if (cost <= max) break;
  }
  return best;
}

/** A way sign's picture, in metres from its top-left corner. */
interface Layout {
  w: number;
  h: number;
  dir: number;
  /** The arrow: its box's side, and its centre. */ ar: number;
  ax: number;
  ay: number;
  lines: string[];
  /** Lettering: em size, the first line's middle, and the step to the next. */ fs: number;
  ty: number;
  pitch: number;
  /** The middle of the lettering, where that is not the picture's. */ tx?: number;
  /** Lettering drawn narrower than the font's own (hand-lettered tall to fill a narrow face): its width, 1 = as is. */
  squeeze?: number;
}
/**
 * Width of `text` in ems from a fixed table of the sign font's heavy capitals, not from the canvas: a wall sign's size
 * is geometry, and the baked sight table (cull.ts) is only used when that is the same wherever the world is built
 * (the bake has no canvas to measure with, and a browser's fallback font measures differently again).
 */
function emsFixed(text: string): number {
  let w = 0;
  for (const ch of text)
    w += /[\s]/.test(ch)
      ? 0.3
      : ch > '\u2e7f'
        ? 1
        : /[Iil.,:;'!|]/.test(ch)
          ? 0.36
          : /[MW@%&]/.test(ch)
            ? 0.95
            : /[a-z0-9\-+?/]/.test(ch)
              ? 0.62
              : 0.72;
  return Math.max(0.3, w);
}
/**
 * A wall sign: the lettering over the arrow (so it clears heads and props), as wide as the longer of the two. Its size
 * comes from the sign's own (English) text, whatever language it is then lettered in: the translation is fitted to
 * the same picture, on no more lines (the paint shrinks a line that is too long: `letters`).
 */
function wallLayout(text: string, dir: number, pad: number): Layout {
  const sized = text ? wrap(text, 9, 2) : [],
    n = sized.length,
    u = n ? Math.max(...sized.map(emsFixed)) : 0;
  const ar = 0.66,
    fs = n ? Math.min(0.4, 1.7 / u) : 0,
    pitch = fs * 1.04,
    th = n ? n * pitch + 0.05 : 0;
  const w = Math.max(ar, u * fs) + 2 * pad,
    h = ar + th + 2 * pad,
    lines = n ? wrap(tr(text), 9, n) : [];
  return {
    w,
    h,
    dir,
    ar,
    ax: w / 2,
    ay: h - pad - ar / 2,
    lines,
    fs,
    ty: pad + pitch / 2 + ((n - lines.length) * pitch) / 2,
    pitch,
  };
}
/**
 * A board's face (`w` x `h`): the arrow on top, the lettering under it on one to three lines, whichever lets the
 * letters be tallest. A line too long for the face is lettered narrow rather than small (`squeeze`).
 */
function boardLayout(text: string, dir: number, w: number, h: number): Layout {
  const said = text ? tr(text) : '';
  if (!said) return { w, h, dir, ar: 0.5, ax: w / 2, ay: h / 2, lines: [], fs: 0, ty: 0, pitch: 0 };
  let best: Layout | null = null;
  for (const lines of [wrap(said, 6, 3), wrap(said, 1, 2), [said]]) {
    const n = lines.length,
      u = Math.max(...lines.map(ems)),
      ar = n > 2 ? 0.36 : 0.42,
      room = h - ar - 0.17,
      wide = (w - 0.09) / u, // the size that fits the width as the font is
      fs = Math.min(0.26, room / (n * 1.06), wide * 1.4),
      pitch = fs * 1.06;
    if (best && fs <= best.fs + 1e-3) continue;
    best = {
      w,
      h,
      dir,
      ar,
      ax: w / 2,
      ay: 0.06 + ar / 2,
      lines,
      fs,
      ty: ar + 0.11 + (room - n * pitch) / 2 + pitch / 2,
      pitch,
      squeeze: Math.min(1, wide / fs),
    };
  }
  return best!;
}

/**
 * A plate's face of a fixed size (`w` x `h`): the arrow and the lettering laid out whichever way lets the letters be
 * largest. Beside each other (the arrow at the end it points to, the lettering on one line or two), or, where `stack`
 * allows, the lettering on one line over the arrow. The plate is the same whatever it says: only the paint is fitted.
 */
function plateLayout(
  text: string,
  dir: number,
  w: number,
  h: number,
  pad: number,
  stack: boolean,
): Layout {
  if (!text) {
    const ar = Math.min(h, w) - 2 * pad;
    return { w, h, dir, ar, ax: w / 2, ay: h / 2, lines: [], fs: 0, ty: 0, pitch: 0 };
  }
  const said = tr(text),
    cap = 0.3;
  let best: Layout | null = null;
  for (const lines of [[said], wrap(said, 1, 2)]) {
    const n = lines.length,
      u = Math.max(...lines.map(emsFixed)),
      ar = Math.min(h - 2 * pad, w * 0.3),
      room = w - ar - 3 * pad,
      fs = Math.min(cap, room / u, (h - 2 * pad) / (n * 1.08)),
      pitch = fs * 1.08,
      left = dir === 3;
    if (!best || fs > best.fs + 1e-3)
      best = {
        w,
        h,
        dir,
        ar,
        ax: left ? pad + ar / 2 : w - pad - ar / 2,
        ay: h / 2,
        lines,
        fs,
        ty: h / 2 - ((n - 1) * pitch) / 2,
        pitch,
        tx: left ? w - pad - room / 2 : pad + room / 2,
      };
  }
  if (stack) {
    const ar = h * 0.44,
      gap = 0.04,
      fs = Math.min(cap, (w - 2 * pad) / emsFixed(said), (h - 2 * pad - gap - ar) / 1.08);
    if (fs > best!.fs + 1e-3)
      best = {
        w,
        h,
        dir,
        ar,
        ax: w / 2,
        ay: h - pad - ar / 2,
        lines: [said],
        fs,
        ty: pad + (fs * 1.08) / 2,
        pitch: fs * 1.08,
      };
  }
  return best!;
}
/** A finger board's face (`w` x `h`): lettering only, on one line or two, narrowed a little where that lets it be taller. */
function fingerLayout(text: string, w: number, h: number): Layout {
  const said = text ? tr(text) : '';
  let best: Layout = { w, h, dir: 0, ar: 0, ax: 0, ay: 0, lines: [], fs: 0, ty: 0, pitch: 0 };
  if (!said) return best;
  for (const lines of [[said], wrap(said, 1, 2)]) {
    const n = lines.length,
      wide = (w - 0.16) / Math.max(...lines.map(emsFixed)),
      fs = Math.min(0.3, (h - 0.14) / (n * 1.08), wide * 1.3),
      pitch = fs * 1.08;
    if (fs > best.fs + 1e-3)
      best = {
        ...best,
        lines,
        fs,
        pitch,
        ty: h / 2 - ((n - 1) * pitch) / 2,
        squeeze: Math.min(1, wide / fs),
      };
  }
  return best;
}

// The stroked arrow (spray, neon), pointing up in a unit box, y up: its shaft, then its head.
const SHAFT = [0, -0.42, 0, 0.4],
  HEAD = [-0.3, 0.1, 0, 0.42, 0.3, 0.1];
// The block arrow (board), pointing up in a unit box, y up.
const BLOCK = [
  0, 0.5, 0.47, 0.03, 0.311, -0.123, 0.109, 0.085, 0.109, -0.5, -0.109, -0.5, -0.109, 0.085, -0.311,
  -0.123, -0.47, 0.03,
];

/**
 * Lettering, each line centred on the picture and shrunk to fit `room` pixels: `each` draws one line at (0, 0) of a
 * context moved to its middle (and narrowed by the layout's `squeeze`).
 */
function letters(
  c: CanvasRenderingContext2D,
  L: Layout,
  s: number,
  room: number,
  each: (line: string, x: number, y: number, size: number) => void,
): void {
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const sq = L.squeeze ?? 1;
  let size = L.fs * s;
  c.font = `900 ${size}px ${SIGN_FONT}`;
  const tw = Math.max(1, ...L.lines.map((l) => c.measureText(l).width)) * sq;
  if (tw > room) size *= room / tw;
  c.font = `900 ${size}px ${SIGN_FONT}`;
  L.lines.forEach((l, i) => {
    const x = (L.tx ?? L.w / 2) * s,
      y = (L.ty + i * L.pitch) * s + size * 0.04;
    if (sq === 1) return each(l, x, y, size);
    c.save();
    c.translate(x, y);
    c.scale(sq, 1);
    each(l, 0, 0, size);
    c.restore();
  });
}
/** Moves the context to the arrow's centre, turned to its direction and scaled so the arrow's box is 1 x 1 (y up). */
function toArrow(c: CanvasRenderingContext2D, L: Layout, s: number, k = 1): void {
  c.translate(L.ax * s, L.ay * s);
  c.rotate((L.dir * Math.PI) / 2);
  c.scale(L.ar * s * k, -L.ar * s * k);
}

/** Spray paint: a hand-drawn arrow and stencil lettering in `color` with a dark edge, overspray and a few runs. No plate. */
function sprayPaint(L: Layout, color: number, seed: number): SignPaint {
  return (c, pw) => {
    const s = pw / L.w,
      r = rng(seed),
      edge = css(mixc(color, INK, 0.78)),
      paint = css(color);
    c.lineCap = c.lineJoin = 'round';
    // The whole tag sits a little crooked, and the arrow is not quite straight.
    c.translate(pw / 2, (L.h * s) / 2);
    c.rotate((r() - 0.5) * 0.07);
    c.translate(-pw / 2, (-L.h * s) / 2);
    const bend = (r() - 0.5) * 0.12,
      skew = (r() - 0.5) * 0.08,
      specks = Array.from({ length: 9 }, () => [(r() - 0.5) * 0.9, (r() - 0.5) * 0.9, r()]),
      runs = Array.from({ length: 3 }, () => [r(), 0.1 + 0.2 * r()]);
    const arrow = (width: number): void => {
      c.save();
      toArrow(c, L, s, 0.88);
      c.lineWidth = width / (L.ar * s * 0.88);
      c.beginPath();
      c.moveTo(SHAFT[0] + skew, SHAFT[1]);
      c.quadraticCurveTo(bend, 0, SHAFT[2], SHAFT[3]);
      c.moveTo(HEAD[0], HEAD[1] - skew);
      c.lineTo(HEAD[2], HEAD[3]);
      c.lineTo(HEAD[4], HEAD[5] + skew);
      c.stroke();
      c.restore();
    };
    for (const pass of [0, 1]) {
      c.strokeStyle = c.fillStyle = pass ? paint : edge;
      arrow((pass ? 0.105 : 0.16) * s);
      letters(c, L, s, pw - 0.12 * s, (line, x, y, size) => {
        if (pass) c.fillText(line, x, y);
        else {
          c.lineWidth = size * 0.16;
          c.strokeText(line, x, y);
        }
      });
    }
    // Overspray round the arrow, and paint running down from it.
    c.fillStyle = c.strokeStyle = paint;
    for (const [x, y, k] of specks) {
      c.beginPath();
      c.arc((L.ax + x * L.ar) * s, (L.ay + y * L.ar) * s, (0.006 + 0.012 * k) * s, 0, 7);
      c.fill();
    }
    const down = L.dir === 1 || L.dir === 3;
    c.lineWidth = 0.022 * s;
    for (const [k, len] of runs) {
      // (From the shaft where it lies flat, from the head's ends where it stands.)
      const x = L.ax + (down ? k - 0.5 : (k < 0.5 ? -0.3 : 0.3) * 0.88) * L.ar * 0.7,
        y = L.ay + (down ? 0 : (L.dir ? 0.1 : -0.1) * 0.88 * L.ar);
      c.beginPath();
      c.moveTo(x * s, y * s);
      c.lineTo(x * s, Math.min(L.h - 0.02, y + len * (down ? 1 : 0.7)) * s);
      c.stroke();
    }
    // Stencil bridges: a thin gap through each line of Latin lettering (the wall shows through).
    if (L.lines.every((l) => /^[\x20-\x7e]*$/.test(l))) {
      c.globalCompositeOperation = 'destination-out';
      const g = Math.max(2, 0.02 * s);
      L.lines.forEach((_, i) =>
        c.fillRect(0, (L.ty + i * L.pitch + L.fs * 0.06) * s - g / 2, pw, g),
      );
      c.globalCompositeOperation = 'source-over';
    }
  };
}

/** Neon on its dark backing: a tube arrow in `c1` and tube lettering in `c2`, each in its own glow. */
function neonPaint(L: Layout, c1: number, c2: number, back: number): SignPaint {
  return (c, pw, ph) => {
    const s = pw / L.w;
    c.fillStyle = css(back);
    c.fillRect(-1, -1, pw + 2, ph + 2);
    c.strokeStyle = css(mixc(back, 0xffffff, 0.16));
    c.lineWidth = Math.max(2, 0.012 * s);
    c.strokeRect(0.03 * s, 0.03 * s, pw - 0.06 * s, ph - 0.06 * s);
    c.lineCap = c.lineJoin = 'round';
    const arrow = (width: number): void => {
      c.save();
      toArrow(c, L, s, 0.86);
      c.lineWidth = width / (L.ar * s * 0.86);
      c.beginPath();
      c.moveTo(SHAFT[0], SHAFT[1]);
      c.lineTo(SHAFT[2], SHAFT[3]);
      c.moveTo(HEAD[0], HEAD[1]);
      c.lineTo(HEAD[2], HEAD[3]);
      c.lineTo(HEAD[4], HEAD[5]);
      c.stroke();
      c.restore();
    };
    // The glow first (twice over, so it carries), then the tube, then its pale core.
    c.shadowColor = c.strokeStyle = css(c1);
    c.shadowBlur = 0.16 * s;
    arrow(0.085 * s);
    arrow(0.085 * s);
    c.shadowBlur = 0;
    c.strokeStyle = css(mixc(c1, 0xffffff, 0.72));
    arrow(0.034 * s);
    letters(c, L, s, pw - 0.2 * s, (line, x, y, size) => {
      c.shadowColor = c.strokeStyle = css(c2);
      c.shadowBlur = 0.12 * s;
      c.lineWidth = size * 0.13;
      c.strokeText(line, x, y);
      c.strokeText(line, x, y);
      c.shadowBlur = 0;
      c.fillStyle = css(mixc(c2, 0xffffff, 0.8));
      c.fillText(line, x, y);
    });
  };
}

/** Edge wear, water runs and flaked paint, printed once into each small atlas tile. */
function weather(c: CanvasRenderingContext2D, w: number, h: number, seed: number) {
  const r = rng(541 + seed + w * 21 + h);
  c.save();
  const fade = c.createLinearGradient(0, 0, w * 0.14, h);
  fade.addColorStop(0, '#1d110a70');
  fade.addColorStop(0.086, '#3b241019');
  fade.addColorStop(0.52, '#fff3cb13');
  fade.addColorStop(0.91, '#431c0f14');
  fade.addColorStop(1, '#21181078');
  c.fillStyle = fade;
  c.fillRect(0, 0, w, h);
  const scale = Math.max(1, Math.min(w, h) / 180);
  for (let i = 0; i < 76; i++) {
    const x = r() * w;
    const drop = h * (0.02 + 0.45 * r() ** 3);
    c.fillStyle = i % 3 ? '#482c1618' : '#f6ecc211';
    c.fillRect(x, 0, scale * (0.48 + r()), drop);
  }
  for (let i = 0; i < 390; i++) {
    const x = r() * w,
      y = h * (i % 2 ? r() ** 3 : 1 - r() ** 3);
    c.fillStyle = i % 5 === 0 ? '#fbfcf23d' : i % 4 === 0 ? '#723f2534' : '#17181137';
    c.fillRect(x, y, scale * (0.47 + r() ** 3 * 3.2), scale * (0.37 + r() * 1.17));
  }
  c.restore();
}

/** Raised print on a replaceable street insert, secured at four corners. */
function boardPaint(L: Layout, accent: number, seed: number): SignPaint {
  return (c, pw, ph) => {
    const s = pw / L.w;
    c.fillStyle = css(CREAM);
    c.fillRect(-1, -1, pw + 2, ph + 2);
    const e = Math.max(1, 0.008 * s);
    const ink = css(mixc(accent, 0x4e3929, 0.17));
    c.strokeStyle = ink;
    c.lineWidth = e;
    c.strokeRect(e * 3, e * 3, pw - e * 6, ph - e * 6);
    c.fillStyle = ink;
    const barBottom = (L.ay + L.ar * 0.5 + 0.016) * s;
    if (L.lines.length) {
      c.fillRect(e * 3, e * 3, pw - e * 6, barBottom - e * 3);
      blockArrow(c, L, s, css(CREAM));
    } else blockArrow(c, L, s, ink);
    c.fillStyle = css(DARK);
    letters(c, L, s, pw - 0.09 * s, (line, x, y) => c.fillText(line, x, y));
    for (const x of [e * 5, pw - e * 5])
      for (const y of [e * 5, ph - e * 5]) {
        c.fillStyle = '#291e14ad';
        c.beginPath();
        c.arc(x, y, e * 1.2, 0, 7);
        c.fill();
        c.fillStyle = '#faf3de';
        c.fillRect(x - 0.61 * e, y - 0.87 * e, 1.21 * e, 0.48 * e);
      }
    weather(c, pw, ph, seed);
  };
}

/** The block arrow, filled in `color`, in the layout's arrow box. */
function blockArrow(c: CanvasRenderingContext2D, L: Layout, s: number, color: string): void {
  c.save();
  toArrow(c, L, s, 0.94);
  c.beginPath();
  for (let i = 0; i < BLOCK.length; i += 2) c.lineTo(BLOCK[i], BLOCK[i + 1]);
  c.closePath();
  c.fillStyle = color;
  c.fill();
  c.restore();
}
/**
 * A sign plate's face: `ground` all over, a line `rim` m in from its edge, the block arrow and the lettering in `fg`.
 * `stencil`: a steel plate: its two bolts and a rust run under one of them (`seed` says which).
 */
function platePaint(
  L: Layout,
  ground: number,
  fg: number,
  rim: number,
  stencil: boolean,
  seed: number,
): SignPaint {
  return (c, pw, ph) => {
    const s = pw / L.w,
      ink = css(fg),
      e = Math.max(2, 0.022 * s);
    c.fillStyle = css(ground);
    c.fillRect(-1, -1, pw + 2, ph + 2);
    c.strokeStyle = ink;
    c.lineWidth = e;
    c.lineJoin = 'round';
    c.strokeRect(rim * s, rim * s, pw - 2 * rim * s, ph - 2 * rim * s);
    blockArrow(c, L, s, ink);
    c.fillStyle = ink;
    letters(c, L, s, (L.tx === undefined ? L.w - 0.2 : L.w - L.ar - 0.3) * s, (line, x, y) =>
      c.fillText(line, x, y),
    );
    weather(c, pw, ph, seed);
    if (!stencil) return;
    // Two bolts, and rust running down from one.
    const side = seed % 2 ? 1 : -1,
      by = (rim + 0.07) * s;
    c.fillStyle = 'rgba(138,74,44,0.5)';
    c.fillRect(
      (L.w / 2 + side * (L.w / 2 - rim - 0.07) - 0.012) * s,
      by,
      0.024 * s,
      (0.16 + 0.05 * (seed % 3)) * s,
    );
    c.fillStyle = css(mixc(ground, INK, 0.72));
    for (const sx of [-1, 1]) {
      c.beginPath();
      c.arc((L.w / 2 + sx * (L.w / 2 - rim - 0.07)) * s, by, 0.022 * s, 0, 7);
      c.fill();
    }
  };
}
/** A finger board's face: `ground` all over, its routed edge line and its lettering in `fg`. */
function fingerPaint(L: Layout, ground: number, fg: number): SignPaint {
  return (c, pw, ph) => {
    const s = pw / L.w,
      e = Math.max(2, 0.02 * s);
    c.fillStyle = css(ground);
    c.fillRect(-1, -1, pw + 2, ph + 2);
    c.strokeStyle = c.fillStyle = css(fg);
    c.lineWidth = e;
    c.lineJoin = 'round';
    c.strokeRect(e * 1.6, e * 1.6, pw - e * 3.2, ph - e * 3.2);
    letters(c, L, s, pw - 0.16 * s, (line, x, y) => c.fillText(line, x, y));
    weather(c, pw, ph, ground);
  };
}
/** `kit.art`, painted `res` times as fine as the sign atlas's own grain (small lettering read close up). */
function fineArt(
  kit: WayKit,
  res: number,
  key: string,
  m: pc.Mat4,
  w: number,
  h: number,
  paint: SignPaint,
  k: number,
): void {
  kit.art(key, m.mul(trs(0, 0, 0, 0, 0, 0, 1 / res)), w * res, h * res, paint, k);
}

/** A way sign (`Deco` 'waysign') in its look, with its arrow turned to the reader's side of the face. */
export function drawWaySign(d: Deco, kit: WayKit): void {
  const { b, f } = kit,
    rot = d.rot ?? 0,
    to = d.to ?? 0,
    text = d.text ?? '',
    pick = placeSeed(d);
  if (d.look === 'board') {
    // An A-frame: two leaves hinged at the top, each with the arrow as its own side reads it.
    const accent = d.color ?? [0xb23a28, 0x10575b][pick % 2],
      W = 0.72,
      H = 1.12,
      lean = Math.atan2(0.2, H);
    for (const side of [0, 1]) {
      const leaf = (m: pc.Mat4) =>
        f(trs(0, 0, 0, 0, side * Math.PI, 0).mul(trs(0, H / 2 - 0.012, 0.105, -lean, 0, 0).mul(m)));
      const L = boardLayout(text, wayDir(to, rot + side * Math.PI), W - 0.1, H - 0.2);
      b.add(cube, DARK, leaf(trs(0, 0, 0, 0, 0, 0, W, H, 0.04)), 'box', 0.02);
      for (const sx of [-1, 1]) {
        b.add(cube, 0x575753, leaf(trs(sx * (W / 2 - 0.014), 0, 0.024, 0, 0, 0, 0.024, H, 0.017)));
        b.add(
          cube,
          0x25241e,
          leaf(trs(sx * (W / 2 - 0.052), 0.015 - H / 2, 0.001, 0, 0, 0, 0.1, 0.051, 0.079)),
        );
      }
      fineArt(
        kit,
        2.5,
        ['board', L.dir, text, accent, pick % 3].join('|'),
        leaf(trs(0, 0.03, 0.03)),
        L.w,
        L.h,
        boardPaint(L, accent, pick % 3),
        1 - 0.3 * kit.night,
      );
    }
    // The hinge cap, and the stays that hold the leaves apart.
    b.add(cube, DARK, f(trs(0, H - 0.01, 0, 0, 0, 0, W + 0.04, 0.05, 0.1)), 'box', 0.02);
    for (const sx of [-1, 1])
      b.add(cube, DARK, f(trs(sx * (W / 2 - 0.02), 0.34, 0, 0, 0, 0, 0.03, 0.03, 0.3)), 'none');
    return;
  }
  if (d.look === 'road') {
    // A road sign: a plate on two posts, its lower edge over the car roofs, lettered on both sides. A pale plate is the
    // roadworks crew's (ink on yellow, on sandbagged feet); a dark one the highways authority's (white on green).
    const ground = d.color ?? HIGHWAY,
      pale = luma(ground) > 0.6,
      fg = pale ? 0x20272b : CREAM,
      W = 1.8,
      H = 0.9,
      Y = 2.0;
    b.add(cube, ground, f(trs(0, Y + H / 2, 0, 0, 0, 0, W, H, 0.08)), 'box', 0.03);
    for (const sx of [-1, 1]) {
      b.add(cube, STEEL, f(trs(sx * 0.6, (Y + 0.2) / 2, 0, 0, 0, 0, 0.06, Y + 0.2, 0.06)), 'none');
      if (!pale) continue;
      b.add(cube, STEEL, f(trs(sx * 0.6, 0.03, 0, 0, 0, 0, 0.07, 0.06, 0.9)), 'none');
      b.add(
        ball,
        0xc9b089,
        f(trs(sx * 0.6, 0.1, sx * 0.3, 0, 0, 0, 0.2, 0.09, 0.15)),
        'smooth',
        0.014,
      );
    }
    for (const side of [0, 1]) {
      const L = plateLayout(text, wayDir(to, rot + side * Math.PI), W - 0.04, H - 0.04, 0.1, true);
      kit.art(
        ['road', L.dir, text, ground].join('|'),
        f(trs(0, 0, 0, 0, side * Math.PI, 0).mul(trs(0, Y + H / 2, 0.046))),
        L.w,
        L.h,
        platePaint(L, ground, fg, 0.045, false, 0),
        1 - 0.2 * kit.night,
      );
    }
    return;
  }
  if (d.look === 'hang') {
    // A blade hung from the ceiling on two rods, over heads, lettered on both sides; a lit strip along its top.
    const ground = d.color ?? MINT,
      fg = luma(ground) > 0.6 ? DARK : 0xffffff,
      W = 1.8,
      H = 0.55,
      Y = 2.3;
    b.add(cube, ground, f(trs(0, Y + H / 2, 0, 0, 0, 0, W, H, 0.08)), 'box', 0.025);
    for (const sx of [-1, 1])
      b.add(
        cube,
        STEEL,
        f(trs(sx * 0.7, (Y + H + CEIL_H) / 2, 0, 0, 0, 0, 0.03, CEIL_H - Y - H, 0.03)),
        'none',
      );
    kit.glow(
      cube,
      mixc(ground, 0xffffff, 0.7),
      trs(0, Y + H + 0.018, 0, 0, 0, 0, W - 0.1, 0.03, 0.05),
    );
    for (const side of [0, 1]) {
      const L = plateLayout(
        text,
        wayDir(to, rot + side * Math.PI),
        W - 0.04,
        H - 0.04,
        0.08,
        false,
      );
      kit.art(
        ['hang', L.dir, text, ground].join('|'),
        f(trs(0, 0, 0, 0, side * Math.PI, 0).mul(trs(0, Y + H / 2, 0.046))),
        L.w,
        L.h,
        platePaint(L, ground, fg, 0.035, false, 0),
        1 - 0.12 * kit.night,
      );
    }
    return;
  }
  if (d.look === 'post') {
    // A ranger's fingerpost: a timber post with one pointed finger board, which is the arrow itself: it points along
    // `to`, whichever way the sign was asked to face. The destination is routed into both sides of the finger.
    const ground = d.color ?? RANGER,
      fg = luma(ground) > 0.6 ? DARK : CREAM,
      PH = 2.2,
      FL = 1.5, // the finger: its square part's length, then its height and where its middle hangs
      FH = 0.5,
      FY = 1.72,
      fin = (m: pc.Mat4) => f(trs(0, 0, 0, 0, to - rot, 0).mul(m)); // +z: the way it points
    b.add(cube, TIMBER, fin(trs(0, PH / 2, 0, 0, 0, 0, 0.14, PH, 0.14)), 'box', 0.02);
    b.add(
      pyramid,
      mixc(TIMBER, INK, 0.25),
      fin(trs(0, PH + 0.06, 0, 0, Math.PI / 4, 0, 0.1, 0.12, 0.1)),
      'none',
    );
    b.add(cube, ground, fin(trs(0, FY, 0.07 + FL / 2, 0, 0, 0, 0.06, FH, FL)), 'box', 0.02);
    // (Its point: a square on its corner at the board's end.)
    b.add(
      cube,
      ground,
      fin(trs(0, FY, 0.07 + FL, Math.PI / 4, 0, 0, 0.06, FH / Math.SQRT2, FH / Math.SQRT2)),
      'box',
      0.02,
    );
    // The ranger service's pinecone badge, under the finger.
    b.add(
      ball,
      0x6b4a2f,
      fin(trs(0, FY - FH / 2 - 0.16, 0.08, 0, 0, 0, 0.05, 0.08, 0.035)),
      'none',
    );
    const L = fingerLayout(text, FL - 0.04, FH - 0.04);
    for (const sx of [-1, 1])
      fineArt(
        kit,
        2,
        ['post', text, ground, fg].join('|'),
        fin(trs(sx * 0.034, FY, 0.07 + FL / 2 + 0.01, 0, (sx * Math.PI) / 2, 0)),
        L.w,
        L.h,
        fingerPaint(L, ground, fg),
        1 - 0.15 * kit.night,
      );
    return;
  }
  const dir = wayDir(to, rot);
  if (d.look === 'plate') {
    // A stencilled steel plate standing off the wall (a fence, a container) on two bolts: `color` its ground.
    const ground = d.color ?? RAIL,
      k = luma(ground),
      fg = k > 0.45 ? DARK : CREAM,
      L = wallLayout(text, dir, 0.1),
      cy = L.h / 2 - L.ar / 2 - 0.1;
    b.add(cube, ground, f(trs(0, cy, 0, 0, 0, 0, L.w + 0.03, L.h + 0.03, 0.03)), 'box', 0.018);
    for (const sx of [-1, 1])
      b.add(
        cube,
        0x54506e,
        f(trs(sx * (L.w / 2 - 0.13), cy + L.h / 2 - 0.13, -0.026, 0, 0, 0, 0.06, 0.06, 0.024)),
        'none',
      );
    fineArt(
      kit,
      2,
      ['plate', dir, text, ground, pick % 6].join('|'),
      f(trs(0, cy, 0.022)),
      L.w,
      L.h,
      platePaint(L, ground, fg, 0.035, true, pick % 6),
      1 - 0.15 * kit.night,
    );
    return;
  }
  if (d.look === 'neon') {
    const c1 = d.color ?? [PINK, TEAL][pick % 2],
      c2 = c1 === TEAL ? PINK : TEAL,
      back = 0x1b1630,
      L = wallLayout(text, dir, 0.11),
      cy = L.h / 2 - L.ar / 2 - 0.11;
    b.add(cube, back, f(trs(0, cy, -0.004, 0, 0, 0, L.w + 0.07, L.h + 0.07, 0.068)), 'box', 0.022);
    // Brackets holding the backing off the wall.
    for (const sx of [-1, 1])
      b.add(
        cube,
        0x4a4466,
        f(trs(sx * (L.w / 2 - 0.12), cy + L.h / 2 + 0.05, -0.012, 0, 0, 0, 0.07, 0.1, 0.05)),
        'none',
      );
    kit.art(
      ['neon', dir, text, c1].join('|'),
      f(trs(0, cy, 0.04)),
      L.w,
      L.h,
      neonPaint(L, c1, c2, back),
      1,
    );
    // The arrow's tubes stand off the backing: bars along the same lines the picture glows on.
    const k = L.ar * 0.86,
      a = (-dir * Math.PI) / 2,
      ca = Math.cos(a),
      sa = Math.sin(a),
      tube = mixc(c1, 0xffffff, 0.6);
    const bar = (x0: number, y0: number, x1: number, y1: number): void => {
      const ax = (x0 * ca - y0 * sa) * k,
        ay = (x0 * sa + y0 * ca) * k,
        bx = (x1 * ca - y1 * sa) * k,
        by = (x1 * sa + y1 * ca) * k;
      kit.glow(
        cube,
        tube,
        trs(
          (ax + bx) / 2,
          (ay + by) / 2,
          0.075,
          0,
          0,
          Math.atan2(by - ay, bx - ax),
          Math.hypot(bx - ax, by - ay) + 0.04,
          0.045,
          0.04,
        ),
      );
    };
    bar(SHAFT[0], SHAFT[1], SHAFT[2], SHAFT[3]);
    bar(HEAD[0], HEAD[1], HEAD[2], HEAD[3]);
    bar(HEAD[2], HEAD[3], HEAD[4], HEAD[5]);
    kit.halo(0, 0, 0.45, 1.5, c1, 0.5);
    if (L.lines.length) kit.halo(0, cy + L.h / 2 - 0.3, 0.45, Math.max(1.4, L.w * 0.75), c2, 0.42);
    return;
  }
  // Spray: nothing but paint, a finger off the wall.
  const color = d.color ?? [PINK, TEAL, GUARD][pick % 3],
    L = wallLayout(text, dir, 0.09),
    v = Math.floor(pick / 3) % 3;
  kit.art(
    ['spray', dir, text, color, v].join('|'),
    f(trs(0, L.h / 2 - L.ar / 2 - 0.09, -0.022)),
    L.w,
    L.h,
    sprayPaint(L, color, v * 7919 + dir + 1),
    1 - 0.22 * kit.night,
  );
}

const SLIPPERS = [0xb86167, 0xc3ab85, 0x6a98ac],
  GOWNS = [0x6b7d92, 0xa9686d, 0x819788];
/**
 * The sleepwalkers' trail (`Deco` 'trail'): two or three slippers dropped mid-stride over about 1.5 x 1.5 m, toes the
 * way they walked (`rot`), with a pillow or a dressing gown now and then. The mix comes from the place.
 */
export function drawTrail(b: Batch, d: Deco, level: Level, lv: number): void {
  let cx = d.x,
    cz = d.z;
  const tx = Math.floor(cx / TILE),
    tz = Math.floor(cz / TILE);
  // An old clue is centred inside a crash barrier. Lay the same set down
  // on the closest clear tile. Never edit the authored data or seed.
  if (level.solidAt(tx, tz, 0, lv)) {
    let nearest = Infinity;
    for (let z = tz - 1; z <= tz + 1; z++)
      for (let x = tx - 1; x <= tx + 1; x++) {
        if (level.solidAt(x, z, 0, lv)) continue;
        const px = (x + 0.5) * TILE,
          pz = (z + 0.5) * TILE;
        const gap = Math.hypot(px - d.x, pz - d.z);
        if (gap < nearest) {
          cx = px;
          cz = pz;
          nearest = gap;
        }
      }
  }
  const r = rng(placeSeed(d, 7)),
    at = (m: pc.Mat4) => trs(cx, d.y, cz, 0, d.rot ?? 0, 0).mul(m);
  const n = r() < 0.45 ? 3 : 2,
    c0 = Math.floor(r() * 3),
    pillow = r() < 0.38,
    gown = r() < 0.3,
    lone = r() < 0.5;
  for (let i = 0; i < n; i++) {
    // Left, right, left along the way; the third is somebody else's (another colour), further on.
    const c = SLIPPERS[(c0 + (i === 2 || (n === 2 && lone && i === 1) ? 1 : 0)) % 3],
      x = (i % 2 ? 0.17 : -0.17) + (r() - 0.5) * 0.22,
      z = -0.45 + (i * 0.9) / (n - 1) + (r() - 0.5) * 0.2,
      s = at(trs(x, 0, z, 0, (r() - 0.5) * 1.1, 0));
    b.raw(make(mule(c, i % 2 ? 1 : -1, (c0 + i) % 2 === 0), undefined, s));
  }
  if (pillow) {
    const p = at(trs(0.42 + r() * 0.12, 0, (r() - 0.5) * 0.7, 0, r() * 3, 0));
    b.raw(make(discardedPillow(placeSeed(d, 2)), undefined, p));
  }
  if (gown) {
    const c = GOWNS[Math.floor(r() * 3)],
      g = at(trs(-0.45 - r() * 0.1, 0, (r() - 0.5) * 0.5, 0, (r() - 0.5) * 1.4, 0));
    b.raw(make(robe(c, 0.7 + r() * 0.5, 0.7 + r() * 0.5, 0.5 + r() * 0.6), undefined, g));
  }
}
