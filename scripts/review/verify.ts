// Probe the file:// artifact exactly as it opens after extraction.
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { launchChromium } from '../cdp';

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
      'z-walker',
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
    await page.device(1152, 648, 1);
    await jump('ui-full');
    await wait(haveImage);
    await page.click('#pair button:last-child');
    await wait('image("base").src.includes("dispatch-zh") && image("base").naturalWidth');
    await snap('large-zh');
    await jump('film-street-run');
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
