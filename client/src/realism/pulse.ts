// A brief, optically additive burst. Elliptic core, secondary pockets of
// flame and expanding flecks, all facing the eye even on moving actors.
import { comfort } from '../gfxsettings';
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
uniform vec4 uPulse;
varying vec2 q;
void main(){
  q=aPosition.xy;
  vec4 view=matrix_view*matrix_model*vec4(0.,0.,0.,1.);
  view.xy+=q*uPulse.z;
  gl_Position=matrix_projection*view;
}`;
const fs = /* glsl */ `
uniform sampler2D uWeather;
uniform vec4 uPulse;
varying vec2 q;
void main(){
  float p=uPulse.x,seed=uPulse.y;
  vec2 uv=fract(seed*vec2(.127,.423))+q*vec2(.353,.262);
  vec4 wind=texture2D(uWeather,uv+vec2(.071*p,-.181*p));
  vec4 detail=texture2D(uWeather,uv*3.141+wind.rg*.365+.136*p);
  vec2 warped=q+.411*(wind.ag-.5)+.139*(detail.rg-.5);
  float r=length(q);
  float radial=length(warped);
  float island=.41*(wind.a-.5)+.59*(detail.r-.5)+.24*(detail.g-.5);
  float hot=.56-.229*p-1.38*radial+island;
  float core=exp(-r*r*62.);
  float glow=exp(-3.46*r)*(1.-p*.47);
  vec3 flame=mix(vec3(1.,.232,.022),vec3(1.,.762,.358),smoothstep(.013,.392,hot));
  vec3 c=vec3(.72,.342,.123)*glow+flame*smoothstep(-.093,.313,hot)*1.146
        +vec3(1.31,1.14,.81)*core;
  gl_FragColor=vec4(c*uPulse.w*(1.-smoothstep(.1,1.,p))*(1.-smoothstep(.69,1.,r)),0.);
}`;
// Shared drive and return for first person, partners and mirror doubles.
export const impulseAt = (k: number) => Math.sin((1 - k) * Math.PI * 1.34) * k * 1.71;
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
    mat.setParameter('uPulse', [0, 0, 0.2, 1]);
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
    e.render!.meshInstances[0].setParameter('uPulse', [
      t,
      seed,
      radius * (1 + 0.614 * t) * (comfort.dim ? 0.52 : 1),
      comfort.flash,
    ]);
}
