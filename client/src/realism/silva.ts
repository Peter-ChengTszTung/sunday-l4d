// Instanced botanical surfaces use the same atmosphere and lights. The
// depth-only passes evaluate exactly the same cutout and bending functions.
export const wind = /* glsl */ `
    // A front moving across the scene with independently rippling tips.
    // Anchor bark and leaves to a common phase near the ground.
    float t=uTime;
    float gust=dot(aI3.xz,vec2(.43,.24))-.91*t;
    float press=.54*sin(gust)+.29*sin(gust*1.42+1.1*t)+.16*sin(3.7*t+aI3.z*.54);
    float height=max(0.,w.y-aI3.y);
    vec2 sway=vec2(.74,.35)*min(.147,height*height*.0017)*press;
    if(slot>=63.){
      float bend=(slot==63.?min(1.,height*3.):1.-aColor.g)*smoothstep(.014,.37,height);
      float phase=dot(w.xz,vec2(1.314,1.795))+p.y;
      float wave=sin(2.107*t+phase)*.48+.52*sin(4.352*t+phase*2.41);
      sway+=bend*(vec2(.074,.042)*press+vec2(.017,-.012)*wave);
      w.y+=.026*bend*wave;
    }
    w.xz+=sway;
    if(slot==63.||(slot>=71.&&slot<=75.)){
      float fade=1.-smoothstep(24.,45.5,distance(aI3.xyz,uTorchPos));
      float prox=1.-smoothstep(.094,.47,length(w.xz-uTorchPos.xz));
      float boot=prox*(1.-smoothstep(1.9,2.39,abs(aI3.y-uTorchPos.y)));
      w.y=aI3.y+(w.y-aI3.y)*fade*(1.-.68*boot);
      w.xz+=(w.xz-uTorchPos.xz)*.72*boot*min(.35,p.y);
    }`;

export const plantMask = /* glsl */ `
  #if defined(OCCLUDER_PASS) && defined(LEAF_MASK)
    uniform sampler2D uLeafMask;
  #else
    uniform sampler2D uHerbarium;
  #endif
  vec4 spray(float id,vec2 st){
    if(id<64.)return vec4(1.);
    vec2 cell=vec2(mod(id,4.),floor((id-64.)*.25));
    vec2 atlas=(cell+.012+st*.976)*.25;
    vec2 gx=clamp(dFdx(atlas),vec2(-.0062),vec2(.0062));
    vec2 gy=clamp(dFdy(atlas),vec2(-.0062),vec2(.0062));
    #if defined(OCCLUDER_PASS) && defined(LEAF_MASK)
      vec4 leaf=vec4(1.,1.,1.,textureGrad(uLeafMask,atlas,gx,gy).r);
    #else
      vec4 leaf=textureGrad(uHerbarium,atlas,gx,gy);
    #endif
    float mip=2048.*max(length(gx),length(gy));
    // Narrow tips contribute partial coverage to coarser mip levels.
    if(leaf.a<mix(.43,.27,smoothstep(1.,11.,mip)))discard;
    return leaf;
  }`;

export const plantFinish = /* glsl */ `
    float metal=0.,rough=.67,puddle=0.,ao=1.;
    if(vSurface>=63.){
      // Byte blue encodes the light reaching this growth along the branch.
      // Colour recovery at a cut edge leaves just a thin dark fringe.
      if(vSurface>=64.)base=buds.rgb/max(.54,buds.a)*vTint*(1.277*vC.b);
      else buds=vec4(base,1.);
      vec3 radial=normalize(vec3(vW.x-vRoot.x,.24+abs(vBind.y)*.1,vW.z-vRoot.y));
      n*=gl_FrontFacing?1.:-1.;
      n=normalize(n*.42+radial*.54+vec3(0.,.46,0.)+.23*eye);
      n=normalize(n+eye*max(0.,.286-dot(n,eye)));
      float slope=buds.r-.27;
      n=normalize(n+vec3(slope,.56*slope,-.7*slope));
      ao=.61+.39*vC.b;
      rough=.48+.24*buds.g;
      // Light enters the upper canopy even over a blocked navigation cell.
      lm.r=max(lm.r,smoothstep(1.2,4.9,vW.y));
    }else{
      // Curl narrow split bark ridges around the curved basal flare and
      // shade the exposed roots with clustered patches of lichen.
      vec2 uv=vec2(dot(vBind.xz,vec2(.831,-.621)),vBind.y);
      vec4 stain=texture2D(uWeather,vW.xy*.327+vW.z*.216);
      float moss=smoothstep(.45,.71,stain.r+.84*stain.b-.14*vBind.y);
      uv.x+=.035*stain.g+.0045*sin(13.1*vBind.y);
      vec4 ridges=texture2D(uWeather,uv*vec2(2.04,.193));
      vec4 fibre=texture2D(uAggregate,uv*vec2(6.4,1.33));
      float fissure=smoothstep(.27,.75,ridges.g+.427*ridges.b+.44*(fibre.r-.5));
      n=normalize(n+vec3(fibre.r-.5,(ridges.g-.5)*.45,fibre.g-.5)*(.67+.82*fissure));
      base=mix(base,vec3(.307,.36,.174),moss*.78);
      base*=.86+.73*(stain.a-.45)+.68*(fibre.b-.45)-.49*fissure+.37*ridges.r;
      rough=.81;
      ao=.71+.29*smoothstep(.03,.71,vBind.y);
    }
    base=pow(clamp(base,.01,1.),vec3(2.2));`;

