// One streamed mesh for the flight and the draped phases. Keep it in
// the scene pool when the wearer leaves or their character is disposed.
import * as pc from 'playcanvas';
import { app, device, meshEntity, toonMat } from '../gfx';
import { B } from './skeleton';
import { Bedsheet } from './bedsheet';
import type { Mate } from '../remotes';
const carried = new pc.Vec3(),
  inv = new pc.Mat4(),
  crown = new pc.Vec3(),
  left = new pc.Vec3(),
  right = new pc.Vec3();

export class Drapery {
  readonly ent: pc.Entity;
  private readonly fabric = new Bedsheet();
  private readonly mesh = new pc.Mesh(device);
  private x = 0;
  private z = 0;
  private attached = false;
  constructor() {
    this.fabric.fly(0, 0);
    this.mesh.clear(true, false, this.fabric.position.length / 3, this.fabric.pattern.ind.length);
    this.mesh.setIndices(this.fabric.pattern.ind);
    this.mesh.setColors32(this.fabric.pattern.col);
    this.stream();
    this.ent = meshEntity(this.mesh, toonMat, undefined, 'Hospital linen');
    this.ent.enabled = false;
    app.root.addChild(this.ent);
  }
  private stream() {
    this.mesh.setPositions(this.fabric.position);
    this.mesh.setNormals(this.fabric.normal);
    this.mesh.update(pc.PRIMITIVE_TRIANGLES);
  }
  reset() {
    this.ent.enabled = false;
    this.attached = false;
    this.fabric.reset();
  }
  toss(t: number, k: number, vx: number, vz: number) {
    this.ent.setLocalEulerAngles(
      9 * Math.cos(k * 4.7) - 19 * k,
      (Math.atan2(-vx, -vz) * 180) / Math.PI + 18 * Math.sin(k * 4.1),
      12 * Math.sin(9 * t + 0.4),
    );
    this.fabric.fly(t, k);
    this.stream();
  }
  wear(m: Mate, age: number, dt: number) {
    const c = m.chibi;
    this.ent.enabled = c.group.enabled;
    const transform = c.root.getLocalTransform(),
      joints = c.motion!.joints;
    transform.transformPoint(joints[B.head].getLocalPosition(), crown);
    transform.transformPoint(joints[B.handL].getLocalPosition(), left);
    transform.transformPoint(joints[B.handR].getLocalPosition(), right);
    const x = this.attached && dt > 0 ? (m.x - this.x) / dt : 0;
    const z = this.attached && dt > 0 ? (m.z - this.z) / dt : 0;
    const co = Math.cos(m.ry),
      s = Math.sin(m.ry);
    const item = m.carried;
    const raised = item && m.gun?.enabled;
    if (raised) {
      carried.set(...item.muzzle);
      item.ent.getWorldTransform().transformPoint(carried, carried);
      inv.copy(c.group.getWorldTransform()).invert().transformPoint(carried, carried);
    }
    this.fabric.drape(
      age,
      dt,
      crown,
      left,
      right,
      co * x - s * z,
      co * z + s * x,
      raised ? carried : undefined,
    );
    this.attached = true;
    this.x = m.x;
    this.z = m.z;
    this.stream();
    this.ent.setPositionAndRotation(c.group.getPosition(), c.group.getRotation());
  }
}
