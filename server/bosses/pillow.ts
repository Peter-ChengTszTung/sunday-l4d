// Pillow Pile (枕頭山), the splitting boss (chapter 2 or 3). Boss agent B owns this file. docs/boss-contract.md,
// spec: docs/specials-review.zh-hant.html part 3.
//
// A walking heap of duvet. It rolls over survivors (contact crush: PILLOW.crushDmg + a short knockdown, with a
// per-survivor cooldown shared by every pile so four small ones can't chain-lock anyone). At PILLOW.splitAt of its
// spawn health a large or medium pile splits into two of the next size, which scoot apart and each go for a
// different survivor where they can. The smallest die at 0 and release commons. Fire and blasts hurt it x1.5.
//
// Movement: the room's flow-field chase (h.chase). A piece whose own survivor is not the room's pick beelines at
// them while a knee-height line is clear (checked every PILLOW.losEvery s, O(1) a tick), else falls back to h.chase.
import { PLAYER, PSTATE, ZSTATE, ZT, ZTYPES } from '../../shared/constants';
import { BFX, PILLOW } from '../../shared/bosses';
import { cellOf } from '../../shared/level';
import { dist, localX, localZ } from '../../shared/geom';
import { REACH_DY } from '../tuning';
import type { Player, Zombie } from '../types';
import type { BossDef, BossHost } from './types';
import { state } from './kit';

interface PileState {
  /** Health it spawned with (the split threshold is a fraction of it). */ max: number;
  /** Split pending: it does it on its next tick (never inside a blast's loop over the zombies). */ split: boolean;
  /** The survivor (id) this piece goes for; 0 = whoever the room picks. */ tgt: number;
  /** Scooting apart after a split: seconds left and the direction. */ spreadT: number;
  sdx: number;
  sdz: number;
  /** Seconds left sitting still after a crush. */ recover: number;
  /** Knee-height line to `tgt` clear (last check) and seconds to the next check. */ los: boolean;
  losT: number;
  /** Room time of the last feathers event. */ featherT: number;
  /** Beeline stuck check: seconds since the mark, where it stood, seconds of beeline ban left. */ chkT: number;
  spx: number;
  spz: number;
  ban: number;
}

/** Room time each survivor was last crushed (any pile). Player objects are per room, so one map serves all rooms. */
const crushedAt = new WeakMap<Player, number>();

/** Survivors the piles may go for: alive ones the room would target (the Testing Room leaves out bench bots and honours a forced target). */
const candidates = (z: Zombie, h: BossHost): Player[] => h.candidates(z);
const isBench = (h: BossHost, p: Player): boolean => h.benched(p);

/** The survivor fewest other piles are after, nearest first among equals. */
function assign(z: Zombie, h: BossHost): number {
  const list = candidates(z, h);
  if (!list.length) return 0;
  let best: Player | null = null,
    bestS = Infinity;
  for (const p of list) {
    let n = 0;
    for (const o of h.zombies.values())
      if (o !== z && o.bs && isPileType(o.type) && (o.bs as PileState).tgt === p.id) n++;
    const s = n * 1000 + dist(z.x, z.z, p.x, p.z) + Math.abs(p.gy - z.y) * 4;
    if (s < bestS) {
      bestS = s;
      best = p;
    }
  }
  return best ? best.id : 0;
}
const isPileType = (t: number): boolean =>
  t === ZT.PILLOW_L || t === ZT.PILLOW_M || t === ZT.PILLOW_S;

/** An open spot for a split piece about `off` m from (x, z) toward `ang`, trying 8 turns; null if none fits. */
function openSpot(
  h: BossHost,
  x: number,
  y: number,
  zz: number,
  ang: number,
  off: number,
  r: number,
): { x: number; y: number; z: number } | null {
  const L = h.L;
  for (let i = 0; i < 8; i++) {
    const a = ang + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 4);
    const px = x + Math.cos(a) * off,
      pz = zz + Math.sin(a) * off;
    if (!L.inBounds(cellOf(px), cellOf(pz))) continue;
    const n = L.nodeAt(px, y, pz);
    if (L.blocked(n, h.doors)) continue;
    const py = L.heightAt(n, px, pz);
    if (Math.abs(py - y) > REACH_DY || L.boxBlocked(px, py, pz, r, h.doors)) continue;
    if (!h.los(x, y + 0.5, zz, px, py + 0.5, pz)) continue; // not through a wall
    return { x: px, y: py, z: pz };
  }
  return null;
}

