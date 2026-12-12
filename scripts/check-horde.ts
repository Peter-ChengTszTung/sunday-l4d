// Dev check for client/src/horde.ts, no browser: builds zombies against a stand-in for WebGL, each one twice
// (drawn the plain way with its own mesh instances and uniforms, and drawn by the horde), poses both alike, and
// checks that what the horde hands the GPU is bit for bit what the plain path's uniforms held:
//   - per zombie in view: the model matrix, the normal matrix, joint transforms (pose texture row),
//     and the shadow ring's matrix;
//   - which zombies are in view: the engine's own frustum test on the plain one's mesh instance;
//   - hiding, pooling (remove) and growing past the first buffer sizes;
//   - the instanced shaders compile (glslangValidator, if installed).
// Exit code 1 on errors. Usage: npm run check:horde
import type * as PC from 'playcanvas';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// ------------------------------------------------------------------ a browser that draws nothing
const g = globalThis as Record<string, unknown>;
const inert = (over: Record<string, unknown> = {}): unknown =>
  new Proxy(function () {}, {
    get: (_t, k) =>
      k in over ? over[k as string] : typeof k === 'symbol' ? undefined : () => undefined,
    set: () => true,
  });
const glConst: Record<string, number> = {};
function fakeGL(canvas: unknown): unknown {
  let id = 1;
  const over: Record<string, unknown> = {
    canvas,
    drawingBufferWidth: 1920,
    drawingBufferHeight: 1080,
    getParameter: (p: number) =>
      p === 0x1f02
        ? 'WebGL 2.0'
        : p === 0x8b8c
          ? 'WebGL GLSL ES 3.00'
          : p === 0x1f00 || p === 0x1f01
            ? 'none'
            : p === 0x0d3a || p === 0x846d || p === 0x846e
              ? new Float32Array([1, 4096])
              : p === 0x8ca6
                ? null
                : 4096,
    getExtension: () => null,
    getSupportedExtensions: () => [],
    getShaderPrecisionFormat: () => ({ precision: 23, rangeMin: 127, rangeMax: 127 }),
    getContextAttributes: () => ({ antialias: true, alpha: false, depth: true, stencil: true }),
    checkFramebufferStatus: () => 0x8cd5,
    isContextLost: () => false,
    getError: () => 0,
    getShaderParameter: () => true,
    getProgramParameter: (_p: unknown, n: number) => (n === 0x8b82 ? true : 0),
    getShaderInfoLog: () => '',
    getProgramInfoLog: () => '',
    getActiveAttrib: () => null,
    getActiveUniform: () => null,
    getUniformLocation: () => ({}),
    getAttribLocation: () => 0,
  };
  for (const k of [
    'createBuffer',
    'createTexture',
    'createShader',
    'createProgram',
    'createFramebuffer',
    'createRenderbuffer',
    'createVertexArray',
    'createQuery',
    'createSampler',
    'createTransformFeedback',
  ])
    over[k] = () => ({ id: id++ });
  return new Proxy(
    {},
    {
      get: (_t, k) =>
        k in over
          ? over[k as string]
          : typeof k === 'symbol'
            ? undefined
            : /^[A-Z0-9_]+$/.test(k)
              ? (glConst[k] ??= 0x10000 + Object.keys(glConst).length)
              : () => undefined,
      set: () => true,
    },
  );
}
function fakeCanvas(): unknown {
  const c: Record<string, unknown> = {
    width: 1920,
    height: 1080,
    clientWidth: 1920,
    clientHeight: 1080,
    style: {},
    addEventListener() {},
    removeEventListener() {},
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1920, height: 1080 }),
  };
  let gl: unknown;
  const image = (_x: number, _y: number, w: number, h: number) => ({
    data: new Uint8ClampedArray(w * h * 4),
    width: w,
    height: h,
  });
  c.getContext = (t: string) =>
    t.startsWith('webgl')
      ? (gl ??= fakeGL(c))
      : inert({
          canvas: c,
          measureText: () => ({ width: 10 }),
          createLinearGradient: () => inert(),
          createRadialGradient: () => inert(),
          getImageData: image,
        });
  return c;
}
const element = () =>
  inert({
    style: {},
    classList: inert(),
    appendChild: (x: unknown) => x,
    children: [],
    dataset: {},
  });
