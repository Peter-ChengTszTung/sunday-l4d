// Last Stop and the civic plazas share a single plinth and nozzle survey.
// p.big reserves a wider square on the path grid. Both versions still
// place the coping at radius 1.96 m and the spill at radius 1.24 m.
export const basin = {
  plinth: 1.98,
  coping: 1.96,
  pool: 0.638,
  bowl: 1.56,
  nozzle: 2.48,
  upper: { count: 4, phase: 0, start: 0.08, reach: 0.62, rise: 0.3, drop: 1.22 },
  lower: { count: 8, phase: Math.PI / 8, start: 0.88, reach: 0.36, rise: 0, drop: 0.9 },
};
export function spill(upper: boolean, index: number, t: number) {
  const band = upper ? basin.upper : basin.lower;
  const a = (index * 2 * Math.PI) / band.count + band.phase;
  const radius = band.start + t * band.reach;
  return [
    Math.cos(a) * radius,
    (upper ? basin.nozzle : basin.bowl - 0.02) + band.rise * t - band.drop * t * t,
    Math.sin(a) * radius,
  ] as const;
}
