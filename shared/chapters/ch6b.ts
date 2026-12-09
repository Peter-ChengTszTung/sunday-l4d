// Chapter 6, part 2: "Daydream" — Snoozeland, 2:15 p.m. sea fog rolling ashore.
// Brief: docs/campaign2.md, "Part 2: Snoozeland" (steps 6.15b to 6.34).
// Look: docs/ch6-look-spec.md. Contract: docs/ch6-contract.md.
//
// Three storeys:
//   - Storey 0: drained log-flume concrete trench, sandy beach under the pier (Lane C), and open sea water (F.WATER).
//   - Storey 1: Snoozeland Ticket Hall (start), Main Street, Carousel Plaza, Mirror House, Haunted House ground hall,
//               Staff Breakroom (checkpoint), Backstage Corridor, Dream Wheel loading deck, Fog Terrace, Midway Carnival,
//               Nap Pavilion (800 beds), VIP Suite (checkpoint), Parade Plaza (Counting Sheep), Freight Siding (Tanker 13),
//               Freight Pier walk, Monorail Pier Ticket Booth (checkpoint), and Pier Station Apron (Big Hold On).
//   - Storey 2: Carousel bandstand gazebo, Haunted House Attic Control Booth (west upper gallery), Dream Wheel viewing
//               gantry & apex gondola vantage, Nap Pavilion mezzanine gallery, and Cloud Monorail boarding platform.
import { LevelBuilder, F, WALL, hash2, type Rect, type Theme } from '../level';
import { STOREY } from '../constants';

export const META = {
  id: 'ch6b',
  title: 'Daydream',
  subtitle: 'Snoozeland',
  no: 6,
  part: 2,
  campaign: 2,
};

const S = 0,
  E = Math.PI / 2,
  WEST = -Math.PI / 2,
  N = Math.PI;

const CREAM = '#fff3b0',
  PINK = '#ffd6e3',
  ROSE = '#f08fb2',
  TEAL = '#2bb3c2',
  GOLD = '#ffd43b',
  RED = '#ff5a5a',
  SLATE = '#cfd8e6';

const CARS = [0xffd6e3, 0x9cd8e4, 0xfff3b0, 0xf08fb2, 0xd8c6f0, 0xcfd8e6];

const THEME: Theme = {
  time: 'day',
  sky: [0xcfd8e6, 0x9aaec9, 0x5c6e96],
  fog: 0xcfd8e6,
  fogNear: 26,
  fogFar: 105,
  buildings: [0xffd6e3, 0xf08fb2, 0xfff3b0, 0x9cd8e4, 0xd8c6f0, 0xcfd8e6, 0xf7b8d0],
  floors: {
    [F.ASPHALT]: 0x5d5c78,
    [F.CONCRETE]: 0xaeb7c6,
    [F.SIDEWALK]: 0xddd2c0,
    [F.WOOD]: 0x8f7a6e,
    [F.WATER]: 0x4c7e96,
    [F.SAFE]: 0xf4dfb4,
    [F.TILES]: 0xcfe6ee,
    [F.INTERIOR]: 0xe8d8e0,
    [F.DIRT]: 0xf2dfaa,
    [F.GRASS]: 0x7ea67a,
  },
};

const INTRO =
  "2:15 p.m. The underpass drains into Snoozeland's ticket hall just as the sea fog rolls over the park wall. Somewhere behind the rides sits the coast-line freight siding—and Wren's missing thirteenth tanker. The rides are still humming on standby power, and Dreamwell's brand-new Nap Pavilion has eight hundred fresh beds waiting for nobody.";

