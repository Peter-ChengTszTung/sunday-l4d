// A fallen figure still occupies one of the horde's existing instancing slots.
// Keep the nearest resting poses between glances. Only the local visual layer
// owns their lifetimes. They never participate in movement or hit tests.
interface Point {
  x: number;
  y: number;
  z: number;
}
export interface Remains extends Point {
  chibi: { readonly onScreen: boolean };
  t: number;
  unseen: number;
  boss?: boolean;
  roll?: number;
}
export const MAX_FALLEN = 18;
const distance2 = (body: Point, eye: Point) =>
  (body.x - eye.x) ** 2 + (body.y - eye.y) ** 2 + (body.z - eye.z) ** 2;

/** Old poses leave quietly when out of sight. A glance away mustn't
 * erase the whole street. The bosses have their own timed exit cues. */
export function leftBehind(body: Remains, dt: number, eye: Point, fog2: number) {
  if (body.boss) return body.t > 3;
  if (body.t < 2.4) return false;
  const d2 = distance2(body, eye);
  if (d2 > fog2) return true;
  body.unseen = body.chibi.onScreen ? 0 : body.unseen + dt;
  return body.unseen > 1.25 && (body.t > 24 || d2 > 28 * 28);
}

/** Under pressure prefer an unseen pose, then a distant, older one.
 * Protect the actual fall and never interrupt a scripted departure. */
export function recycle(bodies: readonly Remains[], eye: Point, incomingVisible: boolean) {
  let best = -Infinity,
    index = -1;
  for (let i = 0; i < bodies.length; i++) {
    const body = bodies[i];
    if (body.roll || (!incomingVisible && body.chibi.onScreen)) continue;
    const priority =
      (!body.chibi.onScreen ? 200 : 0) +
      (body.t >= 1.62 ? 100 : 0) +
      Math.min(60, Math.sqrt(distance2(body, eye))) +
      Math.min(30, body.t);
    if (priority > best) {
      best = priority;
      index = i;
    }
  }
  return index;
}
