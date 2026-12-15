// A shared single-pass soap film. One shell per held infected or
// breathing boss. Interference is a three-band approximation in nm,
// with reduced contrast where several bands fit within one fragment.
import * as pc from 'playcanvas';
import { device, meshEntity } from '../gfx';
import { toMesh, sphere } from '../geo';
const vertexGLSL = /* glsl */ `
attribute vec3 aPosition;
uniform mat4 matrix_model;
uniform mat4 matrix_view; uniform mat4 matrix_projection;
varying vec3 world;
varying vec3 localN;
varying vec3 normalW;
void main(){
  localN=aPosition;
  normalW=transpose(inverse(mat3(matrix_model)))*aPosition;
  world=(matrix_model*vec4(aPosition,1.)).xyz;
  gl_Position=matrix_projection * (matrix_view * vec4(world,1.));
}`;
const fragmentGLSL = /* glsl */ `
uniform vec3 view_position;
uniform vec3 uSunDir;
uniform vec3 uSunCol;
uniform vec3 uAmbHi;
uniform vec3 uAmbLo;
uniform vec3 uFogCol;
uniform vec2 uFogRange;
uniform float uTime;
uniform float uTorchOn;
uniform float uLung;
uniform float uStruck;
uniform vec3 uTorchPos;
uniform vec3 uTorchDir;
uniform sampler2D uWeather;
varying vec3 world;
varying vec3 localN;
varying vec3 normalW;
float soft(float a,float w,float t){
  return smoothstep(a-w,a+w,t);
}
void main(){
  vec3 p=normalize(localN);
  vec3 V=normalize(view_position-world);
  float t=uTime;
  vec2 coord=p.xy+vec2(.613,-.491)*p.z;
  vec4 flow=texture2D(uWeather,.22*coord+vec2(.017,.028)*t);
  vec4 eddy=texture2D(uWeather,.42*coord+.14*flow.rg-vec2(.013,.027)*t);
  float fall=p.y+.127*(flow.r-.494)+.169*(eddy.g-.485);
  float gather=pow(max(0.,.5-.49*fall),2.);
  float thickness=185.+235.*gather+81.*sin(4.2*fall+.831*t+.837*flow.g)+113.*eddy.a+51.*flow.b;
  vec3 N=normalize(normalW+(.029+.031*uLung)*(flow.gbr-.5)+.013*(eddy.arg-.5));
  float c=clamp(dot(N,V),.0,1.);
  float k=1.-c;
  vec3 R=reflect(-V,N);
  float f=.022+.978*k*k*k*k*k;
  // One phase reversal. Snell's law gives the inside angle term.
  float ct=sqrt(1.-(1.-c*c)/1.777);
  float travel=2.*1.333*thickness*ct;
  vec3 phase=6.283185*travel/vec3(630.,535.,462.);
  vec3 bands=.5-.5*cos(phase)*exp(-.176*fwidth(phase));
  vec3 sheen=mix(vec3(.58,.73,.838),bands,.683);
  float lip=smoothstep(.69,.999,k);
  float width=max(.009,.68*fwidth(R.y));
  // Strip lights and blocks silhouetted against the horizon. The
  // reflection moves with eye position, light direction and drainage.
  float facade=sin(12.6*R.x)*sin(11.*R.z);
  float high=soft(.081+.071*facade,width,R.y);
  float pane=soft(.22,width,abs(sin(16.41*R.x+5.*R.z)));
  float block=soft(.04,width,R.y)*(1.-soft(.413,width,R.y));
  float strip=(1.-soft(.042,width+.019,abs(R.y-.309)))*pane*
     soft(.43,.085,.5*R.z+.5);
  float window=block*pane*soft(.681,width,facade);
  float hole=1.-soft(.162,width,abs(R.y+.313));
  vec3 env=mix(.231*uAmbLo+.046,uAmbHi+.152,high);
  env+=vec3(.714,.799,.856)*strip*(.14+.481*window);
  env+=.481*window*vec3(.891,.773,.624);
  env+=hole*.151*uAmbHi;
  float sun=clamp(dot(R,uSunDir),0.,1.);
  float spark=pow(sun,149.)+.174*pow(sun,11.);
  vec3 source=uSunCol*2.13*spark;
  vec3 L=uTorchPos-world;
  float distance2=max(.001,dot(L,L));
  L*=inversesqrt(distance2);
  float beam=uTorchOn*smoothstep(.918,.991,dot(-L,uTorchDir));
  float torch=beam*pow(clamp(dot(R,L),0.,1.),167.)/(1.+.093*distance2);
  vec3 colour=env*(.42+1.13*sheen)+sheen*(.376+1.27*f+.207*uLung);
  colour+=source+vec3(.83,.95,1.)*(.173*uLung+1.37*torch+.55*lip);
  float haze=smoothstep(uFogRange.x,uFogRange.y,length(view_position-world));
  float density=.087+.493*f+.251*lip+.213*uLung+.217*high+.346*strip+.37*window;
  density+=.42*spark+.418*torch;
  float hit=uStruck*uStruck;
  colour=mix(colour,vec3(1.36,1.68,1.74),hit*.893);
  gl_FragColor=vec4(mix(colour,uFogCol,haze),clamp(density+hit*.313,.0,.96)*(1.-haze));
}`;
let mesh: pc.Mesh | undefined, film: pc.ShaderMaterial | undefined;
export function bubble(lung = false) {
  if (!film) {
    mesh = toMesh(device, sphere(46, 32));
    film = new pc.ShaderMaterial({
      uniqueName: 'SoapFilm',
      attributes: { aPosition: pc.SEMANTIC_POSITION },
      vertexGLSL,
      fragmentGLSL,
    });
    film.blendType = pc.BLEND_NORMAL;
    film.depthWrite = false;
    film.cull = pc.CULLFACE_BACK;
    film.setParameter('uStruck', 0);
    film.setParameter('uLung', 0);
    film.update();
  }
  const e = meshEntity(mesh!, film, undefined, 'Soap film');
  if (lung) e.render!.meshInstances[0].setParameter('uLung', 1);
  return e;
}
