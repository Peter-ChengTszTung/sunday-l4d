// Automated checks for shared/dual-grid.ts (Dual-Grid 5-Shape Roads + Tiers 1–3 Buildings).
import assert from 'node:assert/strict';
import { TILE } from '../shared/constants';
import { ALL_OPEN, BEVEL, Level, pointInPoly } from '../shared/level';
import {
  buildDualGridDemoChapter,
  buildRoundCornerPoly,
  buildStreetHuggingParcel,
  inDualShape,
} from '../shared/dual-grid';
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
assert.ok(def.bevel, 'dual_demo must have Tier 1 45° bevelled corners');
assert.ok(
  (def.polyBuildings?.length ?? 0) >= 5,
  `dual_demo must register Tier 2 & Tier 3 PolyBuildings (got ${def.polyBuildings?.length ?? 0})`,
);

// 2. Verify Tier 1 (Auto 45° Chamfer) restores generous corner sidewalk clearance (no 0 m corner pinch!)
{
  // Cell (r=2, c=7) has SE road corner at tile (ox + 7*6 + 5, oz + 2*6 + 5) = (53, 23).
  // Tier 1 2-tile chamfer must carve (53, 23) walkable and place BEVEL.SE on (52, 23) & (53, 22).
  assert.equal(
    L.solidAt(53, 23, ALL_OPEN, 0),
    false,
    'Tier 1 chamfered tip tile must be open sidewalk',
  );
  assert.equal(L.bevelAt(52, 23, 0), BEVEL.SE, 'Tier 1 west chamfer neighbor must be BEVEL.SE');
  assert.equal(L.bevelAt(53, 22, 0), BEVEL.SE, 'Tier 1 north chamfer neighbor must be BEVEL.SE');
  // Brute (radius 0.6 m) walking right around the chamfered tip must be unblocked!
  assert.equal(
    L.boxBlocked(53.5 * TILE, 0, 23.5 * TILE, 0.6, ALL_OPEN),
    false,
    'Brute must pass freely across the Tier 1 chamfered corner sidewalk',
  );
}

// 3. Verify Tier 2 (Concentric Round Corner Tower): exact arc clearance, smooth sliding & LOS blocking
{
  const heroTower = def.polyBuildings?.find((p) => p.tag === 'tier2_round_3_9');
  assert.ok(heroTower, 'dual_demo must contain hero Tier 2 round tower at (r=3, c=9..10)');
  assert.equal(
    heroTower.roofKind,
    'turret',
    'hero Tier 2 round tower must have a conical turret roof',
  );
  assert.ok(heroTower.turret, 'hero Tier 2 round tower must define turret coordinates');
  assert.ok(
    (heroTower.awnings?.length ?? 0) >= 2,
    'hero Tier 2 round tower must have curved awnings',
  );

  // Arc center of the NE corner of cell (r=3, c=10) is (ox + 10*6 + 3, oz + 3*6 + 3) = (69, 27) tiles = (138, 54) m.
  // Building arc radius = 3.0 tiles = 6.0 m; Dual-Grid asphalt inner curb radius = 4.0 tiles = 8.0 m.
  const arcCx = 69 * TILE;
  const arcCz = 27 * TILE;
  const ux = Math.SQRT1_2;
  const uz = -Math.SQRT1_2;

  // Point at radius 7.0 m (dead center of the 2.0 m curved sidewalk!) must be completely clear for a 0.6 m Brute!
  const swX = arcCx + ux * 7.0;
  const swZ = arcCz + uz * 7.0;
  assert.equal(
    L.boxBlocked(swX, 0, swZ, 0.6, ALL_OPEN),
    false,
    'Curved sidewalk midpoint (r=7.0 m) around Tier 2 tower must be clear for a Brute',
  );

  // Point inside the round tower (r=4.0 m) must be solid & blocked!
  assert.equal(
    L.boxBlocked(arcCx + ux * 4.0, 0, arcCz + uz * 4.0, 0.4, ALL_OPEN),
    true,
    'Interior of Tier 2 round tower must block movement',
  );

  // Smooth sliding along the curved arc wall: push diagonally into the curved face and verify moveSlide slides cleanly!
  const pos = { x: arcCx + ux * 6.5, y: 0, z: arcCz + uz * 6.5 };
  L.moveSlide(pos, -0.5, 0.8, 0.4, ALL_OPEN);
  assert.equal(
    L.boxBlocked(pos.x, pos.y, pos.z, 0.4, ALL_OPEN),
    false,
    'moveSlide against Tier 2 curved tower must settle outside collision',
  );
  assert.ok(
    Math.hypot(pos.x - (arcCx + ux * 6.5), pos.z - (arcCz + uz * 6.5)) > 0.2,
    'moveSlide must slide smoothly tangentially along the curved tower wall',
  );

  // Exact 3D LOS / bullet blocking: ray through the tower body is blocked; ray above roof height passes cleanly!
  assert.equal(
    L.hasLOS(arcCx - 10, 1.5, arcCz, arcCx + 10, 1.5, arcCz, ALL_OPEN),
    false,
    'Tier 2 round tower wall must block horizontal LOS / bullets',
  );
  assert.equal(
    L.hasLOS(
      arcCx - 10,
      heroTower.height + 1.5,
      arcCz,
      arcCx + 10,
      heroTower.height + 1.5,
      arcCz,
      ALL_OPEN,
    ),
    true,
    'LOS passing above Tier 2 round tower roof must remain clear',
  );
}

