// F.SAFE is a gameplay flag. Prescription of the architectural finishes
// belongs to the client. Anchors come from the opening, checkpoints and finale, independent of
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
// Numbers refer to the route's checkpoints, in order. One signal-box
// landing is upstairs from its lower refuge. Sharing its print avoids a
// second copy of the same sign in the limited wall atlas.
type Plan = readonly [
  name: string,
  style: Style,
  stop: 'start' | 'exit' | number,
  upstairs?: boolean,
];
const spaces: Record<string, readonly Plan[]> = {
  ch1: [
    ['SUDS & BUBBLES', 'soap', 'start'],
    ['LIBRARY', 'stacks', 1],
    ['KETTLE CORNER DINER', 'diner', 2],
    ['SIGNAL BOX', 'signal', 3, true],
    ['ST. MARIGOLD', 'carriage', 'exit'],
  ],
  ch2: [
    ['TRIAGE', 'ward', 'start'],
    ['OBSERVATION', 'glass', 1],
    ['STOCKROOM', 'packing', 2],
    ['PARKING OFFICE', 'sentry', 3],
    ['FREIGHT LIFT', 'shaft', 'exit'],
  ],
  ch3: [
    ["SWITCHMAN'S HUT", 'lines', 'start'],
    ["YARDMASTER'S OFFICE", 'office', 1],
    ['STAFF BREAK ROOM', 'mess', 2],
    ["SEAFARERS' MISSION", 'refuge', 3],
    ['BERTHA', 'quay', 'exit'],
  ],
  ch4: [
    ['TICKETS', 'concourse', 'start'],
    ['HENDERSON BASEMENT', 'cellar', 1],
    ['RANGER CABIN', 'range', 2],
    ['ARMY FIELD POST', 'field', 3],
    ['No. 9', 'carriage', 'exit'],
  ],
  ch5a: [
    ['SOS REFUGE', 'service', 'start'],
    ['STOCKROOM', 'fuel', 1],
    ["DRIVERS' LOUNGE", 'lounge', 2],
    ['WEST PORTAL', 'sentry', 3],
    ['EAST PORTAL CONTROL', 'office', 'exit'],
  ],
  ch5b: [
    ['CONTROL ROOM', 'office', 'start'],
    ['LINEN', 'linen', 1],
    ['MESS ROOM', 'mess', 2],
    ['TOLL OFFICE', 'fuel', 3],
  ],
  ch6a: [
    ['LIFEGUARD STATION', 'surf', 'start'],
    ['PIERHEAD BATHHOUSE', 'baths', 1],
    ['PUMP CONTROL ROOM', 'service', 3],
    ['AQUARIUM GIFT SHOP', 'shop', 2],
    ['SNOOZELAND TICKET HALL', 'midway', 'exit'],
  ],
  ch6b: [
    ['SNOOZELAND TICKET HALL', 'midway', 'start'],
    ['STAFF BREAKROOM', 'cast', 1],
    ['VIP SUITE', 'suite', 2],
    ['MONORAIL TICKET BOOTH', 'ferry', 3],
    ['CLOUD MONORAIL', 'carriage', 'exit'],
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
interface PlanView {
  safe: Map<number, Venue>;
  rooms: Map<number, Venue>;
}
const cache = new WeakMap<ChapterDef, PlanView>();
function survey(def: ChapterDef): PlanView {
  const known = cache.get(def);
  if (known) return known;
  const safe = new Map<number, Venue>();
  const rooms = new Map<number, Venue>();
  const view = { safe, rooms };
  cache.set(def, view);
  const plans = spaces[def.id];
  if (!plans || !def.steps?.length || !def.floor) return view;
  const { W, H, floor, steps } = def;
  const checkpoints = steps.filter((s) => s.checkpoint);
  for (const [index, [name, style, stop, upstairs]] of plans.entries()) {
    const step =
      stop === 'start' ? steps[0] : stop === 'exit' ? steps.at(-1) : checkpoints[stop - 1];
    if (!step?.at) continue;
    const { at, area } = step;
    const ax = Math.floor(at.x / TILE),
      az = Math.floor(at.z / TILE);
    const scheme = styles[style];
    const [kind, foot] = floors[scheme.deck];
    function addFloor(lv: number) {
      const start = (lv * H + az) * W + ax;
      const isSafe = floor[start] === F.SAFE;
      // Last Stop's shuttle now has ordinary interior floor. Keep its
      // carriage panels strictly inside the boarding objective.
      const inside = (x: number, z: number) => {
        if (x < 0 || x >= W || z < 0 || z >= H) return false;
        const f = floor[(lv * H + z) * W + x];
        if (isSafe) return f === F.SAFE;
        return (
          style === 'carriage' &&
          area &&
          x >= area.x0 &&
          x <= area.x1 &&
          z >= area.z0 &&
          z <= area.z1 &&
          f === F.INTERIOR
        );
      };
      if (!inside(ax, az)) return;
      const nodes = new Set([start]);
      let x = ax,
        z = az,
        right = ax,
        last = az;
      function visit(i: number, j: number) {
        if (inside(i, j)) nodes.add((lv * H + j) * W + i);
      }
      for (const n of nodes) {
        const i = n % W,
          j = Math.floor(n / W) % H;
        x = Math.min(x, i);
        right = Math.max(right, i);
        z = Math.min(z, j);
        last = Math.max(last, j);
        visit(i + 1, j);
        visit(i - 1, j);
        visit(i, j + 1);
        visit(i, j - 1);
      }
      const site: Venue = {
        ...scheme,
        name,
        style,
        lv,
        number: index + 1,
        x,
        z,
        w: right - x + 1,
        d: last - z + 1,
        kind,
        foot,
      };
      for (const n of nodes) {
        rooms.set(n, site);
        if (isSafe) safe.set(n, site);
      }
    }
    const lv = Math.round((at.y ?? 0) / STOREY);
    addFloor(lv);
    if (upstairs) addFloor(lv + 1);
  }
  return view;
}
export function venues(def: ChapterDef) {
  return survey(def).safe;
}
export function interiorFinishes(def: ChapterDef) {
  return survey(def).rooms;
}
export function venueAt(def: ChapterDef, x: number, y: number, z: number) {
  return interiorFinishes(def).get(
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