const game = fakeCanvas();
Object.assign(g, {
  window: g,
  self: g,
  addEventListener() {},
  removeEventListener() {},
  innerWidth: 1920,
  innerHeight: 1080,
  devicePixelRatio: 1,
  location: {
    search: '',
    href: 'http://localhost/',
    hostname: 'localhost',
    protocol: 'http:',
    host: 'localhost',
  },
  localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  HTMLCanvasElement: class {},
  HTMLImageElement: class {},
  HTMLVideoElement: class {},
  ImageBitmap: class {},
  HTMLElement: class {},
  Image: class {},
  requestAnimationFrame: () => 0,
  cancelAnimationFrame() {},
  document: {
    getElementById: (id: string) => (id === 'game' ? game : element()),
    createElement: (t: string) => (t === 'canvas' ? fakeCanvas() : element()),
    addEventListener() {},
    removeEventListener() {},
    body: element(),
    documentElement: element(),
    head: element(),
    querySelector: () => element(),
    querySelectorAll: () => [],
    hidden: false,
    visibilityState: 'visible',
  },
});
if (!('navigator' in g) || !(g.navigator as { userAgent?: string }).userAgent)
  Object.defineProperty(g, 'navigator', {
    value: {
      userAgent: 'node',
      platform: 'linux',
      maxTouchPoints: 0,
      language: 'en',
      languages: ['en'],
      getGamepads: () => [],
    },
    configurable: true,
  });

// The same dice for each twin: a chibi rolls its gait, phase and head loll as it is built.
let seed = 1;
Math.random = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};

const pc = await import('playcanvas');
const gfx = await import('../client/src/gfx');
const { Chibi, zombieLook, zombieHorde } = await import('../client/src/chibi');
type Chibi = InstanceType<typeof Chibi>;
type Pose = Parameters<Chibi['animate']>[0];

let errors = 0;
const fail = (msg: string) => {
  errors++;
  if (errors <= 20) console.error(`FAIL ${msg}`);
};
const same = (a: ArrayLike<number>, ao: number, b: ArrayLike<number>, n: number) => {
  for (let i = 0; i < n; i++) if (!Object.is(a[ao + i], b[i]) && a[ao + i] !== b[i]) return false;
  return true;
};

const camEnt = new pc.Entity('camera');
camEnt.addComponent('camera', { fov: 74, nearClip: 0.08, farClip: 600 });
gfx.app.root.addChild(camEnt);
const cam = camEnt.camera!;
cam.aspectRatioMode = pc.ASPECT_MANUAL;
cam.aspectRatio = 2867 / 1516;

const POSES: Pose[] = [
  'idle',
  'doze',
  'rubEyes',
  'shuffle',
  'climb',
  'alert',
  'run',
  'attack',
  'stagger',
  'windup',
  'leap',
  'charge',
  'pin',
  'ring',
  'sit',
];
const SCALES = [1, 1, 0.9, 1.6, 1.25, 1, 1, 1.15, 0.7, 1, 1.05, 1];
interface Twin {
  plain: Chibi;
  inst: Chibi;
  type: number;
  dead: number;
}
// Independently evaluate the two matrix influences of every vertex in
// a skipped colour instance, including all optional parts. Require one
// plane that excludes the entire mesh, not a different plane per vertex.
let skipped = 0,
  skinned = 0;
