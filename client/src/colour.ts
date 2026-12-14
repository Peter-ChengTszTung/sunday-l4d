/** Normalised RGB components for geometry, materials and procedural paint. */
export type V3 = [number, number, number];
export const rgb = (c: number): V3 => [
  ((c >> 16) & 255) / 255,
  ((c >> 8) & 255) / 255,
  (c & 255) / 255,
];
