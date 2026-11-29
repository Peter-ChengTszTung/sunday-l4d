// Signature bosses: what server and client share (docs/boss-contract.md). Ids, weak-spot hit parts, the
// per-zombie `aux` number they send in ZombieSnap[7], the 'bfx' event's effect ids, and each boss's tuning.
//
// File ownership (phase 2): the boss-contract section (BOSS_TYPE .. bossParts) is the contract, changed only by
// agreement. Each boss's tuning block (SNACKER, NURSE, PILLOW, BELL) and its part geometry rows belong to the
// agent building that boss. Keep this file dependency-free apart from shared/constants.
import { ZT, ZTYPES } from './constants';

// ------------------------------------------------------------------ contract

/** A step's boss (Step.boss, shared/level.ts): which signature boss comes when the step begins. */
export type BossId = 'snacker' | 'nurse' | 'pillow' | 'bell';
/** The zombie type a step's boss spawns as (the Pillow Pile starts at its largest size). */
export const BOSS_TYPE: Record<BossId, number> = { snacker: ZT.SNACKER, nurse: ZT.NURSE, pillow: ZT.PILLOW_L, bell: ZT.BELL };
export const BOSS_IDS = Object.keys(BOSS_TYPE) as BossId[];
/** The BossId of a signature boss type (any Pillow size is 'pillow'), or null. */
export function bossIdOf(type: number): BossId | null {
  if (type === ZT.SNACKER) return 'snacker';
  if (type === ZT.NURSE) return 'nurse';
  if (type === ZT.PILLOW_L || type === ZT.PILLOW_M || type === ZT.PILLOW_S) return 'pillow';
  if (type === ZT.BELL) return 'bell';
  return null;
}

/**
 * ZombieSnap[7] `aux`: a boss's current act (low 4 bits, BACT) and flags (the bits above, per boss). Commons and
 * specials send 0 (omitted on the wire). The client reads parts and overlays from it, so the server must keep it
 * current every tick (Zombie.aux).
 */
export const packAux = (act: number, flags: number): number => (act & 15) + 16 * flags;
export const auxAct = (aux: number): number => (aux | 0) & 15;
export const auxFlags = (aux: number): number => (aux | 0) >> 4;

/** Acts (auxAct), per boss. 0 is always "nothing special" (walking, swinging: ZombieSnap's state says which). */
export const BACT = {
  snacker: { IDLE: 0, /** Belly swelling: the cone is coming (SNACKER.inhaleWindup). */ INHALE_WINDUP: 1, /** Pulling. */ INHALE: 2, /** Someone inside. */ CHEW: 3 },
  nurse: { IDLE: 0, /** Beam on a corpse (BFX.TUCK). */ TUCK: 1, /** Arm back with a sheet. */ THROW_WINDUP: 2 },
  pillow: { IDLE: 0 },
  bell: { IDLE: 0, /** Bell up, clapper out (BELL.raise s). */ RAISE: 1, /** Bell stuck (BELL.jamTime s). */ JAMMED: 2 },
} as const;
/** Flag bits (auxFlags), per boss. */
export const BFLAG = {
  /** Snacker: someone is inside (the belly glows and is a hit part). */ SNACKER_FULL: 1,
  /** Nurse: IV bag i popped is bit (1 << i), i = 0..2. */ NURSE_BAG0: 1,
  /** Nurse: all bags popped, enraged. */ NURSE_ENRAGED: 8,
} as const;

/**
 * Weak-spot hit parts (shot claim `[zid, body, head, part]`, HitInfo.part). 0 = the ordinary head/body spheres.
 * A part is a sphere fixed in the boss's frame; it is only hittable while `bossParts` lists it for the boss's aux.
 */
export const BPART = { NONE: 0, BELLY: 1, BAG0: 2, BAG1: 3, BAG2: 4, CLAPPER: 5 } as const;
/**
 * One weak-spot sphere in a boss's frame, in metres at the type's own scale: `f` forward (the way it faces,
 * yaw `ry` means facing (-sin ry, -cos ry)), `r` to its right, `y` up from its floor, `rad` the radius.
 */
export interface PartSphere { part: number; f: number; r: number; y: number; rad: number }

