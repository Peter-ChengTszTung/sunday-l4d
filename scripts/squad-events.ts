// Server-issued actions in a room of four independent browser profiles.
// The Testing Room sets up each case. The tests observe the same events
// on every WebSocket and inspect the corresponding local and remote poses.
import assert from 'node:assert/strict';
import type { GameEvent } from '../shared/protocol';
import type { Party } from './party';
import {
  ANIM,
  PIGGY,
  ZSTATE,
  PSTATE,
  STOREY,
  TRAP_ST,
  ZT,
  ZTYPES,
  PLAYER,
  medIndex,
} from '../shared/constants';
import { getLevel } from '../shared/chapters';
import { TESTROOM_CH, TEST_TRAPS, TEST_BURSTS } from '../shared/testroom';

type EventOf<K> = Extract<GameEvent, [K, ...unknown[]]>;
async function agree<K extends GameEvent[0]>(g: Party, type: K) {
  const events = await g.all((p) =>
    p.call<EventOf<K> | undefined>(`return q.events.find(e=>e[0]===${JSON.stringify(type)})`),
  );
  assert(events[0]?.length, type + ' missing');
  for (const e of events.slice(1)) assert.deepEqual(e, events[0], type + ' wire drift');
  return events[0];
}
const clearLog = (g: Party) => g.all((p) => p.call('q.events.length=0'));

export async function medicine(g: Party) {
  const patient = g.team[0],
    id = g.ids[0],
    k = medIndex('medkit');
  await patient.call("await t.give('medkit')");
  await patient.until(`m.meds[${k}]>0&&m.medSel===${k}&&m.hp<${PLAYER.hp}`, 'medkit available');
  const health = () =>
    g.all((p) => p.call<number>(`return (m.id===${id}?m:g.mates.get(${id})).hp`));
  const before = await health();
  const count = await patient.call<number>(`return m.meds[${k}]`);
  await clearLog(g);
  await patient.page.key('KeyQ', true);
  try {
    await g.wait(
      `m.id===${id}?m.healT>0:(g.mates.get(${id}).anim&${ANIM.HEAL})!==0`,
      'replicated care',
    );
    await g.capture('healing');
    await g.wait(`q.events.some(e=>e[0]==='heal'&&e[1]===${id})`, 'medical item used');
  } finally {
    await patient.page.key('KeyQ', false);
  }
  await g.wait(`(m.id===${id}?m:g.mates.get(${id})).hp>${before[0]}`, 'restored health');
  const ev = await agree(g, 'heal');
  assert.deepEqual(ev, ['heal', id, k]);
  await patient.until(`m.meds[${k}]===${count - 1}`, 'one item consumed');
  const after = await health();
  assert(after.every((hp) => hp === after[0]));
  g.log('medkit', { before, after, ev });
}

