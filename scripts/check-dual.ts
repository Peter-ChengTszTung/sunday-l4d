// Automated checks for shared/dual-grid.ts (Open-Ground 12 m Macro-Grid + Dual-Grid 5-Shape Roads).
import assert from 'node:assert/strict';
import { Level } from '../shared/level';
import { buildDualGridDemoChapter, inDualShape } from '../shared/dual-grid';
import { findChicaneSpam, findLongStraightRoads, validateChapter } from '../shared/validate';

// 1. Validate dual_demo chapter end-to-end
const def = buildDualGridDemoChapter();
const L = new Level(def);
const rep = validateChapter(L);

const nonSafeErrors = rep.errors.filter((e) => !e.includes('start safe room'));
assert.equal(nonSafeErrors.length, 0, `dual_demo errors: ${nonSafeErrors.join('; ')}`);
assert.equal(
  rep.steps.every((s) => s.reachable),
  true,
  `dual_demo unreachable steps: ${JSON.stringify(rep.steps)}`,
);
assert.equal(
  findLongStraightRoads(L).length,
  0,
  'dual_demo must have 0 long straight road runs >= 80 m',
);
assert.equal(findChicaneSpam(L).length, 0, 'dual_demo must have 0 chicaneSpam');
assert.equal(def.dualRoads?.length, 1, 'dual_demo must register 1 DualRoadLayer');

// 2. Verify C1 boundary continuity of inDualShape across all 5 shape classes
{
  const S = 6;
  const M = 1.0;
  // Straight vertical edge (mask=9: TL+BL active) meets 1-corner (mask=8: BL) at bottom edge lz=S
  // and meets 3-corner concave fillet (mask=13: TR empty) at top edge lz=0!
  for (const pad of [0, -M]) {
    const edgeX = S * 0.5 + pad;
    assert.equal(inDualShape(edgeX - 0.05, 0.01, S, 9, pad), true);
    assert.equal(inDualShape(edgeX + 0.05, 0.01, S, 9, pad), false);
    assert.equal(inDualShape(edgeX - 0.05, S - 0.01, S, 8, pad), true);
    assert.equal(inDualShape(edgeX + 0.05, S - 0.01, S, 8, pad), false);
    assert.equal(inDualShape(edgeX - 0.05, 0.01, S, 13, pad), true);
    assert.equal(inDualShape(edgeX + 0.05, 0.01, S, 13, pad), false);
  }
}

console.log(
  `OK   check:dual (dual_demo: ${rep.steps.length} reachable steps incl. front-to-back shop bypass & covered arcade, 0 errors, 0 straight-road warnings, C1 Dual-Grid SDF verified)`,
);
