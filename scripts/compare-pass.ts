// Isolate render changes on the same production scene. Run after a normal
// live sample. Hold only this browser's pose and camera, then alternate
// variants in both directions. No changes to the game or room are saved.
import assert from 'node:assert/strict';
import type { Player } from './cooperative';

type Block = { trial: string; ms: number; submit: number; count: number };
type Image = { peak: number; rms: number; pixels: number; lit: number };

const install = `
 const d=engine.graphicsDevice,gl=d.gl;
 if(g.performanceSettings?.().target)throw Error('Use fixed resolution for held frame comparisons');
 const roots=engine.root.findComponents('camera').map(c=>c.renderTarget)
    .filter(rt=>rt?.depthBuffer&&rt?.colorBuffer&&rt.samples>1);
 const active=[];
 const surfaces=new Map();
 const world=engine.scene.layers.getLayerByName('World');
 const depthPass=world.meshInstances.filter(mi=>mi.visible&&mi.material?.shaderDesc?.uniqueName==='SceneryDepth');
 for(const layer of engine.scene.layers.layerList){
   for(const mi of layer.meshInstances){
     const m=mi.material;
     if(!m?.shaderDesc || surfaces.has(m))continue;
     const desc=m.shaderDesc;
     const constant=desc.fragmentGLSL?.includes('const float worldLighting=');
     if(!constant&&!desc.fragmentGLSL?.includes('uniform float uTorchUse;'))continue;
     const use=constant?+(!desc.fragmentGLSL.includes('#define MATERIAL_HAND')):m.getParameter('uTorchUse')?.data;
     const ceil=m.getParameter('uCeil')?.data;
     if(use===0||use===1)surfaces.set(m,{desc,use,ceil,constant});
   }
 }
 const auto=engine.autoRender, frozen=q.frozen, network=g.net.onMessage;
 const gpu=d.gpuProfiler, enabled=gpu?.enabled;
 const pixel=new Uint8Array(4),bytes=4*d.width*d.height;
 const read=dst=>gl.readPixels(0,0,dst===pixel?1:d.width,dst===pixel?1:d.height,gl.RGBA,gl.UNSIGNED_BYTE,dst);
 const clean=()=>{
    while(active.length)active.pop()();
 };
 const change=trial=>{
    clean();
    if(trial==='complete')return;
    for(const mode of trial.split('+')){
      if(mode==='resolve'){
        if(roots.length!==2)throw Error('Expected two MSAA camera attachments, have '+roots.length);
        for(const rt of roots){
          const resolve=rt.resolve,auto=rt.autoResolve;
          active.push(()=>{rt.resolve=resolve;rt.autoResolve=auto;});
          rt.autoResolve=!auto;
          rt.resolve=auto?function(c,z){if(z)resolve.call(this,true,true)}:
            function(c,z){resolve.call(this,c&&!z,z)};
        }
      }else if(mode==='depth'){
        if(depthPass.length){
          for(const mi of depthPass)mi.visible=false;
          active.push(()=>{for(const mi of depthPass)mi.visible=true});
          continue;
        }
        const layer=world;
        // A previous variant in this same trial may have changed the program
        // name. Classify by the original material, not the generated variant.
        const visible=layer.meshInstances.filter(mi=>mi.visible&&mi.instancingCount>0&&
          (surfaces.get(mi.material)?.desc??mi.material.shaderDesc)?.uniqueName==='Scenery');
        if(!visible.length)throw Error('No scenery to test');
        const source=visible[0].material;
        const mat=new source.constructor({...source.shaderDesc,uniqueName:'SceneryTestDepth',
          fragmentGLSL:'void main(void){gl_FragColor=vec4(0.);}'});
        mat.redWrite=mat.blueWrite=mat.greenWrite=mat.alphaWrite=false;
        mat.depthBias=2;mat.depthFunc=source.depthFunc;
        mat.setParameter('uNear',source.getParameter('uNear').data);
        mat.update();
        const depth=visible.map(mi=>{
          const copy=new mi.constructor(mi.mesh,mat,mi.node);
          copy.setInstancing(mi.instancingData.vertexBuffer,mi.cull);
          copy.instancingCount=mi.instancingCount;
          copy.setCustomAabb(mi.aabb);
          copy.drawBucket=mi.drawBucket+1;
          return copy;
        });
        layer.addMeshInstances(depth);
        active.push(()=>{
          layer.removeMeshInstances(depth);
          for(const copy of depth)copy.destroy();
          mat.destroy();
        });
      }else if(mode==='world'||mode==='scenery'||mode==='beam'||mode==='ceiling'){
        if(!surfaces.size)throw Error('No shader materials in scene');
        for (const [m,{desc,use,ceil,constant}] of surfaces){
          if(mode==='scenery' && desc.uniqueName!=='Scenery')continue;
          if(mode==='ceiling'&&ceil!==0&&ceil!==1)throw Error('Unexpected ceiling flag: '+ceil);
          active.push(()=>{m.shaderDesc=desc;m.update()});
          const current=m.shaderDesc;
          if(constant&&(mode==='world'||mode==='scenery')){
            // On a newer client, reintroduce only the old dynamic branch.
            // The actor path was already specialised on the original build.
            if(desc.fragmentGLSL.includes('#define MATERIAL_ACTOR'))continue;
            const fragmentGLSL=current.fragmentGLSL
              .replace('const float worldLighting=0.;','uniform float worldLighting;')
              .replace('const float worldLighting=1.;','uniform float worldLighting;');
            if(fragmentGLSL===current.fragmentGLSL)throw Error('Missing camera constant');
            active.push(()=>m.deleteParameter('worldLighting'));
            m.setParameter('worldLighting',use);
            m.shaderDesc={...current,uniqueName:current.uniqueName+mode+use,fragmentGLSL};
            m.update();
            continue;
          }
          const fragmentGLSL=mode==='beam'?current.fragmentGLSL
            .replace('float blocked=1.;','float power=flashlight(uTorchPos,uTorchDir,delta); if(power>0.){float blocked=1.;')
            .replace('blocked*flashlight(uTorchPos,uTorchDir,delta)*beamLight(n,eye,normalize(-delta),albedo,specular,rough);',
              'blocked*power*beamLight(n,eye,normalize(-delta),albedo,specular,rough);}')
            .replace('torch+=flashlight(uMateTorch[i].xyz,uMateDir[i],delta)*','float beam=flashlight(uMateTorch[i].xyz,uMateDir[i],delta); if(beam>0.)torch+=beam*')
            :mode==='ceiling'?current.fragmentGLSL.replace('uniform float uCeil;','const float uCeil='+ceil+'.;')
            :current.fragmentGLSL.replace('uniform float uTorchUse;','const float uTorchUse='+use+'.;');
          if(fragmentGLSL===current.fragmentGLSL)throw Error('No shader substitution: '+mode+' '+desc.uniqueName);
          m.shaderDesc={...current,uniqueName:current.uniqueName+mode+(mode==='ceiling'?ceil:use),fragmentGLSL};
          m.update();
        }
      }else throw Error(mode);
    }
    if(active.length===0)throw Error('No changes for '+trial);
 };
 const raf=()=>new Promise(done=>requestAnimationFrame(done));
 const trial=async(name,count)=>{
    engine.autoRender=false;
    await raf();
    change(name);
    engine.render();read(pixel);
    const start=performance.now();
    for(let i=0;i<count;i++)engine.render();
    const submitted=performance.now();
    read(pixel);
    const now=performance.now();
    const error=gl.getError();
    if(error!==gl.NO_ERROR)throw Error('WebGL error '+error);
    return {trial:name,ms:(now-start)/count,submit:(submitted-start)/count,count};
 };
 let reference;
 const image=async name=>{
    change(name);
    engine.autoRender=true;
    await frames(6);
    engine.autoRender=false;
    await raf();
    const pixels=new Uint8Array(bytes);
    engine.render();read(pixels);
    if(!reference)reference=pixels;
    let max=0,delta=0,changed=0,lit=0;
    for(let i=0;i<bytes;i+=4){
       let hot=0;
       for(let j=i;j<i+3;j++){
          const diff=Math.abs(reference[j]-pixels[j]);
          if(diff>max)max=diff;
          delta+=diff*diff;
          if(diff)hot=1;
       }
       changed+=hot;lit+=+(pixels[i]+pixels[i+1]+pixels[i+2]>0);
    }
    // Keep drawing through the compositor screenshot and the frameend
    // non-empty check. Only the synchronised trials stop autoRender.
    engine.autoRender=true;
    return {peak:max,rms:Math.sqrt(delta/(3*d.width*d.height)),pixels:changed,lit};
 };
 q.experiment={image,trial,dispose(){
    clean();reference=null;
    engine.autoRender=auto;q.frozen=frozen;
    g.net.onMessage=network;
    if(gpu)gpu.enabled=enabled;
    delete q.experiment;
 }};
 engine.autoRender=false;
 q.frozen=true;
 g.net.onMessage=msg=>{if(msg.t==='s')q.snaps++};
 if(gpu)gpu.enabled=false;
 return {msaa:roots.map(r=>[r.width,r.height,r.samples]),materials:[...surfaces.values()].map(({desc})=>desc.uniqueName),
   actors:g.horde.bodies,stockDepth:depthPass.length,combinedResolve:roots.every(r=>!r.autoResolve),
   cameraConstant:[...surfaces.values()].some(s=>s.constant)};
`;

