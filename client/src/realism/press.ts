import { broadside, plates } from './lithographs';
import { movie } from './picturehouse';
// A single per-context press sheet. The only source is this drawing
// program. Coordinates are in the live area of a label (240 x 240)
// or an equipment screen (496 x 240). Colours are display encoded.
import { t } from '../i18n';
import { inkplate, operations } from './imprint';
import { hash2 } from '../../../shared/level';
const { sin, cos, PI, exp, pow } = Math;
type Context = CanvasRenderingContext2D;
type Vertex = readonly [number, number];
const dark = '#172321',
  mint = '#a6e5c4',
  cream = '#e7dec3',
  red = '#93392a',
  white = '#e1e5db';
export class Page {
  constructor(
    readonly g: Context,
    readonly id: number,
  ) {}
  fill(colour: string, x = 0, y = 0, w = 496, h = 240) {
    this.g.fillStyle = colour;
    this.g.fillRect(x, y, w, h);
  }
  text(
    message: string,
    colour: string,
    x: number,
    y: number,
    size = 14,
    width = 475,
    align: CanvasTextAlign = 'left',
    face = 'monospace',
    weight = 600,
  ) {
    const c = this.g;
    c.fillStyle = colour;
    c.font = `${weight} ${size}px ${face}`;
    c.textBaseline = 'middle';
    c.textAlign = align;
    c.fillText(t(message), x, y, width);
  }
  line(colour: string, width: number, ...points: Vertex[]) {
    const c = this.g;
    c.strokeStyle = colour;
    c.lineWidth = width;
    c.beginPath();
    for (const [x, y] of points) c.lineTo(x, y);
    c.stroke();
  }
  path(colour: string, ...points: Vertex[]) {
    const c = this.g;
    c.fillStyle = colour;
    c.beginPath();
    for (const [x, y] of points) c.lineTo(x, y);
    c.closePath();
    c.fill();
  }
  oval(colour: string, x: number, y: number, r: number, h = r, turn = 0) {
    const c = this.g;
    c.fillStyle = colour;
    c.beginPath();
    c.ellipse(x, y, r, h, turn, 0, PI * 2);
    c.fill();
  }
  bars(colour: string, x: number, y: number, w: number, h: number, n = 47) {
    for (let i = 0; i < n; i++)
      if (i % 2 === 0 || hash2(121 + i * 7, 91) < 0.38)
        this.fill(
          colour,
          x + (w * i) / n,
          y,
          (w * (hash2(i * 79, this.id) > 0.6 ? 0.478 : 0.827)) / n,
          h,
        );
  }
  copy(colour: string, x: number, y: number, w: number, n: number, leading = 5) {
    for (let i = 0; i < n; i++) {
      let at = x;
      for (let j = 0; j < 19; j++) {
        const size = 3 + 15 * hash2(31 * j + 17, i + this.id);
        if (at + size > x + w) break;
        this.fill(colour, at, y + i * leading, size, leading * 0.49);
        at += size + 1.86;
      }
    }
  }
}
function traces(p: Page) {
  p.fill('#0e1f22');
  p.fill('#263c3d', 0, 0, 496, 30);
  p.text('SLEEP LAB', mint, 10, 16, 16, 147);
  p.text('A04   02  15  47', cream, 480, 16, 15, 277, 'right');
  for (let i = 0; i < 3; i++) {
    const y = 72 + i * 66;
    const c = [mint, '#ebbd65', '#79c8ec'][i];
    p.line('#2f4c4b', 1, [11, y + 31], [485, y + 31]);
    p.text(['ECG', 'SpO2', 'RESP'][i], c, 12, y - 26, 12);
    p.text(['64', '97', '16'][i], c, 479, y, 54, 100, 'right', 'sans-serif');
    const arr: Vertex[] = [];
    for (let x = 0; x < 366; x++) {
      const s = (((x + 23 + i * 9) % 94) - 47) / 42;
      const hump = (ctr: number, k: number) => exp(-pow((s - ctr) * k, 2));
      const dy =
        i === 0
          ? hump(-0.46, 10) * 0.19 -
            hump(-0.15, 24) * 0.13 +
            hump(0, 17) -
            hump(0.1, 29) * 0.51 +
            hump(0.54, 7) * 0.25
          : i === 1
            ? hump(0.11, 4) * 0.86 + hump(0.51, 5) * 0.351 - 0.37
            : 0.51 * sin(x * 0.035) + 0.14 * cos(x * 0.067);
      arr.push([x + 11, y - 26 * dy + 0.37 * sin(x * 0.61)]);
    }
    p.line(c, 2.13, ...arr);
  }
}
function grid(p: Page) {
  const a = '#e5b663',
    b = '#91b4b1',
    c = '#5a8b88';
  p.fill('#152528');
  p.fill(a, 0, 0, 496, 35);
  p.text('TRANSFER CONTROL', dark, 13, 19, 21, 341);
  p.text('02 / 17', dark, 482, 19, 17, 107, 'right');
  p.line(
    c,
    4,
    [14, 91],
    [58, 91],
    [58, 162],
    [234, 162],
    [234, 59],
    [376, 59],
    [376, 104],
    [210, 104],
  );
  p.line(c, 4, [80, 58], [135, 58], [135, 89], [290, 89], [290, 164], [477, 164]);
  for (const [i, x, y] of [
    [8, 107, 91],
    [9, 174, 91],
    [7, 258, 168],
    [0, 321, 167],
    [2, 441, 68],
  ]) {
    const col = i === 9 ? a : b;
    p.oval(col, x, y, 22, 7);
    p.fill(col, x - 22, y, 44, 32);
    p.oval(col, x, y + 32, 22, 7);
    p.text('0' + i, dark, x, y + 16, 17, 41, 'center');
    p.oval('#283a3a', x, y, 18, 3.5);
  }
  p.fill('#392b27', 8, 207, 480, 27);
  p.fill(a, 9, 210, 7, 21);
  p.text('FAULT   09', a, 23, 220, 18, 168);
  p.text('B-201  /  148.6', cream, 481, 220, 15, 211, 'right');
}
function feeds(p: Page) {
  p.fill('#0c1615');
  const c = p.g;
  for (let i = 0; i < 4; i++) {
    c.save();
    c.translate(8 + (i % 2) * 244, 7 + (i >> 1) * 116);
    c.beginPath();
    c.rect(0, 0, 236, 109);
    c.clip();
    const v = 72 + hash2(i, 14) * 84;
    p.fill('#54655f');
    p.path('#283737', [0, 0], [236, 0], [v, 55]);
    p.path('#61716c', [0, 109], [236, 109], [v, 55]);
    p.line('#314644', 2, [0, 94], [v, 55], [236, 94]);
    p.fill('#394743', v - 22, 42, 44, 25);
    for (let k = 0; k < 4; k++) {
      const x = pow(0.53, k);
      const s = i % 2 ? -1 : 1;
      const u = (s > 0 ? 225 : 11) - v;
      p.path(
        '#243331',
        [v + x * u, 55 - 41 * x],
        [v + x * u, 55 + 47 * x],
        [v + x * u * 0.81, 55 + 38 * x],
        [v + x * u * 0.81, 55 - 34 * x],
      );
      p.fill('#afc2ad', v - 31 * x, 49 - 43 * x, 62 * x, 6 * x);
      p.fill('#74857a', v - 32 * x, 65 + 43 * x, 63 * x, 4 * x);
    }
    if (i === 1 || i === 3)
      for (let k = 0; k < (i === 1 ? 2 : 1); k++) {
        const x = v + 32 - k * 61,
          y = 47 + k * 3;
        p.oval('#1e2827', x, y, 4.8, 6);
        p.oval('#1e2827', x, y + 14, 8, 12);
        for (const s of [-1, 1]) p.line('#212c2c', 4, [x + s * 4, y + 17], [x + s * 6, y + 35]);
      }
    for (let k = 1; k < 109; k += 2) p.fill('#19262345', 0, k, 236, 1);
    p.fill('#0a151988', 3, 3, 93, 18);
    p.text('CAM   0' + (i + 1), white, 8, 13, 14, 87);
    p.text('02 15 47', white, 229, 100, 10, 94, 'right');
    c.restore();
  }
}
function list(p: Page, market: boolean) {
  const c = market ? '#c9df93' : '#90c9dd';
  p.fill(market ? '#1b2f27' : '#182735');
  p.fill(c, 10, 11, 476, 31);
  p.text(market ? 'SALES  /  QUAY' : 'INTAKE  /  WARD 2', dark, 18, 27, 19, 346);
  p.text(market ? '13' : '08', dark, 477, 27, 19, 53, 'right');
  for (let i = 0; i < 7; i++) {
    let y = i * 21 + 58;
    if (i === 5) p.fill(market ? '#405b3b' : '#385669', 9, y - 10, 474, 20);
    const code = 5573 + 79 * i;
    p.text('0' + code, c, 17, y, 14);
    const item = market
      ? ['WATER', 'CRACKERS', 'TISSUE', 'RICE', 'COFFEE', 'BATTERIES', 'MILK'][i]
      : ['M. CHIN', 'R. HILL', 'L. WONG', 'S. LIM', 'A. KIM', 'V. TSE', 'T. HART'][i];
    p.text(item, c, 111, y, 14, 145);
    if (!market)
      p.text(
        '0' + (i < 3 ? '1' : '2') + ' ' + ['40', '48', '57', '03', '04', '14', '15'][i],
        c,
        267,
        y,
        14,
      );
    p.text(
      market ? (i * 2.1 + 5).toFixed(2) : '0' + i + '    A' + (i + 3),
      c,
      472,
      y,
      15,
      123,
      'right',
    );
  }
  p.line(c, 2, [13, 200], [483, 200]);
  if (market) {
    p.text('TOTAL', c, 17, 219, 20);
    p.text('79.10', white, 474, 219, 23, 115, 'right');
  } else {
    p.text('LINK LOST', '#f0b674', 17, 219, 18);
    p.fill(c, 129, 211, 12, 17);
  }
}
function picture(p: Page) {
  p.fill('#182036');
  for (let i = 0; i < 53; i++) {
    p.fill(
      i % 3 ? '#41617a' : '#efd393',
      hash2(i, 34) * 496,
      hash2(87, i) * 133,
      0.86 + (i % 3),
      2,
    );
  }
  p.oval('#e99369', 254, 129, 105);
  p.oval('#192a46', 294, 114, 97);
  for (let j = 0; j < 2; j++) {
    const base = j ? 203 : 174;
    for (let x = 0; x < 496; x += 9) {
      const y = base - hash2(x, 51 + j) * 54;
      p.fill(j ? '#191b2f' : '#333356', x, y, 10, 240);
      for (let b = y + 6; b < base; b += 6)
        if (hash2(x, b) < 0.43) p.fill('#e6a86c', x + 2, b, 3, 3);
    }
  }
  p.text('NIGHT SHIFT', '#87313c', 250, 114, 64, 419, 'center', 'sans-serif', 900);
  p.text('NIGHT SHIFT', '#f3ddbc', 247, 108, 64, 419, 'center', 'sans-serif', 900);
  p.text('INSERT COIN', '#97c2c3', 248, 205, 19, 331, 'center');
}
function listings(p: Page, rail: boolean) {
  const amber = rail ? '#f4bb6d' : '#efc9af';
  p.fill(rail ? '#241e1c' : '#22181e');
  p.fill(rail ? '#73332a' : '#84202b', 0, 0, 496, 52);
  p.text(rail ? 'DEPARTURES' : 'LATE SHOW', cream, 13, 27, 37, 359, 'left', 'sans-serif', 900);
  p.text('22 30', white, 479, 28, 23, 100, 'right');
  const titles = rail
    ? ['NORTH STATION', 'OLD HARBOUR', 'WEST END', 'QUAY']
    : ['NIGHT SHIFT', 'NORTHBOUND', 'THE DIVER', 'THE LONG WAY'];
  for (const [i, title] of titles.entries()) {
    const y = 81 + i * 42;
    p.text(title, amber, 14, y, 23, 279);
    p.text(
      rail ? '--   --' : '2' + (i < 2 ? 2 : 3) + '   ' + [15, 45, '00', 20][i],
      amber,
      399,
      y,
      21,
      113,
      'right',
    );
    p.fill('#624b42', 421, y - 15, 63, 30);
    p.text('0' + (i + 1), white, 453, y, 19, 43, 'center');
    p.fill('#755245', 10, y + 19, 477, 1);
  }
}
const screen = [
  traces,
  grid,
  feeds,
  (p: Page) => list(p, false),
  (p: Page) => list(p, true),
  picture,
  (p: Page) => listings(p, false),
  (p: Page) => listings(p, true),
];

