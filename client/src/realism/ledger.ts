// Print run for the shops and library. The high and low meshes share
// label keys. The shader varies the edition within each product family
// from the shelf's world position. No texture or material per binding.
import { Page } from './press';
import { sampler } from './profile';
import { t } from '../i18n';
import { M, type Paint } from './forge';
const { PI, cos, sin, floor, pow } = Math;
const titles = [
  'THE NARROWS',
  'NIGHT BUS',
  'HILL LINE',
  'A WINTER TIDE',
  'JUNE BELLS',
  'THE FAR ROOM',
  'WORKING PORTS',
  'GLASS RIVER',
  'CITY ATLAS',
  'LINE AND FORM',
  'THE SIGNAL',
  'FLAGS AT SEA',
  'BLUE HORIZON',
  'BIRDS OF THE BAY',
  'COAST ROAD',
  'LIGHT METALS',
  'BOTANY',
  'LATE SHIFT',
  'THE WARDEN',
  'NIGHT FLORA',
  'MISSING LIGHT',
  'DEEP WATER',
  'LOCAL HISTORY',
  'ISLAND SONG',
  'THE FLOOD',
  'FIELD NOTES',
  'THE BOATYARD',
  'FIRST SNOW',
  'SOUTH QUAY',
  'STAFF RECORDS',
  'CHARTS',
  'STACKS',
];
const names = [
  'MILL',
  'FLAKES',
  'HONEY',
  'GRAIN',
  'HARVEST',
  'BRAN',
  'WHEAT',
  'RYE',
  'COCOA',
  'MAPLE',
  'NUTS',
  'BISCUITS',
  'SUGAR',
  'TAFFY',
  'CRISPS',
  'MINT',
  'PLUM',
  'SOUP',
  'PEAS',
  'CHERRY',
  'BEANS',
  'PEAR',
  'LIME',
  'APPLE',
  'PINE',
  'SOAP',
  'FOAM',
  'BATH',
  'SCRUB',
  'RINSE',
  'PURE',
  'CITRUS',
  'LINEN',
  'CARE',
  'PADS',
  'GAUZE',
  'WIPES',
  'SPLINT',
  'SEALS',
  'GLOVES',
  'FILES',
  'CASE',
  'ARCHIVE',
  'CLAIMS',
  'NOTES',
  'STAFF',
  'BILLS',
  'ROSTER',
  'OCEAN',
  'SAND',
  'NIGHT PASS',
  'SALT',
  'TIDE',
  'REEF',
  'NEON',
  'BAY',
  'ENAMEL',
  'CORD',
  'WAX',
  'BOLTS',
  'PARTS',
  'PAINT',
  'GLOSS',
  'FILTER',
];
const covers = [
  '#39252b',
  '#494031',
  '#5c2f23',
  '#46413d',
  '#434639',
  '#262220',
  '#753830',
  '#1e4240',
  '#303838',
  '#bda680',
  '#c4ac84',
  '#756e56',
  '#305262',
  '#695337',
  '#352e2d',
  '#513332',
];
const mineral = [
  '#9d442d',
  '#635434',
  '#987039',
  '#455133',
  '#3c5b50',
  '#7a4128',
  '#b17536',
  '#483732',
];
const berry = [
  '#99362f',
  '#d29c47',
  '#294846',
  '#7a5455',
  '#316876',
  '#8c603b',
  '#8b331f',
  '#4b6968',
];
const indigo = [
  '#495b64',
  '#7a412c',
  '#20474b',
  '#387373',
  '#485478',
  '#776556',
  '#5a716e',
  '#854534',
];
const cream = '#ded4bc',
  charcoal = '#282928',
  gold = '#cfaf72',
  scarlet = '#963e2c';