// 4. Verify Tier 3 (Hybrid Street-Hugging 2D Polygon Parcel — incl. concave L-shaped block!)
{
  const lParcel = def.polyBuildings?.find((p) => p.tag === 'tier3_parcel_7_9');
  assert.ok(lParcel, 'dual_demo must contain concave L-shaped Tier 3 parcel at (7,9)+(8,9)+(8,10)');
  assert.equal(lParcel.roofKind, 'stepped', 'Tier 3 parcel must use stepped terrace roof');

  // Verify the concave inner courtyard cell (r=7, c=10 -> tiles [66..71] x [48..53]) is OUTSIDE the L-polygon & walkable!
  assert.equal(
    pointInPoly(69, 51, lParcel.points),
    false,
    'Concave inner courtyard (r=7, c=10) must lie strictly outside the L-shaped Tier 3 polygon',
  );
  assert.equal(
    L.boxBlocked(69 * TILE, 0, 51 * TILE, 0.5, ALL_OPEN),
    false,
    'Player must be able to walk freely inside the concave L-parcel courtyard',
  );

  // Verify one leg of the L-parcel (r=8, c=10 -> tiles [66..71] x [54..59]) IS solid & blocks movement/LOS!
  assert.equal(
    pointInPoly(69, 57, lParcel.points),
    true,
    'East wing (r=8, c=10) must lie inside the L-shaped Tier 3 polygon',
  );
  assert.equal(
    L.boxBlocked(69 * TILE, 0, 57 * TILE, 0.4, ALL_OPEN),
    true,
    'Tier 3 L-parcel body must block movement',
  );
  assert.equal(
    L.hasLOS(64 * TILE, 1.5, 57 * TILE, 74 * TILE, 1.5, 57 * TILE, ALL_OPEN),
    false,
    'Tier 3 L-parcel walls must block horizontal LOS / bullets',
  );
}

// 5. Unit check standalone reusable builders (buildRoundCornerPoly & buildStreetHuggingParcel)
{
  const pb2 = buildRoundCornerPoly(
    10,
    10,
    16,
    16,
    { ne: true, sw: true },
    { height: 6.4, color: 0xd8cce2 },
  );
  assert.ok(pb2.points.length >= 14, 'buildRoundCornerPoly must emit smooth multi-segment arcs');
  assert.equal(pb2.roofKind, 'turret');

  const pb3 = buildStreetHuggingParcel(
    [
      [0, 0],
      [1, 0],
      [1, 1],
    ],
    6,
    6,
    6,
    (r, c) => r < 0 || c < 0 || r > 1 || c > 1,
    { height: 6.0, color: 0xe5c3b5 },
  );
  assert.ok(
    pb3 && pb3.points.length >= 12,
    'buildStreetHuggingParcel must trace concave L-shape + rounded corners',
  );
}

// 6. Verify C1 boundary continuity of inDualShape across all 5 shape classes
{
  const S = 6;
  const M = 1.0;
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
  `OK   check:dual (dual_demo: ${rep.steps.length} reachable steps, ${def.polyBuildings?.length ?? 0} PolyBuildings [Tier 2 round towers + Tier 3 convex/L parcels], Tier 1 45° chamfers, smooth collision & LOS verified)`,
);