const sources = new Map<PC.Mesh, { p: Float32Array; c: Uint8Array; s: Float32Array }>();
function checkSeparation(mesh: PC.Mesh, actor: Chibi, fr: PC.Frustum) {
  if (!sources.has(mesh)) {
    const n = mesh.vertexBuffer.numVertices;
    const p = new Float32Array(3 * n),
      c = new Uint8Array(4 * n),
      s = new Float32Array(4 * n);
    mesh.getPositions(p);
    mesh.getColors(c);
    mesh.getVertexStream(pc.SEMANTIC_TEXCOORD0, s);
    sources.set(mesh, { p, c, s });
  }
  const { p, c, s } = sources.get(mesh)!;
  const planes = Array.from({ length: 6 }, (_, i) => fr.getPlane(i, new pc.Plane()));
  const m = actor.root.getWorldTransform(),
    a = actor.parts;
  const pos = new pc.Vec3();
  let excluded = 63;
  if (actor.support) fail('unexpected floor contact in skipped actor');
  for (let i = 0, j = 0; i < p.length; i += 3, j += 4) {
    const b = 12 * (c[j + 3] & 31),
      k = 12 * (Math.floor(s[j + 3]) & 31),
      w = 2 * (s[j + 3] % 1);
    const x = p[i],
      y = p[i + 1],
      z = p[i + 2];
    const row = (o: number) =>
      (1 - w) * (x * a[b + o] + y * a[b + o + 1] + z * a[b + o + 2] + a[b + o + 3]) +
      w *
        ((x + s[j]) * a[k + o] +
          (y + s[j + 1]) * a[k + o + 1] +
          (z + s[j + 2]) * a[k + o + 2] +
          a[k + o + 3]);
    m.transformPoint(pos.set(row(0), row(4), row(8)), pos);
    for (let axis = 0; axis < 6; axis++)
      if (excluded & (1 << axis)) {
        const plane = planes[axis];
        if (!(plane.normal.dot(pos) + plane.distance < -0.008)) excluded &= ~(1 << axis);
      }
    skinned++;
  }
  if (!excluded) fail('tight clip removed a potentially visible actor');
  skipped++;
}
const twins: Twin[] = [];
const N = 230;
for (let i = 0; i < N; i++) {
  const type = i % 3 === 0 ? 1 + (i % 11) : 0,
    look = zombieLook(type, i);
  const s0 = (seed = 1000 + i);
  const plain = new Chibi(look);
  seed = s0;
  const inst = new Chibi(look, true);
  for (const c of [plain, inst]) c.manner(84000 + i);
  gfx.app.root.addChild(plain.group);
  twins.push({ plain, inst, type, dead: i % 17 === 0 ? 1 : 0 });
}
const horde = zombieHorde()!;
const F = gfx.HORDE_FLOATS,
  PF = gfx.POSE_TEXELS * 4;
const shadowOf = (c: Chibi) => c.group.children.find((n) => n !== c.root)!;

let compared = 0,
  hidden = 0,
  offscreen = 0,
  ringsSeen = 0,
  middleBodies = 0,
  farBodies = 0;
