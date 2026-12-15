// Dev check for burst rooms (docs/traps-and-bursts.html, "Burst rooms"; server/bursts.ts), in process, no network. First on a tiny
// level built here with LevelBuilder, then on every chapter that has burst rooms:
//   static: each room is sealed with its door shut (flood fill), its door is a 'side' door on the room's storey
//     that opens onto walkable floor the team can reach, it isn't in a safe room, a holdout's area or lanes,
//     door ids fit the door mask (<= 30), and its supplies lie inside it (kept); every side door, real or
//     look-alike, sits in a full-height wall, no lower than the ceiling of any room behind it (no tell by height);
//   headless: a survivor pair walks past a forced-live fuse room and a forced-live behind room and each bursts
//     ('burst' and 'door' events, the door bit, its zombies spawned inside, the first ones stumbling, nothing
//     before); a room forced dud never bursts; a holdout holds a lit room shut; a checkpoint restore shuts and
//     re-picks every room; the live pick is never empty.
// Exit code 1 on failure. Usage: npx tsx scripts/check-bursts.ts
import { CHAPTERS, chapterNo, getLevel } from '../shared/chapters';
import { CEIL_H, PSTATE, STOREY, TICK_HZ, TILE, ZSTATE, ZT } from '../shared/constants';
import {
  ALL_OPEN,
  F,
  isIndoor,
  Level,
  LevelBuilder,
  type BurstRoom,
  type Rect,
} from '../shared/level';
import type { GameEvent, ServerMsg } from '../shared/protocol';
import { dataOf, type ChapterData } from '../server/chapterdata';
import { Room } from '../server/room';
import { INF } from '../server/tuning';
import type { Player } from '../server/types';
import { sideDoorKey } from '../client/src/side-role';
import { STYLES as classic } from '../client/src/classic/sidedoor-style';
import { STYLES as realism } from '../client/src/sidedoor-style';
function sideDoorStyle(...args: Parameters<typeof sideDoorKey>) {
  const key = sideDoorKey(...args);
  const a = classic[key],
    b = realism[key];
  if (!a || !b || a.key !== key || b.key !== key || a.shape !== b.shape)
    throw Error('Mismatched side door ' + key);
  return a;
}

/** Least distance (tiles) from a burst-room door to a safe-room door (docs/traps-and-bursts.html, "Burst rooms": 25 m). */
const SAFE_GAP = 13;
let failed = 0;
const fail = (msg: string) => {
  console.error('FAIL:', msg);
  failed++;
};
const DT = 1 / TICK_HZ;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const R = (o: object) => o as any;
const inRect = (r: Rect, x: number, z: number) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;

/** The tiny test level: a corridor with a fuse room north of it, a behind room south, and an `either` room with a Charger. */
function tinyLevel(): Level {
  const b = new LevelBuilder(46, 22);
  b.carve(1, 8, 44, 11, F.ASPHALT);
  b.burstRoom({ x0: 10, z0: 3, x1: 13, z1: 6 }, { x0: 11, z0: 7, x1: 12, z1: 7 }, '+z', {
    trigger: 'fuse',
  });
  b.burstRoom({ x0: 24, z0: 13, x1: 27, z1: 16 }, { x0: 25, z0: 12, x1: 26, z1: 12 }, '-z', {
    trigger: 'behind',
  });
  b.burstRoom({ x0: 34, z0: 3, x1: 37, z1: 6 }, { x0: 35, z0: 7, x1: 36, z1: 7 }, '+z', {
    trigger: 'either',
    special: 'charger',
  });
  b.fakeDoor(18, 7, 19, 7, '+z');
  b.start([
    [2.5, 9.5],
    [2.5, 10.5],
    [3.5, 9.5],
    [3.5, 10.5],
  ]);
  b.reach({ x0: 42, z0: 8, x1: 44, z1: 11 }, { objective: 'Walk to the end' });
  return new Level(b.done({ id: 'burst-test', title: 'Burst test', subtitle: '', intro: '' }));
}
function burstTestData(L: Level): ChapterData {
  return {
    ...dataOf(L),
    route: {
      start: L.def.steps.map(() => 0),
      len: L.def.steps.map(() => 40),
      total: 40 * L.def.steps.length,
    },
  };
}

