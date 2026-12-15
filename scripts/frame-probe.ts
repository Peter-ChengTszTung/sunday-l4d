// Identical canvas dimensions can still hide a different texture filter
// preset. Read the device and loaded atlas after the first world draw.
export const displaySettings = `(()=>{
 const leaves=d.scope.resolve('uHerbarium').getValue();
 // Chapters without a foliage draw bind the 1x1 blank light map there.
 const pages=[...d.textures].filter(t=>['Ground','Distant ground','Floor inlays','Upper floors'].includes(t.name));
 const scene=g.camera.camera;
 const target=scene.renderTarget;
 const hands=engine.root.findByName('vm-camera')?.camera?.renderTarget;
 const lens=Array.from(d.scope.resolve('uLensQuality').getValue()??[]);
 const ssr=Array.from(d.scope.resolve('uRayPlan').getValue()??[]);
 // Query the WebGL allocation once after the first draw, never in a
 // measured frame. Distinguish requested samples from driver support.
 const buffers=rt=>{
   if(rt.samples===1)return [1,1];
   const gl=d.gl, prev=gl.getParameter(gl.RENDERBUFFER_BINDING);
   try{
     return [rt.impl._glMsaaColorBuffers?.[0],rt.impl._glMsaaDepthBuffer].map(b=>{
       if(!b)return 0;
       gl.bindRenderbuffer(gl.RENDERBUFFER,b);
       return gl.getRenderbufferParameter(gl.RENDERBUFFER,gl.RENDERBUFFER_SAMPLES);
     });
   }finally{gl.bindRenderbuffer(gl.RENDERBUFFER,prev)}
 };
 return {
   cap:d.maxPixelRatio,dpr:devicePixelRatio,
   ssr,
   samples:g.camera.camera.renderTarget?.samples??d.samples,
   maxAnisotropy:d.maxAnisotropy,
   foliage:leaves && (leaves.width>1||leaves.height>1)?leaves.anisotropy:null,
   leafSize:leaves?[leaves.width,leaves.height]:null,
   ground:pages.map(t=>t.anisotropy),
   lens,
   exposure:lens.length&&target&&hands?{
     world:[target.width,target.height],hands:[hands.width,hands.height],taps:lens,rays:ssr,
     buffers:[buffers(target),buffers(hands)],
     shadow:['Key','Pool','Beam'].map(k=>d.scope.resolve('u'+k+'Depth').getValue()?.width??0),
     passes:Object.fromEntries(scene.afterPasses.map(p=>[p.name,[Number(p.enabled),p.renderTarget?.width,p.renderTarget?.height]])),
   }:undefined,
 };
})()`;

