import { bossParts, partWorld, sheepLit } from '../../../shared/bosses';
import { isPillow, zedHitSpheres, ZT, ZTYPES, type WeaponDef } from '../../../shared/constants';
import { readContact } from '../../../shared/protocol';
import type { Zed } from '../remotes';
import type { Point } from './suspension';
import { contact } from './stains';
import type { Impacts } from './impacts';

/** Transform one world impulse into the victim's facing frame. These
 * values drive presentation alone. Leave network pose and centres intact. */
export function strike(
  z: Zed,
  dir: Point,
  head: boolean,
  force: number,
  clock: number,
  liquid = false,
  source?: Pick<Point, 'x' | 'z'>,
) {
  const a = Math.cos(z.ry),
    b = Math.sin(z.ry);
  const k = force / Math.max(1, ZTYPES[z.type].scale);
  if (
    z.chibi.motion &&
    !liquid &&
    !(z.type === ZT.SHEEP && !sheepLit(z.aux)) &&
    !isPillow(z.type) &&
    force > 0.5 &&
    !(head && z.type === ZT.HARDHAT)
  ) {
    // Use the replicated positions for the stain. The incoming animation
    // vector starts on the posed item on a peer and at the eye locally.
    // That difference was enough to displace a mark by a whole sector.
    const u = source ? z.tx - source.x : dir.x;
    const v = source ? z.tz - source.z : dir.z;
    const c = Math.cos(z.tr),
      s = Math.sin(z.tr);
    z.chibi.condition = contact(z.chibi.condition, u * c - v * s, u * s + v * c, head, z.id);
  }
  z.chibi.punch = Math.max(z.chibi.punch, k);
  z.chibi.motion?.impact((dir.x * a - dir.z * b) * k, (dir.x * b + dir.z * a) * k, head);
  z.impulse = { x: dir.x, z: dir.z, time: clock, force: k };
}
/** Events are consumed before removals from that same snapshot. Reconstruct
 * contacts around the victim as drawn on this screen. Aim and damage remain
 * with their existing owners, even if network interpolation is well behind. */
export function peerStrike(
  fx: Impacts,
  list: ReadonlyMap<number, Zed>,
  weapon: WeaponDef,
  from: Point,
  to: Point,
  codes: readonly number[] | undefined,
  time: number,
  shooter?: Pick<Zed, 'tx' | 'tz'>,
) {
  const distance = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
  if (!codes?.length) {
    if (
      !weapon.melee &&
      !weapon.blast &&
      weapon.id !== 'bubble' &&
      weapon.id !== 'splash' &&
      distance > 0.032 &&
      distance < weapon.range - 0.78
    ) {
      const dir = {
        x: (to.x - from.x) / distance,
        y: (to.y - from.y) / distance,
        z: (to.z - from.z) / distance,
      };
      fx.surface(to, dir, weapon.pellets > 1 ? 0.747 : 1, true);
    }
    return;
  }
  for (const code of codes) {
    const { id, head, hard, part } = readContact(code);
    const z = list.get(id);
    if (!z) continue;
    const shape = zedHitSpheres(z.type, z.st);
    const useHead = head && shape.headR > 0;
    const p = { x: z.x, y: z.y + (useHead ? shape.headY : shape.bodyY), z: z.z };
    const socket = part && bossParts(z.type, z.aux).find((sp) => sp.part === part);
    if (socket) partWorld(socket, z.x, z.y, z.z, z.ry, p);
    const radius = socket ? socket.rad : useHead ? shape.headR : shape.bodyR;
    const length = Math.hypot(p.x - from.x, p.y - from.y, p.z - from.z) || 1;
    const dir = {
      x: (p.x - from.x) / length,
      y: (p.y - from.y) / length,
      z: (p.z - from.z) / length,
    };
    const error = Math.hypot(to.x - p.x, to.y - p.y, to.z - p.z);
    if (!weapon.melee && error < radius * 1.32 + 0.148) {
      p.x = to.x;
      p.y = to.y;
      p.z = to.z;
    } else {
      p.x -= dir.x * radius * 0.72;
      p.y -= dir.y * radius * 0.72;
      p.z -= dir.z * radius * 0.72;
    }
    const stopped = hard || (z.type === ZT.SHEEP && !sheepLit(z.aux));
    strike(
      z,
      dir,
      head,
      stopped ? 0.48 : 1,
      time,
      weapon.id === 'bubble' || weapon.id === 'splash',
      shooter ? { x: shooter.tx, z: shooter.tz } : undefined,
    );
    const k = weapon.pellets > 1 ? 0.647 : weapon.melee ? 1.06 : head ? 1.13 : 0.91;
    if (stopped) fx.hard(p, dir, k);
    else if (weapon.id !== 'bubble' && weapon.id !== 'splash')
      fx.wound(p, dir, k, head, isPillow(z.type));
  }
}
