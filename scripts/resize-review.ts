// Inspect identical poses through repeated, real settings changes. Keep the
// HUD and the compositor, and read the target sizes from the engine itself.
// This is an image/resource test. Its held exposures are never FPS scores.
import assert from 'node:assert/strict';
import type { Player } from './cooperative';
import { compareResources, type Resources } from './resource-probe';

interface Reading {
  mode: { changes: number; target: number; world: number[] };
  screen: number[];
  world: number[];
  hands: number[];
  lens: number[];
  state: number[];
  render: number[];
  label: string;
  snaps: number;
  resources: Resources;
}
export async function resizeReview(p: Player, requireChange: boolean) {
  const results: Record<string, Reading> = {};
  await p.call(`
   if(!window.census||!g.performanceSettings)throw Error('Use Realism with --memory');
   q.frozen=true;
   q.listen=g.net.onMessage;
   g.net.onMessage=msg=>{if(msg.t==='s')q.snaps++};
   q.settings=document.querySelector('#pausegfx [name=gfxadaptive]');
   if(!q.settings||q.settings.disabled)throw Error('Adaptive toggle unavailable');
   `);
  try {
    for (let i = 0; i < 7; i++) {
      const live = i % 2 === 1;
      const name = (live ? 'adaptive-' : 'fixed-') + i;
      const sample = await p.call<Reading>(`
       if(q.settings.checked!==${live})q.settings.click();
       await frames(${live ? 138 : 30});
       const c=g.camera.camera,world=c.renderTarget,d=engine.graphicsDevice;
       const hands=engine.root.findComponents('camera').find(k=>k.renderTarget?.colorBuffer?.name==='Foreground').renderTarget;
       const take=t=>[t.width,t.height];
       const aim=c.projectionMatrix.data;
       return {mode:g.performanceSettings(),screen:take(d),world:take(world),hands:take(hands),
        lens:[c.fov,c.aspectRatio,c.nearClip,c.farClip,...aim],
        label:document.querySelector('#pausegfx .gfxres').textContent,
        state:[m.id,m.x,m.y,m.z,m.yaw,m.pitch,m.hp,m.weapon,g.state().chapter,g.state().step],
        render:[world.samples,hands.samples,engine.graphicsDevice.maxPixelRatio],snaps:q.snaps,resources:census()};
      `);
      const base = results['fixed-0'] ?? sample;
      assert.deepEqual(sample.state, base.state, 'Local gameplay state moved');
      assert.deepEqual(sample.lens, base.lens, 'Projection drift');
      assert.deepEqual(sample.screen, base.screen, 'Changed display size');
      assert.deepEqual(sample.hands, base.screen, 'First-person target shrank');
      assert.deepEqual(sample.render, base.render, 'Changed AA or pixel ratio cap');
      assert.deepEqual(sample.mode.world, sample.world);
      assert.equal(sample.mode.target, live ? 60 : 0);
      if (i) assert(sample.snaps > base.snaps);
      if (!live) {
        assert.deepEqual(sample.world, base.screen);
        compareResources(base.resources, sample.resources);
        for (const object of ['Framebuffer', 'Renderbuffer', 'Texture'])
          assert.equal(
            sample.resources.allocations[object],
            base.resources.allocations[object],
            object + ' leak',
          );
      }
      assert(sample.label.includes(sample.world.join(' × ')), sample.label);
      results[name] = sample;
      console.log(name, sample.label, sample.mode.changes, sample.resources.allocations.Texture);
      await p.shot(name);
    }
    if (requireChange)
      assert(
        Object.values(results).some((s) => s.world[0] < s.screen[0]),
        'No change under load',
      );
    return results;
  } finally {
    await p.call(`g.net.onMessage=q.listen;delete q.listen;q.frozen=false;`);
  }
}