// Inject only in the production benchmark driver. PlayCanvas release builds
// omit frame.primitives. Count actual submitted instances and multi-draw
// ranges at the WebGL2 device boundary, where bucket packing has finished.
// Pass queries and CPU timings are deliberately a separate diagnostic run.
export const frameProbe = (costs: boolean) => `
{
 const detail=${costs};
 const d=engine.graphicsDevice, gl=d.gl;
 const ext=detail?gl.getExtension('EXT_disjoint_timer_query_webgl2'):null;
 const slowCalls=[];
 const timer=window.frameProbe={detail, totals:{}, ready:[], pending:[], targets:{}, uploads:window.transferCosts,stalls:[]};
 const totals=timer.totals;
 let name='other',query, triangles=0, ranges=0, draws=0, stageStart=0;
 // Release builds run updateBasic only. The detailed per-frame fields
 // remain zero even while the forward renderer binds many materials.
 let lastMaterial=engine.renderer._materialSwitches,shader,programChanges=0;
 const bump=(k,t)=>{totals[k]=(totals[k]||0)+t};
 const draw=d.draw;
 d.draw=function(primitive,buffer,n,multi,first,last,base){
   const ret=draw.call(this,primitive,buffer,n,multi,first,last,base);
   if(n===0&&!multi)return ret;
   const type=primitive.type;
   let count=0;
   if(multi){
     const counts=multi.impl.glCounts,instances=multi.impl.glInstanceCounts;
     for(let i=0;i<multi.count;i++){
       const copies=n>0?instances[i]:1;
       count+=copies*(type===4?counts[i]/3:type===5||type===6?Math.max(0,counts[i]-2):0);
     }
   }else{
     count=(n>0?n:1)*(type===4?primitive.count/3:type===5||type===6?Math.max(0,primitive.count-2):0);
   }
   draws++;
   if(shader!==this.shader){shader=this.shader;programChanges++}
   triangles+=count;
   ranges+=multi?multi.count:1;
   if(detail){
     bump('calls/'+name,1);bump('tri/'+name,count);
     const k=this.shader?.name||'anonymous';
     bump('shader/'+k,1);bump('vertices/'+k,3*count);
   }
   return ret;
 };
 const created=[],finalized=[],arrivals=[],cues=[];
 if(detail){
   // Snapshots are processed between PlayCanvas updates. Include the
   // first construction of each actor and gear swap in spike attribution.
   const receive=g.net.onMessage;
   g.net.onMessage=function(msg){
     if(msg.t!=='s')return receive.call(this,msg);
    for(const e of msg.ev)if(['bfx','kd','kb','boss','pin','unpin'].includes(e[0]))cues.push(e);
     const first=arrivals.length;
     for(const row of msg.z)if(row.length>1&&!g.zeds.has(row[0]))arrivals.push([row[0],row[1]]);
     const input=performance.now();
     const ret=receive.call(this,msg);
     const elapsed=performance.now()-input;
     bump('system/snapshot',elapsed);
     if(arrivals.length>first)bump('snapshotWithSpawn',elapsed);
     return ret;
   };
   const create=d.createShaderImpl, activate=d.activateShader;
   d.createShaderImpl=function(shader){
     const t=performance.now();
     const ret=create.call(this,shader);
     created.push([shader.name, performance.now()-t]);
     return ret;
   };
   d.activateShader=function(){
     const shader=this.shader;
     if(shader.ready)return activate.call(this);
     const t=performance.now();
     const ret=activate.call(this);
     finalized.push([shader.name, performance.now()-t]);
     return ret;
   };
   // Diagnostic trials only. A first visible mirror may open another
   // camera, draw a cold material or submit new textures. Attribute slow
   // native calls separately from Javascript between frame boundaries.
   const recordCall=(host,method)=>{
     const fn=host[method];
     if(!fn)return;
     host[method]=function(...args){
       const start=performance.now();
       const ret=fn.apply(this,args);
       const elapsed=performance.now()-start;
       if(elapsed>1.5&&slowCalls.length<32)
         slowCalls.push([name,d.shader?.name,method,elapsed]);
       return ret;
     };
   };
   for(const k of ['initRenderTarget','setShader','draw'])recordCall(d,k);
   for(const k of ['compileShader','getProgramParameter','linkProgram','getShaderParameter','generateMipmap',
     'bufferData','bufferSubData','texSubImage2D','texImage2D','texStorage2D','renderbufferStorageMultisample',
     'getQueryParameter','blitFramebuffer'])recordCall(gl,k);
   const open=d.startRenderPass, close=d.endRenderPass;
   // Some passes resolve after the camera has finished. Count the
   // actual WebGL blits and the pixels touched, including that tail.
   const blit=gl.blitFramebuffer;
   gl.blitFramebuffer=function(...a) {
     const mask=a[8], label=(mask&gl.COLOR_BUFFER_BIT?'C':'')+(mask&gl.DEPTH_BUFFER_BIT?'D':'');
     bump('resolve/'+label,1);
     bump('resolvePixels/'+label,Math.abs((a[2]-a[0])*(a[3]-a[1])));
     return blit.apply(this,a);
   };
   d.startRenderPass=function(pass){
     const rt=pass.renderTarget;
     name=rt?.colorBuffer?.name||rt?.depthBuffer?.name||pass.name||'backbuffer';
     if(!timer.targets[name])timer.targets[name]=[rt?.width??d.width,rt?.height??d.height,rt?.samples??d.samples];
     if(ext&&!gl.getQuery(ext.TIME_ELAPSED_EXT,gl.CURRENT_QUERY)){
       query=gl.createQuery();
       gl.beginQuery(ext.TIME_ELAPSED_EXT,query);
     }
     stageStart=performance.now();
     return open.call(this,pass);
   };
   d.endRenderPass=function(pass){
     const ret=close.call(this,pass);
     bump('passCPU/'+name,performance.now()-stageStart);
     if(query) {
       gl.endQuery(ext.TIME_ELAPSED_EXT);
       timer.pending.push([name,query]);
       query=undefined;
     }
     name='other';
     return ret;
   };
   const wrap=(obj,key,label)=>{
     if(!obj?.[key])return;
     const fn=obj[key];
     obj[key]=function(...a){const before=performance.now();const v=fn.apply(this,a);bump(label,performance.now()-before);return v};
   };
   for(const [system,obj] of [['world',g.world],['effects',g.fx],['boss',g.bossView],['hud',g.hud],['sound',g.sound]])wrap(obj,'update','system/'+system);
   // Browser-only CPU diagnostics. Reading bounds between HUD writes may
   // cause a layout flush. Count the actual canvas reads and time separate
   // call sites. Nested costs overlap and must not be added together.
   if(PerformanceObserver.supportedEntryTypes.includes('long-animation-frame')){
     timer.slowFrames=[];
     new PerformanceObserver(items=>{
       for(const e of items.getEntries()){
         if(timer.slowFrames.length>=512)break;
         const scripts=e.scripts.map(s=>[s.invoker,s.duration,s.forcedStyleAndLayoutDuration,s.pauseDuration]);
         timer.slowFrames.push({start:e.startTime,duration:e.duration,blocking:e.blockingDuration,
          layoutStart:e.styleAndLayoutStart,renderStart:e.renderStart,scripts});
       }
     }).observe({type:'long-animation-frame'});
   }
   wrap(engine,'updateCanvasSize','layout/auto');
   wrap(d,'updateClientRect','layout/rect');
   wrap(g.hud,'hitmark','layout/hit');
   wrap(g.hud,'banner','layout/banner');
   for(const property of ['clientWidth','clientHeight']){
     const getter=Object.getOwnPropertyDescriptor(Element.prototype,property)?.get;
     if(!getter||Object.hasOwn(d.canvas,property))continue;
     Object.defineProperty(d.canvas,property,{configurable:true,get(){
       const before=performance.now();
       const result=getter.call(this);
       bump('layout/canvas',performance.now()-before);
       bump('layout/reads',1);
       return result;
     }});
   }
   const seen=new WeakSet();
   engine.on('update',()=>{
     const horde=g.hordeView?.();
     if(horde&&!seen.has(horde)){
       seen.add(horde);
       wrap(horde,'flush','system/horde');
       wrap(horde,'add','system/spawn');
     }
     for (const crew of [g.mates,g.zeds])for (const a of crew.values()){
       const proto=Object.getPrototypeOf(a.chibi);
       if(seen.has(proto))break;
       seen.add(proto);
       wrap(proto,'animate','system/animation');
     }
   });
 }
 // No waits or readbacks on the drawing path.
 let lastBuffer=timer.uploads?.bytes||0,lastTime=timer.uploads?.ms||0;
 let lastEnd=0,lastMeshes=0,lastPrograms=0,lastBuild=0,lastIdle=0;
 engine.on('frameend',()=>{
   const current=engine.renderer._materialSwitches;
   timer.materialBinds=current>=lastMaterial?current-lastMaterial:current;
   timer.programChanges=programChanges;
   programChanges=0;
   lastMaterial=current;
   totals.primitives=triangles;totals.ranges=ranges;totals.submitted=draws;
   triangles=0;ranges=0;draws=0;
   if(detail){
     if(ext){
       const lost=gl.getParameter(ext.GPU_DISJOINT_EXT);
       while(timer.pending.length){
         const [key,slot]=timer.pending[0];
         if(!lost&&!gl.getQueryParameter(slot,gl.QUERY_RESULT_AVAILABLE))break;
         timer.pending.shift();
         if(!lost)bump('passGPU/'+key,gl.getQueryParameter(slot,gl.QUERY_RESULT)*1e-6);
         gl.deleteQuery(slot);
       }
       if(lost)timer.disjoint=(timer.disjoint||0)+1;
     }
     totals.bufferBytes=timer.uploads.bytes-lastBuffer;lastBuffer=timer.uploads.bytes;
     totals.bufferTime=timer.uploads.ms-lastTime;lastTime=timer.uploads.ms;
     const now=performance.now(),delta=now-lastEnd;
     const stock=g.world.stockStats?.();
     const meshes=stock?.built||0,build=stock?.generation?.ms??0,idle=stock?.lookAhead?.ms??0;
     if(stock?.generation){
       totals.meshBusy=build-lastBuild-(idle-lastIdle);
       totals.meshIdle=idle-lastIdle;
       lastBuild=build;lastIdle=idle;
     }
     totals.newModels=meshes-lastMeshes;
     totals.newPrograms=programs.length-lastPrograms;
     if(lastEnd&&(timer.follow||delta>36||cues.length||arrivals.length||totals['system/snapshot']>4||totals.meshIdle>0||totals.newModels>0||totals.newPrograms>0||created.length||finalized.length)&&timer.stalls.length<600){
       const f=engine.stats.frame;
       timer.stalls.push({now,delta,update:f.updateTime,render:f.renderTime,actors:g.zeds.size,
         x:m.x,z:m.z,yaw:m.yaw,slowCalls:slowCalls.slice(),
         passes:Object.fromEntries(Object.entries(totals).filter(([k,v])=>k.startsWith('passCPU/')&&v>0)),
         mirrors:g.world.reflectionLayer,world:totals['system/world'],animation:totals['system/animation'],horde:totals['system/horde'],
         received:totals['system/snapshot'],arrivals:arrivals.slice(),cues:cues.slice(),
         boss:totals['system/boss'],audio:totals['system/sound'],hud:totals['system/hud'],effects:totals['system/effects'],
         origin:performance.timeOrigin,
         canvas:totals['layout/canvas'],auto:totals['layout/auto'],rect:totals['layout/rect'],hit:totals['layout/hit'],
         models:totals.newModels,busy:totals.meshBusy,idle:totals.meshIdle,shaders:totals.newPrograms,created:created.slice(),finalized:finalized.slice(),bytes:totals.bufferBytes,upload:totals.bufferTime});
     }
     cues.length=0;slowCalls.length=0;created.length=0;finalized.length=0;arrivals.length=0;
     lastEnd=now;lastMeshes=meshes;lastPrograms=programs.length;
   }
   for(const k of Object.keys(totals)){
     if(!(k in timer))timer.ready.push(k);
     timer[k]=totals[k];totals[k]=0;
   }
 });
}
`;

export const transfers = `
{
  const p=WebGL2RenderingContext.prototype;
  const out=window.transferCosts={bytes:0,ms:0,store:0,updates:0,textures:0,textureMs:0,links:0,linkMs:0};
  for (const method of ['bufferData','bufferSubData','texImage2D','texSubImage2D','texImage3D','texSubImage3D','linkProgram']) {
    const fn=p[method];
    p[method]=function(...a){
      const t=performance.now();
      const v=fn.apply(this,a);
      const elapsed=performance.now()-t;
      if(method==='linkProgram'){out.linkMs+=elapsed;out.links++}
      else if(method.startsWith('tex')) {out.textures++;out.textureMs+=elapsed}
      else {
        const store=method==='bufferData';
        const src=a[store?1:2];
        if(typeof src==='number')out.store+=src;
        else if(src) out.bytes+=a[4]?a[4]*(src.BYTES_PER_ELEMENT||1):src.byteLength-(a[3]||0)*(src.BYTES_PER_ELEMENT||1);
        out.ms+=elapsed;out.updates++;
      }
      return v;
    };
  }
}
`;
