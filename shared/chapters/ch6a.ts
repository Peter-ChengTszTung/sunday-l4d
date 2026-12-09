// Chapter 6, part 1: "Daydream" — The Boardwalk. 1:30 p.m., hard coastal sun turning toward offshore sea fog.
// Brief: docs/campaign2.md, "Part 1: The Boardwalk" (steps 6.1 to 6.15). Look spec: docs/ch6-look-spec.md.
//
// Three storeys (levels = 3):
//   Storey 0 (y = 0):   Pillow Point Beach (sand & wet-sand surf), sea & boat channel (F.WATER), lower fisherman's
//                       catwalk under the pier, Seafront Aquarium chiller basement, and the flooded highway underpass.
//   Storey 1 (y = 4.2): Seawall road (Dot's No. 9), Pillow Point Boardwalk & pastel shops, Pier Square kiosks, Penny
//                       Arcade & back alley, wedged Snoozle Parade Float, Pierhead Bathhouse, jetty drawbridge & long
//                       pier, Seafront Aquarium gift shop, blue glass shark tunnel, concourse, touch-pool store,
//                       Aquarium Pump Control Room (CP3), and the Snoozeland Ticket Hall (part-end safe room).
//   Storey 2 (y = 8.4): Shop-awning catwalk above the parade float pinch, Main Lifeguard Tower cab, drawbridge winch
//                       cabin, and the Aquarium overhead filter gantry.
//
// Tile coordinates: x grows east, z grows south. Yaw 0 = +z (south), PI/2 = +x (east), -PI/2 = -x (west), PI = -z (north).
import { LevelBuilder, F, WALL, hash2, type Theme } from '../level';

