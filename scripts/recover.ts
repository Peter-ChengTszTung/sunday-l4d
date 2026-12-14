// Disturb only this review page's context, using the WebGL test extension.
// Inspect the actual resident colour/alpha after painting, transfer and restore.
import assert from 'node:assert/strict';
import type { CdpPage } from './cdp';
import { isBossKind, SPECIAL_LOOKS, WALKER_LOOKS } from '../client/src/cast';
export async function recover(
  page: CdpPage,
  capture: (k: string, pose: unknown) => Promise<void>,
  blocked: boolean,
  real: boolean,
) {
  const sample = () =>
    page.eval<{
      art: null | { digest: string; moment: number[]; coverage: number; mismatches: number };
      prep?: {
        delivered: number;
        running: boolean;
        leaves: boolean;
        extended: boolean;
        extras: number;
        bags: boolean;
        linen: boolean;
      };
      shaders: number;
      draws: number;
    }>(`(async()=>{
 const d=engine.graphicsDevice,gl=d.canvas.getContext('webgl2');
 const prep=__game.preparation;
 for(let i=0;i<200&&prep?.running;i++)await new Promise(ok=>setTimeout(ok,50));
 for(let k=0;k<12;k++)await Promise.race([new Promise(ok=>engine.once('frameend',ok)),new Promise((_,bad)=>setTimeout(()=>bad(Error('no frame '+errors)),3000))]);
 engine.timeScale=0;
 const tex=d.scope.resolve('uHerbarium').getValue();
 const mask=d.scope.resolve('uLeafMask').getValue();
 function read(tex) {
   const prev=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
   const target=gl.createFramebuffer(), side=gl.READ_FRAMEBUFFER;
   const data=new Uint8Array(tex.width*tex.height*4);
   try {
    gl.bindFramebuffer(side,target);
    gl.framebufferTexture2D(side,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex.impl._glTexture,0);
    if(gl.checkFramebufferStatus(side)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Cannot read atlas');
    gl.readPixels(0,0,tex.width,tex.height,gl.RGBA,gl.UNSIGNED_BYTE,data);
   }finally{
    gl.bindFramebuffer(side,prev);
    gl.deleteFramebuffer(target);
   }
   if(gl.getError()!==gl.NO_ERROR)throw Error('Cannot read texture '+tex.name);
   return data;
 }
 let art=null;
 if(tex){
   if(!mask || mask.width!==tex.width || mask.height!==tex.height || mask.anisotropy!==tex.anisotropy)
     throw Error('Mismatched leaf coverage texture');
   const data=read(tex),shadow=read(mask);
   let mismatches=0;
   for(let i=0;i<data.length;i+=4)if(data[i+3]!==shadow[i])mismatches++;
   const moment=[0,0,0,0];
   for(let i=0;i<data.length;i++)moment[i%4]+=data[i];
   const digest=[...new Uint8Array(await crypto.subtle.digest('SHA-256',data))].map(v=>v.toString(16).padStart(2,'0')).join('');
   art={moment,digest,mismatches,coverage:data.length/4};
 }else if(mask)throw Error('Coverage texture without atlas');
 return {art,prep,shaders:programs.filter(p=>gl.isProgram(p)).length,draws:engine.stats.drawCalls.total}
 })()`);
  const before = await sample();
  console.log('before loss', before);
  await capture('original', null);
  await page.eval(`new Promise((ok,bad)=>{
 const cv=engine.graphicsDevice.canvas;
 const ext=cv.getContext('webgl2').getExtension('WEBGL_lose_context');
 if(!ext)throw Error('Missing context-loss test extension');
 const timer=setTimeout(()=>bad(Error('No context restore '+errors.join(' '))),9000);
 cv.addEventListener('webglcontextrestored',()=>{clearTimeout(timer);ok(true)},{once:true});
 cv.addEventListener('webglcontextlost',e=>{
   e.preventDefault();setTimeout(()=>ext.restoreContext(),120)
 },{once:true});
 ext.loseContext();
 })`);
  const after = await sample();
  console.log('after restore', after);
  await capture('restored', null);
  if (real) {
    assert.equal(before.prep?.running, false);
    assert.equal(before.prep?.leaves, !blocked);
    assert.equal(before.prep?.delivered, blocked ? 0 : 2 * WALKER_LOOKS.length);
    const extra = SPECIAL_LOOKS.slice(1).reduce(
      (n, look) => n + (isBossKind(look.zombie) ? 1 : 2),
      0,
    );
    assert.equal(before.prep?.extras, !blocked && before.prep?.extended ? extra : 0);
    assert.equal(before.prep?.bags, !blocked && before.prep?.extended);
    assert.equal(before.prep?.linen, !blocked);
    assert(before.art && after.art);
    for (const art of [before.art, after.art]) {
      assert.equal(art.coverage, 2048 * 2048);
      assert.equal(art.mismatches, 0, 'Leaf shadow opacity differs from atlas alpha');
    }
    const a = before.art.moment,
      b = after.art.moment;
    assert(
      a.every((v, i) => v > 1e6 && Math.abs(v - b[i]) / v < 0.01),
      'Changed leaf atlas contents',
    );
  } else {
    assert.equal(before.prep, undefined);
    assert.equal(before.art, null);
  }
  return { before, after };
}
