// The assets used in play are also the catalogue, Studio and QA inputs.
import type { SkinOverride } from '../../../shared/level';
import type { SurfaceBlueprint, Placement } from './surfaces';
import { vending, vendor } from './vending';
import { dispatch, radio } from './dispatch';
import { stores, bundles, tarpaulin } from './shelter';
import { laundry, washer, washCart, washTable, washBasket, washingLine } from './laundry';

import { desk, deskCases, office } from './office';
import { controls, controlRoom, instruments } from './panel';
export function setPiece(p: Placement) {
  return laundry(p) || controlRoom(p) || office(p) || dispatch(p) || vendor(p);
}
export interface Exhibit {
  bp: SurfaceBlueprint;
  colour: number;
  pose: { dist: number; y: number; pitch: number; yaw: number };
  skin?: SkinOverride;
}
export function view(
  bp: SurfaceBlueprint,
  colour: number,
  dist: number,
  y: number,
  yaw = 0.447,
  pitch = 0.12,
  skin?: SkinOverride,
): Exhibit {
  return { bp, colour, pose: { dist, y, yaw, pitch }, skin };
}

export const exhibit: Exhibit[] = [
  ...instruments.map((id, i) =>
    view(
      controls(id),
      [0x6c7264, 0xa3afa7, 0x386777, 0x6b3824, 0x58646b, 0x743833, 0x397578, 0x803c37, 0x544063][i],
      4.107,
      0.964,
      0.378,
      0.14,
    ),
  ),
  view(controls('power'), 0x574444, 4.107, 0.964, 0.507, 0.104, 'reactor'),
  ...deskCases.map((id, i) =>
    view(
      desk(id),
      [0x928e79, 0x747972, 0x887463, 0x8a8981, 0x6a5241][i],
      id === 'compact' || id === 'clerk' ? 3.68 : 4.871,
      0.595,
      0.368,
      0.316,
    ),
  ),
  ...[1, 2, 3, 4].flatMap((n) =>
    [true, false].map((aid) =>
      view(tarpaulin(n, aid), 0x878579, n * 2.117 + 0.317, 0.024, 0.225, 0.712),
    ),
  ),
  ...bundles.map((id) =>
    view(
      stores(id),
      0x53554b,
      2.617,
      id === 'clinic' ? 0.512 : id === 'camp' ? 0.267 : 0.338,
      0.393,
      0.251,
    ),
  ),
  ...[undefined, 'coffee', 'snacks', 'meds'].map((skin, i) =>
    view(vending(), [0xb04437, 0x734b38, 0x426895, 0xe1d9ce][i], 4.11, 0.946, 0.354, 0.117, skin),
  ),
  view(radio(), 0x757c6c, 4.33, 1.03, 0.441, 0.147),
  ...[0, 1, 2, 3].map((i) => view(washer(i), 0xc7c9c5, 2.97, 0.55)),
  view(washCart(), 0xc3c5be, 2.08, 0.451),
  view(washBasket(), 0xc3c5be, 1.46, 0.226),
  view(washTable(false), 0xc3c5be, 2.76, 0.552, 0.56, 0.284),
  view(washTable(true), 0xc3c5be, 4.98, 0.61, 0.433, 0.297),
  ...[0, 1, 2, 3].map((i) => view(washingLine(i), 0xc7c9c5, 3.28, 0.227)),
];