export function labelTile(id: number, u: number, v: number): Paint {
  return [(Math.round(u * 255) << 16) | (Math.round(v * 255) << 8) | id, M.ledger];
}
// Paint the spine upright. At contact distance it has a bent label,
// edition rules, hot-stamped badge and the faded ridge beside the hinge.
function spine(p: Page) {
  const g = p.g,
    id = p.id - 64,
    r = sampler(51194 + id);
  const k = (id * 29 + floor(id / 7) * 13) % 16;
  const color = covers[k],
    ink = [9, 10, 11].includes(k) ? charcoal : id % 3 === 1 ? cream : gold;
  p.fill(color, 0, 0, 52, 244);
  for (let j = 0; j < 9; j++) p.fill(j < 4 ? '#080e12a1' : '#ffba7419', j, 0, 1, 244);
  p.fill('#1208187d', 48, 0, 5, 244);
  p.fill('#ffef9522', 38, 0, 6, 244);
  const light = id % 4 === 1;
  const badge = light ? 26 : 33;
  if (light) {
    p.fill('#baa675', 5, 19, 42, 119);
    p.fill('#564933', 8, 22, 36, 113);
  } else {
    for (let j = 0; j < (id % 3) + 1; j++) {
      p.fill(ink, 4, 14 + j * 6, 43, 2);
      p.fill(ink, 3, 161 + j * 6, 44, 2);
    }
  }
  const title = t(titles[(id * 13) % titles.length]);
  g.save();
  g.translate(26, light ? 78 : 96);
  g.rotate(PI * 0.5);
  p.text(
    title,
    light ? cream : ink,
    0,
    1,
    light ? 17 : 19,
    light ? 103 : 106,
    'center',
    id % 3 ? 'serif' : 'sans-serif',
    600,
  );
  g.restore();
  if (!light) {
    p.line(ink, 1.27, [18, badge], [27, badge - 9], [36, badge], [27, badge + 9], [18, badge]);
    p.oval(ink, 27, badge, 2);
  }
  if (id % 5 !== 2) {
    g.save();
    g.translate(26, 206 + r() * 18);
    g.rotate((r() - 0.5) * 0.127);
    p.fill(r() < 0.64 ? cream : '#c5bc9e', -30, -17, 60, 33);
    p.text(String(105 + floor(r() * 844)), charcoal, 0, -7, 13, 43, 'center');
    p.bars(charcoal, -16, 1, 32, 10, 18);
    g.restore();
  } else {
    p.fill(ink, 4, 218, 43, 2);
    p.fill(ink, 4, 222, 43, 3);
    p.text(String(1947 + floor(r() * 60)), ink, 26, 206, 12, 39, 'center');
  }
  for (let k = 0; k < 270; k++) {
    const x = (r() < 0.5 ? 0 : 51) + (r() - 0.5) * 9;
    p.fill(r() < 0.5 ? '#27140d4b' : '#d2ad774e', x, r() * 244, r() * 3, r() * 7);
  }
}
function packet(p: Page) {
  const k = p.id % 8,
    type = floor(p.id / 8),
    r = sampler(444 + p.id);
  const c = (
    type === 0 || type === 3 || type === 7
      ? mineral
      : type === 1 || type === 2 || type === 6
        ? berry
        : indigo
  )[k];
  const name = names[p.id],
    light = k % 2 === 0;
  p.fill(cream);
  const title = (y: number, ink: string, size: number, serif = false) =>
    p.text(name, ink, 56, y, size, 101, 'center', serif ? 'serif' : 'sans-serif', 900);
  if (type === 0) {
    p.fill(c);
    p.oval(cream, 56, 30, 52, 24);
    title(31, c, 22, true);
    for (let i = 0; i < 5; i++) {
      const x = 19 + 17 * i,
        y = 57 + 8 * sin(i * 6.81);
      p.line(gold, 1.7, [x + 3, 103], [x - 1, y]);
      for (let j = 0; j < 4; j++)
        for (let s of [-1, 1]) p.oval(gold, x + 4 * s, y + j * 6, 2, 5.4, s * 0.61);
    }
    p.fill('#bea672', 0, 91, 112, 19);
    p.bars(charcoal, 14, 95, 36, 11, 29);
    p.text('300', c, 101, 99, 16, 40, 'right');
  } else if (type === 1) {
    p.fill(c);
    for (let i = 0; i < 18; i++) {
      const a = i * 0.35;
      p.line('#fde5a531', 7, [56 + 82 * cos(a), 58 + 89 * sin(a)], [56, 54]);
    }
    p.oval('#422c21', 57, 60, 55, 34);
    p.oval('#f4cc7e', 56, 56, 51, 33);
    p.oval(c, 56, 56, 48, 29);
    title(58, cream, 27, true);
    if (k % 2) p.text('25', cream, 57, 15, 15, 51, 'center');
    p.fill('#4a311e', 0, 97, 112, 16);
    p.copy(cream, 17, 100, 86, 2, 4);
  } else if (type === 2) {
    p.fill(c);
    p.fill(cream, 0, 5, 112, 43);
    title(27, charcoal, 24);
    for (let i = 0; i < 4; i++) {
      const x = 29 + 16 * i,
        y = 73 + 8 * cos(i * 2.58);
      p.oval('#39292396', x + 6, y + 7, 19, 16);
      p.oval(k % 3 === 0 ? '#c79748' : k % 2 ? '#a14e27' : '#78834b', x, y, 17, 18);
      p.oval('#fff3af6c', x - 6, y - 8, 6, 3, -0.71);
      p.oval('#3c522d', x + 8, y - 16, 10, 4, -0.31);
    }
    p.fill(cream, 0, 99, 112, 5);
  } else if (type === 3) {
    p.fill(c);
    for (let i = 0; i < 27; i++) {
      const x = r() * 110,
        y = r() * 110,
        w = 2 + r() * 9;
      p.oval('#f0ead93c', x, y, w);
      p.oval('#fcf9d084', x - w * 0.45, y - w * 0.51, w * 0.21);
    }
    p.fill(cream, 0, 31, 112, 46);
    title(54, c, 25);
    p.line(cream, 2, [12, 82], [100, 82]);
  } else if (type === 4) {
    p.fill('#d6d7c4');
    p.fill(c, 0, 0, 112, 26);
    p.fill(c, 0, 69, 112, 7);
    p.text('DW', cream, 12, 13, 17, 44);
    p.fill(cream, 83, 11, 16, 5);
    p.fill(cream, 89, 5, 5, 16);
    title(48, charcoal, 24);
    p.copy(charcoal, 7, 83, 37, 4, 5);
    p.bars(charcoal, 60, 84, 45, 19, 39);
  } else if (type === 5) {
    p.fill(light ? '#cdc6ad' : '#b6ae94');
    p.fill(c, 0, 0, 112, 13);
    p.fill(c, 0, 83, 112, 5);
    p.text(name, c, 7, 34, 20, 95);
    p.copy(charcoal, 7, 51, 83, 5, 5);
    p.bars(charcoal, 7, 92, 42, 13);
    p.text(String(107 + 19 * k), charcoal, 104, 99, 16, 41, 'right');
  } else if (type === 6) {
    p.fill(c);
    p.oval(cream, 57, 39, 27);
    for (let i = 0; i < 5; i++) {
      const y = 44 + i * 5;
      const pts: [number, number][] = [];
      for (let j = 0; j < 20; j++) pts.push([j * 6, y + 4 * cos(0.441 * j + i * 0.36)]);
      p.line(i % 2 ? gold : '#213d42', 4, ...pts);
    }
    title(89, cream, 22, true);
  } else {
    p.fill(c);
    p.fill('#312e24', 0, 18, 112, 58);
    p.fill(gold, 0, 22, 112, 4);
    title(49, cream, 26);
    p.fill(gold, 0, 69, 112, 5);
    p.bars(cream, 6, 91, 38, 13, 27);
    p.text('EXP', cream, 103, 97, 18, 50, 'right');
  }
  for (let k = 0; k < 154; k++)
    p.fill(
      r() < 0.5 ? '#45241345' : '#fffac836',
      r() * 112,
      r() * 112,
      1 + r() * 1.2,
      0.67 + r() * 2.3,
    );
}
export function printLedger() {
  const cv = document.createElement('canvas');
  cv.width = 2048;
  cv.height = 1280;
  const c = cv.getContext('2d')!;
  for (let i = 0; i < 136; i++) {
    const street = i >= 128,
      book = i >= 64 && !street;
    const pw = street ? 256 : book ? 64 : 128,
      ph = book || street ? 256 : 128;
    const x = book ? 1024 + (i % 16) * pw : (i % 8) * pw,
      y = street ? 1024 : book ? floor((i - 64) / 16) * ph : floor(i / 8) * ph;
    const gap = book ? 6 : 8,
      w = pw - 2 * gap,
      h = ph - 2 * gap;
    c.save();
    c.translate(x + gap, y + gap);
    c.beginPath();
    c.rect(0, 0, w, h);
    c.clip();
    (street ? roadLabel : book ? spine : packet)(new Page(c, i));
    c.restore();
    for (const s of [0, 1]) {
      c.drawImage(cv, x + gap + (w - 1) * s, y + gap, 1, h, x + (gap + w) * s, y + gap, gap, h);
      c.drawImage(cv, x, y + gap + (h - 1) * s, pw, 1, x, y + (h + gap) * s, pw, gap);
    }
  }
  return cv;
}

