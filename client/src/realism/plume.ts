// A translucent expansion, one draw per emitter pool. Advection and curl
// happen in the moving sheet. Only the centre samples the illumination grid.
// The stream matches INST_FORMAT. Columns 0 and 1 encode the shape and age,
// column 3 contains the world position, then linear opacity and sRGB tint.
import * as pc from 'playcanvas';
import { fogSource } from './lighting';
import { Forge, M } from './forge';

export const cloudAttribs = {
  aPosition: pc.SEMANTIC_POSITION,
  aShape: pc.SEMANTIC_ATTR11,
  aFlow: pc.SEMANTIC_ATTR12,
  aCentre: pc.SEMANTIC_ATTR14,
  aTint: pc.SEMANTIC_ATTR15,
};
export const cloudVS = /* glsl */ `
attribute vec3 aPosition;
attribute vec4 aShape;
attribute vec4 aFlow;
attribute vec4 aCentre;
attribute vec4 aTint;
uniform mat4 matrix_view;
uniform mat4 matrix_projection;
uniform sampler2D uLightMap;
uniform vec2 uLightScale;
uniform vec3 uLightLv;
uniform vec3 uAmbHi;
uniform vec3 uLampCool;
uniform vec3 uLampWarm;
uniform vec3 uTorchPos;
uniform vec3 uTorchDir;
uniform float uTorchOn;
${fogSource}
varying vec2 q;
varying vec2 wind;
varying vec4 paint;
varying vec4 motion;
void main(){
 vec3 w=aCentre.xyz;
 float lv=clamp(floor((w.y+.01)/uLightLv.y),0.,uLightLv.x-1.);
 vec2 uv=w.xz*uLightScale;
 uv.x=clamp(uv.x,uLightLv.z,1./uLightLv.x-uLightLv.z)+lv/uLightLv.x;
 vec3 lm=textureLod(uLightMap,uv,0.).rgb;
 vec3 light=.132+uAmbHi*(.56+.31*lm.r)+.47*(lm.g*uLampWarm+lm.b*uLampCool);
 vec3 ray=w-uTorchPos;
 float d=length(ray);
 float lamp=uTorchOn*smoothstep(.884,.996,dot(uTorchDir,ray)/max(d,.001))/(1.+.021*d*d);
 light+=vec3(.82,.763,.637)*lamp;
 light=mix(light,vec3(1.),aFlow.z);
 q=aPosition.xy*2.;
 float angle=aShape.z;
 vec2 s=vec2(cos(angle),sin(angle));
 mat2 rot=mat2(s,vec2(-s.y,s.x));
 vec4 view=matrix_view*vec4(w,1.);
 vec2 r=min(aShape.xy,vec2(.48*max(0.,-view.z)));
 view.xy+=rot*(q*r);
 wind=vec2(fract(aShape.w*.571),fract(aShape.w*.1113));
 float haze=air(w);
 paint=vec4(mix(light*aTint.rgb,uFogCol,haze),
    aTint.a*smoothstep(.12,max(.54,.84*max(r.x,r.y)),-view.z)*(1.-haze));
 motion=aFlow;
 gl_Position=matrix_projection*view;
}`;

const cloudFS = /* glsl */ `
uniform sampler2D uWeather;
varying vec2 q;
varying vec2 wind;
varying vec4 paint;
varying vec4 motion;
void main(){
 float t=motion.x;
 vec2 cell=q*(.114+.053*t)+wind;
 vec4 field=texture2D(uWeather,cell);
 vec2 curl=(field.ag-.5)*(.34+.47*t);
 vec4 eddy=texture2D(uWeather,cell*2.84+vec2(.094*t,-.119*t)+curl*.21);
 vec4 grit=texture2D(uWeather,cell*8.78+curl*.83+.1*t);
 float depth=(field.r-.5)*1.62+(eddy.g-.5)*.72+(grit.r-.5)*.46;
 float rr=length(q+curl);
 float col=clamp(.69+depth*.71-.29*rr,0.,1.);
 float density=(1.-smoothstep(.029,.987,rr))*smoothstep(-.176,1.21,.55+depth);
 float cover=(1.-smoothstep(.734,1.,dot(q,q)))*density;
 gl_FragColor=vec4(paint.rgb*(.83+.27*col+.094*q.y),paint.a*cover);
}`;
let dust: pc.ShaderMaterial | undefined;
export function mist() {
  if (!dust) {
    dust = new pc.ShaderMaterial({
      uniqueName: 'Plumes',
      attributes: cloudAttribs,
      vertexGLSL: cloudVS,
      fragmentGLSL: cloudFS,
    });
    dust.blendType = pc.BLEND_NORMAL;
    dust.depthWrite = false;
    dust.cull = pc.CULLFACE_NONE;
    dust.setParameter('uFogOn', 1);
    dust.update();
  }
  return dust;
}
/** A sliver of split laminate. Tapering, broken ends rotate with the instance. */
export function flake() {
  const f = new Forge();
  f.loft(
    [0xf3efdc, M.dye],
    [
      [-0.5, 0.212, 0.109, 0.24, 0.051],
      [-0.258, 0.481, 0.497, 0.015, 0.016],
      [0.305, 0.421, 0.312, -0.031, -0.051],
      [0.5, 0.079, 0.11, -0.311, -0.16],
    ],
    5,
  );
  return f.g;
}
