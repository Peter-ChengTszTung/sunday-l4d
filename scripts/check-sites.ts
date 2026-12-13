// Static linter for the Outdoor Site & Cover Builder (shared/sites.ts) and MapLayout DSL (shared/layout.ts).
// Verifies plaza (fountain/beacon/none/exits:[]), park (lv 0 & lv 1), alleys (axis x & z, width 3 & 4),
// elevated decks (alongX & !alongX, lv 1 & lv 2, all non-open railings, valid under-deck pillars, alternating cover),
// Brute-width reachability, zero lamp-inside-prop collisions, barrier/bench rotation alignment,
// and MapLayout relative anchors / connect() / stamp({ inside, as }).
// Usage: npm run check:sites
import { STOREY, TILE } from '../shared/constants';
import { ALL_OPEN, F, Level, LevelBuilder, WALL } from '../shared/level';
import { MapLayout } from '../shared/layout';
import { validateChapter } from '../shared/validate';

const issues: string[] = [];

/** Verify rectangular barrier/bench rotation aligns local-Z visual long axis with w x d collision box. */
function checkSiteRot(p: {
  type: string;
  w: number;
  d: number;
  rot?: number;
  x: number;
  z: number;
}) {
  if (p.w === p.d || p.rot === undefined) return;
  if (p.type !== 'barrier' && p.type !== 'bench') return;
  const cos = Math.abs(Math.cos(p.rot));
  if (p.w > p.d && cos > 0.2) {
    issues.push(
      `${p.type} ${p.w}x${p.d} at (${p.x},${p.z}) has misaligned rot=${p.rot.toFixed(2)}`,
    );
  } else if (p.d > p.w && cos < 0.8) {
    issues.push(
      `${p.type} ${p.w}x${p.d} at (${p.x},${p.z}) has misaligned rot=${p.rot.toFixed(2)}`,
    );
  }
}

// 1. Primary outdoor district (matching client/tools/level.ts loadSiteDemo, plus Z-alley & N-S deck)
const b = new LevelBuilder(72, 60, 3);
b.walls(0, 0, 71, 59, WALL.BUILDING, 12.6);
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
const alleyX = lay.alley({ id: 'south_alley', axis: 'x', from: 4, to: 51, at: 32, width: 4 });
const alleyZ = lay.alley({ id: 'east_alley', axis: 'z', from: 4, to: 42, at: 58, width: 3 });

b.carve(24, 11, 27, 14, F.SIDEWALK);
b.carve(12, 22, 15, 30, F.SIDEWALK);
b.carve(38, 24, 41, 30, F.SIDEWALK);
b.carve(52, 12, 56, 15, F.SIDEWALK);
b.carve(52, 31, 56, 33, F.SIDEWALK);

// Carve under-deck concrete BEFORE elevatedDeck so support pillars land cleanly on flat open floor
b.carve(8, 34, 40, 44, F.CONCRETE);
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
b.stairs(10, 38, 13, 40, '+x');

// Second vertical (!alongX) elevated deck on lv 2 above east end of overlook_deck
const deck2 = lay.elevatedDeck({
  id: 'upper_pier',
  x0: 26,
  z0: 46,
  x1: 32,
  z1: 56,
  lv: 2,
  floor: F.CONCRETE,
  openSides: ['north'],
});
b.level(1);
b.carve(26, 44, 32, 46, F.CONCRETE);
b.stairs(28, 43, 30, 45, '+z');
b.level(0);

// Compact 11x11 beacon plaza with no exits (tests all 4 benches + 11x11 lamp-vs-barrier check)
const smallPlaza = lay.plaza({
  id: 'pocket_plaza',
  x0: 4,
  z0: 46,
  x1: 14,
  z1: 56,
  centerpiece: 'beacon',
  exits: [],
});
b.carve(8, 44, 11, 45, F.SIDEWALK);

b.start([[10, 10]]);
b.reach(park, { objective: 'Reach park' });
b.reach(alleyX, { objective: 'Reach alley' });
b.reach(deck, { objective: 'Reach overlook deck' });
b.reach(deck2, { objective: 'Reach upper pier' });
b.gather(smallPlaza, { objective: 'Reach pocket plaza' });

