// The zombie horde, drawn instanced: every zombie sharing a mesh (a look) is one toon draw and one ink-hull
// draw, and all their ring shadows are one more. Each zombie is still posed on the CPU (chibi.ts); once a
// frame, just before rendering, the ones in view are written out here:
//   - per look, an instance buffer (HORDE_FORMAT): the root's world matrix and normal matrix, exactly the
//     values the engine set as `matrix_model` / `matrix_normal` when each zombie was its own draw, and a row index;
//   - one RGBA32F pose texture, a row per zombie in view: its six part transforms, as `uParts` held them;
//   - one instance buffer (INST_FORMAT) of shadow ring matrices.
// The engine cannot cull single instances, so the frustum test it ran per zombie is run here instead (the same
// test on the same box), which also tells remotes.ts which zombies were on screen.
//
// Level of detail: a look may have a coarse far mesh (chibi.ts `coarse`). A zombie switches to it once it is far
// enough that a pixel covers LOD_PX metres, and back a fifth nearer (so one on the line does not flicker between
// the two); each mesh of a look is its own pair of draws. Each list is written nearest first, so the bodies in
// front fill the depth buffer before the ones they hide are shaded.
import * as pc from 'playcanvas';
import {
  app,
  device,
  draw,
  WORLD,
  rgb,
  pixelAngle,
  hordeToonMat,
  hordeInkMat,
  makeUnlitInst,
  HORDE_FORMAT,
  HORDE_FLOATS,
  POSE_TEXELS,
  INST_FORMAT,
  INST_FLOATS,
} from './gfx';

/** What the horde draws of one zombie (a Chibi built `instanced`). */
export interface HordeItem {
  /** The look's merged mesh; its `aabb` is the root-space box holding every pose. */
  readonly mesh: pc.Mesh;
  /** The look's coarse mesh for far off (same parts, same box), or null to always draw `mesh`. */
  readonly far: pc.Mesh | null;
  /** World transform of the body (tilt, squash and all) and of the shadow ring. */
  readonly root: pc.GraphNode;
  readonly shadowNode: pc.GraphNode;
  /** The six part transforms, three row vec4s each (POSE_TEXELS * 4 floats). */
  readonly parts: Float32Array;
  /** Wanted on screen (not pooled, not swallowed by the fog, not behind a wall). */
  visible: boolean;
  /** Set by `flush`: the body was inside the camera's view when the last frame was drawn. */
  drawn: boolean;
  /** Its place in its look's list (-1: not in the horde). */
  hordeAt: number;
  /** Set by `flush`: 1 while drawn with `far` (kept between frames for the hysteresis). */
  lod: number;
}

/** One mesh's pair of instanced draws (toon, ink) and their instance buffer. */
interface Draws {
  cap: number;
  vb: pc.VertexBuffer;
  data: Float32Array;
  draws: pc.MeshInstance[];
  tris: number;
}
interface Look {
  list: HordeItem[];
  near: Draws;
  far: Draws | null;
  ent: pc.Entity;
}

const POSE_FLOATS = POSE_TEXELS * 4;
const SHADOW_TINT = rgb(0x0a0614);
/** A zombie is drawn with its far mesh once a pixel covers this much (m) where it stands; back with the near one under LOD_BACK of that. */
const LOD_PX = 0.03,
  LOD_BACK = 0.8;
/** `?lod=off`: always the full mesh (to compare). */
const LOD_ON =
  typeof location === 'undefined' || new URLSearchParams(location.search).get('lod') !== 'off';
const _inv = new pc.Mat4(),
  _view = new pc.Mat4(),
  _vp = new pc.Mat4(),
  _box = new pc.BoundingBox(),
  _frustum = new pc.Frustum();
const grown = (cap: number, need: number) => {
  while (cap < need) cap *= 2;
  return cap;
};
const trisOf = (m: pc.Mesh): number => Math.floor((m.primitive[0]?.count ?? 0) / 3);

