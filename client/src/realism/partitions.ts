// One depth-tested translucent batch for architectural glass. The frames
// go through normal stock visibility. The sheet never writes depth or
// participates in collision, AI sight or picking.
import * as pc from 'playcanvas';
import { meshEntity } from '../gfx';
import type { Ctx } from '../worldkit';
import { partition } from '../blueprints/glazing';
import type { Placement } from '../blueprints/surfaces';
import { Forge, type V } from './forge';
import { fogSource } from './lighting';

const paneVS = /* glsl */ `
attribute vec3 aPosition;
attribute vec3 aNormal;
attribute vec4 aColor;
uniform mat4 matrix_view; uniform mat4 matrix_projection;
varying vec3 w;
varying vec3 face;
varying vec2 uv;
varying float mode;
void main(){
   w=aPosition;face=aNormal;
   uv=aColor.rg;
   mode=aColor.a*255.;
   gl_Position=matrix_projection * (matrix_view * vec4(w,1.));
}`;
const paneFS = /* glsl */ `
varying vec3 w;
varying vec3 face;
varying vec2 uv;
varying float mode;
uniform sampler2D uWeather;
uniform sampler2D uAggregate;
uniform float uTime;
uniform vec3 uSunDir;
uniform vec3 uSunCol;
uniform vec3 uTorchPos;
uniform vec3 uTorchDir;
uniform float uTorchOn;
${fogSource}

float rim(vec2 c){
 vec2 e=min(c,1.-c);
 return min(e.x,e.y);
}
void main(){
   float mist=air(w);
   if(mist>.999)discard;
   if(mode>2.5&&mode<3.5){
     vec2 p=w.xz;
     vec2 flow=uTime*vec2(.0184,-.0135);
     vec4 a=texture2D(uWeather,p*.253+flow);
     vec4 b=texture2D(uWeather,p.yx*.302+flow.yx*-1.17);
     vec4 crest=texture2D(uAggregate,p*.083+flow*.54);
     float diff=abs(a.a-b.g+.235*(b.r-a.r));
     float ridge=1.-smoothstep(.001,.033+.261*fwidth(diff),diff);
     float shaft=smoothstep(.149,.761,crest.a+.291*(a.r-.5));
     float frame=1.-smoothstep(.228,.50,abs(uv.x-.5));
     float fade=1.-smoothstep(.096,1.,uv.y);
     float feather=smoothstep(.0,.174,uv.y);
     float k=fade*feather*(.044+.081*shaft+.039*frame+.146*ridge*ridge)*(.46+.624*shaft);
     gl_FragColor=vec4(.166,.657,.673,(1.-mist)*k);
     return;
   }
   if(mode>3.5){
     // Looking through coated roof glass. Accumulated rainwater, salt
     // and the dusty unwashed strip inside each gasket catch the sun.
     vec3 eye=normalize(view_position-w);
     vec4 stain=texture2D(uWeather,w.xz*.31);
     vec4 sky=texture2D(uWeather,w.zx*.059);
     float streak=texture2D(uAggregate,w.xz*vec2(1.2,.327)).a;
     float frame=1.-smoothstep(.015,.106+.087*stain.a,rim(uv));
     float lip=1.-smoothstep(.009,.028,rim(uv));
     float weather=clamp((stain.a+.37*stain.g+.52*sky.b-.558)*.687+.48*frame+.376*lip,0.,1.);
     float glint=pow(max(0.,dot(-eye,uSunDir)),18.);
     float rimLight=pow(1.-abs(eye.y),3.6);
     float mask=clamp(.189+.488*weather+.41*rimLight,.097,.846);
     vec3 c=mix(vec3(.164,.258,.276),vec3(.54,.572,.537),weather*(.651+.56*streak));
     c=mix(c,vec3(.085,.116,.122),rimLight*.73);
     c+=uSunCol*(glint*.56+.04*streak);
     c*=.226+.774*uClimate.x;
     gl_FragColor=vec4(c,(1.-mist)*mask);
     return;
   }
   vec3 n=normalize(face);
   vec3 a=vec3(n.z,0.,-n.x);
   vec2 p=vec2(dot(w,a),w.y);
   vec3 eye=normalize(view_position-w);
   vec4 skin=texture2D(uWeather,p*vec2(.348,.242));
   vec4 fleck=texture2D(uAggregate,p*.997);
   vec4 rain=texture2D(uWeather,p*vec2(1.31,.181)+skin.ga*.011);
   vec3 b=vec3(0.,1.,0.);
   float facing=dot(n,eye);
   n*=sign(facing);
   n=normalize(n+.019*(skin.a-.5)*a+.017*(skin.g-.5)*b+(.007*fleck.r-.003)*a);
   vec3 refl=reflect(-eye,n);
   float fresnel=pow(1.-clamp(dot(n,eye),0.,1.),4.);
   float lip=1.-smoothstep(.008,.072+.082*skin.a,rim(uv));
   float runs=smoothstep(.616,.821,rain.a)*(.416+.573*rain.r);
   float grime=clamp(.72*lip+.31*runs+.448*smoothstep(.56,.811,skin.g)*skin.a,0.,1.);
   float beam=0.;
   if(uTorchOn>.5){
      vec3 d=uTorchPos-w;
      vec3 light=d/max(.001,length(d));
      float field=smoothstep(.912,.997,-dot(uTorchDir,light))/(1.+.046*dot(d,d));
      beam=field*(.18+grime+.413*pow(max(0.,dot(refl,light)),171.));
   }
   vec3 coat=vec3(.261,.396,.404);
   float alpha=.062+.091*grime+.32*fresnel;
   if(mode<.5){
      float horizon=smoothstep(-.078,.183,refl.y);
      float glint=pow(max(dot(refl,uSunDir),0.),176.);
      vec3 env=mix(vec3(.154,.171,.153),vec3(.729,.812,.867),horizon);
      coat=mix(coat,env,.632)*(.28+.72*uClimate.x);
      coat+=glint*uSunCol;
      alpha+=.112*horizon+.183*glint;
   }else if(mode<1.5){
      // Tinted observation glazing with a partial silver coating toward
      // the ward. The reflected ceiling lattice slides with parallax.
      float k=clamp((10.02-w.y)/max(.082,refl.y),0.,27.);
      vec2 tile=(w.xz+refl.xz*k)*.261;
      vec2 cell=abs(fract(tile)-.5);
      float strip=(1.-smoothstep(.152,.184,cell.x))*(1.-smoothstep(.029,.056,cell.y));
      strip*=smoothstep(.106,.44,refl.y);
      coat=mix(vec3(.085,.175,.166),vec3(.689,.868,.812),strip*.76);
      float dark=step(facing,0.);
      alpha+=.141+.113*dark+.143*strip;
   }else{
      // Oblique rays through a thick water column. Some suspended
      // particulate is close to the glass and catches the spill.
      float incidence=1./(.21+max(0.,dot(n,eye)));
      float path=1.-exp(-.22*incidence);
      float caustic=texture2D(uWeather,p*.078+vec2(.022,.013)*uTime).b;
      coat=mix(vec3(.014,.114,.128),vec3(.141,.55,.604),uv.y*.63+caustic*.114);
      alpha+=.061+.297*path;
      vec2 r=vec2(p.x,w.y)-.198*vec2(dot(eye,a),eye.y)*incidence;
      float mote=texture2D(uAggregate,.143*r-vec2(.001,.009)*uTime).b;
      float sparkle=.096*smoothstep(.869,.983,mote)*(1.-smoothstep(.015,.079,fwidth(p.y)));
      alpha+=sparkle;
      coat+=vec3(.446,.826,.841)*sparkle;
   }
   coat+=vec3(.256,.311,.287)*grime+.444*vec3(.861,.926,1.)*beam;
   alpha+=beam*.254;
   gl_FragColor=vec4(coat,clamp(alpha,0.,.743)*(1.-mist));
}`;
export function glazing() {
  const out = new Forge();
  function pane(p: Placement) {
    const info = partition(p);
    if (!info) return;
    const { code, width, count, bottom, top, yaw } = info;
    const cs = Math.cos(yaw),
      sn = Math.sin(yaw);
    const normal: V = [sn, 0, cs];
    for (let j = 0; j < count; j++) {
      const vertex = (u: number, v: number) => {
        const x = width * (j - count * 0.5 + u) + (1 - 2 * u) * [0.053, 0.052, 0.085][code];
        return out.vertex([p.x + cs * x, p.y + (v ? top : bottom), p.z - sn * x], normal, [
          0xff0000 * u + 0x00ff00 * v,
          code,
        ]);
      };
      out.quad(vertex(0, 0), vertex(1, 0), vertex(1, 1), vertex(0, 1));
      if (code === 2) {
        const project = (u: number, v: number) => {
          const x = width * (j - count * 0.5 + u),
            z = 0.252 + v * 6.06;
          return out.vertex(
            [p.x + cs * x + sn * z, p.y + 0.014, p.z - sn * x + cs * z],
            [0, 1, 0],
            [0xff0000 * u + 0xff00 * v, 3],
          );
        };
        out.quad(project(0, 0), project(0, 1), project(1, 1), project(1, 0));
      }
    }
  }

  function roof(x: number, y: number, z: number, w: number, d: number, damage = 0) {
    const node = (u: number, v: number) =>
      out.vertex(
        [x + u * w, y, z + v * d],
        [0, 1, 0],
        [(Math.round(u * 255) << 16) + (Math.round(v * 255) << 8), 4],
      );
    if (!damage) {
      out.quad(node(0, 0), node(0, 1), node(1, 1), node(1, 0));
      return;
    }
    // The remaining corners are still clipped to the retaining rails.
    for (let j = 0; j < 4; j++) {
      const u = j < 2 ? 0 : 1,
        v = j === 0 || j === 3 ? 0 : 1;
      const len = 0.114 + 0.46 * Math.abs(Math.sin(damage * 31 + j * 7.23));
      const a = node(u, v),
        b = node(u + (1 - 2 * u) * len * 0.87, v),
        c = node(u + (1 - 2 * u) * len * 0.28, v + (1 - 2 * v) * (len * 0.655 + 0.084)),
        e = node(u + (1 - 2 * u) * len * 0.16, v + (1 - 2 * v) * len * 0.52),
        end = node(u, v + (1 - 2 * v) * len * 0.74);
      out.g.idx.push(a, b, c, a, c, e, a, e, end);
    }
  }
  function clerestory(x: number, y: number, z: number, dx: number, dz: number, h: number) {
    const n: V = [dz === 0 ? 0 : 1, 0, dx === 0 ? 0 : 1];
    const pt = (u: number, v: number) =>
      out.vertex([x + dx * u, y + h * v, z + dz * u], n, [0xff0000 * u + 0xff00 * v, 0]);
    out.quad(pt(0, 0), pt(1, 0), pt(1, 1), pt(0, 1));
  }
  function build(ctx: Ctx) {
    if (!out.g.idx.length) return;
    const m = ctx.mat(
      new pc.ShaderMaterial({
        uniqueName: 'Laminated',
        attributes: {
          aPosition: pc.SEMANTIC_POSITION,
          aNormal: pc.SEMANTIC_NORMAL,
          aColor: pc.SEMANTIC_COLOR,
        },
        vertexGLSL: paneVS,
        fragmentGLSL: paneFS,
      }),
    );
    m.blendType = pc.BLEND_NORMAL;
    m.depthWrite = false;
    m.cull = pc.CULLFACE_NONE;
    m.setParameter('uFogOn', 1);
    m.update();
    ctx.add(meshEntity(ctx.mesh(out.g), m, undefined, 'Observation glass'));
  }
  return { pane, roof, clerestory, build };
}
