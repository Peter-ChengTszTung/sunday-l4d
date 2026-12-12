// Hardware instances for substantial repeated props. The reference geometry
// belongs to this world, never to an individual placement. Visibility uses
// distance and the chapter fog cut, so it also works on dynamic debug maps.
import * as pc from 'playcanvas';
import { device, INST_FLOATS, INST_FORMAT, meshEntity, sceneryMat } from '../gfx';
import type { Geo } from '../geo';
import type { Ctx } from '../worldkit';

export interface Model {
  key: string;
  build: (near: boolean) => Geo;
  /** Maximum radius around the placement pivot including any overhang. */
  radius: number;
  /** Distance from the outer extent at which to reduce geometry. */
  detail: number;
}
interface Copy {
  row: Float32Array;
  x: number;
  y: number;
  z: number;
  level: number;
  visible?: () => boolean;
}
interface SetOfCopies {
  model: Model;
  list: Copy[];
}
interface Stream {
  mi: pc.MeshInstance;
  vb: pc.VertexBuffer;
  data: Float32Array;
  count: number;
}

export class Stock {
  private byKey = new Map<string, SetOfCopies>();
  private streams: { group: SetOfCopies; lod: Stream[] }[] = [];
  private lastX = -1e6;
  private lastY = -1e6;
  private lastZ = -1e6;
  /** Changing an optional visibility predicate does not require rebuilding
   * geometry. Reevaluate instance membership, even on a paused camera. */
  invalidate() {
    this.lastX = Infinity;
  }
  place(model: Model, m: pc.Mat4, paint = 0xffffff, visible?: () => boolean) {
    let group = this.byKey.get(model.key);
    if (!group) this.byKey.set(model.key, (group = { model, list: [] }));
    const row = new Float32Array(INST_FLOATS);
    row.set(m.data);
    row[16] = ((paint >> 16) & 255) / 255;
    row[17] = ((paint >> 8) & 255) / 255;
    row[18] = (paint & 255) / 255;
    row[19] = 1;
    group.list.push({ row, x: row[12], y: row[13], z: row[14], level: -2, visible });
  }
  load(ctx: Ctx) {
    for (const group of this.byKey.values()) {
      const lod: Stream[] = [];
      const count = group.list.length;
      for (let l = 0; l < (group.model.detail === Infinity ? 1 : 2); l++) {
        const geo = group.model.build(l === 0);
        const entity = ctx.add(
          meshEntity(ctx.mesh(geo), sceneryMat, undefined, group.model.key + '-' + l),
        );
        const mi = entity.render!.meshInstances[0];
        const vb = new pc.VertexBuffer(device, INST_FORMAT, count, { usage: pc.BUFFER_DYNAMIC });
        mi.setInstancing(vb);
        mi.instancingCount = 0;
        mi.visible = false;
        lod.push({ mi, vb, data: new Float32Array(count * INST_FLOATS), count: 0 });
      }
      this.streams.push({ group, lod });
    }
  }
  update(x: number, y: number, z: number, far: number) {
    if (Math.abs(x - this.lastX) + Math.abs(y - this.lastY) + Math.abs(z - this.lastZ) < 0.32)
      return;
    this.lastX = x;
    this.lastY = y;
    this.lastZ = z;
    for (const {
      group: { model, list },
      lod,
    } of this.streams) {
      const limit = (far + model.radius + 1) ** 2;
      let dirty = false;
      for (let i = 0; i < list.length; i++) {
        const p = list[i],
          d2 = (x - p.x) ** 2 + (y - p.y) ** 2 + (z - p.z) ** 2;
        // A short overlap in switching distance avoids a rapid LOD change
        // as the survivor rocks about a threshold during an idle animation.
        const detail = model.radius + model.detail + (p.level === 0 ? 1 : 0);
        const to = d2 > limit || (p.visible && !p.visible()) ? -1 : d2 < detail * detail ? 0 : 1;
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
          s.data.set(p.row, s.count++ * INST_FLOATS);
        }
      for (const s of lod) {
        if (s.count) s.vb.setData(s.data);
        s.mi.instancingCount = s.count;
        s.mi.visible = s.count > 0;
      }
    }
  }
  dispose() {
    for (const { lod } of this.streams)
      for (const s of lod) {
        s.mi.setInstancing(null);
        s.vb.destroy();
      }
    this.streams.length = 0;
    this.byKey.clear();
  }
}
