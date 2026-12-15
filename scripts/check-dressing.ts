// Static linter for declarative Set-Dressing Kits (client/src/dressing/).
// Checks item grounding (rotated AABB, floor at y=0, wall flush at z=0), tri budget (incl. ink hulls),
// kit inheritance, $slot resolution & contrast, wall height vs minHeight, rule numeric bounds,
// and cross-references from BUILDING_SKINS, ROOM_KITS, and chapters.
// Usage: npm run check:dressing
import { F } from '../shared/level';
import { supplyRuns } from '../client/src/dressing/refuge';
import { TILE, STOREY } from '../shared/constants';
import { CHAPTERS, getLevel } from '../shared/chapters';
import { BUILDING_SKINS } from '../shared/prefabs';
import { ROOM_KITS } from '../shared/rooms';
import {
  DRESS_ITEMS,
  DRESSING_KITS,
  dressItemMaxY,
  resolveDressColor,
  resolveDressingKit,
  type DressPart,
} from '../client/src/dressing/index';

const issues: string[] = [];
const DEG = Math.PI / 180;

const TRIS_PER_KIND: Record<DressPart['kind'], number> = {
  box: 12,
  glow: 12,
  sheet: 2,
  cyl: 28,
  cone: 21,
  dome: 28,
  ball: 36,
};

function hasOutline(p: DressPart): boolean {
  if (p.kind === 'glow' || p.kind === 'sheet') return false;
  return p.outline !== 'none';
}

function rotatedHalfY(
  hx: number,
  hy: number,
  hz: number,
  rx: number,
  ry: number,
  rz: number,
): number {
  if (rx === 0 && ry === 0 && rz === 0) return hy;
  const cx = Math.cos(rx),
    sx = Math.sin(rx);
  const cy = Math.cos(ry),
    sy = Math.sin(ry);
  const cz = Math.cos(rz),
    sz = Math.sin(rz);
  const m10 = sx * sy * cz + cx * sz;
  const m11 = -sx * sy * sz + cx * cz;
  const m12 = -sx * cy;
  return Math.abs(m10) * hx + Math.abs(m11) * hy + Math.abs(m12) * hz;
}

function rotatedHalfZ(
  hx: number,
  hy: number,
  hz: number,
  rx: number,
  ry: number,
  rz: number,
): number {
  if (rx === 0 && ry === 0 && rz === 0) return hz;
  const cx = Math.cos(rx),
    sx = Math.sin(rx);
  const cy = Math.cos(ry),
    sy = Math.sin(ry);
  const cz = Math.cos(rz),
    sz = Math.sin(rz);
  const m20 = -cx * sy * cz + sx * sz;
  const m21 = cx * sy * sz + sx * cz;
  const m22 = cx * cy;
  return Math.abs(m20) * hx + Math.abs(m21) * hy + Math.abs(m22) * hz;
}

function partBounds(p: DressPart): { minY: number; minZ: number } {
  const s = p.size;
  const hx =
    p.kind === 'cyl' || p.kind === 'cone' || p.kind === 'dome' || p.kind === 'ball'
      ? s[0]
      : s[0] / 2;
  const hy =
    p.kind === 'dome'
      ? (s[1] ?? s[0]) / 2
      : p.kind === 'ball'
        ? (s[1] ?? s[0])
        : (s[1] ?? s[0]) / 2;
  const hz =
    p.kind === 'cyl' || p.kind === 'cone' || p.kind === 'dome' || p.kind === 'ball'
      ? (s[2] ?? s[0])
      : p.kind === 'sheet'
        ? 0.01
        : (s[2] ?? s[0]) / 2;
  const [rx, ry, rz] = p.rot ? [p.rot[0] * DEG, p.rot[1] * DEG, p.rot[2] * DEG] : [0, 0, 0];
  const ryHalf = rotatedHalfY(hx, hy, hz, rx, ry, rz);
  const rzHalf = rotatedHalfZ(hx, hy, hz, rx, ry, rz);
  const cy = p.kind === 'dome' ? p.at[1] + hy : p.at[1];
  return { minY: cy - ryHalf, minZ: p.at[2] - rzHalf };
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
    const outlineMult = hasOutline(p) ? 2 : 1;
    tris += TRIS_PER_KIND[p.kind] * mult * outlineMult;
    const b = partBounds(p);
    if (b.minY < minY) minY = b.minY;
    if (b.minZ < minZ) minZ = b.minZ;
  }
  if (tris > 260) issues.push(`item '${id}' exceeds tri budget (${tris} > 260 incl. ink hulls)`);
  if (item.mount === 'floor' || item.mount === 'scatter') {
    if (minY < -0.04 || minY > 0.03)
      issues.push(`item '${id}' (${item.mount}) is not grounded at y=0 (minY=${minY.toFixed(3)})`);
  } else if (item.mount === 'wall') {
    if (minZ < -0.04 || minZ > 0.05)
      issues.push(`item '${id}' (wall) is not flush to wall z=0 (minZ=${minZ.toFixed(3)})`);
  }
}