function paper(p: Page) {
  const id = p.id;
  const n = inkplate;
  p.fill(cream);
  if (id === n.notice || id === n.file) {
    const c = id === n.notice ? red : '#345a57';
    p.fill(c, 11, 12, 218, 39);
    p.text(
      id === n.notice ? 'QUARANTINE' : 'INTAKE',
      cream,
      120,
      32,
      25,
      196,
      'center',
      'sans-serif',
      800,
    );
    p.copy(c, 15, 63, 136, 3, 7);
    p.fill(c, 177, 62, 46, 46);
    p.fill(cream, 183, 79, 34, 12);
    p.fill(cream, 194, 68, 12, 34);
    p.fill(c, 15, 114, 210, 2);
    p.copy(dark, 15, 127, 211, 9, 6);
    p.bars(dark, 15, 201, 91, 23);
    p.text('08  0716', dark, 222, 212, 16, 91, 'right');
  } else if (id === n.postcard) {
    p.fill('#859996', 12, 12, 216, 191);
    p.oval('#cc9765', 169, 75, 37);
    p.path(
      '#545f5d',
      [12, 129],
      [70, 63],
      [96, 95],
      [120, 70],
      [201, 148],
      [228, 112],
      [228, 184],
      [12, 183],
    );
    p.fill('#4a6970', 12, 142, 216, 61);
    for (let i = 0; i < 17; i++)
      p.fill('#dfab79', 152 + hash2(i, 7) * 20, 143 + hash2(i, 9) * 53, 8 + hash2(i, 17) * 24, 2);
    p.path('#dcd8c3', [44, 146], [69, 92], [69, 146]);
    p.path('#e7d1ac', [73, 102], [95, 146], [73, 146]);
    p.path(dark, [40, 149], [103, 149], [94, 157], [49, 157]);
    p.text('OLD HARBOUR', red, 120, 220, 17, 205, 'center', 'serif');
  } else if (id === n.route) {
    p.fill('#b0bfae');
    for (let x = 0; x < 9; x++)
      for (let y = 0; y < 9; y++)
        p.fill(hash2(x, y) < 0.2 ? '#96a78f' : cream, 30 * x, 27 * y, 27, 24);
    p.line('#678c92', 28, [0, 186], [93, 156], [155, 156], [252, 80]);
    p.line(red, 5, [17, 10], [17, 92], [63, 132], [205, 132], [205, 208]);
    p.line(dark, 5, [45, 33], [163, 33], [163, 184], [241, 184]);
    for (const [x, y] of [
      [17, 92],
      [123, 132],
      [163, 132],
      [45, 33],
      [163, 33],
      [205, 208],
    ]) {
      p.oval(dark, x, y, 8);
      p.oval(white, x, y, 5);
    }
    p.fill(cream, 10, 195, 140, 34);
    p.text('TRANSIT', dark, 79, 212, 21, 119, 'center');
  } else if (id === n.fragile) {
    p.fill('#b3412d');
    p.fill(cream, 11, 13, 218, 213);
    for (const x of [62, 175]) {
      p.fill(red, x - 10, 82, 20, 63);
      p.path(red, [x - 34, 84], [x, 31], [x + 34, 84]);
    }
    p.fill(red, 22, 151, 196, 9);
    p.text('FRAGILE', red, 120, 195, 34, 186, 'center', 'sans-serif', 900);
  } else if (id === n.numbers) {
    p.fill('#c1baa2');
    p.bars(dark, 10, 10, 218, 56, 93);
    p.text('0083629304', dark, 120, 83, 22, 204, 'center');
    p.fill(dark, 14, 102, 212, 5);
    p.text('H29', dark, 120, 165, 94, 195, 'center', 'sans-serif', 900);
    p.copy(dark, 13, 222, 211, 2, 4);
  } else if (id === n.alert) {
    p.fill('#dfa848');
    p.fill(dark, 8, 8, 224, 49);
    p.text('WARNING', '#efb54c', 120, 32, 32, 194, 'center', 'sans-serif', 900);
    p.path(dark, [120, 66], [51, 175], [189, 175]);
    p.path('#dfa848', [120, 84], [67, 166], [173, 166]);
    p.fill(dark, 115, 109, 10, 29);
    p.oval(dark, 120, 151, 6);
    p.text('HIGH VOLTAGE', dark, 120, 206, 23, 207, 'center', 'sans-serif', 900);
  } else {
    p.text('WAYBILL', dark, 11, 19, 21, 164);
    p.fill(red, 177, 9, 53, 39);
    p.text('A2', cream, 204, 29, 24, 42, 'center');
    p.copy(dark, 11, 40, 151, 3, 6);
    for (let j = 0; j < 4; j++) {
      p.fill(dark, 11, 68 + j * 29, 218, 2);
      p.copy(dark, 13, 74 + j * 29, 209, 3, 6);
    }
    p.bars(dark, 13, 190, 156, 37, 79);
    p.text('041', red, 228, 209, 22, 54, 'right');
  }
}
export function press() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 2048;
  const c = cv.getContext('2d')!;
  function cell(i: number, paint: (p: Page) => void) {
    const w = i === inkplate.feature ? 1264 : i < 16 || (i >= 24 && i <= 30) ? 496 : 240;
    const x = (i % 8) * 256 + 8,
      y = (i >> 3) * 256 + 8;
    c.save();
    c.translate(x, y);
    c.beginPath();
    c.rect(0, 0, w, 240);
    c.clip();
    paint(new Page(c, i));
    c.restore();
    // Duplicate the rim out to the edge, including corners. WebGL can
    // then select its mip level without sampling a different label.
    for (const s of [0, 1]) {
      c.drawImage(cv, x + s * (w - 1), y, 1, 240, x - 8 + s * (w + 8), y, 8, 240);
      c.drawImage(cv, x - 8, y + s * 239, w + 16, 1, x - 8, y - 8 + s * 248, w + 16, 8);
    }
  }
  screen.forEach((fn, i) => cell(i * 2, fn));
  for (let i = 16; i < 24; i++) cell(i, paper);
  for (let j = 24; j <= 28; j += 2) cell(j, coin);
  for (let j = 32; j <= 35; j++) cell(j, marque);
  for (let j = 36; j <= 39; j++) cell(j, canteen);
  for (let j = 40; j < 44; j++) cell(j, cargo);
  cell(inkplate.dispatch, (p) => {
    const red = '#b72e23',
      ivory = '#fff2d6';
    p.fill('#501916', 0, 0, 496, 240);
    p.fill(red, 5, 8, 486, 224);
    for (const y of [25, 210]) p.fill('#ec8b61', 19, y, 458, 4);
    p.text('DISPATCH', ivory, 248, 121, 116, 440, 'center', 'sans-serif', 800);
  });
  cell(inkplate.collection, collection);
  cell(inkplate.shipping, shippingMarks);
  cell(inkplate.serial, (p) => {
    const strings = [
      'MBRU 350842 1',
      'BNKU 827703 4',
      'MPDU 107259 6',
      'DWRU 512772 9',
      'SBAU 657055 8',
      'QAXU 928313 3',
      'BFSU 570881 0',
      'SSCU 952935 3',
    ];
    p.fill('#272923');
    for (let j = 0; j < 8; j++) {
      const y = j * 30;
      p.text(strings[j], cream, 116, y + 16, 23, 211, 'center', 'monospace', 700);
      p.line(cream, 1, [201, y + 4], [226, y + 4], [226, y + 26], [201, y + 26], [201, y + 4]);
    }
  });
  cell(inkplate.rule, (p) => {
    p.fill('#ddcfad');
    const c = p.g;
    c.strokeStyle = '#542f1e';
    c.lineWidth = 3;
    c.strokeRect(9, 11, 222, 219);
    p.text('NO SLEEPING', red, 119, 76, 51, 197, 'center', 'sans-serif', 900);
    p.text('ON THE SOFAS', dark, 118, 129, 42, 198, 'center', 'sans-serif', 800);
    for (let j = 0; j < 3; j++)
      p.line(red, 4, [32 + 4 * j, 171 + j * 11], [117, 169 + j * 11], [213 - 7 * j, 166 + j * 9]);
  });
  cell(inkplate.sleepClinic, broadside);
  cell(inkplate.feature, feature);
  for (let i = inkplate.quarantine; i <= inkplate.mountain; i++) cell(i, broadside);
  cell(inkplate.emergency, plates);
  cell(inkplate.safety, plates);
  cell(inkplate.operation, (p) => {
    const h = 240 / operations.length;
    operations.forEach((label, i) => {
      const safety = i < 3;
      p.fill(safety ? '#9c3025' : i === 6 ? '#e3af45' : '#263938', 0, i * h, 240, h);
      p.text(
        label,
        i === 6 ? dark : cream,
        120,
        (i + 0.537) * h,
        21,
        214,
        'center',
        'sans-serif',
        720,
      );
      for (let x of [5, 235]) p.oval('#988976', x, i * h + h * 0.5, 2.2, 2.2);
    });
  });
  cell(inkplate.address, (p) => {
    p.fill('#e8dfc7');
    for (let i = 0; i < 16; i++) {
      const x = 30 + 60 * (i % 4),
        y = 30 + 60 * (i >> 2);
      p.text(String(10 + i), '#24353b', x, y, 49, 48, 'center', 'serif', 900);
    }
  });
  return cv;
}

