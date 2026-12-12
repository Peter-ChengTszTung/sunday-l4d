// Burst-room side doors and their look-alikes (docs/traps-and-bursts.html, "Burst rooms"). A chapter has a few real ones
// (Door.kind 'side', each a BurstRoom candidate) among many FakeDoors, and nothing may tell them apart:
// both are placed by the one `place()` below, from the same frame and leaf geometry, with the same
// materials, LOD and visibility. Only after an opening event are its two leaves moved to
// a dynamic draw so they can fly off their hinges.
import { mist, flake } from './realism/plume';
import type { Stock, Model } from './realism/stock';
import { jambWidth as JAMB, slabHeight as LEAF_H, sideFrame, sideSlab } from './realism/threshold';
import * as pc from 'playcanvas';
import { TILE, CEIL_H, STOREY } from '../../shared/constants';
import { F, type RampDir, type Rect } from '../../shared/level';
import { type Geo, quad, make, trs } from './geo';
import {
  device,
  rgb,
  meshEntity,
  toonInstMat,
  sceneryMat,
  makeUnlitInst,
  INST_FORMAT,
  INST_FLOATS,
} from './gfx';
import type { Ctx, Storeys } from './worldkit';
import { sideDoorStyle, type DoorStyle } from './sidedoor-style';

const T = TILE;
/** What the header keeps of a door shorter than that (on a wall lower than a storey), and the least such a door gets. */
const HEADER_MIN = 0.55,
  DOOR_MIN = 2.2;
/** Hanging plane and resting height, including the handles. */
const HANG = 0.11,
  FLAT_Y = 0.099;
/** The contact shadow under a leaf on the floor: its colour and opacity (chibi.ts's ring shadows are the same ink), how far it shows round the leaf, and its height (under the floor's paper and paint, which start at 2.2 cm). */
const SHADE = 0x0a0614,
  SHADE_ALPHA = 0.25,
  SHADE_RIM = 0.05,
  SHADE_Y = 0.02;