export function build() {
  const W = 300,
    H = 136;
  const b = new LevelBuilder(W, H, 3);

  const R = (x0: number, z0: number, x1: number, z1: number, lv?: number): Rect =>
    lv !== undefined ? { x0, z0, x1, z1, lv } : { x0, z0, x1, z1 };
  const bldg = (x0: number, z0: number, x1: number, z1: number, h: number) => {
    b.fill(x0, z0, x1, z1);
    b.walls(x0, z0, x1, z1, WALL.BUILDING, h);
  };
  const fence = (x0: number, z0: number, x1: number, z1: number, h = 2.0) => {
    b.fill(x0, z0, x1, z1);
    b.walls(x0, z0, x1, z1, WALL.FENCE, h);
  };
  const car = (x: number, z: number, w: number, d: number, k: number, rot?: number) =>
    b.prop('car', x, z, w, d, {
      color: CARS[k % CARS.length],
      ...(rot !== undefined ? { rot } : {}),
    });
  const clue = (x: number, z: number, rot: number, text: string, y?: number) =>
    b.deco('trail', x, z, { rot, text, y });

  // ------------------------------------------------------------------
  // 0. Base Terrain & Open Sea (storey 0)
  // ------------------------------------------------------------------
  // Storey 0 across the park is a solid stone seawall/park plinth (STOREY = 4.2 m tall) so storey 1 is
  // the park deck, except where storey 0 is carved (the drained log-flume trench, beach, and sea).
  // South edge (z 124..135) and East edge (x 160..279) are open coastal water (F.WATER).
  b.level(0);
  b.walls(0, 0, 159, 123, WALL.ROCK, STOREY);
  b.carve(0, 124, W - 1, H - 1, F.WATER);
  b.carve(160, 0, W - 1, H - 1, F.WATER);

  // Decorative distant park trees along the north-west boundary wall (above storey 1).
  b.walls(0, 0, 159, 2, WALL.HEDGE, STOREY + 4.8);
  for (let x = 0; x < 160; x += 4)
    b.walls(x, 0, Math.min(159, x + 2), 1, WALL.HEDGE, STOREY + 4.5 + hash2(x, 7) * 2.5);

  // ------------------------------------------------------------------
  // 1. Snoozeland Ticket Hall (6.15b start safe room, storey 1)
  // ------------------------------------------------------------------
  b.level(1);
  b.carve(2, 4, 11, 13, F.SAFE);
  bldg(1, 3, 12, 3, STOREY);
  bldg(1, 14, 12, 14, STOREY);
  bldg(1, 4, 1, 13, STOREY);
  bldg(12, 4, 12, 6, STOREY);
  bldg(12, 11, 12, 13, STOREY);

  b.start([
    [5.5, 7.5],
    [6.5, 7.5],
    [5.5, 9.5],
    [6.5, 9.5],
  ]);
  for (const [k, x, z] of [
    ['smg', 3, 5],
    ['shotgun', 4, 5],
    ['rifle', 5, 5],
    ['bubble', 6, 5],
    ['bat', 7, 5],
    ['ammo', 3, 12],
    ['ammo', 4, 12],
    ['duck', 6, 12],
    ['espresso', 8, 5],
    ['medkit', 9, 5],
    ['plaster', 9, 12],
  ] as const)
    b.pick(k, x, z);

  b.prop('counter', 3, 8, 2, 1, { color: 0xffd6e3 });
  b.prop('bench', 7, 12, 2, 1, { color: 0xfff3b0 });
  b.label('SNOOZELAND TICKET HALL', 6.5, 8.5, 11, ROSE, E);
  b.deco('lightbox', 11.9, 8.5, {
    y: 3.1,
    w: 6,
    h: 0.9,
    text: 'SNOOZELAND',
    color: 0xffd6e3,
    color2: 0x2b2540,
    rot: WEST,
  });
  b.waysign('hang', 9, 8, E, { text: 'MAIN STREET' });
  b.lamp(6.5, 8.5);

  const turnstiles = b.door(12, 7, 12, 10, 'fence', 'Snoozeland turnstiles');
  const turnstileBox = b.obj('terminal', 11, 8, 'Feed a token to the turnstiles');

  // ------------------------------------------------------------------
  // 2. Main Street (6.16, storey 1)
  // ------------------------------------------------------------------
  // Runs east x 13..116 (z 4..16), with two north shortcut shops (z 1..3), then south to x 104..116, z 17..20.
  b.carve(13, 4, 116, 16, F.ASPHALT);
  b.paint(13, 4, 116, 5, F.SIDEWALK);
  b.paint(13, 15, 116, 16, F.SIDEWALK);
  b.carve(104, 17, 116, 20, F.ASPHALT);
  b.paint(104, 17, 104, 20, F.SIDEWALK);
  b.paint(116, 17, 116, 20, F.SIDEWALK);

  // Shop facades north & south of Main Street (height STOREY so roof never blocks Dream Wheel view).
  bldg(13, 3, 31, 3, STOREY);
  bldg(43, 3, 67, 3, STOREY);
  bldg(79, 3, 117, 3, STOREY);
  bldg(13, 17, 90, 17, STOREY);
  bldg(117, 4, 117, 20, STOREY);

  // Two Main Street shortcut shops with blinking security alarms (6.16) — clear sightlines to shoot boxes!
  b.carve(32, 1, 42, 3, F.TILES);
  bldg(32, 0, 42, 0, STOREY);
  bldg(31, 1, 31, 3, STOREY);
  bldg(43, 1, 43, 3, STOREY);
  b.carve(35, 3, 39, 3, F.TILES);
  b.prop('counter', 33, 1, 3, 1, { color: 0xffd6e3 });
  b.securityAlarm(37, 1, '+z'); // First security alarm: open 5-tile wide room + street in front!
  b.pick('ammo', 33, 2);
  b.pick('vitamins', 41, 2);

  b.carve(68, 1, 78, 3, F.TILES);
  bldg(68, 0, 78, 0, STOREY);
  bldg(67, 1, 67, 3, STOREY);
  bldg(79, 1, 79, 3, STOREY);
  b.carve(71, 3, 75, 3, F.TILES);
  b.prop('counter', 69, 1, 3, 1, { color: 0xfff3b0 });
  b.securityAlarm(73, 1, '+z');
  b.pick('bubble', 77, 2);

  // Giant smiling Snoozle statues down Main Street median + Note #1.
  for (const sx of [26, 54, 86]) {
    b.prop('pillar', sx, 10, 1, 1, { look: 'snoozle', color: 0xffd6e3 });
    b.deco('awning', sx + 0.5, 4.1, {
      w: 4,
      d: 1.5,
      y: 2.8,
      color: 0xf08fb2,
      color2: 0xfff3b0,
      rot: S,
    });
  }
  b.note(
    27,
    10,
    'Snoozle statue plaque',
    '"SLEEP TIGHT, MALLOW BAY!" Dedicated by Gideon Pell. Snoozeland—Where Every Nap Is a Dream Come True.',
    'card',
  );

  // Parked & alarmed maintenance carts / cars on Main Street (>= 15 tiles apart from alarms).
  b.alarmCar(55, 6, 2, 1, { color: CARS[1] }); // First alarm car: wide street on all sides!
  car(20, 14, 2, 1, 0);
  car(94, 7, 2, 1, 2);
  b.alarmCar(107, 12, 2, 1, { color: CARS[3] });
  b.hide(20, 14, '-z');
  b.hide(94, 7, '+z');

  b.label('MAIN STREET', 56, 12, 16, PINK, E);
  b.waysign('board', 22, 9, E, { text: 'CAROUSEL' });
  b.waysign('neon', 116, 12, S, { wall: '+x', text: 'CAROUSEL' });
  b.trail(44, 10, E);
  b.trail(80, 11, E);
  for (const lx of [22, 48, 76, 104]) b.lamp(lx, 5.2);
  for (const lx of [34, 62, 90, 112]) b.lamp(lx, 14.8);

  // ------------------------------------------------------------------
  // 3. Carousel Plaza (6.17, storey 1 + bandstand storey 2)
  // ------------------------------------------------------------------
  b.carve(92, 21, 118, 41, F.CONCRETE);
  b.paint(94, 23, 116, 39, F.ASPHALT);
  bldg(92, 18, 103, 20, STOREY);
  bldg(119, 21, 119, 41, STOREY);
  bldg(92, 42, 118, 42, STOREY);
  bldg(91, 21, 91, 28, STOREY);
  bldg(91, 33, 91, 41, STOREY);

  // Carousel hero prop (6x6) + lever.
  b.prop('tank', 100, 28, 6, 6, { look: 'carousel', color: 0xffd6e3 });
  const carouselLever = b.obj('lever', 99, 31, 'Run the carousel to drop the bridge');
  b.note(
    99,
    29,
    'Carousel operator tag',
    'CAROUSEL #1. Calliope speaker relay welded ON for Dreamwell Promo Night. Bridge lowers ONLY after 1 full rotation. Keep kids clear!',
    'card',
  );
  b.label('CAROUSEL PLAZA', 103, 25, 14, CREAM, S);
  b.density(95, 24, 115, 38, 0.3);

  // Bandstand gazebo platform on storey 2 (stairs 2 tiles wide rising +z).
  b.stairs(112, 23, 115, 25, '+z', F.WOOD);
  b.level(2);
  b.carve(111, 26, 117, 35, F.WOOD);
  b.pick('ammo', 114, 30);
  b.pick('rifle', 116, 33);
  b.level(1);

  // Drawbridge lowering west into the Mirror House!
  const drawbridge = b.door(91, 29, 91, 32, 'bridge', 'Attraction drawbridge');
  b.waysign('board', 94, 31, WEST, { text: 'MIRROR HOUSE' });
  b.trail(97, 26, S); // Sleeper slipper trail drawn toward carousel speakers
  clue(96, 34, WEST, 'slipper'); // Pell's silk slipper by the Carousel
  b.lamp(96, 23);
  b.lamp(110, 38);

  // ------------------------------------------------------------------
  // 4. Snoozle's Mirror House (6.18, storey 1, AreaStyle: 'mirrorhouse')
  // ------------------------------------------------------------------
  b.carve(52, 19, 90, 44, F.TILES);
  bldg(52, 18, 90, 18, STOREY);
  bldg(52, 45, 90, 45, STOREY);
  bldg(51, 19, 51, 29, STOREY);
  bldg(51, 34, 51, 44, STOREY);

  b.label('MIRROR HOUSE', 87, 31, 12, ROSE, WEST);
  b.deco('marquee', 90.9, 31, {
    y: 3.1,
    w: 6,
    h: 1.0,
    text: 'MIRROR HOUSE',
    color: 0xf08fb2,
    color2: 0xfff3b0,
    rot: E,
  });
  b.note(
    88,
    33,
    'Mirror House attendant note',
    'MIRROR HOUSE. Glass polished 11:00 a.m. Note to night crew: stop putting sleepy plushies behind the mirrors, guests keep walking into panes.',
  );

  // Serpentine maze of opaque 'mirror' shelf runs (6 aisles, 5-tile bays -> 4-tile = 8 m wide passages!).
  b.prop('shelf', 85, 19, 1, 22, { look: 'mirror', color: 0xf08fb2 });
  b.prop('shelf', 79, 23, 1, 22, { look: 'mirror', color: 0xfff3b0 });
  b.prop('shelf', 73, 19, 1, 22, { look: 'mirror', color: 0x9cd8e4 });
  b.prop('shelf', 67, 23, 1, 22, { look: 'mirror', color: 0xf08fb2 });
  b.prop('shelf', 61, 19, 1, 22, { look: 'mirror', color: 0xfff3b0 });
  b.prop('shelf', 55, 23, 1, 22, { look: 'mirror', color: 0x9cd8e4 });
  // Decorative glass dividers in dead-end corners (non-blocking path).
  b.prop('barrier', 87, 21, 2, 1, { look: 'glass' });
  b.prop('barrier', 81, 41, 2, 1, { look: 'glass' });
  b.prop('barrier', 75, 21, 2, 1, { look: 'glass' });
  b.prop('barrier', 69, 41, 2, 1, { look: 'glass' });
  b.prop('barrier', 63, 21, 2, 1, { look: 'glass' });
  b.pick('ammo', 81, 20);
  b.pick('plaster', 69, 43);

  b.waysign('hang', 83, 42, WEST, { text: 'EXIT' });
  b.waysign('neon', 74, 19, WEST, { wall: '-z', text: 'MIRRORS' });
  b.waysign('hang', 66, 39, WEST, { text: 'HAUNTED HOUSE' });
  b.waysign('hang', 53, 38, WEST, { text: 'HAUNTED HOUSE' });
  for (const [lx, lz] of [
    [87, 31],
    [81, 31],
    [75, 31],
    [69, 31],
    [63, 31],
    [57, 31],
    [53, 31],
  ])
    b.lamp(lx, lz);

  // ------------------------------------------------------------------
  // 5. Snoozle's Spooky Slumber — Haunted House (6.19 split, storey 1 & 2)
  // ------------------------------------------------------------------
  // Outer two-storey dark ride (wallH = 2 * STOREY = 8.4 m so storey 2 has ceiling).
  b.carve(16, 19, 50, 44, F.INTERIOR);
  b.carve(51, 30, 51, 33, F.INTERIOR); // doorway from Mirror House
  bldg(16, 18, 50, 18, 2 * STOREY);
  bldg(16, 45, 50, 45, 2 * STOREY);
  bldg(15, 19, 15, 38, 2 * STOREY);
  bldg(15, 43, 15, 44, 2 * STOREY);

  // Interior walls splitting ground hall (Crypt Exit Porch in south-east; west stairs up to Attic).
  bldg(30, 26, 31, 44, STOREY);
  bldg(38, 19, 39, 30, STOREY); // extra baffle on ground hall
  bldg(32, 35, 43, 36, STOREY);
  bldg(48, 35, 50, 36, STOREY); // leaves doorway x=44..47 open into Crypt Exit Porch!
  b.label('HAUNTED HOUSE', 47, 31, 12, ROSE, WEST);

  // Ground maintenance booth + Crypt Exit Porch switch (swB, storey 1, east ground hall).
  b.carve(45, 38, 49, 43, F.TILES);
  b.securityAlarm(40, 37, '+z');
  const swB = b.obj('lever', 47, 43, 'Crypt breaker');
  b.pick('ammo', 45, 43);
  b.waysign('neon', 32, 38, S, { wall: '-x', text: 'CRYPT SWITCH' });

  // Grand stairs up to storey 2 Attic Control Booth (2-tile wide run rising -z at x 19..21, z 36..39).
  b.stairs(19, 36, 21, 39, '-z', F.WOOD);
  b.waysign('hang', 24, 37, N, { text: 'ATTIC STAIRS' });
  b.waysign('hang', 24, 41, WEST, { text: 'STAFF DOOR' });

  b.level(2);
  b.carve(17, 20, 46, 35, F.WOOD);
  bldg(16, 19, 47, 19, STOREY);
  bldg(16, 36, 47, 36, STOREY);
  bldg(16, 20, 16, 35, STOREY);
  bldg(47, 20, 47, 35, STOREY);
  bldg(28, 20, 29, 30, STOREY); // Attic baffle wall
  bldg(36, 24, 37, 35, STOREY);
  // Second Haunted House maintenance doorway with security alarm on storey 2.
  b.securityAlarm(32, 20, '+z');
  const swA = b.obj('lever', 44, 22, 'Attic breaker');
  b.note(
    43,
    22,
    "Electrician's tag",
    'HAUNTED HOUSE BREAKER RULE: Attic Booth (upstairs) and Crypt Exit (east hall) MUST be pulled together to release backstage fire door.',
    'card',
  );
  b.pick('shotgun', 20, 22);
  b.pick('espresso', 45, 34);
  b.waysign('neon', 17, 24, E, { wall: '-x', text: 'ATTIC SWITCH' });
  b.lamp(24, 27);
  b.lamp(40, 27);
  b.level(1);

  for (const [lx, lz] of [
    [45, 25],
    [36, 25],
    [25, 25],
    [24, 41],
    [40, 41],
  ])
    b.lamp(lx, lz);

  const backstageDoor = b.door(15, 39, 15, 42, 'shutter', 'Backstage breakroom door');

  // ------------------------------------------------------------------
  // 6. Staff Breakroom (6.20 checkpoint safe room, storey 1)
  // ------------------------------------------------------------------
  b.carve(4, 37, 14, 45, F.SAFE);
  bldg(3, 36, 15, 36, STOREY);
  bldg(3, 46, 7, 46, STOREY);
  bldg(12, 46, 15, 46, STOREY);
  bldg(3, 37, 3, 45, STOREY);

  b.prop('desk', 5, 38, 2, 1);
  b.prop('counter', 9, 38, 3, 1, { color: 0xffd6e3 });
  b.note(
    7,
    38,
    'Staff Breakroom whiteboard',
    'NEXT WEEKEND: Sweet Dreams Night II. Parade Plaza sheep suits #1–#9 charged & lit. All 800 beds delivered to Nap Pavilion!',
    'whiteboard',
  );
  for (const [k, x, z] of [
    ['smg', 4, 40],
    ['shotgun', 4, 41],
    ['rifle', 4, 42],
    ['bubble', 4, 43],
    ['ammo', 5, 44],
    ['ammo', 6, 44],
    ['espresso', 12, 38],
    ['medkit', 13, 38],
    ['duck', 13, 44],
  ] as const)
    b.pick(k, x, z);

  b.label('STAFF BREAKROOM', 9, 41, 10, CREAM, S);
  b.lamp(9, 41);

  const corridorDoor = b.door(8, 46, 11, 46, 'shutter', 'Breakroom corridor door');
  const breakroomExit = b.obj('lever', 12, 45, 'Open the breakroom exit');

  // ------------------------------------------------------------------
  // 7. Backstage Wardrobe Corridor (6.21, storey 1)
  // ------------------------------------------------------------------
  b.carve(4, 47, 46, 75, F.CONCRETE);
  bldg(3, 47, 3, 76, STOREY);
  bldg(4, 76, 47, 76, STOREY);
  bldg(15, 47, 47, 47, STOREY);
  bldg(47, 48, 47, 61, STOREY);
  bldg(47, 68, 47, 75, STOREY);

  // Serpentine wardrobe bays forcing a clean ~150 m backstage sweep.
  bldg(15, 48, 16, 68, STOREY);
  bldg(28, 55, 29, 75, STOREY);
  bldg(40, 48, 41, 68, STOREY);

  b.prop('shelf', 6, 54, 1, 8, { color: 0xd8c6f0 });
  b.prop('shelf', 20, 52, 1, 10, { color: 0xffd6e3 });
  b.prop('shelf', 34, 58, 1, 10, { color: 0xfff3b0 });
  b.prop('crate', 10, 72, 2, 2);
  b.prop('crate', 35, 50, 2, 2);

  // Two backstage costume-bay security alarms (>= 15 tiles apart).
  b.securityAlarm(4, 62, '+x');
  b.securityAlarm(42, 54, '+x');

  b.label('WARDROBE', 22, 62, 12, PINK, E);
  clue(10, 50, S, 'bottle'); // Pell's Pillow Mist bottle backstage
  b.waysign('plate', 13, 75, E, { wall: '+z', text: 'DREAM WHEEL' });
  b.waysign('plate', 38, 48, E, { wall: '-z', text: 'DREAM WHEEL' });
  for (const [lx, lz] of [
    [9, 58],
    [22, 62],
    [35, 62],
    [44, 65],
  ])
    b.lamp(lx, lz);

  // ------------------------------------------------------------------
  // 8. Dream Wheel & Fog Terrace (6.22 ride, 6.23 valve, storey 1 & 2)
  // ------------------------------------------------------------------
  // Wide open plaza (no tall walls between x=66 and Tanker 13 at x=98 so apex sees Tanker 13 clearly!).
  b.carve(47, 50, 80, 78, F.CONCRETE);
  b.paint(48, 56, 66, 76, F.WOOD);
  bldg(47, 49, 80, 49, STOREY); // Low boundary wall north of deck (4.2 m; below apex y=23.2 m)

  // Dream Wheel (6x4 'pillar' with look: 'ferris', big: true) centred at tile (56, 66).
  b.prop('pillar', 53, 64, 6, 4, { look: 'ferris', big: true, color: 0xfff3b0 });
  const wheelSwitch = b.obj('lever', 56, 70, 'Start the Dream Wheel');
  b.note(
    53,
    70,
    'Dream Wheel operator log',
    '1:15 p.m. Sea fog rolling straight in off the freight siding. From the top gondola you can see Tanker 13 venting by the fog cannon—someone left a valve open.',
    'clipboard',
  );
  b.label('DREAM WHEEL', 56, 73, 14, CREAM, E);
  b.density(48, 58, 66, 76, 0.25);

  // Optional storey-2 viewing gantry beside the wheel.
  b.stairs(49, 53, 52, 55, '+x', F.WOOD);
  b.level(2);
  b.carve(53, 52, 59, 56, F.WOOD);
  b.pick('rifle', 56, 54);
  b.pick('ammo', 57, 54);
  b.level(1);

  // Fog Terrace (6.23): auxiliary fog cannon + main valve.
  b.prop('gen', 71, 63, 2, 2, { look: 'fogmachine' });
  const fogValve = b.obj('valve', 71, 66, 'Shut off the fog-cannon valve', 'leak');
  b.note(
    74,
    66,
    'Fog cannon valve tag',
    'DREAMWELL PROMO FOG CANNON #4. Auxiliary tap off Freight Siding. WARNING: Do not run unattended—will blanket midway and log flume.',
    'card',
  );
  b.label('FOG TERRACE', 72, 70, 12, SLATE, S);
  b.waysign('post', 64, 67, E, { text: 'FOG VALVE' });
  b.waysign('post', 74, 75, S, { text: 'LOG FLUME' });

  // Low fence separating Fog Terrace (x=80) from Freight Siding (x=81..117) so Tanker 13 is visible over it!
  fence(80, 50, 80, 78, 1.8);
  bldg(47, 79, 72, 79, 2.0);
  bldg(77, 79, 80, 79, 2.0);
  const flumeGate = b.door(73, 79, 76, 79, 'fence', 'Log-flume access gate');

  // ------------------------------------------------------------------
  // 9. Drained Log-Flume Trench (6.24, storey 0 + storey 1 rim catwalks)
  // ------------------------------------------------------------------
  // Stairs down from Fog Terrace (storey 1, z=79) into storey 0 concrete trough (z=83+).
  b.level(0);
  b.stairs(73, 80, 76, 82, '-z', F.CONCRETE);
  // Winding serpentine U-trough on storey 0 (~135 tiles = ~270 m):
  b.carve(10, 83, 78, 88, F.CONCRETE); // Westward leg 1
  b.carve(10, 89, 15, 102, F.CONCRETE); // South bend
  b.carve(10, 99, 74, 104, F.CONCRETE); // Eastward leg 2
  b.carve(69, 105, 74, 117, F.CONCRETE); // South bend 2
  b.carve(14, 113, 74, 118, F.CONCRETE); // Westward leg 3? No, keep exit east!
  // Let's make leg 3 turn back east cleanly: west at z 83..88 -> south at x 10..15 -> east at z 106..111 to x 78!
  // Wait: let's avoid dead ends by carving exact clean serpentine:
  // Fill back any extra from above and carve clean 2-leg + 3rd-leg U-bend:
  b.fill(10, 83, 78, 118);
  b.walls(10, 83, 78, 118, WALL.ROCK, STOREY + 0.5);
  b.carve(72, 83, 77, 94, F.CONCRETE); // Drop in from stairs
  b.carve(10, 90, 77, 94, F.CONCRETE); // Leg 1: west to x=10 (68 tiles)
  b.carve(10, 95, 15, 115, F.CONCRETE); // Bend south to z=115
  b.carve(10, 111, 78, 115, F.CONCRETE); // Leg 2: east to x=78 (68 tiles)

  // Stranded log boats in the dry concrete trough (cars 2x1 so 3 tiles stay clear around each).
  b.prop('car', 55, 92, 2, 1, { color: 0x8a5a3c });
  b.prop('car', 28, 91, 2, 1, { color: 0x2bb3c2 });
  b.prop('car', 24, 113, 2, 1, { color: 0xf08fb2 });
  b.prop('car', 56, 112, 2, 1, { color: 0x8a5a3c });
  b.pick('ammo', 12, 103);
  b.pick('plaster', 46, 113);
  b.note(
    72,
    85,
    'Log Flume notice',
    'LOG FLUME DRAINED FOR REPAIRS. Keep out of trough. (Why are park guests walking along the rim catwalks?)',
  );
  b.waysign('spray', 77, 86, WEST, { wall: '+x', text: 'MIDWAY' });
  b.waysign('spray', 10, 93, S, { wall: '-x', text: 'MIDWAY' });
  b.waysign('spray', 10, 114, E, { wall: '-x', text: 'CARNIVAL' });
  b.label('LOG FLUME', 44, 92, 14, TEAL, WEST);
  for (const [lx, lz] of [
    [60, 90.4],
    [34, 90.4],
    [10.4, 102],
    [32, 111.4],
    [60, 111.4],
  ])
    b.lamp(lx, lz);

  // Wooden exit stairs up to Midway Carnival (storey 0 -> storey 1, rising +x at x 79..81, z 111..114).
  b.stairs(79, 111, 81, 114, '+x', F.WOOD);

  // Overhead rim catwalks on storey 1 where sleepers drop/patrol along the canyon edges (connected from storey 0 at x 16..19).
  b.stairs(16, 96, 19, 98, '+x', F.WOOD);
  b.level(1);
  b.carve(20, 96, 68, 99, F.WOOD);
  b.density(20, 96, 68, 99, 1.8);

  // ------------------------------------------------------------------
  // 10. Midway Carnival & Strongman Brute (6.25, storey 1)
  // ------------------------------------------------------------------
  b.carve(82, 89, 118, 120, F.ASPHALT);
  bldg(81, 88, 118, 88, STOREY);
  bldg(81, 89, 81, 110, STOREY);
  bldg(81, 115, 81, 121, STOREY);
  bldg(81, 121, 119, 121, STOREY);
  bldg(119, 88, 119, 102, STOREY);
  bldg(119, 107, 119, 121, STOREY);

  // Carnival stall baffle guiding the player past the Strength-Tester Bell Tower.
  bldg(93, 96, 94, 120, STOREY);
  bldg(105, 89, 106, 113, STOREY);

  // Strength-Tester Bell Tower (1x1 'beacon' with look: 'highstriker') + carnival booths.
  b.prop('beacon', 100, 104, 1, 1, { look: 'highstriker' });
  b.note(
    102,
    104,
    'Strength-Tester banner',
    'TEST YOUR MIGHT! Ring the Snoozle Bell! Today\'s champion: "Big Stan" (Mallet weight: 40 lbs. Do NOT challenge while he is sleepwalking.)',
    'flyer',
  );
  b.prop('tent', 86, 92, 3, 2, { color: 0xf08fb2 });
  b.prop('tent', 109, 92, 3, 2, { color: 0xfff3b0 });
  b.prop('tent', 96, 115, 3, 2, { color: 0x2bb3c2 });
  b.prop('counter', 108, 116, 4, 1, { color: 0xffd6e3 });
  b.pick('ammo', 88, 96);
  b.pick('autoshotgun', 110, 96);
  b.pick('cocoa', 110, 115);

  b.label('MIDWAY CARNIVAL', 98, 98, 14, GOLD, E);
  b.waysign('board', 84, 112, E, { text: 'MIDWAY' });
  b.waysign('neon', 118, 101, S, { wall: '+x', text: 'NAP PAVILION' });
  for (const [lx, lz] of [
    [88, 100],
    [100, 96],
    [114, 112],
  ])
    b.lamp(lx, lz);

  const pavilionDoor = b.door(119, 103, 119, 106, 'shutter', 'Nap Pavilion entrance');

  // ------------------------------------------------------------------
  // 11. Nap Pavilion — 800 beds (6.26 quiet, storey 1 + mezzanine storey 2)
  // ------------------------------------------------------------------
  b.carve(120, 88, 156, 120, F.INTERIOR);
  bldg(120, 87, 148, 87, 2 * STOREY);
  bldg(153, 87, 157, 87, 2 * STOREY);
  bldg(157, 88, 157, 121, 2 * STOREY);
  bldg(120, 121, 157, 121, 2 * STOREY);

  b.label('NAP PAVILION', 124, 105, 15, PINK, E);
  b.note(
    122,
    102,
    'Nap Pavilion price list',
    'DREAMWELL NAP PAVILION — 800 Luxury Sleep Pods & Frames. $199/NIGHT. Complimentary Hush mist included. Wake-up service: TBD.',
    'card',
  );

  // Bed rows (1x2 'bed', look 'sleeper' / 'pod') across 4 bays with clean 2-tile aisles so players weave silently!
  bldg(129, 88, 129, 114, STOREY);
  bldg(138, 94, 138, 120, STOREY);
  bldg(147, 88, 147, 114, STOREY);
  for (const bx of [123, 126, 132, 135, 141, 144, 150, 153]) {
    for (const bz of [92, 97, 102, 108, 114]) {
      if (bx === 123 && bz === 102) continue; // keep entrance aisle open
      b.prop('bed', bx, bz, 1, 2, { look: (bx + bz) % 2 === 0 ? 'sleeper' : 'pod' });
      if ((bx + bz) % 3 === 0) b.deco('sleeper', bx + 0.5, bz + 1, { y: 0.85, rot: S });
    }
  }
  b.hide(126, 102, '+x');
  b.hide(141, 97, '-x');
  b.trail(122, 105, E);
  b.trail(134, 114, N);
  b.waysign('hang', 125, 92, E, { text: 'VIP SUITE' });
  b.waysign('hang', 134, 117, E, { text: 'VIP SUITE' });
  b.waysign('hang', 143, 91, E, { text: 'VIP SUITE' });
  b.waysign('hang', 150, 117, N, { text: 'VIP SUITE' });
  b.pick('bubble', 125, 94);
  b.pick('ammo', 134, 116);
  b.pick('plaster', 152, 94);
  b.density(120, 88, 156, 120, 1.35);

  // Optional storey-2 mezzanine walkway along the east & north walls of Nap Pavilion.
  b.stairs(154, 115, 156, 118, '-z', F.WOOD);
  b.level(2);
  b.carve(153, 89, 156, 114, F.WOOD);
  b.carve(134, 89, 152, 92, F.WOOD);
  b.pick('espresso', 140, 90);
  b.level(1);

  for (const [lx, lz] of [
    [126, 98],
    [138, 105],
    [150, 100],
    [137, 90],
  ])
    b.lamp(lx, lz);

  const vipDoor = b.door(149, 87, 152, 87, 'shutter', 'VIP suite door');

  // ------------------------------------------------------------------
  // 12. Nap Pavilion VIP Suite (6.27 checkpoint safe room, storey 1)
  // ------------------------------------------------------------------
  b.carve(145, 77, 156, 86, F.SAFE);
  bldg(144, 76, 148, 76, STOREY);
  bldg(153, 76, 157, 76, STOREY);
  bldg(144, 77, 144, 86, STOREY);
  bldg(157, 77, 157, 86, STOREY);

  b.prop('bed', 146, 80, 2, 2, { look: 'pod' });
  b.prop('desk', 153, 80, 2, 1);
  b.note(
    154,
    81,
    'VIP Suite guestbook',
    'VIP LOG: G. Pell (Founder) — 1:40 p.m. Checked 800 frames. Satisfactory. Board meeting 9:00? Walking to Cloud Monorail for Nine-Tier Tower.',
    'book',
  );
  for (const [k, x, z] of [
    ['smg', 146, 78],
    ['shotgun', 147, 78],
    ['rifle', 148, 78],
    ['bubble', 149, 78],
    ['ammo', 146, 85],
    ['ammo', 147, 85],
    ['espresso', 155, 78],
    ['medkit', 155, 84],
    ['duck', 154, 85],
  ] as const)
    b.pick(k, x, z);

  b.label('VIP SUITE', 150, 82, 11, CREAM, N);
  b.lamp(150, 82);

  const vipBalcony = b.door(149, 76, 152, 76, 'shutter', 'VIP balcony door');
  const vipExit = b.obj('lever', 153, 77, 'Open the VIP balcony door');

  // ------------------------------------------------------------------
  // 13. Parade Plaza — Counting Sheep (6.28 signature boss, storey 1)
  // ------------------------------------------------------------------
  b.carve(120, 48, 156, 75, F.CONCRETE);
  bldg(120, 47, 157, 47, STOREY);
  bldg(157, 48, 157, 75, STOREY);
  bldg(120, 76, 143, 76, STOREY);
  bldg(119, 48, 119, 59, STOREY);
  bldg(119, 64, 119, 75, STOREY);

  // Supply stand right outside VIP balcony door + Note #12.
  b.pick('ammo', 148, 74);
  b.pick('medkit', 150, 74);
  b.pick('medkit', 153, 74);
  b.note(
    147,
    74,
    'Parade Plaza schedule',
    'PARADE PLAZA: Counting Sheep rehearsal! Suit #1 leads, #2–#9 follow over the fence in order. Spotlights track active number ONLY!',
    'clipboard',
  );

  // Low jumping hurdle fence & float-barrier pillars (imperfect cover, generous 2+ tile gaps everywhere).
  b.prop('barrier', 133, 56, 3, 1, { color: 0xfff3b0 });
  b.prop('barrier', 141, 56, 3, 1, { color: 0xfff3b0 });
  b.prop('barrier', 124, 53, 1, 3, { color: 0xffd6e3 });
  b.prop('barrier', 150, 53, 1, 3, { color: 0xffd6e3 });
  b.prop('barrier', 124, 67, 1, 3, { color: 0x2bb3c2 });
  b.prop('barrier', 150, 67, 1, 3, { color: 0x2bb3c2 });
  b.label('PARADE PLAZA', 138, 62, 16, ROSE, WEST);
  b.density(120, 48, 156, 75, 0);

  const sidingGate = b.door(119, 60, 119, 63, 'fence', 'Freight siding gate');
  for (const [lx, lz] of [
    [125, 51],
    [151, 51],
    [125, 71],
    [151, 71],
  ])
    b.lamp(lx, lz);

  // ------------------------------------------------------------------
  // 14. Freight Siding — Tanker 13 & Coupling Pin (6.29, 6.30, storey 1)
  // ------------------------------------------------------------------
  b.carve(81, 49, 118, 86, F.CONCRETE);
  bldg(81, 48, 118, 48, STOREY);
  bldg(81, 87, 118, 87, STOREY);
  bldg(119, 44, 119, 47, STOREY);

  // Rail track running east along the siding + Tanker 13 (6x2) + Cloud Monorail shuttle (8x2) + fog cannon.
  b.rail(84, 67, 116, 67);
  b.prop('tank', 96, 66, 6, 2, { look: 'tanker13', color: 0xb9a6ee });
  b.prop('bus', 105, 66, 8, 2, { look: 'monorail', color: 0x2bb3c2 });
  b.prop('gen', 98, 69, 2, 2, { look: 'fogmachine' });

  b.note(
    95,
    69,
    'Tanker 13 waybill',
    'HUSH WORKS TANKER #13 — HX-9 CONCENTRATE. Capacity: 80% remaining. Diverted per G. Pell 02:10 coast freight to Snoozeland Siding. KEEP VALVES SEALED!',
    'clipboard',
  );

  // 3 valves along Tanker 13 & siding manifold (6.29 collect — spread across siding yard for stretch target).
  b.item('part', 'valves', 85, 52, 'Tanker 13 valve');
  b.item('part', 'valves', 99, 65, 'Tanker 13 valve');
  b.item('part', 'valves', 114, 82, 'Tanker 13 valve');

  // Winch rack & coupling pin (6.30 carry: ~50 m across the misty yard to Tanker 13's coupler!).
  b.prop('crate', 83, 82, 2, 2);
  b.item('part', 'coupling', 85, 84, 'coupling pin');
  b.prop('container', 90, 56, 6, 2, { color: 0x5d5c78 });
  b.prop('container', 106, 54, 6, 2, { color: 0x8f93a8 });
  b.prop('pallet', 84, 72, 2, 2);
  b.pick('ammo', 88, 82);
  b.pick('espresso', 95, 55);
  b.label('FREIGHT SIDING', 98, 76, 15, SLATE, E);
  b.waysign('plate', 118, 50, N, { wall: '+x', text: 'FREIGHT PIER' });

  // Pier gate at north-east corner of Freight Siding (x 119, z 41..44).
  b.carve(114, 41, 118, 48, F.CONCRETE);
  bldg(114, 40, 119, 40, STOREY);
  bldg(113, 41, 113, 47, STOREY);
  const pierGate = b.door(119, 41, 119, 44, 'fence', 'Pier gate');
  for (const [lx, lz] of [
    [86, 52],
    [112, 52],
    [86, 82],
    [112, 82],
  ])
    b.lamp(lx, lz);

  // ------------------------------------------------------------------
  // 15. Foggy Freight Pier Walk (6.31, storey 1 over F.WATER on storey 0)
  // ------------------------------------------------------------------
  // Runs east from x=120 to x=159 on coastal causeway, then straight out over open sea (F.WATER on storey 0)
  // from x=160 to x=275 (~156 tiles = ~312 m walk in heavy #cfd8e6 fog)!
  b.carve(120, 41, 159, 45, F.CONCRETE);
  bldg(120, 40, 159, 40, 2.0);
  bldg(120, 46, 159, 46, 2.0);
  b.carve(160, 41, 275, 45, F.WOOD);

  // Parallel North Service Catwalk (Lane B, x 218..256, z 35..37, connects to pier apron at x 253..256).
  b.carve(218, 35, 256, 37, F.WOOD);
  b.carve(253, 38, 256, 40, F.WOOD);

  // Yellow fog beacons every ~12 tiles along the pier + Pell's trail + way signs.
  for (let px = 132; px <= 268; px += 12) {
    b.lamp(px, 41.3);
    b.lamp(px, 44.7);
  }
  clue(180, 43, E, 'prints'); // Pell's bare+slipper footprints along the foggy pier
  clue(224, 43, E, 'slipper');
  b.waysign('road', 164, 43, E, { face: WEST, text: 'MONORAIL PIER', color: 0xffd43b });
  b.waysign('board', 268, 44, S, { text: 'TICKET BOOTH' });
  b.label('FREIGHT PIER', 200, 43, 16, SLATE, E);
  b.pick('ammo', 196, 42);
  b.pick('plaster', 236, 44);

  // ------------------------------------------------------------------
  // 16. Monorail Pier Ticket Booth (6.32 checkpoint safe room, storey 1)
  // ------------------------------------------------------------------
  // Sits on the south-east side of the pier approach (x 268..275, z 48..54, F.SAFE, sealed on storey 1).
  // Give the Ticket Booth a solid caisson on storey 0 beneath x 267..276, z 47..55.
  b.level(0);
  b.fill(267, 47, 276, 55);
  b.walls(267, 47, 276, 55, WALL.BUILDING, STOREY);
  // Sandy beach under the east end of the pier for Lane C Beach Stairs (storey 0, x 277..286, z 47..55).
  b.carve(277, 47, 286, 55, F.DIRT);
  b.stairs(278, 44, 280, 46, '-z', F.WOOD);

  b.level(1);
  b.carve(269, 46, 272, 46, F.WOOD); // short deck threshold into booth
  const pierBoothDoor = b.door(269, 47, 272, 47, 'fence', 'Monorail booth door');
  b.carve(268, 48, 275, 54, F.SAFE);
  bldg(267, 47, 268, 47, STOREY);
  bldg(273, 47, 276, 47, STOREY);
  bldg(267, 48, 267, 54, STOREY);
  bldg(276, 48, 276, 50, STOREY);
  bldg(276, 53, 276, 54, STOREY);
  bldg(267, 55, 276, 55, STOREY);

  b.prop('desk', 269, 53, 2, 1);
  b.note(
    271,
    53,
    'Station logbook',
    'CLOUD MONORAIL FREIGHT PIER. 1:55 p.m. Gentleman in one silk slipper boarded passenger shuttle to HQ. Freight car left on siding. Fog too thick to see end of pier.',
    'book',
  );
  for (const [k, x, z] of [
    ['smg', 268, 49],
    ['shotgun', 268, 50],
    ['rifle', 268, 51],
    ['bubble', 268, 52],
    ['ammo', 269, 54],
    ['ammo', 270, 54],
    ['duck', 273, 54],
    ['espresso', 274, 54],
    ['medkit', 274, 49],
  ] as const)
    b.pick(k, x, z);

  b.label('TICKET BOOTH', 271.5, 51, 9, CREAM, N);
  b.lamp(271.5, 51);

  const boothExit = b.obj('lever', 275, 50, 'Open the monorail platform gate');
  const boothPlatformDoor = b.door(276, 51, 276, 52, 'shutter', 'Monorail platform gate');
  b.carve(277, 47, 277, 52, F.CONCRETE); // exit walkway from east booth door onto station apron

  // ------------------------------------------------------------------
  // 17. Big Hold On: Freight Monorail Pier Apron (6.33, storey 1 & storey 2 escape)
  // ------------------------------------------------------------------
  // Apron: x 256..283, z 38..46 (F.CONCRETE, open air over F.WATER along z <= 37 and z >= 47 except booth & beach stairs!).
  b.carve(256, 38, 283, 46, F.CONCRETE);
  // Low imperfect cover on apron (never along the water edges z=38 or z=45 so Splash Cannon washes sleepers right off!).
  b.prop('crate', 263, 42, 1, 1, { color: 0xffd6e3 });
  b.prop('crate', 267, 40, 1, 1, { color: 0xfff3b0 });

  // Splash Cannon mounted at x=275, z=42, facing '-x' straight west down Lane A (z 41..45) & Lane B (z 35..37)!
  b.mount('splash', 275, 42, '-x');
  b.note(
    275,
    40,
    'Splash Cannon plaque',
    'SNOOZELAND FIRE CREW SPLASH CANNON. High-pressure sea-water jet (12 m/s). For pier fires & crowd clearance—DO NOT aim at pier staff over open water!',
    'card',
  );

  // Lane C Beach Stairs gate at x=278..280, z=43 (top of stairs climbing -z from storey 0 beach).
  const beachStairsGate = b.door(278, 43, 280, 43, 'fence', 'Beach stairs gate');

  // Monorail Charger Console + Big Hold On Supply Stand (all within 6 tiles of charger so kept!).
  const charger = b.obj('terminal', 279, 40, 'Charge the freight monorail');
  for (const [k, x, z] of [
    ['medkit', 277, 39],
    ['medkit', 278, 39],
    ['medkit', 280, 39],
    ['medkit', 281, 39],
    ['ammo', 277, 41],
    ['ammo', 278, 41],
    ['duck', 280, 41],
    ['firebomb', 281, 41],
    ['espresso', 282, 40],
    ['espresso', 282, 41],
  ] as const)
    b.pick(k, x, z);

  b.label('MAIN PIER (A)', 246, 43, 12, GOLD, WEST);
  b.label('CATWALK (B)', 246, 36, 11, GOLD, WEST);
  b.label('BEACH STAIRS (C)', 279, 45, 10, RED, N);
  b.density(256, 38, 283, 46, 0);

  // Boarding stairs up to Cloud Monorail Platform (storey 2, rising +x at x 284..286, z 39..42).
  b.stairs(284, 39, 286, 42, '+x', F.CONCRETE);
  b.level(2);
  b.carve(287, 35, 298, 45, F.CONCRETE);
  b.deco('canopy', 288, 35, { x1: 297, z1: 45, y: 4.0, color: 0x2bb3c2 });
  b.deco('truss', 289, 36, { x1: 296, z1: 44, y: 3.6, color: 0xcfd8e6 });

  // Cloud Monorail + Tanker 13 coupled on the elevated guideway beside the platform!
  b.prop('bus', 290, 35, 8, 2, { look: 'monorail', color: 0x2bb3c2 });
  b.prop('tank', 283, 35, 6, 2, { look: 'tanker13', color: 0xb9a6ee });

  // Escape car interior (F.SAFE, sealed on storey 2 behind monoDoor).
  b.carve(292, 39, 297, 42, F.SAFE);
  bldg(291, 38, 298, 38, STOREY);
  bldg(291, 43, 298, 43, STOREY);
  bldg(298, 39, 298, 42, STOREY);
  const monoDoor = b.door(291, 39, 291, 42, 'shutter', 'Monorail doors');
  b.label('CLOUD MONORAIL', 294, 41, 10, PINK, WEST);
  b.density(287, 35, 298, 45, 0);
  b.level(1);

  // ------------------------------------------------------------------
  // 18. Burst Rooms & Look-Alike Doors (docs/burst-rooms.html)
  // ------------------------------------------------------------------
  // Main Street shop pockets (north wall, z 1..3, >= 13 tiles from safe rooms & holdouts).
  bldg(48, 0, 54, 0, STOREY);
  bldg(48, 1, 48, 3, STOREY);
  bldg(54, 1, 54, 3, STOREY);
  bldg(48, 3, 54, 3, STOREY);
  b.burstRoom(R(49, 1, 53, 2), R(50, 3, 51, 3), '+z', {
    trigger: 'behind',
    size: 16,
    special: 'leaper',
  });
  b.fakeDoor(22, 3, 23, 3, '+z');
  b.fakeDoor(84, 3, 85, 3, '+z');

  // Backstage wardrobe pocket (north wall, z 47, >= 13 tiles from Breakroom door x=8..11 & Dream Wheel).
  bldg(31, 43, 37, 43, STOREY);
  bldg(31, 44, 31, 46, STOREY);
  bldg(37, 44, 37, 46, STOREY);
  b.burstRoom(R(32, 44, 36, 46), R(33, 47, 34, 47), '+z', { trigger: 'fuse', size: 12 });
  b.fakeDoor(22, 47, 23, 47, '+z');

  // Midway pocket (south wall, z 121).
  bldg(96, 122, 102, 125, STOREY);
  b.burstRoom(R(97, 122, 101, 123), R(98, 121, 99, 121), '-z', {
    trigger: 'either',
    size: 16,
    special: 'charger',
  });
  b.fakeDoor(86, 121, 87, 121, '-z');

  // Untouched park gaps (uncarved on storey 0 and untouched on storey 1, excluding log-flume canyon walls)
  // drop to low 1.4 m coastal scrub rather than sitting at y = 4.200 m on the storey-1 floor plane.
  b.level(0);
  for (let z = 3; z < 124; z++)
    for (let x = 0; x < 160; x++) {
      if (x >= 10 && x <= 78 && z >= 83 && z <= 118) continue;
      const i0 = z * W + x,
        i1 = W * H + i0;
      if (b.floor[i0] === F.NONE && !b.propCell[i0] && b.floor[i1] === F.NONE && b.wallH[i1] === 0)
        b.walls(x, z, x, z, WALL.HEDGE, 1.4);
    }
  b.level(1);

  // ------------------------------------------------------------------
  // 19. Quest Steps (19 main steps + 4 "b" safe-room exits = 23 steps)
  // ------------------------------------------------------------------
  // 6.15b
  b.use(turnstileBox, {
    objective: 'Feed a token to the turnstiles',
    opens: [turnstiles],
    radio: [
      ['Nori', 'Turnstiles take staff tokens. Same ones we pulled off the boardwalk kiosks.'],
      ['Pip', 'Entering Snoozeland! All rides operational, zero safety inspectors.'],
      ['Mochi', 'Doors open, team! Find that freight siding!'],
    ],
  });
  // 6.16
  b.reach(R(105, 17, 115, 20, 1), {
    objective: 'Walk down Snoozeland Main Street',
    radio: [
      ['Taro', 'Look at the big Snoozle statues. Every child in Mallow Bay has a photo under one.'],
      [
        'Wren',
        "The fog's coming ashore faster now. Something on the park side is still venting HX-9.",
      ],
      ['Pip', 'Hear that organ music? The carousel is still running!'],
      ['Mochi', 'Straight down Main Street to the plaza! Watch those shop alarms!'],
    ],
  });
  // 6.17
  b.use(carouselLever, {
    objective: 'Run the carousel to drop the bridge',
    horde: true,
    hold: 60,
    cue: 'carousel',
    opens: [drawbridge],
    radio: [
      [
        'Dot',
        "Oh, I hear that carousel on the radio! Every sleeper in the park'll dance right to it!",
      ],
      ['Pip', 'Boss fight? No—carousel horde! Grab the bandstand!'],
      ['Mochi', 'Sixty seconds of carnival music! Keep moving round the ring!'],
    ],
  });
  // 6.18
  b.reach(R(52, 29, 55, 34, 1), {
    objective: 'Find a way through the Mirror House',
    radio: [
      ['Pip', 'Mirror House! Which gap is real and which one is just my handsome reflection?!'],
      ['Nori', 'Look at the floor scuffs, not the glass. Shooters watch your corners.'],
      ['Taro', 'Careful—a Tooth Fairy came straight out of nowhere around that mirror.'],
    ],
  });
  // 6.19
  b.split(swA, swB, {
    objective: 'Throw both Haunted House switches',
    opens: [backstageDoor],
    radio: [
      [
        'Nori',
        "Panel note: 'Backstage fire door requires Attic and Crypt breakers pulled together.'",
      ],
      ['Mochi', 'Split two and two! Two upstairs to the attic, two east to the crypt! On three!'],
      ['Pip', 'Co-op haunted house! Nobody get grabbed in the dark!'],
    ],
  });
  // 6.20
  b.gather(R(4, 37, 14, 45, 1), {
    objective: 'Regroup in the staff breakroom',
    checkpoint: true,
    closes: [backstageDoor],
    radio: [
      ['Mochi', 'Staff breakroom! Red door! Everybody catch your breath!'],
      ['Nori', "Shift board: 'Parade Plaza sheep suits—check batteries in numbers 1 through 9.'"],
      [
        'Dot',
        "That big wheel's still turning out there. High enough to see over the fog, sweet peas.",
      ],
    ],
  });
  // 6.20b
  b.use(breakroomExit, {
    objective: 'Open the breakroom exit',
    opens: [corridorDoor],
    radio: [
      ['Taro', 'Out through the costume corridor. Keep your eyes open for those little thieves.'],
      ['Pip', 'Costume racks mean Loot Goblins. Reload first!'],
    ],
  });
  // 6.21
  b.reach(R(48, 63, 52, 71, 1), {
    objective: 'Take the staff path to the wheel',
    radio: [
      ['Nori', 'Hundreds of sheep masks on racks. What were they planning for next weekend?'],
      ['Mochi', "Straight to the Ferris wheel base! Let's get eyes over this fog!"],
    ],
  });
  // 6.22
  b.ride(wheelSwitch, {
    objective: 'Ride the Ferris wheel over the fog',
    horde: true,
    hold: 60,
    cue: 'ferris',
    ride: { at: [56, 66, 1], r: 8.5, hubY: 14.7, face: '+x' },
    area: R(53, 69, 59, 73, 1),
    opens: [], // Fog terrace is open right beside wheel; valve opens flumeGate!
    radio: [
      ['Pip', 'Sniper Ferris wheel!! I can see the whole map from up here!'],
      ['Mochi', 'Keep covering the deck till the wheel sets us down! Next stop, that fog cannon!'],
    ],
    rideCue: [
      ['Taro', 'Look out east from the top! There—on the freight siding! A lavender tanker!'],
      [
        'Wren',
        "That's Tanker 13! And it's hooked up to a fog cannon! That's why the sea fog came ashore!",
      ],
    ],
  });
  // 6.23
  b.use(fogValve, {
    objective: 'Shut off the fog-cannon valve',
    opens: [flumeGate],
    radio: [
      ['Nori', 'Main feeder valve from the siding. Shutting it cuts the mist on the midway.'],
      [
        'Wren',
        "The tank car itself is still leaking. You'll have to close all three valves on Tanker 13.",
      ],
      ['Mochi', "Valve's shut! Down into the log-flume trench!"],
    ],
  });
  // 6.24
  b.reach(R(82, 110, 86, 115, 1), {
    objective: 'Follow the drained log-flume trench',
    radio: [
      ['Pip', "They're dropping in from above! Watch the walls!"],
      ['Taro', 'Narrow trough, no room to dawdle. Keep moving up to the carnival stairs.'],
      ['Mochi', 'Climb out by the midway booths! Keep your heads up!'],
    ],
  });
  // 6.25
  b.reach(R(115, 102, 118, 107, 1), {
    objective: 'Get past the Strongman',
    brute: true,
    opens: [pavilionDoor],
    radio: [
      [
        'Pip',
        "Dude with a giant carnival mallet by the bell tower! High Score! Don't let him ring us!",
      ],
      ['Mochi', 'He swings wide—keep space between the booths and focus him down!'],
      ['Nori', "Sign over the big building behind him: 'Grand Opening: Dreamwell Nap Pavilion.'"],
    ],
  });
  // 6.26
  b.quiet(R(148, 88, 153, 91, 1), {
    objective: 'Slip through the Nap Pavilion',
    opens: [vipDoor],
    radio: [
      [
        'Nori',
        'Four hundred beds from Monday, four hundred from Tuesday. Here are all eight hundred.',
      ],
      ['Nori', "Price list on the pillar: '$199 per night.' Nothing about how you wake up."],
      ['Taro', 'Hush now. Blades or bubbles if they stir, or the whole room wakes up at once.'],
      [
        'Pip',
        'Stealth level with eight hundred sleeping zombies. Definitely not holding my breath.',
      ],
    ],
  });
  // 6.27
  b.gather(R(145, 77, 156, 86, 1), {
    objective: 'Get inside the VIP suite',
    checkpoint: true,
    closes: [vipDoor],
    radio: [
      ['Mochi', 'VIP Suite! Red door! Get in and shut it behind us!'],
      [
        'Nori',
        "Guestbook: 'G. Pell — 800 beds ready. Taking Monorail to Nine-Tier Tower for 9:00.'",
      ],
      ['Dot', "Well, he's still ahead of us, sweet peas. Rest up—something's jumping outside."],
    ],
  });
  // 6.27b
  b.use(vipExit, {
    objective: 'Open the VIP balcony door',
    opens: [vipBalcony],
    radio: [
      ['Taro', 'Supplies right by the rail. Take a good look at the plaza before we step in.'],
      ['Pip', 'Wait... are those guys in sheep suits jumping a FENCE?!'],
    ],
  });
  // 6.28
  b.reach(R(120, 59, 123, 64, 1), {
    objective: 'Defeat Counting Sheep in the plaza',
    boss: 'sheep',
    bossAt: [138, 61, 1],
    bossSpots: [
      [138, 52, 1],
      [145, 54, 1],
      [148, 60, 1],
      [146, 67, 1],
      [140, 70, 1],
      [132, 69, 1],
      [128, 63, 1],
      [129, 56, 1],
      [133, 52, 1],
    ],
    bossOpens: [sidingGate],
    radio: [
      ['Wren', "Those are the Snoozeland parade mascots—Dreamwell's literal counting sheep."],
      ['Pip', 'Nine guys in sheep suits jumping a fence! Flock Party! Hit the glowing number!'],
      ['Nori', 'Only the lit number takes real damage! Call your target—the rest shrug off bombs.'],
      ['Mochi', "Three left and they're charging! Don't get pinned against the fence!"],
    ],
  });
  // 6.29
  b.collect('valves', {
    objective: "Shut Tanker 13's three valves",
    radio: [
      [
        'Nori',
        'Tanker 13, gauge at eighty percent! Shut all three valves before we lose any more!',
      ],
      ['Wren', "Eighty percent! Thank goodness—that's enough to make Rise for the whole valley!"],
      [
        'Wren',
        'Couple it to the monorail and bring it to Dreamwell HQ—the pink tower past the pier!',
      ],
      ['Mochi', "Three valves, let's seal her tight!"],
    ],
  });
  // 6.30
  b.carry('coupling', R(101, 64, 105, 69, 1), {
    objective: 'Carry the coupling pin to Tanker 13',
    opens: [pierGate],
    radio: [
      ['Dot', "That coupling pin's solid steel, sweet pea. One carries, three cover!"],
      ['Pip', 'Heavy parcel delivery! Sidearm only—watch my back!'],
      ['Mochi', "Pin's in! Tanker 13 is hitched! Follow the monorail down the pier!"],
    ],
  });
  // 6.31
  b.reach(R(264, 41, 268, 45, 1), {
    objective: 'Walk the pier to the monorail booth',
    opens: [pierBoothDoor],
    radio: [
      ['Taro', 'Can barely see three lamp posts ahead now. Stick together by the yellow beacons.'],
      [
        'Wren',
        "See that faint pink glow way out in the mist? That's Dreamwell HQ—Nine-Tier Tower.",
      ],
      [
        'Wren',
        "My synthesiser's on the lab floor. Bring Tanker 13 there, and I'll send the formula!",
      ],
      ['Dot', "Keep moving down that pier, sweet peas. Ticket booth's just ahead!"],
    ],
  });
  // 6.32
  b.gather(R(268, 48, 275, 54, 1), {
    objective: 'Shelter in the monorail ticket booth',
    checkpoint: true,
    closes: [pierBoothDoor],
    radio: [
      ['Mochi', 'Ticket booth! Red door! Last stop before we ride out of this fog!'],
      [
        'Nori',
        "Station note: 'Freight monorail requires 150 s rapid charge to haul loaded tanker.'",
      ],
      [
        'Okafor',
        "Sixty-one are settled and safe here. Hold that pier, team—don't forget my helicopter.",
      ],
    ],
  });
  // 6.32b
  b.use(boothExit, {
    objective: 'Open the monorail platform gate',
    opens: [boothPlatformDoor, beachStairsGate],
    radio: [
      ['Pip', 'Is that a giant firehose turret on the pier? Splash Cannon!'],
      ['Taro', "Mind those stairs coming up from the beach behind it. That's our blind side."],
    ],
  });
  // 6.33
  b.use(charger, {
    objective: 'Charge the freight monorail',
    hold: 150,
    big: true,
    horde: true,
    cue: 'monorail',
    at: [275, 42, 1],
    lanes: {
      A: [R(222, 41, 244, 45, 1)],
      B: [R(222, 35, 246, 37, 1)],
      C: [R(277, 48, 285, 54, 0)],
    },
    holdScript: [
      { kind: 'wave', secs: 35, lanes: ['A'], msg: 'Here they come out of the fog! Main pier!' },
      { kind: 'breather', secs: 10, msg: 'Breather! Reload and patch up!' },
      {
        kind: 'wave',
        secs: 35,
        lanes: ['A', 'B'],
        specials: 2,
        msg: 'Both pier lanes! Watch the beach stairs!',
      },
      { kind: 'brute', secs: 25, push: ['C'], msg: 'A Brute up the beach stairs! Turn round!' },
      { kind: 'breather', secs: 10, msg: 'Breather! Nearly charged!' },
      { kind: 'final', secs: 35, lanes: ['A', 'B'], msg: 'Final surge! Hold the pier!' },
    ],
    opens: [monoDoor],
    radio: [
      [
        'Dot',
        "Charger's roaring like a ferry horn! Get on that water cannon and wash them off the pier!",
      ],
      ['Pip', 'Zero damage, maximum knockback! Environmental kills! Best turret yet!'],
      ['Nori', 'Cannon covers the pier and catwalk, NOT the beach stairs behind us. Watch lane C!'],
      ['Mochi', 'Two and a half minutes till full charge! Hold the apron!'],
    ],
  });
  // 6.34
  b.gather(R(292, 39, 297, 42, 2), {
    objective: 'Board the freight monorail!',
    closes: [monoDoor],
    radio: [
      ['Mochi', 'Charge at 100%! Up the ramp, onto the monorail! Express delivery to HQ!'],
      [
        'Dot',
        'I see the train moving on the skyline, sweet peas! Radio stays hot—go get that formula!',
      ],
      [
        'Wren',
        'Nine-Tier Tower is right ahead in the mist. Bring Tanker 13 into the freight lift!',
      ],
      ['Pip', "Next stop: Dreamwell HQ! And we're bringing a whole tank car!"],
      ['Taro', 'Into the pink tower, then. Steady as she goes.'],
    ],
  });

  return b.done({
    id: META.id,
    title: META.title,
    subtitle: META.subtitle,
    intro: INTRO,
    theme: THEME,
  });
}
