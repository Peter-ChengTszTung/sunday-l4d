// Headless check of the boss contract plumbing (docs/boss-contract.md): every signature boss spawns through the
// dev spawn with its scaled health and a 'boss' event and survives ticking; weak-spot claims reach the damage hook
// only while live; knockdown, sheet, swallow (firing from inside) and revive gating; a Step.boss spawns its boss.
//   npx tsx scripts/check-bosses.ts
import { Room } from '../server/room';
import { bossDef, bossHp } from '../server/bosses';
import { ZT, PSTATE, PSTATUS, ZTYPES, isSignature } from '../shared/constants';
import { BPART, BOSS_TYPE } from '../shared/bosses';
import { cellOf } from '../shared/level';
import type { GameEvent, PlayerSnap, ServerMsg } from '../shared/protocol';
import type { HitInfo, Player, Zombie } from '../server/types';
import type { BossDef } from '../server/bosses/types';

const DT = 1 / 30;
let failed = 0;
const fail = (msg: string) => {
  console.error('FAIL:', msg);
  failed++;
};
const events: GameEvent[] = [];
let lastP: PlayerSnap[] = [];
const ws = {
  readyState: 1,
  send(raw: string) {
    const m = JSON.parse(raw) as ServerMsg;
    if (m.t === 's') {
      events.push(...m.ev);
      lastP = m.p;
    }
  },
};
const room = new Room('BOSS', 0, true);
room.destroy();
const a = room.addPlayer(ws as never, 'A')!,
  b = room.addPlayer(ws as never, 'B')!;
const tick = (n = 1) => {
  for (let i = 0; i < n; i++) room.tick(DT);
};
tick(12);
// God mode: the placeholder bosses swing at whoever is near; only the revive check below wants someone down.
room.onMessage(a, { t: 'dbgf', god: 1 });
const L = room.L;
const status = (p: Player) => lastP.find((q) => q[0] === p.id)?.[16] ?? -1;
/** An open spot about `d` tiles from `p` on their storey (the start room is small: d is a hint). */
function near(p: Player, d: number): { x: number; z: number } {
  const lv = L.storeyOf(p.gy);
  for (let r = d; r < d + 8; r++)
    for (let k = 0; k < 16; k++) {
      const x = p.x + Math.cos((k / 16) * Math.PI * 2) * r * 2,
        z = p.z + Math.sin((k / 16) * Math.PI * 2) * r * 2;
      if (!L.inBounds(cellOf(x), cellOf(z)) || L.solidAt(cellOf(x), cellOf(z), room.doors, lv))
        continue;
      if (L.boxBlocked(x, p.gy, z, 0.9, room.doors)) continue;
      return { x, z };
    }
  return { x: p.x + 2, z: p.z };
}
const spawned = (type: number): Zombie | undefined =>
  [...room.zombies.values()].find((z) => z.type === type);
function dbgSpawn(type: number, d = 3): Zombie {
  const at = near(a, d);
  room.onMessage(a, { t: 'dbgz', zt: type, x: at.x, z: at.z });
  const z = [...room.zombies.values()].filter((q) => q.type === type).pop();
  if (!z) throw new Error(`dev spawn of ${ZTYPES[type].id} failed`);
  return z;
}
/** Swap hooks on a boss module for one test, then put them back. */
function patched<T>(def: BossDef, hooks: Partial<BossDef>, fn: () => T): T {
  const old: Partial<BossDef> = {};
  for (const k of Object.keys(hooks) as (keyof BossDef)[]) {
    (old as Record<string, unknown>)[k] = def[k];
    (def as unknown as Record<string, unknown>)[k] = hooks[k];
  }
  try {
    return fn();
  } finally {
    Object.assign(def, old);
    for (const k of Object.keys(old))
      if ((old as Record<string, unknown>)[k] === undefined)
        delete (def as unknown as Record<string, unknown>)[k];
  }
}
const shoot = (p: Player, h: number[][]) => {
  tick(8);
  room.onMessage(p, { t: 'f', w: 0, h: h as never, e: [p.x, p.gy + 1, p.z] });
};

// 1. Every signature boss: dev spawn, health, 'boss' event, ticks without trouble.
for (const type of Object.values(BOSS_TYPE).concat([ZT.PILLOW_M, ZT.PILLOW_S])) {
  events.length = 0;
  const z = dbgSpawn(type);
  if (!isSignature(type) || !bossDef(type)) fail(`${ZTYPES[type].id}: no module`);
  const want = bossHp(type, 2, 'normal');
  if (z.hp !== want) fail(`${ZTYPES[type].id}: hp ${z.hp}, want ${want}`);
  tick(2);
  if (!events.some((e) => e[0] === 'boss' && e[1] === type && e[2] === z.id))
    fail(`${ZTYPES[type].id}: no 'boss' event`);
  tick(60);
  if (!room.zombies.has(z.id)) fail(`${ZTYPES[type].id}: vanished while ticking`);
  room.remove(z);
}
console.log('ok: every boss spawns with scaled health and ticks');

// 2. Weak spots: a claim on a live part reaches the damage hook with that part; a part that isn't out is plain body.
{
  const nz = dbgSpawn(ZT.NURSE),
    bz = dbgSpawn(ZT.BELL, 5);
  const seen: HitInfo[] = [];
  const rec = {
    damage: (_z: Zombie, d: number, hit: HitInfo) => {
      seen.push(hit);
      return d;
    },
  };
  patched(bossDef(ZT.NURSE)!, rec, () =>
    patched(bossDef(ZT.BELL)!, rec, () => {
      shoot(a, [[nz.id, 1, 0, BPART.BAG1]]);
      shoot(a, [[bz.id, 1, 0, BPART.CLAPPER]]);
    }),
  );
  if (seen[0]?.part !== BPART.BAG1 || seen[0]?.kind !== 'bullet')
    fail(`nurse bag claim arrived as ${JSON.stringify(seen[0])}`);
  if (seen[1]?.part !== 0)
    fail(`a claim on the bell's hidden clapper counted as part ${seen[1]?.part}`);
  room.remove(nz);
  room.remove(bz);
  console.log('ok: weak-spot claims checked against aux');
}

