// Compact clustered local illumination. A cell stores up to four
// emitters with sub-tile LOS. One table covers all storeys. Moving items,
// characters and the architecture sample the same field. No GPU light
// lists or per-material permutations required.
import { TILE } from '../../../shared/constants';
import type { Vec2 } from '../../../shared/level';
import type { V3 } from '../colour';

// Shared clock for beacon glass and the atmosphere's glare sprites.
export { BLINK, BLINK_ON } from '../light-site';

export const Source = {
  fluorescent: 0,
  filament: 1,
  sodium: 2,
  guard: 3,
  aqua: 4,
  shop: 5,
  ballast: 6,
  overcast: 7,
} as const;
export interface Luminaire extends Vec2 {
  /** Height above the floor, independent of Vec2.y, the floor itself. */
  height: number;
  hue: number;
  power: number;
  /** 0 point, 1 and 2 tubes along X and Z, 3 downward shade. */
  axis: number;
  /** Smaller task and sign lights do not need an entire shadow map. */
  pool: boolean;
}

const { min, max, round, floor, ceil, hypot } = Math;
const clamp = (v: number, a: number, b: number) => min(b, max(a, v));
export const reach = (kind: number) =>
  kind === Source.sodium ? 11.75 : kind >= Source.guard && kind <= Source.shop ? 4.625 : 9.625;
// One chapter-wide table, indexed by the three-bit emitter code. Reach
// is shared with the cluster builder. The ballast still flickers at the
// exact fragment time and keeps its own tint in the shader.
export function lampTable(warm: V3, cool: V3) {
  const tint: Record<keyof typeof Source, V3> = {
    fluorescent: cool,
    filament: [2.04, 1.12, 0.596],
    sodium: warm,
    guard: [2.68, 0.394, 0.112],
    aqua: [0.274, 1.11, 1.15],
    shop: [1.97, 1.13, 0.496],
    ballast: cool,
    overcast: [1.26, 1.71, 1.94],
  };
  const values = new Float32Array(8 * 4);
  for (const key of Object.keys(Source) as (keyof typeof Source)[]) {
    const tone = Source[key];
    values.set(tint[key], tone * 4);
    values[tone * 4 + 3] = reach(tone) ** 2;
  }
  return values;
}
export const isWarm = (kind: number) =>
  kind === Source.filament ||
  kind === Source.sodium ||
  kind === Source.shop ||
  kind === Source.guard;
const limit = 4,
  stride = limit + 1;
export function cluster(width: number, height: number, levels: number) {
  const w = width * levels;
  const field = new Uint8Array(w * height * stride * 4);
  const rank = new Float32Array(w * height * limit);
  const add = (l: Luminaire, lv: number, dim: number, solid: (x: number, z: number) => boolean) => {
    const power = round(clamp(l.power * dim * 24, 0, 31));
    if (!power || lv < 0 || lv >= levels) return;
    const r = reach(l.hue);
    const x0 = max(0, floor((l.x - r) / TILE)),
      x1 = min(width - 1, ceil((l.x + r) / TILE));
    const z0 = max(0, floor((l.z - r) / TILE)),
      z1 = min(height - 1, ceil((l.z + r) / TILE));
    const lx = floor(l.x / TILE),
      lz = floor(l.z / TILE);
    // Keep authored junction lamps on a grid corner. Start the ray just
    // inside the quadrant it travels through, even at a shared wall.
    const test = (x: number, z: number) => {
      const dx = x - l.x,
        dz = z - l.z;
      const n = ceil(max(Math.abs(dx), Math.abs(dz)) / 0.44);
      for (let i = 1; i < n; i++) {
        const a = floor((l.x + (dx * i) / n) / TILE),
          b = floor((l.z + (dz * i) / n) / TILE);
        if ((a !== lx || b !== lz) && solid(a, b)) return 0;
      }
      return 1;
    };
    const h = clamp(round(l.height * 8), 1, 63) + (l.axis << 6);
    for (let iz = z0; iz <= z1; iz++) {
      for (let ix = x0; ix <= x1; ix++) {
        if (solid(ix, iz)) continue;
        const x = (ix + 0.5) * TILE,
          z = (iz + 0.5) * TILE;
        const d = hypot(x - l.x, z - l.z);
        if (d >= r + 1.414) continue;
        const k = iz * w + lv * width + ix;
        const edge = 1 - min(0.995, (d / r) ** 2);
        const score = (power * edge * edge) / (3 + d * d + (l.height - 1.2) ** 2);
        if (rank[k * limit + limit - 1] >= score) continue;
        const mask =
          test(x - 1, z - 1) +
          2 * test(x + 1, z - 1) +
          4 * test(x - 1, z + 1) +
          8 * test(x + 1, z + 1);
        if (!mask) continue;
        const o = (iz * w * stride + lv * width + ix) * 4,
          s = w * 4;
        let slot = limit - 1;
        while (slot > 0 && score > rank[k * limit + slot - 1]) {
          rank[k * limit + slot] = rank[k * limit + slot - 1];
          field.copyWithin(o + slot * s, o + (slot - 1) * s, o + (slot - 1) * s + 4);
          field[o + s * limit + slot] = field[o + s * limit + slot - 1];
          slot--;
        }
        rank[k * limit + slot] = score;
        const dst = o + slot * s;
        field[dst] = clamp(128 + round((l.x - x) * 8), 0, 255);
        field[dst + 1] = clamp(128 + round((l.z - z) * 8), 0, 255);
        field[dst + 2] = h;
        field[dst + 3] = power + (l.hue << 5);
        field[o + s * limit + slot] = mask;
      }
    }
  };
  return { width: w, height: height * stride, field, add };
}

