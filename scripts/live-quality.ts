// Isolate renderer configuration from gameplay. Exercise every real menu
// control on one connected, stationary survivor with a fixed camera.
import assert from 'node:assert/strict';
import {
  detectedPreset,
  glareReduction,
  fogReduction,
  normalise,
  preset,
  occlusionSamples,
  shadowSize,
  volumeSamples,
  type Quality,
} from '../client/src/quality-levels';
import { anisotropyFor, type Presentation } from '../client/src/gfxsettings';
import { reflectionPlan, reflections } from '../client/src/reflections';
import type { CdpPage } from './cdp';
import { Player } from './cooperative';
import { compareResources, type Resources } from './resource-probe';

interface Reading {
  game: unknown;
  controls: Record<string, string | boolean>[];
  sizes: number[][];
  display: number[];
  taps: number[];
  rays: number[];
  shadow: number[];
  passes: Record<string, number[]>;
  filtering: number[];
  frame: number[];
  stats: string;
  target: number;
  snaps: number;
  resources: Resources;
  heap?: Awaited<ReturnType<CdpPage['heap']>>;
}
const act = (changes: Record<string, string | number | boolean>) => `
 const menu=document.getElementById('pausegfx');
 for(const [name,v] of Object.entries(${JSON.stringify(changes)})){
   const input=menu.querySelector('[name=gfx'+name+']');
   if(!input||input.disabled)throw Error('No active control '+name);
   if(input.type==='checkbox'){
     if(input.checked!==v)input.click();
   }else if(input.tagName==='BUTTON')input.click();
   else {
     input.value=v;
     if(input.value!==String(v))throw Error('Missing setting '+name+' '+v);
     input.dispatchEvent(new Event(input.type==='range'?'input':'change',{bubbles:true}));
     if(name==='resolution')input.dispatchEvent(new Event('change',{bubbles:true}));
   }
 }
`;
const read = `
 const d=g.app.graphicsDevice, scene=g.camera.camera, fore=g.app.root.findByName('vm-camera')?.camera;
 const value=k=>d.scope.resolve(k).getValue();
 if(q.original){
   const {w,me,app,audio,room,cam,canvas}=q.original;
   if(w.readyState!==1||g.net.ws!==w||me!==m||engine!==app||g.app!==app||audio!==g.sound.ctx||
      room!==location.hash||cam!==g.camera||canvas!==d.canvas||!g.state().inGame)throw Error('Session replaced');
 }
 if(window.errors.length||d.gl.getError()||window.__audio?.trips)throw Error('Rendering or audio error '+errors.join(' '));
 const controls=['pause','lobby'].map(id=>{
   const panel=document.querySelector('#'+id+'gfx');
   const values={};
   for(const el of panel.querySelectorAll('select[name^=gfx], input[name^=gfx]')){
     if(el.name==='gfxmotion'||el.name==='gfxdim')continue;
     if(!el.labels?.[0]?.textContent||!document.getElementById(el.getAttribute('aria-describedby'))?.textContent)
        throw Error('Inaccessible control '+el.name);
     values[el.name.slice(3)]=el.type==='checkbox'?el.checked:el.value;
   }
   return values;
 });
 const targets=[scene.renderTarget||d,fore?.renderTarget||d];
 return {
   game:[location.hash,m.id,m.st,m.hp,m.x,m.y,m.z,m.yaw,m.pitch,m.weapon,m.mag,m.reserve,m.meds,g.state().step,g.level.def.id],
   controls,display:[innerWidth,innerHeight,devicePixelRatio,d.maxAnisotropy],
   sizes:targets.map(r=>[r.width,r.height,r.samples]),
   frame:[d.width,d.height,d.samples,d.backBuffer.samples],
   taps:Array.from(value('uLensQuality')||[]),rays:Array.from(value('uRayPlan')||[]),
   shadow:['Key','Pool','Beam'].map(k=>value('u'+k+'Depth')?.width||0),
   passes:Object.fromEntries(scene.afterPasses.map(p=>[p.name,[Number(p.enabled),p.renderTarget?.width,p.renderTarget?.height]])),
   filtering:[...new Set([...d.textures].filter(t=>['Ground','Distant ground','Upper floors','Floor inlays'].includes(t.name)||
     (t.getSource?.() instanceof HTMLCanvasElement&&t.width>256&&t.mipmaps)).map(t=>t.anisotropy))],
   stats:document.querySelector('#pausegfx .display-meter').textContent,
   target:g.performanceSettings?.().target??0,
   resources:census(),snaps:q.snaps
 };
`;

