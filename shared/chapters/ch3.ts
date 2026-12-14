// Chapter 3: "Night Freight" — Mallow Bay Rail Yard & Docks, 5:20 a.m.
// Brief: docs/campaign.md, "Chapter 3: Night Freight".
//
// Big open industrial ground under sodium lamps, then the Hush Works plant, then the
// waterfront and the docks south of the river. Three storeys (0 ground, 1 at 4.2 m, 2 at 8.4 m):
//   - the freight-car roofs, the water-tower deck, two container stacks, the tank-farm valve
//     catwalk, a wharf stack at the siding and the old coal stage are storey-1 perches;
//   - the yardmaster's office is a cabin on stilts (storey 1): front stairs up, back stairs down;
//   - the Hush Works labs (2F) sit over the mixing floor (storey 1), up the main or back stairs,
//     with the break room upstairs too and a fire escape down to the loading yard;
//   - the drawbridge control tower is stacked: hall (0), switchgear (1), control room (2);
//   - the Guard command post at the railhead has its office (and Bertha's cab key) upstairs.
//
//   x: 0        45          103 112                       179
//  z 0  +--------T-----------+---+------------------------+
//       |HUT  yard  T  water   E |  | TANK FARM, HX-9 siding  |   T  freight train wall (car roofs 1F)
//       |(start)    T  tower   E |D | valve catwalk (1F)      |   E  engine house
//       |  signal   g (cresc.1)  |o +--plant door------------+   g  the one gap
//    55 +--box------+---gate-----+c | MIXING FLOOR (Hank) 0F  |
//       |          lot/OFFICE 1F |k |  LABS 2F above (1F)     |
//    74 +---------terminal road--+  |  break room 1F (CP)     |
//       | CONTAINER MAZE | CRANE  |R +-------fire escape-----+
//       | (stacks A/B 1F,| YARD   |d |  south wing  | LOADING  |
//       |  reefer)       | fuel pt|  |              |  YARD    |
//   117 +-----------+----TOWER---+--+--------------+-pier gate+
//       ~~~~~~~~~~~~ PIER ~~~~~~~~~ barges, dock cranes ~~~~~~~
//   123 ~~~~~ RIVER ~~~~~ | drawbridge ~~~~~~~~~~~~~~~~~~~~~~~~~
//   140 | DOCK SIDING apron: BERTHA + Guard gun flatcar (finale,|  ~~~~
//       | Big Hold On), wharf stack (1F), boxcars, dock shed    |  harbour
//   178 +-L-------------------------G-+---------------------+-~~~~~   L lane, G Fish Dock Road gate
//       |MISSION | bonded store     |R| FISH MARKET: wet fish |Q|~~   R road, Q quay
//       |(CP)    |                  |d| auction, packing, ice |u|~~
//   195 +--------+ depot lane       |X+-----------------------+a+~~   X Guard checkpoint (closed)
//       | ROUNDHOUSE      TURNTABLE |  GUARD RAILHEAD: sidings, tents, field kitchen
//       | COAL STAGE (1F)  (pit)    =  level crossing        COMMAND POST (1F: key)
//   251 +-----------------------------------------------------------+
//
// Route: switchman's hut → across the switching yard to the only gap in the stopped
// freight train → hill-line switch at the water tower (crescendo 1, deck perch) → yard gate →
// up the stilts stairs into the yardmaster's office (checkpoint, 1F) → back stairs down →
// container terminal diesel sweep (fuel point, crane base, two stack tops by ladder, the
// reefer) → terminal gate → Dock Road north → Hush Works gate → tank farm → mixing floor
// (Hank) → main stairs up to the labs (2F) → Wren's lab, terminal four (crescendo 2: zombies
// come up both stairwells) → break room (checkpoint, 2F) → fire escape down → loading yard (the
// Pillow Pile, the signature boss) →
// pier west → control tower: up two flights to the control room → back down and over the
// drawbridge (Bertha in sight, requisitioned by the Guard, cab padlocked) → south down Fish Dock
// Road → through the fish market to the quay → Guard railhead, command post upstairs for the cab
// key (the siren: a horde) → run west past the old turntable to the Seafarers' Mission
// (checkpoint) → siding door → Bertha (Big Hold On: the Guard's Thump Cannon on the flatcar
// beside her) → cab and flatcar.
// Tile coordinates: x grows east, z grows south. A way sign's `to` 0 points south (+z).
// Way signs by who put them up (docs/wayfinding-and-story-props.md "Way signs"): Mallow Bay Rail and the harbour
// stencil steel `plate`s; the port and the mission stand `board`s; Dreamwell lights `neon`; the Guard
// sprays yellow and stands olive boards; the fish market has its own stall neon.
import { LevelBuilder, F, WALL, type Theme } from '../level';
import { MapLayout } from '../layout';
import { STOREY } from '../constants';

export const META = { id: 'ch3', title: 'Night Freight', subtitle: 'Mallow Bay Rail Yard & Docks' };

const S = 0,
  E = Math.PI / 2,
  WEST = -Math.PI / 2,
  N = Math.PI;
const SODIUM = '#ffb347',
  CREAM = '#fff1c9',
  RED = '#ff5a5a',
  GOLD = '#ffd43b',
  LAV = '#c9a8ff';
const TEAL = '#5fd6c8',
  STEEL = '#a9aec4',
  RUSTL = '#ff8a5c',
  WHITE_L = '#f4f4ff';
const CHERRY = 0xc8324b,
  YELLOW = 0xf2c14e,
  LAVTANK = 0xa88fe0,
  WHITE = 0xeef2f6;
/** National Guard olive drab, canvas khaki, coal black. */
const OLIVE = 0x5a6b3a,
  KHAKI = 0x9a8f62,
  COAL = 0x3a3542;
const OLIVE_L = '#b8c77a';
/** Way-sign colours: the Guard's yellow spray and olive boards, Dreamwell's brand lavender and its teal
 *  safety neon, the Seafarers' Mission's navy boards. */
const GUARD_SPRAY = 0xffd43b,
  GUARD_BOARD = 0x5f6b3f,
  DW_LAV = 0xc9a8ff,
  DW_TEAL = 0x5fd6c8,
  MISSION_NAVY = 0x3f6f8a;
/** A diagonal yaw for a way sign's arrow: north-east. */
const NE = (3 * Math.PI) / 4;
/** Rust-red and teal boxes, with a few ochre, navy and grey ones. */
const BOX = [0xb5523b, 0x2f8f8a, 0x8a3a32, 0x3f6f8a, 0xc98a3a, 0x2a6a66, 0xa84a5a, 0x5a6478];
/** The Pier 4 shed row and the walls it meets (m): over a room's roof (CEIL_H + 0.3), so side doors in it stand full height. */
const PIER_SHEDS_H = 5;

/** 5:20 a.m.: an orange sodium glow under a bruised sky, thick lavender fog, black water. */
const THEME: Theme = {
  sky: [0xff9a4d, 0x7a3f62, 0x1a1430],
  fog: 0x6f5470,
  fogNear: 14,
  fogFar: 92,
  buildings: [0xa8503c, 0x2f7f86, 0x7a3a34, 0x3f6f8a, 0xc98a3a, 0x4a5466, 0x8a4a3a, 0x2a6a66],
  floors: {
    [F.ASPHALT]: 0x3a3640,
    [F.CONCRETE]: 0x6e6670,
    [F.DIRT]: 0x5e5048,
    [F.SIDEWALK]: 0x7a6352,
    [F.WATER]: 0x0e1420,
    [F.SAFE]: 0xe8cf9c,
    [F.INTERIOR]: 0x857a8c,
    [F.TILES]: 0xd8d4e6,
  },
};

const INTRO =
  '5:20 a.m. No helicopter, but Dot knows trains. Old Bertha, a diesel locomotive older than Taro, sits dry on the dock siding, and the hill line runs straight out of town. Between you and her: a rail yard, a lot of fog, and the factory where the fog comes from. Someone else is on the radio now. Humming.';

