// Change the live Chromium viewport and the player's actual resolution
// selector. Include DPI-only changes where window.resize need not fire.
import assert from 'node:assert/strict';
import { Player } from './cooperative';
import type { CdpPage } from './cdp';

export type ViewportReading = {
  presentation: string;
  view: number[];
  canvas: number[];
  rect: number[];
  world: number[];
  cap: number;
  pin: number[];
  expected: number[];
  edge: number[];
  player: number;
  step: number;
  hp: number;
  snaps: number;
};

export async function viewport(
  page: CdpPage,
  url: string,
  capture: ConstructorParameters<typeof Player>[2],
  presentation: 'classic' | 'realistic',
) {
  const p = new Player(page, 'Rain', capture);
  await p.start(url, 'god&calm', '', 0);
  await p.until(
    "g.state().serverState==='play'&&q.snaps>10&&(!g.hud.introT||g.hud.introT<=.25)",
    'ready',
  );
  await p.call(`
 const draw=g.hud.waypoint.bind(g.hud);
 g.hud.waypoint=(x,y,dist,clamp,vert)=>{
   q.pin=[x,y,Number(clamp)];
   draw(x,y,dist,clamp,vert);
 };
 `);
  const readings: ViewportReading[] = [];
  for (const [w, h, dpr, cap] of [
    [1440, 810, 1, 2],
    [811, 529, 1, 2],
    [811, 529, 1.5, 2],
    [811, 529, 2, 1.25],
    [1141, 471, 1.25, 1],
    [409, 862, 2, 2],
    [1440, 810, 1, 0.75],
    [1440, 810, 1, 2],
  ]) {
    await page.device(w, h, dpr);
    const reading = await p.call<ViewportReading>(`
     const scale=document.querySelector('#pausegfx [name=gfxscale]');
     scale.value='${cap}';
     scale.dispatchEvent(new Event('change',{bubbles:true}));
     const d=engine.graphicsDevice;
     const at=g.level.def.steps[g.state().step].at;
     const point=g.camera.getPosition().clone().set(at.x,(at.y??0)+1.6,at.z);
     const yaw=Math.atan2(m.x-point.x,m.z-point.z);
     q.pin=null;
     m.yaw=yaw+1.46;
     m.pitch=0;
     await frames(6);
     const edge=q.pin;
     q.pin=null;
     m.yaw=yaw+.092;
     m.pitch=Math.atan2(point.y-(m.y+1.22),Math.hypot(m.x-point.x,m.z-point.z));
     await frames(6);
     const v=g.camera.camera.worldToScreen(point);
     const rt=g.camera.camera.renderTarget||d;
     return {presentation:g.presentation,view:[innerWidth,innerHeight,devicePixelRatio],canvas:[d.width,d.height],world:[rt.width,rt.height],
       rect:[d.clientRect.width,d.clientRect.height],cap:d.maxPixelRatio,player:m.id,step:g.state().step,hp:m.hp,
       snaps:q.snaps,pin:q.pin,edge,expected:[v.x,v.y]};
   `);
    const ratio = Math.min(cap, dpr);
    assert.equal(reading.presentation, presentation);
    console.log('viewport', reading.view, reading.cap, reading.canvas, reading.pin, reading.edge);
    assert.deepEqual(reading.view, [w, h, dpr]);
    assert.deepEqual(reading.rect, [w, h]);
    assert.equal(reading.cap, cap);
    assert.deepEqual(reading.canvas, [Math.floor(w * ratio), Math.floor(h * ratio)]);
    assert.deepEqual(reading.world, reading.canvas);
    assert.equal(reading.pin?.[2], 0);
    assert.equal(reading.edge?.[2], 1);
    assert(Math.min(reading.edge[0], w - reading.edge[0]) >= 35.99);
    assert(
      Math.hypot(reading.pin[0] - reading.expected[0], reading.pin[1] - reading.expected[1]) < 0.51,
      JSON.stringify(reading),
    );
    if (readings.length) {
      const last = readings.at(-1)!;
      assert.equal(reading.player, last.player);
      assert.equal(reading.step, last.step);
      assert.equal(reading.hp, last.hp);
      assert(reading.snaps > last.snaps);
    }
    if ([0, 2, 4, 5, 6, 7].includes(readings.length)) await p.shot('viewport-' + readings.length);
    readings.push(reading);
  }
  return readings;
}