// Roadside notices use the spare strip below the spines. They have
// fixed indices even when product lots are shuffled by the shader.
export const roadLabelKey = {
  stop: 0,
  crosswalk: 1,
  speed: 2,
  pillow: 3,
  coin: 4,
  supply: 5,
  alarm: 6,
  danger: 7,
} as const;
export type RoadLabel = keyof typeof roadLabelKey;
export function civicPaint(key: RoadLabel, u: number, v: number): Paint {
  return [(Math.round(u * 255) << 16) | (Math.round(v * 255) << 8) | roadLabelKey[key], M.civic];
}
function roadLabel(p: Page) {
  const id = p.id - 128,
    g = p.g;
  const black = '#161e20',
    white = '#f2f0df',
    red = '#a12920',
    ochre = '#e7b133';
  g.lineCap = 'round';
  g.lineJoin = 'round';
  switch (id) {
    case 0: {
      p.fill(red);
      const oct = (r: number, c: string) =>
        p.path(
          c,
          ...Array.from({ length: 8 }, (_, i): [number, number] => [
            120 + r * cos(i * PI * 0.25 + PI / 8),
            120 + r * sin(i * PI * 0.25 + PI / 8),
          ]),
        );
      oct(125, white);
      oct(117, red);
      p.text('STOP', white, 120, 124, 93, 198, 'center', 'sans-serif', 900);
      break;
    }
    case 1: {
      p.fill(ochre);
      p.line(black, 5, [120, 9], [231, 120], [120, 231], [9, 120], [120, 9]);
      p.oval(black, 132, 63, 11);
      p.line(black, 21, [122, 86], [112, 118]);
      p.line(black, 12, [119, 83], [96, 94], [88, 113]);
      p.line(black, 11, [123, 85], [139, 107], [156, 112]);
      p.line(black, 15, [113, 115], [89, 150]);
      p.line(black, 14, [115, 117], [141, 136], [149, 153]);
      p.line(black, 4, [66, 158], [173, 158]);
      p.text('XING', black, 120, 175, 22, 59, 'center', 'sans-serif', 800);
      break;
    }
    case 2:
      p.fill(white);
      p.fill(black, 7, 6, 226, 228);
      p.fill(white, 13, 11, 214, 218);
      p.text('SPEED LIMIT', black, 120, 45, 35, 193, 'center', 'sans-serif', 800);
      p.text('40', black, 120, 131, 147, 187, 'center', 'sans-serif', 800);
      p.text('km/h', black, 120, 206, 31, 130, 'center', 'sans-serif', 800);
      break;
    case 3:
      p.fill('#253d45');
      p.fill(cream, 3, 8, 234, 224);
      p.fill('#275261', 7, 16, 226, 208);
      p.oval(gold, 120, 51, 14, 27);
      for (let x = 0; x < 3; x++) p.line('#cfc6a6', 3, [19, 47 + x * 15], [92, 47 + x * 15]);
      for (let x = 0; x < 3; x++) p.line('#cfc6a6', 3, [150, 47 + x * 15], [219, 47 + x * 15]);
      p.text('PILLOW POINT', cream, 120, 119, 74, 201, 'center', 'serif', 900);
      p.text('6 MILES', gold, 120, 186, 49, 133, 'center', 'sans-serif', 700);
      break;
    case 4:
      p.fill('#15323a');
      p.oval(gold, 120, 105, 87);
      p.oval('#15323a', 120, 105, 81);
      p.text('25', cream, 116, 103, 112, 154, 'center', 'sans-serif', 800);
      p.text('COIN ONLY', cream, 120, 213, 23, 204, 'center', 'monospace');
      break;
    case 5:
      p.fill('#d5cfb9');
      p.fill(black, 8, 8, 224, 224);
      p.fill(ochre, 12, 13, 216, 62);
      p.text('CAUTION', black, 120, 45, 42, 189, 'center', 'sans-serif', 900);
      p.text('HIGH VOLTAGE', white, 120, 110, 37, 188, 'center', 'sans-serif', 700);
      p.path(
        ochre,
        [124, 142],
        [137, 142],
        [117, 171],
        [138, 171],
        [104, 216],
        [114, 182],
        [98, 182],
      );
      break;
    case 6:
      p.fill(red);
      p.fill(white, 6, 7, 228, 226);
      p.fill(red, 11, 12, 218, 216);
      p.text('SIREN', white, 120, 67, 63, 196, 'center', 'sans-serif', 900);
      p.text('KEEP CLEAR', white, 120, 126, 37, 185, 'center', 'sans-serif', 700);
      p.bars(white, 68, 168, 104, 27);
      break;
    default:
      p.fill(white);
      p.fill(black, 7, 7, 226, 226);
      p.fill(red, 14, 14, 212, 74);
      p.text('DANGER', white, 120, 53, 49, 184, 'center', 'sans-serif', 900);
      p.text('NO ENTRY', white, 120, 133, 44, 182, 'center', 'sans-serif', 700);
      p.line(ochre, 8, [33, 196], [207, 196]);
  }
  const random = sampler(91749 + id * 147);
  for (let i = 0; i < 1624; i++)
    p.fill(
      random() > 0.6 ? '#301e1930' : '#dcd4b324',
      random() * 240,
      random() * 240,
      random() * 2.13 + 0.17,
      random() * 3 + 0.36,
    );
}
