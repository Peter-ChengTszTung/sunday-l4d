// Ordinary infected keep six shared base meshes and draw groups. An id
// selects a fit, fabric dye lot and skin condition. A signed integer in the
// existing instance padding survives Float32 upload exactly through 23 bits.
// Zero keeps the original fitting available to the studio and unit tests.
import { M } from './forge';
import { B } from './skeleton';

export function identity(id: number) {
  let x = (id ^ 0x59bdc4b7) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return 1 + ((x ^ (x >>> 16)) & 0x3fffff);
}
export const fitting = (id: number, rest: boolean) => (rest ? 1 + id : -id);
export function measure(code: number) {
  // The low word dyes the fabric. Recombine the high word independently
  // for the build and face, so hair colour doesn't specify the gait.
  const draw = () => {
    code = (Math.imul(code, 1664525) + 1013904223) >>> 0;
    return code / 2147483648 - 1;
  };
  const width = 0.973 + 0.092 * draw();
  const depth = 0.998 + 0.059 * draw();
  return {
    width,
    depth,
    skull: (1 + 0.077 * draw()) / width,
    length: 1 + 0.054 * draw(),
    bridge: (1 + 0.047 * draw()) / depth,
    slouch: draw(),
    reach: draw(),
    balance: draw(),
    loose: draw(),
  };
}
export type Measurements = ReturnType<typeof measure>;

// Pigment after the fabric weave and hair tangent decode and before the
// bind-space directional damage. No additional textures, material swaps,
// screen-space coordinates or per-frame CPU colour work.
export const pigment = /* glsl */ `
#ifdef MATERIAL_ACTOR
if(vWear.z>.5){
  float dna=vWear.z;
  float limb=vWear.y;
  float ageBand=mod(floor(dna/4096.),32.)/31.;
  float flush=mod(floor(dna/512.),8.)/7.;
  if(tag==${M.weave}.||tag==${M.cloth}.||tag==${M.canvas}.||tag==${M.linen}.){
    // Dyes are reflectance ratios relative to grey. Retain some of
    // each base garment's contrast, stains and different inset panels.
    bool upper=limb==${B.spine}.||limb==${B.armL}.||limb==${B.armR}.||limb==${B.foreL}.||limb==${B.foreR}.||limb==${B.loose}.;
    float luma=dot(base,vec3(.266,.56,.174));
    if(upper){
      int dyeLot=int(mod(dna,16.));
      const vec3 swatch[16]=vec3[16](
        vec3(1.61,.83,.61),vec3(.695,1.01,1.19),vec3(.907,.925,.849),vec3(1.49,1.13,.79),
        vec3(.47,.635,.76),vec3(1.24,1.24,.807),vec3(.592,.784,.68),vec3(1.13,.517,.482),
        vec3(1.35,1.36,1.264),vec3(.958,.779,1.09),vec3(1.27,.919,.695),vec3(.57,.502,.484),
        vec3(.831,1.051,1.035),vec3(1.15,.949,.904),vec3(1.08,.853,.481),vec3(.713,.74,.852));
      float weight=mod(floor(dna/16.),4.);
      float worn=.857+weight*.109;
      vec3 cloth=swatch[dyeLot]*min(.64,luma*worn);
      // Printed fasteners and old blood take up less of the new dye.
      float red=smoothstep(.071,.133,base.r-max(base.g,base.b));
      float preserve=.14+.21*step(1.5,weight)+.33*red+.32*smoothstep(.46,.83,luma);
      base=mix(cloth,base,min(preserve,.95));
    } else if((limb>=${B.legL}.&&limb<=${B.shinR}.)||limb==${B.pelvis}.){
      float lot=mod(floor(dna/64.),8.)/7.;
      vec3 jeans=mix(vec3(.618,.743,.86),vec3(1.41,1.25,.982),lot);
      base=mix(base,jeans*luma,.672);
    }
  }else if(tag==${M.infected}.||tag==${M.skin}.){
    // Perfusion and sun exposure vary independently of the stage of
    // decay. Distinct discolouration on one temple and the cheek below.
    vec3 skinTone=mix(vec3(.779,.692,.621),vec3(1.113,1.137,1.118),flush);
    skinTone*=mix(vec3(1.066,.974,.93),vec3(.953,1.028,1.08),ageBand);
    base*=skinTone;
    if(limb==${B.head}.){
      vec3 h=vBind;
      float side=mod(floor(dna/131072.),2.)*2.-1.;
      vec2 spot=h.xy-vec2(side*(.037+.021*ageBand),.014+.057*fract(dna/64.));
      spot.y+=spot.x*side*(.17+.48*flush);
      float face=1.-smoothstep(-.051,.013,h.z);
      float bruise=exp(-sqr(spot.x/.034)-sqr(spot.y/.021))*face;
      float marbling=smoothstep(.206,.718,grit.b+patina.g*.326);
      base*=1.-bruise*vec3(.28,.649,.377)*marbling;
      rough-=.088*bruise;
    }
  }else if(tag==${M.lock}.||tag==${M.hair}.){
    float grey=smoothstep(.627,1.,ageBand);
    float brown=mod(floor(dna/262144.),16.)/15.;
    vec3 colour=mix(vec3(.579,.614,.683),vec3(1.49,1.19,.948),brown);
    float luma=dot(base,vec3(.26,.583,.157));
    vec3 silver=vec3(1.,.98,.907)*min(.589,luma*2.17+.061);
    base=mix(base*colour,silver,grey*.948);
    rough+=.037*grey;
  }
}
#endif
`;
