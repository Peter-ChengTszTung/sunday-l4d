// Dev-only. Save review frames from actual engine cameras with the chapter/step,
// projection and physical framebuffer dimensions needed to compare later builds.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { resources } from './resource-probe';
import { launchChromium } from './cdp';
import { CHAPTERS } from '../shared/chapters';
import { releasePath } from './review/files';

const [name, ...args] = process.argv.slice(2);
function key(n: string) {
  if (!/^[a-zA-Z0-9_-]+$/.test(n)) throw Error('Name the review with letters, digits or dashes');
  return n;
}
const opt = (k: string, d = '') =>
  args.find((a) => a.startsWith('--' + k + '='))?.slice(k.length + 3) ?? d;
const numbers = (k: string, d: string) => opt(k, d).split(',').map(Number);
// Separate repeatability control for the original and Sharp level viewers.
// Ground textures normally yield between rows after 1.5 ms. Hold the clock
// constant within one animation frame to make their Canvas flushes comparable.
// Never use this for gameplay, timing or the primary camera sweep.
const paintClock = args.includes('--paint-clock');
if (paintClock)
  assert(
    (args.includes('--reference') || args.includes('--classic')) &&
      args.every(
        (a) =>
          [
            '--paint-clock',
            '--reference',
            '--classic',
            '--repeat',
            '--geometry-control',
            '--supplies-control',
          ].includes(a) || a.startsWith('--select='),
      ),
    'Use --paint-clock only on the separate level viewer comparison',
  );
// Changing a harmless, unreachable branch gives the driver a new pipeline
// key across otherwise identical launches without clearing any user cache.
// Cold-compilation diagnostics only, never scored as normal gameplay.
const coldVariant = Number(opt('cold-variant', '0'));
if (coldVariant)
  assert(
    Number.isSafeInteger(coldVariant) &&
      coldVariant > 0 &&
      coldVariant <= 65535 &&
      args.includes('--play-costs') &&
      !!opt('bench'),
  );
const projection = args.includes('--projection');
const width = Number(opt('width', projection ? '896' : '1440'));
const height = Number(opt('height', String(Math.round((width * 9) / 16))));
const dir = join('docs/reviews/realism', key(name));
const compare = opt('compare');
mkdirSync(dir, { recursive: true });
// Test the production client and its dynamic imports on loopback. Forward
// just the room list and game socket to the ordinary local server.
const local = 'http://127.0.0.1:' + (process.env.PORT || 3000);
const original = args.includes('--checkpoint');
const reference = args.includes('--reference');
const surfaceControl = args.includes('--surface-control');
if (surfaceControl) assert(!args.includes('--civic-control') && !args.includes('--classic'));
const archive = args.includes('--civic-control')
  ? (await import('./checkpoint')).civicControl
  : surfaceControl
    ? (await import('./checkpoint')).surfaceControl
    : undefined;
if (archive)
  assert(
    !original && !reference && !args.includes('--release') && (surfaceControl || !!opt('views')),
    'Use the archived control with the level viewer',
  );
const geometryControl = args.includes('--geometry-control');
const suppliesControl = args.includes('--supplies-control');
if (suppliesControl)
  assert(reference && geometryControl, 'Supply control is for the archived viewer only');
if (geometryControl)
  assert(
    (reference || (paintClock && args.includes('--classic'))) && !opt('query'),
    'Use --geometry-control with the archived viewer or the Classic paint control',
  );
if (reference)
  assert(
    !args.includes('--release') && !args.includes('--classic') && !original,
    'Use the checkpoint viewer by itself',
  );
const previous = original && args.includes('--pair');
if (original)
  assert(
    (opt('bench') || previous) && args.includes('--release'),
    'Use --checkpoint with --bench or --pair and --release',
  );
if (previous)
  assert(
    args.includes('--mixed') && args.includes('--classic') && !opt('stage'),
    'Compare the checkpoint to a mixed pair with a Classic host',
  );
const earlier = original ? await (await import('./checkpoint')).originalBuild() : null;
const bundle = opt('bundle');
if (bundle) assert(args.includes('--release') && !earlier, 'Use --bundle with --release');
if (earlier) process.once('exit', earlier.dispose);
const serve = async (options?: NonNullable<typeof earlier>['options']) =>
  (await import('vite')).preview({
    ...options,
    ...(bundle ? { build: { outDir: releasePath(bundle) } } : {}),
    logLevel: 'error',
    preview: {
      host: '127.0.0.1',
      port: 0,
      proxy: { '/api/rooms': local, '/ws': { target: local, ws: true } },
    },
  });
