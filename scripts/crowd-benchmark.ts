// Additional live stress test. The original advancing-wave benchmark is
// intentionally unchanged. Refill losses with the server's debug spawn
// command, continuing to use ordinary actor updates and combat throughout.
import assert from 'node:assert/strict';
import { WEAPONS } from '../shared/constants';
import type { Player } from './cooperative';
import { sample, type Sample } from './live-benchmark';

export async function closeQuarters(p: Player, seconds: number, log: (s: Sample) => Promise<void>) {
  const gun = WEAPONS.findIndex((w) => w.id === 'smg');
  assert(gun >= 0);
  assert(Number.isInteger(seconds) && seconds >= 6 && seconds <= 3600);
  // The clear road ends at a toll gate. Keep one browser, room and
  // WebGL context for long stress runs. Re-form the same live encounter
  // between legs, so the first and last probes face equivalent crowds.
  const legs = Math.ceil(seconds / 12);
  for (let i = 0; i < legs; i++) {
    const span = seconds / legs;
    await p.call('q.events.length=0;g.jump(17)');
    await p.until("g.state().step===17&&q.events.some(e=>e[0]==='tp'&&e[1]===m.id)", 'fresh apron');
    await p.call(`await frames(12);
    Object.assign(m,{x:451,z:92,gy:0,y:0,jy:0,yaw:-Math.PI/2,pitch:0,vx:0,vz:0});
    g.give(${gun});await frames(60);
    for(let j=0;j<12;j++){
      for(let i=0;i<8;i++)g.spawn(0,454.9+j*.94,92+(i-3.5)*.98+.14*(j%2));
      if(j%4===3)await frames(1);
    }`);
    await p.until('g.zeds.size===96', '96 live walkers');
    await p.call(`
    let last=performance.now(), index=0;
    const start=last;
    q.pressure=()=>{
       const now=performance.now(),seconds=(now-start)*.001;
       // Repeat the same sweep and short bursts over real elapsed time.
       // Back down the open road with normal inputs. Stop retreating
       // if ahead of the wave. Centre the view on approaching walkers.
       let dx=0,dz=0;
       for(const z of g.zeds.values()){dx+=z.x-m.x;dz+=z.z-m.z;}
       const n=Math.max(1,g.zeds.size);
       if(Math.hypot(dx,dz)/n<6.8)g.keys.add('KeyS');else g.keys.delete('KeyS');
       m.yaw=Math.atan2(-dx,-dz)+.1*Math.sin(1.8*seconds);
       m.pitch=-.062;
       g.mouse.left=seconds%2.7<1.4;
       if(now-last<250)return;
       last=now;
       if(!m.reserve[${gun}]&&!m.mag[${gun}])g.give(${gun});
       const losses=Math.min(12,96-g.zeds.size);
       for(let i=0;i<losses;i++){
          const j=index++%32;
          const front=Math.atan2(dx,dz),across=(j%8-3.5),far=5+(j>>3)*1.1;
          const s=Math.sin(front),c=Math.cos(front);
          g.spawn(0,m.x+far*s-across*c,m.z+far*c+across*s);
       }
    };
    engine.on('update',q.pressure);
    await frames(50);`);
    try {
      const result = await sample(p, i ? 'close96-' + i : 'close96', 0, 0, '', '', span * 1000);
      await log(result);
      assert(result.data.population.median >= 92, 'not enough living attackers');
      assert(result.data.withinTen.median >= 70, 'crowd did not close in');
      assert(result.data.bodies.median >= 72, 'attacking the wrong side of the crowd');
      assert(result.events.shot > 0, 'no gunfire in sustained combat');
    } finally {
      await p.call("engine.off('update',q.pressure);g.mouse.left=false;g.keys.delete('KeyS')");
    }
  }
}
