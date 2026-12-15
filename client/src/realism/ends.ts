// A short damped pendulum for the free ends of the cut. Solve in the
// actor's turning frame, ignoring root translation and server corrections.
// A single extra joint follows the guide. Scalp vertices stay on the head.
import { Vec3, Quat, type GraphNode } from 'playcanvas';
const tip = new Vec3(0, -0.012, 0.063),
  axis = new Vec3(0, -0.109, 0.063).normalize();
const point = new Vec3(),
  offset = new Vec3(),
  centre = new Vec3(),
  delta = new Quat();
const { min, max, cos, sin, exp } = Math;
export class Ends {
  private readonly guide = new Vec3();
  private readonly spring = new Vec3();
  private readonly velocity = new Vec3();
  private valid = false;
  private co = 1;
  private si = 0;

  reset() {
    this.valid = false;
    this.co = 1;
    this.si = 0;
  }
  facing(c: number, s: number) {
    this.co = c;
    this.si = s;
  }

  pose(head: GraphNode, ends: GraphNode, dt: number) {
    const { co, si, guide, spring, velocity } = this;
    const mat = head.getLocalTransform();
    mat.transformPoint(tip, point);
    point.set(co * point.x + si * point.z, point.y, co * point.z - si * point.x);
    if (!this.valid || dt > 0.127 || point.distance(guide) > 0.24) {
      this.valid = true;
      spring.copy(point);
      velocity.set(0, 0, 0);
    } else if (dt > 0) {
      // Closed form of an underdamped spring at the midpoint of the
      // moving interval. No catch-up impulses after a tab resumes.
      centre.lerp(guide, point, 0.5);
      offset.sub2(spring, centre);
      const decay = exp(-20 * dt);
      const sine = sin(25 * dt) / 25,
        cosine = cos(25 * dt);
      spring
        .copy(centre)
        .addScaled(offset, decay * (cosine + 20 * sine))
        .addScaled(velocity, decay * sine);
      velocity.mulScalar(decay * (cosine - 20 * sine)).addScaled(offset, -1025 * decay * sine);
    }
    guide.copy(point);
    offset.sub2(spring, point);
    const size = offset.length();
    const cap = 1 / max(1, size / 0.032);
    offset.set(
      (co * offset.x - si * offset.z) * cap,
      min(0.008, max(-0.008, offset.y * 0.32)),
      (co * offset.z + si * offset.x) * cap,
    );
    const q = head.getLocalRotation();
    delta.copy(q).invert().transformVector(offset, offset);
    // Pivot at the crown attachment and limit travel into the neck.
    offset.z = max(-0.013, offset.z);
    const deflect = offset
      .mulScalar(1 / 0.126)
      .add(axis)
      .normalize();
    delta.setFromDirections(axis, deflect);
    const scale = head.getLocalScale();
    ends.setLocalScale(scale);
    ends.setLocalRotation(delta.mul2(q, delta));
    mat.transformPoint(centre.set(0, 0.097, 0), centre);
    delta.transformVector(offset.set(0, 0.097 * scale.y, 0), offset);
    ends.setLocalPosition(centre.sub(offset));
  }
}