// 2. Validate every DressingKit & its resolved rules
for (const [id] of DRESSING_KITS) {
  let res;
  try {
    res = resolveDressingKit(id);
  } catch (err) {
    issues.push(`kit '${id}' threw: ${err instanceof Error ? err.message : String(err)}`);
    continue;
  }
  if (!res) {
    issues.push(`kit '${id}' failed to resolve`);
    continue;
  }
  if (!(res.density > 0 && res.density <= 3)) {
    issues.push(`kit '${id}' density out of range (${res.density})`);
  }

  const services = res.services;
  if (services) {
    if (!services.fittings.length || !services.signs.length)
      issues.push(id + ' needs mount choices');
    if (services.density !== undefined && (services.density < 0 || services.density > 1))
      issues.push(id + ' service density out of range');
    for (const overrides of services.bays ?? [])
      for (const key of Object.keys(overrides))
        if (!Number.isInteger(+key)) issues.push(id + ' invalid service bay ' + key);
  }
  const usedSlots = new Set<string>();
  const validateItemSlots = (itemName: string, tintable = false) => {
    const it = DRESS_ITEMS.get(itemName);
    if (!it) return;
    for (const p of it.parts) {
      if (typeof p.color === 'string' && p.color.startsWith('$')) {
        const key = p.color.slice(1);
        usedSlots.add(key);
        if (
          !(key in res.slots) &&
          !(it.slots && key in it.slots) &&
          !(tintable && key === 'primary')
        ) {
          issues.push(`kit '${id}' item '${itemName}' has unresolved color slot '${p.color}'`);
        }
      }
    }
    // Check contrast on caution_sign (background vs stripe)
    if (itemName === 'caution_sign') {
      const bg = resolveDressColor('$signBg', res.slots, it.slots);
      const st = resolveDressColor('$signStripe', res.slots, it.slots);
      if (bg === st) {
        issues.push(
          `kit '${id}' caution_sign has identical signBg and signStripe color (0x${bg.toString(16)})`,
        );
      }
    }
  };

  for (const r of res.walls) {
    const it = DRESS_ITEMS.get(r.item);
    if (!it) {
      issues.push(`kit '${id}' wall rule references unknown item '${r.item}'`);
      continue;
    }
    if (it.mount !== 'wall') issues.push(`kit '${id}' wall rule uses non-wall item '${r.item}'`);
    if (r.chance !== undefined && !(r.chance > 0 && r.chance <= 1))
      issues.push(`kit '${id}' wall rule '${r.item}' invalid chance ${r.chance}`);
    if (r.spacing !== undefined && r.spacing < 1)
      issues.push(`kit '${id}' wall rule '${r.item}' invalid spacing ${r.spacing}`);
    const maxY = dressItemMaxY(it) + (r.yOffset ?? 0);
    const minH = r.minHeight ?? 2.4;
    if (maxY > minH + 0.02) {
      issues.push(
        `kit '${id}' wall rule '${r.item}' reaches ${maxY.toFixed(2)} m > minHeight ${minH.toFixed(2)} m`,
      );
    }
    validateItemSlots(r.item);
  }
  for (const r of res.edges) {
    const it = DRESS_ITEMS.get(r.item);
    if (!it) {
      issues.push(`kit '${id}' edge rule references unknown item '${r.item}'`);
      continue;
    }
    if (it.mount !== 'floor') issues.push(`kit '${id}' edge rule uses non-floor item '${r.item}'`);
    if (r.chance !== undefined && !(r.chance > 0 && r.chance <= 1))
      issues.push(`kit '${id}' edge rule '${r.item}' invalid chance ${r.chance}`);
    if (r.spacing !== undefined && r.spacing < 1)
      issues.push(`kit '${id}' edge rule '${r.item}' invalid spacing ${r.spacing}`);
    if (r.inset !== undefined && r.inset < 0)
      issues.push(`kit '${id}' edge rule '${r.item}' invalid inset ${r.inset}`);
    validateItemSlots(r.item);
  }
  for (const r of res.islands) {
    const it = DRESS_ITEMS.get(r.item);
    if (!it) {
      issues.push(`kit '${id}' island rule references unknown item '${r.item}'`);
      continue;
    }
    if (it.mount !== 'floor')
      issues.push(`kit '${id}' island rule uses non-floor item '${r.item}'`);
    if (r.count !== undefined && r.count < 0)
      issues.push(`kit '${id}' island rule '${r.item}' invalid count ${r.count}`);
    if (r.minWallDist !== undefined && r.minWallDist < 0)
      issues.push(`kit '${id}' island rule '${r.item}' invalid minWallDist ${r.minWallDist}`);
    validateItemSlots(r.item);
  }
  for (const r of res.scatter) {
    const it = DRESS_ITEMS.get(r.item);
    if (!it) {
      issues.push(`kit '${id}' scatter rule references unknown item '${r.item}'`);
      continue;
    }
    if (it.mount !== 'scatter')
      issues.push(`kit '${id}' scatter rule uses non-scatter item '${r.item}'`);
    if (r.chance !== undefined && !(r.chance > 0 && r.chance <= 1))
      issues.push(`kit '${id}' scatter rule '${r.item}' invalid chance ${r.chance}`);
    validateItemSlots(r.item, Boolean(r.tints?.length));
  }

  // Flag slots declared directly on this kit that none of its rules reference
  const ownSlots = DRESSING_KITS.get(id)?.slots;
  if (ownSlots) {
    for (const k of Object.keys(ownSlots)) {
      if (!usedSlots.has(k)) {
        issues.push(`kit '${id}' declares unused slot '${k}'`);
      }
    }
  }
}