/** horde.ts LOD_PX. */
const LOD_PX = 0.012;
for (let frame = 0; frame < 40; frame++) {
  const t = frame * 0.05,
    dt = frame % 7 === 0 ? 0.05 : 1 / 60;
  camEnt.setPosition(Math.sin(frame) * 6, 1.6 + (frame % 5) * 0.4, Math.cos(frame * 0.7) * 6);
  camEnt.setEulerAngles(-10 + (frame % 4) * 8, frame * 47, 0);
  for (let i = 0; i < twins.length; i++) {
    const tw = twins[i],
      sc = SCALES[tw.type];
    const x = Math.sin(i * 12.9898 + frame * 0.13) * 25,
      z = Math.cos(i * 78.233 + frame * 0.11) * 25,
      y = (i % 4 === 0 ? 4.2 : 0) + (tw.type === 8 && i % 2 ? 0.62 : 0),
      ry = i * 37 + frame * 9;
    const show = (i + frame) % 9 !== 0;
    for (const c of [tw.plain, tw.inst]) {
      c.group.setLocalScale(sc, sc, sc);
      c.group.setPosition(x, y, z);
      c.group.setLocalEulerAngles(0, ry, 0);
      c.visible = show;
      if ((i + frame) % 13 === 0) c.punch = 1;
      if (tw.dead && frame > 20)
        c.tumble(
          Math.min(1.5, (frame - 20) * 0.3),
          Math.sin(Math.min(1, (frame - 20) / 8) * Math.PI) * 0.35,
          Math.min(1, (frame - 20) / 8),
          dt,
        );
      else c.animate(POSES[(i + (frame >> 3)) % POSES.length], t, dt);
    }
    if (frame === 30 && i % 10 === 3) {
      tw.plain.reset();
      tw.inst.reset();
      // Reuse a pooled figure under a new network id on both paths.
      for (const c of [tw.plain, tw.inst]) c.manner(i + 83);
    }
  }
  // Pooled spares are thrown away mid-run: the rest must still line up.
  if (frame === 25)
    for (let i = twins.length - 1; i >= 0; i--)
      if (i % 11 === 5) {
        twins[i].plain.dispose();
        twins[i].inst.dispose();
        twins.splice(i, 1);
      }

  gfx.app.root.syncHierarchy();
  horde.tight = false;
  horde.flush(cam);
  // The engine's view of the same frame.
  (cam.camera as unknown as { updateFrustum(): void }).updateFrustum();
  const fr = cam.camera.frustum;
  let expectDraws = 0,
    expectedDepth = 0;
  const byMesh = new Map<PC.Mesh, Twin[]>();
  for (const tw of twins) {
    let l = byMesh.get(tw.inst.mesh);
    if (!l) byMesh.set(tw.inst.mesh, (l = []));
    l.push(tw);
  }
  // Rows run look by look in the horde's order (the order looks first appeared), zombies in list order;
  // the lists are reordered by removal, so match each record to its twin by content instead of by position.
  const st = horde.stats;
  let bodies = 0,
    rings = 0;
  for (const [mesh, list] of byMesh) {
    const pk = horde.peek(mesh)!;
    const want = list.filter((tw) => {
      const mi = tw.plain.root.render!.meshInstances[0];
      return tw.plain.visible && fr.containsAabb(mi.aabb);
    });
    for (const tw of list) {
      const mi = tw.plain.root.render!.meshInstances[0],
        vis = tw.plain.visible && fr.containsAabb(mi.aabb);
      if (!tw.plain.visible) hidden++;
      else if (!vis) offscreen++;
      if (tw.inst.onScreen !== vis)
        fail(`frame ${frame}: onScreen ${tw.inst.onScreen}, the engine's cull says ${vis}`);
      const sh = shadowOf(tw.plain) as PC.Entity;
      if (tw.plain.visible && fr.containsAabb(sh.render!.meshInstances[0].aabb)) rings++;
    }
    const middle = pk.rank?.colour.instancingCount ?? 0;
    if (
      pk.rank &&
      (pk.rank.depth.instancingCount !== middle ||
        pk.rank.depth.instancingData?.vertexBuffer !==
          pk.rank.colour.instancingData?.vertexBuffer ||
        pk.rank.colour.mesh !== list[0].inst.middle ||
        pk.rank.colour.mesh?.vertexBuffer !== mesh.vertexBuffer ||
        pk.rank.depth.mesh !== list[0].inst.far)
    )
      fail(`frame ${frame}: bad intermediate stream`);
    if (pk.n + middle + pk.farN !== want.length) {
      fail(
        `frame ${frame}: look draws ${pk.n} + ${middle} middle + ${pk.farN} far instances, expected ${want.length}`,
      );
      continue;
    }
    // The depth pass must consume the colour pass's exact instance
    // buffer at every reallocation and never draw both meshes on top.
    const castLayer = gfx.app.scene.layers.getLayerById(gfx.CAST)!.meshInstances;
    const worldLayer = gfx.app.scene.layers.getLayerById(gfx.WORLD)!.meshInstances;
    const caster = list[0].inst.far ?? mesh;
    if (
      pk.caster.mesh !== caster ||
      pk.caster.instancingCount !== pk.n ||
      !pk.caster.instancingData ||
      pk.caster.instancingData.vertexBuffer !== pk.display.instancingData?.vertexBuffer ||
      !castLayer.includes(pk.caster) ||
      !worldLayer.includes(pk.display) ||
      (mesh !== caster && (castLayer.includes(pk.display) || worldLayer.includes(pk.caster)))
    )
      fail(`frame ${frame}: depth and colour streams disagree`);
    expectedDepth += ((pk.n + middle + pk.farN) * caster.primitive[0].count) / 3;
    if (caster !== mesh) {
      if (
        !pk.pre ||
        pk.pre.mesh !== mesh ||
        pk.pre.instancingCount !== pk.n ||
        pk.pre.instancingData?.vertexBuffer !== pk.display.instancingData?.vertexBuffer ||
        pk.pre.drawBucket <= pk.display.drawBucket ||
        !pk.pre.material ||
        pk.pre.material.depthBias <= 0 ||
        pk.pre.material.redWrite ||
        pk.pre.material.greenWrite ||
        pk.pre.material.blueWrite ||
        pk.pre.material.alphaWrite ||
        !pk.pre.material.depthWrite
      )
        fail('invalid z-only draw');
    }
    if (
      pk.rank &&
      (pk.rank.pre?.instancingCount !== middle || pk.rank.pre.mesh !== pk.rank.colour.mesh)
    )
      fail('invalid intermediate z-only draw');
    if (pk.n) expectDraws++;
    if (middle) expectDraws++;
    if (pk.farN) expectDraws++;
    if (pk.farN && !pk.farData) fail(`frame ${frame}: far instances of a look with no far mesh`);
    bodies += pk.n + middle + pk.farN;
    middleBodies += middle;
    farBodies += pk.farN;
    const left = new Set(want);
    // Near, intermediate and far lists: each nearest first, each inside its distance band (see horde.ts LOD_PX, LOD_BACK).
    const cp = camEnt.getPosition(),
      farD = LOD_PX / gfx.pixelAngle(),
      first = pk.rank ? Math.max(2.36, 0.00452 / gfx.pixelAngle()) : farD;
    for (const [buf, n, key, low, high] of [
      [pk.data, pk.n, 'near', 0, first],
      [pk.rank?.data, middle, 'middle', first, farD],
      [pk.farData, pk.farN, 'far', farD, Infinity],
    ] as const) {
      let prev = -1;
      for (let k = 0; k < n; k++) {
        const o = k * F,
          d = Math.hypot(buf![o + 12] - cp.x, buf![o + 13] - cp.y, buf![o + 14] - cp.z);
        if (d < prev - 1e-4)
          fail(
            `frame ${frame}: ${key} list not nearest first (${d.toFixed(3)} after ${prev.toFixed(3)})`,
          );
        prev = d;
        if (d < low * 0.8 - 1e-3 || d > high + 1e-3)
          fail(
            `frame ${frame}: a zombie ${d.toFixed(1)} m off drawn ${key} (range ${low.toFixed(1)} - ${high.toFixed(1)} m)`,
          );
      }
    }
    const recs = [
      ...Array.from({ length: pk.n }, (_, k) => [pk.data, k] as const),
      ...Array.from({ length: middle }, (_, k) => [pk.rank!.data, k] as const),
      ...Array.from({ length: pk.farN }, (_, k) => [pk.farData!, k] as const),
    ];
    for (const [buf, k] of recs) {
      const o = k * F,
        r = buf[o + 19];
      let hit: Twin | null = null;
      for (const tw of left)
        if (same(buf, o, tw.plain.root.getWorldTransform().data, 16)) {
          hit = tw;
          break;
        }
      if (!hit) {
        fail(`frame ${frame}: an instance's model matrix matches no plain zombie in view`);
        continue;
      }
      left.delete(hit);
      const packed = buf[o + 23],
        identity = Math.max(-packed, packed - 1);
      if (identity !== hit.inst.variation || packed > 0.5 !== hit.inst.support)
        fail('instance fit or contact with ground lost');
      if (hit.type === 0) {
        const u = (
          hit.plain.root.render!.meshInstances[0].getParameter('uIdentity') as unknown as {
            data: number;
          }
        ).data;
        if (identity !== u || identity < 1 || identity > 4194304)
          fail('crowd and studio fitted different people');
      } else if (identity !== 0) fail('changed signature character');
      if (buf[o + 27] !== Math.fround(hit.inst.condition)) fail('instance wear lost');
      const nm = hit.plain.root.normalMatrix.data;
      if (
        !same(buf, o + 16, nm.subarray(0, 3), 3) ||
        !same(buf, o + 20, nm.subarray(3, 6), 3) ||
        !same(buf, o + 24, nm.subarray(6, 9), 3)
      )
        fail(`frame ${frame}: normal matrix differs`);
      if (!Number.isInteger(r) || r < 0 || r >= st.bodies)
        fail(`frame ${frame}: pose row ${r} out of range`);
      const uParts = (
        hit.plain.root.render!.meshInstances[0].getParameter('uParts[0]') as unknown as {
          data: Float32Array;
        }
      ).data;
      // As the shader reads it: part i's three rows are texels (3i .. 3i+2, r).
      for (let part = 0; part < gfx.CHIBI_PARTS; part++)
        for (let q = 0; q < 3; q++) {
          const texel = (r * gfx.POSE_TEXELS + part * 3 + q) * 4;
          if (!same(pk.pose, texel, uParts.subarray((part * 3 + q) * 4), 4))
            fail(`frame ${frame}: part ${part} row ${q} differs from uParts`);
        }
      if (
        !same(
          hit.inst.root.getWorldTransform().data,
          0,
          hit.plain.root.getWorldTransform().data,
          16,
        )
      )
        fail(`frame ${frame}: twin transforms drifted`);
      compared++;
    }
    // Shadow rings: every plain shadow in view is somewhere in the shadow buffer.
    for (const tw of list) {
      const sh = shadowOf(tw.plain) as PC.Entity;
      if (!tw.plain.visible || !fr.containsAabb(sh.render!.meshInstances[0].aabb)) continue;
      const w = sh.getWorldTransform().data;
      let found = false;
      for (let k = 0; k < st.shadows && !found; k++)
        found = same(pk.shadow, k * gfx.INST_FLOATS, w, 16);
      if (!found) fail(`frame ${frame}: a shadow ring in view is missing from the instance buffer`);
      else ringsSeen++;
    }
  }
  if (rings) expectDraws++;
  if (st.bodies !== bodies) fail(`frame ${frame}: ${st.bodies} pose rows, expected ${bodies}`);
  if (st.casters !== expectedDepth)
    fail(`frame ${frame}: ${st.casters} shadow triangles vs ${expectedDepth}`);
  if (st.shadows !== rings) fail(`frame ${frame}: ${st.shadows} shadow rings, expected ${rings}`);
  if (st.draws !== expectDraws) fail(`frame ${frame}: ${st.draws} draws, expected ${expectDraws}`);
  // Repeat with the colour prefix split. The full pose/caster set,
  // shadow triangle count, LOD choice and per-actor data must survive.
  horde.tight = true;
  horde.flush(cam);
  if (st.bodies + st.clipped !== bodies || st.casters !== expectedDepth || st.shadows !== rings)
    fail('lost actors when clipping the colour stream');
  let clipped = 0;
  for (const [mesh, list] of byMesh) {
    const pk = horde.peek(mesh)!;
    if (!pk.rank) continue;
    const expected = new Set(
      list.filter(
        (t) =>
          t.plain.visible &&
          fr.containsAabb(t.plain.root.render!.meshInstances[0].aabb) &&
          t.inst.lod < 2,
      ),
    );
    for (const [buf, n, cast, pre] of [
      [pk.data, pk.n, pk.caster, pk.pre],
      [pk.rank.data, pk.rank.colour.instancingCount, pk.rank.depth, pk.rank.pre],
    ] as const) {
      if (pre?.instancingCount !== n || cast.instancingCount < n)
        fail('colour and prepass prefix disagree');
      for (let k = 0; k < cast.instancingCount; k++) {
        const o = k * F,
          r = buf[o + 19] * PF;
        const hit = Array.from(expected).find((t) =>
          same(buf, o, t.plain.root.getWorldTransform().data, 16),
        );
        if (!hit) {
          fail('missing shadow caster in reordered stream');
          continue;
        }
        expected.delete(hit);
        if (!same(pk.pose, r, hit.plain.parts, PF)) fail('wrong pose in reordered stream');
        if (k < n) continue;
        checkSeparation(mesh, hit.plain, fr);
        clipped++;
      }
    }
    if (expected.size) fail('lost a walker in shadow stream');
  }
  if (clipped !== st.clipped) fail('clipped count differs from streams');
  if (frame === 39) {
    const plainDraws = twins.reduce(
      (n, tw) =>
        n +
        (tw.plain.visible
          ? (fr.containsAabb(tw.plain.root.render!.meshInstances[0].aabb) ? 1 : 0) +
            (fr.containsAabb((shadowOf(tw.plain) as PC.Entity).render!.meshInstances[0].aabb)
              ? 1
              : 0)
          : 0),
      0,
    );
    console.log(
      `last frame: ${twins.length} zombies of ${byMesh.size} looks, ${bodies} in view: ${plainDraws} draws the plain way, ${st.draws} by the horde`,
    );
  }
}
console.log(
  `${compared} zombie-frames compared bit for bit (${middleBodies} middle, ${farBodies} with the far mesh; ${hidden} hidden, ${offscreen} out of view skipped), ${ringsSeen} shadow rings`,
);
console.log(`tested ${skinned} animated vertices of ${skipped} shadow-only poses`);
if (!skipped || !skinned) fail('no actors outside the tighter frustum');
if (
  !compared ||
  !hidden ||
  !offscreen ||
  !middleBodies ||
  !farBodies ||
  farBodies + middleBodies === compared
)
  fail('the run did not cover near, far, hidden and out-of-view zombies');
