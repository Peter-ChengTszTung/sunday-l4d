// Small helpers shared by the boss modules (phase 1 scaffolding; extend in your own module rather than here).
import { PSTATE, ZSTATE, ZTYPES } from '../../shared/constants';
import { REACH_DY } from '../tuning';
import type { Player, Zombie } from '../types';
import type { BossHost } from './types';

/** The module state on `z.bs`, typed. */
export const state = <T>(z: Zombie): T => z.bs as T;

/**
 * Plain chase-and-swing for one tick: chase the room's pick and, within ZTYPES range on its floor, swing for `dmg`
 * (default ZTYPES dmg) every ZTYPES cd s, shoving the victim back at `kb` m/s. Uses z.t (swing clock), z.hitDone.
 * Returns the survivor it hit this tick, if any.
 */
export function meleeTick(
  z: Zombie,
  h: BossHost,
  dt: number,
  dmg = ZTYPES[z.type].dmg,
  kb = 10,
): Player | null {
  const T = ZTYPES[z.type];
  if (z.st === ZSTATE.ATTACK) {
    z.t -= dt;
    const v = h.players.get(z.target);
    if (v) h.face(z, v.x, v.z);
    let hit: Player | null = null;
    if (!z.hitDone && z.t <= T.cd - 0.35) {
      z.hitDone = true;
      if (
        v &&
        v.st !== PSTATE.DEAD &&
        Math.hypot(v.x - z.x, v.z - z.z) < T.range + 0.6 &&
        Math.abs(v.gy - z.y) < REACH_DY
      ) {
        const up = v.st === PSTATE.ALIVE;
        h.damagePlayer(v, up ? dmg : dmg * 1.5, z.x, z.z);
        if (up && kb > 0) {
          const k = Math.hypot(v.x - z.x, v.z - z.z) || 1;
          h.knockback(v, ((v.x - z.x) / k) * kb, ((v.z - z.z) / k) * kb);
        }
        hit = v;
      }
    }
    if (z.t <= 0) z.st = ZSTATE.RUN;
    return hit;
  }
  const tgt = h.target(z);
  if (tgt && Math.hypot(tgt.x - z.x, tgt.z - z.z) < T.range && Math.abs(tgt.gy - z.y) < REACH_DY) {
    z.st = ZSTATE.ATTACK;
    z.t = T.cd;
    z.hitDone = false;
    z.target = tgt.id;
    h.face(z, tgt.x, tgt.z);
    return null;
  }
  h.chase(z, dt);
  return null;
}