/** Indices into a look's list with a sort key each (squared distance), reused frame to frame. */
class Order {
  idx = new Int32Array(64);
  key = new Float32Array(64);
  n = 0;
  push(i: number, k: number): void {
    if (this.n === this.idx.length) {
      const idx = new Int32Array(this.n * 2),
        key = new Float32Array(this.n * 2);
      idx.set(this.idx);
      key.set(this.key);
      this.idx = idx;
      this.key = key;
    }
    // Insertion sort as they come: the order barely changes from one frame to the next, so this is close to linear.
    let j = this.n++;
    const idx = this.idx,
      key = this.key;
    while (j > 0 && key[j - 1] > k) {
      idx[j] = idx[j - 1];
      key[j] = key[j - 1];
      j--;
    }
    idx[j] = i;
    key[j] = k;
  }
}

export class Horde {
  private readonly looks = new Map<pc.Mesh, Look>();
  private count = 0;
  /** Rows the pose texture and the shadow buffer hold. */
  private cap = 0;
  private pose = new Float32Array(0);
  private poseTex: pc.Texture | null = null;
  private shadowVb: pc.VertexBuffer | null = null;
  private shadowData = new Float32Array(0);
  private readonly shadowDraw: pc.MeshInstance;
  private readonly nearOrder = new Order();
  private readonly farOrder = new Order();
  /** Last flush: zombies drawn (of them with the far mesh), shadows drawn, draw calls they took, and triangles (toon + ink). */
  readonly stats = { bodies: 0, far: 0, shadows: 0, draws: 0, tris: 0 };
  /** Draw far-off zombies with their coarse mesh (`?lod=off`: never). */
  lod = LOD_ON;
  /** Debug: scales the switch distance (0: the far mesh at any distance, to look at it up close). */
  lodScale = 1;

  /** `shadowMesh`: the ring every zombie stands on, `shadowAlpha` its opacity. */
  constructor(
    private readonly shadowMesh: pc.Mesh,
    shadowAlpha: number,
  ) {
    const ent = new pc.Entity('horde-shadows');
    this.shadowDraw = new pc.MeshInstance(shadowMesh, makeUnlitInst(shadowAlpha));
    // The rings lie on the floor under everything else that blends (smoke, glows, goo): draw them first of
    // the blended draws, rather than wherever one distance for the whole lot would sort them.
    this.shadowDraw.calculateSortDistance = () => 1e6;
    ent.addComponent('render', {
      meshInstances: [this.shadowDraw],
      castShadows: false,
      receiveShadows: false,
      layers: [WORLD],
    });
    app.root.addChild(ent);
    this.reserve(64);
    const material = this.shadowDraw.material!;
    ent.once('destroy', () => material.destroy());
    app.on('prerender', this.beforeRender);
  }
  private readonly beforeRender = () => this.flush(this.camera());
  /** Draw entities are owned by the scene. Instancing buffers and the
   * pose atlas are shared by several draws and belong to the crowd. */
  dispose() {
    app.off('prerender', this.beforeRender);
    for (const look of this.looks.values()) {
      look.near.vb.destroy();

      look.far?.vb.destroy();
    }
    this.looks.clear();
    this.poseTex?.destroy();
    this.shadowVb?.destroy();
    this.count = 0;
  }

  private draws(mesh: pc.Mesh): Draws {
    const D: Draws = {
      cap: 0,
      vb: null as unknown as pc.VertexBuffer,
      data: new Float32Array(0),
      draws: [draw(mesh, hordeToonMat), draw(mesh, hordeInkMat)],
      tris: trisOf(mesh),
    };
    this.size(D, 16);
    return D;
  }

  add(it: HordeItem): void {
    if (it.hordeAt >= 0) return;
    let L = this.looks.get(it.mesh);
    if (!L) {
      const ent = new pc.Entity('horde');
      const near = this.draws(it.mesh),
        far = it.far ? this.draws(it.far) : null;
      ent.addComponent('render', {
        meshInstances: far ? [...near.draws, ...far.draws] : near.draws,
        castShadows: false,
        receiveShadows: false,
        layers: [WORLD],
      });
      app.root.addChild(ent);
      L = { list: [], near, far, ent };
      this.looks.set(it.mesh, L);
    }
    it.hordeAt = L.list.length;
    it.lod = 0;
    L.list.push(it);
    this.count++;
  }

