import type { RideDef } from '../../shared/level';
import { RIDE, RIDE_ST } from '../../shared/quests';
import { clamp } from '../../shared/geom';
// Vertical datums from the server's seat line, in metres. The clearance
// below the roof must work for the same camera in both styles.
export const cabin = { suspension: 1.936, roof: 1.627, handrail: 0.66 } as const;
const tau = Math.PI * 2;
type Point = { x: number; y: number; z: number };

/** Progress on the wire is quantised to .01, equivalent to half a metre
 * at the rim. Let the motor run continuously between samples, slew within
 * a small error band, and accept jumps when joining or restarting. */
export class WheelClock {
  phase = 0;
  moving = false;
  constructor(private readonly ride: RideDef) {}
  sync(
    dt: number,
    active: boolean,
    past: boolean,
    holding: boolean,
    q: readonly number[] | null | undefined,
    rider?: Point,
  ) {
    const done = past || (active && q?.[0] === RIDE_ST.DONE);
    this.moving = active && !done && (q?.length === 2 ? q[0] === RIDE_ST.RUNNING : holding);
    if (!this.moving) {
      this.phase = done ? 1 : 0;
      return this.phase;
    }
    const sample = q?.[1];
    const predicted = this.phase + dt / RIDE.duration;
    if (sample === undefined) this.phase = predicted;
    else {
      // A sample represents a whole bin. Do not chase the rounding
      // sawtooth each half-second. Slew at most 8% between corrections.
      const delta = sample - predicted;
      const bias = clamp((delta - clamp(delta, -0.0056, 0.0056)) * 1.5, -0.0016, 0.0016);
      this.phase =
        Math.abs(sample - predicted) > 0.026
          ? sample
          : Math.min(sample + 0.0065, predicted + dt * bias);
    }
    if (rider) {
      // The existing pin position is eased in updateMe. Project it back
      // onto the circle so the basket and camera agree through the turn.
      const r = this.ride,
        dx = rider.x - r.cx,
        dz = rider.z - r.cz;
      const p = -dx * Math.sin(r.yaw) - dz * Math.cos(r.yaw),
        h = r.hubY - rider.y;
      const a = Math.atan2(p, h) / tau;
      const phase = a + Math.round(this.phase - a);
      if (Math.abs(this.phase - phase) < 0.025 && Math.abs(Math.hypot(p, h) - r.r) < 0.32)
        this.phase = phase;
    }
    return (this.phase = clamp(this.phase, 0, 1));
  }
}
