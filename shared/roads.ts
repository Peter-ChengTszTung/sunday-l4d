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
  b.level(lv);

  const lo = Math.min(spec.from, spec.to);
  const hi = Math.max(spec.from, spec.to);
  const lanes = spec.lanes ?? def.lanes;
  const asphaltW = spec.lanes ? (lanes >= 4 ? 11 : lanes >= 2 ? 6 : 3) : def.asphaltW;
  const halfLo = Math.floor((asphaltW - 1) / 2);
  const halfHi = asphaltW - 1 - halfLo;
  const [swNeg, swPos] = spec.sidewalk ?? def.sidewalk;
  const median = spec.median ?? def.median;
  const guardrail = spec.guardrail ?? def.guardrail;
  const lampsEvery = spec.lampsEvery ?? def.lampsEvery;
  const signals = spec.signals ?? def.signals;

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

  // 1. Carve sidewalks + asphalt
  if (sidewalkNeg)
    b.carve(sidewalkNeg.x0, sidewalkNeg.z0, sidewalkNeg.x1, sidewalkNeg.z1, F.SIDEWALK);
  if (sidewalkPos)
    b.carve(sidewalkPos.x0, sidewalkPos.z0, sidewalkPos.x1, sidewalkPos.z1, F.SIDEWALK);
  b.carve(asphalt.x0, asphalt.z0, asphalt.x1, asphalt.z1, F.ASPHALT);

  // 2. Median markings / barriers (split around mid-block crosswalks so yellow lines never paint over zebra bars)
  const cwSorted = [...(spec.crosswalks ?? [])].sort((a, c) => a - c);
  if (median === 'double-yellow' || median === 'barrier') {
    let segStart = lo;
    for (const cw of cwSorted) {
      if (cw - 1 >= segStart) {
        const medRect = rectOf(segStart, cw - 1, spec.at, spec.at);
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
      const medRect = rectOf(segStart, hi, spec.at, spec.at);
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
  for (const cw of spec.crosswalks ?? []) {
    for (let k = cw - 2; k <= cw + 4; k++) cwSet.add(k);
  }
  if (median === 'barrier') {
    for (let pos = lo + 4; pos <= hi - 6; pos += 12) {
      if (cwSet.has(pos) || cwSet.has(pos + 2)) continue;
      if (spec.axis === 'z') b.prop('barrier', spec.at, pos, 1, 3);
      else b.prop('barrier', pos, spec.at, 3, 1);
    }
  }

  // 3. Edge guardrails (on shoulder/sidewalk edge, leaving crosswalks open)
  const placeGuardrail = (crossPos: number) => {
    for (let pos = lo + 2; pos <= hi - 5; pos += 6) {
      if (cwSet.has(pos) || cwSet.has(pos + 3)) continue;
      if (spec.axis === 'z') b.prop('barrier', crossPos, pos, 1, 4);
      else b.prop('barrier', pos, crossPos, 4, 1);
    }
  };
  if ((guardrail === 'left' || guardrail === 'both') && sidewalkNeg) placeGuardrail(c0 - 1);
  if ((guardrail === 'right' || guardrail === 'both') && sidewalkPos) placeGuardrail(c1 + 1);

  // 4. Crosswalks + stop bars + traffic signals/signs (strictly on sidewalks, never blocking lanes!)
  for (const cw of spec.crosswalks ?? []) {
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

  // 5. Directional lane arrows on multi-lane roads
  if (lanes >= 4) {
    const mid = Math.floor((lo + hi) / 2);
    if (!cwSet.has(mid)) {
      if (spec.axis === 'z') {
        b.roadMarking({ kind: 'lane_arrow', lv, x: c0 + 1, z: mid, dir: '+z' });
        b.roadMarking({ kind: 'lane_arrow', lv, x: c1 - 1, z: mid, dir: '-z' });
      } else {
        b.roadMarking({ kind: 'lane_arrow', lv, x: mid, z: c0 + 1, dir: '+x' });
        b.roadMarking({ kind: 'lane_arrow', lv, x: mid, z: c1 - 1, dir: '-x' });
      }
    }
  }

  // 6. Kerb street lamps
  if (lampsEvery > 0) {
    for (let pos = lo + 4; pos <= hi - 4; pos += lampsEvery) {
      if (sidewalkNeg) {
        if (spec.axis === 'z') b.lamp(c0 - 0.4, pos);
        else b.lamp(pos, c0 - 0.4);
      }
      if (sidewalkPos && pos + Math.floor(lampsEvery / 2) <= hi - 4) {
        const p2 = pos + Math.floor(lampsEvery / 2);
        if (spec.axis === 'z') b.lamp(c1 + 1.4, p2);
        else b.lamp(p2, c1 + 1.4);
      }
    }
  }

  // 7. Optional parked traffic (staggered along outer lanes so >= 2-tile Brute clearance always remains)
  if (spec.traffic) {
    const density = spec.traffic.density ?? 0.35;
    const skins = spec.traffic.skins ?? ['default', 'taxi', 'dreamwell', 'police', 'rust'];
    const seed = spec.traffic.seed ?? 17;
    const dir = spec.traffic.dir ?? (spec.axis === 'z' ? '-z' : '+x');
    const yaw = yawOf(dir);
    let idx = 0;
    const laneSlots = lanes >= 4 ? [c0 + 1, c1 - 1] : [c0 + 1];
    for (let pos = lo + 4; pos <= hi - 5; pos += 6) {
      if (cwSet.has(pos) || cwSet.has(pos + 1)) continue;
      for (const laneC of laneSlots) {
        if (hash2(pos * 3 + seed, laneC * 7 + seed) > density) continue;
        const skin = skins[idx++ % skins.length];
        if (spec.axis === 'z') {
          b.prop('car', laneC, pos, 1, 2, {
            rot: yaw,
            look: 'car_kit',
            ...(skin !== 'default' ? { skin } : {}),
          });
        } else {
          b.prop('car', pos, laneC, 2, 1, {
            rot: yaw,
            look: 'car_kit',
            ...(skin !== 'default' ? { skin } : {}),
          });
        }
        break; // at most 1 car per longitudinal slice so Brute always has a wide clear lane
      }
    }
  }

  b.level(saved);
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
  const zRoad = a.axis === 'z' ? a : c;
  const xRoad = a.axis === 'x' ? a : c;
  const lv = zRoad.lv;
  const saved = b.storey;
  b.level(lv);

  const box: Rect = {
    x0: zRoad.asphalt.x0,
    x1: zRoad.asphalt.x1,
    z0: xRoad.asphalt.z0,
    z1: xRoad.asphalt.z1,
    lv,
  };

  // Clear any cars, barriers, or street lamps placed by either road inside the intersection box or its crosswalk bands
  const clearPropsIn = (x0: number, z0: number, x1: number, z1: number) => {
    for (let i = b.props.length - 1; i >= 0; i--) {
      const p = b.props[i];
      if ((p.lv ?? 0) !== lv) continue;
      if (p.x + p.w - 1 < x0 || p.x > x1 || p.z + p.d - 1 < z0 || p.z > z1) continue;
      for (let pz = p.z; pz < p.z + p.d; pz++) {
        for (let px = p.x; px < p.x + p.w; px++) {
          if (px < 0 || pz < 0 || px >= b.W || pz >= b.H) continue;
          const cell = lv * b.W * b.H + pz * b.W + px;
          b.solid[cell] = 0;
          b.opaque[cell] = 0;
          b.propCell[cell] = 0;
        }
      }
      b.props.splice(i, 1);
    }
  };
  clearPropsIn(box.x0 - 2, box.z0, box.x1 + 2, box.z1);
  clearPropsIn(box.x0, box.z0 - 2, box.x1, box.z1 + 2);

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

  // Split any median road markings and drop lane arrows inside the junction + crosswalks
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
  const zArmLo = Math.max(zRoad.from, Math.min(xRoad.bounds.z0, box.z0 - 2));
  const zArmHi = Math.min(zRoad.to, Math.max(xRoad.bounds.z1, box.z1 + 2));
  if (zArmLo <= zArmHi) b.carve(box.x0, zArmLo, box.x1, zArmHi, F.ASPHALT);
  const xArmLo = Math.max(xRoad.from, Math.min(zRoad.bounds.x0, box.x0 - 2));
  const xArmHi = Math.min(xRoad.to, Math.max(zRoad.bounds.x1, box.x1 + 2));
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
      if (stopBars)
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
      if (stopBars)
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
      if (stopBars)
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
      if (stopBars)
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
    const corners: [number, number, number][] = [
      [box.x0 - 1, box.z0 - 1, S],
      [box.x1 + 1, box.z0 - 1, WEST],
      [box.x0 - 1, box.z1 + 1, E],
      [box.x1 + 1, box.z1 + 1, N],
    ];
    for (const [cx, cz, rot] of corners) {
      if (cx >= 0 && cz >= 0 && cx < b.W && cz < b.H) {
        b.prop('beacon', cx, cz, 1, 1, { rot, look: 'traffic_sign_kit', skin: 'traffic_light' });
      }
    }
  }

  b.level(saved);
  return box;
}

/** Build a structured parking deck with explicit aligned bays, pillar rows, clear drive aisles, and parked cars. */
export function buildParkingDeck(b: LevelBuilder, spec: ParkingDeckSpec): Rect {
  const lv = spec.lv ?? b.storey;
  const saved = b.storey;
  b.level(lv);

  const kind = spec.kind ?? 'indoor';
  const occ = spec.occupancy ?? 0.5;
  const pillarEvery = spec.pillarEvery ?? 6;
  const skins = spec.skins ?? ['default', 'taxi', 'dreamwell', 'police', 'rust'];
  const seed = spec.seed ?? 31;

  b.carve(spec.x0, spec.z0, spec.x1, spec.z1, kind === 'indoor' ? F.INTERIOR : F.CONCRETE);
  if (kind === 'indoor') b.areaStyle(spec.x0, spec.z0, spec.x1, spec.z1, 'garage');

  // Bay rows along north and south edges (2 tiles deep), leaving a wide clear central drive aisle
  const bayRows: { z0: number; z1: number; open: '+z' | '-z'; rot: number }[] = [];
  if (spec.z1 - spec.z0 >= 7) {
    bayRows.push({ z0: spec.z0 + 1, z1: spec.z0 + 2, open: '+z', rot: S });
    bayRows.push({ z0: spec.z1 - 2, z1: spec.z1 - 1, open: '-z', rot: N });
  }

  // Pillars placed along the drive-aisle edge (never inside parking bays)
  const pillarX = new Set<number>();
  if (pillarEvery > 0 && spec.z1 - spec.z0 >= 9) {
    const pz = spec.z0 + 4;
    for (let x = spec.x0 + 4; x <= spec.x1 - 4; x += pillarEvery) {
      b.prop('pillar', x, pz);
      pillarX.add(x);
    }
  }

  let ci = 0;
  for (const row of bayRows) {
    for (let x = spec.x0 + 2; x <= spec.x1 - 2; x += 2) {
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
        const skin = skins[ci++ % skins.length];
        b.prop('car', x, row.z0, 1, 2, {
          rot: row.rot,
          look: 'car_kit',
          ...(skin !== 'default' ? { skin } : {}),
        });
      }
    }
  }

  // Interior lamps down the central drive aisle
  const zMid = Math.floor((spec.z0 + spec.z1) / 2);
  for (let x = spec.x0 + 4; x <= spec.x1 - 4; x += 8) {
    if (!pillarX.has(x)) b.lamp(x, zMid);
  }

  b.level(saved);
  return { x0: spec.x0, z0: spec.z0, x1: spec.x1, z1: spec.z1, lv };
}
