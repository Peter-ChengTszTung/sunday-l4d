// The scenery stream has a three-byte paint slot. For printed faces the
// corner colours instead carry exact UV endpoints and an immutable cell
// number. No extra vertex channel, scene materials or draws are needed.
// Tube screens occupy two cells. Other labels are one square each.
import { Forge, M, type Point, type Paint, type V } from './forge';
export const inkplate = {
  pulse: 0,
  console: 2,
  feed: 4,
  roster: 6,
  till: 8,
  arcade: 10,
  cinema: 12,
  station: 14,
  tide: 24,
  rail: 26,
  orbit: 28,
  dispatch: 30,
  marquee: 32,
  menu: 36,
  box: 37,
  cafe: 38,
  closed: 39,
  freight: 40,
  collection: 44,
  address: 45,
  rule: 46,
  sleepClinic: 47,
  feature: 48,
  shipping: 53,
  serial: 54,
  quarantine: 55,
  ferry: 56,
  wash: 57,
  recital: 58,
  pier: 59,
  mountain: 60,
  emergency: 61,
  safety: 62,
  operation: 63,
  notice: 16,
  file: 17,
  postcard: 18,
  route: 19,
  fragile: 20,
  numbers: 21,
  alert: 22,
  manifest: 23,
} as const;

export function printed(cell: number, u: number, v: number): Paint {
  return [
    Math.round(255 * u) * 65536 + Math.round(255 * v) * 256 + cell,
    cell < 16 || (cell >= 24 && cell <= 28) ? M.display : M.imprint,
  ];
}
export const operations = [
  'LOWER BRIDGE',
  'HANDBRAKE',
  'DOOR RELEASE',
  'MAIN SWITCH',
  'IGNITION',
  'INTERLOCK',
  'PUMP 4',
  'MORNING BELL',
] as const;
export function imprint(
  f: Forge,
  cell: number,
  p: Point,
  w: number,
  h: number,
  yaw = 0,
  pitch = 0,
  roll = 0,
) {
  const { cos, sin } = Math;
  const cx = cos(pitch),
    sx = sin(pitch),
    cy = cos(yaw),
    sy = sin(yaw),
    cz = cos(roll),
    sz = sin(roll);
  const normal: V = [sy * cx, -sx, cy * cx];
  const at = (u: number, v: number) => {
    const x = w * (u - 0.5),
      y = h * (0.5 - v);
    const a = x * cz - y * sz,
      b = y * cz + x * sz;
    const pt: V = [p[0] + a * cy + b * sx * sy, p[1] + b * cx, p[2] + b * sx * cy - a * sy];
    return f.vertex(pt, normal, printed(cell, u, v));
  };
  f.quad(at(0, 1), at(1, 1), at(1, 0), at(0, 0));
}
