import { fogSource } from './lighting';

// Both reflection rays and direct specular use the same moving slope. The
// three capillary scales move independently of the deeper incoming swell.
// Derivatives are evaluated in metres so the apparent speed is independent
// of the projection and the level's water footprint.
export const tide = /* glsl */ `
  vec3 tideNormal(vec2 p,float l){
    vec2 slow=p*.148+vec2(.023,.011)*uTime;
    vec4 swell=textureLod(uWeather,slow,max(l-1.,0.));
    vec2 near=p*vec2(.45,.91)+vec2(-.059,.106)*uTime;
    vec2 far=p.yx*vec2(.72,1.82)-vec2(.046,.111)*uTime;
    vec2 chop=textureLod(uWeather,near+swell.ga*.21,l).rg-.5;
    vec2 wind=textureLod(uWeather,far+chop*.17,l+.9).gr-.5;
    vec2 grad=vec2(.014,.037)*cos(dot(p,vec2(.84,1.79))+uTime*1.11+swell.r*3.6);
    grad+=(swell.rb-.5)*vec2(.085,.022)+vec2(.18,.39)*chop+vec2(.105,.23)*wind;
    return normalize(vec3(grad.x,1.,grad.y));
  }`;

export const waterFragment = /* glsl */ `
#ifdef OCCLUDER_PASS
 void main(){gl_FragColor=vec4(1.);}
#else
  ${fogSource}
  varying vec3 vW;
  varying float vShore;
  varying float vShelf;
  uniform float uTime;
  uniform vec3 uSunDir;
  uniform vec3 uSunCol;
  uniform vec3 uLampWarm;
  uniform vec3 uLampCool;
  uniform sampler2D uLightMap;
  uniform sampler2D uWeather;
  uniform vec2 uLightScale;
  ${tide}
  void main(){
    vec2 p=vW.xz;
    float day=uClimate.x;
    vec3 view=normalize(view_position-vW);
    float l=clamp(log2(max(.1,distance(view_position,vW)))-1.,0.,6.);
    vec3 n=tideNormal(p,l);
    vec3 r=reflect(-view,n);
    float f=.043+.86*pow(1.-clamp(dot(n,view),0.,1.),4.);
    vec4 stain=texture2D(uWeather,p*.19+.008*uTime);
    vec4 ripples=texture2D(uWeather,p*1.75+n.xz*1.26+.053*uTime);
    float surf=smoothstep(.47,.95,vShore-.28*stain.r+n.z*.93+.06*sin(uTime*1.63+p.y));
    float foam=smoothstep(.43,.79,ripples.r*.67+stain.g*.33+surf*.27)*surf;
    float column=1.-vShelf+vW.y;
    float broken=column+.141*(ripples.b-.43)+.19*(stain.a-.51)+.038*sin(27.*column+uTime*2.);
    float bubble=1.-smoothstep(.016,.214,broken);
    float tide=max(0.,1.-smoothstep(.34,.83,column));
    float foamLine=bubble*smoothstep(.34,.61,ripples.a*.48+stain.r*.34+ripples.r*.18+.23*bubble-.05);
    float eddy=tide*(1.-smoothstep(.041,.151,abs(broken-.224+.131*sin(p.x*.5+p.y*.61+uTime*1.44))));
    float wave=clamp(.76*foamLine+.58*eddy*smoothstep(.32,.58,ripples.r),0.,1.);
    foam=mix(foam*.38,wave,smoothstep(.07,.49,vShelf))*mix(.16,.97,day);
    vec3 deep=mix(vec3(.018,.056,.066),vec3(.048,.217,.219),day);
    deep*=.68+.64*stain.g;
    deep=mix(deep,vec3(.071,.263,.241)*(.44+.58*day),tide);
    float shallow=1.-smoothstep(.083,.446,column);
    vec3 sediment=mix(vec3(.109,.092,.067),vec3(.303,.241,.132),day);
    deep=mix(deep,sediment*(.59+.71*stain.r),.89*shallow);
    vec3 sky=mix(uFogCol*1.07,mix(vec3(.104,.168,.223),vec3(.31,.56,.74),day),smoothstep(-.1,.49,r.y));
    float sun=clamp(dot(uSunDir,r),0.,1.);
    vec3 sparkle=(pow(sun,80.)*.39+pow(sun,873.)*1.91)*uSunCol;
    vec2 lp=p*uLightScale;
    vec2 lamp=texture2D(uLightMap,lp+r.xz*4.3*uLightScale/max(.15,r.y)).gb;
    vec3 spill=(uLampWarm*pow(lamp.x,4.)+uLampCool*pow(lamp.y,4.))*.47;
    vec3 c=mix(deep,sky,.22+.78*f)+spill*(.09+.91*f)+sparkle;
    c=mix(c,mix(vec3(.41,.43,.46),vec3(.86,.92,.93),day),foam);
    // Reserve very low alpha for water. The post pass uses it to choose
    // the matching dynamic normal instead of the asphalt roughness field.
    gl_FragColor=vec4(fogged(c,vW),.015);
  }
#endif
`;
