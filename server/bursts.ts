// Burst rooms (docs/traps-and-bursts.html, "Burst rooms"): closed side rooms that may be full of zombies. The chapter lists
// every candidate (ChapterDef.bursts); each run the server picks which are live and which trigger they
// use, and keeps both to itself: no snapshot, event or join message differs between a live room and a
// dud until one bursts. At the burst its side door opens (the normal door bit and 'door' event, with a
// 'burst' event just before it), the room's zombies are spawned inside at that moment, the first ones
// stumble out of the doorway and anyone right in front is knocked back. Single use.
import { TILE, STOREY, PSTATE, ZSTATE, ZT, type DifficultyId } from '../shared/constants';
import type { BurstRoom, Level } from '../shared/level';
import type { GameEvent } from '../shared/protocol';
import { BURST, INF, rand, r2, roll } from './tuning';
import type { Player, Zombie } from './types';

/** What burst rooms need from the room (Room implements it). */
export interface BurstHost {
  readonly L: Level;
  readonly doors: number;
  readonly players: Map<number, Player>;
  readonly events: GameEvent[];
  readonly difficulty: DifficultyId;
  /** Eye-to-eye sight between things standing at floor heights ay and by. */
  sight(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean;
  /** Walk distance from the chapter start (path tiles, ChapterData.progress) of node `n`; INF if none. */
  routeAt(n: number): number;
  /** True while no room may go: a holdout, a Brute up, a survivor down or held. */
  burstsBlocked(): boolean;
  /** Open door `id` (its bit and a 'door' event). */
  openSideDoor(id: number): void;
  /** An awake zombie of `type` standing at (x, z) on floor height y. */
  burstZombie(type: number, x: number, y: number, z: number): Zombie;
  /** The type for a new common (a walker or an introduced uncommon). */
  commonType(): number;
  /** Special `type` may come out now: introduced, and a director special slot is free. */
  specialFree(type: number): boolean;
  /** A room just burst: its zombies count as the next timed horde (the mob timer is pushed back, MOB_RAMP restarts). */
  burstWave(): void;
}

export type BurstMode = 'fuse' | 'behind' | 'dud';
const FUSE = 0,
  BEHIND = 1;
/** Per-room state: shut (live or dud), fuse burning, spent. */
const SHUT = 0,
  LIT = 1,
  SPENT = 2;
const SPECIAL_TYPE = { charger: ZT.CHARGER, leaper: ZT.LEAPER, piggyback: ZT.PIGGYBACK } as const;

/** A candidate's fixed geometry, from its def. */
interface Geo {
  /** The door's outward face, middle (m), its floor height, the way out, and the node just outside it. */
  x: number;
  z: number;
  y: number;
  fx: number;
  fz: number;
  out: number;
  /** Route distance just outside the door (path tiles). */ prog: number;
  /** The door's cell centres (the doorway the first ones stumble out of), and the room's walkable nodes, nearest the door first. */
  doorway: { x: number; z: number }[];
  inside: number[];
}

export class Bursts {
  private geo: Geo[] = [];
  private geoOf: Level | null = null;
  private live = new Uint8Array(0);
  private trig = new Uint8Array(0);
  private st = new Uint8Array(0);
  /** Seconds left on a lit fuse. */
  private t = new Float32Array(0);
  /** Behind rooms: a survivor has come near. */
  private primed = new Uint8Array(0);
  /** Pickup id -> its room's door, for supplies that can't be reached while the door is shut. */
  private supplyDoor = new Map<number, number>();
  private mask = 0;
  /** Dev overrides (the 'dbgb' message), kept across restarts in this room. */
  private force = new Map<number, BurstMode>();
  /** Bursts so far this attempt: room, room time, the zombies spawned (for scripts/check-bursts.ts and dev logs). */
  readonly fired: { id: number; zombies: number[]; special: number }[] = [];

  constructor(private readonly h: BurstHost) {}

  private get list(): BurstRoom[] {
    const list = this.h.L.def.bursts ?? [];
    if (this.geoOf !== this.h.L || list.length !== this.st.length) this.reset();
    return list;
  }

