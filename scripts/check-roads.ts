// Static linter for the Road & Parking Builder (shared/roads.ts).
// Builds a synthetic city block covering 4-lane avenue, 2-lane street, highway (with guardrails + median),
// 3-tile alley (with traffic), 4-way & T signalized intersections, sidewalk:[0,0] road, lv=1 viaduct road,
// indoor & roof parking decks, and scans real chapters.
// Verifies 1-tile & Brute-width (2x2) passability, traffic-sign placement (never on asphalt or walls),
// zero prop overlaps, zero lamps inside barriers, valid crosswalks/markings, and validateChapter.
// Usage: npm run check:roads
import { STOREY, TILE } from '../shared/constants';
import { CHAPTERS, getLevel } from '../shared/chapters';
import { ALL_OPEN, BEVEL, F, Level, LevelBuilder, WALL } from '../shared/level';
import { MapLayout } from '../shared/layout';
import { findChicaneSpam, findLongStraightRoads, validateChapter } from '../shared/validate';

/** BFS over 2x2 walkable tile blocks on a single storey (guarantees >= 2-tile Brute-width corridor). */
function bruteReachable2x2(
  L: Level,
  sx: number,
  sz: number,
  tx: number,
  tz: number,
  lv = 0,
): boolean {
  const { W, H } = L;
  const okCell = (x: number, z: number) =>
    L.inBounds(x, z) && !L.solidAt(x, z, ALL_OPEN, lv) && L.def.floor[L.node(x, z, lv)] !== F.NONE;
  const ok2x2 = (x: number, z: number) =>
    okCell(x, z) && okCell(x + 1, z) && okCell(x, z + 1) && okCell(x + 1, z + 1);
  // Find nearest valid 2x2 seed containing (sx, sz)
  let startX = -1,
    startZ = -1;
  for (const [dx, dz] of [
    [0, 0],
    [-1, 0],
    [0, -1],
    [-1, -1],
  ]) {
    if (ok2x2(sx + dx, sz + dz)) {
      startX = sx + dx;
      startZ = sz + dz;
      break;
    }
  }
  if (startX < 0) return false;
  const seen = new Uint8Array(W * H);
  const q: number[] = [startZ * W + startX];
  seen[startZ * W + startX] = 1;
  while (q.length) {
    const cur = q.shift()!;
    const cx = cur % W;
    const cz = (cur - cx) / W;
    if (tx >= cx && tx <= cx + 1 && tz >= cz && tz <= cz + 1) return true;
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = cx + dx,
        nz = cz + dz;
      if (nx < 0 || nz < 0 || nx >= W - 1 || nz >= H - 1) continue;
      const ni = nz * W + nx;
      if (seen[ni] || !ok2x2(nx, nz)) continue;
      seen[ni] = 1;
      q.push(ni);
    }
  }
  return false;
}

const b = new LevelBuilder(96, 84, 2);
b.walls(0, 0, 95, 83, WALL.BUILDING, 8.4);
const lay = new MapLayout(b);

const ave = lay.road({
  id: 'main_ave',
  axis: 'z',
  from: 4,
  to: 75,
  at: 24,
  preset: 'avenue',
  median: 'barrier',
  crosswalks: [14, 52],
  traffic: { density: 0.45, dir: '-z' },
});
const cross = lay.road({
  id: 'cross_st',
  axis: 'x',
  from: 4,
  to: 82,
  at: 34,
  preset: 'street',
  crosswalks: [54],
  traffic: { density: 0.35, dir: '+x' },
});
lay.intersection(ave, cross, { crosswalks: true, signals: true, stopBars: true });

// Highway with guardrails + median barrier + T-intersection with cross_st
const hwy = lay.road({
  id: 'east_hwy',
  axis: 'z',
  from: 34,
  to: 78,
  at: 76,
  preset: 'highway',
  traffic: { density: 0.35 },
});
lay.intersection(hwy, cross, { crosswalks: true, signals: true, stopBars: true });

// Narrow 3-tile alley with traffic (kept < 80 m straight; verifies Brute 2-tile lane stays clear!)
lay.road({
  id: 'back_alley',
  axis: 'x',
  from: 4,
  to: 42,
  at: 64,
  preset: 'alley',
  traffic: { density: 0.55, seed: 9 },
});

// Sidewalk:[0,0] street intersecting main_ave (verifies corner signals never spawn inside solid walls!)
const bareSt = lay.road({
  id: 'bare_st',
  axis: 'x',
  from: 20,
  to: 52,
  at: 18,
  preset: 'street',
  sidewalk: [0, 0],
  lampsEvery: 0,
});
lay.intersection(ave, bareSt, { crosswalks: true, signals: true });

