// Night Nurse (夜班護士), chapter 2's signature boss. Boss agent A owns this file. docs/boss-contract.md.
// PLACEHOLDER (phase 1): chases and slaps. To build: tuck in corpses (h.corpses / h.takeCorpse, BFX.TUCK, h.spawn after
// NURSE.riseDelay, BFX.TUCK_RISE), sheet throw (BFX.SHEET_THROW then h.sheet), IV bags (damage hook on BPART.BAG0..2,
// BFLAG bits in aux, BFX.BAG_POP), reviveMul from bags popped, enrage (BFX.ENRAGE, z.speed, NURSE.enragedDmg).
import { ZT } from '../../shared/constants';
import { packAux, BACT } from '../../shared/bosses';
import type { BossDef } from './types';
import { meleeTick } from './kit';

export const nurse: BossDef = {
  types: [ZT.NURSE],
  spawn(z) { z.bs = {}; z.aux = packAux(BACT.nurse.IDLE, 0); },
  tick(z, h, dt) { meleeTick(z, h, dt); },
};
