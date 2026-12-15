// 512×168 ink cells. Drawings use metres only at the point of mounting.
// Artwork, diagrams, layout, and weathering generated entirely at runtime.
import { hash2 } from '../../../shared/level';

export const EPHEMERA = {
  wash: 26,
  washFee: 27,
  washGuide: 28,
  linen: 29,
  aid: 30,
  shelter: 31,
  radio: 32,
  triage: 33,
  noticeboard: 34,
  quiet: 35,
  shift: 36,
  sleepers: 37,
  safety: 38,
  incident: 39,
  clockIn: 40,
  inspection: 41,
  departures: 42,
  station: 43,
  garage: 44,
  department: 45,
  treats: 46,
  fleet: 47,
  menu: 48,
  lost: 49,
} as const;
const { PI, cos, sin, floor } = Math;
const slate = '#223434',
  black = '#25271f',
  grey = '#5b6258',
  chalk = '#e6e1cc',
  cream = '#cbbca2';
const blue = '#204451',
  red = '#963f2c',
  jade = '#305343',
  gold = '#c89352',
  white = '#f6f0dc';
type Text = (
  name: string,
  x: number,
  y: number,
  h: number,
  maxWidth: number,
  c: string,
  weight?: string,
  font?: string,
) => void;
type Fill = (color: string, x: number, y: number, w: number, h: number) => void;
export function printCell(g: CanvasRenderingContext2D, id: number, text: Text, box: Fill) {
  const dot = (x: number, y: number, r: number, c: string, s = 1) => {
    g.fillStyle = c;
    g.beginPath();
    g.ellipse(x, y, r, r * s, 0, 0, PI * 2);
    g.fill();
  };
  const curve = (c: string, w: number, coords: [number, number][]) => {
    g.strokeStyle = c;
    g.lineWidth = w;
    g.beginPath();
    coords.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
  };
  const lines = (x: number, y: number, w: number, n: number, ink = slate) => {
    for (let i = 0; i < n; i++)
      box(ink, x, y + i * 6, w * (0.64 + 0.36 * hash2(x + i, y)), i % 3 ? 1.3 : 2.5);
  };
  const panel = (ink: string) => {
    box(ink, 0, 0, 512, 168);
    box(chalk, 8, 9, 496, 150);
    box(ink, 11, 12, 490, 144);
  };
  const xmark = (x: number, y: number, r: number, ink: string) => {
    box(ink, x - r, y - r * 0.303, 2 * r, 0.606 * r);
    box(ink, x - r * 0.303, y - r, 0.606 * r, 2 * r);
  };
  const ribbons = (x: number, y: number, n: number) => {
    for (let j = 0; j < n; j++)
      curve(
        j % 3 === 0 ? gold : j % 3 === 1 ? red : blue,
        6,
        Array.from({ length: 41 }, (_, i): [number, number] => [
          x + i * 4,
          y + j * 8 + 9 * sin(0.252 * i),
        ]),
      );
  };
  const wash = (x: number, y: number, dry: boolean, ink: string) => {
    const w = dry ? 67 : 65;
    box(ink, x - w * 0.5, y - 39, w, 80);
    box(chalk, x - w * 0.5 + 3, y - 36, w - 6, 74);
    box(ink, x - w * 0.5, y - 22, w, 2.5);
    box(ink, x - 26, y - 33, 17, 8);
    for (let i = 0; i < 3; i++) dot(x + 8 + i * 8, y - 29, 3, ink);
    dot(x, y + 8, 25, ink);
    dot(x, y + 8, 21, chalk);
    dot(x, y + 8, 18, ink);
    if (dry) {
      for (let i = -1; i <= 1; i++)
        curve(
          chalk,
          2,
          Array.from({ length: 15 }, (_, j): [number, number] => [
            x + i * 6 + sin(j * 0.53) * 2,
            y - 2 + j * 1.46,
          ]),
        );
    } else
      for (let i = 0; i < 3; i++)
        curve(
          chalk,
          2.5,
          Array.from({ length: 20 }, (_, j): [number, number] => [
            x - 13 + j * 1.4,
            y + 4 + i * 5 + 2 * sin(0.54 * j),
          ]),
        );
  };
  const number = (s: string, x: number, y: number, h: number, w: number, ink: string) => {
    g.font = 'bold ' + h + 'px monospace';
    g.textAlign = 'center';
    g.fillStyle = ink;
    g.fillText(s, x, y, w);
  };
  const sheet = (x: number, y: number, w: number, h: number, q: number, focus = false) => {
    const c = [cream, chalk, '#aaa995', '#aba88e', white][q % 5];
    g.save();
    g.translate(x, y);
    g.rotate((hash2(x, y) - 0.5) * 0.291);
    box('#0a100b66', 3, 4, w, h);
    box(c, 0, 0, w, h);
    const title = focus ? red : q % 2 === 0 ? slate : blue;
    box(title, 0.052 * w, 0.05 * h, 0.72 * w, 0.085 * h);
    if (focus) {
      box(grey, w * 0.18, h * 0.18, 0.64 * w, h * 0.44);
      dot(w * 0.49, h * 0.336, h * 0.099, black, 1.24);
      dot(w * 0.49, h * 0.56, h * 0.167, black, 0.52);
      lines(w * 0.097, h * 0.69, w * 0.831, 3);
    } else lines(w * 0.097, h * 0.23, w * 0.845, floor(0.107 * h));
    dot(w * 0.47, h * 0.037, 2.9, q % 2 ? red : '#514d3d');
    g.restore();
  };
  const logo = (x: number, y: number, r: number, c: string) => {
    dot(x, y, r, c);
    dot(x, y, r * 0.801, slate);
    for (let j = 0; j < 3; j++) {
      const a = (j * PI * 2) / 3;
      dot(x + cos(a) * r * 0.285, y + sin(a) * r * 0.285, r * 0.238, c);
    }
  };
  const E = EPHEMERA;
  switch (id) {
    case E.wash: {
      box(chalk, 0, 0, 512, 168);
      for (let j = 0; j < 3; j++) box([red, gold, blue][j], 0, 142 + j * 7, 512, 7);
      box(blue, 0, 0, 512, 10);
      for (const [x, y, r] of [
        [61, 67, 35],
        [91, 32, 17],
        [26, 24, 10],
        [108, 88, 8],
        [29, 111, 9],
      ]) {
        dot(x, y, r, blue);
        dot(x, y, 0.84 * r, chalk);
        dot(x + r * 0.24, y - r * 0.29, r * 0.221, blue);
      }
      ribbons(-51, 115, 3);
      text('Suds & Bubbles', 305, 86, 77, 363, red, 'italic bold', 'Georgia');
      text('COIN LAUNDRY', 313, 123, 33, 309, blue, '900');
      break;
    }
    case E.washFee: {
      box(chalk, 0, 0, 512, 168);
      box(blue, 0, 0, 512, 43);
      text('WASH  /  DRY  /  FOLD', 256, 34, 31, 432, chalk);
      for (let j = 0; j < 3; j++) {
        const x = j * 163 + 93;
        text(['REGULAR', 'LARGE', 'DRYER'][j], x, 74, 23, 122, blue, '900');
        number(['$3.00', '$5.00', '$0.50'][j], x, 115, 41, 148, red);
        text(j === 2 ? '10 MIN' : 'PER LOAD', x, 146, 20, 138, blue);
        if (j) box(slate, x - 80, 56, 2, 94);
      }
      break;
    }
    case E.washGuide: {
      box(chalk, 0, 0, 512, 168);
      box(blue, 0, 0, 18, 168);
      box(red, 494, 0, 18, 168);
      for (let i = 0; i < 3; i++) {
        const x = 104 + i * 152;
        const ink = i === 2 ? red : blue;
        wash(x, 67, i === 2, ink);
        text(['1. LOAD', '2. PAY', '3. DRY'][i], x, 142, 25, 128, ink, '900');
        if (i > 0)
          curve(slate, 4, [
            [x - 83, 57],
            [x - 70, 69],
            [x - 83, 81],
          ]);
      }
      break;
    }
    case E.linen: {
      panel(blue);
      text('LAST WASH', 178, 77, 57, 269, chalk);
      text('ONE HOUR BEFORE CLOSING', 171, 117, 20, 278, chalk);
      dot(400, 85, 62, chalk);
      dot(400, 85, 57, blue);
      number('24', 400, 99, 67, 84, chalk);
      text('HOURS', 401, 121, 18, 66, chalk);
      break;
    }
    case E.aid:
    case E.triage:
    case E.shelter:
    case E.radio: {
      const place = id === E.radio ? 0 : id === E.aid ? 1 : id === E.shelter ? 2 : 3;
      const c = [blue, jade, jade, red][place];
      panel(c);
      const x = 79,
        y = 84;
      if (place === 0) {
        for (const s of [-1, 1])
          for (let j = 0; j < 3; j++)
            curve(
              chalk,
              4,
              Array.from({ length: 27 }, (_, i): [number, number] => {
                const a = (i - 13) * 0.059;
                return [x + s * cos(a) * (29 + j * 11), y + sin(a) * (29 + j * 11)];
              }),
            );
        dot(x, y, 10, chalk);
        box(chalk, x - 3, y, 6, 47);
      } else if (place === 2) {
        dot(x, y, 52, chalk);
        dot(x, y, 48, c);
        curve(chalk, 8, [
          [x - 37, y + 2],
          [x, y - 32],
          [x + 37, y + 2],
        ]);
        box(chalk, x - 21, y, 42, 8);
        box(chalk, x - 21, y, 7, 21);
        box(chalk, x + 14, y, 7, 21);
        dot(x - 14, y - 7, 5, chalk);
      } else xmark(x, y, 44, chalk);
      text(['RADIO', 'FIRST AID', 'SHELTER', 'TRIAGE'][place], 307, 96, 72, 327, chalk, '900');
      text(
        ['EMERGENCY BROADCAST', 'MEDICAL SUPPLIES', 'KEEP THE DOOR CLOSED', 'PATIENT INTAKE'][
          place
        ],
        307,
        129,
        21,
        335,
        chalk,
      );
      break;
    }
    case E.noticeboard:
    case E.lost: {
      box('#715437', 0, 0, 512, 168);
      for (let j = 0; j < 22; j++)
        sheet(5 + hash2(j, id) * 432, 1 + hash2(id, j) * 83, 43 + hash2(id + j, 3) * 32, 82, j);
      const lost = id === E.lost;
      for (let j = 0; j < 5; j++)
        sheet(32 + 94 * j, 37 + hash2(j, id) * 23, 73, 105, j + 5, lost || j === 3);
      box(lost ? red : blue, 123, 6, 265, 28);
      text(lost ? 'MISSING' : 'LOCAL INFORMATION', 255, 28, 21, 229, white, '900');
      break;
    }
    case E.quiet:
    case E.sleepers: {
      const warning = id === E.sleepers;
      panel(warning ? '#52281d' : slate);
      text(warning ? 'DO NOT WAKE THEM' : 'QUIET PLEASE', 256, 87, 62, 442, white, '900');
      text(warning ? 'ISOLATION AREA' : 'NIGHT SHIFT IN PROGRESS', 256, 130, 29, 439, cream);
      break;
    }
    case E.shift:
    case E.departures:
    case E.clockIn: {
      const time = id === E.departures;
      box(time ? slate : chalk, 0, 0, 512, 168);
      box(time ? black : blue, 0, 0, 512, 42);
      text(
        time ? 'DEPARTURES' : id === E.shift ? 'SHIFT ROSTER' : 'ATTENDANCE',
        255,
        31,
        25,
        471,
        chalk,
        '700',
        'monospace',
      );
      for (let j = 0; j < 5; j++) {
        const y = j * 23 + 44;
        const make = (k: number) => String(10 + floor(hash2(id + k, j) * 48));
        const c = time ? (j === 2 ? '#dfa882' : gold) : blue;
        box(time ? '#51514b' : '#b0ab98', 0, y, 512, 1.5);
        number(
          time ? '0' + j + ':' + make(3) : 'B-' + make(9) + ' / ' + make(4),
          58,
          y + 18,
          19,
          92,
          c,
        );
        for (let i = 0; i < 7; i++)
          number(time && j === 2 ? '--' : make(i + 12), 137 + i * 55, y + 18, 21, 48, c);
      }
      break;
    }
    case E.safety:
    case E.incident:
    case E.inspection: {
      const warning = id === E.safety;
      box(warning ? '#c69f4c' : chalk, 0, 0, 512, 168);
      box(warning ? black : id === E.incident ? red : blue, 0, 0, 512, 50);
      text(
        warning ? 'RESTRICTED AREA' : id === E.incident ? 'EMERGENCY PLAN' : 'EQUIPMENT LOG',
        256,
        39,
        35,
        454,
        chalk,
        '900',
      );
      if (warning) {
        text('STAFF ONLY', 256, 116, 56, 376, black, '900');
        for (let i = 0; i < 22; i++)
          curve(black, 13, [
            [i * 26 - 18, 169],
            [i * 26 + 6, 133],
          ]);
      } else {
        for (let j = 0; j < 4; j++) {
          const x = 18 + j * 122;
          box(j === 2 ? red : blue, x, 64, 96, 12);
          lines(x, 82, 106, 12);
        }
      }
      break;
    }
    case E.station:
    case E.department:
    case E.garage:
    case E.fleet: {
      const i = id === E.station ? 0 : id === E.department ? 1 : id === E.garage ? 2 : 3;
      panel(slate);
      logo(82, 84, 51, [chalk, jade, gold, red][i]);
      text(['BAY TRANSIT', 'DREAMWELL', 'SERVICE', 'DOCKLAND'][i], 311, 94, 56, 337, chalk, '900');
      text(
        ['PASSENGER SERVICES', 'SLEEP RESEARCH', 'PARTS & REPAIR', 'FREIGHT DIVISION'][i],
        311,
        130,
        25,
        322,
        cream,
      );
      break;
    }
    case E.treats:
    case E.menu: {
      box(red, 0, 0, 512, 168);
      box(cream, 10, 9, 492, 150);
      box(black, 14, 13, 484, 142);
      const hot = id === E.menu;
      text(hot ? 'Breakfast' : 'Fresh Brew', 144, 78, 52, 225, white, 'italic bold', 'Georgia');
      text(hot ? 'SERVED ALL DAY' : 'ROASTED HERE', 144, 116, 21, 218, gold);
      for (let j = 0; j < 3; j++) {
        const ink = j === 1 ? gold : white,
          y = 54 + 36 * j;
        text(
          (hot ? ['PANCAKES', 'EGGS', 'TOAST'] : ['COFFEE', 'TEA', 'MILK'])[j],
          329,
          y,
          24,
          113,
          ink,
        );
        number(['4.50', '2.50', '2.00'][j], 441, y, 23, 77, ink);
      }
      break;
    }
  }
  // Cracked enamel and streaks caught at the lip of each panel.
  for (let j = 0; j < 220; j++) {
    const x = hash2(id - 17, j) * 512;
    const d = hash2(j + 11, id);
    box(
      j % 2 ? '#22140d22' : '#faedd115',
      x,
      j % 3 ? 0 : 161,
      hash2(id, j + 8) * 6,
      d * d * 61 * (j % 3 ? 1 : -0.33),
    );
  }
  for (const x of [16, 496])
    for (const y of [16, 152]) {
      dot(x, y, 3, '#502d1275');
      dot(x, y, 1.7, '#8b7962');
    }
}