/** Every part each type can show (scaled by ZTYPES scale); which are live depends on aux (partOn). */
const PARTS: Record<number, PartSphere[]> = {
  // Snacker: the glowing belly, out front under the chest. (Owner: boss agent A.)
  [ZT.SNACKER]: [{ part: BPART.BELLY, f: 0.3, r: 0, y: 0.5, rad: 0.42 }],
  // Nurse: three IV bags on the pole of the cart she pushes ahead of her. (Owner: boss agent A.)
  [ZT.NURSE]: [
    { part: BPART.BAG0, f: 0.62, r: -0.16, y: 0.98, rad: 0.11 },
    { part: BPART.BAG1, f: 0.62, r: 0, y: 1.04, rad: 0.11 },
    { part: BPART.BAG2, f: 0.62, r: 0.16, y: 0.98, rad: 0.11 },
  ],
  // Bell Ringer: the clapper, inside the bell's mouth when it is held up overhead. (Owner: boss agent B.)
  [ZT.BELL]: [{ part: BPART.CLAPPER, f: 0.18, r: 0, y: 1.55, rad: 0.16 }],
};
for (const [type, list] of Object.entries(PARTS)) {
  const s = ZTYPES[+type].scale;
  for (const p of list) { p.f *= s; p.r *= s; p.y *= s; p.rad *= s; }
}
/** Whether part `p` of a boss of `type` is hittable at `aux`. */
function partOn(type: number, aux: number, part: number): boolean {
  const act = auxAct(aux), fl = auxFlags(aux);
  switch (type) {
    case ZT.SNACKER: return part === BPART.BELLY && (fl & BFLAG.SNACKER_FULL) !== 0;
    case ZT.NURSE: return part >= BPART.BAG0 && part <= BPART.BAG2 && (fl & (BFLAG.NURSE_BAG0 << (part - BPART.BAG0))) === 0;
    case ZT.BELL: return part === BPART.CLAPPER && act === BACT.bell.RAISE;
    default: return false;
  }
}
const NONE: readonly PartSphere[] = [];
const scratch: PartSphere[] = [];
/**
 * The weak spots of a zombie of `type` that can be hit now (its aux). Client hitscan (client/src/shots.ts) and the
 * server's claim check (partLive) both use it. Returns a shared scratch list: read it before the next call.
 */
export function bossParts(type: number, aux: number): readonly PartSphere[] {
  const all = PARTS[type];
  if (!all) return NONE;
  scratch.length = 0;
  for (const p of all) if (partOn(type, aux, p.part)) scratch.push(p);
  return scratch;
}
/** True if a claim on `part` of a zombie of `type` at `aux` is believable (server/combat.ts). */
export const partLive = (type: number, aux: number, part: number): boolean => part > 0 && partOn(type, aux, part);
/** World position of part sphere `p` of a boss at (x, y, z) facing `ry`, into `out`. */
export function partWorld(p: PartSphere, x: number, y: number, z: number, ry: number, out: { x: number; y: number; z: number }): typeof out {
  const fx = -Math.sin(ry), fz = -Math.cos(ry);
  // Right of facing (fx, fz) is (-fz, fx).
  out.x = x + fx * p.f - fz * p.r; out.y = y + p.y; out.z = z + fz * p.f + fx * p.r;
  return out;
}

/**
 * Boss effects: the 'bfx' event ['bfx', zid, fx, x, y, z, a, b]. (x, y, z) is where it happens (y: floor height
 * there unless noted); `a`, `b` per effect below (0 when unused). The renderer (client/src/bosses.ts) and the
 * sound (client/src/audio.ts bossFx) both get every one.
 */
