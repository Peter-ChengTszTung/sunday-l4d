// F.SAFE is a gameplay flag. Prescription of the architectural finishes
// belongs to the client. Keys are interior tile addresses, independent of
// translations, fixture order, and the phrasing of a mission objective.
import { F, type ChapterDef } from '../../../shared/level';
import { TILE, STOREY } from '../../../shared/constants';
import type { CeilKind } from '../areas';
import type { Ground } from '../sound/foley';
import { carpet } from './picturehouse';
export const mosaic = 12,
  diamond = 13,
  terrazzo = 14;
export const floors = {
  glaze: [F.SAFE, 'tile'],
  hospital: [F.INTERIOR, 'vinyl'],
  lino: [F.INTERIOR, 'vinyl'],
  checker: [F.TILES, 'tile'],
  slab: [F.CONCRETE, 'concrete'],
  oak: [F.WOOD, 'wood'],
  pile: [carpet, 'mat'],
  hex: [mosaic, 'tile'],
  tread: [diamond, 'steel'],
  fleck: [terrazzo, 'tile'],
} as const satisfies Record<string, readonly [number, Ground]>;
type Floor = keyof typeof floors;
type Rank = 'shop' | 'dome' | 'shade' | 'recess';
type Finish = {
  deck: Floor;
  roof: CeilKind;
  lamp: Rank;
  floor: number;
  paint: number;
  dado: number;
  trim: number;
  ceiling: number;
  lining: 1 | 2 | 3 | 7 | 8;
  band: 1 | 2 | 3 | 7 | 8;
  power: number;
};
function finish(
  deck: Floor,
  roof: CeilKind,
  lamp: Rank,
  power: number,
  floor: number,
  paint: number,
  dado: number,
  trim: number,
  ceiling: number,
  lining: Finish['lining'],
  band: Finish['band'],
): Finish {
  return { deck, roof, lamp, power, floor, paint, dado, trim, ceiling, lining, band };
}
const styles = {
  soap: finish(
    'glaze',
    'tile',
    'shop',
    0.81,
    0xb6b7a6,
    0xb1c6ba,
    0x215957,
    0xc99459,
    0xd1cebe,
    1,
    7,
  ),
  diner: finish(
    'checker',
    'tile',
    'shade',
    0.67,
    0xada993,
    0xdfc79f,
    0x872e27,
    0xd2bc95,
    0xc7c3b0,
    1,
    7,
  ),
  signal: finish(
    'slab',
    'dark',
    'shop',
    0.89,
    0x747776,
    0x8d6959,
    0x413e38,
    0xe19641,
    0x646767,
    2,
    3,
  ),
  stacks: finish(
    'oak',
    'timber',
    'dome',
    0.76,
    0x8f684b,
    0xbbae8a,
    0x513629,
    0xab8758,
    0x97775c,
    1,
    8,
  ),
  carriage: finish(
    'lino',
    'tile',
    'recess',
    0.56,
    0x505e63,
    0xb8b9ab,
    0x2c655f,
    0xdeaf4c,
    0xcacac1,
    3,
    8,
  ),
  ward: finish(
    'hospital',
    'tile',
    'shop',
    0.69,
    0x8e9f98,
    0xc2d3cc,
    0x447170,
    0xbac7bf,
    0xb8c9c6,
    1,
    7,
  ),
  glass: finish(
    'fleck',
    'tile',
    'recess',
    0.76,
    0x8a958c,
    0x9eada4,
    0x29637a,
    0xa9b6b2,
    0xd2d7ca,
    1,
    3,
  ),
  packing: finish(
    'slab',
    'concrete',
    'shade',
    0.86,
    0x7f7a73,
    0xc09374,
    0x724a36,
    0xdaaf53,
    0x85827b,
    2,
    3,
  ),
  sentry: finish(
    'lino',
    'dark',
    'shop',
    0.83,
    0x69655a,
    0xb4ab91,
    0x465142,
    0xda9942,
    0x666a64,
    3,
    3,
  ),
  shaft: finish(
    'tread',
    'dark',
    'shop',
    0.9,
    0x626363,
    0x807f72,
    0x383f3e,
    0xdda143,
    0x565755,
    3,
    3,
  ),
  lines: finish(
    'slab',
    'dark',
    'dome',
    0.91,
    0x77746c,
    0x885140,
    0x413f39,
    0xeba344,
    0x545550,
    2,
    8,
  ),
  office: finish(
    'lino',
    'tile',
    'shop',
    0.7,
    0x737970,
    0xa9ae9f,
    0x2a514f,
    0xbb9964,
    0xbdbdaf,
    1,
    8,
  ),
  refuge: finish(
    'oak',
    'timber',
    'dome',
    0.74,
    0x8d6b51,
    0x918978,
    0x2c584c,
    0xc79864,
    0x967855,
    2,
    8,
  ),
  quay: finish(
    'tread',
    'dark',
    'recess',
    0.65,
    0x5a5651,
    0x9ca4a2,
    0x283c4a,
    0xe39539,
    0x747775,
    3,
    3,
  ),
  concourse: finish(
    'fleck',
    'timber',
    'shade',
    0.82,
    0xb09a83,
    0xb49172,
    0x4d3732,
    0xce974d,
    0x987457,
    1,
    8,
  ),
  cellar: finish(
    'slab',
    'concrete',
    'dome',
    0.69,
    0x797465,
    0x88583b,
    0x5d5751,
    0x926b44,
    0x77746a,
    2,
    3,
  ),
  range: finish(
    'oak',
    'timber',
    'shade',
    0.75,
    0x98704c,
    0xa78060,
    0x553b29,
    0xb1945f,
    0x967352,
    8,
    8,
  ),
  field: finish(
    'slab',
    'dark',
    'shop',
    0.77,
    0x7c7b70,
    0x7b8069,
    0x3e4430,
    0xb69855,
    0x5e665a,
    3,
    8,
  ),
  fuel: finish(
    'checker',
    'concrete',
    'shop',
    0.75,
    0x8d968b,
    0xb9b596,
    0x36414c,
    0xcc8443,
    0x94938c,
    1,
    7,
  ),
  lounge: finish(
    'pile',
    'tile',
    'dome',
    0.78,
    0xa25a48,
    0xc2aa87,
    0x3d3830,
    0xcd9d55,
    0xb7aea0,
    1,
    8,
  ),
  service: finish(
    'tread',
    'concrete',
    'shop',
    0.82,
    0x6b706e,
    0x8f918a,
    0x434e50,
    0xb98735,
    0x888a87,
    3,
    3,
  ),
  linen: finish(
    'hex',
    'tile',
    'recess',
    0.9,
    0xb2a995,
    0xd1b9a7,
    0x388389,
    0xc78354,
    0xc0cecb,
    1,
    7,
  ),
  mess: finish(
    'lino',
    'dark',
    'shop',
    0.73,
    0x827464,
    0x978775,
    0x644838,
    0xb88c4f,
    0x6d6455,
    2,
    8,
  ),
  surf: finish(
    'oak',
    'timber',
    'shop',
    0.83,
    0x968268,
    0xb6bca8,
    0x245868,
    0xd38349,
    0xb5b6a9,
    8,
    8,
  ),
  baths: finish(
    'hex',
    'concrete',
    'recess',
    0.78,
    0x8fafa8,
    0xa6bcb0,
    0x1f5364,
    0x91adaa,
    0x93a4a4,
    7,
    7,
  ),
  shop: finish(
    'fleck',
    'tile',
    'dome',
    0.73,
    0x918673,
    0x648c8e,
    0x283e4d,
    0xd4a866,
    0xbdc3bd,
    1,
    7,
  ),
  midway: finish(
    'checker',
    'dark',
    'shade',
    0.93,
    0xb49771,
    0x9f4338,
    0x60342e,
    0xe6b966,
    0x73362b,
    1,
    8,
  ),
  cast: finish(
    'lino',
    'tile',
    'shop',
    0.68,
    0x808680,
    0xb8a49a,
    0x77362e,
    0xac855a,
    0xbabab2,
    1,
    8,
  ),
  suite: finish(
    'pile',
    'timber',
    'shade',
    0.69,
    0x864234,
    0x937062,
    0x4e3225,
    0xd4a95b,
    0xa18d78,
    1,
    8,
  ),
  ferry: finish(
    'fleck',
    'dark',
    'shop',
    0.74,
    0x858887,
    0xbeac8e,
    0x1b505b,
    0xbd9a5a,
    0x5a615d,
    1,
    8,
  ),
};

