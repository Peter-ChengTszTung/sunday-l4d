// A single condition value per draw or crowd instance. The state belongs
// to the figure, never the shared wardrobe. All fields are in bind space,
// including those used on hands from the first-person camera.
import { PLAYER } from '../../../shared/constants';
import { clamp, M, tau } from './forge';
import { B } from './skeleton';

/** A readable value through the surviving range of the health bar.
 * Healing and a restart restore the fresh outfit. */
export function fatigue(hp: number, down = false, look = 0) {
  const wear = down ? 1 : clamp((PLAYER.hp - hp) / (PLAYER.hp * 0.837));
  return wear > 0 ? -((look & 7) + wear * 0.875) : 0;
}

/** Cache one contact per zone. 64 sectors around the local up axis plus
 * the unmarked state. The low six fractional bits carry the actor seed. */
export function contact(old: number, x: number, z: number, high: boolean, id = 0) {
  const packed = old >= 2 ? Math.floor(old - 2) : 0;
  const sector = 1 + ((Math.round((Math.atan2(-x, z) * 64) / tau) + 64) % 64);
  return (
    2 +
    (id & 63) / 64 +
    (high ? (packed % 65) + sector * 65 : Math.floor(packed / 65) * 65 + sector)
  );
}

export const ageing = /* glsl */ `
#if defined(MATERIAL_ACTOR) || defined(MATERIAL_HAND)
#ifdef MATERIAL_HAND
  float condition=uCondition;
  float bone=${B.handR}.;
#else
  float condition=vWear.x;
  float bone=vWear.y;
#endif
  bool fabric=tag==${M.weave}.||tag==${M.cloth}.||tag==${M.canvas}.||tag==${M.hide}.||tag==${M.linen}.;
  bool flesh=tag==${M.digit}.||tag==${M.skin}.||tag==${M.infected}.;
  if(condition!=0. && (fabric||flesh)){
    bool facePart=bone==${B.head}.;
    bool chest=bone==${B.spine}.||bone==${B.pack}.;
    bool glove=bone==${B.handL}.||bone==${B.handR}.;
    bool survivor=condition<0.;
    float seed=survivor?floor(abs(condition)):fract(condition)*64.;
    float side=mod(seed,2.)*2.-1.;
    float offset=fract((seed+.613)*.618034);
    float curl=fract((seed+.115)*.381966);
    vec3 local=vBind;
    float spread=clamp(fract(-condition)/.875,0.,1.);
    float band=0., gouge=0., marks=0.;
    // Project once on a slanted plane so folds and seams remain
    // continuous. Filter the field as its fine droplets become subpixel.
    vec2 cloth=local.xy+local.z*vec2(.719,-.548);
    float pix=max(.00007,length(footprint));
    float lod=max(.0,log2(pix*1310.));
    vec4 soak=textureLod(uWeather,cloth*5.38+vec2(offset,curl),lod);
    vec4 fleck=textureLod(uAggregate,cloth*13.48+vec2(curl,offset),lod+1.29);
    float tuft=clamp(.58*soak.r+.227*soak.a+.193*fleck.b,0.,1.);
    float noise=tuft-.5;
    if(survivor){
      if(chest){
        vec2 q=local.xy-vec2(-side*(.047+.076*offset),.193+.153*curl);
        q.y+=side*(.339+.483*offset)*q.x;
        float width=length(q/vec2(.166,.068));
        band=1.-smoothstep(.043,1.2,width+.248-.43*spread+noise*1.97);
        gouge=exp(-sqr((q.y+.064*noise)/.031)-sqr(q.x/.093));
        marks=1.-smoothstep(.09,.25,length(q));
      }else if(facePart){
        vec2 q=local.xy-vec2(side*(.037+.015*offset),.009+.027*curl);
        q.y+=q.x*side*(.254+.651*offset);
        q.x+=.067*(local.z+.08);
        float front=1.-smoothstep(-.047,-.027,local.z);
        band=.413*front*exp(-sqr(q.x/.027)-sqr((q.y-.023*noise)/.009));
        gouge=front*exp(-sqr((q.y-.005*noise)/.00143)-sqr(q.x/.016))*
          (1.-smoothstep(.0006,.003,pix));
        marks=.59*front*(1.-smoothstep(.014,.07,length(q)));
      }else{
        float arm=float(glove||bone==${B.armL}.||bone==${B.armR}.||bone==${B.foreL}.||bone==${B.foreR}.);
        float sweep=cloth.y-side*.426*cloth.x+.074*noise+.017*(curl-.5);
        float swipe=exp(-sqr((sweep+.057)/.028))+.38*exp(-sqr((sweep-.041)/.017));
        band=arm*max(.0,.114+.094*cos(31.*cloth.x+offset*4.)+swipe*.482);
        marks=arm*(.24+.72*spread);
        gouge=max(.0,swipe-.478)*arm;
      }
    }else if(chest||facePart){
      float slot=facePart?floor((condition-2.)/65.):mod(floor(condition)-2.,65.);
      if(slot>.5){
        float phi=(slot-1.)*(6.283185/64.);
        vec2 facing=vec2(sin(phi),-cos(phi));
        vec2 h=local.xz+(facePart?vec2(0.,.011):vec2(0.,.012));
        vec2 q=vec2(dot(h,vec2(facing.y,-facing.x)),local.y-(facePart?.061:.276));
        q.y+=(offset-.53)*(facePart?.044:.118);
        q.x+=(curl-.5)*(facePart?.036:.079);
        float unit=facePart?.028:.056;
        float reach=dot(h,facing);
        float rim=smoothstep(-.018,.034,reach);
        float dist=length(q/vec2(unit,unit*1.18));
        band=rim*(1.-smoothstep(.51,1.59,dist+noise*2.4));
        gouge=rim*exp(-sqr(dist*2.3));
        float trail=exp(-sqr((q.x-.091*q.y+.47*unit*noise)/(.134*unit)));
        band+=rim*trail*step(q.y,0.)*(1.-smoothstep(.0,3.16*unit,-q.y));
        marks=(1.-smoothstep(.817,2.74,dist))*rim;
      }
    }
    float specks=smoothstep(.681,.824,fleck.b+.239*(soak.g-.47))*(1.-smoothstep(.001,.00436,pix));
    float stain=smoothstep(.38,.731,band+noise*2.18);
    float cover=clamp(stain*min(1.,band*2.47)+marks*specks+.27*band+.462*gouge,.0,1.);
    float surface=survivor?.813*spread:.961;
    float blood=surface*cover*(.78+.35*fleck.g);
    vec3 pigment=mix(vec3(.288,.063,.044),vec3(.154,.024,.023),sat(.61*gouge+tuft));
    pigment*=.84+.42*fleck.a;
    base=mix(base,base*.197+pigment,blood);
    rough=mix(rough,.329+.184*soak.g,blood);
    coat+=.14*blood;
    scatterSkin*=1.-blood*.714;
    if(survivor&&flesh)base=desat(base,.189*spread);
  }
#endif
`;
