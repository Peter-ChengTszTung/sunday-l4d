// Screen-space contaminants are made from warped liquid beads. Stamp on
// contact only. Subsequent frames only change opacity and the bearing.
// These layers cover the foreground on devices without post-processing too.
import { WIDTH, HEIGHT, residue } from './meniscus';
import { PSTATE } from '../../../shared/constants';
import { comfort } from '../gfxsettings';
import { seedStream } from './grain';

const { sin, cos, max, min, abs, PI, sqrt, exp } = Math;
const sat = (x: number) => min(1, max(x, 0));
const fade = (x: number) => {
  const k = sat(x);
  return k * k * (3 - 2 * k);
};
const tau = PI * 2;
// The world lens reads shock, blood loss, gas and residue in this order.
// World depth is invalid during a capture. Daze softens only the periphery.
export const impairment = new Float32Array(2);
export const condition = new Float32Array(4);
export const runoff = new Float32Array([1, 1]);

type Layer = 'blood' | 'acid' | 'gas';
function surface(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  c.setAttribute('aria-hidden', 'true');
  // Composite the many small, rotated stamps on the CPU. Chrome's
  // accelerated path can serialize the WebGL compositor on the first
  // contact, especially while a second view is being recorded. Only the
  // finished, changed film needs to cross to the display.
  return c.getContext('2d', { willReadFrequently: true })!;
}
const cache = new Map<Layer, HTMLCanvasElement[]>();
// A soft circle would look printed on the screen. Layer two wavelengths
// of ripples, a broken meniscus and an off-axis glint at the upper edge.
function drop(kind: Layer, index: number) {
  let list = cache.get(kind);
  if (!list) cache.set(kind, (list = []));
  if (list[index]) return list[index];
  const n = kind === 'gas' ? 72 : 86;
  const ctx = surface(n, n);
  const image = ctx.createImageData(n, n);
  const r = seedStream(2361 + index);
  const a = index * 2.32;
  for (let i = 0, j = 0; i < n * n; i++, j += 4) {
    const x = ((i % n) * 2) / n - 1,
      y = (Math.floor(i / n) * 2) / n - 1;
    const f = sin(8.72 * x + 3.3 * y + a) * sin(5.9 * y - 4.15 * x + 0.7 * a);
    const g = cos(21.4 * y - 9.5 * x + a) * sin(19.15 * x + 4.306 * y + a);
    const h = sin(48.52 * y + 19.1 * x - f) * sin(23.96 * x - 28.74 * y);
    const length = sqrt(x * x + y * y);
    const d = length + 0.107 * f + 0.031 * g + 0.014 * h + 0.014 * (r() - 0.5);
    const edge = exp(-((d - 0.632) ** 2) * 194);
    const beads = sat(0.195 - y + x * 0.52 + f * 0.3 + g * 0.446);
    const glint =
      edge * (0.21 + beads * beads) * 0.693 + exp(-((d - 0.52) ** 2) * 65) * 0.186 * max(y, 0);
    const wet = sat(0.57 + f * 0.21 + g * 0.139 + h * 0.127 + 0.094 * (r() - 0.5) - y * 0.16);
    let red, green, blue, opacity;
    if (kind === 'gas') {
      const v = sat(0.5 + 0.208 * f + 0.073 * g - 0.134 * h - 0.256 * y);
      red = 118 + v * 108;
      green = 120 + v * 89;
      blue = 58 + v * 47;
      opacity = fade((1 - length) * 1.16) * (0.592 + v * 0.414);
    } else {
      red = 66 + 85 * wet - 32 * edge + glint * 35;
      green = 5 + wet * 5 + glint * 37;
      blue = 4 + wet * 5 + glint * 28;
      opacity = fade((0.812 - d) * 5.77) * (0.53 + 0.54 * edge + 0.2 * f);
    }
    image.data[j] = red;
    image.data[j + 1] = green;
    image.data[j + 2] = blue;
    image.data[j + 3] = opacity * 255;
  }
  ctx.putImageData(image, 0, 0);
  return (list[index] = ctx.canvas);
}

