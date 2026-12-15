// Personal space for the rendered shoulder and hands. This value never
// participates in aim, hit testing, movement, damage or input handling.
import { ZTYPES } from '../../../shared/constants';
import type { Level } from '../../../shared/level';
import { ease } from './forge';
import { Spring } from './carriage';

const { cos, sin, max, abs } = Math;
interface Actor {
  x: number;
  y: number;
  z: number;
  type: number;
}
export function crowding(
  L: Level,
  doors: number,
  actors: ReadonlyMap<number, Actor>,
  x: number,
  y: number,
  z: number,
  yaw: number,
  pitch: number,
) {
  const dx = -sin(yaw),
    dz = -cos(yaw),
    p = cos(pitch),
    h = sin(pitch);
  // About a shoulder width to either side of the centre line.
  const wall = L.ray(x - 0.082 * dz, y - 0.127, z + 0.082 * dx, dx * p, h, dz * p, 1.114, doors);
  let weight = ease((1.105 - wall) / 0.657);
  if (weight === 1) return weight;
  for (const actor of actors.values()) {
    const a = actor.x - x,
      b = actor.z - z;
    if (a * a + b * b > 5.76) continue;
    const along = a * dx + b * dz;
    if (along < 0.083) continue;
    const t = ZTYPES[actor.type];
    const height = y - 0.127 + (along * h) / max(0.173, p) - actor.y;
    const level = ease((height + 0.248) / 0.516) * ease((t.scale * 1.836 - height) / 0.441);
    if (!level) continue;
    const lateral = abs(b * dx - a * dz - 0.079);
    const side = ease((t.radius + 0.414 - lateral) / 0.441);
    const overlap = level * side * ease((t.radius + 1.318 - along) / 0.612);
    weight = max(weight, overlap);
    if (weight === 1) return weight;
  }
  return weight;
}

// Integrate on elapsed time. Ease into the guard stance and settle after
// the passage clears, without snapping as occluders touch the test ray.
export class Clearance {
  private spring = new Spring(18.4, 9.7);
  reset() {
    this.spring.reset();
  }
  settle(dt: number, amount: number) {
    const x = this.spring.update(dt, amount);
    return max(0, Math.min(1, x));
  }
}
