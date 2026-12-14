import { plaque, BRANCH, STORES } from './plaque';
import type { Venue } from './venues';
// Virtual rooms and the city's printed matter. One draw for all windows and
// signs in a chunk. All dimensions used by the ray intersection are in metres.
import * as pc from 'playcanvas';
import { hash2 } from '../../../shared/level';
import type { V3 } from '../gfx';
import type { Geo } from '../geo';
import { quad } from '../worldkit';
import { t } from '../i18n';
import { EPHEMERA, printCell } from './ephemera';
import { fogSource } from './lighting';

export const SHOPS = [
  ['QUAY', 'COFFEE  /  ROASTERY', '#2e3634', '#ebc992'],
  ['BAY MART', 'OPEN 24 HOURS', '#184947', '#d5efcd'],
  ['LEE & SONS', 'ELECTRICAL SUPPLY', '#1e3542', '#e7d9b8'],
  ['RIVET', 'WORKWEAR', '#522e22', '#f4de9b'],
  ['DELIVERY', 'PARCEL SERVICE', '#353838', '#e49642'],
  ['CAFE SORA', 'BREAKFAST  /  LUNCH', '#633126', '#ffc28a'],
  ['SUNDOWN', 'BAR & GRILL', '#222022', '#f18658'],
  ['WESTERN', 'LOCAL PHARMACY', '#245143', '#d9f1e8'],
  ['DOCK 12', 'MARINE SUPPLIES', '#333941', '#dde2cc'],
  ['HARBOUR', 'STATIONERY', '#5a3d30', '#f5ce98'],
  ['MILLER', 'SHOE REPAIR', '#543932', '#fcedce'],
  ['VOID', 'RECORDS  /  TAPES', '#222122', '#b6dfda'],
] as const;
export const PRINT = {
  apartment: 0,
  shop: 1,
  sign: 2,
  notice: 14,
  missing: 15,
  curfew: 16,
  map: 17,
  utility: 18,
  bulletin: 19,
  grille: 20,
  blind: 21,
  laundry: 22,
  diner: 23,
  warning: 24,
  safe: 25,
  ...EPHEMERA,
} as const;

