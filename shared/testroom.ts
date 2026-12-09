// The Testing Room: a sandbox map for trying weapons, zombies, specials, bosses, traps and burst doors on the
// real server game logic before they go into a chapter (docs/testing-room.md). Not part of the campaign
// (CHAPTERS): a room gets it as chapter TESTROOM_CH, only on a dev server (server/sandbox.ts gates every command).
//
// Layout: a spine corridor runs west to east (z 31..34); ten bays open off it, five north and five south, each
// labelled on the floor. Every bay lists where a tester stands, where things spawn by default and a camera spot
// (all on open walkable tiles; scripts/scenarios.ts checks them). A sealed closet (the bench) holds the idle
// bots that only make the team bigger ('survivors N').
// East of the first ten (x 132 on) are chapter 5's two bays (docs/ch5-contract.md): the quest yard north of the spine
// and the hide row south of it. The map's steps after the idle step 0 are one of each new kind, begun with 'quest'.
// Tile coordinates: x grows east, z grows south (TILE = 2 m). Storey 1 is the raised platform, the stairs bay's deck.
import { LevelBuilder, Level, F, WALL, type Theme, type Rect, type LootKind } from './level';
import { TILE, STOREY } from './constants';

/** Chapter id of the Testing Room: never a CHAPTERS index (shared/chapters getLevel special-cases it). */
export const TESTROOM_CH = 99;
export const isTestRoom = (ch: number): boolean => ch === TESTROOM_CH;

/** A tile spot [x, z] or [x, z, storey] (fractions allowed: 12.5 is a tile centre). */
export type TileSpot = [number, number] | [number, number, number];
export interface Bay {
  /** Short id used by commands ('spawn charger corridor'). */ id: string;
  /** Floor label (English; translated when painted). */ name: string;
  /** What it is for. */ about: string;
  /** Its floor (ground storey). */ rect: Rect;
  /** Where a tester stands (teleport target). */ stand: TileSpot;
  /** Where things spawn by default. */ at: TileSpot;
  /** Camera spot: where to stand and which way to look (yaw radians, 0 faces -z; pitch radians, + up) to see `at`. */
  cam: { at: TileSpot; yaw: number; pitch: number };
}

const N = 0,
  S = Math.PI,
  E = -Math.PI / 2,
  W_ = Math.PI / 2; // yaw facing north (-z), south, east (+x), west (-x)
const GOLD = '#ffd43b',
  TEAL = '#5ff2e0',
  CREAM = '#fff1c9',
  PINK = '#ff7ac8',
  RED = '#ff6b6b';

