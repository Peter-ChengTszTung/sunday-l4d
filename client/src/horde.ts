import { walkerRuns } from './realism/surface-runs';
import { outsidePose } from './realism/extent';
import { fitting } from './realism/identity';
import { mirrorVolumes } from './realism/reflection';
// All bodies of the same appearance share the same draws at each level of detail.
// The world, reflection and depth passes consume the same instance buffer
// and pose rows. Each frame, just before rendering, write out:
//   - per look, an instance buffer (HORDE_FORMAT): the root's world matrix and normal matrix, exactly the
//     values the engine set as `matrix_model` / `matrix_normal` when each zombie was its own draw, and a row index;
//   - one RGBA32F pose texture, a row per zombie in view: its joint transforms, as `uParts` held them;
//   - one instance buffer (INST_FORMAT) of shadow ring matrices.
// The engine cannot cull single instances, so the frustum test it ran per zombie is run here instead (the same
// test on the same box), which also tells remotes.ts which zombies were on screen.
//
// Level of detail: a look may have a coarse far mesh (chibi.ts `far`). A zombie switches to it once it is far
// enough that a pixel covers LOD_PX metres, and back a fifth nearer (so one on the line does not flicker between
// the two); each mesh of a look has its own draw. Each list is written nearest first, so the bodies in
// front fill the depth buffer before the ones they hide are shaded.
import * as pc from 'playcanvas';
import {
  app,
  device,
  draw,
  WORLD,
  CAST,
  rgb,
  pixelAngle,
  hordeSurface,
  hordeToonMat,
  hordeFinishes,
  makeUnlitInst,
  HORDE_FORMAT,
  HORDE_FLOATS,
  POSE_TEXELS,
  INST_FORMAT,
  INST_FLOATS,
} from './gfx';

/** What the horde draws of one zombie (a Chibi built `instanced`). */
export interface HordeItem {
  /** Resting on a horizontal floor. The vertex shader compresses loose cloth. */
  support?: boolean;
  /** Deterministic fit and coloration. Shares the support channel. */
  readonly variation?: number;
  /** Bind-space contact marks packed in the final normal-matrix padding slot. */
  readonly condition?: number;
  /** The look's merged mesh; its `aabb` is the root-space box holding every pose. */
  readonly mesh: pc.Mesh;
  /** The look's coarse mesh for far off (same parts, same box), or null to always draw `mesh`. */
  readonly far: pc.Mesh | null;
  readonly middle?: pc.Mesh | null;
  /** World transform of the body (tilt, squash and all) and of the shadow ring. */
  readonly root: pc.GraphNode;
  readonly shadowNode: pc.GraphNode;
  /** The joint transforms, three row vec4s each (POSE_TEXELS * 4 floats). */
  readonly parts: Float32Array;
  /** Wanted on screen (not pooled, not swallowed by the fog, not behind a wall). */
  visible: boolean;
  /** Set by `flush`: the body was inside the camera's view when the last frame was drawn. */
  drawn: boolean;
  /** Its place in its look's list (-1: not in the horde). */
  hordeAt: number;
  /** Set by `flush`: 0 for near, 1 for middle and 2 for far (kept between frames for the hysteresis). */
  lod: number;
}

