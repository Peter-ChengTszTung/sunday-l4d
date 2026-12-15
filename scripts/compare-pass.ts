// Isolate render changes on the same production scene. Run after a normal
// live sample. Hold only this browser's pose and camera, then alternate
// variants in both directions. No changes to the game or room are saved.
import assert from 'node:assert/strict';
import { reflectionTrials, reflectProbe } from './reflect-probe';
import { lensProbe, lensTrials, loadLens } from './lens-probe';
import { localFinishes, sceneryTrials } from './finish-probe';
import { surfaceCosts, surfaceProbe } from './surface-cost';
import { visibilityProbe, visibilityTrials } from './visibility-probe';
import type { Player } from './cooperative';

type Block = { trial: string; ms: number; submit: number; count: number };
type Image = { peak: number; rms: number; pixels: number; lit: number };

const install = `
 const d=engine.graphicsDevice,gl=d.gl;
 if(g.performanceSettings?.().target)throw Error('Use fixed resolution for held frame comparisons');
 const roots=engine.root.findComponents('camera').map(c=>c.renderTarget)
    .filter(rt=>rt?.depthBuffer&&rt?.colorBuffer&&rt.samples>1);
 const lightCameras=engine.root.findComponents('camera').filter(c=>
    c.enabled&&c.entity.enabled&&['Key visibility','Beam visibility','Pool visibility'].includes(c.entity.name));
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
 ${localFinishes}
 ${surfaceProbe}
 ${visibilityProbe}
 ${reflectProbe}
 ${lensProbe}
 const atlas=d.scope.resolve('uHerbarium').getValue();
 const change=trial=>{
    clean();
    if(trial==='complete')return;
    for(const mode of trial.split('+')){
      if(/^(linear|cubic)(12|16)$/.test(mode)){
        // Calibrate the same fractional steps on an unchanging image. The
        // colour, depth and post targets shrink together. All draw timings
        // are taken after the camera surfaces have been rebound and warmed.
        const c=g.camera.camera;
        const k=Number(mode.slice(-2))/18;
        const params=d.scope.resolve('uReconstruct');
        const texel=d.scope.resolve('texel');
        if(params.getValue()!==0)throw Error('Expected the native lens');
        const guard=c.afterPasses[0];
        const before=guard.onBefore;
        const list=[c.renderTarget,...c.afterPasses.map(p=>p.renderTarget).filter(Boolean)];
        const restore=list.map(t=>[t,t.width,t.height]);
        const w=Math.round(d.width*k),h=Math.round(d.height*k);
        for(const [rt,ow,oh] of restore)rt.resize(Math.floor(w/Math.round(d.width/ow)),Math.floor(h/Math.round(d.height/oh)));
        const inv=Float32Array.of(1/w,1/h);
        guard.onBefore=function(){
          before.apply(this,arguments);
          params.setValue(+mode.startsWith('cubic'));
          texel.setValue(inv);
        };
        active.push(()=>{
          guard.onBefore=before;
          params.setValue(0);
          for(const [rt,ow,oh] of restore)rt.resize(ow,oh);
        });
      }else if(mode==='hands'||mode==='partners'){
        const rig=mode==='partners';
        const layer=rig?world:engine.scene.layers.getLayerByName('Viewmodel');
        const depth=rig?'PartnerDepth':'ForegroundDepth', colour=rig?'ToonParts':'FirstPerson';
        const existing=layer.meshInstances.filter(mi=>mi.visible&&mi.material?.shaderDesc?.uniqueName===depth);
        if(existing.length){
          if(rig)for(const mi of existing){
            const body=layer.meshInstances.find(x=>x.node===mi.node&&x.mesh===mi.mesh&&
              x.visible&&(surfaces.get(x.material)?.desc??x.material.shaderDesc)?.uniqueName===colour);
            const palette=mi.getParameter('uParts[0]')?.data;
            if(!body||!palette||body.getParameter('uParts[0]')?.data!==palette)
              throw Error('Mismatched survivor depth draw');
          }
          for(const mi of existing)mi.visible=false;
          active.push(()=>{for(const mi of existing)mi.visible=true});
          continue;
        }
        const visible=layer.meshInstances.filter(mi=>mi.visible&&
          (surfaces.get(mi.material)?.desc??mi.material.shaderDesc)?.uniqueName===colour);
        if(!visible.length)throw Error('No '+colour+' draws to test');
        const source=visible[0].material;
        const mat=new source.constructor({...source.shaderDesc,uniqueName:colour+'TestDepth',
          fragmentGLSL:'void main(void){gl_FragColor=vec4(0.);}'});
        mat.redWrite=mat.blueWrite=mat.greenWrite=mat.alphaWrite=false;
        mat.depthBias=2;
        mat.update();
        const copies=visible.map(mi=>{
          const copy=new mi.constructor(mi.mesh,mat,mi.node);
          copy.cull=mi.cull;
          copy.drawBucket=rig?250:mi.drawBucket+1;
          if(rig){
            const parts=mi.getParameter('uParts[0]')?.data;
            if(!parts)throw Error('Missing survivor palette');
            copy.setParameter('uParts[0]',parts);
          }
          return copy;
        });
        layer.addMeshInstances(copies);
        active.push(()=>{
          layer.removeMeshInstances(copies);
          for(const copy of copies)copy.destroy();
          mat.destroy();
        });
      }else if(mode==='fullCatalogue'){
        let changed=0;
        for(const [m,{desc}] of surfaces){
          if(!['FirstPerson','ToonParts','ToonHorde','InfectedParts'].includes(desc.uniqueName))continue;
          if(!desc.fragmentGLSL.includes('defined(FULL_CATALOGUE)'))throw Error('Missing finish switch');
          m.setDefine('FULL_CATALOGUE',true);
          m.update();
          changed++;
          active.push(()=>{m.setDefine('FULL_CATALOGUE',false);m.update()});
        }
        if(!changed)throw Error('No restricted materials');
      }else if(mode==='wholeWalkers'){
        // Same meshes, bounds, post-cull instance counts and depth passes.
        // Temporarily draw the whole mesh in the general colour program.
        const colours=world.meshInstances.filter(mi=>mi.visible&&mi.instancingCount>0&&
          mi.drawCommands?.has(null)&&surfaces.get(mi.material)?.desc.uniqueName==='ToonHorde');
        const checks=new Map();
        for(const mi of colours){
          const vb=mi.instancingData.vertexBuffer;
          const cmd=mi.drawCommands.get(null);
          const audit=checks.get(vb)??{whole:0,total:0,mesh:mi.mesh,n:mi.instancingCount};
          if(mi.mesh!==audit.mesh||mi.instancingCount!==audit.n)throw Error('Crowd instance drift');
          for(let i=0;i<cmd.count;i++){
            if(cmd.impl.glInstanceCounts[i]!==audit.n)throw Error('Crowd prefix drift');
            audit.total+=cmd.impl.glCounts[i];
          }
          if(mi.material.getDefine('FIXED_FINISH')){
            mi.visible=false;
            active.push(()=>{mi.visible=true});
          }else{
            audit.whole++;
            const commands=mi.drawCommands;
            mi.drawCommands=null;
            active.push(()=>{mi.drawCommands=commands});
          }
          checks.set(vb,audit);
        }
        if(!checks.size)throw Error('No grouped walkers');
        for(const {whole,total,mesh} of checks.values())
          if(whole!==1||total!==mesh.primitive[0].count)throw Error('Crowd colour coverage changed');
      }else if(mode==='fullLeaves'){
        // Hold the same atlas, footprint and cutout. Vary only the channel count.
        const m=[...surfaces.keys()].find(m=>m.shaderDesc.uniqueName==='Canopy');
        if(!m?.getDefine('LEAF_MASK'))throw Error('No single-channel foliage depth mask in this scene');
        m.setDefine('LEAF_MASK',false);m.update();
        active.push(()=>{m.setDefine('LEAF_MASK',true);m.update()});
      }else if(mode==='structure'){
        const copies=world.meshInstances.filter(mi=>mi.visible&&['ShellDepth','FloorDepth'].includes(mi.material?.shaderDesc?.uniqueName));
        if(!copies.length)throw Error('No structure depth');
        // Inspect the actual WebGL ranges, including holes in the PVS.
        const draws=new Map(world.meshInstances.filter(mi=>mi.visible&&['Toon','ToonTex'].includes(mi.material?.shaderDesc?.uniqueName)).map(mi=>[mi.mesh,mi]));
        for(const copy of copies){
          const mi=draws.get(copy.mesh);
          if(!mi||mi.cull!==copy.cull||mi.node.parent!==copy.node.parent)throw Error('Unmatched structure mesh');
          const a=mi.drawCommands?.get(null),b=copy.drawCommands?.get(null);
          if(a?.count!==b?.count)throw Error('Structure draw count mismatch');
          if(a)for(let i=0;i<a.count;i++)
            for(const key of ['glCounts','glInstanceCounts','glOffsetsBytes'])
              if(a.impl[key][i]!==b.impl[key][i])throw Error('Unequal '+key);
          copy.visible=false;
        }
        active.push(()=>{for(const copy of copies)copy.visible=true});
      }else if(['shell','pave','upper','grade'].includes(mode)){
        const names=mode==='shell'?['Toon']:['ToonTex','ToonCeiling'];
        const selected=world.meshInstances.filter(mi=>mi.visible&&names.includes(surfaces.get(mi.material)?.desc.uniqueName)&&
          (mode!=='upper'||mi.drawCommands?.get(null))&&(mode!=='grade'||!mi.drawCommands?.get(null)));
        if(!selected.length)throw Error('No surfaces for '+mode);
        const materials=new Map(),depth=[];
        for(const mi of selected){
          const source=mi.material;
          let m=materials.get(source);
          if(!m){
            const desc=source.shaderDesc;
            m=new source.constructor({...desc,uniqueName:desc.uniqueName+'TrialDepth',
              fragmentGLSL:'void main(void){gl_FragColor=vec4(0.);}'});
            m.redWrite=m.greenWrite=m.blueWrite=m.alphaWrite=false;
            m.depthBias=2;m.cull=source.cull;m.update();materials.set(source,m);
          }
          const copy=new mi.constructor(mi.mesh,m,mi.node);
          copy.cull=mi.cull;
          // The enclosing primitive may also contain hidden PVS slots.
          const commands=mi.drawCommands?.get(null);
          if(commands){
            const run=commands.impl;
            const clone=copy.setMultiDraw(null,commands.count);
            for(let i=0;i<commands.count;i++)
              clone.add(i,run.glCounts[i],run.glInstanceCounts[i],run.glOffsetsBytes[i]/run.indexSizeBytes);
            clone.update(commands.count);
          }
          copy.drawBucket=252;depth.push(copy);
        }
        world.addMeshInstances(depth);
        active.push(()=>{
          world.removeMeshInstances(depth);
          for(const copy of depth)copy.destroy();
          for(const m of materials.values())m.destroy();
        });
      }else if(mode==='live'||mode==='wardrobe'||mode==='site'||mode==='brdf'||mode==='lamps'||mode==='dormant'||mode==='away'||mode==='glint'){
        // Specialise only parameters constant over this held image.
        // In the live game, map, party and effect state can still change.
        const value=key=>d.scope.resolve(key).getValue();
        if(mode==='live'&&value('uShadowStep')[3]!==1)throw Error('Expected in-game shadow range');
        if(mode==='dormant'&&value('uHeatCount')!==0)throw Error('Active fire or flash');
        for(const [m,{desc}] of surfaces){
          const current=m.shaderDesc,src=current.fragmentGLSL;
          let code=src;
          if(mode==='live')code=src.replaceAll('uShadowStep.w','1.0');
          if(mode==='wardrobe'&&desc.uniqueName==='ToonHorde')
            code=src.replace('bool survivor=condition<0.;','const bool survivor=false;');
          if(mode==='brdf'){
            const guard='if(dot(n,l)<=0.)return vec3(0.);';
            code=src.includes(guard)?src.replace(guard,''):src.replace('vec3 h=normalize(v+l);',guard+'vec3 h=normalize(v+l);');
          }
          if(mode==='away')code=src.replace('if(power>0.){','if(power>0.&&dot(n,delta)<0.){')
              .replace('if(beam>0.)torch+=','if(beam>0.&&dot(n,delta)<0.)torch+=');
          if(mode==='glint')code=src.replace('c+=directLight(n,eye,normalize(vec3(.131','if(uGlint!=0.)c+=directLight(n,eye,normalize(vec3(.131');
          if(mode==='site')code=src.replace('uniform float uTerrain;','const float uTerrain='+value('uTerrain')+'.;');
          if(mode==='dormant')code=src.replace('uniform int uHeatCount;','const int uHeatCount=0;');
          if(mode==='lamps'){
            if(src.includes('#ifdef FOUR_LIGHTS')){
              if(!m.getDefine('FOUR_LIGHTS'))continue;
              active.push(()=>{m.setDefine('FOUR_LIGHTS',true);m.update()});
              m.setDefine('FOUR_LIGHTS',false);m.update();
              continue;
            }
            code=src.replace('if(i>=uLightCount||cover[i]==0)break;',
              'if(cover[i]==0)break;').replace('if(uLightCount>0){','if(true){');
            if(value('uLightCount')!==4)throw Error('Expected four lights');
          }
          if(src===code)continue;
          active.push(()=>{m.shaderDesc=desc;m.update()});
          m.shaderDesc={...current,uniqueName:current.uniqueName+mode,fragmentGLSL:code};m.update();
        }
      }else if(${JSON.stringify(visibilityTrials)}.includes(mode)){
        clipDraws(mode);
      }else if(lensTrials.includes(mode)){
        changeLens(mode);
      }else if(mode.startsWith('ssr')){
        probeSSR(mode);
      }else if(mode.startsWith('group')){
        grouped(mode);
      }else if(mode.startsWith('lit')){
        litSurface(mode);
      }else if(mode.startsWith('local')){
        specialise(mode);
      }else if(['noGrid','noTorch','noShadowReads','noHeat','noFog','noSun','noDirect','noCloud'].includes(mode)){
        // Bound the marginal cost of a group of *fragment* operations. The
        // light cameras, depth resolves, post and geometry are still live.
        // These deliberately different frames are diagnostics only.
        let changed=0;
        for(const [m,{desc}] of surfaces){
          const current=m.shaderDesc,src=current.fragmentGLSL;
          const omit=(from,to,replacement='')=>{
            const a=src.indexOf(from),b=src.indexOf(to,a);
            if(a<0||b<=a)throw Error('Unknown surface shader for '+mode+' on '+desc.uniqueName);
            return src.slice(0,a)+replacement+src.slice(b);
          };
          let code=src;
          if(mode==='noGrid')code=omit('if(uLightCount>0){','if(worldLighting<.5)c+=albedo','c+=.117*glow*albedo*ao;');
          if(mode==='noTorch')code=omit('vec3 torch=vec3(0.);','c+=torch*vec3(', 'vec3 torch=vec3(0.);');
          if(mode==='noShadowReads')code=src.replace('vec4 ph=proj*vec4(p,1.);','return 1.; vec4 ph=proj*vec4(p,1.);');
          if(mode==='noHeat')code=src.replace('uniform int uHeatCount;','const int uHeatCount=0;');
          if(mode==='noCloud')code=src.replace('if(day>.5 && lm.r>.025){','if(false){');
          if(mode==='noSun')code=omit('float keyVisible=1.;','vec2 offset=(fixtures.rg','vec3 c=albedo*ambient*ao;');
          if(mode==='noFog')code=src.replace('fogged(c,vW)','c').replaceAll('1.-air(vW)','1.');
          if(mode==='noDirect')code=src.replace('vec3 h=normalize(v+l);','return base*sat(dot(n,l));vec3 h=normalize(v+l);');
          if(code===src)continue;
          changed++;
          active.push(()=>{m.shaderDesc=desc;m.update()});
          m.shaderDesc={...current,uniqueName:current.uniqueName+mode,fragmentGLSL:code};m.update();
        }
        if(!changed)throw Error('Unmatched probe '+mode);
      }else if(mode==='general'){
        // Turn the inland specialisation back into the general path on
        // exactly those materials using it for this camera.
        for(const [m] of surfaces){
          if(!m.getDefine('INLAND'))continue;
          m.setDefine('INLAND',false);m.update();
          active.push(()=>{m.setDefine('INLAND',true);m.update()});
        }
      }else if(mode==='fullWalls'){
        // Reverse only the program on architecture. Every mesh keeps its
        // original draw position in the solid bucket, including tied faces.
        let count=0;
        for(const [m,{desc,ceil}] of surfaces){
          if(!m.getDefine('ARCHITECTURE'))continue;
          if(ceil!==0||desc.uniqueName!=='Toon')throw Error('Unexpected architecture draw');
          active.push(()=>{m.setDefine('ARCHITECTURE',true);m.update()});
          m.setDefine('ARCHITECTURE',false);m.update();count++;
        }
        if(!count)throw Error('No architecture draws');
      }else if(mode==='fullPlanes'){
        // Restore the general material on the exact same geometry and
        // depth runs. Keep the chapter, painted surface and light fields.
        let count=0;
        for(const [m,{desc,ceil}] of surfaces){
          const role=m.defines.get('PLANE_CEIL');
          if(role===undefined)continue;
          if(+role!==ceil||!['ToonTex','ToonDecal'].includes(desc.uniqueName))
            throw Error('Unexpected specialised plane');
          const tag=m.defines.get('FIXED_FINISH');
          active.push(()=>{
            m.setDefine('PLANE_CEIL',role);
            if(tag!==undefined)m.setDefine('FIXED_FINISH',tag);
            m.update();
          });
          m.setDefine('PLANE_CEIL',false);
          if(tag!==undefined)m.setDefine('FIXED_FINISH',false);
          m.update();count++;
        }
        if(!count)throw Error('No specialised planes in this capture');
      }else if(mode==='outfit'){
        // Early exit for hidden attachments. Exactly the same test must
        // be present in both the actor colour and depth vertex programs.
        const materials=new Set(world.meshInstances.map(mi=>mi.material));
        for(const m of materials){
          const desc=m.shaderDesc;
          if(!['ToonHorde','HordeDepth'].includes(desc?.uniqueName))continue;
          const code=desc.vertexGLSL;
          const at=code.indexOf('int layer=jointCode()>>5;');
          const end=code.indexOf('if(hide)gl_Position=vec4(2.,2.,2.,1.);',at);
          const insert=code.indexOf('int pi = partIndex');
          if(at<0||end<0||insert<0)throw Error('Missing attachment mask');
          const vertexGLSL=code.slice(0,insert)+code.slice(at,end)
            +'if(hide){gl_Position=vec4(2.,2.,2.,1.);return;} }'
            +code.slice(insert,at)+code.slice(code.indexOf('}',end)+1);
          active.push(()=>{m.shaderDesc=desc;m.update()});
          m.shaderDesc={...desc,uniqueName:desc.uniqueName+mode,vertexGLSL};m.update();
        }
      }else if(/^(flat|inputs|bare|finish)/.test(mode)){
        // Diagnostic only. An unused vertex output can be optimised out
        // along with its calculation. Contrast a flat fill against one
        // that consumes all the normal vertex attributes, then the actual
        // finish and lighting separately. These differences aren't additive.
        const [,level,group]=mode.match(/^(flat|inputs|bare|finish)(Actor|Partner|Stock|Hand|Floor|Wall)$/);
        const name={Actor:'ToonHorde',Partner:'ToonParts',Stock:'Scenery',Hand:'FirstPerson',Floor:'ToonTex',Wall:'Toon'}[group];
        for(const [m,{desc}] of surfaces){
          if(desc.uniqueName!==name)continue;
          active.push(()=>{m.shaderDesc=desc;m.update()});
          const src=desc.fragmentGLSL;
          let code=src;
          if(level==='flat')code='void main(void){gl_FragColor=vec4(.23,.26,.29,1.);}';
          if(level==='bare')code=src
            .replace('float tag=floor(vSurface+.5);','const float tag=0.;')
            .replace('const float tag=float(FIXED_FINISH);','const float tag=0.;');
          if(level==='finish'||level==='inputs'){
            const at=src.indexOf(level==='finish'?'float day=uClimate.x;':'const float actor=');
            if(at===-1)throw Error('No diagnostic cutoff for '+mode);
            const extra={Actor:'+vWear',Partner:'+vWear',Stock:'+vModelView+vLot.xyx+vTint',Floor:'+vUv.xyx'}[group]||'';
            const signal=level==='finish'?
              'albedo + specular + n*.05 + vec3(ao,scatterSkin,rough)'+
              (m.defines.get('PLANE_CEIL')===undefined&&!m.getDefine('ARCHITECTURE')?' + vec3(emit,coat,translucent)':''):
              'vN+vW+vBind+vBindNormal+vC+vSurface'+extra;
            code=src.slice(0,at)+'gl_FragColor=vec4(.21+.36*fract('+signal+'),1.); }\\n#endif';
          }
          if(src===code)throw Error('Missing fill stage '+mode);
          m.shaderDesc={...desc,uniqueName:desc.uniqueName+mode,fragmentGLSL:code};
          m.update();
        }
      }else if(mode==='cluster'||mode==='sky'||mode==='one'){
        const key={cluster:'uLightCount',sky:'uClimate',one:'uMateCount'}[mode];
        const value=d.scope.resolve(key).getValue();
        if(mode==='one'&&value!==0)throw Error('Solo setup required');
        if(mode==='cluster'&&value!==4)throw Error('Need high quality lights');
        for(const [m,{desc}] of surfaces){
          const current=m.shaderDesc;
          const fragmentGLSL=mode==='sky'?
           current.fragmentGLSL.replaceAll('uClimate.x', value[0]>.5?'1.0':'0.0'):
           current.fragmentGLSL.replace('uniform int '+key+';', 'const int '+key+'='+value+';');
          if(fragmentGLSL===current.fragmentGLSL)throw Error('Cannot specialise '+key);
          active.push(()=>{m.shaderDesc=desc;m.update()});
          m.shaderDesc={...current,uniqueName:current.uniqueName+mode,fragmentGLSL};
          m.update();
        }
      }else if(mode.startsWith('held')){
        // A frozen pose, shaken-out uniforms and the original sampled depth
        // textures. Isolate the upper bound of reusing each shadow, including
        // culling, without changing the light evaluation on the receiver.
        // Run this on its own, never in combination with a variant shader.
        const wanted=mode.slice(4);
        for(const camera of lightCameras){
          if(wanted!=='All'&&!camera.entity.name.startsWith(wanted))continue;
          if(!camera.renderTarget?.depthBuffer?.compareOnRead)throw Error('Missing comparison target');
          camera.enabled=false;
          active.push(()=>{camera.enabled=true;});
        }
      }else if(mode==='resolve'){
        if(roots.length!==2)throw Error('Expected two MSAA camera attachments, have '+roots.length);
        for(const rt of roots){
          const resolve=rt.resolve,auto=rt.autoResolve;
          active.push(()=>{rt.resolve=resolve;rt.autoResolve=auto;});
          rt.autoResolve=!auto;
          rt.resolve=auto?function(c,z){if(z)resolve.call(this,true,true)}:
            function(c,z){resolve.call(this,c&&!z,z)};
        }
      }else if(mode==='depth'||mode==='canopy'){
        const leaves=mode==='canopy';
        const layer=world;
        const existing=leaves?layer.meshInstances.filter(mi=>mi.visible&&mi.material?.shaderDesc?.uniqueName==='CanopyDepth'):depthPass;
        if(existing.length){
          for(const mi of existing)mi.visible=false;
          active.push(()=>{for(const mi of existing)mi.visible=true});
          continue;
        }
        const name=leaves?'Canopy':'Scenery';
        const visible=layer.meshInstances.filter(mi=>mi.visible&&mi.instancingCount>0&&
          (surfaces.get(mi.material)?.desc??mi.material.shaderDesc)?.uniqueName===name);
        if(!visible.length)throw Error('No '+name+' to test');
        const source=visible[0].material;
        const mat=new source.constructor({...source.shaderDesc,uniqueName:name+'TestDepth',
          fragmentGLSL:leaves?source.shaderDesc.fragmentGLSL:'void main(void){gl_FragColor=vec4(0.);}'});
        if(leaves){
          mat.setDefine('OCCLUDER_PASS',true);
          mat.setDefine('LEAF_MASK',source.getDefine('LEAF_MASK'));
          mat.cull=source.cull;
        }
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
          const fragmentGLSL=mode==='beam'&&current.fragmentGLSL.includes('if(power>0.){')?
            current.fragmentGLSL.replace('if(power>0.){','{').replace('if(beam>0.)torch+=','torch+=')
            :mode==='beam'?current.fragmentGLSL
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
    checkMultisampling(name);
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
 // CSS notices and the centre flash can fade while the framebuffer
 // is frozen. Hold the time of each active animation across the PNGs.
 const animations=document.getAnimations().filter(a=>a.playState==='running');
 for(const a of animations)a.pause();
 q.experiment={image,trial,inventory,splits,visibilityStats,dispose(){
    releaseVisibility();
    clean();restoreSSR();disposeLens();releaseScratch();releasePartitions();reference=null;
    for(const a of animations)if(a.playState==='paused')a.play();
    engine.autoRender=auto;q.frozen=frozen;
    g.net.onMessage=network;
    if(gpu)gpu.enabled=enabled;
    delete q.experiment;
 }};
 engine.autoRender=false;
 q.frozen=true;
 g.net.onMessage=msg=>{if(msg.t==='s')q.snaps++};
 if(gpu)gpu.enabled=false;
 const value=name=>d.scope.resolve(name).getValue();
 return {sampleCounts,lights:lightCameras.map(c=>c.entity.name),msaa:roots.map(r=>[r.width,r.height,r.samples]),materials:[...surfaces.values()].map(({desc})=>desc.uniqueName),
   reflectionTrials,reflection:value('uRayPlan')?Array.from(value('uRayPlan')):null,
   lampGroups:{primary:value('uTorchOn'),partners:value('uMateCount'),bursts:value('uHeatCount'),grid:value('uLightCount'),day:value('uClimate')?.[0]},
   leafAniso:atlas?.anisotropy,actors:g.horde?.bodies??0,stockDepth:depthPass.length,combinedResolve:roots.every(r=>!r.autoResolve),
   cameraConstant:[...surfaces.values()].some(s=>s.constant),
   wallShader:[...surfaces.keys()].some(m=>m.getDefine('ARCHITECTURE')),
   planeShader:[...surfaces.keys()].some(m=>m.getDefine('PLANE_CEIL')),
   partnerDepth:world.meshInstances.filter(mi=>mi.visible&&mi.material?.shaderDesc?.uniqueName==='PartnerDepth').length,
   beamGate:[...surfaces.values()].some(s=>s.desc.fragmentGLSL.includes('if(power>0.){'))};
`;