export const BAYS: Bay[] = [
  // North row (doorways at z 30).
  {
    id: 'arena',
    name: 'OPEN ARENA',
    about: 'Open floor: any zombie, hordes, bots',
    rect: { x0: 3, z0: 6, x1: 26, z1: 29 },
    stand: [14.5, 24.5],
    at: [14.5, 12.5],
    cam: { at: [14.5, 27.5], yaw: N, pitch: -0.15 },
  },
  {
    id: 'corridor',
    name: 'CORRIDOR',
    about: 'Long corridor ending in a wall bay: Charger rush and wall pin',
    rect: { x0: 29, z0: 3, x1: 40, z1: 29 },
    stand: [34.5, 3.5],
    at: [34.5, 11.5],
    cam: { at: [38.5, 7.5], yaw: Math.atan2(4, -6), pitch: -0.2 },
  },
  {
    id: 'pillars',
    name: 'PILLAR HALL',
    about: 'Pillars that break line of sight: inhale and lasso',
    rect: { x0: 43, z0: 6, x1: 64, z1: 29 },
    stand: [53.5, 26.5],
    at: [53.5, 10.5],
    cam: { at: [62.5, 27.5], yaw: Math.atan2(9, 15), pitch: -0.12 },
  },
  {
    id: 'cover',
    name: 'LOW COVER',
    about: 'Low walls and a raised platform (storey 1): shockwaves and cover',
    rect: { x0: 66, z0: 6, x1: 89, z1: 29 },
    stand: [77.5, 26.5],
    at: [77.5, 12.5],
    cam: { at: [70.5, 28.5], yaw: Math.atan2(-7, 16), pitch: -0.12 },
  },
  {
    id: 'dark',
    name: 'DARK ROOM',
    about: 'Indoors, no lamps: the Weeper and torches',
    rect: { x0: 91, z0: 6, x1: 106, z1: 25 },
    stand: [98.5, 23.5],
    at: [98.5, 10.5],
    cam: { at: [98.5, 24.5], yaw: N, pitch: -0.1 },
  },
  {
    id: 'hazard',
    name: 'HAZARD FLOOR',
    about: 'Goo and fire patches (hazard command), Piggyback steering',
    rect: { x0: 108, z0: 6, x1: 129, z1: 29 },
    stand: [118.5, 20.5],
    at: [118.5, 12.5],
    cam: { at: [118.5, 28.5], yaw: N, pitch: -0.2 },
  },
  // South row (doorways at z 35).
  {
    id: 'stairs',
    name: 'STAIRS & LADDER',
    about: 'Stairs, a ladder and an upper deck (storey 1)',
    rect: { x0: 3, z0: 36, x1: 24, z1: 62 },
    stand: [6.5, 50.5],
    at: [17.5, 52.5, 1],
    cam: { at: [5.5, 40.5], yaw: Math.atan2(-10, -12), pitch: 0.05 },
  },
  {
    id: 'traps',
    name: 'TRAP ROW',
    about: 'Alarm cars and nightlights (every trap kind)',
    rect: { x0: 26, z0: 36, x1: 49, z1: 62 },
    stand: [37.5, 39.5],
    at: [37.5, 52.5],
    cam: { at: [37.5, 38.5], yaw: S, pitch: -0.15 },
  },
  {
    id: 'burst',
    name: 'BURST ROOMS',
    about: 'Burst-room doors: a fuse room, a behind room, an either room with a Charger',
    rect: { x0: 51, z0: 36, x1: 76, z1: 62 },
    stand: [62.5, 37.5],
    at: [62.5, 50.5],
    cam: { at: [62.5, 37.5], yaw: S, pitch: -0.12 },
  },
  {
    id: 'guns',
    name: 'GUN NEST',
    about: 'Mounted guns over three lanes',
    rect: { x0: 78, z0: 36, x1: 105, z1: 62 },
    stand: [91.5, 37.5],
    at: [91.5, 55.5],
    cam: { at: [91.5, 37.5], yaw: S, pitch: -0.1 },
  },
  {
    id: 'weapons',
    name: 'WEAPON LANE',
    about: 'Every weapon and item on the rack; targets at 10, 20 and 40 m',
    rect: { x0: 107, z0: 36, x1: 129, z1: 62 },
    stand: [118.5, 40.5],
    at: [118.5, 45.5],
    cam: { at: [118.5, 39.5], yaw: S, pitch: -0.08 },
  },
  // Chapter 5 (docs/ch5-contract.md).
  {
    id: 'quest',
    name: 'QUEST YARD',
    about: 'Escort, carry and split steps (quest command): a bus on a track, drums, two switches',
    rect: { x0: 133, z0: 6, x1: 166, z1: 29 },
    stand: [150.5, 26.5],
    at: [150.5, 17.5],
    cam: { at: [150.5, 28.5], yaw: N, pitch: -0.15 },
  },
  {
    id: 'hides',
    name: 'HIDE ROW',
    about: 'Under-Bed hide spots under a car and a bed (trigger hide), and a security alarm',
    rect: { x0: 133, z0: 36, x1: 152, z1: 62 },
    stand: [142.5, 39.5],
    at: [142.5, 52.5],
    cam: { at: [142.5, 38.5], yaw: S, pitch: -0.15 },
  },
  // Chapter 6 (docs/ch6-contract.md).
  {
    id: 'daydream',
    name: 'DAYDREAM YARD',
    about: 'Quiet stealth zone and Ferris wheel ride test (quest quiet|ride)',
    rect: { x0: 168, z0: 6, x1: 200, z1: 29 },
    stand: [182.5, 26.5],
    at: [176.5, 16.5],
    cam: { at: [182.5, 28.5], yaw: N, pitch: -0.15 },
  },
  {
    id: 'pier',
    name: 'SPLASH PIER',
    about: 'Splash Cannon mount facing deep water (F.WATER) for drown-kill testing',
    rect: { x0: 155, z0: 36, x1: 200, z1: 50 },
    stand: [177.5, 38.5],
    at: [177.5, 46.5],
    cam: { at: [177.5, 37.5], yaw: S, pitch: -0.1 },
  },
];
/** The spawn hub at the west end of the spine. */
export const HUB: Bay = {
  id: 'hub',
  name: 'TESTING ROOM',
  about: 'Spawn hub',
  rect: { x0: 2, z0: 31, x1: 198, z1: 34 },
  stand: [5.5, 32.5],
  at: [12.5, 32.5],
  cam: { at: [3.5, 32.5], yaw: E, pitch: 0 },
};
/** Sealed closet for bench bots: nothing can reach it and zombies never pick a bench bot as a target. */
export const BENCH: TileSpot = [1.5, 66.5];