/** Split `z` into two of the next size (it is removed without a death), spread apart. */
function split(z: Zombie, h: BossHost): void {
  const child = z.type + 1,
    r = ZTYPES[child].radius,
    off = r + 0.6;
  h.fx(z, BFX.SPLIT, z.x, z.y, z.z, z.type, 2);
  h.remove(z);
  // Out to its sides (right and left of where it faces), so the pieces fan out across the survivors' view.
  const side = Math.atan2(localZ(0, z.ry, 1, 0), localX(0, z.ry, 1, 0));
  for (const ang of [side, side + Math.PI]) {
    const at = openSpot(h, z.x, z.y, z.z, ang, off, r) ?? { x: z.x, y: z.y, z: z.z };
    h.spawn(child, at.x, at.y, at.z, z);
  }
}

/** Roll over anyone in contact (once per survivor per PILLOW.crushCd across every pile). Returns true if it crushed. */
function crush(z: Zombie, h: BossHost): boolean {
  const reach = ZTYPES[z.type].radius + PLAYER.radius + PILLOW.crushReach;
  for (const p of h.players.values()) {
    if (p.st === PSTATE.DEAD || isBench(h, p)) continue;
    if (Math.abs(p.gy - z.y) > REACH_DY || dist(z.x, z.z, p.x, p.z) > reach) continue;
    if (h.time - (crushedAt.get(p) ?? -1e9) < PILLOW.crushCd) continue;
    if (p.st === PSTATE.ALIVE && p.kdT > 0) continue; // already flat (something else knocked them): no pile-on
    crushedAt.set(p, h.time);
    h.damagePlayer(p, PILLOW.crushDmg, z.x, z.z);
    if (p.st === PSTATE.ALIVE) h.knockdown(p, PILLOW.crushKnock, z.x, z.z, PILLOW.crushPush);
    h.fx(z, BFX.CRUSH, z.x, z.y, z.z, p.id);
    h.face(z, p.x, p.z);
    z.target = p.id;
    return true;
  }
  return false;
}

/** Walk one tick toward its own survivor (beeline while the knee-height line is clear) or the room's pick. */
function walk(z: Zombie, s: PileState, h: BossHost, dt: number): void {
  let tgt = s.tgt ? h.players.get(s.tgt) : undefined;
  if (!tgt || tgt.st !== PSTATE.ALIVE || isBench(h, tgt)) {
    s.tgt = assign(z, h);
    tgt = s.tgt ? h.players.get(s.tgt) : undefined;
    s.losT = 0;
  }
  if (s.ban > 0) s.ban -= dt;
  if (tgt && s.ban <= 0) {
    s.losT -= dt;
    if (s.losT <= 0) {
      s.losT = PILLOW.losEvery;
      s.los =
        Math.abs(tgt.gy - z.y) < REACH_DY &&
        h.target(z) !== tgt &&
        h.los(z.x, z.y + 0.4, z.z, tgt.x, tgt.gy + 0.4, tgt.z);
    }
    if (s.los) {
      let dx = tgt.x - z.x,
        dz = tgt.z - z.z;
      const d = Math.hypot(dx, dz) || 1;
      dx /= d;
      dz /= d;
      // Keep off the other piles (a handful at most; the room's own steering does this in h.chase).
      const R = ZTYPES[z.type].radius;
      for (const o of h.zombies.values()) {
        if (o === z || !isPileType(o.type)) continue;
        const ox = z.x - o.x,
          oz = z.z - o.z,
          od = Math.hypot(ox, oz),
          min = R + ZTYPES[o.type].radius + 0.2;
        if (od > 1e-3 && od < min) {
          const k = ((min - od) / min) * 1.5;
          dx += (ox / od) * k;
          dz += (oz / od) * k;
        }
      }
      const k = Math.hypot(dx, dz) || 1,
        step = Math.min(z.speed * dt, Math.max(0, d - 0.1));
      h.moveBy(z, (dx / k) * step, (dz / k) * step);
      h.face(z, tgt.x, tgt.z);
      z.st = ZSTATE.RUN;
      z.target = tgt.id;
      // Stuck on a corner or prop while beelining: let the flow field have it for a while.
      s.chkT += dt;
      if (s.chkT >= 1) {
        if (dist(z.x, z.z, s.spx, s.spz) < 0.4 && d > 1.5) {
          s.ban = 2;
          s.los = false;
        }
        s.chkT = 0;
        s.spx = z.x;
        s.spz = z.z;
      }
      return;
    }
  }
  s.chkT = 0;
  s.spx = z.x;
  s.spz = z.z;
  h.chase(z, dt, 1, tgt); // the flow field toward its own survivor (the room's pick if it has none)
}

