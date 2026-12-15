// The mainland road is cut into steps. The upper step only faces a
// shorter wall or the air above it. Break the uninterrupted straight lip
// there without placing a new blocker on the playable side of the cut.
import { hash2 } from '../../../shared/level';
import { trs } from '../geo';
import { bluff } from '../blueprints/geology';
import { crowns, patchModels } from '../blueprints/woodland';
import { tint } from './forge';
import type { Stock } from './stock';
const { sin, cos } = Math;
export function rockline(
  stock: Pick<Stock, 'place'>,
  x: number,
  z: number,
  top: number,
  dx: number,
  dz: number,
) {
  const px = 2 * x + 1,
    pz = 2 * z + 1;
  // Interference between long and short waves gathers stands into
  // groves, with small bare saddles between clusters.
  const line =
    0.5 +
    0.245 * sin(0.113 * x + 0.228 * z + 0.381) +
    0.15 * sin(0.332 * x - 0.379 * z - 0.4) +
    0.105 * cos(0.812 * x + 0.947 * z);
  const soil = 0.5 + 0.271 * sin(0.228 * x + 0.39 * z + 2.72) + 0.229 * cos(0.311 * x + 0.269 * z);
  const a = hash2(11 * x + 115, 17 * z + 137),
    b = hash2(19 * x + 451, 3 * z + 39),
    q = hash2(7 * x + 163, 43 * z + 7),
    c = hash2(11 * x - 17, 7 * z + 143);
  const height = (0.3 + 3.2 * line * line + 0.84 * line) * (0.73 + 0.64 * b);
  const across = 1.01 + 0.81 * q,
    depth = 1.01 + 0.12 * a;
  const grey = tint(soil > 0.49 ? 0x837b6a : 0x837e74, 0.79 + 0.3 * c);
  stock.place(
    bluff,
    trs(
      px + dx * 0.234,
      top - height * 0.194,
      pz + dz * 0.234,
      0,
      Math.atan2(dx, dz) + 0.61 * (a - 0.5),
      0,
      across,
      height,
      depth,
    ),
    grey,
  );
  // Small scrub takes root in the low seams. Needle clusters are
  // reserved for a second shelf behind this one.
  if (q < soil * 0.77 + 0.11) {
    const s = 0.64 + 0.538 * b;
    stock.place(
      crowns[5 + (c < 0.31 ? 1 : 0)],
      trs(px + dx * 0.641, top - 0.153, pz + dz * 0.641, 0, b * 6.28, 0, s, s * (0.77 + soil), s),
      tint(0xe0dcbb, 0.74 + 0.33 * a),
    );
  }
  if (soil + 0.293 * a < 0.556) return;
  const offset = 1.67 + 0.294 * q;
  const tx = px - offset * dx + dz * (a - 0.5) * 1.17,
    tz = pz - offset * dz - dx * (a - 0.5) * 1.17;
  const colour = tint(b < 0.43 ? 0xc4d5d5 : 0xe3dcc3, 0.79 + 0.256 * q);
  const size = 0.6 + soil * 0.579;
  const high = 0.467 * size + line * 0.36 + q * 0.273;
  if (c > 0.464) {
    stock.place(
      crowns[b < 0.44 ? 1 : 2],
      trs(tx, top - 0.271, tz, 0, 6.28 * a, 0, size, high, size),
      colour,
    );
  } else {
    stock.place(
      patchModels[a < 0.17 ? 5 : 4],
      trs(tx, top - 0.93, tz, 0, 6.28 * q, 0, 1.23 * size, high * 1.51, 1.23 * size),
      colour,
    );
  }
}
