// Integrate inscatter from the local light grid, the directional key
// and forward torch. Evaluated at quarter resolution, with the length
// of the scene ray stored in A for depth-aware reconstruction.
import { gridUniforms } from './gridlights';
import { shadowCode } from './shadows';
export const volume = /* glsl */ `
${gridUniforms}
${shadowCode}
uniform sampler2D uLightMap;
uniform sampler2D uWeather;
uniform vec2 uLightScale;
uniform vec3 uLightLv;
uniform vec3 uTorchPos;
uniform vec3 uTorchDir;
uniform float uTorchOn;
uniform vec3 uSunDir;
uniform vec3 uSunCol;
uniform vec3 uLampWarm;
uniform vec3 uLampCool;
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
float forwardScatter(float cosine){return .22+1.38*pow(sat(cosine),6.);}
float illuminated(highp sampler2DShadow map,mat4 clip,vec3 p){
  vec4 h=clip*vec4(p,1.);
  vec3 uvw=h.xyz/max(.001,h.w);
  return max(max(abs(uvw.x),abs(uvw.y)),abs(uvw.z))<1.?texture(map,uvw*.5+.5):1.;
}
void main(void){
  vec3 viewRay=mat3(eyeWorld)*ray(uv);
  vec3 origin=eyeWorld[3].xyz;
  vec3 d=normalize(viewRay);
  float depth=linearZ(uv);
  float stop=min(34.,length(viewRay)*depth);
  float width=stop/max(1.,uLensQuality.z);
  vec3 column=vec3(0.);
  float shift=rand(gl_FragCoord.xy);
  float skylight=forwardScatter(dot(d,uSunDir));
  vec3 clearSun=uSunCol*skylight;
  vec2 grid=vec2(textureSize(uLightGrid,0).xy)*vec2(1./uLightLv.x,.2);
  vec3 flame=vec3(.94,.923,.786);
  float headlight=.0;
  // The cold ground layer gathers only in open air below the camera
  // sightline. Two advected fields give it a ragged leading edge.
  vec3 driftColour=mix(vec3(.479,.772,1.),vec3(1.,.779,.644),uClimate.y);
  driftColour+=uClimate.z*vec3(.083,.042,.019);
  float damp=1.-uClimate.x;
  float lowMist=0.;

  if(uTorchOn>.5)headlight=.78*smoothstep(.875,.976,dot(d,uTorchDir));
  if(uLightCount==0){gl_FragColor=vec4(0.,0.,0.,1.);return;}
  for(int i=0;i<int(uLensQuality.z);i++){
    float t=(float(i)+shift)*width;
    vec3 p=origin+d*t;
    vec2 tile=floor(p.xz*.5);
    if(any(lessThan(tile,vec2(0.)))||any(greaterThanEqual(tile,grid)))continue;
    float lv=clamp(floor(p.y/uLightLv.y),0.,uLightLv.x-1.);
    vec2 lightUV=p.xz*uLightScale+vec2(lv/uLightLv.x,.0);
    vec4 field=textureLod(uLightMap,lightUV,0.);
    float sky=field.r;
    float slab=max(0.,lv-floor(.5+3.*(1.-field.a)));
    vec2 wave=p.xz*.059+p.y*vec2(.016,-.037)+uTime*vec2(.003,-.0012);
    vec4 noise=textureLod(uWeather,wave,1.5);
    if(damp>.5 && sky>.059 && t>4. && p.y<3.18){
      vec2 ground=p.xz*vec2(.022,.028)+uTime*vec2(-.0043,.0027);
      vec4 frost=textureLod(uWeather,ground+noise.rg*.043+p.y*vec2(.018,-.024),1.21);
      float moisture=.57*frost.r+.25*frost.a+.18*noise.g;
      float cap=.027+2.81*smoothstep(.408,.696,moisture);
      float plume=1.-smoothstep(cap*.39,cap+.12,p.y);
      lowMist+=plume*smoothstep(.391,.682,moisture)*sky*width*smoothstep(4.,11.,t);
    }
    float density=max(.12,.62+1.34*(noise.g-.48)+.41*(noise.a-.5));
    density*=mix(.83,1.32*exp2(-max(0.,p.y)*.186),sky);
    density*=exp2(-t*.065);
    // The key contributes shafts through windows in cut geometry,
    // tree canopies and along the edges of street awnings.
    float sun=0.;
    if(sky>.05&&uShadowStep.x>0.)sun=illuminated(uKeyDepth,uKeyClip,p)*sky;
    vec3 light=clearSun*sun*(.341+.48*uClimate.y);
    ivec2 cell=ivec2(tile.x+slab*grid.x,tile.y*5.);
    // The first two slots have the highest potential at this cell.
    if(field.g+field.b>.01){
      for(int j=0;j<2;j++){
        vec4 lamp=floor(texelFetch(uLightGrid,cell+ivec2(0,j),0)*255.+.5);
        int a=int(lamp.a),kind=a>>5;
        if(a==0)break;
        float height=float(int(lamp.b)&63)*.125;
        vec3 center=vec3((tile.x+.5)*2.+(lamp.r-128.)*.125,slab*uLightLv.y+height,(tile.y+.5)*2.+(lamp.g-128.)*.125);
        vec3 v=center-p;
        float sqr=dot(v,v);
        if(sqr>45.)continue;
        bool marker=kind>=3&&kind<=5;
        vec3 colour=kind==2?uLampWarm:kind==1||kind==5?vec3(1.96,1.01,.438):kind==3?vec3(2.52,.362,.112):kind==4?vec3(.31,1.01,1.12):uLampCool;
        float contribution=float(a&31)*(1./24.);
        if(kind==6)contribution*=current(uTime);
        vec3 inc=v*inversesqrt(.0001+sqr);
        float aperture=marker?1.:smoothstep(.189,.789,inc.y);
        aperture+=.068;
        float focussed=mix(.23,1.,aperture)*forwardScatter(dot(d,inc));
        if(uShadowStep.y>0.&&distance(center,uPoolOrigin)<.224)focussed*=.081+.919*illuminated(uPoolDepth,uPoolClip,p);
        float fall=marker?sq(sat(1.-sqr*.141)):sq(sat(1.-sqr*.021));
        float radius=marker?.325:1.48;
        float scatter=(focussed*1.66+.17*aperture*max(dot(inc,d),0.))*fall/(radius+sqr);
        light+=colour*contribution*scatter*(marker?.61:2.76);
      }
    }
    if(headlight>.001&&t<13.){
      float visible=uShadowStep.z>.0?illuminated(uBeamDepth,uBeamClip,p):1.;
      light+=flame*visible*headlight*min(1.,t)*sq(1.-t/13.);
    }
    column+=light*density*width;
  }
  column+=driftColour*lowMist*(.255+.121*uClimate.z+.271*uClimate.y);
  float scale=(.146-.053*uClimate.x)+.042*uClimate.z;
  gl_FragColor=vec4(1.-exp(-column*scale),sqrt(min(depth,40.)*.025));
}
`;
export const integrate = /* glsl */ `
  if(useVolume>.5){
    vec2 sz=vec2(textureSize(mistMap,0)),t=uv*sz-.5;
    vec2 start=(floor(t)+.5)/sz,local=fract(t);
    float metric=sqrt(min(depth,40.)*.025);
    vec3 airLight=vec3(0.);
    float accum=.012;
    for(int i=0;i<4;i++){
      vec2 k=vec2(i%2,i/2);
      vec4 beam=textureLod(mistMap,start+k/sz,0.);
      vec2 w=mix(1.-local,local,k);
      float a=(w.x*w.y+.115)/(1.+314.*pow(abs(beam.a-metric),2.));
      airLight+=beam.rgb*a;
      accum+=a;
    }
    airLight/=accum;
    rgb+=airLight*(.36-.154*uClimate.x)*(1.-rgb*.961);
  }
`;
