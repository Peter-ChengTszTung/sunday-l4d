// Chapter 2: "Visiting Hours" — St. Marigold Hospital & Bayside Galleria, 4:40 a.m.
// Brief: docs/campaign.md, "Chapter 2: Visiting Hours".
//
// Four real storeys (storey k's floor is k * STOREY = 4.2k m):
//
//   storey 3  .......... HOSPITAL ROOF / HELIPAD (x 4-61) with roof-access huts (stair cores up from 3F)
//   storey 2  3F DREAMWELL SLEEP CLINIC (x 4-60) | SKYBRIDGE TERRACE (x 62-98) = skybridge ===> GALLERIA UPPER CONCOURSE | CINEPLEX | CAR PARK ROOF
//   storey 1  2F WARDS + SOUP (x 4-97) / ER roof + lobby roof (lower roofs)      BUN BUN TOYS + stockroom | MEZZANINE ring | PLUMLEY'S HOME & BEDDING | CAR PARK LEVEL 1
//   storey 0  GROUND: triage, ER, lobby, staff rooms, elevator lobby | bay inlet | arcade, security, FOOD COURT, loading dock | PLUMLEY'S GROUND | CAR PARK GROUND
//
//   x:  0     20     40     62        99  100   121 122            163 165        203 205       224
//  z 3  +-----------------------+---------+ ~~~~~~~~ +----------------+-+------------+-----------+
//       | tower: staff rooms    | east    | ~ bay  ~ | north block:   | | PLUMLEY'S  : CINEPLEX  |  storey 0/1: Plumley's two
//       | (G) / wards (2F) /    | wing:   | ~inlet ~ |   G  arcade    |=| DEPARTMENT : (storey 2,|  sales floors; storey 2: the
//       | Sleep Clinic (3F) /   | elev.   |=skybridge| 1  toys        | | STORE (0,1): over both)|  Cineplex lobby, Screen 1
//       | helipad roof (R)      | lobby   | (storey2)| 2  concourse   | |            :  Screen 2 |  (pocket), Screen 2, fire exit
//    37 +-----------------------+---------+ ~~~~~~~~ +----------------+ +------------+---------F+  corridor (F) down the east side
//       | south wing: ER, waiting room,   | ~      ~ | FOOD COURT     |                        F   footbridge (storey 2)
//       | lobby, gift, pharmacy (G only;  | ~      ~ | (Brute)        | +----------------------F+
//    65 | roofs on storey 1)              |          +--kitchens------+ | GALLERIA PARKING:      |  three decks (0, 1, roof 2),
//       | AMBULANCE BAY (triage start)    |   cold storage | LOADING DOCK | ramps SW and SE, the   |  roof crossed corner to corner,
//       |                                 |   EVACUATION POINT (finale)  | parking office (safe   |  then along the south side
//   107 +---------------------------------+          | truck yard  <====gate=office) at the SW  |
//
// Route (storey in brackets): triage [0] → ER → waiting room → main lobby → two staff keycards (the
// pharmacy, the nurses' station) → staff elevator lobby (crescendo 1; the car arrives and faults,
// which unlocks the fire stairs) → fire stairs up [0→1] → 2F east hall, corridor A west to the day
// room and the soup → day-room stairs up [1→2] into the pod ward → 3F Sleep Clinic: across the ward to the
// front desk's door release (the Night Nurse, the signature boss) and back → observation
// room (checkpoint) → stairwell up [2→3] → helipad (no helicopter) → flight down to the skybridge terrace [3→2] (crescendo 2: the horde boils up the roof-access
// huts and the ladders from the lobby roof) → glass skybridge over the bay inlet [2] → Galleria
// upper concourse, ballroom → escalator down into Bun Bun Toys [2→1] → stockroom (checkpoint) →
// mezzanine over the food court → escalator down [1→0] (Snoozle Brute) → arcade → Security
// breakers (the police have barricaded the dock from inside, so the way on is round the back) →
// Plumley's ground floor [0] → escalator up to Home & Bedding [0→1] → escalator up to the Cineplex
// [1→2] → dark Screen 2, fire-exit corridor, footbridge → car park roof, down the ramps [2→1→0] →
// parking office (checkpoint) → truck yard → loading dock evacuation point (the Big Hold On: the
// police's rocket pod, four power cells to scavenge while the lift chimes all the way up) → freight lift.
//
// Optional ladder routes: ambulance bay → ER roof (two ladders; loot, Larry's thermos note),
// dock catwalk (ladder + stairs; a rifle perch over the finale).
// Tile coordinates: x grows east, z grows south. Way-sign yaw 0 points south (+z).
//
// Wayfinding (docs/ch2-props-revamp.md section 5): way signs at decision points only, by who put them up.
// St. Marigold's own blades hung from the ceiling ('hang', mint; soup orange on Floor 2), Dreamwell's lavender
// neon in the Sleep Clinic, the roof crew's gold stencils on the hut walls, the mall's pink blades, the arcade's
// magenta neon, Plumley's lemon aisle boards, the cinema's neon, and the police's sky-blue spray and boards over
// the car park and the truck yard. Slipper trails only where sleepers walked.
import { LevelBuilder, F, WALL, type Theme } from '../level';
import { MapLayout } from '../layout';
import { STOREY } from '../constants';

export const META = {
  id: 'ch2',
  title: 'Visiting Hours',
  subtitle: 'St. Marigold Hospital & Bayside Galleria',
};

const S = 0,
  E = Math.PI / 2,
  WEST = -Math.PI / 2,
  N = Math.PI;
const MINT = '#7cf2c8',
  CREAM = '#fff1c9',
  RED = '#ff5a5a',
  GOLD = '#ffd43b',
  LAV = '#c9a8ff',
  PINK = '#ff8fc8';
const SOUP = '#f2a541',
  LEMON = '#fff27a',
  MAGENTA = '#ff3df0',
  SKY = '#8fd8ff';
const GURNEY = 0xe8f0ee,
  PASTEL = [0xffb3d1, 0xfff1a8, 0xb8f0d8, 0xc9b8ff, 0xffd0a8];
/** Way-sign colours, by who put the sign up (docs/ch2-props-revamp.md section 5). */
const WS_HOSP = 0x2a9d8f, // St. Marigold's mint
  WS_SOUP = 0xf2a541, // Floor 2
  WS_CLINIC = 0xc9a8ff, // Dreamwell's neon
  WS_ROOF = 0xffd43b, // the roof crew's stencils
  WS_MALL = 0xff8fc8, // the Galleria
  WS_ARCADE = 0xff3df0,
  WS_PLUM = 0xfff27a, // Plumley's
  WS_EXIT = 0x63e6be,
  WS_MBPD = 0x8fd8ff; // the police
const W = 228,
  H = 108;
/** Wall tops (absolute metres): the hospital tower and the mall's north block reach the roof, the east wing the terrace. */
const ROOF = 3 * STOREY,
  TERRACE = 2 * STOREY;

/** 4:40 a.m.: a teal pre-dawn sky, mint-white hospital, dusty pink and lemon mall. */
const THEME: Theme = {
  sky: [0x9fd9c6, 0x46708f, 0x18223f],
  fog: 0x4f7c7a,
  fogNear: 14,
  fogFar: 90,
  buildings: [0xcfe6dc, 0x9cc8bd, 0xe6c3d3, 0xeedfa6, 0x8fb4c6, 0xd3a7bf, 0xb3d5ad, 0x7aa59c],
  floors: {
    [F.TILES]: 0xcfe9df,
    [F.INTERIOR]: 0xc9a3b8,
    [F.WOOD]: 0xc98a5a,
    [F.SAFE]: 0xf0e2b6,
    [F.CONCRETE]: 0x76858a,
    [F.ASPHALT]: 0x434b58,
    [F.WATER]: 0x2c5a72,
  },
};

const INTRO =
  '4:40 a.m. The shuttle got you to St. Marigold Hospital, mostly in one piece. Dot says a helicopter is waiting on the roof. Nori used to work nights here and swears the second floor always smells like soup. The beds are empty. Every one of them is neatly made.';

