import { Vec3, type Quat } from 'playcanvas';
import { quatXYZ } from '../geo';
import type { Grip } from './hands';
import type { Gun } from './gear';
import { clamp, ease } from './forge';
const { sin, PI } = Math;
/** The hands can sample this curve too so contact is preserved. */
export const offsetSlide = (u: number) => 0.089 * sin(PI * clamp((u - 0.16) / 0.71)) ** 2;
export const feed = (u: number) => ease((u - 0.13) / 0.19) * (1 - ease((u - 0.47) / 0.22));
export const GUN_Z = -0.295;
const w = new Vec3();
/** Returns a wrist target in the attachment frame. Used by both cameras.
 * The character solver may shorten the reach to respect limb length. */
export function grasp(
  gun: Pick<Gun, 'id' | 'support' | 'slide'>,
  s: number,
  position: Vec3,
  rotation: Quat,
  mount: boolean,
  upright: boolean,
  thrown: boolean,
  empty: boolean,
  reload: number,
) {
  const right = s > 0,
    v = position;
  let grip: Grip = right ? 'point' : 'brace';
  let pitch = PI * 0.5,
    yaw = s * PI * 0.5,
    roll = 0;
  if (mount) {
    v.set(s * 0.178, 0.048, 0.239);
    grip = 'closed';
  } else if (upright) {
    v.set(s * (gun.id === 'firebomb' ? 0.054 : 0.033), 0.067, thrown ? 0.006 : 0.003);
    pitch = 0;
    grip = empty ? 'open' : 'closed';
  } else if (right) {
    v.set(0.032, -0.037, 0.083);
  } else if (gun.support <= 0) {
    // Cupped under the firing hand.
    v.set(-0.048, -0.064, 0.045);
    grip = 'cradle';
    yaw = -1.506;
    roll = 0.028;
  } else {
    const slide = gun.id === 'shotgun' ? offsetSlide(1 - gun.slide) : 0;
    v.set(
      -0.015,
      gun.id === 'bubble' ? -0.059 : gun.id === 'shotgun' ? -0.041 : -0.031,
      -gun.support + 0.059 + slide,
    );
    yaw = -0.35;
    roll = -0.292;
    pitch = 1.465;
  }
  if (!right && reload > 0 && !mount) {
    const r = ease(reload / 0.157) * (1 - ease((reload - 0.693) / 0.29));
    const travel = feed(reload);
    v.lerp(
      v,
      w.set(
        -0.067 - travel * 0.055,
        -0.089 - travel * 0.267,
        (gun.support <= 0 ? 0.064 : -0.065) + 0.029 * travel,
      ),
      r,
    );
    yaw += (-1.49 - yaw) * r;
    pitch += (1.79 - pitch) * r;
  }

  quatXYZ(pitch, yaw, roll, rotation);
  return grip;
}
