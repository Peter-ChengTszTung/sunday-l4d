// Server-side entity state: players, zombies, hordes and floor hazards the room simulates.
import type { WebSocket } from 'ws';
import type { Side } from './tuning';
import type { ZombieSnap } from '../shared/protocol';
import type { LootKind, Pos3 } from '../shared/level';
import type { ClimbLink } from './climbing';

export interface Player {
  id: number;
  ws: WebSocket;
  name: string;
  look: number;
  /** `y`: feet height from the client (floor + any jump). */
  x: number;
  y: number;
  z: number;
  ry: number;
  rx: number;
  /** Floor height under them and their walk-graph node (shared/level.ts), refreshed by `place`. */
  gy: number;
  node: number;
  hp: number;
  st: number;
  w: number;
  anim: number;
  /** Medical items carried, per kind in MEDS order, and health still to trickle back from Gummy Vitamins (`regen`, at `regenRate` a second). */
  meds: number[];
  regen: number;
  regenRate: number;
  revT: number;
  reviving: number;
  respawnT: number;
  lastFire: number;
  lastShove: number;
  kills: number;
  /** Shot clock: scheduled time of the last accepted shot, and the weapon it came from. */ fireW: number;
  /** Launcher grenades fired and not yet claimed ('g'): where and when they left the tube. */
  nades: {
    x: number;
    y: number;
    z: number;
    t: number;
    w: number;
    seq: number;
    ex: number;
    ez: number;
  }[];
  /** Weapons the server has seen this player pick up (-1 = none). Fire claims must use one of these or the pistol. */
  primary: number;
  sidearm: number;
  /** Close-in weapon carried (weapon index, -1 = none), throwables carried (weapon index -> how many; THROW_MAX in all), and armour points left (ARMOR). */
  melee: number;
  thr: Record<number, number>;
  armor: number;
  /** Room time until which position updates are still ignored after a hold ends (the client is catching up to where it was dragged). */
  freeAt: number;
  /** Shot clock per weapon index, so alternating weapons can't beat each weapon's own rate. */
  shotAt: Record<number, number>;
  /** Id of the zombie holding this survivor: Charger pin, Snatcher lasso, Piggyback ride (0 = free). While held the server owns their position. */
  pinned: number;
  /** Director pacing: how hard-pressed this survivor is (0..100, server-only). */
  intensity: number;
  /** Times downed since the last medkit, rescue or safe room (SURVIVOR_RULES.downs). */ downs: number;
  /** Solo self-revives left this attempt, and the revive time the current one needs (s). */ selfRev: number;
  revNeed: number;
  /** Shove fatigue (PLAYER.shoveMax). */ shoveFat: number;
  /** Ammo piles and safe-room weapon stacks this survivor has used (each serves every survivor once). */ ammoUsed: Set<number>;
  /** Mounted gun this survivor is manning (index into ChapterDef.mounts), -1 = none. The server keeps them at its seat. */ mount: number;
  /** Seconds left knocked flat (PSTATUS.KNOCKED, Room.knockdown) and under a Night Nurse's sheet (PSTATUS.SHEET, Room.sheet). */
  kdT: number;
  sheetT: number;
  /** While held: the way their movement keys push (world space, -1..1 each; the 'p' message's `mv`), else 0. */
  mvx: number;
  mvz: number;
  /** Room time of the 'p' that set mvx/mvz: older than MV_STALE s, they count as hands off (a throttled tab stops sending). */
  mvAt: number;
  /** Seconds of Espresso buzz left (PSTATUS.BUZZ, constants.ts ESPRESSO). */ buzzT: number;
  /** Pickup they are holding E on (the 'hu' message: a `split` step's switch), -1 = none, and the room time it was last heard. */
  using: number;
  useAt: number;
}

/** What kind of harm a zombie took (HitInfo.kind). */
export type DmgKind = 'bullet' | 'melee' | 'shove' | 'blast' | 'fire' | 'other';
/**
 * How a zombie was hurt (Room.damageZombie's `hit`): specials and bosses scale damage by it (a Leaper mid-leap, the
 * Brute's back, a Snacker's belly). Missing fields default: kind 'other', part 0, source the attacker (or the zombie
 * itself), not inside, no weapon.
 */