  /** Static geometry of the chapter's candidates. */
  private build(): void {
    const L = this.h.L,
      list = L.def.bursts ?? [];
    this.geoOf = L;
    this.mask = 0;
    this.supplyDoor.clear();
    this.geo = list.map((br) => {
      const d = L.def.doors[br.door];
      this.mask |= 1 << br.door;
      for (const pid of br.supplies) this.supplyDoor.set(pid, br.door);
      const fx = br.face === '+x' ? 1 : br.face === '-x' ? -1 : 0,
        fz = br.face === '+z' ? 1 : br.face === '-z' ? -1 : 0;
      const mx = ((d.x0 + d.x1 + 1) / 2) * TILE,
        mz = ((d.z0 + d.z1 + 1) / 2) * TILE;
      // Door strips are one tile deep: its outward face is half a tile out from the middle, and the node beyond it is outside.
      const deep = fx ? d.x1 - d.x0 + 1 : d.z1 - d.z0 + 1;
      const x = mx + (fx * deep * TILE) / 2,
        z = mz + (fz * deep * TILE) / 2;
      const out = L.node(Math.floor(x / TILE + fx * 0.5), Math.floor(z / TILE + fz * 0.5), br.lv);
      const y = L.walkable(out) ? L.centre(out).y : br.lv * STOREY;
      const doorway: { x: number; z: number }[] = [];
      for (let tz = d.z0; tz <= d.z1; tz++)
        for (let tx = d.x0; tx <= d.x1; tx++)
          doorway.push({ x: (tx + 0.5) * TILE - fx * 0.3, z: (tz + 0.5) * TILE - fz * 0.3 });
      const inside: number[] = [];
      for (let tz = br.room.z0; tz <= br.room.z1; tz++)
        for (let tx = br.room.x0; tx <= br.room.x1; tx++) {
          const n = L.node(tx, tz, br.lv);
          if (L.walkable(n)) inside.push(n);
        }
      const dist = (n: number) => {
        const c = L.centre(n);
        return Math.hypot(c.x - mx, c.z - mz);
      };
      inside.sort((a, b) => dist(a) - dist(b));
      const prog = L.walkable(out) ? this.h.routeAt(out) : INF;
      return { x, z, y, fx, fz, out, prog, doorway, inside };
    });
  }

  /**
   * A chapter load, restart, wipe or checkpoint restore: every room shut and picked afresh (the caller
   * clears side-door bits from the door mask, so no room is left open or spent).
   */
  reset(): void {
    if (this.geoOf !== this.h.L) this.force.clear();
    this.build();
    const list = this.h.L.def.bursts ?? [],
      n = list.length;
    this.live = new Uint8Array(n);
    this.trig = new Uint8Array(n);
    this.st = new Uint8Array(n);
    this.t = new Float32Array(n);
    this.primed = new Uint8Array(n);
    this.fired.length = 0;
    if (!n) return;
    // About BURST.live of them (at least one), each BURST.apart m of walk from the others where the map allows.
    const want = Math.max(1, Math.floor(n * BURST.live + Math.random()));
    const order = [...list.keys()];
    for (let i = n - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      [order[i], order[j]] = [order[j], order[i]];
    }
    const picked: number[] = [];
    for (const i of order) {
      if (picked.length >= want) break;
      if (picked.every((j) => Math.abs(this.geo[i].prog - this.geo[j].prog) * TILE >= BURST.apart))
        picked.push(i);
    }
    for (const i of picked)
      this.setLive(
        i,
        list[i].trigger === 'either' ? (Math.random() < 0.5 ? 'fuse' : 'behind') : list[i].trigger,
      );
    for (const [i, m] of this.force) if (i < n) this.apply(i, m);
  }

  private setLive(i: number, trig: 'fuse' | 'behind'): void {
    this.live[i] = 1;
    this.trig[i] = trig === 'fuse' ? FUSE : BEHIND;
  }
  private apply(i: number, m: BurstMode): void {
    if (this.st[i] === SPENT) return;
    this.st[i] = SHUT;
    this.primed[i] = 0;
    if (m === 'dud') this.live[i] = 0;
    else this.setLive(i, m);
  }

  /** Door bits of every burst room in the chapter. */
  get sideMask(): number {
    this.list;
    return this.mask;
  }

