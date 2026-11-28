// Burst-room side doors and their look-alikes (docs/burst-rooms.html). A chapter has a few real ones
// (Door.kind 'side', each a BurstRoom candidate) among many FakeDoors, and nothing may tell them apart:
// both are placed by the one `place()` below, from the same frame and leaf geometry, with the same
// materials' shading. A fake's leaves are baked into the chunk batches with its frame; a real door's
// two leaves are instances (one draw for every leaf on the map, one for their ink), so they can fly off.
import * as pc from 'playcanvas';
import { TILE, CEIL_H, STOREY } from '../../shared/constants';
import { F, type RampDir, type Rect } from '../../shared/level';
import { type Geo, box, sphere, make, merge, trs } from './geo';
import { device, Batch, INK, rgb, meshEntity, toonInstMat, toonInstSolid, inkBackInst, INST_FORMAT, INST_FLOATS } from './gfx';
import type { Ctx, Storeys } from './worldkit';

const T = TILE;
/** Frame: jamb width, how far it stands out of the wall, and the leaves' height (the header fills the rest up to the ceiling). */
const JAMB = 0.16, PROUD = 0.2, LEAF_H = 3.2;
/** What the header keeps of a door shorter than that (on a wall lower than a storey), and the least such a door gets. */
const HEADER_MIN = 0.55, DOOR_MIN = 2.2;
/** Leaf: half its thickness, the plane it hangs in (out from the wall face), and how high its middle lies once it is flat on the floor. */
const HALF = 0.03, HANG = 0.11, FLAT_Y = 0.09;
const WOOD_DARK = 0x7a5235, WOOD = 0xa0743f, WOOD_LIGHT = 0xb5894f, BRASS = 0xd8b45a;
const UNIT = box();

