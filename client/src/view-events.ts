import { BFX } from '../../shared/bosses';
import type { V3 } from './shots';

// Numeric on the wire for compatibility with a newer room. Narrow it once
// at the shared boundary. Every supported ID needs both sights and sounds.
export type BossCue = (typeof BFX)[keyof typeof BFX];
const bossCues = new Set<number>(Object.values(BFX));
export const isBossCue = (id: number): id is BossCue => bossCues.has(id);

/** The same accepted game event can reach either renderer. Resolve
 * the current model by id inside its graph, never across that boundary. */
export interface Wound {
  type: number;
  kind: 'melee' | 'liquid' | 'helmet' | 'normal';
  bonus?: boolean;
}
interface Cast<M, Z> {
  readonly mates: ReadonlyMap<number, M>;
  readonly zeds: ReadonlyMap<number, Z>;
  swung(m: M, wi: number): void;
  shoved(m: M): void;
  fired(m: M): void;
  tossed(m: M): void;
  actText(m: M): string;
}

export function routeEvents<M, Z>(
  cast: Cast<M, Z>,
  boss: { localHit(z: Z, part: number, p: V3): void },
) {
  return {
    localHit(id: number, part: number, p: V3) {
      const z = cast.zeds.get(id);
      if (z) boss.localHit(z, part, p);
    },
    action(id: number, verb: 'swung' | 'shoved' | 'fired' | 'tossed', wi = 0) {
      const m = cast.mates.get(id);
      if (!m) return;
      if (verb === 'swung') cast.swung(m, wi);
      else cast[verb](m);
    },
    actText(id: number) {
      const m = cast.mates.get(id);
      return m ? cast.actText(m) : '';
    },
  };
}
