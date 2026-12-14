import { screen } from './hoarding';
import { stageLight } from './limelight';
import { venueFloor, venueCeiling } from './venue-surfaces';
import { sources, localRadiance } from './ignition';
import { B } from './skeleton';
import { M } from './forge';
import { pile, carpet } from './picturehouse';
import { projectedCloud } from './sky';
import { boardwalk } from './seafront';
import { oldTraffic, wornBoards, slabEdges } from './residue';
import { topsoil } from './terrain';
import { tiles, scuff, plaster, ceiling } from './erosion';
import { pigment } from './identity';
import { ageing } from './stains';
import { finishes, polish } from './finishes';
import { finishTest, type FinishTest, type FinishGroup } from './finish-use';
import { gridUniforms, gridEval } from './gridlights';
import { plantMask, plantFinish, transmission, treeLine } from './silva';
import { shadowCode } from './shadows';
// Common to the level viewer, the live world, the rigged crowd and the local
// view layer. Resolve the original draw buckets to one linear lighting model.
// The compiler eliminates unused material families per shader variant.
export const fogSource = /* glsl */ `
  uniform vec3 uFogCol;
  uniform vec2 uFogRange;
  uniform float uFogOn;
  uniform vec3 view_position;
  uniform vec4 uClimate; // daylight, sunrise, rain, exterior haze
  float air(vec3 w) {
    float d=distance(view_position,w);
    float a=clamp(d/uFogRange.y,0.0,1.0);
    float low=exp2(-0.125*max(0.0,w.y+view_position.y-3.0));
    float extinction=1.0-exp2(-a*(1.03+low*uClimate.w));
    float cutoff=smoothstep(uFogRange.x,uFogRange.y,d);
    #ifdef COVERED_GROUND
      // Only the last fade into opaque haze needs a covered position.
      // Never move material, lighting or shadow reads at a shared edge.
      cutoff=max(cutoff,smoothstep(uFogRange.x,uFogRange.y,distance(view_position.xz,vFootprint)));
    #endif
    return mix(extinction,1.0,cutoff)*uFogOn;
  }
  vec3 fogged(vec3 c,vec3 w) {
    float cover=air(w);
    vec3 horizon=uFogCol;
    // More lit haze collects near street level than high against the
    // overcast. At the culling limit the residual is purely angular,
    // independent of the depth of the last building standing in the ray.
    if(uClimate.x<.5 && cover>.168) {
      vec3 d=w-view_position;
      d*=inversesqrt(max(.0001,dot(d,d)));
      float upper=smoothstep(-.021,.166,d.y);
      float variation=d.x*d.z*(d.z*d.z-d.x*d.x)*.317;
      vec3 band=mix(horizon,vec3(.087,.143,.192),.929*upper);
      band*=.917+variation*(1.-.27*upper);
      // Looking away from the rising sun the forest ridges sit under
      // the blue-grey cloud ceiling. Keep the forward scattering lobe.
      if(uClimate.y>.5){
        float east=smoothstep(.481,1.,dot(d,vec3(.969,.216,.117)));
        float ridge=smoothstep(-.027,.111,d.y);
        band=mix(horizon,vec3(.342,.299,.282),(.81-.711*east)*ridge);
        band*=.968+variation*.67;
      }
      horizon=mix(horizon,band,smoothstep(.168,.751,cover));
    }
    return mix(c,horizon,cover);
  }`;

export const filmResponse = /* glsl */ `
  float value(vec3 c){return dot(c,vec3(0.2126,0.7152,0.0722));}
  vec3 printFilm(vec3 x) {
    // Compress highlights before returning to the sRGB backbuffer. A little
    // cross-talk near clipping keeps hot sodium lamps from turning neon red.
    x=max(vec3(0.0),x);
    x=mix(x,vec3(value(x)),.23*smoothstep(1.1,3.5,value(x)));
    vec3 mapped=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14);
    return pow(clamp(mapped,0.0,1.0),vec3(.454545));
  }
`;

