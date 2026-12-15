import type { SignPaint } from '../waysigns';
import { Page } from './press';
import { sampler } from './profile';

export function playbill(title: string, ink: number, night: boolean): SignPaint {
  return (g, w, h) => {
    const width = 960,
      height = 170;
    const p = new Page(g, ink);
    const r = sampler(ink);
    const dark = night ? '#21191e' : '#141f24';
    const gold = '#bc8545';
    const hot = '#ffdc98';
    const c = '#' + ink.toString(16).padStart(6, '0');
    g.scale(w / width, h / height);
    p.fill(dark, 0, 0, width, height);
    const bloom = g.createLinearGradient(0, 0, 0, height);
    bloom.addColorStop(0, dark);
    bloom.addColorStop(0.336, c);
    bloom.addColorStop(1, dark);
    g.fillStyle = bloom;
    g.fillRect(0, 0, width, height);
    for (const x of [5, 12]) {
      g.lineWidth = x === 5 ? 3 : 1;
      g.strokeStyle = x === 5 ? gold : hot;
      g.strokeRect(x, x, width - x * 2, height - x * 2);
    }
    for (const x of [56, 904]) {
      for (const s of [1, -1]) {
        p.path(gold, [x - 21, 85], [x, 85 + 48 * s], [x, 85]);
        p.path(hot, [x + 21, 85], [x, 85 + 48 * s], [x, 85]);
      }
      p.oval(dark, x, 85, 11);
      p.oval(hot, x, 85, 7);
    }
    const family = 'Georgia,"Songti TC",serif';
    const text = (dx: number, dy: number, fill: string) =>
      p.text(title, fill, 480 + dx, 89 + dy, 112, 758, 'center', family, 700);
    text(0, 7, '#281518');
    text(0, 4, gold);
    text(0, 0, hot);
    for (let j = 0; j < 820; j++)
      p.fill(j % 2 ? '#3a1f1662' : '#f5cb8e3e', width * r(), height * r(), 4 * r(), 1 + 2 * r());
    for (let j = 0; j < 207; j++) {
      const x = r() * width,
        y = r() * height;
      p.line(
        j % 2 ? '#0b0e0b35' : '#e5d5941b',
        0.46 + r() * 2,
        [x, y],
        [x + r() * 1.9, y + r() * 65],
      );
    }
    p.fill('#130f1071', 0, 0, width, 7);
  };
}
