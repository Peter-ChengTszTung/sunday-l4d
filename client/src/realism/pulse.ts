// A brief, optically additive burst. Elliptic core, secondary pockets of
// flame and expanding flecks, all facing the eye even on moving actors.
import * as pc from 'playcanvas';
import { device, meshEntity, VM, WORLD } from '../gfx';
import { toMesh } from '../geo';

let mesh: pc.Mesh | undefined;
const styles = new Map<boolean, pc.ShaderMaterial>();
const vs = /* glsl */ `
attribute vec3 aPosition;
uniform mat4 matrix_model;
uniform mat4 matrix_viewProjection;
uniform mat4 matrix_view;
uniform mat4 matrix_projection;
uniform vec3 uPulse;
varying vec2 q;
void main(){
  q=aPosition.xy;
  vec4 view=matrix_view*matrix_model*vec4(0.,0.,0.,1.);
  view.xy+=q*uPulse.z;
  gl_Position=matrix_projection*view;
}`;
const fs = /* glsl */ `
uniform vec3 uPulse;
varying vec2 q;
void main(){
  float p=uPulse.x,seed=uPulse.y;
  float a=atan(q.y,q.x);
  float r=length(q);
  float w=sin(a*7.+seed)+.61*cos(a*13.+1.3+seed);
  float j=sin(a*19.-.27+seed)*cos(a*33.+seed)*.41;
  float k=r*(1.72-.53*w-.43*j);
  float f=exp(-k*k*(27.-16.*p));
  float streak=exp(-r*5.5)*(smoothstep(.71,1.4,w+j)+.13);
  float haze=pow(max(1.-r,0.),3.2);
  vec3 flame=mix(vec3(1.,.365,.062),vec3(1.,.93,.64),f);
  vec3 c=vec3(.864,.337,.102)*haze*.623+flame*(2.3*f+.91*streak);
  gl_FragColor=vec4(c*(1.-smoothstep(.1,1.,p))*(1.-smoothstep(.69,1.,r)),0.);
}`;
export function flare(local = false) {
  let mat = styles.get(local);
  if (!mat) {
    mat = new pc.ShaderMaterial({
      uniqueName: 'Flares',
      attributes: { aPosition: pc.SEMANTIC_POSITION },
      vertexGLSL: vs,
      fragmentGLSL: fs,
    });
    mat.blendType = pc.BLEND_ADDITIVE;
    mat.depthWrite = false;
    mat.depthTest = !local;
    mat.cull = pc.CULLFACE_NONE;
    mat.setParameter('uPulse', [0, 0, 0.2]);
    mat.update();
    styles.set(local, mat);
  }
  mesh ??= toMesh(device, {
    pos: [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0],
    nor: [],
    col: [],
    uv: [],
    idx: [0, 1, 2, 0, 2, 3],
  });
  const e = meshEntity(mesh, mat, local ? VM : WORLD, 'pulse');
  e.enabled = false;
  return e;
}
export function burn(e: pc.Entity, t: number, seed: number, radius: number) {
  e.enabled = t < 1;
  if (e.enabled)
    e.render!.meshInstances[0].setParameter('uPulse', [t, seed, radius * (1 + 0.9 * t)]);
}
