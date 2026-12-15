// Grounded Studio object and live assembly use exactly the same builders.
// Only a control's moving part needs a fresh matrix during actuation.
import {
  type Placement,
  type Surface,
  type SurfaceBlueprint,
  spec,
  form,
  Construction,
  surfaceModel,
} from './surfaces';
import { type V } from '../realism/forge';
import { trs } from '../geo';
import type { PropType } from '../../../shared/level';

export type Pose = [x: number, y: number, z: number, rx?: number, ry?: number, rz?: number];
export interface Mechanism {
  complete: SurfaceBlueprint;
  fixed: SurfaceBlueprint;
  joint: SurfaceBlueprint;
  sample: (t: number) => Pose;
  seconds: number;
  sweep: number;
}
export function mechanism(
  id: string,
  type: PropType,
  size: V,
  detail: number,
  base: Surface,
  moving: Surface,
  sample: (t: number) => Pose,
  sweep: number,
  seconds = 0.391,
): Mechanism {
  const make = (name: string, shape: Surface, dims: V = size) =>
    spec(name, [type], {}, detail, form('body', [0, dims[1] * 0.5, 0], dims, shape));
  return {
    complete: make(id, (f) => {
      base(f);
      const g = new Construction(f.near, {});
      moving(g);
      const [x, y, z, rx = 0, ry = 0, rz = 0] = sample(0);
      f.put(g.g, [x, y, z], ry, rx, rz);
    }),
    fixed: make(id + '-base', base),
    joint: make(id + '-handle', moving, [2 * sweep, 2 * sweep, 2 * sweep]),
    sample,
    sweep,
    seconds,
  };
}
export function mount(a: Placement, m: Mechanism, paint: number, dx = 0, dz = 0) {
  const fixed = trs(a.x, a.y, a.z, 0, a.yaw, 0).mul(trs(dx, 0, dz));
  const at = (u: number) => fixed.clone().mul(trs(...m.sample(u)));
  a.stock.place(surfaceModel(m.fixed), fixed, paint);
  a.stock.place({ ...surfaceModel(m.joint), sweep: m.sweep }, at(0), paint, undefined, (set) => {
    a.link?.({ seconds: m.seconds, apply: (t) => set(at(t)) });
  });
}
