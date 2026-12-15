// Chapter 5B. Real keyboard movement along the whole escort route, starting
// with a deliberate obstruction. No writes to poses, track progress or quests.
import assert from 'node:assert/strict';
import { getLevel } from '../shared/chapters';
import { PLAYER } from '../shared/constants';
import { ESCORT_ST as S, carPose, carOffset, pushOut, VEHICLES } from '../shared/quests';
import type { Party } from './party';
import { walk } from './crossing';
import { turn } from './takes';

interface Trail {
  distance: number;
  samples: [number, number, number, number, number, number[][]][];
  events: [string, ...number[]][];
  progress: number;
}
export async function convoy(g: Party) {
  const ch = 5,
    def = getLevel(ch).def,
    step = def.steps.findIndex((s) => s.kind === 'escort');
  const s = def.steps[step],
    key = s.vehicle!,
    v = def.vehicles[key],
    end = s.to!;
  assert.deepEqual(v.cars, ['bus', 'truck', 'truck']);
  assert.equal(s.from, 0);
  const [a, b] = g.team;
  await g.all((p) => p.call('q.events.length=0'));
  await a.call(`g.jump(${step})`);
  await g.wait(
    `g.state().step===${step}&&q.events.some(e=>e[0]==='tp'&&e[1]===m.id)`,
    'escort checkpoint',
  );
  await g.frames(12);
  const state = (n: number) => `g.state().qx?.[0]===${n}&&g.state().step===${step}`;
  await g.wait(state(S.WAITING), 'wait for escorts');
  const start = carPose(v, 0, 0);
  const positions = await g.all((p) => p.call<number[]>('return [m.x,m.gy,m.z]'));
  g.log('assembly', positions);
  assert(start.yaw === 0);
  const z = Math.floor(start.z / 2) - 5;
  // Leave the shelter before taking pictures. From here all four can see
  // the approaching bus, still beyond its proximity trigger.
  await g.all((p, i) =>
    walk(p, 0, ch, false, [Math.floor(start.x / 2) + 6, z + [2, 0, 5, 4][i], 0], step),
  );
  await g.wait(state(S.WAITING), 'watch from outside escort range');
  await g.all(async (p, i) => {
    const watch = carPose(v, 0, i < 2 ? 0 : 1);
    await turn(
      p,
      await p.call<number>(`return Math.atan2(m.x-${watch.x},m.z-${watch.z})`),
      -0.04,
      200,
    );
  });
  await g.capture('waiting');
  await walk(b, 0, ch, false, [Math.floor(start.x / 2), z, 0], step);
  await g.wait(state(S.CROWDED), 'driver brakes for Mara');
  await turn(b, Math.PI, 0.06, 180);
  const stop = await b.call<number[]>(`
   g.keys.add('KeyW');
   try{await wait(780)}finally{g.keys.delete('KeyW')}
   await frames(4);
   return [g.ch5.carS(${key}),m.x,m.z];
 `);
  g.log('brakes', stop);
  const nose = carPose(v, stop[0], 0);
  const gap = nose.z - VEHICLES.bus.len / 2 - stop[2];
  assert(
    Math.abs(stop[1] - nose.x) < 1.3 && Math.abs(gap - PLAYER.radius) < 0.09,
    'bus bumper ' + gap,
  );
  assert(!pushOut(v, stop[0], stop[1], stop[2], PLAYER.radius - 0.06, { x: 0, z: 0 }));
  await g.capture('brakes');
  // Move to the road shoulder before following the continuous track.
  const side = Math.floor(start.x / 2) + 2;
  const positionsAtBus = await g.all((p, i) =>
    walk(p, 0, ch, false, [side, [z + 5, z, z + 9, z + 13][i], 0], step),
  );
  g.log('shoulder', positionsAtBus);
  await g.wait(state(S.MOVING), 'rolling again');
  const offsets = [-4, 1, -carOffset(v, 1), -carOffset(v, 2)];
  const route = Array.from({ length: Math.ceil((end + 34) * 2) }, (_, i) => {
    const p = carPose(v, i * 0.5 - 24, 0);
    return [p.x + 3.58 * Math.cos(p.yaw), p.z - 3.58 * Math.sin(p.yaw), p.x, p.z].map(
      (n) => Math.round(n * 1e4) / 1e4,
    );
  });
  await g.all(async (p, i) => {
    await p.call(`
    const route=${JSON.stringify(route)};
    const at=s=>route[Math.min(route.length-1,Math.max(0,Math.round((s+24)*2)))];
    // Resolve the current graph at every measurement. A presentation
    // replacement must have all three cars in the right poses too.
    const cars=()=>{
      const list=g.app.root.findByName('ch5').children.filter(e=>e.name.startsWith('car-${key}-'));
      if(list.length!==${v.cars.length})throw Error('missing cars: '+list.map(x=>x.name));
      return list;
    };
    cars();
    const trail=q.trail={distance:0,samples:[],progress:0};
    let x=m.x,z=m.z,last=-1;
    q.clear=()=>{for(const key of ['KeyW','KeyS','KeyA','KeyD'])g.keys.delete(key)};
    q.escort=()=>{
      q.clear();
      const {step,qx}=g.state(),s=g.ch5.carS(${key});
      trail.distance+=Math.hypot(m.x-x,m.z-z);
      x=m.x;z=m.z;
      if(step!==${step})return;
      const now=performance.now();
      // During a renderer handoff the server keeps the trucks moving.
      // Steer along the shoulder when catching up. A long diagonal at
      // the absent escort's slot can steer directly into the rear truck.
      const l=s+${offsets[i]};
      let look=l+.84;
      for(let j=0;j<80&&look>l-40;j++){
        const [u,v]=at(look);
        if(Math.hypot(u-x,v-z)<=2.5)break;
        const [a,b]=at(look-.5);
        if(Math.hypot(a-x,b-z)>=Math.hypot(u-x,v-z))break;
        look-=.5;
      }
      const [tx,tz]=at(look),[,,aimX,aimZ]=at(look+2.76);
      const dx=tx-x,dz=tz-z,d=Math.hypot(dx,dz);
      const yaw=Math.atan2(x-aimX,z-aimZ);
      const angle=yaw-m.yaw;
      m.yaw+=Math.atan2(Math.sin(angle),Math.cos(angle))*.38;
      m.pitch=-.058;
      if(d>.52){
        const co=Math.cos(m.yaw),si=Math.sin(m.yaw);
        const f=-dx*si-dz*co,h=dx*co-dz*si;
        if(Math.abs(f)>.405*d)g.keys.add(f>0?'KeyW':'KeyS');
        if(Math.abs(h)>.405*d)g.keys.add(h>0?'KeyD':'KeyA');
      }
      if(now-last>=450&&qx){
        last=now;
        trail.progress=Math.max(trail.progress,qx[1]);
        trail.samples.push([s,x,z,qx[0],qx[1],cars().map(e=>{const p=e.getPosition();return [p.x,p.y,p.z]})]);
      }
    };
    engine.on('frameend',q.escort);
  `);
  });
  for (const [n, id] of [
    [28, 'school-bus'],
    [91, 'first-bend'],
    [249, 'highway'],
    [408, 'last-bend'],
  ] as const) {
    await g.wait(`g.ch5.carS(${key})>=${n}`, id, 78000);
    const observations = await g.all((p) =>
      p.call<number[]>('return [g.ch5.carS(' + key + '),m.x,m.z,q.trail.distance]'),
    );
    g.log(id, observations);
    for (const [i, [progress, x, z]] of observations.entries()) {
      const point = carPose(v, progress + offsets[i], 0);
      if (Math.hypot(x - point.x, z - point.z) >= 8)
        g.log('missed-shoulder', await g.team[i].call('return q.trail.samples'));
      assert(Math.hypot(x - point.x, z - point.z) < 8, id + ' escort ' + i + ' lost the track');
    }
    await g.capture(id);
  }
  await g.wait(
    `g.state().step===${step + 1}&&q.events.some(e=>e[0]==='esc'&&e[1]===${key}&&e[2]===${S.ARRIVED})`,
    'bus parking',
    49000,
  );
  await g.frames(14);
  await g.capture('arrived');
  const trails = await g.all((p) =>
    p.call<Trail>(`
  engine.off('frameend',q.escort);q.clear();
  return {...q.trail,events:q.events.filter(e=>['step','esc','door'].includes(e[0]))};
 `),
  );
  g.log('trails', trails);
  let maxError = 0;
  for (const t of trails) {
    assert.deepEqual(t.events, trails[0].events);
    const signals = t.events.filter((e) => e[0] === 'esc').map((e) => e[2]);
    for (const signal of [S.MOVING, S.CROWDED, S.ARRIVED]) assert(signals.includes(signal));
    assert(t.distance > 400 && t.samples.length > 240 && t.progress >= 0.99);
    let last = -1;
    for (const [along, x, z, , progress, cars] of t.samples) {
      assert(along >= last - 0.01 && Math.abs(progress - along / end) < 0.02);
      assert(
        !pushOut(v, along, x, z, PLAYER.radius - 0.06, { x: 0, z: 0 }),
        'inside escort at ' + along,
      );
      last = along;
      for (const [i, [px, py, pz]] of cars.entries()) {
        const pos = carPose(v, along, i);
        maxError = Math.max(maxError, Math.hypot(px - pos.x, py - v.y, pz - pos.z));
      }
    }
  }
  assert(maxError < 0.001, 'car placement ' + maxError);
  g.log('route', {
    end,
    gap,
    maxError,
    checked: trails.reduce((n, t) => n + t.samples.length * v.cars.length, 0),
    distances: trails.map((t) => t.distance),
  });
}
