// Assert both sides of the actual synchronous handoff. Network snapshots and
// input are free to advance during chunk loading and after the next frame.
// Sampling on either side of that entire wait would compare different ticks.
import assert from 'node:assert/strict';
import { writeFileSync, closeSync, openSync, writeSync, mkdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { Player } from './cooperative';
import type { Party } from './party';
import { compareResources, type Resources } from './resource-probe';
import { qualityHooks } from './quality';
import type { CdpPage } from './cdp';

const watch = (collect: boolean) => `
 const d=g.app.graphicsDevice;
 const now=()=>performance.now();
 const session=q.session??={socket:g.net.ws,audio:g.sound.ctx,id:m.id,room:location.hash,
    origin:performance.timeOrigin,app:engine,canvas:d.canvas,net:g.net,me:m,gl:d.gl,joystick:g.keys};
 function verify(){
   const o=session,a=window.observer;
   if(o.socket!==g.net.ws||o.socket.readyState!==1||o.audio!==g.sound.ctx||o.id!==m.id||o.room!==location.hash||
      o.origin!==performance.timeOrigin||o.app!==g.app||o.canvas!==d.canvas||o.net!==g.net||o.me!==g.me||
      o.gl!==d.gl||d.gl.isContextLost()||o.joystick!==g.keys||!g.state().inGame||
      (a.connections??a.sockets).length!==1||(a.sound??a.audio)!==1||a.contexts.size!==1)
      throw Error("Session changed, audio or socket recreated");
 }
 const clean=v=>JSON.stringify(v,(_,n)=>typeof n==='number'&&Number.isFinite(n)?Math.round(n*1e5)/1e5:n);
 const read=()=>{
   const camera=g.camera, hud=g.hud.capture();
   const fields={
     game:g.state(),me:m, camera:[camera.getPosition(),camera.getRotation(),camera.camera.fov,
        camera.getLocalPosition(),camera.getLocalRotation(),Array.from(camera.getWorldTransform().data)],
     input:[[...g.keys],g.mouse],hands:g.hands.capture(),
     peers:[...g.mates].map(([id,v])=>[id,v.x,v.y,v.z,v.ry,v.tx,v.ty,v.tz,v.hp,v.st,v.gunW,v.anim,v.reviving,v.actT]).sort(),
     infected:[...g.zeds].map(([id,v])=>[id,v.type,v.x,v.y,v.z,v.tx,v.ty,v.tz,v.hp,v.st,v.aux]),
     hazards:g.fx.hazards.capture(),boss:g.bossView.capture(),quest:g.ch5.capture(),field:g.ch6.capture(),
     traps:g.traps.capture(),taken:g.world.pickups.map(p=>[p.def.id,p.taken,p.shown]),read:g.world.notes.map(n=>n.read),
     hud:[hud.visible,hud.paused,hud.score,hud.note,hud.line,hud.radioQ,hud.radioT,hud.feed.map(n=>n.textContent)],
     sound:[g.sound.muted,g.sound.scene,g.sound.trips,g.sound.nonFinite],
     console:document.getElementById('testpanel').hidden,
   };
   return Object.fromEntries(Object.entries(fields).map(([name,v])=>[name,name==='camera'?JSON.stringify(v):clean(v)]));
 };
 verify();
 const original=g.sound.retireAudio;
 const beforeMode=g.presentation;
 if(${collect}){
   const group=q.weakViews??=[];
   group.push(Object.fromEntries(Object.entries({world:g.world, camera:g.camera, hud:g.hud,
     hands:g.hands, sound:g.sound,fx:g.fx,traps:g.traps,quest:g.ch5, field:g.ch6,boss:g.bossView,
     panel:document.getElementById('lobby')}).map(([k,v])=>[k,new WeakRef(v)])));
 }
 q.swap={start:now(),source:beforeMode,snaps:q.snaps};
 g.sound.retireAudio=function(){
   this.retireAudio=original;
   const before=read();
   const stamp=now();
   queueMicrotask(()=>{
      const after=read();
      const differences=[];
      for(const name of Object.keys(before))if(after[name]!==before[name]){
        let i=0;while(i<before[name].length&&before[name][i]===after[name]?.[i])i++;
        differences.push([name,i,before[name].slice(Math.max(0,i-36),i+65),after[name]?.slice(Math.max(0,i-36),i+65)]);
      }
      Object.assign(q.swap,{to:g.presentation,id:m.id,peers:g.mates.size,infected:g.zeds.size,
        hp:m.hp,st:m.st,step:g.state().step,ch:g.state().chapter,elapsed:now()-q.swap.start,
        synchronous:now()-stamp,differences,checked:Object.keys(before),done:true});
   });
   return original.call(this);
 };
`;

interface SwitchRecord {
  id: number;
  to: string;
  source: string;
  differences: unknown[];
  elapsed: number;
  synchronous: number;
  peers: number;
  infected: number;
  snaps: number;
  received: number;
  resources: Resources;
  heap?: Awaited<ReturnType<CdpPage['heap']>>;
  dom?: Awaited<ReturnType<CdpPage['domCounters']>>;
  retained?: string[][];
}
export async function change(p: Player, fail = false, collect = false) {
  const swapped = await p.call<SwitchRecord>(
    watch(collect) +
      `
    const wanted=g.presentation==='realistic'?'classic':'realistic';
    const name=()=>document.querySelector('#pausegfx select[name=gfxmode]');
    if(${fail})await g.switchMode(wanted,true);
    else{
      const el=name();
      el.value=wanted;
      el.dispatchEvent(new Event('change',{bubbles:true}));
    }
    for(let i=0;i<650&&g.changingGraphics;i++)await wait(40);
    if(g.changingGraphics||!q.swap.done)throw Error('No handoff '+JSON.stringify(q.swap)+' '+errors.join(' '));
    const expected=${fail}?beforeMode:wanted;
    if(g.presentation!==expected||name().value!==expected||(localStorage.getItem('chibi.presentation')??'classic')!==expected)
      throw Error('Unexpected mode '+JSON.stringify(q.swap)+' '+document.querySelector('#pausegfx .gfxnote').textContent);
    if(${fail}&&!document.querySelector('#pausegfx .gfxnote').textContent)throw Error('Recovery not announced');
    await frames(8);
    for(let i=0;i<300&&(q.snaps<=q.swap.snaps+3||engine.stats.audio.running!==1);i++)await wait(30);
    verify();
    const glError=d.gl.getError();
    if(errors.length||glError||engine.stats.audio.trips||!engine.stats.audio.running)
      throw Error('After change '+JSON.stringify([errors,glError,engine.stats.audio.trips,engine.stats.audio.running]));
    if(document.querySelectorAll('#presentation-style').length!==1||
       document.querySelectorAll('#pausegfx select[name=gfxmode]').length!==1||
       document.querySelectorAll('#lobbygfx select[name=gfxmode]').length!==1||
       engine.root.findComponents('camera').filter(c=>c.entity.name==='camera'&&c.entity.enabled&&c.enabled).length!==1)
       throw Error('Duplicate or missing controls or camera');
    // Allow deferred scenery to reach the same steady state at the same
    // position before comparing buffers. Check the real production queue.
    if(${collect}){
      for(let i=0;i<300&&(g.world.stockStats?.().preparing||g.preparation?.running);i++)await wait(30);
      if(g.world.stockStats?.().preparing||g.preparation?.running)throw Error('Idle work did not settle');
      await frames(8);
    }
    return {...q.swap,received:q.snaps-q.swap.snaps,resources:window.census?.(),
      stock:g.world.stockStats?.(),eye:[m.x,m.y,m.z,m.yaw,m.pitch]};
  `,
  );
  assert.deepEqual(swapped.differences, [], p.label + ' changed state while swapping');
  assert(swapped.received > 3, 'No new snapshots');
  if (collect) {
    swapped.heap = await p.page.heap(true);
    swapped.dom = await p.page.domCounters();
    swapped.retained = await p.call<string[][]>(`
      return q.weakViews.map(row=>Object.keys(row).filter(k=>!!row[k].deref()));
    `);
  }
  console.log(
    p.label,
    fail ? 'recovered' : 'swapped',
    swapped.to,
    'id',
    swapped.id,
    'peers',
    swapped.peers,
    'infected',
    swapped.infected,
    'ms',
    swapped.elapsed.toFixed(0),
    'snaps',
    swapped.received,
    'textures/buffers',
    swapped.resources.textures,
    swapped.resources.buffers,
  );
  return swapped;
}

// Check the bound, live texture objects. Matching image dimensions alone
// cannot catch a stale uniform from a retired scene. Hash outside the
// switch timer and CPU profile, with no retained references to textures.
const lightTables = (p: Player) =>
  p.call<{ mode: string; tables: Record<string, string> }>(`
  const d=engine.graphicsDevice;
  const names=g.presentation==='classic'?['uLightMap']:['uLightMap','uFixtures','uLightGrid'];
  const tables={};
  for(const key of names){
    const t=d.scope.resolve(key).getValue(), data=t?._levels?.[0];
    if(!(data instanceof Uint8Array)||![...d.textures].includes(t)||
       data.byteLength!==t.width*t.height*4||t.width<=1||t.height<=1)
      throw Error('Missing or retired light table '+key);
    const digest=await crypto.subtle.digest('SHA-256',data);
    tables[key]=t.width+'x'+t.height+' '+Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
  }
  return {mode:g.presentation,tables};
`);

export async function repeated(
  page: CdpPage,
  url: string,
  dir: string,
  capture: ConstructorParameters<typeof Player>[2],
  pairs: number,
  chapter: number,
) {
  await page.init(qualityHooks);
  const p = new Player(page, 'Tess', capture);
  const records: SwitchRecord[] = [];
  const room = await p.start(url, 'calm&god&lang=en&ssr=off', '', chapter);
  await p.until(
    'q.snaps>=6&&g.net.ws.readyState===1&&g.sound.ctx?.state==="running"',
    'initial session',
  );
  await p.shot('start');
  const first = await lightTables(p);
  const tables = new Map([[first.mode, first.tables]]);
  // Exercise rollback *after* a complete candidate scene, including audio,
  // has been built. Then switch in each direction, keeping the same player.
  for (let i = -1; i < 2 * pairs; i++) {
    // A profiling run is separate from the lifetime baseline. Keep the
    // browser clock anchor so idle frames and forced collection after a
    // change cannot be mistaken for time spent replacing the view.
    const profile = process.argv.includes('--switch-profile');
    const browser = profile ? await page.pageCosts() : undefined;
    const stop = profile ? await page.profile() : undefined;
    const r = await change(p, i < 0, true);
    if (stop && browser) {
      writeFileSync(join(dir, 'switch-' + i + '.cpuprofile'), JSON.stringify(await stop()));
      writeFileSync(join(dir, 'switch-' + i + '.json'), JSON.stringify(await browser()));
    }
    const bound = await lightTables(p);
    assert.equal(bound.mode, r.to);
    const previous = tables.get(r.to);
    if (previous)
      assert.deepEqual(bound.tables, previous, 'Light tables changed on a warm handoff');
    else tables.set(r.to, bound.tables);
    records.push(r);
    writeFileSync(
      join(dir, 'switches.json'),
      JSON.stringify({ room, records, lightTables: Object.fromEntries(tables) }, null, 2) + '\n',
    );
    if (process.argv.includes('--retained') && (i === 3 || i === 2 * pairs - 1)) {
      const profiles = join('docs/reviews/sync/memory', basename(dir));
      mkdirSync(profiles, { recursive: true });
      const fd = openSync(join(profiles, 'after-' + i + '.heapsnapshot'), 'w');
      try {
        await page.heapSnapshot((s) => {
          writeSync(fd, s);
        });
      } finally {
        closeSync(fd);
      }
    }
    if (i < 2 || i >= pairs * 2 - 2) await p.shot(i < 0 ? 'rollback' : 'view-' + i);
    // After a further round trip even deferred frame-end work must have
    // let go of the old graph. Bytecode and the driver's programs may stay
    // warm. Track the objects themselves and backing stores separately.
    assert.deepEqual(r.retained!.slice(0, -2).flat(), [], 'Retired scene is still reachable');
    if (i >= 5) {
      const base = records[(i % 2) + 3];
      assert.equal(base.to, r.to);
      compareResources(base.resources, r.resources);
      assert.equal(base.resources.allocations.Framebuffer, r.resources.allocations.Framebuffer);
      assert.equal(base.dom!.documents, r.dom!.documents);
      assert(r.dom!.nodes <= base.dom!.nodes + 32, 'Detached DOM nodes accumulated');
      assert(
        r.dom!.jsEventListeners <= base.dom!.jsEventListeners + 16,
        'Panel handlers accumulated',
      );
      assert(
        r.heap!.backingStorageSize <= base.heap!.backingStorageSize + 4 * 1024 * 1024,
        'More than one extra scenery queue retained',
      );
    }
  }
}

// Insert changes into the existing real-room procedures so that all the
// original event, visibility, gear, restart and progression checks still run.

export function withChanges(group: Party) {
  const started = group.ids.slice();
  const modes = group.modes.slice();
  const restoreCaps = group.caps.slice();
  const last = new Map<string, number>();
  const totals = group.team.map(() => 0);
  async function swap(key: string, indices: number[]) {
    const result = await Promise.all(
      indices.map(async (i) => {
        const p = group.team[i];
        const r = await change(p);
        assert.equal(r.id, started[i]);
        assert.equal(r.peers, 3);
        assert.equal(r.source, modes[i]);
        const dest = modes[i] === 'realistic' ? 'classic' : 'realistic';
        assert.equal(r.to, dest);
        modes[i] = dest;
        totals[i]++;
        const scene = await p.call<number[]>(`
       const select=k=>document.querySelector('#pausegfx [name=gfx'+k+']');
       const d=engine.graphicsDevice;
       const aa=select('aa'),initial=aa.checked;
       const enabled=()=>((g.camera.camera.renderTarget?.samples??d.samples)>1);
       const samples=[];
       for(let j=0;j<2;j++){
         if(!aa.disabled)aa.click();
         await frames(2);
         if(enabled()!==aa.checked)throw Error('Live AA setting does not match target');
         samples.push(Number(enabled()));
       }
       if(initial!==enabled())throw Error('AA setting lost');
       const level=select('resolution');
       if(!level)throw Error('Missing resolution scale');
       {
         const [w,h]=[d.width,d.height];
         const keep=level.value;
         for(const v of [keep==='90'?'95':'90',keep]){
           level.value=v;
           level.dispatchEvent(new Event('input',{bubbles:true}));
           level.dispatchEvent(new Event('change',{bubbles:true}));
           await frames(2);
           samples.push(d.width,d.height);
         }
         if(samples[2]===w||samples[3]===h||d.width!==w||d.height!==h)
           throw Error('Resolution did not change and recover '+JSON.stringify(samples));
       }
       if(g.presentation==='realistic'){
         const ssr=select('ssr'),keep=ssr.value;
         const plan=()=>Array.from(d.scope.resolve('uRayPlan').getValue());
         const start=plan();
         for(const v of [keep==='off'?'medium':'off',keep]){
           ssr.value=v;
           ssr.dispatchEvent(new Event('change',{bubbles:true}));
           await frames(2);
           const [steps,refine]=plan();
           samples.push(steps,refine);
           const expected=v===keep?start:v==='off'?[0,0]:[16,3];
           if(steps!==expected[0]||refine!==expected[1])
             throw Error('SSR in room '+JSON.stringify([v,expected,steps,refine]));
         }
       }
       if(window.errors.length||d.gl.getError())throw Error(errors.join(' ')||'GL issue after change');
       return samples;
     `);
        assert(r.snaps > (last.get(p.label) ?? -1));
        last.set(p.label, r.snaps);
        return { ...r, scene };
      }),
    );
    group.log('view-' + key, result);
    await group.wait(
      "g.mates.size===3&&g.net.connected&&location.hash==='#" +
        group.room +
        "'&&observer.sockets.length===1&&observer.audio===1&&engine.stats.audio.running===1&&!engine.stats.audio.trips",
      'steady room after ' + key,
      35000,
    );
  }
  const markers: Record<string, number[]> = {
    formation: [0, 1],
    down: [0, 1],
    aid: [0, 1],
    equipped: [0, 1],
    'switch-a': [1, 2],
    'switch-b': [1, 2],
    whole: [2, 3],
    split: [2, 3],
    safe: [0, 1],
    'open-gate': [0, 1],
    defeat: [2, 3],
    restarted: [2, 3],
    puddle: [0, 3],
    snatcher: [0, 3],
    charger: [1, 2],
    piggyback: [1, 2],
    spectating: [0, 1, 2, 3],
    respawn: [0, 1, 2, 3],
    'pin-shoulder': [0, 1],
    'pin-ground': [0, 1],
    'pin-transfer': [2, 3],
    coupled: [2, 3],
    waiting: [0, 1],
    brakes: [0, 1],
    highway: [2, 3],
    arrived: [2, 3],
  };
  group.afterShot = async (key) => {
    const list =
      markers[key] ??
      (key.endsWith('-waiting')
        ? [0, 1]
        : key.endsWith('-end')
          ? [0, 1, 2, 3]
          : key.endsWith('-next')
            ? [2, 3]
            : undefined);
    if (list) await swap(key, list);
  };
  return {
    async crowd() {
      const host = group.team[0];
      await host.call("await t.clear('all');await t.freeze(true)");
      await group.teleport([
        [25, 34],
        [28, 34],
        [31, 34],
        [34, 34],
      ]);
      await host.call(
        "for(const loc of ['24,21','33,21'])await t.spawn('walker',loc,{count:48,awake:true,target:m.id})",
      );
      await group.wait('g.zeds.size===96', 'all ninety-six infected', 25000);
      await group.frames(9);
      await group.capture('pack');
      await swap('pack', [0, 1, 2, 3]);
      await group.wait('g.zeds.size===96', 'retained ninety-six infected');
      await group.capture('pack-after');
      await group.all((p) =>
        p.call('q.combatStart=q.events.length;m.pitch=-.08;g.mouse.left=true'),
      );
      try {
        await host.call('await t.freeze(false)');
        await group.wait("q.events.slice(q.combatStart).some(e=>e[0]==='shot')", 'combat');
        await swap('live-fire', [0, 1, 2, 3]);
      } finally {
        await group.all((p) => p.call('g.mouse.left=false'));
      }
      await group.capture('pack-combat');
      await host.call("await t.freeze(true);await t.clear('all')");
    },
    async finish() {
      const remaining = modes.flatMap((mode, i) => (mode === group.modes[i] ? [] : [i]));
      if (remaining.length) await swap('return', remaining);
      assert.deepEqual(modes, group.modes);
      assert(totals.every((n) => n > 0));
      assert.deepEqual(await group.all((p) => p.call('return m.id')), started);
      assert.deepEqual(
        await group.all((p) =>
          p.call("return document.querySelector('#pausegfx [name=gfxscale]').value"),
        ),
        restoreCaps.slice(0, 4),
      );
      group.log('live-changes', { totals, modes, ids: started });
    },
  };
}