// Stamp a corner shop, indoor parking deck, and roof parking deck on lv 1
const shop = lay.stamp('corner_shop', {
  x: 40,
  z: 22,
  rot: 180,
  skin: 'diner',
  doors: { back: 'walled' },
  as: 'diner',
});
const deck = lay.parkingDeck({ id: 'garage', x0: 40, z0: 40, x1: 66, z1: 56, occupancy: 0.55 });
b.carve(48, 39, 51, 39, F.CONCRETE); // garage entrance off cross_st

// Upper-storey roof parking deck + viaduct road (lv = 1), connected via stairs so every tile is reachable
lay.road({
  id: 'viaduct',
  axis: 'x',
  from: 4,
  to: 39,
  at: 10,
  lv: 1,
  preset: 'street',
  sidewalk: [1, 1],
  lampsEvery: 12,
});
lay.parkingDeck({
  id: 'roof_deck',
  lv: 1,
  x0: 40,
  z0: 40,
  x1: 66,
  z1: 56,
  kind: 'roof',
  pillarEvery: 0,
  occupancy: 0.4,
});
b.level(1);
b.carve(40, 10, 43, 40, F.CONCRETE); // connect viaduct to roof deck on lv 1
b.level(0);
b.stairs(52, 46, 54, 47, '+x');

b.start([[24, 6]]);
b.reach(shop.rooms.main, { objective: 'Reach diner' });
b.gather(deck, { objective: 'Reach garage' });

const L = new Level(
  b.done({
    id: 'road_check',
    title: 'Road System Check',
    subtitle: 'Synthetic City Block',
    intro: 'Road linter harness',
  }),
);

const issues: string[] = [];

// 1. Reachability + Brute-width (2x2) passability across roads, highway, alley, and parking deck
const dist = L.distanceField([L.node(24, 6, 0)], ALL_OPEN);
for (const [label, tx, tz] of [
  ['ave south end', 24, 72],
  ['cross west end', 6, 34],
  ['cross east end', 80, 34],
  ['highway south end', 73, 74],
  ['alley west end', 6, 65],
  ['alley east end', 40, 65],
  ['diner interior', 45, 25],
  ['garage drive aisle', 54, 48],
] as const) {
  if (dist[L.node(tx, tz, 0)] >= 32767) issues.push(`'${label}' (${tx},${tz}) is unreachable`);
}
for (const [label, tx, tz] of [
  ['ave south end', 21, 72],
  ['cross east end', 80, 34],
  ['highway south end', 73, 74],
  ['alley east end', 40, 65],
  ['garage drive aisle', 54, 48],
] as const) {
  if (!bruteReachable2x2(L, 21, 6, tx, tz, 0)) {
    issues.push(`Brute (2x2) cannot reach '${label}' (${tx},${tz})`);
  }
}

// 2. Traffic signs/signals must stand on walkable sidewalk/concrete (never asphalt, walls, or water)
for (const p of L.def.props) {
  if (p.look !== 'traffic_sign_kit') continue;
  const f = L.def.floor[L.node(p.x, p.z, p.lv ?? 0)];
  if (f === F.ASPHALT || f === F.NONE || f === F.WATER) {
    issues.push(`traffic_sign_kit at (${p.x},${p.z},lv${p.lv ?? 0}) stands on invalid floor ${f}`);
  }
}

// 3. Zero overlapping props & zero street lamps inside props/guardrails
const propOcc = new Map<string, string>();
for (const p of L.def.props) {
  const plv = p.lv ?? 0;
  for (let pz = p.z; pz < p.z + p.d; pz++) {
    for (let px = p.x; px < p.x + p.w; px++) {
      const k = `${px},${pz},${plv}`;
      if (propOcc.has(k)) {
        issues.push(`overlapping props at (${px},${pz},lv${plv}): ${propOcc.get(k)} & ${p.type}`);
      }
      propOcc.set(k, p.type);
    }
  }
}
for (const lm of L.def.lamps) {
  const lx = Math.floor(lm.x / TILE);
  const lz = Math.floor(lm.z / TILE);
  const llv = Math.round((lm.y ?? 0) / STOREY);
  const k = `${lx},${lz},${llv}`;
  if (propOcc.has(k)) {
    issues.push(`lamp at (${lx},${lz},lv${llv}) impales prop '${propOcc.get(k)}'`);
  }
}

// 4. Every crosswalk/stopbar tile must be walkable flat asphalt/concrete; no parking bay on pillar
const pillars = new Set(
  L.def.props.filter((p) => p.type === 'pillar').map((p) => `${p.x},${p.z},${p.lv ?? 0}`),
);
for (const m of L.def.roadMarkings ?? []) {
  if (m.kind === 'crosswalk' || m.kind === 'stopbar') {
    for (let z = m.z0; z <= m.z1; z++)
      for (let x = m.x0; x <= m.x1; x++) {
        if (!L.inBounds(x, z)) {
          issues.push(`${m.kind} tile (${x},${z}) is out of bounds`);
          continue;
        }
        const f = L.def.floor[L.node(x, z, m.lv)];
        if (f !== F.ASPHALT && f !== F.CONCRETE)
          issues.push(
            `${m.kind} tile (${x},${z}) has floor ${f} (expected F.ASPHALT or F.CONCRETE)`,
          );
      }
  } else if (m.kind === 'parking_bay') {
    for (let z = m.z0; z <= m.z1; z++)
      for (let x = m.x0; x <= m.x1; x++)
        if (pillars.has(`${x},${z},${m.lv}`))
          issues.push(`parking_bay overlaps pillar at (${x},${z},lv${m.lv})`);
  }
}

