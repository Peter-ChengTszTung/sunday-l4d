// Chapter 5, part 1: "Snooze Button" — The Viaduct. Route 9, 9:10 a.m., the first sunny morning all week.
// Brief: docs/campaign2.md, "Part 1: The Viaduct" (steps 5.1 to 5.15). Contract: docs/ch5-contract.md.
//
// Three storeys. Storey 1 is the Route 9 viaduct deck, the Sweet Dreams rest stop on its embankment north of the deck,
// Route 9's cutting, Maple Tunnel and its portals. Storey 0 is Flats Road and the roadworks compound under the deck (deep
// shade, pillar rows), the crane pit and the river meadow. Storey 2 is the box-trailer roofs in the jam, the EXIT 11 sign
// gantry and a coach roof on the last stretch.
//
//   x: 0   10        35          78         122  134 143  150  160       192   204  214          244  256
//  z 4                                  [FUEL YARD ][hill][  TRUCK PARK: lorry rows, truck wash  ]
//    9                                  [SHOP|OFFICE|STOCK]al[CAFE]   [R ......................... ]
//   23                         (crane)  [ FORECOURT  pumps ] [park] ||P|M|office| ............. ]
//   30                          pit ramp[ ---- bus lane, leg 2 ---------->]E[== TRUCK WASH ==]  ]
//   33       [REFUGE]                   [                  gate        ] E  car row (alarms) ]  [STN]       [CTRL]
//   40 ====== hard shoulder ===|TANKER|========= lane 1 (bus) ===========G=|ROAD|##HOLE##|=E= east deck ==|cut|==
//   44  bus>  (hatchback)  [5.2 back west]                         pump4|  CLOSED  #scaf#|    (coach)  |=PORTAL|TUNNEL|Lou|out
//   49 ----- median (barrier) ---------------|x-over|-------------------- ....           |   cutting  |  (3 lanes)  |
//   50 ====== westbound jam: 5.2 east ===== trailers (roofs, storey 2) ======== Exit 11 + gantry, lorry on the slip lane
//   59                                                                   [ off-ramp slip lane -> east ] flight down
//      storey 0 under the deck, x 92-191: crane pit + on-ramp (container) | compound: office, tipper, tea cabin, PIER 14
//      scaffold stair | gate | Flats Road east (DIVERSION) | landing yard by the river at x 179-190
//
// Route (step numbers from the brief):
//   5.1  refuge on the hard shoulder (start), the No. 9 parked outside it.
//   5.2  across the median, east through the westbound jam (trailer perches, alarm cars, Under-Beds, the eye mask), back
//        over at the crossover (x 77) and west along the inside lane to the tanker's cab.
//   5.3  the tanker's handbrake: the inside lane opens.  5.4  leg 1: the bus from the refuge to the Exit 11 lay-by (pump 4).
//   5.5  holdout at Exit 11, the gantry as the perch; the lorry is winched off the off-ramp.
//   5.6  the off-ramp slip lane east past the joint hole, down to the river, west along Flats Road to the compound gate.
//   5.7  three crane keys: tea cabin, tipper truck, the scaffold platform in the hole (storey 1).
//   5.8  the crane cab (storey 1, up a ladder from the pit): the container swings off the on-ramp, horde.
//   5.9  up the on-ramp to the forecourt, into the shop, the stockroom (checkpoint). 5.9b back door + service gate.
//   5.10 three drums from the fuel yard, down the side alley (shop side door, cafe doorway), across the forecourt, through
//        the service gate to the bus.  5.11 split: pump 4 by the bus + the master switch in the back office.
//   5.12 the truck park (the Foreman): through the barrier, round the lorry rows and the truck wash, back along the car
//        row to the exit booth; the exit barrier lifts.  5.13 leg 2: the bus through the forecourt, the truck park and out
//        onto Route 9 east of the closed span, east to Maple Tunnel's west portal.
//   5.14 maintenance station (checkpoint). 5.14b the fans: the portal barrier and the tunnel door open.
//   5.15 Maple Tunnel, the Snorer across the east mouth ('boss' door); the east portal control room is the end.
//
// Departures from the brief, forced by the engine (one flat track per vehicle, moving only in escort steps): the start
// room is the hard shoulder's emergency refuge with the No. 9 parked outside (nobody can ride the bus); the bus stays on
// the deck at the Exit 11 lay-by from 5.5 to 5.12, and pump island 4 stands there, outside the service gate.
// Tile coordinates: x grows east, z grows south. Arrow rot 0 points south (+z).
import { LevelBuilder, F, WALL, hash2, type RampDir, type Theme } from '../level';

export const META = {
  id: 'ch5a',
  title: 'Snooze Button',
  subtitle: 'The Viaduct',
  no: 5,
  part: 1,
  campaign: 2,
};

const S = 0,
  E = Math.PI / 2,
  WEST = -Math.PI / 2,
  N = Math.PI;
const GOLD = '#f4c95d',
  CREAM = '#f7efe0',
  RED = '#ff5a5a',
  SKY = '#7fb8d6',
  LAV = '#b79be0',
  YEL = '#ffd43b';
const OLIVE = 0x5f6b3f,
  TANKER = 0xe8e3f0,
  HIVIS = 0xf2c230;
/** A full storey's height for walls that carry a floor on top (trailer and coach roofs, the gantry's legs). */
const STOREY_H = 4.2;
const CARS = [0xff8a80, 0x7fb3e6, 0xf2d06b, 0x9ad4b0, 0xc9a8ff, 0xf4a3c0, 0xe8e3f0, 0x8a9ab8];

/** 9:10 a.m., not a cloud: sun yellow and cream on the horizon, sky blue above; a thin haze far off. */
const THEME: Theme = {
  time: 'day',
  sky: [0xf7efe0, 0x9fd4ff, 0x3f8fe0],
  fog: 0xd6e8f4,
  fogNear: 70,
  fogFar: 210,
  buildings: [0xf4c6c0, 0xbfe3d2, 0xf6e2a8, 0xc6d4f2, 0xe6c8ea, 0xf6d2b0, 0xd4e8b6, 0xefe6da],
  floors: {
    [F.ASPHALT]: 0x5a5f6e,
    [F.CONCRETE]: 0xa9a6b2,
    [F.SIDEWALK]: 0xd8cfc0,
    [F.SAFE]: 0xf2dcae,
    [F.DIRT]: 0x9a7f62,
    [F.GRASS]: 0x8fbf6a,
    [F.WATER]: 0x6f9fc8,
    [F.TILES]: 0x6a6e7c,
    [F.INTERIOR]: 0xe6dccc,
    [F.WOOD]: 0xb88a5c,
  },
};

const INTRO =
  "9:10 a.m., and the sun is out for the first time all week. The Morning Bell put the valley to sleep, but past the ridge nobody can hear it. Dot's No. 9 sits at the back of the convoy on the Route 9 viaduct, nearly out of diesel, with four lanes of parked cars and wandering pyjamas ahead of it. Then Wren comes on the radio with something she should have said last night.";

/** Points on a circular arc (tile coords) round (cx, cz) from angle a0 to a1 (radians, 0 = +x, PI/2 = +z), `n` steps, ends included. */
function arc(
  cx: number,
  cz: number,
  r: number,
  a0: number,
  a1: number,
  n: number,
): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push([+(cx + r * Math.cos(a)).toFixed(3), +(cz + r * Math.sin(a)).toFixed(3)]);
  }
  return out;
}