export function streetPrints(sites: readonly Venue[] = []): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = 2048;
  cv.height = 2048;
  const g = cv.getContext('2d')!;
  const fill = (col: string, x: number, y: number, w: number, h: number) => {
    g.fillStyle = col;
    g.fillRect(x, y, w, h);
  };
  const label = (
    text: string,
    x: number,
    y: number,
    px: number,
    width: number,
    col: string,
    weight = 'bold',
    font = 'Arial',
  ) => {
    g.fillStyle = col;
    g.font = weight + ' ' + px + 'px ' + font + ', sans-serif';
    g.textAlign = 'center';
    g.fillText(t(text), x, y, width);
  };
  const dark = '#20221d',
    red = '#992712',
    ink = '#30342b',
    cream = '#d6ccaa';
  const paper = (x: number, y: number, w: number, h: number, i: number) => {
    const tinted = ['#dfdabb', '#cacac0', '#cec6aa', '#ddd8c8', '#c8b99a', '#a2b6bd'];
    fill('#15140f66', x + 1, y + 3, w + 2, h + 3);
    fill(tinted[i % tinted.length], x, y, w, h);
    fill(i % 3 === 0 ? red : ink, x + w * 0.08, y + h * 0.07, w * 0.61, h * 0.06);
    for (let l = 0; l < 12; l++)
      fill(
        '#322e2377',
        x + w * 0.08,
        y + h * (0.23 + 0.056 * l),
        w * (0.42 + 0.42 * hash2(l, i)),
        h * 0.017,
      );
    if (i % 3 === 0) fill('#30393d', x + w * 0.08, y + 0.19 * h, w * 0.39, h * 0.31);
    fill(i % 2 ? red : '#8e886e', x + w * 0.49, y + h * 0.01, 4, 4);
  };
  for (let i = 0; i <= STORES - 2; i++) {
    const kind = i + 2;
    g.save();
    g.translate((i % 4) * 512, Math.floor(i / 4) * 144);
    g.scale(1, 144 / 168);
    g.beginPath();
    g.rect(0, 0, 512, 168);
    g.clip();
    if (i < SHOPS.length) {
      const [primary, sub, bg, fg] = SHOPS[i];
      fill(bg, 0, 0, 512, 168);
      fill(fg, 16, 12, 480, 2);
      fill(fg, 16, 152, 480, 2);
      const edge = i % 3 === 0;
      if (edge) {
        for (let j = 0; j < 4; j++) {
          fill(fg, 38 + j * 7, 42 + j * 15, 44 - j * 7, 9);
          fill(fg, 474 - 44, 42 + j * 15, 44 - j * 7, 9);
        }
      }
      label(primary, 256, 99, 86, edge ? 312 : 452, fg, '900', i % 4 === 1 ? 'Georgia' : 'Arial');
      label(sub, 256, 136, 24, 370, fg, '600', 'monospace');
    } else if (kind === PRINT.grille || kind === PRINT.blind) {
      fill('#27292a', 0, 0, 512, 168);
      for (let y = 0; y < 168; y += kind === PRINT.grille ? 10 : 6) {
        fill('#606361', 0, y + 1, 512, 4);
        fill('#a6a497', 0, y + 1, 512, 1);
      }
      for (let x = 0; x < 512; x += kind === PRINT.grille ? 160 : 501)
        fill('#474c45', x, 0, 10, 168);
      if (kind === PRINT.grille) {
        for (let x = 0; x < 512; x += 6) fill('#1a202355', x, 0, 1, 168);
        fill('#b4b8a6', 316, 0, 13, 168);
        fill('#adb1ab', 341, 0, 171, 168);
        fill('#3b5266', 365, 22, 107, 24);
        fill('#832312', 355, 108, 38, 29);
        fill('#ebdda7', 401, 98, 61, 38);
        fill('#344a58', 411, 106, 41, 5);
      }
    } else if (kind === PRINT.bulletin) {
      fill('#433a2b', 0, 0, 512, 168);
      fill('#715141', 5, 9, 502, 151);
      for (let j = 0; j < 27; j++) {
        g.save();
        g.translate(20 + hash2(j, 19) * 435, 16 + hash2(23, j) * 73);
        g.rotate((hash2(j, 9) - 0.5) * 0.37);
        paper(0, 0, 24 + hash2(j, 3) * 36, 32 + hash2(j, 5) * 54, j);
        g.restore();
      }
    } else if (kind === PRINT.laundry || kind === PRINT.diner) {
      const wash = kind === PRINT.laundry;
      fill(wash ? '#304747' : '#743a27', 0, 0, 512, 168);
      fill(cream, 22, 16, 468, 3);
      fill(cream, 22, 149, 468, 3);
      label(wash ? 'SUDS & BUBBLES' : 'TONY’S', 256, 95, 79, 434, '#eee4c7', 'bold', 'Georgia');
      label(
        wash ? 'SELF SERVICE  /  OPEN 24H' : 'DINER  /  OPEN LATE',
        256,
        132,
        23,
        442,
        '#e8c38b',
        'bold',
        'monospace',
      );
    } else if (kind === PRINT.warning || kind === PRINT.safe) {
      const warn = kind === PRINT.warning;
      fill('#252925', 0, 0, 512, 168);
      fill(warn ? '#ceac5d' : '#b8cea9', 7, 8, 498, 152);
      fill(warn ? '#552716' : '#264334', 9, 10, 494, 78);
      label(warn ? 'CAUTION' : 'SHELTER', 255, 73, 61, 440, '#eee6d6', '900');
      label(warn ? 'KEEP CLEAR' : 'MUNICIPAL EMERGENCY NETWORK', 255, 139, 51, 445, dark, '700');
    } else if (kind >= BRANCH) {
      plaque(
        g,
        kind,
        sites.find((v) => v.number + BRANCH - 1 === kind),
      );
    } else if (kind >= PRINT.wash) {
      printCell(g, kind, label, fill);
    } else {
      // A portrait sheet stored horizontally in its atlas cell. The shader
      // changes the sampling aspect for paper prints.
      g.scale(2.68, 0.62);
      fill(cream, 0, 0, 194, 276);
      const missing = kind === PRINT.missing,
        map = kind === PRINT.map;
      const header = ['NOTICE', 'MISSING', 'CURFEW', 'TRANSIT', 'MAINTENANCE'][kind - PRINT.notice];
      fill(map ? '#39594c' : missing ? dark : red, 8, 10, 174, 38);
      label(header, 94, 41, 32, 159, '#e7e3d2', '900');
      if (map) {
        for (let j = 0; j < 200; j++)
          fill(
            '#66685455',
            9 + hash2(j, 6) * 153,
            56 + hash2(j, 9) * 174,
            hash2(j, 0) * 19,
            hash2(j, 3) * 14,
          );
        for (let j = 0; j < 4; j++) {
          let x = 9 + hash2(j, 8) * 133,
            y = 54;
          for (let k = 0; k < 6; k++) {
            const r = hash2(j * 11, k) - 0.43,
              d = r * 63;
            fill(j % 2 ? red : '#23455c', x, y, 2, 27);
            fill(j % 2 ? red : '#23455c', x, y + 27, d, 2);
            x += d;
            y += 27;
            fill(dark, x - 3, y - 3, 6, 6);
            fill('#ece5ca', x - 1, y - 1, 2, 2);
          }
        }
      } else {
        label(
          missing
            ? 'HAVE YOU SEEN ME?'
            : kind === PRINT.curfew
              ? 'STAY INDOORS'
              : 'PUBLIC INFORMATION',
          96,
          69,
          17,
          162,
          dark,
        );
        if (missing) {
          fill('#7e8274', 54, 77, 82, 90);
          g.fillStyle = '#292d28';
          g.beginPath();
          g.ellipse(95, 105, 19, 23, 0, 0, Math.PI * 2);
          g.fill();
          fill('#292d28', 86, 122, 18, 19);
          g.beginPath();
          g.ellipse(95, 162, 39, 27, 0, Math.PI, 2 * Math.PI);
          g.fill();
        }
        let y = missing ? 181 : 83;
        for (let j = 0; y < 239; j++, y += j % 4 ? 7 : 12)
          fill('#322c20ae', 13, y, 128 + hash2(j, 31) * 33, 2.7);
        fill(ink, 13, 248, 157, 3);
        for (let j = 0; j < 64; j++) fill(ink, 13 + 2.22 * j, 253, hash2(j, 16) * 2, 7);
      }
    }
    for (let j = 0; j < 155; j++)
      fill(
        j % 2 ? '#e4cca015' : '#120c0927',
        hash2(i, j) * 512,
        hash2(j, i + 31) * 168,
        0.4 + hash2(i + j, j) * 6,
        0.8 + hash2(j + 4, i) * 1.8,
      );
    g.restore();
  }
  return cv;
}

