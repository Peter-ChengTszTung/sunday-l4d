// One co-op session: authoritative zombies, director, health, pickups and the
// chapter's quest steps. Players are trusted for their own movement and hit
// claims (validated loosely).
import type { WebSocket } from 'ws';
import {
  TILE,
  STOREY,
  LADDER_SPEED,
  ZOMBIE_LADDER,
  TICK_HZ,
  SNAP_EVERY,
  SNAP_FAR,
  SNAP_FAR_EVERY,
  MAX_PLAYERS,
  PLAYER,
  WEAPONS,
  ZTYPES,
  ZT,
  ZSTATE,
  SLEEP_ACT,
  PSTATE,
  SURVIVORS,
  CHARGER,
  DROOLER,
  ALARM,
  SNATCHER,
  PIGGY,
  PUFFER,
  WEEPER,
  WEEPER_ANGER_STEPS,
  LEAPER,
  BRUTE,
  FEAT,
  ANIM,
  FIRE,
  LURE,
  ARMOR,
  INTRO,
  introduced,
  isCommon,
  THROW_MAX,
  TRAP,
  packThrowables,
  weaponIndex,
  SURVIVOR_RULES,
  healAmount,
  MEDS,
  medIndex,
  packMeds,
  medUseful,
  MOUNT,
  isBoss,
  isSignature,
  PSTATUS,
  ESPRESSO,
  isRooter,
  BUBBLE,
  DUCK,
  SPLASH,
  type DifficultyId,
  type WeaponDef,
  type WeaponId,
  type ZombieDef,
} from '../shared/constants';
import {
  F,
  cellOf,
  type HoldStage,
  type Level,
  type LootKind,
  type Mount,
  type Pos3,
  type Rect,
  type Step,
  type Trap,
  type Vec2,
} from '../shared/level';
import { CHAPTERS, chapterCount, chapterNo, nextChapter } from '../shared/chapters';
import type {
  ClientMsg,
  GameEvent,
  PlayerSnap,
  ServerMsg,
  SnapMsg,
  ZombieSnap,
  ZombieWire,
} from '../shared/protocol';
import {
  INF,
  rand,
  r2,
  HOLD_SCALE,
  DIRS8,
  EYE,
  isCrouched,
  REACH_DY,
  WANDERERS,
  MIN_SPAWN_DIST,
  ZONE_MIN,
  ZONE_GUN_GAP,
  CLUSTER,
  FLANK_CHANCE,
  FLANK_MIN,
  NOISE_REACH,
  GOO_HUNT,
  DIRECTOR,
  DIFFICULTY,
  BRUTE_HP,
  BRUTE_PAIR,
  BRUTE_CATCHUP,
  HORDE,
  LOOT,
  DIRECTOR_DEBUG,
  roll,
  defaultHoldScript,
  AMBUSHER,
  MAX_LIFT,
  TP_GRACE,
  SLOTTED,
  GRABBER,
  FOCUS,
  BIG_HOLD,
  GATE_NAG,
  TRAP_HORDE,
  MOB_RAMP,
  TRAP_TEAM,
  PIN_HELP,
  WALK,
  PICK,
  POS,
  AVOID,
  CROWD,
  COVER,
  WS_RING,
  WS_EXTRA_MAX,
  type Side,
} from './tuning';
import { zombieAux } from './types';
import { chaseClimb, tickClimb } from './climbing';
import type {
  Player,
  Zombie,
  Wave,
  Glob,
  Puddle,
  Fire,
  Lure,
  Duck,
  Drop,
  Checkpoint,
  HitInfo,
  Corpse,
} from './types';
import { QUIET } from '../shared/quests';
import { bossDef, bossHp, type BossHost, type BossArena, type BossDef } from './bosses';
import { specialDef } from './specials';
import { Hiders, type HiderHost } from './specials/hiders';
import { Quests, type QuestHost } from './quests';
import { BOSS_TYPE, bossIdOf } from '../shared/bosses';
import { dataFor, objectiveCells, type ChapterData } from './chapterdata';
import { onFire, onBlast, onShove, applyBlast, type CombatHost } from './combat';
import { Traps, type TrapHost } from './traps';
import { Bursts, type BurstHost, type BurstMode } from './bursts';
import { Sandbox, debugShape } from './sandbox';
import { DSHAPE } from '../shared/testcmd';
import { distToSeg, sideOf, fromBehind, yawFromTo } from '../shared/geom';
import { isTestRoom } from '../shared/testroom';

const enum Phase {
  BUILD_UP,
  SUSTAIN,
  FADE,
  RELAX,
}
const PHASE_NAMES = ['BUILD_UP', 'SUSTAIN', 'FADE', 'RELAX'];

/** `pickSpawnCell`'s `ahead` for a team-sourced wave's side. */
const waveAhead = (w: Wave) => (w.side < 0 ? -1 : w.side > 0 ? 0.75 : 0);

/** Offsets (m) around an authored spawn point where extra survivors may stand (Room.spawnSlot). */
const SLOT_OFFS: [number, number][] = [
  [1.2, 0],
  [-1.2, 0],
  [0, 1.2],
  [0, -1.2],
  [0.85, 0.85],
  [-0.85, 0.85],
  [0.85, -0.85],
  [-0.85, -0.85],
];
/** A held survivor's 'p' mv (their movement keys) older than this many seconds counts as hands off (the client sends every 0.05 s). */
const MV_STALE = 0.3;
const SLEEP_RESTS = [SLEEP_ACT.SWAY, SLEEP_ACT.DOZE, SLEEP_ACT.RUB_EYES] as const;

export type { Player } from './types';

/** The dev 'dbgb' message (see Room.debugBurst). */
type DbgBurst = Extract<ClientMsg, { t: 'dbgb' }>;

/** `pickTarget`'s result: who a zombie goes for, how far (floor to floor), and the field it paths on. */
interface Pick {
  tgt: Player | null;
  d: number;
  field: Int16Array;
}

/**
 * Per-zombie context for the state handlers in updateZombies. One instance is reused for every
 * zombie (no per-zombie allocation): handlers must not hold on to it. `hd`: flat distance to the
 * target; `level`: on the same floor (or flight of stairs); `seen`: memoised sight (-1 = not yet
 * tested this tick, see `sees`). `go`: the door mask for this tick's movement.
 */
export interface ZCtx {
  dt: number;
  go: number;
  players: Player[];
  zs: Zombie[];
  z: Zombie;
  T: ZombieDef;
  zn: number;
  tgt: Player;
  d: number;
  hd: number;
  level: boolean;
  field: Int16Array;
  seen: number;
}

/** The module driving zombies of `type`: a signature boss's (server/bosses) or a module-driven special's (server/specials). */
const modDef = (type: number): BossDef | undefined => bossDef(type) ?? specialDef(type);

export class Room implements CombatHost, TrapHost, BurstHost, BossHost, QuestHost, HiderHost {
  players = new Map<number, Player>();
  zombies = new Map<number, Zombie>();
  private nextPid = 1;
  private nextZid = 1;
  private ch = 0;
  private cd!: ChapterData;
  L!: Level;
  private flow = new Int16Array(1);
  /** Which survivor (id, by `flowOwner[node]` index into `flowSrc`) each node of `flow` leads to: the nearest by walking. */
  private flowOwner = new Int8Array(1);
  private flowSrc: number[] = [];
  private tickN = 0;
  /** Snapshots sent (paces far zombies, SNAP_FAR_EVERY). */
  private snapN = 0;
  /** Someone joined: the next snapshot sends every zombie in full (they have none to fill [id] stubs from). */
  private snapAll = true;
  /** Dev-server test switches (the 'dbgf' message): no damage to survivors / no director zombies. */
  private dbgGod = false;
  private dbgCalm = false;
  private interval: ReturnType<typeof setInterval>;
  doors = 0;
  state: 'play' | 'won' | 'lost' = 'play';
  private endTimer = 0;
  private started = false;
  private step = 0;
  private holdout = -1; // seconds left; -1 = not running
  /**
   * The running holdout's script: stages, each one's end (seconds into the holdout, scaled), total
   * length, current stage index, seconds to the next final-stage special refill, and a Brute the
   * current stage still owes (retried every second until one fits).
   */
  private hs = this.freshHold();
  /** Lane cells of the Big Hold On just won, while its escape step runs (trickle from every lane); null otherwise. */
  private escape: { step: number; names: string[]; t: number } | null = null;
  private collected = 0;
  private checkpoint: Checkpoint | null = null;
  private taken = new Set<number>();
  /** Loot thinning (thinLoot): this attempt's medkits in reveal order, and those currently held back. */
  private medOrder: number[] = [];
  private smallOrder: number[] = [];
  /** Each safe room's (start + checkpoints) medkits in reveal order: one per survivor is stocked. */
  private safeMeds: number[][] = [];
  private thinned = new Set<number>();
  /** Accepted helper → patient this tick, the source of ANIM.REVIVE and its optional target. */
  private readonly revivers = new Map<number, number>();
  events: GameEvent[] = [];
  time = 0;
  private kills = 0;
  private best = 0; // furthest progress (tiles) reached this attempt
  private pendingBrute = false;
  /** A step's signature boss still to come (Step.boss): its type and placed spot (null spot: hidden, ahead). Retried every tick until it fits. */
  private pendingBoss: { type: number; at: Vec2 | null } | null = null;
  /** Commons that died lately, oldest first (BossHost.corpses): the Night Nurse's patients. */
  private corpseList: Corpse[] = [];
  /** Scratch for pathTiles' bounded search. */
  private ptField = new Int16Array(1);
  private ptList = new Int32Array(1);
  private ptN = 0;
  /** Furthest route progress (ChapterData.route tiles) this attempt, and where the roaming Brute comes (-1 = none/spawned). */
  private routeBest = 0;
  /** When the last horde, trap wave or burst room came (MOB_RAMP); -Infinity: none this attempt. */
  private lastMobAt = -Infinity;
  private bossAt = -1;
  private globs: Glob[] = [];
  private puddles: Puddle[] = [];
  private nextPuddle = 1;
  private fires: Fire[] = [];
  /** Brute debris in flight (lands at x, y, z after t s), and where each heaving Brute last saw its mark (by zombie id). */
  private rocks: { x: number; y: number; z: number; t: number; zid: number }[] = [];
  private heaves = new Map<number, Pos3>();
  /**
   * Survivors (ids) who joined since the last snapshot: theirs carries catch-up events (a boss already about, carry
   * items off their spots), worked out when it is sent and put before the tick's own events (see catchUp).
   */
  private late = new Set<number>();
  /** Per survivor (id): seconds in goo, seconds since out of it, time to the next sizzle and damage owed (updateGoo). */
  private goo = new Map<number, { inT: number; out: number; tick: number; acc: number }>();
  private lures: Lure[] = [];
  private ducks: Duck[] = [];
  private nextDuck = 1;
  private drops = new Map<number, Drop>();
  private nextDrop = 10000;
  private lastWakeSpike = -Infinity;
  /** Booby traps (server/traps.ts). */
  readonly traps = new Traps(this);
  /** Burst rooms (server/bursts.ts): which are live is never sent to a client before one bursts. */
  readonly bursts = new Bursts(this);
  /** Chapter 5's quest kinds and vehicles (server/quests.ts), and its Under-Bed hide spots (server/specials/hiders.ts); docs/ch5-contract.md. */
  readonly quests = new Quests(this);
  readonly hiders = new Hiders(this);
  /** Where the step boss now up was told to be (BossHost.arena): its zombie id, type and arena. */
  private stepArena: { zid: number; arena: BossArena } | null = null;
  /** Route point where this attempt's Weeper sits (-1 = none/placed). */
  private weeperAt = -1;
  /** Earliest `time` the director may send another Alarm Clock. */
  private alarmAt = 0;
  private t = { flow: 0, ambient: 3, horde: 90, special: 25, hordeTick: 0, wander: 0 };
  /**
   * Wanderer regions this attempt (index = region id): rolled budget, sleepers placed so far, and
   * spent (a survivor came within WANDERERS.visit tiles: never placed into again). `reach`: scratch
   * field for the region pass.
   */
  private wander = {
    budget: new Int16Array(0),
    placed: new Int16Array(0),
    spent: new Uint8Array(0),
    minD: new Int16Array(0),
  };
  private reach = new Int16Array(1);
  /** Director pacing phase, seconds in it, `best` when it began, and how long it lasts (SUSTAIN/RELAX). */
  private phase = Phase.BUILD_UP;
  private phaseT = 0;
  private phaseBest = 0;
  private phaseLen = 0;
  /** Room time `best` last increased; seconds of BUILD_UP since then (anti-camping). */
  private advancedAt = 0;
  private campT = 0;
  /** Closest the team has been to the current objective (path tiles), for the objective field `objSeenKey`. */
  private objBest = INF;
  private objSeenKey = '';
  /** Specials: room time each type may fill a slot again; when the current holders attack anyway (Infinity = none holding). */
  private spReady: number[] = ZTYPES.map(() => 0);
  private ambushUntil = Infinity;
  /** Lone wolf: id of the survivor singled out (0 = none), seconds each has been cut off, and the BFS field toward the loner. */
  private loner = 0;
  private isoT = new Map<number, number>();
  private lonerField = new Int16Array(1);
  private isoScratch = new Int16Array(1);

  /** Path field toward an awake Weeper's victim (she goes for them, not whoever is nearest); refreshed with the flow field. */
  private weeperField = new Int16Array(1);
  /** Horde focus (FOCUS): id of the survivor the commons all go for (0 = none), when they were picked, and the BFS field toward them. */
  private focus = 0;
  private focusAt = 0;
  private focusField = new Int16Array(1);
  /** Scratch for Level.neighbors8. */
  private nb: number[] = [0, 0, 0, 0, 0, 0, 0, 0];
  /** Node the last flowStep headed for (its own node when it returned null). */
  private stepNode = 0;
  /** Ladder node -> zombies on (or stepping onto) it this tick (at most `diff.ladder`, see updateZombies). */
  private onLadder = new Map<number, number>();
  private climbCells = new Set<number>();
  /** Scratch reused by every zombie in updateZombies (pickTarget's result, the handlers' context). */
  private pick: Pick = { tgt: null, d: Infinity, field: this.flow };
  private zc: ZCtx = {
    dt: 0,
    go: 0,
    players: [],
    zs: [],
    z: null!,
    T: ZTYPES[0],
    zn: 0,
    tgt: null!,
    d: 0,
    hd: 0,
    level: false,
    field: this.flow,
    seen: -1,
  };
  /** BFS distance to the current objective (recomputed when the step, doors or items change). */
  private objField = new Int16Array(1);
  private objKey = '';
  private perchMemo = { doors: -1, size: new Map<number, number>() };
  private nearCache: { t: number; cells: number[] } = { t: -1, cells: [] };
  private waves: Wave[] = [];
  private nextWave = 1;
  /** Goo-marked survivors (pid → room time the mark wears off) and the BFS field toward them. */
  private marks = new Map<number, number>();
  private markFlow = new Int16Array(1);
  private noiseField = new Int16Array(1);
  /** Source nodes of the last `flow` and node of the last focus field (-1 = none): the crowd fields start from the same ones. */
  private flowNodes: number[] = [];
  private focusNode = -1;
  /**
   * Crowd-aware walk fields (CROWD) for commons on `flow` / `focusField`, valid while `crowdOk`
   * (`crowdFocusOn`: the focus one was built, not the flow one); `crowdIn`: ticks until the next rebuild.
   * `dens`: smoothed zombies per node on the nodes in `densList` (`inDens` marks them); `crowdCost`: its extra step cost.
   */
  private crowdFlow = new Int16Array(1);
  private crowdFocus = new Int16Array(1);
  private crowdOk = false;
  private crowdIn = 0;
  private crowdFocusOn = false;
  private dens = new Float32Array(1);
  private crowdCost = new Uint8Array(1);
  private inDens = new Uint8Array(1);
  private densList: number[] = [];
  /** Nodes with a walking common on them at the last crowd rebuild (the search stops past the last). */
  private need = new Uint8Array(1);
  private needList: number[] = [];
  /** Bucket queue for wsearch: WS_RING buckets, so a step may cost at most WS_RING - 1 (extra costs clamped to WS_EXTRA_MAX). */
  private wq: number[][] = Array.from({ length: WS_RING }, () => []);
  /** Scratch for wsearch's stop set when holders or Puffers bound it (stealthField, coverField). */
  private wNeed = new Uint8Array(1);
  private wNeedList: number[] = [];
  /** Tick that rebuilt the flow or crowd fields (heavy: the sight map and cover fields wait a tick), and the last tick a cover field was searched. */
  private heavyTick = -1;
  private coverTick = -1;
  /** Doors the caches (look-ahead points, spot fields, crowd, sight and cover fields) were built with. */
  private doorsSeen = -1;
  /** Per-tick spatial hash of zombies by tile cell (buildHash): indices into `hZs` grouped by bucket in `hIdx`, bucket b's run hStart[b]..hStart[b + 1]; `hCell`/`hB`: each one's cell (-1: dead) and bucket. */
  private hStart = new Int32Array(1);
  private hB = new Int32Array(64);
  private hMask = 0;
  private hIdx = new Int32Array(64);
  private hCell = new Int32Array(64);
  private hZs: Zombie[] = [];
  private hTick = -1;
  /**
   * Approach through cover (COVER): what standing survivors can see (`visMap` 0/1/2 on the nodes in
   * `visList`; the latest pass tracing it started at room time `visAt`), the extra step cost of seen nodes for holders and the Puffer, and
   * per base field the holders' hidden-spot field and the Puffer's covered field (null: no target).
   */
  private visMap = new Uint8Array(1);
  private visList: number[] = [];
  private visAt = -Infinity;
  private stealthCost = new Uint8Array(1);
  private pufferCost = new Uint8Array(1);
  private mark = new Uint8Array(1);
  /**
   * The sight map being traced (stepVisibility), swapped into `visMap` when done: survivors to trace
   * (x, floor y, z, storey, 4 numbers each), cursor (survivor index, tile index into its storeys x rows
   * x columns), rays it took (the room time it started is `visAt`), the last full pass's ray count,
   * whether a pass is running, whether a finished map exists (`visOk`), and the room time anything last
   * asked for it.
   */
  private visNext = new Uint8Array(1);
  private visNextList: number[] = [];
  private visSrc: number[] = [];
  private visI = 0;
  private visK = 0;
  private visRays = 0;
  private visEst = 0;
  private visRun = false;
  private visOk = false;
  private visWant = -Infinity;
  private stealth = new Map<Int16Array, { at: number; f: Int16Array; ok: boolean }>();
  private covered = new Map<Int16Array, { at: number; f: Int16Array; ok: boolean }>();

  /**
   * The Testing Room's command layer (server/sandbox.ts, docs/testing-room.md): set only for the Testing Room map
   * on a dev server (allowDebug). Every `this.sandbox` test in this file is a Testing Room hook; null in real games.
   */
  readonly sandbox: Sandbox | null;
  /** Shown in the lobby's room list (never a Testing Room). */
  readonly listed: boolean;

  /**
   * `startAt`: step index of a checkpoint (gather) step to begin the chapter in that safe room,
   * or -1 for the chapter start. `listed`: shown in the lobby's room list. `difficulty`: DIFFICULTY row, fixed for the
   * room's life (only the Testing Room's 'difficulty' command changes it).
   */
  constructor(
    public code: string,
    chapter = 0,
    readonly allowDebug = false,
    startAt = -1,
    listed = true,
    public difficulty: DifficultyId = 'normal',
    allowTest = allowDebug,
  ) {
    // The Testing Room exists only where the server allows it (server/index.ts ALLOW_TESTROOM); anywhere else its id
    // falls back to chapter 1. It is never listed.
    if (isTestRoom(chapter) && !allowTest) chapter = 0;
    this.sandbox = isTestRoom(chapter) ? new Sandbox(this) : null;
    this.listed = listed && !this.sandbox;
    this.loadChapter(chapter);
    const cp = this.checkpointFor(startAt);
    if (cp) {
      this.checkpoint = cp;
      this.reset(true, true);
    } else this.reset(false);
    this.interval = setInterval(() => this.tick(1 / TICK_HZ), 1000 / TICK_HZ);
  }

  destroy(): void {
    clearInterval(this.interval);
  }
  /** Weapons may be fired without having been picked up (server/combat.ts): dev servers and the Testing Room. */
  get anyWeapon(): boolean {
    return this.allowDebug || !!this.sandbox;
  }

  get chapter(): number {
    return this.ch;
  }
  /** This room's difficulty multipliers (DIFFICULTY). */
  private get diff() {
    return DIFFICULTY[this.difficulty];
  }
  /** A Big Hold On is running (a holdout on a `big` step). */
  private get bigHold(): boolean {
    return this.holdout >= 0 && this.hs.big;
  }
  /** Special slots for `n` survivors, after difficulty. */
  private specialSlots(n: number): number {
    const S = DIRECTOR.specials.slots;
    return Math.min(
      this.slotCap(),
      Math.max(1, S[Math.min(Math.max(n, 1), S.length) - 1] + this.slotBonus(n)),
    );
  }
  /** Campaign position for INTRO: chapter + fraction of its route walked this attempt, shifted by difficulty. */
  private get pos(): number {
    return (
      this.ch + Math.min(1, this.routeBest / Math.max(1, this.cd.route.total)) + this.diff.intro
    );
  }
  /** Most specials alive at once this early in the campaign (INTRO.slots); Infinity later on. */
  private slotCap(): number {
    const pos = this.pos;
    for (const [at, cap] of INTRO.slots) if (pos < at) return cap;
    return Infinity;
  }
  /** The type for a new common: a walker, or (rarely, once introduced) an uncommon variant. */
  commonType(): number {
    const pos = this.pos;
    let r = Math.random();
    for (const [type, chance] of Object.entries(DIRECTOR.uncommon)) {
      if (introduced(+type, pos, this.ch) && (r -= chance) < 0) return +type;
    }
    return ZT.WALKER;
  }
  /** Extra special slots from difficulty for `n` survivors. */
  private slotBonus(n: number): number {
    const B = this.diff.slots;
    return B[Math.min(Math.max(n, 1), B.length) - 1];
  }
  /** Survivor-side rules for this room's difficulty. */
  private get rules() {
    return SURVIVOR_RULES[this.difficulty];
  }
  /** A wave of `base` walkers (a full horde is HORDE.base + HORDE.per x n), after difficulty. */
  private mobSize(base: number): number {
    return Math.max(1, Math.round(base * this.diff.mob));
  }
  private get def() {
    return this.L.def;
  }
  private get cur(): Step | undefined {
    return this.def.steps[this.step];
  }

  private loadChapter(ch: number): void {
    this.ch = isTestRoom(ch) ? ch : ((ch % chapterCount()) + chapterCount()) % chapterCount();
    this.useData(dataFor(this.ch));
  }
  /** Dev scripts: play a level built in place (scripts/check-bursts.ts), as chapter `ch` for pacing, from its start. */
  loadTestLevel(cd: ChapterData): void {
    this.useData(cd);
    this.reset(false);
  }
  private useData(cd: ChapterData): void {
    this.cd = cd;
    this.L = this.cd.L;
    this.flow = new Int16Array(this.L.N);
    this.crowdOk = false;
    this.stealth.clear();
    this.covered.clear();
    this.visAt = -Infinity;
    this.visOk = false;
    this.visRun = false;
    this.posBufs.length = 0;
    this.doorsSeen = -1;
    this.checkpoint = null;
  }

  // ------------------------------------------------------------------ setup
  /**
   * Checkpoint state as if the team had just completed checkpoint step `step` (objective
   * machines and quest items before it count as done). Null if `step` isn't a checkpoint.
   */
  private checkpointFor(step: number): Checkpoint | null {
    const s = this.def.steps[step];
    if (!s || s.kind !== 'gather' || !s.checkpoint) return null;
    const taken: number[] = [];
    for (let i = 0; i <= step; i++) {
      const t = this.def.steps[i];
      if ((t.kind === 'use' || t.kind === 'ride') && t.target !== undefined) taken.push(t.target);
      if (t.kind === 'collect')
        for (const p of this.def.pickups)
          if (p.kind === 'item' && p.group === t.group) taken.push(p.id);
      // Chapter 5's kinds: carried items are delivered (a `carry` step, a hold's carry gates), a split's switches thrown.
      if (t.kind === 'carry' || t.gates?.some((g) => g.carry !== undefined))
        for (const p of this.def.pickups)
          if (p.kind === 'item' && p.group === t.group) taken.push(p.id);
      if (t.kind === 'split' && t.pair) taken.push(...t.pair);
    }
    return { step, doors: this.L.doorsAfter(step + 1), taken };
  }

  /** Where a player (re)spawns when there's no teammate to join: the active checkpoint's safe room or the start. */
  private spawnPoints(): Vec2[] {
    return (this.checkpoint && this.def.checkpointSpawns[this.checkpoint.step]) || this.def.spawns;
  }

  /** Lobby room-list entry. */
  info() {
    const s = this.cur;
    return {
      code: this.code,
      ch: this.ch,
      title: this.def.title,
      step: this.step + 1,
      steps: this.def.steps.length,
      objective: s ? s.objective : '',
      players: [...this.players.values()].map((p) => p.name),
      max: MAX_PLAYERS,
      state: this.state,
      diff: this.difficulty,
    };
  }

  /**
   * Start the chapter, or (fromCheckpoint) restart at the last checkpoint. `freshStart`: a new run
   * that begins at the checkpoint (picked in the lobby) rather than a restart after a wipe. `carry`: the team walked
   * in from the previous part of the same chapter (advance), so each survivor keeps their kit (spawnPlayer).
   */
  reset(fromCheckpoint: boolean, freshStart = false, carry = false): void {
    const cp = fromCheckpoint ? this.checkpoint : null;
    this.zombies = new Map();
    this.nextZid = 1;
    this.state = 'play';
    this.endTimer = 0;
    if (this.holdout >= 0 && this.hs.big && !process.env.NODE_ENV?.startsWith('prod')) {
      const st = this.hs.stat;
      console.log(
        `[big hold ${this.code}] ch${chapterNo(this.ch)} lost at ${(this.time - st.t0).toFixed(0)} s of ${(this.hs.total / HOLD_SCALE).toFixed(0)}, ${this.players.size} survivors: ${st.spawned} commons spawned, peak ${st.peak} alive, ${st.downs} downs, ${st.deaths} deaths, ${st.gunKills} gun kills`,
      );
    }
    this.holdout = -1;
    this.escape = null;
    this.hs = this.freshHold();
    this.collected = 0;
    this.time = cp && !freshStart ? this.time : 0;
    if (!cp || freshStart) this.kills = 0;
    if (!cp) this.checkpoint = null;
    this.pendingBrute = false;
    this.pendingBoss = null;
    this.corpseList = [];
    this.stepArena = null;
    this.clearHazards();
    this.alarmAt = 0;
    this.lastWakeSpike = -Infinity;
    this.waves = [];
    this.marks.clear();
    this.t = {
      flow: 0,
      ambient: 3,
      horde: roll(DIRECTOR.mobFirst) * this.diff.mobEvery,
      special: roll(DIRECTOR.specials.first) * this.diff.spCd,
      hordeTick: 0,
      wander: 0,
    };
    // Burst rooms all start shut and are picked afresh: a checkpoint's mask never keeps a side door open.
    this.doors = cp ? cp.doors & ~this.sideDoors() : 0;
    this.bursts.reset();
    this.taken = new Set(cp ? cp.taken : []);
    this.thinLoot();
    this.step = cp ? cp.step + 1 : 0;
    this.quests.reset(this.step);
    this.started = !!cp;
    // keepGear: a checkpoint restart, or (with a chapter index the client was not on) the next part of the same chapter.
    this.events = [
      [
        'reset',
        this.ch,
        this.step,
        this.doors,
        [...this.taken],
        (cp && !freshStart) || carry ? 1 : 0,
      ],
    ];
    const spawns = this.spawnPoints();
    let slot = 0;
    for (const p of this.players.values())
      this.spawnPlayer(p, this.spawnSlot(spawns, slot++), !cp || freshStart, carry);
    // Under-Beds go under their props now, with the survivors at the start and the world fresh (server/specials/hiders.ts).
    this.hiders.reset(!this.sandbox);
    const sp = spawns[0];
    this.best = this.progressAt(sp.x, sp.y ?? 0, sp.z);
    this.routeBest = 0;
    this.resetPacing();
    this.beginStep(true);
    this.rollBoss();
    this.rollWeeper();
    this.resetWanderers();
    this.placeWanderers();
  }

  /**
   * Roll which loot this attempt leaves out (LOOT): marked taken, so clients never show it. Medkits
   * outside safe rooms scale with the squad; each safe room stocks one medkit per survivor; ammo piles
   * are halved because each one now serves every survivor.
   */
  private thinLoot(): void {
    const shuffle = <T>(a: T[]): T[] => {
      for (let i = a.length - 1; i > 0; i--) {
        const j = (Math.random() * (i + 1)) | 0;
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    };
    // `keep` loot (a holdout's supply cache) is never rolled away.
    const meds = this.def.pickups.filter(
      (p) => p.kind === 'medkit' && !p.keep && !this.taken.has(p.id),
    );
    const inSafe = new Set(this.L.safeRooms().flat());
    this.safeMeds = this.L.safeRooms().map((r) =>
      shuffle(r.filter((id) => this.def.pickups[id].kind === 'medkit' && !this.taken.has(id))),
    );
    // A Big Hold On's supply stand (its `keep` medkits within 6 tiles) stocks one per survivor, like a safe room.
    for (const st of this.def.steps) {
      if (!st.big) continue;
      const near = this.def.pickups.filter(
        (p) =>
          p.kind === 'medkit' &&
          p.keep &&
          !this.taken.has(p.id) &&
          Math.abs((p.y ?? 0) - (st.at.y ?? 0)) < 1 &&
          Math.hypot(p.x - st.at.x, p.z - st.at.z) <= 12,
      );
      if (near.length) this.safeMeds.push(shuffle(near.map((p) => p.id)));
    }
    this.medOrder = shuffle(meds.filter((p) => !inSafe.has(p.id)).map((p) => p.id));
    this.smallOrder = shuffle(
      this.def.pickups
        .filter((p) => medIndex(p.kind) > 0 && !p.keep && !this.taken.has(p.id))
        .map((p) => p.id),
    );
    const squad = this.squad();
    this.thinned = new Set([
      ...this.medOrder.slice(this.medLimit()),
      ...this.smallOrder.slice(this.smallLimit()),
      ...this.safeMeds.flatMap((r) => r.slice(squad)),
    ]);
    for (const id of this.thinned) this.taken.add(id);
    const ammo = shuffle(
      this.def.pickups.filter((p) => p.kind === 'ammo' && !p.keep && !this.taken.has(p.id)),
    );
    for (const p of ammo.slice(Math.ceil(ammo.length * LOOT.ammo))) this.taken.add(p.id);
  }
  private squad(): number {
    return Math.max(1, this.players.size);
  }
  private medLimit(): number {
    return LOOT.medBase + LOOT.medPer * this.squad();
  }
  private smallLimit(): number {
    return LOOT.smallBase + LOOT.smallPer * this.squad();
  }
  /** The squad grew: put back thinned medkits up to the new limits (clients get a 'loot' event). */
  private revealLoot(): void {
    const back = [
      ...this.medOrder.slice(0, this.medLimit()),
      ...this.smallOrder.slice(0, this.smallLimit()),
      ...this.safeMeds.flatMap((r) => r.slice(0, this.squad())),
    ].filter((id) => this.thinned.has(id));
    if (!back.length) return;
    for (const id of back) {
      this.thinned.delete(id);
      this.taken.delete(id);
    }
    this.events.push(['loot', back]);
  }

  /** Extra spawn spots per authored list (spawnSlot), worked out once per list. */
  private slotCache = new WeakMap<Vec2[], Vec2[]>();
  /**
   * Spawn point for slot `i` of a safe room's `pts` (maps author four). Slots past the list take open spots
   * around the authored ones, each as far as it can be from every spot already taken, so a squad of eight
   * stands on eight spots rather than four stacked pairs.
   */
  private spawnSlot(pts: Vec2[], i: number): Vec2 {
    if (i < pts.length) return pts[i];
    let extra = this.slotCache.get(pts);
    if (!extra) {
      extra = [];
      const taken = [...pts];
      const cands = pts
        .flatMap((p) => SLOT_OFFS.map(([dx, dz]) => ({ x: p.x + dx, z: p.z + dz, y: p.y })))
        .filter((c) => this.fits(c));
      while (taken.length < MAX_PLAYERS && cands.length) {
        let best = -1,
          bestD = -1;
        cands.forEach((c, k) => {
          const d = Math.min(...taken.map((t) => Math.hypot(t.x - c.x, t.z - c.z)));
          if (d > bestD) {
            bestD = d;
            best = k;
          }
        });
        const [c] = cands.splice(best, 1);
        taken.push(c);
        extra.push(c);
      }
      this.slotCache.set(pts, extra);
    }
    return extra.length ? extra[(i - pts.length) % extra.length] : pts[i % pts.length];
  }

  /**
   * Put `p` at spawn point `s0` on their feet. `fresh`: a new run (starting pistol, empty pockets, kill count 0).
   * `carry` (with `fresh`): the next part of the same chapter: as fresh, but weapons, throwables, medical items and
   * armour come along, and health is what a safe room leaves (their own; 50 for one who was down or dead; downs cleared).
   */
  private spawnPlayer(p: Player, s0: Vec2, fresh: boolean, carry = false): void {
    const s = this.settle(s0),
      y = s.y;
    const kit = carry && p.primary !== undefined && !!p.meds,
      hp = p.st === PSTATE.ALIVE ? p.hp : 50,
      armor = p.armor;
    Object.assign(p, {
      x: s.x,
      y,
      z: s.z,
      ry: Math.PI,
      rx: 0,
      hp: PLAYER.hp,
      st: PSTATE.ALIVE,
      w: 0,
      anim: 0,
      revT: 0,
      reviving: 0,
      respawnT: 0,
      lastFire: 0,
      lastShove: 0,
      pinned: 0,
      freeAt: 0,
      fireW: 0,
      nades: [],
      shotAt: {},
      intensity: 0,
      buzzT: 0,
      using: -1,
      useAt: 0,
      downs: 0,
      selfRev: this.rules.selfRevives,
      revNeed: PLAYER.reviveTime,
      shoveFat: 0,
      ammoUsed: new Set<number>(),
      armor: 0,
      regen: 0,
      regenRate: 0,
      mount: -1,
      kdT: 0,
      sheetT: 0,
      mvx: 0,
      mvz: 0,
      mvAt: 0,
    });
    if (kit) {
      p.hp = Math.max(1, Math.min(PLAYER.hp, hp || PLAYER.hp));
      p.armor = armor || 0;
    } else {
      if (fresh || p.primary === undefined) {
        p.primary = -1;
        p.sidearm = 0;
        p.melee = -1;
        p.thr = {};
      }
      if (fresh || !p.meds) p.meds = MEDS.map(() => 0);
    }
    if (fresh) p.kills = 0;
    this.place(p);
    this.events.push(['tp', p.id, s.x, s.z, Math.PI, r2(y)]);
    p.freeAt = this.time + TP_GRACE;
  }

  /** A spawn point standing on real floor: its own tile's floor height (stairs included), else the nearest open tile. */
  private settle(s: Vec2): Pos3 {
    if (this.fits(s)) {
      const L = this.L,
        n = L.nodeAt(s.x, s.y ?? 0, s.z);
      return { x: s.x, y: L.heightAt(n, s.x, s.z), z: s.z };
    }
    return this.nearestOpen(s);
  }
  /** A survivor's whole body fits standing at `s` on its storey, not just its centre (an offset can brush a machine or a wall). */
  private fits(s: Vec2): boolean {
    const L = this.L,
      y = s.y ?? 0,
      n = L.nodeAt(s.x, y, s.z);
    return (
      !L.blocked(n, this.doors) &&
      Math.abs(L.heightAt(n, s.x, s.z) - y) <= STOREY / 2 &&
      !L.boxBlocked(s.x, L.heightAt(n, s.x, s.z), s.z, PLAYER.radius, this.doors)
    );
  }

  /** Refresh a survivor's floor height and node after they (or the server) moved them. */
  private place(p: Player): void {
    const L = this.L,
      n = L.nodeAt(p.x, p.y, p.z);
    p.node = n;
    p.gy =
      L.levels === 1
        ? 0
        : L.def.solid[n] === 1 && L.def.doorCell[n] < 0
          ? p.y
          : L.heightAt(n, p.x, p.z);
  }
  /** Walk-graph node a zombie (or any point with a floor height) is on. */
  private nodeOf(o: Pos3): number {
    return this.L.nodeAt(o.x, o.y, o.z);
  }
  /** Eye-to-eye sight between things standing at floor heights ay and by. */
  sight(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
    return this.L.hasLOS(ax, ay + EYE, az, bx, by + EYE, bz, this.doors);
  }

  addPlayer(ws: WebSocket, name: string): Player | null {
    if (this.players.size >= MAX_PLAYERS) return null;
    const used = new Set([...this.players.values()].map((p) => p.look));
    let look = 0;
    while (used.has(look)) look++;
    const p = {
      id: this.nextPid++,
      ws,
      name: name || SURVIVORS[look].name,
      look,
      meds: MEDS.map(() => 0),
      kills: 0,
    } as Player;
    // Beside a non-riding standing survivor, else non-riding downed one, else active step boarding deck (never onto a riding mate).
    const mate =
      this.standing().find((q) => !this.quests.riding(q)) ??
      this.watchers().find((q) => !this.quests.riding(q));
    this.players.set(p.id, p);
    this.snapAll = true;
    this.revealLoot();
    const spawns = this.spawnPoints();
    this.spawnPlayer(p, this.spawnSlot(spawns, look), true);
    // Late joiners start beside the team if the run is already under way.
    if (this.started || this.step > 0) {
      const at = mate
        ? { x: mate.x, y: mate.gy, z: mate.z, ry: mate.ry }
        : this.standing().length
          ? this.deckFallback()
          : null;
      if (at) {
        p.x = at.x;
        p.y = at.y;
        p.z = at.z;
        this.place(p);
        this.events.pop();
        this.events.push(['tp', p.id, p.x, p.z, at.ry, r2(p.y)]);
        p.freeAt = this.time + TP_GRACE;
      }
    }
    this.send(p, {
      t: 'w',
      id: p.id,
      room: this.code,
      ch: this.ch,
      step: this.step,
      taken: [...this.taken],
      doors: this.doors,
      x: p.x,
      z: p.z,
      y: r2(p.y),
      debug: this.allowDebug ? 1 : 0,
      diff: this.difficulty,
      tr: this.traps.states(),
      ton: this.traps.live ? 1 : 0,
    });
    this.broadcastRoster();
    this.events.push(['msg', `${p.name} joined the squad`]);
    // A signature boss already about, carry items off their spots: they get those with their next snapshot (catchUp).
    this.late.add(p.id);
    return p;
  }
  /**
   * What a survivor who joined since the last snapshot needs besides it: a signature boss's announcement and where
   * every carry item is (server/quests.ts). It is the state as it stands now and goes BEFORE this snapshot's own
   * events, which then replay on top of it and end in the same state; anything those events already say themselves is
   * left out (so a drum dropped and delivered since the join is not shown lying about, and nothing is announced twice).
   */
  private catchUp(): GameEvent[] {
    const out: GameEvent[] = [];
    const said = (k: 'boss' | 'cy' | 'drop', id: number): boolean =>
      this.events.some((e) => e[0] === k && (k === 'boss' ? e[2] : e[1]) === id);
    const seenBoss = new Set<string>();
    for (const e of this.events) {
      if (e[0] !== 'boss') continue;
      const bid = bossIdOf(e[1]);
      if (bid) seenBoss.add(bid);
    }
    for (const z of this.zombies.values()) {
      const bid = isSignature(z.type) ? bossIdOf(z.type) : null;
      if (!bid || z.hp <= 0 || seenBoss.has(bid) || said('boss', z.id)) continue;
      seenBoss.add(bid);
      out.push(['boss', z.type, z.id]);
    }
    for (const e of this.quests.catchUp()) if (!said('cy', e[1] as number)) out.push(e);
    for (const d of this.drops.values())
      if (!said('drop', d.id)) out.push(['drop', d.id, d.kind, r2(d.x), r2(d.y), r2(d.z)]);
    return out;
  }

  /** Nobody real is left (Testing Room bots have no socket and don't count): the server closes the room. */
  abandoned(): boolean {
    for (const p of this.players.values()) if (!this.sandbox?.bots.has(p.id)) return false;
    return true;
  }

  removePlayer(p: Player): void {
    this.quests.drop(p);
    this.players.delete(p.id);
    this.goo.delete(p.id);
    this.toFields.delete(p.id);
    this.late.delete(p.id);
    this.broadcastRoster();
    this.events.push(['msg', `${p.name} left`]);
  }

  private broadcastRoster(): void {
    this.broadcast({
      t: 'ro',
      players: [...this.players.values()].map((p) => ({ id: p.id, name: p.name, look: p.look })),
    });
  }

  private send(p: Player, obj: ServerMsg): void {
    if (p.ws.readyState === 1) p.ws.send(JSON.stringify(obj));
  }
  private broadcast(obj: ServerMsg): void {
    const s = JSON.stringify(obj);
    for (const p of this.players.values()) if (p.ws.readyState === 1) p.ws.send(s);
  }

  standing(): Player[] {
    return [...this.players.values()].filter((p) => p.st === PSTATE.ALIVE);
  }
  /** Survivors whose camera is in the world (standing or downed): nothing may vanish in front of them. */
  private watchers(): Player[] {
    return [...this.players.values()].filter((p) => p.st !== PSTATE.DEAD);
  }
  private progressAt(x: number, y: number, z: number): number {
    if (!this.L.inBounds(cellOf(x), cellOf(z))) return 0;
    const v = this.cd.progress[this.L.nodeAt(x, y, z)];
    return v < INF ? v : 0;
  }

  // ------------------------------------------------------------------ quest
  private beginStep(silent = false): void {
    const s = this.cur;
    if (!s) return;
    if (this.escape && this.escape.step !== this.step) this.escape = null;
    if (this.escape) this.useLanes(this.escape.names);
    this.collected = 0;
    this.holdout = -1;
    if (!silent) this.events.push(['step', this.step]);
    // A holdout step starts its script now (its opening horde included); a lever with a holdout
    // saves both for the pull (the crescendo's opening burst), see onUse.
    if (s.kind === 'holdout') this.startHoldout(s);
    else if (s.horde && !((s.kind === 'use' || s.kind === 'ride') && s.hold)) this.horde();
    if (s.brute) this.pendingBrute = true;
    if (s.boss) this.pendingBoss = { type: BOSS_TYPE[s.boss], at: s.bossAt ?? null };
    this.quests.begin(s);
    this.routeBest = Math.max(this.routeBest, this.cd.route.start[this.step]);
  }

  private completeStep(): void {
    const s = this.cur;
    if (!s) return;
    for (const d of s.opens)
      if (!(this.doors & (1 << d))) {
        this.doors |= 1 << d;
        this.events.push(['door', d, 1]);
      }
    for (const d of s.closes)
      if (this.doors & (1 << d)) {
        this.doors &= ~(1 << d);
        this.events.push(['door', d, 0]);
        this.clearDoorway(d, s.area);
      }
    this.holdout = -1;
    this.quests.done(s); // Step.park: its vehicle now stands further on
    if (s.checkpoint) {
      // Only objective pickups stay taken across a checkpoint restart; loot respawns.
      const keep = [...this.taken].filter((id) => {
        const k = this.def.pickups[id]?.kind;
        return k === 'obj' || k === 'item';
      });
      this.checkpoint = { step: this.step, doors: this.doors & ~this.sideDoors(), taken: keep };
      this.events.push(['checkpoint']);
      // A safe room rescues the dead (beside whoever made it) and clears everyone's downs.
      const mate = this.standing()[0];
      for (const p of this.players.values()) {
        p.downs = 0;
        if (p.st === PSTATE.DEAD && mate) this.rescue(p, mate);
      }
    }
    // Testing Room: a quest step begun with 'quest' ends back at the room's idle step; nothing is ever won there.
    if (this.sandbox) {
      this.step = 0;
      this.events.push(['step', 0]);
      this.beginStep(true);
      return;
    }
    this.step++;
    if (this.step >= this.def.steps.length) {
      this.win();
      return;
    }
    this.beginStep();
  }
  // ------------------------------------------------- chapter 5 quests (QuestHost; server/quests.ts)
  get activeStep(): Step | undefined {
    return this.state === 'play' ? this.cur : undefined;
  }
  /** Index of the step in play. */
  get questStep(): number {
    return this.step;
  }
  get holding(): boolean {
    return this.holdout >= 0;
  }
  isTaken(id: number): boolean {
    return this.taken.has(id);
  }
  take(id: number): void {
    this.taken.add(id);
  }
  finishStep(): void {
    this.completeStep();
  }
  /** How fast `p`'s hands are: ESPRESSO.use while buzzing (PSTATUS.BUZZ), else 1. */
  useMul(p: Player): number {
    return p.buzzT > 0 ? ESPRESSO.use : 1;
  }
  carrying(p: Player): boolean {
    return this.quests.carrying(p);
  }
  wakeQuiet(x: number, y: number, z: number): void {
    this.alertNear(x, y, z, QUIET.wakeRadius);
  }
  quietWave(): void {
    this.horde(0);
  }
  holdPlayer(p: Player, x: number, y: number, zz: number): void {
    p.x = x;
    p.y = y;
    p.z = zz;
    this.place(p);
    p.gy = y;
  }
  releasePlayer(p: Player, x: number, y: number, zz: number): void {
    const s = this.nearestOpen({ x, y, z: zz });
    p.x = s.x;
    p.y = s.y;
    p.z = s.z;
    p.gy = s.y;
    this.place(p);
    p.freeAt = this.time + TP_GRACE;
    this.events.push(['tp', p.id, r2(p.x), r2(p.z), r2(p.ry), r2(p.y)]);
  }
  /** Testing Room ('quest'): begin step `i` of the map (its escort, carry or split), or go back to the idle step 0. */
  runQuest(i: number): void {
    if (!this.def.steps[i]) return;
    this.step = i;
    this.holdout = -1;
    // Whatever was on a shoulder or lying about goes home on every client first (the reset below is silent).
    this.quests.reset(i, true);
    // Its items and switches are fresh again (clients show them through 'loot').
    const back: number[] = [];
    for (const s of this.def.steps)
      for (const p of this.def.pickups)
        if (
          (s.target === p.id ||
            s.pair?.includes(p.id) ||
            (p.kind === 'item' && !!s.group && p.group === s.group)) &&
          this.taken.delete(p.id)
        )
          back.push(p.id);
    if (back.length) this.events.push(['loot', back]);
    this.beginStep();
  }

  /**
   * The step's next HoldGate, once the hold has run to it: true while it stops the timer. Passing it
   * (enough items in, or a survivor long enough in its area) moves on to the next.
   */
  private gateHolds(s: Step, stand: Player[], dt: number): boolean {
    const hs = this.hs,
      g = s.gates?.[hs.gate];
    hs.stall = false;
    hs.stallBy = 0;
    if (!g || hs.total - this.holdout < g.at * HOLD_SCALE) return false;
    if (hs.gateSaid !== hs.gate) {
      hs.gateSaid = hs.gate;
      hs.gateT = 0;
      hs.nag = GATE_NAG;
      if (g.msg) this.events.push(['msg', g.msg]);
      // While it stalls, the script may finish the stage the gate fell in but not start the next (a Brute, the
      // final): a team that hasn't found the crank yet gets the same wave, not ever harder ones.
      const at = g.at * HOLD_SCALE;
      hs.stallCap = hs.ends.find((e) => e > at) ?? Infinity;
    }
    let ok = false;
    if (g.carry !== undefined) ok = this.quests.delivered >= g.carry; // carried into g.area (server/quests.ts)
    else if (g.items !== undefined) ok = this.collected >= g.items;
    else if (g.area) {
      const by = stand.find((p) => this.L.inRect(p.x, p.y, p.z, g.area!));
      // Off the spot (grabbed, knocked away) the progress drains rather than resets: an interruption costs time, not the lot.
      hs.gateT = by ? hs.gateT + dt * this.useMul(by) : Math.max(0, hs.gateT - dt);
      hs.stallBy = by?.id ?? 0;
      ok = hs.gateT >= (g.secs ?? 0);
    } else ok = true;
    if (ok) {
      hs.gate++;
      return false;
    }
    hs.stall = true;
    // Say it again now and then while nobody is on it: one feed line scrolls away in a fight.
    if ((hs.nag -= dt) <= 0) {
      hs.nag = GATE_NAG;
      if (g.msg && !hs.stallBy) this.events.push(['msg', g.msg]);
    }
    return true;
  }

  /** The HoldGate stopping the timer, for the HUD: [gate index, progress 0-1 (area gates), survivor on it (0 = none)]. */
  private gateSnap(): [number, number, number] {
    const hs = this.hs,
      g = this.cur?.gates?.[hs.gate];
    return [hs.gate, g?.secs ? r2(Math.min(1, hs.gateT / g.secs)) : 0, hs.stallBy];
  }

  /** A holdout's timer ran out: log its summary (dev servers) and, after a Big Hold On, start the escape trickle. */
  private endHoldout(s: Step): void {
    const hs = this.hs;
    if (!hs.big) return;
    const st = hs.stat;
    if (!process.env.NODE_ENV?.startsWith('prod'))
      console.log(
        `[big hold ${this.code}] ch${chapterNo(this.ch)} "${s.objective}" won in ${(this.time - st.t0).toFixed(0)} s, ${this.players.size} survivors: ${st.spawned} commons spawned, peak ${st.peak} alive, ${st.downs} downs, ${st.deaths} deaths, ${this.kills - st.kills} kills (${st.gunKills} by guns)`,
      );
    const all = Object.keys(hs.lanes);
    if (all.length) this.escape = { step: this.step + 1, names: all, t: 0 };
  }

  private updateQuest(dt: number): void {
    const s = this.cur;
    if (!s) return;
    const stand = this.standing();
    if (this.holdout >= 0) {
      if (this.gateHolds(s, stand, dt)) return;
      this.holdout -= dt;
      if (s.kind === 'ride' && this.quests.rideRunning()) {
        if (this.holdout <= 0) this.holdout = 0.05;
        return;
      }
      if (this.holdout <= 0) {
        this.endHoldout(s);
        this.crescendoOver();
        this.completeStep();
      }
      return;
    }
    switch (s.kind) {
      case 'reach':
        if (s.area && stand.some((p) => this.L.inRect(p.x, p.y, p.z, s.area!))) this.completeStep();
        break;
      case 'gather':
        if (s.area && stand.length && stand.every((p) => this.L.inRect(p.x, p.y, p.z, s.area!)))
          this.completeStep();
        break;
      case 'collect':
        if (this.collected >= (s.count ?? 0)) this.completeStep();
        break;
      default:
        break; // use: driven by onUse; holdout: timer above; escort, carry, split: server/quests.ts (QuestHost.finishStep)
    }
  }

  private win(): void {
    this.state = 'won';
    this.endTimer = 16;
    const next = nextChapter(this.ch);
    this.events.push([
      'end',
      1,
      this.kills,
      Math.round(this.time),
      [...this.players.values()].map((p): [number, number] => [p.id, p.kills]),
      next,
    ]);
  }

  /** Dev tool: skip to a step with the team standing where the previous step ended. */
  private debugJump(step: number): void {
    const n = this.def.steps.length;
    step = Math.max(0, Math.min(n - 1, step | 0));
    this.zombies = new Map();
    this.clearHazards();
    this.doors = this.L.doorsAfter(step);
    this.bursts.reset();
    this.escape = null;
    this.step = step;
    this.quests.reset(step);
    this.stepArena = null;
    this.started = step > 0;
    this.taken = new Set();
    this.events.push(['reset', this.ch, this.step, this.doors, [], 1]);
    const prev = this.def.steps[step - 1];
    const at = this.nearestOpen(prev ? prev.at : this.def.spawns[0]);
    let i = 0;
    for (const p of this.players.values()) {
      const s = this.settle({ x: at.x + (i % 2) * 0.9, z: at.z + (i >> 1) * 0.9, y: at.y });
      i++;
      Object.assign(p, {
        x: s.x,
        y: s.y,
        z: s.z,
        st: PSTATE.ALIVE,
        hp: PLAYER.hp,
        pinned: 0,
        mount: -1,
        kdT: 0,
        sheetT: 0,
      });
      this.place(p);
      this.events.push(['tp', p.id, s.x, s.z, Math.PI, r2(s.y)]);
      p.freeAt = this.time + TP_GRACE;
    }
    this.hiders.reset(!this.sandbox);
    this.best = this.progressAt(at.x, at.y, at.z);
    this.waves = [];
    this.pendingBrute = false;
    this.pendingBoss = null;
    this.corpseList = [];
    this.routeBest = 0;
    this.resetPacing();
    this.beginStep();
    this.rollBoss();
    this.rollWeeper();
    this.resetWanderers();
    this.placeWanderers();
  }

  /** A door just shut: zombies caught in the doorway are removed, players in it are moved into the room. */
  private clearDoorway(id: number, area?: Rect): void {
    const d = this.def.doors[id],
      pad = 1,
      L = this.L;
    const inDoor = (x: number, y: number, z: number, r: number) =>
      L.storeyOf(y) === d.lv &&
      x + r > d.x0 * TILE - pad &&
      x - r < (d.x1 + 1) * TILE + pad &&
      z + r > d.z0 * TILE - pad &&
      z - r < (d.z1 + 1) * TILE + pad;
    for (const z of [...this.zombies.values()])
      if (inDoor(z.x, z.y, z.z, ZTYPES[z.type].radius)) this.zombies.delete(z.id);
    if (!area) return;
    const c = this.nearestOpen({
      x: ((area.x0 + area.x1 + 1) / 2) * TILE,
      z: ((area.z0 + area.z1 + 1) / 2) * TILE,
      y: (area.lv ?? 0) * STOREY,
    });
    for (const p of this.players.values())
      if (p.st !== PSTATE.DEAD && inDoor(p.x, p.gy, p.z, PLAYER.radius)) {
        if (p.pinned) this.unpin(p);
        this.letGo(p);
        p.x = c.x;
        p.y = c.y;
        p.z = c.z;
        this.place(p);
        this.events.push(['tp', p.id, r2(p.x), r2(p.z), p.ry, r2(p.y)]);
        p.freeAt = this.time + TP_GRACE;
      }
  }

  /** Open boarding-deck fallback spot when every living survivor is riding on the Dream Wheel. */
  private deckFallback(): { x: number; y: number; z: number; ry: number } | null {
    const s = this.cur;
    if (!s) return null;
    const raw = s.area
      ? {
          x: ((s.area.x0 + s.area.x1 + 1) / 2) * TILE,
          y: (s.area.lv ?? 0) * STOREY,
          z: ((s.area.z0 + s.area.z1 + 1) / 2) * TILE,
        }
      : s.at;
    if (!raw) return null;
    const spot = this.nearestOpen(raw);
    return { x: spot.x, y: spot.y, z: spot.z, ry: 0 };
  }

  /** Centre of the walkable tile nearest to `p` on its storey (waypoints can sit on solid machines). */
  private nearestOpen(p: Vec2): Pos3 {
    const L = this.L,
      cx = cellOf(p.x),
      cz = cellOf(p.z),
      lv = L.storeyOf(p.y ?? 0);
    for (let r = 0; r < 12; r++)
      for (let dz = -r; dz <= r; dz++)
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          if (!L.solidAt(cx + dx, cz + dz, this.doors, lv))
            return L.centre(L.node(cx + dx, cz + dz, lv));
        }
    return { x: p.x, y: p.y ?? 0, z: p.z };
  }

  // --------------------------------------------------------------- messages
  onMessage(p: Player, m: ClientMsg): void {
    switch (m.t) {
      case 'p': {
        if (p.st === PSTATE.DEAD) return;
        if (![m.x, m.y, m.z, m.ry, m.rx].every(Number.isFinite)) return;
        // In the grace after a teleport, a claim near where the server put you means the client has caught up.
        if (
          this.time < p.freeAt &&
          Math.hypot(m.x - p.x, m.z - p.z) < 2.5 &&
          Math.abs(m.y - p.y) < 2
        )
          p.freeAt = 0;
        if (
          p.st === PSTATE.ALIVE &&
          !p.pinned &&
          p.mount < 0 &&
          !this.quests.riding(p) &&
          !(this.time < p.freeAt)
        ) {
          // Feet may be at most a jump (or a knockback hop) above the floor under the claimed spot, never below it.
          const n = this.L.nodeAt(m.x, m.y, m.z),
            g = this.L.blocked(n, this.doors) ? p.gy : this.L.heightAt(n, m.x, m.z);
          p.x = m.x;
          p.z = m.z;
          p.y = Math.min(Math.max(m.y, g), g + MAX_LIFT);
          this.place(p);
        }
        p.ry = m.ry;
        p.rx = m.rx;
        p.w = m.w | 0;
        p.anim = m.a | 0;
        // Held: which way their keys push (a Piggyback's victim fights its steering).
        const mv =
          p.pinned && Array.isArray(m.mv) && m.mv.length === 2 && m.mv.every(Number.isFinite)
            ? m.mv
            : null;
        p.mvx = mv ? Math.max(-1, Math.min(1, mv[0])) : 0;
        p.mvz = mv ? Math.max(-1, Math.min(1, mv[1])) : 0;
        p.mvAt = this.time;
        break;
      }
      case 'f':
        onFire(this, p, m);
        break;
      case 'g':
        onBlast(this, p, m);
        break;
      case 'v':
        onShove(this, p);
        break;
      // Knocked flat (PSTATUS.KNOCKED): nothing but looking around until back up.
      case 'u':
        if (!p.pinned && !(p.kdT > 0) && p.mount < 0 && !this.quests.riding(p))
          this.onUse(p, m.id | 0);
        break;
      // Chapter 5 (server/quests.ts): holding E on a split's switch (-1: let go); putting a carried item down.
      case 'hu':
        p.using = Number.isInteger(m.id) && !p.pinned && !(p.kdT > 0) ? m.id : -1;
        p.useAt = this.time;
        break;
      case 'dr':
        this.quests.drop(p);
        break;
      case 'm':
        if ((m.id | 0) < 0) this.letGo(p);
        else if (!(p.kdT > 0)) this.man(p, m.id | 0);
        break;
      case 'h': {
        const k = m.k === undefined ? 0 : m.k | 0,
          med = MEDS[k];
        if (
          !med ||
          p.st !== PSTATE.ALIVE ||
          p.pinned ||
          p.kdT > 0 ||
          !(p.meds[k] > 0) ||
          !medUseful(k, p.hp, p.downs)
        )
          return;
        p.meds[k]--;
        // The medkit heals a share of what is missing; the small items a flat amount, vitamins mostly as a trickle.
        const now = healAmount(k, p.hp, this.rules.heal);
        p.hp = Math.min(PLAYER.hp, p.hp + now);
        if (med.regen > 0) {
          p.regen = Math.max(p.regen, med.regen);
          p.regenRate = med.regen / med.over;
        }
        if (med.steady) p.downs = 0;
        if (med.boost) p.buzzT = med.boost; // Espresso (ESPRESSO, PSTATUS.BUZZ)
        this.events.push(['heal', p.id, k]);
        break;
      }
      case 'r':
        p.reviving = p.pinned || p.kdT > 0 ? 0 : m.id | 0;
        break;
      case 'dbg':
        if (this.allowDebug && this.state === 'play') this.debugJump(m.step);
        break;
      case 'dbgb':
        this.debugBurst(m);
        break;
      // Testing Room command (server/sandbox.ts); refused outside a dev server's Testing Room.
      case 'sbx':
        this.send(
          p,
          this.sandbox
            ? this.sandbox.handle(p, m)
            : { t: 'sbx', id: m.id ?? 0, ok: false, err: 'Not a Testing Room (dev servers only)' },
        );
        break;
      case 'dbgf':
        if (!this.allowDebug) break;
        if (m.god !== undefined) this.dbgGod = !!m.god;
        if (m.calm !== undefined) this.dbgCalm = !!m.calm;
        break;
      case 'dbgz': {
        if (
          !this.allowDebug ||
          this.state !== 'play' ||
          !ZTYPES[m.zt | 0] ||
          !Number.isFinite(m.x) ||
          !Number.isFinite(m.z)
        )
          break;
        // No y on the wire: it goes on the requesting survivor's storey.
        const L = this.L,
          tx = cellOf(m.x),
          tz = cellOf(m.z),
          lv = L.lvOf(p.node);
        // A signature boss (`?boss=`) goes on open floor that takes its whole body, facing whoever asked.
        const spot = isSignature(m.zt | 0) ? this.bossSpot(m.zt | 0, m.x, m.z, lv, p) : null;
        if (!spot && L.solidAt(tx, tz, this.doors, lv)) break;
        const zb = spot
          ? this.spawnZombie(m.zt | 0, spot.x, spot.y, spot.z)
          : this.spawnZombie(m.zt | 0, m.x, L.heightAt(L.node(tx, tz, lv), m.x, m.z), m.z);
        if (spot) zb.ry = yawFromTo(zb.x, zb.z, p.x, p.z);
        zb.leapCd = 0.2;
        zb.dbg = true; // ready to pounce; kept by the calm switch
        if (isSignature(zb.type)) this.events.push(['boss', zb.type, zb.id]);
        break;
      }
    }
  }
  /**
   * Where a dev-spawned boss of `type` asked for at (x, z) on storey `lv` goes: there if its whole body fits, else the
   * tile middle nearest to there (within 10 tiles) that is flat open floor with room for it, one `by` can see if there
   * is a choice. A boss that never walks (the Snorer) is kept out of safe rooms as well.
   */
  private bossSpot(type: number, x: number, z: number, lv: number, by: Player): Pos3 | null {
    const L = this.L,
      cx = cellOf(x),
      cz = cellOf(z),
      r = ZTYPES[type].radius + 0.2;
    // One that never walks (the Snorer) must not lie in a safe room: nobody could fight it from there.
    const still = ZTYPES[type].speed === 0;
    // Just where it was asked for, if its body fits there.
    if (L.inBounds(cx, cz) && !L.solidAt(cx, cz, this.doors, lv)) {
      const n = L.node(cx, cz, lv),
        y = L.heightAt(n, x, z);
      if (
        !L.def.ramp[n] &&
        !(still && L.def.floor[n] === F.SAFE) &&
        !L.boxBlocked(x, y, z, r, this.doors)
      )
        return { x, y, z };
    }
    let best: Pos3 | null = null,
      bestD = Infinity;
    for (let dz = -10; dz <= 10; dz++)
      for (let dx = -10; dx <= 10; dx++) {
        if (!L.inBounds(cx + dx, cz + dz) || L.solidAt(cx + dx, cz + dz, this.doors, lv)) continue;
        const n = L.node(cx + dx, cz + dz, lv),
          c = L.centre(n);
        if (
          L.def.ramp[n] ||
          L.def.floor[n] === F.NONE ||
          L.boxBlocked(c.x, c.y, c.z, r, this.doors)
        )
          continue;
        // Nearest to the spot asked for; in view of whoever asked and outside a safe room when there is a choice.
        if (Math.hypot(c.x - by.x, c.z - by.z) < r + 2) continue; // not on top of them
        const d =
          Math.hypot(c.x - x, c.z - z) +
          (this.sight(c.x, c.y, c.z, by.x, by.gy, by.z) ? 0 : 10) +
          (still && L.def.floor[n] === F.SAFE ? 100 : 0);
        if (d < bestD) {
          bestD = d;
          best = c;
        }
      }
    return best;
  }
  // ------------------------------------------------- booby traps (TrapHost; server/traps.ts)
  /** Traps go dark through a holdout and while a Brute is up. */
  trapsDark(): boolean {
    if (this.holdout >= 0) return true;
    for (const z of this.zombies.values()) if (isBoss(z.type) && !z.dormant) return true;
    return false;
  }
  /**
   * Trap `tr` went off. A car's jingle is a lure (commons within TRAP.car.lureTiles flock to it while it
   * rings); either kind brings its TRAP_HORDE wave from the hidden spawn nearest it. That wave is the next
   * timed horde: the director's mob timer is pushed back, as after an anti-camping horde.
   */
  trapNoise(tr: Trap): void {
    const at = this.nearestOpen(tr),
      node = this.nodeOf(at),
      H = TRAP_HORDE[this.difficulty];
    if (tr.kind === 'car') {
      const field = new Int16Array(this.L.N);
      this.L.distanceField([node], this.doors, field);
      this.lures.push({
        x: at.x,
        y: at.y,
        z: at.z,
        t: TRAP.car.ring,
        by: 0,
        w: -1,
        field,
        tiles: TRAP.car.lureTiles,
      });
    }
    // A car's horde is H.car full hordes for a team of four; a smaller team gets less (TRAP_TEAM), so one car can't wipe a solo player.
    const team = this.players.size;
    const n = Math.round(
      tr.kind === 'car'
        ? (HORDE.base + HORDE.per * team) * H.car * TRAP_TEAM[Math.min(team, 4)]
        : H.base + H.per * team,
    );
    if (n <= 0) return;
    const from = this.spawnWave(n, { noise: node });
    this.events.push(from ? ['horde', r2(from.x), r2(from.z)] : ['horde']);
    this.setPieceWave();
  }

  // ------------------------------------------------- burst rooms (BurstHost; server/bursts.ts)
  /** Door bits of the chapter's burst rooms. */
  private sideDoors(): number {
    return this.bursts.sideMask;
  }
  routeAt(n: number): number {
    return this.cd.progress[n] ?? INF;
  }
  /** No burst room goes during a holdout or the escape after a Big Hold On, with a Brute up, or while any survivor is down or held. */
  burstsBlocked(): boolean {
    if (this.trapsDark() || this.escape) return true;
    for (const p of this.players.values())
      if (p.st === PSTATE.DOWN || (p.st === PSTATE.ALIVE && p.pinned)) return true;
    return false;
  }
  openSideDoor(id: number): void {
    if (this.doors & (1 << id)) return;
    this.doors |= 1 << id;
    this.events.push(['door', id, 1]);
  }
  /** With the dev `calm` switch on, a room's zombies stay (like 'dbgz' ones): a playtester forcing a burst wants to see it. */
  burstZombie(type: number, x: number, y: number, z: number): Zombie {
    const zb = this.spawnZombie(type, x, y, z);
    if (this.dbgCalm) zb.dbg = true;
    return zb;
  }
  /** A special of `type` may come out of a burst room: introduced by now, a special slot free, and under its type's cap (specialCap). Not a horde: no timers move. */
  specialFree(type: number): boolean {
    if (!introduced(type, this.pos, this.ch)) return false;
    const n = this.players.size;
    let specials = 0,
      same = 0;
    for (const z of this.zombies.values()) {
      if (z.dormant || isCommon(z.type) || isBoss(z.type) || z.type === ZT.WEEPER) continue;
      specials++;
      if (z.type === type) same++;
    }
    return specials < this.specialSlots(n) && same < this.specialCap(type, n);
  }
  /**
   * Dev tool ('dbgb', debug rooms only; send it from the console with `__game.net.send({ t: 'dbgb', ... })`):
   * `{ id, mode: 'fuse' | 'behind' | 'dud' }` forces room `id` (kept across restarts in this room; `mode: 'auto'` drops it),
   * `{ id, go: 1 }` bursts it now, `{ all: 'fuse' | 'behind' | 'dud' | 'auto' }` forces every room. Each answers with
   * the live list in the kill feed (`{}` alone just lists).
   */
  private debugBurst(m: DbgBurst): void {
    if (!this.allowDebug || this.state !== 'play') return;
    const n = this.def.bursts?.length ?? 0;
    const mode = (v: unknown): BurstMode | null | undefined =>
      v === 'fuse' || v === 'behind' || v === 'dud' ? v : v === 'auto' ? null : undefined;
    if (m.all !== undefined) {
      const md = mode(m.all);
      if (md !== undefined) for (let i = 0; i < n; i++) this.bursts.setForce(i, md);
    }
    if (Number.isInteger(m.id)) {
      const md = mode(m.mode);
      if (md !== undefined) this.bursts.setForce(m.id!, md);
      if (m.go) this.bursts.fire(m.id!);
    }
    const line = this.bursts.describe();
    console.log(`[bursts ${this.code}] ${line}`);
    this.events.push(['msg', line]);
  }

  addFire(x: number, y: number, z: number, by: Player): void {
    if (this.fires.length >= FIRE.max) this.fires.shift();
    const f: Fire = {
      id: this.nextPuddle++,
      x,
      y,
      z,
      r: FIRE.r,
      life: FIRE.life,
      age: 0,
      tick: 0,
      by: by.id,
    };
    this.fires.push(f);
    this.events.push(['fire', f.id, r2(x), r2(z), f.r, f.life, r2(y)]);
    this.alertNear(x, y, z, 12);
  }

  /** A Rattle Bomb landed at (x, z) on the floor at height y: commons flock to it until it goes off (LURE). */
  addLure(x: number, y: number, z: number, by: Player, w: number): void {
    const c = this.nearestOpen({ x, y, z }),
      field = new Int16Array(this.L.N);
    this.L.distanceField([this.nodeOf(c)], this.doors, field);
    // A third rattle sets the oldest off early rather than cancelling it.
    const bombs = this.lures.filter((l) => l.w >= 0);
    if (bombs.length >= 2) {
      this.lures.splice(this.lures.indexOf(bombs[0]), 1);
      this.popLure(bombs[0]);
    }
    this.lures.push({ x, y, z, t: LURE.time, by: by.id, w, field, tiles: LURE.tiles });
    this.events.push(['lure', r2(x), r2(z), LURE.time, r2(y)]);
    this.alertNear(x, y, z, LURE.wake);
  }

  /** Where the gunner of mount `m` stands: MOUNT.seat m behind its pivot. */
  private seatOf(m: Mount): Pos3 {
    return { x: m.x + Math.sin(m.yaw) * MOUNT.seat, y: m.y, z: m.z + Math.cos(m.yaw) * MOUNT.seat };
  }
  /** Man mounted gun `id`: free, in reach and on its floor. The survivor is put at its seat and kept there. */
  private man(p: Player, id: number): void {
    const m = this.def.mounts[id];
    if (
      !m ||
      p.st !== PSTATE.ALIVE ||
      p.pinned ||
      this.state !== 'play' ||
      p.mount === id ||
      this.quests.carrying(p) ||
      this.quests.riding(p)
    )
      return;
    if (
      Math.hypot(m.x - p.x, m.z - p.z) > MOUNT.useRange + PLAYER.useRange ||
      Math.abs(m.y - p.gy) > REACH_DY
    )
      return;
    for (const q of this.players.values()) if (q !== p && q.mount === id) return;
    if (p.mount >= 0) this.letGo(p);
    const s = this.seatOf(m);
    p.mount = id;
    p.x = s.x;
    p.y = s.y;
    p.z = s.z;
    p.ry = m.yaw;
    this.place(p);
    this.events.push(['mount', p.id, id]);
  }
  /** Let go of the mounted gun (E, Space, going down, being grabbed, dying, a reset). */
  letGo(p: Player): void {
    if (p.mount < 0) return;
    p.mount = -1;
    this.events.push(['mount', p.id, -1]);
  }

  private onUse(p: Player, id: number): void {
    if (p.mount >= 0 || this.quests.riding(p)) return;
    const dr = this.drops.get(id);
    if (dr) {
      if (p.st !== PSTATE.ALIVE || this.state !== 'play') return;
      if (
        Math.hypot(dr.x - p.x, dr.z - p.z) > PLAYER.useRange + 1 ||
        Math.abs(dr.y - p.gy) > REACH_DY
      )
        return;
      const mk = medIndex(dr.kind);
      if (mk >= 0) {
        if (p.meds[mk] >= MEDS[mk].max) return;
        p.meds[mk]++;
        this.drops.delete(id);
        this.events.push(['pk', id], ['got', p.id, id]);
        return;
      }
      const wi = weaponIndex(dr.kind as WeaponId);
      const w = wi >= 0 ? WEAPONS[wi] : undefined;
      if (w?.slot === 'throw') {
        if (Object.values(p.thr).reduce((a, b) => a + b, 0) >= THROW_MAX) return;
        p.thr[wi] = (p.thr[wi] ?? 0) + 1;
        this.drops.delete(id);
        this.events.push(['pk', id], ['got', p.id, id]);
      }
      return;
    }
    const pk = this.def.pickups[id];
    if (!pk || p.st !== PSTATE.ALIVE || this.state !== 'play') return;
    // A carry item (it may lie far from its own spot, so before the reach check below) or a split's switch: server/quests.ts.
    if (this.bursts.locked(id)) return; // a shut burst room's supplies (no reaching through its wall): a drum stored in one too
    if (this.quests.use(p, id)) return;
    if (
      Math.hypot(pk.x - p.x, pk.z - p.z) > PLAYER.useRange + 1 ||
      Math.abs(pk.y - p.gy) > REACH_DY
    )
      return;
    const s = this.cur;
    const mk = medIndex(pk.kind);
    if (mk >= 0) {
      // Medical items: each kind has its own pocket (MEDS[k].max).
      if (this.taken.has(id) || p.meds[mk] >= MEDS[mk].max) return;
      this.taken.add(id);
      p.meds[mk]++;
      this.events.push(['pk', id], ['got', p.id, id]);
      return;
    } else if (pk.kind === 'obj') {
      if (s?.kind === 'ride' && s.target === id && !this.taken.has(id)) {
        this.quests.startRide(p, s);
        return;
      }
      if (!s || s.kind !== 'use' || s.target !== id || this.holdout >= 0 || this.taken.has(id))
        return;
      this.taken.add(id);
      this.alertNear(pk.x, pk.y, pk.z, 30);
      // Holdout first so the horde's source ignores the ahead bias. Its event goes before 'use' (whose HOLD OUT banner wins).
      if (s.hold) this.startHoldout(s);
      this.events.push(['use', p.id, id]);
      if (!s.hold) this.completeStep();
      return;
    } else if (pk.kind === 'item') {
      // Items count in a collect step, or during a holdout that gates on them (Step.gates items).
      const siege =
        !!s &&
        s.kind === 'use' &&
        this.holdout >= 0 &&
        !!s.gates?.some((g) => g.items !== undefined);
      if (!s || (s.kind !== 'collect' && !siege) || s.group !== pk.group || this.taken.has(id))
        return;
      this.taken.add(id);
      this.collected++;
      this.events.push(['pk', id], ['item', p.id, id, this.collected, s.count ?? 0]);
      return;
    }
    // Ammo piles serve each survivor once (hidden only for them); weapons are single-use.
    if (pk.kind === 'ammo') {
      if (this.taken.has(id) || p.ammoUsed.has(id) || p.primary < 0) return;
      p.ammoUsed.add(id);
      this.events.push(['got', p.id, id]);
      return;
    }
    if (this.taken.has(id) || p.ammoUsed.has(id)) return;
    if (pk.kind === 'armor') {
      if (p.armor >= ARMOR.max) return;
      this.taken.add(id);
      p.armor = ARMOR.max;
      this.events.push(['pk', id], ['got', p.id, id]);
      return;
    }
    const wi = WEAPONS.findIndex((w) => w.id === pk.kind),
      slot = WEAPONS[wi]?.slot;
    // Pockets full: it stays on the shelf for a teammate.
    if (slot === 'throw' && Object.values(p.thr).reduce((a, b) => a + b, 0) >= THROW_MAX) return;
    // Safe-room weapons are stacks (Level.stacks): one each, hidden only for whoever took it.
    const stack = this.L.stacks().has(id);
    if (stack) p.ammoUsed.add(id);
    else this.taken.add(id);
    if (slot === 'sidearm') p.sidearm = wi;
    else if (slot === 'melee') p.melee = wi;
    else if (slot === 'throw') p.thr[wi] = (p.thr[wi] ?? 0) + 1;
    else if (slot) p.primary = wi;
    this.events.push(...(stack ? [] : [['pk', id] as GameEvent]), ['got', p.id, id]);
  }

  // ---------------------------------------------------------------- zombies
  /** `y`: the floor height at (x, z) (a node centre's, from `cellPos`). */
  /** `parent`: a signature boss's module gets it in `spawn` (what this one split from). */
  private spawnZombie(
    type: number,
    x: number,
    y: number,
    z: number,
    dormant = false,
    parent: Zombie | null = null,
  ): Zombie {
    const T = ZTYPES[type];
    if (!dormant && this.holdout >= 0 && this.hs.big && isCommon(type)) this.hs.stat.spawned++;
    // Where in each flow-field tile it heads: off centre so a horde fans out, but never so far that its
    // body would overlap the next tile over (collision is per tile), or a big one jams on corners.
    const off = this.offMax(type);
    const zb: Zombie = {
      id: this.nextZid++,
      type,
      x,
      y,
      z,
      ry: rand(0, Math.PI * 2),
      st: dormant ? ZSTATE.IDLE : ZSTATE.RUN,
      hp:
        type === ZT.BRUTE
          ? this.bruteHp(1)
          : isCommon(type)
            ? T.hp
            : Math.round(T.hp * this.diff.spHp),
      speed: T.speed * rand(0.86, 1.14),
      offX: rand(-1, 1) * off,
      offZ: rand(-1, 1) * off,
      t: 0,
      hitDone: true,
      target: 0,
      dormant,
      stun: 0,
      vx: 0,
      vz: 0,
      leapCd: rand(1, 3),
      lx: 0,
      lz: 0,
      sp: rand(1.5, 3) * (type === ZT.PUFFER ? 0 : 1),
      flee: 0,
      pinT: 0, // a Puffer's sp is only its shove grace (PUFFER)
      acc: 0,
      pinHit: 0,
      hunt: 0,
      gunner: 0,
      hold: 0,
      lurkT: 0,
      wave: 0,
      region: -1,
      sit: false,
      anger: 0,
      run: false,
      runT: 0,
      runTgt: 0,
      wvx: 0,
      wvz: 0,
      wt: -9,
      gx: 0,
      gz: 0,
      gn: -1,
      gf: null,
      tie: 0,
      bestF: INF,
      stuckT: 0,
      spx: x,
      spz: z,
      sk: -9,
      skF: null,
      stage: 0,
      alt: false,
      pos: -1,
      posT: rand(0, POS.every),
      posMode: 0,
      posF: null,
      posL: null,
      posK: 0,
      posAge: 0,
      posNo: 0,
      posTgt: 0,
      aux: 0,
    };
    this.zombies.set(zb.id, zb);
    // A signature boss: health for the team in the fight, then its module sets itself up (server/bosses).
    // A module-driven special (server/specials) keeps the health above and gets the same `spawn`.
    const B = modDef(type);
    // Testing Room: a split piece keeps its parent's freeze and forced target (before its module picks a target).
    if (parent) this.sandbox?.inherit(zb, parent);
    if (B) {
      if (isBoss(type)) zb.hp = this.hp(type);
      zb.speed = T.speed;
      if (parent?.dbg) zb.dbg = true;
      B.spawn(zb, this, parent);
    }
    return zb;
  }

  /** Furthest a zombie of this type aims off a node's centre (its offX/offZ range). */
  private offMax(type: number): number {
    return Math.max(0, Math.min(0.55, TILE / 2 - ZTYPES[type].radius - 0.05));
  }

  /** A fresh attempt: roll every region's budget; nothing placed or spent yet. */
  private resetWanderers(): void {
    const list = this.cd.regions.list,
      n = list.length;
    const budget = new Int16Array(n);
    for (let i = 0; i < n; i++) {
      const v = list[i].weight * roll(WANDERERS.roll) * this.diff.wander;
      budget[i] = Math.floor(v) + (Math.random() < v % 1 ? 1 : 0);
    }
    this.wander = {
      budget,
      placed: new Int16Array(n),
      spent: new Uint8Array(n),
      minD: new Int16Array(n),
    };
    if (this.reach.length !== this.L.N) this.reach = new Int16Array(this.L.N);
  }

  /**
   * One wanderer pass (see WANDERERS): mark regions the team reached as spent, drop sleepers far
   * away, then place unplaced budget in unspent regions within reach, nearest region first. Cost:
   * one BFS plus a scan of the spawnable cells, and at most `triesMax` sight tests.
   */
  private placeWanderers(): void {
    if (this.sandbox) return; // Testing Room: nothing sleeps about unless spawned
    const Wd = WANDERERS,
      L = this.L,
      R = this.cd.regions,
      st = this.wander;
    const stand = this.standing(),
      watch = this.watchers();
    let doors = this.doors;
    for (const d of this.cur?.opens ?? []) doors |= 1 << d;
    const src: number[] = [];
    for (const p of stand.length ? stand : this.spawnPoints()) {
      if (!L.inBounds(cellOf(p.x), cellOf(p.z))) continue;
      const n = L.nodeAt(p.x, p.y ?? 0, p.z);
      if (!L.blocked(n, doors)) src.push(n);
    }
    if (!src.length) return;
    const reach = this.L.distanceField(src, doors, this.reach);
    const minD = st.minD.fill(INF);
    for (const c of this.cd.open) {
      const r = R.regionOf[c];
      if (reach[c] < minD[r]) minD[r] = reach[c];
    }
    for (let r = 0; r < minD.length; r++) if (minD[r] <= Wd.visit) st.spent[r] = 1;

    let live = 0;
    const evictable: { z: Zombie; d: number }[] = [];
    for (const z of [...this.zombies.values()]) {
      // Not a sleeper: an Under-Bed waiting under its prop (Zombie.keep) stays wherever the team is.
      if (!z.dormant || z.keep) continue;
      const d = reach[this.nodeOf(z)];
      if (d > Wd.cull && !this.inSight(z.x, z.y, z.z, watch)) {
        this.zombies.delete(z.id);
        if (z.region >= 0 && !st.spent[z.region]) st.placed[z.region]--;
        continue;
      }
      live++;
      if (d > Wd.evict && (z.region < 0 || st.spent[z.region])) evictable.push({ z, d });
    }

    const want: number[] = [];
    let need = 0;
    for (let r = 0; r < minD.length; r++) {
      if (st.spent[r] || minD[r] > Wd.act || st.placed[r] >= st.budget[r]) continue;
      want.push(r);
      need += st.budget[r] - st.placed[r];
    }
    if (!want.length) return;
    want.sort((a, b) => minD[a] - minD[b]);
    // At the cap, sleepers left in spent regions well away from the team make room for fresh ground.
    if (live + need > Wd.max && evictable.length) {
      evictable.sort((a, b) => b.d - a.d);
      for (const e of evictable) {
        if (live + need <= Wd.max) break;
        if (this.inSight(e.z.x, e.z.y, e.z.z, watch)) continue;
        this.zombies.delete(e.z.id);
        live--;
      }
    }

    let tries = Wd.triesMax;
    const ok = (c: number, r: number) =>
      R.regionOf[c] === r && reach[c] >= Wd.near && reach[c] <= Wd.far && Math.random() < R.mult[c];
    const put = (c: number, r: number): boolean => {
      const o = L.centre(c),
        x = o.x + rand(-0.4, 0.4),
        z = o.z + rand(-0.4, 0.4);
      if (!this.hidden(x, o.y, z, stand, 20)) return false;
      this.spawnZombie(this.commonType(), x, o.y, z, true).region = r;
      st.placed[r]++;
      live++;
      return true;
    };
    for (const r of want) {
      if (tries <= 0 || live >= Wd.max) break;
      const cells = R.list[r].cells,
        before = st.placed[r];
      let t = Math.min(tries, (st.budget[r] - st.placed[r]) * Wd.triesPer);
      tries -= t;
      while (t-- > 0 && st.placed[r] < st.budget[r] && live < Wd.max) {
        const c = cells[(Math.random() * cells.length) | 0];
        if (!ok(c, r) || !put(c, r)) continue;
        // A clump: up to two more on neighbouring cells of the same region.
        let k = 0,
          u = Math.random();
        while (k < Wd.clump.length - 1 && u >= Wd.clump[k]) u -= Wd.clump[k++];
        const cx = L.nodeX(c),
          cz = L.nodeZ(c),
          lv = L.lvOf(c);
        for (let i = 0, o = (Math.random() * 8) | 0; i < 8 && k > 0; i++) {
          const [dx, dz] = DIRS8[(o + i) % 8];
          if (st.placed[r] >= st.budget[r] || live >= Wd.max) break;
          if (!L.inBounds(cx + dx, cz + dz)) continue;
          const n = L.node(cx + dx, cz + dz, lv);
          if (ok(n, r) && put(n, r)) k--;
        }
      }
      if (DIRECTOR_DEBUG && st.placed[r] > before)
        console.log(
          `[director ${this.code}] t=${this.time.toFixed(1)} region ${r} at ${minD[r]} tiles: ${st.placed[r]}/${st.budget[r]} sleepers (${live} live)`,
        );
    }
  }

  /** A sleeper has noticed a survivor or heard a noise at (x, z). */
  private wakeSleeper(z: Zombie, sourceX: number, sourceZ: number): void {
    z.dormant = false;
    if (isCommon(z.type)) {
      z.ry = yawFromTo(z.x, z.z, sourceX, sourceZ);
      z.st = ZSTATE.ALERT;
      z.t = roll(WANDERERS.alertTime);
    }
  }

  /** Campaign sleepers stay within their placed region and off zero-density floor. */
  private sleeperFloor(z: Zombie, n: number): boolean {
    const r = this.cd.regions;
    return !!r.spawnable[n] && (z.region < 0 || (r.regionOf[n] === z.region && r.mult[n] > 0));
  }

  /** Pick a clear stretch of floor, shortening the walk if the home patch is cramped. */
  private startSleeperWalk(z: Zombie, from: number, s: NonNullable<Zombie['sleeper']>): boolean {
    const L = this.L;
    if (!this.sleeperFloor(z, from)) return false;
    const [min, max] = WANDERERS.roamTiles;
    const length = Math.floor(rand(min, max + 1));
    const first = Math.floor(Math.random() * 4);
    let best = 0;
    for (let i = 0; i < 4 && best < length; i++) {
      const dir = (first + i) % 4;
      let n = from;
      for (let steps = 1; steps <= length; steps++) {
        n = L.adj[n * 4 + dir];
        if (!this.sleeperFloor(z, n) || L.lvOf(n) !== L.lvOf(from)) break;
        const to = L.centre(n);
        to.x += z.offX;
        to.z += z.offZ;
        if (Math.hypot(to.x - s.homeX, to.z - s.homeZ) > WANDERERS.roamRadius) break;
        if (!this.bodyLine(z, to.x, to.z, ZTYPES[z.type].radius, this.doors, true)) break;
        if (steps > best) {
          best = steps;
          s.toX = to.x;
          s.toZ = to.z;
        }
      }
    }
    if (best === 0) return false;
    s.act = SLEEP_ACT.ROAM;
    s.left = Math.hypot(s.toX - z.x, s.toZ - z.z) / WANDERERS.roamSpeed + 1;
    return true;
  }

  /** Only runs while a common is unaware. A short deadline lets one hemmed in by other bodies settle again. */
  private tickSleeper(z: Zombie, zn: number, dt: number): void {
    const s = (z.sleeper ??= {
      homeX: z.x,
      homeZ: z.z,
      toX: z.x,
      toZ: z.z,
      act: SLEEP_RESTS[Math.floor(Math.random() * SLEEP_RESTS.length)],
      left: rand(0, WANDERERS.restTime[1]),
    });
    s.left -= dt;
    if (s.act === SLEEP_ACT.ROAM) {
      const dx = s.toX - z.x,
        dz = s.toZ - z.z;
      if (s.left > 0 && Math.hypot(dx, dz) > 0.12) {
        const { x, y, z: prevZ } = z;
        this.steer(z, zn, dx, dz, WANDERERS.roamSpeed, ZTYPES[z.type].radius, this.doors, dt);
        if (
          z.y === y &&
          this.sleeperFloor(z, this.nodeOf(z)) &&
          Math.hypot(z.x - s.homeX, z.z - s.homeZ) <= WANDERERS.roamRadius &&
          (z.x !== x || z.z !== prevZ)
        )
          return;
        z.x = x;
        z.y = y;
        z.z = prevZ;
      }
    } else {
      if (s.left > 0) return;
      if (this.startSleeperWalk(z, zn, s)) return;
    }
    s.act = SLEEP_RESTS[Math.floor(Math.random() * SLEEP_RESTS.length)];
    s.left = roll(WANDERERS.restTime);
  }

  /** Wake sleepers within `radius` m of a noise at (x, z) on the floor at height y (it carries between storeys). Returns how many woke. */
  alertNear(x: number, y: number, z: number, radius: number): number {
    let woke = 0;
    for (const zb of this.zombies.values())
      if (zb.dormant && Math.hypot(zb.x - x, zb.z - z, zb.y - y) < radius) {
        this.wakeSleeper(zb, x, z);
        woke++;
      }
    return woke;
  }
  /** Non-gunfire sleeper wake noise spike, rate-limited by QUIET.wakeCd. */
  private spikeWake(x: number, y: number, z: number): void {
    if (this.time - this.lastWakeSpike < QUIET.wakeCd) return;
    this.lastWakeSpike = this.time;
    this.quests.addNoise(QUIET.wakeSpike, x, y, z);
  }

  /** The full HitInfo for a hit on `z` by `by` (defaults: see HitInfo). */
  private hitInfo(z: Zombie, by: Player | null, hit?: Partial<HitInfo>): HitInfo {
    return {
      kind: hit?.kind ?? 'other',
      part: hit?.part ?? 0,
      sx: hit?.sx ?? by?.x ?? z.x,
      sz: hit?.sz ?? by?.z ?? z.z,
      inside: hit?.inside ?? false,
      w: hit?.w ?? -1,
    };
  }

  /**
   * `by` hurt `z` for `dmg` (falloff, headshot and the melee boss multiplier already in). `hit`: how (HitInfo; bosses
   * and specials scale by it). A signature boss's module may change the damage first (BossDef.damage).
   */
  damageZombie(
    z: Zombie,
    dmg: number,
    by: Player | null,
    head: boolean,
    hit?: Partial<HitInfo>,
  ): void {
    if (z.hp <= 0) return;
    const B = modDef(z.type);
    if (B?.damage) {
      dmg = B.damage(z, dmg, this.hitInfo(z, by, hit), by, this);
      if (!(dmg > 0)) return;
    }
    // Specials' weak moments (before the hit changes their state): a Leaper mid-pounce, a sitting Weeper.
    const skeet = by && z.type === ZT.LEAPER && z.st === ZSTATE.LEAP,
      crown = by && z.sit;
    if (!B) dmg = this.specialDamage(z, dmg, by, head, hit);
    z.hp -= dmg;
    z.dormant = false;
    if (z.st === ZSTATE.ALERT) z.st = ZSTATE.RUN;
    if (z.hold && z.hp > 0) this.blowAmbush(z, 'hurt'); // found out: it fights back now
    if (z.sit && z.hp > 0) this.wakeWeeper(z, by);
    // Enough survivor damage knocks a pinning Charger, a lassoing Snatcher, or a riding Piggyback off its
    // victim (the Snatcher's own victim counts too, firing in its self-clear window). It staggers back,
    // away from them (tickPin keeps ry facing the victim).
    const brk =
      z.st !== ZSTATE.PIN
        ? 0
        : z.type === ZT.CHARGER
          ? CHARGER.pinBreakDmg
          : z.type === ZT.SNATCHER
            ? SNATCHER.breakDmg
            : z.type === ZT.PIGGYBACK
              ? PIGGY.breakDmg
              : 0;
    if (z.hp > 0 && by && brk) {
      z.pinHit += dmg;
      if (z.pinHit >= brk) {
        z.pinHit = 0;
        for (const q of this.players.values()) if (q.pinned === z.id) this.unpin(q);
        z.st = ZSTATE.STAGGER;
        z.stun = 1.2;
        z.vx = Math.sin(z.ry) * 2;
        z.vz = Math.cos(z.ry) * 2;
      }
    }
    if (z.hp > 0) return;
    this.zombies.delete(z.id);
    this.heaves.delete(z.id);
    this.kills++;
    // A common's body lies there for a while: a Night Nurse may tuck it back in (BossHost.corpses).
    if (isCommon(z.type)) {
      this.corpseList.push({ type: z.type, x: z.x, y: z.y, z: z.z, t: this.time });
      if (this.corpseList.length > 32) this.corpseList.shift();
    }
    if (by && by.mount >= 0 && this.holdout >= 0) this.hs.stat.gunKills++;
    if (z.hold) this.blowAmbush(z, 'killed');
    if (SLOTTED(z.type)) this.specialGone(z.type);
    if (by) by.kills++;
    for (const p of this.players.values()) {
      const d = Math.hypot(p.x - z.x, p.z - z.z, p.gy - z.y);
      if (d < DIRECTOR.killR) this.bumpIntensity(p, DIRECTOR.kill);
      else if (d < DIRECTOR.killFarR) this.bumpIntensity(p, DIRECTOR.killFar);
    }
    B?.dying?.(z, by, this); // an effect its clients need before they drop it (the Snorer's roll-off)
    this.events.push([
      'zdie',
      z.id,
      r2(z.x),
      r2(z.z),
      z.type,
      head ? 1 : 0,
      by ? by.id : 0,
      r2(z.y),
    ]);
    if (by && (skeet || crown))
      this.events.push(['feat', skeet ? FEAT.SKEET : FEAT.CROWN, by.id, z.id]);
    if (z.type === ZT.PUFFER && !z.drowned) this.explode(z);
    if (z.type === ZT.FLOATIE) {
      this.alertNear(z.x, z.y, z.z, 20);
      this.events.push(['pop', r2(z.x), r2(z.z), r2(z.y)]);
      this.quests.addNoise(QUIET.spikes.floatie ?? 28, z.x, z.y, z.z);
    }
    if (z.type === ZT.BRUTE) {
      let left = 0;
      for (const o of this.zombies.values())
        if (o !== z && o.type === ZT.BRUTE && o.hp > 0 && !o.dormant) left++;
      this.events.push(['msg', left ? 'One Brute down — one to go!' : 'The Brute is down!']);
    }
    if (z.type === ZT.DROOLER) this.addPuddle(z.x, z.y, z.z, DROOLER.deathR, DROOLER.deathLife);
    if (z.type === ZT.ALARM && z.st === ZSTATE.RING)
      this.events.push(['msg', 'Alarm Clock silenced!']);
    if (z.type === ZT.WEEPER) this.events.push(['msg', 'The Weeper is quiet now.']);
    for (const p of this.players.values()) if (p.pinned === z.id) this.unpin(p, z);
    B?.died?.(z, by, this);
    this.bossDown(z);
  }
  /**
   * Boss `z` just died: if the step in play brought it and names doors for it (Step.bossOpens: its body was the door),
   * they open now, once no other of its kind is left (a Pillow Pile's pieces).
   */
  private bossDown(z: Zombie): void {
    const s = this.cur,
      id = bossIdOf(z.type);
    if (this.stepArena?.zid === z.id) this.stepArena = null;
    if (!s?.bossOpens || !id || s.boss !== id || this.state !== 'play') return;
    for (const o of this.zombies.values()) if (bossIdOf(o.type) === id && o.hp > 0) return;
    for (const d of s.bossOpens)
      if (!(this.doors & (1 << d))) {
        this.doors |= 1 << d;
        this.events.push(['door', d, 1]);
      }
  }

  /**
   * Damage multipliers and reactions of the specials and the Brute (damageZombie, before the health comes off):
   * a Leaper mid-pounce takes LEAPER.airMul x; a rushing Charger met by a shove or a swing is leveled (CHARGER.levelStun,
   * CHARGER.levelMelee x the swing, FEAT.LEVELED); a sitting Weeper takes WEEPER.sitMul x from bullets and swings
   * within WEEPER.sitRange m (sitHead x with a headshot); the Brute takes BRUTE.backMul x from bullets fired from behind it.
   */
  private specialDamage(
    z: Zombie,
    dmg: number,
    by: Player | null,
    head: boolean,
    hit?: Partial<HitInfo>,
  ): number {
    const kind = hit?.kind ?? 'other';
    switch (z.type) {
      case ZT.LEAPER:
        return z.st === ZSTATE.LEAP ? dmg * LEAPER.airMul : dmg;
      case ZT.CHARGER:
        if (z.st !== ZSTATE.CHARGE || !by || (kind !== 'melee' && kind !== 'shove')) return dmg;
        z.st = ZSTATE.STAGGER;
        z.stun = CHARGER.levelStun;
        z.vx = z.lx * 3;
        z.vz = z.lz * 3;
        z.sp = CHARGER.cooldown;
        this.events.push(['feat', FEAT.LEVELED, by.id, z.id]);
        return kind === 'melee' ? dmg * CHARGER.levelMelee : dmg;
      case ZT.WEEPER: {
        // Only up close (WEEPER.sitRange): a crown is a sneak-up-and-shotgun move, not a long-range magnum pick.
        if (!z.sit || (kind !== 'bullet' && kind !== 'melee')) return dmg;
        const sx = hit?.sx ?? by?.x,
          sz = hit?.sz ?? by?.z;
        if (
          sx === undefined ||
          sz === undefined ||
          Math.hypot(sx - z.x, sz - z.z) > WEEPER.sitRange
        )
          return dmg;
        return dmg * (head ? WEEPER.sitHead : WEEPER.sitMul);
      }
      case ZT.BRUTE: {
        if (kind !== 'bullet') return dmg;
        const sx = hit?.sx ?? by?.x ?? z.x,
          sz = hit?.sz ?? by?.z ?? z.z;
        return fromBehind(z.x, z.z, z.ry, sx, sz, BRUTE.backCos) ? dmg * BRUTE.backMul : dmg;
      }
    }
    return dmg;
  }

  // ------------------------------------------------- goo, pins and alarms
  clearHazards(): void {
    this.globs = [];
    this.puddles = [];
    this.fires = [];
    this.lures = [];
    this.ducks = [];
    this.drops.clear();
    this.rocks = [];
    this.goo.clear();
    // Per-zombie throw aims and per-survivor walk fields go too (zombie ids start over after a reset).
    this.heaves.clear();
    this.toFields.clear();
    this.traps.reset();
    for (const p of this.players.values()) p.pinned = 0;
  }

  /** A goo puddle at (x, z) on the floor at height y. */
  addPuddle(x: number, y: number, z: number, r: number, life: number): void {
    if (this.puddles.length >= DROOLER.maxPuddles) this.puddles.shift();
    const pd: Puddle = { id: this.nextPuddle++, x, y, z, r, life, age: 0, tick: DROOLER.delay };
    this.puddles.push(pd);
    this.events.push(['puddle', pd.id, r2(x), r2(z), r, life, r2(y)]);
  }

  /** Globs in flight land as puddles; puddles burn whoever stands in them. */
  private updateHazards(dt: number): void {
    for (let i = this.globs.length - 1; i >= 0; i--) {
      const g = this.globs[i];
      g.t -= dt;
      if (g.t > 0) continue;
      this.globs.splice(i, 1);
      this.addPuddle(g.x1, g.y1, g.z1, DROOLER.puddleR, DROOLER.puddleLife);
    }
    for (let i = this.puddles.length - 1; i >= 0; i--) {
      const pd = this.puddles[i];
      pd.age += dt;
      if (pd.age >= pd.life) this.puddles.splice(i, 1);
    }
    this.updateGoo(dt);
    for (let i = this.rocks.length - 1; i >= 0; i--) {
      const r = this.rocks[i];
      if ((r.t -= dt) > 0) continue;
      this.rocks.splice(i, 1);
      this.crash(r);
    }
    for (let i = this.fires.length - 1; i >= 0; i--) {
      const f = this.fires[i];
      f.age += dt;
      if (f.age >= f.life) {
        this.fires.splice(i, 1);
        continue;
      }
      if (f.age < f.tick) continue;
      f.tick += FIRE.tick;
      const by = this.players.get(f.by) ?? null;
      for (const z of [...this.zombies.values()]) {
        // Raincoats walk straight through.
        if (
          z.type === ZT.RAINCOAT ||
          Math.hypot(z.x - f.x, z.z - f.z) > f.r + ZTYPES[z.type].radius ||
          Math.abs(z.y - f.y) > REACH_DY
        )
          continue;
        if (!this.L.hasLOS(f.x, f.y + 0.5, f.z, z.x, z.y + 0.5, z.z, this.doors)) continue;
        this.damageZombie(z, FIRE.dps * FIRE.tick, by, false, { kind: 'fire', sx: f.x, sz: f.z });
      }
      for (const p of this.players.values()) {
        // Only the standing burn: someone down can't crawl out of a teammate's fire.
        if (
          p.st !== PSTATE.ALIVE ||
          Math.hypot(p.x - f.x, p.z - f.z) > f.r ||
          Math.abs(p.gy - f.y) > REACH_DY
        )
          continue;
        this.damagePlayer(p, FIRE.ff * FIRE.tick, f.x, f.z, true, false);
      }
    }
    for (let i = this.lures.length - 1; i >= 0; i--) {
      const l = this.lures[i];
      if ((l.t -= dt) > 0) continue;
      this.lures.splice(i, 1);
      this.popLure(l);
    }
    for (let i = this.ducks.length - 1; i >= 0; i--) {
      const d = this.ducks[i];
      let vx = -Math.sin(d.yaw),
        vz = -Math.cos(d.yaw);
      const step = DUCK.speed * dt,
        dx = vx * step,
        dz = vz * step;
      const ox = d.x,
        oz = d.z;
      this.L.moveSlide(d, dx, dz, DUCK.radius, this.doors);
      const bx = Math.abs(dx) > 1e-4 && Math.abs(d.x - ox) < Math.abs(dx) * 0.25;
      const bz = Math.abs(dz) > 1e-4 && Math.abs(d.z - oz) < Math.abs(dz) * 0.25;
      if (bx || bz) {
        if (bx) vx = -vx;
        if (bz) vz = -vz;
        d.yaw = Math.atan2(-vx, -vz);
        if (Math.hypot(d.x - ox, d.z - oz) < step * 0.25 && bx && bz) d.yaw += Math.PI * 0.65;
      }
      const n = this.nodeOf(d);
      if (n !== d.node) {
        d.node = n;
        this.L.distanceField([n], this.doors, d.field);
        if (this.alertNear(d.x, d.y, d.z, DUCK.wake) > 0) this.spikeWake(d.x, d.y, d.z);
      }
      if ((d.t -= dt) > 0) continue;
      this.ducks.splice(i, 1);
      this.popDuck(d);
    }
  }

  /**
   * Goo burns by how long you have stood in it (DROOLER): per survivor, `dps0` ramping to `dps1` over `ramp` s in any
   * live puddle (past its `delay`), dealt every `tick` s as a 'sizzle' with the ramp; `reset` s out of the goo starts over.
   */
  private updateGoo(dt: number): void {
    for (const p of this.players.values()) {
      let pd: Puddle | null = null;
      if (p.st !== PSTATE.DEAD)
        for (const q of this.puddles) {
          if (
            q.age >= DROOLER.delay &&
            Math.abs(p.gy - q.y) <= REACH_DY &&
            Math.hypot(p.x - q.x, p.z - q.z) <= q.r + PLAYER.radius * 0.5
          ) {
            pd = q;
            break;
          }
        }
      let g = this.goo.get(p.id);
      if (!pd) {
        if (g && (g.out += dt) >= DROOLER.reset) this.goo.delete(p.id);
        continue;
      }
      if (!g) this.goo.set(p.id, (g = { inT: 0, out: 0, tick: 0, acc: 0 }));
      g.out = 0;
      g.inT += dt;
      const ramp = Math.min(1, g.inT / DROOLER.ramp);
      // Downed survivors can't crawl out, so the goo goes easier on them.
      g.acc +=
        (DROOLER.dps0 + (DROOLER.dps1 - DROOLER.dps0) * ramp) *
        dt *
        (p.st === PSTATE.DOWN ? 0.5 : 1);
      if ((g.tick += dt) < DROOLER.tick) continue;
      g.tick -= DROOLER.tick;
      this.damagePlayer(p, r2(g.acc), pd.x, pd.z, true, true, ramp);
      g.acc = 0;
    }
  }

  /** A Rattle Bomb goes off. */
  private popLure(l: Lure): void {
    const B = WEAPONS[l.w]?.blast;
    if (!B) return;
    this.events.push(['blast', 0, r2(l.x), r2(l.y + 0.4), r2(l.z), 1]);
    applyBlast(this, this.players.get(l.by) ?? null, B, l.x, l.y + 0.4, l.z, 1);
    this.quests.addNoise(QUIET.spikes.rattleBlast ?? 35, l.x, l.y, l.z);
  }

  /** A Wind-Up Duck explodes on expiry. */
  private popDuck(d: Duck): void {
    const B = WEAPONS[d.w]?.blast;
    if (B) {
      this.events.push(['blast', 0, r2(d.x), r2(d.y + 0.4), r2(d.z), 1]);
      applyBlast(this, this.players.get(d.by) ?? null, B, d.x, d.y + 0.4, d.z, 1);
    }
    this.alertNear(d.x, d.y, d.z, DUCK.alert);
    this.quests.addNoise(QUIET.spikes.duckBlast ?? 35, d.x, d.y, d.z);
  }

  private recomputeWeeper(): void {
    for (const z of this.zombies.values()) {
      if (z.type !== ZT.WEEPER || z.sit || z.flee > 0) continue;
      const v = this.players.get(z.target);
      if (!v) continue;
      if (this.weeperField.length !== this.flow.length)
        this.weeperField = new Int16Array(this.flow.length);
      this.L.distanceField([v.node], this.doors, this.weeperField);
      return;
    }
  }

  /** The lure (or Rubber Duck) a common at node `c` flocks to, if any. */
  private lureFor(
    c: number,
  ): { x: number; y: number; z: number; field: Int16Array; tiles: number } | null {
    let best: { x: number; y: number; z: number; field: Int16Array; tiles: number } | null = null,
      bd = INF;
    for (const l of this.lures)
      if (l.field[c] <= l.tiles && l.field[c] < bd) {
        bd = l.field[c];
        best = l;
      }
    for (const d of this.ducks)
      if (d.field[c] <= DUCK.tiles && d.field[c] < bd) {
        bd = d.field[c];
        best = { x: d.x, y: d.y, z: d.z, field: d.field, tiles: DUCK.tiles };
      }
    return best;
  }

  /** Zombie `z` takes hold of survivor `p` (Snatcher lasso, Piggyback ride): the server moves them until 'unpin'. */
  grab(z: Zombie, p: Player): void {
    if (this.quests.riding(p)) return;
    this.letGo(p);
    this.quests.drop(p);
    p.pinned = z.id;
    p.reviving = 0;
    // Grabbed off the floor: no longer flat (the client hears it, as when a knockdown runs out).
    if (p.kdT > 0) {
      p.kdT = 0;
      this.events.push(['kd', p.id, 0]);
    }
    // The server moves them from here (Level.moveSlide): on the floor, out of any jump.
    p.y = p.gy;
    this.bumpIntensity(p, DIRECTOR.pin);
    z.st = ZSTATE.PIN;
    z.target = p.id;
    z.pinT = 0;
    z.acc = 0;
    z.pinHit = 0;
    z.t = 0;
    this.events.push(['pin', p.id, z.id, r2(p.x), r2(p.z), r2(p.y)]);
  }

  /** The sitting Weeper `z` is woken: she goes for `by` (or whoever is nearest) until they drop. */
  private wakeWeeper(z: Zombie, by: Player | null): void {
    let tg = by && by.st === PSTATE.ALIVE ? by : null;
    const forced = this.sandbox?.forcedOf(z, this.standing()); // Testing Room: a forced target is the one she wants
    if (forced) tg = forced;
    if (!tg) {
      let bd = Infinity;
      for (const p of this.standing()) {
        const d = Math.hypot(p.x - z.x, p.z - z.z, p.gy - z.y);
        if (d < bd) {
          bd = d;
          tg = p;
        }
      }
    }
    z.sit = false;
    z.anger = 1;
    z.aux = 0;
    z.target = tg ? tg.id : 0;
    z.st = ZSTATE.RUN;
    z.flee = 0;
    this.recomputeWeeper();
    if (tg) this.bumpIntensity(tg, DIRECTOR.pin);
    this.events.push(
      ['weeper', z.id, 2, z.target],
      ['msg', tg ? `${tg.name} woke the Weeper!` : 'The Weeper is awake!'],
    );
  }

  /**
   * Weeper tick. Sitting: anger builds while a standing survivor lingers close in her sight and
   * settles otherwise (WEEPER); returns true (she stays put). Awake: true while she is running off
   * after dropping her victim (removed once nobody can see her), false to chase and attack as usual.
   */
  private weeperTick(z: Zombie, dt: number): boolean {
    if (z.sit) {
      // The closest lingerer sets the rate; every torch shining on her adds to it (WEEPER.torch).
      let rate = 0,
        torch = 0,
        who: Player | null = null,
        whoR = 0;
      for (const p of this.players.values()) {
        if (p.st !== PSTATE.ALIVE) continue;
        const d = Math.hypot(p.x - z.x, p.z - z.z, p.gy - z.y);
        const lit = this.torchOn(p, z, d);
        if ((d > WEEPER.near && !lit) || !this.sight(z.x, z.y, z.z, p.x, p.gy, p.z)) continue;
        const near = d > WEEPER.near ? 0 : 1 + (WEEPER.closeMul - 1) * (1 - d / WEEPER.near);
        if (lit) torch += WEEPER.torch;
        if (near > rate) rate = near;
        if (near + (lit ? WEEPER.torch : 0) > whoR) {
          whoR = near + (lit ? WEEPER.torch : 0);
          who = p;
        }
      }
      rate += torch;
      const was = z.anger;
      z.anger =
        rate > 0
          ? z.anger + (rate * dt) / WEEPER.wake
          : Math.max(0, z.anger - (WEEPER.calm * dt) / WEEPER.wake);
      if (was < WEEPER.warn && z.anger >= WEEPER.warn)
        this.events.push(['weeper', z.id, 1, who ? who.id : 0]);
      z.st = z.anger >= WEEPER.warn ? ZSTATE.WINDUP : ZSTATE.IDLE;
      if (who) z.ry = Math.atan2(-(who.x - z.x), -(who.z - z.z));
      z.aux = Math.round(Math.min(1, z.anger) * WEEPER_ANGER_STEPS); // weeperAnger: the client follows her mood
      if (z.anger >= 1) this.wakeWeeper(z, who);
      return true;
    }
    if (z.flee > 0) {
      z.flee -= dt;
      this.backOff(z, 1, dt);
      if (z.flee <= 0 || !this.inSight(z.x, z.y, z.z, this.watchers())) this.zombies.delete(z.id);
      return true;
    }
    const v = this.players.get(z.target);
    if (!v || v.st !== PSTATE.ALIVE) {
      z.flee = WEEPER.fleeTime;
      z.stun = 0;
      this.events.push(['msg', 'The Weeper runs off, sobbing.']);
      return true;
    }
    return false;
  }

  /**
   * Survivor `p`'s torch (ANIM.TORCH) is on the sitting Weeper `z`, `d` m away: within WEEPER.torchRange and aimed
   * (yaw ry, pitch rx from the eye) within the beam's cone, padded by her body. Sight is the caller's check.
   */
  private torchOn(p: Player, z: Zombie, d: number): boolean {
    if (!(p.anim & ANIM.TORCH) || d > WEEPER.torchRange) return false;
    const T = ZTYPES[z.type],
      cx = Math.cos(p.rx);
    const vx = z.x - p.x,
      vy = z.y + T.scale * 0.5 - (p.y + (isCrouched(p) ? PLAYER.crouchEye : PLAYER.eye)),
      vz = z.z - p.z,
      vl = Math.hypot(vx, vy, vz) || 1;
    const cos = (-Math.sin(p.ry) * cx * vx + Math.sin(p.rx) * vy - Math.cos(p.ry) * cx * vz) / vl;
    return (
      Math.acos(Math.max(-1, Math.min(1, cos))) <=
      Math.acos(WEEPER.torchCos) + Math.atan2(T.radius, vl)
    );
  }

  /** `p` is free of whatever held them. `by`: the holder when it is already out of `zombies` (it just died). */
  unpin(p: Player, by?: Zombie): void {
    if (!p.pinned) return;
    // A grabber (or a boss) moved them: hold their position until their client has snapped to it.
    by ??= this.zombies.get(p.pinned);
    if (by && (GRABBER(by.type) || isSignature(by.type))) p.freeAt = this.time + 0.3;
    p.pinned = 0;
    p.mvx = p.mvz = 0;
    this.events.push(['unpin', p.id]);
    if (by) modDef(by.type)?.released?.(by, p, this);
  }

  /** Drop holds whose zombie is gone, stunned or no longer holding this survivor. */
  private checkPins(): void {
    for (const p of this.players.values()) {
      if (!p.pinned) continue;
      const z = this.zombies.get(p.pinned);
      if (p.st !== PSTATE.ALIVE || !z || z.st !== ZSTATE.PIN || z.target !== p.id || z.stun > 0)
        this.unpin(p);
    }
  }

  /**
   * Charger hit survivor `p` while rushing along (lx, lz). With a wall close behind them they
   * are slammed and pinned there; otherwise they're bowled over. Returns true for a pin.
   */
  private chargeHit(z: Zombie, p: Player): boolean {
    const T = ZTYPES[ZT.CHARGER],
      go = this.doors;
    this.damagePlayer(p, CHARGER.hitDmg, z.x, z.z);
    if (p.st !== PSTATE.ALIVE || this.quests.riding(p)) return false;
    this.bumpIntensity(p, DIRECTOR.charge);
    // March from the survivor along the charge until a wall (or a drop) stops them.
    let x = p.x,
      y = p.gy,
      zz = p.z,
      wall = false;
    for (let s = 0.25; s <= CHARGER.pinWallDist; s += 0.25) {
      const nx = p.x + z.lx * s,
        nz = p.z + z.lz * s;
      if (this.L.boxBlocked(nx, y, nz, PLAYER.radius, go)) {
        wall = true;
        break;
      }
      x = nx;
      zz = nz;
      y = this.L.groundY(nx, y, nz);
    }
    if (!wall) {
      this.events.push(['kb', p.id, r2(z.lx * CHARGER.knock), r2(z.lz * CHARGER.knock)]);
      return false;
    }
    this.letGo(p);
    p.x = x;
    p.y = y;
    p.z = zz;
    p.pinned = z.id;
    p.reviving = 0;
    this.place(p);
    this.bumpIntensity(p, DIRECTOR.pin);
    z.st = ZSTATE.PIN;
    z.target = p.id;
    z.pinT = 0;
    z.acc = 0;
    z.pinHit = 0;
    // Plant the Charger right in front of its victim.
    const back = T.radius + PLAYER.radius + 0.05;
    this.L.moveSlide(z, x - z.lx * back - z.x, zz - z.lz * back - z.z, T.radius, go);
    this.events.push(
      ['pin', p.id, z.id, r2(x), r2(zz), r2(y)],
      ['slam', z.id, r2(x), r2(zz), r2(y)],
    );
    return true;
  }

  /** Retreat one flow-field step away from the survivors (idles when cornered). */
  private backOff(z: Zombie, mult: number, dt: number, field: Int16Array = this.flow): void {
    const to = this.flowStep(z, 1, field);
    if (!to) {
      z.st = ZSTATE.IDLE;
      return;
    }
    this.walkTo(z, to, mult, dt);
  }

  /** Walk toward `to` at `mult` x its speed (slower on ladders), steering (Room.steer). */
  private walkTo(z: Zombie, to: Vec2, mult: number, dt: number): void {
    const slow = (z.slowUntil ?? 0) > this.time ? SPLASH.bossSlow : 1;
    const sp = z.speed * mult * slow * this.L.speedAt(z.x, z.y, z.z, LADDER_SPEED * ZOMBIE_LADDER);
    this.steer(
      z,
      this.nodeOf(z),
      to.x - z.x,
      to.z - z.z,
      sp,
      ZTYPES[z.type].radius,
      this.doors,
      dt,
    );
    z.st = ZSTATE.RUN;
  }

  /**
   * Move `z` one tick toward (dx, dz) at up to `sp` m/s. The walk velocity (wvx, wvz) turns toward the
   * wanted one at most sp / WALK.accelTime m/s², so a zombie rounds a turn instead of snapping, and it
   * faces where it is going. A walk that didn't run last tick starts at WALK.startFrac of the wanted
   * velocity. On stairs and ladders the velocity snaps to the wanted one (as before steering).
   */
  private steer(
    z: Zombie,
    zn: number,
    dx: number,
    dz: number,
    sp: number,
    r: number,
    go: number,
    dt: number,
  ): void {
    const len = Math.hypot(dx, dz);
    // Ease in on a spot it is settling on, so it doesn't circle it.
    const want = len > 0.01 ? Math.min(sp, len * 6) / len : 0;
    let wx = dx * want,
      wz = dz * want,
      px = 0,
      pz = 0;
    const L = this.L,
      flat = this.flatNode(zn);
    // Avoidance (AVOID): the slow-down goes into the walk velocity; the push is added to this tick's
    // move only, so the walk (and the facing) stays steady while bodies jostle.
    if (flat && want > 0 && this.hTick === this.tickN && !this.anchored(z)) {
      const av = this.avoidV,
        m = want * len;
      if (!this.avoid(z, r, dx / len, dz / len, m, sp)) return;
      if (av.cap < m) {
        wx *= av.cap / m;
        wz *= av.cap / m;
      }
      px = av.x;
      pz = av.z;
    }
    if (z.wt !== this.tickN - 1 && z.wt !== this.tickN) {
      z.wvx = wx * WALK.startFrac;
      z.wvz = wz * WALK.startFrac;
    }
    if (!flat) {
      z.wvx = wx;
      z.wvz = wz;
    } else {
      const ax = wx - z.wvx,
        az = wz - z.wvz,
        al = Math.hypot(ax, az),
        cap = (Math.max(sp, z.speed * 0.5) / WALK.accelTime) * dt;
      if (al > cap) {
        z.wvx += (ax / al) * cap;
        z.wvz += (az / al) * cap;
      } else {
        z.wvx = wx;
        z.wvz = wz;
      }
    }
    z.wt = this.tickN;
    const mx = z.wvx + px,
      mz = z.wvz + pz;
    if (mx * mx + mz * mz < 1e-6) return;
    L.moveSlide(z, mx * dt, mz * dt, r, go);
    if (z.wvx * z.wvx + z.wvz * z.wvz > 0.09) z.ry = Math.atan2(-z.wvx, -z.wvz);
  }

  /**
   * Neighbour avoidance (AVOID) for z (radius r) wanting to walk along unit (ux, uz) at `mag` m/s
   * (top speed `sp`): bodies close by push it away, and one straight ahead caps its speed at its
   * own forward speed. Neighbours from this tick's spatial hash (buildHash), on its own floor.
   * Writes the push velocity and the speed cap into `avoidV`. Returns false if a shuffling sleeper
   * would bump into another body, so it can stop and rest.
   */
  private avoid(z: Zombie, r: number, ux: number, uz: number, mag: number, sp: number): boolean {
    const L = this.L,
      W = L.W,
      H = L.H,
      st = this.hStart,
      idx = this.hIdx,
      cell = this.hCell,
      zs = this.hZs,
      A = AVOID;
    const ax = Math.min(W - 1, Math.max(0, Math.floor(z.x / TILE))),
      az = Math.min(H - 1, Math.max(0, Math.floor(z.z / TILE)));
    let sx = 0,
      sz = 0,
      cap = mag;
    for (let cz = Math.max(0, az - 1); cz <= Math.min(H - 1, az + 1); cz++) {
      for (let cx = Math.max(0, ax - 1); cx <= Math.min(W - 1, ax + 1); cx++) {
        const c = cz * W + cx,
          b = this.hBucket(c, this.hMask + 1);
        for (let k = st[b], e = st[b + 1]; k < e; k++) {
          if (cell[idx[k]] !== c) continue;
          const o = zs[idx[k]];
          if (o === z || o.hp <= 0 || Math.abs(o.y - z.y) > REACH_DY) continue;
          const ox = z.x - o.x,
            oz = z.z - o.z,
            min = r + ZTYPES[o.type].radius,
            range = min * A.range,
            d2 = ox * ox + oz * oz;
          if (d2 >= range * range || d2 < 1e-8) continue;
          const dd = Math.sqrt(d2),
            w = Math.min(1, (range - dd) / (range - min * 0.5));
          if (z.dormant && dd < min + WANDERERS.roamSpeed / TICK_HZ && ox * ux + oz * uz < 0)
            return false;
          sx += (ox / dd) * w;
          sz += (oz / dd) * w;
          // Straight ahead and close: no faster than it is going (a standing one: slowMin).
          if (dd < min * A.close && -(ox * ux + oz * uz) / dd > A.ahead) {
            const ov = o.wt >= this.tickN - 1 ? Math.max(0, o.wvx * ux + o.wvz * uz) : 0;
            cap = Math.min(cap, Math.max(A.slowMin * sp, ov + A.slowAdd * sp));
          }
        }
      }
    }
    // Push scales with how hard it wants to walk (one settling on its spot leaves it to separate()),
    // and a crowd all round pushes no harder than one body: it stays a nudge, not a shove.
    // Only sideways (and forward): pushing it back would just stall the queue; the cap does the waiting.
    const back = sx * ux + sz * uz;
    if (back < 0) {
      sx -= back * ux;
      sz -= back * uz;
    }
    const sl = Math.hypot(sx, sz),
      g = (A.gain * mag) / Math.max(1, sl),
      av = this.avoidV;
    av.x = sx * g;
    av.z = sz * g;
    av.cap = cap;
    return true;
  }
  /** avoid()'s result: push velocity (x, z) and the speed cap. */
  private avoidV = { x: 0, z: 0, cap: 0 };

  /** Stable per-zombie score for node m: the lowest wins a tie between equally good neighbours. */
  private tieScore(z: Zombie, m: number): number {
    let h = Math.imul(
      m ^ Math.imul(z.id, 0x9e3779b1) ^ Math.imul(z.tie + 1, 0x85ebca6b),
      0x45d9f3b,
    );
    h ^= h >>> 16;
    return Math.imul(h, 0x45d9f3b) >>> 0;
  }

  /**
   * Best neighbour of n on `field`: strictly lower (dir -1) or higher (dir 1), ties broken per zombie
   * (tieScore) instead of scan order so a crowd spreads over equal routes. `skip`: a neighbour to leave
   * out; `eq`: also take one level with n. Returns n when there is none.
   */
  private bestNb(
    z: Zombie,
    n: number,
    dir: 1 | -1,
    field: Int16Array,
    skip = -1,
    eq = false,
  ): number {
    const nb = this.nb,
      k = this.L.neighbors8(n, this.doors, nb);
    let best = field[n] + (eq ? -dir : 0),
      bn = n,
      bs = 0;
    for (let i = 0; i < k; i++) {
      const m = nb[i],
        v = field[m];
      if (v >= INF || m === skip) continue;
      if (dir < 0 ? v < best : v > best) {
        best = v;
        bn = m;
        bs = this.tieScore(z, m);
      } else if (v === best && bn !== n) {
        const sc = this.tieScore(z, m);
        if (sc < bs) {
          bn = m;
          bs = sc;
        }
      }
    }
    return bn;
  }

  /** Flat floor node (no stairs or ladder): where the look-ahead may run. */
  private flatNode(n: number): boolean {
    return !this.L.def.ramp[n] && !this.L.isLadder(n);
  }

  /**
   * Node m's centre plus z's offset into `this.stepPt`. The offset shrinks to WALK.cornerOff at a turn
   * (prev -> m -> next change direction) or in a narrow gap (fewer than 8 ways on), so a zombie aiming
   * off centre doesn't clip the corner it is rounding. `next` < 0: none known.
   */
  private aimAt(z: Zombie, prev: number, m: number, next: number): Pos3 {
    const L = this.L,
      c = L.centre(m),
      pt = this.stepPt;
    let s = 1;
    if (
      next >= 0 &&
      (L.nodeX(m) - L.nodeX(prev) !== L.nodeX(next) - L.nodeX(m) ||
        L.nodeZ(m) - L.nodeZ(prev) !== L.nodeZ(next) - L.nodeZ(m))
    )
      s = WALK.cornerOff;
    else if (L.neighbors8(m, this.doors, this.nb2) < 8) s = WALK.cornerOff;
    pt.x = c.x + z.offX * s;
    pt.y = c.y;
    pt.z = c.z + z.offZ * s;
    return pt;
  }
  private stepPt: Pos3 = { x: 0, y: 0, z: 0 };
  private nb2: number[] = [0, 0, 0, 0, 0, 0, 0, 0];
  private chain = new Int32Array(WALK.ahead + 1);

  /**
   * Next flow-field point (a node centre plus the zombie's own offset) toward (dir = -1) or away from
   * (dir = 1) the survivors, or null if stuck. Steps along the walk graph (Level.neighbors8: no cutting
   * wall corners; up and down stairs and ladders), so a zombie in the street finds the way up to the
   * roof. Toward: see pathStep. Returns a shared scratch point: read it before the next call.
   */
  private flowStep(z: Zombie, dir: 1 | -1, field: Int16Array = this.flow): Pos3 | null {
    const here = this.nodeOf(z);
    if (dir < 0) return this.pathStep(z, here, field, false);
    this.stepNode = here;
    if (field[here] >= INF) return null;
    const bn = this.bestNb(z, here, 1, field);
    if (bn === here) return null;
    this.stepNode = bn;
    return this.aimAt(z, here, bn, -1);
  }

  /**
   * Where z heads next on `field` (downhill), or null in the field's bottom node or off it. Sets
   * `stepNode` to the immediate next node (the ladder gate in moveZombie reads it). With `ahead` on
   * flat floor it looks along the downhill chain (WALK.ahead nodes, stopping at stairs, ladders and
   * storey changes) and aims at the furthest point its body can walk straight to, cached in gx/gz/gn
   * and re-checked every WALK.recheck ticks or on reaching it. `z.alt` (stuck rescue): the second-best
   * neighbour instead, one node at a time.
   */
  private pathStep(z: Zombie, zn: number, field: Int16Array, ahead: boolean): Pos3 | null {
    const L = this.L;
    this.stepNode = zn;
    if (field[zn] >= INF) return null;
    // The cached point: still ahead on the same field, not reached, walked to without a break. The line
    // there was tested flat, so no ladder or stairs lie before it.
    const pt = this.stepPt;
    if (
      ahead &&
      z.gn >= 0 &&
      !z.alt &&
      z.gf === field &&
      z.wt === this.tickN - 1 &&
      (this.tickN + z.id) % WALK.recheck !== 0 &&
      field[z.gn] < field[zn] &&
      Math.hypot(z.gx - z.x, z.gz - z.z) > WALK.reach
    ) {
      this.stepNode = z.gn;
      pt.x = z.gx;
      pt.y = z.y;
      pt.z = z.gz;
      return pt;
    }
    let n1 = this.bestNb(z, zn, -1, field);
    if (n1 === zn) {
      z.gn = -1;
      return null;
    }
    if (z.alt) {
      let a = this.bestNb(z, zn, -1, field, n1);
      if (a === zn) a = this.bestNb(z, zn, -1, field, n1, true);
      if (a !== zn) n1 = a;
    }
    this.stepNode = n1;
    const lv = L.lvOf(zn);
    if (!ahead || z.alt || !this.flatNode(zn) || !this.flatNode(n1) || L.lvOf(n1) !== lv) {
      z.gn = -1;
      return this.aimAt(z, zn, n1, z.alt ? -1 : this.bestNb(z, n1, -1, field));
    }
    // Follow the downhill chain on this storey's flat floor.
    const ch = this.chain;
    let k = 0,
      n = n1;
    ch[k++] = n1;
    while (k < WALK.ahead) {
      const m = this.bestNb(z, n, -1, field);
      if (m === n || !this.flatNode(m) || L.lvOf(m) !== lv) break;
      ch[k++] = m;
      n = m;
    }
    // Furthest first: in the open the first try usually succeeds.
    const r = ZTYPES[z.type].radius;
    // The point it was already walking to stays good (the line there was clear), so stop at it.
    const keep = z.gn >= 0 && z.gf === field && z.wt === this.tickN - 1 && !z.alt ? z.gn : -1;
    for (let i = k - 1; i >= 0; i--) {
      if (ch[i] === keep && Math.hypot(z.gx - z.x, z.gz - z.z) > WALK.reach) {
        pt.x = z.gx;
        pt.y = z.y;
        pt.z = z.gz;
        return pt;
      }
      this.aimAt(z, i > 0 ? ch[i - 1] : zn, ch[i], i + 1 < k ? ch[i + 1] : -1);
      if (i === 0 || this.bodyLine(z, pt.x, pt.z, r, this.doors, true)) {
        z.gx = pt.x;
        z.gz = pt.z;
        z.gn = ch[i];
        z.gf = field;
        return pt;
      }
    }
    return pt;
  }

  private explode(z: Zombie): void {
    const T = ZTYPES[ZT.PUFFER];
    this.events.push(['boom', r2(z.x), r2(z.z), r2(z.y)]);
    this.quests.addNoise(QUIET.spikes.puffer ?? 30, z.x, z.y, z.z);
    let gooed = false;
    for (const p of this.players.values()) {
      if (p.st === PSTATE.DEAD) continue;
      if (Math.hypot(p.x - z.x, p.z - z.z) > T.boomRadius || Math.abs(p.gy - z.y) > REACH_DY)
        continue;
      this.damagePlayer(p, T.boomDmg, z.x, z.z);
      this.bumpIntensity(p, DIRECTOR.goo);
      this.events.push(['goo', p.id]);
      this.marks.set(p.id, this.time + GOO_HUNT);
      gooed = true;
    }
    for (const o of [...this.zombies.values()]) {
      if (!isCommon(o.type)) continue;
      if (Math.hypot(o.x - z.x, o.z - z.z) < 3 && Math.abs(o.y - z.y) < REACH_DY)
        this.damageZombie(o, 60, null, false, { kind: 'blast', sx: z.x, sz: z.z });
    }
    // Like bile: the called wave comes at the gooed survivors and goes for them first.
    if (gooed) {
      this.recomputeMarks();
      this.spawnWave(this.mobSize(6 + this.players.size), { hunt: GOO_HUNT });
      this.events.push(['msg', 'The goo is attracting more of them!']);
    }
  }

  /**
   * `quiet`: damage over time (goo) that shouldn't stagger/slow the victim on their client.
   * `scaled`: zombie damage: the difficulty multiplier applies and it raises intensity (off for friendly fire).
   */
  damagePlayer(
    p: Player,
    dmg: number,
    sx: number,
    sz: number,
    quiet = false,
    scaled = true,
    ramp?: number,
  ): void {
    if (p.st === PSTATE.DEAD || this.state !== 'play' || this.dbgGod || this.sandbox?.isGod(p))
      return;
    // Intensity reads the damage before difficulty: a softer bite on Easy must not make breathers rarer.
    if (scaled) this.bumpIntensity(p, dmg * DIRECTOR.dmg); // friendly fire doesn't make the director back off
    if (scaled && this.diff.dmg !== 1) dmg = r2(dmg * this.diff.dmg);
    // Down: ten times the defence (PLAYER.downDefense), to buy the team time to come and help you up.
    if (p.st === PSTATE.DOWN) dmg = r2(dmg / PLAYER.downDefense);
    // A Pillow Vest soaks up part of each bite or hit (not goo, fire or friendly blasts) while it lasts.
    if (scaled && !quiet && p.armor > 0 && p.st === PSTATE.ALIVE) {
      const a = Math.min(p.armor, dmg * ARMOR.absorb);
      p.armor = r2(p.armor - a);
      dmg = r2(dmg - a);
      this.events.push(['armor', p.id]);
    }
    p.hp -= dmg;
    if (!quiet) this.quests.hurt(p, dmg); // a hard hit knocks a carried drum off their shoulder
    this.events.push(
      !quiet
        ? ['hurt', p.id, dmg, r2(sx), r2(sz)]
        : ramp === undefined
          ? ['sizzle', p.id, dmg]
          : ['sizzle', p.id, dmg, r2(ramp)],
    );
    if (p.hp > 0) return;
    if (p.st === PSTATE.ALIVE) {
      this.bumpIntensity(p, DIRECTOR.down);
      this.unpin(p);
      p.downs++;
      if (this.holdout >= 0) this.hs.stat.downs++;
      // The down that kills (SURVIVOR_RULES.downs): no getting back up this time.
      if (p.downs >= this.rules.downs) {
        this.events.push(['msg', `${p.name} went down one time too many!`]);
        this.killPlayer(p);
        return;
      }
      this.letGo(p);
      this.quests.drop(p);
      this.clearStatus(p);
      p.st = PSTATE.DOWN;
      p.hp = PLAYER.hp;
      p.revT = 0;
      p.y = p.gy;
      // Alone: get yourself up (slowly) while self-revives last.
      p.revNeed =
        this.players.size === 1 && p.selfRev > 0
          ? PLAYER.reviveTime * PLAYER.selfReviveMul
          : PLAYER.reviveTime;
      this.events.push(['down', p.id]);
    } else {
      this.killPlayer(p);
    }
  }

  private killPlayer(p: Player): void {
    this.unpin(p);
    this.letGo(p);
    this.clearStatus(p);
    this.quests.drop(p);
    if (this.holdout >= 0) this.hs.stat.deaths++;
    p.st = PSTATE.DEAD;
    p.hp = 0;
    p.respawnT = this.rules.respawn;
    p.y = p.gy;
    this.events.push(['dead', p.id]);
  }

  // ---------------------------------------------------- "ahead of the team"
  private objectiveField(): Int16Array | null {
    const s = this.cur;
    if (!s) return null;
    const key = `${this.step}|${this.doors}|${this.collected}`;
    if (key === this.objKey) return this.objField;
    this.objKey = key;
    const src = objectiveCells(this.L, s, this.doors, this.taken);
    if (this.objField.length !== this.L.N) this.objField = new Int16Array(this.L.N);
    this.L.distanceField(src, this.doors, this.objField);
    return this.objField;
  }

  // Choose a tile to spawn on: a decent walk away, out of sight and (with probability `ahead`)
  // between the team and its objective rather than behind it. `ahead` < 0: behind the team instead.
  private pickSpawnCell(minD: number, maxD: number, ahead: number): number {
    const side: Side = ahead < 0 ? -1 : Math.random() < ahead ? 1 : 0;
    // Stages: in range (on the rolled side) → a bit further out → (sided) further still → any direction.
    return (
      this.trySpawnCell(minD, maxD, side) ??
      this.trySpawnCell(minD, maxD + 8, side) ??
      (side
        ? (this.trySpawnCell(minD + 4, maxD + 16, side) ?? this.trySpawnCell(minD, maxD + 8, 0))
        : null) ??
      -1
    );
  }

  /**
   * `side` 1: no further from the objective than the lead survivor; -1: further from it than the
   * rearmost survivor (behind the team); 2: between the two (a flank); 0: anywhere. `field`: path distances `minD`..`maxD` are
   * measured on (default: to the nearest survivor).
   * Holding out on a perch (a holdout with every standing survivor up on a small deck, roof or
   * catwalk: see perchLevel), spawns first try a storey below it, up to `perchReach` path tiles
   * further out, so the horde comes up the stairs and ladders instead of out of a hidden corner of
   * the perch; the usual rule when no such cell is hidden.
   */
  private trySpawnCell(minD: number, maxD: number, side: Side, field = this.flow): number | null {
    if ((this.holdout >= 0 || this.escape) && field === this.flow && this.hs.zone.length) {
      // A holdout with spawn zones: only there (however far), unless nowhere in them is hidden and walkable.
      // ZONE_MIN out first (the nearest of a few hidden cells past it, so a deep zone still feeds the
      // fight); a zone that does not reach that far uses the caller's minimum.
      // One random live lane per spawn (the others only if it has nowhere valid), then the nearest of
      // a few hidden cells in it: every live lane gets its share however short or long it is.
      const sets = (this.hs.zoneSets.length ? this.hs.zoneSets : [this.hs.zone]).filter(
          (z) => z.length,
        ),
        players = this.standing(),
        guns = this.def.mounts,
        g2 = ZONE_GUN_GAP * ZONE_GUN_GAP;
      for (let k = sets.length - 1; k > 0; k--) {
        const j = (Math.random() * (k + 1)) | 0;
        [sets[k], sets[j]] = [sets[j], sets[k]];
      }
      for (const far of [true, false]) {
        const lo = far ? Math.max(minD, ZONE_MIN) : minD;
        for (const zone of sets) {
          let best = -1,
            found = 0;
          for (let tries = 0; tries < 40 && found < 4; tries++) {
            const c = zone[(Math.random() * zone.length) | 0],
              d = field[c];
            if (d < lo || d >= INF || (best >= 0 && d >= field[best])) continue;
            const o = this.L.centre(c);
            if (far && guns.some((m) => (m.x - o.x) ** 2 + (m.z - o.z) ** 2 < g2)) continue;
            if (this.hidden(o.x, o.y, o.z, players, MIN_SPAWN_DIST)) {
              best = c;
              found++;
            }
          }
          if (best >= 0) return best;
        }
      }
    }
    if (this.holdout >= 0 && field === this.flow) {
      const lv = this.perchLevel();
      if (lv > 0) {
        const c = this.sampleSpawnCell(minD, maxD + DIRECTOR.holdout.perchReach, side, field, lv);
        if (c !== null) return c;
      }
    }
    return this.sampleSpawnCell(minD, maxD, side, field, Infinity);
  }

  /**
   * Storey of the perch the whole standing team is on, or 0 if they are not all up on one. A perch is
   * an upper-storey floor of fewer than `perchMax` nodes you can walk around without taking stairs
   * or a ladder (a deck, a small roof, a catwalk), measured from the lowest survivor; a whole upper
   * floor or a big roof is not one.
   */
  private perchLevel(): number {
    const L = this.L;
    if (L.levels < 2) return 0;
    let low: Player | null = null;
    for (const p of this.standing()) if (!low || L.lvOf(p.node) < L.lvOf(low.node)) low = p;
    if (!low || L.lvOf(low.node) === 0) return 0;
    const lv = L.lvOf(low.node),
      max = DIRECTOR.holdout.perchMax;
    if (this.perchMemo.doors !== this.doors)
      this.perchMemo = { doors: this.doors, size: new Map() };
    let size = this.perchMemo.size.get(low.node);
    if (size === undefined) {
      // Flood the flat floor on this storey from where they stand, up to perchMax nodes.
      const seen = new Set<number>([low.node]),
        queue = [low.node];
      for (let i = 0; i < queue.length && seen.size < max; i++) {
        for (let k = 0; k < 4; k++) {
          const m = L.adj[queue[i] * 4 + k];
          if (m < 0 || seen.has(m) || L.lvOf(m) !== lv || L.def.ramp[m] || L.blocked(m, this.doors))
            continue;
          seen.add(m);
          queue.push(m);
        }
      }
      size = seen.size;
      this.perchMemo.size.set(low.node, size);
    }
    return size < max ? lv : 0;
  }

  /** trySpawnCell's sampler; `below`: only cells on a lower storey than this. */
  private sampleSpawnCell(
    minD: number,
    maxD: number,
    side: Side,
    field: Int16Array,
    below: number,
  ): number | null {
    const players = this.standing();
    const L = this.L,
      open = this.cd.open;
    let lo = -1,
      hi = INF;
    const obj = side ? this.objectiveField() : null;
    if (obj) {
      let lead = INF,
        rear = -1;
      for (const p of players) {
        const v = obj[p.node];
        if (v >= INF) continue;
        lead = Math.min(lead, v);
        rear = Math.max(rear, v);
      }
      if (side === 1 && lead < INF) hi = lead + 2;
      if (side === -1 && rear >= 0) lo = rear + 2;
      if (side === 2 && lead < INF) {
        lo = lead - 2;
        hi = rear + 2;
      } // level with the team, yet a walk away: a side branch
    }
    // Sample near the team first (most open cells are far away on a big map).
    const near = this.nearCells();
    for (let tries = 0; tries < 90; tries++) {
      const c =
        near.length && tries < 80
          ? near[(Math.random() * near.length) | 0]
          : open[(Math.random() * open.length) | 0];
      const d = field[c];
      if (d < minD || d > maxD || L.lvOf(c) >= below) continue;
      if (obj && (obj[c] > hi || obj[c] < lo)) continue;
      const o = L.centre(c);
      if (this.hidden(o.x, o.y, o.z, players, MIN_SPAWN_DIST)) return c;
    }
    return null; // never spawn where a survivor can see it
  }

  /**
   * True if a zombie at (x, z) standing at floor height y can't be seen by any survivor: at least
   * `minDist` metres away, and no line of sight (eye to eye height) to the body's centre or its
   * edges, from where each survivor stands or from a few metres ahead of where they are
   * looking/walking on their own floor (so a spawn isn't revealed the moment they step through a
   * doorway, turn a corner or walk to a roof edge).
   */
  private hidden(x: number, y: number, z: number, players: Player[], minDist: number): boolean {
    const L = this.L,
      o = this.doors,
      e = 0.7,
      ty = y + EYE;
    for (const p of players) {
      if (Math.hypot(p.x - x, p.z - z) < minDist) return false;
      const fx = -Math.sin(p.ry),
        fz = -Math.cos(p.ry);
      const eyes: [number, number, number][] = [[p.x, p.gy + EYE, p.z]];
      for (const k of [2.5, 5]) {
        const ex = p.x + fx * k,
          ez = p.z + fz * k;
        if (!L.inBounds(cellOf(ex), cellOf(ez))) break;
        const n = L.nodeAt(ex, p.gy, ez),
          h = L.heightAt(n, ex, ez);
        // Not past a roof edge or a stairwell onto another storey's floor.
        if (L.blocked(n, o) || Math.abs(h - p.gy) > STOREY * 0.9) break;
        eyes.push([ex, h + EYE, ez]);
      }
      for (const [ex, ey, ez] of eyes) {
        if (
          L.hasLOS(ex, ey, ez, x, ty, z, o) ||
          L.hasLOS(ex, ey, ez, x + e, ty, z, o) ||
          L.hasLOS(ex, ey, ez, x - e, ty, z, o) ||
          L.hasLOS(ex, ey, ez, x, ty, z + e, o) ||
          L.hasLOS(ex, ey, ez, x, ty, z - e, o)
        )
          return false;
      }
    }
    return true;
  }

  /** Spawnable cells within 40 path tiles of the team (refreshed once per tick). */
  private nearCells(): number[] {
    if (this.nearCache.t === this.tickN) return this.nearCache.cells;
    const cells: number[] = [];
    for (const c of this.cd.open) if (this.flow[c] <= 40) cells.push(c);
    this.nearCache = { t: this.tickN, cells };
    return cells;
  }

  /** `ahead`: chance the spawn must be on the objective side of the team. */
  private spawnAt(type: number, minD: number, maxD: number, ahead = 0.85): Zombie | null {
    const c = this.pickSpawnCell(minD, maxD, this.holdout >= 0 ? 0 : ahead);
    if (c < 0) return null;
    const o = this.cellPos(c);
    return this.spawnZombie(type, o.x + rand(-0.5, 0.5), o.y, o.z + rand(-0.5, 0.5));
  }

  /**
   * Spawn special `type` `minD`..`maxD` path tiles from the team: near a lone wolf (lonerBias), else on
   * the side its `place` entry rolls (any side in holdouts), the best covered of a few hidden cells.
   * `hold`: lurk until the coordinated release (ambushers only).
   */
  private spawnSpecial(type: number, minD: number, maxD: number, hold: boolean): Zombie | null {
    const S = DIRECTOR.specials;
    let c = -1;
    // (Not in a holdout with lanes: there every special comes down its lane.)
    if (
      AMBUSHER(type) &&
      !((this.holdout >= 0 || this.escape) && this.hs.zone.length) &&
      this.lonerP() &&
      Math.random() < S.lonerBias
    ) {
      const [a, b] = S.lonerSpawn;
      c =
        this.trySpawnCell(a, b, 0, this.lonerField) ??
        this.trySpawnCell(a, b + 6, 0, this.lonerField) ??
        -1;
    }
    if (c < 0) {
      const [pa, pf, pb] = S.place[type] ?? [0, 0, 0],
        r = Math.random();
      const side: Side =
        this.holdout >= 0 ? 0 : r < pa ? 1 : r < pa + pf ? 2 : r < pa + pf + pb ? -1 : 0;
      let cover = -1;
      for (let i = 0; i < 3; i++) {
        const k = this.trySpawnCell(minD, maxD, side) ?? this.trySpawnCell(minD, maxD + 8, side);
        if (k === null) break;
        const v = this.coverAt(k);
        if (v > cover) {
          cover = v;
          c = k;
        }
      }
      if (c < 0 && side) c = this.trySpawnCell(minD, maxD + 8, 0) ?? -1;
    }
    if (c < 0) return null;
    const p = this.cellPos(c),
      zb = this.spawnZombie(type, p.x + rand(-0.5, 0.5), p.y, p.z + rand(-0.5, 0.5));
    if (hold && AMBUSHER(type)) zb.hold = 1;
    return zb;
  }

  /** Solid cells (walls, props; not open air) around node `c` on its storey: more = better cover to lurk behind. */
  private coverAt(c: number): number {
    const L = this.L,
      x = L.nodeX(c),
      z = L.nodeZ(c),
      lv = L.lvOf(c);
    let n = 0;
    for (const [ox, oz] of DIRS8)
      if (
        L.solidAt(x + ox, z + oz, this.doors, lv) &&
        !(L.inBounds(x + ox, z + oz) && L.def.air[L.node(x + ox, z + oz, lv)])
      )
        n++;
    return n;
  }

  // ------------------------------------------------------------- ambushes
  /** Room time a type's cooldown starts: when the last live one of it is gone. */
  private specialGone(type: number): void {
    for (const o of this.zombies.values()) if (o.type === type && !o.dormant) return;
    const cd = DIRECTOR.specials.cd[type];
    if (cd) this.spReady[type] = this.time + roll(cd) * this.diff.spCd;
  }

  /** Holder `z` was found out: it attacks now, and the rest of the ambush follows shortly. */
  private blowAmbush(z: Zombie, why: string): void {
    z.hold = 0;
    this.ambushUntil = Math.min(this.ambushUntil, this.time + DIRECTOR.specials.blownWait);
    if (DIRECTOR_DEBUG)
      console.log(
        `[director ${this.code}] t=${this.time.toFixed(1)} ambush blown: ${ZTYPES[z.type].id} ${why}`,
      );
  }

  /** Every holder attacks at once. */
  private releaseAmbush(why: string): void {
    let n = 0;
    for (const z of this.zombies.values())
      if (z.hold) {
        z.hold = 0;
        n++;
      }
    this.ambushUntil = Infinity;
    if (DIRECTOR_DEBUG && n)
      console.log(
        `[director ${this.code}] t=${this.time.toFixed(1)} ambush released (${why}): ${n} specials`,
      );
  }

  /** 0: no survivor sees (x, z) at floor height y; 1: one could (in sight, unaware); 2: spotted (close, or in someone's view cone). */
  private seenAt(x: number, y: number, z: number): number {
    const S = DIRECTOR.specials;
    let seen = 0;
    for (const p of this.players.values()) {
      if (p.st !== PSTATE.ALIVE) continue;
      const dx = x - p.x,
        dz = z - p.z,
        d = Math.hypot(dx, dz, y - p.gy);
      if (d > S.spotR || !this.sight(p.x, p.gy, p.z, x, y, z)) continue;
      if (d < S.spotClose || (-Math.sin(p.ry) * dx - Math.cos(p.ry) * dz) / (d || 1) > S.spotCone)
        return 2;
      seen = 1;
    }
    return seen;
  }

  /**
   * A holding special stalks `target` on `field` (path tiles): it heads for a spot no survivor can
   * see holdNear..holdFar path tiles out, round cover (stealthField: seen nodes cost more to cross),
   * stepping into sight only when there is no way round (after COVER.patience s) and never into a
   * view cone; seen on its spot, it steps to an unseen neighbour; settled, it waits facing them.
   * With no hidden spot: closes to holdFar without stepping into anyone's sight, backs off inside
   * holdNear or while seen. Returns false when it stops holding (spotted or walked up on) and
   * should attack this tick.
   */
  private lurk(z: Zombie, target: Player, field: Int16Array, dt: number): boolean {
    const S = DIRECTOR.specials,
      zn = this.nodeOf(z);
    const here = field[zn];
    // Perception at 10 Hz, staggered by id.
    if ((this.tickN + z.id) % 3 === 0) {
      if (here <= S.closeTiles) {
        this.blowAmbush(z, 'walked up on');
        return false;
      }
      const seen = this.seenAt(z.x, z.y, z.z);
      if (seen === 2) {
        this.blowAmbush(z, 'spotted');
        return false;
      }
      z.hold = seen ? 2 : 1;
    }
    if (here >= INF) {
      z.st = ZSTATE.IDLE;
      return true;
    }
    const sf = this.stealthField(field);
    if (sf && sf[zn] < INF) {
      let to: Pos3 | null = null;
      // One node at a time: a look-ahead line cuts corners, and a cut corner is where it gets seen.
      if (sf[zn] > 0) to = this.pathStep(z, zn, sf, false);
      else if (z.hold === 2) to = this.hideStep(z, zn, field);
      if (to) {
        // Seen already: keep moving. Else into a seen node only after waiting COVER.patience s for a
        // way round, and never into a view cone (one sight ray).
        const nn = this.stepNode,
          nx = this.L.centre(nn);
        if (!this.visMap[nn]) z.lurkT = 0;
        else z.lurkT += dt;
        if (
          z.hold === 2 ||
          !this.visMap[nn] ||
          (z.lurkT > COVER.patience && this.seenAt(nx.x, nx.y, nx.z) < 2)
        ) {
          this.walkTo(z, to, z.hold === 2 ? 0.9 : 0.85, dt);
          return true;
        }
      }
      z.st = ZSTATE.IDLE;
      z.ry = Math.atan2(-(target.x - z.x), -(target.z - z.z));
      return true;
    }
    if (z.hold === 2 || here < S.holdNear) {
      this.backOff(z, 0.9, dt, field);
      return true;
    }
    if (here > S.holdFar) {
      const to = this.flowStep(z, -1, field);
      if (to && !this.seenAt(to.x, to.y, to.z)) {
        this.walkTo(z, to, 0.85, dt);
        return true;
      }
    }
    z.st = ZSTATE.IDLE;
    z.ry = Math.atan2(-(target.x - z.x), -(target.z - z.z));
    return true;
  }

  /** Neighbour of zn no survivor sees (COVER), the furthest out on `field`, or null; for a holder seen on its spot. */
  private hideStep(z: Zombie, zn: number, field: Int16Array): Pos3 | null {
    const vm = this.visibility();
    if (!vm) return null;
    const nb = this.nb,
      k = this.L.neighbors8(zn, this.doors, nb);
    let bn = -1,
      bv = -1;
    for (let i = 0; i < k; i++) {
      const m = nb[i],
        v = field[m];
      if (v < INF && !vm[m] && v > bv) {
        bv = v;
        bn = m;
      }
    }
    if (bn < 0) return null;
    this.stepNode = bn;
    return this.aimAt(z, zn, bn, -1);
  }

  /** The singled-out lone wolf, if still standing. */
  private lonerP(): Player | null {
    const p = this.loner ? this.players.get(this.loner) : undefined;
    return p && p.st === PSTATE.ALIVE ? p : null;
  }

  /**
   * Lone-wolf check (with the flow field, 4 Hz). A survivor's isolation is the distance to the nearest
   * standing teammate: straight if they can see each other, else walking (one BFS from them, only
   * when a teammate is out of sight yet near enough to matter). Singles out the most isolated one
   * cut off for lonerTime (ties: the one further back), and keeps a field toward them.
   */
  private updateLoner(dt: number): void {
    const S = DIRECTOR.specials,
      stand = this.standing(),
      N = this.L.N;
    if (this.players.size < 2 || stand.length < 2) {
      this.loner = 0;
      this.isoT.clear();
      return;
    }
    let pick: Player | null = null,
      pickIso = 0;
    for (const p of stand) {
      let iso = Infinity,
        walked = false;
      for (const q of stand) {
        if (q === p) continue;
        const d = Math.hypot(q.x - p.x, q.z - p.z, q.gy - p.gy);
        if (d >= iso) continue;
        if (d > S.lonerDist || this.sight(p.x, p.gy, p.z, q.x, q.gy, q.z)) {
          iso = d;
          continue;
        }
        if (!walked) {
          walked = true;
          if (this.isoScratch.length !== N) this.isoScratch = new Int16Array(N);
          this.L.distanceField([p.node], this.doors, this.isoScratch);
        }
        iso = Math.min(iso, this.isoScratch[q.node] * TILE);
      }
      const cut = p.id === this.loner ? iso > S.lonerExit : iso > S.lonerDist;
      const t = cut ? (this.isoT.get(p.id) ?? 0) + dt : 0;
      this.isoT.set(p.id, t);
      if (t < S.lonerTime && p.id !== this.loner) continue;
      if (!cut) continue;
      if (
        !pick ||
        iso > pickIso + 1 ||
        (iso > pickIso - 1 &&
          this.progressAt(p.x, p.gy, p.z) < this.progressAt(pick.x, pick.gy, pick.z))
      ) {
        pick = p;
        pickIso = iso;
      }
    }
    // Stick with the current loner while they're still cut off.
    const cur = this.lonerP();
    if (cur && (this.isoT.get(cur.id) ?? 0) > 0) pick = cur;
    if ((pick?.id ?? 0) !== this.loner && DIRECTOR_DEBUG)
      console.log(
        `[director ${this.code}] t=${this.time.toFixed(1)} loner: ${pick ? pick.name : 'none'}`,
      );
    this.loner = pick ? pick.id : 0;
    if (!pick) return;
    if (this.lonerField.length !== N) this.lonerField = new Int16Array(N);
    this.L.distanceField([pick.node], this.doors, this.lonerField);
  }

  // ------------------------------------------------------------------ waves
  /** Centre of node `c` (y: its floor height). */
  private cellPos(c: number): Pos3 {
    return this.L.centre(c);
  }

  /**
   * A horde (`size` x a full one): queue it and tell clients where it's coming from. `side` -1: from
   * behind the team. `flank`: also from a second side.
   */
  horde(side: Side = 1, size = 1, flank = false): void {
    this.lastMobAt = this.time;
    const at = this.spawnWave(this.mobSize((HORDE.base + HORDE.per * this.players.size) * size), {
      side,
      flank,
    });
    this.events.push(at ? ['horde', r2(at.x), r2(at.z)] : ['horde']);
  }

  /**
   * Queue `n` walkers that arrive together from one place. `noise`: cell of a noise they come from
   * (else a hidden cell a walk from the team, ahead-biased; or from the goo-marked survivors with
   * `hunt`). Big team-sourced waves sometimes split to flank from a second side (`flank`: always try). `hunt`: seconds the
   * members chase marked survivors first. Returns the main source (metres), null if none was found
   * (members then pick cells one by one, as before).
   */
  private spawnWave(
    n: number,
    o: { noise?: number; hunt?: number; side?: Side; flank?: boolean } = {},
  ): Vec2 | null {
    const w: Wave = {
      id: this.nextWave++,
      left: n,
      srcs: [],
      anchor: o.noise ?? -1,
      hunt: o.hunt ? this.time + o.hunt : 0,
      repicks: 0,
      side: o.side ?? 1,
    };
    const s = this.waveSource(w);
    if (s >= 0) {
      w.srcs.push(s);
      if (
        w.anchor < 0 &&
        !w.hunt &&
        (o.flank || (w.side > 0 && n >= FLANK_MIN && Math.random() < FLANK_CHANCE))
      ) {
        const f = this.flankSource(s);
        if (f >= 0) w.srcs.push(f);
      }
    }
    this.waves.push(w);
    return s >= 0 ? this.cellPos(s) : null;
  }

  /** Pick (or re-pick) a wave's main source by its rule; -1 if none. */
  private waveSource(w: Wave): number {
    if (w.anchor >= 0) {
      const c = this.noiseSource(w.anchor);
      if (c >= 0) return c;
    }
    if (w.hunt > this.time && this.marks.size) {
      const c =
        this.trySpawnCell(7, 18, 0, this.markFlow) ?? this.trySpawnCell(7, 26, 0, this.markFlow);
      if (c !== null) return c;
    }
    return this.pickSpawnCell(8, 20, this.holdout >= 0 ? 0 : waveAhead(w));
  }

  /**
   * The hidden spawn cell nearest (by walking) to a noise at cell `at`, within NOISE_REACH of it
   * and a walk from the team; -1 if none. Event-time only: one BFS plus a bounded number of sight tests.
   */
  private noiseSource(at: number): number {
    if (this.noiseField.length !== this.L.N) this.noiseField = new Int16Array(this.L.N);
    const nf = this.L.distanceField([at], this.doors, this.noiseField);
    const cand: number[] = [];
    for (const c of this.nearCells()) if (nf[c] <= NOISE_REACH && this.flow[c] >= 6) cand.push(c);
    cand.sort((a, b) => nf[a] - nf[b]);
    // Cells right by the noise are usually in view (survivors are looking at it): test the
    // nearest ones, then stride further out.
    const players = this.standing();
    for (let i = 0, k = 0; i < cand.length && k < 40; i += k < 20 ? 1 : 3, k++) {
      const p = this.cellPos(cand[i]);
      if (this.hidden(p.x, p.y, p.z, players, MIN_SPAWN_DIST)) return cand[i];
    }
    return -1;
  }

  /** A second source on another side of the team from `main` (a flanking split), or -1. */
  private flankSource(main: number): number {
    const stand = this.standing();
    let cx = 0,
      cz = 0;
    for (const p of stand) {
      cx += p.x / stand.length;
      cz += p.z / stand.length;
    }
    const m = this.cellPos(main),
      ax = m.x - cx,
      az = m.z - cz,
      al = Math.hypot(ax, az) || 1;
    for (let i = 0; i < 4; i++) {
      const f = this.trySpawnCell(8, 22, 0);
      if (f === null) return -1;
      const q = this.cellPos(f),
        bx = q.x - cx,
        bz = q.z - cz;
      // At least ~80 degrees round from the main source (as seen from the team) and well apart.
      if (
        (ax * bx + az * bz) / (al * (Math.hypot(bx, bz) || 1)) < 0.2 &&
        Math.hypot(q.x - m.x, q.z - m.z) > 14
      )
        return f;
    }
    return -1;
  }

  /**
   * A hidden spawnable node within CLUSTER tiles of source `src` (on its storey) and about as far from
   * the team by path (so not across a wall from it); -1 if the source is lost (seen, crowded, or left far behind).
   */
  private clusterCell(src: number, players: Player[]): number {
    const L = this.L,
      f = this.flow,
      fs = f[src];
    if (fs > 30) return -1;
    const sx = L.nodeX(src),
      sz = L.nodeZ(src),
      lv = L.lvOf(src),
      span = 2 * CLUSTER + 1;
    for (let i = 0; i < 10; i++) {
      const x = sx + ((Math.random() * span) | 0) - CLUSTER,
        z = sz + ((Math.random() * span) | 0) - CLUSTER;
      if (!L.inBounds(x, z)) continue;
      const c = L.node(x, z, lv);
      if (!this.cd.spawnable[c] || f[c] < 5 || Math.abs(f[c] - fs) > CLUSTER + 1) continue;
      const p = this.cellPos(c);
      if (this.hidden(p.x, p.y, p.z, players, MIN_SPAWN_DIST)) return c;
    }
    return -1;
  }

  /** Spawn one member of wave `w` near one of its sources, moving a lost source (twice per wave at most) before falling back to a lone pick. */
  private spawnWaveMember(w: Wave): boolean {
    const players = this.standing();
    let c = -1;
    if (w.srcs.length) {
      const i = w.srcs.length > 1 && Math.random() < 0.35 ? 1 : 0;
      c = this.clusterCell(w.srcs[i], players);
      if (c < 0 && w.repicks < 2) {
        w.repicks++;
        const s = i ? this.flankSource(w.srcs[0]) : this.waveSource(w);
        if (s >= 0) {
          w.srcs[i] = s;
          c = this.clusterCell(s, players);
        }
      }
    }
    let zb: Zombie | null = null;
    if (c >= 0) {
      const p = this.cellPos(c);
      zb = this.spawnZombie(this.commonType(), p.x + rand(-0.5, 0.5), p.y, p.z + rand(-0.5, 0.5));
    } else zb = this.spawnAt(this.commonType(), 7, 18, waveAhead(w));
    if (zb) {
      zb.hunt = w.hunt;
      zb.wave = w.id;
    }
    return !!zb;
  }

  /** Drop worn-off marks and rebuild the field toward the marked survivors (shared by all hunters). */
  private recomputeMarks(): void {
    if (!this.marks.size) return;
    const src: number[] = [];
    for (const [id, until] of this.marks) {
      const p = this.players.get(id);
      if (!p || p.st !== PSTATE.ALIVE || until <= this.time) {
        this.marks.delete(id);
        continue;
      }
      if (!this.L.blocked(p.node, this.doors)) src.push(p.node);
    }
    if (!this.marks.size) return;
    if (this.markFlow.length !== this.flow.length) this.markFlow = new Int16Array(this.flow.length);
    this.L.distanceField(src, this.doors, this.markFlow);
  }

  // ---------------------------------------------------------------- pacing
  bumpIntensity(p: Player, v: number): void {
    if (p.st !== PSTATE.DEAD) p.intensity = Math.min(100, p.intensity + v);
  }

  /** Fresh attempt or debug jump: calm team, BUILD_UP, timers from now. */
  private resetPacing(): void {
    for (const p of this.players.values()) p.intensity = 0;
    this.phase = Phase.BUILD_UP;
    this.phaseT = 0;
    this.phaseLen = roll(DIRECTOR.buildMax);
    this.lastMobAt = -Infinity;
    this.phaseBest = this.best;
    this.advancedAt = this.time;
    this.campT = 0;
    this.objSeenKey = '';
    this.spReady.fill(0);
    this.ambushUntil = Infinity;
    this.loner = 0;
    this.isoT.clear();
    this.focus = 0;
  }

  private setPhase(ph: Phase, why: string): void {
    if (DIRECTOR_DEBUG) {
      const team = Math.round(this.teamIntensity());
      console.log(
        `[director ${this.code}] t=${this.time.toFixed(1)} ${PHASE_NAMES[this.phase]} -> ${PHASE_NAMES[ph]} (${why}) intensity=${team} best=${this.best}`,
      );
    }
    this.phase = ph;
    this.phaseT = 0;
    this.phaseBest = this.best;
    this.phaseLen =
      ph === Phase.SUSTAIN
        ? roll(DIRECTOR.sustain)
        : ph === Phase.RELAX
          ? roll(DIRECTOR.relaxMax)
          : ph === Phase.BUILD_UP
            ? roll(DIRECTOR.buildMax)
            : 0;
  }

  /** A holdout (crescendo) just ended: L4D's post-crescendo breather, and no horde right after it. */
  private crescendoOver(): void {
    this.setPhase(Phase.RELAX, 'holdout over');
    this.t.horde = Math.max(this.t.horde, roll(DIRECTOR.mobAfterHoldout) * this.diff.mobEvery);
    this.campT = 0;
    this.advancedAt = this.time;
    // Team-sourced leftovers of the crescendo's horde are dropped; noise/goo waves are still owed.
    this.waves = this.waves.filter((w) => w.anchor >= 0 || w.hunt > this.time);
  }

  // -------------------------------------------------------------- holdouts
  /** Start step `s`'s holdout: the timer, its script (authored or the default curve) and the first stage. */
  /**
   * Holdout bookkeeping. `lanes`: spawnable cells per lane (Step.lanes); `zone`: the cells spawns use
   * right now; `gate`: next HoldGate index and `gateT` its stand clock; `left`: commons this stage
   * still trickles and `per` its rate; `stat`: the summary logged when it ends.
   */
  private freshHold() {
    return {
      stages: [] as HoldStage[],
      ends: [] as number[],
      total: 0,
      i: -1,
      drip: 0,
      bruteWant: false,
      bruteTry: 0,
      big: false,
      lanes: {} as Record<string, number[]>,
      zone: [] as number[],
      zoneSets: [] as number[][],
      gate: 0,
      gateT: 0,
      gateSaid: -1,
      stall: false,
      stallBy: 0,
      stallCap: Infinity,
      nag: 0,
      left: 0,
      per: 0,
      acc: 0,
      run: 0,
      stat: { spawned: 0, peak: 0, downs: 0, deaths: 0, gunKills: 0, kills: 0, t0: 0 },
    };
  }

  startHoldout(s: Step): void {
    const n = this.players.size,
      H = DIRECTOR.holdout,
      hold = s.hold ?? 60;
    const stages =
      s.holdScript ??
      defaultHoldScript(
        hold,
        n,
        !s.brute && hold >= H.longHold && Math.random() < H.bruteChance * this.diff.brute,
      );
    let acc = 0;
    const ends = stages.map((g) => (acc += g.secs) * HOLD_SCALE);
    ends[ends.length - 1] = Infinity; // the last stage runs until the timer does, whatever the script adds up to
    this.holdout = hold * HOLD_SCALE;
    this.hs = {
      ...this.freshHold(),
      stages,
      ends,
      total: this.holdout,
      big: !!s.big,
      lanes: this.laneCells(s),
    };
    this.hs.stat.t0 = this.time;
    this.hs.stat.kills = this.kills;
    // Lurking specials from before join the fight now; from here on only the holdout's pushes hold.
    this.releaseAmbush('holdout');
    if (DIRECTOR_DEBUG)
      console.log(
        `[director ${this.code}] t=${this.time.toFixed(1)} holdout ${hold}s x${HOLD_SCALE}: ${stages.map((g) => `${g.kind} ${g.secs}`).join(' | ')}`,
      );
    this.enterStage(0, s.horde);
  }

  /** Spawnable nodes in each of step `s`'s lanes (Step.lanes); empty: no lanes. */
  private laneCells(s: Step): Record<string, number[]> {
    const L = this.L,
      out: Record<string, number[]> = {};
    for (const [name, rects] of Object.entries(s.lanes ?? {})) {
      out[name] = this.cd.open.filter((c) => {
        const x = L.nodeX(c),
          z = L.nodeZ(c),
          lv = L.lvOf(c);
        return rects.some(
          (r) => (r.lv ?? 0) === lv && x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1,
        );
      });
    }
    return out;
  }

  /** Cells of the named lanes (no lanes on the step: none, so spawns go anywhere as usual). */
  private zoneOf(names: string[]): number[] {
    return names.flatMap((n) => this.hs.lanes[n] ?? []);
  }
  /** Point spawns at the named lanes (zone: all their cells; zoneSets: one list per lane). */
  private useLanes(names: string[]): void {
    this.hs.zone = this.zoneOf(names);
    this.hs.zoneSets = names.map((n) => this.hs.lanes[n] ?? []).filter((c) => c.length);
  }
  /** Live lanes of stage `g`: its own list, else every lane but the flank 'C'. */
  private liveLanes(g: HoldStage): string[] {
    return g.lanes ?? Object.keys(this.hs.lanes).filter((n) => n !== 'C');
  }
  /** Lanes stage `g`'s specials push and Brute come down: its `push`, else 'C' if the step has one, else its live lanes. */
  private pushLanes(g: HoldStage): string[] {
    return g.push ?? ('C' in this.hs.lanes ? ['C'] : this.liveLanes(g));
  }
  /** Run `f` with spawns limited to the stage's push lanes. */
  private viaPush<T>(f: () => T): T {
    const hs = this.hs,
      g = hs.stages[hs.i];
    if (!g || !Object.keys(hs.lanes).length) return f();
    const keep = hs.zone,
      keepSets = hs.zoneSets;
    this.useLanes(this.pushLanes(g));
    try {
      return f();
    } finally {
      hs.zone = keep;
      hs.zoneSets = keepSets;
    }
  }

  /** Begin holdout stage `i`. `opening`: the first stage, whose horde is the step's `horde` flag. */
  private enterStage(i: number, opening = true): void {
    const H = DIRECTOR.holdout,
      hs = this.hs,
      g = hs.stages[i],
      k = Math.min(Math.max(this.players.size, 1), 4) - 1;
    hs.i = i;
    hs.drip = H.drip;
    hs.bruteWant = false;
    this.t.ambient = 0.5;
    let push = g.specials ?? H.push[g.kind][k];
    if (g.kind === 'brute') {
      let up = this.pendingBrute;
      for (const z of this.zombies.values()) if (z.type === ZT.BRUTE && !z.dormant) up = true;
      // One Brute at a time: with one already up this stage is a specials push instead.
      // (A Big Hold On's Brute stage always brings its Brute, even with one already up.)
      if (up && !hs.big) push = g.specials ?? H.push.specials[k];
      else {
        hs.bruteWant = true;
        hs.bruteTry = 0;
      }
    }
    if (Object.keys(hs.lanes).length) this.useLanes(this.liveLanes(g));
    let size = g.horde ?? H.horde[g.kind];
    if (hs.big) {
      // Budget: base x the stage's fraction; `open` of it comes now, the rest trickles over the stage.
      const B = BIG_HOLD,
        base = B.base[k] * this.diff.mob;
      const frac =
        g.horde ?? (g.kind === 'wave' ? (i === 0 ? 1 : 1.5) : g.kind === 'final' ? 1.5 : 0);
      const budget = g.kind === 'brute' ? B.brute * base : frac * base;
      const now = g.kind === 'brute' ? 0 : Math.round(budget * B.open);
      hs.left = Math.round(budget) - now;
      hs.per = hs.left / Math.max(1, g.secs * HOLD_SCALE);
      hs.acc = 0;
      size = now / Math.max(1, HORDE.base + HORDE.per * this.players.size) / this.diff.mob;
      // A breather brings the dead back (the finale's second chance).
      if (g.kind === 'breather')
        for (const p of this.players.values())
          if (p.st === PSTATE.DEAD) p.respawnT = Math.min(p.respawnT, 0.5);
    }
    const msg = g.msg ?? (g.kind === 'final' ? H.finalMsg : '');
    if (msg) this.events.push(['msg', msg]);
    if (size > 0 && (i > 0 || opening))
      this.horde(1, size, g.flank ?? (!hs.big && g.kind === 'final'));
    const pushed = push > 0 ? this.viaPush(() => this.pushSpecials(push, true)) : 0;
    if (DIRECTOR_DEBUG)
      console.log(
        `[director ${this.code}] t=${this.time.toFixed(1)} holdout stage ${i + 1}/${hs.stages.length} ${g.kind}: horde ${i > 0 || opening ? size : 0}, specials ${pushed}/${push}${hs.bruteWant ? ', Brute' : ''}`,
      );
  }

  /** Up to `k` holdout specials (within DIRECTOR.holdout.maxSpecials alive); `hold`: lurk and strike together after pushWait. Returns how many spawned. */
  private pushSpecials(k: number, hold: boolean): number {
    const H = DIRECTOR.holdout,
      n = this.players.size;
    const byType = ZTYPES.map(() => 0);
    let alive = 0;
    for (const z of this.zombies.values()) {
      if (z.dormant) continue;
      byType[z.type]++;
      if (SLOTTED(z.type)) alive++;
    }
    k = Math.min(
      k,
      Math.min(
        this.slotCap(),
        Math.max(1, H.maxSpecials[Math.min(Math.max(n, 1), 4) - 1] + this.slotBonus(n)),
      ) - alive,
    );
    let got = 0;
    // A Big Hold On sends one grabber of the push at whoever mans a gun (the L4D Smoker and the minigun).
    let gunner = this.bigHold
      ? [...this.players.values()].find((p) => p.mount >= 0 && p.st === PSTATE.ALIVE)
      : undefined;
    for (let j = 0; j < k; j++) {
      const type = this.pickSpecial(byType, true);
      const zb = type >= 0 ? this.spawnSpecial(type, 9, 20, hold) : null;
      if (!zb) break;
      if (gunner && GRABBER(type)) {
        zb.gunner = gunner.id;
        gunner = undefined;
      }
      byType[type]++;
      got++;
      if (zb.hold) this.ambushUntil = Math.min(this.ambushUntil, this.time + H.pushWait);
    }
    return got;
  }

  /** Holdout tick: advance the script by elapsed time, then the current stage's trickle, Brute and refills. */
  /** `room`: how many more commons may spawn before the cap. */
  private updateHoldout(dt: number, room: number, specials: number, brute: boolean): void {
    const H = DIRECTOR.holdout,
      hs = this.hs,
      n = this.players.size;
    if (!hs.stages.length) return;
    // Stages run on real time: a timer stopped at a HoldGate does not stop the script, but it can't run past
    // the end of the stage the gate stopped in (gateHolds) until the timer goes again.
    hs.run += dt;
    if (hs.stall) hs.run = Math.min(hs.run, hs.stallCap - 1e-3);
    const el = hs.run;
    let i = hs.i;
    while (i + 1 < hs.stages.length && el >= hs.ends[i]) i++;
    // Skipped stages (the whole team down for a while) are not replayed: only the latest begins.
    if (i !== hs.i) this.enterStage(i, false);
    const g = hs.stages[hs.i];
    if (hs.bruteWant) {
      if (brute && !hs.big) hs.bruteWant = false;
      else if ((hs.bruteTry -= dt) <= 0) {
        hs.bruteTry = 1;
        if (this.viaPush(() => this.spawnBrute())) hs.bruteWant = false;
      }
    }
    if (hs.big) {
      // The stage's budget, trickled evenly (in pairs) while the cap allows.
      hs.acc += hs.per * dt;
      while (hs.acc >= 2 && hs.left > 0 && room > 0) {
        hs.acc -= 2;
        for (let j = 0; j < 2 && hs.left > 0 && room > 0; j++) {
          if (!this.spawnAt(this.commonType(), 6, 18)) break;
          hs.left--;
          room--;
        }
      }
    } else {
      const every = H.trickle[g.kind];
      if (every > 0) {
        this.t.ambient -= dt;
        if (this.t.ambient <= 0) {
          this.t.ambient = Math.max(H.triMin, every - H.triPer * (n - 1)) / this.diff.ambient;
          if (room > 0) this.spawnAt(this.commonType(), 6, 18);
        }
      }
    }
    if (g.kind === 'final' && (hs.drip -= dt) <= 0) {
      hs.drip = H.drip;
      const want = g.specials ?? H.push.final[Math.min(Math.max(n, 1), 4) - 1];
      if (specials < want) this.viaPush(() => this.pushSpecials(1, false));
    }
  }

  /** Roll where on the route this attempt's roaming Brute comes (DIRECTOR.boss); -1 = none. */
  private rollBoss(): void {
    const B = DIRECTOR.boss,
      r = this.cd.route;
    this.bossAt = -1;
    const scripted = this.def.steps.some((s) => s.brute);
    // Not before the campaign brings Brutes in (INTRO.brute: partway through chapter 1).
    const lo = Math.max(
        r.total * B.band[0],
        this.routeBest + B.minAhead,
        (INTRO.brute - this.ch - this.diff.intro) * r.total,
      ),
      hi = r.total * B.band[1];
    let rejected = 0,
      why = 'no roll';
    if (Math.random() < Math.min(1, (scripted ? B.scriptedChance : B.chance) * this.diff.brute)) {
      why = lo < hi ? 'all rejected' : 'band behind';
      for (let i = 0; lo < hi && i < B.tries; i++) {
        const v = Math.round(rand(lo, hi));
        if (this.bossClear(v)) {
          this.bossAt = v;
          break;
        }
        rejected++;
      }
    }
    if (DIRECTOR_DEBUG) {
      console.log(
        `[director ${this.code}] boss: ${this.bossAt >= 0 ? `at route ${this.bossAt}` : why} of ${r.total} (from ${this.routeBest}, ${rejected} rejected${scripted ? ', chapter has a scripted Brute' : ''})`,
      );
    }
  }

  /** Roll where on the route this attempt's Weeper sits (DIRECTOR.weeper); -1 = none. */
  private rollWeeper(): void {
    const Wp = DIRECTOR.weeper,
      r = this.cd.route;
    this.weeperAt = -1;
    if (Math.random() >= Math.min(1, Wp.chance * this.diff.brute)) return;
    const lo = Math.max(
        r.total * Wp.band[0],
        this.routeBest + Wp.minAhead,
        (INTRO.at[ZT.WEEPER] - this.ch - this.diff.intro) * r.total,
      ),
      hi = r.total * Wp.band[1];
    for (let i = 0; lo < hi && i < Wp.tries; i++) {
      const v = Math.round(rand(lo, hi));
      const clear = this.def.steps.every(
        (s, k) =>
          !(
            (s.checkpoint || s.hold || s.kind === 'holdout') &&
            Math.abs(v - (r.start[k] + r.len[k])) < Wp.clearance
          ),
      );
      if (clear) {
        this.weeperAt = v;
        break;
      }
    }
    if (DIRECTOR_DEBUG)
      console.log(
        `[director ${this.code}] weeper: ${this.weeperAt >= 0 ? `at route ${this.weeperAt}` : 'none'} of ${r.total}`,
      );
  }

  /** The Weeper, sitting a walk ahead of the team and out of sight. */
  private spawnWeeper(): boolean {
    const [a, b] = DIRECTOR.weeper.spawn,
      c = this.pickSpawnCell(a, b, 1);
    if (c < 0) return false;
    const p = this.cellPos(c),
      zb = this.spawnZombie(ZT.WEEPER, p.x, p.y, p.z);
    zb.sit = true;
    zb.st = ZSTATE.IDLE;
    if (DIRECTOR_DEBUG)
      console.log(
        `[director ${this.code}] t=${this.time.toFixed(1)} weeper placed at route ${this.routeBest}`,
      );
    return true;
  }

  /** False if route point `v` is too near a safe room, a holdout, or a scripted Brute (DIRECTOR.boss). */
  private bossClear(v: number): boolean {
    const B = DIRECTOR.boss,
      r = this.cd.route;
    return this.def.steps.every((s, i) => {
      const end = r.start[i] + r.len[i];
      if ((s.checkpoint || s.hold || s.kind === 'holdout') && Math.abs(v - end) < B.clearance)
        return false;
      return !(s.brute && v > r.start[i] - B.clearance && v < r.start[i] + B.scriptGap);
    });
  }

  /** A step's signature boss (pendingBoss): at its placed spot, else hidden a walk ahead like the Brute; announced. False if no spot fits yet. */
  private spawnStepBoss(): boolean {
    const pb = this.pendingBoss!;
    let at: Pos3;
    if (pb.at) at = this.nearestOpen(pb.at);
    else {
      const [a, b] = DIRECTOR.boss.spawn,
        c = this.pickSpawnCell(a, b, this.holdout >= 0 ? 0 : 1);
      if (c < 0) return false;
      at = this.cellPos(c);
    }
    // Its arena (BossHost.arena) is set before its module's `spawn` runs, keyed to the id it is about to get.
    const s = this.cur;
    this.stepArena =
      pb.at && s
        ? {
            zid: this.nextZid,
            arena: {
              at,
              yaw: s.bossYaw ?? 0,
              spots: (s.bossSpots ?? []).map((p) => this.nearestOpen(p)),
            },
          }
        : null;
    const zb = this.spawnZombie(pb.type, at.x, at.y, at.z);
    zb.dbg = true; // a step's boss is deliberate: the dev `calm` switch never culls it (its door would never open)
    if (s?.bossYaw !== undefined) zb.ry = s.bossYaw;
    this.events.push(['boss', pb.type, zb.id]);
    if (DIRECTOR_DEBUG)
      console.log(
        `[director ${this.code}] t=${this.time.toFixed(1)} boss ${ZTYPES[pb.type].id} at ${at.x.toFixed(0)},${at.z.toFixed(0)}`,
      );
    return true;
  }

  /** Survivors still in the fight (alive or down; the dead don't count), at least 1. */
  fighting(): number {
    let n = 0;
    for (const p of this.players.values()) if (p.st !== PSTATE.DEAD) n++;
    return Math.max(1, n);
  }
  /** A Brute's health for the survivors in the fight now (BRUTE_HP), `share` of it, after difficulty. */
  private bruteHp(share: number): number {
    const n = this.fighting();
    return Math.round(BRUTE_HP[Math.min(n, BRUTE_HP.length) - 1] * share * this.diff.bruteHp);
  }

  /**
   * A Brute ahead of the team (any side in a holdout), out of sight; announced. Cell centre: it's wide.
   * A big team (BRUTE_PAIR) with no Brute up gets two, each from its own spawn cell, sharing the health.
   */
  private spawnBrute(): Zombie | null {
    const [a, b] = DIRECTOR.boss.spawn,
      side = this.holdout >= 0 ? 0 : 1;
    const c = this.pickSpawnCell(a, b, side);
    if (c < 0) return null;
    let up = false;
    for (const z of this.zombies.values()) if (z.type === ZT.BRUTE && !z.dormant) up = true;
    const p = this.cellPos(c),
      zb = this.spawnZombie(ZT.BRUTE, p.x, p.y, p.z);
    let two: Zombie | null = null;
    if (!up && this.fighting() >= BRUTE_PAIR.from) {
      const c2 = this.pickSpawnCell(a, b, side);
      if (c2 >= 0 && c2 !== c) {
        const p2 = this.cellPos(c2);
        two = this.spawnZombie(ZT.BRUTE, p2.x, p2.y, p2.z);
        zb.hp = two.hp = this.bruteHp(BRUTE_PAIR.share);
      }
    }
    this.events.push(two ? ['brute', 2] : ['brute']);
    return zb;
  }

  private teamIntensity(): number {
    let m = 0;
    for (const p of this.players.values()) if (p.st === PSTATE.ALIVE) m = Math.max(m, p.intensity);
    return m;
  }

  /** Decay each survivor's intensity, but only while nothing active is on them (the L4D rule). */
  private decayIntensity(dt: number): void {
    const R = DIRECTOR.engageR;
    for (const p of this.players.values()) {
      if (p.intensity <= 0 || p.st === PSTATE.DEAD) continue;
      let engaged = !!p.pinned;
      if (!engaged)
        for (const z of this.zombies.values()) {
          if (z.dormant) continue;
          const dx = z.x - p.x,
            dz = z.z - p.z,
            dy = z.y - p.gy;
          if (dx * dx + dz * dz + dy * dy < R * R) {
            engaged = true;
            break;
          }
        }
      if (!engaged) p.intensity = Math.max(0, p.intensity - DIRECTOR.decay * dt);
    }
  }

  /** Advance BUILD_UP -> SUSTAIN -> FADE -> RELAX -> BUILD_UP. Frozen during holdouts (they force RELAX when they end). */
  private updatePhase(dt: number, nearCommons: number): void {
    this.phaseT += dt;
    const D = DIRECTOR;
    switch (this.phase) {
      case Phase.BUILD_UP:
        if (this.teamIntensity() >= DIRECTOR.peak) this.setPhase(Phase.SUSTAIN, 'peak');
        else if (this.phaseT >= this.phaseLen) this.setPhase(Phase.SUSTAIN, 'build cap');
        break;
      case Phase.SUSTAIN:
        if (this.phaseT >= this.phaseLen) this.setPhase(Phase.FADE, 'sustained');
        break;
      case Phase.FADE:
        if (this.phaseT >= D.fadeMax) this.setPhase(Phase.RELAX, 'fade timeout');
        else if (!this.waves.length && nearCommons <= D.fadeQuiet)
          this.setPhase(Phase.RELAX, 'cleared');
        break;
      case Phase.RELAX:
        if (
          this.phaseT >= D.relaxMin &&
          (this.phaseT >= this.phaseLen || this.best - this.phaseBest >= D.relaxAdvance)
        ) {
          this.setPhase(Phase.BUILD_UP, this.phaseT >= this.phaseLen ? 'relaxed' : 'advanced');
        }
        break;
    }
  }

  private director(dt: number): void {
    const n = this.players.size;
    const stand = this.standing();
    if (!stand.length) return;
    const allSafe = stand.every((p) => this.L.floorAt(p.x, p.y, p.z) === F.SAFE);
    if (!this.started) {
      if (allSafe) return;
      this.started = true;
    }
    // Furthest progress and closing on the objective (collect steps
    // may lead back the way they came) count as advancing for the mob timer and anti-camping.
    let advanced = false;
    for (const p of stand) {
      const pr = this.progressAt(p.x, p.y, p.z);
      if (pr > this.best) {
        this.best = pr;
        advanced = true;
      }
    }
    const obj = this.objectiveField();
    if (obj) {
      let lead = INF;
      for (const p of stand) lead = Math.min(lead, obj[p.node]);
      if (this.objKey !== this.objSeenKey) {
        this.objSeenKey = this.objKey;
        this.objBest = lead;
        advanced = true;
      } else if (lead < this.objBest) {
        this.objBest = lead;
        advanced = true;
      }
      // Route progress: how far along this step's leg the lead survivor is.
      const r = this.cd.route,
        len = r.len[this.step];
      if (lead < INF)
        this.routeBest = Math.max(this.routeBest, r.start[this.step] + Math.max(0, len - lead));
    }
    if (advanced) {
      this.advancedAt = this.time;
      this.campT = 0;
    }
    const t = this.t,
      D = DIRECTOR;
    // Testing Room: only deliberate events run (queued hordes, a step's Brute or boss); no pacing, nothing random.
    const sbx = !!this.sandbox;
    t.wander -= dt;
    if (t.wander <= 0) {
      t.wander = WANDERERS.every;
      this.placeWanderers();
    }

    let commons = 0,
      specials = 0,
      holders = 0,
      nearCommons = 0;
    const byType = ZTYPES.map(() => 0);
    const S = D.specials;
    for (const z of this.zombies.values()) {
      if (z.dormant) continue;
      byType[z.type]++;
      if (z.hold) holders++;
      if (isBoss(z.type) || z.type === ZT.WEEPER) continue;
      if (!isCommon(z.type)) {
        specials++;
        continue;
      }
      commons++;
      if (this.flow[this.nodeOf(z)] <= D.fadeNear) nearCommons++;
    }
    const cap =
      this.bigHold || this.escape
        ? BIG_HOLD.cap[Math.min(Math.max(n, 1), 4) - 1]
        : Math.min(46, 20 + 6 * n);

    this.decayIntensity(dt);
    if (this.holdout < 0) this.updatePhase(dt, nearCommons);

    // Holding specials attack together: slots full, waited long enough (in any phase), or a crescendo began.
    const slots = this.specialSlots(n);
    if (!holders) this.ambushUntil = Infinity;
    // In a holdout only its special pushes hold (startHoldout released the rest), on their own clock.
    else if ((specials >= slots && this.holdout < 0) || this.time >= this.ambushUntil) {
      this.releaseAmbush(
        this.holdout >= 0 ? 'holdout push' : specials >= slots ? 'slots full' : 'timeout',
      );
      holders = 0;
    }

    // ---- Deliberate events: bypass the pacing phases. One Brute at a time: a scripted one waits for a
    // roaming one to die; the roaming one also waits out holdouts and safe rooms.
    let brute = byType[ZT.BRUTE] > 0;
    if (this.pendingBrute && !brute && this.spawnBrute()) {
      this.pendingBrute = false;
      brute = true;
    }
    if (
      !sbx &&
      this.bossAt >= 0 &&
      this.routeBest >= this.bossAt &&
      !brute &&
      this.holdout < 0 &&
      !allSafe &&
      this.spawnBrute()
    ) {
      if (DIRECTOR_DEBUG)
        console.log(
          `[director ${this.code}] t=${this.time.toFixed(1)} roaming Brute at route ${this.routeBest} (rolled ${this.bossAt})`,
        );
      this.bossAt = -1;
      brute = true;
    }
    // A step's signature boss (Step.boss): once, as soon as it fits, unless one of its kind is already up (a restart).
    if (this.pendingBoss && (byType[this.pendingBoss.type] > 0 || this.spawnStepBoss()))
      this.pendingBoss = null;
    const sig = byType.some((k, type) => k > 0 && isSignature(type));
    if (
      !sbx &&
      this.weeperAt >= 0 &&
      this.routeBest >= this.weeperAt &&
      this.holdout < 0 &&
      !allSafe &&
      this.spawnWeeper()
    )
      this.weeperAt = -1;

    // Drain queued hordes a walker at a time (oldest wave first), each from its wave's source.
    // Waves already queued are committed, so they keep draining in FADE/RELAX too.
    const wave = this.waves[0];
    if (wave) {
      t.hordeTick -= dt;
      if (t.hordeTick <= 0) {
        t.hordeTick = this.bigHold ? BIG_HOLD.drain : 0.22;
        if (commons < cap && this.spawnWaveMember(wave)) wave.left--;
        if (wave.left <= 0) this.waves.shift();
      }
    }
    if (sbx) return;

    if (this.holdout >= 0) {
      if (this.hs.big) this.hs.stat.peak = Math.max(this.hs.stat.peak, commons);
      this.updateHoldout(dt, cap - (this.hs.big ? 0 : 4) - commons, specials, brute);
      return;
    }
    // The escape after a Big Hold On: a steady trickle from every lane until everyone is aboard.
    const esc = this.escape;
    if (esc && esc.step === this.step) {
      if ((esc.t -= dt) <= 0 && commons < cap) {
        esc.t = BIG_HOLD.escapeEvery;
        this.spawnAt(this.commonType(), 6, 18);
      }
      return;
    }
    // Safe rooms are a breather: no new pressure while the whole team is inside one.
    if (allSafe) return;
    // Nap Pavilion (`quiet` step) holds ambient/special pressure while calm.
    if (this.quests.quietCalm()) return;

    // ---- Paced pressure: ambient and specials in BUILD_UP/SUSTAIN, timed mobs in BUILD_UP only.
    const ph = this.phase;
    if (ph !== Phase.BUILD_UP && ph !== Phase.SUSTAIN) return;

    // Wanderers (placeWanderers above) are placed in every phase: each region is stocked once per
    // attempt, so a RELAX spent shooting only wakes what is already there and then goes quiet.
    t.ambient -= dt;
    if (t.ambient <= 0) {
      const A = D.ambient,
        f = this.ambientScale();
      t.ambient = Math.max(A.minEvery, (roll(A.every) - A.perPlayer * n) / (f * this.diff.ambient));
      const room = Math.round((A.target[0] + A.target[1] * n) * f * this.diff.ambient) - commons;
      if (room > 0) this.spawnAmbient(room);
    }
    // Fill a free slot with a holding special (one at a time); re-check soon if every type is cooling down.
    t.special -= dt;
    if (t.special <= 0) {
      const type = specials < slots ? this.pickSpecial(byType, false) : -1;
      // Alarm clocks lurk a bit further out so they have room to keep their distance.
      const zb =
        type < 0
          ? null
          : type === ZT.ALARM
            ? this.spawnSpecial(type, 12, 24, false)
            : this.spawnSpecial(type, 9, 20, true);
      if (zb && type === ZT.ALARM) this.alarmAt = this.time + 75;
      if (zb?.hold && !holders) this.ambushUntil = this.time + S.maxWait;
      t.special = zb ? roll(S.fill) * this.diff.spCd : 1.5;
    }
    // A Brute or boss fight is the peak: no timed mobs or camping hordes on top of it.
    if (ph !== Phase.BUILD_UP || brute || sig) return;

    // Mob timer: runs faster while the team pushes on, slower while it holds still.
    const moving = this.time - this.advancedAt < D.advanceWindow;
    t.horde -= dt * (moving ? D.mobMove : D.mobStill);
    if (t.horde <= 0) {
      t.horde = roll(D.mobEvery) * this.diff.mobEvery;
      this.horde(1, this.mobRamp());
    }
    // Anti-camping: too long without progress brings a horde from behind, pushing them on.
    if (!moving) this.campT += dt;
    if (this.campT >= D.camp * this.diff.mobEvery) {
      this.campT = 0;
      t.horde = Math.max(t.horde, roll(D.mobEvery) * this.diff.mobEvery);
      if (DIRECTOR_DEBUG)
        console.log(`[director ${this.code}] t=${this.time.toFixed(1)} camping: horde from behind`);
      this.horde(-1, this.mobRamp());
    }
  }

  /** A director horde's size factor: MOB_RAMP.from right after the last horde, full MOB_RAMP.secs later. */
  private mobRamp(): number {
    const R = MOB_RAMP;
    return R.from + (1 - R.from) * Math.min(1, (this.time - this.lastMobAt) / R.secs);
  }

  /**
   * A set piece brought its own wave (a trap, a burst room): it counts as the next timed horde, so the mob timer is
   * pushed back as after an anti-camping horde and the next director horde starts small (MOB_RAMP).
   */
  private setPieceWave(): void {
    this.t.horde = Math.max(this.t.horde, roll(DIRECTOR.mobEvery) * this.diff.mobEvery);
    this.lastMobAt = this.time;
  }
  burstWave(): void {
    this.setPieceWave();
  }

  /** Ambient trickle factor (rate and target) for the current phase and team intensity (DIRECTOR.ambient). */
  private ambientScale(): number {
    const A = DIRECTOR.ambient;
    if (this.phase === Phase.SUSTAIN) return A.sustain;
    if (this.phase !== Phase.BUILD_UP) return 0;
    const ramp = A.rampFrom + (1 - A.rampFrom) * Math.min(1, this.phaseT / A.rampTime);
    return ramp * (1 - A.ease * Math.min(1, this.teamIntensity() / DIRECTOR.peak));
  }

  /** One ambient walker, or (clumpChance) a small clump from one hidden spot; at most `room` of them. */
  private spawnAmbient(room: number): void {
    const A = DIRECTOR.ambient;
    const k =
      room > 1 && Math.random() < A.clumpChance ? Math.min(room, Math.round(roll(A.clump))) : 1;
    if (k === 1) {
      this.spawnAt(this.commonType(), 10, 22);
      return;
    }
    const src = this.pickSpawnCell(10, 22, 0.85);
    if (src < 0) return;
    const players = this.standing();
    for (let i = 0; i < k; i++) {
      const c = i ? this.clusterCell(src, players) : src;
      if (c < 0) continue;
      const p = this.cellPos(c);
      this.spawnZombie(this.commonType(), p.x + rand(-0.5, 0.5), p.y, p.z + rand(-0.5, 0.5));
    }
  }

  /**
   * Weighted pick of the next special, respecting per-type caps for the team size and (outside
   * holdouts) respawn cooldowns (-1 = none). While someone is down (the team is struggling) no
   * Chargers or Alarm Clocks join in.
   */
  /** Most of special `type` alive at once with `n` survivors (pickSpecial's table; burst rooms obey it too). */
  private specialCap(type: number, n: number): number {
    const big = n >= 3 ? 1 : 0;
    switch (type) {
      case ZT.LEAPER:
      case ZT.DROOLER:
        return 1 + big;
      case ZT.CHARGER:
        return 1 + (n >= 4 ? 1 : 0);
      default:
        return 1;
    }
  }
  private pickSpecial(byType: number[], holdout: boolean): number {
    const n = this.players.size;
    const struggling = [...this.players.values()].some((p) => p.st !== PSTATE.ALIVE);
    const cap = (t: number) => this.specialCap(t, n);
    // [type, weight, cap]
    const table: [number, number, number][] = [
      [ZT.LEAPER, 3, cap(ZT.LEAPER)],
      [ZT.PUFFER, holdout ? 1.5 : 2.5, cap(ZT.PUFFER)],
      [ZT.CHARGER, struggling ? 0 : 2, cap(ZT.CHARGER)],
      [ZT.DROOLER, holdout ? 2.5 : 2, cap(ZT.DROOLER)],
      [
        ZT.ALARM,
        holdout || struggling || this.time < ALARM.minChapterTime || this.time < this.alarmAt
          ? 0
          : 1.3,
        cap(ZT.ALARM),
      ],
      // Grabbers need a teammate to break them: none while someone is already down, and never two holds on a solo player.
      [ZT.SNATCHER, struggling ? 0 : 2, cap(ZT.SNATCHER)],
      [ZT.PIGGYBACK, struggling ? 0 : 2, cap(ZT.PIGGYBACK)],
      [ZT.TOOTH_FAIRY, holdout ? 0 : 1.5, cap(ZT.TOOTH_FAIRY)],
    ];
    let sum = 0;
    const pos = this.pos;
    // Outside holdouts a type is off until its respawn cooldown (from its last death) runs out; none before the campaign introduces it.
    for (const e of table) {
      if (
        !introduced(e[0], pos, this.ch) ||
        byType[e[0]] >= e[2] ||
        (!holdout && this.time < this.spReady[e[0]])
      )
        e[1] = 0;
      sum += e[1];
    }
    if (sum <= 0) return -1;
    let r = Math.random() * sum;
    for (const [type, w] of table) {
      r -= w;
      if (r < 0 && w > 0) return type;
    }
    return -1;
  }

  private recomputeFlow(): void {
    const src: number[] = [];
    let targets = this.standing();
    if (!targets.length) targets = [...this.players.values()].filter((p) => p.st === PSTATE.DOWN);
    const ids = this.flowSrc;
    ids.length = 0;
    for (const p of targets)
      if (!this.L.blocked(p.node, this.doors)) {
        src.push(p.node);
        ids.push(p.id);
      }
    if (this.flowOwner.length !== this.flow.length)
      this.flowOwner = new Int8Array(this.flow.length);
    this.L.distanceField(src, this.doors, this.flow, this.flowOwner);
    this.flowNodes = src;
  }

  /**
   * Pick (or keep) the horde's focus (FOCUS) and rebuild the field toward them. Solo, the flow field
   * already leads to the only survivor, so there is no focus.
   */
  private recomputeFocus(): void {
    let stand = this.standing();
    this.focusNode = -1;
    if (stand.length < 2) {
      this.focus = 0;
      return;
    }
    // Someone hanging back in a safe room doesn't draw the horde while a teammate is out in it.
    const out = stand.filter((p) => this.L.floorAt(p.x, p.y, p.z) !== F.SAFE);
    if (out.length) stand = out;
    const F2 = FOCUS.near * FOCUS.near;
    const score = (p: Player): number => {
      let k = 0;
      for (const z of this.zombies.values()) {
        if (z.dormant || z.hp <= 0 || !isCommon(z.type)) continue;
        const dx = z.x - p.x,
          dz = z.z - p.z;
        if (dx * dx + dz * dz < F2 && Math.abs(z.y - p.gy) < STOREY) k++;
      }
      return k;
    };
    const cur = this.players.get(this.focus);
    const ok =
      !!cur &&
      cur.st === PSTATE.ALIVE &&
      stand.includes(cur) &&
      !this.L.blocked(cur.node, this.doors);
    if (this.focusField.length !== this.flow.length)
      this.focusField = new Int16Array(this.flow.length);
    if (ok && this.time - this.focusAt < FOCUS.reconsider) {
      this.L.distanceField([cur.node], this.doors, this.focusField);
      this.focusNode = cur.node;
      return;
    }
    let best: Player | null = null,
      bs = -1;
    for (const p of stand) {
      if (this.L.blocked(p.node, this.doors)) continue;
      // The weakest wins a tie (a fraction never outweighs a whole common).
      const v = score(p) + (1 - p.hp / PLAYER.hp) * 0.9;
      if (v > bs) {
        bs = v;
        best = p;
      }
    }
    // A held focus only hands over to someone clearly busier.
    if (ok && best && best !== cur && bs < score(cur) + FOCUS.margin) best = cur;
    if (!best) {
      this.focus = 0;
      return;
    }
    if (best.id !== this.focus) {
      this.focus = best.id;
      if (DIRECTOR_DEBUG)
        console.log(
          `[director ${this.code}] t=${this.time.toFixed(1)} horde focus -> ${best.name}`,
        );
    }
    this.focusAt = this.time;
    this.L.distanceField([best.node], this.doors, this.focusField);
    this.focusNode = best.node;
  }

  /**
   * Weighted search over the walk graph from `src` into `out` (INF = unreachable): the moves a zombie
   * makes (Level.neighbors8: stairs, ladders, open doors, no cutting wall corners), in half tiles:
   * a straight step 2, a diagonal 3, plus extra[m] for stepping onto m (at most WS_EXTRA_MAX). Dial's bucket
   * queue, so it costs about as much as the BFS. Values are not path-tile counts: movement only.
   * `need` (with `needN` nodes marked): stop CROWD.margin half tiles past the last of them; nodes
   * beyond are left INF (or an upper bound that still leads downhill).
   */
  private wsearch(
    src: number[],
    extra: Uint8Array,
    out: Int16Array,
    need?: Uint8Array,
    needN = 0,
  ): void {
    const L = this.L,
      N = L.N,
      go = this.doors,
      q = this.wq,
      adj = L.adj,
      solid = L.def.solid,
      door = L.def.doorCell;
    // Level.blocked and Level.neighbors8, inlined: this runs over every reachable node a few times a second.
    const blk = (m: number): boolean => solid[m] === 1 || (door[m] >= 0 && !(go & (1 << door[m])));
    out.fill(INF);
    for (const b of q) b.length = 0;
    let left = 0;
    for (const s of src)
      if (s >= 0 && s < N && out[s] !== 0 && !L.blocked(s, go)) {
        out[s] = 0;
        q[0].push(s);
        left++;
      }
    let stop = INF - 1;
    const M = WS_RING - 1;
    for (let d = 0; left > 0 && d <= stop; d++) {
      // Every step costs 2..WS_RING - 1 (extra costs are clamped to WS_EXTRA_MAX where they are written),
      // so nothing lands back in this bucket or wraps onto it.
      const b = q[d & M];
      for (let i = 0; i < b.length; i++) {
        const c = b[i];
        left--;
        if (out[c] !== d) continue;
        if (need && need[c] && --needN === 0) stop = Math.min(stop, d + CROWD.margin);
        const c4 = c * 4;
        for (let k = 0; k < 4; k++) {
          const m = adj[c4 + k];
          if (m < 0 || blk(m)) continue;
          const nd = d + 2 + extra[m];
          if (nd < out[m]) {
            out[m] = nd;
            q[nd & M].push(m);
            left++;
          }
        }
        // Diagonals where both orthogonal steps are open and lead to the same node.
        for (let a = 0; a < 2; a++) {
          const ma = adj[c4 + a];
          if (ma < 0 || blk(ma)) continue;
          for (let bb = 2; bb < 4; bb++) {
            const mb = adj[c4 + bb];
            if (mb < 0 || blk(mb)) continue;
            const m = adj[ma * 4 + bb];
            if (m < 0 || m !== adj[mb * 4 + a] || blk(m)) continue;
            const nd = d + 3 + extra[m];
            if (nd < out[m]) {
              out[m] = nd;
              q[nd & M].push(m);
              left++;
            }
          }
        }
      }
      b.length = 0;
    }
  }

  /**
   * Smooth the head count per node (CROWD) and rebuild the commons' crowd-aware walk fields from the
   * same sources as `flow` and the focus field. Skipped while no common walks.
   */
  private recomputeCrowd(): void {
    const N = this.L.N;
    if (this.dens.length !== N) {
      this.dens = new Float32Array(N);
      this.crowdCost = new Uint8Array(N);
      this.inDens = new Uint8Array(N);
      this.densList.length = 0;
      this.crowdFlow = new Int16Array(N);
      this.crowdFocus = new Int16Array(N);
      this.need = new Uint8Array(N);
      this.needList.length = 0;
    }
    const dens = this.dens,
      cost = this.crowdCost,
      inD = this.inDens,
      list = this.densList;
    const a = 1 - Math.exp(-0.25 / CROWD.smooth);
    let k = 0;
    for (const n of list) {
      const v = dens[n] * (1 - a);
      if (v < 0.02) {
        dens[n] = 0;
        cost[n] = 0;
        inD[n] = 0;
      } else {
        dens[n] = v;
        list[k++] = n;
      }
    }
    list.length = k;
    let commons = 0;
    const need = this.need,
      needList = this.needList;
    for (const n of needList) need[n] = 0;
    needList.length = 0;
    for (const z of this.zombies.values()) {
      if (z.hp <= 0) continue;
      const n = this.nodeOf(z);
      if (n < 0 || n >= N) continue;
      if (isCommon(z.type) && !z.dormant) {
        commons++;
        if (!need[n]) {
          need[n] = 1;
          needList.push(n);
        }
      }
      // A jam is bodies standing or shuffling, not a stream walking freely: one counts by how slowly it moves.
      const v = z.wt >= this.tickN - 1 ? Math.hypot(z.wvx, z.wvz) / Math.max(0.1, z.speed) : 0;
      const w = 1 - Math.min(1, v / CROWD.free);
      if (w <= 0) continue;
      if (!inD[n]) {
        inD[n] = 1;
        list.push(n);
      }
      dens[n] += a * w;
    }
    for (const n of list)
      cost[n] = Math.min(CROWD.cap, WS_EXTRA_MAX, Math.round(dens[n] * CROWD.per));
    this.crowdOk = commons > 0 && this.flowNodes.length > 0;
    if (!this.crowdOk) return;
    // With a focus nearly every common walks the focus field; the few by another survivor keep the plain flow.
    // Only as far out as the commons are (plus a margin): a common beyond it walks the plain field (walkField).
    if (this.focus && this.focusNode >= 0) {
      this.wsearch([this.focusNode], cost, this.crowdFocus, need, needList.length);
      this.crowdFocusOn = true;
    } else {
      this.wsearch(this.flowNodes, cost, this.crowdFlow, need, needList.length);
      this.crowdFocusOn = false;
    }
  }

  /**
   * The field `z` (on node zn) walks on when its target's field is `field`: crowd-aware for commons
   * (CROWD), round cover for the Puffer (COVER); the plain one where that doesn't reach zn.
   */
  private walkField(z: Zombie, zn: number, field: Int16Array): Int16Array {
    let f = field;
    if (isCommon(z.type)) {
      if (!this.crowdOk) return field;
      if (field === this.flow && !this.crowdFocusOn) f = this.crowdFlow;
      else if (field === this.focusField && this.crowdFocusOn && this.focus) f = this.crowdFocus;
    } else if (z.type === ZT.PUFFER) f = this.coverField(field) ?? field;
    return f[zn] < INF ? f : field;
  }

  /**
   * What standing survivors can see (COVER): the last finished sight map, or null while there is none
   * yet (callers fall back to the plain fields). Nodes within spotR of one with eye-to-eye sight are 1
   * (2 inside spotClose). Asking keeps stepVisibility tracing it.
   */
  private visibility(): Uint8Array | null {
    this.visWant = this.time;
    return this.visOk && this.visMap.length === this.L.N ? this.visMap : null;
  }

  /**
   * Trace a slice of the sight map (COVER) while something asked for it in the last second. A pass
   * starts at most every COVER.every s from the survivors standing then (one of a huddle), covers the
   * storeys within one of each one's, and takes at least COVER.rays sight rays a tick (more when the
   * last pass needed them to finish in about COVER.every s). Skipped on a heavy tick. A finished pass
   * replaces `visMap` and the seen-node step costs.
   */
  private stepVisibility(): void {
    if (this.time - this.visWant > 1 || this.heavyTick === this.tickN) return;
    const L = this.L,
      N = L.N,
      S = DIRECTOR.specials;
    if (this.visMap.length !== N || this.visNext.length !== N) {
      this.visMap = new Uint8Array(N);
      this.visNext = new Uint8Array(N);
      this.stealthCost = new Uint8Array(N);
      this.pufferCost = new Uint8Array(N);
      this.mark = new Uint8Array(N);
      this.visList.length = 0;
      this.visNextList.length = 0;
      this.visRun = false;
      this.visOk = false;
    }
    const src = this.visSrc;
    if (!this.visRun) {
      if (this.visOk && this.time - this.visAt < COVER.every) return;
      this.visAt = this.time;
      this.visRun = true;
      this.visRays = 0;
      this.visI = 0;
      this.visK = 0;
      src.length = 0;
      for (const p of this.players.values()) {
        if (p.st !== PSTATE.ALIVE) continue;
        // A survivor right by one already listed sees about the same: a huddled team costs one trace.
        let dup = false;
        for (let i = 0; i < src.length; i += 4)
          if (
            Math.abs(src[i] - p.x) < COVER.same &&
            Math.abs(src[i + 2] - p.z) < COVER.same &&
            Math.abs(src[i + 1] - p.gy) < 1
          ) {
            dup = true;
            break;
          }
        if (!dup) src.push(p.x, p.gy, p.z, L.storeyOf(p.gy));
      }
    }
    const vm = this.visNext,
      list = this.visNextList,
      go = this.doors;
    const R = Math.ceil(S.spotR / TILE),
      R2 = S.spotR * S.spotR,
      C2 = S.spotClose * S.spotClose,
      D = 2 * R + 1,
      DD = D * D;
    // Heavy ticks (about a third) trace nothing, so the rest share a pass's rays.
    const per = Math.max(1, Math.round(COVER.every * TICK_HZ * 0.6));
    let budget = Math.max(COVER.rays, Math.ceil(this.visEst / per)),
      i = this.visI,
      k = this.visK;
    while (i < src.length) {
      const sx = src[i],
        sy = src[i + 1],
        sz = src[i + 2],
        slv = src[i + 3],
        px = cellOf(sx),
        pz = cellOf(sz);
      const lv0 = Math.max(0, slv - 1),
        nk = (Math.min(L.levels - 1, slv + 1) - lv0 + 1) * DD;
      for (; k < nk && budget > 0; k++) {
        const rem = k % DD,
          tz = pz - R + ((rem / D) | 0),
          tx = px - R + (rem % D);
        if (tx < 0 || tz < 0 || tx >= L.W || tz >= L.H) continue;
        const n = L.node(tx, tz, lv0 + ((k / DD) | 0));
        if (vm[n] === 2 || L.blocked(n, go)) continue;
        const x = (tx + 0.5) * TILE,
          z = (tz + 0.5) * TILE,
          y = L.heightAt(n, x, z);
        const d2 = (x - sx) ** 2 + (z - sz) ** 2 + (y - sy) ** 2;
        if (d2 > R2) continue;
        const v = d2 < C2 ? 2 : 1;
        if (vm[n] >= v) continue;
        budget--;
        this.visRays++;
        if (!this.sight(sx, sy, sz, x, y, z)) continue;
        if (!vm[n]) list.push(n);
        vm[n] = v;
      }
      if (k < nk) break;
      i += 4;
      k = 0;
    }
    this.visI = i;
    this.visK = k;
    if (i < src.length) return;
    // Done: swap it in, clear the old map for the next pass, and rebuild the step costs.
    const old = this.visMap,
      oldList = this.visList,
      sc = this.stealthCost,
      pc = this.pufferCost;
    for (const n of oldList) {
      old[n] = 0;
      sc[n] = 0;
      pc[n] = 0;
    }
    oldList.length = 0;
    this.visMap = vm;
    this.visList = list;
    this.visNext = old;
    this.visNextList = oldList;
    const seen = Math.min(WS_EXTRA_MAX, COVER.seen),
      close = Math.min(WS_EXTRA_MAX, COVER.close),
      puff = Math.min(WS_EXTRA_MAX, COVER.puffer);
    for (const n of list) {
      sc[n] = vm[n] === 2 ? close : seen;
      pc[n] = puff;
    }
    this.visEst = this.visRays;
    this.visRun = false;
    this.visOk = true;
  }

  /** A cover field (stealthField, coverField) may be searched this tick: not a heavy one, and none searched yet. */
  private coverFree(): boolean {
    return this.heavyTick !== this.tickN && this.coverTick !== this.tickN;
  }

  /** Mark the nodes of the live holders (or Puffers) in `wNeed` for a bounded wsearch; returns how many. */
  private coverNeed(puffer: boolean): number {
    const N = this.L.N;
    if (this.wNeed.length !== N) {
      this.wNeed = new Uint8Array(N);
      this.wNeedList.length = 0;
    }
    const need = this.wNeed,
      list = this.wNeedList;
    for (const n of list) need[n] = 0;
    list.length = 0;
    for (const z of this.zombies.values()) {
      if (z.hp <= 0 || z.dormant || (puffer ? z.type !== ZT.PUFFER : !z.hold)) continue;
      const n = this.nodeOf(z);
      if (n >= 0 && n < N && !need[n]) {
        need[n] = 1;
        list.push(n);
      }
    }
    return list.length;
  }

  /**
   * Holders' field toward hidden spots (COVER) for target field `field`: goals are unseen nodes
   * holdNear..holdFar path tiles out on it, seen nodes cost more to cross; searched only as far as the
   * holders stand. Rebuilt at most every COVER.every s, only when asked, and not on a heavy tick or one
   * that already searched a cover field (the old one serves meanwhile). Null when there is no hidden
   * spot or no sight map yet.
   */
  private stealthField(field: Int16Array): Int16Array | null {
    const N = this.L.N,
      vm = this.visibility();
    if (!vm) return null;
    let e = this.stealth.get(field);
    if (e && e.f.length === N && (this.time - e.at < COVER.every || !this.coverFree()))
      return e.ok ? e.f : null;
    if (!this.coverFree()) return null;
    if (!e || e.f.length !== N) {
      e = { at: 0, f: new Int16Array(N), ok: false };
      this.stealth.set(field, e);
    }
    e.at = this.time;
    this.coverTick = this.tickN;
    const L = this.L,
      mk = this.mark,
      go = this.doors,
      S = DIRECTOR.specials,
      goals: number[] = [];
    // Nodes within holdFar path tiles lie within holdFar tiles of a survivor (the field's sources).
    for (const p of this.players.values()) {
      if (p.st === PSTATE.DEAD) continue;
      const px = cellOf(p.x),
        pz = cellOf(p.z),
        R = S.holdFar;
      for (let lv = 0; lv < L.levels; lv++) {
        for (let tz = Math.max(0, pz - R); tz <= Math.min(L.H - 1, pz + R); tz++) {
          for (let tx = Math.max(0, px - R); tx <= Math.min(L.W - 1, px + R); tx++) {
            const n = L.node(tx, tz, lv),
              v = field[n];
            if (mk[n] || v < S.holdNear || v > S.holdFar || vm[n] || L.blocked(n, go)) continue;
            mk[n] = 1;
            goals.push(n);
          }
        }
      }
    }
    for (const n of goals) mk[n] = 0;
    e.ok = goals.length > 0;
    if (e.ok) {
      const k = this.coverNeed(false);
      this.wsearch(goals, this.stealthCost, e.f, k ? this.wNeed : undefined, k);
    }
    return e.ok ? e.f : null;
  }

  /**
   * The Puffer's field (COVER) toward the sources of `field` (survivor nodes), seen nodes costing more,
   * searched only as far as the Puffers stand; rebuilt as stealthField is. Null if none (or no sight map yet).
   */
  private coverField(field: Int16Array): Int16Array | null {
    const N = this.L.N;
    if (!this.visibility()) return null;
    let e = this.covered.get(field);
    if (e && e.f.length === N && (this.time - e.at < COVER.every || !this.coverFree()))
      return e.ok ? e.f : null;
    if (!this.coverFree()) return null;
    if (!e || e.f.length !== N) {
      e = { at: 0, f: new Int16Array(N), ok: false };
      this.covered.set(field, e);
    }
    e.at = this.time;
    this.coverTick = this.tickN;
    const src: number[] = [];
    for (const p of this.players.values())
      if (p.st !== PSTATE.DEAD && p.node >= 0 && p.node < N && field[p.node] === 0)
        src.push(p.node);
    e.ok = src.length > 0;
    if (e.ok) {
      const k = this.coverNeed(true);
      this.wsearch(src, this.pufferCost, e.f, k ? this.wNeed : undefined, k);
    }
    return e.ok ? e.f : null;
  }

  /** Bodies that hold their position during crowd separation, including a common mid-climb. */
  private anchored(z: Zombie): boolean {
    return (
      !!z.climb ||
      isBoss(z.type) ||
      z.sit ||
      z.st === ZSTATE.PIN ||
      z.st === ZSTATE.BUBBLE ||
      (z.type === ZT.CHARGER && z.st === ZSTATE.CHARGE)
    );
  }

  /**
   * A door opened or closed: drop what was built with the old doors, so nothing walks into a closed
   * one or keeps walking round an open one. The BFS and crowd fields rebuild now, look-ahead points
   * and spot fields on the next walk, the cover fields on the next ask, and the sight map starts over
   * (the last one serves meanwhile).
   */
  private doorsChanged(): void {
    const first = this.doorsSeen < 0;
    this.doorsSeen = this.doors;
    if (first) return;
    this.t.flow = 0;
    this.crowdOk = false;
    this.stealth.clear();
    this.covered.clear();
    this.visRun = false;
    this.visAt = -Infinity;
    for (const z of this.zombies.values()) {
      z.gn = -1;
      z.posT = 0;
      z.sk = -9;
    }
  }

  private updateZombies(dt: number): void {
    const players = [...this.players.values()].filter((p) => p.st !== PSTATE.DEAD);
    const zs = [...this.zombies.values()];
    const go = this.doors,
      L = this.L;
    const loner = this.lonerP();
    this.trackPlayers(players, dt);
    this.checkPins();
    const ladders = this.onLadder;
    ladders.clear();
    this.climbCells.clear();
    for (const z of zs) {
      if (z.hp <= 0 || z.dormant) continue;
      if (z.climb) {
        for (const n of z.climb.link.cells) this.climbCells.add(n);
      } else if (L.levels > 1) {
        const n = this.nodeOf(z);
        if (L.isLadder(n)) ladders.set(n, (ladders.get(n) ?? 0) + 1);
      }
    }

    const c = this.zc;
    c.dt = dt;
    c.go = go;
    c.players = players;
    c.zs = zs;
    this.buildHash(zs);
    for (const z of zs) {
      if (z.hp <= 0) continue;
      // Testing Room AI freeze: no AI, but a boss may finish what can't wait (BossDef.frozen: a pending split).
      if (this.sandbox?.frozen(z)) {
        if (this.zombies.has(z.id)) modDef(z.type)?.frozen?.(z, this);
        continue;
      }
      this.updateZombie(z, c, loner);
    }
    this.buildHash(zs);
    this.separate(zs, go);

    // Cull stragglers that are hopelessly far behind so the director can reuse them.
    if (this.tickN % DIRECTOR.cull.every === 0) this.cullStragglers(zs);
  }

  /** One live zombie's tick: pick a target, run the pre-emptive states, then its state handler or decide + move. */
  private updateZombie(z: Zombie, c: ZCtx, loner: Player | null): void {
    const { dt, go } = c,
      L = this.L;
    const T = ZTYPES[z.type],
      zn = this.nodeOf(z);
    // A signature boss or a module-driven special: its module (server/bosses, server/specials) runs it, bar the stun slide every zombie gets.
    const B = modDef(z.type);
    if (B) {
      if (z.st === ZSTATE.BUBBLE) {
        z.bubble = (z.bubble ?? 0) - dt;
        if (z.bubble <= 0) {
          z.bubble = 0;
          z.st = ZSTATE.RUN;
          z.slowUntil = Math.max(z.slowUntil ?? 0, this.time + 2.0);
          if (!isCommon(z.type)) z.bubbleGrace = this.time + BUBBLE.grace;
        }
        return;
      }
      if (z.stun > 0) {
        z.stun -= dt;
        if (
          !isBoss(z.type) &&
          (z.wetPush ?? 0) > this.time &&
          this.checkWetDrown(z, z.vx * dt, z.vz * dt)
        )
          return;
        L.moveSlide(z, z.vx * dt, z.vz * dt, T.radius, go);
        z.vx *= 0.86;
        z.vz *= 0.86;
        z.st = ZSTATE.STAGGER;
        return;
      }
      if (z.st === ZSTATE.STAGGER) z.st = ZSTATE.RUN;
      c.z = z;
      c.T = T;
      c.zn = zn;
      B.tick(z, this, dt);
      return;
    }
    // Feet over cover aren't on a walkable node until the landing. Finish the crossing
    // (or fall back from a shove) before asking the ordinary walk field for another step.
    if (z.climb) {
      tickClimb(z, dt);
      return;
    }
    const pk = this.pickTarget(z, zn, T, c.players, loner);
    let tgt = pk.tgt,
      d = pk.d,
      field = pk.field;

    if (z.type === ZT.WEEPER) {
      if (z.stun > 0) z.stun = 0; // nothing staggers her
      if (this.weeperTick(z, dt)) return;
      // Awake: only her victim matters.
      const v = this.players.get(z.target);
      if (v) {
        tgt = v;
        d = Math.hypot(v.x - z.x, v.z - z.z, v.gy - z.y);
        if (this.weeperField.length === this.flow.length) field = this.weeperField;
      }
    }
    if (z.dormant) {
      if (tgt && (d < 5 || (d < 15 && this.sight(z.x, z.y, z.z, tgt.x, tgt.gy, tgt.z)))) {
        this.wakeSleeper(z, tgt.x, tgt.z);
        this.alertNear(z.x, z.y, z.z, 7);
        this.spikeWake(z.x, z.y, z.z);
      } else {
        z.st = ZSTATE.IDLE;
        if (isCommon(z.type)) this.tickSleeper(z, zn, dt);
        return;
      }
    }
    if (z.st === ZSTATE.BUBBLE) {
      z.bubble = (z.bubble ?? 0) - dt;
      if (z.bubble <= 0) {
        z.bubble = 0;
        z.st = ZSTATE.RUN;
        z.slowUntil = Math.max(z.slowUntil ?? 0, this.time + 2.0);
        if (!isCommon(z.type)) z.bubbleGrace = this.time + BUBBLE.grace;
      }
      return;
    }
    if (z.stun > 0) {
      z.stun -= dt;
      if ((z.wetPush ?? 0) > this.time && this.checkWetDrown(z, z.vx * dt, z.vz * dt)) return;
      L.moveSlide(z, z.vx * dt, z.vz * dt, T.radius, go);
      z.vx *= 0.86;
      z.vz *= 0.86;
      z.st = ZSTATE.STAGGER;
      if (z.type === ZT.ALARM) z.sp = Math.max(z.sp, 6); // a shove cuts a ring short
      if (z.type === ZT.PUFFER) z.sp -= dt; // its shove grace (PUFFER.shoveGrace) runs from the shove
      z.posT = 0; // the spot it was heading for (POS) is looked for again once it recovers
      return;
    }
    if (z.st === ZSTATE.STAGGER) z.st = ZSTATE.RUN;
    if (this.followLure(z, zn, dt)) return;
    if (z.st === ZSTATE.ALERT) {
      z.t -= dt;
      if (z.t > 0) return;
      z.st = ZSTATE.RUN;
    }
    if (!tgt) {
      z.st = ZSTATE.IDLE;
      return;
    }

    // `level`: on the same floor (or the same flight of stairs) as the target, so melee, leaps,
    // charges and grabs can connect; `sees`: eye-to-eye sight (checked lazily, at most once a tick).
    c.z = z;
    c.T = T;
    c.zn = zn;
    c.tgt = tgt;
    c.d = d;
    c.field = field;
    c.hd = Math.hypot(tgt.x - z.x, tgt.z - z.z);
    c.level = Math.abs(tgt.gy - z.y) < REACH_DY;
    c.seen = -1;
    z.leapCd -= dt;
    // Busy (a swing, windup, charge, pin, ring or leap): it looks for a spot (POS) afresh once free.
    if (z.st !== ZSTATE.RUN && z.st !== ZSTATE.IDLE) z.posT = 0;

    switch (z.st) {
      case ZSTATE.ATTACK:
        this.tickAttack(c);
        return;
      case ZSTATE.WINDUP:
        this.tickWindup(c);
        return;
      case ZSTATE.CHARGE:
        this.tickCharge(c);
        return;
      case ZSTATE.PIN:
        this.tickPin(c);
        return;
      case ZSTATE.RING:
        this.tickRing(c);
        return;
      case ZSTATE.LEAP:
        this.tickLeap(c);
        return;
    }
    if (this.decide(c)) return;
    this.moveZombie(c);
  }

  /**
   * Who `z` goes for, and the field it paths on. Nearest standing player; fall back to a downed one.
   * Distances run floor to floor: someone on the roof above is a storey away, not on top of it.
   * Returns a shared scratch object (`this.pick`): read it before the next call.
   */
  private pickTarget(
    z: Zombie,
    zn: number,
    T: ZombieDef,
    players: Player[],
    loner: Player | null,
  ): Pick {
    if (this.sandbox) players = this.sandbox.targets(z, players); // Testing Room: no bench bots; a forced target
    let tgt: Player | null = null,
      d = Infinity,
      tgtDown: Player | null = null,
      dDown = Infinity;
    for (const p of players) {
      const pd = Math.hypot(p.x - z.x, p.z - z.z, p.gy - z.y);
      if (p.st === PSTATE.ALIVE) {
        if (pd < d) {
          d = pd;
          tgt = p;
        }
      } else if (pd < dDown) {
        dDown = pd;
        tgtDown = p;
      }
    }
    // The survivor the flow field leads to (nearest by walking), not one just through a wall, unless the
    // straight-line nearest is right here on its floor (PICK).
    if (tgt && this.flow[zn] < INF && !(d < PICK.near && Math.abs(tgt.gy - z.y) < REACH_DY)) {
      const own = this.players.get(this.flowSrc[this.flowOwner[zn]]);
      if (own && own !== tgt && own.st === PSTATE.ALIVE) {
        tgt = own;
        d = Math.hypot(own.x - z.x, own.z - z.z, own.gy - z.y);
      }
    }
    // Commons and the Brute go for the horde's focus (FOCUS), unless another survivor is right in their way.
    let field = this.flow;
    const fp = this.focus ? this.players.get(this.focus) : undefined;
    if (
      fp &&
      fp.st === PSTATE.ALIVE &&
      !z.dormant &&
      (isCommon(z.type) || isBoss(z.type)) &&
      this.focusField[zn] < INF
    ) {
      if (fp === tgt) field = this.focusField;
      else if (!tgt || d > FOCUS.block) {
        tgt = fp;
        d = Math.hypot(fp.x - z.x, fp.z - z.z, fp.gy - z.y);
        field = this.focusField;
      }
    }
    if (tgtDown && (!tgt || (dDown < T.range && d > T.range + 1))) {
      tgt = tgtDown;
      d = dDown;
      field = this.flow;
    }
    // Goo wave members go for the nearest marked survivor while the mark lasts (they path on markFlow).
    if (z.hunt > this.time && this.marks.size && this.markFlow[zn] < INF) {
      let mt: Player | null = null,
        md = Infinity;
      for (const p of players) {
        if (p.st !== PSTATE.ALIVE || !this.marks.has(p.id)) continue;
        const pd = Math.hypot(p.x - z.x, p.z - z.z, p.gy - z.y);
        if (pd < md) {
          md = pd;
          mt = p;
        }
      }
      if (mt) {
        tgt = mt;
        d = md;
        field = this.markFlow;
      }
    }
    // Specials single out a lone wolf within reach, unless someone else is right on top of them.
    if (
      loner &&
      AMBUSHER(z.type) &&
      tgt !== loner &&
      d > 4 &&
      this.lonerField[zn] <= DIRECTOR.specials.lonerReach
    ) {
      tgt = loner;
      d = Math.hypot(loner.x - z.x, loner.z - z.z, loner.gy - z.y);
      field = this.lonerField;
    } else if (tgt === loner && loner && AMBUSHER(z.type)) field = this.lonerField;
    // A grabber sent at the gunner keeps to them while they stay on the gun.
    if (z.gunner) {
      const gp = this.players.get(z.gunner);
      if (gp && gp.st === PSTATE.ALIVE && gp.mount >= 0) {
        if (gp !== tgt) {
          tgt = gp;
          d = Math.hypot(gp.x - z.x, gp.z - z.z, gp.gy - z.y);
          field = this.flow;
        }
      } else z.gunner = 0;
    }
    // Testing Room 'spawn ... target=WHO': that survivor wins over the focus, marks, loners and gunners above (the
    // Brute goes for the horde's focus otherwise), on a field toward them alone.
    const forced = this.sandbox?.forcedOf(z, players);
    if (forced) {
      tgt = forced;
      d = Math.hypot(forced.x - z.x, forced.z - z.z, forced.gy - z.y);
      field = this.fieldTo(forced);
    }
    const pk = this.pick;
    pk.tgt = tgt;
    pk.d = d;
    pk.field = field;
    return pk;
  }

  /** A rattling Rattle Bomb is all a common can think about. True if it took the tick. */
  private followLure(z: Zombie, zn: number, dt: number): boolean {
    if ((!this.lures.length && !this.ducks.length) || !isCommon(z.type)) return false;
    const lure = this.lureFor(zn);
    if (!lure) return false;
    const ld = Math.hypot(lure.x - z.x, lure.z - z.z, lure.y - z.y);
    z.hitDone = true;
    z.t = 0;
    if (ld < 1.4) {
      z.st = ZSTATE.ATTACK;
      z.ry = Math.atan2(-(lure.x - z.x), -(lure.z - z.z));
      return true;
    }
    // No stuck check on a lure walk, so no stuck rescue's second-best neighbour either.
    z.alt = false;
    const to =
      ld < 5 &&
      Math.abs(lure.y - z.y) < REACH_DY &&
      this.sight(z.x, z.y, z.z, lure.x, lure.y, lure.z)
        ? lure
        : this.pathStep(z, zn, lure.field, true);
    if (to) this.walkTo(z, to, 1.15, dt);
    else z.st = ZSTATE.IDLE;
    return true;
  }

  /** Turn `c.z` to face its target. */
  private faceTgt(c: ZCtx): void {
    const z = c.z,
      t = c.tgt;
    z.ry = Math.atan2(-(t.x - z.x), -(t.z - z.z));
  }
  /** Eye-to-eye sight from `c.z` to its target, memoised in `c.seen` (one test per zombie per tick at most). */
  private sees(c: ZCtx): boolean {
    if (c.seen < 0) {
      const z = c.z,
        t = c.tgt;
      c.seen = this.sight(z.x, z.y, z.z, t.x, t.gy, t.z) ? 1 : 0;
    }
    return c.seen === 1;
  }

  private tickAttack(c: ZCtx): void {
    const { z, T } = c;
    z.t -= c.dt;
    this.faceTgt(c);
    // A Charger's rush cooldown runs while it swats too (else one kept swatting never got its rush back).
    if (z.type === ZT.CHARGER) z.sp -= c.dt;
    if (!z.hitDone && z.t <= T.cd - 0.3) {
      z.hitDone = true;
      const victim = this.players.get(z.target);
      if (
        victim &&
        victim.st !== PSTATE.DEAD &&
        Math.hypot(victim.x - z.x, victim.z - z.z) < T.range + 0.6 &&
        Math.abs(victim.gy - z.y) < REACH_DY
      ) {
        const wasUp = victim.st === PSTATE.ALIVE;
        this.damagePlayer(victim, wasUp ? T.dmg : T.dmg * 1.5, z.x, z.z);
        if (z.type === ZT.BRUTE && wasUp) {
          const k = Math.hypot(victim.x - z.x, victim.z - z.z) || 1;
          this.events.push([
            'kb',
            victim.id,
            r2(((victim.x - z.x) / k) * 13),
            r2(((victim.z - z.z) / k) * 13),
          ]);
        }
      }
    }
    if (z.t <= 0) z.st = ZSTATE.RUN;
  }

  private tickWindup(c: ZCtx): void {
    const { z, tgt: target, d } = c;
    z.t -= c.dt;
    this.faceTgt(c);
    // A heaving Brute keeps its eye on its mark: it throws at where it last saw them.
    if (z.type === ZT.BRUTE && target.st === PSTATE.ALIVE && this.sees(c))
      this.heaves.set(z.id, { x: target.x, y: target.gy, z: target.z });
    if (z.t > 0) return;
    const k = c.hd || 1;
    z.lx = (target.x - z.x) / k;
    z.lz = (target.z - z.z) / k;
    if (z.type === ZT.CHARGER) {
      z.st = ZSTATE.CHARGE;
      z.t = CHARGER.maxTime;
    } else if (z.type === ZT.DROOLER) {
      z.st = ZSTATE.RUN;
      z.sp = DROOLER.cooldown * rand(0.85, 1.2);
      // Lob at where the survivor stands now (no lead), so stepping aside always works.
      if (this.sees(c)) {
        const flight = Math.max(0.6, Math.min(1.6, d / DROOLER.globSpeed));
        this.globs.push({ x1: target.x, y1: target.gy, z1: target.z, t: flight });
        this.events.push([
          'spit',
          z.id,
          r2(z.x),
          r2(z.z),
          r2(target.x),
          r2(target.z),
          r2(flight),
          r2(z.y),
          r2(target.gy),
        ]);
      }
    } else if (z.type === ZT.SNATCHER) {
      // The lasso lands only if they are still in reach and in sight when it is thrown.
      if (
        target.st === PSTATE.ALIVE &&
        !target.pinned &&
        !this.quests.riding(target) &&
        d < SNATCHER.maxRange * 1.15 &&
        c.level &&
        this.sees(c)
      ) {
        this.grab(z, target);
        z.sp = SNATCHER.cooldown;
      } else {
        z.st = ZSTATE.RUN;
        z.sp = 3;
      }
    } else if (z.type === ZT.BRUTE) {
      z.st = ZSTATE.RUN;
      this.throwDebris(c);
    } else {
      z.st = ZSTATE.LEAP;
      z.t = LEAPER.leapTime;
    }
  }

  private tickCharge(c: ZCtx): void {
    const { z, T, dt, go } = c;
    z.t -= dt;
    const bx = z.x,
      bz = z.z,
      step = CHARGER.speed * dt;
    this.L.moveSlide(z, z.lx * step, z.lz * step, T.radius, go);
    z.ry = Math.atan2(-z.lx, -z.lz);
    // Walkers in the way get bowled aside.
    for (const o of c.zs) {
      if (
        o === z ||
        o.hp <= 0 ||
        isBoss(o.type) ||
        o.type === ZT.CHARGER ||
        Math.abs(o.y - z.y) > REACH_DY
      )
        continue;
      const ox = o.x - z.x,
        oz = o.z - z.z,
        od = Math.hypot(ox, oz);
      if (od > T.radius + ZTYPES[o.type].radius + 0.3) continue;
      const side = ox * z.lz - oz * z.lx >= 0 ? 1 : -1; // which side of the charge line
      o.dormant = false;
      o.stun = 0.9;
      o.st = ZSTATE.STAGGER;
      o.vx = z.lz * side * 8 + z.lx * 4;
      o.vz = -z.lx * side * 8 + z.lz * 4;
    }
    let hit: Player | null = null;
    for (const p of c.players) {
      if (
        p.st !== PSTATE.ALIVE ||
        p.pinned ||
        Math.hypot(p.x - z.x, p.z - z.z) > T.radius + PLAYER.radius + 0.35 ||
        Math.abs(p.gy - z.y) > REACH_DY
      )
        continue;
      hit = p;
      if (!this.chargeHit(z, p)) {
        z.st = ZSTATE.RUN;
        z.stun = CHARGER.skidStun;
        z.vx = z.lx * 3;
        z.vz = z.lz * 3;
      }
      break;
    }
    if (hit) {
      z.sp = CHARGER.cooldown;
      this.bowl(z, hit, c.players);
      return;
    }
    const moved = (z.x - bx) * z.lx + (z.z - bz) * z.lz;
    if (moved < step * 0.5) {
      // Ran into a wall: dazed for a good while (the big punish window).
      z.st = ZSTATE.STAGGER;
      z.stun = CHARGER.wallStun;
      z.vx = -z.lx * 2;
      z.vz = -z.lz * 2;
      z.sp = CHARGER.cooldown;
      this.events.push(['slam', z.id, r2(z.x), r2(z.z), r2(z.y)]);
      this.traps.charge(z, T.radius);
    } else if (z.t <= 0) {
      z.st = ZSTATE.RUN;
      z.stun = CHARGER.skidStun;
      z.vx = z.lx * 5;
      z.vz = z.lz * 5;
      z.sp = CHARGER.cooldown;
    }
  }

  /**
   * A rush that hit `victim` bowls aside everyone else on that floor within CHARGER.bowlR m of its line (from where the
   * rush began, through where the victim ended up, a body further on): CHARGER.bowlDmg and a CHARGER.bowlKnock shove
   * away from the line. Huddling in a corridor is what this punishes.
   */
  private bowl(z: Zombie, victim: Player, players: Player[]): void {
    const ran = CHARGER.speed * Math.max(0, CHARGER.maxTime - z.t);
    const ax = z.x - z.lx * ran,
      az = z.z - z.lz * ran,
      bx = victim.x + z.lx,
      bz = victim.z + z.lz;
    debugShape(
      this,
      `bowl${z.id}`,
      DSHAPE.SEG,
      [ax, z.y + 0.1, az, bx, z.y + 0.1, bz],
      0xffa94d,
      1.5,
    );
    for (const q of players) {
      if (
        q === victim ||
        q.st !== PSTATE.ALIVE ||
        q.pinned ||
        Math.abs(q.gy - z.y) > REACH_DY ||
        distToSeg(ax, az, bx, bz, q.x, q.z) > CHARGER.bowlR
      )
        continue;
      this.damagePlayer(q, CHARGER.bowlDmg, z.x, z.z);
      this.bumpIntensity(q, DIRECTOR.charge * 0.5);
      if (q.st !== PSTATE.ALIVE) continue;
      // Away from the line (left of it is (-lz, lx)), and a little along the rush.
      const sd = sideOf(ax, az, bx, bz, q.x, q.z),
        sg = sd > 0 ? 1 : sd < 0 ? -1 : q.id & 1 ? 1 : -1;
      const kx = -z.lz * sg + z.lx * 0.4,
        kz = z.lx * sg + z.lz * 0.4,
        kl = Math.hypot(kx, kz);
      this.knockback(q, (kx / kl) * CHARGER.bowlKnock, (kz / kl) * CHARGER.bowlKnock);
    }
  }

  private tickPin(c: ZCtx): void {
    const { z, dt, go, players } = c,
      L = this.L;
    const victim = this.players.get(z.target);
    if (!victim || victim.pinned !== z.id || victim.st !== PSTATE.ALIVE) {
      z.st = ZSTATE.RUN;
      return;
    }
    z.pinT += dt;
    z.acc += dt;
    if (GRABBER(z.type)) {
      const helpers = this.pinHelpers(victim, players);
      let mate: Player | null = null,
        md = Infinity;
      for (const p of players) {
        if (p === victim || p.st !== PSTATE.ALIVE || p.pinned) continue;
        const pd = Math.hypot(p.x - victim.x, p.z - victim.z);
        if (pd < md) {
          md = pd;
          mate = p;
        }
      }
      const G = z.type === ZT.SNATCHER ? SNATCHER : PIGGY;
      let dmg: number = PIGGY.dmg;
      if (z.type === ZT.SNATCHER) {
        // Reel them in, then squeeze. Breaks: SNATCHER.breakDmg (damageZombie) and the victim's self-clear (combat.ts selfClear).
        const dx = z.x - victim.x,
          dz = z.z - victim.z,
          vd = Math.hypot(dx, dz) || 1;
        z.ry = Math.atan2(dx, dz);
        const far = vd > SNATCHER.chokeDist;
        if (far) {
          L.moveSlide(
            victim,
            (dx / vd) * SNATCHER.pull * dt,
            (dz / vd) * SNATCHER.pull * dt,
            PLAYER.radius,
            go,
          );
          this.place(victim);
        }
        dmg = far ? SNATCHER.dragDmg : SNATCHER.chokeDmg;
      } else {
        // Steer them away from the nearest teammate (alone: wherever it fancies, changing its mind now and then),
        // bent toward any goo or fire close by (PIGGY.lureR).
        z.leapCd = PIGGY.leapCd;
        if (mate && md > 0.2) {
          z.lx = (victim.x - mate.x) / md;
          z.lz = (victim.z - mate.z) / md;
        } else if ((z.t -= dt) <= 0) {
          const a = rand(0, Math.PI * 2);
          z.lx = Math.cos(a);
          z.lz = Math.sin(a);
          z.t = 1.5;
        }
        let ux = z.lx,
          uz = z.lz;
        const hz = this.hazardNear(victim, PIGGY.lureR);
        if (hz) {
          const hx = hz.x - victim.x,
            hzz = hz.z - victim.z,
            hd = Math.hypot(hx, hzz);
          // Into it, not round and round its middle: once well inside it just carries on.
          if (hd > hz.r * 0.5) {
            ux += (hx / hd) * PIGGY.lureW;
            uz += (hzz / hd) * PIGGY.lureW;
          }
          const ul = Math.hypot(ux, uz) || 1;
          ux /= ul;
          uz /= ul;
        }
        // The victim fights it with their movement keys (Player.mvx/mvz): slower against it, faster along it.
        // Keys last heard more than MV_STALE s ago (a backgrounded tab sends nothing) count as hands off, not as held.
        const fresh = this.time - victim.mvAt <= MV_STALE,
          mvx = fresh ? victim.mvx : 0,
          mvz = fresh ? victim.mvz : 0;
        const ml = Math.max(1, Math.hypot(mvx, mvz)),
          push = (mvx * ux + mvz * uz) / ml;
        const sp =
          push < 0
            ? PIGGY.steer + (PIGGY.against - PIGGY.steer) * -push
            : PIGGY.steer + (PIGGY.along - PIGGY.steer) * push;
        const bx = victim.x,
          bz = victim.z;
        L.moveSlide(victim, ux * sp * dt, uz * sp * dt, PLAYER.radius, go);
        this.place(victim);
        // Walked them into a wall: try another way next time.
        if (Math.hypot(victim.x - bx, victim.z - bz) < sp * dt * 0.3) z.t = 0;
        z.x = victim.x;
        z.y = victim.y;
        z.z = victim.z;
        z.ry = Math.atan2(-ux, -uz);
      }
      if (z.acc >= G.tick) {
        z.acc -= G.tick;
        this.damagePlayer(victim, dmg, z.x, z.z);
      }
      if (victim.pinned === z.id && (z.pinT >= G.holdMax || (!helpers && z.pinT >= G.soloBreak))) {
        this.unpin(victim);
        z.st = ZSTATE.STAGGER;
        z.stun = 1.2;
        z.vx = z.vz = 0;
      }
      return;
    }
    z.ry = Math.atan2(-(victim.x - z.x), -(victim.z - z.z));
    if (z.acc >= 0.5) {
      z.acc -= 0.5;
      this.damagePlayer(victim, CHARGER.pinDps * 0.5, z.x, z.z);
    }
    // Teammates break pins by shoving, killing it, or dealing CHARGER.pinBreakDmg (see damageZombie). With nobody able to help, it lets go on its own.
    const helpers = this.pinHelpers(victim, players);
    if (
      victim.pinned === z.id &&
      (z.pinT >= CHARGER.pinMax || (!helpers && z.pinT >= CHARGER.soloPinBreak))
    ) {
      this.unpin(victim);
      z.st = ZSTATE.STAGGER;
      z.stun = 1.2;
      z.vx = -z.lx * 2;
      z.vz = -z.lz * 2;
    }
  }

  private tickRing(c: ZCtx): void {
    const z = c.z;
    z.t -= c.dt;
    this.faceTgt(c);
    if (z.t > 0) return;
    // Rang out: sleepers for streets around wake, and a mini-horde comes from round the clock.
    this.alertNear(z.x, z.y, z.z, 25);
    this.spawnWave(this.mobSize(5 + 3 * this.players.size), { noise: c.zn });
    this.events.push(['alarm', z.id, r2(z.x), r2(z.z), r2(z.y)]);
    this.quests.addNoise(QUIET.spikes.alarmOut ?? 50, z.x, z.y, z.z);
    z.st = ZSTATE.RUN;
    z.flee = ALARM.flee;
    z.sp = ALARM.cooldown;
  }

  private tickLeap(c: ZCtx): void {
    const { z, T, dt } = c;
    z.t -= dt;
    const bx = z.x,
      bz = z.z,
      step = LEAPER.speed * dt;
    this.L.moveSlide(z, z.lx * step, z.lz * step, T.radius, c.go);
    let done = z.t <= 0 || Math.hypot(z.x - bx, z.z - bz) < step * 0.5,
      rode = false;
    for (const p of c.players) {
      if (
        p.st !== PSTATE.ALIVE ||
        this.quests.riding(p) ||
        Math.hypot(p.x - z.x, p.z - z.z) > 1.15 ||
        Math.abs(p.gy - z.y) > REACH_DY
      )
        continue;
      this.damagePlayer(p, T.leapDmg, z.x, z.z);
      this.bumpIntensity(p, DIRECTOR.leap);
      done = true;
      // A Piggyback that lands on someone free stays on.
      if (z.type === ZT.PIGGYBACK) {
        if (p.st === PSTATE.ALIVE && !p.pinned) {
          this.grab(z, p);
          rode = true;
        }
      }
      // A Leaper flattens a loner (nobody standing within LEAPER.lonerR m to cover them); a group only gets shoved.
      else if (p.st === PSTATE.ALIVE && !this.mateNear(p, c.players, LEAPER.lonerR))
        this.knockdown(p, LEAPER.lonerKd, z.x - z.lx, z.z - z.lz, LEAPER.lonerPush);
      else this.events.push(['kb', p.id, r2(z.lx * LEAPER.knock), r2(z.lz * LEAPER.knock)]);
      break;
    }
    if (rode) return;
    if (done) {
      z.st = ZSTATE.RUN;
      z.leapCd = z.type === ZT.PIGGYBACK ? PIGGY.leapCd : LEAPER.cooldown;
    }
  }

  /**
   * The Brute lets go of its debris (BRUTE): a lob at `debrisSpeed` m/s ground speed from its hands to where its mark
   * stands, led a little if it still sees them (at most BRUTE.lead of their walk over the flight, capped at leadMax),
   * else at where it last saw them. Sends 'debris'; it lands in updateHazards (crash).
   */
  private throwDebris(c: ZCtx): void {
    const { z, tgt } = c;
    z.sp = BRUTE.throwCd;
    const seen = this.heaves.get(z.id);
    this.heaves.delete(z.id);
    let x: number, y: number, zz: number;
    if (tgt.st === PSTATE.ALIVE && this.sees(c)) {
      const T = Math.hypot(tgt.x - z.x, tgt.z - z.z) / BRUTE.debrisSpeed,
        at = this.predict(tgt, T * BRUTE.lead);
      const ox = at.x - tgt.x,
        oz = at.z - tgt.z,
        ol = Math.hypot(ox, oz),
        k = ol > BRUTE.leadMax ? BRUTE.leadMax / ol : 1;
      x = tgt.x + ox * k;
      zz = tgt.z + oz * k;
      y = ol > 0.01 ? this.L.groundY(x, at.y, zz) : tgt.gy;
    } else if (seen) {
      x = seen.x;
      y = seen.y;
      zz = seen.z;
    } else return;
    const flight = r2(Math.max(0.35, Math.hypot(x - z.x, zz - z.z) / BRUTE.debrisSpeed));
    const y0 = z.y + BRUTE.handY;
    this.rocks.push({ x, y, z: zz, t: flight, zid: z.id });
    this.events.push(['debris', z.id, r2(z.x), r2(y0), r2(z.z), r2(x), r2(y), r2(zz), flight]);
    debugShape(
      this,
      `debris${z.id}`,
      DSHAPE.RING,
      [x, y + 0.05, zz, BRUTE.debrisR],
      0xff8a3d,
      flight + 0.5,
    );
  }

  /** Debris lands ('crash'): BRUTE.debrisDmg and a knockdown for survivors within debrisR m on that floor. */
  private crash(r: { x: number; y: number; z: number }): void {
    this.events.push(['crash', r2(r.x), r2(r.z), r2(r.y), BRUTE.debrisR]);
    for (const p of this.players.values()) {
      if (
        p.st === PSTATE.DEAD ||
        Math.abs(p.gy - r.y) > REACH_DY ||
        Math.hypot(p.x - r.x, p.z - r.z) > BRUTE.debrisR
      )
        continue;
      this.damagePlayer(p, BRUTE.debrisDmg, r.x, r.z);
      this.knockdown(p, BRUTE.debrisKd, r.x, r.z, BRUTE.debrisPush);
    }
  }

  /**
   * Teammates who could come and free pinned `victim`: on their feet and not held themselves. On the difficulties in
   * PIN_HELP.diffs, only those within PIN_HELP.tiles path tiles of the victim count (a team spread out gets the solo break).
   */
  private pinHelpers(victim: Player, players: Player[]): number {
    const near = (PIN_HELP.diffs as readonly string[]).includes(this.difficulty);
    let n = 0,
      field: Int16Array | null = null;
    for (const p of players) {
      if (p === victim || p.st !== PSTATE.ALIVE || p.pinned) continue;
      if (near) {
        field ??= this.pathFrom(
          this.nodeOf({ x: victim.x, y: victim.gy, z: victim.z }),
          PIN_HELP.tiles,
        );
        if (field[this.nodeOf({ x: p.x, y: p.gy, z: p.z })] > PIN_HELP.tiles) continue;
      }
      n++;
    }
    return n;
  }

  /** The goo puddle or fire patch nearest `p` whose edge is within `r` m, on their floor and in sight of them; null if none. */
  private hazardNear(p: Player, r: number): { x: number; y: number; z: number; r: number } | null {
    let best: { x: number; y: number; z: number; r: number } | null = null,
      bd = Infinity;
    const scan = (h: { x: number; y: number; z: number; r: number }) => {
      if (Math.abs(h.y - p.gy) > REACH_DY) return;
      const d = Math.hypot(h.x - p.x, h.z - p.z) - h.r;
      if (d > r || d >= bd || !this.L.hasLOS(p.x, p.gy + 0.5, p.z, h.x, h.y + 0.5, h.z, this.doors))
        return;
      bd = d;
      best = h;
    };
    for (const h of this.puddles) scan(h);
    for (const h of this.fires) scan(h);
    return best;
  }

  /** A teammate of `p` on their feet (not held) within `r` m. */
  private mateNear(p: Player, players: Player[], r: number): boolean {
    for (const q of players)
      if (
        q !== p &&
        q.st === PSTATE.ALIVE &&
        !q.pinned &&
        Math.hypot(q.x - p.x, q.z - p.z, q.gy - p.gy) <= r
      )
        return true;
    return false;
  }

  // ------------------------------------------------------------- position search (POS)
  /** Smoothed walk velocity (m/s) of each survivor by id, for `predict`. */
  private pvel = new Map<number, { x: number; z: number; vx: number; vz: number }>();
  /** Update `pvel` from this tick's positions (players: not dead). */
  private trackPlayers(players: Player[], dt: number): void {
    const k = Math.min(1, dt / 0.25);
    for (const p of players) {
      const e = this.pvel.get(p.id);
      if (!e) {
        this.pvel.set(p.id, { x: p.x, z: p.z, vx: 0, vz: 0 });
        continue;
      }
      let vx = (p.x - e.x) / dt,
        vz = (p.z - e.z) / dt;
      if (vx * vx + vz * vz > 625) {
        vx = 0;
        vz = 0;
      } // a teleport (respawn, a hold letting go), not a walk
      e.vx += (vx - e.vx) * k;
      e.vz += (vz - e.vz) * k;
      e.x = p.x;
      e.z = p.z;
    }
    if (this.pvel.size > players.length)
      for (const id of this.pvel.keys()) if (!this.players.has(id)) this.pvel.delete(id);
  }
  private predPt: Pos3 = { x: 0, y: 0, z: 0 };
  /** Where survivor `p` will be (floor height in y) in `lead` s at their walk velocity, slid along walls. Shared scratch point. */
  private predict(p: Player, lead: number): Pos3 {
    const q = this.predPt,
      e = this.pvel.get(p.id);
    q.x = p.x;
    q.y = p.gy;
    q.z = p.z;
    if (!e || p.pinned || p.st !== PSTATE.ALIVE) return q;
    const dx = e.vx * lead,
      dz = e.vz * lead,
      steps = Math.ceil(Math.hypot(dx, dz) / 0.5);
    for (let i = 0; i < steps; i++)
      this.L.moveSlide(q, dx / steps, dz / steps, PLAYER.radius, this.doors);
    return q;
  }

  /**
   * BFS over the walk graph (4-way, as Level.distanceField) from `src` out to `maxD` tiles into `out`,
   * which is INF everywhere else. `list` holds the `prev` nodes the last fill of `out` set (reset
   * first), and then this fill's, in BFS order; returns how many.
   */
  private localField(
    src: number,
    maxD: number,
    out: Int16Array,
    list: Int32Array,
    prev: number,
  ): number {
    const L = this.L,
      adj = L.adj,
      go = this.doors,
      cap = list.length;
    for (let i = 0; i < prev; i++) out[list[i]] = INF;
    if (L.blocked(src, go)) return 0;
    let head = 0,
      tail = 0;
    out[src] = 0;
    list[tail++] = src;
    while (head < tail) {
      const c = list[head++],
        d = out[c] + 1;
      if (d > maxD) continue;
      for (let k = 0; k < 4 && tail < cap; k++) {
        const m = adj[c * 4 + k];
        if (m < 0 || out[m] <= d || L.blocked(m, go)) continue;
        out[m] = d;
        list[tail++] = m;
      }
    }
    return tail;
  }
  /** Room for every node within `maxD` tiles (a diamond per storey). */
  private listCap(maxD: number): number {
    return (2 * maxD * maxD + 2 * maxD + 1) * this.L.levels;
  }

  /** What `posSearch` looks for: the band (m) around the predicted target, sight weight, whether it needs a clear run, lead (s), radius (tiles). */
  private spec = { near: 0, far: 0, see: 0, run: false, lead: 0, tiles: 0 };
  /** Search scratch: field from the searcher, its node list, candidates and their cheap scores. */
  private posReach = new Int16Array(0);
  private posList = new Int32Array(0);
  private posK = 0;
  private candN = new Int32Array(0);
  private candS = new Float64Array(0);
  private candI: number[] = [];
  private picked: number[] = [];
  private posPt: Pos3 = { x: 0, y: 0, z: 0 };

  /**
   * Scored position search (POS) for `c.z`, per `this.spec`; `mode`: 1 kiting, 2 launch spot. Every
   * POS.every s (or at once if it strayed off its field or changed mode) it scores the flat nodes
   * within spec.tiles path tiles on its storey against where its target will be in spec.lead s:
   * cheap terms for all of them, sight tests for the best few (POS.cand, POS.tests at most), keeping
   * away from other specials' spots (POS.spaceR). It takes another node only when that beats its
   * current one by POS.margin, and keeps `z.posF` (a bounded field toward it, in a lent buffer) fresh.
   * A new target searches at once. Returns z.pos (-1: nowhere worth going; the buffer goes back).
   */
  private posSearch(c: ZCtx, mode: number): number {
    const z = c.z,
      zn = c.zn,
      S = this.spec,
      L = this.L;
    if (z.posMode !== mode) {
      z.posMode = mode;
      z.pos = -1;
      z.posT = 0;
    }
    if (z.posTgt !== c.tgt.id) {
      z.posTgt = c.tgt.id;
      z.posT = 0;
    }
    const lost = z.pos >= 0 && (!z.posF || z.posF[zn] >= INF);
    if ((z.posT -= c.dt) > 0 && !lost) return z.pos;
    z.posT = POS.every;
    const t = c.tgt,
      q = this.predict(t, S.lead);
    const cap = this.listCap(Math.max(POS.tiles, POS.launchTiles) + 4),
      N = L.N;
    if (this.posReach.length !== N || this.posList.length < cap) {
      this.posReach = new Int16Array(N).fill(INF);
      this.posList = new Int32Array(cap);
      this.posK = 0;
      this.candN = new Int32Array(cap);
      this.candS = new Float64Array(cap);
    }
    const reach = this.posReach,
      list = this.posList,
      lv = L.lvOf(zn);
    this.posK = this.localField(zn, S.tiles, reach, list, this.posK);
    const ideal = (S.near + S.far) / 2;
    // Other specials on this storey: where they stand and where they are heading (POS.spaceR).
    const claims = this.claims,
      y0 = L.heightAt(zn, z.x, z.z);
    claims.length = 0;
    for (const o of this.zombies.values()) {
      if (o === z || o.hp <= 0 || o.dormant || isCommon(o.type) || Math.abs(o.y - y0) > REACH_DY)
        continue;
      claims.push(o.x, o.z);
      if (o.pos >= 0 && o.posMode)
        claims.push((L.nodeX(o.pos) + 0.5) * TILE, (L.nodeZ(o.pos) + 0.5) * TILE);
    }
    const crowded = (cx: number, cz: number): number => {
      let s = 0;
      for (let i = 0; i < claims.length; i += 2) {
        const dd = Math.hypot(cx - claims[i], cz - claims[i + 1]);
        if (dd < POS.spaceR) s += (POS.spaceR - dd) * POS.spaceW;
      }
      return s;
    };
    // Distance band, cover, the walk there and other specials' spots: no sight test needed.
    const cheap = (n: number): number => {
      const r = reach[n];
      if (r >= INF) return -Infinity;
      const cx = (L.nodeX(n) + 0.5) * TILE,
        cz = (L.nodeZ(n) + 0.5) * TILE,
        dq = Math.hypot(cx - q.x, cz - q.z, L.heightAt(n, cx, cz) - q.y);
      if (S.run)
        return dq < S.near || dq > S.far
          ? -Infinity
          : -r * POS.travel - Math.abs(dq - ideal) * POS.mid - crowded(cx, cz);
      // Getting there shouldn't mean walking past them: the straight way there, from the target now.
      const sx = cx - z.x,
        sz = cz - z.z,
        sl = sx * sx + sz * sz;
      const k = sl > 0 ? Math.max(0, Math.min(1, ((t.x - z.x) * sx + (t.z - z.z) * sz) / sl)) : 0;
      const pass = Math.hypot(z.x + sx * k - t.x, z.z + sz * k - t.z),
        half = S.near / 2;
      return (
        -(dq < S.near ? (S.near - dq) * POS.inW : dq > S.far ? (dq - S.far) * POS.outW : 0) +
        this.coverAt(n) * POS.cover -
        r * POS.travel -
        (pass < half ? (half - pass) * POS.inW : 0) -
        crowded(cx, cz)
      );
    };
    let tests = POS.tests;
    const spot = this.posPt,
      sp = DIRECTOR.specials,
      r = ZTYPES[z.type].radius;
    // The rest: sight to the predicted spot, view cones; for a launch, a clear run there too.
    const full = (n: number, base: number): number => {
      // The node's own floor height: the sight and body-line tests start where it would stand.
      const cx = (L.nodeX(n) + 0.5) * TILE,
        cz = (L.nodeZ(n) + 0.5) * TILE,
        y0 = L.heightAt(n, cx, cz);
      if (S.run) {
        if (tests < 2) return -Infinity;
        tests -= 2;
        if (!this.sight(cx, y0, cz, q.x, q.y, q.z)) return -Infinity;
        spot.x = cx;
        spot.y = y0;
        spot.z = cz;
        return this.bodyLine(spot, q.x, q.z, r, this.doors, false) &&
          Math.abs(this.runProbe.y - q.y) < REACH_DY
          ? base
          : -Infinity;
      }
      tests--;
      const see = this.sight(cx, y0, cz, q.x, q.y, q.z);
      saw = see;
      let s = base + (see ? S.see : 0);
      for (const p of c.players) {
        if (p.st !== PSTATE.ALIVE) continue;
        const dx = cx - p.x,
          dz = cz - p.z,
          dd = Math.hypot(dx, dz, y0 - p.gy);
        if (
          dd > sp.spotR ||
          (-Math.sin(p.ry) * dx - Math.cos(p.ry) * dz) / (dd || 1) <= sp.spotCone
        )
          continue;
        if (p === t) {
          if (see) s -= POS.cone;
          continue;
        }
        if (tests <= 0) break;
        tests--;
        if (this.sight(p.x, p.gy, p.z, cx, y0, cz)) s -= POS.cone;
      }
      return s;
    };
    let cur = -Infinity;
    let saw = false,
      curSaw = false,
      bestSaw = false;
    if (z.pos >= 0) {
      const b = cheap(z.pos);
      if (b > -Infinity) {
        cur = full(z.pos, b);
        curSaw = saw;
      }
    }
    const cn = this.candN,
      cs = this.candS,
      ci = this.candI;
    let m = 0;
    for (let i = 0; i < this.posK; i++) {
      const n = list[i];
      if (n === z.pos || L.lvOf(n) !== lv || !this.flatNode(n)) continue;
      const s = cheap(n);
      if (s > -Infinity) {
        cn[m] = n;
        cs[m] = s;
        m++;
      }
    }
    ci.length = m;
    for (let i = 0; i < m; i++) ci[i] = i;
    ci.sort((a, b) => cs[b] - cs[a]);
    // The best few by the cheap terms, spread out (two tiles apart while kiting), get the sight tests.
    let best = -Infinity,
      bn = -1,
      tried = 0;
    const gap = S.run ? 1 : 2,
      picked = this.picked;
    picked.length = 0;
    for (let k = 0; k < m && tried < POS.cand && tests > 0; k++) {
      const n = cn[ci[k]],
        base = cs[ci[k]];
      if (base + Math.max(0, S.see) <= best) break; // sorted: nothing further can win
      const x = L.nodeX(n),
        zz = L.nodeZ(n);
      let near = false;
      for (const o of picked)
        if (Math.max(Math.abs(L.nodeX(o) - x), Math.abs(L.nodeZ(o) - zz)) < gap) {
          near = true;
          break;
        }
      if (near) continue;
      picked.push(n);
      tried++;
      const s = full(n, base);
      if (s > best) {
        best = s;
        bn = n;
        bestSaw = saw;
      }
    }
    const was = z.pos;
    if (bn >= 0 && best > cur + POS.margin) {
      z.pos = bn;
      curSaw = bestSaw;
    } else if (cur === -Infinity) z.pos = -1;
    // A kiter with no shot from anywhere near walks in on the field instead of waiting blind.
    if (!S.run && S.see > 0 && !curSaw) z.pos = -1;
    if (z.pos < 0) {
      this.posFree(z);
      return -1;
    }
    // A new spot: the look-ahead point and the stuck check were for the old one.
    if (z.pos !== was) {
      z.gn = -1;
      z.sk = -9;
    }
    this.posBuf(z, cap);
    z.posK = this.localField(z.pos, S.tiles + 4, z.posF!, z.posL!, z.posK);
    if (z.posF![zn] >= INF) {
      z.pos = -1;
      this.posFree(z);
    }
    return z.pos;
  }
  /** posSearch scratch: other specials' positions and spots (x, z pairs). */
  private claims: number[] = [];

  /**
   * Spot-field buffers (POS, N entries, INF off the nodes their holder's fill listed), lent to the
   * specials heading for a spot: one is free when no live special holds it, so there are only as many
   * as specials ever searched at once. Dropped with the chapter.
   */
  private posBufs: { f: Int16Array; l: Int32Array; z: Zombie | null }[] = [];
  /** Lend `z` a spot-field buffer (z.posF/z.posL) with room for `cap` listed nodes, unless it has one. */
  private posBuf(z: Zombie, cap: number): void {
    const N = this.L.N;
    if (z.posF && z.posF.length === N && z.posL && z.posL.length >= cap) return;
    this.posFree(z);
    let b: { f: Int16Array; l: Int32Array; z: Zombie | null } | null = null;
    for (const o of this.posBufs) {
      const h = o.z;
      if (h && h.posF === o.f) {
        if (h.hp > 0 && this.zombies.get(h.id) === h) continue;
        this.posFree(h); // its holder died or was removed with it
      }
      if (o.f.length === N && o.l.length >= cap) {
        b = o;
        break;
      }
    }
    if (!b) {
      b = { f: new Int16Array(N).fill(INF), l: new Int32Array(cap), z: null };
      this.posBufs.push(b);
    }
    b.z = z;
    z.posF = b.f;
    z.posL = b.l;
    z.posK = 0;
  }
  /** Give back z's spot-field buffer, cleared (INF again where its fill set values). */
  private posFree(z: Zombie): void {
    const f = z.posF,
      l = z.posL;
    if (!f) return;
    if (l) for (let i = 0; i < z.posK; i++) f[l[i]] = INF;
    for (const o of this.posBufs) if (o.f === f) o.z = null;
    z.posF = null;
    z.posL = null;
    z.posK = 0;
    z.gn = -1;
  }

  /** Walk `c.z` toward its chosen node (z.pos) on z.posF at `mult` x its speed; once in it, wait there facing the target. */
  private goPos(c: ZCtx, mult: number): void {
    const z = c.z,
      f = z.posF!,
      zn = c.zn;
    if (f[zn] === 0) {
      // Settle near the centre: that is where the sight and run tests were made.
      const ctr = this.L.centre(zn);
      if (Math.hypot(ctr.x - z.x, ctr.z - z.z) > 0.35) {
        this.walkTo(z, ctr, mult * 0.7, c.dt);
        return;
      }
      z.st = ZSTATE.IDLE;
      this.faceTgt(c);
      return;
    }
    if (this.stuckCheck(z, zn, f, c.dt)) return;
    const to = this.pathStep(z, zn, f, true);
    z.sk = this.tickN;
    if (!to) {
      z.st = ZSTATE.IDLE;
      this.faceTgt(c);
      return;
    }
    this.walkTo(z, to, mult, c.dt);
  }

  /**
   * Kiters (Drooler, Snatcher, Alarm Clock): pick a spot in the type's band from where the target will
   * be, with a shot at them (out of their sight while an Alarm Clock flees after ringing), and go
   * there or wait in it. False when the target is too far for that (walk in on the field instead).
   */
  private kite(c: ZCtx): boolean {
    const { z, d } = c,
      S = this.spec;
    let mult = 1;
    S.see = POS.see;
    S.run = false;
    S.lead = POS.lead;
    S.tiles = POS.tiles;
    if (z.type === ZT.DROOLER) {
      S.near = DROOLER.keepAway;
      S.far = DROOLER.maxRange - 6;
      mult = 0.9;
    } else if (z.type === ZT.SNATCHER) {
      // Well back while the lasso recovers, just out of arm's reach otherwise.
      S.near = z.sp > 0 ? SNATCHER.keepAway : SNATCHER.minRange + 1;
      S.far = SNATCHER.maxRange - (z.sp > 0 ? 4 : 6);
      mult = 0.95;
    } else if (z.type === ZT.ALARM) {
      if (z.flee > 0) {
        S.near = ALARM.keepAway + 7;
        S.far = ALARM.ringRange;
        S.see = -POS.see;
        mult = 1.15;
      } else {
        S.near = ALARM.keepAway;
        S.far = ALARM.keepAway + 7;
      }
    } else return false;
    if (S.see > 0 && d > S.far + POS.engage) {
      if (z.posMode === 1) {
        z.pos = -1;
        this.posFree(z);
      }
      return false;
    }
    // Waiting at its spot without the shot it came for: look again sooner.
    if (
      S.see > 0 &&
      z.posMode === 1 &&
      z.pos >= 0 &&
      z.st === ZSTATE.IDLE &&
      z.posT < POS.every / 2 &&
      z.posF &&
      z.posF[c.zn] === 0 &&
      !this.sees(c)
    )
      z.posT = 0;
    if (this.posSearch(c, 1) < 0) return false;
    this.goPos(c, mult);
    // Its run line (FOCUS) isn't kept fresh while it kites: the next field walk tests it again first.
    z.run = false;
    z.runT = 0;
    return true;
  }

  /**
   * Launch spot (Charger, Leaper, Piggyback): within reach with the attack (nearly) ready but no clear
   * run at the target, walk to a nearby node that has one to where they will be (a Charger with them
   * inside its minRange has no usable run: this is it backing off for room, Room.chargerRush). The windup
   * still starts in decide once it stands there with a clear run. False when this doesn't apply (or it has
   * hunted too long: it walks in for POS.rest s).
   */
  private launch(c: ZCtx): boolean {
    const { z, tgt: t, d } = c,
      S = this.spec;
    let ready: number;
    if (z.type === ZT.CHARGER) {
      S.near = CHARGER.minRange + CHARGER.wait;
      S.far = CHARGER.maxRange - 4;
      ready = z.sp;
    } else if (z.type === ZT.LEAPER) {
      S.near = 5.5;
      S.far = 10.5;
      ready = z.leapCd;
    } else if (z.type === ZT.PIGGYBACK) {
      S.near = PIGGY.leapMin + 1;
      S.far = PIGGY.leapMax - 1.5;
      ready = z.leapCd;
    } else return false;
    // A Charger's run from inside its minRange is no use to it: it backs off for room (Room.chargerRush).
    const bodyLine =
      z.run && z.runTgt === t.id && !(z.type === ZT.CHARGER && d <= CHARGER.minRange);
    if (
      t.st !== PSTATE.ALIVE ||
      t.pinned ||
      !c.level ||
      bodyLine ||
      ready > POS.ready ||
      d > S.far + POS.reach ||
      this.time < z.posNo
    ) {
      z.posAge = 0;
      if (z.posMode === 2) {
        z.pos = -1;
        this.posFree(z);
      }
      return false;
    }
    if ((z.posAge += c.dt) > POS.giveUp) {
      z.posNo = this.time + POS.rest;
      z.posAge = 0;
      z.pos = -1;
      this.posFree(z);
      return false;
    }
    S.see = 0;
    S.run = true;
    S.lead = POS.launchLead;
    S.tiles = POS.launchTiles;
    if (this.posSearch(c, 2) < 0) return false;
    this.goPos(c, 1);
    this.runCheck(c);
    return true;
  }

  /**
   * Free-state decisions: lurk, burst, start a windup or ring, keep away, hold position or start a
   * melee swing. True if one took the tick (no movement this tick).
   */
  private decide(c: ZCtx): boolean {
    const { z, T, tgt: target, d, field, dt, level } = c;
    // Holding for a coordinated attack: stalk out of sight, no attack triggers until released.
    if (z.hold && this.lurk(z, target, field, dt)) {
      z.posT = 0;
      return true;
    }
    // Bursts beside them, unless a shove still has it reeling (PUFFER.shoveGrace, in z.sp).
    if (z.type === ZT.PUFFER && target.st === PSTATE.ALIVE && d < T.range && z.sp <= 0) {
      this.damageZombie(z, 9999, null, false);
      return true;
    }
    z.sp -= dt;
    // The Brute rips up debris to throw at someone in sight out of its reach (BRUTE: 'heave', then throwDebris).
    if (
      z.type === ZT.BRUTE &&
      z.sp <= 0 &&
      target.st === PSTATE.ALIVE &&
      c.hd >= BRUTE.throwMin &&
      d <= BRUTE.throwMax &&
      this.sees(c)
    ) {
      z.st = ZSTATE.WINDUP;
      z.t = BRUTE.heave;
      z.target = target.id;
      this.faceTgt(c);
      this.heaves.set(z.id, { x: target.x, y: target.gy, z: target.z });
      this.events.push(['heave', z.id, BRUTE.heave]);
      return true;
    }
    // Charges and leaps need a line its body can travel, not just sight: over a counter, a bed or a low
    // fence it would only slam into it (z.run: moveZombie's clear-line test, a few times a second).
    const bodyLine = z.run && z.runTgt === target.id;
    // Before its swat: with the rush (nearly) ready it lines that up instead (Room.chargerRush).
    if (z.type === ZT.CHARGER && this.chargerRush(c, bodyLine)) return true;
    if (z.type === ZT.SNATCHER && level) {
      if (
        target.st === PSTATE.ALIVE &&
        !target.pinned &&
        z.sp <= 0 &&
        d > SNATCHER.minRange &&
        d < SNATCHER.maxRange &&
        this.sees(c)
      ) {
        z.st = ZSTATE.WINDUP;
        z.t = SNATCHER.windup;
        this.faceTgt(c);
        return true;
      }
      // Keeps its distance (well back while the lasso recovers) at a spot with a shot (Room.kite).
      if (d > T.range && this.kite(c)) return true;
    }
    if (
      z.type === ZT.PIGGYBACK &&
      target.st === PSTATE.ALIVE &&
      !target.pinned &&
      z.leapCd <= 0 &&
      d > PIGGY.leapMin &&
      d < PIGGY.leapMax &&
      level &&
      bodyLine &&
      this.sees(c)
    ) {
      z.st = ZSTATE.WINDUP;
      z.t = PIGGY.windup;
      this.faceTgt(c);
      return true;
    }
    // Never spit at someone who can't step out of it (downed or pinned).
    // A lob carries up to a roof or down from one: no `level` needed.
    if (
      z.type === ZT.DROOLER &&
      z.sp <= 0 &&
      target.st === PSTATE.ALIVE &&
      !target.pinned &&
      d > DROOLER.minRange &&
      d < DROOLER.maxRange &&
      this.sees(c)
    ) {
      z.st = ZSTATE.WINDUP;
      z.t = DROOLER.windup;
      this.faceTgt(c);
      return true;
    }
    if (z.type === ZT.ALARM) {
      const near = d < ALARM.ringRange && this.sees(c);
      if (z.flee <= 0 && z.sp <= 0 && target.st === PSTATE.ALIVE && near) {
        z.st = ZSTATE.RING;
        z.t = ALARM.ringTime;
        this.faceTgt(c);
        this.events.push(['ring', z.id]);
        this.quests.addNoise(QUIET.spikes.alarmRing ?? 25, z.x, z.y, z.z);
        return true;
      }
      z.flee -= dt;
      // Keep its distance at a spot in sight (out of it after ringing), creep closer when far (Room.kite).
      if (this.kite(c)) return true;
    }
    // Out of arm's reach: a spot in its comfort band with a shot, where it waits for the next spit (Room.kite).
    if (z.type === ZT.DROOLER && d > T.range && this.kite(c)) return true;
    if (
      z.type === ZT.LEAPER &&
      target.st === PSTATE.ALIVE &&
      z.leapCd <= 0 &&
      d > LEAPER.minRange &&
      d < LEAPER.maxRange &&
      level &&
      bodyLine &&
      this.sees(c)
    ) {
      z.st = ZSTATE.WINDUP;
      z.t = LEAPER.windup;
      this.faceTgt(c);
      return true;
    }
    if (T.dmg > 0 && d < T.range && level) {
      z.st = ZSTATE.ATTACK;
      z.t = T.cd;
      z.hitDone = false;
      z.target = target.id;
      this.faceTgt(c);
      return true;
    }
    // In reach but no clear run: walk to a spot that has one (Room.launch; a Charger's chargerRush already looked).
    return z.type !== ZT.CHARGER && this.launch(c);
  }

  /** Charger: room time its rush was first ready with its target inside CHARGER.minRange (none: not so). See chargerRush. */
  private cramped = new WeakMap<Zombie, number>();

  /**
   * The Charger's rush (CHARGER), ahead of its swat. Ready, its target beyond minRange with sight and a clear run: wind
   * up. Due within POS.ready s with such a run from just outside minRange (CHARGER.wait m): wait there, facing them,
   * rather than walk inside it. Due with them inside minRange: back off to a launch spot (Room.launch) to get room,
   * not swatting while it does (with no spot found it walks in and swats as before). Still that close
   * CHARGER.backOff s after it came ready (a dead end, someone keeping up
   * with it, no spot): wind up where it stands. Every rush has the full windup, which a shove still interrupts. True if
   * that took the tick.
   */
  private chargerRush(c: ZCtx, bodyLine: boolean): boolean {
    const { z, tgt: t, d } = c;
    const ok = t.st === PSTATE.ALIVE && !t.pinned && c.level,
      close = d <= CHARGER.minRange;
    if (!ok || z.sp > 0) this.cramped.delete(z);
    else if (close && !this.cramped.has(z)) this.cramped.set(z, this.time);
    const since = this.cramped.get(z);
    if (
      ok &&
      z.sp <= 0 &&
      d < CHARGER.maxRange &&
      bodyLine &&
      (!close || (since !== undefined && this.time - since >= CHARGER.backOff)) &&
      this.sees(c)
    ) {
      z.st = ZSTATE.WINDUP;
      z.t = CHARGER.windup;
      this.faceTgt(c);
      // A shove that breaks this windup has it look for room again first.
      this.cramped.delete(z);
      return true;
    }
    if (
      ok &&
      z.sp <= POS.ready &&
      !close &&
      d <= CHARGER.minRange + CHARGER.wait &&
      bodyLine &&
      this.sees(c)
    ) {
      z.st = ZSTATE.IDLE;
      this.faceTgt(c);
      this.runCheck(c);
      return true;
    }
    // No clear run, or too close for one: a launch spot (false while the rush is far off, the target is down, etc.).
    return this.launch(c);
  }

  /** Keep `z.run` fresh: a straight line its body can run to the target (FOCUS), re-tested a few times a second. */
  private runCheck(c: ZCtx): void {
    const { z, T, tgt: target, d, dt } = c;
    // The Puffer keeps to cover (COVER) until it is nearly on them.
    if (c.level && d < (z.type === ZT.PUFFER ? COVER.pufferRun : FOCUS.beeline)) {
      // A new target: the clear line was tested toward the old one.
      if (z.runTgt !== target.id) {
        z.run = false;
        z.runT = 0;
      }
      if ((z.runT -= dt) <= 0) {
        z.runT = FOCUS.recheck * rand(0.8, 1.2);
        z.run = this.sees(c) && (d < 1.5 || this.clearRun(z, target, T.radius, c.go));
        z.runTgt = target.id;
      }
    } else z.run = false;
  }

  /**
   * Movement: beeline when close and visible on the same floor, otherwise follow the flow field
   * (along the walk graph: round corners, up stairs and ladders).
   */
  private moveZombie(c: ZCtx): void {
    const { z, T, tgt: target, d, field, zn, dt } = c,
      L = this.L;
    let dx = 0,
      dz = 0;
    this.runCheck(c);
    // Only along a line its body can walk: seeing them over a barrier or past a corner isn't enough.
    if (z.run) {
      dx = target.x - z.x;
      dz = target.z - z.z;
    } else {
      const link =
        isCommon(z.type) &&
        chaseClimb(this.cd, c, this.climbCells, (foot) =>
          this.bodyLine(z, foot.x, foot.z, T.radius, c.go, this.flatNode(zn)),
        );
      if (link) {
        const foot = link.foot;
        // Bodies in a group can't all stand on the tile centre. A walker within reach
        // grabs the lip from where it stands and lines up during the pull-up.
        const reach = this.flatNode(zn) ? 0.65 : 0.12;
        if (Math.hypot(z.x - foot.x, z.z - foot.z) < reach) {
          z.ry = yawFromTo(foot.x, foot.z, link.land.x, link.land.z);
          if (link.cells.some((n) => this.climbCells.has(n))) {
            z.st = ZSTATE.IDLE;
            return;
          }
          z.climb = { link, start: { x: z.x, y: z.y, z: z.z }, progress: 0, retreat: false };
          for (const n of link.cells) this.climbCells.add(n);
          z.st = ZSTATE.CLIMB;
          tickClimb(z, dt);
          return;
        }
        this.walkTo(z, foot, 1, dt);
        return;
      }
      if (field[zn] >= INF) {
        z.st = ZSTATE.IDLE;
        return;
      }
      // Progress (stuck rescue) counts on the plain field; the walk itself may take a crowd- or cover-aware one.
      if (this.stuckCheck(z, zn, field, dt)) return;
      // No better neighbour (it is in the target's node): settle on its own spot in this one.
      let to = this.pathStep(z, zn, this.walkField(z, zn, field), true);
      // A ladder takes `diff.ladder` climbers at a time: the rest wait at its foot (or its top).
      const rung = this.stepNode,
        ladders = this.onLadder;
      if (to && rung !== zn && L.isLadder(rung)) {
        const on = ladders.get(rung) ?? 0;
        if (on >= this.diff.ladder) {
          z.st = ZSTATE.IDLE;
          this.faceTgt(c);
          return;
        }
        ladders.set(rung, on + 1);
      }
      z.sk = this.tickN;
      if (!to) {
        to = L.centre(zn);
        to.x += z.offX;
        to.z += z.offZ;
      }
      dx = to.x - z.x;
      dz = to.z - z.z;
    }
    const sp =
      z.speed *
      (this.holdout >= 0 || d > 16 ? 1.12 : 1) *
      (z.type === ZT.BRUTE && d > BRUTE_CATCHUP.far ? BRUTE_CATCHUP.mult : 1) *
      L.speedAt(z.x, z.y, z.z, LADDER_SPEED * ZOMBIE_LADDER);
    this.steer(z, zn, dx, dz, sp, T.radius, c.go, dt);
    z.st = ZSTATE.RUN;
  }

  /**
   * Stuck rescue (WALK) for a zombie walking the field: no lower field value for WALK.stuckT s while
   * it moved less than WALK.stuckMove m. Stage 1 re-rolls its offset and tie choice, stage 2 takes the
   * second-best neighbour, stage 3 nudges it toward its node centre (then the cycle starts over).
   * Waiting by design (attacks, ladder queues, holding, stagger, dormant) never runs this, and the
   * clock restarts when its field walk is interrupted or it walks another field. True if the nudge took the tick.
   */
  private stuckCheck(z: Zombie, zn: number, field: Int16Array, dt: number): boolean {
    const f = field[zn];
    // A fresh walk, another field (the plain one vs a spot field: their values don't compare), the
    // target's node, or progress: start the clock over.
    if (z.sk !== this.tickN - 1 || z.skF !== field || f === 0 || f < z.bestF) {
      z.bestF = f;
      z.stuckT = 0;
      z.spx = z.x;
      z.spz = z.z;
      z.stage = 0;
      z.alt = false;
      z.skF = field;
      return false;
    }
    if ((z.stuckT += dt) < WALK.stuckT) return false;
    const moved = Math.hypot(z.x - z.spx, z.z - z.spz);
    z.stuckT = 0;
    z.spx = z.x;
    z.spz = z.z;
    if (moved >= WALK.stuckMove) return false;
    z.gn = -1;
    if (++z.stage === 1) {
      const off = this.offMax(z.type);
      z.offX = rand(-1, 1) * off;
      z.offZ = rand(-1, 1) * off;
      z.tie++;
      return false;
    }
    if (z.stage === 2) {
      z.alt = true;
      return false;
    }
    z.stage = 0;
    z.alt = false;
    const c = this.L.centre(zn);
    this.L.moveSlide(z, (c.x - z.x) * 0.5, (c.z - z.z) * 0.5, ZTYPES[z.type].radius, this.doors);
    z.sk = this.tickN;
    z.st = ZSTATE.RUN;
    return true;
  }

  /**
   * True if `z` could walk the straight line to `t` (on its own floor) without being blocked: a dry run
   * of its own slide in steps of about a metre. Props that don't block sight (barriers, benches) and
   * ledges count, unlike a sight test.
   */
  private clearRun(z: Zombie, t: Player, r: number, go: number): boolean {
    return this.bodyLine(z, t.x, t.z, r, go, false) && Math.abs(this.runProbe.y - t.gy) < REACH_DY;
  }
  /**
   * Dry run of z's own slide (radius r) straight to (tx, tz) in steps of about a metre: false if it
   * stops short or slides sideways along something (a wall, a prop, a closed door), or with `flat` if
   * its floor height changes on the way (stairs, a ladder). Ends with `runProbe` where it got to.
   */
  private bodyLine(z: Pos3, tx: number, tz: number, r: number, go: number, flat: boolean): boolean {
    const L = this.L,
      dx = tx - z.x,
      dz = tz - z.z,
      len = Math.hypot(dx, dz),
      w = this.runProbe;
    w.x = z.x;
    w.y = z.y;
    w.z = z.z;
    if (len < 0.01) return true;
    const steps = Math.ceil(len / 0.9),
      sx = dx / steps,
      sz = dz / steps,
      y0 = z.y;
    for (let i = 0; i < steps; i++) {
      const px = w.x,
        pz = w.z;
      L.moveSlide(w, sx, sz, r, go);
      if (Math.abs(w.x - (px + sx)) > 0.05 || Math.abs(w.z - (pz + sz)) > 0.05) return false;
      if (flat && Math.abs(w.y - y0) > 0.05) return false;
    }
    return true;
  }
  private runProbe: Pos3 = { x: 0, y: 0, z: 0 };

  /**
   * Spatial hash of the live zombies in `zs` by tile cell (TILE m, every storey together), for
   * neighbour lookups (steer, separate) without checking all pairs. Cells share a power-of-two
   * bucket table (hBucket); a lookup keeps only the zombies whose own cell it asked for. Bodies never
   * span more than a cell apart (largest radii sum 1.6 m < TILE), so the 3 x 3 cells round one hold
   * all it touches.
   */
  private buildHash(zs: Zombie[]): void {
    const L = this.L,
      W = L.W,
      H = L.H,
      n = zs.length;
    let B = 1024;
    while (B < n * 2) B *= 2;
    if (this.hStart.length !== B + 1) this.hStart = new Int32Array(B + 1);
    if (this.hIdx.length < n) {
      this.hIdx = new Int32Array(n * 2);
      this.hCell = new Int32Array(n * 2);
      this.hB = new Int32Array(n * 2);
    }
    const st = this.hStart,
      idx = this.hIdx,
      cell = this.hCell,
      hb = this.hB;
    st.fill(0);
    for (let i = 0; i < n; i++) {
      const z = zs[i];
      if (z.hp <= 0) {
        cell[i] = -1;
        continue;
      }
      const cx = Math.min(W - 1, Math.max(0, Math.floor(z.x / TILE))),
        cz = Math.min(H - 1, Math.max(0, Math.floor(z.z / TILE)));
      const c = cz * W + cx,
        b = this.hBucket(c, B);
      cell[i] = c;
      hb[i] = b;
      st[b]++;
    }
    for (let b = 1; b < B; b++) st[b] += st[b - 1];
    st[B] = st[B - 1];
    // st[b] is the end of bucket b; filling back to front leaves it at the start (and st[B] the total).
    for (let i = n - 1; i >= 0; i--) if (cell[i] >= 0) idx[--st[hb[i]]] = i;
    this.hMask = B - 1;
    this.hZs = zs;
    this.hTick = this.tickN;
  }
  /** Bucket of cell c in a table of B (a power of two). */
  private hBucket(c: number, B: number): number {
    return (Math.imul(c, 0x9e3779b1) >>> 0) & (B - 1);
  }

  /** Soft separation so the horde doesn't collapse into one blob (pairs from the spatial hash, buildHash). */
  private separate(zs: Zombie[], go: number): void {
    const L = this.L,
      W = L.W,
      H = L.H,
      st = this.hStart,
      idx = this.hIdx,
      cell = this.hCell;
    for (let i = 0; i < zs.length; i++) {
      const a = zs[i];
      if (a.dormant || a.hp <= 0 || cell[i] < 0) continue;
      const ra = ZTYPES[a.type].radius,
        ac = cell[i],
        ax = ac % W,
        az = (ac / W) | 0;
      for (let cz = Math.max(0, az - 1); cz <= Math.min(H - 1, az + 1); cz++) {
        for (let cx = Math.max(0, ax - 1); cx <= Math.min(W - 1, ax + 1); cx++) {
          const c = cz * W + cx,
            hb = this.hBucket(c, this.hMask + 1);
          for (let k = st[hb], e = st[hb + 1]; k < e; k++) {
            const j = idx[k];
            if (j <= i || cell[j] !== c) continue;
            const b = zs[j];
            if (b.hp <= 0) continue;
            const rb = ZTYPES[b.type].radius,
              min = ra + rb;
            const dx = b.x - a.x,
              dz = b.z - a.z;
            if (Math.abs(dx) > min || Math.abs(dz) > min || Math.abs(b.y - a.y) > REACH_DY)
              continue;
            const d = Math.hypot(dx, dz);
            if (d >= min) continue;
            const push = (min - d) * 0.5,
              nx = d > 0.001 ? dx / d : 1,
              nz = d > 0.001 ? dz / d : 0;
            if (!this.anchored(a)) L.moveSlide(a, -nx * push, -nz * push, ra, go);
            if (!this.anchored(b) && !b.dormant) L.moveSlide(b, nx * push, nz * push, rb, go);
          }
        }
      }
    }
    // A gunner can't step back out of the crowd: zombies are kept out of a manned seat instead.
    for (const p of this.players.values()) {
      if (p.mount < 0 || p.st !== PSTATE.ALIVE) continue;
      for (const z of zs) {
        if (z.dormant || z.hp <= 0 || this.anchored(z) || Math.abs(z.y - p.gy) > REACH_DY) continue;
        const min = PLAYER.radius + ZTYPES[z.type].radius,
          dx = z.x - p.x,
          dz = z.z - p.z;
        if (Math.abs(dx) > min || Math.abs(dz) > min) continue;
        const d = Math.hypot(dx, dz);
        if (d >= min) continue;
        const nx = d > 0.001 ? dx / d : -Math.sin(p.ry),
          nz = d > 0.001 ? dz / d : -Math.cos(p.ry);
        L.moveSlide(z, nx * (min - d), nz * (min - d), ZTYPES[z.type].radius, go);
      }
    }
  }

  /** True if one of `stand` (standing or downed survivors) has line of sight to (x, z) at floor height y within fog range. */
  private inSight(x: number, y: number, z: number, stand: Player[]): boolean {
    const r = Math.min(DIRECTOR.cull.seeR, this.def.theme.fogFar);
    for (const p of stand) {
      const dx = p.x - x,
        dz = p.z - z,
        dy = p.gy - y;
      if (dx * dx + dz * dz + dy * dy < r * r && this.sight(p.x, p.gy, p.z, x, y, z)) return true;
    }
    return false;
  }

  /**
   * Remove active zombies left far behind (DIRECTOR.cull) that no survivor can see. Distance is on
   * `flow` (to the nearest standing survivor) for every zombie: goo hunters and loner-stalking
   * specials chase a standing survivor too, so `flow` is never more than their own field says.
   * A culled horde walker is owed back: to its own wave if that is still draining (any phase: it
   * was committed), else to a team-sourced requeue wave ahead of the team, but only in BUILD_UP/
   * SUSTAIN or a holdout (in FADE/RELAX a finished mob that was outrun stays outrun). Ambient and
   * wanderers are not owed. A culled special frees its slot on the next count; no cooldown (it
   * never got to attack), and specials spawn 9..28 tiles out, so a cull-respawn loop needs the
   * team to outrun them again. Cost: at most one sight test per standing survivor per far zombie.
   */
  private cullStragglers(zs: Zombie[]): void {
    const C = DIRECTOR.cull,
      stand = this.standing(),
      watch = this.watchers();
    // A holdout with spawn zones places its flood further out on purpose, and the team is not moving: nothing to outrun.
    if (!stand.length || ((this.holdout >= 0 || this.escape) && this.hs.zone.length)) return;
    const downed = watch.filter((p) => p.st === PSTATE.DOWN),
      g2 = C.downGuard * C.downGuard;
    let owed = 0,
      culled = 0;
    for (const z of zs) {
      if (z.dormant || z.climb || isBoss(z.type) || z.sit || z.keep || z.hp <= 0) continue;
      if (this.flow[this.nodeOf(z)] <= C.tiles || this.inSight(z.x, z.y, z.z, watch)) continue;
      // Zombies near a downed survivor left behind stay: they are that survivor's problem, not stragglers.
      if (downed.some((p) => (p.x - z.x) ** 2 + (p.z - z.z) ** 2 + (p.gy - z.y) ** 2 < g2))
        continue;
      this.zombies.delete(z.id);
      culled++;
      if (!z.wave) continue;
      const own = this.waves.find((w) => w.id === z.wave);
      if (own) {
        own.left++;
        owed++;
        continue;
      }
      if (this.holdout < 0 && this.phase !== Phase.BUILD_UP && this.phase !== Phase.SUSTAIN)
        continue;
      let rq = this.waves.find((w) => w.requeue);
      if (!rq) {
        this.spawnWave(0, { side: 1 });
        rq = this.waves[this.waves.length - 1];
        rq.requeue = true;
      }
      rq.left++;
      owed++;
    }
    if (DIRECTOR_DEBUG && culled)
      console.log(
        `[director ${this.code}] t=${this.time.toFixed(1)} culled ${culled} stragglers, ${owed} requeued`,
      );
  }

  private updatePlayers(dt: number): void {
    const all = [...this.players.values()];
    // Down, grabbed or dead: hands off the mounted gun.
    for (const p of all) if (p.mount >= 0 && (p.st !== PSTATE.ALIVE || p.pinned)) this.letGo(p);
    // Status timers: back up from a knockdown, out from under a sheet.
    for (const p of all) {
      if (p.kdT > 0 && (p.kdT -= dt) <= 0) p.kdT = 0;
      if (p.sheetT > 0 && (p.sheetT -= dt) <= 0) {
        p.sheetT = 0;
        this.events.push(['sheet', p.id, 0, 0]);
      }
      // Espresso wears off (it is lost with a down); a hold on a switch ends with whatever stops their hands.
      if (p.buzzT > 0 && ((p.buzzT -= dt) <= 0 || p.st !== PSTATE.ALIVE)) p.buzzT = 0;
      if (p.using >= 0 && (p.st !== PSTATE.ALIVE || p.pinned || p.kdT > 0)) p.using = -1;
    }
    // A Night Nurse slows (or stops) every revive while her IV bags last (BossDef.reviveMul).
    const revMul = this.reviveMul();
    const revived = new Set<number>();
    this.revivers.clear();
    for (const p of all) {
      if (p.st !== PSTATE.ALIVE || !p.reviving || p.kdT > 0) continue;
      const tg = this.players.get(p.reviving);
      if (
        !tg ||
        tg.st !== PSTATE.DOWN ||
        Math.hypot(tg.x - p.x, tg.z - p.z) > PLAYER.useRange + 0.8 ||
        Math.abs(tg.gy - p.gy) > REACH_DY
      )
        continue;
      if (revived.has(tg.id)) continue;
      revived.add(tg.id);
      this.revivers.set(p.id, tg.id);
      tg.revNeed = PLAYER.reviveTime;
      tg.revT += dt * revMul * this.useMul(p);
      if (tg.revT >= tg.revNeed) {
        this.standUp(tg);
        p.reviving = 0;
        this.events.push(['revived', tg.id, p.id]);
      }
    }
    for (const p of all) {
      // Gummy Vitamins: health trickling back while on your feet (going down wastes the rest).
      if (p.regen > 0) {
        if (p.st !== PSTATE.ALIVE) p.regen = 0;
        else {
          const give = Math.min(p.regen, p.regenRate * dt);
          p.regen -= give;
          p.hp = Math.min(PLAYER.hp, p.hp + give);
        }
      }
      if (p.st === PSTATE.DOWN) {
        // Solo self-revive: progress on your own, bleeding as usual.
        const self = !revived.has(p.id) && this.players.size === 1 && p.selfRev > 0;
        if (self) {
          const need = PLAYER.reviveTime * PLAYER.selfReviveMul;
          if (p.revNeed !== need) {
            p.revNeed = need;
            p.revT = 0;
          } // a teammate's progress (they left) doesn't carry over
          p.revT += dt * revMul;
          p.hp -= PLAYER.bleedRate * dt;
          if (p.revT >= p.revNeed && p.hp > 0) {
            p.selfRev--;
            this.standUp(p);
            this.events.push(['revived', p.id, p.id]);
            continue;
          }
        } else if (!revived.has(p.id)) {
          p.revT = 0;
          p.hp -= PLAYER.bleedRate * dt;
        }
        if (p.hp <= 0) this.killPlayer(p);
      } else if (p.st === PSTATE.DEAD) {
        p.respawnT -= dt;
        if (p.respawnT <= 0) {
          const stand = this.standing();
          const mate = stand.find((q) => !this.quests.riding(q));
          if (mate) this.rescue(p, mate);
          else if (stand.length) {
            const deck = this.deckFallback();
            if (deck) this.rescue(p, deck);
            else p.respawnT = 1;
          } else p.respawnT = 1;
        }
      }
    }
  }

  /** Back on their feet after a revive: weak, and one down closer to the last. */
  private standUp(p: Player): void {
    p.st = PSTATE.ALIVE;
    p.hp = 30;
    p.revT = 0;
    if (p.downs === this.rules.downs - 1) {
      this.events.push(
        ['last', p.id],
        ['msg', `${p.name} is on their last legs — get them a medkit!`],
      );
    }
  }

  /** A dead survivor rejoins beside `mate` (or a boarding-deck fallback if `mate` is riding) with a clean slate of downs. */
  private rescue(p: Player, mate: Player | { x: number; y: number; z: number; ry: number }): void {
    const isPlayer = 'id' in mate;
    const at =
      isPlayer && this.quests.riding(mate)
        ? (this.deckFallback() ?? { x: mate.x, y: mate.gy, z: mate.z, ry: mate.ry })
        : { x: mate.x, y: isPlayer ? mate.gy : mate.y, z: mate.z, ry: mate.ry };
    p.st = PSTATE.ALIVE;
    p.hp = 50;
    p.x = at.x;
    p.z = at.z;
    p.y = at.y;
    p.downs = 0;
    p.revT = 0;
    this.place(p);
    this.events.push(
      ['tp', p.id, r2(p.x), r2(p.z), at.ry, r2(p.y)],
      ['msg', `${p.name} is back in the fight!`],
    );
    p.freeAt = this.time + TP_GRACE;
  }

  private checkEnd(): void {
    if (!this.players.size || this.standing().length) return;
    // A lone survivor still getting themselves up isn't beaten yet.
    if (
      this.players.size === 1 &&
      [...this.players.values()].some((p) => p.st === PSTATE.DOWN && p.selfRev > 0)
    )
      return;
    this.state = 'lost';
    this.endTimer = this.checkpoint ? 6 : 9;
    this.events.push(['end', 0, this.kills, Math.round(this.time)]);
  }

  // ------------------------------------------------- survivor status (PSTATUS) and boss hooks (BossHost, server/bosses)
  /**
   * PlayerSnap[11]: survivor `p`'s ANIM bits as teammates see them. The client's own (torch, reload, meds) count only
   * while they are on their feet and not held; REVIVE is the server's, set while their revive is actually going.
   */
  private animOf(p: Player): number {
    const up = p.st === PSTATE.ALIVE && !(p.kdT > 0),
      busy = up && !p.pinned;
    // Rooted by an Under-Bed they still fight: teammates see them reload and scope (nothing else: no meds while held).
    const keep = busy
      ? ~(ANIM.REVIVE | (isCrouched(p) ? 0 : ANIM.CROUCH))
      : up && this.rooter(p)
        ? ANIM.TORCH | ANIM.RELOAD | ANIM.SCOPE
        : ANIM.TORCH;
    return (p.anim & keep) | (this.revivers.has(p.id) ? ANIM.REVIVE : 0);
  }
  /** PlayerSnap[16]: PSTATUS bits for survivor `p`. */
  statusOf(p: Player): number {
    let v = 0;
    if (p.kdT > 0) v |= PSTATUS.KNOCKED;
    if (p.sheetT > 0) v |= PSTATUS.SHEET;
    if (this.swallower(p)) v |= PSTATUS.SWALLOWED;
    if (this.rooter(p)) v |= PSTATUS.ROOTED;
    if (p.buzzT > 0) v |= PSTATUS.BUZZ;
    if (this.quests.carrying(p)) v |= PSTATUS.CARRY;
    if (this.quests.riding(p)) v |= PSTATUS.RIDE;
    return v;
  }
  /** The zombie rooting `p` to the spot (isRooter: an Under-Bed), if that is what holds them: they may still fight. */
  rooter(p: Player): Zombie | null {
    const z = p.pinned ? this.zombies.get(p.pinned) : undefined;
    return z && isRooter(z.type) ? z : null;
  }
  /** Going down or dying: up off the floor and out from under any sheet (the client hears it). */
  private clearStatus(p: Player): void {
    if (p.kdT > 0) {
      p.kdT = 0;
      this.events.push(['kd', p.id, 0]);
    }
    if (p.sheetT > 0) {
      p.sheetT = 0;
      this.events.push(['sheet', p.id, 0, 0]);
    }
  }
  /** The boss that has swallowed `p` (BossDef.swallows), if that is what holds them. */
  swallower(p: Player): Zombie | null {
    const z = p.pinned ? this.zombies.get(p.pinned) : undefined;
    return z && bossDef(z.type)?.swallows ? z : null;
  }
  /** Revive speed multiplier from live bosses (BossDef.reviveMul, multiplied). */
  private reviveMul(): number {
    let m = 1;
    for (const z of this.zombies.values()) {
      const f = bossDef(z.type)?.reviveMul;
      if (f) m *= Math.max(0, f(z));
    }
    return m;
  }
  /** A survivor's shove reached boss `z` (server/combat.ts onShove): its module's `shoved`, if any. */
  shoveBoss(z: Zombie, p: Player): void {
    bossDef(z.type)?.shoved?.(z, p, this);
  }
  /** A survivor's shove reached `z`: true if it is a module-driven special (server/specials) and its module dealt with it. */
  shoveSpecial(z: Zombie, p: Player): boolean {
    return !!specialDef(z.type)?.shovedSpecial?.(z, p, this);
  }
  /** Teammate `by` shoved the sheet off `q`. */
  clearSheet(q: Player, by: Player): void {
    if (!(q.sheetT > 0)) return;
    q.sheetT = 0;
    this.events.push(['sheet', q.id, 0, by.id]);
  }
  knockdown(p: Player, secs: number, sx: number, sz: number, push = 0): void {
    if (p.st !== PSTATE.ALIVE || p.pinned || this.state !== 'play' || !(secs > 0)) return;
    this.letGo(p);
    this.quests.drop(p);
    p.kdT = Math.max(p.kdT, secs);
    p.reviving = 0;
    this.events.push(['kd', p.id, r2(p.kdT)]);
    const dx = p.x - sx,
      dz = p.z - sz,
      d = Math.hypot(dx, dz);
    if (push > 0 && d > 0.01) this.knockback(p, (dx / d) * push, (dz / d) * push);
  }
  knockback(p: Player, vx: number, vz: number): void {
    this.events.push(['kb', p.id, r2(vx), r2(vz)]);
  }
  pull(p: Player, x: number, zz: number, speed: number, secs: number): void {
    if (p.st !== PSTATE.ALIVE || p.pinned || p.mount >= 0) return;
    this.events.push(['pull', p.id, r2(x), r2(zz), r2(speed), r2(secs)]);
  }
  sheet(p: Player, secs: number): void {
    if (p.st !== PSTATE.ALIVE || this.state !== 'play' || !(secs > 0)) return;
    p.sheetT = Math.max(p.sheetT, secs);
    this.events.push(['sheet', p.id, r2(p.sheetT), 0]);
  }
  hold(p: Player, x: number, y: number, zz: number): void {
    p.x = x;
    p.y = y;
    p.z = zz;
    this.place(p);
  }
  los(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
    return this.L.hasLOS(ax, ay, az, bx, by, bz, this.doors);
  }
  pathTiles(a: Pos3, b: Pos3, max: number): number {
    const src = this.nodeOf(a),
      dst = this.nodeOf(b);
    if (src === dst) return 0;
    return this.pathFrom(src, max)[dst];
  }
  /** Path tiles from node `src` out to `max` (INF beyond), in a shared field valid until the next pathTiles or pathFrom. */
  private pathFrom(src: number, max: number): Int16Array {
    const L = this.L,
      cap = this.listCap(Math.max(1, max | 0));
    if (this.ptField.length !== L.N || this.ptList.length < cap) {
      this.ptField = new Int16Array(L.N).fill(INF);
      this.ptList = new Int32Array(Math.max(cap, this.ptList.length));
      this.ptN = 0;
    }
    this.ptN = this.localField(src, max | 0, this.ptField, this.ptList, this.ptN);
    return this.ptField;
  }
  target(z: Zombie): Player | null {
    return this.pickTarget(z, this.nodeOf(z), ZTYPES[z.type], this.zc.players, null).tgt;
  }
  chase(z: Zombie, dt: number, mult = 1, target?: Player): Player | null {
    const c = this.zc,
      zn = this.nodeOf(z),
      T = ZTYPES[z.type];
    let tgt: Player | null, d: number, field: Int16Array;
    if (target && target.st !== PSTATE.DEAD) {
      tgt = target;
      d = Math.hypot(target.x - z.x, target.z - z.z, target.gy - z.y);
      field = this.fieldTo(target);
    } else {
      const pk = this.pickTarget(z, zn, T, c.players, null);
      tgt = pk.tgt;
      d = pk.d;
      field = pk.field;
    }
    if (!tgt) {
      z.st = ZSTATE.IDLE;
      return null;
    }
    c.dt = dt;
    c.z = z;
    c.T = T;
    c.zn = zn;
    c.tgt = tgt;
    c.d = d;
    c.field = field;
    c.hd = Math.hypot(tgt.x - z.x, tgt.z - z.z);
    c.level = Math.abs(tgt.gy - z.y) < REACH_DY;
    c.seen = -1;
    const sp = z.speed;
    z.speed = sp * mult;
    this.moveZombie(c);
    z.speed = sp;
    return tgt;
  }
  /** A path field toward survivor `p` alone (BossHost.chase with a target), rebuilt at most every 0.25 s per survivor. */
  private fieldTo(p: Player): Int16Array<ArrayBuffer> {
    let e = this.toFields.get(p.id);
    if (!e || e.f.length !== this.flow.length)
      this.toFields.set(p.id, (e = { f: new Int16Array(this.flow.length), at: -Infinity }));
    if (this.time - e.at >= 0.25) {
      this.L.distanceField([p.node], this.doors, e.f);
      e.at = this.time;
    }
    return e.f;
  }
  private toFields = new Map<number, { f: Int16Array<ArrayBuffer>; at: number }>();
  candidates(z: Zombie): Player[] {
    const list = this.standing();
    return this.sandbox ? this.sandbox.targets(z, list) : list;
  }
  benched(p: Player): boolean {
    return !!this.sandbox?.isBench(p);
  }
  moveBy(z: Zombie, dx: number, dz: number): void {
    this.L.moveSlide(z, dx, dz, ZTYPES[z.type].radius, this.doors);
  }
  face(z: Zombie, x: number, zz: number): void {
    z.ry = Math.atan2(-(x - z.x), -(zz - z.z));
  }
  spawn(type: number, x: number, y: number, zz: number, parent: Zombie | null = null): Zombie {
    const L = this.L,
      n = L.nodeAt(x, y, zz);
    let at: Pos3 = { x, y, z: zz };
    if (!L.inBounds(cellOf(x), cellOf(zz)) || L.blocked(n, this.doors)) at = this.nearestOpen(at);
    else at.y = L.heightAt(n, x, zz);
    const zb = this.spawnZombie(type, at.x, at.y, at.z, false, parent);
    if (parent?.dbg) zb.dbg = true;
    return zb;
  }
  spawnCommons(n: number, x: number, y: number, zz: number, parent: Zombie | null = null): number {
    const L = this.L;
    let made = 0;
    for (let i = 0; i < n * 4 && made < n; i++) {
      const a = rand(0, Math.PI * 2),
        r = i < n ? rand(0.3, 1.2) : rand(0.6, 2.2),
        px = x + Math.cos(a) * r,
        pz = zz + Math.sin(a) * r;
      if (!L.inBounds(cellOf(px), cellOf(pz))) continue;
      const node = L.nodeAt(px, y, pz);
      if (L.blocked(node, this.doors)) continue;
      const py = L.heightAt(node, px, pz);
      if (
        Math.abs(py - y) > REACH_DY ||
        L.boxBlocked(px, py, pz, ZTYPES[ZT.WALKER].radius, this.doors)
      )
        continue;
      const zb = this.spawnZombie(this.commonType(), px, py, pz);
      if (parent?.dbg) zb.dbg = true;
      made++;
    }
    return made;
  }
  miniHorde(size: number, x: number, y: number, zz: number): void {
    this.spawnWave(this.mobSize(size), { noise: this.nodeOf({ x, y, z: zz }) });
  }
  remove(z: Zombie): void {
    if (!this.zombies.delete(z.id)) return;
    this.heaves.delete(z.id);
    for (const p of this.players.values()) if (p.pinned === z.id) this.unpin(p, z);
    if (SLOTTED(z.type) && !z.dbg) this.specialGone(z.type);
  }
  corpses(): readonly Corpse[] {
    const list = this.corpseList;
    while (list.length && list[0].t < this.time - 10) list.shift();
    return list;
  }
  takeCorpse(c: Corpse): void {
    const i = this.corpseList.indexOf(c);
    if (i >= 0) this.corpseList.splice(i, 1);
  }
  fx(z: Zombie, fx: number, x: number, y: number, zz: number, a = 0, b = 0): void {
    this.events.push(['bfx', z.id, fx, r2(x), r2(y), r2(zz), r2(a), r2(b)]);
  }
  msg(text: string): void {
    this.events.push(['msg', text]);
  }
  hp(type: number, share = 1): number {
    return bossHp(type, this.fighting(), this.difficulty, share);
  }
  arena(z: Zombie): BossArena | null {
    return this.stepArena?.zid === z.id ? this.stepArena.arena : null;
  }
  alert(x: number, y: number, zz: number, radius: number): void {
    this.alertNear(x, y, zz, radius);
  }
  helpers(p: Player): number {
    return this.pinHelpers(p, [...this.players.values()]);
  }
  stagger(z: Zombie, secs: number, vx: number, vz: number): void {
    if (isBoss(z.type) || z.hp <= 0 || !(secs > 0) || z.stun > secs) return;
    z.dormant = false;
    z.stun = secs;
    z.st = ZSTATE.STAGGER;
    z.vx = vx;
    z.vz = vz;
  }
  openSpot(x: number, y: number, zz: number): Pos3 {
    return this.nearestOpen({ x, y, z: zz });
  }
  flee(z: Zombie, dt: number, mult = 1): void {
    this.backOff(z, mult, dt);
  }
  dropLoot(kind: LootKind, x: number, y: number, zz: number): number {
    const s = this.nearestOpen({ x, y, z: zz });
    const id = this.nextDrop++;
    this.drops.set(id, { id, kind, x: s.x, y: s.y, z: s.z });
    this.events.push(['drop', id, kind, r2(s.x), r2(s.y), r2(s.z)]);
    return id;
  }
  riding(p: Player): boolean {
    return this.quests.riding(p);
  }
  bubbleZombie(z: Zombie, p: Player): void {
    if (isBoss(z.type) || z.hp <= 0) {
      if (z.hp > 0) z.slowUntil = Math.max(z.slowUntil ?? 0, this.time + 2.0);
      return;
    }
    if (z.st === ZSTATE.BUBBLE) return;
    if (!isCommon(z.type) && (z.bubbleGrace ?? 0) > this.time) return;
    z.dormant = false;
    if (z.sit) this.wakeWeeper(z, p);
    if (z.climb) {
      const end = z.climb.progress < 0.5 ? z.climb.link.foot : z.climb.link.land;
      z.x = end.x;
      z.y = end.y;
      z.z = end.z;
      z.climb = undefined;
    }
    if (p.pinned === z.id) this.unpin(p, z);
    else {
      for (const q of this.players.values()) if (q.pinned === z.id) this.unpin(q, z);
    }
    if (z.type === ZT.PUFFER) z.sp = Math.max(z.sp, PUFFER.shoveGrace);
    if (z.type === ZT.CHARGER && (z.st === ZSTATE.CHARGE || z.st === ZSTATE.WINDUP))
      z.sp = Math.max(z.sp, CHARGER.cooldown);
    if (
      (z.type === ZT.LEAPER || z.type === ZT.PIGGYBACK) &&
      (z.st === ZSTATE.LEAP || z.st === ZSTATE.WINDUP)
    )
      z.leapCd = Math.max(z.leapCd, z.type === ZT.PIGGYBACK ? PIGGY.leapCd : LEAPER.cooldown);
    z.st = ZSTATE.BUBBLE;
    z.bubble = isCommon(z.type) ? BUBBLE.commonSecs : BUBBLE.specialSecs;
    z.stun = 0;
    z.vx = z.vz = 0;
  }
  addDuck(x: number, y: number, zz: number, yaw: number, by: Player, w: number): void {
    if (this.ducks.length >= 2) this.popDuck(this.ducks.shift()!);
    const c = this.nearestOpen({ x, y, z: zz });
    const node = this.nodeOf(c);
    const field = new Int16Array(this.L.N);
    this.L.distanceField([node], this.doors, field);
    this.ducks.push({
      id: this.nextDuck++,
      x: c.x,
      y: c.y,
      z: c.z,
      yaw,
      t: DUCK.time,
      by: by.id,
      w,
      node,
      field,
    });
    this.alertNear(c.x, c.y, c.z, DUCK.wake);
  }
  splashCone(p: Player, wp: WeaponDef, e: [number, number, number] | null): void {
    const fx = -Math.sin(p.ry),
      fz = -Math.cos(p.ry);
    const cosMin = Math.cos(SPLASH.coneHalf);
    const splashIdx = WEAPONS.findIndex((w) => w.id === 'splash');
    for (const z of [...this.zombies.values()]) {
      if (z.hp <= 0 || Math.abs(z.y - p.gy) > SPLASH.dy) continue;
      const dx = z.x - p.x,
        dz = z.z - p.z,
        d = Math.hypot(dx, dz);
      if (d > wp.range || d < 0.01) continue;
      if ((dx * fx + dz * fz) / d < cosMin) continue;
      if (!this.L.hasLOS(p.x, p.gy + 0.9, p.z, z.x, z.y + 0.6, z.z, this.doors)) continue;
      if (isBoss(z.type)) {
        z.slowUntil = Math.max(z.slowUntil ?? 0, this.time + 1.2);
      } else {
        z.dormant = false;
        if (z.sit) this.wakeWeeper(z, p);
        if (z.st === ZSTATE.BUBBLE) {
          z.bubble = 0;
          if (!isCommon(z.type)) z.bubbleGrace = this.time + BUBBLE.grace;
        }
        for (const q of this.players.values()) if (q.pinned === z.id) this.unpin(q, z);
        if (z.type === ZT.CHARGER && (z.st === ZSTATE.CHARGE || z.st === ZSTATE.WINDUP))
          z.sp = Math.max(z.sp, CHARGER.cooldown);
        if (
          (z.type === ZT.LEAPER || z.type === ZT.PIGGYBACK) &&
          (z.st === ZSTATE.LEAP || z.st === ZSTATE.WINDUP)
        )
          z.leapCd = Math.max(z.leapCd, z.type === ZT.PIGGYBACK ? PIGGY.leapCd : LEAPER.cooldown);
        z.stun = Math.max(z.stun, SPLASH.stun);
        z.st = ZSTATE.STAGGER;
        z.vx = (dx / d) * SPLASH.push;
        z.vz = (dz / d) * SPLASH.push;
        z.wetPush = this.time + SPLASH.wetPush;
        z.wetBy = p.id;
      }
      const dmg = wp.dmg > 0 ? Math.max(1, wp.dmg * Math.max(0.4, 1 - (d / wp.range) * 0.5)) : 0;
      if (dmg > 0)
        this.damageZombie(z, dmg, p, false, { kind: 'other', sx: p.x, sz: p.z, w: splashIdx });
    }
    for (let i = this.puddles.length - 1; i >= 0; i--) {
      const pd = this.puddles[i];
      if (Math.abs(pd.y - p.gy) > SPLASH.dy) continue;
      const dx = pd.x - p.x,
        dz = pd.z - p.z,
        d = Math.hypot(dx, dz);
      if (
        d <= wp.range + pd.r &&
        (d < 0.1 || (dx * fx + dz * fz) / d >= cosMin) &&
        this.L.hasLOS(p.x, p.gy + 0.9, p.z, pd.x, pd.y + 0.3, pd.z, this.doors)
      ) {
        this.puddles.splice(i, 1);
        this.events.push(['wash', 0, pd.id]);
      }
    }
    for (let i = this.fires.length - 1; i >= 0; i--) {
      const f = this.fires[i];
      if (Math.abs(f.y - p.gy) > SPLASH.dy) continue;
      const dx = f.x - p.x,
        dz = f.z - p.z,
        d = Math.hypot(dx, dz);
      if (
        d <= wp.range + f.r &&
        (d < 0.1 || (dx * fx + dz * fz) / d >= cosMin) &&
        this.L.hasLOS(p.x, p.gy + 0.9, p.z, f.x, f.y + 0.3, f.z, this.doors)
      ) {
        this.fires.splice(i, 1);
        this.events.push(['wash', 1, f.id]);
      }
    }
    for (const q of this.players.values()) {
      if (Math.abs(q.gy - p.gy) > SPLASH.dy) continue;
      const dx = q.x - p.x,
        dz = q.z - p.z,
        d = Math.hypot(dx, dz);
      if (
        d <= wp.range &&
        (d < 0.1 || (dx * fx + dz * fz) / d >= cosMin) &&
        this.L.hasLOS(p.x, p.gy + 0.9, p.z, q.x, q.gy + 0.9, q.z, this.doors)
      )
        this.goo.delete(q.id);
    }
    if (e) this.traps.shot(p, e[0], e[1], e[2], wp.range);
  }
  quietSpike(amount: number, x?: number, y?: number, zz?: number): void {
    this.quests.addNoise(amount, x, y, zz);
  }
  private checkWetDrown(z: Zombie, dx: number, dz: number): boolean {
    const sp = Math.hypot(dx, dz);
    if (sp < 0.001) return false;
    const probe = Math.max(0.65, ZTYPES[z.type].radius + 0.45);
    const nx = z.x + (dx / sp) * probe,
      nz = z.z + (dz / sp) * probe;
    const tx = cellOf(nx),
      tz = cellOf(nz);
    if (!this.L.inBounds(tx, tz)) return false;
    const lv = this.L.storeyOf(z.y);
    const nd = this.L.node(tx, tz, lv);
    const fl = this.L.def.floor[nd];
    let water = fl === F.WATER;
    if (!water && lv > 0 && fl === F.NONE && this.L.def.floor[this.L.node(tx, tz, 0)] === F.WATER) {
      water = true;
      for (let k = 1; k < lv; k++)
        if (this.L.def.floor[this.L.node(tx, tz, k)] !== F.NONE) {
          water = false;
          break;
        }
    }
    if (!water) return false;
    if (this.L.def.propCell[nd] || this.L.def.doorCell[nd] >= 0) return false;
    if (!this.L.hasLOS(z.x, z.y + 0.6, z.z, nx, z.y + 0.6, nz, this.doors)) return false;
    z.drownFrom = { x: z.x, y: z.y, z: z.z };
    z.x = nx;
    z.z = nz;
    if (lv > 0 && fl === F.NONE) z.y = 0;
    this.events.push(['splash', r2(z.x), r2(z.z), r2(z.y)]);
    z.drowned = true;
    const by = z.wetBy ? (this.players.get(z.wetBy) ?? null) : null;
    const splashIdx = WEAPONS.findIndex((w) => w.id === 'splash');
    this.damageZombie(z, z.hp + 1, by, false, { kind: 'other', w: splashIdx });
    return true;
  }
  /** HiderHost: the campaign position INTRO reads. */
  get campaignPos(): number {
    return this.pos;
  }

  // ------------------------------------------------- Testing Room hooks (server/sandbox.ts; dev servers only)
  /** Put survivor `p` at (x, y, z) facing `yaw`, as a dev jump does (their client snaps there). */
  teleport(p: Player, x: number, y: number, zz: number, yaw: number): void {
    if (p.pinned) this.unpin(p);
    this.letGo(p);
    const s = this.settle({ x, y, z: zz });
    p.x = s.x;
    p.y = s.y;
    p.z = s.z;
    p.ry = yaw;
    this.place(p);
    this.events.push(['tp', p.id, r2(p.x), r2(p.z), r2(yaw), r2(p.y)]);
    p.freeAt = this.time + TP_GRACE;
  }
  /** Begin the current step again with `patch` laid over it (Step.boss / bossAt, brute, horde), as a chapter's step would. */
  runStep(patch: Partial<Step>): void {
    const s = this.cur;
    if (!s) return;
    const keep: Partial<Step> = {};
    for (const k of Object.keys(patch) as (keyof Step)[])
      (keep as Record<string, unknown>)[k] = s[k];
    Object.assign(s, patch);
    try {
      this.beginStep();
    } finally {
      Object.assign(s, keep);
    }
  }
  /** Back on their feet with `hp` health (from down or dead), or just set their health. */
  setHealth(p: Player, hp: number): void {
    if (p.st !== PSTATE.ALIVE) {
      p.st = PSTATE.ALIVE;
      p.revT = 0;
      p.respawnT = 0;
      this.events.push(['revived', p.id, p.id]);
    }
    p.hp = Math.max(1, Math.min(PLAYER.hp, hp));
  }

  // ------------------------------------------------------------------- tick
  tick(dt: number): void {
    if (!this.sandbox) {
      this.advance(dt);
      if (this.tickN % SNAP_EVERY === 0) this.snapshot();
      return;
    }
    // Testing Room (server/sandbox.ts): its clock says how many fixed steps run this tick (time scale, pause,
    // single-step); bots act before each step and events are recorded after it. Snapshots keep their real-time cadence.
    for (let n = this.sandbox.steps(); n > 0; n--) {
      this.sandbox.preStep(dt);
      this.advance(dt);
      this.sandbox.record();
    }
    this.sandbox.record();
    if (this.sandbox.snapDue()) this.snapshot();
  }

  /** One fixed step of the world. */
  private advance(dt: number): void {
    this.tickN++;
    if (!this.players.size) return;
    this.time += dt;
    if (this.state === 'play') {
      if (this.dbgCalm)
        for (const z of [...this.zombies.values()]) if (!z.dbg) this.zombies.delete(z.id);
      for (const p of this.players.values()) if (!this.quests.riding(p)) this.place(p);
      this.updatePlayers(dt);
      this.updateHazards(dt);
      this.traps.update(dt, this.fires);
      this.bursts.update(dt);
      // Chapter 5: Under-Beds are put under their props as the team comes up (never by themselves in the Testing Room).
      if (!this.sandbox) this.hiders.update(dt);
      if (this.doors !== this.doorsSeen) this.doorsChanged();
      this.t.flow -= dt;
      if (this.t.flow <= 0) {
        this.t.flow = 0.25;
        this.recomputeFlow();
        this.recomputeFocus();
        this.recomputeMarks();
        this.recomputeWeeper();
        this.updateLoner(0.25);
        this.crowdIn = 4;
        this.heavyTick = this.tickN;
      }
      // The crowd fields a few ticks later, so their cost doesn't land on the same tick as the BFS fields.
      if (this.crowdIn > 0 && --this.crowdIn === 0) {
        this.recomputeCrowd();
        this.heavyTick = this.tickN;
      }
      this.stepVisibility();
      this.director(dt);
      this.updateZombies(dt);
      // Chapter 5's quest steps and vehicles (server/quests.ts); in the Testing Room too, for a step begun with 'quest'.
      this.quests.update(dt);
      // Testing Room: no objectives, no wipe (except active holdouts like 'quest ride').
      if (this.state === 'play' && (!this.sandbox || this.holdout >= 0)) this.updateQuest(dt);
      if (this.state === 'play' && !this.sandbox) this.checkEnd();
    } else {
      this.endTimer -= dt;
      if (this.endTimer <= 0) {
        if (this.state === 'won') {
          // On into a later part of the same chapter (5-1 into 5-2) the team keeps its kit; any other map starts fresh.
          const from = CHAPTERS[this.ch],
            next = nextChapter(this.ch),
            to = CHAPTERS[next];
          this.loadChapter(next);
          this.reset(false, false, !!from && !!to && to.no === from.no && to.part > from.part);
        } else this.reset(!!this.checkpoint);
      }
    }
  }

  private snapshot(): void {
    const p: PlayerSnap[] = [];
    for (const q of this.players.values()) {
      const row: PlayerSnap = [
        q.id,
        r2(q.x),
        r2(q.y),
        r2(q.z),
        r2(q.ry),
        r2(q.rx),
        Math.ceil(q.hp),
        q.st,
        q.w,
        packMeds(q.meds),
        r2(q.revT / q.revNeed),
        this.animOf(q),
        q.st !== PSTATE.DEAD ? 0 : Number.isFinite(q.respawnT) ? Math.ceil(q.respawnT) : -1,
        Math.ceil(q.armor),
        packThrowables((wi) => q.thr[wi] ?? 0),
        q.mount ?? -1,
        this.statusOf(q),
      ];
      const patient = this.revivers.get(q.id);
      if (patient !== undefined) row.push(patient);
      p.push(row);
    }
    // Each zombie goes in full, or as an [id] stub (see ZombieWire) when it has not changed since it was last
    // sent, or when it is far from every survivor and this is not its turn. A state change always goes out at once.
    const z: ZombieWire[] = [];
    const farTurn = this.snapN++ % SNAP_FAR_EVERY === 0,
      far2 = SNAP_FAR * SNAP_FAR;
    for (const q of this.zombies.values()) {
      const n: ZombieSnap = [
        q.id,
        q.type,
        r2(q.x),
        r2(q.z),
        Math.round(q.ry * 10) / 10,
        q.st,
        r2(q.y),
      ];
      const aux = zombieAux(q);
      if (aux) n.push(aux);
      const o = q.sent;
      // A boss's act or flags changing (shared/bosses.ts aux) goes out at once, like a state change.
      if (!this.snapAll && o && o[1] === n[1] && o[5] === n[5] && (o[7] ?? 0) === (n[7] ?? 0)) {
        let skip = o[2] === n[2] && o[3] === n[3] && o[4] === n[4] && o[6] === n[6];
        if (!skip && !farTurn) {
          skip = true;
          for (const pl of this.players.values())
            if ((pl.x - q.x) ** 2 + (pl.z - q.z) ** 2 < far2) {
              skip = false;
              break;
            }
        }
        if (skip) {
          z.push([q.id]);
          continue;
        }
      }
      q.sent = n;
      z.push(n);
    }
    this.snapAll = false;
    const msg: SnapMsg = {
      t: 's',
      st: this.state,
      g: this.doors,
      ho: this.holdout >= 0 ? Math.ceil(this.holdout) : -1,
      gt: this.holdout >= 0 && this.hs.stall ? this.gateSnap() : undefined,
      q: this.step,
      qc: this.collected + this.quests.delivered,
      qx: this.quests.snap(),
      vh: this.quests.vh(),
      dk: this.ducks.length
        ? this.ducks.flatMap((d) => [d.id, r2(d.x), r2(d.z), r2(d.y), r2(d.yaw)])
        : undefined,
      p,
      z,
      ev: this.events,
    };
    if (!this.late.size) this.broadcast(msg);
    else {
      // Late joiners get their own copy with their catch-up events first.
      const s = JSON.stringify(msg),
        extra = this.catchUp(),
        mine = extra.length ? JSON.stringify({ ...msg, ev: [...extra, ...this.events] }) : s;
      for (const q of this.players.values())
        if (q.ws.readyState === 1) q.ws.send(this.late.has(q.id) ? mine : s);
      this.late.clear();
    }
    this.events = [];
  }
}