export async function liveQuality(
  page: CdpPage,
  url: string,
  capture: ConstructorParameters<typeof Player>[2],
  mode: Presentation,
  lang: string,
  cycles = 4,
) {
  const real = mode === 'realistic';
  const p = new Player(page, 'Nova', capture);
  const room = await p.start(url, 'god&calm&lang=' + lang, '', 0);
  await p.until(
    "g.state().serverState==='play'&&q.snaps>14&&(!g.hud.introT||g.hud.introT<=.25)",
    'stable start',
  );
  await p.call(`
     q.original={me:m,app:engine,cam:g.camera,w:g.net.ws,audio:g.sound.ctx,room:location.hash,canvas:engine.graphicsDevice.canvas};
     if(g.presentation!==${JSON.stringify(mode)})throw Error('Unexpected mode');
     await frames(45);
  `);
  const rows: { name: string; row: Reading }[] = [];
  const check = async (
    name: string,
    changes: Record<string, string | number | boolean>,
    expected: Quality,
    picture = false,
  ) => {
    const r = await p.call<Reading>(act(changes) + 'await frames(9);' + read);
    const [w, h, ratio, max] = r.display;
    const cap = Math.min(ratio, expected.cap);
    const factor = (cap * expected.resolution) / 100;
    const aa = expected.antialias ? 4 : 1;
    const size = [Math.floor(w * factor), Math.floor(h * factor)];
    assert.deepEqual(r.controls[0], r.controls[1], name + ' menu mismatch');
    assert.deepEqual(r.frame, [...size, real ? 1 : aa, real ? 1 : aa], name + ' backbuffer');
    assert.deepEqual(r.sizes[1], [...size, aa], name + ' hands');
    assert.equal(r.controls[0].aa, expected.antialias);
    assert.equal(r.controls[0].mode, mode);
    assert.equal(r.controls[0].preset, detectedPreset(mode, expected), name + ' preset');
    assert.equal(r.controls[0].scale, String(expected.cap));
    assert.equal(r.controls[0].resolution, String(expected.resolution));
    assert.equal(r.controls[0].filter, String(expected.filter));
    assert.equal(r.target, expected.adaptive ? expected.target : 0);
    if (!expected.adaptive) assert.deepEqual(r.sizes[0], [...size, aa], name + ' scene');
    const [x, y] = r.sizes[0];
    assert(
      r.stats.includes(x + ' × ' + y) &&
        r.stats.includes(Math.round(w * ratio) + ' × ' + Math.round(h * ratio)),
      name + ' ' + r.stats,
    );
    assert(/\d+ FPS/.test(r.stats), name + ' no measured FPS');
    assert.deepEqual(
      r.filtering,
      [Math.min(max, expected.filter || anisotropyFor(expected.cap))],
      name + ' sampler',
    );
    if (real) {
      const edge = shadowSize[expected.shadows],
        ao = occlusionSamples[expected.occlusion];
      assert.deepEqual(r.shadow, [edge, edge / 2, edge / 2], name + ' shadows');
      assert.deepEqual(r.rays, [...reflectionPlan(expected.ssr)], name + ' reflections');
      assert.deepEqual(
        r.taps,
        [
          ao,
          Math.round((ao * 4) / 3),
          volumeSamples[expected.fog],
          Number(expected.bloom !== 'off'),
        ],
        name + ' lens',
      );
      const target = (on: boolean, div: number) => [
        Number(on),
        Math.floor(x / div),
        Math.floor(y / div),
      ];
      assert.deepEqual(
        r.passes.Fog,
        target(expected.fog !== 'off', fogReduction[expected.fog]),
        name + ' fog target',
      );
      const b = glareReduction[expected.bloom];
      assert.deepEqual(
        r.passes.Highlights,
        target(expected.bloom !== 'off', b),
        name + ' highlights',
      );
      assert.deepEqual(
        r.passes.Diffusion,
        target(expected.bloom !== 'off', 2 * b),
        name + ' bloom',
      );
    } else {
      assert(!r.controls[0].ssr && r.controls[0].adaptive === undefined);
    }
    if (rows.length) assert.deepEqual(r.game, rows[0].row.game, name + ' player state');
    if (picture) await p.shot(name);
    rows.push({ name, row: r });
    return r;
  };
  const high = preset(mode, 'high');
  const base = { ...high, filter: 0 as const };
  const initial = await check('defaults', {}, base, true);
  // Fail after the device policy has begun to change, before the new
  // dimensions reach the camera. Recovery must leave no half-applied state.
  await p.call(`
    const d=g.app.graphicsDevice,original=d.resizeCanvas;
    const key=g.presentation==='classic'?'chibi.classic.quality.v1':'chibi.realism.quality.v1';
    const saved=localStorage.getItem(key);
    let failed=false;
    try {
      d.resizeCanvas=function(...a){
        if(!failed){failed=true;throw Error('Injected resize failure')}
        return original.apply(this,a);
      };
      ${act({ preset: 'low' })}
      if(!failed||menu.querySelector('.gfxnote').hidden||localStorage.getItem(key)!==saved)
        throw Error('Failure was not contained');
    }finally{
      d.resizeCanvas=original;
    }
  `);
  await check('rollback', {}, base);
  await check('aa-off', { aa: false }, { ...base, antialias: false }, true);
  await check(
    'scale',
    { resolution: 77, filter: 4, aa: true },
    { ...base, resolution: 77, filter: 4 },
  );
  if (real) {
    const custom = normalise(
      {
        occlusion: 'off',
        fog: 'off',
        bloom: 'off',
        ssr: reflections('off'),
        shadows: 'low',
        filter: 1,
      },
      base,
    );
    await check(
      'no-post',
      {
        resolution: 100,
        ssr: 'off',
        fog: 'off',
        bloom: 'off',
        occlusion: 'off',
        shadows: 'low',
        filter: 1,
      },
      custom,
      true,
    );
    await check(
      'target',
      { adaptive: true, target: 45, filter: 8 },
      { ...custom, adaptive: true, target: 45, filter: 8 },
    );
    await check('dynamic', { target: 120 }, { ...custom, adaptive: true, target: 120, filter: 8 });
  }
  const steady: Reading[] = [];
  for (let n = 0; n < cycles; n++) {
    for (const level of ['low', 'ultra', 'medium', 'high'] as const)
      await check(level + '-' + n, { preset: level }, preset(mode, level), n === 0);
    const r = await check('reset-' + n, { defaults: true }, base);
    r.heap = await page.heap(true);
    if (steady.length) {
      compareResources(steady[0].resources, r.resources);
      // Every reset returns to this same stationary camera. A single
      // orphaned MSAA depth renderbuffer can cost 32 MiB at 1080p.
      for (const key of ['Renderbuffer', 'Framebuffer'])
        assert.equal(
          r.resources.allocations[key],
          steady[0].resources.allocations[key],
          'Repeated preset leaked ' + key,
        );
    }
    steady.push(r);
  }
  const last = steady.at(-1)!;
  assert(last.snaps > initial.snaps + 10, 'No ongoing session');
  await p.call(`
    g.hud.pause(true);
    const panel=document.querySelector('#pausegfx .gfxset');
    panel.open=true;
    panel.scrollIntoView({block:'start',behavior:'instant'});
    await frames(8);
  `);
  await p.shot('menu');
  for (const control of ['filter', ...(real ? ['occlusion', 'march'] : [])]) {
    await p.call(`
     const panel=document.querySelector('#pausegfx .display-advanced');
     panel.open=true;
     const el=panel.querySelector('[name=gfx${control}]');
     el.focus({preventScroll:true});
     el.scrollIntoView({block:'center',behavior:'instant'});
     await frames(6);
     if(!el.offsetHeight||el.offsetWidth+el.getBoundingClientRect().x>innerWidth)throw Error('Clipped setting');
    `);
    await p.shot('menu-' + control);
  }
  console.log(
    'Live quality',
    mode,
    lang,
    room,
    rows.length,
    'checks',
    last.snaps - initial.snaps,
    'snapshots',
    steady.map((r) => r.heap?.usedSize),
  );
  return { mode, room, lang, cycles, rows };
}