// 5. Roof parking deck should not emit freestanding drive-aisle lampposts by default
const roofLamps = L.def.lamps.filter((lm) => {
  const lx = Math.floor(lm.x / TILE);
  const lz = Math.floor(lm.z / TILE);
  return Math.round((lm.y ?? 0) / STOREY) === 1 && lx >= 40 && lx <= 66 && lz >= 40 && lz <= 56;
});
if (roofLamps.length > 0) {
  issues.push(`roof parkingDeck emitted ${roofLamps.length} drive-aisle lamppost(s) by default`);
}

// 6. Hard structural checks from validateChapter (errors + non-synthetic warnings)
const report = validateChapter(L);
for (const err of report.errors) {
  if (err.startsWith('start safe room')) continue;
  issues.push(`validate error: ${err}`);
}
for (const warn of report.warnings) {
  if (
    warn.includes('Big Hold On') ||
    warn.includes('start safe room') ||
    warn.includes('unreachable') ||
    warn.includes('too many straight roads >= 120 m')
  )
    continue;
  issues.push(`validate warn: ${warn}`);
}

// 7. Scan real CHAPTERS for out-of-bounds roadMarkings & verify ch1 featured police van survived intersection
for (let i = 0; i < CHAPTERS.length; i++) {
  const CL = getLevel(i);
  for (const m of CL.def.roadMarkings ?? []) {
    if (m.kind === 'lane_arrow') {
      if (!CL.inBounds(m.x, m.z))
        issues.push(`chapter ${CL.def.id}: lane_arrow (${m.x},${m.z}) out of bounds`);
    } else if (!CL.inBounds(m.x0, m.z0) || !CL.inBounds(m.x1, m.z1)) {
      issues.push(
        `chapter ${CL.def.id}: ${m.kind} (${m.x0},${m.z0}..${m.x1},${m.z1}) out of bounds`,
      );
    }
  }
  if (CL.def.id === 'ch1') {
    const hasPoliceVan = CL.def.props.some(
      (p) => p.type === 'van' && p.look === 'van_kit' && p.skin === 'police',
    );
    if (!hasPoliceVan) {
      issues.push(`chapter ch1: featured police van_kit was deleted (check intersection overlap)`);
    }
  }
}