function coin(p: Page) {
  const n = (p.id - 24) >> 1;
  const shade = ['#13354a', '#391c30', '#171529'][n];
  const hot = ['#76e4dc', '#f7a34a', '#e7a5ed'][n];
  const cold = ['#32658a', '#813940', '#44397f'][n];
  const label = ['TIDELINE', 'HOT RAIL', 'ORBIT'][n];
  p.fill(shade);
  if (n === 0) {
    for (let i = 0; i < 9; i++) {
      const x = 82 * i;
      p.path('#7bd2dd23', [x, 0], [x + 67, 0], [x - 61, 180], [x - 82, 150]);
      for (let j = 0; j < 9; j++) {
        const r = hash2(j + 91, i);
        p.oval('#7eacbf75', x - 46 + hash2(i, j) * 47, r * 180, 1 + r);
      }
    }
    for (let i = 0; i < 32; i++) {
      const x = 16 * i,
        h = 48 * hash2(i, 77);
      p.fill(cold, x, 207 - h, 19, 32 + h);
      if (i % 5 === 1 || i % 6 === 1)
        p.line(cold, 6, [x, 188], [x, 158], [x - 17, 149], [x - 21, 127]);
    }
    p.oval('#071c29', 287, 141, 87, 21);
    p.fill('#0a2026', 251, 109, 53, 29);
    p.fill('#0a2026', 260, 88, 7, 29);
    p.path('#0a2026', [221, 140], [183, 115], [183, 168]);
    for (let i = 0; i < 5; i++) p.oval(hot, 261 + 18 * i, 141, 5, 4);
  } else if (n === 1) {
    for (let i = 0; i < 18; i++) {
      const y = 16 * i,
        a = hash2(i, 66) * 0.71;
      p.path(i % 2 ? cold : '#582542', [240, 79], [0, y], [0, y + 9]);
      p.path(i % 2 ? cold : '#6d3743', [240, 79], [496, y], [496, y + 12]);
      p.fill(hot, hash2(i, 7) * 423, y, 17 + 59 * a, 2);
    }
    p.path('#272031', [211, 92], [53, 240], [475, 240], [250, 92]);
    for (const s of [-1, 1]) p.line('#fcbe67', 7, [232, 92], [233 + s * 146, 240]);
    p.path('#722830', [176, 91], [327, 84], [333, 161], [326, 175], [173, 174]);
    p.fill('#211d28', 181, 98, 140, 44);
    p.fill('#9b462f', 241, 91, 8, 55);
    p.fill(hot, 176, 146, 151, 6);
    for (const x of [193, 311]) p.oval('#fffbdd', x, 162, 7);
  } else {
    for (let i = 0; i < 171; i++)
      p.oval(
        i % 3 ? cold : hot,
        hash2(47, i) * 496,
        hash2(i, 847) * 236,
        0.27 + 1.27 * hash2(i, 13),
      );
    p.oval(cold, 281, 133, 69);
    p.oval('#c96690', 287, 132, 66);
    p.oval('#e69687', 296, 126, 57);
    p.oval('#301d46', 265, 147, 56);
    p.path('#b4d0e1', [69, 202], [444, 72], [389, 99], [190, 164]);
    for (const x of [60, 102, 374, 410])
      p.path(hot, [x, 173], [x - 5, 193], [x, 189], [x + 5, 193]);
  }
  for (let i = 0; i < 6; i++)
    p.text(label, cold, 251, 55 - i * 2, 58, 418, 'center', 'sans-serif', 900);
  p.text(label, hot, 249, 42, 58, 418, 'center', 'sans-serif', 900);
  p.text('INSERT COIN', cream, 248, 214, 19, 341, 'center');
}
function marque(p: Page) {
  const id = p.id - 32;
  const hot = ['#efb562', '#94d1d6', '#ef8d52', '#d6a4d9'][id];
  const cold = ['#692e38', '#125265', '#96332e', '#443963'][id];
  const label = ['NIGHT SHIFT', 'TIDELINE', 'HOT RAIL', 'ORBIT'][id];
  p.fill(hot);
  p.fill(cold, 3, 13, 234, 214);
  p.fill('#241d29', 5, 21, 230, 198);
  for (let i = 0; i < 13; i++) {
    const x = i * 20;
    p.path(cold, [x, 24], [x - 25, 215], [x - 17, 215]);
  }
  p.text(label, cold, 121, 134, 156, 218, 'center', 'sans-serif', 900);
  p.text(label, hot, 119, 117, 156, 218, 'center', 'sans-serif', 900);
}

