// Chapter 5, part 1: "Snooze Button" — The Viaduct. Route 9, 9:10 a.m., the first sunny morning all week.
// Brief: docs/campaign2.md, "Part 1: The Viaduct" (steps 5.1 to 5.18). Contract: docs/ch5-contract.md.
//
// Three storeys. Storey 1 is the Route 9 viaduct deck, the Sweet Dreams rest stop on its embankment north of the deck,
// the last spans, the Maple Cutting, the Maple Hill highways depot, the portal apron, Maple Tunnel and its east mouth.
// Storey 0 is Flats Road and the roadworks compound under the deck (deep shade, pillar rows), the crane pit and the
// river meadow. Storey 2 is the box-trailer roofs in the jam, the EXIT 11 sign gantry, a coach roof on the last spans,
// the salt dome's conveyor gantry, and the fan house on top of the west portal (its roof, the plant room and the fan
// gallery over the tube's open fan bay).
//
//   x: 0   10        35          78         122  134 143  150   158  172 184 191      232          288   324  340 352       382 394
//  z 4                                  [FUEL YARD ][hill][ c ][ outer lorry row  ][W][hill  ...  [ DEPOT: gritter  ]
//    9                                  [SHOP|OFFICE|STOCK]al[ o ][ LORRY SHED     ][A]           [ garage   SALT  ]
//   20                         (crane)  [ FORECOURT  pumps ][ n ][ middle |LOUNGE ][S]           [ cage    DOME/gantry]
//   30                          pit ramp[ ---- bus lane, leg 2 ->|B|U car row (bus) ][H]          [ hut    ]  [STN][fan]
//   38                                  [  service gate          ]B  (exit barrier)=E=fence       [gate]   [   ][house]
//   40 ====== hard shoulder ===|TANKER|========= lane 1 (bus) ===G=|ROAD|##HOLE##|=E= last spans ==|=cutting==|apron|TUNNEL|Lou|out
//   44  bus>  (hatchback)  [5.2 back west]                     pump4|  CLOSED  #scaf#|   (coach)  | Lou's lorry | ===|=bay=|   |CTRL
//   49 ----- median (barrier) ---------------|x-over|---------------- ....                         |  (narrows)  |
//   50 ====== westbound jam: 5.2 east ===== trailers (roofs, storey 2) ======== Exit 11 + gantry, lorry on the slip lane
//   59                                                                   [ off-ramp slip lane -> east ] flight down
//      storey 0 under the deck, x 92-191: crane pit + on-ramp (container) | compound: office, tipper, tea cabin, PIER 14
//      scaffold stair | gate | Flats Road east (DIVERSION) | landing yard by the river at x 179-190
//      truck park: c = west connector (from the barrier B at x 150), U = U-turn, W/A/S/H = truck wash strip (exit lane),
//      B at x 157 = the EXIT LANE boom, E = the EXIT BARRIER in the deck fence.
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
//   5.12 the truck park (the Foreman): through the barrier, the EXIT LANE boom is down, so north up the connector, east
//        down the outer lorry row, south through the truck wash, west along the car row by the deck fence, round the
//        U-turn and east down the middle row to the Drivers' Lounge porch.
//   5.13 the Drivers' Lounge (checkpoint). 5.13b the EXIT BARRIER button: the yard door, the exit barrier and the exit
//        lane boom open.
//   5.14 leg 2: the bus from the lay-by through the service gate, along the forecourt, down the car row, out of the exit
//        lane onto Route 9 east of the closed span, over the last spans and up the Maple Cutting past Lou's lorry to the
//        highways depot gate, boiling over.
//   5.15 three coolant jugs in the depot: the salt dome's conveyor gantry (storey 2), a gritter's cab, the stores cage.
//   5.16 the maintenance station by the west portal (checkpoint); the bus is parked on at the portal barrier.
//   5.16b the station's front-door latch.  5.17 up the stair in the cutting's north wall to the fan house (storey 2):
//        START, 35 s holdout on the roof over the portal face; the fan gallery looks down the tube at Lou.
//   5.18 Maple Tunnel, the Snorer across the east mouth ('boss' door); the east portal control room is the end.
//
// Departures from the brief, forced by the engine (one flat track per vehicle, moving only in escort steps or parked on
// by a step's `park`): the start room is the hard shoulder's emergency refuge with the No. 9 parked outside (nobody can
// ride the bus); pump island 4 stands on the Exit 11 lay-by, outside the service gate; the cutting climbs only in look
// (it is flat storey 1); the tube's first 17 tiles are a tall, open-topped fan bay so the storey-2 fan gallery can see
// down the tube under its ceiling. The truck park is 42 x 34 tiles (not 70 x 35) so the stretch between the shop and the
// lounge stays in its target length.
// Tile coordinates: x grows east, z grows south. A yaw (a prop's rot, a way sign's `to`) of 0 points south (+z).
//
// Way signs (docs/ch5a-props-revamp.md section 5), by who put them up: the highways authority's green road signs and
// the roadworks crew's yellow DIVERSION road signs on Route 9 and Flats Road, the crew's survey-orange spray under the
// deck; the rest stop's neon on its buildings and Marj's sandwich boards on its asphalt; Mo's boards in the depot yard;
// the tunnel crew's yellow spray at the portal. Slipper trails only down the inside lane, all heading west.
import { LevelBuilder, F, WALL, hash2, type RampDir, type Theme } from '../level';
import { MapLayout } from '../layout';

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

/** The cutting starts at the viaduct's east abutment (x). */
const X_AB = 232;
/** Maple Tunnel's west portal (the barrier's x); the station, the fan house, the tube and the east mouth hang off it. */
const TX = 352;
/** The highways depot's west edge (x); it is notched into the cutting's north wall, z 12-37. */
const D0 = TX - 64;

