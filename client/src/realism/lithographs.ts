// Four generations of flyposting plus a salted print for a picture frame.
// Colour separations are built directly at label resolution so the same
// edge guard and texture gradients work on a kiosk and in a wet alley.
import type { Page } from './press';
import { inkplate } from './imprint';
import { sampler } from './profile';
const { PI, sin, cos } = Math;
type Pt = [number, number];
const news = '#e0d9be',
  sooty = '#25241f',
  cream = '#e7e0cc',
  red = '#923129',
  blue = '#24484c',
  rust = '#be512e';
function offset(p: Page) {
  const r = sampler(338 + p.id);
  for (let i = 0; i < 1359; i++) {
    const x = r() * 240,
      y = r() * 240;
    p.fill(i % 2 ? '#49331a24' : '#f8f0df49', x, y, r() * 1.6, r() * 2.2);
  }
  for (let j = 0; j < 7; j++) {
    const x = r() * 237;
    p.line('#241b181a', 1 + r(), [x, 0], [x + 1, 105], [x + 2.1, 240]);
    p.line('#ffefbf2b', 1.2, [x + 2, 0], [x + 3, 117], [x + 4, 240]);
  }
}
function launch(p: Page, sx: number, sy: number) {
  const g = p.g;
  g.save();
  g.translate(sx, sy);
  g.scale(0.82, 1.05);
  for (const [w, x, y] of [
    [28, 0, -29],
    [20, 15, 1],
    [12, -12, 4],
    [4, 7, 11],
  ])
    p.oval('#ffe6ad', x, y, w, w * 0.286);
  p.path(sooty, [-72, -12], [62, 3], [49, 22], [-48, 21]);
  p.path(cream, [-48, -9], [-26, -24], [28, -18], [36, 2]);
  p.fill(sooty, -14, -48, 2, 29);
  p.path(red, [-12, -48], [12, -42], [-12, -40]);
  g.restore();
}