/** A bay by id (the hub included). */
export const bayById = (id: string): Bay | undefined =>
  id === 'hub' ? HUB : BAYS.find((b) => b.id === id.toLowerCase());
/** A tile spot in metres (y = its storey's floor). */
export const spotM = (s: TileSpot): { x: number; y: number; z: number } => ({
  x: s[0] * TILE,
  y: (s[2] ?? 0) * STOREY,
  z: s[1] * TILE,
});

/** Trap ids by name (Trap.id order as built below). */
export const TEST_TRAPS = {
  car: [0, 1, 2],
  light: [3, 4, 5],
  /** The hide row's security alarm (Trap.skin 'alarm'). */ alarm: [6],
} as const;
/** Chapter 5 & 6 (docs/ch5-contract.md, docs/ch6-contract.md): quest step indices ('quest escort' ...). */
export const TEST_QUESTS = { escort: 1, carry: 2, split: 3, quiet: 4, ride: 5 } as const;
export const TEST_VEHICLE = 0;
export const TEST_HIDES = { car: 0, bed: 1 } as const;
/** Burst-room ids: 0 fuse, 1 behind, 2 either with a Charger inside. */
export const TEST_BURSTS = { fuse: 0, behind: 1, either: 2 } as const;
/** Mount ids: minigun, cannon, rockets, splash. */
export const TEST_MOUNTS = { minigun: 0, cannon: 1, rockets: 2, splash: 3 } as const;

/** The rack in the weapon lane: one of every pickup (scripts and the 'give' command find them by kind). */
export const RACK: LootKind[] = [
  'smg',
  'shotgun',
  'rifle',
  'autoshotgun',
  'launcher',
  'magnum',
  'deagle',
  'bat',
  'machete',
  'firebomb',
  'rattle',
  'armor',
  'medkit',
  'plaster',
  'vitamins',
  'cocoa',
  'ammo',
  'stargazer',
  'espresso',
  'bubble',
  'duck',
];

const THEME: Theme = {
  sky: [0xffc38a, 0x8fb4e0, 0x3d5fa8],
  fog: 0x9fb1d6,
  fogNear: 70,
  fogFar: 220,
  buildings: [0x6f7fb8, 0x5f8fa8, 0x8e6fa8, 0x7f6f9a],
  floors: {
    [F.CONCRETE]: 0x8c8aa3,
    [F.SIDEWALK]: 0xb9b4cf,
    [F.DIRT]: 0x8d6f58,
    [F.ASPHALT]: 0x5d5a78,
  },
};

