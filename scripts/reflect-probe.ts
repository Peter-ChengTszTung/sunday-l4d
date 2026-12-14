import { reflectionPlan, reflections } from '../client/src/reflections';

export const reflectionTrials = Object.fromEntries(
  ['Off', 'Low', 'Medium', 'High', 'Ultra', 'Custom'].map((name) => [
    'ssr' + name,
    [...reflectionPlan(reflections(name.toLowerCase(), 12, 4))],
  ]),
);

// Evaluate directly on the real player's held depth, normal, time and
// colour buffers. Only this diagnostic can substitute a reference shader.
// The test recovers the pre-menu program from the same compiled release,
// leaving the rest of the lens (including AO) untouched.
export const reflectProbe = String.raw`
 const reflectionTrials=${JSON.stringify(reflectionTrials)};
 const ssrShaders=new Map();
 const restoreSSR=()=>{for(const s of ssrShaders.values())s.destroy();ssrShaders.clear()};
 const probeSSR=mode=>{
   const pass=g.camera.camera.afterPasses.find(s=>s.name==='Indirect');
   if(!pass?.shader)throw Error('Expected Realism contact pass');
   const shader=pass.shader;
   const plan=d.scope.resolve('uRayPlan').getValue();
   const range=reflectionTrials[mode];
   if(range&&plan){
     const undo=plan.slice();
     active.push(()=>plan.set(undo));
     plan.set(range);
     return;
   }
   if(!ssrShaders.has(mode)){
     const def=shader.definition;
     let fs=def.fshader;
     if(mode==='ssrOriginal'){
       if(!plan)throw Error('Current preset support required');
       fs=fs.replace('spacing*=uRayPlan.z;','')
        .replace('int(uRayPlan.x)','23')
        .replace('int(uRayPlan.y)','5')
        .replace('spacing*=uRayPlan.w;','spacing*=1.145;')
        .replace(/if\(uRayPlan\.x==0\.\)\{[^}]*\}/,'')
        .replace('uniform highp vec4 uRayPlan;','');
       if(fs.includes('uRayPlan')||!fs.includes('i<23;i++')||!fs.includes('j<5;j++'))throw Error('Missing original march');
     }else if(mode==='ssrOff'&&!plan){
       // The immutable pre-configuration build has no uniform.
       const a=fs.indexOf('float wet=1.-textureLod(scene,uv,0.).a;');
       const b=fs.indexOf('gl_FragColor=vec4(reflection,ao);',a);
       if(a<0||b<=a)throw Error('Unknown original lens');
       fs=fs.slice(0,a)+'vec3 reflection=vec3(0.);'+fs.slice(b);
     }else throw Error('Unrecognised reflection program '+mode);
     ssrShaders.set(mode, new shader.constructor(d,{...def,name:mode,fshader:fs}));
   }
   pass.shader=ssrShaders.get(mode);
   active.push(()=>{pass.shader=shader});
 };
`;
