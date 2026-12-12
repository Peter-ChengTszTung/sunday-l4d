// Finger chart from fingertips.ts. Filter across each pixel's footprint
// so the bevel, cuticle and pads survive movement without bright crawling.
export const nailbed = /* glsl */ `
  float front=2.*vC.r-1., x=2.*vC.g-1., y=vC.b*4.;
  float frontMask=smoothstep(.29,.76,front);
  float px=clamp(max(digitWidth.g,digitWidth.b),.012,.42);
  float small=1.-smoothstep(.077,.235,px);
  vec2 handPlane=vBind.xy+vBind.z*vec2(-.671,.53);
  float mip=max(.0,log2(length(footprint)*2200.));
  vec4 blot=textureLod(uWeather,handPlane*6.18,mip);
  vec4 pores=textureLod(uAggregate,handPlane*14.71,mip+1.12);
  float stainField=(blot.g-.5)*.62+(blot.a-.5)*.36+(pores.b-.5)*.31;
  vec2 pt=vec2(x+.029*(y-1.)+.037*stainField,y-.874+.244*x*x*(y-.839)+.048*(pores.a-.5));
  vec2 box=abs(pt)-vec2(.198+.026*y,.304);
  float edge=length(max(box,0.))+min(max(box.x,box.y),0.)-.331;
  float plate=(1.-smoothstep(-px*.67,.67*px,edge))*frontMask;
  float wall=exp(-sqr((edge-.031)/(.024+px*.287)))*frontMask*small;
  float lip=exp(-sqr((edge-.104)/(.051+px*.52)))*frontMask*small;
  float halfMoon=smoothstep(1.222,1.36,y-x*x*.942);
  float free=1.-smoothstep(.355-px,.383+px,y-.141*x*x+.114*stainField);
  float streak=sin(67.*x+.23*y+blot.g);
  // Split the flexion furrows as they reach the sides of the joint.
  float arc=y+.25*x*x-.087*x+.057*(blot.b-.5);
  float w=.028+.37*px;
  float folds=exp(-sqr((arc-2.09)/w))+.81*exp(-sqr((arc-1.89-.069*x)/w))
    +.58*exp(-sqr((arc-2.25-.117*x)/w));
  float foldMask=small*(.127*frontMask+.089*smoothstep(.55,.95,-front));
  float crease=foldMask*folds;
  float flush=.18+.21*exp(-sqr((y-2.)/.54))+.14*exp(-sqr((y-.71)/.72));
  float pinch=.21*smoothstep(3.01,3.826,y)+.072*exp(-sqr((y-2.54)/.39));
  vec3 skin=uHandSkin*mix(vec3(1.),vec3(.963,.701,.65),flush);
  skin*=.927+.382*stainField-pinch-crease;
  vec3 nail=mix(uHandSkin*vec3(.945,.89,.919),vec3(.769,.478,.405),.354);
  nail=mix(nail,vec3(.863,.747,.627),.157*halfMoon+.419*free);
  nail*=.944+.19*stainField+.021*streak*(1.-smoothstep(.019,.071,digitWidth.g));
  dye=mix(skin,nail,plate)*(1.-(.117+.201*stainField)*wall+.059*lip);
  float whorl=length(vec2(x*.91+.14,(y-.948)*.881));
  float print=cos(whorl*96.+3.*x)*smoothstep(.45,.92,-front)*(1.-smoothstep(.025,.062,px));
  slope=(pores.rg-.5)*.71+(blot.ag-.5)*.29+vec2(.074*print,.391*crease);
  strength=.317-.213*plate;
  rough=.584+.143*stainField+.056*wall-.19*plate+.069*crease;
  coat=.184*plate;
  dirt=.024+.18*wall+.118*free*plate*smoothstep(.46,.67,blot.r);
  ao=1.-pinch-.172*wall;
  scatterSkin=.846-.417*plate;
  translucent=.148-.116*plate;
`;
