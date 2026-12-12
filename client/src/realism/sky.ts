// Wet streets get a low, fast-moving overcast. Broken high clouds pick up
// the warm limb of the sun on the east-bound part of the route.
export const skyFragment = /* glsl */ `
  varying vec3 vDir;
  uniform vec3 uHaze;
  uniform vec4 uBank;
  uniform vec2 uBankDir;
  uniform float uTime;
  uniform sampler2D uWeather;
  uniform vec3 uSunDir;
  uniform vec4 uClimate;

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
    // Smooth angular aureole, pin-sized bright disc and cooler halo.
    float transmittance=1.-.97*density;
    col+=warmth*transmittance*(.49*exp(-q*69.)+.53*exp(-q*780.));
    col+=warmth*transmittance*smoothstep(.99991,.999975,sunDot)*2.9;
    float bank=smoothstep(-.21,.91,dot(normalize(d.xz+vec2(1.e-5)),uBankDir));
    col=mix(col,uBank.rgb,.28*uBank.a*bank*(1.-smoothstep(.02,.18+light*.098,h)));
    col=mix(horizon,col,smoothstep(.0,.2,h));
    gl_FragColor=vec4(col,1.);
  }`;