class Film {
  private image?: CanvasRenderingContext2D;
  private seed = 427;
  private value = 0;
  constructor(
    readonly el: HTMLElement,
    private kind: Layer,
  ) {}
  show(v: number) {
    const opacity = Math.round(sat(v) * 100);
    if (this.value === opacity) return;
    this.value = opacity;
    this.el.style.opacity = String(opacity * 0.01);
  }
  spill(angle: number, k: number) {
    if (this.kind === 'acid') {
      if (!this.image) {
        const c = (this.image = surface(WIDTH, HEIGHT));
        const pixels = c.createImageData(WIDTH, HEIGHT);
        pixels.data.set(residue().rgba);
        c.putImageData(pixels, 0, 0);
        this.el.append(c.canvas);
      }
      return;
    }
    const ctx = (this.image ??= surface(960, 540));
    if (!ctx.canvas.parentNode) this.el.append(ctx.canvas);
    const rng = seedStream(this.seed++);
    const kind = this.kind;
    const spritz = (x: number, y: number, rad: number, alpha: number, skew = 1, rot = 0) => {
      const tile = drop(kind, Math.floor(rng() * 4));
      ctx.setTransform(cos(rot), sin(rot), -sin(rot), cos(rot), x, y);
      ctx.globalAlpha = sat(alpha);
      ctx.drawImage(tile, -rad, -rad * skew, 2 * rad, 2 * rad * skew);
    };
    ctx.resetTransform();
    if (this.value > 23 && kind === 'blood') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.globalAlpha = 0.39;
      ctx.fillRect(0, 0, 960, 540);
      ctx.globalCompositeOperation = 'source-over';
    } else ctx.clearRect(0, 0, 960, 540);
    if (kind === 'gas') {
      for (let i = 0; i < 34; i++)
        spritz(
          rng() * 1150 - 85,
          rng() * 780 - 150,
          180 + 230 * rng(),
          0.49 + rng() * 0.36,
          1,
          rng() * tau,
        );
      return;
    }
    for (let i = 0; i < 15; i++) {
      const a = i === 0 ? angle : i > 6 ? rng() * tau : angle + (rng() + rng() - 1) * 1.31;
      const weight = 0.58 + 0.44 * cos(a - angle);
      const sx = sin(a),
        sy = -cos(a);
      const rr = (0.937 + 0.168 * rng()) / max(abs(sx), abs(sy));
      const x = 480 + sx * 480 * rr,
        y = 270 + sy * 270 * rr;
      const rad = k * (29 + 52 * rng()) * weight;
      spritz(x, y, rad, weight * 0.859, 1.55, a);
      for (let j = 0; j < 38; j++) {
        const u = (rng() + rng() - 1) * 78;
        const length = (rng() - 0.2) * (48 + 166 * rng());
        const px = x + sy * u - sx * length,
          py = y - sx * u - sy * length;
        const size = 1.14 + rng() ** 4 * 9.27 * k;
        if (px < -26 || px > 986 || py < -26 || py > 566) continue;
        spritz(px, py, size, 0.446 + 0.535 * weight, 1.14 + 1.28 * rng(), a + (rng() - 0.5) * 0.44);
      }
      if (rad > 31) {
        const tail = rad * (0.53 + rng() * 1.37);
        const w = 2 + rad * 0.047;
        for (let j = 0; j <= 16; j++) {
          const t = j / 16;
          spritz(x + 2.49 * sin(t * 4), y + t * tail, w * (0.57 + 1.2 * t ** 13), 0.369, 1.4);
        }
      }
    }
  }
}

