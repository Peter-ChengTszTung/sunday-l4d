import { STOREY } from '../../../shared/constants';
import { type Desk } from '../blueprints/outpatients';
import { type SignPaint } from '../waysigns';
import { Page } from './press';
import { sampler } from './profile';
export function board({ index, ink, text, y }: Desk): SignPaint {
  return (g, w, h) => {
    const p = new Page(g, index),
      r = sampler(index + 616);
    const enamel = '#' + ink.toString(16).padStart(6, '0');
    const cream = '#e5e7cf',
      dark = '#222f2f',
      f = h / 80;
    g.scale(f, f);
    const width = w / f;
    p.fill(enamel, 0, 0, width, 80);
    p.fill(cream, 4, 4, 72, 72);
    if (index > 9) {
      p.oval(enamel, 38, 40, 26);
      p.oval(cream, 46, 31, 22);
    } else if (text === 'INFORMATION') {
      p.text('i', enamel, 40, 45, 77, 60, 'center', 'Georgia', 800);
    } else {
      p.fill(enamel, 30, 13, 20, 54);
      p.fill(enamel, 13, 30, 54, 20);
    }
    const edge = width - 121;
    p.text(text, cream, edge * 0.5 + 77, 41, 51, edge - 31, 'center', 'Arial', 700);
    p.fill('#e0dbc175', width - 45, 11, 1, 59);
    p.text('0' + (Math.round(y / STOREY) + 1), cream, width - 23, 41, 22, 35, 'center');
    for (let j = 0; j < 358; j++)
      p.fill(j % 2 ? '#c7bea627' : '#00000024', r() * width, r() * 80, r() * 3, r() * 2);
    p.fill(dark + '80', 0, 0, width, 3);
    p.fill('#ffffff2f', 0, 5, width, 0.7);
  };
}
