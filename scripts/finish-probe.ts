// Only for controlled, frozen framebuffer diagnostics. Inspect the real
// vertex attributes once per mesh, then bound the benefit of compiling
// away branches that none of the drawn meshes can use. Production must
// cover ALL content, including the next frame, appearance and chapter.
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
`;
