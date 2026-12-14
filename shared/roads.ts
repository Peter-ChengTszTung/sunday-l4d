// Grid-native Road, Intersection, and Parking Deck Builder (dependency-free, shared/ module).
// Lets agents author city streets, 4-lane avenues, highways, signalized intersections, and parking decks
// declaratively with automatic sidewalks, shoulders, lane markings, crosswalks, guardrails, lamps, and traffic signs.
import { STOREY, TILE } from './constants';
import {
  F,
  hash2,
  WALL,
  type LevelBuilder,
  type RailStyle,
  type RampDir,
  type Rect,
  type RoadMarking,
} from './level';

export type RoadPreset = 'alley' | 'street' | 'avenue' | 'highway';
export type RoadAxis = 'x' | 'z';
export type MedianKind = 'none' | 'double-yellow' | 'barrier';
export type GuardrailSide = 'none' | 'left' | 'right' | 'both';

export interface RoadTrafficOpts {
  /** 0..1 fraction of candidate slots filled with parked cars/vans (default 0.35). */
  density?: number;
  /** Facing direction along the road ('+x'|'-x'|'+z'|'-z'); defaults to road axis. */
  dir?: '+x' | '-x' | '+z' | '-z';
  /** Blueprint skins cycled across parked vehicles. */
  skins?: string[];
  /** Seed for deterministic placement. */
  seed?: number;
}

export interface RoadSpec {
  id: string;
  /** 'z' = runs North-South along Z; 'x' = runs East-West along X. */
  axis: RoadAxis;
  /** Start and end tile coordinates along `axis` (inclusive). */
  from: number;
  to: number;
  /** Centreline tile coordinate on the cross-axis. */
  at: number;
  lv?: number;
  preset?: RoadPreset;
  /** Number of vehicle lanes (2 = 6 tiles asphalt, 4 = 11 tiles asphalt). Overrides preset default. */
  lanes?: number;
  /** Sidewalk widths [negative-side, positive-side] in tiles. Overrides preset default. */
  sidewalk?: [number, number];
  median?: MedianKind;
  guardrail?: GuardrailSide;
  /** Crosswalk positions along `axis` (each paints a 3-tile zebra crossing + stop bars + signs). */
  crosswalks?: number[];
  /** Place traffic lights at crosswalks (default true for 'avenue'). */
  signals?: boolean;
  /** Street lamp spacing along `axis` in tiles (0 = none). */
  lampsEvery?: number;
  /** Optional parked traffic along lanes (always preserves >= 2-tile Brute clearance). */
  traffic?: RoadTrafficOpts;
  /**
   * @deprecated No-op. Obstacle-spam chicanes no longer satisfy straight-road checks.
   * Use `terminatedStreet`, `offsetJunction`, `roundabout`, `roadBend`, `roadRamp`, or `splineRoad` instead.
   */
  sightlineBreaks?: boolean | number;
}

export interface RoadBendSpec {
  id: string;
  /** Ordered orthogonal [x, z] centreline waypoints (>= 2 points; >= 3 points creates L-turns, doglegs, S-bends). */
  waypoints: readonly [number, number][];
  lv?: number;
  preset?: RoadPreset;
  lanes?: number;
  sidewalk?: [number, number];
  median?: MedianKind;
  guardrail?: GuardrailSide;
  lampsEvery?: number;
  traffic?: RoadTrafficOpts;
  /** @deprecated No-op. Use structural bends/offsets/ramps instead of obstacle spam. */
  sightlineBreaks?: boolean | number;
  /** Paint crosswalks + stop bars at interior 90-degree bends (default false). */
  cornerCrosswalks?: boolean;
  /** Place traffic signals at interior 90-degree bends (default false). */
  cornerSignals?: boolean;
}

export interface RoadBendHandle {
  id: string;
  lv: number;
  segments: RoadHandle[];
  corners: Rect[];
}

export interface RoadHandle {
  id: string;
  axis: RoadAxis;
  lv: number;
  from: number;
  to: number;
  at: number;
  lanes: number;
  preset: RoadPreset;
  asphalt: Rect;
  bounds: Rect;
  sidewalkNeg: Rect | null;
  sidewalkPos: Rect | null;
}

export interface IntersectionOpts {
  crosswalks?: boolean;
  signals?: boolean;
  stopBars?: boolean;
}

export interface ParkingDeckSpec {
  id: string;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  lv?: number;
  /** 'indoor' (default, F.INTERIOR + garage AreaStyle) or 'roof' (F.CONCRETE open sky). */
  kind?: 'indoor' | 'roof';
  /** 0..1 fraction of bays occupied by parked cars (default 0.5). */
  occupancy?: number;
  /** Pillar spacing along X (default 6 tiles, 0 = no pillars). */
  pillarEvery?: number;
  /** Place drive-aisle ceiling/area lamps (default true for 'indoor', false for 'roof'). */
  lamps?: boolean;
  /** Optional edge barrier style on roof decks (defaults to 'parapet' when kind='roof' & lv>=1). */
  railStyle?: RailStyle;
  skins?: string[];
  seed?: number;
}

export interface GarageRampSpec {
  id: string;
  /** Starting tile rect of the vehicular ramp (length along `dir` must be >= 4 tiles for gentle grade!). */
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  lv: number;
  dir: RampDir;
  /** Build solid plain concrete kerb walls flanking both sides of the ramp (default true; zero residential windows!). */
  kerbWalls?: boolean;
  /** Concrete kerb color (default 0x5c5e78). */
  kerbColor?: number;
}

export interface ParkingGarageSpec {
  id: string;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  /** Number of decks: 2 = lv0 + lv1 roof, 3 = lv0 + lv1 + lv2 roof (default 3). */
  decks?: 2 | 3;
  /** Exterior plain concrete color (default 0x585b74; zero apartment windows!). */
  color?: number;
  occupancy?: number;
  seed?: number;
  /** Optional lv1 collapse chasm (`b.open`) for dramatic L4D vertical hazard! */
  collapseHole?: { x0: number; z0: number; x1: number; z1: number };
  /** Edge rail style around `collapseHole` rim on lv1 (default 'none' so jagged rebar props frame the chasm cleanly). */
  collapseRailStyle?: RailStyle;
  /** Build a watertight enclosed concrete roof headhouse over Ramp 2 on lv2 (zero sky slit, zero hollow west trough). */
  roofHeadhouse?: boolean;
}

export interface ParkingGarageHandle {
  id: string;
  bounds: Rect;
  decks: Rect[];
  ramps: Rect[];
}

const PRESET_DEFAULTS: Record<
  RoadPreset,
  {
    lanes: number;
    asphaltW: number;
    sidewalk: [number, number];
    median: MedianKind;
    guardrail: GuardrailSide;
    lampsEvery: number;
    signals: boolean;
  }
> = {
  alley: {
    lanes: 1,
    asphaltW: 3,
    sidewalk: [0, 0],
    median: 'none',
    guardrail: 'none',
    lampsEvery: 16,
    signals: false,
  },
  street: {
    lanes: 2,
    asphaltW: 6,
    sidewalk: [2, 2],
    median: 'none',
    guardrail: 'none',
    lampsEvery: 14,
    signals: false,
  },
  avenue: {
    lanes: 4,
    asphaltW: 11,
    sidewalk: [3, 3],
    median: 'double-yellow',
    guardrail: 'none',
    lampsEvery: 12,
    signals: true,
  },
  highway: {
    lanes: 4,
    asphaltW: 11,
    sidewalk: [1, 1],
    median: 'barrier',
    guardrail: 'both',
    lampsEvery: 16,
    signals: false,
  },
};

const DEFAULT_CAR_SKINS = ['default', 'taxi', 'dreamwell', 'police', 'rust'] as const;

const N = Math.PI,
  S = 0,
  E = Math.PI / 2,
  WEST = -Math.PI / 2;

function yawOf(dir: '+x' | '-x' | '+z' | '-z'): number {
  return dir === '+x' ? E : dir === '-x' ? WEST : dir === '+z' ? S : N;
}