  remove(it: HordeItem): void {
    const L = this.looks.get(it.mesh);
    if (!L || it.hordeAt < 0) return;
    const last = L.list.pop()!;
    if (last !== it) {
      L.list[it.hordeAt] = last;
      last.hordeAt = it.hordeAt;
    }
    it.hordeAt = -1;
    it.drawn = false;
    this.count--;
  }

  /** An instance buffer `cap` zombies long (not culled by the engine: `flush` fills in only those in view). */
  private size(D: Draws, cap: number): void {
    const old = D.vb as pc.VertexBuffer | null;
    D.cap = cap;
    D.vb = new pc.VertexBuffer(device, HORDE_FORMAT, cap, { usage: pc.BUFFER_DYNAMIC });
    D.data = new Float32Array(cap * HORDE_FLOATS);
    for (const mi of D.draws) {
      mi.setInstancing(D.vb);
      mi.instancingCount = 0;
    }
    old?.destroy();
  }

  /** Room for `cap` zombies in the pose texture and the shadow buffer. */
  private reserve(cap: number): void {
    this.cap = cap;
    this.pose = new Float32Array(cap * POSE_FLOATS);
    this.poseTex?.destroy();
    this.poseTex = new pc.Texture(device, {
      name: 'horde-pose',
      width: POSE_TEXELS,
      height: cap,
      format: pc.PIXELFORMAT_RGBA32F,
      mipmaps: false,
      minFilter: pc.FILTER_NEAREST,
      magFilter: pc.FILTER_NEAREST,
      addressU: pc.ADDRESS_CLAMP_TO_EDGE,
      addressV: pc.ADDRESS_CLAMP_TO_EDGE,
      levels: [this.pose],
    });
    hordeToonMat.setParameter('uPose', this.poseTex);
    hordeInkMat.setParameter('uPose', this.poseTex);
    const old = this.shadowVb;
    this.shadowVb = new pc.VertexBuffer(device, INST_FORMAT, cap, { usage: pc.BUFFER_DYNAMIC });
    this.shadowData = new Float32Array(cap * INST_FLOATS);
    this.shadowDraw.setInstancing(this.shadowVb);
    this.shadowDraw.instancingCount = 0;
    old?.destroy();
  }

  /** The camera that draws the world. */
  private camera(): pc.CameraComponent | null {
    for (const c of app.systems.camera!.cameras)
      if (c.enabled && c.entity.enabled && c.layers.includes(WORLD)) return c;
    return null;
  }

  /** Writes the zombies of `order` (indices into `list`) into `D`, nearest first, from pose row `row` on; returns the next free row. */
  private write(D: Draws, list: HordeItem[], order: Order, row: number): number {
    const n = order.n;
    if (n > D.cap) this.size(D, grown(D.cap, n));
    const data = D.data,
      pose = this.pose;
    for (let k = 0; k < n; k++) {
      const it = list[order.idx[k]],
        w = it.root.getWorldTransform();
      const o = k * HORDE_FLOATS,
        nm = it.root.normalMatrix.data;
      data.set(w.data, o);
      data[o + 16] = nm[0];
      data[o + 17] = nm[1];
      data[o + 18] = nm[2];
      data[o + 19] = row;
      data[o + 20] = nm[3];
      data[o + 21] = nm[4];
      data[o + 22] = nm[5];
      data[o + 23] = 0;
      data[o + 24] = nm[6];
      data[o + 25] = nm[7];
      data[o + 26] = nm[8];
      data[o + 27] = 0;
      pose.set(it.parts, row++ * POSE_FLOATS);
    }
    if (n) {
      D.vb.setData(data);
      this.stats.draws += D.draws.length;
      this.stats.tris += n * D.tris * D.draws.length;
    }
    for (const mi of D.draws) mi.instancingCount = n;
    return row;
  }