export function build() {
  const b = new LevelBuilder(180, 252, 3);
  const lay = new MapLayout(b);
  let bi = 0;
  /** A shipping container / reefer; colour cycles through the rust-and-teal palette. */
  const box = (x: number, z: number, w: number, d: number, color?: number) =>
    b.prop('container', x, z, w, d, { color: color ?? BOX[bi++ % BOX.length] });
  /** A boxcar: the same box on a wagon, standing on a track. */
  const boxcar = (x: number, z: number, w: number, d: number, color?: number) =>
    b.prop('container', x, z, w, d, { color: color ?? BOX[bi++ % BOX.length], look: 'boxcar' });
  /** A railway track between two points (tile coords): rails and sleepers, drawn as geometry (no collision). */
  const rail = (x0: number, z0: number, x1: number, z1: number) => b.rail(x0, z0, x1, z1);
  /** A coal wagon or tub: a ribbed hopper heaped with coal (blocks as a container does). */
  const coal = (x: number, z: number, w: number, d: number) =>
    b.prop('hopper', x, z, w, d, { color: COAL });
  /** Sleepwalkers' trail: slipper clusters at tile points, each lying the way they walked. */
  const trail = (pts: [number, number, number][]) => {
    for (const [x, z, r] of pts) b.trail(x, z, r);
  };
  /** Lavender fog leaking from the tanks, drifting toward the river. */
  const fog = (x: number, z: number, rot = 0) => b.label('≈≈≈', x, z, 26, LAV, rot);
  /** Signal gantry: masts across the tracks with a sodium lamp on each, a lattice girder over their tops. */
  const gantry = (z: number, xs: number[], name: string) => {
    for (const x of xs) {
      b.prop('beacon', x, z);
      b.lamp(x + 0.5, z + 1.2);
    }
    b.deco('truss', xs[0] + 0.5, z + 0.5, {
      x1: xs[xs.length - 1] + 0.5,
      z1: z + 0.5,
      y: 3.2,
      h: 0.9,
    });
    b.label(name, (xs[0] + xs[xs.length - 1]) / 2 + 0.5, z + 0.5, 12, RUSTL, 0);
  };
  /** A name or number plate bolted to something (Deco 'sign'): `y`, `h` in metres, `w` in tiles. */
  const namePlate = (
    x: number,
    z: number,
    rot: number,
    text: string,
    o: { y?: number; w?: number; h?: number; color?: number; color2?: number } = {},
  ) =>
    b.deco('sign', x, z, {
      rot,
      text,
      y: o.y ?? 0.9,
      w: o.w ?? 1.2,
      h: o.h ?? 0.5,
      color: o.color ?? 0xfff1c9,
      color2: o.color2 ?? 0x2b2540,
    });
  /** A lit box sign (Deco 'lightbox'): on a wall, or on its own posts where nothing is behind it. */
  const lightbox = (
    x: number,
    z: number,
    rot: number,
    text: string,
    o: { y: number; w: number; h: number; color: number; color2: number },
  ) => b.deco('lightbox', x, z, { rot, text, ...o });

  // ------------------------------------------------------------------
  // 1. Switchman's hut (start safe room) at the service tunnel mouth
  // ------------------------------------------------------------------
  b.carve(2, 9, 6, 12, F.SAFE); // tunnel mouth (from the Galleria)
  lay.zone('switchmans_hut', {
    x: 7,
    z: 6,
    w: 9,
    d: 10,
    floor: F.SAFE,
    area: 'industrial',
    dressing: 'transit',
  });
  b.walls(0, 7, 6, 14, WALL.ROCK);
  b.label('SERVICE TUNNEL', 4, 10.5, 12, CREAM, E);
  b.label('TO GALLERIA', 3, 11.6, 9, STEEL, E);
  b.prop('counter', 7, 6, 4, 1, { color: 0x8a6a40 }); // switchman's bench
  const hutRadio = b.obj('radio', 11, 6, 'Check in with Dot on the wall radio');
  b.prop('shelf', 15, 6, 1, 2, { color: 0x6f7f9a });
  b.prop('desk', 13, 14, 2, 1);
  b.prop('bench', 7, 13, 1, 2);
  b.prop('barrel', 15, 14, 1, 1, { color: 0xd98a3a }); // the lantern and oil drum
  b.pick('smg', 8, 15);
  b.pick('shotgun', 9, 15);
  b.pick('rifle', 10, 15);
  b.pick('rifle', 11, 15);
  b.pick('shotgun', 12, 15);
  b.pick('ammo', 14, 8);
  b.pick('ammo', 14, 9);
  b.pick('ammo', 14, 10);
  for (const x of [7, 8, 9, 10]) b.pick('medkit', x, 8);
  b.pick('armor', 11, 8);
  b.pick('firebomb', 15, 8);
  b.pick('bat', 13, 15);
  b.pick('machete', 14, 15);
  b.label('SAFE ROOM', 11, 10.6, 24, RED);
  b.label("SWITCHMAN'S HUT", 11, 12.6, 14, SODIUM);
  b.lamp(11, 11);
  b.carve(16, 9, 16, 11, F.DIRT);
  const hutDoor = b.door(16, 9, 16, 11, 'shutter', "SWITCHMAN'S HUT");

  // ------------------------------------------------------------------
  // 2. Switching yard: tracks fan out under signal gantries, the freight-train wall
  // ------------------------------------------------------------------
  lay.zone('switching_yard', {
    x: 17,
    z: 3,
    w: 86,
    d: 52,
    floor: F.DIRT,
    dressing: 'industrial',
  });
  b.walls(16, 0, 105, 2, WALL.FENCE, 3);
  b.walls(16, 55, 105, 56, WALL.FENCE, 3);
  b.walls(103, 0, 105, 56, WALL.FENCE, 3);
  b.paint(17, 3, 102, 4, F.CONCRETE);
  b.paint(46, 50, 102, 54, F.CONCRETE); // service roads
  // The throat: tracks fan out from the tunnel mouth.
  for (const x of [20, 26, 32, 38]) {
    rail(17.5, 10, x, 18);
    rail(x, 18, x, x === 20 ? 43 : 54);
  }
  for (const x of [52, 58, 64, 78, 86, 92, 98]) rail(x, x >= 86 ? 17 : 3, x, 54);
  rail(64, 34, 70, 31.5);
  rail(78, 34, 74, 31.5); // the hill-line switch at the water tower
  b.label('HILL LINE', 72, 33.6, 14, GOLD, 0);
  // The stopped freight train (x 44-45): one long wall with a single gap (z 47-49).
  rail(45, 3, 45, 55);
  b.prop('bus', 44, 3, 2, 6, { color: 0xe8a23a, look: 'loco' }); // the freight loco
  for (const z of [9, 14, 19, 39]) boxcar(44, z, 2, 5);
  boxcar(44, 44, 2, 3);
  boxcar(44, 50, 2, 5);
  // Three boxcars (z 24-38) coupled tight: their roofs are a storey-1 walk, two ladders on the
  // west side. Overwatch across the east yard to the water tower; zombies climb up after you.
  b.fill(44, 24, 45, 38);
  b.walls(44, 24, 45, 38, WALL.BUILDING, STOREY);
  b.ladder(43, 26, '+x');
  b.ladder(43, 36, '+x');
  b.label('LADDER', 42.4, 26.5, 10, GOLD, E);
  b.label('LADDER', 42.4, 36.5, 10, GOLD, E);
  b.level(1);
  b.carve(44, 24, 45, 38, F.CONCRETE);
  b.label('CAR ROOF', 45, 31, 11, CREAM, E);
  b.pick('ammo', 44, 30);
  b.pick('ammo', 45, 31);
  b.pick('medkit', 45, 33); // reward for the climb
  b.lamp(45, 28);
  b.lamp(45, 35);
  b.level(0);
  namePlate(44.22, 6, WEST, 'MBR 4471'); // the loco's number, on her side
  // West half: dark ballast, stray cars, the sand tower and the signal box.
  boxcar(19, 22, 2, 5);
  boxcar(25, 34, 2, 4, 0x6a6a78);
  boxcar(31, 6, 2, 5);
  boxcar(37, 40, 2, 5);
  b.prop('pallet', 37, 26, 2, 5); // flatcar
  b.prop('tank', 34, 45, 3, 3, { color: 0x8a8f9e });
  b.label('SAND', 35.5, 49, 11, CREAM, 0);
  for (const [x, z] of [
    [23, 12],
    [29, 27],
    [35, 17],
    [41, 33],
  ])
    b.prop('crate', x, z);
  b.prop('barrel', 28, 44);
  b.prop('barrel', 40, 10);
  gantry(20, [17, 29, 41], 'SIGNAL GANTRY 1');
  gantry(38, [48, 60, 75, 100], 'SIGNAL GANTRY 2');
  b.pick('ammo', 23, 30);
  b.pick('ammo', 41, 51);
  b.pick('medkit', 29, 52);
  // Signal box (side pocket): lever frame, a rifle.
  b.fill(17, 44, 24, 54);
  lay.zone('signal_box', {
    x: 18,
    z: 46,
    w: 6,
    d: 8,
    floor: F.INTERIOR,
    area: 'industrial',
    dressing: 'industrial',
  });
  b.carve(24, 49, 24, 50, F.INTERIOR);
  b.prop('counter', 18, 46, 1, 6, { color: 0x6f7f9a, look: 'leverframe' });
  b.prop('desk', 21, 52, 2, 1, { look: 'desk_kit', skin: 'office' });
  b.pick('rifle', 22, 47);
  b.pick('ammo', 23, 47);
  b.label('SIGNAL BOX', 21, 49.5, 12, SODIUM);
  b.lamp(21, 50);
  // Seen from the yard: a lamp over the signal box door, its name on the ballast, a trail of ammo to it.
  b.lamp(25.4, 48.6);
  b.label('SIGNAL BOX', 27.5, 49.5, 16, SODIUM, WEST);
  b.pick('ammo', 38, 47);
  b.pick('ammo', 31, 47);
  b.lamp(19, 13);
  b.lamp(40, 46);
  b.label('SWITCHING YARD', 30, 7, 26, SODIUM);
  b.label('MALLOW BAY RAIL', 30, 9.5, 12, STEEL);
  // Way signs (3.2): the rail's plates, out of the throat south, then the one gap in the train.
  b.waysign('plate', 19, 21, S, { wall: '+z', text: 'HILL LINE' }); // on the stray car facing the hut
  b.waysign('plate', 43, 45, S, { wall: '+x' }); // on the last boxcar before the gap
  // Car shop (side pocket south of the yard).
  b.fill(27, 55, 42, 68);
  b.carve(28, 57, 41, 67, F.INTERIOR);
  b.carve(33, 55, 36, 56, F.INTERIOR);
  boxcar(29, 59, 2, 6);
  b.prop('shelf', 41, 58, 1, 5, { color: 0x6f7f9a });
  b.prop('counter', 33, 66, 5, 1, { color: 0x6f7f9a });
  b.pick('shotgun', 39, 64);
  b.pick('medkit', 32, 58);
  b.pick('ammo', 40, 66);
  b.pick('firebomb', 40, 65); // off-route reward
  b.label('CAR SHOP', 35, 61, 16, SODIUM);
  b.lamp(35, 62);
  b.lamp(32.6, 54);
  b.lamp(37.4, 54);
  b.label('CAR SHOP', 34.5, 52.6, 16, SODIUM, N); // its door, lit from the yard
  // East half: the water tower in the open middle, cover scattered around it. Its pump-house
  // base (storey 0) carries a deck (storey 1) round the tank: two ladders, a perch over the
  // crescendo-1 arena with a reward. Zombies climb both ladders, slowly.
  b.fill(68, 23, 75, 30);
  b.walls(68, 23, 75, 30, WALL.BUILDING, STOREY);
  b.ladder(67, 26, '+x');
  b.ladder(76, 27, '-x');
  b.label('LADDER', 66.3, 26.5, 10, GOLD, E);
  b.label('LADDER', 77.7, 27.5, 10, GOLD, WEST);
  b.level(1);
  b.carve(68, 23, 75, 30, F.CONCRETE);
  b.prop('tank', 70, 25, 4, 4, { color: 0x8a5a3a });
  for (const [x, z] of [
    [68, 23],
    [75, 23],
    [68, 30],
    [75, 30],
  ])
    b.prop('beacon', x, z);
  b.pick('rifle', 69, 24);
  b.pick('ammo', 74, 24);
  b.pick('ammo', 74, 29);
  b.pick('medkit', 69, 29);
  b.pick('firebomb', 72, 30);
  b.label('TOWER DECK', 72, 24, 11, CREAM, 0);
  b.lamp(71, 23.6);
  b.lamp(73, 30.4);
  b.level(0);
  const hillSwitch = b.obj('lever', 71, 31, 'Throw the hill line switch (LOUD)');
  b.label('WATER TOWER', 72, 21.6, 16, CREAM, 0);
  boxcar(51, 14, 2, 5);
  boxcar(57, 30, 2, 5);
  boxcar(63, 8, 2, 5);
  boxcar(77, 40, 2, 5);
  boxcar(85, 24, 2, 5);
  boxcar(97, 40, 2, 5);
  boxcar(85, 44, 2, 5);
  b.prop('pallet', 63, 40, 2, 5);
  b.prop('pallet', 91, 28, 2, 6);
  b.prop('pallet', 51, 26, 2, 5);
  for (const [x, z] of [
    [66, 21],
    [76, 32],
    [67, 33],
    [60, 46],
    [81, 30],
    [88, 36],
    [55, 22],
  ])
    b.prop('crate', x, z);
  b.prop('barrel', 66, 28);
  b.prop('barrel', 78, 25);
  b.prop('barrel', 94, 48);
  b.prop('barrel', 56, 40);
  b.pick('ammo', 66, 30);
  b.pick('ammo', 67, 30);
  b.pick('ammo', 76, 29);
  b.pick('ammo', 76, 30);
  b.pick('medkit', 66, 23);
  b.pick('ammo', 60, 20);
  b.pick('rattle', 69, 32); // before the hill-switch holdout
  for (const [x, z] of [
    [65.6, 24.4],
    [78.4, 29],
    [66, 32],
    [77, 32],
  ])
    b.lamp(x, z);
  b.lamp(52, 46);
  b.lamp(88, 52);
  // Way signs (3.3, 3.4): out of the gap, north to the water tower; from the lever, east to the yard gate.
  b.waysign('plate', 57, 35, E, { wall: '-z', text: 'WATER TOWER' }); // on the boxcar's south end
  b.waysign('plate', 84, 54, E, { wall: '+z', text: 'YARD OFFICE' }); // on the south fence
  // Engine house (north-east): three bays, two dead locos, a stash.
  b.fill(82, 3, 102, 16);
  lay.zone('engine_house', {
    x: 83,
    z: 4,
    w: 19,
    d: 11,
    floor: F.INTERIOR,
    area: 'industrial',
    dressing: 'industrial',
  });
  for (const x of [85, 91, 97]) b.carve(x - 1, 15, x + 2, 16, F.INTERIOR);
  for (const x of [86, 92, 98]) rail(x, 4.5, x, 17); // bay roads out to the yard
  b.prop('bus', 85, 5, 2, 8, { color: 0x3f6f4a, look: 'loco' });
  b.prop('bus', 97, 5, 2, 8, { color: 0x8a3a32, look: 'loco' });
  b.prop('shelf', 101, 4, 1, 6, { color: 0x6f7f9a });
  b.prop('counter', 88, 4, 1, 5, { color: 0x6f7f9a });
  b.prop('crate', 94, 4);
  b.label('PIT', 92, 8, 14, STEEL, E);
  b.pick('deagle', 91, 5);
  b.pick('rifle', 92, 5);
  b.pick('shotgun', 93, 5);
  b.pick('smg', 92, 6);
  b.pick('ammo', 93, 12);
  b.pick('medkit', 100, 13);
  b.pick('medkit', 89, 13); // engine house overlooks the yard
  b.label('ENGINE HOUSE', 92, 13.5, 16, SODIUM);
  b.lamp(89, 10);
  b.lamp(95, 10);
  // Lit bay doors and the name on the yard floor, so the stash reads from the water tower; ammo leads there.
  for (const x of [85.5, 91.5, 97.5]) b.lamp(x, 17.4);
  b.label('ENGINE HOUSE', 91.5, 19.2, 22, SODIUM, 0);
  b.pick('ammo', 78, 22);
  b.pick('ammo', 84, 19);

  // ------------------------------------------------------------------
  // 3. Office lot and the yardmaster's office (checkpoint)
  // ------------------------------------------------------------------
  b.carve(86, 55, 89, 55, F.ASPHALT);
  const yardGate = b.door(86, 55, 89, 55, 'fence', 'YARD GATE');
  // The lot runs on under the cabin (stilts); a fence at z 73 keeps it off the terminal road.
  lay.zone('office_lot', {
    x: 78,
    z: 56,
    w: 25,
    d: 17,
    floor: F.ASPHALT,
    dressing: 'garage',
  });
  b.walls(77, 56, 77, 73, WALL.FENCE, 3);
  b.walls(78, 73, 102, 73, WALL.FENCE, 3);
  b.walls(103, 57, 103, 73, WALL.FENCE, 3);
  b.walls(88, 73, 91, 73, WALL.BUILDING, STOREY); // block under the back landing
  b.alarmCar(80, 58, 1, 2, { color: 0xc98a3a, rot: N });
  b.prop('van', 99, 57, 1, 3, { rot: N, look: 'van_kit', skin: 'delivery' });
  // The yardmaster's car has a Snoozle alarm (docs/traps-and-bursts.html): the switch horde's stragglers
  // follow the team into the lot. Ammo in its open boot, north side.
  b.pick('ammo', 80, 57);
  b.prop('cabin', 95, 58, 1, 1, { color: 0x2f8f8a });
  b.prop('cabin', 96, 58, 1, 1, { color: 0x2f8f8a }); // portaloos
  for (const [x, z] of [
    [82, 63],
    [86, 63],
    [93, 63],
    [98, 63],
    [82, 68],
    [98, 68],
    [82, 72],
    [86, 72],
    [93, 72],
    [98, 72],
  ])
    b.prop('pillar', x, z, 1, 1, { color: 0x6f6a5a }); // the stilts
  b.prop('barrel', 90, 67);
  b.prop('barrel', 85, 70);
  b.pick('ammo', 101, 62);
  b.pick('ammo', 89, 69); // under the cabin
  // Front stairs: a 2-wide flight rising north to south onto the porch, low rails either side.
  b.fill(88, 59, 88, 61);
  b.fill(91, 59, 91, 61);
  b.walls(88, 59, 91, 61, WALL.FENCE, 1.2);
  b.stairs(89, 59, 90, 61, '+z');
  b.label('YARDMASTER', 84, 59.5, 18, SODIUM);
  b.label('STAIRS UP', 89.5, 57.6, 11, GOLD);
  b.lamp(84, 60);
  b.lamp(95, 61);
  b.lamp(90, 66);
  b.waysign('plate', 88, 58, S, { wall: '+z' }); // on the stair rail: up to the office
  // The cabin (storey 1): sealed safe room with a front door off the porch and a back door.
  b.level(1);
  b.fill(81, 63, 99, 72);
  b.walls(81, 63, 99, 72, WALL.BUILDING, STOREY);
  b.carve(88, 62, 91, 62, F.CONCRETE); // porch
  b.carve(89, 63, 90, 63, F.CONCRETE);
  const officeEntry = b.door(89, 63, 90, 63, 'shutter', 'YARDMASTER');
  b.lamp(91.7, 62.5);
  lay.zone('yardmaster_office', {
    lv: 1,
    x: 82,
    z: 64,
    w: 17,
    d: 8,
    floor: F.SAFE,
    area: 'office',
    dressing: 'transit',
  });
  b.prop('desk', 84, 65, 2, 1, { look: 'desk_kit', skin: 'office' });
  b.prop('counter', 92, 64, 5, 1, { color: 0x8a6a40 });
  b.prop('terminal', 93, 65, 1, 1, { look: 'console_kit', skin: 'industrial' });
  b.prop('shelf', 82, 68, 1, 3, { color: 0x6f7f9a });
  b.prop('bench', 96, 68, 1, 2);
  b.note(
    86,
    65,
    'Clipboard',
    'SPECIAL RUN 2:40 a.m.: 12 tankers HUSH HX-9 to City Hall. Auth: G. Pell. Attached: "NOT SAFE. DO NOT SHIP. W. Lowell." Shipped anyway.',
    'clipboard',
  );
  for (const x of [84, 85, 86, 87]) b.pick('medkit', x, 71);
  b.pick('ammo', 97, 65);
  b.pick('ammo', 97, 66);
  b.pick('ammo', 97, 67);
  b.pick('shotgun', 92, 71);
  b.pick('rifle', 93, 71);
  b.pick('smg', 94, 71);
  b.pick('autoshotgun', 95, 71);
  b.pick('rifle', 93, 70); // the container maze is next
  b.pick('armor', 88, 71);
  b.pick('machete', 96, 71);
  b.pick('rattle', 97, 70);
  const officeLever = b.obj('lever', 98, 71, 'Unlatch the back door');
  b.label('SAFE ROOM', 89.5, 67, 22, RED);
  b.label("YARDMASTER'S OFFICE", 89.5, 69.4, 12, SODIUM);
  b.lamp(89.5, 68);
  b.carve(89, 72, 90, 72, F.CONCRETE);
  const officeExit = b.door(89, 72, 90, 72, 'shutter', 'BACK STAIRS');
  b.carve(88, 73, 91, 73, F.CONCRETE); // back landing (stairs down: section 4)
  b.label('STAIRS DOWN', 89.5, 73.5, 9, GOLD, 0);
  b.lamp(91.7, 73.5);
  b.level(0);

  // ------------------------------------------------------------------
  // 4. Container terminal: terminal road, container maze, crane yard, fuel point
  // ------------------------------------------------------------------
  b.carve(6, 74, 104, 77, F.ASPHALT);
  // Heavy reinforced concrete slabs for the container stacking pad, crane yard, and fuel point.
  b.carve(6, 78, 104, 100, F.CONCRETE);
  b.carve(6, 101, 83, 113, F.CONCRETE);
  // Concrete loading/weighbridge aprons breaking Terminal Road into port bays (Reefer 7, Crane Yard, Fuel Point).
  b.paint(33, 74, 38, 77, F.CONCRETE);
  b.paint(59, 74, 64, 77, F.CONCRETE);
  b.paint(93, 74, 104, 77, F.CONCRETE);
  b.walls(4, 72, 5, 116, WALL.FENCE, 3);
  b.walls(6, 114, 85, 116, WALL.FENCE, 3);
  b.walls(84, 101, 85, 113, WALL.FENCE, 3);
  b.label('CONTAINER TERMINAL', 60, 75.8, 22, SODIUM, 0);
  for (const x of [20, 44, 68, 96]) b.lamp(x, 76);
  // The office's back stairs: a 2-wide flight down from the back landing to the terminal road.
  b.fill(88, 74, 88, 76);
  b.fill(91, 74, 91, 76);
  b.walls(88, 74, 91, 76, WALL.FENCE, 1.2);
  b.stairs(89, 74, 90, 76, '-z');
  // Way signs (3.5): the port's board at the stair foot (the fuel point is in sight east), then a plate at each
  // of the maze's three mouths naming what is in there, and one at each stack's ladder.
  b.waysign('board', 88, 78, WEST, { face: N, text: 'CONTAINERS' });
  b.waysign('plate', 10, 77, S, { wall: '+z', text: 'STACK A' });
  b.waysign('plate', 34, 77, S, { wall: '+z', text: 'REEFER 7' });
  b.waysign('plate', 50, 77, S, { wall: '+z', text: 'STACK B' });
  b.waysign('plate', 11, 87, N, { wall: '-z' }); // beside stack A's south ladder
  b.waysign('plate', 51, 102, WEST, { wall: '-x' }); // beside stack B's east ladder
  // The maze: lanes between stacks of 20 ft / 40 ft boxes; two solid container stacks ('S')
  // whose tops are storey-1 decks reached by ladders, and an open reefer. Laid out on a grid,
  // then lanes are blocked to make dead ends.
  const MX = 6,
    MZ = 78,
    MW = 52,
    MH = 36;
  const grid = Array.from({ length: MH }, () => new Array<string>(MW).fill('.'));
  const put = (c: string, x0: number, z0: number, x1: number, z1: number) => {
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) grid[z][x] = c;
  };
  const COLS = [
    [0, 4],
    [8, 12],
    [16, 20],
    [24, 28],
    [32, 36],
    [40, 44],
    [48, 51],
  ];
  for (const [z0, z1] of [
    [3, 8],
    [12, 17],
    [21, 26],
  ])
    for (const [x0, x1] of COLS) put('v', x0, z0, x1, z1);
  for (const [x0, x1] of COLS) put('h', x0, 30, x1, 32);
  put('h', 0, 0, 51, 0);
  put('.', 5, 0, 7, 0);
  put('.', 29, 0, 31, 0);
  put('.', 45, 0, 47, 0); // north wall, three ways in
  // Stack A (north-west): ladders from the south and the east.
  put('S', 0, 3, 12, 8);
  // The open reefer (white), mouth to the north.
  put('.', 24, 12, 28, 17);
  put('w', 24, 12, 24, 16);
  put('w', 28, 12, 28, 16);
  put('W', 24, 17, 28, 17);
  // Stack B (south-east): ladders from the west and the east.
  put('S', 40, 21, 44, 32);
  // Lane blockers.
  put('h', 21, 5, 23, 5);
  put('v', 34, 9, 34, 11);
  put('h', 13, 14, 15, 14);
  put('h', 45, 13, 47, 13);
  put('v', 10, 18, 10, 20);
  put('v', 42, 18, 42, 20);
  put('h', 29, 22, 31, 22);
  put('v', 18, 27, 18, 29);
  put('h', 5, 13, 7, 13);
  put('v', 26, 18, 26, 20);
  put('h', 37, 4, 39, 4);
  put('h', 21, 24, 23, 24);
  put('v', 50, 9, 50, 11);
  put('v', 50, 27, 50, 29);
  put('X', 24, 21, 28, 26); // the 40 ft box at x 30-34, z 99-104 is built with walls (a burst room, section 18)
  const split = (n: number) => {
    const out: number[] = [];
    let left = n;
    for (let k = Math.ceil(n / 6); k > 0; k--) {
      const s = Math.ceil(left / k);
      out.push(s);
      left -= s;
    }
    return out;
  };
  for (let z = 0; z < MH; z++)
    for (let x = 0; x < MW;) {
      const c = grid[z][x];
      if (c !== 'h' && c !== 'W') {
        x++;
        continue;
      }
      let e = x;
      while (e + 1 < MW && grid[z][e + 1] === c) e++;
      let s = x;
      for (const n of split(e - x + 1)) {
        box(MX + s, MZ + z, n, 1, c === 'W' ? WHITE : undefined);
        s += n;
      }
      x = e + 1;
    }
  for (let x = 0; x < MW; x++)
    for (let z = 0; z < MH;) {
      const c = grid[z][x];
      if (c !== 'v' && c !== 'w') {
        z++;
        continue;
      }
      let e = z;
      while (e + 1 < MH && grid[e + 1][x] === c) e++;
      let s = z;
      for (const n of split(e - z + 1)) {
        box(MX + x, MZ + s, 1, n, c === 'w' ? WHITE : undefined);
        s += n;
      }
      z = e + 1;
    }
  // The stacks: solid two-high blocks (storey 0) with a walkable top (storey 1).
  for (let z = 0; z < MH; z++)
    for (let x = 0; x < MW; x++) if (grid[z][x] === 'S') b.fill(MX + x, MZ + z, MX + x, MZ + z);
  b.walls(6, 81, 18, 86, WALL.BUILDING, STOREY);
  b.walls(46, 99, 50, 110, WALL.BUILDING, STOREY);
  b.ladder(12, 87, '-z');
  b.ladder(19, 83, '-x'); // stack A
  b.ladder(45, 105, '+x');
  b.ladder(51, 101, '-x'); // stack B
  b.label('LADDER', 12.5, 88.4, 11, GOLD, 0);
  b.label('LADDER', 20.4, 83.5, 10, GOLD, WEST);
  b.label('LADDER', 44.6, 106.6, 10, GOLD, 0);
  b.label('LADDER', 52.4, 101.5, 10, GOLD, E);
  b.label('REEFER 7: OPEN', 32, 89, 12, WHITE_L, 0);
  b.pick('smg', 33, 91);
  b.pick('autoshotgun', 32, 91);
  b.pick('medkit', 6, 113);
  b.pick('ammo', 22, 97);
  b.pick('medkit', 52, 88);
  b.lamp(14.6, 88.4);
  b.lamp(32, 88);
  b.lamp(43.4, 108.6);
  b.lamp(20, 105);
  b.level(1);
  lay.elevatedDeck({
    id: 'stack_top_a',
    lv: 1,
    x0: 6,
    z0: 81,
    x1: 18,
    z1: 86,
    floor: F.CONCRETE,
    openSides: [],
    pillars: false,
    cover: false,
    lamps: false,
  });
  lay.elevatedDeck({
    id: 'stack_top_b',
    lv: 1,
    x0: 46,
    z0: 99,
    x1: 50,
    z1: 110,
    floor: F.CONCRETE,
    openSides: [],
    pillars: false,
    cover: false,
    lamps: false,
  });
  box(10, 81, 3, 1);
  box(14, 85, 2, 1);
  box(48, 103, 1, 2); // a third tier: cover on the tops
  b.label('STACK TOP A', 12, 83.5, 14, CREAM, 0);
  b.label('STACK TOP B', 48, 106, 12, CREAM, E);
  b.pick('ammo', 16, 82);
  b.pick('ammo', 48, 109);
  b.lamp(8, 84);
  b.lamp(16, 84);
  b.lamp(48, 101);
  b.lamp(48, 108);
  b.level(0);
  // Crane yard: long east-west lanes between container rows (rifle country).
  for (const [x0, z0] of [
    [60, 81],
    [76, 81],
    [64, 88],
    [80, 88],
    [60, 95],
    [76, 95],
  ]) {
    box(x0, z0, 6, 1);
    box(x0 + 6, z0, 6, 1);
    box(x0, z0 + 1, 6, 1);
    box(x0 + 6, z0 + 1, 6, 1);
  }
  for (const [x, z] of [
    [75, 84],
    [75, 92],
    [91, 84],
    [91, 92],
  ])
    b.prop('pillar', x, z, 1, 1, { color: YELLOW, look: 'crane' }); // RTG crane legs
  b.label('RTG CRANE 3', 83, 86, 14, GOLD, 0);
  b.prop('truck', 70, 91, 4, 2, { color: YELLOW }); // straddle carrier
  b.pick('ammo', 59, 86);
  b.pick('ammo', 88, 98);
  for (const [x, z] of [
    [62, 79],
    [80, 79],
    [70, 86],
    [86, 93],
    [66, 99],
    [82, 99],
  ])
    b.lamp(x, z);
  // Dock crane 2: the crane base in the south of the yard.
  for (const [x, z] of [
    [62, 103],
    [76, 103],
    [62, 110],
    [76, 110],
  ])
    b.prop('pillar', x, z, 2, 2, { color: YELLOW, look: 'crane' });
  b.prop('gen', 68, 111);
  b.prop('barrel', 65, 107);
  b.prop('crate', 80, 106);
  b.label('DOCK CRANE 2', 70, 106, 16, GOLD, 0);
  b.label('CRANE BASE', 70, 113, 11, CREAM, 0);
  b.pick('medkit', 59, 112);
  b.lamp(70, 108);
  b.lamp(81, 112);
  // Fuel point (diesel pumps by the terminal gate).
  b.prop('gen', 95, 80, 1, 1, { look: 'pump' });
  b.prop('gen', 99, 80, 1, 1, { look: 'pump' }); // pumps
  b.prop('tank', 100, 84, 3, 3, { color: 0x9aa0b4 });
  b.prop('truck', 94, 84, 2, 5, { color: 0xe8e3f0 });
  b.prop('barrel', 103, 79);
  b.prop('barrel', 103, 88);
  b.label('FUEL POINT', 97, 78.8, 16, SODIUM, 0);
  b.label('DIESEL ONLY', 101.5, 88.5, 10, RED, 0);
  b.lamp(97, 82);
  b.lamp(102, 90);
  // The diesel island's roof on four posts (pillars reach 4.2 m, the canopy's underside), clear of the pumps.
  for (const [x, z] of [
    [94, 79],
    [99, 79],
    [94, 81],
    [99, 81],
  ])
    b.prop('pillar', x, z, 1, 1, { color: 0x9aa0b4 });
  b.deco('canopy', 94, 79, { x1: 100, z1: 82, y: 4.2, color: YELLOW });
  // Diesel for Bertha.
  b.item('fuel', 'diesel', 97, 82, 'diesel can'); // fuel point
  b.item('fuel', 'diesel', 69, 108, 'diesel can'); // crane base
  b.item('fuel', 'diesel', 32, 94, 'diesel can'); // inside the reefer
  b.level(1);
  b.item('fuel', 'diesel', 48, 100, 'diesel can'); // stack top B
  b.item('fuel', 'diesel', 8, 83, 'diesel can'); // stack top A
  b.level(0);
  // Terminal gate to Dock Road (opens once Bertha has her diesel).
  b.carve(105, 92, 105, 95, F.ASPHALT);
  const termGate = b.door(105, 92, 105, 95, 'fence', 'TERMINAL GATE');
  b.waysign('board', 102, 93, E, { text: 'DOCK ROAD' }); // the port's board at the gate (3.6)

  // ------------------------------------------------------------------
  // 5. Dock Road (north to the Hush Works gate) via lay.road
  // ------------------------------------------------------------------
  lay.road({
    id: 'dock_road',
    axis: 'z',
    from: 28,
    to: 112,
    at: 108,
    preset: 'street',
    lanes: 2,
    sidewalk: [0, 0],
    lampsEvery: 0,
  });
  b.walls(104, 3, 105, 112, WALL.FENCE, 3);
  // The road ends at the back of the Pier 4 shed row (district 10), as tall as its frontage.
  b.walls(104, 113, 111, 116, WALL.BUILDING, PIER_SHEDS_H);
  b.paint(106, 28, 106, 112, F.SIDEWALK);
  b.paint(111, 36, 111, 112, F.SIDEWALK);
  // Concrete port aprons breaking Dock Road: Hush Works gate plaza, mid-road weigh-pad, and Terminal Gate approach.
  b.paint(107, 28, 111, 38, F.CONCRETE);
  b.paint(107, 68, 110, 73, F.CONCRETE);
  b.paint(107, 89, 110, 98, F.CONCRETE);
  b.prop('truck', 107, 44, 2, 6, { color: 0xe8e3f0 });
  b.prop('truck', 109, 62, 2, 6, { color: 0xa8503c, rot: N });
  b.prop('truck', 107, 78, 2, 6, { color: 0x3f6f8a });
  b.prop('van', 110, 52, 1, 3, { look: 'van_kit', skin: 'dreamwell' });
  b.prop('barrier', 108, 70, 2, 1);
  b.prop('crate', 111, 86);
  b.prop('barrel', 106, 58);
  // Truck stop (dead end at the river fence).
  b.prop('dumpster', 106, 108, 1, 2);
  b.prop('crate', 110, 110);
  b.prop('truck', 108, 100, 2, 6, { color: 0x8a3a32 });
  b.pick('ammo', 111, 112);
  b.pick('medkit', 106, 104);
  b.pick('ammo', 106, 66);
  b.label('DOCK ROAD', 108.5, 90, 22, CREAM, N);
  b.label('HUSH WORKS', 108.5, 60, 14, LAV, N);
  b.label('NO ACCESS TO PIER', 108.5, 111.5, 10, RED, N);
  // Snoozle smiling down the road from its dead north corner, over the turn to where the fog comes from.
  b.prop('billboard', 106, 28, 3, 1, { rot: S });
  for (const z of [34, 46, 58, 70, 82, 94, 106]) b.lamp(z % 24 === 10 ? 106.3 : 111.7, z);
  for (const z of [38, 50, 62, 74, 86, 98, 110]) fog(108.5, z, E); // fog trail from the tanks to the river
  // Way signs (3.6): north at the terminal gate (south is the truck stop's dead end), east at the road's end.
  b.waysign('board', 107, 93, N, { face: WEST, text: 'HUSH WORKS' });
  b.waysign('neon', 110, 28, E, { wall: '-z', color: DW_LAV, text: 'HUSH WORKS' });

  // ------------------------------------------------------------------
  // 6. Dreamwell Hush Works: gate plaza, tank farm, the HX-9 siding
  // ------------------------------------------------------------------
  b.carve(112, 29, 112, 34, F.CONCRETE);
  b.carve(113, 3, 178, 38, F.CONCRETE);
  b.walls(112, 0, 179, 2, WALL.FENCE, 4);
  b.walls(112, 3, 112, 28, WALL.FENCE, 4);
  b.walls(112, 35, 112, 40, WALL.FENCE, 4);
  b.prop('pillar', 113, 28, 1, 1, { color: 0xc9a8ff });
  b.prop('pillar', 113, 35, 1, 1, { color: 0xc9a8ff }); // gate posts
  b.label('DREAMWELL HUSH WORKS', 118, 31.5, 18, LAV, E);
  // Dreamwell's name in lights on the fence south of the gate, facing Dock Road, and its safety board.
  lightbox(112, 38.75, WEST, 'DREAMWELL HUSH WORKS', {
    y: 2.6,
    w: 3,
    h: 1.2,
    color: 0xffffff,
    color2: 0x8f61bd,
  });
  lightbox(112, 36, WEST, 'DAYS SINCE INCIDENT: 0', {
    y: 1.9,
    w: 1.5,
    h: 0.9,
    color: 0xe03131,
    color2: 0xfff1e0,
  });
  b.note(
    113,
    30,
    'Safety poster at the gate',
    'HUSH is gentle! Side effects may include deep sleep, sweet dreams, mild humming and, rarely, walking toward pleasant sounds. Sleep tight!',
    'flyer',
  );
  // Gatehouse: supplies before the plant.
  b.fill(113, 20, 117, 26);
  b.carve(114, 21, 116, 25, F.INTERIOR);
  b.carve(117, 23, 117, 24, F.INTERIOR);
  b.prop('counter', 114, 21, 3, 1, { color: 0x6f7f9a });
  b.pick('medkit', 114, 25);
  b.pick('medkit', 115, 25);
  b.pick('ammo', 116, 24);
  b.pick('magnum', 117, 24);
  b.label('GATEHOUSE', 119.5, 23.5, 11, CREAM, E);
  // HX-9 tanker siding: twelve empty tankers, one bare bay.
  rail(113, 5, 178, 5);
  for (let k = 0; k < 13; k++) {
    const x = 114 + k * 5;
    if (k === 6) {
      b.label('BAY 7: EMPTY', x + 2, 5, 11, RED, 0);
      continue;
    }
    b.prop('tank', x, 4, 4, 2, { color: 0xe8e0f4 });
    namePlate(x + 2, 5.66, S, 'HX-9', {
      y: 1.7,
      w: 0.8,
      h: 0.6,
      color: 0x6a4fb0,
      color2: 0xfff1e0,
    });
  }
  b.label('HX-9 SIDING', 125, 8.6, 14, RED, 0);
  // Lavender tanks with the Snoozle logo, leaking fog.
  // (The logos are plates on the tanks' south faces, 5 m up, not paint on the ground.)
  for (const x of [126, 138, 150, 162]) {
    b.prop('tank', x, 10, 6, 6, { color: LAVTANK });
    b.deco('sign', x + 3, 15.935, {
      y: 4.6,
      w: 2.3,
      h: 1.3,
      text: 'SNOOZLE',
      color: 0xe64980,
      color2: 0xfff1e0,
    });
  }
  for (const x of [132, 144, 156, 168]) {
    b.prop('tank', x, 22, 6, 6, { color: LAVTANK });
    b.deco('sign', x + 3, 27.935, {
      y: 4.6,
      w: 1.8,
      h: 1.3,
      text: 'HUSH',
      color: 0x6a4fb0,
      color2: 0xfff1e0,
    });
  }
  for (const x of [130, 142, 154, 166]) {
    b.prop('valve', x, 18, 1, 1, { look: 'leak' });
    fog(x + 2, 19);
  }
  b.prop('barrier', 120, 18, 1, 6);
  b.prop('barrier', 128, 32, 6, 1);
  b.prop('barrier', 150, 33, 6, 1);
  // Valve catwalk (storey 1): a walkway on stilts over the valve row between the two tank rows,
  // a ladder at each end against its concrete footings. Optional: a rifle perch over the farm.
  b.fill(124, 18, 125, 19);
  b.fill(174, 18, 175, 19);
  b.walls(124, 18, 125, 19, WALL.BUILDING, STOREY);
  b.walls(174, 18, 175, 19, WALL.BUILDING, STOREY);
  b.ladder(123, 18, '+x');
  b.ladder(176, 19, '-x');
  b.label('LADDER', 122.4, 18.5, 10, GOLD, E);
  b.label('LADDER', 176.6, 20.6, 10, GOLD, 0);
  b.level(1);
  lay.elevatedDeck({
    id: 'valve_catwalk',
    lv: 1,
    x0: 124,
    z0: 18,
    x1: 175,
    z1: 19,
    floor: F.CONCRETE,
    openSides: [],
    pillars: false,
    cover: false,
    lamps: false,
  });
  b.label('VALVE CATWALK', 136, 18.9, 12, LAV, E);
  b.pick('rifle', 150, 18);
  b.pick('ammo', 151, 19);
  b.pick('ammo', 149, 19);
  b.pick('medkit', 162, 18);
  for (const x of [130, 142, 154, 166]) b.lamp(x, 18.5);
  b.level(0);
  b.pick('ammo', 124, 36);
  b.pick('ammo', 176, 20);
  b.lamp(121.6, 20.4);
  b.label('VALVE CATWALK', 121, 22.6, 12, LAV, 0); // the ladder up, lit from the gate plaza
  for (const [x, z] of [
    [115, 28],
    [122, 36],
    [136, 19],
    [160, 19],
    [148, 36],
    [174, 30],
    [128, 7],
    [170, 8],
  ])
    b.lamp(x, z);
  fog(124, 30, Math.PI);
  fog(120, 34, Math.PI);
  // Way sign (3.7): Dreamwell's lavender neon on the gatehouse, east across the plaza to the plant door.
  b.waysign('neon', 117, 27, E, { wall: '-z', color: DW_LAV, text: 'PLANT ENTRANCE' });
  // Plant doors in the south wall (main entrance + loading door).
  b.walls(112, 39, 178, 81, WALL.BUILDING, 2 * STOREY); // the plant shell: two storeys
  b.carve(140, 39, 145, 41, F.INTERIOR);
  b.carve(165, 39, 168, 41, F.INTERIOR);
  b.label('PLANT ENTRANCE', 142.5, 37, 14, CREAM, 0);
  b.label('LOADING', 166.5, 37, 11, CREAM, 0);
  b.lamp(139, 37);
  b.lamp(146, 37);

  // ------------------------------------------------------------------
  // 7. Mixing floor (storey 0: Hank, the Brute), lockers, control booth, the two stairs up
  // ------------------------------------------------------------------
  lay.zone('mixing_floor', {
    x: 113,
    z: 42,
    w: 65,
    d: 39,
    floor: F.INTERIOR,
    area: 'plant',
    dressing: 'industrial',
  });
  for (const z of [47, 58, 69])
    for (const x of [118, 130, 142, 154, 166]) {
      if (x === 142 && z === 58) continue; // open middle around the drain
      if (x === 118 && z === 69) continue; // the locker room is there
      if (x === 166 && z === 47) continue; // the control booth is there
      b.prop('tank', x, z, 4, 4, { color: LAVTANK });
      b.prop('barrier', x - 1, z - 2, 6, 1, { color: YELLOW }); // vat railings
    }
  b.label('MIXING FLOOR', 144, 60, 26, LAV, 0);
  b.label('DRAIN', 144, 62.5, 12, STEEL, 0);
  for (const [x, z] of [
    [126, 52],
    [138, 64],
    [150, 55],
    [160, 66],
    [134, 76],
    [172, 56],
  ])
    b.label('~ ~ ~', x, z, 26, LAV, 0); // purple puddles
  b.prop('barrier', 136, 66, 1, 4, { color: YELLOW });
  b.prop('barrier', 152, 66, 1, 4, { color: YELLOW });
  b.prop('pallet', 126, 63, 2, 1);
  b.prop('crate', 162, 52);
  b.pick('ammo', 148, 52);
  b.pick('ammo', 128, 78);
  b.pick('medkit', 160, 78);
  b.pick('ammo', 176, 70);
  for (const [x, z] of [
    [124, 45],
    [148, 45],
    [136, 56],
    [160, 56],
    [148, 68],
    [124, 68],
    [172, 74],
  ])
    b.lamp(x, z);
  // The night shift changed at the lockers for the pyjama party and went up to the break room: their slippers
  // from the locker room door along the south of the floor to the main stairs (story first, then guidance).
  trail([
    [125, 75, E],
    [133, 76, E],
    [142, 75, E],
    [151, 74.5, E],
    [158, 72.5, NE],
    [159.5, 67.5, N],
  ]);
  // Hank's locker room (tank crew).
  b.fill(113, 70, 122, 80);
  b.carve(114, 71, 121, 79, F.INTERIOR);
  b.carve(122, 74, 122, 75, F.INTERIOR);
  b.prop('shelf', 114, 71, 7, 1, { color: 0x6f8a9a });
  b.prop('shelf', 114, 79, 6, 1, { color: 0x6f8a9a });
  b.prop('bench', 117, 75, 3, 1);
  b.note(
    120,
    72,
    "Hank's open locker",
    'Tank 7 crew: Hank took a 20-min power nap inside Tank 7. Came out... bigger. Do not nap in the tanks. Do not nap anywhere.',
  );
  b.pick('medkit', 114, 77);
  b.pick('ammo', 115, 77);
  b.label('TANK CREW LOCKERS', 117.5, 73.5, 10, CREAM);
  b.lamp(117.5, 76);
  b.lamp(123.4, 73);
  b.label('TANK CREW LOCKERS', 125.5, 74.5, 12, CREAM, WEST); // the door, lit and named from the floor
  b.pick('ammo', 126, 77);
  // Tank 7, the vat nearest Hank's locker: its number stencilled on its south side.
  namePlate(132, 72.93, S, 'TANK 7', { y: 1.6, w: 0.8, h: 0.6, color: 0xe03131, color2: 0xfff1e0 });
  // Control booth (north-east corner).
  b.fill(168, 42, 177, 48);
  b.carve(169, 43, 176, 47, F.INTERIOR);
  b.carve(172, 48, 173, 48, F.INTERIOR);
  b.prop('counter', 169, 43, 6, 1, { color: 0x6f7f9a });
  b.prop('terminal', 170, 44);
  b.prop('terminal', 173, 44);
  b.pick('shotgun', 176, 47);
  b.pick('launcher', 175, 47);
  b.pick('ammo', 169, 47); // Hank, the Brute, is on the mixing floor
  b.pick('firebomb', 174, 47);
  b.label('MIX CONTROL', 172.5, 46, 11, CREAM);
  b.lamp(171, 49.4);
  b.label('MIX CONTROL', 172.5, 50.8, 14, CREAM, 0);
  // Two real flights up to the labs, both 2 wide and rising north (-z) out of the south half of
  // the floor, one either side of Wren's lab: the main stairs (east) and the back stairs (west).
  b.fill(160, 62, 160, 64);
  b.fill(163, 62, 163, 64);
  b.walls(160, 62, 163, 64, WALL.BUILDING, STOREY);
  b.stairs(161, 62, 162, 64, '-z');
  b.fill(136, 62, 136, 64);
  b.fill(139, 62, 139, 64);
  b.walls(136, 62, 139, 64, WALL.BUILDING, STOREY);
  b.stairs(137, 62, 138, 64, '-z');
  b.label('STAIRS UP: LABS 2F', 161.5, 66.6, 10, GOLD, 0);
  b.label('BACK STAIRS UP', 137.5, 66.2, 10, CREAM, 0);
  b.lamp(165, 64.5);
  b.lamp(134.5, 64.5);
  // Way signs (3.7, 3.8): Dreamwell's teal safety neon on the main stair core, seen across the floor from the
  // north, and at its foot.
  b.waysign('neon', 160, 61, S, { wall: '+z', color: DW_TEAL, text: 'LABS 2F' });
  b.waysign('neon', 160, 65, N, { wall: '-z', color: DW_TEAL });

  // ------------------------------------------------------------------
  // 8. Second-floor labs (storey 1, over the mixing floor): Wren's lab (crescendo 2)
  // ------------------------------------------------------------------
  // Both flights land in a short stair hall right outside Wren's lab. During the terminal-four
  // hold the side labs and the staff exit are shut, so this floor is small enough for the
  // director to treat it as a perch: the horde comes up the two stairwells from the mixing floor.
  b.walls(113, 42, 177, 81, WALL.BUILDING, STOREY); // ground-floor walls stop under the 2F slab
  b.level(1);
  b.fill(113, 42, 177, 81); // plant mass; rooms carved out below
  b.fill(140, 39, 145, 41);
  b.fill(165, 39, 168, 41); // lintels over the ground-floor doors
  b.carve(137, 59, 162, 60, F.TILES); // stair hall
  b.carve(137, 61, 138, 61, F.TILES);
  b.carve(161, 61, 162, 61, F.TILES); // stair landings
  b.label('2F: LABORATORIES', 150, 59.6, 14, TEAL, 0);
  b.label('BACK STAIRS', 137.5, 61.4, 9, CREAM, 0);
  b.label('MAIN STAIRS', 161.5, 61.4, 9, GOLD, 0);
  b.pick('launcher', 146, 59);
  b.pick('ammo', 147, 59);
  b.pick('ammo', 148, 59);
  b.pick('medkit', 152, 59); // before the lab holdout
  b.lamp(141, 59.1);
  b.lamp(158, 59.1);
  // Way sign (3.8): facing the main stairs' landing, left along the hall to Wren's east doorway.
  b.waysign('neon', 161, 59, WEST, { wall: '-z', color: DW_TEAL, text: 'TERMINAL 4' });
  // Lab B (behind a door that opens once the download is done).
  lay.zone('lab_b', {
    lv: 1,
    x: 127,
    z: 62,
    w: 9,
    d: 12,
    floor: F.TILES,
    area: 'lab',
    dressing: 'clinic',
  });
  const labBDoor = b.door(136, 67, 139, 68, 'shutter', 'LAB B');
  b.prop('counter', 129, 64, 1, 6, { color: 0xc9d4e0 });
  b.prop('shelf', 132, 71, 3, 1);
  b.prop('desk', 132, 65, 2, 1);
  b.pick('ammo', 134, 63);
  b.pick('ammo', 134, 62);
  b.pick('ammo', 128, 72);
  b.label('LAB B: AEROSOLS', 131, 69, 11, TEAL);
  b.lamp(131, 67);
  // Wren's lab: two doorways off the stair hall, terminal four, the exit to the break room.
  b.carve(142, 61, 143, 61, F.TILES);
  b.carve(155, 61, 156, 61, F.TILES);
  lay.zone('wrens_lab', {
    lv: 1,
    x: 140,
    z: 62,
    w: 20,
    d: 12,
    floor: F.TILES,
    area: 'lab',
    dressing: 'clinic',
  });
  for (const x of [141, 144, 147]) b.prop('terminal', x, 73);
  b.prop('counter', 146, 66, 5, 1, { color: 0xd9c7e8 });
  const terminal4 = b.obj('terminal', 151, 66, 'Download the MORNING BELL (terminal four)');
  b.prop('desk', 152, 65, 2, 1);
  b.prop('counter', 142, 69, 1, 3, { color: 0xd9c7e8 });
  b.prop('counter', 157, 64, 1, 3, { color: 0xd9c7e8 });
  b.prop('shelf', 159, 70, 1, 3);
  b.prop('desk', 153, 70, 2, 1);
  b.note(
    151,
    65,
    "Wren's lab notebook, page 1",
    "HX-9 sleepers chase noise because the dream wants quiet. They're not cruel. They're trying to hush us.",
    'book',
  );
  b.note(
    141,
    62,
    "Wren's lab notebook, page 2 (pinned up)",
    "MORNING BELL won't wake them. I don't know how yet. It lets them lie down and rest. Needs the Pinecone Hill mast. Someone must keep it ringing.",
    'flyer',
  );
  // Sound-wave charts on the north and east walls, and a child's drawing kept by the exit.
  for (const x of [147, 151.5])
    namePlate(x, 62.02, S, '∿∿∿∿∿∿∿∿', { y: 1.3, w: 2, h: 1.0, color: 0x5fd6c8, color2: 0x1f1a33 });
  namePlate(159.98, 65.5, WEST, '∿∿∿∿∿∿', {
    y: 1.5,
    w: 1.5,
    h: 0.9,
    color: 0x5fd6c8,
    color2: 0x1f1a33,
  });
  namePlate(152.5, 73.98, N, 'TO WREN, FROM MUM ♥', {
    y: 1.3,
    w: 0.6,
    h: 0.6,
    color: 0xe64980,
    color2: 0xfff6e0,
  });
  b.label('FORMULATION: DR. W. LOWELL', 149.5, 68.6, 13, LAV, 0);
  b.label('TERMINAL 4', 151.5, 64.2, 10, GOLD, 0);
  b.pick('ammo', 140, 72);
  b.pick('ammo', 140, 73);
  b.pick('ammo', 158, 62);
  b.pick('ammo', 158, 63);
  b.pick('medkit', 145, 71);
  b.pick('rattle', 141, 72); // for the terminal four holdout
  for (const [x, z] of [
    [144, 64],
    [156, 68],
    [148, 71],
  ])
    b.lamp(x, z);
  // Way sign (3.9): beside the staff exit, once it opens.
  b.waysign('neon', 148, 73, E, { wall: '+z', color: DW_TEAL, text: 'BREAK ROOM' });
  // Sound lab (behind a door that opens once the download is done).
  b.carve(164, 62, 177, 73, F.TILES);
  const soundDoor = b.door(160, 67, 163, 68, 'shutter', 'SOUND LAB');
  b.prop('shelf', 177, 64, 1, 8, { color: 0x3b3a66 });
  b.prop('radio', 168, 67);
  b.prop('counter', 166, 71, 6, 1, { color: 0xc9d4e0 });
  b.pick('ammo', 165, 63);
  b.pick('medkit', 174, 72);
  b.label('SOUND LAB', 169, 65, 12, TEAL);
  b.label('BELL PROTOTYPE', 168.5, 69, 9, GOLD);
  b.lamp(170, 69);
  // Lab exit → staff passage → break room.
  const labExit = b.door(149, 74, 151, 74, 'shutter', 'STAFF ONLY');
  b.carve(149, 75, 156, 77, F.INTERIOR);
  b.label('BREAK ROOM', 153, 76, 10, CREAM, E);
  const breakEntry = b.door(157, 75, 157, 77, 'shutter', 'BREAK ROOM');

  // ------------------------------------------------------------------
  // 9. Staff break room (storey 1, checkpoint) and the fire escape down
  // ------------------------------------------------------------------
  lay.zone('staff_break_room', {
    lv: 1,
    x: 158,
    z: 75,
    w: 20,
    d: 6,
    floor: F.SAFE,
    area: 'office',
    dressing: 'office',
  });
  b.prop('terminal', 158, 79, 1, 1, { look: 'vending_kit', skin: 'snacks' });
  b.prop('terminal', 177, 75, 1, 1, { look: 'vending_kit', skin: 'coffee' }); // vending machines
  b.prop('desk', 161, 77, 2, 1, { color: 0xd8c2a0 });
  b.prop('bench', 161, 78, 2, 1);
  b.prop('desk', 172, 77, 2, 1, { color: 0xd8c2a0 });
  b.prop('bench', 172, 78, 2, 1); // canteen tables, a bench along each
  b.prop('counter', 159, 75, 5, 1, { color: 0xd8c2a0 });
  b.prop('barrel', 176, 80, 1, 1, { color: 0x8f93a8 }); // the bin
  b.note(
    175,
    80,
    'Crumpled memo in the bin',
    'Wren, Council wants results by Sweet Dreams Night. Your "concerns" are noted. Ship HX-9. G.P. P.S. Get some sleep!',
  );
  b.deco('poster', 165.5, 75.02, { rot: S, y: 1.3, w: 0.6, h: 1.0, color: 0xff8fc8 }); // the Snoozle calendar
  for (const x of [159, 160, 161, 162]) b.pick('medkit', x, 80);
  b.pick('ammo', 164, 80);
  b.pick('ammo', 165, 80);
  b.pick('ammo', 166, 80);
  b.pick('smg', 170, 76);
  b.pick('shotgun', 171, 76);
  b.pick('rifle', 172, 76);
  b.pick('deagle', 173, 76);
  b.pick('autoshotgun', 174, 76);
  b.pick('launcher', 175, 76);
  b.pick('armor', 167, 80);
  b.pick('armor', 168, 80);
  b.pick('bat', 169, 80);
  b.pick('machete', 172, 80);
  b.pick('firebomb', 176, 77);
  b.pick('rattle', 177, 80); // last stop before Bertha
  const breakLever = b.obj('lever', 177, 78, 'Unbolt the fire escape');
  b.label('SAFE ROOM', 165, 78.4, 20, RED);
  b.label('STAFF BREAK ROOM', 165, 79.8, 11, LAV);
  b.label('FIRE ESCAPE', 170.5, 79.4, 10, GOLD, 0);
  b.lamp(165, 77.5);
  b.lamp(173, 78);
  b.waysign('neon', 169, 80, E, { wall: '+z', color: DW_TEAL, text: 'FIRE ESCAPE' }); // (3.9c)
  const fireDoor = b.door(170, 81, 171, 81, 'shutter', 'FIRE ESCAPE');
  b.carve(169, 82, 172, 82, F.CONCRETE); // fire-escape landing
  b.lamp(172.6, 82.5);
  b.level(0);
  // The flight down (storey 0) against the loading-dock block.
  b.walls(158, 82, 177, 85, WALL.BUILDING, STOREY);
  b.stairs(170, 83, 171, 85, '-z');

  // ------------------------------------------------------------------
  // 9b. Loading yard (south of the plant) to the pier gate
  // ------------------------------------------------------------------
  lay.zone('loading_yard', {
    x: 158,
    z: 86,
    w: 20,
    d: 30,
    floor: F.CONCRETE,
    dressing: 'industrial',
  });
  // West side: the loading-dock fence, then the plant's back wall, as tall as the Pier 4 shed row it meets
  // (a side-door look-alike stands in it: full height, so it matches the real ones).
  b.walls(157, 82, 157, 85, WALL.FENCE, 4);
  b.walls(157, 86, 157, 116, WALL.BUILDING, PIER_SHEDS_H);
  b.carve(165, 116, 171, 116, F.SIDEWALK);
  b.label('LOADING YARD', 167.5, 92, 18, SODIUM, 0);
  b.label('PIER GATE', 168, 114.4, 12, GOLD, 0);
  b.prop('tank', 160, 90, 2, 6, { color: 0xe8e0f4 }); // an HX-9 tanker that never left
  namePlate(161.66, 93, E, 'HX-9', { y: 1.7, w: 0.8, h: 0.6, color: 0x6a4fb0, color2: 0xfff1e0 });
  b.prop('truck', 174, 96, 2, 3, { color: YELLOW, look: 'forklift' });
  for (const [x, z] of [
    [164, 92],
    [169, 104],
    [162, 108],
    [173, 108],
  ])
    b.prop('pallet', x, z, 2, 2, { look: 'pillows' }); // pillows for Plumley's
  for (const [x, z] of [
    [166, 96],
    [167, 96],
    [176, 104],
    [159, 102],
  ])
    b.prop('barrel', x, z, 1, 1, { color: 0xb89ae8 }); // HX-9 drums
  b.prop('crate', 171, 100);
  b.prop('crate', 160, 113);
  b.pick('ammo', 176, 112);
  b.pick('medkit', 159, 112);
  // The Pillow Pile's arena (step 3.9c): the whole yard, 20 x 30 tiles of open concrete so the split can spread,
  // 2+ tiles past every trailer and forklift. The plant's fire point at the foot of the fire escape rewards
  // fire and blasts (x1.5 on the bedding): firebombs and a launcher, with ammo and a medkit, before the fight.
  b.pick('firebomb', 177, 87);
  b.pick('firebomb', 177, 88);
  b.pick('launcher', 177, 89);
  b.pick('ammo', 176, 87);
  b.pick('ammo', 158, 87);
  b.pick('medkit', 158, 88);
  lightbox(178, 88.5, WEST, 'FIRE POINT', {
    y: 2.4,
    w: 1.5,
    h: 0.7,
    color: 0xffffff,
    color2: 0xe03131,
  });
  for (const [x, z] of [
    [166, 88],
    [175, 94],
    [159, 106.6],
    [170, 112],
  ])
    b.lamp(x, z);
  for (const z of [90, 100, 110]) fog(168, z, 0);
  // Half the night shift fell asleep under one big duvet on the pallets: their slippers from the foot of the fire
  // escape to the pallets at the south end, where the Pile waits, by the pier gate.
  trail([
    [170, 90, S],
    [169, 96, S],
    [168, 102, S],
    [167.5, 106, S],
  ]);
  // Way sign (3.9c): the harbour's plate on the yard's south fence, beside the pier gate.
  b.waysign('plate', 164, 115, E, { wall: '+z', text: 'PIER GATE' });

  // ------------------------------------------------------------------
  // 10. River, harbour and the pier walkway (barges, dock cranes, sheds, jetties)
  // ------------------------------------------------------------------
  b.carve(0, 123, 179, 139, F.WATER);
  b.carve(131, 140, 179, 179, F.WATER);
  b.carve(76, 117, 178, 122, F.SIDEWALK);
  // The pier's landward side: from the control tower to the pier gate, the shed row's frontage (net shed,
  // lockers, harbour office, bosun's store), full height so no room's ceiling shows over it and its side
  // doors, real and look-alike, all stand full height; past the gate, the yard fence.
  b.walls(86, 116, 97, 116, WALL.FENCE, 3);
  b.walls(98, 116, 164, 116, WALL.BUILDING, PIER_SHEDS_H);
  b.walls(165, 116, 179, 116, WALL.FENCE, 3);
  b.label('PIER 4', 160, 120, 22, SODIUM, 0);
  b.label('NO MOORING', 130, 122.4, 10, RED, 0);
  // Dock cranes straddling the walkway (legs at the edges).
  for (const x0 of [100, 138]) {
    for (const x of [x0, x0 + 6]) {
      b.prop('pillar', x, 117, 1, 1, { color: YELLOW, look: 'crane' });
      b.prop('pillar', x, 122, 1, 1, { color: YELLOW, look: 'crane' });
    }
    b.label(`DOCK CRANE ${x0 === 100 ? 3 : 4}`, x0 + 3.5, 119.5, 12, GOLD, 0);
  }
  // Jetties and moored barges.
  b.carve(120, 123, 122, 131, F.SIDEWALK);
  b.carve(150, 123, 152, 129, F.SIDEWALK);
  b.prop('barge', 88, 125, 10, 3, { color: 0x3a3040 });
  b.prop('barge', 104, 125, 12, 3, { color: 0x3a3040, rot: -Math.PI / 2 });
  b.prop('barge', 124, 124, 10, 3, { color: 0x3a3040 });
  b.prop('barge', 154, 125, 12, 3, { color: 0x3a3040, rot: -Math.PI / 2 });
  b.prop('crate', 120, 131);
  b.prop('barrel', 152, 129);
  b.pick('ammo', 122, 130);
  b.pick('medkit', 150, 128);
  namePlate(129, 124.05, N, 'MALLOW MAID'); // her name on the bow
  b.label('JETTY', 121, 125, 10, CREAM, S);
  // Birds on the jetty ends (Pip: "Gulls are fine, right?").
  b.deco('critters', 121.5, 130.5, { text: 'pigeon' });
  b.deco('critters', 151.5, 128.5, { text: 'pigeon' });
  // Net shed and harbour office (side pockets).
  b.fill(118, 110, 128, 116);
  b.carve(119, 111, 127, 115, F.INTERIOR);
  b.carve(122, 116, 124, 116, F.INTERIOR);
  b.prop('shelf', 119, 111, 6, 1, { color: 0x6f7f9a });
  b.prop('pallet', 126, 112, 1, 2);
  b.pick('ammo', 120, 114);
  b.pick('rifle', 127, 115);
  b.pick('deagle', 126, 115); // long river sightlines
  b.label('NET SHED', 123, 113, 12, CREAM);
  b.fill(133, 109, 144, 116);
  b.carve(134, 110, 143, 115, F.INTERIOR);
  b.carve(138, 116, 139, 116, F.INTERIOR);
  b.prop('desk', 135, 111, 2, 1);
  b.prop('shelf', 143, 110, 1, 4, { color: 0x6f7f9a });
  b.prop('radio', 140, 110);
  b.pick('medkit', 134, 115);
  b.pick('ammo', 142, 115);
  b.pick('armor', 135, 115); // off-route reward
  b.label('HARBOUR OFFICE', 138.5, 113, 11, CREAM);
  for (const x of [80, 96, 112, 126, 146, 160, 174]) b.lamp(x, x % 2 ? 117.4 : 122.6);
  // Way sign (3.10): the harbour's board on the walkway facing the pier gate: west, not east.
  b.waysign('board', 168, 118, WEST, { face: N, text: 'DRAWBRIDGE' }); // a step out of the gate

  // ------------------------------------------------------------------
  // 11. Drawbridge control tower: three stacked floors (hall, switchgear, control room)
  // ------------------------------------------------------------------
  b.walls(86, 108, 97, 116, WALL.BUILDING, 3 * STOREY); // the tower shell
  // Storey 0: entrance hall, flight A up the east side.
  b.carve(87, 109, 96, 115, F.INTERIOR);
  b.carve(90, 116, 93, 116, F.INTERIOR);
  b.fill(94, 109, 94, 112);
  b.fill(95, 109, 96, 109);
  b.walls(94, 109, 96, 112, WALL.BUILDING, STOREY);
  b.stairs(95, 110, 96, 112, '-z');
  b.prop('counter', 88, 109, 5, 1, { color: 0x6f7f9a });
  b.prop('shelf', 87, 113, 1, 2, { color: 0x6f7f9a });
  // A Snoozle nightlight in the tower's front door, on the west jamb: its cone lies across the
  // doorway, in and out again, seen from down the pier.
  b.nightlight(90, 116, '+x');
  b.pick('medkit', 92, 114);
  b.pick('ammo', 88, 115);
  b.label('CONTROL TOWER', 91, 112.4, 14, GOLD);
  b.label('STAIRS UP', 95.5, 113.6, 10, GOLD, N);
  b.lamp(91, 112);
  b.lamp(93.5, 115.4);
  // Way sign (3.11): facing the door, right to flight A up the east side.
  b.waysign('plate', 94, 113, E, { wall: '-z', text: 'CONTROL ROOM' });
  // Storey 1: switchgear floor, flight B up the west side.
  b.level(1);
  b.carve(87, 109, 96, 115, F.INTERIOR);
  b.fill(87, 109, 89, 110);
  b.fill(89, 111, 89, 113);
  b.fill(90, 116, 93, 116);
  b.stairs(87, 111, 88, 113, '-z');
  b.prop('gen', 93, 115, 1, 1, { color: 0x6f7f9a });
  b.prop('gen', 95, 115, 1, 1, { color: 0x6f7f9a }); // switchgear cabinets
  b.prop('shelf', 91, 109, 2, 1, { color: 0x6f7f9a });
  b.pick('ammo', 96, 114);
  b.label('SWITCHGEAR', 92.5, 112.5, 12, CREAM);
  b.label('STAIRS UP', 87.5, 114.6, 10, GOLD, N);
  b.label('STAIRS DOWN', 95.5, 109.5, 9, CREAM, 0);
  b.lamp(92, 112);
  b.lamp(90.5, 115.4);
  // Way sign: off flight A at the north-east, across the floor to flight B in the west.
  b.waysign('plate', 92, 115, WEST, { wall: '+z' });
  // Storey 2: the control room, its front open onto a balcony over the pier (the lit window).
  b.level(2);
  b.carve(87, 109, 96, 115, F.TILES);
  b.carve(87, 116, 96, 116, F.CONCRETE);
  b.prop('counter', 92, 109, 5, 1, { color: 0x6f7f9a });
  b.prop('terminal', 94, 110);
  const bridgeButton = b.obj(
    'lever',
    91,
    114,
    'Lower the drawbridge (BIG RED BUTTON)',
    'redbutton',
  );
  // Its face turned north, to the team coming off flight B at the north-west (b.obj takes no turn).
  b.props[b.props.length - 1].rot = N;
  b.label('BIG RED BUTTON', 91.5, 113.4, 11, RED); // on the floor in front of it
  b.label('BALCONY: RIVER VIEW', 91.5, 116.4, 9, TEAL);
  b.label('STAIRS DOWN', 89.6, 110.5, 9, CREAM, E);
  b.pick('ammo', 96, 113);
  b.lamp(90, 112);
  b.lamp(94, 113);
  b.lamp(88, 116);
  b.lamp(95, 116);
  b.level(0);
  for (const x of [86.5, 98.5]) b.lamp(x, 117.2); // the tower's lit front, seen down the pier
  b.label('DRAWBRIDGE CONTROL', 91.5, 117.8, 16, GOLD, 0);
  // The tower named from down the pier: a sign on posts at its south-east corner facing the walkway, one over
  // the door.
  lightbox(98.6, 119.2, E, 'DRAWBRIDGE', {
    y: 3.4,
    w: 1.5,
    h: 1.0,
    color: 0x1f1a33,
    color2: 0xffd43b,
  });
  lightbox(95, 117, S, 'DRAWBRIDGE CONTROL', {
    y: 4.6,
    w: 2,
    h: 0.9,
    color: 0x1f1a33,
    color2: 0xffd43b,
  });
  // Way signs (3.10, 3.12): the harbour's plate by the tower door; back out, west to the bridge ramp.
  b.waysign('plate', 94, 117, WEST, { wall: '-z', text: 'CONTROL TOWER' });
  b.waysign('plate', 84, 117, WEST, { wall: '-z', text: 'HILL LINE' });

  // ------------------------------------------------------------------
  // 12. The drawbridge (hill line) over the river
  // ------------------------------------------------------------------
  // A steel deck one storey up (railings both sides, the river under it), a ramp down onto the pier
  // and one down onto the dock apron. Mid-span the leaf stands raised across the deck (a 'bridge'
  // door): the big red button folds it down flat.
  b.stairs(78, 119, 81, 122, '+z'); // north ramp, up from the pier
  b.stairs(78, 137, 81, 139, '-z'); // south ramp, up from the dock apron
  b.prop('barrier', 76, 121, 1, 2);
  b.label('DRAWBRIDGE', 80, 118.2, 14, CREAM, N);
  rail(80, 141, 80, 150);
  b.level(1);
  lay.elevatedDeck({
    id: 'drawbridge_deck',
    lv: 1,
    x0: 78,
    z0: 123,
    x1: 81,
    z1: 136,
    floor: F.CONCRETE,
    openSides: ['north', 'south'],
    pillars: false,
    cover: false,
    lamps: false,
  });
  rail(80, 123, 80, 136);
  const bridgeBarrier = b.door(78, 129, 81, 130, 'bridge', 'DRAWBRIDGE RAISED');
  b.label('HILL LINE', 79.9, 133, 14, GOLD, E);
  b.label('MIND THE GAP', 80, 127.4, 11, RED, N);
  b.lamp(78.2, 124);
  b.lamp(81.8, 124);
  b.lamp(78.2, 135);
  b.lamp(81.8, 135);
  b.level(0);

  // ------------------------------------------------------------------
  // 13. Dock siding: Bertha, the Guard flatcar and the apron (finale: the Big Hold On)
  // ------------------------------------------------------------------
  // The Big Hold On is a restart finale: Bertha stalls twice and someone has to hold her crank. The
  // apron is three parts. West: Bertha, the flatcar with the Thump Cannon facing east, the supply
  // stand and the wharf stack perch. Middle: the kill zone (x 40-55), open, the cannon's to sweep.
  // East: container walls cut the apron into two 6-wide lanes that run at the cannon, so it looks
  // straight down both (its splash wants range):
  //
  //   x: 40      56            77    83
  //  140 ~~~~~~~~~~~~~~~~~~~~~~/br/~~~~~~~~   ~ river   br bridge stairs (A comes down here)
  //      ......NNNNNNNNNNNNNNNN......wharf..   N north container wall (stepped, end-on boxes)
  //      ......AAAAAAAAAANNNNNN.. c ........   A lane A: bridge foot -> WSW -> the kill zone
  //   G> ......AAAAAAAAAAAAAAAA.. o  shed yd    W the wedge: stacked containers between the lanes
  //   (155)....WWWWWWWAAAAAAAAAA. n ........   c connector: the first-visit walk, bridge -> road
  //      ......WWWWWWWWWWWWWWWW.. n  +----+
  //      ......BBBBBBBBWWWWWWWW.. e  |SHED|    B lane B: road gate -> WNW -> the kill zone
  //      ......SSSSSSBBBBBBBBBB.. c  |  3 |    S south container wall (stepped, end-on boxes)
  //  177 ......SSSSSSSSSSSSSSBB.. t  +----+
  //  178 ####################### gate ######   road gate: Fish Dock Road (lane B's spawn zone)
  //
  // Lane C is the south-west gate behind Bertha (the mission lane, x 10-13), fed from the bonded
  // yard behind the fence: the Brute and the special pushes come that way, at the crank's back.
  lay.zone('dock_siding', {
    x: 6,
    z: 140,
    w: 125,
    d: 38,
    floor: F.CONCRETE,
    dressing: 'industrial',
  });
  b.walls(0, 140, 5, 179, WALL.FENCE, 3);
  b.walls(6, 178, 130, 179, WALL.FENCE, 3);
  rail(6, 150.5, 55, 150.5);
  rail(6, 166, 55, 166);
  rail(84, 158, 130, 158);
  b.label('DOCK SIDING', 47.5, 141.6, 22, SODIUM, 0);
  // Two ways out of the apron's south fence: Fish Dock Road (section 14) and the lane from the
  // Seafarers' Mission's siding door (section 17), which is how the team comes back to Bertha.
  b.carve(77, 178, 82, 179, F.ASPHALT);
  b.carve(10, 178, 13, 180, F.CONCRETE);
  // Bonded yard behind the south fence (lane C's spawn zone): an alley along the mission's north wall
  // and a dead-end yard of bonded boxes. Out of sight of the apron, 60 m from the cannon.
  b.carve(14, 179, 25, 180, F.CONCRETE);
  b.carve(26, 179, 40, 187, F.CONCRETE);
  b.walls(26, 188, 41, 188, WALL.FENCE, 3);
  b.walls(41, 179, 41, 187, WALL.FENCE, 3);
  box(28, 182, 1, 5);
  box(30, 182, 1, 5);
  box(35, 181, 4, 1);
  coal(35, 185, 4, 1);
  b.prop('crate', 33, 186);
  b.prop('pallet', 38, 183, 1, 2);
  b.pick('ammo', 39, 187);
  b.pick('firebomb', 32, 187); // dark pocket, flashlight on
  b.label('BONDED YARD', 33, 183.5, 12, STEEL, WEST);
  b.lamp(26.5, 181);
  // Wharf stacks (north-west and far east) and the yard stack in the south-west of the kill zone.
  for (const [x0, z0] of [
    [8, 142],
    [92, 142],
    [110, 142],
    [112, 154],
    [40, 172],
  ]) {
    box(x0, z0, 6, 1);
    box(x0 + 6, z0, 6, 1);
    box(x0, z0 + 1, 6, 1);
  }
  // Wharf stack (storey 1 on top): a perch over Bertha. Both ladders are at its west end, facing the
  // back gate (lane C): from the lanes the horde has to come round, and the Brute still climbs.
  b.fill(28, 142, 39, 143);
  b.walls(28, 142, 39, 143, WALL.BUILDING, STOREY);
  b.ladder(27, 143, '+x');
  b.ladder(29, 144, '-z');
  b.label('LADDER', 26.4, 143.5, 10, GOLD, E);
  b.label('LADDER', 29.5, 145.2, 10, GOLD, 0);
  b.level(1);
  lay.elevatedDeck({
    id: 'wharf_stack',
    lv: 1,
    x0: 28,
    z0: 142,
    x1: 39,
    z1: 143,
    floor: F.CONCRETE,
    openSides: [],
    pillars: false,
    cover: false,
    lamps: false,
  });
  b.label('WHARF STACK', 33.5, 143, 11, CREAM, 0);
  b.pick('ammo', 32, 142);
  b.pick('ammo', 35, 143);
  b.pick('firebomb', 30, 143);
  b.lamp(30, 142.5);
  b.lamp(37, 142.5);
  b.level(0);
  box(8, 156, 6, 1);
  box(8, 157, 6, 1);
  // Cars on the back siding (west half only: the east is the lanes now).
  boxcar(12, 165, 5, 2);
  boxcar(17, 165, 5, 2);
  boxcar(36, 165, 5, 2);
  boxcar(41, 165, 5, 2);
  box(100, 150, 5, 2);
  box(106, 150, 5, 2);
  for (const x of [86, 98, 116, 124]) b.prop('barrel', x, 140, 1, 1, { color: 0x2b2a36 }); // bollards
  b.prop('barrier', 6, 150, 1, 2);
  b.label('END OF LINE', 8, 153.4, 10, RED, 0);
  b.prop('crate', 120, 147);
  b.prop('crate', 30, 168);
  b.prop('barrel', 20, 172);

  // The two lanes. Each runs along a line out of the cannon, stepped one row at a time (lane A
  // drifts a row south every ~3.5 tiles going west, lane B a row north every ~2), so the gunner
  // sees down the whole of both. Per step: [x0, x1, top row]; a lane is its top row and 5 below.
  const laneA: [number, number, number][] = [
    [56, 58, 146],
    [59, 62, 145],
    [63, 65, 144],
    [66, 69, 143],
    [70, 72, 142],
    [73, 76, 141],
  ];
  const laneB: [number, number, number][] = [
    [56, 58, 163],
    [59, 60, 164],
    [61, 62, 165],
    [63, 64, 166],
    [65, 66, 167],
    [67, 69, 168],
    [70, 71, 169],
    [72, 73, 170],
    [74, 75, 171],
    [76, 76, 172],
  ];
  const topOf = (steps: [number, number, number][], x: number) =>
    steps.find(([a, c]) => x >= a && x <= c)![2];
  /** One column of end-on boxes (a 40 ft box is 1 x 6 tiles) from row z0 to z1. */
  const endOn = (x: number, z0: number, z1: number) => {
    for (let z = z0; z <= z1; z += 6) box(x, z, 1, Math.min(6, z1 - z + 1));
  };
  for (let x = 56; x <= 76; x++) {
    const a = topOf(laneA, x),
      bt = topOf(laneB, x);
    if (a > 140) endOn(x, 140, a - 1); // north container wall
    if (bt + 6 <= 177) endOn(x, bt + 6, 177); // south container wall
    // The wedge between the lanes: boxes stacked two high, its point at the kill zone.
    b.fill(x, a + 6, x, bt - 1);
    b.walls(x, a + 6, x, bt - 1, WALL.BUILDING, 5.2);
  }
  b.label('BONDED STACKS', 56.6, 157, 12, CREAM, E);
  // Lane signs and lamps: lit at the mouths and the far ends, dark between (flashlights, and the
  // cannon's flash).
  b.label('BRIDGE', 58.5, 149, 16, TEAL, E);
  b.label('ROAD GATE', 58.5, 166, 14, GOLD, E);
  // The same names lit on the wedge's west point for the gunner, beside each lane and not in it.
  lightbox(56, 153, WEST, 'BRIDGE', { y: 3.6, w: 2, h: 1.0, color: 0x1f1a33, color2: 0x5fd6c8 });
  lightbox(56, 161.5, WEST, 'ROAD GATE', {
    y: 3.6,
    w: 2,
    h: 1.0,
    color: 0x1f1a33,
    color2: 0xffd43b,
  });
  b.lamp(56.2, 146.2);
  b.lamp(56.2, 168.8);
  b.lamp(76.8, 141.2);
  b.lamp(75.8, 177.2);
  b.lamp(80, 160);

  // Dock shed (pocket with supplies off the connector; doors on three sides).
  b.fill(84, 162, 112, 177);
  b.carve(85, 163, 111, 176, F.INTERIOR);
  b.carve(88, 162, 90, 162, F.INTERIOR);
  b.carve(104, 162, 106, 162, F.INTERIOR);
  b.carve(84, 169, 84, 170, F.INTERIOR);
  b.prop('shelf', 86, 164, 1, 10, { color: 0x6f7f9a });
  b.prop('shelf', 110, 164, 1, 10, { color: 0x6f7f9a });
  for (const x of [92, 98]) b.prop('pallet', x, 168, 3, 2);
  b.prop('truck', 94, 172, 6, 2, { color: 0xe8e3f0 });
  b.pick('rifle', 100, 164);
  b.pick('deagle', 101, 164);
  b.pick('autoshotgun', 99, 164);
  b.pick('launcher', 100, 165);
  b.pick('ammo', 90, 175);
  b.pick('ammo', 90, 174);
  b.pick('medkit', 106, 175);
  b.label('DOCK SHED 3', 98, 166.5, 16, SODIUM);
  b.lamp(92, 165);
  b.lamp(104, 170);
  // The shed's best-in-chapter guns sat dark, off the line from the bridge to the road: light both
  // north doors, put its name lit on its north wall facing the bridge, and lay a supply trail.
  b.lamp(87.6, 161.4);
  b.lamp(103.6, 161.4);
  lightbox(97, 162, N, 'DOCK SHED 3', { y: 3.0, w: 4, h: 1.2, color: 0x1f1a33, color2: 0xffb347 });
  b.pick('ammo', 83, 146);
  b.pick('medkit', 86, 153);
  b.pick('ammo', 88, 159);

  // Bertha: a stubby cream-and-cherry diesel with a flatcar coupled behind.
  b.prop('bus', 16, 150, 5, 2, { color: CHERRY, look: 'loco' }); // her hood (the cab block is dressed by its BERTHA label)
  b.fill(21, 149, 38, 152);
  b.walls(21, 149, 26, 152, WALL.BUILDING, 3.4);
  b.walls(27, 149, 38, 152, WALL.BUILDING, 1.2);
  b.carve(22, 150, 25, 151, F.SAFE);
  b.carve(26, 150, 26, 151, F.SAFE);
  b.carve(27, 150, 37, 151, F.SAFE);
  // The flatcar's deck: plank caps on its low sides, a steel sill, stake posts, planks underfoot (scenery only).
  b.deco('flatdeck', 27, 149, { x1: 39, z1: 153, w: 1, h: 1.2 });
  const cabDoor = b.door(23, 152, 24, 152, 'shutter', 'BERTHA');
  const ignition = b.obj('valve', 26, 153, 'Pour the diesel and crank Bertha', 'filler');
  b.label('BERTHA', 18.5, 147.6, 26, '#fff3e0', 0);
  b.label('No. 9 DIESEL, 1958', 30, 147.8, 11, CREAM, 0);
  b.label('REQUISITIONED: MALLOW BAY GUARD', 22, 153.7, 9, OLIVE_L, 0);
  // Her starting crank, on the nose: the gate areas of the hold. Whoever cranks faces the back gate
  // (lane C) with the cannon behind them.
  b.prop('valve', 15, 152, 1, 1, { look: 'filler' });
  b.paint(13, 153, 16, 154, F.ASPHALT);
  b.label('CRANK', 14.5, 155.4, 16, GOLD, 0);
  b.lamp(13.2, 152.6);
  // The Guard's gun flatcar on the spur beside her: the convoy's escort Thump Cannon, bolted down
  // facing east at the two lanes, in a sandbag nest (Bertha to the north, bags to the south).
  rail(14, 155, 46, 155);
  b.paint(27, 154, 37, 156, F.ASPHALT);
  b.prop('barrier', 27, 156, 5, 1, { look: 'sandbags' });
  b.prop('barrier', 32, 157, 5, 1, { look: 'sandbags' });
  b.mount('cannon', 34, 155, '+x');
  b.label('GUARD FLATCAR', 31, 158.4, 11, OLIVE_L, 0);
  b.label('THUMP CANNON', 37.4, 153.6, 10, GOLD, E);
  // The Guard's supply stand for the prepare phase (kept: never thinned): a medkit each for four,
  // ammo, and throwables for the crank runs.
  const keep = (id: number) => {
    b.pickups[id].keep = true;
  };
  for (const x of [18, 19, 20, 21]) keep(b.pick('medkit', x, 154));
  for (const x of [29, 30, 31]) keep(b.pick('ammo', x, 154));
  b.pick('rattle', 33, 154);
  b.pick('rattle', 22, 155);
  b.pick('firebomb', 23, 155);
  b.pick('firebomb', 24, 155);
  b.label('GUARD SUPPLY', 21, 155.9, 10, OLIVE_L, 0);
  b.pick('ammo', 42, 147);
  b.pick('ammo', 43, 147);
  b.pick('medkit', 44, 154);
  b.pick('ammo', 9, 169);
  for (const [x, z] of [
    [19, 154],
    [30, 155.5],
    [40, 148],
    [14, 146],
    [88, 155],
    [104, 148],
    [122, 160],
    [22, 168],
    [46, 162],
    [12, 174],
  ])
    b.lamp(x, z);
  // First visit: Bertha in sight, but the Guard's board at the bridge foot sends the team south down the
  // connector to Fish Dock Road. Second visit: the Guard's spray on the back siding points north to her, and the
  // mission's sleepers left their slippers up the lane toward the noise of her fuelling at 2:45.
  b.waysign('board', 82, 142, S, { face: N, color: GUARD_BOARD, text: 'FISH DOCK RD' }); // beside the track
  b.label('FISH DOCK ROAD', 80, 171.5, 16, SODIUM);
  b.lamp(76.6, 177.4);
  b.lamp(83.4, 177.4);
  b.waysign('spray', 12, 167, N, { wall: '-z', color: GUARD_SPRAY, text: 'BERTHA' });
  trail([
    [11.5, 179.5, N],
    [11.5, 176, N],
    [11, 170, N],
    [11, 162, N],
  ]);
  b.density(6, 140, 55, 177, 0); // the finale arena: no sleepers by Bertha

  // ------------------------------------------------------------------
  // 14. Fish Dock Road: south from the apron to the Guard's closed checkpoint
  // ------------------------------------------------------------------
  // The only way south from the apron. The Guard closed the road with sandbags and trucks at
  // z 207 (see-through, not passable), so the team has to go through the fish market.
  b.walls(0, 180, 5, 251, WALL.FENCE, 3);
  b.walls(6, 249, 179, 251, WALL.FENCE, 3);
  b.walls(178, 214, 179, 248, WALL.FENCE, 3);
  lay.road({
    id: 'fish_dock_road',
    axis: 'z',
    from: 180,
    to: 248,
    at: 79,
    preset: 'street',
    lanes: 2,
    sidewalk: [2, 2],
    lampsEvery: 0,
  });
  b.carve(75, 180, 84, 248, F.ASPHALT);
  b.paint(75, 180, 75, 206, F.SIDEWALK);
  b.paint(84, 180, 84, 185, F.SIDEWALK);
  b.paint(84, 190, 84, 206, F.SIDEWALK);
  // Concrete Guard checkpoint apron and railhead level-crossing slab breaking Fish Dock Road.
  b.paint(75, 207, 84, 215, F.CONCRETE);
  b.paint(75, 237, 84, 244, F.CONCRETE);
  b.walls(73, 180, 74, 235, WALL.FENCE, 3);
  b.walls(73, 246, 74, 248, WALL.FENCE, 3);
  b.prop('truck', 76, 183, 2, 5, { color: WHITE }); // a reefer truck, its name on both sides
  for (const [x, r] of [
    [77.64, E],
    [76.36, WEST],
  ])
    namePlate(x, 186, r, 'FRESH FISH', { y: 1.6, w: 2, h: 1.0, color: 0x2f8f8a, color2: 0xfff1e0 });
  b.prop('van', 82, 194, 1, 3, { look: 'van_kit', skin: 'delivery' });
  b.prop('truck', 77, 198, 2, 5, { color: 0xa8503c, rot: N });
  b.prop('crate', 83, 182);
  b.prop('barrier', 80, 192);
  b.prop('dumpster', 83, 201, 1, 2);
  b.prop('barrel', 76, 194);
  b.pick('ammo', 76, 181);
  b.pick('medkit', 83, 190); // before the market
  // The Guard checkpoint: a sandbag line across the road and two trucks behind it.
  b.prop('barrier', 75, 207, 10, 1, { look: 'sandbags' });
  b.prop('truck', 76, 209, 2, 5, { color: OLIVE });
  b.prop('truck', 82, 210, 2, 5, { color: OLIVE });
  b.label('GUARD CHECKPOINT', 79.5, 204.6, 14, OLIVE_L);
  b.label('ROAD CLOSED', 79.5, 206.2, 11, RED);
  b.label('FISH DOCK ROAD', 79.5, 196, 20, CREAM);
  for (const z of [184, 196]) {
    b.lamp(75.4, z);
    b.lamp(84.6, z + 6);
  }
  b.lamp(79.5, 206.6);
  // ROAD CLOSED lit over the sandbag line, read from the apron gate with the railhead beyond it.
  lightbox(77.2, 207.5, N, 'ROAD CLOSED', {
    y: 2.2,
    w: 2.5,
    h: 0.9,
    color: 0xffffff,
    color2: 0xe03131,
  });
  // Way sign (3.13): the Guard's detour board, east into the market's west doors.
  b.waysign('board', 81, 186, E, { face: N, color: GUARD_BOARD, text: 'DETOUR' });

  // ------------------------------------------------------------------
  // 15. Fish market: wet fish stalls, the auction floor, the packing room and ice house, the quay
  // ------------------------------------------------------------------
  // A long dark hall cut into three bays by walls with one gap each, at alternate ends, so the
  // route zig-zags: in at the west door, south through the stalls, north across the auction floor,
  // south-east through packing and out onto the quay. Tight aisles (shotgun ground), the Piggyback's
  // favourite hiding place; the quay outside is the first long sightline in a while.
  b.walls(85, 180, 149, 213, WALL.BUILDING, 6);
  lay.zone('fish_market', {
    x: 87,
    z: 182,
    w: 61,
    d: 30,
    floor: F.TILES,
    area: 'fish market',
    dressing: 'industrial',
  });
  b.carve(85, 186, 86, 189, F.TILES); // west doors (from the road)
  b.nightlight(86, 189, '-z'); // Snoozle nightlight on the south jamb, its cone across the doors
  b.fill(108, 182, 109, 203);
  b.fill(108, 210, 109, 211); // wall A: gap at the south end
  b.fill(128, 188, 129, 211); // wall B: gap at the north end
  b.carve(148, 193, 149, 197, F.TILES); // east doors (to the quay)
  b.label('FISH MARKET', 80, 186.2, 16, SODIUM);
  b.lamp(84.6, 185.4);
  b.lamp(84.6, 190.6);
  // The market's name lit over its west doors, and its clock turret on the roof, stopped at 3:00.
  lightbox(85, 184, WEST, 'FISH MARKET', {
    y: 3.2,
    w: 2.5,
    h: 1.0,
    color: 0xfff1c9,
    color2: 0x2f7f86,
  });
  b.deco('clocktower', 86, 183, { y: 6, w: 1.2, d: 1.1, h: 5 });
  // Bay 1: wet fish stalls (counters in blocks, aisles between).
  for (const x of [89, 94, 99, 104])
    for (const z of [183, 193]) b.prop('counter', x, z, 2, 6, { color: 0xc9d4e0, big: true }); // wide fish slabs
  for (const [x, z] of [
    [92, 186],
    [97, 196],
    [102, 184],
    [103, 200],
    [91, 199],
  ])
    b.prop('crate', x, z, 1, 1, { color: 0x9ad0e0 }); // ice tubs
  b.prop('pallet', 90, 203, 2, 2);
  b.prop('pallet', 96, 206, 3, 2);
  b.prop('pallet', 101, 202, 2, 2);
  b.prop('truck', 88, 208, 2, 3, { color: YELLOW, look: 'forklift' }); // fish boxes, a forklift
  b.label('WET FISH', 97.5, 191, 18, TEAL, E);
  b.pick('ammo', 98, 191);
  b.pick('shotgun', 106, 205);
  b.pick('ammo', 103, 210);
  b.lamp(97, 191.5);
  b.lamp(103, 206);
  // Way signs (3.13): the market's stall neon, down the aisle from the west doors to wall A, then at its gap.
  b.waysign('neon', 107, 191, S, { wall: '+x', text: 'AUCTION' });
  b.waysign('neon', 108, 209, E, { wall: '+z' });
  // Bay 2: the auction floor (a sandbag-low ring of rails round the tote board).
  for (const [x, z, w, d] of [
    [114, 193, 4, 1],
    [120, 193, 4, 1],
    [114, 201, 4, 1],
    [120, 201, 4, 1],
    [114, 194, 1, 2],
    [114, 199, 1, 2],
    [123, 194, 1, 2],
    [123, 199, 1, 2],
  ])
    b.prop('barrier', x, z, w, d, { color: 0xf2fbff });
  b.prop('counter', 117, 188, 3, 1, { color: 0x8a6a40, rot: E }); // the auctioneer's podium
  for (const [x, z] of [
    [111, 184],
    [125, 196],
    [112, 209],
    [126, 207],
    [119, 205],
  ])
    b.prop('pallet', x, z, 2, 2);
  b.label('AUCTION FLOOR', 118.5, 197, 16, GOLD, 0);
  b.label('LOT 14: EELS', 118.5, 199, 10, CREAM, 0);
  b.note(
    118,
    187,
    'Auction board',
    '3:00 a.m. auction. Lot 14, live eels, going once, going tw',
    'whiteboard',
  );
  b.pick('medkit', 124, 184);
  b.pick('ammo', 113, 205);
  b.lamp(118.5, 197);
  b.lamp(112, 186);
  b.lamp(125, 185);
  // The bidders walked off mid-bid at 3:00: slippers from the ring out through wall B's north gap.
  trail([
    [118.5, 196, N],
    [118, 191, N],
    [122, 186, E],
  ]);
  b.waysign('neon', 127, 190, N, { wall: '+x', text: 'PACKING' }); // wall B: its gap is north
  // Bay 3: the packing room, the ice house (a cold dark pocket) in its south-west corner.
  b.prop('counter', 133, 190, 4, 1, { color: 0xc9d4e0 });
  b.prop('counter', 140, 190, 4, 1, { color: 0xc9d4e0 });
  b.prop('barrier', 133, 196, 9, 1, { color: 0x9aa0b4 }); // roller conveyor
  b.prop('shelf', 147, 183, 1, 5, { color: 0x6f7f9a });
  b.prop('crate', 145, 202);
  b.prop('crate', 146, 207);
  b.fill(130, 200, 141, 200);
  b.fill(141, 201, 141, 211);
  b.carve(134, 200, 135, 200, F.TILES);
  b.paint(130, 201, 140, 211, F.INTERIOR);
  b.prop('shelf', 130, 203, 1, 8, { color: 0x9aa0b4 });
  b.prop('shelf', 140, 203, 1, 8, { color: 0x9aa0b4 });
  for (const [x, z] of [
    [133, 206],
    [137, 208],
    [134, 210],
  ])
    b.prop('crate', x, z, 1, 1, { color: 0x9ad0e0 });
  b.pick('deagle', 136, 210);
  b.pick('autoshotgun', 137, 210);
  b.pick('medkit', 132, 210);
  b.pick('ammo', 138, 202); // off-route reward
  b.label('ICE HOUSE', 134.5, 198.6, 12, WHITE_L, 0);
  b.label('PACKING ROOM', 138, 186.6, 14, CREAM, E);
  b.lamp(138, 192);
  b.lamp(146, 195);
  b.waysign('neon', 147, 192, E, { wall: '+x', text: 'QUAY' }); // beside the east doors
  // The quay: bollards, nets, two trawlers in the basin.
  b.carve(150, 180, 156, 213, F.SIDEWALK);
  b.carve(157, 180, 179, 213, F.WATER);
  for (const z of [183, 190, 199, 206]) b.prop('barrel', 156, z, 1, 1, { color: 0x2b2a36 });
  b.prop('pallet', 151, 186, 2, 2);
  b.prop('crate', 154, 201);
  b.prop('crate', 150, 209);
  b.prop('barge', 158, 185, 7, 2, { color: 0x3f6f8a }); // trawlers moored in the basin
  b.prop('barge', 158, 197, 8, 2, { color: 0xa8503c });
  namePlate(158.02, 186, WEST, 'LITTLE HADDOCK');
  b.label('QUAY', 153, 194, 18, SODIUM, 0);
  b.pick('ammo', 151, 211);
  b.pick('medkit', 150, 181);
  for (const z of [187, 197, 207]) b.lamp(156.6, z);

  // ------------------------------------------------------------------
  // 16. Guard railhead: the National Guard's evacuation train and its command post
  // ------------------------------------------------------------------
  // The Guard meant to run the convoy's gear up the hill line behind Bertha. Their train still
  // stands on two sidings (porous walls of flatcars and boxcars, gaps to slip through), tents and
  // a field kitchen between, and the command post in the far corner: the sergeant's office, with
  // Bertha's cab key, is upstairs. Grabbing it sets off the siren: the horde comes from the west
  // half of the yard, the way back.
  lay.zone('guard_railhead', {
    x: 85,
    z: 214,
    w: 93,
    d: 35,
    floor: F.DIRT,
    dressing: 'industrial',
  });
  b.paint(150, 214, 156, 219, F.SIDEWALK);
  b.paint(155, 230, 177, 248, F.CONCRETE);
  rail(85, 221, 177, 221);
  rail(85, 229, 177, 229);
  rail(20, 241, 160, 241);
  for (const x of [90, 97, 104, 116, 123, 130, 142, 149, 161])
    b.prop('truck', x, 220, 5, 2, { color: OLIVE }); // trucks on flatcars
  for (const x of [88, 96, 112, 120, 136, 144, 160]) boxcar(x, 228, 6, 2, OLIVE); // boxcars
  b.label('MALLOW BAY GUARD', 128, 224.6, 14, OLIVE_L, 0);
  for (const x of [93, 100, 107]) {
    b.prop('tent', x, 233, 3, 2, { color: KHAKI }); // the Guard's tents
    b.prop('crate', x, 235, 3, 1, { color: OLIVE }); // and the gun rack behind each
  }
  b.prop('counter', 114, 234, 4, 1, { color: 0x6f7f9a });
  b.prop('barrel', 119, 234);
  b.prop('barrel', 119, 236);
  b.label('FIELD KITCHEN', 116, 236.2, 11, CREAM, E);
  b.prop('tank', 170, 223, 3, 3, { color: OLIVE });
  b.prop('truck', 137, 237, 5, 2, { color: OLIVE });
  b.prop('truck', 128, 244, 5, 2, { color: OLIVE, rot: N });
  for (const [x, z] of [
    [112, 225],
    [140, 225],
    [100, 245],
    [150, 233],
  ]) {
    b.prop('beacon', x, z);
    b.lamp(x + 0.5, z + 1.3);
  } // light towers
  b.prop('barrier', 152, 235, 1, 5, { look: 'sandbags' });
  b.prop('barrier', 152, 243, 1, 4, { look: 'sandbags' });
  b.prop('barrier', 146, 247, 5, 1, { look: 'sandbags' }); // sandbags round the CP
  b.pick('ammo', 112, 231);
  b.pick('medkit', 125, 237);
  b.pick('ammo', 144, 233);
  b.pick('ammo', 156, 225);
  b.pick('firebomb', 130, 232);
  b.pick('rifle', 101, 237);
  b.pick('smg', 102, 237);
  b.pick('armor', 95, 237); // the tents' gun rack
  b.label('GUARD RAILHEAD', 153, 217, 20, OLIVE_L);
  // Way sign (3.14): the Guard's yellow spray on the boxcar beside the gap in the train, south to the CP.
  b.waysign('spray', 160, 227, S, { wall: '+z', color: GUARD_SPRAY, text: 'COMMAND POST' });
  // The command post: radio room (0) and the sergeant's office (1) up an inside flight.
  b.fill(162, 234, 176, 247);
  b.walls(162, 234, 176, 247, WALL.BUILDING, STOREY);
  b.fill(177, 234, 177, 248); // no slot behind it
  b.carve(163, 235, 175, 246, F.INTERIOR);
  b.carve(162, 239, 162, 241, F.INTERIOR); // front door
  b.fill(172, 236, 172, 238);
  b.fill(175, 236, 175, 238);
  b.stairs(173, 236, 174, 238, '-z');
  b.nightlight(175, 239, '-x'); // Snoozle nightlight: its cone lies across the foot of the stairs
  b.prop('counter', 163, 245, 5, 1, { color: 0x6f7f9a });
  b.prop('radio', 165, 244);
  b.prop('bed', 169, 245, 2, 1, { color: OLIVE });
  b.prop('bed', 172, 245, 2, 1, { color: OLIVE }); // the night watch's cots
  b.prop('shelf', 163, 235, 1, 3, { color: OLIVE });
  b.pick('medkit', 166, 236);
  b.pick('ammo', 167, 236);
  b.pick('rattle', 168, 236); // for the run back
  b.label('COMMAND POST', 159, 240.5, 14, RED, E);
  b.label('STAIRS UP', 173.5, 240.4, 10, GOLD, 0);
  b.lamp(161.4, 234.6); // north of the CP's lightbox, so it does not stand in front of it
  b.lamp(168, 240);
  // The CP named in lights on its west wall, and its siren on the roof, drawn with the wall block (client/src/areas.ts; Dot: "the cabin with the siren").
  lightbox(162, 237.4, WEST, 'COMMAND POST', {
    y: 3.0,
    w: 2,
    h: 0.9,
    color: 0xfff1c9,
    color2: 0x5a6b3a,
  });
  b.waysign('spray', 171, 237, N, { wall: '+x', color: GUARD_SPRAY, text: 'SGT UPSTAIRS' });
  b.level(1);
  b.fill(162, 234, 176, 247);
  b.carve(163, 235, 175, 246, F.INTERIOR);
  b.prop('desk', 164, 243, 2, 1);
  b.prop('shelf', 163, 236, 1, 3, { color: OLIVE });
  b.prop('beacon', 175, 246, 1, 1, { look: 'siren', rot: WEST }); // the siren Pip leans on
  b.item('key', 'cabkey', 165, 245, "Bertha's cab key");
  b.note(
    166,
    244,
    'Requisition order',
    '2:45 a.m. GUARD RAILHEAD. Loco No. 9 BERTHA taken for the hill line run. Escort gun on the flatcar beside her. Cab locked, key in the CP. Night watch: STAY AWAKE.',
  );
  b.pick('armor', 170, 244);
  b.pick('ammo', 171, 244);
  b.label('STAIRS DOWN', 173.5, 235.5, 9, CREAM, N);
  b.lamp(168, 241);
  b.lamp(165, 238);
  b.level(0);

  // ------------------------------------------------------------------
  // 17. Old steam depot (turntable, roundhouse, coal stage) and the Seafarers' Mission (checkpoint)
  // ------------------------------------------------------------------
  // The way back, west over the level crossing with the siren horde behind. The flooded turntable
  // pit sits in the middle (cross on its 2-wide deck or go round), the roundhouse blocks the north
  // with bays to run through or round, and the coal stage is a storey-1 perch (stairs and a ladder)
  // over it all. The mission is the sailors' chapel in the north-west corner.
  b.carve(73, 236, 74, 245, F.CONCRETE); // level crossing
  b.label('LEVEL CROSSING', 76, 240.5, 11, GOLD, WEST);
  lay.zone('old_steam_depot', {
    x: 6,
    z: 195,
    w: 67,
    d: 54,
    floor: F.DIRT,
    dressing: 'industrial',
  });
  b.paint(6, 195, 72, 198, F.CONCRETE); // depot lane
  b.label('OLD STEAM DEPOT', 64, 236, 20, SODIUM, WEST);
  // Turntable: a flooded round pit with the deck across it.
  for (let z = 213; z <= 231; z++)
    for (let x = 35; x <= 53; x++)
      if ((x - 44) ** 2 + (z - 222) ** 2 <= 81) b.carve(x, z, x, z, F.WATER);
  b.carve(35, 221, 53, 222, F.CONCRETE);
  b.label('TURNTABLE', 44, 221.9, 12, GOLD, WEST);
  for (const r of [0.6, 1.2, 1.9, 2.5]) {
    const c = Math.cos(r),
      sn = Math.sin(r);
    rail(44 + c * 10, 222 + sn * 10, 44 + c * 17, 222 + sn * 17);
  } // spokes
  // Coal wagons: a line east of the pit.
  for (const z of [213, 219, 225]) coal(58, z, 2, 6);
  // Roundhouse: five bays open to the turntable, two back doors to the depot lane.
  b.fill(26, 200, 62, 210);
  b.walls(26, 200, 62, 210, WALL.BUILDING, 7);
  b.carve(27, 201, 61, 208, F.INTERIOR);
  for (const x of [29, 36, 43, 50, 57]) b.carve(x, 209, x + 3, 210, F.INTERIOR);
  b.carve(31, 200, 32, 200, F.INTERIOR);
  b.carve(55, 200, 56, 200, F.INTERIOR);
  // A Snoozle nightlight on the back wall by the east back door, shining down the lane through the
  // roundhouse: the short way back to the mission runs through its cone (or go round).
  b.nightlight(54, 201, '+z');
  // Three dead steam engines (a dark boiler on wheels), on the bay roads out to the turntable.
  for (const [bx, px, pz] of [
    [31, 37.3, 216],
    [38, 39.8, 214],
    [45, 44.8, 213],
    [52, 49.1, 214.6],
    [59, 51.1, 216.5],
  ]) {
    rail(bx, 202, bx, 210.5);
    rail(bx, 210.5, px, pz); // on to the pit's rim
  }
  b.prop('tank', 30, 202, 2, 6, { color: COAL });
  b.prop('tank', 37, 202, 2, 6, { color: 0x3a2a2a });
  b.prop('tank', 51, 202, 2, 6, { color: 0x2f4a3a });
  b.prop('counter', 45, 201, 4, 1, { color: 0x6f7f9a });
  b.prop('shelf', 61, 201, 1, 4, { color: 0x6f7f9a });
  b.pick('shotgun', 46, 202);
  b.pick('ammo', 47, 202);
  b.pick('medkit', 59, 207);
  b.label('ROUNDHOUSE', 44.5, 212, 14, SODIUM, 0);
  b.lamp(44, 205);
  b.lamp(30.5, 211.4);
  b.lamp(58.5, 211.4);
  // Coal stage: a storey-1 platform, stairs up its east side, a ladder on its north face.
  b.fill(8, 228, 19, 237);
  b.walls(8, 228, 19, 237, WALL.BUILDING, STOREY);
  b.fill(20, 229, 22, 229);
  b.fill(20, 232, 22, 232);
  b.walls(20, 229, 22, 232, WALL.BUILDING, STOREY);
  b.stairs(20, 230, 22, 231, '-x');
  b.ladder(13, 227, '+z');
  b.label('COAL STAGE', 25.5, 233.6, 12, CREAM, WEST);
  b.label('LADDER', 13.5, 226.4, 10, GOLD, 0);
  b.level(1);
  lay.elevatedDeck({
    id: 'coal_stage',
    lv: 1,
    x0: 8,
    z0: 228,
    x1: 19,
    z1: 237,
    floor: F.CONCRETE,
    openSides: ['east'],
    pillars: false,
    cover: false,
    lamps: false,
  });
  coal(9, 231, 2, 1);
  coal(9, 235, 2, 1);
  coal(15, 234, 1, 2); // coal tubs
  b.pick('rifle', 12, 236);
  b.pick('ammo', 17, 236);
  b.pick('firebomb', 9, 229);
  b.label('COAL STAGE', 14, 232.5, 11, CREAM, E);
  b.lamp(11, 230);
  b.lamp(17, 235);
  b.level(0);
  // Depot clutter: a dead engine and tender on the depot line, a water crane, ash pits.
  b.prop('tank', 28, 240, 6, 2, { color: COAL }); // the engine (a boiler on wheels) and its tender
  coal(35, 240, 5, 2);
  b.prop('pillar', 26, 236, 1, 1, { color: 0x3a3a48 });
  b.label('WATER CRANE', 26.5, 238.4, 9, STEEL, 0);
  b.label('ASH PIT', 50, 236.5, 10, STEEL, WEST);
  b.prop('barrier', 47, 235, 6, 1);
  b.prop('barrel', 64, 214);
  for (const [x, z] of [
    [66, 228],
    [24, 218],
    [30, 246],
    [60, 246],
    [14, 214],
  ])
    b.prop('crate', x, z);
  b.prop('barrel', 68, 205);
  b.prop('barrel', 8, 222);
  b.pick('ammo', 66, 243);
  b.pick('medkit', 27, 225);
  b.pick('ammo', 20, 205);
  for (const [x, z] of [
    [68, 238],
    [56, 244],
    [33, 233],
    [28, 216],
    [22, 204],
    [12, 199],
    [40, 196],
    [64, 199],
  ])
    b.lamp(x, z);
  // Way signs (3.15, a horde run): the Seafarers' Mission volunteers' hand-painted boards along the way from the
  // wharf, read at a sprint: west over the crossing, north past the coal stage, the last one at the door.
  b.waysign('board', 71, 242, WEST, { color: MISSION_NAVY, text: 'MISSION' });
  b.waysign('board', 25, 243, N, { face: E, color: MISSION_NAVY, text: 'MISSION' });
  b.waysign('board', 22, 220, N, { color: MISSION_NAVY, text: 'BUNKS FREE' });
  b.waysign('board', 15, 197, N, { color: MISSION_NAVY, text: 'TEA ALL NIGHT' });
  // The Seafarers' Mission: a sailors' chapel and canteen, sealed SAFE floor. In by the depot-lane
  // door (opens when the key is taken), out by the siding door, then a short lane north to Bertha.
  b.fill(6, 181, 25, 194);
  b.walls(6, 180, 25, 194, WALL.BUILDING, 6);
  lay.zone('seafarers_mission', {
    x: 8,
    z: 182,
    w: 16,
    d: 12,
    floor: F.SAFE,
    area: 'none',
    dressing: 'transit',
  });
  const missionEntry = b.door(14, 194, 16, 194, 'shutter', "SEAFARERS' MISSION");
  b.label("SEAFARERS' MISSION", 15.5, 195.7, 14, SODIUM, 0); // on the step, clear of the TEA ALL NIGHT board
  b.lamp(13.4, 195.4);
  b.lamp(17.6, 195.4);
  b.prop('bed', 8, 184, 2, 1, { color: MISSION_NAVY });
  b.prop('bed', 8, 187, 2, 1, { color: MISSION_NAVY });
  b.prop('bed', 8, 190, 2, 1, { color: MISSION_NAVY }); // bunks
  b.prop('counter', 18, 182, 5, 1, { color: 0x8a6a40 }); // the tea urn
  b.prop('bench', 13, 190, 3, 1);
  b.prop('bench', 18, 190, 3, 1); // pews
  b.prop('beacon', 23, 187, 1, 1, { look: 'shipbell' }); // the ship's bell
  b.label("SHIP'S BELL", 21.5, 187.5, 9, GOLD, E);
  b.note(
    21,
    192,
    'Mission noticeboard',
    "Seafarers welcome! Tea all night, bunks free. Please do NOT ring the ship's bell after ten. It brings the whole wharf over.",
    'flyer',
  );
  b.pick('shotgun', 18, 193);
  b.pick('autoshotgun', 19, 193);
  b.pick('rifle', 20, 193);
  b.pick('smg', 21, 193);
  b.pick('launcher', 22, 193);
  b.pick('magnum', 23, 193); // the Big Hold On is next
  for (const x of [8, 9, 10, 11]) b.pick('medkit', x, 193);
  b.pick('ammo', 23, 183);
  b.pick('ammo', 23, 184);
  b.pick('ammo', 23, 185);
  b.pick('armor', 12, 186);
  b.pick('armor', 13, 186);
  b.pick('firebomb', 22, 189);
  b.pick('machete', 23, 191);
  b.pick('bat', 23, 190);
  const missionLever = b.obj('lever', 15, 182, 'Unbar the siding door');
  b.label('SAFE ROOM', 16, 186.6, 22, RED);
  b.label("SEAFARERS' MISSION", 16, 188.6, 11, SODIUM);
  b.lamp(16, 188);
  b.lamp(11, 183.5);
  const missionExit = b.door(10, 181, 13, 181, 'shutter', 'SIDING DOOR');
  b.lamp(13.6, 179.4);
  b.density(87, 182, 147, 211, 1.5);
  b.density(85, 214, 177, 248, 1.3);

  // ------------------------------------------------------------------
  // 18. Burst rooms (docs/traps-and-bursts.html, "Burst rooms"): closed side rooms along the route, any of which may
  // be packed. The server picks the live ones per run; plain look-alike doors keep them honest.
  // Appended after everything else so the doors above keep their ids.
  // ------------------------------------------------------------------
  // Lineside relay hut at the freight-train gap (fuse: goes off as the team bunches up to squeeze through).
  b.fill(38, 49, 42, 54);
  b.fill(43, 50, 43, 54);
  b.walls(38, 49, 43, 54, WALL.BUILDING, STOREY);
  b.burstRoom({ x0: 39, z0: 50, x1: 42, z1: 53 }, { x0: 40, z0: 49, x1: 41, z1: 49 }, '-z', {
    trigger: 'fuse',
    size: 12,
  });
  b.label('RELAY HUT', 37.2, 50.6, 9, CREAM, WEST);
  // Look-alikes: the signal box, the last boxcar's sliding door, and the hut's own west wall.
  b.fakeDoor(24, 52, 24, 53, '+x').fakeDoor(44, 37, 44, 38, '-x').fakeDoor(38, 52, 38, 53, '-x');
  // Store room in the yard wall on the terminal road (behind: bursts at the team's backs heading for the maze).
  b.burstRoom({ x0: 55, z0: 68, x1: 59, z1: 72 }, { x0: 56, z0: 73, x1: 57, z1: 73 }, '+z', {
    trigger: 'behind',
    size: 16,
  });
  b.fakeDoor(46, 73, 47, 73, '+z').fakeDoor(66, 73, 67, 73, '+z');
  // A 40 ft box in the maze with its doors shut (piggyback inside), between the reefer and stack B.
  b.fill(30, 99, 34, 104);
  b.walls(30, 99, 34, 104, WALL.BUILDING, STOREY);
  b.burstRoom({ x0: 31, z0: 100, x1: 33, z1: 103 }, { x0: 31, z0: 104, x1: 32, z1: 104 }, '+z', {
    trigger: 'fuse',
    size: 12,
    special: 'piggyback',
  });
  b.fakeDoor(30, 100, 30, 101, '-x').fakeDoor(34, 102, 34, 103, '+x'); // side doors on the same box (the stacks round it are props)
  // Crane-yard plant room (behind, a Charger with the long rifle lane to run down).
  b.burstRoom({ x0: 92, z0: 102, x1: 96, z1: 106 }, { x0: 93, z0: 101, x1: 94, z1: 101 }, '-z', {
    trigger: 'behind',
    size: 16,
    special: 'charger',
  });
  b.fakeDoor(86, 101, 87, 101, '-z').fakeDoor(100, 101, 101, 101, '-z');
  // Works store in the Hush Works wall, across Dock Road from the terminal gate (fuse).
  b.burstRoom({ x0: 113, z0: 83, x1: 117, z1: 87 }, { x0: 112, z0: 83, x1: 112, z1: 84 }, '-x', {
    trigger: 'fuse',
    size: 12,
  });
  b.fakeDoor(112, 76, 112, 77, '-x').fakeDoor(112, 95, 112, 96, '-x');
  // Dock foreman's hut in the loading yard (either, a Leaper inside).
  b.fill(160, 99, 165, 105);
  b.walls(160, 99, 165, 105, WALL.BUILDING, STOREY);
  b.burstRoom(
    { x0: 161, z0: 100, x1: 164, z1: 104 },
    { x0: 165, z0: 101, x1: 165, z1: 102 },
    '+x',
    { trigger: 'either', size: 16, special: 'leaper' },
  );
  b.label('FOREMAN', 162.5, 98.4, 10, CREAM, 0);
  b.fakeDoor(157, 92, 157, 93, '+x').fakeDoor(178, 104, 178, 105, '-x');
  // Bosun's store on Pier 4, just past the pier gate (fuse).
  b.burstRoom(
    { x0: 148, z0: 111, x1: 152, z1: 115 },
    { x0: 149, z0: 116, x1: 150, z1: 116 },
    '+z',
    { trigger: 'fuse', size: 12 },
  );
  b.fakeDoor(141, 116, 142, 116, '+z').fakeDoor(155, 116, 156, 116, '+z');
  // Crane drivers' lockers beside the net shed (behind: once the team is heading for the tower).
  b.burstRoom(
    { x0: 113, z0: 111, x1: 116, z1: 115 },
    { x0: 114, z0: 116, x1: 115, z1: 116 },
    '+z',
    { trigger: 'behind', size: 16 },
  );
  b.fakeDoor(102, 116, 103, 116, '+z').fakeDoor(108, 116, 109, 116, '+z');
  // Guard quartermaster's hut in the middle of the railhead (either, a Charger inside).
  b.fill(120, 238, 126, 244);
  b.walls(120, 238, 126, 244, WALL.BUILDING, STOREY);
  b.burstRoom(
    { x0: 121, z0: 239, x1: 125, z1: 243 },
    { x0: 122, z0: 238, x1: 123, z1: 238 },
    '-z',
    { trigger: 'either', size: 16, special: 'charger' },
  );
  b.label('QM STORES', 123, 245.4, 10, CREAM, 0);
  b.fakeDoor(120, 240, 120, 241, '-x').fakeDoor(126, 241, 126, 242, '+x'); // the hut's side walls (the boxcars are props)
  // The old depot sand house over the level crossing (behind: joins the siren chase back west).
  b.fill(61, 232, 67, 238);
  b.walls(61, 232, 67, 238, WALL.BUILDING, STOREY);
  b.burstRoom({ x0: 62, z0: 233, x1: 66, z1: 237 }, { x0: 64, z0: 238, x1: 65, z1: 238 }, '+z', {
    trigger: 'behind',
    size: 16,
  });
  b.label('SAND HOUSE', 64, 231.4, 10, CREAM, 0);
  b.fakeDoor(61, 234, 61, 235, '-x').fakeDoor(67, 234, 67, 235, '+x'); // its west and east walls

  // ------------------------------------------------------------------
  // Quest
  // ------------------------------------------------------------------
  b.start([
    [10.5, 10.5],
    [11.5, 11.5],
    [12.5, 10.5],
    [12.5, 12.5],
  ]);
  b.use(hutRadio, {
    objective: 'Check in with Dot',
    opens: [hutDoor],
    radio: [
      ['Dot', "Rail yard! Old Bertha's on the dock siding. She needs diesel and a little love."],
      ['Taro', "I'm good at love. Diesel, less so."],
    ],
  });
  b.reach(
    { x0: 46, z0: 40, x1: 62, z1: 54 },
    {
      objective: 'Cross the switching yard',
      radio: [
        ['Pip', 'Real trains! Best apocalypse ever.'],
        ['Nori', 'Watch the third rail.'],
        ['Pip', "There's no third rail."],
        ['Nori', 'Watch it anyway.'],
      ],
    },
  );
  b.use(hillSwitch, {
    objective: 'Throw the hill line switch',
    horde: true,
    hold: 60,
    opens: [yardGate, officeEntry],
    radio: [
      ['Dot', "The hill line's switched off. Big lever by the water tower. It's a noisy one."],
      ['Pip', "Big lever, big noise, big horde. I'm learning."],
      ['Nori', 'Water tower has a ladder. High ground helps, but they climb too.'],
    ],
  });
  b.gather(
    { x0: 82, z0: 64, x1: 98, z1: 71, lv: 1 },
    {
      objective: "Regroup in the yardmaster's office",
      checkpoint: true,
      closes: [officeEntry],
      radio: [
        ['Voice', "...hello? Is anyone awake? Please. Don't go to the hill without the Bell."],
        ['Mochi', 'Dot? Was that you?'],
        ['Dot', "No, sweet pea. That wasn't me."],
      ],
    },
  );
  b.use(officeLever, {
    objective: 'Open the safe room door',
    opens: [officeExit],
    radio: [
      ['Taro', 'Whoever she is, she sounded tired. Like us.'],
      ['Mochi', "Back stairs go down to the containers. Let's find Bertha a drink."],
    ],
  });
  b.collect('diesel', {
    objective: 'Find diesel for Bertha',
    opens: [termGate],
    radio: [
      ['Dot', "Bertha's thirsty. Diesel cans should be lying round the containers."],
      ['Mochi', "Five cans. I've delivered heavier pizzas."],
      ['Pip', 'Two are up on the container stacks. Ladders! I love ladders.'],
    ],
  });
  b.reach(
    { x0: 113, z0: 26, x1: 124, z1: 38 },
    {
      objective: 'Head to the Dreamwell Hush Works',
      radio: [
        ['Taro', "So this is where the fog comes from. Smells like my grandma's sock drawer."],
        ['Nori', 'Breathe through your sleeve. I mean it.'],
        ['Voice', "The Hush Works. My lab's on the second floor. Terminal four."],
      ],
    },
  );
  b.reach(
    { x0: 158, z0: 65, x1: 165, z1: 70 },
    {
      objective: 'Cross the mixing floor',
      brute: true,
      radio: [
        ['Dot', "Something big's moving in that plant. Big and soggy."],
        ['Pip', 'Why is it always big AND soggy?'],
      ],
    },
  );
  b.use(terminal4, {
    objective: 'Download the Morning Bell',
    horde: true,
    hold: 90,
    opens: [labExit, breakEntry, labBDoor, soundDoor],
    radio: [
      ['Voice', "The file's called MORNING BELL. It won't wake them. But it lets them lie still."],
      ['Nori', 'Who ARE you?'],
      ['Voice', "The one who made the fog. I'm so sorry."],
      ['Nori', 'Two stairwells up here. Watch both!'],
    ],
  });
  b.gather(
    { x0: 158, z0: 75, x1: 177, z1: 80, lv: 1 },
    {
      objective: 'Shelter in the break room',
      checkpoint: true,
      closes: [breakEntry],
      radio: [
        ['Dot', 'That voice. Did she give a name, sweet pea?'],
        ['Taro', '...Not yet, Dot. Keep the radio on.'],
      ],
    },
  );
  b.use(breakLever, {
    objective: 'Open the fire escape',
    opens: [fireDoor],
    radio: [
      ['Nori', "Fire escape's past the vending machines. Take a snack. Doctor's orders."],
      ['Mochi', 'Pier, bridge, Bertha. Three more stops, team.'],
    ],
  });
  // 3.9c, the signature boss: the Pillow Pile in the loading yard, straight after the fire-escape lever (like a
  // Brute step after a safe-room exit), far enough south that the team is down the stairs before it gets there.
  b.reach(
    { x0: 165, z0: 113, x1: 171, z1: 116 },
    {
      objective: 'Cross the loading yard',
      boss: 'pillow',
      bossAt: [166.5, 109.5],
      radio: [
        [
          'Dot',
          'Sweet peas, something under a duvet is crawling round that yard. Lots of slippers.',
        ],
        ['Pip', "It's a sleepover under one big duvet. Mount Fluffmore. Respect the mountain."],
        ['Nori', 'Shoot it and it splits, and the little ones are faster. Bedding burns.'],
        ['Mochi', 'Firebombs at the fire point by the stairs! Grab them and spread out!'],
      ],
    },
  );
  b.reach(
    { x0: 87, z0: 109, x1: 96, z1: 115 },
    {
      objective: 'Follow the pier to the drawbridge',
      radio: [
        ['Dot', "The hill line crosses the drawbridge. It's up. Controls are top of the tower."],
        ['Pip', "Gulls are fine, right? Gulls didn't nap?"],
      ],
    },
  );
  b.use(bridgeButton, {
    objective: 'Lower the drawbridge',
    opens: [bridgeBarrier],
    radio: [
      ['Mochi', 'Big red button, top floor. My favourite kind.'],
      ['Voice', "Once you're across, I'll see your lights from the hill. Hurry."],
    ],
  });
  b.reach(
    { x0: 75, z0: 182, x1: 84, z1: 190 },
    {
      objective: 'Head south down Fish Dock Road',
      radio: [
        ['Taro', 'Bridge is down. Back downstairs, everyone.'],
        [
          'Mochi',
          "There's Bertha, end of the siding! ...Why is there a cannon parked next to her?",
        ],
        ['Nori', 'Army stencils on everything. The Guard took her, and they padlocked her cab.'],
        [
          'Dot',
          "Guard railhead's south, past the fish market. Their sergeant keeps the keys, sweet pea.",
        ],
      ],
    },
  );
  b.reach(
    { x0: 150, z0: 205, x1: 156, z1: 213 },
    {
      objective: 'Cut through the fish market',
      radio: [
        ['Pip', 'A fish market. In the dark. Full of sleepers. Cool cool cool.'],
        ['Taro', 'Mind the stalls. The little ones in onesies like to hide underneath.'],
        ['Mochi', 'In the west door, out by the quay. Like a delivery with extra steps.'],
      ],
    },
  );
  b.collect('cabkey', {
    objective: "Find the key to Bertha's cab",
    opens: [missionEntry],
    radio: [
      ['Dot', "That's the Guard railhead. Command post's the cabin with the siren on the roof."],
      ['Pip', "Fetch quest! The key's upstairs. It's always upstairs."],
      ['Nori', 'Nobody touch the siren.'],
    ],
  });
  b.gather(
    { x0: 8, z0: 182, x1: 23, z1: 193 },
    {
      objective: "Run for the Seafarers' Mission",
      checkpoint: true,
      horde: true,
      closes: [missionEntry],
      radio: [
        ['Pip', 'Got the key! Also I MAY have leaned on the siren button.'],
        ['Nori', 'Pip.'],
        ['Taro', "The Seafarers' Mission never locks its door. Back past the old turntable. Run!"],
      ],
    },
  );
  b.use(missionLever, {
    objective: 'Unbar the siding door',
    opens: [missionExit],
    radio: [
      ['Taro', 'My wife and I sang carols here every Christmas. Same tea urn, I think.'],
      ['Nori', "Guns, kit, a bell nobody rings. Load up. Bertha's crank is a long one."],
      ['Mochi', 'Siding door goes straight to Bertha. Last drop of the night, team.'],
    ],
  });
  b.reach(
    { x0: 18, z0: 153, x1: 40, z1: 158 },
    {
      objective: 'Get back to Bertha',
      radio: [
        ['Dot', 'Key in the cab, sweet pea, and say hello to Bertha for me.'],
        ['Taro', "She's older than me. I like her already."],
      ],
    },
  );
  b.use(ignition, {
    objective: 'Fuel up and start Bertha',
    horde: true,
    hold: 150,
    big: true,
    opens: [cabDoor],
    // Lanes (section 13). A: down off the bridge and along the north container wall. B: in at the road
    // gate and along the south container wall. Both run straight at the Thump Cannon and spawn only
    // in their far halves (60 m+ from the gun). C, the flank: the bonded yard behind the south-west
    // gate, outside the cannon's arc, at the crank's back: the Brute and the special pushes.
    lanes: {
      A: [
        { x0: 66, z0: 140, x1: 82, z1: 148 },
        { x0: 83, z0: 140, x1: 104, z1: 147 },
        { x0: 78, z0: 123, x1: 81, z1: 136, lv: 1 },
      ],
      B: [
        { x0: 66, z0: 167, x1: 82, z1: 177 },
        { x0: 77, z0: 162, x1: 83, z1: 166 },
        { x0: 75, z0: 178, x1: 84, z1: 200 },
      ],
      C: [
        { x0: 14, z0: 179, x1: 25, z1: 180 },
        { x0: 26, z0: 179, x1: 40, z1: 187 },
      ],
    },
    // The waypoint stands on the open apron by the valve (the valve tile itself is solid), 7 tiles
    // from the Guard's cannon on the flatcar.
    at: [27.5, 154.5],
    // A restart finale (L4D2 Hard Rain): Bertha stalls at the start of wave 2 and of the final, and
    // the timer stops until someone has held her crank, on the nose, for 4 s.
    gates: [
      {
        at: 45,
        area: { x0: 13, z0: 153, x1: 16, z1: 154 },
        secs: 4,
        msg: 'Bertha stalled! Crank her at the nose!',
        hud: 'BERTHA STALLED! Crank her!',
      },
      {
        at: 115,
        area: { x0: 13, z0: 153, x1: 16, z1: 154 },
        secs: 4,
        msg: 'She stalled again! Back to the crank!',
        hud: 'BERTHA STALLED! Crank her!',
      },
    ],
    holdScript: [
      { kind: 'wave', secs: 35, lanes: ['A'], msg: 'Here they come! Down off the bridge!' },
      { kind: 'breather', secs: 10, msg: "Bertha coughs. That's good, right?" },
      {
        kind: 'wave',
        secs: 35,
        lanes: ['A', 'B'],
        specials: 2,
        msg: 'The road gate too! Bridge and road!',
      },
      { kind: 'brute', secs: 25, msg: 'A Brute at the back gate! Behind Bertha!' },
      { kind: 'breather', secs: 10, msg: 'Bertha purrs. Breather! Patch up!' },
      {
        kind: 'final',
        secs: 35,
        lanes: ['A', 'B'],
        msg: "She's nearly up! Bridge and road, hold the line!",
      },
    ],
    radio: [
      ['Dot', 'Prime her, crank her, and hold on. Bertha takes her time and so should you.'],
      [
        'Taro',
        "She'll stall on us, mind. Old girls do. When she coughs out, someone runs to the crank on her nose.",
      ],
      ['Nori', "That's the Guard's cannon on the flatcar. Somebody man it. Aim long, it splashes."],
      [
        'Mochi',
        "They'll come off the bridge and in at the road gate. The back gate's ours to watch.",
      ],
      ['Pip', 'I CALL THE CANNON!'],
    ],
  });
  b.gather(
    { x0: 22, z0: 150, x1: 37, z1: 151 },
    {
      objective: 'All aboard Bertha!',
      closes: [cabDoor],
      radio: [
        ['Taro', "She's running! Everybody in the cab, now!"],
        ['Dot', "Hill line runs up to Pinecone Hollow. I'll meet you near there with the bus."],
      ],
    },
  );
  return b.done({
    id: META.id,
    title: META.title,
    subtitle: META.subtitle,
    intro: INTRO,
    theme: THEME,
  });
}
