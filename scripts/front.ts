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
  await page.goto(url + '/?ch=' + chapters[0] + '&' + query);
  await page.eval(`(async()=>{for(let i=0;i<900;i++){
    if(window.errors?.length)throw Error(errors.join(' '));
    if(window.engine&&document.querySelector('[name=gfxscale]'))return;
    await new Promise(r=>setTimeout(r,50));
  }throw Error('No front end')})()`);
  if (mode === 'clean')
    await page.eval("document.getElementById('lobby').style.visibility='hidden'");
  await next(18);
  const pose = () =>
    page.eval(`(()=>{
    const pos=engine.root.findByName('camera').getPosition();
    return {xyz:[pos.x,pos.y,pos.z],locale:document.documentElement.lang,actors:engine.root.find(n=>n.name.startsWith('Title ')).length,
      focus:document.activeElement.id,quality:document.querySelector('[name=gfxscale]').value}
  })()`);
  for (const [i, ch] of chapters.entries()) {
    if (i)
      await page.eval(
        `(()=>{const e=document.getElementById('chapter');e.value='${ch}';e.dispatchEvent(new Event('change'))})()`,
      );
    await next(i ? 25 : 4);
    await capture('title-' + ch, await pose());
  }
}
