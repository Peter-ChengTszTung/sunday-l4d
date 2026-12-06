// Colours the internal map tools share: the Maps tab (maps.ts) and the level viewer's minimap (level-map.ts).
import { F, WALL } from '../../shared/level';

export const FLOOR_COL: Record<number, string> = {
  [F.ASPHALT]: '#5a5d84',
  [F.SIDEWALK]: '#9a97bd',
  [F.GRASS]: '#5aae7a',
  [F.INTERIOR]: '#9d8fa5',
  [F.SAFE]: '#e6b67a',
  [F.DIRT]: '#a47e5e',
  [F.CONCRETE]: '#8b8a9c',
  [F.TILES]: '#c9d3dc',
  [F.WOOD]: '#b07f52',
  [F.WATER]: '#3f78b8',
};
export const WALL_COL: Record<number, string> = {
  [WALL.BUILDING]: '#2a2140',
  [WALL.ROCK]: '#3d3236',
  [WALL.HEDGE]: '#1f3d2a',
  [WALL.FENCE]: '#3a3d4f',
};
export const PICK_COL: Record<string, string> = {
  medkit: '#ff6b8a',
  ammo: '#a9e34b',
  obj: '#ffd43b',
  item: '#ff922b',
  armor: '#b9a4ff',
  firebomb: '#ff7a3a',
  rattle: '#ff7a3a',
  plaster: '#63e6be',
  vitamins: '#63e6be',
  cocoa: '#63e6be',
};
/** Any other pickup kind is a weapon. */
export const WEAPON_COL = '#74c0fc';
/** Quest step kinds. */
export const KIND_COL: Record<string, string> = {
  reach: '#74c0fc',
  gather: '#7ddc6a',
  use: '#ffd43b',
  collect: '#ff922b',
  holdout: '#ff5d8f',
};
