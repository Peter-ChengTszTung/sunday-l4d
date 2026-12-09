// The boss module contract (docs/boss-contract.md). Each signature boss is one module (snacker.ts, nurse.ts,
// pillow.ts, bell.ts) exporting a BossDef; server/bosses/index.ts registers them. The Room implements BossHost
// and calls the hooks; modules never import server/room.ts or server/combat.ts.
import type { DifficultyId } from '../../shared/constants';
import type { Level, LootKind, Pos3 } from '../../shared/level';
import type { GameEvent } from '../../shared/protocol';
import type { Corpse, HitInfo, Player, Zombie } from '../types';

/** What a boss module may ask of the room. Distances in metres, times in seconds, `y` = floor heights unless noted. */
export interface BossHost {
  readonly time: number;
  readonly L: Level;
  /** Open-door bitmask (pass to L.hasLOS, L.moveSlide, L.boxBlocked). */
  readonly doors: number;
  readonly players: Map<number, Player>;
  readonly zombies: Map<number, Zombie>;
  /** This tick's events (push GameEvents here, or use fx / msg). */
  readonly events: GameEvent[];
  readonly difficulty: DifficultyId;

  // --- who and where
  /** Survivors on their feet (PSTATE.ALIVE), knocked or not. */
  standing(): Player[];
  /** Survivors still in the fight (alive or down), at least 1. */
  fighting(): number;
  /** Eye-to-eye sight between two things standing at floor heights ay and by (EYE above each). */
  sight(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean;
  /** Straight line between two points at absolute heights (walls, props, closed doors and floors block). */
  los(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean;
  /** Walking distance in path tiles (TILE m each) from `a` to `b`, or INF (32767) if more than `max` tiles. Bounded BFS: keep `max` small. */
  pathTiles(a: Pos3, b: Pos3, max: number): number;
  /** Who `z` would go for: the room's usual pick (horde focus, nearest by walking, a downed one in reach). */
  target(z: Zombie): Player | null;
  /**
   * Survivors on their feet that `z` may go for: everyone standing, except that the Testing Room leaves out bench
   * bots and honours a forced target (`spawn ... target=WHO`). Pick among these for your own targeting.
   */
  candidates(z: Zombie): Player[];
  /** A Testing Room bench bot (idle, never a target, never hurt): skip it in your own hit scans. Always false in a real game. */
  benched(p: Player): boolean;

  // --- moving it
  /**
   * The room's usual pursuit for one tick: picks its target, follows the flow field (beelines when the line is
   * clear), steers round others. `mult` x its `speed`. Sets z.st = RUN (or IDLE with no way there). Returns the target.
   * `target`: go for that survivor instead of the room's pick (a path field toward them, refreshed every 0.25 s).
   */
  chase(z: Zombie, dt: number, mult?: number, target?: Player): Player | null;
  /** Slide it by (dx, dz) with collision (follows stairs); its floor height updates. */
  moveBy(z: Zombie, dx: number, dz: number): void;
  /** Turn it to face (x, z). */
  face(z: Zombie, x: number, zz: number): void;

  // --- spawning
  /** A zombie of `type` at (x, y, z) (moved to the nearest open floor if needed), awake. A signature boss gets its module's `spawn` with `parent`. Children of a dev-spawned zombie are dev-spawned too. */
  spawn(type: number, x: number, y: number, zz: number, parent?: Zombie | null): Zombie;
  /** `n` commons standing around (x, y, z) (within about 2 m, open floor only), awake and running; returns how many fit. */
  spawnCommons(n: number, x: number, y: number, zz: number, parent?: Zombie | null): number;
  /** A mini-horde: `size` walkers (x difficulty) from hidden cells round the noise at (x, y, z), like an Alarm Clock's. */
  miniHorde(size: number, x: number, y: number, zz: number): void;
  /** Take it out of the world with no death (no 'zdie', no kill credit): a Pillow Pile splitting into smaller ones. */
  remove(z: Zombie): void;

  // --- hurting survivors
  /** Zombie damage to a survivor from (sx, sz) (difficulty applies; `quiet`: a DoT, no flinch). */
  damagePlayer(p: Player, dmg: number, sx: number, sz: number, quiet?: boolean): void;
  /** Knock a standing, unheld survivor flat for `secs` (PSTATUS.KNOCKED), pushed away from (sx, sz) at `push` m/s (0 = none). */
  knockdown(p: Player, secs: number, sx: number, sz: number, push?: number): void;
  /** Shove a survivor's client by (vx, vz) m/s (a 'kb'). */
  knockback(p: Player, vx: number, vz: number): void;
  /** Drag a standing survivor toward (x, z) at `speed` m/s for `secs` (their client moves; resend while it lasts). */
  pull(p: Player, x: number, zz: number, speed: number, secs: number): void;
  /** A sheet over a standing survivor for `secs` (PSTATUS.SHEET). A teammate's shove clears it. */
  sheet(p: Player, secs: number): void;

  // --- holding a survivor (the Snacker's swallow is a pin: p.pinned = z.id)
  /**
   * Take hold of `p`: they stop moving themselves, z.st = PIN, z.target = p.id, z.pinT = 0. The room drops the hold
   * (calling the module's `released`) when z leaves PIN, z.target changes, z is stunned or dies, or `p` goes down.
   */
  grab(z: Zombie, p: Player): void;
  /** Let go of `p` (no-op if they aren't held). */
  unpin(p: Player): void;
  /** Put a held survivor at (x, y, z) (the server owns their position while held). */
  hold(p: Player, x: number, y: number, zz: number): void;

  // --- other
  /** Hurt a zombie as a survivor would (`by` gets the kill). Runs that zombie's own damage hook. */
  damageZombie(
    z: Zombie,
    dmg: number,
    by: Player | null,
    head: boolean,
    hit?: Partial<HitInfo>,
  ): void;
  /** Raise a survivor's intensity (director pacing: DIRECTOR in server/tuning.ts). */
  bumpIntensity(p: Player, v: number): void;
  /** Commons that died in the last few seconds and are not yet taken, oldest first (the Night Nurse's patients). */
  corpses(): readonly Corpse[];
  /** Claim a corpse (it is gone from `corpses`). */
  takeCorpse(c: Corpse): void;
  /** A boss effect event ['bfx', z.id, fx, x, y, z, a, b] (shared/bosses.ts BFX). */
  fx(z: Zombie, fx: number, x: number, y: number, zz: number, a?: number, b?: number): void;
  /** A kill-feed line (English; the client translates it: add it to the zh-hant locale). */
  msg(text: string): void;
  /** Health for a boss of `type` with the survivors in the fight now, after difficulty (index.ts bossHp). `share`: a fraction of it. */
  hp(type: number, share?: number): number;

  // --- chapter 5 (docs/ch5-contract.md)
  /**
   * Where the step that brought `z` wants it (Step.bossAt, bossYaw, bossSpots; all settled on open floor): the Snorer's
   * lanes. Null for a boss that came any other way (the dev spawn, a Testing Room 'spawn'): fall back to where it stands.
   */
  arena(z: Zombie): BossArena | null;
  /** Wake the sleepers (dormant zombies) within `radius` m of (x, y, z), as gunfire does. Returns nothing: they come when they come. */
  alert(x: number, y: number, zz: number, radius: number): void;
  /**
   * Teammates who could come and free held survivor `p`: on their feet and not held themselves (as for the room's own
   * pinners, Testing Room bots count); on Easy and Normal only those within PIN_HELP.tiles path tiles of them. 0 = nobody:
   * the moment for a hold's solo break (the Snatcher's, the Piggyback's, the Under-Bed's `soloBreak`).
   */
  helpers(p: Player): number;
  /**
   * Knock a non-boss zombie off balance for `secs` (state STAGGER, awake), sliding it at (vx, vz) m/s, easing off as any
   * stun slide does (about 0.24 s of travel at that speed). A boss, or one already stunned for longer, is left alone.
   * A gust or a roll bowling commons over; a vehicle shouldering them aside.
   */
  stagger(z: Zombie, secs: number, vx: number, vz: number): void;
  /** The centre of the open floor tile nearest (x, y, z) on its storey (where a thing dropped or rolled may lie). */
  openSpot(x: number, y: number, zz: number): Pos3;
  /** Walk `z` away from the survivors for `dt` s at `T.speed * mult` (used by fleeing specials such as the Tooth Fairy). */
  flee(z: Zombie, dt: number, mult?: number): void;
  /** Drop a dynamic pickup of `kind` at (x, y, z) on the floor (snapped to the nearest open spot) and return its id. */
  dropLoot(kind: LootKind, x: number, y: number, zz: number): number;
  /** True if `p` is seated on an active Dream Wheel ride (PSTATUS.RIDE; immune to ground grabs). */
  riding(p: Player): boolean;
}
/** A step boss's arena: where it was put, the way it faces (yaw: 0 = -z, PI/2 = -x) and the other spots it may use. */
export interface BossArena {
  at: Pos3;
  yaw: number;
  spots: Pos3[];
}

/** One signature boss's behaviour. Hooks run on the server tick; all optional except `types`, `spawn` and `tick`. */
export interface BossDef {
  /** The ZT ids this module drives (the Pillow Pile: its three sizes). */
  readonly types: readonly number[];
  /** A survivor it holds (pinned = its id) may still fire, but only at it (HitInfo.inside): the Snacker's swallow. Also sets PSTATUS.SWALLOWED. */
  readonly swallows?: boolean;
  /**
   * Module-driven specials only (server/specials): a survivor's shove reached it. Return true if that is dealt with (the
   * room then skips the usual shove stagger and damage).
   */
  shovedSpecial?(z: Zombie, p: Player, h: BossHost): boolean;
  /**
   * Just spawned (hp already set from `host.hp(type)`, z.aux 0): set up `z.bs`. `parent`: what it split from, else null.
   * Spawned by Step.boss, the dev spawn ('dbgz') or host.spawn.
   */
  spawn(z: Zombie, h: BossHost, parent: Zombie | null): void;
  /**
   * One tick (30 Hz) while alive and not stunned (z.stun > 0: the room slides it on z.vx/z.vz and counts the stun down,
   * z.st = STAGGER). Owns everything else: moving (h.chase), attacks, abilities, z.st and z.aux.
   */
  tick(z: Zombie, h: BossHost, dt: number): void;
  /**
   * Damage about to be taken (`dmg` already includes falloff, headshot and the melee boss multiplier). Return what
   * comes off z.hp (0: none, e.g. a hit on an IV bag, whose own health the module keeps). Runs before the death check.
   */
  damage?(z: Zombie, dmg: number, hit: HitInfo, by: Player | null, h: BossHost): number;
  /**
   * It is about to die (its health just reached 0; it is already out of `h.zombies`): called before the room announces the
   * kill ('zdie'), for an effect clients must get while they still have the zombie (the Snorer's SNORE_OFF). Most
   * modules want `died` instead.
   */
  dying?(z: Zombie, by: Player | null, h: BossHost): void;
  /** z.hp reached 0: it is already out of `zombies` and 'zdie' is sent. Split, release commons, a feed line. */
  died?(z: Zombie, by: Player | null, h: BossHost): void;
  /** A survivor's shove reached it (bosses take no shove damage or stagger unless this does something). */
  shoved?(z: Zombie, p: Player, h: BossHost): void;
  /** Revive speed multiplier for every survivor while it is alive (multiplied across bosses; 0 = nobody can be revived). */
  reviveMul?(z: Zombie): number;
  /** It no longer holds `p` (any cause: its h.unpin, a stun, its death, their down). */
  released?(z: Zombie, p: Player, h: BossHost): void;
  /**
   * Testing Room AI freeze ('freeze', 'spawn ... frozen'): runs instead of `tick` while frozen. Finish only what can't
   * wait for the AI (the Pillow Pile's pending split); no moving or attacking.
   */
  frozen?(z: Zombie, h: BossHost): void;
}
