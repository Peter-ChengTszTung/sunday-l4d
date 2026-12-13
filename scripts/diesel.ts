// A real two-step campaign job for four graphics presets. Jump to the
// previous checkpoint once. From there the team uses footpaths, normal
// keys and the shared interaction rules, including the barrier to the truck park.
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { getLevel } from '../shared/chapters';
import { CARRY_ST, SPLIT_ST } from '../shared/quests';
import { PSTATUS } from '../shared/constants';
import type { Party } from './party';
import type { Player } from './cooperative';
import { walk } from './crossing';
import { film, type Cue } from './recording';
import { turn } from './takes';

function approach(p: Player, x: number, z: number) {
  return walk(p, 0, 4, false, [x, z, 1]);
}
const look = async (p: Player, x: number, z: number, pitch: number, ms = 500) => {
  const yaw = await p.call<number>(`return Math.atan2(m.x-${x},m.z-${z})`);
  await turn(p, yaw, pitch, ms);
};

// Walk the straight stretches continuously. Slow down and look into
// each corner in the service lane. Log the distance before and after
// dropping the load and stop if a vehicle or wall blocks the route.
async function pass(p: Player, points: number[][]) {
  return p.call<{ distance: number; finish: number[]; carrying: number }>(`
    const points=${JSON.stringify(points)},started=performance.now();
    let distance=0,carrying=0,last=started,stall=0;
    try{
      for(const [x,z,stop=.57] of points){
        for(;;){
          const now=performance.now(),dt=Math.min(.048,(now-last)*.001);
          last=now;
          const a=m.x,b=m.z;
          if(Math.hypot(a-x,b-z)<=stop)break;
          if(now-started>43000||stall>1800)
            throw Error('Service lane blocked '+JSON.stringify([a,b,x,z,m.gy,m.status,m.pinned,m.kdT,stall]));
          const yaw=Math.atan2(a-x+m.vx*.07,b-z+m.vz*.07);
          const d=Math.atan2(Math.sin(yaw-m.yaw),Math.cos(yaw-m.yaw));
          m.yaw+=Math.sign(d)*Math.min(3.72*dt,Math.abs(d)*Math.min(1,dt*10.57));
          m.pitch+=(-.107-m.pitch)*Math.min(1,dt*5);
          if(Math.abs(d)<.56)g.keys.add('KeyW');else g.keys.delete('KeyW');
          await frames(1);
          const dx=Math.hypot(a-m.x,b-m.z);
          distance+=dx;
          if(m.status&${PSTATUS.CARRY})carrying+=dx;
          stall=dx<.002?stall+dt*1000:0;
        }
      }
    }finally{g.keys.delete('KeyW');}
    await frames(14);
    return {distance,carrying,finish:[m.x,m.z]};
  `);
}