export async function hazards(g: Party) {
  const [owner, other] = g.team;
  const def = getLevel(TESTROOM_CH).def;
  const reset = async () => {
    // clear() removes living entities. Only a real Room reset also
    // cancels the queued wave from a boss or tripped nightlight.
    await clearLog(g);
    await owner.call('await t.reset()');
    await g.wait(
      "q.events.some(e=>e[0]==='reset')&&g.mates.size===3&&!g.zeds.size",
      'fresh Testing Room',
    );
  };
  await reset();
  const prepare = async (positions: number[][]) => {
    await owner.call("await t.clear('all');await t.freeze(true)");
    await g.teleport(positions);
    await g.wait('!m.pinned&&g.zeds.size===0', 'clear arena');
    await clearLog(g);
  };
  const arena = [
    [29, 49, 0],
    [25.2, 51, -0.46],
    [32, 52, 0.38],
    [29.2, 54, 0],
  ];
  for (const [type, dist, who] of [
    [ZT.SNATCHER, 12, 0],
    // Give the fresh spawn time for its 1–3 second leap cooldown
    // before it reaches minimum range.
    [ZT.PIGGYBACK, 28, 1],
    [ZT.CHARGER, 16, 0],
  ] as const) {
    const name = ZTYPES[type].id;
    const positions =
      type === ZT.CHARGER
        ? [
            [69, 7, Math.PI],
            [77, 15, 0.54],
            [74, 14, 0.42],
            [78, 13, 0.72],
          ]
        : arena;
    const [x, z] = positions[who];
    const target = g.ids[who];
    await prepare(positions);
    await owner.call(
      `await t.freeze(false);await t.spawn('${name}','${x},${z + (type === ZT.CHARGER ? dist : -dist)}',{awake:true,target:${target}})`,
    );
    await g.wait(`q.events.some(e=>e[0]==='pin'&&e[1]===${target})`, name + ' catch', 18500);
    const pin = await agree(g, 'pin');
    await g.wait(
      `g.zeds.get(${pin[2]})?.type===${type}&&(m.id!==${target}||m.pinned&&m.pinBy===${pin[2]})`,
      name + ' assailant',
    );
    if (type === ZT.PIGGYBACK) {
      // Local and remote victims have different yaw fields. Both bodies must
      // match the same offset used for the riding hit volume.
      await g.wait(
        `(()=>{
        const z=g.zeds.get(${pin[2]}), h=m.id===${target}?m:g.mates.get(${target});
        if (!z||!h||z.st!==${ZSTATE.PIN})return false;
        const yaw=h===m?h.yaw:h.ry,p=z.chibi.group.getPosition();
        return Math.hypot(z.x-h.x-${PIGGY.rideBack}*Math.sin(yaw),z.y-h.y,
          z.z-h.z-${PIGGY.rideBack}*Math.cos(yaw))<.001&&
          Math.hypot(p.x-z.x,p.y-z.y-${PIGGY.rideLift},p.z-z.z)<.001;
      })()`,
        'rider and target anchors',
      );
    }
    if (type === ZT.CHARGER) await agree(g, 'slam');
    await g.capture(name);
    await owner.call("await t.clear('zombies')");
    await g.wait("!m.pinned&&q.events.some(e=>e[0]==='unpin')", 'released');
    const free = await agree(g, 'unpin');
    assert.equal(free[1], target);
    g.log(name, { pin, free });
  }
  await prepare(arena);
  await owner.call(
    "await t.freeze(false);await t.spawn('drooler','29,36',{awake:true,target:m.id})",
  );
  await g.wait("q.events.some(e=>e[0]==='puddle')", 'glob landed');
  const spit = await agree(g, 'spit'),
    pool = await agree(g, 'puddle');
  await g.wait(
    `g.fx.hazards.inGoo(${pool[2]},${pool[3]},${pool[6]})&&!g.fx.hazards.inGoo(${pool[2]},${pool[3]},${pool[6] + STOREY})`,
    'visible hazard on correct floor',
  );
  await g.capture('puddle');
  g.log('drooler', { spit, pool });
  const lamp = def.traps[TEST_TRAPS.light[0]];
  await prepare(
    [
      [67, 120],
      [62, 118],
      [54, 117],
      [65, 115],
    ].map(([x, z]) => [x, z, Math.atan2(x - lamp.x, z - lamp.z)]),
  );
  await other.call(`await t.tp('${lamp.x + lamp.fx * 3},${lamp.z + lamp.fz * 3}')`);
  await g.wait(
    `q.events.some(e=>e[0]==='trap'&&e[1]===${lamp.id}&&e[2]===${TRAP_ST.RING})`,
    'nightlight alarm',
  );
  const alarm = await g.all((p) =>
    p.call<EventOf<'trap'>[]>(`return q.events.filter(e=>e[0]==='trap'&&e[1]===${lamp.id})`),
  );
  for (const events of alarm) {
    assert.deepEqual(events, alarm[0]);
    assert.equal(events[0][2], TRAP_ST.WARN);
    assert.equal(events[0][3], g.ids[1]);
  }
  g.log('nightlight', alarm[0]);
  await g.capture('alarm');
  await reset();
  const burst = TEST_BURSTS.fuse,
    gate = def.bursts![burst].door;
  await prepare([
    [124, 85, 1.57],
    [125, 88, 1.17],
    [126, 83, 1.93],
    [127, 89, 1.12],
  ]);
  await owner.call(`await t.trigger('burst',${burst})`);
  await g.wait(
    `q.events.some(e=>e[0]==='burst'&&e[1]===${burst})&&(g.state().doors&(1<<${gate}))!==0`,
    'burst opening',
  );
  const event = await agree(g, 'burst');
  await g.capture('burst');
  await g.frames(30);
  await g.capture('threshold');
  g.log('burst-room', { event, gate });
  await owner.call("await t.clear('all')");
}

// Natural bleed-out and rescue. Leave one survivor susceptible to the
// attack, then remove the attacker so the result is governed by Room's
// real health and respawn clocks, with the squad still standing.
export async function casualty(g: Party) {
  const medic = g.team[1],
    id = g.ids[1];
  await medic.call("await t.clear('all');await t.freeze(true)");
  await g.teleport([
    [26, 48, -0.5],
    [29, 49, 0],
    [32, 50, 0.6],
    [29, 52, 0],
  ]);
  await clearLog(g);
  await medic.call(
    "await t.god(false);await t.hp(1);await t.freeze(false);await t.spawn('walker','29,48',{awake:true,target:m.id})",
  );
  const seen = `(m.id===${id}?m:g.mates.get(${id}))`;
  await g.wait(`${seen}.st===${PSTATE.DOWN}`, 'casualty');
  await medic.call("await t.clear('zombies')");
  const down = await agree(g, 'down');
  await g.wait(`${seen}.st===${PSTATE.DEAD}&&${seen}.hp===0`, 'bleed out', 50000);
  const death = await agree(g, 'dead');
  assert.deepEqual(death, ['dead', id]);
  await g.frames(12);
  await g.capture('spectating');
  await g.wait(`${seen}.st===${PSTATE.ALIVE}&&${seen}.hp===50`, 'rescue beside a teammate', 50000);
  const rescued = await agree(g, 'tp');
  assert.equal(rescued[1], id);
  await g.frames(20);
  await g.capture('respawn');
  g.log('rescue', { down, death, rescued });
}
