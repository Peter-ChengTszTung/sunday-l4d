// Rasterise four cylindrical strips of eroded terrain front to back from
// their shared axis. Two normal components (tangent and up), an optical
// distance and coverage make a compact horizon that can be re-lit in place.
// The altitude range is [-.042, .398] metres per metre of radial distance.
import { seedStream } from './grain';
const { floor, cos, sin, min, max, abs, PI, hypot, round } = Math;
export const RANGE_W = 4096,
  RANGE_H = 288;
const W = RANGE_W,
  H = RANGE_H,
  RAD = (2 * PI) / W;
const STEP = 52;
const clamp = (v: number) => min(1, max(0, v));
const smooth = (v: number) => v * v * (3 - 2 * v);
const random = seedStream(1379139);
const field = Float32Array.from({ length: 65536 }, () => random() * 2 - 1);
function noise(x: number, y: number, mask = 255) {
  const i = floor(x),
    j = floor(y);
  const u = smooth(x - i),
    v = smooth(y - j);
  const a = (j & 255) << 8,
    b = ((j + 1) & 255) << 8;
  const x0 = i & mask,
    x1 = (i + 1) & mask;
  const p = field[a + x0],
    q = field[b + x0];
  return (1 - v) * (p + (field[a + x1] - p) * u) + v * (q + (field[b + x1] - q) * u);
}

export function relief() {
  const out = new Uint8Array(W * H * 4);
  const tops = new Int16Array(W);
  const a = new Float32Array(W);
  const ground = new Float32Array(W * (STEP + 1));
  const turn = new Float32Array(W);
  const bend = new Float32Array(W);
  for (let k = 0; k < 4; k++) {
    // The long scales describe spurs delimiting drainage basins. The
    // finer ridged noise is domain warped by those same valley walls.
    const base = [0.021, 0.051, 0.091, 0.123][k],
      amp = [0.049, 0.09, 0.113, 0.148][k];
    const dist = [0.21, 0.274, 0.331, 0.414][k];
    const seed = k * 35.5 + 53;
    for (let i = 0; i < W; i++) {
      const t = i * RAD;
      const f =
        sin(t * 7 + seed) + 0.52 * cos(t * 15 + 0.61 * seed) + 0.54 * sin(t * 4 + 0.43 * seed);
      a[i] = base + amp * (0.56 + 0.239 * f + 0.31 * cos(3 * t + k * 31) + 0.24 * sin(t * 9 + k));
      turn[i] = 0.22 * sin(t * 7 + seed) + 0.091 * cos(t * 13 + seed) + 0.036 * sin(t * 24 + k);
      bend[i] = 1.92 * cos(4 * t - seed) + 1.44 * sin(t * 7 + k) + 0.71 * sin(t * 14 + k);
    }
    for (let j = 0; j <= STEP; j++) {
      const v = j / STEP;
      const run = 1 - (1 - v) ** 1.23;
      for (let i = 0; i < W; i++) {
        const x = i * (32 / W);
        const peak = clamp(v * (1.15 + 0.184 * turn[i]) + 0.021 * bend[i]);
        const y = seed + v * 1.413 + turn[i];
        const curl = noise(x, y, 31);
        let u = x + run * bend[i] * 0.23 + v * 0.29 * curl;
        let t = y + 0.41 * curl;
        const spur = noise(u, t, 31);
        u += 0.14 * spur;
        t += 0.23 * spur;
        const spur2 = noise(u * 2, 2 * t + 4, 63);
        // Exact integer numbers of periods around the circumference.
        const split = abs(noise(u * 4 + spur2 * 0.51, t * 4 + 8, 127));
        const shale = abs(noise(u * 8 + 0.47 * split, t * 6 + 14));
        const toe = -0.051 + 0.018 * k;
        const face = toe + (a[i] - toe) * peak;
        const rough =
          amp *
          (0.21 * spur + 0.134 * spur2 - 0.113 * split - 0.067 * shale + 0.061) *
          (0.5 + run * 0.5);
        // The front edge of the next ridge is in the valley behind
        // the previous one, even where that previous ridge is very low.
        ground[j * W + i] =
          face + rough + (0.00073 - 0.000131 * k) * noise(i * 0.5 + turn[i], seed + v * 13.1);
      }
    }
    for (let j = 1; j <= STEP; j++) {
      const id = j * W;
      const fog = round((0.051 + 0.209 * k + (0.149 * j) / STEP) * 255);
      for (let i = 0; i < W; i++) {
        const v = ground[id + i];
        let top = clamp((0.042 + v) / 0.44) * H;
        // Wind-pruned crowns break the profile of the nearer slopes.
        if (k < 2 && j > STEP * 0.82) top += 3.32 * max(0, noise(i * 0.5, 125 + k));
        const end = min(H, round(top));
        if (end <= tops[i]) continue;
        const dh =
          (ground[id + ((i + 1) & (W - 1))] - ground[id + ((i - 1) & (W - 1))]) / (2 * RAD);
        const radial = max(0, ((v - ground[id + i - W]) * STEP) / dist + v);
        const len = hypot(1, dh, radial);
        const r = round(127.5 * (1 - dh / len)),
          g = round(255 / len);
        for (let y = tops[i]; y < end; y++) {
          const o = (y * W + i) * 4;
          out[o] = r;
          out[o + 1] = g;
          out[o + 2] = fog;
          out[o + 3] = 255;
        }
        tops[i] = end;
      }
    }
  }
  return out;
}

