// Title and front-end captures. Drive the same selectors in the browser,
// including real form events and user activation for clicks and focus.
import type { CdpPage } from './cdp';

type Shot = (key: string, detail: unknown) => Promise<void>;
export async function front(
  page: CdpPage,
  url: string,
  mode: string,
  chapters: number[],
  query: string,
  capture: Shot,
) {
  const next = (n = 1) =>
    page.eval(
      `new Promise(done=>{let n=${n};const f=()=>--n>0?engine.once('frameend',f):done(true);engine.once('frameend',f)})`,
    );
  const lobby = async (params: string) => {
    await page.goto(url + '/?ch=' + chapters[0] + '&' + params);
    await page.eval(`(async()=>{for(let i=0;i<900;i++){
    if(window.errors?.length)throw Error(errors.join(' '));
    if(window.engine&&document.querySelector('[name=gfxscale]'))return;
    await new Promise(r=>setTimeout(r,50));
  }throw Error('No front end')})()`);
  };
  const ordinary = new URLSearchParams(query);
  const debugConsole = mode === 'console' && ordinary.has('debug');
  if (debugConsole) {
    // Verify the release gate before opening a fresh debug lobby. No
    // session has been joined at this point.
    ordinary.delete('debug');
    await lobby(ordinary.toString());
    await next(4);
    if (!(await page.eval("document.getElementById('testroom').hidden")))
      throw Error('Testing Room exposed in a public release lobby');
  }
  await lobby(query);
  if (mode === 'clean')
    await page.eval("document.getElementById('lobby').style.visibility='hidden'");
  await next(18);
  const pose = () =>
    page.eval(`(()=>{
    const pos=engine.root.findByName('camera').getPosition();
    return {xyz:[pos.x,pos.y,pos.z],locale:document.documentElement.lang,actors:engine.root.find(n=>n.name.startsWith('Title ')).length,
      focus:document.activeElement.id,lock:document.pointerLockElement?.id,quality:document.querySelector('[name=gfxscale]').value,mode:document.querySelector('[name=gfxmode]').value}
  })()`);
  for (const [i, ch] of chapters.entries()) {
    if (i)
      await page.eval(
        `(()=>{const e=document.getElementById('chapter');e.value='${ch}';e.dispatchEvent(new Event('change'))})()`,
      );
    await next(i ? 25 : 4);
    await capture('title-' + ch, await pose());
  }

  if (mode !== 'panels' && mode !== 'practice' && mode !== 'console') return;
  const click = async (selector: string) => {
    await page.click(selector);
    await next(4);
  };
  if (mode === 'practice' || mode === 'console') {
    await page.focus();
    await page.eval(
      `(()=>{const stats=document.querySelector('[name=gfxstats]');if(stats.checked)stats.click()})()`,
    );
    const waitFor = async (key: string) =>
      page.eval(`(async()=>{for(let i=0;i<600;i++){
       if(errors.length)throw Error(errors.join(' '));
       if(document.querySelector('${key}'))return true;
       await new Promise(r=>setTimeout(r,50));
     }throw Error('Missing ${key}')})()`);
    const resume = async () => {
      await next(16);
      if (!(await page.eval("document.getElementById('pause').hidden"))) {
        await click('#resume');
        await next(16);
      }
      await page.eval(`(()=>{
      if(!document.getElementById('pause').hidden)throw Error('Could not resume');
      if(${debugConsole}){
        if(document.pointerLockElement)throw Error('Unexpected pointer lock in debug');
      }else if(!document.body.classList.contains('touch')&&document.pointerLockElement?.id!=='game')throw Error('No pointer lock');
    })()`);
    };
    if (mode === 'practice') {
      await click('#range');
      await waitFor('#rangepanel:not([hidden]) [data-stat=score]');
      await resume();
      await capture('range', await pose());
      if (await page.eval("document.body.classList.contains('touch')")) {
        const p = await page.eval<{ x: number; y: number }>(
          `(()=>{const b=document.getElementById('tfire').getBoundingClientRect();return {x:b.x+b.width*.5,y:b.y+b.height*.5}})()`,
        );
        await page.touch('touchStart', [p]);
        await next(28);
        await page.touch('touchEnd');
      } else {
        const [x, y] = await page.eval<number[]>('[innerWidth*.5,innerHeight*.5]');
        await page.press(x, y, true);
        await next(18);
        await page.press(x, y, false);
      }
      await next(90);
      await capture('result', await pose());
      await page.eval('document.exitPointerLock()');
      await next(10);
      if (await page.eval("document.getElementById('pause').hidden")) {
        if (await page.eval("document.body.classList.contains('touch')")) await click('#tpause');
        else {
          await page.key('Escape', true);
          await page.key('Escape', false);
        }
      }
      await waitFor('#pause:not([hidden]) #practice:not([hidden]) [data-stat=score]');
      await page.eval(`(()=>{
      const stats=s=>document.querySelector(s+' [data-stat=score]').textContent;
      if(stats('#practice')!==stats('#rangepanel')||stats('#practice').includes('0/0'))throw Error('Practice breakdown differs '+stats('#practice'));
    })()`);
      await click('#practice summary');
      await next(8);
      await capture('practice', await pose());
      await click('#leaverange');
      await next(20);
    }
    await waitFor('#testroom:not([hidden])');
    await click('#testroom');
    await waitFor('#testpanel:not([hidden])');
    await resume();
    await capture('room', await pose());
    await page.eval(`(()=>{
      if(document.querySelector('#banner.on'))throw Error('Stale banner');
    })()`);
    const collapsible = await page.eval<boolean>('!!document.querySelector("#console-toggle")');
    if (await page.eval('!!document.pointerLockElement')) {
      await page.key('Slash', true);
      await page.key('Slash', false);
      await next(12);
      await waitFor('#testpanel:not(.minimized) input:focus');
      await page.eval(
        "if(!document.getElementById('pause').hidden)throw Error('Console behind pause')",
      );
    } else if (collapsible) await click('#console-toggle');
    await click('#testpanel [data-act=god]');
    await waitFor('#testpanel [data-act=god].on');
    await capture('console', await pose());
    if (collapsible) await click('#console-toggle');
    await page.key('Slash', true);
    await page.key('Slash', false);
    await next(8);
    await waitFor('#testpanel:not(.minimized) input:focus');
    await capture('command', await pose());
    await page.eval(`(()=>{
      const field=document.querySelector('#testpanel input');
      if(field.value!=='/' || document.pointerLockElement || !document.getElementById('pause').hidden)
        throw Error('Command input captured by game or pause');
    })()`);
    await page.key('Escape', true);
    await page.key('Escape', false);
    await next(8);
    await page.eval(
      "if (document.querySelector('#testpanel input:focus')) throw Error('Command input did not release focus')",
    );
    return;
  }
  const expose = async (name: string, folder?: string) => {
    await page.eval(`(()=>{
      const box=document.getElementById('optionsbox');
      for(const fold of box.querySelectorAll('details'))fold.open=fold.id===${JSON.stringify(folder ?? '')};
      box.scrollTop=0;
    })()`);
    await next(17);
    await capture(name, await pose());
  };
  await click('.destination button:last-child');
  await next(12);
  await capture('following', await pose());
  await click('.destination button:first-of-type');
  await next(8);
  await page.eval(`(()=>{
    if(document.getElementById('chapter').value!=='${chapters.at(-1)}')throw Error('wrong chapter');
    if(!document.getElementById('startat').options.length)throw Error('missing checkpoints');
    const name=document.getElementById('name');
    name.value='Night Watch';
    document.getElementById('priv').checked=true;
  })()`);
  for (const [id, image] of [
    ['browse', 'rooms'],
    ['guide', 'controls'],
    ['options', 'graphics'],
  ]) {
    await click('#' + id);
    await next(16);
    await page.eval(`(()=>{
      const panel=document.getElementById('${id}box');
      if('${id}'==='guide'&&document.documentElement.lang.toLowerCase()==='zh-hant'&&
        /throwables|shoot|revive|mouse/i.test(panel.textContent))throw Error('controls not translated');
      if(!panel.open||!panel.contains(document.activeElement)) throw Error('focus has escaped ${id}');
    })()`);
    if (id === 'options') {
      await expose(image);
      // Virtual standard pad in the actual DOM. Open, move off Realistic
      // and cancel without changing the selection or reloading the document.
      await page.eval(`(()=>{
        const buttons=Array.from({length:16},()=>({pressed:false}));
        const pad={mapping:'standard',connected:true,buttons,axes:[0,0]};
        window.padPress=i=>buttons.forEach((b,k)=>b.pressed=i===k);
        Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[pad]});
        window.dispatchEvent(new Event('gamepadconnected'));
        document.querySelector('#lobbygfx [name=gfxmode]').focus();
      })()`);
      for (const key of [0, -1, 12, -1]) {
        await page.eval('padPress(' + key + ')');
        await next(3);
      }
      await page.eval(`(()=>{
        if(!document.querySelector('.pad-choices[open]')||!document.activeElement.closest('.pad-choices')||
          document.activeElement.getAttribute('aria-pressed')!=='false')throw Error('pad navigation');
      })()`);
      await next(12);
      await capture('pad', await pose());
      await page.eval('padPress(1)');
      await next(3);
      await page.eval(`(()=>{
        if(document.querySelector('.pad-choices[open]')||document.querySelector('#lobbygfx [name=gfxmode]').value!=='realistic')throw Error('pad cancel');
        padPress(-1);delete navigator.getGamepads;
      })()`);
      await expose('mixer', 'lobbymix');
      await expose('reading', 'lobbyread');
      await page.eval(`(()=>{
        for(const [id,value] of [['lobbymix',61],['lobbyread',126]]){
          const control=document.querySelector('#'+id+' [type=range]');
          control.value=value;control.dispatchEvent(new Event('input',{bubbles:true}));
        }
        document.querySelector('#lobbyread [type=checkbox]').click();
        if(document.querySelector('#pausemix input').value!=='61'||document.querySelector('#pauseread input').value!=='126'||!document.querySelector('#pauseread input[type=checkbox]').checked)throw Error('settings not mirrored');
      })()`);
      await next(5);
      await capture('contrast', await pose());
    } else await capture(image, await pose());
    await click('#' + id + 'box header button');
  }
  // Activate the actual offline practice button. The real room path is
  // exercised separately by the mixed-mode and selector tests.
  await click('#range');
  await next(34);
  await page.eval(`(()=>{
    if(engine.root.find(n=>n.name.startsWith('Title ')).length)throw Error('title actors retained');
    if(!document.getElementById('lobby').hidden)throw Error('failed to enter practice');
  })()`);
  await page.eval('document.exitPointerLock()');
  await next(8);
  if (await page.eval("document.getElementById('pause').hidden")) {
    if (await page.eval("document.body.classList.contains('touch')")) await click('#tpause');
    else {
      await page.key('Escape', true);
      await page.key('Escape', false);
    }
  }
  await next(21);
  await page.eval("if(document.getElementById('pause').hidden)throw Error('pause unavailable')");
  await capture('pause', await pose());
  await click('#leaverange');
  await next(22);
  await page.eval(`(()=>{
    if(engine.root.find(n=>n.name.startsWith('Title ')).length!==4)throw Error('title actor count');
  })()`);
  await capture('return', await pose());
}
