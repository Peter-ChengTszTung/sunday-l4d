// Chapter 5's new special: what server and client share about the Under-Bed (docs/ch5-contract.md). Its behaviour is
// server/specials/underbed.ts; the hide spots it uses are map data (shared/level.ts Hide, LevelBuilder.hide).
//
// File ownership (phase 2): UBACT is the contract. The UNDERBED tuning block belongs to the specials agent.
// (The Hardhat needs nothing here: its one rule is ZombieDef.noHead in shared/constants.ts.)

import type { DifficultyId } from './constants';

// ------------------------------------------------------------------ contract

/**
 * An Under-Bed's act, sent as ZombieSnap[7] aux (as a boss's is, shared/bosses.ts packAux with no flags).
 *  - OUT: crawled out, an ordinary slow special (ZombieSnap state says RUN / ATTACK / STAGGER).
 *  - HIDE: under its prop at a Hide spot (state IDLE): only its slippers show (constants.ts zedHitSpheres).
 *  - GRAB: holding a survivor's ankle (state PIN; the survivor is rooted, PSTATUS.ROOTED).
 */
export const UBACT = { OUT: 0, HIDE: 1, GRAB: 2 } as const;

// ------------------------------------------------------------------ tuning (owner: the specials agent)

/**
 * Under-Bed (server/specials/underbed.ts). Times in s, distances in m, damage before the difficulty's.
 *
 * Hiding (UBACT.HIDE, state IDLE): dormant, only its slippers show. The tell: when a survivor on their feet comes within
 * `notice` m on its floor with a clear low line to it, it giggles (BFX.UB_GIGGLE, a = `tell`) and is armed `tell` s
 * later; it giggles again (a = 0) every `giggleEvery` s while someone stays within `notice`, and settles (unarmed, the
 * next approach giggles afresh) once nobody has been within `notice` for `calm` s. Armed, it grabs the first survivor on
 * their feet within `grabR` m (clear line, same floor, not held, not knocked flat), unless a survivor is down, the team
 * already has `holds[n - 1]` survivors held by Under-Beds (n = survivors in the room) or one let go less than `again` s
 * ago: then it keeps giggling and waits.
 *
 * Holding (UBACT.GRAB, state PIN; the victim is rooted, PSTATUS.ROOTED): `dps` in chunks every `tick` s. It lets go
 * (UB_OUT) when a teammate shoves the victim or it, when survivors (the victim's own fire counts) have dealt it
 * `breakDmg` this hold, after `holdMax` s, or after `soloBreak` s with no teammate able to help (BossHost.helpers: the
 * same rule as the Snatcher's and the Piggyback's solo break). The victim's own shove does nothing to it.
 *
 * Out (UBACT.OUT): any damage while hiding, or any way out of a hold, has it crawl out: stunned `outStun` s, sliding out
 * from under its prop at `crawl` m/s, then an ordinary slow special on foot (ZTYPES speed 3.6, a `dmg` swat), never
 * hiding again and culled like any special once the team leaves it behind.
 *
 * Placement (server/specials/hiders.ts), rolled at the start of every attempt (a chapter start, a checkpoint restart, a
 * dev jump), never told to clients: each Hide spot holds one with chance `fill[n - 1]` x `fillDiff[difficulty]` (at most
 * `fillMax`), never two within `gap` m, at most `most[n - 1]` in all; the map's first spot (Hide id 0, the teaching spot)
 * is always filled. Every filled spot gets its Under-Bed at once, as the world is rebuilt, so none ever appears in a
 * survivor's view; spots within `clear` m of where a survivor starts the attempt are left empty.
 */
export const UNDERBED = {
  notice: 6.5,
  tell: 0.6,
  giggleEvery: 2.5,
  calm: 3,
  grabR: 2.2,
  holds: [1, 1, 2, 2] as readonly number[],
  again: 4,
  dps: 5,
  tick: 0.5,
  breakDmg: 80,
  holdMax: 12,
  soloBreak: 4,
  outStun: 1.2,
  crawl: 2,
  fill: [0.3, 0.4, 0.5, 0.55] as readonly number[],
  fillDiff: { easy: 0.7, normal: 1, hard: 1.2, nightmare: 1.4 } as Readonly<
    Record<DifficultyId, number>
  >,
  fillMax: 0.85,
  gap: 7,
  most: [4, 5, 6, 7] as readonly number[],
  clear: 6,
};
