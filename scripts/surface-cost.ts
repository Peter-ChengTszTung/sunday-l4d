// Controlled experiments on the same WebGL2 scene. Keep diagnostic
// variants out of the application and restore each material after use.
import { PIXELFORMAT_RGBA8U, PIXELFORMAT_RGBA32U } from 'playcanvas';

export const surfaceCosts = [
  'litColour',
  'litGrid',
  'litPack',
  'litWide',
  'litWorld',
  'litFlat',
  'litLoop',
  'litEdges',
  'litSize',
  'litOnly',
  'litBoundActor',
  'litBoundSet',
  'litBoundHands',
  'litBoundAll',
];
export const surfaceProbe = String.raw`
 const scratch=new Map();
 const releaseScratch=()=>{
   for(const [key,t] of scratch){d.scope.resolve(key).setValue(null);t.destroy()}
   scratch.clear();
 };
 const bytesGrid=()=>{
    if(scratch.has('uIntegerTable'))return;
    const t=d.scope.resolve('uLightGrid').getValue(),data=t._levels?.[0];
    if(!data||data.length!==t.width*t.height*4)throw Error('Missing grid bytes');
    const grid=new t.constructor(d,{name:'8 bit integer light data',width:t.width,height:t.height,
      minFilter:t.minFilter,magFilter:t.magFilter,addressU:t.addressU,addressV:t.addressV,
      mipmaps:false,format:${PIXELFORMAT_RGBA8U},levels:[data]});
    d.scope.resolve('uIntegerTable').setValue(grid);
    scratch.set('uIntegerTable',grid);
 };
 const packedGrid=()=>{
    if(scratch.has('uCombinedLights'))return;
    const t=d.scope.resolve('uLightGrid').getValue(),data=t._levels?.[0];
    if(!data||data.length!==t.width*t.height*4||t.height%5)throw Error('Missing 4-slot cells');
    const words=new Uint32Array(data.length/5),slots=new Map(),palette=new Float32Array(4*96);
    for(let row=0;row<t.height/5;row++)for(let x=0;x<t.width;x++){
      const start=(row*5*t.width+x)*4;
      for(let i=0;i<4;i++){
        const mask=data[start+4*4*t.width+i];
        if(!mask)continue;
        const a=start+4*t.width*i;
        const b=data[a+2],p=data[a+3],key=b|(p<<8);
        if(!slots.has(key)){
          if(slots.size>=96)throw Error('Light palette outside test range');
          palette.set([p>>5,b>>6,p&31,b&63],4*slots.size);
          slots.set(key,slots.size);
        }
        words[(row*t.width+x)*4+i]=data[a]|(data[a+1]<<8)|(slots.get(key)<<16)|(mask<<28);
      }
    }
    const grid=new t.constructor(d,{name:'4 slots in one texel',width:t.width,height:t.height/5,
      minFilter:t.minFilter,magFilter:t.magFilter,addressU:t.addressU,addressV:t.addressV,
      mipmaps:false,format:${PIXELFORMAT_RGBA32U},levels:[words]});
    d.scope.resolve('uCombinedLights').setValue(grid);
    d.scope.resolve('uFixturePalette[0]').setValue(palette);
    scratch.set('uCombinedLights',grid);
 };
 const gather=src=>{
    packedGrid();
    const a=src.indexOf('ivec4 pt=ivec4(texelFetch(uLightGrid');
    const b=src.indexOf('vec3 absolute=',a);
    if(a<0||b<=a)throw Error('Missing lamp decode');
    const decode='uint word=lamps[i];ivec2 pt=ivec2(word&255u,(word>>8u)&255u);'+
      'vec4 fixture=uFixturePalette[int((word>>16u)&4095u)];'+
      'int tone=int(fixture.x),mode=int(fixture.y);'+
      'float strength=fixture.z*(1./24.),height=fixture.w*.125;';
    return (src.slice(0,a)+decode+src.slice(b))
      .replace('uniform highp sampler2D uLightGrid;', 'uniform highp usampler2D uLightGrid;uniform highp vec4 uFixturePalette[96];')
      .replace('tile.y*5.', 'tile.y')
      .replace('textureSize(uLightGrid,0)-ivec2(1,5)','textureSize(uLightGrid,0)-ivec2(1)')
      .replace(/ivec4 cover=ivec4\(texelFetch\(uLightGrid,[^;]+;/, 'uvec4 lamps=texelFetch(uLightGrid,cell,0);ivec4 cover=ivec4(lamps>>28u);')
      .replaceAll('uLightGrid','uCombinedLights');
 };
 const litSurface=mode=>{
   let changed=0;
   for(const [m] of surfaces){
     const original=m.shaderDesc;
     const src=original.fragmentGLSL;
     let code=src;
     const actor=['ToonParts','InfectedParts','ToonHorde'].includes(original.uniqueName);
     if(mode.startsWith('litBound')){
       // Incomplete diagnostic. Replace just the chosen opaque colour
       // path after any cutout test. Keep its draws, depth, shadows, lens,
       // coverage samples and camera targets. Even this can overestimate
       // savings by letting the compiler elide unused vertex varyings.
       const hands=original.uniqueName==='FirstPerson';
       const kind=actor?'Actor':hands?'Hands':'Set';
       if((mode!=='litBoundAll'&&mode!=='litBound'+kind)||original.uniqueName==='ToonDecal')continue;
       code=src.replace('vec3 n=normalize(vN);',
           'gl_FragColor=vec4(vC,1.);return;vec3 n=normalize(vN);');
     }else if(mode==='litColour'){
       // Keep geometric quantities in highp. Restrict mediump to bounded
       // colours and short sums. Inspect alternate images before keeping.
       code=src.replace(/\bvec3 (diffuse|specular|albedo|radiance|energy|scatter|sun|ambient|torch|env|glow|lamp|bounce|source|warm|top|line|sky|lit|c)=/g,'mediump vec3 $1=')
          .replace('vec3 directLight(', 'mediump vec3 directLight(')
          .replace('vec3 beamLight(', 'mediump vec3 beamLight(');
     }else if(mode==='litPack'){
       code=gather(src);
     }else if(mode==='litWide'){
       // Fetch adjacent slots before ALU / divergent branches.
       code=src.replace('if(cover.r!=0){','if(cover.r!=0){ivec4 items[4];for(int j=0;j<4;++j)items[j]=ivec4(texelFetch(uLightGrid,cell+ivec2(0,j),0)*255.+.5);')
        .replace('ivec4 pt=ivec4(texelFetch(uLightGrid,cell+ivec2(0,i),0)*255.+.5);','ivec4 pt=items[i];');
     }else if(mode==='litGrid'){
       bytesGrid();
       code=src.replace('uniform highp sampler2D uLightGrid;','uniform highp usampler2D uLightGrid;')
         .replaceAll('uLightGrid','uIntegerTable')
         .replaceAll(/(texelFetch\(uIntegerTable,[^;]*?,0\))\*255\.\+\.5/g,'$1');
     }else if(mode==='litWorld'){
       const day=d.scope.resolve('uClimate').getValue()[0];
       if(day!==1&&day!==0)throw Error('Not a fixed daylight level');
       code=src.replaceAll('uClimate.x',day+'.');
     }else if(mode==='litFlat'){
       // Split reflection geometry on unlit faces from the light integral.
       code=src.replace('if(dot(n,l)<=0.)return vec3(0.);','')
          .replace('if(power>0.){','if(power>0.&&dot(n,delta)<0.){')
          .replace('if(beam>0.)torch','if(beam>0.&&dot(n,delta)<0.)torch');
     }else if(mode==='litLoop'){
       const pos=src.indexOf('for(int i=0;i<4;i++){',src.indexOf('float dominant=-1.;'));
       const end=src.indexOf('}',src.indexOf('top+=radiance',pos));
       if(pos<0||end<0)throw Error('Unknown light loop');
       const text=src.slice(src.indexOf('ivec4 pt=',pos),end);
       const expand=[0,1,2,3].map(i=>'if(uLightCount>'+i+'&&cover['+i+']!=0){'+text.replace(/\bi\b/g,String(i)).replace('if(d2>outputLight.a)continue;','if(d2<=outputLight.a){')+'}}').join('\n');
       code=src.slice(0,pos)+expand+src.slice(end+1);
     }else if(mode==='litEdges'){
       // Fully fogged pixels already have no reflection. Exclude decals,
       // which still need their alpha and the masked canopy.
       if(src.includes('paint.a*')||src.includes('vec4 buds=spray'))continue;
       code=src.replace('vec3 n=normalize(vN);',
           'if(uFogOn==1.&&distance(view_position,vW)>=uFogRange.y){gl_FragColor=vec4(fogged(vec3(0.),vW),1.);return;} vec3 n=normalize(vN);');
     }else if(mode==='litSize'){
       const grid=d.scope.resolve('uLightGrid').getValue();
       const levels=d.scope.resolve('uLightLv').getValue()[0];
       code=src.replace('float(textureSize(uLightGrid,0).x)/uLightLv.x',(grid.width/levels)+'.')
         .replaceAll('textureSize(uLightGrid,0)','ivec2('+grid.width+','+grid.height+')');
     }else if(mode==='litOnly'){
       // Bound the overlap with the highest-cost moving material.
       if(!actor)continue;
       const a=src.indexOf('if(uLightCount>0){'), b=src.indexOf('if(worldLighting<.5)c+=albedo',a);
       if(a<0||b<=a)throw Error('Unknown light path');
       code=src.slice(0,a)+'c+=.117*glow*albedo*ao;'+src.slice(b);
     }
     if(code===src)continue;
     changed++;
     active.push(()=>{m.shaderDesc=original;m.update()});
     m.shaderDesc={...original,uniqueName:original.uniqueName+mode,fragmentGLSL:code};
     m.update();
   }
   if(!changed)throw Error('No lighting change for '+mode);
 };
`;
