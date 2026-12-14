// The wayfinder's trail (docs/wayfinding-and-story-props.md): a wave of lavender "Zzz" that floats along the path from shared/wayfind.ts
// for WAYFIND.show seconds after Tab. main.ts calls show() with the path and update() every frame; nothing else.
//
// One instanced draw: a camera-facing "Z" with its ink edge in the same mesh, an instance per point of the path. The
// instance buffer is written once per show(); the wave, the bob and the fade are worked out in the vertex shader from
// one time uniform, so update() costs a uniform. Unlit and unfogged (it has to read on any map, by night or day), and
// its depth is pulled a little toward the eye so knee-height clutter in front of a glyph does not hide it (a wall does).
import * as pc from 'playcanvas';
import { WAYFIND, resample, type WayPoint } from '../../../shared/wayfind';
import { type Geo, toMesh } from '../geo';
import { app, device, rgb, INK, meshEntity, INST_FORMAT, INST_FLOATS } from './gfx';

/** The trail shows at most this far along the path (m); the waypoint marker covers the rest. */
export const WAY_REACH = 60;

export interface WayView {
  /** Show the trail along `pts` (starting at your feet), replacing any trail already showing. */
  show(pts: WayPoint[]): void;
  capture(): { path: WayPoint[]; elapsed: number } | undefined;
  /** Per frame: `dt` seconds since the last. */
  update(dt: number): void;
  /** Hide it now (death, map change). */
  clear(): void;
}

/** Glyph heights (m) down the trail: a big Z, then two smaller, over and over ("Zzz"). */
const SIZES = [0.4, 0.29, 0.22];
/** Height of a glyph's middle over the floor (m), how fast the wave runs out at least (m/s), and how far a glyph's depth is pulled toward the eye (m). */
const LIFT = 0.6,
  WAVE = 20,
  PULL = 1.2;
/** Nothing is drawn nearer your feet than this (m along the path): it would only be in your face. */
const SKIP = 1;

