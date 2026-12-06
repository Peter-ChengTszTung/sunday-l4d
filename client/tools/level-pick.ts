// Game-aware picking for the level viewer: turns a spot (from a ray through a pixel, or given in metres) into what
// the game knows about it: tile, storey, node, floor, walkability, wall, stairs, door, prop, the nearest pickup and
// the quest steps whose area holds it. The ray is the game's own collision ray (Level.ray: what stops a bullet),
// so a pick lands on what the rules say is there, not on a mesh.
import {
  FLOOR_NAMES,
  WALL,
  F,
  cellOf,
  type Level,
  type Door,
  type Pickup,
} from '../../shared/level';
import { STOREY, TILE } from '../../shared/constants';
import { t } from '../src/i18n';

/** A short label of the viewer's own: its dictionary key carries a "lv: " prefix, to keep it apart from game strings. */
export const tl = (en: string): string => t(`lv: ${en}`).replace(/^lv: /, '');

const WALL_NAMES = Object.fromEntries(Object.entries(WALL).map(([k, v]) => [v, k.toLowerCase()]));
const RAMP_NAMES = ['', '+x', '-x', '+z', '-z'];
/** How near (metres) a pickup must be to be listed. */
const PICKUP_RANGE = 3;

export interface PickInfo {
  /** The point asked about (metres). */
  point: { x: number; y: number; z: number };
  tile: { x: number; z: number };
  storey: number;
  node: number;
  inBounds: boolean;
  floor: string;
  /** Floor height of the node at the point (metres). */
  floorY: number;
  walkable: boolean;
  /** Not walkable, or behind a door that is shut under the viewer's current door mask. */
  blocked: boolean;
  air: boolean;
  wall?: { kind: string; height: number };
  ramp?: { dir: string; ladder: boolean; lo: number; hi: number };
  door?: { id: number; kind: string; label?: string; open: boolean };
  prop?: { type: string; x: number; z: number; w: number; d: number };
  pickup?: {
    id: number;
    kind: string;
    label?: string;
    look?: string;
    group?: string;
    dist: number;
  };
  /** Steps whose area holds the point. */
  steps: { index: number; kind: string; objective: string }[];
}

/** Everything the game knows about node `n`, seen from point (x, y, z) inside it. */
export function describe(
  L: Level,
  n: number,
  x: number,
  y: number,
  z: number,
  doorMask: number,
): PickInfo {
  const def = L.def,
    tx = cellOf(x),
    tz = cellOf(z),
    inBounds = L.inBounds(tx, tz),
    lv = L.lvOf(n),
    f = def.floor[n];
  const info: PickInfo = {
    point: { x, y, z },
    tile: { x: tx, z: tz },
    storey: lv,
    node: n,
    inBounds,
    floor: FLOOR_NAMES[f] ?? `#${f}`,
    floorY: L.heightAt(n, x, z),
    walkable: inBounds && L.walkable(n),
    blocked: !inBounds || L.blocked(n, doorMask),
    air: def.air[n] === 1,
    steps: [],
  };
  if (!inBounds) return info;
  if (f === F.NONE && !def.air[n])
    info.wall = { kind: WALL_NAMES[def.wallKind[n]] ?? '?', height: def.wallH[n] };
  if (def.ramp[n])
    info.ramp = {
      dir: RAMP_NAMES[def.ramp[n]],
      ladder: def.ladder[n] === 1,
      lo: def.rampLo[n],
      hi: def.rampHi[n],
    };
  const d = def.doorCell[n];
  if (d >= 0)
    info.door = doorInfo(
      def.doors.find((o) => o.id === d),
      d,
      doorMask,
    );
  const prop = def.props.find(
    (p) => (p.lv ?? 0) === lv && tx >= p.x && tx < p.x + p.w && tz >= p.z && tz < p.z + p.d,
  );
  if (prop) info.prop = { type: prop.type, x: prop.x, z: prop.z, w: prop.w, d: prop.d };
  const pk = nearestPickup(L, x, y, z);
  if (pk) info.pickup = pk;
  def.steps.forEach((s, index) => {
    const r = s.area;
    if (r && tx >= r.x0 && tx <= r.x1 && tz >= r.z0 && tz <= r.z1 && (r.lv ?? 0) === lv)
      info.steps.push({ index, kind: s.kind, objective: s.objective });
  });
  return info;
}

function doorInfo(d: Door | undefined, id: number, mask: number): PickInfo['door'] {
  return { id, kind: d?.kind ?? '?', label: d?.label, open: !!((mask >>> id) & 1) };
}

