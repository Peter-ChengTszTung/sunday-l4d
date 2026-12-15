// Only for controlled, frozen framebuffer diagnostics. Inspect the real
// vertex attributes once per mesh, then bound the benefit of compiling
// away branches that none of the drawn meshes can use. Production must
// cover ALL content, including the next frame, appearance and chapter.
const partitions = {
  groupDecor: [
    10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 21, 25, 26, 27, 28, 29, 30, 31, 32, 33, 35, 38, 40, 41,
    43, 44, 45, 46, 47, 48, 50, 52, 54, 55, 56, 57, 58, 59, 60, 61, 62, 80, 86, 87, 89, 94, 95, 255,
  ],
  groupCore: [
    10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 21, 25, 26, 29, 30, 31, 32, 33, 35, 40, 43, 44, 45, 46,
    50, 54, 56, 57, 58, 61, 62, 89, 94, 95, 255,
  ],
  groupSimple: [
    10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 21, 25, 26, 29, 30, 31, 32, 33, 35, 40, 41, 43, 44, 45,
    50, 52, 54, 57, 58, 61, 62, 80, 89, 94, 255,
  ],
  groupCity: [
    10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 21, 25, 26, 27, 28, 29, 30, 31, 32, 33, 35, 38, 40, 41,
    43, 44, 45, 46, 47, 48, 49, 50, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 80, 86, 87, 88, 89,
    94, 95, 107, 108, 112, 113, 117, 255,
  ],
};
export const sceneryTrials = Object.keys(partitions);
export const localFinishes = String.raw`
 const groups={Stock:'Scenery',Hand:'FirstPerson',Partner:'ToonParts',Actor:'ToonHorde'};
 const census=new Map(), cache=new Map();
 const inspect=()=>{
   const seen=new Set();
   for(const camera of engine.root.findComponents('camera')){
     if(!camera.enabled||!camera.entity.enabled||!camera.renderTarget?.colorBuffer)continue;
     for(const id of camera.layers){
       const layer=engine.scene.layers.getLayerById(id);
       if(!layer)continue;
       const visible=layer.getCulledInstances(camera.camera);
       for(const mi of visible.opaque){
         if(seen.has(mi))continue;
         seen.add(mi);
         const m=mi.material, name=surfaces.get(m)?.desc.uniqueName;
         if(!Object.values(groups).includes(name))continue;
         const fixed=m.defines.get('FIXED_FINISH');
         if(fixed!==undefined)continue;
         if(!census.has(m))census.set(m,{name,tags:new Set(),draws:0,triangles:0});
         const out=census.get(m);
         const mesh=mi.mesh;
         let tags=cache.get(mesh);
         if(!tags){
           const rig=name===groups.Actor||name===groups.Partner;
           const values=new (rig?Float32Array:Uint8Array)(mesh.vertexBuffer.numVertices*4);
           const n=rig?mesh.getVertexStream('TEXCOORD0',values):mesh.getColors(values);
           if(n*4!==values.length||!n)throw Error('Missing tags on '+name);
           tags=new Set();
           for(let i=3;i<values.length;i+=4)tags.add(rig?Math.floor(values[i]/32):values[i]);
           cache.set(mesh,tags);
         }
         out.draws++;
         out.triangles+=Math.round(mesh.primitive[0].count/3)*(mi.instancingCount||1);
         for(const tag of tags)out.tags.add(tag);
       }
     }
   }
 };
 const specialise=mode=>{
   if(!census.size)inspect();
   let count=0;
   for(const [m,{name,tags}] of census){
     if(mode!=='localAll'&&groups[mode.slice(5)]!==name)continue;
     const current=m.shaderDesc;
     const src=current.fragmentGLSL;
     const code=src.replace(/\btag([!=]=)(\d+)\.(?!\d)/g,(text,op,n)=>tags.has(Number(n))?text:op==='=='?'false':'true');
     if(src===code)continue;
     active.push(()=>{m.shaderDesc=current;m.update()});
     m.shaderDesc={...current,uniqueName:current.uniqueName+mode,fragmentGLSL:code};m.update();
     count++;
   }
   if(!count&&mode==='localAll')throw Error('Missing material census');
 };
 const inventory=()=>Array.from(census.values(),({name,tags,draws,triangles})=>({
   name,draws,triangles,tags:[...tags].sort((a,b)=>a-b)
 }));
 // Evaluate two materials with the same lighting, uniforms, poses and
 // LOD. Assign a compact variant only when it covers every vertex.
 const partitions=${JSON.stringify(partitions)};
 const samples=new Map(), splits={};
 const grouped=mode=>{
    if(!census.size)inspect();
    const tags=new Set(partitions[mode]);
    let group=samples.get(mode);
    if(!group){
      const full=Array.from(census.keys()).find(m=>m.shaderDesc.uniqueName===groups.Stock);
      const desc=full.shaderDesc,src=desc.fragmentGLSL;
      const code=src.replace(/\btag([!=]=)(\d+)\.(?!\d)/g,(text,op,n)=>tags.has(Number(n))?text:op==='=='?'false':'true');
      if(code===src)throw Error('No partition');
      const lean=full.clone();
      lean.shaderDesc={...desc,uniqueName:desc.uniqueName+mode,fragmentGLSL:code};
      lean.update();
      const meshes=[];
      let triangles=0;
      for(const mi of world.meshInstances){
        if(mi.material!==full)continue;
        const measured=cache.get(mi.mesh);
        if(!measured||[...measured].some(t=>!tags.has(t)))continue;
        meshes.push(mi);
        triangles+=mi.mesh.primitive[0].count/3*(mi.instancingCount||1);
      }
      if(!meshes.length)throw Error('Empty partition');
      group={full,lean,meshes};
      samples.set(mode,group);
      splits[mode]={draws:meshes.length,triangles};
    }
    for(const mi of group.meshes)mi.material=group.lean;
    active.push(()=>{for(const mi of group.meshes)mi.material=group.full});
 };
 const releasePartitions=()=>{for(const {lean} of samples.values())lean.destroy();samples.clear()};
`;