// Every zombie look has a far mesh with the same parts and box, and fewer triangles; bosses have none.
const tris = (m: PC.Mesh) => m.primitive[0].count / 3;
let nearTris = 0,
  farTris = 0;
for (const tw of twins) {
  const c = tw.inst;
  if (!c.far) {
    fail(`zombie type ${tw.type} has no far mesh`);
    continue;
  }
  if (c.far.aabb !== c.mesh.aabb && !c.far.aabb.center.equals(c.mesh.aabb.center))
    fail(`type ${tw.type}: far mesh box differs`);
  nearTris += tris(c.mesh);
  farTris += tris(c.far);
  if (tris(c.far) >= tris(c.mesh) * 0.7)
    fail(`type ${tw.type}: far mesh ${tris(c.far)} triangles, near ${tris(c.mesh)}`);
}
console.log(
  `far meshes: ${(100 * (1 - farTris / nearTris)).toFixed(0)}% fewer triangles than near (${(nearTris / twins.length).toFixed(0)} -> ${(farTris / twins.length).toFixed(0)} a zombie)`,
);

// No camera: nothing is drawn.
horde.flush(null);
if (horde.stats.draws !== 0 || twins.some((tw) => tw.inst.onScreen))
  fail('with no camera something is still drawn');

// ------------------------------------------------------------------ shaders
const HEAD_VS =
  '#version 300 es\n#define attribute in\n#define varying out\n#define texture2D texture\nprecision highp float;\n';
