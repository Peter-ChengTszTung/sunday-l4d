// Static linter for declarative Set-Dressing Kits (client/src/dressing/).
// Checks item grounding (floor at y=0, wall flush at z=0), tri budget, kit inheritance,
// rule-to-item mount matching, and cross-references from ROOM_KITS and chapters.
// Usage: npm run check:dressing
import { CHAPTERS, getLevel } from '../shared/chapters';
import { ROOM_KITS } from '../shared/rooms';
import {
  DRESS_ITEMS,
  DRESSING_KITS,
  resolveDressingKit,
  type DressPart,
} from '../client/src/dressing/index';

const issues: string[] = [];

const TRIS_PER_KIND: Record<DressPart['kind'], number> = {
  box: 12,
  glow: 12,
  sheet: 2,
  cyl: 28,
  cone: 21,
  dome: 28,
  ball: 36,
};

function partBounds(p: DressPart): { minY: number; minZ: number } {
  const s = p.size;
  const hy =
    p.kind === 'cyl' || p.kind === 'cone'
      ? (s[1] ?? s[0]) / 2
      : p.kind === 'dome'
        ? 0
        : p.kind === 'ball'
          ? (s[1] ?? s[0])
          : p.kind === 'sheet'
            ? (s[1] ?? s[0]) / 2
            : (s[1] ?? s[0]) / 2;
  const hz =
    p.kind === 'cyl' || p.kind === 'cone'
      ? (s[2] ?? s[0])
      : p.kind === 'dome' || p.kind === 'ball'
        ? (s[2] ?? s[0])
        : p.kind === 'sheet'
          ? 0.01
          : (s[2] ?? s[0]) / 2;
  return { minY: p.at[1] - hy, minZ: p.at[2] - hz };
}

// 1. Validate every DressItemDef
for (const [id, item] of DRESS_ITEMS) {
  if (!item.parts.length) {
    issues.push(`item '${id}' has no parts`);
    continue;
  }
  let minY = Infinity;
  let minZ = Infinity;
  let tris = 0;
  for (const p of item.parts) {
    for (const v of p.size) {
      if (!(v > 0)) issues.push(`item '${id}' has non-positive dimension in ${p.kind}`);
    }
    const mult = p.mirrorX && p.at[0] !== 0 ? 2 : 1;
    tris += TRIS_PER_KIND[p.kind] * mult;
    const b = partBounds(p);
    if (b.minY < minY) minY = b.minY;
    if (b.minZ < minZ) minZ = b.minZ;
  }
  if (tris > 260) issues.push(`item '${id}' exceeds tri budget (${tris} > 260)`);
  if (item.mount === 'floor' || item.mount === 'scatter') {
    if (minY < -0.05 || minY > 0.08)
      issues.push(`item '${id}' (${item.mount}) is not grounded at y=0 (minY=${minY.toFixed(3)})`);
  } else if (item.mount === 'wall') {
    if (minZ < -0.05 || minZ > 0.08)
      issues.push(`item '${id}' (wall) is not flush to wall z=0 (minZ=${minZ.toFixed(3)})`);
  }
}

// 2. Validate every DressingKit & its resolved rules
for (const [id] of DRESSING_KITS) {
  const res = resolveDressingKit(id);
  if (!res) {
    issues.push(`kit '${id}' failed to resolve`);
    continue;
  }
  for (const r of res.walls) {
    const it = DRESS_ITEMS.get(r.item);
    if (!it) issues.push(`kit '${id}' wall rule references unknown item '${r.item}'`);
    else if (it.mount !== 'wall')
      issues.push(`kit '${id}' wall rule uses non-wall item '${r.item}'`);
  }
  for (const r of res.edges) {
    const it = DRESS_ITEMS.get(r.item);
    if (!it) issues.push(`kit '${id}' edge rule references unknown item '${r.item}'`);
    else if (it.mount !== 'floor')
      issues.push(`kit '${id}' edge rule uses non-floor item '${r.item}'`);
  }
  for (const r of res.islands) {
    const it = DRESS_ITEMS.get(r.item);
    if (!it) issues.push(`kit '${id}' island rule references unknown item '${r.item}'`);
    else if (it.mount !== 'floor')
      issues.push(`kit '${id}' island rule uses non-floor item '${r.item}'`);
  }
  for (const r of res.scatter) {
    const it = DRESS_ITEMS.get(r.item);
    if (!it) issues.push(`kit '${id}' scatter rule references unknown item '${r.item}'`);
    else if (it.mount !== 'scatter')
      issues.push(`kit '${id}' scatter rule uses non-scatter item '${r.item}'`);
  }
}

// 3. Cross-check ROOM_KITS and chapter areaStyles dressing references
for (const [rid, rk] of ROOM_KITS) {
  if (rk.dressing && !DRESSING_KITS.has(rk.dressing))
    issues.push(`RoomKit '${rid}' references unknown DressingKit '${rk.dressing}'`);
}
for (let i = 0; i < CHAPTERS.length; i++) {
  const L = getLevel(i);
  for (const z of L.def.areaOverrides ?? []) {
    if (z.dressing && !DRESSING_KITS.has(z.dressing))
      issues.push(`chapter ${L.def.id} areaStyle references unknown DressingKit '${z.dressing}'`);
  }
}

if (issues.length) {
  console.error(`FAIL check:dressing (${issues.length} issue(s)):`);
  for (const msg of issues) console.error(`  - ${msg}`);
  process.exit(1);
}

console.log(
  `OK   check:dressing (${DRESS_ITEMS.size} items, ${DRESSING_KITS.size} kits, 0 issues)`,
);