// 3. Cross-check BUILDING_SKINS, ROOM_KITS, and chapter areaStyles dressing references
for (const sk of BUILDING_SKINS) {
  for (const [role, rm] of Object.entries(sk.rooms)) {
    if (rm.dressing && !DRESSING_KITS.has(rm.dressing)) {
      issues.push(
        `BuildingSkin '${sk.id}.${role}' references unknown DressingKit '${rm.dressing}'`,
      );
    }
  }
}
for (const [rid, rk] of ROOM_KITS) {
  if (rk.dressing && !DRESSING_KITS.has(rk.dressing))
    issues.push(`RoomKit '${rid}' references unknown DressingKit '${rk.dressing}'`);
}
let runs = 0,
  stations = 0;
for (let i = 0; i < CHAPTERS.length; i++) {
  const L = getLevel(i);
  const d = L.def;
  const occupied = new Set<number>();
  const wall = d.floor.map((f, n) => (f === F.NONE && !d.air[n] ? 1 : 0));
  const shut = wall.map((_, n) => (d.doorCell[n] >= 0 ? 1 : 0));
  const placed = supplyRuns(d, wall, shut);
  for (const { items, dx, dz, x, y, z } of placed) {
    if (!items.length || items.length > 4) issues.push(d.id + ' invalid bedding length');
    for (const { n, p, yaw, goods } of items) {
      const u = (p.x - x) * dz - (p.z - z) * dx,
        v = (p.x - x) * dx + (p.z - z) * dz;
      if (
        occupied.has(n) ||
        p.y !== y ||
        !Number.isFinite(yaw) ||
        d.floor[n] !== F.SAFE ||
        shut[n] ||
        d.ramp[n] ||
        d.propCell[n] ||
        Math.abs(v) > 0.14 ||
        Math.abs(u) > ((items.length - 1) * TILE) / 2 + 0.01
      )
        issues.push(d.id + ' misaligned supply ' + p.id);
      const rear = n - dx - dz * d.W;
      if (goods && (!wall[rear] || shut[rear])) issues.push(d.id + ' unsafe backdrop at ' + n);
      occupied.add(n);
    }
  }
  runs += placed.length;
  stations += occupied.size;
  for (const p of d.pickups) {
    const n =
      (Math.round(p.y / STOREY) * d.H + Math.floor(p.z / TILE)) * d.W + Math.floor(p.x / TILE);
    if (
      p.kind !== 'obj' &&
      p.kind !== 'item' &&
      d.floor[n] === F.SAFE &&
      !shut[n] &&
      !d.propCell[n] &&
      !d.ramp[n] &&
      p.x % TILE === TILE / 2 &&
      p.z % TILE === TILE / 2 &&
      !occupied.has(n)
    )
      issues.push(d.id + ' missing supply ' + p.id);
  }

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
  `OK   check:dressing (${DRESS_ITEMS.size} items, ${DRESSING_KITS.size} kits, ${stations} supplies on ${runs} sheets, 0 issues)`,
);
