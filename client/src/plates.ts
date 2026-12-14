// Opaque lettered plates and sprayed paint share a texture. Sprays
// blend in their own pass and must never write depth through the wall.
import { Vec3, type Mat4 } from 'playcanvas';
import type { Geo } from './geo';
import { t } from './i18n';

/** Lettered plates (billboards, logos, banners, lit box signs) share one atlas: pixels per metre, and the atlas width. */
const SIGN_PX = 128,
  SIGN_W = 1024;
const hex = (c: number): string => '#' + c.toString(16).padStart(6, '0');
type SignPaint = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
interface SignSprite {
  text: string;
  fg: number;
  bg: number;
  lit: boolean;
  pw: number;
  ph: number;
  px: number;
  py: number;
  /** A picture of its own instead of a lettered plate (way signs, waysigns.ts): transparent where it paints nothing. */
  paint?: SignPaint;
  /** True for transparent-background painted decals (e.g. wall spray paint) so they render alpha-blended with zero black edge box. */
  alpha?: boolean;
}

interface Typeface {
  font: string;
  fraction: number;
  margin: number;
  inset: number;
}

function rows(list: SignSprite[]) {
  // Pack the plates in rows (tallest first) with generous 6 px padding so mipmaps never bleed opaque
  // neighbors into transparent-background spray sprites.
  const PAD = 3;
  list.sort((a, b) => b.ph - a.ph);
  let x = 0,
    y = 0,
    row = 0;
  for (const sp of list) {
    if (x + sp.pw + PAD * 2 > SIGN_W) {
      x = 0;
      y += row;
      row = 0;
    }
    sp.px = x + PAD;
    sp.py = y + PAD;
    x += sp.pw + PAD * 2;
    row = Math.max(row, sp.ph + PAD * 2);
  }
  return { width: SIGN_W, height: y + row };
}
export function plateSheet(
  night: number,
  style: Typeface,
  pack: (list: SignSprite[]) => { width: number; height: number } = rows,
) {
  const stamps = new Map<string, SignSprite>(),
    signQuads: { sp: SignSprite; p: number[]; k: number }[] = [];
  const point = new Vec3();
  const paintK = 1 - 0.42 * night;
  function append(
    m: Mat4,
    w: number,
    h: number,
    k: number,
    copy: string,
    fg: number,
    bg: number,
    lit: boolean,
    paint?: SignPaint,
  ) {
    const pw = Math.min(SIGN_W - 6, Math.round(w * SIGN_PX)),
      ph = Math.max(8, Math.round((pw * h) / w));
    const key = paint ? `art|${copy}|${pw}|${ph}` : [copy, pw, ph, fg, bg, lit].join('|');
    let sp = stamps.get(key);
    if (!sp)
      stamps.set(
        key,
        (sp = {
          text: paint ? '' : t(copy),
          pw,
          ph,
          px: 0,
          py: 0,
          lit,
          fg,
          bg,
          paint,
          alpha: !!paint && copy.startsWith('spray|'),
        }),
      );
    const p: number[] = [];
    for (const [x, y] of [
      [-w / 2, -h / 2],
      [w / 2, -h / 2],
      [w / 2, h / 2],
      [-w / 2, h / 2],
    ]) {
      m.transformPoint(point.set(x, y, 0), point);
      p.push(point.x, point.y, point.z);
    }
    signQuads.push({ sp, p, k });
  }
  function sign(text: string, m: Mat4, w: number, h: number, fg: number, bg: number, lit = false) {
    append(m, w, h, lit ? 1 : paintK, text, fg, bg, lit);
  }
  function signArt(key: string, m: Mat4, w: number, h: number, paint: SignPaint, k: number) {
    append(m, w, h, k, key, 0, 0, k >= 1, paint);
  }
  function finish() {
    if (!signQuads.length) return null;
    const list = [...stamps.values()];
    const { width: aw, height: ah } = pack(list);
    const gOpaque: Geo = { pos: [], nor: [], col: [], uv: [], idx: [] },
      gAlpha: Geo = { pos: [], nor: [], col: [], uv: [], idx: [] };
    for (const q of signQuads) {
      const target = q.sp.alpha ? gAlpha : gOpaque;
      const b = target.pos.length / 3,
        { sp } = q,
        u0 = sp.px / aw,
        u1 = (sp.px + sp.pw) / aw,
        v0 = sp.py / ah,
        v1 = (sp.py + sp.ph) / ah;
      for (const v of q.p) target.pos.push(v);
      for (let i = 0; i < 4; i++) target.col.push(q.k, q.k, q.k);
      target.uv.push(u0, v1, u1, v1, u1, v0, u0, v0);
      target.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }

    return {
      opaque: gOpaque,
      sprays: gAlpha,
      paint() {
        const cv = document.createElement('canvas');
        cv.width = aw;
        cv.height = ah;
        const c = cv.getContext('2d')!;
        for (const sp of list) {
          c.save();
          c.translate(sp.px, sp.py);
          if (sp.paint) {
            c.beginPath();
            c.rect(0, 0, sp.pw, sp.ph);
            c.clip();
            sp.paint(c, sp.pw, sp.ph);
            c.restore();
            continue;
          }
          // (A pixel of the plate's own colour all round, so the quad's edge never filters in a neighbour.)
          c.fillStyle = hex(sp.bg);
          c.fillRect(-1, -1, sp.pw + 2, sp.ph + 2);
          const e = Math.max(2, Math.round(sp.ph * 0.05));
          c.strokeStyle = sp.lit ? 'rgba(255,255,255,0.55)' : 'rgba(26,18,38,0.7)';
          c.lineWidth = e;
          c.strokeRect(e * 1.5, e * 1.5, sp.pw - e * 3, sp.ph - e * 3);
          let size = sp.ph * style.fraction;
          c.font = `900 ${size}px ${style.font}`;
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          const room = Math.min(
            sp.pw * style.margin,
            Math.max(sp.pw * 0.6, sp.pw - e * style.inset),
          );
          const measureW = () => {
            const m = c.measureText(sp.text);
            const bbox = (m.actualBoundingBoxLeft ?? 0) + (m.actualBoundingBoxRight ?? 0);
            return Math.max(m.width, bbox);
          };
          const tw = measureW();
          if (tw > room) {
            size *= (room / tw) * 0.94;
            c.font = `900 ${size}px ${style.font}`;
            const tw2 = measureW();
            if (tw2 > room) {
              size *= (room / tw2) * 0.88;
              c.font = `900 ${size}px ${style.font}`;
            }
          }
          c.fillStyle = hex(sp.fg);
          c.fillText(sp.text, sp.pw / 2, sp.ph / 2 + size * 0.04, room);
          c.restore();
        }
        return cv;
      },
    };
  }
  return { sign, signArt, paintK, finish };
}
