// npm run check:graphics -- <run-name> [--software] [--game-only] [--realistic]
// Requires the local dev server. The model travels through a temporary GLB. Review files go under docs/reviews.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeGrain } from '../client/src/realism/grain';
import { surfaceAtlas } from '../client/src/surfaces';
import { F } from '../shared/level';
import { launchChromium } from './cdp';
import { board, replay } from './graphics-review';

const args = process.argv.slice(2);
const run =
  args.find((arg) => !arg.startsWith('-')) ?? new Date().toISOString().replaceAll(/[:.]/g, '-');
if (!/^[\w-]+$/.test(run)) throw new Error('Use a short run name with letters, numbers or dashes');
const compare = args.find((arg) => arg.startsWith('--compare='))?.slice(10);
if (compare && (!/^[\w-]+$/.test(compare) || compare === run))
  throw Error('Use a separate baseline name');
const out = join('docs/reviews/graphics', run);
mkdirSync(out, { recursive: true });
const url = 'http://127.0.0.1:' + (process.env.PORT || '3000');

// Two identical roads, with a wall only on the lower one. A low sun on
// the right should cast left and stop at the edge of the atlas slice.
function checkSurfaces() {
  assert.deepEqual(makeGrain(), makeGrain(), 'Material generation changed between runs');
  const stack = {
    levels: 2,
    WH: 4,
    look: new Uint8Array(8).fill(F.ASPHALT),
    wall: new Uint8Array(8),
    base: new Float32Array(8),
    top: new Float32Array(8),
  };
  stack.wall[2] = 1;
  stack.look[2] = F.NONE;
  stack.top[2] = 5;
  const bake = (rain: boolean) => surfaceAtlas(4, 1, 4, stack, [], [], [1, 1, 0], rain);
  const wet = bake(true);
  assert.ok(wet[0] > 0 && wet[24] === 0, 'Shadow direction');
  assert.ok(wet[1] > bake(false)[1], 'Rain should increase asphalt polish');
  assert.ok(wet[32] === 0 && wet[33] === wet[1], 'Shadow leaked onto the next storey');
  stack.look[0] = F.INTERIOR;
  assert.equal(bake(true)[0], 0, 'Direct sun leaked indoors');
}

function build() {
  const work = mkdtempSync(join(tmpdir(), 'courier-'));
  try {
    const path = join(work, 'courier.glb');
    execFileSync(
      'blender',
      [
        '--background',
        '--factory-startup',
        '--python-exit-code',
        '1',
        '--python',
        'scripts/build-courier.py',
        '--',
        path,
      ],
      { stdio: 'inherit' },
    );
    const bytes = readFileSync(path);
    const gltf = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));
    const joints = gltf.skins[0].joints.map((index: number) => gltf.nodes[index].name);
    console.log({ joints, clip: gltf.animations[0].name, maps: gltf.images.length });
    return bytes;
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

