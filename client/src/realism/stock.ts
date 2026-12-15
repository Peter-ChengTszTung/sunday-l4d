// Hardware instances for substantial repeated props. The reference geometry
// belongs to this world, never to an individual placement. Visibility uses
// actual near/far mesh extents, the same PVS as the architecture, a fog
// cut and a per-camera frustum check on each surviving hardware stream.
import { stockBounds } from './stock-bounds';
import type { Probe } from './contact';
import { mirrorVolumes } from './reflection';
import { LookAhead, type PendingMesh } from './look-ahead';
import { Sight } from './sight';
import * as pc from 'playcanvas';
import {
  device,
  INST_FLOATS,
  INST_FORMAT,
  meshEntity,
  warmEffect,
  sceneryMat,
  scenerySurface,
  foliageMat,
  oceanMat,
} from '../gfx';
import type { Geo } from '../geo';
import type { Ctx } from '../worldkit';
import type { WorldCull } from '../cull';
import { STOREY } from '../../../shared/constants';

export interface Model {
  key: string;
  foliage?: boolean;
  /** Aquatic model with conservative local-space travel extents. */
  current?: readonly [number, number, number];
  /** Radius around a moving joint, including its entire swept arc. */
  sweep?: number;
  /** Short ground cover retracts into the terrain before this limit. */
  range?: number;
  build: (near: boolean) => Geo;
  /** Maximum radius around the placement pivot including any overhang. */
  radius: number;
  /** Distance from the outer extent at which to reduce geometry. */
  detail: number;
}
interface Copy {
  row: Float32Array;
  bounds: pc.BoundingBox;
  region: number;
  x: number;
  y: number;
  z: number;
  level: number;
  visible?: () => boolean;
}
interface SetOfCopies {
  model: Model;
  list: Copy[];
  changed?: boolean;
}
interface Stream extends PendingMesh {
  passes: pc.MeshInstance[];
  open(): pc.MeshInstance;
  vb?: pc.VertexBuffer;
  data?: Float32Array;
  count: number;
  bounds: pc.BoundingBox;
  tris: number;
}