function nearestPickup(L: Level, x: number, y: number, z: number): PickInfo['pickup'] {
  let best: Pickup | null = null,
    bd = PICKUP_RANGE;
  for (const p of L.def.pickups) {
    // Pickups float about 0.75 m over their floor: measure to the nearer of the two.
    const d = Math.hypot(p.x - x, Math.min(Math.abs(p.y - y), Math.abs(p.y + 0.75 - y)), p.z - z);
    if (d < bd) {
      bd = d;
      best = p;
    }
  }
  return best
    ? {
        id: best.id,
        kind: best.kind,
        label: best.label,
        look: best.look,
        group: best.group,
        dist: bd,
      }
    : undefined;
}

/** Describe the spot at metres (x, z) on storey `lv` (no ray: for scripts and the minimap). */
export function pickAt(L: Level, x: number, z: number, lv: number, doorMask: number): PickInfo {
  const tx = Math.max(0, Math.min(L.W - 1, cellOf(x))),
    tz = Math.max(0, Math.min(L.H - 1, cellOf(z))),
    k = Math.max(0, Math.min(L.levels - 1, lv | 0)),
    n = L.node(tx, tz, k);
  return describe(L, n, x, L.heightAt(n, x, z), z, doorMask);
}

/** Top of the wall column at tile (tx, tz) as it is drawn (metres), or -1 if no storey of the tile is a wall. */
function wallTop(L: Level, tx: number, tz: number): number {
  let top = -1;
  for (let k = 0; k < L.levels; k++) {
    const n = L.node(tx, tz, k);
    if (L.def.floor[n] === F.NONE && !L.def.air[n])
      top = Math.max(top, L.def.wallH[n], k === 0 ? 0 : -1);
  }
  return top;
}

/**
 * Where a ray from `o` along unit `d` first meets the level, described. Null: it leaves the map without hitting
 * anything. `cutY`: with the cutaway on, nothing above this height counts (the ray starts under it).
 */
export function pickRay(
  L: Level,
  o: readonly [number, number, number],
  d: readonly [number, number, number],
  doorMask: number,
  cutY = Infinity,
): PickInfo | null {
  let [ox, oy, oz] = o;
  const [dx, dy, dz] = d;
  // Level.ray gives up at once outside the map: bring the start to where the ray enters the map's box, and under
  // the cutaway's plane.
  let t0 = 0;
  const X = L.W * TILE,
    Z = L.H * TILE,
    enter = (p: number, v: number, hi: number): boolean => {
      if (p >= 0 && p <= hi) return true;
      if (v === 0 || (p < 0 && v < 0) || (p > hi && v > 0)) return false;
      t0 = Math.max(t0, ((p < 0 ? 0 : hi) - p) / v);
      return true;
    };
  if (!enter(ox, dx, X) || !enter(oz, dz, Z)) return null;
  if (oy > cutY) {
    if (dy >= 0) return null;
    t0 = Math.max(t0, (cutY - oy) / dy);
  }
  t0 += t0 > 0 ? 0.01 : 0;
  ox += dx * t0;
  oy += dy * t0;
  oz += dz * t0;
  if (!L.inBounds(cellOf(ox), cellOf(oz))) return null;

  const MAX = 900;
  let t = L.ray(ox, oy, oz, dx, dy, dz, MAX, doorMask);
  // On a flat map the game's walls are sky-high (nothing is ever above them). From overhead that would stop the
  // ray in mid air over a building: carry on down to the roof as it is drawn.
  for (let i = 0; L.levels === 1 && cutY === Infinity && i < 400 && t < MAX; i++) {
    const px = ox + dx * (t + 0.02),
      py = oy + dy * t,
      pz = oz + dz * (t + 0.02),
      tx = cellOf(px),
      tz = cellOf(pz);
    if (!L.inBounds(tx, tz)) return null;
    const top = wallTop(L, tx, tz);
    if (top < 0 || py <= Math.max(top, 0.05) + 0.05) break;
    if (dy < 0) {
      const tr = t + (top - py) / dy; // where the ray comes down to the roof
      if (cellOf(ox + dx * tr) === tx && cellOf(oz + dz * tr) === tz) {
        t = tr;
        break;
      }
    }
    // Over this roof and out the other side: on from the next tile.
    let s = t + 0.05;
    while (s < MAX && cellOf(ox + dx * s) === tx && cellOf(oz + dz * s) === tz) s += 0.25;
    const nx = ox + dx * s,
      ny = oy + dy * s,
      nz = oz + dz * s;
    if (!L.inBounds(cellOf(nx), cellOf(nz))) return null;
    t = s + L.ray(nx, ny, nz, dx, dy, dz, MAX - s, doorMask);
  }
  if (t >= MAX) return null;
  // A hit lies exactly on a face, often on a tile boundary: step a little along the ray to land inside the thing hit.
  const x = ox + dx * (t + 0.02),
    z = oz + dz * (t + 0.02),
    y = oy + dy * t,
    tx = cellOf(x),
    tz = cellOf(z);
  if (!L.inBounds(tx, tz)) return null;
  // The storey: a wall, door or prop by the height hit; a floor by the surface there.
  let n = L.node(tx, tz, L.storeyOf(y - 0.3));
  const solid = (m: number) => L.def.solid[m] === 1 || L.def.doorCell[m] >= 0;
  if (!solid(n)) {
    const f = L.nodeAt(x, y + 0.1, z);
    if (L.walkable(f) || L.def.floor[f] !== F.NONE) n = f;
  }
  return describe(L, n, x, y, z, doorMask);
}

