// Live sandbox controls. Leave each quest by completing it on the server.
// Do not let a rehearsal in this area leak its presentation into other bays.
import assert from 'node:assert/strict';
import { PSTATUS, WEAPONS } from '../shared/constants';
import { TESTROOM_CH, TEST_QUESTS } from '../shared/testroom';
import { QUIET_ST, RIDE_ST, RIDE } from '../shared/quests';
import type { Party } from './party';
import { walk } from './crossing';
import { turn } from './takes';

export async function daydream(g: Party) {
  const [a, b] = g.team;
  const wheel = "g.app.root.findByName('ferris-frame')";
  const idle = `g.state().step===0&&!${wheel}.enabled&&!(m.status&${PSTATUS.RIDE})`;
  await a.call("await t.clear('all');await t.freeze(true)");
  await g.wait(idle, 'empty yard');
  await g.teleport([
    [360, 29, 0],
    [362, 29, 0],
    [364, 29, 0],
    [366, 29, 0],
  ]);
  const rifle = WEAPONS.findIndex((w) => w.id === 'rifle');
  await g.all((p) => p.call(`g.give(${rifle});q.events.length=0`));
  await a.call("await t.cmd('quest quiet')");
  await g.wait(
    `g.state().step===${TEST_QUESTS.quiet}&&g.state().qx?.[1]===${QUIET_ST.CALM}`,
    'quiet zone',
  );
  await g.frames(18);
  await g.capture('calm');
  await g.all((p) => p.call('g.mouse.left=true'));
  try {
    await g.wait(
      `g.state().qx?.[0]===1&&g.state().qx?.[1]===${QUIET_ST.TRIPPED}&&q.events.some(e=>e[0]==='horde')`,
      'trip alarm',
    );
  } finally {
    await g.all((p) => p.call('g.mouse.left=false'));
  }
  await g.capture('too-loud');
  const alarm = await g.all((p) =>
    p.call<{ value: number[]; events: unknown[][] }>(
      "return {value:g.state().qx,events:q.events.filter(e=>e[0]==='horde'||(e[0]==='msg'&&e[1].includes('Too loud')))}",
    ),
  );
  g.log('alarm', alarm);
  for (const entry of alarm) {
    assert.deepEqual(entry, alarm[0]);
    assert(entry.events.some((e) => e[0] === 'msg'));
  }
  await walk(b, 0, TESTROOM_CH, false, [174, 12, 0], TEST_QUESTS.quiet);
  await g.wait(idle, 'leaving noise zone');
  await a.call("await t.clear('all')");
  await g.teleport([
    [377, 30.63, 0, -0.18],
    [379, 28, -1.57, 0.24],
    [363, 43, -1.005, 0.321],
    [365, 46, -0.868, 0.311],
  ]);
  await g.all((p) => p.call('q.events.length=0'));
  await a.call("await t.cmd('quest ride')");
  await g.wait(
    `g.state().step===${TEST_QUESTS.ride}&&g.state().qx?.[0]===${RIDE_ST.IDLE}&&${wheel}.enabled&&${wheel}.findByName('test-bearing')`,
    'training rig',
  );
  await g.capture('call');
  await a.key('KeyE');
  await g.all((p, i) =>
    p.until(
      `!!(m.status&${PSTATUS.RIDE})===${i < 2}&&g.state().qx?.[0]===${RIDE_ST.RUNNING}`,
      'boarding',
    ),
  );
  await g.all((p, i) => (i < 2 ? turn(p, Math.PI * 0.69, -0.55, 500) : Promise.resolve()));
  await g.wait('g.state().qx?.[1]>=.48', 'top of bay', RIDE.duration * 700);
  await g.capture('test-wheel');
  const deck = await g.all((p) =>
    p.call<{ ids: number[]; y: number; progress: number }>(
      `return {ids:[m,...g.mates.values()].filter(u=>u.status&${PSTATUS.RIDE}).map(u=>u.id).sort(),y:g.app.root.findByName('gondola-0').getPosition().y,progress:g.state().qx[1]}`,
    ),
  );
  g.log('deck', deck);
  for (const entry of deck) {
    assert.deepEqual(entry.ids, g.ids.slice(0, 2));
    assert(entry.y > 15.8 && entry.progress >= 0.48);
  }
  await g.wait(idle, 'return to idle and clear the bay', RIDE.duration * 750);
  await g.frames(12);
  await g.capture('empty-yard');
  await a.call("await t.clear('all');await t.freeze(false)");
}