export interface HitInfo {
  kind: DmgKind;
  /** Weak spot hit (shared/bosses.ts BPART; 0 = head/body). Already checked live (partLive). */ part: number;
  /** Where it came from (shooter, swinger, blast centre, fire patch): for back/front tests. */ sx: number;
  sz: number;
  /** The shooter is held inside this zombie (a Snacker's swallow). */ inside: boolean;
  /** Weapon index (WEAPONS), -1 = none (a shove, fire, a puffer). */ w: number;
}
/** A common that died lately (Room.corpses), for the Night Nurse to tuck back in. */
export interface Corpse {
  type: number;
  x: number;
  y: number;
  z: number;
  t: number;
}

export interface Zombie {
  /** `y`: absolute feet height, including the lift over an obstacle during a climb. */
  id: number;
  type: number;
  x: number;
  y: number;
  z: number;
  ry: number;
  st: number;
  hp: number;
  speed: number;
  offX: number;
  offZ: number;
  t: number;
  hitDone: boolean;
  target: number;
  dormant: boolean;
  climb?: { link: ClimbLink; start: Pos3; progress: number; retreat: boolean };
  /** A dormant common's spawn point, walking destination (metres), activity and seconds left. */
  sleeper?: { homeX: number; homeZ: number; toX: number; toZ: number; act: number; left: number };
  /** Spawned by a dev 'dbgz' message: survives the dev `calm` switch. */ dbg?: boolean;
  stun: number;
  vx: number;
  vz: number;
  leapCd: number;
  lx: number;
  lz: number;
  /** Special-ability cooldown (charge, spit, ring), separate from the leaper's `leapCd`. */
  sp: number;
  /** Seconds left fleeing (alarm clock after ringing). */
  flee: number;
  /** Charger pin: time pinned, damage accumulator. */
  pinT: number;
  acc: number;
  /** Damage taken from survivors while pinning (knocks it off at CHARGER.pinBreakDmg / SNATCHER.breakDmg). */ pinHit: number;
  /** Until this room time, chase goo-marked survivors first (puffer wave members). */ hunt: number;
  /** Big Hold On grabber sent at a gunner: that survivor's id while they man a gun (0 = none). */ gunner: number;
  /** Special holding for a coordinated attack: 0 = attacking, 1 = lurking unseen, 2 = lurking but in a survivor's sight (backs off). */
  hold: number;
  /** Id of the queued horde (Wave.id) this walker was spawned for; 0 = not a horde member (ambient, wanderer, holdout). */
  wave: number;
  /** Wanderer region it was placed in (-1 = not a placed wanderer). */
  region: number;
  /** Weeper: still sitting (not yet woken), and her anger 0..1 (WEEPER). */
  sit: boolean;
  anger: number;
  /** Running straight at its target (the line there is clear, see FOCUS), and seconds until that is tested again. */
  run: boolean;
  runT: number;
  /** Survivor `run` was tested toward. */ runTgt: number;
  /** Walk velocity (m/s) steered toward where it wants to go (Room.steer), and the tick it last walked. Separate from `vx`/`vz` (stagger, skids). */
  wvx: number;
  wvz: number;
  wt: number;
  /** Look-ahead point it heads for (WALK), its node (-1 = none cached) and the field it was found on. */
  gx: number;
  gz: number;
  gn: number;
  gf: Int16Array | null;
  /** Salt for breaking ties between equally good neighbours (bumped when it is stuck). */ tie: number;
  /**
   * Stuck check (WALK): best field value reached, seconds since, where it stood then, the tick it last
   * walked the field and which field (`skF`: the check starts over on another), the rescue stage, and
   * `alt`: taking the second-best neighbour.
   */
  bestF: number;
  stuckT: number;
  spx: number;
  spz: number;
  sk: number;
  skF: Int16Array | null;
  stage: number;
  alt: boolean;
  /**
   * Position search (POS, Room.posSearch): the node it is heading for (-1 = none), seconds to the next
   * search, what it is searching for (0 none, 1 a kiting spot, 2 a launch spot), the BFS field toward
   * the node (bounded, a buffer lent by Room.posBuf; `posL`/`posK`: the nodes that field set, reset
   * before the next fill), seconds on the current launch hunt, the room time until which it doesn't
   * hunt for one, and the survivor (id) the spot was picked against.
   */
  pos: number;
  posT: number;
  posMode: number;
  posF: Int16Array | null;
  posL: Int32Array | null;
  posK: number;
  posAge: number;
  posNo: number;
  posTgt: number;
  /** Holding (Room.lurk): seconds it has waited to step into a node a survivor can see. */ lurkT: number;
  /** What the last snapshot sent of it in full (undefined: never sent). */ sent?: ZombieSnap;
  /** Bosses and module-driven specials (server/specials): ZombieSnap[7] (shared/bosses.ts packAux), kept current by its module; 0 for everything else. */ aux: number;
  /** Bosses: the module's own state (server/bosses/*.ts), set by its `spawn`; undefined for everything else. */ bs?: unknown;
  /** Never culled as a straggler, however far the team has left it (an Under-Bed waiting at its hide spot). Set by its module. */ keep?: boolean;
  /** Bubble Gun float: seconds remaining suspended in ZSTATE.BUBBLE. */ bubble?: number;
  /** Bubble Gun grace: room time until which non-commons cannot be re-bubbled. */ bubbleGrace?: number;
  /** Splash Turret slide: room time until which a stagger slide counts as a wet push (drowns over F.WATER). */ wetPush?: number;
  /** Splash Turret push attribution: player id whose splash caused the push. */ wetBy?: number;
  /** Set when killed by being washed into F.WATER (suppresses death blasts/puddles if needed). */ drowned?: boolean;
  /** Pre-drown dry position so loot dropped on death stays on the pier/land rather than water. */
  drownFrom?: Pos3;
  /** Room time until which walk speed is reduced (Bubble pop / wet chill). */ slowUntil?: number;
}

