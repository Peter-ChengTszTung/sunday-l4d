// Paint left by other groups on the night of the outbreak. A chapter
// allocates only the messages it actually uses. The paths stay rough at
// contact range, then the same fog, light list and erosion as the road
// paint take over.
import { canvasTexture, makeDecal, rgb, type V3 } from '../gfx';
import { newGeo, quad, type Ctx } from '../worldkit';
import { t } from '../i18n';
import { sampler } from './profile';
import { glyphPaths } from './lettering';

const { abs, sin, cos, min, max, floor, PI } = Math;
const size = 256;
type Brush = CanvasRenderingContext2D;
type Art = { key: string; tone: string; words?: string[]; chalk?: boolean };
const shelter = { key: 'tallies', tone: '#e1d8b9', chalk: true };
const here = { key: 'palm', tone: '#8e3b2b' };
const street: Art[] = [
  { key: 'watched', tone: '#c2b298' },
  { key: 'hand', tone: '#a43b26' },
  { key: 'wake', tone: '#d9cfb2', words: ['WAKE', 'UP'] },
  { key: 'sleep', tone: '#be552f', words: ['NO', 'SLEEP'] },
  { key: 'days', tone: '#cec4a2' },
  { key: 'smear', tone: '#8c4330' },
  { key: 'sun', tone: '#d18a39' },
  { key: 'alone', tone: '#dddccc', words: ['ANYONE', 'HERE?'] },
];
function paint(g: Brush, a: Art) {
  let seed = 319;
  for (const c of a.key) seed = (Math.imul(seed, 131) ^ c.charCodeAt(0)) >>> 0;
  const r = sampler(seed),
    wobble = (d = 1) => (r() - 0.5) * 2 * d;
  g.lineCap = g.lineJoin = 'round';
  g.strokeStyle = g.fillStyle = a.tone;
  function dot(x: number, y: number, w: number, h = w, d = 0) {
    g.beginPath();
    g.ellipse(x, y, w, h, d, 0, 2 * PI);
    g.fill();
  }
  function drip(x: number, y: number, w: number) {
    const len = min(211 - y, 7 + pow3(r()) * 79),
      end = x + wobble(1.7);
    if (len < 3) return;
    g.beginPath();
    g.moveTo(x - w, y);
    g.quadraticCurveTo(end - 0.4, y + len * 0.25, end - w * 0.33, y + len);
    g.lineTo(end + w * 0.33, y + len);
    g.lineTo(x + w, y);
    g.fill();
    dot(end, y + len, w * 0.55, w * 0.83);
  }
  function pow3(v: number) {
    return v * v * v;
  }
  function drag(path: number[], weight = 7, runs = 0.06) {
    for (let i = 2; i < path.length; i += 2) {
      const x0 = path[i - 2],
        y0 = path[i - 1],
        x = path[i],
        y = path[i + 1],
        d = Math.hypot(x - x0, y - y0),
        n = max(2, Math.ceil(d / 5));
      let px = x0,
        py = y0;
      for (let j = 1; j <= n; j++) {
        let u = j / n,
          bend = j === n ? 0 : weight * 0.12,
          xx = x0 + (x - x0) * u + wobble(bend),
          yy = y0 + (y - y0) * u + wobble(bend),
          w = (1 + wobble(0.27)) * weight;
        g.lineWidth = w;
        g.beginPath();
        g.moveTo(px, py);
        g.lineTo(xx, yy);
        g.stroke();
        if (!a.chalk && r() < runs) drip(px, py, 0.9 + r() * 0.72);
        for (let j = 0; j < 6; j++) {
          g.globalAlpha = 0.14 + r() * 0.45;
          dot(px + wobble(w), py + wobble(w), 0.44 + r() * 0.81);
        }
        g.globalAlpha = 1;
        px = xx;
        py = yy;
      }
    }
  }
  function word(s: string, mid: number, thick: number) {
    const text = s,
      latin = /^[\x20-\x7e]+$/.test(text),
      h = min(68, 195 / (text.length * (latin ? 0.7 : 0.99))),
      step = latin ? 0.724 * h : h;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (c === ' ') continue;
      g.save();
      g.translate(127 + (i - (text.length - 1) * 0.5) * step, mid + wobble(0.056 * h));
      g.rotate(wobble(0.11));
      g.transform(1 + wobble(0.06), wobble(0.03), -0.082 + wobble(0.063), 1 + wobble(0.09), 0, 0);
      if (latin && glyphPaths[c]) {
        for (const p of glyphPaths[c].split(' ')) {
          const v = [];
          for (let k = 0; k < p.length; k += 2)
            v.push(
              (Number(p[k]) - 2) * 0.129 * h + wobble(1.21),
              (3 - Number(p[k + 1])) * h * 0.166 + wobble(1.27),
            );
          drag(v, max(2.8, h * thick), 0.028);
        }
      } else {
        g.font = `700 ${h}px sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(c, 0, 0, step * 1.05);
      }
      g.restore();
    }
  }
  function oval(x: number, y: number, w: number, h: number, weight: number) {
    const path = [];
    for (let i = 0; i <= 31; i++) {
      const angle = (i * PI) / 15.5;
      path.push(x + w * cos(angle) + wobble(0.84), y + h * sin(angle) + wobble(0.93));
    }
    drag(path, weight, 0.034);
  }
  if (a.words) {
    g.translate(5, -6);
    g.transform(0.97, -0.063, -0.028, 0.926, 0, 12);
    const lines = t(a.words.join('\n')).split('\n');
    if (lines.length === 2) {
      word(lines[0], 77, 0.123);
      word(lines[1], 158, 0.121);
      if (a.key === 'sleep' || a.key === 'wake') drag([32, 213, 89, 206, 160, 204, 223, 201], 4);
    } else {
      word(lines[0], 124, 0.121);
      drag([29, 169, 71, 166, 166, 162, 224, 163], 2.97);
    }
  } else if (a.key === 'tallies' || a.key === 'days') {
    const many = a.key === 'days';
    for (let i = 0; i < (many ? 5 : 3); i++) {
      let x = 36 + (i % 3) * 67 + wobble(4),
        y = (many ? 62 : 89) + floor(i / 3) * 76 + wobble(9);
      for (let j = 0; j < 4; j++) {
        if (i === (many ? 4 : 2) && j >= 2) break;
        let xx = x + j * 13;
        drag(
          [xx + wobble(3), y + wobble(5), xx + 2, y + 36, xx + 4 + wobble(4), y + 65 + wobble(5)],
          many ? 4.2 : 5,
          0.014,
        );
      }
      if (i < (many ? 4 : 2)) drag([x - 9, y + 53, x + 22, y + 32, x + 55, y + 15], 5.1);
    }
  } else if (a.key === 'watched') {
    drag(
      [
        23, 121, 61, 83, 98, 62, 136, 58, 163, 64, 195, 83, 230, 114, 190, 145, 147, 159, 109, 160,
        76, 151, 26, 120,
      ],
      7,
    );
    oval(128, 109, 46, 49, 7);
    dot(125, 109, 22, 26);
    drip(129, 108, 3);
    for (let k = -3; k <= 3; k++)
      drag([126 + k * 24, 59 + k * k * 3.86, 126 + k * 31, 31 + k * k * 4.88], 5);
    g.globalCompositeOperation = 'destination-out';
    dot(136, 95, 7, 6);
    g.globalCompositeOperation = 'source-over';
  } else if (a.key === 'sun') {
    oval(120, 123, 52, 48, 7);
    for (let i = 0; i < 14; i++) {
      let k = (i * PI) / 7,
        b = 65 + r() * 6,
        d = b + 22 + r() * 11;
      drag(
        [120 + b * cos(k), 123 + b * sin(k), 120 + d * cos(k + 0.035), 123 + d * sin(k + 0.035)],
        6,
      );
    }
    drag([111, 82, 102, 112, 109, 136, 125, 151, 145, 144], 5);
  } else {
    g.translate(125, 141);
    g.rotate(a.key === 'palm' ? -0.42 : 0.22);
    // Finger pads separated at the flexion creases. Thin trailing smears.
    if (a.key === 'smear') {
      for (let k = 0; k < 5; k++) {
        const x = k * 28 - 63,
          y = -91 + wobble(16);
        dot(x, y, 9, 13);
        for (let i = 0; i < 12; i++) {
          const xx = x + wobble(10);
          g.globalAlpha = 0.25 + r() * 0.49;
          g.lineWidth = 0.52 + 2 * r();
          g.beginPath();
          g.moveTo(xx, y);
          g.bezierCurveTo(xx + 18, y + 50, xx + 14, y + 89, xx + 51, 9 + r() * 73);
          g.stroke();
        }
      }
    } else {
      dot(-20, 11, 23, 38, -0.37);
      dot(19, 13, 21, 37, 0.238);
      dot(1, -11, 45, 17, -0.13);
      for (const [x, y, b, h] of [
        [-43, 2, -0.92, 47],
        [-35, -34, -0.22, 65],
        [-9, -38, -0.04, 76],
        [15, -37, 0.15, 71],
        [38, -31, 0.38, 55],
      ]) {
        g.save();
        g.translate(x, y);
        g.rotate(b);
        dot(0, 6, 11, 13);
        dot(0, -13, 9, 11);
        dot(0, -h * 0.55, 8.4, h * 0.16);
        dot(0, -h * 0.894, 9.1, h * 0.16);
        for (let k = 0; k < 6; k++) {
          g.globalAlpha = 0.16;
          g.fillRect(-10 + r() * 18, -h, 1.7, 34 + r() * 59);
        }
        g.globalAlpha = 1;
        g.restore();
      }
      if (!a.chalk) {
        for (let j = 0; j < 34; j++) {
          g.globalAlpha = 0.18 + r() * 0.65;
          const x = wobble(28);
          g.fillRect(x, 27 - r() * 18, 1 + r() * 3, 9 + r() * 49);
        }
        g.globalAlpha = 1;
      }
    }
  }
}

function sheet(work: Art[], cols: number, rows: number) {
  const cv = document.createElement('canvas');
  cv.width = cols * size;
  cv.height = rows * size;
  const g = cv.getContext('2d')!;
  const r = sampler(46304);
  work.forEach((a, i) => {
    g.save();
    g.translate((i % cols) * size, floor(i / cols) * size);
    g.save();
    g.beginPath();
    g.rect(6, 6, 244, 244);
    g.clip();
    paint(g, a);
    g.restore();
    g.globalCompositeOperation = 'destination-out';
    // Stipple the pigment and abrade it in long slivers where water runs.
    for (let k = 0; k < 2204; k++) {
      g.globalAlpha = 0.12 + r() * 0.79;
      g.fillRect(
        5 + r() * 243,
        5 + r() * 230,
        0.41 + r() * 1.53,
        k % 7 === 0 ? r() * 13 : 1.1 + r() * 2,
      );
    }
    const fade = g.createLinearGradient(0, 0, 0, 256);
    fade.addColorStop(0, '#000');
    fade.addColorStop(0.08, '#0000');
    fade.addColorStop(0.81, '#0000');
    fade.addColorStop(1, '#000');
    g.globalAlpha = 1;
    g.fillStyle = fade;
    g.fillRect(0, 0, size, size);
    g.restore();
  });
  return cv;
}
export function wallPaint(ctx: Ctx) {
  const geo = newGeo(),
    work: Art[] = [],
    cells = new Map<string, number>();
  function add(a: Art, at: number[], n: V3, w: number, h: number, tint: number, angle: number) {
    let i = cells.get(a.key);
    if (i === undefined) {
      i = work.length;
      cells.set(a.key, i);
      work.push(a);
    }
    const p: number[] = [],
      ca = cos(angle),
      sa = sin(angle);
    for (const [u, v] of [
      [0, 1],
      [1, 1],
      [1, 0],
      [0, 0],
    ]) {
      const l = (u - 0.5) * w,
        b = (0.5 - v) * h,
        x = l * ca - b * sa;
      p.push(at[0] + x * n[2], at[1] + l * sa + b * ca, at[2] - x * n[0]);
      geo.uv.push((i % 4) + (2 + u * 252) / 256, floor(i / 4) + (2 + v * 252) / 256);
    }
    quad(geo, rgb(tint), n, p);
  }
  return {
    mark(p: number[], n: V3, key: number, mix: number) {
      const design = street[floor(key * street.length)];
      const w =
        (design.key === 'hand' ? 0.342 : design.key === 'smear' ? 0.517 : 1.265) + 0.152 * mix;
      add(design, p, n, w, w, 0xffffff, (mix - 0.5) * 0.22);
      return design.key;
    },
    chalk(p: number[], n: V3, text: string, c: number, mix: number) {
      const w =
        text === '*' ? 0.347 : text === '/' ? 1.19 : Math.min(1.64, 0.872 + text.length * 0.126);
      const plan =
        text === '*'
          ? here
          : text === '/'
            ? shelter
            : { key: text, words: [text], chalk: true, tone: '#fff' };
      add(
        plan,
        p,
        n,
        w,
        w,
        text === '*' ? 0xf4d5ac : (c & 255) > 235 ? 0x293f44 : 0x773728,
        (mix - 0.5) * 0.21,
      );
    },
    finish() {
      if (!work.length) return;
      const rows = Math.ceil(work.length / 4);
      for (let k = 0; k < geo.uv.length; k += 2) {
        geo.uv[k] /= 4;
        geo.uv[k + 1] /= rows;
      }
      const tex = canvasTexture(() => sheet(work, 4, rows));
      ctx.textures.push(tex);
      const mat = ctx.mat(makeDecal());
      for (const mi of ctx.put(geo, mat, true)) {
        mi.setParameter('uTex', tex);
        mi.calculateSortDistance = () => 3.9e8;
      }
    },
  };
}
