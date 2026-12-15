// Client claim validation: shots, swings, grenade landings and shoves. Survivors report what they
// hit; these checks keep the claims honest (weapon owned, shot clock, range, sight, cone) before
// the room applies damage. Free functions over the narrow CombatHost the Room implements.
import {
  PLAYER,
  WEAPONS,
  shotDamage,
  blastPower,
  blastRadius,
  blastDamage,
  ZTYPES,
  ZT,
  ZSTATE,
  PSTATE,
  CHARGER,
  SNATCHER,
  LEAPER,
  PUFFER,
  PIGGY,
  BUBBLE,
  FEAT,
  shoveReaches,
  isCommon,
  armoredFront,
  TINPOT_FRONT,
  zedHitSpheres,
  meleeDamage,
  shoveFatigue,
  shoveCooldown,
  isBoss,
  isRooter,
  type BlastDef,
  type WeaponDef,
} from '../shared/constants';
import { partLive, partWorld, bossParts, BPART } from '../shared/bosses';
import { QUIET } from '../shared/quests';
import type { Level } from '../shared/level';
import { type ClientMsg, type GameEvent, type ShotEvent, recordContact } from '../shared/protocol';
import { r2, EYE, shotEyeY, REACH_DY, BLAST_FF, GRABBER } from './tuning';
import type { HitInfo, Player, Zombie } from './types';
import type { Traps } from './traps';

