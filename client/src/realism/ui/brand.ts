import { t, lang } from '../../i18n';
import { sampler } from '../profile';
import { node } from './symbols';

// Hand-drawn condensed type. Letter geometry and the ink wear share the
// same design grid at any devicePixelRatio, independent of system fonts.
const letters = [
  'M11 0H40L51 11V91L42 100H10L0 90V11ZM19 16V84H32V16Z',
  'M0 0H19V84H32V0H51V91L42 100H10L0 90Z',
  'M0 0H49V17H34V100H15V17H0Z',
  'M0 0H41L50 9V43L44 49L51 55V90L41 100H0ZM19 15V41H31V15ZM19 56V84H32V56Z',
  'M0 0H41L51 10V51L42 60L53 100H33L24 62H19V100H0ZM19 16V46H32V16Z',
  'M0 0H45V17H19V40H40V56H19V83H45V100H0Z',
  'M0 100L14 0H43L57 100H38L36 80H21L19 100ZM23 65H34L29 18H28Z',
  'M0 0H19V39L34 0H54L34 45L55 100H34L21 63L19 67V100H0Z',
];
const cap = [
  'M16 0H3L0 3V24L3 27H16V22H5V5H16Z',
  'M0 0H5V11H13V0H18V27H13V16H5V27H0Z',
  'M2 0H7V27H2Z',
  'M0 0H14L17 3V12L15 13L18 15V24L15 27H0ZM5 5V11H12V5ZM5 16V22H13V16Z',
  'M2 0H7V27H2Z',
];
function ink(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number) {
  const random = sampler(74382);
  // Speckle, longitudinal scratches and small missing chips of ink.
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 9100; i++) {
    const px = x + random() * width,
      py = y + random() * height;
    const scale = 0.057 + 0.105 * random() + random() ** 8 * 0.636;
    ctx.globalAlpha = 0.114 + random() ** 2.24 * 0.85;
    ctx.fillRect(px, py, scale * (0.6 + random() * 1.25), scale);
    if (i % 27 === 1) {
      for (let j = 0; j < 12; j++)
        ctx.fillRect(px + random() * 5, py + random() * 2, 0.13 + random() * 0.49, random() * 0.73);
    }
  }
  for (let i = 0; i < 168; i++) {
    ctx.globalAlpha = 0.321 + 0.66 * random();
    const px = x + random() * width,
      py = y + random() * height;
    const span = 0.63 + random() ** 3 * 28;
    const dy = (random() - 0.46) * 0.3;
    for (let n = 0; n < span; n += 0.25 + random()) {
      ctx.fillRect(px + n, py + n * dy, 0.15 + random() * 1.1, 0.06 + random() ** 3 * 0.42);
    }
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}
export function wordmark() {
  const title = node('h1', 'wordmark');
  title.setAttribute('aria-label', t('Chibi Outbreak'));
  const paper = node('canvas');
  paper.setAttribute('aria-hidden', 'true');
  paper.width = 1808;
  paper.height = 560;
  const ctx = paper.getContext('2d')!;
  ctx.scale(4, 4);
  ctx.fillStyle = '#ecb15e';
  const offsets = [0, 31, 61, 83, 113];
  cap.forEach((path, i) => {
    ctx.save();
    ctx.translate(offsets[i], 0);
    ctx.fill(new Path2D(path), 'evenodd');
    ctx.restore();
  });
  ctx.fillRect(138, 12.5, 314, 1.53);
  ctx.fillStyle = '#f4f1e6';
  letters.forEach((path, i) => {
    ctx.save();
    ctx.translate([0, 57, 114, 169, 226, 285, 335, 397][i], 39);
    ctx.fill(new Path2D(path), 'evenodd');
    ctx.restore();
  });
  ink(ctx, 0, 0, 452, 140);
  title.append(paper);
  if (lang !== 'en') title.append(node('span', 'brand-local', t('Chibi Outbreak')));
  // A broken ring with four registration cuts, including in the browser tab.
  const link = document.querySelector<HTMLLinkElement>('link[rel=icon]');
  if (link)
    link.href =
      'data:image/svg+xml,' +
      encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path fill="#151611" d="M0 0h48v48H0z"/><path fill="none" stroke="#e9ad56" stroke-width="6" stroke-dasharray="18 5" d="M24 9a15 15 0 1 1-.01 0"/><path fill="#f6edda" d="M21 15h6v11h-6zm0 14h6v5h-6z"/></svg>',
      );
  return title;
}
