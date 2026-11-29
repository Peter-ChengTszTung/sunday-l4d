// Pillow Pile (枕頭山), the splitting boss (chapter 2 or 3). Boss agent B owns this file. docs/boss-contract.md.
// PLACEHOLDER (phase 1): chases and crushes. To build: split at half health (damage hook: h.spawn two of the next size
// with this as `parent`, h.remove(z), BFX.SPLIT; each child's hp is h.hp(childType)), crush = damage + h.knockdown
// (BFX.CRUSH), fire/blast x PILLOW.fireMul (hit.kind), the smallest ones release commons on death (h.spawnCommons, BFX.RELEASE).
import { ZT } from '../../shared/constants';
import type { BossDef } from './types';
import { meleeTick } from './kit';

export const pillow: BossDef = {
  types: [ZT.PILLOW_L, ZT.PILLOW_M, ZT.PILLOW_S],
  spawn(z) { z.bs = {}; z.aux = 0; },
  tick(z, h, dt) { meleeTick(z, h, dt); },
};
