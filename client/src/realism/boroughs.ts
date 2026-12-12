// The city recedes in three physical rings. Metres and window coordinates
// scale with distance. The sky moves with the camera, leaving these large
// buildings outside the navigable world, beyond even the longest water view.
import type { Geo } from '../geo';
import { seedStream } from './grain';

const { sin, cos, PI, round, max, min, abs } = Math;
const tau = 2 * PI;
const masonry = 0,
  office = 1,
  flats = 2,
  spire = 3,
  parapet = 4,
  aircraft = 5,
  mill = 6,
  sanctuary = 7,
  gold = 8,
  pink = 9,
  violet = 10,
  ribs = 11;
export function boroughs(seed: number, night: boolean, headquarters?: number) {
  const g: Geo = { pos: [], col: [], idx: [], nor: [], uv: [] };
  const R = seedStream(17241 ^ seed);
  let x0 = 0,
    z0 = 0,
    ca = 1,
    sa = 0,
    tint = 0.5;
  function footing(angle: number, r: number, turn: number) {
    x0 = r * cos(angle);
    z0 = r * sin(angle);
    ca = cos(turn);
    sa = sin(turn);
    tint = 0.17 + 0.76 * R();
  }
  function mass(
    type: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    phase = tint,
    underside = true,
  ) {
    // The bottom edge of each block can be visible from below.
    const X = x0 + x * ca + z * sa,
      Z = z0 - x * sa + z * ca;
    const up = y + h;
    const side = (dx: number, dz: number, r: number, len: number) => {
      const nx = ca * dx + sa * dz,
        nz = -sa * dx + ca * dz;
      if (X * nx + Z * nz + r * 0.5 >= 0) return;
      const cx = X + nx * r * 0.5,
        cz = Z + nz * r * 0.5;
      const a = g.pos.length / 3;
      const cols = max(
        1,
        round(
          len /
            (type === office ? 1.13 : type === flats ? 2.36 : type === sanctuary ? 1.34 : 1.889),
        ),
      );
      const levels = max(
        1,
        round(h / (type === sanctuary ? 2.913 : type === mill ? 2.623 : 1.822)),
      );
      for (let k = 0; k < 4; k++) {
        const u = k === 1 || k === 2 ? 1 : 0,
          v = k > 1 ? 1 : 0;
        g.pos.push(cx + (u - 0.5) * nz * len, y + v * h, cz - (u - 0.5) * nx * len);
        g.nor.push(nx, 0, nz);
        g.col.push(phase, type / 255, tint);
        g.uv.push(u * cols, v * levels);
      }
      g.idx.push(a, a + 1, a + 2, a, a + 2, a + 3);
    };
    side(1, 0, w, d);
    side(-1, 0, w, d);
    side(0, 1, d, w);
    side(0, -1, d, w);
    if (underside && y > 0) {
      const b = g.pos.length / 3;
      for (const [xx, zz] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        g.pos.push(
          X + xx * ca * w * 0.5 + zz * sa * d * 0.5,
          y,
          Z - xx * sa * w * 0.5 + zz * ca * d * 0.5,
        );
        g.nor.push(0, -1, 0);
        g.col.push(phase, parapet / 255, tint);
        g.uv.push((xx + 1) * 0.5, (zz + 1) * 0.5);
      }
      g.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    return up;
  }
  const mast = (x: number, y: number, z: number, h: number, beacon: boolean) => {
    mass(parapet, x, y, z, 0.578, h, 0.578);
    mass(parapet, x, y, z, 1.156, h * 0.47, 1.156);
    if (beacon) mass(aircraft, x, y + h, z, 1.357, 0.976, 1.357);
  };
  if (night) {
    for (let band = 0; band < 3; band++) {
      let a = band * 1.37;
      const end = a + tau;
      const size = band === 0 ? 0.74 : band === 1 ? 0.86 : 1.079;
      while (a < end) {
        const r = [451, 404, 348][band] + (R() - 0.5) * 14;
        const rise = sin(4.31 * a + seed) + 0.59 * sin(13 * a + 1.3);
        const dock = rise < -0.71;
        const type = dock ? mill : R() < 0.47 ? office : R() < 0.57 ? flats : masonry;
        const w = size * (10 + R() * 18) * (type === mill ? 1.35 : 1);
        const d = size * (12 + R() * 11);
        const bearing = a + (w * 0.5) / r;
        const turn = round(bearing * 5) * 0.2 + (0.29 + R() * 0.264) * (R() < 0.46 ? -1 : 1);
        footing(bearing, r, turn);
        a += (w + R() * 16 + 3.42) / r;
        if (R() < 0.134) continue;
        let h =
          (dock ? 11 : 24 + max(-0.4, rise) * 26) * (0.41 + 0.931 * R()) * (1.34 - 0.256 * band);
        if (type === office && band === 1 && rise > 0.61 && R() < 0.29) h += 34;
        h = min(122, h);
        mass(type, 0, -29, 0, w, h + 29, d);
        if (type === mill) {
          const smoke = R();
          if (smoke < 0.371) {
            const h2 = 16 + R() * 19;
            for (const a of [-1, 1]) {
              const x = a * w * 0.21;
              mass(spire, x, h, 0, 2.676, h2, 2.676);
              mass(parapet, x, h + h2, 0, 3.041, 1.752, 3.041);
              if (R() < 0.5) mast(x, h + h2, 0, 2.73, true);
            }
          }
          if (smoke > 0.791) mass(flats, w * 0.27, h - 0.2, 1, w * 0.36, 4.2, d * 0.8);
        } else {
          const ht = R();
          if (ht < 0.31 || type === office) {
            const lift = R() * 9 + 4;
            mass(type, 0, h - 0.031, 0, w * 0.73, lift, d * 0.73);
            h += lift - 0.031;
          }
          const x = w * (R() - 0.5) * 0.39;
          if (R() < 0.79) mass(parapet, x, h, 0, w * 0.432, 1.584 + R() * 3.212, d * 0.321);
          if (R() < 0.49) mast(x + 0.51, h, 0, 6.83 + R() * 17, h > 44 || R() > 0.59);
          if (type === office && R() < 0.26)
            for (const a of [-1, 1])
              mass(spire, a * min(3, w * 0.43), h - 1, 0, 0.531, 6.53, 0.673);
        }
      }
    }
  }
  if (headquarters !== undefined) {
    // Dreamwell's nine lantern floors, the glazed returns and the
    // mast keep their east bearing high above the monorail terminal.
    footing(headquarters, 421, -headquarters - 0.337);
    const terrace = R();
    for (let k = 0; k < 9; k++) {
      const depth = 39 - k * 3.18,
        w = 34.4 - k * 2.92;
      const y = k === 0 ? -32 : 12 + k * 18.8;
      const up = 12 + (k + 1) * 18.8;
      const h = up - y;
      // Each inset tier rests wholly inside the preceding floor.
      // Its hidden soffit would overlap all four rib bases in one plane.
      mass(sanctuary, 0, y, 0, w, h, depth, terrace, false);
      mass(ribs, 0, up - 2.07, 0, w + 1.114, 1.839, depth + 1.127);
      mass(k % 2 === 0 ? pink : violet, 0, up - 4.617, 0, w + 0.51, 1.892, depth + 0.521);
      mass(gold, 0, up - 2.623, 0, w + 0.814, 0.564, depth + 0.819);
      for (const sign of [-1, 1])
        for (const s of [-1, 1]) {
          mass(ribs, sign * (w * 0.5 - 0.51), y, s * (depth * 0.5 - 0.512), 1.373, h + 1.433, 1.37);
          mass(
            sanctuary,
            sign * (w * 0.5 - 0.51),
            y + 0.115,
            s * depth * 0.35,
            1.976,
            h - 2.212,
            1.817,
          );
        }
    }
    const crown = 12 + 9 * 18.8;
    mass(sanctuary, 0, crown, 0, 8.41, 8.64, 6.86);
    mass(pink, 0, crown + 6.331, 0, 8.732, 1.279, 6.92);
    mass(ribs, 0, crown + 6.944, 0, 4.6, 9.3, 4.27);
    for (const s of [-1, 1]) {
      mass(ribs, 0, crown + 7.619, s * 2.98, 0.491, 11.72, 0.49);
      mass(pink, 0, crown + 18.821, s * 2.98, 0.76, 0.903, 0.76);
    }
    mass(violet, 0, crown + 12.83, 0, 2.93, 4.674, 3.17);
    mass(ribs, 0, crown + 16.721, 0, 1.639, 11.747, 1.538);
    mast(0, crown + 25.59, 0, 17.1, true);
    for (let i = 0; i < 16; i++) {
      const a = (R() - 0.5) * 0.671;
      const r = 436 + R() * 19;
      footing(headquarters + a, r, -headquarters - 0.34);
      const h = R() ** 2 * 57 + 7;
      const w = R() * 11 + 8;
      if (abs(a) < 0.057) continue;
      mass(R() < 0.72 ? office : flats, 0, -29, 0, w, h + 29, w * 0.89);
      mass(ribs, 0, h, 0, w * 0.41, 4, w * 0.48);
    }
  }
  return g;
}

export const towersVS = /* glsl */ `
  attribute vec3 aPosition;
  attribute vec3 aNormal;
  attribute vec4 aColor;
  attribute vec2 aUv;
  uniform mat4 matrix_model;
  uniform mat4 matrix_view; uniform mat4 matrix_projection;
  varying vec3 vD;
  varying vec3 vNorm;
  varying vec3 vInfo;
  varying vec2 vWin;
  void main(){
    vD=aPosition;
    vNorm=aNormal;
    vInfo=aColor.rgb;
    vWin=aUv;
    gl_Position=matrix_projection * (matrix_view * (matrix_model*vec4(aPosition,1.)));
  }
`;
export const towersFS = /* glsl */ `
  varying vec3 vD;varying vec3 vNorm;varying vec3 vInfo;varying vec2 vWin;
  uniform vec3 uFogCol;
  uniform sampler2D uWeather;
  uniform vec4 uClimate;
  uniform vec3 uSunDir;
  uniform float uTime;

  float h21(vec2 v){
    vec3 p=fract(v.xyx*vec3(.1031,.103,.0973));
    p+=dot(p,p.yzx+33.33);
    return fract((p.x+p.y)*p.z);
  }
  void main(){
    float style=floor(vInfo.g*255.+.5);
    float seed=vInfo.r;
    float day=uClimate.x;
    float r=length(vD.xz);
    float depth=clamp((r-321.)/152.,0.,1.);
    vec3 eye=normalize(-vD);
    float sharp=clamp(dot(vNorm,eye),0.,1.);
    float sky=clamp(dot(vNorm,uSunDir),0.,1.);
    float side=(.5+.5*dot(vNorm,normalize(vec3(.23,1.,-.71))));
    float dusk=mix(.41,1.,side);
    float height=vD.y/r;
    vec3 info=texture2D(uWeather,(vD.xz*.0021+vD.y*.0011)+vec2(uTime*.0014,.0)).rga;
    float air=smoothstep(-.016,.087,height+.054*(info.r-.5));
    float fog=(1.-smoothstep(.06,.37,height))*(.29+.53*(info.z-.29));
    float office=float(style==1.);
    float landmark=float(style>=7.);
    float dark=float(style==4.);
    // Room frequency is filtered over its footprint. The lighting
    // decisions share a circuit per floor and an occupant per window.
    vec2 grid=floor(vWin);
    vec2 a=abs(fract(vWin)-.5);
    vec2 soften=clamp(fwidth(vWin)*.61,vec2(.016),vec2(.58));
    float row=h21(vec2(grid.y,seed*245.));
    float occupancy=h21(grid+seed*63.);
    vec2 frame=vec2(.292,.301)+vec2(.124,.082)*office;
    vec2 inside=1.-smoothstep(frame-soften,frame+soften,a);
    float window=inside.x*inside.y;
    float w=float(style==1.||style==0.||style==2.||style==6.||style==7.);
    float lines=smoothstep(.314,.451,a.y);
    vec3 glass=vec3(.021,.056,.084)*(.91+.63*occupancy)*(.64+seed);
    vec3 concrete=mix(vec3(.052,.092,.134),vec3(.138,.129,.113),seed);
    concrete*=.716+.3*seed-.22*lines;
    vec3 city=mix(concrete,glass,window*w);
    city*=dusk*(.421+.494*info.b)+.051;
    city+=vec3(.032,.061,.058)*office*dusk*window;
    city*=1.-.54*dark;
    float lights=step(.774,.72*occupancy+.28*row+.091*(seed-.49)+.056*office);
    float bright=h21(floor(vWin*.383)+seed*271.);
    vec3 blue=vec3(.716,.862,.877);
    vec3 ochre=vec3(1.19,.645,.216);
    vec3 lamp=mix(ochre,blue,smoothstep(.54,.67,bright+.14*office));
    city+=lamp*w*(.73+.74*row)*lights*window;
    city+=vec3(.104,.05,.013)*exp(-abs(.031-height)*24.)*smoothstep(.31,.74,info.r);
    vec3 flash=vec3(2.,.073,.013)*(.51+.49*smoothstep(.36,.694,sin(uTime*3.13+seed*9.)));
    if(style==5.)city+=flash;
    float vis=(.66-.46*depth)*(.137+.863*air)*(1.-.32*uClimate.z);
    if(day>.5){
      // East across the marine layer, a rose-tinted glass tower and a
      // much dimmer group of buildings at its foot.
      city=mix(vec3(.116,.158,.197),vec3(.45,.338,.367),landmark)*(.476+.61*side+.42*sky);
      city+=vec3(.249,.213,.222)*pow(1.-sharp,3.)*window;
      city=mix(city,vec3(.86,.47,.413),float(style==8.));
      city*=1.-.24*lines*w;
      city+=lamp*w*window*.31*lights;
      if(style==11.)city*=.63;
      if(style==9.)city+=vec3(1.93,.229,.701);
      if(style==10.)city+=vec3(1.24,.573,1.67);
      if(style==5.)city+=flash;
      float heightFade=smoothstep(-.011,.211,height+.061*(info.r-.5));
      vis=(.63+.18*landmark)*heightFade;
    }
    vec3 mist=uFogCol*(.89+.131*info.g);
    if(day>.5)mist=mix(uFogCol,vec3(1.068,.915,1.037),smoothstep(.019,.498,height));
    else mist=mix(uFogCol,mist,air);
    vec3 col=mix(mist,city,clamp(vis*(1.-fog),0.,1.));
    gl_FragColor=vec4(col,1.);
  }
`;