type Style = keyof typeof styles;
type Plan = readonly [
  title: string,
  style: Style,
  level: number,
  firstX: number,
  firstZ: number,
  w: number,
  d: number,
];
const spaces: Record<string, readonly Plan[]> = {
  ch1: [
    ['SUDS & BUBBLES', 'soap', 0, 21, 3, 10, 8],
    ['LIBRARY', 'stacks', 0, 158, 117, 21, 8],
    ['TAKE A PIE', 'diner', 0, 83, 46, 8, 6],
    ['SIGNAL BOX', 'signal', 0, 130, 66, 12, 9],
    ['ST. MARIGOLD', 'carriage', 0, 91, 95, 13, 3],
  ],
  ch2: [
    ['TRIAGE', 'ward', 0, 8, 52, 13, 11],
    ['OBSERVATION', 'glass', 2, 52, 5, 9, 11],
    ['STOCKROOM', 'packing', 1, 124, 20, 11, 15],
    ['PARKING OFFICE', 'sentry', 0, 167, 97, 9, 9],
    ['FREIGHT LIFT', 'shaft', 0, 156, 84, 8, 9],
  ],
  ch3: [
    ["SWITCHMAN'S HUT", 'lines', 0, 2, 6, 14, 10],
    ["YARDMASTER'S OFFICE", 'office', 1, 82, 64, 17, 8],
    ['STAFF BREAK ROOM', 'mess', 1, 158, 75, 20, 6],
    ["SEAFARERS' MISSION", 'refuge', 0, 8, 182, 16, 12],
    ['BERTHA', 'quay', 0, 22, 150, 16, 2],
  ],
  ch4: [
    ['TICKETS', 'concourse', 0, 7, 9, 17, 10],
    ['HENDERSON BASEMENT', 'cellar', 0, 104, 87, 13, 13],
    ['RANGER CABIN', 'range', 0, 10, 165, 13, 9],
    ['ARMY FIELD POST', 'field', 0, 137, 180, 13, 11],
    ['No. 9', 'carriage', 1, 165, 167, 3, 2],
  ],
  ch5a: [
    ['SOS REFUGE', 'service', 1, 6, 33, 8, 6],
    ['STOCKROOM', 'fuel', 1, 119, 10, 11, 4],
    ["DRIVERS' LOUNGE", 'lounge', 1, 173, 20, 10, 8],
    ['WEST PORTAL', 'sentry', 1, 341, 30, 8, 9],
    ['EAST PORTAL CONTROL', 'office', 1, 385, 32, 6, 7],
  ],
  ch5b: [
    ['CONTROL ROOM', 'office', 1, 61, 102, 7, 6],
    ['LINEN', 'linen', 0, 147, 119, 8, 5],
    ['MESS ROOM', 'mess', 0, 38, 82, 9, 8],
    ['TOLL OFFICE', 'fuel', 0, 287, 13, 9, 8],
  ],
  ch6a: [
    ['LIFEGUARD STATION', 'surf', 1, 6, 21, 11, 9],
    ['PIERHEAD BATHHOUSE', 'baths', 1, 257, 18, 13, 12],
    ['PUMP CONTROL ROOM', 'service', 1, 337, 6, 14, 10],
    ['AQUARIUM GIFT SHOP', 'shop', 1, 436, 94, 12, 14],
    ['SNOOZELAND TICKET HALL', 'midway', 1, 476, 82, 12, 10],
  ],
  ch6b: [
    ['SNOOZELAND TICKET HALL', 'midway', 1, 2, 82, 11, 10],
    ['STAFF BREAKROOM', 'cast', 1, 225, 26, 13, 13],
    ['VIP SUITE', 'suite', 1, 271, 92, 13, 13],
    ['MONORAIL TICKET BOOTH', 'ferry', 1, 461, 59, 8, 8],
    ['CLOUD MONORAIL', 'carriage', 2, 486, 57, 10, 5],
  ],
};
export interface Venue extends Finish {
  name: string;
  style: Style;
  lv: number;
  number: number;
  x: number;
  z: number;
  w: number;
  d: number;
  kind: number;
  foot: Ground;
}
const cache = new WeakMap<ChapterDef, Map<number, Venue>>();
export function venues(def: ChapterDef) {
  const known = cache.get(def);
  if (known) return known;
  const map = new Map<number, Venue>();
  const specs = spaces[def.id] ?? [];
  for (let index = 0; index < specs.length; index++) {
    const [name, style, lv, x, z, w, d] = specs[index];
    const scheme = styles[style];
    const [kind, foot] = floors[scheme.deck];
    const site: Venue = { ...scheme, name, style, lv, number: index + 1, x, z, w, d, kind, foot };
    for (let j = z; j < z + d; j++)
      for (let i = x; i < x + w; i++) {
        const cell = (lv * def.H + j) * def.W + i;
        if (def.floor?.[cell] === F.SAFE) map.set(cell, site);
      }
  }
  cache.set(def, map);
  return map;
}
export function venueAt(def: ChapterDef, x: number, y: number, z: number) {
  return venues(def).get(
    (Math.floor((y + 0.01) / STOREY) * def.H + Math.floor(z / TILE)) * def.W + Math.floor(x / TILE),
  );
}

// The boarding well is an open wagon on top of the safe tile. The cab
// keeps its steel tread plates, while the well has removable oak decking.
export function deckFoot(def: ChapterDef, x: number, y: number, z: number) {
  const site = venueAt(def, x, y, z);
  if (site?.style === 'quay') {
    const well = def.decos.find((d) => d.kind === 'flatdeck');
    if (
      well &&
      x >= well.x &&
      x < well.x1! - well.w! &&
      z >= well.z + well.w! &&
      z < well.z1! - well.w!
    )
      return 'wood';
  }
  return site?.foot;
}