const HEAD_FS =
  '#version 300 es\n#define varying in\n#define texture2D texture\nprecision highp float;\nout highp vec4 pc_fragColor;\n#define gl_FragColor pc_fragColor\n';
if (spawnSync('glslangValidator', ['--version']).status === 0) {
  const dir = mkdtempSync(join(tmpdir(), 'horde-glsl-'));
  for (const [name, m] of [
    ['hordeDepth', gfx.hordeSurface],
    ['toonHorde', gfx.hordeToonMat],
    ['inkHorde', gfx.hordeInkMat],
    ['toonParts', gfx.toonPartsMat],
    ['inkParts', gfx.outlinePartsMat],
    ['shadowInst', gfx.makeUnlitInst(0.38)],
  ] as const) {
    const d = m.shaderDesc!;
    for (const [ext, src] of [
      ['vert', HEAD_VS + d.vertexGLSL],
      ['frag', HEAD_FS + d.fragmentGLSL],
    ] as const) {
      const f = join(dir, `${name}.${ext}`);
      writeFileSync(f, src);
      const r = spawnSync('glslangValidator', [f], { encoding: 'utf8' });
      if (r.status !== 0) fail(`${name}.${ext} does not compile:\n${r.stdout}`);
    }
  }
  console.log(
    'shaders: horde toon, horde ink, parts toon, parts ink and instanced shadow compile as GLSL ES 3.00',
  );
} else console.log('shaders: glslangValidator not installed, not compiled');

console.log(errors ? `${errors} error(s)` : 'horde check passed');
process.exit(errors ? 1 : 0);
