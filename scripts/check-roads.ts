// Static linter for the Road & Parking Builder (shared/roads.ts).
// Builds a synthetic city block (4-lane avenue + 2-lane cross-street + 4-way signalized intersection +
// alley + indoor parking deck) and verifies reachability, traffic-sign placement (never on asphalt),
// Brute passability, and validateChapter structural integrity.
// Usage: npm run check:roads
import { ALL_OPEN, F, Level, LevelBuilder, WALL } from '../shared/level';
import { MapLayout } from '../shared/layout';
import { validateChapter } from '../shared/validate';

const b = new LevelBuilder(76, 68, 2);
b.walls(0, 0, 75, 67, WALL.BUILDING, 8.4);
const lay = new MapLayout(b);

const ave = lay.road({
  id: 'main_ave',
  axis: 'z',
  from: 4,
  to: 63,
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
  to: 71,
  at: 34,
  preset: 'street',
  crosswalks: [54],
  traffic: { density: 0.35, dir: '+x' },
});
lay.intersection(ave, cross, { crosswalks: true, signals: true, stopBars: true });

// Stamp a corner shop and an indoor parking deck off the cross-street
const shop = lay.stamp('corner_shop', { x: 40, z: 22, rot: 180, skin: 'diner', as: 'diner' });
const deck = lay.parkingDeck({ id: 'garage', x0: 40, z0: 40, x1: 68, z1: 56, occupancy: 0.55 });
b.carve(48, 39, 51, 39, F.CONCRETE); // garage entrance off cross_st

b.start([[24, 6]]);
b.reach(shop.rooms.main, { objective: 'Reach diner' });
b.reach(deck, { objective: 'Reach garage' });

const L = new Level(
  b.done({
    id: 'road_check',
    title: 'Road System Check',
    subtitle: 'Synthetic City Block',
    intro: 'Road linter harness',
  }),
);

const issues: string[] = [];

// 1. Reachability across all roads, intersection, shop, and parking deck
const dist = L.distanceField([L.node(24, 6, 0)], ALL_OPEN);
for (const [label, tx, tz] of [
  ['ave south end', 24, 62],
  ['cross west end', 6, 34],
  ['cross east end', 68, 34],
  ['diner interior', 45, 25],
  ['garage drive aisle', 54, 48],
] as const) {
  if (dist[L.node(tx, tz, 0)] >= 32767) issues.push(`'${label}' (${tx},${tz}) is unreachable`);
}

// 2. Traffic signs/signals must stand on sidewalk/concrete, never inside asphalt lanes
for (const p of L.def.props) {
  if (p.look !== 'traffic_sign_kit') continue;
  const f = L.def.floor[L.node(p.x, p.z, p.lv ?? 0)];
  if (f === F.ASPHALT) issues.push(`traffic_sign_kit at (${p.x},${p.z}) stands on asphalt lane`);
}

// 3. Every crosswalk tile must be flat asphalt/concrete (never F.SIDEWALK, which adds curbs and street furniture)
for (const m of L.def.roadMarkings ?? []) {
  if (m.kind !== 'crosswalk') continue;
  for (let z = m.z0; z <= m.z1; z++)
    for (let x = m.x0; x <= m.x1; x++) {
      const f = L.def.floor[L.node(x, z, m.lv)];
      if (f !== F.ASPHALT && f !== F.CONCRETE)
        issues.push(`crosswalk tile (${x},${z}) has floor ${f} (expected F.ASPHALT or F.CONCRETE)`);
    }
}

// 4. No parking bay marking may overlap a pillar tile
const pillars = new Set(
  L.def.props.filter((p) => p.type === 'pillar').map((p) => `${p.x},${p.z},${p.lv ?? 0}`),
);
for (const m of L.def.roadMarkings ?? []) {
  if (m.kind !== 'parking_bay') continue;
  for (let z = m.z0; z <= m.z1; z++)
    for (let x = m.x0; x <= m.x1; x++)
      if (pillars.has(`${x},${z},${m.lv}`))
        issues.push(`parking_bay overlaps pillar at (${x},${z})`);
}

// 4. Hard structural checks from validateChapter (ignore synthetic start safe-room rules)
const report = validateChapter(L);
for (const err of report.errors) {
  if (err.startsWith('start safe room')) continue;
  issues.push(`validate: ${err}`);
}

if (issues.length) {
  console.error(`FAIL check:roads (${issues.length} issue(s)):`);
  for (const msg of issues) console.error(`  - ${msg}`);
  process.exit(1);
}

console.log(
  `OK   check:roads (${L.def.props.length} props, ${L.def.roadMarkings?.length ?? 0} markings, ${L.def.lamps.length} lamps, 0 issues)`,
);
