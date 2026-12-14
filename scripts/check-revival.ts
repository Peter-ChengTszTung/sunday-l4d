// Real room, wire rows and client roster, with no renderer or WebSocket needed.
import assert from 'node:assert/strict';
import type { Entity } from 'playcanvas';
import { Room } from '../server/room';
import type { Player } from '../server/types';
import { ANIM, PSTATE, STOREY } from '../shared/constants';
import type { PlayerSnap, RosterEntry, ServerMsg } from '../shared/protocol';
import { companion, RemoteState, type Companion, type SelfView } from '../client/src/remote-state';

const room = new Room('AIDE', 0, true);
room.destroy(); // Advance deterministically by hand.
const tick = (n = 4) => {
  for (let i = 0; i < n; i++) room.tick(1 / 30);
};
let rows: PlayerSnap[] = [];
const socket = {
  readyState: 1,
  send(body: string) {
    const msg = JSON.parse(body) as ServerMsg;
    if (msg.t === 's') rows = msg.p;
  },
};
const row = (p: Player) => rows.find((r) => r[0] === p.id)!;
const [a, b, c, d] = ['A', 'B', 'C', 'D'].map((name) => room.addPlayer(socket as never, name)!);
tick(12);
assert(rows.length === 4 && rows.every((r) => r.length === 17));
for (const p of [c, d]) {
  room.damagePlayer(p, 500, p.x, p.z);
  assert.equal(p.st, PSTATE.DOWN);
}
for (const [i, p] of [a, c, d, b].entries()) {
  p.x = a.x + i * 0.5;
  p.z = a.z;
  p.y = p.gy = a.gy;
  p.kdT = 0;
}
// Each helper explicitly chose the farther patient. Stagger the starts so
// each transfer has a different progress bar on the same snapshot.
room.onMessage(a, { t: 'r', id: d.id });
tick(12);
room.onMessage(b, { t: 'r', id: c.id });
tick();
assert.equal(row(a)[17], d.id);
assert.equal(row(b)[17], c.id);
assert(row(a)[11] & ANIM.REVIVE);
assert(row(d)[10] > row(c)[10] && row(c)[10] > 0);
const me: SelfView = {
  id: d.id,
  x: d.x,
  y: d.y,
  z: d.z,
  gy: d.gy,
  yaw: 0,
  pitch: 0,
  st: d.st,
  rev: row(d)[10],
};
type Dummy = {
  group: Entity;
  reach: number;
  visible: boolean;
  onScreen: boolean;
  animate(): void;
  dispose(): void;
};
class Roster extends RemoteState<
  Dummy,
  Companion<Dummy>,
  { me: SelfView; inRange(): boolean; fx: never; sfx: never; hud: never }
> {
  protected addMate(r: RosterEntry) {
    return companion(r.id, {
      group: { enabled: false } as Entity,
      reach: 0,
      visible: false,
      onScreen: false,
      animate() {},
      dispose() {},
    });
  }
  protected equip() {}
  protected infected(): never {
    throw Error('Unexpected infected');
  }
  protected releaseChibi() {}
  progress(p: Player) {
    return this.actProgress(this.mates.get(p.id)!);
  }
}
const roster = new Roster({
  me,
  inRange: () => false,
  fx: null as never,
  sfx: null as never,
  hud: null as never,
});
roster.sync(
  [a, b, c, d].map((p) => ({ id: p.id, name: p.name, look: 0 })),
  me.id,
);
roster.applyMates(rows, me.id);
assert.equal(roster.progress(a), row(d)[10]); // local patient
assert.equal(roster.progress(b), row(c)[10]); // remote patient
const mate = roster.mates.get(a.id)!;
// A renderer hiding a figure must never snap the simulation to its next update.
const oldX = mate.x;
mate.chibi.group.enabled = false;
row(a)[1] += 1;
roster.applyMates(rows, me.id);
assert.equal(mate.x, oldX);
assert.equal(mate.tx, row(a)[1]);
// Legacy snapshot. Prefer the closer patient, then exclude the other storey.
row(a).pop();
roster.applyMates(rows, me.id);
assert.equal(roster.progress(a), row(c)[10]);
row(c)[2] += STOREY;
roster.applyMates(rows, me.id);
assert.equal(roster.progress(a), row(d)[10]);
// Two helpers claiming the same patient. Only the accepted one may animate.
room.onMessage(b, { t: 'r', id: d.id });
tick();
assert.equal(row(a)[17], d.id);
assert.equal(row(b).length, 17);
assert.equal(row(b)[11] & ANIM.REVIVE, 0);
a.gy = a.y = d.gy + STOREY;
tick();
assert.equal(row(a).length, 17);
assert.equal(row(a)[11] & ANIM.REVIVE, 0);
assert.equal(row(b)[17], d.id);
room.onMessage(b, { t: 'r', id: 0 });
tick();
roster.applyMates(rows, me.id);
assert(rows.every((r) => r.length === 17 && !(r[11] & ANIM.REVIVE)));
assert([...roster.mates.values()].every((m) => !m.reviving));
console.log(
  'Four survivors, paired and competing revives, floor separation, legacy rows and hidden-figure interpolation passed.',
);
