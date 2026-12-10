// Chapter 1: "Last Stop" — Downtown Mallow Bay, 3:20 a.m. in the rain.
// Brief: docs/campaign.md, "Chapter 1: Last Stop". Contract for this map: docs/ch1-contract.md.
//
// ZONE PLAN. The route is a spiral round a goal you can see but can't reach: the lit Transit Depot in the middle of
// the map. Loop one goes round it west, south and east (avenue, garage, City Hall, library, alleys) and back in over
// the tram line to the diner, where the Guard's fence turns the team away; loop two goes round it again, wider (night
// market, canal, river) and comes home over the freight bridge, down into the junction and through the embankment.
//
//   One character is about 4 tiles across, one row about 8 tiles. >> marks the route where it is not obvious.
//
//   x:  0   20   40       80      104 128 142    166  190 200   216 226 236
//   z0  AV LAUNDRY|        (buildings)     EMB  (buildings)          RIVER
//   z9   | yard  towpath ~~~~ canal ~~~~~~~|~~~|~~~~~~~~~~~~~~~~~~~~~~~ |    Dispatch
//   z17  |        LANTERN CANAL >>>>>> arch >> GUMDROP ST >> truck >>> PROM| Tower
//   z26  |  Kwik  lantern alley  bell st |   | sleep shop   (burst)    |pier (far bank)
//   z30  |  Mart  FOOD COURT|office DINER CLOCK<<UNDERPASS<< pie lane | taffy
//   z45  bill-    serpentine   lot  CORNER|   | CHERRY ST TRAM (footbridge)|
//   z56  board    KETTLE LANE <<lot=fence=[T] |   Library  Wash          |
//   z64  |  CRUMB ST ........ DEPOT SQUARE  box| JUNCTION == BRIDGE ======= WHARF HALT on the
//   z71  | TONY'S  crust lane-C  (booth)  |   | yard  Row rooftops Alley  FERRY TERMINAL roof
//   z84  |         alley  |  DEPOT BAY   spur| train  cut-through   siding yard
//   z96  |                |  (finale)     EMB|  .     LAUNDRY  fire esc.  ~~~~~~~~~~~~~~~
//   z100 pile-up FORECOURT   depot bldg + sign  |  .     south cross alley  ~ MALLOW BAY ~
//   z115   PELL PLAZA GARAGE (3 decks)   CITY HALL SQUARE  LIBRARY    ~~~~~~~~~~~~~~~~~
//   z138   offices        pier+tower    steps, 12 fog machines         ~~~~~~~~~~~~~~~~~
//   z150                                CITY HALL   COUNCIL LN           ~~~~~~~~~~~~~~~~~
//
//   [T] the depot tower: 18 m, TRANSIT DEPOT lightboxes on all four faces.
//
// Zones and steps (storey 0 unless said):
//   1  Suds & Bubbles laundromat (start safe room) on the avenue's east kerb at its north end, its drying yard next
//      door. 1.1.
//   2  Marshmallow Avenue (x3-19): four lanes running 113 tiles south down the map's west edge, every car facing
//      north, the Snoozle billboard on the west kerb at the crosswalk (1.2). A slipper trail leads from the
//      laundromat door down it to Tony's.
//   3  Tony's Pizza on the corner of the avenue and Crumb Street, doors on both (1.3); its kitchen back door drops
//      into Crust Alley, which runs south to the forecourt.
//   4  Pell Plaza forecourt: a wide concrete apron off the jammed avenue, the attendant booth in the middle (1.4).
//   5  Pell Plaza garage (x24-96), the vertical climb (1.5): in at the north-west gate, east along the north lane to
//      ramp 1 (rises south), back west along the south lane past the pay station round the caved-in slab to ramp 2
//      (rises north), then east across the open roof deck (storey 2) to the pier off its south-east corner. The
//      depot building and its rooftop sign are next door to the north, lower than the roof.
//   6  City Hall Square: a broad lawn east of the garage, the twelve fog machines on the steps at its south edge, the
//      stair tower at the pier's end coming down on its west kerb (1.6, with 7).
//   7  The library across the square: in at the west door, north up three rows of stacks to the reading room (1.6
//      checkpoint, 1.6b), whose back door opens north onto Library Row.
//   8  Library Row back alleys: Library Row (5 wide), Wash Alley (4 wide), the middle cut-through, the south cross
//      alley (1.7). Lather Laundry's storeroom, the fire escape and the optional rooftops (pigeon loft) are storey 1.
//      The freight bridge crosses overhead at z72-74: the team walks under the way it will come back.
//   9  Cherry Street tram stop: a junction arena with the footbridge perch (storey 1) and Pie Lane behind (1.8).
//  10  THE SPINE: the railway embankment (x128-141, the north edge to z112), a one-storey rock bank with the track bed
//      on top (storey 1, unreachable). The towpath arch (1.12), the Cherry Street underpass (1.9), the signal box
//      (1.16) and its passage to Depot Square (1.16b), and the freight spur (finale lane B) are bored through it.
//  11  Clocktower Corner: a quiet square, the clock stopped at 3:00, its south kerb on the Guard's fence; slippers
//      lead north up Bell Street, a dead end off the route (1.9). The depot tower stands at its south-east corner.
//  12  Kettle Corner Diner and its walk-in pantry (1.10 checkpoint, 1.10b); the back lot ends at the Guard's fence with
//      Depot Square, the gate and the tower in plain view, and the only way out is west (1.11).
//  13  Kettle Lane west to the Butterwick Night Market: three stall rows, four lanes walked east, west, east (1.11),
//      into the food court, the Midnight Snacker's arena (1.11a), out by Lantern Alley at its west end.
//  14  Lantern Canal: one long straight street east (rifle range) with the water and the towpath on its north side,
//      barges, lanterns, the slipper trail, two footbridges, then the dark three-wide arch (1.12).
//  15  Gumdrop Street, the jack-knifed Dreamwell truck and the Snoozle Sleep Shop you walk through (1.13).
//  16  The river (the map's east edge, opening into Mallow Bay in the south-east): Bayfront Promenade south, the pier
//      and the taffy shop, Dot's Dispatch Tower on the far bank (1.13); the Night Ferry Terminal (1.14).
//  17  The siding yard behind the terminal, the stairs up to Wharf Halt on the terminal's roof (storey 1) and the
//      freight bridge west over Wash Alley and Library Row (storey 1), the depot tower ahead (1.15, crescendo).
//  18  Mallow Junction at the embankment's east foot: a dark yard split by a stalled train, down its east side, round
//      the tail, up the west side between tank cars to the signal box (1.16 checkpoint, 1.16b).
//  19  Depot Square (Gerald, 1.17), the guard booth (1.18) and the depot bay: the Big Hold On (1.19) and Shuttle No. 4
//      (1.20). The bay keeps every number the finale teaches with (brief 1.19) and has new cover.
//
// Storeys: 0 street; 1 garage level 2, laundry storeroom, fire escape, rooftops, tram footbridge, Wharf Halt and the
// freight bridge (and the embankment's track bed, which nobody walks); 2 the garage roof deck and its pier.
//
// Sightlines to the Transit Depot (fog ends at 92 m, so each is kept near 70 m or less):
//   - garage roof and pier (storey 2): north over the depot building to its rooftop TRANSIT DEPOT sign and the shuttle
//     bay roof, 15-67 m;
//   - diner back lot and Clocktower Corner: south through the Guard fence to the gate's sign (40-60 m) and the tower;
//   - freight bridge's west end and the junction stairs: west over the yard and the embankment to the tower, 60-71 m.
//
// Wayfinding: no floor arrows. Way signs at decision points only (board = city and shops on sidewalks and plazas,
// neon = shops and bars on street walls, spray = survivors and the Guard in alleys, the garage, tunnels, rail yards),
// the slipper trail where the brief puts it, and the Tab wayfinder.
// Tile coordinates: x grows east, z grows south. Yaw 0 points south (+z), E east, N north. Label rot is the way a
// reader faces: 0 north, N (PI) south, E east, WEST west.
import { LevelBuilder, F, WALL, type Theme } from '../level';
import { STOREY } from '../constants';

export const META = { id: 'ch1', title: 'Last Stop', subtitle: 'Downtown Mallow Bay' };

const S = 0,
  E = Math.PI / 2,
  WEST = -Math.PI / 2,
  N = Math.PI;
const PINK = '#ff7ac8',
  TEAL = '#5ff2e0',
  CREAM = '#fff1c9',
  RED = '#ff6b6b',
  GOLD = '#ffd43b',
  LAV = '#c9a8ff';
const CHERRY = 0xc8324b;
/** The Mallow Bay Guard's olive drab (chapters 3-5 use it too). */
const GUARD = 0x5f6b3f;
const CAR = [0xff6b6b, 0x4dabf7, 0xffd43b, 0x9775fa, 0x63e6be, 0xf783ac, 0xe8e3f0, 0x845ef7];

/** Rainy 3 a.m.: indigo sky with a pink city glow, lavender fog, neon teal/pink blocks, wet asphalt. */
const THEME: Theme = {
  sky: [0x8a4a8f, 0x2e2768, 0x0c0b29],
  fog: 0x3b2d66,
  fogNear: 16,
  fogFar: 92,
  buildings: [0x3d3577, 0x2f5f78, 0x6a3a78, 0x2a7470, 0x4a3f8a, 0x8a4a78, 0x354a7a, 0x5a3468],
  floors: {
    [F.ASPHALT]: 0x39345e,
    [F.SIDEWALK]: 0x66628c,
    [F.CONCRETE]: 0x5c5976,
    [F.GRASS]: 0x3f6f66,
    [F.TILES]: 0xd8c6dc,
    [F.WOOD]: 0x8f6448,
    [F.INTERIOR]: 0x7c7494,
  },
};

const INTRO =
  "3:00 a.m. A sweet lavender fog rolled through Mallow Bay, and everyone asleep got out of bed and kept walking. You four were awake. Lucky you. Now the radio is crackling: a night dispatcher called Dot says there's a way out of town, and she'll talk you there. First, you have to get out of the laundromat.";

/** Top of the freight bridge's parapet walls above its deck (m). */
const PARAPET = 1.1;