const brdf = /* glsl */ `
  const float PI=3.14159265;
  float sat(float x){return clamp(x,0.0,1.0);}
  float sqr(float x){return x*x;}
  float fifth(float x){float y=x*x;return y*y*x;}
  ${filmResponse}
  vec3 desat(vec3 c,float k){return mix(c,vec3(value(c)),k);}
  vec3 fresnel(vec3 f0,float vh){return f0+(1.0-f0)*fifth(1.0-vh);}
  // Height-correlated Smith visibility and the GGX distribution, with the
  // diffuse 1/pi included in the authoring units for the light intensities.
  vec3 directLight(vec3 n, vec3 v, vec3 l, vec3 base, vec3 f0, float rough){
    // Both lobes are multiplied by saturate(n·l). Avoid the half-vector
    // and visibility terms on the unlit side. Skin wrap and bounce are
    // evaluated separately and still cross the terminator.
    if(dot(n,l)<=0.)return vec3(0.);
    vec3 h=normalize(v+l);
    float nv=max(0.045,dot(n,v)), nl=sat(dot(n,l)), nh=sat(dot(n,h));
    float a2=sqr(sqr(rough)), d=1.0-nh*nh*(1.0-a2);
    float D=a2/(d*d);
    float vis=.5/max(.0001,nl*sqrt(nv*nv*(1.0-a2)+a2)+nv*sqrt(nl*nl*(1.0-a2)+a2));
    vec3 f=fresnel(f0,sat(dot(v,h)));
    return nl*((1.0-f)*base+min(D*vis,130.0)*f);
  }
  vec3 beamLight(vec3 n,vec3 eye,vec3 light,vec3 albedo,vec3 specular,float rough){
    #ifdef MATERIAL_ACTOR
    // A nearby lamp and the eye are nearly coaxial. A roughness floor
    // big enough for street furniture covers the whole iris with white.
    // Keep one small pin light over the independently moving pupil.
    if(vSurface==${M.cornea}.||vSurface==${M.clouded}.){
      vec2 pt=vBind.xy*1000.;
      float cover=1.-smoothstep(.65,.99,vBind.z);
      float pin=exp(-sqr(length(pt-vec2(-1.16,1.25))/.704));
      float ndl=sat(dot(n,light));
      return ndl*(.312*albedo+.44*pin*cover);
    }
    #endif
    vec3 reflected=directLight(n,eye,light,albedo,specular,max(.46,rough));
    // The optical return from the glass beads peaks at the lamp, then
    // falls off quickly across a squad. Distant tape still catches light.
    if(abs(vSurface-${M.reflector}.)<.5||abs(vSurface-${M.civic}.)<.5){
      float gate=smoothstep(.07,.47,dot(n,light));
      float incidence=max(0.,dot(eye,light));
      float reflex=.471*smoothstep(.898,.999,incidence)+2.71*pow(incidence,482.);
      if(abs(vSurface-${M.civic}.)<.5)reflex*=.646;
      reflected+=gate*reflex*albedo;
    }
    return reflected;
  }
  float hash21(vec2 p) {
    vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));
    a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
  }
  // A broad spill with a hotspot and slightly uneven reflector.
  float flashlight(vec3 at,vec3 dir,vec3 delta) {
    float d=max(length(delta),.001);
    float cosine=dot(delta,dir)/d;
    float falloff=1.0/(1.0+.012*d*d);
    float cone=smoothstep(.876,.986,cosine);
    float focus=smoothstep(.976,1.0,cosine);
    float edge=smoothstep(.947,.966,cosine)*(1.0-smoothstep(.966,.978,cosine));
    return (cone*.55+focus*1.4+edge*.14)*falloff*(1.0-smoothstep(23.,33.,d));
  }`;