interface ColourPass {
  draw: pc.MeshInstance;
  ranges: number[];
  commands: pc.DrawCommands;
}
/** Colour and depth draws on a single instance buffer. */
interface Draws {
  cap: number;
  vb: pc.VertexBuffer;
  data: Float32Array;
  colour: pc.MeshInstance;
  passes?: ColourPass[];
  pre?: pc.MeshInstance;
  depth: pc.MeshInstance;
  tris: number;
  castTris: number;
}
// Draw each material for the same visible prefix. Shadow-only rows
// must never leak into the additional colour draws. No per-frame lists.
function show(D: Draws, n: number) {
  if (D.colour.instancingCount === n) return;
  if (!D.passes) {
    D.colour.instancingCount = n;
    return;
  }
  for (const { draw, commands, ranges } of D.passes) {
    // PlayCanvas still submits zero-instance draws when a multi-draw
    // command object exists. Hide empty batches before it tries to bind
    // an instance buffer which may never have been uploaded.
    draw.visible = n > 0;
    draw.instancingCount = n;
    if (n) {
      for (let i = 0; i < ranges.length; i += 2) commands.add(i / 2, ranges[i + 1], n, ranges[i]);
    }
    commands.update(n ? ranges.length / 2 : 0);
  }
}
function hide(D: Draws) {
  if (D.pre) D.pre.instancingCount = 0;
  show(D, 0);
  D.depth.instancingCount = 0;
}
interface Look {
  list: HordeItem[];
  near: Draws;
  middle: Draws | null;
  far: Draws | null;
}

const POSE_FLOATS = POSE_TEXELS * 4;
const SHADOW_TINT = rgb(0x0a0614);
/** A zombie is drawn with its far mesh once a pixel covers this much (m) where it stands; back with the near one under LOD_BACK of that. */
const LOD_PX = 0.012,
  MIDDLE_PX = 0.00452,
  LOD_BACK = 0.8;
/** `?lod=off`: always the full mesh (to compare). */
const LOD_ON =
  typeof location === 'undefined' || new URLSearchParams(location.search).get('lod') !== 'off';
