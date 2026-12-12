// Interior pass for a captured survivor. No sky, room depth, silhouettes
// or ground shadows should be visible through this surface. Ambient
// pressure and hits come from the same boss/snapshot events as Classic.
import * as pc from 'playcanvas';

// The material uses a continuous spherical field. Every fold and fibre
// is a function of direction. Use the derivatives of the deformed surface,
// not the normals of the low-poly proxy. No seams at the rear or poles.
const vertexGLSL = /* glsl */ `
  attribute vec3 aPosition;
  uniform mat4 matrix_model;
  uniform mat4 matrix_view; uniform mat4 matrix_projection;
  varying vec3 vShell;
  void main(void){
    vShell=aPosition;
    gl_Position=matrix_projection * (matrix_view * (matrix_model*vec4(aPosition,1.)));
  }`;
const fragmentGLSL = /* glsl */ `
  uniform highp sampler2D uWeather;
  uniform highp sampler2D uAggregate;
  uniform vec3 uPressure;
  varying vec3 vShell;
  void main(void){
    float t=uPressure.x, arc=uPressure.y, rupture=uPressure.z;
    vec3 ray=normalize(vShell);
    vec2 q=ray.xy*.729+ray.z*vec2(.366,-.357);
    vec4 lobes=texture2D(uWeather,q*.576);
    vec3 p=ray+lobes.arg*.078;
    float beat=.54+.46*sin(p.y*6.2+t*5.1);
    float rise=p.y+.116*sin(p.z*6.4+p.y*2.7)+.069*sin(p.x*8.1);
    float meander=rise*18.42+beat*.55+lobes.g*3.76;
    float ripple=sin(meander);
    float rib=1.-sqrt(abs(ripple)*.991+.009);
    vec2 curl=vec2(rise*.35+ray.x*.815,ray.z*.81+rise*.939);
    vec4 fibres=texture2D(uWeather,curl*vec2(1.46,2.1)+.033*ripple);
    vec4 grain=texture2D(uAggregate,q*3.83+fibres.aa*.096);
    float roundness=.025*(lobes.r-.5)+.073*(1.-rib)+.021*fibres.a+.00031*grain.b;
    vec3 w=ray*(1.064-roundness);
    vec3 n=cross(dFdx(w),dFdy(w));
    n=n*inversesqrt(max(1.e-15,dot(n,n)));
    if(dot(n,ray)>0.)n=-n;
    // A film skims the low side and creeps up the folds on every beat.
    float level=ray.y+.451+.029*sin(t*1.84+ray.x*6.2+ray.z*5.43)+.034*(fibres.g-.5);
    float wet=1.-smoothstep(-.02,.006,level);
    float rim=exp(-abs(level)*174.);
    vec3 fr=texture2D(uWeather,curl*vec2(3.28,.711)+fibres.ag*.037+vec2(.024*t,0.)).agr;
    vec3 shimmer=vec3(.5-fr.x,.5-fr.y,.5-fr.z);
    n=normalize(n+shimmer*(.37+.945*wet));
    vec3 lamp=normalize(vec3(.604,.57,-.603)-ray*.728);
    float lit=max(0.,dot(n,lamp));
    float spec=pow(max(0.,dot(n,normalize(lamp-ray))),61.);
    float fine=pow(max(0.,dot(n,normalize(vec3(.22,.86,-.31)-ray*2.))),119.);
    float depth=max(.12,1.-.785*rib-.309*lobes.a);
    float veins=1.-.48*max(fibres.b,lobes.b*.76);
    vec3 shade=mix(vec3(.105,.025,.033),vec3(.684,.222,.172),smoothstep(.18,.825,lobes.g+.238*fr.z));
    vec3 film=mix(vec3(.089,.079,.031),vec3(.458,.379,.177),clamp(.47*lit+.522*fr.z,0.,1.));
    vec3 tissue=shade*veins*depth*(.557+lit*.683+beat*.198);
    vec3 c=mix(tissue,film,wet)+vec3(.742,.639,.526)*rim*.537;
    c+=(.19+.606*lit)*vec3(1.,.841,.728)*(.258*spec+.41*fine)*(.572+grain.g)*(1.-.682*rib);
    // The broken patches transmit progressively more light with damage.
    float leaks=smoothstep(.532,1.034,lobes.g*.68+fibres.r*.584+fibres.b*.32);
    c+=vec3(1.,.59,.397)*leaks*(rupture*.725+arc*.318)*(.48+.52*lit);
    c+=arc*vec3(.104,.057,.036)*depth;
    c*=.86+.29*grain.b;
    gl_FragColor=vec4(c,1.);
  }`;

export function interior() {
  const m = new pc.ShaderMaterial({
    uniqueName: 'RibbedInterior',
    attributes: { aPosition: pc.SEMANTIC_POSITION },
    vertexGLSL,
    fragmentGLSL,
  });
  m.blendType = pc.BLEND_NORMAL;
  m.depthWrite = false;
  m.depthTest = false;
  m.update();
  return m;
}
