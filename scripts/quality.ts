// Verify the user-facing live selector, document continuity and cold loads in a real tab, without
// relying on the renderer's own debug state. Track only this game's socket.
import assert from 'node:assert/strict';
import type { CdpPage } from './cdp';

export type Report = {
  retained?: Awaited<ReturnType<CdpPage['heap']>>;
  quality: string;
  mode: string;
  modes: string[];
  modeLabels: string[];
  pause: [string, string];
  comfortControls: number;
  styles: number;
  visited: number;
  lost: boolean;
  activeCameras: number;
  status: string;
  movement: [string, boolean][];
  adaptive: boolean[];
  scene: [number, number];
  sockets: number;
  presentation: string;
  names: string[];
  values: string[];
  cap: number;
  w: number;
  h: number;
  ratio: number;
  antialias: boolean;
  worlds: number;
  sound: number;
  connected: boolean;
  snaps: number;
  js: number;
  vram: number;
  ms: number;
  loaded: string[];
  prohibited: string[];
  resources: number;
  entry: number;
  draft: string[];
  summary: string;
};
type Capture = (name: string, pose: Report, page: CdpPage) => Promise<void>;
const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));
export const qualityHooks = `
performance.setResourceTimingBufferSize(4096);
window.observer={visited:new Set(),contexts:new Set(),sound:0,connections:[],snaps:0,comfortControls:0};
// Hidden and detached controls count too. Check construction as well as
// presence in the document, including after a return to the original style.
for (const proto of [HTMLInputElement.prototype,HTMLSelectElement.prototype]){
  const d=Object.getOwnPropertyDescriptor(proto,'name');
  Object.defineProperty(proto,'name',{...d,set(v){
    if(v==='gfxmotion'||v==='gfxdim')observer.comfortControls++;
    d.set.call(this,v);
  }});
}
window.movement=()=>[...document.querySelectorAll('[name=gfxmotion]')].map(n=>[n.value,n.closest('.gfxbody').querySelector('[name=gfxdim]').checked]);
window.setMotion=(place,amount,dim)=>{
  const motion=document.querySelector('#'+place+'gfx [name=gfxmotion]');
  const box=document.querySelector('#'+place+'gfx [name=gfxdim]');
  motion.value=amount;
  motion.dispatchEvent(new Event('change'));
  if(box.checked!==dim)box.click();
  return movement();
};
const get=HTMLCanvasElement.prototype.getContext;
HTMLCanvasElement.prototype.getContext=function(type,...args){
  const c=get.call(this,type,...args);
  if(c&&type==='webgl2'&&this.id==='game')observer.contexts.add(c);
  return c;
};
const output=window.AudioContext;
window.AudioContext=class extends output{
 constructor(...args){super(...args);observer.sound++;}
};
const Socket=window.WebSocket;
window.WebSocket=class extends Socket{
 constructor(...args){
  super(...args);
  if(new URL(this.url).pathname==='/ws'){
    observer.connections.push(this);
    this.addEventListener('message',e=>{
      if(JSON.parse(e.data).t==='s')observer.snaps++;
    });
  }
 }
};
window.form=()=>['name','chapter','startat','difficulty','priv'].map(id=>{
 const e=document.getElementById(id);return e.type==='checkbox'?String(e.checked):e.value;
});
window.quality=place=>document.querySelector('#'+place+'gfx [name=gfxscale]');
window.mode=place=>document.querySelector('#'+place+'gfx [name=gfxmode]');
window.pick=(place,value)=>{
 const e=(value==='classic'||value==='realistic')?mode(place):quality(place);
 e.value=value;
 if(e.value!==value)throw Error('Quality unavailable '+value);
 e.dispatchEvent(new Event('change',{bubbles:true}));
};
window.bench=()=>{
 const select=quality('lobby'),e=observer,d=engine.graphicsDevice;
 const style=document.documentElement.dataset.presentation;
 const modules=performance.getEntriesByType('resource');
 const loaded=modules.map(o=>new URL(o.name).pathname);
 // Check module boundaries in development. Production's equivalent
 // check uses the bundle graph and the downloaded hashed filenames.
 const prohibited=loaded.filter(m=>style==='classic'?
  /\\/src\\/(realism\\/|sound\\/|audio\\.ts|chibi\\.ts|world\\.ts|gfx\\.ts|fx\\.ts|hud\\.ts)|\\/realistic\\.css|\\/assets\\/(?:prepare|prewarm)-/.test(m):/\\/src\\/classic\\//.test(m));
 e.visited.add(style);
 const options=[...select.options], styles=[...mode('lobby').options];
 return {
  styles:document.querySelectorAll('#presentation-style').length,
  visited:e.visited.size,
  lost:Array.from(e.contexts).some(gl=>gl.isContextLost()),
  activeCameras:engine.root.findComponents("camera").filter(c=>c.entity.enabled&&c.enabled&&c.entity.name==='camera').length,
  status:window.errors?.join(' | ')??'',
  mode:mode('lobby').value,modes:styles.map(o=>o.value),modeLabels:styles.map(o=>o.textContent),pause:[mode('pause').value,quality('pause').value],
  adaptive:[...document.querySelectorAll('input[name=gfxadaptive]')].map(i=>i.checked),
  scene:['width','height'].map(k=>engine.root.findByName('camera')?.camera?.renderTarget?.[k]??d[k]),
  comfortControls:observer.comfortControls,movement:movement(),presentation:style,quality:select.value,names:options.map(o=>o.textContent),values:options.map(o=>o.value),
  cap:d.maxPixelRatio,w:d.width,h:d.height,ratio:devicePixelRatio,antialias:(engine.root.findByName('camera')?.camera?.renderTarget?.samples??d.samples)>1,
  worlds:observer.contexts.size,sound:e.sound,snaps:e.snaps,sockets:e.connections.length,connected:e.connections.some(s=>s.readyState===1),
  js:performance.memory?.usedJSHeapSize,vram:d._vram.tex+d._vram.vb+d._vram.ib,ms:performance.now(),entry:performance.timeOrigin,
  loaded,prohibited,resources:modules.reduce((a,b)=>a+b.encodedBodySize,0),draft:form(),summary:document.querySelector('#pausegfx .gfxnote[role=status]').textContent
 };
};
`;