export const pillow: BossDef = {
  types: [ZT.PILLOW_L, ZT.PILLOW_M, ZT.PILLOW_S],

  spawn(z, h, parent) {
    const s: PileState = {
      max: z.hp,
      split: false,
      tgt: 0,
      spreadT: 0,
      sdx: 0,
      sdz: 0,
      recover: 0,
      los: false,
      losT: 0,
      featherT: -9,
      chkT: 0,
      spx: z.x,
      spz: z.z,
      ban: 0,
    };
    z.bs = s;
    z.aux = 0;
    if (parent) {
      // A split piece: scoot away from where the parent stood, then go for a survivor no other piece has.
      let dx = z.x - parent.x,
        dz = z.z - parent.z,
        d = Math.hypot(dx, dz);
      if (d < 0.05) {
        const a = Math.random() * Math.PI * 2;
        dx = Math.cos(a);
        dz = Math.sin(a);
        d = 1;
      }
      s.sdx = dx / d;
      s.sdz = dz / d;
      s.spreadT = PILLOW.spreadTime;
      z.dormant = false;
      z.ry = Math.atan2(-s.sdx, -s.sdz);
    }
    s.tgt = assign(z, h);
    z.target = s.tgt;
  },

  tick(z, h, dt) {
    const s = state<PileState>(z);
    z.aux = 0;
    if (s.split) {
      split(z, h);
      return;
    }
    if (z.dormant) {
      // Asleep (a Testing Room `asleep` spawn): wake when someone comes close.
      for (const p of h.standing())
        if (dist(z.x, z.z, p.x, p.z) < 10 && Math.abs(p.gy - z.y) < REACH_DY) {
          z.dormant = false;
          break;
        }
      if (z.dormant) {
        z.st = ZSTATE.IDLE;
        return;
      }
    }
    if (s.spreadT > 0) {
      s.spreadT -= dt;
      h.moveBy(z, s.sdx * PILLOW.spreadSpeed * dt, s.sdz * PILLOW.spreadSpeed * dt);
      z.st = ZSTATE.RUN;
      return;
    }
    if (s.recover > 0) {
      s.recover -= dt;
      z.st = ZSTATE.ATTACK;
      return;
    }
    if (crush(z, h)) {
      s.recover = PILLOW.crushRecover;
      z.st = ZSTATE.ATTACK;
      return;
    }
    walk(z, s, h, dt);
  },

  damage(z, dmg, hit, by, h) {
    const s = state<PileState>(z);
    const hot = hit.kind === 'fire' || hit.kind === 'blast';
    if (h.time - s.featherT >= PILLOW.featherEvery) {
      s.featherT = h.time;
      h.fx(
        z,
        BFX.FEATHERS,
        z.x,
        z.y + ZTYPES[z.type].scale * 0.6,
        z.z,
        by ? by.id : 0,
        hot ? 1 : 0,
      );
    }
    if (s.split) return 0; // splitting this tick: the pieces take the next hits
    const d = hot ? dmg * PILLOW.fireMul : dmg;
    if (z.type !== ZT.PILLOW_S) {
      const at = s.max * PILLOW.splitAt;
      if (z.hp - d <= at) {
        s.split = true;
        return Math.max(0, z.hp - at);
      } // overkill doesn't carry into the pieces
    }
    return d;
  },

  // Frozen in the Testing Room: a split already owed still happens (damage holds it at the threshold until then).
  frozen(z, h) {
    if (state<PileState>(z).split) split(z, h);
  },

  died(z, _by, h) {
    if (z.type === ZT.PILLOW_S) {
      const [lo, hi] = PILLOW.release;
      const n = lo + Math.floor(Math.random() * (hi - lo + 1));
      const made = h.spawnCommons(n, z.x, z.y, z.z, z);
      h.fx(z, BFX.RELEASE, z.x, z.y, z.z, made);
    }
    for (const o of h.zombies.values()) if (isPileType(o.type)) return;
    h.msg('The Pillow Pile is down!');
  },
};
