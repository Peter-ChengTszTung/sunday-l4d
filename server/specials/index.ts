// Module-driven specials (docs/ch5-contract.md): specials whose behaviour lives in its own file here rather than in
// the room's state machine, behind the same BossDef hooks and BossHost the signature bosses use (server/bosses/types.ts).
// The room looks a zombie's module up by type: a boss's first (server/bosses), then one of these. Differences from a
// boss: health is the ZTYPES row x the difficulty's special health (not boss scaling), it takes a director special
// slot while awake (SLOTTED), and shoves reach it as `shovedSpecial`.
import type { BossDef } from '../bosses/types';
import { underbed } from './underbed';
import { fairy } from './fairy';

const DEFS: (BossDef | undefined)[] = [];
for (const d of [underbed, fairy]) for (const t of d.types) DEFS[t] = d;

/** The module driving specials of `type`, or undefined. */
export const specialDef = (type: number): BossDef | undefined => DEFS[type];