function build() {
  const W = 204,
    H = 69;
  const b = new LevelBuilder(W, H, 2);
  const label = (text: string, x: number, z: number, size = 26, color = CREAM) =>
    b.label(text, x, z, size, color);

  // Spine and hub.
  b.carve(2, 31, 198, 34, F.SIDEWALK);
  label('TESTING ROOM', 9, 33, 30, GOLD);
  label('DEV ONLY', 9, 34.2, 16, PINK);
  // Spine lamps, but none in front of the dark room's doorway (x 103-105): its pool reached up the dog-leg.
  for (let x = 8; x < 199; x += 12) if (Math.abs(x - 104) > 2) b.lamp(x, 31.2);
  /** A doorway from a bay to the spine (rows z0..z1 at columns x0..x1). */
  const gap = (x0: number, z0: number, x1: number, z1: number) =>
    b.carve(x0, z0, x1, z1, F.SIDEWALK);

  // ---- North row ----
  // Open arena.
  b.carve(3, 6, 26, 29, F.CONCRETE);
  gap(12, 30, 17, 30);
  // Corridor: a 5-wide run north from the spine into a wall bay (pin against z = 2).
  b.carve(32, 9, 36, 29, F.ASPHALT);
  b.carve(29, 3, 40, 8, F.CONCRETE);
  gap(32, 30, 36, 30);
  label('10 m', 34.5, 8.6, 14);
  label('20 m', 34.5, 13.6, 14);
  label('30 m', 34.5, 18.6, 14);
  label('WALL BAY', 34.5, 6, 18, TEAL);
  // Pillar hall: 2x2 pillars on a grid.
  b.carve(43, 6, 64, 29, F.CONCRETE);
  gap(51, 30, 56, 30);
  for (let z = 10; z <= 22; z += 6)
    for (let x = 46; x <= 60; x += 5) {
      b.fill(x, z, x + 1, z + 1);
      b.walls(x, z, x + 1, z + 1, WALL.BUILDING, 5);
    }
  // Low cover: knee walls (1.1 m: you see and shoot over them, a ground-level wave does not pass) and a raised platform.
  b.carve(66, 6, 89, 29, F.CONCRETE);
  gap(75, 30, 80, 30);
  for (const [x0, z0, x1, z1] of [
    [69, 18, 72, 18],
    [75, 21, 76, 21],
    [79, 17, 82, 17],
    [70, 11, 70, 13],
    [76, 14, 78, 14],
  ] as const) {
    b.fill(x0, z0, x1, z1);
    b.walls(x0, z0, x1, z1, WALL.FENCE, 1.1);
  }
  b.fill(82, 7, 87, 11);
  b.walls(82, 7, 87, 11, WALL.BUILDING, STOREY);
  b.stairs(84, 12, 85, 15, '-z');
  b.level(1).carve(82, 7, 87, 11, F.WOOD).level(0);
  label('PLATFORM', 84.5, 16.4, 14, TEAL);
  // Dark room: indoors, entered round a dog-leg so the spine's light stays out. No lamps, and a deep shade over it
  // (client/src/atmo.ts LOOK.testroom: ambient and moonlight scaled down; the flashlight is not).
  b.carve(91, 6, 106, 25, F.INTERIOR);
  b.carve(103, 26, 105, 29, F.INTERIOR);
  gap(103, 30, 105, 30);
  // Hazard floor.
  b.carve(108, 6, 129, 29, F.ASPHALT);
  gap(116, 30, 121, 30);
  label('GOO', 113.5, 12.5, 22, '#9be15d');
  label('FIRE', 123.5, 12.5, 22, RED);

  // ---- South row ----
  // Stairs, a ladder and a deck on a block (storey 1).
  b.carve(3, 36, 24, 62, F.CONCRETE);
  gap(8, 35, 13, 35);
  b.fill(12, 46, 22, 58);
  b.walls(12, 46, 22, 58, WALL.BUILDING, STOREY);
  b.stairs(9, 50, 11, 51, '+x');
  b.ladder(17, 59, '-z');
  b.level(1).carve(12, 46, 22, 58, F.WOOD).level(0);
  label('STAIRS', 7.5, 52.5, 14, TEAL);
  label('LADDER', 17.5, 61, 14, TEAL);
  // Trap row: three alarm cars, three nightlights on the south wall.
  b.carve(26, 36, 49, 62, F.ASPHALT);
  gap(35, 35, 40, 35);
  for (const x of [30, 37, 44]) b.alarmCar(x, 47, 1, 2, { color: 0xffd43b });
  for (const x of [30, 37, 44]) b.nightlight(x, 62, '-z');
  label('ALARM CARS', 37.5, 45, 16, GOLD);
  label('NIGHTLIGHTS', 37.5, 58, 16, GOLD);
  // Burst rooms off a corridor running south (progress grows southward, so 'behind' works).
  b.carve(60, 36, 64, 62, F.CONCRETE);
  gap(60, 35, 64, 35);
  b.burstRoom({ x0: 53, z0: 40, x1: 58, z1: 44 }, { x0: 59, z0: 41, x1: 59, z1: 42 }, '+x', {
    trigger: 'fuse',
  });
  b.burstRoom({ x0: 66, z0: 47, x1: 71, z1: 51 }, { x0: 65, z0: 48, x1: 65, z1: 49 }, '-x', {
    trigger: 'behind',
  });
  b.burstRoom({ x0: 53, z0: 54, x1: 58, z1: 58 }, { x0: 59, z0: 55, x1: 59, z1: 56 }, '+x', {
    trigger: 'either',
    special: 'charger',
  });
  label('FUSE', 61, 41.5, 14, PINK);
  label('BEHIND', 64, 48.5, 14, PINK);
  label('EITHER', 61, 55.5, 14, PINK);
  // Gun nest: three mounts facing south down three lanes.
  b.carve(78, 36, 105, 62, F.DIRT);
  gap(89, 35, 94, 35);
  b.mount('minigun', 84, 39, '+z');
  b.mount('cannon', 91, 39, '+z');
  b.mount('rockets', 98, 39, '+z');
  b.fill(88, 44, 88, 62);
  b.fill(95, 44, 95, 62);
  b.walls(88, 44, 88, 62, WALL.FENCE, 1.6);
  b.walls(95, 44, 95, 62, WALL.FENCE, 1.6);
  label('LANE A', 84.5, 46, 16, GOLD);
  label('LANE B', 91.5, 46, 16, GOLD);
  label('LANE C', 98.5, 46, 16, GOLD);
  // Weapon lane: the rack along the north wall, a firing line and distance marks.
  b.carve(107, 36, 129, 62, F.CONCRETE);
  gap(116, 35, 121, 35);
  RACK.forEach((k, i) => {
    const id = b.pick(k, 109 + i, 36);
    b.pickups[id].keep = true;
  });
  label('RACK', 108, 37.6, 14, TEAL);
  label('FIRING LINE', 118.5, 40.9, 16, GOLD);
  for (const m of [10, 20, 40]) label(`${m} m`, 110, 40.5 + m / TILE, 14);
  for (let z = 40; z <= 60; z += 10) {
    b.lamp(108, z);
    b.lamp(129, z);
  }

  // ---- Chapter 5 bays (docs/ch5-contract.md) ----
  // Quest yard: a bus on a straight track (lane z 11-13), two drums and their delivery square, a switch at each end.
  b.carve(133, 6, 166, 29, F.ASPHALT);
  gap(148, 30, 153, 30);
  b.vehicle('bus', [
    [138.5, 12.5],
    [160.5, 12.5],
  ]);
  b.item('drum', 'testdrum', 140, 22, 'test drum');
  b.item('drum', 'testdrum', 144, 22, 'test drum');
  const swA = b.obj('lever', 134, 27, 'Hold switch A'),
    swB = b.obj('lever', 165, 27, 'Hold switch B');
  label('ESCORT', 149.5, 9.6, 16, GOLD);
  label('CARRY', 142.5, 20.6, 16, GOLD);
  label('DELIVER', 158, 20.6, 16, TEAL);
  label('SPLIT', 149.5, 27.5, 16, GOLD);
  // Hide row: a car and a bed with a hide spot each (facing the doorway side), and a security alarm on the south wall.
  b.carve(133, 36, 152, 62, F.CONCRETE);
  gap(139, 35, 144, 35);
  b.prop('car', 138, 47, 2, 1, { color: 0x7fb3e6 });
  b.hide(138, 47, '-z');
  b.prop('bed', 147, 47, 1, 2);
  b.hide(147, 47, '-z');
  b.securityAlarm(142, 62, '-z');
  label('UNDER-BEDS', 142.5, 45, 16, GOLD);
  label('SECURITY ALARM', 142.5, 58, 16, GOLD);

  // ---- Chapter 6 bays (docs/ch6-contract.md) ----
  // Daydream yard: quiet zone + Ferris wheel ride switch.
  b.carve(168, 6, 200, 29, F.CONCRETE);
  gap(181, 30, 186, 30);
  const wheelSw = b.obj('lever', 188, 14, 'Start test wheel');
  label('QUIET', 173, 10, 16, GOLD);
  label('RIDE', 190, 10, 16, TEAL);
  // Splash pier: open timber deck ending directly at F.WATER (z 51..62).
  b.carve(155, 36, 200, 50, F.WOOD);
  b.carve(155, 51, 200, 62, F.WATER);
  gap(175, 35, 180, 35);
  b.mount('splash', 177, 40, '+z');
  label('SPLASH CANNON', 177.5, 44, 16, TEAL);

  // Bay names on the floor by each doorway, and lamps in the open bays.
  for (const bay of BAYS) {
    const north = bay.rect.z1 < 31,
      x = (bay.rect.x0 + bay.rect.x1 + 1) / 2;
    label(bay.name, x, north ? bay.rect.z1 - 1 : bay.rect.z0 + 1.2, 22, GOLD);
    if (bay.id === 'dark') continue;
    for (const [fx, fz] of [
      [0.2, 0.25],
      [0.8, 0.25],
      [0.2, 0.75],
      [0.8, 0.75],
    ]) {
      const lx = Math.round(bay.rect.x0 + fx * (bay.rect.x1 - bay.rect.x0)),
        lz = Math.round(bay.rect.z0 + fz * (bay.rect.z1 - bay.rect.z0));
      if (b.floor[lz * W + lx] !== F.NONE) b.lamp(lx + 0.5, lz + 0.5);
    }
  }
  // The bench: a sealed closet, far from every bay.
  b.carve(1, 66, 2, 67, F.INTERIOR);
  b.density(0, 0, W - 1, H - 1, 0);
  b.start([
    [4.5, 32.5],
    [5.5, 32.5],
    [4.5, 33.5],
    [5.5, 33.5],
  ]);
  b.reach(
    { x0: 2, z0: 31, x1: 2, z1: 31 },
    { objective: 'Testing Room: no objective', at: [3, 32.5] },
  );
  // One step of each chapter 5 & 6 kind, begun with 'quest KIND' (TEST_QUESTS); each ends back at step 0.
  b.escort(0, 1, { objective: 'Test: escort the bus' });
  b.carry('testdrum', { x0: 156, z0: 20, x1: 159, z1: 23 }, { objective: 'Test: carry the drums' });
  b.split(swA, swB, { objective: 'Test: throw both switches' });
  b.quiet({ x0: 170, z0: 8, x1: 175, z1: 12 }, { objective: 'Test: sneak through quiet zone' });
  b.ride(wheelSw, {
    objective: 'Test: ride the Ferris wheel',
    hold: 15,
    ride: { at: [192.5, 14.5], r: 7, hubY: 9, face: '+x' },
    area: { x0: 187, z0: 12, x1: 190, z1: 16 },
  });
  return b.done({
    id: 'testroom',
    title: 'Testing Room',
    subtitle: 'Dev sandbox',
    intro: '',
    theme: THEME,
  });
}

let cached: Level | null = null;
export function testRoomLevel(): Level {
  return (cached ??= new Level(build()));
}

/** Every player-visible string of the Testing Room (scripts/i18n.ts). */
export function testRoomStrings(): string[] {
  const d = testRoomLevel().def;
  return [
    ...new Set([
      d.title,
      d.subtitle,
      ...d.steps.map((s) => s.objective),
      ...d.labels.map((l) => l.text).filter((s) => /[A-Za-z]/.test(s)),
    ]),
  ];
}