export async function comparePass(p: Player, scene: string, options: string) {
  const choices = options.split(',');
  for (const v of choices)
    for (const change of v.split('+'))
      assert(['resolve', 'world', 'scenery', 'depth', 'beam', 'ceiling'].includes(change));
  const setup = await p.call(install);
  const blocks: Block[] = [];
  const images: Record<string, Image> = {};
  const trial = (id: string, n: number) =>
    p.call<Block>('return await q.experiment.trial(' + JSON.stringify(id) + ',' + n + ')');
  try {
    for (const id of ['complete', ...choices, 'control']) {
      const view = id === 'control' ? 'complete' : id;
      const image = await p.call<Image>(
        'return await q.experiment.image(' + JSON.stringify(view) + ')',
      );
      assert(image.lit > 1000, 'Black image or stale framebuffer');
      images[id] = image;
      await p.shot(scene + '-' + id.replaceAll('+', '-'));
    }
    assert.equal(images.control.pixels, 0, scene + ' control changed during comparison');
    for (let i = 0; i < 6; i++) {
      blocks.push(await trial('complete', 9));
      for (const id of i % 2 ? [...choices].reverse() : choices) blocks.push(await trial(id, 9));
      blocks.push(await trial('complete', 9));
    }
  } finally {
    await p.call('q.experiment.dispose()');
  }
  const results = Object.fromEntries(
    ['complete', ...choices].map((id) => {
      const times = blocks.filter((b) => b.trial === id).sort((a, b) => a.ms - b.ms);
      const i = times.length / 2;
      const ms = (times[i].ms + times[i - 1].ms) / 2;
      console.log(scene, id, ms.toFixed(3) + 'ms', images[id]);
      return [id, { ms }];
    }),
  );
  return { setup, images, blocks, results };
}
