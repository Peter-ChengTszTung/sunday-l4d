// Signature boss registry (docs/boss-contract.md). The Room looks a zombie's module up here by type.
import { ZTYPES } from '../../shared/constants';
import { BRUTE_HP, DIFFICULTY } from '../tuning';
import type { DifficultyId } from '../../shared/constants';
import type { BossDef } from './types';
import { snacker } from './snacker';
import { nurse } from './nurse';
import { pillow } from './pillow';
import { bell } from './bell';
import { snorer } from './snorer';
import { sheep } from './sheep';

export type { BossDef, BossHost, BossArena } from './types';

const DEFS: (BossDef | undefined)[] = [];
for (const d of [snacker, nurse, pillow, bell, snorer, sheep]) for (const t of d.types) DEFS[t] = d;

/** The module driving zombies of `type`, or undefined (commons, specials, the Brute). */
export const bossDef = (type: number): BossDef | undefined => DEFS[type];

/**
 * A signature boss's health: its ZTYPES `hp` (4 survivors, Normal) scaled like the Brute's by the survivors in the
 * fight (BRUTE_HP relative to its 4-survivor entry) and by difficulty `bruteHp`; `share` of that.
 */
export function bossHp(type: number, fighting: number, diff: DifficultyId, share = 1): number {
  const n = Math.min(Math.max(1, fighting), BRUTE_HP.length);
  return Math.max(
    1,
    Math.round(
      ZTYPES[type].hp * (BRUTE_HP[n - 1] / BRUTE_HP[3]) * DIFFICULTY[diff].bruteHp * share,
    ),
  );
}