// ------------------------------------------------------------------ static checks
function staticChecks(name: string, L: Level): void {
  const def = L.def,
    list = def.bursts ?? [];
  let side = 0;
  for (const br of list) side |= 1 << br.door;
  const routeDoors = ALL_OPEN & ~side;
  const start = L.node(def.startCell.x, def.startCell.z, def.startCell.lv ?? 0);
  const reach = L.distanceField([start], routeDoors);
  const noGo: { what: string; r: Rect }[] = [];
  def.steps.forEach((s, k) => {
    if (s.area && (s.checkpoint || s.kind === 'holdout' || s.hold))
      noGo.push({ what: `step ${k} ${s.checkpoint ? 'safe room' : 'holdout area'}`, r: s.area });
    for (const [lane, rs] of Object.entries(s.lanes ?? {}))
      for (const r of rs) noGo.push({ what: `step ${k} lane ${lane}`, r });
  });
  // Safe-room doors: any other door with a cell beside SAFE floor on its storey.
  const safeDoors = def.doors.filter((d) => {
    if (d.kind === 'side') return false;
    for (let z = d.z0; z <= d.z1; z++)
      for (let x = d.x0; x <= d.x1; x++)
        for (const [ox, oz] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          if (L.inBounds(x + ox, z + oz) && def.floor[L.node(x + ox, z + oz, d.lv)] === F.SAFE)
            return true;
        }
    return false;
  });
  const seenDoors = new Set<number>();
  list.forEach((br: BurstRoom, i) => {
    const tag = `${name} burst ${i}`,
      d = def.doors[br.door],
      lv = br.lv;
    if (br.id !== i) fail(`${tag}: id ${br.id} is not its index`);
    if (!d) {
      fail(`${tag}: door ${br.door} missing`);
      return;
    }
    if (seenDoors.has(br.door)) fail(`${tag}: door ${br.door} shared with another room`);
    seenDoors.add(br.door);
    if (d.kind !== 'side') fail(`${tag}: door ${br.door} is kind '${d.kind}', not 'side'`);
    if (d.lv !== lv) fail(`${tag}: door on storey ${d.lv}, room on ${lv}`);
    if (br.door > 30) fail(`${tag}: door id ${br.door} > 30 does not fit the door mask`);
    if (def.steps.some((s) => s.opens.includes(br.door) || s.closes.includes(br.door)))
      fail(`${tag}: a quest step opens or closes its door`);
    const fx = br.face === '+x' ? 1 : br.face === '-x' ? -1 : 0,
      fz = br.face === '+z' ? 1 : br.face === '-z' ? -1 : 0;
    // Sealed: flood the room's floor with every door shut; nothing outside the room may be reached.
    const seed: number[] = [];
    for (let z = br.room.z0; z <= br.room.z1; z++)
      for (let x = br.room.x0; x <= br.room.x1; x++)
        if (!L.blocked(L.node(x, z, lv), 0)) seed.push(L.node(x, z, lv));
    if (seed.length < 4) fail(`${tag}: only ${seed.length} walkable tiles inside`);
    const shut = L.distanceField(seed, 0);
    let leak = -1;
    for (let n = 0; n < L.N && leak < 0; n++)
      if (shut[n] < INF && !(L.lvOf(n) === lv && inRect(br.room, L.nodeX(n), L.nodeZ(n)))) leak = n;
    if (leak >= 0)
      fail(
        `${tag}: not sealed with its door shut: reaches tile ${L.nodeX(leak)},${L.nodeZ(leak)} storey ${L.lvOf(leak)}`,
      );
    // The door: every cell backs onto the room and opens onto walkable floor outside, which the team can reach.
    let outOk = 0,
      backOk = true;
    for (let z = d.z0; z <= d.z1; z++)
      for (let x = d.x0; x <= d.x1; x++) {
        if (!inRect(br.room, x - fx, z - fz)) backOk = false;
        const o = L.node(x + fx, z + fz, lv);
        if (
          L.inBounds(x + fx, z + fz) &&
          !L.blocked(o, routeDoors) &&
          !inRect(br.room, x + fx, z + fz) &&
          reach[o] < INF
        )
          outOk++;
      }
    if (!backOk) fail(`${tag}: door ${br.door} does not back onto the room (face ${br.face})`);
    if (!outOk)
      fail(`${tag}: door ${br.door} does not open onto walkable floor the team can reach`);
    if (seed.length && !(L.distanceField(seed, routeDoors | (1 << br.door))[start] < INF))
      fail(`${tag}: the room doesn't join the route with its door open`);
    // Not in a safe room, holdout area or lane.
    const touches = (r: Rect) =>
      (r.lv ?? 0) === lv &&
      !(
        r.x1 < Math.min(br.room.x0, d.x0) - 1 ||
        r.x0 > Math.max(br.room.x1, d.x1) + 1 ||
        r.z1 < Math.min(br.room.z0, d.z0) - 1 ||
        r.z0 > Math.max(br.room.z1, d.z1) + 1
      );
    for (const g of noGo) if (touches(g.r)) fail(`${tag}: room or door in ${g.what}`);
    for (let z = d.z0; z <= d.z1; z++)
      for (let x = d.x0; x <= d.x1; x++) {
        if (L.inBounds(x + fx, z + fz) && def.floor[L.node(x + fx, z + fz, lv)] === F.SAFE)
          fail(`${tag}: door opens onto safe-room floor`);
      }
    for (const p of [...def.spawns, ...Object.values(def.checkpointSpawns).flat()]) {
      if (
        Math.abs((p.y ?? 0) / 4.2 - lv) < 0.5 &&
        Math.hypot(p.x - (d.x0 + 1) * TILE, p.z - (d.z0 + 1) * TILE) < 8
      )
        fail(`${tag}: door within 8 m of a spawn point`);
    }
    // At least SAFE_GAP tiles (25 m) from every safe-room door on its storey (closest door cells).
    for (const sd of safeDoors) {
      if (sd.lv !== lv) continue;
      let best = Infinity;
      for (let z = d.z0; z <= d.z1; z++)
        for (let x = d.x0; x <= d.x1; x++)
          for (let sz = sd.z0; sz <= sd.z1; sz++)
            for (let sx = sd.x0; sx <= sd.x1; sx++)
              best = Math.min(best, Math.hypot(x - sx, z - sz));
      if (best < SAFE_GAP)
        fail(
          `${tag}: door ${br.door} is ${best.toFixed(1)} tiles (${(best * TILE).toFixed(1)} m) from safe-room door ${sd.id}${sd.label ? ` "${sd.label}"` : ''}, under ${SAFE_GAP}`,
        );
    }
    // Supplies inside, kept.
    if (!br.supplies.length) fail(`${tag}: no supplies`);
    for (const pid of br.supplies) {
      const pk = def.pickups[pid];
      if (!pk) {
        fail(`${tag}: supply ${pid} missing`);
        continue;
      }
      if (
        !inRect(br.room, Math.floor(pk.x / TILE), Math.floor(pk.z / TILE)) ||
        L.storeyOf(pk.y) !== lv
      )
        fail(`${tag}: supply ${pid} (${pk.kind}) is outside the room`);
      if (!pk.keep) fail(`${tag}: supply ${pid} is not 'keep' (loot thinning would remove it)`);
    }
  });
  for (const d of def.doors)
    if (d.kind === 'side' && !seenDoors.has(d.id))
      fail(`${name}: side door ${d.id} belongs to no burst room`);
  if (list.length) console.log(`ok: ${name}: ${list.length} burst room(s) checked statically`);
}