  /** Supplies inside a room whose door is still shut can't be taken (no reaching through the wall). */
  locked(pickup: number): boolean {
    this.list;
    const d = this.supplyDoor.get(pickup);
    return d !== undefined && !(this.h.doors & (1 << d));
  }

  /** Zombies room `i` holds for the team in the room now: BURST sizes by survivors and difficulty. */
  size(i: number): number {
    const br = this.list[i],
      n = this.h.players.size,
      k = BURST.diff[this.h.difficulty] ?? 1;
    const solo = Math.min(BURST.soloCap, Math.round(BURST.solo * k));
    if (n <= 1) return solo;
    const base =
      br.trigger === 'either' && this.trig[i] === FUSE ? br.size * BURST.eitherFuse : br.size;
    return Math.min(BURST.max, Math.max(solo, Math.round(((base * n) / 4) * k)));
  }

  /** A standing survivor within `r` m of room `g`'s door, on its storey and in sight of it. */
  private near(g: Geo, lv: number, p: Player, r: number): boolean {
    if (p.st !== PSTATE.ALIVE || this.h.L.lvOf(p.node) !== lv) return false;
    const dx = p.x - g.x,
      dz = p.z - g.z;
    if (dx * dx + dz * dz > r * r) return false;
    return this.h.sight(g.x + g.fx * 0.3, g.y, g.z + g.fz * 0.3, p.x, p.gy, p.z);
  }

  /** Per tick (play only): triggers, fuses, bursts. */
  update(dt: number): void {
    const list = this.list;
    if (!list.length) return;
    let blocked: boolean | null = null;
    const players = [...this.h.players.values()],
      solo = players.length === 1;
    for (let i = 0; i < list.length; i++) {
      if (!this.live[i] || this.st[i] === SPENT) continue;
      blocked ??= this.h.burstsBlocked();
      if (blocked) {
        if (this.st[i] === LIT) this.st[i] = SHUT;
        continue;
      }
      const g = this.geo[i],
        lv = list[i].lv;
      if (solo || this.trig[i] === FUSE) {
        if (this.st[i] === LIT) {
          if ((this.t[i] -= dt) <= 0) this.burst(i);
          continue;
        }
        if (players.some((p) => this.near(g, lv, p, BURST.fuse.near))) {
          this.st[i] = LIT;
          this.t[i] = roll(BURST.fuse.delay);
        }
        continue;
      }
      if (!this.primed[i]) {
        if (players.some((p) => this.near(g, lv, p, BURST.behind.near))) this.primed[i] = 1;
        continue;
      }
      const stand = players.filter((p) => p.st === PSTATE.ALIVE);
      if (!stand.length) continue;
      let nearest = Infinity,
        past = true;
      for (const p of stand) {
        const d = Math.hypot(p.x - g.x, p.z - g.z, p.gy - g.y);
        nearest = Math.min(nearest, d);
        const v = this.h.routeAt(p.node);
        if (!(v < INF && v > g.prog && d >= BURST.behind.past)) {
          past = false;
          break;
        }
      }
      if (past && nearest <= BURST.behind.far) this.burst(i);
    }
  }