// Bind space on moving models. Static batches already contain world positions.
const wear = (is: FinishTest) => /* glsl */ `
    vec3 face=abs(vBindNormal);
    vec3 axis=face.y>max(face.x,face.z)?vec3(0,1,0):(face.x>face.z?vec3(1,0,0):vec3(0,0,1));
    vec2 plane=axis.y>0.5?vBind.xz:vec2(dot(vBind.xz,axis.zx),vBind.y);
    #ifdef MATERIAL_SCENERY
      plane+=vLot*vec2(15.,11.);
      // The storm ridge grows out of the beach. Carry the world-space
      // projection across its contact with the underlying terrain.
      if (vSurface==6.) plane=vW.xz;
    #endif
    float closeup=max(item,actor);
    // Independent orientation and shifts on parallel walls. Vary patches
    // without a discontinuity at each tile boundary.
    vec2 coarseUv=plane*mix(.072,.86,closeup);
    float side=dot(vBind,axis);
    float phase=hash21(vec2(floor(side*.5+.0001),axis.x+7.*axis.y));
    if(closeup<.5&&vSurface<9.&&isGround<.5){
      coarseUv+=mix(vec2(phase,-.423*phase),vec2(.037*side,-.091*side),axis.y);
      coarseUv+=vec2(.0071,-.0091)*sin(plane.yx*.89+side*.1);
    }
    vec4 stains=texture2D(uWeather,coarseUv);
    vec4 patina=texture2D(uWeather,plane*mix(.192,2.34,closeup)+stains.ag*.034);
    vec4 runoff=texture2D(uWeather,plane*vec2(.72,.057));
    vec4 grit=texture2D(uAggregate,plane*mix(.74,4.4,closeup));
    vec4 fine=texture2D(uAggregate,plane*mix(3.55,14.0,closeup));
    float mottle=.68*stains.r+.32*patina.g;
    float scum=.68*patina.g+.32*grit.b;
    float abrasion=smoothstep(.56,.77,scum+.24*(mottle-.5));
    float spill=smoothstep(.5,.71,.68*runoff.g+.32*runoff.a);
    float crack=max(stains.b*.694,patina.b*.573)*(.286+.713*smoothstep(.366,.591,stains.a));
    float upright=1.0-abs(n.y);
    float foot=1.-smoothstep(.02,.91+stains.a*.62,ly);
    float crown=(1.0-lm.r)*smoothstep(3.02,4.26,ly);
    float dust=(foot*(.45+stains.g)+crown*.54)*upright;
    float coarse=(grit.b-.49)*.235+(fine.b-.48)*.18;
    float age=(mottle-.5)*.64+(patina.r-.5)*.40+coarse;
    float worn=clamp((.50-mottle)*3.7+spill*.83+abrasion*1.1+dust-.73,0.,1.);
    vec2 slope=(grit.rg-.5)*.48+(fine.rg-.5)*.36;
    float strength=.56;
    float puddle=0.;
    float metal=0.;
    float rough=clamp(.75+age*.28-.1*grit.a,.4,.98);
    float ao=1.0;
    #ifdef FIXED_FINISH
      const float tag=float(FIXED_FINISH);
    #else
      float tag=floor(vSurface+.5);
    #endif
    // Use the screen-space differentials of the chosen projection to carry
    // the bump into the posed tangent plane even on skinned or rotated meshes.
    vec3 dpdx=dFdx(vW), dpdy=dFdy(vW);
    vec2 dx=dFdx(plane),dy=dFdy(plane);
    vec3 dpx=cross(dpdy,n), dpy=cross(n,dpdx);
    vec3 du=dpx*dx.x+dpy*dy.x, dv=dpx*dx.y+dpy*dy.y;
    float tangentScale=inversesqrt(max(1.e-20,max(dot(du,du),dot(dv,dv))))*sign(dot(dpx,dpdx));
    vec2 brick=plane*vec2(3.52,9.4);
    vec2 aa=max(fwidth(brick),vec2(.001));
    vec2 footprint=abs(dFdx(plane))+abs(dFdy(plane));
    vec4 fibers=texture2D(uWeather,plane*vec2(.52,8.5)+vec2(0.,patina.r*.039));
    if(closeup>.5){
      base=desat(base,item*.27+actor*.13);
      float scratches=pow(sat(runoff.r*1.47-.32),6.);
      float steel=item*(1.-smoothstep(.08,.25,max(base.r,base.g)-min(base.g,base.b)));
      metal=steel*.58;
      base*=1.+age*.42;
      base+=.085*scratches*steel;
      rough=mix(.72,.37,steel)+.12*(scum-.5);
      strength=.23+actor*.06;
      ao=1.0-.18*abrasion;
    } else {
      // Retain the authored paint hue on trims and signage, subdue the
      // saturated palette on large planes to leave room for coloured light.
      vec3 districtDye=base;
      base=desat(base,.36);
      base*=vec3(1.,.994,.94);
      if(isGround>.5){
        float road=float(kind==1.);
        float paving=float(kind==2.||kind==7.);
        float lawn=float(kind==3.||kind==6.);
        float wood=float(kind==9.);
        float tile=1.-max(wood,max(lawn,max(paving,road)));
        float paint=smoothstep(.47,.8,value(base));
        vec3 stone=desat(base,.60);
        if(road>.5) base=mix(stone*vec3(.71,.74,.79),base,paint);
        if(paving>.5)base=stone*vec3(.89,.91,.95);

        strength=1.23*road+.9*paving+1.31*lawn+.33*tile+.51*wood;
        // Damp can rise on the exposed timber decks too.
        float wet=uClimate.z*lm.r*(road+.66*paving+.51*wood)*(.96-.39*paint);
        puddle=wet*smoothstep(.45,.57,mottle-.053*coarse);
        float indoorSpill=smoothstep(.925,.959,finish.g+.26*(patina.g-.51)+.15*coarse)*(1.-lm.r);
        puddle=max(puddle,indoorSpill);
        float polish=finish.g*(1.0-wet);
        if(kind==${carpet}.){
${pile}
        }
        ${venueFloor}else if(tile+paving+wood>.5){
          vec2 scale=kind==2.?vec2(1.44,3.16):kind==7.?vec2(.417):kind==4.?vec2(1.667):kind==5.||kind==8.?vec2(4.):wood>.5?vec2(.49,6.):vec2(3.125);
          vec2 grid=plane*scale;
          if(wood>.5){
            float batch=hash21(vec2(floor(grid.y),lv+0.174));
            scale.x=.431+.19*batch;
            grid.x=plane.x*scale.x+fract(batch*73.51);
          }else if(paving>.5 && kind!=7.)grid.x+=mod(floor(grid.y),2.)*.5;
          vec2 local=fract(grid)-.5;
          float bond=hash21(floor(grid));
          vec2 mm=(.5-abs(local))/scale;
          vec2 halfJoint=vec2(.00225+.002*wood+.002*paving)+.0027*(grit.rg-.48);
          vec2 spread=clamp(footprint*.60,.00065,.125);
          vec2 grout=1.-smoothstep(halfJoint-spread,halfJoint+spread,mm);
          vec2 rim=1.-smoothstep(halfJoint+.002-spread,halfJoint+.005+spread,mm);
          vec2 fade=1.-smoothstep(.21,1.,footprint*scale);
          rim*=fade;
          grout*=fade*min(vec2(1.),2.1*halfJoint/spread);
          float seam=max(grout.x,grout.y);
          base*=1.+(bond-.5)*(.119+.18*wood)*fade.x*fade.y;
          if(kind==8.||kind==5.){
            float check=mod(floor(grid.x)+floor(grid.y),2.);
            base=mix(base,vec3(.53,.54,.477),kind==5.?.19:.112);
            base*=1.-check*(kind==5.?.057:.18)*min(fade.x,fade.y);
            ${tiles}
          }
          if(wood>.5){
            ${wornBoards}
          }
          if(kind==7.)base*=.83;
          base=mix(base,vec3(.18,.17,.148)+.135*grit.b,seam*.82);
          slope-=sign(local)*max(vec2(0.),rim-grout*.53)*.46*min(vec2(1.),.012/spread);
          strength+=.43*max(rim.x,rim.y);
          polish*=1.-.72*seam;
          ${slabEdges}
          ${boardwalk}
        }else if(road>.5){
          // Binder, exposed stone and chipped thermoplastic markings.
          float bare=smoothstep(.568,.692,grit.b*.56+fine.b*.28+stains.g*.16);
          float flake=smoothstep(.418,.485,(.69-.15*patina.g)*(.8*grit.b+.2*patina.r));
          base=mix(base,vec3(.20,.21,.212),paint*(.08+.76*flake+.44*bare));
          base*=1.+.24*bare+.055*(fine.a-.5);
          float cover=step(.984,hash21(floor(plane*.5)));
          vec2 q=mod(plane,2.)-1.;
          float r=length(q);
          float lid=cover*(1.-smoothstep(.369,.39,r));
          float ridge=1.-smoothstep(.003,.012,abs(mod(r,.067)-.034));
          float bar=sin(110.*(q.x+q.y))*sin(110.*(q.x-q.y));
          float detail=1.-smoothstep(.008,.042,footprint.y);
          base=mix(base,vec3(.305,.28,.247)*(.70+detail*(.41*ridge+.1*bar)),lid);
          strength+=.38*lid;
          metal=lid*.53;
        }
        if (seaside && (paving+road+wood)>.5) {
          // Detect the darker, saturated russet and verdigris mosaics
          // on the apron. Let the grain of the underlying boards and
          // pavers break up the old enamel at walking distance.
          float teal=min(districtDye.b,districtDye.g)-districtDye.r;
          float red=districtDye.r-districtDye.g;
          float colour=max(smoothstep(.043,.19,teal),smoothstep(.103,.21,red));
          float faded=smoothstep(.418,.682,.34*stains.g+.22*grit.b+.35*patina.a+.22*fine.a);
          float cover=colour*(1.-.672*faded);
          vec3 coloured=mix(districtDye,base,.347);
          base=mix(base,coloured,cover);
          polish=mix(polish,.446,cover);
        }
        base*=1.+age*(.64+strength*.58)-crack*(paving+road+.24*tile)*.83;
        base*=1.-wet*.22-puddle*.22;
        base=mix(base,base*.62+vec3(.054,.041,.021),abrasion*.48);
        rough=mix(.87,.39,polish)-.13*wet;
        rough=mix(rough,.22,puddle)+.22*(patina.a-.5);
        strength*=1.-.83*puddle;
        if(wet>.14 && puddle>.09){
          vec2 cells=plane*3.68;
          float seed=hash21(floor(cells));
          vec2 center=fract(cells)-.5+.24*(vec2(seed,fract(79.*seed))-.5);
          float d=length(center);
          float phase=fract(seed*1.715+uTime*(.87+seed*.31));
          float ring=sin((d-.39*phase)*94.)*exp(-abs(d-.39*phase)*25.)*(1.-phase);
          slope+=center/max(.026,d)*ring*puddle*(1.-smoothstep(.004,.018,footprint.y));
        }
        ${scuff}
        ${oldTraffic}
        ao=1.-.22*finish.r;
        ${topsoil}
      }else if(uCeil>.5){
        base=desat(base,.55);
        ${venueCeiling}{
        ${ceiling}
        }
        if(kind==${carpet}.)base*=vec3(.37,.364,.399);
      }else{
        float panel=float(tag==1.||tag==2.||tag==3.);
        float wall=max(panel,float(tag==5.||tag==6.));
        base*=1.+age*(.41+wall*.56)-spill*(.04+.17*wall)-wall*crack*.6;
        base=mix(base,vec3(.27,.25,.206)+grit.b*.1,worn*(.12+wall*.69));
        ao*=1.0-min(.55,dust*.39);
        if(tag==1.) {
          base=desat(base,.39);
          base*=vec3(1.045,1.046,1.028);
          ${plaster}
        }
        if(tag==2.){
          brick.x+=mod(floor(brick.y),2.)*.5;
          vec2 mortar=fract(brick)-.5;
          vec2 dist=(.5-abs(mortar))/vec2(.017,.048)+(grit.rg-.5)*.6;
          vec2 blur=aa/vec2(.017,.048);
          vec2 joint=1.-smoothstep(1.-blur,1.+blur,dist);
          float visible=1.-smoothstep(.42,2.,aa.y);
          float seam=max(joint.x,joint.y)*visible;
          float variation=hash21(floor(brick));
          base=mix(base,vec3(.52,.352,.27),.22);
          base*=1.+(.38*variation-.19)*visible;
          base=mix(base,vec3(.36,.344,.301)*(.71+grit.b*.44),seam);
          slope-=sign(mortar)*joint*.42*visible;
          rough=.87;
          strength=.96;
          ao*=1.-.25*seam;
        }
        if(tag==3.){
          base=desat(base,.39);
          vec2 panel=plane/vec2(1.99,1.41);
          vec2 edge=.5-abs(fract(panel)-.5);
          vec2 blur=clamp(footprint*.51,.001,.26);
          vec2 line=(1.-smoothstep(.002-blur,.002+blur,edge))*min(vec2(1.),.004/blur);
          float tie=distance(edge,vec2(.089,.104));
          base*=1.-.36*max(line.x,line.y)-.34*(1.-smoothstep(.006,.014,tie));
          strength=.91;
        }
        if(tag==7. || tag==8.){
          vec2 grid=plane*(tag==7.?vec2(4.,8.):vec2(6.7,.01));
          grid.x+=mod(floor(grid.y),2.)*.5;
          vec2 m=fract(grid)-.5;
          vec2 f=clamp(footprint*(tag==7.?vec2(2.,4.):vec2(3.35,.005)),vec2(.002),vec2(.6));
          vec2 joint=(1.-smoothstep(.011-f,.011+f,.5-abs(m)))*min(vec2(1.),.023/f);
          base*=.82+.24*hash21(floor(grid))+.08*patina.g;
          float seam=max(joint.x,joint.y);
          base=mix(base,vec3(.22,.24,.201),seam*.86);
          slope-=sign(m)*joint*.56;
          rough=(tag==7.?.32:.51)+seam*.22;
          strength=.51;
        }
        if(tag==5.||tag==6.){
          base*=.85+age*.67-patina.b*.43;
          strength=1.78;
        }
      }
    }
    #if defined(ARCHITECTURE)
    // The screen below computes every finish term on the hoarding.
    // The distant tree line also emits a small amount of light.
    float emit=0.;
    #elif !defined(PLANE_CEIL)
    ${finishes(is)}
    ${pigment}
    ${ageing}
    #endif
    #ifdef WOODLAND
    ${screen}
    if(tag==9.){
      vec4 recessed=understory(plane,axis,eye,n,footprint);
      base=recessed.rgb;
      rough=.88; strength=.16; ao=.69;
      emit=.11+.54*recessed.a;
    }
    #endif
    n=normalize(n+(du*slope.x+dv*slope.y)*tangentScale*strength);
    rough=clamp(rough,.18,.98);
    base=pow(clamp(base,.018,1.),vec3(2.2));
  `;
