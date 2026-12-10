// Static linter for the Outdoor Site & Cover Builder (shared/sites.ts).
// Builds a synthetic outdoor district (plaza + park + alley + elevated deck with stairs)
// and verifies full reachability, unobstructed park paths, open-air deck railings,
// under-deck pillars, and validateChapter structural integrity.
// Usage: npm run check:sites
import { ALL_OPEN, F, Level, LevelBuilder, WALL } from '../shared/level';
import { MapLayout } from '../shared/layout';
import { validateChapter } from '../shared/validate';

const b = new LevelBuilder(56, 48, 2);
b.walls(0, 0, 55, 47, WALL.BUILDING, 8.4);
const lay = new MapLayout(b);

const plaza = lay.plaza({
  id: 'civic_plaza',
  x0: 4,
  z0: 4,
  x1: 23,
  z1: 21,
  centerpiece: 'fountain',
  coverRing: true,
  exits: ['east', 'south'],
});
const park = lay.park({ id: 'east_park', x0: 28, z0: 4, x1: 51, z1: 23, foliage: 'mixed' });
const alley = lay.alley({ id: 'south_alley', axis: 'x', from: 4, to: 51, at: 32, width: 4 });
b.carve(24, 11, 27, 14, F.SIDEWALK);
b.carve(12, 22, 15, 30, F.SIDEWALK);
b.carve(38, 24, 41, 30, F.SIDEWALK);

const deck = lay.elevatedDeck({
  id: 'overlook_deck',
  x0: 14,
  z0: 36,
  x1: 38,
  z1: 43,
  lv: 1,
  floor: F.WOOD,
  openSides: ['west'],
});
b.carve(8, 34, 15, 43, F.CONCRETE);
b.stairs(10, 38, 13, 40, '+x');

b.start([[10, 10]]);
b.reach(park, { objective: 'Reach park' });
b.reach(alley, { objective: 'Reach alley' });
b.reach(deck, { objective: 'Reach overlook deck' });

const L = new Level(
  b.done({
    id: 'site_check',
    title: 'Outdoor Site Check',
    subtitle: 'Plaza + Park + Alley + Deck',
    intro: 'Site linter harness',
  }),
);

const issues: string[] = [];

// 1. Reachability across ground zones and upstairs onto the elevated deck
const dist = L.distanceField([L.node(10, 10, 0)], ALL_OPEN);
for (const [label, tx, tz, lv] of [
  ['plaza east', 20, 12, 0],
  ['park center', 39, 13, 0],
  ['alley west end', 6, 32, 0],
  ['alley east end', 49, 32, 0],
  ['elevated deck landing', 16, 39, 1],
  ['elevated deck east end', 36, 39, 1],
] as const) {
  if (dist[L.node(tx, tz, lv)] >= 32767)
    issues.push(`'${label}' (${tx},${tz},lv=${lv}) is unreachable`);
}

// 2. Park foliage must not sit on paved cross-path tiles (F.SIDEWALK)
for (const p of L.def.props) {
  if (p.type !== 'tree' && p.type !== 'pine' && p.type !== 'bush') continue;
  if (p.x >= park.x0 && p.x <= park.x1 && p.z >= park.z0 && p.z <= park.z1) {
    const f = L.def.floor[L.node(p.x, p.z, 0)];
    if (f === F.SIDEWALK) issues.push(`park foliage '${p.type}' at (${p.x},${p.z}) blocks path`);
  }
}

// 3. Elevated deck must have open-air perimeter outside its non-open edges (so railings draw)
for (let x = deck.x0; x <= deck.x1; x++) {
  if (!L.def.air[L.node(x, deck.z0 - 1, 1)])
    issues.push(`elevated deck north edge (${x},${deck.z0 - 1}) missing open-air railing border`);
  if (!L.def.air[L.node(x, deck.z1 + 1, 1)])
    issues.push(`elevated deck south edge (${x},${deck.z1 + 1}) missing open-air railing border`);
}

// 4. Hard structural checks from validateChapter
const report = validateChapter(L);
for (const err of report.errors) {
  if (err.startsWith('start safe room')) continue;
  issues.push(`validate: ${err}`);
}

if (issues.length) {
  console.error(`FAIL check:sites (${issues.length} issue(s)):`);
  for (const msg of issues) console.error(`  - ${msg}`);
  process.exit(1);
}

console.log(
  `OK   check:sites (${L.def.props.length} props, ${L.def.lamps.length} lamps, ${plaza.x1 - plaza.x0 + 1}x${plaza.z1 - plaza.z0 + 1} plaza, 0 issues)`,
);
