// Upper bound on camera-specific batching. The pose stays frozen, so this
// diagnostic can reuse a precomputed list of transforms for each pass.
// The shipping renderer also pays the cost of updating a moving frustum.
export const visibilityTrials = ['clipWorld', 'clipLights', 'clipBoth', 'clipOriginal'];
export const visibilityProbe = String.raw`
 const visibilityStats={},prepared=new Map();
 const releaseVisibility=()=>{
    for(const cache of prepared.values())for(const item of cache.values())item.buffer?.destroy();
    prepared.clear();
 };
 const clipDraws=mode=>{
    const visits=visibilityStats[mode]={};
    const restore=[];
    // Reverse the shipped optimisation while leaving the light's draw
    // list, geometry and uniforms alone. Snapshot before the first camera.
    if(mode==='clipOriginal'){
      const layer=engine.scene.layers.getLayerByName('Occluders');
      const full=new Map();
      for(const m of layer.meshInstances){
        const inst=m.instancingData;
        if(inst?.vertexBuffer&&inst.count>1)full.set(m,{vb:inst.vertexBuffer,count:inst.count});
      }
      const token=engine.scene.on('prerender:layer',(camera,target,transparent)=>{
        if(target!==layer||transparent||!lightCameras.includes(camera))return;
        const n=visits[camera.entity.name]={kept:0,total:0,triangles:0,omitted:0,draws:0,empty:0};
        for(const mi of layer.getCulledInstances(camera.camera).opaque){
          const old=full.get(mi);
          if(!old)continue;
          const inst=mi.instancingData;
          const actual=inst.count;
          if(actual===old.count)continue;
          const tris=mi.mesh.primitive[0].count/3;
          n.kept+=actual;n.total+=old.count;n.triangles+=old.count*tris;
          n.omitted+=(old.count-actual)*tris;n.draws++;n.empty+=+(actual===0);
          inst.count=old.count;
          inst.vertexBuffer=old.vb;
        }
      });
      active.push(()=>token.off());
      return;
    }
    const after=()=>{
      for(const [inst,vb,count] of restore){
        inst.vertexBuffer=vb;
        inst.count=count;
      }
      restore.length=0;
    };
    const before=(camera,layer,transparent)=>{
      if(transparent)return;
      const main=camera===g.camera.camera&&layer===world;
      const light=lightCameras.includes(camera)&&layer.name==='Occluders';
      if(!(main&&mode!=='clipLights'||light&&mode!=='clipWorld'))return;
      const id=camera.entity.name;
      const n=visits[id]={kept:0,total:0,triangles:0,omitted:0,draws:0,empty:0};
      if(!prepared.has(camera))prepared.set(camera,new Map());
      const cache=prepared.get(camera);
      for(const mi of layer.getCulledInstances(camera.camera).opaque){
        const inst=mi.instancingData, vb=inst?.vertexBuffer;
        if(!vb||!inst.count||vb.format.size!==80)continue;
        const shader=surfaces.get(mi.material)?.desc.uniqueName??mi.material.shaderDesc?.uniqueName;
        if(!['Scenery','SceneryDepth','Canopy'].includes(shader))continue;
        const total=inst.count;
        if(!cache.has(vb)){
          const box=mi.mesh.aabb.clone();
          const m=mi.node.getWorldTransform().clone();
          const data=new Float32Array(vb.storage);
          const chosen=[];
          for(let i=0;i<total;i++){
            const at=i*20;
            m.data.set(data.subarray(at,at+16));
            box.setFromTransformedAabb(mi.mesh.aabb,m);
            box.halfExtents.addScalar(.33);
            if(camera.camera.frustum.containsAabb(box))chosen.push(i);
          }
          let buffer;
          if(chosen.length&&chosen.length!==total){
            const prefix=new Float32Array(chosen.length*20);
            chosen.forEach((i,j)=>prefix.set(data.subarray(i*20,i*20+20),j*20));
            buffer=new vb.constructor(d,vb.format,chosen.length,{data:prefix.buffer});
          }
          cache.set(vb,{total,count:chosen.length,buffer});
        }
        const entry=cache.get(vb);
        if(total!==entry.total)throw Error('Moved during visibility test');
        const tris=mi.mesh.primitive[0].count/3;
        n.kept+=entry.count;n.total+=total;n.triangles+=total*tris;
        n.omitted+=(total-entry.count)*tris;n.draws++;n.empty+=+(entry.count===0);
        if(total===entry.count)continue;
        restore.push([inst,vb,total]);
        inst.vertexBuffer=entry.buffer??vb;
        inst.count=entry.count;
      }
    };
    const a=engine.scene.on('prerender:layer',before);
    const b=engine.scene.on('postrender:layer',after);
    active.push(()=>{a.off();b.off();after()});
 };
`;
