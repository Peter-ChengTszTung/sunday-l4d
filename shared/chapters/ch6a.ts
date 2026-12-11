// Chapter 6, part 1: "Daydream" — The Boardwalk. 1:30 p.m., hard coastal sun turning toward offshore sea fog.
// Brief: docs/campaign2.md, "Part 1: The Boardwalk" (steps 6.1 to 6.15).
// Look: docs/ch6-look-spec.md. Contract: docs/ch6-contract.md. Floorplan: docs/ch6a-floorplan.html.
//
// Three storeys (W = 504, H = 184, levels = 3; 1 tile = 2 m, STOREY = 4.2 m):
//   Storey 0 (y = 0):   Open coastal bay & N-S Boat Channel (F.WATER), Pillow Point Beach & East Cove (F.DIRT),
//                       concrete groynes, Fisherman's Catwalk under the pier, Chiller Basement (F.INTERIOR),
//                       and the L-shaped Drained Coastal Highway Underpass (F.TILES under solid lv1 highway berm).
//   Storey 1 (y = 4.2): Seawall Road (Dot's No. 9), Lifeguard Station (start), Pillow Point Boardwalk & 3 alarmed
//                       pastel shops, Pier Square & 4 kiosks + Overlook Pier, Penny Arcade & Back Service Alley,
//                       wedged Snoozle Parade Float & East Terrace, Pierhead Bathhouse (CP1), Drawbridge & Long
//                       Seafront Pier, Aquarium Gift Shop (CP2), Blue Glass Shark Tunnel & Deep-Tank Gallery
//                       (recessed F.WATER tanks capped on lv2), Plant Wing & F.CONCRETE open well + Touch-Pool
//                       Store + Pump Control Room (CP3), Snoozeland Entrance Pavilion & 10x10 Ticket Hall (end)
//                       facing east onto foggy Main Street preview (matching ch6b).
//   Storey 2 (y = 8.4): Photobooth Awning Perch, Awning Catwalk overlooking the Parade Float, Main Lifeguard
//                       Tower Cab Deck, Drawbridge Winch Cabin, and Aquarium Filter Gantry + Locker ringing
//                       the open Plant Wing well.
//
// Tile coordinates: x grows east, z grows south. Yaw 0 = +z (S), PI/2 = +x (E), -PI/2 = -x (WEST), PI = -z (N).
import { LevelBuilder, F, WALL, hash2, type Rect, type Theme } from '../level';
import { MapLayout } from '../layout';
import { STOREY } from '../constants';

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
  CYAN = '#4fd4f0',
  SLATE = '#cfd8e6';
const CARS = [0xffd6e3, 0xfff3b0, 0x2bb3c2, 0xf08fb2, 0xc7e8e4, 0xf7caa8, 0xe8e3f0, 0x9cd8e4];
const SAND_ROCK = 0xe8d098;
const STOREY_H = STOREY;

/** 1:30 p.m. hard coastal sun: butter-cream horizon, turquoise sky, clear air, lavender fog bank offshore. */
const THEME: Theme = {
  time: 'day',
  sky: [0xfff3b0, 0x8ad6eb, 0x2b8ac4],
  fog: 0xcfe8f2,
  fogNear: 75,
  fogFar: 220,
  buildings: [0xfff3b0, 0xffd6e3, 0x2bb3c2, 0xf7caa8, 0xc7e8e4, 0xf08fb2, 0xe8e3f0],
  floors: {
    [F.ASPHALT]: 0x626576,
    [F.CONCRETE]: 0xaeb7c6,
    [F.SIDEWALK]: 0xc89d6c, // Sun-bleached outdoor boardwalk, pier & catwalk timber planks
    [F.SAFE]: 0xf4dfb4,
    [F.DIRT]: 0xf2dfaa, // Bright white-cream beach sand
    [F.GRASS]: 0x9cc476,
    [F.WATER]: 0x2e9ab8, // Sunlit coastal surf & deep bay
    [F.INTERIOR]: 0xf3e2da,
    [F.WOOD]: 0x9b7454, // Indoor shop & kiosk timber
    [F.TILES]: 0xcfe6ee, // Aquarium & underpass tiles
  },
};

const INTRO =
  '1:30 p.m. At the county line the convoy turned north for the reception camp, and Dot turned the No. 9 south into the edge of the fog. Sand and sleepwalkers choke the sea wall road at Pillow Point, so she parks outside the boardwalk lifeguard station and the team goes on foot. The afternoon sun is fierce, the sea fog sits waiting just off the pier, and Snoozeland lies beyond the aquarium.';

