// Chapter 5, part 2: "Snooze Button" — the Coast Road, 10:50 a.m. to the county line.
// Brief: docs/campaign2.md, "Part 2: The Coast Road" (steps 5.18b to 5.36). Contract: docs/ch5-contract.md.
//
// Daylight. Three storeys: storey 0 the coast road below the hairpins, the beach, the motel's ground floor and pool, the
// railway, the scrapyard, the Junction 12 roadblock, Route 9, the weigh station, the dunes and the toll plaza; storey 1
// the east portal, its control room and the top hairpin (the middle hairpin is the ramp down), the motel's upper gallery
// and rooms, the signal box's lever room, the interchange flyover, the weigh station office roof and the scrapyard
// crane's platform; storey 2 the Forty Winks sign catwalk on the motel roof and the scrapyard crane cab.
//
// The route snakes through three bands, south to north. The sea is the whole south edge.
//
//   x:  0        40        80        120       160       200       240       280      318
//   z 1                                                     ~~~~~ dunes boardwalk ~~~~~~~~[staff]CCCCC  C: far carriageway
//    16     north dunes .......................................|o        [TOLL OFFICE] |t|     o: the fence hole
//    30  ROUTE 9 ==================================================#lorry  jam (lane A)  b G[No.9]$ |t| yard
//    43     |s|   south dunes                                  |= weigh lane [scale] =E= BBB  b  fuel island
//    58  ===|boom|=====                                                  E: weigh exit, b: the booth rows, G: the gun
//    59  J12 yard ~flyover~ | CRUMB & DAUGHTER AUTO SALVAGE (maze) | X crossing [signal box]
//    93  |W1|=== leg 1 (st. 1) ===[CTRL]  scrub  | rooms 21-24 (st. 1) |l| CAR PARK
//   105  |  |<<<< leg 2: the ramp <<<<|E2|      | pool deck ~~pool~~ gen |a| (the Valet)
//   114  |W3|====== leg 3 ==============|      | [linen][office] [plant]|n|
//   129  ===== COAST ROAD =====[coach]jam=========lay-by=pile-up=boxed-in front==|rockfall
//   139        beach: Lou, huts, groynes [SANDY'S]
//   148  ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ sea ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
//
// Route: the east portal control room high on the hillside (start, 5.18b) → down the three hairpins and east along the
// coast road to the slewed coach (5.19) → down the sea-wall steps, along the beach past Big Lou and through Sandy's Beach
// Shop to the lay-by (5.20) → through the alarm-car pile-up, past the boxed-in motel front to the rockfall, up the
// service lane to the pool gate (5.21) → the linen room off the pool deck (checkpoint, 5.22) → out through the office
// (5.22b), up the north stairs to the gallery, room to room 21 → 24 past the fallen awning for the keycard (5.23) → the
// breaker in the generator room and the pool pump in the plant room, across the pool (split, 5.24) → hold the gallery
// while the road blocker sinks (5.25) → across the car park past the Valet (Brute, 5.26) → down the rear lane to
// Driftwood Crossing (5.27) → round the wagons to the signal box's lever room (5.28) → west through the scrapyard maze
// along the railway (5.29) → the Guard's mess room under the Junction 12 flyover (checkpoint, 5.30) → walk the convoy
// up the slip road and east along Route 9 to the weigh station scale (escort, 5.31) → hold the weigh lane (5.32) →
// through the dunes' fence and along the toll staff's boardwalk to the staff car park (5.33) → the toll office break
// room by its back door (checkpoint, 5.34) → the Big Hold On at the fuel island (5.35) → aboard the No. 9 (5.36).
// Tile coordinates: x grows east, z grows south. Yaw 0 points south (+z), E east, WEST west, N north.
// Wayfinding (docs/ch5b-props-revamp.md section 5): way signs at decision points only, by who would have put them up
// (road signs on the highways and at the tolls, the motel's violet lobby boards, Ma Crumb's cream spray and the Guard's
// stencils in the scrapyard, olive spray at Junction 12); the sleepers' slipper trails down to the sea are story, and
// Pell's footprints up the rear lane are the one trail that guides.
import { LevelBuilder, F, WALL, hash2, type Rect, type Theme } from '../level';
import { MapLayout } from '../layout';
import { STOREY } from '../constants';

export const META = {
  id: 'ch5b',
  title: 'Snooze Button',
  subtitle: 'The Coast Road',
  no: 5,
  part: 2,
  campaign: 2,
};

const S = 0,
  E = Math.PI / 2,
  WEST = -Math.PI / 2,
  N = Math.PI;
const CREAM = '#fff1c9',
  GOLD = '#ffd43b',
  RED = '#ff5a5a',
  TEAL = '#63e6be',
  SKY = '#a8d8ff',
  OLIVE = '#c8d48a';
const ARMY = 0x5f6b3f,
  RUST = 0x9a6a4a;
/** Sun-bleached car paint. */
const CARS = [0xff8a80, 0x7fb3e6, 0xf2d06b, 0x9ad4b0, 0xc9a8ff, 0xf4a3c0, 0xe8e3f0, 0x8a9ab8];
/** Way-sign colours: highway and toll-authority green (road signs), Sandy's orange, the Forty Winks' violet, Ma Crumb's cream spray. */
const HWY = 0x2f7d4f,
  SANDY = 0xe8590c,
  MOTEL = 0x6a4fb0,
  CRUMB = 0xfff1c9;

/** Late morning on the coast: a bleached horizon under a deep blue sky; the lavender fog bank is the renderer's, offshore. */
const THEME: Theme = {
  time: 'day',
  sky: [0xf6ecd8, 0x8fcaf5, 0x2f7fd6],
  fog: 0xd6e4f2,
  fogNear: 60,
  fogFar: 200,
  buildings: [0xf6d2b0, 0xbfe3d2, 0xf4c6c0, 0xc6d4f2, 0xf6e2a8, 0xe6c8ea],
  floors: {
    [F.ASPHALT]: 0x6b6d80,
    [F.CONCRETE]: 0xb0acb6,
    [F.SIDEWALK]: 0xddd2c0,
    [F.SAFE]: 0xf2dcae,
    [F.DIRT]: 0xe2cf9e,
    [F.GRASS]: 0x9cbf6a,
    [F.WATER]: 0x3f8fd0,
    [F.INTERIOR]: 0xd8c8c0,
    [F.WOOD]: 0xb07c4c,
    [F.TILES]: 0xe8f0f4,
  },
};

const INTRO =
  '10:50 a.m. Big Lou is snoring happily on the beach at the bottom of the hill, and the No. 9 is through Maple Tunnel. On this side Route 9 runs along the sea, and the sea has a fog on it. Lavender, in broad daylight. Somewhere ahead the Guard is holding a roadblock with sixty-one people behind it, and somewhere ahead a sleepwalker is leaving a trail of very expensive slippers.';

/**
 * The east end of the map (Route 9 past x 97, the weigh station, the dunes boardwalk and the toll plaza) is laid out
 * DX tiles east of its local plan: `DX + 159` is the plaza's west edge. It sets how long the 5.31 escort is.
 */
const DX = 95;

