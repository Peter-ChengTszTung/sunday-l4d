// Camera-local resolve. The world renders into an RGBA8 target with a
// sampleable depth attachment. It contains display RGB and 1 - reflectivity.
// UI and the separate first-person camera are composited after the world.
import * as pc from 'playcanvas';
import { WIDTH, HEIGHT, residue } from './meniscus';
import { condition, runoff, impairment } from './distress';
import { renderer, quality, shadows } from '../gfx';
import { volume, integrate } from './veil';
import {
  occlusionSamples,
  fogReduction,
  volumeSamples,
  glareReduction,
  type Quality,
} from '../quality-levels';
import { tide } from './tide';
import type { AdaptiveWorld } from './adaptive';

const vertex = /* glsl */ `
attribute vec2 aPosition;
varying vec2 uv;
void main(void) {
  gl_Position=vec4(aPosition,0.,1.);
  uv=aPosition*.5+.5;
}`;

const inputs = /* glsl */ `
varying vec2 uv;
uniform highp sampler2D scene;
uniform highp sampler2D depthImage;
uniform vec4 projection; // horizontal tan, vertical tan, near, far
uniform mat4 eyeWorld;
uniform highp vec4 uLensQuality; // world AO taps, local AO taps, volume taps, glare
uniform vec2 texel;
uniform float uTime;
uniform vec4 uClimate;
float linearZ(vec2 at) {
  float z=textureLod(depthImage,at,0.).r;
  return (projection.z*projection.w)/(projection.w+z*(projection.z-projection.w));
}
vec3 ray(vec2 at){return vec3((at*2.-1.)*projection.xy,-1.);}
vec3 point(vec2 at){
  // Snap the reconstructed ray and the depth fetch to the same texel.
  // A half-resolution uv lies on the boundary between four depth samples.
  vec2 q=(floor(at/texel+.001)+.5)*texel;
  return ray(q)*linearZ(q);
}
float rand(vec2 v){return fract(52.982*(fract(dot(v,vec2(.06711,.00583715)))));}
`;

