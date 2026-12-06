// The level viewer's 3D markers, in the game's line style (thin unlit beams): the selected quest step (the edges
// of its area as a box one room tall, a tall pole at its waypoint) and the outline of the last picked tile.
import * as pc from 'playcanvas';
import type { Level, Step } from '../../shared/level';
import { STOREY, TILE } from '../../shared/constants';
import { app, device, meshEntity, makeUnlit, drawAs, DRAW } from '../src/gfx';
import { box, make, merge, trs, toMesh, type Geo } from '../src/geo';
import { tileCorners } from './level-pick';

const YELLOW = 0xffd43b,
  WHITE = 0xffffff;
const cube = box();
/** A square bar from a to b, `w` thick. */
function beam(a: number[], b: number[], w: number, color: number): Geo {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    dz = b[2] - a[2],
    len = Math.hypot(dx, dy, dz),
    // The unit cube's z axis laid along the bar.
    yaw = Math.atan2(dx, dz),
    pitch = -Math.atan2(dy, Math.hypot(dx, dz));
  const m = new pc.Mat4().setTRS(
    new pc.Vec3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2),
    new pc.Quat()
      .setFromEulerAngles(0, (yaw * 180) / Math.PI, 0)
      .mul(new pc.Quat().setFromEulerAngles((pitch * 180) / Math.PI, 0, 0)),
    new pc.Vec3(w, w, len + w),
  );
  return make(cube, color, m);
}

export class Marks {
  // Unfogged, so a marker shows from across the map; it is still hidden behind walls.
  private mat = drawAs(DRAW.MARK, makeUnlit({ fog: false }));
  private step: pc.Entity | null = null;
  private tile: pc.Entity | null = null;

  private show(list: Geo[]): pc.Entity {
    const e = meshEntity(toMesh(device, merge(list), false), this.mat);
    app.root.addChild(e);
    return e;
  }
  /** Mark a step: its area's edges (if it has one) and a pole at its waypoint. Null clears. */
  setStep(L: Level | null, s: Step | null): void {
    this.step?.destroy(); // (its mesh is unpinned: freed with its mesh instance)
    this.step = null;
    if (!L || !s) return;
    const list: Geo[] = [];
    if (s.area) {
      const r = s.area,
        x0 = r.x0 * TILE,
        z0 = r.z0 * TILE,
        x1 = (r.x1 + 1) * TILE,
        z1 = (r.z1 + 1) * TILE,
        y0 = (r.lv ?? 0) * STOREY + 0.08,
        y1 = y0 + 2.6,
        c = [
          [x0, z0],
          [x1, z0],
          [x1, z1],
          [x0, z1],
        ];
      for (let i = 0; i < 4; i++) {
        const [ax, az] = c[i],
          [bx, bz] = c[(i + 1) % 4];
        list.push(beam([ax, y0, az], [bx, y0, bz], 0.1, YELLOW));
        list.push(beam([ax, y1, az], [bx, y1, bz], 0.05, YELLOW));
        list.push(beam([ax, y0, az], [ax, y1, az], 0.05, YELLOW));
      }
    }
    const y = s.at.y ?? 0;
    list.push(beam([s.at.x, y, s.at.z], [s.at.x, y + 12, s.at.z], 0.07, YELLOW));
    list.push(make(cube, YELLOW, trs(s.at.x, y + 0.06, s.at.z, 0, Math.PI / 4, 0, 0.5, 0.05, 0.5)));
    this.step = this.show(list);
  }

  /** Outline tile `n` (a node of L); -1 clears. */
  setTile(L: Level | null, n: number): void {
    this.tile?.destroy();
    this.tile = null;
    if (!L || n < 0) return;
    const c = tileCorners(L, n),
      list: Geo[] = [];
    for (let i = 0; i < 4; i++) list.push(beam(c[i], c[(i + 1) % 4], 0.06, WHITE));
    this.tile = this.show(list);
  }

  dispose(): void {
    this.setStep(null, null);
    this.setTile(null, -1);
  }
}
