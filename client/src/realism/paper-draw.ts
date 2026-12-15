import * as pc from 'playcanvas';
import { app, device, INST_FLOATS, INST_FORMAT, meshEntity, canvasTexture } from '../gfx';
import { toMesh } from '../geo';
import { fogSource, filmResponse } from './lighting';
import { IGNITIONS, sources } from './ignition';
import { handbills } from './handbills';
import { PAPER_LIMIT, PAPER_RADIUS, PAGE_ASPECT, type PaperField } from './loose-paper';
import type { Point } from './suspension';

// A single transient stream and one draw for both sides of every folded
// sheet and its soft grounding ellipse. Do not add these to the static
// occluder set, ray tests or world geometry.
const both = /* glsl */ `
  varying vec2 uv;
  varying vec2 q;
  varying vec4 light;
  varying vec4 finish;
`;
const vertex = /* glsl */ `
  attribute vec3 aPosition;
  attribute vec4 aI0; // point, vertical displacement
  attribute vec4 aI1; // width, length, cosine, sine
  attribute vec4 aI2; // plate, crease, phase, bank angle
  attribute vec4 aI3; // ink density, wind, time, distance fade
  uniform mat4 matrix_viewProjection;
  uniform sampler2D uLightMap;
  uniform vec2 uLightScale;
  uniform vec3 uLightLv;
  uniform vec3 uAmbHi;
  uniform vec3 uLampCool;
  uniform vec3 uLampWarm;
  uniform vec3 uTorchPos;
  uniform vec3 uTorchDir;
  uniform float uTorchOn;
  ${sources}
  ${fogSource}
  ${both}
  void main(){
    vec3 w=aI0.xyz;
    q=aPosition.xy;
    vec2 cell=vec2(mod(aI2.x,4.),floor(aI2.x*.25));
    uv=(cell+q*.5+.5)*.25;
    mat2 yaw=mat2(aI1.z,aI1.w,-aI1.w,aI1.z);
    vec2 p=q*aI1.xy*.5;
    float crease=aI2.y, seed=aI2.z;
    float hole=aPosition.z;
    float lift=aI0.w;
    float value=.93;
    if(hole>.5){
      p*=1.19+min(.51,lift*.7);
      w.y+=.0026;
    }else{
      float roll=aI2.w;
      // A compressed spine, bent corner and lifted leading edge.
      // Gusts travel along the road. Only the unpinned side can lift.
      float t=aI3.z;
      float gust=sin(w.x*.89+w.z*.26-2.7*t)+sin(w.z*.63+w.x*.31-1.76*t);
      float flutter=aI3.y*smoothstep(.46,1.89,gust)
              *(.68+.31*sin(t*14.61+seed+q.y*1.19));
      float flap=pow(max(0.,q.x+.13*q.y-.2),2.);
      float dog=max(.0,-q.x-q.y-1.14);
      float bend=abs(q.y)*.024+dog*.155+flap*(.061+.31*flutter);
      float wave=sin(3.1*q.y+seed)*(.5+.5*q.x);
      bend+=.035*(1.+wave);
      float rise=p.x*sin(roll)+min(.061,lift*.295)*wave;
      w.y+=max(.0,lift+rise)+(.0048+seed*.00096)+aI1.x*crease*bend;
      p.x*=cos(roll)*(1.-.162*flap*flutter);
      value=1.+.29*(bend-.13)-.108*step(0.,q.y)+crease*.09*wave;
    }
    w.xz+=yaw*p;
    gl_Position=matrix_viewProjection*vec4(w,1.);
    float lv=clamp(floor((aI0.y+.02)/uLightLv.y),0.,uLightLv.x-1.);
    vec2 tc=w.xz*uLightScale;
    tc.x=clamp(tc.x,uLightLv.z,1./uLightLv.x-uLightLv.z)+lv/uLightLv.x;
    vec3 lm=textureLod(uLightMap,tc,0.).rgb;
    vec3 exposure=.037+uAmbHi*(.375+.27*lm.r)+.562*(lm.g*uLampWarm+lm.b*uLampCool);
    exposure+=vec3(.36,.344,.319)*lm.r*max(uClimate.x,.59*uClimate.y);
    vec3 ray=w-uTorchPos;
    float torch=uTorchOn*smoothstep(.90,.998,dot(uTorchDir,ray)/max(.001,length(ray)))/(1.+.034*dot(ray,ray));
    exposure+=vec3(.562,.535,.454)*torch;
    for(int i=0;i<${IGNITIONS};i++){
      if(i>=uHeatCount)break;
      exposure+=sqrt(hotLight(uHeat[i].xyz-w,i))*.33;
    }
    light=vec4(exposure*(aI3.x*value),air(w));
    finish=vec4(hole,1./(1.+lift*6.),aI3.w,crease);
  }
`;
const fragment = /* glsl */ `
 uniform sampler2D uHandbill;
 uniform vec3 uGrade;
 ${filmResponse}
 uniform vec3 uFogCol;
 ${both}
 void main(){
   if(finish.x>.5){
     float opacity=(1.-smoothstep(.298,1.15,dot(q,q)))*.452;
     gl_FragColor=vec4(.009,.009,.008,opacity*finish.y*finish.z*(1.-light.a));
   }else{
     vec4 paint=texture2D(uHandbill,uv);
     float a=smoothstep(.21,.81,paint.a);
     float fold=exp(-36.*abs(q.y))*.23*finish.w;
     vec3 colour=printFilm(pow(paint.rgb,vec3(1.9))*light.rgb*uGrade*(1.-fold));
     gl_FragColor=vec4(mix(colour,uFogCol,light.a),a*finish.z);
   }
 }
`;
export function makePaperDraw() {
  const material = new pc.ShaderMaterial({
    uniqueName: 'WastePaper',
    attributes: {
      aPosition: pc.SEMANTIC_POSITION,
      aI0: pc.SEMANTIC_ATTR11,
      aI1: pc.SEMANTIC_ATTR12,
      aI2: pc.SEMANTIC_ATTR13,
      aI3: pc.SEMANTIC_ATTR14,
    },
    vertexGLSL: vertex,
    fragmentGLSL: fragment,
  });
  material.cull = pc.CULLFACE_NONE;
  material.blendType = pc.BLEND_NORMAL;
  material.depthWrite = false;
  material.setParameter('uFogOn', 1);
  material.setParameter('uHandbill', canvasTexture(handbills));
  material.update();
  const pos = [-1, -1, 1, 1, -1, 1, 1, 1, 1, -1, 1, 1],
    idx = [0, 1, 2, 0, 2, 3];
  for (let j = 0; j <= 4; j++)
    for (let i = 0; i <= 4; i++) {
      pos.push(i * 0.5 - 1, j * 0.5 - 1, 0);
      if (i < 4 && j < 4) {
        const q = 4 + j * 5 + i;
        idx.push(q, q + 1, q + 6, q, q + 6, q + 5);
      }
    }
  const ent = meshEntity(
    toMesh(device, { pos, idx, col: [], nor: [], uv: [] }, false),
    material,
    undefined,
    'loose papers',
  );
  const mi = ent.render!.meshInstances[0];
  const vb = new pc.VertexBuffer(device, INST_FORMAT, PAPER_LIMIT, { usage: pc.BUFFER_DYNAMIC });
  const buffer = new Float32Array(PAPER_LIMIT * INST_FLOATS);
  mi.setInstancing(vb);
  mi.instancingCount = 0;
  mi.cull = false;
  ent.once('destroy', () => {
    vb.destroy();
    material.destroy();
  });
  app.root.addChild(ent);
  return function upload(field: PaperField, eye: Point) {
    let count = 0;
    for (const s of field.sheets) {
      const x = eye.x - s.x,
        y = eye.y - s.y,
        z = eye.z - s.z;
      const d2 = x * x + z * z + y * y;
      if (d2 > PAPER_RADIUS * PAPER_RADIUS) continue;
      let i = count * INST_FLOATS;
      buffer[i++] = s.x;
      buffer[i++] = s.y;
      buffer[i++] = s.z;
      buffer[i++] = s.lift;
      buffer[i++] = s.size;
      buffer[i++] = s.size * PAGE_ASPECT[s.ink];
      buffer[i++] = Math.cos(s.angle);
      buffer[i++] = Math.sin(s.angle);
      buffer[i++] = s.ink;
      buffer[i++] = s.bend;
      buffer[i++] = s.phase;
      buffer[i++] = s.roll;
      buffer[i++] = s.dirt;
      buffer[i++] = s.gust;
      buffer[i++] = field.time;
      buffer[i++] = Math.min(1, (PAPER_RADIUS * PAPER_RADIUS - d2) / 208);
      if (++count === PAPER_LIMIT) break;
    }
    if (count) vb.setData(buffer);
    mi.instancingCount = count;
    return count;
  };
}
