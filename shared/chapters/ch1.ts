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
// Sightlines to the 19 m Transit Depot Tower at (115..121, 92..98) (fogFar = 92 m):
//   1. Garage Roof Viewpoint Pier (lv2, x=79..88, z=132..141) -> City Hall 12 fog machines & SWEET DREAMS NIGHT banner
//      (east over 4.2 m civic arcade) + Depot South Sign (45 m) & 19 m Depot Tower (86 m, north over 4.2 m roofs).
//   2. Diner Back Lot (x=76..98, z=59..65) & Depot Square (x=89..127, z=68..83) -> through low Guard fence (z=66 & z=84)
//      directly to Maintenance Bay & 19 m Depot Tower (37–74 m).
//   3. Freight Bridge west end (lv1, x=158..195, z=84..86) -> 19 m Depot Tower over low roofs & embankment (71–77 m),
//      plus panoramic callback down over Library Row alleys, Lather Laundry & rooftop pigeon loft!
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

  /** Stamp a clean solid exterior PolyBuilding backdrop block (with rich arch styles, shopfronts, balconies, pilasters & signs!). */
  const polyBackdrop = (
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    opts: {
      height?: number;
      color?: number;
      roofColor?: number;
      roofKind?: 'flat' | 'turret' | 'stepped' | 'mansard' | 'art_deco' | 'gable';
      stepHeight?: number;
      stepInset?: number;
      lit?: number;
      plain?: boolean;
      stepped?: boolean;
      round?: { nw?: boolean; ne?: boolean; sw?: boolean; se?: boolean; r?: number };
      awningColor?: number;
      shopfront?: boolean | { color?: number; awningColor?: number; depth?: number };
      balconies?: boolean;
      pilasters?: boolean;
      rooftopSign?: {
        text?: string;
        color?: number;
        accent?: number;
        height?: number;
        face?: 'n' | 's' | 'e' | 'w' | number;
        doubleSided?: boolean;
        faces?: readonly ('n' | 's' | 'e' | 'w')[];
      };
      autoCarve?: boolean;
      tag?: string;
    } = {},
  ) => {
    const h = opts.height ?? 8.4;
    const col = opts.color ?? 0x3d3577;
    // Match underlying grid wallH to the rendered PolyBuilding roof height so PVS never over-occludes above low poly buildings!
    b.walls(Math.floor(x0), Math.floor(z0), Math.ceil(x1) - 1, Math.ceil(z1) - 1, WALL.BUILDING, h);
    if (opts.round) {
      b.polyBuilding(
        buildRoundCornerPoly(x0, z0, x1, z1, opts.round, {
          arcRadius: opts.round.r ?? 3.0,
          arcSegs: 6,
          height: h,
          color: col,
          roofKind: opts.roofKind,
          roofColor: opts.roofColor ?? 0x312c52,
          awningColor: opts.awningColor ?? 0xd96b43,
          turret: !opts.roofKind || opts.roofKind === 'turret',
          shopfront: opts.shopfront,
          balconies: opts.balconies,
          pilasters: opts.pilasters,
          rooftopSign: opts.rooftopSign,
          autoCarve: opts.autoCarve,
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
        roofKind: opts.roofKind ?? (opts.stepped ? 'stepped' : 'flat'),
        roofColor: opts.roofColor ?? 0x353152,
        stepHeight: opts.stepHeight ?? 2.0,
        stepInset: opts.stepInset ?? 0.75,
        shopfront: opts.shopfront,
        balconies: opts.balconies,
        pilasters: opts.pilasters,
        rooftopSign: opts.rooftopSign,
        autoCarve: opts.autoCarve,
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
    autoCrosswalks: true,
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
  // LAYER 1: 6 DISTINCT DOWNTOWN NEIGHBORHOOD PALETTES, VARIED SKYLINE HEIGHTS & TIERS 1–3
  // Zero global monochrome blanket: each district gets its own architectural material palette &
  // deliberate 1–4 storey height hierarchy so every sightline, landmark, and turn reads distinctly!
  // ==================================================================
  // District 1: Warm Plum & Terracotta Uptown (Marshmallow Ave, Circle, Tony's Pizza, Crust Alley)
  b.facadeStyle(0, 6, 29, 105, { color: 0x5c3c6e, roof: 0x362244, storeys: 3 });
  b.facadeStyle(30, 6, 75, 101, { color: 0x7a435a, roof: 0x452436, storeys: 3 });
  b.facadeStyle(0, 102, 85, 179, { color: 0x464e72, roof: 0x2d324c, storeys: 3 });
  // District 2: Neoclassical Cream Limestone Civic Core (City Hall, Civic Arcade, Council Lane, Library)
  b.facadeStyle(86, 114, 159, 179, {
    color: 0x8e86a8,
    roof: 0x4e4866,
    storeys: 2,
    pilasters: true,
  });
  b.facadeStyle(160, 125, 195, 179, {
    color: 0x9e8c82,
    roof: 0x524640,
    storeys: 3,
    pilasters: true,
  });
  // District 3: Gritty Brick Back-Alleys & Vintage Cherry St Transit (Library Row, Lather Laundry, Cherry St)
  b.facadeStyle(159, 66, 197, 124, { color: 0x76424a, roof: 0x3a242c, storeys: 2 });
  b.facadeStyle(142, 35, 197, 65, { color: 0x784358, roof: 0x3f2534, storeys: 3 });
  // District 4: Heritage Clocktower & Retro Chrome Diner (Clocktower Corner, Bell St, Kettle Corner)
  b.facadeStyle(76, 30, 127, 67, { color: 0x6b4a78, roof: 0x3c2948, storeys: 2 });
  // District 5: Warm Lantern Night Market & Canalfront Townhouses (Night Market, Food Court, Lantern Canal)
  b.facadeStyle(36, 0, 127, 34, { color: 0x6e3a58, roof: 0x3d2236, storeys: 2 });
  // District 6: Coastal Lavender Retail, Maritime Ferry & Industrial Rail Yard (Gumdrop, River, Mallow Jct, Depot)
  b.facadeStyle(128, 0, 233, 35, { color: 0x5c488a, roof: 0x342a52, storeys: 2 });
  b.facadeStyle(198, 36, 233, 124, { color: 0x3b6682, roof: 0x243f52, storeys: 2 });
  b.facadeStyle(76, 68, 158, 113, { color: 0x38344e, roof: 0x242236, storeys: 2 });
  // Varied skyline heights on outer horizon blocks (3–4 storeys so city never reads as flat 2-storey pancakes)
  b.walls(0, 0, 12, 179, WALL.BUILDING, 12.6);
  b.walls(13, 152, 85, 179, WALL.BUILDING, 10.5);
  b.walls(140, 158, 189, 179, WALL.BUILDING, 12.6);

  // --- West of Marshmallow Avenue (x=1..17): Coherent Tiers 1–3 Night-City Streetscape ---
  // Tier 2 Round Corner Tower framing inner West pocket of Marshmallow Ave S-bend (respects Dual-Grid 1t sidewalk at x=29, z=24, z=35!)
  b.fill(13, 25, 28, 34);
  b.walls(13, 25, 28, 34, WALL.BUILDING, 10.5);
  polyBackdrop(13, 25, 29, 35, {
    height: 10.5,
    color: 0x6b458a,
    lit: 0.36,
    round: { ne: true, se: true, r: 2.6 },
    awningColor: 0xe86b92,
    shopfront: { color: 0xffd89b, awningColor: 0xe86b92 },
    balconies: true,
    rooftopSign: {
      text: 'SWEET DREAMS NIGHT',
      color: 0xff7ac8,
      accent: 0x1a1433,
      faces: ['n', 'e'],
    },
    tag: 'ch1_west_ave_tower',
  });
  // Tier 1 Gable-roof brownstone block (x=4..17, z=40..53)
  b.fill(4, 40, 17, 53);
  b.walls(4, 40, 17, 53, WALL.BUILDING, 8.4);
  b.facadeStyle(4, 40, 17, 53, { color: 0x7e4d68, roof: 0x3f2436, roofKind: 'gable', storeys: 2 });
  // Tier 3 Mansard-roof Polygon Parcel along NW Marshmallow Circle (exact integer bounds -> 0 overhang!)
  polyBackdrop(5, 54, 18, 66, {
    height: 8.4,
    color: 0x456b8a,
    roofKind: 'mansard',
    roofColor: 0x26384d,
    shopfront: { color: 0xffe4b0, awningColor: 0x2bb3c2 },
    balconies: true,
    lit: 0.3,
    tag: 'ch1_west_circle_parcel',
  });
  // Tier 2 Round Corner Tower hugging the inner SE curve of lower Marshmallow Avenue
  b.fill(19, 79, 29, 88);
  b.walls(19, 79, 29, 88, WALL.BUILDING, 10.5);
  polyBackdrop(19, 79, 30, 89, {
    height: 10.5,
    color: 0x78446e,
    lit: 0.34,
    round: { nw: true, r: 2.6 },
    awningColor: 0x2bb3c2,
    shopfront: { color: 0xffe4b0, awningColor: 0x2bb3c2 },
    balconies: true,
    tag: 'ch1_sw_circle_tower',
  });

  // --- Marshmallow Circle East Twin Landmark: Tier 2 Concentric Round Corner Tower ---
  // Fill any Dual-Grid overlap at z=60..62 so interior stays solid; flush at z=63 so Tony's Pizza neon sits cleanly on z=63!
  b.fill(30, 50, 44, 62);
  b.walls(30, 50, 44, 62, WALL.BUILDING, 10.5);
  polyBackdrop(30, 50, 45, 63, {
    height: 10.5,
    color: 0x824c68,
    lit: 0.4,
    round: { sw: true, r: 2.8 },
    awningColor: 0xff7ac8,
    shopfront: { color: 0xffe6b8, awningColor: 0xff7ac8 },
    balconies: true,
    rooftopSign: {
      text: "TONY'S PIZZA",
      color: 0xff7ac8,
      accent: 0x1a1433,
      face: 'w',
    },
    tag: 'ch1_marshmallow_circle_hero',
  });

  // --- North of Lantern Canal (z=0..5): Varied stepped waterfront townhouse skyline ---
  b.walls(0, 0, 55, 5, WALL.BUILDING, 8.4);
  b.walls(56, 0, 77, 5, WALL.BUILDING, 10.5);
  b.walls(78, 0, 105, 5, WALL.BUILDING, 6.4);
  b.walls(106, 0, 127, 5, WALL.BUILDING, 10.5);
  b.walls(142, 0, 175, 5, WALL.BUILDING, 8.4);
  b.walls(176, 0, 205, 5, WALL.BUILDING, 11.4);
  b.walls(206, 0, 221, 5, WALL.BUILDING, 6.4);
  b.facadeStyle(36, 0, 55, 5, { color: 0x6a3c62, roof: 0x3b213a, roofKind: 'gable', storeys: 2 });
  b.facadeStyle(56, 0, 63, 5, { color: 0x7c485e, roof: 0x422436, roofKind: 'gable', storeys: 3 });
  b.facadeStyle(64, 0, 77, 5, { color: 0x5c426e, roof: 0x342442, roofKind: 'gable', storeys: 3 });
  b.facadeStyle(78, 0, 105, 5, { color: 0x3d6680, roof: 0x243e52, storeys: 2 });
  b.facadeStyle(106, 0, 127, 5, { color: 0x7a4854, roof: 0x452630, roofKind: 'gable', storeys: 3 });
  b.facadeStyle(142, 0, 159, 5, { color: 0x5c488a, roof: 0x342a52, roofKind: 'gable', storeys: 2 });
  b.facadeStyle(160, 0, 175, 5, { color: 0x4a5286, roof: 0x2c3052, roofKind: 'gable', storeys: 2 });
  b.facadeStyle(176, 0, 221, 5, { color: 0x355c78, roof: 0x223b50, storeys: 3 });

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
  // Add crisp crosswalk & roadside details mounted cleanly on the sidewalk curbs (never center asphalt!):
  b.prop('beacon', 39, 35, 1, 1, { rot: WEST, look: 'traffic_sign_kit', skin: 'crosswalk' });
  b.prop('beacon', 18, 18, 1, 1, { rot: N, look: 'traffic_sign_kit', skin: 'speed' });
  b.prop('beacon', 18, 74, 1, 1, { rot: N, look: 'traffic_sign_kit', skin: 'stop' });
  b.label('MARSHMALLOW AVE', 23.5, 12, 26, CREAM);
  b.prop('beacon', 18, 7, 1, 1, { rot: E, look: 'neon_marquee_kit', skin: 'laundry' });
  b.waysign('board', 20, 10, S, { text: "TONY'S PIZZA" });

  // First landmark: Monumental Snoozle Billboard right across from Suds & Bubbles + S-curve billboards!
  b.prop('billboard', 29, 15, 1, 4, { rot: WEST, look: 'rooftop_billboard_kit', skin: 'snoozle' });
  b.prop('billboard', 41, 24, 1, 6, { rot: WEST, look: 'rooftop_billboard_kit', skin: 'snoozle' });
  b.prop('billboard', 18, 44, 1, 3, {
    rot: E,
    look: 'rooftop_billboard_kit',
    skin: 'sweet_dreams',
  });
  b.prop('van', 23, 19, 3, 1, { rot: E, look: 'van_kit', skin: 'dreamwell' });
  b.prop('van', 37, 29, 1, 3, { rot: N, look: 'van_kit', skin: 'delivery' });
  b.prop('van', 26, 55, 1, 3, { rot: N, look: 'van_kit', skin: 'police' });
  b.prop('van', 14, 80, 1, 3, { rot: N, look: 'van_kit', skin: 'ambulance' });
  // Abandoned cars (using crisp car_kit taxis/police/dreamwell!) & teaching alarm cars (>= 30 m apart along curved avenue!)
  car(21, 14, N, 1, 2, 'taxi');
  alarmCar(34, 21, E, 2, 1);
  car(32, 32, N, 1, 2, 'dreamwell');
  alarmCar(29, 39, E, 2, 1);
  car(21, 49, N, 1, 2, 'police');
  car(20, 65, N, 1, 2, 'taxi');
  alarmCar(12, 76, N);
  // Pile-up closing the south end of Marshmallow Ave (forces detour through Tony's Pizza -> Crust Alley -> Garage!)
  // Fill row z=89 behind the bus & truck so 0 unreachable walkable tiles exist on lv0!
  b.fill(6, 89, 17, 89);
  b.walls(6, 89, 17, 89, WALL.BUILDING, 8.4);
  b.prop('bus', 6, 87, 6, 2, { color: 0xffc94a });
  b.prop('truck', 12, 87, 6, 2);
  b.prop('barrier', 12, 84, 3, 1);
  b.prop('rock', 16, 84, 2, 1, { rot: N, look: 'rubble_slab_kit', skin: 'road_cavein' });
  b.prop('bench', 40, 38, 1, 2, { rot: WEST, look: 'bench_kit', skin: 'transit_slat' });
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
  // Marshmallow Circle wet cobblestone roundabout & fountain island (carved cleanly around the East Hero Tower at x=30..45, z=50..62!)
  b.carve(19, 60, 29, 62, F.ASPHALT);
  b.carve(19, 63, 35, 71, F.ASPHALT);
  b.surfaceZone(19, 60, 35, 71, 'wet_cobble', { round: true });
  b.paint(24, 63, 29, 68, F.SIDEWALK);
  b.prop('fountain', 26, 65, 2, 2);
  b.prop('bench', 24, 64, 1, 2, { rot: WEST, look: 'bench_kit', skin: 'park_iron' });
  b.prop('bench', 29, 64, 1, 2, { rot: E, look: 'bench_kit', skin: 'park_iron' });
  b.prop('bush', 24, 63);
  b.prop('bush', 29, 63);
  b.prop('bush', 24, 68);
  b.prop('bush', 29, 68);
  b.lamp(26.5, 64.5);
  b.lamp(26.5, 68.5);
  b.lamp(33, 63);
  b.lamp(34.5, 67.5);
  // Wall-mounted neon waysign on our Tier 2 Round Corner Tower pointing to Tony's Pizza!
  b.waysign('neon', 34, 63, E, { wall: '-z', text: "TONY'S PIZZA" });

  // Tony's Pizza (warm brick corner pizzeria east of Marshmallow Circle, x=37..49, z=64..77)
  b.facadeStyle(36, 63, 50, 78, { color: 0x8e3b46, roof: 0x4d222a, storeys: 2 });
  const tonysDining = lay.zone('tonys_dining', {
    x: 37,
    z: 64,
    w: 13,
    d: 8,
    floor: F.TILES,
    area: 'pizzeria',
    dressing: 'cozy_diner',
  });
  const tonysKitchen = lay.zone('tonys_kitchen', {
    x: 37,
    z: 72,
    w: 13,
    d: 6,
    floor: F.TILES,
    area: 'pizzeria',
    dressing: 'cozy_diner',
  });
  b.carve(36, 66, 36, 69, F.TILES); // wide glowing double storefront doorway from Marshmallow Circle
  // Clean unobstructed brick storefront (sideways V-bar awning removed!) + proud lightbox & projecting pizza marquee
  lightbox(35.85, 67.5, WEST, "TONY'S PIZZA", { w: 5.0, h: 1.3, y: 3.4, color: 0xff7ac8 });
  b.prop('beacon', 35, 65, 1, 1, { rot: WEST, look: 'neon_marquee_kit', skin: 'pizza' });
  b.prop('bench', 34, 64, 1, 2, { rot: WEST, look: 'bench_kit', skin: 'park_iron' });
  b.prop('bush', 35, 70);
  b.carve(42, 71, 44, 72, F.TILES); // dining -> kitchen opening
  b.carve(50, 73, 51, 75, F.CONCRETE); // back exit east into Crust Alley
  b.prop('counter', 37, 72, 6, 1, { color: CHERRY });
  b.prop('counter', 37, 77, 5, 1, { color: 0x8a8a99 });
  b.prop('counter', 44, 75, 3, 1);
  // Populated mid-shift dining room: diner booths, checkered pizza cafe_sets, glowing jukebox, counter stools & slice case!
  b.prop('desk', 39, 65, 2, 1, { look: 'desk_kit', skin: 'diner_table' });
  b.prop('bench', 39, 64, 2, 1, { rot: S, look: 'bench_kit', skin: 'diner_booth' });
  b.prop('desk', 45, 65, 2, 1, { look: 'desk_kit', skin: 'diner_table' });
  b.prop('bench', 45, 64, 2, 1, { rot: S, look: 'bench_kit', skin: 'diner_booth' });
  b.prop('desk', 46, 69, 2, 1, { look: 'desk_kit', skin: 'diner_table' });
  b.prop('bench', 46, 70, 2, 1, { rot: N, look: 'bench_kit', skin: 'diner_booth' });
  b.prop('beacon', 41, 68, 1, 1, { rot: E, look: 'diner_accent_kit', skin: 'cafe_set' });
  b.prop('beacon', 44, 68, 1, 1, { rot: WEST, look: 'diner_accent_kit', skin: 'cafe_set' });
  b.prop('beacon', 49, 66, 1, 1, { rot: WEST, look: 'diner_accent_kit', skin: 'jukebox' });
  b.prop('terminal', 45, 71, 1, 1, { rot: N, look: 'diner_accent_kit', skin: 'pie_case' });
  b.prop('beacon', 38, 71, 1, 1, { rot: S, look: 'diner_accent_kit', skin: 'counter_stool' });
  b.prop('beacon', 40, 71, 1, 1, { rot: S, look: 'diner_accent_kit', skin: 'counter_stool' });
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
  b.lamp(40, 67);
  b.lamp(46, 67);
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
  // Landscaped F.GRASS median planter island (replaces blank bunker! Opens sightline to PELL PLAZA PARKING marquee
  // while cleanly breaking Crust Alley's straight-road run since F.GRASS is non-road!)
  b.paint(50, 107, 55, 109, F.GRASS);
  b.prop('tree', 50, 108);
  b.prop('tree', 55, 108);
  b.prop('bush', 51, 107);
  b.prop('bush', 54, 107);
  // Grounded parking ticket booth with striped boom barrier arm + projecting PARKING neon marquee + crescendo floodlight!
  b.prop('cabin', 52, 108, 2, 1, { rot: N, look: 'ticket_booth_kit', skin: 'parking_boom' });
  b.prop('beacon', 49, 109, 1, 1, { rot: N, look: 'waterfront_kit', skin: 'bollard' });
  b.prop('beacon', 56, 109, 1, 1, { rot: N, look: 'waterfront_kit', skin: 'bollard' });
  b.prop('beacon', 35, 113, 1, 1, { rot: N, look: 'neon_marquee_kit', skin: 'parking' });
  b.prop('beacon', 63, 111, 1, 1, {
    rot: WEST,
    look: 'floodlight_tower_kit',
    skin: 'construction',
  });
  const garageLever = b.obj('lever', 55, 112, 'Raise the garage barrier (ALARM!)');
  // Prominent glowing PELL PLAZA PARKING marquee over the garage shutter mouth (proud of z=115 wall!)
  lightbox(38.5, 114.85, N, 'PELL PLAZA PARKING', { w: 9.5, h: 1.5, y: 4.4, color: 0x5ff2e0 });
  b.prop('barrier', 31, 107, 3, 1);
  b.prop('barrier', 43, 110, 3, 1);
  b.prop('barrier', 61, 107, 1, 3);
  car(58, 104, N, 1, 2, 'taxi');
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
  // SIGHTLINE #1 CLEARANCE: low 1-storey (4.2 m) civic & depot buffer roofs east (x=89..95) and north (z=107..119)
  // so standing on lv2 Viewpoint Pier (eye 10.0 m) reveals BOTH City Hall's 12 fog machines + portico AND the 19 m Depot Tower!
  b.walls(67, 102, 78, 114, WALL.BUILDING, 6.4);
  b.walls(79, 107, 127, 119, WALL.BUILDING, 4.2);
  b.walls(79, 120, 95, 131, WALL.BUILDING, 4.2);
  b.walls(89, 132, 95, 158, WALL.BUILDING, 4.2);
  b.walls(78, 132, 88, 141, WALL.BUILDING, 8.4); // solid pier support block up to lv2
  b.walls(79, 142, 88, 152, WALL.BUILDING, 8.4); // stair tower enclosure (eliminates 14 m spike at x=79..80!)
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
  // Caved-in concrete ceiling slab with bent rebar, broken pillar & work floodlight across Garage Level 2 center drive lane!
  b.prop('rock', 43, 136, 3, 2, { rot: E, look: 'rubble_slab_kit', skin: 'garage_slab' });
  b.prop('barrier', 43, 140, 3, 1);
  b.prop('crate', 44, 141, 2, 1, { rot: S, look: 'rubble_slab_kit', skin: 'broken_pillar' });
  b.prop('pallet', 42, 142, 2, 1);
  b.prop('beacon', 47, 138, 1, 1, {
    rot: WEST,
    look: 'floodlight_tower_kit',
    skin: 'construction',
  });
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
  // Iconic urban rooftop skyline props on garage north edge (clear of Sightline #1 Viewpoint Pier!)
  b.prop('pillar', 32, 116, 1, 1, { look: 'rooftop_skyline_kit', skin: 'water_tower' });
  b.prop('gen', 50, 116, 1, 1, { look: 'rooftop_skyline_kit', skin: 'vent_dome' });
  b.prop('pillar', 74, 116, 1, 1, { look: 'rooftop_skyline_kit', skin: 'chimney' });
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
  // 6. City Hall Square (Wet Cobblestone + Civic Festival + 12 Fog Machines) & Dogleg Council Lane
  // ------------------------------------------------------------------
  lay.zone('city_hall_sq', {
    x: 96,
    z: 120,
    w: 39,
    d: 39, // z=120..158 (78 m < 80 m!): clears z=157..158 so classical City Hall portico stands completely unobstructed!
    floor: F.SIDEWALK,
    dressing: 'civic_festival',
  });
  b.surfaceZone(96, 120, 134, 158, 'wet_cobble');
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
  b.prop('barrier', 98, 141, 3, 1, { rot: S, look: 'harbor_rail_kit', skin: 'civic_balustrade' });
  b.prop('barrier', 128, 141, 3, 1, { rot: S, look: 'harbor_rail_kit', skin: 'civic_balustrade' });
  b.prop('bench', 105, 142, 3, 1, { rot: S, look: 'bench_kit', skin: 'park_iron' });
  b.prop('bench', 122, 142, 3, 1, { rot: S, look: 'bench_kit', skin: 'park_iron' });
  // Festive Dreamwell banner arches, floodlights & bold west-facing SWEET DREAMS NIGHT billboard (37 m from Garage Pier!)
  b.prop('beacon', 108, 145, 2, 1, { rot: N, look: 'lantern_arch_kit', skin: 'dreamwell_fest' });
  b.prop('beacon', 121, 145, 2, 1, { rot: N, look: 'lantern_arch_kit', skin: 'dreamwell_fest' });
  // Grounded west-facing Dreamwell callout on City Hall west lawn edge (28 m from Garage Pier, high-contrast pink/cream on navy!)
  b.prop('beacon', 97, 148);
  lightbox(97.57, 148.5, WEST, 'SPONSORED BY DREAMWELL', {
    w: 5.4,
    h: 1.0,
    y: 3.0,
    color: 0xffc2eb,
    color2: 0x1a1433,
  });
  b.prop('billboard', 99, 149, 1, 3, {
    rot: WEST,
    look: 'rooftop_billboard_kit',
    skin: 'sweet_dreams',
  });
  b.prop('beacon', 102, 150, 1, 1, { rot: E, look: 'floodlight_tower_kit', skin: 'dreamwell' });
  b.prop('beacon', 130, 150, 1, 1, { rot: WEST, look: 'floodlight_tower_kit', skin: 'dreamwell' });
  // City Hall steps, classical limestone colonnade (clean stone_column — ZERO hazard stripes!) & 12 Dreamwell fog machines!
  b.paint(98, 146, 133, 158, F.CONCRETE);
  for (let i = 0; i < 12; i++) b.prop('gen', 104 + 2 * i, 151, 1, 1, { look: 'fogmachine' });
  for (let x = 98; x <= 132; x += 4)
    b.prop('pillar', x, 156, 1, 1, { color: 0xd8cfe0, look: 'stone_column' });
  b.deco('portico', 115.5, 158.2, {
    w: 16,
    d: 3,
    h: 7.4,
    rot: Math.PI,
    text: 'SWEET DREAMS NIGHT',
    color: 0xd8cfe0,
    color2: 0xff7ac8,
  });
  // Distinct civic roof sign (MALLOW BAY CITY HALL) above pink festival portico + SPONSORED BY DREAMWELL sub-banner!
  lightbox(115.5, 158.85, N, 'MALLOW BAY CITY HALL', {
    w: 12,
    h: 1.6,
    y: 10.6,
    color: 0xfff1c9,
    color2: 0x1a1433,
  });
  lightbox(115.5, 158.85, N, 'SPONSORED BY DREAMWELL', {
    w: 8.5,
    h: 1.0,
    y: 8.6,
    color: 0xc9a8ff,
    color2: 0x1a1433,
  });
  // Exact CITY HALL facade rect matching client/src/areas.ts FACADE_RULES [-21, 11, 21, 17] from label (115, 148)!
  b.fill(94, 159, 136, 165);
  b.walls(94, 159, 136, 165, WALL.BUILDING, 12.6);
  // Flanking neoclassical limestone wings with classical stone pilasters framing City Hall cleanly
  b.walls(86, 159, 93, 165, WALL.BUILDING, 10.5);
  b.walls(137, 156, 145, 165, WALL.BUILDING, 10.5);
  b.facadeStyle(86, 156, 145, 165, {
    color: 0xcfc7db,
    roof: 0x625a78,
    plain: true,
    pilasters: true,
    storeys: 3,
  });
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
    [104, 148],
    [115, 148],
    [126, 148],
    [133, 148],
  ])
    b.lamp(x, z);

  // Frame City Hall Square's East & North flanks with neoclassical pilastered mansard/terrace PolyBuildings!
  // Exact integer bounds (arch.ts suppresses flush grid walls cleanly -> zero coplanar panes & zero sightline overhangs!)
  polyBackdrop(135, 120, 147, 133, {
    height: 8.4,
    color: 0x9b92b8,
    roofKind: 'mansard',
    roofColor: 0x3b3654,
    pilasters: true,
    lit: 0.3,
    tag: 'ch1_city_hall_east_wing',
  });
  // Low 6.4 m north civic terrace east of Sightline #1 (never blocks Garage Pier -> Depot Tower!)
  polyBackdrop(116, 112, 135, 120, {
    height: 6.4,
    color: 0x8a84a8,
    pilasters: true,
    lit: 0.24,
    stepped: true,
    tag: 'ch1_city_hall_north_civic',
  });
  // Dogleg Council Lane: exits City Hall Sq east (z=133..137), turns south (x=145..149, z=133..147), then east into Library!
  b.carve(135, 133, 149, 137, F.SIDEWALK);
  b.carve(145, 133, 149, 147, F.SIDEWALK);
  b.carve(150, 142, 161, 147, F.SIDEWALK);
  // Tier 2 Round Corner Tower crowning the inside bend of Dogleg Council Lane (glowing shopfronts + wrought-iron balconies!)
  polyBackdrop(135, 138, 145, 155, {
    height: 9.2,
    color: 0x9b8db8,
    lit: 0.34,
    round: { ne: true, nw: true, r: 2.4 },
    awningColor: 0xffd43b,
    shopfront: { color: 0xffe4b0, awningColor: 0xffd43b },
    balconies: true,
    tag: 'ch1_council_round_tower',
  });
  b.lamp(140, 135);
  b.lamp(147, 144);
  b.lamp(155, 144.5);
  b.label('COUNCIL LANE', 147, 141, 14, CREAM, S);
  b.pick('medkit', 146, 145);
  b.pick('ammo', 147, 146);

  // ------------------------------------------------------------------
  // 7. Mallow Bay Public Library (Grand Reading Hall + Checkpoint 1 Safe Room, x=162..188, z=126..156)
  // ------------------------------------------------------------------
  lay.zone('library_hall', {
    x: 162,
    z: 136,
    w: 26,
    d: 20,
    floor: F.WOOD,
    area: 'none',
    dressing: 'grand_library',
  });
  b.carve(161, 142, 162, 147, F.WOOD); // entrance from Dogleg Council Lane
  lightbox(160.8, 144.5, WEST, 'LIBRARY', { w: 4.5, h: 1.1, y: 3.4, color: 0xfff1c9 });
  b.prop('desk', 164, 149, 3, 1, { look: 'desk_kit', skin: 'executive' });
  b.note(
    166,
    151,
    'Sticky note on the returns desk',
    "Anyone who dozed off in the reading room got up at 3 and walked out. The ones still reading are fine. Note to self: overdue fines are not tonight's problem.",
  );
  // Grand reading tables (banker's lamps!) & timber benches in foreground & central reading nave
  b.prop('desk', 164, 140, 2, 1, { look: 'desk_kit', skin: 'library_table' });
  b.prop('bench', 164, 139, 2, 1, { rot: S, look: 'bench_kit', skin: 'canal_timber' });
  b.prop('desk', 168, 152, 3, 1, { look: 'desk_kit', skin: 'library_table' });
  b.prop('bench', 168, 153, 3, 1, { rot: N, look: 'bench_kit', skin: 'canal_timber' });
  b.prop('desk', 176, 152, 3, 1, { look: 'desk_kit', skin: 'library_table' });
  b.prop('bench', 176, 153, 3, 1, { rot: N, look: 'bench_kit', skin: 'canal_timber' });
  // Warm brass chandeliers hanging over the grand reading hall
  b.deco('chandelier', 171, 145, { w: 3.8, y: 2.9 });
  b.deco('chandelier', 181, 145, { w: 3.8, y: 2.9 });
  const BOOKS = { color: 0x6e4a32, look: 'books' } as const;
  for (const x of [168, 173, 178, 183]) {
    b.prop('shelf', x, 138, 1, 5, BOOKS);
    b.prop('shelf', x, 145, 1, 4, BOOKS);
  }
  // Line perimeter north, south, west & east walls with rich walnut bookshelves (zero blank drywall!)
  b.prop('shelf', 162, 136, 12, 1, BOOKS);
  b.prop('shelf', 179, 136, 8, 1, BOOKS);
  b.prop('shelf', 162, 155, 10, 1, BOOKS);
  b.prop('shelf', 174, 155, 12, 1, BOOKS);
  b.prop('shelf', 162, 137, 1, 4, BOOKS);
  b.prop('shelf', 162, 149, 1, 5, BOOKS);
  b.prop('shelf', 186, 137, 1, 5, BOOKS);
  b.prop('shelf', 186, 146, 1, 8, BOOKS);
  b.nightlight(187, 142, '-x'); // Trap: Library nightlight
  b.label('LIBRARY', 173, 145, 24, CREAM);
  b.label('SHHH', 180, 140, 14, LAV);
  for (const [x, z] of [
    [166, 140],
    [176, 140],
    [184, 140],
    [166, 151],
    [176, 151],
    [184, 151],
  ])
    b.lamp(x, z);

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

  // SIGHTLINE #3 & CALLBACK CLEARANCE: keep Library Row low-rise brick (4.2 m south of Freight Bridge z=88..101
  // so Freight Bridge looks directly down onto rooftops, pigeon loft, alleys & Lather Laundry; 6.4 m north of bridge!)
  b.walls(159, 66, 195, 83, WALL.BUILDING, 6.4);
  b.walls(159, 88, 195, 101, WALL.BUILDING, 4.2);
  b.walls(159, 102, 161, 106, WALL.BUILDING, 4.2); // low dividing wall between Mallow Junction & West Alley!

  // Lather Laundry (ground floor + lv1 storeroom with Fuse #2, mint-teal storefront visible from Freight Bridge!)
  b.walls(167, 102, 187, 115, WALL.BUILDING, 8.4);
  b.facadeStyle(167, 102, 187, 115, { color: 0x3b7a82, roof: 0x254d54, storeys: 2 });
  lightbox(177, 101.6, N, 'LATHER LAUNDRY', { w: 6.5, h: 1.2, y: 6.8, color: 0x5ff2e0 });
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
  b.prop('beacon', 166, 107, 1, 1, { rot: WEST, look: 'neon_marquee_kit', skin: 'laundry' });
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
  // Iconic urban rooftop skyline silhouettes (water tower, glowing glass skylight, clean brick chimney!)
  b.prop('pillar', 170, 91, 1, 1, { look: 'rooftop_skyline_kit', skin: 'water_tower' });
  b.prop('gen', 182, 91, 1, 1, { look: 'rooftop_skyline_kit', skin: 'skylight' });
  b.prop('pillar', 190, 91, 1, 1, { look: 'rooftop_skyline_kit', skin: 'chimney' });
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
  // 9. Cherry Street Heritage Tram Stop (Embedded Tram Rails + Shelters + Catenary Poles + Crescendo 2)
  // ------------------------------------------------------------------
  lay.zone('cherry_tram', {
    x: 148,
    z: 52,
    w: 39,
    d: 15,
    floor: F.CONCRETE,
    dressing: 'transit',
  });
  b.carve(142, 56, 147, 61, F.CONCRETE); // tram tunnel throat into Rail Underpass
  b.paint(160, 55, 180, 61, F.ASPHALT); // tram roadway band inside the paved transit plaza
  b.surfaceZone(142, 55, 186, 61, 'tram_avenue', { axis: 'x' });
  b.paint(148, 62, 186, 66, F.SIDEWALK);
  b.paint(148, 52, 186, 54, F.SIDEWALK);
  b.rail(142, 58, 186, 58);
  b.prop('bus', 148, 56, 12, 3, { color: CHERRY, look: 'tram' });
  b.prop('van', 177, 54, 3, 1, { look: 'van_kit', skin: 'police' });
  // Vintage glass-and-iron Cherry St heritage tram shelters, tram_guard platform railings & overhead catenary poles!
  b.prop('bench', 153, 62, 3, 1, { rot: N, look: 'tram_shelter_kit', skin: 'cherry_heritage' });
  b.prop('barrier', 156, 62, 3, 1, { rot: N, look: 'harbor_rail_kit', skin: 'tram_guard' });
  b.prop('bench', 172, 62, 3, 1, { rot: N, look: 'tram_shelter_kit', skin: 'cherry_heritage' });
  b.prop('barrier', 176, 62, 3, 1, { rot: N, look: 'harbor_rail_kit', skin: 'tram_guard' });
  for (const x of [152, 162, 174, 184])
    b.prop('pillar', x, 53, 1, 1, { rot: S, look: 'catenary_pole_kit', skin: 'cherry_iron' });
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
  polyBackdrop(160, 41, 179, 52, {
    height: 8.4,
    color: 0x6b4578,
    roofKind: 'mansard',
    roofColor: 0x2f2544,
    shopfront: { color: 0xffe4b0, awningColor: 0xc8324b },
    balconies: true,
    lit: 0.32,
    tag: 'ch1_cherry_tram_terrace',
  });
  for (const x of [152, 163, 174, 184]) b.lamp(x, 63);

  // ------------------------------------------------------------------
  // 10. Arched Rail Underpass, Wet-Cobble Clocktower Corner (Tier 2 Hero!) & Curved Bell St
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
  // Arched masonry railway viaduct portals framing BOTH ends of Rail Underpass!
  b.deco('arch', 142.1, 59.0, {
    w: 6.2,
    h: 4.3,
    d: 1.0,
    rot: E,
    style: 'stone',
    text: 'RAIL UNDERPASS',
  });
  b.deco('arch', 127.8, 59.0, { w: 6.2, h: 4.3, d: 1.2, rot: WEST, style: 'stone' });
  b.label('RAIL UNDERPASS', 135, 59, 16, CREAM);
  b.waysign('spray', 136, 61, WEST, { wall: '+z', text: 'DINER' });

  // Clocktower Corner plaza (wet cobblestone curved square west of underpass, x=102..127, z=48..65)
  lay.zone('clocktower_corner', {
    x: 102,
    z: 48,
    w: 26,
    d: 18,
    floor: F.SIDEWALK,
    dressing: 'park',
  });
  b.surfaceZone(102, 48, 127, 65, 'wet_cobble');
  b.deco('clocktower', 114, 56, { w: 1.6, d: 1.1, h: 12, color: 0x8a4a78 });
  b.label('CLOCKTOWER CORNER', 114, 60, 16, LAV);
  b.label('BELL ST', 99, 49, 14, CREAM);
  // Grounded stone plinth surround & park_iron benches framing the 3:00 clocktower cleanly
  b.paint(112, 54, 116, 58, F.CONCRETE);
  b.prop('bush', 112, 55);
  b.prop('bush', 116, 55);
  b.prop('bench', 109, 58, 2, 1, { rot: N, look: 'bench_kit', skin: 'park_iron' });
  b.prop('bench', 118, 58, 2, 1, { rot: N, look: 'bench_kit', skin: 'park_iron' });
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
  // Tier 2 Concentric Round Corner Tower crowning the NE bend of Clocktower Corner (strictly clear of Dual-Grid Bell St!)
  b.carve(119, 47, 119, 47, F.SIDEWALK);
  b.fill(120, 36, 127, 47);
  b.walls(120, 36, 127, 47, WALL.BUILDING, 9.2);
  polyBackdrop(120, 36, 128, 48, {
    height: 9.2,
    color: 0x7c4a76,
    lit: 0.36,
    round: { sw: true, r: 2.4 },
    awningColor: 0xffd43b,
    shopfront: { color: 0xffe4b0, awningColor: 0xffd43b },
    balconies: true,
    tag: 'ch1_clocktower_round_tower',
  });
  // Dark dead-end Tier 3 block terminating the northward hill vista ("dead ends dark", lit: 0.0!)
  polyBackdrop(109, 28, 118, 38, {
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
  // 11. Kettle Corner Diner (Cozy Retro Neon Diner + Checkpoint 2 Safe Room) & Guard Back Lot (x=76..99, z=42..65)
  // ------------------------------------------------------------------
  b.facadeStyle(75, 41, 97, 58, { color: 0x3d6e7c, roof: 0x26444e, storeys: 2 });
  const diner = lay.zone('diner', {
    x: 76,
    z: 42,
    w: 20,
    d: 9,
    floor: F.TILES,
    area: 'diner',
    dressing: 'cozy_diner',
  });
  b.carve(96, 45, 99, 49, F.SIDEWALK); // entrance from curved Bell St
  // Clean east storefront (sideways V-bar awning removed!) + proud lightbox & neon diner marquee
  lightbox(96.15, 47.0, E, 'KETTLE CORNER DINER', { w: 5.5, h: 1.1, y: 3.4, color: 0x5ff2e0 });
  b.prop('beacon', 97, 45, 1, 1, { rot: E, look: 'neon_marquee_kit', skin: 'diner' });
  b.prop('counter', 78, 43, 10, 1, { color: 0x5ff2e0 });
  b.prop('terminal', 88, 43, 1, 1, { rot: S, look: 'diner_accent_kit', skin: 'pie_case' });
  b.prop('terminal', 89, 43, 1, 1, { look: 'coffee' });
  b.prop('gen', 76, 43, 1, 1, { look: 'souppot' });
  // Chrome swivel counter stools, glowing Wurlitzer jukebox & retro checkered cafe_sets!
  for (const sx of [79, 82, 85])
    b.prop('beacon', sx, 44, 1, 1, { rot: N, look: 'diner_accent_kit', skin: 'counter_stool' });
  b.prop('beacon', 76, 46, 1, 1, { rot: E, look: 'diner_accent_kit', skin: 'jukebox' });
  b.prop('beacon', 80, 47, 1, 1, { rot: S, look: 'diner_accent_kit', skin: 'cafe_set' });
  b.prop('beacon', 88, 47, 1, 1, { rot: S, look: 'diner_accent_kit', skin: 'cafe_set' });
  // Snug paired red vinyl diner booths tightly hugging each diner table along the south wall + central divider!
  b.prop('desk', 77, 49, 2, 1, { look: 'desk_kit', skin: 'diner_table' });
  b.prop('bench', 77, 50, 2, 1, { rot: N, look: 'bench_kit', skin: 'diner_booth' });
  b.prop('desk', 85, 49, 2, 1, { look: 'desk_kit', skin: 'diner_table' });
  b.prop('bench', 85, 50, 2, 1, { rot: N, look: 'bench_kit', skin: 'diner_booth' });
  b.prop('desk', 91, 49, 2, 1, { look: 'desk_kit', skin: 'diner_table' });
  b.prop('bench', 91, 50, 2, 1, { rot: N, look: 'bench_kit', skin: 'diner_booth' });
  // Cozy mid-room wood-and-planter divider breaking the long diner bowling-alley feel
  b.prop('counter', 83, 46, 1, 2, { color: 0x7a4838 });
  b.prop('bush', 83, 45);
  lay.furnish(diner, 'diner', { lamps: false, applyStyle: false, seed: 73 });
  b.pick('ammo', 93, 44);
  b.label('KETTLE CORNER DINER', 86, 45, 18, TEAL);
  b.label('TAKE A PIE', 82, 48, 12, PINK);
  b.waysign('board', 94, 48, WEST, { text: 'SAFE ROOM' });
  for (const x of [78, 82, 87, 92]) b.lamp(x, 46);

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

  // Diner Back Lot + Guard's Concertina-Wire Fence (Sightline #2 south into Depot Square & 19 m Tower!)
  b.fill(99, 51, 101, 65);
  b.walls(99, 51, 101, 65, WALL.BUILDING, 4.2);
  lay.zone('diner_back_lot', {
    x: 76,
    z: 59,
    w: 23,
    d: 7,
    floor: F.CONCRETE,
    dressing: 'alley',
  });
  // Guard blockade trucks, sandbags & tripod floodlight tower parked against the concertina fence
  b.prop('truck', 90, 63, 6, 2, { color: GUARD });
  b.prop('barrier', 86, 64, 3, 1, { look: 'sandbags' });
  b.prop('beacon', 84, 64, 1, 1, { rot: N, look: 'floodlight_tower_kit', skin: 'guard' });
  b.label('ROAD CLOSED', 86, 62, 12, GOLD);
  // Low see-through Guard concertina fence on grassy perimeter verge separating Diner Back Lot & Clocktower from Depot Square (z=66..67)!
  b.carve(78, 66, 127, 67, F.GRASS);
  for (let x = 78; x <= 125; x += 3) {
    b.prop('barrier', x, 66, Math.min(3, 128 - x), 1, { look: 'wire' });
  }
  b.waysign('board', 78, 62, WEST, { face: E, text: 'DETOUR', color: GUARD });
  b.lamp(82, 62);
  b.lamp(94, 62);

  // ------------------------------------------------------------------
  // 12. Depot Square (Mallow Bay Guard Evac Staging Camp), Enclosed Gerald Booth & Low Sightline Fence (x=89..127, z=68..83)
  // ------------------------------------------------------------------
  lay.zone('depot_square', {
    x: 89,
    z: 68,
    w: 39,
    d: 16,
    floor: F.CONCRETE,
    dressing: 'transit',
  });
  // SIGHTLINE #2 CLEARANCE: replace 3-storey apartment blocks at z=84 with a low see-through depot perimeter fence
  // so Diner Back Lot & Depot Square look straight into Maintenance Bay, Shuttle No. 4 & the 19 m Transit Depot Tower!
  b.walls(82, 84, 89, 84, WALL.BUILDING, 4.2);
  b.walls(96, 84, 113, 84, WALL.FENCE, 3.2);
  b.walls(114, 84, 127, 84, WALL.BUILDING, 4.2);
  b.carve(90, 84, 95, 84, F.CONCRETE);
  const depotGate = b.door(90, 84, 95, 84, 'fence', 'DEPOT GATE');
  lightbox(92.5, 83.6, N, 'DEPOT GATE', { w: 4.8, h: 1.0, y: 3.3, color: 0xffd43b });

  // Gerald's Enclosed Guard Checkpoint Booth (real grounded walls, ZERO floating ceiling slab!)
  b.fill(104, 74, 109, 79);
  b.walls(104, 74, 109, 79, WALL.BUILDING, 3.6);
  b.facadeStyle(104, 74, 109, 79, { color: 0x5c6644, roof: 0x3c422c, plain: true, storeys: 1 });
  b.carve(105, 75, 108, 78, F.INTERIOR);
  b.carve(104, 76, 104, 77, F.INTERIOR); // west doorway
  b.carve(109, 76, 109, 77, F.INTERIOR); // east doorway
  b.prop('desk', 106, 78, 2, 1, { look: 'desk_kit', skin: 'guard_field' });
  const gateSwitch = b.obj('lever', 105, 76, 'Flip the depot gate switch');
  lightbox(106.5, 73.7, N, 'EVAC STAGING', { w: 3.8, h: 0.9, y: 3.0, color: 0xffd43b });

  // Lived-in Mallow Bay Guard Evac Staging Camp (command & supply tents, field cots, checkpoint booth, halogen floodlights!)
  b.prop('tent', 114, 69, 3, 2, { rot: S, look: 'guard_post_kit', skin: 'command_tent' });
  b.prop('tent', 100, 68, 3, 2, { rot: S, look: 'guard_post_kit', skin: 'supply_depot' });
  b.prop('cabin', 96, 81, 2, 1, { rot: N, look: 'ticket_booth_kit', skin: 'guard_booth' });
  b.prop('bed', 119, 69, 1, 2, { rot: S, look: 'field_cot_kit', skin: 'guard_cot' });
  b.prop('bed', 121, 69, 1, 2, { rot: S, look: 'field_cot_kit', skin: 'guard_cot' });
  b.prop('beacon', 98, 74, 1, 1, { rot: E, look: 'floodlight_tower_kit', skin: 'guard' });
  b.prop('beacon', 112, 74, 1, 1, { rot: WEST, look: 'floodlight_tower_kit', skin: 'guard' });
  b.prop('barrier', 113, 72, 4, 1, { look: 'sandbags' });
  b.prop('barrier', 99, 71, 3, 1, { look: 'sandbags' });
  b.prop('crate', 118, 72, 1, 1, { color: GUARD });
  b.prop('pallet', 104, 69, 2, 1);
  b.prop('van', 94, 74, 3, 1, { look: 'van_kit', skin: 'ambulance' });
  b.prop('truck', 114, 75, 4, 2, { color: GUARD });
  b.prop('truck', 92, 69, 4, 2, { color: GUARD });
  b.label('MALLOW BAY GUARD', 115, 73, 14, GOLD);
  b.label('GATE', 92.5, 82, 16, GOLD);
  b.waysign('board', 93, 81, S, { face: N, text: 'EVAC' });
  b.waysign('board', 121, 75, WEST, { text: 'EVAC' });
  for (const [x, z] of [
    [92, 76],
    [101, 74],
    [107, 77],
    [116, 73],
    [122, 77],
  ])
    b.lamp(x, z);

  // ------------------------------------------------------------------
  // 13. Depot Maintenance Bay (Finale: Big Hold On), 3 Lanes, Art-Deco 22 m Depot Tower & Shuttle No. 4
  // ------------------------------------------------------------------
  // Low 1-storey depot outbuildings east of bay so Sightline #3 (Freight Bridge west -> Art-Deco Tower) is wide open!
  b.walls(120, 89, 127, 106, WALL.BUILDING, 4.2);
  lay.zone('depot_bay', {
    x: 82,
    z: 85,
    w: 37,
    d: 22,
    floor: F.CONCRETE,
    area: 'garage',
    dressing: 'transit',
  });

  // Iconic Multi-Tiered Art-Deco Transit Depot Hero Tower (x=115..121, z=92..98 — 14.5 m main shaft + dual setbacks +
  // glowing beacon spire + illuminated rooftop TRANSIT DEPOT crown sign! <= 87 m inside fogFar from ALL 3 SIGHTLINES!)
  b.fill(115, 92, 121, 98);
  b.walls(115, 92, 121, 98, WALL.BUILDING, 14.5);
  polyBackdrop(115, 92, 122, 99, {
    height: 14.5,
    color: 0x2a5c78,
    roofColor: 0x1a384c,
    roofKind: 'art_deco',
    stepHeight: 3.4,
    stepInset: 0.8,
    pilasters: true,
    lit: 0.45,
    rooftopSign: {
      text: 'TRANSIT DEPOT',
      color: 0x5ff2e0,
      accent: 0x1a1433,
      height: 2.2,
      face: 'n',
      doubleSided: true,
    },
    tag: 'ch1_transit_depot_art_deco_tower',
  });
  lightbox(118.5, 91.85, N, 'TRANSIT DEPOT', { w: 6.4, h: 1.7, y: 11.6, color: 0x5ff2e0 });
  lightbox(118.5, 99.15, S, 'TRANSIT DEPOT', { w: 6.4, h: 1.7, y: 11.6, color: 0x5ff2e0 });
  lightbox(122.15, 95.5, E, 'TRANSIT DEPOT', { w: 6.4, h: 1.7, y: 11.6, color: 0x5ff2e0 });
  lightbox(114.85, 95.5, WEST, 'TRANSIT DEPOT', { w: 6.4, h: 1.7, y: 11.6, color: 0x5ff2e0 });

  // Shuttle No. 4 (label at (98, 93) -> exact areas.ts bus shell rect [91..105] x [95..99]!)
  b.fill(91, 95, 105, 99);
  b.walls(91, 95, 105, 99, WALL.BUILDING, 3.8);
  b.carve(92, 96, 104, 98, F.INTERIOR);
  b.prop('bench', 92, 98, 8, 1, { color: 0x4fa3a0, look: 'busseats' });
  b.carve(101, 95, 102, 95, F.INTERIOR);
  const shuttleDoor = b.door(101, 95, 102, 95, 'shutter', 'SHUTTLE No.4');
  b.label('SHUTTLE No. 4', 98, 93, 18, TEAL);
  // Front destination lightbox cleanly PROUD of EAST windscreen wall (x=106.15!) + grounded open-truss steel depot shed roof!
  lightbox(106.15, 97.5, E, 'ST. MARIGOLD', { w: 2.8, h: 0.7, y: 3.1, color: 0x5ff2e0 });
  b.deco('canopy', 88, 93, { x1: 112, z1: 102, y: 5.8, color: 0x5ff2e0, style: 'depot' });
  // Depot floodlights bathing the Big Hold On arena!
  b.prop('beacon', 87, 89, 1, 1, { rot: S, look: 'floodlight_tower_kit', skin: 'depot' });
  b.prop('beacon', 111, 91, 1, 1, { rot: WEST, look: 'floodlight_tower_kit', skin: 'depot' });

  // 3 Lane Mouth Overhead Lightboxes (mounted proudly outside wall faces -> immediate Big Hold On readability!)
  lightbox(92.5, 85.15, S, 'DEPOT GATE', { w: 4.8, h: 1.0, y: 3.3, color: 0xffd43b });
  lightbox(118.85, 86.5, WEST, 'FREIGHT SPUR', { w: 4.2, h: 1.0, y: 3.3, color: 0xff7ac8 });
  lightbox(82.15, 96.5, E, 'ROLLER DOOR', { w: 4.2, h: 1.0, y: 3.3, color: 0xff6b6b });

  // Lane C: West Roller Door & West Depot Alley (x=74..78, z=76..108 — strictly sealed from Depot Square & Forecourt!)
  b.carve(74, 76, 78, 108, F.CONCRETE);
  b.carve(79, 95, 81, 98, F.CONCRETE);
  const bayDoor = b.door(81, 95, 81, 98, 'shutter', 'BAY ROLLER DOOR');
  b.prop('barrier', 86, 96, 1, 3, { look: 'sandbags' });

  // Lane B: East Freight Spur Tunnel through embankment from Mallow Junction (x=119..141, z=85..88)
  b.carve(119, 85, 141, 88, F.CONCRETE);
  const spurGate = b.door(119, 85, 119, 88, 'fence', 'FREIGHT SPUR GATE');

  // Guard Nest, Popcorn Gatling (covering Lanes A & B cleanly!), Supply Stand, Industrial Bay Cover & Notes
  b.prop('barrier', 85, 90, 13, 1, { look: 'sandbags' });
  b.prop('barrier', 109, 86, 1, 5, { look: 'sandbags' });
  b.prop('truck', 84, 103, 3, 2, { look: 'forklift' });
  // Tucked cleanly along south maintenance wall (no glaring barrels obstructing Shuttle No. 4 sightline!)
  b.prop('crate', 115, 105, 2, 1, { color: GUARD });
  b.prop('barrel', 117, 105, 1, 1, { color: GUARD });
  b.mount('minigun', 108, 95, '-z');
  const ignition = b.obj('terminal', 105, 97, 'Crank the shuttle ignition');
  b.prop('beacon', 113, 97, 1, 1, { look: 'siren' });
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
  // Depot south Art-Deco crown parapet (6.2 m + illuminated rooftop TRANSIT DEPOT truss — Sightline #1 foreground!)
  b.fill(94, 108, 108, 112);
  b.walls(94, 108, 108, 112, WALL.BUILDING, 6.2);
  polyBackdrop(94, 108, 109, 113, {
    height: 6.2,
    color: 0x2a5c78,
    roofColor: 0x1a384c,
    roofKind: 'art_deco',
    stepHeight: 1.2,
    stepInset: 0.5,
    pilasters: true,
    lit: 0.35,
    rooftopSign: {
      text: 'TRANSIT DEPOT',
      color: 0x5ff2e0,
      accent: 0x1a1433,
      height: 1.6,
      face: 's',
      doubleSided: true,
    },
    tag: 'ch1_depot_south_crown',
  });
  lightbox(101, 113.15, S, 'TRANSIT DEPOT', { w: 8.5, h: 1.6, y: 4.9, color: 0x5ff2e0 });
  for (const [x, z] of [
    [88, 88],
    [92, 92],
    [108, 92],
    [96, 103],
    [112, 102],
  ])
    b.lamp(x, z);

  // ------------------------------------------------------------------
  // 14. Kettle Lane (Dogleg), Butterwick Night Market (market_flagstone + market_stall_kit!) & Food Court Boss Arena
  // ------------------------------------------------------------------
  // Dogleg Kettle Lane leading West from Diner Back Lot into Night Market (east half z=61..65, west half z=57..60 -> < 70 m straight!)
  b.carve(64, 61, 75, 65, F.ASPHALT);
  b.carve(64, 57, 67, 65, F.ASPHALT);
  b.carve(48, 57, 67, 60, F.ASPHALT);
  b.prop('van', 68, 62, 3, 1, { look: 'van_kit', skin: 'delivery' });
  b.pick('ammo', 72, 64);
  b.waysign('board', 56, 58, N, { text: 'NIGHT MARKET' });

  // Butterwick Night Market: bustling individual market_stall_kit vendors (ramen, skewer, boba, honey_snoozle, produce),
  // festive lantern_arch_kit frames, wet flagstones & night_market dressing (preserving serpentine S->E->N->W->N weave!)
  lay.zone('night_market', {
    x: 48,
    z: 32,
    w: 26,
    d: 25,
    floor: F.CONCRETE,
    area: 'none',
    dressing: 'night_market',
  });
  b.surfaceZone(48, 19, 73, 56, 'market_flagstone');
  const STALL_SKINS = ['ramen', 'skewer', 'boba', 'honey_snoozle', 'produce'] as const;
  const STALL_COLORS = [0xc8324b, 0xf4c95d, 0x2bb3c2, 0xff7ac8, 0x9775fa, 0xe87a42];
  /** Stamp a stepped cluster of detailed individual 2–3t market_stall_kit stalls linked by vendor supply nooks! */
  const stallRow = (x0: number, x1: number, zBase: number, seed: number) => {
    let x = x0;
    let idx = 0;
    while (x <= x1) {
      const rem = x1 - x + 1;
      const w = rem <= 3 ? rem : idx % 2 === 0 ? 3 : 2;
      const dz = idx % 2 === 0 ? 0 : 1;
      const z = zBase + dz;
      const skin = STALL_SKINS[(seed + idx) % STALL_SKINS.length];
      const col = STALL_COLORS[(seed + idx) % STALL_COLORS.length];
      b.prop('counter', x, z, w, 1, { rot: idx % 2 === 0 ? S : N, look: 'market_stall_kit', skin });
      x += w;
      if (x <= x1) {
        if (idx % 3 === 0) b.prop('gen', x, zBase, 1, 1, { look: 'souppot' });
        else if (idx % 3 === 1) b.prop('crate', x, zBase + 1, 1, 1, { color: 0xb88654 });
        else b.prop('barrel', x, zBase, 1, 1, { color: col });
        x += 1;
      }
      idx++;
    }
  };
  stallRow(48, 67, 51, 0); // opens on east (x=68..73)
  stallRow(54, 73, 44, 2); // opens on west (x=48..53)
  stallRow(48, 67, 38, 4); // opens on east (x=68..73)
  stallRow(54, 73, 32, 1); // opens on west (x=48..53) into Food Court!
  // Festive lantern archways & hanging banner racks framing the serpentine turns (Brute-width lanes kept open!)
  b.prop('beacon', 68, 54, 2, 1, { rot: N, look: 'lantern_arch_kit', skin: 'night_market' });
  b.prop('beacon', 49, 48, 2, 1, { rot: N, look: 'lantern_arch_kit', skin: 'night_market' });
  b.prop('beacon', 68, 36, 2, 1, { rot: N, look: 'lantern_arch_kit', skin: 'banner_rack' });
  // Festive crisscross overhead lantern strings at varied heights
  for (const [z, h] of [
    [54, 3.3],
    [48, 3.6],
    [42, 3.4],
    [36, 3.7],
  ] as const)
    b.deco('lanterns', 48.5, z, { x1: 73.5, z1: z - 1.5, h });
  b.pick('medkit', 50, 46);
  b.pick('ammo', 71, 41);
  b.waysign('neon', 73, 53, N, { wall: '+x' });
  b.waysign('neon', 48, 46, N, { wall: '-x' });
  b.waysign('neon', 73, 41, N, { wall: '+x', text: 'FOOD COURT' });
  b.label('NIGHT MARKET', 60, 55, 22, GOLD);
  for (const [x, z] of [
    [54, 48],
    [68, 48],
    [52, 41],
    [66, 42],
    [56, 36],
    [68, 35],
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

  // Food Court Boss Arena (Midnight Snacker! Warm timber-beam 'pavilion' hall with 4 crimson lantern_post_kit posts!)
  lay.zone('food_court', {
    x: 48,
    z: 19,
    w: 20,
    d: 13,
    floor: F.TILES,
    area: 'pavilion',
    dressing: 'night_market',
  });
  // 4 ornate crimson-lacquered lantern posts — ZERO parking-garage hazard stripes! ("Get behind a post. Not a counter, a post.")
  for (const [px, pz] of [
    [52, 22],
    [62, 22],
    [52, 28],
    [62, 28],
  ])
    b.prop('pillar', px, pz, 1, 1, { look: 'lantern_post_kit', skin: 'crimson' });
  // Perimeter market food stalls & raided fridge along outer walls (central Snacker arena 50..65 wide open!)
  b.prop('counter', 48, 20, 1, 3, { rot: E, look: 'market_stall_kit', skin: 'ramen' });
  b.prop('terminal', 48, 24, 1, 1, { look: 'vending_kit', skin: 'snacks' }); // raided doorless-fridge nod!
  b.prop('counter', 48, 26, 1, 3, { rot: E, look: 'market_stall_kit', skin: 'boba' });
  b.prop('counter', 67, 20, 1, 3, { rot: WEST, look: 'market_stall_kit', skin: 'skewer' });
  b.prop('counter', 67, 25, 1, 3, { rot: WEST, look: 'market_stall_kit', skin: 'honey_snoozle' });
  b.deco('lanterns', 49, 22, { x1: 66, z1: 28, h: 3.42 });
  b.deco('lanterns', 49, 28, { x1: 66, z1: 22, h: 3.76 });
  b.deco('lanterns', 49.5, 21.2, { x1: 65.5, z1: 21.2, h: 3.58 });
  b.deco('lanterns', 49.5, 28.8, { x1: 65.5, z1: 28.8, h: 3.58 });
  b.pick('medkit', 66, 30);
  b.pick('ammo', 64, 30);
  // Mounted cleanly on solid north wall strictly WEST of the canal exit doorway (x=56..59) — ZERO doorway clipping!
  lightbox(52.0, 19.15, S, 'FOOD COURT', { w: 4.8, h: 1.1, y: 3.0, color: 0xffd43b });
  lightbox(63.5, 19.15, S, 'NIGHT MARKET', { w: 4.2, h: 0.9, y: 3.0, color: 0xff7ac8 });
  b.waysign('neon', 55, 19, E, { wall: '-z', text: 'LANTERN CANAL' });
  for (const [x, z] of [
    [53, 25],
    [61, 25],
    [57, 21],
  ])
    b.lamp(x, z);

  // ------------------------------------------------------------------
  // 15. Stone-Quay Lantern Canal, Arched Towpath Arch, Gumdrop St & Snoozle Sleep Shop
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
  // Staggered stone-quay towpath following the canal bend (canal_quay coping + waterfront dressing + bollards & vintage lamps!)
  lay.zone('lantern_canal_w', {
    x: 48,
    z: 13,
    w: 38,
    d: 5,
    floor: F.CONCRETE,
    dressing: 'waterfront',
  });
  b.carve(82, 18, 84, 23, F.CONCRETE); // south bend down into mid towpath
  lay.zone('lantern_canal_mid', {
    x: 84,
    z: 19,
    w: 37,
    d: 5,
    floor: F.CONCRETE,
    dressing: 'waterfront',
  });
  b.carve(119, 14, 122, 18, F.CONCRETE); // north bend up into Towpath Arch!
  b.carve(123, 14, 125, 17, F.CONCRETE);
  b.surfaceZone(48, 13, 85, 17, 'canal_quay');
  b.surfaceZone(82, 18, 125, 23, 'canal_quay');
  b.surfaceZone(119, 14, 125, 18, 'canal_quay');
  b.carve(56, 18, 59, 18, F.CONCRETE); // exit north out of Food Court onto Lantern Canal towpath
  b.prop('van', 74, 15, 3, 1, { look: 'van_kit', skin: 'dreamwell' });
  // Waterfront bollards, vintage cast-iron canal lamps, life-ring posts, timber benches & festive canal arch!
  for (const [wx, wz, skin] of [
    [54, 13, 'bollard'],
    [62, 13, 'canal_lamp'],
    [70, 13, 'lifering_post'],
    [78, 13, 'canal_lamp'],
    [88, 19, 'canal_lamp'],
    [96, 19, 'bollard'],
    [104, 19, 'canal_lamp'],
    [112, 19, 'lifering_post'],
    [118, 19, 'bollard'],
  ] as const)
    b.prop('beacon', wx, wz, 1, 1, { rot: S, look: 'waterfront_kit', skin });
  // Wrought-iron canal quay balustrades lining the Lantern Canal waterfront edge!
  for (const [rx, rz, rw] of [
    [55, 13, 7],
    [63, 13, 7],
    [71, 13, 7],
    [89, 19, 7],
    [97, 19, 7],
    [105, 19, 7],
    [113, 19, 5],
  ] as const)
    b.prop('barrier', rx, rz, rw, 1, { rot: S, look: 'harbor_rail_kit', skin: 'canal_iron' });
  b.prop('bench', 66, 17, 2, 1, { rot: N, look: 'bench_kit', skin: 'canal_timber' });
  b.prop('bench', 100, 23, 2, 1, { rot: N, look: 'bench_kit', skin: 'canal_timber' });
  b.prop('beacon', 85, 22, 1, 2, { rot: E, look: 'lantern_arch_kit', skin: 'canal_fest' });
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

  // Dark 3-wide Towpath Arch under Railway Embankment (framed with unlit arched masonry viaduct portals on BOTH ends!)
  lay.zone('towpath_arch', {
    x: 126,
    z: 14,
    w: 16,
    d: 4,
    floor: F.CONCRETE,
    area: 'underpass',
    dressing: 'alley',
  });
  b.deco('arch', 127.4, 16.0, {
    w: 4.2,
    h: 4.2,
    d: 1.2,
    rot: WEST,
    style: 'unlit',
    text: 'CANAL ARCH',
  });
  b.deco('arch', 141.8, 16.0, { w: 4.2, h: 4.2, d: 1.2, rot: E, style: 'unlit' });

  // Curved Gumdrop Street (Dual-Grid S-bend r=3 -> r=2 -> r=3 -> r=4 Promenade: max straight < 72 m!)
  b.carve(142, 14, 145, 22, F.CONCRETE); // connects Towpath Arch cleanly into Gumdrop St
  b.label('GUMDROP ST', 166, 20.5, 18, CREAM);
  // Tier 3 Gable-Roof Canalfront Boathouse between Lantern Canal and Gumdrop St (exact integer bounds!)
  polyBackdrop(148, 13, 167, 18, {
    height: 5.4,
    color: 0x4e4280,
    roofKind: 'gable',
    roofColor: 0x2c2448,
    lit: 0.24,
    tag: 'ch1_gumdrop_canal_boathouse',
  });
  // Tier 2 waterfront Round Corner Tower hugging Gumdrop St SE curve (respects Dual-Grid 1t sidewalk at z=24!)
  b.carve(204, 30, 209, 34, F.SIDEWALK);
  b.fill(192, 25, 203, 34);
  b.walls(192, 25, 203, 34, WALL.BUILDING, 9.2);
  polyBackdrop(192, 25, 204, 35, {
    height: 9.2,
    color: 0x356480,
    roofKind: 'mansard',
    roofColor: 0x1e384a,
    lit: 0.36,
    awningColor: 0x5ff2e0,
    shopfront: { color: 0xffe4b0, awningColor: 0x5ff2e0 },
    balconies: true,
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
  // Proud exterior lightbox strictly in front of z=24 doorway lintel (zero lintel clipping!)
  lightbox(160.5, 23.82, N, 'SNOOZLE SLEEP SHOP', { w: 4.8, h: 0.9, y: 3.55, color: 0xff7ac8 });
  b.prop('beacon', 162, 23, 1, 1, { rot: N, look: 'neon_marquee_kit', skin: 'snoozle' });
  b.prop('van', 166, 18, 1, 3, { rot: N, look: 'van_kit', skin: 'dreamwell' });
  b.prop('barrier', 166, 21, 1, 3); // full roadblock routing squad through Snoozle Sleep Shop!
  b.prop('crate', 165, 21, 1, 1, { color: 0x8f61bd }); // spilled HX-9 tester crate beside Dreamwell van (floating sign removed!)
  b.prop('shelf', 157, 31, 6, 1, { color: 0xffc9de });
  b.prop('shelf', 166, 31, 6, 1, { color: 0xffc9de });
  b.prop('counter', 173, 28, 1, 2, { color: 0xb784e0 });
  b.prop('terminal', 157, 26, 1, 1, { look: 'mannequin' });
  b.prop('pallet', 164, 28, 2, 1, { look: 'pillows' });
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
  // Sidewalk sandwich board off the shopfront glass pointing straight SOUTH into Snoozle Sleep Shop doorway!
  b.waysign('board', 158, 22, S, { face: WEST, text: 'DETOUR' });
  b.waysign('board', 177, 22, E, { text: 'RIVER' });
  b.nightlight(156, 26, '+x'); // Trap: Sleep shop nightlight

  // ------------------------------------------------------------------
  // 16. The River: Bayfront Promenade, Pier, Taffy Shop, Dispatch Tower & Night Ferry Terminal
  // ------------------------------------------------------------------
  // Clean waterfront shoreline carving (Dual-Grid riverfront clipped cleanly against F.WATER!)
  b.carve(222, 0, 233, 107, F.WATER);
  b.carve(196, 108, 238, 178, F.WATER);
  b.carve(190, 126, 195, 178, F.WATER);
  // Varied stepped far-bank maritime industrial skyline (6 distinct industrial:true silhouettes!) + Dot's 16 m Dispatch Tower!
  b.walls(234, 0, 239, 17, WALL.BUILDING, 6.4);
  b.walls(234, 18, 239, 34, WALL.BUILDING, 10.5);
  b.walls(234, 35, 239, 53, WALL.BUILDING, 7.4);
  b.walls(234, 54, 239, 71, WALL.BUILDING, 12.6);
  b.walls(234, 72, 239, 89, WALL.BUILDING, 6.4);
  b.walls(234, 90, 239, 107, WALL.BUILDING, 9.6);
  b.facadeStyle(234, 0, 239, 17, {
    color: 0x2d3254,
    roof: 0x1e2138,
    plain: true,
    industrial: true,
    storeys: 2,
  });
  b.facadeStyle(234, 18, 239, 34, {
    color: 0x3b3152,
    roof: 0x261f38,
    plain: true,
    industrial: true,
    storeys: 3,
  });
  b.facadeStyle(234, 35, 239, 53, {
    color: 0x253e52,
    roof: 0x182b3a,
    plain: true,
    industrial: true,
    storeys: 2,
  });
  b.facadeStyle(234, 54, 239, 71, {
    color: 0x42334a,
    roof: 0x2b2030,
    plain: true,
    industrial: true,
    storeys: 3,
  });
  b.facadeStyle(234, 72, 239, 89, {
    color: 0x28384d,
    roof: 0x1a2636,
    plain: true,
    industrial: true,
    storeys: 2,
  });
  b.facadeStyle(234, 90, 239, 107, {
    color: 0x342f54,
    roof: 0x221e38,
    plain: true,
    industrial: true,
    storeys: 3,
  });
  b.deco('clocktower', 236.5, 44.5, { w: 2, h: 16, color: 0xe8e3f0, text: 'DISPATCH' });

  lay.zone('promenade', {
    x: 210,
    z: 20,
    w: 12,
    d: 53,
    floor: F.SIDEWALK,
    dressing: 'waterfront',
  });
  b.paint(219, 22, 221, 72, F.CONCRETE);
  b.surfaceZone(210, 20, 221, 72, 'canal_quay');
  for (const [x, z] of [
    [218, 28],
    [218, 45],
    [218, 62],
  ])
    b.prop('tree', x, z);
  b.prop('beacon', 220, 44, 1, 1, { look: 'telescope' });
  // Harbor edge bollards, double-globe iron canal lamps & lifering posts along Bayfront Promenade!
  for (const [wz, skin] of [
    [21, 'bollard'],
    [24, 'bollard'],
    [32, 'canal_lamp_double'],
    [38, 'lifering_post'],
    [42, 'bollard'],
    [50, 'canal_lamp_double'],
    [56, 'bollard'],
    [60, 'bollard'],
    [64, 'lifering_post'],
    [70, 'canal_lamp_double'],
  ] as const)
    b.prop('beacon', 221, wz, 1, 1, { rot: WEST, look: 'waterfront_kit', skin });
  // Draped maritime anchor-chain harbor balustrades along Bayfront Promenade (River Pier throat z=44..48 wide open!)
  for (const [rz, rd] of [
    [25, 7],
    [33, 5],
    [51, 5],
    [57, 3],
    [65, 5],
  ] as const)
    b.prop('barrier', 221, rz, 1, rd, {
      rot: WEST,
      look: 'harbor_rail_kit',
      skin: 'bayfront_chain',
    });
  b.prop('bench', 216, 30, 1, 2, { rot: E, look: 'bench_kit', skin: 'canal_timber' });
  b.prop('bench', 219, 39, 1, 2, { rot: E, look: 'bench_kit', skin: 'canal_timber' });
  b.prop('bench', 219, 48, 1, 2, { rot: E, look: 'bench_kit', skin: 'canal_timber' });
  b.prop('bench', 216, 54, 1, 2, { rot: E, look: 'bench_kit', skin: 'canal_timber' });
  b.prop('dumpster', 210, 50);
  b.prop('dumpster', 210, 51);
  b.label('BAYFRONT PROMENADE', 215.5, 34, 18, CREAM, N);
  for (const z of [28, 38, 48, 58, 68]) b.lamp(220.4, z);
  b.waysign('board', 214, 28, S, { text: 'FERRY' });
  b.density(210, 20, 221, 72, 1.3);

  // River Pier overlooking Dot's Dispatch Tower
  lay.zone('river_pier', { x: 222, z: 45, w: 8, d: 3, floor: F.CONCRETE, dressing: 'waterfront' });
  b.surfaceZone(222, 45, 229, 47, 'canal_quay');
  b.prop('beacon', 225, 45, 1, 1, { rot: S, look: 'waterfront_kit', skin: 'bollard' });
  b.prop('beacon', 228, 47, 1, 1, { rot: N, look: 'waterfront_kit', skin: 'lifering_post' });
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
  // Proud exterior harbor marquee strictly in front of z=73 doorway lintel (zero lintel clipping!)
  lightbox(216.5, 72.75, N, 'NIGHT FERRY TERMINAL', { w: 6.2, h: 1.0, y: 3.55, color: 0x5ff2e0 });
  b.carve(199, 86, 201, 86, F.CONCRETE);
  const freightStairs = b.door(199, 86, 201, 86, 'shutter', 'FREIGHT STAIRS');
  b.prop('counter', 201, 75, 1, 6, { color: 0x2f5f78 });
  b.prop('cabin', 203, 75, 2, 1, { rot: S, look: 'ticket_booth_kit', skin: 'ferry_ticket' });
  b.prop('bench', 206, 77, 3, 1, { rot: S, look: 'bench_kit', skin: 'transit_slat' });
  b.prop('bench', 206, 82, 3, 1, { rot: N, look: 'bench_kit', skin: 'transit_slat' });
  b.prop('bench', 213, 82, 3, 1, { rot: N, look: 'bench_kit', skin: 'transit_slat' });
  b.prop('crate', 219, 75, 1, 1, { color: 0x5c4a72 });
  b.prop('pallet', 218, 83, 2, 1);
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
  // Raised to wall eye-level y=2.6 (was floating on floor at y=0.5!)
  lightbox(221.4, 79.5, WEST, 'NO SAILINGS', {
    w: 3.0,
    h: 0.9,
    y: 2.6,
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
  // 17. Siding Yard (rail_yard), Wharf Halt (wharf_halt shelter + signal gantry!) & Freight Bridge WEST
  // ------------------------------------------------------------------
  lay.zone('siding_yard', {
    x: 198,
    z: 87,
    w: 20,
    d: 14,
    floor: F.CONCRETE,
    dressing: 'rail_yard',
  });
  b.fill(208, 87, 208, 89);
  b.fill(211, 87, 211, 89);
  b.walls(208, 87, 208, 89, WALL.BUILDING, STOREY + PARAPET);
  b.walls(211, 87, 211, 89, WALL.BUILDING, STOREY + PARAPET);
  b.stairs(209, 87, 210, 89, '-z');
  b.prop('container', 198, 91, 6, 2, { color: 0x2a7470, look: 'boxcar' });
  b.prop('container', 204, 91, 6, 2, { color: 0x354a7a, look: 'boxcar' });
  b.prop('container', 209, 96, 6, 2, { color: 0x6a3a78, look: 'boxcar' });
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
  // Grounded masonry abutments at lv0 between staggered alleys + continuous deck-level steel through-truss girders (ZERO floating gap!)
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
  // Continuous deck-seated steel through-truss girders (y: 0 sits directly on deck curb, zero floating gap!)
  for (const [x0, x1] of [
    [158, 170],
    [170, 183],
    [183, 196],
  ]) {
    b.deco('truss', x0, 84.08, { x1, z1: 84.08, y: 0, h: 2.3 });
    b.deco('truss', x0, 86.92, { x1, z1: 86.92, y: 0, h: 2.3 });
  }
  b.prop('hopper', 203, 79, 8, 2, { color: 0x8a4a78 });
  b.prop('bench', 197, 76, 2, 1, { rot: S, look: 'tram_shelter_kit', skin: 'wharf_halt' });
  b.prop('bench', 197, 84, 2, 1, { rot: N, look: 'bench_kit', skin: 'transit_slat' });
  b.prop('pillar', 196, 83, 1, 1, { rot: WEST, look: 'signal_gantry_kit', skin: 'wharf_caution' });
  // Low tactical sandbag cover (<= 1.1 m) preserving sweeping Sightline #3 west to Art-Deco Depot Tower!
  b.prop('barrier', 184, 84, 1, 1, { look: 'sandbags' });
  b.prop('barrier', 170, 86, 1, 1, { look: 'sandbags' });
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
  // 18. Mallow Junction Freight Yard (rail_yard + signal gantries + catenary poles!) & Brick Signal Box (CP3)
  // ------------------------------------------------------------------
  lay.zone('mallow_junction', {
    x: 142,
    z: 68,
    w: 17,
    d: 39,
    floor: F.CONCRETE,
    dressing: 'rail_yard',
  });
  // Dark unlit industrial warehouse backdrop framing Mallow Junction ("industrial dark", lit: 0.0, plain: true -> corrugated bays!)
  polyBackdrop(143, 108, 158, 118, {
    height: 10.5,
    color: 0x2a2748,
    lit: 0.0,
    plain: true,
    tag: 'ch1_mallow_dark_warehouse',
  });
  // Proper 1-storey stair parapet walls at the Freight Bridge mouth (eliminates the 14 m skyscraper pillars!)
  b.fill(155, 83, 158, 83);
  b.fill(155, 87, 158, 87);
  b.walls(155, 83, 158, 83, WALL.BUILDING, STOREY + PARAPET);
  b.walls(155, 87, 158, 87, WALL.BUILDING, STOREY + PARAPET);
  b.stairs(155, 84, 158, 86, '+x'); // stairs down from Freight Bridge west end!
  // Rail signal gantries, yard floodlight & overhead catenary masts framing the dark Mallow Junction rail yard!
  b.prop('pillar', 153, 82, 1, 1, { rot: S, look: 'signal_gantry_kit', skin: 'junction_stop' });
  b.prop('pillar', 154, 88, 1, 1, { rot: N, look: 'signal_gantry_kit', skin: 'wharf_caution' });
  b.prop('beacon', 153, 98, 1, 1, { rot: WEST, look: 'floodlight_tower_kit', skin: 'depot' });
  b.prop('pillar', 144, 70, 1, 1, { rot: S, look: 'signal_gantry_kit', skin: 'semaphore' });
  b.prop('pillar', 143, 88, 1, 1, { rot: E, look: 'catenary_pole_kit', skin: 'galvanized' });
  b.prop('pillar', 143, 100, 1, 1, { rot: E, look: 'catenary_pole_kit', skin: 'galvanized' });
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

  // Brick Signal Box Safe Room embedded in the railway embankment (Checkpoint 3, x=130..140, z=72..80)
  b.facadeStyle(129, 71, 141, 81, { color: 0x6e3a42, roof: 0x3b2026, plain: true, storeys: 1 });
  lightbox(142.15, 75.5, E, 'SIGNAL BOX', { w: 3.6, h: 0.9, y: 3.2, color: 0xffd43b });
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