// The local origin is at the window centre and +Z points into the virtual
// room. Shade its nearest wall, ceiling or floor, then test furniture planes
// in front of it, and finally accumulate weather and reflected light on glass.
import { passing } from './passing';
const fs = /* glsl */ `
#ifdef OCCLUDER_PASS
void main(){gl_FragColor=vec4(1.);}
#else
${fogSource}
varying vec3 vPos;
varying vec3 vN;
varying vec3 vCol;
varying vec2 vUV;
varying float vLayout;
uniform sampler2D uTex;
uniform sampler2D uAggregate;
uniform sampler2D uWeather;
uniform sampler2D uLightMap;
uniform vec2 uLightScale;
uniform vec3 uLightLv;
uniform vec3 uTorchPos;
uniform vec3 uTorchDir;
uniform float uTorchOn;
uniform float uTime;
float noiseAt(vec2 q) {
 vec3 p=fract(vec3(q.xyx)*vec3(.136,.191,.175));p+=dot(p,p.yzx+19.19);
 return fract((p.x+p.y)*p.z);
}
float outline(vec2 p,vec2 box,vec2 aa) {
 vec2 d=1.-smoothstep(box-aa,box+aa,abs(p));
 return d.x*d.y;
}
vec3 room(vec2 uv,vec3 ray,float seed,bool shop,float light){
  vec2 size=shop?vec2(1.65,1.95):vec2(1.02,1.26);
  vec3 p=vec3((uv-.5)*size,0.);
  float depth=2.8+seed*1.6;
  vec3 extent=vec3(shop?2.24:1.48,shop?1.55:1.32,depth);
  vec3 hits=(mix(-extent,extent,step(vec3(0.),ray))-p)/(ray+vec3(1.e-6));
  float t=min(hits.x,min(hits.y,hits.z));
  vec3 hit=p+t*ray;
  float rear=step(hits.z,t);
  float top=step(hits.y,t)*step(0.,hit.y);
  float floorHit=step(hits.y,t)-top;
  float lamp=fract(seed*12.37)*1.6-.8;
  vec2 aa=min(vec2(.15),max(fwidth(hit.xy),vec2(.004)));
  float level=clamp(.42+.21*hit.y-.23*abs(hit.x)+.29*rear,.085,.97);
  float d=distance(hit,vec3(lamp,extent.y-.41,depth*.59));
  level*=.28+2.61/(.53+d*d);
  float door=outline(hit.xy-vec2(lamp*1.3,-.34),vec2(.42,1.01),aa)*rear;
  float hatch=outline(hit.xy-vec2(-lamp*1.7,.29),vec2(.33,.24),aa)*rear;
  level*=(1.-.81*door)*(1.-.56*hatch);
  level*=1.-.7*floorHit;
  float drop=shop?.92:.33;
  float hood=outline(hit.xz-vec2(lamp,depth*.59),vec2(drop,.11),max(fwidth(hit.xz),vec2(.008)));
  level+=top*hood*3.;
  // Hanging pendant, side tables, clothes and shop display shelving.
  vec2 plane=p.xy+(ray.xy/max(.0002,ray.z))*(.53+seed*.64);
  if( (.53+seed*.64) < hit.z) {
    vec2 blur=max(fwidth(plane),vec2(.003));
    if(shop){
      vec2 shelf=plane*vec2(8.,3.05);
      vec2 v=fract(shelf);
      float rand=noiseAt(floor(shelf)+seed);
      vec2 df=clamp(fwidth(shelf),.002,.5);
      float goods=outline(v-vec2(.5,.29),vec2(.35*step(.14,rand),.14+rand*.19),df);
      float ledge=1.-smoothstep(.055-df.y,.055+df.y,v.y);
      float post=1.-smoothstep(.021-blur.x,.021+blur.x,abs(fract(plane.x*.87)-.5));
      if(plane.y<.63 && plane.x<1.24 && plane.x> -1.24){
        level=mix(level,.032+.19*rand,max(ledge,max(goods,post)));
      }
      float neon=outline(plane-vec2(.32,.89),vec2(.64,.035),blur);
      level+=neon*2.6;
    }else{
      float drape=.34+.08*cos(plane.y*1.8+seed*6.)+seed*.38;
      float edge=abs(plane.x+seed*.26-.13);
      float curtain=smoothstep(drape-blur.x,drape+blur.x,edge)*step(.36,fract(seed*13.2));
      float fold=.31+.13*cos(plane.x*42.)+.07*sin(plane.x*59.);
      level=mix(level,level*fold,curtain);
      float desk=outline(plane-vec2(-lamp,-.7),vec2(.59,.19),blur);
      float cord=outline(plane-vec2(lamp,1.1),vec2(.007,.4),blur);
      float shade=outline(plane-vec2(lamp,.67),vec2(.19-(plane.y-.67)*.38,.098),blur);
      level=level*(1.-.96*max(desk,cord))+shade*1.6;
    }
  }
  // Uneven rolled blinds and tight horizontal slats.
  float down=fract(seed*7.216);
  float blind=step(1.-down*down*.88,uv.y)*step(.27,seed);
  float lines=uv.y*39.5;
  float rate=1.-smoothstep(.22,.8,fwidth(lines));
  level=mix(level,(.115+.165*level)*(1.+rate*.42*cos(lines*6.283)),blind);
  return mix(vec3(1.6,.71,.21),vec3(.75,1.,1.12),step(.84,fract(seed*7.98)))*light*level+.009*(1.+level)*vec3(.61,.8,1.);
}
vec3 across(vec3 r,vec3 w,float day){
 float d=33./max(.13,abs(dot(vN,r)));
 vec3 hit=w+r*d;
 vec2 p=vec2(dot(hit.xz,abs(vN.zx)),hit.y);
 float height=7.+15.*noiseAt(vec2(floor(p.x*.092),vN.z*91.));
 float sky=smoothstep(height-1.8,height+1.,p.y);
 vec3 amb=mix(vec3(.033,.062,.105),vec3(.34,.48,.64),day);
 vec2 q=p*vec2(.45,.345);
 float lit=step(.83,noiseAt(floor(q)))*outline(fract(q)-.5,vec2(.23,.21),clamp(fwidth(q),vec2(.012),vec2(.46)));
 return amb*(.12+.74*sky)+vec3(.97,.72,.39)*lit*(1.-sky)*(1.-.8*day)*.53;
}
${passing}
void main(){
  vec3 view=normalize(vPos-view_position);
  vec3 axis=vec3(vN.z,0.,-vN.x);
  vec2 plane=vec2(dot(axis,vPos),vPos.y);
  float day=uClimate.x;
  vec4 grime=texture2D(uWeather,plane*vec2(.79,.123));
  vec4 speck=texture2D(uAggregate,plane*1.28);
  float dust=clamp((grime.a*.48+grime.g*.52-.43)*3.,0.,1.);
  vec3 c=vec3(0.);
  vec3 delta=vPos-uTorchPos;
  float cone=smoothstep(.92,.99,dot(normalize(delta),uTorchDir))*uTorchOn/(1.+.02*dot(delta,delta));
  if(vLayout>100.5){
    c=throughPane(view,axis,dust,speck.r,cone,grime);
  }else if(vLayout<1.5){
    float seed=floor(vUV.x*.5+.05)/256.;
    vec2 uv=vec2(vUV.x-512.*seed,vUV.y);
    float face=clamp(-dot(view,vN),0.,1.);
    vec3 dir=vec3(dot(view,axis),view.y,face);
    bool shop=vLayout>.5;
    float lit=smoothstep(.49,.74,max(vCol.r,vCol.g));
    float light=lit*(.38+fract(seed*9.3)*.73)*(1.-.72*day)*(shop?3.3:2.76);
    vec3 inside=room(uv,dir,seed,shop,light)*mix(vec3(1.),vCol,.53);
    vec3 warped=vN+(speck.r-.5)*axis*.052+(grime.g-.5)*vec3(0.,.08,0.);
    vec3 reflected=across(reflect(view,normalize(warped)),vPos,day);
    float fresnel=.23+.68*pow(1.-face,4.);
    c=mix(inside,reflected,fresnel);
    c+=vec3(.016,.021,.022)*dust+cone*(.045+dust*.14);
    // Putty and aluminium muntins, anti-aliased over the long street.
    vec2 e=min(uv,1.-uv);
    vec2 bar=vec2(abs(uv.x-.5),abs(uv.y-(shop?.82:.61)));
    if(seed<.47 && !shop)bar.x=1.;
    vec2 aa=max(fwidth(uv)*.69,.0002);
    vec2 border=smoothstep(.022-aa,.022+aa,e);
    vec2 mullion=smoothstep(.009-aa,.009+aa,bar);
    float frame=1.-min(min(border.x,border.y),min(mullion.x,mullion.y));
    c=mix(c,vec3(.012,.017,.019)*(.63+day*2.7+cone*3.),frame);
    c=pow(max(vec3(.0),c/(c+vec3(.82))),vec3(.4545));
  }else{
    float id=floor(vLayout-1.5);
    vec2 uv=vec2(vUV.x,1.-vUV.y);
    vec2 cell=vec2(mod(id,4.)*512.,floor(id/4.)*144.);
    vec2 tap=(cell+mix(vec2(3.),vec2(509.,141.),uv))/vec2(2048.);
    vec3 paint=texture2D(uTex,tap).rgb;
    float lv=clamp(floor((vPos.y+.01)/uLightLv.y),0.,uLightLv.x-1.);
    vec2 lp=(vPos.xz+vN.xz*.42)*uLightScale+vec2(lv/uLightLv.x,0.);
    vec3 lm=texture2D(uLightMap,lp).rgb;
    float exposure=lm.r*(.15+.68*day)+.21+lm.g*.77+lm.b*.86;
    if(vLayout<13.5) exposure=max(exposure,.97+.09*sin(uTime*1.4+vPos.x*.1));
    if((vLayout>21.5 && vLayout<23.5)||abs(vLayout-26.)<.1)exposure=max(exposure,.82);
    if(vLayout>49.5)exposure=max(exposure,.578+min(.48,.81*lm.g+.83*lm.b));
    exposure+=cone*.64;
    c=paint*exposure*(1.08-dust*.26+.24*(speck.b-.5));
  }
  gl_FragColor=vec4(fogged(c,vPos),1.);
}
#endif
`;
export function cityMaterial() {
  const mat = new pc.ShaderMaterial({
    uniqueName: 'MallowBayFrontages',
    attributes: {
      aPosition: pc.SEMANTIC_POSITION,
      aNormal: pc.SEMANTIC_NORMAL,
      aColor: pc.SEMANTIC_COLOR,
      aUv: pc.SEMANTIC_TEXCOORD0,
    },
    vertexGLSL: `
    attribute vec3 aPosition;
attribute vec3 aNormal;
    attribute vec4 aColor;
    attribute vec2 aUv;
    varying vec3 vPos;
varying vec3 vN;
varying vec3 vCol;
    varying vec2 vUV;
    varying float vLayout;
    uniform mat4 matrix_view; uniform mat4 matrix_projection;
    void main(){
      vPos=aPosition;vN=aNormal;vUV=aUv;vCol=aColor.rgb;vLayout=aColor.a*255.;
      gl_Position=matrix_projection * (matrix_view * vec4(vPos,1.));
    }
   `,
    fragmentGLSL: fs,
  });
  mat.setParameter('uFogOn', 1);
  mat.update();
  return mat;
}
export function facade(
  g: Geo,
  n: V3,
  P: (u: number, y: number, o: number) => number[],
  cut: number,
) {
  return (
    kind: number,
    u0: number,
    u1: number,
    y0: number,
    y1: number,
    o = 0.05,
    c: V3 = [1, 1, 1],
    seed = 0,
  ) => {
    if (y0 < cut || y1 <= y0) return;
    quad(g, c, n, [...P(u1, y0, o), ...P(u0, y0, o), ...P(u0, y1, o), ...P(u1, y1, o)]);
    const off = Math.floor(seed * 255) * 2;
    g.uv.push(off, 0, off + 1, 0, off + 1, 1, off, 1);
    (g.finish ??= []).push(kind, kind, kind, kind);
  };
}

/** Project the same rooms onto oblique, curved and grid-aligned facades. */
export function streetGlass(g: Geo) {
  return (
    n: V3,
    P: (u: number, y: number, o: number) => number[],
    c: V3,
    u0: number,
    u1: number,
    y0: number,
    y1: number,
    offset: number,
    shop: boolean,
  ) => {
    const [x, y, z] = P(u0, y0, offset);
    facade(g, n, P, -Infinity)(
      shop ? PRINT.shop : PRINT.apartment,
      u0,
      u1,
      y0,
      y1,
      offset,
      c,
      hash2(Math.round(x * 41 + y * 17), Math.round(z * 73 + y * 13)),
    );
  };
}
