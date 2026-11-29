// Midnight Snacker (宵夜大胃王), chapter 1's signature boss. Boss agent A owns this file. docs/boss-contract.md.
// PLACEHOLDER (phase 1): chases and slaps. To build: inhale (SNACKER.inhaleWindup telegraph, cone pull via h.pull),
// swallow within swallowDist (h.grab + h.hold every tick, aux CHEW + BFLAG.SNACKER_FULL, digest via h.damagePlayer quiet),
// belly break (damage hook: hit.part === BPART.BELLY / hit.inside, BFX.BELLY_HIT), spit + stun, holdMax.
import { ZT } from '../../shared/constants';
import { packAux, BACT } from '../../shared/bosses';
import type { BossDef } from './types';
import { meleeTick } from './kit';

export const snacker: BossDef = {
  types: [ZT.SNACKER],
  swallows: true,
  spawn(z) { z.bs = {}; z.aux = packAux(BACT.snacker.IDLE, 0); },
  tick(z, h, dt) { meleeTick(z, h, dt); },
};
