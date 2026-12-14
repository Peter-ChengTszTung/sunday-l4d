// Semantic item art. Group alone is ambiguous (diesel means cans in Ch3,
// shoulder drums in Ch5). Keep every ID and use point from the server intact.
import type { Pickup } from '../../shared/level';

export type Load = 'coupling' | 'drum';

export const missionModels = {
  part: {
    battery: 'carBattery',
    cell: 'powerCell',
    valves: 'tankerValve',
    coupling: 'coupling',
  },
  key: { cabkey: 'key', cranekey: 'key', tokens: 'staffToken' },
} as const;

export function missionItem(p: Pick<Pickup, 'look' | 'group'>): string {
  const { look, group } = p;
  if (group && (look === 'part' || look === 'key')) {
    const variants: Readonly<Record<string, string>> = missionModels[look];
    if (Object.hasOwn(variants, group)) return variants[group];
  }
  return look ?? 'part';
}

export function carriedItem(p: Pickup | undefined): Load {
  return p && missionItem(p) === 'coupling' ? 'coupling' : 'drum';
}
