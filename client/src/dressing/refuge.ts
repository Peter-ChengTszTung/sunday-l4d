// Find a set of maximal straight supply runs. A sheet can be walked
// through and extends no farther than the tiles its supplies occupy.
// The boxes are shallow and confined to the rear strip of a closed wall.
import { TILE, STOREY } from '../../../shared/constants';
import { F, hash2, type ChapterDef, type Pickup } from '../../../shared/level';
import type { Bundle } from '../blueprints/shelter';
export interface Station {
  n: number;
  p: Pickup;
  goods?: Bundle;
  yaw: number;
}
export interface SupplyRun {
  items: Station[];
  aid: boolean;
  x: number;
  z: number;
  y: number;
  dx: number;
  dz: number;
  yaw: number;
}
const { atan2, floor, round, hypot } = Math;
const med = new Set(['medkit', 'plaster', 'vitamins', 'espresso', 'cocoa']);
const plain: Bundle[] = ['surplus', 'camp', 'return', 'stores'];
export function supplyRuns(def: ChapterDef, wall: Uint8Array, shut: Uint8Array) {
  const { W, H } = def;
  const available = new Map<number, Station>();
  const slot = (x: number, z: number, y: number) =>
    (round(y / STOREY) * H + floor(z / TILE)) * W + floor(x / TILE);
  for (const p of def.pickups) {
    const n = slot(p.x, p.z, p.y);
    if (
      p.kind === 'obj' ||
      p.kind === 'item' ||
      def.floor[n] !== F.SAFE ||
      def.ramp[n] ||
      def.propCell[n] ||
      def.doorCell[n] >= 0
    )
      continue;
    if (p.x % TILE !== TILE / 2 || p.z % TILE !== TILE / 2) continue;
    available.set(n, { n, p, yaw: 0 });
  }
  // Reject decoration on either side of a side door. A real and a dummy
  // should still get identical treatment until one of them opens.
  const solid = (n: number) => wall[n] && !shut[n] && def.doorCell[n] < 0;
  const choices: { items: Station[]; aid: boolean; dx: number; dz: number; score: number }[] = [];
  for (const [n, item] of available) {
    const aid = med.has(item.p.kind);
    for (const across of [true, false]) {
      const step = across ? 1 : W,
        normal = across ? W : 1;
      const items: Station[] = [];
      for (let j = 0; j < 4; j++) {
        const it = available.get(n + step * j);
        if (
          !it ||
          med.has(it.p.kind) !== aid ||
          it.p.y !== item.p.y ||
          (across && it.p.z !== item.p.z)
        )
          break;
        items.push(it);
        const back = items.every((it) => solid(it.n - normal));
        const front = !back && items.every((it) => solid(it.n + normal));
        const dir = front ? -1 : 1;
        const score = (back || front ? 2.13 : 0) + items.length + 0.191 * hash2(n, j);
        choices.push({
          items: items.slice(),
          aid,
          dx: across ? 0 : dir,
          dz: across ? dir : 0,
          score,
        });
      }
    }
  }
  const runs: SupplyRun[] = [];
  const lit: Pickup[] = [];
  for (const choice of choices.sort((a, b) => b.score - a.score)) {
    const { items, aid, dx, dz } = choice;
    if (items.some((it) => !available.has(it.n))) continue;
    const first = items[0].p,
      last = items.at(-1)!.p;
    const yaw = atan2(dx, dz);
    const sockets = items.filter((it) => solid(it.n - dx - dz * W));
    const socket = sockets[floor(hash2(first.id, 61) * sockets.length)];
    const lamp =
      sockets.length >= 2 &&
      !lit.some((p) => p.y === socket.p.y && hypot(p.x - socket.p.x, p.z - socket.p.z) < 7.9)
        ? socket
        : undefined;
    if (lamp) lit.push(lamp.p);
    let before: Bundle | undefined;
    let clinic = false;
    for (const it of items) {
      const { n, p } = it;
      available.delete(n);
      const r = hash2(p.id, 41),
        q = hash2(p.id, 311);
      it.yaw = yaw + (r - 0.5) * (aid ? 0.712 : 0.248);
      if (it === lamp) it.goods = 'lamp';
      else if (sockets.includes(it)) {
        if (aid && !clinic) {
          it.goods = 'clinic';
          clinic = true;
        } else if (q < 0.66 || items.length === 1) {
          const i = floor(r * plain.length);
          it.goods = plain[i] === before ? plain[(i + 1) % plain.length] : plain[i];
        }
      }
      before = it.goods;
    }
    const offset = sockets.length ? 0.137 : 0;
    runs.push({
      items,
      aid,
      x: (first.x + last.x) * 0.5 + offset * dx,
      y: first.y,
      z: (first.z + last.z) * 0.5 + offset * dz,
      dx,
      dz,
      yaw,
    });
  }
  return runs;
}
