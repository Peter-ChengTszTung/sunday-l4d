// Static linter for all composable PropBlueprints (client/src/blueprints/).
// Checks: schema/slot resolution, grounding, floating/disconnected parts, occluded glow screens,
// PROP_SIZE/PROP_TOP bounds, fill:'run' multi-tile tiling, triangle budget (incl. ink hulls),
// and cross-checks every blueprint usage across CHAPTERS, BUILDING_PREFABS, and ROOM_KITS.
// Usage: npm run check:blueprints
import { TILE } from '../shared/constants';
import { CHAPTERS, getLevel } from '../shared/chapters';
import { PROP_SIZE, PROP_TOP, type Prop } from '../shared/level';
import { BUILDING_PREFABS, BSKINS } from '../shared/prefabs';
import { ROOM_KITS } from '../shared/rooms';
import {
  BLUEPRINTS,
  PROP_BLUEPRINTS,
  SUB_KITS,
  evalBlueprint,
  type AABB,
  type EvalPart,
} from '../client/src/blueprints';

const MAX_TRIS = 1500; // includes ink-hull 2x doubling
const FLOAT_GAP = 0.06; // metres
const TOP_TOL = 0.45; // allow thin tabletop accessories (monitor, lamp, lightbar) slightly above PROP_TOP
const FOOT_TOL = 0.12; // metres

function boxesTouch(a: AABB, b: AABB, pad: number): boolean {
  return (
    a.min[0] - pad <= b.max[0] &&
    a.max[0] + pad >= b.min[0] &&
    a.min[1] - pad <= b.max[1] &&
    a.max[1] + pad >= b.min[1] &&
    a.min[2] - pad <= b.max[2] &&
    a.max[2] + pad >= b.min[2]
  );
}

function strictlyInside(inner: AABB, outer: AABB): boolean {
  const eps = 1e-4;
  return (
    inner.min[0] >= outer.min[0] + eps &&
    inner.max[0] <= outer.max[0] - eps &&
    inner.min[1] >= outer.min[1] + eps &&
    inner.max[1] <= outer.max[1] - eps &&
    inner.min[2] >= outer.min[2] + eps &&
    inner.max[2] <= outer.max[2] - eps
  );
}

/** Returns indices of solid parts disconnected from the grounded component. */
function findFloating(parts: EvalPart[]): number[] {
  const solids = parts.map((p, i) => ({ p, i })).filter(({ p }) => p.solid);
  if (solids.length <= 1) return [];
  const visited = new Set<number>();
  const queue: number[] = [];
  for (let k = 0; k < solids.length; k++) {
    if (solids[k].p.aabb.min[1] <= FLOAT_GAP) {
      visited.add(k);
      queue.push(k);
    }
  }
  while (queue.length) {
    const cur = queue.pop()!;
    for (let k = 0; k < solids.length; k++) {
      if (visited.has(k)) continue;
      if (boxesTouch(solids[cur].p.aabb, solids[k].p.aabb, FLOAT_GAP)) {
        visited.add(k);
        queue.push(k);
      }
    }
  }
  const floating: number[] = [];
  for (let k = 0; k < solids.length; k++) {
    if (!visited.has(k)) floating.push(solids[k].i);
  }
  return floating;
}

/** Detect any axis-aligned glow part buried strictly inside an axis-aligned opaque box part. */
function findOccludedGlows(parts: EvalPart[]): number[] {
  const isAxisAligned = (p: EvalPart) =>
    Math.abs(p.rot[0]) + Math.abs(p.rot[1]) + Math.abs(p.rot[2]) < 1e-4;
  const occluded: number[] = [];
  for (let i = 0; i < parts.length; i++) {
    const g = parts[i];
    if (g.kind !== 'glow') continue;
    for (let j = 0; j < parts.length; j++) {
      if (i === j) continue;
      const o = parts[j];
      if (o.kind !== 'box' || !isAxisAligned(o)) continue;
      if (strictlyInside(g.aabb, o.aabb)) {
        occluded.push(i);
        break;
      }
    }
  }
  return occluded;
}

let failures = 0;
let checked = 0;

