// Wire checks over the real Room, including rejection paths. The packed tail
// is strictly optional and never grants a client the power to choose a result.
import assert from 'node:assert/strict';
import { Room } from '../server/room';
import { TESTROOM_CH } from '../shared/testroom';
import { WEAPONS, ZT, weaponIndex } from '../shared/constants';
import { BPART } from '../shared/bosses';
import {
  readContact,
  recordContact,
  type GameEvent,
  type HitClaim,
  type ShotEvent,
  type ServerMsg,
} from '../shared/protocol';
const base: ShotEvent = ['shot', 1, 3, 12, 1, 20];
for (const part of Object.values(BPART))
  for (const head of [true, false])
    for (const hard of [true, false]) {
      const shot: ShotEvent = [...base];
      const id = 14323;
      recordContact(shot, id, head, hard, part);
      const round = JSON.parse(JSON.stringify(shot)) as ShotEvent;
      assert.deepEqual(readContact(round[6]![0]), { id, part, head, hard });
      recordContact(shot, id, false, false);
      assert.deepEqual(shot, round);
    }
const logs: GameEvent[][] = [[], []];
const fake = (i: number) => ({
  readyState: 1,
  send(text: string) {
    const m = JSON.parse(text) as ServerMsg;
    if (m.t === 's') logs[i].push(...m.ev);
  },
});
const room = new Room('WIRE', TESTROOM_CH, true);
room.destroy();
const p = room.addPlayer(fake(0) as never, 'F')!;
room.addPlayer(fake(1) as never, 'S');
for (let i = 0; i < 5; i++) room.tick(1 / 30);
Object.assign(p, { x: 29, y: 0, gy: 0, z: 37, ry: 0 });
const z = room.spawn(0, 29, 0, 32);
const shoot = (w: number, h: HitClaim[]) => {
  room.time += 3;
  const cursor = room.events.length;
  room.onMessage(p, { t: 'f', w, h, e: [29, 1.17, 32] });
  const es = room.events.slice(cursor);
  const shot = es.find((e) => e[0] === 'shot');
  assert(shot, `no accepted test shot: ${w}`);
  return shot;
};
const pistol = weaponIndex('pistol');
assert.equal(shoot(pistol, []).length, 6);
assert.equal(shoot(pistol, [[999999, 1, 0]]).length, 6);
assert.equal(shoot(pistol, [[z.id, 0, 0]]).length, 6);
const far = room.spawn(0, 249, 0, 28);
assert.equal(shoot(pistol, [[far.id, 1, 0]]).length, 6);
const a = shoot(pistol, [[z.id, 1, 0]]);
assert.deepEqual(a[6]?.map(readContact), [{ id: z.id, head: false, hard: false, part: 0 }]);
// The clock accepts a short burst for jitter. Saturate that allowance first.
for (let i = 0; i < 8; i++) room.onMessage(p, { t: 'f', w: pistol, h: [], e: [29, 1, 32] });
const before = room.events.length;
room.onMessage(p, { t: 'f', w: pistol, h: [[z.id, 0, 1]], e: [29, 1, 32] });
assert.equal(room.events.length, before, 'rate rejection has no cosmetic event');
const hard = room.spawn(ZT.HARDHAT, 29, 0, 31);
assert.deepEqual(shoot(pistol, [[hard.id, 0, 1]])[6]?.map(readContact), [
  { id: hard.id, head: true, hard: true, part: 0 },
]);
const close = room.spawn(0, 29, 0, 36);
assert.deepEqual(
  shoot(weaponIndex('bat'), [
    [close.id, 1, 0],
    [far.id, 1, 0],
  ])[6]?.map(readContact),
  [{ id: close.id, head: false, hard: false, part: 0 }],
);
const chain = [room.spawn(0, 29, 0, 32), room.spawn(0, 29, 0, 30)];
const pierce = WEAPONS.findIndex((w) => w.pierce > 1 && w.slot !== 'mount');
assert(pierce >= 0);
const all = shoot(
  pierce,
  chain.map(({ id }) => [id, 1, 0]),
);
assert.deepEqual(
  all[6]?.map((n) => readContact(n).id),
  chain.map((z) => z.id),
);
// Rejected and empty shoves remain silent and short respectively.
// The optional list only describes accepted victims, on both clients.
room.time += 4;
p.ry = Math.PI / 2;
room.onMessage(p, { t: 'v' });
assert.deepEqual(room.events.at(-1), ['shove', p.id]);
const afterMiss = room.events.length;
room.onMessage(p, { t: 'v' });
assert.equal(room.events.length, afterMiss);
const pack = [room.spawn(0, 29.06, 0, 35.23), room.spawn(0, 29.78, 0, 35.83)];
room.spawn(0, 29.12, 0, 39);
room.spawn(0, 29.12, 4.2, 36);
p.ry = 0;
room.time += 4;
room.onMessage(p, { t: 'v' });
const pushes = room.events.filter((e) => e[0] === 'shove');
assert.deepEqual(pushes.at(-1), ['shove', p.id, pack.map((z) => z.id)]);
const hits = room.events.filter((e) => e[0] === 'shot');
for (let i = 0; i < 4; i++) room.tick(1 / 30);
for (const list of logs)
  assert.deepEqual(
    list.filter((e) => e[0] === 'shot'),
    hits,
  );
for (const list of logs)
  assert.deepEqual(
    list.filter((e) => e[0] === 'shove'),
    pushes,
  );
console.log('Grouped hand contacts, missed and rejected shoves passed.');
console.log(
  'Two receivers, validation gates, helmet, melee, piercing and BPART round trips passed.',
  hits.length,
  'shots.',
);