// 8. Verify lay.roadBend() (dogleg / S-bend), sightlineBreaks chicane, and findLongStraightRoads() constraint
{
  // 8a. Bent S-road (> 140 m total length across 3 orthogonal legs): Brute-passable and 0 long straight roads
  const bb = new LevelBuilder(72, 68, 1);
  bb.walls(0, 0, 71, 67, WALL.BUILDING, 4.2);
  const bl = new MapLayout(bb);
  const bend = bl.roadBend({
    id: 's_bend',
    waypoints: [
      [14, 6],
      [14, 32],
      [42, 32],
      [42, 60],
    ],
    preset: 'street',
    median: 'double-yellow',
    traffic: { density: 0.35, seed: 42 },
  });
  if (bend.segments.length !== 3 || bend.corners.length !== 2) {
    issues.push(
      `roadBend expected 3 segments & 2 corners (got ${bend.segments.length}/${bend.corners.length})`,
    );
  }
  bb.start([[14, 7]]);
  bb.gather({ x0: 40, z0: 56, x1: 44, z1: 60 }, { objective: 'Finish S-bend' });
  const BL = new Level(bb.done({ id: 'bend_check', title: 'Bend', subtitle: '', intro: '' }));
  if (!bruteReachable2x2(BL, 14, 7, 42, 58, 0)) {
    issues.push(`Brute (2x2) cannot traverse lay.roadBend() S-bend`);
  }
  const bendLong = findLongStraightRoads(BL);
  if (bendLong.length > 0) {
    issues.push(
      `lay.roadBend() S-bend unexpectedly flagged ${bendLong.length} long straight road(s)`,
    );
  }

  // 8b. Prop-blind straight-road check: dropping alternating bus+crate chicanes on a 160 m straight road
  // MUST NOT break findLongStraightRoads(), AND must trigger findChicaneSpam() + validateChapter warning!
  const cb = new LevelBuilder(96, 20, 1);
  cb.walls(0, 0, 95, 19, WALL.BUILDING, 4.2);
  const cl = new MapLayout(cb);
  cl.road({
    id: 'chicaned_st',
    axis: 'x',
    from: 4,
    to: 88,
    at: 10,
    preset: 'street',
  });
  // Manually drop alternating cross-lane opaque bus + crate blockades to simulate legacy chicane spam
  for (let i = 0; i < 4; i++) {
    const x = 18 + i * 16;
    const zTop = i % 2 === 0 ? 8 : 10;
    cb.prop('bus', x, zTop, 2, 3);
    cb.prop('crate', x + 2, zTop, 1, 2);
  }
  cb.start([[6, 10]]);
  cb.gather({ x0: 84, z0: 8, x1: 88, z1: 12 }, { objective: 'Cross chicaned street' });
  const CL = new Level(cb.done({ id: 'chicane_check', title: 'Chicane', subtitle: '', intro: '' }));
  const propBlindRuns = findLongStraightRoads(CL);
  if (!propBlindRuns.some((r) => r.lengthTiles >= 80)) {
    issues.push(
      `prop-blind findLongStraightRoads() was fooled by bus+crate chicane props (expected >= 80-tile run)`,
    );
  }
  const spam = findChicaneSpam(CL, propBlindRuns);
  if (spam.length === 0 || spam[0].alternations < 1) {
    issues.push(`findChicaneSpam() failed to flag alternating bus+crate obstacle spam`);
  }
  const cReport = validateChapter(CL);
  if (!cReport.warnings.some((w) => w.includes('chicaneSpam'))) {
    issues.push(
      `validateChapter() failed to emit chicaneSpam warning for obstacle-spammed straight road`,
    );
  }

  // 8c. Negative tests for all 3 straight-road thresholds: >= 160m (max 0), >= 120m (max 1), >= 80m (max 5)
  {
    // 1 run >= 160 m must warn
    const nb = new LevelBuilder(96, 20, 1);
    nb.walls(0, 0, 95, 19, WALL.BUILDING, 4.2);
    const nl = new MapLayout(nb);
    nl.road({ id: 'too_long', axis: 'x', from: 4, to: 88, at: 10, preset: 'street' });
    nb.start([[6, 10]]);
    nb.gather({ x0: 84, z0: 8, x1: 88, z1: 12 }, { objective: 'End' });
    const nReport = validateChapter(
      new Level(nb.done({ id: 'neg_160', title: '', subtitle: '', intro: '' })),
    );
    if (!nReport.warnings.some((w) => w.includes('>= 160 m (max 0)'))) {
      issues.push(`validateChapter failed to warn on >= 160 m straight road (max 0)`);
    }
  }
  {
    // 2 runs >= 120 m must warn (max 1)
    const nb = new LevelBuilder(80, 40, 1);
    nb.walls(0, 0, 79, 39, WALL.BUILDING, 4.2);
    const nl = new MapLayout(nb);
    nl.road({ id: 'st120_a', axis: 'x', from: 4, to: 68, at: 10, preset: 'street' });
    nl.road({ id: 'st120_b', axis: 'x', from: 4, to: 68, at: 28, preset: 'street' });
    nb.carve(34, 13, 37, 25, F.SIDEWALK);
    nb.start([[6, 10]]);
    nb.gather({ x0: 64, z0: 26, x1: 68, z1: 30 }, { objective: 'End' });
    const nReport = validateChapter(
      new Level(nb.done({ id: 'neg_120', title: '', subtitle: '', intro: '' })),
    );
    if (!nReport.warnings.some((w) => w.startsWith('too many straight roads >= 120 m:'))) {
      issues.push(`validateChapter failed to warn on 2 straight roads >= 120 m (max 1)`);
    }
  }
  {
    // 6 runs >= 80 m must warn (max 5); 5 runs (incl. 1 >= 120 m) must pass with 0 straight-road warnings
    const nb = new LevelBuilder(80, 96, 1);
    nb.walls(0, 0, 79, 95, WALL.BUILDING, 4.2);
    const nl = new MapLayout(nb);
    for (let k = 0; k < 6; k++) {
      nl.road({ id: `st80_${k}`, axis: 'x', from: 4, to: 48, at: 10 + k * 14, preset: 'street' });
      if (k > 0) nb.carve(24, 10 + (k - 1) * 14 + 3, 27, 10 + k * 14 - 3, F.SIDEWALK);
    }
    nb.start([[6, 10]]);
    nb.gather({ x0: 44, z0: 78, x1: 48, z1: 82 }, { objective: 'End' });
    const nReport = validateChapter(
      new Level(nb.done({ id: 'neg_80', title: '', subtitle: '', intro: '' })),
    );
    if (!nReport.warnings.some((w) => w.startsWith('too many straight roads >= 80 m:'))) {
      issues.push(`validateChapter failed to warn on 6 straight roads >= 80 m (max 5)`);
    }

    // Positive boundary test: 1 run at 128 m + 4 runs at 88 m (= 5 total >= 80 m, 1 >= 120 m, 0 >= 160 m) -> 0 warnings
    const pb = new LevelBuilder(80, 82, 1);
    pb.walls(0, 0, 79, 81, WALL.BUILDING, 4.2);
    const pl = new MapLayout(pb);
    pl.road({ id: 'ok_120', axis: 'x', from: 4, to: 67, at: 10, preset: 'street' });
    for (let k = 1; k < 5; k++) {
      pl.road({ id: `ok_80_${k}`, axis: 'x', from: 4, to: 47, at: 10 + k * 14, preset: 'street' });
      // Stagger vertical sidewalk connectors so they don't form a 6th >= 80 m straight sidewalk!
      const cx = k % 2 === 1 ? 14 : 34;
      pb.carve(cx, 10 + (k - 1) * 14 + 3, cx + 3, 10 + k * 14 - 3, F.SIDEWALK);
    }
    pb.start([[6, 10]]);
    pb.gather({ x0: 43, z0: 64, x1: 47, z1: 68 }, { objective: 'End' });
    const pReport = validateChapter(
      new Level(pb.done({ id: 'ok_budget', title: '', subtitle: '', intro: '' })),
    );
    const roadWarns = pReport.warnings.filter((w) => w.includes('straight road'));
    if (roadWarns.length > 0) {
      issues.push(
        `valid road budget (5x >=80m, 1x >=120m, 0x >=160m) unexpectedly warned: ${roadWarns.join('; ')}`,
      );
    }
  }

  // 8d. All outdoor road/pavement/sidewalk/concrete/dirt surfaces must enforce the same prop-blind limit
  for (const [label, fl] of [
    ['sidewalk', F.SIDEWALK],
    ['concrete', F.CONCRETE],
    ['dirt', F.DIRT],
  ] as const) {
    const sb = new LevelBuilder(96, 16, 1);
    sb.walls(0, 0, 95, 15, WALL.BUILDING, 4.2);
    sb.carve(4, 6, 88, 9, fl);
    sb.start([[6, 7]]);
    sb.gather({ x0: 84, z0: 6, x1: 88, z1: 9 }, { objective: `End ${label}` });
    const SL = new Level(sb.done({ id: `surf_${label}`, title: '', subtitle: '', intro: '' }));
    const runs = findLongStraightRoads(SL);
    if (!runs.some((r) => r.lengthTiles >= 80 && r.floors.includes(label))) {
      issues.push(`findLongStraightRoads() missed >= 160 m straight ${label} corridor`);
    }
    const rep = validateChapter(SL);
    if (!rep.warnings.some((w) => w.includes('>= 160 m (max 0)'))) {
      issues.push(`validateChapter() failed to warn on >= 160 m straight ${label} corridor`);
    }
  }
  // Mixed surface swap (asphalt -> sidewalk -> concrete -> dirt) MUST NOT break a straight run;
  // indoor (F.INTERIOR) and park lawn (F.GRASS) detours MUST break a straight run.
  {
    const mb = new LevelBuilder(96, 16, 1);
    mb.walls(0, 0, 95, 15, WALL.BUILDING, 4.2);
    mb.carve(4, 6, 25, 9, F.ASPHALT);
    mb.carve(26, 6, 46, 9, F.SIDEWALK);
    mb.carve(47, 6, 67, 9, F.CONCRETE);
    mb.carve(68, 6, 88, 9, F.DIRT);
    mb.start([[6, 7]]);
    mb.gather({ x0: 84, z0: 6, x1: 88, z1: 9 }, { objective: 'End mixed' });
    const ML = new Level(mb.done({ id: 'surf_mixed', title: '', subtitle: '', intro: '' }));
    const mRuns = findLongStraightRoads(ML);
    if (!mRuns.some((r) => r.lengthTiles >= 80 && r.floors.length === 4)) {
      issues.push(
        `findLongStraightRoads() was bypassed by swapping asphalt/sidewalk/concrete/dirt surfaces`,
      );
    }

    const gb = new LevelBuilder(96, 16, 1);
    gb.walls(0, 0, 95, 15, WALL.BUILDING, 4.2);
    gb.carve(4, 6, 40, 9, F.SIDEWALK);
    gb.carve(41, 6, 52, 9, F.GRASS);
    gb.carve(53, 6, 88, 9, F.SIDEWALK);
    gb.start([[6, 7]]);
    gb.gather({ x0: 84, z0: 6, x1: 88, z1: 9 }, { objective: 'End grass break' });
    const GL = new Level(gb.done({ id: 'surf_grass_break', title: '', subtitle: '', intro: '' }));
    if (findLongStraightRoads(GL).length !== 0) {
      issues.push(`F.GRASS park lawn unexpectedly merged two short sidewalks into >= 80 m run`);
    }
  }
}