export function build() {
  const b = new LevelBuilder(W, H, 4);
  const lay = new MapLayout(b);
  const WH = W * H;
  let pi = 0;
  const gurney = (x: number, z: number, w = 2, d = 1) =>
    b.prop('bed', x, z, w, d, { color: GURNEY });
  const pastel = () => PASTEL[pi++ % PASTEL.length];
  /**
   * Walls on the storey being authored, up to absolute height `top`. Over floor below, a new wall
   * stands on the slab; over a wall below, that wall's column simply grows (the cells above become
   * its continuation), so wall stacks under roofs and upper floors stay one piece.
   */
  const wallUp = (x0: number, z0: number, x1: number, z1: number, top: number) => {
    const k = b.storey;
    for (let z = z0; z <= z1; z++)
      for (let x = x0; x <= x1; x++) {
        const c = z * W + x;
        // Already carved on this storey: wall it in place (nothing is built on these walls).
        if (b.floor[k * WH + c] !== F.NONE) {
          b.fill(x, z, x, z);
          b.walls(x, z, x, z, WALL.BUILDING, top - k * STOREY);
          continue;
        }
        let j = k - 1;
        // Skip untouched upper cells (no floor, no wall of their own): they continue the column below.
        while (
          j > 0 &&
          b.floor[j * WH + c] === F.NONE &&
          b.wallH[j * WH + c] === 0 &&
          !b.air[j * WH + c]
        )
          j--;
        const i = j * WH + c;
        if (b.floor[i] === F.NONE && !b.air[i]) {
          b.level(j);
          b.walls(x, z, x, z, WALL.BUILDING, top - j * STOREY);
          b.level(k);
        } else {
          b.fill(x, z, x, z);
          b.walls(x, z, x, z, WALL.BUILDING, top - k * STOREY);
        }
      }
  };

  // ==================================================================
  // STOREY 0: hospital ground floor, bay inlet, Galleria ground floor
  // ==================================================================
  // The south wing (ER, waiting room, lobby, shops) is one storey: its roofs are storey 1.
  b.walls(3, 37, 99, 65, WALL.BUILDING, STOREY);

  // ------------------------------------------------------------------
  // 1. Triage station (start safe room), Shuttle No. 4, ambulance bay
  // ------------------------------------------------------------------
  lay.zone('triage', {
    x: 8,
    z: 52,
    w: 13,
    d: 8,
    floor: F.SAFE,
    area: 'none',
    dressing: 'hospital',
  });
  // Shuttle No. 4 parked nose-first through the bay doors (it seals the gap).
  b.carve(13, 60, 14, 62, F.SAFE);
  b.prop('counter', 9, 53, 3, 1, { color: 0xd8efe8 }); // nurse's desk
  const triageRadio = b.obj('radio', 12, 53, 'Radio Dot from the triage desk');
  gurney(17, 53);
  gurney(17, 58);
  b.pick('smg', 8, 59);
  b.pick('smg', 9, 59);
  b.pick('shotgun', 10, 59);
  b.pick('shotgun', 11, 59);
  b.pick('rifle', 12, 59);
  b.pick('ammo', 20, 55);
  b.pick('ammo', 20, 56);
  b.pick('ammo', 19, 55);
  for (const z of [54, 55, 56, 57]) b.pick('medkit', 8, z);
  b.pick('armor', 8, 58);
  b.pick('bat', 9, 58);
  b.pick('machete', 10, 58);
  b.pick('firebomb', 20, 57);
  b.label('SAFE ROOM', 17.5, 55.6, 22, RED);
  b.label('TRIAGE', 10.5, 57.5, 20, MINT);
  b.lamp(10.5, 55.5);
  b.lamp(17.5, 57);
  b.carve(12, 49, 15, 51, F.TILES);
  const triageDoor = b.door(12, 51, 15, 51, 'shutter', 'TRIAGE');
  // Ambulance bay (open air): ambulances, the shuttle's tail, a pocket of supplies.
  lay.zone('ambulance_bay', {
    x: 4,
    z: 63,
    w: 41,
    d: 26,
    floor: F.CONCRETE,
    dressing: 'garage',
  });
  // Chapter 1's cream-mint shuttle (ch1.ts), placed after the bay so the carve keeps it; its name on plates on both sides.
  b.prop('bus', 13, 56, 2, 12, { color: 0xdff3ea });
  for (const [x, r] of [
    [13.37, WEST],
    [14.63, E],
  ] as const)
    b.deco('sign', x, 65, {
      rot: r,
      y: 0.75,
      w: 1.5,
      h: 0.6,
      text: 'ST. MARIGOLD No. 4',
      color: 0x2a7470,
      color2: 0xffffff,
    });
  b.prop('van', 22, 68, 1, 3, { rot: N, look: 'van_kit', skin: 'ambulance' });
  b.prop('van', 28, 72, 1, 3, { rot: N, look: 'van_kit', skin: 'ambulance' });
  b.prop('van', 36, 78, 3, 1, { look: 'van_kit', skin: 'delivery' });
  b.prop('barrier', 6, 78, 3, 1);
  b.prop('barrier', 30, 84, 3, 1);
  b.prop('crate', 42, 64);
  b.prop('crate', 5, 87);
  b.prop('barrier', 18, 84);
  b.prop('barrel', 40, 87);
  b.prop('dumpster', 43, 72, 1, 2);
  b.prop('barrel', 10, 70);
  b.pick('rifle', 23, 72);
  b.pick('ammo', 24, 72);
  b.pick('medkit', 41, 82);
  b.pick('ammo', 8, 64);
  b.label('AMBULANCE BAY', 26, 80, 28, CREAM);
  b.label('AMBULANCES ONLY', 35.5, 65.5, 14, RED);
  for (const [x, z] of [
    [8, 66],
    [30, 66],
    [20, 78],
    [40, 78],
    [10, 86],
  ])
    b.lamp(x, z);
  // Fire-escape ladders up the south wall onto the ER roof (optional route, storey 1).
  b.ladder(6, 63, '-z');
  b.ladder(28, 63, '-z');
  b.label('ROOF LADDER', 6.5, 65, 9, CREAM);
  b.label('ROOF LADDER', 28.5, 65, 9, CREAM);
  // Ambulance entrance: sliding doors from the bay into the ER.
  b.carve(34, 49, 37, 62, F.TILES);
  gurney(34, 53, 1, 2);
  b.prop('bench', 37, 58, 1, 2);
  b.label('AMBULANCE ENTRANCE', 35.5, 56, 12, RED, E);
  // Over the entrance, on the ER roof's edge: the lit EMERGENCY box sign; behind it the tower's upper floors as a windowed
  // block on its south wall, well over the heads of anyone on the ER roof (both scenery, no collision).
  b.deco('lightbox', 36, 63, {
    y: STOREY + 0.25,
    w: 4.5,
    h: 1.3,
    text: 'EMERGENCY',
    color: 0xffffff,
    color2: 0xe03131,
  });
  b.deco('facade', 24, 37.125, { y: 6.8, w: 30, d: 0.25, h: 5.45, color: 0xcfe8e0 });
  b.lamp(35.5, 60);
  // The bay is behind the start, so the way back to it is signposted from the ER: a lit doorway, its
  // name on the ER floor, and ammo just inside to draw the eye down the corridor.
  b.lamp(35.5, 49.5);
  b.label('AMBULANCE BAY', 35.5, 46.4, 14, RED, N);
  b.pick('ammo', 35, 51);

  // ------------------------------------------------------------------
  // 2. Emergency Room (curtained bays) and Radiology (side room)
  // ------------------------------------------------------------------
  lay.zone('er', {
    x: 4,
    z: 30,
    w: 33,
    d: 19,
    floor: F.TILES,
    area: 'none',
    dressing: 'hospital',
  });
  for (const x of [6, 10, 14, 18, 22]) {
    b.prop('bed', x, 31, 1, 2, { color: GURNEY });
    b.prop('counter', x + 2, 30, 1, 3, { color: 0x9fe3cf });
  }
  b.prop('counter', 14, 39, 7, 1, { color: 0xd8efe8 });
  b.prop('terminal', 17, 40);
  gurney(26, 35);
  gurney(8, 43);
  gurney(28, 43);
  gurney(20, 45, 1, 2);
  b.prop('bench', 5, 38, 1, 3);
  b.prop('shelf', 33, 30, 3, 1);
  b.pick('ammo', 5, 47);
  b.pick('medkit', 35, 32);
  b.label('EMERGENCY', 17.5, 35.5, 30, RED);
  b.label('ER', 31, 40, 40, MINT);
  b.lamp(10, 37);
  b.lamp(24, 40);
  b.lamp(14, 46);
  b.lamp(32, 45);
  // Out of triage: the ER's own blade points across to the waiting room and the lobby.
  b.waysign('hang', 13, 45, E, { text: 'MAIN LOBBY', color: WS_HOSP });
  // Radiology, off the ER's south wall: an optional side room.
  b.carve(25, 49, 27, 51, F.TILES);
  lay.zone('radiology', {
    x: 22,
    z: 52,
    w: 10,
    d: 10,
    floor: F.TILES,
    area: 'none',
    dressing: 'hospital',
  });
  b.prop('bed', 24, 55, 2, 1, { color: 0xffffff }); // the scanner table
  b.prop('terminal', 26, 55, 1, 1, { color: 0xb8d8e8 }); // the scanner's console
  b.prop('counter', 23, 54, 1, 3, { color: 0xb8d8e8 }); // the scanner gantry, waist high
  b.prop('counter', 28, 59, 3, 1, { color: 0x9aa6b8 });
  b.prop('terminal', 31, 58);
  b.pick('medkit', 30, 60);
  b.pick('ammo', 29, 60);
  b.label('RADIOLOGY', 26.5, 53, 16, SKY);
  b.label('X-RAY: LEAD LINED', 26.5, 57.6, 11, GOLD);
  b.lamp(27, 58);

  // ------------------------------------------------------------------
  // 3. ER waiting room ("NOW SERVING 303")
  // ------------------------------------------------------------------
  b.carve(37, 33, 37, 41, F.TILES);
  lay.zone('waiting_room', {
    x: 38,
    z: 28,
    w: 21,
    d: 23,
    floor: F.TILES,
    area: 'none',
    dressing: 'hospital',
  });
  for (const z of [32, 36, 40, 44]) {
    b.prop('bench', 41, z, 6, 1, { color: 0x7fc8b8 });
    b.prop('bench', 50, z, 6, 1, { color: 0x7fc8b8 });
  }
  b.prop('terminal', 48, 28); // take-a-number machines
  b.prop('terminal', 49, 28);
  b.prop('counter', 39, 48, 5, 1, { color: 0xd8efe8 });
  b.prop('terminal', 57, 48, 1, 1, { look: 'vending_kit', skin: 'snacks' });
  b.prop('terminal', 57, 49, 1, 1, { look: 'vending_kit', skin: 'coffee' });
  b.prop('terminal', 57, 50, 1, 1, { look: 'vending_kit' }); // vending machines
  b.pick('ammo', 58, 47);
  // The ticket display over the machines, stuck at 303 (red on near-black: an LED board).
  b.deco('lightbox', 49, 28, {
    y: 2.3,
    w: 2,
    h: 0.8,
    text: 'NOW SERVING 303',
    color: 0xff5a5a,
    color2: 0x1f1a33,
  });
  b.label('WAITING ROOM', 48, 48.5, 22, MINT);
  b.lamp(44, 34);
  b.lamp(53, 34);
  b.lamp(44, 43);
  b.lamp(53, 43);
  b.waysign('hang', 56, 38, E, { text: 'MAIN LOBBY', color: WS_HOSP });
  // The patients who dozed in their chairs got up at 3 and walked out humming, into the lobby.
  for (const [x, z] of [
    [41, 38],
    [48, 39],
    [54, 38.5],
  ])
    b.trail(x, z, E);

  // ------------------------------------------------------------------
  // 4. Main lobby, gift shop, pharmacy (keycard: Nori's old desk)
  // ------------------------------------------------------------------
  b.carve(59, 32, 59, 44, F.TILES);
  lay.zone('main_lobby', {
    x: 60,
    z: 24,
    w: 39,
    d: 29,
    floor: F.TILES,
    area: 'none',
    dressing: 'hospital',
  });
  for (const [x, z] of [
    [66, 28],
    [92, 28],
    [66, 47],
    [92, 47],
  ])
    b.prop('pillar', x, z, 2, 2, { color: 0xe8f4f0 });
  b.prop('counter', 76, 36, 8, 1, { color: 0x9fe3cf });
  b.prop('counter', 76, 40, 8, 1, { color: 0x9fe3cf });
  b.prop('counter', 76, 37, 1, 3, { color: 0x9fe3cf }); // information desk (open east side)
  b.prop('bench', 64, 37, 1, 4);
  b.prop('bench', 89, 36, 1, 4);
  b.prop('bush', 70, 50, 2, 1);
  b.prop('bush', 86, 50, 2, 1);
  b.prop('bed', 70, 32, 2, 1, { color: 0xd0d0d8 });
  b.prop('bench', 84, 44, 3, 1); // wheelchairs and a gurney
  b.label('MAIN LOBBY', 80, 32, 30, MINT);
  b.label('INFORMATION', 80, 38.5, 14, CREAM);
  for (const [x, z] of [
    [64, 26],
    [72, 42],
    [80, 28],
    [88, 42],
    [96, 26],
    [96, 50],
    [64, 50],
  ])
    b.lamp(x, z);
  // The two keycards and the lift: the lobby's blades point to the pharmacy (south), the staff door (north)
  // and the lift lobby (north-east).
  b.waysign('hang', 88, 50, S, { text: 'PHARMACY', color: WS_HOSP });
  b.waysign('hang', 72, 25, N, { text: 'NURSES', color: WS_HOSP });
  b.waysign('hang', 90, 26, N, { text: 'STAFF ELEVATOR', color: WS_HOSP });
  // Gift shop full of balloons.
  b.carve(66, 53, 69, 53, F.TILES);
  lay.zone('gift_shop', {
    x: 62,
    z: 54,
    w: 13,
    d: 9,
    floor: F.TILES,
    area: 'boardwalk_shop',
    dressing: 'retail',
  });
  b.prop('shelf', 63, 57, 5, 1, { color: 0xffb3d1 });
  b.prop('shelf', 63, 60, 5, 1, { color: 0xfff1a8 });
  b.prop('counter', 71, 55, 1, 3);
  for (const [x, z] of [
    [70, 59],
    [73, 61],
    [62, 62],
    [72, 58],
  ])
    b.prop('bush', x, z); // potted get-well plants
  b.pick('medkit', 74, 54);
  b.pick('ammo', 62, 55);
  b.label('GIFT SHOP', 67.5, 54.6, 16, PINK);
  b.label('GET WELL SOON', 68, 58.6, 11, LEMON);
  b.lamp(68, 59);
  // Outpatient pharmacy: Nori's old counter.
  b.carve(86, 53, 90, 53, F.TILES);
  lay.zone('pharmacy', {
    x: 82,
    z: 54,
    w: 16,
    d: 11,
    floor: F.TILES,
    area: 'none',
    dressing: 'clinic',
  });
  b.prop('counter', 84, 58, 10, 1, { color: 0xc9b8ff });
  for (const x of [83, 87, 91, 95]) b.prop('shelf', x, 62, 3, 1, { color: 0xe8f4f0 });
  b.prop('desk', 95, 60, 2, 1, { look: 'desk_kit', skin: 'reception' });
  b.item('keycard', 'keycard', 94, 59, 'staff keycard');
  b.pick('ammo', 83, 55);
  b.label('PHARMACY', 89.5, 56, 22, LAV);
  b.label("NORI'S DESK: DO NOT TOUCH", 92, 60.6, 10, CREAM);
  b.lamp(89, 60);

  // ------------------------------------------------------------------
  // 5. Staff corridor and staff rooms (one of the two keycards), under the wards
  // ------------------------------------------------------------------
  lay.zone('staff_corridor', {
    x: 4,
    z: 16,
    w: 76,
    d: 4,
    floor: F.TILES,
    area: 'none',
    dressing: 'hospital',
  });
  b.label('STAFF ONLY', 40, 17.5, 22, RED);
  b.label('━━ EMERGENCY ━━', 22, 16.5, 12, RED);
  b.label('━━ EMERGENCY ━━', 62, 18.6, 12, RED);
  gurney(14, 16);
  gurney(46, 19);
  gurney(64, 16);
  b.prop('bench', 33, 19, 2, 1);
  b.prop('shelf', 76, 16, 1, 1);
  for (const x of [10, 22, 34, 46, 58, 70]) b.lamp(x, 17.5);
  // Doors from the public side into the corridor.
  b.carve(28, 20, 30, 29, F.TILES); // ER → corridor
  b.carve(70, 20, 73, 23, F.TILES); // lobby → corridor
  b.label('STAFF', 71.5, 22, 14, RED);
  b.label('STAFF', 29, 25, 14, RED, E);
  // Supply room.
  b.carve(8, 15, 9, 15, F.TILES);
  b.carve(4, 4, 14, 14, F.TILES);
  b.prop('shelf', 4, 5, 1, 8);
  b.prop('shelf', 7, 5, 6, 1);
  b.prop('shelf', 14, 5, 1, 6);
  b.pick('medkit', 6, 9);
  b.pick('medkit', 12, 12);
  b.label('SUPPLIES', 9, 11, 14, MINT);
  // On-call room: an optional side room at the far end.
  b.carve(24, 15, 26, 15, F.TILES);
  b.carve(17, 4, 34, 14, F.TILES);
  for (const x of [18, 22, 29, 33]) b.prop('bed', x, 5, 1, 2, { color: 0xfff1f0 });
  b.prop('desk', 18, 12, 2, 1);
  b.prop('shelf', 33, 10, 1, 4);
  b.pick('medkit', 30, 5);
  b.pick('ammo', 19, 10);
  b.label('ON-CALL', 25.5, 9, 18, MINT);
  b.lamp(25.5, 7);
  // Everyone who napped on break got up at 3 and walked out (lore 1): off the route, there to be found.
  b.trail(25, 13, S);
  b.trail(27, 17.5, E);
  b.trail(34, 17.5, E);
  // Quiet room (chapel): dark, a little ammo.
  b.carve(41, 15, 43, 15, F.TILES);
  b.carve(37, 4, 48, 14, F.WOOD);
  for (const z of [7, 10]) {
    b.prop('bench', 38, z, 4, 1);
    b.prop('bench', 44, z, 4, 1);
  }
  b.pick('ammo', 42, 5);
  b.pick('firebomb', 43, 5); // off-route reward
  b.label('QUIET ROOM', 42.5, 12.5, 14, LAV);
  // Lab (rifle).
  b.carve(56, 15, 58, 15, F.TILES);
  b.carve(51, 4, 64, 14, F.TILES);
  b.prop('counter', 52, 7, 5, 1, { color: 0xe8f4f0 });
  b.prop('counter', 59, 7, 5, 1, { color: 0xe8f4f0 });
  b.prop('counter', 53, 11, 1, 3, { color: 0xe8f4f0 });
  b.pick('shotgun', 62, 5);
  b.pick('rifle', 63, 5);
  b.pick('smg', 64, 5);
  b.pick('ammo', 63, 4);
  b.pick('ammo', 52, 5);
  b.label('PATH LAB', 57.5, 10, 16, SKY);
  b.lamp(57.5, 9);
  // Break room (coffee machines), with a side door into the elevator lobby.
  b.carve(71, 15, 73, 15, F.TILES);
  b.carve(67, 4, 78, 14, F.TILES);
  b.carve(79, 7, 79, 9, F.TILES);
  b.prop('counter', 67, 4, 6, 1, { color: 0xd8c2a0 });
  b.prop('terminal', 73, 4, 1, 1, { color: 0x6e4a32, look: 'coffee' });
  b.prop('desk', 70, 8, 2, 1, { look: 'table' });
  b.prop('desk', 70, 9, 2, 1, { look: 'table' });
  b.prop('desk', 75, 11, 2, 1);
  b.pick('ammo', 77, 5);
  b.pick('ammo', 76, 5);
  b.pick('ammo', 68, 13);
  b.label('BREAK ROOM', 72.5, 12.8, 14, MINT);
  b.lamp(72, 10);
  // Records and storage, south side.
  b.carve(8, 20, 9, 20, F.TILES);
  b.carve(4, 21, 14, 27, F.TILES);
  // Steel shelving full of files.
  b.prop('shelf', 5, 22, 1, 5, { color: 0x9aa6b8, look: 'books' });
  b.prop('shelf', 8, 23, 5, 1, { color: 0x9aa6b8, look: 'books' });
  b.prop('shelf', 8, 26, 5, 1, { color: 0x9aa6b8, look: 'books' });
  b.pick('ammo', 13, 27);
  b.label('RECORDS', 9.5, 24.6, 12, MINT);
  b.carve(20, 20, 21, 20, F.TILES);
  lay.zone('staff_storage', {
    x: 16,
    z: 21,
    w: 11,
    d: 7,
    floor: F.TILES,
    area: 'none',
    dressing: 'hospital',
  });
  b.prop('shelf', 17, 22, 1, 1, { look: 'shelf_kit', skin: 'warehouse' });
  b.prop('shelf', 25, 26, 1, 1, { look: 'shelf_kit', skin: 'warehouse' });
  b.prop('shelf', 23, 22, 3, 1);
  b.pick('medkit', 17, 27);
  // Nurses' station (keycard by the coffee machine, handover sheet).
  b.carve(36, 20, 52, 20, F.TILES);
  b.carve(32, 21, 56, 26, F.TILES);
  b.prop('counter', 36, 22, 14, 1, { color: 0x9fe3cf });
  b.prop('counter', 49, 23, 1, 2, { color: 0x9fe3cf });
  b.prop('terminal', 55, 21, 1, 1, { color: 0x6e4a32, look: 'coffee' }); // the keycard is beside it
  b.prop('desk', 38, 25, 2, 1);
  b.prop('desk', 44, 25, 2, 1);
  b.prop('shelf', 32, 21, 1, 4);
  b.item('keycard', 'keycard', 54, 21, 'staff keycard');
  b.note(
    41,
    23,
    'Handover sheet',
    'Everyone on nights is fine. Everyone who napped on break got up at 3 and walked out humming. Lesson: NEVER nap on break. Sister Agnes',
  );
  b.label("NURSES' STATION", 44, 20.6, 16, MINT);
  b.lamp(44, 24);
  // In from the lobby the station is west; out of it, the corridor runs east straight into the lift lobby.
  b.waysign('hang', 71, 17, WEST, { text: 'NURSES', color: WS_HOSP });
  b.waysign('hang', 52, 18, S, { text: 'NURSES', color: WS_HOSP });
  b.waysign('hang', 57, 18, E, { text: 'STAFF ELEVATOR', color: WS_HOSP });

  // ------------------------------------------------------------------
  // 6. Staff elevator lobby (crescendo 1: the muzak holdout) and the fire stairs
  // ------------------------------------------------------------------
  b.carve(80, 7, 92, 11, F.TILES);
  b.carve(80, 12, 98, 22, F.TILES);
  b.carve(84, 23, 87, 23, F.TILES);
  b.carve(93, 23, 96, 23, F.TILES); // two ways in from the main lobby
  // The car comes down to the muzak and faults with its doors shut: it never opens. Fault mode
  // releases the fire stairs beside it, and that is the way up.
  b.door(85, 6, 88, 6, 'lift', 'STAFF ELEVATOR');
  const elevButton = b.obj('terminal', 90, 7, 'Call the staff elevator (muzak!)');
  // Fire stairs: locked while the elevator is in service. Two wide, rising north to the 2F hall.
  b.carve(94, 9, 95, 10, F.TILES);
  b.stairs(94, 6, 95, 8, '-z', F.TILES);
  const fireDoor = b.door(94, 11, 95, 11, 'shutter', 'FIRE STAIRS');
  gurney(83, 13);
  gurney(91, 16);
  gurney(85, 18, 1, 2);
  b.prop('shelf', 97, 15, 1, 3, { color: 0xffd0a8 });
  b.prop('bush', 81, 15);
  b.prop('bush', 96, 20);
  b.prop('bench', 88, 19, 3, 1);
  b.prop('desk', 81, 20, 2, 1);
  b.pick('ammo', 82, 8);
  b.pick('ammo', 83, 8);
  b.pick('ammo', 98, 21);
  b.pick('ammo', 98, 22);
  b.pick('medkit', 91, 21);
  b.pick('medkit', 80, 22);
  b.pick('rattle', 84, 8); // before the muzak holdout
  b.label('STAFF ELEVATOR', 87, 9.5, 18, GOLD);
  b.label('STAFF CARD REQUIRED', 87, 11.2, 11, RED);
  b.label('FIRE STAIRS', 94.5, 12.8, 12, RED);
  // The fire stairs are signed, on the wall beside their door.
  b.deco('sign', 96.5, 12, {
    y: 1.5,
    w: 0.9,
    h: 0.5,
    text: 'LOCKED WHILE ELEVATOR IN SERVICE',
    color: 0xffffff,
    color2: 0xe03131,
  });
  b.label('UP: FLOOR 2', 94.5, 9.6, 10, GOLD, N);
  for (const [x, z] of [
    [84, 14],
    [94, 17],
    [84, 21],
    [92, 21],
    [89, 9],
    [94.5, 9.5],
  ])
    b.lamp(x, z);
  b.waysign('hang', 93, 14, N, { text: 'FIRE STAIRS', color: WS_HOSP });

  // ------------------------------------------------------------------
  // 7. Bay inlet (water under the skybridge)
  // ------------------------------------------------------------------
  b.carve(100, 2, 121, 70, F.WATER);

  // ------------------------------------------------------------------
  // 8. Galleria ground floor: Security, arcade, food court, kitchens
  // ------------------------------------------------------------------
  // Security: CCTV wall and the breaker panel on the back wall.
  lay.zone('mall_security', {
    x: 134,
    z: 8,
    w: 17,
    d: 11,
    floor: F.INTERIOR,
    area: 'office',
    dressing: 'office',
  });
  const breaker = b.obj('lever', 142, 8, 'Throw the breakers');
  b.prop('counter', 135, 12, 6, 1, { color: 0x6a7080 });
  b.prop('terminal', 135, 11, 1, 1, { look: 'console_kit', skin: 'industrial' });
  b.prop('terminal', 137, 11, 1, 1, { look: 'console_kit', skin: 'industrial' });
  b.prop('terminal', 139, 11, 1, 1, { look: 'console_kit', skin: 'industrial' });
  b.prop('shelf', 150, 9, 1, 5);
  b.prop('desk', 146, 14, 2, 1, { look: 'desk_kit', skin: 'office' });
  b.pick('medkit', 134, 18);
  b.pick('medkit', 135, 18);
  b.pick('ammo', 148, 18);
  b.pick('ammo', 147, 18);
  b.pick('ammo', 146, 18);
  b.pick('magnum', 137, 18);
  b.pick('launcher', 138, 18);
  b.pick('rifle', 139, 18); // before the freight lift finale
  b.pick('machete', 140, 18);
  b.label('MALL SECURITY', 142, 15.5, 16, CREAM);
  b.label('BREAKERS', 142, 9.6, 12, GOLD);
  b.lamp(142, 13);
  // The fire shutter in Security's east wall came down with the power; the breakers raise it. Past it
  // a staff corridor runs under Bun Bun Toys to Plumley's (the police barricaded the dock from inside).
  const plumShutter = b.door(151, 15, 151, 16, 'shutter', "PLUMLEY'S");
  b.label("STAFF: PLUMLEY'S", 148.5, 17.4, 9, PINK, E);
  b.waysign('board', 148, 15, E, { text: "PLUMLEY'S", color: WS_PLUM });
  // Star Arcade, under the toy store.
  b.carve(141, 19, 143, 21, F.INTERIOR);
  lay.zone('star_arcade', {
    x: 126,
    z: 22,
    w: 35,
    d: 16,
    floor: F.INTERIOR,
    area: 'cineplex',
    dressing: 'arcade',
  });
  // Cabinets in pairs, back to back, screens to the aisles.
  for (const z of [24, 28, 32])
    for (const x of [129, 133, 137, 147, 151, 155]) {
      const color = [0xff3df0, 0x3dd8ff, 0xfff27a, 0x7cff6b][(x + z) % 4];
      b.prop('terminal', x, z, 1, 1, { color });
      b.prop('terminal', x, z + 1, 1, 1, { color, rot: N });
    }
  b.prop('counter', 126, 36, 3, 1, { color: 0xff3df0 });
  b.prop('shelf', 160, 33, 1, 3);
  b.pick('ammo', 127, 23);
  b.pick('ammo', 159, 23);
  b.label('INSERT COIN', 142.5, 34.5, 30, MAGENTA);
  b.label('INSERT COIN', 142.5, 27.5, 16, MAGENTA);
  b.label('STAR ARCADE', 142.5, 31, 14, SKY);
  for (const [x, z] of [
    [131, 30],
    [154, 30],
    [142, 25],
    [142, 36],
  ])
    b.lamp(x, z);
  // The arcade's glow leads on to Security: neon by the passage in its north wall.
  b.waysign('neon', 140, 22, E, { wall: '-z', text: 'SECURITY', color: WS_ARCADE });
  b.carve(128, 38, 131, 39, F.INTERIOR);
  b.carve(155, 38, 158, 39, F.INTERIOR); // arcade ↔ food court
  // Food court atrium: the mezzanine ring is overhead, the middle is open to the broken skylight.
  lay.zone('food_court', {
    x: 124,
    z: 40,
    w: 39,
    d: 29,
    floor: F.INTERIOR,
    area: 'diner',
    dressing: 'diner',
  });
  b.paint(131, 46, 155, 68, F.SIDEWALK); // under the open skylight
  // Escalators up to the mezzanine (west and east), with glass balustrades.
  b.stairs(131, 56, 133, 57, '-x', F.TILES);
  b.prop('barrier', 131, 55, 3, 1, { look: 'glass' });
  b.prop('barrier', 131, 58, 3, 1, { look: 'glass' });
  b.stairs(153, 50, 155, 51, '+x', F.TILES);
  b.prop('barrier', 153, 49, 3, 1, { look: 'glass' });
  b.prop('barrier', 153, 52, 3, 1, { look: 'glass' });
  // The dry fountain (the model fills a 2x2 block) and Larry's helicopter, stuck nose-up through the skylight
  // over the debris that came down with it.
  b.prop('fountain', 143, 58, 2, 2, { color: 0xd8d0c8 });
  b.label('DRY FOUNTAIN', 144, 62.5, 12, CREAM);
  b.prop('container', 137, 48, 2, 3, { color: 0xe86a5a, look: 'chopper' });
  b.prop('barrier', 140, 53, 2, 1, { look: 'glass' });
  b.prop('rock', 134, 50, 1, 1); // skylight debris
  // Tables in clusters, planters and the mezzanine's pillars.
  for (const [x, z] of [
    [127, 44],
    [127, 52],
    [127, 62],
    [159, 44],
    [159, 58],
    [148, 47],
    [150, 63],
    [137, 63],
  ]) {
    b.prop('desk', x, z, 2, 1, { color: 0xffe0b0, look: 'table' });
    b.prop('desk', x, z + 1, 2, 1, { color: 0xffe0b0, look: 'table' });
  }
  for (const [x, z] of [
    [145, 52],
    [134, 60],
  ])
    b.prop('bush', x, z, 2, 1);
  for (const [x, z] of [
    [130, 45],
    [156, 45],
    [130, 66],
    [156, 66],
  ])
    b.prop('pillar', x, z, 1, 1, { color: 0xffd0e0 });
  b.prop('bench', 124, 56, 1, 3);
  b.prop('bench', 161, 50, 1, 3);
  b.pick('ammo', 125, 41);
  b.pick('ammo', 162, 41);
  b.pick('medkit', 162, 67);
  b.label('FOOD COURT', 143, 49.5, 34, LEMON);
  // The skylight's glazing bars over the court, at the mezzanine's ceiling; the lamps under it hang from them as pendants.
  b.deco('atrium', 131, 46, { x1: 156, z1: 69, h: 2 * STOREY + 0.1 });
  for (const [x, z] of [
    [127, 48],
    [127, 58],
    [160, 48],
    [160, 60],
    [143, 54],
    [136, 62],
    [150, 58],
    [143, 66],
  ])
    b.lamp(x, z);
  // Off the court into the arcade (its west door; the breakers are past it).
  b.waysign('neon', 133, 40, WEST, { wall: '-z', text: 'STAR ARCADE', color: WS_ARCADE });
  // Food stall kitchens along the south wall (hidey-holes and horde lanes).
  for (const [x0, name, col] of [
    [124, 'NOODLES', PINK],
    [131, 'TACO TACO', LEMON],
    [146, 'BUBBLE TEA', MINT],
    [153, 'PRETZEL', GOLD],
  ] as const) {
    b.carve(x0, 69, x0 + 5, 70, F.INTERIOR);
    b.carve(x0, 71, x0 + 5, 76, F.TILES);
    b.prop('counter', x0 + 2, 69, 4, 1, { color: 0xf0e2b6 });
    b.prop('shelf', x0 + 1, 76, 4, 1);
    b.label(name, x0 + 3, 67.8, 12, col);
    b.lamp(x0 + 3, 73.5); // a lit kitchen reads as worth a look from the court
  }
  b.pick('ammo', 125, 75);
  b.pick('ammo', 126, 75);
  b.pick('medkit', 149, 75);
  b.pick('ammo', 157, 74);
  b.pick('ammo', 157, 75);
  // Loading-dock corridor, under the dock catwalk. The police barricaded it from the dock side; it
  // gives when the team leaves the parking office, and the finale horde pours through it.
  const dockDoor = b.door(140, 69, 143, 69, 'barricade', 'MBPD: NO ENTRY');
  b.label('POLICE BARRICADE', 141.5, 67.6, 10, RED, N);
  b.carve(140, 70, 143, 79, F.CONCRETE);
  b.prop('pallet', 140, 73);
  b.prop('crate', 143, 76);
  b.pick('ammo', 143, 71);
  b.pick('medkit', 140, 78);
  b.label('LOADING DOCK', 141.5, 74, 14, GOLD, N);
  b.lamp(141.5, 71);
  b.lamp(141.5, 78);

  // ------------------------------------------------------------------
  // 9. Loading dock: the police evacuation point (the Big Hold On), truck yard, freight lift
  // ------------------------------------------------------------------
  // St. Marigold sent its awake patients and staff here by ambulance at 3:30; the police ran them down
  // the freight lift to the service tunnel and the rail yard, then left on the last car at 4:15. They
  // barricaded the corridor from the food court, left their rocket pod in a sandbag nest by the lift and
  // ran the lift's power cells flat; the spares are stashed round the dock. The team comes in from the
  // truck yard (from the car park, through the parking office). The Big Hold On is a scavenge finale
  // (L4D2 Dead Center): the timer stops at each quarter until another cell is picked up.
  // Lanes: A = bays 3-4 from the east yard, B = bays 1-2 from the west yard then the length of the dock,
  // C = the police corridor from the food court (the flank: specials and the Brute; outside the pod's arc).
  lay.zone('loading_dock', {
    x: 104,
    z: 80,
    w: 51,
    d: 17,
    floor: F.CONCRETE,
    area: 'industrial',
    dressing: 'industrial',
  });
  //
  //   x 104       114       124       134       144       154       164
  //  72 |c . cold storage . .|                 |C C|                       c = power cell
  //  77 |=|.|=|..|=| R R R R c (returns)        |C C|  (catwalk overhead, storey 1: cell at its west end)
  //  80 H . . . . . . . . . . . . . H . . . . . . . . . . . . . . . .///    H = ladders, /// = stairs up
  //  84 .    van     amb        car    POLICE CORRIDOR (C) . . . van  dd O|LIFT|  d = supply desk, O = button
  //  88 .  ~sb~      ~sb~       ~sb~      ~sb~           ~sb~ nn  *  f    |      * = stand, f = lift gate
  //  91 .  tents                                               G ##    |      G = Fizzbang Pod, facing SW
  //  95 .  BAY 1         BAY 2        BAY 3    BAY 4            . . c  (compactor)
  //  97 ####BBBB######BBBB##########BBBB####BBBB######################
  //  99 . lane B (west yard)  .|. lane A (centre yard) . . . . . . lane A (SE yard) . <gate
  //     (the police fence splits the yard at x 131)
  //
  // Truck bays in the south wall: the shutters are up and the yard is full of sleepers. A police fence
  // splits the yard in two, so the west half feeds bays 1 and 2 (lane B: in, then the length of the
  // dock past the cells) and the east half bays 3 and 4 (lane A: straight at the pod).
  b.carve(104, 99, 163, 106, F.ASPHALT);
  b.walls(103, 97, 164, 107, WALL.FENCE, 3.2);
  b.fill(131, 99, 131, 106);
  b.walls(131, 99, 131, 106, WALL.FENCE, 3.2);
  b.label('POLICE LINE', 133, 103, 9, RED, E);
  for (const [x0, n] of [
    [110, 1],
    [126, 2],
    [136, 3],
    [144, 4],
  ] as const) {
    b.carve(x0, 97, x0 + 3, 98, F.CONCRETE);
    b.label(`BAY ${n}`, x0 + 2, 95.4, 12, GOLD);
    b.lamp(x0 + 2, 99.6); // each bay lit from the yard side: the lanes read from the pod
  }
  b.prop('truck', 105, 104, 8, 2, { color: 0xf0e2b6 });
  b.prop('container', 118, 104, 6, 2, { color: 0x8fb4c6 });
  b.prop('pallet', 124, 101);
  b.prop('pallet', 138, 105);
  b.prop('car', 150, 100, 2, 1, { color: 0x3a5fd0 });
  // Back-of-house pockets round the dock, dead ends now: the spare power cells were stashed in them.
  b.carve(106, 72, 121, 76, F.TILES); // cold storage (NW)
  b.carve(110, 77, 112, 79, F.TILES);
  b.carve(117, 77, 118, 79, F.TILES);
  b.prop('shelf', 107, 72, 6, 1, { color: 0xd8efe8 });
  b.prop('shelf', 114, 72, 6, 1, { color: 0xd8efe8 });
  b.prop('crate', 120, 75);
  b.label('COLD STORAGE', 114, 74.5, 14, SKY);
  b.carve(155, 94, 163, 96, F.CONCRETE); // compactor (SE), round the corner from the pod
  b.prop('dumpster', 160, 94, 2, 1);
  b.label('COMPACTOR', 158, 95.8, 10, CREAM);
  // Returns nook under the catwalk, by the mid-span ladder.
  b.carve(120, 77, 127, 78, F.CONCRETE);
  b.carve(120, 79, 121, 79, F.CONCRETE);
  b.prop('pallet', 123, 77, 2, 1);
  b.label('RETURNS', 120.5, 80.6, 10, CREAM);
  // The power cells (the catwalk's is with storey 1): the near one first, the far ones up the long lane B.
  b.item('part', 'cell', 106, 75, 'power cell');
  b.label('SPARE CELL', 107, 76.4, 8, GOLD);
  b.item('part', 'cell', 127, 78, 'power cell');
  b.label('SPARE CELL', 126, 77.2, 8, GOLD);
  b.item('part', 'cell', 162, 95, 'power cell');
  b.label('SPARE CELL', 162, 96.6, 8, GOLD);
  // Dock floor. Solid cover (vans, the ambulance, a car) stands along the north wall between the
  // pocket mouths, where the runners go; the middle stays clear for the pod, with only low broken
  // sandbags (see-through cover, never a wall) and the triage tents tucked in the dead-end west end.
  // Police vans (the ambulance look on a dark body) and an ambulance.
  b.prop('van', 113, 81, 3, 1, { look: 'van_kit', skin: 'police' });
  b.prop('van', 124, 81, 3, 1, { look: 'van_kit', skin: 'ambulance' });
  b.prop('car', 134, 81, 2, 1, { look: 'car_kit', skin: 'taxi' });
  b.prop('van', 145, 81, 3, 1, { look: 'van_kit', skin: 'police' });
  for (const z of [89, 91, 94]) b.prop('tent', 104, z, 2, 2, { color: 0xe8f0ee }); // triage tents
  for (const [x, z] of [
    [110, 88],
    [119, 91],
    [127, 86],
    [134, 92],
    [141, 87],
  ] as const)
    b.prop('barrier', x, z, 2, 1, { color: 0xc9b38a, look: 'sandbags' });
  b.label('MBPD EVACUATION POINT', 128, 90, 18, LEMON);
  b.label('ST. MARIGOLD OVERFLOW', 107, 92, 9, MINT, E);
  b.label('BAYSIDE GALLERIA DELIVERIES', 124, 84.5, 16, CREAM);
  b.label('POLICE CORRIDOR', 141.5, 81.6, 10, RED);
  // Lane C's name where the team can see it from the nest: lit, on the wall west of the corridor's mouth, under the catwalk.
  b.deco('lightbox', 138.5, 80, {
    y: 2.6,
    w: 2,
    h: 0.8,
    text: 'POLICE CORRIDOR',
    color: 0xffffff,
    color2: 0xe03131,
  });
  b.pick('ammo', 105, 81);
  b.pick('ammo', 128, 95);
  for (const [x, z] of [
    [108, 84],
    [118, 87],
    [128, 93],
    [138, 85],
    [146, 90],
    [113, 95],
    [141, 82],
    [114, 76],
    [109, 74],
    [124, 79],
    [159, 95],
    [118, 102],
    [140, 104],
    [157, 102],
  ])
    b.lamp(x, z);
  // Way in from the yard gate: west along the yard, north through bay 4 to the lift button. The police's boards
  // (the yard's walls are chain-link); on the dock the lift's own lit sign takes over.
  b.waysign('board', 160, 101, WEST, { text: 'EVAC POINT 2', color: WS_MBPD });
  b.waysign('board', 146, 100, N, { text: 'FREIGHT LIFT', color: WS_MBPD });
  b.label('YARD GATE', 162, 102.6, 10, CREAM, WEST);
  // Dock catwalk access: a ladder at the west end and mid-span, stairs at the east end (catwalk is storey 1).
  b.ladder(108, 80, '-z');
  b.ladder(130, 80, '-z');
  b.stairs(151, 80, 153, 81, '-x');
  b.prop('barrier', 151, 82, 3, 1);
  b.label('CATWALK', 108.5, 81.6, 10, CREAM);
  b.label('CATWALK', 130.5, 81.6, 10, CREAM);
  b.label('CATWALK', 152, 83.4, 10, CREAM);
  // Freight lift (end safe room) behind its gate. The police ran its cells flat: it needs four.
  b.carve(156, 84, 163, 92, F.SAFE);
  const liftButton = b.obj('terminal', 154, 85, 'Call the freight lift');
  const liftGate = b.door(155, 86, 155, 89, 'fence', 'FREIGHT LIFT');
  b.label('FREIGHT LIFT', 160, 87, 18, GOLD);
  b.label('TO SERVICE TUNNEL', 160, 89.5, 11, CREAM);
  b.label('NEEDS 4 POWER CELLS', 160, 91.4, 9, RED);
  // The finale's rule on the lift wall, over the call button.
  b.deco('lightbox', 155, 84.6, {
    rot: WEST,
    y: 2.4,
    w: 1.2,
    h: 0.8,
    text: 'NEEDS 4 POWER CELLS',
    color: 0xffffff,
    color2: 0xe03131,
  });
  b.lamp(160, 88);
  // The stand by the button: the police's supply desk (stocked for the wait, before it, not after).
  b.prop('desk', 149, 84, 2, 1, { color: 0x3a5fd0 });
  b.label('MBPD SUPPLIES', 150, 83.2, 8, SKY);
  for (const x of [149, 150, 151, 152]) b.pick('medkit', x, 85);
  b.pick('ammo', 151, 84);
  b.pick('ammo', 152, 84);
  b.pick('ammo', 152, 86);
  b.pick('firebomb', 149, 86);
  b.pick('rattle', 150, 86);
  b.pick('firebomb', 151, 86);
  b.lamp(150.5, 86.5);
  // The Fizzbang Pod's nest in the dock's south-east corner beside the lift: the wall at its back, broken
  // sandbags on its flanks, facing south-west. Its 80 degrees either way take in bays 1-4 and the whole
  // length of the dock; the police corridor's mouth (lane C, north-west) stays just outside it.
  b.mount('rockets', 153, 91, '-x+z');
  b.prop('barrier', 151, 88, 2, 1, { color: 0xc9b38a, look: 'sandbags' });
  b.prop('barrier', 154, 92, 1, 2, { color: 0xc9b38a, look: 'sandbags' });
  b.label('FIZZBANG POD: MBPD', 151, 90, 8, SKY, N);
  b.label('FACE THE BAYS', 149.5, 93.6, 11, RED);

  // ------------------------------------------------------------------
  // 9b. Staff corridor and Plumley's ground floor: Cosmetics & Perfume, Shoes & Handbags
  // ------------------------------------------------------------------
  // Plumley's is the Galleria's old department store (x 165-203). Its ground floor is two halls split
  // by the perfume wall: in at the north-west, south-east through the perfume counters (tight, shotgun
  // range), through the mirror panel the sleepers walked into, then west through shoes to the
  // escalator up by the west wall. The far east (the Snoozle tower, round the wall's end) is optional.
  b.carve(152, 15, 166, 16, F.INTERIOR);
  b.pick('ammo', 158, 16);
  b.label('STAFF CORRIDOR', 159, 15.5, 9, CREAM, E);
  b.lamp(154, 16);
  b.lamp(164, 15.5);
  lay.zone('plumleys_ground', {
    x: 167,
    z: 4,
    w: 36,
    d: 45,
    floor: F.INTERIOR,
    area: 'boardwalk_shop',
    dressing: 'retail',
  });
  b.paint(167, 27, 202, 48, F.WOOD);
  b.fill(167, 26, 196, 26); // the perfume wall
  b.carve(181, 26, 183, 26, F.INTERIOR); // its smashed mirror panel
  b.label('MIND THE GLASS', 182, 24.6, 8, CREAM, S);
  b.lamp(182, 25);
  // Perfume and cosmetics islands (two counters back to back), with pastel bottle-display plinths.
  for (const x of [171, 178, 185, 192])
    for (const z of [7, 12, 20]) {
      const color = x % 2 ? 0xffd0e0 : 0xfff1c9;
      b.prop('counter', x, z, 3, 1, { color });
      b.prop('counter', x, z + 1, 3, 1, { color });
    }
  for (const [x, z] of [
    [175, 5],
    [189, 16],
    [182, 23],
    [196, 9],
    [169, 22],
  ])
    b.prop('counter', x, z, 1, 1, { color: pastel() });
  // A Snoozle display stand.
  b.prop('shelf', 199, 6, 2, 1, { color: 0xffb3d1 });
  b.prop('shelf', 199, 7, 2, 1, { color: 0xffb3d1 });
  b.pick('shotgun', 201, 5);
  b.pick('ammo', 202, 5);
  b.pick('ammo', 168, 5);
  b.pick('medkit', 201, 24);
  b.label("PLUMLEY'S", 184, 16.5, 30, PINK, E);
  b.label('COSMETICS & PERFUME', 184, 10, 12, LEMON, E);
  b.label('SNOOZLE SAYS: SMELL DREAMY', 199.5, 9.4, 8, PINK, S);
  for (const [x, z] of [
    [171, 16],
    [181, 10],
    [188, 18],
    [196, 12],
    [200, 22],
  ])
    b.lamp(x, z);
  // Plumley's aisle boards, out for the late opening: in at the staff door, then the mirror gap.
  b.waysign('board', 174, 17, E, { text: 'HOME & BEDDING', color: WS_PLUM });
  // At the aisle between the counters, facing the way in from the staff door (west): turn right for the mirror gap.
  b.waysign('board', 183, 18, S, { face: WEST, text: 'HOME & BEDDING', color: WS_PLUM });
  // The sleepers walked straight through the mirror panel.
  for (const z of [17, 22, 26.5]) b.trail(182, z, S);
  // Shoes and handbags: shoe walls and fitting benches, a fitting-room pocket on the south wall.
  for (const x of [173, 179, 185, 191]) b.prop('shelf', x, 30, 1, 7, { color: 0xe8dcff });
  for (const x of [176, 188]) b.prop('bench', x, 40, 3, 1);
  b.prop('counter', 196, 36, 1, 4, { color: 0xc9b8ff });
  b.fill(185, 43, 197, 43);
  b.carve(190, 43, 191, 43, F.WOOD); // fitting rooms
  b.fill(185, 44, 185, 48);
  b.fill(197, 44, 197, 48);
  for (const x of [188, 194]) b.prop('shelf', x, 46, 1, 3, { color: 0xffb3d1 }); // curtains
  b.pick('armor', 196, 48);
  b.pick('ammo', 186, 48); // off-route reward
  b.label('FITTING ROOMS', 190.5, 45.4, 9, PINK, N);
  b.label('SHOES & HANDBAGS', 184, 34, 14, LEMON, WEST);
  // The escalator up to Home & Bedding, against the west wall (it rises north).
  b.fill(167, 38, 169, 39);
  b.fill(169, 40, 169, 42);
  b.stairs(167, 40, 168, 42, '-z', F.TILES);
  b.note(
    171,
    47,
    'Customer service board',
    'SWEET DREAMS NIGHT LATE OPENING till 3 a.m.! Free Hush Pillow Mist with every pillow, courtesy of Dreamwell. [pen:] Bob from Bedding dozed off on Bed 4 at 2:50.',
    'whiteboard',
  );
  b.pick('medkit', 170, 47);
  b.pick('ammo', 169, 44);
  for (const [x, z] of [
    [199, 31],
    [190, 36],
    [180, 41],
    [169, 45],
    [191, 46],
  ])
    b.lamp(x, z);
  b.waysign('board', 180, 42, WEST, { text: 'ESCALATOR', color: WS_PLUM });

  // ------------------------------------------------------------------
  // 9c. Galleria Parking, ground deck, and the parking office (checkpoint)
  // ------------------------------------------------------------------
  // Three decks (x 166-224, z 54-106): ground, level 1 and the open roof (storey 2). The team comes
  // down from the roof: the roof is crossed corner to corner (NE footbridge → SW ramp), level 1 along
  // its south side (SW → the SE ramp), and the ground deck back west to the office. St. Marigold's ambulances queued nose to tail all the
  // way up for the evacuation point. Enclosed and dim below the roof: flashlight decks, mid sightlines.
  b.walls(166, 54, 224, 106, WALL.BUILDING, TERRACE);
  b.walls(165, 51, 224, 53, WALL.FENCE, 2.5); // the service lane under the footbridge
  lay.zone('galleria_park_g', {
    x: 167,
    z: 55,
    w: 57,
    d: 51,
    floor: F.CONCRETE,
    area: 'garage',
    dressing: 'garage',
  });
  const parkGLamps = b.lamps.length;
  lay.parkingDeck({
    id: 'galleria_park_g_north',
    lv: 0,
    x0: 168,
    z0: 55,
    x1: 216,
    z1: 62,
    kind: 'indoor',
    pillarEvery: 0,
    occupancy: 0.45,
    seed: 201,
  });
  b.lamps.length = parkGLamps; // preserve dim flashlight deck
  const pillars = () => {
    for (const x of [176, 186, 196, 206])
      for (const z of [64, 74, 84, 94]) b.prop('pillar', x, z, 1, 1, { color: 0x9aa6b0 });
  };
  pillars();
  // The ramp up from the ground deck to level 1 (south-east corner; it rises north).
  b.fill(219, 98, 219, 103);
  b.stairs(220, 98, 223, 103, '-z');
  b.label('GROUND: PARKING OFFICE', 216.5, 104.6, 9, GOLD, WEST);
  // Ground deck: ambulances, a police car, rows of parked cars.
  for (const [x, z, skin] of [
    [210, 70, 'ambulance'],
    [200, 78, 'ambulance'],
    [190, 86, 'delivery'],
    [214, 88, 'police'],
  ] as const)
    b.prop('van', x, z, 3, 1, { look: 'van_kit', skin });
  for (const x of [179, 182, 192, 195, 201, 211])
    b.prop('car', x, 103, 1, 2, { color: PASTEL[(x + 2) % 5] });
  // One Snoozle alarm car (docs/booby-traps.html) on the run west to the office: the last one on the decks.
  for (const [x, z] of [
    [181, 69],
    [193, 69],
    [181, 79],
    [212, 79],
    [188, 97],
    [200, 97],
  ]) {
    const o = { color: PASTEL[(x + z) % 5] };
    if (x === 188 && z === 97) b.alarmCar(x, z, 2, 1, o);
    else b.prop('car', x, z, 2, 1, o);
  }
  b.prop('terminal', 178, 89);
  b.prop('barrier', 177, 86, 1, 3); // pay machine, queue rail
  b.pick('ammo', 222, 75);
  b.pick('medkit', 205, 104);
  b.pick('ammo', 187, 104);
  b.label('LEVEL G', 205, 66, 22, CREAM, WEST);
  b.label('EVAC QUEUE', 196, 82, 12, RED, WEST);
  for (const [x, z] of [
    [214, 67],
    [200, 72],
    [186, 80],
    [176, 90],
  ])
    b.lamp(x, z);
  // The police sprayed the evacuation route on the deck's walls: west from the ramp's foot to the office door.
  b.waysign('spray', 208, 105, WEST, { wall: '+z', text: 'PARKING OFFICE', color: WS_MBPD });
  b.waysign('spray', 174, 95, WEST, { wall: '+z', text: 'PARKING OFFICE', color: WS_MBPD });
  // The parking office (checkpoint safe room), south-west corner: in from the deck, out to the truck yard.
  b.fill(167, 96, 176, 96);
  b.fill(176, 97, 176, 105);
  lay.zone('parking_office', {
    x: 167,
    z: 97,
    w: 9,
    d: 9,
    floor: F.SAFE,
    area: 'office',
    dressing: 'office',
  });
  const officeEntry = b.door(171, 96, 172, 96, 'shutter', 'PARKING OFFICE');
  const officeExit = b.door(166, 100, 166, 101, 'shutter', 'YARD GATE');
  b.carve(164, 100, 165, 101, F.CONCRETE); // the gate through the yard fence
  b.prop('counter', 173, 98, 1, 3, { color: 0x9aa6b8 });
  b.prop('terminal', 175, 98);
  b.prop('desk', 174, 104, 2, 1);
  const officeLever = b.obj('lever', 167, 98, 'Open the yard gate');
  b.note(
    173,
    101,
    'MBPD clipboard',
    'EVAC POINT 2, Galleria dock. 61 awake folks down the freight lift to the rail yard. Last car 4:15. Lift cells flat, spares stashed round the dock. Pod in the nest by the lift, leave it. The lift CHIMES all the way up. They come for the chime. Face the bays, mind the corridor. Sgt. Tuttle',
    'clipboard',
  );
  for (const x of [168, 169, 170, 171]) b.pick('medkit', x, 105);
  b.pick('ammo', 172, 105);
  b.pick('ammo', 173, 105);
  b.pick('ammo', 175, 102);
  b.pick('rifle', 175, 100);
  b.pick('autoshotgun', 175, 101);
  b.pick('shotgun', 168, 103);
  b.pick('smg', 169, 103);
  b.pick('launcher', 170, 103);
  b.pick('armor', 175, 97);
  b.pick('firebomb', 167, 105);
  b.pick('rattle', 172, 103);
  b.pick('machete', 174, 103);
  b.label('SAFE ROOM', 171, 99.5, 18, RED);
  b.label('PARKING OFFICE', 171, 104.2, 10, GOLD);
  b.label('PARKING OFFICE', 171.5, 94.6, 12, GOLD, N);
  b.lamp(171, 101);
  b.lamp(171.5, 94);

  // ==================================================================
  // STOREY 1: 2F wards, lower roofs, Bun Bun Toys, mezzanine, dock catwalk
  // ==================================================================
  b.level(1);
  wallUp(3, 3, 61, 36, ROOF); // the tower: walls run up to the roof
  wallUp(62, 3, 99, 36, TERRACE); // the east wing: up to the terrace

  // ------------------------------------------------------------------
  // 10. Floor 2: east hall (fire stairs arrive; elevator stuck), corridor A
  // ------------------------------------------------------------------
  lay.zone('floor2_east', {
    lv: 1,
    x: 80,
    z: 5,
    w: 18,
    d: 31,
    floor: F.TILES,
    area: 'none',
    dressing: 'hospital',
  });
  wallUp(85, 4, 88, 6, TERRACE); // the elevator shaft
  b.label('FLOOR 2', 90, 12, 40, SOUP);
  // The soup-lit Floor 2 sign on the lift shaft, square on to the stair head, and the stuck lift saying so.
  b.deco('lightbox', 89, 5.5, {
    rot: E,
    y: 2.2,
    w: 1,
    h: 1,
    text: 'FLOOR 2',
    color: 0x2b2540,
    color2: 0xf2a541,
  });
  b.deco('lightbox', 86.5, 7, {
    y: 2.3,
    w: 1.5,
    h: 0.5,
    text: 'ELEVATOR: FAULT',
    color: 0xffffff,
    color2: 0xe03131,
  });
  b.label('MMM... SOUP', 83, 25, 12, SOUP);
  gurney(90, 25);
  b.prop('bench', 96, 14, 1, 3);
  b.prop('shelf', 97, 30, 1, 3);
  b.pick('ammo', 96, 34);
  b.pick('medkit', 81, 8);
  b.lamp(90, 8);
  b.lamp(90, 20);
  b.lamp(90, 31);
  // Floor 2's blades are in the floor's soup orange.
  b.waysign('hang', 82, 21, WEST, { text: 'DAY ROOM', color: WS_SOUP });
  // Roof access D: stairs up to the skybridge terrace (locked until the roof doors give).
  wallUp(81, 29, 84, 33, TERRACE);
  b.stairs(82, 30, 83, 32, '+z', F.TILES);
  const hutD = b.door(82, 29, 83, 29, 'shutter', 'ROOF ACCESS D');
  b.label('ROOF ACCESS', 82.5, 27.6, 10, CREAM);
  // Fire exit onto the lobby roof (locked until the roof doors give).
  const fireExit = b.door(88, 36, 89, 36, 'shutter', 'FIRE EXIT');
  b.label('FIRE EXIT', 88.5, 34.6, 10, RED);
  // Corridor A runs west the whole length of the floor. The way on is only halfway: the day room,
  // whose stairs come up among the Sleep Clinic's pods. The west half (wards 2A-2C, patient rooms,
  // the west stair hall) is an optional loop with its own way up.
  lay.zone('corridor_a', {
    lv: 1,
    x: 9,
    z: 20,
    w: 71,
    d: 4,
    floor: F.TILES,
    area: 'none',
    dressing: 'hospital',
  });
  gurney(62, 20);
  gurney(52, 23);
  gurney(33, 20);
  gurney(18, 23);
  b.prop('bench', 40, 23, 2, 1);
  b.prop('bench', 24, 20, 2, 1);
  for (const x of [12, 24, 36, 48, 60, 72]) b.lamp(x, 21.5);
  b.waysign('hang', 50, 21, N, { text: 'DAY ROOM', color: WS_SOUP });
  // Wheelchairs left along the wall, and the slippers of the sleepers who walked west to the day room and up
  // its stairs toward the chime (lore 2).
  for (const x of [74, 64, 57]) b.prop('bench', x, 23, 1, 1, { color: 0x54506e });
  for (const [x, z, r] of [
    [72, 21.5, WEST],
    [62, 21.5, WEST],
    [54, 21.5, WEST],
    [50, 19.5, N],
    [45, 16.5, WEST],
  ])
    b.trail(x, z, r);

  // ------------------------------------------------------------------
  // 11. Floor 2: wards, patient rooms, day room and the soup, nurses' post
  // ------------------------------------------------------------------
  for (const [x0, x1] of [
    [10, 18],
    [21, 29],
    [32, 40],
    [43, 51],
    [54, 62],
    [65, 76],
  ]) {
    const mid = Math.floor((x0 + x1) / 2);
    b.carve(mid, 24, mid + 1, 24, F.TILES);
    b.carve(x0, 25, x1, 35, F.TILES);
    b.prop('bed', x0 + 1, 27, 1, 2, { color: 0xfff1f0 });
    b.prop('bed', x1 - 1, 31, 1, 2, { color: 0xfff1f0 });
    b.prop('desk', x0 + 1, 34, 1, 1);
  }
  b.pick('ammo', 12, 34);
  b.pick('medkit', 39, 26);
  b.pick('ammo', 60, 34);
  b.pick('medkit', 75, 26);
  b.label('WARD 2A', 14, 30, 12, MINT);
  b.label('WARD 2C', 36, 30, 12, MINT);
  b.label('WARD 2E', 58, 30, 12, MINT);
  // Patient rooms north of the corridor.
  for (const [x0, x1, door] of [
    [10, 21, 15],
    [24, 37, 30],
  ]) {
    b.carve(door, 19, door + 1, 19, F.TILES);
    b.carve(x0, 5, x1, 18, F.TILES);
    b.prop('bed', x0 + 1, 7, 1, 2, { color: 0xfff1f0 });
    b.prop('bed', x1 - 1, 7, 1, 2, { color: 0xfff1f0 });
    b.prop('bed', x0 + 1, 14, 1, 2, { color: 0xfff1f0 });
    b.prop('bed', x1 - 1, 14, 1, 2, { color: 0xfff1f0 });
    b.prop('desk', door, 11, 2, 1);
  }
  b.pick('ammo', 11, 17);
  b.pick('ammo', 36, 6);
  // Day room and soup kitchen.
  b.carve(46, 19, 54, 19, F.TILES);
  lay.zone('day_room', {
    lv: 1,
    x: 40,
    z: 5,
    w: 21,
    d: 14,
    floor: F.TILES,
    area: 'none',
    dressing: 'hospital',
  });
  for (const [x, z] of [
    [43, 8],
    [48, 8],
    [43, 13],
    [48, 13],
  ]) {
    b.prop('desk', x, z, 2, 1, { look: 'table' });
    b.prop('desk', x, z + 1, 2, 1, { look: 'table' });
  }
  b.prop('counter', 54, 6, 1, 9, { color: 0xf2c48d });
  b.prop('gen', 57, 9, 2, 2, { color: 0xf2a541, look: 'souppot' }); // the soup pot
  b.prop('shelf', 59, 15, 2, 1);
  b.pick('medkit', 59, 17);
  b.pick('ammo', 57, 6);
  b.label('DAY ROOM', 46, 11, 22, MINT);
  b.label('SOUP', 57.5, 12.5, 18, SOUP);
  b.lamp(46, 10.5);
  b.lamp(57, 14);
  // The main stairs up to Floor 3, against the day room's west wall: they come up in the pod ward.
  b.fill(42, 14, 42, 16);
  b.stairs(40, 14, 41, 16, '-z', F.TILES);
  b.label('STAIRS UP', 40.5, 18.2, 12, GOLD, N);
  b.label('FLOOR 3: SLEEP CLINIC', 44.5, 17.4, 8, LAV, N);
  b.pick('ammo', 45, 16);
  b.pick('medkit', 46, 16); // a dressing trolley before the clinic (the Night Nurse)
  // A Snoozle nightlight at the foot of the stairs, on the day room's west wall: its cone lies across
  // the bottom step, glowing at the team all the way in from the door. Shoot it before you climb.
  b.nightlight(40, 17, '+x');
  b.lamp(41, 18);
  b.waysign('hang', 44, 17, WEST, { text: 'SLEEP CLINIC', color: WS_SOUP });
  // Floor 2 nurses' post, with roof access E in its corner.
  b.carve(70, 19, 71, 19, F.TILES);
  b.carve(79, 12, 79, 14, F.TILES);
  b.carve(63, 5, 78, 18, F.TILES);
  wallUp(65, 4, 68, 9, TERRACE);
  b.stairs(66, 7, 67, 9, '-z', F.TILES);
  const hutE = b.door(66, 10, 67, 10, 'shutter', 'ROOF ACCESS E');
  wallUp(65, 10, 65, 10, TERRACE);
  wallUp(68, 10, 68, 10, TERRACE); // the shutter sits in the enclosure wall
  b.prop('counter', 71, 8, 6, 1, { color: 0x9fe3cf });
  b.prop('terminal', 76, 6);
  b.prop('bench', 72, 16, 3, 1);
  gurney(64, 15);
  b.pick('ammo', 77, 17);
  b.pick('smg', 73, 6);
  b.label("NURSES' POST 2", 72, 12, 18, SOUP);
  b.label('ROOF ACCESS', 66.5, 11.6, 10, CREAM);
  b.lamp(72, 11);
  // West stair hall: corridor A ends here, stairs up to the Sleep Clinic.
  b.carve(4, 5, 8, 35, F.TILES);
  wallUp(4, 5, 8, 9, ROOF);
  wallUp(4, 10, 4, 12, ROOF);
  wallUp(7, 10, 7, 12, ROOF);
  b.stairs(5, 10, 6, 12, '-z', F.TILES);
  b.prop('bench', 4, 28, 1, 2);
  b.prop('bench', 8, 31, 1, 1, { color: 0x54506e }); // a parked wheelchair
  b.label('STAIRS UP', 6.5, 15, 16, GOLD, N);
  b.label('FLOOR 3: SLEEP CLINIC', 6.5, 18, 8, LAV, N);
  b.lamp(6.5, 30);
  b.lamp(6.5, 16);

  // ------------------------------------------------------------------
  // 12. Lower roofs (storey 1): the ER roof (optional ladder route) and the lobby roof
  // ------------------------------------------------------------------
  b.carve(4, 37, 36, 62, F.CONCRETE); // ER roof
  b.open(37, 37, 37, 62); // a gap between the two roofs
  const HVAC = { color: 0xb8c4c8, look: 'hvac' } as const;
  b.prop('gen', 9, 41, 3, 2, HVAC);
  b.prop('gen', 24, 46, 3, 2, HVAC);
  b.prop('gen', 14, 52, 2, 2, HVAC);
  b.prop('pallet', 31, 40);
  b.prop('barrel', 32, 40);
  b.prop('pallet', 18, 58, 2, 1);
  b.prop('bench', 21, 61, 2, 1);
  // Larry's smoke-break ledge: a rifle perch over the ambulance bay.
  b.pick('rifle', 16, 61);
  b.pick('ammo', 17, 61);
  b.pick('medkit', 25, 61);
  b.pick('armor', 34, 39);
  b.note(
    20,
    60,
    'Thermos on the roof ledge',
    'Best seat in the house. You can see the helipad AND the Galleria skylight. Back in 10, just resting my eyes. L.',
  );
  b.label('LARRY WAS HERE', 20, 57.5, 12, GOLD);
  b.lamp(20, 59);
  b.carve(38, 37, 98, 64, F.CONCRETE); // lobby roof
  b.prop('gen', 46, 44, 3, 2, HVAC);
  b.prop('gen', 74, 48, 3, 2, HVAC);
  b.prop('gen', 90, 56, 2, 2, HVAC);
  b.prop('container', 58, 52, 4, 2, { color: 0x8fb4c6 });
  b.prop('barrel', 80, 40);
  b.prop('pallet', 81, 40);
  b.prop('pallet', 64, 60, 2, 1);
  b.pick('ammo', 96, 62);
  b.pick('ammo', 40, 63);
  // Ladders up the east wing's south wall to the skybridge terrace (storey 2).
  b.ladder(66, 37, '-z');
  b.ladder(92, 37, '-z');
  b.label('LADDER', 66.5, 39, 10, CREAM);
  b.label('LADDER', 92.5, 39, 10, CREAM);
  b.lamp(68.5, 39.5);
  b.lamp(94.5, 39.5);

  // ------------------------------------------------------------------
  // 13. Galleria storey 1: Bun Bun Toys, its stockroom (checkpoint), the mezzanine
  // ------------------------------------------------------------------
  wallUp(122, 2, 163, 39, ROOF);
  wallUp(122, 40, 163, 79, TERRACE);
  lay.zone('bun_bun_toys', {
    lv: 1,
    x: 136,
    z: 6,
    w: 27,
    d: 32,
    floor: F.WOOD,
    area: 'boardwalk_shop',
    dressing: 'retail',
  }); // Bun Bun Toys
  // The escalator foot: two flights down from the upper concourse.
  wallUp(153, 30, 153, 32, ROOF);
  wallUp(156, 30, 157, 32, ROOF);
  wallUp(160, 30, 160, 32, ROOF);
  b.stairs(154, 30, 155, 32, '-z', F.TILES);
  b.stairs(158, 30, 159, 32, '-z', F.TILES);
  // Snoozle plush displays.
  for (const [x, z] of [
    [139, 10],
    [149, 10],
    [139, 18],
    [149, 18],
  ]) {
    b.prop('shelf', x, z, 4, 1, { color: 0xffffff });
    b.prop('counter', x + 1, z + 1, 2, 1, { color: 0xffffff }); // a display table
  }
  b.prop('counter', 161, 8, 1, 5, { color: 0xffb3d1 });
  b.prop('counter', 145, 26, 2, 2, { color: 0xffb3d1, big: true }); // plush display island
  b.label('SNOOZLE PLUSH: 50% OFF', 149, 14.5, 12, PINK);
  b.label('BUN BUN TOYS', 149, 24, 22, LEMON);
  b.pick('ammo', 161, 36);
  b.pick('ammo', 137, 7);
  b.lamp(143, 14);
  b.lamp(155, 14);
  b.lamp(149, 34);
  b.lamp(140, 28);
  // The mall's blades: off the escalators, west to the stockroom door.
  b.waysign('hang', 148, 30, WEST, { text: 'STOCKROOM', color: WS_MALL });
  const stockEntry = b.door(135, 26, 135, 29, 'shutter', 'BUN BUN STOCKROOM');
  lay.zone('bun_bun_stockroom', {
    lv: 1,
    x: 124,
    z: 20,
    w: 11,
    d: 15,
    floor: F.SAFE,
    area: 'none',
    dressing: 'retail',
  });
  b.prop('shelf', 124, 21, 1, 6, { color: 0xffffff });
  b.prop('shelf', 134, 20, 1, 5, { color: 0xffffff });
  b.prop('shelf', 126, 31, 1, 1, { look: 'shelf_kit', skin: 'warehouse' });
  b.prop('pallet', 132, 23);
  b.prop('barrel', 133, 24, 1, 1, { color: 0xffffff });
  for (const x of [125, 126, 127, 128]) b.pick('medkit', x, 20);
  b.pick('ammo', 129, 20);
  b.pick('ammo', 130, 20);
  b.pick('ammo', 131, 20);
  b.pick('launcher', 125, 33);
  b.pick('shotgun', 126, 33);
  b.pick('rifle', 127, 33);
  b.pick('smg', 132, 33);
  b.pick('autoshotgun', 133, 33);
  b.pick('machete', 132, 31);
  b.pick('armor', 133, 21);
  b.pick('firebomb', 134, 33);
  const stockLever = b.obj('lever', 124, 34, 'Unbolt the back door');
  b.label('SAFE ROOM', 129.5, 24.5, 22, RED);
  b.label('STOCKROOM: PLUSHIES', 129.5, 30.5, 12, LEMON);
  b.lamp(129.5, 27);
  const stockDoor = b.door(128, 35, 131, 35, 'shutter', 'STOCKROOM BACK DOOR');
  b.carve(128, 36, 131, 39, F.INTERIOR);
  // The mezzanine: a ring around the open atrium, escalators down at the west and east.
  b.carve(124, 40, 162, 74, F.INTERIOR);
  b.open(131, 46, 155, 68);
  b.prop('bench', 124, 47, 1, 3);
  b.prop('bench', 161, 62, 1, 3);
  b.prop('bench', 136, 72, 3, 1);
  b.prop('bench', 148, 42, 3, 1);
  for (const [x, z] of [
    [124, 66],
    [162, 44],
    [124, 74],
    [162, 74],
  ])
    b.prop('bush', x, z);
  b.pick('ammo', 133, 41);
  b.pick('ammo', 134, 41);
  b.pick('medkit', 125, 52);
  b.label('MEZZANINE', 143, 42.6, 18, PINK);
  b.label('SKYLIGHT', 143, 71.5, 12, SKY);
  b.label('ESCALATOR DOWN', 128, 54.5, 10, GOLD);
  b.label('ESCALATOR DOWN', 158.5, 53.5, 10, GOLD);
  for (const [x, z] of [
    [127, 43],
    [143, 43],
    [159, 43],
    [127, 57],
    [159, 57],
    [127, 71],
    [143, 71],
    [159, 71],
  ])
    b.lamp(x, z);
  // Out of the stockroom's back door, south down the west side to the escalator down.
  b.waysign('hang', 129, 42, S, { text: 'FOOD COURT', color: WS_MALL });
  b.waysign('hang', 128, 55, E, { text: 'FOOD COURT', color: WS_MALL });
  // Dock catwalk: a perch over the finale, ladder at the west end and stairs at the east end.
  b.carve(106, 77, 150, 79, F.CONCRETE);
  b.carve(146, 80, 150, 81, F.CONCRETE);
  b.prop('crate', 115, 77);
  b.prop('crate', 132, 77);
  b.prop('pallet', 140, 77, 2, 1);
  b.pick('rifle', 124, 78);
  b.pick('ammo', 125, 78);
  b.pick('medkit', 136, 78);
  b.pick('ammo', 148, 81);
  b.label('CATWALK', 128, 78, 12, CREAM, E);
  b.lamp(110, 78);
  b.lamp(128, 78);
  b.lamp(147, 80);
  // The fourth power cell, at the catwalk's west end (up the west ladder): the furthest run, in full view of the pod.
  b.item('part', 'cell', 106, 77, 'power cell');
  b.label('SPARE CELL', 106.5, 79.2, 8, GOLD);

  // ------------------------------------------------------------------
  // 13b. Plumley's first floor: Home & Bedding and the Sweet Dreams Night sale
  // ------------------------------------------------------------------
  // Arrive at the south-west; north-east between the show beds, through the gap in the display wall,
  // south through Dreamwell's sale corner to the escalator up to the Cineplex. The linens along the
  // top (round the wall's north end) are a side loop.
  wallUp(165, 2, 203, 50, ROOF);
  lay.zone('plumleys_first', {
    lv: 1,
    x: 167,
    z: 4,
    w: 36,
    d: 45,
    floor: F.INTERIOR,
    area: 'boardwalk_shop',
    dressing: 'retail',
  });
  b.paint(167, 4, 202, 11, F.WOOD);
  b.fill(184, 12, 185, 48); // the display wall
  b.carve(184, 27, 185, 29, F.INTERIOR); // a gap halfway down it
  // Show beds: every one neatly made (a double bed with a blanket bench at its foot), one dented where Bob lay down.
  for (const x of [170, 175, 180])
    for (const z of [15, 23, 31]) {
      b.prop('bed', x, z, 2, 2, { color: pastel() });
      b.prop('bench', x, z + 2, 2, 1, { color: 0xb5894f });
    }
  b.label('BED 4', 176, 22.4, 9, CREAM, N);
  b.label('HOME & BEDDING', 176, 27.5, 14, LEMON, S);
  b.label('MATTRESS TESTERS WELCOME', 176, 37, 8, PINK, S);
  // Linens and pillows along the top.
  for (const x of [170, 176, 190, 196]) b.prop('shelf', x, 4, 4, 1, { color: 0xfff1f0 });
  b.prop('counter', 186, 9, 4, 1, { color: 0xf2c48d });
  b.label('LINENS & PILLOWS', 185, 7.5, 12, CREAM, E);
  // Dreamwell's sale corner: Hush mist displays and nap pods.
  for (const [x, z] of [
    [189, 16],
    [196, 16],
    [189, 24],
    [196, 24],
  ])
    b.prop('bed', x, z, 2, 3, { color: 0xe8dcff, look: 'pod', big: true });
  for (const [x, z] of [
    [193, 20],
    [193, 28],
    [200, 30],
    [188, 33],
  ])
    b.prop('barrel', x, z, 1, 1, { color: 0xc9a8ff });
  b.prop('counter', 190, 37, 6, 1, { color: 0xc9b8ff });
  // What Nori reads aloud, on the east wall, facing the gap in the display wall.
  b.deco('lightbox', 203, 24, {
    rot: WEST,
    y: 2.3,
    w: 4,
    h: 1.0,
    text: 'SWEET DREAMS NIGHT SALE',
    color: 0xffffff,
    color2: 0x8f61bd,
  });
  b.deco('sign', 203, 24, {
    rot: WEST,
    y: 1.3,
    w: 4,
    h: 0.7,
    text: 'FREE HUSH WITH EVERY PILLOW',
    color: 0x2b2540,
    color2: 0xff8fc8,
  });
  // Bob from Bedding (lore 8) got up off Bed 4 and walked through the gap into the sale corner.
  b.trail(176.5, 26.5, E);
  b.trail(181, 28.5, E);
  b.trail(187, 28.5, E);
  b.pick('ammo', 168, 5);
  b.pick('firebomb', 183, 5);
  b.pick('ammo', 202, 12);
  b.pick('medkit', 186, 47);
  b.pick('ammo', 198, 47);
  b.pick('medkit', 199, 47); // before the dark cinema
  // The escalator up to the Cineplex, against the east wall (it rises north).
  b.fill(200, 38, 202, 39);
  b.fill(200, 40, 200, 42);
  b.stairs(201, 40, 202, 42, '-z', F.TILES);
  for (const [x, z] of [
    [168, 36],
    [168, 20],
    [176, 8],
    [192, 8],
    [194, 20],
    [197, 32],
    [201, 45],
  ])
    b.lamp(x, z);
  // Plumley's boards: up the show-bed aisle, through the gap in the display wall, down the sale corner to the escalator.
  b.waysign('board', 171, 35, N, { text: 'CINEPLEX', color: WS_PLUM });
  b.waysign('board', 182, 28, E, { text: 'CINEPLEX', color: WS_PLUM });
  b.waysign('board', 197, 34, S, { text: 'CINEPLEX', color: WS_PLUM });
  b.lamp(184.5, 26);

  // ------------------------------------------------------------------
  // 13c. Galleria Parking, level 1
  // ------------------------------------------------------------------
  // Down from the roof at the south-west, east along the south side to the ramp down in the south-east.
  // The evacuation queue jammed here: ambulances nose to tail up the deck and a crash at the turn,
  // up in the north-east. Dark: flashlight deck.
  lay.zone('galleria_park_l1', {
    lv: 1,
    x: 167,
    z: 55,
    w: 57,
    d: 51,
    floor: F.CONCRETE,
    area: 'garage',
    dressing: 'garage',
  });
  const parkL1Lamps = b.lamps.length;
  lay.parkingDeck({
    id: 'galleria_park_l1_north',
    lv: 1,
    x0: 174,
    z0: 55,
    x1: 214,
    z1: 62,
    kind: 'indoor',
    pillarEvery: 0,
    occupancy: 0.45,
    seed: 211,
  });
  b.lamps.length = parkL1Lamps; // preserve dim flashlight deck
  pillars();
  b.fill(171, 96, 171, 101);
  b.stairs(167, 96, 170, 101, '-z'); // up to the roof (rises north)
  // The ambulance queue, nose to tail up the deck.
  for (const [x, z] of [
    [176, 99],
    [180, 96],
    [184, 92],
    [188, 89],
    [192, 85],
    [196, 82],
    [200, 78],
    [204, 75],
    [208, 71],
  ])
    b.prop('van', x, z, 3, 1, { color: 0xf4f4f4, look: 'ambulance' });
  b.prop('van', 213, 66, 1, 3, { rot: 0.4, look: 'van_kit', skin: 'ambulance' });
  b.prop('car', 203, 65, 2, 1, { rot: -0.3, look: 'car_kit', skin: 'police' }); // the crash
  // A Snoozle alarm car in the dark half of the south row, a firebomb in its open boot (tail to the wall).
  for (const x of [180, 186, 193, 199, 205, 214]) {
    const o = { color: PASTEL[(x + 3) % 5] };
    if (x === 205) b.alarmCar(x, 103, 1, 2, o);
    else b.prop('car', x, 103, 1, 2, o);
  }
  b.pick('firebomb', 205, 105);
  for (const [x, z] of [
    [214, 80],
    [214, 92],
    [182, 72],
    [190, 64],
  ])
    b.prop('car', x, z, 2, 1, { color: PASTEL[(x + z) % 5] });
  b.pick('ammo', 172, 104);
  b.pick('medkit', 222, 72);
  b.pick('ammo', 216, 56);
  b.label('LEVEL 1', 190, 100, 22, CREAM, E);
  b.label('EVAC QUEUE: KEEP LEFT', 196, 90, 10, RED, E);
  for (const [x, z] of [
    [180, 103],
    [200, 92],
    [218, 76],
  ])
    b.lamp(x, z);
  // The police's spray: east along the south wall from the ramp's foot, then the ramp down in the south-east.
  b.waysign('spray', 176, 105, E, { wall: '+z', text: 'GROUND', color: WS_MBPD });
  b.waysign('spray', 223, 95, S, { wall: '+x', text: 'GROUND', color: WS_MBPD });
  b.label('RAMP DOWN: GROUND', 221.5, 95, 9, GOLD, N);
  b.lamp(219, 96);

  // ==================================================================
  // STOREY 2: 3F Sleep Clinic, the skybridge terrace, skybridge, Galleria upper concourse
  // ==================================================================
  b.level(2);
  wallUp(3, 3, 61, 36, ROOF);

  // ------------------------------------------------------------------
  // 14. Floor 3: Dreamwell Sleep Clinic reception and pod ward
  // ------------------------------------------------------------------
  lay.zone('sleep_clinic_reception', {
    lv: 2,
    x: 4,
    z: 5,
    w: 17,
    d: 31,
    floor: F.TILES,
    area: 'sleep clinic',
    dressing: 'clinic',
  }); // clinic reception
  b.label('FLOOR 3', 6.5, 7, 16, GOLD, S);
  b.prop('counter', 10, 16, 8, 1, { color: 0xc9b8ff });
  // The front desk's door release for observation (step 2.5a): the team crosses the pod ward to it and back,
  // with the Night Nurse doing her rounds (she starts here, at the far end from the day-room stairs).
  const obsRelease = b.obj('terminal', 17, 15, 'Release the observation door');
  b.prop('bench', 4, 20, 1, 4);
  b.prop('bench', 8, 26, 4, 1);
  b.prop('bush', 19, 6);
  b.pick('ammo', 9, 6);
  b.pick('medkit', 19, 34);
  b.label('DREAMWELL SLEEP CLINIC', 12, 11, 18, LAV);
  b.label('SNOOZLE SAYS: SLEEP TIGHT', 12, 22, 12, PINK);
  b.lamp(8, 13);
  b.lamp(15, 24);
  b.lamp(10, 32);
  // Roof access B: stairs up to the roof from the reception (locked until the roof doors give).
  wallUp(13, 29, 16, 35, ROOF);
  b.stairs(14, 30, 15, 32, '+z', F.TILES);
  const hutB = b.door(14, 29, 15, 29, 'shutter', 'ROOF ACCESS B');
  b.label('ROOF ACCESS', 14.5, 27.6, 10, CREAM);
  // Sleep pod ward: rows of empty, perfectly made pods.
  b.carve(21, 14, 21, 18, F.TILES);
  lay.zone('sleep_pod_ward', {
    lv: 2,
    x: 22,
    z: 5,
    w: 29,
    d: 31,
    floor: F.TILES,
    area: 'sleep clinic',
    dressing: 'clinic',
  });
  let pod = 0;
  for (const z of [7, 14, 21, 28])
    for (const x of [24, 28, 32, 36, 40, 44]) {
      pod++;
      if (pod === 20) continue; // a gap in the rows: bed 20 got up and left
      if (pod === 11) continue; // the day-room stairs come up here
      b.prop('bed', x, z, 2, 3, { color: 0xe8dcff, look: 'pod', big: true });
    }
  // A stopped digital clock on the ward's north wall.
  b.deco('sign', 35, 5, {
    y: 2.2,
    w: 0.5,
    h: 0.5,
    text: '3:00',
    color: 0xffd43b,
    color2: 0x2b2540,
  });
  b.prop('shelf', 49, 5, 1, 3, { color: 0xffffff, look: 'books' }); // the trial binders
  b.note(
    48,
    6,
    'Sleep Clinic whiteboard',
    'HX-9 TRIAL: deep sleep, 100%. Side effect: sleepwalks toward the chime tone. Stop the chime, they stop? Ask Dr. Lowell. DO NOT tell Pell.',
    'whiteboard',
  );
  // Bed 12 is the last pod of the second row (x 44, z 14).
  b.note(
    46,
    15,
    'Patient chart, bed 12',
    '"In the dream I\'m looking for somewhere quiet. Everything awake is so LOUD." Walked 40 m toward the chime. Calmed when shushed.',
    'clipboard',
  );
  b.label('12', 45, 13.4, 12, CREAM);
  // Snoozle posters on the ward walls.
  for (const [x, z, r] of [
    [22, 11, E],
    [22, 25, E],
    [51, 19, WEST],
    [51, 33, WEST],
  ] as const)
    b.deco('poster', x, z, { rot: r, y: 0.9, w: 1, h: 1.8, color: 0xff8fc8 });
  b.label('SLEEP TRIALS', 34, 34, 24, LAV);
  b.pick('ammo', 38, 26);
  b.pick('ammo', 27, 33);
  for (const [x, z] of [
    [26, 11],
    [34, 11],
    [42, 11],
    [26, 25],
    [34, 25],
    [42, 25],
    [34, 18],
    [48, 12],
  ])
    b.lamp(x, z);
  // Dreamwell's neon: the front desk by the reception door, observation by its glass.
  b.waysign('neon', 22, 13, S, { wall: '-x', text: 'FRONT DESK', color: WS_CLINIC });
  b.waysign('neon', 50, 16, N, { wall: '+x', text: 'OBSERVATION', color: WS_CLINIC });
  // Bed 20 got up and walked toward the chime (lore 3): from its empty bay to the reception door.
  for (const [x, z, r] of [
    [29, 29.5, N],
    [30.5, 24, N],
    [28, 18.5, WEST],
    [23, 16.5, WEST],
  ])
    b.trail(x, z, r);
  // Roof access C: stairs up from the back of the ward (locked until the roof doors give).
  wallUp(37, 32, 40, 35, ROOF);
  b.stairs(38, 33, 39, 35, '+z', F.TILES);
  const hutC = b.door(38, 32, 39, 32, 'shutter', 'ROOF ACCESS C');
  b.label('ROOF ACCESS', 38.5, 31.6, 9, CREAM);
  // Observation room (checkpoint): one-way glass onto the ward, a monitoring desk.
  const obsEntry = b.door(51, 9, 51, 10, 'shutter', 'OBSERVATION');
  b.carve(51, 5, 51, 8, F.TILES);
  b.carve(51, 11, 51, 15, F.TILES);
  b.prop('barrier', 51, 5, 1, 4, { look: 'glass' });
  b.prop('barrier', 51, 11, 1, 5, { look: 'glass' }); // the one-way glass
  b.label('ONE-WAY GLASS', 50, 14, 10, SKY, E);
  b.carve(52, 5, 60, 15, F.SAFE);
  b.prop('counter', 53, 5, 5, 1, { color: 0x9aa6b8 });
  b.prop('terminal', 53, 6);
  b.prop('terminal', 56, 6);
  b.prop('desk', 59, 5, 2, 1);
  b.note(
    59,
    6,
    'Lanyard on the desk',
    'DREAMWELL SLEEP CO. Dr. Wren Lowell, Lead Formulation. Emergency contact: Dorothy "Dot" Lowell (Mum), Mallow Bay Transit.',
  );
  b.note(
    58,
    15,
    'Taped to the stairwell door',
    'LARRY. Do NOT nap in the chopper. We have talked about this. Mgmt',
  );
  for (const [x, z] of [
    [52, 15],
    [53, 15],
    [54, 15],
    [52, 14],
  ])
    b.pick('medkit', x, z);
  b.pick('ammo', 58, 8);
  b.pick('ammo', 59, 8);
  b.pick('ammo', 60, 8);
  b.pick('deagle', 52, 12);
  b.pick('shotgun', 53, 12);
  b.pick('rifle', 54, 12);
  b.pick('smg', 59, 12);
  b.pick('autoshotgun', 60, 12);
  b.pick('armor', 59, 14);
  b.pick('bat', 60, 14);
  b.pick('firebomb', 60, 15);
  const obsLever = b.obj('lever', 60, 10, 'Unlock the stairwell door');
  b.label('SAFE ROOM', 56, 8.5, 20, RED);
  b.label('OBSERVATION', 56, 13.6, 12, LAV);
  b.lamp(56, 10);
  // Stairwell up to the roof.
  const stairDoor = b.door(56, 16, 57, 16, 'shutter', 'STAIRWELL');
  b.carve(55, 17, 58, 17, F.TILES);
  b.stairs(56, 18, 57, 20, '+z', F.TILES);
  b.label('STAIRS UP: ROOF', 56.5, 14.6, 10, GOLD);
  b.waysign('neon', 55, 15, E, { wall: '+z', text: 'HELIPAD', color: WS_CLINIC });
  // East offices: a dead-end side pocket off the ward.
  b.carve(51, 29, 51, 30, F.TILES);
  b.carve(52, 25, 60, 35, F.TILES);
  b.prop('desk', 53, 26, 2, 1); // Wren's desk
  b.prop('desk', 55, 26, 1, 1);
  b.prop('shelf', 57, 25, 3, 1);
  b.prop('bed', 57, 32, 2, 3, { color: 0xe8dcff, look: 'pod', big: true });
  b.prop('counter', 55, 29, 1, 4, { color: 0xc9b8ff });
  b.pick('medkit', 60, 26);
  b.pick('rifle', 52, 35);
  b.pick('ammo', 53, 35);
  b.pick('armor', 60, 30); // off-route reward
  b.label('NAP POD SHOWROOM', 58, 30, 10, LAV);
  // Wren's name plate, on the ward side beside the door: seen before the lanyard is read.
  b.deco('sign', 51, 28.5, {
    rot: WEST,
    y: 1.5,
    w: 0.6,
    h: 0.3,
    text: 'DR. W. LOWELL',
    color: 0x2b2540,
    color2: 0xfff1c9,
  });
  b.lamp(56, 30);

  // ------------------------------------------------------------------
  // 15. The skybridge terrace (roof of the east wing; crescendo 2)
  // ------------------------------------------------------------------
  b.carve(62, 4, 98, 36, F.CONCRETE);
  b.fill(84, 4, 89, 7); // elevator motor room
  b.label('LIFT MOTOR ROOM', 86.5, 8.6, 10, CREAM);
  // Roof-access huts: the tops of the stair cores from Floor 2 (D and E).
  b.fill(81, 29, 84, 34);
  b.carve(82, 33, 83, 34, F.CONCRETE);
  b.fill(65, 4, 68, 10);
  b.carve(66, 5, 68, 6, F.CONCRETE);
  b.label('ROOF ACCESS D', 82.5, 35.6, 9, CREAM);
  b.label('ROOF ACCESS E', 70, 5.6, 9, CREAM, E);
  // Up to the helipad roof: an outside flight and a ladder against the tower wall.
  b.fill(62, 25, 64, 25);
  b.fill(62, 28, 64, 28);
  b.stairs(62, 26, 64, 27, '-x');
  b.ladder(62, 8, '-x');
  b.label('HELIPAD', 66.5, 26.5, 10, CREAM, WEST);
  b.label('LADDER', 64, 8.5, 9, CREAM, WEST);
  // Cover: HVAC units, a container, crates. Imperfect on purpose.
  b.prop('gen', 72, 14, 3, 2, HVAC);
  b.prop('gen', 88, 22, 2, 2, HVAC);
  b.prop('container', 76, 26, 2, 4, { color: 0x8fb4c6 });
  b.prop('barrel', 92, 12);
  b.prop('barrier', 93, 12);
  b.prop('pallet', 70, 32, 2, 1);
  b.prop('barrier', 90, 30, 3, 1);
  b.prop('barrier', 95, 8, 1, 3);
  b.pick('ammo', 95, 24);
  b.pick('ammo', 96, 24);
  b.pick('ammo', 97, 24);
  b.pick('medkit', 98, 24);
  b.pick('launcher', 95, 25);
  b.pick('rifle', 96, 25); // before the skybridge holdout; long roof sightlines
  b.pick('rattle', 97, 25);
  b.label('SKYBRIDGE TERRACE', 80, 18, 20, CREAM);
  b.label('SKYBRIDGE', 96.5, 20, 16, GOLD, E);
  for (const [x, z] of [
    [64, 4.5],
    [76, 10],
    [90, 6],
    [70, 22],
    [84, 18],
    [97, 14],
    [97, 28],
    [66, 34],
    [80, 35],
    [89, 34],
  ])
    b.lamp(x, z);
  // The roof crew's stencil: down off the roof flight, east past hut D to the shutter; then a board in front of the
  // shutter (the terrace's east edge is the bridge's glazing, which takes no paint).
  b.waysign('spray', 81, 28, E, { wall: '+z', text: 'SKYBRIDGE', color: WS_ROOF });
  b.waysign('board', 97, 22, E, { text: 'GALLERIA', color: WS_ROOF });
  // The skybridge control panel and shutter.
  const skyPanel = b.obj('lever', 98, 17, 'Raise the skybridge shutter (LOUD)');
  const skyShutter = b.door(99, 19, 99, 21, 'shutter', 'SKYBRIDGE');

  // ------------------------------------------------------------------
  // 16. The glass skybridge over the bay inlet
  // ------------------------------------------------------------------
  lay.elevatedDeck({
    id: 'glass_skybridge',
    lv: 2,
    x0: 100,
    z0: 19,
    x1: 121,
    z1: 21,
    floor: F.INTERIOR,
    openSides: ['west', 'east'],
    pillars: false,
    cover: false,
    lamps: false,
  });
  b.prop('bench', 105, 19, 2, 1);
  b.prop('bench', 111, 21, 1, 1, { color: 0x54506e }); // a wheelchair left on the bridge
  b.prop('bench', 116, 19, 2, 1);
  b.label('SKYBRIDGE TO BAYSIDE GALLERIA', 110.5, 20, 14, GOLD, E);
  for (const x of [102, 108, 114, 120]) b.lamp(x, 20.5);

  // ------------------------------------------------------------------
  // 17. Galleria upper concourse: ballroom, chandelier, Dream Shop
  // ------------------------------------------------------------------
  wallUp(122, 2, 163, 39, ROOF);
  b.carve(122, 19, 122, 21, F.INTERIOR);
  b.carve(123, 13, 162, 29, F.INTERIOR);
  b.carve(123, 30, 152, 37, F.INTERIOR);
  b.carve(161, 30, 162, 37, F.INTERIOR);
  b.carve(153, 33, 160, 37, F.INTERIOR);
  b.paint(132, 15, 152, 29, F.WOOD); // the old ballroom floor
  for (const [x, z] of [
    [132, 15],
    [152, 15],
    [132, 29],
    [152, 29],
  ])
    b.prop('pillar', x, z, 1, 1, { color: 0xffe0b0 });
  b.label('BAYSIDE GALLERIA', 142, 26.5, 28, PINK);
  b.label('GRAND BALLROOM 1931', 142, 18.6, 14, LEMON);
  // The chandelier over the old dance floor (4.6 m across, its underside 2.6 m up), lit by a ring of lamps round
  // it (none under its hub: the chandelier's own bulbs are the light there).
  b.deco('chandelier', 142.5, 22.5, { y: 2.6, w: 2.3 });
  for (let a = 0; a < 8; a++)
    b.lamp(142.5 + Math.cos((a * Math.PI) / 4) * 4, 22.5 + Math.sin((a * Math.PI) / 4) * 4);
  b.prop('bench', 125, 15, 1, 3);
  b.prop('bench', 125, 26, 1, 3);
  b.prop('bush', 162, 16);
  b.prop('bush', 162, 27);
  b.pick('ammo', 151, 36);
  b.pick('medkit', 124, 36);
  // The mall's blades: across the ballroom, then the escalators down to the toy store.
  b.waysign('hang', 150, 22, E, { text: 'BUN BUN TOYS', color: WS_MALL });
  b.waysign('hang', 156, 26, S, { text: 'BUN BUN TOYS', color: WS_MALL });
  b.lamp(128, 33);
  b.lamp(158, 35);
  b.lamp(158, 18);
  // The Dream Shop: pyjama-clad mannequins and a scrawled poster.
  b.carve(123, 4, 140, 11, F.INTERIOR);
  b.carve(128, 12, 134, 12, F.INTERIOR);
  for (const [x, z] of [
    [125, 6],
    [128, 6],
    [131, 6],
    [125, 9],
    [128, 9],
    [131, 9],
  ])
    b.prop('terminal', x, z, 1, 1, { color: pastel(), look: 'mannequin' });
  b.prop('counter', 136, 5, 1, 5, { color: 0xc9b8ff });
  b.prop('shelf', 138, 10, 2, 1, { color: 0xe8dcff });
  b.note(
    133,
    11,
    'Dream Shop window poster',
    'COMING SOON: Hush HX-9 Pillow Mist! Dreamwell, because Mallow Bay deserves to rest. [scrawled:] the one Wren said NO to',
    'flyer',
  );
  b.pick('medkit', 139, 5);
  b.pick('ammo', 123, 4);
  b.pick('rattle', 138, 4); // off-route reward
  b.label('DREAMWELL DREAM SHOP', 132, 8, 14, LAV);
  b.lamp(132, 8);
  // Dark shopfronts on the north-east side.
  b.carve(143, 4, 162, 11, F.INTERIOR);
  b.carve(150, 12, 151, 12, F.INTERIOR);
  b.prop('shelf', 162, 5, 1, 6);
  b.prop('counter', 145, 9, 4, 1);
  b.pick('ammo', 160, 10);
  b.label('CLOSED', 152, 7, 12, PINK);

  // ------------------------------------------------------------------
  // 17b. Galleria Cineplex (over Plumley's and east of it): lobby, Screen 1, Screen 2, fire exit
  // ------------------------------------------------------------------
  // The Midnight Marathon audience dozed off in Screen 2 and turned in their seats at 3:00. The way
  // on is through it: in at the back corner, along the cross aisle in the dark, out by the screen,
  // then the long fire-exit corridor down the east side to the footbridge over the service lane.
  wallUp(165, 2, 224, 50, ROOF);
  lay.zone('cineplex_lobby', {
    lv: 2,
    x: 186,
    z: 33,
    w: 34,
    d: 16,
    floor: F.INTERIOR,
    area: 'cineplex',
    dressing: 'arcade',
  }); // lobby
  b.prop('counter', 205, 45, 9, 1, { color: 0xff8fc8 });
  // The pick-n-mix wall behind the candy bar.
  b.prop('shelf', 211, 46, 2, 1, { color: 0xff8fc8 });
  b.prop('shelf', 211, 47, 2, 1, { color: 0xff8fc8 });
  b.prop('counter', 190, 44, 1, 3, { color: 0xc9b8ff }); // ticket podium
  b.prop('bench', 208, 36, 4, 1);
  b.prop('bench', 194, 36, 1, 3);
  b.prop('bush', 219, 33);
  b.prop('bush', 186, 48);
  b.label('GALLERIA CINEPLEX', 208, 40, 18, MAGENTA, WEST);
  // The marquee on the lobby's north wall (over head height) with its row of bulbs, and poster light boxes along the wall.
  b.deco('marquee', 203, 33, {
    y: 2.7,
    w: 7,
    d: 0.4,
    h: 1.25,
    text: 'GALLERIA CINEPLEX',
    color: 0xc8324b,
  });
  for (const [x, c] of [
    [192.5, 0x74c0fc],
    [195, 0xff8fc8],
    [211.5, 0xffd43b],
    [214, 0x9775fa],
    [216.5, 0x63e6be],
  ] as const)
    b.deco('poster', x, 33, { y: 0.7, w: 0.7, h: 2, color: c });
  // The Midnight Marathon poster under the marquee.
  b.deco('sign', 203, 33, {
    y: 1.2,
    w: 3,
    h: 1.0,
    text: 'MIDNIGHT MARATHON: SNOOZLE 1, 2, 3',
    color: 0xfff27a,
    color2: 0x2a2440,
  });
  b.label('SCREEN 2', 188.5, 34.6, 12, GOLD, S);
  b.note(
    213,
    44,
    "Usher's clipboard",
    'Midnight Marathon, Screen 2: 212 tickets. Everybody dozed off in part 2. I stayed up on pick-n-mix. At 3 they all stood up at once, humming. Benji',
    'clipboard',
  );
  b.pick('ammo', 214, 47);
  b.pick('ammo', 186, 33);
  for (const [x, z] of [
    [196, 40],
    [208, 38],
    [216, 44],
    [189, 36],
  ])
    b.lamp(x, z);
  b.waysign('neon', 191, 33, WEST, { wall: '-z', text: 'SCREEN 2', color: WS_MALL });
  // Screen 1 (side pocket off the lobby): SOLD OUT, its rows empty but for a stash in the projectionist's corner.
  b.carve(167, 33, 184, 48, F.INTERIOR);
  b.carve(185, 40, 185, 41, F.INTERIOR);
  for (const x of [171, 174, 177, 180]) b.prop('bench', x, 35, 1, 11, { color: 0x8a2b4a });
  b.pick('autoshotgun', 168, 34);
  b.pick('ammo', 169, 34);
  b.pick('medkit', 168, 47); // off-route reward
  b.label('SCREEN 1: SOLD OUT', 176, 47, 9, PINK, WEST);
  b.lamp(169, 40);
  // Screen 2: the screen on the east wall, the seat rows run north-south with a cross aisle.
  b.carve(186, 4, 219, 30, F.INTERIOR);
  b.carve(188, 31, 189, 32, F.INTERIOR);
  // The seat rows face the screen (rot N puts a bench's back on its west side).
  for (const x of [192, 195, 198, 201, 204, 207, 210]) {
    b.prop('bench', x, 7, 1, 10, { color: 0x8a2b4a, rot: N });
    b.prop('bench', x, 19, 1, 12, { color: 0x8a2b4a, rot: N });
  }
  // The screen: a dark stage apron, and above it the pale dead screen with the title frozen on it.
  b.prop('counter', 219, 8, 1, 18, { color: 0x2a2440 });
  b.deco('sign', 220, 17, {
    rot: WEST,
    y: 1.3,
    w: 16,
    h: 2.6,
    text: 'SNOOZLE 2: COUNTING SHEEP',
    color: 0x8a8197,
    color2: 0xf4f0e0,
  });
  b.label('EXIT', 217.5, 28.6, 10, RED, E);
  b.pick('ammo', 187, 5);
  b.pick('medkit', 213, 5);
  b.lamp(216, 28);
  b.lamp(188, 18); // only the exit signs are lit
  // The one lit sign in the dark house.
  b.waysign('neon', 219, 27, S, { wall: '+x', text: 'FIRE EXIT', color: WS_EXIT });
  b.density(186, 4, 219, 30, 2); // a packed house
  // Fire-exit corridor: tight and long, down the east side behind the lobby.
  b.carve(220, 28, 220, 29, F.INTERIOR);
  b.carve(221, 28, 222, 50, F.INTERIOR);
  b.pick('ammo', 222, 33);
  b.label('FIRE EXIT: CAR PARK', 221.5, 34, 8, RED, N);
  // A Snoozle nightlight on the corridor's end wall, shining down it: Screen 2's packed house is right
  // behind the exit door, and the cone fills the corridor a few steps in.
  b.nightlight(221, 28, '+z');
  for (const z of [30, 39, 48]) b.lamp(221.5, z);
  // The footbridge over the service lane onto the car park roof.
  lay.elevatedDeck({
    id: 'cineplex_footbridge',
    lv: 2,
    x0: 221,
    z0: 51,
    x1: 222,
    z1: 54,
    floor: F.CONCRETE,
    openSides: ['north', 'south'],
    pillars: false,
    cover: false,
    lamps: false,
  });
  b.lamp(221.5, 52);

  // ------------------------------------------------------------------
  // 17c. Galleria Parking roof (open air): the Sweet Dreams Night fog unit
  // ------------------------------------------------------------------
  // In at the north-east off the footbridge, across to the ramp down in the south-west. Long open
  // sightlines (rifle country), parked cars for cover, and one of Dreamwell's fog trailers, empty.
  b.carve(167, 55, 223, 105, F.CONCRETE);
  b.prop('gen', 192, 76, 4, 2, { color: 0xc9a8ff, look: 'fogmachine' });
  b.prop('gen', 198, 76, 2, 2, { color: 0xc9a8ff, look: 'fogmachine' }); // fog unit 7 and its blower
  for (const [x, z] of [
    [191, 79],
    [193, 79],
    [195, 79],
    [197, 79],
  ])
    b.prop('barrel', x, z, 1, 1, { color: 0xb38fe0 }); // spent Hush canisters
  // What Nori reads aloud: a free-standing lit board in front of the unit, facing the way the team comes.
  b.deco('lightbox', 195, 75.4, {
    rot: N,
    y: 1.4,
    w: 3,
    h: 0.9,
    text: 'SWEET DREAMS NIGHT: UNIT 7',
    color: 0xffffff,
    color2: 0x8f61bd,
  });
  b.prop('van', 208, 90, 3, 1, { color: 0xf4f4f4 }); // a news van
  b.prop('van', 178, 66, 1, 3, { color: 0x3a5fd0, look: 'ambulance' }); // a police van
  // Two Snoozle alarm cars at opposite corners of the rifle deck: one by the footbridge where the team
  // comes on, one by the ramp down, 80 m apart (never both in view).
  for (const [x, z] of [
    [214, 62],
    [205, 68],
    [184, 62],
    [216, 82],
    [202, 98],
    [183, 88],
    [176, 78],
    [212, 72],
  ]) {
    const o = { color: PASTEL[(x + z) % 5] };
    if ((x === 214 && z === 62) || (x === 176 && z === 78)) b.alarmCar(x, z, 2, 1, o);
    else b.prop('car', x, z, 2, 1, o);
  }
  for (const x of [172, 186, 200, 214]) b.prop('barrier', x, 104, 3, 1);
  // The chapter's Snoozle billboard on the deck's south edge, over the fog unit that did it.
  b.prop('billboard', 192, 104, 3, 1, { rot: N });
  b.pick('rifle', 222, 57);
  b.pick('ammo', 223, 57);
  b.pick('medkit', 186, 90);
  b.pick('ammo', 172, 92);
  b.label('ROOF', 205, 60, 26, CREAM, WEST);
  b.label('RAMP DOWN: LEVEL 1', 168.5, 92.6, 8, GOLD, N);
  for (const [x, z] of [
    [218, 58],
    [204, 66],
    [186, 70],
    [210, 84],
    [192, 90],
    [176, 96],
    [170, 88],
  ])
    b.lamp(x, z);
  // The police's route across the roof: a board where the footbridge lands, spray on the stair-core hut, a board
  // at the ramp's head.
  b.waysign('board', 216, 57, WEST, { text: 'PARKING OFFICE', color: WS_MBPD });
  b.waysign('spray', 189, 80, WEST, { wall: '+z', text: 'LEVEL 1', color: WS_MBPD });
  b.waysign('board', 171, 93, S, { text: 'LEVEL 1', color: WS_MBPD });

  // ==================================================================
  // STOREY 3: the hospital roof and helipad
  // ==================================================================
  b.level(3);

  // ------------------------------------------------------------------
  // 18. Roof and helipad; roof-access huts are where the horde boils up
  // ------------------------------------------------------------------
  b.carve(4, 4, 61, 36, F.CONCRETE);
  b.fill(55, 16, 58, 22);
  b.carve(56, 21, 57, 22, F.CONCRETE); // main stairwell hut (from observation)
  b.fill(13, 29, 16, 34);
  b.carve(14, 33, 15, 34, F.CONCRETE); // roof access B
  b.fill(37, 32, 40, 35); // roof access C (opens onto the south edge)
  b.label('ROOF ACCESS A', 56.5, 24, 10, CREAM);
  b.label('ROOF ACCESS B', 14.5, 35.6, 10, CREAM);
  b.label('ROOF ACCESS C', 34.5, 36, 9, CREAM);
  // The helipad: big H, landing lights, skid marks, no helicopter.
  b.deco('helipad', 32, 19.5, { w: 5 }); // a 10 m painted circle, the H, perimeter lights
  // Two dark skid streaks where it took off.
  b.label('━━━━━━━━', 38, 12.6, 14, '#2b2b3a', 0.4);
  b.label('━━━━━━━━', 38, 13.6, 14, '#2b2b3a', 0.4);
  for (const [x, z] of [
    [25, 12],
    [39, 12],
    [25, 27],
    [39, 27],
  ])
    b.prop('beacon', x, z);
  // HVAC units, vents and crates: imperfect cover.
  b.prop('gen', 7, 7, 3, 2, HVAC);
  b.prop('gen', 7, 20, 3, 2, HVAC);
  b.prop('gen', 47, 8, 2, 2, HVAC);
  b.prop('container', 48, 27, 2, 4, { color: 0x8fb4c6 });
  b.prop('crate', 20, 7);
  b.prop('crate', 21, 7);
  b.prop('pallet', 44, 21, 2, 1);
  b.prop('barrier', 52, 31, 3, 1);
  b.prop('pallet', 10, 30, 2, 1);
  b.pick('ammo', 54, 24);
  b.pick('ammo', 5, 5);
  b.pick('medkit', 60, 35);
  b.label('HELIPAD', 32, 6, 26, CREAM);
  b.label('SKYBRIDGE TERRACE', 58, 26.5, 11, GOLD, E);
  for (const [x, z] of [
    [6, 5],
    [60, 5],
    [6, 35],
    [33, 35],
    [56, 25],
    [32, 10],
    [32, 30],
    [60, 26.5],
  ])
    b.lamp(x, z);
  // The roof crew's stencils on hut A: on its south wall west of the door, the pad; on its west wall, facing the pad,
  // the way down to the terrace (south-east).
  b.waysign('spray', 55, 23, WEST, { wall: '-z', text: 'HELIPAD', color: WS_ROOF });
  b.waysign('spray', 54, 21, S, { wall: '+x', text: 'SKYBRIDGE', color: WS_ROOF });

  // ==================================================================
  // BURST ROOMS (docs/burst-rooms.html): side-door pockets, any of which may be live on a run.
  // Authored last so no layout above carves over them. Each sits among plain look-alike doors.
  // ==================================================================
  // ------------------------------------------------------------------
  // B1. ER waiting room: three "exam room" doors on the south wall; the middle one is real
  // ------------------------------------------------------------------
  b.level(0);
  b.burstRoom({ x0: 47, z0: 52, x1: 51, z1: 56 }, { x0: 48, z0: 51, x1: 49, z1: 51 }, '-z', {
    trigger: 'either',
    size: 16,
    special: 'charger',
  });
  b.paint(47, 51, 51, 56, F.TILES);
  b.fakeDoor(40, 51, 41, 51, '-z');
  b.fakeDoor(55, 51, 56, 51, '-z');
  // ------------------------------------------------------------------
  // B2. Main lobby: a store-room door between the gift shop and the pharmacy (keycard detour)
  // ------------------------------------------------------------------
  b.burstRoom({ x0: 76, z0: 54, x1: 80, z1: 58 }, { x0: 78, z0: 53, x1: 79, z1: 53 }, '-z', {
    trigger: 'either',
    size: 16,
  });
  b.paint(76, 53, 80, 58, F.TILES);
  b.fakeDoor(72, 53, 73, 53, '-z');
  b.fakeDoor(83, 53, 84, 53, '-z');
  // ------------------------------------------------------------------
  // B3. Floor 2, ward 2F: its old doorway now leads into a shut side room; the ward wraps round it
  //     as a U with a new doorway further west, so its beds and medkit stay reachable
  // ------------------------------------------------------------------
  b.level(1);
  b.fill(67, 25, 73, 30);
  b.burstRoom({ x0: 68, z0: 25, x1: 72, z1: 29 }, { x0: 70, z0: 24, x1: 71, z1: 24 }, '-z', {
    trigger: 'either',
    size: 16,
    special: 'piggyback',
  });
  b.paint(68, 24, 72, 29, F.TILES);
  b.carve(65, 24, 66, 24, F.TILES);
  b.label('WARD 2F', 70, 32.5, 12, MINT);
  b.fakeDoor(64, 19, 65, 19, '+z');
  b.fakeDoor(77, 24, 78, 24, '-z');
  b.fakeDoor(60, 24, 61, 24, '-z');
  // ------------------------------------------------------------------
  // B4. Plumley's ground: stock doors on the west wall past the staff corridor
  // ------------------------------------------------------------------
  b.level(0);
  b.burstRoom({ x0: 162, z0: 18, x1: 165, z1: 22 }, { x0: 166, z0: 19, x1: 166, z1: 20 }, '+x', {
    trigger: 'behind',
    size: 16,
    special: 'leaper',
  });
  b.fakeDoor(166, 8, 166, 9, '+x');
  b.fakeDoor(158, 14, 159, 14, '+z');
  // ------------------------------------------------------------------
  // B5. Plumley's first floor: a stockroom door by the escalator, next to the "before the cinema" supplies
  // ------------------------------------------------------------------
  b.level(1);
  b.burstRoom({ x0: 204, z0: 43, x1: 208, z1: 47 }, { x0: 203, z0: 46, x1: 203, z1: 47 }, '-x', {
    trigger: 'fuse',
    size: 12,
  });
  b.fakeDoor(203, 35, 203, 36, '-x');
  b.fakeDoor(195, 49, 196, 49, '-z');
  // ------------------------------------------------------------------
  // B6. Dark Screen 2: projection-store doors along the west side aisle
  // ------------------------------------------------------------------
  b.level(2);
  b.burstRoom({ x0: 181, z0: 18, x1: 184, z1: 22 }, { x0: 185, z0: 20, x1: 185, z1: 21 }, '+x', {
    trigger: 'behind',
    size: 16,
  });
  b.fakeDoor(185, 8, 185, 9, '+x');
  b.fakeDoor(185, 26, 185, 27, '+x');
  // ------------------------------------------------------------------
  // B7. Car park roof: a stair-core hut beside the diagonal across the rifle deck (door on three faces)
  // ------------------------------------------------------------------
  b.fill(188, 81, 194, 87);
  b.burstRoom({ x0: 189, z0: 82, x1: 193, z1: 86 }, { x0: 188, z0: 84, x1: 188, z1: 85 }, '-x', {
    trigger: 'either',
    size: 16,
    special: 'charger',
  });
  b.fakeDoor(191, 81, 192, 81, '-z');
  b.fakeDoor(190, 87, 191, 87, '+z');
  b.label('STAIR CORE 3', 191, 79.6, 9, CREAM);
  // ------------------------------------------------------------------
  // B8. Car park level 1 (dark): a pay-booth store between the parked cars on the south row
  // ------------------------------------------------------------------
  b.level(1);
  b.fill(187, 99, 192, 104);
  b.burstRoom({ x0: 188, z0: 100, x1: 191, z1: 103 }, { x0: 189, z0: 99, x1: 190, z1: 99 }, '-z', {
    trigger: 'fuse',
    size: 12,
  });
  b.fakeDoor(192, 101, 192, 102, '+x');
  b.fakeDoor(196, 106, 197, 106, '-z');
  b.label('PAY BOOTH', 189.5, 105.4, 9, CREAM);

  b.level(0);
  // ------------------------------------------------------------------
  // Quest
  // ------------------------------------------------------------------
  b.start([
    [15.5, 55.5],
    [16.5, 56.5],
    [19.5, 55.5],
    [19.5, 57.5],
  ]);
  b.use(triageRadio, {
    objective: 'Radio Dot from triage',
    opens: [triageDoor],
    radio: [
      ['Dot', "You made it! Helicopter's on the roof. Pilot says he'll wait. Ish."],
      ['Nori', 'I work nights here. Pharmacy. The second floor always smells like soup.'],
      ['Taro', 'Sorry about the doors, St. Marigold.'],
    ],
  });
  b.reach(
    { x0: 62, z0: 26, x1: 80, z1: 50 },
    {
      objective: 'Get through the ER waiting room',
      radio: [
        ['Pip', "Waiting room zombies. They've been waiting a REALLY long time."],
        ['Taro', "Haven't we all."],
      ],
    },
  );
  b.collect('keycard', {
    objective: 'Find staff keycards',
    radio: [
      ['Dot', 'Elevators need staff cards. Nurses hide them in the darnedest places.'],
      ['Nori', 'Check the coffee machines. Trust me.'],
    ],
  });
  b.use(elevButton, {
    objective: 'Call the staff elevator',
    horde: true,
    hold: 60,
    opens: [fireDoor],
    cue: 'lift',
    radio: [
      [
        'Dot',
        'Call it down. If that old car faults, it unlocks the fire stairs. Up is up, sweet peas.',
      ],
      ['Mochi', "Elevator music. Of course there's elevator music."],
      ['Pip', 'The zombies LIKE it! Why do they like it?!'],
      ['Nori', "It's a lullaby. Huh."],
    ],
  });
  b.reach(
    { x0: 24, z0: 6, x1: 48, z1: 32, lv: 2 },
    {
      objective: 'Search the Sleep Clinic',
      radio: [
        ['Mochi', 'It came all the way down just to get stuck. Relatable.'],
        ['Dot', "Fault mode unlocks the fire stairs. Sleep Clinic's on three, sweet peas."],
        ['Nori', "Dreamwell's sleep trials. I filled their prescriptions. 'Hush,' every night."],
      ],
    },
  );
  // 2.5a, the signature boss: the Night Nurse, at the reception end of the pod ward. Observation opens from the
  // front desk, so the team crosses the ward to her end and back (beds are see-over low cover, aisles 2+ tiles).
  b.use(obsRelease, {
    objective: 'Unlock observation at the front desk',
    opens: [obsEntry],
    boss: 'nurse',
    bossAt: [9.5, 24.5, 2],
    radio: [
      ['Nori', "Observation's locked. The release is on the front desk, far end of the ward."],
      ['Taro', "Someone's still doing her rounds down there. Pushing a cart, tucking them in."],
      ['Nori', "That's Sister Agnes. She wrote the no-napping rule."],
      ['Pip', "She's tucking zombies back IN! Nurse Lights-Out. Pop her drip bags!"],
      ['Mochi', 'Bags first, then her. And if she throws a sheet, shove it off each other!'],
    ],
  });
  b.gather(
    { x0: 52, z0: 5, x1: 60, z1: 15, lv: 2 },
    {
      objective: 'Lock yourselves in observation',
      checkpoint: true,
      closes: [obsEntry],
      radio: [
        ['Taro', "Every bed empty, and every bed made. That's the part I don't like."],
        ['Dot', 'Find a room with a door that locks. I need you all in one piece.'],
        ['Pip', "Guys. ID badge on the desk. 'Lowell.' Like Dot?"],
        ['Nori', 'Common name. Probably.'],
      ],
    },
  );
  b.use(obsLever, {
    objective: 'Unlock the stairwell door',
    opens: [stairDoor],
    radio: [
      ['Taro', "Catch your breath first. The roof isn't going anywhere."],
      ['Mochi', 'Stairwell, then helipad. Last leg of the delivery!'],
    ],
  });
  b.reach(
    { x0: 24, z0: 12, x1: 40, z1: 27, lv: 3 },
    {
      objective: 'Get up to the helipad',
      opens: [hutB, hutC, hutD, hutE, fireExit],
      radio: [
        ['Dot', 'Larry? Come in, Larry. ...Oh, no. He took a nap. He was on a double.'],
        ['Mochi', 'So the helicopter is... on the mall.'],
        ['Dot', 'New plan, sweet peas. Freight trains still run from the rail yard.'],
      ],
    },
  );
  b.use(skyPanel, {
    objective: 'Raise the skybridge shutter',
    horde: true,
    hold: 75,
    opens: [skyShutter],
    radio: [
      ['Dot', "The skybridge leaves from the terrace one floor down. Panel's by the shutter."],
      ['Taro', "Every roof door in the place just banged open. Company's coming up."],
      ['Dot', 'Cross the skybridge to the Galleria. Its service tunnel runs to the rail yard.'],
      ['Pip', 'A MALL. Finally, side quests.'],
    ],
  });
  b.reach(
    { x0: 132, z0: 15, x1: 152, z1: 29, lv: 2 },
    {
      objective: 'Cross into the Galleria',
      opens: [stockEntry],
      radio: [
        ['Taro', "This was a ballroom once. I took my wife dancing here. She'd hate the carpet."],
        ['Nori', "...That's actually lovely, Taro."],
      ],
    },
  );
  b.gather(
    { x0: 124, z0: 20, x1: 134, z1: 34, lv: 1 },
    {
      objective: 'Hole up in the toy store stockroom',
      checkpoint: true,
      closes: [stockEntry],
      radio: [
        ['Pip', 'Plushies. Thousands of plushies.'],
        ['Mochi', 'No souvenirs, Pip.'],
        ['Pip', 'One souvenir.'],
      ],
    },
  );
  b.use(stockLever, {
    objective: 'Unbolt the stockroom back door',
    opens: [stockDoor],
    radio: [
      ['Nori', 'Back door lets out on the mezzanine over the food court. Stay together.'],
      ['Pip', 'Snoozle plush is coming with me. For morale.'],
    ],
  });
  b.reach(
    { x0: 136, z0: 50, x1: 150, z1: 64 },
    {
      objective: 'Cross the food court',
      brute: true,
      radio: [
        ['Pip', 'Is that SNOOZLE? Snoozle is HUGE.'],
        ['Dot', "That's no sheep, sweet pea. That's a Brute in a sheep suit."],
        ['Taro', "Somebody's last shift was a long one."],
      ],
    },
  );
  b.use(breaker, {
    objective: 'Restore power in Security',
    opens: [plumShutter],
    radio: [
      ['Dot', 'The loading dock lift needs power. Breakers are in Security, past the arcade.'],
      ['Pip', 'Past the ARCADE?'],
      ['Nori', 'No.'],
    ],
  });
  b.reach(
    { x0: 167, z0: 33, x1: 172, z1: 39, lv: 1 },
    {
      objective: "Go round through Plumley's",
      radio: [
        [
          'Dot',
          "Lights are on! Oh. Sweet peas, the police barricaded the dock. It's an evacuation point.",
        ],
        ['Dot', "Go round: through Plumley's, over the car park, in from the truck yard."],
        ['Mochi', 'The scenic route. Customers love the scenic route.'],
        ['Pip', 'Perfume counters. Every sleeper in here smells AMAZING.'],
      ],
    },
  );
  b.reach(
    { x0: 186, z0: 33, x1: 219, z1: 48, lv: 2 },
    {
      objective: 'Head up to the Cineplex',
      radio: [
        ['Pip', 'A whole floor of beds. Nobody touch the beds. This is SO a trap.'],
        ['Nori', "'Sweet Dreams Night Sale.' Free Hush with every pillow. They planned this."],
        ['Dot', "The cinema's up top. Its fire exit crosses to the car park roof."],
      ],
    },
  );
  b.reach(
    { x0: 200, z0: 55, x1: 223, z1: 68, lv: 2 },
    {
      objective: 'Cut through to the car park roof',
      radio: [
        ['Taro', "A midnight marathon. Three Snoozle films. I'd have dozed off in the first one."],
        ['Mochi', 'Looks like everybody did.'],
        ['Nori', "Fire exit's past the screen. Flashlights on, and step quietly."],
      ],
    },
  );
  b.reach(
    { x0: 206, z0: 96, x1: 223, z1: 105 },
    {
      objective: 'Get down through the car park',
      opens: [officeEntry],
      radio: [
        ['Pip', 'Is that a FOG MACHINE? On the roof? Who puts a fog machine on a roof?'],
        ['Nori', "Dreamwell does. 'Sweet Dreams Night, Unit 7.' Empty now."],
        [
          'Dot',
          'St. Marigold sent its ambulances up those ramps. The police office is at the bottom.',
        ],
      ],
    },
  );
  b.gather(
    { x0: 167, z0: 97, x1: 175, z1: 105 },
    {
      // Plumley's shuts too: once the yard gate opens the dock barricade (MBPD, for the finale's police-corridor
      // lane), the food court → Plumley's → Cineplex → car park would lead back round to the outside of this door.
      objective: 'Hole up in the parking office',
      checkpoint: true,
      closes: [officeEntry, plumShutter],
      radio: [
        ['Dot', 'Parking office, ground floor, south-west corner. Get in and get that door shut.'],
        ['Taro', 'Ambulances nose to tail, doors open. They got out on foot. I hope.'],
      ],
    },
  );
  b.use(officeLever, {
    objective: 'Open the yard gate',
    opens: [officeExit, dockDoor],
    radio: [
      [
        'Nori',
        'Police clipboard. Last lift down to the tunnel left at 4:15. They left us something.',
      ],
      ['Pip', 'A ROCKET POD. On the dock. In a sandbag nest. Best. Evacuation. Ever.'],
      ['Dot', "The freight lift's at the bottom of the shaft, sweet peas. It's a long way up."],
      ['Taro', 'Rest a minute first. That dock will be the longest few minutes of the night.'],
    ],
  });
  b.use(liftButton, {
    // The stand is the open tile beside the button (the button itself is solid), at the supply desk,
    // four tiles from the pod's nest. Scavenge finale: the lift needs four power cells, and the timer
    // stops at each quarter until one more has been picked up (the stage script keeps running).
    objective: 'Call the freight lift',
    horde: true,
    hold: 150,
    big: true,
    opens: [liftGate],
    at: [153.5, 86.5],
    group: 'cell',
    lanes: {
      // East yard: bays 3 and 4. Only its far corners, by the police fence and by the yard gate, so lane A
      // starts as far down its path as lane B does (spawns take the nearest hidden cell of the live lanes).
      A: [
        { x0: 132, z0: 104, x1: 134, z1: 106 },
        { x0: 160, z0: 105, x1: 163, z1: 106 },
        { x0: 162, z0: 104, x1: 163, z1: 104 },
      ],
      B: [{ x0: 104, z0: 99, x1: 130, z1: 106 }], // west yard: bays 1 and 2, then the dock
      C: [{ x0: 128, z0: 58, x1: 156, z1: 68 }], // food court: the police corridor
    },
    holdScript: [
      { kind: 'wave', secs: 35, lanes: ['A'], msg: 'Here they come! Bays 3 and 4!' },
      { kind: 'breather', secs: 10, msg: 'Quiet for a sec. Go get a cell!' },
      {
        kind: 'wave',
        secs: 35,
        lanes: ['A', 'B'],
        specials: 2,
        msg: 'All four bays! Watch the police corridor!',
      },
      { kind: 'brute', secs: 25, msg: 'Something big in the police corridor!' },
      { kind: 'breather', secs: 10, msg: 'Breathe. Pick each other up!' },
      {
        kind: 'final',
        secs: 35,
        lanes: ['A', 'B'],
        specials: 2,
        msg: 'Every bay at once! Hold on!',
      },
    ],
    gates: [
      {
        at: 10,
        items: 1,
        msg: 'The lift needs power! Find a cell!',
        hud: 'LIFT STOPPED! Bring a power cell!',
      },
      {
        at: 45,
        items: 2,
        msg: 'The lift stalled! Second cell!',
        hud: 'LIFT STOPPED! Bring a power cell!',
      },
      {
        at: 85,
        items: 3,
        msg: 'Stalled again! Third cell!',
        hud: 'LIFT STOPPED! Bring a power cell!',
      },
      {
        at: 125,
        items: 4,
        msg: "One last cell and we're up!",
        hud: 'LIFT STOPPED! Bring a power cell!',
      },
    ],
    radio: [
      [
        'Dot',
        'That lift chimes the whole way up. Every sleeper in the Galleria will come to listen.',
      ],
      ['Dot', 'And the police ran its cells flat, sweet pea. It needs four power cells to climb.'],
      [
        'Nori',
        'Spares: cold storage, the returns nook, the west end of the catwalk, and by the compactor.',
      ],
      ['Pip', 'Dibs on the rocket pod!'],
      ['Mochi', 'The pod covers the bays and the dock. Runners, stay where it can see you!'],
      ['Taro', "It can't swing round to the police corridor. That one's ours."],
    ],
  });
  b.gather(
    { x0: 156, z0: 84, x1: 163, z1: 92 },
    {
      objective: 'Everybody into the freight lift',
      closes: [liftGate],
      radio: [
        ['Dot', "Tunnel runs under the river to the rail yard. I'm right here on the radio."],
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
