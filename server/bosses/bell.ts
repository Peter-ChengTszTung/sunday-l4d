// Bell Ringer (敲鐘人), chapter 4's finale boss on Pinecone Hill. Boss agent B owns this file. docs/boss-contract.md.
// PLACEHOLDER (phase 1): chases and sweeps. To build: raise (BELL.raise telegraph, aux RAISE exposes BPART.CLAPPER,
// BFX.BELL_RAISE) then slam (BFX.BELL_SLAM; the ring is simulated here: a survivor is hit when the front passes them,
// unless airborne (p.y - p.gy > ~0.3) or behind low cover (h.los from the bell to them): damage + h.knockdown),
// every BELL.summonEvery slams h.miniHorde (BFX.SUMMON), clapper x BELL.clapperMul and jam after jamDmg (BFX.BELL_JAM).
import { ZT } from '../../shared/constants';
import { packAux, BACT } from '../../shared/bosses';
import type { BossDef } from './types';
import { meleeTick } from './kit';

export const bell: BossDef = {
  types: [ZT.BELL],
  spawn(z) { z.bs = {}; z.aux = packAux(BACT.bell.IDLE, 0); },
  tick(z, h, dt) { meleeTick(z, h, dt); },
};