export class Stock {
  /** Offline catalogue generation and complete stand-in renderer audits. */
  static measure?: (key: string, box: pc.BoundingBox, triangles: number) => void;
  static eager = false;
  private readonly cancelWarmup: (() => void)[] = [];
  private byKey = new Map<string, SetOfCopies>();
  private streams: { group: SetOfCopies; lod: Stream[] }[] = [];
  private lastSet?: Uint8Array;
  private optimized = new URLSearchParams(location.search).get('stock') !== '0';
  private streaming = new URLSearchParams(location.search).get('stream') !== '0';
  private opened = 0;
  private variants = 0;
  private grass = new URLSearchParams(location.search).get('grass');
  private clip = new URLSearchParams(location.search).get('frustum') !== '0';
  private readonly next =
    this.streaming &&
    typeof requestIdleCallback === 'function' &&
    new URLSearchParams(location.search).get('ahead') !== '0'
      ? new LookAhead(this.streams, this.grass)
      : undefined;
  private generation = { ms: 0, peak: 0, count: 0 };
  private sight = new Sight();
  private reflected = false;
  private sunlight = device.scope.resolve('uSunDir');
  private lastX = -1e6;
  private lastY = -1e6;
  private lastZ = -1e6;
  /** Changing an optional visibility predicate does not require rebuilding
   * geometry. Reevaluate instance membership, even on a paused camera. */
  invalidate() {
    this.lastX = Infinity;
  }
  place(
    model: Model,
    m: pc.Mat4,
    paint = 0xffffff,
    visible?: () => boolean,
    attach?: (set: (pose: pc.Mat4) => void) => void,
  ) {
    let group = this.byKey.get(model.key);
    if (!group) this.byKey.set(model.key, (group = { model, list: [] }));
    const row = paintRow(paint);
    row.set(m.data);
    if (attach) {
      if (!model.sweep) throw Error('Missing swept extent for ' + model.key);
      const stream = group;
      attach((pose) => {
        row.set(pose.data);
        stream.changed = true;
        this.invalidate();
      });
    }
    group.list.push({
      row,
      bounds: new pc.BoundingBox(),
      region: -1,
      x: row[12],
      y: row[13],
      z: row[14],
      level: -2,
      visible,
    });
  }
  load(ctx: Ctx, cull: WorldCull) {
    // Keep the visibility table small by grouping copies that share a
    // 4 m square on one storey. Use the union of both LODs. Quantize
    // outwards for a generous guard against round-off and small overhangs.
    const bins = new Map<string, { bounds: Float32Array; index: number }>();
    const m = new pc.Mat4();
    const size = new pc.BoundingBox();
    const shaders = new Set<pc.ShaderMaterial>();
    for (const group of this.byKey.values()) {
      // Streamed meshes join the layer after loading. Register only the
      // programs used by the current chapter, without forcing geometry.
      const { model } = group;
      const material = model.foliage ? foliageMat : model.current ? oceanMat : sceneryMat;
      if (!shaders.has(material)) {
        shaders.add(material);
        this.cancelWarmup.push(warmEffect(material));
      }
      const lod: Stream[] = [];
      // Bake and audit against the actual meshes. At runtime a known
      // model can join the same visibility grid with zero geometry.
      const cached =
        this.streaming && !Stock.eager && !Stock.measure ? stockBounds[group.model.key] : undefined;
      if (cached) {
        size.center.set(cached[0], cached[1], cached[2]);
        size.halfExtents.set(cached[3], cached[4], cached[5]);
      }
      for (let l = 0; l < (group.model.detail === Infinity ? 1 : 2); l++) {
        let shape: pc.Mesh | undefined;
        const stream: Stream = {
          passes: [],
          count: 0,
          bounds: new pc.BoundingBox(),
          tris: 0,
          built: false,
          build: () => {
            if (shape) return { bytes: 0, ms: 0 };
            const t = performance.now();
            const geo = model.build(l === 0);
            shape = ctx.mesh(geo);
            stream.built = true;
            stream.tris = geo.idx.length / 3;
            const elapsed = performance.now() - t;
            this.generation.ms += elapsed;
            this.generation.peak = Math.max(this.generation.peak, elapsed);
            this.generation.count++;
            return {
              bytes: shape.vertexBuffer.numBytes + shape.indexBuffer[0].numBytes,
              ms: elapsed,
            };
          },
          open: () => {
            if (stream.passes.length) return stream.passes[0];
            if (!shape) stream.build();
            else this.next?.take(stream);
            const mesh = shape!;
            const entity = ctx.add(meshEntity(mesh, material, undefined, model.key + '-' + l));
            const main = entity.render!.meshInstances[0];
            stream.passes.push(main);
            // Reuse the exact packed transforms, swept bounds and LOD.
            // Leave cutouts and moving water to their own shaders. Only
            // the main entity belongs to the shadow caster layer.
            if (main.material === sceneryMat) {
              const depth = ctx.add(
                meshEntity(mesh, scenerySurface, undefined, entity.name + '-depth'),
              );
              stream.passes.push(depth.render!.meshInstances[0]);
            }
            for (const mi of stream.passes) {
              mi.setInstancing(true, this.optimized);
              mi.visible = false;
            }
            this.opened++;
            return main;
          },
        };
        if (!cached) {
          const mesh = stream.open().mesh!;
          if (l === 0) size.copy(mesh.aabb);
          else size.add(mesh.aabb);
        }
        this.variants++;
        lod.push(stream);
      }
      Stock.measure?.(
        group.model.key,
        size,
        lod.reduce((sum, s) => sum + s.tris, 0),
      );
      if (group.model.sweep) {
        const r = group.model.sweep;
        size.center.set(0, 0, 0);
        size.halfExtents.set(r, r, r);
      }
      if (group.model.current) {
        const [x, y, z] = group.model.current;
        size.halfExtents.add(new pc.Vec3(x, y, z));
      }
      for (const p of group.list) {
        m.data.set(p.row.subarray(0, 16));
        p.bounds.setFromTransformedAabb(size, m);
        if (group.model.foliage) {
          // Keep the maximum lateral deflection and tip movement in PVS.
          const extent = p.bounds.halfExtents;
          extent.x += 0.21;
          extent.y += 0.027;
          extent.z += 0.19;
        }
        const key =
          Math.floor(p.x / 4) + ',' + Math.floor(p.z / 4) + ',' + Math.floor((p.y + 0.01) / STOREY);
        let bin = bins.get(key);
        if (!bin) {
          const bounds = Float32Array.of(
            Infinity,
            Infinity,
            Infinity,
            -Infinity,
            -Infinity,
            -Infinity,
          );
          bins.set(key, (bin = { bounds, index: cull.watch(bounds) }));
        }
        const b = bin.bounds,
          min = p.bounds.getMin(),
          max = p.bounds.getMax();
        b[0] = Math.min(b[0], Math.floor(min.x * 8 - 0.5) / 8);
        b[1] = Math.min(b[1], Math.floor(min.y * 64 + 0.001) / 64);
        b[2] = Math.min(b[2], Math.floor(min.z * 8 - 0.5) / 8);
        b[3] = Math.max(b[3], Math.ceil(max.x * 8 + 0.5) / 8);
        b[4] = Math.max(b[4], Math.ceil(max.y * 64 - 0.001) / 64);
        b[5] = Math.max(b[5], Math.ceil(max.z * 8 + 0.5) / 8);
        p.region = bin.index;
      }
      this.streams.push({ group, lod });
    }
  }
  update(x: number, y: number, z: number, far: number, regions?: Uint8Array, view?: pc.Entity) {
    if (view) this.next?.move(x, y, z, regions);
    const switched = this.sight.set(
      this.optimized && this.clip ? view : undefined,
      this.sunlight.getValue(),
    );
    // A reflection also draws from the instanced stream. Update it during
    // a head turn even when the player is below the normal movement threshold.
    const mirrors = view?.camera ? mirrorVolumes.get(view.camera) : undefined;
    const reflecting = !!mirrors?.length;
    if (
      !reflecting &&
      !this.reflected &&
      !switched &&
      this.lastSet === regions &&
      Math.abs(x - this.lastX) + Math.abs(y - this.lastY) + Math.abs(z - this.lastZ) < 0.32
    )
      return;
    this.reflected = reflecting;
    this.lastSet = regions;
    this.lastX = x;
    this.lastY = y;
    this.lastZ = z;
    for (const { group, lod } of this.streams) {
      const { model, list } = group;
      const limit = (Math.min(far, model.range ?? Infinity) + model.radius + 1) ** 2;
      let dirty = group.changed === true;
      if (dirty) group.changed = false;
      for (let i = 0; i < list.length; i++) {
        const p = list[i],
          d2 = (x - p.x) ** 2 + (y - p.y) ** 2 + (z - p.z) ** 2;
        // A short overlap in switching distance avoids a rapid LOD change
        // as the survivor rocks about a threshold during an idle animation.
        const detail = model.radius + model.detail + (p.level === 0 ? 1 : 0);
        // Retain near off-screen casters beside doorways. The light camera
        // and game camera independently frustum-test the final stream box.
        const concealed =
          this.optimized && regions && !regions[p.region] && d2 > (model.radius + 6) ** 2;
        const to =
          (model.range && this.grass === '0') ||
          d2 > limit ||
          concealed ||
          (p.visible && !p.visible()) ||
          (this.sight.outside(p.bounds, x, y, z, d2) &&
            !mirrors?.some((v) => v.containsAabb(p.bounds)))
            ? -1
            : (this.grass !== 'low' || !model.range) && d2 < detail * detail
              ? 0
              : 1;
        if (to !== p.level) {
          p.level = to;
          dirty = true;
        }
      }
      if (!dirty) continue;
      for (const stream of lod) stream.count = 0;
      for (const p of list)
        if (p.level >= 0) {
          const s = lod[p.level];
          if (s.count) s.bounds.add(p.bounds);
          else s.bounds.copy(p.bounds);
          if (!s.data) {
            s.vb = new pc.VertexBuffer(device, INST_FORMAT, list.length, {
              usage: pc.BUFFER_DYNAMIC,
            });
            s.open();
            for (const mi of s.passes) mi.setInstancing(s.vb, this.optimized);
            // The default backing store is an ArrayBuffer until setData is called.
            s.data = new Float32Array(s.vb.lock() as ArrayBuffer);
          }
          s.data.set(p.row, s.count++ * INST_FLOATS);
        }
      for (const s of lod) {
        if (s.count) {
          // The first unlock initializes the whole store. On subsequent
          // frames only the packed visible prefix needs to cross the bus.
          s.vb!.unlock(0, s.count * INST_FLOATS * Float32Array.BYTES_PER_ELEMENT);
        }
        for (const mi of s.passes) {
          if (s.count && this.optimized) mi.setCustomAabb(s.bounds);
          mi.instancingCount = s.count;
          mi.visible = s.count > 0;
        }
      }
    }
  }
  // Inspect stationary copies in their original model space. Use high
  // detail irrespective of the active camera's LOD and PVS.
  probe(query: Probe) {
    for (const { group, lod } of this.streams) {
      const { model, list } = group;
      if (model.foliage || model.sweep || model.current) continue;
      for (const copy of list) {
        if (!query.box(copy.bounds) || (copy.visible && !copy.visible())) continue;
        query.range(lod[0].open().mesh!, 0, lod[0].tris * 3, copy.row);
      }
    }
  }
  /** Samples in check-cull use the same packed transforms the GPU sees. */
  *debugHidden() {
    if (!this.optimized || !this.lastSet) return;
    for (const { group, lod } of this.streams)
      for (const p of group.list) {
        if (p.level >= 0 || this.lastSet[p.region]) continue;
        for (const s of lod) yield { mesh: s.open().mesh!, row: p.row, key: group.model.key };
      }
  }
  stats() {
    let total = 0,
      near = 0,
      far = 0,
      draws = 0,
      tris = 0;
    for (const { group, lod } of this.streams) {
      total += group.list.length;
      near += lod[0].count;
      far += lod[1]?.count ?? 0;
      for (const s of lod)
        if (s.count) {
          draws++;
          tris += s.count * s.tris;
        }
    }
    return {
      total,
      near,
      far,
      draws,
      tris,
      regions: this.lastSet?.length ?? 0,
      generation: this.generation,
      lookAhead: this.next?.stats,
      preparing: this.next?.scheduled,
      built: this.opened,
      variants: this.variants,
    };
  }
  dispose() {
    for (const cancel of this.cancelWarmup) cancel();
    this.cancelWarmup.length = 0;
    this.next?.dispose();
    this.lastSet = undefined;
    for (const { lod } of this.streams)
      for (const s of lod) {
        for (const mi of s.passes) mi.setInstancing(null);
        s.vb?.destroy();
      }
    this.opened = this.variants = 0;
    this.streams.length = 0;
    this.byKey.clear();
  }
}