/** Build a complete orthogonal road with sidewalks, markings, crosswalks, signals, lamps, guardrails, and optional traffic. */
export function buildRoad(b: LevelBuilder, spec: RoadSpec): RoadHandle {
  const preset: RoadPreset = spec.preset ?? 'street';
  const def = PRESET_DEFAULTS[preset];
  const lv = spec.lv ?? b.storey;
  const saved = b.storey;

  const lo = Math.min(spec.from, spec.to);
  const hi = Math.max(spec.from, spec.to);
  const lanes = spec.lanes !== undefined ? spec.lanes : def.lanes;
  const asphaltW = spec.lanes !== undefined ? (lanes >= 4 ? 11 : lanes >= 2 ? 6 : 3) : def.asphaltW;
  const halfLo = Math.floor((asphaltW - 1) / 2);
  const halfHi = asphaltW - 1 - halfLo;
  const [swNeg, swPos] = spec.sidewalk ?? def.sidewalk;
  const median = spec.median ?? def.median;
  const guardrail = spec.guardrail ?? def.guardrail;
  const lampsEvery = spec.lampsEvery ?? def.lampsEvery;
  const signals = spec.signals ?? def.signals;

  if (spec.traffic?.dir) {
    const d = spec.traffic.dir;
    const valid = spec.axis === 'z' ? d === '+z' || d === '-z' : d === '+x' || d === '-x';
    if (!valid) {
      throw new Error(
        `Road '${spec.id}' (axis '${spec.axis}') has incompatible traffic.dir '${d}'`,
      );
    }
  }

  const cwSorted = [...(spec.crosswalks ?? [])].sort((a, c) => a - c);
  for (let i = 0; i < cwSorted.length; i++) {
    const cw = cwSorted[i];
    if (cw < lo + 1 || cw + 3 > hi) {
      throw new Error(`Road '${spec.id}' crosswalk at ${cw} spills outside [${lo + 1}..${hi - 3}]`);
    }
    if (i > 0 && cw - cwSorted[i - 1] < 5) {
      throw new Error(
        `Road '${spec.id}' crosswalks at ${cwSorted[i - 1]} and ${cw} overlap (need >= 5 tiles spacing)`,
      );
    }
  }

  const c0 = spec.at - halfLo;
  const c1 = spec.at + halfHi;
  const b0 = c0 - swNeg;
  const b1 = c1 + swPos;

  const rectOf = (a0: number, a1: number, x0: number, x1: number): Rect =>
    spec.axis === 'z' ? { x0, z0: a0, x1, z1: a1, lv } : { x0: a0, z0: x0, x1: a1, z1: x1, lv };

  const bounds = rectOf(lo, hi, b0, b1);
  const asphalt = rectOf(lo, hi, c0, c1);
  const sidewalkNeg = swNeg > 0 ? rectOf(lo, hi, b0, c0 - 1) : null;
  const sidewalkPos = swPos > 0 ? rectOf(lo, hi, c1 + 1, b1) : null;

  try {
    b.level(lv);

    // 1. Carve sidewalks + asphalt
    if (sidewalkNeg)
      b.carve(sidewalkNeg.x0, sidewalkNeg.z0, sidewalkNeg.x1, sidewalkNeg.z1, F.SIDEWALK);
    if (sidewalkPos)
      b.carve(sidewalkPos.x0, sidewalkPos.z0, sidewalkPos.x1, sidewalkPos.z1, F.SIDEWALK);
    b.carve(asphalt.x0, asphalt.z0, asphalt.x1, asphalt.z1, F.ASPHALT);

    // 2. Median markings / barriers (split around mid-block crosswalks so yellow lines never paint over zebra bars)
    // On even-width carriageways (e.g. 6-tile street), span [at..at+1] so ground.ts draws on the exact centerline seam.
    const medLo = spec.at;
    const medHi = asphaltW % 2 === 0 ? spec.at + 1 : spec.at;
    if (median === 'double-yellow' || median === 'barrier') {
      let segStart = lo;
      for (const cw of cwSorted) {
        if (cw - 1 >= segStart) {
          const medRect = rectOf(segStart, cw - 1, medLo, medHi);
          b.roadMarking({
            kind: 'median',
            lv,
            x0: medRect.x0,
            z0: medRect.z0,
            x1: medRect.x1,
            z1: medRect.z1,
            axis: spec.axis,
          });
        }
        segStart = Math.max(segStart, cw + 3);
      }
      if (segStart <= hi) {
        const medRect = rectOf(segStart, hi, medLo, medHi);
        b.roadMarking({
          kind: 'median',
          lv,
          x0: medRect.x0,
          z0: medRect.z0,
          x1: medRect.x1,
          z1: medRect.z1,
          axis: spec.axis,
        });
      }
    }
    const cwSet = new Set<number>();
    for (const cw of cwSorted) {
      for (let k = cw - 2; k <= cw + 4; k++) cwSet.add(k);
    }
    const medianBarrierSet = new Set<number>();
    if (median === 'barrier') {
      for (let pos = lo + 4; pos <= hi - 6; pos += 12) {
        if (cwSet.has(pos) || cwSet.has(pos + 2)) continue;
        if (spec.axis === 'z') b.prop('barrier', spec.at, pos, 1, 3);
        else b.prop('barrier', pos, spec.at, 3, 1);
        for (let k = pos - 1; k <= pos + 3; k++) medianBarrierSet.add(k);
      }
    }

    // 3. Edge guardrails (on sidewalk edge, or outer asphalt shoulder if sidewalk is 0 and asphaltW >= 6)
    const guardrailCells = new Set<number>();
    const markGuardrail = (gx: number, gz: number, gw: number, gd: number) => {
      for (let zz = gz; zz < gz + gd; zz++)
        for (let xx = gx; xx < gx + gw; xx++) guardrailCells.add(zz * b.W + xx);
    };
    const placeGuardrail = (crossPos: number) => {
      for (let pos = lo + 2; pos <= hi - 5; pos += 6) {
        if (cwSet.has(pos) || cwSet.has(pos + 3)) continue;
        if (spec.axis === 'z') {
          b.prop('barrier', crossPos, pos, 1, 4);
          markGuardrail(crossPos, pos, 1, 4);
        } else {
          b.prop('barrier', pos, crossPos, 4, 1);
          markGuardrail(pos, crossPos, 4, 1);
        }
      }
    };
    if (guardrail === 'left' || guardrail === 'both') {
      if (sidewalkNeg) placeGuardrail(c0 - 1);
      else if (asphaltW >= 6) placeGuardrail(c0);
    }
    if (guardrail === 'right' || guardrail === 'both') {
      if (sidewalkPos) placeGuardrail(c1 + 1);
      else if (asphaltW >= 6) placeGuardrail(c1);
    }

    // 4. Crosswalks + stop bars + traffic signals/signs (strictly on sidewalks, never blocking lanes!)
    for (const cw of cwSorted) {
      const cwRect = rectOf(cw, cw + 2, c0, c1);
      b.roadMarking({
        kind: 'crosswalk',
        lv,
        x0: cwRect.x0,
        z0: cwRect.z0,
        x1: cwRect.x1,
        z1: cwRect.z1,
        axis: spec.axis,
      });
      // Stop bars on both approaches
      const sbNeg = rectOf(cw - 1, cw - 1, c0, c1);
      const sbPos = rectOf(cw + 3, cw + 3, c0, c1);
      b.roadMarking({
        kind: 'stopbar',
        lv,
        x0: sbNeg.x0,
        z0: sbNeg.z0,
        x1: sbNeg.x1,
        z1: sbNeg.z1,
        side: spec.axis === 'z' ? '+z' : '+x',
      });
      b.roadMarking({
        kind: 'stopbar',
        lv,
        x0: sbPos.x0,
        z0: sbPos.z0,
        x1: sbPos.x1,
        z1: sbPos.z1,
        side: spec.axis === 'z' ? '-z' : '-x',
      });
      if (sidewalkNeg) {
        if (spec.axis === 'z') {
          b.prop('beacon', c0 - 1, cw - 1, 1, 1, {
            rot: N,
            look: 'traffic_sign_kit',
            skin: signals ? 'traffic_light' : 'crosswalk',
          });
        } else {
          b.prop('beacon', cw - 1, c0 - 1, 1, 1, {
            rot: WEST,
            look: 'traffic_sign_kit',
            skin: signals ? 'traffic_light' : 'crosswalk',
          });
        }
      }
      if (sidewalkPos) {
        if (spec.axis === 'z') {
          b.prop('beacon', c1 + 1, cw + 3, 1, 1, {
            rot: S,
            look: 'traffic_sign_kit',
            skin: signals ? 'traffic_light' : 'crosswalk',
          });
        } else {
          b.prop('beacon', cw + 3, c1 + 1, 1, 1, {
            rot: E,
            look: 'traffic_sign_kit',
            skin: signals ? 'traffic_light' : 'crosswalk',
          });
        }
      }
    }

    // 5. Directional lane arrows on multi-lane roads (consistent right-hand traffic on both axes)
    if (lanes >= 4) {
      const mid = Math.floor((lo + hi) / 2);
      if (!cwSet.has(mid)) {
        if (spec.axis === 'z') {
          b.roadMarking({ kind: 'lane_arrow', lv, x: c0 + 1, z: mid, dir: '+z' });
          b.roadMarking({ kind: 'lane_arrow', lv, x: c1 - 1, z: mid, dir: '-z' });
        } else {
          b.roadMarking({ kind: 'lane_arrow', lv, x: mid, z: c0 + 1, dir: '-x' });
          b.roadMarking({ kind: 'lane_arrow', lv, x: mid, z: c1 - 1, dir: '+x' });
        }
      }
    }

    // 6. Kerb street lamps (nudge clear of guardrails so lampposts never impale barriers)
    if (lampsEvery > 0) {
      const placeLampClear = (crossCoord: number, pos: number) => {
        const crossTile = Math.floor(crossCoord);
        for (const dp of [0, 1, -1, 2, -2]) {
          const p = pos + dp;
          if (p < lo + 2 || p > hi - 2) continue;
          const lx = spec.axis === 'z' ? crossCoord : p + 0.5;
          const lz = spec.axis === 'z' ? p + 0.5 : crossCoord;
          const tx = Math.floor(lx);
          const tz = Math.floor(lz);
          if (tx < 0 || tz < 0 || tx >= b.W || tz >= b.H) continue;
          if (guardrailCells.has(tz * b.W + tx) || b.propCell[lv * b.W * b.H + tz * b.W + tx])
            continue;
          if (crossTile < 0 || crossTile >= (spec.axis === 'z' ? b.W : b.H)) continue;
          b.lamp(lx, lz);
          return;
        }
      };
      for (let pos = lo + 4; pos <= hi - 4; pos += lampsEvery) {
        if (sidewalkNeg) placeLampClear(c0 - 0.4, pos);
        if (sidewalkPos && pos + Math.floor(lampsEvery / 2) <= hi - 4) {
          placeLampClear(c1 + 1.4, pos + Math.floor(lampsEvery / 2));
        }
      }
    }

    // 6.5. sightlineBreaks is deprecated (no-op): structural geometry (bends, offsets, ramps, splines)
    // replaces auto-chicane prop spam.

    // 7. Optional parked traffic (staggered along outer lanes so >= 2-tile Brute clearance always remains)
    if (spec.traffic) {
      const density = spec.traffic.density ?? 0.35;
      const skins = spec.traffic.skins ?? DEFAULT_CAR_SKINS;
      const seed = spec.traffic.seed ?? 17;
      let idx = 0;
      // On narrow roads (asphaltW < 5, e.g. 3-tile alley), hug c0 so c0+1..c0+2 stays >= 2 tiles wide.
      // On 2-lane roads with median barrier, hug c0 so cars stay clear of the center barrier at `at`.
      const laneSlots: [number, number][] =
        lanes >= 4
          ? [
              [c0 + 1, spec.traffic.dir ? yawOf(spec.traffic.dir) : spec.axis === 'z' ? S : WEST],
              [c1 - 1, spec.traffic.dir ? yawOf(spec.traffic.dir) : spec.axis === 'z' ? N : E],
            ]
          : [
              [
                asphaltW < 5 || median === 'barrier' ? c0 : c0 + 1,
                yawOf(spec.traffic.dir ?? (spec.axis === 'z' ? '-z' : '+x')),
              ],
            ];
      const baseOff = lv * b.W * b.H;
      for (let pos = lo + 4; pos <= hi - 5; pos += 6) {
        if (cwSet.has(pos) || cwSet.has(pos + 1)) continue;
        if (asphaltW <= 6 && median === 'barrier' && medianBarrierSet.has(pos)) continue;
        for (const [laneC, yaw] of laneSlots) {
          if (hash2(pos * 3 + seed, laneC * 7 + seed) > density) continue;
          const x = spec.axis === 'z' ? laneC : pos;
          const z = spec.axis === 'z' ? pos : laneC;
          const w = spec.axis === 'z' ? 1 : 2;
          const d = spec.axis === 'z' ? 2 : 1;
          let occupied = false;
          for (let zz = z; zz < z + d; zz++)
            for (let xx = x; xx < x + w; xx++)
              if (b.propCell[baseOff + zz * b.W + xx]) occupied = true;
          if (occupied) continue;
          const skin = skins[idx++ % skins.length];
          b.prop('car', x, z, w, d, {
            rot: yaw,
            look: 'car_kit',
            ...(skin !== 'default' ? { skin } : {}),
          });
          break; // at most 1 car per longitudinal slice so Brute always has a wide clear lane
        }
      }
    }

    return {
      id: spec.id,
      axis: spec.axis,
      lv,
      from: lo,
      to: hi,
      at: spec.at,
      lanes,
      preset,
      asphalt,
      bounds,
      sidewalkNeg,
      sidewalkPos,
    };
  } finally {
    b.level(saved);
  }
}