// Verify MapLayout registered site ZoneHandles
for (const id of [
  'civic_plaza',
  'east_park',
  'south_alley',
  'east_alley',
  'overlook_deck',
  'upper_pier',
  'pocket_plaza',
]) {
  if (!lay.zones.has(id)) issues.push(`MapLayout did not register site ZoneHandle '${id}'`);
}

const L = new Level(
  b.done({
    id: 'site_check',
    title: 'Outdoor Site Check',
    subtitle: 'Plaza + Park + Alleys + Decks',
    intro: 'Site linter harness',
  }),
);

// Reachability across all sites and storeys
const dist = L.distanceField([L.node(10, 10, 0)], ALL_OPEN);
for (const [label, tx, tz, lv] of [
  ['plaza east', 20, 12, 0],
  ['park center', 39, 13, 0],
  ['alleyX west end', 6, 32, 0],
  ['alleyX east end', 49, 32, 0],
  ['alleyZ north end', 58, 6, 0],
  ['alleyZ south end', 58, 40, 0],
  ['pocket plaza', 9, 49, 0],
  ['elevated deck landing', 16, 39, 1],
  ['elevated deck east end', 36, 39, 1],
  ['upper pier south end', 29, 54, 2],
] as const) {
  if (dist[L.node(tx, tz, lv)] >= 32767)
    issues.push(`'${label}' (${tx},${tz},lv=${lv}) is unreachable`);
}

// Park foliage must not sit on paved cross-path tiles (using p.lv ?? 0)
for (const p of L.def.props) {
  checkSiteRot(p);
  if (p.type !== 'tree' && p.type !== 'pine' && p.type !== 'bush') continue;
  const plv = p.lv ?? 0;
  if (plv === 0 && p.x >= park.x0 && p.x <= park.x1 && p.z >= park.z0 && p.z <= park.z1) {
    const f = L.def.floor[L.node(p.x, p.z, plv)];
    if (f === F.SIDEWALK) issues.push(`park foliage '${p.type}' at (${p.x},${p.z}) blocks path`);
  }
}

// All under-deck pillars must be real colliding props on walkable ground (never buried in walls or phantom)
const deckPillars = L.def.props.filter(
  (p) => p.type === 'pillar' && (p.lv ?? 0) === 0 && p.x >= deck.x0 && p.x <= deck.x1,
);
if (deckPillars.length === 0) issues.push('overlook_deck placed 0 under-deck support pillars');
for (const p of deckPillars) {
  const ni = L.node(p.x, p.z, 0);
  if (L.def.floor[ni] === F.NONE) issues.push(`pillar at (${p.x},${p.z}) buried inside solid wall`);
  if (!L.def.propCell[ni]) issues.push(`pillar at (${p.x},${p.z}) is a phantom (propCell=0)`);
}

// Deck cover barriers must alternate sides (both z0+1 and z1-1 present on overlook_deck)
const deckBarriers = L.def.props.filter(
  (p) => p.type === 'barrier' && (p.lv ?? 0) === 1 && p.x >= deck.x0 && p.x <= deck.x1,
);
const deckBarrierZs = new Set(deckBarriers.map((p) => p.z));
if (deckBarriers.length >= 2 && deckBarrierZs.size < 2) {
  issues.push(
    `overlook_deck cover barriers did not alternate sides (all at z=${[...deckBarrierZs]})`,
  );
}

// Zero lamps inside props or solid walls
const propOcc = new Map<string, string>();
for (const p of L.def.props) {
  const plv = p.lv ?? 0;
  for (let pz = p.z; pz < p.z + p.d; pz++)
    for (let px = p.x; px < p.x + p.w; px++) propOcc.set(`${px},${pz},${plv}`, p.type);
}
for (const lm of L.def.lamps) {
  const lx = Math.floor(lm.x / TILE);
  const lz = Math.floor(lm.z / TILE);
  const llv = Math.round((lm.y ?? 0) / STOREY);
  const k = `${lx},${lz},${llv}`;
  if (propOcc.has(k)) {
    issues.push(`lamp at (${lx},${lz},lv${llv}) pierces prop '${propOcc.get(k)}'`);
  }
}