function paintRow(paint: number) {
  const row = new Float32Array(INST_FLOATS);
  row[16] = ((paint >> 16) & 255) / 255;
  row[17] = ((paint >> 8) & 255) / 255;
  row[18] = (paint & 255) / 255;
  row[19] = 1;

  return row;
}

/** A movable rigid part sharing the paint, label atlas and shadow path
 * of the parked fleet. Its engine node still drives automatic bounds.
 * Re-upload its 80 byte uniform row only when its parent or pose moves. */
export function display(
  ctx: Pick<Ctx, 'mesh'>,
  parent: pc.Entity,
  g: Geo,
  paint: number,
  key: string,
) {
  const node = meshEntity(ctx.mesh(g), sceneryMat, undefined, key);
  parent.addChild(node);
  const mi = node.render!.meshInstances[0];
  const row = paintRow(paint);
  const vb = new pc.VertexBuffer(device, INST_FORMAT, 1, { usage: pc.BUFFER_DYNAMIC });
  mi.setInstancing(vb, true);
  return {
    node,
    sync() {
      row.set(node.getWorldTransform().data);
      // A moving carriage keeps the branding and wear of its first
      // position. Pack the two origin hashes into the spare float once.
      if (row[19] > 0) {
        const lot = (x: number) => Math.floor((x - Math.floor(x)) * 4096);
        row[19] = -1 - lot(row[12] * 0.2381) * 4096 - lot(row[14] * 0.7761);
      }
      vb.setData(row);
    },
    dispose() {
      mi.setInstancing(null);
      vb.destroy();
    },
  };
}
