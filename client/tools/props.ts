// Props tab of the Game Guide (guide.ts): every prop, deco, door, trap, wall and floor the chapters use, drawn by the
// game's own world code. Nothing here models anything: each item is a tiny Level made with LevelBuilder (a floor patch,
// the one thing, two lamps) and handed to the real `buildWorld`, so what shows is what a chapter with that line in it
// would show. The level carries a real chapter's id and theme (the picker in the header), so walls, light, fog and the
// automatic set dressing are that chapter's. "In place" cuts a window out of the real chapter round one use instead.
import { TILE, STOREY, TRAP_ST, WEAPONS } from '../../shared/constants';
import { CHAPTERS, getLevel, chapterNo } from '../../shared/chapters';
import {
  LevelBuilder,
  Level,
  F,
  WALL,
  FLOOR_NAMES,
  isIndoor,
  type ChapterDef,
  type Prop,
  type PropType,
  type Deco,
  type DecoKind,
  type Door,
  type DoorLook,
  type ObjLook,
  type ItemLook,
  type PropLook,
  type NoteLook,
  type TrapSkin,
  type WaySignLook,
  waySignStands,
} from '../../shared/level';
import type { MountKind } from '../../shared/constants';
import { buildWorld, lightboxMount, type World } from '../src/world';
import { storeysOf } from '../src/worldkit';
import { noteModel } from '../src/pickups';
import { buildTrapLooks, type TrapLooks } from '../src/trapgfx';
import { buildMounts, type Mounts } from '../src/mounts';
import { wayDir } from '../src/waysigns';
import { setFog, setAtmosphere, setShade } from '../src/gfx';
import { t } from '../src/i18n';

const T = TILE;
const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const hex = (c: number) => '#' + c.toString(16).padStart(6, '0');
const swatch = (c: number | undefined) =>
  c === undefined
    ? ''
    : `<i class="sw" style="background:${hex(c)}" title="${hex(c)}"></i><code>${hex(c)}</code>`;

// ------------------------------------------------------------------ catalogue
export const PROP_GROUPS = [
  'Vehicles',
  'Street',
  'Interior',
  'Nature',
  'Machines & objectives',
  'Story items',
  'Doors & barriers',
  'Traps',
  'Buildings & walls',
  'Set dressing (automatic)',
];
type Kind =
  | 'prop'
  | 'deco'
  | 'item'
  | 'note'
  | 'door'
  | 'trap'
  | 'mount'
  | 'wall'
  | 'floor'
  | 'area'
  | 'lamp';
/** One place a thing stands in a chapter (tile coordinates). `n`: how many cells it stands for (walls, floors). */
interface Use {
  ch: number;
  x: number;
  z: number;
  lv: number;
  v: number;
  n?: number;
  label?: string;
}
/** One way the chapters use a thing: a size, a colour, a turn. */
interface Variant {
  sig: string;
  n: number;
  chs: Set<number>;
  prop?: Prop;
  deco?: Deco;
  /** Doors: tiles along the opening and through it. */ len?: number;
  th?: number;
  /** Walls: height in metres. */ h?: number;
  label?: string;
  /** A 'lightbox' deco: what its sample is given to hang on or stand on (a wall behind it, a roof under it). */
  mount?: 'wall' | 'roof';
}
export interface PropItem {
  key: string;
  label: string;
  group: string;
  kind: Kind;
  /** The id in the level data (a PropType, a DecoKind, a door kind...). */ id: string;
  /** Which code draws it. */ by: string;
  variants: Variant[];
  uses: Use[];
  /** Machines: the ones that are a step's objective (`obj()`), by use prompt. */ objs: Use[];
  /** Floor type under each use. */ floors: Map<number, number>;
  look?: DoorLook;
  /** Props drawn as something else (Prop.look): `id` is then the type the look usually stands on. */ plook?: PropLook;
  /** Lore notes drawn as something other than a sheet of paper (Note.look). */ nlook?: NoteLook;
  skin?: TrapSkin;
  floor?: number;
  /** Floors: keep the automatic clutter (a set-dressing sample). */ clutter?: boolean;
  /** Areas: the floor label that names one, and the chapter whose rule it is (areas.ts AREA_RULES). */ area?: {
    ch: number;
    re: RegExp;
  };
}