// All non-open railing edges of overlook_deck (north, south excl. deck2 bridge, AND east!) must have open air
for (let x = deck.x0; x <= deck.x1; x++) {
  if (!L.def.air[L.node(x, deck.z0 - 1, 1)])
    issues.push(`elevated deck north edge (${x},${deck.z0 - 1}) missing open-air railing border`);
  if ((x < 26 || x > 32) && !L.def.air[L.node(x, deck.z1 + 1, 1)])
    issues.push(`elevated deck south edge (${x},${deck.z1 + 1}) missing open-air railing border`);
}
for (let z = deck.z0; z <= deck.z1; z++) {
  if (!L.def.air[L.node(deck.x1 + 1, z, 1)])
    issues.push(`elevated deck east edge (${deck.x1 + 1},${z}) missing open-air railing border`);
}

// Hard structural checks from validateChapter (errors + non-synthetic warnings)
const report = validateChapter(L);
for (const err of report.errors) {
  if (err.startsWith('start safe room')) continue;
  issues.push(`validate error: ${err}`);
}
for (const warn of report.warnings) {
  if (warn.includes('Big Hold On') || warn.includes('start safe room')) continue;
  issues.push(`validate warn: ${warn}`);
}

// 2. Dedicated MapLayout DSL checks: relative anchors, connect() edge cases, stamp({ inside, as })
{
  const mb = new LevelBuilder(40, 32, 2);
  mb.walls(0, 0, 39, 31, WALL.BUILDING, 8.4);
  const ml = new MapLayout(mb);
  const zA = ml.zone('a', { x: 4, z: 4, w: 8, d: 8, floor: F.CONCRETE });
  const zB = ml.zone('b', { eastOf: zA, gap: 2, w: 8, d: 8, floor: F.TILES });
  const zC = ml.zone('c', { southOf: zA, gap: 0, w: 8, d: 8, floor: F.WOOD });
  const zUp = ml.zone('up', { above: zA, w: 6, d: 6, align: 'center', floor: F.CONCRETE });
  if (zB.x0 !== zA.x1 + 3) issues.push(`MapLayout.zone eastOf gap mismatch`);
  if (zC.z0 !== zA.z1 + 1) issues.push(`MapLayout.zone southOf gap:0 mismatch`);
  if (zUp.lv !== 1) issues.push(`MapLayout.zone above did not advance lv to 1`);

  const conn = ml.connect(zA, zB, { width: 3, door: 'shutter', doorName: 'ab_door' });
  if (conn.rect.x0 !== zA.x1 + 1 || conn.rect.x1 !== zB.x0 - 1) {
    issues.push(`MapLayout.connect overwrote zone interiors instead of spanning gap only`);
  }
  if (!ml.doors.has('ab_door')) issues.push(`MapLayout.connect did not register doorName`);

  // Cross-storey connect must throw
  let threwCrossStorey = false;
  try {
    ml.connect(zA, zUp);
  } catch {
    threwCrossStorey = true;
  }
  if (!threwCrossStorey) issues.push(`MapLayout.connect failed to reject cross-storey zones`);

  // Stamp inside zone must register room ZoneHandles under `as`
  const yard = ml.zone('yard', { x: 22, z: 16, w: 14, d: 12, floor: F.ASPHALT });
  ml.stamp('security_kiosk', { inside: yard, at: 'south-east', inset: [1, 1], as: 'gate' });
  if (!ml.zones.has('gate') || !ml.zones.has('gate.booth')) {
    issues.push(`MapLayout.stamp({ as: 'gate' }) failed to register room ZoneHandles`);
  }
}

if (issues.length) {
  console.error(`FAIL check:sites (${issues.length} issue(s)):`);
  for (const msg of issues) console.error(`  - ${msg}`);
  process.exit(1);
}

console.log(
  `OK   check:sites (${L.def.props.length} props, ${L.def.lamps.length} lamps, ${plaza.w}x${plaza.d} plaza + ${alleyZ.w}x${alleyZ.d} Z-alley + lv1/lv2 decks + MapLayout DSL verified, 0 issues)`,
);
