// Chapter 1: "Last Stop" — Downtown Mallow Bay, 3:20 a.m. in the rain.
// Brief: docs/campaign.md, "Chapter 1: Last Stop". Way signs and story props: docs/wayfinding-and-story-props.md.
//
// FUNDAMENTAL REVAMP (240x180x3 storeys — Composable Prefabs, Grounded Bridges, Roofed Tunnels & L4D Flow):
//   - Built natively on Dual-Grid curved streets (`compileDualCity`) + 7 Ch1 BuildingPrefabs (`pizzeria_corner`,
//     `library_mezzanine`, `stair_tower`, `laundromat_24h`, `diner_retro`, `ferry_terminal`, `signal_box_embankment`,
//     plus pass-through `corner_shop` Kwik Mart) + `lay.railEmbankment`, 3x `lay.underpassTunnel`, `lay.parkingGarage`,
//     `lay.viaductBridge`, `lay.canalQuay`, `lay.townhouseRow`, and all 14 bespoke Ch1 PropBlueprints + 8 DressingKits.
//   - Zero unreachable tiles (non-walkable ballast crown on railway spine), zero open-sky tunnels (100% roofed
//     Rail Underpass, Towpath Arch, and Depot Freight Spur), zero floating ladders or unsupported bridges,
//     zero long straight roads >= 120 m (and <= 2 >= 80 m, zero chicane spam).
//
// DOUBLE-SPIRAL ROUTE AROUND TRANSIT DEPOT (19 m Art-Deco Tower at 115..121, 92..98, fogFar = 92 m):
//   Act 1 — Uptown & Garage Climb (1.1–1.5):
//     Suds & Bubbles 24h (NW start, spawns facing SOUTH toward CB radio, glowing chrome washers & street window) ->
//     Drying Yard flank loop -> tight S-curved Marshmallow Ave (Snoozle Billboard, pass-through Kwik Mart, 3 alarm cars) ->
//     Marshmallow Circle (wet cobble + curbed fountain island + Tier 2 Round Tower) -> Tony's Pizza (`pizzeria_corner`,
//     brick oven, Mochi's scooter, 2F fire-escape porch) -> Dogleg Crust Alley Courtyard -> Pell Plaza Forecourt
//     (Crescendo 1, 60 s scripted holdout, directly facing the Marshmallow Ave crashed bus+truck pile-up!) ->
//     3-Storey Parking Garage (`lay.parkingGarage`, plain concrete exterior, 5-tile vehicular `garage_ramp`s, dramatic
//     lv1 `b.open()` collapse chasm + rebar rim, dry Ramp 2 headhouse, lv2 Viewpoint Pier Sightline #1!) ->
//     Enclosed 3-Storey `stair_tower` down into City Hall Square.
//   Act 2 — Civic Core, Rooftops & Tram (1.6–1.8):
//     City Hall Square (neoclassical `civic_dome`, festival stage, 12 fog machines, curbed park) -> dressed Council Lane ->
//     Mallow Bay Public Library (`library_mezzanine`, double-height reading nave + lv1 gallery + fortified CP1) ->
//     Library Row 4-Fuse Sweep (staggered alleys, `laundromat_24h` Lather Laundry 2F + aerial catwalk bridge to grounded
//     3D Rooftop Loop with TWO wall-backed ladders, Pigeon Loft, Noodle Bar, grounded dumpster Fuse #4) ->
//     Cherry St Heritage Tram & grounded `viaductBridge` Footbridge (Crescendo 2, 90 s scripted holdout, south stair +
//     north ladder asymmetry, 2-mouth U-shaped Pie Lane).
//   Act 3 — Quiet Dread, Diner, Night Market & Boss (1.9–1.11a):
//     100% roofed Rail Underpass -> wet-cobble Clocktower Corner (3:00 clock, northward slipper trail, Sightline #2a) ->
//     Kettle Corner Diner (`diner_retro` + stocked walk-in pantry CP2) -> Diner Back Lot (Guard blockade, Sightline #2b) ->
//     Dogleg Kettle Lane -> Butterwick Night Market (serpentine stalls with mid-row cross-cuts + Market Office) ->
//     Food Court Boss Arena (Midnight Snacker! Direct archway sightline, raided doorless fridge, 4 crimson lantern posts,
//     mandatory `bossOpens` north shutter onto Lantern Canal).
//   Act 4 — Canal, River, Freight Bridge & Finale (1.12–1.20):
//     Paired South+North Lantern Canal (`lay.canalQuay` with 2 pedestrian footbridges, north-bank sniper cache, narrowboats,
//     individual pitched `lay.townhouseRow`s) -> 100% roofed dark Towpath Arch -> curved Gumdrop St -> jack-knifed
//     Dreamwell truck -> Snoozle Sleep Shop (giant plush sheep + HX-9 tester) -> stepped Bayfront Promenade (timber pier
//     boardwalk hub + pass-through Taffy Arcade + Dot's `dispatch_tower` across river) -> glazed `ferry_terminal`
//     overlooking `night_ferry` -> clear Siding Yard & dual-gated Wharf Halt -> grounded timber-deck `viaductBridge`
//     Freight Bridge WEST (mid-span passing bay, Callback #3 + Sightline #3!) -> dark flashlight Mallow Junction
//     (walk-through open boxcar cut) -> `signal_box_embankment` CP3 (glazed 2F watch tower overlooking Gerald!) ->
//     Depot Square (clean circular Brute kiting ring around Gerald's gatehouse) -> Maintenance Bay Big Hold On
//     (Lanes A/B/C, Popcorn Gatling, Shuttle No. 4 + second dead shuttle behind nest!).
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

  /** Stamp a solid exterior PolyBuilding backdrop block with parapets, rooftop clutter, shopfronts & balconies. */
  const polyBackdrop = (
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    opts: {
      height?: number;
      color?: number;
      roofColor?: number;
      roofKind?:
        | 'flat'
        | 'turret'
        | 'stepped'
        | 'mansard'
        | 'art_deco'
        | 'gable'
        | 'civic_dome'
        | 'pitched_hip'
        | 'sawtooth';
      stepHeight?: number;
      stepInset?: number;
      lit?: number;
      plain?: boolean;
      stepped?: boolean;
      parapet?: boolean;
      roofClutter?: boolean;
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
    b.walls(Math.floor(x0), Math.floor(z0), Math.ceil(x1) - 1, Math.ceil(z1) - 1, WALL.BUILDING, h);
    if (opts.round) {
      b.polyBuilding({
        ...buildRoundCornerPoly(x0, z0, x1, z1, opts.round, {
          arcRadius: opts.round.r ?? 3.0,
          arcSegs: 6,
          height: h,
          color: col,
          roofKind: opts.roofKind,
          roofColor: opts.roofColor ?? 0x312c52,
          awningColor: opts.awningColor ?? 0xd96b43,
          turret: opts.roofKind === 'turret',
          shopfront: opts.shopfront,
          balconies: opts.balconies,
          pilasters: opts.pilasters,
          rooftopSign: opts.rooftopSign,
          autoCarve: opts.autoCarve,
          lit: opts.lit ?? 0.32,
          plain: opts.plain,
          tag: opts.tag,
        }),
        parapet: opts.parapet ?? true,
        roofClutter: opts.roofClutter ?? true,
      });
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
        parapet: opts.parapet ?? true,
        roofClutter: opts.roofClutter ?? true,
        tag: opts.tag,
      });
    }
  };

  // ==================================================================
  // LAYER 0: DUAL-GRID CURVED STREET NETWORK + WATER (40x30 macro-cells, 12 m each)
  //   - Marshmallow Ave swings tightly S->E->S->W->Circle->W->SE directly into Pell Plaza Forecourt
  //     (zero >= 80 m straight runs, directly framing the crashed bus+truck pile-up!).
  //   - Gumdrop St starts cleanly right at Towpath Arch's east mouth (r=2, c=24..26) — zero oval U-turn stub!
  // ==================================================================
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
      ___..___________________________________
      ___..________________________......__~~_
      ___...._________________......____...~~_
      _____..___________________________.._~~_
      _____..___________________________.._~~_
      ___....______________________________~~_
      ___..___________...__________________~~_
      __...___________..___________________~~_
      _..__________________________________~~_
      __...________________________________~~_
      ___..________________________________~~_
      __.._________________________________~~_
      __.._________________________________~~_
      _..__________________________________~~_
      _..__________________________________~~_
      _..._________________________________~~_
      __...________________________________~~_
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
  // LAYER 1: 6 DISTINCT DOWNTOWN NEIGHBORHOOD PALETTES, VARIED SKYLINE HEIGHTS & PARAPET ROOFS
  // ==================================================================
  // District 1: Warm Plum & Terracotta Uptown (Marshmallow Ave, Circle, Tony's Pizza, Crust Alley)
  b.facadeStyle(0, 6, 29, 108, {
    color: 0x5c3c6e,
    roof: 0x362244,
    storeys: 3,
    parapet: true,
    roofClutter: true,
  });
  b.facadeStyle(30, 6, 75, 101, {
    color: 0x7a435a,
    roof: 0x452436,
    storeys: 3,
    parapet: true,
    roofClutter: true,
  });
  b.facadeStyle(0, 109, 85, 179, {
    color: 0x464e72,
    roof: 0x2d324c,
    storeys: 3,
    parapet: true,
    roofClutter: true,
  });
  // District 2: Neoclassical Cream Limestone Civic Core (City Hall, Civic Arcade, Council Lane, Library)
  b.facadeStyle(86, 114, 159, 179, {
    color: 0x8e86a8,
    roof: 0x4e4866,
    storeys: 2,
    pilasters: true,
    parapet: true,
  });
  b.facadeStyle(160, 125, 195, 179, {
    color: 0x9e8c82,
    roof: 0x524640,
    storeys: 3,
    pilasters: true,
    parapet: true,
  });
  // District 3: Gritty Brick Back-Alleys & Vintage Cherry St Transit
  b.facadeStyle(159, 66, 197, 124, {
    color: 0x76424a,
    roof: 0x3a242c,
    storeys: 2,
    parapet: true,
    roofClutter: true,
  });
  b.facadeStyle(142, 35, 197, 65, {
    color: 0x784358,
    roof: 0x3f2534,
    storeys: 3,
    parapet: true,
    roofClutter: true,
  });
  // District 4: Heritage Clocktower & Retro Chrome Diner
  b.facadeStyle(76, 30, 127, 67, {
    color: 0x6b4a78,
    roof: 0x3c2948,
    storeys: 2,
    parapet: true,
  });
  // District 5: Warm Lantern Night Market & Canalfront Townhouses
  b.facadeStyle(36, 0, 127, 34, {
    color: 0x6e3a58,
    roof: 0x3d2236,
    storeys: 2,
    parapet: true,
  });
  // District 6: Coastal Lavender Retail, Maritime Ferry & Industrial Rail Yard
  b.facadeStyle(128, 0, 233, 35, {
    color: 0x5c488a,
    roof: 0x342a52,
    storeys: 2,
    parapet: true,
    roofClutter: true,
  });
  b.facadeStyle(198, 36, 233, 124, {
    color: 0x3b6682,
    roof: 0x243f52,
    storeys: 2,
    parapet: true,
    roofClutter: true,
  });
  // Cap un-styled default 13.6 m wall slivers beside & north of Ferry Terminal / Wharf Halt (`a4_07`, `a4_57`)
  b.walls(196, 63, 209, 78, WALL.BUILDING, 6.4);
  b.facadeStyle(196, 63, 209, 78, {
    color: 0x3b6682,
    roof: 0x243f52,
    storeys: 2,
    parapet: true,
    roofClutter: true,
  });
  b.walls(196, 52, 203, 62, WALL.BUILDING, 8.4);
  b.facadeStyle(196, 52, 203, 62, {
    color: 0x455a78,
    roof: 0x27354a,
    storeys: 2,
    parapet: true,
    roofClutter: true,
  });
  b.walls(196, 74, 199, 98, WALL.BUILDING, 4.2);
  b.facadeStyle(196, 74, 199, 98, {
    color: 0x3b6682,
    roof: 0x243f52,
    storeys: 1,
    parapet: true,
    roofClutter: true,
  });
  b.walls(220, 91, 221, 96, WALL.BUILDING, 4.2);
  b.facadeStyle(220, 91, 221, 96, {
    color: 0x3b6682,
    roof: 0x243f52,
    storeys: 1,
    parapet: true,
    roofClutter: true,
  });
  // Cap & dress Act 2 foreground blocks north of Cherry St / east of Railway & Library (`a2_60` maroon L-block!)
  b.walls(142, 34, 195, 51, WALL.BUILDING, 8.4);
  b.facadeStyle(142, 34, 195, 51, {
    color: 0x6b456e,
    roof: 0x362244,
    storeys: 2,
    parapet: true,
    roofClutter: true,
  });
  b.walls(142, 66, 158, 67, WALL.BUILDING, 6.4);
  b.facadeStyle(142, 66, 158, 67, {
    color: 0x5c4870,
    roof: 0x302642,
    storeys: 2,
    parapet: true,
    roofClutter: true,
  });
  b.facadeStyle(186, 126, 197, 158, {
    color: 0x6e4a66,
    roof: 0x382436,
    storeys: 2,
    parapet: true,
    roofClutter: true,
  });
  b.facadeStyle(146, 144, 161, 158, {
    color: 0x5c4870,
    roof: 0x302642,
    storeys: 2,
    parapet: true,
    roofClutter: true,
  });
  b.facadeStyle(76, 68, 158, 113, {
    color: 0x38344e,
    roof: 0x242236,
    storeys: 2,
    plain: true,
    industrial: true,
    parapet: true,
  });

  // Outer horizon skyline blocks (all roof-capped & varied 3–4 storeys)
  b.walls(0, 0, 5, 179, WALL.BUILDING, 12.6);
  b.walls(6, 153, 85, 179, WALL.BUILDING, 10.5);
  b.walls(140, 158, 189, 179, WALL.BUILDING, 12.6);

  // --- West of Marshmallow Avenue: Coherent Tiers 1–3 Night-City Streetscape ---
  // Tier 2 Round Corner Tower framing inner West pocket of Marshmallow Ave S-bend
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
      face: 'e',
    },
    tag: 'ch1_west_ave_tower',
  });
  // Tier 1 Brownstone townhouse strip along upper-west Marshmallow Ave (street-aligned gables!)
  lay.townhouseRow({
    x0: 4,
    z0: 36,
    x1: 11,
    z1: 52,
    axis: 'z',
    bayWidth: 6,
    heights: [8.4, 10.5],
    palette: [0x7e4d68, 0x5c426e],
    roofPalette: [0x3f2436, 0x2e2144],
    seed: 19,
  });
  // Tier 2 Round Corner Tower hugging the inner SE curve of lower Marshmallow Ave (south of Circle)
  b.fill(24, 74, 34, 86);
  b.walls(24, 74, 34, 86, WALL.BUILDING, 10.5);
  polyBackdrop(24, 74, 35, 87, {
    height: 10.5,
    color: 0x78446e,
    lit: 0.34,
    round: { nw: true, sw: true, r: 2.6 },
    awningColor: 0x2bb3c2,
    shopfront: { color: 0xffe4b0, awningColor: 0x2bb3c2 },
    balconies: true,
    tag: 'ch1_sw_circle_tower',
  });

  // --- Marshmallow Circle East Twin Landmark: Tier 2 Concentric Round Corner Tower ---
  // Trimmed to x<=40 (poly x1=41) so it NEVER bleeds an exterior facade into Burst Room 4 (x=42..46, z=43..47)!
  b.fill(30, 48, 40, 59);
  b.walls(30, 48, 40, 59, WALL.BUILDING, 10.5);
  polyBackdrop(30, 48, 41, 60, {
    height: 10.5,
    color: 0x824c68,
    lit: 0.4,
    round: { sw: true, r: 2.8 },
    awningColor: 0xff7ac8,
    shopfront: { color: 0xffe6b8, awningColor: 0xff7ac8 },
    balconies: true,
    tag: 'ch1_marshmallow_circle_hero',
  });

  // --- North of Lantern Canal (z=0..4): Individual Pitched Canalfront Townhouses (ZERO sideways barn roofs!) ---
  b.walls(0, 0, 35, 4, WALL.BUILDING, 8.4);
  lay.townhouseRow({ x0: 36, z0: 0, x1: 127, z1: 4, axis: 'x', bayWidth: 7, seed: 11 });
  lay.townhouseRow({ x0: 142, z0: 0, x1: 221, z1: 4, axis: 'x', bayWidth: 7, seed: 29 });

  // ==================================================================
  // LAYER 2: THE SPINE — SOLID RAILWAY EMBANKMENT (GAPS AT SIGNAL BOX -> ZERO RAILS IN 2F!)
  // ==================================================================
  lay.railEmbankment({
    id: 'rail_spine',
    axis: 'z',
    from: 0,
    to: 110,
    cross0: 128,
    cross1: 141,
    wallKind: WALL.ROCK,
    crownH: 0.55,
    tracks: 2,
    gaps: [{ start: 72, end: 80 }],
  });
  // Masonry stone end abutment capping the southern embankment terminus cleanly
  b.fill(128, 111, 141, 112);
  b.walls(128, 111, 141, 112, WALL.ROCK, STOREY);

  // ==================================================================
  // ZONE 1: SUDS & BUBBLES 24H LAUNDROMAT (START SAFE ROOM) & DRYING YARD FLANK LOOP
  //   - Player initial yaw = Math.PI (facing SOUTH +Z): spawns at north wall looking straight SOUTH
  //     at the glowing folding counter + CB Radio, weapon bench, glowing chrome washers & street window!
  // ==================================================================
  b.fill(5, 5, 17, 14);
  b.walls(5, 5, 17, 14, WALL.BUILDING, STOREY);
  b.facadeStyle(5, 5, 17, 14, {
    color: 0x5c4a78,
    roof: 0x2f2544,
    storeys: 1,
    parapet: true,
    roofClutter: true,
  });
  const laundromat = lay.zone('laundromat', {
    x: 6,
    z: 6,
    w: 11,
    d: 8,
    floor: F.SAFE,
    area: 'laundry',
    dressing: 'laundry',
  });
  // Full-height 4.2 m glazed streetfront bay merged cleanly up to shutter jamb (eliminates narrow center pier door!)
  b.carve(17, 10, 17, 13, F.SAFE);
  b.prop('barrier', 17, 10, 1, 4, { rot: 0, look: 'curtain_glass' });
  // East roller shutter exit onto Marshmallow Ave
  b.carve(17, 7, 17, 9, F.SAFE);
  const shutter = b.door(17, 7, 17, 9, 'shutter', 'SUDS & BUBBLES');
  // Commercial chrome washers, dryers, service folding counter, wire laundry carts, whiteboard & waiting bench!
  b.prop('counter', 6, 7, 1, 6, { rot: E, look: 'laundry_machine_kit', skin: 'washers' });
  b.prop('counter', 8, 13, 6, 1, { rot: N, look: 'laundry_machine_kit', skin: 'dryers' });
  b.prop('counter', 9, 10, 2, 1, { rot: N, look: 'laundry_machine_kit', skin: 'folding' });
  b.prop('crate', 6, 13, 1, 1, { rot: N, look: 'clothesline_kit', skin: 'laundry_cart' });
  b.prop('desk', 12, 6, 1, 1, { rot: S, look: 'safehouse_refuge_kit', skin: 'evac_whiteboard' });
  b.prop('crate', 14, 6, 1, 1, { rot: S, look: 'clothesline_kit', skin: 'detergent_pallet' });
  b.prop('bench', 10, 6, 2, 1, { rot: S, look: 'bench_kit', skin: 'transit_slat' });
  b.prop('terminal', 15, 6, 1, 1, { rot: S, look: 'vending_kit', skin: 'coffee' });
  b.prop('shelf', 6, 6, 3, 1, { rot: S, look: 'pantry_rack_kit', skin: 'fortified_supplies' });
  const cbRadio = b.obj('radio', 11, 10, 'Answer the CB radio');
  // Organized gear arranged along the folding counter & south bench (directly in sight on spawn!)
  b.pick('smg', 9, 11);
  b.pick('shotgun', 10, 11);
  b.pick('smg', 12, 11);
  b.pick('shotgun', 13, 11);
  b.pick('smg', 14, 11);
  b.pick('ammo', 8, 11);
  b.pick('ammo', 9, 12);
  b.pick('ammo', 10, 12);
  b.pick('bat', 13, 12);
  b.pick('bat', 14, 12);
  for (const z of [7, 8, 9, 10]) b.pick('medkit', 15, z);
  b.note(
    14,
    13,
    'Corkboard flyer',
    "SWEET DREAMS NIGHT! At 3 a.m. Dreamwell's gentle Hush mist drifts through downtown. Close your eyes, Mallow Bay. A rested city is a happy city!",
    'flyer',
  );
  b.label('SAFE ROOM', 11.5, 8.8, 20, RED);
  // Exterior storefront marquee mounted proud on east face (x=18.08 -> ZERO pillar slicing!)
  lightbox(18.08, 10.5, E, 'SUDS & BUBBLES', { w: 4.6, h: 1.0, y: 3.3, color: 0x5ff2e0 });
  b.lamp(9.5, 9.5);
  b.lamp(14.5, 9.5);
  void laundromat;

  // Drying Yard Flank Loop (crisscrossed clotheslines, rolling carts, detergent drums — ZERO centerline pole/crate clip!)
  lay.zone('drying_yard', {
    x: 6,
    z: 16,
    w: 11,
    d: 6,
    floor: F.CONCRETE,
    dressing: 'alley',
  });
  b.carve(17, 16, 17, 17, F.SIDEWALK); // north opening onto Marshmallow Ave
  b.carve(17, 20, 17, 21, F.SIDEWALK); // south opening onto Marshmallow Ave (flank loop!)
  b.prop('counter', 7, 16, 2, 1, { rot: S, look: 'laundry_machine_kit', skin: 'folding' });
  b.prop('beacon', 11, 16, 2, 1, { rot: S, look: 'clothesline_kit', skin: 'span' });
  b.prop('beacon', 13, 21, 2, 1, { rot: N, look: 'clothesline_kit', skin: 'span' });
  b.prop('crate', 15, 16, 1, 1, { rot: S, look: 'clothesline_kit', skin: 'laundry_cart' });
  b.prop('crate', 9, 21, 2, 1, { rot: N, look: 'clothesline_kit', skin: 'detergent_pallet' });
  b.prop('crate', 6, 16, 1, 1, { rot: E, look: 'clothesline_kit', skin: 'laundry_cart' });
  b.prop('barrel', 7, 21, 1, 1, { color: 0x74c0fc });
  b.pick('ammo', 12, 18);
  b.pick('firebomb', 8, 18);
  b.lamp(11.5, 16.3);
  b.lamp(11.5, 21.7);

  // ==================================================================
  // ZONE 2: CURVED MARSHMALLOW AVENUE, PASS-THROUGH KWIK MART & CONNECTED FORECOURT PILE-UP
  // ==================================================================
  b.areaStyle(18, 6, 41, 47, 'none', 'downtown_street');
  b.areaStyle(6, 48, 35, 107, 'none', 'downtown_street');

  // Street furniture strictly on curbs — zero vehicle/shelter overlap, zero gutter XING pole or duplicate hydrant!
  b.prop('beacon', 29, 10, 1, 1, { rot: WEST, look: 'street_furniture_kit', skin: 'payphone' });
  b.prop('beacon', 40, 28, 1, 1, { rot: WEST, look: 'street_furniture_kit', skin: 'newsbox' });
  b.prop('beacon', 29, 44, 1, 1, { rot: WEST, look: 'street_furniture_kit', skin: 'steam_vent' });
  b.prop('beacon', 18, 56, 1, 1, {
    rot: E,
    look: 'street_furniture_kit',
    skin: 'traffic_signal',
  });
  b.prop('beacon', 18, 7, 1, 1, { rot: E, look: 'neon_marquee_kit', skin: 'laundry' });
  b.waysign('board', 18, 14, S, { text: "TONY'S PIZZA" });

  // Single clean S-curve street billboard (eliminates 3-billboard clutter & east shopfront occlusion!)
  b.prop('billboard', 18, 42, 1, 4, {
    rot: E,
    look: 'rooftop_billboard_kit',
    skin: 'sweet_dreams',
  });

  // Vehicles along Marshmallow Ave S-bend & South approach (rich south L4D cover + clear curb lane!)
  b.prop('van', 26, 20, 3, 1, { rot: E, look: 'van_kit', skin: 'dreamwell' });
  b.prop('van', 36, 28, 1, 3, { rot: N, look: 'van_kit', skin: 'delivery' });
  b.prop('van', 24, 49, 1, 3, { rot: N, look: 'van_kit', skin: 'police' });
  b.prop('van', 14, 78, 1, 3, { rot: N, look: 'van_kit', skin: 'ambulance' });
  b.prop('van', 11, 95, 1, 3, { rot: S, look: 'van_kit', skin: 'delivery' });
  car(21, 14, N, 1, 2, 'taxi');
  alarmCar(33, 21, E, 2, 1);
  car(32, 32, N, 1, 2, 'dreamwell');
  alarmCar(28, 38, E, 2, 1);
  car(19, 46, N, 1, 2, 'police');
  car(10, 56, N, 1, 2, 'taxi');
  alarmCar(15, 74, N);
  car(9, 76, N, 1, 2, 'taxi');
  car(20, 80, S, 1, 2, 'dreamwell');
  car(10, 82, N, 1, 2, 'dreamwell');
  car(16, 89, S, 1, 2, 'taxi');
  car(9, 91, N, 1, 2, 'police');
  car(19, 94, S, 1, 2, 'taxi');
  car(16, 98, N, 1, 2, 'police');

  // Enrich South Marshmallow Ave (z=72..101) with curb cover, benches, traffic signal & warm streetlamps!
  // Barrier tucked on west curb (never interrupts center double-yellow stripes!)
  b.prop('bench', 8, 86, 1, 2, { rot: E, look: 'bench_kit', skin: 'transit_slat' });
  b.prop('bench', 22, 91, 1, 2, { rot: WEST, look: 'bench_kit', skin: 'transit_slat' });
  b.prop('barrier', 8, 89, 1, 2);
  b.prop('beacon', 8, 84, 1, 1, { rot: E, look: 'street_furniture_kit', skin: 'hydrant' });
  b.prop('beacon', 18, 99, 1, 1, {
    rot: WEST,
    look: 'street_furniture_kit',
    skin: 'traffic_signal',
  });
  b.prop('beacon', 22, 85, 1, 1, { rot: WEST, look: 'street_furniture_kit', skin: 'newsbox' });
  b.lamp(10.4, 83);
  b.lamp(20.4, 91);
  b.lamp(14.4, 99);

  b.prop('bench', 40, 37, 1, 2, { rot: WEST, look: 'bench_kit', skin: 'transit_slat' });
  b.deco('canopy', 40, 37, { x1: 41, z1: 39, y: 2.5, color: 0x5ff2e0 });
  b.pick('ammo', 39, 40);
  b.waysign('board', 20, 68, E, { text: 'PARKING' });

  // DRAMATIC MARSHMALLOW AVENUE PILE-UP: jackknifed city bus, maintenance truck, ambulance, angled cruisers & ROAD CLOSED!
  b.carve(18, 102, 26, 108, F.ASPHALT);
  b.fill(27, 102, 27, 108);
  b.walls(27, 102, 27, 108, WALL.FENCE, 1.1);
  b.prop('bus', 23, 102, 2, 6, { rot: S, look: 'transit_vehicle_kit', skin: 'city_bus' });
  b.prop('truck', 25, 103, 2, 5, {
    rot: N,
    look: 'transit_vehicle_kit',
    skin: 'depot_maintenance',
  });
  b.prop('van', 22, 105, 1, 3, { rot: 0.42, look: 'van_kit', skin: 'ambulance' });
  car(20, 102, 0.35, 1, 2, 'police');
  car(25, 108, -0.3, 2, 1, 'taxi');
  b.prop('rock', 25, 102, 2, 1, { rot: E, look: 'rubble_slab_kit', skin: 'road_cavein' });
  b.prop('rock', 21, 105, 1, 1, { rot: E, look: 'garage_shoring_kit', skin: 'fallen_slab' });
  b.prop('barrier', 23, 108, 2, 1, { look: 'sandbags' });
  b.prop('beacon', 20, 108, 1, 1, {
    rot: E,
    look: 'floodlight_tower_kit',
    skin: 'construction',
  });
  // Grounded twin slim steel_beam posts flanking ROAD CLOSED cleanly at outer left & right ends (zero lamp arms or center slice!)
  b.prop('pillar', 28, 104, 1, 1, { look: 'steel_beam' });
  b.prop('pillar', 28, 106, 1, 1, { look: 'steel_beam' });
  car(28, 102, 0.38, 2, 1, 'police');
  lightbox(28.55, 105.5, E, 'ROAD CLOSED', {
    w: 4.0,
    h: 0.75,
    y: 2.35,
    color: 0xffd43b,
    color2: 0x2b1824,
  });
  b.pick('ammo', 19, 104);
  b.pick('rattle', 19, 106);

  // Smooth curved slipper trail down Marshmallow Avenue via dualTrack()!
  const aveSlippers = dualTrack(
    city.layer,
    [
      [1, 3],
      [3, 3],
      [3, 5],
      [6, 5],
      [6, 3],
      [8, 2],
      [10, 3],
    ],
    { arcSteps: 4, laneOffset: 1.2 },
  );
  for (let i = 0; i < aveSlippers.length - 1; i += 2) {
    const [ax, az] = aveSlippers[i];
    const [bx, bz] = aveSlippers[Math.min(aveSlippers.length - 1, i + 1)];
    b.trail(ax, az, Math.atan2(bx - ax, bz - az));
  }
  b.density(6, 6, 41, 107, 1.1);
  b.density(18, 10, 41, 35, 1.8);

  // Kwik Mart (pass-through corner_shop prefab + glowing KWIK MART 24H exterior fascia + stocked convenience aisles!)
  lay.stamp('corner_shop', {
    x: 34,
    z: 10,
    rot: 180,
    skin: 'kwik_mart',
    doors: { front: 'open', back: 'open' },
    as: 'kwik_mart',
  });
  b.carve(36, 17, 41, 18, F.SIDEWALK); // south storefront apron onto Marshmallow Ave
  b.carve(31, 9, 41, 9, F.CONCRETE); // narrow back delivery flank loop rejoining avenue at x=30!
  b.carve(30, 9, 31, 17, F.SIDEWALK);
  lightbox(38.5, 17.85, S, 'KWIK MART 24H', {
    w: 4.8,
    h: 0.95,
    y: 3.3,
    color: 0x5ff2e0,
    color2: 0x2b1840,
  });
  // Back-wall cooler only (keeps upgraded `corner_shop` stocked aisles & SNACKS sign 100% unobstructed!)
  b.prop('terminal', 40, 11, 1, 1, { rot: S, look: 'convenience_mart_kit', skin: 'drink_cooler' });
  lightbox(38.5, 11.15, S, 'SNACKS & DRINKS', {
    w: 3.2,
    h: 0.7,
    y: 2.7,
    color: 0x5ff2e0,
    color2: 0x1a1433,
  });
  b.prop('beacon', 36, 18, 1, 1, { rot: S, look: 'street_furniture_kit', skin: 'newsbox' });
  // Flanking curb lamp clear of south doorway (dual-city doorway lamp at 39,18.6 filtered at end!)
  b.lamp(35.2, 18.4);
  b.pick('medkit', 39, 13);
  b.pick('ammo', 38, 15);

  // ==================================================================
  // ZONE 3: MARSHMALLOW CIRCLE, TONY'S PIZZA (`pizzeria_corner`) & DOGLEG CRUST ALLEY
  // ==================================================================
  b.carve(18, 60, 35, 71, F.ASPHALT);
  b.surfaceZone(18, 60, 35, 71, 'wet_cobble', { round: true });
  b.paint(24, 63, 29, 68, F.SIDEWALK);
  b.prop('fountain', 26, 65, 2, 2);
  b.prop('bench', 24, 65, 1, 2, { rot: WEST, look: 'bench_kit', skin: 'park_iron' });
  b.prop('bench', 29, 65, 1, 2, { rot: E, look: 'bench_kit', skin: 'park_iron' });
  b.prop('bush', 24, 63);
  b.prop('tree', 29, 63);
  b.prop('tree', 24, 68);
  b.prop('bush', 29, 68);
  // Plaza lamps placed strictly clear of corner tree canopies `(29,63)` & `(24,68)` and bushes!
  b.lamp(24.8, 63.8);
  b.lamp(26.5, 63.3);
  b.lamp(27.5, 68.7);
  b.lamp(29.2, 68.2);
  b.prop('desk', 34, 64, 1, 1, { rot: WEST, look: 'pizzeria_dining_kit', skin: 'table_checkered' });
  b.prop('desk', 34, 69, 1, 1, { rot: WEST, look: 'pizzeria_dining_kit', skin: 'table_checkered' });
  car(19, 65, N, 1, 2, 'taxi');
  b.waysign('neon', 34, 60, E, { wall: '-z', text: "TONY'S PIZZA" });

  // Tony's Pizza (`pizzeria_corner` 14x12x2 prefab: 2F glazed windows + 4 checkered dining sets, brick oven, scooter!)
  const tonys = lay.stamp('pizzeria_corner', {
    x: 36,
    z: 63,
    rot: 0,
    skin: 'tonys_pizza',
    doors: { front: 'open', north: 'walled', back: 'open', upper_back: 'open' },
    as: 'tonys',
  });
  b.areaStyle(37, 64, 48, 73, 'pizzeria', 'pizzeria');
  b.level(1);
  b.areaStyle(37, 64, 48, 73, 'pizzeria', 'pizzeria');
  b.level(0);
  // Domed brick wood-fired pizza oven + marble prep bar + stocked pie rack!
  b.prop('gen', 45, 73, 1, 1, { rot: N, look: 'pizza_oven_kit', skin: 'brick' });
  b.prop('counter', 43, 73, 2, 1, { rot: N, look: 'pizzeria_dining_kit', skin: 'oven_prep_bar' });
  b.prop('shelf', 40, 73, 2, 1, { rot: N, look: 'pantry_rack_kit', skin: 'pie_racks' });
  // Mochi's retro delivery scooter parked proudly outside storefront on Marshmallow Circle (zero duplicate pole clip!)
  b.prop('crate', 35, 68, 1, 1, { rot: WEST, look: 'delivery_scooter_kit', skin: 'tonys' });
  lightbox(35.85, 66.5, WEST, "TONY'S PIZZA", { w: 4.8, h: 1.2, y: 3.4, color: 0xff7ac8 });
  // Boomstick & first Tier-2 Rifles behind counter + kitchen!
  b.pick('shotgun', 37, 71);
  b.pick('smg', 38, 71);
  b.pick('shotgun', 39, 71);
  b.pick('rifle', 40, 71);
  b.pick('rifle', 41, 71);
  b.pick('ammo', 42, 71);
  b.pick('ammo', 43, 71);
  b.pick('ammo', 44, 71);
  b.pick('medkit', 37, 72);
  b.pick('medkit', 38, 72);
  b.pick('firebomb', 42, 72);
  b.note(
    45,
    71,
    'Order spike',
    'Order 3:02 a.m. 2x large pineapple. Note: "pls hurry, my whole street is sleepwalking and they\'re all humming the same song??"',
    'spike',
  );
  // Bonus 2F loft loot & dining signage
  b.level(1);
  b.prop('bench', 45, 65, 2, 1, { rot: S, look: 'pizzeria_dining_kit', skin: 'booth_set' });
  b.pick('rifle', 38, 68);
  b.pick('ammo', 39, 68);
  b.level(0);
  void tonys;

  // Dogleg Crust Alley Courtyard (wall-mounted sconces instead of centerline lamps!)
  lay.alley({
    id: 'crust_north',
    axis: 'z',
    from: 70,
    to: 85,
    at: 53,
    width: 6,
    floor: F.CONCRETE,
    coverEvery: 8,
    lampsEvery: 0,
    seed: 41,
  });
  b.carve(50, 82, 64, 87, F.CONCRETE); // east dogleg jog
  // Explicitly set `dressing: 'alley'` across ALL of Crust Alley so areas.ts/arch.ts render grimy brick rear facades (zero mall glass!)
  b.areaStyle(50, 70, 64, 101, 'none', 'alley');
  lay.alley({
    id: 'crust_south',
    axis: 'z',
    from: 86,
    to: 101,
    at: 61,
    width: 7,
    floor: F.CONCRETE,
    coverEvery: 8,
    lampsEvery: 0,
    seed: 42,
  });
  // Grounded 2F Fire-Escape Balcony behind Tony's Pizza on slender steel column (NO 2x2 brick box!)
  b.prop('pillar', 51, 74, 1, 1, { look: 'steel_beam' });
  lay.viaductBridge({
    id: 'tonys_fire_escape',
    x0: 50,
    z0: 71,
    x1: 51,
    z1: 74,
    lv: 1,
    floor: F.CONCRETE,
    openSides: ['west', 'south'],
    railStyle: 'iron',
    pillars: true,
    pillarLook: 'steel_beam',
    lamps: false,
    approaches: [{ side: 'south', ladder: true, style: 'fire_escape' }],
  });
  b.prop('dumpster', 55, 82);
  b.prop('van', 59, 91, 1, 3, { rot: N, look: 'van_kit', skin: 'dreamwell' });
  b.prop('pallet', 58, 86, 2, 1);
  b.prop('barrel', 51, 86, 1, 1, { color: 0x6e4736 });
  // Wall-hugged alley lamps (eliminates centerline dogleg lamp & mid-alley steam pipe!)
  b.lamp(50.3, 78);
  b.lamp(56.5, 82.2);
  b.lamp(58.3, 92);
  b.lamp(64.7, 98);
  b.waysign('spray', 55, 73, S, { wall: '+x', text: 'PARKING' });
  b.waysign('spray', 64, 91, S, { wall: '+x', text: 'PARKING' });

  // Cohesive Tier 1 gable mid-block between Marshmallow Ave & Dogleg Crust Alley
  b.fill(36, 77, 49, 98);
  b.walls(36, 77, 49, 98, WALL.BUILDING, 8.4);
  b.facadeStyle(36, 77, 49, 98, {
    color: 0x354a7a,
    roof: 0x263457,
    roofKind: 'gable',
    ridgeAxis: 'z',
    storeys: 2,
  });
  b.bevel(36, 77, BEVEL.NW);

  // ==================================================================
  // ZONE 4: PELL PLAZA PARKING FORECOURT (CRESCENDO 1 — 60 s AUTHORED HOLDOUT!)
  //   - Directly faces Marshmallow Ave pile-up on west (x=27) & Crust Alley on north (x=58..64).
  //   - Lever seated RIGHT AT the grounded ticket booth window (zero isolated open-concrete lever!).
  // ==================================================================
  lay.zone('forecourt', {
    x: 28,
    z: 102,
    w: 39,
    d: 14,
    floor: F.CONCRETE,
    dressing: 'garage',
  });
  b.paint(33, 104, 52, 114, F.ASPHALT);
  // Landscaped curbed F.GRASS median planter island (keep east approach to booth & alarm lever 100% open!)
  b.paint(50, 107, 55, 109, F.GRASS);
  b.prop('tree', 50, 108);
  b.prop('bush', 55, 108);
  b.prop('bush', 51, 107);
  b.prop('bush', 54, 107);
  // Grounded parking ticket booth with boom arm + lever right at the booth service window!
  b.prop('cabin', 52, 108, 2, 1, { rot: N, look: 'ticket_booth_kit', skin: 'parking_boom' });
  const garageLever = b.obj('lever', 53, 109, 'Raise the garage barrier (ALARM!)');
  b.prop('beacon', 49, 109, 1, 1, { rot: N, look: 'waterfront_kit', skin: 'bollard' });
  b.prop('beacon', 56, 109, 1, 1, { rot: N, look: 'waterfront_kit', skin: 'bollard' });
  b.prop('beacon', 41, 114, 1, 1, { rot: N, look: 'neon_marquee_kit', skin: 'parking' });
  b.prop('barrier', 43, 115, 1, 1, {
    rot: N,
    look: 'garage_shoring_kit',
    skin: 'clearance_gantry',
  });
  b.prop('barrier', 49, 115, 1, 1, {
    rot: N,
    look: 'garage_shoring_kit',
    skin: 'clearance_gantry',
  });
  b.prop('beacon', 64, 112, 1, 1, {
    rot: WEST,
    look: 'floodlight_tower_kit',
    skin: 'construction',
  });
  lightbox(46.0, 115.85, N, 'PELL PLAZA PARKING', { w: 9.2, h: 1.4, y: 4.3, color: 0x5ff2e0 });
  // L4D tactical cover ring + queued evac vehicles & supply table for 60 s holdout!
  b.prop('barrier', 33, 108, 3, 1);
  b.prop('barrier', 43, 110, 3, 1);
  b.prop('barrier', 61, 107, 1, 3);
  b.prop('van', 36, 104, 3, 1, { rot: E, look: 'van_kit', skin: 'ambulance' });
  car(30, 104, 0.25, 1, 2, 'dreamwell');
  car(58, 104, N, 1, 2, 'taxi');
  b.prop('terminal', 57, 113, 1, 1, { look: 'console_kit', skin: 'industrial' });
  b.prop('desk', 64, 114, 2, 1, { rot: N, look: 'safehouse_refuge_kit', skin: 'supply_table' });
  b.prop('dumpster', 65, 102);
  b.pick('ammo', 32, 113);
  b.pick('ammo', 33, 113);
  b.pick('ammo', 65, 113);
  b.pick('ammo', 64, 113);
  b.pick('firebomb', 63, 113);
  for (const [x, z] of [
    [34, 109],
    [40, 111],
    [56, 103.5],
    [65, 109],
  ])
    b.lamp(x, z);

  // ==================================================================
  // ZONE 5: PELL PLAZA 3-STOREY PARKING GARAGE (`lay.parkingGarage`), COLLAPSE CHASM,
  //         VIEWPOINT PIER (SIGHTLINE #1!) & ENCLOSED 3-STOREY `stair_tower`
  // ==================================================================
  // Low 1-storey (4.2 m) civic & depot buffer roofs north, east & south of Pier so Sightline #1 sees
  // BOTH City Hall's civic_dome + 12 fog machines (SE) AND Art-Deco Depot Tower (NE) 100% unobstructed!
  b.walls(69, 102, 76, 115, WALL.BUILDING, 4.2);
  b.walls(77, 107, 127, 125, WALL.BUILDING, 4.2);
  b.walls(89, 126, 95, 134, WALL.BUILDING, 4.2);
  b.walls(78, 135, 95, 158, WALL.BUILDING, 4.2);
  b.facadeStyle(77, 107, 127, 125, {
    color: 0x4e4a6a,
    roof: 0x35324a,
    plain: true,
    parapet: true,
    storeys: 1,
  });
  b.facadeStyle(78, 135, 95, 158, {
    color: 0x4e4a6a,
    roof: 0x35324a,
    plain: true,
    parapet: true,
    storeys: 1,
  });

  // Compacted 35x27 concrete parking garage (watertight `roofHeadhouse: true`, 5-tile vehicular `garage_ramp`s,
  // dramatic `b.open()` lv1 collapse chasm, solid `parapet` roof deck!)
  const garage = lay.parkingGarage({
    id: 'pell_garage',
    x0: 42,
    z0: 116,
    x1: 76,
    z1: 142,
    decks: 3,
    color: 0x585b74,
    occupancy: 0.38,
    seed: 101,
    collapseHole: { x0: 52, z0: 120, x1: 60, z1: 126 },
    roofHeadhouse: true,
  });
  void garage;

  // Ground-floor garage entry shutter (north wall at z=116, x=44..48) + dramatic Lv0 collapse crash pile under chasm!
  b.level(0);
  b.carve(44, 116, 48, 116, F.INTERIOR);
  const garageDoor = b.door(44, 116, 48, 116, 'shutter', 'PELL PLAZA PARKING');
  // Lv0 impact debris pile directly beneath Lv1 collapse hole (varied singletons, zero twin clone pairs!)
  b.clearPropsIn(50, 119, 62, 127, 0);
  b.prop('rock', 54, 122, 2, 1, { rot: S, look: 'garage_shoring_kit', skin: 'fallen_slab' });
  b.prop('crate', 58, 124, 1, 1, { rot: WEST, look: 'garage_collapse_kit', skin: 'slab_chunk' });
  car(55, 125, 0.35, 1, 2, 'rust');
  b.prop('pillar', 51, 121, 1, 1, { rot: E, look: 'garage_shoring_kit', skin: 'shoring_jack' });
  b.prop('pillar', 61, 125, 1, 1, { rot: WEST, look: 'garage_shoring_kit', skin: 'shoring_jack' });
  b.pick('ammo', 44, 134);
  b.waysign('spray', 50, 117, E, { wall: '-z', text: 'LEVEL 2' });
  b.label('RAMP UP: LEVEL 2', 73, 124.2, 16, GOLD);
  b.waysign('spray', 75, 125, S, { wall: '+x', text: 'LEVEL 2' });
  b.lamp(46, 118);
  b.lamp(73, 125);

  // Garage Level 2 (lv1): lintel above ground shutter + varied non-clone collapse rim + full 4.20 m shoring jacks!
  b.level(1);
  b.fill(44, 116, 48, 116); // clean lintel over ground shutter
  b.railStyle(50, 118, 62, 128, 'none', 1); // keep jagged rebar collapse rim free of white pipe railings!
  // Fully varied asymmetric rubble singletons (zero identical twin pairs!)
  b.prop('barrier', 52, 119, 2, 1, { rot: S, look: 'garage_collapse_kit', skin: 'rebar_rim' });
  b.prop('rock', 56, 119, 1, 1, { rot: E, look: 'garage_shoring_kit', skin: 'fallen_slab' });
  b.prop('barrier', 59, 119, 2, 1, { look: 'sandbags' });
  b.prop('crate', 52, 127, 1, 1, { rot: N, look: 'garage_collapse_kit', skin: 'slab_chunk' });
  b.prop('barrier', 55, 127, 2, 1);
  b.prop('rock', 59, 127, 1, 1, { rot: WEST, look: 'garage_shoring_kit', skin: 'fallen_slab' });
  b.prop('pillar', 51, 122, 1, 1, { rot: WEST, look: 'garage_shoring_kit', skin: 'shoring_jack' });
  b.prop('pillar', 61, 124, 1, 1, { rot: E, look: 'garage_shoring_kit', skin: 'shoring_jack' });
  b.prop('beacon', 62, 125, 1, 1, {
    rot: WEST,
    look: 'floodlight_tower_kit',
    skin: 'construction',
  });
  // Pay Station along the forced south drive lane (clear auto-parked cars around station!)
  b.clearPropsIn(54, 134, 61, 139, 1);
  b.prop('desk', 55, 136, 2, 1, { look: 'desk_kit', skin: 'office' });
  b.prop('terminal', 58, 136, 1, 1, { look: 'console_kit', skin: 'industrial' });
  b.pick('medkit', 56, 138);
  b.pick('ammo', 59, 138);
  b.label('LEVEL 2', 73, 133.5, 20, GOLD);
  b.label('PAY STATION', 57, 134.5, 15, TEAL, WEST);
  b.label('RAMP UP: ROOF', 45, 134.2, 16, GOLD, S);
  b.waysign('spray', 68, 141, WEST, { wall: '+z', text: 'ROOF' });
  b.waysign('spray', 50, 141, WEST, { wall: '+z', text: 'ROOF' });
  b.waysign('board', 47, 133, N, { text: 'ROOF' });
  b.lamp(73, 134);
  b.lamp(57, 135);
  b.lamp(45, 134);

  // Garage Roof Deck (lv2) + Watertight Ramp 2 Headhouse (via `roofHeadhouse: true`) + Packed Evac Staging + Viewpoint Pier!
  b.level(2);
  b.areaStyle(42, 116, 76, 142, 'none', 'rooftop');

  // Solid 2-storey masonry support block under Viewpoint Pier (x=77..88, z=126..134)
  b.level(0);
  b.fill(77, 126, 88, 134);
  b.walls(77, 126, 88, 134, WALL.BUILDING, 8.4);
  b.facadeStyle(77, 126, 88, 134, {
    color: 0x585b74,
    roof: 0x3b3d52,
    plain: true,
    industrial: true,
    storeys: 2,
  });

  // Viewpoint Pier (lv2, x=77..88, z=126..134): solid concrete parapet on N/E/S, 100% open vista SE to City Hall & NE to Depot!
  lay.elevatedDeck({
    id: 'viewpoint_pier',
    lv: 2,
    x0: 77,
    z0: 126,
    x1: 88,
    z1: 134,
    floor: F.CONCRETE,
    openSides: ['west'],
    railStyle: 'parapet',
    pillars: false,
    cover: false,
    lamps: false,
  });
  b.level(2);
  b.areaStyle(77, 126, 88, 134, 'none', 'rooftop');
  // Packed rooftop Guard evac camp & abandoned vehicle queue (breaks 60 m concrete desert while keeping x>=71 open!)
  b.clearPropsIn(51, 119, 71, 139, 2);
  b.prop('tent', 52, 121, 3, 2, { rot: S, look: 'guard_post_kit', skin: 'command_tent' });
  b.prop('tent', 52, 130, 3, 2, { rot: E, look: 'guard_post_kit', skin: 'supply_depot' });
  b.prop('bench', 56, 121, 2, 1, { rot: S, look: 'depot_workshop_kit', skin: 'triage_cot' });
  b.prop('bench', 59, 121, 2, 1, { rot: S, look: 'depot_workshop_kit', skin: 'triage_cot' });
  b.prop('desk', 56, 124, 2, 1, { rot: N, look: 'safehouse_refuge_kit', skin: 'supply_table' });
  b.prop('barrier', 56, 128, 3, 1, { look: 'sandbags' });
  b.prop('barrier', 64, 132, 3, 1, { look: 'sandbags' });
  b.prop('truck', 66, 119, 4, 2, { rot: WEST, look: 'transit_vehicle_kit', skin: 'guard_cargo' });
  car(64, 123, N, 1, 2, 'police');
  car(68, 123, S, 1, 2, 'taxi');
  car(60, 126, 0.25, 1, 2, 'dreamwell');
  car(67, 135, N, 1, 2, 'police');
  car(58, 137, E, 2, 1, 'taxi');
  car(51, 139, E, 2, 1, 'dreamwell');
  b.prop('van', 62, 134, 3, 1, { rot: E, look: 'van_kit', skin: 'ambulance' });
  b.prop('van', 53, 136, 3, 1, { rot: E, look: 'van_kit', skin: 'delivery' });
  b.prop('beacon', 59, 127, 1, 1, { rot: E, look: 'floodlight_tower_kit', skin: 'guard' });
  b.prop('beacon', 68, 138, 1, 1, { rot: N, look: 'floodlight_tower_kit', skin: 'guard' });
  b.prop('pallet', 55, 133, 2, 1);
  // Skyline props strictly along WEST/NW edge of garage roof (100% clear of Sightline #1!)
  b.prop('pillar', 43, 117, 1, 1, { look: 'rooftop_skyline_kit', skin: 'water_tower' });
  b.prop('gen', 56, 117, 1, 1, { look: 'rooftop_skyline_kit', skin: 'vent_dome' });
  b.prop('pillar', 73, 117, 1, 1, { look: 'rooftop_skyline_kit', skin: 'chimney' });
  // Scenic Overlook Pier dressing: brass binoculars aimed at City Hall (E) & Depot Tower (N) + backlit skyline plaque + benches!
  b.prop('beacon', 87, 128, 1, 1, { rot: E, look: 'scenic_overlook_kit', skin: 'binoculars' });
  b.prop('beacon', 85, 126, 1, 1, { rot: N, look: 'scenic_overlook_kit', skin: 'binoculars' });
  b.prop('desk', 87, 131, 1, 2, { rot: WEST, look: 'scenic_overlook_kit', skin: 'skyline_plaque' });
  b.prop('bench', 81, 126, 2, 1, { rot: S, look: 'bench_kit', skin: 'park_iron' });
  b.prop('desk', 79, 134, 2, 1, { rot: N, look: 'safehouse_refuge_kit', skin: 'supply_table' });
  // Weapon cache neatly arranged beside SW Pier supply table (East & North skyline rails stay pristine!)
  b.pick('rifle', 78, 132);
  b.pick('shotgun', 78, 133);
  b.pick('rifle', 79, 132);
  b.pick('smg', 79, 133);
  b.pick('ammo', 80, 132);
  b.pick('ammo', 80, 133);
  b.pick('firebomb', 81, 132);
  // Crisp illuminated STAIR TOWER sign right above the Lv2 headhouse doorway (duplicate floor stencil removed!)
  lightbox(74.0, 142.85, N, 'STAIR TOWER', {
    w: 4.4,
    h: 0.9,
    y: 3.15,
    color: 0xffd43b,
    color2: 0x2b2540,
  });
  b.waysign('board', 66, 129, E, { text: 'VIEWPOINT' });
  b.waysign('board', 78, 130, WEST, { text: 'STAIR TOWER' });
  b.waysign('board', 75, 139, S, { text: 'LIBRARY' });
  // Pier lamps tucked at WEST parapet corners so east/SE skyline sightline to City Hall dome stays 100% unobstructed!
  for (const [x, z] of [
    [45, 120],
    [60, 120],
    [72, 120],
    [77.6, 126.6],
    [77.6, 133.4],
  ])
    b.lamp(x, z);
  b.level(0);

  // Enclosed 3-Storey Switchback `stair_tower` positioned south of Garage Roof (x=70..77, z=143..152, strictly west of
  // Viewpoint Pier so Sightline #1 SE to City Hall civic_dome is 100% unobstructed!):
  //   - rot: 180 -> roof_south opens NORTH directly onto Garage Roof (x=73..74, z=142)
  //   - ground_west rotates EAST at x=77, z=144..145 opening into the civic colonnade toward City Hall Square!
  lay.stamp('stair_tower', {
    x: 70,
    z: 143,
    rot: 180,
    skin: 'garage_concrete',
    doors: {
      ground_east: 'walled',
      mid_north: 'walled',
      roof_west: 'walled',
      roof_east: 'walled',
    },
    as: 'garage_stairs',
  });
  // Sheltered civic colonnade exit from Stair Tower east door into City Hall Square (real colonnade pillars + evac desk!)
  b.carve(78, 143, 95, 146, F.INTERIOR);
  b.areaStyle(78, 143, 95, 146, 'garage', 'garage');
  for (const px of [80, 86, 92]) {
    b.prop('pillar', px, 143, 1, 1, { look: 'steel_beam' });
    b.prop('pillar', px, 146, 1, 1, { look: 'steel_beam' });
  }
  b.prop('desk', 83, 143, 2, 1, { rot: S, look: 'safehouse_refuge_kit', skin: 'supply_table' });
  b.prop('shelf', 88, 146, 2, 1, { rot: N, look: 'safehouse_refuge_kit', skin: 'evac_whiteboard' });
  b.prop('bench', 83, 146, 2, 1, { rot: N, look: 'bench_kit', skin: 'transit_slat' });
  b.prop('beacon', 95, 143, 1, 1, { rot: E, look: 'waterfront_kit', skin: 'bollard' });
  b.prop('beacon', 95, 146, 1, 1, { rot: E, look: 'waterfront_kit', skin: 'bollard' });
  b.waysign('spray', 81, 143, E, { wall: '-z', text: 'CITY HALL' });
  b.waysign('spray', 91, 146, E, { wall: '+z', text: 'LIBRARY' });
  lightbox(95.85, 144.5, E, 'CITY HALL SQUARE', { w: 4.6, h: 0.9, y: 3.3, color: 0xfff1c9 });
  b.lamp(82, 144.5);
  b.lamp(90, 144.5);

  // ==================================================================
  // ZONE 6: CITY HALL SQUARE (`civic_dome` + FESTIVAL STAGE + 12 FOG MACHINES),
  //         COUNCIL LANE CIVIC ARCADE & `library_mezzanine` (CP1)
  // ==================================================================
  lay.zone('city_hall_sq', {
    x: 96,
    z: 120,
    w: 39,
    d: 39,
    floor: F.SIDEWALK,
    dressing: 'civic_festival',
  });
  b.surfaceZone(96, 120, 134, 158, 'wet_cobble');
  lay.park({
    id: 'city_hall_lawn',
    x0: 100,
    z0: 122,
    x1: 130,
    z1: 137,
    pathWidth: 3,
    foliage: 'tree',
    density: 0.25,
    benches: true,
    dress: true,
    lamps: true,
    seed: 61,
  });
  // Curated trees, iron park benches, bushes & festival banners balancing BOTH west and east lawns!
  b.prop('tree', 103, 125);
  b.prop('tree', 109, 124);
  b.prop('tree', 104, 134);
  b.prop('bush', 102, 123);
  b.prop('bush', 110, 126);
  b.prop('bush', 108, 135);
  b.prop('bench', 105, 126, 2, 1, { rot: S, look: 'bench_kit', skin: 'park_iron' });
  b.prop('bench', 105, 132, 2, 1, { rot: N, look: 'bench_kit', skin: 'park_iron' });
  b.prop('desk', 110, 132, 2, 1, { rot: E, look: 'festival_stage_kit', skin: 'banner_stand' });
  b.prop('tree', 122, 125);
  b.prop('tree', 127, 127);
  b.prop('tree', 123, 134);
  b.prop('bush', 121, 124);
  b.prop('bush', 128, 135);
  b.prop('bench', 120, 132, 2, 1, { rot: S, look: 'bench_kit', skin: 'park_iron' });
  b.prop('bench', 126, 123, 2, 1, { rot: S, look: 'bench_kit', skin: 'park_iron' });
  b.prop('desk', 125, 131, 2, 1, { rot: WEST, look: 'festival_stage_kit', skin: 'banner_stand' });
  b.prop('fountain', 114, 140, 3, 3, { big: true });
  // Dress central plaza apron flanking the fountain with festival patio tables & seating
  b.prop('desk', 109, 143, 2, 1, { rot: S, look: 'pizzeria_dining_kit', skin: 'table_checkered' });
  b.prop('desk', 119, 143, 2, 1, { rot: S, look: 'pizzeria_dining_kit', skin: 'table_checkered' });
  car(97, 130, 0.3, 1, 2, 'police');
  b.prop('van', 132, 125, 1, 3, { rot: 0.2, look: 'van_kit', skin: 'ambulance' });
  b.prop('barrier', 98, 141, 3, 1, { rot: S, look: 'harbor_rail_kit', skin: 'civic_balustrade' });
  b.prop('barrier', 128, 141, 3, 1, { rot: S, look: 'harbor_rail_kit', skin: 'civic_balustrade' });
  b.prop('bench', 104, 142, 3, 1, { rot: S, look: 'bench_kit', skin: 'park_iron' });
  b.prop('bench', 123, 142, 3, 1, { rot: S, look: 'bench_kit', skin: 'park_iron' });

  // Sweet Dreams Night full festival stage (raised stage riser, concert PA speaker stacks, single truss towers & seating!)
  b.prop('counter', 114, 146, 3, 1, {
    rot: N,
    look: 'festival_stage_full_kit',
    skin: 'stage_riser',
  });
  b.prop('beacon', 112, 146, 1, 1, {
    rot: N,
    look: 'festival_stage_full_kit',
    skin: 'speaker_stack',
  });
  b.prop('beacon', 118, 146, 1, 1, {
    rot: N,
    look: 'festival_stage_full_kit',
    skin: 'speaker_stack',
  });
  b.prop('beacon', 108, 148, 1, 1, {
    rot: N,
    look: 'festival_stage_full_kit',
    skin: 'stage_truss',
  });
  b.prop('beacon', 122, 148, 1, 1, {
    rot: N,
    look: 'festival_stage_full_kit',
    skin: 'stage_truss',
  });
  b.prop('bench', 106, 145, 3, 1, { rot: S, look: 'festival_stage_kit', skin: 'folding_chairs' });
  b.prop('bench', 121, 145, 3, 1, { rot: S, look: 'festival_stage_kit', skin: 'folding_chairs' });
  b.prop('desk', 101, 146, 2, 1, { rot: E, look: 'festival_stage_kit', skin: 'banner_stand' });
  b.prop('desk', 128, 146, 2, 1, { rot: WEST, look: 'festival_stage_kit', skin: 'banner_stand' });
  // Flush west-wall festival billboard (eliminates bare billboard back facing plaza!)
  b.prop('billboard', 96, 152, 1, 4, {
    rot: E,
    look: 'rooftop_billboard_kit',
    skin: 'sweet_dreams',
  });
  b.prop('beacon', 101, 151, 1, 1, { rot: E, look: 'floodlight_tower_kit', skin: 'dreamwell' });
  b.prop('beacon', 130, 151, 1, 1, { rot: WEST, look: 'floodlight_tower_kit', skin: 'dreamwell' });

  // City Hall steps & 12 Dreamwell fog machines in 3 staggered dramatic clusters (no rigid ruler-straight row!)
  b.paint(98, 148, 133, 158, F.CONCRETE);
  for (const [fx, fz] of [
    [104, 151],
    [106, 152],
    [105, 154],
    [108, 153],
    [112, 154],
    [114, 155],
    [117, 155],
    [119, 154],
    [123, 153],
    [125, 151],
    [126, 154],
    [128, 152],
  ])
    b.prop('gen', fx, fz, 1, 1, { look: 'fogmachine' });
  b.deco('portico', 115.5, 158.2, {
    w: 16,
    d: 3,
    h: 7.4,
    rot: Math.PI,
    text: 'SWEET DREAMS NIGHT',
    color: 0xd8cfe0,
    color2: 0xff7ac8,
  });
  // Mounted high on attic parapet (y: 11.55) completely ABOVE portico pediment peak -> zero "BAY" occlusion!
  lightbox(115.5, 158.85, N, 'MALLOW BAY CITY HALL', {
    w: 12,
    h: 1.5,
    y: 11.55,
    color: 0xfff1c9,
    color2: 0x1a1433,
  });
  b.prop('beacon', 97, 148);
  lightbox(97.57, 148.5, WEST, 'SPONSORED BY DREAMWELL', {
    w: 5.4,
    h: 1.0,
    y: 3.0,
    color: 0xffc2eb,
    color2: 0x1a1433,
  });

  // City Hall grand neoclassical building (`civic_dome` PolyBuilding — ZERO residential apartment windows!)
  // Preserves exact CITY HALL label relation (115, 148) -> [94..136, 159..165] for areas.ts FACADE_RULES!
  b.fill(94, 159, 136, 166);
  b.walls(94, 159, 136, 166, WALL.BUILDING, 11.4);
  b.walls(86, 159, 93, 166, WALL.BUILDING, 9.6);
  b.walls(137, 156, 145, 166, WALL.BUILDING, 9.6);
  b.facadeStyle(86, 156, 145, 166, {
    color: 0xcfc7db,
    roof: 0x5c5472,
    plain: true,
    pilasters: true,
    parapet: true,
    storeys: 3,
  });
  polyBackdrop(101, 159, 130, 167, {
    height: 11.4,
    color: 0xe6dff2,
    roofColor: 0x5aa0a8,
    roofKind: 'civic_dome',
    pilasters: true,
    plain: true,
    parapet: true,
    roofClutter: false,
    lit: 0.52,
    tag: 'ch1_city_hall_civic_dome',
  });
  b.note(
    127,
    153,
    'Clipboard by fog unit #12',
    'Fog units calibrated to Dreamwell spec. Dr. W. Lowell requested postponement: "HX-9 not ready." Request denied. G. Pell. Proceed 3:00 a.m.',
    'clipboard',
  );
  b.pick('ammo', 115, 144);
  b.pick('ammo', 98, 144);
  b.waysign('board', 97, 144, E, { text: 'LIBRARY' });
  // Flanking civic lamps & warm portico uplights (ZERO lamp dead-center bisecting portico banner!)
  for (const [x, z] of [
    [102, 132],
    [131, 132],
    [102, 148],
    [129, 148],
    [106.5, 155],
    [124.5, 155],
    [133, 144],
  ])
    b.lamp(x, z);

  // Neoclassical pilastered wings framing City Hall Square & Dogleg Council Lane
  polyBackdrop(135, 120, 147, 132, {
    height: 8.4,
    color: 0x9b92b8,
    roofKind: 'mansard',
    roofColor: 0x3b3654,
    pilasters: true,
    lit: 0.3,
    tag: 'ch1_city_hall_east_wing',
  });
  polyBackdrop(116, 112, 135, 120, {
    height: 6.4,
    color: 0x8a84a8,
    pilasters: true,
    lit: 0.24,
    stepped: true,
    tag: 'ch1_city_hall_north_civic',
  });

  // Dressed Cobble Council Lane Civic Arcade connecting City Hall Sq -> Library front entrance (100% clear doorway!)
  b.carve(135, 133, 149, 137, F.SIDEWALK);
  b.carve(145, 133, 149, 143, F.SIDEWALK);
  b.carve(150, 136, 161, 141, F.SIDEWALK);
  b.surfaceZone(135, 133, 161, 143, 'wet_cobble');
  b.areaStyle(135, 133, 161, 143, 'none', 'downtown_street');
  b.prop('bench', 139, 133, 2, 1, { rot: S, look: 'bench_kit', skin: 'park_iron' });
  b.prop('desk', 142, 137, 1, 1, { rot: N, look: 'pizzeria_dining_kit', skin: 'table_checkered' });
  b.prop('beacon', 145, 133, 1, 1, { rot: S, look: 'street_furniture_kit', skin: 'hydrant' });
  b.prop('crate', 149, 137, 1, 1, { rot: WEST, look: 'delivery_scooter_kit', skin: 'mint' });
  b.prop('beacon', 148, 142, 1, 1, { rot: WEST, look: 'street_furniture_kit', skin: 'payphone' });
  b.prop('bench', 152, 141, 2, 1, { rot: N, look: 'bench_kit', skin: 'park_iron' });
  b.prop('desk', 153, 136, 1, 1, { rot: S, look: 'pizzeria_dining_kit', skin: 'table_checkered' });
  b.prop('beacon', 155, 136, 1, 1, { rot: S, look: 'street_furniture_kit', skin: 'newsbox' });
  b.prop('beacon', 161, 136, 1, 1, { rot: WEST, look: 'waterfront_kit', skin: 'bollard' });
  b.prop('beacon', 161, 140, 1, 1, { rot: WEST, look: 'waterfront_kit', skin: 'bollard' });
  polyBackdrop(135, 138, 145, 155, {
    height: 9.2,
    color: 0x9b8db8,
    roofKind: 'mansard',
    roofColor: 0x3b3654,
    lit: 0.34,
    pilasters: true,
    shopfront: { color: 0xffe4b0, awningColor: 0xffd43b },
    balconies: true,
    tag: 'ch1_council_round_tower',
  });
  b.lamp(140, 133.4);
  b.lamp(148.6, 140);
  b.lamp(155, 136.4);
  b.pick('medkit', 146, 141);
  b.pick('ammo', 147, 142);

  // Mallow Bay Public Library (`library_mezzanine` 24x18x2 prefab + Double-Height Nave + Library Furniture + Refuge CP1!)
  const library = lay.stamp('library_mezzanine', {
    x: 162,
    z: 126,
    rot: 0,
    skin: 'mallow_library',
    as: 'library',
  });
  b.areaStyle(163, 133, 184, 142, 'library_hall', 'grand_library');
  b.areaStyle(166, 127, 180, 131, 'safe_room', 'safe_room');
  b.level(1);
  b.areaStyle(163, 133, 184, 142, 'library_hall', 'grand_library');
  b.level(0);
  // `library_mezzanine` prefab natively mounts the centered PUBLIC LIBRARY fascia sign above the stone entrance arch!
  b.deco('chandelier', 170, 137.5, { w: 3.6, y: 7.0 });
  b.deco('chandelier', 178, 137.5, { w: 3.6, y: 7.0 });
  // Rich 1F library furniture (circulation desk, reading armchairs, rolling book cart & east stacks!)
  b.prop('counter', 166, 140, 2, 1, {
    rot: N,
    look: 'library_furniture_kit',
    skin: 'circulation_desk',
  });
  b.prop('bench', 164, 135, 1, 1, {
    rot: E,
    look: 'library_furniture_kit',
    skin: 'reading_armchair',
  });
  b.prop('bench', 182, 140, 1, 1, {
    rot: WEST,
    look: 'library_furniture_kit',
    skin: 'reading_armchair',
  });
  b.prop('desk', 174, 140, 1, 1, { rot: N, look: 'library_furniture_kit', skin: 'book_cart' });
  b.prop('shelf', 182, 136, 1, 2, {
    rot: WEST,
    look: 'library_furniture_kit',
    skin: 'double_stack',
  });
  b.note(
    166,
    141,
    'Sticky note on the returns desk',
    "Anyone who dozed off in the reading room got up at 3 and walked out. The ones still reading are fine. Note to self: overdue fines are not tonight's problem.",
  );
  b.nightlight(184, 134, '-x'); // Trap: Library nightlight
  // Bonus lv1 Mezzanine Gallery furniture & loot (rewards vertical exploration!)
  b.level(1);
  b.prop('bench', 165, 134, 1, 1, {
    rot: S,
    look: 'library_furniture_kit',
    skin: 'reading_armchair',
  });
  b.prop('desk', 178, 134, 1, 1, { rot: S, look: 'library_furniture_kit', skin: 'book_cart' });
  b.pick('rifle', 169, 134);
  b.pick('ammo', 171, 134);
  b.pick('firebomb', 176, 134);
  b.level(0);

  // Fortified Library Checkpoint 1 Safe Room (x=166..180, z=127..131 — dressed survivor refuge!)
  const libraryEntry = library.doors.safe_entry;
  const libraryDoor = library.doors.back;
  const librarySwitch = b.obj('lever', 169, 128, 'Open the back door');
  b.prop('shelf', 166, 130, 2, 1, { rot: N, look: 'pantry_rack_kit', skin: 'fortified_supplies' });
  b.prop('desk', 169, 131, 2, 1, { rot: N, look: 'safehouse_refuge_kit', skin: 'supply_table' });
  b.prop('desk', 176, 131, 2, 1, { rot: N, look: 'safehouse_refuge_kit', skin: 'supply_table' });
  b.prop('shelf', 171, 127, 2, 1, { rot: S, look: 'safehouse_refuge_kit', skin: 'gun_rack' });
  b.prop('shelf', 175, 127, 2, 1, {
    rot: S,
    look: 'safehouse_refuge_kit',
    skin: 'evac_whiteboard',
  });
  b.prop('bench', 179, 128, 1, 2, { rot: WEST, look: 'safehouse_refuge_kit', skin: 'folding_cot' });
  // Compact CP1 supply clusters tucked directly against supply tables & gun rack (no 2-lane floor runway!)
  b.pick('medkit', 169, 130);
  b.pick('medkit', 170, 130);
  b.pick('armor', 176, 130);
  b.pick('rifle', 171, 128);
  b.pick('shotgun', 172, 128);
  b.pick('smg', 173, 128);
  b.pick('rifle', 174, 128);
  b.pick('ammo', 175, 130);
  b.pick('ammo', 177, 130);
  b.pick('rattle', 178, 130);

  // ==================================================================
  // ZONE 7: LIBRARY ROW BACK ALLEYS (4-FUSE SWEEP), `laundromat_24h` (LATHER LAUNDRY)
  //         & GROUNDED 3D ROOFTOP LOOP (ZERO CENTERLINE ALLEY LAMPS OR WAFER SLIVERS!)
  // ==================================================================
  lay.alley({
    id: 'south_cross',
    axis: 'x',
    from: 162,
    to: 194,
    at: 121,
    width: 5,
    floor: F.CONCRETE,
    coverEvery: 0,
    lampsEvery: 0,
  });
  b.carve(172, 124, 174, 125, F.CONCRETE); // connect Library Back Door shutter (z=126) cleanly into South Cross Alley!
  // Staggered back-alley maze (lampsEvery: 0 -> ZERO centerline lamp poles; wall-hugged alley sconces below!)
  lay.alley({
    id: 'lib_alley_w',
    axis: 'z',
    from: 86,
    to: 120,
    at: 164,
    width: 5,
    floor: F.CONCRETE,
    coverEvery: 10,
    lampsEvery: 0,
  });
  lay.alley({
    id: 'lib_alley_e',
    axis: 'z',
    from: 86,
    to: 120,
    at: 192,
    width: 5,
    floor: F.CONCRETE,
    coverEvery: 10,
    lampsEvery: 0,
  });
  lay.alley({
    id: 'lib_alley_nw',
    axis: 'z',
    from: 65,
    to: 85,
    at: 169,
    width: 5,
    floor: F.CONCRETE,
    coverEvery: 10,
    lampsEvery: 0,
  });
  lay.alley({
    id: 'lib_alley_ne',
    axis: 'z',
    from: 65,
    to: 85,
    at: 183,
    width: 5,
    floor: F.CONCRETE,
    coverEvery: 10,
    lampsEvery: 0,
  });
  // Mid cross-alleys north & south of the grounded Rooftop Block (169..188, 90..97 stays 100% solid 1-storey!)
  b.carve(162, 85, 194, 87, F.CONCRETE);
  b.carve(166, 99, 190, 101, F.CONCRETE);
  b.areaStyle(162, 85, 194, 87, 'none', 'alley');
  b.areaStyle(166, 99, 190, 101, 'none', 'alley');
  // Wall-hugged alley sconces along brick facades (never centerline!)
  for (const [lx, lz] of [
    [168, 123.7],
    [182, 123.7],
    [162.3, 112],
    [162.3, 98],
    [194.7, 112],
    [194.7, 96],
    [167.3, 76],
    [185.7, 76],
  ])
    b.lamp(lx, lz);

  // Enrich back alleys with wall-hugged service clutter (dumpsters, pallets, carts, newsboxes — breaks long empty slabs!)
  b.prop('dumpster', 162, 118, 1, 2, { rot: E });
  b.prop('pallet', 165, 106, 1, 2);
  b.prop('crate', 162, 92, 1, 1, { rot: E, look: 'clothesline_kit', skin: 'laundry_cart' });
  b.prop('dumpster', 194, 102, 1, 2, { rot: WEST });
  b.prop('pallet', 191, 96, 1, 2);
  b.prop('crate', 185, 73, 1, 1, { color: 0x7d5536 });
  b.prop('barrel', 185, 74, 1, 1, { color: 0x3b6e8c });
  b.prop('beacon', 167, 81, 1, 1, { rot: E, look: 'street_furniture_kit', skin: 'newsbox' });

  // Cozy Noodle Bar alcove along NW Alley (`noodle_bar` dressing + ramen counter, stools, dining table & lanterns!)
  b.carve(161, 70, 165, 76, F.TILES);
  b.carve(166, 72, 166, 74, F.TILES);
  b.areaStyle(161, 70, 165, 76, 'pizzeria', 'noodle_bar');
  b.prop('counter', 162, 70, 3, 1, { rot: S, look: 'noodle_bar_kit', skin: 'ramen_counter' });
  b.prop('bench', 162, 71, 3, 1, { rot: N, look: 'noodle_bar_kit', skin: 'bar_stools' });
  b.prop('desk', 162, 75, 2, 1, { rot: N, look: 'pizzeria_dining_kit', skin: 'table_checkered' });
  b.prop('beacon', 165, 70, 1, 1, { rot: WEST, look: 'noodle_bar_kit', skin: 'chochin_stand' });
  b.prop('beacon', 161, 75, 1, 1, { rot: E, look: 'noodle_bar_kit', skin: 'chochin_stand' });
  b.prop('gen', 161, 70, 1, 1, { look: 'souppot' });
  lightbox(166.15, 73.0, E, 'RAMEN & NOODLES', {
    w: 4.8,
    h: 0.85,
    y: 3.1,
    color: 0xffd43b,
    color2: 0x7a1c28,
  });
  b.pick('medkit', 165, 75);
  b.pick('machete', 164, 75);
  b.lamp(163.5, 73.5);

  // Low-rise brick heights (incl. 159..161, 82..87 = 4.2 m -> ELIMINATES Mallow Junction 1-tile brick wafer!)
  b.walls(159, 65, 195, 81, WALL.BUILDING, 6.4);
  b.walls(159, 82, 161, 87, WALL.BUILDING, 4.2);
  b.walls(159, 88, 195, 98, WALL.BUILDING, 4.2);
  b.walls(159, 102, 161, 106, WALL.BUILDING, 4.2);

  // Lather Laundry (`laundromat_24h` 12x9x2 prefab: furnished 1F/2F, framed 2F catwalk exit, zero indoor alley pipes!)
  const lather = lay.stamp('laundromat_24h', {
    x: 171,
    z: 105,
    rot: 0,
    skin: 'lather_laundry',
    doors: { front: 'open', west: 'open', north: 'open', upper_north: 'open' },
    as: 'lather',
  });
  void lather;
  b.carve(167, 108, 170, 109, F.CONCRETE); // link west door to Library Row alley
  b.carve(175, 102, 176, 104, F.CONCRETE); // link north door to mid cross alley
  b.carve(175, 114, 177, 119, F.CONCRETE); // link south front door to South Cross Alley!
  b.prop('crate', 177, 106, 1, 1, { rot: S, look: 'clothesline_kit', skin: 'laundry_cart' });
  // Mount LATHER LAUNDRY storefront lightbox cleanly above ground-floor SOUTH entrance (keeps 2F catwalk sky 100% clear!)
  lightbox(176.5, 114.2, S, 'LATHER LAUNDRY', { w: 5.2, h: 0.95, y: 3.3, color: 0x5ff2e0 });
  b.prop('beacon', 168, 107, 1, 1, { rot: WEST, look: 'neon_marquee_kit', skin: 'laundry' });
  b.pick('medkit', 173, 111);
  b.pick('armor', 175, 111);
  b.waysign('spray', 181, 111, N, { wall: '+x', text: 'STOREROOM' });
  b.waysign('spray', 166, 110, E, { wall: '+x', text: 'LATHER LAUNDRY' });
  b.waysign('neon', 166, 103, S, { wall: '+x' });

  // Lather Laundry lv1 Storeroom (strictly indoor `laundry` dressing -> zero puddles!) + Aerial Catwalk onto Rooftops!
  b.level(1);
  b.areaStyle(172, 106, 181, 112, 'laundry', 'laundry');
  b.clearPropsIn(174, 105, 177, 107, 1); // keep 2F north catwalk threshold 100% unobstructed!
  b.prop('crate', 172, 107, 1, 1, { rot: E, look: 'clothesline_kit', skin: 'detergent_pallet' });
  b.prop('crate', 179, 108, 1, 1, { rot: WEST, look: 'clothesline_kit', skin: 'laundry_cart' });
  b.item('fuse', 'fuse', 173, 109, 'fuse'); // Fuse #2
  lay.viaductBridge({
    id: 'lather_rooftop_catwalk',
    x0: 175,
    z0: 98,
    x1: 176,
    z1: 104,
    lv: 1,
    floor: F.CONCRETE,
    openSides: ['north', 'south'],
    railStyle: 'iron',
    pillars: true,
    pillarLook: 'steel_beam',
    lamps: false,
  });
  b.level(0);

  // Grounded 3D Library Row Rooftop Loop (lv1 over 100% solid 1-storey brick building 169..188, 89..97!)
  b.fill(169, 89, 188, 97);
  b.walls(169, 89, 188, 97, WALL.BUILDING, STOREY);
  b.facadeStyle(169, 89, 188, 97, { color: 0x76424a, roof: 0x3a242c, storeys: 1 });
  lay.elevatedDeck({
    id: 'library_rooftops',
    lv: 1,
    x0: 169,
    z0: 89,
    x1: 188,
    z1: 97,
    floor: F.CONCRETE,
    openSides: ['south'],
    railStyle: 'parapet',
    pillars: false,
    cover: false,
    lamps: false,
  });
  // TWO 100% wall-anchored fire-escape drop ladders (east Wash Alley + west Library Row -> true vertical loop!)
  b.level(0);
  b.carve(167, 92, 168, 94, F.CONCRETE); // recessed brick ladder alcove connecting Library Row (x=166) to west ladder!
  b.carve(189, 92, 189, 94, F.CONCRETE); // recessed east ladder bay connecting Wash Alley (x=190) cleanly to east wall!
  b.ladder(189, 93, '-x', F.CONCRETE, 'fire_escape'); // leans directly on solid brick wall (188, 93)!
  b.ladder(168, 93, '+x', F.CONCRETE, 'fire_escape'); // leans directly on solid brick wall (169, 93)!
  b.waysign('spray', 194, 95, N, { wall: '+x', text: 'FIRE ESCAPE' });

  // Rooftop Props, Pigeon Loft (`pigeon_loft_kit` w/ Callback #3 detail!), Clotheslines, Supply Table, Logbook & Fuse #3!
  b.level(1);
  b.areaStyle(169, 89, 188, 97, 'none', 'rooftop');
  b.item('fuse', 'fuse', 187, 93, 'fuse'); // Fuse #3 right by East Fire Escape top!
  b.prop('gen', 171, 90, 2, 2, { look: 'hvac' });
  b.prop('gen', 184, 90, 2, 2, { look: 'hvac' });
  b.prop('pillar', 170, 95, 1, 1, { look: 'rooftop_skyline_kit', skin: 'water_tower' });
  b.prop('gen', 181, 90, 1, 1, { look: 'rooftop_skyline_kit', skin: 'skylight' });
  b.prop('gen', 180, 95, 1, 1, { look: 'rooftop_skyline_kit', skin: 'vent_dome' });
  b.prop('beacon', 173, 95, 2, 1, { rot: N, look: 'clothesline_kit', skin: 'span' });
  b.prop('desk', 183, 95, 2, 1, { rot: N, look: 'safehouse_refuge_kit', skin: 'supply_table' });
  b.prop('crate', 175, 93, 1, 1, { color: 0x6e4736 });
  b.prop('cabin', 176, 90, 3, 2, { rot: S, look: 'pigeon_loft_kit', skin: 'coop' });
  b.deco('critters', 177.5, 91, { text: 'pigeon', y: 2.5 });
  b.note(
    179,
    92,
    'Pigeon loft logbook',
    '3:04 a.m. The whole block came out in pyjamas, eyes shut, slippers on. Walked right under the loft. Not one of them looked up. Birds are fine.',
    'book',
  );
  b.pick('rifle', 171, 95);
  b.pick('ammo', 172, 95);
  b.pick('medkit', 185, 95);
  b.pick('ammo', 184, 94);
  b.pick('firebomb', 177, 94);
  b.level(0);

  // Alley Fuse #1 (East Wash Alley JUNCTION BOX) & Fuse #4 (South Cross Alley beside dumpster + junction box!)
  b.deco('junctionbox', 194, 88.5, { rot: WEST, text: 'JUNCTION BOX' });
  b.item('fuse', 'fuse', 193, 88, 'fuse'); // Fuse #1
  b.waysign('spray', 167, 99, E, { wall: '-z', text: 'JUNCTION BOX' });
  b.prop('dumpster', 186, 120);
  b.deco('junctionbox', 188, 120.2, { rot: S, text: 'JUNCTION BOX' });
  b.item('fuse', 'fuse', 188, 121, 'fuse'); // Fuse #4 (beside dumpster in south cross alley — story match!)

  b.pick('ammo', 163, 115);
  b.pick('ammo', 193, 116);
  b.pick('ammo', 169, 72);
  b.waysign('spray', 166, 90, N, { wall: '+x', text: 'CHERRY ST TRAM' });
  b.waysign('spray', 190, 90, N, { wall: '-x', text: 'CHERRY ST TRAM' });

  // ==================================================================
  // ZONE 8: CHERRY STREET HERITAGE TRAM STOP & GROUNDED FOOTBRIDGE (CRESCENDO 2 — 90 s!)
  // ==================================================================
  lay.zone('cherry_tram', {
    x: 145,
    z: 52,
    w: 35,
    d: 14,
    floor: F.CONCRETE,
    dressing: 'transit',
  });
  // Corner entrance from NE Alley into Cherry St south edge (145..183 = 39 tiles = 78 m < 80 m!)
  b.carve(180, 62, 183, 65, F.CONCRETE);

  // Uniform tram roadway + crisp platform curbs along full length
  b.paint(145, 55, 179, 60, F.ASPHALT);
  b.paint(145, 61, 179, 65, F.SIDEWALK);
  b.paint(145, 52, 179, 54, F.SIDEWALK);
  // Seamless flush grooved streetcar rails running CONTINUOUSLY through Rail Underpass (never chop off mid-tunnel!)
  b.rail(127, 57.5, 179, 57.5);
  b.prop('bus', 148, 56, 12, 3, { color: CHERRY, look: 'tram' });
  b.prop('van', 173, 55, 3, 1, { look: 'van_kit', skin: 'police' });

  // Heritage tram shelters set back on south platform (z=64 facing NORTH across wide boarding apron -> ZERO curb jam!)
  b.prop('bench', 151, 64, 3, 1, { rot: N, look: 'tram_shelter_kit', skin: 'cherry_heritage' });
  b.prop('barrier', 154, 61, 3, 1, { rot: N, look: 'harbor_rail_kit', skin: 'tram_guard' });
  b.prop('bench', 171, 64, 3, 1, { rot: N, look: 'tram_shelter_kit', skin: 'cherry_heritage' });
  b.prop('barrier', 175, 61, 3, 1, { rot: N, look: 'harbor_rail_kit', skin: 'tram_guard' });
  for (const x of [150, 160, 170, 178])
    b.prop('pillar', x, 53, 1, 1, { rot: S, look: 'catenary_pole_kit', skin: 'cherry_iron' });

  // Tram control box & Guard evac supply tables (compact 4-item cluster right at table, zero sidewalk farm!)
  b.prop('terminal', 159, 62, 1, 1, { rot: N, look: 'console_kit', skin: 'industrial' });
  const tramLever = b.obj('lever', 160, 62, 'Power up the tram line (the bell is LOUD)');
  b.prop('desk', 149, 65, 2, 1, { rot: N, look: 'safehouse_refuge_kit', skin: 'supply_table' });
  b.prop('shelf', 156, 65, 2, 1, { rot: N, look: 'safehouse_refuge_kit', skin: 'gun_rack' });
  b.pick('medkit', 149, 64);
  b.pick('ammo', 156, 64);
  b.pick('launcher', 148, 65);
  b.pick('rattle', 155, 65);
  b.waysign('board', 162, 63, E, { text: 'FOOTBRIDGE' });

  // Grounded Tram Footbridge (`lay.viaductBridge`: Brute-safe piers, outer-edge lamps, south stairs + north drop ladder)
  lay.viaductBridge({
    id: 'tram_footbridge',
    x0: 164,
    z0: 55,
    x1: 168,
    z1: 60,
    lv: 1,
    floor: F.CONCRETE,
    openSides: ['north', 'south'],
    railStyle: 'iron',
    pillars: true,
    pillarEvery: 4,
    pillarLook: 'steel_beam',
    lamps: true,
    approaches: [
      { side: 'south', len: 3, width: 3, style: 'steel_stairs', cheekWalls: true },
      { side: 'north', ladder: true, style: 'fire_escape' },
    ],
  });
  b.level(1);
  // Sandbag cover tucked 1 tile inward off bridge edge (zero overhang from below!)
  b.prop('barrier', 165, 57, 1, 2, { look: 'sandbags' });
  b.pick('ammo', 166, 57);
  b.pick('ammo', 167, 58);
  b.level(0);
  // Dress Tram Footbridge south stairwell entrance (clear of lv1 bridge soffit!)
  b.waysign('spray', 163, 62, S, { wall: '+x', text: 'FOOTBRIDGE' });
  b.waysign('spray', 169, 62, S, { wall: '-x', text: 'FOOTBRIDGE' });
  b.prop('beacon', 164, 64, 1, 1, { rot: S, look: 'waterfront_kit', skin: 'bollard' });
  b.prop('beacon', 168, 64, 1, 1, { rot: S, look: 'waterfront_kit', skin: 'bollard' });
  lightbox(166.0, 64.15, S, 'TRAM FOOTBRIDGE', { w: 4.0, h: 0.8, y: 2.85, color: 0xffd43b });

  // Two-Mouth U-Shaped Pie Lane north of Cherry St (`bakery_lane` dressing + bistro cafe tables + warm festoons!)
  b.carve(152, 44, 155, 51, F.CONCRETE); // west mouth
  b.carve(171, 44, 174, 51, F.CONCRETE); // east mouth
  b.carve(152, 44, 174, 47, F.CONCRETE); // north U-connector
  b.areaStyle(152, 44, 174, 51, 'none', 'bakery_lane');
  b.prop('desk', 159, 44, 1, 1, { rot: S, look: 'pizzeria_dining_kit', skin: 'table_checkered' });
  b.prop('desk', 166, 44, 1, 1, { rot: S, look: 'pizzeria_dining_kit', skin: 'table_checkered' });
  b.prop('desk', 152, 48, 1, 1, { rot: E, look: 'pizzeria_dining_kit', skin: 'table_checkered' });
  b.prop('desk', 174, 48, 1, 1, {
    rot: WEST,
    look: 'pizzeria_dining_kit',
    skin: 'table_checkered',
  });
  b.prop('crate', 156, 44, 1, 1, { color: 0x8f6448 });
  b.prop('pallet', 169, 44, 2, 1);
  b.deco('lanterns', 153.5, 45.5, { x1: 173.5, z1: 45.5, h: 3.3 });
  lightbox(163.0, 44.15, S, 'PIE LANE BAKERY', {
    w: 4.4,
    h: 0.85,
    y: 3.1,
    color: 0xffd43b,
    color2: 0x452436,
  });
  b.pick('ammo', 163, 45);
  b.pick('firebomb', 153, 45);
  // Wall-edge sconces (zero centerline parking-lot poles!)
  b.lamp(152.3, 48);
  b.lamp(163, 44.3);
  b.lamp(174.7, 48);
  polyBackdrop(156, 48, 171, 52, {
    height: 8.4,
    color: 0x6b4578,
    roofKind: 'mansard',
    roofColor: 0x2f2544,
    shopfront: { color: 0xffe4b0, awningColor: 0xc8324b },
    balconies: true,
    lit: 0.32,
    tag: 'ch1_cherry_tram_terrace',
  });
  for (const x of [148, 158, 170, 178]) b.lamp(x, 64.7);

  // ==================================================================
  // ZONE 9: 100% ROOFED RAIL UNDERPASS (VAULT RIBS + CAGE SCONCES + SOLID VIADUCT CREST) & CLOCKTOWER CORNER
  // ==================================================================
  const railUnderpass = lay.underpassTunnel({
    id: 'underpass',
    axis: 'x',
    from: 128,
    to: 144,
    at: 58,
    width: 6,
    floor: F.ASPHALT,
    roofWallKind: WALL.ROCK,
    roofCapH: 1.5,
    dressing: 'tunnel_damp',
    portals: true,
    portalStyle: 'stone',
    portalText: 'RAIL UNDERPASS',
    portalTextEnd: 'RAIL UNDERPASS',
    vaultRibs: true,
    shutter: { at: 'end', kind: 'shutter', label: 'TRAM LINE GATE' },
    overheadRails: true,
    lamps: true,
  });
  const underpass = railUnderpass.doorId!;
  b.prop('barrier', 132, 56, 2, 1, { look: 'sandbags' });
  b.prop('barrier', 139, 60, 2, 1, { look: 'sandbags' });
  b.waysign('spray', 134, 61, WEST, { wall: '+z', text: 'DINER' });

  // Clocktower Corner Plaza (x=100..127, z=48..65, wet cobble, 3:00 clock, northward slipper trail)
  lay.zone('clocktower_corner', {
    x: 100,
    z: 48,
    w: 28,
    d: 18,
    floor: F.SIDEWALK,
    dressing: 'park',
  });
  b.surfaceZone(100, 48, 127, 65, 'wet_cobble');
  b.deco('clocktower', 114, 56, { w: 1.8, d: 1.2, h: 12, color: 0x8a4a78 });
  b.paint(112, 54, 116, 58, F.CONCRETE);
  // Framed architectural stone plinth balustrade (N, S & E) & 4-corner flower-bed ring around Clocktower base
  b.prop('barrier', 113, 54, 3, 1, { rot: N, look: 'harbor_rail_kit', skin: 'civic_balustrade' });
  b.prop('barrier', 113, 58, 3, 1, { rot: S, look: 'harbor_rail_kit', skin: 'civic_balustrade' });
  b.prop('barrier', 116, 56, 1, 1, { rot: E, look: 'harbor_rail_kit', skin: 'civic_balustrade' });
  b.prop('bush', 112, 55);
  b.prop('bush', 116, 55);
  b.prop('bush', 112, 57);
  b.prop('bush', 116, 57);
  b.prop('bench', 109, 54, 2, 1, { rot: S, look: 'bench_kit', skin: 'park_iron' });
  b.prop('bench', 118, 54, 2, 1, { rot: S, look: 'bench_kit', skin: 'park_iron' });
  b.prop('bench', 109, 58, 2, 1, { rot: N, look: 'bench_kit', skin: 'park_iron' });
  b.prop('bench', 118, 58, 2, 1, { rot: N, look: 'bench_kit', skin: 'park_iron' });
  // Square festival kiosk, tidy supply table, diner patio tables, street furniture, cover taxi & festoons
  b.prop('counter', 105, 49, 3, 1, { rot: S, look: 'market_stall_kit', skin: 'boba' });
  b.prop('desk', 110, 49, 2, 1, { rot: S, look: 'safehouse_refuge_kit', skin: 'supply_table' });
  b.prop('desk', 102, 54, 2, 1, { rot: E, look: 'pizzeria_dining_kit', skin: 'table_checkered' });
  b.prop('desk', 102, 59, 2, 1, { rot: E, look: 'pizzeria_dining_kit', skin: 'table_checkered' });
  b.prop('desk', 121, 61, 2, 1, { rot: N, look: 'pizzeria_dining_kit', skin: 'table_checkered' });
  b.prop('car', 121, 51, 3, 1, { rot: WEST, look: 'car_kit', skin: 'taxi' });
  b.prop('pallet', 124, 62, 2, 1);
  b.prop('beacon', 101, 49, 1, 1, { rot: E, look: 'street_furniture_kit', skin: 'newsbox' });
  b.prop('beacon', 106, 64, 1, 1, { rot: N, look: 'street_furniture_kit', skin: 'hydrant' });
  b.prop('beacon', 126, 53, 1, 1, { rot: WEST, look: 'street_furniture_kit', skin: 'payphone' });
  b.deco('lanterns', 102, 54, { x1: 112, z1: 56, h: 3.8 });
  b.deco('lanterns', 116, 56, { x1: 126, z1: 54, h: 3.8 });
  b.waysign('board', 102, 51, WEST, { text: 'DINER' });
  b.pick('ammo', 110, 50);
  b.pick('firebomb', 111, 50);
  // Off-critical-path story slipper trails shuffling NORTH into dark unlit Bell St ("like geese heading home")!
  for (const [x, z] of [
    [114, 53],
    [114, 50],
    [114, 46],
    [114, 42],
  ])
    b.trail(x, z, N);
  b.carve(112, 38, 117, 47, F.SIDEWALK);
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
    [103, 63],
    [124, 50],
  ])
    b.lamp(x, z);

  // ==================================================================
  // ZONE 10: KETTLE CORNER DINER (`diner_retro` — ZERO INDOOR BUSH! + STOCKED PANTRY CP2) & BACK LOT
  // ==================================================================
  const diner = lay.stamp('diner_retro', {
    x: 78,
    z: 47,
    rot: 0,
    skin: 'kettle_corner',
    as: 'diner',
  });
  b.areaStyle(79, 48, 94, 52, 'diner', 'cozy_diner');
  b.areaStyle(82, 54, 90, 57, 'safe_room', 'safe_room');
  b.carve(96, 48, 99, 52, F.SIDEWALK); // clean apron from Clocktower Corner / Bell St into Diner east door!
  lightbox(96.15, 50.0, E, 'KETTLE CORNER DINER', { w: 5.2, h: 1.0, y: 3.3, color: 0x5ff2e0 });
  b.prop('beacon', 97, 48, 1, 1, { rot: E, look: 'neon_marquee_kit', skin: 'diner' });
  // Complementary east seating (keeps upgraded `diner_retro` z=49 counter & z=50 stools 100% unobstructed!)
  b.prop('counter', 88, 48, 1, 1, { rot: S, look: 'diner_booth_kit', skin: 'pie_backbar' });
  b.prop('desk', 91, 48, 2, 1, { rot: S, look: 'diner_booth_kit', skin: 'formica_table' });
  b.prop('bench', 92, 52, 2, 1, { rot: N, look: 'diner_booth_kit', skin: 'booth_pair' });
  b.prop('terminal', 94, 48, 1, 1, { rot: S, look: 'diner_accent_kit', skin: 'pie_case' });
  lightbox(86.5, 48.15, S, 'FRESH PIES & COFFEE', {
    w: 4.4,
    h: 0.75,
    y: 2.8,
    color: 0xffc2eb,
    color2: 0x1e2c44,
  });
  b.pick('ammo', 93, 49);
  b.waysign('board', 94, 51, WEST, { text: 'SAFE ROOM' });

  // Stocked Walk-In Pantry Safe Room (CP2, x=82..90, z=54..57 — north doorway 85..86,53 100% unobstructed!)
  const pantryEntry = diner.doors.pantry_entry;
  const dinerDoor = diner.doors.back;
  const pantrySwitch = b.obj('lever', 83, 56, 'Open the back door');
  b.prop('desk', 82, 54, 1, 1, { rot: S, look: 'safehouse_refuge_kit', skin: 'evac_whiteboard' });
  b.prop('desk', 83, 54, 2, 1, { rot: S, look: 'safehouse_refuge_kit', skin: 'supply_table' });
  b.prop('shelf', 87, 54, 2, 1, { rot: S, look: 'safehouse_refuge_kit', skin: 'gun_rack' });
  b.prop('shelf', 89, 54, 2, 1, { rot: S, look: 'pantry_rack_kit', skin: 'pie_racks' });
  b.prop('bench', 83, 57, 1, 1, { rot: N, look: 'safehouse_refuge_kit', skin: 'folding_cot' });
  for (const x of [83, 84, 85, 86]) b.pick('medkit', x, 55);
  b.pick('ammo', 87, 56);
  b.pick('ammo', 88, 56);
  b.pick('ammo', 89, 56);
  b.pick('machete', 88, 55);
  b.pick('armor', 84, 57);
  b.pick('shotgun', 89, 55);
  b.pick('smg', 89, 57);
  b.pick('rifle', 88, 57);
  b.pick('autoshotgun', 87, 57);
  b.pick('launcher', 86, 57);
  b.pick('magnum', 85, 56);

  // Diner Back Lot + Guard Concertina Fence (Sightline #2b directly into Depot Square & 19 m Art-Deco Tower!)
  b.fill(99, 53, 100, 65);
  b.walls(99, 53, 100, 65, WALL.BUILDING, 4.2);
  lay.zone('diner_back_lot', {
    x: 76,
    z: 59,
    w: 23,
    d: 7,
    floor: F.CONCRETE,
    dressing: 'alley',
  });
  b.prop('dumpster', 79, 59, 2, 1, { rot: S });
  b.prop('barrel', 92, 59, 1, 1, { color: 0x3b6e8c });
  b.prop('barrel', 93, 59, 1, 1, { color: 0x6c4c38 });
  b.prop('pallet', 95, 59, 2, 1);
  b.prop('crate', 97, 60, 1, 1, { color: 0x9b6b43 });
  b.prop('desk', 79, 64, 2, 1, { rot: N, look: 'safehouse_refuge_kit', skin: 'supply_table' });
  b.prop('truck', 90, 63, 6, 2, { rot: E, look: 'transit_vehicle_kit', skin: 'guard_cargo' });
  b.prop('barrier', 86, 64, 3, 1, { look: 'sandbags' });
  b.prop('beacon', 84, 64, 1, 1, { rot: N, look: 'floodlight_tower_kit', skin: 'guard' });
  // Low see-through Guard concertina wire along landscaped verge separating Diner & Clocktower from Depot Square!
  b.carve(78, 66, 127, 67, F.GRASS);
  for (let x = 78; x <= 125; x += 3) {
    b.prop('barrier', x, 66, Math.min(3, 128 - x), 1, { look: 'wire' });
  }
  b.waysign('board', 78, 62, WEST, { face: E, text: 'DETOUR', color: GUARD });
  // Wall-hugged service lamps (clear of drive lane!)
  b.lamp(82, 59.3);
  b.lamp(94, 59.3);

  // ==================================================================
  // ZONE 11: DEPOT SQUARE (CLEAN CIRCULAR GERALD BRUTE KITING RING) & MAINTENANCE BAY BIG HOLD ON
  // ==================================================================
  lay.zone('depot_square', {
    x: 89,
    z: 68,
    w: 39,
    d: 16,
    floor: F.CONCRETE,
    dressing: 'transit',
  });
  // Low see-through depot fence (z=84) preserving Sightline #2 south into Maintenance Bay & Art-Deco Tower!
  b.walls(82, 84, 89, 84, WALL.BUILDING, 4.2);
  b.walls(96, 84, 113, 84, WALL.FENCE, 3.2);
  b.walls(114, 84, 127, 84, WALL.BUILDING, 4.2);
  b.carve(90, 84, 95, 84, F.CONCRETE);
  const depotGate = b.door(90, 84, 95, 84, 'fence', 'DEPOT GATE');
  // Grounded twin galvanized gantry masts supporting the overhead DEPOT GATE lightbox (zero floating sign!)
  b.prop('pillar', 89, 83, 1, 1, { rot: N, look: 'catenary_pole_kit', skin: 'galvanized' });
  b.prop('pillar', 96, 83, 1, 1, { rot: N, look: 'catenary_pole_kit', skin: 'galvanized' });
  b.prop('barrier', 96, 81, 1, 1, { rot: WEST, look: 'depot_workshop_kit', skin: 'boom_barrier' });
  lightbox(92.5, 83.7, N, 'DEPOT GATE', { w: 4.8, h: 1.0, y: 3.3, color: 0xffd43b });

  // Gerald's Enclosed Gatehouse positioned cleanly beside Depot Gate (glazed Guard walls + rooftop radio mast!)
  b.fill(97, 77, 102, 82);
  b.walls(97, 77, 102, 82, WALL.BUILDING, STOREY);
  b.facadeStyle(97, 77, 102, 82, {
    color: 0x5c6644,
    roof: 0x3c422c,
    pilasters: true,
    parapet: true,
    roofClutter: true,
    storeys: 1,
  });
  b.level(1);
  b.prop('beacon', 99, 79, 1, 1, { look: 'siren' });
  b.prop('gen', 100, 79, 1, 1, { look: 'rooftop_skyline_kit', skin: 'vent_dome' });
  b.level(0);
  b.carve(98, 78, 101, 81, F.INTERIOR);
  b.carve(97, 79, 97, 80, F.INTERIOR);
  b.carve(102, 79, 102, 80, F.INTERIOR);
  // Dress Gerald's Gatehouse cleanly (removed clipping NW crate so DEPOT GATE OVERRIDE sign is 100% readable!)
  b.areaStyle(98, 78, 101, 81, 'safe_room', 'office');
  b.prop('desk', 99, 81, 2, 1, { rot: N, look: 'desk_kit', skin: 'guard_field' });
  b.prop('terminal', 100, 78, 1, 1, { rot: S, look: 'console_kit', skin: 'industrial' });
  b.prop('crate', 101, 81, 1, 1, { color: GUARD });
  b.prop('bench', 101, 78, 1, 1, { rot: S, look: 'festival_stage_kit', skin: 'folding_chairs' });
  b.pick('ammo', 98, 81);
  const gateSwitch = b.obj('lever', 98, 79, 'Flip the depot gate switch');
  b.lamp(99.5, 79.5);
  lightbox(99.5, 78.15, S, 'DEPOT GATE OVERRIDE', {
    w: 3.4,
    h: 0.7,
    y: 2.7,
    color: 0xffd43b,
    color2: 0x242a18,
  });
  lightbox(99.5, 76.7, N, 'EVAC STAGING', { w: 3.8, h: 0.9, y: 3.35, color: 0xffd43b });
  // Compact EVAC CONTROL sign centered strictly inside doorway header (zero jamb clip inside or outside!)
  lightbox(102.15, 79.5, E, 'EVAC CONTROL', { w: 1.85, h: 0.55, y: 3.45, color: 0xffd43b });

  // Guard Evac Staging Camp tucked along perimeter (keeps wide circular Gerald kiting ring open!)
  b.prop('tent', 112, 68, 3, 2, { rot: S, look: 'guard_post_kit', skin: 'command_tent' });
  b.prop('tent', 98, 68, 3, 2, { rot: S, look: 'guard_post_kit', skin: 'supply_depot' });
  b.prop('desk', 102, 68, 2, 1, { rot: S, look: 'safehouse_refuge_kit', skin: 'supply_table' });
  b.prop('desk', 107, 68, 1, 1, { rot: S, look: 'safehouse_refuge_kit', skin: 'evac_whiteboard' });
  b.prop('bed', 117, 68, 1, 2, { rot: S, look: 'field_cot_kit', skin: 'guard_cot' });
  b.prop('bed', 119, 68, 1, 2, { rot: S, look: 'field_cot_kit', skin: 'guard_cot' });
  b.prop('bench', 122, 68, 2, 1, { rot: S, look: 'depot_workshop_kit', skin: 'triage_cot' });
  b.prop('bench', 125, 68, 2, 1, { rot: S, look: 'depot_workshop_kit', skin: 'triage_cot' });
  b.prop('truck', 91, 69, 4, 2, { rot: E, look: 'transit_vehicle_kit', skin: 'guard_cargo' });
  b.prop('truck', 112, 74, 4, 2, { rot: WEST, look: 'transit_vehicle_kit', skin: 'guard_cargo' });
  b.prop('barrier', 111, 72, 3, 1, { look: 'sandbags' });
  b.prop('barrier', 102, 71, 3, 1, { look: 'sandbags' });
  b.prop('barrier', 124, 73, 3, 1, { look: 'sandbags' });
  b.prop('barrier', 89, 73, 1, 3, { look: 'sandbags' });
  b.prop('beacon', 95, 74, 1, 1, { rot: E, look: 'floodlight_tower_kit', skin: 'guard' });
  b.prop('beacon', 120, 74, 1, 1, { rot: WEST, look: 'floodlight_tower_kit', skin: 'guard' });
  b.prop('crate', 122, 70, 1, 1, { color: GUARD });
  b.prop('crate', 126, 74, 1, 1, { color: GUARD });
  b.prop('crate', 90, 79, 1, 1, { color: GUARD });
  b.prop('pallet', 105, 69, 2, 1);
  b.waysign('board', 93, 81, S, { face: N, text: 'EVAC' });
  b.waysign('board', 123, 78, WEST, { text: 'EVAC' });
  for (const [x, z] of [
    [92, 72.5],
    [108, 72.5],
    [120, 72.5],
    [125, 81],
  ])
    b.lamp(x, z);

  // Maintenance Bay (Finale: Big Hold On, x=82..118, z=85..106)
  b.walls(120, 89, 127, 106, WALL.BUILDING, 4.2);
  lay.zone('depot_bay', {
    x: 82,
    z: 85,
    w: 37,
    d: 22,
    floor: F.CONCRETE,
    area: 'depot_bay',
    dressing: 'depot_bay',
  });

  // Iconic 19 m Art-Deco Transit Depot Hero Tower (x=115..121, z=92..98 — SINGLE 4-face rooftop crown sign, ZERO dupes!)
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
    parapet: true,
    roofClutter: false,
    lit: 0.45,
    rooftopSign: {
      text: 'TRANSIT DEPOT',
      color: 0x5ff2e0,
      accent: 0x1a1433,
      height: 2.2,
      faces: ['n', 's', 'e', 'w'],
    },
    tag: 'ch1_transit_depot_art_deco_tower',
  });

  // Hospital Shuttle No. 4 (label at (98, 93) -> exact areas.ts bus shell rect [91..105] x [95..99]!)
  b.fill(91, 95, 105, 99);
  b.walls(91, 95, 105, 99, WALL.BUILDING, 3.8);
  b.carve(92, 96, 104, 98, F.INTERIOR);
  b.prop('bench', 92, 98, 8, 1, { color: 0x4fa3a0, look: 'busseats' });
  b.carve(101, 95, 102, 95, F.INTERIOR);
  const shuttleDoor = b.door(101, 95, 102, 95, 'shutter', 'SHUTTLE No.4');
  // Keep `SHUTTLE No. 4` label at size 1 so `areas.ts` renders the bus shell while eliminating giant floor stencil!
  b.label('SHUTTLE No. 4', 98, 93, 1, TEAL);
  lightbox(106.15, 97.5, E, 'ST. MARIGOLD', { w: 2.8, h: 0.7, y: 3.1, color: 0x5ff2e0 });
  // 12.0 m clear-span depot canopy (cd = 12 m -> nzCol = 2 -> ZERO center column bisecting ROLLER DOOR!)
  b.deco('canopy', 89, 94.2, { x1: 112, z1: 100.2, y: 5.8, color: 0x5ff2e0, style: 'depot' });
  b.prop('beacon', 87, 89, 1, 1, { rot: S, look: 'floodlight_tower_kit', skin: 'depot' });
  b.prop('beacon', 111, 91, 1, 1, { rot: WEST, look: 'floodlight_tower_kit', skin: 'depot' });

  // Second dead bus parked behind the Popcorn Gatling nest (`NO. 2 OUT OF SERVICE`, dark headlights!)
  b.prop('bus', 107, 100, 6, 2, { rot: WEST, look: 'dead_shuttle', skin: 'no2_out_of_service' });

  // Lane C: West Roller Door & Illuminated West Depot Service Alley (strictly sealed from Depot Square & Forecourt!)
  b.carve(74, 76, 78, 108, F.CONCRETE);
  b.areaStyle(74, 76, 78, 108, 'none', 'alley');
  b.prop('dumpster', 74, 91, 1, 2, { rot: E });
  b.prop('crate', 74, 101, 1, 1, { color: 0x7d5536 });
  b.prop('barrel', 75, 102, 1, 1, { color: 0x3b6e8c });
  for (const z of [88, 96.5, 104]) b.lamp(74.4, z);
  b.carve(79, 95, 81, 98, F.CONCRETE);
  const bayDoor = b.door(81, 95, 81, 98, 'shutter', 'BAY ROLLER DOOR');
  // Narrowed cleanly inside alley jambs (no overhang past building corner!)
  lightbox(82.15, 96.5, E, 'ROLLER DOOR', { w: 2.5, h: 0.65, y: 3.3, color: 0xff6b6b });
  b.prop('barrier', 86, 96, 1, 3, { look: 'sandbags' });

  // Lane B: 100% Roofed Freight Spur Tunnel (thick 1.5 m stone crest, vaulted ribs, real ground rails, dual portals!)
  const freightSpurTunnel = lay.underpassTunnel({
    id: 'freight_spur',
    axis: 'x',
    from: 119,
    to: 141,
    at: 86,
    width: 4,
    floor: F.CONCRETE,
    roofWallKind: WALL.ROCK,
    roofCapH: 1.5,
    dressing: 'tunnel_damp',
    portals: true,
    portalStyle: 'brick',
    portalText: 'FREIGHT SPUR',
    portalTextEnd: 'FREIGHT SPUR',
    vaultRibs: true,
    groundRails: true,
    shutter: { at: 'start', kind: 'fence', label: 'FREIGHT SPUR GATE' },
    overheadRails: true,
    lamps: true,
  });
  const spurGate = freightSpurTunnel.doorId!;

  // Guard Nest, Popcorn Gatling, Consolidated Supply Stand & Full 4-Bay Mechanic Workshop spanning ALL of Lane C (x=82..117)!
  b.prop('barrier', 85, 90, 13, 1, { look: 'sandbags' });
  b.prop('barrier', 109, 86, 1, 5, { look: 'sandbags' });
  b.prop('truck', 82, 104, 3, 2, { look: 'forklift' });
  b.prop('pillar', 86, 104, 2, 1, { rot: N, look: 'depot_workshop_kit', skin: 'bus_lift' });
  b.prop('crate', 89, 105, 1, 1, { rot: N, look: 'depot_gantry_kit', skin: 'tool_chest' });
  b.prop('pillar', 91, 104, 2, 1, { rot: N, look: 'depot_workshop_kit', skin: 'bus_lift' });
  b.prop('crate', 94, 105, 1, 1, { rot: N, look: 'depot_gantry_kit', skin: 'tire_rack' });
  b.prop('pillar', 97, 104, 2, 1, { rot: N, look: 'depot_workshop_kit', skin: 'bus_lift' });
  b.prop('pillar', 103, 104, 2, 1, { rot: N, look: 'depot_workshop_kit', skin: 'bus_lift' });
  b.prop('crate', 106, 105, 1, 1, { rot: N, look: 'depot_workshop_kit', skin: 'charger_cart' });
  b.prop('crate', 109, 105, 1, 1, { rot: N, look: 'depot_gantry_kit', skin: 'tire_rack' });
  b.prop('crate', 111, 105, 1, 1, { rot: N, look: 'depot_gantry_kit', skin: 'tool_chest' });
  b.prop('crate', 106, 98, 1, 1, { rot: N, look: 'depot_workshop_kit', skin: 'charger_cart' });
  b.prop('desk', 102, 93, 2, 1, { rot: S, look: 'safehouse_refuge_kit', skin: 'supply_table' });
  // Shifted 1 tile north (105, 91) strictly clear of auto-plaster `(106, 93)` & firebomb `(104, 92)` (zero pedestal clip under table!)
  b.prop('desk', 105, 91, 2, 1, { rot: S, look: 'safehouse_refuge_kit', skin: 'supply_table' });
  b.prop('shelf', 108, 93, 1, 1, { rot: S, look: 'safehouse_refuge_kit', skin: 'gun_rack' });
  b.prop('crate', 115, 105, 1, 1, { rot: N, look: 'depot_gantry_kit', skin: 'tool_chest' });
  b.prop('crate', 117, 105, 1, 1, { rot: N, look: 'depot_gantry_kit', skin: 'tire_rack' });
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
  // Compact Guard supply cache strictly clear of table footprints & shuttle nose (eliminates 8+ floor cube farm!)
  b.pick('medkit', 107, 94);
  b.pick('medkit', 108, 94);
  b.pick('ammo', 107, 93);
  b.pick('launcher', 107, 92);
  b.pick('firebomb', 104, 92);
  b.pick('rattle', 109, 94);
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
  // Wall-flush Maintenance Bay & 3 Service Bay fascia signs spanning Lane C cleanly
  lightbox(98.0, 106.85, N, 'MAINTENANCE BAY', { w: 5.8, h: 0.9, y: 4.35, color: 0x5ff2e0 });
  lightbox(87.0, 106.85, N, 'BAY 1 — SERVICE', {
    w: 4.2,
    h: 0.75,
    y: 3.15,
    color: 0xffd43b,
    color2: 0x1e2438,
  });
  lightbox(98.0, 106.85, N, 'BAY 2 — SHUTTLE', {
    w: 4.2,
    h: 0.75,
    y: 3.15,
    color: 0x5ff2e0,
    color2: 0x1a2638,
  });
  lightbox(109.0, 106.85, N, 'BAY 3 — TIRES', {
    w: 4.0,
    h: 0.75,
    y: 3.15,
    color: 0xffd43b,
    color2: 0x1e2438,
  });
  // Depot south Art-Deco stepped parapet backing wall (no duplicate floating sign behind Shuttle No. 4!)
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
    parapet: true,
    roofClutter: false,
    lit: 0.35,
    tag: 'ch1_depot_south_crown',
  });
  for (const [x, z] of [
    [88, 88],
    [92, 92],
    [108, 92],
    [96, 103],
    [112, 103],
  ])
    b.lamp(x, z);

  // ==================================================================
  // ZONE 12: KETTLE LANE, BUTTERWICK NIGHT MARKET (WITH CROSS-CUTS!) & MIDNIGHT SNACKER ARENA
  // ==================================================================
  b.carve(64, 61, 75, 65, F.ASPHALT);
  b.carve(64, 57, 67, 65, F.ASPHALT);
  b.carve(48, 57, 67, 60, F.ASPHALT);
  b.prop('van', 68, 62, 3, 1, { look: 'van_kit', skin: 'delivery' });
  b.prop('dumpster', 64, 57, 1, 2, { rot: E });
  b.prop('crate', 50, 60, 1, 1, { color: 0x9b6b43 });
  b.prop('crate', 51, 60, 1, 1, { color: 0x7d5536 });
  b.lamp(66, 64.5);
  b.lamp(52, 57.5);
  b.pick('ammo', 72, 64);
  b.waysign('board', 56, 58, N, { text: 'NIGHT MARKET' });

  // Butterwick Night Market (serpentine stalls with strategic 2-tile mid-row tactical cross-cuts!)
  lay.zone('night_market', {
    x: 48,
    z: 33,
    w: 26,
    d: 24,
    floor: F.CONCRETE,
    area: 'none',
    dressing: 'night_market',
  });
  b.surfaceZone(48, 19, 73, 56, 'market_flagstone');
  const STALL_SKINS = ['ramen', 'skewer', 'boba', 'honey_snoozle', 'produce'] as const;
  const STALL_COLORS = [0xc8324b, 0xf4c95d, 0x2bb3c2, 0xff7ac8, 0x9775fa, 0xe87a42];
  const stallRow = (x0: number, x1: number, zBase: number, seed: number, gapX?: number) => {
    let x = x0;
    let idx = 0;
    while (x <= x1) {
      if (gapX !== undefined && x >= gapX && x <= gapX + 2) {
        x = gapX + 3;
        continue;
      }
      const maxX = gapX !== undefined && x < gapX ? gapX - 1 : x1;
      const rem = maxX - x + 1;
      if (rem <= 0) break;
      const w = rem <= 3 ? rem : idx % 2 === 0 ? 3 : 2;
      const dz = idx % 2 === 0 ? 0 : 1;
      const z = zBase + dz;
      const skin = STALL_SKINS[(seed + idx) % STALL_SKINS.length];
      const col = STALL_COLORS[(seed + idx) % STALL_COLORS.length];
      b.prop('counter', x, z, w, 1, { rot: idx % 2 === 0 ? S : N, look: 'market_stall_kit', skin });
      x += w;
      if (x <= maxX) {
        if (idx % 2 === 0) b.prop('gen', x, zBase, 1, 1, { look: 'souppot' });
        else b.prop('barrel', x, zBase, 1, 1, { color: col });
        x += 1;
      }
      idx++;
    }
  };
  // Wide central promenade entry (`x=57..62` clear on Row 1!) frames NIGHT MARKET FOOD COURT marquee in BOTH directions!
  stallRow(48, 56, 51, 0);
  stallRow(63, 67, 51, 1);
  stallRow(54, 73, 44, 2, 57); // opens west + central sightline gap x=57..59!
  stallRow(48, 67, 38, 4, 57); // opens east + central sightline gap x=57..59!
  // Row 4 leaves a WIDE CENTRAL FOOD COURT ARCHWAY at x=55..62, z=32..33 (direct sightline to Midnight Snacker!)
  stallRow(48, 53, 33, 1);
  stallRow(64, 73, 33, 3);
  // Crisp single-tile lantern arches & chochin lanterns (eliminates doubled twin-post archways!)
  b.prop('beacon', 70, 54, 1, 1, { rot: N, look: 'lantern_arch_kit', skin: 'night_market' });
  b.prop('beacon', 50, 48, 1, 1, { rot: N, look: 'lantern_arch_kit', skin: 'night_market' });
  b.prop('beacon', 66, 34, 1, 1, { rot: N, look: 'lantern_arch_kit', skin: 'banner_rack' });
  b.prop('beacon', 73, 50, 1, 1, { rot: WEST, look: 'noodle_bar_kit', skin: 'chochin_stand' });
  b.prop('beacon', 48, 43, 1, 1, { rot: E, look: 'noodle_bar_kit', skin: 'chochin_stand' });
  for (const [z, h] of [
    [54, 3.3],
    [48, 3.6],
    [42, 3.4],
  ] as const)
    b.deco('lanterns', 48.5, z, { x1: 73.5, z1: z - 1.5, h });
  // Split front Row 4 lantern strings strictly LEFT & RIGHT of Food Court archway (zero wire crossing NIGHT MARKET FOOD COURT!)
  b.deco('lanterns', 48.5, 36, { x1: 54.5, z1: 35.5, h: 3.7 });
  b.deco('lanterns', 63.5, 35.5, { x1: 73.5, z1: 34.5, h: 3.7 });
  b.pick('medkit', 50, 46);
  b.pick('ammo', 71, 41);
  // Pre-boss supply stand right outside the Food Court archway!
  b.pick('medkit', 62, 34);
  b.pick('ammo', 63, 34);
  b.pick('firebomb', 54, 34);
  b.waysign('neon', 73, 53, N, { wall: '+x' });
  b.waysign('neon', 48, 46, N, { wall: '-x' });
  b.waysign('neon', 73, 35, N, { wall: '+x', text: 'FOOD COURT' });
  // Wall/curb-hugged market lanterns (zero centerline walkway poles!)
  for (const [x, z] of [
    [54, 48.4],
    [72.6, 48],
    [48.4, 41],
    [66.2, 41.5],
    [55.5, 36.2],
    [72.6, 35],
  ])
    b.lamp(x, z);

  // Market Office alcove (east of Food Court, x=68..74, z=28..32 — fully furnished Bert's organizer office!)
  b.carve(68, 28, 74, 32, F.INTERIOR);
  b.areaStyle(68, 28, 74, 32, 'none', 'office');
  b.prop('desk', 68, 28, 1, 1, { rot: S, look: 'safehouse_refuge_kit', skin: 'evac_whiteboard' });
  b.prop('desk', 70, 28, 2, 1, { rot: S, look: 'safehouse_refuge_kit', skin: 'supply_table' });
  b.prop('shelf', 73, 28, 1, 1, { rot: S, look: 'safehouse_refuge_kit', skin: 'gun_rack' });
  b.prop('shelf', 74, 28, 1, 2, { rot: WEST, look: 'shelf_kit' });
  b.prop('bench', 74, 30, 1, 1, { rot: WEST, look: 'safehouse_refuge_kit', skin: 'folding_cot' });
  b.prop('shelf', 68, 30, 1, 1, { rot: E, look: 'pantry_rack_kit', skin: 'canned_goods' });
  b.prop('bench', 68, 31, 1, 1, { rot: E, look: 'bench_kit', skin: 'canal_timber' });
  b.prop('bench', 71, 29, 1, 1, {
    rot: S,
    look: 'library_furniture_kit',
    skin: 'reading_armchair',
  });
  b.prop('desk', 71, 30, 2, 1, { look: 'desk_kit', skin: 'executive' });
  b.prop('desk', 72, 31, 1, 1, { rot: N, look: 'pizzeria_dining_kit', skin: 'table_checkered' });
  b.pick('deagle', 69, 29);
  b.pick('ammo', 70, 29);
  b.pick('firebomb', 69, 30);
  b.note(
    73,
    31,
    'Market office chalkboard',
    'SWEET DREAMS NIGHT! Stalls shut at 2:45 so everyone is tucked up by 3. Free Snoozle sleep mask with every jar of honey. Lights OFF, Bert.',
    'whiteboard',
  );
  b.lamp(71, 29.5);

  // Food Court Boss Arena (EXACT rect x=48..67, z=19..31 for `chapter-boss-snacker`!)
  // Pitched 1-storey gable pavilion roof + dedicated `food_court` AreaStyle + bespoke `snacker_raid_kit`
  // + 4 crimson `lantern_post_kit` inhale pillars + mandatory `bossOpens` north exit shutter onto Lantern Canal!
  b.walls(47, 18, 68, 32, WALL.BUILDING, STOREY);
  b.facadeStyle(47, 18, 68, 32, {
    color: 0x7a3854,
    roof: 0x451c2e,
    roofKind: 'gable',
    ridgeAxis: 'x',
    storeys: 1,
  });
  b.carve(55, 32, 62, 32, F.TILES); // wide threshold archway straight into Food Court!
  // Festive glowing exterior archway marquee mounted proud on south fascia (NO front lantern wire slicing letters!)
  lightbox(58.5, 33.2, S, 'NIGHT MARKET FOOD COURT', {
    w: 7.4,
    h: 1.0,
    y: 3.78,
    color: 0xffd43b,
    color2: 0x3b1228,
  });
  b.prop('pillar', 55, 33, 1, 1, { look: 'lantern_post_kit', skin: 'crimson' });
  b.prop('pillar', 62, 33, 1, 1, { look: 'lantern_post_kit', skin: 'crimson' });
  lay.zone('food_court', {
    x: 48,
    z: 19,
    w: 20,
    d: 13,
    floor: F.TILES,
    area: 'food_court',
    dressing: 'night_market',
  });
  for (const [px, pz] of [
    [52, 22],
    [62, 22],
    [52, 28],
    [62, 28],
  ])
    b.prop('pillar', px, pz, 1, 1, { look: 'lantern_post_kit', skin: 'crimson' });
  // Overturned Snacker-rampaged tables + 6 intact flank dining tables + chochin stands & hanging chandeliers!
  b.prop('desk', 57, 29, 2, 1, { rot: N, look: 'snacker_raid_kit', skin: 'tipped_table' });
  b.prop('desk', 54, 24, 1, 2, { rot: E, look: 'snacker_raid_kit', skin: 'tipped_table' });
  b.prop('desk', 60, 24, 1, 2, { rot: WEST, look: 'snacker_raid_kit', skin: 'tipped_table' });
  b.prop('desk', 50, 21, 1, 1, { rot: E, look: 'pizzeria_dining_kit', skin: 'table_checkered' });
  b.prop('desk', 65, 21, 1, 1, { rot: WEST, look: 'pizzeria_dining_kit', skin: 'table_checkered' });
  b.prop('desk', 50, 25, 1, 1, { rot: E, look: 'pizzeria_dining_kit', skin: 'table_checkered' });
  b.prop('desk', 65, 25, 1, 1, { rot: WEST, look: 'pizzeria_dining_kit', skin: 'table_checkered' });
  b.prop('desk', 50, 29, 1, 1, { rot: E, look: 'pizzeria_dining_kit', skin: 'table_checkered' });
  b.prop('desk', 65, 29, 1, 1, { rot: WEST, look: 'pizzeria_dining_kit', skin: 'table_checkered' });
  b.deco('chandelier', 55, 25, { w: 2.6, y: 3.7 });
  b.deco('chandelier', 61, 25, { w: 2.6, y: 3.7 });
  b.prop('beacon', 54, 31, 1, 1, { rot: N, look: 'noodle_bar_kit', skin: 'chochin_stand' });
  b.prop('beacon', 63, 31, 1, 1, { rot: N, look: 'noodle_bar_kit', skin: 'chochin_stand' });
  b.prop('counter', 48, 20, 1, 3, { rot: E, look: 'market_stall_kit', skin: 'ramen' });
  b.prop('terminal', 48, 24, 1, 1, { rot: E, look: 'snacker_raid_kit', skin: 'raided_fridge' });
  b.prop('crate', 49, 24, 1, 1, { rot: E, look: 'snacker_raid_kit', skin: 'snack_mountain' });
  b.prop('counter', 48, 26, 1, 3, { rot: E, look: 'market_stall_kit', skin: 'boba' });
  b.prop('counter', 67, 20, 1, 3, { rot: WEST, look: 'market_stall_kit', skin: 'skewer' });
  b.prop('counter', 67, 25, 1, 3, { rot: WEST, look: 'market_stall_kit', skin: 'honey_snoozle' });
  b.deco('lanterns', 49, 22, { x1: 66, z1: 28, h: 3.55 });
  b.deco('lanterns', 49, 28, { x1: 66, z1: 22, h: 3.78 });
  b.pick('medkit', 66, 30);
  b.pick('ammo', 64, 30);
  // Centered FOOD COURT exit lintel sign above the canal shutter (zero pillar clipping!)
  lightbox(57.5, 19.15, S, 'FOOD COURT', { w: 4.8, h: 0.8, y: 3.65, color: 0xffd43b });
  b.waysign('neon', 55, 19, N, { wall: '-z', text: 'TOWPATH' });
  // Mandatory boss-locked exit shutter into Lantern Canal (`bossOpens` on Step 1.11a!)
  b.carve(56, 17, 59, 18, F.CONCRETE);
  const canalExitGate = b.door(56, 18, 59, 18, 'shutter', 'LANTERN CANAL');
  // Flanking north pendants clear of centered FOOD COURT exit lightbox (`a3_21`!)
  for (const [x, z] of [
    [53, 25],
    [61, 25],
    [53, 21],
    [61, 21],
  ])
    b.lamp(x, z);

  // ==================================================================
  // ZONE 13: PAIRED LANTERN CANAL (`lay.canalQuay` — SOUTH + NORTH BANKS + 2 FOOTBRIDGES!)
  //          & 100% ROOFED DARK TOWPATH ARCH (`lay.underpassTunnel`)
  //          Staggered dogleg geometry breaks the 160 m corridor into four crisp <= 76 m segments!
  // ==================================================================
  // West canal basin (x=49..83 = 35 tiles = 70 m < 80 m; water z=8..11, north bank z=5..7, south bank z=12..16)
  lay.canalQuay({
    id: 'canal_west',
    axis: 'x',
    from: 49,
    to: 83,
    water0: 8,
    water1: 11,
    negBank: 3,
    posBank: 5,
    bridges: [{ at: 64, width: 3, floor: F.WOOD }],
    barges: [],
    dressing: 'canal_quay_rich',
  });
  // East canal basin dogleg shifted south (x=86..123 = 38 tiles = 76 m < 80 m; water z=14..17, north z=10..13, south z=18..22)
  lay.canalQuay({
    id: 'canal_east',
    axis: 'x',
    from: 86,
    to: 123,
    water0: 14,
    water1: 17,
    negBank: 4,
    posBank: 5,
    bridges: [{ at: 104, width: 3, floor: F.WOOD }],
    barges: [],
    dressing: 'canal_quay_rich',
  });
  // Connect water channel + north bank + timber south-bank dogleg boardwalk across the canal bend (x=82..87)!
  b.carve(82, 12, 85, 17, F.WATER);
  b.carve(82, 5, 87, 7, F.CONCRETE); // north bank connector west -> east!
  b.carve(85, 8, 87, 13, F.CONCRETE);
  b.surfaceZone(82, 5, 87, 13, 'canal_quay');
  // Extended timber canal-bend boardwalk (x=80..85) so full front water edge z=17 (82..85) is guarded cleanly!
  b.carve(80, 17, 85, 22, F.WOOD);
  b.openSky(80, 17, 85, 22);
  b.prop('barrier', 82, 17, 4, 1, { rot: S, look: 'harbor_rail_kit', skin: 'bayfront_chain' });
  // Timber footbridge turning north from canal_east south bank (z=18..22) up into Towpath Arch (z=13..16)!
  b.carve(122, 13, 125, 22, F.WOOD);
  b.openSky(122, 13, 125, 22);
  b.prop('barrier', 122, 14, 1, 4, { rot: E, look: 'harbor_rail_kit', skin: 'bayfront_chain' });
  // East canal continuation north of Gumdrop St (water z=6..10, x=142..221)
  b.carve(142, 6, 221, 10, F.WATER);

  // Cozy illuminated canal narrowboats (`ferry_vessel_kit`, rot: S -> local X runs E-W parallel to canal!)
  b.prop('barge', 70, 9, 8, 2, { rot: S, look: 'ferry_vessel_kit', skin: 'canal_narrowboat' });
  b.prop('barge', 91, 15, 8, 2, { rot: S, look: 'ferry_vessel_kit', skin: 'canal_narrowboat' });
  b.prop('barge', 110, 15, 8, 2, { rot: S, look: 'ferry_vessel_kit', skin: 'canal_narrowboat' });
  b.prop('barge', 158, 7, 8, 2, { rot: S, look: 'ferry_vessel_kit', skin: 'canal_narrowboat' });

  // Enriched North Bank Promenade (varied waterfront kiosks, planters, cafe tables & bollards — zero debug crate stacks!)
  b.prop('bush', 50, 5);
  b.prop('desk', 52, 5, 2, 1, { rot: S, look: 'pizzeria_dining_kit', skin: 'table_checkered' });
  b.prop('beacon', 56, 7, 1, 1, { rot: N, look: 'waterfront_kit', skin: 'lifering_post' });
  b.prop('bench', 58, 5, 2, 1, { rot: S, look: 'bench_kit', skin: 'canal_timber' });
  b.prop('bush', 61, 5);
  b.prop('bush', 70, 5);
  b.prop('desk', 72, 5, 2, 1, { rot: S, look: 'pizzeria_dining_kit', skin: 'table_checkered' });
  b.prop('pallet', 75, 5, 1, 1);
  b.prop('bench', 77, 5, 2, 1, { rot: S, look: 'bench_kit', skin: 'canal_timber' });
  b.prop('bush', 80, 5);
  b.prop('bench', 86, 6, 1, 2, { rot: WEST, look: 'bench_kit', skin: 'canal_timber' });
  b.prop('beacon', 87, 10, 1, 1, { rot: WEST, look: 'waterfront_kit', skin: 'bollard' });
  b.prop('bush', 89, 10);
  b.prop('desk', 91, 10, 2, 1, { rot: S, look: 'pizzeria_dining_kit', skin: 'table_checkered' });
  b.prop('counter', 94, 10, 2, 1, { rot: S, look: 'market_stall_kit', skin: 'produce' });
  b.prop('bench', 97, 10, 2, 1, { rot: S, look: 'bench_kit', skin: 'canal_timber' });
  b.prop('bush', 100, 10);
  b.prop('beacon', 108, 13, 1, 1, { rot: N, look: 'waterfront_kit', skin: 'lifering_post' });
  b.prop('desk', 110, 10, 2, 1, { rot: S, look: 'pizzeria_dining_kit', skin: 'table_checkered' });
  b.prop('bush', 113, 10);
  b.prop('desk', 116, 10, 2, 1, { rot: S, look: 'safehouse_refuge_kit', skin: 'supply_table' });
  b.prop('shelf', 119, 10, 1, 1, { rot: S, look: 'safehouse_refuge_kit', skin: 'gun_rack' });
  b.prop('bush', 121, 10);
  b.deco('lanterns', 50, 7.6, { x1: 62, z1: 7.6, h: 3.3 });
  b.deco('lanterns', 68, 7.6, { x1: 81, z1: 7.6, h: 3.3 });
  b.deco('lanterns', 88, 13.6, { x1: 102, z1: 13.6, h: 3.3 });
  b.deco('lanterns', 108, 13.6, { x1: 121, z1: 13.6, h: 3.3 });
  // Canal North Bank wall-edge lamps positioned strictly BETWEEN cafe tables (zero poles piercing tables!)
  for (const [x, z] of [
    [55.5, 5.3],
    [70.5, 5.3],
    [80.5, 5.3],
    [86.5, 9.5],
    [90.2, 10.3],
    [109.2, 10.3],
    [120.5, 10.3],
  ])
    b.lamp(x, z);
  b.pick('rifle', 116, 11);
  b.pick('ammo', 118, 11);
  b.pick('medkit', 117, 12);
  b.pick('cocoa', 98, 11);

  // South Bank cafe tables, landmarks, lantern strings, ducks & slipper trail (Burst Room #6 door 98..99,23 clear!)
  b.prop('desk', 51, 16, 2, 1, { rot: N, look: 'pizzeria_dining_kit', skin: 'table_checkered' });
  b.prop('beacon', 54, 12, 1, 1, { rot: S, look: 'waterfront_kit', skin: 'lifering_post' });
  b.prop('bush', 62, 16);
  b.prop('van', 74, 14, 3, 1, { look: 'van_kit', skin: 'dreamwell' });
  b.prop('bench', 68, 16, 2, 1, { rot: N, look: 'bench_kit', skin: 'canal_timber' });
  b.prop('bush', 78, 16);
  b.prop('beacon', 86, 20, 1, 1, { rot: E, look: 'lantern_arch_kit', skin: 'canal_fest' });
  b.prop('desk', 87, 22, 2, 1, { rot: N, look: 'pizzeria_dining_kit', skin: 'table_checkered' });
  b.prop('bush', 94, 22);
  b.prop('bench', 106, 22, 2, 1, { rot: N, look: 'bench_kit', skin: 'canal_timber' });
  b.prop('desk', 109, 22, 2, 1, { rot: N, look: 'pizzeria_dining_kit', skin: 'table_checkered' });
  b.prop('beacon', 114, 18, 1, 1, { rot: S, look: 'waterfront_kit', skin: 'lifering_post' });
  b.prop('bush', 116, 22);
  b.pick('ammo', 92, 21);
  b.pick('ammo', 80, 15);
  b.pick('medkit', 52, 13);
  b.deco('critters', 61.5, 11.5, { text: 'duck' });
  b.deco('critters', 100.5, 17.5, { text: 'duck' });
  for (const x of [52, 68, 76]) b.deco('lanterns', x, 12.4, { x1: x + 8, z1: 12.4, h: 3.2 });
  for (const x of [88, 100, 112]) b.deco('lanterns', x, 18.4, { x1: x + 9, z1: 18.4, h: 3.2 });
  for (let x = 56; x <= 80; x += 8) b.trail(x, 14.5, E);
  b.trail(82.5, 17.5, S);
  for (let x = 88; x <= 118; x += 8) b.trail(x, 20.5, E);

  // 100% Roofed Dark Towpath Arch under Railway Embankment (thick 1.5 m stone crest, vaulted ribs, dual portals!)
  lay.underpassTunnel({
    id: 'towpath_arch',
    axis: 'x',
    from: 126,
    to: 141,
    at: 14,
    width: 4,
    floor: F.CONCRETE,
    roofWallKind: WALL.ROCK,
    roofCapH: 1.5,
    dressing: 'tunnel_damp',
    portals: true,
    portalStyle: 'stone',
    portalText: 'CANAL ARCH',
    portalTextEnd: 'TOWPATH ARCH',
    vaultRibs: true,
    overheadRails: true,
    lamps: false,
  });
  b.prop('barrel', 130, 13, 1, 1, { color: 0x3b6e8c });
  b.prop('crate', 137, 16, 1, 1, { color: 0x6b5238 });
  // Side-mounted portal sconces (shifted cleanly off portal centerlines!)
  b.lamp(125.5, 13.15);
  b.lamp(142.5, 13.15);

  // ==================================================================
  // ZONE 14: CURVED GUMDROP STREET, SNOOZLE SLEEP SHOP, STEPPED BAYFRONT PROMENADE & DISPATCH TOWER
  // ==================================================================
  // Smooth south-turning connection out of Towpath Arch (z=13..16) into Gumdrop St (r=3, z=18..23)!
  b.carve(142, 13, 146, 20, F.CONCRETE);
  b.areaStyle(142, 12, 209, 25, 'none', 'downtown_street');
  // Convert razor-thin 1-tile building wafer along z=11 (between East Canal z=6..10 and Gumdrop St z=12..17)
  // into a charming low 1.2 m stone canal quay parapet overlooking the moonlit canal & narrowboat!
  b.walls(168, 11, 221, 11, WALL.ROCK, 1.2);
  b.facadeStyle(168, 11, 221, 11, {
    color: 0x5c5b74,
    roof: 0x45445c,
    plain: true,
    blank: true,
  });
  // Cozy gable canalfront boathouse between east canal & Gumdrop St
  polyBackdrop(148, 12, 167, 17, {
    height: 5.4,
    color: 0x4e4280,
    roofKind: 'gable',
    roofColor: 0x2c2448,
    lit: 0.24,
    tag: 'ch1_gumdrop_canal_boathouse',
  });
  b.prop('beacon', 150, 22, 1, 1, { rot: N, look: 'street_furniture_kit', skin: 'hydrant' });
  b.prop('beacon', 186, 17, 1, 1, { rot: N, look: 'street_furniture_kit', skin: 'steam_vent' });
  // Enrich 55 m east Gumdrop asphalt with parked cars, kiosk, benches, planters & Guard cover
  b.prop('car', 178, 12, 3, 1, { rot: E, look: 'car_kit', skin: 'dreamwell' });
  b.prop('bush', 182, 12);
  b.prop('bench', 184, 12, 2, 1, { rot: S, look: 'bench_kit', skin: 'park_iron' });
  b.prop('car', 185, 16, 3, 1, { rot: E, look: 'car_kit', skin: 'police' });
  b.prop('barrier', 190, 15, 2, 1, { look: 'sandbags' });
  b.prop('counter', 190, 12, 2, 1, { rot: S, look: 'market_stall_kit', skin: 'produce' });
  b.prop('car', 194, 12, 3, 1, { rot: WEST, look: 'car_kit', skin: 'taxi' });
  b.prop('bush', 199, 12);
  b.prop('bench', 198, 16, 2, 1, { rot: N, look: 'bench_kit', skin: 'park_iron' });
  b.prop('van', 202, 16, 3, 1, { rot: WEST, look: 'van_kit', skin: 'dreamwell' });
  for (const [x, z] of [
    [176, 12.4],
    [189, 12.4],
    [204, 12.4],
    [209, 19.5],
  ])
    b.lamp(x, z);

  // Tier 2 Waterfront Mansard Corner Block hugging Gumdrop St SE curve (fully roof-capped!)
  b.carve(204, 29, 209, 34, F.SIDEWALK);
  b.fill(192, 24, 203, 34);
  b.walls(192, 24, 203, 34, WALL.BUILDING, 9.2);
  polyBackdrop(192, 24, 204, 35, {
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

  // Jack-knifed Dreamwell delivery truck + spilled Snoozle pillows & HX-9 tester trailing into Snoozle Sleep Shop!
  b.prop('truck', 166, 18, 2, 5, {
    rot: N,
    look: 'transit_vehicle_kit',
    skin: 'depot_maintenance',
  });
  b.prop('barrier', 166, 23, 2, 1);
  b.prop('pallet', 164, 20, 2, 1, { look: 'pillows' });
  b.prop('counter', 165, 21, 1, 1, { rot: WEST, look: 'snoozle_display_kit', skin: 'hx9_tester' });
  b.prop('barrel', 165, 22, 1, 1, { color: 0xb784e0 });
  b.prop('pallet', 170, 22, 2, 1, { look: 'pillows' });
  b.prop('crate', 172, 21, 1, 1, { color: 0xb784e0 });

  // Snoozle Sleep Shop (pitched gable showroom roof + `sleep_showroom_kit` + giant plush sheep & HX-9 tester!)
  b.walls(155, 24, 179, 33, WALL.BUILDING, STOREY);
  b.facadeStyle(155, 24, 179, 33, {
    color: 0x6b458a,
    roof: 0x362244,
    roofKind: 'gable',
    ridgeAxis: 'x',
    storeys: 1,
  });
  lay.zone('sleep_shop', {
    x: 156,
    z: 25,
    w: 23,
    d: 8,
    floor: F.INTERIOR,
    area: 'boardwalk_shop',
    dressing: 'sleep_shop',
  });
  b.carve(159, 24, 161, 24, F.INTERIOR);
  b.carve(174, 24, 176, 24, F.INTERIOR);
  lightbox(160.5, 23.82, N, 'SNOOZLE SLEEP SHOP', { w: 4.8, h: 0.9, y: 3.55, color: 0xff7ac8 });
  lightbox(167.0, 32.85, N, 'SWEET DREAMS — HX-9', {
    w: 4.8,
    h: 0.75,
    y: 2.9,
    color: 0xff7ac8,
    color2: 0x2b1640,
  });
  b.prop('beacon', 162, 23, 1, 1, { rot: N, look: 'neon_marquee_kit', skin: 'snoozle' });
  b.prop('desk', 163, 27, 2, 1, { rot: N, look: 'snoozle_display_kit', skin: 'plush_sheep' });
  b.prop('counter', 171, 27, 1, 1, { rot: N, look: 'snoozle_display_kit', skin: 'hx9_tester' });
  b.prop('bench', 157, 31, 2, 1, { rot: N, look: 'sleep_showroom_kit', skin: 'display_bed' });
  b.prop('shelf', 160, 31, 2, 1, { rot: N, look: 'sleep_showroom_kit', skin: 'mattress_rack' });
  b.prop('bench', 165, 31, 2, 1, { rot: N, look: 'sleep_showroom_kit', skin: 'display_bed' });
  b.prop('shelf', 169, 31, 2, 1, { rot: N, look: 'sleep_showroom_kit', skin: 'mattress_rack' });
  b.prop('bench', 173, 31, 2, 1, { rot: N, look: 'sleep_showroom_kit', skin: 'display_bed' });
  b.prop('desk', 158, 28, 2, 1, { rot: S, look: 'sleep_showroom_kit', skin: 'pillow_bin' });
  b.prop('desk', 176, 28, 2, 1, { rot: S, look: 'sleep_showroom_kit', skin: 'pillow_bin' });
  b.prop('beacon', 167, 26, 1, 1, { rot: S, look: 'sleep_showroom_kit', skin: 'cloud_mobile' });
  b.prop('beacon', 178, 26, 1, 1, { rot: WEST, look: 'sleep_showroom_kit', skin: 'cloud_mobile' });
  b.prop('terminal', 157, 26, 1, 1, { look: 'mannequin' });
  b.prop('pallet', 164, 29, 2, 1, { look: 'pillows' });
  b.pick('ammo', 161, 30);
  b.pick('medkit', 169, 30);
  b.pick('firebomb', 177, 31);
  b.note(
    172,
    28,
    'Staff memo',
    'SWEET DREAMS NIGHT PROMO: every customer gets a free spritz from the Hush tester! New tester stock came in a crate marked HX-9. Same thing, only stronger. Mgmt.',
  );
  b.lamp(162, 29.5);
  b.lamp(172, 29.5);
  b.waysign('board', 158, 22, S, { face: WEST, text: 'DETOUR' });
  b.waysign('board', 177, 22, E, { text: 'RIVER' });
  b.nightlight(156, 26, '+x'); // Trap: Sleep shop nightlight

  // River & Far-Bank Industrial Skyline (water cleanly trimmed around Burst Room 2 at 196..200,106..110!)
  b.carve(222, 0, 233, 107, F.WATER);
  b.carve(202, 108, 238, 178, F.WATER);
  b.carve(196, 112, 201, 178, F.WATER);
  b.carve(190, 126, 195, 178, F.WATER);
  for (const [z0, z1, h, col, roof] of [
    [0, 17, 6.4, 0x2d3254, 0x1e2138],
    [18, 34, 10.5, 0x3b3152, 0x261f38],
    [35, 53, 7.4, 0x253e52, 0x182b3a],
    [54, 71, 12.6, 0x42334a, 0x2b2030],
    [72, 89, 6.4, 0x28384d, 0x1a2636],
    [90, 107, 9.6, 0x342f54, 0x221e38],
  ] as const) {
    b.walls(234, z0, 239, z1, WALL.BUILDING, h);
    b.facadeStyle(234, z0, 239, z1, {
      color: col,
      roof,
      plain: z0 !== 35,
      industrial: true,
      parapet: true,
      roofClutter: true,
      storeys: Math.round(h / 4.2),
    });
  }
  // Dot's Pale Maritime Dispatch Tower with glowing control cab, DISPATCH collar & blinking red beacon!
  b.deco('dispatch_tower', 236.5, 44.5, { w: 2.4, h: 18, color: 0xe8e3f0, text: 'DISPATCH' });

  // Stepped Bayfront Promenade (broken mid-way by F.WOOD Harbor Pier Boardwalk Hub -> max straight road 54 m!)
  lay.zone('promenade_n', {
    x: 210,
    z: 20,
    w: 12,
    d: 22,
    floor: F.SIDEWALK,
    dressing: 'waterfront',
  });
  b.paint(219, 21, 221, 41, F.CONCRETE);
  b.surfaceZone(210, 20, 221, 41, 'canal_quay');

  // Timber Harbor Boardwalk Hub & Bespoke Octagonal Harbor Gazebo Pavilion (F.WOOD + openSky!)
  lay.zone('promenade_hub', {
    x: 208,
    z: 42,
    w: 14,
    d: 9,
    floor: F.WOOD,
    dressing: 'waterfront',
    openSky: true,
  });
  b.prop('beacon', 212, 45, 3, 3, { rot: E, look: 'harbor_gazebo_kit', skin: 'pavilion' });
  b.prop('desk', 210, 42, 2, 1, { rot: S, look: 'pizzeria_dining_kit', skin: 'table_checkered' });
  b.prop('desk', 210, 49, 2, 1, { rot: N, look: 'pizzeria_dining_kit', skin: 'table_checkered' });

  lay.zone('promenade_s', {
    x: 210,
    z: 51,
    w: 12,
    d: 28,
    floor: F.SIDEWALK,
    dressing: 'waterfront',
  });
  b.paint(219, 51, 221, 78, F.CONCRETE);
  b.surfaceZone(210, 51, 221, 78, 'canal_quay');

  for (const [x, z] of [
    [217, 28],
    [217, 62],
  ])
    b.prop('tree', x, z);
  // Tourist binoculars aimed straight EAST across the river at Dot's blinking Dispatch Tower!
  b.prop('beacon', 220, 44, 1, 1, { rot: E, look: 'scenic_overlook_kit', skin: 'binoculars' });
  for (const [wz, skin] of [
    [22, 'bollard'],
    [32, 'canal_lamp_double'],
    [38, 'lifering_post'],
    [42, 'bollard'],
    [51, 'canal_lamp_double'],
    [58, 'bollard'],
    [66, 'lifering_post'],
    [74, 'canal_lamp_double'],
  ] as const)
    b.prop('beacon', 221, wz, 1, 1, { rot: WEST, look: 'waterfront_kit', skin });
  for (const [rz, rd] of [
    [23, 9],
    [33, 5],
    [52, 6],
    [59, 7],
    [67, 7],
  ] as const)
    b.prop('barrier', 221, rz, 1, rd, {
      rot: WEST,
      look: 'harbor_rail_kit',
      skin: 'bayfront_chain',
    });
  b.prop('bench', 216, 30, 1, 2, { rot: E, look: 'bench_kit', skin: 'canal_timber' });
  b.prop('bench', 219, 39, 1, 2, { rot: E, look: 'bench_kit', skin: 'canal_timber' });
  b.prop('bench', 219, 53, 1, 2, { rot: E, look: 'bench_kit', skin: 'canal_timber' });
  b.prop('bench', 216, 60, 1, 2, { rot: E, look: 'bench_kit', skin: 'canal_timber' });
  // Waterfront boardwalk snack kiosks, off-axis cafe planters, cargo pallets & street furniture (zero centerline crate towers!)
  b.prop('counter', 210, 26, 1, 3, { rot: E, look: 'market_stall_kit', skin: 'boba' });
  b.prop('desk', 212, 26, 1, 2, { rot: E, look: 'pizzeria_dining_kit', skin: 'table_checkered' });
  b.prop('beacon', 210, 32, 1, 1, { rot: E, look: 'street_furniture_kit', skin: 'newsbox' });
  b.prop('bush', 211, 34);
  b.prop('pallet', 210, 35, 2, 1);
  b.prop('dumpster', 210, 56);
  b.prop('bush', 211, 63);
  b.prop('pallet', 210, 64, 2, 1);
  b.prop('counter', 210, 68, 1, 3, { rot: E, look: 'market_stall_kit', skin: 'skewer' });
  b.prop('desk', 212, 69, 1, 2, { rot: E, look: 'pizzeria_dining_kit', skin: 'table_checkered' });
  b.prop('beacon', 210, 74, 1, 1, { rot: E, look: 'street_furniture_kit', skin: 'hydrant' });
  // Flanking promenade lamps (keeps River Pier entrance z=45..47 100% unobstructed!)
  for (const z of [28, 38, 42.5, 49.5, 58, 70]) b.lamp(220.4, z);
  b.waysign('board', 214, 28, S, { text: 'FERRY' });
  b.density(210, 20, 221, 78, 1.3);

  // Widened River Pier overlooking Dot's Dispatch Tower (5-tile wood pier with twin harbor rails & 6 m clear deck!)
  lay.zone('river_pier', {
    x: 222,
    z: 44,
    w: 8,
    d: 5,
    floor: F.WOOD,
    dressing: 'waterfront',
    openSky: true,
  });
  b.prop('barrier', 222, 44, 7, 1, { rot: S, look: 'harbor_rail_kit', skin: 'bayfront_chain' });
  b.prop('barrier', 222, 48, 7, 1, { rot: N, look: 'harbor_rail_kit', skin: 'bayfront_chain' });
  b.prop('beacon', 229, 44, 1, 1, { rot: S, look: 'waterfront_kit', skin: 'bollard' });
  b.prop('beacon', 229, 48, 1, 1, { rot: N, look: 'waterfront_kit', skin: 'lifering_post' });
  b.prop('desk', 229, 46, 1, 1, { rot: E, look: 'scenic_overlook_kit', skin: 'skyline_plaque' });
  b.prop('desk', 227, 45, 1, 1, { rot: S, look: 'safehouse_refuge_kit', skin: 'supply_table' });
  b.pick('ammo', 228, 46);
  b.pick('rattle', 228, 45);
  // Pier lamp tucked cleanly on south railing edge so walkway vista to Dot's Dispatch Tower is 100% clear!
  b.lamp(224.2, 47.85);

  // Pass-Through Saltwater Taffy Boardwalk Arcade (`taffy_arcade` dressing + bespoke `taffy_arcade_kit`!)
  lay.zone('taffy_shop', {
    x: 200,
    z: 36,
    w: 8,
    d: 9,
    floor: F.TILES,
    area: 'boardwalk_shop',
    dressing: 'taffy_arcade',
  });
  b.carve(208, 38, 209, 40, F.TILES); // north-east opening onto Promenade N
  b.carve(208, 42, 208, 44, F.TILES); // south-east opening straight onto Wooden Harbor Boardwalk Hub!
  lightbox(209.85, 40.5, E, 'SALTWATER TAFFY & ARCADE', {
    w: 3.6,
    h: 0.75,
    y: 3.45,
    color: 0xff7ac8,
    color2: 0x261a42,
  });
  b.prop('terminal', 200, 37, 1, 2, { rot: E, look: 'taffy_arcade_kit', skin: 'arcade_cab' });
  b.prop('terminal', 200, 40, 1, 2, { rot: E, look: 'taffy_arcade_kit', skin: 'arcade_cab' });
  b.prop('terminal', 200, 43, 1, 1, { rot: E, look: 'taffy_arcade_kit', skin: 'claw_crane' });
  b.prop('crate', 203, 36, 2, 1, { rot: S, look: 'taffy_arcade_kit', skin: 'taffy_puller' });
  b.prop('terminal', 206, 36, 1, 1, { rot: S, look: 'taffy_arcade_kit', skin: 'claw_crane' });
  b.prop('counter', 204, 39, 1, 3, { rot: E, look: 'taffy_arcade_kit', skin: 'candy_counter' });
  b.prop('bench', 204, 44, 2, 1, { rot: N, look: 'pizzeria_dining_kit', skin: 'table_checkered' });
  b.pick('medkit', 203, 42);
  b.pick('armor', 204, 37);
  b.pick('cocoa', 206, 43);
  b.lamp(202, 38.5);
  b.lamp(206, 42.5);

  // ==================================================================
  // ZONE 15: GLAZED `ferry_terminal`, CLEAR SIDING YARD & GROUNDED `viaductBridge` FREIGHT BRIDGE
  // ==================================================================
  // Stamp `ferry_terminal` (22x12x2) at (200, 79) -> occupies x=200..221, z=79..90!
  //   - North entrance (x=210..213, z=79) connects cleanly to Promenade South (z=78)
  //   - East full-height 4.2 m glazed harbor curtain wall (x=221) opens DIRECTLY onto moored `night_ferry`!
  //   - Relocated SW interior stairs gated cleanly via `doors: { wharf_stairs: 'shutter' }`!
  //   - lv1 `wharf_west` (x=200, z=83..85) feeds directly WEST onto Freight Bridge (x1=199)!
  const ferry = lay.stamp('ferry_terminal', {
    x: 200,
    z: 79,
    rot: 0,
    skin: 'night_ferry',
    as: 'ferry',
    doors: { wharf_stairs: 'shutter' },
  });
  b.areaStyle(201, 80, 220, 89, 'ferry_terminal', 'ferry_concourse');
  b.level(1);
  b.areaStyle(201, 80, 220, 89, 'none', 'rail_yard');
  b.level(0);
  const wharfInnerShutter = ferry.doors.wharf_stairs;
  const freightStairs = ferry.doors.south_yard;
  const ferrySwitch = b.obj('terminal', 201, 80, 'Open the freight stairs (ALARMED!)');

  lightbox(212.0, 78.75, N, 'NIGHT FERRY TERMINAL', { w: 6.2, h: 1.0, y: 3.55, color: 0x5ff2e0 });
  // Harbor-facing exterior facade sign mounted proudly outside east glass (visible from Night Ferry & river!)
  lightbox(222.25, 84.5, E, 'MALLOW BAY FERRY TERMINAL', {
    w: 6.8,
    h: 0.9,
    y: 3.4,
    color: 0x5ff2e0,
    color2: 0x16243a,
  });
  lightbox(207.5, 80.15, S, 'NO SAILINGS', {
    w: 3.0,
    h: 0.9,
    y: 2.6,
    color: 0xffffff,
    color2: 0xe03131,
  });
  lightbox(214.0, 80.15, S, 'DEPARTURES — CANCELLED', {
    w: 5.0,
    h: 0.75,
    y: 3.1,
    color: 0xffd43b,
    color2: 0x1b2238,
  });
  // Concourse passenger cafe table, evac notice board, luggage, quay bollards & emergency supply table
  b.prop('desk', 204, 88, 2, 1, { rot: N, look: 'safehouse_refuge_kit', skin: 'supply_table' });
  b.prop('desk', 216, 80, 1, 1, { rot: S, look: 'safehouse_refuge_kit', skin: 'evac_whiteboard' });
  b.prop('desk', 218, 80, 2, 1, { rot: S, look: 'pizzeria_dining_kit', skin: 'table_checkered' });
  b.prop('crate', 212, 88, 1, 1, { color: 0x7a4e36 });
  b.prop('crate', 213, 88, 1, 1, { color: 0x4b6280 });
  b.prop('bench', 217, 89, 2, 1, { rot: N, look: 'bench_kit', skin: 'canal_timber' });
  b.prop('beacon', 220, 80, 1, 1, { rot: WEST, look: 'waterfront_kit', skin: 'bollard' });
  b.prop('beacon', 220, 89, 1, 1, { rot: WEST, look: 'waterfront_kit', skin: 'bollard' });
  // Multi-deck illuminated white Night Ferry moored FLUSH against east harbor quay (x=222 -> fenders hug quay wall!)
  b.prop('barge', 222, 80, 2, 10, { rot: WEST, look: 'ferry_vessel_kit', skin: 'night_ferry' });
  b.note(
    202,
    83,
    "Ferry master's note",
    "Last sailing 11:40. Moored her and turned in early for Sweet Dreams Night. The freight stairs switch is in the ticket office. It's alarmed, so DON'T. Hal",
  );
  b.pick('medkit', 202, 88);
  b.pick('medkit', 203, 88);
  b.pick('ammo', 201, 87);
  b.pick('ammo', 201, 88);
  b.pick('firebomb', 203, 87);
  b.waysign('neon', 210, 78, S, { wall: '-x' });

  // Siding Yard south of Ferry Terminal (x=200..219, z=91..102 — open steel stairs shifted east clear of SW stairwell!)
  lay.zone('siding_yard', {
    x: 200,
    z: 91,
    w: 20,
    d: 12,
    floor: F.CONCRETE,
    dressing: 'rail_yard',
  });
  // Clean open steel_stairs + full blank masonry backing along Ferry south wall (zero doors behind stairs or FREIGHT STAIRS sign!)
  b.facadeStyle(206, 90, 218, 90, {
    color: 0x3b6682,
    roof: 0x243f52,
    plain: true,
    blank: true,
  });
  b.stairs(213, 91, 215, 93, '-z', F.CONCRETE, 'steel_stairs');
  b.level(1);
  b.carve(213, 90, 215, 90, F.CONCRETE); // step-off landing onto solid Wharf Halt deck (clear of SW stairwell 207..209!)
  b.level(0);
  // All 3 Siding Yard rolling stock cars aligned STRICTLY on b.rail(200, 98.0, 219, 98.0) with end buffer stop!
  b.prop('container', 200, 97, 6, 2, { look: 'rail_rolling_stock_kit', skin: 'freight_boxcar' });
  b.prop('container', 207, 97, 6, 2, { look: 'rail_rolling_stock_kit', skin: 'open_boxcar' });
  b.prop('hopper', 213, 97, 5, 2, { look: 'rail_rolling_stock_kit', skin: 'coal_hopper' });
  b.prop('barrier', 219, 97, 1, 2, { rot: E, look: 'rail_rolling_stock_kit', skin: 'buffer_stop' });
  b.prop('crate', 206, 91, 1, 1, { color: 0x7d5536 });
  b.prop('pallet', 201, 101, 2, 1);
  b.prop('crate', 210, 101, 1, 1, { color: 0x9b6b43 });
  b.prop('crate', 218, 93, 1, 1, { color: 0x7d5536 });
  b.prop('barrel', 218, 94, 1, 1, { color: 0x3b6e8c });
  b.rail(200, 98, 219, 98);
  b.lamp(206, 91.5);
  b.lamp(211.5, 93.5);
  b.lamp(216.5, 93.5);
  b.waysign('spray', 210, 91, E, { wall: '-z', text: 'FREIGHT STAIRS' });
  b.density(200, 91, 219, 102, 0.6);

  // ==================================================================
  // ZONE 16: DARK FLASHLIGHT MALLOW JUNCTION & `signal_box_embankment` (CP3!)
  //   (Carved BEFORE Freight Bridge so the bridge's west approach stairs stamp cleanly on top!)
  // ==================================================================
  lay.zone('mallow_junction', {
    x: 142,
    z: 68,
    w: 17,
    d: 39,
    floor: F.CONCRETE,
    dressing: 'rail_yard',
  });

  // Grounded Freight Bridge (`lay.viaductBridge` on lv1: timber F.WOOD rail deck -> ZERO >= 80 m straight road,
  // Brute-safe piers, mid-span signal passing bay, single-layer steel trusses, auto under-bridge lamp pruning,
  // plain concrete west stairs into Mallow Junction!)
  lay.viaductBridge({
    id: 'freight_bridge',
    x0: 159,
    z0: 83,
    x1: 199,
    z1: 85,
    lv: 1,
    floor: F.WOOD,
    openSides: ['west', 'east'],
    truss: true,
    passingBay: { at: 178, len: 8, widen: 1 },
    pillars: true,
    pillarEvery: 6,
    pillarLook: 'steel_beam',
    lamps: true,
    clearUnderLamps: true,
    approaches: [{ side: 'west', len: 4, width: 3, style: 'steel_stairs', cheekWalls: true }],
  });
  b.level(1);
  // Wharf Halt siding spur rail directly under `coal_hopper` + buffer stops + cargo pallets & bridge passing-bay cover!
  b.rail(203, 82.0, 215, 82.0);
  b.prop('hopper', 204, 81, 8, 2, { look: 'rail_rolling_stock_kit', skin: 'coal_hopper' });
  b.prop('barrier', 215, 81, 1, 2, { rot: E, look: 'rail_rolling_stock_kit', skin: 'buffer_stop' });
  b.prop('barrier', 219, 84, 1, 1, { rot: E, look: 'rail_rolling_stock_kit', skin: 'buffer_stop' });
  b.prop('pallet', 217, 81, 2, 1);
  b.prop('crate', 218, 88, 1, 1, { color: 0x7d5536 });
  b.prop('pillar', 200, 82, 1, 1, { rot: WEST, look: 'signal_gantry_kit', skin: 'wharf_caution' });
  b.prop('pillar', 184, 82, 1, 1, { rot: S, look: 'signal_gantry_kit', skin: 'semaphore' });
  b.prop('barrier', 180, 82, 2, 1, { look: 'sandbags' });
  b.prop('barrier', 182, 86, 2, 1, { look: 'sandbags' });
  b.pick('ammo', 201, 84);
  b.pick('ammo', 181, 83);
  b.pick('medkit', 211, 80);
  // Active track stops cleanly at x=161 BEFORE west approach stairs!
  b.rail(161, 84.5, 219, 84.5);
  b.waysign('spray', 201, 80, S, { wall: '-x', text: 'JUNCTION' });
  b.density(159, 79, 220, 89, 0.5);
  b.level(0);
  polyBackdrop(143, 108, 158, 118, {
    height: 10.5,
    color: 0x2a2748,
    lit: 0.0,
    plain: true,
    roofKind: 'sawtooth',
    tag: 'ch1_mallow_dark_warehouse',
  });
  // Proper junction signal gantries & overhead catenary masts
  b.prop('pillar', 153, 80, 1, 1, { rot: S, look: 'signal_gantry_kit', skin: 'junction_stop' });
  b.prop('pillar', 154, 88, 1, 1, { rot: N, look: 'signal_gantry_kit', skin: 'semaphore' });
  b.prop('crate', 153, 98, 1, 1, { color: 0x3b3d52 });
  b.prop('pillar', 144, 70, 1, 1, { rot: S, look: 'signal_gantry_kit', skin: 'semaphore' });
  b.prop('pillar', 143, 88, 1, 1, { rot: E, look: 'catenary_pole_kit', skin: 'galvanized' });
  b.prop('pillar', 143, 100, 1, 1, { rot: E, look: 'catenary_pole_kit', skin: 'galvanized' });

  // Stalled freight train splitting dark yard on twin real rail tracks (`rail_rolling_stock_kit`)
  // + dramatic walk-through open boxcar cut at z=89..90 with timber floor deck & boxcar roof canopy!
  b.rail(150, 68, 150, 106);
  b.rail(146, 70, 146, 105);
  b.prop('hopper', 149, 68, 2, 7, { look: 'rail_rolling_stock_kit', skin: 'coal_hopper' });
  b.prop('tank', 149, 75, 2, 7, { look: 'rail_rolling_stock_kit', skin: 'snoozle_tanker' });
  b.prop('container', 149, 82, 2, 7, { look: 'rail_rolling_stock_kit', skin: 'freight_boxcar' });
  // Clean open wooden crossing cut at z=89..90 flanked directly by corrugated freight_boxcar & open_boxcar (NO bus-shelter canopy!)
  b.paint(149, 89, 150, 90, F.WOOD);
  b.prop('container', 149, 91, 2, 6, { look: 'rail_rolling_stock_kit', skin: 'open_boxcar' });
  b.prop('tank', 149, 97, 2, 7, { look: 'rail_rolling_stock_kit', skin: 'snoozle_tanker' });
  b.prop('barrier', 149, 106, 2, 1, {
    rot: S,
    look: 'rail_rolling_stock_kit',
    skin: 'buffer_stop',
  });
  // West siding train cars grounded directly on b.rail(146, 70, 146, 105) + end buffer stop!
  b.prop('tank', 145, 74, 2, 6, { look: 'rail_rolling_stock_kit', skin: 'snoozle_tanker' });
  b.prop('container', 145, 92, 2, 6, { look: 'rail_rolling_stock_kit', skin: 'freight_boxcar' });
  b.prop('barrier', 145, 105, 2, 1, {
    rot: S,
    look: 'rail_rolling_stock_kit',
    skin: 'buffer_stop',
  });
  b.prop('pallet', 156, 74, 2, 1);
  b.prop('barrel', 143, 83, 1, 1, { color: 0x3b6e8c });
  b.prop('pallet', 143, 92, 1, 2);
  b.prop('barrel', 157, 102, 1, 1, { color: 0x6c4c38 });
  b.prop('crate', 158, 87);
  b.prop('barrel', 155, 87);
  b.waysign('spray', 156, 87, WEST, { wall: '-z', text: 'SIGNAL BOX' });
  lightbox(154.85, 84.5, WEST, 'FREIGHT LINE', { w: 3.4, h: 0.75, y: 3.3, color: 0xffd43b });
  b.prop('crate', 156, 97);
  b.prop('pallet', 154, 102);
  b.prop('crate', 143, 104);
  b.prop('barrel', 153, 89);
  b.prop('desk', 154, 69, 2, 1, { look: 'desk_kit', skin: 'office' });
  b.pick('medkit', 157, 69);
  b.pick('ammo', 157, 70);
  b.pick('machete', 152, 69);
  // Sparse moody yard lamps for true flashlight tension (south of SIGNAL BOX lightbox so sign reads 100% clear!)
  b.lamp(154, 88.4);
  b.lamp(142.4, 81.2);
  b.waysign('spray', 158, 89, S, { wall: '+x', text: 'SIGNAL BOX' });
  b.waysign('spray', 152, 106, WEST, { wall: '+z', text: 'SIGNAL BOX' });
  b.waysign('spray', 142, 95, N, { wall: '-x', text: 'SIGNAL BOX' });

  // Heritage Brick Signal Box Safe Room embedded cleanly in Railway Embankment (`signal_box_embankment` 12x9x2!)
  // Includes glazed 2F Watch-Tower Cabin (`lv1`, F.SAFE) peering straight down at Gerald in Depot Square!
  const sigbox = lay.stamp('signal_box_embankment', {
    x: 129,
    z: 72,
    rot: 0,
    skin: 'brick_signal_box',
    as: 'sigbox',
  });
  b.level(1);
  // Rich 2F Signal Watch Cabin (`brick_signal_box` skin already sets clean depot_bay/transit dressing -> zero interior boarded windows!)
  b.prop('counter', 135, 73, 1, 1, {
    rot: S,
    look: 'signal_interlocking_kit',
    skin: 'watch_console',
  });
  b.prop('terminal', 136, 73, 1, 1, {
    rot: S,
    look: 'signal_interlocking_kit',
    skin: 'track_diagram',
  });
  b.prop('beacon', 130, 75, 1, 1, {
    rot: WEST,
    look: 'signal_interlocking_kit',
    skin: 'spotting_scope',
  });
  b.prop('beacon', 139, 75, 1, 1, {
    rot: E,
    look: 'signal_interlocking_kit',
    skin: 'spotting_scope',
  });
  b.prop('desk', 131, 79, 2, 1, { rot: N, look: 'safehouse_refuge_kit', skin: 'supply_table' });
  b.prop('bench', 134, 79, 2, 1, { rot: N, look: 'safehouse_refuge_kit', skin: 'folding_cot' });
  b.pick('ammo', 133, 76);
  b.pick('medkit', 132, 76);
  // Clear lv1 embankment rock parapets outside the 2F watch-cabin windows so players see Gerald & Mallow Junction!
  b.open(128, 73, 128, 77);
  b.open(141, 73, 141, 77);
  b.fill(141, 78, 141, 79);
  b.walls(141, 78, 141, 79, WALL.ROCK, 0.65);
  b.fill(128, 78, 128, 79);
  b.walls(128, 78, 128, 79, WALL.ROCK, 0.65);
  b.level(0);
  // Roofed 1-tile stone tunnel thresholds on east (x=141) and west (x=128) through the embankment flanks!
  b.carve(141, 78, 141, 79, F.CONCRETE);
  b.carve(128, 78, 128, 79, F.CONCRETE);
  b.deco('arch', 127.8, 79.0, { w: 2.8, h: 4.1, d: 1.0, rot: WEST, style: 'brick' });
  lightbox(142.15, 78.5, E, 'SIGNAL BOX', { w: 3.6, h: 0.9, y: 3.2, color: 0xffd43b });

  const boxEntry = sigbox.doors.east_entry;
  const boxDoor = sigbox.doors.west_exit;
  const boxLever = b.obj('lever', 131, 79, 'Open the depot-side door');
  b.prop('terminal', 136, 73, 1, 1, {
    rot: S,
    look: 'signal_interlocking_kit',
    skin: 'track_diagram',
  });
  b.prop('shelf', 139, 75, 1, 2, { rot: WEST, look: 'safehouse_refuge_kit', skin: 'gun_rack' });
  b.prop('shelf', 133, 79, 2, 1, { rot: N, look: 'pantry_rack_kit', skin: 'fortified_supplies' });
  b.prop('desk', 135, 79, 2, 1, { rot: N, look: 'safehouse_refuge_kit', skin: 'supply_table' });
  for (const x of [131, 132, 134, 135]) b.pick('medkit', x, 77);
  b.pick('ammo', 138, 79);
  b.pick('ammo', 131, 76);
  b.pick('ammo', 139, 79);
  b.pick('rifle', 131, 75);
  b.pick('autoshotgun', 132, 75);
  b.pick('shotgun', 135, 75);
  b.pick('smg', 135, 76);
  b.pick('launcher', 133, 77);
  b.pick('deagle', 137, 78);
  b.pick('armor', 138, 74);
  b.pick('firebomb', 132, 78);
  b.pick('rattle', 139, 78);
  b.waysign('spray', 128, 79, WEST, { wall: '+z', text: 'DEPOT' });

  // ==================================================================
  // LAYER 3: QUEST (ALL 24 STEPS + AUTHORED HOLDSCRIPTS + MANDATORY SNACKER GATE)
  // ==================================================================
  // Spawns in NORTH half of Suds & Bubbles looking SOUTH (+Z) at CB Radio, washers & street window!
  b.start([
    [8.5, 8.0],
    [10.0, 8.0],
    [11.5, 8.0],
    [13.0, 8.0],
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
    { x0: 19, z0: 42, x1: 29, z1: 47 },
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
    { x0: 36, z0: 64, x1: 48, z1: 72 },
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
    lanes: {
      A: [{ x0: 58, z0: 87, x1: 64, z1: 101 }],
      B: [{ x0: 28, z0: 102, x1: 35, z1: 113 }],
    },
    holdScript: [
      { kind: 'wave', secs: 25, lanes: ['A'], msg: 'Here they come down Crust Alley!' },
      { kind: 'breather', secs: 10, msg: 'Quick breather — reload!' },
      {
        kind: 'final',
        secs: 25,
        lanes: ['A', 'B'],
        specials: 1,
        msg: "Both sides! Gate's almost up!",
      },
    ],
    radio: [
      ['Dot', "Avenue's jammed with cars. Cut through the garage. The gate's loud, so get ready."],
      ['Pip', 'Loud is my middle name.'],
      ['Nori', 'Your middle name is Bartholomew.'],
    ],
  });
  b.reach(
    { x0: 78, z0: 127, x1: 88, z1: 134, lv: 2 },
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
    { x0: 166, z0: 127, x1: 180, z1: 131 },
    {
      objective: 'Get everyone into the library',
      checkpoint: true,
      closes: [libraryEntry],
      radio: [
        [
          'Dot',
          "Stair tower on the south edge of that roof goes down to the square. Library's across it.",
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
    at: [178.5, 100.5],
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
    lanes: {
      A: [
        { x0: 167, z0: 66, x1: 171, z1: 82 },
        { x0: 181, z0: 66, x1: 185, z1: 82 },
      ],
      B: [{ x0: 152, z0: 44, x1: 174, z1: 47 }],
    },
    holdScript: [
      { kind: 'wave', secs: 28, lanes: ['A'], msg: 'Tram bell woke the whole block!' },
      { kind: 'breather', secs: 10, msg: "Bell's warming up — reload!" },
      {
        kind: 'wave',
        secs: 26,
        lanes: ['A', 'B'],
        specials: 2,
        msg: 'Pie Lane too — watch the ladder!',
      },
      { kind: 'final', secs: 26, lanes: ['A', 'B'], msg: 'Almost rolling — hold the bridge!' },
    ],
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
    { x0: 82, z0: 54, x1: 90, z1: 57 },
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
  // Ends RIGHT AT the Food Court archway threshold -> immediate direct sightline to Midnight Snacker!
  b.reach(
    { x0: 55, z0: 31, x1: 62, z1: 33 },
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
  // Signature Boss: Midnight Snacker with mandatory `bossOpens` gate onto Lantern Canal!
  b.reach(
    { x0: 55, z0: 14, x1: 60, z1: 17 },
    {
      objective: 'Get through the food court',
      boss: 'snacker',
      bossAt: [57.5, 24.5],
      bossOpens: [canalExitGate],
      radio: [
        ['Dot', "Sweet pea, something's raiding the food stalls. Something big, and still hungry."],
        ['Pip', "He's hugging a FRIDGE DOOR. That's the Fridge Raider. I don't make the rules."],
        ['Nori', 'When its belly puffs up, it inhales. Get behind a post. Not a counter, a post.'],
        ['Mochi', 'If it eats somebody, shoot the glowing belly! Returned to sender!'],
      ],
    },
  );
  b.reach(
    { x0: 142, z0: 13, x1: 148, z1: 17 },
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
    opens: [freightStairs, wharfInnerShutter],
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
    { x0: 151, z0: 82, x1: 155, z1: 88 },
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
    { x0: 130, z0: 73, x1: 139, z1: 79 },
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
    { x0: 94, z0: 70, x1: 110, z1: 81 },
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
        { x0: 128, z0: 78, x1: 128, z1: 79 },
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

  // ==================================================================
  // LAYER 4: BURST ROOMS (9 THEMED & LIT INTERIORS + 27 FAKE DOORS ALONG THE REVAMPED ROUTE!)
  //   Back-wall pickup rows/cols & 2-tile door mouths are strictly preserved clear in every room!
  // ==================================================================
  const R = (x0: number, z0: number, x1: number, z1: number) => ({ x0, z0, x1, z1 });
  // 1) East of Marshmallow Ave S-bend (Bodega Stockroom; back wall x=46 clear!)
  b.burstRoom(R(43, 25, 46, 29), R(42, 26, 42, 27), '-x', { trigger: 'behind', size: 16 });
  b.areaStyle(43, 25, 46, 29, 'boardwalk_shop', 'retail');
  b.prop('shelf', 44, 25, 2, 1, { rot: S, look: 'convenience_mart_kit', skin: 'snack_gondola' });
  b.prop('crate', 44, 29, 1, 1, { rot: N, look: 'clothesline_kit', skin: 'detergent_pallet' });
  b.lamp(44.5, 27);
  b.fakeDoor(42, 30, 42, 31, '-x');
  b.fakeDoor(42, 33, 42, 34, '-x');
  b.fakeDoor(30, 45, 30, 46, '-x');
  // 2) West flank of City Hall Square (Festival Props Storage; back wall x=90 clear!)
  b.burstRoom(R(90, 149, 94, 153), R(95, 150, 95, 151), '+x', { trigger: 'behind', size: 16 });
  b.areaStyle(90, 149, 94, 153, 'none', 'burst_workshop');
  b.prop('beacon', 92, 149, 1, 1, {
    rot: S,
    look: 'festival_stage_full_kit',
    skin: 'speaker_stack',
  });
  b.prop('desk', 91, 153, 2, 1, { rot: N, look: 'safehouse_refuge_kit', skin: 'supply_table' });
  b.lamp(92, 151);
  b.fakeDoor(95, 122, 95, 123, '+x');
  b.fakeDoor(95, 128, 95, 129, '+x');
  b.fakeDoor(95, 136, 95, 137, '+x');
  // 3) Library Row Wash Alley East (Laundry Boiler Room — perimeter sealed solid brick clear of river water!)
  b.fill(195, 105, 201, 111);
  b.walls(195, 105, 201, 111, WALL.BUILDING, 6.4);
  b.burstRoom(R(196, 106, 200, 110), R(195, 107, 195, 108), '-x', { trigger: 'behind', size: 16 });
  b.areaStyle(196, 106, 200, 110, 'laundry', 'laundry');
  b.prop('crate', 197, 106, 2, 1, { rot: S, look: 'clothesline_kit', skin: 'laundry_cart' });
  b.prop('crate', 198, 110, 1, 1, { rot: N, look: 'clothesline_kit', skin: 'detergent_pallet' });
  b.lamp(198, 108);
  b.fakeDoor(195, 112, 195, 113, '-x');
  b.fakeDoor(195, 116, 195, 117, '-x');
  b.fakeDoor(161, 110, 161, 111, '+x');
  // 4) Clocktower Corner / Bell St North (Bakery / Clockmaker Backroom; back wall z=36 clear!)
  b.burstRoom(R(102, 36, 106, 40), R(103, 41, 104, 41), '+z', { trigger: 'fuse', size: 12 });
  b.areaStyle(102, 36, 106, 40, 'diner', 'bakery_lane');
  b.prop('shelf', 102, 37, 1, 2, { rot: E, look: 'pantry_rack_kit', skin: 'pie_racks' });
  b.prop('desk', 106, 37, 1, 2, {
    rot: WEST,
    look: 'pizzeria_dining_kit',
    skin: 'table_checkered',
  });
  b.lamp(104, 38);
  b.fakeDoor(98, 41, 99, 41, '+z');
  b.fakeDoor(107, 41, 108, 41, '+z');
  b.fakeDoor(128, 50, 128, 51, '-x');
  // 5) Butterwick Night Market West (Noodle Prep Pantry; back wall x=42 clear!)
  b.burstRoom(R(42, 43, 46, 47), R(47, 44, 47, 45), '+x', {
    trigger: 'fuse',
    size: 12,
    special: 'leaper',
  });
  b.areaStyle(42, 43, 46, 47, 'food_court', 'noodle_bar');
  b.prop('counter', 44, 43, 2, 1, { rot: S, look: 'noodle_bar_kit', skin: 'ramen_counter' });
  b.prop('beacon', 44, 47, 1, 1, { rot: N, look: 'noodle_bar_kit', skin: 'chochin_stand' });
  b.lamp(44, 45);
  b.fakeDoor(47, 35, 47, 36, '+x');
  b.fakeDoor(47, 48, 47, 49, '+x');
  b.fakeDoor(47, 53, 47, 54, '+x');
  // 6) Lantern Canal Mid South Bank (Warm Timber Canal Boathouse — life rings, timber benches, supply table; back wall z=28 clear!)
  b.burstRoom(R(96, 24, 100, 28), R(98, 23, 99, 23), '-z', { trigger: 'behind', size: 16 });
  b.areaStyle(96, 24, 100, 28, 'boardwalk_shop', 'canal_quay_rich');
  b.prop('beacon', 96, 25, 1, 1, { rot: E, look: 'waterfront_kit', skin: 'lifering_post' });
  b.prop('bench', 96, 26, 1, 2, { rot: E, look: 'bench_kit', skin: 'canal_timber' });
  b.prop('beacon', 100, 25, 1, 1, { rot: WEST, look: 'waterfront_kit', skin: 'bollard' });
  b.prop('desk', 100, 26, 1, 2, { rot: WEST, look: 'safehouse_refuge_kit', skin: 'supply_table' });
  b.lamp(98, 26);
  b.fakeDoor(90, 23, 91, 23, '-z');
  b.fakeDoor(104, 23, 105, 23, '-z');
  b.fakeDoor(112, 23, 113, 23, '-z');
  // 7) Gumdrop Street South (Snoozle Mattress Stockroom; back wall z=23 clear!)
  b.burstRoom(R(187, 19, 191, 23), R(188, 18, 189, 18), '-z', {
    trigger: 'either',
    size: 16,
    special: 'charger',
  });
  b.areaStyle(187, 19, 191, 23, 'boardwalk_shop', 'sleep_shop');
  b.prop('shelf', 187, 20, 1, 2, { rot: E, look: 'sleep_showroom_kit', skin: 'mattress_rack' });
  b.prop('desk', 191, 20, 1, 2, { rot: WEST, look: 'sleep_showroom_kit', skin: 'pillow_bin' });
  b.lamp(189, 21);
  b.fakeDoor(193, 18, 194, 18, '-z');
  b.fakeDoor(152, 24, 153, 24, '-z');
  b.fakeDoor(147, 24, 148, 24, '-z');
  // 8) Bayfront Promenade West (Arcade Prize Vault; back wall x=204 clear!)
  b.burstRoom(R(204, 58, 208, 62), R(209, 59, 209, 60), '+x', {
    trigger: 'fuse',
    size: 12,
    special: 'leaper',
  });
  b.areaStyle(204, 58, 208, 62, 'boardwalk_shop', 'taffy_arcade');
  b.prop('terminal', 206, 58, 2, 1, { rot: S, look: 'taffy_arcade_kit', skin: 'arcade_cab' });
  b.prop('terminal', 206, 62, 1, 1, { rot: N, look: 'taffy_arcade_kit', skin: 'claw_crane' });
  b.lamp(206, 60);
  b.fakeDoor(209, 52, 209, 53, '+x');
  b.fakeDoor(209, 66, 209, 67, '+x');
  b.fakeDoor(209, 71, 209, 72, '+x');
  // 9) Mallow Junction Embankment side (Rail Maintainer's Tool Locker; back wall x=136 clear!)
  b.burstRoom(R(136, 98, 140, 102), R(141, 99, 141, 100), '+x', {
    trigger: 'behind',
    size: 16,
    special: 'charger',
  });
  b.areaStyle(136, 98, 140, 102, 'none', 'burst_workshop');
  b.prop('crate', 138, 98, 1, 1, { rot: S, look: 'depot_workshop_kit', skin: 'charger_cart' });
  b.prop('crate', 138, 102, 1, 1, { rot: N, look: 'depot_gantry_kit', skin: 'tool_chest' });
  b.lamp(138, 100);
  b.fakeDoor(141, 90, 141, 91, '+x');
  b.fakeDoor(141, 103, 141, 104, '+x');
  b.fakeDoor(159, 92, 159, 93, '-x');

  const def = b.done({
    id: META.id,
    title: META.title,
    subtitle: META.subtitle,
    intro: INTRO,
    theme: THEME,
  });
  // Filter dual-city doorway lamp in front of Kwik Mart (`a1_14`: tx=39, tz=18.6)
  // AND duplicate north bridge-corner lamps (`a3_24`, `32`) & passing-bay bollard stub (`a4_15`: tx=174.75, tz=86.82)
  def.lamps = def.lamps.filter((l) => {
    const tx = l.x / 2,
      tz = l.z / 2,
      ly = l.y ?? 0;
    if (ly === 0 && tx >= 37.5 && tx <= 40.5 && tz >= 17.5 && tz <= 19.5) return false;
    if (
      ly === 0 &&
      Math.abs(tz - 6.5) < 0.2 &&
      (Math.abs(tx - 62.5) < 0.2 || Math.abs(tx - 66.5) < 0.2)
    )
      return false;
    if (
      ly === 0 &&
      Math.abs(tz - 12.5) < 0.2 &&
      (Math.abs(tx - 102.5) < 0.2 || Math.abs(tx - 106.5) < 0.2)
    )
      return false;
    if (ly > 2 && Math.abs(tx - 174.75) < 0.3 && Math.abs(tz - 86.82) < 0.3) return false;
    return true;
  });
  return def;
}
