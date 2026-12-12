// Dreamwell's last outdoor campaign. Rendered in the map sign atlas from a
// seeded lithograph plate, including the second unauthorized coat on ch4.
import { t } from '../i18n';
import type { SignPaint } from '../waysigns';
import { sampler } from './profile';
const { sin, cos, PI, sqrt, floor, max, min } = Math;
type Ink = string | CanvasGradient;
type Paper = CanvasRenderingContext2D;

function studio(c: Paper, seed: number) {
  const r = sampler(seed);
  const spot = (x: number, y: number, a: number, b: number, ink: Ink, angle = 0) => {
    c.beginPath();
    c.ellipse(x, y, a, b, angle, 0, 2 * PI);
    c.fillStyle = ink;
    c.fill();
  };
  const brush = (d: string, ink: Ink, w = 0) => {
    const path = new Path2D(d);
    if (w) {
      c.lineWidth = w;
      c.strokeStyle = ink;
      c.stroke(path);
    } else {
      c.fillStyle = ink;
      c.fill(path);
    }
  };
  const wash = (top: number, low: number, ...colors: string[]) => {
    const g = c.createLinearGradient(0, top, 0, low);
    colors.forEach((k, i) => g.addColorStop(i / (colors.length - 1), k));
    return g;
  };
  const mist = (x: number, y: number, size: number, ...colors: string[]) => {
    const g = c.createRadialGradient(x, y, 0, x, y, size);
    colors.forEach((k, i) => g.addColorStop(i / (colors.length - 1), k));
    return g;
  };
  return { c, r, spot, brush, wash, mist };
}
type Print = ReturnType<typeof studio>;
function night({ c, r, spot, brush, wash, mist }: Print, w: number) {
  c.fillStyle = wash(0, 360, '#121c31', '#203e53', '#576f77', '#daa382', '#505e5c');
  c.fillRect(0, 0, w, 360);
  c.fillStyle = mist(135, 98, 294, '#fac88e94', '#e9b9a12b', '#dab17d00');
  c.fillRect(0, 0, w, 360);
  for (let k = 0; k < 355; k++) {
    const x = r() * w,
      y = r() * 205,
      rad = 0.185 + r() ** 4 * 1.153;
    spot(x, y, rad, rad, '#f5e5cc9d');
    if (k % 31 === 0) {
      spot(x, y, 0.72, 4.9, '#f7e7d872');
      spot(x, y, 3.5, 0.71, '#f7e7d8b9');
    }
  }
  // Cloud bank, then two-ink receding ridgelines.
  for (let i = 0; i < 138; i++) {
    const x = r() * w,
      y = 201 + 47 * sin(x * 0.012) + 47 * r();
    spot(x, y, 9 + 64 * r(), 1 + r() ** 2 * 8, '#ecd5a820', -0.03);
  }
  c.save();
  c.translate(111, 79);
  c.rotate(-0.348);
  brush('M 19 -46 A 49 49 0 1 0 48 13 A 44 44 0 0 1 19 -46', '#ffeece');
  c.restore();
  for (let i = 0; i < 4; i++) {
    c.fillStyle = ['#727877', '#455a5a', '#344847', '#172d31'][i];
    for (let x = 0; x < w; x++) {
      const y =
        203 +
        i * 34 +
        26 * sin(x * 0.021 + i * 0.673) +
        12 * cos(x * 0.026) +
        6 * sin(x * 0.056) +
        3 * r();
      c.fillRect(x, y, 1.2, 360 - y);
      if (i > 0 && r() < 0.183) {
        const h = r() ** 2 * 25 + 5;
        for (let j = 0; j < 14; j++) {
          const a = h * (0.027 + r() * 0.014) * (0.74 + j * 0.49);
          c.fillRect(x - a, y - h + (j * h) / 14, a * 2, h / 9);
        }
      }
    }
  }
  c.fillStyle = mist(w * 0.676, 145, w * 0.487, '#0e2337bd', '#18314398', '#16314200');
  c.fillRect(0, 0, w, 360);
  c.fillStyle = wash(276, 360, '#10232800', '#071e29d4');
  c.fillRect(0, 255, w, 105);
}