/** Build a clean 4-way or T intersection where two orthogonal roads meet. */
export function buildIntersection(
  b: LevelBuilder,
  a: RoadHandle,
  c: RoadHandle,
  opts: IntersectionOpts = {},
): Rect {
  if (a.axis === c.axis)
    throw new Error(`Intersection requires orthogonal roads (${a.id}, ${c.id})`);
  if (a.lv !== c.lv)
    throw new Error(
      `Intersection requires roads on same storey (${a.id}@${a.lv}, ${c.id}@${c.lv})`,
    );
  const zRoad = a.axis === 'z' ? a : c;
  const xRoad = a.axis === 'x' ? a : c;
  if (
    xRoad.to < zRoad.asphalt.x0 ||
    xRoad.from > zRoad.asphalt.x1 ||
    zRoad.to < xRoad.asphalt.z0 ||
    zRoad.from > xRoad.asphalt.z1
  ) {
    throw new Error(`Roads '${a.id}' and '${c.id}' do not intersect`);
  }
  const lv = zRoad.lv;
  const saved = b.storey;

  const box: Rect = {
    x0: zRoad.asphalt.x0,
    x1: zRoad.asphalt.x1,
    z0: xRoad.asphalt.z0,
    z1: xRoad.asphalt.z1,
    lv,
  };
  const zArmLo = Math.max(zRoad.from, Math.min(xRoad.bounds.z0, box.z0 - 2));
  const zArmHi = Math.min(zRoad.to, Math.max(xRoad.bounds.z1, box.z1 + 2));
  const xArmLo = Math.max(xRoad.from, Math.min(zRoad.bounds.x0, box.x0 - 2));
  const xArmHi = Math.min(xRoad.to, Math.max(zRoad.bounds.x1, box.x1 + 2));

  try {
    b.level(lv);

    // Clear props over the full junction box + carved arms (prevents ghost props when sidewalks are 3+ tiles wide)
    if (zArmLo <= zArmHi) b.clearPropsIn(box.x0, zArmLo, box.x1, zArmHi, lv);
    if (xArmLo <= xArmHi) b.clearPropsIn(xArmLo, box.z0, xArmHi, box.z1, lv);

    // Remove kerb lamps that landed inside the intersection asphalt or right on top of the 4 corner traffic signals
    for (let i = b.lamps.length - 1; i >= 0; i--) {
      const l = b.lamps[i];
      if (Math.round((l.y ?? 0) / STOREY) !== lv) continue;
      const lx = l.x / TILE;
      const lz = l.z / TILE;
      if (lx >= box.x0 - 1.5 && lx <= box.x1 + 2.5 && lz >= box.z0 - 1.5 && lz <= box.z1 + 2.5) {
        b.lamps.splice(i, 1);
      }
    }

    // Split median markings and strip overlapping lane arrows, crosswalks, and stopbars in the junction + arm bands
    const nextMarkings: RoadMarking[] = [];
    for (const m of b.roadMarkings) {
      if (m.lv !== lv) {
        nextMarkings.push(m);
        continue;
      }
      if (m.kind === 'lane_arrow') {
        if (m.x >= box.x0 - 2 && m.x <= box.x1 + 2 && m.z >= box.z0 - 2 && m.z <= box.z1 + 2)
          continue;
        nextMarkings.push(m);
        continue;
      }
      if (m.kind === 'crosswalk' || m.kind === 'stopbar') {
        const hitZ = m.x1 >= box.x0 && m.x0 <= box.x1 && m.z1 >= zArmLo && m.z0 <= zArmHi;
        const hitX = m.z1 >= box.z0 && m.z0 <= box.z1 && m.x1 >= xArmLo && m.x0 <= xArmHi;
        if (hitZ || hitX) continue;
        nextMarkings.push(m);
        continue;
      }
      if (m.kind !== 'median') {
        nextMarkings.push(m);
        continue;
      }
      if (m.axis === 'z' && m.x0 >= box.x0 && m.x1 <= box.x1) {
        const cut0 = box.z0 - 2;
        const cut1 = box.z1 + 2;
        if (m.z1 < cut0 || m.z0 > cut1) {
          nextMarkings.push(m);
        } else {
          if (m.z0 < cut0) nextMarkings.push({ ...m, z1: cut0 - 1 });
          if (m.z1 > cut1) nextMarkings.push({ ...m, z0: cut1 + 1 });
        }
      } else if (m.axis === 'x' && m.z0 >= box.z0 && m.z1 <= box.z1) {
        const cut0 = box.x0 - 2;
        const cut1 = box.x1 + 2;
        if (m.x1 < cut0 || m.x0 > cut1) {
          nextMarkings.push(m);
        } else {
          if (m.x0 < cut0) nextMarkings.push({ ...m, x1: cut0 - 1 });
          if (m.x1 > cut1) nextMarkings.push({ ...m, x0: cut1 + 1 });
        }
      } else {
        nextMarkings.push(m);
      }
    }
    b.roadMarkings.length = 0;
    b.roadMarkings.push(...nextMarkings);

    // Re-carve asphalt over the junction box AND wherever either road's sidewalk overwrote the other road's carriageway
    b.carve(box.x0, box.z0, box.x1, box.z1, F.ASPHALT);
    if (zArmLo <= zArmHi) b.carve(box.x0, zArmLo, box.x1, zArmHi, F.ASPHALT);
    if (xArmLo <= xArmHi) b.carve(xArmLo, box.z0, xArmHi, box.z1, F.ASPHALT);

    const crosswalks = opts.crosswalks ?? true;
    const signals = opts.signals ?? true;
    const stopBars = opts.stopBars ?? true;

    if (crosswalks) {
      // North & South arms of Z road
      if (zRoad.from < box.z0 - 2) {
        b.roadMarking({
          kind: 'crosswalk',
          lv,
          x0: box.x0,
          z0: box.z0 - 2,
          x1: box.x1,
          z1: box.z0 - 1,
          axis: 'z',
        });
        if (stopBars && zRoad.from <= box.z0 - 3)
          b.roadMarking({
            kind: 'stopbar',
            lv,
            x0: box.x0,
            z0: box.z0 - 3,
            x1: box.x1,
            z1: box.z0 - 3,
            side: '+z',
          });
      }
      if (zRoad.to > box.z1 + 2) {
        b.roadMarking({
          kind: 'crosswalk',
          lv,
          x0: box.x0,
          z0: box.z1 + 1,
          x1: box.x1,
          z1: box.z1 + 2,
          axis: 'z',
        });
        if (stopBars && zRoad.to >= box.z1 + 3)
          b.roadMarking({
            kind: 'stopbar',
            lv,
            x0: box.x0,
            z0: box.z1 + 3,
            x1: box.x1,
            z1: box.z1 + 3,
            side: '-z',
          });
      }
      // West & East arms of X road
      if (xRoad.from < box.x0 - 2) {
        b.roadMarking({
          kind: 'crosswalk',
          lv,
          x0: box.x0 - 2,
          z0: box.z0,
          x1: box.x0 - 1,
          z1: box.z1,
          axis: 'x',
        });
        if (stopBars && xRoad.from <= box.x0 - 3)
          b.roadMarking({
            kind: 'stopbar',
            lv,
            x0: box.x0 - 3,
            z0: box.z0,
            x1: box.x0 - 3,
            z1: box.z1,
            side: '+x',
          });
      }
      if (xRoad.to > box.x1 + 2) {
        b.roadMarking({
          kind: 'crosswalk',
          lv,
          x0: box.x1 + 1,
          z0: box.z0,
          x1: box.x1 + 2,
          z1: box.z1,
          axis: 'x',
        });
        if (stopBars && xRoad.to >= box.x1 + 3)
          b.roadMarking({
            kind: 'stopbar',
            lv,
            x0: box.x1 + 3,
            z0: box.z0,
            x1: box.x1 + 3,
            z1: box.z1,
            side: '-x',
          });
      }
    }

    if (signals) {
      const baseOff = lv * b.W * b.H;
      const corners: [number, number, number][] = [
        [box.x0 - 1, box.z0 - 1, S],
        [box.x1 + 1, box.z0 - 1, WEST],
        [box.x0 - 1, box.z1 + 1, E],
        [box.x1 + 1, box.z1 + 1, N],
      ];
      for (const [cx, cz, rot] of corners) {
        if (cx < 0 || cz < 0 || cx >= b.W || cz >= b.H) continue;
        const ni = baseOff + cz * b.W + cx;
        const fl = b.floor[ni];
        if (fl === F.NONE || fl === F.WATER) continue;
        // Clear any road guardrail overlapping the corner signal tile before placing the signal
        b.clearPropsIn(cx, cz, cx, cz, lv, (p) => p.type === 'barrier');
        if (b.propCell[ni]) continue;
        b.prop('beacon', cx, cz, 1, 1, { rot, look: 'traffic_sign_kit', skin: 'traffic_light' });
      }
    }

    return box;
  } finally {
    b.level(saved);
  }
}

/** Build a structured parking deck with explicit aligned bays, pillar rows, clear drive aisles, and parked cars. */
export function buildParkingDeck(b: LevelBuilder, spec: ParkingDeckSpec): Rect {
  const lv = spec.lv ?? b.storey;
  const saved = b.storey;
  const x0 = Math.min(spec.x0, spec.x1);
  const z0 = Math.min(spec.z0, spec.z1);
  const x1 = Math.max(spec.x0, spec.x1);
  const z1 = Math.max(spec.z0, spec.z1);
  const spanZ = z1 - z0;

  const kind = spec.kind ?? 'indoor';
  const occ = spec.occupancy ?? 0.5;
  const pillarEvery = spec.pillarEvery ?? 6;
  const skins = spec.skins ?? DEFAULT_CAR_SKINS;
  const seed = spec.seed ?? 31;
  const placeLamps = spec.lamps ?? kind === 'indoor';

  try {
    b.level(lv);
    b.carve(x0, z0, x1, z1, kind === 'indoor' ? F.INTERIOR : F.CONCRETE);
    if (kind === 'indoor') b.areaStyle(x0, z0, x1, z1, 'garage');
    const rs = spec.railStyle ?? (kind === 'roof' && lv >= 1 ? 'parapet' : undefined);
    if (rs && lv >= 1) b.railStyle(x0, z0, x1, z1, rs, lv);

    // Bay rows along north and south edges (2 tiles deep), leaving a wide clear central drive aisle
    const bayRows: { z0: number; z1: number; open: '+z' | '-z'; rot: number }[] = [];
    if (spanZ >= 7) {
      bayRows.push({ z0: z0 + 1, z1: z0 + 2, open: '+z', rot: S });
      bayRows.push({ z0: z1 - 2, z1: z1 - 1, open: '-z', rot: N });
    } else if (spanZ >= 4) {
      bayRows.push({ z0: z0 + 1, z1: z0 + 2, open: '+z', rot: S });
    }

    // Pillars placed along the drive-aisle edge with >= 2-tile clearance behind bay rows
    const baseOff = lv * b.W * b.H;
    const pillarZRows: number[] = [];
    if (pillarEvery > 0 && spanZ >= 10) {
      if (spanZ >= 14) {
        pillarZRows.push(z0 + 5, z1 - 5);
      } else {
        pillarZRows.push(Math.floor((z0 + z1) / 2));
      }
    }
    const pillarCells = new Set<number>();
    for (const pz of pillarZRows) {
      for (let x = x0 + 4; x <= x1 - 4; x += pillarEvery) {
        const ni = baseOff + pz * b.W + x;
        if (b.propCell[ni] || b.ramp[ni] || b.doorCell[ni] >= 0) continue;
        b.prop('pillar', x, pz);
        pillarCells.add(pz * b.W + x);
      }
    }

    let ci = 0;
    for (const row of bayRows) {
      for (let x = x0 + 2; x <= x1 - 2; x += 2) {
        b.roadMarking({
          kind: 'parking_bay',
          lv,
          x0: x,
          z0: row.z0,
          x1: x,
          z1: row.z1,
          open: row.open,
        });
        if (hash2(x * 5 + seed, row.z0 * 11 + seed) <= occ) {
          const n0 = baseOff + row.z0 * b.W + x;
          const n1 = baseOff + row.z1 * b.W + x;
          if (b.propCell[n0] || b.propCell[n1] || b.ramp[n0] || b.ramp[n1]) continue;
          const skin = skins[ci++ % skins.length];
          b.prop('car', x, row.z0, 1, 2, {
            rot: row.rot,
            look: 'car_kit',
            ...(skin !== 'default' ? { skin } : {}),
          });
        }
      }
    }

    // Interior lamps down the central drive aisle (never colliding with pillars)
    if (placeLamps && x1 - x0 >= 8) {
      const zMid = Math.floor((z0 + z1) / 2);
      for (let x = x0 + 4; x <= x1 - 4; x += 8) {
        if (!pillarCells.has(zMid * b.W + x)) b.lamp(x + 0.5, zMid + 0.5);
      }
    }

    return { x0, z0, x1, z1, lv };
  } finally {
    b.level(saved);
  }
}

