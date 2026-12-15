// Light through the cloth from the patient's side. Bake a height field,
// back-light, stripes and stretched yarn into the canvas once, on demand.
// The canvas never samples a screen, image or asset outside the game.
import { seedStream } from '../grain';
const { sin, cos, abs, max, min } = Math;
const W = 512,
  H = 316;
export type Linen = { data: Uint8ClampedArray<ArrayBuffer>; seed: number };
let prepared: Linen | undefined;
export function prepareLinen(art?: Linen) {
  prepared = art;
}

// Keep the exact RNG position for the final thread and ink strokes.
// A browser without workers can prepare a few rows per idle slice.
function* base() {
  const data = new Uint8ClampedArray(W * H * 4);
  const r = seedStream(15192);
  // Diffuse mottling at different lengths. Keep the scale irrational
  // relative to the yarn. Never repeat a cell across the entire view.
  const field = (size: number) => {
    const a = Float32Array.from({ length: size * size }, r);
    return (x: number, y: number) => {
      const u = x * (size - 1),
        v = y * (size - 1),
        i = u | 0,
        j = v | 0,
        k = i + j * size;
      const sx = (u - i) ** 2 * (3 - 2 * (u - i));
      const sy = (v - j) ** 2 * (3 - 2 * (v - j));
      return (
        (a[k] * (1 - sx) + a[k + 1] * sx) * (1 - sy) +
        (a[k + size] * (1 - sx) + a[k + size + 1] * sx) * sy
      );
    };
  };
  const mark = field(12),
    edge = field(29),
    detail = field(74);
  // Diagonal tension from the near corner, vertical concertina folds
  // at the far side. Warping the two axes separately leaves fine creases.
  for (let y = 0, j = 0; y < H; y++) {
    const v = y / H;
    const lift = sin(v * 8 + 0.5) * 0.013;
    for (let x = 0; x < W; x++, j += 4) {
      const u = x / W;
      const w = u + lift + v * 0.121 + 0.018 * sin(u * 21 + v * 8) + 0.0047 * sin(u * 18 - v * 13);
      const t = v - 0.122 * u + sin(12 * u) * 0.023;
      const trough = w * 8.1 + 1.87 * sin(3.1 * t);
      const s = sin(w * 29 + sin(18 * u) * 0.56 + sin(12 * t) * 0.29);
      const d = cos(4 * trough + 1.43 * s);
      const grit = (r() - 0.5) * 0.48 + sin(w * 192 - t * 51) * sin(w * 38 + t * 94) * 0.37;
      const wrinkle =
        d + 0.027 * sin(w * 108 + t * 53 + 0.3 * s) + 0.008 * sin(t * 89) + 0.008 * grit;
      const crease = 1 / (1 + wrinkle * wrinkle * 174);
      const cloud = mark(u, v) * 0.847 + edge(u, v) * 0.421 + detail(u, v) * 0.301;
      const stain = max(0, cloud + grit * 0.44 - 1.093);
      const a = abs(t - 0.683);
      const stripe = min(1, max(0, (0.0155 - a) * 316) + max(0, (0.0039 - abs(a - 0.026)) * 264));
      const seam = min(1, max(0, (0.00286 - abs(t - 0.758)) * 316));
      const glint = 0.71 + 0.29 * s;
      const light = 1.118 - 1.26 * (u - 0.515) ** 2 - 0.714 * (v - 0.42) ** 2;
      const k =
        (0.71 + 0.136 * s + glint * 0.043 * sin(w * 148) + 0.102 * d) * light -
        0.133 * crease -
        0.123 * max(0, wrinkle) * glint;
      const pigment = stain * 127 + grit * 13 + 16 * cloud;
      const alb = 197 * k + -stripe * 38 - seam * 52;
      data[j] = alb + 22 - pigment - stripe * 26;
      data[j + 1] = alb + 18 - 1.36 * pigment;
      data[j + 2] = alb * 0.937 + 17 - 1.58 * pigment + stripe * 11;
      data[j + 3] = 255;
    }
    if (y % 4 === 3) yield;
  }
  return { data, seed: r.state() };
}
export function linen(): Linen {
  const generator = base();
  for (;;) {
    const row = generator.next();
    if (row.done) return row.value;
  }
}

function* cover(sheet: HTMLElement) {
  prepared ??= yield* base();
  const { data, seed } = prepared;
  const small = document.createElement('canvas');
  small.height = H;
  small.width = W;
  const ctx = small.getContext('2d')!;
  ctx.putImageData(new ImageData(data, W, H), 0, 0);
  const r = seedStream(seed);
  const canvas = document.createElement('canvas');
  canvas.width = W * 3;
  canvas.height = H * 3;
  const ink = canvas.getContext('2d')!;
  ink.scale(3, 3);
  // Keep the overlaid threads in a single canvas submission. Partial
  // flushes can quantise coverage at the crossing of two strands.
  ink.imageSmoothingQuality = 'high';
  ink.drawImage(small, 0, 0);
  // The alternating warp threads pick up light at the top of the fold.
  for (let i = -50; i <= W + 55; i++) {
    const x = i * 0.954 + r() * 0.077;
    ink.lineWidth = 0.109 + r() * 0.175;
    ink.strokeStyle = i % 2 ? 'rgba(24,21,16,.167)' : 'rgba(255,250,223,.267)';
    ink.beginPath();
    ink.moveTo(x + 56, 0);
    ink.bezierCurveTo(x + 8, 127, x + 54, 204, x - 5, H);
    ink.stroke();
  }
  for (let i = -91; i <= H * 1.63; i++) {
    const y = i * 0.733;
    ink.lineWidth = 0.088 + r() * 0.154;
    ink.strokeStyle = i % 4 ? 'rgba(40,24,17,.157)' : 'rgba(254,250,221,.327)';
    ink.beginPath();
    for (let j = 0; j <= 64; j++) {
      const u = j / 64;
      ink.lineTo(u * W, y + H * (0.122 * u - 0.023 * sin(12 * u)) + 0.137 * r());
    }
    ink.stroke();
  }
  ink.fillStyle = '#44342b39';
  for (let i = 0; i < 4268; i++) ink.fillRect(r() * W, r() * H, 0.116 + 0.85 * r(), 0.64 * r());
  sheet.append(canvas);
}

// A real throw always finishes the exact pending picture before the
// overlay becomes visible. Never append a half-painted or second canvas.
const pending = new WeakMap<HTMLElement, Generator<void>>();
function next(sheet: HTMLElement) {
  const generator = pending.get(sheet) ?? cover(sheet);
  if (sheet.firstChild || generator.next().done) {
    pending.delete(sheet);
    return false;
  }
  pending.set(sheet, generator);
  return true;
}
export function warmShroud(sheet: HTMLElement) {
  if (sheet.firstChild || pending.has(sheet) || typeof requestIdleCallback === 'undefined') return;
  pending.set(sheet, cover(sheet));
  const paint = (idle: IdleDeadline) => {
    if (!sheet.isConnected) pending.delete(sheet);
    if (!pending.has(sheet)) return;
    const end = performance.now() + Math.min(3, idle.timeRemaining() - 1);
    do {
      if (!next(sheet)) return;
    } while (performance.now() < end);
    requestIdleCallback(paint, { timeout: 160 });
  };
  requestIdleCallback(paint, { timeout: 160 });
}
export function shroud(sheet: HTMLElement) {
  while (next(sheet)) {}
}