  /**
   * Write out every zombie `cam` can see, for the frame about to be drawn. The view test is the engine's own
   * (Camera#updateFrustum, then the mesh's box under the root's transform against it), run a moment early.
   */
  flush(cam: pc.CameraComponent | null): void {
    const st = this.stats;
    st.bodies = st.far = st.shadows = st.draws = st.tris = 0;
    if (!cam) {
      for (const L of this.looks.values()) {
        for (const it of L.list) it.drawn = false;
        for (const mi of L.near.draws) mi.instancingCount = 0;
        if (L.far) for (const mi of L.far.draws) mi.instancingCount = 0;
      }
      this.shadowDraw.instancingCount = 0;
      return;
    }
    if (this.count > this.cap) this.reserve(grown(this.cap, this.count));
    const cp = cam.entity.getPosition(),
      cx = cp.x,
      cy = cp.y,
      cz = cp.z;
    _inv.setTRS(cp, cam.entity.getRotation(), pc.Vec3.ONE);
    _view.copy(_inv).invert();
    _vp.mul2(cam.projectionMatrix, _view);
    _frustum.setFromMat4(_vp);
    // Squared distances (m²) past which a zombie goes to its far mesh, and under which it comes back.
    const farD = (this.lodScale * LOD_PX) / Math.max(pixelAngle(), 1e-6),
      far2 = this.lod ? farD * farD : Infinity,
      back2 = far2 * LOD_BACK * LOD_BACK;
    const shadow = this.shadowData,
      ringBox = this.shadowMesh.aabb;
    let row = 0,
      rings = 0;
    for (const L of this.looks.values()) {
      const list = L.list,
        box = list.length ? list[0].mesh.aabb : null,
        hasFar = !!L.far;
      const nearO = this.nearOrder,
        farO = this.farOrder;
      nearO.n = farO.n = 0;
      for (let i = 0; i < list.length; i++) {
        const it = list[i];
        if (!it.visible) {
          it.drawn = false;
          continue;
        }
        const sw = it.shadowNode.getWorldTransform();
        _box.setFromTransformedAabb(ringBox, sw);
        if (_frustum.containsAabb(_box)) {
          const o = rings++ * INST_FLOATS;
          shadow.set(sw.data, o);
          shadow[o + 16] = SHADOW_TINT[0];
          shadow[o + 17] = SHADOW_TINT[1];
          shadow[o + 18] = SHADOW_TINT[2];
          shadow[o + 19] = 1;
        }
        const w = it.root.getWorldTransform();
        _box.setFromTransformedAabb(box!, w);
        if (!(it.drawn = _frustum.containsAabb(_box))) continue;
        const d = w.data,
          dx = d[12] - cx,
          dy = d[13] - cy,
          dz = d[14] - cz,
          d2 = dx * dx + dy * dy + dz * dz;
        it.lod = hasFar && (it.lod ? d2 > back2 : d2 > far2) ? 1 : 0;
        (it.lod ? farO : nearO).push(i, d2);
      }
      row = this.write(L.near, list, nearO, row);
      if (L.far) {
        st.far += farO.n;
        row = this.write(L.far, list, farO, row);
      }
    }
    if (row) this.poseTex!.upload();
    if (rings) {
      this.shadowVb!.setData(shadow);
      st.draws++;
    }
    this.shadowDraw.instancingCount = rings;
    st.bodies = row;
    st.shadows = rings;
  }

  /** For checks: a look's instance buffers (near and far mesh) and counts, and the pose rows. */
  peek(mesh: pc.Mesh): {
    data: Float32Array;
    n: number;
    farData: Float32Array | null;
    farN: number;
    pose: Float32Array;
    shadow: Float32Array;
  } | null {
    const L = this.looks.get(mesh);
    return L
      ? {
          data: L.near.data,
          n: L.near.draws[0].instancingCount,
          farData: L.far?.data ?? null,
          farN: L.far?.draws[0].instancingCount ?? 0,
          pose: this.pose,
          shadow: this.shadowData,
        }
      : null;
  }
}