/**
 * Build a multi-segment bent road (L-turn, dogleg, S-bend, or U-turn) from orthogonal `[x, z]` waypoints,
 * welding every 90-degree elbow cleanly with outer sidewalk aprons so long straight corridors are avoided.
 */
export function buildRoadBend(b: LevelBuilder, spec: RoadBendSpec): RoadBendHandle {
  if (spec.waypoints.length < 2) {
    throw new Error(`RoadBend '${spec.id}' requires at least 2 waypoints`);
  }
  const preset: RoadPreset = spec.preset ?? 'street';
  const def = PRESET_DEFAULTS[preset];
  const lv = spec.lv ?? b.storey;
  const saved = b.storey;
  const lanes = spec.lanes !== undefined ? spec.lanes : def.lanes;
  const asphaltW = spec.lanes !== undefined ? (lanes >= 4 ? 11 : lanes >= 2 ? 6 : 3) : def.asphaltW;
  const halfLo = Math.floor((asphaltW - 1) / 2);
  const halfHi = asphaltW - 1 - halfLo;
  const [swNeg, swPos] = spec.sidewalk ?? def.sidewalk;

  // Validate orthogonality and merge consecutive collinear segments
  interface RawLeg {
    axis: RoadAxis;
    at: number;
    start: number;
    end: number;
  }
  const legs: RawLeg[] = [];
  for (let i = 0; i < spec.waypoints.length - 1; i++) {
    const [x0, z0] = spec.waypoints[i];
    const [x1, z1] = spec.waypoints[i + 1];
    if (x0 === x1 && z0 === z1) continue;
    if (x0 !== x1 && z0 !== z1) {
      throw new Error(
        `RoadBend '${spec.id}' segment ${i} (${x0},${z0})->(${x1},${z1}) must be orthogonal`,
      );
    }
    const axis: RoadAxis = x0 === x1 ? 'z' : 'x';
    const at = axis === 'z' ? x0 : z0;
    const start = axis === 'z' ? z0 : x0;
    const end = axis === 'z' ? z1 : x1;
    const prev = legs[legs.length - 1];
    if (prev && prev.axis === axis && prev.at === at) {
      prev.end = end;
    } else {
      legs.push({ axis, at, start, end });
    }
  }
  if (!legs.length) {
    throw new Error(`RoadBend '${spec.id}' has no non-zero segments`);
  }

  try {
    b.level(lv);
    const segments: RoadHandle[] = [];
    for (let i = 0; i < legs.length; i++) {
      const leg = legs[i];
      const forward = leg.end >= leg.start;
      let lo = Math.min(leg.start, leg.end);
      let hi = Math.max(leg.start, leg.end);
      // Extend interior elbow ends to the far asphalt edge of the joining perpendicular leg
      if (i > 0) {
        if (forward) lo -= halfLo;
        else hi += halfHi;
      }
      if (i < legs.length - 1) {
        if (forward) hi += halfHi;
        else lo -= halfLo;
      }
      const seg = buildRoad(b, {
        id: `${spec.id}_${i}`,
        axis: leg.axis,
        from: lo,
        to: hi,
        at: leg.at,
        lv,
        preset,
        lanes: spec.lanes,
        sidewalk: spec.sidewalk,
        median: spec.median,
        guardrail: spec.guardrail,
        lampsEvery: spec.lampsEvery,
        sightlineBreaks: spec.sightlineBreaks,
        traffic: spec.traffic
          ? {
              ...spec.traffic,
              dir: undefined, // auto-orient per segment axis
              seed: (spec.traffic.seed ?? 17) + i * 31,
            }
          : undefined,
      });
      segments.push(seg);
    }

    // Weld each 90-degree elbow and fill the outer sidewalk corner apron
    const corners: Rect[] = [];
    const baseOff = lv * b.W * b.H;
    for (let i = 0; i < segments.length - 1; i++) {
      const sA = segments[i];
      const sB = segments[i + 1];
      const box = buildIntersection(b, sA, sB, {
        crosswalks: spec.cornerCrosswalks ?? false,
        signals: spec.cornerSignals ?? false,
        stopBars: spec.cornerCrosswalks ?? false,
      });
      // Complete any missing outer corner sidewalk tiles around the elbow
      if (swNeg > 0 || swPos > 0) {
        const ax0 = Math.max(0, box.x0 - swNeg);
        const az0 = Math.max(0, box.z0 - swNeg);
        const ax1 = Math.min(b.W - 1, box.x1 + swPos);
        const az1 = Math.min(b.H - 1, box.z1 + swPos);
        for (let z = az0; z <= az1; z++) {
          for (let x = ax0; x <= ax1; x++) {
            if (b.floor[baseOff + z * b.W + x] === F.NONE) {
              b.carve(x, z, x, z, F.SIDEWALK);
            }
          }
        }
      }
      corners.push(box);
    }

    return { id: spec.id, lv, segments, corners };
  } finally {
    b.level(saved);
  }
}

// ============================================================================
// Idea 1: Structural Road Topology (Terminated Street, Offset T-Junction, Roundabout)
// ============================================================================

/** Maximum allowed length (in tiles) for a terminated street (30 tiles = 60 m). */
export const MAX_TERMINATED_STREET_TILES = 30;

export interface TerminatedStreetSpec {
  id: string;
  axis: RoadAxis;
  /** Start tile along `axis`. */
  from: number;
  /** End tile along `axis` where the vista plaza or landmark sits (length <= 30 tiles / 60 m). */
  to: number;
  /** Centreline tile coordinate on the cross-axis. */
  at: number;
  lv?: number;
  preset?: RoadPreset;
  lanes?: number;
  sidewalk?: [number, number];
  median?: MedianKind;
  guardrail?: GuardrailSide;
  lampsEvery?: number;
  traffic?: RoadTrafficOpts;
  /** What terminates the sightline at `to` (default 'plaza'). */
  terminus?: 'plaza' | 'landmark';
  /** Terminus depth along `axis` in tiles (default 8 for plaza, 6 for landmark). */
  terminusDepth?: number;
  /** Terminus width across `axis` in tiles (default road bounds width + 4). */
  terminusWidth?: number;
  /** Centerpiece when `terminus === 'plaza'` (default 'fountain'). */
  centerpiece?: 'fountain' | 'beacon' | 'none';
  /** Wall height in metres when `terminus === 'landmark'` (default 8.4). */
  landmarkHeight?: number;
}

export interface TerminatedStreetHandle {
  id: string;
  lv: number;
  road: RoadHandle;
  /** Vista plaza rect (when kind === 'plaza') or solid landmark building footprint (when kind === 'landmark'). */
  terminus: Rect;
  /** Walkable plaza or frontage apron in front of the landmark. */
  apron: Rect;
  kind: 'plaza' | 'landmark';
}

