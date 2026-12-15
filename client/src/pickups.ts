// The guide and the carry rig need loose objects. The map places these on
// their supports through the shared instanced models in realism/supplies.
import type { Geo } from './geo';
import { itemGeo, supplyList } from './realism/supplies';
import { Supply, graphite, iron, strip } from './realism/supply';
import { M } from './realism/forge';

export const INK_LIT = 0x150f1f;
const loose = new Map<string, Geo>();
export const hasPickupModel = (key: string) => supplyList.some((k) => k === key);
export const noteModel = (look: string, title = ''): string =>
  look === 'whiteboard' && /chalk\s*board|blackboard/i.test(title) ? 'chalkboard' : look;

export function pickupGeo(key: string): Geo {
  let g = loose.get(key);
  if (!g) {
    g = itemGeo(key, true);
    if (key === 'drum' || key === 'coupling') {
      // Ch5View and both carry rigs use a common centred longitudinal axis.
      for (let i = 1; i < g.pos.length; i += 3) g.pos[i] -= key === 'drum' ? 0.251 : 0.339;
    }
    loose.set(key, g);
  }
  return g;
}
/** Caged stack light common to the interactable machines. Mounted slightly
 * off-centre so it clears the mechanism, and visible from either side. */
export function signal() {
  const post = new Supply(true);
  post.lathe(
    iron,
    [0, 0, 0],
    1,
    [
      [0, 0.062],
      [0.068, 0.062],
      [0.071, 0.029],
      [1.924, 0.029],
      [1.939, 0.049],
      [2.019, 0.049],
      [2.024, 0.094],
      [2.064, 0.094],
    ],
    16,
  );
  for (let k = 0; k < 5; k++)
    post.lathe(
      k % 2 ? graphite : strip(0xd5ae57),
      [0, 0, 0],
      1,
      [
        [1.609 + 0.061 * k, 0.03],
        [1.669 + 0.061 * k, 0.03],
      ],
      14,
      false,
    );
  for (const s of [-1, 1])
    for (const t of [-1, 1])
      post.tube(
        graphite,
        [
          [0.06 * s, 2.056, 0.06 * t],
          [0.06 * s, 2.237, 0.06 * t],
        ],
        0.007,
        6,
      );
  post.lathe(
    graphite,
    [0, 0, 0],
    1,
    [
      [2.224, 0.094],
      [2.248, 0.095],
      [2.265, 0.061],
      [2.27, 0.016],
    ],
    18,
  );
  const lamp = new Supply(true);
  lamp.lathe(
    [0xffffff, M.phosphor],
    [0, 0, 0],
    1,
    [
      [2.061, 0.075],
      [2.072, 0.078],
      [2.195, 0.078],
      [2.226, 0.069],
    ],
    18,
  );
  return { post: post.g, lamp: lamp.g };
}
