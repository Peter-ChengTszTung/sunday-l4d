// Drive the real presentation instances from wire data. The eased vehicle distance
// is also read by main.ts for local collision. Verify both against the track,
// including turns, switches between escort legs and checkpoint teleports.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { chapterCount, getLevel } from '../shared/chapters';
import { CARRY_ST, ESCORT_ST, SPLIT_ST, carPose, pushOut, trackLen } from '../shared/quests';
import type { Entity } from 'playcanvas';
import { ZSTATE, ZTYPES } from '../shared/constants';

await import('./headless');
const frame = { myId: 7, x: 10, y: 4.2, z: 30, yaw: -0.3 };
const noop = () => {};
const fx = {
  poof: noop,
  rupture: noop,
  burst: noop,
  puff: noop,
  feathers: noop,
  featherPuff: noop,
  air: { fan: noop, plume: noop },
};
function at(node: Entity, x: number, y: number, z: number) {
  const p = node.getPosition();
  assert(
    Math.hypot(p.x - x, p.y - y, p.z - z) < 1e-4,
    `${node.name} at ${p}, expected ${x},${y},${z}`,
  );
}

async function exercise(classic: boolean) {
  const { app } = classic
    ? await import('../client/src/classic/gfx')
    : await import('../client/src/gfx');
  const { Ch5View } = classic
    ? await import('../client/src/classic/ch5view')
    : await import('../client/src/ch5view');
  const { Ch6View } = classic
    ? await import('../client/src/classic/ch6view')
    : await import('../client/src/ch6view');
  const { pickupGeo } = classic
    ? await import('../client/src/classic/pickups')
    : await import('../client/src/pickups');
  const taken = new Map<number, boolean>();
  const world = {
    L: getLevel(0),
    step: -1,
    pickups: [],
    setTaken(id: number, value: boolean) {
      taken.set(id, value);
    },
  };
  const quests = new Ch5View({ world: () => world, fx, mates: new Map() } as never);
  const digest = createHash('sha256');
  let poses = 0,
    contacts = 0,
    loads = 0;
  for (let i = 0; i < chapterCount(); i++) {
    const L = (world.L = getLevel(i));
    world.step = -1;
    quests.level(L);
    assert.equal(quests.swState(1), SPLIT_ST.IDLE);
    quests.update(0, frame);
    assert.equal(quests.lead(-1), null);
    assert.equal(quests.along(-1), 0);
    for (const v of L.def.vehicles ?? []) {
      const id = v.id,
        length = trackLen(v),
        root = app.root.findByName('ch5')!;
      const cars = root.children.filter((c) => c.name.startsWith(`car-${id}-`));
      assert.equal(cars.length, v.cars.length);
      world.step = L.def.steps.findIndex((s) => s.kind === 'escort' && s.vehicle === id);
      quests.update(0, frame);
      let s = 0;
      function drive(target: number, dt: number, snap = false) {
        const vh = (L.def.vehicles ?? []).map((v) => quests.carS(v.id));
        vh[id] = target;
        quests.vehicles(vh);
        if (snap) s = target;
        else if (Math.abs(target - s) > 1e-4) s += (target - s) * Math.min(1, dt * 8);
        quests.update(dt, frame);
        assert.equal(quests.carS(id), s);
        assert.equal(quests.along(id), Math.min(1, s / Math.max(0.01, length)));
        assert.deepEqual(quests.lead(id), carPose(v, s, 0));
        for (const [j, car] of cars.entries()) {
          const p = carPose(v, s, j),
            out = { x: 0, z: 0 };
          at(car as Entity, p.x, v.y, p.z);
          poses++;
          assert(pushOut(v, quests.carS(id), p.x, p.z, 0.3, out));
          assert(!pushOut(v, s, out.x, out.z, 0.299, { x: 0, z: 0 }));
          contacts++;
          digest.update(JSON.stringify([s, car.getRotation().toString(), out]));
        }
      }
      drive(2, 0, true);
      for (const knot of v.at) {
        quests.escort(id, ESCORT_ST.MOVING);
        drive(knot, 0.2, true);
        if (knot + 2 > length) continue;
        drive(knot + 0.3, 1 / 60);
        drive(knot + 0.5, 1 / 30);
        quests.escort(id, ESCORT_ST.CROWDED);
        drive(knot + 0.65, 1 / 60);
        quests.escort(id, ESCORT_ST.BLOCKED);
        drive(knot + 2, 0, true);
        quests.escort(id, ESCORT_ST.WAITING);
        drive(knot + 1.95, 0, true);
      }
      quests.escort(id, ESCORT_ST.ARRIVED);
      drive(length, 1 / 60, true);
      quests.clear();
      drive(0, 0, true);
      quests.vehicles(undefined);
    }
    for (const p of L.def.pickups.filter((p) => p.look === 'drum' || p.group === 'coupling')) {
      const id = p.id;
      loads++;
      const key = p.group === 'coupling' ? 'coupling' : 'drum';
      const node = (classic ? 'load-' : 'dropped-') + key;
      for (const st of [
        CARRY_ST.HELD,
        CARRY_ST.DROPPED,
        CARRY_ST.HELD,
        CARRY_ST.DONE,
        CARRY_ST.HOME,
      ]) {
        quests.carry(id, st, 7, 10, 30, 4.2);
        quests.scope(true);
        quests.update(1 / 60, frame);
        quests.scope(false);
        quests.update(1 / 60, frame);
        assert.equal(quests.heldBy(7), st === CARRY_ST.HELD ? id : -1);
        assert.equal(quests.heldBy(8), -1);
        const shell = app.root.findByName(node);
        assert.equal(!!shell, st === CARRY_ST.DROPPED || (classic && st === CARRY_ST.HELD), node);
        if (st === CARRY_ST.DROPPED) {
          const z = shell!.getPosition();
          assert(Math.hypot(z.x - 10, z.z - 30) < 0.0001);
          assert(Math.abs(z.y - 4.2 - (key === 'drum' ? 0.215 : 0.098)) < 0.012);
          // Test the rims at both ends. A centred axis alone would let a
          // larger collar lift the heel or put it through the floor.
          const m = shell!.getWorldTransform().data;
          const { pos } = pickupGeo(key);
          const low = [Infinity, Infinity];
          for (let j = 0; j < pos.length; j += 3) {
            const end = Number(pos[j + 1] > 0);
            const y = m[1] * pos[j] + m[5] * pos[j + 1] + m[9] * pos[j + 2] + m[13];
            low[end] = Math.min(low[end], y - frame.y);
          }
          for (const y of low)
            assert(Math.abs(y) < 0.012, node + ' floor offsets in metres ' + low);
        }
        if ('loadFor' in quests)
          assert.equal(quests.loadFor(7), st === CARRY_ST.HELD ? key : undefined);
        assert.equal(taken.get(id), st !== CARRY_ST.HOME);
        const expected =
          st === CARRY_ST.HOME ? undefined : { state: st, pid: 7, x: 10, z: 30, y: 4.2 };
        assert.deepEqual(quests.item(id), expected);
        assert.deepEqual(quests.carried.get(id), expected);
      }
      quests.carry(id, CARRY_ST.HELD, 9, 0, 0, 0);
      quests.clear();
      assert.equal(quests.carried.size, 0);
    }
    for (const sw of [SPLIT_ST.LIVE, SPLIT_ST.BACK, SPLIT_ST.DONE]) {
      quests.sw(0, sw, 1);
      quests.sw(2, sw, 2);
      assert.equal(quests.swState(0), sw);
      assert.equal(quests.swState(1), SPLIT_ST.IDLE);
      assert.equal(quests.swState(2), SPLIT_ST.IDLE);
      quests.step();
      assert.equal(quests.swState(0), SPLIT_ST.IDLE);
    }
    quests.sw(1, SPLIT_ST.LIVE, 2);
  }
  quests.dispose();
  assert(!app.root.findByName('ch5'));
  assert(poses > 0 && contacts > 0 && loads > 0);

  const zeds = new Map();
  assert(!app.root.findByName('ch6view'), 'Stale quest view before activation');
  const drops = new Ch6View({ fx, zeds } as never);
  const root = app.root.findByName('ch6view')!;
  for (const kind of ['medkit', 'ammo', 'armor'] as const) {
    drops.drop(33, kind, 10, 4.2, 30);
    const { id, x, y, z } = drops.getDrops().get(33)!;
    assert.deepEqual({ id, x, y, z }, { id: 33, x: 10, y: 4.2, z: 30 });
    assert.equal(drops.pickedKind(33), kind);
    at(root.findByName('drop-33') as Entity, 10, 4.2, 30);
    drops.take(33);
    drops.take(33);
    assert.equal(drops.getDrops().size, 0);
    assert.equal(drops.pickedKind(33), kind);
    assert(!root.findByName('drop-33'));
  }
  drops.ducks([7, 10, 30, 4.2, 3.13, 99, 0]);
  assert.equal(root.children.length, 1);
  const duck = root.children[0] as Entity;
  at(duck, 10, 4.2, 30);
  drops.ducks([7, 12, 40, 0, -3.13]);
  drops.update(1 / 28);
  // Classic hops at the root. Realism lifts the articulated body above its feet.
  at(duck, 11, 2.1 + (classic ? Math.abs(Math.sin(16 / 28)) * 0.04 : 0), 35);
  assert(duck.forward.z > 0.999, 'shortest yaw arc, including at the wrap');
  drops.ducks(undefined);
  assert(!duck.parent);
  drops.clear();
  assert.equal(drops.pickedKind(33), undefined);
  const actor = { id: 2, st: ZSTATE.BUBBLE, type: 0, x: 10, z: 30, chibi: { group: root } };
  zeds.set(2, actor);
  drops.update(1 / 60);
  const bubble = root.children.find((c) => c.enabled) as Entity;
  at(bubble, 10, 0.72 * ZTYPES[0].scale, 30);
  actor.x = 14;
  drops.update(1 / 60);
  at(bubble, 14, 0.72 * ZTYPES[0].scale, 30);
  zeds.clear();
  drops.update(1 / 60);
  assert(!bubble.parent);
  // Verify expiry, ring reuse, then reset with live loot, decoys and bubbles.
  for (let retry = 0; retry < 12; retry++) {
    for (let j = 0; j < 50; j++) drops.pop(1, 2, 3);
    assert.equal(root.children.length, 24);
    drops.update(0.5);
    assert(root.children.every((c) => !c.enabled));
    drops.ducks([9, 1, 2, 3, 0, 10, 1, 1, 2, 0]);
    drops.drop(34, 'ammo', 4, 5, 6);
    drops.drop(34, 'medkit', 5, 6, 7);
    zeds.set(2, actor);
    drops.update(1 / 60);
    assert.equal(drops.pickedKind(34), 'medkit');
    drops.clear();
    zeds.clear();
    assert.equal(root.children.length, 24);
    assert(root.children.every((c) => !c.enabled));
    assert.equal(drops.pickedKind(34), undefined);
  }
  // Match retireRenderer. A checkpoint clear keeps the effect pool,
  // but the next presentation shares this app and must get a fresh root.
  root.destroy();
  assert(!app.root.findByName('ch6view'), 'Retired quest view is still attached');
  return { poses, contacts, loads, hash: digest.digest('hex') };
}
const classic = await exercise(true),
  realism = await exercise(false);
assert.deepEqual(classic, realism);
console.log(
  'Matched both campaign views, moving collision, revived loot IDs and decoy snapshots',
  classic,
);
