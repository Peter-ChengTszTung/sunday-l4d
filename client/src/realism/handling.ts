// One timeline sampled by the two cameras, the carried prop and both wrists.
// All values below live in presentation space. The duration and the actual
// completion/cancellation of an action still come from the regular game loop.
import { type GraphNode, Quat } from 'playcanvas';
import { quatXYZ } from '../geo';
import { ease, type V } from './forge';
import type { ItemId } from './workshop';

const { sin, PI } = Math;
const sweep = (t: number, a: number, b: number) => ease((t - a) / (b - a));
const crest = (t: number, a: number, b: number, c: number) =>
  t <= b ? sweep(t, a, b) : 1 - sweep(t, b, c);
const q = new Quat();

export const GUN_Z = -0.295;
export function beats(id: ItemId) {
  return id === 'stargazer' ? 5 : id === 'shotgun' || id === 'autoshotgun' ? 4 : 0;
}
export function tap(u: number, n: number) {
  if (!n) return 0;
  const k = ((u - 0.286) * n) / 0.38;
  if (k < -0.46 || k > n - 0.47) return 0;
  const i = Math.round(k);
  return crest(k - i, -0.46, 0.017, 0.53) * (1 - 0.063 * i);
}
/** Broad arcs driven by the elbows, short accents by the fingers. The
 * two overlapping arcs avoid coming to a dead stop in the middle. */
class Handling {
  x = 0;
  y = 0;
  z = 0;
  rx = 0;
  ry = 0;
  rz = 0;
  lift = 0;
  work = 0;
  beat = 0;
  finish = 0;
  sample(id: ItemId, u: number, short: boolean) {
    const top = id === 'bubble',
      weight = id === 'launcher' || id === 'autoshotgun';
    const lift = (this.lift = sweep(u, 0, 0.207) * (1 - sweep(u, 0.776, 1)));
    const work = (this.work = sweep(u, 0.032, 0.252) * (1 - sweep(u, 0.7, 0.955)));
    const beat = (this.beat = tap(u, beats(id)));
    const finish = (this.finish =
      crest(u, 0.609, 0.68, 0.771) - 0.47 * crest(u, 0.698, 0.753, 0.839));
    const reach = crest(u, 0.147, 0.347, 0.627);
    const returnTrip = crest(u, 0.376, 0.557, 0.718);
    const flick = crest(u, 0.732, 0.826, 0.924) - 0.28 * crest(u, 0.864, 0.931, 1);
    const swing = crest(u, 0, 0.149, 0.283);
    this.x =
      (short ? 0.052 : 0.065) * lift +
      0.023 * reach -
      0.024 * returnTrip -
      0.01 * finish +
      0.012 * flick;
    this.y =
      (short ? 0.087 : top ? 0.049 : 0.071) * lift -
      0.011 * reach +
      0.013 * finish +
      0.006 * beat +
      0.008 * swing -
      0.012 * flick;
    this.z =
      -(short ? 0.036 : 0.02) * lift +
      0.036 * reach +
      0.014 * returnTrip -
      0.017 * finish +
      0.032 * flick;
    this.rx =
      (short ? 0.107 : 0.047) * work -
      0.091 * reach +
      0.032 * returnTrip +
      0.051 * finish +
      0.016 * beat -
      0.076 * swing +
      0.105 * flick;
    this.ry =
      (short ? 0.49 : 0.386) * lift +
      0.133 * reach -
      0.064 * returnTrip +
      0.034 * finish -
      0.053 * flick;
    const cant = top ? 0.999 : short ? -1.048 : weight ? -0.761 : -0.829;
    this.rz =
      cant *
        (0.4 * lift +
          0.6 * work -
          0.131 * reach +
          0.159 * returnTrip +
          0.069 * finish -
          0.25 * flick) +
      0.027 * beat;
    return this;
  }
}
// Ephemeral value. Consume before sampling another actor.
const sampled = new Handling(),
  neutral = new Handling();
export function handling(id: ItemId, u: number, short: boolean) {
  return u > 0 && u < 1 ? sampled.sample(id, u, short) : neutral;
}

export function partnerAction(
  node: GraphNode,
  id: ItemId,
  u: number,
  short: boolean,
  kick = 0,
  push = 0,
) {
  const a = handling(id, u, short);
  node.setLocalRotation(quatXYZ(a.rx - 0.17 * a.work + kick, a.ry * 0.81, a.rz, q));
  // Wrist goals must stay in front of the chest as the support hand
  // comes back. Give the gloved hand more space on the short props.
  const travel = crest(u, 0.125, 0.367, 0.684);
  const radius = short ? 0.106 : id === 'bubble' ? 0.062 : id === 'launcher' ? 0 : 0.027;
  const separation = short ? 0.129 : id === 'bubble' ? 0.098 : id === 'launcher' ? 0 : 0.071;
  node.setLocalPosition(
    a.x * 0.48,
    a.y * 0.58 - 0.052 * a.work,
    GUN_Z +
      a.z * 0.54 +
      0.078 * a.lift -
      radius * a.work -
      separation * travel +
      0.017 * crest(u, 0.865, 0.936, 1) -
      push,
  );
}

export function animateCell(node: GraphNode, origin: V, id: ItemId, u: number) {
  const [x, y, z] = origin;
  const travel = sweep(u, 0.136, 0.332) * (1 - sweep(u, 0.429, 0.679));
  // Two paths. On the way back the wrist turns in from the outside.
  const reach = crest(u, 0.197, 0.392, 0.649);
  const gather = crest(u, 0.365, 0.498, 0.656);
  const top = id === 'bubble';
  const heavy = id === 'launcher';
  const d = (heavy ? 0.159 : top ? 0.109 : 0.173) * travel;
  const trembling = tap(u, beats(id)) * travel;
  node.setLocalPosition(
    x - 0.046 * reach - 0.059 * gather,
    y + (top ? 1 : -1) * (d + 0.037 * reach - 0.013 * trembling),
    z + (heavy ? -0.044 : 0.052) * reach - 0.027 * gather,
  );
  node.setLocalRotation(
    quatXYZ(
      (top ? -1 : 1) * (0.32 * reach - 0.17 * gather - 0.031 * trembling),
      -0.227 * reach + 0.349 * gather,
      (top ? 1 : -1) * (0.241 * reach - 0.32 * gather),
      q,
    ),
  );
}