interface Parts { solid: Geo[]; hull: Geo[] }
/** A box and its ink hull (`t` thick; `hy0`/`hy1` keep the hull off a floor or a ceiling it would share a plane with). */
function part(out: Parts, color: number, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, t = 0.03, hy0 = -1e9, hy1 = 1e9): void {
  out.solid.push(make(UNIT, color, trs((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, 0, 0, 0, x1 - x0, y1 - y0, z1 - z0)));
  const a = Math.max(y0 - t, hy0), b = Math.min(y1 + t, hy1);
  out.hull.push(make(UNIT, 0xffffff, trs((x0 + x1) / 2, (a + b) / 2, (z0 + z1) / 2, 0, 0, 0, x1 - x0 + 2 * t, b - a, z1 - z0 + 2 * t)));
}
const done = (p: Parts): { solid: Geo; hull: Geo } => ({ solid: merge(p.solid), hull: merge(p.hull) });

/**
 * The fixed part, in door space (origin: the middle of the opening on the floor, in the wall face; +z out of the
 * wall, x along it): two jambs and a boarded header up to `top`. It covers the whole opening with the leaves, and
 * is deep enough to swallow the threshold frame arch.ts builds in a real doorway, so a fake hides the same wall.
 */
function frameGeo(w: number, top: number, lh: number): { solid: Geo; hull: Geo } {
  const p: Parts = { solid: [], hull: [] }, h = w / 2, lo = 0.02, hi = top - 0.015;
  for (const s of [-1, 1]) part(p, WOOD_DARK, s < 0 ? -h : h - JAMB, s < 0 ? -h + JAMB : h, 0, lh, -0.02, PROUD, 0.03, lo, hi);
  part(p, WOOD_DARK, -h, h, lh, top, -0.02, PROUD, 0.03, lo, hi);
  if (top - lh > 0.7 && w > 1.6) part(p, WOOD, -h + 0.45, h - 0.45, lh + 0.22, top - 0.26, PROUD - 0.01, PROUD + 0.02, 0.02);
  return done(p);
}
/**
 * One leaf `lw` wide, origin at the middle of its foot, in its own mid-plane. The same both faces and with its
 * dark meeting stile and handle on the +x edge, so the other leaf of the pair is this one turned half round.
 */
function leafGeo(lw: number, lh: number): { solid: Geo; hull: Geo } {
  const p: Parts = { solid: [], hull: [] }, h = lw / 2;
  part(p, WOOD, -h - 0.01, h - 0.02, 0, lh, -HALF, HALF, 0.03, 0.02);
  part(p, INK, h - 0.02, h + 0.002, 0, lh, -HALF - 0.004, HALF + 0.004, 0.012, 0.02);
  for (const s of [-1, 1]) {
    const z0 = s < 0 ? -HALF - 0.02 : HALF, z1 = s < 0 ? -HALF : HALF + 0.02;
    part(p, WOOD_LIGHT, -h + 0.2, h - 0.26, 0.32, 1.42, z0, z1, 0.02);
    part(p, WOOD_LIGHT, -h + 0.2, h - 0.26, 1.72, lh - 0.28, z0, z1, 0.02);
    part(p, BRASS, h - 0.19, h - 0.11, 1.42, 1.72, s < 0 ? -HALF - 0.06 : HALF, s < 0 ? -HALF : HALF + 0.06, 0.018);
  }
  return done(p);
}

interface Place { /** Door space to world. */ m: pc.Mat4; w: number; /** Top of the frame and of the leaves, above the floor. */ top: number; lh: number; base: number; /** Unit vector out of the wall. */ dx: number; dz: number; cx: number; cz: number }
function placeOf(r: Rect, lv: number, face: RampDir, top: number): Place {
  const dx = face === '+x' ? 1 : face === '-x' ? -1 : 0, dz = face === '+z' ? 1 : face === '-z' ? -1 : 0;
  const cx = (dx > 0 ? r.x1 + 1 : dx < 0 ? r.x0 : (r.x0 + r.x1 + 1) / 2) * T, cz = (dz > 0 ? r.z1 + 1 : dz < 0 ? r.z0 : (r.z0 + r.z1 + 1) / 2) * T;
  const base = lv * STOREY;
  return { m: trs(cx, base, cz, 0, Math.atan2(dx, dz), 0), top, lh: leafHeight(top), w: (dx ? r.z1 - r.z0 + 1 : r.x1 - r.x0 + 1) * T, base, dx, dz, cx, cz };
}

/** How high above its floor a side door's frame ends on a full-height wall: the ceiling (hung 3 cm low under a storey). */
export const sideDoorTop = (levels: number): number => CEIL_H - (levels > 1 ? 0.03 : 0);
const leafHeight = (top: number): number => Math.min(LEAF_H, top - HEADER_MIN);
const DIR_OF: Record<RampDir, number> = { '+x': 0, '-x': 1, '+z': 2, '-z': 3 };

/**
 * The world as it looks while every burst-room door is shut, for whatever draws walls, their shadows and the
 * light on them (arch.ts, ground.ts, atmo.ts): a real door's tiles are carved floor, a look-alike's are
 * wall, and nothing drawn may know the difference. Here both are wall.
 * - `S`: `ctx.S`, but with each real door tile a wall as tall as the wall it was cut from (the lintel over it,
 *   where the level has one). `ctx.S` itself stays as it is: culling counts those tiles as open.
 * - `door`: 1 on the nodes of real door tiles.
 * - `cut`: per wall node and direction (index `node * 4 + dir`, +x -x +z -z), how far up from the storey's
 *   floor that face is left out, 0 for an ordinary face. The door's frame hides the wall up to its top, so the
 *   face it hangs on starts just under there, real or fake; a real door tile's other faces (across its
 *   passage) are left out up to the ceiling, and the one at its back up to the door's top (a lintel is left).
 * - `topOf`: how high above its floor the frame of a door on tiles `r` of storey `lv` ends: the ceiling, or just
 *   under the top of the wall where that is lower (a hut, a yard wall), so no door stands taller than its wall.
 */
export interface Closed { S: Storeys; door: Uint8Array; cut: Float32Array; topOf(r: Rect, lv: number): number }
const closedOf = new WeakMap<Storeys, Closed>();
export function closedStoreys(ctx: Ctx): Closed {
  let out = closedOf.get(ctx.S);
  if (out) return out;
  const { def } = ctx, { levels, WH, look } = ctx.S, N = WH * levels;
  const wall = Uint8Array.from(ctx.S.wall), base = Float32Array.from(ctx.S.base), top = Float32Array.from(ctx.S.top);
  const door = new Uint8Array(N), cut = new Float32Array(N * 4);
  const cols = new Set<number>();
  const faceOf = (d: (typeof def.doors)[number]): RampDir => def.bursts?.find((b) => b.door === d.id)?.face ?? (d.x1 - d.x0 >= d.z1 - d.z0 ? '+z' : '+x');
  for (const d of def.doors) if (d.kind === 'side') for (let z = d.z0; z <= d.z1; z++) for (let x = d.x0; x <= d.x1; x++) { door[(d.lv ?? 0) * WH + z * ctx.W + x] = 1; cols.add(z * ctx.W + x); }
  // The wall stacks of those columns again (worldkit.ts `storeysOf`), with the door tiles standing in them.
  const solid = (n: number) => door[n] === 1 || (def.floor[n] === F.NONE && !def.air[n]);
  for (const c of cols) {
    for (let k = 0; k < levels; k++) { wall[k * WH + c] = 0; base[k * WH + c] = 0; top[k * WH + c] = 0; }
    for (let k = 0; k < levels;) {
      const n = k * WH + c;
      if (!(solid(n) && (k === 0 || def.wallH[n] > 0 || door[n]))) { k++; continue; }
      // A door tile takes the wall above it (its lintel) into its stack, and joins the wall it stands on.
      let j = k + 1;
      while (j < levels && solid(j * WH + c) && (def.wallH[j * WH + c] === 0 || door[j * WH + c] || door[(j - 1) * WH + c])) j++;
      // Its height: the topmost authored one. A door tile's own counts only at the top of the stack (under a
      // lintel it is the lintel's), and there it reaches at least its ceiling.
      let h = 0;
      for (let i = k; i < j; i++) {
        const m = i * WH + c, own = def.wallH[m];
        if (!door[m]) { if (own > 0) h = own; } else if (i === j - 1) h = own > i * STOREY ? own : (i + 1) * STOREY;
      }
      const t = j < levels ? Math.min(h, j * STOREY) : h;
      for (let i = k; i < j; i++) { wall[i * WH + c] = 1; base[i * WH + c] = k * STOREY; top[i * WH + c] = t; }
      k = j;
    }
  }
  const full = sideDoorTop(levels);
  const topOf = (r: Rect, lv: number): number => {
    let h = full;
    for (let z = r.z0; z <= r.z1; z++) for (let x = r.x0; x <= r.x1; x++) {
      const n = lv * WH + z * ctx.W + x;
      if (wall[n] && top[n] - lv * STOREY < CEIL_H - 0.001) h = Math.min(h, top[n] - lv * STOREY - 0.02);
    }
    return Math.max(DOOR_MIN, h);
  };
  for (const d of def.doors) {
    if (d.kind !== 'side') continue;
    const lv = d.lv ?? 0, fd = DIR_OF[faceOf(d)], under = topOf(d, lv) - 0.05;
    for (let z = d.z0; z <= d.z1; z++) for (let x = d.x0; x <= d.x1; x++) for (let di = 0; di < 4; di++) cut[(lv * WH + z * ctx.W + x) * 4 + di] = di >> 1 === fd >> 1 ? under : CEIL_H;
  }
  for (const f of def.fakeDoors ?? []) {
    const lv = f.lv ?? 0, under = topOf(f, lv) - 0.05;
    for (let z = f.z0; z <= f.z1; z++) for (let x = f.x0; x <= f.x1; x++) cut[(lv * WH + z * ctx.W + x) * 4 + DIR_OF[f.face]] = under;
  }
  closedOf.set(ctx.S, (out = { S: { levels, WH, wall, base, top, look }, door, cut, topOf }));
  return out;
}

/** A leaf torn off its frame. `t`: seconds since the break, < 0 closed, Infinity at rest on the floor. */
interface Leaf { side: number; x: number; t: number; landed: boolean }
interface Real { id: number; p: Place; open: boolean; leaves: Leaf[]; /** Index of its first leaf in its group's instance buffer. */ at: number; group: Group; /** Clear floor in front, metres. */ clear: number }
/** Every real leaf of one width: one mesh, one instance buffer. */
interface Group { vb: pc.VertexBuffer; data: Float32Array; dirty: boolean }
interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; size: number; rx: number; ry: number; spin: number; fl: number; tint: number[] }
interface Bits { ent: pc.Entity; mi: pc.MeshInstance; vb: pc.VertexBuffer; data: Float32Array; items: Bit[]; dust: boolean }
const BITS_MAX = 96;