/** The activity visible to clients. Hits, shoves and noises can all interrupt a sleeper between ticks. */
export const zombieAux = (z: Zombie): number => (z.dormant && z.sleeper ? z.sleeper.act : z.aux);

/**
 * A queued horde. Members drip in from hidden cells clustered around `srcs` (spawn cells; a second
 * one flanks from another side). `anchor`: cell of the noise that called it (-1 = the team); a lost
 * source is re-picked by the same rule. `hunt`: room time until which members chase marked survivors.
 * `side`: for team-sourced waves, 1 = ahead-biased (default), -1 = from behind (anti-camping), 0 = any.
 */
export interface Wave {
  id: number;
  left: number;
  srcs: number[];
  anchor: number;
  hunt: number;
  repicks: number;
  side: Side;
  requeue?: boolean;
}

/** Drooler goo in flight (simulated on the server along the same arc the clients draw). */
export interface Glob {
  x1: number;
  y1: number;
  z1: number;
  t: number;
}
/** A damaging goo puddle on the floor. */
export interface Puddle {
  id: number;
  x: number;
  y: number;
  z: number;
  r: number;
  life: number;
  age: number;
  tick: number;
}
/** A firebomb's burning patch; `by`: id of the survivor who threw it (kill credit). */
export interface Fire {
  id: number;
  x: number;
  y: number;
  z: number;
  r: number;
  life: number;
  age: number;
  tick: number;
  by: number;
}
/**
 * Something commons flock to: a rattling Rattle Bomb (seconds until it goes off, who threw it and with which weapon)
 * or a ringing alarm car (w = -1: nothing goes off when it stops). `field`: the path field toward it; commons within
 * `tiles` of it come.
 */
export interface Lure {
  x: number;
  y: number;
  z: number;
  t: number;
  by: number;
  w: number;
  field: Int16Array;
  tiles: number;
}

/** A floating Rubber Duck decoy (Ch6 thrown lure that draws commons and pops cleanly). */
export interface Duck {
  id: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  t: number;
  by: number;
  w: number;
  node: number;
  field: Int16Array;
}

/** A dynamic pickup dropped into the world at runtime (e.g. Tooth Fairy drop; id >= 10000). */
export interface Drop {
  id: number;
  kind: LootKind;
  x: number;
  y: number;
  z: number;
}

export interface Checkpoint {
  step: number;
  doors: number;
  taken: number[];
}