export interface Threshold {
  w: number;
  base: number;
  dx: number;
  dz: number;
  cx: number;
  cz: number;
  lh: number;
  top: number;
}
interface Place extends Threshold {
  st: DoorStyle;
  /** Door space to world. */ m: pc.Mat4;
}
function placeOf(st: DoorStyle, r: Rect, lv: number, face: RampDir, top: number): Place {
  const dx = face === '+x' ? 1 : face === '-x' ? -1 : 0,
    dz = face === '+z' ? 1 : face === '-z' ? -1 : 0;
  const cx = (dx > 0 ? r.x1 + 1 : dx < 0 ? r.x0 : (r.x0 + r.x1 + 1) / 2) * T,
    cz = (dz > 0 ? r.z1 + 1 : dz < 0 ? r.z0 : (r.z0 + r.z1 + 1) / 2) * T;
  const base = lv * STOREY;
  return {
    st,
    m: trs(cx, base, cz, 0, Math.atan2(dx, dz), 0),
    top,
    lh: leafHeight(top),
    w: (dx ? r.z1 - r.z0 + 1 : r.x1 - r.x0 + 1) * T,
    base,
    dx,
    dz,
    cx,
    cz,
  };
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
export interface Closed {
  S: Storeys;
  door: Uint8Array;
  cut: Float32Array;
  topOf(r: Rect, lv: number): number;
}
const closedOf = new WeakMap<Storeys, Closed>();
export function closedStoreys(ctx: Pick<Ctx, 'S' | 'def' | 'W'>): Closed {
  let out = closedOf.get(ctx.S);
  if (out) return out;
  const { def } = ctx,
    { levels, WH, look } = ctx.S,
    N = WH * levels;
  const wall = Uint8Array.from(ctx.S.wall),
    base = Float32Array.from(ctx.S.base),
    top = Float32Array.from(ctx.S.top);
  const door = new Uint8Array(N),
    cut = new Float32Array(N * 4);
  const cols = new Set<number>();
  const faceOf = (d: (typeof def.doors)[number]): RampDir =>
    def.bursts?.find((b) => b.door === d.id)?.face ?? (d.x1 - d.x0 >= d.z1 - d.z0 ? '+z' : '+x');
  for (const d of def.doors)
    if (d.kind === 'side')
      for (let z = d.z0; z <= d.z1; z++)
        for (let x = d.x0; x <= d.x1; x++) {
          door[(d.lv ?? 0) * WH + z * ctx.W + x] = 1;
          cols.add(z * ctx.W + x);
        }
  // The wall stacks of those columns again (worldkit.ts `storeysOf`), with the door tiles standing in them.
  const solid = (n: number) => door[n] === 1 || (def.floor[n] === F.NONE && !def.air[n]);
  for (const c of cols) {
    for (let k = 0; k < levels; k++) {
      wall[k * WH + c] = 0;
      base[k * WH + c] = 0;
      top[k * WH + c] = 0;
    }
    for (let k = 0; k < levels;) {
      const n = k * WH + c;
      if (!(solid(n) && (k === 0 || def.wallH[n] > 0 || door[n]))) {
        k++;
        continue;
      }
      // A door tile takes the wall above it (its lintel) into its stack, and joins the wall it stands on.
      let j = k + 1;
      while (
        j < levels &&
        solid(j * WH + c) &&
        (def.wallH[j * WH + c] === 0 || door[j * WH + c] || door[(j - 1) * WH + c])
      )
        j++;
      // Its height: the topmost authored one. A door tile's own counts only at the top of the stack (under a
      // lintel it is the lintel's), and there it reaches at least its ceiling.
      let h = 0;
      for (let i = k; i < j; i++) {
        const m = i * WH + c,
          own = def.wallH[m];
        if (!door[m]) {
          if (own > 0) h = own;
        } else if (i === j - 1) h = own > i * STOREY ? own : (i + 1) * STOREY;
      }
      const t = j < levels ? Math.min(h, j * STOREY) : h;
      for (let i = k; i < j; i++) {
        wall[i * WH + c] = 1;
        base[i * WH + c] = k * STOREY;
        top[i * WH + c] = t;
      }
      k = j;
    }
  }
  const full = sideDoorTop(levels);
  const topOf = (r: Rect, lv: number): number => {
    let h = full;
    for (let z = r.z0; z <= r.z1; z++)
      for (let x = r.x0; x <= r.x1; x++) {
        const n = lv * WH + z * ctx.W + x;
        if (wall[n] && top[n] - lv * STOREY < CEIL_H - 0.001)
          h = Math.min(h, top[n] - lv * STOREY - 0.02);
      }
    return Math.max(DOOR_MIN, h);
  };
  for (const d of def.doors) {
    if (d.kind !== 'side') continue;
    const lv = d.lv ?? 0,
      fd = DIR_OF[faceOf(d)],
      under = topOf(d, lv) - 0.05;
    for (let z = d.z0; z <= d.z1; z++)
      for (let x = d.x0; x <= d.x1; x++)
        for (let di = 0; di < 4; di++)
          cut[(lv * WH + z * ctx.W + x) * 4 + di] = di >> 1 === fd >> 1 ? under : CEIL_H;
  }
  for (const f of def.fakeDoors ?? []) {
    const lv = f.lv ?? 0,
      under = topOf(f, lv) - 0.05;
    for (let z = f.z0; z <= f.z1; z++)
      for (let x = f.x0; x <= f.x1; x++)
        cut[(lv * WH + z * ctx.W + x) * 4 + DIR_OF[f.face]] = under;
  }
  closedOf.set(ctx.S, (out = { S: { levels, WH, wall, base, top, look }, door, cut, topOf }));
  return out;
}

/** A leaf torn off its frame. `t`: seconds since the break, < 0 closed, Infinity at rest on the floor. */
interface Leaf {
  side: number;
  x: number;
  t: number;
  landed: boolean;
}
interface Real {
  id: number;
  p: Place;
  open: boolean;
  leaves: Leaf[];
  /** Index of its first leaf in its group's instance buffer. */ at: number;
  group: Group;
  /** Index of its first leaf's shadow. */ sh: number;
  /** Clear floor in front, metres. */ clear: number;
}
/** Every real leaf of one width: one mesh, one instance buffer. */
interface Group {
  mi?: pc.MeshInstance;
  stream?: Float32Array;
  ent?: pc.Entity;
  vb: pc.VertexBuffer;
  data: Float32Array;
  dirty: boolean;
}
interface Bit {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  max: number;
  size: number;
  rx: number;
  ry: number;
  spin: number;
  fl: number;
  tint: number[];
}
interface Bits {
  ent: pc.Entity;
  mi: pc.MeshInstance;
  vb?: pc.VertexBuffer;
  data: Float32Array;
  items: Bit[];
  dust: boolean;
}
const BITS_MAX = 96;

export interface SideDoors {
  readonly openings: readonly Threshold[];
  /** Is door `id` one of these? */ has(id: number): boolean;
  /** Door `id` opens (it breaks: once, however often this is called) or is put back. `instant`: no animation, the leaves already lie on the floor. */
  set(id: number, open: boolean, instant?: boolean): void;
  update(dt: number): void;
  dispose(): void;
}

const _a = new pc.Mat4(),
  _b = new pc.Mat4(),
  _m = new pc.Mat4(),
  _z = new pc.Mat4().setScale(0, 0, 0),
  _sh = new pc.Mat4(),
  _q = new pc.Quat(),
  _v = new pc.Vec3(),
  _s = new pc.Vec3();
const DEG = Math.PI / 180;
const DUSTS = [0xcaba9e, 0xaa9e8a, 0xd1c3ad].map(rgb);

export function buildSideDoors(ctx: Ctx, stock: Stock): SideDoors {
  const { def } = ctx,
    levels = ctx.S.levels;
  // The header ends where every other door does, at the ceiling; or at the top of a wall lower than that.
  const topOf = closedStoreys(ctx).topOf;
  const frames = new Map<string, Model>(),
    leafs = new Map<string, Model>();
  /** Doors of one style, width and height share their geometry (and, the real ones, a draw). */
  const keyOf = (p: Place) => `${p.st.key}:${p.w}:${p.top.toFixed(3)}`;
  /** The style comes from the chapter and the floor in front (sidedoor-style.ts): the same for a real door and a look-alike. */
  const styleOf = (r: Rect, lv: number, face: RampDir) => sideDoorStyle(def, r, lv, face);
  /** Squeezed under a low wall (and not taller than it: `topOf` gives a door at least DOOR_MIN): the frame gets a coping. Real or fake, by the height alone. */
  const full = sideDoorTop(levels),
    capped = (top: number) => top < full - 0.001 && top > DOOR_MIN + 0.001;
  const frameFor = (p: Place) => {
    let g = frames.get(keyOf(p));
    if (!g)
      frames.set(
        keyOf(p),
        (g = {
          key: 'sideframe/' + keyOf(p),
          radius: Math.hypot(p.top, p.w * 0.5),
          detail: 10,
          build: (near) => sideFrame(p.st, p.w, p.top, p.lh, capped(p.top), near),
        }),
      );
    return g;
  };
  const leafW = (w: number) => (w - 2 * JAMB) / 2;
  const leafFor = (p: Place) => {
    let g = leafs.get(keyOf(p));
    if (!g)
      leafs.set(
        keyOf(p),
        (g = {
          key: 'sideslab/' + keyOf(p),
          radius: Math.hypot(p.lh, leafW(p.w) * 0.5),
          detail: 10,
          build: (near) => sideSlab(p.st, leafW(p.w), p.lh, near),
        }),
      );
    return g;
  };
  /** A closed leaf in door space: `side` -1 is the one on -x. */
  const closed = (w: number, side: number, out: pc.Mat4): pc.Mat4 =>
    out.setTRS(
      _v.set((side * leafW(w)) / 2, 0, HANG),
      _q.setFromEulerAngles(0, side < 0 ? 0 : 180, 0),
      pc.Vec3.ONE,
    );

  const openings: Threshold[] = [];
  const place = (
    p: Place,
    leaf?: (m: pc.Mat4, side: number) => void,
    present?: () => boolean,
  ): void => {
    openings.push(p);
    stock.place(frameFor(p), p.m);
    const slab = leafFor(p);
    for (const side of [-1, 1]) {
      const m = new pc.Mat4().mul2(p.m, closed(p.w, side, _a));
      stock.place(slab, m, 0xffffff, present);
      leaf?.(m, side);
    }
  };

  for (const f of def.fakeDoors ?? []) {
    const lv = f.lv ?? 0;
    place(placeOf(styleOf(f, lv, f.face), f, lv, f.face, topOf(f, lv)));
  }

  const reals: Real[] = [],
    groups = new Map<string, { g: Group; n: number; p: Place }>(),
    byId = new Map<number, Real>();
  const pending: { key: string; m: pc.Mat4 }[] = [];
  for (const d of def.doors) {
    if (d.kind !== 'side') continue;
    const lv = d.lv ?? 0,
      alongX = d.x1 - d.x0 >= d.z1 - d.z0;
    const face: RampDir = def.bursts?.find((b) => b.door === d.id)?.face ?? (alongX ? '+z' : '+x');
    const p = placeOf(styleOf(d, lv, face), d, lv, face, topOf(d, lv)),
      key = keyOf(p);
    // How much floor lies in front of the opening (up to three tiles), for the leaves to land on.
    let clear = 3;
    for (let z = d.z0; z <= d.z1; z++)
      for (let x = d.x0; x <= d.x1; x++) {
        let n = 0;
        const fx = p.dx > 0 ? d.x1 : p.dx < 0 ? d.x0 : x,
          fz = p.dz > 0 ? d.z1 : p.dz < 0 ? d.z0 : z;
        while (
          n < 3 &&
          !ctx.isWall(fx + p.dx * (n + 1), fz + p.dz * (n + 1), lv) &&
          ctx.floorOf(fx + p.dx * (n + 1), fz + p.dz * (n + 1), lv) !== F.NONE
        )
          n++;
        clear = Math.min(clear, n);
      }
    let grp = groups.get(key);
    if (!grp)
      groups.set(
        key,
        (grp = {
          g: { vb: null as unknown as pc.VertexBuffer, data: new Float32Array(0), dirty: true },
          n: 0,
          p,
        }),
      );
    const r: Real = {
      id: d.id,
      p,
      open: false,
      leaves: [],
      at: grp.n,
      group: grp.g,
      sh: reals.length * 2,
      clear: clear * T,
    };
    place(
      p,
      (m, side) => {
        r.leaves.push({ side, x: (side * leafW(p.w)) / 2, t: -1, landed: false });
        pending.push({ key, m });
        grp!.n++;
      },
      () => !r.open,
    );
    reals.push(r);
    byId.set(d.id, r);
  }
  const vbs: pc.VertexBuffer[] = [];
  for (const [key, grp] of groups) {
    const g = leafFor(grp.p),
      data = new Float32Array(grp.n * INST_FLOATS);
    let i = 0;
    for (const q of pending)
      if (q.key === key) {
        const o = i++ * INST_FLOATS;
        data.set(q.m.data, o);
        data[o + 16] = data[o + 17] = data[o + 18] = data[o + 19] = 1;
      }
    const vb = new pc.VertexBuffer(device, INST_FORMAT, grp.n, { usage: pc.BUFFER_DYNAMIC });
    vb.setData(data);
    vbs.push(vb);
    grp.g.vb = vb;
    grp.g.data = data;
    grp.g.dirty = false;
    const e = ctx.add(meshEntity(ctx.mesh(g.build(true)), sceneryMat, undefined, 'side-leaves'));
    const mi = e.render!.meshInstances[0];
    mi.setInstancing(vb);
    grp.g.ent = e;
    grp.g.mi = mi;
    grp.g.stream = new Float32Array(data.length);
    e.enabled = false;
  }

  // Contact shadows of the leaves that lie on the floor: one blended draw, off until a door is open
  // (a shut door has none, so it is no tell; blended, so it has no row of the draw order).
  const shade = reals.length
    ? (() => {
        const data = new Float32Array(reals.length * 2 * INST_FLOATS); // all zero: nothing drawn
        for (let i = 0; i < reals.length * 2; i++)
          data[i * INST_FLOATS + 16] =
            data[i * INST_FLOATS + 17] =
            data[i * INST_FLOATS + 18] =
            data[i * INST_FLOATS + 19] =
              1;
        const vb = new pc.VertexBuffer(device, INST_FORMAT, reals.length * 2, {
          usage: pc.BUFFER_DYNAMIC,
        });
        vb.setData(data);
        vbs.push(vb);
        const ent = ctx.add(
          meshEntity(
            ctx.mesh({ ...make(quad(), SHADE, trs(0, 0, 0, -Math.PI / 2, 0, 0)), nor: [], uv: [] }),
            makeUnlitInst(SHADE_ALPHA),
            undefined,
            'side-shadows',
          ),
        );
        ent.render!.meshInstances[0].setInstancing(vb);
        ent.enabled = false;
        return { ent, vb, data, dirty: false };
      })()
    : null;

  // ------------------------------------------------------------ chips and dust
  const mkBits = (g: Geo, dust: boolean): Bits => {
    const ent = ctx.add(
      meshEntity(
        ctx.mesh(g),
        dust ? mist() : toonInstMat,
        undefined,
        dust ? 'side-dust' : 'side-splinters',
      ),
    );
    const mi = ent.render!.meshInstances[0];
    mi.setInstancing(true);
    ent.enabled = false;
    return { ent, mi, data: new Float32Array(BITS_MAX * INST_FLOATS), items: [], dust };
  };
  // Made only where there is a door that can break.
  const shards = reals.length ? mkBits(flake(), false) : null,
    puffs = reals.length ? mkBits(make(quad()), true) : null;
  const rnd = (a: number, b: number) => a + Math.random() * (b - a);
  /** What flies off a door of each style: chips of its paint, its trim and its metal. */
  const chips = new Map<string, number[][]>();
  const chipsOf = (st: DoorStyle) => {
    let c = chips.get(st.key);
    if (!c) chips.set(st.key, (c = [st.leaf, st.leaf, st.trim, st.plate].map(rgb)));
    return c;
  };
  const emit = (
    b: Bits | null,
    set: number[][],
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    size: number,
    life: number,
    fl: number,
  ): void => {
    if (!b || b.items.length >= BITS_MAX) return;
    b.items.push({
      x,
      y,
      z,
      vx,
      vy,
      vz,
      life,
      max: life,
      size,
      rx: rnd(0, 360),
      ry: rnd(0, 360),
      spin: rnd(-720, 720),
      fl,
      tint: set[Math.floor(Math.random() * set.length)],
    });
    b.ent.enabled = true;
  };
  const stepBits = (b: Bits | null, dt: number): void => {
    if (!b || !b.ent.enabled) return;
    let n = 0;
    for (let i = b.items.length - 1; i >= 0; i--) {
      const p = b.items[i];
      p.life -= dt;
      if (p.life <= 0) {
        b.items[i] = b.items[b.items.length - 1];
        b.items.pop();
        continue;
      }
      if (b.dust) {
        p.vx *= 1 - Math.min(1, dt * 3);
        p.vz *= 1 - Math.min(1, dt * 3);
        p.vy *= 1 - Math.min(1, dt * 2);
      } else {
        p.vy -= 14 * dt;
        if (p.y < p.fl + 0.04 && p.vy < 0) {
          p.y = p.fl + 0.04;
          p.vy *= -0.3;
          p.vx *= 0.5;
          p.vz *= 0.5;
          p.spin *= 0.4;
        }
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
    }
    for (const p of b.items) {
      const age = p.max - p.life,
        k = p.life / p.max;
      const o = n++ * INST_FLOATS;
      if (b.dust) {
        const span = p.size * (1.11 + 3.39 * Math.sqrt(1 - k));
        b.data[o] = span * 1.36;
        b.data[o + 1] = span;
        b.data[o + 2] = p.ry * DEG + 0.049 * p.spin * DEG * age;
        b.data[o + 3] = p.rx;
        b.data[o + 4] = 1 - k;
        b.data[o + 12] = p.x;
        b.data[o + 13] = p.y;
        b.data[o + 14] = p.z;
      } else {
        const s = p.size * Math.min(1, k * 4);
        _s.set(0.027 * s, 0.089 * s, 0.008 * s);
        _q.setFromEulerAngles(
          p.rx + p.spin * age,
          p.ry + p.spin * 0.6 * age,
          p.rx - p.spin * 0.23 * age,
        );
        _m.setTRS(_v.set(p.x, p.y, p.z), _q, _s);
        b.data.set(_m.data, o);
      }
      b.data[o + 16] = p.tint[0];
      b.data[o + 17] = p.tint[1];
      b.data[o + 18] = p.tint[2];
      b.data[o + 19] = b.dust ? 0.91 * k : 1;
    }
    if (n) {
      if (!b.vb) {
        b.vb = new pc.VertexBuffer(device, INST_FORMAT, BITS_MAX, {
          usage: pc.BUFFER_DYNAMIC,
          data: b.data,
        });
        b.mi.setInstancing(b.vb);
        vbs.push(b.vb);
      } else b.vb.unlock(0, n * INST_FLOATS * Float32Array.BYTES_PER_ELEMENT);
    }
    b.mi.instancingCount = n;
    if (!n) b.ent.enabled = false;
  };
  /** A point of door space in the world. */
  const at = (p: Place, x: number, y: number, z: number): pc.Vec3 =>
    p.m.transformPoint(_v.set(x, y, z), new pc.Vec3());

  // ------------------------------------------------------------------- the break
  const FLY = [0.5, 0.58],
    BOUNCE = 0.24;
  /** Where a leaf comes to rest: how far its foot slides out, how far over it tips (90: flat), its twist. */
  const rest = (r: Real, l: Leaf): { slide: number; tip: number; yaw: number; flat: boolean } => {
    const want = l.side < 0 ? 0.9 : 0.55,
      room = r.clear - HANG - 0.08;
    if (room >= r.p.lh + 0.15)
      return {
        slide: Math.min(want + (l.side < 0 ? 0.22 : 0.08), room - r.p.lh),
        tip: l.side < 0 ? 87 : 89,
        yaw: l.side < 0 ? -18 : 22,
        flat: true,
      };
    // No room to lie down (a one-tile passage): it ends up leaning on the wall opposite.
    const slide = Math.min(0.5, Math.max(0.1, room * 0.3));
    return {
      slide,
      tip: Math.asin(Math.min(1, Math.max(0.1, (room - slide) / r.p.lh))) / DEG,
      yaw: 0,
      flat: false,
    };
  };
  /** Writes leaf `i` of `r` into its instance buffer at its current `t`. */
  const pose = (r: Real, i: number): void => {
    const l = r.leaves[i],
      o = (r.at + i) * INST_FLOATS,
      flip = l.side < 0 ? 0 : 180;
    let shadow = _z;
    if (l.t < 0) _m.mul2(r.p.m, closed(r.p.w, l.side, _a));
    else {
      const e = rest(r, l),
        dur = FLY[i % 2],
        k = Math.min(1, l.t / dur),
        u = Math.min(1, Math.max(0, (l.t - dur) / BOUNCE));
      // Blown off its hinges: the foot shoots out and slows, the leaf tips over faster and faster, slaps down and rocks once.
      const out = 1 - (1 - k) * (1 - k);
      const tip = e.tip * k * k - (e.flat ? 7 * Math.sin(Math.PI * u) * (1 - u) : 0);
      const y = (e.flat ? FLAT_Y * k : 0) + 0.28 * Math.sin(Math.PI * k);
      if (e.flat && shade) {
        // What the leaf covers of the floor as it tips over, a rim wider: from its foot out to its top edge.
        const len = r.p.lh * Math.max(0, Math.sin(tip * DEG)),
          rim = 2 * SHADE_RIM * Math.min(1, len * 4);
        _a.setTRS(
          _v.set(l.x + l.side * 0.12 * out, SHADE_Y, HANG + e.slide * out),
          _q.setFromEulerAngles(0, e.yaw * out, 0),
          pc.Vec3.ONE,
        );
        _a.mul(
          _b.setTRS(
            _v.set(0, 0, len / 2),
            pc.Quat.IDENTITY,
            _s.set(leafW(r.p.w) + rim, 1, len + rim),
          ),
        );
        shadow = _sh.mul2(r.p.m, _a);
      }
      _a.setTRS(
        _v.set(l.x + l.side * 0.12 * out, y, HANG + e.slide * out),
        _q.setFromEulerAngles(0, e.yaw * out, 0),
        pc.Vec3.ONE,
      );
      _b.setFromEulerAngles(tip, 0, 0);
      _a.mul(_b).mul(_b.setFromEulerAngles(0, flip, 0));
      _m.mul2(r.p.m, _a);
    }
    r.group.data.set(_m.data, o);
    r.group.dirty = true;
    if (shade) {
      shade.data.set(shadow.data, (r.sh + i) * INST_FLOATS);
      shade.dirty = true;
    }
  };
  const splinters = (r: Real): void => {
    const p = r.p,
      h = p.w / 2 - JAMB,
      sx = p.dz,
      sz = -p.dx; // (sx, sz): door-space +x in the world
    for (let i = 0; i < 51; i++) {
      const q = at(p, rnd(-h, h), rnd(0.3, p.lh - 0.2), HANG + 0.1),
        v = rnd(3, 8),
        w = rnd(-2.2, 2.2);
      emit(
        shards,
        chipsOf(p.st),
        q.x,
        q.y,
        q.z,
        p.dx * v + sx * w,
        rnd(0.5, 4.5),
        p.dz * v + sz * w,
        rnd(0.7, 2),
        rnd(0.7, 1.3),
        p.base,
      );
    }
    for (let i = 0; i < 29; i++) {
      const q = at(p, rnd(-h, h), rnd(0.2, p.lh), HANG + 0.15),
        v = rnd(1, 3.5);
      emit(
        puffs,
        DUSTS,
        q.x,
        q.y,
        q.z,
        p.dx * v,
        rnd(0.2, 1),
        p.dz * v,
        rnd(0.14, 0.26),
        rnd(0.79, 1.27),
        p.base,
      );
    }
  };
  const landing = (r: Real, l: Leaf): void => {
    const e = rest(r, l);
    if (!e.flat) return;
    for (let i = 0; i < 7; i++) {
      const s = i % 2 ? 1 : -1,
        q = at(
          r.p,
          l.x + l.side * 0.12 + s * leafW(r.p.w) * 0.5,
          0.15,
          HANG + e.slide + rnd(0.2, r.p.lh),
        );
      emit(
        puffs,
        DUSTS,
        q.x,
        q.y,
        q.z,
        r.p.dz * s * rnd(0.8, 2),
        rnd(0.2, 0.7),
        -r.p.dx * s * rnd(0.8, 2),
        rnd(0.12, 0.22),
        rnd(0.64, 1.11),
        r.p.base,
      );
    }
  };

  return {
    openings,
    has: (id) => byId.has(id),
    set(id, open, instant) {
      const r = byId.get(id);
      if (!r || r.open === open) return;
      r.open = open;
      stock.invalidate();
      r.group.dirty = true;
      r.leaves.forEach((l, i) => {
        // The second leaf lets go a moment after the first.
        l.t = !open ? -1 : instant ? Infinity : -0.0001 - i * 0.04;
        l.landed = !open ? false : !!instant;
        if (!open || instant) pose(r, i);
      });
      if (open && !instant) splinters(r);
      if (shade) shade.ent.enabled = reals.some((q) => q.open);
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
          if (!l.landed && l.t >= dur) {
            l.landed = true;
            landing(r, l);
          }
          if (l.t >= dur + BOUNCE) l.t = Infinity;
          pose(r, i);
        });
      }
      for (const { g } of groups.values())
        if (g.dirty) {
          let count = 0;
          for (const r of reals)
            if (r.open && r.group === g) {
              g.stream!.set(
                g.data.subarray(r.at * INST_FLOATS, (r.at + 2) * INST_FLOATS),
                count * INST_FLOATS,
              );
              count += 2;
            }
          g.mi!.instancingCount = count;
          g.ent!.enabled = !!count;
          if (count) g.vb.setData(g.stream!);
          g.dirty = false;
        }
      if (shade?.dirty) {
        shade.vb.setData(shade.data);
        shade.dirty = false;
      }
      stepBits(shards, dt);
      stepBits(puffs, dt);
    },
    dispose() {
      for (const vb of vbs) vb.destroy();
    },
  };
}