// 0. Duplicate ID check across PROP_BLUEPRINTS and SUB_KITS
const seenIds = new Set<string>();
for (const bp of [...SUB_KITS, ...PROP_BLUEPRINTS]) {
  if (seenIds.has(bp.id)) {
    failures++;
    console.error(`FAIL duplicate blueprint/sub-kit id '${bp.id}'`);
  }
  seenIds.add(bp.id);
}

// 1. Validate SUB_KITS directly
for (const kit of SUB_KITS) {
  const res = evalBlueprint(kit);
  const issues: string[] = [...res.errors];
  if (res.parts.length === 0) issues.push('emits zero parts');
  const occ = findOccludedGlows(res.parts);
  if (occ.length) issues.push(`occluded glow part(s) inside solid box at [${occ.join(', ')}]`);
  if (res.aabb.min[1] < -0.05 || res.aabb.min[1] > FLOAT_GAP) {
    issues.push(`sub-kit not grounded at y=0 (minY=${res.aabb.min[1].toFixed(3)} m)`);
  }
  if (issues.length) {
    failures++;
    console.error(`FAIL sub-kit ${kit.id}:`);
    for (const msg of issues) console.error(`  - ${msg}`);
  }
}

// 2. Validate every PropBlueprint x PropType x Skin variant
for (const bp of BLUEPRINTS.values()) {
  const skinNames = ['default', ...Object.keys(bp.skins ?? {})];
  for (const propType of bp.types) {
    const sz = PROP_SIZE[propType];
    const minLen = (sz.min ?? sz.len) * TILE;
    const wid = sz.wid * TILE;
    const top = PROP_TOP[propType];

    for (const skinName of skinNames) {
      checked++;
      const res = evalBlueprint(bp, {
        skin: skinName === 'default' ? undefined : skinName,
        propType,
        propLen: minLen,
      });
      const tag = `${bp.id}[${propType}:${skinName}]`;
      const issues: string[] = [...res.errors];

      if (res.parts.length === 0) issues.push('emits zero parts');
      if (res.tris > MAX_TRIS) issues.push(`triangle budget exceeded: ${res.tris} > ${MAX_TRIS}`);

      // Grounding check
      if (res.aabb.min[1] > FLOAT_GAP) {
        issues.push(`not grounded: minY=${res.aabb.min[1].toFixed(2)} m`);
      }
      if (res.aabb.min[1] < -0.05) {
        issues.push(`sinks below floor: minY=${res.aabb.min[1].toFixed(2)} m`);
      }

      // Disconnected / floating parts
      const floating = findFloating(res.parts);
      if (floating.length > 0) {
        issues.push(
          `${floating.length} floating/disconnected part(s) at indices [${floating.join(', ')}]`,
        );
      }

      // Occluded glow check
      const occ = findOccludedGlows(res.parts);
      if (occ.length > 0) {
        issues.push(`occluded glow part(s) inside solid box at indices [${occ.join(', ')}]`);
      }

      // Footprint & axis-alignment check
      const spanX = res.aabb.max[0] - res.aabb.min[0];
      const spanZ = res.aabb.max[2] - res.aabb.min[2];
      const bigSpan = Math.max(spanX, spanZ);
      const smallSpan = Math.min(spanX, spanZ);
      const maxAllowBig = Math.max(minLen, wid) + FOOT_TOL;
      const maxAllowSmall = Math.min(minLen, wid) + FOOT_TOL;
      if (bigSpan > maxAllowBig || smallSpan > maxAllowSmall) {
        issues.push(
          `footprint ${spanX.toFixed(2)}x${spanZ.toFixed(2)} m exceeds ${propType} min box ${minLen}x${wid} m`,
        );
      }
      if (bp.faceOpen && minLen > wid && spanZ > spanX + 0.1) {
        issues.push(
          `faceOpen blueprint long axis should be local X (got ${spanX.toFixed(2)}x${spanZ.toFixed(2)})`,
        );
      }

      // Height check vs PROP_TOP
      if (!bp.tallDetail && top !== undefined && res.aabb.max[1] > top + TOP_TOL) {
        issues.push(
          `height ${res.aabb.max[1].toFixed(2)} m exceeds PROP_TOP.${propType} (${top} m + ${TOP_TOL} m tol)`,
        );
      }

      // Multi-tile fill:'run' tiling check (4 m and 6 m runs)
      if (sz.fill === 'run' && bp.tileStep) {
        for (const runLen of [4, 6]) {
          const runRes = evalBlueprint(bp, {
            skin: skinName === 'default' ? undefined : skinName,
            propType,
            propLen: runLen,
          });
          const runSpan = bp.faceOpen
            ? runRes.aabb.max[0] - runRes.aabb.min[0]
            : runRes.aabb.max[2] - runRes.aabb.min[2];
          if (runSpan < runLen * 0.8 || runSpan > runLen + FOOT_TOL) {
            issues.push(
              `fill:'run' at ${runLen} m renders ${runSpan.toFixed(2)} m (expected 80..100% of footprint)`,
            );
          }
        }
      }

      if (issues.length) {
        failures++;
        console.error(`FAIL ${tag}:`);
        for (const msg of issues) console.error(`  - ${msg}`);
      } else {
        console.log(
          `OK   ${tag} (${res.parts.length} parts, ${res.tris} tris, ${spanX.toFixed(2)}x${res.aabb.max[1].toFixed(2)}x${spanZ.toFixed(2)} m)`,
        );
      }
    }
  }
}