function canteen(p: Page) {
  const bean = '#482c20',
    eggshell = '#dac393',
    cherry = '#a03524',
    pine = '#225453';
  if (p.id === inkplate.menu) {
    p.fill(eggshell);
    p.fill(cherry, 0, 0, 240, 12);
    p.fill(pine, 0, 34, 240, 15);
    for (let j = 0; j < 17; j++)
      for (let i = 0; i < 2; i++) p.fill((i + j) % 2 ? bean : eggshell, 14 * j, 226 + i * 7, 14, 7);
    p.oval(bean, 120, 39, 96, 29);
    p.oval(eggshell, 120, 39, 93, 26);
    p.text('ALL NIGHT', bean, 120, 39, 30, 154, 'center', 'serif', 900);
    p.text('BREAKFAST', cherry, 120, 78, 16, 196, 'center', 'sans-serif');
    p.line(cherry, 1.5, [14, 87], [226, 87]);
    for (let j = 0; j < 4; j++) {
      const y = 100 + j * 32;
      p.text(['TWO EGGS', 'HOUSE WAFFLE', 'FRENCH TOAST', 'HOT COFFEE'][j], pine, 13, y, 15, 151);
      p.text(['4.50', '6.00', '5.00', '1.20'][j], bean, 223, y, 14, 49, 'right');
      p.copy(bean, 14, y + 11, 206, 2, 4);
    }
  } else if (p.id === inkplate.box) {
    p.fill('#b88c57');
    for (const s of [0, 1]) {
      for (let j = 0; j < 12; j++)
        for (let k = 0; k < 2; k++)
          if ((k + j) % 2 === s) p.fill(cherry, j * 20, 212 * s + k * 14, 20, 14);
    }
    p.oval(cherry, 120, 120, 83);
    p.oval('#b88c57', 120, 120, 77);
    p.oval(cherry, 120, 120, 72);
    p.path(eggshell, [86, 82], [120, 52], [159, 82], [139, 103], [100, 103]);
    p.path(pine, [89, 87], [154, 85], [120, 170]);
    for (let i = 0; i < 6; i++) p.oval(eggshell, 109 + 14 * sin(i * 13.9), 97 + i * 7, 6.67);
    p.fill(eggshell, 7, 96, 226, 51);
    p.text('PIZZA', cherry, 120, 125, 58, 201, 'center', 'serif', 900);
    p.text('SINCE 1964', eggshell, 120, 170, 13, 86, 'center');
    p.text('HOT • FRESH', pine, 120, 202, 12, 201, 'center');
  } else if (p.id === inkplate.cafe) {
    p.fill('#ded2b1');
    for (let i = 0; i < 3; i++) p.fill(i === 1 ? cherry : pine, 10, 11 + i * 8, 220, 5);
    p.text('COFFEE', bean, 120, 77, 61, 215, 'center', 'serif', 900);
    p.text('REGULAR', cherry, 120, 123, 27, 198, 'center', 'serif');
    p.oval(pine, 120, 181, 101, 31);
    p.text('24 HRS', eggshell, 120, 181, 39, 147, 'center', 'sans-serif', 900);
  } else {
    p.fill(cherry);
    p.fill('#d4c8a7', 9, 12, 222, 216);
    p.fill(cherry, 12, 15, 216, 210);
    p.text('SORRY', eggshell, 120, 63, 48, 161, 'center', 'serif');
    p.text('CLOSED', cream, 120, 141, 101, 198, 'center', 'sans-serif', 900);
    p.line(eggshell, 3, [28, 202], [212, 202]);
  }
}

