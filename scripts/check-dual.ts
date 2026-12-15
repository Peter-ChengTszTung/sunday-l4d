// Automated checks for shared/dual-grid.ts + all 7 cross-chapter Dual-Grid / PolyBuilding integrations:
//   - Tiers 1–3 buildings (45° chamfer, concentric round corner tower, hybrid convex/L polygon parcel)
//   - PolyBuilding PVS occlusion (cull.ts) & zero pop-in
//   - Dressing overlap exclusion (nearPolyBuilding) & lightbox/waysign PolyBuilding wall support
//   - Dual-Grid water/indoor/lv1 paint clipping & reserved landmark '_' slots
//   - Escort vehicle clearance against PolyBuilding curved corners + smooth dualTrack() sampler
//   - Multi-biome (F.DIRT, borderWall: null, plain: true, lit: 0) & scoped lv >= 1 Dual-Grid viaducts
import assert from 'node:assert/strict';
import { TILE, STOREY } from '../shared/constants';
import { ALL_OPEN, BEVEL, F, Level, LevelBuilder, WALL, pointInPoly } from '../shared/level';
import {
  buildDualGridDemoChapter,
  buildRoundCornerPoly,
  buildStreetHuggingParcel,
  compileDualCity,
  dualTrack,
  inDualShape,
} from '../shared/dual-grid';
import { findChicaneSpam, findLongStraightRoads, validateChapter } from '../shared/validate';

// 1. Validate dual_demo chapter end-to-end (incl. wall-mounted waysign on PolyBuilding, '~' water canal, curved trail)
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
// Water canal cells ('~') at (r=7..10, c=15..16) must stay F.WATER even when adjacent to Dual-Grid roads!
assert.equal(
  L.floorAt(99 * TILE, 0, 50 * TILE),
  F.WATER,
  'Water canal abutting Dual-Grid road must remain F.WATER',
);

// 2. Verify Tier 1 (Auto 45° Chamfer) restores generous corner sidewalk clearance (no 0 m corner pinch!)
{
  assert.equal(
    L.solidAt(53, 23, ALL_OPEN, 0),
    false,
    'Tier 1 chamfered tip tile must be open sidewalk',
  );
  assert.equal(L.bevelAt(52, 23, 0), BEVEL.SE, 'Tier 1 west chamfer neighbor must be BEVEL.SE');
  assert.equal(L.bevelAt(53, 22, 0), BEVEL.SE, 'Tier 1 north chamfer neighbor must be BEVEL.SE');
  assert.equal(
    L.boxBlocked(53.5 * TILE, 0, 23.5 * TILE, 0.6, ALL_OPEN),
    false,
    'Brute must pass freely across the Tier 1 chamfered corner sidewalk',
  );
}