export interface SideDoors {
  /** Is door `id` one of these? */ has(id: number): boolean;
  /** Door `id` opens (it breaks: once, however often this is called) or is put back. `instant`: no animation, the leaves already lie on the floor. */
  set(id: number, open: boolean, instant?: boolean): void;
  update(dt: number): void;
  dispose(): void;
}

const _a = new pc.Mat4(), _b = new pc.Mat4(), _m = new pc.Mat4(), _q = new pc.Quat(), _v = new pc.Vec3(), _s = new pc.Vec3();
const DEG = Math.PI / 180;
const WOODS = [WOOD_DARK, WOOD, WOOD_LIGHT].map(rgb), DUSTS = [0xd9cfc0, 0xb8a890].map(rgb);

export function buildSideDoors(ctx: Ctx, batchFor: (x: number, z: number) => Batch): SideDoors {
  const { def } = ctx, levels = ctx.S.levels;
  // The header ends where every other door does, at the ceiling; or at the top of a wall lower than that.
  const topOf = closedStoreys(ctx).topOf;
  const frames = new Map<string, { solid: Geo; hull: Geo }>(), leafs = new Map<string, { solid: Geo; hull: Geo }>();
  /** Doors of one width and height share their geometry (and, the real ones, a draw). */
  const keyOf = (p: Place) => `${p.w}:${p.top.toFixed(3)}`;
  const frameFor = (p: Place) => { let g = frames.get(keyOf(p)); if (!g) frames.set(keyOf(p), (g = frameGeo(p.w, p.top, p.lh))); return g; };
  const leafW = (w: number) => (w - 2 * JAMB) / 2;
  const leafFor = (p: Place) => { let g = leafs.get(keyOf(p)); if (!g) leafs.set(keyOf(p), (g = leafGeo(leafW(p.w), p.lh))); return g; };
  /** A closed leaf in door space: `side` -1 is the one on -x. */
  const closed = (w: number, side: number, out: pc.Mat4): pc.Mat4 => out.setTRS(_v.set((side * leafW(w)) / 2, 0, HANG), _q.setFromEulerAngles(0, side < 0 ? 0 : 180, 0), pc.Vec3.ONE);

  /**
   * The one way a side door gets into the world, real or fake: the frame goes into the chunk's batch; each
   * closed leaf goes to `leaf` (baked into the same batch for a fake, an instance for a real door).
   */
  const place = (p: Place, leaf: (m: pc.Mat4, side: number) => void): void => {
    const b = batchFor(p.cx, p.cz), f = frameFor(p);
    b.raw(make(f.solid, undefined, p.m), make(f.hull, undefined, p.m));
    for (const side of [-1, 1]) leaf(new pc.Mat4().mul2(p.m, closed(p.w, side, _a)), side);
  };

  for (const f of def.fakeDoors ?? []) {
    const p = placeOf(f, f.lv ?? 0, f.face, topOf(f, f.lv ?? 0)), g = leafFor(p), b = batchFor(p.cx, p.cz);
    place(p, (m) => b.raw(make(g.solid, undefined, m), make(g.hull, undefined, m)));
  }

  const reals: Real[] = [], groups = new Map<string, { g: Group; n: number; p: Place }>(), byId = new Map<number, Real>();
  const pending: { key: string; m: pc.Mat4 }[] = [];
  for (const d of def.doors) {
    if (d.kind !== 'side') continue;
    const lv = d.lv ?? 0, alongX = d.x1 - d.x0 >= d.z1 - d.z0;
    const face: RampDir = def.bursts?.find((b) => b.door === d.id)?.face ?? (alongX ? '+z' : '+x');
    const p = placeOf(d, lv, face, topOf(d, lv)), key = keyOf(p);
    // How much floor lies in front of the opening (up to three tiles), for the leaves to land on.
    let clear = 3;
    for (let z = d.z0; z <= d.z1; z++) for (let x = d.x0; x <= d.x1; x++) {
      let n = 0;
      const fx = p.dx > 0 ? d.x1 : p.dx < 0 ? d.x0 : x, fz = p.dz > 0 ? d.z1 : p.dz < 0 ? d.z0 : z;
      while (n < 3 && !ctx.isWall(fx + p.dx * (n + 1), fz + p.dz * (n + 1), lv) && ctx.floorOf(fx + p.dx * (n + 1), fz + p.dz * (n + 1), lv) !== F.NONE) n++;
      clear = Math.min(clear, n);
    }
    let grp = groups.get(key);
    if (!grp) groups.set(key, (grp = { g: { vb: null as unknown as pc.VertexBuffer, data: new Float32Array(0), dirty: true }, n: 0, p }));
    const r: Real = { id: d.id, p, open: false, leaves: [], at: grp.n, group: grp.g, clear: clear * T };
    place(p, (m, side) => { r.leaves.push({ side, x: (side * leafW(p.w)) / 2, t: -1, landed: false }); pending.push({ key, m }); grp!.n++; });
    reals.push(r); byId.set(d.id, r);
  }
  const vbs: pc.VertexBuffer[] = [];
  for (const [key, grp] of groups) {
    const g = leafFor(grp.p), data = new Float32Array(grp.n * INST_FLOATS);
    let i = 0;
    for (const q of pending) if (q.key === key) { const o = i++ * INST_FLOATS; data.set(q.m.data, o); data[o + 16] = data[o + 17] = data[o + 18] = data[o + 19] = 1; }
    const vb = new pc.VertexBuffer(device, INST_FORMAT, grp.n, { usage: pc.BUFFER_DYNAMIC });
    vb.setData(data);
    vbs.push(vb);
    grp.g.vb = vb; grp.g.data = data; grp.g.dirty = false;
    const e = ctx.add(meshEntity([ctx.mesh(g.solid), ctx.mesh({ ...make(g.hull, INK), nor: [] })], [toonInstSolid, inkBackInst], undefined, 'side-leaves'));
    for (const mi of e.render!.meshInstances) mi.setInstancing(vb); // not culled: a few dozen small boxes, anywhere on the map
  }

  // ------------------------------------------------------------ splinters and dust
  const mkBits = (g: Geo, dust: boolean): Bits => {
    const vb = new pc.VertexBuffer(device, INST_FORMAT, BITS_MAX, { usage: pc.BUFFER_DYNAMIC });
    vbs.push(vb);
    const ent = ctx.add(meshEntity(ctx.mesh(g), toonInstMat, undefined, dust ? 'side-dust' : 'side-splinters'));
    const mi = ent.render!.meshInstances[0];
    mi.setInstancing(vb); mi.instancingCount = 0;
    ent.enabled = false;
    return { ent, mi, vb, data: new Float32Array(BITS_MAX * INST_FLOATS), items: [], dust };
  };
  // Made only where there is a door that can break.
  const shards = reals.length ? mkBits(make(UNIT), false) : null, puffs = reals.length ? mkBits(make(sphere(8, 6)), true) : null;
  const rnd = (a: number, b: number) => a + Math.random() * (b - a);
  const emit = (b: Bits | null, x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life: number, fl: number): void => {
    if (!b || b.items.length >= BITS_MAX) return;
    const set = b.dust ? DUSTS : WOODS;
    b.items.push({ x, y, z, vx, vy, vz, life, max: life, size, rx: rnd(0, 360), ry: rnd(0, 360), spin: rnd(-720, 720), fl, tint: set[Math.floor(Math.random() * set.length)] });
    b.ent.enabled = true;
  };
  const stepBits = (b: Bits | null, dt: number): void => {
    if (!b || !b.ent.enabled) return;
    let n = 0;
    for (let i = b.items.length - 1; i >= 0; i--) {
      const p = b.items[i];
      p.life -= dt;
      if (p.life <= 0) { b.items[i] = b.items[b.items.length - 1]; b.items.pop(); continue; }
      if (b.dust) { p.vx *= 1 - Math.min(1, dt * 3); p.vz *= 1 - Math.min(1, dt * 3); p.vy *= 1 - Math.min(1, dt * 2); }
      else {
        p.vy -= 14 * dt;
        if (p.y < p.fl + 0.04 && p.vy < 0) { p.y = p.fl + 0.04; p.vy *= -0.3; p.vx *= 0.5; p.vz *= 0.5; p.spin *= 0.4; }
      }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    }
    for (const p of b.items) {
      const age = p.max - p.life, k = p.life / p.max;
      // Like fx.ts: opaque and cel-flat, so they shrink away instead of fading. Dust swells first.
      if (b.dust) { const s = p.size * (1 + 1.3 * (1 - k)) * Math.min(1, k * 3); _s.set(s, s, s); _q.copy(pc.Quat.IDENTITY); }
      else { const s = p.size * Math.min(1, k * 3); _s.set(0.045 * s, 0.03 * s, 0.2 * s); _q.setFromEulerAngles(p.rx + p.spin * age, p.ry + p.spin * 0.6 * age, 0); }
      _m.setTRS(_v.set(p.x, p.y, p.z), _q, _s);
      const o = n++ * INST_FLOATS;
      b.data.set(_m.data, o);
      b.data[o + 16] = p.tint[0]; b.data[o + 17] = p.tint[1]; b.data[o + 18] = p.tint[2]; b.data[o + 19] = 1;
    }
    if (n) b.vb.setData(b.data);
    b.mi.instancingCount = n;
    if (!n) b.ent.enabled = false;
  };
  /** A point of door space in the world. */
  const at = (p: Place, x: number, y: number, z: number): pc.Vec3 => p.m.transformPoint(_v.set(x, y, z), new pc.Vec3());

  // ------------------------------------------------------------------- the break
  const FLY = [0.5, 0.58], BOUNCE = 0.24;
  /** Where a leaf comes to rest: how far its foot slides out, how far over it tips (90: flat), its twist. */
  const rest = (r: Real, l: Leaf): { slide: number; tip: number; yaw: number; flat: boolean } => {
    const want = l.side < 0 ? 0.9 : 0.55, room = r.clear - HANG - 0.08;
    if (room >= r.p.lh + 0.15) return { slide: Math.min(want, room - r.p.lh), tip: 90, yaw: l.side < 0 ? -7 : 11, flat: true };
    // No room to lie down (a one-tile passage): it ends up leaning on the wall opposite.
    const slide = Math.min(0.5, Math.max(0.1, room * 0.3));
    return { slide, tip: Math.asin(Math.min(1, Math.max(0.1, (room - slide) / r.p.lh))) / DEG, yaw: 0, flat: false };
  };
  /** Writes leaf `i` of `r` into its instance buffer at its current `t`. */
  const pose = (r: Real, i: number): void => {
    const l = r.leaves[i], o = (r.at + i) * INST_FLOATS, flip = l.side < 0 ? 0 : 180;
    if (l.t < 0) _m.mul2(r.p.m, closed(r.p.w, l.side, _a));
    else {
      const e = rest(r, l), dur = FLY[i % 2], k = Math.min(1, l.t / dur), u = Math.min(1, Math.max(0, (l.t - dur) / BOUNCE));
      // Blown off its hinges: the foot shoots out and slows, the leaf tips over faster and faster, slaps down and rocks once.
      const out = 1 - (1 - k) * (1 - k);
      const tip = e.tip * k * k - (e.flat ? 7 * Math.sin(Math.PI * u) * (1 - u) : 0);
      const y = (e.flat ? FLAT_Y * k : 0) + 0.28 * Math.sin(Math.PI * k);
      _a.setTRS(_v.set(l.x + l.side * 0.12 * out, y, HANG + e.slide * out), _q.setFromEulerAngles(0, e.yaw * out, 0), pc.Vec3.ONE);
      _b.setFromEulerAngles(tip, 0, 0);
      _a.mul(_b).mul(_b.setFromEulerAngles(0, flip, 0));
      _m.mul2(r.p.m, _a);
    }
    r.group.data.set(_m.data, o);
    r.group.dirty = true;
  };
  const splinters = (r: Real): void => {
    const p = r.p, h = p.w / 2 - JAMB, sx = p.dz, sz = -p.dx; // (sx, sz): door-space +x in the world
    for (let i = 0; i < 26; i++) {
      const q = at(p, rnd(-h, h), rnd(0.3, p.lh - 0.2), HANG + 0.1), v = rnd(3, 8), w = rnd(-2.2, 2.2);
      emit(shards, q.x, q.y, q.z, p.dx * v + sx * w, rnd(0.5, 4.5), p.dz * v + sz * w, rnd(0.7, 2), rnd(0.7, 1.3), p.base);
    }
    for (let i = 0; i < 10; i++) {
      const q = at(p, rnd(-h, h), rnd(0.2, p.lh), HANG + 0.15), v = rnd(1, 3.5);
      emit(puffs, q.x, q.y, q.z, p.dx * v, rnd(0.2, 1), p.dz * v, rnd(0.22, 0.4), rnd(0.5, 0.9), p.base);
    }
  };
  const landing = (r: Real, l: Leaf): void => {
    const e = rest(r, l);
    if (!e.flat) return;
    for (let i = 0; i < 7; i++) {
      const s = i % 2 ? 1 : -1, q = at(r.p, l.x + l.side * 0.12 + s * leafW(r.p.w) * 0.5, 0.15, HANG + e.slide + rnd(0.2, r.p.lh));
      emit(puffs, q.x, q.y, q.z, r.p.dz * s * rnd(0.8, 2), rnd(0.2, 0.7), -r.p.dx * s * rnd(0.8, 2), rnd(0.18, 0.32), rnd(0.45, 0.75), r.p.base);
    }
  };

  return {
    has: (id) => byId.has(id),
    set(id, open, instant) {
      const r = byId.get(id);
      if (!r || r.open === open) return;
      r.open = open;
      r.leaves.forEach((l, i) => {
        // The second leaf lets go a moment after the first.
        l.t = !open ? -1 : instant ? Infinity : -0.0001 - i * 0.04;
        l.landed = !open ? false : !!instant;
        if (!open || instant) pose(r, i);
      });
      if (open && !instant) splinters(r);
    },
    update(dt) {
      for (const r of reals) {
        if (!r.open) continue;
        r.leaves.forEach((l, i) => {
          if (l.t === Infinity) return;
          // A leaf waiting its turn counts up through the small negative start values (still drawn closed).
          const was = l.t;
          l.t = was < 0 ? Math.min(0, was + dt) : was + dt;
          if (l.t < 0) return;
          const dur = FLY[i % 2];
          if (!l.landed && l.t >= dur) { l.landed = true; landing(r, l); }
          if (l.t >= dur + BOUNCE) l.t = Infinity;
          pose(r, i);
        });
      }
      for (const { g } of groups.values()) if (g.dirty) { g.vb.setData(g.data); g.dirty = false; }
      stepBits(shards, dt); stepBits(puffs, dt);
    },
    dispose() { for (const vb of vbs) vb.destroy(); },
  };
}