type Ids = { vignette: HTMLElement; goo: HTMLElement; gas: HTMLElement; dmgdir: HTMLElement };
export class Distress {
  private wound: Film;
  private haze: Film;
  private residue: Film;
  private age = 0;
  private bearing = 0;
  private pool = 0;
  private amount = 0;
  private strength = 0;
  private sting = 0;
  private gasp = 0;
  private toxin = 0;
  private weak = 0;
  private clock = 0;
  private downed = false;
  private flip = -1;
  constructor(private readonly el: Ids) {
    this.wound = new Film(el.vignette, 'blood');
    // Avoid paying the first-hit generation cost on the render thread
    // while attackers are present. Lazily generated if no idle time.
    if (typeof requestIdleCallback === 'function')
      requestIdleCallback(() => {
        for (const kind of ['blood', 'gas'] as const) for (let i = 0; i < 4; i++) drop(kind, i);
        requestIdleCallback(() => residue());
      });
    this.haze = new Film(el.gas, 'gas');
    this.residue = new Film(el.goo, 'acid');
    for (const layer of [el.dmgdir, el.goo, el.gas, el.vignette])
      layer.setAttribute('aria-hidden', 'true');
  }
  clear() {
    this.sting = this.gasp = this.toxin = this.weak = this.pool = this.amount = this.age = 0;
    this.downed = false;
    this.wound.show(0);
    this.residue.show(0);
    this.haze.show(0);
    this.el.dmgdir.style.opacity = '0';
    condition.fill(0);
  }
  health(hp: number, state: number) {
    this.downed = state === PSTATE.DOWN;
    this.weak = this.downed ? 1 : state === PSTATE.ALIVE ? fade(1 - hp / 42) : 0;
  }
  hurt(a: number, damage: number, yaw: number) {
    this.bearing = a - yaw;
    this.age = 0.97;
    this.strength = sat(0.486 + damage * 0.026 + this.sting * 0.214);
    this.sting = 1;
    this.pool = min(1, this.pool + 0.396 + this.strength * 0.62);
    this.wound.spill(a, 0.83 + 0.45 * this.strength);
  }
  gas(k: number) {
    if (k <= 0) return;
    if (!this.gasp) this.haze.spill(0, k);
    this.amount = max(this.amount, k);
    this.gasp = 0.35 + this.amount * 0.9 + 1.4;
  }
  goo() {
    if (!this.toxin) this.flip *= -1;
    this.toxin = 4;
    this.residue.spill(0, 1);
  }
  update(dt: number, yaw: number) {
    this.clock += dt * (8.5 + this.weak * 3.89);
    if (this.age > 0) {
      this.age = max(0, this.age - dt);
      const d = this.el.dmgdir.style;
      d.opacity = String(fade(this.age / 0.44));
      d.transform = `rotate(${yaw + this.bearing}rad)`;
    }
    this.gasp = max(0, this.gasp - dt);
    this.toxin = max(0, this.toxin - dt);
    this.sting = max(0, this.sting - 1.93 * dt);
    this.pool = max(0, this.pool - 0.674 * dt);
    if (!this.gasp) this.amount = 0;
    // Keep the chemical obscuration windows and the four second mark.
    const gas = fade(this.gasp / 1.4) * this.amount,
      acid = fade(this.toxin / 1.2);
    this.haze.show(gas);
    this.residue.show(acid);
    if (acid) {
      const scale = 1 + 0.079 * comfort.motion * (1 - this.toxin / 4) ** 1.64;
      this.el.goo.style.transform = `scale(${this.flip},${scale})`;
      runoff[0] = this.flip;
      runoff[1] = 1 / scale;
    }
    const blink = this.strength * fade(this.sting);
    const beat =
      comfort.dim || !comfort.motion ? 0.052 : 0.139 * (0.5 + 0.5 * sin(this.clock)) ** 3;
    const risk = this.downed ? 0.44 : this.weak * 0.369;
    this.wound.show(
      min(0.98, max((0.315 + beat) * fade(this.pool) + blink * 0.741, risk * (1 + beat))) *
        (comfort.dim ? 0.733 : 1),
    );
    condition[0] = blink * (comfort.dim ? 0.24 : comfort.motion);
    condition[1] = this.weak;
    condition[2] = gas;
    condition[3] = acid;
  }
}