/**
 * Look-alike doors: every tile a FakeDoor covers is a solid wall tile (no floor, not upstairs air, not a prop,
 * not a door) and the tile on its `face` side is walkable floor, so it reads as a door in a wall like a real one.
 */
function fakeDoorChecks(name: string, L: Level): void {
  const def = L.def;
  let bad = 0;
  (def.fakeDoors ?? []).forEach((f, i) => {
    const lv = f.lv ?? 0,
      fx = f.face === '+x' ? 1 : f.face === '-x' ? -1 : 0,
      fz = f.face === '+z' ? 1 : f.face === '-z' ? -1 : 0;
    const tag = `${name} fake door ${i} (${f.x0},${f.z0})-(${f.x1},${f.z1}) storey ${lv} face ${f.face}`;
    for (let z = f.z0; z <= f.z1; z++)
      for (let x = f.x0; x <= f.x1; x++) {
        if (!L.inBounds(x, z)) {
          fail(`${tag}: tile ${x},${z} out of bounds`);
          bad++;
          continue;
        }
        const n = L.node(x, z, lv);
        if (!(
          def.solid[n] === 1 &&
          def.floor[n] === F.NONE &&
          !def.air[n] &&
          !def.propCell[n] &&
          def.doorCell[n] < 0
        )) {
          fail(`${tag}: tile ${x},${z} is not solid wall`);
          bad++;
        }
        const ox = x + fx,
          oz = z + fz;
        if (
          !L.inBounds(ox, oz) ||
          def.solid[L.node(ox, oz, lv)] !== 0 ||
          def.floor[L.node(ox, oz, lv)] === F.NONE ||
          def.floor[L.node(ox, oz, lv)] === F.WATER
        ) {
          fail(`${tag}: no walkable floor at ${ox},${oz} on its face side`);
          bad++;
        }
      }
  });
  if ((def.fakeDoors ?? []).length && !bad)
    console.log(
      `ok: ${name}: ${def.fakeDoors.length} look-alike door(s) sit in walls facing floor`,
    );
  // No tell by paint: every door style (client/src/side-role.ts) the chapter shows is worn by real doors and by look-alikes.
  const worn = new Map<string, [number, number]>();
  const wear = (key: string, i: number) => {
    const w = worn.get(key) ?? [0, 0];
    w[i]++;
    worn.set(key, w);
  };
  for (const b of def.bursts ?? []) {
    const d = def.doors[b.door];
    if (d) wear(sideDoorStyle(def, d, b.lv, b.face).key, 0);
  }
  for (const f of def.fakeDoors ?? []) wear(sideDoorStyle(def, f, f.lv ?? 0, f.face).key, 1);
  let odd = 0;
  for (const [key, [real, fake]] of worn)
    if (!real || !fake) {
      fail(
        `${name}: door style '${key}' is on ${real} real door(s) and ${fake} look-alike(s): it gives them away`,
      );
      odd++;
    }
  if (worn.size && !odd)
    console.log(
      `ok: ${name}: door styles ${[...worn].map(([k, [r, f]]) => `${k} (${r} real, ${f} fake)`).join(', ')}`,
    );
}