export function build() {
  const W = 504,
    H = 184;
  const b = new LevelBuilder(W, H, 3);
  const lay = new MapLayout(b);

  const R = (x0: number, z0: number, x1: number, z1: number, lv?: number): Rect =>
    lv !== undefined ? { x0, z0, x1, z1, lv } : { x0, z0, x1, z1 };
  const bldg = (x0: number, z0: number, x1: number, z1: number, h = STOREY_H) => {
    b.fill(x0, z0, x1, z1);
    b.walls(x0, z0, x1, z1, WALL.BUILDING, h);
  };
  const rock = (x0: number, z0: number, x1: number, z1: number, h = STOREY_H) => {
    b.fill(x0, z0, x1, z1);
    b.walls(x0, z0, x1, z1, WALL.ROCK, h);
  };
  /** Hollow 1-tile perimeter wall ring around interior (x0..x1, z0..z1) on current storey. */
  const wallBox = (x0: number, z0: number, x1: number, z1: number, h = STOREY_H) => {
    bldg(x0, z0, x1, z0, h);
    bldg(x0, z1, x1, z1, h);
    bldg(x0, z0, x0, z1, h);
    bldg(x1, z0, x1, z1, h);
  };
  let ci = 0;
  const car = (x: number, z: number, w = 2, d = 1, color?: number) => {
    const col = color ?? CARS[ci++ % CARS.length];
    b.prop('car', x, z, w, d, {
      color: col,
      look: 'car_kit',
      skin: { body: col },
      rot: (w > d ? Math.PI / 2 : 0) + (hash2(x, z) - 0.5) * 0.12,
    });
  };
  const lightbox = (
    x: number,
    z: number,
    rot: number,
    text: string,
    o: { w: number; h: number; y: number; color: number; color2: number },
  ) => b.deco('lightbox', x, z, { rot, text, ...o });
  const clue = (x: number, z: number, rot: number, text: string, y?: number) =>
    b.deco('trail', x, z, { rot, text, y });

  // =========================================================================
  // 0. STOREY 0 — FULL COASTAL BASELINE, BAY, BEACH, COVE, CHANNEL, CATWALK,
  //    CHILLER BASEMENT & DRAINED HIGHWAY UNDERPASS
  // =========================================================================
  b.level(0);
  // Global 4.2 m coastal rock plinth so untouched cells NEVER default to 7-13.6 m buildings.
  b.walls(0, 0, W - 1, H - 1, WALL.ROCK, STOREY_H);

  // Open coastal bay (west of Pillow Point Beach), south ocean, and real N-S Boat Channel + East Sea.
  b.carve(0, 32, 235, H - 1, F.WATER);
  b.carve(236, 179, W - 1, H - 1, F.WATER);
  b.carve(348, 70, W - 1, H - 1, F.WATER);

  // Re-fill solid landward east headland & Snoozeland park headland bedrock.
  rock(358, 0, 450, 61, STOREY_H);
  rock(451, 0, W - 1, 100, STOREY_H);
  // Flat 4.2 m dark slate asphalt sub-base under Main Street preview (arch.ts roofTops).
  bldg(488, 80, 501, 93, STOREY_H);

  // Elevated coastal headland cliffs framing the north harbour cove and beach east flank.
  b.walls(277, 0, 317, 69, WALL.ROCK, 10.0);
  b.walls(277, 70, 320, 149, WALL.ROCK, 8.4);
  // Continuous stone seawall supporting the z = 31 boardwalk edge.
  b.walls(0, 31, 276, 31, WALL.ROCK, STOREY_H);
  // Solid seawall pier plinth under the Parade Float's 6-tile south landing pad (199..200, 32..37).
  rock(199, 32, 200, 37, STOREY_H);

  // --- Pillow Point Beach (6.7, lv 0) ---
  b.carve(236, 32, 276, 152, F.DIRT);
  // Scalloped shallow surf inlets along west beach edge so Floaties wade out of water.
  for (const [z0, z1] of [
    [46, 55],
    [78, 89],
    [114, 124],
  ])
    b.carve(236, z0, 238, z1, F.WATER);
  // Concrete Groynes #1 & #2 attached to east cliff (x = 277), 24 m open surfside pass at x = 236..247.
  rock(248, 64, 276, 65, 2.0);
  rock(248, 104, 276, 105, 2.0);

  // Bathhouse Beach Stairs (4-wide, rises -z onto lv 1 Seaside Terrace z = 28).
  b.stairs(271, 29, 274, 31, '-z', F.SIDEWALK);

  // Main Lifeguard Tower base on sand (4 corner timber stilts + stair + ladder up to lv 1).
  for (const [sx, sz] of [
    [242, 132],
    [247, 132],
    [242, 137],
    [247, 137],
  ])
    b.prop('pillar', sx, sz, 1, 1, { look: 'stilt', color: 0x6b4f35 });
  b.stairs(243, 129, 244, 131, '+z', F.SIDEWALK);
  b.ladder(246, 138, '-z', F.SIDEWALK);
  // Timber X-bracing trusses beneath the lifeguard tower deck.
  b.deco('truss', 242.5, 132.5, { x1: 247.5, z1: 132.5, y: 2.4, color: 0x6b4f35 });
  b.deco('truss', 242.5, 137.5, { x1: 247.5, z1: 137.5, y: 2.4, color: 0x6b4f35 });

  // Beach storytelling props: pastel huts along cliff, cabanas, overturned kayaks, driftwood, rocks.
  for (const [hx, hz, col] of [
    [270, 42, 0xffd6e3],
    [270, 76, 0xfff3b0],
    [270, 114, 0x2bb3c2],
  ])
    b.prop('cabin', hx, hz, 3, 2, { look: 'beachhut', color: col, rot: WEST });
  for (const [tx, tz, col] of [
    [258, 40, 0xf08fb2],
    [262, 54, 0x2bb3c2],
    [254, 72, 0xfff3b0],
    [262, 86, 0xffd6e3],
    [256, 114, 0x2bb3c2],
    [264, 126, 0xf08fb2],
  ])
    b.prop('tent', tx, tz, 2, 2, { color: col });
  // Overturned kayaks & driftwood logs + beach boulders + beach loungers & cabanas
  for (const [bx, bz, col] of [
    [242, 42, 0xff5a5a],
    [241, 72, 0x2bb3c2],
    [243, 98, 0xffd43b],
    [241, 126, 0xf08fb2],
    [256, 36, 0xfff3b0],
    [264, 60, 0xffd6e3],
    [250, 76, 0x2bb3c2],
    [260, 96, 0xfff3b0],
    [252, 118, 0xffd6e3],
    [264, 134, 0x2bb3c2],
  ])
    b.prop('bench', bx, bz, 2, 1, { color: col });
  for (const [lx, lz] of [
    [252, 48],
    [254, 82],
    [258, 120],
    [244, 58],
    [244, 92],
  ])
    b.prop('tank', lx, lz, 3, 1, { look: 'logs', color: 0x9b7b56 });
  for (const [rx, rz] of [
    [246, 62],
    [246, 66],
    [246, 102],
    [246, 106],
    [266, 36],
    [268, 92],
    [268, 138],
    [274, 54],
    [274, 86],
    [274, 128],
    [240, 38],
    [240, 110],
  ])
    b.prop('rock', rx, rz, 1, 1, { color: 0x8d8694 });
  for (const [cx, cz] of [
    [264, 48],
    [250, 96],
    [266, 120],
    [258, 50],
  ])
    b.prop('barrel', cx, cz, 1, 1, { color: 0x2bb3c2 });
  for (const [cx, cz] of [
    [262, 70],
    [256, 108],
    [266, 144],
  ])
    b.prop('rock', cx, cz, 1, 1, { color: SAND_ROCK });
  for (const [tx, tz, col] of [
    [252, 60, 0xffd6e3],
    [252, 100, 0xfff3b0],
    [258, 140, 0x2bb3c2],
  ])
    b.prop('tent', tx, tz, 2, 2, { color: col });
  b.pick('ammo', 268, 45);
  b.pick('medkit', 268, 79);
  b.pick('duck', 268, 117);
  b.pick('vitamins', 252, 74);
  b.pick('ammo', 258, 124);
  b.label('PILLOW POINT BEACH', 256, 84, 24, CREAM, S);
  b.label('LIFEGUARD TOWER', 245, 141, 14, TEAL, S);
  b.waysign('post', 270, 35, S, { text: 'PIER', color: 0x2bb3c2 });
  // Beach lighting + Pell Beats 2 & 3 + Sleeper trail #5
  for (const [lx, lz] of [
    [272, 34],
    [248, 64],
    [248, 104],
  ])
    b.lamp(lx, lz);
  b.trail(240, 70, E);
  clue(248, 126, S, 'prints');
  clue(243, 128, S, 'slipper');

  // --- East Cove — Lifeguard Brute Arena (6.8, lv 0) ---
  b.carve(238, 152, 336, 178, F.DIRT);
  // Shallow surf edges along south rim of East Cove.
  for (const [x0, x1] of [
    [268, 282],
    [298, 314],
  ])
    b.carve(x0, 176, x1, 178, F.WATER);
  // Concrete Groyne #3 attached to north cliff (z = 150), boxing west edge of East Cove.
  rock(254, 151, 255, 165, 2.0);
  // 4-tile-wide Timber Jetty Ramp rising +x from East Cove onto lv 1 Drawbridge Apron (x = 337).
  b.stairs(333, 164, 336, 167, '+x', F.SIDEWALK);

  // Brute-safe cover islands (wide 6+ tile lanes around every obstacle).
  for (const [tx, tz, col] of [
    [268, 158, 0xfff3b0],
    [288, 169, 0x2bb3c2],
    [308, 157, 0xf08fb2],
  ])
    b.prop('tent', tx, tz, 2, 2, { color: col });
  for (const [bx, bz, col] of [
    [264, 168, 0xffd6e3],
    [280, 156, 0xfff3b0],
    [300, 168, 0x2bb3c2],
    [322, 169, 0xf08fb2],
    [260, 156, 0x2bb3c2],
    [316, 156, 0xfff3b0],
  ])
    b.prop('bench', bx, bz, 2, 1, { color: col });
  b.prop('tank', 294, 163, 3, 1, { look: 'logs', color: 0x9b7b56 });
  b.prop('tank', 274, 164, 3, 1, { look: 'logs', color: 0x9b7b56 });
  for (const [rx, rz] of [
    [274, 172],
    [292, 154],
    [314, 172],
    [326, 156],
    [250, 172],
    [284, 174],
    [324, 174],
  ])
    b.prop('rock', rx, rz, 2, 1, { color: 0x8d8694 });
  for (const [cx, cz] of [
    [266, 161],
    [286, 168],
  ])
    b.prop('barrel', cx, cz, 1, 1, { color: 0xf08fb2 });
  for (const [cx, cz] of [
    [306, 160],
    [320, 161],
  ])
    b.prop('bush', cx, cz, 1, 1);
  b.prop('barrel', 332, 163, 1, 1, { color: 0x2bb3c2 });
  b.prop('barrel', 332, 168, 1, 1, { color: 0x2bb3c2 });
  b.pick('ammo', 272, 160);
  b.pick('firebomb', 291, 168);
  b.pick('medkit', 310, 160);
  b.pick('ammo', 328, 162);
  b.pick('rattle', 328, 170);
  b.label('EAST COVE', 292, 165, 24, CREAM, E);
  for (const [lx, lz] of [
    [320, 162],
    [320, 170],
    [332, 162],
    [332, 170],
  ])
    b.lamp(lx, lz);

  // --- Fisherman's Catwalk under the Pier Pilings (lv 0) ---
  b.carve(376, 164, 412, 170, F.SIDEWALK);
  b.ladder(378, 169, '-z', F.SIDEWALK);
  b.ladder(410, 169, '-z', F.SIDEWALK);
  b.prop('pallet', 394, 166, 2, 1);
  b.prop('barrel', 397, 166, 1, 1, { color: 0x2bb3c2 });
  b.prop('crate', 385, 165, 1, 1, { color: 0x9b7454 });
  b.prop('crate', 403, 165, 1, 1, { color: 0x9b7454 });
  b.pick('autoshotgun', 394, 168);
  b.pick('ammo', 395, 168);
  b.pick('duck', 396, 168);
  b.pick('espresso', 393, 168);
  b.label("FISHERMAN'S CATWALK", 394, 169.5, 12, CREAM, E);
  b.lamp(384, 167);
  b.lamp(404, 167);

  // --- Chiller Basement (6.12, lv 0, F.INTERIOR -> 'plant' style) ---
  lay.zone('chiller_basement', {
    x: 318,
    z: 16,
    w: 37,
    d: 27,
    lv: 0,
    floor: F.INTERIOR,
    area: 'plant',
    dressing: 'industrial',
  });
  // Shallow runoff trench inside basement where Floaties wade.
  b.carve(330, 26, 342, 28, F.WATER);
  // 4-tile-wide concrete stairs rising +z to lv 1 Plant Wing Concourse (z = 44).
  b.stairs(346, 41, 349, 43, '+z', F.CONCRETE);
  // Machinery cover & dry concrete plinth for Fuse #3.
  for (const [gx, gz] of [
    [324, 21],
    [324, 24],
    [324, 33],
    [324, 36],
  ])
    b.prop('gen', gx, gz, 1, 1, { color: 0x4b6370 });
  b.prop('tank', 344, 33, 2, 2, { color: 0x5f7b8a });
  b.prop('tank', 348, 22, 2, 2, { color: 0x5f7b8a });
  for (const [bx, bz] of [
    [328, 23],
    [336, 23],
    [334, 31],
    [340, 31],
    [330, 38],
  ])
    b.prop('barrel', bx, bz, 1, 1, { color: 0x3b6e7c });
  for (const [cx, cz] of [
    [322, 29],
    [338, 37],
    [352, 29],
  ])
    b.prop('crate', cx, cz, 1, 1, { color: 0x7d8a96 });
  b.prop('pallet', 319, 17, 1, 1); // dry plinth beside Fuse #3
  b.item('fuse', 'fuses', 320, 18, 'Chiller Basement pump fuse');
  b.pick('ammo', 321, 38);
  b.pick('medkit', 321, 39);
  b.pick('firebomb', 352, 18);
  b.label('CHILLER BASEMENT', 336, 32, 18, CYAN, E);
  for (const [lx, lz] of [
    [322, 20],
    [322, 37],
    [338, 21],
    [348, 37],
  ])
    b.lamp(lx, lz);
  // Burst Room B4 & look-alike Fake Door F5 flush in z = 15 north wall.
  b.burstRoom(R(342, 11, 345, 14), R(343, 15, 344, 15), '+z', { trigger: 'fuse' });
  b.fakeDoor(330, 15, 331, 15, '+z');

  // --- Flooded Underpass Stairs & Drained Coastal Highway Underpass (6.13–6.14, lv 0) ---
  // 4-tile-wide stairs descending east from lv 1 Bilge Pump deck (x = 357) down to lv 0 gate (x = 362).
  b.stairs(358, 20, 361, 23, '-x', F.CONCRETE);
  // Carve F.TILES BEFORE b.door for #10 underpassGate (Fix 9).
  b.carve(362, 20, 362, 23, F.TILES);
  const underpassGate = b.door(362, 20, 362, 23, 'shutter', 'UNDERPASS DRAIN GATE');
  // L-shaped underground tube (F.TILES -> AREA_STYLES['underpass'], capped by solid lv 1 highway berm!).
  lay.zone('underpass_ew', {
    x: 363,
    z: 18,
    w: 102,
    d: 8,
    lv: 0,
    floor: F.TILES,
    area: 'underpass',
    dressing: 'alley',
  });
  lay.zone('underpass_ns', {
    x: 457,
    z: 26,
    w: 8,
    d: 65,
    lv: 0,
    floor: F.TILES,
    area: 'underpass',
    dressing: 'alley',
  });
  b.roadMarking({ kind: 'median', lv: 0, x0: 366, z0: 21, x1: 461, z1: 21, axis: 'x' });
  b.roadMarking({ kind: 'median', lv: 0, x0: 460, z0: 27, x1: 460, z1: 83, axis: 'z' });
  // Midpoint Alarmed Maintenance Kiosk (F.INTERIOR, doorway 456, 58..59).
  b.carve(451, 56, 455, 62, F.INTERIOR);
  b.carve(456, 58, 456, 59, F.INTERIOR);
  b.securityAlarm(456, 58, '+z');
  b.prop('counter', 452, 57, 2, 1, { color: 0x7d8a96 });
  b.prop('shelf', 451, 61, 3, 1, { color: 0x5d6878 });
  b.pick('armor', 452, 59);
  b.pick('espresso', 453, 59);
  b.pick('ammo', 454, 60);
  b.note(
    453,
    58,
    'Wet postcard',
    'WISH YOU WERE HERE — Pillow Point! "Come for the boardwalk, stay for Snoozeland\'s brand-new Nap Pavilion!"',
    'flyer',
  );
  // Underpass cover, stranded driftwood/kelp, puddles, Burst B5 & Fake F6.
  for (const [bx, bz] of [
    [378, 20],
    [396, 23],
    [416, 20],
    [436, 23],
    [450, 20],
  ])
    b.prop('barrier', bx, bz, 2, 1, { color: 0xffd43b });
  b.prop('tank', 388, 24, 3, 1, { look: 'logs', color: 0x6f5a42 });
  b.prop('tank', 458, 48, 1, 3, { look: 'logs', color: 0x6f5a42 });
  for (const [bx, bz] of [
    [459, 34],
    [462, 52],
    [459, 68],
    [462, 78],
  ])
    b.prop('barrier', bx, bz, 2, 1, { color: 0x2bb3c2 });
  for (const [cx, cz] of [
    [370, 24],
    [426, 24],
    [458, 38],
    [458, 76],
  ])
    b.prop('crate', cx, cz, 1, 1, { color: 0x7d8a96 });
  for (const [cx, cz] of [
    [406, 19],
    [442, 19],
    [463, 62],
  ])
    b.prop('barrel', cx, cz, 1, 1, { color: 0x5d6e7e });
  for (const [rx, rz] of [
    [382, 18],
    [420, 25],
    [457, 44],
    [464, 58],
  ])
    b.prop('barrel', rx, rz, 1, 1, { color: 0x4b6370 });
  b.pick('ammo', 410, 22);
  b.pick('duck', 442, 22);
  b.pick('medkit', 460, 74);
  b.pick('ammo', 461, 74);
  b.burstRoom(R(466, 70, 469, 73), R(465, 71, 465, 72), '-x', {
    trigger: 'behind',
    special: 'piggyback',
  });
  b.fakeDoor(465, 42, 465, 43, '-x');
  // 4-tile-wide Pastel Snoozeland Entrance Stairs climbing +x onto lv 1 Entrance Pavilion (x = 469).
  b.stairs(465, 85, 468, 88, '+x', F.CONCRETE);
  b.label('HIGHWAY UNDERPASS', 410, 21.5, 20, SLATE, E);
  b.label('HIGHWAY UNDERPASS', 460.5, 55, 18, SLATE, S);
  b.waysign('hang', 462, 86, E, { text: 'SNOOZELAND', color: 0xf08fb2 });
  b.trail(461, 64, S);
  for (const [lx, lz] of [
    [374, 21.5],
    [392, 21.5],
    [410, 21.5],
    [428, 21.5],
    [446, 21.5],
    [460.5, 32],
    [460.5, 48],
    [460.5, 66],
    [460.5, 82],
  ])
    b.lamp(lx, lz);

  // =========================================================================
  // 1. STOREY 1 — SEAWALL RD, LIFEGUARD STATION, BOARDWALK, 3 SHOPS, PIER SQ,
  //    PENNY ARCADE, BACK ALLEY, PARADE FLOAT, BATHHOUSE, PIER, AQUARIUM,
  //    SHARK TUNNEL, PLANT WING, PUMP CONTROL, SNOOZELAND TICKET HALL
  // =========================================================================
  b.level(1);

  // --- 1A. Seawall Road & Dot's No. 9 + Lifeguard Station (6.1 Start) ---
  lay.zone('seawall_apron', {
    x: 2,
    z: 4,
    w: 19,
    d: 17,
    lv: 1,
    floor: F.ASPHALT,
    dressing: 'boardwalk',
  });
  lay.road({
    id: 'seawall_road',
    axis: 'x',
    from: 2,
    to: 20,
    at: 10,
    lv: 1,
    preset: 'street',
    lanes: 2,
    sidewalk: [0, 0],
    median: 'double-yellow',
    lampsEvery: 0,
  });
  b.carve(17, 21, 20, 21, F.ASPHALT); // connects Seawall Rd onto boardwalk east of Station
  wallBox(1, 3, 21, 21, 7.4);
  b.carve(17, 21, 20, 21, F.ASPHALT); // re-open apron through south kerb
  // Dot's No. 9 bus block (areas.ts shell: 'bus', yellow/cream Mallow Bay Transit Route 9) + sand drifts.
  bldg(6, 13, 10, 14, 3.2);
  b.label('No. 9', 8.5, 16.5, 12, GOLD, E);
  b.prop('rock', 11, 13, 1, 2, { color: SAND_ROCK }); // sand drifted against front bumper
  b.prop('rock', 2, 12, 2, 3, { color: SAND_ROCK }); // county road choked west
  car(3, 6, 2, 1, 0xffd6e3);
  car(13, 5, 2, 1, 0x2bb3c2);
  car(15, 16, 1, 2, 0xfff3b0);
  b.alarmCar(18, 7, 1, 2, { color: 0xf08fb2 });
  b.prop('barrel', 16, 4, 1, 1, { color: 0x2bb3c2 });
  b.pick('armor', 17, 4);
  b.pick('espresso', 18, 4);
  b.label('SEAWALL ROAD', 11, 9, 14, CREAM, E);
  for (const [lx, lz] of [
    [4, 10],
    [11, 8],
    [18, 12],
    [14, 19],
  ])
    b.lamp(lx, lz);

  // Lifeguard Station (6.1 Start Safe Room, 10x8 F.SAFE, explicit perimeter walls + N glass window).
  wallBox(5, 21, 16, 30, STOREY_H);
  lay.zone('lifeguard_station', {
    x: 6,
    z: 22,
    w: 10,
    d: 8,
    lv: 1,
    floor: F.SAFE,
    dressing: 'boardwalk',
  });
  // North observation window in perimeter wall z = 21 overlooking Dot's No. 9!
  b.carve(7, 21, 10, 21, F.SAFE);
  b.prop('barrier', 7, 21, 4, 1, { look: 'glass' });
  b.carve(16, 24, 16, 27, F.SAFE);
  const startDoor = b.door(16, 24, 16, 27, 'shutter', 'LIFEGUARD STATION');
  const stationRadio = b.obj('radio', 14, 24, 'Radio Dot at the lifeguard station');
  b.start([
    [9.5, 25.5],
    [10.5, 25.5],
    [9.5, 27.5],
    [10.5, 27.5],
  ]);
  b.prop('counter', 7, 28, 3, 1, { color: 0x2bb3c2 });
  b.prop('bench', 12, 28, 3, 1, { color: 0xfff3b0 });
  b.note(
    8,
    24,
    'Tide board',
    'PILLOW POINT PATROL. 1:00 p.m. Tide coming in. Strange lavender bank 400 yds offshore—NOT normal sea fog. Radio dead from town. Bus No. 9 parked on sea wall. Keep watch.',
    'whiteboard',
  );
  for (const [k, x, z] of [
    ['smg', 6, 22],
    ['shotgun', 7, 22],
    ['rifle', 8, 22],
    ['bubble', 9, 22],
    ['bat', 11, 22],
    ['machete', 12, 22],
    ['duck', 13, 22],
    ['duck', 14, 22],
    ['ammo', 6, 25],
    ['ammo', 6, 26],
    ['medkit', 13, 27],
    ['medkit', 14, 27],
    ['medkit', 15, 27],
    ['medkit', 15, 28],
    ['espresso', 7, 27],
  ] as const)
    b.pick(k, x, z);
  b.label('LIFEGUARD STATION', 10.5, 26, 13, TEAL, E);
  lightbox(16.1, 25.5, E, 'LIFEGUARD STATION', {
    w: 3.6,
    h: 0.7,
    y: 3.2,
    color: 0x2bb3c2,
    color2: 0xfff3b0,
  });
  b.lamp(8, 25);
  b.lamp(13, 27);

  // --- 1B. Boardwalk West & 3 Pastel Tourist Shops (6.2) ---
  lay.zone('boardwalk_west', {
    x: 17,
    z: 22,
    w: 108,
    d: 10,
    lv: 1,
    floor: F.SIDEWALK,
    dressing: 'boardwalk',
  });
  // Solid 2-storey coastal shopfronts (h = 7.4 m above lv 1 so arch.ts auto-draws upper windows/awnings).
  bldg(21, 8, 124, 21, 7.4);

  // Shop 1: Surf Shop (24..36, 10..20, doorway 30..31, 21, Alarm A1)
  const surfShop = lay.zone('surf_shop', {
    x: 24,
    z: 10,
    w: 13,
    d: 11,
    lv: 1,
    floor: F.WOOD,
    area: 'boardwalk_shop',
    dressing: 'boardwalk',
  });
  b.carve(30, 21, 31, 21, F.WOOD);
  b.securityAlarm(30, 21, '+x');
  b.prop('shelf', 25, 11, 4, 1, { look: 'shelf_kit', skin: { frame: 0x2bb3c2 } });
  b.prop('shelf', 32, 11, 4, 1, { look: 'shelf_kit', skin: { frame: 0xfff3b0 } });
  b.prop('counter', 25, 16, 3, 1, { look: 'counter_kit', skin: { body: 0xffd6e3 } });
  b.prop('shelf', 35, 17, 1, 2, { look: 'shelf_kit', skin: { frame: 0xc89d6c } });
  b.prop('bench', 33, 19, 2, 1, { color: 0x2bb3c2 });
  lay.furnish(surfShop, 'retail', { applyStyle: false, lamps: false, seed: 601 });
  b.pick('armor', 26, 12);
  b.pick('medkit', 34, 12);
  b.pick('ammo', 29, 14);
  b.pick('vitamins', 35, 15);
  b.label('SURF SHOP', 30, 15, 15, TEAL, E);
  lightbox(30.5, 22.05, S, 'SURF SHOP', {
    w: 4.0,
    h: 0.75,
    y: 3.2,
    color: 0x2bb3c2,
    color2: 0xfff3b0,
  });
  b.deco('awning', 30.5, 22.1, {
    w: 12,
    d: 1.4,
    y: 2.75,
    rot: S,
    color: 0x2bb3c2,
    color2: 0xfff3b0,
  });
  b.lamp(27, 14);
  b.lamp(34, 14);

  // Burst Room B1 + look-alike Fake Doors F1 & F2 flush in z = 21 north boardwalk wall.
  b.burstRoom(R(42, 17, 45, 20), R(43, 21, 44, 21), '+z', { trigger: 'fuse' });
  b.fakeDoor(50, 21, 51, 21, '+z');
  b.fakeDoor(78, 21, 79, 21, '+z');

  // Shop 2: Saltwater Taffy Shop (56..68, 10..20, doorway 62..63, 21, Alarm A2)
  const taffyShop = lay.zone('taffy_shop', {
    x: 56,
    z: 10,
    w: 13,
    d: 11,
    lv: 1,
    floor: F.WOOD,
    area: 'boardwalk_shop',
    dressing: 'boardwalk',
  });
  b.carve(62, 21, 63, 21, F.WOOD);
  b.securityAlarm(62, 21, '+x');
  b.prop('counter', 57, 11, 5, 1, { look: 'counter_kit', skin: { body: 0xffd6e3 } });
  b.prop('shelf', 64, 11, 4, 1, { look: 'shelf_kit', skin: { frame: 0xf08fb2 } });
  b.prop('desk', 58, 16, 2, 1, { look: 'table', color: 0xfff3b0 });
  b.prop('desk', 65, 16, 2, 1, { look: 'table', color: 0xfff3b0 });
  b.prop('bench', 57, 19, 2, 1, { color: 0xc89d6c });
  lay.furnish(taffyShop, 'retail', { applyStyle: false, lamps: false, seed: 602 });
  b.note(
    61,
    19,
    'Stocktake notice',
    'CLOSED FOR STOCKTAKE. Security alarm ARMED—red box over door. Yes, even for staff. Shoot the sensor? NO, DO NOT SHOOT THE SENSOR, GARY.',
    'flyer',
  );
  b.pick('firebomb', 58, 13);
  b.pick('vitamins', 66, 13);
  b.pick('ammo', 60, 14);
  b.pick('cocoa', 67, 19);
  b.label('TAFFY SHOP', 62, 15, 15, PINK, E);
  lightbox(62.5, 22.05, S, 'SALTWATER TAFFY', {
    w: 5.0,
    h: 0.75,
    y: 3.2,
    color: 0xffd6e3,
    color2: 0x2b2540,
  });
  b.deco('awning', 62.5, 22.1, {
    w: 12,
    d: 1.4,
    y: 2.75,
    rot: S,
    color: 0xf08fb2,
    color2: 0xfff3b0,
  });
  b.lamp(59, 14);
  b.lamp(66, 14);

  // Shop 3: Postcard Gallery (88..100, 10..20, doorway 94..95, 21, Alarm A3)
  const postcardShop = lay.zone('postcard_gallery', {
    x: 88,
    z: 10,
    w: 13,
    d: 11,
    lv: 1,
    floor: F.INTERIOR,
    area: 'boardwalk_shop',
    dressing: 'boardwalk',
  });
  b.carve(94, 21, 95, 21, F.INTERIOR);
  b.securityAlarm(94, 21, '+x');
  b.prop('shelf', 89, 11, 4, 1, { look: 'shelf_kit', skin: { frame: 0xfff3b0 } });
  b.prop('shelf', 96, 11, 4, 1, { look: 'shelf_kit', skin: { frame: 0x2bb3c2 } });
  b.prop('counter', 92, 15, 4, 1, { look: 'counter_kit', skin: { body: 0xffd6e3 } });
  b.prop('desk', 89, 18, 2, 1, { look: 'table', color: 0xfff3b0 });
  b.prop('bench', 97, 18, 2, 1, { color: 0xf08fb2 });
  lay.furnish(postcardShop, 'retail', { applyStyle: false, lamps: false, seed: 603 });
  b.pick('rattle', 90, 13);
  b.pick('espresso', 98, 13);
  b.pick('shotgun', 92, 17);
  b.pick('ammo', 94, 17);
  b.label('POSTCARD GALLERY', 94, 15, 13, CREAM, E);
  lightbox(94.5, 22.05, S, 'POSTCARD GALLERY', {
    w: 5.2,
    h: 0.75,
    y: 3.2,
    color: 0xfff3b0,
    color2: 0x2b2540,
  });
  b.deco('awning', 94.5, 22.1, {
    w: 12,
    d: 1.4,
    y: 2.75,
    rot: S,
    color: 0xfff3b0,
    color2: 0x2bb3c2,
  });
  b.lamp(91, 14);
  b.lamp(98, 14);

  // Boardwalk West promenade furniture, beach carts, telescopes, cover, trails & Pell Beat 1.
  for (const [bx, col] of [
    [22, 0x2bb3c2],
    [42, 0xffd6e3],
    [54, 0xfff3b0],
    [72, 0xfff3b0],
    [88, 0xffd6e3],
    [102, 0x2bb3c2],
    [116, 0xf08fb2],
  ])
    b.prop('bench', bx, 30, 2, 1, { color: col });
  for (const tx of [36, 64, 82, 112]) b.prop('beacon', tx, 31, 1, 1, { look: 'telescope', rot: S });
  // Stalled ice-cream / souvenir carts & beach-gear cover down the boardwalk
  for (const [cx, col] of [
    [35, 0xffd6e3],
    [69, 0xfff3b0],
    [100, 0x2bb3c2],
  ]) {
    b.prop('counter', cx, 26, 2, 1, { color: col });
    b.deco('awning', cx + 1, 26.5, {
      w: 2.6,
      d: 1.4,
      y: 2.3,
      rot: S,
      color: col,
      color2: 0xffffff,
    });
  }
  // Boardwalk kerb planters, cafe tables & beach-gear crates
  for (const px of [24, 37, 56, 68, 88, 100, 118]) b.prop('bush', px, 22, 1, 1);
  for (const [dx, dz] of [
    [46, 23],
    [74, 23],
    [106, 23],
  ])
    b.prop('desk', dx, dz, 2, 1, { look: 'table', color: 0xfff3b0 });
  for (const [bx, bz] of [
    [27, 25],
    [56, 25],
    [94, 25],
    [108, 25],
  ])
    b.prop('barrel', bx, bz, 1, 1, { color: 0x2bb3c2 });
  for (const [bx, bz] of [
    [48, 28],
    [64, 28],
    [84, 28],
    [114, 28],
  ])
    b.prop('bush', bx, bz, 1, 1);
  for (const [bx, bz] of [
    [39, 25],
    [76, 25],
    [110, 29],
  ])
    b.prop('barrier', bx, bz, 2, 1, { color: 0x2bb3c2 });
  for (const [bx, bz] of [
    [21, 23],
    [52, 23],
    [82, 23],
    [120, 23],
  ])
    b.prop('barrel', bx, bz, 1, 1, { color: 0xf08fb2 });
  b.pick('ammo', 48, 27);
  b.pick('plaster', 84, 27);
  b.pick('ammo', 108, 26);
  b.label('PILLOW POINT BOARDWALK', 70, 27.5, 22, CREAM, E);
  b.trail(38, 26, E);
  b.trail(86, 27, E);
  clue(52, 29, E, 'token'); // Pell Beat 1
  for (let lx = 20; lx <= 120; lx += 10) b.lamp(lx, 30);

  // --- 1C. Pier Square, 4 Service Kiosks & Overlook Pier (6.3, Tooth Fairy intro) ---
  lay.zone('pier_square_bg', {
    x: 125,
    z: 8,
    w: 43,
    d: 24,
    lv: 1,
    floor: F.SIDEWALK,
    dressing: 'boardwalk',
  });
  lay.plaza({
    id: 'pier_square',
    x0: 135,
    z0: 8,
    x1: 157,
    z1: 31,
    lv: 1,
    floor: F.SIDEWALK,
    centerpiece: 'none',
    coverRing: false,
    perimeter: false,
    lamps: false,
  });
  b.paint(135, 8, 157, 31, F.SIDEWALK);
  lay.elevatedDeck({
    id: 'overlook_pier',
    x0: 139,
    z0: 32,
    x1: 155,
    z1: 76,
    lv: 1,
    floor: F.SIDEWALK,
    openSides: ['north', 'south', 'east', 'west'],
    pillars: false,
    cover: false,
    lamps: false,
  }); // Overlook Pier over F.WATER (auto pilings)
  // North boundary wall behind Pier Square
  bldg(125, 4, 167, 7, 7.4);

  // Kiosk 1: Taffy Shack (NW)
  wallBox(126, 8, 134, 15, STOREY_H);
  b.carve(127, 9, 133, 14, F.WOOD);
  b.carve(129, 15, 131, 15, F.WOOD);
  b.prop('counter', 128, 10, 3, 1, { color: 0xffd6e3 });
  b.item('key', 'tokens', 130, 11, 'Staff token (Taffy Shack)');
  b.label('TAFFY SHACK', 130, 12.5, 11, PINK, E);
  b.deco('awning', 130, 15.8, { w: 7, d: 1.4, y: 2.7, rot: S, color: 0xffd6e3, color2: 0xfff3b0 });
  b.lamp(130, 12);

  // Kiosk 2: Photobooth (NE) + ladder to lv 2 Photobooth Perch
  wallBox(158, 8, 166, 15, STOREY_H);
  b.carve(159, 9, 165, 14, F.WOOD);
  b.carve(161, 15, 163, 15, F.WOOD);
  b.carve(158, 9, 158, 10, F.SIDEWALK); // open nook for ladder west of Photobooth
  b.ladder(158, 9, '-z', F.SIDEWALK); // climbs north onto lv 2 Photobooth Perch (157..165, 4..8)
  b.prop('counter', 161, 10, 3, 1, { color: 0x2bb3c2 });
  b.item('key', 'tokens', 162, 11, 'Staff token (Photobooth)');
  b.label('PHOTOBOOTH', 162, 12.5, 11, TEAL, E);
  b.deco('awning', 162, 15.8, { w: 7, d: 1.4, y: 2.7, rot: S, color: 0x2bb3c2, color2: 0xfff3b0 });
  b.lamp(162, 12);

  // Kiosk 3: Ice Cream Stand (SE)
  wallBox(158, 24, 166, 31, STOREY_H);
  b.carve(159, 25, 165, 30, F.WOOD);
  b.carve(158, 27, 158, 29, F.WOOD);
  b.prop('counter', 163, 26, 1, 3, { color: 0xfff3b0 });
  b.item('key', 'tokens', 162, 28, 'Staff token (Ice Cream Stand)');
  b.label('ICE CREAM STAND', 162, 27.5, 10, CREAM, E);
  b.deco('awning', 157.5, 28, {
    w: 6,
    d: 1.4,
    y: 2.7,
    rot: WEST,
    color: 0xfff3b0,
    color2: 0xf08fb2,
  });
  b.lamp(162, 28);

  // Kiosk 4: Snoozle Plush Booth (far south tip of Overlook Pier)
  wallBox(143, 68, 151, 75, STOREY_H);
  b.carve(144, 69, 150, 74, F.WOOD);
  b.carve(146, 68, 148, 68, F.WOOD);
  b.prop('counter', 145, 73, 4, 1, { color: 0xf08fb2 });
  b.item('key', 'tokens', 147, 72, 'Staff token (Plush Booth)');
  b.note(
    147,
    71,
    'Plush Booth till note',
    'STAFF TOKEN #1. Why is a kid in a pink tutu running up and down the boards jingling change? Dropped my keys and she bolted with them!',
    'card',
  );
  b.label('PLUSH BOOTH', 147, 71, 11, ROSE, S);
  b.deco('awning', 147, 67.5, { w: 7, d: 1.4, y: 2.7, rot: N, color: 0xf08fb2, color2: 0xffd6e3 });
  b.lamp(147, 71);

  // Pier Square & Overlook Pier dressing, fountain, patio tables, lanterns, way signs.
  b.prop('fountain', 146, 22, 2, 2, { color: 0x9cd8e4 });
  for (const [px, pz] of [
    [144, 22],
    [149, 22],
    [144, 24],
    [149, 24],
    [127, 17],
    [154, 12],
  ])
    b.prop('bush', px, pz, 1, 1);
  for (const [dx, dz] of [
    [134, 19],
    [146, 17],
    [154, 19],
    [134, 27],
    [128, 22],
    [138, 12],
    [150, 28],
  ])
    b.prop('desk', dx, dz, 2, 1, { look: 'table', color: 0xfff3b0 });
  for (const [bx, bz] of [
    [140, 42],
    [154, 48],
    [140, 56],
    [154, 62],
    [140, 64],
    [154, 38],
  ])
    b.prop('bench', bx, bz, 1, 2, { color: 0x2bb3c2 });
  // Move telescopes 1 tile outward so wraparound Overlook Pier south rim (143..151, 76) stays 100% reachable!
  b.prop('beacon', 141, 76, 1, 1, { look: 'telescope', rot: S });
  b.prop('beacon', 153, 76, 1, 1, { look: 'telescope', rot: S });
  for (const [cx, cz] of [
    [141, 36],
    [153, 54],
    [142, 49],
    [152, 43],
  ])
    b.prop('barrel', cx, cz, 1, 1, { color: 0x2bb3c2 });
  for (const [cx, cz] of [
    [132, 30],
    [156, 17],
  ])
    b.prop('bush', cx, cz, 1, 1);
  b.prop('tent', 138, 9, 2, 2, { color: 0xffd6e3 });
  b.prop('tent', 148, 9, 2, 2, { color: 0x2bb3c2 });
  b.deco('lanterns', 128, 16, { x1: 164, z1: 16, h: 4.3 });
  b.deco('lanterns', 140, 34, { x1: 154, z1: 34, h: 4.3 });
  b.pick('ammo', 138, 22);
  b.pick('duck', 148, 25);
  b.pick('medkit', 140, 66);
  b.pick('ammo', 153, 66);
  b.label('PIER SQUARE', 146, 20, 18, CREAM, E);
  b.waysign('board', 126, 24, E, { text: 'STALLS', color: 0x2bb3c2 });
  b.waysign('board', 165, 21, E, { text: 'ARCADE', color: 0xf08fb2 });
  b.trail(147, 56, N);
  for (const [lx, lz] of [
    [130, 22],
    [142, 15],
    [152, 15],
    [142, 29],
    [152, 29],
    [164, 21],
    [140, 38],
    [154, 46],
    [140, 54],
    [154, 62],
    [140, 70],
  ])
    b.lamp(lx, lz);

  // --- 1D. Seal Wall x=168, Penny Arcade, Back Service Alley & Float Pinch (6.4–6.5) ---
  // Unbroken vertical seal wall at x = 168 (z = 0..31); #1 arcadeDoor is the SOLE opening!
  bldg(168, 0, 168, 31, 8.4);
  b.carve(168, 19, 168, 22, F.INTERIOR);
  const arcadeDoor = b.door(168, 19, 168, 22, 'shutter', 'ARCADE STAFF PASS');

  // Penny Arcade (169..189, 13..24, F.INTERIOR -> 'arcade' style), unbroken E wall x=190 & S wall z=25!
  wallBox(168, 12, 190, 25, 7.4);
  const pennyArcade = lay.zone('penny_arcade', {
    x: 169,
    z: 13,
    w: 21,
    d: 12,
    lv: 1,
    floor: F.INTERIOR,
    area: 'arcade',
    dressing: 'arcade',
  });
  b.carve(168, 19, 168, 22, F.INTERIOR); // preserve #1 arcadeDoor tile
  b.carve(174, 12, 177, 12, F.INTERIOR); // North rear door to Back Service Alley
  b.carve(177, 25, 178, 25, F.INTERIOR); // South boardwalk exit (alarmed A4)
  b.securityAlarm(177, 25, '+x');
  // Solid wall z = 25 (x = 190..198) + block (190..198, 18..25) separating Arcade Front from Cab Alcove!
  bldg(190, 18, 198, 25, STOREY_H);
  // Arcade cabinets, claw machines, Prize Counter with Bubble Blaster & Wind-Up Ducks, Note #4.
  for (const [ax, az, col] of [
    [171, 15, 0xf08fb2],
    [171, 18, 0xfff3b0],
    [171, 21, 0x2bb3c2],
    [179, 15, 0xfff3b0],
    [179, 18, 0xffd6e3],
    [179, 21, 0xf08fb2],
  ])
    b.prop('shelf', ax, az, 4, 1, { color: col });
  for (const [tx, tz] of [
    [169, 14],
    [169, 23],
    [188, 20],
  ])
    b.prop('terminal', tx, tz, 1, 1, { look: 'vending_kit', skin: { body: 0x2bb3c2 } });
  b.prop('counter', 185, 15, 3, 1, { look: 'counter_kit', skin: { body: 0x2bb3c2 } });
  b.prop('bench', 186, 22, 2, 1, { color: 0xffd6e3 });
  lay.furnish({ ...pennyArcade, z0: pennyArcade.z0 + 1 }, 'arcade', {
    applyStyle: false,
    lamps: false,
    seed: 604,
  });
  b.pick('bubble', 185, 16);
  b.pick('duck', 186, 16);
  b.pick('duck', 187, 16);
  b.pick('ammo', 184, 16);
  b.pick('espresso', 188, 16);
  b.note(
    183,
    14,
    'High-score chalk slate',
    'HIGH SCORES: 1. PIP? No, just kidding. 1. BUBBLES - 99,400. Prize counter: Bubble Blasters & Wind-Up Ducks (4 tokens or break glass in emergency).',
    'whiteboard',
  );
  b.label('PENNY ARCADE', 179, 18.5, 16, ROSE, E);
  lightbox(186.5, 14.1, S, 'PRIZES', { w: 2.6, h: 0.6, y: 2.9, color: 0x2bb3c2, color2: 0xfff3b0 });
  b.deco('marquee', 179, 25.9, {
    w: 8,
    h: 1.2,
    y: 3.1,
    rot: S,
    text: 'PENNY ARCADE',
    color: 0xf08fb2,
  });
  b.waysign('neon', 179, 13, N, { wall: '-z', text: 'BACK ALLEY', color: 0xf08fb2 });
  for (const [lx, lz] of [
    [173, 17],
    [173, 23],
    [181, 17],
    [181, 23],
    [187, 17],
    [187, 23],
  ])
    b.lamp(lx, lz);

  // Arcade Boardwalk Front (169..198, 26..31, flush with z = 31 seawall, views wedged Parade Float).
  b.carve(169, 26, 198, 31, F.SIDEWALK);
  b.prop('bench', 173, 30, 2, 1, { color: 0xffd6e3 });
  b.prop('bench', 188, 30, 2, 1, { color: 0x2bb3c2 });
  b.prop('barrel', 194, 27, 1, 1, { color: 0xf08fb2 });
  b.pick('ammo', 195, 27);

  // Back Service Alley (169..200, 5..11; stair court 191..194, 13..17 keeping x=190 wall intact; S leg 195..200, 12..24).
  bldg(169, 0, 200, 4, 7.4); // north alley wall for B2 & F3
  lay.alley({
    id: 'back_service_alley',
    axis: 'x',
    from: 169,
    to: 200,
    at: 8,
    width: 7,
    lv: 1,
    floor: F.ASPHALT,
    coverEvery: 0,
    dress: true,
    lampsEvery: 0,
  });
  b.carve(191, 12, 194, 17, F.ASPHALT); // stair court east of x=190 Arcade wall
  b.carve(195, 12, 200, 24, F.ASPHALT); // south leg & Float Cab Alcove
  b.carve(199, 25, 200, 25, F.SIDEWALK); // open apron behind float's north end
  b.burstRoom(R(180, 1, 183, 3), R(181, 4, 182, 4), '+z', {
    trigger: 'behind',
    special: 'leaper',
  });
  b.fakeDoor(189, 4, 190, 4, '+z');
  b.prop('dumpster', 172, 5, 2, 1, { color: 0x3b6e7c });
  b.prop('gen', 184, 5, 1, 1, { look: 'hvac' });
  b.prop('dumpster', 193, 5, 2, 1, { color: 0x4b5b6b });
  b.prop('pallet', 170, 9, 2, 1);
  b.prop('barrel', 199, 14, 1, 1, { color: 0xf08fb2 });
  b.pick('firebomb', 171, 10);
  b.pick('ammo', 197, 15);
  // Stairs & service ladder climbing onto lv 2 Awning Catwalk (190..200, 18..26).
  b.stairs(193, 15, 194, 17, '+z', F.SIDEWALK);
  b.ladder(195, 17, '+z', F.SIDEWALK);
  b.label('BACK ALLEY', 185, 8, 14, CREAM, E);
  b.waysign('spray', 200, 11, S, { wall: '+x', text: 'FLOAT CAB', color: 0x2bb3c2 });
  for (const [lx, lz] of [
    [174, 9],
    [186, 9],
    [198, 9],
    [197, 19],
  ])
    b.lamp(lx, lz);

  // Unbroken East Seal Wall x = 201 (z = 0..25) — impossible to bypass #2 floatDoor!
  bldg(201, 0, 201, 25, 8.4);

  // Parade Float Pinch (6.5): #2 floatDoor (2x6, alongX=false, F.SIDEWALK carved first) + 6-tile south landing pad!
  b.carve(199, 26, 200, 31, F.SIDEWALK);
  const floatDoor = b.door(199, 26, 200, 31, 'barricade', 'SNOOZLE PARADE FLOAT', {
    look: 'float',
  });
  // Full 6-tile south landing pad (199..200, 32..37) covered by solid low barrier curbs so float rolls +6 tiles south!
  b.carve(199, 32, 200, 37, F.SIDEWALK);
  for (let z = 32; z <= 37; z++) b.prop('barrier', 199, z, 2, 1, { color: 0xffd6e3 });
  const floatIgnition = b.obj('terminal', 198, 24, 'Drive the parade float clear', 'ignition');
  b.note(
    197,
    23,
    'Parade float clipboard',
    'PARADE PREP. Float #3 audio stuck at MAX VOLUME. Do NOT turn ignition until route is clear of town! (Where did the driver go? Left his slippers in the footwell.)',
    'clipboard',
  );
  b.label('PARADE FLOAT', 199.5, 29, 12, ROSE, E);
  b.lamp(197, 29);
  b.lamp(202, 29);

  // --- 1E. East Boardwalk Terrace & Pierhead Bathhouse CP1 (6.6) ---
  lay.zone('east_terrace', {
    x: 201,
    z: 26,
    w: 56,
    d: 6,
    lv: 1,
    floor: F.SIDEWALK,
    dressing: 'boardwalk',
  });
  b.carve(202, 23, 256, 25, F.SIDEWALK);
  bldg(202, 14, 256, 22, 7.4); // north terrace shop facades for B3 & F4
  b.burstRoom(R(224, 18, 227, 21), R(225, 22, 226, 22), '+z', {
    trigger: 'either',
    special: 'charger',
  });
  b.fakeDoor(238, 22, 239, 22, '+z');
  for (const [bx, col] of [
    [212, 0x2bb3c2],
    [222, 0xfff3b0],
    [232, 0xffd6e3],
    [248, 0xfff3b0],
  ]) {
    b.prop('bench', bx, 23, 2, 1, { color: col });
    b.deco('awning', bx + 1, 23.05, {
      w: 4,
      d: 1.2,
      y: 2.75,
      rot: S,
      color: col,
      color2: 0xffffff,
    });
  }
  for (const px of [208, 229, 245, 253]) b.prop('bush', px, 23, 1, 1);
  b.prop('counter', 236, 26, 2, 1, { color: 0xffd6e3 });
  b.prop('beacon', 226, 31, 1, 1, { look: 'telescope', rot: S });
  b.prop('beacon', 246, 31, 1, 1, { look: 'telescope', rot: S });
  for (const [cx, cz] of [
    [218, 28],
    [242, 27],
  ])
    b.prop('barrel', cx, cz, 1, 1, { color: 0x2bb3c2 });
  for (const [cx, cz] of [
    [230, 29],
    [252, 29],
  ])
    b.prop('bush', cx, cz, 1, 1);
  b.pick('ammo', 218, 27);
  b.pick('plaster', 242, 28);
  b.label('EAST TERRACE', 230, 27, 16, CREAM, E);
  b.trail(218, 27, WEST);
  for (const lx of [212, 228, 242, 254]) b.lamp(lx, 30);

  // Pierhead Bathhouse CP1 (258..269, 18..28, F.SAFE; explicit perimeter walls + 8-tile panoramic S window).
  wallBox(257, 17, 270, 29, STOREY_H);
  lay.zone('pierhead_bathhouse', {
    x: 258,
    z: 18,
    w: 12,
    d: 11,
    lv: 1,
    floor: F.SAFE,
    dressing: 'boardwalk',
  });
  b.carve(260, 29, 267, 29, F.SAFE);
  b.prop('barrier', 260, 29, 8, 1, { look: 'glass' }); // panoramic view across Beach, Tower & Aquarium!
  b.carve(257, 24, 257, 27, F.SAFE);
  const bathEntryDoor = b.door(257, 24, 257, 27, 'shutter', 'PIERHEAD BATHHOUSE');
  // Carve F.SIDEWALK before #4 bathExitDoor (Fix 9).
  b.carve(270, 21, 270, 24, F.SIDEWALK);
  const bathExitDoor = b.door(270, 21, 270, 24, 'fence', 'BEACH STAIRS GATE');
  const bathLatch = b.obj('lever', 269, 20, 'Open the beach stairs gate');
  // Changing cubicles, benches, attendant counter, Note #6, rich CP1 stock (center 263..264, 22..24 clear!).
  for (const cx of [259, 262, 265]) b.prop('shelf', cx, 18, 1, 2, { color: 0x2bb3c2 });
  b.prop('bench', 260, 27, 2, 1, { color: 0xfff3b0 });
  b.prop('bench', 265, 27, 2, 1, { color: 0xffd6e3 });
  b.prop('counter', 268, 18, 2, 1, { color: 0x2bb3c2 });
  b.note(
    267,
    20,
    'Bathhouse attendant log',
    '11:30 a.m. Half the beach walked out of the seafront motels in dressing gowns and lay down by the pier. Left their swim rings on. Looked peaceful till somebody honked.',
    'book',
  );
  for (const [k, x, z] of [
    ['smg', 258, 21],
    ['shotgun', 259, 21],
    ['rifle', 260, 21],
    ['autoshotgun', 261, 21],
    ['bubble', 262, 21],
    ['ammo', 258, 27],
    ['ammo', 259, 27],
    ['medkit', 268, 25],
    ['medkit', 268, 26],
    ['medkit', 269, 25],
    ['medkit', 269, 26],
    ['espresso', 268, 19],
    ['espresso', 269, 19],
    ['armor', 267, 18],
    ['duck', 266, 21],
  ] as const)
    b.pick(k, x, z);
  b.label('PIERHEAD BATHHOUSE', 263.5, 23, 13, TEAL, E);
  lightbox(256.9, 25.5, WEST, 'PIERHEAD BATHHOUSE', {
    w: 4.4,
    h: 0.75,
    y: 3.2,
    color: 0x2bb3c2,
    color2: 0xfff3b0,
  });
  b.lamp(261, 21);
  b.lamp(266, 21);
  b.lamp(264, 27);

  // Seaside Terrace leading south to the 4-wide Beach Stairs (271..274, 29..31).
  b.carve(271, 20, 276, 28, F.SIDEWALK);
  b.waysign('board', 273, 27, S, { text: 'BEACH', color: 0x2bb3c2 });
  b.lamp(274, 24);

  // --- 1F. Main Lifeguard Tower Mid-Deck (lv 1) ---
  b.carve(242, 132, 247, 137, F.SIDEWALK);
  b.stairs(243, 134, 244, 136, '+z', F.SIDEWALK);
  b.ladder(246, 133, '-x', F.SIDEWALK); // low end 247,133 walkable lv1; high end 245,133 walkable lv2!
  b.lamp(242, 133);

  // --- 1G. Drawbridge Apron, Bascule Bridge & Long Seafront Pier (6.8–6.10) ---
  b.carve(337, 160, 347, 172, F.SIDEWALK);
  // Drawbridge Pierhead Kiosk (343..346, 160..163, indoor wood hut).
  wallBox(342, 159, 347, 164, STOREY_H);
  b.carve(343, 160, 346, 163, F.WOOD);
  b.carve(344, 164, 345, 164, F.WOOD); // south door onto Apron
  const drawbridgeLever = b.obj('lever', 346, 162, 'Lower the pier drawbridge');
  b.prop('counter', 343, 160, 2, 1, { color: 0x2bb3c2 });
  b.note(
    345,
    162,
    "Piermaster's note",
    "DRAWBRIDGE UP for morning boat traffic. Lever stuck? Give it a hard pull. Keep clear of the lower fisherman's catwalk—tide's rising under the pilings.",
    'card',
  );
  b.ladder(340, 166, '+x', F.CONCRETE); // climbs east onto open lv 2 Winch Cabin deck (341, 166)
  b.waysign('board', 342, 165, E, { text: 'DRAWBRIDGE', color: 0x2bb3c2 });
  b.label('DRAWBRIDGE', 344, 168, 14, CREAM, E);
  b.lamp(346, 162);
  b.lamp(346, 170);

  // #5 Bascule Drawbridge Leaf (4x6 -> alongX=false, hinges west x=348, lowers east across Boat Channel!).
  b.carve(348, 163, 351, 168, F.SIDEWALK);
  const drawbridge = b.door(348, 163, 351, 168, 'bridge', 'PIER DRAWBRIDGE');

  // Long Seafront Pier (352..446, 163..168) + Bait Pavilion + North Aquarium Promenade (438..447, 108..162).
  lay.elevatedDeck({
    id: 'seafront_pier',
    x0: 352,
    z0: 163,
    x1: 446,
    z1: 168,
    lv: 1,
    floor: F.SIDEWALK,
    openSides: ['north', 'south', 'east', 'west'],
    pillars: false,
    cover: false,
    lamps: false,
  });
  b.carve(392, 160, 404, 171, F.SIDEWALK); // Mid-Pier Bait & Tackle Pavilion
  lay.elevatedDeck({
    id: 'aqua_promenade',
    x0: 438,
    z0: 108,
    x1: 447,
    z1: 162,
    lv: 1,
    floor: F.SIDEWALK,
    openSides: ['north', 'south', 'east', 'west'],
    pillars: false,
    cover: false,
    lamps: false,
  }); // North Aquarium Pier Promenade
  b.deco('canopy', 393, 161, { x1: 403, z1: 170, y: 3.6, color: 0x2bb3c2 });
  b.prop('beacon', 404, 170, 1, 1, { look: 'telescope', rot: S });
  b.prop('counter', 396, 161, 3, 1, { color: 0xfff3b0 });
  b.prop('bench', 393, 169, 2, 1, { color: 0xffd6e3 });
  b.prop('bench', 400, 169, 2, 1, { color: 0x2bb3c2 });
  for (const [cx, cz] of [
    [356, 164],
    [382, 167],
    [408, 164],
    [432, 167],
    [446, 128],
  ])
    b.prop('pallet', cx, cz, 1, 1);
  for (const [cx, cz] of [
    [364, 164],
    [418, 164],
    [439, 144],
    [439, 116],
  ])
    b.prop('barrel', cx, cz, 1, 1, { color: 0xf08fb2 });
  for (const [bx, bz] of [
    [372, 167],
    [386, 164],
    [426, 164],
    [445, 152],
    [440, 134],
    [440, 122],
  ])
    b.prop('bench', bx, bz, 2, 1, { color: 0xfff3b0 });
  for (const [bx, bz] of [
    [360, 167],
    [393, 161],
    [403, 161],
    [414, 167],
    [446, 138],
    [446, 114],
  ])
    b.prop('barrel', bx, bz, 1, 1, { color: 0x2bb3c2 });
  b.pick('ammo', 397, 163);
  b.pick('medkit', 398, 163);
  b.pick('rattle', 440, 144);
  b.pick('ammo', 445, 128);
  b.label('SEAFRONT PIER', 398, 165.5, 20, CREAM, E);
  b.trail(442, 134, N);
  for (const [lx, lz] of [
    [358, 163.5],
    [372, 167.5],
    [388, 163.5],
    [404, 167.5],
    [420, 163.5],
    [436, 167.5],
    [445, 156],
    [439, 140],
    [445, 124],
    [439, 110],
  ])
    b.lamp(lx, lz);

  // --- 1H. Seafront Aquarium Gift Shop CP2 (6.10) & Blue Glass Shark Tunnel (6.11) ---
  wallBox(435, 94, 448, 107, STOREY_H);
  lay.zone('aqua_gift_shop', {
    x: 436,
    z: 95,
    w: 12,
    d: 12,
    lv: 1,
    floor: F.SAFE,
    dressing: 'retail',
  });
  b.carve(440, 107, 443, 107, F.SAFE);
  const aquaEntryDoor = b.door(440, 107, 443, 107, 'shutter', 'SEAFRONT AQUARIUM');
  b.carve(440, 94, 443, 94, F.SAFE);
  const aquaBulkhead = b.door(440, 94, 443, 94, 'shutter', 'AQUARIUM BULKHEAD');
  const bulkheadRelease = b.obj('lever', 444, 96, 'Open the aquarium bulkhead');
  // Gift Shop shelves, plushies, snow globes, counter, Note #9, rich CP2 stock (center 441..442, 100..101 clear!).
  b.prop('shelf', 436, 97, 1, 4, { color: 0x2bb3c2 });
  b.prop('shelf', 447, 97, 1, 4, { color: 0xffd6e3 });
  b.prop('counter', 436, 103, 3, 1, { color: 0x2bb3c2 });
  b.prop('desk', 444, 103, 2, 1, { look: 'table', color: 0xfff3b0 });
  b.note(
    438,
    102,
    'Aquarium counter memo',
    'SEAFRONT AQUARIUM. Shark tunnel emergency lights ONLY after 12:00—main breaker tripped when the fog hit the coast substation. Mind the dark!',
    'card',
  );
  for (const [k, x, z] of [
    ['bubble', 437, 104],
    ['rifle', 438, 104],
    ['shotgun', 437, 96],
    ['smg', 438, 96],
    ['ammo', 445, 97],
    ['ammo', 446, 97],
    ['medkit', 445, 104],
    ['medkit', 446, 104],
    ['medkit', 445, 105],
    ['medkit', 446, 105],
    ['espresso', 436, 105],
    ['espresso', 437, 105],
    ['duck', 446, 96],
  ] as const)
    b.pick(k, x, z);
  b.label('AQUARIUM GIFT SHOP', 441.5, 100.5, 13, CYAN, N);
  lightbox(441.5, 107.9, S, 'SEAFRONT AQUARIUM', {
    w: 5.4,
    h: 0.85,
    y: 3.2,
    color: 0x2bb3c2,
    color2: 0xfff3b0,
  });
  b.lamp(438, 98);
  b.lamp(445, 98);
  b.lamp(441.5, 104);

  // Blue Glass Shark Tunnel (N-bound) & Deep-Tank Viewing Gallery (W-bound) — F.TILES ('aquarium' + uShade!).
  bldg(433, 46, 450, 93, STOREY_H);
  bldg(357, 42, 437, 60, STOREY_H);
  lay.zone('shark_tunnel', {
    x: 438,
    z: 47,
    w: 8,
    d: 47,
    lv: 1,
    floor: F.TILES,
    area: 'aquarium',
    dressing: 'clinic',
  });
  lay.zone('deep_tank_hall', {
    x: 358,
    z: 47,
    w: 80,
    d: 9,
    lv: 1,
    floor: F.TILES,
    area: 'aquarium',
    dressing: 'clinic',
  });
  // Recessed 3-tile-deep glowing F.WATER tank bays behind continuous barrier:glass walls (capped solid on lv2!).
  b.carve(434, 57, 436, 91, F.WATER);
  b.carve(447, 57, 449, 91, F.WATER);
  b.carve(437, 57, 437, 91, F.TILES);
  b.carve(446, 57, 446, 91, F.TILES);
  b.prop('barrier', 437, 57, 1, 35, { look: 'glass' });
  b.prop('barrier', 446, 57, 1, 35, { look: 'glass' });

  b.carve(366, 43, 432, 45, F.WATER);
  b.carve(366, 57, 432, 59, F.WATER);
  b.carve(366, 46, 432, 46, F.TILES);
  b.carve(366, 56, 432, 56, F.TILES);
  b.prop('barrier', 366, 46, 67, 1, { look: 'glass' });
  b.prop('barrier', 366, 56, 67, 1, { look: 'glass' });

  // 18 coral/kelp/shark-silhouette tankreef assemblies submerged inside the recessed water tanks!
  for (const tz of [60, 68, 76, 84, 89]) {
    b.prop('rock', 435, tz, 1, 1, { look: 'tankreef', color: 0x4fd4f0 });
    b.prop('rock', 448, tz, 1, 1, { look: 'tankreef', color: 0xff8fa3 });
  }
  for (const tx of [372, 390, 408, 424]) {
    b.prop('rock', tx, 44, 1, 1, { look: 'tankreef', color: 0x2bb3c2 });
    b.prop('rock', tx + 4, 58, 1, 1, { look: 'tankreef', color: 0xffd43b });
  }
  // Display pillars & museum benches inside gallery (Tooth Fairy darting & cover) + Note #10.
  for (const [px, pz] of [
    [441, 82],
    [441, 66],
    [422, 51],
    [404, 51],
    [386, 51],
    [370, 51],
  ])
    b.prop('pillar', px, pz, 1, 1, { color: 0x1e4d6b });
  for (const [bx, bz] of [
    [441, 74],
    [412, 51],
    [394, 51],
    [378, 51],
  ])
    b.prop('bench', bx, bz, 2, 1, { color: 0x4fd4f0 });
  b.note(
    439,
    91,
    'Deep Bay Tank plaque',
    'DEEP BAY TANK: 400,000 gallons. Please do not tap the acrylic. The sharks are shy. (So are the sleepers standing behind the pillars.)',
    'card',
  );
  b.pick('ammo', 440, 74);
  b.pick('plaster', 413, 52);
  b.pick('ammo', 385, 50);
  b.pick('duck', 369, 52);
  b.label('SHARK TUNNEL', 441.5, 72, 16, CYAN, N);
  b.label('DEEP-TANK HALL', 398, 51, 18, CYAN, WEST);
  b.waysign('hang', 441, 51, WEST, { text: 'PLANT WING', color: 0x4fd4f0 });
  for (const [lx, lz] of [
    [441.5, 86],
    [441.5, 72],
    [441.5, 58],
    [432, 51],
    [418, 51],
    [404, 51],
    [390, 51],
    [376, 51],
    [364, 51],
  ])
    b.lamp(lx, lz);

  // Clean doorway 6.11 -> 6.12 (Fix 3): F.TILES -> F.INTERIOR threshold stops aquarium style & aquaShade!
  b.carve(358, 46, 360, 46, F.INTERIOR);

  // --- 1I. Plant Wing, Touch-Pool Store, Open Well, Bilge Pump & CP3 Pump Control (6.12–6.13) ---
  wallBox(329, 15, 361, 46, STOREY_H);
  lay.zone('plant_wing', {
    x: 330,
    z: 16,
    w: 31,
    d: 30,
    lv: 1,
    floor: F.INTERIOR,
    area: 'plant',
    dressing: 'industrial',
  });
  b.carve(358, 46, 360, 46, F.INTERIOR); // preserve doorway from Gallery
  // CRITICAL: Central 2-storey open well uses F.CONCRETE (!isIndoor) so arch.ts NEVER caps lv 2 b.open!
  b.carve(336, 20, 356, 32, F.CONCRETE);
  // Industrial skylight glazing bars & trusses overhead at lv 2 ceiling height (2 * STOREY).
  b.deco('atrium', 336, 20, { x1: 357, z1: 33, h: 2 * STOREY + 0.1, color: 0x4b5b6b });
  b.deco('truss', 336, 24, { x1: 357, z1: 24, y: 2 * STOREY - 0.5, color: 0x5d6e7e });
  b.deco('truss', 336, 29, { x1: 357, z1: 29, y: 2 * STOREY - 0.5, color: 0x5d6e7e });

  // Two wide steel stairs rising -z to lv 2 Filter Gantry (landing at z = 36).
  b.stairs(333, 37, 334, 39, '-z', F.CONCRETE);
  b.stairs(357, 37, 358, 39, '-z', F.CONCRETE);

  // Bilge Pump Manifold (6.13 Crescendo 2 — 1x1 hero 'bilgepump' flanked by twin valves & sandbag cover).
  const bilgePump = b.obj('gen', 348, 22, 'Drain the flooded underpass', 'bilgepump');
  b.prop('valve', 346, 22, 1, 1, { color: 0xff5a5a });
  b.prop('valve', 350, 22, 1, 1, { color: 0xff5a5a });
  b.prop('barrier', 353, 20, 1, 2, { look: 'sandbags' });
  b.prop('barrier', 353, 24, 1, 2, { look: 'sandbags' });
  b.prop('tank', 332, 22, 2, 2, { color: 0x5d7a8a });
  b.prop('tank', 332, 29, 2, 2, { color: 0x5d7a8a });
  b.prop('crate', 340, 26, 1, 2);
  b.prop('pallet', 344, 29, 2, 1);
  b.prop('crate', 355, 34, 1, 1);
  for (const [vx, vz] of [
    [335, 22],
    [335, 30],
    [358, 28],
    [340, 42],
  ])
    b.prop('valve', vx, vz, 1, 1, { color: 0xffd43b });
  for (const [bx, bz] of [
    [331, 38],
    [359, 34],
    [338, 38],
    [352, 34],
  ])
    b.prop('barrel', bx, bz, 1, 1, { color: 0x3b6e7c });
  b.note(
    344,
    44,
    "Engineer's whiteboard",
    "UNDERPASS FLOODED AGAIN. Main bilge pump needs all 3 fuses: Filter Gantry (top), Touch-Pool Store (alarmed!), Chiller Basement. Don't drop them in the sump!",
    'whiteboard',
  );
  b.pick('ammo', 345, 25);
  b.pick('firebomb', 352, 26);
  b.pick('duck', 342, 34);
  b.pick('ammo', 356, 43);
  b.label('PLANT WING', 346, 36, 16, GOLD, N);
  b.label('BILGE PUMP', 348, 25, 13, RED, E);
  b.waysign('hang', 333, 41, N, { text: 'FILTER GANTRY', color: 0xffd43b });
  b.waysign('hang', 331, 35, WEST, { text: 'TOUCH-POOL', color: 0xffd43b });
  b.waysign('spray', 350, 45, WEST, { wall: '+z', text: 'CHILLER', color: 0x2bb3c2 });
  for (const [lx, lz] of [
    [332, 26],
    [332, 42],
    [346, 42],
    [358, 42],
    [348, 21],
    [355, 22],
    [358, 19],
    [340, 28],
  ])
    b.lamp(lx, lz);

  // Touch-Pool Storeroom (318..328, 28..42, grounded on solid headland bedrock, Alarm A5 at doorway 329, 35..36).
  wallBox(317, 27, 329, 43, STOREY_H);
  const touchPool = lay.zone('touch_pool_store', {
    x: 318,
    z: 28,
    w: 11,
    d: 15,
    lv: 1,
    floor: F.INTERIOR,
    area: 'plant',
    dressing: 'industrial',
  });
  b.carve(329, 35, 329, 36, F.INTERIOR);
  b.securityAlarm(329, 35, '+z');
  b.carve(320, 30, 325, 33, F.WATER);
  b.prop('counter', 319, 36, 3, 1, { look: 'counter_kit', skin: { body: 0x2bb3c2 } });
  b.prop('shelf', 325, 39, 3, 1, { look: 'shelf_kit', skin: { frame: 0x5d7a8a } });
  b.prop('crate', 319, 41, 1, 1);
  lay.furnish(touchPool, 'storage', { applyStyle: false, lamps: false, seed: 605 });
  b.item('fuse', 'fuses', 320, 40, 'Touch-Pool Store pump fuse');
  b.pick('ammo', 326, 38);
  b.pick('espresso', 327, 30);
  b.pick('medkit', 327, 31);
  b.label('TOUCH-POOL STORE', 323, 36, 12, CYAN, WEST);
  b.lamp(321, 35);
  b.lamp(326, 35);

  // Pump Control Room CP3 (338..349, 6..14, F.SAFE) + explicit W & E vestibules (Fix 2).
  wallBox(329, 8, 337, 15, STOREY_H);
  b.carve(330, 9, 336, 15, F.INTERIOR); // W entry vestibule connecting Plant Wing to #8
  wallBox(350, 8, 357, 15, STOREY_H);
  b.carve(351, 9, 356, 15, F.INTERIOR); // E exit vestibule connecting #9 straight to Bilge Pump
  wallBox(337, 5, 350, 15, STOREY_H);
  lay.zone('pump_control', {
    x: 338,
    z: 6,
    w: 12,
    d: 9,
    lv: 1,
    floor: F.SAFE,
    dressing: 'industrial',
  });
  // 8-tile south observation window directly overlooking Bilge Pump & flooded underpass stairs!
  b.carve(340, 15, 347, 15, F.SAFE);
  b.prop('barrier', 340, 15, 8, 1, { look: 'glass' });
  b.carve(337, 9, 337, 11, F.SAFE);
  const pumpRoomDoor = b.door(337, 9, 337, 11, 'shutter', 'PUMP CONTROL ROOM');
  b.carve(350, 9, 350, 11, F.SAFE);
  const pumpExitDoor = b.door(350, 9, 350, 11, 'shutter', 'PUMP CONTROL EXIT');
  const pumpExitLatch = b.obj('lever', 349, 12, 'Open the pump control exit');
  b.prop('counter', 340, 6, 4, 1, { look: 'leverframe', color: 0x5d7a8a });
  b.prop('bed', 347, 6, 2, 1, { color: 0x2bb3c2 });
  b.prop('desk', 340, 13, 2, 1, { look: 'desk_kit', skin: 'office' });
  for (const [k, x, z] of [
    ['stargazer', 338, 6],
    ['autoshotgun', 339, 6],
    ['bubble', 338, 7],
    ['rifle', 339, 7],
    ['ammo', 345, 7],
    ['ammo', 346, 7],
    ['medkit', 347, 13],
    ['medkit', 348, 13],
    ['medkit', 347, 14],
    ['medkit', 348, 14],
    ['espresso', 341, 12],
    ['espresso', 342, 12],
    ['armor', 338, 13],
    ['firebomb', 339, 13],
    ['rattle', 345, 13],
  ] as const)
    b.pick(k, x, z);
  b.label('PUMP CONTROL ROOM', 344, 10, 12, GOLD, E);
  lightbox(336.9, 10, WEST, 'PUMP CONTROL', {
    w: 3.6,
    h: 0.65,
    y: 3.1,
    color: 0xffd43b,
    color2: 0x1a1226,
  });
  b.lamp(333, 12);
  b.lamp(354, 12);
  b.lamp(341, 9);
  b.lamp(346, 9);
  b.lamp(344, 13);

  // --- 1J. Solid Coastal Highway Berm over lv 0 Underpass (ZERO skylight slits!) ---
  rock(362, 17, 465, 26, 3.2);
  rock(456, 26, 465, 90, 3.2);

  // --- 1K. Snoozeland Entrance Pavilion, 10x10 Ticket Hall (6.15, ch6b match) & Main Street Preview ---
  b.carve(469, 82, 475, 91, F.CONCRETE);
  b.prop('bench', 471, 83, 2, 1, { color: 0xffd6e3 });
  b.prop('bench', 471, 90, 2, 1, { color: 0xfff3b0 });
  b.deco('portico', 475.2, 86.5, { w: 6, h: 4.0, y: 0, rot: WEST, color: 0xffd6e3 });
  b.deco('marquee', 475.5, 86.5, {
    w: 6.4,
    h: 1.2,
    y: 3.2,
    rot: WEST,
    text: 'SNOOZELAND',
    color: 0xf08fb2,
  });
  b.label('SNOOZELAND PLAZA', 472, 86.5, 12, PINK, E);
  b.lamp(471, 84);
  b.lamp(471, 89);

  // Snoozeland Ticket Hall (477..486, 82..91 = exact 10x10 F.SAFE match for ch6b start!).
  wallBox(476, 81, 487, 92, STOREY_H);
  lay.zone('ticket_hall', {
    x: 477,
    z: 82,
    w: 10,
    d: 10,
    lv: 1,
    floor: F.SAFE,
    dressing: 'transit',
  });
  b.carve(476, 85, 476, 88, F.SAFE);
  const ticketDoor = b.door(476, 85, 476, 88, 'shutter', 'SNOOZELAND TICKET HALL');
  // East 4-tile glass & turnstile wall (487, 85..88) facing EAST (+x) onto Main Street preview!
  b.carve(487, 85, 487, 88, F.SAFE);
  b.prop('barrier', 487, 85, 1, 4, { look: 'glass' });
  b.prop('counter', 478, 86, 2, 1, { color: 0xffd6e3 });
  b.prop('bench', 482, 90, 2, 1, { color: 0xfff3b0 });
  b.prop('shelf', 478, 82, 2, 1, { color: 0x2bb3c2 });
  b.note(
    481,
    83,
    'Snoozeland park map',
    "WELCOME TO SNOOZELAND! Turnstiles take 1 Staff Token. Today's attractions: Carousel, Mirror House, Haunted House, Dream Wheel, Nap Pavilion, Parade Plaza & Cloud Monorail!",
    'whiteboard',
  );
  b.label('SNOOZELAND TICKET HALL', 481.5, 86.5, 11, ROSE, E);
  lightbox(486.9, 86.5, WEST, 'SNOOZELAND', {
    w: 6.0,
    h: 0.9,
    y: 3.1,
    color: 0xffd6e3,
    color2: 0x2b2540,
  });
  clue(485, 86, E, 'ticket'); // Pell Beat 4
  b.lamp(481, 84);
  b.lamp(481, 89);

  // Main Street Preview (488..501, 80..93): untouched lv 1 -> air over lv 0 4.2 m slate asphalt (0 unreachable tiles!).
  bldg(488, 77, 501, 79, 8.4); // North pastel Snoozeland shopfronts
  bldg(488, 94, 501, 96, 8.4); // South pastel Snoozeland shopfronts
  b.prop('pillar', 494, 86, 1, 1, { look: 'snoozle', color: 0xffd6e3 });
  b.deco('awning', 494, 79.9, { w: 12, d: 1.5, y: 2.9, rot: S, color: 0xffd6e3, color2: 0xfff3b0 });
  b.deco('awning', 494, 93.1, { w: 12, d: 1.5, y: 2.9, rot: N, color: 0xf08fb2, color2: 0xfff3b0 });
  b.label('MAIN STREET', 494, 86.5, 16, PINK, E);
  b.lamp(492, 82);
  b.lamp(498, 91);

  // =========================================================================
  // 2. STOREY 2 — PHOTOBOOTH PERCH, AWNING CATWALK, MAIN LIFEGUARD TOWER CAB,
  //    WINCH CABIN, SHARK TUNNEL TANK CAPS & AQUARIUM FILTER GANTRY
  // =========================================================================
  b.level(2);

  // Photobooth Awning Perch (optional, west of x=168 seal wall)
  b.carve(157, 4, 165, 8, F.SIDEWALK);
  b.prop('pallet', 160, 6, 1, 1);
  b.pick('stargazer', 163, 6);
  b.pick('ammo', 164, 6);

  // Awning Catwalk (6.5 high-ground perch directly overlooking Parade Float & boardwalk, west of x=201 seal wall!)
  lay.elevatedDeck({
    id: 'awning_catwalk',
    x0: 190,
    z0: 18,
    x1: 200,
    z1: 26,
    lv: 2,
    floor: F.SIDEWALK,
    openSides: ['north', 'south', 'east', 'west'],
    pillars: false,
    cover: false,
    lamps: false,
  });
  b.prop('barrel', 192, 24, 1, 1, { color: 0x2bb3c2 });
  b.prop('barrel', 198, 24, 1, 1, { color: 0xf08fb2 });
  b.pick('ammo', 193, 24);
  b.pick('duck', 197, 24);
  b.label('AWNING CATWALK', 195, 22, 12, CREAM, E);
  b.lamp(193, 22);
  b.lamp(199, 22);

  // Main Lifeguard Tower Cab Deck (6.7, lv 2, flush deck-mounted cabin:lifeguard + Stargazer + Note #7)
  b.carve(241, 132, 248, 139, F.SIDEWALK);
  b.prop('cabin', 245, 137, 3, 2, { look: 'lifeguard', color: 0xfff3b0, rot: S });
  b.prop('barrel', 242, 138, 1, 1, { color: 0x2bb3c2 });
  b.pick('stargazer', 242, 136);
  b.pick('medkit', 242, 137);
  b.pick('ammo', 243, 138);
  b.note(
    244,
    138,
    'Lifeguard tower clipboard',
    'TOWER LOG. 12:10 p.m. Gentleman in silk pyjamas (one slipper, briefcase) crossed the beach heading for the underpass. Told him the tide was turning. Kept muttering "9:00".',
    'clipboard',
  );
  b.lamp(244, 137);

  // Drawbridge Winch Cabin (6.9, lv 2: concrete gantry deck + 3x3 enclosed steel winch room w/ E glass)
  b.carve(341, 160, 347, 169, F.CONCRETE);
  bldg(341, 160, 345, 160, STOREY_H);
  bldg(341, 160, 341, 163, STOREY_H);
  bldg(341, 164, 342, 164, STOREY_H);
  bldg(344, 164, 345, 164, STOREY_H);
  b.carve(342, 161, 344, 163, F.INTERIOR);
  b.carve(343, 164, 343, 164, F.INTERIOR); // south entrance from deck
  b.carve(345, 161, 345, 163, F.INTERIOR);
  b.prop('barrier', 345, 161, 1, 3, { look: 'glass' }); // east glass overlooking bascule leaf!
  b.prop('counter', 342, 161, 2, 1, { look: 'leverframe', color: 0x5d7a8a });
  b.pick('ammo', 344, 162);
  b.pick('rattle', 346, 167);
  b.label('WINCH CABIN', 343, 162, 10, GOLD, E);
  b.lamp(343, 162);

  // Solid lv 2 caps over ALL 4 recessed Shark Tunnel / Deep-Tank F.WATER bays (ZERO skylight slits!).
  bldg(434, 57, 436, 91, STOREY_H);
  bldg(447, 57, 449, 91, STOREY_H);
  bldg(366, 43, 432, 45, STOREY_H);
  bldg(366, 57, 432, 59, STOREY_H);

  // Aquarium Filter Gantry (6.12–6.13, lv 2): explicit hollow perimeter + U-ring F.CONCRETE + Locker F.INTERIOR.
  bldg(317, 11, 336, 11, STOREY_H);
  bldg(317, 20, 329, 20, STOREY_H);
  bldg(317, 11, 317, 20, STOREY_H);
  bldg(336, 11, 336, 15, STOREY_H);
  bldg(329, 15, 329, 37, STOREY_H);
  bldg(361, 15, 361, 37, STOREY_H);
  bldg(336, 15, 361, 15, STOREY_H);
  bldg(329, 37, 361, 37, STOREY_H); // finishStoreys opens stairwell holes at 333..334 & 357..358
  lay.elevatedDeck({
    id: 'filter_gantry_w',
    x0: 330,
    z0: 16,
    x1: 335,
    z1: 36,
    lv: 2,
    floor: F.CONCRETE,
    openSides: ['north', 'south', 'east', 'west'],
    pillars: false,
    cover: false,
    lamps: false,
  }); // West Gantry
  lay.elevatedDeck({
    id: 'filter_gantry_e',
    x0: 357,
    z0: 16,
    x1: 360,
    z1: 36,
    lv: 2,
    floor: F.CONCRETE,
    openSides: ['north', 'south', 'east', 'west'],
    pillars: false,
    cover: false,
    lamps: false,
  }); // East Gantry
  lay.elevatedDeck({
    id: 'filter_gantry_s',
    x0: 336,
    z0: 33,
    x1: 356,
    z1: 36,
    lv: 2,
    floor: F.CONCRETE,
    openSides: ['north', 'south', 'east', 'west'],
    pillars: false,
    cover: false,
    lamps: false,
  }); // South Gantry
  lay.zone('filter_locker', {
    x: 318,
    z: 12,
    w: 18,
    d: 8,
    lv: 2,
    floor: F.INTERIOR,
    area: 'plant',
    dressing: 'industrial',
  }); // Filter Gantry Locker (opens south into West Gantry)
  b.open(336, 16, 356, 32); // Central open well directly overlooking lv 1 F.CONCRETE well & Bilge Pump!
  b.prop('shelf', 318, 12, 3, 1, { color: 0x5d7a8a });
  b.prop('gen', 331, 22, 1, 1, { look: 'hvac' });
  b.prop('gen', 359, 22, 1, 1, { look: 'hvac' });
  b.prop('barrel', 342, 35, 1, 1, { color: 0xffd43b });
  b.prop('barrel', 350, 35, 1, 1, { color: 0xffd43b });
  b.item('fuse', 'fuses', 320, 14, 'Filter Gantry pump fuse');
  b.pick('ammo', 332, 34);
  b.pick('ammo', 358, 34);
  b.pick('medkit', 326, 14);
  b.label('FILTER GANTRY', 346, 34.5, 14, GOLD, E);
  for (const [lx, lz] of [
    [324, 15],
    [332, 26],
    [346, 34.5],
    [358, 26],
  ])
    b.lamp(lx, lz);

  // =========================================================================
  // 3. UNDER-BED HIDE SPOTS (24 across all 4 stretches, zero in safe rooms)
  // =========================================================================
  b.level(1);
  for (const [hx, hz, f] of [
    [3, 6, '+z'],
    [13, 5, '+z'],
    [15, 16, '-x'],
    [25, 16, '+z'],
    [58, 16, '+z'],
    [92, 15, '+z'],
    [22, 30, '-z'],
    [72, 30, '-z'],
    [102, 30, '-z'],
    [134, 19, '+z'],
    [154, 19, '+z'],
    [140, 42, '+x'],
    [186, 22, '-z'],
    [172, 5, '+z'],
    [212, 23, '+z'],
    [248, 23, '+z'],
    [372, 167, '-z'],
    [412, 51, '+z'],
    [378, 51, '+z'],
    [319, 36, '+z'],
  ] as const)
    b.hide(hx, hz, f);

  b.level(0);
  for (const [hx, hz, f] of [
    [242, 42, '+z'],
    [264, 168, '-z'],
    [300, 168, '-z'],
    [388, 24, '-z'],
  ] as const)
    b.hide(hx, hz, f);

  // =========================================================================
  // 4. WANDERER DENSITY TUNING
  // =========================================================================
  b.density(17, 22, 124, 31, 1.15);
  b.density(125, 8, 167, 76, 1.1);
  b.density(236, 32, 276, 152, 0.9);
  b.density(238, 152, 336, 178, 0.85);
  b.density(358, 47, 445, 93, 1.1);
  b.density(363, 18, 464, 90, 1.15);

  // =========================================================================
  // 5. QUEST STEPS (6.1 through 6.15 — exact docs/campaign2.md progression)
  // =========================================================================
  b.level(1);

  // 6.1 Start safe room
  b.use(stationRadio, {
    objective: 'Radio Dot at the lifeguard station',
    opens: [startDoor],
    radio: [
      ['Dot', "Sand's buried the sea wall road, sweet peas. I'll mind the No. 9 here. You walk."],
      ['Wren', "Snoozeland's on the far point. If that tanker's on the coast line, it's there."],
      ['Nori', 'Every shop on this boardwalk has a security alarm over the door. Shoot the box.'],
      ['Pip', 'Are those wind-up ducks on the bench? Ducks are always fine!'],
    ],
  });

  // 6.2 Boardwalk shops
  b.reach(R(120, 22, 124, 31, 1), {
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
  });

  // 6.3 Stalls & Tooth Fairy intro (4 staff tokens)
  b.collect('tokens', {
    objective: 'Find staff tokens in the stalls',
    opens: [arcadeDoor],
    at: [147, 36, 1],
    radio: [
      ['Nori', "Kiosk note: 'Boardwalk staff tokens unlock the arcade alley gate. Four to a set.'"],
      ['Pip', 'A tiny sleeper in a TUTU just robbed my pocket! Loot Goblin! Get her!'],
      ['Mochi', 'Shove her before she grabs, or drop her while she runs! She drops bonus loot!'],
      ['Taro', 'Collecting teeth in a dream. Even for Mallow Bay, that is a strange one.'],
    ],
  });

  // 6.4 Arcade & back alley
  b.reach(R(195, 21, 200, 24, 1), {
    objective: 'Cut through the arcade alley',
    radio: [
      ['Pip', 'A Bubble Blaster! It traps sleepers in soap bubbles! Even pinning ones!'],
      [
        'Nori',
        "'No refunds on jammed tokens.' Also, a giant sheep float is wedged across the boards.",
      ],
      ['Mochi', "Back alley bypass! Out the arcade rear door and round to the float's cab!"],
    ],
  });

  // 6.5 Crescendo 1 — Parade float (60 s holdout)
  b.use(floatIgnition, {
    objective: 'Drive the parade float clear',
    horde: true,
    hold: 60,
    cue: 'float',
    opens: [floatDoor, bathEntryDoor],
    holdScript: [
      { kind: 'wave', secs: 20, horde: 1.0, msg: 'Parade jingle drawing sleepers from the shops!' },
      {
        kind: 'specials',
        secs: 15,
        specials: 2,
        msg: 'Watch the back alley and boardwalk flanks!',
      },
      { kind: 'breather', secs: 5 },
      {
        kind: 'final',
        secs: 20,
        horde: 1.2,
        flank: true,
        specials: 2,
        msg: 'Almost clear of the pinch — hold the rail!',
      },
    ],
    radio: [
      ['Dot', "That float's got loudspeakers bolted to the roof! The moment it moves, it'll sing."],
      ['Pip', 'Un-skippable parade music! Up on the awning catwalk!'],
      ['Taro', "Hold the boards till she rolls past the rail. Don't let them crowd the steps."],
      ['Mochi', 'Moving obstacle! Keep the float rolling and watch the alley behind us!'],
    ],
  });

  // 6.6 Checkpoint safe room — Pierhead Bathhouse (CP1)
  b.gather(R(258, 18, 269, 28, 1), {
    objective: 'Shelter in the Pierhead Bathhouse',
    checkpoint: true,
    closes: [bathEntryDoor],
    radio: [
      ['Mochi', 'Bathhouse safe room! Red door! Everybody inside!'],
      ['Nori', "Sign on the lockers: 'Rinse sand before entering. Afternoon tide at 1:45.'"],
      ['Dot', 'Catch your breath, sweet peas. Next stretch is open sand all the way to the pier.'],
    ],
  });

  // 6.6b Safe-room exit
  b.use(bathLatch, {
    objective: 'Open the beach stairs gate',
    opens: [bathExitDoor],
    radio: [
      ['Taro', "Down the steps to the sand. Look out by the water's edge."],
      ['Pip', 'Beach level! Do zombies wear swimsuits in the beach level?'],
    ],
  });

  // 6.7 The beach & Floaties
  b.reach(R(236, 146, 252, 152, 0), {
    objective: 'Cross the beach to the pier',
    radio: [
      ['Nori', 'Those sleepers have inflatable swim rings. Shove them and you bounce right back.'],
      ['Pip', 'Bumper Boys! And their rings POP loud when you shoot them!'],
      ['Taro', 'Climb that lifeguard tower if you want the high view. Best sightline on the bay.'],
      [
        'Tuttle',
        'Convoy radio check: sixty-one safe at the reception camp. Nobody napping. Keep going.',
      ],
    ],
  });

  // 6.8 Brute — the Lifeguard ("Deep End")
  b.reach(R(339, 162, 346, 170, 1), {
    objective: 'Get past the Lifeguard to the pier',
    brute: true,
    radio: [
      ['Dot', "Oh dear. That big fella's still on lifeguard duty. Mind that rescue buoy!"],
      ['Pip', "He's HUGE and he's got a giant buoy! Deep End! Watch out for Deep End!"],
      ['Mochi', "Keep off the groynes! Don't let him knock you into the surf!"],
      ['Nori', 'Focus him down, then up the ramp to the drawbridge!'],
    ],
  });

  // 6.9 The pier drawbridge
  b.use(drawbridgeLever, {
    objective: 'Lower the pier drawbridge',
    opens: [drawbridge, aquaEntryDoor],
    radio: [
      ['Taro', "The bridge is up for the harbour boats. Lever's inside the little pier kiosk."],
      [
        'Dot',
        'That drops you straight on the aquarium pier. Watch the fog rolling past the pilings.',
      ],
      ['Mochi', "Bridge down, clear run across the water! Aquarium gift shop's right ahead!"],
    ],
  });

  // 6.10 Checkpoint safe room — Seafront Aquarium Gift Shop (CP2)
  b.gather(R(436, 95, 447, 106, 1), {
    objective: 'Regroup in the aquarium gift shop',
    checkpoint: true,
    closes: [aquaEntryDoor],
    radio: [
      ['Nori', "'Pillow Point Seafront Aquarium. Open 9 to 5.' Power's out past the gift shop."],
      ['Pip', 'Look at the plush octopuses. Can I carry two? No? Fine.'],
      ['Okafor', 'Good progress, team. Keep that Bubble Blaster handy—tunnels ahead look tight.'],
    ],
  });

  // 6.10b Safe-room exit
  b.use(bulkheadRelease, {
    objective: 'Open the aquarium bulkhead',
    opens: [aquaBulkhead],
    radio: [
      ['Taro', "Torches ready. It's deep water and dark glass on the other side of this door."],
      ['Mochi', 'Through the tunnel, drain the underpass, next stop Snoozeland!'],
    ],
  });

  // 6.11 The blue glass tunnel
  b.reach(R(358, 47, 363, 55, 1), {
    objective: 'Cross the aquarium glass tunnel',
    radio: [
      ['Pip', 'Okay, this is awesome and terrifying. Darkest room since the hospital.'],
      ['Nori', "The Snoozeland underpass is flooded. Look—the bilge pump panel's dry on the wall."],
      [
        'Taro',
        'Mind the blue glare. Everything looks calmer through water till it grabs your sleeve.',
      ],
      [
        'Wren',
        "Be quick in there. The sea fog's thickening outside—I can see it on the bay weather cam.",
      ],
    ],
  });

  // 6.12 Plant wing sweep (3 pump fuses)
  b.collect('fuses', {
    objective: 'Find fuses for the bilge pump',
    opens: [pumpRoomDoor],
    at: [338, 28, 1],
    radio: [
      [
        'Nori',
        "Maintenance board: 'Pump fuses in filter gantry, touch-pool store, and chiller room.'",
      ],
      ['Mochi', 'Three levels, three fuses! Watch the alarm on that touch-pool door!'],
      ['Pip', 'Water level puzzle! Classic video game engineering.'],
    ],
  });

  // 6.12a Checkpoint safe room — Aquarium Pump Control Room (CP3)
  b.gather(R(338, 6, 349, 14, 1), {
    objective: 'Shelter in the pump control room',
    checkpoint: true,
    closes: [pumpRoomDoor],
    radio: [
      ['Mochi', 'Pump control room! Red door by the manifold! Everybody in!'],
      ['Nori', "Three fuses slotted. Bilge panel's just outside the exit door."],
      ['Dot', "Catch your breath, sweet peas. That pump's going to wake the whole tank hall."],
    ],
  });

  // 6.12b Safe-room exit
  b.use(pumpExitLatch, {
    objective: 'Open the pump control exit',
    opens: [pumpExitDoor],
    radio: [
      ['Taro', 'Out to the bilge pump. Ready the gantry stairs before we throw it.'],
      ['Pip', 'Last holdout before Snoozeland! Lock and load!'],
    ],
  });

  // 6.13 Crescendo 2 — The flooded underpass pump (75 s holdout)
  b.use(bilgePump, {
    objective: 'Drain the flooded underpass',
    horde: true,
    hold: 75,
    opens: [underpassGate, ticketDoor],
    holdScript: [
      { kind: 'wave', secs: 22, horde: 1.0, msg: 'Bilge pump roaring — sleepers surging up!' },
      { kind: 'specials', secs: 16, specials: 2, msg: 'Specials pushing from the glass gallery!' },
      { kind: 'breather', secs: 7 },
      {
        kind: 'wave',
        secs: 12,
        horde: 0.8,
        flank: true,
        msg: 'Water dropping — Floaties rising on the stairs!',
      },
      {
        kind: 'final',
        secs: 18,
        horde: 1.3,
        flank: true,
        specials: 3,
        msg: 'Sump nearly clear — hold the concourse!',
      },
    ],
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

  // 6.14 The drained underpass
  b.reach(R(469, 82, 475, 91, 1), {
    objective: 'Cross the drained underpass',
    radio: [
      ['Nori', "Tiles are slick and there's an alarm box over that kiosk halfway down."],
      ['Mochi', "Smell that? Sea fog and cotton candy. We're right under Snoozeland!"],
      ['Pip', 'Part one boss? No—wait, the theme park gates are RIGHT THERE!'],
    ],
  });

  // 6.15 Part-end safe room — Snoozeland Ticket Hall (exact 10x10 ch6b match)
  b.gather(R(477, 82, 486, 91, 1), {
    objective: 'Reach the Snoozeland ticket hall',
    closes: [ticketDoor],
    radio: [
      ['Dot', "You made it to Snoozeland! Look at that fog rolling off the water—it's thick now."],
      [
        'Nori',
        "Park map says Freight Siding sits behind Parade Plaza. That's where the coast track goes.",
      ],
      ['Mochi', 'Everybody inside the ticket hall! Quick breather, then we hit the rides!'],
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
