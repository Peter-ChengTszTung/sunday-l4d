// Daydream yard has no collision prop under its wheel. Suspend the test
// assembly from the nearest solid rear wall, leaving the bay floor clear.
// Local X is the axle, origin at its bearing. Both art styles use these
// endpoints. No synthetic colliders or changes to the level grid.
import type { Level, RideDef } from '../../shared/level';
import { TILE } from '../../shared/constants';
import { cabin } from './wheel-clock';
type V = [number, number, number];
type Member = 'post' | 'tie' | 'beam' | 'diagonal' | 'bearing' | 'strap';
type Draw = (part: Member, a: V, b: V, radius: number) => void;

export function testStand(L: Level, r: RideDef, draw: Draw) {
  const co = Math.cos(r.yaw),
    sn = Math.sin(r.yaw);
  let wall = -TILE;
  for (; wall > -(L.def.W + L.def.H) * TILE; wall -= TILE) {
    if (
      [-2.4, 0, 2.4].every((z) =>
        L.solidAt(
          Math.floor((r.cx + co * wall + sn * z) / TILE),
          Math.floor((r.cz - sn * wall + co * z) / TILE),
          0,
          0,
        ),
      )
    )
      break;
  }
  const end = -1.837,
    top = 4.687,
    bottom = -r.hubY - cabin.suspension;
  const node = (i: number, sign: number, above: boolean): V => [
    wall + ((end - wall) * i) / 9,
    above ? 0.421 : -0.421,
    sign * 0.427,
  ];
  for (const sign of [-1, 1]) {
    const p: V = [wall, top, sign * 2.4];
    draw('post', [wall, bottom, p[2]], p, 0.328);
    for (const y of [-2.18, -0.54, 0.54, top - 0.21])
      draw('strap', [wall, y - 0.086, p[2]], [wall, y + 0.086, p[2]], 0.37);
    draw('tie', p, node(8, sign, true), 0.068);
    draw('tie', p, node(4, sign, true), 0.054);
    for (const upper of [true, false])
      draw('beam', node(0, sign, upper), node(9, sign, upper), 0.122);
    for (let i = 0; i <= 9; i++) {
      draw('diagonal', node(i, sign, false), node(i, sign, true), 0.069);
      if (i < 9)
        draw('diagonal', node(i, sign, i % 2 === 0), node(i + 1, sign, i % 2 !== 0), 0.073);
      if (i % 3 === 0) draw('diagonal', node(i, sign, false), node(i, -sign, true), 0.063);
    }
  }
  for (const y of [-0.421, 0.421, top]) draw('beam', [wall, y, -2.4], [wall, y, 2.4], 0.192);
  draw('bearing', [end - 0.22, 0, 0], [end + 0.222, 0, 0], 0.689);
  draw('strap', [end - 0.263, 0, 0], [end - 0.117, 0, 0], 0.718);
  draw('bearing', [end, 0, 0], [1.15, 0, 0], 0.265);
}
