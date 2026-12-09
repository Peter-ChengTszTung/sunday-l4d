// Signature bosses: what server and client share (docs/boss-contract.md). Ids, weak-spot hit parts, the
// per-zombie `aux` number they send in ZombieSnap[7], the 'bfx' event's effect ids, and each boss's tuning.
//
// File ownership (phase 2): the boss-contract section (BOSS_TYPE .. bossParts) is the contract, changed only by
// agreement. Each boss's tuning block (SNACKER, NURSE, PILLOW, BELL) and its part geometry rows belong to the
// agent building that boss. Keep this file dependency-free apart from shared/constants.
// Chapter 5 (docs/ch5-contract.md) adds the Snorer here, and the Under-Bed's effect ids (BFX 50-53; it is a special,
// but its effects ride the same 'bfx' event).
import { ZT, ZTYPES } from './constants';

// ------------------------------------------------------------------ contract

/** A step's boss (Step.boss, shared/level.ts): which signature boss comes when the step begins. */
export type BossId = 'snacker' | 'nurse' | 'pillow' | 'bell' | 'snorer' | 'sheep';
/** The zombie type a step's boss spawns as (the Pillow Pile starts at its largest size). */
export const BOSS_TYPE: Record<BossId, number> = {
  snacker: ZT.SNACKER,
  nurse: ZT.NURSE,
  pillow: ZT.PILLOW_L,
  bell: ZT.BELL,
  snorer: ZT.SNORER,
  sheep: ZT.SHEEP,
};
export const BOSS_IDS = Object.keys(BOSS_TYPE) as BossId[];
/** The BossId of a signature boss type (any Pillow size is 'pillow'), or null. */
export function bossIdOf(type: number): BossId | null {
  if (type === ZT.SNACKER) return 'snacker';
  if (type === ZT.NURSE) return 'nurse';
  if (type === ZT.PILLOW_L || type === ZT.PILLOW_M || type === ZT.PILLOW_S) return 'pillow';
  if (type === ZT.BELL) return 'bell';
  if (type === ZT.SNORER) return 'snorer';
  if (type === ZT.SHEEP) return 'sheep';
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
  snacker: {
    IDLE: 0,
    /** Belly swelling: the cone is coming (SNACKER.inhaleWindup). */ INHALE_WINDUP: 1,
    /** Pulling. */ INHALE: 2,
    /** Someone inside. */ CHEW: 3,
  },
  nurse: {
    IDLE: 0,
    /** Beam on a corpse (BFX.TUCK). */ TUCK: 1,
    /** Arm back with a sheet. */ THROW_WINDUP: 2,
  },
  pillow: { IDLE: 0 },
  bell: {
    IDLE: 0,
    /** Bell up, clapper out (BELL.raise s). */ RAISE: 1,
    /** Bell stuck (BELL.jamTime s). */ JAMMED: 2,
  },
  // The Snorer (docs/ch5-contract.md): one snore is REST -> EXHALE -> INHALE; CHOKE and ROLL follow a popped bubble.
  snorer: {
    /** Between breaths. */ REST: 0,
    /** Blowing down the tunnel (SNORER.exhale s). */ EXHALE: 1,
    /** Breathing in, the nose bubble swelling: it is a hit part (SNORER.inhale s). */ INHALE: 2,
    /** Bubble popped: spluttering awake, taking SNORER.chokeMul x damage (SNORER.choke s). */ CHOKE: 3,
    /** Rolling over to another lane (SNORER.roll s). */ ROLL: 4,
  },
  // Counting Sheep (docs/ch6-contract.md): patrolling the ring, winding up, pouncing/charging, recovering.
  sheep: {
    PATROL: 0,
    WINDUP: 1,
    POUNCE: 2,
    CHARGE: 3,
    RECOVER: 4,
  },
} as const;
/** Flag bits (auxFlags), per boss. */
export const BFLAG = {
  /** Snacker: someone is inside (the belly glows and is a hit part). */ SNACKER_FULL: 1,
  /** Nurse: IV bag i popped is bit (1 << i), i = 0..2. */ NURSE_BAG0: 1,
  /** Nurse: all bags popped, enraged. */ NURSE_ENRAGED: 8,
  /** Counting Sheep: this sheep is the currently lit target (flags low 4 bits = sheep number 1..9). */ SHEEP_LIT: 16,
} as const;
/** Counting Sheep's stitched number (1..9) from ZombieSnap[7] aux. */
export const sheepNum = (aux: number): number => auxFlags(aux) & 15;
/** Whether this sheep is currently the lit target (1.0x damage) from ZombieSnap[7] aux. */
export const sheepLit = (aux: number): boolean => (auxFlags(aux) & BFLAG.SHEEP_LIT) !== 0;