export async function waitForQuality(page: CdpPage, cond: string) {
  const end = Date.now() + 60000;
  while (Date.now() < end) {
    try {
      const done = await page.eval<boolean>(
        `!!(window.observer&&window.engine&&window.quality&&quality('lobby')?.options.length&&(${cond}))`,
      );
      if (done) return;
      const errors = await page.eval<string[]>('window.errors');
      assert(!errors?.length, errors?.join(' | '));
    } catch (e) {
      if (!/(context|navigated|page|object id)/i.test(String(e))) throw e;
    }
    await delay(90);
  }
  throw Error('Timeout ' + cond + ' ' + JSON.stringify(await page.eval('window.errors')));
}

export async function checkQuality(
  page: CdpPage,
  url: string,
  capture: Capture,
  mobile: boolean,
  lang: string,
  storage: string,
) {
  const results: Record<string, Report> = {};
  const place = mobile ? 'mobile' : 'desktop';
  if (mobile) await page.device(409, 862, 2.625, true);
  assert(['', 'blocked', 'full'].includes(storage));
  // Private contexts may throw even on window.localStorage access. A full
  // origin still has readable old settings while refusing writes.
  if (storage === 'blocked') {
    await page.init(`for(const key of ['localStorage','sessionStorage'])
        Object.defineProperty(window,key,{get(){throw new DOMException(key+' unavailable','SecurityError')}})`);
  } else if (storage === 'full') {
    await page.init(`{
      const put = Storage.prototype.setItem;
      Storage.prototype.setItem=function(k,v) {
        if(this===localStorage) throw new DOMException('full origin','QuotaExceededError');
        return put.call(this,k,v);
      };
    }`);
  }
  await page.init(qualityHooks);
  const target = url + '/?lang=' + lang;
  const wait = (cond: string) => waitForQuality(page, cond);
  const next = async (n = 4) =>
    page.eval(
      `(async()=>{for(let i=0;i<${n};i++)await new Promise(r=>engine.once('frameend',()=>r()))})()`,
    );
  let previous: Report | undefined;
  const record = async (name: string, mode: string, picture = false) => {
    await next();
    const info = await page.eval<Report>('bench()');
    results[name] = info;
    assert.equal(info.status, '', name);
    // A resource entry survives a live switch. Cold loads for both modes
    // must be disjoint. Thereafter keep exactly one active stylesheet.
    if (info.visited === 1) assert.deepEqual(info.prohibited, []);
    assert.equal(info.styles, 1, name);
    assert.equal(info.activeCameras, 1, name);
    assert(!info.lost, name);
    assert.equal(info.presentation, mode, name);
    assert.deepEqual(info.values, ['0.75', '1', '1.25', '2']);
    assert.deepEqual(info.modes, ['classic', 'realistic']);
    assert.deepEqual(info.pause, [info.mode, info.quality]);
    assert.equal(info.mode, mode);
    assert(info.values.includes(info.quality));
    if (info.presentation === mode) assert.equal(info.cap, Number(info.quality));
    assert.equal(info.worlds, 1);
    const sameDocument = previous?.entry === info.entry;
    const extra =
      info.presentation === 'realistic' &&
      (!sameDocument || previous?.presentation !== info.presentation);
    assert.equal(
      info.comfortControls,
      (sameDocument ? previous!.comfortControls : 0) + (extra ? 4 : 0),
      name,
    );
    previous = info;
    assert.equal(info.movement.length, info.presentation === 'classic' ? 0 : 2, name);
    assert.deepEqual(info.movement[0], info.movement[1]);
    assert.equal(info.adaptive.length, info.presentation === 'classic' ? 0 : 2);
    assert.equal(info.adaptive[0], info.adaptive[1]);
    if (!info.adaptive[0]) assert.deepEqual(info.scene, [info.w, info.h]);
    assert(info.sockets <= 1);
    assert(info.sound <= 1);
    console.log(
      name,
      info.presentation,
      [mode, info.quality],
      [info.w, info.h],
      info.loaded.length,
      info.vram,
      info.sound,
      info.snaps,
    );
    // Outside the rendering sample. Verify repeated profile transitions
    // after transient buffers and retired documents have been collected.
    if (!info.connected) info.retained = await page.heap(true);
    if (picture) await capture(place + '-' + name, info, page);
    return info;
  };
  const select = async (q: string, inRoom = false) => {
    await page.eval(`pick('${inRoom ? 'pause' : 'lobby'}','${q}')`);
    if (q === 'classic' || q === 'realistic')
      await wait(
        `document.documentElement.dataset.presentation==='${q}'&&mode('pause')?.value==='${q}'`,
      );
  };
  const transition = async (q: string, old: Report) => {
    await select(q);
    await next(8);
    assert.equal(await page.eval('performance.timeOrigin'), old.entry);
  };
  const open = () =>
    page.eval(`(()=>{
   const settings=document.getElementById('optionsbox');
   if(settings&&!settings.open)document.getElementById('options').click();
   const e=quality('lobby');e.closest('details').open=true;
   e.scrollIntoView({block:'center'});e.focus({preventScroll:true});
 })()`);
  await page.goto(target);
  await wait('true');
  await open();
  const initial = await record('default', 'classic', true);
  assert.equal(initial.presentation, 'classic');
  assert.equal(initial.cap, 2);
  assert.equal(initial.sound, 0);
  if (lang === 'en') {
    assert.deepEqual(
      initial.names.map((s) => s.split(':')[0]),
      ['Fastest', 'Fast', 'Balanced', 'Sharp'],
    );
    assert.deepEqual(initial.modeLabels, ['Classic', 'Realism']);
  } else assert.deepEqual(initial.modeLabels, ['經典', '寫實']);
  for (const q of ['0.75', '1', '1.25', '2', '1.25']) {
    await select(q);
    const r = await record('live-' + q, 'classic');
    assert.equal(r.cap, Number(q));
    assert.equal(r.entry, initial.entry);
  }
  await page.eval('setTimeout(()=>location.reload(),45)');
  await wait('performance.timeOrigin!==' + initial.entry);
  await open();
  const saved = await record('saved', 'classic');
  assert.equal(saved.quality, '1.25');
  assert.equal(saved.presentation, 'classic');
  const inTab = async () => {
    const temporary = await page.eval<boolean>(
      `quality('lobby').closest('details.gfxset').querySelector('.gfxres').textContent.includes('${lang === 'en' ? 'this tab' : '此分頁'}')`,
    );
    assert.equal(temporary, !!storage);
  };
  await inTab();

  const draft = await page.eval<string[]>(`(()=>{
   document.querySelector('#name').value='Night Watch';
   const i=document.querySelector('#chapter');i.value='1';i.dispatchEvent(new Event('change'));
   document.querySelector('#difficulty').selectedIndex=1;
   const cp=document.querySelector('#startat');cp.selectedIndex=cp.options.length-1;
   document.querySelector('#priv').checked=true;
   return form();
 })()`);
  await transition('realistic', saved);
  await open();
  const enhanced = await record('enhanced', 'realistic', true);
  assert.equal(enhanced.presentation, 'realistic');
  assert.equal(enhanced.cap, 2);
  assert.deepEqual(enhanced.adaptive, [false, false]);
  const entries = (r: Report) => r.loaded.filter((m) => m.startsWith('/assets/entry-')).sort();
  if (entries(initial).length || entries(enhanced).length) {
    // Inline CSS travels inside the requested JS entry. Both entries
    // should appear exactly once after we have visited both views.
    assert.equal(entries(initial).length, 1);
    assert.equal(entries(enhanced).length, 2);
    assert.equal(new Set(entries(enhanced)).size, 2);
    assert(entries(enhanced).includes(entries(initial)[0]));
    assert(entries(enhanced).every((name) => name.endsWith('.js')));
    assert(enhanced.loaded.some((m) => m.startsWith('/assets/prepare-worker-')));
  }
  await inTab();
  assert.deepEqual(enhanced.draft, draft);
  const reduced = [
    ['0.5', true],
    ['0.5', true],
  ];
  assert.deepEqual(await page.eval("setMotion('lobby','0.5',true)"), reduced);
  for (const q of ['1', '0.75', '1.25', '2', '1']) {
    await select(q);
    const live = await record('enhanced-' + q, 'realistic');
    assert.equal(live.cap, Number(q));
    assert.equal(live.entry, enhanced.entry);
  }
  await page.eval("document.querySelector('#lobbygfx [name=gfxadaptive]').click()");
  const adjusted = await record('adaptive', 'realistic', true);
  assert.deepEqual(adjusted.adaptive, [true, true]);
  assert.equal(adjusted.entry, enhanced.entry);
  await transition('classic', enhanced);
  await open();
  const back = await record('restored', 'classic', true);
  assert.equal(back.quality, '1.25', 'Classic cap preserved');
  await select('2');
  assert.equal((await record('sharp', 'classic')).cap, 2);
  assert.equal(back.presentation, 'classic');
  await inTab();
  assert.deepEqual(back.draft, draft);
  assert.deepEqual(entries(back), entries(enhanced));
  await transition('realistic', back);
  const again = await record('again', 'realistic');
  assert.equal(again.presentation, 'realistic');
  assert.equal(again.quality, '1', 'Realism cap preserved');
  assert.deepEqual(again.adaptive, [true, true], 'Realism pacing preserved');
  assert.deepEqual(again.movement, reduced);
  assert.deepEqual(await page.eval("setMotion('pause','0',false)"), [
    ['0', false],
    ['0', false],
  ]);
  assert.deepEqual(await page.eval("setMotion('lobby','1',false)"), [
    ['1', false],
    ['1', false],
  ]);
  await inTab();
  assert.deepEqual(again.draft, draft);
  // End a disposable test session separately from the graphics change.
  // Only this explicit navigation checks persistence across page loads.
  async function leave(old: Report, label: string) {
    await page.eval("observer.connections.at(-1).close(1000,'end private test')");
    await wait("!document.getElementById('lobby').hidden&&!bench().connected");
    const left = await record(label + '-left', old.presentation);
    assert.equal(left.sockets, 1);
    assert.equal(left.entry, old.entry);
    await page.eval('setTimeout(()=>location.reload(),45)');
    await wait('performance.timeOrigin!==' + old.entry);
    const fresh = await record(label + '-new', old.presentation);
    assert.equal(fresh.sockets, 0);
    assert.equal(fresh.sound, 0);
    assert.equal(fresh.visited, 1);
    assert.equal(fresh.quality, old.quality);
    const names = entries(fresh);
    if (names.length) {
      assert.equal(names.length, 1);
      assert(entries(enhanced).includes(names[0]));
      assert.equal(names[0] === entries(initial)[0], old.presentation === 'classic');
    }
  }
  async function enter(preset: string, request: string, label: string) {
    await page.eval(
      "document.querySelector('#optionsbox[open]')?.close();document.querySelector('#priv').checked=true",
    );
    await page.click('#play');
    await wait('observer.snaps>8');
    await page.eval('document.exitPointerLock()');
    await next(10);
    if (await page.eval("document.getElementById('pause').hidden")) {
      await page.key('Escape', true);
      await page.key('Escape', false);
    }
    await wait("!document.getElementById('pause').hidden");
    const room = await record(label + '-room', preset);
    assert.equal(room.sound, 1);
    assert(room.connected);
    if (preset === 'realistic') {
      await page.eval("document.querySelector('#pausegfx [name=gfxadaptive]').click()");
      await wait('observer.snaps>' + (room.snaps + 3));
      const fixed = await record(label + '-fixed', preset);
      assert.deepEqual(fixed.adaptive, [false, false]);
      assert.equal(fixed.entry, room.entry);
      assert(fixed.connected);
    }
    await select(request, true);
    const cap = request === 'classic' ? '0.75' : '1.25';
    await select(cap, true);
    await wait('observer.snaps>' + (room.snaps + 8));
    const live = await record(label + '-live', request, true);
    assert.equal(live.quality, cap);
    assert.equal(live.cap, Number(cap));
    assert.equal(live.entry, room.entry);
    assert.equal(live.sockets, 1);
    assert.equal(live.sound, 1);
    assert(live.connected);
    assert(!live.summary);
    assert(await page.eval("document.querySelector('#pausegfx .gfxnote[role=status]').hidden"));
    assert(await page.eval("!document.querySelector('#pause').hidden"));
    await select(preset, true);
    await wait('observer.snaps>' + (live.snaps + 3));
    const back = await record(label + '-back', preset);
    assert.equal(back.entry, room.entry);
    assert.equal(back.quality, room.quality);
    assert(back.connected);
    await select(request, true);
    await wait('observer.snaps>' + (back.snaps + 5));
    const changed = await record(label + '-result', request);
    assert.equal(changed.cap, Number(cap));
    assert.equal(changed.sound, 1);
    assert.equal(changed.entry, room.entry);
    assert(changed.connected);
    assert.equal(changed.sockets, 1);
    await leave(changed, label);
  }
  await enter('realistic', 'classic', 'to-fastest');
  await enter('classic', 'realistic', 'to-realistic');
  // A switch on the submit frame must not race the CONNECTING socket.
  // Only close this test client after checking it has stayed in the room.
  async function queued(preset: string, request: string, label: string, joining: boolean) {
    const before = await record(label + '-lobby', preset);
    await page.eval(`(()=>{
     document.querySelector('#priv').checked=true;
     if(${joining})document.querySelector('#create').addEventListener('submit',()=>{
        window.atRequest=observer.connections.at(-1)?.readyState;
        pick('lobby','${request}');
     },{once:true});
    })()`);
    await page.click('#play');
    await wait('observer.snaps>10');
    if (joining) assert.equal(await page.eval('window.atRequest'), 0);
    else {
      for (const q of ['0.75', '1', '1.25', '2']) {
        await select(q, true);
        const r = await record(label + '-playing-' + q, preset);
        assert.equal(r.cap, Number(q));
        assert.equal(r.entry, before.entry);
        assert(r.connected);
      }
      await select(request, true);
    }
    await wait(`document.documentElement.dataset.presentation==='${request}'`);
    const active = await record(label + '-active', request);
    assert.equal(active.entry, before.entry);
    assert.equal(active.sound, 1);
    assert(active.connected);
    assert.equal(active.sockets, 1);
    await wait('observer.snaps>' + (active.snaps + 10));
    const result = await record(label + '-applied', request);
    assert.equal(result.entry, before.entry);
    assert(result.connected);
    assert.equal(result.sockets, 1);
    assert.equal(result.sound, 1);
    assert.deepEqual(entries(result), entries(enhanced));
    await leave(result, label);
  }
  await queued('realistic', 'classic', 'joining', true);
  await queued('classic', 'realistic', 'playing', false);
  const other = lang === 'en' ? 'zh-hant' : 'en';
  const prior = results['playing-new'];
  await page.eval(`setTimeout(()=>{
    const field=document.getElementById('lang');
    field.value='${other}';
    field.dispatchEvent(new Event('change'));
  },32)`);
  await wait('performance.timeOrigin!==' + prior.entry);
  const translated = await record('language', 'realistic');
  assert.equal(translated.sockets, 0);
  assert.equal(translated.presentation, 'realistic');
  assert.equal(await page.eval("document.getElementById('lang').value"), other);
  assert.deepEqual(
    translated.modeLabels,
    other === 'en' ? ['Classic', 'Realism'] : ['經典', '寫實'],
  );
  // Room invitations should never contain another player's graphics preference.
  assert(
    !/presentation|realistic|chibiDisplay|scale=/.test(await page.eval<string>('location.href')),
  );
  return results;
}
