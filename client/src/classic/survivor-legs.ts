import { GraphNode, Quat, Vec3 } from 'playcanvas';

// Each leg has two equally long links from hip to ankle. The shoe sole is this far below the ankle.
export const LEG_LINK = 0.148;
export const SOLE = 0.054;
const STEP = 0.34;
const restLeg = new Vec3(0, -2 * LEG_LINK, 0);
const ankle = new Vec3(),
  knee = new Vec3(),
  axis = new Vec3(),
  bend = new Vec3(),
  target = new Vec3();
const rotation = new Quat();

export class SurvivorLegs {
  readonly shinL = new GraphNode();
  readonly shinR = new GraphNode();
  readonly shoeL = new GraphNode();
  readonly shoeR = new GraphNode();
  readonly hips = new Vec3();
  weight = 0;
  private phase = 0.25;
  private travelX = 0;
  private travelZ = 0;

  update(crouched: boolean, dx: number, dz: number, yaw: number, dt: number): void {
    const ease = 1 - Math.exp(-16 * dt);
    this.weight += ((crouched ? 1 : 0) - this.weight) * ease;
    if (this.weight < 0.001) this.weight = 0;
    const dist = Math.hypot(dx, dz);
    const speed = dist / Math.max(0.001, dt);
    const moving = crouched && speed > 0.04 && speed < 12;
    // Express the step in the body's space so backing up and strafing plant the correct foot.
    const stride = moving ? Math.min(1, speed / 0.5) / dist : 0;
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    this.travelX += ((c * dx - s * dz) * stride - this.travelX) * ease;
    this.travelZ += ((s * dx + c * dz) * stride - this.travelZ) * ease;
    if (moving) this.phase = (this.phase + dist / (2 * STEP)) % 1;
    const gait = Math.hypot(this.travelX, this.travelZ);
    const shift = Math.sin(this.phase * 2 * Math.PI) * gait;
    this.hips.set(-0.022 * shift, -0.17 - 0.012 * shift * shift, 0.052).mulScalar(this.weight);
  }

  pose(thigh: GraphNode, shin: GraphNode, shoe: GraphNode, side: number): void {
    const hip = thigh.getLocalPosition();
    const swing = thigh.getLocalRotation();
    swing.transformVector(restLeg, ankle).add(hip);
    if (!this.weight) {
      shin.setLocalPosition(knee.lerp(hip, ankle, 0.5));
      shin.setLocalRotation(swing);
      shoe.setLocalPosition(ankle);
      shoe.setLocalRotation(swing);
      return;
    }

    // One foot stays on the ground for half a cycle, travelling back by exactly the body's step.
    // The other swings ahead with a low arc. At rest the feet settle slightly wider and staggered.
    const phase = (this.phase + (side > 0 ? 0.5 : 0)) % 1;
    const pass = Math.max(0, 2 * phase - 1);
    const along = phase < 0.5 ? 0.5 - 2 * phase : pass * pass * (3 - 2 * pass) - 0.5;
    const lift = Math.sin(Math.PI * pass) ** 2 * 0.06 * Math.hypot(this.travelX, this.travelZ);
    target.set(
      hip.x + side * 0.035 + along * STEP * this.travelX,
      SOLE + lift,
      side * 0.032 + along * STEP * this.travelZ,
    );
    ankle.lerp(ankle, target, this.weight).sub(this.hips);

    // Solve the knee between hip and ankle, bending towards the toe and a little out to the side.
    axis.sub2(ankle, hip);
    const span = Math.min(axis.length(), 2 * LEG_LINK);
    axis.normalize();
    ankle.copy(hip).addScaled(axis, span);
    bend.set(side * 0.28, 0, -1);
    bend.addScaled(axis, -bend.dot(axis)).normalize();
    knee
      .lerp(hip, ankle, 0.5)
      .addScaled(bend, Math.sqrt(Math.max(0, LEG_LINK ** 2 - (span / 2) ** 2)));
    shoe.setLocalPosition(ankle);
    shoe.setLocalRotation(rotation.slerp(swing, Quat.IDENTITY, this.weight));
    thigh.setLocalRotation(rotation.setFromDirections(Vec3.DOWN, axis.sub2(knee, hip).normalize()));
    shin.setLocalPosition(knee);
    shin.setLocalRotation(
      rotation.setFromDirections(Vec3.DOWN, axis.sub2(ankle, knee).normalize()),
    );
  }
}