const PROPS: [PropType, string, string][] = [
  ['car', 'Car', 'Vehicles'],
  ['van', 'Van', 'Vehicles'],
  ['bus', 'Bus / tram', 'Vehicles'],
  ['truck', 'Truck', 'Vehicles'],
  ['hopper', 'Hopper wagon', 'Vehicles'],
  ['barge', 'Barge', 'Vehicles'],
  ['tank', 'Storage tank / tanker car', 'Vehicles'],
  ['container', 'Shipping container', 'Street'],
  ['barrier', 'Road barrier', 'Street'],
  ['dumpster', 'Dumpster', 'Street'],
  ['crate', 'Crate stack', 'Street'],
  ['pallet', 'Pallet', 'Street'],
  ['barrel', 'Barrel', 'Street'],
  ['bench', 'Bench', 'Street'],
  ['fountain', 'Fountain', 'Street'],
  ['billboard', 'Billboard', 'Street'],
  ['tent', 'Tent', 'Street'],
  ['cabin', 'Cabin', 'Street'],
  ['shelf', 'Shelf', 'Interior'],
  ['desk', 'Desk', 'Interior'],
  ['bed', 'Bed', 'Interior'],
  ['counter', 'Counter', 'Interior'],
  ['pillar', 'Pillar', 'Interior'],
  ['tree', 'Tree', 'Nature'],
  ['pine', 'Pine', 'Nature'],
  ['bush', 'Bush', 'Nature'],
  ['rock', 'Rock', 'Nature'],
  ['gen', 'Generator', 'Machines & objectives'],
  ['radio', 'Radio set', 'Machines & objectives'],
  ['lever', 'Lever', 'Machines & objectives'],
  ['terminal', 'Terminal', 'Machines & objectives'],
  ['valve', 'Valve', 'Machines & objectives'],
  ['battery', 'Battery', 'Machines & objectives'],
  ['beacon', 'Beacon', 'Machines & objectives'],
];
/** Looks a prop can stand in for (shared/level.ts PropLook): the type each usually stands on, its label and group. */
const LOOKS: [PropLook, PropType, string, string][] = [
  ['pump', 'gen', 'Fuel pump', 'Machines & objectives'],
  ['fogmachine', 'gen', 'Fog machine', 'Machines & objectives'],
  ['filler', 'valve', 'Fuel filler and crank', 'Machines & objectives'],
  ['ignition', 'terminal', 'Ignition panel', 'Machines & objectives'],
  ['sandbags', 'barrier', 'Sandbags', 'Street'],
  ['swing', 'beacon', 'Swing frame', 'Street'],
  ['hoop', 'beacon', 'Basketball hoop', 'Street'],
  ['dryers', 'counter', 'Laundromat washers and dryers', 'Interior'],
  ['leverframe', 'counter', 'Signal box lever frame', 'Machines & objectives'],
  ['hvac', 'gen', 'Rooftop air-con unit', 'Machines & objectives'],
  ['busseats', 'bench', 'Bus seats', 'Interior'],
  ['tram', 'bus', 'Heritage tram', 'Street'],
  ['siren', 'beacon', 'Evacuation siren', 'Street'],
  ['books', 'shelf', 'Book stacks', 'Interior'],
  ['wire', 'barrier', 'Wire-topped barrier', 'Street'],
  ['chopper', 'container', 'Crashed helicopter', 'Story items'],
  ['pod', 'bed', 'Dreamwell sleep pod', 'Interior'],
  ['ambulance', 'van', 'Ambulance / police van', 'Vehicles'],
  ['loco', 'bus', 'Diesel locomotive', 'Vehicles'],
  ['mast', 'pillar', 'Transmitter mast (Morning Bell)', 'Story items'],
  ['sleeper', 'bed', 'Curled-up sleeper', 'Story items'],
  ['souppot', 'gen', 'Soup range and stockpot', 'Interior'],
  ['glass', 'barrier', 'Glass partition', 'Interior'],
  ['table', 'desk', 'Café table', 'Interior'],
  ['coffee', 'terminal', 'Coffee machine', 'Interior'],
  ['boxcar', 'container', 'Boxcar', 'Vehicles'],
  ['shipbell', 'beacon', 'Ship\u2019s bell', 'Story items'],
  ['crane', 'pillar', 'Dock crane (four legs)', 'Street'],
  ['pillows', 'pallet', 'Pillow pallet', 'Street'],
  ['leak', 'valve', 'Leaking valve', 'Machines & objectives'],
  ['redbutton', 'lever', 'Big red button', 'Machines & objectives'],
  ['wakeup', 'billboard', 'Snoozle board, WAKE UP', 'Street'],
  ['logs', 'tank', 'Log stack / fallen trunk', 'Street'],
  ['limo', 'car', 'Pell\u2019s limo', 'Vehicles'],
  ['climber', 'pillar', 'Flattened jungle gym', 'Street'],
  ['bedframes', 'bed', 'Bed frames', 'Street'],
  ['sofa', 'bench', 'Sofa', 'Interior'],
  ['moonsign', 'billboard', 'Forty Winks moon sign', 'Street'],
  ['telescope', 'beacon', 'Coin telescope', 'Street'],
  ['mattress', 'bed', 'Lou\u2019s mattress', 'Story items'],
  ['towtruck', 'truck', 'Tow truck', 'Vehicles'],
  ['forklift', 'truck', 'Forklift', 'Vehicles'],
  ['mannequin', 'terminal', 'Pyjama mannequin', 'Interior'],
  ['bell', 'terminal', 'Morning Bell console', 'Machines & objectives'],
  ['beachhut', 'cabin', 'Beach hut on stilts', 'Street'],
];
/** The footprint (tiles: w, d) a look is shown at when no chapter uses it: the size a chapter would give it. */
const LOOK_SIZE: Partial<Record<PropLook, [number, number]>> = {
  tram: [3, 12],
  books: [1, 6],
  sandbags: [1, 3],
  wire: [1, 3],
  chopper: [2, 3],
  pod: [2, 3],
  ambulance: [1, 3],
  loco: [2, 6],
  mast: [2, 2],
  sleeper: [1, 2],
  souppot: [2, 2],
  glass: [1, 4],
  table: [1, 2],
  boxcar: [2, 6],
  pillows: [2, 2],
  wakeup: [1, 4],
  logs: [1, 4],
  limo: [1, 3],
  bedframes: [1, 2],
  sofa: [1, 3],
  moonsign: [6, 1],
  mattress: [2, 3],
  towtruck: [2, 3],
  forklift: [2, 3],
  beachhut: [2, 3],
};
const NOTE_LOOKS: [NoteLook, string][] = [
  ['flyer', 'Lore note: flyer'],
  ['whiteboard', 'Lore note: whiteboard'],
  ['card', 'Lore note: greetings card'],
  ['book', 'Lore note: logbook'],
  ['spike', 'Lore note: order spike'],
  ['clipboard', 'Lore note: clipboard'],
  ['mask', 'Lore note: silk eye mask on a post'],
];
const OBJ_LOOKS = new Set<string>([
  'gen',
  'radio',
  'lever',
  'terminal',
  'valve',
  'battery',
  'beacon',
]);
const DECOS: [DecoKind, string, string][] = [
  ['rail', 'Railway track', 'Street'],
  ['sign', 'Painted sign', 'Street'],
  ['lightbox', 'Light-box sign', 'Street'],
  ['waysign', 'Way sign', 'Street'],
  ['poster', 'Poster', 'Street'],
  ['awning', 'Awning', 'Street'],
  ['lanterns', 'Lantern string', 'Street'],
  ['marquee', 'Marquee', 'Street'],
  ['canopy', 'Canopy roof', 'Street'],
  ['truss', 'Truss', 'Street'],
  ['helipad', 'Helipad', 'Street'],
  ['portico', 'Portico', 'Buildings & walls'],
  ['clocktower', 'Clock tower', 'Buildings & walls'],
  ['facade', 'Facade', 'Buildings & walls'],
  ['atrium', 'Atrium glazing', 'Buildings & walls'],
  ['flatdeck', 'Flat deck', 'Buildings & walls'],
  ['sleeper', 'Big Lou asleep', 'Story items'],
  ['trail', 'Sleepwalkers\u2019 trail', 'Story items'],
  ['junctionbox', 'Junction box', 'Story items'],
  ['critters', 'Ducks and pigeons', 'Story items'],
  ['chandelier', 'Ballroom chandelier', 'Interior'],
];
/** Way signs (waysigns.ts): each look, with a sample destination, shown with its arrow each of the four ways. */
const WAY_LOOKS: [WaySignLook, string][] = [
  ['spray', 'EVAC'],
  ['neon', 'NIGHT MARKET'],
  ['board', "TONY'S PIZZA"],
  ['plate', 'FUEL POINT'],
  ['road', 'MAPLE TUNNEL'],
  ['post', 'RANGER CABIN'],
  ['hang', 'MAIN LOBBY'],
];
/** The arrow on a face, by `wayDir`: its glyph, and the world yaw that draws it on a face looking along +z. */
const WAY_ARROWS: [string, number][] = [
  ['↑', Math.PI],
  ['→', Math.PI / 2],
  ['↓', 0],
  ['←', -Math.PI / 2],
];
const waySig = (look: WaySignLook | undefined, dir: number) => `${look ?? 'spray'}/${dir}`;
const ITEMS: [ItemLook, string][] = [
  ['fuel', 'Fuel can'],
  ['fuse', 'Fuse'],
  ['keycard', 'Keycard'],
  ['medicine', 'Medicine'],
  ['part', 'Spare part'],
  ['tape', 'Tape'],
  ['drum', 'Diesel drum'],
  ['key', 'Key on a fob'],
  ['jug', 'Plastic jug'],
];
const DOORS: [Door['kind'], DoorLook | undefined, string][] = [
  ['shutter', undefined, 'Shutter'],
  ['lift', undefined, 'Lift doors'],
  ['side', undefined, 'Burst-room side door'],
  ['fence', undefined, 'Fence gate'],
  ['boom', undefined, 'Boom gate'],
  ['bridge', undefined, 'Drawbridge leaf'],
  ['barricade', undefined, 'Barricade'],
  ['barricade', 'tanker', 'Tanker across the road'],
  ['barricade', 'container', 'Container across the road'],
  ['barricade', 'flatbed', 'Flatbed lorry across the road'],
  ['boss', undefined, 'Mattress pile (boss door)'],
];
const WALLS: [number, string][] = [
  [WALL.BUILDING, 'Building wall'],
  [WALL.ROCK, 'Rock cliff'],
  [WALL.HEDGE, 'Hedge / treeline'],
  [WALL.FENCE, 'Fence wall'],
  [WALL.SCRAP, 'Scrap stack'],
];
const ROOMS: [number, string][] = [
  [F.INTERIOR, 'Room: interior floor'],
  [F.TILES, 'Room: tiled floor'],
  [F.WOOD, 'Room: wooden floor'],
  [F.SAFE, 'Safe room'],
];
/** Named areas (client/src/areas.ts AREA_STYLES): one floor label that names each, and its chapter. Mirrors AREA_RULES there. */
const AREAS: [string, string, number, RegExp][] = [
  ['pizzeria', 'Area: pizzeria', 0, /^TONY'S PIZZA$/],
  ['laundry', 'Area: laundry', 0, /LATHER LAUNDRY|SUDS & BUBBLES/],
  ['diner', 'Area: diner', 0, /\bDINER$/],
  ['garage', 'Area: parking garage', 0, /^LEVEL 2$|^PAY STATION$|^PELL PLAZA PARKING$/],
  ['underpass', 'Area: underpass', 0, /UNDERPASS/],
  [
    'sleep clinic',
    'Area: sleep clinic',
    1,
    /^DREAMWELL SLEEP CLINIC$|^SLEEP TRIALS$|^NAP POD SHOWROOM$/,
  ],
  ['cineplex', 'Area: cineplex', 1, /^GALLERIA CINEPLEX$|^SCREEN \d/],
  ['plant', 'Area: mixing plant', 2, /^MIXING FLOOR$|^MIX CONTROL$|^TANK CREW LOCKERS$/],
  ['lab', 'Area: laboratory', 2, /LABORATORIES|^LAB [A-Z]\b|^SOUND LAB$|^FORMULATION/],
  ['fish market', 'Area: fish market', 2, /^FISH MARKET$|^WET FISH$|^AUCTION FLOOR$|^ICE HOUSE$/],
  [
    'industrial',
    'Area: industrial shed',
    2,
    /^ENGINE HOUSE$|^CAR SHOP$|^ROUNDHOUSE$|^DOCK SHED \d|^NET SHED$/,
  ],
];
const DRESS: [number, string][] = [
  [F.ASPHALT, 'Dressing: asphalt street'],
  [F.SIDEWALK, 'Dressing: sidewalk'],
  [F.CONCRETE, 'Dressing: concrete yard'],
  [F.GRASS, 'Dressing: grass'],
  [F.DIRT, 'Dressing: dirt'],
  [F.INTERIOR, 'Dressing: interior room'],
  [F.TILES, 'Dressing: tiled room'],
  [F.WOOD, 'Dressing: wooden room'],
  [F.SAFE, 'Dressing: safe room'],
];
/** Rough heights (m), only to frame the camera. */
const TALL: Record<string, number> = {
  bus: 2.8,
  truck: 3.1,
  container: 2.6,
  billboard: 5,
  tent: 2.8,
  cabin: 3.4,
  hopper: 3,
  barge: 2.6,
  tank: 5,
  tree: 4.9,
  pine: 4.9,
  pillar: 4.2,
  crate: 2.4,
  shelf: 2.2,
  dumpster: 2,
  terminal: 1.9,
};
/** The same for looks. */
const LOOK_TALL: Partial<Record<PropLook, number>> = {
  pump: 2.4,
  fogmachine: 1.6,
  filler: 1.6,
  ignition: 1.9,
  sandbags: 1,
  swing: 2.4,
  hoop: 3.5,
  dryers: 1.14,
  leverframe: 1.6,
  hvac: 1.4,
  busseats: 1.2,
  tram: 4.6,
  siren: 3.6,
  books: 2.25,
  wire: 1.4,
  chopper: 12,
  pod: 1.7,
  ambulance: 1.9,
  loco: 2.8,
  mast: 21,
  sleeper: 1.4,
  souppot: 2.1,
  glass: 2.4,
  table: 0.9,
  coffee: 1.9,
  boxcar: 2.6,
  shipbell: 1.9,
  crane: 20,
  pillows: 1.2,
  leak: 1.3,
  redbutton: 1.7,
  wakeup: 5,
  logs: 2.4,
  limo: 1.4,
  climber: 2.6,
  bedframes: 0.85,
  sofa: 0.9,
  moonsign: 5.6,
  telescope: 1.6,
  mattress: 0.85,
  towtruck: 3.1,
  forklift: 3.1,
  mannequin: 1.9,
  bell: 1.9,
  beachhut: 2.6,
};

let items: PropItem[] | null = null;
const byKey = new Map<string, PropItem>();

/** Every item, with where the chapters use it. Built on first call (it builds all the chapters). */
export function propItems(): PropItem[] {
  if (items) return items;
  const list: PropItem[] = [];
  const mk = (
    key: string,
    label: string,
    group: string,
    kind: Kind,
    id: string,
    by: string,
    more: Partial<PropItem> = {},
  ): PropItem => {
    const it: PropItem = {
      key,
      label,
      group,
      kind,
      id,
      by,
      variants: [],
      uses: [],
      objs: [],
      floors: new Map(),
      ...more,
    };
    list.push(it);
    byKey.set(key, it);
    return it;
  };
  for (const [id, label, group] of PROPS)
    mk(`p-${id}`, label, group, 'prop', id, 'world.ts drawProp');
  for (const [look, id, label, group] of LOOKS)
    mk(`k-${look}`, label, group, 'prop', id, 'proplooks.ts drawPropLook', { plook: look });
  mk('l-lamp', 'Lamp', 'Street', 'lamp', 'lamp', 'world.ts (lamps)');
  for (const [id, label, group] of DECOS)
    mk(
      `o-${id}`,
      label,
      group,
      'deco',
      id,
      id === 'rail'
        ? 'ground.ts'
        : id === 'waysign' || id === 'trail'
          ? 'waysigns.ts, proplooks.ts drawStoryTrail (world.ts drawDeco)'
          : 'world.ts drawDeco',
    );
  // A way sign's variants are its looks and arrows, whatever the chapters use (their signs are counted under these).
  for (const [look, text] of WAY_LOOKS)
    WAY_ARROWS.forEach(([, to], dir) =>
      byKey.get('o-waysign')!.variants.push({
        sig: waySig(look, dir),
        n: 0,
        chs: new Set(),
        deco: { kind: 'waysign', x: 0, z: 0, y: 0, rot: 0, look, to, text },
      }),
    );
  // Shown whatever the chapters use: a light box standing free on a roof (its back and posts), and the clock tower
  // with `text`, which is a signal tower (world.ts drawDeco).
  byKey.get('o-lightbox')!.variants.push({
    sig: 'guide/roof',
    n: 0,
    chs: new Set(),
    mount: 'roof',
    label: 'TRANSIT DEPOT',
    deco: {
      kind: 'lightbox',
      x: 0,
      z: 0,
      y: 5,
      w: 8,
      h: 2,
      rot: 0,
      text: 'TRANSIT DEPOT',
      color: 0xfff1c9,
      color2: 0x2a7470,
    },
  });
  byKey.get('o-clocktower')!.variants.push({
    sig: 'guide/signal',
    n: 0,
    chs: new Set(),
    label: 'DISPATCH',
    deco: { kind: 'clocktower', x: 0, z: 0, y: 0, w: 4, h: 16, color: 0xe8e3f0, text: 'DISPATCH' },
  });
  // Shown whatever the chapters use: a junction box on a wall, and both kinds of bird.
  byKey.get('o-junctionbox')!.variants.push({
    sig: 'guide/wall',
    n: 0,
    chs: new Set(),
    mount: 'wall',
    deco: { kind: 'junctionbox', x: 0, z: 0, y: 0, rot: 0 },
  });
  for (const text of ['duck', 'pigeon'])
    byKey.get('o-critters')!.variants.push({
      sig: `guide/${text}`,
      n: 0,
      chs: new Set(),
      label: text,
      deco: { kind: 'critters', x: 0, z: 0, y: 0, rot: 0, text },
    });
  // Story trails (proplooks.ts drawStoryTrail): one variant for each piece.
  for (const text of ['prints', 'slipper', 'phone', 'bottle', 'belt', 'furrow', 'cap'])
    byKey.get('o-trail')!.variants.push({
      sig: `guide/${text}`,
      n: 0,
      chs: new Set(),
      label: text,
      deco: { kind: 'trail', x: 0, z: 0, y: text === 'belt' ? 1.1 : 0, rot: 0, text },
    });
  for (const w of WEAPONS)
    if (w.slot === 'mount')
      mk(`m-${w.id}`, w.name, 'Machines & objectives', 'mount', w.id, 'mounts.ts');
  for (const [id, label] of ITEMS)
    mk(`i-${id}`, label, 'Story items', 'item', id, 'pickups.ts pickupGeo');
  mk('n-note', 'Lore note', 'Story items', 'note', 'note', 'world.ts (notes)');
  for (const [look, label] of NOTE_LOOKS)
    mk(`n-note-${look}`, label, 'Story items', 'note', 'note', 'pickups.ts noteGeo', {
      nlook: look,
    });
  for (const [kind, look, label] of DOORS)
    mk(
      `d-${kind}${look ? `-${look}` : ''}`,
      label,
      'Doors & barriers',
      'door',
      kind,
      kind === 'side' ? 'sidedoors.ts' : 'world.ts (doors)',
      { look },
    );
  mk('t-car', 'Alarm car', 'Traps', 'trap', 'car', 'world.ts drawProp + trapgfx.ts');
  mk('t-light', 'Nightlight', 'Traps', 'trap', 'light', 'trapgfx.ts');
  mk('t-alarm', 'Security alarm', 'Traps', 'trap', 'light', 'trapgfx.ts', { skin: 'alarm' });
  for (const [k, label] of WALLS)
    mk(`w-${k}`, label, 'Buildings & walls', 'wall', String(k), 'arch.ts');
  for (const [f, label] of ROOMS)
    mk(
      `r-${FLOOR_NAMES[f]}`,
      label,
      'Buildings & walls',
      'floor',
      FLOOR_NAMES[f],
      'arch.ts, ground.ts',
      {
        floor: f,
      },
    );
  for (const [id, label, ch, re] of AREAS)
    mk(`a-${id.replace(/ /g, '-')}`, label, 'Buildings & walls', 'area', id, 'areas.ts, arch.ts', {
      area: { ch, re },
    });
  for (const [f, label] of DRESS)
    mk(
      `s-${FLOOR_NAMES[f]}`,
      label,
      'Set dressing (automatic)',
      'floor',
      FLOOR_NAMES[f],
      'dressing.ts',
      {
        floor: f,
        clutter: true,
      },
    );

  /** Note a use of `key` in variant `sig` (made by `make` the first time it is seen). */
  const add = (
    key: string,
    use: Omit<Use, 'v'>,
    sig: string,
    make: () => Partial<Variant>,
    floor?: number,
  ): void => {
    const it = byKey.get(key);
    if (!it) return;
    let v = it.variants.findIndex((q) => q.sig === sig);
    if (v < 0) v = it.variants.push({ sig, n: 0, chs: new Set(), ...make() }) - 1;
    const n = use.n ?? 1;
    it.variants[v].n += n;
    it.variants[v].chs.add(use.ch);
    it.uses.push({ ...use, v });
    if (floor !== undefined) it.floors.set(floor, (it.floors.get(floor) ?? 0) + n);
  };
  const r2 = (v: number | undefined) => (v === undefined ? '-' : String(Math.round(v * 100) / 100));
  for (const c of CHAPTERS) {
    const ch = c.index,
      d = getLevel(ch).def,
      WH = d.W * d.H;
    const lvOf = (y: number | undefined) =>
      Math.max(0, Math.min(d.levels - 1, Math.round((y ?? 0) / STOREY)));
    const floorAt = (x: number, z: number, lv: number) =>
      x < 0 || z < 0 || x >= d.W || z >= d.H ? F.NONE : d.floor[lv * WH + z * d.W + x];
    const tile = (m: number) => Math.floor(m / T);
    const cL = getLevel(ch),
      cS = storeysOf(cL);
    for (const p of d.props) {
      const lv = p.lv ?? 0;
      // (A prop with a look is that look's item, not its type's: the signature carries type and look, so the two never merge.)
      add(
        p.look ? `k-${p.look}` : `p-${p.type}`,
        { ch, x: Math.floor(p.x + p.w / 2), z: Math.floor(p.z + p.d / 2), lv },
        `${p.type}/${p.look ?? '-'}/${p.w}x${p.d}/${p.color ?? '-'}/${r2(p.rot)}`,
        () => ({
          prop: {
            type: p.type,
            x: 0,
            z: 0,
            w: p.w,
            d: p.d,
            color: p.color,
            rot: p.rot,
            ...(p.look ? { look: p.look } : {}),
          },
        }),
        floorAt(p.x, p.z, lv),
      );
    }
    for (const o of d.decos) {
      // (Its storey is a guess from its height: most hang on a ground-floor wall, above head height.)
      const lv = o.y < STOREY * 1.5 ? 0 : lvOf(o.y - STOREY / 2);
      if (o.kind === 'waysign' || o.kind === 'trail') {
        // (On the floor or at eye height on its own storey; one variant per look and arrow, one for every trail.)
        const sig = o.kind === 'trail' ? 'default' : waySig(o.look, wayDir(o.to ?? 0, o.rot ?? 0));
        add(
          `o-${o.kind}`,
          { ch, x: tile(o.x), z: tile(o.z), lv: lvOf(o.y - 1.5), label: o.text },
          sig,
          () => ({
            deco: { kind: o.kind, x: 0, z: 0, y: 0 },
          }),
        );
        continue;
      }
      // (A light box is shown on what holds it up in the chapter: the wall behind it, or the roof it stands on.)
      let mount: Variant['mount'];
      if (o.kind === 'lightbox') {
        const mt = lightboxMount(cL, cS, o);
        mount = mt.backed ? 'wall' : mt.foot(0, -0.2) !== null ? 'roof' : undefined;
      } else if (o.kind === 'junctionbox') mount = 'wall';
      add(
        `o-${o.kind}`,
        { ch, x: tile(o.x), z: tile(o.z), lv },
        [
          o.w,
          o.d,
          o.h,
          o.rot,
          o.x1 === undefined ? undefined : o.x1 - o.x,
          o.z1 === undefined ? undefined : o.z1 - o.z,
          o.y,
        ]
          .map(r2)
          .join('/') +
          `/${o.color ?? '-'}/${o.color2 ?? '-'}/${o.text ?? ''}` +
          (mount ? `/${mount}` : ''),
        () => ({ deco: { ...o }, label: o.text, mount }),
      );
    }
    for (const p of d.pickups) {
      const u = { ch, x: tile(p.x), z: tile(p.z), lv: lvOf(p.y), label: p.label };
      if (p.kind === 'item') add(`i-${p.look}`, u, 'one', () => ({}), floorAt(u.x, u.z, u.lv));
      else if (p.kind === 'obj') {
        // (The machine's prop on that tile says what it is drawn as.)
        const as = d.props.find(
          (q) => q.type === p.look && q.x === u.x && q.z === u.z && (q.lv ?? 0) === u.lv,
        )?.look;
        byKey.get(as ? `k-${as}` : `p-${p.look}`)?.objs.push({ ...u, v: 0 });
      }
    }
    for (const n of d.notes) {
      const u = { ch, x: tile(n.x), z: tile(n.z), lv: lvOf(n.y), label: n.title };
      // (A whiteboard whose title calls it a chalkboard is drawn as one: its own variant.)
      if (n.look) {
        const model = noteModel(n.look, n.title);
        add(`n-note-${n.look}`, u, model, () => ({ label: n.title }), floorAt(u.x, u.z, u.lv));
      } else add('n-note', u, 'one', () => ({}), floorAt(u.x, u.z, u.lv));
    }
    for (const o of d.doors) {
      const w = o.x1 - o.x0 + 1,
        dd = o.z1 - o.z0 + 1,
        len = Math.max(w, dd),
        th = Math.min(w, dd);
      add(
        `d-${o.kind}${o.look ? `-${o.look}` : ''}`,
        { ch, x: (o.x0 + o.x1) >> 1, z: (o.z0 + o.z1) >> 1, lv: o.lv ?? 0, label: o.label },
        `${len}x${th}`,
        () => ({ len, th, label: o.label }),
        floorAt(o.x0, o.z0, o.lv ?? 0),
      );
    }
    for (const tr of d.traps) {
      const lv = lvOf(tr.y);
      if (tr.kind === 'car') {
        const p = d.props.find((q) => q.type === 'car' && q.x === tr.tx && q.z === tr.tz);
        add(
          't-car',
          { ch, x: tr.tx, z: tr.tz, lv },
          `${tr.w}x${tr.d}/${p?.color ?? '-'}/${r2(p?.rot)}`,
          () => ({
            prop: { type: 'car', x: 0, z: 0, w: tr.w, d: tr.d, color: p?.color, rot: p?.rot },
          }),
          floorAt(tr.tx, tr.tz, lv),
        );
      } else
        add(
          tr.skin === 'alarm' ? 't-alarm' : 't-light',
          { ch, x: tr.tx, z: tr.tz, lv },
          'one',
          () => ({}),
          floorAt(tr.tx, tr.tz, lv),
        );
    }
    for (const m of d.mounts) {
      const u = { ch, x: tile(m.x), z: tile(m.z), lv: lvOf(m.y) };
      add(`m-${m.kind}`, u, 'one', () => ({}), floorAt(u.x, u.z, u.lv));
    }
    for (const l of d.lamps) {
      const u = { ch, x: tile(l.x), z: tile(l.z), lv: lvOf(l.y) };
      const f = floorAt(u.x, u.z, u.lv);
      // (Three looks: a post outdoors, a panel indoors, a pendant over wood.)
      const kind = !isIndoor(f) ? F.ASPHALT : f === F.WOOD ? F.WOOD : F.INTERIOR;
      add('l-lamp', u, 'one', () => ({}), kind);
    }
    // Walls and floors: cells per chapter, and the first one as somewhere to look.
    const wallN = new Map<string, Omit<Use, 'v'>>(),
      floorN = new Map<number, Omit<Use, 'v'>>();
    for (let lv = 0; lv < d.levels; lv++)
      for (let z = 0; z < d.H; z++)
        for (let x = 0; x < d.W; x++) {
          const i = lv * WH + z * d.W + x,
            f = d.floor[i];
          if (f !== F.NONE) {
            const u = floorN.get(f);
            if (u) u.n!++;
            else floorN.set(f, { ch, x, z, lv, n: 1 });
            continue;
          }
          if (lv > 0) continue;
          // Only walls that show: beside open floor.
          if (!(
            floorAt(x + 1, z, 0) !== F.NONE ||
            floorAt(x - 1, z, 0) !== F.NONE ||
            floorAt(x, z + 1, 0) !== F.NONE ||
            floorAt(x, z - 1, 0) !== F.NONE
          ))
            continue;
          const h = Math.round(d.wallH[i] * 10) / 10,
            k = `${d.wallKind[i]}/${h}`;
          const u = wallN.get(k);
          if (u) u.n!++;
          else wallN.set(k, { ch, x, z, lv, n: 1 });
        }
    for (const [k, u] of wallN) {
      const [kind, h] = k.split('/');
      add(`w-${kind}`, u, h, () => ({ h: Number(h) }));
    }
    for (const [f, u] of floorN)
      for (const pre of ['r', 's']) add(`${pre}-${FLOOR_NAMES[f]}`, u, 'one', () => ({}));
    for (const it of list)
      if (it.area && it.area.ch === ch)
        for (const l of d.labels)
          if (it.area.re.test(l.text)) {
            const lv = lvOf(l.y),
              x = Math.floor(l.x),
              z = Math.floor(l.z);
            add(
              it.key,
              { ch, x, z, lv, label: l.text },
              l.text,
              () => ({ label: l.text }),
              floorAt(x, z, lv),
            );
          }
  }
  for (const it of list) {
    // Most used first; the uses keep pointing at the right one.
    const order = it.variants.map((_, i) => i).sort((a, b) => it.variants[b].n - it.variants[a].n);
    const to = new Map(order.map((o, i) => [o, i]));
    it.variants = order.map((o) => it.variants[o]);
    for (const u of it.uses) u.v = to.get(u.v)!;
    if (!it.variants.length)
      it.variants.push({
        sig: 'default',
        n: 0,
        chs: new Set(),
        ...(it.kind === 'prop' || it.key === 't-car'
          ? {
              prop: {
                type: it.kind === 'prop' ? (it.id as PropType) : 'car',
                x: 0,
                z: 0,
                // (A look that only reads at some length is shown at the size a chapter would give it.)
                w: (it.plook && LOOK_SIZE[it.plook]?.[0]) ?? 1,
                d: it.key === 't-car' ? 2 : ((it.plook && LOOK_SIZE[it.plook]?.[1]) ?? 1),
                ...(it.plook ? { look: it.plook } : {}),
              },
            }
          : it.kind === 'deco'
            ? { deco: { kind: it.id as DecoKind, x: 0, z: 0, y: 0 } }
            : it.kind === 'door'
              ? { len: 2, th: 1 }
              : it.kind === 'wall'
                ? { h: 3 }
                : {}),
      });
  }
  return (items = list);
}
export const countOf = (it: PropItem): number => it.uses.reduce((a, u) => a + (u.n ?? 1), 0);

// --------------------------------------------------------------------- state
/** The guide's turntable camera (guide.ts `view`): the props tab moves its centre and limits. */
export interface PropView {
  yaw: number;
  pitch: number;
  dist: number;
  y: number;
  spin: boolean;
  cx: number;
  cz: number;
  max: number;
}
let view: PropView,
  rerender: () => void = () => {};
/** The chapter whose theme, light and dressing the samples take (CHAPTERS index). */
let themeCh = Math.max(
  0,
  Math.min(CHAPTERS.length - 1, Number(localStorage.getItem('guide.props.ch') ?? 0) || 0),
);
const st = {
  key: '',
  v: 0,
  floor: -1,
  open: false,
  trap: TRAP_ST.ARMED as number,
  marker: true,
  /** A use shown in place (a window of its chapter) instead of the sample. */ ctx: null as Use | null,
  err: '',
};
interface Shown {
  world: World;
  traps?: TrapLooks;
  mounts?: Mounts;
  door?: number;
  side?: boolean;
  objStep?: number;
  trapSt: Uint8Array;
  ringLeft: Float32Array;
}
let shown: Shown | null = null;

export function initProps(v: PropView, redraw: () => void): void {
  view = v;
  rerender = redraw;
}
export const themeChapter = (): number => themeCh;
export function setThemeChapter(ch: number): void {
  themeCh = ch;
  localStorage.setItem('guide.props.ch', String(ch));
  if (st.key) showProp(st.key, false);
}

// ------------------------------------------------------------------- samples
interface Sample {
  L: Level;
  /** What to look at (metres) and from how far. */ x: number;
  z: number;
  y: number;
  dist: number;
  /** The furthest the camera may back off (default: well clear of the sample). */ max?: number;
  door?: number;
  side?: boolean;
  objStep?: number;
  itemStep?: number;
}
interface Base {
  b: LevelBuilder;
  /** The middle tile. */ c: number;
  /** Close the level: `x`, `z` the tile point to look at. */
  done(x: number, z: number, y: number, dist: number, more?: Partial<Sample>): Sample;
}
/**
 * A patch of `floor` big enough for something `ext` tiles across: a plaza ringed by the chapter's buildings outdoors, a
 * room indoors, with two lamps. `clear`: no automatic clutter round the middle (the dressing keeps off quest spots,
 * so a grid of dummy steps clears the floor). `ch`: the chapter whose id and theme it carries.
 */
function base(ext: number, floor: number, ch: number, clear = true, levels = 1): Base {
  const e = Math.ceil(ext / 2),
    indoor = isIndoor(floor);
  const R = indoor ? Math.max(5, e + 4) : Math.max(11, e + 8),
    m = indoor ? 2 : 3,
    c = R + m,
    N = 2 * c + 1;
  const b = new LevelBuilder(N, N, levels);
  b.carve(c - R, c - R, c + R, c + R, floor);
  const o = Math.min(R - 1, e + 2);
  b.lamp(c - o, c + o + 1);
  b.lamp(c + o + 1, c - o);
  b.start([[c - R + 0.5, c - R + 0.5]]);
  const at = { x0: c - R, z0: c - R, x1: c - R, z1: c - R };
  if (clear) {
    const k = Math.min(R, e + 5);
    for (let z = -k; z <= k; z += 2.5)
      for (let x = -k; x <= k; x += 2.5)
        b.reach(at, { objective: '', at: [c + 0.5 + x, c + 0.5 + z] });
  } else b.reach(at, { objective: '' });
  return {
    b,
    c,
    done: (x, z, y, dist, more = {}) => ({
      L: new Level(
        b.done({
          id: CHAPTERS[ch].id,
          title: '',
          subtitle: '',
          intro: '',
          theme: getLevel(ch).def.theme,
        }),
      ),
      x: x * T,
      z: z * T,
      y,
      // Indoors the camera starts inside the room (from outside, walls and ceiling are seen through from behind).
      dist: indoor ? Math.min(dist, (R + 0.5) * T - 1.5) : dist,
      // With storeys the world culls by what a camera on the map can see: keep it over the map.
      ...(levels > 1 ? { max: (c - 1) * T } : {}),
      ...more,
    }),
  };
}
/** The floor a sample of `it` stands on: the one picked, else the one most of its uses stand on. */
function floorFor(it: PropItem, fallback: number): number {
  if (st.floor >= 0) return st.floor;
  let best = fallback,
    n = 0;
  for (const [f, k] of it.floors) if (k > n && f !== F.NONE && f !== F.WATER) [best, n] = [f, k];
  return best;
}
/** Floors offered for `it`: where it is used, most first. */
function floorChoices(it: PropItem): number[] {
  const used = [...it.floors.entries()]
    .filter(([f]) => f !== F.NONE && f !== F.WATER)
    .sort((a, b) => b[1] - a[1])
    .map(([f]) => f);
  return used.slice(0, 5);
}

function sample(it: PropItem, v: Variant, ch: number): Sample {
  switch (it.kind) {
    case 'prop': {
      const p = v.prop!,
        { b, c, done } = base(Math.max(p.w, p.d), floorFor(it, F.CONCRETE), ch);
      const x = c - Math.floor(p.w / 2),
        z = c - Math.floor(p.d / 2),
        tall = (p.look && LOOK_TALL[p.look]) ?? TALL[p.type] ?? 1.5,
        extra = { color: p.color, rot: p.rot, look: p.look };
      let objStep: number | undefined;
      if (
        OBJ_LOOKS.has(p.type) &&
        p.w === 1 &&
        p.d === 1 &&
        it.objs.length &&
        p.color === undefined &&
        p.rot === undefined
      ) {
        // As a chapter places a machine that a step uses: the same prop, with its marker over it while the step is on.
        // (`obj()` takes no colour or turn: a variant with either is shown as the plain prop it is.)
        const id = b.obj(p.type as ObjLook, x, z, it.objs[0].label ?? '', p.look);
        objStep = b.use(id, { objective: '' });
      } else b.prop(p.type, x, z, p.w, p.d, extra);
      // A dock crane is four legs, a jungle gym four posts: the other three, as a chapter places them.
      const span = p.look === 'crane' ? 6 : p.look === 'climber' ? 2 : 0;
      if (span) {
        const { b: b2, c: c2, done: done2 } = base(span * 2 + 2, floorFor(it, F.CONCRETE), ch),
          h = Math.floor(span / 2);
        for (const [ox, oz] of [
          [0, 0],
          [span, 0],
          [0, span - 1],
          [span, span - 1],
        ])
          b2.prop(p.type, c2 - h + ox, c2 - h + oz, p.w, p.d, extra);
        return done2(c2 + 0.5, c2 + 0.5, tall * 0.45, span * T * 2 + tall + 3);
      }
      return done(x + p.w / 2, z + p.d / 2, tall * 0.45, Math.max(p.w, p.d) * T * 1.5 + tall + 3, {
        objStep,
      });
    }
    case 'lamp': {
      const { c, done } = base(1, floorFor(it, F.ASPHALT), ch);
      // (The base's own lamps are the sample: look at the near one.)
      return done(c - 3, c + 4, 2.4, 9);
    }
    case 'deco': {
      if (v.deco!.kind === 'waysign') {
        // As a chapter places one: a board on open pavement, paint and neon on a wall north of the tile.
        const d = v.deco!,
          look = d.look ?? 'spray',
          // (A hanging blade needs a ceiling: an indoor floor.)
          { b, c, done } = base(3, look === 'hang' ? F.INTERIOR : F.SIDEWALK, ch);
        if (waySignStands(look)) b.waysign(look, c, c, d.to ?? 0, { face: 0, text: d.text });
        else {
          b.fill(c - 3, c - 2, c + 3, c - 1);
          b.walls(c - 3, c - 2, c + 3, c - 1, 0, 4);
          b.waysign(look, c, c, d.to ?? 0, { wall: '-z', text: d.text });
        }
        return done(
          c + 0.5,
          c + (waySignStands(look) ? 0.5 : 0.1),
          look === 'road' ? 2.4 : look === 'hang' ? 2.6 : waySignStands(look) ? 0.6 : 1.8,
          6.5,
        );
      }
      if (v.deco!.kind === 'trail') {
        // Several, since what lies in one comes from where it is.
        const { b, c, done } = base(5, F.SIDEWALK, ch);
        if (v.deco!.text) {
          // One piece of a story trail, by itself.
          const d = v.deco!;
          if (d.text === 'belt') {
            // Hung over the top strand of a wire-topped barrier, as chapter 5 has it.
            b.prop('barrier', c, c, 1, 1, { look: 'wire' });
            b.decos.push({
              ...d,
              x: (c + 0.5) * T + 0.25,
              z: (c + 0.5) * T,
              y: 1.345,
              rot: Math.PI / 2,
            });
            return done(c + 0.5, c + 0.5, 0.9, 4.5);
          }
          b.decos.push({ ...d, x: (c + 0.5) * T, z: (c + 0.5) * T });
          return done(c + 0.5, c + 0.5, d.y / 2 + 0.1, d.text === 'furrow' ? 7.5 : 3.5);
        }
        for (const [x, z, rot] of [
          [0.5, 0.5, 0],
          [-1.3, 0.2, 0.3],
          [2.2, 0.9, -0.2],
          [0.1, 2.4, 0.1],
          [-1.6, -1.7, -0.4],
          [1.9, -1.4, 0.2],
        ])
          b.trail(c + x, c + z, rot);
        return done(c + 0.5, c + 0.7, 0.1, 7.5);
      }
      const d = v.deco!,
        w = d.w ?? 2,
        dp = d.d ?? 2,
        pad = Math.max(w, dp) / 2;
      const x0 = Math.min(d.x, d.x1 ?? d.x) - pad,
        x1 = Math.max(d.x, d.x1 ?? d.x) + pad,
        z0 = Math.min(d.z, d.z1 ?? d.z) - pad,
        z1 = Math.max(d.z, d.z1 ?? d.z) + pad;
      const span = Math.max(x1 - x0, z1 - z0),
        { b, c, done } = base(span / T, F.CONCRETE, ch);
      // Moved by whole tiles, so what was on a tile edge stays on one.
      const sx = Math.round(((c + 0.5) * T - (x0 + x1) / 2) / T) * T,
        sz = Math.round(((c + 0.5) * T - (z0 + z1) / 2) / T) * T;
      // (At its real height over the ground: one from a roof or an upper storey floats that high.)
      const y = d.y;
      b.decos.push({
        ...d,
        x: d.x + sx,
        z: d.z + sz,
        x1: d.x1 === undefined ? undefined : d.x1 + sx,
        z1: d.z1 === undefined ? undefined : d.z1 + sz,
      });
      // (A junction box has no `h` of its own: its cabinet and conduit reach 3.6 m up the wall.)
      const h = d.h ?? (d.kind === 'junctionbox' ? 3 : 1);
      if (v.mount) {
        // The block it hangs on (taller than it) or stands on (up to its base), three tiles deep behind its face.
        const yaw = d.rot ?? 0,
          fx = Math.sin(yaw),
          fz = Math.cos(yaw);
        let tx0 = Infinity,
          tz0 = Infinity,
          tx1 = -Infinity,
          tz1 = -Infinity;
        for (let u = -w / 2; u <= w / 2 + 1e-6; u += Math.min(1, w))
          for (const back of [0.2, 5.8]) {
            const tx = Math.floor((d.x + sx + fz * u - fx * back) / T),
              tz = Math.floor((d.z + sz - fx * u - fz * back) / T);
            tx0 = Math.min(tx0, tx);
            tz0 = Math.min(tz0, tz);
            tx1 = Math.max(tx1, tx);
            tz1 = Math.max(tz1, tz);
          }
        b.fill(tx0, tz0, tx1, tz1);
        b.walls(tx0, tz0, tx1, tz1, 0, v.mount === 'wall' ? y + h + 0.8 : y);
      }
      return done(c + 0.5, c + 0.5, y + h / 2, span * 1.2 + h + 4);
    }
    case 'item': {
      const { b, c, done } = base(1, floorFor(it, F.CONCRETE), ch);
      b.item(it.id as ItemLook, 'guide', c, c, it.uses[0]?.label ?? it.label);
      const itemStep = b.collect('guide', { objective: '' });
      return done(c + 0.5, c + 0.5, 0.7, 4.5, { itemStep });
    }
    case 'note': {
      const { b, c, done } = base(1, floorFor(it, F.INTERIOR), ch);
      b.note(c, c, v.label ?? it.uses[0]?.label ?? 'Note', '', it.nlook);
      const stands = it.nlook === 'flyer' || it.nlook === 'whiteboard' || it.nlook === 'mask';
      return done(c + 0.5, c + 0.5, stands ? 0.9 : 0.6, stands ? 5.5 : 4.5);
    }
    case 'mount': {
      const { b, c, done } = base(2, floorFor(it, F.CONCRETE), ch);
      b.mount(it.id as MountKind, c, c, '+z');
      return done(c + 0.5, c + 0.5, 0.9, 6);
    }
    case 'trap': {
      if (it.id === 'car') {
        const p = v.prop!,
          { b, c, done } = base(Math.max(p.w, p.d), floorFor(it, F.ASPHALT), ch);
        const x = c - Math.floor(p.w / 2),
          z = c - Math.floor(p.d / 2);
        b.alarmCar(x, z, p.w, p.d, { color: p.color, rot: p.rot });
        return done(x + p.w / 2, z + p.d / 2, 0.8, 9);
      }
      // On a wall, shining at the camera's side (+z).
      const { b, c, done } = base(5, floorFor(it, F.CONCRETE), ch);
      b.fill(c - 3, c - 1, c + 3, c - 1);
      b.walls(c - 3, c - 1, c + 3, c - 1, WALL.BUILDING, 4.2);
      b.nightlight(c, c, '+z', it.skin);
      return done(c + 0.5, c + 0.4, 1.2, 9);
    }
    case 'door':
      return doorSample(it, v, ch);
    case 'wall': {
      const { b, c, done } = base(7, F.ASPHALT, ch),
        h = v.h ?? 3;
      b.fill(c - 3, c - 1, c + 3, c + 1);
      b.walls(c - 3, c - 1, c + 3, c + 1, Number(it.id) as 0 | 1 | 2 | 3 | 4, h);
      return done(c + 0.5, c + 0.5, Math.min(h, 9) / 2, Math.min(34, 13 + h * 1.2));
    }
    case 'floor': {
      const { c, done } = base(it.clutter ? 13 : 3, it.floor!, ch, !it.clutter);
      return done(c + 0.5, c + 0.5, 1.2, it.clutter ? 13 : 8);
    }
    case 'area': {
      // The room's floor is the one its label lies on in the chapter (a plain interior floor when that one is a deck
      // under a storey, which a flat sample cannot roof over); the label names the area (areas.ts).
      const { b, c, done } = base(
        5,
        isIndoor(floorFor(it, F.INTERIOR)) ? floorFor(it, F.INTERIOR) : F.INTERIOR,
        it.area!.ch,
      );
      b.label(v.label ?? '', c + 0.5, c + 2.5, 16);
      return done(c + 0.5, c + 0.5, 1.4, 9);
    }
  }
}

function doorSample(it: PropItem, v: Variant, ch: number): Sample {
  const len = v.len ?? 2,
    th = v.th ?? 1,
    kind = it.id as Door['kind'];
  if (kind === 'bridge') {
    // A deck one storey up with the leaf standing across it, and a ramp up to it (as chapter 3's drawbridge).
    const { b, c, done } = base(14, F.CONCRETE, ch, true, 2),
      x0 = c - Math.floor(len / 2),
      x1 = x0 + len - 1;
    b.stairs(x0, c + 6, x1, c + 9, '-z');
    b.level(1).carve(x0, c - 7, x1, c + 5, F.CONCRETE);
    const door = b.door(x0, c - 1, x1, c - 2 + th, 'bridge', v.label);
    b.level(0);
    return done(c + 0.5, c - 0.5, STOREY + 1.6, 16, { door });
  }
  if (kind === 'side') {
    // A burst room in a block, and a look-alike beside it on the same wall: the two must not differ.
    const { b, c, done } = base(11, F.SIDEWALK, ch);
    b.fill(c - 5, c - 4, c + 5, c);
    b.walls(c - 5, c - 4, c + 5, c, WALL.BUILDING, 7);
    b.burstRoom(
      { x0: c - 3, z0: c - 3, x1: c, z1: c - 1 },
      { x0: c - 2, z0: c, x1: c - 1, z1: c },
      '+z',
      { trigger: 'fuse' },
    );
    b.fakeDoor(c + 2, c, c + 3, c, '+z');
    return done(c + 0.5, c + 0.5, 1.5, 11, { door: b.doors.length - 1, side: true });
  }
  // A wall across the patch with the door in it. Street doors (gates, booms, vehicles across the way) stand in a fence
  // on the street's own floor; building doors (shutters, lifts) in a building wall, on indoor floor as `door()` lays it.
  const street = kind !== 'shutter' && kind !== 'lift',
    floor = st.floor >= 0 ? st.floor : street ? F.ASPHALT : F.CONCRETE,
    { b, c, done } = base(len + 6, floor, ch);
  const x0 = c - Math.floor(len / 2),
    x1 = x0 + len - 1,
    hw = Math.floor(len / 2) + 3;
  b.fill(c - hw, c, c + hw, c + th - 1);
  b.walls(c - hw, c, c + hw, c + th - 1, street ? WALL.FENCE : WALL.BUILDING, street ? 2.6 : 6);
  if (street) b.carve(x0, c, x1, c + th - 1, floor);
  const door = b.door(x0, c, x1, c + th - 1, kind, v.label, it.look ? { look: it.look } : {});
  return done(x0 + len / 2, c + th / 2, 1.6, len * T + 7, { door });
}

/**
 * A window of chapter `u.ch` round use `u`, as a flat level of its own: storey 0's grid, and what stands on it there
 * (props, decos, lamps, labels, doors, traps, mounts, notes). Stairs become plain floor and nothing upstairs is kept.
 */
function crop(u: Use, R = 14): Sample {
  const d = getLevel(u.ch).def,
    x0 = Math.max(0, u.x - R),
    z0 = Math.max(0, u.z - R),
    x1 = Math.min(d.W - 1, u.x + R),
    z1 = Math.min(d.H - 1, u.z + R),
    W = x1 - x0 + 1,
    H = z1 - z0 + 1,
    n = W * H;
  const cut = <A extends Uint8Array | Int8Array | Float32Array>(a: A): A => {
    const o = new (a.constructor as new (n: number) => A)(n);
    for (let z = 0; z < H; z++)
      for (let x = 0; x < W; x++) o[z * W + x] = a[(z + z0) * d.W + x + x0];
    return o;
  };
  const inT = (x: number, z: number) => x >= x0 && x <= x1 && z >= z0 && z <= z1,
    inM = (q: { x: number; z: number; y?: number }) =>
      (q.y ?? 0) < 1 && inT(Math.floor(q.x / T), Math.floor(q.z / T)),
    mv = <Q extends { x: number; z: number }>(q: Q): Q => ({
      ...q,
      x: q.x - x0 * T,
      z: q.z - z0 * T,
    }),
    mvT = <Q extends { x: number; z: number }>(q: Q): Q => ({ ...q, x: q.x - x0, z: q.z - z0 });
  const doors = d.doors.filter((o) => (o.lv ?? 0) === 0 && inT(o.x0, o.z0) && inT(o.x1, o.z1)),
    doorId = new Map(doors.map((o, i) => [o.id, i]));
  const doorCell = cut(d.doorCell);
  for (let i = 0; i < n; i++) doorCell[i] = doorCell[i] < 0 ? -1 : (doorId.get(doorCell[i]) ?? -1);
  const rect = <Q extends { x0: number; z0: number; x1: number; z1: number }>(q: Q): Q => ({
    ...q,
    x0: q.x0 - x0,
    z0: q.z0 - z0,
    x1: q.x1 - x0,
    z1: q.z1 - z0,
  });
  const def: ChapterDef = {
    id: d.id,
    title: '',
    subtitle: '',
    intro: '',
    theme: d.theme,
    W,
    H,
    levels: 1,
    floor: cut(d.floor),
    solid: cut(d.solid),
    opaque: cut(d.opaque),
    propCell: cut(d.propCell),
    wallH: cut(d.wallH),
    wallKind: cut(d.wallKind),
    air: new Uint8Array(n),
    ramp: new Uint8Array(n),
    ladder: new Uint8Array(n),
    rampLo: new Float32Array(n),
    rampHi: new Float32Array(n),
    ramps: [],
    doorCell,
    props: d.props
      .filter((p) => !p.lv && inT(p.x, p.z) && inT(p.x + p.w - 1, p.z + p.d - 1))
      .map(mvT),
    pickups: d.pickups
      .filter((p) => p.kind !== 'obj' && inM(p))
      .map((p, i) => ({ ...mv(p), id: i })),
    lamps: d.lamps.filter(inM).map(mv),
    arrows: d.arrows.filter((a) => a.y < 1 && inT(Math.floor(a.x), Math.floor(a.z))).map(mvT),
    labels: d.labels.filter((a) => a.y < 1 && inT(Math.floor(a.x), Math.floor(a.z))).map(mvT),
    mounts: d.mounts.filter(inM).map((m, i) => ({ ...mv(m), id: i })),
    decos: d.decos
      .filter((o) => inT(Math.floor(o.x / T), Math.floor(o.z / T)))
      .map((o) => ({
        ...mv(o),
        x1: o.x1 === undefined ? undefined : o.x1 - x0 * T,
        z1: o.z1 === undefined ? undefined : o.z1 - z0 * T,
      })),
    traps: d.traps
      .filter((q) => inM(q) && inT(q.tx, q.tz))
      .map((q, i) => ({ ...mv(q), id: i, tx: q.tx - x0, tz: q.tz - z0 })),
    vehicles: [],
    hides: [],
    bursts: d.bursts
      .filter((q) => doorId.has(q.door))
      .map((q, i) => ({
        ...q,
        id: i,
        door: doorId.get(q.door)!,
        room: rect(q.room),
        supplies: [],
      })),
    fakeDoors: d.fakeDoors.filter((q) => !q.lv && inT(q.x0, q.z0) && inT(q.x1, q.z1)).map(rect),
    doors: doors.map((o, i) => ({ ...rect(o), id: i })),
    notes: d.notes.filter(inM).map((q, i) => ({ ...mv(q), id: i })),
    steps: [
      {
        kind: 'reach',
        objective: '',
        radio: [],
        opens: [],
        closes: [],
        checkpoint: false,
        horde: false,
        brute: false,
        at: { x: 0, z: 0, y: 0 },
      },
    ],
    spawns: [{ x: 0.5 * T, z: 0.5 * T, y: 0 }],
    startCell: { x: 0, z: 0, lv: 0 },
    checkpointSpawns: {},
    density: [],
  };
  return { L: new Level(def), x: (u.x - x0 + 0.5) * T, z: (u.z - z0 + 0.5) * T, y: 1.2, dist: 13 };
}

// ---------------------------------------------------------------------- show
function drop(): void {
  if (!shown) return;
  shown.traps?.dispose();
  shown.mounts?.dispose();
  shown.world.dispose();
  shown = null;
}
/** Leave the tab: free the sample and put the light back as the model tabs expect it (gfx.ts defaults). */
export function closeProps(): void {
  drop();
  st.key = '';
  setFog(0x7a4f8e, 24, 105);
  setAtmosphere([0.4, 0.34, 0.5], [0.56, 0.58, 0.72], [0.4, 0.34, 0.3], [1, 1, 1]);
  setShade(null);
}
/** Apply what the buttons switch (door, trap state, objective marker) to the sample that is up. */
function apply(instant = false): void {
  if (!shown) return;
  const { world } = shown;
  if (shown.door !== undefined) {
    if (shown.side && st.open && !instant) world.breakDoor(shown.door, 0);
    else world.setDoors(st.open ? 1 << shown.door : 0, instant || shown.side);
  }
  if (shown.objStep !== undefined) world.setStep(st.marker ? shown.objStep : 0);
  shown.trapSt.fill(st.trap);
  shown.ringLeft.fill(st.trap === TRAP_ST.RING ? 30 : 0);
  for (let i = 0; i < shown.trapSt.length; i++)
    shown.traps?.set(i, st.trap, true, shown.ringLeft[i]);
}
/** Show item `key` (a new pick resets variant, floor and switches). */
export function showProp(key: string, reset = true): void {
  const it = byKey.get(key) ?? propItems()[0];
  if (reset || st.key !== it.key) {
    st.v = 0;
    st.floor = -1;
    st.open = false;
    st.trap = TRAP_ST.ARMED;
    st.marker = true;
    st.ctx = null;
  }
  st.key = it.key;
  st.err = '';
  drop();
  try {
    const v = it.variants[Math.min(st.v, it.variants.length - 1)],
      s = st.ctx ? crop(st.ctx) : sample(it, v, it.area?.ch ?? themeCh);
    const world = buildWorld(s.L),
      nt = s.L.def.traps.length;
    shown = {
      world,
      traps: nt ? buildTrapLooks(s.L) : undefined,
      mounts: s.L.def.mounts.length ? buildMounts(s.L) : undefined,
      door: s.door,
      side: s.side,
      objStep: s.objStep,
      trapSt: new Uint8Array(nt),
      ringLeft: new Float32Array(nt),
    };
    world.setStep(s.itemStep ?? 0);
    world.setDoors(0, true);
    apply(true);
    view.cx = s.x;
    view.cz = s.z;
    view.y = s.y;
    view.max = s.max ?? Math.max(30, s.dist * 2.5);
    view.dist = Math.min(view.dist, view.max);
    if (reset || st.ctx) {
      view.dist = s.dist;
      view.pitch = 0.3;
      view.spin = true;
    }
  } catch (e) {
    drop();
    st.err = e instanceof Error ? e.message : String(e);
    console.warn(`props: ${it.key} could not be built`, e);
  }
}
/** Per frame, after the camera is placed. */
export function tickProps(time: number, dt: number, x: number, y: number, z: number): void {
  if (!shown) return;
  shown.world.update(time, dt, x, y, z);
  shown.traps?.update(time, dt, x, y, z, shown.trapSt, shown.ringLeft);
  shown.mounts?.update(dt, () => null);
}

// -------------------------------------------------------------------- panels
const floorName = (f: number) => t(`floor: ${FLOOR_NAMES[f]}`).replace(/^floor: /, '');
const chName = (ch: number) => `${chapterNo(ch)} ${t(CHAPTERS[ch].title)}`;
/**
 * The level viewer (level.html) at a use: it takes a camera pose in metres (x, y, z, yaw and pitch in degrees; yaw 0
 * looks along -z), so stand 6 m south of the spot at head height, looking north and a little down at it.
 */
const levelUrl = (u: Use) =>
  `./level.html?ch=${u.ch}&x=${(u.x + 0.5) * T}&y=${(u.lv * STOREY + 2.4).toFixed(1)}&z=${(u.z + 0.5) * T + 6}&yaw=0&pitch=-12`;
/** A variant in words: size, colour, turn. */
function variantText(it: PropItem, v: Variant): string {
  const p = v.prop,
    d = v.deco,
    out: string[] = [];
  if (p) {
    if (p.look) out.push(`<code>${p.type}</code>`);
    out.push(`${p.w}×${p.d}`);
    if (p.rot !== undefined) out.push(`${Math.round((p.rot * 180) / Math.PI)}°`);
    if (p.color !== undefined) out.push(swatch(p.color));
  } else if (d) {
    if (d.kind === 'waysign')
      out.push(`<code>${d.look ?? 'spray'}</code> ${WAY_ARROWS[wayDir(d.to ?? 0, d.rot ?? 0)][0]}`);
    if (d.text) out.push(`“${esc(t(d.text))}”`);
    const size = [d.w, d.d, d.h].map((q) =>
      q === undefined ? '·' : String(Math.round(q * 10) / 10),
    );
    if (d.w !== undefined || d.d !== undefined || d.h !== undefined)
      out.push(`${size.join('×')} m`);
    if (d.x1 !== undefined && d.z1 !== undefined)
      out.push(`${Math.round(Math.hypot(d.x1 - d.x, d.z1 - d.z))} m`);
    if (d.rot) out.push(`${Math.round((d.rot * 180) / Math.PI)}°`);
    if (d.color !== undefined) out.push(swatch(d.color));
    if (d.color2 !== undefined) out.push(swatch(d.color2));
  } else if (it.kind === 'door') out.push(`${v.len}×${v.th}`);
  else if (it.kind === 'wall') out.push(`${v.h} m`);
  else if (v.label) out.push(`“${esc(t(v.label))}”`);
  return out.join(' ') || '—';
}

export function propInfo(key: string): string {
  const it = byKey.get(key);
  if (!it) return '';
  const total = countOf(it),
    cells = it.kind === 'wall' || it.kind === 'floor',
    v = it.variants[Math.min(st.v, it.variants.length - 1)],
    theme = getLevel(it.area?.ch ?? themeCh).def.theme;
  const row = (k: string, val: string) => `<b>${esc(t(k))}</b><span>${val}</span>`;
  const rows: string[] = [row('Drawn by', `<code>${esc(it.by)}</code>`)];
  if (it.variants.length > 1 || v.n)
    rows.push(
      row('Showing', `${variantText(it, v)} <small>(${st.v + 1}/${it.variants.length})</small>`),
    );
  if (it.floors.size)
    rows.push(
      row(
        'Stands on',
        [...it.floors.entries()]
          .sort((a, b) => b[1] - a[1])
          .map(([f, n]) => `${esc(floorName(f))} ×${n}`)
          .join(' · '),
      ),
    );
  rows.push(
    row(
      'Theme',
      `${esc(chName(it.area?.ch ?? themeCh))} · ${esc(t(theme.time === 'day' ? 'day' : 'night'))}`,
    ),
  );
  if (it.kind === 'wall' && it.id === String(WALL.BUILDING))
    rows.push(
      row(
        'Wall colours',
        theme.buildings
          .map((c) => `<i class="sw" style="background:${hex(c)}" title="${hex(c)}"></i>`)
          .join(''),
      ),
    );
  const f = it.floor !== undefined ? theme.floors?.[it.floor] : undefined;
  if (f !== undefined) rows.push(row('Floor colour', swatch(f)));

  // Where it is used: a line per chapter, each place a link to the level viewer and a button to see it in place here.
  const use: string[] = [];
  let ui = 0;
  for (const c of CHAPTERS) {
    const mine = it.uses.map((u, i) => ({ u, i })).filter((q) => q.u.ch === c.index);
    const n = mine.reduce((a, q) => a + (q.u.n ?? 1), 0);
    if (!n) continue;
    ui++;
    const MAX = 24;
    const spots = cells
      ? ''
      : mine
          .slice(0, MAX)
          .map(
            ({ u, i }) =>
              `<span class="use${u.v === st.v ? ' cur' : ''}"><a href="${levelUrl(u)}" target="level" title="${esc(u.label ? t(u.label) : t('open in the level viewer'))}">${u.x},${u.z}${u.lv ? `<sup>${u.lv}</sup>` : ''}</a>${u.lv ? '' : `<button data-u="${i}" title="${esc(t('show it in place here'))}">3D</button>`}</span>`,
          )
          .join('') +
        (mine.length > MAX
          ? ` <small>${esc(t('+{n} more', { n: mine.length - MAX }))}</small>`
          : '');
    use.push(
      `<div class="usech"><b>${esc(chName(c.index))}</b> ×${n}${cells ? ` <small>${esc(t('cells'))}</small> <a href="${levelUrl(mine[0].u)}" target="level">${mine[0].u.x},${mine[0].u.z}</a>` : ''}<div>${spots}</div></div>`,
    );
  }
  const unused = `<p class="warnp">${esc(t('Not used in any chapter: this is the default look.'))}</p>`;
  const notHere =
    total && !it.area && !it.uses.some((u) => u.ch === themeCh)
      ? `<p class="warnp">${esc(t('Not used in the chapter whose theme is showing.'))}</p>`
      : '';
  const objs = it.objs.length
    ? `<h3>${esc(t('As an objective ({n})', { n: it.objs.length }))}</h3>${it.objs
        .map(
          (u) =>
            `<div class="usech"><a href="${levelUrl(u)}" target="level">${esc(chapterNo(u.ch))} · ${u.x},${u.z}</a> ${esc(t(u.label ?? ''))}</div>`,
        )
        .join('')}`
    : '';
  const MAXV = 16;
  const vars =
    it.variants.length > 1
      ? `<h3>${esc(t('Variants ({n})', { n: it.variants.length }))}</h3><table class="vars">${it.variants
          .slice(0, MAXV)
          .map(
            (q, i) =>
              `<tr data-v="${i}" class="${i === st.v ? 'cur' : ''}"><td>${variantText(it, q)}</td><td>×${q.n}</td><td>${[
                ...q.chs,
              ]
                .sort()
                .map((ch) => chapterNo(ch))
                .join(' ')}</td></tr>`,
          )
          .join(
            '',
          )}</table>${it.variants.length > MAXV ? `<small>${esc(t('+{n} more', { n: it.variants.length - MAXV }))}</small>` : ''}`
      : '';
  const ctx = st.ctx
    ? `<p class="how"><b>${esc(t('In place:'))}</b> ${esc(chName(st.ctx.ch))} · ${st.ctx.x},${st.ctx.z} <small>${esc(t('(ground storey only, 29 × 29 tiles)'))}</small></p>`
    : '';
  const err = st.err
    ? `<p class="warnp">${esc(t('Could not be shown on its own: {x}', { x: st.err }))}</p>`
    : '';
  const about = ABOUT[it.kind] ? `<p class="lore">${esc(t(ABOUT[it.kind]!))}</p>` : '';
  return `<h2>${esc(t(it.label))}</h2><div class="sub"><span class="tag">${esc(it.id)}${(it.look ?? it.plook ?? it.nlook) ? `:${it.look ?? it.plook ?? it.nlook}` : ''}</span>${esc(t(it.group))}</div>
    ${err}${ctx}${about}<div class="stats">${rows.join('')}</div>
    <h3>${esc(t(cells ? 'Used in ({n} cells)' : 'Used in ({n})', { n: total }))}</h3>${ui ? use.join('') : unused}${notHere}${objs}${vars}`;
}
/** What a sample of each kind leaves out or adds, where that is not obvious. */
const ABOUT: Partial<Record<Kind, string>> = {
  deco: 'Decos have no collision and usually hang on a wall or span a street: on its own it floats. Use 3D on a use to see it in place.',
  floor: 'A bare patch of this floor in the chosen chapter: its walls, ceiling and light.',
  area: 'A room whose floor label names it: walls, ceiling, floor and the furniture that comes with the name.',
  wall: 'A block of solid cells of this kind. Height is per cell; the variants are the heights the chapters use.',
  lamp: 'A post outdoors, a ceiling panel indoors, a pendant over a wooden floor. Pick the floor below.',
};

/** Clicks in the info panel: a variant row, or a use's 3D button. */
export function propClick(e: MouseEvent): void {
  const it = byKey.get(st.key),
    el = e.target as HTMLElement;
  if (!it) return;
  const u = el.closest<HTMLElement>('[data-u]'),
    v = el.closest<HTMLElement>('[data-v]');
  if (u) {
    st.ctx = it.uses[Number(u.dataset.u)];
    st.v = st.ctx.v;
  } else if (v) {
    st.v = Number(v.dataset.v);
    st.ctx = null;
  } else return;
  showProp(it.key, false);
  rerender();
}

/** The buttons under the model: variant, floor, and the switches of this kind of thing. */
export function propControls(key: string): HTMLElement[] {
  const it = byKey.get(key);
  if (!it) return [];
  const out: HTMLElement[] = [];
  const btn = (text: string, on: boolean, click: () => void, rebuild = true): void => {
    const b = document.createElement('button');
    b.textContent = text;
    if (on) b.className = 'on';
    b.onclick = () => {
      click();
      if (rebuild) showProp(it.key, false);
      else apply();
      rerender();
    };
    out.push(b);
  };
  if (st.ctx) {
    btn(t('back to the sample'), false, () => (st.ctx = null));
    return out;
  }
  const n = it.variants.length;
  if (n > 1) {
    btn('‹', false, () => (st.v = (st.v + n - 1) % n));
    const s = document.createElement('span');
    s.className = 'vn';
    s.textContent = t('variant {a} / {b}', { a: st.v + 1, b: n });
    out.push(s);
    btn('›', false, () => (st.v = (st.v + 1) % n));
  }
  if (
    it.kind !== 'floor' &&
    it.kind !== 'area' &&
    it.kind !== 'wall' &&
    it.kind !== 'deco' &&
    it.kind !== 'door'
  ) {
    const fs = floorChoices(it),
      cur = floorFor(it, -1);
    if (fs.length > 1) for (const f of fs) btn(floorName(f), f === cur, () => (st.floor = f));
  }
  if (it.kind === 'door')
    btn(
      t(st.open ? 'door: open' : 'door: closed').replace(/^door: /, ''),
      st.open,
      () => (st.open = !st.open),
      false,
    );
  if (it.kind === 'trap')
    for (const [name, s] of Object.entries(TRAP_ST))
      btn(
        t(`trap: ${name.toLowerCase()}`).replace(/^trap: /, ''),
        st.trap === s,
        () => (st.trap = s),
        false,
      );
  if (shown?.objStep !== undefined)
    btn(t('objective marker'), st.marker, () => (st.marker = !st.marker), false);
  return out;
}
