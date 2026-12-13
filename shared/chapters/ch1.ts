// Chapter 1: "Last Stop" — Downtown Mallow Bay, 3:20 a.m. in the rain.
// Brief: docs/campaign.md, "Chapter 1: Last Stop". Contract: docs/ch1-contract.md.
//
// BRAND-NEW MACRO GEOGRAPHY (40x30 macro-cells at 12 m / 6x6t = 240x180x3 storeys):
// Built natively on Open-Ground Dual-Grid curved roads + Building Tiers 1–3 (45° chamfered + gable mid-blocks,
// concentric round corner towers with conical cupolas & warm night awning glows, and street-hugging stepped-terrace
// 2D polygon parcels), with explicitly reserved '_' slots for the 18 bespoke multi-storey landmarks.
//
// DOUBLE-SPIRAL ROUTE AROUND TRANSIT DEPOT (zero long straight roads >= 80 m, zero dungeon-carved rainbow monoliths):
//   Loop 1 (West -> South -> East -> Center):
//     Suds & Bubbles 24h (NW start) -> S-curved 2-cell Marshmallow Ave (past Snoozle Billboard & Kwik Mart) ->
//     Marshmallow Circle (twin Tier 2 Round Corner Towers) -> Tony's Pizza -> Crust Alley & Lane C ->
//     Pell Plaza Forecourt (Crescendo 1) -> 3-Storey Parking Garage (lv0 -> lv1 -> lv2 Roof Pier, Sightline #1!) ->
//     City Hall Square (Tier 3 concave civic wings + 12 fog machines) -> curved Council Lane ->
//     Mallow Bay Public Library (CP1) -> Library Row 3-Alley Fuse Maze, Lather Laundry 2F & Rooftops (4 Fuses) ->
//     Cherry St Heritage Tram & Footbridge (Crescendo 2) -> Rail Underpass (under Railway Spine) ->
//     Clocktower Corner (Tier 2 Round Corner Tower, 3:00 clock, northward slipper trail, Sightline #2a!) ->
//     curved Bell St -> Kettle Corner Diner (CP2) & Back Lot at Guard Fence (Sightline #2b!).
//   Loop 2 (West -> North -> East -> Elevated Callback -> Finale):
//     curved Kettle Lane -> Butterwick Night Market (Tier 3 perimeter) -> Food Court Boss Arena (Snacker!) ->
//     Lantern Canal (~) & Towpath (curved slipper trail) -> dark 3-wide Towpath Arch ->
//     curved Gumdrop St (Tier 1 chamfers + Snoozle Sleep Shop) -> Tier 2 waterfront bend ->
//     Bayfront Promenade (~) (Dispatch Tower across river, pier, Taffy Shop) -> Night Ferry Terminal ->
//     Siding Yard -> lv1 Wharf Halt & Freight Bridge WEST over Library Row (Sightline #3!) ->
//     dark Mallow Junction (Tier 3 plain industrial warehouses, stalled train) -> Signal Box (CP3) ->
//     Depot Square (Gerald Brute & booth) -> Maintenance Bay Big Hold On (Lanes A/B/C, Popcorn Gatling, Shuttle No. 4!).
//
// Sightlines to the 18 m Transit Depot Tower at (114, 86) (fogFar = 92 m):
//   1. Garage Roof Viewpoint Pier (lv2, x=84, z=136) -> Depot rooftop sign (102, 110) = 58 m, Depot Bay = 74 m.
//   2. Diner Back Lot (x=86, z=61) & Clocktower Corner (x=114, z=58) -> Guard fence & Depot Tower = 45–58 m.
//   3. Freight Bridge west end (lv1, x=156, z=86) -> Depot Tower over embankment = 84 m (and from junction stairs = 72 m).
//
// Lighting ("Light tells the way"): main-route Tier 2 round towers & landmarks lit (0.30–0.38 + warm night awning glows);
// off-route backdrop blocks, dead-end hills, Mallow Junction & far river bank dark (lit: 0.0–0.05, plain industrial).
import { LevelBuilder, F, WALL, BEVEL, type Theme } from '../level';
import { MapLayout } from '../layout';
import { STOREY } from '../constants';
import { buildRoundCornerPoly, compileDualCity, dualTrack } from '../dual-grid';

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
/** The Mallow Bay Guard's olive drab (chapters 3–5 use it too). */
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
  const lay = new MapLayout(b);
  let ci = 0;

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

  const alarmCar = (x: number, z: number, rot = N, w = 1, d = 2) =>
    b.alarmCar(x, z, w, d, { color: CAR[ci++ % CAR.length], rot });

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

  /** Stamp a clean solid exterior PolyBuilding backdrop block flush against perimeter/walls (zero rainbow patchwork!). */
  const polyBackdrop = (
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    opts: {
      height?: number;
      color?: number;
      lit?: number;
      plain?: boolean;
      stepped?: boolean;
      round?: { nw?: boolean; ne?: boolean; sw?: boolean; se?: boolean; r?: number };
      awningColor?: number;
      tag?: string;
    } = {},
  ) => {
    const h = opts.height ?? 8.4;
    const col = opts.color ?? 0x3d3577;
    if (opts.round) {
      b.polyBuilding(
        buildRoundCornerPoly(x0, z0, x1, z1, opts.round, {
          arcRadius: opts.round.r ?? 3.0,
          arcSegs: 6,
          height: h,
          color: col,
          roofColor: 0x312c52,
          awningColor: opts.awningColor ?? 0xd96b43,
          turret: true,
          lit: opts.lit ?? 0.32,
          plain: opts.plain,
          tag: opts.tag,
        }),
      );
    } else {
      b.polyBuilding({
        points: [
          [x0, z0],
          [x1, z0],
          [x1, z1],
          [x0, z1],
        ],
        height: h,
        color: col,
        roofKind: opts.stepped ? 'stepped' : 'flat',
        roofColor: 0x353152,
        stepHeight: 2.0,
        stepInset: 0.75,
        lit: opts.lit ?? 0.08,
        plain: opts.plain,
        tag: opts.tag,
      });
    }
  };

  // ==================================================================
  // LAYER 0: DUAL-GRID CURVED STREET NETWORK + WATER (40x30 macro-cells, 12 m each)
  // Scoped with fillBackground:false so ONLY connected walkable city areas are carved
  // (guarantees 0 unreachable tiles while replacing every exterior street with smooth C1 Dual-Grid curves!)
  // ==================================================================
  // Macro-grid coordinates: c = 0..39 (x = c*6..c*6+5), r = 0..29 (z = r*6..r*6+5).
  //   '.' = Dual-Grid curved road (2-cell Marshmallow Ave curving S->SE->S->Circle, curved Bell St,
  //         curved Kettle Lane, curved Gumdrop St -> Bayfront Promenade, curved Council Lane!)
  //   '~' = Water (Lantern Canal across r=1 + East Mallow Bay River & South Harbor)
  //   '_' = Reserved bespoke landmark / clean PolyBuilding backdrop
  const city = compileDualCity(b, {
    id: 'ch1_dual_streets',
    cellSize: 6,
    ox: 0,
    oz: 0,
    sidewalkMargin: 1.0,
    lv: 0,
    fillBackground: false,
    borderWall: null,
    lit: 0.3,
    grid: `
      ________________________________________
      ___..__~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~___
      ___.._______________________.....____~~_
      ___...._________________......__...__~~_
      _____..___________________________.._~~_
      _____..____________________________._~~_
      ___....____________________________._~~_
      ___..___________...._______________._~~_
      ___..____________..________________._~~_
      ___..___________...________________._~~_
      ___..._____________________________._~~_
      __...._____________________________._~~_
      _..._______________________________._~~_
      _..__________________________________~~_
      _..__________________________________~~_
      _____________________________________~~_
      _____________________________________~~_
      _____________________________________~~_
      ____________________________________~~~_
      ___________________________________~~~~_
      __________________________________~~~~~_
      _________________________________~~~~~~_
      ________________________________~~~~~~~_
      ________________________________~~~~~~~_
      ________________________________~~~~~~~_
      ________________________________~~~~~~~_
      ________________________________~~~~~~~_
      ________________________________~~~~~~~_
      ________________________________~~~~~~~_
      ________________________________________
    `,
  });

  // ==================================================================
  // LAYER 1: COHESIVE ARCHITECTURAL BACKDROP & CURVED STREET-HUGGING TIERS 1–3
  // Zero 3x3 rainbow monoliths: every non-playable edge gets unified facadeStyle blocks,
  // and every major street bend & civic square gets Tier 1 (45° chamfer + gable),
  // Tier 2 (Concentric Round Corner Tower + turret + warm awning glow), or Tier 3 (Stepped Polygon Parcel)!
  // ==================================================================
  // Unify outer city horizon walls into clean cohesive dark midnight silhouettes (never rainbow 3x3 patches!)
  b.facadeStyle(0, 0, 239, 179, { color: 0x353063, roof: 0x2a2648, storeys: 2 });

  // --- West of Marshmallow Avenue (x=1..17): Coherent Tiers 1–3 Night-City Streetscape ---
  // Tier 2 Round Corner Tower framing inner West pocket of Marshmallow Ave S-bend
  b.carve(25, 24, 29, 35, F.SIDEWALK);
  polyBackdrop(13, 23.8, 30.1, 36.2, {
    height: 8.4,
    color: 0x4a3f8a,
    lit: 0.34,
    round: { ne: true, se: true, r: 3.0 },
    awningColor: 0xe86b92,
    tag: 'ch1_west_ave_tower',
  });
  // Tier 1 Gable-roof brownstone block (x=4..17, z=40..53)
  b.fill(4, 40, 17, 53);
  b.walls(4, 40, 17, 53, WALL.BUILDING, 6.4);
  b.facadeStyle(4, 40, 17, 53, { color: 0x5d4575, roof: 0x382a4f, roofKind: 'gable', storeys: 2 });
  // Tier 3 Stepped-Terrace Polygon Parcel along NW Marshmallow Circle (proud 0.2t over solid grid wall!)
  polyBackdrop(5, 54.2, 18.2, 66.2, {
    height: 7.4,
    color: 0x345978,
    lit: 0.28,
    stepped: true,
    tag: 'ch1_west_circle_parcel',
  });
  // Tier 2 Round Corner Tower hugging the inner SE curve of lower Marshmallow Avenue
  b.carve(18, 78, 23, 83, F.SIDEWALK);
  polyBackdrop(17.9, 77.9, 30.2, 89.5, {
    height: 8.4,
    color: 0x6a3a78,
    lit: 0.3,
    round: { nw: true, r: 3.0 },
    awningColor: 0x2bb3c2,
    tag: 'ch1_sw_circle_tower',
  });

  // --- Marshmallow Circle East Twin Landmark: Tier 2 Concentric Round Corner Tower ---
  // Strictly south of Burst 4 (z=43..47) and protruding to z=62.8 so wall-mounted Tony's Pizza neon sits cleanly on z=63!
  b.carve(30, 50, 35, 62, F.SIDEWALK);
  polyBackdrop(29.9, 49.5, 45.2, 62.8, {
    height: 8.4,
    color: 0x5c478f,
    lit: 0.38,
    round: { nw: true, sw: true, r: 3.0 },
    awningColor: 0xff7ac8,
    tag: 'ch1_marshmallow_circle_hero',
  });

  // --- North of Lantern Canal (z=0..5): Cohesive canalfront skyline ---
  b.walls(0, 0, 239, 5, WALL.BUILDING, 8.4);
  b.facadeStyle(36, 0, 95, 5, { color: 0x3d3577, roof: 0x2c2752, storeys: 2 });
  b.facadeStyle(96, 0, 127, 5, { color: 0x2f5f78, roof: 0x253f54, storeys: 2 });
  b.facadeStyle(142, 0, 221, 5, { color: 0x4a3f8a, roof: 0x2f285c, storeys: 2 });

  // ==================================================================
  // LAYER 2: BESPOKE HERO LANDMARKS (18 ZONES, 3 STOREYS, 100% CONTRACT PARITY)
  // ==================================================================

  // ------------------------------------------------------------------
  // 0. The Spine: Railway Embankment (x=128..141, z=0..112, lv1 track bed)
  // ------------------------------------------------------------------
  b.walls(128, 0, 141, 110, WALL.ROCK, STOREY);
  b.walls(128, 111, 141, 112, WALL.BUILDING, 12.6);
  b.level(1);
  b.carve(133, 0, 136, 110, F.CONCRETE); // track bed: seen from below and from the bridge, never walked
  b.rail(134, 0, 134, 111);
  b.rail(136, 0, 136, 111);
  b.level(0);

  // ------------------------------------------------------------------
  // 1. Suds & Bubbles 24h Laundromat (Start Safe Room, x=6..15, z=6..13) & Drying Yard
  // ------------------------------------------------------------------
  const laundromat = lay.zone('laundromat', {
    x: 6,
    z: 6,
    w: 10,
    d: 8,
    floor: F.SAFE,
    area: 'laundry',
    dressing: 'laundry',
  });
  b.prop('terminal', 6, 6, 1, 1, { look: 'vending_kit', skin: 'coffee' });
  b.prop('counter', 7, 6, 6, 1, { color: 0xe8e6f2, look: 'dryers' });
  b.prop('desk', 9, 9, 2, 1, { look: 'desk_kit', skin: 'office', rot: N });
  const cbRadio = b.obj('radio', 11, 9, 'Answer the CB radio');
  b.carve(16, 8, 17, 10, F.SIDEWALK);
  const shutter = b.door(16, 8, 16, 10, 'shutter', 'SUDS & BUBBLES');
  b.pick('smg', 11, 13);
  b.pick('shotgun', 12, 13);
  b.pick('smg', 13, 13);
  b.pick('shotgun', 14, 13);
  b.pick('smg', 12, 12);
  b.pick('ammo', 9, 13);
  b.pick('ammo', 10, 13);
  b.pick('ammo', 11, 12);
  b.pick('bat', 13, 12);
  b.pick('bat', 14, 12);
  for (const z of [8, 9, 10, 11]) b.pick('medkit', 15, z);
  b.note(
    14,
    7,
    'Corkboard flyer',
    "SWEET DREAMS NIGHT! At 3 a.m. Dreamwell's gentle Hush mist drifts through downtown. Close your eyes, Mallow Bay. A rested city is a happy city!",
    'flyer',
  );
  b.label('SAFE ROOM', 10.5, 7.6, 24, RED);
  b.label('SUDS & BUBBLES 24H', 10.5, 12.2, 15, TEAL);
  b.lamp(8.5, 9.5);
  b.lamp(13.5, 9.5);
  void laundromat;

  // Drying yard behind Suds & Bubbles (connected out to Marshmallow Ave sidewalk at z=16..18)
  lay.zone('drying_yard', {
    x: 6,
    z: 15,
    w: 10,
    d: 5,
    floor: F.CONCRETE,
    dressing: 'alley',
  });
  b.carve(16, 16, 18, 18, F.SIDEWALK);
  b.carve(11, 14, 12, 14, F.CONCRETE); // back door out of laundromat? Keep sealed until shutter opens!
  b.fill(11, 14, 12, 14);
  b.walls(11, 14, 12, 14, WALL.BUILDING, 4.2);
  b.prop('barrel', 7, 15, 1, 1, { color: 0x74c0fc });
  b.prop('pallet', 8, 15);
  b.prop('barrel', 14, 19, 1, 1, { color: 0x74c0fc });
  b.prop('pallet', 11, 19, 2, 1);
  b.pick('ammo', 14, 16);
  b.deco('lanterns', 6.4, 17.5, { x1: 15.6, z1: 17.5, h: 3.2 });
  b.lamp(11, 17.5);

  // ------------------------------------------------------------------
  // 2. Curved Marshmallow Avenue, Snoozle Billboard & Kwik Mart (x=18..35, z=6..95)
  // ------------------------------------------------------------------
  // Dual-Grid already painted smooth S-curved Marshmallow Ave (r=1..15, swinging c=3..4 -> c=4..5 -> c=3..4 -> Circle)!
  // Add crisp crosswalk & roadside details along the curved avenue:
  b.prop('beacon', 33, 35, 1, 1, { rot: N, look: 'traffic_sign_kit', skin: 'crosswalk' });
  b.prop('beacon', 19, 18, 1, 1, { rot: N, look: 'traffic_sign_kit', skin: 'speed' });
  b.prop('beacon', 19, 74, 1, 1, { rot: N, look: 'traffic_sign_kit', skin: 'stop' });
  b.label('MARSHMALLOW AVE', 23.5, 12, 26, CREAM);
  b.waysign('board', 20, 10, S, { text: "TONY'S PIZZA" });

  // First landmark: Snoozle Billboard overlooking the S-curve + teaching alarm cars!
  b.prop('billboard', 41, 24, 1, 6, { rot: WEST });
  b.prop('billboard', 18, 44, 1, 3, { rot: E });
  b.prop('van', 23, 19, 3, 1, { rot: E, look: 'van_kit', skin: 'dreamwell' });
  b.prop('van', 37, 29, 1, 3, { rot: N, look: 'van_kit', skin: 'delivery' });
  b.prop('van', 26, 55, 1, 3, { rot: N, look: 'van_kit', skin: 'police' });
  b.prop('van', 14, 80, 1, 3, { rot: N, look: 'van_kit', skin: 'ambulance' });
  // Abandoned cars & teaching alarm cars (>= 30 m apart along the curved avenue!)
  car(21, 14, N);
  alarmCar(34, 21, E, 2, 1);
  car(32, 32, N);
  alarmCar(29, 39, E, 2, 1);
  car(21, 49, N);
  car(20, 65, N);
  alarmCar(12, 76, N);
  // Pile-up closing the south end of Marshmallow Ave (forces detour through Tony's Pizza -> Crust Alley -> Garage!)
  b.prop('bus', 6, 87, 6, 2, { color: 0xffc94a });
  b.prop('truck', 12, 87, 6, 2);
  b.prop('barrier', 12, 84, 3, 1);
  b.prop('bench', 40, 38, 1, 2);
  b.deco('canopy', 40, 38, { x1: 41, z1: 40, y: 2.5, color: 0x5ff2e0 });
  b.pick('ammo', 39, 41);
  b.waysign('board', 20, 70, E, { text: 'PARKING' });
  // Smooth curved slipper trail down Marshmallow Avenue via dualTrack()!
  const aveSlippers = dualTrack(
    city.layer,
    [
      [1, 3],
      [3, 3],
      [3, 5],
      [6, 5],
      [6, 3],
      [10, 3],
      [11, 5],
    ],
    { arcSteps: 4, laneOffset: 1.3 },
  );
  for (let i = 0; i < aveSlippers.length - 1; i += 2) {
    const [ax, az] = aveSlippers[i];
    const [bx, bz] = aveSlippers[Math.min(aveSlippers.length - 1, i + 1)];
    b.trail(ax, az, Math.atan2(bx - ax, bz - az));
  }
  b.density(6, 6, 41, 92, 1.1);

  // Kwik Mart (stamped corner_shop prefab tucked cleanly north of the S-bend on r=3, back walled!)
  lay.stamp('corner_shop', {
    x: 37,
    z: 11,
    rot: 180,
    skin: 'kwik_mart',
    doors: { back: 'walled' },
    as: 'kwik_mart',
  });
  b.carve(38, 17, 41, 18, F.SIDEWALK);
  b.pick('medkit', 42, 15);
  b.pick('ammo', 41, 16);
  b.label('KWIK MART', 40.5, 14.5, 16, TEAL, S);

  // ------------------------------------------------------------------
  // 3. Marshmallow Circle, Tony's Pizza, Crust Alley & Lane C (x=32..70, z=60..101)
  // ------------------------------------------------------------------
  // Marshmallow Circle plaza center island & fountain (r=10..11, c=3..5 -> x=18..35, z=60..71)
  b.carve(19, 60, 35, 71, F.ASPHALT);
  b.paint(25, 64, 28, 67, F.SIDEWALK);
  b.prop('fountain', 26, 65, 2, 2);
  b.lamp(26.5, 64.5);
  b.lamp(33, 63);
  // Wall-mounted neon waysign on our Tier 2 Round Corner Tower pointing to Tony's Pizza!
  b.waysign('neon', 34, 63, E, { wall: '-z', text: "TONY'S PIZZA" });

  // Tony's Pizza (enterable storefront east of Marshmallow Circle, x=37..49, z=64..77, proper storefront wall at x=36!)
  const tonysDining = lay.zone('tonys_dining', {
    x: 37,
    z: 64,
    w: 13,
    d: 8,
    floor: F.TILES,
    area: 'pizzeria',
    dressing: 'diner',
  });
  const tonysKitchen = lay.zone('tonys_kitchen', {
    x: 37,
    z: 72,
    w: 13,
    d: 6,
    floor: F.TILES,
    area: 'pizzeria',
    dressing: 'diner',
  });
  b.carve(36, 66, 36, 68, F.TILES); // cozy 3-tile double doorway from Marshmallow Circle
  lightbox(35.8, 67.5, WEST, "TONY'S PIZZA", { w: 4.4, h: 1.2, y: 3.5, color: 0xff7ac8 });
  b.carve(42, 71, 44, 72, F.TILES); // dining -> kitchen opening
  b.carve(50, 73, 51, 75, F.CONCRETE); // back exit east into Crust Alley
  b.prop('counter', 37, 72, 6, 1, { color: CHERRY });
  b.prop('counter', 37, 77, 5, 1, { color: 0x8a8a99 });
  b.prop('counter', 44, 75, 3, 1);
  lay.furnish(tonysDining, 'diner', { lamps: false, applyStyle: false, seed: 31 });
  void tonysKitchen;
  b.pick('shotgun', 37, 73);
  b.pick('smg', 38, 73);
  b.pick('shotgun', 39, 73);
  b.pick('rifle', 40, 73);
  b.pick('rifle', 41, 73);
  b.pick('ammo', 43, 74);
  b.pick('ammo', 37, 74);
  b.pick('ammo', 38, 74);
  b.pick('medkit', 37, 76);
  b.pick('medkit', 38, 76);
  b.pick('firebomb', 42, 73);
  b.note(
    46,
    73,
    'Order spike',
    'Order 3:02 a.m. 2x large pineapple. Note: "pls hurry, my whole street is sleepwalking and they\'re all humming the same song??"',
    'spike',
  );
  b.label("TONY'S PIZZA", 43, 66.5, 22, PINK);
  b.lamp(43, 67.5);
  b.lamp(43, 74.5);

  // Crust Alley & Lane C (paved concrete pedestrian back-alleys leading south from Tony's to Pell Plaza Forecourt)
  lay.alley({
    id: 'crust_alley',
    axis: 'z',
    from: 70,
    to: 101,
    at: 53,
    width: 6,
    floor: F.CONCRETE,
    coverEvery: 8,
    lampsEvery: 10,
    seed: 41,
  });
  lay.alley({
    id: 'lane_c',
    axis: 'z',
    from: 84,
    to: 101,
    at: 61,
    width: 8,
    floor: F.CONCRETE,
    coverEvery: 0,
    lampsEvery: 10,
    seed: 42,
  });
  b.carve(56, 86, 57, 89, F.CONCRETE); // cross link between Crust Alley and Lane C
  b.prop('dumpster', 64, 85);
  b.prop('van', 62, 90, 1, 3, { rot: N, look: 'van_kit', skin: 'dreamwell' });
  b.waysign('spray', 54, 80, S, { wall: '+x', text: 'PARKING' });
  // Cohesive Tier 1 gable building between Marshmallow Ave pile-up and Crust Alley (x=31..49, z=80..98)
  b.fill(31, 80, 49, 98);
  b.walls(31, 80, 49, 98, WALL.BUILDING, 6.4);
  b.facadeStyle(31, 80, 49, 98, { color: 0x354a7a, roof: 0x263457, roofKind: 'gable', storeys: 2 });
  // Chamfer its NW corner facing Marshmallow Ave!
  b.bevel(31, 80, BEVEL.NW);

  // ------------------------------------------------------------------
  // 4. Pell Plaza Parking Forecourt (Crescendo 1, x=28..66, z=102..114 — strictly sealed from Lane C!)
  // ------------------------------------------------------------------
  lay.zone('forecourt', {
    x: 28,
    z: 102,
    w: 39,
    d: 13,
    floor: F.CONCRETE,
    dressing: 'garage',
  });
  b.paint(33, 104, 52, 113, F.ASPHALT); // driveway apron into garage gate (under 40 m -> no straight-road bloat!)
  lay.stamp('security_kiosk', {
    x: 51,
    z: 107,
    rot: 0,
    skin: 'ticket_booth',
    as: 'garage_kiosk',
  });
  const garageLever = b.obj('lever', 54, 112, 'Raise the garage barrier (ALARM!)');
  b.prop('barrier', 31, 107, 3, 1);
  b.prop('barrier', 43, 110, 3, 1);
  b.prop('barrier', 61, 107, 1, 3);
  for (const x of [30, 31, 32, 33]) b.prop('bush', x, 102);
  b.prop('terminal', 57, 112, 1, 1, { look: 'console_kit', skin: 'industrial' });
  b.prop('dumpster', 64, 102);
  b.prop('barrier', 34, 105);
  b.pick('ammo', 30, 112);
  b.pick('ammo', 31, 112);
  b.pick('ammo', 65, 112);
  b.pick('ammo', 64, 112);
  b.label('PELL PLAZA PARKING', 40.5, 112.6, 28, TEAL);
  for (const x of [32, 44, 56, 64]) b.lamp(x, 108);

  // ------------------------------------------------------------------
  // 5. Pell Plaza Parking: 3-Storey Garage (lv0, lv1, lv2 Roof + Viewpoint Pier & Stair Tower)
  // ------------------------------------------------------------------
  // Solid 2-storey (8.4 m) concrete shell enclosing lv0 + lv1 so lv2 roof deck sits flush on top (zero open-edge PVS leaks!)
  b.walls(30, 115, 78, 149, WALL.BUILDING, 8.4);
  b.walls(79, 108, 94, 131, WALL.BUILDING, 4.2); // low 1-storey annex keeping Sightline #1 wide open from lv2 pier to Depot!
  b.walls(78, 132, 88, 141, WALL.BUILDING, 8.4); // solid pier support block up to lv2
  b.walls(81, 142, 88, 152, WALL.BUILDING, 8.4); // stair tower enclosure
  lay.zone('garage_ground', {
    x: 31,
    z: 116,
    w: 47,
    d: 33,
    floor: F.INTERIOR,
    area: 'garage',
    dressing: 'garage',
  });
  lay.parkingDeck({
    id: 'garage_l0_n',
    x0: 33,
    z0: 118,
    x1: 68,
    z1: 129,
    lv: 0,
    occupancy: 0.45,
    seed: 101,
  });
  lay.parkingDeck({
    id: 'garage_l0_s',
    x0: 33,
    z0: 134,
    x1: 68,
    z1: 146,
    lv: 0,
    occupancy: 0.45,
    seed: 102,
  });
  b.carve(36, 115, 41, 115, F.INTERIOR);
  const garageDoor = b.door(36, 115, 41, 115, 'shutter', 'PELL PLAZA PARKING');
  b.pick('ammo', 33, 134);
  b.waysign('spray', 43, 116, E, { wall: '-z', text: 'LEVEL 2' });
  b.fill(72, 122, 72, 124); // ramp 1 west kerb wall
  b.stairs(73, 122, 76, 124, '+z');
  b.label('RAMP UP: LEVEL 2', 74.5, 120.2, 18, GOLD);
  b.waysign('spray', 77, 121, S, { wall: '+x', text: 'LEVEL 2' });
  for (const [x, z] of [
    [38, 117],
    [55, 131],
    [74, 120],
  ])
    b.lamp(x, z);

  // Garage Level 2 (lv1)
  b.level(1);
  lay.zone('garage_l1', {
    lv: 1,
    x: 31,
    z: 116,
    w: 47,
    d: 33,
    floor: F.INTERIOR,
    area: 'garage',
    dressing: 'garage',
  });
  b.fill(36, 115, 41, 115); // lintel over ground-floor shutter gate
  b.carve(73, 122, 76, 124, F.NONE); // stairwell void above ramp 1
  lay.parkingDeck({
    id: 'garage_l1_n',
    x0: 41,
    z0: 118,
    x1: 68,
    z1: 129,
    lv: 1,
    occupancy: 0.4,
    seed: 103,
  });
  b.fill(33, 126, 33, 128);
  b.fill(38, 126, 38, 128);
  b.stairs(34, 126, 37, 128, '-z'); // ramp 2 rising north to roof deck
  b.prop('desk', 52, 136, 2, 1, { look: 'desk_kit', skin: 'office' });
  b.prop('desk', 57, 136, 2, 1, { look: 'desk_kit', skin: 'office' });
  b.prop('terminal', 61, 137, 1, 1, { look: 'console_kit', skin: 'industrial' });
  b.pick('medkit', 55, 138);
  b.pick('ammo', 50, 138);
  b.label('LEVEL 2', 74.5, 127.6, 22, GOLD);
  b.label('PAY STATION', 55, 134.5, 16, TEAL, WEST);
  b.label('RAMP UP: ROOF', 35.5, 130.6, 18, GOLD, N);
  b.waysign('spray', 71, 148, WEST, { wall: '+z', text: 'ROOF' });
  b.waysign('spray', 48, 148, WEST, { wall: '+z', text: 'ROOF' });
  b.waysign('board', 38, 129, N, { text: 'ROOF' });
  for (const [x, z] of [
    [74, 127],
    [55, 135],
    [35.5, 130],
  ])
    b.lamp(x, z);

  // Garage Roof Deck (lv2) + Sweet Dreams Night Viewpoint Pier (overlooking City Hall & Transit Depot!)
  b.level(2);
  lay.zone('garage_roof_pad', {
    lv: 2,
    x: 30,
    z: 115,
    w: 49,
    d: 35,
    floor: F.CONCRETE,
  });
  lay.parkingDeck({
    id: 'garage_roof',
    lv: 2,
    x0: 34,
    z0: 130,
    x1: 72,
    z1: 145,
    kind: 'roof',
    pillarEvery: 0,
    occupancy: 0.35,
    seed: 53,
  });
  b.carve(34, 126, 37, 128, F.NONE); // opening for ramp 2
  // Viewpoint Pier projecting East over City Hall Square (x=79..88, z=132..141, lv2 -> total roof+pier = 118 m < 120 m!)
  lay.elevatedDeck({
    id: 'viewpoint_pier',
    lv: 2,
    x0: 79,
    z0: 132,
    x1: 88,
    z1: 141,
    floor: F.CONCRETE,
    openSides: ['north', 'east', 'south'],
    pillars: false,
    cover: false,
    lamps: true,
  });
  for (const [x, z] of [
    [36, 120],
    [54, 120],
    [70, 120],
    [54, 146],
  ])
    b.lamp(x, z);
  b.label('ROOF DECK', 44, 122, 26, GOLD, E);
  b.waysign('board', 56, 126, E, { text: 'STAIR TOWER' });
  b.pick('rifle', 83, 134);
  b.pick('shotgun', 83, 135);
  b.pick('rifle', 83, 136);
  b.pick('smg', 84, 135);
  b.pick('ammo', 86, 134);
  b.pick('ammo', 85, 134);
  b.label('SWEET DREAMS NIGHT VIEWPOINT', 84, 138, 14, LAV, WEST);
  b.label('STAIR TOWER', 84, 140.6, 14, CREAM);
  b.waysign('board', 84, 139, S, { text: 'LIBRARY' });

  // Stair Tower descending from Viewpoint Pier (lv2 -> lv1 -> lv0) into City Hall Square (covered lobby breaks straight line!)
  b.level(1);
  b.carve(82, 142, 87, 150, F.CONCRETE);
  b.stairs(83, 142, 84, 144, '-z'); // flight A: lv1 landing -> lv2 pier
  b.level(0);
  b.carve(82, 145, 95, 149, F.INTERIOR); // sheltered stair-tower vestibule opening east onto City Hall Sq!
  b.stairs(85, 146, 86, 148, '-z'); // flight B: lv0 ground -> lv1 landing
  b.level(1);
  b.carve(85, 146, 86, 148, F.NONE); // headroom over flight B
  b.level(0);
  b.label('EXIT: CITY HALL SQ', 90, 147, 14, CREAM, E);
  b.lamp(90, 147.5);

  // ------------------------------------------------------------------
  // 6. City Hall Square, City Hall (12 fog machines) & Dogleg Council Lane (x=96..161, z=120..165)
  // ------------------------------------------------------------------
  lay.zone('city_hall_sq', {
    x: 96,
    z: 120,
    w: 39,
    d: 37,
    floor: F.SIDEWALK,
    dressing: 'park',
  });
  lay.park({
    id: 'city_hall_lawn',
    x0: 100,
    z0: 122,
    x1: 130,
    z1: 138,
    pathWidth: 3,
    foliage: 'tree',
    density: 0.25,
    benches: true,
    dress: true,
    lamps: true,
    seed: 61,
  });
  b.prop('fountain', 114, 140, 3, 3, { big: true });
  car(97, 132, 0.3, 1, 2, 'police');
  b.prop('van', 132, 126, 1, 3, { rot: 0.2, look: 'van_kit', skin: 'ambulance' });
  b.prop('barrier', 98, 141, 3, 1);
  // City Hall steps, classical colonnade & 12 Dreamwell fog machines puffing in front of City Hall!
  b.paint(98, 146, 133, 156, F.CONCRETE);
  for (let i = 0; i < 12; i++) b.prop('gen', 104 + 2 * i, 151, 1, 1, { look: 'fogmachine' });
  for (let x = 98; x <= 132; x += 4) b.prop('pillar', x, 156, 1, 1, { color: 0xd6cde0 });
  b.deco('portico', 115.5, 157.5, {
    w: 14,
    d: 3,
    h: 7.2,
    rot: Math.PI,
    text: 'SWEET DREAMS NIGHT',
    color: 0xd8cfe0,
    color2: 0xff7ac8,
  });
  // Exact CITY HALL facade rect matching client/src/areas.ts FACADE_RULES [-21, 11, 21, 17] from label (115, 148)!
  b.fill(94, 159, 136, 165);
  b.walls(94, 159, 136, 165, WALL.BUILDING, 12.6);
  b.label('CITY HALL', 115, 148, 30, CREAM);
  b.label('SWEET DREAMS NIGHT', 115, 145, 18, PINK);
  b.note(
    127,
    152,
    'Clipboard by fog unit #12',
    'Fog units calibrated to Dreamwell spec. Dr. W. Lowell requested postponement: "HX-9 not ready." Request denied. G. Pell. Proceed 3:00 a.m.',
    'clipboard',
  );
  b.pick('ammo', 115, 145);
  b.pick('ammo', 98, 145);
  b.waysign('board', 97, 147, E, { text: 'LIBRARY' });
  for (const [x, z] of [
    [102, 132],
    [131, 132],
    [115, 148],
    [133, 148],
  ])
    b.lamp(x, z);

  // Frame City Hall Square's East & North flanks with Tiers 2 & 3 civic architecture!
  polyBackdrop(135.2, 120.2, 147.2, 137.2, {
    height: 8.4,
    color: 0x4a3f8a,
    lit: 0.28,
    stepped: true,
    tag: 'ch1_city_hall_east_wing',
  });
  polyBackdrop(116.2, 112.2, 135.2, 119.8, {
    height: 7.4,
    color: 0x3b487a,
    lit: 0.24,
    stepped: true,
    tag: 'ch1_city_hall_north_civic',
  });
  // Dogleg Council Lane: exits City Hall Sq SE (z=147..152, x=135..147), turns north (x=143..147, z=138..152), then east into Library (z=138..143)!
  // Grassy plaza apron at (133..134, 147..152) isn't needed because City Hall Sq is only 39t wide & exits into 13t Council Lane:
  // wait: 96..147 would be 52t, so exit Council Lane off the EAST side of the grass park (z=133..137, where F.GRASS ends at x=130 -> 131..152 = 22t = 44 m!)
  b.carve(135, 133, 149, 137, F.SIDEWALK);
  b.carve(145, 133, 149, 147, F.SIDEWALK);
  b.carve(150, 142, 161, 147, F.SIDEWALK);
  // Tier 2 Round Corner Tower crowning the inside bend of Dogleg Council Lane!
  polyBackdrop(135.2, 138.2, 144.8, 155.2, {
    height: 8.4,
    color: 0x5c478f,
    lit: 0.34,
    round: { ne: true, nw: true, r: 2.4 },
    awningColor: 0xffd43b,
    tag: 'ch1_council_round_tower',
  });
  b.label('COUNCIL LANE', 147, 141, 14, CREAM, S);
  b.pick('medkit', 146, 145);
  b.pick('ammo', 147, 146);

  // ------------------------------------------------------------------
  // 7. Mallow Bay Public Library (Checkpoint 1 Safe Room, x=162..188, z=126..156)
  // ------------------------------------------------------------------
  lay.zone('library_hall', {
    x: 162,
    z: 136,
    w: 26,
    d: 20,
    floor: F.WOOD,
    area: 'none',
    dressing: 'library',
  });
  b.carve(161, 142, 162, 147, F.WOOD); // entrance from Dogleg Council Lane
  b.prop('desk', 165, 149, 3, 1, { look: 'desk_kit', skin: 'office' });
  b.note(
    166,
    151,
    'Sticky note on the returns desk',
    "Anyone who dozed off in the reading room got up at 3 and walked out. The ones still reading are fine. Note to self: overdue fines are not tonight's problem.",
  );
  b.prop('bench', 174, 152, 3, 1);
  const BOOKS = { color: 0x6e4a32, look: 'books' } as const;
  for (const x of [170, 175, 180]) {
    b.prop('shelf', x, 139, 1, 5, BOOKS);
    b.prop('shelf', x, 146, 1, 4, BOOKS);
  }
  b.nightlight(187, 142, '-x'); // Trap: Library nightlight
  b.label('LIBRARY', 173, 145, 24, CREAM);
  b.label('SHHH', 180, 140, 14, LAV);
  b.lamp(168, 146);
  b.lamp(182, 146);

  // Library Safe Room (Checkpoint 1, x=164..182, z=127..134)
  lay.zone('library_safe', {
    x: 164,
    z: 127,
    w: 19,
    d: 8,
    floor: F.SAFE,
    area: 'none',
    dressing: 'library',
  });
  b.carve(176, 135, 177, 135, F.SAFE);
  const libraryEntry = b.door(176, 135, 177, 135, 'shutter', 'SAFE ROOM');
  b.carve(168, 125, 170, 126, F.CONCRETE);
  const libraryDoor = b.door(168, 126, 170, 126, 'shutter', 'LIBRARY BACK DOOR');
  const librarySwitch = b.obj('lever', 166, 128, 'Open the back door');
  for (const x of [165, 166, 167, 168]) b.pick('medkit', x, 129);
  b.pick('armor', 169, 129);
  b.pick('rifle', 165, 133);
  b.pick('shotgun', 166, 133);
  b.pick('rifle', 167, 133);
  b.pick('smg', 168, 133);
  b.pick('smg', 169, 133);
  b.pick('ammo', 178, 133);
  b.pick('ammo', 179, 133);
  b.pick('ammo', 180, 133);
  b.pick('rattle', 177, 133);
  b.label('SAFE ROOM', 173, 131, 22, RED);
  b.lamp(173, 131);

  // ------------------------------------------------------------------
  // 8. Library Row Back Alleys (4-Fuse Sweep), Lather Laundry, Fire Escape & Rooftops (x=160..195, z=68..125)
  // ------------------------------------------------------------------
  // South cross alley out of Library back door (paved F.CONCRETE pedestrian alleys)
  lay.alley({
    id: 'south_cross',
    axis: 'x',
    from: 162,
    to: 194,
    at: 122,
    width: 6,
    floor: F.CONCRETE,
    coverEvery: 0,
  });
  // Staggered back-alley maze: south legs (x=162..166 & 190..194, z=88..120) dogleg inward at z=86..88
  // into north legs (x=168..172 & 176..180, z=66..86) — zero straight alley runs >= 80 m!
  lay.alley({
    id: 'lib_alley_w',
    axis: 'z',
    from: 88,
    to: 120,
    at: 164,
    width: 5,
    floor: F.CONCRETE,
    coverEvery: 10,
  });
  lay.alley({
    id: 'lib_alley_c',
    axis: 'z',
    from: 86,
    to: 100,
    at: 178,
    width: 5,
    floor: F.CONCRETE,
    coverEvery: 10,
  });
  lay.alley({
    id: 'lib_alley_e',
    axis: 'z',
    from: 88,
    to: 120,
    at: 192,
    width: 5,
    floor: F.CONCRETE,
    coverEvery: 10,
  });
  lay.alley({
    id: 'lib_alley_nw',
    axis: 'z',
    from: 66,
    to: 86,
    at: 170,
    width: 5,
    floor: F.CONCRETE,
    coverEvery: 10,
  });
  lay.alley({
    id: 'lib_alley_ne',
    axis: 'z',
    from: 66,
    to: 86,
    at: 184,
    width: 5,
    floor: F.CONCRETE,
    coverEvery: 10,
  });
  // Mid cross alleys connecting the staggered lanes under the Freight Bridge
  b.carve(162, 86, 194, 88, F.CONCRETE);
  b.carve(166, 98, 190, 100, F.CONCRETE);
  // Small Noodle Bar alcove along NW Alley (x=161..167, z=70..77)
  b.carve(161, 70, 166, 77, F.TILES);
  b.carve(167, 72, 167, 74, F.TILES);
  b.prop('counter', 162, 71, 4, 1, { color: CHERRY });
  b.label('NOODLE BAR', 164, 74, 14, PINK);
  b.pick('medkit', 164, 73);
  b.pick('ammo', 164, 75);
  b.pick('machete', 165, 76);

  // Lather Laundry (ground floor + lv1 storeroom with Fuse #2!)
  b.walls(167, 102, 187, 115, WALL.BUILDING, 8.4);
  lay.zone('lather_laundry', {
    x: 168,
    z: 103,
    w: 19,
    d: 12,
    floor: F.INTERIOR,
    area: 'laundry',
    dressing: 'laundry',
  });
  b.carve(167, 108, 167, 110, F.INTERIOR);
  b.carve(187, 108, 189, 110, F.INTERIOR);
  b.prop('counter', 170, 104, 6, 1, { color: 0xe8e6f2, look: 'dryers' });
  b.stairs(183, 105, 184, 107, '-z');
  b.label('LATHER LAUNDRY', 176, 109, 18, TEAL);
  b.label('STAIRS UP: STOREROOM', 183.5, 109, 12, GOLD, N);
  b.pick('medkit', 172, 112);
  b.pick('armor', 174, 112);
  b.waysign('spray', 186, 111, N, { wall: '+x', text: 'STOREROOM' });
  b.waysign('spray', 166, 111, E, { wall: '+x', text: 'LATHER LAUNDRY' });
  b.waysign('neon', 166, 102, S, { wall: '+x' });

  // Lather Laundry lv1 Storeroom (Fuse #2!)
  b.level(1);
  lay.zone('lather_storeroom', {
    lv: 1,
    x: 168,
    z: 103,
    w: 19,
    d: 10,
    floor: F.INTERIOR,
    area: 'industrial',
    dressing: 'garage',
  });
  b.fill(167, 108, 167, 110); // lintel over west doorway
  b.fill(187, 108, 187, 110); // lintel over east doorway
  b.carve(183, 105, 184, 107, F.NONE);
  b.prop('shelf', 170, 104, 1, 5);
  b.item('fuse', 'fuse', 171, 109, 'fuse'); // Fuse #2
  b.label('STOREROOM', 176, 108, 16, CREAM);
  b.lamp(176, 108);
  b.level(0);

  // Alley Fuse #1 (Junction Box on East Alley wall) & Fuse #4 (Center Alley junction box)
  b.deco('junctionbox', 194, 88.5, { rot: WEST, text: 'JUNCTION BOX' });
  b.item('fuse', 'fuse', 193, 88, 'fuse'); // Fuse #1
  b.waysign('spray', 167, 98, E, { wall: '-z', text: 'JUNCTION BOX' });
  b.item('fuse', 'fuse', 184, 74, 'fuse'); // Fuse #4

  // Fire Escape & Rooftops (lv1, south of Freight Bridge z=84..88 so ZERO storey clash!)
  b.ladder(193, 101, '-x');
  b.waysign('spray', 194, 103, N, { wall: '+x', text: 'FIRE ESCAPE' });
  b.label('FIRE ESCAPE', 192, 100, 12, GOLD, N);
  b.label('LADDER', 193, 102, 10, CREAM);
  b.level(1);
  // Rooftop over block between z=90..97, x=169..192 (strictly south of Freight Bridge z=84..88!)
  lay.elevatedDeck({
    id: 'library_rooftops',
    lv: 1,
    x0: 169,
    z0: 90,
    x1: 192,
    z1: 97,
    floor: F.CONCRETE,
    openSides: ['north', 'east', 'south', 'west'],
    pillars: false,
    cover: false,
    lamps: true,
  });
  b.carve(192, 98, 193, 101, F.CONCRETE); // fire escape catwalk linking ladder at (193, 101) to rooftop!
  b.item('fuse', 'fuse', 192, 99, 'fuse'); // Fuse #3 on Fire Escape!
  b.prop('gen', 172, 91, 2, 2, { look: 'hvac' });
  b.prop('gen', 185, 92, 2, 2, { look: 'hvac' });
  b.prop('cabin', 178, 91, 3, 2); // Pigeon loft (story-props-audit fix: cabin!)
  b.deco('critters', 179, 92, { text: 'pigeon', y: 2.6 });
  b.note(
    181,
    93,
    'Pigeon loft logbook',
    '3:04 a.m. The whole block came out in pyjamas, eyes shut, slippers on. Walked right under the loft. Not one of them looked up. Birds are fine.',
    'book',
  );
  b.pick('rifle', 170, 95);
  b.pick('ammo', 171, 95);
  b.pick('medkit', 188, 96);
  b.pick('ammo', 187, 96);
  b.pick('firebomb', 177, 95);
  b.label('ROOFTOPS', 180, 95, 16, CREAM);
  b.level(0);

  b.pick('ammo', 163, 115);
  b.pick('ammo', 193, 116);
  b.pick('ammo', 170, 72);
  b.waysign('spray', 166, 92, N, { wall: '+x', text: 'CHERRY ST TRAM' });
  b.waysign('spray', 190, 92, N, { wall: '-x', text: 'CHERRY ST TRAM' });

  // ------------------------------------------------------------------
  // 9. Cherry Street Heritage Tram Stop (Crescendo 2) & Footbridge (x=148..186, z=48..67)
  // ------------------------------------------------------------------
  lay.zone('cherry_tram', {
    x: 148,
    z: 52,
    w: 39,
    d: 15,
    floor: F.CONCRETE,
    dressing: 'transit',
  });
  b.carve(142, 56, 147, 61, F.CONCRETE); // tram tunnel throat into Rail Underpass (total x=142..186? wait: keep 142..180 for z=56..61!)
  b.paint(160, 55, 180, 61, F.ASPHALT); // tram roadway band inside the paved transit plaza
  b.paint(148, 62, 186, 66, F.SIDEWALK);
  b.paint(148, 52, 186, 54, F.SIDEWALK);
  b.rail(142, 58, 186, 58);
  b.prop('bus', 148, 56, 12, 3, { color: CHERRY, look: 'tram' });
  b.prop('van', 177, 54, 3, 1, { look: 'van_kit', skin: 'police' });
  const tramLever = b.obj('lever', 161, 56, 'Power up the tram line (the bell is LOUD)');
  b.pick('medkit', 149, 64);
  b.pick('medkit', 150, 64);
  b.pick('ammo', 151, 65);
  b.pick('ammo', 152, 65);
  b.pick('ammo', 156, 65);
  b.pick('ammo', 157, 65);
  b.pick('launcher', 149, 65);
  b.pick('rattle', 150, 65);
  b.label('CHERRY ST TRAM STOP', 158, 63, 18, CHERRY ? PINK : CREAM);
  b.label('CHERRY STREET', 176, 60, 18, CREAM);
  b.waysign('board', 165, 64, N, { text: 'FOOTBRIDGE' });
  // Overhead Footbridge (lv1 perch for 90 s crescendo!)
  b.stairs(166, 63, 168, 65, '-z');
  b.stairs(166, 53, 168, 55, '+z');
  b.level(1);
  lay.elevatedDeck({
    id: 'tram_footbridge',
    lv: 1,
    x0: 165,
    z0: 56,
    x1: 169,
    z1: 62,
    floor: F.CONCRETE,
    openSides: ['west', 'east'],
    pillars: false,
    cover: false,
    lamps: true,
  });
  b.pick('ammo', 166, 57);
  b.pick('ammo', 168, 60);
  b.label('FOOTBRIDGE', 167, 58, 12, GOLD, N);
  b.label('TRAM FOOTBRIDGE', 167, 60, 10, CREAM, N);
  b.level(0);
  // Pie Lane alcove north of Cherry St (offset west of NW Alley so alleys don't align!) + Tier 3 Stepped Terrace
  b.carve(155, 44, 159, 51, F.CONCRETE);
  b.pick('ammo', 157, 46);
  polyBackdrop(160.2, 41.2, 178.5, 51.8, {
    height: 7.4,
    color: 0x4a3f8a,
    lit: 0.28,
    stepped: true,
    tag: 'ch1_cherry_tram_terrace',
  });
  for (const x of [152, 163, 174, 184]) b.lamp(x, 63);

  // ------------------------------------------------------------------
  // 10. Rail Underpass, Clocktower Corner (Tier 2 Hero!) & Curved Bell St (x=102..141, z=42..65)
  // ------------------------------------------------------------------
  lay.zone('underpass', {
    x: 128,
    z: 56,
    w: 14,
    d: 6,
    floor: F.ASPHALT,
    area: 'underpass',
    dressing: 'alley',
  });
  const underpass = b.door(141, 56, 141, 61, 'shutter', 'TRAM LINE GATE');
  b.label('RAIL UNDERPASS', 135, 59, 16, CREAM);
  b.waysign('spray', 136, 61, WEST, { wall: '+z', text: 'DINER' });

  // Clocktower Corner plaza (open curved square west of underpass, x=102..127, z=48..65 — strictly sealed from Diner Back Lot!)
  lay.zone('clocktower_corner', {
    x: 102,
    z: 48,
    w: 26,
    d: 18,
    floor: F.SIDEWALK,
    dressing: 'park',
  });
  b.deco('clocktower', 114, 56, { w: 1.6, d: 1.1, h: 12, color: 0x8a4a78 });
  b.label('CLOCKTOWER CORNER', 114, 60, 16, LAV);
  b.label('BELL ST', 99, 49, 14, CREAM);
  b.waysign('neon', 102, 42, WEST, { wall: '-z', text: 'DINER' });
  b.pick('ammo', 112, 49);
  b.pick('firebomb', 113, 49);
  // Off-critical-path story slipper trails shuffling NORTH toward the hills ("all shuffling the same way, north")!
  for (const [x, z] of [
    [114, 53],
    [114, 50],
    [114, 46],
    [114, 42],
  ])
    b.trail(x, z, N);
  b.carve(112, 38, 117, 47, F.SIDEWALK); // quiet dark northward dead-end hill vista
  // Tier 2 Concentric Round Corner Tower crowning the NE bend of Clocktower Corner
  b.carve(118, 44, 122, 47, F.SIDEWALK);
  polyBackdrop(117.8, 36.5, 127.8, 48.2, {
    height: 8.4,
    color: 0x6a3a78,
    lit: 0.34,
    round: { sw: true, r: 2.8 },
    awningColor: 0xffd43b,
    tag: 'ch1_clocktower_round_tower',
  });
  // Dark dead-end Tier 3 block terminating the northward hill vista ("dead ends dark", lit: 0.0!)
  polyBackdrop(109.2, 28.2, 118.2, 38.2, {
    height: 6.8,
    color: 0x2e2a54,
    lit: 0.0,
    stepped: true,
    tag: 'ch1_clocktower_dark_north',
  });
  for (const [x, z] of [
    [108, 56],
    [122, 56],
  ])
    b.lamp(x, z);

  // ------------------------------------------------------------------
  // 11. Kettle Corner Diner (Checkpoint 2 Safe Room) & Back Lot at Guard's Fence (x=76..99, z=42..65)
  // ------------------------------------------------------------------
  const diner = lay.zone('diner', {
    x: 76,
    z: 42,
    w: 20,
    d: 9,
    floor: F.TILES,
    area: 'diner',
    dressing: 'diner',
  });
  b.carve(96, 45, 99, 49, F.SIDEWALK); // entrance from curved Bell St
  b.prop('counter', 78, 43, 8, 1, { color: 0x5ff2e0 });
  lay.furnish(diner, 'diner', { lamps: false, applyStyle: false, seed: 73 });
  b.pick('ammo', 93, 44);
  b.label('KETTLE CORNER DINER', 86, 45, 18, TEAL);
  b.label('TAKE A PIE', 82, 48, 12, PINK);
  b.waysign('board', 94, 49, WEST, { text: 'SAFE ROOM' });
  b.lamp(86, 46);

  // Walk-in Pantry Safe Room (Checkpoint 2, x=79..86, z=52..57)
  lay.zone('diner_pantry', {
    x: 79,
    z: 52,
    w: 8,
    d: 6,
    floor: F.SAFE,
    area: 'diner',
    dressing: 'diner',
  });
  b.carve(82, 51, 83, 51, F.SAFE);
  const pantryEntry = b.door(82, 51, 83, 51, 'shutter', 'SAFE ROOM');
  b.carve(82, 58, 83, 58, F.CONCRETE);
  const dinerDoor = b.door(82, 58, 83, 58, 'shutter', 'DINER BACK DOOR');
  const pantrySwitch = b.obj('lever', 80, 57, 'Open the back door');
  for (const z of [53, 54, 55, 56]) b.pick('medkit', 80, z);
  b.pick('ammo', 83, 57);
  b.pick('ammo', 84, 57);
  b.pick('ammo', 85, 57);
  b.pick('machete', 84, 53);
  b.pick('armor', 81, 56);
  b.pick('shotgun', 85, 53);
  b.pick('smg', 85, 54);
  b.pick('rifle', 85, 55);
  b.pick('autoshotgun', 84, 54);
  b.pick('launcher', 84, 55);
  b.pick('magnum', 83, 53);
  b.label('SAFE ROOM', 83, 54.8, 18, RED);
  b.lamp(83, 55);

  // Diner Back Lot + Guard's Concertina-Wire Fence (Sightline #2 south into Depot Square! Sealed from Clocktower at x=99..101!)
  b.fill(99, 51, 101, 65);
  b.walls(99, 51, 101, 65, WALL.BUILDING, 6.4);
  lay.zone('diner_back_lot', {
    x: 76,
    z: 59,
    w: 23,
    d: 7,
    floor: F.CONCRETE,
    dressing: 'alley',
  });
  // Low see-through Guard concertina fence on grassy perimeter verge separating Diner Back Lot & Clocktower from Depot Square (z=66..67)!
  b.carve(78, 66, 127, 67, F.GRASS);
  for (let x = 78; x <= 125; x += 3) {
    b.prop('barrier', x, 66, Math.min(3, 128 - x), 1, { look: 'wire' });
  }
  b.waysign('board', 78, 62, WEST, { face: E, text: 'DETOUR', color: GUARD });
  b.lamp(86, 62);

  // ------------------------------------------------------------------
  // 12. Depot Square, Gerald's Guard Booth, Depot Gate & 18 m Depot Tower (x=89..127, z=68..83 — 78 m < 80 m!)
  // ------------------------------------------------------------------
  lay.zone('depot_square', {
    x: 89,
    z: 68,
    w: 39,
    d: 16,
    floor: F.CONCRETE,
    dressing: 'transit',
  });
  b.carve(90, 84, 95, 84, F.CONCRETE);
  const depotGate = b.door(90, 84, 95, 84, 'fence', 'DEPOT GATE');
  // Gerald's Guard Booth inside Depot Square
  b.carve(104, 74, 110, 80, F.INTERIOR);
  b.prop('desk', 107, 76, 1, 1, { look: 'desk_kit', skin: 'office' });
  const gateSwitch = b.obj('lever', 105, 76, 'Flip the depot gate switch');
  b.prop('van', 94, 75, 3, 1, { look: 'van_kit', skin: 'ambulance' });
  b.prop('truck', 114, 74, 4, 2, { color: GUARD });
  b.label('GATE', 92.5, 82, 16, GOLD);
  b.waysign('board', 93, 81, S, { face: N, text: 'EVAC' });
  b.waysign('board', 121, 75, WEST, { text: 'EVAC' });
  for (const [x, z] of [
    [92, 76],
    [107, 77],
    [120, 75],
  ])
    b.lamp(x, z);

  // 18 m Transit Depot Tower (x=114..119, z=86..91) — lit TRANSIT DEPOT lightboxes on all 4 faces!
  // Visible from Garage Roof Pier (lv2), Diner Back Lot / Clocktower, AND Freight Bridge (lv1)!
  b.fill(114, 86, 119, 91);
  b.walls(114, 86, 119, 91, WALL.BUILDING, 18.0);
  b.facadeStyle(114, 86, 119, 91, { color: 0x2f5f78, storeys: 4 });
  lightbox(116.5, 85.6, N, 'TRANSIT DEPOT', { w: 5, h: 1.5, y: 12.5, color: 0x5ff2e0 });
  lightbox(116.5, 92.4, S, 'TRANSIT DEPOT', { w: 5, h: 1.5, y: 12.5, color: 0x5ff2e0 });
  lightbox(120.4, 88.5, E, 'TRANSIT DEPOT', { w: 5, h: 1.5, y: 12.5, color: 0x5ff2e0 });
  lightbox(113.6, 88.5, WEST, 'TRANSIT DEPOT', { w: 5, h: 1.5, y: 12.5, color: 0x5ff2e0 });

  // ------------------------------------------------------------------
  // 13. Depot Maintenance Bay (Finale: Big Hold On), 3 Lanes & Shuttle No. 4 (x=82..118, z=85..106)
  // ------------------------------------------------------------------
  lay.zone('depot_bay', {
    x: 82,
    z: 85,
    w: 37,
    d: 22,
    floor: F.CONCRETE,
    area: 'garage',
    dressing: 'transit',
  });
  // Re-stamp the 18 m tower solid in NE corner of bay (x=114..119, z=86..91)
  b.fill(114, 86, 119, 91);
  b.walls(114, 86, 119, 91, WALL.BUILDING, 18.0);

  // Shuttle No. 4 (label at (98, 93) -> exact areas.ts bus shell rect [91..105] x [95..99]!)
  b.fill(91, 95, 105, 99);
  b.walls(91, 95, 105, 99, WALL.BUILDING, 3.8);
  b.carve(92, 96, 104, 98, F.INTERIOR);
  b.prop('bench', 92, 98, 8, 1, { color: 0x4fa3a0, look: 'busseats' });
  b.carve(101, 95, 102, 95, F.INTERIOR);
  const shuttleDoor = b.door(101, 95, 102, 95, 'shutter', 'SHUTTLE No.4');
  b.label('SHUTTLE No. 4', 98, 93, 18, TEAL);
  lightbox(91, 97, WEST, 'ST. MARIGOLD', { w: 2.2, h: 0.7, y: 2.5, color: 0x5ff2e0 });
  b.deco('canopy', 82, 93, { x1: 118, z1: 103, y: 5.6, color: 0x5ff2e0 });

  // Lane C: West Roller Door & West Depot Alley (x=74..78, z=76..108 — strictly sealed from Depot Square & Forecourt!)
  b.carve(74, 76, 78, 108, F.CONCRETE);
  b.carve(79, 95, 81, 98, F.CONCRETE);
  const bayDoor = b.door(81, 95, 81, 98, 'shutter', 'BAY ROLLER DOOR');
  b.prop('barrier', 86, 96, 1, 3, { look: 'sandbags' });

  // Lane B: East Freight Spur Tunnel through embankment from Mallow Junction (x=119..141, z=85..88)
  b.carve(119, 85, 141, 88, F.CONCRETE);
  const spurGate = b.door(119, 85, 119, 88, 'fence', 'FREIGHT SPUR GATE');

  // Guard Nest, Popcorn Gatling (covering Lanes A & B cleanly!), Supply Stand & Notes
  b.prop('barrier', 85, 90, 13, 1, { look: 'sandbags' });
  b.prop('barrier', 109, 86, 1, 5, { look: 'sandbags' });
  b.mount('minigun', 108, 95, '-z');
  const ignition = b.obj('terminal', 105, 97, 'Crank the shuttle ignition');
  b.prop('beacon', 116, 97, 1, 1, { look: 'siren' });
  b.note(
    110,
    96,
    'Guard duty log',
    'MALLOW BAY GUARD, POST 3, TRANSIT DEPOT. 3:10 Evac staging up. Siren wired to the shuttle bay. Gatling on the sandbags. 3:20 Sarge says rest your eyes, long night. 3:22 Everybody is resting their eyes. 3:2',
    'book',
  );
  for (const [x, z] of [
    [104, 94],
    [105, 94],
    [106, 94],
    [107, 94],
  ])
    b.pick('medkit', x, z);
  for (const [x, z] of [
    [104, 93],
    [106, 93],
    [107, 93],
  ])
    b.pick('ammo', x, z);
  b.pick('launcher', 104, 92);
  b.pick('firebomb', 105, 92);
  b.pick('rattle', 106, 92);
  b.pick('armor', 106, 97);
  b.prop('barrier', 91, 101, 3, 1, { look: 'sandbags' });
  b.pick('ammo', 84, 102);
  b.note(
    85,
    100,
    'Whiteboard',
    "NIGHT ROTA: Dispatch, Dot. Gate, Gerald. Shuttle 4 battery is moody, warm her up! Birthday card for Dot's girl Wren by the kettle. SIGN IT.",
    'whiteboard',
  );
  b.note(
    83,
    99,
    'Birthday card',
    'Happy birthday, Wren! Love from your mum and the whole night shift. (Signed: Dot, Gerald, and a very smudged thermos ring.)',
    'card',
  );
  b.label('TRANSIT DEPOT', 98, 88, 22, TEAL);
  b.label('MAINTENANCE BAY', 98, 104, 18, CREAM);
  // Depot south rooftop sign overlooking City Hall Square & Garage Roof Pier!
  b.fill(86, 108, 116, 113);
  b.walls(86, 108, 116, 113, WALL.BUILDING, 6.4);
  lightbox(101, 113.5, S, 'TRANSIT DEPOT', { w: 8, h: 1.8, y: 5.4, color: 0x5ff2e0 });
  for (const [x, z] of [
    [92, 92],
    [108, 92],
    [96, 103],
    [114, 102],
  ])
    b.lamp(x, z);

  // ------------------------------------------------------------------
  // 14. Kettle Lane (Dogleg), Butterwick Night Market & Food Court Boss Arena (x=48..75, z=16..65)
  // ------------------------------------------------------------------
  // Dogleg Kettle Lane leading West from Diner Back Lot into Night Market (east half z=61..65, west half z=57..60 -> < 70 m straight!)
  b.carve(64, 61, 75, 65, F.ASPHALT);
  b.carve(64, 57, 67, 65, F.ASPHALT);
  b.carve(48, 57, 67, 60, F.ASPHALT);
  b.prop('van', 68, 62, 3, 1, { look: 'van_kit', skin: 'delivery' });
  b.pick('ammo', 72, 64);
  b.waysign('board', 56, 58, N, { text: 'NIGHT MARKET' });

  // Butterwick Night Market (true serpentine lantern maze: alternating stall walls force S->E->N->W->N weave!)
  lay.zone('night_market', {
    x: 48,
    z: 32,
    w: 26,
    d: 25,
    floor: F.CONCRETE,
    area: 'none',
    dressing: 'alley',
  });
  const stall = (x: number, z: number, n: number, color: number) => {
    b.prop('counter', x, z, n, 1, { color });
    b.deco('awning', x + n / 2, z + 0.5, { w: n, d: 1, color });
  };
  stall(48, 52, 20, 0xff7ac8); // opens on east (x=68..73)
  stall(54, 45, 20, 0x5ff2e0); // opens on west (x=48..53)
  stall(48, 38, 20, 0xffd43b); // opens on east (x=68..73)
  stall(54, 33, 20, 0xff7ac8); // opens on west (x=48..53) into Food Court!
  for (const z of [53, 46, 39, 34]) b.deco('lanterns', 48.5, z, { x1: 73.5, z1: z, h: 3.4 });
  b.pick('medkit', 50, 46);
  b.pick('ammo', 71, 41);
  b.waysign('neon', 73, 53, N, { wall: '+x' });
  b.waysign('neon', 48, 46, N, { wall: '-x' });
  b.waysign('neon', 73, 41, N, { wall: '+x', text: 'FOOD COURT' });
  b.label('NIGHT MARKET', 60, 55, 22, GOLD);
  for (const [x, z] of [
    [54, 48],
    [66, 42],
    [56, 36],
  ])
    b.lamp(x, z);

  // Market Office alcove (east of Food Court entrance, x=68..74, z=28..32)
  b.carve(68, 28, 74, 32, F.INTERIOR);
  b.prop('desk', 71, 30, 2, 1, { look: 'desk_kit', skin: 'executive' });
  b.pick('deagle', 68, 31);
  b.pick('ammo', 69, 31);
  b.pick('firebomb', 70, 31);
  b.note(
    73,
    31,
    'Market office chalkboard',
    'SWEET DREAMS NIGHT! Stalls shut at 2:45 so everyone is tucked up by 3. Free Snoozle sleep mask with every jar of honey. Lights OFF, Bert.',
    'whiteboard',
  );

  // Food Court Boss Arena (Midnight Snacker! Wide room x=48..67, z=16..31 with 4 pillar posts!)
  lay.zone('food_court', {
    x: 48,
    z: 19,
    w: 20,
    d: 13,
    floor: F.TILES,
    area: 'diner',
    dressing: 'diner',
  });
  // 4 sturdy pillars ("Get behind a post. Not a counter, a post.")
  for (const [px, pz] of [
    [52, 22],
    [62, 22],
    [52, 28],
    [62, 28],
  ])
    b.prop('pillar', px, pz, 1, 1);
  b.pick('medkit', 66, 30);
  b.pick('ammo', 64, 30);
  lightbox(57.5, 19.3, S, 'FOOD COURT', { w: 6, h: 1.4, y: 3.1, color: 0xffd43b });
  b.waysign('neon', 55, 19, E, { wall: '-z', text: 'LANTERN CANAL' });
  b.lamp(57, 25);

  // ------------------------------------------------------------------
  // 15. Curved Lantern Canal, Dogleg Towpath Arch, Gumdrop St & Snoozle Sleep Shop (x=48..209, z=6..34)
  // ------------------------------------------------------------------
  // Picturesque dogleg water canal: west basin z=6..12, mid-canal bends south to z=12..18, east basin z=6..12
  b.carve(48, 6, 87, 12, F.WATER);
  b.carve(86, 12, 127, 18, F.WATER);
  b.carve(128, 6, 221, 12, F.WATER);
  for (const [bx, bz] of [
    [62, 8],
    [102, 14],
    [158, 8],
  ])
    b.prop('barge', bx, bz, 8, 2, { color: 0x5c4a72 });
  // Staggered towpath following the canal bend (west leg 76 m, mid leg 78 m, arch leg 48 m — zero straight runs >= 80 m!)
  lay.zone('lantern_canal_w', {
    x: 48,
    z: 13,
    w: 38,
    d: 5,
    floor: F.CONCRETE,
    dressing: 'park',
  });
  b.carve(82, 18, 84, 23, F.CONCRETE); // south bend down into mid towpath
  lay.zone('lantern_canal_mid', {
    x: 84,
    z: 19,
    w: 37,
    d: 5,
    floor: F.CONCRETE,
    dressing: 'park',
  });
  b.carve(119, 14, 122, 18, F.CONCRETE); // north bend up into Towpath Arch!
  b.carve(123, 14, 125, 17, F.CONCRETE);
  b.carve(56, 18, 60, 18, F.CONCRETE); // exit north out of Food Court onto Lantern Canal towpath
  b.prop('van', 74, 15, 3, 1, { look: 'van_kit', skin: 'dreamwell' });
  b.pick('ammo', 92, 22);
  b.pick('ammo', 80, 17);
  b.pick('rifle', 88, 20);
  b.pick('medkit', 52, 14);
  b.deco('critters', 64.8, 12.5, { text: 'duck' });
  b.deco('critters', 100.8, 18.5, { text: 'duck' });
  for (const x of [54, 66, 76]) {
    b.deco('lanterns', x, 13.5, { x1: x + 9, z1: 13.5, h: 3.2 });
    b.lamp(x + 4, 15.5);
  }
  for (const x of [88, 100, 112]) {
    b.deco('lanterns', x, 19.5, { x1: x + 10, z1: 19.5, h: 3.2 });
    b.lamp(x + 5, 21.5);
  }
  b.label('LANTERN CANAL', 68, 15.5, 22, GOLD);
  // Sleepwalker slipper trail east along the dogleg Lantern Canal
  for (let x = 56; x <= 82; x += 8) b.trail(x, 15.5, E);
  b.trail(84, 18.5, S);
  for (let x = 88; x <= 120; x += 8) b.trail(x, 21.5, E);

  // Dark 3-wide Towpath Arch under Railway Embankment (x=126..145, z=14..17 — steps smoothly down into Gumdrop St z=18..23!)
  lay.zone('towpath_arch', {
    x: 126,
    z: 14,
    w: 16,
    d: 4,
    floor: F.CONCRETE,
    area: 'underpass',
    dressing: 'alley',
  });

  // Curved Gumdrop Street (Dual-Grid S-bend r=3 -> r=2 -> r=3 -> r=4 Promenade: max straight < 72 m!)
  b.carve(142, 14, 145, 22, F.CONCRETE); // connects Towpath Arch cleanly into Gumdrop St
  b.label('GUMDROP ST', 166, 20.5, 18, CREAM);
  // Tier 3 Canalfront Boathouse Terrace between Lantern Canal and Gumdrop St (proud 0.2t over both grid walls!)
  polyBackdrop(148.2, 12.8, 167.2, 18.2, {
    height: 5.4,
    color: 0x3d3577,
    lit: 0.24,
    stepped: true,
    tag: 'ch1_gumdrop_canal_boathouse',
  });
  // Tier 2 waterfront Round Corner Tower hugging Gumdrop St SE curve (open promenade plaza along East edge!)
  b.carve(199, 24, 203, 29, F.SIDEWALK);
  b.carve(204, 30, 209, 34, F.SIDEWALK);
  polyBackdrop(192.2, 23.8, 204.2, 34.8, {
    height: 8.4,
    color: 0x2f5f78,
    lit: 0.34,
    round: { ne: true, se: true, r: 2.8 },
    awningColor: 0x5ff2e0,
    tag: 'ch1_gumdrop_waterfront_tower',
  });

  // Snoozle Sleep Shop (walk-through shop south of Gumdrop St, x=156..178, z=25..32)
  const sleepShop = lay.zone('sleep_shop', {
    x: 156,
    z: 25,
    w: 23,
    d: 8,
    floor: F.INTERIOR,
    area: 'boardwalk_shop',
    dressing: 'retail',
  });
  b.carve(159, 24, 161, 24, F.INTERIOR); // west entry off Gumdrop St
  b.carve(174, 24, 176, 24, F.INTERIOR); // east exit back to Gumdrop St
  b.prop('van', 166, 18, 1, 3, { rot: N, look: 'van_kit', skin: 'dreamwell' });
  b.prop('barrier', 166, 21, 1, 3); // full roadblock routing squad through Snoozle Sleep Shop!
  for (const [x, rot] of [
    [166.35, WEST],
    [167.65, E],
  ])
    b.deco('sign', x, 20.3, {
      rot,
      y: 1.5,
      w: 2.5,
      h: 1.2,
      text: 'DREAMWELL',
      color: 0xffffff,
      color2: 0x8f61bd,
    });
  b.prop('shelf', 157, 31, 6, 1, { color: 0xffc9de });
  b.prop('shelf', 166, 31, 6, 1, { color: 0xffc9de });
  b.prop('counter', 173, 28, 1, 2, { color: 0xb784e0 });
  lay.furnish(sleepShop, 'retail', { applyStyle: false, lamps: false, seed: 127 });
  b.pick('ammo', 161, 30);
  b.pick('medkit', 169, 30);
  b.pick('firebomb', 177, 31);
  b.note(
    172,
    27,
    'Staff memo',
    'SWEET DREAMS NIGHT PROMO: every customer gets a free spritz from the Hush tester! New tester stock came in a crate marked HX-9. Same thing, only stronger. Mgmt.',
  );
  b.label('SNOOZLE SLEEP SHOP', 167, 28.6, 14, PINK, E);
  b.label('SNOOZLE PLUSH', 160, 30.2, 10, CREAM, E);
  b.lamp(162, 29.5);
  b.lamp(172, 29.5);
  b.waysign('neon', 157, 23, E, { wall: '+z' });
  b.waysign('board', 177, 22, E, { text: 'RIVER' });
  b.nightlight(156, 26, '+x'); // Trap: Sleep shop nightlight

  // ------------------------------------------------------------------
  // 16. The River: Bayfront Promenade, Pier, Taffy Shop, Dispatch Tower & Night Ferry Terminal
  // ------------------------------------------------------------------
  // Clean waterfront shoreline carving (Dual-Grid riverfront clipped cleanly against F.WATER!)
  b.carve(222, 0, 233, 107, F.WATER);
  b.carve(196, 108, 238, 178, F.WATER);
  b.carve(190, 126, 195, 178, F.WATER);
  // Dark far-bank industrial skyline + Dot's blinking 16 m Dispatch Tower!
  b.walls(234, 0, 239, 107, WALL.BUILDING, 8.4);
  b.facadeStyle(234, 0, 239, 107, { color: 0x262246, roof: 0x1e1b38, plain: true, storeys: 2 });
  b.deco('clocktower', 236.5, 44.5, { w: 2, h: 16, color: 0xe8e3f0, text: 'DISPATCH' });

  lay.zone('promenade', {
    x: 210,
    z: 20,
    w: 12,
    d: 53,
    floor: F.SIDEWALK,
    dressing: 'park',
  });
  b.paint(219, 22, 221, 72, F.CONCRETE);
  for (const [x, z] of [
    [218, 28],
    [218, 45],
    [218, 62],
  ])
    b.prop('tree', x, z);
  b.prop('bench', 216, 30, 1, 2);
  b.prop('bench', 216, 54, 1, 2);
  b.prop('dumpster', 210, 50);
  b.prop('dumpster', 210, 51);
  b.label('BAYFRONT PROMENADE', 215.5, 34, 18, CREAM, N);
  for (const z of [28, 38, 48, 58, 68]) b.lamp(220.4, z);
  b.waysign('board', 214, 28, S, { text: 'FERRY' });
  b.density(210, 20, 221, 72, 1.3);

  // River Pier overlooking Dot's Dispatch Tower
  lay.zone('river_pier', { x: 222, z: 45, w: 8, d: 3, floor: F.CONCRETE });
  b.pick('ammo', 229, 46);
  b.pick('rattle', 229, 45);
  b.label('DISPATCH TOWER', 226, 46, 12, RED, E);
  b.lamp(228.5, 47.4);

  // Saltwater Taffy Shop off Bayfront Promenade
  const taffyShop = lay.zone('taffy_shop', {
    x: 200,
    z: 36,
    w: 8,
    d: 8,
    floor: F.TILES,
    area: 'boardwalk_shop',
    dressing: 'retail',
  });
  b.carve(208, 39, 209, 41, F.TILES);
  b.prop('counter', 201, 37, 1, 5, { color: 0xff8fab });
  b.prop('shelf', 207, 36, 1, 2);
  lay.furnish(taffyShop, 'retail', { applyStyle: false, lamps: false, seed: 139 });
  b.pick('medkit', 203, 42);
  b.pick('armor', 204, 37);
  b.pick('cocoa', 206, 43);
  b.label('SALTWATER TAFFY', 204, 40, 12, PINK, WEST);
  b.lamp(204, 39.5);

  // Night Ferry Terminal (x=198..221, z=74..85)
  const ferryTerminal = lay.zone('ferry_terminal', {
    x: 198,
    z: 74,
    w: 24,
    d: 12,
    floor: F.TILES,
    area: 'industrial',
    dressing: 'transit',
  });
  b.carve(214, 73, 219, 73, F.TILES);
  b.carve(199, 86, 201, 86, F.CONCRETE);
  const freightStairs = b.door(199, 86, 201, 86, 'shutter', 'FREIGHT STAIRS');
  b.prop('counter', 201, 75, 1, 6, { color: 0x2f5f78 });
  const ferrySwitch = b.obj('terminal', 198, 75, 'Open the freight stairs (ALARMED!)');
  lay.furnish(ferryTerminal, 'transit_hall', { applyStyle: false, lamps: false, seed: 151 });
  b.prop('barge', 222, 75, 2, 10, { color: 0xf4f0f8 }); // moored white Night Ferry
  b.note(
    199,
    78,
    "Ferry master's note",
    "Last sailing 11:40. Moored her and turned in early for Sweet Dreams Night. The freight stairs switch is in the ticket office. It's alarmed, so DON'T. Hal",
  );
  b.pick('medkit', 199, 84);
  b.pick('medkit', 200, 84);
  b.pick('ammo', 198, 83);
  b.pick('ammo', 198, 84);
  b.pick('firebomb', 200, 83);
  b.label('NIGHT FERRY TERMINAL', 214, 76.5, 16, TEAL, N);
  lightbox(221.4, 79.5, WEST, 'NO SAILINGS', {
    w: 2,
    h: 0.8,
    y: 0.5,
    color: 0xffffff,
    color2: 0xe03131,
  });
  for (const [x, z] of [
    [216.5, 72.4],
    [208, 80.5],
    [216, 80.5],
    [199.5, 77.5],
  ])
    b.lamp(x, z);
  b.waysign('neon', 210, 72, S, { wall: '-x' });

  // ------------------------------------------------------------------
  // 17. Siding Yard, Wharf Halt (lv1 Terminal Roof) & Freight Bridge WEST over Library Row (lv1)
  // ------------------------------------------------------------------
  lay.zone('siding_yard', {
    x: 198,
    z: 87,
    w: 20,
    d: 14,
    floor: F.CONCRETE,
    dressing: 'garage',
  });
  b.fill(208, 87, 208, 89);
  b.fill(211, 87, 211, 89);
  b.stairs(209, 87, 210, 89, '-z');
  b.prop('container', 198, 91, 6, 2, { color: 0x2a7470 });
  b.prop('container', 204, 91, 6, 2, { color: 0x354a7a });
  b.prop('container', 209, 96, 6, 2, { color: 0x6a3a78 });
  b.prop('crate', 216, 99);
  b.prop('barrel', 214, 90);
  b.prop('barrel', 199, 95);
  b.rail(198, 94.5, 218, 94.5);
  b.label('UP TO WHARF HALT', 209.5, 91, 10, GOLD, N);
  b.lamp(209.5, 90.4);
  b.lamp(215, 87.4);
  b.waysign('spray', 202, 87, E, { wall: '-z', text: 'FREIGHT STAIRS' });
  b.density(198, 87, 217, 100, 0.6);

  // Elevated Wharf Halt (lv1) & Freight Bridge flying WEST over staggered Library Row alleys (z=84..86)!
  for (const [x0, x1] of [
    [159, 167],
    [173, 181],
    [187, 195],
  ]) {
    b.walls(x0, 83, x1, 83, WALL.BUILDING, STOREY + PARAPET);
  }
  for (const [x0, x1] of [
    [159, 161],
    [195, 196],
  ]) {
    b.walls(x0, 87, x1, 87, WALL.BUILDING, STOREY + PARAPET);
  }
  lay.elevatedDeck({
    id: 'wharf_halt',
    lv: 1,
    x0: 196,
    z0: 74,
    x1: 212,
    z1: 86,
    floor: F.CONCRETE,
    openSides: ['west'],
    pillars: false,
    cover: false,
    lamps: false,
  });
  lay.elevatedDeck({
    id: 'freight_bridge',
    lv: 1,
    x0: 158,
    z0: 84,
    x1: 195,
    z1: 86,
    floor: F.CONCRETE,
    openSides: ['west', 'east'],
    pillars: false,
    cover: false,
    lamps: false,
  });
  b.level(1);
  for (const [x0, x1] of [
    [158, 162],
    [167, 176],
    [181, 190],
    [194, 196],
  ])
    for (const z of [83.5, 87.5]) b.deco('truss', x0, z, { x1, z1: z, y: PARAPET, h: 1.5 });
  b.prop('hopper', 203, 79, 8, 2, { color: 0x8a4a78 });
  b.prop('bench', 197, 76, 2, 1);
  b.prop('bench', 197, 84, 2, 1);
  b.prop('crate', 184, 84);
  b.prop('crate', 170, 86);
  b.pick('ammo', 198, 85);
  b.pick('ammo', 182, 86);
  b.pick('medkit', 211, 75);
  b.label('WHARF HALT', 204, 83.2, 18, CREAM, N);
  b.label('FREIGHT LINE', 186, 85.3, 14, GOLD, WEST);
  b.rail(158, 85.5, 213, 85.5);
  for (const [x, z] of [
    [204, 74.6],
    [198, 86.4],
    [186, 83.6],
    [174, 87.4],
    [163, 83.6],
  ])
    b.lamp(x, z);
  b.waysign('spray', 196, 76, S, { wall: '-x', text: 'JUNCTION' });
  b.density(158, 74, 212, 86, 0.5);
  b.level(0);

  // ------------------------------------------------------------------
  // 18. Mallow Junction Freight Yard (Dark Industrial, z=68..106 — 78 m < 80 m, strictly sealed from City Hall Sq!) & Signal Box (CP3)
  // ------------------------------------------------------------------
  lay.zone('mallow_junction', {
    x: 142,
    z: 68,
    w: 17,
    d: 39,
    floor: F.CONCRETE,
    dressing: 'garage',
  });
  // Dark unlit industrial warehouse backdrop framing Mallow Junction ("industrial dark", lit: 0.0, plain: true!)
  polyBackdrop(143.2, 108.2, 158.2, 118.2, {
    height: 10.5,
    color: 0x2a2748,
    lit: 0.0,
    plain: true,
    tag: 'ch1_mallow_dark_warehouse',
  });
  b.fill(155, 83, 158, 83);
  b.fill(155, 87, 158, 87);
  b.stairs(155, 84, 158, 86, '+x'); // stairs down from Freight Bridge west end!
  // Stalled freight train splitting the dark yard (continuous cars force squad round the south tail!)
  for (const [z, k] of [
    [68, 0],
    [76, 1],
    [84, 0],
    [92, 1],
  ] as const)
    b.prop(k ? 'tank' : 'hopper', 149, z, 2, 8, {
      color: k ? 0x8a8a99 : [0xc8324b, 0x2a7470, 0x6a3a78][z % 3],
    });
  b.prop('tank', 145, 74, 2, 6, { color: 0x8a8a99 });
  b.prop('tank', 145, 92, 2, 6, { color: 0x8a8a99 });
  b.rail(150, 68, 150, 107);
  b.prop('crate', 156, 97);
  b.prop('pallet', 154, 102);
  b.prop('crate', 143, 104);
  b.prop('barrel', 153, 89);
  b.prop('desk', 154, 69, 2, 1, { look: 'desk_kit', skin: 'office' });
  b.pick('medkit', 157, 69);
  b.pick('ammo', 157, 70);
  b.pick('machete', 152, 69);
  b.label('MALLOW JUNCTION', 153, 104, 18, CREAM, WEST);
  for (const [x, z] of [
    [154, 88.4],
    [150, 105.6],
    [142.4, 74],
    [154, 68.4],
  ])
    b.lamp(x, z);
  b.waysign('spray', 158, 89, S, { wall: '+x', text: 'SIGNAL BOX' });
  b.waysign('spray', 150, 106, WEST, { wall: '+z', text: 'SIGNAL BOX' });
  b.waysign('spray', 142, 95, N, { wall: '-x', text: 'SIGNAL BOX' });

  // Signal Box Safe Room embedded in the railway embankment (Checkpoint 3, x=130..140, z=72..80)
  lay.zone('signal_box', {
    x: 130,
    z: 72,
    w: 11,
    d: 9,
    floor: F.SAFE,
    area: 'industrial',
    dressing: 'transit',
  });
  b.carve(141, 75, 141, 76, F.SAFE);
  const boxEntry = b.door(141, 75, 141, 76, 'shutter', 'SAFE ROOM');
  b.carve(128, 75, 128, 77, F.CONCRETE);
  const boxDoor = b.door(129, 75, 129, 77, 'shutter', 'SIGNAL BOX DOOR');
  const boxLever = b.obj('lever', 130, 79, 'Open the depot-side door');
  b.prop('counter', 132, 72, 6, 1, { color: 0x8a8a99, look: 'leverframe' });
  for (const x of [131, 133, 135, 137]) b.pick('medkit', x, 80);
  b.pick('ammo', 139, 80);
  b.pick('ammo', 130, 76);
  b.pick('ammo', 140, 80);
  b.pick('rifle', 130, 74);
  b.pick('autoshotgun', 132, 74);
  b.pick('shotgun', 138, 74);
  b.pick('smg', 140, 73);
  b.pick('launcher', 132, 78);
  b.pick('deagle', 138, 78);
  b.pick('armor', 139, 72);
  b.pick('firebomb', 130, 72);
  b.pick('rattle', 140, 78);
  b.label('SAFE ROOM', 135.5, 76.6, 22, RED);
  b.label('SIGNAL BOX', 135.5, 78.4, 12, CREAM);
  b.label('SIGNAL BOX', 145, 75.5, 14, GOLD, WEST);
  b.lamp(135.5, 76);
  b.waysign('spray', 128, 77, WEST, { wall: '+z', text: 'DEPOT' });

  // ==================================================================
  // LAYER 3: QUEST (ALL 24 STEPS VERBATIM FROM docs/ch1-contract.md)
  // ==================================================================
  b.start([
    [8.5, 10.5],
    [9.5, 11.5],
    [11.5, 10.5],
    [12.5, 11.5],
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
    { x0: 21, z0: 42, x1: 31, z1: 47 },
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
    { x0: 36, z0: 64, x1: 49, z1: 71 },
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
    { x0: 80, z0: 133, x1: 88, z1: 140, lv: 2 },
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
    { x0: 164, z0: 127, x1: 182, z1: 134 },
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
  b.collect('fuse', {
    objective: 'Find fuses for the old tram',
    at: [178.5, 98.5],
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
    { x0: 100, z0: 48, x1: 127, z1: 65 },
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
    { x0: 79, z0: 52, x1: 86, z1: 57 },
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
  b.reach(
    { x0: 60, z0: 32, x1: 72, z1: 37 },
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
  b.reach(
    { x0: 54, z0: 19, x1: 60, z1: 23 },
    {
      objective: 'Get through the food court',
      boss: 'snacker',
      bossAt: [57.5, 25.5],
      radio: [
        ['Dot', "Sweet pea, something's raiding the food stalls. Something big, and still hungry."],
        ['Pip', "He's hugging a FRIDGE DOOR. That's the Fridge Raider. I don't make the rules."],
        ['Nori', 'When its belly puffs up, it inhales. Get behind a post. Not a counter, a post.'],
        ['Mochi', 'If it eats somebody, shoot the glowing belly! Returned to sender!'],
      ],
    },
  );
  b.reach(
    { x0: 142, z0: 14, x1: 148, z1: 22 },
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
    { x0: 210, z0: 34, x1: 221, z1: 48 },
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
    { x0: 150, z0: 82, x1: 155, z1: 90 },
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
    { x0: 130, z0: 72, x1: 140, z1: 80 },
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
    { x0: 94, z0: 70, x1: 110, z1: 82 },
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
    at: [105.5, 97.5],
    lanes: {
      A: [
        { x0: 89, z0: 68, x1: 127, z1: 77 },
        { x0: 128, z0: 75, x1: 128, z1: 77 },
      ],
      B: [
        { x0: 126, z0: 85, x1: 141, z1: 88 },
        { x0: 142, z0: 80, x1: 150, z1: 96 },
      ],
      C: [{ x0: 74, z0: 76, x1: 78, z1: 108 }],
    },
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
    { x0: 92, z0: 96, x1: 104, z1: 98 },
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
  // 19. Burst Rooms (9 candidates + 27 fake doors along the brand-new route!)
  // ------------------------------------------------------------------
  const R = (x0: number, z0: number, x1: number, z1: number) => ({ x0, z0, x1, z1 });
  // 1) East of Marshmallow Ave N
  b.burstRoom(R(31, 11, 35, 15), R(30, 12, 30, 13), '-x', { trigger: 'behind', size: 16 });
  b.fakeDoor(30, 7, 30, 8, '-x');
  b.fakeDoor(42, 31, 42, 32, '-x');
  b.fakeDoor(30, 44, 30, 45, '-x');
  // 2) West flank of City Hall Square (south of Stair Tower vestibule x=95!)
  b.burstRoom(R(90, 151, 94, 155), R(95, 152, 95, 153), '+x', { trigger: 'behind', size: 16 });
  b.fakeDoor(95, 122, 95, 123, '+x');
  b.fakeDoor(95, 128, 95, 129, '+x');
  b.fakeDoor(95, 134, 95, 135, '+x');
  // 3) Library Row NE Alley (staggered northern leg x=182..186)
  b.burstRoom(R(188, 70, 192, 74), R(187, 71, 187, 72), '-x', { trigger: 'behind', size: 16 });
  b.fakeDoor(187, 76, 187, 77, '-x');
  b.fakeDoor(187, 80, 187, 81, '-x');
  b.fakeDoor(167, 79, 167, 80, '+x');
  // 4) Clocktower Corner North (solid wall z=41 facing Bell St z=42..47 & east wall x=128!)
  b.burstRoom(R(102, 36, 106, 40), R(103, 41, 104, 41), '+z', { trigger: 'fuse', size: 12 });
  b.fakeDoor(99, 41, 100, 41, '+z');
  b.fakeDoor(108, 41, 109, 41, '+z');
  b.fakeDoor(128, 50, 128, 51, '-x');
  // 5) Butterwick Night Market West (strictly sealed south of r=6 z=36..41 and north of Circle Tower z=49.5!)
  b.burstRoom(R(42, 43, 46, 47), R(47, 44, 47, 45), '+x', {
    trigger: 'fuse',
    size: 12,
    special: 'leaper',
  });
  b.fakeDoor(47, 35, 47, 36, '+x');
  b.fakeDoor(47, 48, 47, 49, '+x');
  b.fakeDoor(47, 53, 47, 54, '+x');
  // 6) Lantern Canal Mid South Bank (z=24 wall facing bent mid-towpath z=19..23!)
  b.burstRoom(R(96, 25, 100, 29), R(98, 24, 99, 24), '-z', { trigger: 'behind', size: 16 });
  b.fakeDoor(89, 24, 90, 24, '-z');
  b.fakeDoor(104, 24, 105, 24, '-z');
  b.fakeDoor(112, 24, 113, 24, '-z');
  // 7) Gumdrop Street South (flush on Gumdrop r=2 south curb z=18, facing open street z=17!)
  b.burstRoom(R(181, 19, 185, 23), R(182, 18, 183, 18), '-z', {
    trigger: 'either',
    size: 16,
    special: 'charger',
  });
  b.fakeDoor(187, 18, 188, 18, '-z');
  b.fakeDoor(152, 24, 153, 24, '-z');
  b.fakeDoor(147, 24, 148, 24, '-z');
  // 8) Bayfront Promenade West
  b.burstRoom(R(204, 52, 208, 56), R(209, 53, 209, 54), '+x', {
    trigger: 'fuse',
    size: 12,
    special: 'leaper',
  });
  b.fakeDoor(209, 60, 209, 61, '+x');
  b.fakeDoor(209, 46, 209, 47, '+x');
  b.fakeDoor(209, 65, 209, 66, '+x');
  // 9) Mallow Junction Embankment side
  b.burstRoom(R(136, 98, 140, 102), R(141, 99, 141, 100), '+x', {
    trigger: 'behind',
    size: 16,
    special: 'charger',
  });
  b.fakeDoor(141, 90, 141, 91, '+x');
  b.fakeDoor(141, 103, 141, 104, '+x');
  b.fakeDoor(159, 92, 159, 93, '-x');

  return b.done({
    id: META.id,
    title: META.title,
    subtitle: META.subtitle,
    intro: INTRO,
    theme: THEME,
  });
}