export function build() {
  const W = 256,
    H = 80;
  const b = new LevelBuilder(W, H, 3);

  let ci = 0;
  /**
   * An abandoned car (tiles x, z, w x d) in a pastel paint, a touch askew so the jam reads as a jam. Prop.rot is an
   * absolute yaw, so the jitter goes on the footprint's own (long along x: PI/2), and stays within +-0.07 rad: the drawn
   * body (3.7 x 1.7 m in a 4 x 2 m box) then never leaves its collision tiles.
   */
  const car = (x: number, z: number, w = 2, d = 1, color?: number) => {
    b.prop('car', x, z, w, d, {
      color: color ?? CARS[ci++ % CARS.length],
      rot: (w > d ? Math.PI / 2 : 0) + (hash2(x, z) - 0.5) * 0.14,
    });
  };
  /** A Snoozle alarm car (a booby trap). */
  const alarm = (x: number, z: number, w = 2, d = 1) =>
    b.alarmCar(x, z, w, d, { color: CARS[ci++ % CARS.length] });
  /** Slippers and pillows the sleepers dropped walking west, toward the Bell (against the team's way). */
  const zz = (x: number, z: number) => b.label('zZ', x, z, 16, LAV, WEST);
  /** A run of median barriers along z (tiles x0..x1). */
  const median = (x0: number, x1: number, z = 49) => {
    for (let x = x0; x <= x1; x += 4) b.prop('barrier', x, z, Math.min(4, x1 - x + 1), 1);
  };

  // ------------------------------------------------------------------
  // 0. The valley under the viaduct (storey 0): water meadows and the Mallow River, the rest stop's embankment, the hill
  // ------------------------------------------------------------------
  b.walls(0, 0, W - 1, H - 1, WALL.HEDGE, 1.4); // low scrub on the meadows
  b.carve(0, 0, 91, H - 1, F.WATER); // the river under the west spans
  b.carve(92, 66, 191, H - 1, F.WATER); // ...and along the south bank
  b.walls(92, 0, 191, 39, WALL.ROCK, 6); // the rest stop's embankment
  b.walls(92, 0, 191, 2, WALL.ROCK, 11); // the hillside behind it
  b.walls(92, 58, 191, 65, WALL.ROCK, 6); // the south embankment (under the slip lane)
  b.walls(192, 0, W - 1, H - 1, WALL.ROCK, 16); // the hills Maple Tunnel goes through
  // Past the east mouth the hills open out: the embankment Lou rolls down (rock under the portal apron), the meadow
  // below it and the sea beyond, so the view out of the tube is open country, not a cliff.
  b.walls(245, 40, W - 1, H - 1, WALL.HEDGE, 1.4);
  b.walls(245, 40, 253, 52, WALL.ROCK, 6);
  b.carve(230, 62, W - 1, H - 1, F.WATER);

  // ------------------------------------------------------------------
  // 1. The deck (storey 1): Route 9 over the river. Hard shoulder z 40-42, inside lane z 43-45 (the bus lane), lane 2
  //    z 46-48, median z 49, westbound lanes z 50-55, south hard shoulder z 56-57.
  // ------------------------------------------------------------------
  b.level(1);
  b.carve(2, 40, 191, 57, F.ASPHALT);
  b.paint(2, 40, 191, 42, F.CONCRETE);
  b.paint(2, 56, 191, 57, F.CONCRETE);
  for (let x = 6; x <= 186; x += 6) {
    b.label('— —', x, 45.9, 14, '#f2e6c0', E);
    b.label('— —', x, 52.9, 14, '#f2e6c0', E);
  }
  b.label('ROUTE 9', 44, 44.5, 24, CREAM, E);
  // The jam behind the bus: the west end is a wall of cars back to the old bridge.
  for (const z of [40, 42, 44, 47, 50, 52, 54, 56]) car(2, z, 1, 2);
  for (const z of [41, 45, 49, 53]) car(4, z, 1, 2);

  // ---- The emergency refuge on the hard shoulder (the start safe room): Dot's radio, the No. 9 parked outside.
  b.fill(5, 32, 14, 39);
  b.walls(5, 32, 14, 39, WALL.BUILDING, 3.4);
  b.carve(6, 33, 13, 38, F.SAFE);
  const refugeDoor = b.door(8, 39, 10, 39, 'shutter', 'REFUGE');
  const radio = b.obj('radio', 6, 33, 'Answer Wren on the radio');
  b.prop('bench', 9, 33, 3, 1);
  b.prop('shelf', 13, 33, 1, 2, { color: 0xff8fc8 });
  b.pick('smg', 6, 38);
  b.pick('shotgun', 7, 38);
  b.pick('rifle', 11, 38);
  b.pick('smg', 12, 38);
  b.pick('ammo', 13, 36);
  b.pick('ammo', 13, 37);
  b.pick('ammo', 13, 38);
  for (const z of [35, 36, 37]) b.pick('medkit', 6, z);
  b.pick('medkit', 7, 34);
  b.pick('bat', 12, 34);
  b.pick('firebomb', 11, 34);
  b.note(
    8,
    34,
    "Notepad from the No. 9's dash",
    'SHIFT LOG, No. 9. 6:20 a.m. Over the old bridge at the back of the convoy. Wren rang her Bell. Fuel light on since Pinecone Hollow. Everybody aboard wants a nap. Told them NO. D.',
  );
  b.label('SAFE ROOM', 9.5, 35.6, 18, RED);
  b.label('SOS REFUGE', 9.5, 37.4, 10, CREAM);
  b.lamp(9.5, 36);
  b.start([
    [8.5, 35.5],
    [10.5, 35.5],
    [8.5, 37.2],
    [10.5, 37.2],
  ]);
  b.label('NO. 9', 18.5, 39.6, 14, GOLD, E);
  // The teaching Under-Bed (hide 0, always filled): a hatchback in full sun four tiles from the refuge door.
  car(9, 44, 2, 1, 0xf2d06b);
  b.label('HATCHBACK', 10, 45.6, 9, CREAM, E);

  // ---- The tanker across the lanes (5.3): its cab is a 'tanker' barricade across the inside lane (long axis z), its tank
  //      across the median and lanes 3-4, jersey barriers it knocked over in lane 2 between them, a pile-up on the hard
  //      shoulder. The handbrake is on its far (east) side. Let off, the cab rolls south 3 tiles down the camber onto the
  //      barriers in lane 2 and butts up against its own tank: the rig rests across lanes 2-4, the inside lane is clear.
  b.prop('tank', 33, 49, 2, 7, { color: TANKER });
  b.prop('barrier', 33, 46, 2, 3);
  const tankerCab = b.door(33, 43, 34, 45, 'barricade', 'MEADOW FUELS', { look: 'tanker' });
  b.prop('van', 32, 40, 3, 1, { color: 0xffffff });
  car(32, 41, 2, 1);
  car(34, 41, 1, 2);
  car(32, 42, 2, 1);
  const handbrake = b.obj('lever', 35, 46, "Let off the tanker's handbrake");
  b.note(
    36,
    47,
    "Driver's docket on the tanker's dash",
    "Meadow Fuels. Deliver: Sweet Dreams Rest Stop by 7:30. 7:02 parked across the lanes, sorry!! A man in silk pyjamas with one slipper walked right in front of me. Said he was late for a board meeting. Didn't look up.",
  );
  b.label('MEADOW FUELS', 33.9, 52.5, 12, GOLD, N);
  b.pick('ammo', 36, 48);
  b.pick('medkit', 38, 48);
  b.label('HANDBRAKE', 36, 45.3, 9, YEL, E);

  // ---- The westbound jam (5.2): a slalom of cars, two box trailers with ladders up their tailgates (roofs on storey 2).
  median(22, 32);
  median(35, 76);
  median(81, 118);
  b.label('X-OVER', 19.5, 49.5, 10, CREAM, E);
  b.label('X-OVER', 78.5, 49.5, 10, CREAM, E);
  for (const [x, z, w, d] of [
    [25, 50, 1, 2],
    [25, 52, 1, 2],
    [22, 56, 2, 1],
    [28, 51, 2, 1],
    [30, 55, 2, 1],
    [30, 56, 2, 1],
    [30, 57, 2, 1], // beside the tank: a two-tile squeeze at z 53-54
    [37, 50, 1, 2],
    [37, 52, 1, 2],
    [38, 56, 2, 1],
    [44, 55, 2, 1],
    [51, 54, 1, 2],
    [51, 56, 1, 2],
    [53, 50, 2, 1],
    [70, 50, 1, 2],
    [70, 52, 1, 2],
    [68, 57, 2, 1],
    [74, 54, 1, 2],
    [74, 56, 1, 2],
    [73, 51, 2, 1],
    [83, 52, 2, 1],
    [88, 55, 2, 1],
    [93, 50, 2, 1],
    [98, 54, 2, 1],
    [104, 51, 2, 1],
    [109, 56, 2, 1],
    [114, 53, 2, 1],
  ] as const)
    car(x, z, w, d);
  // Trailer 1 (cab west, tailgate east): roof x 42-48 z 51-52.
  b.prop('truck', 40, 51, 2, 2, { color: 0xc8324b });
  b.fill(42, 51, 48, 52);
  b.walls(42, 51, 48, 52, WALL.BUILDING, STOREY_H);
  b.ladder(49, 51, '-x');
  // Trailer 2: roof x 60-66 z 55-56.
  b.prop('truck', 58, 55, 2, 2, { color: 0x2a7470 });
  b.fill(60, 55, 66, 56);
  b.walls(60, 55, 66, 56, WALL.BUILDING, STOREY_H);
  b.ladder(67, 55, '-x');
  b.label('SNOOZLE FREIGHT', 45, 50.3, 10, GOLD, E);
  b.label('DREAMWELL', 63, 54.3, 10, LAV, E);
  b.note(
    54,
    51,
    'Note on a car seat',
    '7:20 a.m. Stuck. A whole crowd in pyjamas walking WEST up the middle of the road, eyes shut, humming. Came from the coast. Locked the doors. Seat reclines all the way. Just resting my ey',
  );
  b.pick('ammo', 46, 50);
  b.pick('medkit', 56, 53);
  b.pick('ammo', 72, 55);
  // Pell's trail: the silk eye mask on the south guardrail, near the crossover.
  b.note(
    76,
    57,
    'Silk eye mask on the guardrail',
    'Silk eye mask, monogrammed G.P. Tag: "Dreamwell Executive Rest Kit." The elastic is stretched, as if someone walked a long way with it pushed up on his forehead.',
  );
  b.label('G.P.', 76.5, 56.6, 9, LAV, E);
  for (const [x, z, r] of [
    [16, 47, S],
    [22, 52, E],
    [34, 53.5, E],
    [48, 53, E],
    [62, 52, E],
    [76, 52, N],
    [77, 46, WEST],
    [56, 44.5, WEST],
  ] as const)
    b.arrow(x, z, r);
  for (const x of [26, 42, 58, 90]) zz(x, 46.5);

  // ---- The inside lane east of the tanker (the escort, 5.4): car walls on the hard shoulder and lane 2, never in lane 1.
  for (const x of [46, 62, 70, 96, 114]) car(x, 41);
  for (const x of [37, 50, 58, 78, 86, 100, 110]) car(x, 47);
  car(52, 41);
  car(80, 41);
  car(108, 41); // Under-Bed spots, slippers toward the guardrail
  car(44, 46);
  car(66, 46);
  car(94, 46); // ...and toward lane 2
  b.pick('ammo', 64, 47);
  b.pick('ammo', 98, 47);
  b.pick('medkit', 84, 41);

  // ---- Exit 11 (5.5): the sign gantry (storey 2, a ladder at each end), the Guard trucks boxed in, the tow truck, the
  //      lorry on its side across the off-ramp, bed frames everywhere. The bus stops at pump island 4 on the lay-by.
  b.fill(121, 40, 122, 40);
  b.fill(121, 57, 122, 57);
  b.walls(121, 40, 122, 40, WALL.BUILDING, STOREY_H);
  b.walls(121, 57, 122, 57, WALL.BUILDING, STOREY_H);
  b.ladder(123, 40, '-x');
  b.ladder(120, 57, '+x');
  b.prop('truck', 124, 51, 3, 2, { color: OLIVE });
  b.prop('truck', 128, 54, 3, 2, { color: OLIVE });
  b.prop('truck', 114, 47, 3, 2, { color: 0xe8a33d }); // the tow truck, stuck in the jam
  b.note(
    117,
    47,
    "Headcount sheet in the tow truck's wipers",
    'CONVOY HEADCOUNT, Route 9. 6:30 61. 7:00 61. 7:30 61. 8:00 61. 8:30 61. 9:00 61. All awake, all present. Snacks: low. Morale: good. Naps: NONE. Sgt. Tuttle, MBPD',
  );
  b.note(
    117,
    48,
    "Orders clipped inside the tow truck's door",
    'CONVOY ORDERS. Bridge Post 9 section escorts 61 civilians east on Route 9 to the county reception camp. If the road jams, haul road along the river. Wait for the No. 9 (Dot) at Junction 12. Sgt. Okafor',
  );
  for (const [x, z, w, d] of [
    [131, 48, 2, 1],
    [134, 51, 1, 2],
    [137, 47, 2, 1],
    [132, 56, 2, 1],
    [138, 53, 1, 2],
    [119, 52, 2, 1],
  ] as const)
    b.prop('bed', x, z, w, d);
  b.label('EXIT 11', 121.5, 47, 20, '#8fe3c0', E);
  b.label('EXIT 11', 133, 54.5, 14, '#8fe3c0', S);
  b.label('PUMP 4: HGV DIESEL', 126.5, 39.6, 10, GOLD, E);
  const pump = b.obj('terminal', 126, 40, 'Pump 4 button');
  // The off-ramp's mouth: the flatbed on its side, its spilled frames, the waybill in its cab.
  // The flatbed lies along x across the mouth; the winch drags it 4 tiles west, toward the tow truck, onto the blocks at
  // x 130-133 on the deck's edge (solid before and after, so what is drawn always matches what blocks).
  b.carve(130, 58, 137, 58, F.ASPHALT);
  b.prop('barrier', 130, 58, 4, 1);
  const lorry = b.door(134, 58, 137, 58, 'barricade', 'FLATBED LORRY', { look: 'flatbed' });
  b.note(
    135,
    57,
    "Waybill in the overturned lorry's cab",
    "PINECONE LUMBER CO. Load: 400 bed frames (second of two). Deliver to: Dreamwell, Pillow Point. Driver's note: swerved for sleepers, 7:31. Frames fine. Me fine. Lorry not fine.",
  );
  // The closed span: barriers, then the hole where the joint is open.
  for (const z of [40, 44, 50, 54]) b.prop('barrier', 140, z, 1, z === 54 ? 4 : 4);
  b.label('ROAD CLOSED, BRIDGE JOINT WORKS', 139, 48.5, 12, RED, N);
  b.pick('ammo', 141, 48);
  b.pick('ammo', 118, 44);
  b.pick('medkit', 119, 42);
  b.lamp(121.5, 43);
  b.lamp(121.5, 54);
  b.arrow(131, 53, S);
  b.arrow(129, 50, E);

  // ---- The off-ramp: a slip lane east along the deck's south side, past the joint hole, then a long flight down.
  b.carve(134, 59, 170, 62, F.ASPHALT);
  b.fill(138, 58, 170, 58);
  b.walls(138, 58, 170, 58, WALL.BUILDING, 1.1); // its parapet
  b.label('OFF-RAMP', 150, 60.5, 14, CREAM, E);
  for (const x of [142, 156, 168]) b.arrow(x, 61, E);
  b.lamp(150, 62.6);

  // ---- The joint repair: a hole in the deck, the scaffold platform standing in it (a crane key on it).
  b.open(143, 40, 150, 57);
  b.carve(145, 46, 148, 51, F.WOOD);
  b.item('part', 'cranekey', 147, 47, 'crane key');
  b.label('JOINT REPAIR', 146.5, 49.2, 10, GOLD, E);
  b.pick('ammo', 145, 50);

  // ---- The east deck (5.13), past the hole: the car walls go on, a coach with a ladder up its back (roof on storey 2).
  for (const x of [154, 176, 188]) car(x, 41);
  for (const x of [156, 172, 184]) car(x, 47);
  car(170, 41);
  car(180, 46); // Under-Bed spots
  for (const [x, z] of [
    [160, 51],
    [166, 55],
    [174, 50],
    [152, 56],
  ] as const)
    car(x, z);
  b.fill(182, 51, 188, 53);
  b.walls(182, 51, 188, 53, WALL.BUILDING, STOREY_H); // the coach
  b.ladder(189, 52, '-x');
  b.label('MALLOW COACHES', 185, 50.4, 10, SKY, E);
  b.pick('ammo', 164, 44);
  b.pick('medkit', 178, 41);
  for (const x of [166, 186]) b.arrow(x, 44.5, E);
  for (const x of [162, 180]) zz(x, 52.5);

  // ------------------------------------------------------------------
  // 2. The Sweet Dreams rest stop (storey 1, on its embankment north of the deck): shop, cafe, fuel yard, forecourt
  // ------------------------------------------------------------------
  // The deck's north fence, with the service gate at the Exit 11 lay-by and the truck park's exit lane.
  b.fill(104, 38, 192, 39);
  b.walls(104, 38, 192, 39, WALL.FENCE, 1.6);
  const gate = b.door(134, 38, 137, 39, 'fence', 'SERVICE GATE');
  b.carve(157, 38, 159, 39, F.ASPHALT);
  // Forecourt (the on-ramp lands at its west end), the car park, the pumps.
  b.carve(104, 23, 149, 37, F.CONCRETE);
  b.carve(98, 23, 103, 31, F.CONCRETE);
  for (const x of [112, 118, 124]) b.prop('terminal', x, 28, 1, 2, { color: 0xffd43b });
  b.label('SWEET DREAMS REST STOP', 118, 33, 18, GOLD, E);
  b.prop('billboard', 104, 23, 3, 1, { rot: 0 }); // Snoozle-on-a-pillow, seen from the deck
  b.prop('van', 138, 24, 1, 3, { color: 0xf6ecd2 }); // the camper van
  b.label('HAPPY CAMPER', 139.5, 25.5, 8, CREAM, S);
  car(141, 23);
  car(147, 23);
  car(142, 27, 2, 1);
  alarm(145, 27);
  b.pick('ammo', 108, 30);
  b.pick('medkit', 128, 25);
  for (const [x, z] of [
    [110, 25],
    [126, 31],
    [140, 34],
  ] as const)
    b.lamp(x, z);
  b.arrow(104, 29, E);
  b.arrow(114, 24.5, N);
  b.arrow(136, 36, N);

  // ---- The shop: snack aisles, coffee bar, the Snoozle plush wall, Power Nap Pods. Back office (master switch) and the
  //      stockroom (the checkpoint, behind the counter) along its back wall; the fuel yard behind.
  b.fill(108, 9, 130, 22);
  b.walls(108, 9, 130, 22, WALL.BUILDING, STOREY_H);
  b.carve(109, 15, 129, 21, F.INTERIOR);
  b.carve(109, 10, 114, 13, F.INTERIOR); // back office
  b.carve(112, 14, 112, 14, F.INTERIOR);
  b.carve(119, 10, 129, 13, F.SAFE); // stockroom
  const stockDoor = b.door(123, 14, 124, 14, 'shutter', 'STOCKROOM');
  const backDoor = b.door(125, 9, 126, 9, 'shutter', 'BACK DOOR');
  b.carve(118, 22, 120, 22, F.INTERIOR); // front doors
  b.carve(130, 17, 130, 18, F.INTERIOR); // side door
  b.prop('counter', 119, 16, 9, 1, { color: 0xf2e6d0 });
  b.prop('shelf', 110, 17, 6, 1, { color: 0x8fe3c0 });
  b.prop('shelf', 110, 19, 6, 1, { color: 0xffb36b });
  b.prop('counter', 109, 15, 1, 1, { color: 0x9a6a48 }); // coffee bar
  b.prop('shelf', 129, 20, 1, 1, { color: 0xff8fc8 });
  b.prop('shelf', 128, 21, 2, 1, { color: 0xff8fc8 }); // Snoozle plush
  b.prop('bed', 121, 20, 2, 1);
  b.prop('bed', 124, 20, 2, 1); // Power Nap Pods
  b.note(
    122,
    17,
    'Note taped to the shop till',
    'Pump 4 (HGV diesel) needs the master switch in the back office AND the pump button held at the same time. Two people. Yes, I know. Head office says it\'s "safety". Marj',
  );
  b.label('SNACKS', 113, 18, 10, CREAM, E);
  b.label('POWER NAP PODS', 123, 21.6, 8, LAV, E);
  b.pick('ammo', 117, 21);
  b.pick('medkit', 109, 21);
  b.lamp(114, 18);
  b.lamp(124, 18.5);
  // Back office.
  const master = b.obj('terminal', 109, 10, 'Master switch');
  b.prop('desk', 111, 10, 2, 1);
  b.label('MASTER SWITCH', 110.5, 11.6, 10, YEL, E);
  b.lamp(111, 12);
  // The stockroom (checkpoint): Espressos on the shelf.
  b.prop('shelf', 119, 10, 4, 1, { color: 0xc8a27a });
  b.pick('smg', 127, 10);
  b.pick('shotgun', 128, 10);
  b.pick('rifle', 129, 11);
  b.pick('autoshotgun', 129, 12);
  b.pick('ammo', 119, 13);
  b.pick('ammo', 120, 13);
  b.pick('ammo', 121, 13);
  for (const x of [125, 126, 127, 128]) b.pick('medkit', x, 13);
  for (const x of [119, 120, 121, 122]) b.pick('espresso', x, 11);
  b.pick('armor', 129, 13);
  b.pick('rattle', 124, 10);
  const latch = b.obj('lever', 127, 11, 'Open the safe room door');
  b.note(
    122,
    12,
    'Poster in the stockroom',
    'SWEET DREAMS REST STOP. Tired? Try a Power Nap Pod! 20 minutes, $5, free Hush spritz included. Proud partner of Dreamwell Sleep Co. Drive rested!',
  );
  b.label('SAFE ROOM', 124, 11.8, 16, RED, E);
  b.lamp(124, 12);
  // The fuel yard and the side alley round to the forecourt; the cafe kiosk across the alley.
  b.carve(109, 4, 134, 8, F.CONCRETE);
  b.carve(131, 9, 134, 22, F.CONCRETE);
  for (const [x, z] of [
    [126, 4],
    [127, 4],
    [128, 4],
    [133, 4],
    [110, 4],
    [111, 5],
  ] as const)
    b.prop('barrel', x, z);
  b.item('drum', 'diesel', 129, 5, 'diesel drum');
  b.item('drum', 'diesel', 131, 5, 'diesel drum');
  b.item('drum', 'diesel', 130, 6, 'diesel drum');
  b.label('FUEL YARD', 120, 6, 14, GOLD, E);
  b.label('DIESEL', 130.5, 7.5, 9, RED, E);
  b.pick('ammo', 112, 7);
  b.fill(135, 10, 142, 22);
  b.walls(135, 10, 142, 22, WALL.BUILDING, STOREY_H);
  b.carve(136, 11, 141, 21, F.WOOD);
  b.carve(135, 14, 135, 15, F.WOOD); // the cafe doorway, on the alley
  b.prop('counter', 140, 12, 1, 5, { color: 0x9a6a48 });
  b.prop('bench', 137, 18, 3, 1);
  b.prop('bench', 137, 20, 3, 1);
  b.pick('cocoa', 139, 12);
  b.pick('ammo', 141, 20);
  b.label('SNOOZE CAFE', 138.5, 15, 10, LAV, E);
  b.lamp(132.5, 12);
  b.lamp(132.5, 20);
  b.arrow(132.5, 9, S);
  b.arrow(132.5, 21, S);
  // Security alarms: the front doors, the side door, the cafe doorway, the back office.
  b.securityAlarm(117, 23, '+z');
  b.securityAlarm(131, 16, '+x');
  b.securityAlarm(134, 13, '-x');
  b.securityAlarm(113, 10, '+z');

  // ------------------------------------------------------------------
  // 3. The truck park (storey 1): barrier (5.11), an entry pocket, the lorry rows and the truck wash (the Foreman's
  //    floor), the car row along the fence, the exit booth and the exit barrier (5.12) on the bus's lane.
  // ------------------------------------------------------------------
  b.carve(150, 4, 192, 37, F.ASPHALT);
  b.fill(150, 4, 150, 27);
  b.fill(150, 34, 150, 37);
  b.walls(150, 4, 150, 37, WALL.FENCE, 2.2);
  const truckBarrier = b.door(150, 28, 150, 33, 'boom', 'TRUCK PARK');
  b.fill(151, 34, 153, 37);
  b.walls(151, 34, 153, 37, WALL.FENCE, 2.2);
  const exitBarrier = b.door(153, 28, 153, 33, 'boom', 'EXIT BARRIER');
  b.fill(153, 23, 160, 27);
  b.walls(153, 23, 160, 27, WALL.BUILDING, STOREY_H); // the truck stop office
  b.fill(161, 28, 185, 32);
  b.walls(161, 28, 185, 32, WALL.BUILDING, STOREY_H); // the lorry shed
  b.label('TRUCK STOP', 156.5, 22.4, 10, GOLD, E);
  b.label('LORRY SHED', 172, 27.4, 12, CREAM, E);
  // Lorry rows: cab + box trailer (curtains drawn), aisles between.
  const lorry3 = (cx: number, tx: number, z: number, color: number) => {
    b.prop('truck', cx, z, 2, 2, { color });
    b.prop('container', tx, z, 6, 2, { color: 0xe8e3f0 });
  };
  lorry3(152, 154, 6, 0x7fb3e6);
  lorry3(163, 165, 6, 0xc8324b);
  lorry3(174, 176, 6, 0x2a7470);
  b.prop('container', 155, 12, 6, 2, { color: 0xd6cde0 });
  b.prop('truck', 161, 12, 2, 2, { color: 0xf2d06b });
  b.prop('container', 166, 12, 6, 2, { color: 0xd6cde0 });
  b.prop('truck', 172, 12, 2, 2, { color: 0x9ad4b0 });
  lorry3(154, 156, 18, 0xff8a80);
  lorry3(165, 167, 18, 0x8a9ab8);
  lorry3(176, 178, 18, 0xc9a8ff);
  // The truck wash: a drive-through at the east end.
  b.fill(184, 10, 191, 10);
  b.fill(184, 15, 191, 15);
  b.walls(184, 10, 191, 15, WALL.BUILDING, 4);
  b.label('TRUCK WASH', 187.5, 12.5, 12, SKY, E);
  // The car row along the fence, and the Foreman's pickup.
  for (const x of [162, 170, 178, 188]) car(x, 37);
  for (const x of [166, 174]) car(x, 33);
  alarm(183, 35);
  b.prop('truck', 189, 33, 2, 2, { color: HIVIS });
  b.label('FOREMAN ONLY', 190, 35.6, 8, GOLD, S);
  // Exit booth and lane.
  b.prop('terminal', 154, 36);
  b.label('EXIT', 158, 36.4, 16, '#8fe3c0', S);
  b.label('WAY OUT', 158, 34.5, 10, CREAM, S);
  b.pick('ammo', 151, 29);
  b.pick('medkit', 152, 29);
  b.pick('firebomb', 152, 30); // before the Foreman
  b.pick('ammo', 170, 9);
  b.pick('medkit', 182, 21);
  b.pick('ammo', 190, 26);
  b.pick('rifle', 162, 16);
  for (const [x, z] of [
    [152, 25],
    [162, 9.5],
    [176, 15.5],
    [189, 20],
  ] as const)
    b.lamp(x, z);
  b.arrow(151.5, 26, N);
  b.arrow(160, 21, E);
  b.arrow(180, 21, E);
  b.arrow(189, 26, S);
  b.arrow(180, 35, WEST);
  b.arrow(164, 35, WEST);

  // ------------------------------------------------------------------
  // 4. Route 9's cutting, the maintenance station, Maple Tunnel, the east portal (storey 1, in the hills)
  // ------------------------------------------------------------------
  b.carve(192, 40, 203, 53, F.ASPHALT);
  b.carve(204, 40, 213, 50, F.ASPHALT);
  for (const [x, z] of [
    [194, 41],
    [200, 41],
    [196, 51],
    [206, 49],
  ] as const)
    car(x, z);
  car(198, 47);
  car(192, 47);
  b.label('MAPLE TUNNEL', 205, 46, 20, CREAM, E);
  for (const x of [196, 206]) b.arrow(x, 44.5, E);
  // The maintenance station (5.14 checkpoint): fan controls, a bunk, the CCTV wall, the Stargazer on the rack.
  b.walls(203, 31, 212, 39, WALL.BUILDING, 14);
  b.carve(204, 32, 211, 38, F.SAFE);
  const stationDoor = b.door(206, 39, 208, 39, 'shutter', 'MAINTENANCE STATION');
  const tunnelDoor = b.door(212, 36, 212, 37, 'shutter', 'TUNNEL DOOR');
  const fans = b.obj('lever', 211, 32, 'Start the tunnel fans');
  b.prop('terminal', 206, 32, 3, 1, { color: 0x2f5f78 }); // the CCTV wall
  b.prop('bed', 204, 35, 1, 2);
  b.prop('desk', 209, 33, 1, 1);
  b.note(
    208,
    34,
    'Tunnel incident log',
    'AUTO LOG, MAPLE TUNNEL. 09:38 Cam 6: pedestrian dragging mattress, eastbound. 09:44 Pedestrian lying across east portal. 09:45 Wind sensors: rhythmic gusts, 6 s cycle. 09:46 Fans OFF. Tunnel CLOSED.',
  );
  b.pick('stargazer', 204, 32);
  b.pick('rifle', 205, 38);
  b.pick('shotgun', 204, 38);
  b.pick('smg', 210, 38);
  b.pick('autoshotgun', 211, 38);
  b.pick('ammo', 211, 34);
  b.pick('ammo', 211, 35);
  b.pick('ammo', 210, 34);
  for (const x of [206, 207, 208, 209]) b.pick('medkit', x, 37);
  b.pick('espresso', 204, 33);
  b.pick('espresso', 205, 33);
  b.pick('firebomb', 211, 33);
  b.label('SAFE ROOM', 207.5, 35.4, 16, RED, E);
  b.label('FANS', 210.5, 33.6, 9, YEL, E);
  b.lamp(207.5, 35.5);
  // The station's tunnel door and the passage into the tube; supplies just inside.
  b.carve(213, 36, 216, 37, F.TILES);
  b.carve(215, 38, 216, 41, F.TILES);
  b.pick('ammo', 214, 37);
  b.pick('medkit', 216, 37);
  // Maple Tunnel: a straight tube, 9 tiles wide (three 3-tile lanes), 29 long; the portal barrier at its west mouth.
  b.carve(214, 42, 214, 50, F.ASPHALT);
  const portal = b.door(214, 42, 214, 50, 'boom', 'TUNNEL CLOSED, VENTILATION OFF');
  b.carve(215, 42, 243, 50, F.TILES);
  // Cover cars staggered in the three lanes (A z 42-44, B z 45-47, C z 48-50), offset lane to lane, every 5 tiles.
  for (const x of [217, 222, 227, 232, 237]) car(x, 42);
  for (const [x, z] of [
    [219, 45],
    [224, 47],
    [229, 45],
    [234, 47],
    [239, 46],
  ] as const)
    car(x, z);
  for (const x of [220, 225, 230, 235]) car(x, 50);
  for (const x of [218, 226, 234, 242]) b.lamp(x, 46.5);
  b.label('MAPLE TUNNEL', 217, 46.5, 14, CREAM, E);
  for (const z of [43, 46, 49]) b.label('— — —', 233.8, z + 0.5, 16, RED, S); // 18 m from the Snorer: shots count from here
  b.label('GUST LINE', 232.6, 46.5, 10, RED, E);
  b.label('LANE A', 219, 43.3, 8, CREAM, E);
  b.label('LANE B', 221, 46.3, 8, CREAM, E);
  b.label('LANE C', 222, 49.3, 8, CREAM, E);
  // The east mouth: Big Lou across it (his body is the door), daylight and the embankment beyond.
  b.carve(244, 42, 244, 50, F.ASPHALT);
  const snorer = b.door(244, 42, 244, 50, 'boss');
  b.carve(245, 40, 253, 52, F.ASPHALT);
  b.paint(250, 44, 253, 52, F.GRASS);
  b.label('EMBANKMENT', 251.5, 48, 9, CREAM, S);
  // The east portal control room (the part's end; part 2's start room).
  b.walls(246, 31, 253, 39, WALL.BUILDING, 14);
  b.carve(247, 32, 252, 38, F.SAFE);
  const controlDoor = b.door(249, 39, 250, 39, 'shutter', 'EAST PORTAL');
  b.prop('terminal', 247, 32, 3, 1, { color: 0x2f5f78 });
  b.prop('radio', 252, 32);
  b.label('EAST PORTAL CONTROL', 249.5, 35.5, 10, CREAM, E);
  b.lamp(249.5, 35);
  b.lamp(248, 41);

  // ------------------------------------------------------------------
  // 5. Under the viaduct (storey 0): the crane pit and the on-ramp, the roadworks compound, Flats Road, the landing yard
  // ------------------------------------------------------------------
  b.level(0);
  b.carve(92, 40, 191, 57, F.CONCRETE);
  b.paint(92, 46, 191, 51, F.ASPHALT);
  // Pillar rows (piers), clear of the compound's buildings and the ways through.
  for (const x of [106, 118, 130, 158, 170, 182]) {
    b.fill(x, 42, x + 1, 43);
    b.fill(x, 54, x + 1, 55);
  }
  b.fill(92, 54, 93, 55);
  b.walls(92, 40, 191, 57, WALL.BUILDING, 6);
  // The station's and the control room's blocks are concrete, not the hill's rock (their storey-1 walls continue these).
  b.walls(203, 31, 212, 39, WALL.BUILDING, 14);
  b.walls(246, 31, 253, 39, WALL.BUILDING, 14);
  // The crane pit (open to the sky) and the crane: its tower, the cab on top (storey 1) up a ladder.
  b.carve(92, 30, 98, 39, F.DIRT);
  b.fill(94, 31, 96, 33);
  b.walls(94, 31, 96, 33, WALL.BUILDING, 6);
  b.ladder(95, 34, '-z');
  b.walls(99, 30, 99, 39, WALL.ROCK, 4);
  b.label('LOAD MOVING', 95, 37, 11, RED, E);
  b.pick('ammo', 92, 38);
  b.pick('medkit', 93, 38);
  b.lamp(96.5, 38.5);
  // The on-ramp: a long flight up north to the forecourt; the shipping container across its foot.
  b.stairs(100, 32, 103, 39, '-z');
  b.walls(104, 30, 104, 39, WALL.ROCK, 4);
  // The container lies along x across the ramp's foot; the crane swings it 4 tiles east onto a run of jersey barriers
  // at x 104-107 (the lowest, flattest solid prop: nothing shows through or under the container once it lands).
  const container = b.door(100, 40, 103, 41, 'barricade', 'SHIPPING CONTAINER', {
    look: 'container',
  });
  b.prop('barrier', 104, 40, 4, 2);
  b.label('ON-RAMP', 101.5, 43, 12, GOLD, E);
  b.arrow(101.5, 44.5, N);
  // The site office (optional): the compound's best guns, an Espresso.
  b.fill(108, 41, 115, 46);
  b.walls(108, 41, 115, 46, WALL.BUILDING, 6);
  b.carve(109, 42, 114, 45, F.INTERIOR);
  b.carve(111, 46, 112, 46, F.INTERIOR);
  b.prop('desk', 109, 42, 2, 1);
  b.prop('shelf', 114, 42, 1, 2);
  b.pick('autoshotgun', 112, 42);
  b.pick('rifle', 113, 42);
  b.pick('espresso', 109, 45);
  b.pick('ammo', 110, 45);
  b.pick('firebomb', 114, 45);
  b.label('SITE OFFICE', 111.5, 47.3, 10, YEL, E);
  b.lamp(111.5, 43.5);
  // Tipper trucks between the pillars (a key in one's cab), stacked joint sections, cones.
  b.prop('truck', 118, 50, 3, 2, { color: HIVIS });
  b.item('part', 'cranekey', 121, 50, 'crane key');
  b.prop('truck', 125, 44, 3, 2, { color: HIVIS });
  b.label('TIPPER', 119.5, 52.6, 9, CREAM, E);
  b.prop('container', 124, 55, 6, 2, { color: 0x8a8a99 });
  b.prop('pallet', 132, 56, 2, 1);
  b.prop('crate', 134, 56);
  for (const [x, z] of [
    [104, 50],
    [116, 48],
    [128, 52],
    [136, 47],
    [150, 44],
    [140, 52],
  ] as const)
    b.prop('beacon', x, z);
  b.label('JOINT SECTIONS', 127, 54.4, 9, CREAM, E);
  // The tea cabin: a key by the kettle.
  b.fill(136, 41, 142, 45);
  b.walls(136, 41, 142, 45, WALL.BUILDING, 6);
  b.carve(137, 42, 141, 44, F.INTERIOR);
  b.carve(139, 45, 139, 45, F.INTERIOR);
  b.prop('counter', 137, 42, 2, 1, { color: 0xf2e6d0 });
  b.prop('bench', 140, 44, 2, 1);
  b.item('part', 'cranekey', 139, 42, 'crane key');
  b.label('TEA', 139, 46.3, 10, CREAM, E);
  // Pier 14 and the scaffold stair up to the platform in the joint hole.
  b.stairs(146, 52, 147, 54, '-z', F.WOOD);
  b.fill(145, 52, 145, 54);
  b.walls(145, 52, 145, 54, WALL.FENCE, 6);
  b.fill(148, 52, 149, 55);
  b.walls(148, 52, 149, 55, WALL.BUILDING, 6);
  b.label('PIER 14', 148.5, 56.6, 10, CREAM, E);
  b.pick('ammo', 144, 56);
  b.pick('medkit', 142, 50);
  // The compound fence and its gate; the site board.
  b.fill(152, 40, 152, 57);
  b.walls(152, 40, 152, 57, WALL.FENCE, 2.2);
  b.carve(152, 46, 152, 49, F.ASPHALT);
  b.note(
    154,
    45,
    'Site board by the compound gate',
    'ROUTE 9 VIADUCT JOINT REPAIR. Night crew 10 p.m. to 6 a.m. HARD HATS ON AT ALL TIMES. Crane keys kept in 3 places so NOBODY naps in the crane. (Looking at you, Doug.)',
  );
  b.label('ROADWORKS', 154.5, 47.5, 12, YEL, N);
  for (const [x, z] of [
    [100, 47],
    [120, 46.5],
    [134, 49],
    [148, 44],
    [97, 52],
  ] as const)
    b.lamp(x, z);
  b.arrow(150, 48.5, WEST);
  b.arrow(126, 48.5, WEST);
  b.arrow(104, 47, N);
  // Flats Road east of the compound: pillars, and the roadworks' DIVERSION weave.
  for (const z of [44, 46, 48]) b.prop('barrier', 166, z, 1, 2);
  for (const z of [47, 49, 51]) b.prop('barrier', 176, z, 1, 2);
  b.label('DIVERSION', 172, 48.5, 14, YEL, WEST);
  b.label('FLATS ROAD', 186, 49, 14, CREAM, WEST);
  for (const [x, z] of [
    [184, 52],
    [174, 45],
    [164, 52],
    [158, 48.5],
  ] as const)
    b.arrow(x, z, WEST);
  b.pick('ammo', 168, 52);
  b.pick('medkit', 188, 44);
  for (const [x, z] of [
    [188, 50],
    [162, 46],
    [174, 54],
  ] as const)
    b.lamp(x, z);
  // The landing yard by the river, at the foot of the off-ramp's flight.
  b.carve(179, 58, 190, 64, F.DIRT);
  b.stairs(171, 59, 178, 62, '-x');
  b.prop('barrier', 189, 60, 1, 4);
  b.label('HAUL ROAD', 184, 62, 12, CREAM, E);
  b.label('SITE TRAFFIC ONLY', 188.4, 61, 8, RED, N);
  b.pick('ammo', 181, 64);
  b.arrow(181, 60, N);

  // ------------------------------------------------------------------
  // 6. The crane cab (storey 1) on its tower
  // ------------------------------------------------------------------
  b.level(1);
  b.carve(94, 31, 96, 33, F.CONCRETE);
  const crane = b.obj('lever', 94, 31, 'Lift the container off the ramp');
  b.note(
    96,
    32,
    'Logbook in the crane cab',
    "6:05 a.m. Shift done. 6:50 purple haze coming up the river, smells lovely, like my nan's drawers. Five minutes in the cab before I drive home.",
  );
  b.label('CRANE', 95, 33.4, 9, YEL, E);

  // ------------------------------------------------------------------
  // 7. Storey 2: the trailer roofs, the EXIT 11 gantry, the coach roof
  // ------------------------------------------------------------------
  b.level(2);
  b.carve(42, 51, 48, 52, F.CONCRETE);
  b.pick('rifle', 43, 51);
  b.pick('ammo', 44, 52);
  b.carve(60, 55, 66, 56, F.CONCRETE);
  b.pick('ammo', 61, 55);
  b.pick('rattle', 62, 56);
  b.carve(121, 40, 122, 57, F.CONCRETE);
  b.label('EXIT 11', 121.5, 49, 14, '#8fe3c0', E);
  b.pick('ammo', 121, 46);
  b.carve(182, 51, 188, 53, F.CONCRETE);
  b.pick('ammo', 183, 52);
  b.level(1);

  // ------------------------------------------------------------------
  // 8. The No. 9's track (storey 1), Under-Bed hide spots, density
  // ------------------------------------------------------------------
  // Leg 1: off the hard shoulder into the inside lane, east to the Exit 11 lay-by (track point 4). Leg 2: left through
  // the service gate, right along the forecourt, right down the truck park's exit lane, left onto Route 9, east to the
  // west portal. Every corner is an arc of 22.5-degree steps.
  const track: [number, number][] = [
    [18.5, 41.5],
    [22.5, 41.5],
    [26.5, 42.5],
    [30.5, 44.5],
    [127.5, 44.5],
    ...arc(131.5, 40.5, 4, Math.PI / 2, 0, 4),
    ...arc(139.5, 35.5, 4, Math.PI, 1.5 * Math.PI, 4),
    ...arc(154.5, 35.5, 4, 1.5 * Math.PI, 2 * Math.PI, 4),
    ...arc(162.5, 40.5, 4, Math.PI, Math.PI / 2, 4),
    [209.5, 44.5],
  ];
  const bus = b.vehicle(
    'bus',
    track.filter((p, i, a) => i === 0 || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > 0.01),
  );
  const LEG1 = 4,
    LEG2 = b.vehicles[bus].track.length - 1;

  // Hide 0 is the teaching spot (always filled): the hatchback in front of the refuge, slippers toward the door.
  const hides: [number, number, RampDir][] = [
    [9, 44, '-z'],
    [25, 50, '-x'],
    [40, 51, '-z'],
    [44, 55, '+z'],
    [70, 52, '+x'], // the westbound jam
    [52, 41, '-z'],
    [44, 46, '+z'],
    [66, 46, '+z'],
    [80, 41, '-z'],
    [94, 46, '+z'],
    [108, 41, '-z'], // the escort's edges
    [138, 25, '-x'], // the camper van
    [156, 7, '+z'],
    [168, 12, '-z'],
    [179, 18, '-z'],
    [159, 19, '+z'],
    [188, 37, '-z'], // the truck park's trailers, car row
    [170, 41, '-z'],
    [180, 46, '+z'], // the east deck
  ];
  for (const [x, z, f] of hides) b.hide(x, z, f);
  // Car alarms: the jam and both edges of the escort lanes, never the bus's own lane.
  for (const [x, z] of [
    [24, 55],
    [40, 41],
    [56, 51],
    [72, 47],
    [88, 41],
    [104, 47],
    [166, 47],
    [198, 50],
  ] as const)
    alarm(x, z);

  // The rest of the jam: cars wherever a whole one-tile ring round one is still free, so it never closes a way through,
  // never sits on a pickup, a note or a hide spot's slippers, and never in the bus's lane or the crossovers.
  const taken = new Set<string>();
  for (const p of [...b.pickups, ...b.notes])
    if (Math.round(p.y / STOREY_H) === 1)
      taken.add(`${Math.floor(p.x / 2)},${Math.floor(p.z / 2)}`);
  for (const h of b.hides) taken.add(`${Math.floor(h.x / 2)},${Math.floor(h.z / 2)}`);
  const tp = b.vehicles[bus].track;
  for (let k = 1; k < tp.length; k++)
    for (let t = 0; t <= 1; t += 0.05) {
      const cx = Math.floor((tp[k - 1].x + (tp[k].x - tp[k - 1].x) * t) / 2),
        cz = Math.floor((tp[k - 1].z + (tp[k].z - tp[k - 1].z) * t) / 2);
      for (let dz = -2; dz <= 2; dz++)
        for (let dx = -2; dx <= 2; dx++) taken.add(`${cx + dx},${cz + dz}`);
    }
  const WH = W * H;
  /** The car's footprint (x0..x1, z0..z1) is open, untaken floor and the ring round it has no prop, wall or door. */
  const free = (x0: number, z0: number, x1: number, z1: number) => {
    for (let z = z0 - 1; z <= z1 + 1; z++)
      for (let x = x0 - 1; x <= x1 + 1; x++) {
        const i = WH + z * W + x,
          inside = x >= x0 && x <= x1 && z >= z0 && z <= z1;
        if (
          b.solid[i] ||
          b.propCell[i] ||
          b.floor[i] === F.NONE ||
          b.doorCell[i] >= 0 ||
          b.ramp[i] ||
          (inside && taken.has(`${x},${z}`))
        )
          return false;
      }
    return true;
  };
  const scatter = (x0: number, x1: number, zs: number[], seed: number) => {
    for (let x = x0; x <= x1; x += 2)
      for (const z of zs) {
        const h = hash2(x * 3 + seed, z * 5 + seed);
        if (h < 0.4) continue;
        const vert = h > 0.88,
          w = vert ? 1 : 2,
          d = vert ? 2 : 1;
        if (free(x, z, x + w - 1, z + d - 1)) car(x, z, w, d);
      }
  };
  scatter(5, 14, [47, 50, 53, 55], 1); // behind the bus
  scatter(22, 116, [51, 53, 55, 56], 2);
  scatter(23, 117, [50, 52, 54], 3); // the westbound jam
  scatter(36, 116, [41, 47], 4); // the escort lane's walls
  scatter(152, 190, [50, 52, 54, 56], 5);
  scatter(152, 190, [41, 47], 6); // the east deck
  scatter(193, 210, [41, 48, 50], 7); // the cutting

  b.density(14, 40, 120, 57, 1.3); // the jam
  b.density(92, 40, 191, 64, 1.2); // under the viaduct (both storeys)
  b.density(151, 4, 192, 37, 1.3); // the truck park
  b.density(214, 42, 244, 50, 0); // the tube: only the sleepers in the cars
  b.density(245, 40, 253, 52, 0);

  // ------------------------------------------------------------------
  // 9. Burst rooms (docs/burst-rooms.html): the truck stop office's store, a site cabin under the deck.
  // ------------------------------------------------------------------
  b.burstRoom({ x0: 154, z0: 24, x1: 159, z1: 26 }, { x0: 156, z0: 23, x1: 157, z1: 23 }, '-z', {
    trigger: 'either',
  });
  b.fakeDoor(158, 27, 159, 27, '+z');
  b.fakeDoor(170, 28, 171, 28, '-z');
  b.level(0);
  b.fill(108, 51, 115, 57);
  b.walls(108, 51, 115, 57, WALL.BUILDING, 6); // a site store among the joint sections
  b.label('SITE STORE', 111.5, 50.3, 8, CREAM, E);
  b.burstRoom({ x0: 109, z0: 52, x1: 114, z1: 56 }, { x0: 111, z0: 51, x1: 112, z1: 51 }, '-z', {
    trigger: 'fuse',
  });
  b.fakeDoor(115, 42, 115, 43, '+x');
  b.fakeDoor(141, 41, 142, 41, '-z');
  b.level(1);

  // ------------------------------------------------------------------
  // Quest (docs/campaign2.md 5.1 to 5.15)
  // ------------------------------------------------------------------
  // 5.1
  b.use(radio, {
    objective: 'Answer Wren on the radio',
    opens: [refugeDoor],
    radio: [
      ['Wren', 'Mum? Everyone? I need to tell you something. I should have said it last night.'],
      ['Wren', "HX-9 sets after a day. After three o'clock tonight, they won't wake up. Ever."],
      ['Wren', 'Whatever wakes them has to be made from HX-9 itself. And I made thirteen tankers.'],
      ['Nori', 'The Hush Works siding had thirteen bays. Twelve empty tankers. One bare bay.'],
      ['Wren', 'Twelve went to City Hall. Nobody knows where the thirteenth went.'],
      ['Dot', "Then we'll go and find it, sweet pea. As soon as somebody clears me a road."],
    ],
  });
  // 5.2
  b.reach(
    { x0: 36, z0: 43, x1: 40, z1: 48, lv: 1 },
    {
      objective: 'Head down the viaduct',
      radio: [
        [
          'Tuttle',
          'Sergeant Tuttle, Mallow Bay Police, up front with the convoy. Sixty-one, all present.',
        ],
        [
          'Okafor',
          "Okafor, Mallow Bay Guard. We're boxed in at Exit 11. Can't go forward or back.",
        ],
        [
          'Pip',
          "Something under that car is GIGGLING. Monster under the bed, but it's a dude. Under-Dude.",
        ],
        [
          'Nori',
          "Fluffy slippers under a car means someone's in there. Shoot first, then walk past.",
        ],
        ['Dot', 'And mind the alarms. Funny. I used to know the words to that tune.'],
      ],
    },
  );
  // 5.3
  b.use(handbrake, {
    objective: "Let off the tanker's handbrake",
    opens: [tankerCab],
    radio: [
      [
        'Dot',
        "That tanker's across three lanes. Let her handbrake off and she'll roll to the rail.",
      ],
      ['Taro', "The road leans left here. She'll find the rail on her own. Gently does it."],
      ['Mochi', 'Handbrake off, nice and slow. Like sliding a pizza down a counter.'],
    ],
  });
  // 5.4
  b.escort(bus, LEG1, {
    objective: 'Walk the bus up to the convoy',
    radio: [
      [
        'Dot',
        "I'll follow you, sweet peas. Stay close or I stop. And I don't drive into sleepers.",
      ],
      ['Pip', 'Escort mission. Everybody hates escort missions.'],
      ['Mochi', "It's a delivery where the parcel drives itself! Keep her rolling!"],
    ],
  });
  // 5.5
  b.holdout(60, {
    objective: 'Hold on while the winch pulls',
    horde: true,
    at: [126.5, 49.5, 1],
    opens: [lorry],
    radio: [
      ['Dot', "Right. Somebody hold my handbag. I'm hooking up that winch myself."],
      ['Nori', "'Pinecone Lumber Co. 400 bed frames. Deliver to Dreamwell.' Hundreds of them."],
      ['Taro', 'Who is buying all these beds?'],
      [
        'Okafor',
        "That winch will bring every sleeper on this bridge. Gantry's yours if you want it.",
      ],
    ],
  });
  // 5.6
  b.reach(
    { x0: 153, z0: 45, x1: 157, z1: 50 },
    {
      objective: 'Climb down to the service road',
      radio: [
        [
          'Okafor',
          "Ramp's clear. We hold this lay-by till your bus is rolling. Then the haul road.",
        ],
        ['Okafor', "We'll wait for you at the Guard roadblock at Junction 12. On the coast."],
        ['Dot', "I'm on fumes, sweet peas. Rest stop's up the on-ramp past the roadworks."],
        ['Nori', "Those sleepers are wearing hard hats. Headshots won't help. Aim for the body."],
        ['Pip', "Headshots don't count? That's not how games work."],
      ],
    },
  );
  // 5.7
  b.collect('cranekey', {
    objective: "Find the crane's keys",
    radio: [
      [
        'Dot',
        "A shipping container fell across the on-ramp. There's a crane by it. Cranes need keys.",
      ],
      ['Nori', "Site board: 'Crane keys kept in three places, so nobody naps in the crane.'"],
      ['Mochi', "Three pickups, one drop-off. That's a good route."],
      ['Taro', "Mind the shade under the bridge. Things like to sleep where it's cool."],
    ],
  });
  // 5.8
  b.use(crane, {
    objective: 'Lift the container off the ramp',
    horde: true,
    opens: [container, stockDoor],
    radio: [
      [
        'Dot',
        'That crane beeps the whole time it moves. Everything under this bridge will hear it.',
      ],
      ['Pip', 'Reversing beeps. In the apocalypse. They are going to LOVE this.'],
      ['Mochi', 'Lift and run, team! Straight up the ramp behind it!'],
    ],
  });
  // 5.9
  b.gather(
    { x0: 119, z0: 10, x1: 129, z1: 13, lv: 1 },
    {
      objective: 'Run for the rest stop shop',
      horde: true,
      checkpoint: true,
      closes: [stockDoor],
      radio: [
        ['Mochi', 'Up the ramp! Red door behind the shop counter! Go, go!'],
        [
          'Nori',
          'Blinking red box over the shop door. Security alarm. Shoot it before it sees you.',
        ],
        [
          'Dot',
          "Not a drop left in her, sweet peas. She's stuck on that lay-by. Forever, unless you help.",
        ],
      ],
    },
  );
  // 5.9b
  b.use(latch, {
    objective: 'Open the safe room door',
    opens: [backDoor, gate],
    radio: [
      ['Nori', 'Espresso. Double shot. Ingredients: being awake. Take one each.'],
      ['Pip', "I've been awake for thirty-one hours. I can hear colours."],
      ['Mochi', "Fuel yard's out back. Let's get Dot a drink."],
    ],
  });
  // 5.10: the No. 9's filler cap, on the lay-by beside pump island 4.
  b.carry(
    'diesel',
    { x0: 124, z0: 40, x1: 131, z1: 42, lv: 1 },
    {
      objective: 'Carry diesel to the bus',
      radio: [
        ['Dot', 'Three drums to get her engine turning. Then pump 4 fills her up properly.'],
        [
          'Mochi',
          'Heavy parcels! Carrier walks, everybody else covers. Signed, sealed, delivered.',
        ],
        ['Pip', "Carry one and you've only got your pistol. Inventory management!"],
        ['Taro', 'Slow and steady. I was built for this part.'],
      ],
    },
  );
  // 5.11
  b.split(pump, master, {
    objective: 'Hold the pump and the master switch',
    opens: [truckBarrier],
    radio: [
      [
        'Nori',
        "Note on the till: 'Pump 4 needs the master switch AND the pump button. Two people.'",
      ],
      ['Mochi', 'Split up! Two on the pump, two in the office. Call it on three!'],
      ['Pip', 'A co-op puzzle! I have trained my whole life for this.'],
      ['Dot', "Fill her right up, sweet peas. It's a long way to the coast."],
    ],
  });
  // 5.12
  b.reach(
    { x0: 155, z0: 33, x1: 160, z1: 37, lv: 1 },
    {
      objective: 'Get through the truck park',
      brute: true,
      opens: [exitBarrier],
      radio: [
        ['Dot', 'Something big in a hi-vis vest is walking that truck park. With a walkie-talkie.'],
        ['Pip', "He keeps saying 'copy' into it. Copy That. That's his name now."],
        ['Taro', "Same vest as Gerald's. They must hand those out to the big ones."],
        ['Mochi', "Spread out, keep shooting! Don't let him pin you against a lorry!"],
      ],
    },
  );
  // 5.13
  b.escort(bus, LEG2, {
    objective: 'Walk the bus to Maple Tunnel',
    opens: [stationDoor],
    radio: [
      ['Dot', 'Full tank, happy bus. Same as before, sweet peas. Stay close and clear the road.'],
      ['Tuttle', 'Convoy at Junction 12. Sixty-one, all present. Nobody naps. I am counting.'],
      ['Wren', "The Bell's running on those four car batteries. They'll hold till about midnight."],
      ['Pip', 'Escort mission two. The sequel. Sequels are always harder.'],
    ],
  });
  // 5.14
  b.gather(
    { x0: 204, z0: 32, x1: 211, z1: 38, lv: 1 },
    {
      objective: 'Get into the maintenance station',
      checkpoint: true,
      closes: [stationDoor],
      radio: [
        ['Nori', "Tunnel camera 6. There's a man asleep across the far exit. On a mattress."],
        ['Dot', "That's Big Lou! He's on my CB every night. Snores on channel 9, too."],
        [
          'Taro',
          "And here's a rifle with a telescope strapped on. A stargazer after my own heart.",
        ],
      ],
    },
  );
  // 5.14b
  b.use(fans, {
    objective: 'Start the tunnel fans',
    opens: [tunnelDoor, portal, controlDoor],
    radio: [
      ['Nori', "'Barrier opens with ventilation on.' Fans first. Then we go in."],
      ['Pip', "Hear that? That's not the fans. That's snoring. That's BOSS snoring."],
      [
        'Wren',
        'Big snores mean big lungs. When he breathes in, something has to give. Watch his nose.',
      ],
    ],
  });
  // 5.15: the Snorer lies across the east mouth (the 'boss' door right behind him), facing down the tube; he rolls
  // B (middle) -> A (north) -> C (south). The end zone is the control room behind him.
  b.gather(
    { x0: 247, z0: 32, x1: 252, z1: 38, lv: 1 },
    {
      objective: 'Get through Maple Tunnel',
      closes: [controlDoor],
      boss: 'snorer',
      bossAt: [242.8, 46.5, 1],
      bossFace: '-x',
      bossSpots: [
        [242.8, 43.5, 1],
        [242.8, 49.5, 1],
      ],
      bossOpens: [snorer],
      radio: [
        [
          'Dot',
          "Lou, honey, you're blocking the whole tunnel. Sweet peas, be nice. He's a sweetheart.",
        ],
        ['Pip', "He snores like a lorry on a rumble strip. Rumble Strip. That's his boss name."],
        ['Nori', 'When he breathes out, get behind a car. When he breathes in, move up.'],
        [
          'Taro',
          "When the bubble's at its biggest, pop it. A long shot. That's what the telescope's for.",
        ],
        ['Mochi', 'He rolls lanes after a pop! Find a new car! Keep the delivery moving!'],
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