// Scalable obscurance and a short geometric march against the visible depth
// surface. Reflection rays are traced only on flagged horizontal receivers.
const indirect = /* glsl */ `
${inputs}
uniform highp sampler2D uWeather;
uniform highp vec4 uRayPlan;
${tide}
vec3 ssr(vec3 p,vec3 n,float jitter){
  vec3 d=reflect(normalize(p),n);
  float spacing=.095-.035*p.z;
  float low=spacing*.32, high=low;
  spacing*=uRayPlan.z;
  vec2 at=uv;
  float gap=0.;
  bool hit=false;
  for(int i=0;i<int(uRayPlan.x);i++){
    low=high;
    high+=spacing*(.924+.098*jitter);
    spacing*=uRayPlan.w;
    vec3 q=p+d*high;
    at=.5-.5*q.xy/(q.z*projection.xy);
    if(q.z>-.09||any(lessThan(at,vec2(.001)))||any(greaterThan(at,vec2(.999))))break;
    gap=-q.z-linearZ(at);
    if(gap>0.){
      if(gap<spacing*2.+.37)hit=true;
      break;
    }
  }
  if(!hit)return vec3(0.);
  for(int j=0;j<int(uRayPlan.y);j++){
    float t=(low+high)*.5;
    vec3 q=p+d*t;
    at=.5-.5*q.xy/(q.z*projection.xy);
    gap=-q.z-linearZ(at);
    if(gap>0.)high=t;else low=t;
  }
  vec2 edge=min(at,1.-at);
  float weight=smoothstep(.0,.095,min(edge.x,edge.y))*(1.-smoothstep(.16,.66,abs(gap)));
  vec3 sampleRgb=textureLod(scene,at,0.).rgb;
  return weight*sampleRgb*sampleRgb;
}
void main(void){
  vec3 p=point(uv);
  if(p.z< -82.){gl_FragColor=vec4(0.,0.,0.,1.);return;}
  // Use the neighbour closest in depth to avoid normals made from both
  // sides of a silhouette. Reconstruct in eye space, positive Z toward eye.
  vec3 left=p-point(uv-vec2(texel.x,0.));
  vec3 right=point(uv+vec2(texel.x,0.))-p;
  vec3 down=p-point(uv-vec2(0.,texel.y));
  vec3 up=point(uv+vec2(0.,texel.y))-p;
  vec3 n=normalize(cross(abs(right.z)<abs(left.z)?right:left,abs(up.z)<abs(down.z)?up:down));
  float jitter=rand(floor(gl_FragCoord.xy));
  float theta=jitter*6.283185;
  vec2 rot=vec2(cos(theta),sin(theta));
  float radius=clamp(.47-p.z*.026,.35,1.34);
  vec2 spread=min(vec2(.22),-.5*radius/(p.z*projection.xy));
  float occ=0.;
  for(int i=0;i<int(uLensQuality.x);i++){
    float f=(float(i)+.47+jitter*.39)/uLensQuality.x;
    vec2 at=uv+rot*spread*(.09*f+.91*f*f);
    vec3 d=point(at)-p;
    float dd=dot(d,d);
    float proj=max(0.,dot(d,n)-.005+.0009*p.z);
    occ+=max(0.,proj*inversesqrt(dd+.0007)-.075)*max(0.,1.-dd/(radius*radius));
    rot=mat2(-.737369,.67549,-.67549,-.737369)*rot;
  }
  float ao=clamp(1.-occ*(.187*(12./max(1.,uLensQuality.x))),.39,1.);
  // The colour pass already provides sky, fixture and sun specular,
  // including the moving tide normal. With SSR off, keep that result
  // and the exact occlusion channel. Skip mask, ripples and ray work.
  if(uRayPlan.x==0.){gl_FragColor=vec4(0.,0.,0.,ao);return;}
  float wet=1.-textureLod(scene,uv,0.).a;
  vec3 reflection=vec3(0.);
  vec3 wn=mat3(eyeWorld)*n;
  if(wet>.035 && wn.y>.91 && p.z> -45.){
    vec2 w=(eyeWorld*vec4(p,1.)).xz;
    vec2 ripples=textureLod(uWeather,w*vec2(.68,1.4),max(0.,log2(-p.z)-1.)).ra-.5;
    // Worn tile polish has shallower ripples than open rain puddles.
    ripples*=mix(.26,1.,smoothstep(.27,.53,wet));
    vec3 bumped=normalize(vec3(ripples.x*.072,1.,ripples.y*.145));
    if(wet>.94)bumped=tideNormal(w,max(0.,log2(-p.z)-1.));
    n=transpose(mat3(eyeWorld))*bumped;
    reflection=ssr(p,n,jitter)*(1.-smoothstep(17.,45.,-p.z));
  }
  gl_FragColor=vec4(reflection,ao);
}`;

const threshold = /* glsl */ `
varying vec2 uv;
uniform sampler2D scene;
uniform vec2 texel;
vec3 highlight(vec2 at){
  vec3 c=texture2D(scene,at).rgb;
  return c*c*smoothstep(.71,1.,max(c.r,max(c.g,c.b)));
}
void main(void){
 vec2 t=texel*vec2(1.,-1.);
 gl_FragColor=vec4(.25*(highlight(uv+texel)+highlight(uv-texel)+highlight(uv+t)+highlight(uv-t)),1.);
}`;

const diffusion = /* glsl */ `
varying vec2 uv;
uniform sampler2D highlights;
uniform vec2 texel;
void main(void){
  vec3 sum=vec3(0.);
  vec2 dir=vec2(1.,0.);
  for(int i=0;i<18;i++){
    float f=(float(i)+.5)/18.;
    vec2 p=uv+dir*texel*(4.+f*46.);
    sum+=texture2D(highlights,p).rgb*(1.5-f);
    dir=mat2(-.737369,.67549,-.67549,-.737369)*dir;
  }
  gl_FragColor=vec4(sum/18.,1.);
}`;