// 3. Verify Tier 2 (Concentric Round Corner Tower): exact arc clearance, smooth sliding, LOS & wall/proximity queries
{
  const heroTower = def.polyBuildings?.find((p) => p.tag === 'tier2_round_3_9');
  assert.ok(heroTower, 'dual_demo must contain hero Tier 2 round tower at (r=3, c=9..10)');
  assert.equal(
    heroTower.roofKind,
    'turret',
    'hero Tier 2 round tower must have conical turret roofs',
  );
  assert.ok(
    (heroTower.turrets?.length ?? 0) >= 2,
    '2-corner round tower must place twin corner turrets',
  );
  assert.ok(
    (heroTower.awnings?.length ?? 0) >= 2,
    'hero Tier 2 round tower must have curved awnings',
  );

  const arcCx = 69 * TILE;
  const arcCz = 27 * TILE;
  const ux = Math.SQRT1_2;
  const uz = -Math.SQRT1_2;

  const swX = arcCx + ux * 7.0;
  const swZ = arcCz + uz * 7.0;
  assert.equal(
    L.boxBlocked(swX, 0, swZ, 0.6, ALL_OPEN),
    false,
    'Curved sidewalk midpoint (r=7.0 m) around Tier 2 tower must be clear for a Brute',
  );
  assert.equal(
    L.nearPolyBuilding(swX, 0, swZ, 0.5),
    false,
    'nearPolyBuilding must be false out on the curved sidewalk midpoint',
  );
  assert.equal(
    L.nearPolyBuilding(arcCx + ux * 6.2, 0, arcCz + uz * 6.2, 0.55),
    true,
    'nearPolyBuilding must detect tiles encroaching on curved PolyBuilding wall (protects dressing.ts!)',
  );
  assert.equal(
    L.hasPolyAt(arcCx + ux * 4.0, 1.5, arcCz + uz * 4.0),
    true,
    'hasPolyAt must detect solid PolyBuilding volume for waysigns & lightboxMount',
  );
  assert.equal(
    L.boxBlocked(arcCx + ux * 4.0, 0, arcCz + uz * 4.0, 0.4, ALL_OPEN),
    true,
    'Interior of Tier 2 round tower must block movement',
  );

  // Smooth sliding along curved arc wall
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

  // Exact 3D LOS / bullet blocking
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

// 5. Verify cross-chapter authoring: reserved '_' landmark slots, scoped lv1 Dual-Grid, plain/lit, escort dualTrack()
{
  const b = new LevelBuilder(72, 60, 2);
  // Lv 0: industrial biome (F.DIRT + plain + lit:0 + reserved '_' custom safe room + curved Dual-Grid escort route)
  const lv0 = compileDualCity(b, {
    id: 'cross_ch_lv0',
    cellSize: 6,
    ox: 6,
    oz: 6,
    lv: 0,
    groundFloor: F.DIRT,
    borderWall: WALL.FENCE,
    lit: 0,
    plain: true,
    grid: `
      GGGGGGGGGG
      G_..RRR..G
      G_..RBR..G
      G.......~G
      G##.###.~G
      GGGGGGGGGG
    `,
  });
  assert.equal(lv0.reserved.length, 2, 'reserved "_" cells must be reported untouched');

  // Stamp bespoke safe room directly into reserved '_' cells (r=1..2, c=1)!
  const sr0 = lv0.cellRect(1, 1);
  const sr1 = lv0.cellRect(2, 1);
  b.carve(sr0.x0, sr0.z0, sr1.x1, sr1.z1, F.SAFE);

  // Scoped lv1 Dual-Grid viaduct (fillBackground: false, borderWall: null) must NOT wipe lv0 or build hedges in the sky!
  const lv1 = compileDualCity(b, {
    id: 'cross_ch_lv1',
    cellSize: 6,
    ox: 6,
    oz: 6,
    lv: 1,
    fillBackground: false,
    borderWall: null,
    grid: `
      __________
      __________
      __________
      ___....___
      __________
      __________
    `,
  });
  assert.equal(lv1.layer.lv, 1);
  // Check that lv1 untouched cells remain open sky (F.NONE + air), NOT overwritten with grass/walls
  assert.equal(
    b.floor[1 * b.W * b.H + 8 * b.W + 8],
    F.NONE,
    'Scoped lv1 Dual-Grid must leave untouched cells as F.NONE sky',
  );

  // Smooth curved escort vehicle track via dualTrack() wrapping around the Tier 2 round tower!
  const pts = lv0.track(
    [
      [1, 2],
      [3, 2],
      [3, 7],
      [1, 7],
    ],
    { arcSteps: 4 },
  );
  assert.ok(pts.length >= 12, 'dualTrack must emit smooth arc samples around 90° turns');
  b.level(0);
  const bus = b.vehicle(['bus'], pts);
  b.start([lv0.cellCenter(1, 1)]);
  b.escort(bus, pts.length - 1, { objective: 'Escort bus cleanly along curved Dual-Grid road' });

  const chDef = b.done({
    id: 'cross_ch_test',
    title: 'Cross-Chapter Test',
    subtitle: 'Escort + Reserved + lv1',
    intro: 'test',
  });
  assert.equal(chDef.polyBuildings?.[0]?.lit, 0, 'lit:0 must propagate to PolyBuildings');
  assert.equal(chDef.polyBuildings?.[0]?.plain, true, 'plain:true must propagate to PolyBuildings');
  const Lc = new Level(chDef);
  const repC = validateChapter(Lc);
  const nonSafeC = repC.errors.filter((e) => !e.includes('start safe room'));
  assert.equal(
    nonSafeC.length,
    0,
    `Cross-chapter escort + reserved + lv1 errors: ${nonSafeC.join('; ')}`,
  );

  // Negative check: escort track deliberately aimed straight across a PolyBuilding curved corner MUST be caught!
  const bBad = new LevelBuilder(72, 60, 1);
  const lvBad = compileDualCity(bBad, {
    id: 'bad_escort',
    cellSize: 6,
    ox: 6,
    oz: 6,
    grid: `
      GGGGGG
      G..R.G
      G....G
      GGGGGG
    `,
  });
  bBad.carve(
    lvBad.cellRect(1, 1).x0,
    lvBad.cellRect(1, 1).z0,
    lvBad.cellRect(1, 1).x1,
    lvBad.cellRect(1, 1).z1,
    F.SAFE,
  );
  // Aim right through the curved corner of 'R' at (r=1, c=3 -> tiles [24..29] x [12..17])!
  const badBus = bBad.vehicle(
    ['bus'],
    [
      [15, 15],
      [25, 17.5],
      [33, 21],
    ],
  );
  bBad.start([[15, 15]]);
  bBad.escort(badBus, 2, { objective: 'Clip PolyBuilding' });
  const repBad = validateChapter(
    new Level(bBad.done({ id: 'bad', title: 'bad', subtitle: 'bad', intro: 'bad' })),
  );
  assert.ok(
    repBad.errors.some((e) => e.includes("vehicle's lane is blocked")),
    `Escort validator must reject vehicle track clipping a PolyBuilding corner (got: ${repBad.errors.join('; ')})`,
  );
}

// 6. Verify PolyBuilding PVS occlusion headlessly (cull.ts must hide geometry behind solid Tier 2/3 PolyBuildings!)
{
  await import('./headless');
  // Preserve the original static-part checks against Classic's baked props.
  const { buildWorld } = await import('../client/src/classic/world');
  const world = buildWorld(L);
  // Stand in front of the hero Tier 2 round tower at street level (y=1.6) — PVS must actively hide occluded parts!
  world.cull.update(152, 1.6, 41.8);
  const stats = world.culled();
  assert.ok(
    stats.shownParts < stats.parts,
    `PVS must cull hidden parts on dual_demo (visible ${stats.shownParts}/${stats.parts})`,
  );
  // A/B PVS occlusion proof: identical 2-storey yard WITH vs WITHOUT a PolyBuilding divider wall.
  // Without PolyBuilding: 100% of ground/prop parts visible. With PolyBuilding: East-side parts behind it are culled!
  const makeYard = (withPoly: boolean) => {
    const by = new LevelBuilder(60, 40, 2);
    by.walls(0, 0, 59, 39, WALL.HEDGE, 8.4);
    by.carve(2, 2, 57, 37, F.SIDEWALK);
    // Place props on the East half (behind the divider) so there are clear storey-0 parts to occlude
    for (let z = 6; z <= 32; z += 6) by.prop('crate', 46, z, 2, 2);
    if (withPoly) {
      by.polyBuilding({
        points: [
          [24, 1],
          [32, 1],
          [32, 39],
          [24, 39],
        ],
        height: 8.4,
        color: 0xd8cce2,
        tag: 'pvs_wall',
      });
    }
    by.start([[10, 20]]);
    by.reach({ x0: 12, z0: 18, x1: 14, z1: 22 }, { objective: 'Test PVS' });
    return new Level(
      by.done({
        id: withPoly ? 'pvs_poly_with' : 'pvs_poly_open',
        title: 'PVS',
        subtitle: 'PVS',
        intro: 'PVS',
      }),
    );
  };
  const wOpen = buildWorld(makeYard(false));
  wOpen.cull.update(10 * TILE, 1.6, 20 * TILE);
  const sOpen = wOpen.culled();
  const wOcc = buildWorld(makeYard(true));
  wOcc.cull.update(10 * TILE, 1.6, 20 * TILE);
  const sOcc = wOcc.culled();
  assert.equal(
    sOpen.shownParts,
    sOpen.parts,
    `Open yard without divider should see all parts (${sOpen.shownParts}/${sOpen.parts})`,
  );
  assert.ok(
    sOcc.parts - sOcc.shownParts >= 15,
    `PolyBuilding divider must occlude parts behind it (hidden ${sOcc.parts - sOcc.shownParts}, visible ${sOcc.shownParts}/${sOcc.parts})`,
  );
  world.dispose();
  wOpen.dispose();
  wOcc.dispose();

  // Realism streams the five 2×2 stacks separately from the static meshes.
  // A triangle batch count alone cannot tell whether the PVS hid a crate.
  // Check every tile of every stack, once per placement (both LODs share it).
  const { buildWorld: realistic } = await import('../client/src/world');
  const demo = realistic(L);
  demo.update(0, 0.016, 152, 1.6, 41.8);
  assert(demo.culled().shownParts < demo.culled().parts, 'Realism tower must occlude scenery');
  demo.dispose();
  const expected = new Set<string>();
  for (let z = 6; z <= 32; z += 6)
    for (const x of [46, 47])
      for (const row of [z, z + 1]) expected.add(`${(x + 0.5) * TILE},${(row + 0.5) * TILE}`);
  for (const divider of [false, true]) {
    const yard = realistic(makeYard(divider));
    yard.update(0, 0.016, 10 * TILE, 1.6, 20 * TILE);
    const { shownParts, parts } = yard.culled();
    const hidden = new Set<string>();
    for (const { key, row } of yard.debugHiddenStock())
      if (key.startsWith('form/cargo-')) hidden.add(`${row[12]},${row[14]}`);
    assert.deepEqual(
      hidden,
      divider ? expected : new Set(),
      'Divider must hide all and only the far cargo',
    );
    if (divider) {
      assert(shownParts < parts, 'Realism divider must also occlude static scenery');
      assert(parts - shownParts + hidden.size >= 15);
    } else {
      assert.equal(shownParts, parts);
      const { near, far, total } = yard.stockStats();
      assert.equal(near + far, total, 'Open yard must show all instanced props');
    }
    yard.dispose();
  }
}

// 7. Unit check standalone builders + C1 Dual-Grid SDF continuity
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

// Verify standalone dualTrack export works directly on a layer spec
{
  const t = dualTrack(
    { ox: 6, oz: 6, cellSize: 6 },
    [
      [0, 0],
      [0, 2],
      [2, 2],
    ],
    { arcSteps: 4, laneOffset: 1.0 },
  );
  assert.ok(t.length >= 6);
}

console.log(
  `OK   check:dual (all 7 cross-chapter checks passed: ${rep.steps.length} reachable steps, PVS occlusion, dressing guard, waysign+escort validation, water/lv1 clipping, reserved slots, dualTrack)`,
);
