// Start at the Tanker 13 manifold via the real developer jump. No more
// teleports. Three players operate the valves, then the fourth carries
// the pin across the siding after a handoff between graphics modes.
import assert from 'node:assert/strict';
import { getLevel } from '../shared/chapters';
import { TILE, STOREY } from '../shared/constants';
import { CARRY_ST } from '../shared/quests';
import type { Party } from './party';
import type { Player } from './cooperative';
import { walk } from './crossing';
import { turn } from './takes';

export async function freight(g: Party) {
  const ch = 7,
    L = getLevel(ch),
    d = L.def;
  const step = d.steps.findIndex((s) => s.kind === 'collect' && s.group === 'valves');
  const job = d.steps[step + 1];
  assert(step >= 0 && job.kind === 'carry' && job.group === 'coupling' && job.area);
  const valves = d.pickups.filter((p) => p.kind === 'item' && p.group === 'valves');
  const pin = d.pickups.find((p) => p.kind === 'item' && p.group === job.group)!;
  assert.equal(valves.length, 3);
  const [a, b, c, dolly] = g.team;
  const gate = job.opens[0],
    floor = Math.round(pin.y / STOREY);
  const x = Math.floor(pin.x / TILE),
    z = Math.floor(pin.z / TILE);
  const look = async (p: Player, tx = pin.x, tz = pin.z, pitch = -0.38) => {
    const yaw = await p.call<number>(`return Math.atan2(m.x-${tx},m.z-${tz})`);
    await turn(p, yaw, pitch, 240);
  };
  const near = (p: Player, dx: number, dz: number) =>
    walk(p, 0, ch, false, [x + dx, z + dz, floor], step + 1);
  const valveUsers = [a, b, c];
  await g.all((p) => p.call('q.events.length=0'));
  await a.call(`g.jump(${step})`);
  await g.wait(`g.state().step===${step}&&q.events.some(e=>e[0]==="tp"&&e[1]===m.id)`, 'manifold');
  await g.frames(16);
  const seek = await Promise.all(
    valves.map((v, i) =>
      walk(
        valveUsers[i],
        0,
        ch,
        false,
        [Math.floor(v.x / TILE), Math.floor(v.z / TILE), Math.round(v.y / STOREY)],
        step,
      ),
    ),
  );
  g.log('manifold', seek);
  await look(dolly, valves[0].x, valves[0].z, -0.18);
  await g.capture('manifold');
  for (const [i, v] of valves.entries()) {
    await valveUsers[i].key('KeyE');
    await g.wait(
      `q.events.some(e=>e[0]==='item'&&e[1]===${g.ids[i]}&&e[2]===${v.id})`,
      'valve ' + v.id,
    );
  }
  await g.wait(`g.state().step===${step + 1}&&!(g.state().doors&(1<<${gate}))`, 'winch');
  const paths = await Promise.all([
    near(a, 0, 1),
    near(b, -1, 1),
    near(c, 1, 1),
    near(dolly, -1, 0),
  ]);
  g.log('winch', paths);
  await g.all((p) => look(p));
  await g.capture('pin-rack');
  await near(a, 0, 0);
  const held = async (i: number) => {
    await g.team[i].key('KeyE');
    await g.wait(`g.ch5.heldBy(${g.ids[i]})===${pin.id}`, 'carrying pin');
    await g.frames(12);
    const evidence = await g.all((p) =>
      p.call<{
        style: string;
        key: string;
        active: number;
        left: number | null;
      }>(`const r=g.app.root;
      const nodes=r.find(n=>n.name==='load-coupling');
      const carrier=g.mates.get(${g.ids[i]})?.chibi.root;
      const held=nodes.find(n=>n.enabled);
      const left=g.presentation==='classic'&&carrier&&held
        ? -held.getPosition().clone().sub(carrier.getPosition()).dot(carrier.right) : null;
      return {style:g.presentation,key:g.ch5.loadFor?.(${g.ids[i]})??nodes[0]?.name,
        active:nodes.filter(n=>n.enabled).length,left};`),
    );
    g.log('load-' + i, evidence);
    for (const [j, row] of evidence.entries()) {
      assert.equal(row.key, row.style === 'classic' ? 'load-coupling' : 'coupling');
      assert.equal(row.active, 1, 'carried pin count in ' + row.style);
      if (j !== i && row.style === 'classic')
        assert(
          row.left !== null && row.left > 0.44 && row.left < 0.66,
          'pin inside head or away from palm',
        );
    }
  };
  await held(0);
  await g.all((p) =>
    p === a ? look(a, pin.x - 5, pin.z + 3, -0.11) : look(p, pin.x, pin.z, -0.18),
  );
  await g.capture('pin-shoulder');
  await a.key('KeyX');
  await g.wait(`g.ch5.item(${pin.id})?.state===${CARRY_ST.DROPPED}`, 'pin on siding');
  const release = await g.all((p) =>
    p.call<{ x: number; y: number; z: number }>('return g.ch5.item(' + pin.id + ')'),
  );
  for (const item of release) assert.deepEqual(item, release[0]);
  assert(Math.abs(release[0].y - pin.y) < 0.01);
  await near(a, 1, 0);
  await g.all((p) => look(p, release[0].x, release[0].z, -0.53));
  await g.capture('pin-ground');
  await near(dolly, 0, 0);
  await held(3);
  await g.all((p) =>
    p === dolly ? look(dolly, pin.x - 8, pin.z + 4, -0.13) : look(p, pin.x, pin.z, -0.18),
  );
  await g.capture('pin-transfer');
  const legs = await g.all((p, i) => walk(p, i, ch, false, undefined, step + 1));
  g.log('siding', legs);
  assert(
    legs.every((r) => r.distance > 60),
    'siding traversal',
  );
  await g.wait(
    `g.state().step===${step + 2}&&(g.state().doors&(1<<${gate}))&&g.ch5.heldBy(m.id)<0`,
    'pin delivered',
  );
  await g.capture('coupled');
  const logs = await g.all((p) =>
    p.call<(string | number)[][]>(
      `return q.events.filter(e=>['cy','item','step','door'].includes(e[0]))`,
    ),
  );
  g.log('events', logs);
  for (const log of logs) assert.deepEqual(log, logs[0]);
  assert.deepEqual(
    logs[0].filter((e) => e[0] === 'cy' && e[1] === pin.id).map((e) => [e[2], e[3]]),
    [
      [CARRY_ST.HELD, g.ids[0]],
      [CARRY_ST.DROPPED, g.ids[0]],
      [CARRY_ST.HELD, g.ids[3]],
      [CARRY_ST.DONE, g.ids[3]],
    ],
  );
}