function shippingMarks(p: Page) {
  const bone = '#ffffff',
    night = '#000000';
  p.fill(night);
  p.path(
    bone,
    [8, 51],
    [16, 8],
    [30, 36],
    [43, 8],
    [52, 51],
    [41, 51],
    [38, 32],
    [30, 49],
    [22, 32],
    [18, 51],
  );
  p.text('MALLOW BAY', bone, 59, 32, 34, 174, 'left', 'sans-serif', 950);
  for (let i = 0; i < 3; i++) {
    const y = 75 + i * 12;
    p.line(bone, 6, [6, y + 3], [15, y], [27, y + 3], [38, y], [49, y + 3]);
  }
  p.text('QUAY UNION', bone, 59, 91, 33, 174, 'left', 'serif', 850);
  p.oval(bone, 31, 150, 23);
  p.oval(night, 31, 150, 18);
  p.line(bone, 4, [23, 162], [23, 138], [39, 138], [39, 162], [23, 162]);
  p.line(bone, 3, [15, 150], [49, 150]);
  p.text('FROSTLINE', bone, 63, 149, 34, 170, 'left', 'sans-serif', 700);
  p.line(bone, 3, [64, 167], [231, 167]);
  for (let i = 0; i < 3; i++)
    p.path(bone, [7 + i * 14, 224], [27 + i * 14, 193], [37 + i * 14, 193], [17 + i * 14, 224]);
  p.text('EASTERN', bone, 75, 211, 36, 156, 'left', 'sans-serif', 900);
}
function cargo(p: Page) {
  const deep = '#122421',
    brick = '#87341c',
    box = '#cbb995',
    id = p.id - inkplate.freight;
  p.fill(box);
  p.fill(id % 2 ? brick : deep, 6, 6, 228, 50);
  p.text(
    ['TRANSIT', 'WAREHOUSE', 'COLD CHAIN', 'DOCKSIDE'][id],
    cream,
    120,
    32,
    33,
    203,
    'center',
    'sans-serif',
    900,
  );
  p.line(deep, 4, [12, 157], [228, 157]);
  p.line(deep, 3, [161, 56], [161, 156]);
  p.text(['W71', 'AB3', '04K', 'P-09'][id], deep, 84, 106, 82, 129, 'center', 'sans-serif', 900);
  p.bars(deep, 12, 170, 109, 36, 59);
  p.text('06571' + p.id * 4527, deep, 13, 221, 12, 106);
  if (id === 2) {
    p.text('2–5°', deep, 199, 119, 29, 64, 'center');
    for (let k = 0; k < 3; k++)
      p.line(
        deep,
        3,
        [196 + 17 * sin((k * PI) / 3), 80 + 17 * cos((k * PI) / 3)],
        [196 - 17 * sin((k * PI) / 3), 80 - 17 * cos((k * PI) / 3)],
      );
  } else {
    for (const x of [182, 211]) {
      p.fill(brick, x - 5, 89, 10, 34);
      p.path(brick, [x, 74], [x - 13, 93], [x + 13, 93]);
    }
    p.fill(brick, 171, 126, 52, 6);
  }
  p.copy(deep, 133, 171, 91, 7, 6);
  p.fill(brick, 133, 217, 93, 8);
}

