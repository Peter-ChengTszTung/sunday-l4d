// Short-lived route display for the enhanced presentation. Both
// renderers use the same traversable points, range, timing and input.
// See docs/wayfinding-and-story-props.md for placement and timing.
import * as pc from 'playcanvas';
import { WAYFIND, resample, type WayPoint } from '../../shared/wayfind';
import { type Geo, toMesh } from './geo';
import { app, device, meshEntity, INST_FORMAT, INST_FLOATS } from './gfx';
import { comfort } from './realism/comfort';

export const WAY_REACH = 60;
export interface WayView {
  show(pts: WayPoint[]): void;
  capture(): { path: WayPoint[]; elapsed: number } | undefined;
  update(dt: number): void;
  clear(): void;
}

// 0 is a broken strip over the ground, 1 is the pulse at each leading
// edge, 2..5 are drifting dust. Visibility and rolloff in the shader.
// One instanced draw, no updates to the geometry while moving.
function section(): Geo {
  const g: Geo = { pos: [], nor: [], col: [], uv: [], idx: [] };
  for (let part = 0; part < 6; part++) {
    const b = part * 4;
    for (const [u, v] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ])
      g.pos.push(u, v, part);
    g.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  return g;
}

// aI0, aI1 = successive (x,y,z,metres) samples. uTrail = elapsed,
// propagation speed, motion preference, relative spark brightness.
const VS = /* glsl */ `
  attribute vec3 aPosition;
  attribute vec4 aI0; attribute vec4 aI1;
  uniform mat4 matrix_view; uniform mat4 matrix_projection;
  uniform vec4 uTrail;
  varying vec2 vUv;
  flat varying float vPart;
  varying vec3 vLight;
  void main(void) {
    vec2 uv=aPosition.xy;
    float part=aPosition.z;
    vUv=uv; vPart=part;
    float t=uTrail.x, motion=uTrail.z;
    float seed=fract(sin(dot(aI0.xyz,vec3(.479,13.09,9.43)) + part*5.8)*672.41);
    float age=fract(.62*t*motion+seed);
    float u=part<.5?uv.x*.419+.481:part<1.5?.884:fract(seed*13.962)*.79+.11;
    vec4 knot=mix(aI0,aI1,u);
    float s=knot.w;
    float fade=smoothstep(0.,.13,t-s/uTrail.y)*smoothstep(0.,.72,${WAYFIND.show}.0-t);
    float sweep=fract((s-6.7*t*motion)/6.5);
    float pulse=1.-smoothstep(.009,.193,abs(sweep-.49));
    pulse*=max(.28,motion);
    vec3 w=knot.xyz;
    vec2 along=aI1.xz-aI0.xz;
    vec2 side=vec2(along.y,-along.x)/max(.01,length(along));
    float dist=-(matrix_view*vec4(w,1.)).z;
    float wide=clamp(dist*.028,0.,.766);
    w.y+=.118;
    if(part<.5){
      w.xz+=(.129+wide*.142)*side*uv.y;
    }else if(part<1.5){
      w.y+=.034;
    }else{
      w.y+=age*(.17+.26*seed);
      w.xz+=side*(seed-.5)*.233;
      fade*=max(0.,sin(age*3.14159))*(.36+.64*pulse);
    }
    vec4 v=matrix_view*vec4(w,1.);
    if(part>.5){
      float size=part<1.5?(.17+wide*.212):(.023+wide*.033);
      v.xy+=uv*size;
    }
    // Bias the depth slightly at curbs and stair treads. Keep occlusion
    // against closed walls, vehicles and the tread of the next floor.
    vec4 q=matrix_projection*v;
    vec4 front=matrix_projection*vec4(v.xyz*(1.-min(.183,.236/max(.02,-v.z))),1.);
    q.z=front.z/max(.001,front.w)*q.w;
    gl_Position=q;
    vLight=vec3(fade*smoothstep(.82,1.94,dist),pulse,wide);
  }`;

const FS = /* glsl */ `
  uniform vec4 uTrail;
  varying vec2 vUv; flat varying float vPart; varying vec3 vLight;
  void main(void) {
    float pulse=vLight.y;
    float r=length(vUv), thin=abs(vUv.y);
    float power, core;
    if(vPart<.5){
      core=1.-smoothstep(.084,.211+vLight.z*.133,thin);
      float spread=exp(-4.*thin);
      float end=1.-smoothstep(.91,1.,abs(vUv.x));
      power=end*(.78*core+spread*.436)*(.8+.2*pulse);
    }else if(vPart<1.5){
      core=1.-smoothstep(.087,.17,r);
      power=core*.89+exp(-4.*r)*(.6+.54*pulse);
    }else{
      core=1.-smoothstep(.04,.6,r);
      power=core;
    }
    float gain=uTrail.w;
    vec3 amber=mix(vec3(1.,.446,.085),vec3(1.,.895,.622),core*(.613+.387*pulse));
    gl_FragColor=vec4(amber,vLight.x*min(1.,power)*gain);
  }`;

export function createWayView(): WayView {
  const mat = new pc.ShaderMaterial({
    uniqueName: 'AmberRoute',
    attributes: {
      aPosition: pc.SEMANTIC_POSITION,
      aI0: pc.SEMANTIC_ATTR11,
      aI1: pc.SEMANTIC_ATTR12,
    },
    vertexGLSL: VS,
    fragmentGLSL: FS,
  });
  const uniforms = new Float32Array([0, 60, 1, 1]);
  mat.setParameter('uTrail', uniforms);
  mat.blendType = pc.BLEND_NORMAL;
  mat.depthWrite = false;
  mat.cull = pc.CULLFACE_NONE;
  mat.update();
  const cap = Math.ceil(WAY_REACH / WAYFIND.spacing) + 2;
  const vb = new pc.VertexBuffer(device, INST_FORMAT, cap, { usage: pc.BUFFER_DYNAMIC });
  const data = new Float32Array(cap * INST_FLOATS);
  const mesh = meshEntity(toMesh(device, section(), false), mat, undefined, 'wayfinder');
  const mi = mesh.render!.meshInstances[0];
  mi.setInstancing(vb);
  mi.instancingCount = 0;
  mesh.once('destroy', () => {
    vb.destroy();
    mat.destroy();
  });
  app.root.addChild(mesh);
  let t = -1;
  let last: WayPoint[] = [];
  return {
    capture() {
      return t < 0 ? undefined : { path: last, elapsed: t };
    },
    show(path) {
      last = path;
      const pts = resample(path).filter((p) => p.s <= WAY_REACH);
      let n = 0;
      for (let i = 1; i < pts.length && n < cap; i++) {
        const a = pts[i - 1],
          b = pts[i],
          o = n++ * INST_FLOATS;
        data.set([a.x, a.y, a.z, a.s, b.x, b.y, b.z, b.s], o);
      }
      if (n) vb.setData(data);
      mi.instancingCount = n;
      uniforms[1] = Math.max(20, pts.at(-1)?.s ?? 0);
      t = 0;
      this.update(0);
    },
    update(dt) {
      if (t < 0) return;
      if ((t += dt) > WAYFIND.show) return this.clear();
      uniforms[0] = t;
      uniforms[2] = comfort.motion;
      uniforms[3] = comfort.dim ? 0.765 : 1;
      mat.setParameter('uTrail', uniforms);
    },
    clear() {
      last = [];
      t = -1;
      mi.instancingCount = 0;
    },
  };
}
