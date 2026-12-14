// Held cargo uses the same mesh as the dropped pickup. The first-person
// channel and the remote wrist both follow the moving object's frame.
import * as pc from 'playcanvas';
import { renderer, device, meshEntity, VM, WORLD, toonMat, toonVM } from '../gfx';
import { pickupGeo } from '../pickups';
import { quatXYZ, quatYXZ, toMesh } from '../geo';
import { ease, clamp } from './forge';
import type { Wrist } from './care';
import { SHOULDER } from './skeleton';
import { comfort } from './comfort';

import type { Load } from '../mission-items';
export type { Load };
renderer.onRetire(() => {
  for (const mesh of assets.values()) mesh.destroy();
  assets.clear();
});
const assets = new Map<Load, pc.Mesh>();
export function cargoMesh(key: Load) {
  let m = assets.get(key);
  if (!m) assets.set(key, (m = toMesh(device, pickupGeo(key))));
  return m;
}
const r = new pc.Quat(),
  q = new pc.Quat(),
  v = new pc.Vec3();
export class Portage {
  readonly node: pc.Entity;
  readonly hand: Wrist = { grip: 'brace', p: new pc.Vec3(), q: new pc.Quat() };
  private lift = 0;
  constructor(
    parent: pc.Entity,
    readonly key: Load,
    local = false,
  ) {
    this.node = meshEntity(
      cargoMesh(key),
      local ? toonVM : toonMat,
      local ? VM : WORLD,
      'load-' + key,
    );
    parent.addChild(this.node);
  }
  private rise(dt: number) {
    this.lift = clamp(this.lift + dt * 3.35);
    return 1 - ease(this.lift);
  }
  shoulder(spine: pc.GraphNode, dt: number) {
    const pin = this.key === 'coupling',
      lowering = this.rise(dt);
    // The wide load rides on the outer deltoid. A pin sits inboard
    // against the bag strap, with enough room for the face to turn.
    spine
      .getLocalTransform()
      .transformPoint(
        v.set(
          pin ? -0.207 : -0.291,
          SHOULDER + (pin ? 0.107 : 0.183) - 0.295 * lowering,
          -0.057 - 0.171 * lowering,
        ),
        v,
      );
    this.node.setLocalPosition(v);
    const scale = pin ? 0.942 : 0.858;
    this.node.setLocalScale(scale, scale, scale);
    q.copy(spine.getLocalRotation()).mul(quatYXZ(-1.485 + 0.211 * lowering, 0.073, 0.013, r));
    if (!pin) q.mul(r.setFromAxisAngle(pc.Vec3.UP, 180));
    this.node.setLocalRotation(q);
    this.node
      .getLocalTransform()
      .transformPoint(
        v.set(pin ? 0.023 : -0.035, pin ? 0.187 : 0.282, pin ? -0.091 : 0.117),
        this.hand.p,
      );
    this.hand.q.copy(spine.getLocalRotation()).mul(quatXYZ(3.002, -2.94, 0.084, r));
  }
  first(dt: number, clock: number, width: number, bobX: number, bobY: number, drop: number) {
    const pin = this.key === 'coupling',
      lowering = this.rise(dt);
    const k = comfort.motion,
      wind = 0.004 * Math.sin(clock * 1.438) * k;
    const m = pin ? 0.889 : 0.777;
    const dip = 0.174 * lowering + 0.043 * drop;
    const edge = (width - 1.778) * 0.205;
    this.node.setLocalPosition(
      (pin ? -0.354 : -0.441) - edge + bobX * 0.56 - 0.096 * lowering,
      (pin ? -0.104 : -0.061) + bobY * 0.58 - dip + wind,
      pin ? -0.27 : -0.269,
    );
    this.node.setLocalScale(m, m, m);
    this.node.setLocalRotation(
      quatYXZ(
        (pin ? -1.193 : -1.599) + 0.231 * lowering + wind,
        -0.164 + 0.017 * Math.sin(clock * 1.66) * k,
        0.154,
        q,
      ),
    );
    this.node
      .getLocalTransform()
      .transformPoint(
        v.set(pin ? 0.104 : 0.221, pin ? 0.116 : 0.176, pin ? -0.082 : -0.121),
        this.hand.p,
      );
    this.hand.q.copy(quatXYZ(2.202, 1.089, -0.117, q));
    this.hand.grip = pin ? 'cradle' : 'brace';
  }
}