function collection(p: Page) {
  p.fill('#d7d1bd');
  p.fill('#293c3e', 6, 7, 228, 98);
  p.text('CITY WASTE', cream, 120, 61, 71, 211, 'center', 'sans-serif', 900);
  p.text('MUNICIPAL SERVICES', dark, 121, 138, 29, 211, 'center');
  p.line(dark, 3, [13, 163], [227, 163]);
  p.text('LOT  008  314', dark, 121, 197, 41, 203, 'center');
  p.line(dark, 4, [13, 225], [227, 225]);
}

function feature(p: Page) {
  const c = p.g,
    w = 1264;
  const sky = c.createLinearGradient(0, 0, 0, 240);
  sky.addColorStop(0, '#0f1727');
  sky.addColorStop(0.382, '#234052');
  sky.addColorStop(0.734, '#77969b');
  sky.addColorStop(1, '#d59e64');
  c.fillStyle = sky;
  c.fillRect(0, 0, w, 240);
  const glow = c.createRadialGradient(196, 79, 27, 196, 79, 179);
  glow.addColorStop(0, '#ffeea980');
  glow.addColorStop(1, '#8cc4c000');
  c.fillStyle = glow;
  c.fillRect(0, 0, 534, 240);
  for (let i = 0; i < 900; i++)
    p.oval('#d2e6dc80', w * hash2(i, 31), 158 * hash2(i, 24), 0.91 * hash2(i, 437));
  p.oval('#f5e4b6', 196, 79, 51);
  for (let i = 0; i < 396; i++)
    p.oval(
      '#bed2d11a',
      w * hash2(i, 254),
      43 + 154 * hash2(i, 852),
      76 * hash2(i, 755),
      3.7 * hash2(i, 372),
    );
  for (let j = 0; j < 3; j++) {
    for (let x = 0; x < w; x++) {
      let y =
        159 +
        24 * j +
        12 * cos(0.023 * x + j) +
        6 * sin(x * 0.042 + 3) +
        3 * sin(x * 0.071 + 2) +
        hash2(x, j) * 3;
      p.fill(['#416374', '#294656', '#102334'][j], x, y, 1.5, 110);
    }
  }

  for (let i = 0; i < 76; i++) {
    const x = hash2(i, 241) * w;
    if (x > 272 && x < 1108) continue;
    const y = 206 + 16 * hash2(i, 144),
      h = 43 + 84 * hash2(i, 373);
    p.fill('#101e28', x - 2, y - h, 4, h + 8);
    for (let j = 0; j < 12; j++) {
      const u = h * 0.028 + 0.92 * j;
      p.path(
        '#101e28',
        [x, y - h + j * h * 0.06],
        [x - 2.221 * u, y - h + u * 6.3],
        [x + 1.82 * u, y - h + u * 6.5],
      );
    }
  }
  for (let i = 0; i < 10; i++) {
    const x = 950 + i * 36,
      y = 163 + 3 * i;
    p.line('#141f2b', 4, [x, y], [x - 4, y + 71]);
    p.line('#141f2b', 3, [x, y + 12], [x + 45, y + 16]);
    p.line('#141f2b', 3, [x, y + 21], [x + 45, y + 25]);
  }
  for (let i = 0; i < 4; i++) {
    const x = 1004 + i * 53,
      y = 137 - 56 * sin(i * 0.963);
    for (let j = 0; j < 5; j++) p.oval('#e4d5ae', x + j * 5, y + 5 * cos(j * 1.51), 8.1);
    p.oval('#121a24', x + 26, y - 0.5, 5.4, 8.6, 0.76);
    for (let j = 0; j < 2; j++) p.line('#191e2a', 3, [x + 13 * j, y + 8], [x - 6 + j * 23, y + 18]);
  }
  c.shadowBlur = 13;
  c.shadowColor = '#1d1b22';
  c.shadowOffsetY = 3;
  p.text(movie, '#ffe9ac', 623, 106, 67, 714, 'center', 'serif', 700);
  c.shadowBlur = 0;
  c.shadowColor = 'transparent';
  p.line('#f0dca9', 1, [364, 55], [866, 55]);
  p.line('#f0dca9', 1, [394, 151], [835, 151]);
  p.fill('#0b1019', 0, 0, w, 9);
  p.fill('#0b1019', 0, 231, w, 9);
}
