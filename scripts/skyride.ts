// A real 50-second campaign ride with a second observer on the pier.
// The dev jump selects an unlocked step. No synthetic snapshots, time
// scaling or quest method calls once the players have been positioned.
import assert from 'node:assert/strict';
import { PSTATUS } from '../shared/constants';
import type { Player } from './cooperative';
export async function skyride(
  a: Player,
  b: Player,
  url: string,
  query: string,
  expected: readonly string[],
) {
  const players = [a, b];
  const both = <T>(fn: (p: Player) => Promise<T>) => Promise.all(players.map(fn));
  const run = 'god&calm&' + query;
  const code = await a.start(url, run, '', 7);
  assert.equal(await b.start(url, run, code, 7), code);
  await both((p) => p.until("g.mates.size===1&&g.level.def.id==='ch6b'", 'chapter 6b pairing'));
  assert.deepEqual(await both((p) => p.call<string>('return g.presentation')), expected);
  await a.call('g.jump(8)');
  await both((p) => p.until('g.state().step===8', 'wheel switch'));
  const shot = async (name: string) => {
    await both((p) => p.shot(name));
  };
  await both((p) =>
    p.call(`await frames(28); Object.assign(m,${p === a ? '{x:467,z:130.717,gy:4.2,y:4.2,jy:0,yaw:0,pitch:-.066}' : '{x:488,z:135,gy:4.2,y:4.2,jy:0,yaw:.67,pitch:.334}'});await frames(36);
   const cabin=g.app.root.findByName('gondola-0')
   q.seat=0;q.travel=0;q.maximum=0;q.minY=1e5;q.maxY=-1e5
   engine.on('frameend',()=>{
     if(!(m.status&${PSTATUS.RIDE}))return
     q.travel++
     const r=g.level.def.steps[8].ride
     const miss=Math.abs(Math.hypot(m.x-r.cx,m.y-r.hubY,m.z-r.cz)-r.r)
     if(!cabin||miss>.025||q.travel<40)return
     q.seat++
     const p=cabin.getPosition()
     q.maximum=Math.max(q.maximum,Math.hypot(p.x-m.x,p.y-m.y,p.z-m.z))
     q.minY=Math.min(q.minY,p.y)
     q.maxY=Math.max(q.maxY,p.y)
   })
 `),
  );
  await shot('station');
  await a.key('KeyE');
  await a.until(`m.status&${PSTATUS.RIDE}`, 'board the wheel', 3600);
  await b.until(
    `(peer().status&${PSTATUS.RIDE})&&!(m.status&${PSTATUS.RIDE})`,
    'watch from the platform',
  );
  for (const [name, fraction, yaw, pitch] of [
    ['lift', 0.048, 1.48, -0.17],
    ['horizon', 0.244, 0.253, -0.239],
    ['siding', 0.423, -Math.PI / 2, -0.289],
    ['crest', 0.493, -Math.PI / 2, -0.282],
    ['tower', 0.684, -1.57, -0.046],
    ['return', 0.918, 3.111, -0.26],
  ] as const) {
    await a.until('g.state().step===8&&g.state().qx?.[1]>=' + fraction, name, 19000);
    await a.call(`Object.assign(m,{yaw:${yaw},pitch:${pitch}});await frames(14)`);
    await shot(name);
  }
  await both((p) =>
    p.until(`g.state().step===9&&!(m.status&${PSTATUS.RIDE})`, 'release and advance'),
  );
  await shot('dock');
  const path = await a.call<number[]>('return [q.travel,q.seat,q.maximum,q.minY,q.maxY]');
  console.log('50 s ride, attached samples, max error, limits', path);
  if (expected[0] === 'realistic') {
    assert(path[1] > 120);
    assert(path[2] < 0.036, 'rider and gondola diverged by ' + path[2]);
    assert(path[3] < 6.38 && path[4] > 23.12);
  }
  assert.equal(await b.call('return q.travel'), 0);
}