// 9. Idea 1 (terminatedStreet, offsetJunction, roundabout) + Idea 2 (45-degree bevel collision & sliding)
{
  // 9a. Terminated street: length cap enforcement + plaza & landmark termini + Brute passability
  const tb = new LevelBuilder(56, 56, 1);
  tb.walls(0, 0, 55, 55, WALL.BUILDING, 4.2);
  const tl = new MapLayout(tb);
  let threwTooLong = false;
  try {
    tl.terminatedStreet({ id: 'too_long', axis: 'z', from: 4, to: 42, at: 16 });
  } catch {
    threwTooLong = true;
  }
  if (!threwTooLong) {
    issues.push(`terminatedStreet failed to reject street > 30 tiles`);
  }
  const termPlaza = tl.terminatedStreet({
    id: 'vista_plaza',
    axis: 'z',
    from: 6,
    to: 28,
    at: 16,
    terminus: 'plaza',
    centerpiece: 'fountain',
  });
  const termLandmark = tl.terminatedStreet({
    id: 'vista_landmark',
    axis: 'x',
    from: 24,
    to: 44,
    at: 16,
    terminus: 'landmark',
  });
  tb.carve(16, 14, 24, 18, F.ASPHALT);
  tb.start([[16, 8]]);
  tb.gather(termPlaza.terminus, { objective: 'Reach vista plaza' });
  const TL = new Level(tb.done({ id: 'term_check', title: 'Term', subtitle: '', intro: '' }));
  if (!bruteReachable2x2(TL, 16, 8, 16, termPlaza.apron.z0, 0)) {
    issues.push(`Brute (2x2) cannot reach terminatedStreet plaza terminus`);
  }
  if (!bruteReachable2x2(TL, 16, 8, termLandmark.apron.x0, 16, 0)) {
    issues.push(`Brute (2x2) cannot reach terminatedStreet landmark apron`);
  }
  if (findLongStraightRoads(TL).length > 0) {
    issues.push(`terminatedStreet unexpectedly produced a >= 80 m straight road`);
  }

  // 9b. Offset T-junction: alignment rejection + Brute passability + 0 long straight roads
  const ob = new LevelBuilder(72, 48, 1);
  ob.walls(0, 0, 71, 47, WALL.BUILDING, 4.2);
  const ol = new MapLayout(ob);
  let threwAligned = false;
  try {
    ol.offsetJunction({ id: 'aligned', axis: 'x', from: 6, jogAt: 32, to: 62, atA: 20, atB: 22 });
  } catch {
    threwAligned = true;
  }
  if (!threwAligned) {
    issues.push(`offsetJunction failed to reject aligned streets (|atB - atA| < asphaltW)`);
  }
  ol.offsetJunction({
    id: 'stagger_ok',
    axis: 'x',
    from: 6,
    jogAt: 34,
    to: 64,
    atA: 14,
    atB: 28,
    cornerPlazas: true,
    crosswalks: true,
    signals: true,
  });
  ob.start([[8, 14]]);
  ob.gather({ x0: 60, z0: 26, x1: 64, z1: 30 }, { objective: 'Exit offset junction' });
  const OL = new Level(ob.done({ id: 'offset_check', title: 'Offset', subtitle: '', intro: '' }));
  if (!bruteReachable2x2(OL, 8, 14, 62, 28, 0)) {
    issues.push(`Brute (2x2) cannot traverse offsetJunction`);
  }
  if (findLongStraightRoads(OL).length > 0) {
    issues.push(`offsetJunction unexpectedly produced a >= 80 m straight road`);
  }

  // 9c. Octagonal roundabout + 45-degree bevelled collision & smooth diagonal sliding
  const rb = new LevelBuilder(56, 56, 1);
  rb.walls(0, 0, 55, 55, WALL.BUILDING, 4.2);
  const rl = new MapLayout(rb);
  const circle = rl.roundabout({
    id: 'circle_ok',
    cx: 28,
    cz: 28,
    islandRadius: 3,
    ringWidth: 4,
    sidewalkWidth: 2,
    bevelCorners: true,
    arms: { north: 8, south: 8, east: 8, west: 8 },
  });
  rb.start([[28, 12]]);
  rb.gather({ x0: 42, z0: 26, x1: 46, z1: 30 }, { objective: 'Exit roundabout east' });
  const RL = new Level(
    rb.done({ id: 'roundabout_check', title: 'Roundabout', subtitle: '', intro: '' }),
  );
  if (!RL.def.bevel || !RL.def.bevel.some((v) => v !== BEVEL.NONE)) {
    issues.push(`roundabout with bevelCorners:true did not emit any BEVEL cells`);
  }
  if (
    !bruteReachable2x2(RL, 28, 12, 44, 28, 0) ||
    !bruteReachable2x2(RL, 28, 12, 28, 44, 0) ||
    !bruteReachable2x2(RL, 28, 12, 12, 28, 0)
  ) {
    issues.push(`Brute (2x2) cannot traverse roundabout arms (cx=${circle.cx}, cz=${circle.cz})`);
  }

  // Explicit 45-degree bevel collision & smooth diagonal moveSlide test
  const bevB = new LevelBuilder(16, 16, 1);
  bevB.walls(0, 0, 15, 15, WALL.BUILDING, 4.2);
  bevB.carve(3, 3, 12, 12, F.SIDEWALK);
  // Build a solid SE wall corner at (8,8) with NW corner cut open (solid triangle in SE half)
  bevB.fill(8, 8, 8, 8);
  bevB.walls(8, 8, 8, 8, WALL.BUILDING, 4.2);
  bevB.bevel(8, 8, BEVEL.NW, 0);
  bevB.start([[4, 4]]);
  bevB.gather({ x0: 10, z0: 4, x1: 12, z1: 6 }, { objective: 'Bevel test' });
  const BevL = new Level(bevB.done({ id: 'bevel_check', title: 'Bevel', subtitle: '', intro: '' }));
  if (BevL.bevelAt(8, 8, 0) !== BEVEL.NW) {
    issues.push(
      `Level.bevelAt(8,8,0) expected BEVEL.NW (${BEVEL.NW}), got ${BevL.bevelAt(8, 8, 0)}`,
    );
  }
  // Point deep in the open NW cut half of tile (8,8) -> walkable
  if (BevL.boxBlocked((8 + 0.15) * TILE, 0, (8 + 0.15) * TILE, 0.1, ALL_OPEN)) {
    issues.push(`45-degree BEVEL.NW open cut half unexpectedly blocked collision`);
  }
  // Point deep in the solid SE triangle half of tile (8,8) -> blocked
  if (!BevL.boxBlocked((8 + 0.85) * TILE, 0, (8 + 0.85) * TILE, 0.1, ALL_OPEN)) {
    issues.push(`45-degree BEVEL.NW solid triangle half failed to block collision`);
  }
  // Sliding diagonally into the BEVEL.NW face should slide smoothly along the 45-degree plane
  const startX = (8 + 0.25) * TILE;
  const startZ = (8 + 0.25) * TILE;
  const slid = BevL.moveSlide({ x: startX, y: 0, z: startZ }, 0.8, 0.2, 0.35, ALL_OPEN);
  if (Math.hypot(slid.x - startX, slid.z - startZ) < 0.05) {
    issues.push(`Level.moveSlide() snagged instead of sliding smoothly along 45-degree bevel`);
  }
}

