import { Vec3, Quat } from 'playcanvas';
import { quatXYZ } from '../geo';
import type { Grip } from './hands';
import type { Gun } from './gear';
import { tap } from './handling';
import { clamp, ease } from './forge';
const { sin, PI } = Math;
/** The hands can sample this curve too so contact is preserved. */
export const offsetSlide = (u: number) => 0.089 * sin(PI * clamp((u - 0.16) / 0.71)) ** 2;
export { GUN_Z } from './handling';
export type GripTarget = Pick<Gun, 'id' | 'support' | 'slide' | 'cell'>;
const w = new Vec3(),
  a = new Quat(),
  b = new Quat();
/** Returns a wrist target in the attachment frame. Used by both cameras.
 * The character solver may shorten the reach to respect limb length. */
export function grasp(
  gun: GripTarget,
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
    v.set(0.032, -0.043, 0.083);
  } else if (gun.support <= 0) {
    // Cupped under the firing hand.
    v.set(-0.048, -0.064, 0.045);
    grip = 'cradle';
    yaw = -1.506;
    roll = 0.028;
  } else {
    const slide = gun.id === 'shotgun' ? offsetSlide(1 - gun.slide) : 0;
    if (gun.id === 'bubble') {
      v.set(-0.015, -0.059, -gun.support + 0.059);
      yaw = -0.35;
      roll = -0.292;
      pitch = 1.465;
    } else {
      const heavy = gun.id === 'launcher' || gun.id === 'autoshotgun';
      const low = gun.id === 'shotgun';
      v.set(
        heavy ? -0.066 : gun.id === 'smg' ? -0.062 : -0.064,
        low ? -0.036 : heavy ? -0.048 : -0.034,
        -gun.support + (low ? 0.052 : heavy ? 0.029 : 0.019) + slide,
      );
      yaw = low ? 0.033 : -0.043;
      roll = low ? 1.326 : 1.402;
      pitch = low ? 1.617 : 1.577;
      grip = 'palm';
    }
  }
  quatXYZ(pitch, yaw, roll, rotation);
  if (!right && reload > 0 && !mount && !upright) {
    const r = ease(reload / 0.136) * (1 - ease((reload - 0.693) / 0.29));
    // Keep a rigid attachment even while the moving piece is rotating.
    // Offsets are authored in the piece's own coordinates in metres.
    const cell = gun.cell;
    if (cell) {
      const top = gun.id === 'bubble',
        heavy = gun.id === 'launcher',
        wide = gun.id === 'autoshotgun';
      if (top) w.set(-0.039, 0.05, 0.061);
      else if (heavy) w.set(-0.071, 0, 0.048);
      else if (wide) w.set(-0.071, -0.018, 0.059);
      else if (gun.support <= 0) w.set(-0.042, -0.036, 0.056);
      else w.set(-0.037, -0.093, 0.038);
      cell.node.getLocalTransform().transformPoint(w, w);
      a.mul2(cell.node.getLocalRotation(), quatXYZ(1.621, -1.42, 0.023, b));
    } else {
      const accent = tap(reload, 4);
      w.set(-0.045 - 0.022 * (1 - accent), -0.101 + 0.042 * accent, -0.061 - 0.024 * accent);
      quatXYZ(1.544 + 0.168 * accent, -1.25, -0.221, a);
    }
    v.lerp(v, w, r);
    // Arc around the housing during transfers, don't tunnel through it.
    const bow = 4 * r * (1 - r);
    v.x -= (gun.id === 'bubble' ? 0.115 : 0.036) * bow;
    v.y -= 0.031 * bow;
    rotation.slerp(b.copy(rotation), a, r);
  }
  return grip;
}
