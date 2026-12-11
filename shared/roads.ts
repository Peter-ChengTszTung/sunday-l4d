// Grid-native Road, Intersection, and Parking Deck Builder (dependency-free, shared/ module).
// Lets agents author city streets, 4-lane avenues, highways, signalized intersections, and parking decks
// declaratively with automatic sidewalks, shoulders, lane markings, crosswalks, guardrails, lamps, and traffic signs.
import { STOREY, TILE } from './constants';
import { F, hash2, type LevelBuilder, type Rect, type RoadMarking } from './level';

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
   * Automatically insert alternating staggered opaque vehicle/crate chicanes to break long straight
   * sightlines while preserving a >= 2-tile Brute-width S-weave lane.
   * `true` uses a 18-tile (36 m) spacing; pass a number >= 12 for custom spacing in tiles.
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
  skins?: string[];
  seed?: number;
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
      throw new Error(
        `Road '${spec.id}' crosswalk at ${cw} spills outside [${lo + 1}..${hi - 3}]`,
      );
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

    // 6.5. Optional staggered opaque sightline-breaking chicanes (breaks long sniper lanes while keeping >= 2-tile Brute weave)
    if (spec.sightlineBreaks && asphaltW >= 6) {
      const step =
        typeof spec.sightlineBreaks === 'number'
          ? Math.max(12, Math.round(spec.sightlineBreaks))
          : 18;
      const baseOff = lv * b.W * b.H;
      const firstPos = lo + Math.max(10, Math.floor(step * 0.75));
      const vanSkins = ['delivery', 'dreamwell', 'police', 'ambulance'] as const;
      let side = 0;
      for (let basePos = firstPos; basePos <= hi - 6; basePos += step, side++) {
        // Nudge around mid-block crosswalks rather than dropping the sightline break
        let pos = -1;
        for (const dp of [0, -4, 4, -6, 6]) {
          const cand = basePos + dp;
          if (cand < lo + 4 || cand > hi - 4) continue;
          if (cwSet.has(cand) || cwSet.has(cand + 1)) continue;
          pos = cand;
          break;
        }
        if (pos < 0) continue;
        // Clear any road median or adjacent shoulder guardrail barrier in this chicane band
        // so props never overlap and 1-tile highway shoulders never get boxed in between barriers and vehicles.
        const clearLo = c0 - (sidewalkNeg ? 1 : 0);
        const clearHi = c1 + (sidewalkPos ? 1 : 0);
        if (spec.axis === 'z')
          b.clearPropsIn(clearLo, pos - 1, clearHi, pos + 2, lv, (p) => p.type === 'barrier');
        else b.clearPropsIn(pos - 1, clearLo, pos + 2, clearHi, lv, (p) => p.type === 'barrier');

        const canFit = (px: number, pz: number, pw: number, pd: number) => {
          for (let zz = pz; zz < pz + pd; zz++)
            for (let xx = px; xx < px + pw; xx++)
              if (b.propCell[baseOff + zz * b.W + xx]) return false;
          return true;
        };

        const negSide = side % 2 === 0;
        if (asphaltW >= 10) {
          // 11-tile avenue/highway: crosswise 8x2 bus + 1x1 crate blocks 9 tiles, leaving >= 2-tile Brute lane
          const busC = negSide ? c0 : c1 - 7;
          const crateC = negSide ? c0 + 8 : c1 - 8;
          if (spec.axis === 'z') {
            if (canFit(busC, pos, 8, 2)) b.prop('bus', busC, pos, 8, 2);
            if (canFit(crateC, pos, 1, 1)) b.prop('crate', crateC, pos, 1, 1);
          } else {
            if (canFit(pos, busC, 2, 8)) b.prop('bus', pos, busC, 2, 8);
            if (canFit(pos, crateC, 1, 1)) b.prop('crate', pos, crateC, 1, 1);
          }
        } else {
          // 6-tile street: crosswise 3x1 van_kit + 1x1 crate blocks 4 tiles, leaving 2-tile Brute lane
          const vanC = negSide ? c0 : c1 - 2;
          const crateC = negSide ? c0 + 3 : c1 - 3;
          const skin = vanSkins[side % vanSkins.length];
          if (spec.axis === 'z') {
            if (canFit(vanC, pos, 3, 1))
              b.prop('van', vanC, pos, 3, 1, { rot: negSide ? E : WEST, look: 'van_kit', skin });
            if (canFit(crateC, pos, 1, 1)) b.prop('crate', crateC, pos, 1, 1);
          } else {
            if (canFit(pos, vanC, 1, 3))
              b.prop('van', pos, vanC, 1, 3, { rot: negSide ? S : N, look: 'van_kit', skin });
            if (canFit(pos, crateC, 1, 1)) b.prop('crate', pos, crateC, 1, 1);
          }
        }
      }
    }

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
              [
                c0 + 1,
                spec.traffic.dir ? yawOf(spec.traffic.dir) : spec.axis === 'z' ? S : WEST,
              ],
              [
                c1 - 1,
                spec.traffic.dir ? yawOf(spec.traffic.dir) : spec.axis === 'z' ? N : E,
              ],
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
    throw new Error(`Intersection requires roads on same storey (${a.id}@${a.lv}, ${c.id}@${c.lv})`);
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
