// Illuminated street and cinema posters, composed on the shared signage
// sheet. No download or separate material for a language or edition.
import type { Deco } from '../../../shared/level';
import type { SignPaint } from '../waysigns';
import { Page } from './press';
import { broadside } from './lithographs';
import { inkplate } from './imprint';
import { sampler } from './profile';
const { cos, sin, PI, pow } = Math;
const palette = [
  ['#162534', '#678da0', '#f8bd75', '#f6e7c5'],
  ['#2f2032', '#9c514b', '#f49550', '#f7edc6'],
  ['#282327', '#a16b36', '#efb74b', '#fcf6dc'],
  ['#192331', '#704953', '#cf755b', '#ded8c9'],
  ['#172e37', '#427a70', '#bcb955', '#e4dcb6'],
];
function title(p: Page, t: string, y: number, px: number, c: string, face = 'sans-serif') {
  p.text(t, c, 120, y, px, 211, 'center', face, 800);
}
function grain(p: Page) {
  const r = sampler(p.id * 821 + 704);
  for (let i = 0; i < 1200; i++) {
    const y = r() * 335;
    p.fill(i % 3 ? '#ebe4c31a' : '#0e152027', r() * 240, y, 0.36 + r() * 2.1, 0.64 + r() * 2.19);
  }
  for (let i = 0; i < 7; i++) {
    const x = r() * 240;
    p.fill('#130f1124', x, 0, r() * 0.8 + 0.1, 335);
  }
}
function festival(p: Page, i: number) {
  const [ink, shade, gold, paper] = palette[i];
  const g = p.g,
    r = sampler(532 + i);
  const sky = g.createLinearGradient(0, 23, 0, 218);
  sky.addColorStop(0, ink);
  sky.addColorStop(0.52, shade);
  sky.addColorStop(1, gold);
  g.fillStyle = sky;
  g.fillRect(0, 0, 240, 336);
  const x = [74, 138, 120, 84, 148][i];
  for (let j = 0; j < 140; j++) p.oval('#fae5aa91', r() * 240, r() * 129, r() * 1.2);
  p.oval(paper, x, 133, 61);
  // Progressive eclipse across the marquee.
  if (i !== 2) p.oval(ink, x + (i - 2) * 30, 120, 56);
  for (let j = 0; j < 54; j++) {
    const y = 96 + r() * 103;
    p.oval(j % 4 ? '#25172324' : '#fa881922', r() * 240, y, r() * 81, r() * 2.3);
  }
  // Outlines of a receding headland and the two lamp windows of the
  // lighthouse. Body and negative space can still be read in the distance.
  for (let k = 0; k < 3; k++) {
    const a: number[][] = [];
    for (let j = 0; j <= 240; j += 2)
      a.push([
        j,
        174 + k * 21 + 12 * sin(j * 0.026 + i + k * 2) + 5 * cos(j * 0.07 + 2 * k) + 3 * r(),
      ]);
    p.path(k === 0 ? shade : k === 1 ? ink + 'a8' : ink, [0, 336], ...(a as [number, number][]), [
      240, 336,
    ]);
  }
  const u = x + (i === 2 ? 0 : x > 120 ? -46 : 51);
  p.path(ink, [u - 11, 221], [u - 5, 135], [u + 5, 135], [u + 12, 221]);
  p.fill(ink, u - 10, 133, 20, 4);
  p.fill(ink, u - 6, 117, 12, 19);
  p.path(ink, [u - 9, 119], [u, 109], [u + 9, 119]);
  p.fill(gold, u - 4, 121, 8, 10);
  p.fill(ink, u - 0.8, 120, 1.6, 12);
  p.path('#ffe8a666', [u - 3, 121], [u - 3, 130], [-5, 154], [-5, 113]);
  for (let j = 0; j < 12; j++) {
    const w = 9 + 11 * r(),
      x = j * 24 - 4;
    p.path(ink, [x - w, 224], [x, 203 - 27 * r()], [x + w, 224]);
    p.fill(ink, x - 5, 216, 10, 28);
  }
  title(p, 'SNOOZLE', 38, 42, paper, 'Georgia');
  title(p, ['I', 'II', 'III', 'II', 'I'][i], 79, 36, gold, 'Georgia');
  title(
    p,
    i === 1
      ? 'SNOOZLE 2: COUNTING SHEEP'
      : i === 2
        ? 'SLEEP TIGHT, MALLOW BAY!'
        : 'SWEET DREAMS NIGHT',
    252,
    18,
    paper,
  );
  p.copy('#d4c9b0a1', 34, 274, 174, 5, 4);
  p.fill(gold, 63, 302, 114, 1.1);
  title(p, 'GALLERIA CINEPLEX', 315, 13, paper);
  grain(p);
}
function advert(p: Page, i: number) {
  if (i === 0) {
    broadside(new Page(p.g, inkplate.sleepClinic));
    return;
  }
  const [ink, shade, gold, paper] = palette[i],
    r = sampler(i * 74);
  p.fill(paper, 0, 0, 240, 240);
  p.fill(shade, 5, 5, 230, 230);
  p.fill(ink, 10, 10, 220, 220);
  title(p, 'DREAMWELL', 39, 31, paper, 'Georgia');
  p.oval(shade, 120, 113, 57);
  p.oval(gold, 120, 113, 46);
  for (let j = 0; j < 5; j++) {
    const y = 82 + j * 14;
    p.line(ink, 0.7 + 0.47 * j, [72, y], [168, y]);
  }
  p.path(
    ink,
    [34, 128],
    [69, 98],
    [81, 104],
    [112, 78],
    [151, 125],
    [186, 94],
    [212, 131],
    [201, 172],
    [29, 173],
  );
  for (let k = 0; k < 10; k++) {
    const line: [number, number][] = [];
    for (let x = 0; x < 160; x += 3)
      line.push([
        x + 40,
        122 +
          4 * k +
          cos(x * 0.121 + i * 0.62 + k * 0.18) * (1.5 + 7 * pow(sin(x * 0.01963), 4)) +
          0.87 * r(),
      ]);
    p.line(k < 2 ? gold : shade, 1.34, ...line);
  }
  title(
    p,
    ['', 'SLEEP TRIALS', 'SWEET DREAMS NIGHT', 'FREE HUSH WITH EVERY PILLOW'][i],
    187,
    24,
    paper,
  );
  title(p, 'MALLOW BAY', 211, 12, gold, 'monospace');
  grain(p);
}
function calendar(p: Page) {
  p.fill('#d5c4a3');
  p.g.save();
  p.g.beginPath();
  p.g.rect(0, 0, 240, 94);
  p.g.clip();
  p.g.scale(1, 0.39);
  broadside(new Page(p.g, inkplate.mountain));
  p.g.restore();
  p.fill('#883a28', 0, 93, 240, 31);
  title(p, 'SNOOZLE CALENDAR: MARCH', 109, 17, '#e5dcc9');
  for (let i = 0; i < 31; i++) {
    const x = 29 + ((i + 2) % 7) * 30,
      y = 136 + Math.floor((i + 2) / 7) * 21;
    p.text(String(i + 1), i % 7 === 4 ? '#912f1e' : '#252821', x, y, 14, 20, 'center');
    if (i < 16) {
      p.line('#652118', 1.64, [x - 9, y - 6], [x + 9, y + 7]);
      p.line('#652118', 1.3, [x - 9, y + 8], [x + 10, y - 7]);
    }
  }
  grain(p);
}
export function poster(chapter: string, d: Deco) {
  const cinema = chapter === 'ch2' && d.x > 300,
    dated = chapter === 'ch3';
  const i = cinema
    ? Math.max(0, [385, 390, 423, 428, 433].indexOf(d.x))
    : (d.x < 70 ? 0 : 2) + (d.z > 40 ? 1 : 0);
  const paint: SignPaint = (g, w, h) => {
    g.scale(w / 240, h / (cinema ? 336 : 240));
    const p = new Page(g, i);
    if (dated) calendar(p);
    else if (cinema) festival(p, i);
    else advert(p, i);
  };
  return {
    key: (dated ? 'office-' : cinema ? 'cinema-' : 'trial-') + i,
    paint,
    lit: !dated,
    colour: [0xabbedd, 0xebae85, 0xffbe76, 0xe68880, 0x98cab9][i],
  };
}