const bundled = args.includes('--release') ? await serve(earlier?.options) : undefined;
const current = previous ? await serve() : undefined;
const endpoint = current?.httpServer.address();
if (previous) assert(endpoint && typeof endpoint !== 'string');
const address = bundled?.httpServer.address();
const viewer =
  reference || archive
    ? await (await import('./checkpoint')).originalTools(geometryControl, suppliesControl, archive)
    : null;
const url =
  viewer?.url ??
  (address && typeof address !== 'string' ? 'http://127.0.0.1:' + address.port : local);
if (bundled) console.log('Local production client', url);
const page = await launchChromium(width, height, !args.includes('--software'));
const shots: Record<string, unknown> = {};
const base = compare
  ? JSON.parse(readFileSync(join(dir, '..', key(compare), 'shots.json'), 'utf-8'))
  : null;
const frames = Number(opt('frames', '0'));
const repeat = args.includes('--repeat');
const hash = (png: Buffer) => createHash('sha256').update(png).digest('hex');
const next = (count: number) =>
  page.eval(
    `new Promise(done=>{ let n=${count}; function wait(){ if(--n>0) engine.once('frameend',wait); else done(true); } engine.once('frameend',wait)})`,
  );
async function enter(path: string, ready: string) {
  const sep = path.includes('?') ? '&' : '?';
  await page.goto(url + path + sep + (geometryControl ? 'cull=live' : opt('query')));
  await page.eval(`(async()=>{
 for(let n=0;n<600;n++) {
  if(window.engine && (${ready}))return;
  if(errors.length)throw Error(errors.join(' '));
  await new Promise(r=>setTimeout(r,50));
 }throw Error('Load timeout '+location.href)
 })()`);
}
const host = page;
async function capture(id: string, pose: unknown, page = host, approach?: number[]) {
  if (base) assert.deepEqual(pose, base[id]?.pose, 'Changed camera ' + id);
  const perf = frames
    ? await page.eval(`new Promise(done=>{
   const p=engine.graphicsDevice.gpuProfiler;
   if(p)p.enabled=true;
   let last,previous=-1,skip=${Math.max(30, Math.round(Number(opt('warmup', '30'))))};
   const ms=[],draws=[],gpu=[],cpu=[];
   function tick(){
     const t=performance.now();
     if(skip--<=0){
       ms.push(t-last);draws.push(engine.stats.drawCalls.total);cpu.push(engine.stats.frame.renderTime);
       // The driver can return an older timer query. Count a render
       // version once even when its result survives two frame ends.
       if(Number.isFinite(p?.frameTime)&&p.renderVersion!==previous){
         previous=p.renderVersion;
         gpu.push(p.frameTime);
       }
     }
     last=t;
     if(ms.length<${frames})return;
     engine.off('frameend',tick);
     if(p)p.enabled=false;
     const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
     const at=(a,q)=>a.length?a.slice().sort((x,y)=>x-y)[Math.ceil(q*a.length)-1]:null;
     done({frames:ms.length,mean:avg(ms),median:at(ms,.5),p95:at(ms,.95),p99:at(ms,.99),fps:1000/avg(ms),
       over25:ms.filter(t=>t>25).length,over50:ms.filter(t=>t>50).length,
       draws:avg(draws),gpu:avg(gpu),gpuSamples:gpu.length,gpuMedian:at(gpu,.5),gpu95:at(gpu,.95),gpuMax:at(gpu,1),cpu:avg(cpu),cpu95:at(cpu,.95)});
   }engine.on('frameend',tick);
 })`)
    : undefined;
  const info = await page.eval(`(()=>{
 const d=engine.graphicsDevice,gl=d.canvas.getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
 const error=gl.getError();
 if(error!==gl.NO_ERROR)throw Error('WebGL error '+error+' before capture');
 const failed=programs.filter(p=>gl.isProgram(p)&&!gl.getProgramParameter(p,gl.LINK_STATUS));
 if(gl.isContextLost()||failed.length||errors.length)throw Error([...errors,...failed.map(p=>gl.getProgramInfoLog(p))].join(' ').slice(0,12000));
 const rt=globalThis.__level?.camera?.camera?.renderTarget;
 const target=rt?[rt.width,rt.height,rt.samples]:undefined;
 const rays=rt?Array.from(d.scope.resolve('uRayPlan').getValue()??[]):undefined;
 if(${args.includes('--native-campaign')}&&(!target||target[0]!==1920||target[1]!==1080||target[2]!==4||rays?.[0]!==0))
    throw Error('Native campaign requires 1920 × 1080, 4x MSAA and SSR off '+JSON.stringify({target,rays}));
 return {renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),browser:navigator.userAgent,version:engineInfo.version,width:d.width,height:d.height,draws:engine.stats.drawCalls.total,vram:d._vram, stock:globalThis.__level?.stats().stock,cull:globalThis.__level?.stats().cull?.mode,target,rays};
 })()`);
  const png = await page.screenshot();
  writeFileSync(join(dir, id + '.png'), png);
  // Reject an empty framebuffer even if the programs linked.
  if (id !== 'lobby') {
    const span = await page.eval<number>(`new Promise(done=>engine.once('frameend',()=>{
      const cv=document.createElement('canvas'); cv.width=96;cv.height=54;
      const ctx=cv.getContext('2d');
      ctx.drawImage(engine.graphicsDevice.canvas,0,0,96,54);
      const pixels=ctx.getImageData(0,0,96,54).data;
      let low=255,high=0;
      for(let i=0;i<pixels.length;i+=4){low=Math.min(low,pixels[i+1]); high=Math.max(high,pixels[i+1]);}
      done(high-low);
    }))`);
    if (span < 2) throw Error('Empty capture ' + id);
  }
  const sha = hash(png);
  const second = repeat ? await page.screenshot() : undefined;
  const identical = second ? sha === hash(second) : undefined;
  if (second && !identical) writeFileSync(join(dir, id + '-repeat.png'), second);
  shots[id] = {
    pose,
    approach,
    perf,
    info,
    sha,
    identical,
    archive,
    paintClock: paintClock || undefined,
    geometryControl: geometryControl || undefined,
    suppliesControl: suppliesControl || undefined,
  };
  writeFileSync(join(dir, 'shots.json'), JSON.stringify(shots, null, 2) + '\n');
  console.log(id, identical === false ? 'CHANGED' : '', perf ?? '');
}
try {
  const inspect = `
 ${opt('turnover') || opt('switches') || opt('party').startsWith('switch') || opt('revisit') || args.includes('--memory') || args.includes('--live-quality') ? resources : ''}
 window.errors=[]; window.programs=[];
 const report=(...a)=>{errors.push(a.join(' '))};
 const oldError=console.error;
 console.error=(...args)=>{report(...args);oldError(...args)};
 addEventListener('error',e=>report(e.message,e.error?.stack));
 addEventListener('unhandledrejection',e=>report(e.reason?.stack||e.reason));
 const p=WebGL2RenderingContext.prototype,link=p.linkProgram;
 p.linkProgram=function(program){link.call(this,program);programs.push(program)};
 if(${coldVariant}){
   const source=p.shaderSource;
   window.coldSurfaces=0;
   p.shaderSource=function(shader,code){
     const main='gl_FragColor=vec4(fogged(c,vW),';
     if(code.includes(main)){
       window.coldSurfaces++;
       code=code.replace(main,'if(uTime < -100000.) c+=vec3(${coldVariant}.);'+main);
     }
     source.call(this,shader,code);
   };
 }
 const sym=Symbol.for('playcanvas.inspector'), prev=window[sym];
 window[sym]={register(app,info){
 window.engine=app; window.engineInfo=info;
 if(location.pathname.startsWith('/tools/'))app.timeScale=0;
 prev?.register?.(app,info)
 },unregister(app){ prev?.unregister?.(app)}};
 if(location.pathname.startsWith('/tools/')){
 ${paintClock ? "if(location.pathname.endsWith('/classic.html') || location.pathname.endsWith('/level.html')) performance.now=()=>Number(document.timeline.currentTime)||0;" : ''}
 let s=6259;Math.random=()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296);
 }
 `;
  if (opt('bench') || opt('profile')) {
    const { meter } = await import('./live-benchmark');
    await page.init(meter);
    if (args.includes('--costs') || args.includes('--play-costs') || opt('actor-trace')) {
      const { transfers } = await import('./frame-probe');
      await page.init(transfers);
    }
  }
  const settings =
    reference || original || args.includes('--classic') || args.includes('--quality')
      ? ''
      : "try{localStorage.setItem('chibi.presentation','realistic')}catch{}\n";
  if (args.includes('--blocked'))
    await page.init(
      "window.Worker=class {constructor(){throw new DOMException('worker disabled by test','SecurityError')}}",
    );
  await page.init(settings + inspect);
  if (opt('party')) {
    const { party } = await import('./party');
    const timing = ['performance', 'stress', 'skirmish', 'joint'].includes(opt('party'));
    await party(
      page,
      url,
      dir,
      capture,
      inspect,
      width,
      height,
      opt('party'),
      Number(opt('chapter', '0')),
      opt('query'),
      Number(opt('dpr', timing ? '1' : '1.5')),
      Number(opt('legs', '1')),
      opt('lineup', 'mixed'),
      !args.includes('--software'),
      args.includes('--play-costs'),
      opt('pair-cost'),
      args.includes('--isolate'),
      (await import('./peer-work')).peerTrial(opt('peer-costs'), args.includes('--peer-costs')),
    );
  } else if (opt('restore')) {
    const { recover } = await import('./recover');
    await enter('/?debug&calm&ch=' + Number(opt('restore')), 'window.__game');
    const result = await recover(
      page,
      capture,
      args.includes('--blocked'),
      !args.includes('--classic'),
    );
    writeFileSync(join(dir, 'restore.json'), JSON.stringify(result, null, 2) + '\n');
  } else if (opt('revisit')) {
    const { revisit } = await import('./revisit');
    const data = await revisit(page, url, capture, Number(opt('revisit')), opt('query'));
    writeFileSync(join(dir, 'benchmark.json'), JSON.stringify(data, null, 2) + '\n');
  } else if (opt('profile')) {
    const { profileStart } = await import('./profile-start');
    await profileStart(page, url, Number(opt('profile')), dir, opt('query'));
  } else if (opt('bench')) {
    const { benchmark } = await import('./live-benchmark');
    const live = args.includes('--play-costs');
    const costs = args.includes('--costs') || live;
    assert(!(live && args.includes('--costs')), 'Measure play and startup separately');
    const { profileRendering } = await import('./profile-start');
    const beginProfile = () => profileRendering(page, dir, live ? 'play' : 'startup and play');
    let finishProfile = costs && !live ? await beginProfile() : undefined;
    const data = await benchmark(
      page,
      url,
      capture,
      Number(opt('bench')),
      original ? 'checkpoint' : args.includes('--classic') ? 'classic' : 'realistic',
      opt('query'),
      args.includes('--study'),
      args.includes('--travel'),
      args.includes('--injury'),
      args.includes('--depth'),
      args.includes('--tight'),
      args.includes('--tailor'),
      args.includes('--paper-cost'),
      costs || !!opt('actor-trace'),
      args.includes('--isolate'),
      args.includes('--explore'),
      Number(opt('soak', '0')),
      {
        trace: opt('actor-trace')
          ? {
              name: opt('actor-trace'),
              save: (traceEvents, cloth) => {
                writeFileSync(join(dir, 'actor-trace.json'), JSON.stringify({ traceEvents }));
                if (cloth) writeFileSync(join(dir, 'shroud.png'), Buffer.from(cloth, 'base64'));
              },
            }
          : undefined,
        compare: opt('pair-cost'),
        hold: opt('hold'),
        resize: opt('resize'),
        warmed: live
          ? async () => {
              finishProfile = await beginProfile();
            }
          : undefined,
      },
    );
    await finishProfile?.();
    if (coldVariant) {
      const programs = await page.eval<number>('window.coldSurfaces');
      assert(programs > 4, 'Could not isolate the shader cache');
      Object.assign(data.startup, { diagnostic: 'cold', coldVariant, programs });
      console.log('Cold shader trial', coldVariant, programs);
    }
    writeFileSync(join(dir, 'benchmark.json'), JSON.stringify(data, null, 2) + '\n');
  } else if (args.includes('--ground-view')) {
    const { groundView } = await import('./ground-view');
    const data = await groundView(page, url, capture, args.includes('--ground-control'));
    writeFileSync(join(dir, 'ground.json'), JSON.stringify(data, null, 2) + '\n');
  } else if (opt('switches')) {
    const { repeated } = await import('./live-switch');
    await repeated(page, url, dir, capture, Number(opt('switches')), Number(opt('chapter', '0')));
  } else if (args.includes('--live-quality')) {
    const { liveQuality } = await import('./live-quality');
    const data = await liveQuality(
      page,
      url,
      capture,
      args.includes('--classic') ? 'classic' : 'realistic',
      opt('lang', 'en'),
      Number(opt('cycles', '4')),
    );
    writeFileSync(join(dir, 'live-quality.json'), JSON.stringify(data, null, 2) + '\n');
  } else if (args.includes('--reflections')) {
    const { reflectionUi } = await import('./reflection-ui');
    const data = await reflectionUi(page, url, capture, opt('lang', 'en'));
    writeFileSync(join(dir, 'reflections.json'), JSON.stringify(data, null, 2) + '\n');
  } else if (args.includes('--viewport')) {
    const { viewport } = await import('./viewport');
    const data = await viewport(
      page,
      url,
      capture,
      args.includes('--classic') ? 'classic' : 'realistic',
    );
    writeFileSync(join(dir, 'viewport.json'), JSON.stringify(data, null, 2) + '\n');
  } else if (args.includes('--status')) {
    const { statusReview } = await import('./status-review');
    const data = await statusReview(
      page,
      url,
      capture,
      args.includes('--classic') ? 'classic' : 'realistic',
      opt('lang', 'en'),
    );
    writeFileSync(join(dir, 'status.json'), JSON.stringify(data, null, 2) + '\n');
    assert.deepEqual(
      data.check.order,
      ['Ren', 'Mara', 'Ivo'],
      'Rendering results reordered player input',
    );
  } else if (args.includes('--quality')) {
    const { checkQuality } = await import('./quality');
    const result = await checkQuality(
      page,
      url,
      capture,
      args.includes('--mobile'),
      opt('lang', 'en'),
      opt('storage'),
    );
    writeFileSync(join(dir, 'quality.json'), JSON.stringify(result, null, 2) + '\n');
  } else if (opt('hud')) {
    if (args.includes('--mobile')) await page.device(width, height, Number(opt('dpr', '1')), true);
    await enter('/?debug&calm&god&ch=' + Number(opt('chapter', '0')), 'window.__game');
    const { overlay } = await import('./overlay');
    await overlay(page, capture, next, opt('hud'));
  } else if (opt('front')) {
    if (args.includes('--mobile')) await page.device(width, height, Number(opt('dpr', '1')), true);
    const { front } = await import('./front');
    await front(page, url, opt('front'), numbers('chapters', '0'), opt('query'), capture);
  } else if (opt('sound')) {
    if (args.includes('--mobile')) await page.device(852, 393, 2.625, true);
    const { soundstage } = await import('./soundstage');
    await soundstage(page, url, opt('query'), opt('sound'), dir, capture);
  } else if (args.includes('--pair')) {
    const { cooperative } = await import('./cooperative');
    const peer = await launchChromium(width, height, !args.includes('--software'));
    try {
      const first = args.includes('--classic') ? 'classic' : 'realistic';
      const second = args.includes('--mixed')
        ? first === 'classic'
          ? 'realistic'
          : 'classic'
        : first;
      await peer.init(
        "try{if(!localStorage.getItem('chibi.presentation'))localStorage.setItem('chibi.presentation','" +
          second +
          "')}catch{}\n" +
          inspect,
      );
      await cooperative(
        [page, peer],
        url,
        opt('query'),
        capture,
        [previous ? 'checkpoint' : first, second],
        Number(opt('turnover', '0')),
        args.includes('--traverse'),
        args.includes('--press'),
        opt('stage'),
        dir,
        endpoint && typeof endpoint !== 'string' ? 'http://127.0.0.1:' + endpoint.port : undefined,
      );
    } finally {
      await peer.close();
    }
  } else if (opt('encounter')) {
    const { encounter } = await import('./encounter');
    await enter('/?debug&testroom', 'window.__test && __game.state().inGame');
    await encounter(page, capture, next, opt('encounter'));
  } else if (opt('route')) {
    const ch = Number(opt('route'));
    await enter('/?debug&god&calm&ch=' + ch, 'window.__game');
    const { route } = await import('./route');
    await route(page, capture, ch);
  } else if (args.includes('--mirror')) {
    await enter('/?debug&calm&god&ch=7', 'window.__game');
    await page.eval(
      `document.getElementById('priv').checked=true;document.getElementById('play').click()`,
    );
    await page.eval(`(async()=>{
       const wait=()=>new Promise(r=>setTimeout(r,50));
       for(let i=0;i<500&&!__game.state().inGame;i++)await wait();
       if(!__game.state().inGame||__game.level.def.id!=='ch6b')throw Error('Mirror room unavailable '+JSON.stringify(__game.state()));
       __game.jump(3);
       for(let i=0;i<250&&__game.state().step!==3;i++)await wait();
       if(__game.state().step!==3)throw Error('Mirror quest unavailable');
       document.getElementById('stats')?.style.setProperty('display','none','important');
    })()`);
    await next(53);
    await page.eval(
      `Object.assign(__game.me,{x:355,y:4.2,gy:4.2,jy:0,z:161.679,yaw:0,pitch:-.182})`,
    );
    await next(96);
    const actors = () =>
      page.eval(`(()=>{
       const g=__game,m=g.me,c=g.camera.getPosition(),l=g.world.reflectionLayer;
       const self=g.app.root.findByName('Local reflection');
       return {x:m.x,y:m.y,z:m.z,st:m.st,eye:[c.x,c.y,c.z],layer:l,
          self:self?.enabled,leak:self?.findComponents('render').some(r=>r.layers.some(k=>k!==l)),
          infected:[...g.zeds.values()].map(it=>[it.x,it.y,it.z,it.chibi.drawn]),horde:g.horde};
    })()`);
    const portrait = await actors();
    await capture('self', portrait);
    await page.eval(`__game.spawn(0,352.7,166.9)`);
    await next(20);
    const behind = (await actors()) as {
      infected: [number, number, number, boolean][];
      horde: { bodies: number };
    };
    assert(
      behind.infected.some((it) => it[2] > 162 && it[3]) && behind.horde.bodies > 0,
      'Walker behind the player was not reflected',
    );
    await capture('behind', behind);
    await page.eval(`__game.me.yaw=Math.PI`);
    await next(27);
    await capture('direct', await actors());
    console.log({ portrait, behind });
    assert(
      (portrait as { self?: boolean }).self && !(portrait as { leak?: boolean }).leak,
      'Incorrect reflection layer',
    );
  } else if (args.includes('--game')) {
    await enter('/?debug&calm&god&ch=' + Number(opt('chapter', '0')), 'window.__game');
    await capture('lobby', null);
    await page.eval(
      `document.getElementById('priv').checked=true; document.getElementById('play').click()`,
    );
    await page.eval(
      `(async()=>{for(let i=0;i<400;i++){if(__game.state().inGame)return;await new Promise(r=>setTimeout(r,50))}throw Error(errors.join(' ')||'Room timeout')})()`,
    );
    await next(12);
    await capture('start', null);
    await page.eval(
      `document.getElementById('stats')?.style.setProperty('display','none','important')`,
    );
    await next(390);
    await capture('live', null);
  } else if (opt('studio')) {
    await enter('/tools/studio.html?capture', 'window.__studio');
    const list =
      opt('studio') === 'all'
        ? await page.eval<string[]>('__studio.keys')
        : opt('studio').split(',');
    const values: Record<string, number | boolean> = { near: !args.includes('--far') };
    for (const k of ['yaw', 'pitch', 'x', 'y', 'z', 'time', 'fov', 'dist', 'day'])
      if (opt(k)) values[k] = Number(opt(k));
    for (const id of list) {
      key(id);
      const pose = await page.eval(
        '__studio.show(' + JSON.stringify(id) + ',' + JSON.stringify(values) + ')',
      );
      await next(8);
      await capture(id, pose);
      if (opt('timeline')) {
        for (const [i, k] of numbers('timeline', '').entries()) {
          const frame = await page.eval('__studio.exposure(' + k + ')');
          await next(2);
          await capture(id + '-k' + i, frame);
        }
      }
      if (args.includes('--motion')) {
        // Sample the very same transforms uploaded to the shader over
        // multiple rendered frames. Record one other exposure for inspection.
        const samples: { time: number; parts: number[] }[] = [];
        const count = Math.min(60, Math.max(2, Number(opt('samples', '8'))));
        const skip = Math.min(30, Math.max(1, Number(opt('advance', '3'))));
        for (let i = 0; i < count; i++) {
          if (i && args.includes('--exposures'))
            await capture(id + '-v' + i, await page.eval('({...__studio.view})'));
          samples.push(
            await page.eval(`(()=>{
            const a=__studio.actor;
            const p=a.root.render.meshInstances[0].getParameter('uParts[0]').data;
            if(p!==a.parts||!p.every(Number.isFinite))throw Error('bad rig buffer');
            return {time:__studio.view.time,parts:Array.from(p)};
          })()`),
          );
          await page.eval('__studio.advance(' + skip + ')');
          await next(2);
        }
        const first = samples[0].parts;
        const changed = Array.from({ length: first.length / 12 }, (_, i) =>
          Math.max(
            ...samples.map((row) =>
              Math.max(
                ...row.parts
                  .slice(i * 12, i * 12 + 12)
                  .map((v, k) => Math.abs(v - first[i * 12 + k])),
              ),
            ),
          ),
        );
        assert(changed.filter((v) => v > 0.001).length >= 2, 'Animation stalled ' + id);
        await capture(id + '-motion', await page.eval('({...__studio.view})'));
        assert.notEqual(
          (shots[id] as { sha: string }).sha,
          (shots[id + '-motion'] as { sha: string }).sha,
        );
        writeFileSync(join(dir, id + '-bones.json'), JSON.stringify({ changed, samples }) + '\n');
      }
    }
  } else if (projection) {
    // At the far end of Dunes the writing used to disappear behind its
    // own backing plate as the eye moved. Read the pixels *inside* the
    // border of the actual world sign, excluding the white outline.
    await enter('/tools/level.html?ch=5', 'window.__level');
    await page.eval('__level.set({ui:false,markers:false,torch:false})');
    await page.eval('__level.step(17)');
    for (let i = 0; i < 6; i++) {
      const view = [569 + 1.51 * i, 1.22, 13 + 0.48 * i, -77.47119229084849, -1.987873937413109];
      await page.eval('__level.goto(' + view.join(',') + ')');
      const legible = await page.eval<number>(`new Promise(done=>engine.once('frameend',()=>{
        const canvas=engine.graphicsDevice.canvas, w=canvas.width, h=canvas.height;
        const sample=document.createElement('canvas');sample.width=w;sample.height=h;
        const ctx=sample.getContext('2d');
        ctx.drawImage(canvas,0,0);
        const rgb=ctx.getImageData(0,0,w,h).data;
        const cam=__level.camera, point=cam.getPosition().clone();
        let total=0,white=0;
        for(let j=-12;j<=12;j++)for(let k=-32;k<=32;k++){
          point.set(580.954,2.45+j*.025,17+k*.023);
          const p=cam.camera.worldToScreen(point);
          const x=Math.floor(p.x*w/canvas.clientWidth),y=Math.floor(p.y*h/canvas.clientHeight);
          if(x<0||y<0||x>=w||y>=h)continue;
          const at=(x+y*w)*4;
          if(Math.min(rgb[at],rgb[at+1],rgb[at+2])>165)white++;
          total++;
        }
        done(white/total);
      }))`);
      await capture('toll' + i, { view, legible });
      console.log(i, 'sign coverage', legible);
      assert(legible > 0.092 && legible < 0.46, 'missing toll office lettering at ' + view);
    }
  } else if (opt('items')) {
    await enter('/tools/guide.html', 'window.__guide');
    for (const id of opt('items').split(',')) {
      key(id);
      await page.eval(
        `__guide.select(__guide.items.find(it=>it.key===${JSON.stringify(id)})); Object.assign(__guide.view,{spin:false,yaw:${Number(opt('yaw', '0.48'))}${opt('dist') ? ',dist:' + Number(opt('dist')) : ''}})`,
      );
      await next(5);
      await capture(id, await page.eval('({...__guide.view})'));
    }
  } else {
    const views = opt('views')
      ? opt('views')
          .split('+')
          .map((v) => {
            const [id, ...args] = v.split(',');
            const [ch, ...pose] = args.map(Number);
            assert.ok(
              CHAPTERS[ch] && pose.length === 5 && pose.every(Number.isFinite),
              'Use --views=name,chapter,x,y,z,yaw,pitch+...',
            );
            return { id: key(id), ch, pose };
          })
      : [];
    const selection = new Set(opt('select')?.split(',').filter(Boolean));
    const filterById = selection.size > 0;
    const chapters = views.length
      ? [...new Set(views.map((v) => v.ch))]
      : numbers('chapters', CHAPTERS.map((c) => c.index).join(',')).filter(
          (ch) => !filterById || [...selection].some((k) => k.startsWith(CHAPTERS[ch].id + '-')),
        );
    if (!chapters.length) throw Error('No matching chapters');
    await enter(
      (args.includes('--classic') ? '/tools/classic.html?ch=' : '/tools/level.html?ch=') +
        chapters[0],
      'window.__level',
    );
    for (const ch of chapters) {
      if (ch !== chapters[0]) await page.eval('__level.load(' + ch + ')');
      await page.eval(
        '__level.set({ui:false,markers:false,torch:' + args.includes('--torch') + '})',
      );
      if (opt('orbit')) {
        await page.eval('__level.step(' + Number(opt('step')) + ')');
        for (const phase of numbers('orbit', '0.5')) {
          await page.eval(`__level.ride(${phase},${Number(opt('pitch', '-20'))})`);
          const pose = await page.eval(
            `({...__level.pose(),chapter:${ch},step:__level.stats().step,phase:${phase},fov:__level.camera.camera.fov,width:engine.graphicsDevice.width,height:engine.graphicsDevice.height})`,
          );
          await capture('orbit-' + Math.round(phase * 1000), pose);
        }
        continue;
      }
      if (views.length) {
        await page.eval('__level.shot(0,false)');
        if (opt('step')) await page.eval('__level.step(' + Number(opt('step')) + ')');
        for (const v of views.filter((v) => v.ch === ch)) {
          await page.eval(`__level.goto(...${JSON.stringify(v.pose)})`);
          const pose = await page.eval(
            `({...__level.pose(),chapter:${ch},step:__level.stats().step,fov:__level.camera.camera.fov,width:engine.graphicsDevice.width,height:engine.graphicsDevice.height})`,
          );
          if (opt('signals')) {
            for (const state of numbers('signals', '0,2,3')) {
              const target = await page.eval<Record<string, unknown>>(
                '__level.signal(' + state + ')',
              );
              await capture(v.id + '-signal-' + state, {
                ...(pose as Record<string, number>),
                ...target,
              });
            }
            continue;
          }
          if (opt('stroke')) {
            const range = numbers('stroke', '0,1');
            for (let k = 0; k < range.length; k++) {
              const position = range[k];
              const target = await page.eval<Record<string, number>>(
                '__level.control(' + position + ')',
              );
              await capture(v.id + '-' + k, {
                ...(pose as Record<string, number>),
                ...target,
                position,
              });
            }
            await page.eval('__level.control()');
            continue;
          }
          const timeline = opt('sequence') ? numbers('sequence', '0') : [];
          if (!timeline.length) await capture(v.id, pose);
          for (let i = 0; i < timeline.length; i++) {
            const time = timeline[i];
            await page.eval('__level.atTime(' + time + ')');
            await capture(v.id + '-' + i, { ...(pose as Record<string, number>), time });
          }
        }
        continue;
      }
      if (opt('portal')) {
        for (const id of numbers('portal', '0')) {
          await page.eval(`__level.portal(${id},${Number(opt('dist', '0'))})`);
          if (opt('pose'))
            await page.eval(`__level.goto(...${JSON.stringify(numbers('pose', ''))})`);
          for (const t of numbers('operate', '0')) {
            await page.eval(`__level.operate(${id},${t})`);
            const pose = await page.eval(
              `({...__level.pose(),door:${id},seconds:${t},fov:__level.camera.camera.fov,width:engine.graphicsDevice.width,height:engine.graphicsDevice.height})`,
            );
            await capture(CHAPTERS[ch].id + '-door-' + id + '-' + Math.round(1000 * t), pose);
          }
        }
        continue;
      }
      const all = await page.eval<{ index: number; name: string }[]>('__level.shots()');
      const indices = numbers('shots', all.map((s) => s.index).join(','));
      // LOD switches have hysteresis. A subset must visit the same preceding
      // camera positions as a full sweep, even when we do not read the pixels.
      const approach: number[] = [];
      const name = (i: number) => CHAPTERS[ch].id + '-' + i;
      const last = filterById
        ? indices.map((i) => selection.has(name(i))).lastIndexOf(true)
        : indices.length - 1;
      for (const i of indices.slice(0, last + 1)) {
        if (!all[i]) continue;
        approach.push(i);
        await page.eval(`__level.shot(${i},${args.includes('--high')})`);
        if (opt('pose')) await page.eval(`__level.goto(...${JSON.stringify(numbers('pose', ''))})`);
        if (filterById && !selection.delete(name(i))) continue;
        // The viewer waits for the PVS and submitted frames. Leave time
        // for the compositor to present the new camera before both reads.
        if (repeat) await next(3);
        const pose = await page.eval(
          `({...__level.pose(),step:__level.stats().step,fov:__level.camera.camera.fov,width:engine.graphicsDevice.width,height:engine.graphicsDevice.height})`,
        );
        await capture(name(i), pose, host, approach.slice());
      }
    }
    if (selection.size) throw Error('Unknown shots ' + [...selection].join(', '));
  }
} finally {
  await page.close();
  await viewer?.close();
  await current?.close();
  await bundled?.close();
  if (earlier) {
    process.removeListener('exit', earlier.dispose);
    earlier.dispose();
  }
}