export function build() {
  const b = new LevelBuilder(240, 180, 3);
  let ci = 0;
  /** Abandoned car (1x2, facing north unless rotated). Optional blueprint skin uses `car_kit`. */
  const car = (
    x: number,
    z: number,
    rot = N,
    w = 1,
    d = 2,
    skin?: string | Record<string, number | string>,
  ) =>
    b.prop('car', x, z, w, d, {
      color: CAR[ci++ % CAR.length],
      rot,
      ...(skin ? { look: 'car_kit', skin } : {}),
    });
  /** The same car with a Snoozle alarm (a booby trap: docs/booby-traps.html), in the same paint order. */
  const alarmCar = (x: number, z: number, rot = N, w = 1, d = 2) =>
    b.alarmCar(x, z, w, d, { color: CAR[ci++ % CAR.length], rot });
  /** A lit box sign (w in tiles, y and h in metres above this storey's floor), its face looking along `rot`. */
  const lightbox = (
    x: number,
    z: number,
    rot: number,
    text: string,
    o: { w?: number; h?: number; y?: number; color?: number; color2?: number } = {},
  ) =>
    b.deco('lightbox', x, z, {
      rot,
      text,
      w: o.w ?? 4,
      h: o.h ?? 1.2,
      y: o.y ?? 2.6,
      color: o.color ?? 0xfff1c9,
      color2: o.color2 ?? 0x2b2540,
    });

  // ------------------------------------------------------------------
  // 0. The spine: the railway embankment (x128-141, the north edge to z112)
  // ------------------------------------------------------------------
  // A rock bank one storey high with the track bed on top. The canal arch, the Cherry Street underpass, the signal box,
  // its passage and the freight spur are all bored through it (sections 10, 14, 18, 19). Its south end runs into a tall
  // block over City Hall Square.
  b.walls(128, 0, 141, 110, WALL.ROCK, STOREY);
  b.walls(128, 111, 141, 112, WALL.BUILDING, 12.6);
  b.level(1);
  b.carve(133, 0, 136, 110, F.CONCRETE); // the track bed: seen from below and from the bridge, never walked
  b.rail(134, 0, 134, 111);
  b.rail(136, 0, 136, 111);
  b.level(0);

  // ------------------------------------------------------------------
  // 1. Suds & Bubbles 24h Laundromat (start safe room) and its drying yard
  // ------------------------------------------------------------------
  // On the avenue's east side at its north end; the shutter opens west onto the avenue.
  b.carve(21, 3, 30, 10, F.SAFE);
  b.prop('terminal', 21, 3, 1, 1, { look: 'vending_kit', skin: 'coffee' }); // 24h laundromat coffee machine
  b.prop('counter', 22, 3, 6, 1, { color: 0xe8e6f2, look: 'dryers' }); // the row of dryers (white front-loaders)
  b.prop('desk', 24, 6, 2, 1, {
    look: 'desk_kit',
    skin: { body: 0xfff1e0, trim: 0x8f93a8 },
  }); // folding table, crisp cream top like the machines
  const cbRadio = b.obj('radio', 28, 6, 'Answer the CB radio');
  b.carve(20, 5, 20, 7, F.SIDEWALK);
  const shutter = b.door(20, 5, 20, 7, 'shutter', 'SUDS & BUBBLES');
  b.pick('smg', 26, 10);
  b.pick('shotgun', 27, 10);
  b.pick('smg', 28, 10);
  b.pick('shotgun', 29, 10);
  b.pick('smg', 27, 9);
  b.pick('ammo', 24, 10);
  b.pick('ammo', 25, 10);
  b.pick('ammo', 26, 9);
  b.pick('bat', 28, 9);
  b.pick('bat', 29, 9); // something close-in from the start
  for (const z of [5, 6, 7, 8]) b.pick('medkit', 30, z);
  b.note(
    29,
    4,
    'Corkboard flyer',
    "SWEET DREAMS NIGHT! At 3 a.m. Dreamwell's gentle Hush mist drifts through downtown. Close your eyes, Mallow Bay. A rested city is a happy city!",
    'flyer',
  );
  b.label('SAFE ROOM', 25, 4.6, 26, RED);
  b.label('SUDS & BUBBLES 24H', 25, 9.4, 16, TEAL);
  b.lamp(25, 8);
  // The drying yard next door: laundry carts and a gate onto the avenue.
  b.carve(21, 12, 30, 17, F.CONCRETE);
  b.carve(20, 14, 20, 15, F.CONCRETE);
  b.prop('crate', 22, 12);
  b.prop('crate', 23, 12);
  b.prop('barrel', 29, 16, 1, 1, { color: 0x74c0fc }); // blue detergent drums
  b.prop('pallet', 26, 17, 2, 1);
  b.pick('ammo', 29, 13);
  b.deco('lanterns', 21.2, 14.5, { x1: 30.8, z1: 14.5, h: 3.2 }); // a washing line of bulbs over the yard

  // ------------------------------------------------------------------
  // 2. Marshmallow Avenue: four lanes running 113 tiles south, every car facing north
  // ------------------------------------------------------------------
  b.carve(3, 2, 19, 115, F.SIDEWALK);
  b.carve(6, 2, 16, 115, F.ASPHALT);
  for (let x = 6; x <= 16; x += 2) b.paint(x, 52, x, 55, F.CONCRETE); // flat zebra crossing (no raised sidewalk curbs)
  // Roadside traffic signals, crossing signs, and speed sign along Marshmallow Avenue
  b.prop('beacon', 5, 51, 1, 1, { rot: N, look: 'traffic_sign_kit', skin: 'traffic_light' });
  b.prop('beacon', 17, 56, 1, 1, { rot: S, look: 'traffic_sign_kit', skin: 'traffic_light' });
  b.prop('beacon', 17, 51, 1, 1, { rot: N, look: 'traffic_sign_kit', skin: 'crosswalk' });
  b.prop('beacon', 5, 22, 1, 1, { rot: N, look: 'traffic_sign_kit', skin: 'speed' });
  b.prop('beacon', 5, 86, 1, 1, { rot: N, look: 'traffic_sign_kit', skin: 'stop' });
  // Low centre median barriers separating north/south lanes on the open north stretch
  b.prop('barrier', 11, 16, 1, 3);
  b.prop('barrier', 11, 76, 1, 3);
  b.label('MARSHMALLOW AVE', 11.5, 8, 30, CREAM);
  // Tony's own sandwich board outside the laundromat: the first sign, the way south.
  b.waysign('board', 18, 9, S, { text: "TONY'S PIZZA" });
  // A Snoozle billboard on the west kerb opposite the laundromat, facing its door across the avenue (about 32 m): the
  // first landmark the team sees on the way out.
  b.prop('billboard', 3, 11, 1, 3);
  // The big one on the west kerb over the crosswalk, facing up the avenue: the target of step 2.
  b.prop('billboard', 3, 49, 3, 1, { rot: N });
  b.lamp(5.6, 51);
  b.lamp(5.6, 57);
  b.lamp(17.4, 54);
  car(8, 12);
  car(13, 17, N, 1, 2, 'taxi');
  b.prop('van', 10, 24, 1, 3, { rot: N, look: 'van_kit', skin: 'dreamwell' });
  car(15, 29);
  car(7, 34);
  car(12, 38, N, 1, 2, 'dreamwell');
  b.prop('van', 9, 42, 1, 3, { rot: N, look: 'van_kit', skin: 'delivery' });
  // The teaching alarm car (Dot warns about it on step 2): alone in the open east lane before the billboard.
  alarmCar(14, 45);
  car(8, 60);
  car(15, 63, N, 1, 2, 'taxi');
  b.prop('van', 11, 69, 1, 3, { rot: N, look: 'van_kit', skin: 'police' });
  car(7, 77);
  car(13, 82, N, 1, 2, 'rust');
  car(9, 88);
  b.prop('van', 15, 92, 1, 3, { rot: N, look: 'van_kit', skin: 'ambulance' });
  car(8, 98, N, 1, 2, 'police');
  // The pile-up that closes the avenue at the garage.
  b.prop('bus', 3, 113, 8, 2, { color: 0xffc94a });
  b.prop('truck', 11, 113, 8, 2);
  car(5, 109, 0.6, 2, 1);
  car(9, 107);
  car(12, 110, -0.4, 2, 1);
  car(16, 106);
  b.prop('barrier', 18, 105, 1, 3);
  for (const z of [6, 18, 30, 42, 66, 78, 90, 102]) b.lamp(3.6, z);
  for (const z of [12, 24, 36, 60, 72, 84, 96]) b.lamp(19.4, z);
  // The bus stop on Dot's route: a bench under a shelter roof off the Kwik Mart's wall, and its sign.
  b.prop('bench', 19, 40, 1, 2);
  b.deco('canopy', 19, 40, { x1: 20, z1: 42, y: 2.5, color: 0x5ff2e0 });
  lightbox(20, 41, WEST, 'BUS STOP', {
    w: 0.8,
    h: 0.45,
    y: 1.6,
    color: 0xffffff,
    color2: 0x2a7470,
  });
  b.pick('ammo', 18, 43);
  // The sleepers' trail: slippers and a pillow or two from the laundromat door down the avenue to Tony's door.
  for (const [x, z, r] of [
    [18.2, 7.4, S + 0.6],
    [14.6, 13.2, S],
    [11.4, 20.4, S - 0.2],
    [13.6, 27.6, S + 0.2],
    [10.4, 35.6, S],
    [12.2, 43.4, S - 0.3],
    [11.6, 50.6, S],
    [13.4, 57.2, S + 0.3],
    [16.4, 63.4, S - 0.6],
    [18.6, 73.4, E],
  ])
    b.trail(x, z, r);
  // At the forecourt mouth a city board turns walkers off the jammed avenue.
  b.waysign('board', 18, 101, E, { text: 'PARKING' });
  // Side pocket: Kwik Mart 24h (east side).
  b.carve(21, 30, 28, 38, F.INTERIOR);
  b.carve(20, 33, 20, 35, F.INTERIOR);
  b.prop('shelf', 23, 31, 1, 3);
  b.prop('shelf', 23, 35, 1, 3);
  b.prop('counter', 27, 36, 1, 2);
  b.pick('medkit', 21, 31);
  b.pick('ammo', 21, 37);
  b.label('KWIK MART', 25.5, 34, 20, TEAL, E);

  // ------------------------------------------------------------------
  // 3. Crumb Street, Tony's Pizza (the corner shop), Crust Alley and lane C
  // ------------------------------------------------------------------
  b.carve(20, 64, 78, 69, F.ASPHALT);
  b.paint(20, 64, 78, 64, F.SIDEWALK);
  b.paint(20, 69, 34, 69, F.SIDEWALK);
  car(42, 65, E, 2, 1);
  b.prop('dumpster', 60, 67);
  b.lamp(30, 64.6);
  b.lamp(52, 69.4);
  b.lamp(70, 64.6);
  // Tony's: on the corner of the avenue and Crumb Street, doors on both. Counter, then the oven kitchen behind it,
  // then the back door east into Crust Alley.
  b.carve(21, 71, 33, 82, F.TILES);
  b.carve(20, 73, 20, 76, F.TILES);
  b.carve(26, 70, 27, 70, F.TILES);
  b.prop('counter', 22, 80, 8, 1, { color: CHERRY });
  for (const [x, z] of [
    [23, 73],
    [28, 73],
    [23, 76],
    [28, 76],
  ])
    b.prop('desk', x, z, 2, 1);
  b.carve(30, 83, 31, 83, F.TILES);
  b.carve(21, 84, 33, 90, F.TILES);
  b.prop('counter', 21, 90, 6, 1, { color: 0x8a8a99 });
  b.prop('counter', 24, 87, 4, 1);
  b.carve(34, 87, 34, 88, F.TILES);
  b.pick('shotgun', 22, 81);
  b.pick('smg', 23, 81);
  b.pick('shotgun', 24, 81);
  b.pick('rifle', 25, 81);
  b.pick('rifle', 26, 81);
  b.pick('ammo', 28, 82);
  b.pick('ammo', 21, 82);
  b.pick('ammo', 22, 82);
  b.pick('medkit', 21, 85);
  b.pick('medkit', 22, 85);
  b.pick('firebomb', 27, 81); // the first throwable
  b.note(
    31,
    79,
    'Order spike',
    'Order 3:02 a.m. 2x large pineapple. Note: "pls hurry, my whole street is sleepwalking and they\'re all humming the same song??"',
    'spike',
  );
  b.label("TONY'S PIZZA", 27, 71.7, 26, PINK);
  b.lamp(27, 77.5);
  b.waysign('neon', 19, 72, S, { wall: '+x', text: "TONY'S PIZZA" });
  // Crust Alley: from Crumb Street past Tony's back door, south to the forecourt.
  b.carve(35, 70, 38, 99, F.ASPHALT);
  for (const [x, z] of [
    [35, 77],
    [35, 78],
    [37, 93],
    [38, 93],
  ])
    b.prop('dumpster', x, z);
  b.prop('crate', 38, 81);
  b.prop('barrel', 35, 97);
  b.lamp(36.5, 74);
  b.lamp(36.5, 98);
  // (On the plain stretch south of Tony's back door: the shopfront at z 87-89 draws its glass over spray paint.)
  b.waysign('spray', 38, 90, S, { wall: '+x', text: 'PARKING' });
  // Lane C: a service lane from Crumb Street down past the depot bay's roller door to the forecourt.
  b.carve(74, 70, 78, 108, F.ASPHALT);
  car(75, 76);
  b.prop('van', 77, 86, 1, 3, { rot: N, look: 'van_kit', skin: 'dreamwell' });
  b.prop('crate', 74, 101);
  b.lamp(73.6, 84);

  // ------------------------------------------------------------------
  // 4. Pell Plaza Parking forecourt (crescendo 1)
  // ------------------------------------------------------------------
  // A wide concrete apron between Tony's block and the garage, open to the avenue, Crust Alley and lane C. The attendant
  // booth stands in the middle; the gate is in the garage's north wall.
  b.carve(22, 100, 73, 114, F.CONCRETE);
  b.carve(20, 100, 21, 103, F.CONCRETE);
  b.fill(46, 103, 50, 107);
  b.carve(47, 104, 49, 106, F.INTERIOR);
  b.carve(46, 105, 46, 106, F.INTERIOR);
  const garageLever = b.obj(
    'terminal',
    49,
    104,
    'Raise the garage barrier (ALARM!)',
    'console_kit',
    { body: 0x3b335c, accent: 0x4fd4f0, glow: 0x63e6be, signText: 'GATE CTRL' },
  );
  b.lamp(48, 105);
  b.prop('barrier', 26, 108, 3, 1);
  b.prop('barrier', 42, 111, 3, 1);
  b.prop('barrier', 58, 108, 1, 3);
  for (const x of [24, 25, 30, 31]) b.prop('bush', x, 101); // planters
  b.prop('terminal', 55, 113, 1, 1, { look: 'console_kit', skin: 'industrial' });
  car(62, 104, E, 2, 1);
  b.prop('crate', 68, 101);
  b.prop('crate', 32, 106);
  b.pick('ammo', 22, 113);
  b.pick('ammo', 23, 113);
  b.pick('ammo', 72, 113);
  b.pick('ammo', 71, 113);
  b.label('PELL PLAZA PARKING', 36.5, 113.6, 28, TEAL);
  b.lamp(23, 101);
  b.lamp(72, 101);
  b.lamp(23, 113);
  b.lamp(64, 113.4);

  // ------------------------------------------------------------------
  // 5. Pell Plaza Parking: ground deck, level 2, roof deck, the viewpoint pier and the stair tower
  // ------------------------------------------------------------------
  // A long low block (x24-96): in at the north-west gate, east along the north lane to ramp 1 (rises south), back
  // west along the south lane past the pay station (the level-2 slab has caved in mid-deck) to ramp 2 (rises north),
  // then east across the open roof to the pier, which runs south off the roof's south-east corner over the square's
  // kerb. The depot building north of the forecourt is lower than the roof, so the roof looks into the depot bay.
  b.walls(24, 115, 96, 137, WALL.BUILDING, 8.4);
  b.walls(91, 138, 96, 152, WALL.BUILDING, 8.4); // pier block and stair tower
  b.walls(14, 138, 90, 167, WALL.BUILDING, 12.6);
  b.walls(20, 115, 23, 137, WALL.BUILDING, 12.6);
  // Ground deck (storey 0). Dark: lamps at the ramps only.
  b.carve(25, 116, 95, 136, F.INTERIOR);
  b.paint(52, 117, 64, 128, F.CONCRETE); // under the collapsed level-2 slab: open to the roof
  b.carve(34, 115, 39, 115, F.CONCRETE);
  const garageDoor = b.door(34, 115, 39, 115, 'shutter', 'PELL PLAZA PARKING');
  // Pell's name in lights on his own building, on the level-2 lintel over the gate.
  lightbox(36.5, 115, N, 'PELL PLAZA PARKING', { w: 5, h: 1.2, y: 3.8, color2: 0x2a7470 });
  for (let x = 30; x <= 84; x += 6) {
    if (x < 52 || x > 64) b.prop('pillar', x, 120);
    b.prop('pillar', x, 129);
  }
  for (const x of [26, 29, 32, 42, 45, 68, 71, 77, 80, 86]) car(x, 117, S);
  for (const x of [27, 33, 39, 45, 69, 75, 81]) car(x, 125, N);
  for (const x of [26, 32, 38, 44, 50, 56, 66, 72, 78, 84]) car(x, 133, N);
  // The fallen slab: concrete rubble under the hole, shoot-over cover on the dark deck.
  for (const [x, z] of [
    [55, 118],
    [58, 121],
    [61, 124],
    [57, 126],
  ])
    b.prop('rock', x, z);
  b.pick('ammo', 25, 135); // dead-end corner
  b.waysign('spray', 41, 116, E, { wall: '-z', text: 'LEVEL 2' });
  // Ramp 1: four lanes wide against the east wall, rising south to level 2.
  b.fill(91, 121, 91, 123);
  b.fill(92, 124, 95, 136);
  b.stairs(92, 121, 95, 123, '+z');
  b.label('RAMP UP: LEVEL 2', 93.5, 119.3, 18, GOLD);
  b.lamp(93.5, 119.6);
  b.waysign('spray', 95, 120, S, { wall: '+x', text: 'LEVEL 2' });
  // Level 2 (storey 1): back west along the south lane.
  b.level(1);
  b.carve(25, 116, 95, 136, F.INTERIOR);
  b.fill(34, 115, 39, 115); // lintel over the gate
  b.open(52, 117, 64, 128); // collapsed slab: look down onto the ground deck
  b.fill(52, 116, 64, 116); // its torn edge against the north wall: no way along it
  b.fill(25, 116, 29, 124);
  b.fill(25, 125, 25, 127);
  b.fill(30, 125, 30, 127);
  b.stairs(26, 125, 29, 127, '-z'); // ramp 2, rising north to the roof deck
  for (let x = 36; x <= 84; x += 6)
    if (x < 52 || x > 64) {
      b.prop('pillar', x, 120);
      b.prop('pillar', x, 129);
    }
  for (const x of [33, 40, 70, 76, 82]) car(x, 117, S);
  for (const x of [36, 44, 72, 80]) car(x, 125, N);
  for (const x of [34, 42, 48, 70, 76, 86]) car(x, 133, N);
  b.prop('desk', 55, 134, 2, 1, { look: 'desk_kit', skin: 'office' });
  b.prop('desk', 60, 134, 2, 1, { look: 'desk_kit', skin: 'office' });
  b.prop('terminal', 64, 135, 1, 1, {
    look: 'console_kit',
    skin: { body: 0x3b335c, accent: 0x4fd4f0, glow: 0x63e6be, signText: 'PAY HERE' },
  }); // the pay machine
  b.pick('medkit', 58, 136);
  b.pick('ammo', 53, 136);
  b.label('LEVEL 2', 93.5, 126.6, 22, GOLD);
  b.label('PAY STATION', 58, 132.6, 16, TEAL, WEST);
  b.label('RAMP UP: ROOF', 27.5, 129.6, 18, GOLD, N);
  b.lamp(58, 132);
  b.lamp(27.5, 129);
  b.waysign('spray', 90, 136, WEST, { wall: '+z', text: 'ROOF' });
  b.waysign('spray', 66, 136, WEST, { wall: '+z', text: 'ROOF' });
  b.waysign('spray', 30, 128, N, { wall: '-z', text: 'ROOF' });
  // Roof deck (storey 2): open sky, parked cars, light poles; east to the viewpoint pier.
  b.level(2);
  b.carve(24, 115, 96, 137, F.CONCRETE);
  b.carve(92, 138, 96, 145, F.CONCRETE); // viewpoint pier
  for (const x of [34, 46, 58, 82]) car(x, 130, S); // mid-deck: the north edge stays clear for the view of the depot
  car(50, 135, N);
  car(76, 135, N);
  car(40, 126, E, 2, 1);
  car(66, 128, WEST, 2, 1);
  for (const x of [36, 48, 60, 72, 84]) b.lamp(x, 136.6);
  b.lamp(28, 123.4);
  b.label('ROOF DECK', 40, 121, 26, GOLD, E);
  b.waysign('spray', 60, 137, E, { wall: '+z', text: 'STAIR TOWER' });
  b.pick('rifle', 93, 139);
  b.pick('shotgun', 93, 140);
  b.pick('rifle', 93, 141);
  b.pick('smg', 94, 140);
  b.pick('ammo', 96, 139);
  b.pick('ammo', 95, 139);
  b.label('SWEET DREAMS NIGHT VIEWPOINT', 95.5, 142, 14, LAV, WEST);
  b.label('STAIR TOWER', 93, 144.6, 14, CREAM);
  b.lamp(92.6, 141);
  b.lamp(96.4, 144);
  b.waysign('board', 94, 144, S, { text: 'LIBRARY' });
  // Stair tower: from the pier's end down to storey 1 (flight A), along the landing, down to the street (flight B).
  b.level(1);
  b.carve(92, 149, 96, 150, F.INTERIOR); // landing
  b.fill(94, 146, 94, 148); // between the flights
  b.fill(95, 144, 96, 145); // over the street passage
  b.stairs(92, 146, 93, 148, '-z'); // flight A: landing -> pier
  b.label('EXIT: CITY HALL SQ', 94.2, 150.6, 11, CREAM, E);
  b.lamp(94.5, 149.8);
  b.level(0);
  b.carve(95, 144, 96, 145, F.INTERIOR); // passage out to the square
  b.stairs(95, 146, 96, 148, '+z'); // flight B: street -> landing
  b.carve(97, 138, 97, 147, F.SIDEWALK); // the kerb under the pier
  b.label('STAIR TOWER', 99.3, 143, 14, CREAM, WEST);

  // ------------------------------------------------------------------
  // 6. City Hall Square: a broad lawn, the steps and the twelve fog machines
  // ------------------------------------------------------------------
  b.carve(98, 114, 150, 149, F.SIDEWALK);
  b.carve(106, 118, 140, 133, F.GRASS);
  b.paint(106, 125, 140, 126, F.SIDEWALK);
  b.paint(122, 118, 123, 133, F.SIDEWALK);
  b.prop('fountain', 121, 135, 3, 3, { big: true });
  // Trees (opaque) stay off the pier's sightline to the steps; bushes and benches are see-through.
  for (const [x, z] of [
    [108, 119],
    [139, 119],
    [108, 132],
    [139, 132],
    [100, 116],
    [148, 128],
  ])
    b.prop('tree', x, z);
  for (const [x, z] of [
    [114, 120],
    [131, 120],
    [114, 130],
    [131, 130],
  ])
    for (const dx of [0, 1]) b.prop('bush', x + dx, z);
  for (const [x, z] of [
    [103, 124],
    [103, 133],
    [145, 118],
    [145, 137],
  ])
    b.prop('bench', x, z, 1, 2);
  car(101, 128, 0.3, 1, 2, 'police');
  b.prop('van', 146, 122, 1, 3, { rot: 0.2, look: 'van_kit', skin: 'ambulance' });
  b.prop('barrier', 104, 138, 3, 1);
  // City Hall steps: twelve fog machines under the SWEET DREAMS NIGHT banner.
  b.paint(102, 140, 146, 149, F.CONCRETE);
  for (let i = 0; i < 12; i++) b.prop('gen', 112 + 2 * i, 144, 1, 1, { look: 'fogmachine' });
  for (let x = 106; x <= 142; x += 4) b.prop('pillar', x, 149, 1, 1, { color: 0xd6cde0 }); // the portico's stone
  b.deco('portico', 124.5, 149.5, {
    w: 12,
    h: 7,
    rot: Math.PI,
    text: 'SWEET DREAMS NIGHT',
    color2: 0xff7ac8,
  });
  b.label('CITY HALL', 124, 139.6, 30, CREAM); // the facade is drawn relative to this label (client/src/areas.ts)
  // What Nori reads from the pier (step 1.5): a two-tier board on the steps, square on to the pier 26 m away, with
  // Dreamwell's name on the lower tier (it stands on its own posts; the upper tier sits on it). Its top (2.8 m) is
  // under every pier-to-machine sightline here, so it hides none of the twelve. Like the machines, it shows from the
  // pier's two east tiles (the deck's edge hides the square's floor from further back).
  lightbox(108, 143, WEST, 'SPONSORED BY DREAMWELL', {
    w: 4,
    h: 0.8,
    y: 0.5,
    color: 0xffffff,
    color2: 0x8f61bd,
  });
  lightbox(108, 143, WEST, 'SWEET DREAMS NIGHT', {
    w: 4,
    h: 1.2,
    y: 1.48,
    color: 0x2b2540,
    color2: 0xff7ac8,
  });
  b.note(
    135,
    145,
    'Clipboard by fog unit #12',
    'Fog units calibrated to Dreamwell spec. Dr. W. Lowell requested postponement: "HX-9 not ready." Request denied. G. Pell. Proceed 3:00 a.m.',
    'clipboard',
  );
  b.pick('ammo', 123, 128);
  b.pick('ammo', 103, 141);
  for (const [x, z] of [
    [110, 115],
    [126, 115],
    [149, 124],
    [99, 122],
    [99, 136],
    [149, 140],
    [108, 139],
    [140, 139],
    [122, 125],
    [126, 132],
  ])
    b.lamp(x, z);
  b.waysign('board', 100, 145, E, { text: 'LIBRARY' });
  // Council Lane: optional dead end off the square's south-east corner, dark inside.
  b.carve(146, 150, 150, 160, F.ASPHALT);
  car(147, 154);
  b.prop('dumpster', 150, 159);
  b.pick('medkit', 149, 158);
  b.pick('ammo', 146, 160);
  b.lamp(148, 149.6);
  b.label('COUNCIL LANE', 148, 151.5, 16, CREAM, 0);

  // ------------------------------------------------------------------
  // 7. Mallow Bay Public Library (checkpoint safe room)
  // ------------------------------------------------------------------
  // East across the square. In at the west door, north up a serpentine of stacks to the reading room, whose back
  // door opens north onto Library Row.
  b.carve(152, 125, 180, 158, F.WOOD);
  b.carve(151, 140, 151, 143, F.WOOD);
  b.prop('counter', 155, 150, 5, 1); // returns desk
  b.note(
    157,
    151,
    'Sticky note on the returns desk',
    "Anyone who dozed off in the reading room got up at 3 and walked out. The ones still reading are fine. Note to self: overdue fines are not tonight's problem.",
  );
  b.prop('bench', 168, 155, 3, 1);
  /** Library shelving: walnut carcass, books on every board. */
  const BOOKS = { color: 0x6e4a32, look: 'books' } as const;
  b.prop('shelf', 165, 147, 1, 6, BOOKS);
  b.prop('shelf', 172, 147, 1, 6, BOOKS);
  // The stacks: three shelf rows, gaps east, west, east.
  b.prop('shelf', 152, 137, 24, 1, BOOKS);
  b.prop('shelf', 157, 133, 24, 1, BOOKS);
  b.prop('shelf', 152, 129, 24, 1, BOOKS);
  b.nightlight(180, 135, '-x'); // a Snoozle nightlight at the first turn: shoot it first
  b.label('LIBRARY', 160, 155, 34, TEAL);
  lightbox(151, 146, WEST, 'LIBRARY', { w: 3, h: 1.3, y: 3.2, color2: 0x2a7470 }); // over the square
  b.lamp(154, 156);
  // Reading room safe room. Sealed: the only openings are the entry door (from the stacks) and the back door.
  b.carve(158, 117, 178, 123, F.SAFE);
  b.carve(176, 124, 177, 124, F.SAFE);
  const libraryEntry = b.door(176, 124, 177, 124, 'shutter', 'SAFE ROOM');
  const librarySwitch = b.obj('terminal', 171, 117, 'Open the back door');
  b.prop('shelf', 172, 117, 1, 2, BOOKS); // the reading-room shelves by the back door
  b.prop('desk', 161, 120, 2, 1);
  b.prop('desk', 173, 120, 2, 1);
  for (const x of [159, 160, 161, 162]) b.pick('medkit', x, 117);
  b.pick('armor', 163, 117);
  b.pick('rifle', 159, 123);
  b.pick('shotgun', 160, 123);
  b.pick('rifle', 161, 123);
  b.pick('smg', 162, 123);
  b.pick('smg', 163, 123); // tier 2 waits for the second half (tram line on)
  b.pick('ammo', 173, 123);
  b.pick('ammo', 174, 123);
  b.pick('ammo', 175, 123);
  b.pick('rattle', 172, 123);
  b.label('SAFE ROOM', 168, 119.4, 26, RED);
  b.label('SHHH', 168, 122.4, 18, CREAM);
  b.carve(167, 116, 169, 116, F.INTERIOR);
  const libraryDoor = b.door(167, 116, 169, 116, 'shutter', 'LIBRARY BACK DOOR');

  // ------------------------------------------------------------------
  // 8. Library Row back alleys (fuse sweep), under the freight bridge
  // ------------------------------------------------------------------
  // Library Row (5 wide) and Wash Alley (4 wide) run north from the library to Cherry Street, tied by the middle
  // cut-through and the south cross alley. The freight bridge (section 17) crosses both at z 72-74 on storey 1.
  b.carve(166, 59, 170, 115, F.ASPHALT); // Library Row
  b.carve(190, 59, 193, 114, F.ASPHALT); // Wash Alley
  b.carve(171, 90, 189, 93, F.ASPHALT); // middle cut-through
  b.carve(171, 110, 189, 114, F.ASPHALT); // south cross alley
  b.walls(171, 59, 189, 70, WALL.BUILDING, 5.6);
  b.walls(171, 71, 189, 89, WALL.BUILDING, STOREY);
  b.walls(194, 59, 199, 79, WALL.BUILDING, 5.6);
  // Noodle bar: a side pocket on Library Row with supplies before the tram.
  b.carve(172, 60, 178, 66, F.TILES);
  b.carve(171, 62, 171, 63, F.TILES);
  b.prop('counter', 176, 61, 1, 4);
  b.pick('medkit', 173, 61);
  b.pick('ammo', 173, 65);
  b.pick('machete', 178, 66); // off-route reward
  b.label('NOODLE BAR', 174.5, 63, 16, PINK, E);
  b.lamp(174, 64);
  // Fuse 1: Lather Laundry, up the back stairs in the storeroom (storey 1, dark). Its sign looks north over the
  // cut-through and the rooftops to the bridge.
  b.walls(171, 94, 187, 109, WALL.BUILDING, 2 * STOREY);
  b.carve(172, 95, 186, 108, F.INTERIOR);
  b.carve(171, 100, 171, 102, F.INTERIOR);
  for (const z of [97, 101, 105]) b.prop('counter', 174, z, 8, 1, { color: 0xe8e6f2 });
  b.prop('crate', 186, 108);
  b.prop('barrel', 172, 108);
  b.fill(184, 96, 184, 98); // stair wall
  b.stairs(185, 96, 186, 98, '-z');
  b.pick('medkit', 173, 107);
  b.label('LATHER LAUNDRY', 175, 103.2, 16, TEAL, E);
  b.label('STAIRS UP: STOREROOM', 185.5, 99.6, 10, GOLD, N);
  b.lamp(185.5, 99.4);
  b.waysign('spray', 186, 99, N, { wall: '+x', text: 'STOREROOM' });
  b.waysign('spray', 170, 106, N, { wall: '+x', text: 'LATHER LAUNDRY' });
  b.waysign('neon', 170, 99, S, { wall: '+x' });
  b.level(1);
  b.fill(171, 94, 187, 109);
  b.carve(172, 95, 186, 107, F.INTERIOR);
  b.prop('shelf', 175, 95, 6, 1);
  b.prop('shelf', 172, 99, 1, 3);
  b.prop('crate', 179, 103);
  b.prop('crate', 180, 103);
  b.item('fuse', 'fuse', 173, 96, 'fuse');
  b.pick('armor', 174, 106); // off-route reward
  b.label('STOREROOM', 179, 98.4, 14, CREAM, WEST);
  lightbox(179.5, 94, N, 'LATHER LAUNDRY', { w: 4.5, h: 1.5, y: 1.9, color2: 0x2a7470 });
  b.level(0);
  // Fuse 2: on the ground beside a dumpster (181, 114) in the south cross alley.
  b.prop('dumpster', 180, 114);
  b.prop('dumpster', 181, 114);
  b.item('fuse', 'fuse', 182, 114, 'fuse');
  // Fuse 3: the alley junction box on Wash Alley, just south of the bridge: hung on the wall, door open, one fuse gone.
  b.deco('junctionbox', 194, 82.5, { rot: WEST, text: 'JUNCTION BOX' });
  b.item('fuse', 'fuse', 193, 82, 'fuse');
  // On the cut-through's north wall at the Library Row mouth, read head-on walking north (Library Row's west wall
  // there is a shopfront, whose glass draws over spray paint).
  b.waysign('spray', 171, 90, E, { wall: '-z', text: 'JUNCTION BOX' });
  // Fuse 4: on the fire-escape landing over Wash Alley (storey 1), two drop ladders up to it.
  b.ladder(193, 97, '+x');
  b.ladder(193, 105, '+x');
  b.label('LADDER', 192, 97.5, 9, GOLD, E);
  b.label('LADDER', 192, 105.5, 9, GOLD, E);
  b.waysign('spray', 193, 101, N, { wall: '+x', text: 'FIRE ESCAPE' }); // (z 100's wall has a back door)
  b.level(1);
  b.carve(194, 96, 195, 106, F.CONCRETE);
  b.prop('pallet', 195, 97);
  b.prop('crate', 195, 105);
  b.item('fuse', 'fuse', 195, 101, 'fuse');
  b.label('FIRE ESCAPE', 194.5, 101, 12, CREAM, E);
  b.level(0);
  // Optional: the Library Row rooftops (storey 1), a ladder up from each alley: a perch over both alleys and the
  // cut-through with a rifle and the pigeon keeper's log; its loft is what you spot from the bridge.
  b.ladder(170, 84, '+x');
  b.ladder(190, 88, '-x');
  b.label('LADDER', 169, 84.5, 9, GOLD, E);
  b.label('LADDER', 191, 88.5, 9, GOLD, WEST);
  b.level(1);
  b.carve(171, 77, 189, 89, F.CONCRETE);
  b.prop('gen', 174, 80, 2, 2, { look: 'hvac' });
  b.prop('gen', 185, 82, 2, 2, { look: 'hvac' }); // air-con units
  b.prop('tank', 176, 86, 2, 2, { color: 0x8a8a99 }); // water tank
  b.prop('pillar', 188, 78, 1, 1, { color: 0x8a4a5a });
  b.prop('pillar', 172, 88, 1, 1, { color: 0x8a4a5a }); // brick chimneys
  b.prop('cabin', 180, 84, 4, 2, { color: 0xe8e3f0 }); // pigeon loft
  b.deco('critters', 182, 85, { text: 'pigeon', y: 2.6 }); // on the loft's ridge: the birds are fine
  b.prop('pallet', 184, 87, 2, 2); // roofers' junk
  b.pick('rifle', 172, 78);
  b.pick('ammo', 173, 78);
  b.pick('medkit', 188, 89);
  b.pick('ammo', 187, 89);
  b.pick('firebomb', 179, 86);
  b.note(
    182,
    86,
    'Pigeon loft logbook',
    '3:04 a.m. The whole block came out in pyjamas, eyes shut, slippers on. Walked right under the loft. Not one of them looked up. Birds are fine.',
    'book',
  );
  b.label('ROOFTOPS', 180, 80, 22, LAV);
  b.lamp(175, 78);
  b.lamp(183, 88);
  b.level(0);
  // Alley clutter (every alley keeps three tiles clear) and lamps: the alleys are dim, their mouths lit.
  for (const [x, z] of [
    [166, 96],
    [170, 70],
    [166, 108],
    [193, 70],
    [190, 108],
  ])
    b.prop('dumpster', x, z);
  for (const [x, z] of [
    [170, 78],
    [166, 66],
    [193, 92],
    [189, 111],
  ])
    b.prop('crate', x, z);
  for (const [x, z] of [
    [166, 88],
    [190, 62],
    [171, 113],
  ])
    b.prop('barrel', x, z);
  b.pick('ammo', 171, 111);
  b.pick('ammo', 193, 112);
  b.pick('ammo', 166, 62);
  for (const [x, z] of [
    [168, 60],
    [191.5, 60],
    [168, 91.5],
    [191.5, 91.5],
    [168, 112.5],
    [191.5, 112.5],
    [180, 112.4],
    [191.5, 101],
  ])
    b.lamp(x, z);
  // Out to the tram: both alleys end on Cherry Street.
  b.waysign('spray', 170, 80, N, { wall: '+x', text: 'CHERRY ST TRAM' });
  b.waysign('spray', 190, 84, N, { wall: '-x', text: 'CHERRY ST TRAM' });

  // ------------------------------------------------------------------
  // 9. Cherry Street heritage tram stop (crescendo 2)
  // ------------------------------------------------------------------
  b.carve(142, 42, 200, 58, F.ASPHALT);
  b.paint(142, 42, 200, 43, F.SIDEWALK);
  b.paint(142, 55, 164, 58, F.CONCRETE); // the tram platform
  // The cream-and-cherry heritage tram on its line, across the underpass gate. The line runs on through the underpass:
  // it powers the gate too. (setpieces.ts tramPiece hangs its lamps off this footprint: keep it.)
  b.prop('bus', 143, 47, 12, 3, { color: CHERRY, look: 'tram' });
  b.rail(128, 48.5, 200, 48.5);
  const tramLever = b.obj('lever', 152, 55, 'Power up the tram line (the bell is LOUD)');
  b.prop('bench', 155, 57, 3, 1);
  b.prop('barrier', 158, 54, 1, 3);
  car(172, 46, E, 2, 1);
  car(183, 52, WEST, 2, 1);
  b.prop('van', 188, 45, 3, 1, { look: 'van_kit', skin: 'police' });
  b.prop('crate', 178, 55);
  b.prop('barrier', 168, 49, 1, 3);
  b.pick('medkit', 144, 57);
  b.pick('medkit', 145, 57);
  b.pick('ammo', 146, 58);
  b.pick('ammo', 147, 58);
  b.pick('ammo', 156, 58);
  b.pick('ammo', 157, 58);
  b.pick('launcher', 144, 58); // before the big tram holdout
  b.pick('rattle', 145, 58);
  b.label('CHERRY ST TRAM STOP', 150, 56.5, 22, PINK);
  b.label('CHERRY STREET', 180, 50.5, 30, CREAM);
  for (const [x, z] of [
    [143, 55],
    [155, 54.6],
    [168, 42.6],
    [182, 58.4],
    [196, 42.6],
    [150, 42.6],
  ])
    b.lamp(x, z);
  // Footbridge over Cherry Street (storey 1): the perch for the fight. Stairs up from the platform and a ladder from
  // the north kerb, so the horde climbs at both ends.
  b.fill(161, 45, 163, 45); // bridge pier at the north kerb
  b.prop('barrier', 160, 55, 1, 3);
  b.prop('barrier', 163, 55, 1, 3); // stair rails
  b.stairs(161, 55, 162, 57, '-z');
  b.ladder(162, 44, '+z');
  b.label('FOOTBRIDGE', 161.5, 58.6, 12, GOLD, N);
  b.label('LADDER', 162.5, 43.4, 9, GOLD);
  b.waysign('board', 164, 58, N, { text: 'FOOTBRIDGE' });
  b.level(1);
  b.carve(161, 45, 163, 54, F.CONCRETE);
  b.pick('ammo', 161, 48);
  b.pick('ammo', 163, 51);
  b.label('TRAM FOOTBRIDGE', 162.5, 50, 10, PINK, E);
  b.lamp(163.85, 48);
  b.lamp(163.85, 52);
  b.level(0);
  // Pie Lane: a back lane north of Cherry Street with two mouths onto it (more ways in for the horde).
  b.carve(146, 37, 176, 40, F.ASPHALT);
  b.carve(146, 41, 149, 41, F.ASPHALT);
  b.carve(173, 41, 176, 41, F.ASPHALT);
  car(160, 38, E, 2, 1);
  b.prop('dumpster', 165, 37);
  b.pick('ammo', 166, 38);
  b.lamp(156, 40.4);

  // ------------------------------------------------------------------
  // 10. The Cherry Street underpass (through the embankment) and Clocktower Corner
  // ------------------------------------------------------------------
  b.carve(128, 45, 140, 50, F.INTERIOR);
  b.carve(141, 45, 141, 50, F.ASPHALT);
  const underpass = b.door(141, 45, 141, 50, 'shutter', 'TRAM LINE GATE'); // a roller gate on the tram line's power
  b.prop('barrel', 133, 45);
  b.prop('crate', 139, 50);
  b.label('RAIL UNDERPASS', 134, 47.5, 22, CREAM, WEST);
  b.waysign('spray', 136, 50, WEST, { wall: '+z', text: 'DINER' });
  // Clocktower Corner: a quiet square, the clock stopped at 3:00, its south kerb along the Guard's fence.
  b.carve(104, 38, 127, 63, F.SIDEWALK);
  b.paint(107, 41, 124, 55, F.ASPHALT);
  b.prop('pillar', 114, 47, 2, 2, { color: 0xd8c8a8 }); // the clock's footing
  b.deco('clocktower', 115, 48, { w: 1.6, d: 1.1, h: 12, color: 0x8a4a78 }); // the tower over it (scenery)
  b.prop('bench', 109, 44, 1, 2);
  b.prop('bench', 120, 50, 1, 2);
  car(108, 54, E, 2, 1, 'taxi');
  car(120, 56, WEST, 2, 1, 'police');
  b.prop('barrier', 122, 41, 1, 3);
  b.label('CLOCKTOWER CORNER', 115, 57, 24, CREAM);
  for (const [x, z] of [
    [112, 45],
    [118, 45],
    [112, 51],
    [118, 51],
  ])
    b.lamp(x, z);
  b.carve(101, 40, 103, 43, F.TILES); // the diner's door
  b.waysign('neon', 104, 39, S, { wall: '-x', text: 'DINER' });
  // Bell Street: a short dead end north of the corner, unlit. The slippers all go that way: north, to the hills.
  b.carve(112, 30, 115, 37, F.ASPHALT);
  car(113, 31);
  b.pick('ammo', 114, 30);
  b.pick('firebomb', 115, 30);
  b.label('BELL ST', 113.5, 39.4, 16, CREAM, 0);
  for (const [x, z, r] of [
    [117.6, 43.2, N + 0.4],
    [114.6, 39.8, N + 0.2],
    [113.4, 35.4, N],
    [114.6, 33.8, N - 0.2],
    [112.6, 30.4, N + 0.3],
  ])
    b.trail(x, z, r);

  // ------------------------------------------------------------------
  // 11. Kettle Corner Diner (checkpoint: walk-in pantry) and its back lot at the Guard's fence
  // ------------------------------------------------------------------
  b.carve(91, 32, 100, 44, F.TILES); // dining room
  b.carve(82, 32, 89, 44, F.TILES); // kitchen
  b.carve(90, 37, 90, 38, F.TILES);
  b.prop('counter', 93, 34, 1, 6, { color: 0x63e6be });
  for (const [x, z] of [
    [97, 33],
    [97, 37],
    [97, 41],
  ])
    b.prop('desk', x, z, 2, 1);
  b.prop('counter', 82, 32, 5, 1, { color: 0x8a8a99 });
  b.prop('counter', 85, 36, 1, 3);
  b.pick('ammo', 95, 33);
  b.label('KETTLE CORNER DINER', 96, 35.5, 18, TEAL);
  b.lamp(95.5, 40);
  b.waysign('board', 94, 42, WEST, { text: 'SAFE ROOM' });
  // Sealed walk-in: entry door from the kitchen, back door to the lot.
  b.carve(85, 45, 86, 45, F.TILES);
  b.carve(85, 46, 86, 46, F.SAFE);
  const pantryEntry = b.door(85, 46, 86, 46, 'shutter', 'SAFE ROOM');
  b.carve(83, 47, 90, 51, F.SAFE);
  const pantrySwitch = b.obj('lever', 90, 50, 'Open the back door');
  b.prop('shelf', 83, 47, 1, 5);
  b.prop('shelf', 90, 47, 1, 3);
  for (const z of [47, 48, 49, 50]) b.pick('medkit', 84, z);
  b.pick('ammo', 87, 51);
  b.pick('ammo', 88, 51);
  b.pick('ammo', 89, 51);
  b.pick('machete', 88, 47);
  b.pick('armor', 85, 51);
  b.pick('shotgun', 89, 47);
  b.pick('smg', 89, 48);
  b.pick('rifle', 89, 49);
  b.pick('autoshotgun', 88, 48);
  b.pick('launcher', 88, 49);
  b.pick('magnum', 87, 47);
  b.label('SAFE ROOM', 86.5, 49, 22, RED);
  b.label('TAKE A PIE', 86.5, 50.6, 12, CREAM);
  b.carve(86, 52, 87, 52, F.ASPHALT);
  const dinerDoor = b.door(86, 52, 87, 52, 'shutter', 'DINER BACK DOOR');
  b.carve(82, 53, 100, 63, F.ASPHALT);
  b.prop('dumpster', 98, 53);
  b.prop('dumpster', 99, 53);
  b.prop('crate', 100, 57);
  b.lamp(91, 56);
  // The Mallow Bay Guard's roadblock: a fence along the whole north side of Depot Square, behind the lot and the
  // corner. Through it: the square, the gate and the depot tower. The block between lot and corner is low.
  // Where it faces the lot and the corner the roadblock is a band of jersey barriers three deep (z63-65, with the
  // Guard trucks and the tower in the third row): low enough to see over, too deep for a chasing common to vault
  // (it can cross one or two tiles of low cover). The middle row carries pickets and wire. The rest of the line is
  // chain-link fence.
  b.fill(80, 64, 81, 64);
  b.walls(80, 64, 81, 64, WALL.FENCE, 3.2);
  b.fill(101, 64, 103, 64);
  b.walls(101, 53, 103, 64, WALL.BUILDING, 2.4);
  b.carve(82, 64, 100, 64, F.ASPHALT);
  b.carve(104, 64, 127, 64, F.ASPHALT);
  for (const z of [63, 64])
    for (const [x0, x1] of [
      [82, 100],
      [104, 127],
    ])
      for (let x = x0; x <= x1; x += 4)
        if (!(z === 64 && (x === 90 || x === 112)))
          b.prop('barrier', x, z, Math.min(4, x1 - x + 1), 1, z === 64 ? { look: 'wire' } : {});
  // ROAD CLOSED boards on poles in the line, lit, facing the lot and the corner.
  for (const x of [90, 112]) {
    b.prop('barrier', x + 1, 64, 3, 1, { look: 'wire' });
    b.prop('beacon', x, 64);
    lightbox(x + 0.5, 64.6, N, 'ROAD CLOSED', {
      w: 1.6,
      h: 0.8,
      y: 2.2,
      color: 0xffffff,
      color2: 0xe03131,
    });
  }
  b.label('ROAD CLOSED', 90, 61.6, 18, RED, N);
  b.label('MALLOW BAY GUARD', 90, 60.2, 11, CREAM, N);
  b.label('ROAD CLOSED', 115, 62.4, 18, RED, N);
  b.carve(81, 57, 81, 60, F.SIDEWALK); // the only way out: west
  // The Guard's DETOUR board in the lot's south-west corner, facing the lot and the roadblock, pointing north to the
  // gap. A board, not spray: every wall face the lot can read here is a shopfront, whose glass draws over spray paint.
  b.waysign('board', 82, 61, N, { face: E, text: 'DETOUR', color: GUARD });

  // ------------------------------------------------------------------
  // 12. Depot Square, Gerald's guard booth, the depot gate and the depot tower
  // ------------------------------------------------------------------
  b.carve(80, 65, 127, 82, F.ASPHALT);
  // The third row of the roadblock band (section 11), between the Guard trucks and the tower.
  for (let x = 82; x <= 115; x += 4) b.prop('barrier', x, 65, Math.min(4, 115 - x + 1), 1);
  b.prop('barrier', 123, 65);
  b.fill(80, 83, 127, 83);
  b.walls(80, 83, 127, 83, WALL.FENCE, 3.2);
  b.carve(90, 83, 95, 83, F.ASPHALT);
  const depotGate = b.door(90, 83, 95, 83, 'fence', 'DEPOT GATE');
  lightbox(92.5, 83, N, 'TRANSIT DEPOT', { w: 3.4, h: 1.0, y: 3.3, color2: 0x2a7470 }); // over the gate
  b.fill(104, 75, 108, 81);
  b.walls(104, 75, 108, 81, WALL.BUILDING, 3.2); // Gerald's booth: low, the gate and the tower show over it
  b.carve(105, 76, 107, 80, F.INTERIOR);
  b.carve(104, 77, 104, 78, F.INTERIOR);
  const gateSwitch = b.obj('lever', 107, 79, 'Flip the depot gate switch');
  b.prop('desk', 107, 76); // Gerald's night-shift desk, in the corner away from the lever
  b.label('GATE', 106, 76.5, 14, GOLD);
  // The Guard's trucks, parked against their own roadblock where they hide nothing: one at the fence end, one in
  // the band's third row east of the corner's view of the gate.
  b.prop('truck', 80, 65, 2, 6, { color: GUARD });
  b.prop('truck', 116, 65, 7, 2, { color: GUARD });
  car(86, 71, 0.4, 1, 2, 'police');
  b.prop('van', 94, 75, 3, 1, { look: 'van_kit', skin: 'ambulance' });
  // The evacuation post that fell asleep: a Guard tent against the truck, the cots they got up from either side of it
  // (north of the walk from the signal-box passage to the booth), olive supply crates.
  b.prop('tent', 117, 67, 2, 3, { color: GUARD });
  for (const x of [113, 115, 119, 121]) b.prop('bed', x, 67, 1, 2, { color: GUARD });
  b.prop('barrier', 98, 70, 3, 1);
  b.prop('barrier', 112, 81, 3, 1);
  b.prop('crate', 118, 80, 1, 1, { color: GUARD });
  b.prop('crate', 81, 80, 1, 1, { color: GUARD });
  b.label('EVAC STAGING', 112, 73.5, 18, GOLD, WEST);
  b.label('TRANSIT DEPOT', 94.5, 80.5, 34, TEAL);
  for (const [x, z] of [
    [84, 68],
    [100, 65.6],
    [116, 74],
    [91, 82.4],
    [98.5, 82.4],
    [86, 76],
    [126.4, 72.6],
  ])
    b.lamp(x, z);
  b.waysign('board', 93, 80, S, { face: N, text: 'EVAC' });
  b.waysign('board', 121, 73, WEST, { text: 'EVAC' });
  // The depot tower: an 18 m block in the square's north-east corner at the embankment's foot, TRANSIT DEPOT lit on
  // all four faces: seen from Clocktower Corner and the diner lot, the square, the bridge and the junction.
  b.fill(124, 65, 127, 68);
  b.walls(124, 65, 127, 68, WALL.BUILDING, 18);
  lightbox(126, 65, N, 'TRANSIT DEPOT', { w: 3.6, h: 1.6, y: 13.5 });
  lightbox(126, 69, S, 'TRANSIT DEPOT', { w: 3.6, h: 1.6, y: 13.5 });
  lightbox(128, 67, E, 'TRANSIT DEPOT', { w: 3.6, h: 1.6, y: 13.5 });
  lightbox(124, 67, WEST, 'TRANSIT DEPOT', { w: 3.6, h: 1.6, y: 13.5 });

  // ------------------------------------------------------------------
  // 13. Depot maintenance bay (finale: the Big Hold On), Shuttle No. 4
  // ------------------------------------------------------------------
  // One open bay from the fence to the back wall, three ways in (the Big Hold On's lanes: see the ignition step).
  // x82 to x130 across, z down:
  //
  //     x82       x92       x102      x112      x122
  //     |         |         |         |         |
  //  83 ########hhhhhh###################################
  //  84 #.....................................l...........
  //  85 #.TT.......................s.........l...........
  //  86 #.TT.......................s.........l...........
  //  87 #.TT.......................s.........l...........
  //  88 #.TT.......................s.........##.........#
  //  89 #.TTsssssssssssss..........s.........##.........#
  //  90 #.TTc...............................##....wwww.#
  //  91 #.TT............................o...##....wwww.#
  //  92 #.TT................................############
  //  93 #......................***..........############
  //  94 j.......###########dd##**.G..........############
  //  95 j...s...#             #***...........############
  //  96 j...s...#             O@**.........R.############
  //  97 j...s...#             #**BBBBBBBBBB..############
  //  98 #........###############..BBBBBBBBBB..############
  //  99 #.c.........................................
  // 100 #o.......sss..........c........c...........
  // 101 #...==......c......................c........
  // 102 #...................................=====..
  //
  //   h depot gate (lane A, Depot Square)      l freight spur gate (lane B, Mallow Junction; the cutting
  //   j bay roller door (lane C, lane C)        and wagon w just inside)  d Shuttle No. 4's door
  //   G Popcorn Gatling (faces north; its gunner stands behind it)  O ignition  @ the stand  R the siren
  //   * supply stand  s low sandbags  T Guard truck  B the dead shuttle, parked behind the nest  c crates
  //
  // The gun, the gates, the shuttle and its door keep the brief's numbers (1.19): the gate about 55 degrees west of the
  // gun's facing and 38 m away, the spur gate about 50 east and 28 m, the door 4 tiles from the ignition. The long
  // sandbag line makes the gate crowd come round its east end into the gun's face. Lane C, the roller door in the west
  // wall, is hidden from the gun by the shuttle body and comes round either side of it: that one is the team's.
  b.carve(82, 84, 118, 102, F.CONCRETE);
  b.fill(90, 94, 104, 98);
  b.walls(90, 94, 104, 98, WALL.BUILDING, 3.2);
  b.carve(91, 95, 103, 97, F.SAFE);
  // Seats down the shuttle's south side, the aisle and the door end left clear for the team to pile in.
  b.prop('bench', 91, 97, 8, 1, { color: 0x4fa3a0, look: 'busseats' });
  b.carve(101, 94, 102, 94, F.CONCRETE);
  const shuttleDoor = b.door(101, 94, 102, 94, 'shutter', 'SHUTTLE No.4');
  b.carve(104, 96, 104, 96, F.CONCRETE);
  const ignition = b.obj('terminal', 104, 96, 'Crank the shuttle ignition', 'ignition');
  b.label('SHUTTLE No. 4', 97, 92.5, 22, GOLD);
  b.label('ST. MARIGOLD', 97, 96, 14, CREAM);
  lightbox(97, 94, N, 'ST. MARIGOLD', { w: 3, h: 0.7, y: 2.25, color: 0xffd43b, color2: 0x1f1a33 });
  // The destination board over the north windscreen pane (the shell's front: client/src/areas.ts), at the wall's top.
  lightbox(105, 95, E, 'No. 4', { w: 0.8, h: 0.45, y: 2.72, color: 0xffd43b, color2: 0x1f1a33 });
  // The shuttle bay roof: a lean-to off the depot building over the south half, seen from the garage roof.
  b.deco('canopy', 82, 93, { x1: 119, z1: 103, y: 5.6, color: 0x5ff2e0 });
  // Lane C: the street-side roller door onto the service lane, with a sandbag line just inside it.
  b.carve(79, 94, 80, 97, F.ASPHALT);
  const bayDoor = b.door(81, 94, 81, 97, 'shutter', 'BAY ROLLER DOOR');
  b.prop('barrier', 86, 95, 1, 3, { look: 'sandbags' });
  b.label('ROLLER DOOR', 83.5, 95.5, 12, RED, WEST);
  // Each lane mouth is signed and lit on the bay side, above 3 m so the gun's view north stays clear: dark teal
  // (gate), bright gold (spur) and mid red (roller door) differ in brightness as well as hue. The roller door and the
  // spur have no lintel, so their signs hang on the wall beside the mouth; the gate's hangs back to back with the
  // TRANSIT DEPOT sign over it.
  lightbox(82, 99.5, E, 'ROLLER DOOR', { w: 2, h: 0.9, y: 3.3, color: 0xffffff, color2: 0xe03131 });
  b.lamp(82.6, 93.4);
  // Lane B: the freight spur tunnel through the embankment to Mallow Junction.
  b.carve(119, 84, 141, 87, F.INTERIOR);
  const spurGate = b.door(119, 84, 119, 87, 'fence', 'FREIGHT SPUR GATE');
  b.prop('crate', 132, 84);
  b.prop('barrel', 138, 87);
  b.rail(119, 85.5, 141, 85.5); // the spur line
  // Just inside the gate the spur widens into a loading cutting with a wagon on a siding: lane B's crowd gathers there.
  b.carve(121, 88, 129, 91, F.INTERIOR);
  b.prop('hopper', 125, 90, 4, 2, { color: 0x6a3a78 });
  b.rail(121, 91, 130, 91);
  b.label('FREIGHT SPUR', 115.5, 89, 12, GOLD, 0);
  b.label('DEPOT GATE', 92.5, 85.4, 14, GOLD, 0);
  lightbox(119, 89, WEST, 'FREIGHT SPUR', {
    w: 2,
    h: 0.9,
    y: 3.3,
    color: 0x1f1a33,
    color2: 0xffd43b,
  });
  lightbox(92.5, 83.05, S, 'DEPOT GATE', { w: 3, h: 1.0, y: 3.3, color2: 0x2a7470 });
  // Two low sandbag lines split the north half: one from the Guard truck to the middle of the bay, one parting the
  // gate funnel from the tunnel funnel. Both are low: the gun fires over them.
  b.prop('barrier', 85, 89, 13, 1, { look: 'sandbags' });
  b.prop('barrier', 109, 85, 1, 5, { look: 'sandbags' });
  // The Guard's nest: Popcorn Gatling at the shuttle's east end, facing north, the dead shuttle behind it.
  b.mount('minigun', 108, 94, '-z');
  b.prop('bus', 107, 97, 10, 2, { color: 0xdff3ea }); // Shuttle No. 4's livery: the same fleet
  b.note(
    110,
    95,
    'Guard duty log',
    'MALLOW BAY GUARD, POST 3, TRANSIT DEPOT. 3:10 Evac staging up. Siren wired to the shuttle bay. Gatling on the sandbags. 3:20 Sarge says rest your eyes, long night. 3:22 Everybody is resting their eyes. 3:2',
    'book',
  );
  // The evacuation siren, wired to the bay: two horns and a lamp on a pole beside the nest, out of the gun's way.
  b.prop('beacon', 117, 96, 1, 1, { look: 'siren' });
  // Supply stand for the prepare phase (within 6 tiles of the stand, so the loot roll never thins it).
  for (const [x, z] of [
    [105, 94],
    [106, 94],
    [105, 95],
    [106, 95],
  ])
    b.pick('medkit', x, z);
  for (const [x, z] of [
    [107, 95],
    [107, 96],
  ])
    b.pick('ammo', x, z);
  b.pick('launcher', 105, 93);
  b.pick('firebomb', 106, 93);
  b.pick('rattle', 107, 93);
  b.pick('armor', 106, 96);
  // Cover that stops nothing for long, all south of the gun's line to the gates: the Guard truck on the west wall,
  // crates and workbenches along the back, a sandbag stub at the roller-door corner.
  b.prop('truck', 83, 85, 2, 6, { color: GUARD }); // a Guard truck nobody woke up to drive
  for (const [x, z] of [
    [86, 90],
    [84, 99],
    [94, 101],
    [104, 100],
    [113, 100],
  ])
    b.prop('crate', x, z);
  b.prop('barrier', 91, 100, 3, 1, { look: 'sandbags' });
  b.prop('barrel', 117, 90);
  b.prop('barrel', 82, 100);
  b.prop('counter', 118, 102, 1, 1, { color: 0x8a8a99 });
  b.prop('counter', 110, 102, 5, 1, { color: 0x8a8a99 });
  b.prop('counter', 86, 102, 4, 1, { color: 0x8a8a99 });
  b.pick('ammo', 84, 101); // for whoever covers the roller door
  b.prop('desk', 83, 98, 2, 1);
  b.note(
    85,
    98,
    'Whiteboard',
    "NIGHT ROTA: Dispatch, Dot. Gate, Gerald. Shuttle 4 battery is moody, warm her up! Birthday card for Dot's girl Wren by the kettle. SIGN IT.",
    'whiteboard',
  );
  b.note(
    83,
    97,
    'Birthday card',
    'Happy birthday, Wren! Love from your mum and the whole night shift. (Signed: Dot, Gerald, and a very smudged thermos ring.)',
    'card',
  );
  b.label('MAINTENANCE BAY', 100, 91.3, 24, CREAM);
  for (const [x, z] of [
    [88, 92],
    [107, 92.6],
    [88, 100],
    [113, 100.6],
    [89, 86.6], // west of the gate's mouth, clear of the DEPOT GATE sign seen from the bay (and of the gun's view east)
    [103, 87],
    [116, 87.6],
  ])
    b.lamp(x, z);
  b.density(79, 84, 118, 102, 0); // the finale brings its own crowd
  // The depot building behind the bay: lower than the garage roof deck, its name on its roof facing the garage.
  b.walls(80, 103, 120, 112, WALL.BUILDING, 7);
  // The strip between it and the garage stays under the roof deck too, so the deck and the pier see over both.
  b.walls(74, 113, 127, 114, WALL.BUILDING, 6.5);
  b.walls(79, 103, 79, 112, WALL.BUILDING, 6.5);
  b.walls(97, 113, 97, 137, WALL.BUILDING, 8.4); // the square's west wall, flush with the garage roof
  lightbox(88, 110.5, S, 'TRANSIT DEPOT', { w: 6, h: 2.4, y: 9.4, color2: 0x2a7470 }); // a rooftop sign on posts

  // ------------------------------------------------------------------
  // 14. Kettle Lane and the Butterwick Night Market (the way round the roadblock)
  // ------------------------------------------------------------------
  // West out of the diner lot along Kettle Lane, in at the market's south-west corner, then a serpentine between
  // three stall rows (lanes four or five wide, shotgun range) and out of the food court's west end up Lantern Alley.
  const STALL = [0xff8fab, 0x63e6be, 0xffd43b, 0x9775fa, 0x4dabf7, 0xff922b];
  let si = 0;
  /** A solid row of market stalls from x0 to x1 on row z. */
  const stalls = (x0: number, x1: number, z: number) => {
    for (let x = x0; x <= x1; x += 3) {
      const n = Math.min(3, x1 - x + 1),
        color = STALL[si++ % STALL.length];
      b.prop('counter', x, z, n, 1, { color });
      b.deco('awning', x + n / 2, z + 0.5, { w: n, d: 1, color }); // striped awning and bulbs over it
    }
  };
  b.carve(46, 56, 80, 61, F.ASPHALT);
  b.paint(46, 56, 80, 56, F.SIDEWALK);
  b.paint(46, 61, 80, 61, F.SIDEWALK);
  b.prop('van', 58, 59, 3, 1, {
    look: 'van_kit',
    skin: { body: 0xff8fab, stripe: 0xfff1e0, signText: 'CREPES' },
  }); // a crepe van, hatch still open
  b.prop('counter', 66, 56, 3, 1, { color: 0x63e6be });
  b.prop('crate', 53, 61);
  b.prop('dumpster', 48, 61);
  b.prop('dumpster', 49, 61);
  b.pick('ammo', 78, 61);
  b.label('KETTLE LANE', 70, 58.5, 18, CREAM, WEST);
  b.lamp(78, 56.4);
  b.lamp(62, 61.4);
  b.lamp(48, 56.4);
  b.waysign('board', 56, 58, WEST, { text: 'NIGHT MARKET' });
  b.carve(46, 30, 79, 53, F.CONCRETE);
  b.carve(46, 54, 50, 55, F.CONCRETE);
  stalls(46, 69, 49);
  stalls(53, 79, 44);
  stalls(46, 69, 38);
  b.prop('crate', 60, 46);
  b.prop('barrel', 66, 41);
  b.prop('pallet', 63, 51);
  b.pick('medkit', 47, 46);
  b.pick('ammo', 77, 41);
  b.waysign('neon', 79, 51, N, { wall: '+x' });
  b.waysign('neon', 46, 46, N, { wall: '-x' });
  b.waysign('neon', 79, 41, N, { wall: '+x', text: 'FOOD COURT' });
  // The food court (the market's north lane, 24x8 with the connector at its east end): the Midnight Snacker's arena
  // (1.11a). Four cherry lantern posts are full-height cover from its inhale; the stall counters are see-over.
  for (const [x, z] of [
    [52, 32],
    [52, 35],
    [62, 32],
    [62, 35],
  ])
    b.prop('pillar', x, z, 1, 1, { color: CHERRY });
  b.prop('crate', 57, 30);
  // The fridge the Snacker's door came off: white, doorless, still stocked, in the corner by the way in (walls on two
  // sides, so nobody can stand behind it: not a fifth post).
  b.prop('shelf', 69, 30, 1, 1, { color: 0xe8e6f2 });
  b.pick('medkit', 78, 37);
  b.pick('ammo', 73, 38);
  b.label('FOOD COURT', 57, 33.6, 14, GOLD, 0);
  lightbox(58, 30, S, 'FOOD COURT', { w: 3.4, h: 1.1, y: 2.4, color: 0xffd43b, color2: 0xc8324b });
  b.lamp(52.5, 34);
  b.lamp(62.5, 34);
  b.label('BUTTERWICK NIGHT MARKET', 62, 51.3, 16, PINK, E);
  for (const [x, z] of [
    [58, 50.4],
    [62, 46],
    [56, 40.6],
  ])
    b.lamp(x, z);
  b.waysign('neon', 50, 30, WEST, { wall: '-z', text: 'LANTERN CANAL' });
  // Market office (optional, the north-east corner): the takings, a hand cannon and the manager's chalkboard.
  b.fill(70, 30, 79, 35);
  b.carve(71, 30, 79, 34, F.INTERIOR);
  b.carve(74, 35, 75, 35, F.INTERIOR);
  b.prop('desk', 76, 30, 2, 1, { look: 'desk_kit', skin: 'executive' });
  b.prop('shelf', 79, 31, 1, 3);
  b.pick('deagle', 71, 30);
  b.pick('ammo', 72, 30);
  b.pick('firebomb', 71, 33);
  b.note(
    78,
    33,
    'Market office chalkboard',
    'SWEET DREAMS NIGHT! Stalls shut at 2:45 so everyone is tucked up by 3. Free Snoozle sleep mask with every jar of honey. Lights OFF, Bert.',
    'whiteboard',
  );
  b.label('MARKET OFFICE', 74.5, 36.6, 10, CREAM, 0);
  b.lamp(74.5, 31.5);
  // Lantern Alley, out to the canal.
  b.carve(46, 26, 49, 29, F.SIDEWALK);
  b.lamp(49.4, 27.5);

  // ------------------------------------------------------------------
  // 15. Lantern Canal, the towpath arch (through the embankment) and Gumdrop Street
  // ------------------------------------------------------------------
  // A long straight canal street east under strings of lanterns (rifle range), the water on its north side, the
  // towpath beyond over two footbridges. At the embankment the street ends and the towpath ducks through the dark
  // three-wide arch; Gumdrop Street carries on to the river.
  b.carve(40, 9, 127, 11, F.SIDEWALK); // north towpath
  b.carve(40, 12, 225, 16, F.WATER); // the canal, all the way to the river
  b.carve(40, 17, 127, 17, F.CONCRETE);
  b.carve(40, 18, 127, 23, F.ASPHALT);
  b.carve(40, 24, 127, 25, F.SIDEWALK);
  b.carve(60, 12, 62, 16, F.CONCRETE);
  b.carve(96, 12, 98, 16, F.CONCRETE); // footbridges (not F.WOOD: wood gets a ceiling)
  b.prop('barge', 46, 13, 8, 2, { color: CHERRY });
  b.prop('barge', 72, 12, 7, 2, { color: 0x2f5f78 });
  b.prop('barge', 104, 13, 6, 2, { color: 0x6a3a78 }); // moored barges
  car(52, 22, E, 2, 1);
  car(64, 22, WEST, 2, 1);
  b.prop('van', 76, 22, 3, 1, { look: 'van_kit', skin: 'dreamwell' });
  alarmCar(88, 21, E, 2, 1);
  car(100, 22, WEST, 2, 1);
  car(116, 22, E, 2, 1); // parked along the south kerb: the bank stays clear, the water shows
  b.pick('ammo', 90, 21); // in the alarm car's open boot, in the rifle lane the canal horde runs down
  b.prop('bench', 56, 17, 2, 1);
  b.prop('bench', 90, 17, 2, 1);
  // Ducks at the water's edge by the benches: they're fine.
  b.deco('critters', 54.8, 17.5, { text: 'duck' });
  b.deco('critters', 92.8, 17.5, { text: 'duck' });
  b.prop('dumpster', 82, 25);
  b.prop('dumpster', 83, 25);
  b.pick('ammo', 78, 25);
  b.pick('rifle', 88, 9);
  b.pick('ammo', 89, 9);
  b.pick('medkit', 44, 9); // the towpath pays for the detour
  for (let x = 43; x <= 125; x += 3)
    if (!(x >= 59 && x <= 63) && !(x >= 95 && x <= 99))
      b.deco('lanterns', x, 12.08, { x1: x, z1: 16.92, h: 4.4 });
  b.label('LANTERN CANAL', 80, 20.5, 30, PINK, E);
  b.label('CANAL ARCH', 124.5, 18, 14, CREAM, E);
  for (const x of [50, 62, 74, 86, 98, 110, 122]) b.lamp(x, 24.6);
  for (const x of [56, 80, 104]) b.lamp(x, 17.3);
  b.lamp(68, 9.3);
  b.lamp(104, 9.3);
  b.waysign('board', 48, 24, E, { text: 'TOWPATH' });
  b.waysign('spray', 127, 22, N, { wall: '+x', text: 'RIVER' });
  for (const [x, z, r] of [
    [49.4, 21.6, E - 0.5],
    [56.2, 19.4, E],
    [63.4, 20.8, E + 0.2],
    [70.6, 19.2, E - 0.2],
    [78.2, 20.6, E],
    [85.4, 19.4, E + 0.3],
    [95.2, 19.6, E],
    [103.4, 20.4, E - 0.1],
    [111.2, 19.2, E],
    [119.4, 20.2, E - 0.4],
    [132.6, 18.4, E],
  ])
    b.trail(x, z, r);
  b.density(40, 17, 127, 25, 1.5);
  // The arch under the railway: three wide, no lamps inside.
  b.carve(128, 17, 141, 19, F.INTERIOR);
  b.prop('barrel', 131, 19);
  b.prop('crate', 138, 17);
  b.lamp(142.6, 17.3);
  // Gumdrop Street, east to the river.
  b.carve(142, 17, 215, 17, F.CONCRETE);
  b.carve(142, 18, 215, 23, F.ASPHALT);
  b.carve(142, 24, 215, 25, F.SIDEWALK);
  car(150, 19, E, 2, 1);
  car(186, 22, WEST, 2, 1);
  b.prop('van', 196, 19, 3, 1, { look: 'van_kit', skin: 'dreamwell' });
  car(206, 21, E, 2, 1, 'taxi');
  b.prop('barge', 164, 13, 7, 2, { color: 0x2a7470 });
  b.prop('barge', 198, 12, 6, 2, { color: 0x8a4a78 });
  b.label('GUMDROP ST', 150, 21, 26, CREAM, E);
  for (const x of [150, 162, 186, 198, 210]) b.lamp(x, 24.6);
  b.density(142, 17, 215, 25, 1.2);
  // Snoozle Sleep Shop: a Dreamwell truck has jack-knifed across the street, so the way on is in one door and out of
  // the other, past pink shelves of plushies.
  b.carve(160, 27, 182, 31, F.TILES);
  b.carve(162, 26, 163, 26, F.TILES);
  b.carve(179, 26, 180, 26, F.TILES);
  b.prop('truck', 170, 18, 2, 7, { color: 0xb784e0 });
  // Off the back of it, the HX-9 tester crate (lore 7) and its neighbour.
  b.prop('crate', 170, 17, 1, 1, { color: 0xc9a8ff });
  b.prop('crate', 171, 17);
  b.deco('sign', 169.98, 17.5, {
    rot: WEST,
    y: 0.9,
    w: 0.6,
    h: 0.6,
    text: 'HX-9',
    color: 0x2b2540,
    color2: 0xfff1c9,
  });
  b.prop('barrier', 170, 25, 2, 1);
  // Dreamwell's name on both sides of the truck's box.
  for (const [x, rot] of [
    [170.35, WEST],
    [171.65, E],
  ])
    b.deco('sign', x, 22.3, {
      rot,
      y: 1.5,
      w: 2.5,
      h: 1.2,
      text: 'DREAMWELL',
      color: 0xffffff,
      color2: 0x8f61bd,
    });
  b.prop('shelf', 161, 31, 6, 1, { color: 0xffc9de });
  b.prop('shelf', 170, 31, 6, 1, { color: 0xffc9de });
  b.prop('counter', 177, 28, 1, 2, { color: 0xb784e0 });
  b.pick('ammo', 165, 30);
  b.pick('medkit', 173, 30);
  b.pick('firebomb', 181, 31);
  b.note(
    176,
    27,
    'Staff memo',
    'SWEET DREAMS NIGHT PROMO: every customer gets a free spritz from the Hush tester! New tester stock came in a crate marked HX-9. Same thing, only stronger. Mgmt.',
  );
  b.label('SNOOZLE SLEEP SHOP', 171, 28.6, 14, PINK, E);
  b.label('SNOOZLE PLUSH', 164, 30.2, 10, CREAM, E);
  b.lamp(166, 29.5);
  b.lamp(176, 29.5);
  b.waysign('neon', 161, 25, E, { wall: '+z' });
  b.waysign('board', 181, 24, E, { text: 'RIVER' });
  b.nightlight(163, 26, '-x'); // in the shop's way-in, on the east jamb: its cone lies across the doorway

  // ------------------------------------------------------------------
  // 16. The river: Bayfront Promenade, the pier, the taffy shop, Dot's tower, the Night Ferry Terminal
  // ------------------------------------------------------------------
  b.carve(226, 0, 235, 95, F.WATER); // the river: the map's east edge
  // South of the terminal the river opens into Mallow Bay itself: open water behind the siding yard and the library.
  b.carve(200, 96, 235, 179, F.WATER);
  b.carve(182, 116, 199, 179, F.WATER);
  b.carve(216, 17, 225, 66, F.SIDEWALK);
  b.paint(223, 19, 225, 66, F.CONCRETE); // the boardwalk edge (no F.WOOD outdoors: it gets a ceiling)
  b.deco('clocktower', 237.5, 39.5, { w: 2, h: 16, color: 0xe8e3f0, text: 'DISPATCH' }); // Dispatch Tower, far bank
  for (const [x, z] of [
    [217, 24],
    [217, 41],
    [217, 58],
  ])
    b.prop('tree', x, z);
  b.prop('bench', 221, 28, 1, 2);
  b.prop('bench', 221, 50, 1, 2);
  b.prop('dumpster', 216, 47);
  b.prop('dumpster', 216, 48);
  b.label('BAYFRONT PROMENADE', 220.5, 31, 18, CREAM, N);
  for (const z of [26, 36, 46, 56, 64]) b.lamp(224.6, z);
  b.waysign('board', 219, 26, S, { text: 'FERRY' });
  b.density(216, 17, 225, 66, 1.3);
  // Pier (optional): out over the water, the best view of the tower.
  b.carve(226, 43, 233, 45, F.CONCRETE);
  b.pick('ammo', 233, 44);
  b.pick('rattle', 233, 43);
  b.label('DISPATCH TOWER', 230, 44, 12, RED, E);
  b.lamp(232.5, 45.6);
  // Saltwater taffy shop (optional).
  b.carve(206, 34, 213, 41, F.TILES);
  b.carve(214, 37, 215, 39, F.TILES);
  b.prop('counter', 207, 35, 1, 5, { color: 0xff8fab });
  b.prop('shelf', 213, 34, 1, 2);
  b.pick('medkit', 209, 40);
  b.pick('armor', 210, 35);
  b.pick('cocoa', 212, 41);
  b.label('SALTWATER TAFFY', 210, 38, 12, PINK, WEST);
  b.lamp(210, 37.5);
  // Night Ferry Terminal: doors off the promenade's south end, the ticket office (and its switch) at the far end.
  b.carve(200, 68, 225, 79, F.TILES);
  b.carve(218, 67, 223, 67, F.TILES);
  b.prop('counter', 203, 69, 1, 6, { color: 0x2f5f78 }); // ticket windows; the office is behind them
  b.prop('terminal', 208, 68, 1, 1, { look: 'vending_kit', skin: 'coffee' });
  b.prop('terminal', 210, 68, 1, 1, { look: 'vending_kit', skin: 'snacks' });
  for (const x of [206, 210, 214, 218]) for (const z of [72, 76]) b.prop('bench', x, z, 3, 1);
  b.prop('barge', 226, 69, 2, 10, { color: 0xf4f0f8 }); // the Night Ferry, moored for the night
  const ferrySwitch = b.obj('terminal', 200, 69, 'Open the freight stairs (ALARMED!)');
  b.note(
    201,
    72,
    "Ferry master's note",
    "Last sailing 11:40. Moored her and turned in early for Sweet Dreams Night. The freight stairs switch is in the ticket office. It's alarmed, so DON'T. Hal",
  );
  b.pick('medkit', 201, 78);
  b.pick('medkit', 202, 78);
  b.pick('ammo', 200, 77);
  b.pick('ammo', 200, 78);
  b.pick('firebomb', 202, 77); // by the shutter, before the alarm
  b.label('NIGHT FERRY TERMINAL', 219.5, 70.5, 16, TEAL, N);
  // The terminal is open to the quay on its river side: the NO SAILINGS board stands at the edge by the ferry,
  // facing the hall.
  lightbox(225.4, 73.5, WEST, 'NO SAILINGS', {
    w: 2,
    h: 0.8,
    y: 0.5,
    color: 0xffffff,
    color2: 0xe03131,
  });
  for (const [x, z] of [
    [220.5, 66.4],
    [212, 74.5],
    [220, 74.5],
    [201.5, 71.5],
  ])
    b.lamp(x, z);
  b.waysign('neon', 216, 66, S, { wall: '-x' });

  // ------------------------------------------------------------------
  // 17. Siding yard, Wharf Halt (on the terminal's roof) and the freight bridge (storey 1) back west over the alleys
  // ------------------------------------------------------------------
  b.carve(201, 80, 203, 80, F.CONCRETE);
  const freightStairs = b.door(201, 80, 203, 80, 'shutter', 'FREIGHT STAIRS');
  b.carve(200, 81, 219, 95, F.CONCRETE);
  b.fill(205, 81, 205, 83);
  b.fill(208, 81, 208, 83);
  b.stairs(206, 81, 207, 83, '-z');
  b.prop('container', 212, 90, 6, 2, { color: 0x354a7a });
  b.prop('container', 201, 92, 5, 2, { color: 0x2a7470 });
  b.prop('crate', 218, 94);
  b.prop('barrel', 214, 84);
  b.prop('barrel', 201, 86);
  b.rail(200, 88.5, 220, 88.5);
  b.label('UP TO WHARF HALT', 206.5, 85, 10, GOLD, N);
  b.lamp(206.5, 84.4);
  b.lamp(217, 81.4);
  b.waysign('spray', 204, 81, WEST, { wall: '-z', text: 'FREIGHT STAIRS' });
  b.density(200, 81, 219, 95, 0.6);
  // The bridge's parapets are the blocks under it, standing 1.1 m proud of the deck; over the two alleys the deck is
  // open either side (railings), so the alleys read as passing under a viaduct.
  for (const [x0, x1] of [
    [159, 165],
    [171, 189],
    [194, 197],
  ]) {
    b.walls(x0, 71, x1, 71, WALL.BUILDING, STOREY + PARAPET);
    b.walls(x0, 75, x1, 75, WALL.BUILDING, STOREY + PARAPET);
  }
  b.level(1);
  b.carve(198, 68, 214, 80, F.CONCRETE); // Wharf Halt, on the terminal's roof
  b.carve(163, 72, 197, 74, F.CONCRETE); // the freight bridge
  for (const [x0, x1] of [
    [163, 166],
    [171, 190],
    [194, 198],
  ])
    for (const z of [71.5, 75.5]) b.deco('truss', x0, z, { x1, z1: z, y: PARAPET, h: 1.5 });
  b.prop('hopper', 205, 73, 8, 2, { color: 0x8a4a78 }); // the stalled wagon, on the line at the platform
  b.prop('bench', 199, 70, 2, 1);
  b.prop('bench', 199, 78, 2, 1);
  b.prop('crate', 186, 72);
  b.prop('crate', 172, 74);
  b.pick('ammo', 200, 79);
  b.pick('ammo', 184, 74);
  b.pick('medkit', 213, 69);
  b.label('WHARF HALT', 206, 77.2, 18, CREAM, N);
  b.label('FREIGHT LINE', 190, 73.3, 14, GOLD, WEST);
  b.rail(163, 73.5, 215, 73.5); // the freight line, down the middle of the deck
  for (const [x, z] of [
    [206, 68.6],
    [200, 80.4],
    [188, 71.6],
    [176, 75.4],
    [167, 71.6],
  ])
    b.lamp(x, z);
  b.waysign('spray', 198, 70, S, { wall: '-x', text: 'JUNCTION' });
  b.density(163, 68, 214, 80, 0.5); // the alarm horde fills it
  b.level(0);

  // ------------------------------------------------------------------
  // 18. Mallow Junction freight yard and the signal box (checkpoint)
  // ------------------------------------------------------------------
  // Down off the bridge into a dark yard at the embankment's foot. A stalled freight train splits it: south down the
  // east side, round the tail, north up the west side between tank cars to the signal box built into the embankment.
  b.carve(142, 63, 162, 112, F.CONCRETE);
  b.fill(159, 71, 162, 71);
  b.fill(159, 75, 162, 75);
  b.stairs(159, 72, 162, 74, '+x'); // down from the freight bridge
  for (const [z, k] of [
    [63, 0],
    [71, 1],
    [79, 0],
    [87, 1],
    [95, 0],
  ] as const)
    b.prop(k ? 'tank' : 'hopper', 151, z, 2, 8, {
      color: k ? 0x8a8a99 : [0xc8324b, 0x2a7470, 0x6a3a78][z % 3],
    });
  b.prop('tank', 146, 70, 2, 7, { color: 0x8a8a99 });
  b.prop('tank', 146, 81, 2, 6, { color: 0x8a8a99 });
  b.prop('tank', 146, 91, 2, 6, { color: 0x8a8a99 });
  b.rail(152, 63, 152, 113);
  b.prop('crate', 160, 95);
  b.prop('pallet', 157, 104);
  b.prop('crate', 143, 107);
  b.prop('barrel', 155, 86);
  // Yard office corner (optional): north of the stairs.
  b.prop('desk', 156, 64, 2, 1);
  b.pick('medkit', 161, 64);
  b.pick('ammo', 161, 65);
  b.pick('machete', 154, 64);
  b.label('MALLOW JUNCTION', 156, 108, 20, CREAM, WEST);
  for (const [x, z] of [
    [158, 76.4],
    [152, 111.6],
    [142.4, 68],
    [158, 63.4],
  ])
    b.lamp(x, z);
  b.waysign('spray', 162, 78, S, { wall: '+x', text: 'SIGNAL BOX' });
  b.waysign('spray', 153, 112, WEST, { wall: '+z', text: 'SIGNAL BOX' });
  b.waysign('spray', 142, 93, N, { wall: '-x', text: 'SIGNAL BOX' });
  // Signal box safe room: entry from the yard, a door out to Depot Square through the embankment.
  b.carve(130, 66, 140, 74, F.SAFE);
  b.carve(141, 69, 141, 70, F.SAFE);
  const boxEntry = b.door(141, 69, 141, 70, 'shutter', 'SAFE ROOM');
  b.carve(128, 69, 128, 71, F.CONCRETE);
  const boxDoor = b.door(129, 69, 129, 71, 'shutter', 'SIGNAL BOX DOOR');
  const boxLever = b.obj('lever', 130, 73, 'Open the depot-side door');
  b.prop('counter', 132, 66, 6, 1, { color: 0x8a8a99, look: 'leverframe' }); // the old lever frame
  // Spread out along the walls, a tile apart, the middle kept clear.
  for (const x of [131, 133, 135, 137]) b.pick('medkit', x, 74);
  b.pick('ammo', 139, 74);
  b.pick('ammo', 130, 70);
  b.pick('ammo', 140, 74);
  b.pick('rifle', 130, 68);
  b.pick('autoshotgun', 132, 68);
  b.pick('shotgun', 138, 68);
  b.pick('smg', 140, 67);
  b.pick('launcher', 132, 72);
  b.pick('deagle', 138, 72);
  b.pick('armor', 139, 66);
  b.pick('firebomb', 130, 66);
  b.pick('rattle', 140, 72);
  b.label('SAFE ROOM', 135.5, 70.6, 22, RED);
  b.label('SIGNAL BOX', 135.5, 72.4, 12, CREAM);
  b.label('SIGNAL BOX', 145, 69.5, 14, GOLD, WEST);
  b.lamp(135.5, 70);
  b.waysign('spray', 128, 71, WEST, { wall: '+z', text: 'DEPOT' });

  // ------------------------------------------------------------------
  // Quest
  // ------------------------------------------------------------------
  b.start([
    [22.5, 8.5],
    [23.5, 9.5],
    [25.5, 8.5],
    [26.5, 9.5],
  ]);
  b.use(cbRadio, {
    objective: 'Answer the radio',
    opens: [shutter],
    radio: [
      ['Dot', 'Hello? Anybody awake out there? Dot at Transit Dispatch. Pick up, sweet pea.'],
      ['Mochi', 'Mochi here! Four of us. All awake. Mostly caffeinated.'],
      ['Dot', "Good. Get to the Transit Depot. There's a shuttle there with your name on it."],
    ],
  });
  b.reach(
    { x0: 3, z0: 51, x1: 19, z1: 56 },
    {
      objective: 'Head down Marshmallow Avenue',
      radio: [
        ['Dot', 'South down Marshmallow Avenue. Mind the sleepwalkers. They get cranky.'],
        ['Pip', "Cranky? Dot, they're ZOMBIES."],
        ['Taro', 'Sleepwalkers. Hm. They do look terribly tired.'],
        [
          'Dot',
          "Don't shoot the cars, sweet pea. Snoozle alarms play the lullaby, and sleepers love it.",
        ],
      ],
    },
  );
  b.reach(
    { x0: 21, z0: 71, x1: 33, z1: 79 },
    {
      objective: "Gear up at Tony's Pizza",
      radio: [
        ['Mochi', 'My work! Tony keeps a Boomstick under the till. For rude customers.'],
        ['Nori', 'Is that legal?'],
        ['Mochi', "It's pizza, Nori."],
      ],
    },
  );
  b.use(garageLever, {
    objective: 'Open the parking garage gate',
    horde: true,
    hold: 60,
    opens: [garageDoor],
    radio: [
      ['Dot', "Avenue's jammed with cars. Cut through the garage. The gate's loud, so get ready."],
      ['Pip', 'Loud is my middle name.'],
      ['Nori', 'Your middle name is Bartholomew.'],
    ],
  });
  b.reach(
    { x0: 92, z0: 138, x1: 96, z1: 145, lv: 2 },
    {
      objective: 'Climb to the garage roof',
      opens: [libraryEntry],
      radio: [
        ['Taro', "Look there. The fog's pouring out of City Hall."],
        ['Nori', "'Sweet Dreams Night.' The city's free sleep thing. Sponsored by Dreamwell."],
        ['Pip', 'Free sleep. What could possibly go wrong.'],
      ],
    },
  );
  b.gather(
    { x0: 158, z0: 117, x1: 178, z1: 123 },
    {
      objective: 'Get everyone into the library',
      checkpoint: true,
      closes: [libraryEntry],
      radio: [
        [
          'Dot',
          "Stair tower at the end of that pier goes down to the square. Library's across it.",
        ],
        ['Dot', "Library's got a safe room. Shush in there, it's a library."],
        ['Mochi', 'Ten-minute delivery. Go go go!'],
      ],
    },
  );
  b.use(librarySwitch, {
    objective: 'Open the safe room door',
    opens: [libraryDoor],
    radio: [
      ['Nori', "Back door switch is by the shelves. Whenever we're ready."],
      ['Pip', 'Game saved. Okay. Back out into the alleys.'],
    ],
  });
  // The waypoint before the first fuse shows: the cut-through, the hub of the alleys (the items' centroid is in a wall).
  b.collect('fuse', {
    objective: 'Find fuses for the old tram',
    at: [180.5, 91.5],
    radio: [
      ['Dot', 'The heritage tram on Cherry Street runs on fuses. Check the alley junction boxes.'],
      ['Dot', "Lather Laundry keeps spares up in the storeroom. And there's one on a fire escape."],
      ['Pip', 'A fetch quest. In the apocalypse. Classic.'],
      ['Taro', 'Ladders, at my age. Well. Slowly does it.'],
    ],
  });
  b.use(tramLever, {
    objective: 'Power up the heritage tram',
    horde: true,
    hold: 90,
    opens: [underpass],
    cue: 'tram',
    radio: [
      ['Dot', 'Fuses in, pull the lever. The line powers the underpass gate too.'],
      ['Dot', "Tram bell rings till she's warmed up. Get up on that footbridge."],
      ['Taro', 'Ah. A dinner bell.'],
      ['Mochi', 'We ARE dinner. Everybody face out!'],
    ],
  });
  b.reach(
    { x0: 104, z0: 38, x1: 127, z1: 63 },
    {
      objective: 'Go under the rail bridge',
      opens: [pantryEntry],
      radio: [
        ['Nori', "They're all shuffling the same way. North, toward the hills."],
        ['Taro', 'Like geese heading home.'],
        ['Pip', "Clock stopped at three. That's not creepy at all."],
      ],
    },
  );
  b.gather(
    { x0: 83, z0: 47, x1: 90, z1: 51 },
    {
      objective: 'Regroup in the Kettle Corner Diner',
      checkpoint: true,
      closes: [pantryEntry],
      radio: [
        ['Dot', "Diner's safe room is behind the kitchen. Take a pie. I won't tell."],
        ['Pip', 'Is the pie also a zombie?'],
        ['Nori', "Everything's a zombie until proven otherwise."],
      ],
    },
  );
  b.use(pantrySwitch, {
    objective: 'Open the safe room door',
    opens: [dinerDoor],
    radio: [
      ['Taro', "Pie's finished. The back door lever is by the shelves."],
      ['Mochi', "The depot's right behind this place. Easy delivery!"],
    ],
  });
  // Ends at the connector into the food court (the serpentine done), so the Snacker step begins there.
  b.reach(
    { x0: 70, z0: 36, x1: 79, z1: 38 },
    {
      objective: 'Cut through the night market',
      radio: [
        ['Dot', 'Hold up, sweet pea. The Guard fenced Depot Square off at ten past three.'],
        ['Dot', "You'll have to go round. Through the night market, then along the canal."],
        ['Pip', 'The scenic route. Love a scenic route.'],
        ['Mochi', 'Long delivery. Still a delivery!'],
      ],
    },
  );
  // 1.11a, the signature boss: the Midnight Snacker at the Lantern Alley end of the food court.
  b.reach(
    { x0: 46, z0: 26, x1: 49, z1: 29 },
    {
      objective: 'Get through the food court',
      boss: 'snacker',
      bossAt: [47.5, 33.5],
      radio: [
        ['Dot', "Sweet pea, something's raiding the food stalls. Something big, and still hungry."],
        ['Pip', "He's hugging a FRIDGE DOOR. That's the Fridge Raider. I don't make the rules."],
        ['Nori', 'When its belly puffs up, it inhales. Get behind a post. Not a counter, a post.'],
        ['Mochi', 'If it eats somebody, shoot the glowing belly! Returned to sender!'],
      ],
    },
  );
  b.reach(
    { x0: 142, z0: 17, x1: 147, z1: 25 },
    {
      objective: 'Follow the canal under the railway',
      radio: [
        ['Nori', 'The lanterns are still lit. Someone strung these up for Sweet Dreams Night.'],
        ['Taro', 'My Hana loved this canal. We fed the ducks here at midnight, once upon a time.'],
        ['Pip', 'Ducks are fine. Ducks are always fine.'],
        ['Dot', "Towpath goes under the railway. It's dark in that arch. Torches on."],
      ],
    },
  );
  b.reach(
    { x0: 216, z0: 34, x1: 225, z1: 46 },
    {
      objective: 'Head down to the river',
      radio: [
        ['Dot', "Down to the river. Look across. See a red light blinking? That's my tower."],
        ['Mochi', "Hi, Dot! We're waving!"],
        ['Dot', "I'm waving back. You can't see it, but I am."],
      ],
    },
  );
  b.use(ferrySwitch, {
    objective: 'Open the freight stairs',
    opens: [freightStairs],
    radio: [
      ['Dot', 'The freight line runs right over Library Row to the junction behind the depot.'],
      [
        'Dot',
        'Stairs up are behind the ferry terminal. Hal keeps the switch in the ticket office.',
      ],
      ['Nori', 'The sign says "ALARMED. STAFF ONLY."'],
      ['Pip', "We're staff now. Night shift."],
    ],
  });
  b.reach(
    { x0: 153, z0: 66, x1: 158, z1: 78 },
    {
      objective: 'Cross the freight bridge',
      horde: true,
      opens: [boxEntry],
      radio: [
        ['Taro', "There's the alarm. Up the stairs, everyone, and don't stop on the bridge."],
        ['Pip', 'Bridge fight! Best kind of fight!'],
        ['Dot', 'West over the alleys, then down into Mallow Junction. Go, go!'],
      ],
    },
  );
  b.gather(
    { x0: 130, z0: 66, x1: 140, z1: 74 },
    {
      objective: 'Get to the signal box',
      checkpoint: true,
      closes: [boxEntry],
      radio: [
        ['Dot', "There's a signal box built into the embankment. Thick walls, red door."],
        ['Nori', 'Red door. Safe room. I love a red door.'],
        ['Taro', 'Round the tail of the train, then up the far side. Mind your feet.'],
      ],
    },
  );
  b.use(boxLever, {
    objective: 'Open the safe room door',
    opens: [boxDoor],
    radio: [
      ['Dot', "That door comes out on Depot Square. On the right side of the Guard's fence."],
      ['Taro', 'Last leg, then. For real this time.'],
      ['Mochi', 'Last drop of the night!'],
    ],
  });
  b.reach(
    { x0: 94, z0: 68, x1: 110, z1: 82 },
    {
      objective: 'Reach the Transit Depot',
      brute: true,
      radio: [
        ['Dot', "Oh no. That's Gerald from the night gate. Gerald, honey, you've let yourself go."],
        ['Mochi', 'BIG one! Spread out and keep shooting!'],
      ],
    },
  );
  b.use(gateSwitch, {
    // The switch runs the whole yard: the gate, the spur gate and the roller door all roll up, so the finale's
    // three lanes are open before anyone cranks the ignition.
    objective: 'Open the depot gate',
    opens: [depotGate, spurGate, bayDoor],
    radio: [
      ['Dot', "Gate switch is in Gerald's booth. Sorry, Gerald."],
      ['Taro', 'Gerald and I shared a thermos most nights. Sleep well, big fella.'],
      [
        'Dot',
        'That switch runs the whole yard, sweet pea. The gate, the freight tunnel and the bay roller door. Three ways in.',
      ],
    ],
  });
  b.use(ignition, {
    objective: 'Start the hospital shuttle',
    horde: true,
    hold: 150,
    big: true,
    opens: [shuttleDoor],
    at: [105.5, 96.5],
    // The siren pulls the town in three ways. A: out of Depot Square through the gate. B: Mallow Junction, down the
    // freight spur tunnel. C (the flank, Brute and special pushes): the service lane, through the roller door behind the
    // shuttle, out of the Gatling's arc. Spawn rects sit well back from each entrance (the server keeps them 30 m
    // from the gun and out of sight anyway).
    lanes: {
      A: [
        { x0: 80, z0: 65, x1: 127, z1: 74 },
        { x0: 128, z0: 69, x1: 128, z1: 71 },
      ],
      B: [
        { x0: 126, z0: 84, x1: 141, z1: 91 },
        { x0: 142, z0: 76, x1: 150, z1: 96 },
      ],
      C: [{ x0: 74, z0: 74, x1: 78, z1: 108 }],
    },
    // Teaching finale: the gate alone, then gate and tunnel with a special push, a Brute from the flank, and a final
    // no heavier than wave 2. Breathers bring the fallen back.
    holdScript: [
      { kind: 'wave', secs: 35, lanes: ['A'], msg: 'Here they come! Watch the gate!' },
      { kind: 'breather', secs: 10, msg: 'Breather! Reload and patch up!' },
      {
        kind: 'wave',
        secs: 35,
        lanes: ['A', 'B'],
        specials: 2,
        msg: 'The tunnel too! Gate and tunnel!',
      },
      { kind: 'brute', secs: 25, msg: 'A Brute at the roller door!' },
      { kind: 'breather', secs: 10, msg: 'Breather! One more push!' },
      { kind: 'final', secs: 35, lanes: ['A', 'B'], msg: 'Last push! Gate and tunnel!' },
    ],
    radio: [
      [
        'Dot',
        "Shuttle No. 4's battery is moody. Crank her and keep her company. Two and a half minutes.",
      ],
      ['Dot', 'And the Guard wired their evac siren to that bay. Every sleeper in town will come.'],
      [
        'Pip',
        "There's a Guard gun on the sandbags by the ignition. Popcorn Gatling. I named it. It's named.",
      ],
      [
        'Mochi',
        'Somebody on the popcorn! It sees the gate and the tunnel. Everybody else, watch the roller door!',
      ],
      ['Dot', 'The Guard left supplies by the nest. Stock up before you crank her, sweet pea.'],
      ['Pip', 'Why do all the vehicles have moods?'],
      ['Dot', "Because they're old, sweet pea. Like me."],
    ],
  });
  b.gather(
    { x0: 91, z0: 95, x1: 103, z1: 97 },
    {
      objective: 'Everybody on the shuttle!',
      radio: [
        ['Dot', "She's purring! Door's open. Everybody aboard, and don't stop for anything!"],
        ['Dot', "St. Marigold Hospital. There's a helicopter on the roof. Drive safe!"],
        ['Mochi', "I've never driven a bus."],
        ['Taro', "Then I'll drive. I've never driven one either, but I'm older."],
      ],
    },
  );

  // ------------------------------------------------------------------
  // 20. Burst rooms (docs/burst-rooms.html): closed side doors along the route
  // ------------------------------------------------------------------
  // Each candidate is a back room hollowed out of a building that was already solid, behind a 2-tile side door onto
  // the route. The server picks which are live each run; the rest are duds. Three look-alike doors on the same walls
  // round each one so a live door never stands out. Authored after the quest so nothing paints over the pockets and
  // every earlier door and pickup keeps its id.
  const R = (x0: number, z0: number, x1: number, z1: number) => ({ x0, z0, x1, z1 });
  // Marshmallow Avenue, east kerb by the drying yard: the teaching door, burst from behind, no special.
  b.burstRoom(R(21, 20, 25, 24), R(20, 21, 20, 22), '-x', { trigger: 'behind', size: 16 });
  b.fakeDoor(20, 26, 20, 27, '-x');
  b.fakeDoor(20, 42, 20, 43, '-x');
  b.fakeDoor(20, 50, 20, 51, '-x');
  // City Hall Square, the kerb under the pier.
  b.burstRoom(R(91, 138, 95, 142), R(96, 140, 96, 141), '+x', { trigger: 'behind', size: 16 });
  b.fakeDoor(97, 120, 97, 121, '+x');
  b.fakeDoor(97, 126, 97, 127, '+x');
  b.fakeDoor(97, 132, 97, 133, '+x');
  // Wash Alley, north of the bridge.
  b.burstRoom(R(184, 61, 188, 65), R(189, 62, 189, 63), '+x', { trigger: 'behind', size: 16 });
  b.fakeDoor(189, 67, 189, 68, '+x');
  b.fakeDoor(194, 62, 194, 63, '-x');
  b.fakeDoor(194, 66, 194, 67, '-x');
  // Clocktower Corner's north kerb, beside Bell Street.
  b.burstRoom(R(105, 32, 109, 36), R(106, 37, 107, 37), '+z', { trigger: 'fuse', size: 12 });
  b.fakeDoor(118, 37, 119, 37, '+z');
  b.fakeDoor(122, 37, 123, 37, '+z');
  b.fakeDoor(103, 46, 103, 47, '+x');
  // The food court's west wall: lands mid-group, with a leaper.
  b.burstRoom(R(40, 31, 44, 35), R(45, 32, 45, 33), '+x', {
    trigger: 'fuse',
    size: 12,
    special: 'leaper',
  });
  b.fakeDoor(45, 36, 45, 37, '+x');
  b.fakeDoor(45, 40, 45, 41, '+x');
  b.fakeDoor(54, 29, 55, 29, '+z');
  // Lantern Canal, south kerb: empties across the street onto the team's backs.
  b.burstRoom(R(86, 27, 90, 30), R(88, 26, 89, 26), '-z', { trigger: 'behind', size: 16 });
  b.fakeDoor(80, 26, 81, 26, '-z');
  b.fakeDoor(100, 26, 101, 26, '-z');
  b.fakeDoor(93, 26, 94, 26, '-z');
  // Gumdrop Street kerb: a Charger with a run across the street.
  b.burstRoom(R(190, 27, 194, 31), R(191, 26, 192, 26), '-z', {
    trigger: 'either',
    size: 16,
    special: 'charger',
  });
  b.fakeDoor(186, 26, 187, 26, '-z');
  b.fakeDoor(198, 26, 199, 26, '-z');
  b.fakeDoor(202, 26, 203, 26, '-z');
  // Bayfront Promenade: out of the warehouse wall, pinning the team to the river rail.
  b.burstRoom(R(210, 50, 214, 54), R(215, 51, 215, 52), '+x', {
    trigger: 'fuse',
    size: 12,
    special: 'leaper',
  });
  b.fakeDoor(215, 58, 215, 59, '+x');
  b.fakeDoor(215, 44, 215, 45, '+x');
  b.fakeDoor(215, 28, 215, 29, '+x');
  // Mallow Junction yard, out of the embankment behind the team on the way north to the signal box.
  b.burstRoom(R(136, 101, 140, 105), R(141, 102, 141, 103), '+x', {
    trigger: 'behind',
    size: 16,
    special: 'charger',
  });
  b.fakeDoor(141, 78, 141, 79, '+x');
  b.fakeDoor(141, 108, 141, 109, '+x');
  b.fakeDoor(163, 90, 163, 91, '-x');

  return b.done({
    id: META.id,
    title: META.title,
    subtitle: META.subtitle,
    intro: INTRO,
    theme: THEME,
  });
}