const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const n2 = (v: number) => v.toFixed(2);

/** The info card's HTML (rows of label / value). */
export function infoHtml(i: PickInfo): string {
  const rows: [string, string][] = [];
  const yes = (b: boolean, on: string, off: string) =>
    `<span class="${b ? 'ok' : 'bad'}">${esc(b ? on : off)}</span>`;
  rows.push([
    t('tile'),
    `<b>${i.tile.x}, ${i.tile.z}</b> · ${esc(tl('storey'))} <b>${i.storey}</b>${i.inBounds ? '' : ` <span class="bad">${esc(tl('off the map'))}</span>`}`,
  ]);
  rows.push([tl('node'), String(i.node)]);
  rows.push([tl('point'), `${n2(i.point.x)}, ${n2(i.point.y)}, ${n2(i.point.z)} m`]);
  rows.push([
    t('floor'),
    `${esc(t(`floor: ${i.floor}`).replace(/^floor: /, ''))}${i.air ? ` (${esc(tl('air'))})` : ''} · y ${n2(i.floorY)} m`,
  ]);
  rows.push([
    tl('walk'),
    `${yes(i.walkable, tl('walkable'), tl('solid'))} · ${yes(!i.blocked, tl('open'), tl('blocked'))}`,
  ]);
  if (i.wall)
    rows.push([tl('wall'), `${esc(i.wall.kind)} · ${esc(tl('top'))} ${n2(i.wall.height)} m`]);
  if (i.ramp)
    rows.push([
      i.ramp.ladder ? tl('ladder') : tl('stairs'),
      `${i.ramp.dir} · ${n2(i.ramp.lo)} → ${n2(i.ramp.hi)} m`,
    ]);
  if (i.door)
    rows.push([
      tl('door'),
      `#${i.door.id} ${esc(i.door.kind)}${i.door.label ? ` “${esc(t(i.door.label))}”` : ''} · ${yes(i.door.open, tl('open'), tl('shut'))}`,
    ]);
  if (i.prop)
    rows.push([
      t('prop'),
      `<b>${esc(i.prop.type)}</b> @ ${i.prop.x}, ${i.prop.z} · ${i.prop.w}×${i.prop.d}`,
    ]);
  if (i.pickup) {
    const p = i.pickup,
      extra = [p.look, p.group && `${tl('group')} ${p.group}`].filter(Boolean).join(', ');
    rows.push([
      t('pickup'),
      `#${p.id} <b>${esc(p.kind)}</b>${p.label ? ` “${esc(t(p.label))}”` : ''}${extra ? ` (${esc(extra)})` : ''} · ${n2(p.dist)} m`,
    ]);
  }
  for (const s of i.steps)
    rows.push([
      `${tl('step')} ${s.index}`,
      `${esc(t(`step: ${s.kind}`).replace(/^step: /, ''))}: ${esc(t(s.objective))}`,
    ]);
  return rows.map(([k, v]) => `<div class="k">${esc(k)}</div><div class="v">${v}</div>`).join('');
}

/** Corner points (metres) of a tile on its storey, for the pick outline. */
export function tileCorners(L: Level, n: number): [number, number, number][] {
  const x0 = L.nodeX(n) * TILE,
    z0 = L.nodeZ(n) * TILE,
    x1 = x0 + TILE,
    z1 = z0 + TILE,
    e = 0.001,
    wall = L.def.floor[n] === F.NONE && !L.def.air[n],
    y = (px: number, pz: number) =>
      (wall ? Math.max(L.def.wallH[n], L.lvOf(n) * STOREY) : L.heightAt(n, px, pz)) + 0.06;
  return [
    [x0, y(x0 + e, z0 + e), z0],
    [x1, y(x1 - e, z0 + e), z0],
    [x1, y(x1 - e, z1 - e), z1],
    [x0, y(x0 + e, z1 - e), z1],
  ];
}
