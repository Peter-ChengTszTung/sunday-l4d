// Diagnostic only. On ANGLE/Metal the elapsed-query clock can include
// several queued frames. Submit short blocks of the identical fixed scene,
// synchronize once per block, then compare the complete render against a
// single omitted group. A difference is a marginal cost, not additive.
// Never include these interrupted frames in a gameplay score or a film.
import assert from 'node:assert/strict';
import type { Player } from './cooperative';

type Block = {
  label: string;
  count: number;
  wall: number;
  submit: number;
  gpu?: number;
  skipped: number;
};
export async function passCost(p: Player, name: string) {
  const blocks = await p.call<Block[]>(`
   const d=engine.graphicsDevice, gl=d.gl, old=d.draw, gpu=d.gpuProfiler;
   const visible=g.horde?.bodies>0;
   const groups=['shadows','scenery-cast','foliage-cast','scenery','foliage','structure','paving',
     'water','lens','indirect','fog','develop','view','foreground'];
   const layer=engine.scene.layers.getLayerByName('World');
   if(layer.meshInstances.some(mi=>mi.visible&&mi.material?.shaderDesc?.uniqueName==='SceneryDepth'))
     groups.push('stock-depth','stock-colour');
   if(visible)groups.push('actors','actor-cast','prepass','actor-colour');
   if(g.mates.size>0)groups.push('partners','partner-cast','equipment');
   const filters={
      // A lower bound for the render graph overhead. Keep the visits to
      // cameras, clears, material changes, resolves and post targets.
      'no-draw': /.*/,
      'shadows': /-occluder-/,
      'scenery-cast': /Scenery-occluder-/,
      'foliage-cast': /Canopy-occluder-/,
      'scenery': /Scenery(Depth)?-forward-/,
      'stock-depth': /SceneryDepth-forward-/,
      'stock-colour': /Scenery-forward-/,
      'foliage': /Canopy-forward-/,
      'structure': /-Toon-forward-/,
      'paving': /-Toon(Tex|Ceiling)-forward-/,
      'water': /Water-forward-/,
      'lens': /^(Indirect|Fog|Highlights|Diffusion|Develop)$/,
      'indirect': /^Indirect$/,
      'fog': /^Fog$/,
      'develop': /^Develop$/,
      'foreground': /^Foreground$/,
      'view': /FirstPerson-|^Foreground$/,
      'actors': /ToonHorde-|HordeDepth-/,
      'actor-cast': /ToonHorde-occluder-/,
      'actor-colour': /ToonHorde-forward-/,
      'partners': /ToonParts-|PartnerDepth-/,
      'partner-cast': /ToonParts-occluder-/,
      'equipment': /ToonInk-/,
      'prepass': /HordeDepth-forward-/,
   };
   const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
   const pending=[];
   // A timer around a complete, drained block sees only that block's
   // work. Never nest it inside a PlayCanvas frame or a pass query.
   const collect=()=>{
     if(!ext)return;
     const disjoint=gl.getParameter(ext.GPU_DISJOINT_EXT);
     while(pending.length&&(disjoint||gl.getQueryParameter(pending[0][0],gl.QUERY_RESULT_AVAILABLE))){
       const [q,r]=pending.shift();
       if(!disjoint)r.gpu=gl.getQueryParameter(q,gl.QUERY_RESULT)*1e-6/r.count;
       gl.deleteQuery(q);
     }
   };
   const pixel=new Uint8Array(4);
   const drain=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
   let filter,skipped;
   const results=[];
   const auto=engine.autoRender, frozen=q.frozen, enabled=gpu?.enabled, network=g.net.onMessage;
   try{
     engine.autoRender=false;
     q.frozen=true;
     if(gpu)gpu.enabled=false;
     // No new poses between trials. Still receive the snapshots.
     g.net.onMessage=msg=>{if(msg.t==='s')q.snaps++};
     d.draw=function(primitive,indices,n,commands,first,last,base){
       if(filter?.test(this.shader?.name||'')){skipped++;return;}
       return old.call(this,primitive,indices,n,commands,first,last,base);
     };
     const measure=async(label,count)=>{
        await new Promise(done=>requestAnimationFrame(done));
        collect();
        filter=filters[label];
        engine.render(); drain();
        skipped=0;
        const timer=ext?gl.createQuery():null;
        if(timer)gl.beginQuery(ext.TIME_ELAPSED_EXT,timer);
        const t=performance.now();
        for(let i=0;i<count;i++)engine.render();
        const sent=performance.now();
        if(timer)gl.endQuery(ext.TIME_ELAPSED_EXT);
        drain();
        const end=performance.now();
        results.push({label,count,wall:(end-t)/count,submit:(sent-t)/count,skipped:skipped/count});
        if(timer)pending.push([timer,results.at(-1)]);
     };
     // Alternate order to balance slow changes in clock and temperature.
     for(let i=0;i<4;i++){
       // Fit a slope to two extra block lengths. This cancels an
       // approximately constant readback and driver round-trip cost.
       // Results are amortised wall durations, never an exact GPU query.
       await measure(i%2?'short':'long',i%2?3:11);
       await measure('complete',7);
       for(const label of (i%2?[...groups].reverse():groups))await measure(label,7);
       await measure('complete',7);
       await measure(i%2?'long':'short',i%2?11:3);
       await measure('no-draw',7);
     }
     for(let i=0;i<6&&pending.length;i++) {
       await new Promise(done=>requestAnimationFrame(done));
       collect();
     }
     if(gl.getError()!==gl.NO_ERROR)throw Error('unusable WebGL sample');
     return results;
   }finally{
     for(const [q] of pending)gl.deleteQuery(q);
     d.draw=old;
     if(gpu)gpu.enabled=enabled;
     engine.autoRender=auto;
     g.net.onMessage=network;
     q.frozen=frozen;
   }
 `);
  const results = Object.fromEntries(
    [...new Set(blocks.map((r) => r.label))].map((label) => {
      const rows = blocks.filter((b) => b.label === label).sort((a, b) => a.wall - b.wall);
      assert(rows.length >= 4);
      const middle = rows.length / 2;
      const wall = (rows[middle - 1].wall + rows[middle].wall) / 2;
      const gpu = rows.flatMap((r) => (r.gpu === undefined ? [] : [r.gpu])).sort((a, b) => a - b);
      const gpuMs = gpu.length
        ? (gpu[Math.floor((gpu.length - 1) / 2)] + gpu[Math.floor(gpu.length / 2)]) / 2
        : undefined;
      return [label, { wall, gpuMs, skipped: rows[0].skipped }];
    }),
  );
  console.log(
    'Marginal milliseconds',
    name,
    Object.fromEntries(
      Object.entries(results)
        .filter(([, v]) => v.skipped > 0)
        .map(([k, v]) => [k, +(results.complete.wall - v.wall).toFixed(2)]),
    ),
  );
  const short = results.short.wall * 3,
    long = results.long.wall * 11;
  const perFrame = (long - short) / 8;
  const intercept = short - perFrame * 3;
  const timing = {
    perFrame,
    intercept,
    midError: results.complete.wall - (intercept / 7 + perFrame),
    driverMs: results.complete.gpuMs,
    empty: results['no-draw'].wall,
    singleSubmit: blocks.filter((b) => b.label === 'short').map((b) => b.submit),
  };
  assert(timing.perFrame > 0 && results['no-draw'].skipped > 0, name + ' drain calibration');
  console.log('Synchronized render cost', name, timing);
  return { blocks, results, timing };
}
