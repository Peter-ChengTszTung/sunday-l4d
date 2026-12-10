// Static linter for all composable PropBlueprints (client/src/blueprints/).
// Checks: schema/slot resolution, grounding, floating/disconnected parts, PROP_SIZE/PROP_TOP bounds, and triangle budget.
// Usage: npm run check:blueprints
import { TILE } from '../shared/constants';
import { PROP_SIZE, PROP_TOP } from '../shared/level';
import { BLUEPRINTS, evalBlueprint, type AABB, type EvalPart } from '../client/src/blueprints';

const MAX_TRIS = 1200;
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

let failures = 0;
let checked = 0;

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

      // Footprint check (local X/Z vs max(minLen, wid) / min(minLen, wid))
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

      // Height check vs PROP_TOP (waived for thin vertical poles/signs marked tallDetail)
      if (!bp.tallDetail && top !== undefined && res.aabb.max[1] > top + TOP_TOL) {
        issues.push(
          `height ${res.aabb.max[1].toFixed(2)} m exceeds PROP_TOP.${propType} (${top} m + ${TOP_TOL} m tol)`,
        );
      }

      if (issues.length) {
        failures++;
        console.error(`FAIL ${tag}:`);
        for (const msg of issues) console.error(`  - ${msg}`);
      } else {
        console.log(
          `OK   ${tag} (${res.parts.length} parts, ${res.tris} tris, ${(res.aabb.max[0] - res.aabb.min[0]).toFixed(2)}x${res.aabb.max[1].toFixed(2)}x${(res.aabb.max[2] - res.aabb.min[2]).toFixed(2)} m)`,
        );
      }
    }
  }
}

console.log(
  `\nChecked ${checked} blueprint variants across ${BLUEPRINTS.size} blueprints: ${failures} failure(s).`,
);
if (failures > 0) process.exit(1);
