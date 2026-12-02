// Chapter 5, part 2: "Snooze Button" — the Coast Road, 10:50 a.m. to the county line.
// Brief: docs/campaign2.md, "Part 2: The Coast Road" (steps 5.15b to 5.30). Contract: docs/ch5-contract.md.
//
// Daylight. Three storeys: storey 0 the coast road, the motel's ground floor and pool, the railway, the scrapyard, the
// Junction 12 roadblock, Route 9, the weigh station and the toll plaza; storey 1 the motel's upper gallery and rooms,
// the signal box's lever room, the interchange flyover, the weigh station office roof and the scrapyard crane's platform;
// storey 2 the Forty Winks sign catwalk on the motel roof and the scrapyard crane cab.
//
// The route snakes through three bands, south to north. The sea is the whole south edge.
//
//   x:  0        30        60        90        120       150       180       210  223
//   z 2                                                         CCCCCCCCCCCCCCCCCCCCC   far carriageway (lane C zone)
//     9                   dunes          |AAAAAAAAAAAAAAAAAAAAAAA|  [TOLL OFFICE]|t|      t: the emergency turnaround
//    30  ROUTE 9 ==========================#lorry  main carriageway  b G[No.9]$  |t| yard  b: the booth rows, G: the gun
//    46     |s|     dunes     |== weigh lane [scale] office ==E= BBB  b  fuel island   E: the weigh station exit gate
//    58  ===|boom|===========================================================
//    59  JUNCTION 12 yard  ~~flyover (st. 1)~~ |W   CRUMB & DAUGHTER AUTO SALVAGE (maze)  E| X crossing  [signal box]
//    80     convoy lane | [mess room]          |    crane cab (st. 2)  office  crusher     |   near side <- rear lane
//    95  ==========================================================  motel  =====[blocker]==
//   100  hill (rock) ...............................  rooms 21-24 (st. 1) |  CAR PARK
//   110                                               pool deck ~~pool~~  gen  |  (the Valet)
//   125  [START]           beach shop                 [linen][office] [plant]  |
//   130  TUNNEL ==== COAST ROAD =================================================|coach
//   140  ----- sea wall ----- lay-by ---- beach (Big Lou asleep at the west end) ------
//   151  ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ sea ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
//
// Route: the east portal control room (start, 5.15b) → east along the coast road (5.16) → the Forty Winks Motel's
// linen room (checkpoint, 5.17) → up the north stairs to the gallery, room to room 21 → 24 past the fallen awning for
// the keycard (5.18) → the breaker in the generator room and the pool pump in the plant room, across the pool (split,
// 5.19) → hold the gallery while the road blocker sinks (5.20) → across the car park past the Valet (Brute, 5.21) →
// down the rear lane to Driftwood Crossing (5.22) → round the wagons to the signal box's lever room (5.23) → west
// through the scrapyard maze along the railway (5.24) → the Guard's mess room under the Junction 12 flyover
// (checkpoint, 5.25) → walk the convoy up the slip road and east along Route 9 to the weigh station scale (escort,
// 5.26) → hold the weigh lane (5.27) → the toll office break room (checkpoint, 5.28) → the Big Hold On at the fuel
// island (5.29) → aboard the No. 9 (5.30).
// Tile coordinates: x grows east, z grows south. Arrow rot 0 points south (+z).
import { LevelBuilder, F, WALL, hash2, type Rect, type Theme } from '../level';
import { STOREY } from '../constants';

export const META = { id: 'ch5b', title: 'Snooze Button', subtitle: 'The Coast Road', no: 5, part: 2, campaign: 2 };

const S = 0, E = Math.PI / 2, WEST = -Math.PI / 2, N = Math.PI;
const CREAM = '#fff1c9', GOLD = '#ffd43b', RED = '#ff5a5a', TEAL = '#63e6be', LAV = '#c9a8ff', SKY = '#a8d8ff', OLIVE = '#c8d48a';
const ARMY = 0x5f6b3f, RUST = 0x9a6a4a;
/** Sun-bleached car paint. */
const CARS = [0xff8a80, 0x7fb3e6, 0xf2d06b, 0x9ad4b0, 0xc9a8ff, 0xf4a3c0, 0xe8e3f0, 0x8a9ab8];

/** Late morning on the coast: a bleached horizon under a deep blue sky; the lavender fog bank is the renderer's, offshore. */
const THEME: Theme = {
  time: 'day',
  sky: [0xf6ecd8, 0x8fcaf5, 0x2f7fd6],
  fog: 0xd6e4f2, fogNear: 60, fogFar: 200,
  buildings: [0xf6d2b0, 0xbfe3d2, 0xf4c6c0, 0xc6d4f2, 0xf6e2a8, 0xe6c8ea],
  floors: {
    [F.ASPHALT]: 0x6b6d80, [F.CONCRETE]: 0xb0acb6, [F.SIDEWALK]: 0xddd2c0, [F.SAFE]: 0xf2dcae, [F.DIRT]: 0xe2cf9e,
    [F.GRASS]: 0x9cbf6a, [F.WATER]: 0x3f8fd0, [F.INTERIOR]: 0xd8c8c0, [F.WOOD]: 0xb07c4c, [F.TILES]: 0xe8f0f4,
  },
};

const INTRO = '10:50 a.m. Big Lou is snoring happily at the bottom of the embankment, and the No. 9 is through Maple Tunnel. On this side Route 9 runs along the sea, and the sea has a fog on it. Lavender, in broad daylight. Somewhere ahead the Guard is holding a roadblock with sixty-one people behind it, and somewhere ahead a sleepwalker is leaving a trail of very expensive slippers.';