// 3. Cross-check blueprint prop usages across CHAPTERS, BUILDING_PREFABS, and ROOM_KITS
const checkUsage = (src: string, p: Pick<Prop, 'type' | 'w' | 'd' | 'look' | 'skin' | 'color'>) => {
  if (!p.look) return;
  const bp = BLUEPRINTS.get(p.look);
  if (!bp) return;
  if (!bp.types.includes(p.type)) {
    failures++;
    console.error(`FAIL ${src}: blueprint '${bp.id}' does not support prop type '${p.type}'`);
    return;
  }
  const len = Math.max(p.w, p.d) * TILE;
  const wid = Math.min(p.w, p.d) * TILE;
  const res = evalBlueprint(bp, { skin: p.skin, color: p.color, propType: p.type, propLen: len });
  for (const err of res.errors) {
    failures++;
    console.error(`FAIL ${src}: ${err}`);
  }
  if (p.skin && typeof p.skin === 'object') {
    for (const k of Object.keys(p.skin)) {
      if (!(k in bp.slots)) {
        failures++;
        console.error(`FAIL ${src}: inline skin slot '${k}' does not exist on '${bp.id}'`);
      }
    }
  }
  const spanX = res.aabb.max[0] - res.aabb.min[0];
  const spanZ = res.aabb.max[2] - res.aabb.min[2];
  if (Math.max(spanX, spanZ) > len + FOOT_TOL || Math.min(spanX, spanZ) > wid + FOOT_TOL) {
    failures++;
    console.error(
      `FAIL ${src}: visual ${spanX.toFixed(2)}x${spanZ.toFixed(2)} m overhangs ${p.w}x${p.d} (${len}x${wid} m)`,
    );
  }
  if (PROP_SIZE[p.type].fill === 'run' && len > 2 && Math.max(spanX, spanZ) < len * 0.75) {
    failures++;
    console.error(
      `FAIL ${src}: fill:'run' ${p.w}x${p.d} (${len} m) only renders ${Math.max(spanX, spanZ).toFixed(2)} m`,
    );
  }
};

for (let i = 0; i < CHAPTERS.length; i++) {
  const L = getLevel(i);
  for (const p of L.def.props) {
    checkUsage(`${L.def.id}@(${p.x},${p.z},lv${p.lv ?? 0})`, p);
  }
}

for (const prefab of BUILDING_PREFABS) {
  const skinIds = prefab.skins?.length ? prefab.skins : [prefab.defaultSkin];
  for (const sid of skinIds) {
    const sk = BSKINS.get(sid);
    for (const p of prefab.props ?? []) {
      const skinVal = (p.role ? sk?.propSkins?.[p.role] : undefined) ?? p.skin;
      checkUsage(`prefab:${prefab.id}[${sid}]@(${p.x},${p.z})`, { ...p, skin: skinVal });
    }
  }
}

for (const [kid, kit] of ROOM_KITS) {
  for (const rule of kit.rules) {
    checkUsage(`room:${kid}/${rule.kind}`, rule.prop);
  }
}

console.log(
  `\nChecked ${checked} blueprint variants across ${BLUEPRINTS.size} blueprints + chapter/prefab/room usages: ${failures} failure(s).`,
);
if (failures > 0) process.exit(1);