export function build() {
  const W = 224 + DX,
    H = 232;
  const b = new LevelBuilder(W, H, 3);
  const lay = new MapLayout(b);

  // Default: wooded hills everywhere that isn't carved (the hill over the coast road, the cuttings, the land between the
  // bands): a dense treeline, 6.5–9 m in 2x2 clumps (the renderer draws trees on hedge this tall).
  const WILD = 6.5;
  for (let z = 0; z < H; z++)
    for (let x = 0; x < W; x++)
      b.walls(x, z, x, z, WALL.HEDGE, WILD + Math.floor(hash2(x >> 1, z >> 1) * 4) * 0.85);
  b.walls(0, 93, 2, 137, WALL.ROCK, 10); // the headland's rock west of the hill road

  const R = (x0: number, z0: number, x1: number, z1: number, lv?: number): Rect =>
    lv ? { x0, z0, x1, z1, lv } : { x0, z0, x1, z1 };
  /** A solid block of building, `h` m tall. */
  const bldg = (x0: number, z0: number, x1: number, z1: number, h: number) => {
    b.fill(x0, z0, x1, z1);
    b.walls(x0, z0, x1, z1, WALL.BUILDING, h);
  };
  /** A fence (chain-link), or a low wall when `h` is small. */
  const fence = (x0: number, z0: number, x1: number, z1: number, h = 2) => {
    b.fill(x0, z0, x1, z1);
    b.walls(x0, z0, x1, z1, WALL.FENCE, h);
  };
  /** Stacked car shells: solid walls along the scrapyard lanes. */
  const stack = (x0: number, z0: number, x1: number, z1: number) => {
    b.fill(x0, z0, x1, z1);
    b.walls(x0, z0, x1, z1, WALL.SCRAP, 4.6);
  };
  const car = (x: number, z: number, w: number, d: number, k: number) => {
    const c = CARS[k % CARS.length];
    b.prop('car', x, z, w, d, { color: c, look: 'car_kit', skin: { body: c } });
  };
  /** One of the story's own trails (a `trail` deco variant: Pell's prints, slipper, phone, bottle, belt; Lou's furrow, cap). */
  const clue = (x: number, z: number, rot: number, text: string, y?: number) =>
    b.deco('trail', x, z, { rot, text, y });
  /** Work put off until a later section (hide spots, whose ids are their fill order). */
  const later: (() => void)[] = [];
  /**
   * A quarter turn for a vehicle track: points on the arc round (cx, cz) of radius r from angle a0 to a1 (radians,
   * 0 = +x, PI/2 = +z), in `n` steps, so no vertex turns more than 90 / n degrees (the convoy swings at each vertex).
   */
  const arc = (
    cx: number,
    cz: number,
    r: number,
    a0: number,
    a1: number,
    n = 4,
  ): [number, number][] => {
    const out: [number, number][] = [];
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n;
      out.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
    }
    return out;
  };

  // ------------------------------------------------------------------
  // 1. The east portal and the hill road (5.18b, 5.19)
  // ------------------------------------------------------------------
  // Maple Tunnel comes out high on the hillside (storey 1). Route 9 zigzags down to the shore in three legs: the top leg
  // (storey 1) runs west from the portal, the middle leg is the ramp down (a 44-tile flight, high at its west end), the
  // bottom leg (storey 0) runs west again and turns down onto the coast road. Between the legs the slope is a steep gorse
  // bank, graded down the hill, never a path. Lou's furrow cuts straight down across all three at x 45-46.
  //
  //      x3  x10                               x45      x54  x60   x69
  //   93  ####################################################TTTTTT###      T tunnel mouth (storey 1)
  //   96  |W1|========== leg 1 (storey 1) =====:===============[apron]|      : Lou's furrow, flattened gorse
  //  101  |  |~~~~~~~~~~~~~ bank ~~~~~~~~~~~~~~:~~~~~~~~~~~~~~ [CONTROL ROOM] (storey 1, the start safe room)
  //  105  |  |<<<<<<<<< leg 2: the ramp, rising west <<<:<<<<<<<<|E2|
  //  109  ####~~~~~~~~~~~~~ bank ~~~~~~~~~~~~~~~~~~~~~~~:~~~~~~~~|  |
  //  114  |W3|========== leg 3 (storey 0) =============:=============|
  //  119  |  |  low scrub and sea-front walls: the coast road, the coach and the sea in view
  //  129  ===== COAST ROAD ===================================[coach]
  // The hill under the top leg, its bend, the portal and the control room: rock a storey tall (the storey-1 floor is its
  // top, so storey 1 is open air wherever nothing is built on it: railings along every drop).
  b.walls(3, 96, 69, 101, WALL.ROCK, STOREY);
  b.walls(3, 101, 10, 109, WALL.ROCK, STOREY);
  b.walls(60, 93, 69, 108, WALL.ROCK, STOREY);
  const rampAt = (x: number) => (x <= 53 ? ((54 - x) / 44) * STOREY : 0);
  const furrow = (x: number) => x === 45 || x === 46;
  // The banks: bare rock graded from the leg above down to the leg below (flattened along Lou's furrow). Not hedge:
  // a hedge over 3 m draws as trees whose canopy fills the camera on the road, and a graded hedge (every tile a little
  // taller than the next) gets its sprig strokes drawn standing up out of its top (arch.ts, see section 12).
  // Its edge along each road stands 1.7 m over the road (0.9 m in the furrow), clear of the eye (1.22 m): at 1.2 m its
  // top lay at eye height, seen exactly edge-on from the road, and the bank's end by bend E2 drew as a sky-blue hole.
  const bank = (x: number, z: number, h: number) => b.walls(x, z, x, z, WALL.ROCK, h);
  const lip = (x: number) => (furrow(x) ? 0.9 : 1.7);
  for (let x = 11; x <= 59; x++)
    for (let z = 102; z <= 104; z++) {
      const t = (z - 101) / 3;
      bank(x, z, STOREY + (rampAt(x) - STOREY) * t + lip(x));
    }
  for (let x = 10; x <= 53; x++)
    for (let z = 109; z <= 113; z++) {
      const t = (z - 109) / 4;
      bank(x, z, rampAt(x) * (1 - t) + lip(x));
    }
  b.walls(60, 109, 61, 118, WALL.ROCK, 1.4); // the low rock east of the middle bend
  // Leg 2: the ramp down, and the bends and leg 3 on the ground.
  b.stairs(10, 105, 53, 108, '-x', F.ASPHALT);
  b.carve(54, 105, 59, 118, F.ASPHALT); // bend E2
  b.carve(10, 114, 53, 118, F.ASPHALT); // leg 3
  b.carve(4, 114, 9, 128, F.ASPHALT); // bend W3, down to the coast road
  b.paint(10, 118, 59, 118, F.SIDEWALK);
  // Hill-road dressing on the ground: cars facing every way, a Snoozle alarm, Lou's furrow across the bottom leg.
  b.alarmCar(34, 116, 2, 1, { color: CARS[3] });
  car(20, 114, 2, 1, 6);
  car(48, 117, 2, 1, 2);
  car(56, 110, 1, 2, 5);
  car(6, 120, 1, 2, 0);
  b.prop('barrier', 54, 117, 1, 1);
  clue(45.5, 116, S, 'furrow'); // Lou's drag mark across the bottom leg
  b.pick('ammo', 57, 106);
  b.pick('plaster', 4, 116);
  for (const [x, z] of [
    [58.6, 112],
    [30, 118.6],
    [9.6, 120],
  ])
    b.lamp(x, z);
  // Sightline-breaking chicane on Leg 3 west of alarm car (34,116) (splits 112 m into <= 68 m, >= 2-tile Brute weave)
  b.prop('crate', 26, 114, 1, 1);
  b.prop('crate', 26, 115, 1, 1);
  b.prop('crate', 30, 116, 1, 1);
  b.prop('crate', 30, 117, 1, 1);
  b.label('ROUTE 9', 32, 116, 18, CREAM, WEST);

  b.level(1);
  // The portal: a rock face with the tunnel mouth (a few metres of tube going back into the hill).
  b.fill(60, 93, 69, 95);
  b.walls(60, 93, 69, 95, WALL.ROCK, 5.5);
  b.carve(61, 94, 66, 95, F.INTERIOR);
  b.deco('lightbox', 63.5, 93.9, {
    y: 3.4,
    w: 6,
    h: 0.9,
    text: 'MAPLE TUNNEL',
    color: 0xfff1c9,
    color2: 0x2b2540,
    rot: S,
  });
  // Leg 1, the portal apron at its east end (an overlook over the scrub toward the motel), and bend W1.
  b.carve(10, 96, 68, 100, F.ASPHALT);
  b.paint(10, 96, 59, 96, F.SIDEWALK);
  b.carve(4, 96, 9, 108, F.ASPHALT);
  b.label('EAST PORTAL', 63.5, 97.4, 10, GOLD, S);
  // Sightline-breaking chicane on Leg 1 (lv 1, splits 130 m into <= 72 m, >= 2-tile Brute weave)
  b.prop('crate', 32, 97, 1, 1);
  b.prop('crate', 32, 98, 1, 1);
  b.prop('crate', 37, 99, 1, 1);
  b.prop('crate', 37, 100, 1, 1);
  b.label('ROUTE 9', 34, 98, 18, CREAM, WEST);
  // The east portal control room (start safe room): a little control block on the apron's seaward side, its window on
  // the coast.
  b.fill(60, 101, 68, 108);
  b.walls(60, 101, 68, 108, WALL.BUILDING, STOREY);
  lay.zone('east_portal_ctrl', {
    lv: 1,
    x: 61,
    z: 102,
    w: 7,
    d: 6,
    floor: F.SAFE,
    dressing: 'industrial',
  });
  const ctrlDoor = b.door(63, 101, 64, 101, 'shutter', 'CONTROL ROOM');
  b.prop('desk', 65, 102, 2, 1, { look: 'desk_kit', skin: 'office' });
  const portalRadio = b.obj('radio', 67, 102, 'Radio Dot from the portal');
  b.note(
    62,
    102,
    'Sign log',
    'ROUTE 9 MESSAGE SIGNS. 06:40 FOG ADVISORY: PILLOW POINT. 07:15 SLEEPWALKERS ON ROAD, DRIVE SLOW. 07:30 ROUTE 9 CLOSED AT J12. 09:44 MAPLE TUNNEL CLOSED: OBSTRUCTION (MATTRESS).',
    'book',
  );
  // Straight ahead out of the control room door: the road down is to the left, the tunnel to the right.
  b.waysign('road', 63, 98, WEST, { face: S, text: 'COAST ROAD', color: HWY });
  b.pick('smg', 61, 103);
  b.pick('shotgun', 61, 104);
  b.pick('rifle', 61, 105);
  b.pick('stargazer', 61, 106);
  b.pick('ammo', 62, 107);
  b.pick('ammo', 63, 107);
  b.pick('medkit', 66, 107);
  b.pick('medkit', 67, 107);
  b.pick('espresso', 67, 106);
  b.pick('machete', 67, 104);
  b.label('CONTROL ROOM', 64, 106.4, 10, CREAM, N);
  b.start([
    [63.5, 104.5],
    [64.5, 104.5],
    [63.5, 105.5],
    [64.5, 105.5],
  ]);
  // (The No. 9 is not here: Dot takes the back road inland; it is the convoy's lead car at Junction 12 from 5.30.)
  // Top-leg dressing: abandoned cars, an alarm, Lou's furrow and his cap on the wall where he went over.
  b.alarmCar(24, 99, 2, 1, { color: CARS[0] });
  car(52, 96, 2, 1, 1);
  car(40, 99, 1, 2, 7);
  car(14, 97, 2, 1, 4);
  car(6, 104, 1, 2, 2);
  b.note(
    46,
    100,
    "Trucker's cap",
    'Trucker\'s cap, LOU stitched on the brim. Smells of diesel and pie. Inside the band: "If found, return to channel 9."',
  );
  clue(45.5, 98, S, 'furrow');
  clue(47.5, 100.6, S, 'cap'); // a tile east of the note, against the bank's railing
  b.pick('ammo', 30, 96);
  for (const [x, z] of [
    [56, 96.4],
    [36, 96.4],
    [16, 96.4],
    [4.4, 102],
  ])
    b.lamp(x, z);
  b.level(0);
  b.density(3, 93, 69, 128, 1.2);
  // The Forty Winks' roadside signs on the scrub hillside, facing the hairpins (the motel's own roof sign faces the
  // road, side-on from up here, and is past the fog from the top leg). The control room block hides anything south of
  // z 101 from the top leg and anything north of it from the ramp and the bottom leg, so there are two: the north one
  // over the portal apron for the top leg (raised clear of the apron's railing), the south one for the ramp, the lower
  // half of bend E2 and the bottom leg. Each stands on a one-tile pylon (a building cell exactly as tall as the sign's
  // foot: no prop on a scrub tile, which kept its 7-9 m woodland hedge and drew it as a block floating over the post).
  for (const [z, y, text] of [
    [99, 6.2, 'FORTY WINKS MOTEL'],
    [113, 3.2, 'VACANCIES'],
  ] as const) {
    b.walls(100, z, 100, z, WALL.BUILDING, y);
    b.deco('lightbox', 100.5, z + 0.5, {
      y,
      w: 7,
      h: 3,
      text,
      color: 0xfff1c9,
      color2: 0x6a4fb0,
      rot: WEST,
    });
  }
  b.deco('lightbox', 100.5, 113.5, {
    y: 6.4,
    w: 5,
    h: 1.4,
    text: 'FORTY WINKS',
    color: 0xffd43b,
    color2: 0x2b2540,
    rot: WEST,
  });

  // ------------------------------------------------------------------
  // 2. The coast road, the coach, the beach and Sandy's Beach Shop (5.19, 5.20)
  // ------------------------------------------------------------------
  // The sea, out to the fog: water right through the map's outer ring (the renderer runs it on past the edge to the
  // horizon). The beach is one sandy cove under the sea wall (x 42-101); everywhere else the sea comes up to the wall.
  b.carve(0, 139, W - 1, H - 1, F.WATER);
  b.carve(4, 129, 197, 137, F.ASPHALT); // the coast road
  lay.road({
    id: 'coast_road_west',
    axis: 'x',
    from: 10,
    to: 58,
    at: 133,
    preset: 'street',
    sidewalk: [0, 0],
    median: 'double-yellow',
    crosswalks: [55],
    signals: false,
    lampsEvery: 0,
  });
  b.roadMarking({ kind: 'median', lv: 0, x0: 72, z0: 133, x1: 116, z1: 133, axis: 'x' });
  b.paint(10, 129, 197, 129, F.SIDEWALK);
  b.paint(4, 137, 197, 137, F.SIDEWALK);
  // The sea wall: a low stone wall, with one flight of steps down to the sand just short of the coach: a three-tile
  // gap with a lamp, a BEACH plate on the wall and a road sign at the coach turning off the road into it.
  b.fill(4, 138, 197, 138);
  b.walls(4, 138, 197, 138, WALL.ROCK, 1.1);
  b.carve(55, 138, 57, 138, F.DIRT);
  b.label('STEPS', 56, 136.3, 10, GOLD, S);
  b.waysign('road', 56, 135, S, { face: WEST, text: 'BEACH', color: HWY }); // down the steps, not round the coach
  b.lamp(54.4, 137.7);
  b.lamp(57.6, 137.7);
  b.deco('sign', 53.5, 137.95, {
    y: 1.1,
    w: 1.6,
    h: 0.8,
    text: 'BEACH',
    color: 0xffffff,
    color2: 0x1c7ed6,
    rot: N,
  });
  // The slewed coach: a Snoozeland day-trip coach skewed across both lanes, nose up on the hill's kerb, tail on the sea
  // wall, its luggage burst out of the hold across the road, and the jam piled up behind it at every angle.
  // (Marked big: the third tile is the room a 17.7 m coach needs to lie at 11 degrees across both lanes.)
  b.prop('bus', 59, 129, 3, 9, { color: 0xf4a3c0, rot: -0.2, big: true });
  // The livery on the coach's west flank, the side the team walks up to.
  b.deco('sign', 59.86, 133.37, {
    rot: WEST - 0.2,
    y: 0.65,
    w: 3,
    h: 0.65,
    text: 'SNOOZELAND DAY TRIPS',
    color: 0xffffff,
    color2: 0xc8324b,
  });
  // Luggage burst out of the hold: candy-coloured drums, pallets, a pale blue drum.
  for (const [x, z, k] of [
    [58, 130, 0],
    [57, 132, 1],
    [58, 133, 2],
    [62, 136, 3],
  ] as const)
    b.prop(k % 2 ? 'barrel' : 'pallet', x, z, 1, 1, k % 2 ? { color: CARS[k + 3] } : {});
  b.prop('barrel', 56, 129, 1, 1, { color: 0x7fb3e6 });
  // The jam: cars spun every way, two pairs shunted side by side across the lane.
  for (const [x, z, w, d, k, rot] of [
    [62, 129, 2, 1, 1, E + 0.5],
    [62, 131, 2, 1, 3, E + 0.2],
    [62, 132, 2, 1, 4, E - 0.15],
    [63, 134, 2, 1, 6, E - 0.35],
    [64, 136, 2, 1, 0, E + 0.15],
    [65, 130, 2, 1, 7, E - 0.25],
    [66, 132, 2, 1, 2, E - 0.2],
    [66, 133, 2, 1, 1, E + 0.15],
    [68, 130, 2, 1, 5, E + 0.3],
    [68, 135, 2, 1, 4, E - 0.5],
  ] as const)
    b.prop('car', x, z, w, d, { color: CARS[k % CARS.length], rot });
  // The coast road west of the coach: the long bright sightline east, the coach at the end of it.
  b.alarmCar(24, 134, 2, 1, { color: CARS[4] });
  car(14, 131, 1, 2, 3);
  car(40, 130, 2, 1, 6);
  b.pick('ammo', 46, 130);
  // Sightline-breaking coastal chicane east of alarm car (24,134) (splits 110 m into <= 64 m)
  b.prop('van', 31, 130, 1, 3, { rot: S, look: 'van_kit', skin: 'delivery' });
  b.prop('crate', 31, 133, 1, 1);
  b.prop('crate', 35, 134, 1, 1);
  b.prop('crate', 35, 135, 1, 1);
  b.prop('crate', 35, 136, 1, 1);
  b.label('COAST ROAD', 30, 133, 22, CREAM, E);
  for (const x of [16, 34, 52]) b.lamp(x, 128.9);
  // The beach: soft sand, deckchairs, dressing gowns and slippers trailing down to the water, beach huts on stilts and
  // two timber groynes. Big Lou lies at the end of his furrow by the steps; give him room (no sleepers near him).
  lay.zone('beach', { x: 42, z: 139, w: 60, d: 9, floor: F.DIRT, dressing: 'boardwalk' });
  // The man himself is a 'sleeper' deco (the Snorer's model at rest, no collision of its own: the mattress under him is
  // the solid; the one he dragged through Maple Tunnel, giant-sized, so `big`): head west toward the pillow, face and
  // belly north to the steps the team comes down. Over him a lit snore bubble, turned halfway between the steps and the
  // road above. (Lou is about 4.2 m long and 2 m high lying down: the bubble hangs clear of his belly.)
  b.prop('bed', 44, 142, 3, 2, { color: 0xb79be0, look: 'mattress', big: true });
  b.deco('sleeper', 45.1, 142.93, { y: 0.78, rot: Math.PI });
  b.deco('lightbox', 45.5, 143, {
    y: 3.5,
    w: 2,
    h: 1.2,
    text: 'z z Z',
    color: 0xc9a8ff,
    color2: 0x2b2540,
    rot: 2.4,
  });
  clue(45.5, 140, S, 'furrow'); // where the furrow comes down off the sea wall onto the sand
  // The first hut has an Under-Bed under it, its slippers out in the sun: part 2's first sighting (hide 0).
  b.prop('cabin', 60, 139, 3, 2, { color: CARS[5], look: 'beachhut' });
  b.hide(61, 140, '+z');
  for (const [x, k] of [
    [66, 1],
    [77, 2],
    [93, 3],
  ] as const)
    b.prop('cabin', x, 139, 3, 2, { color: CARS[k], look: 'beachhut' });
  fence(72, 139, 72, 144, 1); // groyne from the wall: round its end by the water
  fence(86, 142, 86, 147, 1); // groyne from the water: round its end under the wall
  for (const [x, z, w, d] of [
    [52, 145, 2, 1],
    [64, 144, 2, 1],
    [80, 146, 2, 1],
    [96, 144, 1, 2],
  ] as const)
    b.prop('bench', x, z, w, d, { color: 0xf2d06b }); // deckchairs, in striped canvas
  for (const [x, z] of [
    [68, 146],
    [90, 139],
  ])
    b.prop('rock', x, z);
  // Dressing gowns and slippers trailing down to the water.
  for (const [x, z] of [
    [62, 143],
    [74, 141],
    [83, 144],
    [98, 141],
  ])
    b.trail(x, z, S);
  b.pick('ammo', 70, 140);
  b.pick('medkit', 88, 146);
  b.lamp(71.4, 146);
  b.lamp(85.4, 140);
  // At the foot of the steps: Sandy's board points east along the sand (Lou is the other way).
  b.waysign('board', 57, 141, E, { text: "SANDY'S", color: SANDY });
  b.density(4, 129, 197, 137, 1.2);
  b.density(42, 139, 101, 147, 1.5); // sleepers wandering up off the sand
  b.density(37, 132, 56, 147, 0); // nobody near Lou
  // Sandy's Beach Shop, built into the sea wall: in at its back door on the sand, out of its front onto the road by
  // the lay-by. A security alarm over the front doorway sweeps the shop floor.
  bldg(102, 138, 110, 145, STOREY);
  lay.zone('sandys_shop', {
    x: 103,
    z: 139,
    w: 7,
    d: 6,
    floor: F.INTERIOR,
    area: 'boardwalk_shop',
    dressing: 'boardwalk',
  });
  b.carve(102, 142, 102, 143, F.INTERIOR); // the back door, on the sand
  b.carve(107, 138, 108, 138, F.INTERIOR); // the front doorway, on the road
  b.securityAlarm(104, 139, '+z');
  b.prop('shelf', 109, 140, 1, 3);
  b.prop('shelf', 104, 144, 2, 1);
  b.prop('counter', 103, 140, 1, 2, { look: 'counter_kit', skin: 'diner' });
  b.note(
    106,
    144,
    'Chalkboard',
    "SANDY'S BEACH SHOP. Buckets, spades, ice lollies, sun cream. 7:40: everybody's gone down to the water in their dressing gowns?? Gone to see. Back in 5 mins. S",
    'whiteboard',
  );
  b.pick('ammo', 105, 143);
  b.pick('medkit', 109, 144);
  b.pick('firebomb', 108, 144);
  b.pick('deagle', 109, 139);
  b.deco('sign', 101.9, 142.5, {
    y: 1.6,
    w: 2.4,
    h: 0.9,
    text: "SANDY'S",
    color: 0xffffff,
    color2: 0xe8590c,
    rot: WEST,
  });
  b.label('BUCKETS & SPADES', 100, 140.6, 7, GOLD, E);
  b.lamp(100.6, 141);
  b.label('BEACH SHOP', 107.5, 136.4, 10, GOLD, S);
  // The lay-by: a bulge of the road toward the sea, with the coin telescope pointed at Pillow Point.
  b.carve(111, 138, 118, 140, F.ASPHALT);
  b.fill(111, 141, 119, 141);
  b.fill(119, 138, 119, 140);
  b.walls(111, 138, 119, 141, WALL.ROCK, 1.1);
  b.prop('beacon', 116, 140, 1, 1, { look: 'telescope', rot: E }); // aimed along the coast at the fog
  // Out of Sandy's front door: east to the motel, not back to the coach.
  b.waysign('road', 109, 136, E, { text: 'FORTY WINKS', color: HWY });
  b.note(
    115,
    140,
    'Coin telescope plaque',
    'PILLOW POINT, 6 MILES. On a clear day you can see the big wheel at Snoozeland! [Today you can see fog.]',
  );
  b.label('LAY-BY', 114.5, 137.4, 10, CREAM, S);
  b.pick('medkit', 112, 140);
  b.pick('ammo', 118, 138);
  // The road between the coach and the pile-up: reached only through the shop.
  car(78, 135, 2, 1, 3);
  later.push(() => b.hide(78, 135, '-z'));
  car(94, 130, 2, 1, 1);
  car(100, 134, 1, 2, 6);
  later.push(() => b.hide(100, 134, '-x'));
  b.alarmCar(86, 131, 2, 1, { color: CARS[2] });
  for (const x of [76, 94, 112]) b.lamp(x, 128.9);
  // Mid Coast Road S-chicane (clear of hides 78,135 & 100,134 and alarm car 86,131; splits 226 m & 100 m)
  b.prop('van', 91, 131, 1, 3, { rot: S, look: 'van_kit', skin: 'dreamwell' });
  b.prop('crate', 95, 134, 1, 1);
  b.prop('crate', 95, 135, 1, 1);
  b.prop('crate', 95, 136, 1, 1);
  b.label('ROUTE 9', 90, 133, 22, CREAM, E);

  // ------------------------------------------------------------------
  // 3. The pile-up, the boxed-in motel front, the rockfall and the service lane (5.21)
  // ------------------------------------------------------------------
  // Just short of the motel a pile-up of cars, some with a Snoozle alarm, chokes the road: the way through is the
  // 3-tile gap between the wrecks and the sea wall (an Under-Bed under one wreck). The pile-up runs on across the
  // motel's front (the office door boxed in), the car park's entrance is chained (CAR PARK FULL) behind more cars, and
  // past the motel a rockfall off the headland buries the road. The way in is the service lane up the motel's east side,
  // past bins, laundry carts and the plant room's humming wall, to the gate in the pool fence.
  b.fill(118, 129, 135, 133);
  b.walls(118, 129, 135, 133, WALL.SCRAP, 1.6);
  // The wrecks spill out of the heap at every angle; three pairs shunted side by side across the near lane (z 134-135)
  // leave only the lane by the sea wall, and between them debris on the pavement pushes you out against the wrecks'
  // doors: the alarm car shunted across the entrance and the one at the exit pinned by a crate. The gap never drops
  // under two tiles (a Brute fits), and the alarms are the full 30 m apart:
  //   x   118 120 122 124 126 128 130 132 134
  //  134   A/ c\ c/ c\ c- C\ c\ C/ A\        A alarm car, C a pair of cars shunted side by side (z 134-135),
  //  135   C\ .  .  .  .  C/ .  C\ .         c one at an angle; x debris on the pavement (crates, a barrel, a pallet)
  //  136   .  .  .  .  .  .  .  .  .
  //  137   .  .  x  .  .  .  x  .  x
  b.alarmCar(118, 134, 2, 1, { color: CARS[0], rot: E + 0.2 });
  b.prop('car', 118, 135, 2, 1, { color: CARS[6], rot: E - 0.15 });
  for (const [x, rot] of [
    [120, E + 0.25],
    [122, E - 0.3],
    [124, E + 0.2],
    [126, E - 0.1],
    [130, E + 0.35],
  ] as const)
    b.prop('car', x, 134, 2, 1, { color: CARS[(x >> 1) % CARS.length], rot });
  b.prop('car', 128, 134, 2, 1, { color: CARS[3], rot: E - 0.2 });
  b.prop('car', 128, 135, 2, 1, { color: CARS[7], rot: E + 0.15 });
  b.prop('car', 132, 134, 2, 1, { color: CARS[2], rot: E + 0.2 });
  b.prop('car', 132, 135, 2, 1, { color: CARS[5], rot: E - 0.15 });
  b.alarmCar(134, 134, 2, 1, { color: CARS[4], rot: E - 0.3 });
  b.prop('barrier', 122, 137);
  b.prop('barrel', 123, 137);
  b.prop('pallet', 130, 137);
  b.prop('barrel', 135, 137);
  const wreckHide = () => b.hide(126, 134, '+z');
  b.fill(136, 129, 169, 131);
  b.walls(136, 129, 169, 131, WALL.SCRAP, 1.5);
  for (let x = 136; x <= 164; x += 2)
    b.prop('car', x, 132, 2, 1, {
      color: CARS[(x >> 1) % CARS.length],
      rot: E + (hash2(x, 132) - 0.5) * 0.5,
    });
  b.alarmCar(166, 132, 2, 1, { color: CARS[2] });
  car(168, 132, 2, 1, 3);
  // Forty Winks front road S-chicane (z=133..136 is 4 tiles wide; splits east Coast Road into <= 76 m)
  b.prop('crate', 142, 133, 1, 1);
  b.prop('crate', 142, 134, 1, 1);
  b.prop('crate', 146, 135, 1, 1);
  b.prop('crate', 146, 136, 1, 1);
  b.label('FORTY WINKS MOTEL', 150.5, 134.6, 20, GOLD, S);
  // The car park's entrance, chained and boxed in (its sign on posts behind the two cars), and the rockfall.
  b.carve(173, 129, 178, 137, F.ASPHALT);
  b.deco('lightbox', 176.5, 129, {
    rot: S,
    y: 1.7,
    w: 1.5,
    h: 0.6,
    text: 'CAR PARK FULL',
    color: 0xffffff,
    color2: 0xc8324b,
  });
  car(173, 129, 2, 1, 5);
  car(176, 129, 2, 1, 1);
  b.fill(179, 129, 197, 137);
  for (let x = 179; x <= 197; x++)
    for (let z = 129; z <= 137; z++)
      b.walls(x, z, x, z, WALL.ROCK, 2.4 + Math.floor(hash2(x >> 1, z >> 1) * 4) * 0.6);
  b.prop('rock', 178, 131);
  b.prop('rock', 178, 135);
  b.deco('sign', 178.95, 133.5, {
    y: 1.4,
    w: 2.6,
    h: 0.8,
    text: 'ROAD CLOSED',
    color: 0xffffff,
    color2: 0xc8324b,
    rot: WEST,
  });
  // The service lane, fenced off from the car park (its gate opens with the blocker).
  b.carve(170, 104, 172, 128, F.CONCRETE);
  b.walls(173, 96, 173, 128, WALL.FENCE, 2.4);
  b.carve(169, 109, 169, 111, F.CONCRETE); // the pool gate
  const carGate = b.door(173, 109, 173, 111, 'fence', 'CAR PARK');
  b.prop('dumpster', 170, 104, 2, 1);
  b.prop('dumpster', 172, 106, 1, 1);
  b.prop('barrel', 172, 116);
  b.prop('crate', 170, 122);
  b.prop('barrel', 172, 124);
  b.label('STAFF ONLY', 171, 127, 8, CREAM, N);
  b.label('POOL PLANT', 170.3, 120.5, 7, SKY, N);
  b.label('POOL GATE', 171, 113, 8, SKY, N);
  b.pick('ammo', 170, 126);
  b.lamp(171.5, 127.6);
  b.lamp(169.6, 118);
  b.lamp(172.4, 108);
  // The motel's lobby boards: up the lane between the boxed-in front and the rockfall, then left at the gate (the lane
  // runs on north to the bins). The guests left by this back way, the way the team comes in.
  b.waysign('board', 171, 130, N, { text: 'POOL GATE', color: MOTEL });
  b.waysign('board', 171, 112, WEST, { face: S, text: 'POOL', color: MOTEL });
  b.trail(171, 120, S);

  // ------------------------------------------------------------------
  // 4. The Forty Winks Motel (5.22 – 5.25)
  // ------------------------------------------------------------------
  // Two storeys of rooms (the west and north wings) round a pool deck, a single-storey front on the road (office,
  // linen room, a side passage, the pool plant room), the generator room under the north stairs. Storey 0:
  //
  //     x118     x125      x140      x155   x165   x169
  //  96  WWWWWWWNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNGGGGGGGG##     W west wing (rooms 11-14), N north wing (15-19)
  // 102  WWWWWWW....................................ggggg..#|  g generator room (breaker), a: its alarm
  // 104  WWWWWWW..............................s^^#gggggg..#|l  ^ north stairs (to the north gallery)
  // 109  WWWWWWW.............~~~~~~~~~~~~~~~~~~~~~~~~~...  >a  ~ pool; > the pool gate onto the service lane
  // 116  WWWWWWW.^^^........~~~~~~~~~~~~~~~~~~~~~~~~~... |n  ^ south stairs (to the west gallery)
  // 118  WWWWWWW############LLLLLLLL#pp####PPPPPP#|e      L linen room (safe), O office, p side passage, P plant room
  // 125  WWWWWWW############OOOOOOOO#pp##########|
  // 128  ####################(boxed)##################  -> the wrecks on the coast road
  b.walls(118, 96, 157, 117, WALL.BUILDING, 2 * STOREY); // the two-storey wings
  b.walls(125, 118, 169, 128, WALL.BUILDING, STOREY); // the single-storey front and the east wall
  b.walls(158, 96, 169, 117, WALL.BUILDING, STOREY);
  b.carve(125, 102, 157, 103, F.CONCRETE); // north walkway, under the gallery
  b.carve(125, 104, 126, 114, F.CONCRETE); // west walkway, under the gallery
  lay.zone('motel_pool_deck', {
    x: 127,
    z: 104,
    w: 42,
    d: 14,
    floor: F.CONCRETE,
    dressing: 'boardwalk',
  }); // the pool deck
  b.carve(140, 109, 165, 114, F.WATER); // the pool (kidney: corners rounded)
  for (const [x, z] of [
    [140, 109],
    [140, 114],
    [165, 109],
    [165, 114],
    [141, 109],
    [164, 114],
  ])
    b.carve(x, z, x, z, F.CONCRETE);
  b.label('POOL', 152.5, 111.5, 18, SKY, E);
  b.label('NO RUNNING. NO DIVING. NO NAPPING ON THE SUNBEDS.', 152.5, 115.4, 6, CREAM, N);
  // North stairs up to the north gallery, a planter on their west side.
  b.fill(155, 104, 155, 106);
  b.walls(155, 104, 155, 106, WALL.HEDGE, 1.2);
  b.stairs(156, 104, 157, 106, '-z');
  // South stairs up to the west gallery, a planter on their north side.
  b.fill(127, 115, 129, 115);
  b.walls(127, 115, 129, 115, WALL.HEDGE, 1.2);
  b.stairs(127, 116, 129, 117, '-x');
  // Generator room, under the north stairs: the breaker board, and a security alarm over the doorway.
  b.fill(158, 96, 165, 106);
  b.walls(158, 96, 165, 106, WALL.BUILDING, STOREY);
  lay.zone('motel_gen', { x: 159, z: 103, w: 6, d: 3, floor: F.INTERIOR, dressing: 'industrial' });
  const genDoor = b.door(161, 106, 162, 106, 'shutter', 'GENERATOR ROOM');
  b.securityAlarm(161, 103, '+z');
  const breaker = b.obj('terminal', 164, 103, 'Pull the breaker');
  b.note(
    159,
    105,
    'Breaker board label',
    'CAR PARK BLOCKER HYDRAULICS SHARED WITH POOL PUMP. Pull breaker AND pump together or it jams. Two people! Mgmt',
  );
  b.prop('gen', 159, 103);
  b.label('GENERATOR', 161.5, 107.6, 10, GOLD, S);
  // The two halves of the 5.24 split, each named beside its door, facing each other across the pool.
  b.deco('sign', 160.5, 107.02, {
    rot: S,
    y: 1.8,
    w: 1,
    h: 0.45,
    text: 'GENERATOR',
    color: 0xffd43b,
    color2: 0x2b2540,
  });
  b.deco('sign', 164.5, 117.98, {
    rot: N,
    y: 1.8,
    w: 1,
    h: 0.45,
    text: 'POOL PLANT',
    color: 0xffffff,
    color2: 0x1c7ed6,
  });
  // Pool plant room at the south-east corner, facing the generator room across the pool; its east wall hums on the lane.
  lay.zone('pool_plant', { x: 163, z: 119, w: 6, d: 4, floor: F.INTERIOR, dressing: 'industrial' });
  b.carve(165, 118, 166, 118, F.CONCRETE);
  const poolPump = b.obj('valve', 168, 121, 'Pull the pool pump');
  b.prop('tank', 163, 121, 2, 2, { color: 0x7fb3e6 });
  b.label('POOL PLANT', 165.5, 116.4, 10, SKY, N);
  // The linen room (checkpoint safe room) behind the office: towels, a laundry radio; in by the red door off the pool
  // deck, out by the inner door into the office.
  lay.zone('motel_linen', { x: 147, z: 119, w: 8, d: 5, floor: F.SAFE, dressing: 'diner' });
  const linenPool = b.door(150, 118, 151, 118, 'shutter', 'LINEN ROOM');
  const linenOffice = b.door(152, 124, 153, 124, 'shutter', 'LINEN ROOM');
  const latch = b.obj('lever', 151, 123, 'Open the safe room door');
  // A white linen rack of folded towels and the motel's washers and dryers on the end walls, laundry hampers and a
  // folding table, the laundry radio by the pool door.
  b.prop('shelf', 154, 119, 1, 2, { color: 0xf8f4ff });
  b.prop('shelf', 147, 119, 2, 1, { look: 'dryers' });
  b.prop('radio', 149, 119);
  b.prop('counter', 150, 121, 2, 1, { color: 0xf8f4ff });
  b.prop('barrel', 149, 121, 1, 1, { color: 0xa8d8ff });
  b.prop('barrel', 154, 121, 1, 1, { color: 0xf4a3c0 });
  b.label('TOWELS', 148, 120.2, 7, CREAM, N);
  b.pick('smg', 147, 121);
  b.pick('shotgun', 147, 122);
  b.pick('rifle', 147, 123);
  b.pick('autoshotgun', 148, 123);
  b.pick('ammo', 154, 122);
  b.pick('ammo', 154, 123);
  b.pick('medkit', 152, 121);
  b.pick('medkit', 153, 121);
  b.pick('espresso', 149, 123);
  b.pick('rattle', 153, 119);
  b.label('LINEN', 150.5, 122.4, 10, CREAM, N);
  // The office: the clerk's desk and ledger, the front door boxed in by the wrecks (a security alarm over it sweeps the
  // floor), and the side door into the passage back up to the deck.
  lay.zone('motel_office', {
    x: 147,
    z: 125,
    w: 8,
    d: 3,
    floor: F.INTERIOR,
    area: 'office',
    dressing: 'office',
  });
  b.securityAlarm(149, 127, '-z');
  b.prop('counter', 147, 127, 2, 1, { look: 'counter_kit', skin: 'diner' });
  b.note(
    147,
    125,
    "Night clerk's note",
    "Wake-up calls 6:30 to 8:00. Nobody picked up. Went round knocking at 8:15. Every door open, every bed empty, dressing gowns down by the water. Keycard's in my room. Going for a lie-down. J",
  );
  b.deco('sign', 149.5, 125.02, {
    rot: S,
    y: 1.7,
    w: 1.6,
    h: 0.5,
    text: 'WAKE-UP CALLS 6:30 TO 8',
    color: 0x2b2540,
    color2: 0xfff1c9,
  });
  b.carve(155, 126, 155, 127, F.INTERIOR); // the side door
  b.carve(156, 118, 157, 127, F.CONCRETE); // the side passage up to the deck
  b.deco('lightbox', 150.5, 128.1, {
    y: 3.2,
    w: 5,
    h: 1,
    text: 'FORTY WINKS',
    color: 0xffffff,
    color2: 0x6a4fb0,
    rot: S,
  });
  // Deck dressing: sun loungers, a lifeguard chair, pool chemical drums, and slippers where the guests got up and
  // walked to the sea.
  for (const [x, z] of [
    [131, 106],
    [135, 106],
    [131, 116],
    [135, 116],
  ])
    b.prop('bench', x, z, 2, 1, { color: 0xfff1c9 });
  b.prop('bench', 167, 115, 1, 2, { color: 0xff8a80 });
  b.prop('barrel', 127, 104, 1, 1, { color: 0xa8d8ff });
  b.prop('bush', 137, 104);
  for (const [x, z] of [
    [133, 112],
    [146, 116],
    [158, 108],
  ])
    b.trail(x, z, S);
  b.pick('ammo', 128, 108);
  b.pick('medkit', 167, 104);
  b.pick('ammo', 166, 117);
  for (const [x, z] of [
    [130, 104.4],
    [150, 104.4],
    [167, 112],
    [138, 117.6],
    [128.5, 110],
  ])
    b.lamp(x, z);
  // The lobby boards on the deck: the linen room's door in the south wall (5.22); the north stairs up to the gallery
  // where the office's side passage comes out (5.23, and 5.25's way up); out through the pool gate to the car park (5.26).
  b.waysign('board', 160, 115, WEST, { text: 'LINEN ROOM', color: MOTEL });
  b.waysign('board', 156, 108, N, { text: 'ROOMS 21-24', color: MOTEL });
  b.waysign('board', 167, 110, E, { text: 'CAR PARK', color: MOTEL });

  // Storey 1: the upper gallery (an L along the west and north wings), rooms 21-24 in the west wing, two open rooms in
  // the north wing. Halfway down the west gallery the awning has come down across it: the way on is through the rooms.
  b.level(1);
  b.fill(118, 96, 157, 101);
  b.fill(118, 96, 124, 117);
  b.carve(125, 97, 126, 117, F.CONCRETE); // west gallery
  b.carve(127, 102, 157, 103, F.CONCRETE); // north gallery
  b.fill(125, 104, 126, 110);
  b.walls(125, 104, 126, 110, WALL.BUILDING, 2.2); // the fallen awning, a heap across the gallery
  // The violet-striped canvas lying over the heap, and a plate at either end of it.
  b.deco('awning', 126, 107.5, { rot: E, w: 7, d: 2, y: 0, color: 0x6a4fb0 });
  for (const [z, rot] of [
    [103.98, N],
    [111.02, S],
  ] as const)
    b.deco('sign', 126, z, {
      rot,
      y: 1.2,
      w: 1.2,
      h: 0.45,
      text: 'AWNING DOWN',
      color: 0xffffff,
      color2: 0xc8324b,
    });
  // Rooms 21 (north) to 24 (south), joined by connecting doors; only 21 opens onto the gallery.
  const rooms: [number, number][] = [
    [97, 100],
    [102, 105],
    [107, 110],
    [112, 116],
  ];
  for (const [z0, z1] of rooms) b.carve(119, z0, 123, z1, F.WOOD);
  b.carve(124, 98, 124, 98, F.WOOD); // room 21's door
  for (const z of [101, 106, 111]) b.carve(121, z, 121, z, F.WOOD); // connecting doors
  rooms.forEach(([z0], k) => {
    b.prop('bed', 119, z0 + 1, 2, 2, { color: [0xf4a3c0, 0xa8d8ff, 0xf6e2a8, 0xc9a8ff][k] });
    b.hide(120, z0 + 1, '+x');
    b.label(String(21 + k), 123.2, z0 + 0.5, 9, GOLD, E);
  });
  b.fakeDoor(124, 113, 124, 114, '+x');
  b.deco('sign', 124.95, 113.9, {
    y: 1.5,
    w: 0.9,
    h: 0.5,
    text: 'DO NOT DISTURB',
    color: 0xffffff,
    color2: 0xc8324b,
    rot: E,
  });
  // ...and room 24's hanger again, beside the connecting door from room 23, where the team comes in.
  b.deco('sign', 122.5, 110.98, {
    rot: N,
    y: 1.5,
    w: 0.5,
    h: 0.3,
    text: 'DO NOT DISTURB',
    color: 0xffffff,
    color2: 0xc8324b,
  });
  b.item('keycard', 'keycard', 122, 115, 'keycard');
  b.note(
    123,
    112,
    'Snoozle alarm clock',
    'SNOOZED 9 TIMES. Sticky note on the button: "five more minutes"',
  );
  b.pick('ammo', 123, 97);
  b.pick('plaster', 123, 108);
  // From room 24's back window, a ladder to the roof: in the room's south-west corner, against the end wall.
  b.ladder(119, 116, '+z');
  // Two open rooms in the north wing (more beds, more slippers), the rest shut.
  for (const [x0, k] of [
    [129, 0],
    [143, 1],
  ] as const) {
    b.carve(x0, 97, x0 + 5, 100, F.WOOD);
    b.carve(x0 + 2, 101, x0 + 2, 101, F.WOOD);
    b.prop('bed', x0, 98, 2, 2, { color: [0x9ad4b0, 0xff8a80][k] });
    b.hide(x0 + 1, 98, '+x');
    b.pick(k ? 'medkit' : 'ammo', x0 + 5, 97);
  }
  b.pick('shotgun', 134, 100);
  for (const x of [137, 151]) b.fakeDoor(x, 101, x + 1, 101, '+z');
  b.lamp(126, 100);
  b.lamp(140, 103.6);
  b.lamp(156, 103.6);
  b.lamp(126, 116);
  // The gallery's corner, where the team first sees the heap: right, to room 21, the one open door. Slippers along the
  // north gallery: every door open, every bed empty, heading for the stairs.
  b.waysign('board', 126, 101, N, { face: E, text: 'ROOM 21', color: MOTEL });
  b.trail(140, 102.5, E);
  // Storey 2: the Forty Winks sign catwalk along the roof's west and north edges: a rifle perch over the pool. The
  // sleepy-moon neon sign stands on its north row, dead until the power comes back (5.25), facing the pool and the road.
  b.level(2);
  b.carve(119, 97, 120, 117, F.CONCRETE);
  lay.elevatedDeck({
    id: 'motel_sign_catwalk',
    x0: 121,
    z0: 97,
    x1: 150,
    z1: 98,
    lv: 2,
    floor: F.CONCRETE,
    openSides: ['west'],
    pillars: false,
    cover: false,
    lamps: false,
  });
  b.prop('billboard', 133, 97, 6, 1, { rot: S, look: 'moonsign' });
  b.pick('stargazer', 119, 99);
  b.pick('ammo', 121, 97);
  b.pick('ammo', 146, 98);
  b.lamp(120, 106);
  b.lamp(140, 98);
  b.level(0);
  wreckHide(); // the pile-up's Under-Bed, after the rooms' (hides 1-6)
  for (const f of later.splice(0)) f(); // the coast road's car spots
  b.density(118, 96, 172, 128, 1.1);
  b.density(118, 129, 172, 137, 0.8);

  // ------------------------------------------------------------------
  // 5. The motel car park (5.26: the Valet)
  // ------------------------------------------------------------------
  // Guests' cars in neat rows, a valet stand, alarms on several cars, the steel road blocker across the back exit
  // (north) onto the rear lane. Reached only through its gate off the service lane, once the blocker sinks.
  lay.zone('motel_carpark', {
    x: 174,
    z: 96,
    w: 24,
    d: 33,
    floor: F.ASPHALT,
    dressing: 'garage',
  });
  // The chained entrance off the coast road (the wrecks): placed after the carve above, which would wipe it.
  b.prop('barrier', 174, 128, 5, 1);
  // A steel leaf with hazard bands standing in the gap, that goes down flat into the road when the power comes back.
  const blocker = b.door(188, 95, 191, 95, 'bridge', 'ROAD BLOCKER');
  b.label('ROAD BLOCKER', 189.5, 97, 10, RED, N);
  // Rows of parked cars (1 x 2, nose in), aisles between them.
  for (const z of [101, 113, 121])
    for (const x of [176, 179, 182, 185, 194]) {
      if ((x === 179 && z === 101) || (x === 179 && z === 121) || (x === 194 && z === 113))
        continue; // the alarm cars
      car(x, z, 1, 2, x + z);
    }
  b.alarmCar(179, 101, 1, 2, { color: CARS[2] });
  b.alarmCar(179, 121, 1, 2, { color: CARS[0] });
  b.alarmCar(194, 113, 1, 2, { color: CARS[4] });
  b.hide(176, 113, '-z');
  b.hide(182, 101, '-z');
  b.hide(185, 122, '+z');
  b.hide(194, 121, '-x');
  // The valet stand.
  b.prop('counter', 178, 126, 2, 1, { color: 0xc8324b });
  b.deco('sign', 179, 126.08, {
    rot: N,
    y: 0.5,
    w: 1.8,
    h: 0.4,
    text: "HI, I'M KEV. HAPPY TO PARK YOU!",
    color: 0x2b2540,
    color2: 0xfff1c9,
  }); // on the stand's front

  b.label('VALET', 179, 127.4, 10, GOLD, S);
  b.pick('ammo', 196, 97);
  b.pick('medkit', 175, 97);
  for (const [x, z] of [
    [176, 108],
    [189, 108],
    [184, 126],
    [196, 104],
    [189, 98],
  ])
    b.lamp(x, z);
  b.waysign('board', 190, 99, N, { text: 'REAR LANE', color: MOTEL }); // the exit aisle, toward the blocker

  // ------------------------------------------------------------------
  // 6. The rear lane, Driftwood Crossing and the signal box (5.27, 5.28)
  // ------------------------------------------------------------------
  // The rear lane runs down through blown sand to the coast-line railway. A string of freight wagons stands across the
  // crossing; the signal box is on the far side of the line, reached round the east end of the wagons.
  b.carve(186, 88, 193, 94, F.DIRT);
  b.carve(186, 85, 206, 88, F.DIRT);
  b.carve(201, 74, 206, 86, F.DIRT);
  b.carve(188, 73, 214, 80, F.DIRT); // the near side of the crossing
  for (const [x, z] of [
    [187, 92],
    [192, 89],
    [198, 86],
    [204, 82],
    [202, 77],
  ])
    b.prop('bush', x, z);
  // Pell's trail: a line of footprints in the sand drifts, one bare foot and one slipper (the trail that guides here).
  for (const [x, z, r] of [
    [189.5, 91, N],
    [190.5, 87.5, E], // the turn east out of the lane
    [195, 86.5, E],
    [200.5, 87, E],
    [203.5, 84, N],
    [203.5, 79, N],
    [203.5, 75.5, N], // on to the crossing
  ] as const)
    clue(x, z, r, 'prints');
  b.label('REAR LANE', 189.5, 93, 10, CREAM, N);
  // The line: ballast, the main rails and the loop siding. Wagons stand on both sides of the crossing.
  b.carve(188, 71, 214, 72, F.CONCRETE);
  b.rail(60, 72, 222, 72);
  b.rail(196, 68, 222, 68);
  b.prop('hopper', 188, 71, 4, 2, { color: RUST });
  b.prop('hopper', 192, 71, 3, 2, { color: 0x6a5a7a });
  // East of the crossing the line runs on to the loop siding: when the points go over, the goods wagon on the crossing
  // rolls one wagon length east and comes to rest on the low buffer sleepers at x 200-203 (what blocks there before and
  // after is the same low pile). The wagons west of it stay put, a clear gap behind the crossing so it rolls only east.
  b.prop('pallet', 200, 71, 4, 2, { color: 0x6a5a4a });
  b.prop('hopper', 206, 71, 2, 2, { color: 0x6a5a7a });
  const crossing = b.door(196, 71, 199, 72, 'barricade', 'FREIGHT WAGONS', { look: 'container' });
  b.label('DRIFTWOOD CROSSING', 197.5, 75, 14, GOLD, N);
  b.note(
    194,
    74,
    'Silk slipper',
    'A left slipper, silk, monogrammed G.P. Size 9. Sand inside. The right one is nowhere to be seen.',
  );
  b.note(
    199,
    74,
    'Phone',
    'Screen: "9:00 BOARD MEETING, Dreamwell HQ. Don\'t be late, Gideon." SNOOZE / DISMISS. Snoozed 14 times. 23 missed calls from "Board".',
  );
  clue(195.3, 74.5, WEST, 'slipper'); // beside the slipper's note
  clue(200.3, 74.5, S, 'phone'); // beside the phone's note
  b.pick('ammo', 191, 78);
  b.pick('medkit', 212, 79);
  b.lamp(193, 73.2);
  b.lamp(210, 73.2);
  b.lamp(203, 80.6);
  // The railway's platform board at the crossing: round the east end of the wagons to the signal box.
  b.waysign('board', 206, 75, E, { text: 'SIGNAL BOX' });
  // The far side: the road on from the crossing (to the scrapyard gate) and, fenced off from it, the signal box yard.
  b.carve(196, 59, 199, 70, F.ASPHALT);
  b.carve(183, 59, 195, 62, F.ASPHALT);
  b.carve(202, 59, 214, 70, F.DIRT);
  fence(200, 59, 201, 70, 2.2);
  // North of the crossing, where the road turns west to the scrapyard's gate.
  b.waysign('board', 198, 60, WEST, { face: S, text: 'AUTO SALVAGE' });
  // The signal box: the locking room below, the lever room up the outside stairs, long windows on the line.
  bldg(204, 62, 210, 67, 2 * STOREY);
  lay.zone('signal_box_ground', {
    x: 205,
    z: 63,
    w: 5,
    d: 4,
    floor: F.INTERIOR,
    dressing: 'industrial',
  });
  b.carve(207, 67, 207, 67, F.INTERIOR);
  b.prop('crate', 205, 63, 2, 1); // stores in the locking room
  b.fill(213, 64, 213, 66);
  b.walls(213, 64, 213, 66, WALL.FENCE, 1.2);
  b.stairs(211, 64, 212, 66, '-z');
  b.label('SIGNAL BOX', 211.5, 68.6, 9, CREAM, N);
  b.pick('ammo', 206, 69);
  b.level(1);
  b.fill(204, 62, 210, 67);
  lay.zone('signal_box_upper', {
    lv: 1,
    x: 205,
    z: 63,
    w: 5,
    d: 4,
    floor: F.WOOD,
    dressing: 'industrial',
  });
  b.carve(210, 63, 210, 63, F.WOOD);
  b.carve(211, 62, 212, 63, F.CONCRETE); // the landing at the top of the stairs
  const points = b.obj('lever', 206, 64, 'Throw the points in the signal box');
  // The lever frame along the north wall behind the points lever (two corner tiles no path uses).
  b.prop('counter', 205, 63, 2, 1, { look: 'leverframe' });
  b.label('POINTS: LOOP SIDING', 207, 65.5, 7, GOLD, N);
  b.note(
    209,
    66,
    'Signal box logbook',
    "2:55 a.m. The 2:10 coast freight through, on time. Extra on the tail: one lavender tanker, no number, waybill PILLOW POINT. Guard said don't write it down. Written down.",
    'book',
  );
  b.note(
    209,
    65,
    'Logbook, last page',
    "6:40 a.m. Fog coming in off the sea. Smells of lavender. First train's not till 7:50. Kettle's on. Just resting my eyes until the",
    'book',
  );
  b.lamp(208, 64.5);
  b.level(0);

  // ------------------------------------------------------------------
  // 7. Crumb & Daughter Auto Salvage (5.29)
  // ------------------------------------------------------------------
  // Flattened cars stacked three high make solid walls along narrow lanes (shotgun range). Bands, north to south: the
  // north lane (z 59-62), a stack band, the rail lane along the line (z 70-73), a stack band, the south lane (z 83-85)
  // and the south stacks with the office and the crusher. Route: east gate → north lane → cut N1 → rail lane (the crane)
  // → cut S1 → south lane (office, crusher) → cut S2 → rail lane → west gate. Every bonnet is open and every battery
  // tray empty: no car alarms here. Under-Beds lie under the bottom row of hulks.
  lay.zone('scrapyard', { x: 66, z: 59, w: 116, d: 34, floor: F.DIRT, dressing: 'industrial' });
  b.carve(182, 59, 182, 62, F.DIRT); // east gate (from the crossing road)
  b.carve(64, 70, 65, 73, F.DIRT); // west gate (the line, under Junction 12)
  stack(66, 59, 103, 62); // north lane only runs east of x 104
  stack(66, 63, 181, 69); // north stacks...
  b.carve(150, 63, 152, 69, F.DIRT); // ...cut N1
  b.carve(112, 63, 116, 66, F.DIRT); // ...a pocket off the north lane
  b.carve(126, 64, 137, 69, F.DIRT); // ...the crane yard, open to the rail lane
  stack(118, 70, 121, 73); // scrap spilled across the line
  stack(66, 74, 181, 82); // south stacks...
  b.carve(122, 74, 124, 82, F.DIRT); // ...cut S1
  b.carve(88, 74, 90, 82, F.DIRT); // ...cut S2
  b.carve(160, 74, 164, 78, F.DIRT); // ...a pocket off the rail lane stub
  stack(66, 83, 83, 92);
  stack(129, 83, 181, 92); // the south lane runs x 84-128
  stack(84, 86, 128, 92);
  // The yard office (the whiteboard) and the crusher, off the south lane.
  b.carve(94, 86, 100, 90, F.DIRT);
  b.prop('container', 95, 87, 3, 2, { color: 0x8a8a99 });
  b.deco('sign', 96.5, 86.98, {
    rot: N,
    y: 1.0,
    w: 1.5,
    h: 0.6,
    text: 'CRUSHER',
    color: 0xffffff,
    color2: 0xc8324b,
  }); // on the side the lane sees
  bldg(104, 86, 111, 91, 3.2);
  lay.zone('scrapyard_office', {
    x: 105,
    z: 87,
    w: 6,
    d: 4,
    floor: F.INTERIOR,
    area: 'office',
    dressing: 'office',
  });
  b.carve(107, 86, 108, 86, F.INTERIOR);
  b.prop('desk', 105, 87, 2, 1, { look: 'desk_kit', skin: 'office' });
  b.note(
    110,
    88,
    'Scrapyard whiteboard',
    "ALL BATTERIES PULLED FOR RECYCLING, so NO, the alarms will NOT go off, Kevin. Stacks are 3 high, don't climb them. Crane's for me only. Ma Crumb",
    'whiteboard',
  );
  b.pick('espresso', 105, 89);
  b.pick('medkit', 110, 90);
  b.pick('ammo', 106, 90);
  b.pick('shotgun', 109, 87);
  // The magnet crane: a steel tower, a ladder to its platform (storey 1) and another to the cab (storey 2).
  bldg(130, 65, 132, 67, 2 * STOREY);
  b.ladder(133, 66, '-x');
  b.level(1);
  b.carve(130, 65, 132, 67, F.CONCRETE);
  b.ladder(130, 66, '-x');
  b.level(2);
  b.carve(127, 65, 129, 67, F.CONCRETE);
  b.pick('rifle', 127, 65);
  b.pick('ammo', 128, 67);
  b.level(0);
  b.label('CRANE', 134.5, 68.6, 9, GOLD, S);
  // Bottom-row hulks along the lanes (their bonnets up); the Under-Beds' spots.
  for (const [x, z, w, d, face] of [
    [130, 62, 2, 1, '-z'],
    [165, 59, 2, 1, '+z'],
    [128, 73, 2, 1, '-z'],
    [160, 73, 2, 1, '-z'],
    [172, 70, 2, 1, '+z'],
    [100, 85, 2, 1, '-z'],
    [116, 85, 2, 1, '-z'],
    [100, 70, 2, 1, '+z'],
    [75, 73, 2, 1, '-z'],
  ] as const) {
    b.prop('car', x, z, w, d, { color: [RUST, 0x7a6a5a, 0x8a5a4a][(x + z) % 3] });
    b.hide(x, z, face);
  }
  b.prop('container', 140, 59, 4, 1, { color: RUST });
  b.prop('barrel', 113, 63);
  b.prop('crate', 176, 73);
  b.pick('ammo', 114, 65);
  b.pick('medkit', 116, 63);
  b.pick('firebomb', 163, 76);
  b.pick('ammo', 160, 75);
  b.pick('ammo', 135, 64);
  b.pick('autoshotgun', 110, 71);
  b.pick('ammo', 86, 84);
  b.pick('medkit', 70, 71);
  b.label('CRUMB & DAUGHTER AUTO SALVAGE', 172, 61, 12, GOLD, WEST);
  // Pell's trail through the yard: an empty HX-9 Pillow Mist bottle ("complimentary") on the track.
  clue(150, 71.5, WEST, 'bottle');
  // Ma Crumb's cream house paint on her own stacks to the office, then the Guard's gold stencils to the roadblock.
  b.waysign('plate', 150, 63, S, { wall: '-x', text: 'OFFICE', color: CRUMB }); // left into cut N1
  b.waysign('plate', 151, 73, WEST, { wall: '+z', text: 'OFFICE', color: CRUMB }); // right onto the rail lane
  b.waysign('plate', 122, 71, S, { wall: '-x', text: 'OFFICE', color: CRUMB }); // left into cut S1, not the crane yard
  b.waysign('plate', 124, 85, WEST, { wall: '+z', text: 'OFFICE', color: CRUMB }); // right onto the south lane
  b.waysign('plate', 88, 82, N, { wall: '-x', text: 'ROADBLOCK', color: 0xffd43b }); // right into cut S2
  b.waysign('plate', 89, 70, WEST, { wall: '-z', text: 'ROADBLOCK', color: 0xffd43b }); // left to the west gate
  for (const [x, z] of [
    [176, 60.6],
    [151, 70.4],
    [136, 72.6],
    [123, 83.2],
    [100, 83.2],
    [89, 73.4],
    [70, 70.4],
  ])
    b.lamp(x, z);
  b.density(66, 59, 181, 92, 1.2);

  // ------------------------------------------------------------------
  // 8. Junction 12: the Guard roadblock under the flyover (5.30, 5.30b)
  // ------------------------------------------------------------------
  // The railway runs on west under the interchange flyover (storey 1) into the Guard's yard: jersey barriers, sandbags,
  // the convoy (the No. 9 at its head, two olive trucks behind) facing north up the slip road, the roadblock's boom
  // across it, and the highways depot whose mess room is the safe room.
  lay.zone('j12_yard', { x: 10, z: 59, w: 54, d: 34, floor: F.ASPHALT, dressing: 'industrial' });
  b.paint(10, 70, 63, 73, F.CONCRETE);
  bldg(48, 80, 63, 92, 6); // the depot's salt barn
  bldg(37, 81, 47, 90, STOREY); // the depot office block
  lay.zone('j12_mess', { x: 38, z: 82, w: 9, d: 8, floor: F.SAFE, dressing: 'industrial' });
  const messIn = b.door(41, 81, 42, 81, 'shutter', 'MESS ROOM');
  const messOut = b.door(37, 85, 37, 86, 'shutter', 'MESS ROOM');
  const gateSwitch = b.obj('lever', 38, 84, 'Open the roadblock gate'); // by the yard door it opens
  b.prop('desk', 38, 89, 2, 1, { look: 'desk_kit', skin: 'office' });
  b.note(
    40,
    89,
    "Okafor's duty log",
    'J12 ROADBLOCK. 10:05 Arrived by the haul road. Coast post found asleep at the barrier, walking for the beach. 10:10 Coffee now mandatory. Nobody rests their eyes. Waiting on the No. 9. Sgt. Okafor',
    'book',
  );
  b.pick('rifle', 43, 82);
  b.pick('stargazer', 44, 82);
  b.pick('autoshotgun', 45, 82);
  b.pick('smg', 46, 82);
  b.pick('ammo', 46, 85);
  b.pick('ammo', 46, 86);
  b.pick('medkit', 46, 88);
  b.pick('medkit', 46, 89);
  b.pick('espresso', 44, 89);
  b.pick('firebomb', 43, 89);
  b.label('MESS ROOM', 42.5, 79.4, 10, OLIVE, N);
  // The convoy's lane (kept clear a tile either side of its track) and the boom across the slip road.
  const roadGate = b.door(26, 58, 34, 58, 'boom', 'ROADBLOCK');
  b.label('ROADBLOCK', 30.5, 61, 14, OLIVE, N);
  b.label('JUNCTION 12', 30.5, 64, 16, CREAM, N);
  clue(36.7, 60.3, E, 'belt', 1.3); // the silk belt of his dressing gown, snagged on the wire
  // Jersey barriers along the road edge, the roadblock's line under wire; sandbags at the gate and round the yard.
  for (const [x, z, w, d, look] of [
    [25, 61, 1, 3, 'sandbags'],
    [35, 61, 1, 3, 'sandbags'],
    [25, 92, 1, 1, ''],
    [12, 60, 10, 1, 'wire'],
    [37, 60, 18, 1, 'wire'],
    [22, 76, 1, 4, 'sandbags'],
    [35, 70, 1, 3, 'sandbags'],
  ] as const)
    b.prop('barrier', x, z, w, d, look ? { look } : {});
  for (const [x, z] of [
    [14, 64],
    [16, 86],
    [20, 90],
    [56, 76],
    [12, 80],
  ])
    b.prop('crate', x, z, 1, 1, { color: ARMY }); // Guard stores
  b.prop('tent', 13, 83, 3, 2, { color: 0x7a8a52 });
  b.prop('truck', 15, 66, 2, 4, { color: ARMY }); // a Guard truck with no driver
  // The interchange flyover (storey 1) over the line, its maintenance stairs down into the yard: shade, and a perch.
  for (const x of [18, 42]) for (const z of [66, 76]) b.prop('pillar', x, z);
  b.fill(53, 76, 53, 78);
  b.fill(56, 76, 56, 78);
  b.walls(53, 76, 56, 78, WALL.BUILDING, 1.2);
  b.stairs(54, 76, 55, 78, '-z');
  lay.elevatedDeck({
    id: 'j12_flyover',
    x0: 10,
    z0: 67,
    x1: 63,
    z1: 75,
    lv: 1,
    floor: F.ASPHALT,
    openSides: ['south'],
    pillars: false,
    cover: false,
    lamps: false,
  });
  b.level(1);
  b.label('JUNCTION 12', 36, 71, 18, CREAM, E);
  b.pick('ammo', 12, 70);
  b.pick('rifle', 24, 74);
  b.pick('medkit', 60, 68);
  b.lamp(20, 67.4);
  b.lamp(44, 74.6);
  b.level(0);
  b.pick('ammo', 58, 66);
  b.pick('medkit', 58, 77);
  for (const [x, z] of [
    [58, 70.4],
    [36, 78.6],
    [26, 66],
    [34, 88],
    [12, 72],
  ])
    b.lamp(x, z);
  // Okafor's section's olive stencils on the depot: on the salt barn as the team comes in under the flyover, and on the
  // office block two tiles from the mess room door.
  b.waysign('plate', 58, 79, WEST, { wall: '+z', text: 'MESS ROOM', color: ARMY });
  b.waysign('spray', 44, 80, WEST, { wall: '+z', text: 'MESS ROOM', color: ARMY });
  b.density(10, 59, 63, 92, 0.3);

  // ------------------------------------------------------------------
  // 9. The Junction 12 slip road, Route 9 and the weigh station (5.31, 5.32)
  // ------------------------------------------------------------------
  // The convoy's track: up the slip road, east along Route 9 between the dunes (about 190 tiles), into the weigh lane
  // round the jackknifed lorry, and onto the scale. Car alarms line the verges, never the convoy's own lane (z 33-35).
  // The north dunes' fence runs along the verge; its hole opposite the weigh lane's mouth is the boardwalk's start.
  const R9 = DX + 97; // Route 9's east end, at the lorry
  b.carve(20, 16, R9, 29, F.DIRT); // north dunes
  b.carve(20, 40, DX + 90, 53, F.DIRT); // south dunes
  b.carve(20, 30, R9, 39, F.ASPHALT); // Route 9
  b.roadMarking({ kind: 'median', lv: 0, x0: 22, z0: 35, x1: R9 - 2, z1: 35, axis: 'x' });
  b.paint(20, 30, R9, 30, F.SIDEWALK);
  b.paint(20, 39, R9, 39, F.SIDEWALK);
  b.carve(26, 40, 34, 57, F.ASPHALT); // the J12 slip road
  b.carve(DX + 93, 40, DX + 96, 42, F.ASPHALT); // the turn into the weigh lane
  for (const [x, z] of [
    [24, 20],
    [33, 24],
    [45, 18],
    [52, 25],
    [66, 19],
    [79, 23],
    [88, 17],
    [104, 21],
    [118, 26],
    [131, 18],
    [146, 23],
    [161, 19],
    [174, 25],
    [40, 50],
    [56, 46],
    [70, 51],
    [84, 45],
    [102, 49],
    [117, 44],
    [133, 51],
    [149, 46],
    [165, 50],
    [178, 44],
  ])
    b.prop(hash2(x, z) < 0.5 ? 'bush' : 'rock', x, z);
  for (const [x0, z0, x1, z1] of [
    [58, 16, 61, 19],
    [22, 44, 24, 47],
    [74, 41, 76, 43],
    [88, 25, 90, 27],
    [110, 16, 113, 19],
    [124, 46, 127, 49],
    [139, 24, 141, 27],
    [156, 41, 158, 43],
    [168, 16, 171, 18],
    [176, 47, 178, 50],
  ] as const) {
    b.fill(x0, z0, x1, z1);
    b.walls(x0, z0, x1, z1, WALL.HEDGE, 3.4);
  }
  b.alarmCar(40, 28, 2, 1, { color: CARS[1] });
  b.alarmCar(58, 40, 2, 1, { color: CARS[5] });
  b.alarmCar(76, 28, 2, 1, { color: CARS[3] });
  b.alarmCar(88, 40, 2, 1, { color: CARS[0] });
  b.alarmCar(106, 28, 2, 1, { color: CARS[6] });
  b.alarmCar(124, 40, 2, 1, { color: CARS[2] });
  b.alarmCar(142, 28, 2, 1, { color: CARS[7] });
  b.alarmCar(160, 40, 2, 1, { color: CARS[4] });
  b.alarmCar(178, 28, 2, 1, { color: CARS[1] });
  for (const [x, z, k] of [
    [22, 31, 2],
    [38, 37, 6],
    [48, 31, 4],
    [64, 37, 0],
    [72, 31, 7],
    [84, 37, 1],
    [98, 31, 3],
    [114, 37, 5],
    [130, 31, 0],
    [150, 37, 6],
    [166, 31, 2],
    [184, 37, 4],
    [DX + 90, 31, 7],
  ] as const)
    car(x, z, 2, 1, k);
  // The jackknifed lorry closes the main carriageway east of the weigh lane's turn.
  b.prop('truck', DX + 98, 30, 2, 6, { color: 0xe8e3f0 });
  b.prop('container', DX + 98, 36, 2, 4, { color: 0xc8324b });
  // Route 9 escort highway wrecks paired with 4 smooth cosine convoy S-weaves (breaks 346 m into blocks <= 76 m;
  // convoy runs z=34.5 (z=33..35 clear) between weaves and z=37.0 (z=36..38 clear) around north wrecks z=31..35).
  for (const [x0, x1] of [
    [50, 68],
    [87, 105],
    [124, 142],
    [160, 178],
  ]) {
    b.clearPropsIn(x0, 36, x1, 38, 0, (p) => p.type === 'car');
  }
  for (const x of [58, 95, 132, 168]) {
    b.prop('van', x, 31, 1, 3, { rot: S, look: 'van_kit', skin: x % 2 ? 'dreamwell' : 'delivery' });
    b.prop('crate', x, 34, 1, 1);
    b.prop('crate', x, 35, 1, 1);
  }
  for (const x of [40, 77, 114, 154]) {
    b.prop('van', x, 36, 1, 3, { rot: N, look: 'van_kit', skin: x % 4 === 0 ? 'police' : 'ambulance' });
  }
  b.label('ROUTE 9', 60, 34.5, 26, CREAM, E);
  b.label('ROUTE 9', 140, 34.5, 26, CREAM, E);
  b.pick('ammo', 34, 41);
  b.pick('medkit', 26, 41);
  b.pick('ammo', 62, 29);
  b.pick('ammo', 112, 29);
  b.pick('medkit', 152, 40);
  b.pick('ammo', DX + 85, 30);
  for (let x = 24; x <= DX + 88; x += 16) b.lamp(x, 29.6);
  // One clean Snoozle board in the north dunes: past the ridge nobody has graffitied them.
  b.prop('billboard', 100, 27, 3, 1, { rot: S });
  b.density(20, 16, R9, 53, 1.3); // sleepers coming down off the dunes
  // The north dunes' fence along the verge, and its hole opposite the weigh lane: the toll staff's boardwalk.
  fence(120, 29, R9, 29, 1.3);
  b.carve(DX + 94, 29, DX + 95, 29, F.SIDEWALK); // the boardwalk's start (an outdoor floor: F.WOOD is indoor, roofed)
  b.label('BOARDWALK', DX + 94.5, 31.4, 10, GOLD, N);
  b.deco('sign', DX + 96.5, 28.6, {
    y: 1.4,
    w: 2.4,
    h: 0.8,
    text: 'BOARDWALK',
    color: 0xffffff,
    color2: 0x2b8a3e,
    rot: S,
  });
  b.lamp(DX + 96.4, 28.4);
  // The toll authority's road signs: out of the weigh lane's west end and back across Route 9 (4 m outside the convoy's
  // turn), then at the hole in the fence beside the plate and the lamp.
  b.waysign('road', DX + 95, 47, N, { face: E, text: 'BOARDWALK', color: HWY });
  b.waysign('road', DX + 95, 31, N, { text: 'BOARDWALK', color: HWY });
  b.note(
    DX + 96,
    27,
    'Boardwalk sign',
    'COUNTY LINE TOLLS. Staff path through the dunes. Keep to the boardwalk. Mind the terns. No napping in the dunes (yes, even on breaks).',
  );
  // A hole in the south dunes' fence onto the weigh lane: another way in for the weigh station's crowd.
  fence(DX + 91, 40, DX + 92, 53, 2.2);
  b.carve(DX + 91, 47, DX + 92, 48, F.DIRT);
  // The weigh station: a fenced lane with the platform scale, the office (its roof the perch, a ladder at the back)
  // and the exit gate that only opens when the scale reads zero.
  b.carve(DX + 93, 43, DX + 140, 49, F.ASPHALT);
  fence(DX + 97, 40, DX + 140, 42, 2.4); // between the weigh lane and the main carriageway
  b.paint(DX + 117, 45, DX + 124, 47, F.CONCRETE);
  b.label('SCALE', DX + 120.5, 44.2, 12, GOLD, E);
  b.label('WEIGH STATION', DX + 104, 46, 16, CREAM, E);
  b.carve(DX + 104, 50, DX + 118, 55, F.DIRT);
  bldg(DX + 108, 50, DX + 114, 53, STOREY);
  lay.zone('weigh_office', {
    x: DX + 109,
    z: 51,
    w: 5,
    d: 2,
    floor: F.INTERIOR,
    area: 'office',
    dressing: 'office',
  });
  b.carve(DX + 111, 50, DX + 111, 50, F.INTERIOR);
  b.prop('desk', DX + 109, 51, 2, 1, { look: 'desk_kit', skin: 'office' });
  b.deco('lightbox', DX + 111.5, 49.9, {
    y: 2.7,
    w: 4,
    h: 0.8,
    text: 'OVERWEIGHT',
    color: 0xffffff,
    color2: 0xe03131,
    rot: N,
  });
  b.ladder(DX + 111, 54, '-z');
  b.label('LADDER', DX + 111.5, 55.6, 7, CREAM, N);
  b.pick('medkit', DX + 113, 52);
  b.pick('ammo', DX + 105, 54);
  b.level(1);
  b.carve(DX + 108, 50, DX + 114, 53, F.CONCRETE);
  b.pick('ammo', DX + 108, 50);
  b.level(0);
  const weighExit = b.door(DX + 141, 43, DX + 141, 49, 'boom', 'WEIGH STATION EXIT');
  // A lit board on two posts over the lane just inside the boom, facing the scale (no wider than 2.5: a third post
  // would stand in the convoy's lane).
  b.deco('lightbox', DX + 140.9, 46.5, {
    rot: WEST,
    y: 3.4,
    w: 2.5,
    h: 0.9,
    text: 'ZERO TO EXIT',
    color: 0xffd43b,
    color2: 0x2b2540,
  });
  b.label('ZERO TO EXIT', DX + 138, 46, 10, GOLD, E);
  for (const [x, z] of [
    [DX + 100, 49.4],
    [DX + 116, 42.6],
    [DX + 130, 49.4],
    [DX + 138, 42.6],
  ])
    b.lamp(x, z);

  // ------------------------------------------------------------------
  // 10. The dunes: the toll staff's boardwalk (5.33)
  // ------------------------------------------------------------------
  // From the fence hole the boardwalk (pale boards on an open-air floor, 3 tiles wide) runs north through the dunes,
  // then winds east between grassy dune crests over head height (under 3 m, so they draw as marram, not trees): short
  // sightlines, sandy hollows where sleepers come over from the shore side, the plaza's
  // canopy showing ahead. It comes out in the toll staff car park behind the toll office.
  //
  //      x DX+93    DX+110      DX+134      DX+158      DX+185   DX+201
  //   1  #####################################################|staff|
  //   2  ###############|=========|##########|=========|=======>|  car |
  //   5  |=============|##########|=========|##########|########| park |
  //   8  |v|  (from the hole at z 29)                           |  [back door]
  const BW = [DX + 90, 0, DX + 184, 11] as const;
  for (let z = BW[1]; z <= BW[3]; z++)
    for (let x = BW[0]; x <= BW[2]; x++) b.walls(x, z, x, z, WALL.HEDGE, 2.6); // one height: see SCRUB in section 12
  for (const [x0, z0, x1, z1] of [
    [DX + 93, 8, DX + 95, 28], // north from the hole
    [DX + 93, 5, DX + 112, 7],
    [DX + 110, 2, DX + 112, 7],
    [DX + 110, 2, DX + 136, 4],
    [DX + 134, 2, DX + 136, 7],
    [DX + 134, 5, DX + 160, 7],
    [DX + 158, 2, DX + 160, 7],
    [DX + 158, 2, DX + 184, 4],
  ] as const)
    b.carve(x0, z0, x1, z1, F.SIDEWALK); // pale boards (F.WOOD would roof it over as a corridor)
  // Sandy hollows off the planks, on the shore side and between the crests.
  for (const [x0, z0, x1, z1] of [
    [DX + 99, 2, DX + 103, 4],
    [DX + 118, 5, DX + 122, 6],
    [DX + 143, 2, DX + 148, 4],
    [DX + 166, 5, DX + 170, 7],
    [DX + 89, 12, DX + 92, 15],
  ] as const)
    b.carve(x0, z0, x1, z1, F.DIRT);
  for (const [x, z] of [
    [DX + 101, 3],
    [DX + 145, 3],
    [DX + 168, 6],
  ])
    b.prop('bush', x, z);
  b.label('TOLL STAFF PATH', DX + 94, 14, 9, CREAM, N);
  b.label('MIND THE TERNS', DX + 123, 3, 8, CREAM, E);
  // The terns (pigeons stand in): small grey birds in a row on the planks.
  b.deco('critters', DX + 123, 4.6, { text: 'pigeon' });
  b.deco('critters', DX + 147, 6.4, { text: 'pigeon' });
  b.pick('ammo', DX + 120, 5);
  b.pick('medkit', DX + 147, 2);
  b.pick('ammo', DX + 169, 7);
  b.pick('espresso', DX + 101, 2);
  for (const [x, z] of [
    [DX + 95.6, 9],
    [DX + 111, 1.6],
    [DX + 135, 7.6],
    [DX + 159, 1.6],
    [DX + 183, 4.6],
  ])
    b.lamp(x, z);

  // ------------------------------------------------------------------
  // 11. The toll plaza at the county line (5.34 – 5.36, the Big Hold On)
  // ------------------------------------------------------------------
  // West to east: the main carriageway (lane A) and the weigh station's exit road (lane B) merge into the plaza; the
  // eight booths in a row across it (north 1-4, south 5-8, the drum cage between 4 and 5); 26 m of open apron; the
  // fuel island under its canopy, the Popcorn Gatling's nest at its west edge with the convoy (parked there when the
  // weigh-in is done: the two Guard trucks, then the No. 9 at the front) at its back, the pump by the bus door, the
  // supply stand off its south-west corner; the toll office on the island's north side, its back door on the staff car
  // park; the emergency turnaround (lane C) behind the gun, fed from the far carriageway east of the staff car park;
  // the maintenance yard's drums beside it; the county line.
  //
  //     x DX+159   DX+172 DX+176        DX+187  DX+190     DX+200 DX+205 DX+210  DX+217
  //   1  ~~boardwalk~~~~~~~~~~~~~~~~~~~>[ staff car park ] CCCCCCCCCCCCCCCCC     far carriageway (lane C zone)
  //   9 ..................  ......   [TOLL OFFICE: front|break]     |t|
  //  12 AAA....  1 ##                 ..................   (back door north)   |t|      1-4 north booths
  //  24 AAA....  4 ##        apron           ......                            |t|
  //  29 AAA....  cage<            G@[truck][truck][No. 9 ]   ====== [yard]      G gun facing -x
  //  35 =====    5 ##           $$$  ~drum bay * ~                    $$         * pump; $ drums
  //  43 BBBBBB|E 6 ##                                                          |   E: weigh exit
  //  52 BBBBBB   8 ##
  b.carve(DX + 100, 12, DX + 158, 39, F.ASPHALT); // the main carriageway (lane A)
  b.carve(DX + 141, 40, DX + 158, 52, F.ASPHALT); // the exit road (lane B) and the merge
  b.carve(DX + 159, 9, DX + 217, 52, F.ASPHALT); // the plaza
  for (const [x, z, k] of [
    [108, 14, 0],
    [116, 33, 3],
    [124, 20, 5],
    [132, 36, 1],
    [140, 15, 6],
    [146, 27, 2],
    [112, 26, 7],
    [150, 46, 4],
    [146, 50, 0],
  ] as const)
    car(DX + x, z, 2, 1, k);
  b.prop('truck', DX + 128, 28, 4, 2, { color: 0xe8e3f0 });
  b.prop('van', DX + 104, 22, 2, 1, { look: 'van_kit', skin: 'delivery' });
  // Staggered Lane A highway-jam pile-ups across 3 offset columns (breaks 236 m east-west & 82-88 m north-south apron lanes; >= 3-tile zombie gaps)
  for (const [ox, z0, z1] of [
    [120, 12, 22],
    [120, 26, 36],
    [136, 18, 28],
    [136, 32, 39],
    [152, 12, 19],
    [152, 23, 33],
    [152, 37, 45],
    [156, 46, 52],
  ] as const) {
    for (let z = z0; z <= z1; z++) b.prop('crate', DX + ox, z, 1, 1);
  }
  // Horizontal jam rows in Lane A & south apron flanks breaking the 82-88 m north-south runs off the gun-to-booths line
  for (let ox = 141; ox <= 168; ox++) if (ox % 5 !== 0) b.prop('crate', DX + ox, 30, 1, 1);
  b.prop('van', DX + 145, 30, 3, 1, { rot: E, look: 'van_kit', skin: 'delivery' });
  b.prop('van', DX + 160, 30, 3, 1, { rot: WEST, look: 'van_kit', skin: 'police' });
  b.prop('van', DX + 180, 42, 3, 1, { rot: E, look: 'van_kit', skin: 'ambulance' });
  b.prop('crate', DX + 183, 42, 1, 1);
  b.prop('crate', DX + 184, 42, 1, 1);
  // Staggered south-apron cover south of the fuel island (z=37..52, well off the z=26..36 island & gun arc)
  b.prop('crate', DX + 166, 22, 1, 1);
  b.prop('crate', DX + 166, 23, 1, 1);
  b.prop('crate', DX + 180, 37, 1, 1);
  b.prop('crate', DX + 180, 38, 1, 1);
  b.prop('crate', DX + 180, 41, 1, 1);
  b.prop('crate', DX + 192, 39, 1, 1);
  b.prop('crate', DX + 192, 40, 1, 1);
  b.prop('crate', DX + 192, 43, 1, 1);
  b.prop('crate', DX + 192, 44, 1, 1);
  for (let z = 45; z <= 48; z++) b.prop('crate', DX + 190, z, 1, 1);
  for (let z = 49; z <= 52; z++) b.prop('crate', DX + 195, z, 1, 1);
  // Weigh-lane shoulder bollards outside the convoy's z=45..47 track (breaks the two 96 m shoulders z=43..44 & 48..49)
  b.prop('crate', DX + 112, 43, 1, 1);
  b.prop('crate', DX + 112, 44, 1, 1);
  b.prop('crate', DX + 115, 48, 1, 1);
  b.prop('crate', DX + 115, 49, 1, 1);
  b.label('ROUTE 9', DX + 130, 24, 22, CREAM, E);
  // The booths, each on its kerbed island: a low kerb (cover) either side of a booth.
  const booths = [12, 16, 20, 24, 35, 39, 43, 47];
  booths.forEach((z, k) => {
    b.fill(DX + 169, z, DX + 176, z + 1);
    b.walls(DX + 169, z, DX + 176, z + 1, WALL.BUILDING, 0.5);
    bldg(DX + 172, z, DX + 173, z + 1, 3);
    b.label(String(k + 1), DX + 170, z + 1, 9, k < 4 ? TEAL : GOLD, E);
  });
  b.label('NORTH BOOTHS', DX + 166, 18.5, 14, TEAL, E);
  b.label('SOUTH BOOTHS', DX + 166, 41.5, 14, GOLD, E);
  b.deco('lightbox', DX + 172.5, 11.4, {
    y: 3.2,
    w: 6,
    h: 1,
    text: 'NORTH BOOTHS',
    color: 0x0b3d2e,
    color2: 0x63e6be,
    rot: E,
  });
  b.deco('lightbox', DX + 172.5, 50.6, {
    y: 3.2,
    w: 6,
    h: 1,
    text: 'SOUTH BOOTHS',
    color: 0x3d2e0b,
    color2: 0xffd43b,
    rot: E,
  });
  // The booth cage between booths 4 and 5: a fenced cage of fuel drums, open toward the nest.
  fence(DX + 172, 28, DX + 174, 32, 2);
  b.carve(DX + 173, 29, DX + 173, 31, F.CONCRETE);
  b.carve(DX + 174, 30, DX + 174, 30, F.CONCRETE);
  b.item('drum', 'tollfuel', DX + 173, 29, 'fuel drum');
  b.item('drum', 'tollfuel', DX + 173, 31, 'fuel drum');
  b.label('FUEL DRUMS', DX + 177, 30.5, 18, GOLD, E);
  // Lit over the cage's mouth, facing the nest: readable from the gun in two seconds.
  b.deco('lightbox', DX + 175.1, 30.5, {
    rot: E,
    y: 2.2,
    w: 2.5,
    h: 0.8,
    text: 'FUEL DRUMS',
    color: 0x3d2e0b,
    color2: 0xffd43b,
  });
  b.lamp(DX + 175.4, 30.5);
  // The apron: open, low cover only, off the lines from the nest to the booth rows.
  b.prop('car', DX + 181, 11, 2, 1, { color: CARS[1] });
  b.prop('car', DX + 178, 48, 2, 1, { color: CARS[5] });
  b.prop('barrier', DX + 185, 26, 1, 2, { look: 'sandbags' });
  b.prop('barrier', DX + 185, 33, 1, 2, { look: 'sandbags' });
  // The fuel island under its canopy. The convoy itself pulls up along it when the weigh-in is done (the 5.32 park,
  // below): the No. 9 at the front (east), its door side to the pump, the two Guard trucks behind it, the rear truck
  // right at the back of the gun's nest. Its footprint (z 28-30, x DX+188 to DX+202) is kept clear of props.
  b.paint(DX + 187, 26, DX + 204, 36, F.CONCRETE);
  b.mount('minigun', DX + 187, 29, '-x');
  for (const [x, z] of [
    [189, 26],
    [189, 35],
    [204, 26],
    [204, 36],
  ])
    b.prop('pillar', DX + x, z);
  b.deco('canopy', DX + 188.5, 25.5, { x1: DX + 205, z1: 37, y: 5.4, color: 0x2f7fd6 });
  b.deco('lightbox', DX + 196, 25.4, {
    y: 4.1,
    w: 9,
    h: 1,
    text: 'LAST FUEL BEFORE PILLOW POINT',
    color: 0xffffff,
    color2: 0x2f7fd6,
    rot: N,
  });
  const pump = b.obj('gen', DX + 195, 33, 'Fill up the convoy', 'pump'); // 4 tiles from the No. 9's door
  // Supply stand by the pump (within 6 tiles: never thinned): a medkit each, ammo, a firebomb, a rattle and two
  // Espressos for the drum runners.
  // It stands off the island's south-west corner, clear of the pump's and the gun's prompts and of the drum bay; the
  // step's stand (`at`) is beside it, so the hold's own ammo-and-plaster cache lands here too and not at the pump.
  for (const [x, z] of [
    [184, 38],
    [185, 38],
    [184, 39],
    [185, 39],
  ])
    b.pick('medkit', DX + x, z);
  b.pick('ammo', DX + 186, 38);
  b.pick('ammo', DX + 186, 39);
  b.pick('firebomb', DX + 187, 38);
  b.pick('rattle', DX + 187, 39);
  b.pick('espresso', DX + 183, 38);
  b.pick('espresso', DX + 183, 39);
  b.label('SUPPLY STAND', DX + 185, 40.6, 8, CREAM, E);
  const fuelBay = R(DX + 191, 33, DX + 196, 36);
  // The toll office: the front room off the plaza, the break room (checkpoint safe room) behind it, entered by its back
  // door from the staff car park; the plaza door between the two.
  bldg(DX + 185, 12, DX + 201, 21, STOREY);
  const tollFront = lay.zone('toll_office_front', {
    x: DX + 186,
    z: 13,
    w: 5,
    d: 8,
    floor: F.INTERIOR,
    area: 'office',
    dressing: 'office',
  });
  b.carve(DX + 185, 17, DX + 185, 18, F.INTERIOR);
  lay.zone('toll_break_room', {
    x: DX + 192,
    z: 13,
    w: 9,
    d: 8,
    floor: F.SAFE,
    area: 'diner',
    dressing: 'diner',
  });
  const backDoor = b.door(DX + 196, 12, DX + 197, 12, 'shutter', 'TOLL OFFICE');
  const plazaDoor = b.door(DX + 191, 17, DX + 191, 18, 'shutter', 'PLAZA DOOR');
  const plazaSwitch = b.obj('terminal', DX + 192, 15, 'Open the plaza door');
  b.prop('counter', DX + 198, 20, 2, 1, { look: 'counter_kit', skin: 'diner' });
  b.prop('shelf', DX + 186, 13, 2, 1);
  lay.furnish(tollFront, 'office', { applyStyle: false, lamps: false, seed: 55 });
  b.note(
    DX + 197,
    20,
    'Booth 4 log',
    '10:40 a.m. Pedestrian through lane 4. Silk pyjamas, one slipper, briefcase. Wouldn\'t stop. Kept saying "apologies, running late". Walked on east toward Pillow Point.',
    'book',
  );
  b.pick('rifle', DX + 192, 13);
  b.pick('smg', DX + 193, 13);
  b.pick('shotgun', DX + 194, 13);
  b.pick('autoshotgun', DX + 199, 13);
  b.pick('launcher', DX + 200, 13);
  b.pick('ammo', DX + 200, 17);
  b.pick('ammo', DX + 200, 18);
  b.pick('medkit', DX + 192, 20);
  b.pick('medkit', DX + 193, 20);
  b.pick('espresso', DX + 194, 20);
  b.pick('espresso', DX + 195, 13);
  b.pick('ammo', DX + 188, 16);
  b.pick('plaster', DX + 189, 20);
  b.label('TOLL OFFICE', DX + 187.5, 22.6, 12, CREAM, E);
  // The staff car park behind the office: a handful of staff cars, one alarmed, an Under-Bed under another.
  lay.zone('staff_carpark', {
    x: DX + 185,
    z: 1,
    w: 17,
    d: 11,
    floor: F.ASPHALT,
    dressing: 'garage',
  });
  fence(DX + 184, 8, DX + 184, 11, 2.2); // from the plaza's north strip
  fence(DX + 202, 1, DX + 202, 8, 2.2); // from the far carriageway
  b.alarmCar(DX + 188, 3, 2, 1, { color: CARS[6] });
  car(DX + 192, 9, 2, 1, 3);
  b.hide(DX + 192, 9, '-z');
  car(DX + 199, 3, 2, 1, 5);
  car(DX + 199, 8, 1, 2, 1);
  b.label('STAFF CAR PARK', DX + 193, 5, 10, CREAM, E);
  b.label('TOLL OFFICE', DX + 196.5, 10.4, 9, RED, N);
  b.lamp(DX + 195, 10.6);
  b.waysign('road', DX + 195, 8, S, { face: WEST, text: 'TOLL OFFICE', color: HWY }); // the back door, to the right
  // Lane C: the far carriageway east of the staff car park and the emergency turnaround through the central reservation.
  b.carve(DX + 203, 2, DX + 222, 7, F.ASPHALT);
  b.fill(DX + 202, 9, DX + 204, 22);
  b.walls(DX + 202, 9, DX + 204, 22, WALL.BUILDING, 1.1);
  b.fill(DX + 209, 9, DX + 217, 22);
  b.carve(DX + 205, 8, DX + 208, 22, F.ASPHALT);
  const turnGate = b.door(DX + 205, 23, DX + 208, 23, 'fence', 'EMERGENCY TURNAROUND');
  b.label('EMERGENCY VEHICLES ONLY', DX + 206.5, 25, 9, RED, E);
  // Signed and lit on the garage wall beside the gate's east post, facing the island: the lane the gun cannot see.
  b.deco('lightbox', DX + 211.5, 23.02, {
    rot: S,
    y: 2.4,
    w: 2.5,
    h: 0.8,
    text: 'EMERGENCY VEHICLES ONLY',
    color: 0xffffff,
    color2: 0xe03131,
  });
  b.lamp(DX + 204.6, 24);
  b.lamp(DX + 209.4, 12);
  // The maintenance yard beside the turnaround: the second drum store, outside every arc.
  fence(DX + 210, 24, DX + 216, 30, 1.8);
  b.carve(DX + 211, 25, DX + 215, 29, F.CONCRETE);
  b.carve(DX + 210, 26, DX + 210, 27, F.CONCRETE);
  b.item('drum', 'tollfuel', DX + 214, 26, 'fuel drum');
  b.item('drum', 'tollfuel', DX + 214, 28, 'fuel drum');
  b.label('FUEL DRUMS', DX + 212.5, 31.2, 10, RED, E);
  // The second store, smaller and red, on the yard's fence by its gate.
  b.deco('sign', DX + 209.98, 28.5, {
    rot: WEST,
    y: 0.9,
    w: 1,
    h: 0.5,
    text: 'FUEL DRUMS',
    color: 0xffffff,
    color2: 0xe03131,
  });
  b.lamp(DX + 212.5, 27);
  // The county-line boom: the bus's way out, nothing more; a finish line over the bus's lane to drive through.
  b.prop('barrier', DX + 217, 23, 1, 30);
  b.deco('lightbox', DX + 216.9, 29.5, {
    rot: WEST,
    y: 3.4,
    w: 2.5,
    h: 0.9,
    text: 'COUNTY LINE',
    color: 0xffffff,
    color2: 0x1f5fae,
  });
  b.label('COUNTY LINE', DX + 214, 40, 12, CREAM, E);
  b.label('TOLL PLAZA', DX + 182, 46, 18, GOLD, E);
  for (const [x, z] of [
    [160, 10],
    [160, 51],
    [178, 22],
    [178, 38],
    [186, 24],
    [186, 37],
    [200, 36.6],
    [210, 40],
  ])
    b.lamp(DX + x, z);
  // Out of the office's front room onto the plaza: the island is to the left.
  b.waysign('road', DX + 183, 20, S, { face: E, text: 'PUMPS', color: HWY });
  // The arena brings its own crowd: nobody asleep on the plaza, the staff car park or the far carriageway.
  b.density(DX + 159, 0, DX + 222, 53, 0);
  b.density(DX + 100, 12, DX + 158, 39, 0.6);
  b.density(DX + 89, 0, DX + 184, 28, 1.4); // the dunes

  // ------------------------------------------------------------------
  // 12. The land edges: low country, not a wall of rock
  // ------------------------------------------------------------------
  // Wherever the route looks out at the map's edge, the untouched woods become dune grass and scrub (low hedge,
  // see-over) in front of a treeline along the edge itself, with a few far farm sheds and houses, and fences round the
  // car park. The wooded hills between the bands stay as they are.
  const isRock = (x: number, z: number) => {
    const i = z * W + x;
    return (
      b.floor[i] === F.NONE && !b.propCell[i] && b.wallKind[i] === WALL.HEDGE && b.wallH[i] >= WILD
    );
  };
  // Scrub is one height throughout. Where a hedge stands taller than the hedge or rock next to it, arch.ts draws the
  // step as a short face and puts its sprig stroke (0.5 m to about 1.5 m up the face, client/src/arch.ts, the
  // `WALL.HEDGE` branch of the wall faces) on it unclipped, so it stands up to 1.5 m clear of the top as a dark green
  // box: across the hairpins' view of the Forty Winks signs, it covered their letters.
  const SCRUB = 1.4;
  /** Re-dress the untouched woods in a rect: `edge` tiles along the given side stay a treeline, the rest becomes scrub. */
  const country = (
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    edge: 'n' | 'e' | 'w',
    depth: number,
  ) => {
    for (let z = z0; z <= z1; z++)
      for (let x = x0; x <= x1; x++) {
        if (!isRock(x, z)) continue;
        const bank = edge === 'n' ? z < depth : edge === 'e' ? x > W - 1 - depth : x < depth;
        if (bank) b.walls(x, z, x, z, WALL.HEDGE, 7.5);
        else b.walls(x, z, x, z, WALL.HEDGE, SCRUB);
      }
  };
  country(0, 0, W - 1, 15, 'n', 3); // behind Route 9's north dunes, the boardwalk and the jam
  country(0, 16, 19, 53, 'w', 3); // west of Route 9's dunes
  country(DX + 98, 16, DX + 99, 29, 'n', 0); // between the dunes and the main carriageway
  country(DX + 218, 2, W - 1, 52, 'e', 2); // past the county line
  country(215, 53, W - 1, 95, 'e', 3); // east of the weigh station, the crossing and the signal box
  country(194, 81, W - 1, 137, 'e', 3); // east of the rear lane, the car park and the rockfall
  country(61, 93, 117, 122, 'e', 0); // the hill between the hairpins and the motel: low scrub, the roadside signs over it
  country(10, 119, 69, 128, 'e', 0); // below the bottom leg: the coast road and the sea in view
  for (let z = 56; z <= 95; z++)
    for (let x = 0; x <= 9; x++) if (isRock(x, z)) b.walls(x, z, x, z, WALL.HEDGE, 7); // the interchange embankment's trees
  // Woods beside a storey-1 floor (the top hairpin, bend W1) must stand over 3 m above it to draw as trees: shorter,
  // arch.ts draws the stretch above the floor as a flat green wall, a slab standing in the treeline from below.
  for (let z = 1; z < H - 1; z++)
    for (let x = 1; x < W - 1; x++) {
      const i = z * W + x;
      if (b.floor[i] !== F.NONE || b.wallKind[i] !== WALL.HEDGE) continue;
      if (b.wallH[i] <= STOREY || b.wallH[i] >= STOREY + 3.4) continue;
      let up = false;
      for (const [dx, dz] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ])
        if (b.floor[(z + dz) * W + x + dx + W * H] !== F.NONE) up = true;
      if (up) b.walls(x, z, x, z, WALL.HEDGE, STOREY + 3.6);
    }
  // The coast road's north side past the coach: a row of low beach-front buildings (shuttered kiosks, a surf school,
  // holiday lets) under the hill, so the road reads as a seafront and its side doors stand in buildings.
  for (let x = 70; x <= 117; x++)
    for (let z = 122; z <= 128; z++) {
      const i = z * W + x;
      if (b.floor[i] === F.NONE && !b.propCell[i] && b.wallKind[i] !== WALL.BUILDING)
        b.walls(x, z, x, z, WALL.BUILDING, 4.6 + Math.floor(hash2(Math.floor(x / 7), 3) * 4) * 0.6);
    }
  // Keep lane C out of the plaza's sight: a sound wall along the plaza's north edge, west of the staff car park.
  b.walls(DX + 159, 8, DX + 183, 8, WALL.BUILDING, 4.5);
  b.walls(DX + 209, 9, DX + 217, 22, WALL.BUILDING, 5); // the toll authority's garage, east of the turnaround
  // Fences round the car park; the blocker stands in the back one.
  b.walls(198, 96, 198, 128, WALL.FENCE, 2.4);
  b.walls(174, 95, 197, 95, WALL.FENCE, 2.4);
  // Far farm sheds and beach houses.
  for (const [x0, z0, x1, z1, h] of [
    [30, 6, 35, 10, 6.5],
    [70, 8, 74, 11, 5.5],
    [124, 4, 130, 8, 6],
    [8, 24, 12, 29, 6],
    [204, 100, 208, 105, 6.5],
    [211, 112, 216, 117, 6],
    [203, 121, 207, 125, 5.5],
    [217, 75, 219, 80, 5],
    [DX + 160, 60, DX + 165, 64, 6],
    [DX + 190, 70, DX + 195, 75, 5.5],
  ] as const) {
    for (let z = z0; z <= z1; z++)
      for (let x = x0; x <= x1; x++)
        if (b.floor[z * W + x] === F.NONE) b.walls(x, z, x, z, WALL.BUILDING, h);
  }
  // Route 9 west of the slip road is closed (ROUTE 9 CLOSED AT J12): barriers where it meets the dunes.
  b.prop('barrier', 20, 30, 1, 10);
  // The line runs on east past the signal box to the embankment.
  b.carve(215, 71, 220, 72, F.CONCRETE);
  b.density(215, 71, 220, 72, 0);

  // ------------------------------------------------------------------
  // Quest
  // ------------------------------------------------------------------
  b.use(portalRadio, {
    // 5.18b
    objective: 'Radio Dot from the portal',
    opens: [ctrlDoor],
    radio: [
      [
        'Dot',
        "Lou's snoring at the bottom of the bank, happy as a clam. We're through, sweet peas!",
      ],
      ['Wren', "You're past the Bell's reach now. Everyone asleep out there is up and walking."],
      ['Nori', "Look at the sea. There's fog on it. Lavender fog. In daylight."],
      [
        'Wren',
        "...That shouldn't be there. Nothing we made went to the coast. Not that I know of.",
      ],
      ['Taro', "Then we'll go and ask it."],
    ],
  });
  b.reach(R(54, 131, 59, 137), {
    // 5.19: at the sea-wall steps, by the coach
    objective: 'Follow the road down to the sea',
    radio: [
      [
        'Taro',
        "Forty years I've watched the sky over this bay. Never seen the sea wear a fog like that.",
      ],
      ['Pip', "Wait. It's daytime. Why are they still sleepwalking?"],
      ['Wren', "Once they're under, the clock doesn't matter. Sun or moon, they keep dreaming."],
      [
        'Dot',
        "Truckers on my CB say a coach is stuck across the coast road. I'll take the back road round.",
      ],
      ['Dot', "Meet you at the Guard, sweet peas. Okafor's had the kettle on since ten."],
    ],
  });
  b.reach(R(111, 138, 118, 140), {
    // 5.20: the lay-by, out of Sandy's front door
    objective: 'Go round by the beach',
    radio: [
      [
        'Mochi',
        'Coach across the road. Detour! Down the steps, along the sand, back up through the shop!',
      ],
      ['Pip', 'Rumble Strip! He rolled all the way down. Boss defeated. Boss... napping.'],
      ['Taro', 'Let sleeping truckers lie. Walk round the mattress.'],
      [
        'Nori',
        "Slippers sticking out under that hut. Under-Dude. And an alarm over the shop's front door.",
      ],
    ],
  });
  b.reach(R(170, 106, 172, 112), {
    // 5.21: the pool gate at the top of the service lane
    objective: 'Sneak round the back of the motel',
    opens: [linenPool],
    radio: [
      ['Nori', 'Some cars in that pile-up have alarms. One stray shot and the whole street sings.'],
      ['Pip', 'Stealth section! Nobody sneeze.'],
      ['Mochi', "Front's boxed in. Tradesman's entrance! Round the back, past the bins!"],
      ['Dot', 'The Forty Winks? Oh, I know it. Lovely pool. Terrible jingle.'],
    ],
  });
  b.gather(R(147, 119, 154, 123), {
    // 5.22
    objective: "Get into the motel's linen room",
    checkpoint: true,
    closes: [linenPool],
    radio: [
      ['Nori', "Pool sign: 'No running. No diving. No napping on the sunbeds.' Two out of three."],
      ['Taro', 'My Hana and I stayed here once. She stole a towel. I still have it.'],
      ['Mochi', 'Red door off the pool deck! Everybody in!'],
    ],
  });
  b.use(latch, {
    // 5.22b
    objective: 'Open the safe room door',
    opens: [linenOffice],
    radio: [
      ['Dot', "The car park's back gate has a steel blocker up. Needs the motel's power."],
      ['Nori', "Generator room needs a keycard. The clerk's ledger says she 'left it in a room.'"],
      ['Pip', 'Which room?'],
      ['Nori', "It doesn't say."],
    ],
  });
  b.collect('keycard', {
    // 5.23
    objective: 'Find the generator room keycard',
    opens: [genDoor],
    radio: [
      ['Taro', 'Look under every bed before you walk past it. My mother taught me that.'],
      ['Pip', 'Under-Dudes in a MOTEL. This is their natural habitat.'],
      ['Mochi', 'Room service! ...No? Okay. Room by room, team.'],
      ['Nori', "Room 24 says 'Do Not Disturb.' We're going to disturb."],
    ],
  });
  b.split(breaker, poolPump, {
    // 5.24
    objective: 'Pull the breaker and the pool pump',
    radio: [
      ['Nori', "Breaker label: 'Car park blocker runs off the pool pump. Pull both together.'"],
      ['Pip', 'Who designed this motel? A game designer?'],
      ['Mochi', "Two and two! Breaker team north, pool team south. Call it when you're ready!"],
    ],
  });
  b.holdout(75, {
    // 5.25
    objective: 'Hold on while the blocker sinks',
    horde: true,
    at: [141.5, 102.5, 1],
    opens: [blocker, carGate],
    radio: [
      [
        'Dot',
        "Oh, that jingle. It's on the radio every night. Every sleeper on the beach will hum along.",
      ],
      ['Taro', 'Up on the gallery, everyone. Only one stair up, so we watch that one.'],
      ['Pip', 'Pool party! Nobody go in the pool.'],
    ],
  });
  b.reach(R(186, 89, 193, 94), {
    // 5.26
    objective: 'Get across the car park',
    brute: true,
    radio: [
      ['Pip', "He's parking cars. By HAND. Parallel Parker!"],
      ['Nori', "Name badge: 'Hi, I'm Kev. Happy to park you!' Let's not get parked."],
      ['Mochi', "Don't hide behind a car he can push! Keep moving!"],
    ],
  });
  b.reach(R(190, 73, 203, 79), {
    // 5.27
    objective: 'Head down to the level crossing',
    radio: [
      ['Nori', 'One slipper. Silk. Monogrammed G.P.'],
      ['Mochi', "And a phone, still ringing. '9:00, board meeting.' Somebody's late for work."],
      ['Taro', 'Gideon Pell. Walking east in his slippers. Well. In one of them.'],
      [
        'Wren',
        "He's sleepwalking to the office. Of course he is. He never took a day off in his life.",
      ],
      ['Dot', 'Those wagons are parked right across the crossing. The signal box can shift them.'],
    ],
  });
  b.use(points, {
    // 5.28
    objective: 'Throw the points in the signal box',
    opens: [crossing],
    radio: [
      ['Nori', "Logbook. '2:55 a.m. The 2:10 coast freight. One lavender tanker on the tail.'"],
      ['Nori', "'Bound for Pillow Point.'"],
      ['Wren', "That's it. That's my thirteenth tanker. He sent it down the coast line."],
      ['Dot', "Pillow Point, then. That's where the No. 9 is going, sweet peas."],
      ['Pip', 'Main quest updated!'],
    ],
  });
  b.reach(R(56, 69, 63, 74), {
    // 5.29
    objective: 'Cut through the scrapyard',
    opens: [messIn],
    radio: [
      ['Dot', "Back road's nearly done, sweet peas. I'll be at the Guard before you."],
      ['Okafor', 'Railway runs straight under our roadblock. Quickest way in on foot.'],
      ['Nori', 'No batteries in any of these cars. So no alarms. Small mercies.'],
      ['Taro', "Every car in here was somebody's pride and joy once."],
    ],
  });
  b.gather(R(38, 82, 46, 89), {
    // 5.30
    objective: 'Get inside the Guard roadblock',
    checkpoint: true,
    closes: [messIn],
    radio: [
      ['Okafor', 'There they are. Hold your fire, section. Those four are ours.'],
      ['Tuttle', 'Sixty-one, all present. Sixty-five, counting you four. Welcome aboard.'],
      ['Mochi', "Hi, everybody! We've been one stop behind you all night!"],
      ['Pip', "We found your clipboard at the mall! You're basically famous."],
    ],
  });
  b.use(gateSwitch, {
    // 5.30b
    objective: 'Open the roadblock gate',
    opens: [messOut, roadGate],
    radio: [
      [
        'Okafor',
        'Weigh station, then the toll plaza at the county line. Your bus leads. We follow.',
      ],
      ['Dot', "Me at the front? Sweet pea, I've been at the front of a bus queue since 1979."],
      ['Taro', 'Rest a minute first. A long road is shorter on a full stomach.'],
    ],
  });
  // The convoy: the No. 9 leads, two Guard trucks follow. Parked at the roadblock from the start, facing north.
  // Every corner is a quarter arc of gentle vertices (22.5 degrees each), so the convoy eases round instead of swinging.
  /** Smooth cosine S-weave along Route 9 (<= 16 deg per vertex): shifts z=34.5 -> z=37.0 across [x0..x1]. */
  const weaveR9 = (x0: number, x1: number): [number, number][] => [
    [x0, 34.5],
    [x0 + 1.5, 34.87],
    [x0 + 3, 35.75],
    [x0 + 4.5, 36.63],
    [x0 + 6, 37.0],
    [x1 - 6, 37.0],
    [x1 - 4.5, 36.63],
    [x1 - 3, 35.75],
    [x1 - 1.5, 34.87],
    [x1, 34.5],
  ];
  const convoyTrack: [number, number][] = [
    [30.5, 80.5],
    ...arc(34.5, 38.5, 4, Math.PI, Math.PI * 1.5), // up the slip road, turning east onto Route 9
    ...weaveR9(50.5, 67.5),
    ...weaveR9(87.5, 104.5),
    ...weaveR9(124.5, 141.5),
    ...weaveR9(160.5, 177.5),
    ...arc(DX + 91.5, 38.5, 4, -Math.PI / 2, 0), // east along Route 9, turning south into the weigh lane
    ...arc(DX + 98.5, 43.5, 3, Math.PI, Math.PI / 2), // south, turning east along the weigh lane
    [DX + 120.5, 46.5], // the bus on the scale (the escort's end)
    // On to the toll plaza: never driven, only parked (5.32), so this part of the track needs no clear lane. Its last
    // run is straight and longer than the convoy, so all three cars stand in a line along the fuel island.
    [DX + 150.5, 46.5],
    [DX + 180.5, 29.5],
    [DX + 199.5, 29.5],
  ];
  const convoy = b.vehicle(['bus', 'truck', 'truck'], convoyTrack);
  const SCALE_PT = convoyTrack.findIndex((p) => p[0] === DX + 120.5 && p[1] === 46.5);
  const PUMPS_PT = convoyTrack.length - 1;
  b.escort(convoy, SCALE_PT, {
    // 5.31: to the last track point
    objective: 'Walk the convoy to the weigh station',
    radio: [
      ['Okafor', 'Convoy, move out. Follow the bus. If the bus stops, you stop.'],
      ['Tuttle', 'And nobody naps. Headcount every five minutes.'],
      ['Dot', 'Three vehicles, four sweet peas. Stay close and clear the road.'],
      ['Mochi', 'Biggest delivery of my life. Two trucks, one bus, sixty-one passengers!'],
    ],
  });
  b.holdout(90, {
    // 5.32: when the scale reads zero the gate lifts, the convoy rolls on to the plaza, and the gate drops behind it.
    objective: 'Hold on while the convoy weighs in',
    horde: true,
    at: [DX + 111.5, 48.5],
    opens: [weighExit],
    closes: [weighExit],
    park: [convoy, PUMPS_PT], // the convoy pulls up at the pumps
    radio: [
      ['Nori', "'Exit gate opens when the scale reads zero.' The bell rings until it does."],
      ['Okafor', 'One vehicle at a time over the scale. Three weigh-ins. Hold them off.'],
      ['Pip', 'Why is EVERYTHING on this road loud?'],
      ['Dot', "And nobody look at the number when it's my turn, sweet peas."],
    ],
  });
  b.reach(R(DX + 186, 2, DX + 201, 8), {
    // 5.33: the staff car park at the boardwalk's end
    objective: 'Cut through the dunes to the tolls',
    opens: [backDoor],
    radio: [
      [
        'Okafor',
        "Gate's shut behind us. Scale won't read zero with sleepers sat on it. Come round by the dunes.",
      ],
      ['Pip', 'The scale is weighing SLEEPERS now. Overweight! Ha. ...Sorry.'],
      ['Nori', "Sign: 'Toll staff path. Keep to the boardwalk. Mind the terns.'"],
      ['Tuttle', 'Convoy at the tolls. Sixty-one, all present. Waiting on four.'],
      ['Mochi', 'Last leg! Boardwalk, staff car park, back door. Go, go!'],
    ],
  });
  b.gather(R(DX + 192, 13, DX + 200, 20), {
    // 5.34
    objective: 'Get into the toll office',
    checkpoint: true,
    closes: [backDoor],
    radio: [
      ['Okafor', 'Trucks are thirsty after that haul road. We fill up, then we go. Your bus too.'],
      ['Dot', "Last fuel before Pillow Point. I'm not running dry in a fog, sweet peas."],
      ['Tuttle', "Booth 4's log. A man in one silk slipper walked through the barrier at 10:40."],
    ],
  });
  b.use(plazaSwitch, {
    // 5.34b
    objective: 'Open the plaza door',
    opens: [plazaDoor, turnGate],
    radio: [
      ['Mochi', 'Ready check! Medkits, ammo, espresso. Anyone need the bathroom?'],
      [
        'Nori',
        'That switch opens the emergency turnaround too. Behind the pumps. Someone watch it.',
      ],
      ['Taro', "Take your time. The road will wait. The sleepers won't."],
    ],
  });
  b.use(pump, {
    // 5.35
    objective: 'Fill up the convoy',
    horde: true,
    hold: 150,
    big: true,
    group: 'tollfuel',
    at: [DX + 186.5, 36.5],
    // A: the Route 9 jam west of the booths (north half). B: the weigh station's exit road and the south approach.
    // C (the flank, Brute and special pushes): the far carriageway east of the staff car park, through the turnaround.
    lanes: {
      A: [R(DX + 112, 13, DX + 150, 38)],
      B: [R(DX + 143, 43, DX + 157, 52), R(DX + 159, 46, DX + 165, 52)],
      C: [R(DX + 203, 2, DX + 222, 7)],
    },
    // The pump's day tank runs dry twice; the timer waits for a drum each time, at the start of wave 2 and the final.
    gates: [
      {
        at: 45,
        carry: 1,
        area: fuelBay,
        msg: "The pump's run dry! Fetch a drum!",
        hud: 'PUMP DRY! GET A DRUM!',
      },
      {
        at: 115,
        carry: 2,
        area: fuelBay,
        msg: 'Dry again! One more drum!',
        hud: 'DRY AGAIN! ONE MORE!',
      },
    ],
    holdScript: [
      { kind: 'wave', secs: 35, lanes: ['A'], msg: 'Here they come! North booths!' },
      { kind: 'breather', secs: 10, msg: 'Breather! Reload and patch up!' },
      {
        kind: 'wave',
        secs: 35,
        lanes: ['A', 'B'],
        specials: 2,
        msg: 'Both booth rows! Watch the turnaround!',
      },
      { kind: 'brute', secs: 25, push: ['C'], msg: 'A Brute at the turnaround!' },
      { kind: 'breather', secs: 10, msg: 'Breather! One more push!' },
      { kind: 'final', secs: 35, lanes: ['A', 'B'], msg: 'Last push! Fill her up!' },
    ],
    radio: [
      [
        'Dot',
        'This pump is older than me and twice as loud. Every sleeper on Route 9 will hear it.',
      ],
      ['Nori', "'Day tank: 40 litres.' It'll run dry. Drums in the cage between the booths."],
      [
        'Okafor',
        "There's a Gatling in the checkpoint nest. It sees both booth rows. Not the turnaround.",
      ],
      ['Pip', 'Popcorn Gatling. My old friend. We meet again.'],
      ['Mochi', 'Drum runners, stay where the gun can see you! Somebody watch the turnaround!'],
      ['Tuttle', "Sixty-one, all present. Let's make it sixty-five at the county line."],
    ],
  });
  b.gather(R(DX + 197, 31, DX + 201, 32), {
    // 5.36: at the No. 9's door
    objective: 'Everybody on the bus!',
    radio: [
      [
        'Dot',
        "Tank's full! Everybody aboard! Hold onto something. I'm not stopping for that boom!",
      ],
      ['Okafor', 'Convoy turns north at the county line for the camp. You go find your tanker.'],
      ['Okafor', "Bring it back and I'll owe you a helicopter."],
      ['Pip', "You can't just promise people helicopters!"],
      ['Tuttle', 'Sixty-one awake, all present. Thank you, Dot. Thank you, all four of you.'],
      ['Wren', 'Pillow Point. Please be there, tanker.'],
    ],
  });

  // ------------------------------------------------------------------
  // 13. Burst rooms (docs/burst-rooms.html): closed side rooms, a few live per run, picked by the server, each among
  //     look-alike doors (fakeDoor) so none stands out. Authored last so every earlier door and pickup keeps its id.
  // ------------------------------------------------------------------
  // The coast road: a store room in the beach-front row, its door on the north verge; it empties onto the road behind
  // the team as they come out of Sandy's.
  b.burstRoom(R(104, 123, 108, 127), R(105, 128, 106, 128), '+z', { trigger: 'behind', size: 16 });
  b.fakeDoor(76, 128, 77, 128, '+z');
  b.fakeDoor(90, 128, 91, 128, '+z');
  b.fakeDoor(114, 128, 115, 128, '+z');
  // The motel: a ground-floor room of the north wing, its door on the walkway under the gallery; a Leaper inside.
  b.burstRoom(R(140, 97, 144, 100), R(141, 101, 142, 101), '+z', {
    trigger: 'fuse',
    size: 12,
    special: 'leaper',
  });
  b.fakeDoor(130, 101, 131, 101, '+z');
  b.fakeDoor(150, 101, 151, 101, '+z');
  // The scrapyard: a parts shed in the south stacks off the south lane.
  b.burstRoom(R(120, 87, 124, 91), R(121, 86, 122, 86), '-z', {
    trigger: 'either',
    size: 16,
    special: 'charger',
  });
  b.fakeDoor(125, 82, 126, 82, '+z');
  b.fakeDoor(86, 86, 87, 86, '-z');

  return b.done({
    id: META.id,
    title: META.title,
    subtitle: META.subtitle,
    intro: INTRO,
    theme: THEME,
  });
}