// The secondary term broadens the reflection along a tube. The direct
// lobe still uses GGX with the normal of the actual material.
export const gridUniforms = /* glsl */ `
  uniform highp sampler2D uLightGrid;
  uniform highp vec4 uLocalOutput[8];
  #ifdef FOUR_LIGHTS
  const int uLightCount=4;
  #else
  uniform int uLightCount;
  #endif
  float current(float t){
    float drift=sin(t*3.41)+sin(t*5.12+.49)+.34*cos(t*13.1);
    return .88-.33*smoothstep(1.01,1.83,drift);
  }`;

export const gridEval = /* glsl */ `
    vec2 tc=(samplePos.xz+n.xz*.294)*.5;
    vec2 tile=floor(tc);
    vec2 uv=fract(tc);
    float slab=clamp(lv-floor(.5+3.*(1.-lightMap.a)),0.,lv);
    ivec2 cell=ivec2(tile.x+slab*(float(textureSize(uLightGrid,0).x)/uLightLv.x),tile.y*5.);
    cell=clamp(cell,ivec2(0),textureSize(uLightGrid,0)-ivec2(1,5));
    ivec4 cover=ivec4(texelFetch(uLightGrid,cell+ivec2(0,4),0)*255.+.5);
    vec3 reflected=reflect(-eye,n);
    vec3 top=vec3(0.);
    // The grid builder packs influences from slot zero. Skip all radiance
    // and BRDF work in an empty cell, retaining sky and ceiling bounce.
    if(cover.r!=0){
      float dominant=-1.;
      for(int i=0;i<4;i++){
        if(i>=uLightCount||cover[i]==0)break;
        ivec4 pt=ivec4(texelFetch(uLightGrid,cell+ivec2(0,i),0)*255.+.5);
        int payload=pt.a,tone=payload>>5,mode=pt.b>>6;
        float strength=float(payload&31)*(1./24.);
        float height=float(pt.b&63)*.125;
        vec3 absolute=vec3((tile.x+.5)*2.+float(pt.r-128)*.125,slab*uLightLv.y+height,(tile.y+.5)*2.+float(pt.g-128)*.125);
        vec3 path=absolute-samplePos;
        float d2=dot(path,path);
        bool accent=tone>=3&&tone<=5;
        vec4 outputLight=uLocalOutput[tone];
        if(d2>outputLight.a)continue;
        // A clear ray to all four corners interpolates to one everywhere.
        float clear=1.;
        if(cover[i]!=15){
          vec4 trans=vec4(ivec4(cover[i])&ivec4(1,2,4,8))*vec4(1.,.5,.25,.125);
          clear=mix(mix(trans.x,trans.y,uv.x),mix(trans.z,trans.w,uv.x),uv.y);
        }
        vec3 energy=outputLight.rgb;
        if(tone==6)energy*=vec3(.62,.91,.94)*current(uTime);
        float fade=sqr(sat(1.-d2/outputLight.a));
        float fall=accent?4.1/(d2+1.87):23.1/(d2+5.24);
        vec3 radiance=energy*(strength*clear*fall*fade);
        vec3 incoming=path*inversesqrt(max(.0001,d2));
        float vis=1.-contact*.518;
        if(uShadowStep.y>0.&&!accent&&worldLighting>.5&&distance(absolute,uPoolOrigin)<.24){
          float shadow=visibility(uPoolDepth,uPoolClip,vW+normalize(vN)*.029,uShadowStep.y,.000381);
          vis=min(vis,.094+.906*shadow);
        }
        float attenuation=1.-.87*sat(-incoming.y);
        if(tone==0||tone==6)attenuation*=.76-.141*day;

        vec3 diffuse=radiance*attenuation;
        vec3 line=vec3(0.);
        if(mode==3){
          // The shade cuts light above its lip, leaving a weak ceiling bounce.
          diffuse*=.19+.81*smoothstep(-.17,.42,incoming.y);
        }else if(mode!=0){
          vec3 t=mode==1?vec3(1.,0.,0.):vec3(0.,0.,1.);
          vec3 closest=max(0.,dot(reflected,path))*reflected-path;
          vec3 axis=t*clamp(dot(closest,t),-.723,.723);
          float blur=(.051+rough*rough)*(.66+sqrt(d2)*.69);
          line=radiance*(exp(-dot(closest-axis,closest-axis)/(blur*blur))*.28);
        }
        float weight=value(diffuse);
        if(weight>dominant){
          l=incoming;dominant=weight;
        }
        c+=directLight(n,eye,incoming,albedo,specular,max(.281,rough))*diffuse*vis;
        c+=line*specular*vis*(2.6-rough*2.4);
        top+=radiance*(.108+.061*max(n.y,.0))*(.56+.44*vis);
      }
    }
    c+=(.117*glow+top)*albedo*ao;
    c+=uCeil*albedo*(.018+top*.596+glow*.067);
`;