// 10. Idea 3 (splineRoad: Catmull-Rom rasterization, RoadSpline contract, zero overlap, Brute reachability)
{
  const sb = new LevelBuilder(88, 64, 1);
  sb.walls(0, 0, 87, 63, WALL.BUILDING, 4.2);
  const sl = new MapLayout(sb);
  const sp = sl.splineRoad({
    id: 'coast_spline',
    preset: 'highway',
    median: 'double-yellow',
    guardrail: true,
    trees: true,
    points: [
      [10, 10],
      [24, 34],
      [44, 12],
      [58, 40],
      [74, 52],
    ],
  });
  sb.start([[12, 10]]);
  sb.gather({ x0: 70, z0: 48, x1: 76, z1: 54 }, { objective: 'End of spline highway' });
  const SL = new Level(sb.done({ id: 'spline_check', title: 'Spline', subtitle: '', intro: '' }));
  if (!SL.def.roadSplines?.some((r) => r.id === 'coast_spline' && r.samples.length >= 20)) {
    issues.push(`splineRoad did not register RoadSpline metadata on ChapterDef.roadSplines`);
  }
  if (sp.asphaltTiles <= 0 || sp.sidewalkTiles <= 0) {
    issues.push(
      `splineRoad rasterized zero asphalt (${sp.asphaltTiles}) or sidewalk (${sp.sidewalkTiles}) tiles`,
    );
  }
  if (!bruteReachable2x2(SL, 12, 10, 74, 52, 0)) {
    issues.push(`Brute (2x2) cannot traverse curved splineRoad from start to end`);
  }
  if (findLongStraightRoads(SL).length > 0) {
    issues.push(`curved splineRoad unexpectedly triggered findLongStraightRoads()`);
  }
  // Zero lamp/prop overlap on spline road
  const spOcc = new Set<string>();
  for (const p of SL.def.props) {
    for (let pz = p.z; pz < p.z + p.d; pz++)
      for (let px = p.x; px < p.x + p.w; px++) spOcc.add(`${px},${pz}`);
  }
  for (const lm of SL.def.lamps) {
    const k = `${Math.floor(lm.x / TILE)},${Math.floor(lm.z / TILE)}`;
    if (spOcc.has(k)) issues.push(`splineRoad lamp at (${k}) overlaps prop`);
  }
}

