// Single-client, unpaused, private server benchmarks. Only the setup uses
// debug commands. The horde is spawned by Room, moves and attacks normally,
// and arrives via the regular 15 Hz snapshots. No synthetic pose playback.
import assert from 'node:assert/strict';
import { frameProbe, displaySettings } from './frame-probe';
import type { CdpPage } from './cdp';
import { Player } from './cooperative';
import { WEAPONS } from '../shared/constants';
import { isTestRoom } from '../shared/testroom';

type Capture = ConstructorParameters<typeof Player>[2];

export const meter = `
{
  const boot=window.loadTimes={long:[]};
  performance.setResourceTimingBufferSize(4096);
  if(PerformanceObserver.supportedEntryTypes.includes('longtask')){
    new PerformanceObserver(list=>{
      for(const entry of list.getEntries())boot.long.push([entry.startTime,entry.duration]);
    }).observe({type:'longtask',buffered:true});
  }
  document.addEventListener('click',ev=>{
    if(ev.target.closest('#play,#testroom'))boot.enter=performance.now();
  },true);
  requestAnimationFrame(function check(){
    const g=window.__game;
    if(g){
      if(!boot.menu)boot.menu=performance.now();
      if(g.state().inGame&&g.me.id){
        boot.play=performance.now();
        return;
      }
    }
    requestAnimationFrame(check);
  });
}
`;

