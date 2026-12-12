// Review page only. Count successful GL creates - matching deletes without
// holding the GL objects alive. Pair with a census of engine-owned CPU
// buffers. A requested byte counter alone can count never-uploaded streams.
export const resources = `
window.allocations={};
// Track the storage dimensions requested by the engine. Renderbuffers
// are absent from PlayCanvas' texture counters. No JS references to the
// underlying objects survive a delete or block GC.
const renderbuffers=new Map();
{
  const gl=WebGL2RenderingContext.prototype;
  const ids=new WeakMap(),bound=new WeakMap();
  let serial=0;
  const bind=gl.bindRenderbuffer;
  gl.bindRenderbuffer=function(target,buffer){
    bound.set(this,buffer);
    return bind.call(this,target,buffer);
  };
  for(const key of ['renderbufferStorage','renderbufferStorageMultisample']){
    const storage=gl[key];
    gl[key]=function(...args){
      const result=storage.apply(this,args);
      const buffer=bound.get(this);
      if(!buffer)return result;
      const [format,width,height]=args.slice(-3), samples=Math.max(1,args.length===5?args[1]:1);
      let id=ids.get(buffer);
      if(!id)ids.set(buffer,id=++serial);
      renderbuffers.set(id,{format,width,height,samples});
      return result;
    };
  }
  for(const k of ['Texture','Buffer','Framebuffer','Renderbuffer','VertexArray','Program','Shader','Sampler','Query']){
    const objects=new WeakSet();
    const name='create'+k,old=gl[name];
    const remove='delete'+k,drop=gl[remove];
    allocations[k]=0;
    gl[name]=function(...args){
      const value=old.apply(this,args);
      if(value){objects.add(value);allocations[k]++}
      return value;
    };
    gl[remove]=function(value){
      if(value&&objects.delete(value))allocations[k]--;
      if(k==='Renderbuffer'&&value){
        renderbuffers.delete(ids.get(value));
        if(bound.get(this)===value)bound.delete(this);
      }
      return drop.call(this,value);
    }
  }
}
window.census=()=>{
  const d=engine.graphicsDevice;
  const totals={vertex:0,index:0,empty:0,resident:0};
  for(const b of d.buffers){
    const n=b.numBytes??b.storage?.byteLength??0;
    const v=typeof b.numVertices==='number';
    totals[v?'vertex':'index']+=n;
    totals[b.impl.initialized?'resident':'empty']+=n;
  }
  const tex={};
  for(const t of d.textures){
    const k=t.name||'unnamed';
    tex[k]=(tex[k]??0)+t.gpuSize;
  }
  return {allocations, storage:[...renderbuffers.values()], buffers:d.buffers.size,totals,textures:d.textures.size,tex,
          elements:document.getElementsByTagName('*').length,
          engine:{...d._vram},views:engine.root.find(e=>e.camera).length};
};
`;

export type Resources = {
  allocations: Record<string, number>;
  buffers: number;
  totals: { vertex: number; index: number; empty: number; resident: number };
  textures: number;
  engine: { vb: number };
  views: number;
};

// The active lobby camera can require another shadow atlas. A moving actor
// near the view edge can also promote an LOD stream. Compare steady room
// loads with one another, allowing these small bounded differences.
export function compareResources(reference: Resources, current: Resources) {
  const check = (key: string, a: number, b: number, margin = 0) => {
    if (b > a + margin)
      throw Error('Repeated room loads increased ' + key + ' from ' + a + ' to ' + b);
  };
  check('camera count', reference.views, current.views);
  check('buffer count', reference.buffers, current.buffers, 3);
  check('texture count', reference.textures, current.textures, 1);
  check('resident bytes', reference.totals.resident, current.totals.resident, 64 * 1024);
  for (const [type, delta] of Object.entries({
    Buffer: 3,
    Texture: 1,
    Framebuffer: 1,
    Renderbuffer: 1,
    Program: 0,
    Shader: 0,
    VertexArray: 6,
  })) {
    check('GL ' + type, reference.allocations[type], current.allocations[type], delta);
  }
}
