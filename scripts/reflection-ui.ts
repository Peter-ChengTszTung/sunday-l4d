// Exercise the real settings controls, persistence and live uniforms on
// top of a connected session. Pixel timing is done separately on held
// camera poses in compare-pass.ts.
import assert from 'node:assert/strict';
import type { CdpPage } from './cdp';
import { Player } from './cooperative';
import { reflectionPlan, reflections, type Reflections } from '../client/src/reflections';

export async function reflectionUi(
  page: CdpPage,
  url: string,
  capture: ConstructorParameters<typeof Player>[2],
  lang: string,
) {
  const p = new Player(page, 'Dawn', capture);
  assert(lang === 'en' || lang === 'zh-hant');
  await p.start(url, 'god&calm&lang=' + lang, '', 0);
  await p.until(
    "g.state().serverState==='play'&&q.snaps>12&&(!g.hud.introT||g.hud.introT<=.25)",
    'control',
  );
  const initial = await p.call<{ id: number; snaps: number; room: string; lang: string }>(`
    const w=g.net.ws;
    if(!w||w.readyState!==WebSocket.OPEN)throw Error('No room socket');
    q.saved={w,m,a:g.sound.ctx,engine,camera:g.camera,room:location.hash};
    return {id:m.id,snaps:q.snaps,room:location.hash,lang:document.documentElement.lang.toLowerCase()}`);
  assert.equal(initial.lang, lang);
  const rows = [];
  for (const cmd of [
    'high',
    'off',
    'low',
    'medium',
    'ultra',
    'custom',
    'steps4',
    'refine1',
    'steps32',
    'refine8',
    'steps12',
    'refine4',
    'off',
    'high',
  ]) {
    const row = await p.call<{
      local: Reflections;
      values: number[];
      controls: string[][];
      disabled: boolean[];
      snaps: number;
      programs: number;
      id: number;
      trips: number;
    }>(`
     const cmd=${JSON.stringify(cmd)};
     const inner=s=>document.querySelector('#pausegfx [name=gfx'+s+']');
     const mode=inner('ssr'),steps=inner('march'),refine=inner('refine');
     if(!mode||!steps||!refine)throw Error('No SSR controls');
     const match=cmd.match(/^(steps|refine)([0-9]+)$/);
     const control=match?(match[1]==='steps'?steps:refine):mode;
     if(control.disabled)throw Error('Inactive control '+cmd);
     control.value=match?match[2]:cmd;
     control.dispatchEvent(new Event(match?'input':'change',{bubbles:true}));
     await frames(6);
     const d=engine.graphicsDevice;
     const {w,room,a,camera}=q.saved;
     if(g.net.ws!==w||w.readyState!==1||q.saved.m!==m||a!==g.sound.ctx||q.saved.engine!==engine||
      camera!==g.camera||room!==location.hash||!g.state().inGame)throw Error('Session changed');
     const controls=['lobby','pause'].map(host=>['ssr','march','refine'].map(name=>{
       const el=document.querySelector('#'+host+'gfx [name=gfx'+name+']');
       const label=el.labels[0];
       if(!label?.textContent||!document.getElementById(el.getAttribute('aria-describedby'))?.textContent)
         throw Error('Missing label or description for '+name);
       return el.value;
     }));
     return {values:Array.from(d.scope.resolve('uRayPlan').getValue()),controls,disabled:[steps.disabled,refine.disabled],
        id:m.id,programs:d.shaders?.length??0,trips:__audio.trips,snaps:q.snaps,
        local:JSON.parse(localStorage.getItem('chibi.realism.ssr'))};
    `);
    const prior: Reflections = rows.at(-1)?.local ?? reflections('high');
    const expect: Reflections = cmd.startsWith('steps')
      ? reflections('custom', Number(cmd.slice(5)), prior.refine)
      : cmd.startsWith('refine')
        ? reflections('custom', prior.steps, Number(cmd.slice(6)))
        : reflections(cmd, prior.steps, prior.refine);
    assert.deepEqual(row.local, expect);
    assert.deepEqual(row.values, [...reflectionPlan(expect)]);
    assert.deepEqual(row.controls[0], row.controls[1]);
    assert.equal(row.controls[1][0], expect.preset);
    if (expect.steps)
      assert.deepEqual(row.controls[1].slice(1), [String(expect.steps), String(expect.refine)]);
    assert.deepEqual(row.disabled, [!expect.steps, !expect.steps]);
    assert.equal(row.id, initial.id);
    assert.equal(row.trips, 0);
    rows.push({ ...row, cmd });
  }
  assert(rows.at(-1)!.snaps > initial.snaps);
  await p.call(`
   g.hud.pause(true);
   const menu=document.getElementById('pausegfx');
   menu.querySelector('details.gfxset').open=true;
   const fold=menu.querySelector('details.display-advanced');
   fold.open=true;
   await frames(8);
   // Centring the whole advanced panel cropped the preset and first
   // slider in the review. Capture the three linked controls together.
   const select=menu.querySelector('[name=gfxssr]');
   select.closest('.display-row').scrollIntoView({block:'start',behavior:'instant'});
   await frames(6);
   if(!fold.getBoundingClientRect().height)throw Error('Hidden controls');
   for(const key of ['ssr','march','refine']){
     const el=menu.querySelector('[name=gfx'+key+']');
     const row=el.closest('.display-row');
     const value=row.querySelector('output');
     if(key!=='ssr' && value?.value!==el.value)throw Error('Missing displayed value for '+key);
     for(const part of [el,el.labels[0],row.querySelector('small'),...(value?[value]:[])]){
       const box=part.getBoundingClientRect();
       const top=document.elementFromPoint(box.x+box.width/2,box.y+box.height/2);
       if(!box.height||!box.width||!row.contains(top))throw Error('Clipped reflection control '+key);
     }
   }
  `);
  await p.shot('controls');
  console.log(
    'Live SSR',
    lang,
    initial.room,
    rows.length,
    'changes',
    rows.at(-1)!.snaps - initial.snaps,
    'snapshots',
  );
  return { initial, rows };
}
