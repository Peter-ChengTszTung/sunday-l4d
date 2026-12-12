// A target in reach constrains a walker's upper body. This solver lives
// entirely in the rig, downstream of movement and interpolation. It bends
// from the hips before posing the shoulders. Feet, roots and hit volumes
// are deliberately independent of the result.
import { Mat4, Vec3, Quat, type GraphNode } from 'playcanvas';
import { ease } from './forge';
const local = new Mat4(),
  away = new Quat(),
  tilt = new Quat(),
  axis = new Vec3(),
  eye = new Vec3();
const { atan2, asin, max, min, hypot, sqrt, abs } = Math;

export class Jostle {
  private root?: GraphNode;
  private target = new Vec3();
  private distance = 0;
  private nx = 0;
  private nz = 0;
  private reach = 0;
  private strength = 0;

  reset() {
    this.root = undefined;
    this.strength = 0;
  }

  // Consider the same nearby survivors in either a first-person or an
  // observer's view. Prefer a survivor at the same height.
  begin(root: GraphNode) {
    this.root = root;
    this.distance = Infinity;
  }
  consider(x: number, y: number, z: number) {
    const p = this.root!.getPosition();
    const a = x - p.x,
      b = z - p.z,
      h = y - p.y;
    if (h < 0.51 || h > 1.94 || a * a + b * b > 1.23) return;
    const score = a * a + b * b + 0.38 * (h - 1.214) ** 2;
    if (score < this.distance) {
      this.distance = score;
      this.target.set(x, y, z);
    }
  }
  private bend(spine: GraphNode, neck: GraphNode, head: GraphNode, amount: number) {
    // A single rotation about the spine pivot keeps both joint lengths.
    away.setFromAxisAngle(axis.set(-this.nz, 0, this.nx), (amount * 180) / Math.PI);
    const origin = spine.getLocalPosition();
    for (const node of [neck, head]) {
      axis.sub2(node.getLocalPosition(), origin);
      away.transformVector(axis, axis);
      node.setLocalPosition(axis.add(origin));
    }
    spine.setLocalRotation(tilt.mul2(away, spine.getLocalRotation()));
    neck.setLocalRotation(tilt.mul2(away, neck.getLocalRotation()));
  }
  settle(spine: GraphNode, neck: GraphNode, head: GraphNode) {
    this.strength = 0;
    if (!this.root || this.distance === Infinity) return;
    local.copy(this.root.getWorldTransform()).invert().transformPoint(this.target, eye);
    const origin = spine.getLocalPosition(),
      h = head.getLocalPosition();
    const dx = eye.x - origin.x,
      dz = eye.z - origin.z;
    const d = hypot(dx, dz);
    const strength = ease((1.032 - d) / 0.217) * ease((0.52 - abs(eye.y - h.y)) / 0.235);
    if (strength <= 0) return;
    this.strength = strength;
    this.nx = d > 0.001 ? dx / d : 0;
    this.nz = d > 0.001 ? dz / d : -1;
    this.reach = d;
    const forward = (h.x - origin.x) * this.nx + (h.z - origin.z) * this.nz;
    const height = h.y - origin.y;
    const span = hypot(forward, height);
    if (span < 0.1 || height < 0.12) return;
    // The target's face and raised shoulders take up part of the reach.
    // The rounded limit gives a soft derivative at first contact.
    const limit = d - 0.366;
    const overlap = forward - limit;
    const back = 0.5 * (overlap + sqrt(overlap * overlap + 0.00023));
    const angle = atan2(forward, height) - asin(max(-0.79, min(0.99, (forward - back) / span)));
    if (angle > 0.0005) this.bend(spine, neck, head, min(1.05, angle) * strength);
  }

  guide(wrist: Vec3, origin: Vec3, s: number) {
    if (!this.strength) return;
    const dx = wrist.x - origin.x,
      dz = wrist.z - origin.z;
    const toward = dx * this.nx + dz * this.nz;
    const across = dz * this.nx - dx * this.nz;
    const intrusion = toward - (this.reach - 0.169);
    if (intrusion <= 0) return;
    const touch = this.strength * ease((0.436 - abs(across)) / 0.236);
    // Elbows keep travelling as a grasp closes on the near shoulder.
    // Keep the off-side arm free to sweep past the outside.
    const deflect = s * max(0, 0.232 - abs(across)) * ease(intrusion / 0.19);
    wrist.x -= touch * (this.nx * intrusion + this.nz * deflect);
    wrist.z -= touch * (this.nz * intrusion - this.nx * deflect);
  }
}
