// Registry and public entry point for multi-storey BuildingPrefabs.
import type { LevelBuilder } from '../level';
import { BUILDING_PREFABS, BUILDING_SKINS } from './buildings';
import { stampBuilding, rotatedSize } from './stamp';
import type { BuildingPrefab, BuildingSkin, StampOpts, StampResult } from './schema';

export * from './schema';
export { BUILDING_PREFABS, BUILDING_SKINS, rotatedSize };

export const PREFABS = new Map<string, BuildingPrefab>(BUILDING_PREFABS.map((p) => [p.id, p]));
export const BSKINS = new Map<string, BuildingSkin>(BUILDING_SKINS.map((s) => [s.id, s]));

/** Stamp a registered building prefab by id onto `b`. */
export function stampPrefab(b: LevelBuilder, id: string, opts: StampOpts): StampResult {
  const prefab = PREFABS.get(id);
  if (!prefab) throw new Error(`Unknown BuildingPrefab '${id}'`);
  return stampBuilding(b, prefab, BSKINS, opts);
}