function resort(p: Page) {
  const r = sampler(18041);
  p.fill('#b69771');
  p.fill('#89aeac', 6, 6, 228, 228);
  p.oval('#e9bf62', 165, 87, 57);
  p.path('#637067', [6, 140], [57, 91], [88, 107], [172, 100], [234, 82], [234, 154], [6, 154]);
  p.path(
    '#344841',
    [6, 124],
    [16, 107],
    [79, 134],
    [129, 117],
    [188, 104],
    [234, 122],
    [234, 157],
    [6, 157],
  );
  p.fill('#22535e', 6, 135, 228, 98);
  for (let i = 0; i < 133; i++)
    p.fill(
      r() > 0.48 ? '#fbdb9366' : '#10233077',
      7 + r() * 205,
      135 + r() * 94,
      3 + r() * 18,
      1 + r() * 2,
    );
  launch(p, 88, 140);
  p.text('NIGHT FERRY', cream, 120, 32, 34, 203, 'center', 'serif', 800);
  p.line(cream, 1, [20, 52], [220, 52]);
  p.text('BALCONY DECK', news, 17, 205, 18, 205);
  p.text('21:15   /   PIER 4', news, 17, 220, 12, 201);
}
function concert(p: Page) {
  p.fill(sooty);
  for (let i = 0; i < 12; i++) {
    const y = i * 12;
    p.path(i % 2 === 0 ? rust : red, [4, y], [130, 70], [4, y + 11]);
    p.path(i % 2 === 0 ? rust : red, [236, y], [130, 70], [236, y + 11]);
  }
  for (let i = 0; i < 4; i++)
    p.oval([sooty, news, red, sooty][i], 122, 83, 74 - i * 14, 66 - i * 14);
  // Copper disc and the radial serrations of a heavy shellac pressing.
  for (let k = 0; k < 13; k++) {
    p.g.beginPath();
    p.g.strokeStyle = k % 3 ? '#bd7645' : '#80402e';
    p.g.lineWidth = 1;
    p.g.ellipse(122, 83, 9 + k * 4.5, 8 + k * 4, 0, 0, 2 * PI);
    p.g.stroke();
  }
  p.oval(sooty, 122, 83, 21, 19);
  p.text('78', news, 122, 84, 20, 33, 'center');
  p.text('DANCE HALL', cream, 120, 166, 34, 219, 'center', 'sans-serif', 900);
  p.text('ORCHESTRA', rust, 120, 194, 27, 208, 'center', 'serif', 800);
  p.text('FRIDAY    /    22:00', news, 120, 221, 17, 221, 'center');
}
function hands(p: Page) {
  p.fill(cream);
  p.fill(blue, 6, 7, 228, 55);
  p.text('CLEAN HANDS', news, 120, 30, 31, 211, 'center', 'sans-serif', 900);
  p.text('AFTER EVERY SHIFT', cream, 120, 51, 13, 211, 'center');
  p.fill('#87a9a3', 6, 71, 228, 128);
  for (const s of [-1, 1]) {
    const g = p.g;
    g.save();
    g.translate(120 + 32 * s, 148);
    g.rotate(0.27 * s);
    p.oval(cream, 0, 0, 31, 24);
    p.path(cream, [-19, -18], [12, -22], [21, 43], [-19, 49]);
    for (let k = 0; k < 4; k++) {
      const d = 31 + 13 * sin(0.86 * k);
      p.line(cream, 11, [k * 15 - 22, -8], [k * 17 - 26, -d]);
      p.oval(cream, k * 17 - 26, -d, 5.5);
    }
    p.oval(cream, -31 * s, -7, 7, 20, s * -0.5);
    g.restore();
  }
  for (const [x, y, r] of [
    [114, 106, 10],
    [109, 130, 5],
    [123, 91, 6],
    [74, 169, 9],
    [185, 126, 13],
    [177, 94, 5],
  ]) {
    p.oval(blue, x, y, r);
    p.oval(cream, x, y, r - 2);
  }
  p.text('CLINIC   /   03', blue, 13, 220, 21, 211);
}
function county(p: Page) {
  p.fill(news);
  p.fill(red, 6, 8, 228, 51);
  p.text('QUARANTINE', cream, 120, 34, 36, 214, 'center', 'sans-serif', 900);
  p.line(sooty, 2, [10, 67], [230, 67]);
  p.text('DISTRICT 8', sooty, 11, 82, 19, 216);
  p.copy('#685d47', 12, 98, 120, 10, 5.1);
  p.copy('#685d47', 12, 160, 216, 6, 4.82);
  p.fill(sooty, 141, 95, 88, 56);
  p.line(
    news,
    3,
    [143, 126],
    [166, 126],
    [175, 108],
    [185, 141],
    [197, 119],
    [206, 126],
    [228, 126],
  );
  p.line(sooty, 1, [10, 197], [230, 197]);
  p.text('RESTRICTED ACCESS', red, 10, 214, 20, 223);
  p.bars(sooty, 11, 229, 218, 6);
}
function pier(p: Page) {
  p.fill('#314b55');
  p.fill('#69817a', 7, 45, 226, 152);
  p.oval('#d6ad6b', 83, 106, 49);
  for (let j = 0; j < 2; j++) {
    const a = 61 - j * 11,
      b = 131 + j * 3,
      y = 124 + j * 7;
    let last: Pt = [b + a, y];
    for (let i = 1; i <= 24; i++) {
      const t = (PI * i) / 12,
        at: Pt = [b + cos(t) * a, y + sin(t) * a * 0.863];
      p.line('#192932', 3, last, at);
      if (!j && i % 2) {
        p.line('#2c3534', 1, at, [b, y]);
        p.fill('#2c3534', at[0] - 6, at[1], 11, 11);
        p.fill('#d0a346', at[0] - 4, at[1] + 3, 7, 2);
      }
      last = at;
    }
    p.line('#2c3534', 4, [b - 31, 196], [b, y], [b + 31, 196]);
  }
  p.fill(sooty, 7, 181, 226, 16);
  for (let i = 0; i < 33; i++) p.oval('#ffe59a', 10 + i * 6.79, 185, 1.43);
  p.text('SNOOZELAND', '#fee2a2', 120, 28, 33, 217, 'center', 'serif', 900);
  p.text('NIGHT PASS', cream, 120, 219, 25, 219, 'center');
}
function mountain(p: Page) {
  const g = p.g,
    r = sampler(47023);
  const sky = g.createLinearGradient(0, 0, 87, 176);
  sky.addColorStop(0, '#416977');
  sky.addColorStop(1, '#fed2a2');
  g.fillStyle = sky;
  g.fillRect(0, 0, 240, 240);
  p.oval('#fddda8', 155, 87, 14, 19);
  for (let i = 0; i < 4; i++) {
    let h = 118 + i * 20;
    const c = ['#b78c70', '#916656', '#484a40', '#263b37'][i];
    for (let x = 0; x < 240; x++) {
      const y =
        h +
        28 * sin(x * 0.03 + i * 2.1) +
        21 * cos(x * 0.052 + i * 1.25) +
        2 * sin(x * 0.44) +
        12 * r();
      p.fill(c, x, y, 1.5, 229);
    }
  }
  for (let j = 0; j < 18; j++) {
    const x = r() * 277 - 18,
      h = r() * 84 + 38;
    p.line('#142f2b', 1, [x, 211], [x, 230 - h]);
    for (let k = 0; k < h - 18; k += 2) {
      const y = 236 - h + k;
      p.line('#142f2b', 2, [x - 1 - k * 0.2 * r(), y + 4], [x, y], [x + 1 + k * 0.2 * r(), y + 2]);
    }
  }
  p.fill('#1d3028', 0, 213, 240, 27);
  for (let i = 0; i < 3; i++) {
    const x = 72 + i * 13,
      y = 42 + 7 * cos(1.82 * i);
    p.line(blue, 1.5, [x - 7, y - 4], [x, y], [x + 6, y - 4]);
  }
}
export function broadside(p: Page) {
  if (p.id === inkplate.sleepClinic) {
    p.fill('#243744');
    p.fill('#1e2a33', 10, 12, 220, 218);
    p.oval('#d8bd7d', 114, 101, 53, 56);
    p.oval('#1e2a33', 139, 86, 49, 53);
    const r = sampler(919);
    for (let i = 0; i < 35; i++)
      p.oval('#fff3d48e', 18 + r() * 204, 42 + r() * 122, 1.63 * r() + 0.32);
    p.text('DREAMWELL', cream, 120, 29, 24, 190, 'center', 'serif', 700);
    const line: Pt[] = [];
    for (let x = 20; x < 221; x += 3) {
      const a = Math.exp(-Math.pow((x - 126) / 28, 2));
      line.push([x, 123 + cos(x * 0.47) * (4 + 21 * a) + 2.3 * sin(0.41 * x)]);
    }
    p.line('#e2d9ba', 2, ...line);
    p.text('SLEEP CLINIC', news, 120, 184, 27, 188, 'center', 'sans-serif', 900);
    p.text('LEVEL 3', cream, 120, 209, 17, 166, 'center');
  } else [county, resort, hands, concert, pier, mountain][p.id - inkplate.quarantine](p);
  offset(p);
}