export const rangeLight = /* glsl */ `
  uniform sampler2D uRelief;
  // azimuth, steepness, open sea bearing, true for sea
  uniform vec4 uRange;
  vec3 landscape(vec3 d,vec3 sky,vec3 light,float day,float dawn,float rain,float aerosol){
    float h=d.y/max(length(d.xz),.012);
    if(h>.399||h<-.042)return sky;
    float phi=atan(d.z,d.x);
    float facing=cos(phi-uRange.z);
    float gap=uRange.w>.5 ? 1.-smoothstep(-.136,.311,facing) :
              1.-dawn*.84*smoothstep(.836,1.,facing);
    float scale=max(.005,gap*uRange.y);
    float elevation=h/scale;
    if(elevation>.396||elevation<-.041)return sky;
    vec2 uv=vec2(phi*.15915494+uRange.x,(.042+elevation)/.44);
    vec4 face=textureLod(uRelief,uv,0.);
    float cover=smoothstep(.08,.956,face.a)*smoothstep(.0,.054,gap);
    vec3 surface=face.rgb/max(.001,face.a);
    vec2 slopes=vec2(surface.r*2.-1.,surface.g);
    float along=sqrt(max(0.,1.-dot(slopes,slopes)));
    vec2 radial=normalize(d.xz);
    vec3 normal=normalize(vec3(-radial.x*along-radial.y*slopes.x,slopes.y+.02,-radial.y*along+radial.x*slopes.x));
    float depth=surface.b;
    vec2 p=vec2(phi*.15915494,h*4.61);
    vec4 crag=textureLod(uWeather,p*vec2(43.,1.71),1.);
    vec4 spurs=textureLod(uWeather,p*vec2(119.,4.6)+crag.gr*.33,1.36);
    float grit=.39*crag.g+.61*spurs.r;
    float diffuse=dot(normal,normalize(uSunDir));
    float warm=smoothstep(.39,.941,diffuse+.223*(grit-.51));
    float away=smoothstep(-.7,-.17,diffuse);
    float pale=smoothstep(.279,.342,elevation+(crag.r-.5)*.139+normal.y*.045)*smoothstep(.45,.76,depth);
    vec3 tree=vec3(.023,.079,.054);
    vec3 stone=vec3(.173,.151,.134);
    vec3 hill=mix(tree,stone,smoothstep(.089,.267,elevation+.041*(grit-.5)));
    hill=mix(hill,vec3(.619,.669,.744),pale);
    vec3 c=vec3(.029,.07,.098)*(.68+.57*away);
    c+=hill*(.28+.28*warm+.17*normal.y)*(.43+1.19*grit);
    c*=mix(.13,1.,day)+.14*dawn;
    c+=light*(.021+.26*day+.39*dawn)*warm*(.324+.86*grit)*(1.-.6*rain);
    float veil=exp(-depth*1.086)*(.748+.129*day);
    c=mix(c,vec3(.109,.266,.394),.173*day);
    float vapor=textureLod(uWeather,vec2(phi*.95492966+h*.3,h*3.47)+vec2(.014*spurs.r,crag.r*.047)+vec2(uTime*.00076,0),1.).g;
    veil*=smoothstep(-.018,.038,h+.018*(vapor-.5));
    veil*=1.-.62*(1.-smoothstep(.018,.09+.023*vapor,h))*smoothstep(.49,.73,vapor);
    veil*=1.-.7*aerosol;
    vec3 hazed=mix(uHaze,sky,.74*smoothstep(.02,.32,h));
    hazed*=mix(vec3(1.),vec3(.756,.903,1.07),day*smoothstep(.023,.221,h));
    return mix(sky,mix(hazed,c,veil),cover*smoothstep(-.025,.011,h));
  }
`;