export function build() {
  const W = 224, H = 232;
  const b = new LevelBuilder(W, H, 3);

  // Default: wooded hills everywhere that isn't carved (the hill over the coast road, the cuttings, the land between the
  // bands): a dense treeline, 6.5–9 m in 2x2 clumps (the renderer draws trees on hedge this tall). Bare rock only round
  // Maple Tunnel's east portal.
  const WILD = 6.5;
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) b.walls(x, z, x, z, WALL.HEDGE, WILD + Math.floor(hash2(x >> 1, z >> 1) * 4) * 0.85);
  b.walls(0, 118, 8, 137, WALL.ROCK, 10);

  const R = (x0: number, z0: number, x1: number, z1: number, lv?: number): Rect => (lv ? { x0, z0, x1, z1, lv } : { x0, z0, x1, z1 });
  /** A solid block of building, `h` m tall. */
  const bldg = (x0: number, z0: number, x1: number, z1: number, h: number) => { b.fill(x0, z0, x1, z1); b.walls(x0, z0, x1, z1, WALL.BUILDING, h); };
  /** A fence (chain-link), or a low wall when `h` is small. */
  const fence = (x0: number, z0: number, x1: number, z1: number, h = 2) => { b.fill(x0, z0, x1, z1); b.walls(x0, z0, x1, z1, WALL.FENCE, h); };
  /** Stacked car shells: solid walls along the scrapyard lanes. */
  const stack = (x0: number, z0: number, x1: number, z1: number) => { b.fill(x0, z0, x1, z1); b.walls(x0, z0, x1, z1, WALL.SCRAP, 4.6); };
  const car = (x: number, z: number, w: number, d: number, k: number) => b.prop('car', x, z, w, d, { color: CARS[k % CARS.length] });
  /** A sleeper trail: slippers and dressing gowns, here running down to the sand. */
  const zz = (x: number, z: number, rot = S) => b.label('zZ', x, z, 16, LAV, rot);
  /** Work put off until a later section (hide spots, whose ids are their fill order). */
  const later: (() => void)[] = [];
  /**
   * A quarter turn for a vehicle track: points on the arc round (cx, cz) of radius r from angle a0 to a1 (radians,
   * 0 = +x, PI/2 = +z), in `n` steps, so no vertex turns more than 90 / n degrees (the convoy swings at each vertex).
   */
  const arc = (cx: number, cz: number, r: number, a0: number, a1: number, n = 4): [number, number][] => {
    const out: [number, number][] = [];
    for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; out.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); }
    return out;
  };

  // ------------------------------------------------------------------
  // 1. The east portal, the coast road, the beach and the sea (5.15b, 5.16)
  // ------------------------------------------------------------------
  // The sea, out to the fog: water right through the map's outer ring (the renderer runs it on past the edge to the
  // horizon), 160 m deep so its corners lie in the haze. East of the beach the coast bends away into it.
  b.carve(0, 151, W - 1, H - 1, F.WATER);
  b.carve(198, 138, W - 1, 150, F.WATER);
  b.carve(1, 139, 197, 150, F.DIRT);                                   // the beach
  b.carve(1, 129, 197, 137, F.ASPHALT);                                // the coast road
  b.paint(9, 129, 197, 129, F.SIDEWALK); b.paint(1, 137, 197, 137, F.SIDEWALK);
  // Maple Tunnel's east mouth: a few metres of tube going back into the hill.
  b.carve(1, 130, 5, 136, F.INTERIOR);
  b.label('MAPLE TUNNEL', 6.5, 133, 14, CREAM, E); b.label('EAST PORTAL', 8.5, 133, 10, GOLD, E);
  // The sea wall: a low stone wall with steps down to the sand.
  b.fill(1, 138, 197, 138); b.walls(1, 138, 197, 138, WALL.ROCK, 1.1);
  for (const x of [10, 40, 72, 104, 134, 166]) b.carve(x, 138, x + 1, 138, F.DIRT);
  // The lay-by: a bulge of the road toward the sea, with the coin telescope pointed at Pillow Point.
  b.carve(52, 138, 60, 139, F.ASPHALT);
  b.fill(51, 139, 51, 140); b.fill(61, 139, 61, 140); b.fill(52, 140, 60, 140); b.walls(51, 139, 61, 140, WALL.ROCK, 1.1);
  b.prop('beacon', 56, 139);
  b.note(55, 139, 'Coin telescope plaque', 'PILLOW POINT, 6 MILES. On a clear day you can see the big wheel at Snoozeland! [Today you can see fog.]');
  b.label('LAY-BY', 56, 137.4, 10, CREAM, S);
  b.pick('medkit', 53, 138); b.pick('ammo', 59, 138);
  // Big Lou, part 1's boss, asleep on his mattress at the foot of the embankment below the portal. Not hostile.
  b.prop('bed', 4, 143, 3, 2, { color: 0xb79be0 });
  b.label('z z Z', 5.5, 142.2, 18, LAV, S); b.label('BIG LOU', 5.5, 146, 10, CREAM, S);
  // Beach huts and the sleepers' trails down to the sand.
  for (const [x, z] of [[28, 141], [88, 142], [120, 141], [152, 142], [184, 141]]) b.prop('cabin', x, z, 3, 2, { color: CARS[(x >> 2) % CARS.length] });
  for (const [x, z] of [[24, 140], [66, 142], [98, 141], [140, 141], [174, 142], [190, 146]]) zz(x, z, S);
  for (const [x, z] of [[46, 147], [112, 148], [160, 146]]) b.prop('rock', x, z);

  // The east portal control room (start safe room): a little block in the hillside, its window on the coast road.
  b.walls(8, 120, 18, 128, WALL.BUILDING, STOREY);
  b.carve(9, 121, 17, 127, F.SAFE);
  const ctrlDoor = b.door(12, 128, 13, 128, 'shutter', 'CONTROL ROOM');
  b.prop('desk', 14, 121, 2, 1);
  const portalRadio = b.obj('radio', 17, 121, 'Radio Dot from the portal');
  b.note(13, 121, 'Sign log', 'ROUTE 9 MESSAGE SIGNS. 06:40 FOG ADVISORY: PILLOW POINT. 07:15 SLEEPWALKERS ON ROAD, DRIVE SLOW. 07:30 ROUTE 9 CLOSED AT J12. 09:44 MAPLE TUNNEL CLOSED: OBSTRUCTION (MATTRESS).');
  b.pick('smg', 9, 122); b.pick('shotgun', 9, 123); b.pick('rifle', 9, 124); b.pick('stargazer', 9, 125);
  b.pick('ammo', 10, 127); b.pick('ammo', 11, 127);
  b.pick('medkit', 16, 127); b.pick('medkit', 17, 127); b.pick('espresso', 17, 126); b.pick('machete', 17, 124);
  b.label('CONTROL ROOM', 13, 126.4, 10, CREAM, N);
  b.start([[11.5, 124.5], [12.5, 124.5], [11.5, 125.5], [12.5, 125.5]]);
  // (The No. 9 is not here: Dot has driven on round to the Guard's roadblock; it is the convoy's lead car at Junction 12.)

  // The coast road: abandoned cars facing every way, a few with Snoozle alarms; the long bright sightline east.
  b.alarmCar(36, 131, 2, 1, { color: CARS[0] });
  b.alarmCar(68, 134, 2, 1, { color: CARS[4] });
  b.alarmCar(98, 131, 2, 1, { color: CARS[2] });
  b.alarmCar(128, 134, 2, 1, { color: CARS[5] });
  // (Their Under-Bed spots are authored after the motel's: hide 0, always filled, is the brief's teaching spot in room 21.)
  car(20, 135, 2, 1, 1); later.push(() => b.hide(20, 135, '-z'));
  car(28, 130, 1, 2, 3);
  car(46, 135, 2, 1, 6);
  car(58, 130, 2, 1, 7);
  car(84, 135, 2, 1, 3); later.push(() => b.hide(84, 135, '-z'));
  car(112, 130, 2, 1, 1);
  car(118, 135, 1, 2, 6); later.push(() => b.hide(118, 135, '-x'));
  car(146, 135, 2, 1, 2);
  car(178, 130, 2, 1, 0); car(186, 134, 2, 1, 7);
  b.pick('ammo', 46, 130); b.pick('ammo', 110, 136);
  b.label('COAST ROAD', 30, 133, 22, CREAM, E); b.label('ROUTE 9', 90, 133, 22, CREAM, E);
  for (const x of [22, 40, 58, 76, 94, 112, 130, 148, 166, 184]) b.lamp(x, 128.9);
  for (const x of [26, 62, 100, 136]) b.arrow(x, 133, E);
  // The beach shop: an optional side room in the hillside, its doorway watched by a security alarm.
  b.walls(79, 122, 87, 128, WALL.BUILDING, STOREY);
  b.carve(80, 124, 86, 127, F.INTERIOR);
  b.carve(82, 128, 83, 128, F.INTERIOR);
  b.securityAlarm(82, 124, '+z');
  b.prop('shelf', 86, 124, 1, 2); b.prop('counter', 80, 124, 1, 1);
  b.pick('ammo', 80, 126); b.pick('medkit', 86, 127); b.pick('firebomb', 80, 127); b.pick('deagle', 85, 124);
  b.label('BEACH SHOP', 82.5, 129.6, 10, GOLD, S);
  b.density(1, 129, 197, 137, 1.2);
  b.density(1, 139, 197, 150, 1.5);                                     // sleepers wandering up off the sand

  // ------------------------------------------------------------------
  // 2. The Forty Winks Motel (5.17 – 5.20)
  // ------------------------------------------------------------------
  // Two storeys of rooms (the west and north wings) round a pool deck, a single-storey front on the road (office,
  // linen room, pool plant room), the generator room under the north stairs. Storey 0:
  //
  //     x118     x125      x140      x155   x165    x170
  //  96  WWWWWWWNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNGGGGGGGG#     W west wing (rooms 11-14), N north wing (15-19)
  // 102  WWWWWWW....................................ggggg..#   g generator room (breaker), a: its alarm
  // 104  WWWWWWW..............................s^^#gggggg..#   ^ north stairs (to the north gallery)
  // 107  WWWWWWW.....................................:::::#   : deck
  // 109  WWWWWWW.............~~~~~~~~~~~~~~~~~~~~~~~~~...  >  ~ pool; > the gate to the car park
  // 116  WWWWWWW.^^^........~~~~~~~~~~~~~~~~~~~~~~~~~...   ^ south stairs (to the west gallery)
  // 118  WWWWWWW############LLLLLLLLL###PPPPPP#####      L linen room (safe), O office, P pool plant room
  // 124  WWWWWWW############OOOOOOOOO###########
  // 128  ####################  door  ########### -> coast road
  b.walls(118, 96, 157, 117, WALL.BUILDING, 2 * STOREY);              // the two-storey wings
  b.walls(125, 118, 169, 128, WALL.BUILDING, STOREY);                 // the single-storey front and the east wall
  b.walls(158, 96, 169, 117, WALL.BUILDING, STOREY);
  b.carve(125, 102, 157, 103, F.CONCRETE);                             // north walkway, under the gallery
  b.carve(125, 104, 126, 114, F.CONCRETE);                             // west walkway, under the gallery
  b.carve(127, 104, 168, 117, F.CONCRETE);                             // the pool deck
  b.carve(140, 109, 165, 114, F.WATER);                                // the pool (kidney: corners rounded)
  for (const [x, z] of [[140, 109], [140, 114], [165, 109], [165, 114], [141, 109], [164, 114]]) b.carve(x, z, x, z, F.CONCRETE);
  b.label('POOL', 152.5, 111.5, 18, SKY, E);
  // North stairs up to the north gallery, a planter on their west side.
  b.fill(155, 104, 155, 106); b.walls(155, 104, 155, 106, WALL.HEDGE, 1.2);
  b.stairs(156, 104, 157, 106, '-z');
  // South stairs up to the west gallery, a planter on their north side.
  b.fill(127, 115, 129, 115); b.walls(127, 115, 129, 115, WALL.HEDGE, 1.2);
  b.stairs(127, 116, 129, 117, '-x');
  // Generator room, under the north stairs: the breaker board, and a security alarm over the doorway.
  b.fill(158, 96, 165, 106); b.walls(158, 96, 165, 106, WALL.BUILDING, STOREY);
  b.carve(159, 103, 164, 105, F.INTERIOR);
  const genDoor = b.door(161, 106, 162, 106, 'shutter', 'GENERATOR ROOM');
  b.securityAlarm(161, 103, '+z');
  const breaker = b.obj('terminal', 164, 103, 'Pull the breaker');
  b.note(159, 105, 'Breaker board label', 'CAR PARK BLOCKER HYDRAULICS SHARED WITH POOL PUMP. Pull breaker AND pump together or it jams. Two people! Mgmt');
  b.prop('gen', 159, 103);
  b.label('GENERATOR', 161.5, 107.6, 10, GOLD, S);
  // Pool plant room at the south end, facing the generator room across the pool.
  b.carve(159, 119, 164, 122, F.INTERIOR);
  b.carve(161, 118, 162, 118, F.CONCRETE);
  const poolPump = b.obj('valve', 164, 121, 'Pull the pool pump');
  b.prop('tank', 159, 121, 2, 2, { color: 0x7fb3e6 });
  b.label('POOL PLANT', 161.5, 116.4, 10, SKY, N);
  // The linen room (checkpoint safe room) behind the office: towels, a laundry radio, a red door each side.
  b.carve(147, 119, 154, 123, F.SAFE);
  const linenBack = b.door(150, 118, 151, 118, 'shutter', 'LINEN ROOM');
  const linenIn = b.door(152, 124, 153, 124, 'shutter', 'LINEN ROOM');
  const latch = b.obj('lever', 147, 119, 'Open the safe room door');
  b.prop('shelf', 154, 119, 1, 2);
  b.pick('smg', 148, 123); b.pick('shotgun', 149, 123); b.pick('rifle', 150, 123); b.pick('autoshotgun', 151, 123);
  b.pick('ammo', 154, 122); b.pick('ammo', 154, 123);
  b.pick('medkit', 152, 121); b.pick('medkit', 153, 121); b.pick('espresso', 147, 123); b.pick('rattle', 153, 119);
  b.label('LINEN', 150.5, 121, 10, CREAM, N);
  // The office: the front door off the road, watched by the security alarm on the back wall.
  b.carve(147, 125, 154, 127, F.INTERIOR);
  b.carve(150, 128, 151, 128, F.SIDEWALK);
  b.securityAlarm(150, 125, '+z');
  b.prop('counter', 147, 127, 2, 1);
  b.note(147, 125, 'Night clerk\'s note', 'Wake-up calls 6:30 to 8:00. Nobody picked up. Went round knocking at 8:15. Every door open, every bed empty, dressing gowns down by the water. Keycard\'s in my room. Going for a lie-down. J');
  b.label('OFFICE', 150.5, 129.6, 10, GOLD, S);
  b.label('FORTY WINKS MOTEL', 150.5, 131.6, 20, GOLD, S);
  b.deco('lightbox', 150.5, 128.1, { y: 3.2, w: 5, h: 1, text: 'FORTY WINKS', color: 0xffffff, color2: 0x6a4fb0, rot: S });
  // The gate from the deck to the car park.
  b.carve(169, 108, 169, 112, F.CONCRETE);
  // Deck dressing: sun loungers, a lifeguard chair, towels left where the guests got up and walked to the sea.
  for (const [x, z] of [[131, 106], [135, 106], [131, 116], [135, 116]]) b.prop('bench', x, z, 2, 1);
  b.prop('bench', 167, 115, 1, 2); b.prop('barrel', 127, 104); b.prop('bush', 137, 104);
  for (const [x, z] of [[133, 112], [146, 116], [158, 108]]) zz(x, z, S);
  b.pick('ammo', 128, 108); b.pick('medkit', 167, 104); b.pick('ammo', 166, 117);
  for (const [x, z] of [[130, 104.4], [150, 104.4], [167, 112], [138, 117.6], [128.5, 110]]) b.lamp(x, z);
  b.arrow(152, 116.5, E); b.arrow(167, 110, N); b.arrow(158, 108, WEST);

  // Storey 1: the upper gallery (an L along the west and north wings), rooms 21-24 in the west wing, two open rooms in
  // the north wing. Halfway down the west gallery the awning has come down across it: the way on is through the rooms.
  b.level(1);
  b.fill(118, 96, 157, 101); b.fill(118, 96, 124, 117);
  b.carve(125, 97, 126, 117, F.CONCRETE);                              // west gallery
  b.carve(127, 102, 157, 103, F.CONCRETE);                             // north gallery
  b.fill(125, 104, 126, 110); b.walls(125, 104, 126, 110, WALL.BUILDING, 2.2);   // the fallen awning, a heap across the gallery
  b.label('AWNING DOWN', 125.5, 111.6, 8, RED, N);
  // Rooms 21 (north) to 24 (south), joined by connecting doors; only 21 opens onto the gallery.
  const rooms: [number, number][] = [[97, 100], [102, 105], [107, 110], [112, 116]];
  for (const [z0, z1] of rooms) b.carve(119, z0, 123, z1, F.WOOD);
  b.carve(124, 98, 124, 98, F.WOOD);                                   // room 21's door
  for (const z of [101, 106, 111]) b.carve(121, z, 121, z, F.WOOD);    // connecting doors
  rooms.forEach(([z0], k) => {
    b.prop('bed', 119, z0 + 1, 2, 2, { color: [0xf4a3c0, 0xa8d8ff, 0xf6e2a8, 0xc9a8ff][k] });
    b.hide(120, z0 + 1, '+x');
    b.label(String(21 + k), 123.2, z0 + 0.5, 9, GOLD, E);
  });
  b.fakeDoor(124, 113, 124, 114, '+x');
  b.deco('sign', 124.95, 113.9, { y: 1.5, w: 0.9, h: 0.5, text: 'DO NOT DISTURB', color: 0xffffff, color2: 0xc8324b, rot: E });
  b.item('keycard', 'keycard', 122, 115, 'keycard');
  b.note(123, 112, 'Snoozle alarm clock', 'SNOOZED 9 TIMES. Sticky note on the button: "five more minutes"');
  b.pick('ammo', 123, 97); b.pick('plaster', 123, 108);
  // From room 24's back window, a ladder to the roof: in the room's south-west corner, against the end wall.
  b.ladder(119, 116, '+z');
  // Two open rooms in the north wing (more beds, more slippers), the rest shut.
  for (const [x0, k] of [[129, 0], [143, 1]] as const) {
    b.carve(x0, 97, x0 + 5, 100, F.WOOD);
    b.carve(x0 + 2, 101, x0 + 2, 101, F.WOOD);
    b.prop('bed', x0, 98, 2, 2, { color: [0x9ad4b0, 0xff8a80][k] });
    b.hide(x0 + 1, 98, '+x');
    b.pick(k ? 'medkit' : 'ammo', x0 + 5, 97);
  }
  b.pick('shotgun', 134, 100);
  for (const x of [137, 151]) b.fakeDoor(x, 101, x + 1, 101, '+z');
  b.lamp(126, 100); b.lamp(140, 103.6); b.lamp(156, 103.6); b.lamp(126, 116);
  b.arrow(140, 102.5, WEST); b.arrow(125.5, 101, N);
  // Storey 2: the Forty Winks sign catwalk along the roof's west and north edges: a rifle perch over the pool.
  b.level(2);
  b.carve(119, 97, 120, 117, F.CONCRETE);
  b.carve(121, 97, 150, 98, F.CONCRETE);
  b.deco('lightbox', 136, 96.6, { y: 0.4, w: 12, h: 2.2, text: 'FORTY WINKS', color: 0xfff1c9, color2: 0x6a4fb0, rot: S });
  b.pick('stargazer', 119, 99); b.pick('ammo', 121, 97); b.pick('ammo', 146, 98);
  b.lamp(120, 106); b.lamp(140, 98);
  b.level(0);
  for (const f of later.splice(0)) f();                                // the coast road's car spots (hides 6-8)
  b.density(118, 96, 169, 128, 1.1);

  // ------------------------------------------------------------------
  // 3. The motel car park (5.21: the Valet)
  // ------------------------------------------------------------------
  // Guests' cars in neat rows, a valet stand by the road, alarms on several cars, the steel road blocker across the
  // back exit (north) onto the rear lane. The coach slewed across the coast road just past it ends the road.
  b.carve(170, 96, 197, 128, F.ASPHALT);
  const blocker = b.door(188, 95, 191, 95, 'shutter', 'ROAD BLOCKER');
  b.label('ROAD BLOCKER', 189.5, 97, 10, RED, N);
  b.prop('bus', 198, 129, 2, 9, { color: 0x7fb3e6 });                  // the coach across both lanes
  b.label('ROAD CLOSED', 195, 133, 12, RED, E);
  // Rows of parked cars (1 x 2, nose in), aisles between them.
  for (const z of [101, 113, 121]) for (const x of [172, 175, 178, 181, 184, 194]) {
    if ((x === 178 && z === 101) || (x === 175 && z === 121) || (x === 194 && z === 113)) continue;   // the alarm cars
    car(x, z, 1, 2, x + z);
  }
  b.alarmCar(178, 101, 1, 2, { color: CARS[2] });
  b.alarmCar(175, 121, 1, 2, { color: CARS[0] });
  b.alarmCar(194, 113, 1, 2, { color: CARS[4] });
  b.hide(172, 113, '-z'); b.hide(181, 101, '-z'); b.hide(184, 122, '+z'); b.hide(194, 121, '-x');
  // The valet stand.
  b.prop('counter', 172, 126, 2, 1, { color: 0xc8324b });
  b.label('HI, I\'M KEV. HAPPY TO PARK YOU!', 173, 124.8, 7, CREAM, N);
  b.label('VALET', 173, 127.6, 10, GOLD, S);
  b.pick('ammo', 196, 97); b.pick('medkit', 170, 97);
  for (const [x, z] of [[172, 108], [189, 108], [180, 126], [196, 104], [189, 98]]) b.lamp(x, z);
  b.arrow(189.5, 104, N); b.arrow(189.5, 116, N);

  // ------------------------------------------------------------------
  // 4. The rear lane, Driftwood Crossing and the signal box (5.22, 5.23)
  // ------------------------------------------------------------------
  // The rear lane runs down through blown sand to the coast-line railway. A string of freight wagons stands across the
  // crossing; the signal box is on the far side of the line, reached round the east end of the wagons.
  b.carve(186, 88, 193, 94, F.DIRT);
  b.carve(186, 85, 206, 88, F.DIRT);
  b.carve(201, 74, 206, 86, F.DIRT);
  b.carve(188, 73, 214, 80, F.DIRT);                                   // the near side of the crossing
  for (const [x, z] of [[187, 92], [192, 89], [198, 86], [204, 82], [202, 77]]) b.prop('bush', x, z);
  // Pell's trail: a line of footprints in the sand drifts, one bare foot and one slipper.
  for (const [x, z, r] of [[189.5, 91, N], [195, 86.5, E], [203.5, 84, N], [203.5, 79, N]] as const) b.arrow(x, z, r);
  b.label('REAR LANE', 189.5, 93, 10, CREAM, N);
  // The line: ballast, the main rails and the loop siding. Wagons stand on both sides of the crossing.
  b.carve(188, 71, 214, 72, F.CONCRETE);
  b.rail(60, 72, 222, 72); b.rail(196, 68, 222, 68);
  b.prop('hopper', 188, 71, 4, 2, { color: RUST }); b.prop('hopper', 192, 71, 3, 2, { color: 0x6a5a7a });
  // East of the crossing the line runs on to the loop siding: when the points go over, the goods wagon on the crossing
  // rolls one wagon length east and comes to rest on the low buffer sleepers at x 200-203 (what blocks there before and
  // after is the same low pile). The wagons west of it stay put, a clear gap behind the crossing so it rolls only east.
  b.prop('pallet', 200, 71, 4, 2, { color: 0x6a5a4a });
  b.prop('hopper', 206, 71, 2, 2, { color: 0x6a5a7a });
  const crossing = b.door(196, 71, 199, 72, 'barricade', 'FREIGHT WAGONS', { look: 'container' });
  b.label('DRIFTWOOD CROSSING', 197.5, 75, 14, GOLD, N);
  b.note(194, 74, 'Silk slipper', 'A left slipper, silk, monogrammed G.P. Size 9. Sand inside. The right one is nowhere to be seen.');
  b.note(199, 74, 'Phone', 'Screen: "9:00 BOARD MEETING, Dreamwell HQ. Don\'t be late, Gideon." SNOOZE / DISMISS. Snoozed 14 times. 23 missed calls from "Board".');
  b.pick('ammo', 191, 78); b.pick('medkit', 212, 79);
  b.lamp(193, 73.2); b.lamp(210, 73.2); b.lamp(203, 80.6);
  b.arrow(209, 76, E); b.arrow(211, 73.5, N);
  // The far side: the road on from the crossing (to the scrapyard gate) and, fenced off from it, the signal box yard.
  b.carve(196, 59, 199, 70, F.ASPHALT);
  b.carve(183, 59, 195, 62, F.ASPHALT);
  b.carve(202, 59, 214, 70, F.DIRT);
  fence(200, 59, 201, 70, 2.2);
  // The signal box: the locking room below, the lever room up the outside stairs, long windows on the line.
  bldg(204, 62, 210, 67, 2 * STOREY);
  b.carve(205, 63, 209, 66, F.INTERIOR);
  b.carve(207, 67, 207, 67, F.INTERIOR);
  b.prop('shelf', 205, 63, 2, 1);
  b.fill(213, 64, 213, 66); b.walls(213, 64, 213, 66, WALL.FENCE, 1.2);
  b.stairs(211, 64, 212, 66, '-z');
  b.label('SIGNAL BOX', 211.5, 68.6, 9, CREAM, N);
  b.pick('ammo', 206, 69);
  b.level(1);
  b.fill(204, 62, 210, 67);
  b.carve(205, 63, 209, 66, F.WOOD);
  b.carve(210, 63, 210, 63, F.WOOD);
  b.carve(211, 62, 212, 63, F.CONCRETE);                               // the landing at the top of the stairs
  const points = b.obj('lever', 206, 64, 'Throw the points in the signal box');
  b.label('POINTS: LOOP SIDING', 207, 65.5, 7, GOLD, N);
  b.note(209, 66, 'Signal box logbook', '2:55 a.m. The 2:10 coast freight through, on time. Extra on the tail: one lavender tanker, no number, waybill PILLOW POINT. Guard said don\'t write it down. Written down.');
  b.note(209, 65, 'Logbook, last page', '6:40 a.m. Fog coming in off the sea. Smells of lavender. First train\'s not till 7:50. Kettle\'s on. Just resting my eyes until the');
  b.lamp(208, 64.5);
  b.level(0);

  // ------------------------------------------------------------------
  // 5. Crumb & Daughter Auto Salvage (5.24)
  // ------------------------------------------------------------------
  // Flattened cars stacked three high make solid walls along narrow lanes (shotgun range). Bands, north to south: the
  // north lane (z 59-62), a stack band, the rail lane along the line (z 70-73), a stack band, the south lane (z 83-85)
  // and the south stacks with the office and the crusher. Route: east gate → north lane → cut N1 → rail lane (the crane)
  // → cut S1 → south lane (office, crusher) → cut S2 → rail lane → west gate. Every bonnet is open and every battery
  // tray empty: no car alarms here. Under-Beds lie under the bottom row of hulks.
  b.carve(66, 59, 181, 92, F.DIRT);
  b.carve(182, 59, 182, 62, F.DIRT);                                   // east gate (from the crossing road)
  b.carve(64, 70, 65, 73, F.DIRT);                                     // west gate (the line, under Junction 12)
  stack(66, 59, 103, 62);                                              // north lane only runs east of x 104
  stack(66, 63, 181, 69);                                              // north stacks...
  b.carve(150, 63, 152, 69, F.DIRT);                                   // ...cut N1
  b.carve(112, 63, 116, 66, F.DIRT);                                   // ...a pocket off the north lane
  b.carve(126, 64, 137, 69, F.DIRT);                                   // ...the crane yard, open to the rail lane
  stack(118, 70, 121, 73);                                             // scrap spilled across the line
  stack(66, 74, 181, 82);                                              // south stacks...
  b.carve(122, 74, 124, 82, F.DIRT);                                   // ...cut S1
  b.carve(88, 74, 90, 82, F.DIRT);                                     // ...cut S2
  b.carve(160, 74, 164, 78, F.DIRT);                                   // ...a pocket off the rail lane stub
  stack(66, 83, 83, 92); stack(129, 83, 181, 92);                      // the south lane runs x 84-128
  stack(84, 86, 128, 92);
  // The yard office (the whiteboard) and the crusher, off the south lane.
  b.carve(94, 86, 100, 90, F.DIRT);
  b.prop('container', 95, 87, 3, 3, { color: 0x8a8a99 });
  b.label('CRUSHER', 97, 90.6, 9, RED, S);
  bldg(104, 86, 111, 91, 3.2);
  b.carve(105, 87, 110, 90, F.INTERIOR);
  b.carve(107, 86, 108, 86, F.INTERIOR);
  b.prop('desk', 105, 87, 2, 1);
  b.note(110, 88, 'Scrapyard whiteboard', 'ALL BATTERIES PULLED FOR RECYCLING, so NO, the alarms will NOT go off, Kevin. Stacks are 3 high, don\'t climb them. Crane\'s for me only. Ma Crumb');
  b.pick('espresso', 105, 89); b.pick('medkit', 110, 90); b.pick('ammo', 106, 90); b.pick('shotgun', 109, 87);
  // The magnet crane: a steel tower, a ladder to its platform (storey 1) and another to the cab (storey 2).
  bldg(130, 65, 132, 67, 2 * STOREY);
  b.ladder(133, 66, '-x');
  b.level(1);
  b.carve(130, 65, 132, 67, F.CONCRETE);
  b.ladder(130, 66, '-x');
  b.level(2);
  b.carve(127, 65, 129, 67, F.CONCRETE);
  b.pick('rifle', 127, 65); b.pick('ammo', 128, 67);
  b.level(0);
  b.label('CRANE', 134.5, 68.6, 9, GOLD, S);
  // Bottom-row hulks along the lanes (their bonnets up); the Under-Beds' spots.
  for (const [x, z, w, d, face] of [
    [130, 62, 2, 1, '-z'], [165, 59, 2, 1, '+z'], [128, 73, 2, 1, '-z'], [160, 73, 2, 1, '-z'], [172, 70, 2, 1, '+z'],
    [100, 85, 2, 1, '-z'], [116, 85, 2, 1, '-z'], [100, 70, 2, 1, '+z'], [75, 73, 2, 1, '-z'],
  ] as const) { b.prop('car', x, z, w, d, { color: [RUST, 0x7a6a5a, 0x8a5a4a][(x + z) % 3] }); b.hide(x, z, face); }
  b.prop('container', 140, 59, 4, 1, { color: RUST }); b.prop('barrel', 113, 63); b.prop('crate', 176, 73);
  b.pick('ammo', 114, 65); b.pick('medkit', 116, 63); b.pick('firebomb', 163, 76); b.pick('ammo', 160, 75);
  b.pick('ammo', 135, 64); b.pick('autoshotgun', 110, 71); b.pick('ammo', 86, 84); b.pick('medkit', 70, 71);
  b.label('CRUMB & DAUGHTER AUTO SALVAGE', 172, 61, 12, GOLD, WEST);
  // Pell's trail through the yard: an empty HX-9 Pillow Mist bottle ("complimentary") on the track.
  b.label('HX-9', 150, 71.5, 9, LAV, WEST);
  for (const [x, z, r] of [[170, 60.5, WEST], [151, 64, S], [140, 71.5, WEST], [123, 78, S], [110, 84, WEST], [89, 79, N], [80, 71.5, WEST]] as const) b.arrow(x, z, r);
  for (const [x, z] of [[176, 60.6], [151, 70.4], [136, 72.6], [123, 83.2], [100, 83.2], [89, 73.4], [70, 70.4]]) b.lamp(x, z);
  b.density(66, 59, 181, 92, 1.2);

  // ------------------------------------------------------------------
  // 6. Junction 12: the Guard roadblock under the flyover (5.25, 5.25b)
  // ------------------------------------------------------------------
  // The railway runs on west under the interchange flyover (storey 1) into the Guard's yard: jersey barriers, sandbags,
  // the convoy (the No. 9 at its head, two olive trucks behind) facing north up the slip road, the roadblock's boom
  // across it, and the highways depot whose mess room is the safe room.
  b.carve(10, 59, 63, 92, F.ASPHALT);
  b.paint(10, 70, 63, 73, F.CONCRETE);
  bldg(48, 80, 63, 92, 6);                                             // the depot's salt barn
  bldg(37, 81, 47, 90, STOREY);                                        // the depot office block
  b.carve(38, 82, 46, 89, F.SAFE);
  const messIn = b.door(41, 81, 42, 81, 'shutter', 'MESS ROOM');
  const messOut = b.door(37, 85, 37, 86, 'shutter', 'MESS ROOM');
  const gateSwitch = b.obj('lever', 38, 84, 'Open the roadblock gate');   // by the yard door it opens
  b.prop('desk', 38, 89, 2, 1);
  b.note(40, 89, 'Okafor\'s duty log', 'J12 ROADBLOCK. 10:05 Arrived by the haul road. Coast post found asleep at the barrier, walking for the beach. 10:10 Coffee now mandatory. Nobody rests their eyes. Waiting on the No. 9. Sgt. Okafor');
  b.pick('rifle', 43, 82); b.pick('stargazer', 44, 82); b.pick('autoshotgun', 45, 82); b.pick('smg', 46, 82);
  b.pick('ammo', 46, 85); b.pick('ammo', 46, 86);
  b.pick('medkit', 46, 88); b.pick('medkit', 46, 89); b.pick('espresso', 44, 89); b.pick('firebomb', 43, 89);
  b.label('MESS ROOM', 42.5, 79.4, 10, OLIVE, N);
  // The convoy's lane (kept clear a tile either side of its track) and the boom across the slip road.
  const roadGate = b.door(26, 58, 34, 58, 'boom', 'ROADBLOCK');
  b.label('ROADBLOCK', 30.5, 61, 14, OLIVE, N);
  b.label('JUNCTION 12', 30.5, 64, 16, CREAM, N);
  b.label('G.P.', 33.4, 59.6, 8, LAV, N);                              // the silk belt of his dressing gown, snagged on the wire
  b.arrow(30.5, 66, N);
  for (const [x, z, w, d] of [[25, 61, 1, 3], [35, 61, 1, 3], [25, 92, 1, 1], [12, 60, 10, 1], [37, 60, 18, 1], [22, 76, 1, 4], [35, 70, 1, 3]] as const) b.prop('barrier', x, z, w, d);
  for (const [x, z] of [[14, 64], [16, 86], [20, 90], [56, 76], [12, 80]]) b.prop('crate', x, z);
  b.prop('tent', 13, 83, 3, 2, { color: 0x7a8a52 });
  b.prop('truck', 15, 66, 2, 4, { color: ARMY });                      // a Guard truck with no driver
  // The interchange flyover (storey 1) over the line, its maintenance stairs down into the yard: shade, and a perch.
  for (const x of [18, 42]) for (const z of [66, 76]) b.prop('pillar', x, z);
  b.fill(53, 76, 53, 78); b.fill(56, 76, 56, 78); b.walls(53, 76, 56, 78, WALL.BUILDING, 1.2);
  b.stairs(54, 76, 55, 78, '-z');
  b.level(1);
  b.carve(10, 67, 63, 75, F.ASPHALT);
  b.label('JUNCTION 12', 36, 71, 18, CREAM, E);
  b.pick('ammo', 12, 70); b.pick('rifle', 24, 74); b.pick('medkit', 60, 68);
  b.lamp(20, 67.4); b.lamp(44, 74.6);
  b.level(0);
  b.pick('ammo', 58, 66); b.pick('medkit', 58, 77);
  for (const [x, z] of [[58, 70.4], [36, 78.6], [26, 66], [34, 88], [12, 72]]) b.lamp(x, z);
  b.arrow(60, 71.5, WEST); b.arrow(48, 76.5, WEST); b.arrow(43.5, 79.5, S);
  b.density(10, 59, 63, 92, 0.3);

  // ------------------------------------------------------------------
  // 7. The Junction 12 slip road, Route 9 and the weigh station (5.26, 5.27)
  // ------------------------------------------------------------------
  // The convoy's track: up the slip road, east along Route 9 between the dunes, into the weigh lane round the
  // jackknifed lorry, and onto the scale. Car alarms line the verges, never the convoy's own lane (z 33-35).
  b.carve(20, 16, 97, 29, F.DIRT);                                     // north dunes
  b.carve(20, 40, 90, 53, F.DIRT);                                     // south dunes
  b.carve(20, 30, 97, 39, F.ASPHALT);                                  // Route 9
  b.paint(20, 30, 97, 30, F.SIDEWALK); b.paint(20, 39, 97, 39, F.SIDEWALK);
  b.carve(26, 40, 34, 57, F.ASPHALT);                                  // the J12 slip road
  b.carve(93, 40, 96, 42, F.ASPHALT);                                  // the turn into the weigh lane
  for (const [x, z] of [[24, 20], [33, 24], [45, 18], [52, 25], [66, 19], [79, 23], [88, 17], [40, 50], [56, 46], [70, 51], [84, 45]]) b.prop(hash2(x, z) < 0.5 ? 'bush' : 'rock', x, z);
  for (const [x0, z0, x1, z1] of [[58, 16, 61, 19], [22, 44, 24, 47], [74, 41, 76, 43], [88, 25, 90, 27]] as const) { b.fill(x0, z0, x1, z1); b.walls(x0, z0, x1, z1, WALL.HEDGE, 3.4); }
  b.alarmCar(40, 28, 2, 1, { color: CARS[1] });
  b.alarmCar(58, 40, 2, 1, { color: CARS[5] });
  b.alarmCar(76, 28, 2, 1, { color: CARS[3] });
  b.alarmCar(88, 40, 2, 1, { color: CARS[0] });
  for (const [x, z, k] of [[22, 31, 2], [38, 37, 6], [48, 31, 4], [64, 37, 0], [72, 31, 7], [84, 37, 1]] as const) car(x, z, 2, 1, k);
  // The jackknifed lorry closes the main carriageway east of the weigh lane's turn.
  b.prop('truck', 98, 30, 2, 6, { color: 0xe8e3f0 }); b.prop('container', 98, 36, 2, 4, { color: 0xc8324b });
  b.label('ROUTE 9', 60, 34.5, 26, CREAM, E);
  b.pick('ammo', 34, 41); b.pick('medkit', 26, 41); b.pick('ammo', 62, 29); b.pick('ammo', 90, 30);
  for (const x of [24, 40, 56, 72, 88]) b.lamp(x, 29.6);
  b.arrow(30.5, 44, N); b.arrow(40, 34.5, E); b.arrow(95, 38, S);
  b.density(20, 16, 97, 53, 1.3);                                      // sleepers coming down off the dunes
  // A hole in the dunes' fence onto the weigh lane: another way in for the weigh station's crowd.
  fence(91, 40, 92, 53, 2.2); b.carve(91, 47, 92, 48, F.DIRT);
  // The weigh station: a fenced lane with the platform scale, the office (its roof the perch, a ladder at the back)
  // and the exit gate that only opens when the scale reads zero.
  b.carve(93, 43, 140, 49, F.ASPHALT);
  fence(97, 40, 140, 42, 2.4);                                         // between the weigh lane and the main carriageway
  b.paint(117, 45, 124, 47, F.CONCRETE);
  b.label('SCALE', 120.5, 44.2, 12, GOLD, E);
  b.label('WEIGH STATION', 104, 46, 16, CREAM, E);
  b.carve(104, 50, 118, 55, F.DIRT);
  bldg(108, 50, 114, 53, STOREY);
  b.carve(109, 51, 113, 52, F.INTERIOR);
  b.carve(111, 50, 111, 50, F.INTERIOR);
  b.prop('desk', 109, 51, 2, 1);
  b.deco('lightbox', 111.5, 49.9, { y: 2.7, w: 4, h: 0.8, text: 'OVERWEIGHT', color: 0xffffff, color2: 0xe03131, rot: N });
  b.ladder(111, 54, '-z');
  b.label('LADDER', 111.5, 55.6, 7, CREAM, N);
  b.pick('medkit', 113, 52); b.pick('ammo', 105, 54);
  b.level(1);
  b.carve(108, 50, 114, 53, F.CONCRETE);
  b.pick('ammo', 108, 50);
  b.level(0);
  const weighExit = b.door(141, 43, 141, 49, 'boom', 'WEIGH STATION EXIT');
  b.deco('sign', 140.4, 42.9, { y: 2.6, w: 3, h: 0.9, text: 'ZERO TO EXIT', color: 0xffffff, color2: 0x2b2540, rot: E });
  b.label('ZERO TO EXIT', 138, 46, 10, GOLD, E);
  for (const [x, z] of [[100, 49.4], [116, 42.6], [130, 49.4], [138, 42.6]]) b.lamp(x, z);
  b.arrow(134, 46, E);

  // ------------------------------------------------------------------
  // 8. The toll plaza at the county line (5.28 – 5.30, the Big Hold On)
  // ------------------------------------------------------------------
  // West to east: the main carriageway (lane A) and the weigh station's exit road (lane B) merge into the plaza; the
  // eight booths in a row across it (north 1-4, south 5-8, the drum cage between 4 and 5); 26 m of open apron; the
  // fuel island under its canopy, the Popcorn Gatling's nest at its west edge with the convoy (parked there by 5.28:
  // the two Guard trucks, then the No. 9 at the front) at its back, the pump by the bus door, the supply stand off its
  // south-west corner; the toll office on the island's north side; the emergency turnaround (lane C) behind the
  // gun, fed from the far carriageway behind the office; the maintenance yard's drums beside it; the county line.
  //
  //     x141      x159       x172 x176          x187  x190      x200  x205  x210     x217
  //   2                       CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC      far carriageway
  //   9 .....................................  ......  [TOLL OFFICE: front | break]|t|
  //  12 AAA....   ......  1 ##                 ..................      [break room]|t|      1-4 north booths
  //  24 AAA....   ......  4 ##        apron           ......door......          |t|
  //  29 AAA....   ......  cage<            G@[truck][truck][No. 9 ]   ====== [yard]      G gun facing -x
  //  35 =====fence=====   5 ##           $$$  ~drum bay * ~ [door]               $$         * pump; $ drums
  //  43 BBBBBB|E          6 ##                                                          |   E: weigh exit
  //  52 BBBBBB            8 ##
  b.carve(100, 12, 158, 39, F.ASPHALT);                                // the main carriageway (lane A)
  b.carve(141, 40, 158, 52, F.ASPHALT);                                // the exit road (lane B) and the merge
  b.carve(159, 9, 217, 52, F.ASPHALT);                                 // the plaza
  for (const [x, z, k] of [[108, 14, 0], [116, 33, 3], [124, 20, 5], [132, 36, 1], [140, 15, 6], [146, 27, 2], [112, 26, 7], [150, 46, 4], [146, 50, 0]] as const) car(x, z, 2, 1, k);
  b.prop('truck', 128, 28, 4, 2, { color: 0xe8e3f0 }); b.prop('van', 104, 22, 2, 1);
  b.label('ROUTE 9', 130, 24, 22, CREAM, E);
  // The booths, each on its kerbed island: a low kerb (cover) either side of a booth.
  const booths = [12, 16, 20, 24, 35, 39, 43, 47];
  booths.forEach((z, k) => {
    b.fill(169, z, 176, z + 1); b.walls(169, z, 176, z + 1, WALL.BUILDING, 0.5);
    bldg(172, z, 173, z + 1, 3);
    b.label(String(k + 1), 170, z + 1, 9, k < 4 ? TEAL : GOLD, E);
  });
  b.label('NORTH BOOTHS', 166, 18.5, 14, TEAL, E); b.label('SOUTH BOOTHS', 166, 41.5, 14, GOLD, E);
  b.deco('lightbox', 172.5, 11.4, { y: 3.2, w: 6, h: 1, text: 'NORTH BOOTHS', color: 0x0b3d2e, color2: 0x63e6be, rot: E });
  b.deco('lightbox', 172.5, 50.6, { y: 3.2, w: 6, h: 1, text: 'SOUTH BOOTHS', color: 0x3d2e0b, color2: 0xffd43b, rot: E });
  // The booth cage between booths 4 and 5: a fenced cage of fuel drums, open toward the nest.
  fence(172, 28, 174, 32, 2);
  b.carve(173, 29, 173, 31, F.CONCRETE); b.carve(174, 30, 174, 30, F.CONCRETE);
  b.item('drum', 'tollfuel', 173, 29, 'fuel drum'); b.item('drum', 'tollfuel', 173, 31, 'fuel drum');
  b.label('FUEL DRUMS', 177, 30.5, 18, GOLD, E);
  b.lamp(175.4, 30.5);
  // The apron: open, low cover only, off the lines from the nest to the booth rows.
  b.prop('car', 181, 11, 2, 1, { color: CARS[1] }); b.prop('car', 178, 48, 2, 1, { color: CARS[5] });
  b.prop('barrier', 185, 26, 1, 2); b.prop('barrier', 185, 33, 1, 2);
  // The fuel island under its canopy. The convoy itself pulls up along it when the team reaches the toll office (the
  // 5.28 park, below): the No. 9 at the front (east), its door side to the pump, the two Guard trucks behind it, the
  // rear truck right at the back of the gun's nest. Its footprint (z 28-30, x 188-202) is kept clear of props.
  b.paint(187, 26, 204, 36, F.CONCRETE);
  b.mount('minigun', 187, 29, '-x');
  b.label('POPCORN GATLING', 186.4, 29.5, 8, GOLD, E);
  for (const [x, z] of [[189, 26], [189, 35], [204, 26], [204, 36]]) b.prop('pillar', x, z);
  b.deco('canopy', 188.5, 25.5, { x1: 205, z1: 37, y: 5.4, color: 0x2f7fd6 });
  b.deco('lightbox', 196, 25.4, { y: 4.1, w: 9, h: 1, text: 'LAST FUEL BEFORE PILLOW POINT', color: 0xffffff, color2: 0x2f7fd6, rot: N });
  const pump = b.obj('gen', 195, 33, 'Fill up the convoy');            // 4 tiles from the No. 9's door
  // Supply stand by the pump (within 6 tiles: never thinned): a medkit each, ammo, a firebomb, a rattle and two
  // Espressos for the drum runners.
  // It stands off the island's south-west corner, clear of the pump's and the gun's prompts and of the drum bay; the
  // step's stand (`at`) is beside it, so the hold's own ammo-and-plaster cache lands here too and not at the pump.
  for (const [x, z] of [[184, 38], [185, 38], [184, 39], [185, 39]]) b.pick('medkit', x, z);
  b.pick('ammo', 186, 38); b.pick('ammo', 186, 39);
  b.pick('firebomb', 187, 38); b.pick('rattle', 187, 39); b.pick('espresso', 183, 38); b.pick('espresso', 183, 39);
  b.label('SUPPLY STAND', 185, 40.6, 8, CREAM, E);
  const fuelBay = R(191, 33, 196, 36);
  // The toll office: a front room off the plaza, the break room (checkpoint safe room) behind it.
  bldg(185, 12, 201, 21, STOREY);
  b.carve(186, 13, 190, 20, F.INTERIOR);
  b.carve(185, 17, 185, 18, F.INTERIOR);
  b.carve(192, 13, 200, 20, F.SAFE);
  const officeDoor = b.door(191, 17, 191, 18, 'shutter', 'TOLL OFFICE');
  const plazaDoor = b.door(195, 21, 196, 21, 'shutter', 'PLAZA DOOR');
  const plazaSwitch = b.obj('terminal', 200, 13, 'Open the plaza door');
  b.prop('counter', 198, 20, 2, 1); b.prop('shelf', 186, 13, 2, 1);
  b.note(197, 20, 'Booth 4 log', '10:40 a.m. Pedestrian through lane 4. Silk pyjamas, one slipper, briefcase. Wouldn\'t stop. Kept saying "apologies, running late". Walked on east toward Pillow Point.');
  b.pick('rifle', 192, 13); b.pick('smg', 193, 13); b.pick('shotgun', 194, 13); b.pick('autoshotgun', 195, 13); b.pick('launcher', 196, 13);
  b.pick('ammo', 200, 17); b.pick('ammo', 200, 18);
  b.pick('medkit', 192, 20); b.pick('medkit', 193, 20); b.pick('espresso', 194, 20); b.pick('espresso', 197, 13);
  b.pick('ammo', 188, 16); b.pick('plaster', 189, 20);
  b.label('TOLL OFFICE', 187.5, 22.6, 12, CREAM, E);
  // Lane C: the far carriageway behind the office and the emergency turnaround through the central reservation.
  b.carve(165, 2, 222, 7, F.ASPHALT);
  b.fill(202, 9, 204, 22); b.walls(202, 9, 204, 22, WALL.BUILDING, 1.1);
  b.fill(209, 9, 217, 22);
  b.carve(205, 8, 208, 22, F.ASPHALT);
  const turnGate = b.door(205, 23, 208, 23, 'fence', 'EMERGENCY TURNAROUND');
  b.label('EMERGENCY VEHICLES ONLY', 206.5, 25, 9, RED, E);
  b.lamp(204.6, 24); b.lamp(209.4, 12);
  // The maintenance yard beside the turnaround: the second drum store, outside every arc.
  fence(210, 24, 216, 30, 1.8);
  b.carve(211, 25, 215, 29, F.CONCRETE); b.carve(210, 26, 210, 27, F.CONCRETE);
  b.item('drum', 'tollfuel', 214, 26, 'fuel drum'); b.item('drum', 'tollfuel', 214, 28, 'fuel drum');
  b.label('FUEL DRUMS', 212.5, 31.2, 10, RED, E);
  b.lamp(212.5, 27);
  // The county-line boom: the bus's way out, nothing more.
  b.prop('barrier', 217, 23, 1, 30);
  b.label('COUNTY LINE', 214, 40, 12, CREAM, E);
  b.label('TOLL PLAZA', 182, 46, 18, GOLD, E);
  for (const [x, z] of [[160, 10], [160, 51], [178, 22], [178, 38], [186, 24], [186, 37], [200, 36.6], [210, 40]]) b.lamp(x, z);
  b.arrow(150, 47, E); b.arrow(165, 47, E); b.arrow(180, 44, N); b.arrow(183, 24, N);
  // The arena brings its own crowd: nobody asleep on the plaza or the far carriageway.
  b.density(159, 2, 222, 53, 0);
  b.density(100, 12, 158, 39, 0.6);

  // ------------------------------------------------------------------
  // 9. The land edges: low country, not a wall of rock
  // ------------------------------------------------------------------
  // Wherever the route looks out at the map's edge, the untouched woods become dune grass and scrub (low hedge,
  // see-over) in front of a treeline along the edge itself, with a few far farm sheds and houses, and fences round the
  // car park. The wooded hills between the bands stay as they are.
  const isRock = (x: number, z: number) => { const i = z * W + x; return b.floor[i] === F.NONE && !b.propCell[i] && b.wallKind[i] === WALL.HEDGE && b.wallH[i] >= WILD; };
  /** Re-dress the untouched woods in a rect: `edge` tiles along the given side stay a treeline, the rest becomes scrub. */
  const country = (x0: number, z0: number, x1: number, z1: number, edge: 'n' | 'e' | 'w', depth: number) => {
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      if (!isRock(x, z)) continue;
      const bank = edge === 'n' ? z < depth : edge === 'e' ? x > W - 1 - depth : x < depth;
      if (bank) b.walls(x, z, x, z, WALL.HEDGE, 7.5);
      else b.walls(x, z, x, z, WALL.HEDGE, 1.2 + Math.floor(hash2(x >> 1, z >> 1) * 3) * 0.3);
    }
  };
  country(0, 0, 164, 15, 'n', 3);                                      // behind Route 9's north dunes and the jam
  country(0, 16, 19, 53, 'w', 3);                                      // west of Route 9's dunes
  country(98, 16, 99, 29, 'n', 0);                                     // between the dunes and the main carriageway
  country(165, 0, W - 1, 1, 'n', 2);                                   // behind the far carriageway
  country(218, 2, W - 1, 52, 'e', 2);                                  // past the county line
  country(215, 59, W - 1, 95, 'e', 3);                                 // east of the crossing and the signal box
  country(194, 81, W - 1, 137, 'e', 3);                                // east of the rear lane, the car park and the coach
  for (let z = 56; z <= 95; z++) for (let x = 0; x <= 9; x++) if (isRock(x, z)) b.walls(x, z, x, z, WALL.HEDGE, 7);   // the interchange embankment's trees
  for (let z = 138; z <= 150; z++) if (isRock(0, z)) b.walls(0, z, 0, z, WALL.ROCK, 3.2);                         // rocks at the beach's west end
  // The coast road's north side: a row of low beach-front buildings (shuttered kiosks, a surf school, holiday lets)
  // under the wooded hill, so the road reads as a seafront and its side doors stand in buildings.
  for (let x = 19; x <= 117; x++) for (let z = 125; z <= 128; z++) {
    const i = z * W + x;
    if (b.floor[i] === F.NONE && !b.propCell[i] && b.wallKind[i] !== WALL.BUILDING) b.walls(x, z, x, z, WALL.BUILDING, 4.6 + Math.floor(hash2(Math.floor(x / 7), 3) * 4) * 0.6);
  }
  // Keep lane C out of the plaza's sight: a sound wall between the carriageways.
  b.walls(159, 2, 164, 8, WALL.BUILDING, 4.5); b.walls(165, 8, 201, 8, WALL.BUILDING, 4.5);
  b.walls(209, 9, 217, 22, WALL.BUILDING, 5);                          // the toll authority's garage, east of the turnaround
  // Fences round the car park; the blocker stands in the back one.
  b.walls(198, 96, 198, 128, WALL.FENCE, 2.4); b.walls(170, 95, 197, 95, WALL.FENCE, 2.4);
  // Far farm sheds and beach houses.
  for (const [x0, z0, x1, z1, h] of [[30, 6, 35, 10, 6.5], [70, 8, 74, 11, 5.5], [124, 4, 130, 8, 6], [8, 24, 12, 29, 6], [204, 100, 208, 105, 6.5], [211, 112, 216, 117, 6], [203, 121, 207, 125, 5.5], [217, 75, 219, 80, 5]] as const) {
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (b.floor[z * W + x] === F.NONE) b.walls(x, z, x, z, WALL.BUILDING, h);
  }
  // Route 9 west of the slip road is closed (ROUTE 9 CLOSED AT J12): barriers where it meets the dunes.
  b.prop('barrier', 20, 30, 1, 10);
  // The line runs on east past the signal box to the embankment.
  b.carve(215, 71, 220, 72, F.CONCRETE);
  b.density(215, 71, 220, 72, 0);

  // ------------------------------------------------------------------
  // Quest
  // ------------------------------------------------------------------
  b.use(portalRadio, {                                                 // 5.15b
    objective: 'Radio Dot from the portal', opens: [ctrlDoor],
    radio: [
      ['Dot', 'Lou\'s snoring at the bottom of the bank, happy as a clam. We\'re through, sweet peas!'],
      ['Wren', 'You\'re past the Bell\'s reach now. Everyone asleep out there is up and walking.'],
      ['Nori', 'Look at the sea. There\'s fog on it. Lavender fog. In daylight.'],
      ['Wren', '...That shouldn\'t be there. Nothing we made went to the coast. Not that I know of.'],
      ['Taro', 'Then we\'ll go and ask it.'],
    ],
  });
  b.reach(R(142, 129, 158, 136), {                                     // 5.16
    objective: 'Follow the coast road', opens: [linenIn],
    radio: [
      ['Taro', 'Forty years I\'ve watched the sky over this bay. Never seen the sea wear a fog like that.'],
      ['Pip', 'Wait. It\'s daytime. Why are they still sleepwalking?'],
      ['Wren', 'Once they\'re under, the clock doesn\'t matter. Sun or moon, they keep dreaming.'],
      ['Dot', 'Road\'s blocked past the motel. There\'s a back lane behind it, through their car park.'],
    ],
  });
  b.gather(R(147, 119, 154, 123), {                                    // 5.17
    objective: 'Get into the motel\'s linen room', checkpoint: true, closes: [linenIn],
    radio: [
      ['Nori', 'Sign on the office: \'Wake-up calls 6:30 to 8.\' I don\'t think anyone picked up.'],
      ['Taro', 'My Hana and I stayed here once. She stole a towel. I still have it.'],
      ['Mochi', 'Red door behind the office! Everybody in, and mind the alarm!'],
    ],
  });
  b.use(latch, {                                                       // 5.17b
    objective: 'Open the safe room door', opens: [linenBack],
    radio: [
      ['Dot', 'The car park\'s back gate has a steel blocker up. Needs the motel\'s power.'],
      ['Nori', 'Generator room needs a keycard. The clerk\'s ledger says she \'left it in a room.\''],
      ['Pip', 'Which room?'],
      ['Nori', 'It doesn\'t say.'],
    ],
  });
  b.collect('keycard', {                                               // 5.18
    objective: 'Find the generator room keycard', opens: [genDoor],
    radio: [
      ['Taro', 'Look under every bed before you walk past it. My mother taught me that.'],
      ['Pip', 'Under-Dudes in a MOTEL. This is their natural habitat.'],
      ['Mochi', 'Room service! ...No? Okay. Room by room, team.'],
      ['Nori', 'Room 24 says \'Do Not Disturb.\' We\'re going to disturb.'],
    ],
  });
  b.split(breaker, poolPump, {                                         // 5.19
    objective: 'Pull the breaker and the pool pump',
    radio: [
      ['Nori', 'Breaker label: \'Car park blocker runs off the pool pump. Pull both together.\''],
      ['Pip', 'Who designed this motel? A game designer?'],
      ['Mochi', 'Two and two! Breaker team north, pool team south. Call it when you\'re ready!'],
    ],
  });
  b.holdout(75, {                                                      // 5.20
    objective: 'Hold on while the blocker sinks', horde: true, at: [141.5, 102.5, 1], opens: [blocker],
    radio: [
      ['Dot', 'Oh, that jingle. It\'s on the radio every night. Every sleeper on the beach will hum along.'],
      ['Taro', 'Up on the gallery, everyone. Only one stair comes up here. Watch it well.'],
      ['Pip', 'Pool party! Nobody go in the pool.'],
    ],
  });
  b.reach(R(186, 89, 193, 94), {                                       // 5.21
    objective: 'Get across the car park', brute: true,
    radio: [
      ['Pip', 'He\'s parking cars. By HAND. Parallel Parker!'],
      ['Nori', 'Name badge: \'Hi, I\'m Kev. Happy to park you!\' Let\'s not get parked.'],
      ['Mochi', 'Don\'t hide behind a car he can push! Keep moving!'],
    ],
  });
  b.reach(R(190, 73, 203, 79), {                                       // 5.22
    objective: 'Head down to the level crossing',
    radio: [
      ['Nori', 'One slipper. Silk. Monogrammed G.P.'],
      ['Mochi', 'And a phone, still ringing. \'9:00, board meeting.\' Somebody\'s late for work.'],
      ['Taro', 'Gideon Pell. Walking east in his slippers. Well. In one of them.'],
      ['Wren', 'He\'s sleepwalking to the office. Of course he is. He never took a day off in his life.'],
      ['Dot', 'Those wagons are parked right across the crossing. The signal box can shift them.'],
    ],
  });
  b.use(points, {                                                      // 5.23
    objective: 'Throw the points in the signal box', opens: [crossing],
    radio: [
      ['Nori', 'Logbook. \'2:55 a.m. The 2:10 coast freight. One lavender tanker on the tail.\''],
      ['Nori', '\'Bound for Pillow Point.\''],
      ['Wren', 'That\'s it. That\'s my thirteenth tanker. He sent it down the coast line.'],
      ['Dot', 'Pillow Point, then. That\'s where the No. 9 is going, sweet peas.'],
      ['Pip', 'Main quest updated!'],
    ],
  });
  b.reach(R(56, 69, 63, 74), {                                         // 5.24
    objective: 'Cut through the scrapyard', opens: [messIn],
    radio: [
      ['Dot', 'That lane\'s too narrow for my bus. I\'ll go round the back road. Meet you at the Guard.'],
      ['Okafor', 'Railway runs straight under our roadblock. Quickest way in on foot.'],
      ['Nori', 'No batteries in any of these cars. So no alarms. Small mercies.'],
      ['Taro', 'Every car in here was somebody\'s pride and joy once.'],
    ],
  });
  b.gather(R(38, 82, 46, 89), {                                        // 5.25
    objective: 'Get inside the Guard roadblock', checkpoint: true, closes: [messIn],
    radio: [
      ['Okafor', 'There they are. Hold your fire, section. Those four are ours.'],
      ['Tuttle', 'Sixty-one, all present. Sixty-five, counting you four. Welcome aboard.'],
      ['Mochi', 'Hi, everybody! We\'ve been one stop behind you all night!'],
      ['Pip', 'We found your clipboard at the mall! You\'re basically famous.'],
    ],
  });
  b.use(gateSwitch, {                                                  // 5.25b
    objective: 'Open the roadblock gate', opens: [messOut, roadGate],
    radio: [
      ['Okafor', 'Weigh station, then the toll plaza at the county line. Your bus leads. We follow.'],
      ['Dot', 'Me at the front? Sweet pea, I\'ve been at the front of a bus queue since 1979.'],
      ['Taro', 'Rest a minute first. A long road is shorter on a full stomach.'],
    ],
  });
  // The convoy: the No. 9 leads, two Guard trucks follow. Parked at the roadblock from the start, facing north.
  // Every corner is a quarter arc of gentle vertices (22.5 degrees each), so the convoy eases round instead of swinging.
  const convoy = b.vehicle(['bus', 'truck', 'truck'], [
    [30.5, 80.5],
    ...arc(34.5, 38.5, 4, Math.PI, Math.PI * 1.5),                    // up the slip road, turning east onto Route 9
    ...arc(91.5, 38.5, 4, -Math.PI / 2, 0),                            // east along Route 9, turning south into the weigh lane
    ...arc(98.5, 43.5, 3, Math.PI, Math.PI / 2),                       // south, turning east along the weigh lane
    [120.5, 46.5],                                                     // the bus on the scale (the escort's end)
    // On to the toll plaza: never driven, only parked (5.28), so this part of the track needs no clear lane. Its last
    // run is straight and longer than the convoy, so all three cars stand in a line along the fuel island.
    [150.5, 46.5], [180.5, 29.5], [199.5, 29.5],
  ]);
  b.escort(convoy, 16, {                                                // 5.26: to the last track point
    objective: 'Walk the convoy to the weigh station',
    radio: [
      ['Okafor', 'Convoy, move out. Follow the bus. If the bus stops, you stop.'],
      ['Tuttle', 'And nobody naps. Headcount every five minutes.'],
      ['Dot', 'Three vehicles, four sweet peas. Stay close and clear the road.'],
      ['Mochi', 'Biggest delivery of my life. Two trucks, one bus, sixty-one passengers!'],
    ],
  });
  b.holdout(90, {                                                      // 5.27
    objective: 'Hold on while the convoy weighs in', horde: true, at: [111.5, 48.5], opens: [weighExit, officeDoor],
    radio: [
      ['Nori', '\'Exit gate opens when the scale reads zero.\' The bell rings until it does.'],
      ['Okafor', 'One vehicle at a time over the scale. Three weigh-ins. Hold them off.'],
      ['Pip', 'Why is EVERYTHING on this road loud?'],
      ['Dot', 'And nobody look at the number when it\'s my turn, sweet peas.'],
    ],
  });
  b.gather(R(192, 13, 200, 20), {                                      // 5.28
    objective: 'Get into the toll office', checkpoint: true, closes: [officeDoor], park: [convoy, 19],   // the convoy pulls up at the pumps
    radio: [
      ['Okafor', 'Trucks are thirsty after that haul road. We fill up, then we go. Your bus too.'],
      ['Dot', 'Last fuel before Pillow Point. I\'m not running dry in a fog, sweet peas.'],
      ['Tuttle', 'Booth 4\'s log. A man in one silk slipper walked through the barrier at 10:40.'],
    ],
  });
  b.use(plazaSwitch, {                                                 // 5.28b
    objective: 'Open the plaza door', opens: [plazaDoor, turnGate],
    radio: [
      ['Mochi', 'Ready check! Medkits, ammo, espresso. Anyone need the bathroom?'],
      ['Nori', 'That switch opens the emergency turnaround too. Behind the pumps. Someone watch it.'],
      ['Taro', 'Take your time. The road will wait. The sleepers won\'t.'],
    ],
  });
  b.use(pump, {                                                        // 5.29
    objective: 'Fill up the convoy', horde: true, hold: 150, big: true, group: 'tollfuel', at: [186.5, 36.5],
    // A: the Route 9 jam west of the booths (north half). B: the weigh station's exit road and the south approach.
    // C (the flank, Brute and special pushes): the far carriageway behind the toll office, through the turnaround.
    lanes: {
      A: [R(112, 13, 150, 38)],
      B: [R(143, 43, 157, 52), R(159, 46, 165, 52)],
      C: [R(166, 2, 222, 7)],
    },
    // The pump's day tank runs dry twice; the timer waits for a drum each time, at the start of wave 2 and the final.
    gates: [
      { at: 45, carry: 1, area: fuelBay, msg: 'The pump\'s run dry! Fetch a drum!', hud: 'PUMP DRY! GET A DRUM!' },
      { at: 115, carry: 2, area: fuelBay, msg: 'Dry again! One more drum!', hud: 'DRY AGAIN! ONE MORE!' },
    ],
    holdScript: [
      { kind: 'wave', secs: 35, lanes: ['A'], msg: 'Here they come! North booths!' },
      { kind: 'breather', secs: 10, msg: 'Breather! Reload and patch up!' },
      { kind: 'wave', secs: 35, lanes: ['A', 'B'], specials: 2, msg: 'Both booth rows! Watch the turnaround!' },
      { kind: 'brute', secs: 25, push: ['C'], msg: 'A Brute at the turnaround!' },
      { kind: 'breather', secs: 10, msg: 'Breather! One more push!' },
      { kind: 'final', secs: 35, lanes: ['A', 'B'], msg: 'Last push! Fill her up!' },
    ],
    radio: [
      ['Dot', 'This pump is older than me and twice as loud. Every sleeper on Route 9 will hear it.'],
      ['Nori', '\'Day tank: 40 litres.\' It\'ll run dry. Drums in the cage between the booths.'],
      ['Okafor', 'There\'s a Gatling in the checkpoint nest. It sees both booth rows. Not the turnaround.'],
      ['Pip', 'Popcorn Gatling. My old friend. We meet again.'],
      ['Mochi', 'Drum runners, stay where the gun can see you! Somebody watch the turnaround!'],
      ['Tuttle', 'Sixty-one, all present. Let\'s make it sixty-five at the county line.'],
    ],
  });
  b.gather(R(197, 31, 201, 32), {                                      // 5.30: at the No. 9's door
    objective: 'Everybody on the bus!',
    radio: [
      ['Dot', 'Tank\'s full! Everybody aboard! Hold onto something. I\'m not stopping for that boom!'],
      ['Okafor', 'Convoy turns north at the county line for the camp. You go find your tanker.'],
      ['Okafor', 'Bring it back and I\'ll owe you a helicopter.'],
      ['Pip', 'You can\'t just promise people helicopters!'],
      ['Tuttle', 'Sixty-one awake, all present. Thank you, Dot. Thank you, all four of you.'],
      ['Wren', 'Pillow Point. Please be there, tanker.'],
    ],
  });

  // ------------------------------------------------------------------
  // 9. Burst rooms (docs/burst-rooms.html): closed side rooms, a few live per run, picked by the server, each among
  //    look-alike doors (fakeDoor) so none stands out. Authored last so every earlier door and pickup keeps its id.
  // ------------------------------------------------------------------
  // The coast road: a store room in the hillside, its door on the north verge; it empties onto the road behind the team.
  b.burstRoom(R(104, 123, 108, 127), R(105, 128, 106, 128), '+z', { trigger: 'behind', size: 16 });
  b.fakeDoor(64, 128, 65, 128, '+z'); b.fakeDoor(112, 128, 113, 128, '+z'); b.fakeDoor(128, 128, 129, 128, '+z');
  // The motel: a ground-floor room of the north wing, its door on the walkway under the gallery; a Leaper inside.
  b.burstRoom(R(140, 97, 144, 100), R(141, 101, 142, 101), '+z', { trigger: 'fuse', size: 12, special: 'leaper' });
  b.fakeDoor(130, 101, 131, 101, '+z'); b.fakeDoor(150, 101, 151, 101, '+z');
  // The scrapyard: a parts shed in the south stacks off the south lane.
  b.burstRoom(R(120, 87, 124, 91), R(121, 86, 122, 86), '-z', { trigger: 'either', size: 16, special: 'charger' });
  b.fakeDoor(125, 82, 126, 82, '+z'); b.fakeDoor(86, 86, 87, 86, '-z');

  return b.done({ id: META.id, title: META.title, subtitle: META.subtitle, intro: INTRO, theme: THEME });
}
