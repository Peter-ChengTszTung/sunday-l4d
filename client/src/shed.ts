// Span, ridge and bay centres for the steel depot and tram stops. The
// two views put rafters and pendant housings on the same world axes.
export function shedBays(ax: number, az: number, cw: number, cd: number) {
  const alongX = cw >= cd;
  const longLen = alongX ? cw : cd,
    spanLen = alongX ? cd : cw;
  const bays = Math.max(2, Math.round(longLen / 8));
  const peakH = Math.min(1.8, Math.max(0.95, spanLen * 0.09));
  const toW = (l: number, s: number): [number, number] =>
    alongX ? [ax + l, az + s] : [ax + s, az + l];
  const center = (i: number) => toW((longLen * (i + 0.5)) / bays, spanLen * 0.5);
  return { alongX, longLen, spanLen, bays, peakH, toW, center };
}