export const META = {
  id: 'ch6a',
  title: 'Daydream',
  subtitle: 'The Boardwalk',
  no: 6,
  part: 1,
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
  CYAN = '#4fd4f0';
const STOREY_H = 4.2;
const CARS = [0xffd6e3, 0xfff3b0, 0x2bb3c2, 0xf08fb2, 0xc7e8e4, 0xf7caa8, 0xe8e3f0, 0x9cd8e4];

/** 1:30 p.m. hard coastal sun: butter-cream horizon, turquoise sky, clear afternoon air, lavender fog bank offshore. */
const THEME: Theme = {
  time: 'day',
  sky: [0xfff3b0, 0x8ad6eb, 0x2b8ac4],
  fog: 0xcfe8f2,
  fogNear: 75,
  fogFar: 220,
  buildings: [0xfff3b0, 0xffd6e3, 0x2bb3c2, 0xf7caa8, 0xc7e8e4, 0xf08fb2, 0xe8e3f0],
  floors: {
    [F.ASPHALT]: 0x626576,
    [F.CONCRETE]: 0xb2bac7,
    [F.SIDEWALK]: 0xc89d6c, // Sun-bleached outdoor boardwalk & pier planks (F.WOOD is indoor/roofed)
    [F.SAFE]: 0xf4dfb4,
    [F.DIRT]: 0xf2dfaa, // Bright white-cream beach sand
    [F.GRASS]: 0x9cc476,
    [F.WATER]: 0x2e9ab8, // Sunlit coastal surf
    [F.INTERIOR]: 0xf3e2da,
    [F.WOOD]: 0x9b7454, // Indoor timber (shops, arcade, bathhouse trim)
    [F.TILES]: 0xcfe6ee, // Aquarium & underpass tiles
  },
};

const INTRO =
  '1:30 p.m. At the county line the convoy turned north for the reception camp, and Dot turned the No. 9 south into the edge of the fog. Sand and sleepwalkers choke the sea wall road at Pillow Point, so she parks outside the boardwalk lifeguard station and the team goes on foot. The afternoon sun is fierce, the sea fog sits waiting just off the pier, and Snoozeland lies beyond the aquarium.';

export function build() {
  const W = 368,
    H = 124;
  const b = new LevelBuilder(W, H, 3);

  let ci = 0;
  const car = (x: number, z: number, w = 2, d = 1, color?: number) => {
    b.prop('car', x, z, w, d, {
      color: color ?? CARS[ci++ % CARS.length],
      rot: (w > d ? Math.PI / 2 : 0) + (hash2(x, z) - 0.5) * 0.14,
    });
  };
  const lightbox = (
    x: number,
    z: number,
    rot: number,
    text: string,
    o: { w: number; h: number; y: number; color: number; color2: number },
  ) => b.deco('lightbox', x, z, { rot, text, ...o });

  // Baseline storey-0 wall height 8.4 m (2 storeys) under landward buildings/blocks so Sight and arch.ts match cleanly;
  // seaward of z = 33 is open beach (F.DIRT) and surf (F.WATER), leaving the seawall cleanly clamped under the z = 32 boardwalk!
  b.walls(0, 0, W - 1, H - 1, WALL.BUILDING, 8.4);
  for (let z = 0; z <= 3; z++)
    for (let x = 0; x < W; x++)
      b.walls(x, z, x, z, WALL.BUILDING, 7 + Math.floor(hash2(Math.floor(x / 3), z) * 3) * 2.2);

  // ------------------------------------------------------------------
  // 0. Storey 0 terrain: seawall, Pillow Point Beach, surf/boat channel, lower fisherman's catwalk, chiller basement, underpass
  // ------------------------------------------------------------------
  // Stone seawall foundation along z = 32 (clamped cleanly to 4.2 m directly beneath the z = 32 boardwalk floor).
  b.walls(0, 32, 315, 32, WALL.ROCK, 8.4);

  // Pillow Point Beach (x 4..306, z 33..73): continuous bright sand from west seawall to Aquarium seawall (x 307).
  b.carve(4, 33, 306, 73, F.DIRT);
  // Coastal surf & boat channel (z 74..123 across the beach & pier span).
  b.carve(0, 74, W - 1, H - 1, F.WATER);
  // Scalloped wet-sand / surf shoreline along z 72..73 so Floaties wade visually out of shallow surf.
  for (const [x0, x1] of [
    [134, 142],
    [160, 170],
    [190, 202],
    [224, 236],
    [258, 270],
    [288, 300],
  ]) {
    b.carve(x0, 72, x1, 73, F.WATER);
  }
  // Solid Aquarium foundation under the Plant Wing / Ticket Hall / East shops (clamped to 4.2 m under storey-1 floors).
  b.walls(283, 34, 366, 74, WALL.BUILDING, 8.4);
  b.walls(249, 4, 267, 22, WALL.BUILDING, 8.4);

  // Concrete groynes dividing the beach into surf coves (2.0 m low rock walls, open pass around ends).
  const groyne = (x: number, z0: number, z1: number) => {
    b.fill(x, z0, x + 1, z1);
    b.walls(x, z0, x + 1, z1, WALL.ROCK, 2.0);
  };
  groyne(278, 33, 65); // Groyne 1: meets seawall at z 32, walk south around z 66..71
  groyne(242, 42, 73); // Groyne 2: walk north around z 35..41
  groyne(174, 33, 65); // Groyne 3: meets seawall at z 32, walk south around z 66..71
  groyne(148, 42, 73); // Groyne 4: walk north around z 35..41 (guards east approach to Lifeguard Brute cove)

  // Beach dressing: striped shade tents, sunbeds, props, critters.
  for (const [x, z, col] of [
    [292, 42, 0xf08fb2],
    [260, 46, 0x2bb3c2],
    [222, 54, 0xfff3b0],
    [162, 44, 0xf08fb2],
    [134, 54, 0x2bb3c2],
  ] as const) {
    b.prop('tent', x, z, 3, 2, { color: col });
  }
  for (const [x, z] of [
    [288, 56],
    [254, 58],
    [228, 42],
    [206, 60],
    [166, 58],
    [136, 62],
  ]) {
    b.prop('bed', x, z, 2, 1, { look: 'mattress', color: 0xffd6e3 });
  }
  b.hide(288, 56, '+z');
  b.hide(254, 58, '+z');
  b.hide(166, 58, '+z');
  b.prop('van', 112, 52, 3, 1, { color: 0xfff3b0 });
  b.prop('rock', 108, 42, 3, 3);
  b.prop('rock', 110, 62, 3, 3);
  b.prop('barrel', 130, 48, 1, 1, { color: 0xff5a5a });
  b.deco('critters', 266, 69, { text: 'duck' });
  b.deco('critters', 160, 70, { text: 'duck' });
  b.label('PILLOW POINT BEACH', 226, 58, 20, CREAM, E);
  b.label('EAST COVE', 134, 58, 14, ROSE, E);
  b.pick('ammo', 286, 64);
  b.pick('ammo', 234, 38);
  b.pick('medkit', 256, 52);
  b.pick('ammo', 184, 66);
  b.pick('duck', 168, 40);
  b.pick('medkit', 138, 46);
  b.pick('ammo', 124, 58);

  // Bathhouse beach stairs (storey 0 -> 1): 3 tiles wide (x 304..306, z 34..36), rising -z onto terrace z 33.
  b.stairs(304, 34, 306, 36, '-z', F.SIDEWALK);

  // Main Lifeguard Tower base (x 194..206, z 44..54): 2-tile-wide stairs 0->1 + service ladder.
  b.stairs(203, 48, 205, 49, '-x', F.SIDEWALK); // lands on storey 1 at x 202, z 48..49
  b.ladder(194, 52, '+x', F.SIDEWALK); // service ladder up from beach onto storey 1 at x 195, z 52
  b.prop('pillar', 195, 46, 1, 1, { color: 0xc89d6c });
  b.prop('pillar', 201, 46, 1, 1, { color: 0xc89d6c });
  b.prop('pillar', 195, 53, 1, 1, { color: 0xc89d6c });
  b.prop('pillar', 201, 53, 1, 1, { color: 0xc89d6c });

  // Timber Jetty Ramp (6.8 -> 6.9): 4 tiles wide (x 125..128, z 68..71), rising +z onto storey 1 drawbridge apron at z 72.
  b.stairs(125, 68, 128, 71, '+z', F.SIDEWALK);

  // Lower Fisherman's Catwalk under the Seafront Pier (storey 0, x 186..202, z 79..83): timber deck over water.
  b.carve(186, 79, 202, 83, F.SIDEWALK);
  b.ladder(188, 79, '-z', F.SIDEWALK); // climbs -z onto pier storey 1 at (188, 78); low end at (188, 80) on catwalk!
  b.prop('crate', 200, 80, 1, 1, { color: 0xc89d6c });
  b.prop('barrel', 200, 82, 1, 1, { color: 0x2bb3c2 });
  b.pick('ammo', 196, 81);
  b.pick('espresso', 198, 81);
  b.pick('duck', 194, 81);
  b.label("FISHERMAN'S CATWALK", 194, 81, 9, TEAL, E);

  // ------------------------------------------------------------------
  // 1. Storey 1 West: Seawall Road (Dot's No. 9), Lifeguard Station (6.1), Boardwalk & Shops (6.2)
  // ------------------------------------------------------------------
  b.level(1);

  // Seawall Road (x 2..15, z 11..32, F.ASPHALT) connected north-east round the station to boardwalk (x 16..24, z 14..22)
  // so Dot's No. 9 is physically reachable and visible straight out the station window.
  b.carve(2, 11, 15, 32, F.ASPHALT);
  b.carve(16, 14, 24, 22, F.ASPHALT);
  b.carve(19, 22, 23, 22, F.SIDEWALK);
  b.paint(2, 11, 5, 32, F.DIRT);
  b.paint(6, 11, 15, 13, F.DIRT);
  car(4, 15, 2, 1);
  car(4, 21, 2, 1);
  car(4, 27, 2, 1);
  // Dot's No. 9 bus parked directly outside the Lifeguard Station's north window, sand drifted round her bumper.
  b.prop('bus', 8, 15, 5, 2, { color: 0xffc533 });
  b.prop('barrier', 13, 15, 1, 2, { look: 'sandbags' });
  b.label('NO. 9', 10.5, 14.3, 12, GOLD, E);
  b.label('SEAWALL RD', 6.5, 29, 12, CREAM, S);

  // ---- 6.1 Start Safe Room: Boardwalk Lifeguard Station (x 9..16, z 21..28, F.SAFE)
  b.fill(8, 20, 17, 29);
  b.walls(8, 20, 17, 29, WALL.BUILDING, STOREY_H);
  b.carve(9, 21, 16, 28, F.SAFE);
  // Glass viewing window in north wall (z = 20, x 10..13) looking straight out at Dot's No. 9 bus!
  b.carve(10, 20, 13, 20, F.SAFE);
  b.prop('barrier', 10, 20, 4, 1, { look: 'glass' });
  const startDoor = b.door(17, 24, 17, 25, 'shutter', 'LIFEGUARD STATION');
  const radio = b.obj('radio', 16, 22, 'Radio Dot');
  b.prop('bench', 10, 27, 3, 1);
  b.prop('shelf', 9, 22, 1, 3, { color: 0x2bb3c2 });
  b.start([
    [11.5, 23.5],
    [13.5, 23.5],
    [11.5, 25.5],
    [13.5, 25.5],
  ]);
  b.pick('smg', 10, 22);
  b.pick('shotgun', 11, 22);
  b.pick('rifle', 12, 22);
  b.pick('bubble', 13, 22);
  b.pick('ammo', 10, 28);
  b.pick('ammo', 11, 28);
  b.pick('ammo', 12, 28);
  for (const x of [13, 14, 15, 16]) b.pick('medkit', x, 28);
  b.pick('duck', 11, 26);
  b.pick('duck', 12, 26);
  b.pick('bat', 14, 22);
  b.pick('espresso', 15, 22);
  b.note(
    14,
    24,
    'Tide board, Lifeguard Station',
    'PILLOW POINT PATROL. 1:00 p.m. Tide coming in. Strange lavender bank 400 yds offshore—NOT normal sea fog. Radio dead from town. Bus No. 9 parked on sea wall. Keep watch.',
    'whiteboard',
  );
  b.label('SAFE ROOM', 12.5, 24.5, 16, RED, E);
  b.label('LIFEGUARD STATION', 12.5, 26.2, 9, TEAL, E);
  b.lamp(12.5, 24.5);

  // ---- 6.2 Boardwalk & Pastel Shops (x 18..131, z 23..32, F.SIDEWALK)
  b.carve(18, 23, 131, 32, F.SIDEWALK);
  b.label('PILLOW POINT BOARDWALK', 48, 28, 18, CREAM, E);
  b.label('BOARDWALK', 104, 28, 16, CREAM, E);

  const shopRoom = (
    x0: number,
    x1: number,
    z0: number,
    z1: number,
    doorX: number,
    floor: number,
    name: string,
    col: number,
  ) => {
    b.fill(x0, z0, x1, z1);
    b.walls(x0, z0, x1, z1, WALL.BUILDING, STOREY_H);
    b.carve(x0 + 1, z0 + 1, x1 - 1, z1 - 1, floor);
    b.carve(doorX, z1, doorX + 1, z1, floor);
    b.deco('awning', (x0 + x1 + 1) / 2, z1 + 1, {
      w: x1 - x0 - 2,
      d: 1.5,
      y: 2.8,
      rot: S,
      color: col,
    });
    lightbox((x0 + x1 + 1) / 2, z1 + 0.98, S, name, {
      w: Math.min(4, x1 - x0 - 2),
      h: 0.7,
      y: 3.4,
      color: 0x2b2540,
      color2: col,
    });
  };

  // Surf Shop (x 26..42, z 14..22)
  shopRoom(26, 42, 14, 22, 34, F.WOOD, 'SURF SHOP', 0x2bb3c2);
  b.prop('shelf', 28, 16, 5, 1, { color: 0x2bb3c2 });
  b.prop('counter', 37, 16, 4, 1, { color: 0xfff3b0 });
  b.pick('ammo', 29, 19);
  b.pick('plaster', 39, 18);
  b.lamp(34, 18);
  b.securityAlarm(32, 23, '+z');

  // Saltwater Taffy Store (x 52..70, z 14..22)
  shopRoom(52, 70, 14, 22, 61, F.INTERIOR, 'SALTWATER TAFFY', 0xffd6e3);
  b.prop('counter', 54, 16, 6, 1, { color: 0xf08fb2 });
  b.prop('shelf', 64, 16, 4, 1, { color: 0xfff3b0 });
  b.pick('ammo', 56, 19);
  b.pick('vitamins', 66, 19);
  b.lamp(61, 18);
  b.securityAlarm(59, 23, '+z');
  b.note(
    63,
    23,
    'Notice taped to the Saltwater Taffy shop shutter',
    'CLOSED FOR STOCKTAKE. Security alarm ARMED—red box over door. Yes, even for staff. Shoot the sensor? NO, DO NOT SHOOT THE SENSOR, GARY.',
    'flyer',
  );

  // Postcard Gallery (x 80..104, z 14..22) + Burst Room #0 tucked in its east wing
  shopRoom(80, 104, 14, 22, 88, F.INTERIOR, 'POSTCARD GALLERY', 0xfff3b0);
  b.prop('shelf', 82, 16, 4, 1, { color: 0x2bb3c2 });
  b.prop('desk', 83, 19, 2, 1, { look: 'table' });
  b.fill(95, 14, 104, 22);
  b.walls(95, 14, 104, 22, WALL.BUILDING, STOREY_H);
  b.burstRoom({ x0: 96, z0: 15, x1: 102, z1: 20 }, { x0: 98, z0: 21, x1: 99, z1: 21 }, '+z', {
    trigger: 'either',
  });
  b.carve(98, 22, 99, 22, F.SIDEWALK);
  b.fakeDoor(82, 22, 83, 22, '+z');
  b.pick('medkit', 85, 17);
  b.lamp(88, 18);
  b.securityAlarm(86, 23, '+z');

  // Boardwalk obstacles & carts
  b.prop('van', 44, 26, 3, 1, { color: 0xffd6e3 });
  b.prop('van', 72, 29, 3, 1, { color: 0xfff3b0 });
  b.prop('van', 110, 25, 3, 1, { color: 0xc7e8e4 });
  b.hide(44, 26, '+z');
  b.hide(110, 25, '+z');
  for (const x of [24, 50, 78, 106, 120]) b.prop('bench', x, 31, 2, 1, { color: 0x2bb3c2 });
  for (const x of [38, 66, 94, 118]) b.prop('bush', x, 24, 1, 1);
  for (const x of [28, 56, 84, 114]) b.lamp(x, 31.8);
  b.pick('ammo', 47, 29);
  b.pick('plaster', 75, 25);
  b.pick('ammo', 107, 29);
  b.pick('cocoa', 122, 25);

  for (const x of [26, 40, 58, 76, 96, 116]) b.trail(x, 28.5, E);
  b.note(
    50,
    30,
    'Luggage tag on a boardwalk bench',
    'Monogrammed leather tag: "G.P. — Dreamwell Executive." Torn off a briefcase handle and dropped beside a damp silk sock.',
    'card',
  );

  // ------------------------------------------------------------------
  // 2. Storey 1 Mid-Boardwalk: Pier Square & 4 Service Kiosks (6.3), Penny Arcade & Back Alley (6.4),
  //    Wedged Parade Float & Shop-Awning Catwalk (6.5), Pierhead Bathhouse (6.6)
  // ------------------------------------------------------------------
  b.carve(132, 10, 194, 33, F.SIDEWALK);
  b.label('PIER SQUARE', 162, 22, 20, PINK, E);
  for (const [x, z] of [
    [138, 22],
    [162, 12],
    [162, 31],
    [188, 22],
  ])
    b.lamp(x, z);

  const kiosk = (
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    openZ: number,
    name: string,
    col: number,
  ) => {
    b.fill(x0, z0, x1, z1);
    b.walls(x0, z0, x1, z1, WALL.BUILDING, STOREY_H);
    b.carve(x0 + 1, z0 + 1, x1 - 1, z1 - 1, F.WOOD);
    b.carve(x0 + 2, openZ, x1 - 2, openZ, F.WOOD);
    b.label(name, (x0 + x1 + 1) / 2, (z0 + z1 + 1) / 2, 9, CREAM, E);
    b.deco('awning', (x0 + x1 + 1) / 2, openZ === z1 ? z1 + 1 : z0, {
      w: x1 - x0 - 1,
      d: 1.2,
      y: 2.7,
      rot: openZ === z1 ? S : N,
      color: col,
    });
  };

  kiosk(135, 27, 142, 32, 27, 'PHOTOBOOTH', 0xf08fb2);
  b.prop('counter', 137, 30, 3, 1, { color: 0xf08fb2 });
  const tok1 = b.item('part', 'tokens', 138, 29, 'staff token');
  b.ladder(143, 29, '-x', F.SIDEWALK);

  kiosk(135, 11, 142, 16, 16, 'TAFFY SHACK', 0xfff3b0);
  b.prop('counter', 137, 13, 3, 1, { color: 0xfff3b0 });
  const tok0 = b.item('part', 'tokens', 138, 14, 'staff token');

  kiosk(166, 27, 173, 32, 27, 'ICE CREAM', 0x2bb3c2);
  b.prop('counter', 168, 30, 3, 1, { color: 0x2bb3c2 });
  const tok2 = b.item('part', 'tokens', 169, 29, 'staff token');

  kiosk(185, 11, 192, 16, 16, 'PLUSH BOOTH', 0xffd6e3);
  b.prop('counter', 187, 13, 3, 1, { color: 0xffd6e3 });
  const tok3 = b.item('part', 'tokens', 188, 14, 'staff token');
  b.note(
    190,
    14,
    'Note in the Plush Booth till',
    'STAFF TOKEN #1. Why is a kid in a pink tutu running up and down the boards jingling change? Dropped my keys and she bolted with them!',
  );
  void tok0;
  void tok1;
  void tok2;
  void tok3;

  b.prop('fountain', 162, 21, 2, 2, { color: 0x2bb3c2 });
  for (const [x, z] of [
    [154, 20],
    [154, 23],
    [170, 20],
    [170, 23],
  ])
    b.prop('bench', x, z, 2, 1, { color: 0xffd6e3 });
  b.pick('ammo', 150, 22);
  b.pick('medkit', 178, 21);
  b.pick('ammo', 182, 29);

  // ---- Penny Arcade (x 196..214, z 14..23, F.WOOD) + Staff Pass-Door
  b.fill(195, 14, 215, 24);
  b.walls(195, 14, 215, 24, WALL.BUILDING, STOREY_H);
  b.carve(196, 15, 214, 23, F.WOOD);
  const arcadeDoor = b.door(195, 17, 195, 18, 'shutter', 'ARCADE STAFF DOOR');
  b.carve(203, 24, 205, 24, F.WOOD); // front boardwalk exit
  b.carve(200, 14, 201, 14, F.WOOD); // rear alley door
  b.label('PENNY ARCADE', 205, 19, 14, ROSE, E);
  lightbox(204, 24.98, S, 'PENNY ARCADE', {
    w: 3.5,
    h: 0.9,
    y: 3.2,
    color: 0xffd6e3,
    color2: 0x2b2540,
  });
  b.securityAlarm(202, 25, '+z');
  for (const x of [198, 202, 207, 211]) b.prop('desk', x, 16, 2, 1, { color: 0x2bb3c2 });
  b.prop('shelf', 197, 21, 4, 1, { color: 0xf08fb2 });
  b.prop('counter', 209, 21, 5, 1, { color: 0xfff3b0 });
  b.label('PRIZES', 211.5, 20, 9, GOLD, E);
  b.pick('bubble', 210, 20);
  b.pick('duck', 212, 20);
  b.pick('ammo', 200, 19);
  b.note(
    208,
    22,
    'High-score chalk slate, Penny Arcade',
    'HIGH SCORES: 1. PIP? No, just kidding. 1. BUBBLES - 99,400. Prize counter: Bubble Blasters & Wind-Up Ducks (4 tokens or break glass in emergency).',
    'whiteboard',
  );
  b.lamp(200, 19);
  b.lamp(210, 19);

  // ---- Main Boardwalk past Pier Square to Parade Float pinch (x 195..246, z 25..32)
  b.carve(195, 25, 217, 32, F.SIDEWALK);
  b.carve(218, 25, 221, 29, F.SIDEWALK);
  b.carve(218, 30, 221, 34, F.SIDEWALK);
  b.prop('barrier', 218, 30, 1, 5);
  b.prop('barrier', 219, 30, 1, 5);
  const floatDoor = b.door(218, 25, 219, 29, 'barricade', 'PARADE FLOAT', { look: 'float' });
  b.carve(220, 25, 246, 32, F.SIDEWALK);

  // ---- Shaded Service Alley behind the shops (6.4 bypass, x 186..245, z 4..13, F.CONCRETE)
  b.carve(186, 4, 245, 13, F.CONCRETE);
  b.fill(204, 7, 204, 13);
  b.walls(204, 7, 204, 13, WALL.BUILDING, STOREY_H);
  b.fill(211, 4, 212, 11);
  b.walls(211, 4, 212, 11, WALL.BUILDING, STOREY_H);
  b.fill(225, 6, 226, 14);
  b.walls(225, 6, 226, 14, WALL.BUILDING, STOREY_H);
  // Burst Room #1 tucked in the north-east alley wall (x 232..237, z 4..7)
  b.fill(231, 4, 238, 8);
  b.walls(231, 4, 238, 8, WALL.BUILDING, STOREY_H);
  b.burstRoom({ x0: 232, z0: 4, x1: 237, z1: 7 }, { x0: 234, z0: 8, x1: 235, z1: 8 }, '+z', {
    trigger: 'behind',
  });
  b.carve(227, 14, 241, 14, F.CONCRETE);
  b.fakeDoor(236, 15, 237, 15, '-z');
  b.prop('dumpster', 190, 5, 2, 1, { color: 0x2bb3c2 });
  b.prop('crate', 219, 6, 2, 1, { color: 0xc89d6c });
  b.prop('barrel', 240, 6, 1, 1, { color: 0xf08fb2 });
  b.pick('ammo', 193, 9);
  b.pick('plaster', 217, 11);
  b.pick('ammo', 239, 11);
  b.note(
    220,
    5,
    'Costume shop receipt in the alley',
    'DREAMWELL COSTUME WORKSHOP. Receipt #419: 1x Silk Executive Pyjama Set (plum), 1x Monogrammed Slipper Pair. Paid cash by G.P.',
    'card',
  );
  b.label('SERVICE ALLEY', 218, 9, 12, CREAM, E);
  b.lamp(192, 6);
  b.lamp(207, 11);
  b.lamp(218, 5.5);
  b.lamp(243, 11);

  // Shop block east of Arcade (x 216..241, z 15..24) carrying the storey-2 Shop-Awning Catwalk!
  b.fill(216, 15, 241, 24);
  b.walls(216, 15, 241, 24, WALL.BUILDING, STOREY_H);
  b.carve(242, 14, 245, 24, F.CONCRETE);

  // ---- 6.5 Parade Float Ignition & Perch Stairs/Ladder
  const floatKey = b.obj('lever', 220, 27, 'Drive the parade float clear');
  b.note(
    220,
    26,
    'Clipboard in the wedged Snoozle Parade Float cab',
    'PARADE PREP. Float #3 audio stuck at MAX VOLUME. Do NOT turn ignition until route is clear of town! (Where did the driver go? Left his slippers in the footwell.)',
    'clipboard',
  );
  b.stairs(224, 22, 225, 24, '-z', F.SIDEWALK);
  b.ladder(234, 14, '+z', F.CONCRETE);
  b.trail(228, 29, WEST);
  b.trail(237, 27, WEST);

  // East Boardwalk running to Pierhead Bathhouse (x 247..299, z 24..32)
  b.carve(247, 24, 299, 32, F.SIDEWALK);
  b.prop('bench', 262, 31, 2, 1, { color: 0xfff3b0 });
  b.prop('bench', 284, 31, 2, 1, { color: 0xffd6e3 });
  b.prop('van', 270, 25, 3, 1, { color: 0xf08fb2 });
  b.pick('ammo', 268, 29);
  b.pick('medkit', 288, 26);
  b.lamp(266, 31.8);
  b.lamp(290, 31.8);

  // ---- 6.6 Checkpoint Safe Room: Pierhead Bathhouse (x 301..310, z 22..29, F.SAFE)
  b.fill(300, 21, 311, 30);
  b.walls(300, 21, 311, 30, WALL.BUILDING, STOREY_H);
  b.carve(301, 22, 310, 29, F.SAFE);
  const bathEntryDoor = b.door(300, 25, 300, 26, 'shutter', 'PIERHEAD BATHHOUSE');
  const bathTerraceDoor = b.door(305, 30, 306, 30, 'shutter', 'BEACH STAIRS GATE');
  b.carve(301, 30, 304, 30, F.SAFE);
  b.prop('barrier', 301, 30, 4, 1, { look: 'glass' });
  const bathLatch = b.obj('lever', 309, 28, 'Open the beach stairs gate');
  b.prop('bench', 302, 22, 3, 1, { color: 0x2bb3c2 });
  b.prop('counter', 307, 22, 3, 1, { color: 0xfff3b0 });
  b.pick('smg', 302, 28);
  b.pick('shotgun', 303, 28);
  b.pick('rifle', 304, 28);
  b.pick('bubble', 305, 28);
  b.pick('ammo', 302, 24);
  b.pick('ammo', 303, 24);
  b.pick('ammo', 304, 24);
  for (const x of [306, 307, 308, 309]) b.pick('espresso', x, 23);
  for (const x of [306, 307, 308, 309]) b.pick('medkit', x, 25);
  b.pick('duck', 308, 27);
  b.pick('armor', 310, 24);
  b.note(
    306,
    24,
    'Bathhouse attendant log',
    '11:30 a.m. Half the beach walked out of the seafront motels in dressing gowns and lay down by the pier. Left their swim rings on. Looked peaceful till somebody honked.',
  );
  b.label('SAFE ROOM', 305.5, 25.5, 16, RED, E);
  b.label('PIERHEAD BATHHOUSE', 305.5, 27.2, 9, TEAL, E);
  b.lamp(305.5, 25.5);
  b.carve(301, 31, 310, 33, F.SIDEWALK);

  // ------------------------------------------------------------------
  // 3. Storey 1 Pierhead, Drawbridge & Long Seafront Pier (6.9 -> 6.10)
  // ------------------------------------------------------------------
  b.carve(122, 72, 130, 77, F.SIDEWALK);
  b.fill(122, 72, 124, 77);
  b.walls(122, 72, 124, 77, WALL.BUILDING, STOREY_H);
  b.carve(123, 73, 123, 76, F.WOOD);
  b.carve(124, 74, 124, 75, F.WOOD);
  const bridgeLever = b.obj('lever', 123, 76, 'Lower the pier drawbridge');
  b.note(
    123,
    73,
    "Piermaster's note, Drawbridge Kiosk",
    "DRAWBRIDGE UP for morning boat traffic. Lever stuck? Give it a hard pull. Keep clear of the lower fisherman's catwalk—tide's rising under the pilings.",
  );
  b.ladder(125, 76, '-x', F.SIDEWALK);
  b.pick('ammo', 129, 73);
  b.lamp(127, 73);

  const drawbridge = b.door(131, 74, 135, 77, 'bridge', 'PIER DRAWBRIDGE');

  b.carve(136, 74, 264, 78, F.SIDEWALK);
  b.label('SEAFRONT PIER', 165, 76, 16, CREAM, E);
  b.label('SEAFRONT PIER', 228, 76, 16, CREAM, E);
  for (const x of [146, 170, 194, 218, 242, 258]) b.lamp(x, 74.4);
  for (const x of [154, 180, 206, 232, 252]) b.prop('bench', x, 74, 2, 1, { color: 0x2bb3c2 });
  b.pick('ammo', 160, 77);
  b.pick('medkit', 200, 75);
  b.pick('ammo', 240, 77);

  // ------------------------------------------------------------------
  // 4. Storey 1 & 0 Seafront Aquarium: Gift Shop (6.10), Expanded Blue Glass Tunnel & Deep-Tank Hall (6.11),
  //    3-Level Plant Wing (6.12), Pump Control Room CP3 (6.12a/b), Bilge Pump (6.13) & Drained Underpass (6.14) -> Snoozeland Ticket Hall (6.15)
  // ------------------------------------------------------------------
  // ---- 6.10 Checkpoint Safe Room: Seafront Aquarium Gift Shop (x 265..277, z 73..83, F.SAFE)
  b.fill(264, 72, 278, 84);
  b.walls(264, 72, 278, 84, WALL.BUILDING, STOREY_H);
  b.carve(265, 73, 277, 83, F.SAFE);
  const aqEntryDoor = b.door(264, 75, 264, 77, 'shutter', 'AQUARIUM GIFT SHOP');
  const aqBulkheadDoor = b.door(271, 84, 273, 84, 'shutter', 'AQUARIUM BULKHEAD');
  const aqBulkheadBtn = b.obj('lever', 275, 83, 'Open the aquarium bulkhead');
  b.prop('counter', 268, 75, 5, 1, { color: 0x2bb3c2 });
  b.prop('shelf', 266, 80, 3, 1, { color: 0xffd6e3 });
  b.prop('shelf', 274, 75, 1, 4, { color: 0xfff3b0 });
  b.pick('smg', 266, 74);
  b.pick('shotgun', 267, 74);
  b.pick('rifle', 269, 74);
  b.pick('bubble', 270, 74);
  b.pick('ammo', 266, 82);
  b.pick('ammo', 267, 82);
  b.pick('ammo', 268, 82);
  for (const x of [273, 274, 275, 276]) b.pick('espresso', x, 74);
  for (const x of [269, 270, 271, 272]) b.pick('medkit', x, 82);
  b.pick('duck', 275, 80);
  b.pick('armor', 276, 81);
  b.note(
    269,
    77,
    'Aquarium Gift Shop counter memo',
    'SEAFRONT AQUARIUM. Shark tunnel emergency lights ONLY after 12:00—main breaker tripped when the fog hit the coast substation. Mind the dark!',
  );
  b.label('SAFE ROOM', 271, 78, 16, RED, E);
  b.label('AQUARIUM GIFT SHOP', 271, 79.8, 9, TEAL, E);
  b.lamp(271, 78);

  // ---- 6.11 Blue Glass Shark Tunnel & Deep-Tank Hall (storey 1, x 268..354, z 74..115, F.TILES)
  b.fill(268, 85, 355, 115);
  b.walls(268, 85, 355, 115, WALL.BUILDING, STOREY_H);
  b.fill(326, 72, 355, 85);
  b.walls(326, 72, 355, 85, WALL.BUILDING, STOREY_H);
  // S-curve shark tunnel: south -> east -> north -> east -> north into Deep-Tank Hall
  b.carve(270, 85, 274, 112, F.TILES);
  b.carve(270, 108, 304, 112, F.TILES);
  b.carve(300, 92, 304, 112, F.TILES);
  b.carve(300, 92, 347, 96, F.TILES);
  b.carve(343, 74, 347, 96, F.TILES);
  // Deep-Tank Hall (x 328..353, z 74..89) with central coral tank columns
  b.carve(328, 74, 353, 89, F.TILES);
  b.fill(334, 80, 336, 82);
  b.fill(343, 80, 345, 82);
  // Acrylic viewing glass barriers along the tunnel walls
  b.prop('barrier', 270, 89, 1, 16, { look: 'glass' });
  b.prop('barrier', 274, 89, 1, 16, { look: 'glass' });
  b.prop('barrier', 278, 108, 20, 1, { look: 'glass' });
  b.prop('barrier', 278, 112, 20, 1, { look: 'glass' });
  b.prop('barrier', 300, 98, 1, 8, { look: 'glass' });
  b.prop('barrier', 304, 98, 1, 8, { look: 'glass' });
  b.prop('barrier', 308, 92, 32, 1, { look: 'glass' });
  b.prop('barrier', 308, 96, 32, 1, { look: 'glass' });
  for (const [x, z] of [
    [288, 107.9],
    [320, 91.9],
    [336, 91.9],
  ])
    lightbox(x, z, S, 'DEEP BAY', {
      w: 3,
      h: 1.2,
      y: 2.2,
      color: 0x9bf6ff,
      color2: 0x1b6da8,
    });
  b.label('AQUARIUM', 272, 95, 14, CYAN, S);
  b.label('TANK HALL', 339, 85, 16, CYAN, E);
  b.note(
    272,
    87,
    'Plaque by the Blue Glass Tunnel entrance',
    'DEEP BAY TANK: 400,000 gallons. Please do not tap the acrylic. The sharks are shy. (So are the sleepers standing behind the pillars.)',
  );
  b.pick('ammo', 288, 110);
  b.pick('medkit', 302, 102);
  b.pick('ammo', 324, 94);
  b.pick('autoshotgun', 339, 78);
  b.pick('duck', 348, 86);

  // ---- 6.12 Aquarium Plant & Filter Wing (Concourse lv 1, Filter Gantry lv 2, Chiller Basement lv 0)
  b.fill(306, 53, 355, 74);
  b.walls(306, 53, 355, 74, WALL.BUILDING, STOREY_H);
  b.carve(307, 54, 354, 73, F.TILES);
  b.carve(333, 74, 345, 74, F.TILES); // wide opening from Deep-Tank Hall into Concourse
  b.label('PLANT WING', 330, 65, 16, TEAL, E);
  b.lamp(318, 65);
  b.lamp(344, 65);
  b.note(
    338,
    70,
    "Engineer's whiteboard, Aquarium Plant Wing",
    "UNDERPASS FLOODED AGAIN. Main bilge pump needs all 3 fuses: Filter Gantry (top), Touch-Pool Store (alarmed!), Chiller Basement. Don't drop them in the sump!",
    'whiteboard',
  );

  // Fuse 1: Touch-Pool Storeroom (lv 1, x 288..305, z 57..71, doorway x 306, z 67..68)
  b.fill(287, 56, 306, 72);
  b.walls(287, 56, 306, 72, WALL.BUILDING, STOREY_H);
  b.carve(288, 57, 305, 71, F.TILES);
  b.carve(306, 67, 306, 68, F.TILES);
  b.label('TOUCH-POOL STORE', 296, 63, 11, CYAN, E);
  b.prop('tank', 293, 60, 4, 4, { color: 0x2bb3c2 });
  b.prop('shelf', 289, 58, 1, 5, { color: 0x2bb3c2 });
  b.securityAlarm(307, 66, '+x');
  const fuse1 = b.item('fuse', 'pumpfuses', 291, 66, 'pump fuse');
  b.pick('ammo', 290, 58);
  b.pick('plaster', 300, 58);
  b.lamp(296, 62);

  // Burst Room #2 in the Plant Wing's far east pump closet (x 356..360, z 60..66, door at 355, 62..63 — >13 tiles from CP3!)
  b.fill(355, 59, 361, 67);
  b.walls(355, 59, 361, 67, WALL.BUILDING, STOREY_H);
  b.burstRoom({ x0: 356, z0: 60, x1: 360, z1: 66 }, { x0: 355, z0: 62, x1: 355, z1: 63 }, '-x', {
    trigger: 'fuse',
  });

  // Steel stair up to Filter Gantry (lv 1 -> 2): 2-tile-wide x 346..347, z 66..69 rising -z onto z 65 on lv 2
  b.stairs(346, 66, 347, 69, '-z', F.CONCRETE);

  // ---- 6.12a Checkpoint 3 Safe Room: Aquarium Pump Control Room (lv 1, x 342..354, z 39..49, F.SAFE)
  // Entry vestibule from north-east concourse (z 50..53, x 346..350) -> shut by pumpCtrlIn;
  // West exit opens onto pump gallery (x 316..340, z 42..46 & x 316..321, z 47..53) -> bilgePump!
  b.fill(341, 38, 355, 50);
  b.walls(341, 38, 355, 50, WALL.BUILDING, STOREY_H);
  b.carve(342, 39, 354, 49, F.SAFE);
  b.carve(346, 51, 350, 53, F.TILES); // entry vestibule from concourse
  const pumpCtrlIn = b.door(347, 50, 348, 50, 'shutter', 'Pump control room door');
  const pumpCtrlOut = b.door(341, 43, 341, 44, 'shutter', 'Pump control exit');
  const pumpCtrlBtn = b.obj('lever', 343, 47, 'Open the pump control exit');
  b.prop('counter', 344, 40, 6, 1, { color: 0x2bb3c2 });
  b.prop('bench', 350, 48, 3, 1, { color: 0xfff3b0 });
  b.prop('shelf', 353, 40, 1, 4, { color: 0xffd6e3 });
  b.pick('smg', 343, 41);
  b.pick('shotgun', 345, 41);
  b.pick('rifle', 347, 41);
  b.pick('bubble', 349, 41);
  b.pick('ammo', 343, 48);
  b.pick('ammo', 344, 48);
  b.pick('ammo', 345, 48);
  for (const x of [348, 349, 350, 351]) b.pick('espresso', x, 42);
  for (const x of [348, 349, 350, 351]) b.pick('medkit', x, 45);
  b.pick('duck', 352, 46);
  b.pick('armor', 353, 47);
  b.label('SAFE ROOM', 348, 43.5, 16, RED, E);
  b.label('PUMP CONTROL ROOM', 348, 45.2, 9, TEAL, E);
  b.lamp(348, 44);

  // Pump gallery (lv 1) west of CP3 exit leading out to the Bilge Pump manifold (318, 57)
  b.fill(315, 41, 340, 53);
  b.walls(315, 41, 340, 53, WALL.BUILDING, STOREY_H);
  b.carve(316, 42, 340, 46, F.TILES);
  b.carve(316, 47, 321, 53, F.TILES);
  b.lamp(328, 44);
  b.lamp(318, 50);

  // Bilge pump manifold at top of Underpass Stairwell (6.13): x 318, z 57
  const bilgePump = b.obj('gen', 318, 57, 'Drain the flooded underpass', 'pump');
  b.label('BILGE PUMP', 318, 59, 10, GOLD, E);

  // Open stairwell holes on storey 1 above the Chiller & Underpass stairs (so cull.ts matches storeys.ts!).
  b.open(326, 54, 327, 55);
  b.open(312, 54, 314, 55);

  // Chiller Basement & Underpass Stairwell (lv 0 -> 1)
  b.level(0);
  b.carve(310, 39, 358, 52, F.TILES);
  b.carve(311, 40, 312, 49, F.WATER);
  b.carve(355, 40, 356, 49, F.WATER);
  b.carve(317, 41, 350, 47, F.INTERIOR); // indoor dry plinth (uniformly roofed with Chiller Basement)
  b.prop('gen', 320, 43, 1, 1, { look: 'hvac' });
  b.prop('gen', 334, 43, 1, 1, { look: 'hvac' });
  b.prop('gen', 346, 43, 1, 1, { look: 'hvac' });
  b.prop('barrel', 314, 46, 1, 1, { color: 0x2bb3c2 });
  const fuse2 = b.item('fuse', 'pumpfuses', 344, 42, 'pump fuse');
  b.pick('ammo', 324, 46);
  b.pick('medkit', 342, 46);
  b.label('CHILLER BASEMENT', 334, 49, 12, CYAN, E);
  b.lamp(322, 44);
  b.lamp(344, 44);
  b.stairs(326, 52, 327, 55, '+z', F.CONCRETE);
  b.stairs(312, 52, 314, 55, '+z', F.CONCRETE);
  const underpassGate = b.door(312, 51, 314, 51, 'fence', 'UNDERPASS DRAIN GATE');

  // ---- 6.14 Drained Coastal Highway Underpass (storey 0: >=300 m loop north -> east -> north -> west -> Snoozeland stairs)
  b.carve(310, 14, 316, 50, F.TILES); // north leg (z 50 -> 14)
  b.carve(310, 14, 344, 19, F.TILES); // east detour leg (x 310 -> 344)
  b.carve(339, 5, 344, 19, F.TILES); // north turn (z 19 -> 5)
  b.carve(268, 5, 344, 10, F.TILES); // long west run under coastal highway (x 344 -> 268)
  // Sump drainage gutter strips painted concrete along underpass edges (keeps underground tunnel uniformly roofed)
  b.paint(310, 23, 310, 44, F.CONCRETE);
  b.paint(276, 10, 330, 10, F.CONCRETE);
  // Maintenance kiosk midway through the west tube (x 295..301, z 11..16) + Security Alarm #5 (wall behind at z 11!)
  b.fill(295, 11, 301, 16);
  b.walls(295, 11, 301, 16, WALL.BUILDING, STOREY_H);
  b.carve(296, 12, 300, 15, F.CONCRETE);
  b.carve(298, 11, 298, 11, F.CONCRETE);
  b.carve(295, 10, 301, 10, F.TILES);
  b.securityAlarm(297, 10, '-z'); // wall behind (297, 11) is solid kiosk wall; beams -z across tube!
  b.note(
    298,
    13,
    'Wet postcard pinned in the underpass kiosk',
    'WISH YOU WERE HERE — Pillow Point! "Come for the boardwalk, stay for Snoozeland\'s brand-new Nap Pavilion!"',
    'card',
  );
  b.pick('ammo', 299, 14);
  b.pick('plaster', 297, 14);
  b.pick('ammo', 313, 30);
  b.pick('medkit', 328, 16);
  b.pick('ammo', 278, 7);
  b.label('HIGHWAY UNDERPASS', 298, 7.5, 16, TEAL, E);
  b.lamp(313, 38);
  b.lamp(313, 24);
  b.lamp(328, 16.5);
  b.lamp(306, 7.5);
  b.lamp(280, 7.5);

  // Wide pastel-painted stairs at far west end climbing back up to storey 1 (x 268..271, z 6..9 rising -x onto x 267)
  b.stairs(268, 6, 271, 9, '-x', F.CONCRETE);

  // ------------------------------------------------------------------
  // 5. Storey 1 North-East: Snoozeland Entrance Apron & Part-End Safe Room (6.15 Snoozeland Ticket Hall)
  // ------------------------------------------------------------------
  b.level(1);
  b.carve(264, 5, 267, 10, F.SIDEWALK);
  b.label('SNOOZELAND PLAZA', 265.5, 7.5, 10, PINK, WEST);
  b.lamp(265.5, 6);
  // Snoozeland Ticket Hall (x 252..262, z 5..14, F.SAFE) — separated from Service Alley (x <= 245) by solid wall!
  b.fill(251, 4, 263, 15);
  b.walls(251, 4, 263, 15, WALL.BUILDING, STOREY_H);
  b.carve(252, 5, 262, 14, F.SAFE);
  const ticketHallEntryDoor = b.door(263, 6, 263, 9, 'shutter', 'SNOOZELAND ENTRANCE');
  b.carve(251, 6, 251, 13, F.SAFE);
  b.prop('barrier', 251, 6, 1, 8, { look: 'glass' });
  b.prop('counter', 253, 6, 1, 3, { color: 0xffd43b });
  b.prop('counter', 253, 11, 1, 3, { color: 0xffd43b });
  b.deco('marquee', 250.5, 9.5, { w: 4, d: 1.5, y: 3.4, rot: WEST, color: 0xf08fb2 });
  b.trail(252.5, 9.5, WEST);
  b.note(
    257,
    7,
    'Laminated map on the Snoozeland Ticket Hall wall',
    "WELCOME TO SNOOZELAND! Turnstiles take 1 Staff Token. Today's attractions: Carousel, Mirror House, Haunted House, Dream Wheel, Nap Pavilion, Parade Plaza & Cloud Monorail!",
    'flyer',
  );
  b.pick('ammo', 257, 12);
  b.pick('medkit', 259, 12);
  b.label('SAFE ROOM', 257, 9.5, 15, RED, WEST);
  b.label('TICKET HALL', 257, 11, 10, PINK, WEST);
  b.lamp(257, 9.5);

  // ------------------------------------------------------------------
  // 6. Storey 2 High Ground: Photobooth Awning, Shop-Awning Catwalk, Lifeguard Tower, Drawbridge Winch, Filter Gantry
  // ------------------------------------------------------------------
  b.level(2);

  b.carve(136, 27, 142, 32, F.SIDEWALK);
  b.pick('ammo', 138, 30);

  // Shop-Awning Catwalk (6.5 perch above Parade Float pinch, x 216..241, z 15..21, F.SIDEWALK)
  b.carve(216, 15, 241, 21, F.SIDEWALK);
  b.pick('ammo', 220, 18);
  b.pick('medkit', 230, 18);
  b.label('AWNING CATWALK', 224, 17, 10, CREAM, E);

  // Main Lifeguard Tower (storey 1 deck + stairs 1->2 + storey 2 cab):
  b.level(1);
  b.carve(195, 46, 202, 53, F.SIDEWALK);
  b.stairs(197, 46, 200, 47, '-x', F.SIDEWALK); // lands on storey 2 at x 196, z 46..47
  b.ladder(201, 52, '-x', F.SIDEWALK); // service ladder 1->2 landing on storey 2 at x 200, z 52
  b.trail(196, 48.5, WEST); // Pell's silk sock trail at the Lifeguard Tower stair rail
  b.level(2);
  b.carve(194, 46, 200, 53, F.SIDEWALK);
  b.open(197, 46, 200, 47); // stairwell hole above stairs 1->2
  b.prop('cabin', 195, 48, 3, 2, { look: 'lifeguard' });
  b.pick('stargazer', 198, 51);
  b.pick('medkit', 199, 51);
  b.pick('ammo', 199, 49);
  b.note(
    198,
    50,
    'Lifeguard tower clipboard, Main Lifeguard Tower',
    'TOWER LOG. 12:10 p.m. Gentleman in silk pyjamas (one slipper, briefcase) crossed the beach heading for the underpass. Told him the tide was turning. Kept muttering "9:00".',
    'clipboard',
  );
  b.label('LIFEGUARD TOWER', 197, 52, 9, GOLD, E);

  // Drawbridge Winch Cabin (storey 2 above kiosk, x 122..124, z 72..76)
  b.carve(122, 72, 124, 76, F.SIDEWALK);
  b.pick('ammo', 123, 74);
  b.label('WINCH CABIN', 123, 75, 8, GOLD, E);

  // Aquarium Overhead Filter Gantry (storey 2 above Plant Wing concourse, x 320..350, z 56..65)
  b.carve(320, 56, 350, 65, F.SIDEWALK);
  b.open(325, 59, 343, 63);
  b.prop('gen', 328, 57, 1, 1, { look: 'hvac' });
  b.prop('gen', 338, 57, 1, 1, { look: 'hvac' });
  b.prop('gen', 346, 57, 1, 1, { look: 'hvac' });
  const fuse0 = b.item('fuse', 'pumpfuses', 322, 57, 'pump fuse');
  b.pick('ammo', 324, 57);
  b.pick('medkit', 344, 57);
  b.label('FILTER GANTRY', 334, 57, 11, CYAN, E);
  void fuse0;
  void fuse1;
  void fuse2;

  // ------------------------------------------------------------------
  // 7. Way Signs (decision points only; wall signs always sit on open floor with solid wall in `wall` dir!)
  // ------------------------------------------------------------------
  b.level(1);
  b.waysign('board', 20, 25, E, { text: 'BOARDWALK' });
  b.waysign('board', 129, 27, E, { text: 'PIER SQUARE' });
  b.waysign('board', 193, 18, E, { face: WEST, text: 'ARCADE' });
  b.waysign('neon', 200, 23, N, { wall: '+z', text: 'ALLEY BYPASS' });
  b.waysign('spray', 202, 13, E, { wall: '+z', text: 'ALLEY' });
  b.waysign('spray', 245, 12, S, { wall: '+x', text: 'FLOAT CAB' });
  b.waysign('board', 243, 25, WEST, { face: E, text: 'FLOAT CAB' });
  b.waysign('board', 227, 25, N, { text: 'CATWALK' });
  b.waysign('board', 249, 28, E, { text: 'BATHHOUSE' });
  b.waysign('board', 305, 32, S, { text: 'BEACH' });
  b.waysign('plate', 125, 73, S, { wall: '-x', text: 'LEVER' });
  b.waysign('board', 129, 75, E, { text: 'DRAWBRIDGE' });
  b.waysign('board', 188, 76, S, { text: 'CATWALK' });
  b.waysign('hang', 272, 86, S, { text: 'SHARK TUNNEL' });
  b.waysign('hang', 339, 72, N, { text: 'PLANT WING' });
  b.waysign('plate', 307, 69, WEST, { wall: '-x', text: 'TOUCH POOL' });
  b.waysign('plate', 354, 68, N, { wall: '+x', text: 'FILTER GANTRY' });
  b.waysign('plate', 328, 54, N, { wall: '-z', text: 'CHILLER' });
  b.waysign('hang', 348, 52, N, { text: 'PUMP CONTROL' });
  b.waysign('hang', 318, 60, N, { text: 'BILGE PUMP' });
  b.waysign('hang', 313, 57, N, { text: 'UNDERPASS' });
  b.level(0);
  b.waysign('post', 305, 38, WEST, { text: 'BEACH' });
  b.waysign('post', 278, 69, WEST, { text: 'TOWER' });
  b.waysign('post', 206, 49, WEST, { text: 'TOWER' });
  b.waysign('post', 174, 68, WEST, { text: 'PIER JETTY' });
  b.waysign('post', 127, 65, S, { text: 'PIER' });
  b.waysign('hang', 326, 51, S, { text: 'CONCOURSE' });
  b.waysign('hang', 313, 17, E, { text: 'UNDERPASS' });
  b.waysign('hang', 341, 16, N, { text: 'SNOOZELAND' });
  b.waysign('neon', 273, 5, WEST, { wall: '-z', text: 'TICKET HALL' });
  b.level(1);

  // ------------------------------------------------------------------
  // 8. Wanderer density tuning
  // ------------------------------------------------------------------
  b.density(19, 23, 131, 32, 1.3);
  b.density(132, 10, 194, 33, 1.4);
  b.density(186, 4, 245, 24, 1.3);
  b.density(4, 33, 105, 73, 0.3);
  b.density(106, 33, 306, 73, 1.3);
  b.density(136, 74, 264, 78, 0.9);
  b.density(268, 85, 354, 114, 1.1);
  b.density(288, 39, 354, 73, 1.2);
  b.density(268, 5, 344, 50, 1.1);

  // ------------------------------------------------------------------
  // 9. Quests (docs/campaign2.md 6.1 to 6.15 verbatim)
  // ------------------------------------------------------------------
  // 6.1
  b.use(radio, {
    objective: 'Radio Dot at the lifeguard station',
    opens: [startDoor],
    radio: [
      ['Dot', "Sand's buried the sea wall road, sweet peas. I'll mind the No. 9 here. You walk."],
      ['Wren', "Snoozeland's on the far point. If that tanker's on the coast line, it's there."],
      ['Nori', 'Every shop on this boardwalk has a security alarm over the door. Shoot the box.'],
      ['Pip', 'Are those wind-up ducks on the bench? Ducks are always fine!'],
    ],
  });

  // 6.2
  b.reach(
    { x0: 127, z0: 23, x1: 131, z1: 32, lv: 1 },
    {
      objective: 'Walk the boardwalk past the shops',
      radio: [
        [
          'Dot',
          'Keep to the open boards or shoot those red boxes first. They ring loud across the cove.',
        ],
        ['Mochi', 'Sun, salt air, closed taffy shops. Worst beach holiday ever.'],
        ['Taro', "Look at the sea past the pier. That fog hasn't drifted away—it's coming in."],
        ['Pip', 'New zone unlocked! Watch the boardwalk awnings, sleepers are everywhere.'],
      ],
    },
  );

  // 6.3
  b.collect('tokens', {
    objective: 'Find staff tokens in the stalls',
    opens: [arcadeDoor],
    radio: [
      ['Nori', "Kiosk note: 'Boardwalk staff tokens unlock the arcade alley gate. Four to a set.'"],
      ['Pip', 'A tiny sleeper in a TUTU just robbed my pocket! Loot Goblin! Get her!'],
      ['Mochi', 'Shove her before she grabs, or drop her while she runs! She drops bonus loot!'],
      ['Taro', 'Collecting teeth in a dream. Even for Mallow Bay, that is a strange one.'],
    ],
  });

  // 6.4
  b.reach(
    { x0: 242, z0: 21, x1: 245, z1: 25, lv: 1 },
    {
      objective: 'Cut through the arcade alley',
      radio: [
        ['Pip', 'A Bubble Blaster! It traps sleepers in soap bubbles! Even pinning ones!'],
        [
          'Nori',
          "'No refunds on jammed tokens.' Also, a giant sheep float is wedged across the boards.",
        ],
        ['Mochi', "Back alley bypass! Out the arcade rear door and round to the float's cab!"],
      ],
    },
  );

  // 6.5
  b.use(floatKey, {
    objective: 'Drive the parade float clear',
    hold: 60,
    horde: true,
    cue: 'float',
    opens: [floatDoor, bathEntryDoor],
    radio: [
      ['Dot', "That float's got loudspeakers bolted to the roof! The moment it moves, it'll sing."],
      ['Pip', 'Un-skippable parade music! Up on the awning catwalk!'],
      ['Taro', "Hold the boards till she rolls past the rail. Don't let them crowd the steps."],
      ['Mochi', 'Moving obstacle! Keep the float rolling and watch the alley behind us!'],
    ],
  });

  // 6.6
  b.gather(
    { x0: 301, z0: 22, x1: 310, z1: 29, lv: 1 },
    {
      objective: 'Shelter in the Pierhead Bathhouse',
      checkpoint: true,
      closes: [bathEntryDoor],
      radio: [
        ['Mochi', 'Bathhouse safe room! Red door! Everybody inside!'],
        ['Nori', "Sign on the lockers: 'Rinse sand before entering. Afternoon tide at 1:45.'"],
        [
          'Dot',
          'Catch your breath, sweet peas. Next stretch is open sand all the way to the pier.',
        ],
      ],
    },
  );

  // 6.6b
  b.use(bathLatch, {
    objective: 'Open the beach stairs gate',
    opens: [bathTerraceDoor],
    radio: [
      ['Taro', "Down the steps to the sand. Look out by the water's edge."],
      ['Pip', 'Beach level! Do zombies wear swimsuits in the beach level?'],
    ],
  });

  // 6.7
  b.reach(
    { x0: 200, z0: 46, x1: 204, z1: 52, lv: 0 },
    {
      objective: 'Cross the beach to the pier',
      radio: [
        [
          'Nori',
          'Those sleepers have inflatable swim rings. Shove them and you bounce right back.',
        ],
        ['Pip', 'Bumper Boys! And their rings POP loud when you shoot them!'],
        [
          'Taro',
          'Climb that lifeguard tower if you want the high view. Best sightline on the bay.',
        ],
        [
          'Tuttle',
          'Convoy radio check: sixty-one safe at the reception camp. Nobody napping. Keep going.',
        ],
      ],
    },
  );

  // 6.8
  b.reach(
    { x0: 125, z0: 72, x1: 129, z1: 76, lv: 1 },
    {
      objective: 'Get past the Lifeguard to the pier',
      brute: true,
      radio: [
        ['Dot', "Oh dear. That big fella's still on lifeguard duty. Mind that rescue buoy!"],
        ['Pip', "He's HUGE and he's got a giant buoy! Deep End! Watch out for Deep End!"],
        ['Mochi', "Keep off the groynes! Don't let him knock you into the surf!"],
        ['Nori', 'Focus him down, then up the ramp to the drawbridge!'],
      ],
    },
  );

  // 6.9
  b.use(bridgeLever, {
    objective: 'Lower the pier drawbridge',
    opens: [drawbridge, aqEntryDoor],
    radio: [
      ['Taro', "The bridge is up for the harbour boats. Lever's inside the little pier kiosk."],
      [
        'Dot',
        'That drops you straight on the aquarium pier. Watch the fog rolling past the pilings.',
      ],
      ['Mochi', "Bridge down, clear run across the water! Aquarium gift shop's right ahead!"],
    ],
  });

  // 6.10
  b.gather(
    { x0: 265, z0: 73, x1: 277, z1: 83, lv: 1 },
    {
      objective: 'Regroup in the aquarium gift shop',
      checkpoint: true,
      closes: [aqEntryDoor],
      radio: [
        ['Nori', "'Pillow Point Seafront Aquarium. Open 9 to 5.' Power's out past the gift shop."],
        ['Pip', 'Look at the plush octopuses. Can I carry two? No? Fine.'],
        ['Okafor', 'Good progress, team. Keep that Bubble Blaster handy—tunnels ahead look tight.'],
      ],
    },
  );

  // 6.10b
  b.use(aqBulkheadBtn, {
    objective: 'Open the aquarium bulkhead',
    opens: [aqBulkheadDoor],
    radio: [
      ['Taro', "Torches ready. It's deep water and dark glass on the other side of this door."],
      ['Mochi', 'Through the tunnel, drain the underpass, next stop Snoozeland!'],
    ],
  });

  // 6.11
  b.reach(
    { x0: 334, z0: 71, x1: 344, z1: 75, lv: 1 },
    {
      objective: 'Cross the aquarium glass tunnel',
      radio: [
        ['Pip', 'Okay, this is awesome and terrifying. Darkest room since the hospital.'],
        [
          'Nori',
          "The Snoozeland underpass is flooded. Look—the bilge pump panel's dry on the wall.",
        ],
        [
          'Taro',
          'Mind the blue glare. Everything looks calmer through water till it grabs your sleeve.',
        ],
        [
          'Wren',
          "Be quick in there. The sea fog's thickening outside—I can see it on the bay weather cam.",
        ],
      ],
    },
  );

  // 6.12
  b.collect('pumpfuses', {
    objective: 'Find fuses for the bilge pump',
    opens: [pumpCtrlIn],
    radio: [
      [
        'Nori',
        "Maintenance board: 'Pump fuses in filter gantry, touch-pool store, and chiller room.'",
      ],
      ['Mochi', 'Three levels, three fuses! Watch the alarm on that touch-pool door!'],
      ['Pip', 'Water level puzzle! Classic video game engineering.'],
    ],
  });

  // 6.12a (Checkpoint 3: Aquarium Pump Control Room)
  b.gather(
    { x0: 342, z0: 39, x1: 354, z1: 49, lv: 1 },
    {
      objective: 'Shelter in the pump control room',
      checkpoint: true,
      closes: [pumpCtrlIn],
      radio: [
        ['Mochi', 'Pump control room! Red door by the manifold! Everybody in!'],
        ['Nori', "Three fuses slotted. Bilge panel's just outside the exit door."],
        ['Dot', "Catch your breath, sweet peas. That pump's going to wake the whole tank hall."],
      ],
    },
  );

  // 6.12b
  b.use(pumpCtrlBtn, {
    objective: 'Open the pump control exit',
    opens: [pumpCtrlOut],
    radio: [
      ['Taro', 'Out to the bilge pump. Ready the gantry stairs before we throw it.'],
      ['Pip', 'Last holdout before Snoozeland! Lock and load!'],
    ],
  });

  // 6.13
  b.use(bilgePump, {
    objective: 'Drain the flooded underpass',
    hold: 75,
    horde: true,
    opens: [underpassGate, ticketHallEntryDoor],
    radio: [
      [
        'Dot',
        "Hear that pump roar from here! Every sleeper in the aquarium's coming for the noise!",
      ],
      ['Pip', 'Wait—why are Floaties standing UP out of the water?! They were waiting down there!'],
      ['Taro', 'Up on the filter gantry if they press the stairs! Watch the water drop!'],
      ['Mochi', 'Hold the concourse till the sump clears! Then straight down the stairs!'],
    ],
  });

  // 6.14
  b.reach(
    { x0: 264, z0: 6, x1: 267, z1: 9, lv: 1 },
    {
      objective: 'Cross the drained underpass',
      radio: [
        ['Nori', "Tiles are slick and there's an alarm box over that kiosk halfway down."],
        ['Mochi', "Smell that? Sea fog and cotton candy. We're right under Snoozeland!"],
        ['Pip', 'Part one boss? No—wait, the theme park gates are RIGHT THERE!'],
      ],
    },
  );

  // 6.15
  b.gather(
    { x0: 252, z0: 5, x1: 262, z1: 14, lv: 1 },
    {
      objective: 'Reach the Snoozeland ticket hall',
      closes: [ticketHallEntryDoor],
      radio: [
        [
          'Dot',
          "You made it to Snoozeland! Look at that fog rolling off the water—it's thick now.",
        ],
        [
          'Nori',
          "Park map says Freight Siding sits behind Parade Plaza. That's where the coast track goes.",
        ],
        ['Mochi', 'Everybody inside the ticket hall! Quick breather, then we hit the rides!'],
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