export async function comparePass(p: Player, scene: string, options: string) {
  const choices = options.split(',');
  for (const v of choices)
    for (const change of v.split('+'))
      assert(
        [
          'heldAll',
          'heldKey',
          'heldPool',
          'heldBeam',
          ...surfaceCosts,
          ...visibilityTrials,
          ...sceneryTrials,
          ...lensTrials,
          ...Object.keys(reflectionTrials),
          'ssrOriginal',
          'fullCatalogue',
          'localPartner',
          'localHand',
          'localStock',
          'localActor',
          'localAll',
          'noGrid',
          'noTorch',
          'noShadowReads',
          'noHeat',
          'noFog',
          'noSun',
          'noDirect',
          'noCloud',
          'resolve',
          'world',
          'scenery',
          'depth',
          'canopy',
          'beam',
          'ceiling',
          'fullPlanes',
          'fullWalls',
          'hands',
          'partners',
          'shell',
          'structure',
          'pave',
          'fullLeaves',
          'wholeWalkers',
          'upper',
          'grade',
          'live',
          'wardrobe',
          'site',
          'general',
          'lamps',
          'brdf',
          'away',
          'glint',
          'dormant',
          'outfit',
          'cluster',
          'sky',
          'one',
          ...['Actor', 'Partner', 'Stock', 'Floor', 'Hand', 'Wall'].flatMap((k) =>
            ['flat', 'inputs', 'bare', 'finish'].map((f) => f + k),
          ),
          'linear12',
          'linear16',
          'cubic12',
          'cubic16',
        ].includes(change),
      );
  for (const id of choices)
    if (id.includes('held')) assert(!id.includes('+'), 'Measure one shadow cache bound at a time');
  await loadLens(p, choices);
  const setup = await p.call<Record<string, unknown>>(install);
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
      if (id === 'ssrOriginal' || id === 'ssrHigh')
        assert.equal(image.pixels, 0, 'Default SSR changed');
      if (id === 'clipOriginal') assert.equal(image.pixels, 0, 'Camera clipping changed shadows');
      if (id.startsWith('held')) assert.equal(image.pixels, 0, 'Depth comparison changed ' + id);
      images[id] = image;
      await p.shot(scene + '-' + id.replaceAll('+', '-'));
    }
    if (choices.some((id) => id.includes('clip'))) {
      const stats = await p.call<Record<string, Record<string, { total: number }>>>(
        'return q.experiment.visibilityStats',
      );
      for (const [choice, visits] of Object.entries(stats))
        assert(
          Object.values(visits).some((v) => v.total > 0),
          'No draws for ' + choice,
        );
      setup.visibility = stats;
    }
    if (choices.some((id) => id.startsWith('hands')))
      setup.sleeve = await p.call('return q.experiment.sleeve');
    if (choices.some((id) => id.includes('group')))
      setup.splits = await p.call('return q.experiment.splits');
    if (choices.some((id) => id.includes('local') || id.includes('group')))
      setup.surfaces = await p.call('return q.experiment.inventory()');
    assert.equal(images.control.pixels, 0, scene + ' control changed during comparison');
    if (process.argv.includes('--compare-images')) {
      console.log('Image validation only', scene, images);
      return { setup, images, blocks, results: {} };
    }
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