// 3. Knockdown: status bit, no firing while flat, back up on time.
{
  const w = dbgSpawn(ZT.WALKER),
    hp0 = w.hp;
  room.knockdown(a, 1, a.x + 1, a.z, 4);
  tick(2);
  if (!(status(a) & PSTATUS.KNOCKED) || !events.some((e) => e[0] === 'kd' && e[1] === a.id))
    fail('knockdown not sent');
  shoot(a, [[w.id, 1, 0]]);
  if (w.hp !== hp0) fail('fired while knocked flat');
  tick(30);
  if (status(a) & PSTATUS.KNOCKED) fail('still knocked after its time');
  room.remove(w);
  console.log('ok: knockdown');
}

// 4. Sheet: a teammate's shove pulls it off.
{
  events.length = 0;
  room.sheet(a, 3);
  b.x = a.x;
  b.z = a.z + 1;
  b.gy = a.gy;
  b.ry = 0; // facing -z, toward A
  tick(8);
  if (!(status(a) & PSTATUS.SHEET)) fail('sheet not in status');
  b.lastShove = -9;
  room.onMessage(b, { t: 'v' });
  tick(2);
  if (!events.some((e) => e[0] === 'sheet' && e[1] === a.id && e[2] === 0 && e[3] === b.id))
    fail('a shove did not clear the sheet');
  console.log('ok: sheet');
}

// 5. Swallow: SWALLOWED status, fire only into the swallower (inside), released hook on unpin.
{
  const sz = dbgSpawn(ZT.SNACKER),
    w = dbgSpawn(ZT.WALKER, 4),
    whp = w.hp;
  const seen: HitInfo[] = [];
  let released = 0;
  patched(
    bossDef(ZT.SNACKER)!,
    {
      tick: (z, h) => {
        const v = h.players.get(z.target);
        if (v) h.hold(v, z.x, z.y, z.z);
      },
      damage: (_z, d, hit) => {
        seen.push(hit);
        return d;
      },
      released: () => {
        released++;
      },
    },
    () => {
      room.grab(sz, a);
      tick(2);
      if (!(status(a) & PSTATUS.SWALLOWED)) fail('swallow not in status');
      shoot(a, [[w.id, 1, 0]]);
      if (w.hp !== whp) fail('a swallowed survivor shot something outside');
      shoot(a, [[sz.id, 1, 0]]);
      if (!seen[0]?.inside || seen[0]?.part !== BPART.BELLY)
        fail(`shot from inside arrived as ${JSON.stringify(seen[0])}`);
      room.unpin(a);
      if (released !== 1) fail('released hook not called');
    },
  );
  room.remove(sz);
  room.remove(w);
  tick(2);
  console.log('ok: swallow and firing from inside');
}

// 6. Revive gating: a boss's reviveMul of 0 stops revives.
{
  const nz = dbgSpawn(ZT.NURSE, 6);
  patched(bossDef(ZT.NURSE)!, { reviveMul: () => 0, tick: () => {} }, () => {
    room.onMessage(a, { t: 'dbgf', god: 0 });
    room.damagePlayer(b, 500, b.x, b.z);
    room.onMessage(a, { t: 'dbgf', god: 1 });
    if (b.st !== PSTATE.DOWN) fail('teammate did not go down');
    a.x = b.x + 0.5;
    a.z = b.z;
    a.gy = b.gy;
    a.kdT = 0;
    room.onMessage(a, { t: 'r', id: b.id });
    tick(150);
    if (b.st !== PSTATE.DOWN) fail('revived while reviveMul was 0');
  });
  room.remove(nz);
  tick(150);
  if (b.st !== PSTATE.ALIVE) fail('revive did not resume with the boss gone');
  room.onMessage(a, { t: 'r', id: 0 });
  console.log('ok: revive gating');
}

// 7. A step's boss: Step.boss spawns it when the step begins (hidden ahead, or at bossAt).
{
  const k = Math.min(3, room.L.def.steps.length - 1),
    step = room.L.def.steps[k];
  step.boss = 'bell';
  events.length = 0;
  room.onMessage(a, { t: 'dbg', step: k });
  for (let i = 0; i < 120 && !spawned(ZT.BELL); i++) tick();
  tick(2); // the snapshot that carries its 'boss' event
  delete step.boss;
  if (!spawned(ZT.BELL) || !events.some((e) => e[0] === 'boss' && e[1] === ZT.BELL))
    fail('Step.boss did not bring its boss');
  else console.log('ok: Step.boss spawns its boss');
}

// 8. pathTiles: bounded walking distance.
{
  const at = { x: a.x, y: a.gy, z: a.z };
  if (room.pathTiles(at, at, 10) !== 0) fail('pathTiles to self is not 0');
  const there = near(a, 3),
    d = room.pathTiles(at, { x: there.x, y: a.gy, z: there.z }, 20);
  if (!(d > 0 && d <= 20)) fail(`pathTiles to a spot 3 tiles away gave ${d}`);
  console.log(`ok: pathTiles (${d} tiles)`);
}

if (failed) {
  console.error(`${failed} boss contract check(s) failed`);
  process.exit(1);
}
console.log('BOSS CONTRACT CHECKS PASSED');
process.exit(0);