function fleece(
  { c, r, spot, mist }: Print,
  x: number,
  y: number,
  w: number,
  h: number,
  num: number,
) {
  spot(
    x,
    y,
    w,
    h,
    mist(x - w * 0.23, y - h * 0.56, w * 1.3, '#fff1cf', '#c6b498', '#786958', '#403d3a'),
  );
  const v = Array.from({ length: num }, () => {
    const a = r() * PI * 2,
      l = sqrt(r());
    return [cos(a) * l, sin(a) * l, 2.4 + r() * 5.7];
  }).sort((l, m) => l[1] - m[1]);
  for (const [u, t, b] of v) {
    const X = x + u * w,
      Y = y + t * h;
    const k = min(0.999, max(0, 0.82 - 0.25 * u - 0.36 * t - 0.17 * (u * u + t * t) - r() * 0.31));
    spot(
      X,
      Y,
      b * 1.48,
      b,
      ['#5d5349', '#7a7267', '#a8977a', '#cabc9d', '#e2cfa7', '#f7e6bf'][floor(k * 6)],
      -0.21 * u,
    );
    c.beginPath();
    c.ellipse(X, Y, b * 1.41, b, r() - 0.48, PI * 0.86, PI * (1.415 + 0.371 * r()));
    c.lineWidth = b * 0.33;
    c.strokeStyle = k > 0.46 ? '#fff7dc80' : '#d3b8916f';
    c.stroke();
    c.beginPath();
    c.arc(X + b * 0.44, Y - 0.8, b * 0.51, 0, 4.37);
    c.lineWidth = b * 0.133;
    c.strokeStyle = '#574a3836';
    c.stroke();
  }
}
function snoozle(p: Print, wake: boolean) {
  const { c, r, brush, wash, mist, spot } = p;
  spot(-39, 88, 147, 27, '#132433bb');
  // Tucked legs and a brown velvet face. The key light falls from upper left.
  brush(
    'M-95 35 Q-55 12 94 48 Q122 60 109 83 L12 87 Q-111 105 -95 35',
    wash(39, 98, '#ad8866', '#a68968', '#3d3835'),
  );
  for (let i = 0; i < 2; i++) {
    spot(118 - i * 13, 67 + i * 9, 22, 8, '#312625', 0.09);
    spot(121 - i * 13, 62 + i * 9, 14, 1.9, '#796957', 0.13);
  }
  fleece(p, -68, 4, 99, 76, 746);
  fleece(p, -11, 4, 65, 82, 501);
  c.save();
  c.translate(24, -7);
  c.rotate(-0.173);
  for (const s of [-1, 1]) {
    c.save();
    c.scale(s, 1);
    brush(
      'M31 -27 Q63 -52 93 -45 Q103 -42 115 -24 Q99 1 84 -1 Q58 -5 28 -6Z',
      wash(-49, -1, '#f4dca9', '#866a4f', '#372f2a', '#1c2124'),
    );
    brush(
      'M37 -15 Q70 -40 101 -26 Q83 -9 72 -8 Q55 -9 37 -15',
      wash(-35, -7, '#21181c', '#654432', '#a17255'),
    );
    for (let i = 0; i < 38; i++)
      spot(50 + r() * 57, -34 - r() * 9, 3 + r() * 5, 0.53, '#dfc79c71', 0.36);
    c.restore();
  }
  const head =
    'M-43 -41 Q-57 -25 -45 8 Q-38 23 -31 41 C-25 60 -25 72 -1 75 Q21 74 28 46 Q31 32 43 7 Q60 -21 39 -49 Q-3 -77 -43 -41Z';
  brush(head, mist(-28, -27, 103, '#be966b', '#81644e', '#45352d', '#24252b'));
  c.save();
  c.clip(new Path2D(head));
  for (let j = 0; j < 702; j++) {
    const x = 101 * r() - 51,
      y = r() * 117 - 48;
    spot(x, y, 0.45 + 0.74 * r(), 1.4 + 3.74 * r(), j % 2 ? '#3425203f' : '#e6c8a82b', x * 0.014);
  }
  brush(
    'M-19 -37 Q-5 -9 -16 33 L-3 58 L14 36 Q5 -6 28 -42Z',
    wash(-40, 61, '#dac49f90', '#efd2a258', '#e2c0940a'),
  );
  c.restore();
  for (const s of [-1, 1]) {
    c.save();
    c.scale(s, 1);
    spot(28, -1, 14, 16, '#3428285f', 0.61);
    brush('M14 -4 Q22 -17 36 -11', '#ddbb8382', 4.1);
    brush('M15 0 Q24 9 39 -3', '#221f21', 3.87);
    for (let i = 0; i < 6; i++) brush('M ' + (21 + i * 3) + ' 2 l 3 4', '#271a19', 1.52);
    c.restore();
  }
  spot(0, 55, 23, 18, mist(-5, 49, 28, '#987159', '#64483b', '#392823', '#2b2421'));
  brush('M-15 49 Q0 43 15 49 Q12 59 0 62 Q-13 57 -15 49', '#342320');
  brush('M-13 49 Q-3 46 11 49', '#dfb28c80', 1.61);
  brush('M0 59 L0 65 M-11 67 Q-2 63 11 67', '#282023', 2);
  fleece(p, -8, -43, 46, 21, 136);
  if (wake) {
    for (const s of [-1, 1]) {
      const X = s * 27;
      spot(X, 0, 18, 15, '#e6dfb9', s * -0.124);
      spot(X + s * 2, -2, 6, 7, '#170f11');
      c.strokeStyle = '#aa2514';
      c.lineWidth = 3.6;
      c.stroke(new Path2D('M ' + (X - 20) + ' 0 a 19 15 -6 1 0 38 0 a19 15 0 1 0 -38 0'));
      spot(X + 6, 23, 1.89, 14, '#932111');
    }
  }
  c.restore();
}
function rushes({ c, r, spot }: Print, w: number) {
  for (let j = 0; j < w * 2.4; j++) {
    const x = w * r(),
      y = 307 + 55 * r(),
      h = 1 + 20 * r() ** 2;
    spot(
      x,
      y,
      0.38 + 1.1 * r(),
      h,
      ['#857850', '#172d2e', '#212421', '#655f4b', '#b89763'][j % 5],
      0.25 + r() * 0.49,
    );
    if (j % 14 === 0) spot(x + 5, y - h, 2, 4, '#ecc58993', 0.73);
  }
}

