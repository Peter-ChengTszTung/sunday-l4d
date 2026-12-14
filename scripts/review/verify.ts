// Probe the file:// artifact exactly as it opens after extraction.
import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { launchChromium } from '../cdp';
import { modes, commands } from './plan';

export async function verifyBook(path: string) {
  const page = await launchChromium(1440, 888, false);
  const root = resolve(path, '../reader-check');
  mkdirSync(root, { recursive: true });
  const wait = (test: string) =>
    page.eval(`(async()=>{
    const until=Date.now()+10000;
    while(Date.now()<until){
      if(window.faults.length)throw Error(window.faults.join(' '));
      if(${test})return;
      await new Promise(r=>setTimeout(r,40));
    }throw Error('Timeout '+${JSON.stringify(test)});
  })()`);
  const snap = async (name: string) => {
    await page.eval(
      'document.fonts.ready.then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))))',
    );
    assert(
      await page.eval(`(()=>{
      if(stage.hidden || !stage.clientWidth) return true;
      const view=stage.getBoundingClientRect(), image=frame.getBoundingClientRect();
      const aspect=card.width/card.height;
      return image.width>0 && image.height>0 &&
        Math.abs(image.width-Math.min(view.width,view.height*aspect)) < 1 &&
        Math.abs(image.height-Math.min(view.height,view.width/aspect)) < 1;
    })()`),
      'Frame fit at ' + name,
    );
    writeFileSync(resolve(root, name + '.png'), await page.screenshot());
  };
  const jump = async (key: string) => {
    await page.eval('location.hash=' + JSON.stringify(key));
    await wait(`location.hash==='#${key}' && card.key==='${key}'`);
  };
  const haveImage =
    "!stage.hidden && document.getElementById('base').naturalWidth > 0 && document.getElementById('base').complete";
  try {
    await page.init(`window.faults=[];
      addEventListener('error',e=>faults.push(e.message||e.target?.src||'asset failed'),true);
      addEventListener('unhandledrejection',e=>faults.push(e.reason?.message||String(e.reason)))`);
    await page.goto(pathToFileURL(resolve(path)).href);
    await wait("document.querySelector('nav a') && " + haveImage);
    await snap('campaign');
    assert.equal(
      await page.eval(
        'new Set(cards.map(c=>c.key)).size===cards.length && cards.filter(c=>c.section==="Campaign").length===206',
      ),
      true,
    );
    // A direct link on a page we never visit must still work after
    // extraction. Inspect both the rendered report and the full card list.
    const targets = await page.eval<{ missing: string[]; media: string[] }>(`(()=>{
      const links = new Set([...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href')));
      for(const c of cards){
        for(const item of [...c.images,...c.evidence,...(c.video?.sources??[]),...(c.audio??[])])
          links.add(item.path);
        for(const m of c.video?.moments??[])links.add(m.link);
      }
      const missing=[], media=[];
      for(const target of links){
        if(target.startsWith('#')){
          const key=target.slice(1);
          if(!byKey.has(key)&&!document.getElementById(key))missing.push(target);
        }else media.push(target);
      }
      return {missing,media};
    })()`);
    assert.deepEqual(targets.missing, []);
    assert.equal(
      await page.eval(`(()=>{
      const selector=document.getElementById('trial-case');
      if(!selector)return true;
      const original=selector.value;
      for(const opt of selector.options){
        selector.value=opt.value;
        selector.dispatchEvent(new Event('change'));
        const visible=document.querySelectorAll('#trial-results [data-trial]:not([hidden])');
        if(visible.length!==1||visible[0].dataset.trial!==opt.value||
          !visible[0].querySelector('tbody td'))return false;
      }
      selector.value=original;
      selector.dispatchEvent(new Event('change'));
      return !!original;
    })()`),
      true,
    );
    for (const item of targets.media) {
      assert(/^[\w-]+(?:\/[\w-]+)*\.\w+$/.test(item), item);
      const file = statSync(resolve(path, '..', item));
      assert(file.isFile() && file.size > 0, item);
    }
    console.log('Review links verified,', targets.media.length, 'distinct destinations on disk');
    await page.click('#next');
    await wait("card.key==='ch1-1'");
    await page.eval(
      "first.value=1;first.dispatchEvent(new Event('change'));range.value=24;range.dispatchEvent(new Event('input'))",
    );
    await wait(
      'image("over").src.includes("/classic-final/") && frame.style.getPropertyValue("--pos")==="24%"',
    );
    await page.click('#wide');
    await wait('document.body.classList.contains("expand")');
    await page.click('#wide');
    for (const id of [
      'ch6b-10',
      'survivors-2',
      'portraits-2',
      'foe-0',
      'z-walker',
      'kit-rifle',
      'fp-rifle',
      'w-rifle',
      'form-park-proscenium',
      'ui-title-0',
      'ui-full',
      'weighbridge-contact',
    ]) {
      await jump(id);
      await wait(haveImage);
      await snap(id);
    }
    if (await page.eval("byKey.has('opening-game')")) {
      await jump('opening-game');
      await wait(haveImage);
      await page.click('#pair button:last-child');
      await wait(
        "image('base').src.includes('realism-final/game.png') && image('base').naturalWidth===1152",
      );
      await snap('opening-game');
    }
    await page.device(1152, 648, 1);
    await jump('ui-full');
    await wait(haveImage);
    await page.click('#pair button:last-child');
    await wait('image("base").src.includes("dispatch-zh") && image("base").naturalWidth');
    await snap('large-zh');
    for (const id of ['previous-aid', 'last-stop-leg-08-defence']) {
      if (!(await page.eval('cards.some(c=>c.key===' + JSON.stringify(id) + ')'))) continue;
      await jump(id);
      await wait(haveImage + ' && image("base").naturalWidth===2304');
      await snap(id);
    }
    if (await page.eval("cards.some(c=>c.key==='capacity-mara')")) {
      await jump('capacity-mara');
      await wait(haveImage);
      await page.click('#pair button:nth-child(3)');
      await wait("image('base').src.includes('aid-mara.png')&&image('base').naturalWidth");
      await page.click('#next');
      await wait(
        "card.key==='capacity-ren'&&image('base').src.includes('aid-ren.png')&&image('base').naturalWidth",
      );
      await snap('capacity-ren');
    }
    if (await page.eval("cards.some(c=>c.key==='listen-reference')")) {
      await jump('listen-reference');
      await wait(
        "player.readyState>=1&&player.duration>30&&player.src.includes('sound-reference/')&&!clip.src",
      );
      assert(await page.eval('player.paused&&player.currentTime===0'));
      await page.click('#extra button:nth-child(5)');
      await wait('!player.paused&&player.currentTime>5&&playingCue===4');
      await page.click('#pair button:first-child');
      await wait(
        "player.src.includes('sound-original/')&&player.readyState>=2&&!player.paused&&player.currentTime>5&&playingCue>=4",
      );
      await page.eval('player.pause()');
      const where = await page.eval<number>('playingCue');
      await page.click('#pair button:last-child');
      await wait(
        "player.src.includes('sound-reference/')&&player.readyState>=2&&player.paused&&playingCue===" +
          where,
      );
      await page.click('#scope');
      await wait('Math.abs(player.currentTime/player.duration-.5)<.02&&player.paused');
      await snap('reference-audio');
      for (const key of await page.eval<string[]>(
        "cards.filter(c=>c.audio&&c.key!=='listen-reference').map(c=>c.key)",
      )) {
        await jump(key);
        await wait(
          'player.readyState>=1&&player.duration>10&&player.currentTime===0&&player.paused&&player.src.endsWith(track.path)',
        );
      }
      await page.click('#extra button:nth-child(2)');
      await wait('!player.paused&&player.currentTime>.2');
    }
    if (await page.eval("byKey.has('film-one-minute')")) {
      await jump('film-one-minute');
      await wait('!player.src && clip.readyState>=1 && Math.abs(clip.duration-60)<.05');
      await page.click('#extra button:nth-child(6)');
      await wait('Math.abs(clip.currentTime-40)<.05&&!clip.seeking&&clip.readyState>=2');
      await snap('one-minute');
    }
    await jump('film-street-run');
    assert(await page.eval('!player.src&&player.paused'));
    await wait('clip.readyState>=1&&clip.duration>20');
    await page.click('#extra button:nth-child(3)');
    await wait('clip.currentTime>1&&!clip.seeking&&clip.readyState>=2');
    await snap('film');
    for (const view of ['classic', 'realistic']) {
      await page.click(
        view === 'classic' ? '#pair button:nth-child(2)' : '#pair button:last-child',
      );
      await wait(
        `clip.src.endsWith('/${view}.mp4')&&clip.currentTime>1&&!clip.seeking&&clip.readyState>=2`,
      );
    }
    await page.click('nav a[href="#report"]');
    await wait('!report.hidden&&!clip.src');
    await snap('report');
    await page.click('#report a[href="#report-film"]');
    await wait("document.activeElement.id==='report-film' && report.scrollTop>200");
    if (await page.eval("!!document.querySelector('#report-tests')")) {
      await page.click('#report a[href="#report-tests"]');
      await wait("document.activeElement.id==='report-tests'");
      // Performance tables have their own expandable raw captures.
      // Verify every command in every run group, independently of them.
      assert.deepEqual(
        await page.eval(`Array.from(document.querySelectorAll('#report details[data-suite]'),
          d => [d.dataset.suite, Array.from(d.querySelectorAll('li a'), a => a.getAttribute('href'))])`),
        modes.map((suite) => [
          suite,
          [...commands(suite).keys()].map((name) => `runs/${suite}/${name}.txt`),
        ]),
      );
      await page.click('#report details[data-suite="check"] summary');
      await wait(
        `document.querySelectorAll('#report details[data-suite="check"][open] li a').length===${commands('check').size}`,
      );
      await snap('logs');
    }
    await page.click('nav a[href="#report"]');
    await wait('report.scrollTop===0');
    assert.deepEqual(await page.eval('faults'), []);
    assert.equal(
      await page.eval(
        "performance.getEntriesByType('resource').filter(e=>!e.name.startsWith('file:')).length",
      ),
      0,
    );
    console.log(
      'Verified local gallery, controls, still images, video, audio track sources and report',
    );
  } finally {
    await page.close();
  }
}
if (import.meta.main) await verifyBook(process.argv[2] || 'docs/reviews/realism/index.html');
