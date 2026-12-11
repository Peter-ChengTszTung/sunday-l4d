// Chapter 6, part 2: "Daydream" — Snoozeland, 2:15 p.m. sea fog rolling ashore.
// Brief: docs/campaign2.md, "Part 2: Snoozeland" (steps 6.15b to 6.34).
// Look: docs/ch6-look-spec.md. Contract: docs/ch6-contract.md. Floorplan: docs/ch6b-floorplan.html.
//
// Three storeys (504 x 184 x 3):
//   - Storey 0: Solid 4.2 m park plinth (x <= 347), Carousel ornamental moat, drained curving log-flume trench,
//               Parade Plaza under-stage pit, Ticket Booth sea caisson, Lane C sandy beach shoal, and open bay (F.WATER).
//   - Storey 1: Snoozeland Ticket Hall (1:1 ch6a match), pastel Main Street (shops both sides), Carousel Plaza,
//               5-chamber branching Mirror House, Haunted House ground floor, Staff Breakroom (CP1, S glass -> Dream Wheel),
//               indoor Backstage Wardrobe, outdoor Dream Wheel Plaza, gated Fog Terrace, overhanging Log-Flume drop-rims,
//               Midway Carnival (Strongman Brute), cavernous 140-bed Nap Pavilion (quiet), VIP Suite (CP2), octagonal
//               Parade Plaza (Counting Sheep + hurdle), Freight Siding (Tanker 13), 110-tile damp-plank Freight Pier,
//               Monorail Pier Ticket Booth (CP3), and Big Hold On Station Apron (Splash Cannon + Lanes A/B/C).
//   - Storey 2: Outdoor Carousel Bandstand Gazebo, Haunted House Attic Control Booth (swA), full entry->exit Nap Pavilion
//               Mezzanine Gallery overlooking the 140-bed atrium well, and grounded Cloud Monorail Station + Tanker 13.
import { LevelBuilder, F, WALL, hash2, type Rect, type Theme } from '../level';
import { MapLayout } from '../layout';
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
  SLATE = '#cfd8e6',
  LAV = '#b9a6ee';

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
  const W = 504,
    H = 184;
  const b = new LevelBuilder(W, H, 3);
  const lay = new MapLayout(b);

  const R = (x0: number, z0: number, x1: number, z1: number, lv?: number): Rect =>
    lv !== undefined ? { x0, z0, x1, z1, lv } : { x0, z0, x1, z1 };
  const bldg = (x0: number, z0: number, x1: number, z1: number, h: number) => {
    b.fill(x0, z0, x1, z1);
    b.walls(x0, z0, x1, z1, WALL.BUILDING, h);
  };
  const wallBox = (x0: number, z0: number, x1: number, z1: number, h: number) => {
    bldg(x0, z0, x1, z0, h);
    bldg(x0, z1, x1, z1, h);
    bldg(x0, z0, x0, z1, h);
    bldg(x1, z0, x1, z1, h);
  };
  const fence = (x0: number, z0: number, x1: number, z1: number, h = 2.0) => {
    b.fill(x0, z0, x1, z1);
    b.walls(x0, z0, x1, z1, WALL.FENCE, h);
  };
  const car = (x: number, z: number, w: number, d: number, k: number, rot?: number) => {
    const col = CARS[k % CARS.length];
    return b.prop('car', x, z, w, d, {
      color: col,
      look: 'car_kit',
      skin: { body: col },
      ...(rot !== undefined ? { rot } : {}),
    });
  };
  const clue = (x: number, z: number, rot: number, text: string, y?: number) =>
    b.deco('trail', x, z, { rot, text, y });
  const lightbox = (
    x: number,
    z: number,
    rot: number,
    text: string,
    o: { w: number; h: number; y: number; color: number; color2: number },
  ) => b.deco('lightbox', x, z, { rot, text, ...o });

  // =========================================================================
  // 0. STOREY 0 — HEADLAND PLINTH, OPEN BAY, MOAT, LOG-FLUME TRENCH, PIT & BEACH
  // =========================================================================
  b.level(0);
  // Continuous coastal headland plinth ending flush at x = 347 seawall.
  b.walls(0, 0, 347, 176, WALL.ROCK, STOREY);
  // Open bay east (x >= 348, facing pink Nine-Tier Tower) and south surf (z >= 177).
  b.carve(348, 0, W - 1, H - 1, F.WATER);
  b.carve(0, 177, 347, H - 1, F.WATER);

  // North park boundary treeline strictly confined to z = 0..2 (never near shops or buildings).
  b.walls(0, 0, 347, 2, WALL.HEDGE, STOREY + 4.8);
  for (let x = 0; x < 348; x += 5)
    b.walls(x, 0, Math.min(347, x + 2), 1, WALL.HEDGE, STOREY + 4.6 + hash2(x, 11) * 2.4);

  // Carousel Ornamental Moat (x 169..171, z 68..105 — real water channel under drawbridge).
  b.carve(169, 68, 171, 105, F.WATER);

  // Drained Log-Flume Concrete Canyon (6.24, lv 0 — organic curving S-bend).
  b.carve(251, 83, 256, 110, F.CONCRETE); // Leg 1 south
  b.carve(216, 107, 256, 113, F.CONCRETE); // Bend 1 west under canyon bluff
  b.carve(216, 113, 221, 154, F.CONCRETE); // Leg 2 south waterfall chute
  b.carve(216, 150, 254, 156, F.CONCRETE); // Bend 2 east splashdown basin
  // Entry stairs descending +z from Fog Terrace landing (climbs -z onto lv 1 at z=79).
  b.stairs(252, 80, 255, 82, '-z', F.CONCRETE);
  // Exit stairs climbing +x out of splashdown basin onto Midway apron (x=258).
  b.stairs(255, 151, 257, 154, '+x', F.CONCRETE);
  // Stranded fibreglass log boats & canyon props for tight shotgun cover in the trench.
  for (const [bx, bz, w, d, col] of [
    [253, 94, 1, 2, 0x8a5a3c],
    [238, 109, 2, 1, 0x8a5a3c],
    [218, 124, 1, 2, 0x8a5a3c],
    [230, 152, 2, 1, 0x8a5a3c],
  ] as const)
    b.prop('tank', bx, bz, w, d, { look: 'logs', color: col });
  for (const [bx, bz, w, d, col] of [
    [252, 104, 1, 2, 0x7c4e32],
    [224, 110, 2, 1, 0x7c4e32],
    [219, 138, 1, 2, 0x7c4e32],
    [244, 153, 2, 1, 0x7c4e32],
  ] as const)
    b.prop('rock', bx, bz, w, d, { color: col });
  for (const [px, pz] of [
    [255, 89],
    [251, 99],
    [244, 112],
    [231, 108],
    [217, 118],
    [220, 132],
    [217, 146],
    [237, 155],
  ])
    b.prop('barrel', px, pz, 1, 1, { color: 0x2bb3c2 });
  b.pick('ammo', 240, 108);
  b.pick('plaster', 217, 130);
  b.pick('shotgun', 226, 155);
  b.pick('rattle', 246, 151);
  b.waysign('spray', 251, 113, WEST, { wall: '+z', text: 'LOG FLUME', color: 0x2bb3c2 });
  b.waysign('post', 251, 152, E, { text: 'MIDWAY', color: 0xffd43b });
  b.trail(218, 134, S);
  b.label('LOG FLUME', 236, 110, 14, TEAL, WEST);
  for (const [lx, lz] of [
    [253.5, 88],
    [253.5, 101],
    [242, 110],
    [226, 110],
    [218.5, 122],
    [218.5, 138],
    [228, 153],
    [246, 153],
  ])
    b.lamp(lx, lz);

  // Parade Plaza Under-Stage Pit (optional loot/flank loop on lv 0, strictly south of bossSpots z <= 97).
  b.carve(303, 100, 313, 105, F.CONCRETE);
  b.stairs(300, 101, 302, 103, '-x', F.CONCRETE);
  b.stairs(314, 101, 316, 103, '+x', F.CONCRETE);
  b.prop('bench', 305, 103, 2, 1, { color: 0x54506e });
  b.prop('barrel', 310, 101, 1, 1, { color: 0xf08fb2 });
  b.prop('barrel', 308, 104, 1, 1, { color: 0xffd43b });
  b.pick('ammo', 308, 102);
  b.pick('medkit', 311, 104);
  b.lamp(305, 101.5);
  b.lamp(311, 103.5);

  // Solid caisson under Monorail Pier Ticket Booth (CP3) + Lane C Sandy Beach Shoal (6.33).
  bldg(461, 59, 469, 67, STOREY);
  b.carve(467, 68, 478, 75, F.DIRT);
  b.stairs(470, 65, 472, 67, '-z', F.CONCRETE);
  b.prop('rock', 468, 73, 2, 1, { color: 0x6b6e7a });
  b.prop('barrel', 475, 72, 1, 1, { color: 0xff5a5a });
  b.prop('rock', 476, 69, 1, 1, { color: 0x8f7a6e });
  b.lamp(471, 70);
  b.lamp(475, 71);

  // =========================================================================
  // 1. STOREY 1 — SNOOZELAND PARK DECK, SAFE ROOMS & FREIGHT MONORAIL PIER
  // =========================================================================
  b.level(1);

  // --- 1A. Snoozeland Ticket Hall (6.15b Start Safe Room — 1:1 ch6a match!) ---
  wallBox(1, 81, 12, 92, STOREY);
  lay.zone('ticket_hall', {
    x: 2,
    z: 82,
    w: 10,
    d: 10,
    lv: 1,
    floor: F.SAFE,
    dressing: 'transit',
  });
  // East 4-tile turnstiles + flanking glass windows opening onto Main Street (+x).
  b.carve(12, 83, 12, 90, F.SAFE);
  b.prop('barrier', 12, 83, 1, 2, { look: 'glass' });
  b.prop('barrier', 12, 89, 1, 2, { look: 'glass' });
  const turnstiles = b.door(12, 85, 12, 88, 'fence', 'Snoozeland turnstiles');
  const turnstileBox = b.obj('terminal', 11, 86, 'Feed a token to the turnstiles');
  // Matching interior layout to ch6a end room (relative offsets identical).
  b.prop('counter', 3, 86, 2, 1, { color: 0xffd6e3 });
  b.prop('bench', 7, 90, 2, 1, { color: 0xfff3b0 });
  b.prop('shelf', 3, 82, 2, 1, { color: 0x2bb3c2 });
  b.start([
    [5.5, 85.5],
    [6.5, 85.5],
    [5.5, 87.5],
    [6.5, 87.5],
  ]);
  for (const [k, x, z] of [
    ['smg', 3, 84],
    ['shotgun', 4, 84],
    ['rifle', 5, 84],
    ['bubble', 6, 84],
    ['bat', 7, 83],
    ['machete', 8, 83],
    ['ammo', 3, 90],
    ['ammo', 4, 90],
    ['duck', 5, 90],
    ['espresso', 9, 83],
    ['espresso', 10, 83],
    ['medkit', 9, 89],
    ['medkit', 10, 89],
    ['plaster', 10, 90],
  ] as const)
    b.pick(k, x, z);
  b.label('SNOOZELAND TICKET HALL', 6.5, 86.5, 11, ROSE, E);
  lightbox(11.9, 86.5, WEST, 'SNOOZELAND', {
    w: 6.0,
    h: 0.9,
    y: 3.1,
    color: 0xffd6e3,
    color2: 0x2b2540,
  });
  b.lamp(5, 84);
  b.lamp(5, 89);
  b.lamp(9.5, 86.5);

  // --- 1B. Snoozeland Main Street (6.16 — pastel shops on BOTH sides, 3 Snoozle statues) ---
  lay.zone('main_street', {
    x: 13,
    z: 78,
    w: 124,
    d: 18,
    lv: 1,
    floor: F.ASPHALT,
    dressing: 'boardwalk',
  });
  b.paint(13, 78, 136, 79, F.SIDEWALK);
  b.paint(13, 94, 136, 95, F.SIDEWALK);

  // Continuous 7.0 m pastel shopfront facades north (z=77) & south (z=96) of Main Street.
  bldg(13, 70, 136, 77, 7.0);
  bldg(13, 96, 136, 103, 7.0);

  // North Walk-in Shops: Cotton Candy (A1), Snooze Plushies, Waffle House
  lay.zone('cotton_candy', {
    x: 26,
    z: 71,
    w: 13,
    d: 6,
    lv: 1,
    floor: F.TILES,
    area: 'boardwalk_shop',
    dressing: 'boardwalk',
  });
  b.carve(30, 77, 33, 77, F.TILES);
  b.prop('counter', 27, 71, 3, 1, { look: 'counter_kit', skin: { body: 0xffd6e3 } });
  b.prop('shelf', 35, 71, 3, 1, { look: 'shelf_kit', skin: { frame: 0xf08fb2 } });
  b.prop('bench', 27, 75, 2, 1, { color: 0xfff3b0 });
  b.securityAlarm(30, 77, '+x'); // A1: cross-jamb on west jamb (29,77), zero street spill!
  b.pick('ammo', 36, 73);
  b.pick('vitamins', 37, 73);
  b.label('COTTON CANDY', 32, 73.5, 10, PINK, S);
  b.lamp(32, 73.5);

  const snoozePlushies = lay.zone('snooze_plushies', {
    x: 62,
    z: 71,
    w: 13,
    d: 6,
    lv: 1,
    floor: F.TILES,
    area: 'boardwalk_shop',
    dressing: 'boardwalk',
  });
  b.carve(66, 77, 69, 77, F.TILES);
  b.prop('counter', 63, 71, 3, 1, { look: 'counter_kit', skin: { body: 0xb9a6ee } });
  b.prop('shelf', 70, 71, 3, 1, { look: 'shelf_kit', skin: { frame: 0x2bb3c2 } });
  b.prop('desk', 63, 74, 2, 1, { look: 'table', color: 0xffd6e3 });
  lay.furnish(snoozePlushies, 'retail', { applyStyle: false, lamps: false, seed: 611 });
  b.pick('bubble', 72, 73);
  b.pick('ammo', 64, 73);
  b.label('SNOOZE PLUSHIES', 68, 73.5, 10, LAV, S);
  b.lamp(68, 73.5);

  const waffleHouse = lay.zone('waffle_house', {
    x: 94,
    z: 71,
    w: 13,
    d: 6,
    lv: 1,
    floor: F.TILES,
    area: 'boardwalk_shop',
    dressing: 'boardwalk',
  });
  b.carve(98, 77, 101, 77, F.TILES);
  b.prop('counter', 95, 71, 4, 1, { look: 'counter_kit', skin: { body: 0xfff3b0 } });
  b.prop('desk', 102, 72, 2, 1, { look: 'table', color: 0xffd6e3 });
  b.prop('bench', 95, 75, 2, 1, { color: 0x2bb3c2 });
  lay.furnish(waffleHouse, 'diner', { applyStyle: false, lamps: false, seed: 612 });
  b.pick('espresso', 104, 73);
  b.pick('plaster', 96, 73);
  b.label('WAFFLE HOUSE', 100, 73.5, 10, CREAM, S);
  b.lamp(100, 73.5);

  // South Walk-in Shops: Souvenir Emporium, Candy Arcade (A2)
  const souvenirEmporium = lay.zone('souvenir_emporium', {
    x: 34,
    z: 97,
    w: 13,
    d: 6,
    lv: 1,
    floor: F.TILES,
    area: 'boardwalk_shop',
    dressing: 'boardwalk',
  });
  b.carve(38, 96, 41, 96, F.TILES);
  b.prop('counter', 35, 101, 3, 1, { look: 'counter_kit', skin: { body: 0x2bb3c2 } });
  b.prop('shelf', 42, 101, 3, 1, { look: 'shelf_kit', skin: { frame: 0xffd6e3 } });
  b.prop('bench', 43, 98, 2, 1, { color: 0xfff3b0 });
  lay.furnish(souvenirEmporium, 'retail', { applyStyle: false, lamps: false, seed: 613 });
  b.pick('ammo', 36, 99);
  b.pick('duck', 44, 100);
  b.label('SOUVENIR EMPORIUM', 40, 99.5, 10, TEAL, N);
  b.lamp(40, 99.5);

  const candyArcade = lay.zone('candy_arcade', {
    x: 76,
    z: 97,
    w: 13,
    d: 6,
    lv: 1,
    floor: F.TILES,
    area: 'arcade',
    dressing: 'arcade',
  });
  b.carve(80, 96, 83, 96, F.TILES);
  b.prop('counter', 77, 101, 3, 1, { look: 'counter_kit', skin: { body: 0xf08fb2 } });
  b.prop('shelf', 84, 101, 3, 1, { look: 'shelf_kit', skin: { frame: 0xfff3b0 } });
  b.prop('terminal', 86, 98, 1, 1, { look: 'vending_kit', skin: { body: 0x2bb3c2 } });
  lay.furnish(candyArcade, 'arcade', { applyStyle: false, lamps: false, seed: 614 });
  b.securityAlarm(80, 96, '+x'); // A2: cross-jamb on west jamb (79,96)!
  b.pick('shotgun', 85, 99);
  b.pick('armor', 78, 99);
  b.label('CANDY ARCADE', 82, 99.5, 10, ROSE, N);
  b.lamp(82, 99.5);

  // 3 Giant Smiling Snoozle Statues down Main Street median + Canon Lore Note #1.
  for (const sx of [22, 62, 104]) {
    b.prop('pillar', sx, 86, 1, 1, { look: 'snoozle', color: 0xffd6e3 });
    b.deco('awning', sx + 0.5, 78.0, {
      w: 5.5,
      d: 1.5,
      y: 2.9,
      rot: S,
      color: 0xf08fb2,
      color2: 0xfff3b0,
    });
    b.deco('awning', sx + 0.5, 95.0, {
      w: 5.5,
      d: 1.5,
      y: 2.9,
      rot: N,
      color: 0xffd6e3,
      color2: 0xfff3b0,
    });
  }
  b.note(
    22,
    87,
    'Snoozle statue plaque',
    '"SLEEP TIGHT, MALLOW BAY!" Dedicated by Gideon Pell. Snoozeland—Where Every Nap Is a Dream Come True.',
    'card',
  );
  // Overhead carnival lantern strings zigzagging across Main Street.
  for (const lx of [28, 48, 68, 88, 108, 126])
    b.deco('lanterns', lx, 78.5, { x1: lx + 8, z1: 94.5, y: 3.9, color: 0xfff3b0 });

  // Main Street street furniture, popcorn carts, benches, alarm cars & sleeper trails.
  b.alarmCar(56, 82, 2, 1, { color: CARS[1] }); // C1 (>= 24 tiles from A1 & A2)
  b.alarmCar(116, 89, 2, 1, { color: CARS[3] }); // C2 (>= 34 tiles from A2 & Carousel)
  car(30, 91, 2, 1, 0);
  car(86, 82, 2, 1, 2);
  for (const [bx, bz] of [
    [18, 79],
    [44, 94],
    [74, 79],
    [96, 94],
    [122, 79],
  ])
    b.prop('bench', bx, bz, 2, 1, { color: 0xfff3b0 });
  for (const [cx, cz] of [
    [39, 86],
    [78, 86],
  ])
    b.prop('bush', cx, cz, 1, 1);
  for (const [cx, cz] of [
    [112, 82],
    [126, 92],
  ])
    b.prop('barrel', cx, cz, 1, 1, { color: 0xf08fb2 });
  for (const [bx, bz] of [
    [25, 79],
    [50, 94],
    [89, 79],
    [104, 94],
    [130, 81],
  ])
    b.prop('barrel', bx, bz, 1, 1, { color: 0x2bb3c2 });
  b.pick('ammo', 48, 87);
  b.pick('rattle', 92, 86);
  b.pick('ammo', 124, 86);
  b.waysign('board', 15, 86, E, { text: 'MAIN STREET', color: 0xf08fb2 });
  b.waysign('post', 132, 86, E, { text: 'CAROUSEL PLAZA', color: 0xffd43b });
  b.trail(36, 86, E);
  b.trail(72, 88, E);
  b.trail(114, 85, E);
  // Sightline-breaking Snoozeland parade-float S-chicanes (splits 248 m Main Street into 78 m / 94 m / 78 m, >= 4-tile Brute lanes)
  // West float chicane (x=48..52, clear of ammo 48,87 & alarm car 56,82)
  b.prop('bus', 48, 80, 2, 7, { color: 0xf08fb2 });
  b.prop('crate', 49, 87, 1, 1, { color: 0xfff3b0 });
  b.prop('crate', 49, 88, 1, 1, { color: 0x2bb3c2 });
  b.prop('van', 52, 91, 1, 3, { rot: N, look: 'van_kit', skin: 'dreamwell' });
  b.prop('crate', 52, 88, 1, 1, { color: 0xffd6e3 });
  b.prop('crate', 52, 89, 1, 1, { color: 0xb9a6ee });
  b.prop('crate', 52, 90, 1, 1, { color: 0xfff3b0 });
  // East float chicane (x=97..101, clear of rattle 92,86 & alarm car 116,89)
  b.prop('bus', 97, 80, 2, 8, { color: 0x2bb3c2 });
  b.prop('crate', 97, 88, 1, 1, { color: 0xffd6e3 });
  b.prop('crate', 97, 89, 1, 1, { color: 0xfff3b0 });
  b.prop('van', 101, 91, 1, 3, { rot: N, look: 'van_kit', skin: 'delivery' });
  b.prop('crate', 101, 88, 1, 1, { color: 0xf08fb2 });
  b.prop('crate', 101, 89, 1, 1, { color: 0xb9a6ee });
  b.prop('crate', 101, 90, 1, 1, { color: 0xfff3b0 });
  b.label('MAIN STREET', 74, 86.5, 16, PINK, E);
  for (const lx of [18, 34, 50, 66, 82, 98, 114, 130]) {
    b.lamp(lx, 79.2);
    b.lamp(lx + 4, 93.8);
  }

  // --- 1C. Carousel Plaza (6.17 Crescendo 1, lv 1 + Bandstand lv 2 + Ornamental Moat) ---
  lay.plaza({
    id: 'carousel_plaza',
    x0: 137,
    z0: 70,
    x1: 168,
    z1: 103,
    lv: 1,
    floor: F.CONCRETE,
    centerpiece: 'none',
    coverRing: false,
    perimeter: false,
    lamps: false,
  });
  b.areaStyle(137, 70, 168, 103, 'none', 'boardwalk');
  b.paint(141, 74, 164, 99, F.ASPHALT);
  bldg(137, 68, 168, 69, 6.5);
  bldg(137, 104, 168, 105, 6.5);
  // Seal Moat north (z=67) & south (z=106) across x=169..171!
  bldg(169, 67, 171, 67, STOREY);
  bldg(169, 106, 171, 106, STOREY);
  // East perimeter fence on x=168 flanking the moat, set 1 tile clear of drawbridge hinge (85..88) for clean draw order!
  fence(168, 70, 168, 83, 2.2);
  fence(168, 90, 168, 103, 2.2);

  // Hero 6x6 Carousel + Drive Lever + Canon Lore Note #2 + Pell Beat #1 ('prints').
  b.prop('tank', 149, 84, 6, 6, { look: 'carousel', color: 0xffd6e3 });
  const carouselLever = b.obj('lever', 156, 90, 'Run the carousel to drop the bridge');
  b.note(
    148,
    86,
    'Carousel operator tag',
    'CAROUSEL #1. Calliope speaker relay welded ON for Dreamwell Promo Night. Bridge lowers ONLY after 1 full rotation. Keep kids clear!',
    'card',
  );
  clue(144, 86, E, 'prints'); // Pell Beat 1
  b.trail(142, 82, S);
  // Radial festoons & plaza seating.
  for (const [bx, bz] of [
    [140, 72],
    [140, 100],
    [158, 100],
    [164, 94],
  ])
    b.prop('bench', bx, bz, 2, 1, { color: 0xfff3b0 });
  for (const [cx, cz] of [
    [142, 78],
    [142, 94],
    [161, 93],
    [152, 73],
  ])
    b.prop('barrel', cx, cz, 1, 1, { color: 0xf08fb2 });
  b.prop('counter', 146, 71, 3, 1, { color: 0x2bb3c2 });
  b.pick('ammo', 147, 73);
  b.pick('medkit', 164, 98);
  b.pick('firebomb', 142, 98);
  b.waysign('post', 165, 84, E, { text: 'MIRROR HOUSE', color: 0x2bb3c2 });
  b.label('CAROUSEL PLAZA', 152, 95, 14, CREAM, E);
  b.density(141, 74, 164, 99, 0.35);
  for (const [lx, lz] of [
    [141, 75],
    [152, 75],
    [163, 75],
    [141, 87],
    [163, 87],
    [141, 98],
    [152, 98],
    [163, 98],
  ])
    b.lamp(lx, lz);

  // Bandstand Gazebo Stairs (lv 1 -> lv 2, rises -z onto outdoor F.SIDEWALK deck 157..166, 71..80).
  b.stairs(158, 81, 160, 83, '-z', F.CONCRETE);

  // Attraction Drawbridge lowering EAST (+x) across F.WATER moat (169..171, 85..88, 3x4 -> alongX=false!).
  // Pre-carve outdoor F.CONCRETE before b.door so it never gets an indoor roof.
  b.carve(168, 85, 171, 88, F.CONCRETE);
  const drawbridge = b.door(169, 85, 171, 88, 'bridge', 'Attraction drawbridge');

  // --- 1D. Snoozle's Mirror House (6.18 — 5-chamber branching funhouse maze, ZERO parallel baffles!) ---
  wallBox(172, 66, 216, 102, STOREY);
  lay.zone('mirror_house', {
    x: 173,
    z: 67,
    w: 43,
    d: 35,
    lv: 1,
    floor: F.TILES,
    area: 'mirrorhouse',
    dressing: 'arcade',
  });
  // West entrance from drawbridge (172, 85..88) and North exit to Haunted Courtyard (191..194, 66).
  b.carve(172, 85, 172, 88, F.TILES);
  b.carve(191, 66, 194, 66, F.TILES);

  // 5 genuine interconnected branching chambers separated by opaque shelf:mirror walls & structural pillars:
  // Chamber 1: Entrance Lobby (173..181, 82..91) + Attendant Booth + Lore Note #3.
  b.prop('counter', 173, 82, 2, 1, { color: 0xf08fb2 });
  b.note(
    174,
    86,
    'Mirror House attendant note',
    'MIRROR HOUSE. Glass polished 11:00 a.m. Note to night crew: stop putting sleepy plushies behind the mirrors, guests keep walking into panes.',
    'card',
  );
  // Chamber dividers (real branching doorways, dead-end reflection pockets & flanking loops — zero direct shortcut!):
  // West-North mirror bulkhead separating Entrance from North Exit Corridor & Octagon
  b.prop('shelf', 173, 79, 27, 1, { look: 'mirror', color: 0xf08fb2 });
  b.prop('shelf', 182, 80, 1, 7, { look: 'mirror', color: 0xfff3b0 });
  b.prop('shelf', 191, 80, 1, 12, { look: 'mirror', color: 0x9cd8e4 });
  b.prop('shelf', 199, 80, 1, 14, { look: 'mirror', color: 0xf08fb2 });
  // Chamber 2: South Crystal Gallery (173..199, 92..101) — branching loop + reflection dead end at (175,98).
  b.prop('shelf', 178, 94, 1, 6, { look: 'mirror', color: 0xf08fb2 });
  b.prop('shelf', 186, 92, 1, 6, { look: 'mirror', color: 0xfff3b0 });
  b.prop('shelf', 194, 95, 1, 6, { look: 'mirror', color: 0x9cd8e4 });
  // Chamber 3 & 4: East Funhouse Wing (200..215, 70..101) -> curves north into Central Octagon Mirror Hall (173..200, 72..78)!
  b.prop('shelf', 200, 89, 10, 1, { look: 'mirror', color: 0x9cd8e4 });
  b.prop('shelf', 207, 78, 1, 11, { look: 'mirror', color: 0xf08fb2 });
  b.prop('shelf', 204, 71, 11, 1, { look: 'mirror', color: 0xfff3b0 });
  b.prop('shelf', 211, 74, 1, 18, { look: 'mirror', color: 0x9cd8e4 });
  // Chamber 5: North Exit Gallery (173..200, 67..72) — entered from far west mirror turn (173..176, 72..78)!
  b.prop('shelf', 178, 72, 22, 1, { look: 'mirror', color: 0x9cd8e4 });
  b.prop('shelf', 188, 75, 8, 1, { look: 'mirror', color: 0xf08fb2 });
  b.prop('shelf', 199, 67, 1, 5, { look: 'mirror', color: 0xfff3b0 });
  // Mirror House benches, hides, pickups & floor scuff trails.
  for (const [bx, bz] of [
    [174, 99],
    [196, 99],
    [212, 98],
    [212, 74],
    [175, 68],
  ])
    b.prop('bench', bx, bz, 2, 1, { color: 0xffd6e3 });
  for (const [px, pz] of [
    [186, 86],
    [197, 94],
    [203, 82],
    [184, 76],
  ])
    b.prop('pillar', px, pz, 1, 1, { color: 0xf08fb2 });
  b.pick('duck', 175, 97); // reward in SW dead-end reflection alcove
  b.pick('ammo', 197, 97);
  b.pick('bubble', 213, 84);
  b.pick('plaster', 185, 70);
  b.waysign('hang', 193, 69, N, { text: 'HAUNTED HOUSE', color: 0xb9a6ee });
  b.trail(184, 97, E);
  b.trail(204, 88, N);
  b.label('MIRROR HOUSE', 194, 85, 16, ROSE, N);
  for (const [lx, lz] of [
    [176, 87],
    [182, 96],
    [191, 96],
    [187, 83],
    [195, 84],
    [204, 97],
    [212, 86],
    [204, 75],
    [192, 77],
    [176, 75],
    [186, 69],
  ])
    b.lamp(lx, lz);

  // Haunted House Courtyard (outdoor F.SIDEWALK breather between Mirror House & Haunted House).
  b.carve(174, 54, 216, 65, F.SIDEWALK);
  bldg(173, 54, 173, 65, STOREY);
  bldg(217, 54, 217, 65, STOREY);
  b.prop('bench', 180, 58, 2, 1, { color: 0x54506e });
  b.prop('bench', 206, 58, 2, 1, { color: 0x54506e });
  b.prop('barrel', 187, 55, 1, 1, { color: 0xb9a6ee });
  b.prop('barrel', 199, 55, 1, 1, { color: 0xb9a6ee });
  b.pick('ammo', 182, 56);
  b.waysign('board', 198, 56, N, { text: 'ATTIC & CRYPT', color: 0xb9a6ee });
  b.lamp(184, 60);
  b.lamp(204, 60);

  // --- 1E. Haunted House — Snoozle's Spooky Slumber (6.19 Split, lv 1 + lv 2, ZERO bursts!) ---
  wallBox(174, 12, 224, 53, STOREY);
  lay.zone('haunted_house', {
    x: 175,
    z: 13,
    w: 49,
    d: 40,
    lv: 1,
    floor: F.INTERIOR,
    area: 'haunted',
    dressing: 'cabin',
  });
  b.carve(191, 53, 194, 53, F.INTERIOR); // grand entrance from courtyard
  // Internal dark-ride wing walls (creating atmospheric Parlor, Track Hall, & Crypt Exit Porch).
  bldg(184, 30, 184, 46, STOREY);
  bldg(205, 29, 205, 48, STOREY);
  // Alarmed Maintenance Booth A (West Parlor, 175..181, 41..47) + Alarm A3!
  wallBox(174, 40, 182, 48, STOREY);
  b.carve(175, 41, 181, 47, F.INTERIOR);
  b.carve(182, 43, 182, 45, F.INTERIOR);
  b.securityAlarm(182, 43, '+z'); // A3: cross-jamb on north jamb (182,42)
  b.pick('ammo', 177, 45);
  b.pick('firebomb', 177, 42);
  // Alarmed Maintenance Booth B (East Crypt, 215..223, 42..48) + Alarm A4!
  wallBox(214, 41, 224, 49, STOREY);
  b.carve(215, 42, 223, 48, F.INTERIOR);
  b.carve(214, 44, 214, 46, F.INTERIOR);
  b.securityAlarm(214, 44, '+z'); // A4: cross-jamb on north jamb (214,43) (>= 32 tiles from A3!)
  b.pick('medkit', 221, 46);
  b.pick('espresso', 221, 43);

  // West Grand Stair & East Back Stair (lv 1 -> lv 2, rising -z, with explicit b.open on lv 2!).
  b.stairs(177, 28, 179, 30, '-z', F.INTERIOR);
  b.stairs(209, 25, 211, 27, '-z', F.INTERIOR);

  // Crypt Switch swB (lv 1) & Backstage Fire Door (#2) leading east into Staff Breakroom CP1!
  const swB = b.obj('lever', 220, 34, 'Throw Crypt Exit breaker');
  b.carve(224, 30, 224, 33, F.INTERIOR); // open Haunted House east wall into backstageDoor!
  b.carve(225, 30, 225, 33, F.SAFE);
  const backstageDoor = b.door(225, 30, 225, 33, 'shutter', 'Backstage breakroom door');

  // Dark-ride track, velvet curtains, coffins, organ & props.
  b.rail(187, 48, 187, 20);
  b.rail(187, 20, 201, 20);
  b.rail(201, 20, 201, 46);
  for (const [bx, bz] of [
    [176, 35],
    [192, 42],
    [196, 28],
    [212, 36],
  ])
    b.prop('bench', bx, bz, 2, 1, { color: 0x3b2854 });
  for (const [cx, cz] of [
    [188, 36],
    [198, 38],
    [191, 24],
  ])
    b.prop('bench', cx, cz, 1, 2, { color: 0x2b2540 });
  for (const [cx, cz] of [
    [216, 30],
    [219, 22],
    [176, 16],
  ])
    b.prop('shelf', cx, cz, 1, 2, { look: 'shelf_kit', skin: { frame: 0x2b2540 } });
  b.prop('counter', 193, 15, 3, 1, { color: 0x3b2854 });
  b.prop('pillar', 190, 32, 1, 1, { color: 0x54408a });
  b.prop('pillar', 199, 32, 1, 1, { color: 0x54408a });
  b.pick('ammo', 194, 36);
  b.pick('rattle', 216, 32);
  b.waysign('hang', 198, 44, WEST, { text: 'ATTIC STAIRS', color: 0xffd43b });
  b.trail(193, 47, N);
  b.label('HAUNTED HOUSE', 199, 38, 16, LAV, N);
  for (const [lx, lz] of [
    [193, 49],
    [179, 36],
    [194, 34],
    [194, 18],
    [210, 34],
    [220, 32],
    [217, 19],
    [179, 20],
  ])
    b.lamp(lx, lz);

  // --- 1F. Staff Breakroom CP1 (6.20 — S glass framing Dream Wheel 38 m due south!) ---
  wallBox(225, 25, 238, 38, STOREY);
  lay.zone('staff_breakroom', {
    x: 226,
    z: 26,
    w: 12,
    d: 12,
    lv: 1,
    floor: F.SAFE,
    dressing: 'diner',
  });
  // Preserve west entry door #2.
  b.carve(225, 30, 225, 33, F.SAFE);
  // South 8-tile panoramic observation window framing the turning Dream Wheel!
  b.carve(228, 38, 235, 38, F.SAFE);
  b.prop('barrier', 228, 38, 8, 1, { look: 'glass' });
  // East exit corridor door #3 & lever.
  b.carve(238, 30, 238, 33, F.SAFE);
  const corridorDoor = b.door(238, 30, 238, 33, 'shutter', 'Breakroom corridor door');
  const breakroomExit = b.obj('lever', 237, 34, 'Open the breakroom exit');

  b.prop('counter', 228, 26, 4, 1, { color: 0x2bb3c2 });
  b.prop('desk', 233, 27, 2, 1, { look: 'table', color: 0xffd6e3 });
  b.prop('shelf', 226, 35, 2, 1, { color: 0x54506e });
  b.note(
    231,
    31,
    'Staff breakroom whiteboard',
    'NEXT WEEKEND: Sweet Dreams Night II. Parade Plaza sheep suits #1–#9 charged & lit. All 800 beds delivered to Nap Pavilion!',
    'whiteboard',
  );
  clue(224, 31, E, 'ticket'); // Pell Beat 2 (VIP pass outside Breakroom door)
  for (const [k, x, z] of [
    ['bubble', 227, 28],
    ['rifle', 228, 28],
    ['shotgun', 229, 28],
    ['smg', 230, 28],
    ['bat', 231, 28],
    ['ammo', 235, 27],
    ['ammo', 236, 27],
    ['medkit', 234, 35],
    ['medkit', 235, 35],
    ['medkit', 234, 36],
    ['medkit', 235, 36],
    ['espresso', 227, 36],
    ['espresso', 228, 36],
    ['duck', 236, 28],
  ] as const)
    b.pick(k, x, z);
  b.label('STAFF BREAKROOM', 231.5, 31.5, 11, CREAM, E);
  b.lamp(229, 30);
  b.lamp(235, 30);
  b.lamp(231.5, 35);

  // --- 1G. Backstage Wardrobe Corridor (6.21 — indoor F.INTERIOR ceiling, pre-wheel Stargazer!) ---
  wallBox(238, 12, 261, 44, STOREY);
  lay.zone('backstage_wardrobe', {
    x: 239,
    z: 13,
    w: 22,
    d: 31,
    lv: 1,
    floor: F.INTERIOR,
    area: 'wardrobe',
    dressing: 'retail',
  });
  // Preserve corridorDoor from Breakroom + continuous seal x=261 (z=12..47).
  b.carve(238, 30, 238, 33, F.INTERIOR);
  bldg(261, 12, 261, 47, STOREY);
  // Internal L-corridor walls creating natural backstage flow (N -> E -> S -> W onto Wheel Plaza ~150 m).
  bldg(248, 23, 248, 39, STOREY);
  bldg(239, 38, 247, 38, STOREY);
  bldg(254, 13, 254, 21, STOREY);
  bldg(249, 28, 256, 28, STOREY);
  // South-west service exit onto Dream Wheel Plaza (243..246, 44).
  b.carve(243, 44, 246, 44, F.INTERIOR);
  // Alarmed Costume Bay A (North, 239..246, 13..19) + Alarm A5.
  wallBox(238, 12, 247, 20, STOREY);
  b.carve(239, 13, 246, 19, F.INTERIOR);
  b.carve(242, 20, 244, 20, F.INTERIOR);
  b.securityAlarm(242, 20, '+x'); // A5: cross-jamb on west jamb (241,20)
  b.pick('armor', 240, 15);
  b.pick('ammo', 245, 15);
  // Alarmed Costume Bay B (East, 253..260, 31..39) + Alarm A6 + PRE-WHEEL STARGAZER!
  wallBox(252, 30, 261, 40, STOREY);
  b.carve(253, 31, 260, 39, F.INTERIOR);
  b.carve(252, 34, 252, 36, F.INTERIOR);
  b.securityAlarm(252, 34, '+z'); // A6: cross-jamb on north jamb (252,33) (>= 17 tiles from A5)
  b.pick('stargazer', 258, 36);
  b.pick('ammo', 258, 37);

  // Hanging Snoozle costume racks, vanity tables, sheep-head shelves.
  for (const [sx, sz, w, d] of [
    [241, 26, 4, 1],
    [241, 34, 4, 1],
    [251, 14, 1, 5],
    [256, 14, 1, 5],
    [250, 26, 3, 1],
    [250, 42, 4, 1],
  ])
    b.prop('shelf', sx, sz, w, d, { color: 0xffd6e3 });
  b.prop('desk', 257, 25, 2, 1, { look: 'table', color: 0xfff3b0 });
  b.prop('bench', 240, 41, 2, 1, { color: 0xb9a6ee });
  b.pick('plaster', 258, 22);
  b.waysign('hang', 241, 31, N, { text: 'DREAM WHEEL', color: 0xf08fb2 });
  b.trail(249, 20, E);
  b.label('BACKSTAGE WARDROBE', 250, 27, 13, PINK, S);
  for (const [lx, lz] of [
    [243, 31],
    [243, 22],
    [250, 17],
    [258, 17],
    [251, 28],
    [250, 40],
    [245, 41],
    [256, 35],
  ])
    b.lamp(lx, lz);

  // --- 1H. Dream Wheel Plaza (6.22 Ride — outdoor F.CONCRETE/F.SIDEWALK, ZERO F.WOOD!) ---
  // Sightline lawn directly south of Breakroom CP1 window (226..238, 39..44) connected cleanly to plaza!
  b.carve(226, 39, 238, 44, F.GRASS);
  lay.plaza({
    id: 'dream_wheel_plaza',
    x0: 226,
    z0: 45,
    x1: 247,
    z1: 76,
    lv: 1,
    floor: F.CONCRETE,
    centerpiece: 'none',
    coverRing: false,
    perimeter: false,
    lamps: false,
  });
  b.areaStyle(226, 45, 247, 76, 'none', 'boardwalk');
  b.paint(228, 47, 245, 74, F.SIDEWALK);
  // Keep x=248 solid perimeter wall sealing Fog Terrace except fogTerraceGate (57..60)!
  fence(248, 45, 248, 56, 2.2);
  fence(248, 61, 248, 76, 2.2);
  fence(225, 39, 225, 76, 2.2);
  fence(226, 77, 247, 77, 2.2);
  // Hero 6x4 Dream Wheel A-frame (hub 237,59 -> apex y=23.2m -> 62 m unobstructed due-east LOS to Tanker 13!).
  b.prop('pillar', 234, 57, 6, 4, { look: 'ferris', big: true, color: 0xfff3b0 });
  // Clear unobstructed boarding deck (233..240, 62..66) + switch on west deck + decorative queue rails + Lore Note #6!
  b.prop('barrier', 228, 56, 6, 1, { color: 0x2bb3c2 });
  b.prop('barrier', 240, 56, 7, 1, { color: 0x2bb3c2 });
  b.prop('barrier', 231, 67, 14, 1, { color: 0x2bb3c2 });
  const wheelSwitch = b.obj('lever', 233, 64, 'Ride the Ferris wheel over the fog');
  b.note(
    235,
    63,
    'Dream Wheel operator log',
    '1:15 p.m. Sea fog rolling straight in off the freight siding. From the top gondola you can see Tanker 13 venting by the fog cannon—someone left a valve open.',
    'clipboard',
  );
  b.prop('counter', 230, 62, 2, 1, { color: 0x2bb3c2 });
  b.prop('bench', 228, 50, 2, 1, { color: 0xffd6e3 });
  b.prop('bench', 242, 70, 2, 1, { color: 0xfff3b0 });
  b.prop('bush', 229, 71, 1, 1);
  b.prop('barrel', 244, 50, 1, 1, { color: 0x2bb3c2 });
  b.pick('ammo', 231, 64);
  b.pick('medkit', 230, 65);
  b.pick('duck', 242, 66);
  b.waysign('post', 245, 58, E, { text: 'FOG TERRACE', color: 0x2bb3c2 });
  b.label('DREAM WHEEL', 237, 68, 14, GOLD, E);
  for (const [lx, lz] of [
    [230, 48],
    [244, 48],
    [230, 58],
    [244, 58],
    [230, 68],
    [244, 68],
    [237, 73],
    [232, 42],
  ])
    b.lamp(lx, lz);

  // Gated Fog Terrace entry (#4) opened by 6.22 Dream Wheel ride!
  b.carve(248, 57, 248, 60, F.CONCRETE);
  const fogTerraceGate = b.door(248, 57, 248, 60, 'fence', 'Fog terrace gate');

  // --- 1I. Fog Terrace (6.23 — outdoor F.CONCRETE, low 2.0 m east fence x=261) ---
  b.carve(249, 48, 260, 74, F.CONCRETE);
  fence(249, 47, 260, 47, 2.2);
  // Low 2.0 m siding fence x=261 (z=48..74): seals Freight Siding while keeping clear Tanker 13 sightline!
  fence(261, 48, 261, 74, 2.0);
  fence(249, 75, 251, 75, 2.2);
  fence(256, 75, 260, 75, 2.2);
  // Main Fog Cannon (2x2 gen:fogmachine) + shutoff valve + Canon Lore Note #7.
  b.prop('gen', 255, 58, 2, 2, { look: 'fogmachine', color: 0xb9a6ee });
  const fogValve = b.obj('valve', 254, 60, 'Shut off the fog-cannon valve', 'leak');
  b.note(
    254,
    62,
    'Fog cannon valve tag',
    'DREAMWELL PROMO FOG CANNON #4. Auxiliary tap off Freight Siding. WARNING: Do not run unattended—will blanket midway and log flume.',
    'card',
  );
  b.prop('barrel', 258, 52, 1, 1, { color: 0xb9a6ee });
  b.prop('barrel', 258, 66, 1, 1, { color: 0xff5a5a });
  b.prop('pallet', 251, 52, 2, 1);
  b.pick('ammo', 251, 66);
  b.waysign('board', 253, 72, S, { text: 'LOG FLUME', color: 0x2bb3c2 });
  b.label('FOG TERRACE', 254.5, 66, 12, SLATE, S);
  b.lamp(252, 54);
  b.lamp(258, 54);
  b.lamp(252, 68);
  b.lamp(258, 68);

  // Flume Gate (#5) opened by 6.23 fogValve!
  b.carve(252, 75, 255, 75, F.CONCRETE);
  const flumeGate = b.door(252, 75, 255, 75, 'fence', 'Log-flume access gate');

  // --- 1J. Log-Flume Entry Landing & Overhanging lv 1 Drop-Rims (6.24, 0 blocking walls!) ---
  b.carve(250, 76, 257, 79, F.CONCRETE);
  // Explicit b.open over the ENTIRE lv 0 Log-Flume trench + stairwells so sleepers drop cleanly!
  b.open(252, 80, 255, 82);
  b.open(251, 83, 256, 110);
  b.open(216, 107, 256, 113);
  b.open(216, 113, 221, 154);
  b.open(216, 150, 254, 156);
  b.open(255, 151, 257, 154);
  // North Drop-Rims connected to Entry Landing (broken canyon gap z=107..117 -> zero bypass!).
  b.carve(247, 78, 250, 106, F.SIDEWALK);
  b.carve(257, 78, 260, 106, F.SIDEWALK);
  // South Drop-Rims connected cleanly east to Midway at x=258 (0 unreachable tiles, 0 bypass!).
  b.carve(222, 144, 257, 149, F.SIDEWALK);
  b.carve(212, 118, 215, 159, F.SIDEWALK);
  b.carve(216, 157, 257, 159, F.SIDEWALK);
  // Canon Lore Note #8 on top landing (251, 79, lv 1 — off stair!).
  b.note(
    251,
    79,
    'Log Flume maintenance notice',
    'LOG FLUME DRAINED FOR REPAIRS. Keep out of trough. (Why are park guests walking along the rim catwalks?)',
    'card',
  );
  b.pick('ammo', 248, 96);
  b.pick('plaster', 259, 98);
  b.pick('ammo', 213, 134);
  b.lamp(253.5, 77.5);
  b.lamp(248.5, 92);
  b.lamp(258.5, 92);
  b.lamp(213.5, 136);
  b.lamp(238, 146.5);

  // --- 1K. Midway Carnival & Strongman Brute (6.25 — open 18-tile boulevard, flush at x=347!) ---
  lay.zone('midway_carnival', {
    x: 258,
    z: 148,
    w: 90,
    d: 29,
    lv: 1,
    floor: F.ASPHALT,
    dressing: 'boardwalk',
  });
  b.paint(258, 148, 347, 153, F.SIDEWALK);
  b.paint(258, 171, 347, 176, F.SIDEWALK);
  // East seawall flush at x=347 + south seafront booths (z=171..176 with 6.8 m tents).
  fence(347, 148, 347, 176, 2.2);
  bldg(258, 171, 275, 176, 6.8);
  bldg(286, 171, 314, 176, 6.8);
  bldg(324, 171, 346, 176, 6.8);
  // North carnival booth pavilions west of Nap Pavilion entrance (z=147 wall separates Midway from Nap Pavilion).
  bldg(258, 147, 340, 147, 6.8);
  bldg(345, 147, 347, 147, 6.8);
  // Hero Strength-Tester Bell Tower (1x1 beacon:highstriker) + Canon Lore Note #9!
  b.prop('beacon', 304, 162, 1, 1, { look: 'highstriker' });
  b.note(
    304,
    160,
    'Strength-Tester carnival banner',
    'TEST YOUR MIGHT! Ring the Snoozle Bell! Today\'s champion: "Big Stan" (Mallet weight: 40 lbs. Do NOT challenge while he is sleepwalking.)',
    'card',
  );
  // Criss-cross overhead carnival string lanterns along Midway.
  for (const lx of [266, 282, 298, 314, 330])
    b.deco('lanterns', lx, 153.5, { x1: lx + 10, z1: 170.5, y: 4.1, color: 0xffd43b });
  // Booth counters, hay/crate cover, generous 2+ tile Brute clearance everywhere!
  for (const [cx, cz, col] of [
    [264, 149, 0xf08fb2],
    [282, 149, 0xfff3b0],
    [318, 149, 0x2bb3c2],
    [292, 169, 0xffd6e3],
    [332, 169, 0xfff3b0],
  ])
    b.prop('counter', cx, cz, 3, 1, { color: col });
  for (const [bx, bz] of [
    [272, 160],
    [288, 158],
    [318, 164],
    [334, 160],
  ])
    b.prop('bench', bx, bz, 2, 1, { color: 0xfff3b0 });
  for (const [kx, kz] of [
    [268, 165],
    [295, 166],
    [312, 157],
    [328, 156],
  ])
    b.prop('barrel', kx, kz, 1, 1, { color: 0xf08fb2 });
  // Pre-Nap Pavilion stealth & combat supply rack (machete, bat, bubble, autoshotgun, armor!).
  for (const [k, x, z] of [
    ['machete', 265, 151],
    ['bat', 266, 151],
    ['bubble', 283, 151],
    ['autoshotgun', 319, 151],
    ['armor', 320, 151],
    ['ammo', 284, 151],
    ['ammo', 333, 167],
    ['medkit', 294, 168],
    ['duck', 316, 166],
  ] as const)
    b.pick(k, x, z);
  b.waysign('post', 342, 150, N, { text: 'NAP PAVILION', color: 0xf08fb2 });
  b.trail(332, 154, N);
  // Two carnival game-tent S-chicanes flanking the High-Striker plaza (splits 178 m Midway into <= 68 m blocks, >= 6-tile lanes)
  // West carnival tents (x=285..291, clear of bench 288,158)
  b.prop('tent', 285, 154, 2, 3, { color: 0xf08fb2 });
  b.prop('tent', 285, 158, 2, 3, { color: 0x2bb3c2 });
  b.prop('crate', 285, 157, 1, 1, { color: 0xfff3b0 });
  b.prop('crate', 285, 161, 1, 1, { color: 0xb9a6ee });
  b.prop('crate', 285, 162, 1, 1, { color: 0xffd6e3 });
  b.prop('tent', 290, 162, 2, 3, { color: 0xfff3b0 });
  b.prop('tent', 290, 166, 2, 3, { color: 0xb9a6ee });
  b.prop('crate', 290, 165, 1, 1, { color: 0xf08fb2 });
  b.prop('crate', 290, 169, 1, 1, { color: 0x2bb3c2 });
  b.prop('crate', 290, 170, 1, 1, { color: 0xffd6e3 });
  // East carnival tents (x=313..321, clear of barrel 312,157, duck 316,166 & bench 318,164)
  b.prop('tent', 313, 154, 2, 3, { color: 0x2bb3c2 });
  b.prop('tent', 313, 158, 2, 3, { color: 0xf08fb2 });
  b.prop('crate', 313, 157, 1, 1, { color: 0xfff3b0 });
  b.prop('crate', 313, 161, 1, 1, { color: 0xb9a6ee });
  b.prop('crate', 313, 162, 1, 1, { color: 0xffd6e3 });
  b.prop('tent', 320, 162, 2, 3, { color: 0xb9a6ee });
  b.prop('tent', 320, 166, 2, 3, { color: 0xfff3b0 });
  b.prop('crate', 320, 165, 1, 1, { color: 0xf08fb2 });
  b.prop('crate', 320, 169, 1, 1, { color: 0x2bb3c2 });
  b.prop('crate', 320, 170, 1, 1, { color: 0xffd6e3 });
  b.label('MIDWAY CARNIVAL', 304, 168, 16, GOLD, E);
  for (const lx of [264, 280, 296, 312, 328, 342]) {
    b.lamp(lx, 152);
    b.lamp(lx, 169);
  }

  // Nap Pavilion Entrance (#6) opened by 6.25 Strongman Brute!
  b.carve(341, 146, 344, 147, F.INTERIOR);
  const pavilionDoor = b.door(341, 147, 344, 147, 'shutter', 'Nap Pavilion entrance');

  // --- 1L. Dreamwell Nap Pavilion (6.26 Quiet — 140 beds, F.CONCRETE atrium well, full lv 2 mezzanine!) ---
  wallBox(270, 110, 347, 146, STOREY);
  lay.zone('nap_pavilion', {
    x: 271,
    z: 111,
    w: 76,
    d: 35,
    lv: 1,
    floor: F.INTERIOR,
    area: 'pavilion',
    dressing: 'boardwalk',
  });
  b.carve(341, 146, 344, 146, F.INTERIOR); // open Nap Pavilion south wall to pavilionDoor!
  // Central showroom open well uses F.CONCRETE (!isIndoor) so arch.ts NEVER caps lv 2 b.open!
  // (atmo.ts sky=0 override keeps it dim; ground.ts paints lavender terrazzo; overhead atrium+truss+chandeliers cap it!)
  b.carve(277, 116, 340, 140, F.CONCRETE);
  // Overhead glass conservatory atrium, rafters & 4 brass chandeliers at lv 2 roof height (verified against world.ts!).
  b.deco('atrium', 277, 116, { x1: 341, z1: 141, y: 2 * STOREY, h: 4.0, color: 0xd8b8c8 });
  for (const tz of [120, 128, 136])
    b.deco('truss', 277, tz, { x1: 341, z1: tz, y: 2 * STOREY + 3.2, h: 0.8, color: 0x6a5a7a });
  for (const [cx, cz] of [
    [292, 122],
    [324, 122],
    [292, 134],
    [324, 134],
  ])
    b.deco('chandelier', cx, cz, { y: 2 * STOREY + 1.8, w: 3 });

  // SE Entry Mezzanine Stairs & NW Exit Mezzanine Stairs (full entry->exit stealth route on lv 2!).
  b.stairs(342, 137, 344, 139, '-z', F.INTERIOR);
  b.stairs(272, 117, 274, 119, '-z', F.INTERIOR);

  // 140 Dreamwell Showroom Beds (1x2 bed:sleeper/pod) in 5 clean rows x 14 pairs with 2-3 tile carpeted aisles!
  const BED_COLS = [0xffd6e3, 0xfff3b0, 0xcfd8e6, 0xb9a6ee];
  const BED_PAIRS_X = [279, 283, 287, 291, 295, 299, 303, 313, 317, 321, 325, 329, 333, 337];
  const BED_ROWS_Z = [117, 121, 126, 131, 136];
  for (let r = 0; r < BED_ROWS_Z.length; r++) {
    const bz = BED_ROWS_Z[r];
    for (let p = 0; p < BED_PAIRS_X.length; p++) {
      const bx = BED_PAIRS_X[p];
      const look = (r + p) % 3 === 0 ? 'pod' : 'sleeper';
      b.prop('bed', bx, bz, 1, 2, { look, color: BED_COLS[(r + p) % BED_COLS.length] });
      b.prop('bed', bx + 1, bz, 1, 2, { look, color: BED_COLS[(r + p + 1) % BED_COLS.length] });
    }
  }
  // Central showroom rotunda display + Canon Lore Note #10.
  b.prop('counter', 307, 127, 4, 1, { color: 0xffd6e3 });
  b.note(
    308,
    126,
    'Nap Pavilion price list',
    'DREAMWELL NAP PAVILION — 800 Luxury Sleep Pods & Frames. $199/NIGHT. Complimentary Hush mist included. Wake-up service: TBD.',
    'card',
  );
  b.pick('bubble', 309, 129);
  b.pick('ammo', 274, 134);
  b.pick('plaster', 343, 122);
  b.trail(334, 142, WEST);
  b.trail(290, 124, WEST);
  b.label('NAP PAVILION', 308, 128, 18, PINK, WEST);
  for (const [lx, lz] of [
    [274, 142],
    [296, 142],
    [320, 142],
    [343, 142],
    [274, 113],
    [308, 113],
    [343, 113],
    [308, 125],
    [308, 134],
  ])
    b.lamp(lx, lz);

  // Velvet Vestibule connecting Nap Pavilion NW corner to flush VIP Suite door (#7) — serves as 6.26 quiet Step.area!
  wallBox(273, 104, 280, 110, STOREY);
  b.carve(274, 105, 279, 109, F.INTERIOR);
  b.carve(275, 110, 278, 110, F.INTERIOR); // open archway from Nap Pavilion
  clue(276, 106, N, 'bottle'); // Pell Beat 3 (lavender Pillow Mist bottle outside VIP Suite)
  b.lamp(276.5, 107);

  // --- 1M. Nap Pavilion VIP Suite CP2 (6.27 — flush vipDoor #7 on south wall, ZERO leak!) ---
  wallBox(270, 91, 283, 104, STOREY);
  lay.zone('vip_suite', {
    x: 271,
    z: 92,
    w: 12,
    d: 12,
    lv: 1,
    floor: F.SAFE,
    dressing: 'cabin',
  });
  b.carve(275, 104, 278, 104, F.SAFE);
  const vipDoor = b.door(275, 104, 278, 104, 'shutter', 'VIP suite door');
  b.carve(283, 96, 283, 99, F.SAFE);
  const vipBalcony = b.door(283, 96, 283, 99, 'shutter', 'VIP balcony door');
  const vipExit = b.obj('lever', 282, 100, 'Open the VIP balcony door');

  b.prop('bed', 272, 93, 2, 1, { color: 0xf08fb2 });
  b.prop('desk', 276, 95, 2, 1, { look: 'table', color: 0xfff3b0 });
  b.prop('shelf', 272, 101, 2, 1, { color: 0xb9a6ee });
  b.note(
    276,
    97,
    'VIP Suite guestbook',
    'VIP LOG: G. Pell (Founder) — 1:40 p.m. Checked 800 frames. Satisfactory. Board meeting 9:00? Walking to Cloud Monorail for Nine-Tier Tower.',
    'book',
  );
  for (const [k, x, z] of [
    ['bubble', 272, 96],
    ['autoshotgun', 272, 97],
    ['rifle', 272, 98],
    ['stargazer', 272, 99],
    ['ammo', 280, 93],
    ['ammo', 281, 93],
    ['medkit', 280, 101],
    ['medkit', 281, 101],
    ['medkit', 280, 102],
    ['medkit', 281, 102],
    ['espresso', 278, 93],
    ['espresso', 279, 93],
    ['armor', 274, 93],
    ['duck', 281, 95],
  ] as const)
    b.pick(k, x, z);
  b.label('VIP SUITE', 276.5, 97.5, 11, GOLD, E);
  b.lamp(274, 95);
  b.lamp(280, 95);
  b.lamp(277, 101);

  // Supplied VIP Overlook Balcony Concourse (6.27b -> 6.28 Parade Plaza).
  b.carve(284, 92, 287, 103, F.SIDEWALK);
  fence(284, 91, 287, 91, 2.0);
  fence(284, 104, 287, 104, 2.0);
  b.prop('desk', 285, 93, 2, 1, { look: 'table', color: 0xfff3b0 });
  b.pick('ammo', 285, 94);
  b.pick('medkit', 286, 94);
  b.pick('medkit', 286, 101);
  b.waysign('board', 286, 95, E, { text: 'PARADE PLAZA', color: 0xffd43b });
  b.lamp(285.5, 98);

  // --- 1N. Parade Plaza & Signature Boss: Counting Sheep (6.28, octagonal + hurdle z=81) ---
  lay.plaza({
    id: 'parade_plaza',
    x0: 288,
    z0: 74,
    x1: 328,
    z1: 108,
    lv: 1,
    floor: F.CONCRETE,
    centerpiece: 'none',
    coverRing: false,
    perimeter: false,
    lamps: false,
  });
  b.areaStyle(288, 74, 328, 108, 'none', 'boardwalk');
  b.paint(292, 77, 324, 105, F.ASPHALT);
  // Chamfered octagonal silhouette corners (solid decorative carnival pavilions!).
  bldg(288, 74, 293, 78, 5.0);
  bldg(323, 74, 328, 78, 5.0);
  bldg(288, 104, 293, 108, 5.0);
  bldg(323, 104, 328, 108, 5.0);
  // Perimeter walls (leaving east sidingGate 329, 88..91!).
  fence(288, 73, 328, 73, 2.4);
  fence(288, 109, 328, 109, 2.4);
  fence(287, 74, 287, 91, 2.4);
  fence(287, 104, 287, 108, 2.4);
  fence(329, 74, 329, 87, 2.4);
  fence(329, 92, 329, 108, 2.4);

  // Explicit b.open over the optional lv 0 Under-Stage Pit & W/E stairs (strictly z >= 100, clear of sheep!).
  b.open(303, 100, 313, 105);
  b.open(300, 101, 302, 103);
  b.open(314, 101, 316, 103);

  // Painted Wooden Jumping Fence across north arc (z = 81):
  // Solid white-and-cream wings (298..303 & 313..318) framing zero-collision 'hurdle' rail (304..312, z=81)
  // crossed directly by Counting Sheep bossSpots!
  b.prop('barrier', 298, 81, 6, 1, { color: 0xfff3b0 });
  b.prop('barrier', 313, 81, 6, 1, { color: 0xfff3b0 });
  b.deco('hurdle', 308.5, 81.5, { w: 9, h: 0.55, rot: S, color: 0xfff3b0, color2: 0xf08fb2 });
  // Low imperfect-cover float-barrier pillars around the plaza (2+ tiles clearance everywhere!).
  for (const [px, pz] of [
    [294, 86],
    [294, 96],
    [322, 86],
    [322, 96],
    [308, 91],
  ])
    b.prop('pillar', px, pz, 1, 1, { color: 0xffd6e3 });
  b.note(
    289,
    96,
    'Counting Sheep costume schedule',
    'PARADE PLAZA: Counting Sheep rehearsal! Suit #1 leads, #2–#9 follow over the fence in order. Spotlights track active number ONLY!',
    'card',
  );
  b.pick('ammo', 296, 82);
  b.pick('ammo', 320, 82);
  b.pick('rattle', 321, 100);
  b.waysign('post', 326, 87, E, { text: 'FREIGHT SIDING', color: 0xe89c42 });
  b.trail(306, 94, N);
  b.label('PARADE PLAZA', 308, 89, 16, LAV, E);
  b.density(290, 75, 326, 107, 0);
  for (const [lx, lz] of [
    [296, 78],
    [308, 76],
    [320, 78],
    [292, 91],
    [324, 91],
    [296, 103],
    [320, 103],
  ])
    b.lamp(lx, lz);

  // Freight Siding Gate (#9) — bossOpens on Counting Sheep defeat!
  b.carve(329, 88, 329, 91, F.CONCRETE);
  const sidingGate = b.door(329, 88, 329, 91, 'fence', 'Freight siding gate');

  // --- 1O. Snoozeland Freight Siding & Tanker 13 (6.29–6.30, 62 m due E of Dream Wheel!) ---
  b.carve(330, 71, 346, 96, F.CONCRETE); // East Freight Approach (holds 6.28 reach rect STRICTLY PAST #9!)
  lay.zone('freight_siding', {
    x: 262,
    z: 36,
    w: 85,
    d: 35,
    lv: 1,
    floor: F.CONCRETE,
    area: 'industrial',
    dressing: 'industrial',
  });
  b.paint(264, 40, 344, 68, F.ASPHALT);
  fence(262, 35, 347, 35, 2.4);
  fence(262, 71, 329, 71, 2.4);
  fence(330, 97, 347, 97, 2.4);
  fence(347, 36, 347, 56, 2.4);
  fence(347, 61, 347, 96, 2.4);

  // Steel rail spurs running straight east out toward the Freight Monorail Pier!
  b.rail(262, 59, 347, 59);
  b.rail(262, 49, 336, 49);

  // Hero Tanker 13 (6x2 tank:tanker13 at 265..270, 58..59 — 62 m due east of Dream Wheel Hub 237,59!)
  b.prop('tank', 265, 58, 6, 2, { look: 'tanker13', color: 0xb9a6ee });
  // Cloud Monorail Freight Shuttle coupled right east of Tanker 13 (facing +x east via rot: -Math.PI/2!).
  b.prop('bus', 273, 58, 8, 2, { look: 'monorail', color: 0x2bb3c2, rot: WEST });
  // All 3 shutoff valves (6.29 collect) directly ON / immediately flanking Tanker 13!
  b.item('part', 'valves', 264, 59, 'Tanker 13 west manifold valve');
  b.item('part', 'valves', 267, 57, 'Tanker 13 north catwalk valve');
  b.item('part', 'valves', 269, 60, 'Tanker 13 south undercarriage valve');
  b.note(
    267,
    56,
    'Tanker 13 waybill',
    'HUSH WORKS TANKER #13 — HX-9 CONCENTRATE. Capacity: 80% remaining. Diverted per G. Pell 02:10 coast freight to Snoozeland Siding. KEEP VALVES SEALED!',
    'card',
  );
  // Heavy Steel Coupling Pin (6.30 carry) at Siding Winch Rack (308, 43) -> carry ~76 m through yard cover to coupler!
  b.item('part', 'coupling', 308, 43, 'Heavy steel coupling pin');
  b.prop('gen', 308, 41, 1, 1, { color: 0x54506e }); // winch housing behind pin (1x1 PROP_SIZE clean!)

  // Industrial freight containers, crates, rail-yard cover & supply drops across siding.
  for (const [cx, cz, w, d, col] of [
    [286, 44, 4, 2, 0x2bb3c2],
    [296, 52, 4, 2, 0xf08fb2],
    [318, 44, 4, 2, 0xfff3b0],
    [322, 62, 4, 2, 0xb9a6ee],
    [286, 64, 3, 2, 0x54506e],
  ])
    b.prop('crate', cx, cz, w, d, { color: col });
  b.prop('pallet', 336, 76, 3, 2);
  b.prop('barrier', 334, 83, 2, 1, { color: 0xffd43b });
  for (const [bx, bz] of [
    [275, 44],
    [294, 40],
    [314, 56],
    [332, 52],
    [340, 64],
  ])
    b.prop('barrel', bx, bz, 1, 1, { color: 0xffd43b });
  b.pick('ammo', 274, 55);
  b.pick('ammo', 310, 44);
  b.pick('medkit', 320, 48);
  b.pick('firebomb', 298, 55);
  b.pick('duck', 338, 72);
  b.waysign('road', 343, 56, E, { face: WEST, text: 'MONORAIL PIER', color: 0x2bb3c2 });
  b.trail(338, 80, N);
  // Staggered freight-yard container/crate stacks at x=303..308 (breaks both 162 m siding runs <= 78 m;
  // keeps Tanker 13 (265..270,58..59) sightline from Ferris Wheel / Fog Terrace and Coupling Pin (308,43) clear)
  b.prop('container', 303, 40, 2, 6, { color: 0x2bb3c2 });
  for (const z of [40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50]) b.prop('crate', 305, z, 1, 1, { color: 0x54506e });
  b.prop('container', 307, 49, 2, 6, { color: 0xf08fb2 });
  for (const z of [51, 52, 53, 54, 55, 56, 57, 58]) b.prop('crate', 309, z, 1, 1, { color: 0xfff3b0 });
  b.prop('container', 303, 58, 2, 6, { color: 0xb9a6ee });
  for (const z of [58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68]) b.prop('crate', 305, z, 1, 1, { color: 0x54506e });
  b.label('FREIGHT SIDING', 300, 50, 16, SLATE, E);
  for (const [lx, lz] of [
    [268, 54],
    [282, 54],
    [296, 46],
    [310, 46],
    [326, 46],
    [338, 58],
    [304, 65],
    [338, 82],
  ])
    b.lamp(lx, lz);

  // Freight Pier Gate (#10) in continuous x=347 seawall!
  b.carve(347, 57, 347, 60, F.CONCRETE);
  const pierGate = b.door(347, 57, 347, 60, 'fence', 'Freight pier gate');

  // --- 1P. Foggy Freight Monorail Pier (6.31 — 110 tiles damp planks over F.WATER -> Nine-Tier Tower!) ---
  // Main pier approach (348..437, 56..61, F.SIDEWALK over lv 0 F.WATER -> damp #8f7a6e planks + pilings!).
  lay.elevatedDeck({
    id: 'freight_pier',
    x0: 348,
    z0: 56,
    x1: 437,
    z1: 61,
    lv: 1,
    floor: F.SIDEWALK,
    openSides: ['north', 'south', 'east', 'west'],
    pillars: false,
    cover: false,
    lamps: false,
  });
  // Elevated concrete monorail guideway piers along north edge (z=54, decorative structural rail beam).
  for (let gx = 354; gx <= 416; gx += 12)
    b.prop('pillar', gx, 56, 2, 1, { look: 'guideway', color: 0xaeb7c6 });
  // Mid-pier baggage kiosks, luggage carts, bollards & shelter alcoves (NOT a barren plank!).
  for (const [kx, kz, col] of [
    [364, 57, 0x2bb3c2],
    [394, 60, 0xf08fb2],
    [418, 57, 0xfff3b0],
  ])
    b.prop('counter', kx, kz, 2, 1, { color: col });
  for (const [cx, cz] of [
    [358, 60],
    [404, 60],
  ])
    b.prop('crate', cx, cz, 1, 1, { color: 0x8f7a6e });
  for (const [cx, cz] of [
    [374, 57],
    [388, 57],
    [412, 60],
    [428, 60],
  ])
    b.prop('pallet', cx, cz, 1, 1);
  for (const [bx, bz] of [
    [368, 60],
    [400, 57],
    [420, 60],
  ])
    b.prop('barrel', bx, bz, 1, 1, { color: 0xffd43b });
  b.pick('ammo', 366, 59);
  b.pick('plaster', 396, 58);
  b.pick('ammo', 420, 58);
  b.pick('duck', 406, 58);
  clue(432, 58, E, 'memo'); // Pell Beat 4 (HQ board-meeting agenda on solid pier deck!)
  b.label('FREIGHT PIER', 396, 58.5, 16, SLATE, E);
  // Yellow fog beacons guiding the walk through heavy #cfd8e6 sea mist!
  for (let px = 354; px <= 446; px += 12) b.lamp(px, 58.5);

  // Front 20-tile Splash Cannon Drown Killzone:
  // Lane A: 2 tiles (4 m) wide at 438..457, 57..58 (0.22 m broken bull-rails, pure F.WATER N & S!)
  b.carve(438, 57, 457, 58, F.SIDEWALK);
  // Lane B: 2 tiles (4 m) wide North Service Catwalk at 424..457, 53..54 (pure F.WATER z<=52 & z=55..56!)
  b.carve(424, 53, 457, 54, F.SIDEWALK);
  b.carve(424, 55, 425, 56, F.SIDEWALK); // west link from Main Pier so 100% of Lane B is walkable!
  b.lamp(434, 53.5);
  b.lamp(448, 53.5);

  // CP3 Ticket Queue Bridge & Walk (sealed from Station Apron by open water 456..457,59..61 & wall z=61!).
  b.carve(453, 59, 455, 64, F.SIDEWALK);
  b.carve(456, 62, 460, 64, F.SIDEWALK);
  bldg(458, 61, 460, 61, STOREY); // solid south wall separating Ticket Queue from Splash Cannon!
  b.waysign('post', 455, 62, E, { text: 'MONORAIL STATION', color: 0x2bb3c2 });
  b.lamp(454, 62);
  b.lamp(458, 63);

  // Locked pier gates at x=458 sealing Station Apron during 6.31 (opened in 6.32b for 6.33 hordes!):
  // Airtight south jamb fence post at (458, 59) prevents diagonal corner skim past pierLaneAGate!
  fence(458, 59, 458, 59, 2.2);
  b.carve(458, 57, 458, 58, F.CONCRETE);
  const pierLaneAGate = b.door(458, 57, 458, 58, 'fence', 'Main pier gate');
  b.carve(458, 53, 458, 54, F.CONCRETE);
  const pierLaneBGate = b.door(458, 53, 458, 54, 'fence', 'North catwalk gate');

  // --- 1Q. Monorail Pier Ticket Booth CP3 (6.32 — backs Splash Cannon, red north shutter!) ---
  wallBox(461, 59, 469, 67, STOREY);
  lay.zone('monorail_booth', {
    x: 462,
    z: 60,
    w: 7,
    d: 7,
    lv: 1,
    floor: F.SAFE,
    dressing: 'transit',
  });
  b.carve(461, 62, 461, 64, F.SAFE);
  const pierBoothDoor = b.door(461, 62, 461, 64, 'shutter', 'Monorail booth door');
  b.carve(464, 59, 466, 59, F.SAFE);
  const cp3ExitDoor = b.door(464, 59, 466, 59, 'shutter', 'Monorail platform gate');
  const boothExit = b.obj('lever', 467, 60, 'Open the monorail platform gate');

  b.prop('desk', 463, 65, 2, 1, { color: 0x2bb3c2 });
  b.note(
    465,
    63,
    'Station logbook',
    'CLOUD MONORAIL FREIGHT PIER. 1:55 p.m. Gentleman in one silk slipper boarded passenger shuttle to HQ. Freight car left on siding. Fog too thick to see end of pier.',
    'book',
  );
  for (const [k, x, z] of [
    ['bubble', 462, 60],
    ['autoshotgun', 463, 60],
    ['rifle', 462, 61],
    ['stargazer', 463, 61],
    ['ammo', 467, 65],
    ['ammo', 468, 65],
    ['medkit', 467, 62],
    ['medkit', 468, 62],
    ['medkit', 467, 63],
    ['medkit', 468, 63],
    ['espresso', 465, 65],
    ['espresso', 466, 65],
    ['armor', 462, 65],
    ['duck', 468, 61],
  ] as const)
    b.pick(k, x, z);
  b.label('MONORAIL TICKET BOOTH', 465, 63, 10, CREAM, N);
  b.lamp(465, 63);

  // --- 1R. Big Hold On: Freight Monorail Station Apron (6.33 — Splash Cannon + Lanes A/B/C!) ---
  b.carve(459, 53, 476, 58, F.CONCRETE); // wide 6-tile north apron in front of CP3 red shutter!
  b.carve(459, 59, 460, 60, F.CONCRETE); // Splash Cannon sandbag nest salient backed by CP3 west wall (461,60) & queue wall (z=61)!
  b.carve(470, 59, 476, 63, F.CONCRETE); // SE apron receiving Lane C Beach Stairs!
  // Low imperfect apron cover (kept well clear of water drown edges!).
  b.prop('barrier', 463, 55, 1, 1, { look: 'sandbags' });
  b.prop('barrel', 462, 54, 1, 1, { color: 0xffd43b });
  b.prop('barrier', 473, 61, 1, 1, { look: 'sandbags' });

  // Splash Cannon Mount (459, 60, '-x') + Canon Lore Note #15 on open apron (460, 60)!
  b.mount('splash', 459, 60, '-x');
  b.note(
    460,
    60,
    'Splash Cannon plaque',
    'SNOOZELAND FIRE CREW SPLASH CANNON. High-pressure sea-water jet (12 m/s). For pier fires & crowd clearance—DO NOT aim at pier staff over open water!',
    'card',
  );

  // Lane C Beach Stairs Gate (#15) at 470..472, 64 (14–16 m off-flank behind CP3, outside cannon arc!).
  b.carve(470, 64, 472, 64, F.CONCRETE);
  const beachStairsGate = b.door(470, 64, 472, 64, 'fence', 'Beach stairs gate');

  // Monorail Charger Console (465, 56 — <= 10 path tiles from Splash Cannon!) + Big Hold On Supply Stand (kept!).
  const charger = b.obj('terminal', 465, 56, 'Charge the freight monorail');
  for (const [k, x, z] of [
    ['medkit', 463, 54],
    ['medkit', 464, 54],
    ['medkit', 466, 54],
    ['medkit', 467, 54],
    ['ammo', 463, 57],
    ['ammo', 464, 57],
    ['duck', 466, 57],
    ['firebomb', 467, 57],
    ['espresso', 468, 55],
    ['espresso', 468, 56],
  ] as const)
    b.pick(k, x, z);

  // Tactical Big Hold On lane callouts for the gunner & flank defenders.
  b.deco('sign', 457.2, 57.5, {
    w: 2.2,
    h: 0.55,
    y: 2.3,
    rot: E,
    text: 'MAIN PIER (A)',
    color: 0xffd43b,
  });
  b.deco('sign', 457.2, 53.5, {
    w: 2.2,
    h: 0.55,
    y: 2.3,
    rot: E,
    text: 'CATWALK (B)',
    color: 0xffd43b,
  });
  b.deco('sign', 471.0, 63.5, {
    w: 2.4,
    h: 0.55,
    y: 2.3,
    rot: N,
    text: 'BEACH STAIRS (C)',
    color: 0xff5a5a,
  });
  b.label('MAIN PIER (A)', 448, 57.5, 11, GOLD, WEST);
  b.label('CATWALK (B)', 446, 53.5, 11, GOLD, WEST);
  b.label('BEACH STAIRS (C)', 471, 63, 10, RED, N);
  b.density(458, 52, 478, 65, 0);
  for (const [lx, lz] of [
    [460, 55],
    [466, 55],
    [473, 55],
    [473, 62],
  ])
    b.lamp(lx, lz);

  // Wide Boarding Stairs climbing +x onto Grounded lv 2 Cloud Monorail Station (477..479, 55..58).
  b.stairs(477, 55, 479, 58, '+x', F.CONCRETE);

  // =========================================================================
  // 2. STOREY 2 — BANDSTAND GAZEBO, HAUNTED HOUSE ATTIC, NAP PAVILION
  //    MEZZANINE & GROUNDED CLOUD MONORAIL STATION
  // =========================================================================
  b.level(2);

  // Carousel Bandstand Gazebo (6.17, lv 2 — outdoor F.SIDEWALK, NEVER F.WOOD!)
  lay.elevatedDeck({
    id: 'carousel_gazebo',
    x0: 157,
    z0: 71,
    x1: 166,
    z1: 80,
    lv: 2,
    floor: F.SIDEWALK,
    openSides: ['north', 'south', 'east', 'west'],
    pillars: false,
    cover: false,
    lamps: false,
  });
  b.deco('canopy', 157, 71, { x1: 167, z1: 81, y: 3.4, color: 0xf08fb2 });
  b.prop('barrel', 164, 73, 1, 1, { color: 0xffd43b });
  b.prop('bench', 158, 72, 2, 1, { color: 0xfff3b0 });
  b.pick('rifle', 162, 74);
  b.pick('ammo', 161, 75);
  b.label('BANDSTAND', 161.5, 75.5, 11, CREAM, S);
  b.lamp(161.5, 75.5);

  // Haunted House Attic Control Booth & Upper Gallery (6.19, lv 2 — explicit walls + b.open stairwells!)
  wallBox(174, 12, 224, 34, STOREY);
  lay.zone('haunted_attic', {
    x: 175,
    z: 13,
    w: 49,
    d: 21,
    lv: 2,
    floor: F.INTERIOR,
    area: 'haunted',
    dressing: 'cabin',
  });
  // Explicit b.open over BOTH stairwells (zero walls blocking top landing!).
  b.open(177, 28, 179, 30);
  b.open(209, 25, 211, 27);
  // Attic Control Booth Switch swA (182, 18, lv 2) + Canon Lore Note #4!
  const swA = b.obj('lever', 182, 18, 'Throw Attic Control Booth breaker');
  b.note(
    182,
    20,
    "Electrician's tag",
    'HAUNTED HOUSE BREAKER RULE: Attic Booth (upstairs) and Crypt Exit (east hall) MUST be pulled together to release backstage fire door.',
    'card',
  );
  b.prop('counter', 176, 14, 3, 1, { look: 'counter_kit', skin: { body: 0x3b2854 } });
  b.prop('shelf', 190, 14, 2, 1, { look: 'shelf_kit', skin: 'library' });
  b.prop('desk', 202, 14, 2, 1, { look: 'desk_kit', skin: 'office' });
  b.prop('bench', 218, 16, 1, 2, { color: 0x3b2854 });
  b.prop('bench', 196, 26, 2, 1, { color: 0x3b2854 });
  b.pick('ammo', 184, 15);
  b.pick('medkit', 218, 22);
  b.label('ATTIC BOOTH', 186, 18, 12, LAV, E);
  for (const [lx, lz] of [
    [181, 18],
    [194, 19],
    [208, 19],
    [219, 20],
  ])
    b.lamp(lx, lz);

  // Nap Pavilion Full Entry->Exit Mezzanine Gallery (6.26, lv 2 — overlooking 140 beds!)
  wallBox(270, 110, 347, 146, STOREY);
  lay.elevatedDeck({
    id: 'nap_mezzanine_n',
    x0: 271,
    z0: 111,
    x1: 346,
    z1: 115,
    lv: 2,
    floor: F.INTERIOR,
    openSides: ['north', 'south', 'east', 'west'],
    pillars: false,
    cover: false,
    lamps: false,
  }); // North Mezzanine
  lay.elevatedDeck({
    id: 'nap_mezzanine_s',
    x0: 271,
    z0: 141,
    x1: 346,
    z1: 145,
    lv: 2,
    floor: F.INTERIOR,
    openSides: ['north', 'south', 'east', 'west'],
    pillars: false,
    cover: false,
    lamps: false,
  }); // South Mezzanine
  lay.elevatedDeck({
    id: 'nap_mezzanine_w',
    x0: 271,
    z0: 116,
    x1: 276,
    z1: 140,
    lv: 2,
    floor: F.INTERIOR,
    openSides: ['north', 'south', 'east', 'west'],
    pillars: false,
    cover: false,
    lamps: false,
  }); // West Mezzanine
  lay.elevatedDeck({
    id: 'nap_mezzanine_e',
    x0: 341,
    z0: 116,
    x1: 346,
    z1: 140,
    lv: 2,
    floor: F.INTERIOR,
    openSides: ['north', 'south', 'east', 'west'],
    pillars: false,
    cover: false,
    lamps: false,
  }); // East Mezzanine
  b.areaStyle(271, 111, 346, 145, 'pavilion', 'boardwalk');
  // Central open atrium well directly overlooking lv 1 F.CONCRETE terrazzo floor & 140 beds!
  b.open(277, 116, 340, 140);
  // Explicit b.open over BOTH Mezzanine stairwells!
  b.open(342, 137, 344, 139);
  b.open(272, 117, 274, 119);
  for (const [bx, bz] of [
    [292, 112],
    [322, 112],
    [292, 144],
    [322, 144],
  ])
    b.prop('bench', bx, bz, 2, 1, { color: 0xffd6e3 });
  b.pick('ammo', 308, 113);
  b.pick('espresso', 273, 130);
  b.waysign('hang', 274, 122, N, { text: 'VIP SUITE', color: 0xb9a6ee });
  b.label('NAP MEZZANINE', 308, 113, 13, PINK, WEST);
  for (const [lx, lz] of [
    [284, 113],
    [308, 113],
    [332, 113],
    [343, 128],
    [273, 128],
  ])
    b.lamp(lx, lz);

  // Grounded Cloud Monorail Station Platform (6.34, lv 2 — 480..499, 51..65 over storeys.ts pilings!)
  lay.elevatedDeck({
    id: 'monorail_station',
    x0: 480,
    z0: 51,
    x1: 499,
    z1: 65,
    lv: 2,
    floor: F.CONCRETE,
    openSides: ['north', 'south', 'east', 'west'],
    pillars: false,
    cover: false,
    lamps: false,
  });
  b.deco('canopy', 480, 51, { x1: 500, z1: 66, y: 4.0, color: 0x2bb3c2 });
  b.deco('truss', 481, 55, { x1: 499, z1: 55, y: 3.6, color: 0xcfd8e6 });
  b.deco('truss', 481, 61, { x1: 499, z1: 61, y: 3.6, color: 0xcfd8e6 });
  // BOTH Coupled Tanker 13 (481..486) & Cloud Monorail (488..495, facing +x east!) 100% grounded on platform!
  b.prop('tank', 481, 52, 6, 2, { look: 'tanker13', color: 0xb9a6ee });
  b.prop('bus', 488, 52, 8, 2, { look: 'monorail', color: 0x2bb3c2, rot: WEST });
  // Guideway extension continuing east past locomotive into sea mist toward Nine-Tier Tower!
  b.prop('pillar', 497, 52, 3, 2, { look: 'guideway', color: 0xaeb7c6 });
  // Escape Car Safe Room (487..495, 57..61, F.SAFE) leaving full 2-tile (4 m) promenade z=54..55!
  wallBox(486, 56, 496, 62, STOREY);
  lay.zone('monorail_escape', {
    x: 487,
    z: 57,
    w: 9,
    d: 5,
    lv: 2,
    floor: F.SAFE,
    dressing: 'transit',
  });
  b.carve(486, 58, 486, 60, F.SAFE);
  const monoDoor = b.door(486, 58, 486, 60, 'shutter', 'Monorail doors');
  b.prop('bench', 490, 57, 2, 1, { color: 0xffd6e3 });
  b.prop('bench', 490, 61, 2, 1, { color: 0xfff3b0 });
  b.label('CLOUD MONORAIL', 491, 59, 10, PINK, WEST);
  b.density(480, 51, 499, 65, 0);
  b.lamp(483, 55);
  b.lamp(491, 55);
  b.lamp(491, 59);

  // =========================================================================
  // 3. BURST ROOMS (B1–B5) & IDENTICAL FLUSH FAKE DOORS (F1–F5) — ZERO IN HAUNTED HOUSE!
  // =========================================================================
  b.level(1);
  // B1 & F1: Main Street North Wall (z=77, >= 36 tiles from Ticket Hall).
  b.burstRoom(R(46, 71, 52, 76), R(48, 77, 49, 77), '+z', {
    trigger: 'behind',
    size: 16,
    special: 'leaper',
  });
  b.fakeDoor(82, 77, 83, 77, '+z');

  // B2 & F2: Main Street South Wall (z=96, >= 48 tiles from Ticket Hall & >= 28 tiles from Carousel).
  b.burstRoom(R(106, 97, 112, 102), R(108, 96, 109, 96), '-z', {
    trigger: 'either',
    size: 16,
    special: 'charger',
  });
  b.fakeDoor(60, 96, 61, 96, '-z');

  // B3 & F3: Backstage Wardrobe North Wall (z=12, >= 20 tiles from Breakroom exit).
  bldg(243, 6, 251, 11, STOREY);
  b.burstRoom(R(244, 7, 250, 11), R(246, 12, 247, 12), '+z', { trigger: 'fuse', size: 12 });
  b.fakeDoor(257, 12, 258, 12, '+z');

  // B4 & F4: Midway Carnival South Booth Wall (z=171, flush onto south sidewalk z=170).
  bldg(277, 171, 285, 176, 6.8);
  b.burstRoom(R(278, 172, 284, 175), R(280, 171, 281, 171), '-z', {
    trigger: 'either',
    size: 16,
    special: 'charger',
  });
  b.fakeDoor(306, 171, 307, 171, '-z');

  // B5 & F5: Freight Pier South Freight Shed Kiosk (z=61, >= 33 tiles from pierGate & >= 80 from CP3).
  bldg(377, 62, 385, 66, STOREY);
  bldg(377, 61, 385, 61, STOREY);
  b.burstRoom(R(378, 62, 384, 65), R(380, 61, 381, 61), '-z', {
    trigger: 'behind',
    size: 14,
    special: 'piggyback',
  });
  bldg(354, 61, 360, 65, STOREY);
  b.fakeDoor(356, 61, 357, 61, '-z');

  // =========================================================================
  // 4. UNDER-BED HIDE SPOTS (24 across the park, 10 centerpiece Nap Pavilion beds, 0 in safe rooms!)
  // =========================================================================
  b.level(1);
  for (const [hx, hz, f] of [
    // Main Street & Shops (4)
    [27, 75, '-z'],
    [30, 91, '-z'],
    [43, 98, '+z'],
    [86, 82, '+z'],
    // Carousel & Mirror House (3)
    [140, 72, '+z'],
    [174, 99, '-z'],
    [212, 74, '+z'],
    // Haunted House & Backstage Wardrobe (4)
    [176, 35, '+z'],
    [196, 28, '+z'],
    [240, 41, '-z'],
    [257, 25, '+z'],
    // Midway Carnival (2)
    [272, 160, '+z'],
    [318, 164, '-z'],
    // Nap Pavilion Centerpiece Hides (10 across bed rows!)
    [280, 117, '+x'],
    [288, 117, '+x'],
    [296, 121, '+x'],
    [304, 121, '+x'],
    [313, 126, '-x'],
    [321, 126, '-x'],
    [329, 131, '-x'],
    [337, 131, '-x'],
    [284, 136, '+x'],
    [318, 136, '+x'],
  ] as const)
    b.hide(hx, hz, f);

  b.level(0);
  b.hide(305, 103, '-z'); // Parade Plaza under-stage pit crate (#24!)
  b.level(1);

  // =========================================================================
  // 5. WANDERER DENSITY TUNING
  // =========================================================================
  b.density(14, 78, 135, 95, 1.1);
  b.density(173, 67, 215, 101, 1.05);
  b.density(175, 13, 223, 52, 1.0);
  b.density(239, 13, 260, 43, 1.0);
  b.density(216, 83, 256, 156, 1.05);
  b.density(258, 148, 346, 175, 1.05);
  b.density(271, 111, 346, 145, 1.25); // Nap Pavilion densely packed with quiet sleepers!
  b.density(262, 36, 346, 70, 0.95);
  b.density(348, 56, 452, 61, 0.9);

  // =========================================================================
  // 6. QUEST STEPS (19 main steps + 4 safe-room exits = 23 steps, docs/campaign2.md)
  // =========================================================================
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
  b.reach(R(133, 78, 136, 95, 1), {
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
  b.reach(R(190, 62, 195, 65, 1), {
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
  b.gather(R(226, 26, 237, 37, 1), {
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
  b.reach(R(241, 45, 246, 48, 1), {
    objective: 'Take the staff path to the wheel',
    radio: [
      ['Nori', 'Hundreds of sheep masks on racks. What were they planning for next weekend?'],
      ['Mochi', "Straight to the Ferris wheel base! Let's get eyes over this fog!"],
    ],
  });
  // 6.22 — hold: 50 aligned with RIDE.duration = 50; opens: [fogTerraceGate] prevents early spoil!
  b.ride(wheelSwitch, {
    objective: 'Ride the Ferris wheel over the fog',
    horde: true,
    hold: 50,
    cue: 'ferris',
    ride: { at: [237, 59, 1], r: 8.5, hubY: 14.7, face: '+x' },
    area: R(233, 62, 240, 66, 1),
    opens: [fogTerraceGate],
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
  b.reach(R(258, 150, 262, 155, 1), {
    objective: 'Follow the drained log-flume trench',
    radio: [
      ['Pip', "They're dropping in from above! Watch the walls!"],
      ['Taro', 'Narrow trough, no room to dawdle. Keep moving up to the carnival stairs.'],
      ['Mochi', 'Climb out by the midway booths! Keep your heads up!'],
    ],
  });
  // 6.25
  b.reach(R(340, 148, 345, 153, 1), {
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
  // 6.26 — Step.area sits in velvet vestibule outside flush vipDoor (275..278, 104)!
  b.quiet(R(274, 105, 279, 109, 1), {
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
  b.gather(R(271, 92, 282, 103, 1), {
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
  // 6.28 — reach rect STRICTLY PAST bossOpens sidingGate; bossSpots cross hurdle z=81 & stay z <= 97!
  b.reach(R(332, 86, 336, 93, 1), {
    objective: 'Defeat Counting Sheep in the plaza',
    boss: 'sheep',
    bossAt: [308, 89, 1],
    bossSpots: [
      [300, 84, 1],
      [304, 82, 1],
      [308, 78, 1],
      [312, 82, 1],
      [318, 86, 1],
      [318, 93, 1],
      [312, 97, 1],
      [304, 97, 1],
      [298, 93, 1],
      [298, 86, 1],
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
  b.carry('coupling', R(270, 56, 273, 61, 1), {
    objective: 'Carry the coupling pin to Tanker 13',
    opens: [pierGate],
    radio: [
      ['Dot', "That coupling pin's solid steel, sweet pea. One carries, three cover!"],
      ['Pip', 'Heavy parcel delivery! Sidearm only—watch my back!'],
      ['Mochi', "Pin's in! Tanker 13 is hitched! Follow the monorail down the pier!"],
    ],
  });
  // 6.31
  b.reach(R(455, 62, 460, 64, 1), {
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
  b.gather(R(462, 60, 468, 66, 1), {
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
    opens: [cp3ExitDoor, pierLaneAGate, pierLaneBGate, beachStairsGate],
    radio: [
      ['Pip', 'Is that a giant firehose turret on the pier? Splash Cannon!'],
      ['Taro', "Mind those stairs coming up from the beach behind it. That's our blind side."],
    ],
  });
  // 6.33 — THE BIG HOLD ON (150 s, Splash Cannon, Lanes A/B drown & Lane C beach flank!)
  b.use(charger, {
    objective: 'Charge the freight monorail',
    hold: 150,
    big: true,
    horde: true,
    cue: 'monorail',
    at: [465, 56, 1],
    lanes: {
      A: [R(416, 57, 437, 58, 1)],
      B: [R(426, 53, 442, 54, 1)],
      C: [R(468, 68, 477, 74, 0)],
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
  b.gather(R(487, 57, 495, 61, 2), {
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
