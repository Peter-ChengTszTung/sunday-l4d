/** Metres below street level. The canal and the coastal tide have different quay heights. */
export const WATER_Y = -0.24;
export const waterLevelOf = (id: string): number => (id === 'ch1' ? -0.46 : WATER_Y);
