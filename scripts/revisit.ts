// Revisit the same streamed scenery in a live room. The first look at
// new geometry legitimately fills the mesh cache. Inspect subsequent
// trips at the same end of the road after looking in both directions.
import assert from 'node:assert/strict';
import { ZTYPES } from '../shared/constants';
import type { CdpPage } from './cdp';
import { Player } from './cooperative';
import { frameProbe, displaySettings } from './frame-probe';
import { sample as measure, type Sample } from './live-benchmark';
import { compareResources, type Resources } from './resource-probe';

export interface Visit {
  pass: number;
  x: number;
  z: number;
  snaps: number;
  presentation: string;
  health: number[];
  variants?: number;
  same: boolean;
  resources: Resources;
  horde: { looks: number; buffers: number; initialized: number; resident: number; draws: number };
}

export async function revisit(
  page: CdpPage,
  url: string,
  capture: ConstructorParameters<typeof Player>[2],
  count: number,
  query = '',
) {
  assert(Number.isInteger(count) && count >= 4 && count <= 12);
  const p = new Player(page, 'Coast', capture);
  await p.start(url, 'calm&god&' + query, '', 5);
  await p.until('g.world.culled().mode!=="loading"', 'visibility data');
  await p.call(`
    await frames(24);
    Object.assign(m,{x:412,z:92,gy:0,y:0,jy:0,yaw:-Math.PI/2,pitch:0});
    q.id=m.id;q.audio=g.sound.ctx;q.out=g.sound.outputNode;q.device=engine.graphicsDevice;
    await frames(55);
    // Exercise the horde passes before measuring. A walker on this
    // narrow lane can block subsequent visits. Let the server reset
    // the starting objective and remove the warm-up actors first.
    g.spawn(0,420,92);
    g.spawn(0,451,92);
 `);
  await p.until('g.horde?.bodies>0 && g.zeds.size>=2', 'initial infected visible', 8000);
  await p.call('await frames(30); q.events.length=0; g.jump(0)');
  await p.until("q.events.some(e=>e[0]==='reset') && m.x<300", 'server released lane');
  await p.call(`
    await frames(24);
    Object.assign(m,{x:412,z:92,gy:0,y:0,jy:0,yaw:-Math.PI/2,pitch:0});
    await frames(36);
  `);
  await p.call(frameProbe(false));
  const startup =
    await p.call(`const d=engine.graphicsDevice,gl=d.gl,ext=gl.getExtension('WEBGL_debug_renderer_info');
    return {displays:[${displaySettings}],screen:[d.width,d.height],renderer:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),
     chapter:g.level.def.id,presentation:g.presentation}`);
  const samples: Sample[] = [];
  async function drive() {
    try {
      for (const forward of [true, false]) {
        await p.call("g.keys.add('KeyW')");
        try {
          await p.until(forward ? 'm.x>=445' : 'm.x<=412', 'road traversal', 18000);
        } finally {
          await p.call("g.keys.delete('KeyW')");
        }
        await p.call(`
        await frames(5);
        for(let j=1;j<=36;j++){
          m.yaw=${forward ? '-' : ''}Math.PI/2*(1-j/18);
          await frames(1);
        }
        await frames(18);
     `);
      }
    } finally {
      await p.call('q.inLap=false');
    }
  }
  const snapshots: Visit[] = [];
  for (let pass = 1; pass <= count; pass++) {
    await p.call('q.inLap=true');
    const [lap] = await Promise.all([measure(p, 'lap-' + pass, 0, 0, '', '', 0, true), drive()]);
    assert(lap.frames > 100 && lap.snapshots > 100, 'incomplete return');
    samples.push(lap);
    const sample = await p.call<Visit>(`
     const a=engine.stats.audio;
     // A live room can introduce a previously unseen enemy look between
     // visits. Measure and bound the buffers still attached to those
     // draws directly. An orphaned allocation will stay in the residual.
     const assets=new Set();
     let draws=0;
     for(const r of engine.root.findComponents('render')){
       if(r.entity.name!=='horde')continue;
       for(const mi of r.meshInstances||[]){
         draws++;
         assets.add(mi.mesh.vertexBuffer);
         for(const index of mi.mesh.indexBuffer)if(index)assets.add(index);
         const instance=mi.instancingData?.vertexBuffer;
         if(instance)assets.add(instance);
       }
     }
     const horde={looks:g.hordeView()?.looks.size??0,draws,buffers:0,initialized:0,resident:0};
     for(const b of engine.graphicsDevice.buffers)if(assets.has(b)){
       horde.buffers++;
       if(b.impl.initialized){
         horde.initialized++;
         horde.resident+=b.numBytes;
       }
     }
     return {horde,programs:engine.graphicsDevice.shaders.filter(s=>s.impl?.glProgram).map(s=>s.name),zombies:[...g.zeds.values()].map(z=>[z.id,z.type,z.x,z.z]),pass:${pass},x:m.x,z:m.z,snaps:q.snaps,presentation:g.presentation,
        health:[a.trips,a.running],variants:g.world.stockStats?.().built,
        same:q.id===m.id&&q.device===engine.graphicsDevice&&q.audio===g.sound.ctx&&q.out===g.sound.outputNode,
        resources:census()};
   `);
    await capture('trip-' + pass, sample, page);
    console.log(
      'Return',
      pass,
      sample.presentation,
      sample.x.toFixed(2),
      sample.z.toFixed(2),
      sample.variants,
      sample.resources.allocations.Buffer,
      sample.resources.allocations.Texture,
      sample.resources.totals.resident,
      sample.horde.looks + ' looks',
      sample.horde.resident + ' actor bytes',
    );
    const { looks, buffers, draws } = sample.horde;
    // A full actor can have near and distant geometry, an extra index
    // buffer at intermediate range and up to three instance streams.
    assert(looks <= ZTYPES.length + 6 && buffers <= 8 * looks && draws <= 7 * looks);
    assert(sample.same);
    assert(Math.abs(sample.x - 412) < 2 && Math.abs(sample.z - 92) < 1);
    assert.deepEqual(sample.health, [0, 1]);
    assert(sample.snaps - (snapshots.at(-1)?.snaps ?? 0) > 100);
    snapshots.push(sample);
  }
  function nonActorResources({ resources: r, horde: h }: Visit): Resources {
    return {
      ...r,
      buffers: r.buffers - h.buffers,
      allocations: { ...r.allocations, Buffer: r.allocations.Buffer - h.initialized },
      totals: { ...r.totals, resident: r.totals.resident - h.resident },
    };
  }
  const base = nonActorResources(snapshots[1]);
  for (const item of snapshots.slice(2)) compareResources(base, nonActorResources(item));
  return { startup, samples };
}
