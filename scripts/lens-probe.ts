// Review-only. Keep the unmodified program text from a prior production
// build and swap it into exactly the same render passes on a held frame.
// Never load shader sources from a URL or from a player setting.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { Player } from './cooperative';

export const lensTrials = [
  'saveLens',
  'priorLens',
  'aaOff',
  'aaTwo',
  'aaHandsOff',
  'aaWorldOff',
  'aaDiscard',
  'aaDepthOnly',
  'holdWorldDepth',
  'holdHandsDepth',
  'holdResolve',
  'aoOff',
  'volumeOff',
  'bloomOff',
  'noForeground',
  'noDevelop',
  'holdIndirect',
  'holdFog',
  'holdGlare',
  'holdPost',
];

export async function loadLens(p: Player, choices: string[]) {
  const path = 'docs/reviews/realism/runs/lens';
  if (choices.includes('saveLens')) {
    const reference = await p.call<Record<string, string>>(String.raw`
      const passes=[...g.camera.camera.afterPasses,...engine.root.findByName('vm-camera').camera.afterPasses];
      return Object.fromEntries(passes.map(p=>[p.name,p.shader.definition.fshader]));
    `);
    if (!reference.Develop || !reference.Fog || !reference.Foreground || !reference.Indirect)
      throw Error('Missing reference lens');
    mkdirSync(path, { recursive: true });
    writeFileSync(path + '/reference.json', JSON.stringify(reference, null, 2) + '\n');
  }
  if (choices.includes('priorLens')) {
    const source = readFileSync(path + '/reference.json', 'utf8');
    await p.call('q.oldLens=' + JSON.stringify(JSON.parse(source)) + ';');
  }
}