export const BFX = {
  // Midnight Snacker
  /** Belly swells, cone lines on the floor. at: the Snacker; a: windup s; b: facing yaw (the cone's axis). */ INHALE_WINDUP: 1,
  /** Pulling now. at: the Snacker; a: seconds it pulls; b: facing yaw. */ INHALE: 2,
  /** Swallowed survivor `a`. at: the Snacker. */ SWALLOW: 3,
  /** Spat survivor `a` out; b: 1 = broken out by damage (Snacker stunned), 0 = time up / let go. at: where they land. */ SPIT: 4,
  /** Belly hit while full: b: 0..1 of SNACKER.bellyBreak dealt so far; a: shooter id. at: the belly. */ BELLY_HIT: 5,
  /** Slap on survivor `a`. at: the Snacker. */ SLAP: 6,
  // Night Nurse
  /** Tucking in a corpse: beam from her to (x, y, z); a: seconds until it stands (NURSE.riseDelay). */ TUCK: 10,
  /** The corpse at (x, y, z) stood back up as zombie id `a`. */ TUCK_RISE: 11,
  /** Sheet thrown at survivor `a` landing in `b` s. at: their position at the throw. */ SHEET_THROW: 12,
  /** IV bag `a` (0..2) popped; b: bags left. at: the bag. */ BAG_POP: 13,
  /** All bags gone: enraged. at: the Nurse. */ ENRAGE: 14,
  // Pillow Pile
  /** Split: a pile of type `a` became `b` piles of the next size. at: the pile. */ SPLIT: 20,
  /** Crushed survivor `a`. at: the pile. */ CRUSH: 21,
  /** Pillow burst open releasing `a` commons. at: the pile. */ RELEASE: 22,
  // Bell Ringer
  /** Bell going up, clapper exposed. at: the Ringer; a: telegraph s (BELL.raise). */ BELL_RAISE: 30,
  /** Slam: a ring expands from (x, y, z) at `a` m/s out to `b` m (BELL.ringSpeed, ringMax). */ BELL_SLAM: 31,
  /** Bell jammed for `a` s (clapper took BELL.jamDmg). at: the Ringer. */ BELL_JAM: 32,
  /** Jam over. at: the Ringer. */ BELL_UNJAM: 33,
  /** Clapper hit: b: 0..1 of BELL.jamDmg so far; a: shooter id. at: the clapper. */ CLAPPER_HIT: 34,
  /** Sweep on survivor `a`. at: the Ringer. */ SWEEP: 35,
  /** Mini-horde called (every BELL.summonEvery slams): a = walkers. at: the Ringer. */ SUMMON: 36,
} as const;

// ------------------------------------------------------------------ tuning (one block per boss, owned by its agent)
// Health: ZTYPES `hp` (4 survivors, Normal), scaled by server/bosses/index.ts bossHp like the Brute.

/** Midnight Snacker (boss agent A). Metres, seconds, hp, m/s. */
export const SNACKER = {
  inhaleWindup: 1.2, inhaleTime: 2.2, inhaleRange: 8, /** Cone half-angle (rad). */ inhaleHalf: 0.5, pull: 4, inhaleCd: 10,
  swallowDist: 1.5, digestDps: 6, /** Damage teammates deal to the full belly to free the one inside. */ bellyBreak: 150,
  spitStun: 2, /** x damage for shots from inside. */ insideMul: 3, holdMax: 6, slapKnock: 10,
};
/** Night Nurse (boss agent A). */
export const NURSE = {
  tuckEvery: 5, tuckRange: 10, riseDelay: 1.5, /** Corpses older than this (s) can't be tucked in. */ corpseAge: 8,
  sheetRange: 15, sheetTime: 3, sheetCd: 9, sheetFlight: 0.7, sheetWindup: 0.6,
  bagHp: 150, /** Revive speed multiplier by bags popped (index 0..3); 0 = no revives at all. */ revive: [1, 0.7, 0.4, 0] as readonly number[],
  enragedSpeed: 1.25, enragedDmg: 30,
};
/** Pillow Pile (boss agent B). Sizes and speeds are ZTYPES pillowL/M/S. */
export const PILLOW = {
  crushDmg: 25, crushKnock: 1, /** Fire and blast damage multiplier. */ fireMul: 1.5, release: [4, 6] as readonly [number, number],
};
/** Bell Ringer (boss agent B). */
export const BELL = {
  every: 6, raise: 1.5, ringSpeed: 10, ringMax: 18, /** Ring thickness (m): a survivor within this of the front is hit. */ ringWidth: 1.2,
  slamDmg: 20, knock: 1.2, summonEvery: 3, summonSize: 8,
  clapperMul: 3, jamDmg: 300, jamTime: 5, sweepDmg: 30,
};