export interface Sample {
  name: string;
  frames: number;
  ms: number;
  fps: number;
  low1: number;
  /** UTC start and ordered intervals for replaying spikes against the host timeline. */
  startEpochMs: number;
  intervalUs: number[];
  spikes: [number, number, number, number, number][];
  memory?: Awaited<ReturnType<CdpPage['heap']>>;
  effective: { width: number; height: number; minimum: number[]; maximum: number[] };
  settings?: { target: number; changes: number; world: number[] };
  sizes?: [width: number, height: number, frames: number][];
  foreground?: number[];
  canvas?: number[];
  snapshots: number;
  data: Record<
    string,
    { mean: number; median: number; p95: number; p99: number; peak: number; count: number }
  >;
  over25: number;
  over50: number;
  xz: number[];
  events: Record<string, number>;
  cull: string;
  voices?: number;
}
export async function sample(
  p: Player,
  name: string,
  n: number,
  skip: number,
  cmd = '',
  end = '',
  durationMs = 0,
  lap = false,
  epochMs = 0,
) {
  assert.equal(
    Number(n > 0) + Number(durationMs > 0) + Number(lap),
    1,
    'Choose frames, duration or a road lap',
  );
  const finished = lap
    ? '!q.inLap'
    : durationMs > 0
      ? `now-began>=${durationMs}`
      : `data.interval.length>=${n}`;
  const v = await p.call<Sample>(`
    const device=g.app.graphicsDevice, gpu=device.gpuProfiler, prev=gpu?.enabled;
    const probe=window.frameProbe;
    const detail=probe?.detail;
    if(gpu)gpu.enabled=!detail;
    const data={}, emit=(key,value)=>{
      if(Number.isFinite(value))(data[key]??=[]).push(value);
    };
    await frames(${skip});
    // Align different refresh rates to the same wall clock, starting on
    // the first complete frame at or after the requested instant.
    if(${epochMs}>0)while(performance.timeOrigin+performance.now()<${epochMs})await frames(1);
    const before=q.snaps;
    const spikes=[];
    const dimensions=()=>{
      const rt=g.camera.camera.renderTarget;
      return [rt?.width??device.width,rt?.height??device.height];
    };
    const minimum=[Infinity,Infinity],maximum=[0,0];
    const sizes=[];
    const start=q.events.length;
    const xz=[m.x,m.z];
    let previous=-1;
    const pos=g.camera.getPosition().clone();
    const began=performance.now();
    let last=began;
    ${cmd}
    try{
      await new Promise(ok=>{
        const record=()=>{
          const now=performance.now();
          const s=engine.stats, f=s.frame;
          emit('interval',now-last);
          if(now-last>=25)spikes.push([data.interval.length,now-last,f.updateTime,f.renderTime,g.zeds.size]);
          last=now;
          emit('draws',s.drawCalls.total);
          if(probe)for(const key of probe.ready)emit(key,probe[key]);
          const rt=g.camera.camera.renderTarget;
          const w=rt?.width??device.width,h=rt?.height??device.height;
          const lastSize=sizes[sizes.length-1];
          if(lastSize&&lastSize[0]===w&&lastSize[1]===h)lastSize[2]++;
          else sizes.push([w,h,1]);
          minimum[0]=Math.min(w,minimum[0]);minimum[1]=Math.min(h,minimum[1]);
          maximum[0]=Math.max(w,maximum[0]);maximum[1]=Math.max(h,maximum[1]);
          emit('width',w);emit('height',h);
          emit('shaders',programs.length);
          emit('vram',s.vram.totalUsed);
          emit('materials',probe?.materialBinds||f.materials||NaN);
          emit('shaderChanges',probe?.programChanges||f.shaders||NaN);
          emit('cullTime',f.cullTime);emit('sortTime',f.sortTime);
          emit('update',f.updateTime);emit('render',f.renderTime);
          emit('cpu',f.updateTime+f.renderTime);
          if(${JSON.stringify(name)}==='crowd' && g.presentation==='realistic') {
            const eye=g.camera.getPosition();
            let min=Infinity;
            for(const z of g.zeds.values()){
              if(z.type || (z.x-eye.x)**2+(z.z-eye.z)**2>3)continue;
              const c=z.chibi;
              c.root.getWorldTransform().transformPoint(c.head.getLocalPosition(),pos);
              min=Math.min(min,eye.distance(pos));
            }
            emit('closest',min);
            emit('interior',+(min<.227));
          }
          if(${durationMs > 0}){
            let close=0;
            for(const z of g.zeds.values())
              if((z.x-m.x)**2+(z.z-m.z)**2<100)close++;
            emit('withinTen',close);
          }
          emit('population',g.zeds.size);emit('bodies',g.horde?.bodies||0);emit('clipped',g.horde?.clipped??0);
          emit('far',g.horde?.far||0);emit('middle',g.horde?.middle||0);emit('hordeTris',g.horde?.tris);
          emit('casterTris',g.horde?.casters??g.horde?.tris);
          emit('shadowRings',g.horde?.shadows);emit('voices',s.audio?.voices);
          if(!detail&&gpu&&gpu.renderVersion!==previous && Number.isFinite(gpu.frameTime) && gpu.frameTime>0){
            previous=gpu.renderVersion;
            emit('gpu',gpu.frameTime);
            for(const [pass,time] of gpu.passTimings??[])if(pass!=='GpuFrame')emit('pass/'+pass,time);
          }
          if(${finished}){g.app.off('frameend',record);ok();}
        };
        g.app.on('frameend',record);
      });
    } finally {
      ${end}
      if(gpu)gpu.enabled=prev;
    }
    const events={};
    for(let i=start;i<q.events.length;i++){
      const k=q.events[i][0];
      events[k]=(events[k]||0)+1;
    }
    const ms=last-began, count=data.interval.length;
    const over25=data.interval.filter(v=>v>25).length,over50=data.interval.filter(v=>v>50).length;
    const intervalUs=data.interval.map(t=>Math.round(t*1000));
    const summary={};
    for(const [key,values] of Object.entries(data)){
      values.sort((a,b)=>a-b);
      const pick=q=>values[Math.ceil(q*values.length)-1];
      summary[key]={min:values[0],mean:values.reduce((a,b)=>a+b,0)/values.length,median:pick(.5),p95:pick(.95),p99:pick(.99),peak:pick(1),count:values.length};
    }
    const worst=data.interval.slice(-Math.ceil(count*.01));
    const low1=1000*worst.length/worst.reduce((a,b)=>a+b,0);
    const [width,height]=dimensions();
    const near=engine.root.findComponents('camera').find(c=>c.renderTarget?.colorBuffer?.name==='Foreground')?.renderTarget;
    return {name:${JSON.stringify(name)},frames:count,ms,fps:1000*count/ms,low1,startEpochMs:performance.timeOrigin+began,intervalUs,canvas:[device.width,device.height],foreground:near?[near.width,near.height]:undefined,
      spikes:spikes.sort((a,b)=>b[1]-a[1]).slice(0,12),effective:{width,height,minimum,maximum},
      settings:g.performanceSettings?.(),sizes,snapshots:q.snaps-before,events,xz:[...xz,m.x,m.z],over25,over50,data:summary,cull:g.world.culled().mode};
  `);
  v.memory = await p.page.heap();
  const t = v.data;
  console.log(
    name,
    'fps',
    v.fps.toFixed(2),
    '1% low',
    v.low1.toFixed(2),
    'render',
    v.effective.width + 'x' + v.effective.height,
    'p95',
    t.interval.p95.toFixed(2),
    'gpu',
    t.gpu?.mean.toFixed(2),
    'cpu',
    t.cpu.mean.toFixed(2),
    'crowd',
    t.population.peak,
    t.bodies.peak,
    'draws',
    t.draws.mean.toFixed(0),
    'snaps',
    v.snapshots,
  );
  assert(v.snapshots > 0, 'no server data during ' + name);
  return v;
}