export const lensProbe = String.raw`
 const lensTrials=${JSON.stringify(lensTrials)};
 const vm=engine.root.findByName('vm-camera')?.camera;
 const sampleCounts=[gl.RGBA8,gl.DEPTH_COMPONENT32F].map(format=>
   Array.from(gl.getInternalformatParameter(gl.RENDERBUFFER,format,gl.SAMPLES)));
 const oldShaders=new Map();
 const disposeLens=()=>{delete q.oldLens;for(const s of oldShaders.values())s.destroy()};
 // Query the actual allocation after first draw and outside timed blocks.
 const checkMultisampling=mode=>{
   if(!mode.startsWith('aa')||!vm)return;
   const bound=gl.getParameter(gl.RENDERBUFFER_BINDING);
   try{
     for(const camera of [g.camera.camera,vm]){
       const rt=camera.renderTarget;
       const samples=mode==='aaTwo'?2:mode==='aaOff'||mode===(camera===vm?'aaHandsOff':'aaWorldOff')?1:4;
       if(samples!==rt.samples)throw Error('Target drift '+mode);
       if(samples===1)continue;
       for(const buffer of [rt.impl._glMsaaColorBuffers[0],rt.impl._glMsaaDepthBuffer]){
         if(!buffer)throw Error('No MSAA attachment '+mode);
         gl.bindRenderbuffer(gl.RENDERBUFFER,buffer);
         const allocated=gl.getRenderbufferParameter(gl.RENDERBUFFER,gl.RENDERBUFFER_SAMPLES);
         if(allocated!==samples)throw Error('Requested '+samples+' got '+allocated);
       }
     }
   }finally{gl.bindRenderbuffer(gl.RENDERBUFFER,bound)}
 };
 const changeLens=mode=>{
   const stages=[...g.camera.camera.afterPasses,...(vm?.afterPasses||[])];
   if(['holdWorldDepth','holdHandsDepth','holdResolve'].includes(mode)){
     // Diagnostic only. Retain the already resolved image on this frozen
     // pose to bound the cost of the blit. All geometry still renders.
     for(const cam of [vm,g.camera.camera]){
       if(mode!=='holdResolve'&&mode!==(cam===vm?'holdHandsDepth':'holdWorldDepth'))continue;
       const rt=cam.renderTarget,resolve=rt.resolve;
       active.push(()=>{rt.resolve=resolve});
       rt.resolve=mode==='holdResolve'?function(){}:function(){resolve.call(this,true,false)};
     }
     return;
   }
   if(mode==='aaHandsOff'||mode==='aaWorldOff'){
     const rt=(mode==='aaHandsOff'?vm:g.camera.camera).renderTarget;
     const n=rt.samples;
     if(n!==4)throw Error('Not 4x MSAA');
     const set=count=>{
       rt.destroyFrameBuffers();
       rt._samples=count;
       rt.impl=d.createRenderTargetImpl(rt);
     };
     active.push(()=>set(n));
     set(1);
     return;
   }
   if(mode==='aaDiscard'||mode==='aaDepthOnly'){
     for(const rt of [vm.renderTarget,g.camera.camera.renderTarget]){
       const impl=rt.impl,resolve=impl.resolve;
       active.push(()=>{impl.resolve=resolve});
       impl.resolve=function(...args){
         // Restoring another trial may have just recreated this target.
         // PlayCanvas allocates the attachments only on its first draw.
         if(!this._glMsaaDepthBuffer||!this.msaaDepthBufferKey)throw Error('Unexpected attachment');
         resolve.apply(this,args);
         gl.invalidateFramebuffer(gl.FRAMEBUFFER,mode==='aaDepthOnly'?[gl.DEPTH_ATTACHMENT]:
           [gl.DEPTH_ATTACHMENT,gl.COLOR_ATTACHMENT0]);
       };
     }
     return;
   }
   if(mode==='saveLens'){active.push(()=>{});return}
   if(mode==='noForeground'){
     if(!vm?.enabled)throw Error('Expected a visible viewmodel');
     vm.enabled=false;active.push(()=>{vm.enabled=true});
     return;
   }
   if(mode==='priorLens'||mode==='noDevelop'){
     for(const pass of stages){
       if(mode==='noDevelop'&&pass.name!=='Develop')continue;
       const shader=pass.shader,def=shader.definition;
       const key=mode+pass.name;
       if(!oldShaders.has(key)){
         let fs;
         if(mode==='priorLens')fs=q.oldLens[pass.name];
         else{
           const start=def.fshader.lastIndexOf('void main(');
           if(start<0)throw Error('Development pass changed');
           fs=def.fshader.slice(0,start)+'void main(void){gl_FragColor=vec4(textureLod(scene,uv,0.).rgb,1.);}';
         }
         if(!fs)throw Error('Missing reference '+key);
         oldShaders.set(key,new shader.constructor(d,{...def,name:key,fshader:fs}));
       }
       pass.shader=oldShaders.get(key);
       active.push(()=>{pass.shader=shader});
     }
     return;
   }
   if(mode.startsWith('hold')){
     const names={holdFog:['Fog'],holdIndirect:['Indirect'],holdGlare:['Highlights','Diffusion'],
       holdPost:['Fog','Indirect','Highlights','Diffusion']}[mode];
     for(const pass of stages){
       if(!names.includes(pass.name))continue;
       // The onBefore hook still resolves the live camera before Develop.
       // An empty draw may discard the target on a tile renderer. Retain
       // color by setting the pass up to load and store its full contents.
       const draw=pass.execute;
       const clear=pass.colorOps.clear;
       pass.colorOps.clear=false;
       pass.execute=function(){};
       active.push(()=>{pass.execute=draw;pass.colorOps.clear=clear});
     }
     return;
   }
   const name={aaOff:'aa',aaTwo:'aa',volumeOff:'fog',aoOff:'occlusion',bloomOff:'bloom'}[mode];
   const el=document.querySelector('#pausegfx [name=gfx'+name+']');
   if(!el)throw Error('Missing '+name);
   const toggle=name==='aa',saved=toggle?el.checked:el.value;
   const set=v=>{if(toggle)el.checked=v;else el.value=v;el.dispatchEvent(new Event('change'))};
   const max=d.maxSamples;
   active.push(()=>{d.maxSamples=max;set(saved)});
   if(toggle){
     if(!saved||g.camera.camera.renderTarget.samples!==4)throw Error('Expected 4x');
     if(mode==='aaTwo'){
       if(!sampleCounts.every(s=>s.includes(2)))throw Error('No native 2x support');
       d.maxSamples=2;
     }
     set(mode==='aaTwo');
     const expected=mode==='aaTwo'?2:1;
     if(g.camera.camera.renderTarget.samples!==expected||vm.renderTarget.samples!==expected)throw Error('Wrong MSAA');
   }else{
     if(saved==='off')throw Error('Already disabled '+name);
     set('off');
   }
 };
`;