// 11. Idea 4 (roadRamp: hill crest, sunken underpass + overhead bridge, split-level ramp)
{
  const vb = new LevelBuilder(72, 64, 2);
  vb.walls(0, 0, 71, 63, WALL.BUILDING, 8.4);
  const vl = new MapLayout(vb);
  const crest = vl.roadRamp({
    id: 'test_crest',
    kind: 'crest',
    axis: 'x',
    from: 6,
    at: 12,
    lv: 0,
    dir: 1,
    width: 6,
    approachLen: 4,
    rampLen: 6,
    deckLen: 8,
  });
  const underpass = vl.roadRamp({
    id: 'test_underpass',
    kind: 'underpass',
    axis: 'x',
    from: 6,
    at: 32,
    lv: 0,
    dir: 1,
    width: 6,
    approachLen: 4,
    rampLen: 6,
    deckLen: 8,
    bridgeSpan: 14,
    bridgeDepth: 4,
  });
  const split = vl.roadRamp({
    id: 'test_split',
    kind: 'split',
    axis: 'x',
    from: 6,
    at: 52,
    lv: 0,
    dir: 1,
    width: 6,
    frontage: true,
  });
  vb.start([[8, 12]]);
  vb.gather(crest.upperDeck, { objective: 'Reach crest' });
  const VL = new Level(vb.done({ id: 'ramp_check', title: 'Ramps', subtitle: '', intro: '' }));
  const crestDist = VL.distanceField([VL.node(8, 12, 0)], ALL_OPEN);
  const crestEndX = crest.bounds.x1 - 1;
  if (
    crestDist[VL.node(Math.floor((crest.upperDeck.x0 + crest.upperDeck.x1) / 2), 12, 1)] >= 32767
  ) {
    issues.push(`roadRamp(crest) upper deck (lv=1) is unreachable from lower approach`);
  }
  if (crestDist[VL.node(crestEndX, 12, 0)] >= 32767) {
    issues.push(`roadRamp(crest) far lower exit (lv=0) is unreachable across crest`);
  }
  if (!underpass.bridge || !underpass.lowerDeck) {
    issues.push(`roadRamp(underpass) missing overhead bridge or lowerDeck rect`);
  } else {
    const upDist = VL.distanceField([VL.node(8, 32, 1)], ALL_OPEN);
    const troughX = Math.floor((underpass.lowerDeck.x0 + underpass.lowerDeck.x1) / 2);
    if (upDist[VL.node(troughX, 32, 0)] >= 32767) {
      issues.push(`roadRamp(underpass) sunken trough (lv=0) unreachable from lv=1 approach`);
    }
  }
  if (!split.lowerDeck) {
    issues.push(`roadRamp(split, frontage:true) missing lowerDeck rect`);
  }
}