interface SurfaceOptions {
  uv?: boolean;
  equipment?: boolean;
  inst?: boolean;
  actor?: boolean;
  decal?: boolean;
  scenery?: boolean;
  foliage?: boolean;
  group?: FinishGroup;
}
export function surfaceShader(
  mates: number,
  {
    uv = false,
    equipment = false,
    inst = false,
    actor = false,
    decal = false,
    scenery = false,
    foliage = false,
    group,
  }: SurfaceOptions,
) {
  const is = finishTest(group);
  return /* glsl */ `
${foliage ? plantMask : ''}
#ifdef OCCLUDER_PASS
  ${foliage ? 'varying vec3 vC; flat varying float vSurface;' : ''}
  void main(void){${foliage ? 'spray(vSurface,vC.rg);' : ''}gl_FragColor=vec4(1.);}
#else
  ${shadowCode}
  #ifdef MATERIAL_HAND
    uniform float uCondition;
    uniform vec3 uHandSkin;
  #endif
  ${actor ? '#ifndef ALL_SURFACES\n#define CAST_ONLY\n#endif\n' : ''}
  ${actor ? '#define MATERIAL_ACTOR\nflat varying vec3 vWear;' : ''}
  ${scenery ? '#define MATERIAL_SCENERY\nvarying vec3 vModelView; varying vec2 vLot;\nuniform sampler2D uImprints; uniform sampler2D uLedger; uniform vec3 uDepot;' : ''}
  ${foliage ? 'varying vec2 vRoot;' : ''}
  varying vec3 vN;
  #ifdef COVERED_GROUND
    centroid varying vec2 vFootprint;
  #endif
  varying vec3 vW;
  varying vec3 vBind;
  varying vec3 vBindNormal;
  varying vec3 vC;
  flat varying float vSurface;
  ${uv ? 'varying vec2 vUv; uniform sampler2D uTex;' : ''}
  ${inst ? 'varying vec3 vTint;' : 'uniform vec3 uTint;'}
  uniform float uTime;
  uniform vec3 uSunDir;
  uniform vec3 uTorchPos;
  uniform vec3 uTorchDir;
  uniform float uTorchOn;
  // A program always belongs to one camera. Let the compiler remove the
  // other exposure and its lighting work. Beam positions, shadow maps,
  // incoming light intensity and teammate torches are still live.
  #ifdef MATERIAL_HAND
    const float worldLighting=0.;
  #else
    const float worldLighting=1.;
  #endif
  uniform float uGlint;
  uniform float uTorchK;
  uniform vec4 uMateTorch[${mates}];
  uniform vec3 uMateDir[${mates}];
  uniform int uMateCount;
  uniform vec3 uAmbLo;
  uniform vec3 uAmbHi;
  uniform vec3 uSunCol;
  uniform vec3 uGrade;
  uniform vec3 uLampWarm;
  uniform vec3 uLampCool;
  uniform sampler2D uLightMap;
  uniform vec2 uLightScale;
  uniform vec3 uLightLv;
  #ifdef PLANE_CEIL
    const float uCeil=float(PLANE_CEIL);
  #elif defined(ARCHITECTURE)
    const float uCeil=0.;
  #else
    uniform float uCeil;
  #endif
  uniform float uTerrain;
  uniform sampler2D uLoam;
  uniform sampler2D uResidue;
  uniform sampler2D uWeather;
  uniform sampler2D uAggregate;
  uniform sampler2D uSurfaceMap;
  uniform sampler2D uFixtures;
  ${gridUniforms}
  uniform vec4 uShade;
  uniform vec2 uShadeY;
  uniform float uShadeIn;
  uniform float uShadeK;
  ${fogSource}
  ${projectedCloud}
  ${sources}
  ${brdf}
  ${!inst && !actor && !equipment && !uv ? '#define WOODLAND\n' + treeLine : ''}
  void main(void) {
    #if defined(ALL_SURFACES) || defined(FULL_CATALOGUE)
    const bool allFinishes=true;
    #else
    const bool allFinishes=false;
    #endif
    const float actor=${actor ? '1.0' : '0.0'};
    #ifdef INLAND
      const bool seaside=false;
    #else
      bool seaside=uTerrain>1.5;
    #endif
    float item=${equipment ? '1.0' : '1.0-worldLighting'};
    ${foliage ? 'vec4 buds=spray(vSurface,vC.rg);' : ''}
    vec3 n=normalize(vN);
    vec4 paint=${uv ? 'texture2D(uTex,vUv)' : 'vec4(1.)'};
    vec3 base=vC*${inst ? 'vTint' : 'uTint'}*paint.rgb;
    vec3 raw=base;
    vec3 eye=normalize(view_position-vW);
    float isGround=${uv ? 'step(.93,n.y)*(1.0-uCeil)' : '0.0'};
    vec3 samplePos=mix(uTorchPos,vW,worldLighting);
    float lv=clamp(floor((samplePos.y+n.y*.1+.01)/uLightLv.y),0.,uLightLv.x-1.);
    vec2 lp=(samplePos.xz+n.xz*.31)*uLightScale;
    lp.x=clamp(lp.x,uLightLv.z,1./uLightLv.x-uLightLv.z)+lv/uLightLv.x;
    vec4 lightMap=texture2D(uLightMap,lp);
    vec3 lm=lightMap.rgb;
    float ly=samplePos.y-(lv-(1.-lightMap.a)*3.)*uLightLv.y;
    vec2 finish=texture2D(uSurfaceMap,lp).rg;
    vec4 fixtures=floor(texture2D(uFixtures,lp)*255.+.5);
    float kind=mod(fixtures.a,16.);
    ${scenery ? 'if(vSurface==6. && seaside){kind=6.; isGround=1.;}' : ''}
    ${uv ? 'if(vSurface==6.||vSurface==3.) {kind=vSurface;isGround=1.;finish.g=.85;}' : ''}
    ${!inst && !actor && !equipment && !uv ? 'if(vSurface==4.) {kind=1.;isGround=1.;}' : ''}
    float scatterSkin=0.;
    ${foliage ? plantFinish : wear(is)}

    vec3 specular=mix(vec3(.04),base,metal);
    #ifdef MATERIAL_ACTOR
    // Healthy skin has much less specular return than the wet tissue
    // around it. The stronger broad lobe below used to flatten the nose.
    if(tag==${M.skin}.||tag==${M.scar}.)specular=vec3(.025,.023,.022);
    if(tag==${M.weave}.||tag==${M.canvas}.||tag==${M.cloth}.)specular=vec3(.018+.008*lm.r*uClimate.z);
    #endif
    vec3 albedo=base*(1.-metal);
    ${foliage ? 'if(vSurface>=64.)specular=vec3(.016);' : ''}
    #ifdef WOODLAND
    if(tag==9.)specular=vec3(.001);
    #endif
    float day=uClimate.x;
    float shadeArea=step(uShade.x,samplePos.x)*step(uShade.y,samplePos.z)*step(samplePos.x,uShade.z)*step(samplePos.z,uShade.w);
    shadeArea*=step(uShadeY.x,samplePos.y)*step(samplePos.y,uShadeY.y)*mix(1.,1.-smoothstep(.15,.45,lm.r),uShadeIn);
    float shade=mix(1.,uShadeK*uShadeK,shadeArea);

    // Sky irradiance and local bounce in the shaded volume. Light map R
    // distinguishes direct sky access from interiors, including overpasses.
    vec3 bounce=mix(uAmbLo,uAmbHi,n.y*.5+.5);
    float contact=smoothstep(.06,.93,finish.r)*(1.-smoothstep(.03,1.72,ly));
    float outdoors=mix(.225+.29*day,1.,lm.r);
    vec3 ambient=bounce*outdoors*(1.-.44*contact);
    // Soft bounce off the wide screen. It also reaches the seat tops
    // and the exposed edge of a player standing in front of the image.
    if(kind==${carpet}.){
      vec3 screen=vW.x>372.?vec3(439.6,10.75,34.):vec3(334.4,10.75,80.);
      screen.z+=clamp(.72*(vW.z-screen.z),-6.,6.);
      vec3 spillDir=normalize(screen-vW);
      float fall=1./(1.+.00088*dot(screen-vW,screen-vW));
      float wrap=.44+.56*sat(.22+dot(n,spillDir));
      ambient+=(vec3(.061,.052,.057)+vec3(.184,.218,.242)*wrap*fall)*(1.-.67*contact);
    }
    vec3 sun=uSunCol*mix(.028,1.,lm.r)*(1.-.82*contact);
    vec3 keyDir=uSunDir;
    if(worldLighting<.5)keyDir=normalize(vec3(-.53,.83,-.37));
    float keyVisible=1.;
    if(uShadowStep.x>0. && worldLighting>.5 && lm.r>.01) {
       vec3 normal=normalize(vN);
       float grazing=1.-max(0.,dot(normal,keyDir));
       keyVisible=visibility(uKeyDepth,uKeyClip,vW+normal*(.023+.033*grazing)*uShadowStep.w,uShadowStep.x,(.00018+.00022*grazing)*uShadowStep.w);
       // Diffuse light spreads through tissue across the shadow edge.
       // Sample in millimetres, keeping the extra taps to close views.
       if(scatterSkin>.0 && uShadowStep.w<.21){
          float spread=.0041;
          vec3 pos=vW+normal*.00137;
          float a=visibility(uKeyDepth,uKeyClip,pos+vec3(spread,0.,0.),uShadowStep.x*3.4,.000016);
          float b=visibility(uKeyDepth,uKeyClip,pos+vec3(-spread*.5,spread*.87,0.),uShadowStep.x*3.4,.000016);
          float v=visibility(uKeyDepth,uKeyClip,pos-vec3(spread*.5,spread*.87,0.),uShadowStep.x*3.4,.000016);
          keyVisible=mix(keyVisible,(a+b+v)*.3333,scatterSkin*.72);
       }
       sun=uSunCol*mix(.028,1.,lm.r)*mix(.10,1.,keyVisible)*(1.-.21*contact);
       ambient*=mix(.83,1.,keyVisible);
    }
    if(day>.5 && lm.r>.025){
      // Soften cloud detail before projecting the cover on surfaces on
      // the ground. Use the world eye for the view layer's moving hands.
      float penumbra=cloudCover(lowDeck(samplePos,uSunDir),3.31).y;
      float cover=penumbra*smoothstep(.025,.659,lm.r);
      sun*=mix(vec3(1.102,1.083,1.021),vec3(.29,.327,.412),cover);
      ambient*=mix(vec3(1.),vec3(.749,.837,.921),cover);
    }
    vec3 c=albedo*ambient*ao+directLight(n,eye,keyDir,albedo,specular,rough)*sun;
    if(scatterSkin>.0){
      // Longer red transport at grazing incidence, shorter green and
      // blue travel. Preserve contrast on the specular lobe.
      vec3 range=vec3(.53,.317,.253);
      float cosine=dot(n,keyDir);
      vec3 wrap=max(vec3(0.),(cosine+range)/(1.+range));
      vec3 soft=albedo*(wrap-max(0.,cosine));
      c+=scatterSkin*soft*(sun+.13*uSunCol*lm.r);
    }
    // Evaluate a soft area around the brightest visible fixture with its
    // true incident direction. Less dominant sources contribute diffuse fill.
    vec2 offset=(fixtures.rg-128.)*.125+(.5-fract(lp*vec2(textureSize(uLightMap,0))))*.5;
    vec3 toLamp=vec3(offset.x,3.89-ly,offset.y);
    vec3 l=normalize(toLamp);
    float local=step(1.,fixtures.b);
    float lampFalloff=1.-smoothstep(3.6,6.3,ly);
    vec3 warm=uLampWarm*lm.g*lampFalloff, cool=uLampCool*lm.b;
    vec3 glow=warm+cool;
    vec3 lamp=(warm*lm.g+cool*lm.b)*(.8+1.15*sat(ly*.32));
    if(uLightCount>0){
      ${gridEval}
    }else{
    vec3 scatter=(glow*.24+lamp*.13)*albedo*ao;
    vec3 source=directLight(n,eye,l,albedo,specular,max(.31,rough));
    float poolVisibility=1.-contact*.67;
    if(uShadowStep.y>0. && local>.5 && worldLighting>.5){
      vec3 nearest=vW+toLamp;
      float matches=1.-smoothstep(.56,.94,distance(nearest,uPoolOrigin));
      if(matches>.0){
        float vis=visibility(uPoolDepth,uPoolClip,vW+normalize(vN)*.036,uShadowStep.y,.00054);
        poolVisibility=mix(poolVisibility,.08+.92*vis,matches);
        scatter*=.71+.29*poolVisibility;
      }
    }
    c+=scatter+source*local*lamp*poolVisibility;
    c+=uCeil*albedo*(.035+cool*.34+lamp*.21);
    }
    if(worldLighting<.5)c+=albedo*(.052+.12*max(n.y,0.));

    // Specular sky proxy and local light field for offscreen rays.
    float nv=sat(dot(n,eye));
    vec3 r=reflect(-eye,n);
    vec3 env=mix(uAmbLo,uAmbHi*1.6,smoothstep(-.36,.62,r.y))*outdoors;
    vec3 f=fresnel(specular,nv)*sqr(1.-.74*rough);
    ${foliage ? 'if(vSurface>=64.)f*=.087;' : ''}
    #ifdef WOODLAND
    if(tag==9.)f*=.021;
    #endif
    c+=env*f*ao*(1.-.55*contact);
    if(worldLighting<.5){
      // The foreground has its own projection. Couple its exposure to the
      // current room and its responses to the torch and pulse.
      vec3 sky=vec3(.39,.47,.59)*(.53+.56*day+.17*uTorchOn);
      float strip=smoothstep(.51,.68,r.y+.21*r.x)*(1.-smoothstep(.82,.98,r.y+.21*r.x));
      float slash=exp(-29.*abs(r.x-.78*r.z+.42));
      c+=f*sky*(.52+strip*.724+slash*1.32);
      c+=directLight(n,eye,normalize(vec3(-.783,.5,.374)),albedo,specular,rough)*vec3(.413,.47,.53);
      c+=directLight(n,eye,normalize(vec3(.131,.53,-1.)),albedo,specular,rough)*vec3(4.12,1.73,.58)*uGlint;
    }
    if(isGround>.5){
      vec2 ray=lp+r.xz*(3.8/max(.11,r.y))*uLightScale;
      vec2 lo=vec2(lv/uLightLv.x+uLightLv.z,0.);
      vec2 hi=vec2((lv+1.)/uLightLv.x-uLightLv.z,1.);
      vec2 lights=textureLod(uLightMap,clamp(ray,lo,hi),0.).gb;
      lights=pow(lights,vec2(5.))*smoothstep(vec2(.016),vec2(.19),lm.gb);
      c+=(uLampWarm*lights.x+uLampCool*lights.y)*f*(.92+puddle*1.23);
    }
    #if defined(ARCHITECTURE)
    c+=emit*base;
    #elif !defined(PLANE_CEIL)
    ${foliage ? transmission : polish(is)}
    #endif
    c*=shade;
    ${stageLight}
    // Shared player and network beam falloff. Preserve colour and shape cues
    // on very dark clothing without lifting unlit parts of the room.
    vec3 torch=vec3(0.);
    if(worldLighting>.5){
      if(uTorchOn>.5){
        vec3 delta=vW-uTorchPos;
        // The original falloff reaches exactly zero outside the cone.
        // Only light-bearing fragments need shadow samples and a specular lobe.
        float power=flashlight(uTorchPos,uTorchDir,delta);
        if(power>0.){
          float blocked=1.;
          if(uShadowStep.z>0.)blocked=.06+.94*visibility(uBeamDepth,uBeamClip,vW+normalize(vN)*.017,uShadowStep.z,.00013);
          torch+=blocked*power*beamLight(n,eye,normalize(-delta),albedo,specular,rough);
        }
      }
      for(int i=0;i<uMateCount;++i){
        vec3 delta=vW-uMateTorch[i].xyz;
        float beam=flashlight(uMateTorch[i].xyz,uMateDir[i],delta);
        if(beam>0.)torch+=beam*beamLight(n,eye,normalize(-delta),albedo,specular,rough);
      }
    }
    #ifdef MATERIAL_ACTOR
    // Match the bright central spot to local head exposure, including
    // multiple player lights. Leave distant cues and reflective tape alone.
    if(vWear.y==${B.head}. && scatterSkin>0.){
      float hot=value(torch);
      float gain=.784-.328*smoothstep(.047,.82,hot);
      gain*=1./(1.+.31*hot);
      torch*=mix(gain,1.,.46*float(tag==${M.infected}.))*mix(.65,1.,ao);
    }else if(tag==${M.hair}.||tag==${M.lock}.||tag==${M.tooth}.){
      torch*=.64;
    }
    #endif
    c+=torch*vec3(.98,.97,.86)*mix(uTorchK,max(uTorchK,.9),shadeArea);
    ${localRadiance}
    c=printFilm(c*uGrade);
    float mirror=isGround*min(.92,(puddle*.89+finish.g*(1.-uClimate.z*lm.r)*.33)*(.49+fifth(1.-nv)*.61))*(1.-air(vW));
    #ifdef MATERIAL_SCENERY
      if(tag==${M.surface}.&&n.y>.62)mirror=(.32+.48*fifth(1.-nv))*(1.-air(vW));
    #endif
    gl_FragColor=vec4(fogged(c,vW),${decal ? 'paint.a*(1.-smoothstep(.48,.77,grit.b*.6+patina.r*.4)*.97)' : '1.-mirror'});
  }
#endif
`;
}
