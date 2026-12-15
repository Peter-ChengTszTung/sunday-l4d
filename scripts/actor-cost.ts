// Record the first and second receipt of each infected through the real
// decoder, including CPU mesh construction outside engine.update(). This
// diagnostic freezes AI for isolation and never supplies a live FPS score.
import assert from 'node:assert/strict';
import { ZTYPES } from '../shared/constants';
import { WALKER_LOOKS } from '../client/src/cast';
import type { Player } from './cooperative';

type Reading = {
  ids: number[];
  received: number;
  peak: number;
  bytes: number;
  meshes: number[];
};

export type ArrivalTrace = { name: string; save: (events: unknown[], cloth?: string) => void };
export async function arrivals(p: Player, trace?: ArrivalTrace) {
  if (trace)
    assert(
      ZTYPES.some((t) => t.id === trace.name),
      'Unknown actor for trace',
    );
  await p.call(`await t.god(true);await t.tp('29,49');await t.freeze(true);await frames(6);
    m.yaw=0;m.pitch=-.055;await frames(32);`);
  const out: (Reading & { round: string; type: number; name: string })[] = [];
  for (const round of ['first', 'repeat']) {
    for (const [type, { id: name }] of ZTYPES.entries()) {
      const count = type ? 1 : WALKER_LOOKS.length;
      const record = round === 'first' && name === trace?.name;
      const stop = record ? await p.page.trace() : undefined;
      if (record) await p.call("await frames(10);performance.mark('actor-start');");
      const v = await p.call<Reading>(`
        frameProbe.follow=true;
        const start=frameProbe.stalls.length;
        const {ids}=await t.spawn('${name}','29,42',{awake:true,target:m.id,count:${count}});
        for(let i=0;i<160&&!ids.every(id=>g.zeds.get(id)?.chibi.onScreen);i++)await frames(1);
        await frames(5);
        const meshes=ids.map(id=>{
          const z=g.zeds.get(id);
          if(!z?.chibi.onScreen||z.type!==${type})throw Error('Missing ${name} '+id);
          return z.chibi.mesh.vertexBuffer.numVertices;
        });
        frameProbe.follow=false;
        const timeline=frameProbe.stalls.slice(start);
        const at=timeline.filter(row=>row.arrivals.some(([id])=>ids.includes(id)));
        if(ids.some(id=>!at.some(r=>r.arrivals.some(([n])=>n===id))))throw Error('Missing snapshot ${name}');
        return {ids,meshes,
          received:at.reduce((s,row)=>s+row.received,0),
          peak:Math.max(...timeline.map(row=>row.delta)),
          bytes:at.reduce((s,row)=>s+row.bytes,0)};
      `);
      if (stop && trace) {
        await p.call("performance.mark('actor-finish');await frames(3);");
        const events = await stop();
        let cloth: string | undefined;
        if (name === 'nurse' && (await p.call('return !!g.bossView?.dom?.sheet'))) {
          await p.until('g.bossView.dom.sheet.querySelector("canvas")', 'Prepared screen covering');
          cloth =
            await p.call<string>(`const canvases=g.bossView.dom.sheet.querySelectorAll('canvas');
            if(canvases.length!==1)throw Error('Duplicate screen covering');
            return canvases[0].toDataURL('image/png').split(',')[1]`);
        }
        trace.save(events, cloth);
        await p.shot('first-' + name);
      }
      assert.equal(v.ids.length, count);
      assert(v.meshes.every((n) => n > 0));
      if (round === 'repeat')
        assert.deepEqual(
          [...v.meshes].sort(),
          [...out[type].meshes].sort(),
          'Mesh changed ' + name,
        );
      console.log(round, name, v.received.toFixed(1), v.peak.toFixed(1), v.bytes);
      out.push({ round, type, name, ...v });
      await p.call("await t.clear('all')");
      await p.until('g.zeds.size===0', name + ' clearance');
      await p.call('await frames(2)');
    }
  }
  return out;
}
