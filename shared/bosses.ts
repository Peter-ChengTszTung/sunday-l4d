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
  /** Feathers off a hit pile (throttled, PILLOW.featherEvery). at: the pile's middle (y absolute); a: shooter pid; b: 1 = fire/blast. */ FEATHERS: 23,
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
  /** Telegraph (s), pull time (s), cone reach (m), cone half-angle (rad, about 29 degrees), drag speed (m/s), cooldown (s). */
  inhaleWindup: 1.2, inhaleTime: 2.2, inhaleRange: 8, inhaleHalf: 0.5, pull: 4, inhaleCd: 10,
  /** First inhale this long after it arrives (s); it only starts one with its target in sight within this (m). */ firstInhale: 3, inhaleStart: 7,
  /** Pull resend period (s): each 'pull' lasts twice this, so a dropped refresh never stalls the drag. */ pullRefresh: 0.2,
  /** Centre to centre (m), on its floor. */ swallowDist: 1.5,
  /** Digest: dps (quiet), dealt in chunks every digestEvery s. */ digestDps: 6, digestEvery: 0.5,
  /** Belly damage (teammates' belly hits + shots from inside at insideMul) that frees the one inside. Also comes off its health. */ bellyBreak: 150,
  spitStun: 2, /** x damage for shots from inside. */ insideMul: 3, holdMax: 6,
  /** Spat out: shoved forward (m/s). Turning toward the rescuers while chewing (rad/s). */ spitPush: 5, chewTurn: 1.5,
  /** Slap knockback (m/s; damage is ZTYPES dmg 20). */ slapKnock: 10,
  /** Cheese guard: after this long with no walkable way to anyone (s), damage taken x stuckMul. */ stuckAfter: 3, stuckMul: 0.25,
};
/** Night Nurse (boss agent A). */
export const NURSE = {
  /**
   * Her revives (tucking a dead common back in): seconds between tucks by IV bags popped (index 0..2). Three popped:
   * no more tucks. This is the spec's "每爆一包，救人速度變慢": it is her patients, not the survivors' revives
   * (she sets no BossDef.reviveMul).
   */
  tuckEvery: [5, 7.5, 11] as readonly number[],
  /** First tuck no sooner than this after she arrives (s). */ firstTuck: 2,
  tuckRange: 10, riseDelay: 1.5, /** Corpses older than this (s) can't be tucked in. */ corpseAge: 8,
  /** Sheet: reach (m), never at someone closer than sheetMin (she swings instead), seconds on, cooldown, flight, arm-back telegraph. */
  sheetRange: 15, sheetMin: 3, sheetTime: 3, sheetCd: 8, sheetFlight: 0.7, sheetWindup: 0.6,
  /** First sheet no sooner than this after she arrives (s). */ firstSheet: 4,
  /** It lands where they stood at the throw: still within this (m) when it lands = covered (step aside to dodge). */ sheetHit: 1.8,
  bagHp: 150,
  /** Melee knockback (m/s) calm and enraged; damage is ZTYPES dmg 15, enragedDmg once all bags are gone. */ knock: 6, enragedKnock: 10,
  enragedSpeed: 1.25, enragedDmg: 30,
  /** Cheese guard: after this long with no walkable way to anyone (s), damage taken (bags too) x stuckMul. */ stuckAfter: 3, stuckMul: 0.25,
};
/**
 * Pillow Pile (boss agent B). Sizes, speeds and health are ZTYPES pillowL/M/S (2400 / 1200 / 600 at 4 survivors,
 * Normal). A pile splits into two of the next size when it falls to `splitAt` of the health it spawned with, so the
 * whole fight is 1200 + 2 x 600 + 4 x 600 = 4800 damage (the spec's total). The smallest die at 0 and release commons.
 */
export const PILLOW = {
  /** Contact crush: damage, seconds knocked flat, push (m/s) away from the pile. */ crushDmg: 25, crushKnock: 1, crushPush: 5,
  /** Seconds before the same survivor can be crushed again by ANY pile (four smalls can't chain-lock anyone). */ crushCd: 3,
  /** Contact reach past the two radii (m). */ crushReach: 0.15,
  /** Seconds a pile sits still after a crush (the flop). */ crushRecover: 0.5,
  /** Fire and blast damage multiplier. */ fireMul: 1.5,
  /** Commons the smallest pile releases when it dies [min, max]. */ release: [4, 6] as readonly [number, number],
  /** Fraction of its spawn health at which a large or medium pile splits. */ splitAt: 0.5,
  /** Seconds the new pieces scoot apart (no crush meanwhile), and how fast (m/s). */ spreadTime: 0.5, spreadSpeed: 3.5,
  /** Feathers on hit (BFX.FEATHERS): at most one per pile this often (s). */ featherEvery: 0.25,
  /** Seconds between knee-height line-of-sight checks toward its own survivor (each piece chases a different one). */ losEvery: 0.3,
};
/** Bell Ringer (boss agent B). */
export const BELL = {
  /** Seconds from one raise to the next, the raise telegraph (clapper out), and the flop after a slam. */ every: 6, raise: 1.5, recover: 0.6,
  /** First raise this long after it arrives. */ first: 2.5,
  ringSpeed: 10, ringMax: 18, /** Ring thickness (m): a survivor within this of the front is hit. */ ringWidth: 1.2,
  slamDmg: 20, knock: 1.2, /** Knockdown push (m/s) away from the bell. */ push: 5,
  /** Only raises when a survivor is within this (m) on its floor. */ raiseRange: 16,
  /** Airborne: feet this far above the floor (m) when the ring reaches you. */ airborne: 0.3,
  /** Cover: the line from the bell to you at this height (m) above each floor (knee) is blocked. */ knee: 0.45,
  /** The ring stays on its floor: survivors more than this (m) above or below it are not touched (platforms). */ floorDy: 0.8,
  summonEvery: 3, summonSize: 8,
  clapperMul: 3, jamDmg: 300, jamTime: 5, sweepDmg: 30,
};
