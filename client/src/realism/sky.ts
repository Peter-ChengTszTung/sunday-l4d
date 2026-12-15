import { rangeLight } from './orography';
// Wet streets get a low, fast-moving overcast. Broken high clouds pick up
// the warm limb of the sun on the east-bound part of the route.
// Cast the low deck onto receivers using the same drift, field and
// projection as the sky. Metres in world space keep the shade still
// when the player turns or walks through a cloud break.
export const projectedCloud = /* glsl */ `
  vec2 lowDeck(vec3 origin,vec3 dir){
    vec2 base=dir.xz/(.16+max(0.,dir.y));
    vec2 motion=vec2(.00091,.00061)*uTime;
    return (origin.xz/83.+(1.-origin.y/83.)*base)*vec2(.283,.221)+motion*2.67;
  }
  vec2 cloudCover(vec2 down,float blur){
    vec4 fluid=textureLod(uWeather,down,blur);
    vec4 curls=textureLod(uWeather,down*3.48+.126*fluid.gr,blur+1.05);
    float murk=.49*fluid.r+.38*curls.g+.13*fluid.a;
    return vec2(murk,smoothstep(.412,.671,murk+.061*uClimate.z+.017*uClimate.x));
  }
`;
export const skyFragment = /* glsl */ `
  varying vec3 vDir;
  uniform vec3 uHaze;
  uniform vec4 uBank;
  uniform vec2 uBankDir;
  uniform float uTime;
  uniform sampler2D uWeather;
  uniform vec3 uSunDir;
  uniform vec4 uClimate;

  uniform vec3 view_position;
  ${projectedCloud}
  ${rangeLight}
  float cloud(vec2 p) {
    vec4 layer=texture2D(uWeather,p);
    vec4 detail=texture2D(uWeather,p*3.61+layer.ga*.06);
    vec4 wisp=texture2D(uWeather,p*12.63);
    return layer.r*.5+detail.r*.28+layer.g*.11+wisp.g*.11;
  }
  void main(void) {
    vec3 d=normalize(vDir);
    float day=uClimate.x,sunrise=uClimate.y,rain=uClimate.z;
    float h=max(.0,d.y);
    vec3 horizon=uHaze;
    vec3 zenith=mix(vec3(.038,.069,.108),vec3(.102,.284,.435),day);
    vec3 mid=mix(vec3(.091,.151,.219),vec3(.387,.576,.691),day);
    zenith=mix(zenith,vec3(.124,.196,.255),sunrise);
    mid=mix(mid,vec3(.62,.51,.448),sunrise);
    float sunDot=max(dot(d,uSunDir),0.);
    vec3 col=mix(mid,zenith,smoothstep(.12,.9,h));
    float q=1.-sunDot;
    vec3 warmth=mix(vec3(.34,.495,.655),vec3(1.,.91,.71),day);
    warmth=mix(warmth,vec3(1.2,.615,.289),sunrise);
    col+=warmth*(.24+.48*sunrise)*exp(-q*4.);
    vec2 drift=vec2(.00091,.00061)*uTime;
    vec2 plane=d.xz/(.12+h)*vec2(.132,.175);
    vec2 p=plane+drift;
    float n=cloud(p);
    float light=cloud(p+uSunDir.xz*.024);
    float density=smoothstep(.382,.69,n+.074*rain);
    float a=smoothstep(.05,.22,h);
    vec3 darkCloud=mix(vec3(.055,.089,.128),vec3(.38,.472,.511),day);
    vec3 white=mix(vec3(.188,.254,.34),vec3(.858,.875,.866),day);
    vec3 vapour=mix(darkCloud,white,clamp(.9-density*.94+(n-light)*2.5,0.,1.));
    vapour+=warmth*exp(-q*9.)*(1.-density*.84)*.51;
    col=mix(col,vapour,density*.96);
    // The lower deck advances across the higher, sheared cloud layer.
    // Its lit edge, transmitted skylight and extinction use one thickness.
    vec2 down=lowDeck(view_position*day,d);
    vec2 bankSample=cloudCover(down,0.);
    float murk=bankSample.x, cover=bankSample.y;
    float silver=clamp(.76-.67*cover+1.76*(murk-texture2D(uWeather,down+uSunDir.xz*.024).r),0.,1.);
    vec3 scud=mix(.89*darkCloud,white,.56*silver+.18*light);
    scud+=warmth*exp(-q*12.)*.18*silver;
    float edge=smoothstep(.033,.113,h);
    col=mix(col,scud,cover*edge*(.54+.39*rain));
    float night=1.-max(day,sunrise);
    if(night>.5){
      float glow=pow(max(.0,sin(7.197*d.x+3.61*d.z+.11)+.31),2.)*.35;
      float under=exp(-abs(h-.124)*6.34)*(.47+.53*density)*(.24+glow);
      col+=mix(vec3(.114,.052,.029),vec3(.046,.076,.104),rain)*under*(.94+.21*murk);
    }
    // Smooth angular aureole. The cooler, softer lunar disc shows
    // texture and falls nearly dark under the lower cloud layer.

    float transmittance=(1.-.97*density)*(1.-.91*cover)*(1.-.66*night);
    col+=warmth*transmittance*(.49*exp(-q*69.)+.53*exp(-q*780.));
    vec3 east=normalize(cross(vec3(0.,1.,0.),uSunDir));
    vec3 north=cross(uSunDir,east);
    vec2 disc=vec2(dot(d,east),dot(d,north))*65.;
    float maria=textureLod(uWeather,disc*.43,2.).g;
    float corona=1.-smoothstep(.71,1.+.17*night,length(disc));
    float occult=clamp(1.-.746*rain-.36*cover,.073,1.);
    float orbit=mix(2.86,occult*(2.7+1.7*maria),night);
    col+=warmth*transmittance*corona*step(.989,sunDot)*orbit;
    float bank=smoothstep(-.21,.91,dot(normalize(d.xz+vec2(1.e-5)),uBankDir));
    col=mix(col,uBank.rgb,.28*uBank.a*bank*(1.-smoothstep(.02,.18+light*.098,h)));
    col=mix(horizon,col,smoothstep(.0,.2,h));
    col=landscape(d,col,warmth,day,sunrise,rain,exp(-q*9.)*(.56+.38*sunrise));
    gl_FragColor=vec4(col,1.);
  }`;
