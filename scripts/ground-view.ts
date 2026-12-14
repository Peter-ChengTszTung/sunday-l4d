// Reproduce the abrupt height change at the Bell knockdown, controlling
// eye location independently of server knockback. Run after an ordinary
// room join, separately from the live four-client frame-time measurements.
import assert from 'node:assert/strict';
import { Player } from './cooperative';
import type { CdpPage } from './cdp';

type Sample = {
  height: number;
  ms: number;
  uploads: number[];
  pages: number;
  bytes: number;
  render: number[];
  samples: number;
  snapshots: number;
  cull: string;
};
export async function groundView(
  page: CdpPage,
  url: string,
  capture: ConstructorParameters<typeof Player>[2],
  control: boolean,
) {
  const p = new Player(page, 'Mara', capture);
  const room = await p.start(url, 'calm&god&lang=en&ssr=off', '', 5);
  await p.call('g.jump(17)');
  await p.until("g.state().step===17&&q.events.some(e=>e[0]==='tp'&&e[1]===m.id)", 'apron');
  await p.call(`
    await frames(8);
    Object.assign(m,{x:430.32,z:91.84,gy:0,y:0,jy:0,yaw:-1.6476,pitch:0,vx:0,vz:0});
    await frames(70);
    q.frozen=true;
    g.hud.show(false);
    engine.root.findByName('viewmodel').enabled=false;
    const d=engine.graphicsDevice;
    d.scope.resolve('uTime').setValue(17);
    const camera=g.camera;
    camera.setEulerAngles(-3,-1.6476*180/Math.PI,0);
    const pages=()=>[...d.textures].filter(t=>['Ground','Distant ground','Floor inlays','Upper floors'].includes(t.name));
    const update=y=>{
      camera.setPosition(430.32,y,91.84);
      g.world.update(17,0,430.32,y,91.84,false,camera);
    };
    for(let i=0;i<50;i++){update(1.22);await frames(1)}
    q.eye=y=>{
      const old=new Set(pages());
      const t=performance.now();
      update(y);
      const ms=performance.now()-t;
      const all=pages();
      return {height:y,ms,uploads:all.filter(o=>!old.has(o)).map(t=>t.gpuSize),
        bytes:all.reduce((a,t)=>a+t.gpuSize,0),pages:all.length,render:[d.width,d.height],
        samples:camera.camera.renderTarget?.samples??d.samples,snapshots:q.snaps,cull:g.world.culled().mode};
    }
  `);
  const samples: Sample[] = [];
  for (const [name, height] of [
    ['standing', 1.22],
    ['flat', 0.5],
    ['down', 0.42],
    ['up', 1.22],
  ] as const) {
    const result = await p.call<Sample>(
      `const result=q.eye(${height});await frames(5);return result`,
    );
    console.log(
      name,
      'world ms',
      result.ms.toFixed(2),
      'new atlas bytes',
      result.uploads.reduce((a, v) => a + v, 0),
      'total',
      result.bytes,
    );
    await capture(name, result, page);
    samples.push(result);
    assert.equal(result.samples, 4);
    assert.equal(result.cull, 'baked');
    if (!control) assert.deepEqual(result.uploads, [], 'Synchronous ground uploads at ' + name);
  }
  assert(samples.at(-1)!.snapshots > samples[0].snapshots);
  return { room, control, samples };
}