export async function benchmark(
  page: CdpPage,
  url: string,
  capture: Capture,
  chapter: number,
  mode: string,
  query: string,
  study = false,
  travel = false,
  injury = false,
  depthOrder = false,
  tight = false,
  tailor = false,
  paperCost = false,
  costs = false,
  isolate = false,
  field = false,
  pressure = 0,
  diagnostics: {
    compare?: string;
    hold?: string;
    resize?: string;
    trace?: import('./actor-cost').ArrivalTrace;
    warmed?: () => Promise<void>;
  } = {},
) {
  const p = new Player(page, 'Rain', capture);
  const actorCosts = isTestRoom(chapter);
  if (actorCosts) assert(costs, 'Use --play-costs for the Testing Room actor profile');
  await p.start(url, 'calm&god&' + query, '', actorCosts ? undefined : chapter);
  await p.until('window.loadTimes.play && g.world.culled().mode!=="loading"', 'steady world');
  await p.call(frameProbe(costs));
  const startup = await p.call<{
    presentation: string;
    chapter: string;
    readyMs: number;
    playMs: number;
    modules: string[];
    requestedBytes: number;
    renderer: string;
    screen: number[];
    samples: number;
  }>(`
   const {menu,enter,play,long}=window.loadTimes;
   const d=g.app.graphicsDevice,gl=d.canvas.getContext('webgl2');
   const ext=gl.getExtension('WEBGL_debug_renderer_info');
   const files=performance.getEntriesByType('resource').filter(it=>it.name.startsWith(location.origin+'/'));
   if(${mode === 'checkpoint'}&&'presentation' in g)throw Error('Checkpoint has a presentation selector');
   return {menu,enter,play,costs:${costs},uploads:window.transferCosts,readyMs:menu,playMs:play-enter,long,origin:location.origin,
     presentation:g.presentation??'checkpoint',chapter:g.level.def.id,screen:[d.width,d.height],
     displays:[${displaySettings}],samples:g.camera.camera.renderTarget?.samples??d.samples,backBuffer:d.samples,
     renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),
     modules:files.map(f=>new URL(f.name).pathname),
     requestedBytes:files.reduce((s,f)=>s+f.transferSize,0)};
 `);
  assert.equal(startup.presentation, mode);
  const forbidden =
    mode !== 'realistic' ? /\/src\/(realism|sound)\/|realistic\.css/ : /\/src\/classic\//;
  assert.deepEqual(
    startup.modules.filter((s) => forbidden.test(s)),
    [],
  );
  console.log(
    'lobby',
    startup.readyMs.toFixed(0),
    'enter to play',
    startup.playMs.toFixed(0),
    'bytes',
    startup.requestedBytes,
    startup.screen,
  );
  const samples: Sample[] = [];
  const log = async (s: Sample) => {
    samples.push(s);
    // Readbacks and program inspections would be charged as gameplay in
    // the CDP trace. Save the warm-up view before profiling starts.
    if (!diagnostics.warmed || samples.length === 1) await p.shot(s.name);
  };
  const memory = () =>
    p.call(
      `const surface={};
      for(const t of engine.graphicsDevice.textures){
        const k=t.name||'unnamed';
        if(!['Ground','Distant ground','Floor inlays','Upper floors'].includes(k))continue;
        const r=surface[k]??={pages:0,bytes:0}; r.pages++;r.bytes+=t.gpuSize;
      }
      return {surface,spawn:window.spawnTimes,stalls:frameProbe.stalls,uploads:window.transferCosts,targets:frameProbe.targets,disjoint:frameProbe.disjoint??0,preparation:g.preparation,stock:g.world.stockStats?.(),gl:window.census?.(),heap:performance.memory?.usedJSHeapSize,vram:{...engine.graphicsDevice._vram},shaders:programs.length}`,
    );
  await log(await sample(p, 'arrival', 120, 32));
  const initial = await memory();
  const marginal: Record<string, unknown> = {};
  if (diagnostics.warmed)
    await p.call(
      'frameProbe.stalls.length=0; if(frameProbe.slowFrames)frameProbe.slowFrames.length=0',
    );
  await diagnostics.warmed?.();
  if (actorCosts) {
    const { arrivals } = await import('./actor-cost');
    return {
      startup,
      initial,
      samples,
      actors: await arrivals(p, diagnostics.trace),
      final: await memory(),
    };
  }
  if (travel && chapter !== 5) {
    // Reuse the squad's objective route in a single renderer. This
    // stresses streaming through turns, occluders and storey changes.
    assert(!field && !pressure && !isolate && !diagnostics.compare);
    const { walk } = await import('./crossing');
    const step = await p.call<number>(`
      const i=g.level.def.steps.length-1, task=g.level.def.steps[i];
      if(task.kind!=='gather'||task.boss||${chapter}===0)throw Error('Use a walk-in final objective');
      q.events.length=0;g.jump(i);return i;`);
    await p.until(
      `g.state().step===${step}&&q.events.some(e=>e[0]==='tp'&&e[1]===m.id)`,
      'final approach',
    );
    await p.call('await frames(75);q.inLap=true');
    const stages: Record<string, unknown> = { start: await memory() };
    const [record, route] = await Promise.all([
      sample(p, 'approach', 0, 0, '', '', 0, true),
      walk(p, 0, chapter).finally(() => p.call('q.inLap=false')),
    ]);
    assert.equal(record.cull, 'baked');
    assert(route.distance > 5 && record.frames >= route.frames - 3);
    stages.return = await memory();
    console.log('Objective route', route);
    await log(record);
    await p.until('g.state().ended', 'arrival at exit');
    return { startup, initial, final: await memory(), stages, samples, route };
  }
  if (diagnostics.resize) {
    assert(
      ['check', 'exercise'].includes(diagnostics.resize),
      'Use --resize=check or --resize=exercise',
    );
    const { resizeReview } = await import('./resize-review');
    const changes = await resizeReview(p, diagnostics.resize === 'exercise');
    return { startup, initial, final: await memory(), samples, changes };
  }
  const hold = diagnostics.hold;
  if (hold) {
    assert((diagnostics.compare || isolate) && !pressure && !costs && mode === 'realistic');
    assert(hold === 'arrival' || (field && (hold === 'indoor' || hold === 'outdoor')));
  }
  if (diagnostics.compare && !pressure && (!hold || hold === 'arrival')) {
    assert(!costs && !isolate && mode === 'realistic');
    const { comparePass } = await import('./compare-pass');
    marginal.arrival = await comparePass(p, 'arrival', diagnostics.compare);
    if (hold || (chapter !== 5 && !field))
      return { startup, initial, final: await memory(), samples, marginal };
  }
  if (pressure) {
    assert(chapter === 5 && !field, 'Use --soak=SECONDS on --bench=5');
    const { closeQuarters } = await import('./crowd-benchmark');
    await closeQuarters(p, pressure, log);
    // At the end of the historical wave, fast and slow clients can have
    // very different numbers of survivors in view. Use the replenished
    // wave for an isolated cost comparison with the crowd still present.
    if (isolate || diagnostics.compare) {
      assert(mode === 'realistic' && !costs && !(isolate && diagnostics.compare));
      const pose = await p.call<{ living: number; drawn: number; close: number }>(`
        let close = 0;
        for(const z of g.zeds.values())if((z.x-m.x)**2+(z.z-m.z)**2<100)close++;
        return {living:g.zeds.size,drawn:g.horde.bodies,close}`);
      console.log('Held crowd', pose);
      assert(pose.living >= 92 && pose.drawn >= 72 && pose.close >= 70, 'crowd dispersed');
      const close96 = diagnostics.compare
        ? await (await import('./compare-pass')).comparePass(p, 'close96', diagnostics.compare)
        : await (await import('./pass-cost')).passCost(p, 'close96');
      return { startup, initial, final: await memory(), samples, pose, marginal: { close96 } };
    }
    return { startup, initial, final: await memory(), samples };
  }
  if (isolate && (!hold || hold === 'arrival')) {
    assert(!costs && !field && mode === 'realistic', 'Run --isolate separately');
    const { passCost } = await import('./pass-cost');
    marginal.arrival = await passCost(p, 'arrival');
    if (hold) return { startup, initial, final: await memory(), samples, marginal };
  }
  if (field) {
    const { explore } = await import('./field-study');
    await explore(
      p,
      chapter,
      async (s) => {
        await log(s);
        if (diagnostics.compare) {
          const { comparePass } = await import('./compare-pass');
          marginal[s.name] = await comparePass(p, s.name, diagnostics.compare);
        } else if (isolate && hold) {
          const { passCost } = await import('./pass-cost');
          marginal[s.name] = await passCost(p, s.name);
        }
      },
      hold,
    );
    return { startup, initial, final: await memory(), samples, marginal };
  }
  if (injury) {
    assert.equal(chapter, 0);
    // First use and rapid overlapping damage. Isolate the feedback from
    // the director, then verify it against a real server attack outdoors.
    const beat = `
     let active=0;
     const pulse=()=>{if(active++%15===0)g.hud.hurt(active*.73,6,m.yaw)};
     g.app.on('update',pulse);
    `;
    await log(await sample(p, 'first', 96, 0, 'g.hud.hurt(.31,6,m.yaw)'));
    await log(await sample(p, 'stress', 180, 0, beat, "g.app.off('update',pulse)"));
    await p.call('g.jump(1)');
    await p.until('g.state().step===1', 'shutter');
    await p.call(`await frames(20);
      Object.assign(m,{x:29,z:21,y:0,gy:0,jy:0,yaw:Math.PI,pitch:-.023});g.cheat({god:false});
      await frames(35);`);
    await log(await sample(p, 'cornered', 234, 0, 'for(let i=0;i<5;i++)g.spawn(0,27.2+i*.83,27)'));
    assert(samples.at(-1)!.events.hurt >= 3);
  }
  if (chapter === 5) {
    // The final weighbridge apron opens onto the straight before the tolls.
    await p.call('g.jump(17)');
    await p.until('g.state().step===17', 'open road');
    if (travel) {
      // A continuous run down the centre of the open road and back,
      // including the first zoom and a full turn as the tolls approach.
      const view = WEAPONS.findIndex((w) => w.scope);
      await p.call(`await frames(18);
        Object.assign(m,{x:412,z:92,gy:0,y:0,jy:0,yaw:-Math.PI/2,pitch:0});
        g.give(${view});await frames(50)`);
      const stages: Record<string, unknown> = { start: await memory() };
      const hold = async (name: string, n: number, start = '', end = '') => {
        await log(await sample(p, name, n, 0, start, end));
        stages[name] = await memory();
      };
      await hold('run', 396, "g.keys.add('KeyW')", "g.keys.delete('KeyW')");
      const distance = samples.at(-1)!.xz;
      assert(distance[2] - distance[0] > 24, 'road movement blocked');
      await p.key('KeyC');
      await hold('focus', 110);
      assert(await p.call('return m.scoped'), 'scope inactive');
      await p.key('KeyC');
      await hold(
        'turn',
        120,
        'const pan=()=>{m.yaw+=Math.PI/120};g.app.on("frameend",pan);',
        'g.app.off("frameend",pan);',
      );
      await hold('return', 372, "g.keys.add('KeyW')", "g.keys.delete('KeyW')");
      const back = samples.at(-1)!.xz;
      assert(back[0] - back[2] > 23, 'return path blocked');
      return { startup, initial, final: await memory(), stages, samples };
    }
    const gun = WEAPONS.findIndex((w) => w.id === 'smg');
    await p.call(`await frames(18);
     Object.assign(m,{x:421,z:92,gy:0,y:0,jy:0,yaw:-Math.PI/2,pitch:0});
     g.give(${gun}); await frames(48);`);
    await log(await sample(p, 'street', 144, 18, "g.keys.add('KeyW');", "g.keys.delete('KeyW');"));
    const [x, , finish] = samples[1].xz;
    assert(finish - x > 5, 'did not walk');
    const a = await p.call<number>(`
     Object.assign(m,{x:431,z:92,gy:0,y:0,jy:0,yaw:-Math.PI/2,pitch:0});
     await frames(6);
     const count=g.zeds.size;
     // Include first exposure separately from the warm steady-state run.
     const seen=window.spawnTimes=[];
     let last=performance.now();
     const recordSpawn=()=>{
       const now=performance.now(), f=engine.stats.frame;
       seen.push({delta:now-last,update:f.updateTime,render:f.renderTime,n:g.zeds.size,programs:programs.length,
         triangles:frameProbe.primitives,bytes:frameProbe.bufferBytes});
       last=now;
       if(seen.length>=36)engine.off('frameend',recordSpawn);
     };
     engine.on('frameend',recordSpawn);
     for(let j=0;j<12;j++){
       for(let i=0;i<8;i++)g.spawn(0,445+j*1.27,92+(i-3.5)*.98+.14*(j%2));
       if(j%4===3)await frames(1);
     }
     return count;
   `);
    await p.until('g.zeds.size>=' + (a + 90), 'server walk-in wave', 5000);
    await log(await sample(p, 'surge', 140, 5, "g.keys.add('KeyS');", "g.keys.delete('KeyS');"));
    assert(samples.at(-1)!.data.bodies.peak >= 72, 'insufficient bodies actually drawn');
    await log(await sample(p, 'contact', 165, 4, 'g.mouse.left=true;', 'g.mouse.left=false;'));
    assert(samples.at(-1)!.events.shot > 0, 'no combat');
    await p.key('KeyR');
    await log(await sample(p, 'crowd', 151, 48));
    if (diagnostics.compare) {
      const { comparePass } = await import('./compare-pass');
      marginal.crowd = await comparePass(p, 'crowd', diagnostics.compare);
    }
    if (isolate) {
      const { passCost } = await import('./pass-cost');
      marginal.crowd = await passCost(p, 'crowd');
    }
    if (tight || depthOrder || study || tailor || paperCost) {
      // The normal moving benchmark ends above. During the optional GPU
      // comparisons leave the server running and count incoming packets,
      // but don't let a new spawn change a fixed pose between captures.
      await p.call(`q.frozen=true;
        g.net.onMessage=msg=>{if(msg.t==='s')q.snaps++};`);
    }
    if (paperCost) {
      assert.equal(mode, 'realistic');
      const count = await p.call<number>(`const ent=g.app.root.findByName('loose papers');
          if(!ent)throw Error('missing paper renderer');
          return ent.render.meshInstances[0].instancingCount;`);
      assert(count > 0);
      console.log('Ground layer', count, 'instances');
      for (const [name, enable] of [
        ['fullA', true],
        ['sweptA', false],
        ['sweptB', false],
        ['fullB', true],
      ] as const) {
        await p.call(`g.app.root.findByName('loose papers').render.enabled=${enable};`);
        await log(await sample(p, name, 127, 21));
      }
      const [a, b, c, d] = samples.slice(-4);
      assert.equal(a.data.draws.mean, b.data.draws.mean + 1);
      assert.equal(c.data.draws.mean + 1, d.data.draws.mean);
      assert.equal(a.data.bodies.mean, d.data.bodies.mean);
    }
    if (tailor) {
      assert.equal(mode, 'realistic');
      // Hold poses and switch only the common material used by all
      // instanced skin draws. Warm both shader variants outside timing.
      for (const [name, shared] of [
        ['wholeA', true],
        ['castA', false],
        ['castB', false],
        ['wholeB', true],
      ] as const) {
        await p.call(`const h=g.hordeView(), surface=h.looks.values().next().value.near.colour.material;
          surface.setDefine("ALL_SURFACES",${shared});surface.update();`);
        await log(await sample(p, name, 119, 30));
      }
      const [a, b, c, d] = samples.slice(-4);
      assert(a.data.bodies.mean > 0);
      for (const s of [b, c, d]) {
        assert.equal(a.data.hordeTris.mean, s.data.hordeTris.mean);
        assert.equal(a.data.casterTris.mean, s.data.casterTris.mean);
      }
    }
    if (tight) {
      assert.equal(mode, 'realistic');
      for (const [name, clip] of [
        ['wideA', false],
        ['clipA', true],
        ['clipB', true],
        ['wideB', false],
      ] as const) {
        await p.call(`g.hordeView().tight=${clip};`);
        await log(await sample(p, name, 106, 17));
      }
      const [a, b, c, d] = samples.slice(-4);
      assert(b.data.clipped.mean > 0);
      assert.equal(a.data.bodies.mean, b.data.bodies.mean + b.data.clipped.mean);
      assert.equal(a.data.casterTris.mean, b.data.casterTris.mean);
      for (const k of ['bodies', 'clipped', 'hordeTris', 'casterTris']) {
        assert.equal(a.data[k].mean, d.data[k].mean);
        assert.equal(b.data[k].mean, c.data[k].mean);
      }
    }
    if (depthOrder) {
      assert.equal(mode, 'realistic');
      // Compare the same posed bodies and world while changing just the
      // position of the colourless prepass within the opaque bucket order.
      for (const [name, bucket] of [
        ['afterA', 191],
        ['earlyA', 251],
        ['earlyB', 251],
        ['afterB', 191],
      ] as const) {
        await p.call(`const h=g.hordeView();let draws=0;
        for(const group of h.looks.values())for(const band of [group.near,group.middle]){
          if(band?.pre){band.pre.drawBucket=${bucket};draws+=band.pre.instancingCount;}
        }
        if(!draws)throw Error('no active depth groups');`);
        await log(await sample(p, name, 107, 14));
      }
    }
    if (study) {
      // Same camera and articulated poses for each mesh budget. The room
      // continues to send snapshots, but hold the local animation clock.
      for (const [name, scale, near] of [
        ['steady', 1, 1],
        ['single', 1, 1],
        ['repeat', 1, 1],
        ['middle', 1000, 0],
        ['distance', 0],
        ['full', 1000],
        ['limited', 0.43],
      ] as const) {
        await p.call(
          `g.hordeView().lodScale=${scale};g.hordeView().nearScale=${near ?? 1};g.hordeView().prepass=${name !== 'single'};`,
        );
        await log(await sample(p, name, 88, 16));
      }
    }
  }
  const final = await memory();
  return { startup, initial, final, samples, marginal };
}