checkSurfaces();
const bytes = args.includes('--game-only') ? null : build();
console.log('Launching Chromium');
const page = await launchChromium(1152, 648, !args.includes('--software'));
const realistic = args.includes('--realistic');
const mode = realistic ? 'realistic' : 'classic';
const report: Record<string, unknown> = { date: new Date().toISOString(), presentation: mode };
function save(name: string, result: unknown) {
  report[name] = result;
  writeFileSync(join(out, 'results.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(name, result);
}
async function capture(name: string) {
  const png = await page.screenshot();
  writeFileSync(join(out, name + '.png'), png);
  return createHash('sha256').update(png).digest('hex');
}
async function enter(path: string, ready: string) {
  console.log('Checking', path);
  await page.goto(url + path);
  await page.eval(`(async () => {
    for (let i=0; i<600; i++) {
      if (window.engine && (${ready})) return;
      await new Promise(r=>setTimeout(r,50));
    }
    throw new Error('Startup timeout: '+location.href+' '+window.failures);
  })()`);
}

// Measure consecutive presented-loop intervals after warmup. CPU submission time
// and draw counts come from the engine. Joint rotation is sampled during playback.
const measure = () =>
  page.eval(`new Promise((resolve,reject) => {
  const timer = setTimeout(()=>reject(Error('Frame sampling stalled')),90000);
  const device = engine.graphicsDevice;
  const gl = device.canvas.getContext('webgl2');
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const skin = engine.root.findByName('Courier')?.render?.meshInstances[0].skinInstance;
  const joints = ['Wave','Head'].map(name=>skin?.bones.find(b=>b.name===name)).filter(Boolean);
  let last = 0, frames = -20;
  const profiler = device.gpuProfiler;
  const wasEnabled = profiler?.enabled;
  if(profiler) profiler.enabled = true;
  const times=[], calls=[], cpu=[], gpu=[], poses=joints.map(()=>[]);
  function sample() {
    const now = performance.now();
    if (frames++ >= 0) {
      times.push(now-last);
      calls.push(engine.stats.drawCalls.total);
      cpu.push(engine.stats.frame.renderTime);
      if(Number.isFinite(profiler?.frameTime)) gpu.push(profiler.frameTime);
      joints.forEach((b,i)=>poses[i].push(b.getLocalRotation().clone()));
    }
    last=now;
    if (times.length < 120) return;
    engine.off('frameend',sample);
    clearTimeout(timer);
    if(profiler) profiler.enabled = wasEnabled;
    const avg = a=>a.reduce((x,y)=>x+y,0)/a.length;
    const round = x=>Math.round(x*100)/100;
    const ranges = poses.map(rotations=>round(Math.max(...rotations.map(r=>
      2*Math.acos(Math.min(1,Math.abs(r.dot(rotations[0]))))*180/Math.PI))));
    if (skin && (ranges.length!==2 || !ranges.every(x=>x>1))) return reject(Error('Frozen joint: '+ranges));
    const linked = programs.filter(p=>gl.isProgram(p));
    if (!linked.length) return reject(Error('No WebGL programs'));
    for (const program of linked) {
      if (!gl.getProgramParameter(program,gl.LINK_STATUS)) return reject(Error(gl.getProgramInfoLog(program)));
    }
    if (failures.length || gl.isContextLost() || !(avg(calls)>0)) return reject(Error('Bad frame: '+failures));
    resolve({
      linkedPrograms:linked.length,
      browser:navigator.userAgent, engine:engineInfo.version,
      renderer:ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
      size:[device.width,device.height], frames:times.length,
      gpuMs:gpu.length ? round(avg(gpu)) : null, fps:round(1000/avg(times)), meanMs:round(avg(times)),
      p95Ms:round(times.sort((a,b)=>a-b)[113]), meanDraws:round(avg(calls)), renderCpuMs:round(avg(cpu)),
      jointDegrees:skin ? Object.fromEntries(joints.map((b,i)=>[b.name,ranges[i]])) : undefined,
    });
  }
  engine.on('frameend',sample);
})`);

try {
  await page.init(`
    if (location.pathname==='/') localStorage.setItem('chibi.presentation','${mode}');
    window.failures = [];
    // Check link status after timing so the query never stalls the measured frames.
    window.programs = [];
    const proto = WebGL2RenderingContext.prototype, link = proto.linkProgram;
    proto.linkProgram = function(program) {
      link.call(this,program);
      programs.push(program);
    };
    const logError=console.error;
    console.error=(...args)=>{failures.push(String(args[0])); logError(...args)};
    addEventListener('error',e=>failures.push(e.message));
    addEventListener('unhandledrejection',e=>failures.push(String(e.reason)));
    const key = Symbol.for('playcanvas.inspector'), prev = window[key];
    window[key] = {
      register(app,info) {
        if (['/tools/guide.html','/tools/level.html','/tools/classic.html'].includes(location.pathname)) app.timeScale=0;
        window.engine=app; window.engineInfo=info; prev?.register?.(app,info)
      },
      unregister(app) {prev?.unregister?.(app)}
    };
  `);
  if (bytes) {
    await enter('/tools/courier.html', 'window.preview');
    console.log('Loading GLB into PlayCanvas');
    const asset = await page.eval(
      `preview(new Blob([Uint8Array.fromBase64('${bytes.toString('base64')}')]))`,
    );
    console.log('Sampling animation');
    const perf = (await measure()) as { jointDegrees?: unknown };
    if (!perf.jointDegrees) throw new Error('No skinned Courier in scene');
    const poses = [];
    for (const [i, seconds] of [0, 0.25, 0.5].entries()) {
      await page.eval(`new Promise(resolve=>{
        document.querySelector('nav').hidden=true;
        engine.timeScale=0;
        engine.root.findComponent('anim').baseLayer.activeStateCurrentTime=${seconds};
        engine.once('frameend',()=>engine.once('frameend',()=>resolve(true)));
      })`);
      poses.push(await capture('courier-' + i));
    }
    if (new Set(poses).size !== poses.length) throw new Error('Repeated pose');
    save('courier', { asset, ...perf, bytes: bytes.length, poses });
    await replay(out, bytes);
    console.log('Checking the standalone replay');
    // Load the saved replay in a fresh document. No Vite requests or input file.
    await page.goto(pathToFileURL(resolve(out, 'courier.html')).href);
    await page.eval(`(async()=>{
      if (!window.replay) throw new Error('No offline replay');
      const model=await window.replay;
      if (model.clip!=='Hello') throw new Error('Replay clip missing');
      await new Promise(r=>engine.once('frameend',()=>r(true)));
      const pause=document.querySelector('button');
      pause.click();
      if(engine.timeScale!==0) throw new Error('Pause failed');
      pause.click();
      if(engine.timeScale!==1) throw new Error('Play failed');
    })()`);
  }

  await enter('/?debug&ch=0', 'window.__game');
  await page.eval(
    "document.getElementById('priv').checked=true; document.getElementById('play').click()",
  );
  await page.eval(`(async()=>{
    for(let i=0; i<300; i++) {
      if (__game.state().inGame) { __game.cheat({god:true,calm:true}); return; }
      await new Promise(r=>setTimeout(r,50));
    }
    throw Error('Could not enter a private room');
  })()`);
  assert.equal(await page.eval('__game.presentation'), mode);
  save('game', await measure());
  await capture('game');

  await enter('/tools/guide.html' + (realistic ? '' : '?classic'), 'window.__guide');
  await page.eval(`engine.timeScale=0;
    let seed=6259;
    Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    __guide.select(__guide.items.find(it=>it.z===0));
    Object.assign(__guide.view,{spin:false,dist:3.25,yaw:0.48});
  `);
  save('character', await measure());
  await capture('character');

  await enter(realistic ? '/tools/level.html?ch=0' : '/tools/classic.html?ch=0', 'window.__level');
  await page.eval('engine.timeScale=0; __level.set({ui:false,markers:false,torch:false})');
  for (const [chapter, index] of [
    [0, 1],
    [0, 2],
    [0, 3],
    [0, 4],
    [4, 1],
    [4, 3],
    [4, 6],
  ]) {
    if (index === 1 && chapter !== 0) await page.eval(`__level.load(${chapter})`);
    const key = 'ch' + chapter + '-shot' + index;
    const pose = await page.eval(`__level.shot(${index},false).then(()=>__level.pose())`);
    const sample = await measure();
    const first = await capture(key);
    const second = await page.screenshot();
    assert.equal(
      first,
      createHash('sha256').update(second).digest('hex'),
      'unstable camera ' + key,
    );
    save(key, {
      pose,
      sample,
      repeatIdentical: first === createHash('sha256').update(second).digest('hex'),
    });
  }
  board(out, compare, !!bytes);
  await page.goto(pathToFileURL(resolve(out, 'index.html')).href);
  await page.eval(`Promise.all([...document.images].map(img=>img.decode())).then(()=>true)`);
  await capture('review');
  console.log('Graphics review', resolve(out, 'index.html'));
} finally {
  await page.close();
}
