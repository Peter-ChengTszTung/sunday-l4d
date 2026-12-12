// The existing print atlas leaves space for eight additional 512×144
// impressions when packed at a 144 px pitch. Print only this chapter's
// signs. The room index remains stable even on preview builds.
import { t } from '../i18n';
import type { Venue } from './venues';
export const BRANCH = 50,
  MEDIC = 55,
  STORES = 56;
const css = (v: number) => '#' + v.toString(16).padStart(6, '0');
const { PI, cos, sin } = Math;

export function plaque(g: CanvasRenderingContext2D, id: number, site?: Venue) {
  const aid = id === MEDIC,
    supply = id === STORES;
  if (!site && !aid && !supply) return;
  const brass = site?.band === 8 && !['field', 'mess', 'cast', 'lines'].includes(site.style);
  const blue = site?.style === 'glass' || site?.style === 'ward';
  const industrial = site?.roof === 'dark' || site?.style === 'packing';
  const cream = '#f0e4c9',
    ink = aid ? '#164642' : supply ? '#283335' : css(site!.dado);
  const accent = aid ? '#bed6c6' : supply ? '#e4ad57' : css(site!.trim);
  const box = (c: string, x: number, y: number, w: number, h: number) => {
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
  };
  const disc = (x: number, y: number, r: number, c: string) => {
    g.fillStyle = c;
    g.beginPath();
    g.arc(x, y, r, 0, PI * 2);
    g.fill();
  };
  const band = (x: number, y: number, r: number, c: string, width: number) => {
    g.strokeStyle = c;
    g.lineWidth = width;
    g.beginPath();
    g.arc(x, y, r, 0, PI * 2);
    g.stroke();
  };
  const line = (
    name: string,
    c: string,
    h: number,
    x: number,
    y: number,
    w: number,
    font = 'Arial',
    weight = 'bold',
  ) => {
    g.fillStyle = c;
    g.font = weight + ' ' + h + 'px ' + font + ',sans-serif';
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    g.fillText(t(name), x, y, w);
  };
  box(ink, 0, 0, 512, 168);
  if (supply || aid) {
    box(cream, 12, 12, 131, 144);
    box(accent, 149, 12, 351, 9);
    box(accent, 149, 147, 351, 9);
    if (aid) {
      box(ink, 33, 69, 89, 30);
      box(ink, 63, 40, 29, 88);
    } else {
      box(ink, 30, 48, 95, 73);
      box(cream, 35, 53, 84, 62);
      box(ink, 38, 56, 78, 56);
      box(cream, 61, 50, 7, 70);
      box(cream, 88, 50, 7, 70);
      box(cream, 72, 81, 12, 5);
    }
    line(aid ? 'FIRST AID' : 'SUPPLIES', cream, 69, 324, 80, 312, 'Arial', '900');
  } else if (site) {
    if (brass) {
      g.lineWidth = 4;
      g.strokeStyle = accent;
      g.strokeRect(14, 12, 484, 144);
      g.lineWidth = 2;
      g.strokeStyle = cream;
      g.strokeRect(21, 19, 470, 130);
      g.save();
      g.translate(256, 36);
      for (const s of [-1, 1]) {
        box(accent, s < 0 ? -108 : 33, -0.5, 75, 2);
        disc(s * 19, 0, 3, cream);
      }
      g.rotate(PI * 0.25);
      box(accent, -7, -7, 14, 14);
      g.restore();
      line(site.name, cream, 68, 256, 86, 430, 'Georgia');
      for (const s of [-1, 1]) {
        box(accent, s < 0 ? 161 : 269, 131, 82, 2);
        disc(256, 132, 5, accent);
      }
    } else if (blue) {
      box(cream, 15, 15, 129, 138);
      box(ink, 40, 71, 79, 26);
      box(ink, 66, 45, 27, 78);
      line('ST. MARIGOLD', cream, 24, 324, 41, 319, 'Arial');
      box(accent, 160, 63, 330, 3);
      line(site.name, cream, 58, 324, 110, 318);
    } else if (industrial) {
      box(accent, 12, 11, 489, 146);
      box(ink, 18, 17, 477, 134);
      box(accent, 18, 109, 477, 42);
      for (let i = 0; i < 17; i++) {
        g.save();
        g.translate(57 + i * 25, 119);
        g.transform(1, 0, -0.63, 1, 0, 0);
        box(ink, 0, 0, 11, 21);
        g.restore();
      }
      line(site.name, cream, 65, 256, 67, 446, 'Arial', '900');
    } else {
      const pale = site.style === 'baths' || site.style === 'surf' || site.style === 'linen';
      if (pale) box(cream, 12, 12, 488, 144);
      const paper = pale ? ink : cream;
      box(accent, 23, 28, 466, 6);
      box(accent, 23, 134, 466, 6);
      for (const s of [-1, 1]) {
        const x = 256 + 210 * s;
        band(x, 84, 18, paper, 3);
        for (let j = 0; j < 8; j++)
          disc(x + 10 * cos((j * PI) / 4), 84 + 10 * sin((j * PI) / 4), 2.8, paper);
      }
      line(site.name, paper, 66, 256, 87, 352);
    }
  }
  // Fasteners, low edge scuff and a bead of light on the vitreous enamel.
  for (const x of [18, 492])
    for (const y of [19, 149]) {
      disc(x, y + 1, 5, '#161617');
      disc(x, y - 1, 4, '#aca999');
      box('#373734', x - 3, y - 2, 6, 2);
    }
  const wash = g.createLinearGradient(0, 0, 1, 168);
  wash.addColorStop(0, '#08070362');
  wash.addColorStop(0.11, '#fff7d515');
  wash.addColorStop(0.74, '#00000000');
  wash.addColorStop(1, '#19170537');
  g.fillStyle = wash;
  g.fillRect(0, 0, 512, 168);
}