export const transmission = /* glsl */ `
    if(vSurface>=63.) {
      float through=sqr(sat(dot(-eye,uSunDir)));
      c+=base*vec3(1.22,1.05,.67)*(ambient*.21+sun*(.094+.48*through));
    }`;

// Opaque boundary behind the 3D verge. Trace a stack of virtual trunks at
// their own depths along the eye ray. Parallax and sky-filled gaps keep a
// continuous forest behind the authored collision and LOS planes.
export const treeLine = /* glsl */ `
  uniform sampler2D uHerbarium;
  vec4 understory(vec2 plane, vec3 axis,vec3 eye,vec3 n,vec2 footprint){
    vec2 dir=vec2(-dot(eye.xz,axis.zx),-eye.y)/max(.21,dot(n,eye));
    float lod=clamp(log2(max(1.,147.*length(footprint))),0.,5.);
    vec3 back=vec3(.19,.249,.217)*(.47+.32*uClimate.x);
    float open=1.;
    for(int i=0;i<6;i++){
      float depth=1.07+float(5-i)*2.68;
      vec2 row=plane+dir*depth;
      float vicinity=float(i)*.2;
      float gap=2.37+.176*sin(depth*31.);
      float k=(row.x+sin(depth*18.9)*4.7)/gap;
      float lot=floor(k),seed=hash21(vec2(lot,depth));
      float x=(fract(k)-.5+.24*(seed-.5))*gap;
      float y=row.y;
      x+=.058*sin(.76*y+seed*7.)+.07*(seed-.4)*y;
      vec4 wood=textureLod(uWeather,vec2(k*5.,y*.182),lod);
      float fuzz=(wood.r-.52)*.092;
      float dist=abs(x)+fuzz;
      float r=.065+.18*seed*seed-.004*clamp(y,0.,9.);
      float trunk=(1.-smoothstep(r-.011,r+.011,dist))*smoothstep(-.1,.14,y);
      vec3 colour=vec3(.164,.134,.102)*(.42+.67*wood.g+.29*wood.a+fuzz);
      float j=mod(lot,2.);
      vec2 st=vec2(.5+x*.32,1.-(y-1.47+.73*seed)/(6.+seed*6.3));
      vec4 leaf=textureLod(uHerbarium,(vec2(j,3.)+.012+clamp(st,0.,1.)*.976)*.25,lod);
      float bush=smoothstep(.18,.62,leaf.a)*step(.0,st.y)*step(st.y,1.);
      float earth=1.-smoothstep(-.07,.28,y-.64*wood.g);
      // Crown of a taller, more distant fir behind the first tier.
      float py=y*.166+depth*1.29;
      vec2 fringe=vec2(fract(k*.81+.48*floor(py)),fract(py));
      vec4 frond=textureLod(uHerbarium,(vec2(1.,3.)+.012+fringe*.976)*.25,lod);
      float upper=smoothstep(.12,.53,frond.a)*smoothstep(1.6,4.8,y);
      float mask=max(max(trunk,bush),max(upper,earth));
      colour=mix(colour,leaf.rgb*.54,bush);
      colour=mix(colour,frond.rgb*.49,upper);
      colour=mix(colour,vec3(.143,.136,.078)*(.68+wood.r*.43),earth);
      vec3 haze=vec3(.286,.372,.362)*(.48+.25*uClimate.x);
      back=mix(back,mix(colour,haze,.57*(1.-vicinity)),mask);
      open=mix(open,1.-vicinity,mask);
    }
    return vec4(back,open);
  }
`;