// World focus distance in metres. A zero disables the entire title grade,
// including the wide-aperture gather, as soon as a room is entered.
let title = 0;
export function focusTitle(distance: number) {
  title = distance;
}
const develop = /* glsl */ `
${inputs}
uniform sampler2D indirectMap;
uniform sampler2D glow;
uniform sampler2D mistMap;
uniform vec4 uCondition;
uniform vec2 uImpaired;
uniform sampler2D uLiquid;
uniform vec2 uRunoff;
uniform sampler2D uWeather;
uniform float useVolume;
uniform float uTitle;
uniform sampler2D highlights;
// Use five bilinear samples for the central row and column of a separable
// Catmull-Rom filter. Renormalise the omitted corner weights to keep flat
// regions unchanged. Limit edge overshoot in display RGB. The reflection
// mask stays linear and no history crosses frames or appears in the HUD.
uniform float uReconstruct;
vec3 reconstruct(vec3 sourceRGB) {
  vec2 p=uv/texel-.5;
  vec2 f=fract(p);
  vec2 center=floor(p)+.5;
  vec2 left=-.5*f*(1.-f)*(1.-f);
  vec2 right=-.5*f*f*(1.-f);
  vec2 span=1.-left-right;
  vec2 mid=center+f*(.5+f*(2.-1.5*f))/span;
  vec2 lo=left/span, hi=right/span;
  vec3 sum=textureLod(scene,mid*texel,0.).rgb;
  sum+=lo.x*textureLod(scene,vec2(center.x-1.,mid.y)*texel,0.).rgb;
  sum+=hi.x*textureLod(scene,vec2(center.x+2.,mid.y)*texel,0.).rgb;
  sum+=lo.y*textureLod(scene,vec2(mid.x,center.y-1.)*texel,0.).rgb;
  sum+=hi.y*textureLod(scene,vec2(mid.x,center.y+2.)*texel,0.).rgb;
  vec3 delta=sum/(1.+lo.x+lo.y+hi.x+hi.y)-sourceRGB;
  return clamp(sourceRGB+clamp(delta,-.041,.041),0.,1.);
}
void main(void) {
 vec4 orig=texture2D(scene,uv);
 if(uReconstruct>.5)orig.rgb=reconstruct(orig.rgb);
 // The opaque interior is drawn last over ordinary geometry. Its depth is
 // intentionally absent. Do not reconstruct the outside scene through it.
 if(uImpaired.x>.5){
    gl_FragColor=vec4(orig.rgb,1.);return;
 }
 vec2 stepUV=texel*1.38;
 float depth=linearZ(uv);
 vec4 gathered=texture2D(indirectMap,uv)*1.8;
 float num=1.8;
 for(int i=0;i<4;i++){
   vec2 p=uv+stepUV*vec2(i%2==0?-1.:1.,i<2?-1.:1.);
   float w=1.-smoothstep(.0,.016*depth+.014,abs(depth-linearZ(p)));
   gathered+=texture2D(indirectMap,p)*w;
   num+=w;
 }
 gathered/=num;
 vec3 rgb=orig.rgb;
 // Weight the out-of-focus disc by radiance. Reject the near silhouette
 // before the background gather to keep fine hair and shoulder edges.
 if(uTitle>.0){
    float disk=smoothstep(.16,.94,1.-uTitle/depth);
    if(disk>.001){
      vec3 sum=rgb*rgb;
      float total=1.;
      float a=rand(floor(gl_FragCoord.xy))*6.283185;
      vec2 dir=vec2(cos(a),sin(a));
      const mat2 stepAngle=mat2(-.73737,.67549,-.67549,-.73737);
      vec2 aperture=vec2(texel.x/texel.y,1.)*.00532*disk;
      for(int i=0;i<18;i++){
        vec2 at=uv+aperture*dir*sqrt((float(i)+.52)/18.);
        vec3 tap=textureLod(scene,at,0.).rgb;
        float w=smoothstep(uTitle*1.23,uTitle*1.55,linearZ(at));
        w*=1.+6.38*smoothstep(.533,1.04,dot(tap,vec3(.26,.63,.11)));
        sum+=tap*tap*w;total+=w;
        dir=stepAngle*dir;
      }
      rgb=sqrt(sum/total);
    }
 }

 vec3 reflected=gathered.rgb*(1.-orig.a);
 rgb=sqrt(rgb*rgb+reflected*.58);
 // Fine and broad veiling glare. Shadows pick up a little more scattered
 // light than the centre of a tube or a sunlit surface.
 rgb*=mix(.17,1.,gathered.a);
 vec3 bloom=vec3(0.);
 vec3 halo=vec3(0.);
 float night=1.-uClimate.x;
 if(uLensQuality.w>.5){
 vec3 bright=texture2D(highlights,uv).rgb;
 halo=texture2D(glow,uv).rgb;
 vec2 offset=vec2(texel.x,texel.y)*7.;
 for(int i=0;i<4;i++){
    vec2 d=vec2(i%2==0?-1.:1.,i<2?-1.:1.);
    bloom+=texture2D(glow,uv+2.45*offset*d).rgb*.25;
    bright+=texture2D(highlights,uv+.58*offset*d).rgb*.38;
 }
 rgb+=(.065*bright+.21*halo+.154*bloom)*(.52+.74*night)*(1.-rgb*.958);
 }
 ${integrate}
 // Shape the toe and shoulder gently, keeping black fabric legible.
 float l=dot(rgb,vec3(.2126,.7152,.0722));
 rgb=mix(vec3(l),rgb,.94);
 rgb=mix(rgb,rgb*rgb*(3.-2.*rgb),.145);
 rgb+=vec3(.004,.008,.011)*(1.-smoothstep(0.,.34,l));
 vec2 radius=(uv-.5)*vec2(1.22,1.);
 rgb*=1.-smoothstep(.07,.76,dot(radius,radius))*.24;
 if(uTitle>0.){
    float behind=smoothstep(uTitle*1.25,uTitle*2.08,depth);
    float tone=dot(rgb,vec3(.268,.65,.082));
    vec3 film=mix(vec3(tone),rgb,.774);
    film*=mix(vec3(.728,.789,.844),vec3(1.094,1.041,.951),smoothstep(.08,.63,tone));
    film=mix(film,film*film*(3.-2.*film),.529);
    film+=vec3(.007,.019,.021)*(1.-smoothstep(.01,.39,tone));
    rgb=film*(.798+.189*behind)+(.113*halo+.416*bloom)*(1.-film*.95);
    rgb+=vec3(.018,.089,.115)*behind*(1.-smoothstep(.13,.57,tone));
    rgb*=1.-.326*smoothstep(.12,.47,dot(radius,radius));
    rgb+=(rand(gl_FragCoord.xy*2.+floor(uTime*17.))-.5)*.025;
 }
 // Peripheral contrast and focus fail first. The warning overlay is
 // still present when this pass is disabled. Never deflect the reticle.
 float shock=max(uCondition.x,.803*uImpaired.y), loss=uCondition.y;
 float chemical=max(uCondition.z,uCondition.w);
 if(shock+loss+chemical>.002){
    float peripheral=smoothstep(.084,.591,length(radius));
    vec4 liquid=textureLod(uLiquid,vec2(.5,0.)+vec2(uv.x-.5,1.-uv.y)*uRunoff,0.);
    float viscous=liquid.a*uCondition.w;
    float smudge=clamp(shock*.878*peripheral+chemical*.327+.43*viscous+.037*loss,0.,.894);
    vec3 soften=vec3(0.);
    vec2 spread=texel*(1.66+smudge*14.);
    vec2 slip=(textureLod(uWeather,uv*vec2(.34,.19),1.).ag-.5)*spread*(chemical*1.38);
    slip+=(liquid.xy-.5)*vec2(.053*uRunoff.x,.09)*viscous;
    for(int i=0;i<4;i++){
      vec2 stepDir=vec2(i%2==0?-1.:1.,i<2?-1.:1.);
      soften+=.25*textureLod(scene,uv+slip+stepDir*spread,0.).rgb;
    }
    rgb=mix(rgb,soften*.896,smudge);
    float grey=dot(rgb,vec3(.242,.671,.087));
    rgb=mix(rgb,vec3(grey),clamp(.62*loss+.31*shock,0.,.84));
    rgb*=1.-peripheral*(.26*loss+.33*shock);
 }
 float grain=rand(gl_FragCoord.xy+floor(uTime*24.)*19.173)-.5;
 rgb+=grain*(.008+.014*night)*(.47+1.4*l*(1.-l));
 gl_FragColor=vec4(rgb,1.);
}`;