export async function diesel(g: Party, record: boolean) {
  const [ivo, mara, ren, nell] = g.team;
  const L = getLevel(4).def;
  const index = L.steps.findIndex((s) => s.kind === 'carry' && s.group === 'diesel');
  const job = L.steps[index],
    s = L.steps[index + 1];
  assert(index > 0 && job.count === 3 && s.kind === 'split' && s.pair);
  const [pump, master] = s.pair.map((i) => L.pickups[i]);
  const drums = L.pickups.filter((p) => p.kind === 'item' && p.group === job.group);
  assert.equal(drums.length, 3);
  const door = s.opens[0];
  const held = async (p: Player, i: number) => {
    const id = g.ids[g.team.indexOf(p)];
    await p.key('KeyE');
    await g.wait(
      `g.ch5.heldBy(${id})===${drums[i].id}`,
      p.label + ' picks up ' + drums[i].id,
      5200,
    );
  };
  await g.all((p) => p.call('q.events.length=0'));
  await ivo.call('g.jump(' + index + ')');
  await g.wait(
    `g.state().step===${index}&&q.events.some(e=>e[0]==="tp"&&e[1]===m.id)`,
    'service stop',
  );
  await g.frames(19);
  const paths = await Promise.all([
    approach(ivo, 131, 8),
    approach(mara, 131, 10),
    approach(ren, 133, 8),
    approach(nell, 132, 9),
  ]);
  g.log('depot', paths);
  await Promise.all([
    look(ivo, 263, 15, -0.52),
    look(mara, 263, 17, -0.147),
    look(ren, 263, 17, -0.123),
    look(nell, 265, 17, -0.351),
  ]);
  if (record) await Promise.all([mara.page.fitWindow(), ren.page.fitWindow()]);
  await g.capture('yard');
  await g.all((p) => p.call('q.events.length=0'));
  const perform = async (cue: Cue) => {
    await wait(553);
    await held(ivo, 0);
    await look(ivo, 263, 21, -0.061);
    await cue('drum');
    await held(nell, 2);
    await pass(ivo, [[263, 19, 0.37]]);
    await wait(382);
    await ivo.key('KeyX');
    await g.wait(`g.ch5.item(${drums[0].id})?.state===${CARRY_ST.DROPPED}`, 'dropped drum');
    await look(mara, 263, 19, -0.524, 314);
    await cue('drop');
    await pass(ivo, [[264.9, 16]]);
    await held(mara, 0);
    await wait(535);
    await cue('exchange');
    await look(ren, 267, 15, -0.49, 433);
    await held(ren, 1);
    const office = async () => {
      const path = await approach(ivo, 110, 10);
      await look(ivo, master.x, master.z, -0.129);
      return path;
    };
    await Promise.all([
      look(mara, 264, 46, -0.11, 752),
      look(ren, 263, 22, -0.09, 820),
      look(nell, 265, 46, -0.094, 680),
    ]);
    await cue('column');
    const road = (p: Player, offset: number, delay: number) =>
      wait(delay).then(() =>
        pass(p, [
          [265.74 + offset, 47, 1.24],
          [270.91 + offset * 0.81, 73, 1.23],
          [270.91 + offset * 0.81, 83.35, 0.61],
          [p === ren ? 254.51 : p === mara ? 260.72 : 264.78, 83.05, 0.381],
        ]),
      );
    const timing = async () => {
      await mara.until('m.z>39', 'exit alley', 17500);
      await cue('lane');
      await ren.until('m.z>52', 'forecourt', 14900);
      await cue('pumps');
      await ren.until('m.z>76', 'service gate', 12600);
      await cue('bus');
    };
    const [yard, lead, tail, middle] = await Promise.all([
      office(),
      road(mara, -1.64, 0),
      road(ren, 1.76, 1100),
      road(nell, 0, 314),
      timing(),
    ]);
    g.log('walk', { yard, lead, tail, middle });
    for (const r of [lead, tail, middle]) assert(r.carrying > 60);
    await g.wait(
      `g.state().step===${index + 1}&&!(g.state().doors&(1<<${door}))&&g.ch5.heldBy(m.id)<0`,
      'diesel delivered',
    );
    await Promise.all([
      look(ren, pump.x, pump.z, -0.14, 545),
      look(mara, 254, 82, -0.071),
      look(nell, 254, 82, -0.03),
    ]);
    await cue('delivery');
    await wait(756);
    await ren.page.key('KeyE', true);
    try {
      await g.wait(
        `q.events.some(e=>e[0]==='sw'&&e[1]===0&&e[2]===${SPLIT_ST.LIVE})`,
        'pump live',
        6500,
      );
      await cue('pump');
      await ivo.page.key('KeyE', true);
      try {
        await g.wait(
          `g.state().step===${index + 2}&&(g.state().doors&(1<<${door}))`,
          'office switch and truck gate',
          6800,
        );
      } finally {
        await ivo.page.key('KeyE', false);
      }
    } finally {
      await ren.page.key('KeyE', false);
    }
    await cue('barrier');
    await Promise.all([look(ren, 301, 69, -0.037, 819), look(mara, 301, 69, -0.062, 843)]);
    await wait(1234);
  };
  if (record) await film(g.dir, [mara, ren], perform);
  else
    await perform(async (name) => {
      console.log('Checkpoint', name);
    });
  const logs = await g.all((p) =>
    p.call<(number | string)[][]>(
      `return q.events.filter(e=>['cy','sw','door','step'].includes(e[0]))`,
    ),
  );
  g.log('events', logs);
  for (const events of logs) {
    assert.deepEqual(events, logs[0]);
    const changes = events.filter((e) => e[0] === 'cy');
    const pass = changes.filter((e) => e[1] === drums[0].id);
    assert.deepEqual(
      pass.map((e) => [e[2], e[3]]),
      [
        [CARRY_ST.HELD, g.ids[0]],
        [CARRY_ST.DROPPED, g.ids[0]],
        [CARRY_ST.HELD, g.ids[1]],
        [CARRY_ST.DONE, g.ids[1]],
      ],
    );
    assert.deepEqual(
      changes
        .filter((e) => e[2] === CARRY_ST.DONE)
        .map((e) => e[1])
        .sort(),
      drums.map((p) => p.id).sort(),
    );
    for (const [i, p] of [2, 0].entries())
      assert.equal(
        events.find((e) => e[0] === 'sw' && e[1] === i && e[2] === SPLIT_ST.DONE)?.[3],
        g.ids[p],
      );
    assert(events.some((e) => e[0] === 'door' && e[1] === door && e[2] === 1));
  }
  await g.capture('fuelled');
}