/**
 * Weak-spot hit parts (shot claim `[zid, body, head, part]`, HitInfo.part). 0 = the ordinary head/body spheres.
 * A part is a sphere fixed in the boss's frame; it is only hittable while `bossParts` lists it for the boss's aux.
 */
export const BPART = {
  NONE: 0,
  BELLY: 1,
  BAG0: 2,
  BAG1: 3,
  BAG2: 4,
  CLAPPER: 5,
  /** The Snorer's nose bubble. */ BUBBLE: 6,
} as const;
/**
 * One weak-spot sphere in a boss's frame, in metres at the type's own scale: `f` forward (the way it faces,
 * yaw `ry` means facing (-sin ry, -cos ry)), `r` to its right, `y` up from its floor, `rad` the radius.
 */
export interface PartSphere {
  part: number;
  f: number;
  r: number;
  y: number;
  rad: number;
}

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
  // Snorer: the nose bubble at full size, over his face on the side the team comes from. (Owner: the boss agent.)
  [ZT.SNORER]: [{ part: BPART.BUBBLE, f: 0.45, r: 0, y: 0.62, rad: 0.2 }],
  // Counting Sheep: no weak-spot PartSphere; ZTYPES[ZT.SHEEP] (hp 1050, speed 5.0, scale 1.15, radius 0.48, fat 1.1)
  // uses whole-body lit/unlit damage scaling via BFLAG.SHEEP_LIT in aux (server/bosses/sheep.ts).
};
for (const [type, list] of Object.entries(PARTS)) {
  const s = ZTYPES[+type].scale;
  for (const p of list) {
    p.f *= s;
    p.r *= s;
    p.y *= s;
    p.rad *= s;
  }
}
/** Whether part `p` of a boss of `type` is hittable at `aux`. */
function partOn(type: number, aux: number, part: number): boolean {
  const act = auxAct(aux),
    fl = auxFlags(aux);
  switch (type) {
    case ZT.SNACKER:
      return part === BPART.BELLY && (fl & BFLAG.SNACKER_FULL) !== 0;
    case ZT.NURSE:
      return (
        part >= BPART.BAG0 &&
        part <= BPART.BAG2 &&
        (fl & (BFLAG.NURSE_BAG0 << (part - BPART.BAG0))) === 0
      );
    case ZT.BELL:
      return part === BPART.CLAPPER && act === BACT.bell.RAISE;
    case ZT.SNORER:
      return part === BPART.BUBBLE && act === BACT.snorer.INHALE;
    default:
      return false;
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
export const partLive = (type: number, aux: number, part: number): boolean =>
  part > 0 && partOn(type, aux, part);
/** World position of part sphere `p` of a boss at (x, y, z) facing `ry`, into `out`. */
export function partWorld(
  p: PartSphere,
  x: number,
  y: number,
  z: number,
  ry: number,
  out: { x: number; y: number; z: number },
): typeof out {
  const fx = -Math.sin(ry),
    fz = -Math.cos(ry);
  // Right of facing (fx, fz) is (-fz, fx).
  out.x = x + fx * p.f - fz * p.r;
  out.y = y + p.y;
  out.z = z + fz * p.f + fx * p.r;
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
  // The Snorer (docs/ch5-contract.md)
  /** Exhale: a gust down the tunnel for `a` s along yaw `b` (the way he faces), SNORER.gustRange m long. at: the Snorer. */ SNORE_EXHALE: 40,
  /** Inhale: the bubble swells for `a` s (hittable from now). at: the Snorer. */ SNORE_INHALE: 41,
  /** Bubble hit: b: 0..1 of SNORER.bubbleHp so far; a: shooter id. at: the bubble (y absolute). */ BUBBLE_HIT: 42,
  /** Bubble popped by survivor `a`: he chokes for `b` s. at: the bubble (y absolute). */ BUBBLE_POP: 43,
  /** Rolling to (x, y, z) over `a` s; b: rolls so far, this one included. */ SNORE_ROLL: 44,
  /** The gust woke `a` sleepers in the cars. at: the Snorer. */ SNORE_WAKE: 45,
  /** The gust caught survivor `a` in the open (they are knocked flat; the 'kd' comes with it). at: the survivor. */ SNORE_BLOWN: 46,
  /** Done for (out of health, or SNORER.rolls rolls): he rolls off down the bank toward yaw `b` over `a` s. at: the Snorer. */ SNORE_OFF: 47,
  // The Under-Bed (a special, shared/specials.ts; its effects ride 'bfx' too)
  /** A giggle from under the prop: it grabs in `a` s. at: the hide spot. */ UB_GIGGLE: 50,
  /** Grabbed survivor `a`'s ankle. at: the Under-Bed. */ UB_GRAB: 51,
  /** Flushed out (b: 1 = by a teammate's shove or its victim's fire, 0 = shot while hiding or time up); a: its victim's id, or 0. at: where it crawls out. */ UB_OUT: 52,
  /** Its victim `a` hurt it: b: 0..1 of UNDERBED.breakDmg so far. at: the Under-Bed. */ UB_HIT: 53,
  // Counting Sheep (docs/ch6-contract.md)
  /** Active target number changed to `a` (1..9); `b` = sheep remaining. at: the lit sheep. */ SHEEP_COUNT: 60,
  /** Windup before pounce or charge (`a` = windup s, `b` = 1 charge / 0 pounce). at: the sheep. */ SHEEP_WINDUP: 61,
  /** Sheep hit (`a` = shooter id, `b` = 1 if lit / 0 if dim). at: the sheep. */ SHEEP_HIT: 62,
  /** Fence hop cue over the Parade Plaza hurdle. at: the sheep. */ SHEEP_HOP: 63,
  // The Tooth Fairy (a special, shared/specials.ts; its effects ride 'bfx' too)
  /** Snatched loot from survivor `a` (`b` = 1 stole item / 0 empty-handed jostle). at: the Tooth Fairy. */ TF_STEAL: 70,
  /** Shoved flat before stealing (`a` = shover id, `b` = stun s). at: the Tooth Fairy. */ TF_TRIP: 71,
  /** Fled off the map after timer ran out (loot lost). at: the Tooth Fairy. */ TF_ESCAPE: 72,
} as const;

// ------------------------------------------------------------------ tuning (one block per boss, owned by its agent)
// Health: ZTYPES `hp` (4 survivors, Normal), scaled by server/bosses/index.ts bossHp like the Brute.

/** Midnight Snacker (boss agent A). Metres, seconds, hp, m/s. */
export const SNACKER = {
  /** Telegraph (s), pull time (s), cone reach (m), cone half-angle (rad, about 29 degrees), drag speed (m/s), cooldown (s). */
  inhaleWindup: 1.2,
  inhaleTime: 2.2,
  inhaleRange: 8,
  inhaleHalf: 0.5,
  pull: 4.5,
  inhaleCd: 8,
  /** First inhale this long after it arrives (s); it only starts one with its target in sight within this (m). */ firstInhale: 3,
  inhaleStart: 7,
  /** Pull resend period (s): each 'pull' lasts twice this, so a dropped refresh never stalls the drag. */ pullRefresh: 0.2,
  /** Centre to centre (m), on its floor. */ swallowDist: 1.5,
  /** Digest: dps (quiet), dealt in chunks every digestEvery s. */ digestDps: 8,
  digestEvery: 0.5,
  /** Belly damage (teammates' belly hits + shots from inside at insideMul) that frees the one inside. Also comes off its health. */ bellyBreak: 200,
  spitStun: 2,
  /** x damage for shots from inside. */ insideMul: 3,
  holdMax: 6,
  /** Spat out: shoved forward (m/s). Turning toward the rescuers while chewing (rad/s). */ spitPush: 5,
  chewTurn: 1.5,
  /** Slap knockback (m/s; damage is ZTYPES dmg 20). */ slapKnock: 10,
  /** Cheese guard: after this long with no walkable way to anyone (s), damage taken x stuckMul. */ stuckAfter: 3,
  stuckMul: 0.25,
};
/** Night Nurse (boss agent A). */
export const NURSE = {
  /**
   * Her revives (tucking a dead common back in): seconds between tucks by IV bags popped (index 0..2). Three popped:
   * no more tucks. This is the spec's "每爆一包，救人速度變慢": it is her patients, not the survivors' revives
   * (she sets no BossDef.reviveMul).
   */
  tuckEvery: [4, 6, 9] as readonly number[],
  /** First tuck no sooner than this after she arrives (s). */ firstTuck: 2,
  tuckRange: 10,
  riseDelay: 1.5,
  /** Corpses older than this (s) can't be tucked in. */ corpseAge: 8,
  /** Sheet: reach (m), never at someone closer than sheetMin (she swings instead), seconds on, cooldown, flight, arm-back telegraph. */
  sheetRange: 15,
  sheetMin: 3,
  sheetTime: 3,
  sheetCd: 6,
  sheetFlight: 0.7,
  sheetWindup: 0.6,
  /** First sheet no sooner than this after she arrives (s). */ firstSheet: 4,
  /** It lands where they stood at the throw: still within this (m) when it lands = covered (step aside to dodge). */ sheetHit: 1.8,
  bagHp: 180,
  /** Melee knockback (m/s) calm and enraged; damage is ZTYPES dmg 15, enragedDmg once all bags are gone. */ knock: 6,
  enragedKnock: 10,
  enragedSpeed: 1.25,
  enragedDmg: 30,
  /** Cheese guard: after this long with no walkable way to anyone (s), damage taken (bags too) x stuckMul. */ stuckAfter: 3,
  stuckMul: 0.25,
};
/**
 * Pillow Pile (boss agent B). Sizes, speeds and health are ZTYPES pillowL/M/S (4200 / 2100 / 1050 at 4 survivors,
 * Normal). A pile splits into two of the next size when it falls to `splitAt` of the health it spawned with, so the
 * whole fight is 2100 + 2 x 1050 + 4 x 1050 = 8400 damage. The smallest die at 0 and release commons.
 */
export const PILLOW = {
  /** Contact crush: damage, seconds knocked flat, push (m/s) away from the pile. */ crushDmg: 25,
  crushKnock: 1,
  crushPush: 5,
  /** Seconds before the same survivor can be crushed again by ANY pile (four smalls can't chain-lock anyone). */ crushCd: 2.5,
  /** Contact reach past the two radii (m). */ crushReach: 0.15,
  /** Seconds a pile sits still after a crush (the flop). */ crushRecover: 0.5,
  /** Fire and blast damage multiplier. */ fireMul: 1.5,
  /** Commons the smallest pile releases when it dies [min, max]. */ release: [5, 7] as readonly [
    number,
    number,
  ],
  /** Fraction of its spawn health at which a large or medium pile splits. */ splitAt: 0.5,
  /** Seconds the new pieces scoot apart (no crush meanwhile), and how fast (m/s). */ spreadTime: 0.5,
  spreadSpeed: 3.5,
  /** Feathers on hit (BFX.FEATHERS): at most one per pile this often (s). */ featherEvery: 0.25,
  /** Seconds between knee-height line-of-sight checks toward its own survivor (each piece chases a different one). */ losEvery: 0.3,
};
/** Bell Ringer (boss agent B). */
export const BELL = {
  /** Seconds from one raise to the next, the raise telegraph (clapper out), and the flop after a slam. */ every: 5,
  raise: 1.5,
  recover: 0.6,
  /** First raise this long after it arrives. */ first: 2.5,
  ringSpeed: 10,
  ringMax: 18,
  /** Ring thickness (m): a survivor within this of the front is hit. */ ringWidth: 1.2,
  slamDmg: 20,
  knock: 1.2,
  /** Knockdown push (m/s) away from the bell. */ push: 5,
  /** Only raises when a survivor is within this (m) on its floor. */ raiseRange: 16,
  /** Airborne: feet this far above the floor (m) when the ring reaches you. */ airborne: 0.3,
  /** Cover: the line from the bell to you at this height (m) above each floor (knee) is blocked. */ knee: 0.45,
  /** The ring stays on its floor: survivors more than this (m) above or below it are not touched (platforms). */ floorDy: 0.8,
  summonEvery: 3,
  summonSize: 10,
  clapperMul: 3,
  jamDmg: 350,
  jamTime: 5,
  sweepDmg: 30,
};
/**
 * The Snorer (the boss agent; server/bosses/snorer.ts has the full rules). He lies where Step.bossAt puts him, facing
 * Step.bossYaw down the tunnel, and never walks.
 *
 * - Snore, every `cycle` s: `rest`, an exhale of `exhale` s, an inhale of `inhale` s. The first exhale is `first` s after
 *   he arrives; after a roll the rest is `rest + afterRoll` s.
 * - The gust zone (also his reach, below): on his floor (within `floorDy` m), from his back (his radius behind his
 *   middle) to `gustRange` m ahead, `gustWide` m either side of his line (the whole tube; walls bound it).
 * - Exhale: a survivor in the zone with a clear line from his face to them at `knee` m above the floor is out in the
 *   open. They are pushed down the tube at `push` m/s while they stay in the open, and after `grace` s in the open in
 *   one exhale they are knocked flat for `knock` s (BFX.SNORE_BLOWN). Behind a car (anything that cuts the knee line)
 *   nothing happens.
 * - Inhale: the nose bubble (BPART.BUBBLE) takes `bubbleMul` x. `bubbleHp` of bubble damage in one inhale pops it: he
 *   chokes awake for `choke` s taking `chokeMul` x (asleep he takes `sleepMul` x). Then he rolls (`roll` s) to the
 *   next lane (Step.bossSpots, or lanes `laneGap` m either side). A survivor he rolls over is knocked flat `rollKnock`
 *   s and shoved `rollPush` m/s.
 * - His health is gated by the fight's phases, so there are always `rolls` pops whatever the team's size, guns or
 *   difficulty: until roll k (k = 1 .. rolls - 1) has begun he can't be brought below 1 - k / rolls of the health he
 *   arrived with (two thirds before the first roll, one third before the second), and after the last roll not below
 *   `lastFloor` of it until the last bubble has popped. Asleep at a floor he takes nothing more (a feed line says to
 *   pop the bubble, at most every `floorHint` s); choking at one, the choke ends there and then and he rolls, so a
 *   strong team moves the fight along instead of waiting a choke out.
 * - Commons get the same treatment, staggered `bowl` s (BossHost.stagger): blown down the tube at `push` m/s when in the
 *   open during an exhale, shoved aside at `rollPush` m/s by a roll.
 * - The `rolls`-th choke ends with him rolling off the mouth (`off` s, BFX.SNORE_OFF) instead: he dies and the way is
 *   clear (Step.bossOpens). So does 0 health in that last choke (the only time he can be brought to 0).
 * - Each exhale wakes sleepers in the cars within `wakeR` m in front of him (commons climb out beside the car, at least
 *   `wakeMin` m from any survivor): `wake[n - 1]` with n survivors fighting, while fewer than `wakeCap[n - 1]` he woke
 *   are still up, and only while someone stands within `wakeNear` m of him.
 * - Anti-cheese: damage from a survivor outside the gust zone (bullets, swings, blasts: where the survivor stands; fire:
 *   where the patch burns) is x `farMul`, and a bubble claim from out there is not a bubble hit. A feed line says so,
 *   at most every `farHint` s.
 */
export const SNORER = {
  cycle: 6,
  rest: 1.5,
  exhale: 2,
  inhale: 2.5,
  first: 3,
  afterRoll: 1,
  gustRange: 18,
  gustWide: 15,
  floorDy: 1.2,
  push: 7,
  knock: 1.5,
  knee: 0.45,
  grace: 0.3,
  pullRefresh: 0.2,
  bubbleMul: 3,
  bubbleHp: 200,
  choke: 5,
  chokeMul: 2,
  sleepMul: 0.5,
  lastFloor: 0.05,
  floorHint: 12,
  roll: 1.5,
  rolls: 3,
  off: 2.5,
  laneGap: 6,
  rollKnock: 1,
  rollPush: 6,
  bowl: 0.5,
  wake: [1, 2, 2, 3] as readonly number[],
  wakeCap: [3, 5, 6, 8] as readonly number[],
  wakeR: 18,
  wakeNear: 32,
  wakeMin: 5,
  farMul: 0,
  farHint: 15,
};
/**
 * Counting Sheep (boss-sheep agent; server/bosses/sheep.ts).
 *
 * - Root spawn (`!parent`) spawns `soloCount` (5) sheep for <=1 player, else `count` (9), numbered `1..total`.
 * - Active target starts at `#1` (`BFLAG.SHEEP_LIT`) and cycles ascending through living sheep on lit kill or every
 *   `litTime` s (`enragedLitTime` s when <= `enragedLeft` remain). Killing an unlit sheep does not advance `litNum`;
 *   the last living sheep stays lit.
 * - Damage scaling: lit takes `litMul` (1.0x); unlit takes `unlitMul` (0.1x) across all `HitInfo` kinds.
 * - While > `enragedLeft` remain, the flock patrols `Step.bossSpots` (or a `ringR` synthesized ring via `openSpot`)
 *   with `hopDist` hurdle hops (`BFX.SHEEP_HOP`) and periodic pounces (`ZSTATE.LEAP`, `pounceDmg` + knockdown).
 * - At <= `enragedLeft` remaining, they enrage into `enragedSpeed` pursuit, straight-line charges (`ZSTATE.CHARGE`,
 *   wall stun/recover for `chargeWallRecover`), and close swat (`swatPush`).
 */
export const SHEEP = {
  count: 9,
  soloCount: 5,
  litMul: 1.0,
  unlitMul: 0.1,
  litTime: 8.0,
  enragedLitTime: 6.0,
  enragedLeft: 3,
  enragedSpeed: 6.2,
  pounceEvery: [3.5, 2.5] as readonly [number, number],
  pounceRange: 14,
  windup: 0.65,
  pounceTime: 0.65,
  pounceSpeed: 14,
  pounceDmg: 15,
  pounceKd: 0.9,
  pouncePush: 6,
  recover: 0.8,
  chargeWindup: 0.75,
  chargeTime: 1.4,
  chargeSpeed: 13.5,
  chargeCd: 4.5,
  chargeDmg: 15,
  chargeKd: 1.0,
  chargePush: 10,
  chargeWallRecover: 0.9,
  swatPush: 5,
  hopDist: 2.5,
  ringR: 7,
  stuckChase: 1.5,
};