  /** Room `i` bursts now: door, events, zombies inside, stumble, knockback. */
  private burst(i: number): void {
    const br = this.list[i],
      g = this.geo[i],
      h = this.h,
      L = h.L;
    this.st[i] = SPENT;
    const n = h.players.size,
      size = this.size(i);
    const spType = br.special && n > 1 && size > BURST.special ? SPECIAL_TYPE[br.special] : -1;
    const special = spType >= 0 && h.specialFree(spType);
    h.events.push(['burst', i, r2(g.x), r2(g.z), r2(g.y), special ? 1 : 0]);
    h.openSideDoor(br.door);
    h.burstWave();
    const out: Zombie[] = [];
    const commons = size - (special ? BURST.special : 0);
    // The doorway first (the special, then a common), stumbling out; the rest fill the room nearest the door first.
    const types: number[] = [];
    if (special) types.push(spType);
    for (let k = 0; k < commons; k++) types.push(h.commonType());
    types.forEach((type, k) => {
      let x: number, z: number, y: number;
      if (k < BURST.stumblers && k < g.doorway.length) {
        ({ x, z } = g.doorway[k]);
        y = g.y;
      } else {
        const node = g.inside.length
          ? g.inside[(k - Math.min(BURST.stumblers, g.doorway.length)) % g.inside.length]
          : g.out;
        const c = L.centre(node);
        x = c.x + rand(-0.45, 0.45);
        z = c.z + rand(-0.45, 0.45);
        y = c.y;
      }
      const zb = h.burstZombie(type, x, y, z);
      zb.ry = Math.atan2(-g.fx, -g.fz) + Math.PI;
      if (k < BURST.stumblers) {
        zb.st = ZSTATE.STAGGER;
        zb.stun = BURST.stumble;
        zb.vx = g.fx * BURST.stumbleSpeed;
        zb.vz = g.fz * BURST.stumbleSpeed;
      }
      if (type === spType) {
        zb.hold = 0;
        zb.sp = Math.max(zb.sp, BURST.lock);
        zb.leapCd = Math.max(zb.leapCd, BURST.lock);
      }
      out.push(zb);
    });
    // Anyone standing right at the door is thrown back (a 'kb' hop away from it), not bitten.
    for (const p of h.players.values()) {
      if (p.st !== PSTATE.ALIVE || p.pinned || L.lvOf(p.node) !== br.lv) continue;
      const dx = p.x - g.x,
        dz = p.z - g.z,
        d = Math.hypot(dx, dz);
      if (d > BURST.kbRadius) continue;
      // Away from the doorway's middle, leaning out of the room.
      let vx = g.fx + (d > 0.01 ? dx / d : 0),
        vz = g.fz + (d > 0.01 ? dz / d : 0);
      const k = Math.hypot(vx, vz) || 1;
      vx /= k;
      vz /= k;
      h.events.push(['kb', p.id, r2(vx * BURST.kb), r2(vz * BURST.kb)]);
    }
    this.fired.push({ id: i, zombies: out.map((z) => z.id), special: special ? spType : -1 });
  }

  // ------------------------------------------------------------- dev tools ('dbgb', debug rooms only)
  /** Make room `i` live with trigger `m` (or a dud); kept across restarts. `null` drops the override (it applies from the next pick). */
  setForce(i: number, m: BurstMode | null): boolean {
    if (!(i >= 0 && i < this.list.length)) return false;
    if (m === null) {
      this.force.delete(i);
      return true;
    }
    this.force.set(i, m);
    this.apply(i, m);
    return true;
  }
  /** Burst room `i` now, live or not (dev). */
  fire(i: number): boolean {
    if (!(i >= 0 && i < this.list.length) || this.st[i] === SPENT) return false;
    this.burst(i);
    return true;
  }
  /** Live rooms this attempt and their trigger (dev and tests only: never sent to a client outside debug rooms). */
  liveRooms(): {
    id: number;
    trigger: 'fuse' | 'behind';
    state: 'shut' | 'lit' | 'spent';
    primed: boolean;
  }[] {
    const list = this.list,
      out: ReturnType<Bursts['liveRooms']> = [];
    for (let i = 0; i < list.length; i++)
      if (this.live[i])
        out.push({
          id: i,
          trigger: this.trig[i] === FUSE ? 'fuse' : 'behind',
          state: this.st[i] === LIT ? 'lit' : this.st[i] === SPENT ? 'spent' : 'shut',
          primed: !!this.primed[i],
        });
    return out;
  }
  spent(i: number): boolean {
    this.list;
    return this.st[i] === SPENT;
  }
  /** One line for the dev kill feed. */
  describe(): string {
    const list = this.list;
    if (!list.length) return 'Burst rooms: none in this chapter';
    const live = this.liveRooms().map((r) => {
      const g = this.geo[r.id];
      return `#${r.id} ${r.trigger}${r.state !== 'shut' ? ` (${r.state})` : r.primed ? ' (primed)' : ''} @${Math.round(g.x)},${Math.round(g.z)}`;
    });
    const forced = [...this.force].map(([i, m]) => `#${i}=${m}`);
    return `Burst rooms (${list.length}): live ${live.join(', ') || 'none'}${forced.length ? `; forced ${forced.join(' ')}` : ''}`;
  }
}
