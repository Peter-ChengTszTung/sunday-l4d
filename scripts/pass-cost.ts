// Diagnostic only. On ANGLE/Metal the elapsed-query clock can include
// several queued frames. Submit short blocks of the identical fixed scene,
// synchronize once per block, then compare the complete render against a
// single omitted group. A difference is a marginal cost, not additive.
// Never include these interrupted frames in a gameplay score or a film.
import assert from 'node:assert/strict';
import type { Player } from './cooperative';

type Block = { label: string; count: number; wall: number; submit: number; skipped: number };
export async function passCost(p: Player, name: string) {
  const blocks = await p.call<Block[]>(`
   const d=engine.graphicsDevice, gl=d.gl, old=d.draw, gpu=d.gpuProfiler;
   const visible=g.horde?.bodies>0;
   const groups=['shadows','scenery-cast','foliage-cast','scenery','water','lens','indirect','fog','view'];
   if(visible)groups.push('actors','actor-cast','prepass');
   const filters={
      'shadows': /-occluder-/,
      'scenery-cast': /Scenery-occluder-/,
      'foliage-cast': /Canopy-occluder-/,
      'scenery': /Scenery-forward-/,
      'water': /Water-forward-/,
      'lens': /^(Indirect|Fog|Highlights|Diffusion|Develop)$/,
      'indirect': /^Indirect$/,
      'fog': /^Fog$/,
      'view': /FirstPerson-|^Foreground$/,
      'actors': /ToonHorde-|HordeDepth-/,
      'actor-cast': /ToonHorde-occluder-/,
      'prepass': /HordeDepth-forward-/,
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
        filter=filters[label];
        engine.render(); drain();
        skipped=0;
        const t=performance.now();
        for(let i=0;i<count;i++)engine.render();
        const sent=performance.now();
        drain();
        const end=performance.now();
        results.push({label,count,wall:(end-t)/count,submit:(sent-t)/count,skipped:skipped/count});
     };
     // Alternate order to balance slow changes in clock and temperature.
     for(let i=0;i<4;i++){
       await measure('complete',7);
       for(const label of (i%2?[...groups].reverse():groups))await measure(label,7);
       await measure('complete',7);
     }
     if(gl.getError()!==gl.NO_ERROR)throw Error('unusable WebGL sample');
     return results;
   }finally{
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
      return [label, { wall, skipped: rows[0].skipped }];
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
  return { blocks, results };
}