export function plates(p: Page) {
  if (p.id === inkplate.emergency) {
    for (const [i, c] of [blue, red].entries()) {
      const y = i * 120;
      p.fill(c, 0, y, 240, 120);
      p.line(cream, 1.5, [8, y + 9], [232, y + 9], [232, y + 111], [8, y + 111], [8, y + 9]);
      p.text(i ? 'ER' : 'WARD 3', cream, 122, y + 44, 53, 196, 'center', 'sans-serif', 800);
      p.text(i ? 'EMERGENCY' : 'INPATIENT', cream, 120, y + 88, 20, 208, 'center', 'sans-serif');
    }
  } else {
    p.fill('#e7b336', 0, 0, 120, 120);
    p.line(sooty, 6, [17, 82], [60, 13], [103, 82], [17, 82], [60, 13]);
    p.line(sooty, 8, [60, 36], [60, 58]);
    p.oval(sooty, 60, 70, 4);
    p.text('WARNING', sooty, 60, 99, 19, 109, 'center', 'sans-serif', 900);
    p.fill('#195548', 120, 0, 120, 120);
    p.text('EXIT', cream, 180, 58, 69, 87, 'center', 'sans-serif', 900);
    p.fill('#e7e6d7', 0, 120, 120, 120);
    p.fill('#184c40', 13, 164, 94, 32);
    p.fill('#184c40', 44, 133, 32, 94);
    p.fill('#922719', 120, 120, 120, 120);
    p.text('NO ENTRY', cream, 180, 180, 42, 104, 'center', 'sans-serif', 900);
  }
  offset(p);
}