export function build() {
  const W = TX + 42,
    H = 80;
  const b = new LevelBuilder(W, H, 3);
  const lay = new MapLayout(b);

  let ci = 0;
  /**
   * An abandoned car (tiles x, z, w x d) in a pastel paint, a touch askew so the jam reads as a jam. Prop.rot is an
   * absolute yaw, so the jitter goes on the footprint's own (long along x: PI/2), and stays within +-0.07 rad: the drawn
   * body (3.7 x 1.7 m in a 4 x 2 m box) then never leaves its collision tiles.
   */
  const car = (x: number, z: number, w = 2, d = 1, color?: number) => {
    const c = color ?? CARS[ci++ % CARS.length];
    b.prop('car', x, z, w, d, {
      color: c,
      rot: (w > d ? Math.PI / 2 : 0) + (hash2(x, z) - 0.5) * 0.14,
      look: 'car_kit',
      skin: { body: c },
    });
  };
  /** A Snoozle alarm car (a booby trap). */
  const alarm = (x: number, z: number, w = 2, d = 1) =>
    b.alarmCar(x, z, w, d, { color: CARS[ci++ % CARS.length] });
  /** Slippers the sleepers dropped walking west down the inside lane (z 44.5), toward the Bell. Never in a car row. */
  const slippers = (...xs: number[]) => {
    for (const x of xs) b.trail(x, 44.5, WEST);
  };
  /** Road-sign plates: the highways authority's green, the roadworks crew's yellow. */
  const HIGHWAYS = 0x2f7d4f,
    ROADWORKS = 0xffd43b,
    /** Spray: the roadworks crew's survey orange under the deck, the tunnel crew's yellow at the portal. */
    SURVEY = 0xff8a1a,
    TUNNEL_CREW = 0xffd43b,
    /** Mo's depot boards. */
    DEPOT = 0xf08a24;
  /** A lit box sign (w in tiles, y and h in metres above this storey's floor), its face looking along `rot`. */
  const lightbox = (
    x: number,
    z: number,
    rot: number,
    text: string,
    o: { w: number; h: number; y: number; color: number; color2: number },
  ) => b.deco('lightbox', x, z, { rot, text, ...o });
  /** A painted plate (w in tiles, y and h in metres), its face looking along `rot`. */
  const plate = (
    x: number,
    z: number,
    rot: number,
    text: string,
    o: { w: number; h: number; y: number; color: number; color2: number },
  ) => b.deco('sign', x, z, { rot, text, ...o });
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
  // The last spans cross the river meadow to the east abutment; the hill rises behind the truck park.
  b.walls(192, 0, X_AB - 1, 39, WALL.ROCK, 16);
  b.carve(192, 40, X_AB - 1, 64, F.WATER);
  b.walls(X_AB, 0, W - 1, H - 1, WALL.ROCK, 16); // the hills: the Maple Cutting, the depot, Maple Tunnel
  // Past the east mouth the hills open out: the embankment Lou rolls down (rock under the portal apron), the meadow
  // below it and the sea beyond, so the view out of the tube is open country, not a cliff.
  b.walls(TX + 31, 40, W - 1, H - 1, WALL.HEDGE, 1.4);
  b.walls(TX + 31, 40, TX + 39, 52, WALL.ROCK, 6);
  b.carve(TX + 16, 62, W - 1, H - 1, F.WATER);

  // ------------------------------------------------------------------
  // 1. The deck (storey 1): Route 9 over the river. Hard shoulder z 40-42, inside lane z 43-45 (the bus lane), lane 2
  //    z 46-48, median z 49, westbound lanes z 50-55, south hard shoulder z 56-57.
  // ------------------------------------------------------------------
  b.level(1);
  b.carve(2, 40, X_AB - 1, 57, F.ASPHALT);
  b.paint(2, 40, X_AB - 1, 42, F.CONCRETE);
  b.paint(2, 56, X_AB - 1, 57, F.CONCRETE);
  b.roadMarking({ kind: 'median', lv: 1, x0: 6, z0: 46, x1: X_AB - 6, z1: 46, axis: 'x' });
  b.roadMarking({ kind: 'median', lv: 1, x0: 6, z0: 53, x1: X_AB - 6, z1: 53, axis: 'x' });
  b.label('ROUTE 9', 44, 44.5, 24, CREAM, E);
  // The jam behind the bus: the west end is a wall of cars back to the old bridge.
  for (const z of [40, 42, 44, 47, 50, 52, 54, 56]) car(2, z, 1, 2);
  for (const z of [41, 45, 49, 53]) car(4, z, 1, 2);

  // ---- The emergency refuge on the hard shoulder (the start safe room): Dot's radio, the No. 9 parked outside.
  b.fill(5, 32, 14, 39);
  b.walls(5, 32, 14, 39, WALL.BUILDING, 3.4);
  lay.zone('sos_refuge', {
    lv: 1,
    x: 6,
    z: 33,
    w: 8,
    d: 6,
    floor: F.SAFE,
    dressing: 'industrial',
  });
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
  // The refuge's SOS sign on its road face, east of the shutter: the start room's name seen from the lanes.
  lightbox(12, 40.0, S, 'SOS', { w: 1.5, h: 0.8, y: 2.4, color: 0xffffff, color2: 0xff8a1a });
  // The teaching Under-Bed (hide 0, always filled): a hatchback in full sun four tiles from the refuge door.
  car(9, 44, 2, 1, 0xf2d06b);

  // ---- The tanker across the lanes (5.3): its cab is a 'tanker' barricade across the inside lane (long axis z), its tank
  //      across the median and lanes 3-4, jersey barriers it knocked over in lane 2 between them, a pile-up on the hard
  //      shoulder. The handbrake is on its far (east) side. Let off, the cab rolls south 3 tiles down the camber onto the
  //      barriers in lane 2 and butts up against its own tank: the rig rests across lanes 2-4, the inside lane is clear.
  b.prop('tank', 33, 49, 2, 7, { color: TANKER });
  // The knocked-over barriers (two runs): the cab rolls onto them, so they stay 'barrier'.
  b.prop('barrier', 33, 46, 1, 3);
  b.prop('barrier', 34, 46, 1, 3);
  const tankerCab = b.door(33, 43, 34, 45, 'barricade', 'MEADOW FUELS', { look: 'tanker' });
  b.prop('van', 32, 40, 3, 1, { color: 0xffffff, look: 'van_kit', skin: 'dreamwell' });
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
  // The livery on both flanks of the tank's barrel (2.6 m across, centred on x 34.0, its axis 2.05 m up).
  for (const [x, r] of [
    [33.32, WEST],
    [34.68, E],
  ] as const)
    plate(x, 52.5, r, 'MEADOW FUELS', { y: 1.75, w: 2, h: 0.6, color: 0x2b2540, color2: 0xf4c95d });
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
  b.prop('truck', 40, 51, 2, 2, { color: 0xc8324b, rot: E });
  b.fill(42, 51, 48, 52);
  b.walls(42, 51, 48, 52, WALL.BUILDING, STOREY_H);
  b.ladder(49, 51, '-x');
  // Trailer 2: roof x 60-66 z 55-56.
  b.prop('truck', 58, 55, 2, 2, { color: 0x2a7470, rot: E });
  b.fill(60, 55, 66, 56);
  b.walls(60, 55, 66, 56, WALL.BUILDING, STOREY_H);
  b.ladder(67, 55, '-x');
  // The trailers' liveries: the renderer's trailer shells key on these two labels (keep the text).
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
    'mask',
  );
  // 5.2's way: the roadworks' contraflow. Across at the first crossover, east through the westbound jam, back over at
  // the second, then west down the inside lane to the tanker, the way the sleepers' slippers point.
  b.waysign('road', 20, 46, S, { text: 'DIVERSION', color: ROADWORKS });
  b.waysign('road', 78, 51, N, { face: WEST, text: 'DIVERSION', color: ROADWORKS });
  b.waysign('road', 79, 46, WEST, { face: S, color: ROADWORKS });
  slippers(24, 30, 46, 60, 74); // past the tanker toward the old bridge; the last three are 5.2's last leg
  slippers(92, 108); // where they came from, against the team in the escort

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
  b.prop('truck', 114, 47, 3, 2, { color: 0xe8a33d, look: 'towtruck' }); // the tow truck, stuck in the jam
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
    'clipboard',
  );
  for (const [x, z, w, d] of [
    [131, 48, 2, 1],
    [134, 51, 1, 2],
    [137, 47, 2, 1],
    [132, 56, 2, 1],
    [138, 53, 1, 2],
    [119, 52, 2, 1],
  ] as const)
    b.prop('bed', x, z, w, d, { look: 'bedframes' }); // the spilled frames, not made beds
  b.label('EXIT 11', 121.5, 47, 20, '#8fe3c0', E);
  b.label('EXIT 11', 133, 54.5, 14, '#8fe3c0', S);
  b.label('PUMP 4: HGV DIESEL', 126.5, 39.6, 10, GOLD, E);
  // The lit half of the split on the lay-by: on posts over the pump, facing the lanes.
  lightbox(126.5, 40.1, S, 'PUMP 4: HGV DIESEL', {
    w: 2.5,
    h: 0.8,
    y: 2.6,
    color: 0x2b2540,
    color2: 0xf4c95d,
  });
  const pump = b.obj('terminal', 126, 40, 'Pump 4 button', 'pump');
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
  for (const z of [40, 44, 50, 54]) b.prop('barrier', 140, z, 1, 4);
  // The closure sign on the barriers, facing Exit 11: white on red over ink on yellow.
  lightbox(140.3, 47, WEST, 'ROAD CLOSED', {
    w: 2,
    h: 0.8,
    y: 1.9,
    color: 0xffffff,
    color2: 0xe03131,
  });
  lightbox(140.3, 47, WEST, 'BRIDGE JOINT WORKS', {
    w: 2,
    h: 0.6,
    y: 1.2,
    color: 0x1a1226,
    color2: 0xffd43b,
  });
  b.pick('ammo', 141, 48);
  b.pick('ammo', 118, 44);
  b.pick('medkit', 119, 42);
  b.lamp(121.5, 43);
  b.lamp(121.5, 54);
  // 5.6: off the holdout to the slip lane's mouth (x 134-137, z 58).
  b.waysign('road', 132, 55, S, { text: 'EXIT 11', color: HIGHWAYS });

  // ---- The off-ramp: a slip lane east along the deck's south side, past the joint hole, then a long flight down.
  b.carve(134, 59, 170, 62, F.ASPHALT);
  b.fill(138, 58, 170, 58);
  b.walls(138, 58, 170, 58, WALL.BUILDING, 1.1); // its parapet
  b.label('OFF-RAMP', 150, 60.5, 14, CREAM, E);
  b.lamp(150, 62.6);

  // ---- The joint repair: a hole in the deck, the scaffold platform standing in it (a crane key on it).
  b.open(143, 40, 150, 57);
  lay.elevatedDeck({
    id: 'joint_scaffold',
    x0: 145,
    z0: 46,
    x1: 148,
    z1: 51,
    lv: 1,
    floor: F.CONCRETE,
    openSides: ['south'],
    pillars: false,
    cover: false,
    lamps: false,
  });
  b.item('key', 'cranekey', 147, 47, 'crane key');
  b.label('JOINT REPAIR', 146.5, 49.2, 10, GOLD, E);
  b.pick('ammo', 145, 50);

  // ---- The east deck past the hole (x 151-186): a dead end west of the truck park's exit lane, cars and Under-Beds.
  //      Barriers on the hole's east lip (a gap at z 48-49): the span is closed from this side too. Before `scatter`.
  for (const z of [40, 44, 50, 54]) b.prop('barrier', 151, z, 1, 4);
  for (const x of [154, 176]) car(x, 41);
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
  b.pick('ammo', 164, 44);
  b.pick('medkit', 178, 41);
  slippers(162, 178);

  // ---- The last spans (5.14), x 192-231: the bus comes out of the exit lane at x 188 into the inside lane. Car walls
  //      on the hard shoulder and lane 2, a coach with a ladder up its back (roof on storey 2), alarms on the edges.
  for (const x of [198, 214, 226]) car(x, 41);
  for (const x of [196, 210, 222]) car(x, 47);
  b.fill(204, 51, 210, 53);
  b.walls(204, 51, 210, 53, WALL.BUILDING, STOREY_H); // the coach
  b.ladder(211, 52, '-x');
  b.label('MALLOW COACHES', 207, 50.4, 10, SKY, E); // the renderer's coach shell keys on it (keep the text)
  b.pick('ammo', 203, 49);
  b.pick('medkit', 218, 41);
  b.pick('ammo', 229, 55);
  // 5.14: out of the exit lane onto Route 9: east, not back to the hole.
  b.waysign('road', 193, 46, E, { face: N, text: 'MAPLE TUNNEL', color: HIGHWAYS });
  slippers(200, 214, 228); // against the bus on the last spans
  b.label('EAST ABUTMENT', X_AB - 1, 49.5, 10, CREAM, E);
  b.lamp(X_AB - 2, 41);

  // ------------------------------------------------------------------
  // 2. The Sweet Dreams rest stop (storey 1, on its embankment north of the deck): shop, cafe, fuel yard, forecourt
  // ------------------------------------------------------------------
  // The deck's north fence, with the service gate at the Exit 11 lay-by and the truck park's exit lane.
  b.fill(104, 38, 191, 39);
  b.walls(104, 38, 191, 39, WALL.FENCE, 1.6);
  const gate = b.door(134, 38, 137, 39, 'fence', 'SERVICE GATE');
  // Forecourt (the on-ramp lands at its west end), the car park, the pumps.
  lay.zone('rest_forecourt', {
    lv: 1,
    x: 104,
    z: 23,
    w: 46,
    d: 15,
    floor: F.CONCRETE,
    dressing: 'garage',
  });
  b.carve(98, 23, 103, 31, F.CONCRETE);
  for (const x of [112, 118, 124])
    b.prop('terminal', x, 28, 1, 2, { color: 0xffd43b, look: 'pump' });
  b.label('SWEET DREAMS REST STOP', 118, 33, 18, GOLD, E);
  b.prop('billboard', 104, 23, 3, 1, { rot: 0 }); // Snoozle-on-a-pillow, seen from the deck
  b.prop('van', 138, 24, 1, 3, { color: 0xf6ecd2, look: 'van_kit', skin: 'delivery' }); // the camper van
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
  // The rest stop's name on the shop's south wall, west of the doors, facing the forecourt and the deck.
  lightbox(112.5, 23.0, S, 'SWEET DREAMS REST STOP', {
    w: 4,
    h: 1.2,
    y: 2.8,
    color: 0x2b2540,
    color2: 0xf4c95d,
  });
  // 5.9: the top of the on-ramp is a wide forecourt; the shop doors are 12 tiles east. Its neon beside the doors.
  b.waysign('board', 106, 27, E, { face: S, text: 'SHOP' });
  b.waysign('neon', 121, 23, WEST, { wall: '-z', text: 'SHOP' });
  // 5.10: the alley's mouth, across the forecourt to the service gate. 5.12: east to the truck park's barrier.
  b.waysign('board', 133, 24, S, { text: 'PUMP 4' });
  b.waysign('board', 146, 30, E, { text: 'PIES & SHOWERS' });

  // ---- The shop: snack aisles, coffee bar, the Snoozle plush wall, Power Nap Pods. Back office (master switch) and the
  //      stockroom (the checkpoint, behind the counter) along its back wall; the fuel yard behind.
  b.fill(108, 9, 130, 22);
  b.walls(108, 9, 130, 22, WALL.BUILDING, STOREY_H);
  lay.zone('rest_shop', {
    lv: 1,
    x: 109,
    z: 15,
    w: 21,
    d: 7,
    floor: F.INTERIOR,
    area: 'retail',
    dressing: 'retail',
  });
  lay.zone('rest_office', {
    lv: 1,
    x: 109,
    z: 10,
    w: 6,
    d: 4,
    floor: F.INTERIOR,
    area: 'office',
    dressing: 'office',
  }); // back office
  b.carve(112, 14, 112, 14, F.INTERIOR);
  lay.zone('rest_stockroom', {
    lv: 1,
    x: 119,
    z: 10,
    w: 11,
    d: 4,
    floor: F.SAFE,
    dressing: 'industrial',
  }); // stockroom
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
  b.label('SNOOZLE PLUSH', 128.5, 19.4, 7, LAV, E); // the dressing's PLUSH hint piles plush toys round it
  b.prop('bed', 121, 20, 2, 1, { color: 0xb79be0 });
  b.prop('bed', 124, 20, 2, 1, { color: 0xb79be0 }); // Power Nap Pods, Dreamwell lavender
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
  b.prop('desk', 111, 10, 2, 1, { look: 'desk_kit', skin: 'office' });
  b.label('MASTER SWITCH', 110.5, 11.6, 10, YEL, E);
  // The other lit half, on the north wall over the console; the office doorway (112, 14) is signed from the shop.
  lightbox(109.5, 10.0, S, 'MASTER SWITCH', {
    w: 1.5,
    h: 0.6,
    y: 2.4,
    color: 0x2b2540,
    color2: 0xffd43b,
  });
  b.waysign('neon', 111, 15, E, { wall: '-z', text: 'MASTER SWITCH' });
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
    'flyer',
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
    b.prop('barrel', x, z, 1, 1, { color: 0x3f7fd0 }); // the carried drums' blue
  // The drum stack at the alley's end of the yard.
  b.item('drum', 'diesel', 131, 7, 'diesel drum');
  b.item('drum', 'diesel', 133, 7, 'diesel drum');
  b.item('drum', 'diesel', 132, 8, 'diesel drum');
  b.label('FUEL YARD', 120, 6, 14, GOLD, E);
  b.label('DIESEL', 132, 5.6, 9, RED, E);
  b.pick('ammo', 112, 7);
  b.fill(135, 10, 142, 22);
  b.walls(135, 10, 142, 22, WALL.BUILDING, STOREY_H);
  const snoozeCafe = lay.zone('snooze_cafe', {
    lv: 1,
    x: 136,
    z: 11,
    w: 6,
    d: 11,
    floor: F.WOOD,
    area: 'diner',
    dressing: 'diner',
  });
  b.carve(135, 14, 135, 15, F.WOOD); // the cafe doorway, on the alley
  b.prop('counter', 140, 12, 1, 5, { color: 0x9a6a48 });
  b.prop('bench', 137, 18, 3, 1);
  b.prop('bench', 137, 20, 3, 1);
  lay.furnish(snoozeCafe, 'diner', { applyStyle: false, lamps: false, seed: 51 });
  b.pick('cocoa', 139, 12);
  b.pick('ammo', 141, 20);
  b.label('SNOOZE CAFE', 138.5, 15, 10, LAV, E);
  b.lamp(132.5, 12);
  b.lamp(132.5, 20);
  // Security alarms: the front doors, the side door, the cafe doorway, the back office.
  b.securityAlarm(117, 23, '+z');
  b.securityAlarm(131, 16, '+x');
  b.securityAlarm(134, 13, '-x');
  b.securityAlarm(113, 10, '+z');

  // ------------------------------------------------------------------
  // 3. The truck park (storey 1), x 150-191 z 4-37: the barrier (5.11), the west connector, the outer lorry row, the
  //    truck wash strip down the east side (the exit lane), the car row along the deck fence (the bus's lane), the
  //    U-turn and the middle row to the Drivers' Lounge (5.12, 5.13). The EXIT LANE boom (x 157) and the EXIT BARRIER
  //    in the deck fence stay down until 5.13b, so the Foreman's loop is the only way to the lounge.
  // ------------------------------------------------------------------
  lay.zone('truck_park', {
    lv: 1,
    x: 150,
    z: 6,
    w: 42,
    d: 32,
    floor: F.ASPHALT,
    dressing: 'garage',
  });
  b.fill(150, 6, 150, 25);
  b.fill(150, 36, 150, 37);
  b.walls(150, 6, 150, 37, WALL.FENCE, 2.2);
  const truckBarrier = b.door(150, 26, 150, 35, 'boom', 'TRUCK PARK');
  // The entry pocket and the west connector (x 151-156) are fenced off from the car row and the U-turn.
  b.fill(151, 36, 156, 37);
  b.walls(151, 36, 156, 37, WALL.FENCE, 2.2);
  b.fill(157, 12, 157, 31);
  b.fill(157, 36, 157, 37);
  b.walls(157, 12, 157, 37, WALL.FENCE, 2.2);
  const laneBoom = b.door(157, 32, 157, 35, 'boom', 'EXIT LANE');
  // The lorry shed and the truck stop office: the block between the outer row and the middle row.
  b.fill(158, 12, 183, 19);
  b.walls(158, 12, 183, 19, WALL.BUILDING, STOREY_H);
  b.label('TRUCK STOP', 164, 11.4, 10, GOLD, E);
  b.label('LORRY SHED', 176, 11.4, 12, CREAM, E);
  // The separator between the middle row and the car row: the low trailer bay (a long shed, solid).
  b.fill(162, 28, 183, 31);
  b.walls(162, 28, 183, 31, WALL.BUILDING, 3.2);
  b.label('TRAILER BAY', 170, 31.8, 10, CREAM, E);
  // The truck wash: a roofed drive-through across the east strip.
  b.carve(184, 11, 190, 19, F.TILES);
  b.label('TRUCK WASH', 187, 15, 12, SKY, E);
  b.lamp(187, 13);
  b.lamp(187, 17.5);
  // Lorry rows: whole lorries on their wheels, cab to the west, box trailers behind (curtains drawn; Under-Beds under).
  for (const [x, z, color] of [
    [158, 6, 0x7fb3e6],
    [167, 6, 0xc8324b],
    [176, 6, 0x2a7470],
    [162, 20, 0xff8a80],
  ] as const)
    b.prop('truck', x, z, 8, 2, { color });
  // The car row along the deck fence, and the Foreman's pickup at its west end.
  for (const x of [163, 168, 173, 178]) car(x, 36, 1, 2);
  alarm(181, 36);
  b.prop('truck', 158, 36, 2, 2, { color: HIVIS });
  b.label('FOREMAN ONLY', 159, 35.4, 8, GOLD, S);
  // The exit barrier in the deck fence and its booth; the exit lane comes down the strip from the truck wash.
  const exitBarrier = b.door(186, 38, 190, 39, 'boom', 'EXIT BARRIER');
  b.prop('terminal', 184, 37, 1, 1, { look: 'console_kit', skin: 'industrial' });
  b.label('EXIT', 187, 34.6, 16, '#8fe3c0', S);
  b.label('WAY OUT', 187, 31.5, 10, CREAM, S);

  // ---- The Drivers' Lounge (5.13 checkpoint): sofas, a TV on a test card, a coin shower block, a pie warmer, vending
  //      machines, Espressos, the attendant's desk with the EXIT BARRIER button. Front door on the middle row (west),
  //      yard door onto the exit lane (east).
  b.fill(172, 19, 183, 28);
  b.walls(172, 19, 183, 28, WALL.BUILDING, STOREY_H);
  lay.zone('drivers_lounge', {
    lv: 1,
    x: 173,
    z: 20,
    w: 10,
    d: 8,
    floor: F.SAFE,
    area: 'diner',
    dressing: 'diner',
  });
  const loungeDoor = b.door(172, 23, 172, 24, 'shutter', "DRIVERS' LOUNGE");
  const yardDoor = b.door(183, 23, 183, 24, 'shutter', 'YARD DOOR');
  b.prop('bench', 174, 26, 3, 1, { look: 'sofa', color: 0xd9a441 }); // the sofas that swallow you
  b.prop('bench', 174, 21, 1, 3, { look: 'sofa', color: 0xd9a441 });
  b.prop('terminal', 177, 20, 1, 1, { color: 0x2f5f78, look: 'console_kit', skin: 'industrial' }); // the TV, a test card
  b.prop('counter', 178, 27, 3, 1, { color: 0xbfe3d2 }); // the coin shower block
  plate(179.5, 27.98, N, 'SHOWERS $2', {
    y: 1.7,
    w: 1.2,
    h: 0.4,
    color: 0x2b2540,
    color2: 0xbfe3d2,
  });
  b.prop('counter', 182, 27, 1, 1, { color: 0xffb36b }); // the pie warmer
  b.prop('terminal', 182, 20, 1, 1, { look: 'vending_kit', skin: 'snacks' }); // vending machines
  b.prop('desk', 180, 20, 1, 1, { look: 'desk_kit', skin: 'office' });
  const barrierButton = b.obj('terminal', 181, 20, 'Lift the exit barrier');
  b.label('EXIT BARRIER', 181, 21.6, 8, YEL, E);
  b.note(
    176,
    23,
    "Noticeboard in the Drivers' Lounge",
    "SWEET DREAMS DRIVERS' LOUNGE. Showers $2. Pies till 10. NO SLEEPING ON THE SOFAS. This means you, Lou. (You know which Lou.) Marj",
    'flyer',
  );
  b.pick('smg', 173, 27);
  b.pick('shotgun', 175, 27);
  b.pick('rifle', 176, 27);
  b.pick('autoshotgun', 177, 27);
  b.pick('ammo', 178, 22);
  b.pick('ammo', 179, 22);
  b.pick('ammo', 180, 22);
  for (const x of [177, 178, 179, 180]) b.pick('medkit', x, 25);
  for (const x of [175, 176, 177]) b.pick('espresso', x, 21);
  b.pick('armor', 182, 24);
  b.pick('firebomb', 182, 25);
  b.label('SAFE ROOM', 177.5, 23.6, 16, RED, E);
  b.label("DRIVERS' LOUNGE", 169.5, 22, 10, GOLD, E);
  b.lamp(177.5, 23.5);
  b.lamp(169, 24);

  // Supplies before the Foreman, in the entry pocket; a few round the loop.
  b.pick('ammo', 152, 24);
  b.pick('medkit', 153, 24);
  b.pick('firebomb', 154, 24);
  b.pick('rifle', 170, 9);
  b.pick('ammo', 182, 10);
  b.pick('medkit', 186, 16);
  b.pick('ammo', 175, 33);
  b.pick('ammo', 160, 23);
  for (const [x, z] of [
    [153, 27],
    [153, 14],
    [165, 9.5],
    [180, 9.5],
    [187, 25],
    [176, 34],
    [160, 30],
  ] as const)
    b.lamp(x, z);
  // The Foreman's loop, one of Marj's boards at each turn: north (the lane boom is down), east down the outer row,
  // south through the wash, west along the car row, the U-turn, east down the middle row to the lounge's neon.
  b.waysign('board', 154, 27, N, { face: WEST, text: 'PIES & SHOWERS' });
  b.waysign('board', 154, 9, E, { face: S, text: 'LOUNGE' });
  b.waysign('board', 186, 9, S, { face: WEST, text: 'PIES & SHOWERS' });
  b.waysign('board', 187, 30, WEST, { face: N, text: 'LOUNGE' });
  b.waysign('board', 160, 33, N, { face: E, text: 'LOUNGE' });
  b.waysign('board', 161, 24, E, { face: S, text: 'PIES & SHOWERS' });
  b.waysign('neon', 171, 22, S, { wall: '+x', text: 'LOUNGE' });

  // ------------------------------------------------------------------
  // 4. The Maple Cutting (storey 1): four lanes narrowing to two and the hard shoulder between rock walls, Lou's lorry,
  //    the Maple Hill highways depot, the portal apron, the maintenance station, Maple Tunnel, the east portal
  // ------------------------------------------------------------------
  b.carve(X_AB, 40, X_AB + 19, 57, F.ASPHALT);
  b.carve(X_AB + 20, 40, TX - 15, 50, F.ASPHALT);
  b.paint(X_AB, 40, TX - 15, 42, F.CONCRETE);
  b.paint(X_AB + 20, 49, TX - 15, 50, F.DIRT); // the verge at the foot of the south bank
  b.roadMarking({ kind: 'median', lv: 1, x0: X_AB + 2, z0: 46, x1: TX - 18, z1: 46, axis: 'x' });
  b.label('MAPLE CUTTING', X_AB + 8, 44.5, 20, CREAM, E);
  // Halfway up the cutting, the highways authority's distance sign (story, not a fork).
  b.waysign('road', X_AB + 30, 46, E, { text: 'MAPLE TUNNEL', color: HIGHWAYS });
  for (const x of [X_AB + 4, X_AB + 26, X_AB + 52, X_AB + 76]) b.lamp(x, 41);
  slippers(X_AB + 22, X_AB + 52, X_AB + 82); // they came through the tunnel before Lou lay down in it
  // Big Lou's lorry on the hard shoulder halfway up: one long cherry rig, cab uphill (east), LOU over the cab and down
  // its side, the bunk stripped, the run sheet on the dash, and two scuff lines up the hill where the mattress went.
  const LOU = X_AB + 44;
  b.prop('truck', LOU - 7, 40, 8, 2, { color: 0xc8324b, rot: WEST });
  plate(LOU - 1.03, 41, E, 'LOU', { y: 2.25, w: 1, h: 0.7, color: 0xf4c95d, color2: 0x8a2a3c });
  plate(LOU - 4, 41.64, S, 'LOU', { y: 1.9, w: 1.5, h: 0.8, color: 0xf4c95d, color2: 0x8a2a3c });
  b.note(
    LOU + 2,
    41,
    "Run sheet on the dash of Lou's lorry",
    "LOU'S RUN SHEET. Thurs: Pinecone Hollow to Pillow Point. Load: 9,000 pillows (Dreamwell). Pie at Sweet Dreams. Do NOT nap in the cab, Louis. Last time you snored the windows out.",
  );
  for (let x = LOU + 5; x <= TX - 4; x += 7) {
    b.label('— — —', x, 41.3, 12, '#c9b89a', E); // dust, not the fog's lavender
    b.label('— — —', x, 42.2, 12, '#c9b89a', E);
  }
  b.pick('ammo', LOU - 10, 41);
  b.pick('medkit', LOU + 3, 42);
  // The cutting's jam: car walls on the hard shoulder and in lane 2 (Under-Bed spots among them).
  for (const x of [8, 24, 60, 76]) car(X_AB + x, 41);
  for (const x of [12, 30, 50, 70, 90]) car(X_AB + x, 47);

  // ---- The Maple Hill highways depot (5.15), notched into the north wall: x D0..D0+49, z 12-37, a fence along the road
  //      with the gate where the bus boils over. Gritter garage (a jug in a cab), the stores cage (a jug), the salt dome
  //      with its conveyor gantry (storey 2, a jug at the top), the weather mast and its hut.
  lay.zone('highways_depot', {
    lv: 1,
    x: D0,
    z: 12,
    w: 50,
    d: 26,
    floor: F.CONCRETE,
    dressing: 'industrial',
  });
  b.fill(D0, 38, D0 + 49, 39);
  b.walls(D0, 38, D0 + 49, 39, WALL.FENCE, 2.2);
  const DG = D0 + 36; // the gate, x DG-2..DG+2
  b.carve(DG - 2, 38, DG + 2, 39, F.CONCRETE);
  b.label('MAPLE HILL DEPOT', DG, 36.4, 12, GOLD, E);
  // Pell's earplug case on the fence post west of the gate, at hand height, where the bus stops.
  plate(DG - 2.5, 40.0, S, 'G.P.', { y: 1.1, w: 0.2, h: 0.24, color: 0xf4c95d, color2: 0xb79be0 });
  b.note(
    DG - 3,
    37,
    'Whiteboard by the highways depot gate',
    'MAPLE HILL DEPOT. HEATWAVE: 31°C in the cutting!! Buses boiling over at the top of the hill all week. Spare coolant: stores cage, gritter cab, salt dome gantry. PUT THEM BACK. Gritters off till November. Mo',
    'whiteboard',
  );
  b.lamp(DG, 36);
  // 5.15: where the bus boils over, clear of the fence, its arrow up through the gate (x 322-326).
  b.waysign('road', DG + 1, 42, N, { text: 'HIGHWAYS DEPOT', color: HIGHWAYS });
  // The gritter garage: two orange gritters, ploughs up for the summer, open along its south front.
  b.fill(D0 + 4, 12, D0 + 20, 23);
  b.walls(D0 + 4, 12, D0 + 20, 23, WALL.BUILDING, 6);
  b.carve(D0 + 5, 13, D0 + 19, 22, F.TILES);
  b.carve(D0 + 6, 23, D0 + 18, 23, F.TILES);
  const GRIT = 0xf08a24;
  // Parked nose out (cab to the open front), each with its steel plough blade in front of it.
  b.prop('truck', D0 + 7, 14, 2, 5, { color: GRIT, rot: N });
  b.prop('barrier', D0 + 7, 19, 2, 1, { color: 0x9a98ac }); // its plough, up
  b.prop('truck', D0 + 14, 14, 2, 5, { color: GRIT, rot: N });
  b.prop('barrier', D0 + 14, 19, 2, 1, { color: 0x9a98ac });
  b.item('jug', 'coolant', D0 + 16, 15, 'coolant jug');
  b.label('GRITTERS', D0 + 12, 24.4, 12, GOLD, E);
  b.pick('ammo', D0 + 5, 21);
  b.lamp(D0 + 12, 17);
  // The stores cage (west end): a fenced pen, its gate on the north side.
  b.fill(D0, 27, D0 + 8, 36);
  b.walls(D0, 27, D0 + 8, 36, WALL.FENCE, 2.6);
  b.carve(D0 + 1, 28, D0 + 7, 35, F.CONCRETE);
  b.carve(D0 + 4, 27, D0 + 5, 27, F.CONCRETE);
  b.prop('shelf', D0 + 1, 28, 1, 4, { color: 0xc8a27a });
  b.prop('shelf', D0 + 7, 30, 1, 4, { color: 0xc8a27a });
  b.item('jug', 'coolant', D0 + 2, 35, 'coolant jug');
  b.pick('medkit', D0 + 6, 35);
  b.label('STORES', D0 + 4.5, 26.4, 10, CREAM, E);
  // The salt dome and its conveyor gantry: a flight up its west side to a deck at the top (storey 2, section 7).
  b.fill(D0 + 24, 12, D0 + 40, 26);
  b.walls(D0 + 24, 12, D0 + 40, 26, WALL.BUILDING, 7.5);
  b.label('SALT', D0 + 32, 27.4, 14, CREAM, E); // the renderer's salt dome keys on it (keep the text)
  b.fill(D0 + 19, 28, D0 + 19, 33);
  b.fill(D0 + 22, 28, D0 + 22, 33);
  b.walls(D0 + 19, 28, D0 + 22, 33, WALL.FENCE, 1.4);
  b.stairs(D0 + 20, 28, D0 + 21, 33, '-z');
  b.label('CONVEYOR', D0 + 20.5, 35, 8, YEL, E);
  b.lamp(D0 + 23, 35);
  // The weather mast and its hut (optional supplies).
  b.fill(D0 + 41, 29, D0 + 48, 35);
  b.walls(D0 + 41, 29, D0 + 48, 35, WALL.BUILDING, 3.2);
  lay.zone('weather_hut', {
    lv: 1,
    x: D0 + 42,
    z: 30,
    w: 6,
    d: 5,
    floor: F.INTERIOR,
    area: 'office',
    dressing: 'office',
  });
  b.carve(D0 + 41, 32, D0 + 41, 33, F.INTERIOR);
  b.prop('beacon', D0 + 39, 33); // the weather mast: a pole, not a car-park column
  b.prop('desk', D0 + 46, 30, 2, 1, { look: 'desk_kit', skin: 'office' });
  b.pick('ammo', D0 + 47, 34);
  b.pick('shotgun', D0 + 43, 30);
  b.label('WEATHER', D0 + 44.5, 36.4, 8, SKY, E);
  // Mo's boards in the yard: the stores cage past the garage, the conveyor stair to the salt dome's gantry.
  b.waysign('board', D0 + 12, 26, WEST, { text: 'STORES', color: DEPOT });
  b.waysign('board', D0 + 22, 35, N, { text: 'SALT DOME', color: DEPOT });

  // ---- The portal apron (storey 1) at the head of the cutting: x TX-14..TX-1, z 40-52.
  b.carve(TX - 14, 40, TX - 1, 52, F.ASPHALT);
  b.label('MAPLE TUNNEL', TX - 6, 47.5, 20, CREAM, E);
  b.lamp(TX - 13, 51);
  // The fan house stair, cut into the north wall beside the station: a 2-wide flight up to the roof (storey 2).
  b.stairs(TX - 2, 34, TX - 1, 39, '-z');
  b.lamp(TX - 4.5, 41); // between the station's and the fan house's sprays, in front of neither
  // The tunnel crew's yellow spray: the station's door (5.16), the stair's foot (5.17), and at the foot coming back
  // down, along the headwall to the portal (5.18).
  b.waysign('spray', TX - 10, 40, E, { wall: '-z', text: 'MAINT STATION', color: TUNNEL_CREW });
  b.waysign('spray', TX - 3, 40, E, { wall: '-z', text: 'FAN HOUSE', color: TUNNEL_CREW });
  b.waysign('spray', TX - 1, 41, S, { wall: '+x', text: 'MAPLE TUNNEL', color: TUNNEL_CREW });
  // The closure sign the brief hangs at the portal, on posts beside the barrier (not over the lanes).
  lightbox(TX - 1.5, 51.5, WEST, 'TUNNEL CLOSED, VENTILATION OFF', {
    w: 3,
    h: 0.8,
    y: 1.4,
    color: 0xffffff,
    color2: 0xe03131,
  });
  // The service ladder at the roof's far (south) end.
  b.ladder(TX - 1, 52, '+x');
  // The maintenance station (5.16 checkpoint): fan readouts, a bunk, the CCTV wall, the Stargazer on the rack.
  lay.zone('maint_station', {
    lv: 1,
    x: TX - 11,
    z: 30,
    w: 8,
    d: 9,
    floor: F.SAFE,
    dressing: 'industrial',
  });
  const stationDoor = b.door(TX - 9, 39, TX - 7, 39, 'shutter', 'MAINTENANCE STATION');
  const tunnelDoor = b.door(TX - 3, 30, TX - 3, 31, 'shutter', 'TUNNEL DOOR');
  const stationLatch = b.obj('lever', TX - 4, 37, 'Open the safe room door');
  for (const x of [TX - 9, TX - 8, TX - 7])
    b.prop('terminal', x, 30, 1, 1, { color: 0x2f5f78, look: 'console_kit', skin: 'industrial' }); // the CCTV wall
  for (const z of [33, 34])
    b.prop('terminal', TX - 5, z, 1, 1, {
      color: 0x3f7f5f,
      look: 'console_kit',
      skin: 'industrial',
    }); // the fan readouts
  plate(TX - 7.5, 30.02, S, 'CAM 6', { y: 2.3, w: 0.6, h: 0.3, color: 0x7fb8d6, color2: 0x1a1226 });
  b.prop('bed', TX - 11, 33, 1, 2);
  b.prop('desk', TX - 8, 34, 1, 1, { look: 'desk_kit', skin: 'office' });
  b.note(
    TX - 7,
    34,
    'Tunnel incident log',
    'AUTO LOG, MAPLE TUNNEL. 09:38 Cam 6: pedestrian dragging mattress, eastbound. 09:44 Pedestrian lying across east portal. 09:45 Wind sensors: rhythmic gusts, 6 s cycle. 09:46 Fans OFF. Tunnel CLOSED.',
    'book',
  );
  b.pick('stargazer', TX - 11, 30);
  b.pick('rifle', TX - 10, 38);
  b.pick('shotgun', TX - 11, 38);
  b.pick('smg', TX - 5, 38);
  b.pick('autoshotgun', TX - 4, 35);
  b.pick('ammo', TX - 4, 32);
  b.pick('ammo', TX - 4, 33);
  b.pick('ammo', TX - 5, 31);
  for (const x of [TX - 9, TX - 8, TX - 7, TX - 6]) b.pick('medkit', x, 37);
  b.pick('espresso', TX - 11, 31);
  b.pick('espresso', TX - 10, 31);
  b.pick('firebomb', TX - 4, 34);
  b.label('SAFE ROOM', TX - 7.5, 35.6, 16, RED, E);
  b.lamp(TX - 7.5, 35.5);
  // The station's tunnel door and the passage into the tube (under the fan house); supplies just inside.
  b.carve(TX - 2, 30, TX + 2, 31, F.TILES);
  b.carve(TX + 1, 32, TX + 2, 41, F.TILES);
  b.pick('ammo', TX - 1, 31);
  b.pick('medkit', TX + 1, 33);
  b.pick('ammo', TX + 2, 34);
  // Maple Tunnel: a straight tube, 9 tiles wide (three 3-tile lanes), 29 long; the portal barrier at its west mouth.
  // Its first 21 tiles past the portal's headwall are the fan bay, open to the sky (no ceiling), so the fan gallery up
  // on storey 2 can look down the tube under the hill that roofs it from TX+23 and see Lou against the far daylight.
  b.carve(TX, 42, TX, 50, F.ASPHALT);
  const portal = b.door(TX, 42, TX, 50, 'boom', 'TUNNEL CLOSED, VENTILATION OFF');
  // A road tunnel, not a room: an outdoor floor (no office ceiling or tiled walls), roofed past the fan bay by the hill
  // itself, filled back in on storey 2 over x TX+23..TX+29 (section 7): a 4.2 m soffit, still cover from the sky.
  b.carve(TX + 1, 42, TX + 29, 50, F.ASPHALT);
  b.label('FAN BAY', TX + 10, 46.5, 12, YEL, E);
  // Cover cars staggered in the three lanes (A z 42-44, B z 45-47, C z 48-50), offset lane to lane, every 5 tiles.
  for (const x of [3, 8, 13, 18, 23]) car(TX + x, 42);
  for (const [x, z] of [
    [5, 45],
    [10, 47],
    [15, 45],
    [20, 47],
    [25, 47], // the south side of lane B: off the fan gallery's line to Lou's face
  ] as const)
    car(TX + x, z);
  for (const x of [6, 11, 16, 21]) car(TX + x, 50);
  for (const x of [4, 12, 24, 28]) b.lamp(TX + x, 46.5); // (not at TX+20: a post there stood in the gallery's view)
  b.label('MAPLE TUNNEL', TX + 3, 46.5, 14, CREAM, E);
  for (const z of [43, 46, 49]) b.label('— — —', TX + 19.8, z + 0.5, 16, RED, S); // 18 m from the Snorer: shots count from here
  b.label('GUST LINE', TX + 18.6, 46.5, 10, RED, E);
  b.label('LANE A', TX + 5, 43.3, 8, CREAM, E);
  b.label('LANE B', TX + 7, 46.3, 8, CREAM, E);
  b.label('LANE C', TX + 8, 49.3, 8, CREAM, E);
  // The east mouth: Big Lou across it (his body is the door), daylight and the embankment beyond.
  b.carve(TX + 30, 42, TX + 30, 50, F.ASPHALT);
  const snorer = b.door(TX + 30, 42, TX + 30, 50, 'boss');
  b.carve(TX + 31, 40, TX + 39, 52, F.ASPHALT);
  b.paint(TX + 36, 44, TX + 39, 52, F.GRASS);
  b.label('EMBANKMENT', TX + 37.5, 48, 9, CREAM, S);
  // The east portal control room (the part's end; part 2's start room).
  b.walls(TX + 32, 31, TX + 39, 39, WALL.BUILDING, 14);
  lay.zone('east_portal_ctrl', {
    lv: 1,
    x: TX + 33,
    z: 32,
    w: 6,
    d: 7,
    floor: F.SAFE,
    dressing: 'industrial',
  });
  const controlDoor = b.door(TX + 35, 39, TX + 36, 39, 'shutter', 'EAST PORTAL');
  for (const x of [TX + 33, TX + 34, TX + 35])
    b.prop('terminal', x, 32, 1, 1, { color: 0x2f5f78, look: 'console_kit', skin: 'industrial' }); // the control desk
  b.prop('radio', TX + 38, 32);
  // Past the mouth: the control room's door (x 387-388) is round the corner.
  b.waysign('spray', TX + 34, 40, E, { wall: '-z', text: 'EAST PORTAL', color: TUNNEL_CREW });
  b.label('EAST PORTAL CONTROL', TX + 35.5, 35.5, 10, CREAM, E);
  b.lamp(TX + 35.5, 35);
  b.lamp(TX + 34, 41);

  // ------------------------------------------------------------------
  // 5. Under the viaduct (storey 0): the crane pit and the on-ramp, the roadworks compound, Flats Road, the landing yard
  // ------------------------------------------------------------------
  b.level(0);
  lay.zone('under_viaduct', {
    lv: 0,
    x: 92,
    z: 40,
    w: 100,
    d: 18,
    floor: F.CONCRETE,
    dressing: 'industrial',
  });
  lay.road({
    id: 'flats_road',
    axis: 'x',
    from: 92,
    to: 191,
    at: 48,
    lv: 0,
    preset: 'street',
    sidewalk: [0, 0],
    median: 'double-yellow',
    lampsEvery: 0,
  });
  // Pillar rows (piers), clear of the compound's buildings and the ways through.
  for (const x of [106, 118, 130, 158, 170, 182]) {
    b.fill(x, 42, x + 1, 43);
    b.fill(x, 54, x + 1, 55);
  }
  b.fill(92, 54, 93, 55);
  b.walls(92, 40, 191, 57, WALL.BUILDING, 6);
  // The station's and the control room's blocks are concrete, not the hill's rock (their storey-1 walls continue these).
  // The station is a squat block (its top a little over the storey-2 floor line); the control room is a tall one.
  b.walls(TX - 12, 29, TX - 3, 39, WALL.BUILDING, 9.6);
  b.walls(TX + 32, 31, TX + 39, 39, WALL.BUILDING, 14);
  // The crane pit (open to the sky) and the crane: its tower, the cab on top (storey 1) up a ladder.
  b.carve(92, 30, 98, 39, F.DIRT);
  b.fill(94, 31, 96, 33);
  b.walls(94, 31, 96, 33, WALL.BUILDING, 6); // the crane's mast (the renderer's crane keys on the label CRANE)
  b.ladder(95, 34, '-z');
  b.walls(99, 30, 99, 39, WALL.ROCK, 4);
  b.label('LOAD MOVING', 95, 37, 11, RED, E);
  b.prop('beacon', 97, 36, 1, 1, { look: 'siren' }); // the crane's siren: it beeps the whole time it moves
  // 5.8: the pit's mouth, beside the ramp everyone looks at.
  b.waysign('spray', 99, 40, WEST, { wall: '-z', text: 'CRANE', color: SURVEY });
  b.pick('ammo', 92, 38);
  b.pick('medkit', 93, 38);
  b.lamp(96.5, 38.5);
  // The on-ramp: a long flight up north to the forecourt; the shipping container across its foot.
  b.stairs(100, 32, 103, 39, '-z');
  b.walls(104, 30, 104, 39, WALL.ROCK, STOREY_H); // up to the storey-1 floor line: no slit under the wall on top at z 38-39
  // The container lies along x across the ramp's foot; the crane swings it 4 tiles east onto a run of jersey barriers
  // at x 104-107 (the lowest, flattest solid prop: nothing shows through or under the container once it lands).
  const container = b.door(100, 40, 103, 41, 'barricade', 'SHIPPING CONTAINER', {
    look: 'container',
  });
  b.prop('barrier', 104, 40, 4, 1); // two runs: the container is set down on them, so they stay 'barrier'
  b.prop('barrier', 104, 41, 4, 1);
  b.label('ON-RAMP', 101.5, 43, 12, GOLD, E);
  // 5.9: the ramp's foot, once the container is off it (facing the pit's mouth and Flats Road).
  b.waysign('road', 102, 43, N, { face: WEST, text: 'REST STOP', color: ROADWORKS });
  // The site office (optional): the compound's best guns, an Espresso.
  b.fill(108, 41, 115, 46);
  b.walls(108, 41, 115, 46, WALL.BUILDING, 6);
  lay.zone('site_office', {
    lv: 0,
    x: 109,
    z: 42,
    w: 6,
    d: 4,
    floor: F.INTERIOR,
    area: 'office',
    dressing: 'office',
  });
  b.carve(111, 46, 112, 46, F.INTERIOR);
  b.prop('desk', 109, 42, 2, 1, { look: 'desk_kit', skin: 'office' });
  b.prop('shelf', 114, 42, 1, 2, { look: 'books', color: 0x8a8a99 }); // grey filing shelves
  b.pick('autoshotgun', 112, 42);
  b.pick('rifle', 113, 42);
  b.pick('espresso', 109, 45);
  b.pick('ammo', 110, 45);
  b.pick('firebomb', 114, 45);
  b.label('SITE OFFICE', 111.5, 47.3, 10, YEL, E);
  b.lamp(111.5, 43.5);
  // Tipper trucks between the pillars (a key in one's cab), stacked joint sections, orange traffic drums.
  b.prop('truck', 118, 50, 3, 2, { color: HIVIS });
  b.item('key', 'cranekey', 121, 50, 'crane key');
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
    b.prop('barrel', x, z, 1, 1, { color: 0xff8a1a });
  b.label('JOINT SECTIONS', 127, 54.4, 9, CREAM, E);
  // The tea cabin: a key by the kettle.
  b.fill(136, 41, 142, 45);
  b.walls(136, 41, 142, 45, WALL.BUILDING, 6);
  lay.zone('tea_cabin', {
    lv: 0,
    x: 137,
    z: 42,
    w: 5,
    d: 3,
    floor: F.INTERIOR,
    area: 'diner',
    dressing: 'diner',
  });
  b.carve(139, 45, 139, 45, F.INTERIOR);
  b.prop('counter', 137, 42, 2, 1, { color: 0xf2e6d0, look: 'counter_kit', skin: 'diner' });
  b.prop('bench', 140, 44, 2, 1);
  b.item('key', 'cranekey', 139, 42, 'crane key');
  b.label('TEA', 139, 46.3, 10, CREAM, E);
  // Pier 14 and the scaffold stair up to the platform in the joint hole.
  b.stairs(146, 52, 147, 54, '-z');
  b.fill(145, 52, 145, 54);
  b.walls(145, 52, 145, 54, WALL.FENCE, 6);
  b.fill(148, 52, 149, 55);
  b.walls(148, 52, 149, 55, WALL.BUILDING, 6);
  b.label('PIER 14', 148.5, 56.6, 10, CREAM, E);
  // 5.7: on pier 14's south face, round the corner from the scaffold stair's foot: the one key that is upstairs.
  // (Its west face at z 55 can carry a drawn door; x 149 on the south face never does.)
  b.waysign('spray', 149, 56, WEST, { wall: '-z', text: 'JOINT REPAIR', color: SURVEY });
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
    'whiteboard',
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
  // Compound roadworks S-chicane (breaks 200 m Flats Road corridor inside the compound, >= 2-tile Brute lanes)
  b.prop('crate', 130, 46, 1, 1);
  b.prop('crate', 130, 47, 1, 1);
  b.prop('crate', 138, 48, 1, 1);
  b.prop('crate', 138, 49, 1, 1);
  // Flats Road east of the compound: pillars, and the roadworks' yellow DIVERSION weave (opaque crates back the barriers).
  for (const z of [44, 46, 48]) b.prop('barrier', 166, z, 1, 2, { color: HIVIS });
  b.prop('crate', 165, 46, 1, 1);
  b.prop('crate', 165, 47, 1, 1);
  for (const z of [47, 49, 51]) b.prop('barrier', 176, z, 1, 2, { color: HIVIS });
  b.prop('crate', 177, 48, 1, 1);
  b.prop('crate', 177, 49, 1, 1);
  b.label('DIVERSION', 172, 48.5, 14, YEL, WEST);
  b.label('FLATS ROAD', 186, 49, 14, CREAM, WEST);
  // 5.6: off the landing yard north under the deck (not the haul road), west onto Flats Road, through the weave.
  b.waysign('road', 184, 59, N, { face: WEST, text: 'DIVERSION', color: ROADWORKS });
  b.waysign('road', 186, 50, WEST, { face: S, text: 'DIVERSION', color: ROADWORKS });
  b.waysign('road', 178, 45, WEST, { text: 'DIVERSION', color: ROADWORKS });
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
  lightbox(188.9, 62, WEST, 'SITE TRAFFIC ONLY', {
    w: 1.5,
    h: 0.6,
    y: 1.5,
    color: 0xffffff,
    color2: 0xe03131,
  });
  b.pick('ammo', 181, 64);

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
    'book',
  );
  b.label('CRANE', 95, 33.4, 9, YEL, E);

  // ------------------------------------------------------------------
  // 7. Storey 2: the trailer roofs, the EXIT 11 gantry, the coach roof, the salt dome's conveyor gantry, the fan house
  // ------------------------------------------------------------------
  b.level(2);
  b.carve(42, 51, 48, 52, F.CONCRETE);
  b.pick('rifle', 43, 51);
  b.pick('ammo', 44, 52);
  b.carve(60, 55, 66, 56, F.CONCRETE);
  b.pick('ammo', 61, 55);
  b.pick('rattle', 62, 56);
  lay.elevatedDeck({
    id: 'exit11_gantry',
    x0: 121,
    z0: 40,
    x1: 122,
    z1: 57,
    lv: 2,
    floor: F.CONCRETE,
    openSides: ['east', 'west'],
    pillars: false,
    cover: false,
    lamps: false,
  });
  b.label('EXIT 11', 121.5, 49, 14, '#8fe3c0', E);
  // The gantry's sign panels on posts over the walkway (their lower edge over a standing survivor's eye): over both
  // carriageways facing the traffic coming east, and one facing back west.
  for (const [x, z, r] of [
    [121.05, 44.5, WEST],
    [121.05, 52.5, WEST],
    [122.95, 48.5, E],
  ] as const)
    lightbox(x, z, r, 'EXIT 11', { w: 3, h: 1.4, y: 2.0, color: 0xffffff, color2: 0x1a7a50 });
  b.pick('ammo', 121, 46);
  b.carve(204, 51, 210, 53, F.CONCRETE);
  b.pick('ammo', 205, 52);
  // The conveyor gantry's deck at the top of the salt dome: the third coolant jug, a view over the cutting.
  lay.elevatedDeck({
    id: 'salt_gantry',
    x0: D0 + 20,
    z0: 24,
    x1: D0 + 26,
    z1: 27,
    lv: 2,
    floor: F.CONCRETE,
    openSides: ['south'],
    pillars: false,
    cover: false,
    lamps: false,
  });
  b.item('jug', 'coolant', D0 + 25, 25, 'coolant jug');
  b.label('SALT DOME GANTRY', D0 + 23, 26.4, 8, YEL, E);
  b.pick('ammo', D0 + 21, 24);
  // The fan house on top of the west portal. The stair from the apron lands on the strip at x TX-2..TX-1; the roof over
  // the portal face (the perch) is x TX..TX+1, z 31-52, with the service ladder at its south end. The plant room (the
  // panel) is behind it, and its back door lets onto the fan gallery over lane A, 9 tiles of mesh above the fan bay
  // (out to TX+11, 19 tiles from Lou: close enough to watch his nose bubble).
  b.carve(TX - 2, 31, TX - 1, 33, F.CONCRETE);
  b.carve(TX, 31, TX + 1, 52, F.CONCRETE);
  b.fill(TX + 2, 32, TX + 8, 40);
  b.walls(TX + 2, 32, TX + 8, 40, WALL.BUILDING, STOREY_H);
  lay.zone('fan_plant', {
    lv: 2,
    x: TX + 3,
    z: 33,
    w: 5,
    d: 7,
    floor: F.INTERIOR,
    dressing: 'industrial',
  });
  b.carve(TX + 2, 35, TX + 2, 36, F.INTERIOR); // the plant room's door, onto the roof
  b.carve(TX + 5, 40, TX + 6, 40, F.INTERIOR); // its back door, onto the gallery
  b.carve(TX + 3, 41, TX + 12, 43, F.CONCRETE); // mesh over the open bay: outdoors
  // Its east end is a kerb-high parapet (0.3 m), not a railing: a railing's top rail sits at a survivor's eye height, and
  // pressed against it, it lay right across Lou. Over the parapet the line down the tube to him clears it easily.
  b.fill(TX + 12, 41, TX + 12, 43);
  b.walls(TX + 12, 41, TX + 12, 43, WALL.BUILDING, 0.3);
  const fans = b.obj('terminal', TX + 7, 33, 'Start the tunnel fans'); // in the corner: no 1-tile nook behind it
  b.prop('gen', TX + 3, 38, 2, 1, { look: 'hvac', color: 0x8a8a99 }); // the fan drives
  b.label('JET FANS 1–6', TX + 5, 36.2, 9, CREAM, E);
  b.label('START', TX + 6.5, 34.4, 12, YEL, E);
  // The lit START on the east wall over the panel, seen from the roof through the plant room's door.
  lightbox(TX + 8, 33.5, WEST, 'START', {
    w: 1,
    h: 0.6,
    y: 2.3,
    color: 0x1a1226,
    color2: 0x6cf0c2,
  });
  // The tunnel's name over its arch, hung on the perch parapet's outer face (no posts in the road).
  lightbox(TX - 1, 46.5, WEST, 'MAPLE TUNNEL', {
    w: 5,
    h: 1.0,
    y: -0.4,
    color: 0xffffff,
    color2: 0x1a7a50,
  });
  b.label('FAN HOUSE', TX + 0.5, 37, 12, YEL, S);
  b.label('MAPLE TUNNEL', TX + 0.5, 46.5, 14, CREAM, S);
  b.label('FAN GALLERY', TX + 7.5, 42.6, 8, CREAM, E);
  b.pick('ammo', TX + 3, 34);
  b.pick('ammo', TX + 4, 34);
  b.pick('medkit', TX + 7, 39);
  b.pick('ammo', TX, 44);
  b.pick('ammo', TX + 1, 50);
  b.lamp(TX + 6, 35);
  b.lamp(TX + 0.5, 40);
  b.lamp(TX + 0.5, 50);
  // The perch's parapet over the portal face: a low wall (0.5 m) out over the apron instead of a railing, so a standing
  // survivor's eye (1.22 m) clears it and sees the whole cutting. The stairwell (z 34-39) and the ladder's top (z 52)
  // keep their air.
  b.fill(TX - 1, 40, TX - 1, 51);
  b.walls(TX - 1, 40, TX - 1, 51, WALL.BUILDING, 0.5);
  // The hill over Maple Tunnel past the fan bay: the tube's roof (section 4).
  // It starts at TX+23, not at the bay's old end: the soffit's edge beam hangs to about 7.8 m, and from the gallery's
  // end (eye 9.6 m) the line to Lou on the floor at TX+30 passes under it only from about TX+21 on.
  b.fill(TX + 23, 42, TX + 29, 50);
  b.walls(TX + 23, 42, TX + 29, 50, WALL.ROCK, 16 - 2 * STOREY_H);
  b.level(1);

  // ------------------------------------------------------------------
  // 8. The No. 9's track (storey 1), Under-Bed hide spots, density
  // ------------------------------------------------------------------
  // Leg 1: off the hard shoulder into the inside lane, east to the Exit 11 lay-by (track point 4). Leg 2: left through
  // the service gate, right along the forecourt, through the truck park barrier and the exit lane boom, down the car
  // row, right down the exit lane through the exit barrier, left onto Route 9, east over the last spans and up the
  // cutting to the depot gate (LEG2). The last stretch to the west portal's barrier is never driven on screen: the step
  // that closes the station door parks the bus there (PARK). Every corner is an arc of 22.5-degree steps.
  // Viaduct highway wrecks & smooth escort bus S-weaves (breaks 402 m & 222 m corridors into <= 118 m stretches;
  // every weave keeps >= 1 tile clear on both sides of the bus track for checkCh5 laneBlock).
  // 2A. West Viaduct (x=74..92): weave bus south around jack-knifed wreck in lane 1 (x=82..83, z=43..45)
  //     plus south-lane wrecks at x=60, x=97 (east of hide 94,46), and x=112 where the bus runs on z=44.5.
  b.clearPropsIn(74, 46, 92, 48, 1, (p) => p.type === 'car');
  b.clearPropsIn(81, 49, 88, 49, 1, (p) => p.type === 'barrier');
  b.prop('van', 82, 43, 1, 3, { rot: S, look: 'van_kit', skin: 'delivery' });
  b.prop('crate', 83, 43, 1, 1);
  b.prop('crate', 83, 44, 1, 1);
  b.prop('crate', 83, 45, 1, 1);
  for (const x of [60, 97, 112]) {
    b.prop('crate', x, 46, 1, 1);
    b.prop('crate', x, 48, 1, 1);
    b.prop('crate', x, 49, 1, 1);
  }
  // 2B. Closed Span (x=151..191, bus detours via truck park): road-closed lorry barricade at x=182..183 (clear of hide 180,46 & bus arc 188.5)
  b.clearPropsIn(182, 46, 185, 50, 1, (p) => p.type === 'car');
  b.prop('truck', 182, 43, 2, 5, { color: HIVIS });
  b.prop('crate', 182, 48, 1, 1);
  b.prop('crate', 182, 49, 1, 1);
  // 2C. Last Spans (x=229..247): weave bus south around a jack-knifed wreck at x=237..238, z=43..45
  b.clearPropsIn(229, 46, 247, 48, 1, (p) => p.type === 'car');
  b.prop('van', 237, 43, 1, 3, { rot: S, look: 'van_kit', skin: 'dreamwell' });
  b.prop('crate', 238, 43, 1, 1);
  b.prop('crate', 238, 44, 1, 1);
  b.prop('crate', 238, 45, 1, 1);
  b.prop('crate', 213, 46, 1, 1);
  b.prop('crate', 213, 47, 1, 1);
  b.prop('crate', 213, 48, 1, 1);
  b.prop('crate', 213, 49, 1, 1);
  // Break the south jam shoulder (z=51..55, x=195..251, 114 m) well clear of the bus track
  b.prop('van', 222, 51, 1, 3, { rot: S, look: 'van_kit', skin: 'delivery' });
  b.prop('crate', 222, 54, 1, 1);
  b.prop('crate', 222, 55, 1, 1);
  // 2D. Maple Cutting (x=283..301, east of Lou's lorry, west of hide 302,47): weave bus south around wreck at x=291..292
  b.clearPropsIn(283, 46, 300, 48, 1, (p) => p.type === 'car');
  b.prop('van', 291, 43, 1, 3, { rot: S, look: 'van_kit', skin: 'police' });
  b.prop('crate', 292, 43, 1, 1);
  b.prop('crate', 292, 44, 1, 1);
  b.prop('crate', 292, 45, 1, 1);
  b.prop('crate', 265, 46, 1, 1);
  b.prop('crate', 265, 47, 1, 1);
  b.prop('crate', 265, 48, 1, 1);
  b.prop('crate', 311, 46, 1, 1);
  b.prop('crate', 311, 47, 1, 1);
  b.prop('crate', 311, 48, 1, 1);
  // 2E. Truck Park outer row (x=151..191, z=8..10, 82 m): one crate pair breaks the 82 m lane
  b.prop('crate', 170, 8, 1, 1);
  b.prop('crate', 174, 10, 1, 1);

  /** Smooth cosine S-weave along x (<= 18 deg per vertex so the bus never snaps): shifts from z=44.5 to z=47.5 across [x0..x1]. */
  const weaveSouth = (x0: number, x1: number): [number, number][] => [
    [x0, 44.5],
    [x0 + 1.5, 44.94],
    [x0 + 3, 46.0],
    [x0 + 4.5, 47.06],
    [x0 + 6, 47.5],
    [x1 - 6, 47.5],
    [x1 - 4.5, 47.06],
    [x1 - 3, 46.0],
    [x1 - 1.5, 44.94],
    [x1, 44.5],
  ];
  const DGX = DG + 0.5;
  const leg1Track: [number, number][] = [
    [18.5, 41.5],
    [22.5, 41.5],
    [26.5, 42.5],
    [30.5, 44.5],
    ...weaveSouth(74.5, 92.5),
    [127.5, 44.5],
  ];
  const track: [number, number][] = [
    ...leg1Track,
    ...arc(131.5, 40.5, 4, Math.PI / 2, 0, 4),
    ...arc(139.5, 37.5, 4, Math.PI, 1.5 * Math.PI, 4),
    ...arc(184.5, 37.5, 4, 1.5 * Math.PI, 2 * Math.PI, 4),
    ...arc(192.5, 40.5, 4, Math.PI, Math.PI / 2, 4),
    ...weaveSouth(229.5, 247.5),
    ...weaveSouth(283.5, 300.5),
    [DGX, 44.5],
    [TX - 4.5, 44.5],
  ];
  const cleanTrack = track.filter(
    (p, i, a) => i === 0 || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > 0.01,
  );
  const bus = b.vehicle('bus', cleanTrack);
  const LEG1 = cleanTrack.findIndex((p) => p[0] === 127.5 && p[1] === 44.5),
    PARK = b.vehicles[bus].track.length - 1,
    LEG2 = PARK - 1;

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
    [162, 7, '+z'],
    [171, 7, '+z'],
    [180, 7, '+z'],
    [166, 21, '+z'],
    [168, 36, '-z'],
    [178, 36, '-z'], // the truck park's trailers, car row
    [170, 41, '-z'],
    [180, 46, '+z'], // the east deck
    [198, 41, '-z'],
    [222, 47, '+z'], // the last spans
    [X_AB + 8, 41, '-z'],
    [X_AB + 30, 47, '+z'],
    [X_AB + 60, 41, '-z'],
    [X_AB + 70, 47, '+z'], // the cutting's jam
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
    [226, 47],
    [X_AB + 18, 47],
    [X_AB + 56, 41],
    [X_AB + 82, 47],
  ] as const)
    alarm(x, z);

  // The rest of the jam: cars wherever a whole one-tile ring round one is still free, so it never closes a way through,
  // never sits on a pickup, a note or a hide spot's slippers, and never in the bus's lane or the crossovers.
  const taken = new Set<string>();
  for (const p of [...b.pickups, ...b.notes])
    if (Math.round(p.y / STOREY_H) === 1)
      taken.add(`${Math.floor(p.x / 2)},${Math.floor(p.z / 2)}`);
  for (const h of b.hides) taken.add(`${Math.floor(h.x / 2)},${Math.floor(h.z / 2)}`);
  // Way signs and slipper trails: scatter does not see decos, so each keeps its tile and the ring round it free of
  // cars (no car hides a sign, and no car stands by slippers: that reads as an Under-Bed).
  for (const d of b.decos)
    if ((d.kind === 'waysign' || d.kind === 'trail') && Math.round(d.y / STOREY_H) === 1) {
      const cx = Math.floor(d.x / 2),
        cz = Math.floor(d.z / 2);
      for (let dz = -1; dz <= 1; dz++)
        for (let dx = -1; dx <= 1; dx++) taken.add(`${cx + dx},${cz + dz}`);
    }
  const tp = b.vehicles[bus].track;
  for (let k = 1; k < tp.length; k++) {
    const n = Math.ceil(Math.hypot(tp[k].x - tp[k - 1].x, tp[k].z - tp[k - 1].z));
    for (let j = 0; j <= n; j++) {
      const t = j / n,
        cx = Math.floor((tp[k - 1].x + (tp[k].x - tp[k - 1].x) * t) / 2),
        cz = Math.floor((tp[k - 1].z + (tp[k].z - tp[k - 1].z) * t) / 2);
      for (let dz = -2; dz <= 2; dz++)
        for (let dx = -2; dx <= 2; dx++) taken.add(`${cx + dx},${cz + dz}`);
    }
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
  scatter(152, X_AB - 2, [50, 52, 54, 56], 5);
  scatter(152, X_AB - 2, [41, 47], 6); // the east deck and the last spans
  scatter(X_AB, X_AB + 18, [48, 50, 52, 54, 56], 7); // the cutting's four lanes
  scatter(X_AB, TX - 18, [41, 47, 49], 8); // ...narrowing to two and the hard shoulder

  b.density(14, 40, 120, 57, 1.3); // the jam
  b.density(92, 40, 191, 64, 1.2); // under the viaduct (both storeys)
  b.density(151, 4, 191, 37, 1.3); // the truck park
  b.density(192, 40, X_AB - 1, 57, 1.2); // the last spans
  b.density(X_AB, 40, TX - 1, 57, 1.3); // the cutting and the apron
  b.density(D0, 12, D0 + 49, 37, 1.1); // the depot (the Hardhats' yard)
  b.density(TX - 3, 30, TX + 8, 52, 0.5); // the fan house and the passage: the holdout brings its own
  b.density(TX, 42, TX + 30, 50, 0); // the tube: only the sleepers in the cars
  b.density(TX + 31, 40, TX + 39, 52, 0);

  // ------------------------------------------------------------------
  // 9. Burst rooms (docs/burst-rooms.html): the truck stop office's store in the lorry shed, a site cabin under the deck.
  // ------------------------------------------------------------------
  b.burstRoom({ x0: 160, z0: 13, x1: 166, z1: 17 }, { x0: 162, z0: 12, x1: 163, z1: 12 }, '-z', {
    trigger: 'either',
  });
  b.fakeDoor(174, 12, 175, 12, '-z');
  b.fakeDoor(159, 19, 160, 19, '+z');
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
  // Quest (docs/campaign2.md 5.1 to 5.18)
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
          "Ramp's clear. We'll take the haul road by the river. Your bus would sink in it.",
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
          "And that's my last drop of diesel, sweet peas. She's parked. Forever, unless you help.",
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
    { x0: 124, z0: 40, x1: 133, z1: 42, lv: 1 },
    {
      objective: 'Carry diesel to the bus',
      radio: [
        ['Dot', 'Three drums gets her to the pumps. Then we fill her up properly.'],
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
  // 5.12: the Foreman's loop ends on the Drivers' Lounge porch, at the middle row's east end.
  b.reach(
    { x0: 167, z0: 21, x1: 171, z1: 26, lv: 1 },
    {
      objective: 'Get through the truck park',
      brute: true,
      opens: [loungeDoor],
      radio: [
        ['Dot', 'Something big in a hi-vis vest is walking that truck park. With a walkie-talkie.'],
        ['Pip', "He keeps saying 'copy' into it. Copy That. That's his name now."],
        ['Taro', "Same vest as Gerald's. They must hand those out to the big ones."],
        ['Mochi', "Spread out, keep shooting! Don't let him pin you against a lorry!"],
      ],
    },
  );
  // 5.13
  b.gather(
    { x0: 173, z0: 20, x1: 182, z1: 27, lv: 1 },
    {
      objective: "Get into the Drivers' Lounge",
      checkpoint: true,
      closes: [loungeDoor],
      radio: [
        ['Mochi', "Drivers' Lounge, by the truck wash! Red door! Everybody in!"],
        ['Nori', "Sign on the sofa: 'No sleeping on the sofas.' Underlined three times."],
        [
          'Dot',
          "The truckers' lounge! Many a cuppa in there. Mind the sofas, sweet peas. They swallow you.",
        ],
      ],
    },
  );
  // 5.13b
  b.use(barrierButton, {
    objective: 'Lift the exit barrier',
    opens: [yardDoor, exitBarrier, laneBoom],
    radio: [
      ['Pip', 'Thirty-two hours awake. The vending machine just winked at me.'],
      ['Taro', 'That sofa is calling my name. I am not answering.'],
      ['Dot', "Barrier's up! Off the bridge and up the hill to the tunnel, sweet peas."],
    ],
  });
  // 5.14
  b.escort(bus, LEG2, {
    objective: 'Walk the bus up the cutting',
    radio: [
      ['Dot', 'Full tank, happy bus. Same as before, sweet peas. Stay close and clear the road.'],
      ['Tuttle', 'Convoy at Junction 12. Sixty-one, all present. Nobody naps. I am counting.'],
      ['Wren', "The Bell's running on those four car batteries. They'll hold till about midnight."],
      ['Pip', 'Escort mission two. The sequel. Sequels are always harder.'],
      ['Dot', "Ooh, she doesn't like this hill. Hear that whistle? That's her kettle voice."],
    ],
  });
  // 5.15
  b.collect('coolant', {
    objective: 'Find coolant for the bus',
    opens: [stationDoor],
    radio: [
      ['Dot', "Oh, sweet peas. She's boiling over. Too much hill and too much sun."],
      ['Nori', "Whiteboard: 'Coolant: stores cage, gritter cab, salt dome. PUT THEM BACK.'"],
      ['Pip', 'A fetch quest. In a heatwave. This game has a sense of humour.'],
      ['Mochi', 'Three jugs, one thirsty customer. Express delivery!'],
      ['Taro', 'Even a bus wants a drink of water on a day like this.'],
    ],
  });
  // 5.16: Dot tops up the radiator and creeps the No. 9 up to the portal barrier while the door is shut (park).
  b.gather(
    { x0: TX - 11, z0: 30, x1: TX - 4, z1: 38, lv: 1 },
    {
      objective: 'Get into the maintenance station',
      checkpoint: true,
      closes: [stationDoor],
      park: [bus, PARK],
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
  // 5.16b
  b.use(stationLatch, {
    objective: 'Open the safe room door',
    opens: [stationDoor],
    radio: [
      [
        'Nori',
        "'Barrier opens with ventilation on.' Panel's in the fan house. On top of the portal.",
      ],
      [
        'Dot',
        'Those fans roar like a jumbo jet. Start them and every sleeper in the cutting comes to complain.',
      ],
      ['Mochi', 'Up the stairs, fans on, hold the roof, then in. Four-stop route.'],
    ],
  });
  // 5.17: the fans, a 35 s crescendo; the roof over the portal face is the perch (the stair and the ladder come up).
  b.use(fans, {
    objective: 'Start the tunnel fans',
    hold: 35,
    horde: true,
    opens: [portal, tunnelDoor, controlDoor],
    radio: [
      ['Pip', "Hear that? That's not the fans. That's snoring. That's BOSS snoring."],
      [
        'Wren',
        'Big snores mean big lungs. When he breathes in, something has to give. Watch his nose.',
      ],
      [
        'Taro',
        "Look down the tube through the telescope. There's his nose. Watch the bubble grow.",
      ],
      ['Mochi', "Hold the roof till the barrier's up! Then down the stairs and in!"],
    ],
  });
  // 5.18: the Snorer lies across the east mouth (the 'boss' door right behind him), facing down the tube; he rolls
  // B (middle) -> A (north) -> C (south). The end zone is the control room behind him.
  b.gather(
    { x0: TX + 33, z0: 32, x1: TX + 38, z1: 38, lv: 1 },
    {
      objective: 'Get through Maple Tunnel',
      closes: [controlDoor],
      boss: 'snorer',
      bossAt: [TX + 28.8, 46.5, 1],
      bossFace: '-x',
      bossSpots: [
        [TX + 28.8, 43.5, 1],
        [TX + 28.8, 49.5, 1],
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
