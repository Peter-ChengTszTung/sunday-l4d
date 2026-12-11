// Static linter for the Road & Parking Builder (shared/roads.ts).
// Builds a synthetic city block covering 4-lane avenue, 2-lane street, highway (with guardrails + median),
// 3-tile alley (with traffic), 4-way & T signalized intersections, sidewalk:[0,0] road, lv=1 viaduct road,
// indoor & roof parking decks, and scans real chapters.
// Verifies 1-tile & Brute-width (2x2) passability, traffic-sign placement (never on asphalt or walls),
// zero prop overlaps, zero lamps inside barriers, valid crosswalks/markings, and validateChapter.
// Usage: npm run check:roads
import { STOREY, TILE } from '../shared/constants';
import { CHAPTERS, getLevel } from '../shared/chapters';
import { ALL_OPEN, F, Level, LevelBuilder, WALL } from '../shared/level';
import { MapLayout } from '../shared/layout';
import { validateChapter } from '../shared/validate';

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
  to: 88,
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

// Narrow 3-tile alley with traffic (verifies Brute 2-tile lane stays clear!)
lay.road({
  id: 'back_alley',
  axis: 'x',
  from: 4,
  to: 46,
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
  ['cross east end', 84, 34],
  ['highway south end', 73, 74],
  ['alley west end', 6, 65],
  ['alley east end', 44, 65],
  ['diner interior', 45, 25],
  ['garage drive aisle', 54, 48],
] as const) {
  if (dist[L.node(tx, tz, 0)] >= 32767) issues.push(`'${label}' (${tx},${tz}) is unreachable`);
}
for (const [label, tx, tz] of [
  ['ave south end', 21, 72],
  ['cross east end', 84, 34],
  ['highway south end', 73, 74],
  ['alley east end', 44, 65],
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
          issues.push(`${m.kind} tile (${x},${z}) has floor ${f} (expected F.ASPHALT or F.CONCRETE)`);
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
  if (warn.includes('Big Hold On') || warn.includes('start safe room') || warn.includes('unreachable'))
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

if (issues.length) {
  console.error(`FAIL check:roads (${issues.length} issue(s)):`);
  for (const msg of issues) console.error(`  - ${msg}`);
  process.exit(1);
}

console.log(
  `OK   check:roads (${L.def.props.length} props, ${L.def.roadMarkings?.length ?? 0} markings, ${L.def.lamps.length} lamps, Brute-verified + ${CHAPTERS.length} chapters scanned, 0 issues)`,
);