/**
 * No tell by height: a side door (real or look-alike) must sit in a full-height wall. Its own wall column reaches the
 * ceiling (so every door gets the same leaves and header, client/src/closed-storeys.ts topOf), and every wall tile of its
 * run with an indoor floor right behind it is at least as tall as that room's ceiling (else the room's ceiling and
 * roof show over the wall behind a real door, and nothing does behind a look-alike).
 * The run checked: a real door's whole front wall (the room's extent along the wall, +-1), a look-alike's tiles +-2.
 * (A wall exactly CEIL_H tall still shows the 0.3 m roof slab of a room with nothing built on it, as every wall of a
 * storey-high hut does all round: the doors of such huts have look-alikes on the same hut.)
 */
function wallHeightChecks(name: string, L: Level): void {
  const def = L.def,
    W = def.W,
    WH = W * def.H,
    levels = def.levels ?? 1;
  const side = new Uint8Array(WH * levels);
  for (const d of def.doors)
    if (d.kind === 'side')
      for (let z = d.z0; z <= d.z1; z++)
        for (let x = d.x0; x <= d.x1; x++) side[(d.lv ?? 0) * WH + z * W + x] = 1;
  const solid = (n: number) => side[n] === 1 || (def.floor[n] === F.NONE && !def.air[n]);
  /** Top (absolute m) of the wall stack node (x,z,lv) stands in, as client/src/closed-storeys.ts closedStoreys draws it; -1 if not a wall. */
  const stackTop = (x: number, z: number, lv: number): number => {
    const c = z * W + x;
    for (let k = 0; k < levels;) {
      const n = k * WH + c;
      if (!(solid(n) && (k === 0 || def.wallH[n] > 0 || side[n]))) {
        k++;
        continue;
      }
      let j = k + 1;
      while (
        j < levels &&
        solid(j * WH + c) &&
        (def.wallH[j * WH + c] === 0 || side[j * WH + c] || side[(j - 1) * WH + c])
      )
        j++;
      if (lv >= k && lv < j) {
        let h = 0;
        for (let i = k; i < j; i++) {
          const m = i * WH + c,
            own = def.wallH[m];
          if (!side[m]) {
            if (own > 0) h = own;
          } else if (i === j - 1) h = own > i * STOREY ? own : (i + 1) * STOREY;
        }
        return j < levels ? Math.min(h, j * STOREY) : h;
      }
      k = j;
    }
    return -1;
  };
  let bad = 0,
    checked = 0;
  const all = [
    ...(def.bursts ?? []).map((b) => ({
      tag: `real door (burst ${b.id})`,
      r: def.doors[b.door] as Rect,
      lv: b.lv,
      face: b.face,
      room: b.room as Rect | null,
    })),
    ...(def.fakeDoors ?? []).map((f, i) => ({
      tag: `look-alike ${i}`,
      r: f as Rect,
      lv: f.lv ?? 0,
      face: f.face,
      room: null as Rect | null,
    })),
  ];
  for (const { tag, r, lv, face, room } of all) {
    if (!r) continue;
    checked++;
    const fx = face === '+x' ? 1 : face === '-x' ? -1 : 0,
      fz = face === '+z' ? 1 : face === '-z' ? -1 : 0,
      ax = fz ? 1 : 0,
      az = fx ? 1 : 0;
    const where = `${name} ${tag} at tiles (${r.x0},${r.z0})-(${r.x1},${r.z1}) storey ${lv} face ${face}, world (${r.x0 + r.x1 + 1},${r.z0 + r.z1 + 1})`;
    const base = lv * STOREY,
      low: string[] = [];
    // (a) The door's own column reaches the ceiling.
    for (let z = r.z0; z <= r.z1; z++)
      for (let x = r.x0; x <= r.x1; x++) {
        const t = stackTop(x, z, lv);
        if (t - base < CEIL_H - 0.001)
          low.push(`door tile ${x},${z} wall top ${(t - base).toFixed(2)} m < ceiling ${CEIL_H}`);
      }
    // (b) Every wall tile of the run with an indoor floor right behind it is as tall as that room's ceiling.
    const a0 = room ? (ax ? room.x0 : room.z0) - 1 : (ax ? r.x0 : r.z0) - 2,
      a1 = room ? (ax ? room.x1 : room.z1) + 1 : (ax ? r.x1 : r.z1) + 2;
    const line = fx > 0 ? r.x1 : fx < 0 ? r.x0 : fz > 0 ? r.z1 : r.z0;
    for (let a = a0; a <= a1; a++) {
      const x = ax ? a : line,
        z = ax ? line : a,
        bx = x - fx,
        bz = z - fz;
      if (!L.inBounds(x, z) || !L.inBounds(bx, bz) || !solid(lv * WH + z * W + x)) continue;
      const nb = lv * WH + bz * W + bx;
      if (!isIndoor(def.floor[nb]) || def.ramp[nb]) continue;
      const t = stackTop(x, z, lv) - base;
      if (t < CEIL_H - 0.001)
        low.push(
          `wall ${x},${z} top ${t.toFixed(2)} m under the ceiling (${CEIL_H} m) of the room behind it at ${bx},${bz}`,
        );
    }
    if (low.length) {
      bad++;
      fail(
        `${where}: wall too low (the room behind shows over it, or the door is short): ${low.join('; ')}`,
      );
    }
  }
  if (checked && !bad)
    console.log(
      `ok: ${name}: all ${checked} side door(s) sit in full-height walls (nothing shows over them)`,
    );
}