// 12. Idea 5 (planDistrict: anchor-first constrained routing, maxStraightTiles cap, buildable parcels)
{
  const db = new LevelBuilder(72, 72, 1);
  db.walls(0, 0, 71, 71, WALL.BUILDING, 4.2);
  const dl = new MapLayout(db);
  const plan = dl.planDistrict({
    id: 'test_district',
    bounds: { x0: 4, z0: 4, x1: 67, z1: 67 },
    maxStraightTiles: 20,
    preset: 'street',
    cornerPlazas: true,
    anchors: [
      { id: 'a_start', x: 8, z: 8, w: 10, d: 10, kind: 'saferoom' },
      { id: 'a_park', x: 46, z: 24, w: 12, d: 12, kind: 'park' },
      { id: 'a_plaza', x: 24, z: 50, w: 14, d: 12, kind: 'plaza' },
    ],
  });
  if (plan.maxLegTiles > 20) {
    issues.push(`planDistrict exceeded maxStraightTiles=20 (got maxLegTiles=${plan.maxLegTiles})`);
  }
  if (plan.streets.length < 2) {
    issues.push(`planDistrict expected >= 2 connecting streets (got ${plan.streets.length})`);
  }
  if (plan.parcels.length === 0) {
    issues.push(`planDistrict returned 0 buildable city-block parcels`);
  }
  db.start([[12, 12]]);
  db.gather(plan.anchors.get('a_plaza')!, { objective: 'Reach district plaza' });
  const DL = new Level(
    db.done({ id: 'district_check', title: 'District', subtitle: '', intro: '' }),
  );
  if (!bruteReachable2x2(DL, 12, 12, 50, 28, 0) || !bruteReachable2x2(DL, 12, 12, 30, 54, 0)) {
    issues.push(`Brute (2x2) cannot reach all planDistrict anchors`);
  }
  if (findLongStraightRoads(DL).length > 0) {
    issues.push(`planDistrict unexpectedly produced a >= 80 m straight road`);
  }
}

if (issues.length) {
  console.error(`FAIL check:roads (${issues.length} issue(s)):`);
  for (const msg of issues) console.error(`  - ${msg}`);
  process.exit(1);
}

console.log(
  `OK   check:roads (${L.def.props.length} props, ${L.def.roadMarkings?.length ?? 0} markings, ${L.def.lamps.length} lamps, Brute + bevel + spline + ramp + district + prop-blind verified, ${CHAPTERS.length} chapters scanned, 0 issues)`,
);
