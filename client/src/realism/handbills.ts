// Sixteen printed and botanical cutouts. Each cell has empty gutters
// for the mip levels. The two sides of every fold share the same ink.
import { t } from '../i18n';
import { seedStream } from './grain';
const { PI, sin, cos, pow, floor } = Math;
const paper = '#dddbc7',
  ink = '#232e2e',
  rust = '#9c341e',
  ocean = '#254355',
  gold = '#d2a254';
export function handbills() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 768;
  const g = cv.getContext('2d')!;
  const r = seedStream(76241);
  function box(c: string, x: number, y: number, w: number, h: number) {
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
  }
  function line(c: string, x: number, y: number, X: number, Y: number, w = 1) {
    g.strokeStyle = c;
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(X, Y);
    g.stroke();
  }
  function title(
    c: string,
    s: string,
    x: number,
    y: number,
    size: number,
    w: number,
    serif = false,
  ) {
    g.fillStyle = c;
    g.font = 'bold ' + size + 'px ' + (serif ? 'Georgia,serif' : 'Arial,sans-serif');
    g.fillText(s, x, y, w);
  }
  function bars(x: number, y: number, w: number, h: number, c: string) {
    for (let i = 0; i < w; i += 1 + floor(4 * r())) box(c, x + i, y, r() * 1.68 + 0.64, h);
  }
  function type(x: number, y: number, w: number, h: number, columns = 1) {
    for (let i = 0; i < columns; i++) {
      const a = w / columns;
      for (let j = 0; j < h - 3; j += 3.34) {
        let u = j > h - 8 ? a * 0.52 : a - 4;
        for (let k = 0; k < u - 3; k += 5 + r() * 7)
          box('rgba(31,32,29,.68)', x + a * i + k, y + j, 3.6 + r() * 4.4, r() + 1);
      }
    }
  }
  function flyer(i: number) {
    // A moisture-torn edge, one turned corner, and occasional nicks.
    g.beginPath();
    for (let e = 0; e < 4; e++) {
      for (let n = 0; n <= 84; n++) {
        const f = n / 84;
        const scar = i === 10 ? 10 : i === 0 || i === 3 ? 1 : 4;
        const split = pow(r(), 28) * scar * 1.89;
        const a = 9 + 174 * f;
        const b = 9 + 0.52 * r() * scar + split + (e === 1 ? Math.max(0, f - 0.81) * 102 : 0);
        if (e === 0) g.lineTo(a, b);
        if (e === 1) g.lineTo(192 - b, a);
        if (e === 2) g.lineTo(192 - a, 192 - b);
        if (e === 3) g.lineTo(b, 192 - a);
      }
    }
    g.closePath();
    g.clip();
    box(i === 10 ? '#aa8457' : i === 5 ? '#849399' : i === 8 ? '#c99959' : paper, 0, 0, 192, 192);
    if (i === 0 || i === 1) {
      title(ink, t('Bay Herald'), 18, 33, 25, 156, true);
      box(ink, 17, 36, 158, 2);
      box(ink, 17, 40, 158, 0.9);
      title(i === 0 ? ink : rust, i === 0 ? t('CURFEW') : t('THE LAST TRAIN'), 18, 65, 27, 156);
      box(ocean, 18, 70, 94, 51);
      for (let x = 18; x < 104; x += 7) {
        const y = 75 + r() * 26;
        box(x % 2 ? '#868679' : '#596765', x, y, 12, 121 - y);
        for (let j = 0; j < 9; j++)
          if (r() < 0.6) box(paper, x + 2 + 3 * (j % 3), y + 4 + 5 * floor(j / 3), 2, 2);
      }
      type(117, 70, 58, 55, 2);
      type(18, 126, 156, 52, 5);
    } else if (i === 2) {
      box(ocean, 8, 8, 176, 34);
      title(paper, t('MALLOW BAY RAIL'), 17, 30, 17, 162);
      for (let j = 0; j < 5; j++) {
        let x = 17,
          y = 46 + 18 * j;
        const colour = [rust, ocean, '#286151', ink, '#b27935'][j];
        for (let k = 0; k < 7; k++) {
          const v = y + floor(r() * 3) * 13 - 5;
          line(colour, x, y, x + 12, y, 2.8);
          line(colour, x + 12, y, x + 22, v, 2.8);
          box(ink, x, y - 3, 5, 6);
          box(paper, x + 1, y - 2, 3, 4);
          y = v;
          x += 22;
        }
      }
      type(16, 152, 158, 24, 3);
    } else if (i === 3 || i === 4 || i === 6) {
      box(i === 3 ? '#295959' : i === 4 ? rust : ink, 10, 11, 171, 25);
      title(
        paper,
        i === 3 ? t('INTAKE') : i === 4 ? t('MALLOW BAY GUARD') : t('MANIFEST'),
        16,
        29,
        17,
        112,
      );
      bars(136, 17, 37, 13, paper);
      type(16, 42, 162, 23, 3);
      for (let x of [17, 42, 121, 142, 172]) line(ocean, x, 68, x, 161, 0.72);
      for (let j = 0; j <= 8; j++) {
        const y = 68 + 11.5 * j;
        line(ocean, 16, y, 173, y, 0.68);
        if (j === 8) break;
        title(ink, '' + floor(7000 * r()), 21, y + 8, 7, 16);
        type(47, y + 2, 74, 9);
        if (r() > 0.35) line(rust, 124, y + 5, 131, y + 8, 2.1);
        if (r() > 0.32) box(ink, 144, y + 3, 6 + r() * 17, 3);
      }
      bars(17, 164, 51, 11, ink);
      g.save();
      g.translate(130, 119);
      g.rotate(-0.47);
      g.lineWidth = 1.84;
      g.strokeStyle = rust;
      g.strokeRect(-35, -10, 70, 22);
      title(rust, '03 12   03.11', -31, 6, 14, 63);
      g.restore();
    } else if (i === 5) {
      box('#15272a', 15, 16, 163, 162);
      for (let h = 0; h < 13; h++) {
        const y = 58 + h * 7;
        box('#bac8b9', 93, y, 7, 5);
        for (let a of [-1, 1]) {
          g.beginPath();
          g.strokeStyle = 'rgba(180,210,200,.52)';
          g.lineWidth = 3 + r() * 3;
          g.moveTo(95, y);
          g.bezierCurveTo(96 + a * 35, y - 15, 96 + a * 91, y - 4, 96 + a * 21, y + 28);
          g.stroke();
        }
      }
      title(paper, 'L   0913', 23, 30, 11, 37);
    } else if (i === 7 || i === 8) {
      box('#7f2e25', 10, 12, 174, 120);
      box(ocean, 14, 16, 164, 85);
      for (let j = 0; j < 28; j++) {
        const a = (PI * 2 * j) / 28;
        line(gold, 96, 61, 96 + 39 * cos(a), 61 + 39 * sin(a), 1.5);
        box(paper, 92 + 40 * cos(a), 57 + 40 * sin(a), 7, 9);
      }
      title(paper, t('Snoozeland'), 21, 125, 22, 152, true);
      bars(15, 138, 69, 34, ink);
      title(ink, '09-471', 92, 163, 26, 70);
    } else if (i === 9) {
      line(rust, 13, 24, 178, 24, 16);
      line(rust, 13, 169, 178, 169, 14);
      title(rust, 'MB', 25, 99, 62, 99);
      box(ink, 139, 55, 19, 77);
      bars(14, 146, 108, 12, ink);
    } else if (i === 10) {
      box('#644523', 77, 0, 39, 192);
      box('#d6c8a4', 34, 31, 95, 66);
      bars(40, 38, 81, 23, ink);
      type(41, 67, 71, 26, 2);
    } else {
      type(19, 21, 152, 96, 3);
      bars(31, 123, 130, 25, ink);
      title(rust, '$  13.77', 44, 171, 23, 100);
    }
    box('#63503826', 8, 96, 175, 2);
    box('#fffffe45', 8, 95, 175, 1);
    box('#27231b25', 8, 8, 174, 86);
  }
  function leaf(i: number) {
    const length = 155;
    const vein = ['#ae7b2d', '#897639', '#8e481d', '#614426'][i - 12];
    g.beginPath();
    const radius = (k: number) =>
      (i === 14 ? 74 : 62) * pow(sin(k * PI), 0.68) * (1 + 0.17 * sin(13.47 * k + 0.2 * i));
    for (let j = 0; j <= 108; j++) {
      const f = j < 54 ? j / 54 : (108 - j) / 54;
      const inset = j % 2 === 1 ? 3.53 : 0;
      const d = i === 14 ? 0.76 + 0.32 * sin(12.9 * f + 0.52) : 1;
      g.lineTo(
        96 + (j < 54 ? 1 : -1) * (d * radius(f) + inset) * (0.89 + r() * 0.16) + 4 * sin(f * 7),
        10 + length * f,
      );
    }
    g.closePath();
    g.fillStyle = vein;
    g.fill();
    for (const side of [-1, 1]) {
      for (let j = 0; j < 12; j++) {
        const f = 0.16 + j * 0.068;
        line(
          '#51391684',
          96,
          17 + length * f,
          96 + side * radius(f) * 0.71,
          12 + length * f - 15,
          0.86,
        );
      }
    }
    line('#543e18', 96, 52, 96, 182, 2.3);
    line('#ebc48895', 97, 16, 97, 176, 0.97);
  }
  for (let i = 0; i < 16; i++) {
    g.save();
    g.translate((i % 4) * 192, floor(i / 4) * 192);
    if (i < 12) flyer(i);
    else leaf(i);
    // Weather the margins, wash out ink and pull a long diagonal crease.
    g.globalCompositeOperation = 'source-atop';
    for (let j = 0; j < 28; j++) {
      g.fillStyle = 'rgba(50,31,15,.085)';
      g.beginPath();
      g.ellipse(184 * r(), 184 * r(), 1 + r() ** 5 * 42, 1 + r() ** 3 * 18, r() * PI, 0, PI * 2);
      g.fill();
    }
    for (let k = 0; k < 3; k++) {
      const x = 192 * r(),
        y = 194 * r();
      line('#47352124', x, 0, 9, y, 3);
      line('#faf0d133', x, 0, 10, y, 0.86);
    }
    g.restore();
  }
  return cv;
}