/** What claim validation needs from the room (Room implements it). */
export interface CombatHost {
  readonly time: number;
  readonly state: 'play' | 'won' | 'lost';
  readonly L: Level;
  /** Open-door bitmask (for sight through doorways). */
  readonly doors: number;
  readonly zombies: Map<number, Zombie>;
  readonly players: Map<number, Player>;
  readonly events: GameEvent[];
  /** Dev server or Testing Room: weapons may be fired without having been picked up (debug gives, bots). */
  readonly anyWeapon: boolean;
  /** Eye-to-eye sight between things standing at floor heights ay and by. */
  sight(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean;
  /** `hit`: how (HitInfo: kind, weak-spot part, source, from inside); bosses and specials scale damage by it. */
  damageZombie(
    z: Zombie,
    dmg: number,
    by: Player | null,
    head: boolean,
    hit?: Partial<HitInfo>,
  ): void;
  damagePlayer(
    p: Player,
    dmg: number,
    sx: number,
    sz: number,
    quiet?: boolean,
    scaled?: boolean,
  ): void;
  alertNear(x: number, y: number, z: number, radius: number): void;
  addFire(x: number, y: number, z: number, by: Player): void;
  addLure(x: number, y: number, z: number, by: Player, w: number): void;
  unpin(p: Player): void;
  /** The boss that has swallowed `p` (shared/bosses: the Snacker), if that is what holds them: they may fire, only at it. */
  swallower(p: Player): Zombie | null;
  /** A survivor's shove reached boss `z` (its module's BossDef.shoved). */
  shoveBoss(z: Zombie, p: Player): void;
  /** Teammate `by` shoved the Night Nurse's sheet off `q`. */
  clearSheet(q: Player, by: Player): void;
  /** Booby traps (server/traps.ts): shots, swings and blasts that reach one. */
  readonly traps: Traps;
  // --- chapter 5 (docs/ch5-contract.md)
  /** The zombie rooting `p` (isRooter: an Under-Bed), if that is what holds them: unlike any other hold, they may fire, swing, throw and shove freely. */
  rooter(p: Player): Zombie | null;
  /** `p` carries a quest item (server/quests.ts): they may fire only their sidearm. */
  carrying(p: Player): boolean;
  /** A survivor's shove reached `z`: true if it is a module-driven special and its module dealt with it (no stagger, no damage). */
  shoveSpecial(z: Zombie, p: Player): boolean;
  // --- chapter 6 (docs/ch6-contract.md)
  /** `p` is seated on an active Dream Wheel ride (PSTATUS.RIDE). */
  riding(p: Player): boolean;
  /** Bubble Gun hit: float a common in ZSTATE.BUBBLE or pop/chill a special. */
  bubbleZombie(z: Zombie, p: Player): void;
  /** Rubber Duck decoy throw landed. */
  addDuck(x: number, y: number, z: number, yaw: number, by: Player, w: number): void;
  /** Splash Turret water cone: wet push zombies, wash puddles/fires/goo, and splash-drown over F.WATER. */
  splashCone(p: Player, wp: WeaponDef, e: [number, number, number] | null): void;
  /** Report a discrete noise spike to an active `quiet` step. */
  quietSpike(amount: number, x?: number, y?: number, z?: number): void;
}

/** The Snatcher lassoing `p`, if that is what holds them (not a Charger or a Piggyback). */
function snatcherOf(room: CombatHost, p: Player): Zombie | null {
  const z = p.pinned ? room.zombies.get(p.pinned) : undefined;
  return z && z.type === ZT.SNATCHER && z.st === ZSTATE.PIN && z.target === p.id ? z : null;
}
/**
 * Self-clear: a lassoed survivor may still fire and shove for SNATCHER.selfClear s after the grab
 * (plus `lag` for the trip here), and shove whenever the Snatcher is within reach in front of them.
 */
function selfClear(room: CombatHost, p: Player, shove: boolean): boolean {
  const z = snatcherOf(room, p);
  if (!z) return false;
  if (z.pinT < SNATCHER.selfClear + SNATCHER.lag) return true;
  return (
    shove &&
    Math.abs(z.y - p.gy) <= REACH_DY &&
    shoveReaches(z.x - p.x, z.z - p.z, p.ry, ZTYPES[z.type].radius)
  );
}

export function onFire(room: CombatHost, p: Player, m: Extract<ClientMsg, { t: 'f' }>): void {
  const wi = m.w | 0,
    wp = WEAPONS[wi];
  // Pinned (a Charger, a lasso, a rider): no shooting, except a lassoed survivor's self-clear window
  // (never a throw). Down: the sidearm only.
  const downShot = p.st === PSTATE.DOWN && wi === p.sidearm;
  if (!wp || (p.st !== PSTATE.ALIVE && !downShot) || room.state !== 'play' || p.kdT > 0) return;
  // Swallowed (a Snacker): still firing, but only into what has them (HitInfo.inside).
  const gut = p.pinned ? room.swallower(p) : null;
  // Rooted (an Under-Bed has their ankle): hands free, so nothing here stops them.
  if (
    p.pinned &&
    !room.rooter(p) &&
    (wp.slot === 'throw' || wp.blast || !(gut || selfClear(room, p, false)))
  )
    return;
  // Carrying a drum: the sidearm only.
  if (room.carrying(p) && wi !== p.sidearm) return;
  // A mounted gun only from its seat; otherwise the pistol and weapons this player actually picked up (dev servers allow debug gives).
  if (wp.slot === 'mount') {
    if (room.L.def.mounts[p.mount]?.kind !== wp.id) return;
  } else if (
    wi !== 0 &&
    wi !== p.primary &&
    wi !== p.sidearm &&
    wi !== p.melee &&
    !(p.thr[wi] > 0) &&
    !room.anyWeapon
  )
    return;
  const e = Array.isArray(m.e) && m.e.length === 3 && m.e.every(Number.isFinite) ? m.e : null;
  /** Remember a thrown or launched grenade until its landing claim ('g'): where, when and with what it left. */
  const pushNade = () => {
    p.nades.push({
      x: p.x,
      y: shotEyeY(p),
      z: p.z,
      t: room.time,
      w: wi,
      seq: (m.n ?? 0) | 0,
      ex: e ? e[0] : p.x,
      ez: e ? e[2] : p.z,
    });
    // A rocket pod's salvo can have a dozen in the air at once.
    if (p.nades.length > 24) p.nades.shift();
  };
  if (wp.slot === 'throw') {
    // A throw is its own action (no shot clock): one of that kind is spent; what it does waits for the landing claim ('g').
    if (p.thr[wi] > 0) p.thr[wi]--;
    if (e) room.events.push(['shot', p.id, wi, r2(e[0]), r2(e[1]), r2(e[2])]);
    pushNade();
    return;
  }
  // Shot clock: scheduled from the previous accepted shot rather than reset to "now", so ordinary
  // jitter (bursts within about 0.35 s) doesn't drop real shots; a longer lag spike can still lose
  // some. Sustained rate is capped at 1.25x the weapon's own; an idle gap banks at most 0.25 s;
  // a weapon swap needs 0.25 s (the client spends 0.3 s) and each weapon keeps its own clock, so
  // alternating weapons can't beat either weapon's rate.
  const gap = wi === p.fireW ? wp.rate * 0.8 : 0.25;
  const clock = Math.max(
    p.lastFire + gap,
    (p.shotAt[wi] ?? -1e9) + wp.rate * 0.8,
    room.time - 0.25,
  );
  if (clock > room.time + 0.1) return;
  p.lastFire = clock;
  p.fireW = wi;
  p.shotAt[wi] = clock;
  // Keep the shot before deaths and boss responses. Only validated contacts
  // are appended as cosmetic information for teammates before the next tick.
  const shot: ShotEvent | null = e ? ['shot', p.id, wi, r2(e[0]), r2(e[1]), r2(e[2])] : null;
  if (shot) room.events.push(shot);
  // A swing is quiet: it wakes nobody.
  if (wp.melee) {
    if (!gut) room.traps.swing(p, wp.range);
    if (Array.isArray(m.h)) meleeHits(room, p, wp, m.h, gut, shot);
    return;
  }
  room.alertNear(p.x, p.gy, p.z, 22);
  const qSpike = QUIET.spikes[wp.id];
  if (qSpike) room.quietSpike(qSpike, p.x, p.gy, p.z);
  if (wp.id === 'splash') {
    room.splashCone(p, wp, e);
    return;
  }
  if (wp.blast) {
    // Damage waits for the impact claim ('g'); remember where it was fired from.
    pushNade();
    return;
  }
  // Where the bullet stopped: an alarm car or a nightlight there takes the hit.
  if (e && !gut) room.traps.shot(p, e[0], e[1], e[2], wp.range);
  if (!Array.isArray(m.h)) return;
  if (wp.pierce > 1 && !gut) {
    pierceHits(room, p, wi, m.h, e, shot);
    return;
  }
  let budget = wp.pellets;
  // A shot may claim a zombie twice (body/head, and a boss weak spot: [id, hits, 0, part]).
  for (const h of m.h.slice(0, wp.pellets * 2)) {
    if (!Array.isArray(h) || budget <= 0) continue;
    const z = room.zombies.get(h[0] | 0);
    if (!z || (gut && z !== gut)) continue;
    const part = gut ? 0 : claimPart(room, p, z, h[3], wp.range);
    if (part) {
      h[2] = 0;
    } // a weak-spot entry carries body hits only
    const nb = Math.max(0, Math.min(budget, h[1] | 0));
    budget -= nb;
    const nh = Math.max(0, Math.min(budget, h[2] | 0));
    budget -= nh;
    if (nb + nh === 0) continue;
    const d = Math.hypot(z.x - p.x, z.z - p.z, z.y - p.gy);
    if (d > wp.range + 4) continue;
    // Across storeys, the floor between must not be in the way (on one floor, claims stay trusted as before, so lag never eats hits).
    if (
      Math.abs(z.y - p.gy) > REACH_DY &&
      !room.L.hasLOS(p.x, shotEyeY(p), p.z, z.x, z.y + 0.6, z.z, room.doors) &&
      !room.L.hasLOS(
        p.x,
        shotEyeY(p),
        p.z,
        z.x,
        z.y + zedHitSpheres(z.type, z.st).headY,
        z.z,
        room.doors,
      )
    )
      continue;
    // A Tinpot's front takes only a share of the bullet.
    const front = armoredFront(z.type, z.st, z.ry, z.x, z.z, p.x, p.z);
    // A Hardhat's helmet rings and the head hit counts as a body hit (headMult 1 already; no headshot credit).
    const helmet = nh > 0 && helmeted(z.type);
    recordContact(shot, z.id, nh > 0, front || helmet, gut ? BPART.BELLY : part);
    if (front || helmet) room.events.push(['clang', z.id]);
    // Falloff from the server's view of the distance; the slack above stays at the range floor.
    room.damageZombie(
      z,
      shotDamage(wp, z.type, nb, nh, Math.min(d, wp.range)) * (front ? TINPOT_FRONT : 1),
      p,
      nh > 0 && !front && !helmet,
      { kind: 'bullet', part: gut ? BPART.BELLY : part, sx: p.x, sz: p.z, inside: !!gut, w: wi },
    );
    if (wp.id === 'bubble' && z.hp > 0) room.bubbleZombie(z, p);
  }
}

/** A common whose headshots count for nothing (ZombieDef.noHead: the Hardhat). */
const helmeted = (type: number): boolean => isCommon(type) && !!ZTYPES[type].noHead;
const partAt = { x: 0, y: 0, z: 0 },
  partHs = { headY: 0, headR: 0, bodyY: 0, bodyR: 0 };
/**
 * The weak-spot part a hit claim names (its 4th entry), if that part of `z` can be hit now (shared/bosses.ts partLive)
 * and `p` could plausibly have hit it: its sphere (partWorld) within `range` (plus slack) and in sight of their eye,
 * and not hidden behind the boss's own body or head from where they stand (the client's hitscan takes the nearest
 * sphere; the server's are shrunk and given 0.5 m for lag). Else 0: the hits count as body hits. A swallowed
 * shooter's belly hits never come here (onFire).
 */
function claimPart(room: CombatHost, p: Player, z: Zombie, v: unknown, range: number): number {
  const part = typeof v === 'number' ? v | 0 : 0;
  if (part <= 0 || !partLive(z.type, z.aux, part)) return 0;
  const ps = bossParts(z.type, z.aux).find((q) => q.part === part);
  if (!ps) return 0;
  const w = partWorld(ps, z.x, z.y, z.z, z.ry, partAt),
    ey = shotEyeY(p);
  const dx = w.x - p.x,
    dy = w.y - ey,
    dz = w.z - p.z,
    d = Math.hypot(dx, dy, dz);
  if (d > range + 4) return 0;
  if (d > 0.01) {
    const hs = zedHitSpheres(z.type, z.st, partHs),
      ux = dx / d,
      uy = dy / d,
      uz = dz / d;
    /** Where the ray from the eye toward the part enters a sphere (Infinity if it misses). */
    const enter = (cy: number, r: number): number => {
      const ox = z.x - p.x,
        oy = cy - ey,
        oz = z.z - p.z,
        tc = ox * ux + oy * uy + oz * uz,
        d2 = ox * ox + oy * oy + oz * oz - tc * tc;
      return tc < 0 || d2 > r * r ? Infinity : tc - Math.sqrt(r * r - d2);
    };
    if (
      Math.min(enter(z.y + hs.bodyY, hs.bodyR * 0.8), enter(z.y + hs.headY, hs.headR * 0.8)) <
      d - ps.rad - 0.5
    )
      return 0;
  }
  return room.L.hasLOS(p.x, ey, p.z, w.x, w.y, w.z, room.doors) ? part : 0;
}

/**
 * A piercing bullet: up to `pierce` distinct zombies, one hit each. Checked nearest first:
 * every one in range; the ones after the first in line of sight and inside a lane around the
 * shooter -> end-point line. The bullet stops at a Brute.
 */
function pierceHits(
  room: CombatHost,
  p: Player,
  wi: number,
  claims: unknown[],
  e: [number, number, number] | null,
  shot: ShotEvent | null,
): void {
  const wp = WEAPONS[wi];
  const seen = new Set<number>();
  const hits: { z: Zombie; head: boolean; d: number; part: number }[] = [];
  for (const h of claims.slice(0, wp.pierce)) {
    if (!Array.isArray(h)) continue;
    const z = room.zombies.get(h[0] | 0);
    const nb = Math.max(0, h[1] | 0),
      nh = Math.max(0, h[2] | 0);
    if (!z || seen.has(z.id) || nb + nh === 0) continue;
    seen.add(z.id);
    const part = claimPart(room, p, z, h[3], wp.range);
    hits.push({ z, head: nh > 0 && !part, d: Math.hypot(z.x - p.x, z.z - p.z, z.y - p.gy), part });
  }
  hits.sort((a, b) => a.d - b.d);
  if (!hits.length) return;
  // The lane: from the shooter through where the bullet stopped (or the nearest hit).
  let lx = (e ? e[0] : hits[0].z.x) - p.x,
    lz = (e ? e[2] : hits[0].z.z) - p.z;
  let ll = Math.hypot(lx, lz);
  if (ll < 0.5) {
    lx = hits[0].z.x - p.x;
    lz = hits[0].z.z - p.z;
    ll = Math.hypot(lx, lz) || 1;
  }
  lx /= ll;
  lz /= ll;
  for (let i = 0; i < hits.length; i++) {
    const { z, head, d, part } = hits[i];
    if (d > wp.range + 4) break;
    if (i > 0) {
      const ox = z.x - p.x,
        oz = z.z - p.z,
        side = Math.abs(ox * lz - oz * lx);
      if (side > 1.4 + ZTYPES[z.type].radius || ox * lx + oz * lz < -1) continue;
      if (!room.L.hasLOS(p.x, shotEyeY(p), p.z, z.x, z.y + EYE, z.z, room.doors)) break;
    }
    // A Tinpot's front takes a share of even a piercing round and stops it dead.
    if (armoredFront(z.type, z.st, z.ry, z.x, z.z, p.x, p.z)) {
      recordContact(shot, z.id, head, true);
      room.events.push(['clang', z.id]);
      room.damageZombie(
        z,
        shotDamage(wp, z.type, head ? 0 : 1, head ? 1 : 0, Math.min(d, wp.range)) * TINPOT_FRONT,
        p,
        false,
        { kind: 'bullet', sx: p.x, sz: p.z, w: wi },
      );
      break;
    }
    const helmet = head && helmeted(z.type);
    recordContact(shot, z.id, head, helmet, part);
    if (helmet) room.events.push(['clang', z.id]);
    room.damageZombie(
      z,
      shotDamage(wp, z.type, head ? 0 : 1, head ? 1 : 0, Math.min(d, wp.range)),
      p,
      head && !helmet,
      { kind: 'bullet', part, sx: p.x, sz: p.z, w: wi },
    );
    // A boss stops the round (the client's hitscan stops there too).
    if (isBoss(z.type)) break;
  }
}

/**
 * A close-in swing: up to `cleave` distinct zombies, each within reach (plus slack for lag) and
 * inside the swing's cone from where the server has the survivor facing, in line of sight. Survivors
 * of the hit are staggered and shoved back (not the Brute, a Charger or a woken Weeper).
 */
function meleeHits(
  room: CombatHost,
  p: Player,
  wp: WeaponDef,
  claims: unknown[],
  gut: Zombie | null,
  shot: ShotEvent | null,
): void {
  const M = wp.melee!,
    fx = -Math.sin(p.ry),
    fz = -Math.cos(p.ry),
    seen = new Set<number>(),
    wi = WEAPONS.indexOf(wp);
  for (const h of claims.slice(0, M.cleave)) {
    if (!Array.isArray(h)) continue;
    const z = room.zombies.get(h[0] | 0);
    if (!z || seen.has(z.id) || (gut && z !== gut)) continue;
    seen.add(z.id);
    const part = gut
      ? BPART.BELLY
      : claimPart(room, p, z, h[3], M.reach + ZTYPES[z.type].radius + 1);
    // From inside, whatever swallowed you is all around you: no reach or cone to check.
    if (gut) {
      recordContact(shot, z.id, false, false, part);
      room.damageZombie(z, meleeDamage(wp, z.type), p, false, {
        kind: 'melee',
        part,
        sx: p.x,
        sz: p.z,
        inside: true,
        w: wi,
      });
      continue;
    }
    const T = ZTYPES[z.type],
      dx = z.x - p.x,
      dz = z.z - p.z,
      d = Math.hypot(dx, dz);
    if (
      d > M.reach + T.radius + 1 ||
      Math.abs(z.y - p.gy) > REACH_DY ||
      (d > 0.6 && (dx * fx + dz * fz) / d < M.arc - 0.35)
    )
      continue;
    if (!room.sight(p.x, p.gy, p.z, z.x, z.y, z.z)) continue;
    recordContact(shot, z.id, false, false, part);
    // A swing into a rushing Charger levels it (Room.damageZombie: CHARGER.levelMelee x and the stagger).
    room.damageZombie(z, meleeDamage(wp, z.type), p, false, {
      kind: 'melee',
      part,
      sx: p.x,
      sz: p.z,
      w: wi,
    });
    if (z.hp <= 0 || isBoss(z.type) || z.type === ZT.CHARGER || z.type === ZT.WEEPER) continue;
    if (z.st === ZSTATE.BUBBLE) {
      z.bubble = 0;
      if (!isCommon(z.type)) z.bubbleGrace = room.time + BUBBLE.grace;
    }
    const k = d || 1;
    z.stun = isCommon(z.type) ? M.stun : M.stun * 0.5;
    z.st = ZSTATE.STAGGER;
    z.vx = (dx / k) * M.knock;
    z.vz = (dz / k) * M.knock;
  }
}

/**
 * Launcher impact claim. Pairs with the oldest unclaimed grenade, checks the impact is in
 * range of where it was fired and in sight of it (2D, through the grid), then blasts:
 * linear falloff, walls block. Survivors near the centre take a little (BLAST_FF, not scaled by
 * difficulty) and a hop of knockback.
 */
export function onBlast(room: CombatHost, p: Player, m: Extract<ClientMsg, { t: 'g' }>): void {
  if (room.state !== 'play' || p.st === PSTATE.DEAD) return;
  while (p.nades.length && p.nades[0].t < room.time - 6) p.nades.shift();
  // Match the claim to its shell by sequence number, so a dropped 'f' can't shift claims by one.
  const at = m.n ? p.nades.findIndex((q) => q.seq === ((m.n ?? 0) | 0)) : 0;
  if (at < 0) return;
  const n = p.nades.splice(at, 1)[0];
  const wp = n && WEAPONS[n.w],
    B = wp?.blast;
  if (!n || !wp || !B || ![m.x, m.y, m.z].every(Number.isFinite)) return;
  const dx = m.x - n.x,
    dz = m.z - n.z,
    d = Math.hypot(dx, dz);
  if (d > wp.range + 4 || m.y < -1 || m.y > 60) return;
  // Time of flight: the shell can't land sooner than its launch speed allows.
  if (room.time - n.t < d / (B.speed * 1.3) - 0.15) return;
  // It lands near the line it was aimed along (it may stop short on a zombie or wall).
  const ax = n.ex - n.x,
    az = n.ez - n.z,
    al = Math.hypot(ax, az);
  if (al > 1 && (Math.abs(dx * az - dz * ax) / al > 3 || (dx * ax + dz * az) / al > al + 4)) return;
  // Pull the point back off the wall face it struck before the sight checks (lifted off the floor it landed on).
  const k = d > 0.01 ? Math.max(0, d - 0.6) / d : 0;
  const bx = n.x + dx * k,
    bz = n.z + dz * k,
    gb = room.L.groundY(bx, m.y, bz);
  const ay = n.y,
    by = Math.max(gb + 0.3, ay + (m.y - ay) * k);
  if (
    !room.L.hasLOS(n.x, ay, n.z, bx, by, bz, room.doors) &&
    !lobClear(room, n.x, ay, n.z, bx, by, bz)
  )
    return;
  // Throwables: the landing starts a fire, a rattle, or a rubber duck instead of a blast.
  const bSpike = wp.thrown
    ? QUIET.spikes[wp.id]
    : (QUIET.spikes[wp.id + 'Blast'] ?? QUIET.spikes[wp.id]);
  if (bSpike) room.quietSpike(bSpike, bx, gb, bz);
  if (wp.thrown === 'fire') {
    room.addFire(bx, gb, bz, p);
    return;
  }
  if (wp.thrown === 'lure') {
    room.addLure(bx, gb, bz, p, n.w);
    return;
  }
  if (wp.thrown === 'duck') {
    room.addDuck(bx, gb, bz, p.ry, p, n.w);
    return;
  }
  const power = blastPower(B, d);
  room.events.push(['blast', p.id, r2(m.x), r2(m.y), r2(m.z), power]);
  applyBlast(room, p, B, bx, m.y, bz, power);
}

/**
 * Multi-storey maps: a lobbed shell or throw may arc over what the straight line clips (a roof edge,
 * up onto a roof, a counter or a fence just short of where it lands): clear along two legs through an
 * apex above the midpoint, or (a real arc drops steeply at the end) on along the apex height and
 * straight down onto the landing. Flat maps keep the straight-line rule (their walls are sky-high anyway).
 */
function lobClear(
  room: CombatHost,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
): boolean {
  if (room.L.levels === 1) return false;
  const L = room.L,
    o = room.doors;
  const mx = (ax + bx) / 2,
    mz = (az + bz) / 2,
    my = Math.max(ay, by) + Math.min(6, 0.3 * Math.hypot(bx - ax, bz - az));
  if (!L.hasLOS(ax, ay, az, mx, my, mz, o)) return false;
  return (
    L.hasLOS(mx, my, mz, bx, by, bz, o) ||
    (L.hasLOS(mx, my, mz, bx, my, bz, o) && L.hasLOS(bx, my, bz, bx, by, bz, o))
  );
}

/** Blast `B` at (bx, by, bz): zombies in its radius and sight, a nick and a hop for survivors near the centre. */
export function applyBlast(
  room: CombatHost,
  by: Player | null,
  B: BlastDef,
  bx: number,
  y: number,
  bz: number,
  power: number,
): void {
  const R = blastRadius(B, power),
    gb = room.L.groundY(bx, y, bz),
    ly = Math.max(y, gb + 0.3);
  for (const z of [...room.zombies.values()]) {
    const T = ZTYPES[z.type],
      zc = z.y + T.scale * 0.7;
    const zd = Math.max(0, Math.hypot(z.x - bx, zc - y, z.z - bz) - T.radius);
    if (zd > R || !room.L.hasLOS(bx, ly, bz, z.x, Math.max(zc, z.y + 0.3), z.z, room.doors))
      continue;
    if (isCommon(z.type) && zd < R * 0.8) {
      if (z.st === ZSTATE.BUBBLE) z.bubble = 0;
      const a = Math.hypot(z.x - bx, z.z - bz) || 1;
      z.stun = 0.9;
      z.vx = ((z.x - bx) / a) * 8;
      z.vz = ((z.z - bz) / a) * 8;
      z.st = ZSTATE.STAGGER;
    }
    room.damageZombie(z, blastDamage(B, power, zd), by, false, { kind: 'blast', sx: bx, sz: bz });
  }
  for (const q of room.players.values()) {
    if (q.st !== PSTATE.ALIVE || q.pinned || Math.abs(q.gy - gb) > REACH_DY) continue;
    const qd = Math.hypot(q.x - bx, q.z - bz);
    if (qd > R * 0.5) continue;
    const ff = Math.round(BLAST_FF * power * (1 - qd / (R * 0.5)));
    if (ff >= 1) room.damagePlayer(q, ff, bx, bz, false, false);
    if (qd < 0.01) continue;
    room.events.push([
      'kb',
      q.id,
      r2(((q.x - bx) / qd) * 6 * power),
      r2(((q.z - bz) / qd) * 6 * power),
    ]);
  }
  room.alertNear(bx, gb, bz, 30);
  room.traps.blast(bx, y, bz, R, by);
}

export function onShove(room: CombatHost, p: Player): void {
  // Held: only a lassoed survivor's self-clear (see selfClear). Knocked flat: nothing.
  if (
    p.st !== PSTATE.ALIVE ||
    p.kdT > 0 ||
    (p.pinned && !room.rooter(p) && !selfClear(room, p, true))
  )
    return;
  // Fatigue gets the same 0.8 slack as the cooldown, so arrival jitter can't tip it past shoveMax before the client.
  const rest = room.time - p.lastShove,
    fat = shoveFatigue(p.shoveFat, rest / 0.8);
  if (rest < shoveCooldown(fat) * 0.8) return;
  p.lastShove = room.time;
  p.shoveFat = fat + 1;
  const fx = -Math.sin(p.ry),
    fz = -Math.cos(p.ry);
  let hitFloatie = false;
  let contacts: number[] | undefined;
  for (const z of [...room.zombies.values()]) {
    const dx = z.x - p.x,
      dz = z.z - p.z,
      d = Math.hypot(dx, dz);
    const T = ZTYPES[z.type];
    if (d > PLAYER.shoveRange + T.radius || d < 0.001 || Math.abs(z.y - p.gy) > REACH_DY) continue;
    if ((dx * fx + dz * fz) / d < 0.3) continue;
    if (z.type === ZT.FLOATIE) hitFloatie = true;
    // Bosses don't budge (a module may react: BossDef.shoved).
    if (isBoss(z.type)) {
      room.shoveBoss(z, p);
      continue;
    }
    // A module-driven special may take the shove its own way (an Under-Bed under its car lets go and crawls out).
    if (room.shoveSpecial(z, p)) continue;
    // Only the normal shove response below. Boss and special overrides
    // present their own events. A client cannot supply this list.
    (contacts ??= []).push(z.id);
    // A lassoed survivor's shove that reaches their Snatcher knocks it loose (stun first: damageZombie's break check then skips it).
    if (z.type === ZT.SNATCHER && z.st === ZSTATE.PIN && z.target === p.id) {
      z.stun = 1.2;
      z.st = ZSTATE.STAGGER;
      z.vx = z.vz = 0;
      room.unpin(p);
      room.damageZombie(z, 8, p, false, SHOVE(p));
      continue;
    }
    // Shoving the Weeper just makes her angry.
    if (z.type === ZT.WEEPER) {
      room.damageZombie(z, 8, p, false, SHOVE(p));
      continue;
    }
    // A pinning Charger isn't freed by one shove: it counts toward CHARGER.pinBreakDmg.
    if (z.type === ZT.CHARGER && z.st === ZSTATE.PIN) {
      z.pinHit += CHARGER.shovePin - 8;
      room.damageZombie(z, 8, p, false, SHOVE(p));
      continue;
    }
    // Leveled: a shove that meets a rushing Charger drops it (Room.damageZombie does the stagger and the feat).
    if (z.type === ZT.CHARGER && z.st === ZSTATE.CHARGE) {
      room.damageZombie(z, 8, p, false, SHOVE(p));
      continue;
    }
    // A shove interrupts any windup, charge or ring. Chargers are heavy and barely budge; Floaties get a gentle bounce.
    const kick = z.type === ZT.CHARGER ? 3 : z.type === ZT.FLOATIE ? 2 : 9;
    // Deadstop: a Leaper shoved out of its pounce is down for longer (and it can't pounce again straight away).
    const deadstop = z.type === ZT.LEAPER && z.st === ZSTATE.LEAP;
    if (deadstop) room.events.push(['feat', FEAT.DEADSTOP, p.id, z.id]);
    if (z.st === ZSTATE.LEAP) z.leapCd = z.type === ZT.PIGGYBACK ? PIGGY.leapCd : LEAPER.cooldown;
    if (z.st === ZSTATE.BUBBLE) {
      z.bubble = 0;
      if (!isCommon(z.type)) z.bubbleGrace = room.time + BUBBLE.grace;
    }
    // A Tinpot reels for longer: the window to shoot it while its guard is down.
    z.stun = deadstop
      ? LEAPER.deadstopStun
      : z.type === ZT.TINPOT
        ? 1.7
        : z.type === ZT.FLOATIE
          ? 0.4
          : isCommon(z.type)
            ? 1.1
            : 0.7;
    // A shoved Puffer can't burst on its own for a moment, so shove-and-back-off always gets you clear.
    if (z.type === ZT.PUFFER) z.sp = Math.max(z.sp, PUFFER.shoveGrace);
    z.vx = (dx / d) * kick;
    z.vz = (dz / d) * kick;
    z.st = ZSTATE.STAGGER;
    z.dormant = false;
    room.damageZombie(z, 8, p, false, SHOVE(p));
  }
  if (hitFloatie && !p.pinned && p.mount < 0 && !room.riding(p)) {
    room.events.push(['kb', p.id, r2(-fx * 7), r2(-fz * 7)]);
  }
  // Shoving a lassoed or ridden teammate knocks their captor loose; shoving one under a Night Nurse's sheet pulls it off.
  for (const q of room.players.values()) {
    if (q === p || (!q.pinned && !(q.sheetT > 0))) continue;
    const dx = q.x - p.x,
      dz = q.z - p.z,
      d = Math.hypot(dx, dz);
    if (
      q.sheetT > 0 &&
      d <= PLAYER.shoveRange + PLAYER.radius &&
      Math.abs(q.gy - p.gy) <= REACH_DY &&
      (d <= 0.3 || (dx * fx + dz * fz) / d >= 0.3)
    )
      room.clearSheet(q, p);
    if (!q.pinned) continue;
    const z = room.zombies.get(q.pinned);
    if (
      !z ||
      !(GRABBER(z.type) || isRooter(z.type)) ||
      d > PLAYER.shoveRange + PLAYER.radius ||
      Math.abs(q.gy - p.gy) > REACH_DY ||
      (d > 0.3 && (dx * fx + dz * fz) / d < 0.3)
    )
      continue;
    z.stun = 1.2;
    z.st = ZSTATE.STAGGER;
    z.vx = z.vz = 0;
    room.unpin(q);
  }
  room.events.push(contacts ? ['shove', p.id, contacts] : ['shove', p.id]);
}
/** HitInfo for a shove by `p`. */
const SHOVE = (p: Player): Partial<HitInfo> => ({ kind: 'shove', sx: p.x, sz: p.z });