// Optically composite the foreground over the developed world. Premultiplied
// scene edges keep MSAA coverage, with alpha zero for additive flashes. There
// is still no depth interaction with a nearby wall or a teammate.
const foreground = /* glsl */ `
${inputs}
void main(){
  vec4 center=textureLod(scene,uv,0.);
  if(center.a<.001){gl_FragColor=center;return;}
  vec3 p=point(uv);
  if(p.z < -2.){gl_FragColor=center;return;}
  vec3 l=p-point(uv-vec2(texel.x,0.)),r=point(uv+vec2(texel.x,0.))-p;
  vec3 b=p-point(uv-vec2(0.,texel.y)),t=point(uv+vec2(0.,texel.y))-p;
  vec3 u=cross(abs(l.z)<abs(r.z)?l:r,abs(t.z)<abs(b.z)?t:b);
  vec3 n=u*inversesqrt(max(dot(u,u),1.e-18));
  float theta=rand(floor(gl_FragCoord.xy))*6.283185;
  vec2 rot=vec2(cos(theta),sin(theta));
  vec2 spread=min(vec2(.27),-.022/(p.z*projection.xy));
  float blocked=0.;
  float blur=.37+3.27*(1.-smoothstep(.102,.297,-p.z))+.88*smoothstep(.57,1.13,-p.z);
  vec4 colour=center*2.6;
  const mat2 turn=mat2(-.73737,.67549,-.67549,-.73737);
  // Optical focus remains independent of contact shading. Keep the
  // original nine aperture samples even when AO is explicitly off.
  for(int i=0;i<max(9,int(uLensQuality.y));i++){
    if(i<int(uLensQuality.y)){
    float t=(float(i)+.65)/uLensQuality.y;
    vec3 v=point(uv+rot*spread*(.043+t*t))-p;
    float d=dot(v,v);
    float omega=max(0.,dot(v,n)-.00035)*inversesqrt(d+.0000003);
    blocked+=min(omega,.83)*(1.-smoothstep(.00023,.0043,d))*(1.05-.21*t);
    }
    float t=(float(i)+.65)/16.;
    if(i<9) colour+=textureLod(scene,uv+texel*rot*blur*sqrt(.234+t*1.7),0.);
    rot=turn*rot;
  }
  colour/=11.6;
  float visibility=max(.419,1.-blocked*(.101*(16./max(1.,uLensQuality.y))));
  vec3 c=colour.rgb*visibility;
  float a=colour.a;
  float lum=dot(c,vec3(.2126,.7152,.0722));
  c=mix(vec3(lum),c,.861);
  c=mix(c,c*c*(3.-2.*c),.214);
  vec2 st=(uv-.5)*vec2(1.22,1.);
  c*=1.-smoothstep(.07,.76,dot(st,st))*.24;
  c+=a*vec3(.002,.006,.009)*(1.-smoothstep(0.,.34,lum));
  float grain=rand(gl_FragCoord.xy+floor(uTime*24.)*19.173)-.5;
  c+=a*grain*(.014+.011*(1.-uClimate.x));
  gl_FragColor=vec4(c,a);
}
`;