/** A "Z" 0.8 x 1 in the xy plane round the origin: the letter (vertex colour white) first, then its ink edge (black) behind it. */
function glyph(): Geo {
  const g: Geo = { pos: [], nor: [], col: [], uv: [], idx: [] };
  const poly = (k: number, p: number[]): void => {
    const b = g.pos.length / 3;
    for (let i = 0; i < p.length; i += 2) {
      g.pos.push(p[i], p[i + 1], 0);
      g.col.push(k, k, k);
    }
    g.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  // Two bars and the stroke between them; `o` grows each of them into the edge.
  const z = (k: number, o: number): void => {
    const x = 0.4 + o,
      d = o * 1.31;
    poly(k, [-x, 0.26 - o, x, 0.26 - o, x, 0.5 + o, -x, 0.5 + o]);
    poly(k, [-x, -0.5 - o, x, -0.5 - o, x, -0.26 + o, -x, -0.26 + o]);
    poly(k, [-0.4 - d, -0.3, -0.04 + d, -0.3, 0.4 + d, 0.3, 0.04 - d, 0.3]);
  };
  z(1, 0);
  z(0, 0.075);
  return g;
}

// aI0 = (x, y, z, metres along the path), aI1 = (height in m, a random 0..1, tone 0..1, 0). uWay = (seconds since
// show(), seconds it shows, wave speed in m/s, depth pull in m).
const VS = /* glsl */ `
  attribute vec3 aPosition; attribute vec4 aColor; attribute vec4 aI0; attribute vec4 aI1;
  uniform mat4 matrix_view; uniform mat4 matrix_projection;
  uniform vec4 uWay; uniform vec3 uWayLo; uniform vec3 uWayHi; uniform vec3 uWayInk;
  varying vec3 vC; varying float vA;
  void main(void) {
    float t = uWay.x, s = aI0.w, seed = aI1.y;
    // The wave reaches this glyph s / speed seconds in: it pops up (overshooting a little), then rides a ripple that
    // keeps running toward the goal.
    float p = clamp((t - s / uWay.z) / 0.3, 0.0, 1.0), q = p - 1.0;
    float pop = p <= 0.0 ? 0.0 : 1.0 + 2.70158 * q * q * q + 1.70158 * q * q;
    float fade = clamp(uWay.y - t, 0.0, 1.0);
    float size = aI1.x * pop * (1.0 + 0.14 * sin(s * 0.55 - t * 4.2)) * (0.8 + 0.2 * fade);
    float roll = 0.24 * sin(seed * 40.0) + 0.12 * sin(t * 1.9 + seed * 9.0);
    vec3 c = aI0.xyz;
    // A gentle bob, and a drift upward as it fades.
    c.y += 0.05 * sin(t * 2.4 + seed * 6.2832) + 0.3 * (1.0 - fade) * (1.0 - fade);
    vec4 v = matrix_view * vec4(c, 1.0);
    float cr = cos(roll), sr = sin(roll);
    v.xy += vec2(aPosition.x * cr - aPosition.y * sr, aPosition.x * sr + aPosition.y * cr) * size;
    // The ink edge sits 3 cm behind its letter, so the letter always wins the depth test (they would z-fight up close).
    v.xyz += normalize(v.xyz) * 0.03 * (1.0 - aColor.r);
    gl_Position = matrix_projection * v;
    // Depth as if it were a little nearer the eye (never more than half way): low clutter in front does not cover it.
    float d = max(length(v.xyz), 0.001);
    vec4 n = matrix_projection * vec4(v.xyz * (1.0 - min(uWay.w, d * 0.5) / d), 1.0);
    gl_Position.z = n.z / n.w * gl_Position.w;
    // Deeper lavender at the foot of the letter, pale at its head.
    vec3 fill = mix(uWayLo, uWayHi, clamp(aPosition.y * 0.7 + 0.35 + aI1.z * 0.45, 0.0, 1.0));
    vC = mix(uWayInk, fill, aColor.r);
    vA = fade * step(0.001, pop);
  }`;
const FS = /* glsl */ `
  varying vec3 vC; varying float vA;
  void main(void) { gl_FragColor = vec4(vC, vA); }`;

export function createWayView(): WayView {
  const mat = new pc.ShaderMaterial({
    uniqueName: 'WayZ',
    attributes: {
      aPosition: pc.SEMANTIC_POSITION,
      aColor: pc.SEMANTIC_COLOR,
      aI0: pc.SEMANTIC_ATTR11,
      aI1: pc.SEMANTIC_ATTR12,
    },
    vertexGLSL: VS,
    fragmentGLSL: FS,
  });
  const uWay = new Float32Array([0, WAYFIND.show, WAVE, PULL]);
  mat.setParameter('uWay', uWay);
  mat.setParameter('uWayLo', rgb(0xb79be0));
  mat.setParameter('uWayHi', rgb(0xe6d8ff));
  mat.setParameter('uWayInk', rgb(INK));
  // Blended for the fade, but it writes depth: the letter is drawn before its edge, so the edge only shows round it.
  mat.blendType = pc.BLEND_NORMAL;
  mat.depthWrite = true;
  mat.cull = pc.CULLFACE_NONE;
  mat.update();

  const cap = Math.ceil(WAY_REACH / WAYFIND.spacing) + 2;
  const vb = new pc.VertexBuffer(device, INST_FORMAT, cap, { usage: pc.BUFFER_DYNAMIC }),
    data = new Float32Array(cap * INST_FLOATS);
  const ent = meshEntity(toMesh(device, glyph(), false), mat, undefined, 'wayfinder');
  const mi = ent.render!.meshInstances[0];
  mi.setInstancing(vb); // not culled: the trail runs anywhere round the camera
  mi.instancingCount = 0;
  ent.once('destroy', () => {
    vb.destroy();
    mat.destroy();
  });
  app.root.addChild(ent);
  /** Seconds since show(); negative while nothing shows. */
  let t = -1;
  let last: WayPoint[] = [];
  return {
    capture() {
      return t < 0 ? undefined : { path: last, elapsed: t };
    },
    show(path) {
      last = path;
      const pts = resample(path).filter((p) => p.s >= SKIP && p.s <= WAY_REACH);
      const n = Math.min(cap, pts.length);
      for (let i = 0; i < n; i++) {
        const p = pts[i],
          o = i * INST_FLOATS,
          // (The same glyphs for the same path: nothing here is random per press.)
          r = Math.abs(Math.sin(p.x * 12.9898 + p.z * 78.233 + i) * 43758.5453) % 1;
        data[o] = p.x;
        data[o + 1] = p.y + LIFT + (r - 0.5) * 0.08;
        data[o + 2] = p.z;
        data[o + 3] = p.s;
        data[o + 4] = SIZES[i % 3] * (0.9 + 0.2 * r) * (1 - (0.2 * p.s) / WAY_REACH);
        data[o + 5] = r;
        data[o + 6] = i % 3 === 0 ? 0.6 : r * 0.5;
      }
      if (n) vb.setData(data);
      mi.instancingCount = n;
      // A short trail still takes a moment to run out; the longest takes a second.
      uWay[2] = Math.max(WAVE, n ? pts[n - 1].s : 0);
      uWay[0] = t = 0;
      mat.setParameter('uWay', uWay);
    },
    update(dt) {
      if (t < 0) return;
      t += dt;
      if (t > WAYFIND.show) {
        this.clear();
        return;
      }
      uWay[0] = t;
      mat.setParameter('uWay', uWay);
    },
    clear() {
      last = [];
      t = -1;
      mi.instancingCount = 0;
    },
  };
}