function spray({ c, r, spot }: Print, x: number, width: number) {
  c.save();
  c.translate(x, 209);
  c.rotate(-0.079);
  const message = t('WAKE UP');
  c.scale(width / 808, 1);
  const tags = [
    'M-385 -89 L-365 65 L-328 -39 L-305 51 L-265 -96',
    'M-251 64 L-191 -99 L-171 54 M-241 -1 L-159 -27',
    'M-108 -81 L-121 70 M-31 -104 L-117 -1 L-35 74',
    'M84 -79 L17 -67 L4 74 L83 61 M6 0 L62 -14',
    'M186 -81 Q143 66 193 64 Q244 68 252 -87',
    'M312 -92 L290 78 M287 -74 C428 -148 411 -29 306 -10',
  ];
  const marks = new Path2D(tags.join(' '));
  c.lineJoin = c.lineCap = 'round';
  c.font = '600 179px "PingFang TC",sans-serif';
  c.textAlign = 'center';
  for (let j = 0; j < 9; j++) {
    const mist = j < 6;
    c.strokeStyle = mist ? '#af25133b' : j === 6 ? '#761412' : '#c42816ea';
    c.lineWidth = mist ? 26 + r() * 24 : j === 6 ? 24 : 18;
    c.save();
    c.translate((r() - 0.5) * 7, (r() - 0.5) * 4);
    if (message === 'WAKE UP') c.stroke(marks);
    else {
      c.scale(1.26, 1);
      if (mist) {
        c.lineWidth = 3.21;
        c.strokeText(message, 0, 50, 606);
      }
      if (j !== 8) {
        c.restore();
        continue;
      }
      c.fillStyle = '#ba2e1b';
      c.fillText(message, 0, 50, 606);
    }
    c.restore();
  }
  for (let i = 0; i < 46; i++) {
    const x = (message === 'WAKE UP' ? 1 : 0.83) * (-414 + r() * 812),
      y = 62 + r() * 20;
    spot(x, y, r() * 2.42, 0.74 + 2 * r(), '#7d100ec4');
    if (i % 5 === 0) {
      const h = 7 + 47 * r(),
        v = 0.7 + r() * 1.39;
      spot(x, y + h / 2, v, h * 0.68, '#951914');
      spot(x - 0.14, y + h, v * 1.47, v * 2.2, '#831a0e');
    }
  }
  for (let i = 0; i < 822; i++) {
    spot(
      r() * 829 - 422,
      232 * r() - 127,
      0.25 + r() ** 3 * 2.79,
      0.25 + r() ** 3 * 2.37,
      '#bd27167e',
    );
  }
  c.restore();
}
export function campaignPrint(wake: boolean): SignPaint {
  return (c, pw, ph) => {
    const w = (pw * 360) / ph,
      scale = ph / 360,
      wide = w > 956;
    c.save();
    c.scale(scale, scale);
    c.lineCap = c.lineJoin = 'round';
    const p = studio(c, 407),
      { r, spot } = p;
    night(p, w);
    const s = wide ? 1.32 : 0.927;
    const center = wide ? w * 0.235 : 181;
    c.save();
    c.translate(center, 210);
    c.scale(s, s);
    snoozle(p, wake);
    c.restore();
    rushes(p, w);
    const x = wide ? w * 0.672 : w * 0.706,
      width = w * (wide ? 0.55 : 0.495);
    const lines = t('SLEEP TIGHT, MALLOW BAY!').split(/(?<=[,，])\s*/);
    c.textAlign = 'center';
    c.fillStyle = '#e3b673';
    c.font = 'bold 21px "Helvetica Neue", "PingFang TC", sans-serif';
    c.letterSpacing = '4px';
    c.fillText(t('DREAMWELL'), x, 67, width * 0.549);
    for (const j of [-1, 1])
      c.fillRect(x + j * width * 0.392 - width * 0.074, 59, width * 0.148, 1.4);
    c.letterSpacing = '0px';
    const size = wide ? 86 : 59;
    for (let j = 0; j < lines.length; j++) {
      const y = (wide ? 161 : 164) + j * (wide ? 85 : 65);
      c.font = (j ? 'bold ' : 'italic ') + size + 'px Georgia,"PingFang TC",serif';
      c.fillStyle = '#132833cf';
      c.fillText(lines[j], x + 1, y + 4, width);
      c.fillStyle = j ? '#ffe4a9' : '#fff2dc';
      c.fillText(lines[j], x, y, width);
    }
    if (wake) spray(p, x - 0.045 * w, width * 1.123);
    c.fillStyle = p.wash(0, 360, '#261f1bd9', '#7b56351c', '#66431b17', '#66431b13', '#241b1d6d');
    c.fillRect(0, 0, w, 360);
    // Fold marks, runoff, scuffs, and edge losses from the paste-up.
    const sheets = Math.round(w / 212);
    for (let i = 1; i < sheets; i++) {
      const X = (w * i) / sheets;
      c.fillStyle = '#2d211f6c';
      c.fillRect(X, 0, 2.4, 360);
      c.fillStyle = '#ffe8b84d';
      c.fillRect(X + 2.4, 0, 1.33, 360);
    }
    for (let j = 0; j < 310; j++) {
      const x = w * r(),
        v = r() ** 4 * 146;
      spot(x, v * 0.267, 0.37 + 2.53 * r() ** 3, 2 + v, '#35281d2d');
    }
    for (let j = 0; j < 1590; j++) {
      const x = w * r(),
        v = 360 * r();
      spot(x, v, 0.13 + 2.96 * r() ** 11, 0.64 + 1.27 * r(), j % 2 ? '#2722226d' : '#f1dfa952');
    }
    c.lineWidth = 2;
    c.strokeStyle = '#d7bb8d7f';
    c.strokeRect(8, 7, w - 16, 346);
    c.restore();
  };
}