const _inv = new pc.Mat4(),
  _view = new pc.Mat4(),
  _vp = new pc.Mat4(),
  _box = new pc.BoundingBox(),
  _frustum = new pc.Frustum(),
  _planes = Array.from({ length: 6 }, () => new pc.Plane());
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
  clipped = 0;
  push(i: number, k: number, outside = false): void {
    // Keep shadow-only poses in the same buffer past the visible
    // prefix. The visible set stays nearest first. All share pose rows.
    if (outside) {
      k = Infinity;
      this.clipped++;
    }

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
  private readonly middleOrder = new Order();
  private readonly farOrder = new Order();
  /** Visible bodies and rings. Triangle counts are per colour pass and per shadow pass. */
  readonly stats = {
    bodies: 0,
    clipped: 0,
    far: 0,
    middle: 0,
    shadows: 0,
    draws: 0,
    pre: 0,
    tris: 0,
    casters: 0,
  };
  /** Draw far-off zombies with their coarse mesh (`?lod=off`: never). */
  lod = LOD_ON;
  /** Debug: scales the switch distance (0: the far mesh at any distance, to look at it up close). */
  lodScale = 1;
  nearScale = 1;
  prepass = true;
  tight =
    typeof location === 'undefined' || new URLSearchParams(location.search).get('tight') !== '0';

  /** `shadowMesh`: the ring every zombie stands on, `shadowAlpha` its opacity. */
  constructor(
    private readonly shadowMesh: pc.Mesh,
    shadowAlpha: number,
  ) {
    const ent = new pc.Entity('horde-shadows');
    this.shadowDraw = new pc.MeshInstance(shadowMesh, makeUnlitInst(shadowAlpha, true));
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
      look.middle?.vb.destroy();
      look.far?.vb.destroy();
    }
    this.looks.clear();
    this.poseTex?.destroy();
    this.shadowVb?.destroy();
    this.count = 0;
  }

  private draws(mesh: pc.Mesh, shadow: pc.Mesh = mesh): Draws {
    // Shadow texels are centimetres wide. The articulated distance mesh
    // has the same joints, contact and outline but avoids projecting
    // eyelashes, teeth and clothing seams into every depth map.
    const attach = (geometry: pc.Mesh, layers: number[], material = hordeToonMat) => {
      const ent = new pc.Entity('horde');
      const mi = draw(geometry, material);
      ent.addComponent('render', {
        meshInstances: [mi],
        castShadows: false,
        receiveShadows: false,
        layers,
      });
      app.root.addChild(ent);
      return mi;
    };
    const colour = attach(mesh, mesh === shadow ? [WORLD, CAST] : [WORLD]);
    const D: Draws = {
      cap: 0,
      vb: null as unknown as pc.VertexBuffer,
      data: new Float32Array(0),
      colour,
      pre: mesh !== shadow ? attach(mesh, [WORLD], hordeSurface) : undefined,
      depth: mesh === shadow ? colour : attach(shadow, [CAST]),
      tris: trisOf(mesh),
      castTris: trisOf(shadow),
    };
    const runs = mesh !== shadow && walkerRuns.get(mesh);
    if (runs && runs.length > 1 && runs[0].tag === -1) {
      D.passes = runs.map(({ tag, ranges }) => {
        const draw = tag === -1 ? colour : attach(mesh, [WORLD], hordeFinishes.get(tag)!);
        const commands = draw.setMultiDraw(null, ranges.length / 2)!;
        commands.update(0);
        return { draw, ranges, commands };
      });
    }
    this.size(D, 16);
    return D;
  }

  add(it: HordeItem): void {
    if (it.hordeAt >= 0) return;
    let L = this.looks.get(it.mesh);
    if (!L) {
      const near = this.draws(it.mesh, it.far ?? it.mesh),
        middle = it.middle && it.far ? this.draws(it.middle, it.far) : null,
        far = it.far ? this.draws(it.far) : null;
      L = { list: [], near, middle, far };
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
    if (D.pre) {
      D.pre.setInstancing(D.vb);
      D.pre.instancingCount = 0;
    }
    if (D.passes) {
      for (const { draw, commands } of D.passes) {
        draw.setInstancing(D.vb);
        draw.visible = false;
        draw.instancingCount = 0;
        commands.update(0);
      }
    } else {
      D.colour.setInstancing(D.vb);
      D.colour.instancingCount = 0;
    }
    if (D.depth !== D.colour) D.depth.setInstancing(D.vb);
    D.depth.instancingCount = 0;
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
    for (const mat of hordeFinishes.values()) mat.setParameter('uPose', this.poseTex);
    hordeSurface.setParameter('uPose', this.poseTex);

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
      if (c.enabled && c.entity.enabled && c.priority >= 0 && c.layers.includes(WORLD)) return c;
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
      data[o + 23] = fitting(it.variation ?? 0, !!it.support);
      data[o + 24] = nm[6];
      data[o + 25] = nm[7];
      data[o + 26] = nm[8];
      data[o + 27] = it.condition ?? 0;
      pose.set(it.parts, row++ * POSE_FLOATS);
    }
    const visible = n - order.clipped;
    if (n) {
      D.vb.setData(data);
      if (visible) this.stats.draws += D.passes?.length ?? 1;
      this.stats.clipped += order.clipped;
      this.stats.tris += visible * D.tris;
      this.stats.casters += n * D.castTris;
    }
    if (D.pre) {
      D.pre.instancingCount = this.prepass ? visible : 0;
      if (visible && this.prepass) this.stats.pre++;
    }
    D.depth.instancingCount = n;
    show(D, visible);
    return row;
  }

  /**
   * Write out every zombie `cam` can see, for the frame about to be drawn. The view test is the engine's own
   * (Camera#updateFrustum, then the mesh's box under the root's transform against it), run a moment early.
   */
  flush(cam: pc.CameraComponent | null): void {
    const st = this.stats;
    st.bodies =
      st.clipped =
      st.far =
      st.middle =
      st.shadows =
      st.draws =
      st.pre =
      st.tris =
      st.casters =
        0;
    if (!cam) {
      for (const L of this.looks.values()) {
        for (const it of L.list) it.drawn = false;
        hide(L.near);
        if (L.middle) hide(L.middle);
        if (L.far) hide(L.far);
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
    const mirrors = mirrorVolumes.get(cam);
    // A reflected camera can see around the primary frustum. Preserve
    // its union with the original all-pose box whenever one is active.
    const tight = this.tight && !mirrors?.length;
    if (tight) for (let i = 0; i < 6; i++) _frustum.getPlane(i, _planes[i]);
    const visible = () =>
      _frustum.containsAabb(_box) || !!mirrors?.some((v) => v.containsAabb(_box));
    // Squared distances (m²) past which a zombie goes to its far mesh, and under which it comes back.
    const farD = (this.lodScale * LOD_PX) / Math.max(pixelAngle(), 1e-6),
      far2 = this.lod ? farD * farD : Infinity,
      back2 = far2 * LOD_BACK * LOD_BACK,
      middle2 = this.lod
        ? Math.max(2.36, farD * (MIDDLE_PX / LOD_PX)) ** 2 * this.nearScale ** 2
        : Infinity,
      close2 = middle2 * LOD_BACK * LOD_BACK;
    const shadow = this.shadowData,
      ringBox = this.shadowMesh.aabb;
    let row = 0,
      rings = 0;
    for (const L of this.looks.values()) {
      const list = L.list,
        box = list.length ? list[0].mesh.aabb : null,
        hasFar = !!L.far;
      const nearO = this.nearOrder,
        middleO = this.middleOrder,
        farO = this.farOrder;
      nearO.n = middleO.n = farO.n = nearO.clipped = middleO.clipped = 0;
      for (let i = 0; i < list.length; i++) {
        const it = list[i];
        if (!it.visible) {
          it.drawn = false;
          continue;
        }
        const sw = it.shadowNode.getWorldTransform();
        _box.setFromTransformedAabb(ringBox, sw);
        if (visible()) {
          const o = rings++ * INST_FLOATS;
          shadow.set(sw.data, o);
          shadow[o + 16] = SHADOW_TINT[0];
          shadow[o + 17] = SHADOW_TINT[1];
          shadow[o + 18] = SHADOW_TINT[2];
          shadow[o + 19] = 1;
        }
        const w = it.root.getWorldTransform();
        _box.setFromTransformedAabb(box!, w);
        if (!(it.drawn = visible())) continue;
        const d = w.data,
          dx = d[12] - cx,
          dy = d[13] - cy,
          dz = d[14] - cz,
          d2 = dx * dx + dy * dy + dz * dz;
        if (hasFar && (it.lod === 2 ? d2 > back2 : d2 > far2)) {
          it.lod = 2;
          farO.push(i, d2);
        } else if (L.middle && (it.lod === 0 ? d2 > middle2 : d2 > close2)) {
          it.lod = 1;
          middleO.push(i, d2, tight && !it.support && outsidePose(_planes, it.mesh, d, it.parts));
        } else {
          it.lod = 0;
          nearO.push(
            i,
            d2,
            !!L.middle && tight && !it.support && outsidePose(_planes, it.mesh, d, it.parts),
          );
        }
      }
      row = this.write(L.near, list, nearO, row);
      if (L.middle) {
        st.middle += middleO.n - middleO.clipped;
        row = this.write(L.middle, list, middleO, row);
      }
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
    st.bodies = row - st.clipped;
    st.shadows = rings;
  }

  /** For checks: a look's instance buffers (near and far mesh) and counts, and the pose rows. */
  peek(mesh: pc.Mesh): {
    data: Float32Array;
    n: number;
    display: pc.MeshInstance;
    pre?: pc.MeshInstance;
    caster: pc.MeshInstance;
    rank: Draws | null;
    farData: Float32Array | null;
    farN: number;
    pose: Float32Array;
    shadow: Float32Array;
  } | null {
    const L = this.looks.get(mesh);
    return L
      ? {
          data: L.near.data,
          n: L.near.colour.instancingCount,
          display: L.near.colour,
          pre: L.near.pre,
          caster: L.near.depth,
          rank: L.middle,
          farData: L.far?.data ?? null,
          farN: L.far?.colour.instancingCount ?? 0,
          pose: this.pose,
          shadow: this.shadowData,
        }
      : null;
  }
}