function clampTile(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function canPlaceProp(
  b: LevelBuilder,
  x: number,
  z: number,
  w: number,
  d: number,
  lv: number,
): boolean {
  if (x < 0 || z < 0 || x + w > b.W || z + d > b.H) return false;
  const baseOff = lv * b.W * b.H;
  for (let zz = z; zz < z + d; zz++) {
    for (let xx = x; xx < x + w; xx++) {
      const ni = baseOff + zz * b.W + xx;
      if (b.solid[ni] || b.propCell[ni] || b.floor[ni] === F.NONE || b.floor[ni] === F.WATER) {
        return false;
      }
    }
  }
  return true;
}

/**
 * Build a short street (strictly <= 30 tiles / 60 m) that terminates into a vista plaza or landmark building.
 */
export function buildTerminatedStreet(
  b: LevelBuilder,
  spec: TerminatedStreetSpec,
): TerminatedStreetHandle {
  const len = Math.abs(spec.to - spec.from) + 1;
  if (len > MAX_TERMINATED_STREET_TILES) {
    throw new Error(
      `TerminatedStreet '${spec.id}' length ${len} tiles (${len * TILE} m) exceeds max ${MAX_TERMINATED_STREET_TILES} tiles (${MAX_TERMINATED_STREET_TILES * TILE} m)`,
    );
  }
  const lv = spec.lv ?? b.storey;
  const saved = b.storey;
  const kind = spec.terminus ?? 'plaza';
  const dir = spec.to >= spec.from ? 1 : -1;

  try {
    b.level(lv);
    const road = buildRoad(b, {
      id: spec.id,
      axis: spec.axis,
      from: spec.from,
      to: spec.to,
      at: spec.at,
      lv,
      preset: spec.preset ?? 'street',
      lanes: spec.lanes,
      sidewalk: spec.sidewalk,
      median: spec.median,
      guardrail: spec.guardrail,
      lampsEvery: spec.lampsEvery,
      traffic: spec.traffic,
    });

    const roadCrossW =
      spec.axis === 'z' ? road.bounds.x1 - road.bounds.x0 + 1 : road.bounds.z1 - road.bounds.z0 + 1;
    const tDepth = Math.max(4, spec.terminusDepth ?? (kind === 'plaza' ? 8 : 6));
    const tWidth = Math.max(roadCrossW, spec.terminusWidth ?? roadCrossW + 4);
    const halfLo = Math.floor((tWidth - 1) / 2);
    const halfHi = tWidth - 1 - halfLo;

    const alongStart = spec.to + dir;
    const alongEnd = spec.to + dir * tDepth;
    const a0 = clampTile(Math.min(alongStart, alongEnd), 1, (spec.axis === 'z' ? b.H : b.W) - 2);
    const a1 = clampTile(Math.max(alongStart, alongEnd), 1, (spec.axis === 'z' ? b.H : b.W) - 2);
    const c0 = clampTile(spec.at - halfLo, 1, (spec.axis === 'z' ? b.W : b.H) - 2);
    const c1 = clampTile(spec.at + halfHi, 1, (spec.axis === 'z' ? b.W : b.H) - 2);

    const makeRect = (loA: number, hiA: number, loC: number, hiC: number): Rect =>
      spec.axis === 'z'
        ? { x0: loC, z0: loA, x1: hiC, z1: hiA, lv }
        : { x0: loA, z0: loC, x1: hiA, z1: hiC, lv };

    // Paint a 2-tile crosswalk right at the mouth of the terminus if the street is long enough
    if (len >= 5) {
      const cwLo = dir > 0 ? spec.to - 1 : spec.to;
      const cwHi = dir > 0 ? spec.to : spec.to + 1;
      const cwRect = makeRect(
        cwLo,
        cwHi,
        spec.axis === 'z' ? road.asphalt.x0 : road.asphalt.z0,
        spec.axis === 'z' ? road.asphalt.x1 : road.asphalt.z1,
      );
      b.roadMarking({
        kind: 'crosswalk',
        lv,
        x0: cwRect.x0,
        z0: cwRect.z0,
        x1: cwRect.x1,
        z1: cwRect.z1,
        axis: spec.axis,
      });
    }

    if (kind === 'plaza') {
      const plaza = makeRect(a0, a1, c0, c1);
      b.carve(plaza.x0, plaza.z0, plaza.x1, plaza.z1, F.SIDEWALK);
      const pw = plaza.x1 - plaza.x0 + 1;
      const pd = plaza.z1 - plaza.z0 + 1;
      if (pw >= 6 && pd >= 6) {
        b.carve(plaza.x0 + 1, plaza.z0 + 1, plaza.x1 - 1, plaza.z1 - 1, F.CONCRETE);
      }
      const cx = Math.floor((plaza.x0 + plaza.x1) / 2);
      const cz = Math.floor((plaza.z0 + plaza.z1) / 2);
      const cp = spec.centerpiece ?? 'fountain';
      if (cp === 'fountain' && pw >= 6 && pd >= 6 && canPlaceProp(b, cx - 1, cz - 1, 2, 2, lv)) {
        b.prop('fountain', cx - 1, cz - 1, 2, 2);
      } else if (cp === 'beacon' && canPlaceProp(b, cx, cz, 1, 1, lv)) {
        b.prop('beacon', cx, cz, 1, 1);
      }
      // Corner trees/lamps on the far side of the plaza
      const farA = dir > 0 ? a1 - 1 : a0 + 1;
      for (const sideC of [c0 + 1, c1 - 1]) {
        const tx = spec.axis === 'z' ? sideC : farA;
        const tz = spec.axis === 'z' ? farA : sideC;
        if (canPlaceProp(b, tx, tz, 1, 1, lv)) b.prop('tree', tx, tz);
      }
      const lampA = dir > 0 ? a0 + 1 : a1 - 1;
      for (const sideC of [c0 + 1, c1 - 1]) {
        const lx = spec.axis === 'z' ? sideC : lampA;
        const lz = spec.axis === 'z' ? lampA : sideC;
        if (canPlaceProp(b, lx, lz, 1, 1, lv)) b.lamp(lx + 0.5, lz + 0.5);
      }
      return { id: spec.id, lv, road, terminus: plaza, apron: plaza, kind };
    }

    // Landmark building terminus: 2-tile walkable sidewalk apron + solid landmark building facade behind it
    const apronEnd = spec.to + dir * 2;
    const ap0 = clampTile(Math.min(alongStart, apronEnd), a0, a1);
    const ap1 = clampTile(Math.max(alongStart, apronEnd), a0, a1);
    const apron = makeRect(ap0, ap1, c0, c1);
    b.carve(apron.x0, apron.z0, apron.x1, apron.z1, F.SIDEWALK);

    const bldStart = spec.to + dir * 3;
    const bl0 = clampTile(Math.min(bldStart, alongEnd), a0, a1);
    const bl1 = clampTile(Math.max(bldStart, alongEnd), a0, a1);
    const landmark = makeRect(bl0, bl1, c0, c1);
    b.walls(
      landmark.x0,
      landmark.z0,
      landmark.x1,
      landmark.z1,
      WALL.BUILDING,
      spec.landmarkHeight ?? STOREY * 2,
    );

    const lampA = dir > 0 ? ap0 : ap1;
    for (const sideC of [c0 + 1, c1 - 1]) {
      const lx = spec.axis === 'z' ? sideC : lampA;
      const lz = spec.axis === 'z' ? lampA : sideC;
      if (canPlaceProp(b, lx, lz, 1, 1, lv)) b.lamp(lx + 0.5, lz + 0.5);
    }

    return { id: spec.id, lv, road, terminus: landmark, apron, kind };
  } finally {
    b.level(saved);
  }
}

export interface OffsetJunctionSpec {
  id: string;
  /** Main travel axis of the two offset parallel streets ('x' or 'z'). */
  axis: RoadAxis;
  /** Start tile along `axis` for incoming street A. */
  from: number;
  /** Coordinate along `axis` where the lateral jog occurs. */
  jogAt: number;
  /** End tile along `axis` for outgoing street B. */
  to: number;
  /** Cross-axis centreline of incoming street A. */
  atA: number;
  /** Cross-axis centreline of outgoing street B (must be offset from `atA` by >= asphalt width). */
  atB: number;
  lv?: number;
  preset?: RoadPreset;
  lanes?: number;
  sidewalk?: [number, number];
  median?: MedianKind;
  lampsEvery?: number;
  traffic?: RoadTrafficOpts;
  /** Add corner pocket plazas at the terminated T-faces of both elbows (default true). */
  cornerPlazas?: boolean;
  /** Paint crosswalks at both T-junction elbows (default true). */
  crosswalks?: boolean;
  /** Place traffic signals at both T-junction elbows (default false). */
  signals?: boolean;
}

export interface OffsetJunctionHandle {
  id: string;
  lv: number;
  roadA: RoadHandle;
  jog: RoadHandle;
  roadB: RoadHandle;
  junctions: [Rect, Rect];
  plazas: Rect[];
}

/**
 * Build a staggered offset T-junction connecting two non-aligned parallel streets via a short perpendicular jog
 * and corner pocket plazas so sightlines never align straight through.
 */
export function buildOffsetJunction(
  b: LevelBuilder,
  spec: OffsetJunctionSpec,
): OffsetJunctionHandle {
  const preset: RoadPreset = spec.preset ?? 'street';
  const def = PRESET_DEFAULTS[preset];
  const lanes = spec.lanes !== undefined ? spec.lanes : def.lanes;
  const asphaltW = spec.lanes !== undefined ? (lanes >= 4 ? 11 : lanes >= 2 ? 6 : 3) : def.asphaltW;
  const halfLo = Math.floor((asphaltW - 1) / 2);
  const halfHi = asphaltW - 1 - halfLo;
  const [swNeg, swPos] = spec.sidewalk ?? def.sidewalk;

  if (Math.abs(spec.atB - spec.atA) < asphaltW) {
    throw new Error(
      `OffsetJunction '${spec.id}' requires |atB - atA| >= ${asphaltW} tiles (got ${Math.abs(spec.atB - spec.atA)}) so sightlines do not align`,
    );
  }
  const lv = spec.lv ?? b.storey;
  const saved = b.storey;
  const crossAxis: RoadAxis = spec.axis === 'z' ? 'x' : 'z';

  try {
    b.level(lv);
    const dirA = spec.jogAt >= spec.from ? 1 : -1;
    const dirB = spec.to >= spec.jogAt ? 1 : -1;

    // Extend each street to the far asphalt edge of the jog so buildIntersection welds cleanly
    const aFrom = spec.from;
    const aTo = dirA > 0 ? spec.jogAt + halfHi : spec.jogAt - halfLo;
    const bFrom = dirB > 0 ? spec.jogAt - halfLo : spec.jogAt + halfHi;
    const bTo = spec.to;

    const jogLo = Math.min(spec.atA, spec.atB) - halfLo;
    const jogHi = Math.max(spec.atA, spec.atB) + halfHi;

    const roadA = buildRoad(b, {
      id: `${spec.id}_a`,
      axis: spec.axis,
      from: aFrom,
      to: aTo,
      at: spec.atA,
      lv,
      preset,
      lanes: spec.lanes,
      sidewalk: spec.sidewalk,
      median: spec.median,
      lampsEvery: spec.lampsEvery,
      traffic: spec.traffic ? { ...spec.traffic, dir: undefined } : undefined,
    });
    const jog = buildRoad(b, {
      id: `${spec.id}_jog`,
      axis: crossAxis,
      from: jogLo,
      to: jogHi,
      at: spec.jogAt,
      lv,
      preset,
      lanes: spec.lanes,
      sidewalk: spec.sidewalk,
      median: spec.median,
      lampsEvery: spec.lampsEvery,
    });
    const roadB = buildRoad(b, {
      id: `${spec.id}_b`,
      axis: spec.axis,
      from: bFrom,
      to: bTo,
      at: spec.atB,
      lv,
      preset,
      lanes: spec.lanes,
      sidewalk: spec.sidewalk,
      median: spec.median,
      lampsEvery: spec.lampsEvery,
      traffic: spec.traffic
        ? { ...spec.traffic, dir: undefined, seed: (spec.traffic.seed ?? 17) + 29 }
        : undefined,
    });

    const jOpts: IntersectionOpts = {
      crosswalks: spec.crosswalks ?? true,
      signals: spec.signals ?? false,
      stopBars: spec.crosswalks ?? true,
    };
    const j1 = buildIntersection(b, roadA, jog, jOpts);
    const j2 = buildIntersection(b, roadB, jog, jOpts);

    // Fill outer corner sidewalk aprons around both elbows
    const baseOff = lv * b.W * b.H;
    for (const box of [j1, j2]) {
      if (swNeg > 0 || swPos > 0) {
        const ax0 = Math.max(0, box.x0 - swNeg);
        const az0 = Math.max(0, box.z0 - swNeg);
        const ax1 = Math.min(b.W - 1, box.x1 + swPos);
        const az1 = Math.min(b.H - 1, box.z1 + swPos);
        for (let z = az0; z <= az1; z++) {
          for (let x = ax0; x <= ax1; x++) {
            if (b.floor[baseOff + z * b.W + x] === F.NONE) b.carve(x, z, x, z, F.SIDEWALK);
          }
        }
      }
    }

    // Corner pocket plazas on the dead-end T-face opposite each incoming/outgoing street
    const plazas: Rect[] = [];
    if (spec.cornerPlazas ?? true) {
      const carvePocket = (box: Rect, pushDir: 1 | -1) => {
        const pDepth = 3;
        const pRect: Rect =
          spec.axis === 'z'
            ? {
                x0: clampTile(box.x0 - swNeg, 1, b.W - 2),
                x1: clampTile(box.x1 + swPos, 1, b.W - 2),
                z0: clampTile(pushDir > 0 ? box.z1 + 1 : box.z0 - pDepth, 1, b.H - 2),
                z1: clampTile(pushDir > 0 ? box.z1 + pDepth : box.z0 - 1, 1, b.H - 2),
                lv,
              }
            : {
                x0: clampTile(pushDir > 0 ? box.x1 + 1 : box.x0 - pDepth, 1, b.W - 2),
                x1: clampTile(pushDir > 0 ? box.x1 + pDepth : box.x0 - 1, 1, b.W - 2),
                z0: clampTile(box.z0 - swNeg, 1, b.H - 2),
                z1: clampTile(box.z1 + swPos, 1, b.H - 2),
                lv,
              };
        for (let z = pRect.z0; z <= pRect.z1; z++) {
          for (let x = pRect.x0; x <= pRect.x1; x++) {
            const ni = baseOff + z * b.W + x;
            if (b.floor[ni] === F.ASPHALT) continue;
            b.carve(x, z, x, z, F.SIDEWALK);
          }
        }
        const cx = Math.floor((pRect.x0 + pRect.x1) / 2);
        const cz = Math.floor((pRect.z0 + pRect.z1) / 2);
        if (canPlaceProp(b, cx, cz, 1, 1, lv)) b.prop('tree', cx, cz);
        plazas.push(pRect);
      };
      carvePocket(j1, dirA);
      carvePocket(j2, (dirB === 1 ? -1 : 1) as 1 | -1);
    }

    return { id: spec.id, lv, roadA, jog, roadB, junctions: [j1, j2], plazas };
  } finally {
    b.level(saved);
  }
}

export type RoundaboutArmDir = 'north' | 'south' | 'east' | 'west';

export interface RoundaboutSpec {
  id: string;
  /** Center tile coordinates of the roundabout. */
  cx: number;
  cz: number;
  lv?: number;
  /** Radius of the central green/fountain island in tiles (default 3, min 2). */
  islandRadius?: number;
  /** Width of the circular asphalt carriageway in tiles (default 4, min 3). */
  ringWidth?: number;
  /** Width of the outer sidewalk ring in tiles (default 2, min 1). */
  sidewalkWidth?: number;
  /** Central island feature (default 'fountain'). */
  centerpiece?: 'fountain' | 'park' | 'beacon' | 'none';
  /** Up to 4 connecting arms (length in tiles from outer roundabout edge, or true for 8 tiles). */
  arms?: Partial<Record<RoundaboutArmDir, number | boolean>>;
  /** Preset for connecting arms (default 'street'). */
  armPreset?: RoadPreset;
  /** Emit 45-degree bevels on the outer octagonal wall boundary via `b.bevel?.(...)` (default true). */
  bevelCorners?: boolean;
  /** Place perimeter lamps around the outer sidewalk (default true). */
  lamps?: boolean;
}

export interface RoundaboutHandle {
  id: string;
  lv: number;
  cx: number;
  cz: number;
  outerRadius: number;
  bounds: Rect;
  island: Rect;
  arms: Partial<Record<RoundaboutArmDir, RoadHandle>>;
}

// Local bevel code constants matching shared/level.ts BEVEL contract (NW=1, NE=2, SW=3, SE=4)
const BEVEL_CODE = { NW: 1, NE: 2, SW: 3, SE: 4 } as const;

/**
 * Build an octagonal traffic roundabout with central green/fountain island, 45-degree bevelled outer corners,
 * and up to 4 connecting road arms.
 */
export function buildRoundabout(b: LevelBuilder, spec: RoundaboutSpec): RoundaboutHandle {
  const lv = spec.lv ?? b.storey;
  const saved = b.storey;
  const islandR = Math.max(2, spec.islandRadius ?? 3);
  const ringW = Math.max(3, spec.ringWidth ?? 4);
  const swW = Math.max(1, spec.sidewalkWidth ?? 2);
  const asphaltR = islandR + ringW;
  const outerR = asphaltR + swW;

  const octCut = (r: number) => Math.round(r * Math.SQRT2);
  const inOct = (dx: number, dz: number, r: number, cut: number) =>
    Math.abs(dx) <= r && Math.abs(dz) <= r && Math.abs(dx) + Math.abs(dz) <= cut;

  const islandCut = octCut(islandR);
  const asphaltCut = octCut(asphaltR);
  const outerCut = octCut(outerR);

  try {
    b.level(lv);
    const { cx, cz } = spec;

    // 1. Carve concentric octagons: outer sidewalk -> asphalt ring -> central island
    for (let dz = -outerR; dz <= outerR; dz++) {
      for (let dx = -outerR; dx <= outerR; dx++) {
        const x = cx + dx;
        const z = cz + dz;
        if (x < 1 || z < 1 || x >= b.W - 1 || z >= b.H - 1) continue;
        if (!inOct(dx, dz, outerR, outerCut)) continue;
        if (inOct(dx, dz, islandR, islandCut)) {
          const isInner = inOct(dx, dz, Math.max(1, islandR - 1), octCut(Math.max(1, islandR - 1)));
          b.carve(x, z, x, z, isInner ? F.GRASS : F.SIDEWALK);
        } else if (inOct(dx, dz, asphaltR, asphaltCut)) {
          b.carve(x, z, x, z, F.ASPHALT);
        } else {
          b.carve(x, z, x, z, F.SIDEWALK);
        }
      }
    }

    // 2. Central island centerpiece
    const cp = spec.centerpiece ?? 'fountain';
    if (cp === 'fountain' && islandR >= 3 && canPlaceProp(b, cx - 1, cz - 1, 2, 2, lv)) {
      b.prop('fountain', cx - 1, cz - 1, 2, 2);
    } else if (cp === 'park') {
      if (canPlaceProp(b, cx, cz, 1, 1, lv)) b.prop('tree', cx, cz);
      if (canPlaceProp(b, cx - 2, cz, 1, 1, lv)) b.prop('bench', cx - 2, cz);
      if (canPlaceProp(b, cx + 2, cz, 1, 1, lv)) b.prop('bench', cx + 2, cz);
    } else if (cp === 'beacon' && canPlaceProp(b, cx, cz, 1, 1, lv)) {
      b.prop('beacon', cx, cz, 1, 1);
    }

    // 3. Connecting arms (up to 4)
    const armsOut: Partial<Record<RoundaboutArmDir, RoadHandle>> = {};
    const armPreset = spec.armPreset ?? 'street';
    const armSpec = spec.arms ?? {};
    const buildArm = (dir: RoundaboutArmDir, rawLen: number | boolean | undefined) => {
      if (!rawLen) return;
      const len = typeof rawLen === 'number' ? Math.max(4, rawLen) : 8;
      const axis: RoadAxis = dir === 'north' || dir === 'south' ? 'z' : 'x';
      const at = axis === 'z' ? cx : cz;
      let from: number;
      let to: number;
      if (dir === 'north') {
        from = clampTile(cz - outerR - len, 1, b.H - 2);
        to = cz - asphaltR + 1;
      } else if (dir === 'south') {
        from = cz + asphaltR - 1;
        to = clampTile(cz + outerR + len, 1, b.H - 2);
      } else if (dir === 'west') {
        from = clampTile(cx - outerR - len, 1, b.W - 2);
        to = cx - asphaltR + 1;
      } else {
        from = cx + asphaltR - 1;
        to = clampTile(cx + outerR + len, 1, b.W - 2);
      }
      const arm = buildRoad(b, {
        id: `${spec.id}_${dir}`,
        axis,
        from,
        to,
        at,
        lv,
        preset: armPreset,
      });
      armsOut[dir] = arm;
      // Clear any arm props that landed inside the asphalt ring and re-carve ring asphalt cleanly
      const cwPos =
        dir === 'north'
          ? cz - asphaltR - 1
          : dir === 'south'
            ? cz + asphaltR
            : dir === 'west'
              ? cx - asphaltR - 1
              : cx + asphaltR;
      if (axis === 'z') {
        b.roadMarking({
          kind: 'crosswalk',
          lv,
          x0: arm.asphalt.x0,
          z0: Math.min(cwPos, cwPos + (dir === 'north' ? -1 : 1)),
          x1: arm.asphalt.x1,
          z1: Math.max(cwPos, cwPos + (dir === 'north' ? -1 : 1)),
          axis: 'z',
        });
      } else {
        b.roadMarking({
          kind: 'crosswalk',
          lv,
          x0: Math.min(cwPos, cwPos + (dir === 'west' ? -1 : 1)),
          z0: arm.asphalt.z0,
          x1: Math.max(cwPos, cwPos + (dir === 'west' ? -1 : 1)),
          z1: arm.asphalt.z1,
          axis: 'x',
        });
      }
    };
    buildArm('north', armSpec.north);
    buildArm('south', armSpec.south);
    buildArm('east', armSpec.east);
    buildArm('west', armSpec.west);

    // Re-carve asphalt ring so arm sidewalks never bite into the roundabout carriageway
    for (let dz = -asphaltR; dz <= asphaltR; dz++) {
      for (let dx = -asphaltR; dx <= asphaltR; dx++) {
        if (!inOct(dx, dz, asphaltR, asphaltCut) || inOct(dx, dz, islandR, islandCut)) continue;
        const x = cx + dx;
        const z = cz + dz;
        if (x < 1 || z < 1 || x >= b.W - 1 || z >= b.H - 1) continue;
        b.carve(x, z, x, z, F.ASPHALT);
      }
    }

    // 4. Emit 45-degree bevels along the 4 diagonal outer wall edges (when LevelBuilder.bevel is available)
    const bevelFn = (
      b as unknown as { bevel?: (x: number, z: number, kind: number, lv?: number) => void }
    ).bevel;
    if ((spec.bevelCorners ?? true) && typeof bevelFn === 'function') {
      const baseOff = lv * b.W * b.H;
      for (let dz = -outerR; dz <= outerR; dz++) {
        for (let dx = -outerR; dx <= outerR; dx++) {
          if (dx === 0 || dz === 0) continue;
          if (Math.abs(dx) + Math.abs(dz) !== outerCut + 1) continue;
          const x = cx + dx;
          const z = cz + dz;
          if (x < 1 || z < 1 || x >= b.W - 1 || z >= b.H - 1) continue;
          if (!b.solid[baseOff + z * b.W + x]) continue;
          // Open walkable roundabout lies toward the center; cut the corner facing (cx, cz)
          const kind =
            dx < 0 && dz < 0
              ? BEVEL_CODE.SE
              : dx > 0 && dz < 0
                ? BEVEL_CODE.SW
                : dx < 0 && dz > 0
                  ? BEVEL_CODE.NE
                  : BEVEL_CODE.NW;
          bevelFn.call(b, x, z, kind, lv);
        }
      }
    }

    // 5. Perimeter lamps on the outer diagonal sidewalk corners (clear of arms & props)
    if (spec.lamps ?? true) {
      const d = Math.max(2, Math.floor((asphaltR + 1) / Math.SQRT2));
      for (const [dx, dz] of [
        [-d, -d],
        [d, -d],
        [-d, d],
        [d, d],
      ]) {
        const lx = cx + dx;
        const lz = cz + dz;
        if (
          canPlaceProp(b, lx, lz, 1, 1, lv) &&
          b.floor[lv * b.W * b.H + lz * b.W + lx] === F.SIDEWALK
        ) {
          b.lamp(lx + 0.5, lz + 0.5);
        }
      }
    }

    const bounds: Rect = {
      x0: clampTile(cx - outerR, 0, b.W - 1),
      z0: clampTile(cz - outerR, 0, b.H - 1),
      x1: clampTile(cx + outerR, 0, b.W - 1),
      z1: clampTile(cz + outerR, 0, b.H - 1),
      lv,
    };
    const island: Rect = {
      x0: clampTile(cx - islandR, 0, b.W - 1),
      z0: clampTile(cz - islandR, 0, b.H - 1),
      x1: clampTile(cx + islandR, 0, b.W - 1),
      z1: clampTile(cz + islandR, 0, b.H - 1),
      lv,
    };
    return { id: spec.id, lv, cx, cz, outerRadius: outerR, bounds, island, arms: armsOut };
  } finally {
    b.level(saved);
  }
}

// ============================================================================
// Idea 4: Verticality & Grade Changes (Hill Crest, Sunken Underpass, Split-Level Ramp)
// ============================================================================

export type RoadRampKind = 'crest' | 'underpass' | 'split';

export interface RoadRampSpec {
  id: string;
  /** 'crest': lv -> lv+1 -> lv hill crest; 'underpass': lv+1 -> lv -> lv+1 with overhead bridge; 'split': lv -> lv+1 with parallel lower frontage. */
  kind: RoadRampKind;
  axis: RoadAxis;
  /** Starting tile along `axis`. */
  from: number;
  /** Centreline tile coordinate on the cross-axis. */
  at: number;
  /** Base (lower) storey (default 0; requires b.levels >= lv + 2). */
  lv?: number;
  /** Direction of travel along `axis` (default 1). */
  dir?: 1 | -1;
  /** Carriageway width in tiles (default 6, min 3). */
  width?: number;
  /** Flat approach length in tiles at each end (default 4, min 2). */
  approachLen?: number;
  /** Ramp flight length in tiles (default 6, min 3). */
  rampLen?: number;
  /** Crest / trough / upper-deck length in tiles (default 8, min 4). */
  deckLen?: number;
  /** For 'underpass': cross-axis span of the overhead bridge deck (default width + 8). */
  bridgeSpan?: number;
  /** For 'underpass': longitudinal depth of the overhead bridge deck (default 4). */
  bridgeDepth?: number;
  /** For 'split': carve a parallel 3-tile lower frontage lane on `lv` alongside the ramp/viaduct (default true). */
  frontage?: boolean;
  /** Place street lamps along flat decks (default true). */
  lamps?: boolean;
}

export interface RoadRampHandle {
  id: string;
  kind: RoadRampKind;
  axis: RoadAxis;
  lv: number;
  topLv: number;
  bounds: Rect;
  ramps: Rect[];
  upperDeck: Rect;
  lowerDeck?: Rect;
  bridge?: Rect;
}

/**
 * Build a grade-separated road feature (hill crest, sunken underpass with overhead bridge, or split-level ramp)
 * using multi-storey `b.stairs(..., F.ASPHALT)` flights, retaining walls, guardrails, and lamps.
 */
export function buildRoadRamp(b: LevelBuilder, spec: RoadRampSpec): RoadRampHandle {
  const lv = spec.lv ?? 0;
  const topLv = lv + 1;
  if (topLv >= b.levels) {
    throw new Error(
      `RoadRamp '${spec.id}' on storey ${lv} requires b.levels >= ${topLv + 1} (got ${b.levels})`,
    );
  }
  const saved = b.storey;
  const dir: 1 | -1 = spec.dir ?? 1;
  const width = Math.max(3, spec.width ?? 6);
  const approachLen = Math.max(2, spec.approachLen ?? 4);
  const rampLen = Math.max(3, spec.rampLen ?? 6);
  const deckLen = Math.max(4, spec.deckLen ?? 8);
  const halfLo = Math.floor((width - 1) / 2);
  const halfHi = width - 1 - halfLo;
  const c0 = spec.at - halfLo;
  const c1 = spec.at + halfHi;

  const dirPos: RampDir = spec.axis === 'z' ? (dir > 0 ? '+z' : '-z') : dir > 0 ? '+x' : '-x';
  const dirNeg: RampDir = spec.axis === 'z' ? (dir > 0 ? '-z' : '+z') : dir > 0 ? '-x' : '+x';

  const segRect = (
    startA: number,
    lenA: number,
    loC: number,
    hiC: number,
    storey: number,
  ): Rect => {
    const endA = startA + dir * (lenA - 1);
    const a0 = Math.min(startA, endA);
    const a1 = Math.max(startA, endA);
    return spec.axis === 'z'
      ? { x0: loC, z0: a0, x1: hiC, z1: a1, lv: storey }
      : { x0: a0, z0: loC, x1: a1, z1: hiC, lv: storey };
  };

  const wallFlanks = (r: Rect, storey: number) => {
    b.level(storey);
    if (spec.axis === 'z') {
      if (r.x0 - 1 >= 0) b.walls(r.x0 - 1, r.z0, r.x0 - 1, r.z1, WALL.BUILDING, STOREY);
      if (r.x1 + 1 < b.W) b.walls(r.x1 + 1, r.z0, r.x1 + 1, r.z1, WALL.BUILDING, STOREY);
    } else {
      if (r.z0 - 1 >= 0) b.walls(r.x0, r.z0 - 1, r.x1, r.z0 - 1, WALL.BUILDING, STOREY);
      if (r.z1 + 1 < b.H) b.walls(r.x0, r.z1 + 1, r.x1, r.z1 + 1, WALL.BUILDING, STOREY);
    }
  };

  const addDeckGuardrails = (r: Rect, storey: number) => {
    b.level(storey);
    if (spec.axis === 'z') {
      const len = r.z1 - r.z0 + 1;
      for (let z = r.z0 + 1; z <= r.z1 - 2; z += 4) {
        if (len >= 4) {
          if (canPlaceProp(b, r.x0, z, 1, 2, storey)) b.prop('barrier', r.x0, z, 1, 2);
          if (canPlaceProp(b, r.x1, z, 1, 2, storey)) b.prop('barrier', r.x1, z, 1, 2);
        }
      }
    } else {
      const len = r.x1 - r.x0 + 1;
      for (let x = r.x0 + 1; x <= r.x1 - 2; x += 4) {
        if (len >= 4) {
          if (canPlaceProp(b, x, r.z0, 2, 1, storey)) b.prop('barrier', x, r.z0, 2, 1);
          if (canPlaceProp(b, x, r.z1, 2, 1, storey)) b.prop('barrier', x, r.z1, 2, 1);
        }
      }
    }
  };

  const addDeckLamps = (r: Rect, storey: number) => {
    if (!(spec.lamps ?? true)) return;
    b.level(storey);
    const midA = Math.floor(((spec.axis === 'z' ? r.z0 + r.z1 : r.x0 + r.x1) as number) / 2);
    const lx = spec.axis === 'z' ? r.x0 : midA;
    const lz = spec.axis === 'z' ? midA : r.z0;
    if (canPlaceProp(b, lx, lz, 1, 1, storey)) b.lamp(lx + 0.5, lz + 0.5);
  };

  try {
    const ramps: Rect[] = [];

    if (spec.kind === 'crest') {
      // lv approach -> up-ramp -> lv+1 crest deck -> down-ramp -> lv exit
      let cursor = spec.from;
      const app1 = segRect(cursor, approachLen, c0, c1, lv);
      cursor += dir * approachLen;
      const ramp1 = segRect(cursor, rampLen, c0, c1, lv);
      cursor += dir * rampLen;
      const crest = segRect(cursor, deckLen, c0, c1, topLv);
      cursor += dir * deckLen;
      const ramp2 = segRect(cursor, rampLen, c0, c1, lv);
      cursor += dir * rampLen;
      const app2 = segRect(cursor, approachLen, c0, c1, lv);

      // Build lower level approaches & ramps + solid retaining walls flanking ramps
      b.level(lv);
      b.carve(app1.x0, app1.z0, app1.x1, app1.z1, F.ASPHALT);
      b.carve(app2.x0, app2.z0, app2.x1, app2.z1, F.ASPHALT);
      // Solid embankment under crest on lv
      b.walls(crest.x0, crest.z0, crest.x1, crest.z1, WALL.BUILDING, STOREY);
      wallFlanks(ramp1, lv);
      wallFlanks(ramp2, lv);
      b.level(lv);
      b.stairs(ramp1.x0, ramp1.z0, ramp1.x1, ramp1.z1, dirPos, F.ASPHALT);
      b.stairs(ramp2.x0, ramp2.z0, ramp2.x1, ramp2.z1, dirNeg, F.ASPHALT);
      ramps.push(ramp1, ramp2);

      // Build elevated crest deck on topLv
      b.level(topLv);
      b.carve(crest.x0, crest.z0, crest.x1, crest.z1, F.ASPHALT);
      if (width >= 6) addDeckGuardrails(crest, topLv);
      addDeckLamps(crest, topLv);
      addDeckLamps(app1, lv);
      addDeckLamps(app2, lv);

      const bounds: Rect = {
        x0: Math.min(app1.x0, app2.x0),
        z0: Math.min(app1.z0, app2.z0),
        x1: Math.max(app1.x1, app2.x1),
        z1: Math.max(app1.z1, app2.z1),
        lv,
      };
      return {
        id: spec.id,
        kind: 'crest',
        axis: spec.axis,
        lv,
        topLv,
        bounds,
        ramps,
        upperDeck: crest,
      };
    }

    if (spec.kind === 'underpass') {
      // lv+1 approach -> down-ramp to lv -> sunken trough on lv (under lv+1 cross-bridge) -> up-ramp -> lv+1 exit
      let cursor = spec.from;
      const app1 = segRect(cursor, approachLen, c0, c1, topLv);
      cursor += dir * approachLen;
      const ramp1 = segRect(cursor, rampLen, c0, c1, lv);
      cursor += dir * rampLen;
      const trough = segRect(cursor, deckLen, c0, c1, lv);
      cursor += dir * deckLen;
      const ramp2 = segRect(cursor, rampLen, c0, c1, lv);
      cursor += dir * rampLen;
      const app2 = segRect(cursor, approachLen, c0, c1, topLv);

      // Lower trough & ramps on lv
      b.level(lv);
      b.walls(app1.x0, app1.z0, app1.x1, app1.z1, WALL.BUILDING, STOREY);
      b.walls(app2.x0, app2.z0, app2.x1, app2.z1, WALL.BUILDING, STOREY);
      b.carve(trough.x0, trough.z0, trough.x1, trough.z1, F.ASPHALT);
      wallFlanks(trough, lv);
      wallFlanks(ramp1, lv);
      wallFlanks(ramp2, lv);
      b.level(lv);
      // ramp1 descends from app1 into trough -> rises toward app1 (dirNeg)
      b.stairs(ramp1.x0, ramp1.z0, ramp1.x1, ramp1.z1, dirNeg, F.ASPHALT);
      // ramp2 ascends from trough to app2 -> rises toward app2 (dirPos)
      b.stairs(ramp2.x0, ramp2.z0, ramp2.x1, ramp2.z1, dirPos, F.ASPHALT);
      ramps.push(ramp1, ramp2);

      // Upper approaches on topLv
      b.level(topLv);
      b.carve(app1.x0, app1.z0, app1.x1, app1.z1, F.ASPHALT);
      b.carve(app2.x0, app2.z0, app2.x1, app2.z1, F.ASPHALT);

      // Overhead cross-bridge spanning across the middle of the trough on topLv
      const bDepth = Math.min(deckLen - 2, Math.max(2, spec.bridgeDepth ?? 4));
      const bSpan = Math.max(width + 4, spec.bridgeSpan ?? width + 8);
      const bHalfLo = Math.floor((bSpan - 1) / 2);
      const bHalfHi = bSpan - 1 - bHalfLo;
      const bc0 = clampTile(spec.at - bHalfLo, 1, (spec.axis === 'z' ? b.W : b.H) - 2);
      const bc1 = clampTile(spec.at + bHalfHi, 1, (spec.axis === 'z' ? b.W : b.H) - 2);
      const troughMid = Math.floor(
        ((spec.axis === 'z' ? trough.z0 + trough.z1 : trough.x0 + trough.x1) as number) / 2,
      );
      const ba0 = troughMid - Math.floor((bDepth - 1) / 2);
      const ba1 = ba0 + bDepth - 1;
      const bridge: Rect =
        spec.axis === 'z'
          ? { x0: bc0, z0: ba0, x1: bc1, z1: ba1, lv: topLv }
          : { x0: ba0, z0: bc0, x1: ba1, z1: bc1, lv: topLv };
      b.level(topLv);
      b.carve(bridge.x0, bridge.z0, bridge.x1, bridge.z1, F.CONCRETE);
      addDeckLamps(trough, lv);
      addDeckLamps(app1, topLv);
      addDeckLamps(app2, topLv);

      const bounds: Rect = {
        x0: Math.min(app1.x0, app2.x0, bridge.x0),
        z0: Math.min(app1.z0, app2.z0, bridge.z0),
        x1: Math.max(app1.x1, app2.x1, bridge.x1),
        z1: Math.max(app1.z1, app2.z1, bridge.z1),
        lv,
      };
      return {
        id: spec.id,
        kind: 'underpass',
        axis: spec.axis,
        lv,
        topLv,
        bounds,
        ramps,
        upperDeck: app1,
        lowerDeck: trough,
        bridge,
      };
    }

    // 'split': lv approach -> up-ramp -> lv+1 viaduct deck + optional parallel lower frontage lane on lv
    let cursor = spec.from;
    const app = segRect(cursor, approachLen, c0, c1, lv);
    cursor += dir * approachLen;
    const ramp1 = segRect(cursor, rampLen, c0, c1, lv);
    cursor += dir * rampLen;
    const viaduct = segRect(cursor, deckLen, c0, c1, topLv);

    b.level(lv);
    b.carve(app.x0, app.z0, app.x1, app.z1, F.ASPHALT);
    b.walls(viaduct.x0, viaduct.z0, viaduct.x1, viaduct.z1, WALL.BUILDING, STOREY);
    wallFlanks(ramp1, lv);
    b.level(lv);
    b.stairs(ramp1.x0, ramp1.z0, ramp1.x1, ramp1.z1, dirPos, F.ASPHALT);
    ramps.push(ramp1);

    b.level(topLv);
    b.carve(viaduct.x0, viaduct.z0, viaduct.x1, viaduct.z1, F.ASPHALT);
    if (width >= 6) addDeckGuardrails(viaduct, topLv);
    addDeckLamps(viaduct, topLv);
    addDeckLamps(app, lv);

    let lowerDeck: Rect | undefined;
    if (spec.frontage ?? true) {
      // 3-tile parallel lower frontage lane on the positive cross-side (separated from ramp by 1-tile retaining wall)
      const fc0 = c1 + 2;
      const fc1 = fc0 + 2;
      const maxC = (spec.axis === 'z' ? b.W : b.H) - 2;
      if (fc1 <= maxC) {
        const totalLen = approachLen + rampLen + deckLen;
        lowerDeck = segRect(spec.from, totalLen, fc0, fc1, lv);
        const conn = segRect(spec.from, approachLen, c1 + 1, fc0, lv);
        b.level(lv);
        b.carve(lowerDeck.x0, lowerDeck.z0, lowerDeck.x1, lowerDeck.z1, F.ASPHALT);
        b.carve(conn.x0, conn.z0, conn.x1, conn.z1, F.ASPHALT);
      }
    }

    const bounds: Rect = {
      x0: Math.min(app.x0, viaduct.x0, lowerDeck?.x0 ?? app.x0),
      z0: Math.min(app.z0, viaduct.z0, lowerDeck?.z0 ?? app.z0),
      x1: Math.max(app.x1, viaduct.x1, lowerDeck?.x1 ?? app.x1),
      z1: Math.max(app.z1, viaduct.z1, lowerDeck?.z1 ?? app.z1),
      lv,
    };
    return {
      id: spec.id,
      kind: 'split',
      axis: spec.axis,
      lv,
      topLv,
      bounds,
      ramps,
      upperDeck: viaduct,
      lowerDeck,
    };
  } finally {
    b.level(saved);
  }
}

/**
 * Build a gentle 4–5+ tile vehicular garage ramp (`style: 'garage_ramp'`) flanked on both sides by
 * plain concrete kerb walls (zero residential apartment windows) with clear drive approaches.
 */
export function buildGarageRamp(b: LevelBuilder, spec: GarageRampSpec): Rect {
  const saved = b.storey;
  const x0 = Math.min(spec.x0, spec.x1);
  const z0 = Math.min(spec.z0, spec.z1);
  const x1 = Math.max(spec.x0, spec.x1);
  const z1 = Math.max(spec.z0, spec.z1);
  const alongX = spec.dir === '+x' || spec.dir === '-x';
  const len = alongX ? x1 - x0 + 1 : z1 - z0 + 1;
  if (len < 4) {
    throw new Error(
      `garageRamp '${spec.id}' length ${len} tiles is too steep — use >= 4 tiles for vehicular ramps`,
    );
  }
  const col = spec.kerbColor ?? 0x5c5e78;

  try {
    b.level(spec.lv);
    if (spec.kerbWalls !== false) {
      const facade = { color: col, roof: 0x3e4056, plain: true, blank: true, storeys: 1 };
      if (alongX) {
        if (z0 - 1 >= 0) {
          b.fill(x0, z0 - 1, x1, z0 - 1);
          b.walls(x0, z0 - 1, x1, z0 - 1, WALL.BUILDING, STOREY);
          b.facadeStyle(x0, z0 - 1, x1, z0 - 1, facade);
        }
        if (z1 + 1 < b.H) {
          b.fill(x0, z1 + 1, x1, z1 + 1);
          b.walls(x0, z1 + 1, x1, z1 + 1, WALL.BUILDING, STOREY);
          b.facadeStyle(x0, z1 + 1, x1, z1 + 1, facade);
        }
      } else {
        if (x0 - 1 >= 0) {
          b.fill(x0 - 1, z0, x0 - 1, z1);
          b.walls(x0 - 1, z0, x0 - 1, z1, WALL.BUILDING, STOREY);
          b.facadeStyle(x0 - 1, z0, x0 - 1, z1, facade);
        }
        if (x1 + 1 < b.W) {
          b.fill(x1 + 1, z0, x1 + 1, z1);
          b.walls(x1 + 1, z0, x1 + 1, z1, WALL.BUILDING, STOREY);
          b.facadeStyle(x1 + 1, z0, x1 + 1, z1, facade);
        }
      }
    }
    b.driveRamp(x0, z0, x1, z1, spec.dir, F.CONCRETE, 'garage_ramp');
    return { x0, z0, x1, z1, lv: spec.lv };
  } finally {
    b.level(saved);
  }
}

/**
 * Build a multi-storey concrete parking garage shell (2 or 3 decks) with plain concrete facade
 * (zero apartment windows!), aligned bays, gentle 5-tile `garage_ramp`s with kerb walls,
 * optional lv1 collapse chasm, and solid `parapet` roof perimeter.
 */
export function buildParkingGarage(b: LevelBuilder, spec: ParkingGarageSpec): ParkingGarageHandle {
  const decks = spec.decks ?? 3;
  if (decks > b.levels) {
    throw new Error(`parkingGarage '${spec.id}' with ${decks} decks requires b.levels >= ${decks}`);
  }
  const saved = b.storey;
  const x0 = Math.min(spec.x0, spec.x1);
  const z0 = Math.min(spec.z0, spec.z1);
  const x1 = Math.max(spec.x0, spec.x1);
  const z1 = Math.max(spec.z0, spec.z1);
  const w = x1 - x0 + 1;
  const d = z1 - z0 + 1;
  if (w < 20 || d < 16) {
    throw new Error(`parkingGarage '${spec.id}' requires footprint >= 20x16 tiles (got ${w}x${d})`);
  }
  const col = spec.color ?? 0x585b74;
  const occ = spec.occupancy ?? 0.42;
  const seed = spec.seed ?? 101;
  const deckRects: Rect[] = [];
  const ramps: Rect[] = [];

  try {
    // 1. Plain concrete exterior shell up to roof deck (zero residential apartment windows!)
    const shellH = (decks - 1) * STOREY;
    b.level(0);
    b.fill(x0, z0, x1, z1);
    b.walls(x0, z0, x1, z1, WALL.BUILDING, shellH);
    b.facadeStyle(x0, z0, x1, z1, {
      color: col,
      roof: 0x3b3d52,
      plain: true,
      industrial: true,
      parapet: true,
      storeys: decks - 1,
    });

    // 2. Carve indoor decks (lv0 .. decks-2) and open parapet roof deck (lv = decks-1)
    for (let k = 0; k < decks; k++) {
      const isRoof = k === decks - 1;
      const dx0 = isRoof ? x0 : x0 + 1;
      const dz0 = isRoof ? z0 : z0 + 1;
      const dx1 = isRoof ? x1 : x1 - 1;
      const dz1 = isRoof ? z1 : z1 - 1;
      b.level(k);
      b.carve(dx0, dz0, dx1, dz1, isRoof ? F.CONCRETE : F.INTERIOR);
      if (isRoof) {
        b.railStyle(dx0, dz0, dx1, dz1, 'parapet', k);
      } else {
        b.areaStyle(dx0, dz0, dx1, dz1, 'garage', 'garage');
      }
      // Keep east (x1-6..x1) and west (x0..x0+6) ramp strips clear when stamping parking bays
      const bayX0 = x0 + 7;
      const bayX1 = x1 - 7;
      if (bayX1 - bayX0 >= 6) {
        buildParkingDeck(b, {
          id: `${spec.id}_l${k}`,
          x0: bayX0,
          z0: dz0 + 2,
          x1: bayX1,
          z1: dz1 - 2,
          lv: k,
          kind: isRoof ? 'roof' : 'indoor',
          pillarEvery: isRoof ? 0 : 6,
          occupancy: isRoof ? occ * 0.75 : occ,
          lamps: !isRoof,
          seed: seed + k * 37,
        });
      }
      deckRects.push({ x0: dx0, z0: dz0, x1: dx1, z1: dz1, lv: k });
    }

    // 3. Optional lv1 collapse chasm (`b.open`) for dramatic L4D floor hazard
    if (spec.collapseHole && decks >= 2) {
      const ch = spec.collapseHole;
      b.level(1);
      b.clearPropsIn(ch.x0 - 1, ch.z0 - 1, ch.x1 + 1, ch.z1 + 1, 1);
      b.open(ch.x0, ch.z0, ch.x1, ch.z1);
      b.railStyle(ch.x0 - 1, ch.z0 - 1, ch.x1 + 1, ch.z1 + 1, spec.collapseRailStyle ?? 'none', 1);
    }

    // 4. Gentle 5-tile vehicular ramps alternating east (+z) and west (-z) with plain kerb walls
    const rLen = Math.min(5, Math.max(4, Math.floor(d * 0.3)));
    const rzMid = Math.floor((z0 + z1) / 2);
    const rz0 = rzMid - Math.floor(rLen / 2);
    const rz1 = rz0 + rLen - 1;
    // Ramp 1 (lv0 -> lv1) along east drive lane
    ramps.push(
      buildGarageRamp(b, {
        id: `${spec.id}_ramp0`,
        x0: x1 - 4,
        z0: rz0,
        x1: x1 - 2,
        z1: rz1,
        lv: 0,
        dir: '+z',
        kerbColor: col,
      }),
    );
    if (decks >= 3) {
      // Ramp 2 (lv1 -> lv2 roof) along west drive lane
      ramps.push(
        buildGarageRamp(b, {
          id: `${spec.id}_ramp1`,
          x0: x0 + 2,
          z0: rz0,
          x1: x0 + 4,
          z1: rz1,
          lv: 1,
          dir: '-z',
          kerbColor: col,
        }),
      );
      if (spec.roofHeadhouse) {
        // Watertight enclosed concrete roof headhouse flush with the outer west edge (zero hollow trough, zero sky slit!)
        const headX0 = x0;
        const headX1 = x0 + 5;
        const headZ0 = Math.max(z0 + 2, rz0 - 2);
        const headZ1 = Math.min(z1 - 1, rz1 + 1);
        const headFacade = {
          color: col,
          roof: 0x3b3d52,
          plain: true,
          blank: true,
          parapet: true,
          storeys: 1,
        };
        b.level(2);
        b.clearPropsIn(headX0, headZ0 - 1, headX1, headZ1, 2);
        // Solid concrete west (2-tile thick flush to outer parapet), east, and south back enclosure walls
        b.fill(headX0, headZ0, x0 + 1, headZ1);
        b.walls(headX0, headZ0, x0 + 1, headZ1, WALL.BUILDING, STOREY);
        b.facadeStyle(headX0, headZ0, x0 + 1, headZ1, headFacade);
        b.fill(headX1, headZ0, headX1, headZ1);
        b.walls(headX1, headZ0, headX1, headZ1, WALL.BUILDING, STOREY);
        b.facadeStyle(headX1, headZ0, headX1, headZ1, headFacade);
        b.fill(headX0, headZ1, headX1, headZ1);
        b.walls(headX0, headZ1, headX1, headZ1, WALL.BUILDING, STOREY);
        b.facadeStyle(headX0, headZ1, headX1, headZ1, headFacade);
        // Enclosed F.INTERIOR exit vestibule north of Ramp 2 (arch.ts generates a solid concrete roof & ceiling!)
        b.carve(x0 + 2, headZ0, x0 + 4, rz0 - 1, F.INTERIOR);
        b.areaStyle(x0 + 2, headZ0, x0 + 4, rz0 - 1, 'garage', 'garage');
        // Flush roof slab sealing the open ramp stairwell shaft (posts seated cleanly inside the solid concrete walls!)
        b.deco('canopy', x0 + 1.5, rz0 - 0.1, {
          x1: headX1 + 0.5,
          z1: headZ1 + 0.5,
          y: STOREY - 0.05,
          color: col,
        });
        b.lamp(x0 + 3.5, rz0 - 1.5);
      }
    }

    return { id: spec.id, bounds: { x0, z0, x1, z1, lv: 0 }, decks: deckRects, ramps };
  } finally {
    b.level(saved);
  }
}