// ------------------------------------------------------------------ headless runs
interface Run {
  room: Room;
  ps: Player[];
  events: GameEvent[];
  tick: (n?: number) => void;
}
function setup(L: Level | number, players = 2): Run {
  const events: GameEvent[] = [];
  const ws = {
    readyState: 1,
    send(raw: string) {
      const m = JSON.parse(raw) as ServerMsg;
      if (m.t === 's') events.push(...m.ev);
    },
  };
  const room = new Room('B', typeof L === 'number' ? L : 0, true);
  room.destroy();
  if (typeof L !== 'number') room.loadTestLevel(burstTestData(L));
  const ps: Player[] = [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  for (let i = 0; i < players; i++) ps.push(room.addPlayer(ws as any, `T${i}`)!);
  room.onMessage(ps[0], { t: 'dbgf', calm: 1, god: 1 });
  // Every route door open (side doors shut), and the quest frozen, so the walk is free and no step starts a holdout.
  R(room).doors = ALL_OPEN & ~room.bursts.sideMask;
  R(room).step = room.L.def.steps.length;
  const tick = (n = 1) => {
    for (let i = 0; i < n; i++) room.tick(DT);
  };
  tick(6);
  events.length = 0;
  return { room, ps, events, tick };
}
function put(room: Room, p: Player, x: number, y: number, z: number): void {
  p.x = x;
  p.z = z;
  p.y = y;
  p.gy = y;
  p.freeAt = 0;
  R(room).place(p);
}
/** A walk past room `i`: nodes from a little before its door (lower route distance), past the door, to a little after. */
function routePast(room: Room, i: number): number[] | null {
  const L = room.L,
    g = R(room.bursts).geo[i],
    go = room.doors,
    progress: Int16Array = R(room).cd.progress;
  const near = L.distanceField([g.out], go);
  let before = -1,
    after = -1;
  for (let n = 0; n < L.N; n++) {
    if (near[n] < 5 || near[n] > 9 || progress[n] >= INF) continue;
    if (progress[n] < g.prog - 2 && (before < 0 || progress[n] < progress[before])) before = n;
    if (progress[n] > g.prog + 2 && (after < 0 || progress[n] > progress[after])) after = n;
  }
  if (before < 0 || after < 0) return null;
  const down = (from: number, to: number): number[] => {
    const f = L.distanceField([to], go),
      path = [from];
    let c = from;
    for (let k = 0; k < 200 && c !== to; k++) {
      let best = -1;
      for (let j = 0; j < 4; j++) {
        const m = L.adj[c * 4 + j];
        if (m >= 0 && f[m] < f[c] && (best < 0 || f[m] < f[best])) best = m;
      }
      if (best < 0) break;
      path.push((c = best));
    }
    return path;
  };
  return [...down(before, g.out), ...down(g.out, after).slice(1)];
}
/** Walk the pair along `path` at 4 m/s, then stand `wait` s; stops early when `onTick` says so. */
function walk(run: Run, path: number[], wait: number, onTick?: () => boolean): void {
  const { room, ps } = run,
    L = room.L,
    step = 4 * DT;
  const at = L.centre(path[0]);
  for (const p of ps) put(room, p, at.x, at.y, at.z);
  let k = 1;
  for (let t = 0; t < 60 / DT; t++) {
    if (k < path.length) {
      const c = L.centre(path[k]),
        p0 = ps[0],
        dx = c.x - p0.x,
        dz = c.z - p0.z,
        d = Math.hypot(dx, dz);
      const nx = d <= step ? c.x : p0.x + (dx / d) * step,
        nz = d <= step ? c.z : p0.z + (dz / d) * step;
      ps.forEach((p, j) => put(room, p, nx + j * 0.15, c.y, nz));
      if (d <= step) k++;
    } else if ((wait -= DT) <= 0) return;
    run.tick();
    if (onTick?.()) return;
  }
}

function burstRun(name: string, L: Level | number, i: number, mode: 'fuse' | 'behind'): void {
  const run = setup(L),
    { room } = run,
    br = room.L.def.bursts[i],
    tag = `${name} burst ${i} (${mode})`;
  for (let j = 0; j < room.L.def.bursts.length; j++)
    room.bursts.setForce(j, j === i ? mode : 'dud');
  const path = routePast(room, i);
  if (!path) {
    fail(`${tag}: no walkable route past the door (5-9 tiles each side, along the route)`);
    return;
  }
  const want = room.bursts.size(i),
    d = room.L.def.doors[br.door];
  let leaked = '';
  walk(run, path, 4, () => {
    if (!room.bursts.spent(i)) {
      if (run.events.some((e) => e[0] === 'burst' || (e[0] === 'door' && e[1] === br.door)))
        leaked = 'an event';
      if (room.doors & (1 << br.door)) leaked = 'the door bit';
      return false;
    }
    return true;
  });
  if (leaked) fail(`${tag}: ${leaked} went out before the burst`);
  const fired = room.bursts.fired.find((f) => f.id === i);
  if (!fired) {
    fail(`${tag}: walking past did not burst it`);
    return;
  }
  run.tick(SNAP_FLUSH);
  if (!run.events.some((e) => e[0] === 'burst' && e[1] === i)) fail(`${tag}: no 'burst' event`);
  if (!run.events.some((e) => e[0] === 'door' && e[1] === br.door && e[2] === 1))
    fail(`${tag}: no 'door' open event`);
  if (!(room.doors & (1 << br.door))) fail(`${tag}: door bit not set`);
  if (fired.zombies.length !== want - (fired.special >= 0 ? 3 : 0))
    fail(`${tag}: ${fired.zombies.length} zombies, wanted ${want}`);
  const area = {
    x0: Math.min(br.room.x0, d.x0),
    z0: Math.min(br.room.z0, d.z0),
    x1: Math.max(br.room.x1, d.x1),
    z1: Math.max(br.room.z1, d.z1),
  };
  const zs = fired.zombies.map((id) => room.zombies.get(id)).filter((z) => z);
  // Zombies may have walked a few ticks since; within a tile of the room (they spawned in it).
  const outside = zs.filter(
    (z) =>
      !inRect(
        { x0: area.x0 - 1, z0: area.z0 - 1, x1: area.x1 + 1, z1: area.z1 + 1 },
        Math.floor(z!.x / TILE),
        Math.floor(z!.z / TILE),
      ),
  );
  if (outside.length)
    fail(`${tag}: ${outside.length} zombie(s) not in the room just after the burst`);
  console.log(
    `ok: ${tag}: burst on the walk past, ${fired.zombies.length} zombies inside, door ${br.door} open`,
  );
}
/** Ticks to the next snapshot (events are sent with it). */
const SNAP_FLUSH = 4;

function dudRun(name: string, L: Level | number, i: number): void {
  const run = setup(L),
    { room } = run,
    br = room.L.def.bursts[i],
    tag = `${name} burst ${i} (dud)`;
  room.onMessage(run.ps[0], { t: 'dbgb', all: 'dud' } as never);
  const path = routePast(room, i);
  if (!path) {
    fail(`${tag}: no walkable route past the door`);
    return;
  }
  walk(run, path, 6);
  run.tick(SNAP_FLUSH);
  if (room.bursts.fired.length || run.events.some((e) => e[0] === 'burst'))
    fail(`${tag}: a dud burst`);
  else if (room.doors & (1 << br.door)) fail(`${tag}: a dud's door opened`);
  else console.log(`ok: ${tag}: walking past a dud does nothing`);
}

function rulesRun(name: string, L: Level | number, i: number): void {
  const tag = `${name} burst ${i}`;
  // A holdout holds a room shut; it can go once the holdout is over.
  {
    const run = setup(L),
      { room } = run;
    room.bursts.setForce(i, 'fuse');
    const path = routePast(room, i);
    if (!path) return;
    R(room).holdout = 30;
    walk(run, path.slice(0, path.indexOf(R(room.bursts).geo[i].out) + 1), 3);
    if (room.bursts.fired.length) fail(`${tag}: burst during a holdout`);
    R(room).holdout = -1;
    run.tick(Math.ceil(2 / DT));
    if (!room.bursts.spent(i))
      fail(`${tag}: did not burst after the holdout ended with a survivor at its door`);
    else console.log(`ok: ${tag}: shut through a holdout, bursts after it`);
    // A survivor down blocks it too.
    const run2 = setup(L),
      r2 = run2.room;
    r2.bursts.setForce(i, 'fuse');
    run2.ps[1].st = PSTATE.DOWN;
    walk(run2, path.slice(0, path.indexOf(R(r2.bursts).geo[i].out) + 1), 3);
    if (r2.bursts.fired.length) fail(`${tag}: burst with a survivor down`);
    else console.log(`ok: ${tag}: shut while a survivor is down`);
    // Checkpoint restore after the burst: every side door shut again, rooms re-picked, the pick never empty.
    room.onMessage(run.ps[0], { t: 'dbgb', id: i, mode: 'auto' } as never);
    R(room).checkpoint = { step: 0, doors: room.doors, taken: [] };
    room.reset(true);
    if (room.doors & room.bursts.sideMask)
      fail(`${tag}: a checkpoint restore left a side door open`);
    if (room.bursts.fired.length || room.bursts.spent(i))
      fail(`${tag}: a checkpoint restore left the room spent`);
    let empty = 0;
    for (let k = 0; k < 50; k++) {
      room.reset(false);
      if (!room.bursts.liveRooms().length) empty++;
    }
    if (empty) fail(`${name}: ${empty}/50 picks had no live room`);
    else console.log(`ok: ${name}: restores shut every side door and re-pick (never none live)`);
  }
}

function headless(name: string, L: Level | number): void {
  const list = (typeof L === 'number' ? getLevel(L) : L).def.bursts ?? [];
  if (!list.length) return;
  const fuse = list.find((b) => b.trigger !== 'behind') ?? list[0];
  const behind =
    list.find((b) => b.trigger !== 'fuse' && b !== fuse) ?? list.find((b) => b !== fuse) ?? list[0];
  burstRun(name, L, fuse.id, 'fuse');
  burstRun(name, L, behind.id, 'behind');
  const sp = list.find((b) => b.special);
  if (sp && sp !== fuse && sp !== behind) burstRun(name, L, sp.id, 'fuse');
  dudRun(name, L, fuse.id);
  rulesRun(name, L, fuse.id);
}

// The tiny level: everything, plus the stumble and the special.
{
  const L = tinyLevel();
  staticChecks('tiny', L);
  fakeDoorChecks('tiny', L);
  wallHeightChecks('tiny', L);
  headless('tiny', L);
  // The special room with four survivors: a Charger in the doorway, ability locked, the first two stumbling.
  const run = setup(L, 4),
    { room } = run;
  R(room).ch = 3; // late in the campaign: the Charger is introduced
  room.onMessage(run.ps[0], { t: 'dbgb', id: 2, mode: 'fuse', go: 1 } as never);
  const f = room.bursts.fired[0];
  if (!f) fail('tiny: dbgb go did not burst room 2');
  else {
    const zs = f.zombies.map((id) => room.zombies.get(id)!);
    if (f.special < 0) fail('tiny: room 2 with four survivors brought no special');
    else if (zs[0].type !== f.special || !(zs[0].sp >= 1 && zs[0].leapCd >= 1))
      fail('tiny: the special is not first or its ability is not locked');
    if (!zs.slice(0, 2).every((z) => z.st === ZSTATE.STAGGER && z.stun > 0))
      fail('tiny: the first two do not stumble');
    if (zs.slice(2).some((z) => z.stun > 0)) fail('tiny: zombies past the first two stumble');
    if (f.zombies.length !== room.bursts.size(2) - 3)
      fail(`tiny: room 2 spawned ${f.zombies.length}, size ${room.bursts.size(2)}`);
    console.log(
      `ok: tiny: special room, ${f.zombies.length} out (special type ${f.special}), first two stumble, ability locked`,
    );
  }
  // The special obeys the director's per-type cap: with a Charger already up (two survivors: cap 1), commons instead.
  {
    const c = setup(L, 2);
    R(c.room).ch = 3;
    c.room.onMessage(c.ps[0], { t: 'dbgf', calm: 0 });
    for (const z of [...c.room.zombies.values()]) c.room.zombies.delete(z.id);
    R(c.room).spawnZombie(ZT.CHARGER, 80, 0, 38);
    c.room.bursts.setForce(2, 'fuse');
    c.room.bursts.fire(2);
    const f2 = c.room.bursts.fired[0];
    if (!f2 || f2.special >= 0) fail('tiny: a burst room brought a second Charger past its cap');
    else if (f2.zombies.length !== c.room.bursts.size(2))
      fail(`tiny: capped special room spawned ${f2.zombies.length}, size ${c.room.bursts.size(2)}`);
    else console.log('ok: tiny: with the Charger cap hit, the room comes out all commons');
  }
  // No burst during the escape after a Big Hold On.
  {
    const e = setup(L, 2),
      g0 = R(e.room.bursts).geo[0];
    e.room.bursts.setForce(0, 'fuse');
    R(e.room).escape = { step: 99, names: [], t: 1e9 };
    for (const p of e.ps) put(e.room, p, g0.x + g0.fx * 1.5, g0.y, g0.z + g0.fz * 1.5);
    e.tick(Math.ceil(3 / DT));
    if (e.room.bursts.fired.length) fail('tiny: burst during the Big Hold On escape');
    else console.log('ok: tiny: shut during the escape after a Big Hold On');
  }
  // Knockback: a survivor at the door is thrown back when it bursts.
  const run2 = setup(L, 2),
    r2 = run2.room,
    g = R(r2.bursts).geo[0];
  put(r2, run2.ps[0], g.x + g.fx * 1.2, g.y, g.z + g.fz * 1.2);
  put(r2, run2.ps[1], g.x + g.fx * 8, g.y, g.z + g.fz * 1.2 + 8);
  r2.bursts.fire(0);
  run2.tick(SNAP_FLUSH);
  // (Both survivors share one test socket: every event arrives twice.)
  const kb = [...new Set(run2.events.filter((e) => e[0] === 'kb').map((e) => e[1]))];
  if (kb.length !== 1 || kb[0] !== run2.ps[0].id)
    fail(`tiny: knockback went to ${JSON.stringify(kb)}`);
  else console.log('ok: tiny: the survivor at the door is knocked back, the far one is not');
  // Sizes: solo 8 (Nightmare capped at 10), four survivors 12 / 16.
  const solo = setup(L, 1);
  if (solo.room.bursts.size(0) !== 8 || solo.room.bursts.size(1) !== 8)
    fail(`tiny: solo sizes ${solo.room.bursts.size(0)}/${solo.room.bursts.size(1)}, want 8`);
  const four = setup(L, 4);
  if (four.room.bursts.size(0) !== 12 || four.room.bursts.size(1) !== 16)
    fail(
      `tiny: four-survivor sizes ${four.room.bursts.size(0)}/${four.room.bursts.size(1)}, want 12/16`,
    );
  // Shut supplies can't be taken through the wall.
  const pid = L.def.bursts[0].supplies[0],
    pk = L.def.pickups[pid];
  put(four.room, four.ps[0], pk.x, pk.y, pk.z);
  four.room.onMessage(four.ps[0], { t: 'u', id: pid });
  four.tick(SNAP_FLUSH);
  if (four.events.some((e) => (e[0] === 'pk' || e[0] === 'got') && (e[1] === pid || e[2] === pid)))
    fail('tiny: took a supply from a shut room');
}

let tested = 0;
for (let ch = 0; ch < CHAPTERS.length; ch++) {
  const L = getLevel(ch),
    name = `ch${chapterNo(ch)}`;
  fakeDoorChecks(name, L);
  wallHeightChecks(name, L);
  if (!(L.def.bursts ?? []).length) {
    console.log(`${name}: no burst rooms`);
    continue;
  }
  staticChecks(name, L);
  headless(name, ch);
  tested++;
}
if (!tested) console.log('note: no chapter has burst rooms yet (only the tiny level was checked)');
if (failed) {
  console.error(`${failed} burst check(s) failed`);
  process.exit(1);
}
console.log('BURST CHECK PASSED');
process.exit(0);