export function installLens(
  app: pc.Application,
  entity: pc.Entity,
  local = false,
  orbit?: () => number,
  adaptive?: AdaptiveWorld,
) {
  if (!local) shadows.attach(entity, orbit);
  const d = app.graphicsDevice,
    camera = entity.camera!;
  const params = new URLSearchParams(location.search);
  if (params.get('post') === '0') return;
  const reduced = matchMedia('(pointer: coarse)').matches || params.get('post') === 'low';
  if (local) {
    if (reduced || params.get('focus') === '0') return;
    camera.clearColor = new pc.Color(0, 0, 0, 0);
    camera.clearColorBuffer = true;
  }
  const image = (name: string, w: number, h: number, depth = false) =>
    new pc.Texture(d, {
      name,
      width: w,
      height: h,
      mipmaps: false,
      format: depth ? pc.PIXELFORMAT_DEPTH : pc.PIXELFORMAT_RGBA8,
      addressU: pc.ADDRESS_CLAMP_TO_EDGE,
      addressV: pc.ADDRESS_CLAMP_TO_EDGE,
      minFilter: depth ? pc.FILTER_NEAREST : pc.FILTER_LINEAR,
      magFilter: depth ? pc.FILTER_NEAREST : pc.FILTER_LINEAR,
    });
  const target = (name: string, divisor: number, depth = false) => {
    const w = Math.max(1, Math.floor(d.width / divisor)),
      h = Math.max(1, Math.floor(d.height / divisor));
    return new pc.RenderTarget({
      colorBuffer: image(name, w, h),
      depthBuffer: depth ? image('World depth', w, h, true) : undefined,
      samples: depth ? renderer.sceneSamples : 1,
      // The first post pass needs both attachments together. Leave the
      // multisample camera target intact until that single WebGL2 blit.
      autoResolve: !depth,
      depth,
    });
  };
  let frame = target(local ? 'Foreground' : 'World colour and reflection mask', 1, true);
  const div = reduced ? 3 : 2;
  const mist = local || reduced || params.get('haze') === '0' ? null : target('Inscatter', 4);
  const contact = local ? null : target('Contact and reflections', div);
  const highlights = local ? null : target('Highlights', 4),
    bloom = local ? null : target('Glare', 8);
  const pass = (name: string, fragmentGLSL: string, dest: pc.RenderTarget | null) => {
    const p = new pc.RenderPassShaderQuad(d);
    p.name = name;
    p.shader = pc.ShaderUtils.createShader(d, {
      uniqueName: name,
      attributes: { aPosition: pc.SEMANTIC_POSITION },
      vertexGLSL: vertex,
      fragmentGLSL,
    });
    p.init(dest);
    return p;
  };
  const stages = local
    ? [pass('Foreground', foreground, null)]
    : [
        pass('Indirect', indirect, contact),
        ...(mist ? [pass('Fog', inputs + volume, mist)] : []),
        pass('Highlights', threshold, highlights),
        pass('Diffusion', diffusion, bloom),
        pass('Develop', develop, null),
      ];
  if (local)
    stages[0].blendState = new pc.BlendState(
      true,
      pc.BLENDEQUATION_ADD,
      pc.BLENDMODE_ONE,
      pc.BLENDMODE_ONE_MINUS_SRC_ALPHA,
    );
  const projection = new Float32Array(4),
    texel = new Float32Array(2);
  const scene = d.scope.resolve('scene'),
    depth = d.scope.resolve('depthImage');
  const proj = d.scope.resolve('projection'),
    view = d.scope.resolve('eyeWorld');
  const invSize = d.scope.resolve('texel'),
    reconstruction = d.scope.resolve('uReconstruct'),
    health = d.scope.resolve('uCondition'),
    restraint = d.scope.resolve('uImpaired'),
    focus = d.scope.resolve('uTitle');
  const ray = d.scope.resolve('uRayPlan');
  const lens = d.scope.resolve('uLensQuality');
  const taps = new Float32Array(4);
  const glow = d.scope.resolve('glow'),
    peaks = d.scope.resolve('highlights'),
    ambient = d.scope.resolve('indirectMap');
  const liquid = d.scope.resolve('uLiquid'),
    stretch = d.scope.resolve('uRunoff');
  let fluid: pc.Texture | undefined;
  const scatter = d.scope.resolve('mistMap'),
    veil = d.scope.resolve('useVolume');
  const size = (width: number, height: number) => {
    for (const [rt, factor] of [
      [frame, 1],
      [contact, div],
      [mist, fogReduction[quality.value.fog]],
      [highlights, glareReduction[quality.value.bloom]],
      [bloom, 2 * glareReduction[quality.value.bloom]],
    ] as const) {
      rt?.resize(Math.max(1, Math.floor(width / factor)), Math.max(1, Math.floor(height / factor)));
    }
    texel[0] = 1 / frame.width;
    texel[1] = 1 / frame.height;
  };
  const resize = () => size(d.width, d.height);
  if (adaptive) adaptive.bind(app, entity, size);
  else {
    resize();
    d.on('resizecanvas', resize);
  }
  camera.renderTarget = frame;
  camera.afterPasses.push(...stages);
  function configure(q: Readonly<Quality>, previous?: Readonly<Quality>) {
    if (frame.samples !== renderer.sceneSamples) {
      // Colour and depth textures are single-sample resolve destinations.
      // Keep their bindings and replace only the multisample framebuffer.
      const next = new pc.RenderTarget({
        colorBuffer: frame.colorBuffer,
        depthBuffer: frame.depthBuffer,
        samples: renderer.sceneSamples,
        autoResolve: false,
        depth: true,
      });
      camera.renderTarget = next;
      frame.destroy();
      frame = next;
    }
    taps[0] = occlusionSamples[q.occlusion];
    taps[1] = Math.round((taps[0] * 4) / 3);
    taps[2] = mist || local ? volumeSamples[q.fog] : 0;
    taps[3] = q.bloom === 'off' ? 0 : 1;
    if (local) return;
    if (q.fog !== previous?.fog || q.bloom !== previous.bloom) {
      for (const stage of stages) {
        if (stage.name === 'Fog') stage.enabled = taps[2] > 0;
        if (stage.name === 'Highlights' || stage.name === 'Diffusion') stage.enabled = taps[3] > 0;
      }
      size(frame.width, frame.height);
    }
  }
  configure(quality.value);
  const stop = quality.onChange(configure);
  stages[0].onBefore = () => {
    if (frame.samples > 1) frame.resolve(true, true);
    projection[1] = Math.tan((camera.fov * Math.PI) / 360);
    projection[0] = (projection[1] * d.width) / d.height;
    projection[2] = camera.nearClip;
    projection[3] = camera.farClip;
    proj.setValue(projection);
    invSize.setValue(texel);
    scene.setValue(frame.colorBuffer);
    depth.setValue(frame.depthBuffer);
    view.setValue(entity.getWorldTransform().data);
    lens.setValue(taps);
    if (local) return;
    ray.setValue(quality.rayPlan);
    reconstruction.setValue(frame.width < d.width || frame.height < d.height ? 1 : 0);
    focus.setValue(title);
    health.setValue(condition);
    restraint.setValue(impairment);
    stretch.setValue(runoff);
    if (condition[3] > 0 && !fluid) {
      fluid = new pc.Texture(d, {
        name: 'Residue',
        width: WIDTH,
        height: HEIGHT,
        format: pc.PIXELFORMAT_RGBA8,
        mipmaps: false,
        minFilter: pc.FILTER_LINEAR,
        magFilter: pc.FILTER_LINEAR,
        addressU: pc.ADDRESS_CLAMP_TO_EDGE,
        addressV: pc.ADDRESS_CLAMP_TO_EDGE,
        levels: [residue().normal],
      });
    }
    liquid.setValue(fluid ?? contact!.colorBuffer);
    veil.setValue(taps[2] > 0 ? 1 : 0);
    scatter.setValue(mist?.colorBuffer ?? contact!.colorBuffer);
    peaks.setValue(highlights!.colorBuffer);
    ambient.setValue(contact!.colorBuffer);
    glow.setValue(bloom!.colorBuffer);
  };
  entity.once('destroy', () => {
    stop();
    if (!adaptive) d.off('resizecanvas', resize);
    fluid?.destroy();
    for (const stage of stages) stage.destroy();
    for (const rt of [frame, contact, highlights, bloom, mist]) {
      if (!rt) continue;
      rt.destroyTextureBuffers();
      rt.destroy();
    }
  });
}
