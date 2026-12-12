// What the server tells us about everyone else: teammates (from the roster and player snapshots) and
// zombies (zombie snapshots, deaths, holds), eased between snapshots and drawn as chibis, with the
// crowd's voices. main.ts owns the event handling and calls through here.
import { impulseAt } from './realism/pulse';
import { Pace } from './realism/carriage';
import { Collapse } from './realism/collapse';
import { Care } from './realism/care';
import { GUN_Z } from './realism/grasp';
import type { Mounts } from './mounts';
import * as pc from 'playcanvas';
import {
  PLAYER,
  WEAPONS,
  ZTYPES,
  ZT,
  ZSTATE,
  SLEEP_ACT,
  PSTATE,
  PSTATUS,
  SURVIVORS,
  ANIM,
  MEDS,
  animMed,
  isCommon,
  isBoss,
  isPillow,
  BUBBLE,
  PIGGY,
} from '../../shared/constants';
import { isIndoor, type Level } from '../../shared/level';
import type { PlayerSnap, RosterEntry, ZombieSnap } from '../../shared/protocol';
import { SNORER } from '../../shared/bosses';
import {
  Chibi,
  ActionTag,
  survivorLook,
  zombieLook,
  nameTag,
  type ChibiLook,
  type Pose,
} from './chibi';
import { type Gun, handledGun, pulse, articulate } from './realism/gear';
import { app, setMateTorches, MATE_TORCHES, type MateTorch } from './gfx';
import { Sight } from './sight';
import type { FX } from './fx';
import type { Sfx } from './audio';
import type { Hud } from './hud';
import type { V3 } from './shots';
import { t } from './i18n';

type Figure = Omit<Mate, 'tag' | 'actTag'>;
type LocalPose = SelfView & {
  st: number;
  status: number;
  pitch: number;
  mount: number;
  weapon: number;
  shoveRest: number;
  healT: number;
  reloadT: number;
};
export interface Mate {
  id: number;
  name: string;
  look: number;
  /** Shirt colour as CSS, for the name tag and HUD. */ color: string;
  chibi: Chibi;
  tag: pc.Entity;
  care?: Care;
  carried: Gun | null;
  gun: pc.Entity | null;
  gunW: number;
  /** At the shoulder, holding `gun`: tilted by `tilt`, their look pitch while the gun is up (eased back to level when not). */
  gunPivot: pc.Entity;
  tilt: number;
  x: number;
  y: number;
  z: number;
  ry: number;
  tx: number;
  ty: number;
  tz: number;
  tr: number;
  hp: number;
  st: number;
  respawn: number;
  rev: number;
  speed: number;
  pace: Pace;
  /** Seconds left of the close-in swing pose, and swings seen so far (alternating cuts use it). */ swing: number;
  swings: number;
  /** Seconds left of a throw (MATE_TOSS) and of a shove (MATE_SHOVE); a gun's kick from its last shot (1 -> 0). */
  toss: number;
  shove: number;
  kick: number;
  /** Body drawn (not swallowed by the fog); the name tag shows regardless. */ near: boolean;
  /** Mounted gun they man (ChapterDef.mounts index, -1 = none) and their look pitch (the gun follows both). */ mount: number;
  pitch: number;
  /** Look pitch eased toward `pitch`, for their flashlight beam (so it sweeps instead of hopping each snapshot). */ aim: number;
  /** PSTATUS bits (PlayerSnap[16]): knocked flat, under a sheet, swallowed (not drawn). */ status: number;
  /** ANIM bits they send (PlayerSnap[11]): torch on, reloading, healing, reviving. */ anim: number;
  /** What their hands are busy with (ACT), the weapon or med it is for, seconds since it began, and the tag over their head that shows it. */
  act: number;
  actW: number;
  actT: number;
  actTag: ActionTag;
}
/** A teammate's hands-busy action, from their ANIM bits. */
export const ACT = { NONE: 0, RELOAD: 1, HEAL: 2, REVIVE: 3 } as const;
const actOf = (a: number): number =>
  a & ANIM.REVIVE ? ACT.REVIVE : a & ANIM.HEAL ? ACT.HEAL : a & ANIM.RELOAD ? ACT.RELOAD : ACT.NONE;
const ACT_POSE: Pose[] = ['aim', 'reload', 'heal', 'revive'];
/** Bar colours: reload yellow, meds pink, revive green (as on the HUD). */
const ACT_COLOR = [0xffffff, 0xffd43b, 0xff7eb6, 0x6be675];
/** A teammate's reload or patching-up is heard within this many metres. */
const ACT_HEAR = 20;
/** `y`/`ty`: the floor height it stands on (shown / latest snapshot); `sfxT`: alarm-ring timer; `vox`: seconds until a special's next presence cue. */
export interface Zed {
  id: number;
  type: number;
  chibi: Chibi;
  impulse?: { x: number; z: number; time: number; force: number };
  x: number;
  y: number;
  z: number;
  ry: number;
  tx: number;
  ty: number;
  tz: number;
  tr: number;
  st: number;
  sfxT: number;
  vox: number;
  /** Bosses: ZombieSnap[7] (shared/bosses.ts packAux: act and flags); 0 otherwise. */ aux: number;
  /** The Snorer, once BFX.SNORE_OFF has come (bosses.ts sets it): the yaw he rolls off toward and for how many seconds. */ rollOff?: [
    number,
    number,
  ];
  /** Drawn last frame (not fog-hidden, not behind a wall), posed last frame (on screen), and seconds of animation skipped while asleep far off (see update). */ shown: boolean;
  seen: boolean;
  idleT: number;
  /** Behind walls (see `hide`): hidden now, the last time a sight line reached it, and when to look again (seconds, update's `time`). */ walled: boolean;
  sawT: number;
  lookT: number;
}
interface Corpse {
  fall?: Collapse;
  boss?: boolean;
  chibi: Chibi;
  t: number;
  vx: number;
  vz: number;
  x: number;
  y: number;
  z: number;
  scale: number;
  /** The Snorer: seconds he rolls away for before he pops (he keeps his pose and turns over and over). */ roll?: number;
}

/** You, as the remotes see you: where you stand (`y` feet, `gy` floor) and face. */
export interface SelfView {
  id: number;
  x: number;
  y: number;
  z: number;
  gy: number;
  yaw: number;
}
/** The listener for a frame: the camera (position and rotation), the floor under it, and the level. */
export interface RemotesView {
  mounts: Mounts;
  cam: V3 & { rot: pc.Quat };
  listenY: number;
  level: Level;
}

export interface RemotesDeps {
  fx: FX;
  sfx: Sfx;
  hud: Hud;
  /** Your own state (read only). */
  me: SelfView;
  /** On the offline shooting range (no first-sight tips there). */
  inRange: () => boolean;
}

const RAD = 180 / Math.PI;
/** How far a teammate's gun (and arms) tilt with their look pitch, radians: past this the pose stops reading as aiming. */
const AIM_TILT_UP = 1.1,
  AIM_TILT_DOWN = -1.0;
/**
 * A teammate's close-in swing, as everyone else sees it: one pose at progress `k` (0..1): the gun pivot's yaw
 * (radians, + turns the business end to their left) and the weapon's pitch on it (degrees, + tips it up; 55 is
 * how it is carried).
 */
type MateSwingKey = [k: number, yaw: number, pitch: number];
const CARRIED = 55;
const MATE_SWINGS: Partial<
  Record<string, { secs: number; keys: MateSwingKey[]; alt?: MateSwingKey[] }>
> = {
  // Bonk Bat: a flat baseball swing. Wound up over the right shoulder, levelled out front, swept round to the left.
  bat: {
    secs: 0.46,
    keys: [
      [0, 0, CARRIED],
      [0.22, -1.4, 80],
      [0.5, 0, 6],
      [0.68, 1.5, 18],
      [0.8, 1.75, 50],
      [1, 0, CARRIED],
    ],
  },
  // Snip-Snap: quick diagonal cuts that alternate (as in first person): forehand top right to bottom left, then
  // backhand bottom left to top right.
  machete: {
    secs: 0.3,
    keys: [
      [0, 0, CARRIED],
      [0.2, -0.9, 85],
      [0.55, 0.9, -25],
      [1, 0, CARRIED],
    ],
    alt: [
      [0, 0, CARRIED],
      [0.2, 1.0, -15],
      [0.55, -0.8, 80],
      [1, 0, CARRIED],
    ],
  },
};
/** A teammate's throw (s), and the part of it spent with the arm drawn back. */
const MATE_TOSS = 0.4,
  TOSS_BACK = 0.3;
/** A teammate's shove (s). */
const MATE_SHOVE = 0.3;
const _msw: MateSwingKey = [0, 0, 0];
/** The swing pose at progress `k`, eased between the two keys around it (into `_msw`). */
function mateSwingPose(keys: MateSwingKey[], k: number): MateSwingKey {
  let i = 1;
  while (i < keys.length - 1 && keys[i][0] < k) i++;
  const a = keys[i - 1],
    b = keys[i],
    u = Math.min(1, Math.max(0, (k - a[0]) / (b[0] - a[0] || 1))),
    e = u * u * (3 - 2 * u);
  _msw[1] = a[1] + (b[1] - a[1]) * e;
  _msw[2] = a[2] + (b[2] - a[2]) * e;
  return _msw;
}
const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
const lerpAngle = (a: number, b: number, k: number) => {
  const d = ((((b - a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
  return a + d * k;
};
/** Chibis farther than this past the fog's far distance are fully fogged: not drawn (m). */
const FOG_CULL = 2;
/** Spare zombie chibis kept per look for reuse (a Big Hold On spawns and kills hundreds). */
const POOL_MAX = 40;
/** Asleep zombies farther than this (m) are posed at ASLEEP_HZ instead of every frame. */
const ASLEEP_FAR = 18,
  ASLEEP_HZ = 12;
/**
 * Zombies behind walls (sight.ts) are neither posed nor drawn. In sight, one is looked at again every WALL_LOOK s and
 * only hidden once no sight line has reached it for WALL_GRACE s; hidden, it is looked at every WALL_EVERY frames.
 * Within WALL_NEAR m it is always drawn. Its sight lines go to its head, middle and feet and to either side of it,
 * WALL_SIDE m wider than its body: one about to step out from behind a corner is drawn a little early.
 * Signature bosses are always drawn. `?occ=off`: none hidden (to compare).
 */
const WALL_LOOK = 0.2,
  WALL_GRACE = 0.5,
  WALL_EVERY = 2,
  WALL_NEAR = 3,
  WALL_SIDE = 0.6;
/** Hide zombies behind walls (`?occ=off`, or `walls.on = false` from the console: never). */
export const walls = { on: new URLSearchParams(location.search).get('occ') !== 'off' };
// Indexed by ZSTATE.
const POSE: Pose[] = [
  'idle',
  'run',
  'attack',
  'stagger',
  'windup',
  'leap',
  'charge',
  'pin',
  'ring',
  'alert',
  'climb',
  'stagger', // ZSTATE.BUBBLE (11): held suspended in bubble orb
];
const SLEEP_POSE: Record<number, Pose> = {
  [SLEEP_ACT.SWAY]: 'idle',
  [SLEEP_ACT.DOZE]: 'doze',
  [SLEEP_ACT.RUB_EYES]: 'rubEyes',
  [SLEEP_ACT.ROAM]: 'shuffle',
};

function zombiePose(z: Zed): Pose {
  if (z.st !== ZSTATE.IDLE) return POSE[z.st] ?? 'idle';
  if (z.type === ZT.WEEPER) return 'sit';
  return isCommon(z.type) ? (SLEEP_POSE[z.aux] ?? 'idle') : 'idle';
}
/**
 * The first time each new kind of infected comes close, one line on how to deal with it (the campaign
 * introduces them one at a time, see shared/constants.ts INTRO). Once per page load.
 */
const TIPS: Record<number, string> = {
  [ZT.LEAPER]: 'New threat: Leaper — it pounces from range. Shove it or shoot it mid-crouch',
  [ZT.PUFFER]: 'New threat: Puffer — pop it from a distance: its goo calls a horde',
  [ZT.DROOLER]: 'New threat: Drooler — it spits goo pools. Keep moving',
  [ZT.CHARGER]: 'New threat: Charger — sidestep the rush and it stuns itself on the wall',
  [ZT.ALARM]: 'New threat: Alarm Clock — silence it before it rings out',
  [ZT.SNATCHER]:
    'New threat: Snatcher — it lassoes one of you from afar. Break line of sight, or free whoever it catches',
  [ZT.PIGGYBACK]:
    'New threat: Piggyback — it rides a survivor away from the team. Shove it off them',
  [ZT.WEEPER]:
    'You hear sobbing: a Weeper. Give her a wide berth and do not shoot her — or kill her fast',
  [ZT.TINPOT]:
    'New threat: Tinpot — its pots stop most of a bullet from the front. Shove it, flank it, or use a close-in weapon',
  [ZT.RAINCOAT]: 'New threat: Raincoat — fire does nothing to it',
  [ZT.UNDERBED]:
    'New threat: Under-Bed — it hides under cars and beds and grabs ankles. Shoot the slippers, or shove a caught teammate free',
  [ZT.HARDHAT]: 'New threat: Hardhat — its helmet shrugs off headshots. Aim for the body',
  [ZT.TOOTH_FAIRY]:
    'New threat: Tooth Fairy — shoves trip it and drop stolen items before it flees',
  [ZT.FLOATIE]: 'New threat: Pool Floatie — pops loud on death and bounces shoves back',
};

const _a: V3 = { x: 0, y: 0, z: 0 },
  _b: V3 = { x: 0, y: 0, z: 0 };
/** Teammates farther than this from the camera (m) do not light the world with their flashlight (the beam fades out by 30 m). */
const TORCH_SEE = 45;
/** Reused every frame: teammates' beams, and how far each starts from the camera, nearest first. */
const torchPool: (MateTorch & { d: number })[] = Array.from({ length: MATE_TORCHES }, () => ({
  x: 0,
  y: 0,
  z: 0,
  dx: 0,
  dy: 0,
  dz: 0,
  d: 0,
}));
const torches: (MateTorch & { d: number })[] = [];

export class Remotes {
  readonly mates = new Map<number, Mate>();
  readonly zeds = new Map<number, Zed>();
  /** Survivors currently held (pinned, lassoed, ridden): drawn staggered. */
  readonly pinned = new Set<number>();
  /** Zombie id -> survivor id it has hold of (from 'pin'), for the Snatcher's scarf and the Piggyback's ride. */
  readonly pinBy = new Map<number, number>();
  /** Awake infected within 22 m of the listener, for the horde murmur and tension bed (see main.ts `listen`). */
  threat = 0;
  private readonly corpses: Corpse[] = [];
  private readonly seenTypes = new Set<number>([ZT.WALKER, ZT.BRUTE]);
  private tinpotTipped = false;
  private groanT = 2;
  private lastSwipe = 0;
  /** Walls the zombies hide behind, for the level they were worked out for. */
  private sight: Sight | null = null;
  private sightOf: Level | null = null;
  private frame = 0;
  /** Zombies hidden behind walls last frame (for `?debug`). */
  walled = 0;

  constructor(private readonly deps: RemotesDeps) {}

  // ------------------------------------------------------------- teammates
  private reflected?: Figure;
  get hasDouble() {
    return !!this.reflected?.chibi.group.enabled;
  }
  private onlyIn = -1;
  private figure(r: Pick<RosterEntry, 'id' | 'look' | 'name'>): Figure {
    const chibi = new Chibi(survivorLook(r.look));
    chibi.manner(r.id);
    chibi.group.name = `mate-${r.id}`;
    const color = hex(SURVIVORS[r.look % SURVIVORS.length].shirt);
    chibi.group.enabled = false;
    app.root.addChild(chibi.group);
    const gunPivot = new pc.Entity('gun-pivot');
    gunPivot.setLocalPosition(0.1, 0.74, 0);
    chibi.root.addChild(gunPivot);
    return {
      id: r.id,
      name: r.name,
      look: r.look,
      color,
      chibi,
      carried: null,
      gun: null,
      gunW: -1,
      gunPivot,
      tilt: 0,
      x: 0,
      y: 0,
      z: 0,
      ry: 0,
      tx: 0,
      ty: 0,
      tz: 0,
      tr: 0,
      hp: 100,
      st: 0,
      respawn: 0,
      rev: 0,
      speed: 0,
      pace: new Pace(),
      swing: 0,
      swings: 0,
      toss: 0,
      shove: 0,
      kick: 0,
      near: true,
      mount: -1,
      pitch: 0,
      aim: 0,
      status: 0,
      anim: 0,
      act: 0,
      actW: 0,
      actT: 0,
    };
  }
  private addMate(r: RosterEntry): Mate {
    const base = this.figure(r),
      { chibi, color } = base;
    const tag = nameTag(r.name, color);
    tag.setLocalPosition(0, 1.72, 0);
    chibi.group.addChild(tag);
    const actTag = new ActionTag();
    actTag.entity.setLocalPosition(0, 2.12, 0);
    chibi.group.addChild(actTag.entity);

    const m: Mate = { ...base, tag, actTag };
    this.mates.set(r.id, m);
    return m;
  }

  /** The room's roster changed: drop teammates who left, add those who joined (not `myId`). */
  sync(list: RosterEntry[], myId: number): void {
    const ids = new Set(list.map((r) => r.id));
    for (const [id, m] of this.mates)
      if (!ids.has(id)) {
        m.chibi.dispose();
        this.mates.delete(id);
      }
    for (const r of list) if (r.id !== myId && !this.mates.has(r.id)) this.addMate(r);
  }

  /** Teammates' part of a snapshot (your own entry, `myId`, is skipped). */
  applyMates(list: PlayerSnap[], myId: number): void {
    for (const p of list) {
      const [id, x, y, z, ry, rx, hp, st, w, , rev, anim, respawn] = p;
      if (id === myId) continue;
      const m = this.mates.get(id);
      if (!m) continue;
      const fresh = !m.chibi.group.enabled && st !== PSTATE.DEAD;
      m.tx = x;
      m.ty = y;
      m.tz = z;
      m.tr = ry;
      m.hp = hp;
      m.st = st;
      m.rev = rev;
      m.respawn = respawn;
      m.mount = p[15] ?? -1;
      m.pitch = rx;
      m.status = p[16] ?? 0;
      m.anim = anim ?? 0;
      this.setAct(m, actOf(m.anim), m.anim & ANIM.HEAL ? animMed(m.anim) : w);
      if (fresh || Math.hypot(x - m.x, z - m.z) > 8 || Math.abs(y - m.y) > 2) {
        m.x = x;
        m.y = y;
        m.z = z;
        m.ry = ry;
        m.aim = rx;
      }
      m.chibi.group.enabled = st !== PSTATE.DEAD;
      this.equip(m, w);
    }
  }

  /** Teammate `m` swung close-in weapon `wi` (a 'shot' event): play the swing on their chibi. */
  swung(m: Figure, wi: number): void {
    m.swing = MATE_SWINGS[WEAPONS[wi]?.id]?.secs ?? 0.4;
    m.swings++;
  }
  /** Teammate `m` threw something (a 'shot' event with a throwable): the arm goes back and over. */
  tossed(m: Figure): void {
    // Drawn back to aim already: straight into the fling.
    m.toss = m.anim & ANIM.LOB ? MATE_TOSS * (1 - TOSS_BACK) : MATE_TOSS;
  }
  /** Teammate `m` shoved (a 'shove' event): both arms thrust out, with the whoosh where they stand. */
  shoved(m: Mate): void {
    m.shove = MATE_SHOVE;
    const { sfx, me } = this.deps;
    if (Math.hypot(m.x - me.x, m.y - me.gy, m.z - me.z) < ACT_HEAR) sfx.at(m.y).shove(m.x, m.z);
  }
  /** Teammate `m` fired a gun (a 'shot' event): it kicks back in their hands. */
  fired(m: Figure): void {
    m.kick = 1;
    if (m.carried && m.mount < 0) pulse(m.carried);
  }

  /** Teammate `m` started, finished or dropped a hands-busy action: cue its sound where they stand. */
  private setAct(m: Mate, act: number, what: number): void {
    if (act === m.act && what === m.actW) return;
    const { sfx, me } = this.deps;
    const near =
        m.st === PSTATE.ALIVE && Math.hypot(m.tx - me.x, m.ty - me.gy, m.tz - me.z) < ACT_HEAR,
      at = [m.tx, m.tz] as const;
    // A reload that ran its course (not cut short by a weapon swap) racks the gun.
    if (m.act === ACT.RELOAD && near && m.actT >= (WEAPONS[m.actW]?.reload ?? 1) * 0.75)
      sfx.at(m.ty).reloadDone(m.actW, at);
    m.act = act;
    m.actW = what;
    m.actT = 0;
    if (!near) return;
    if (act === ACT.RELOAD) sfx.at(m.ty).reload(what, at);
    else if (act === ACT.HEAL) sfx.at(m.ty).bandage(at);
  }

  /** What teammate `m` is busy with, for the team panel ('' = nothing). */
  actText(m: Mate): string {
    if (m.st !== PSTATE.ALIVE) return '';
    switch (m.act) {
      case ACT.RELOAD:
        return t('Reloading');
      case ACT.HEAL: {
        const med = MEDS[m.actW];
        return med ? `${med.icon} ${t(med.name)}` : '';
      }
      case ACT.REVIVE:
        return t('Reviving');
      default:
        return '';
    }
  }

  /** Teammate `pid` used a medical item: a puff of pink crosses on them. */
  healed(pid: number): void {
    const m = this.mates.get(pid);
    if (m?.chibi.group.enabled)
      this.deps.fx.burst({ x: m.x, y: m.y + 1.1, z: m.z }, 0xff7eb6, 6, 2.2, 0.1, true, 0.55, -1);
  }

  /** How far along teammate `m`'s action is (0..1): their reload or med by its time, a revive by the downed one's progress. */
  private actProgress(m: Figure): number {
    if (m.act === ACT.RELOAD) return m.actT / (WEAPONS[m.actW]?.reload || 1);
    if (m.act === ACT.HEAL) return m.actT / (MEDS[m.actW]?.time || 1);
    // Reviving: the nearest downed teammate's revive bar (yours is on your own HUD; then count the revive time).
    let best = -1,
      bd = PLAYER.useRange + 1;
    for (const o of this.mates.values()) {
      if (o === m || o.st !== PSTATE.DOWN) continue;
      const d = Math.hypot(o.x - m.x, o.z - m.z);
      if (d < bd) {
        bd = d;
        best = o.rev;
      }
    }
    return best >= 0 ? best : m.actT / PLAYER.reviveTime;
  }

  // --------------------------------------------------------------- zombies
  /** A zombie snapshot: add new ones, update targets, cue state changes, drop the ones gone. */
  applyZombies(list: ZombieSnap[], time: number): void {
    const { me, sfx, fx } = this.deps;
    const seen = new Set<number>();
    for (const zs of list) {
      const [id, type, x, z, ry, st] = zs,
        y = zs[6] ?? 0;
      seen.add(id);
      let zd = this.zeds.get(id);
      if (!zd) {
        const chibi = this.takeChibi(zombieLook(type, id));
        chibi.manner(id);
        chibi.group.name = `zed-${id}`;
        const sc = ZTYPES[type].scale;
        chibi.group.setLocalScale(sc, sc, sc);
        chibi.group.setPosition(x, y, z);
        zd = {
          id,
          type,
          chibi,
          x,
          y,
          z,
          ry,
          tx: x,
          ty: y,
          tz: z,
          tr: ry,
          st,
          sfxT: 0,
          vox: Math.random() * 3,
          shown: false,
          seen: false,
          idleT: 0,
          aux: 0,
          walled: false,
          sawT: -1e9,
          lookT: 0,
        };
        this.zeds.set(id, zd);
      }
      zd.tx = x;
      zd.ty = y;
      zd.tz = z;
      zd.tr = ry;
      zd.aux = zs[7] ?? 0;
      if (st !== zd.st) {
        if (zd.st === ZSTATE.BUBBLE) sfx.at(zd.y).bubblePop(zd.x, zd.z);
        const dist = Math.hypot(x - me.x, y - me.gy, z - me.z);
        if (st === ZSTATE.WINDUP) {
          if (type === ZT.CHARGER) {
            sfx.at(y).chargeTell(x, z);
            if (dist < 24) fx.poof({ x, y: y + 0.1, z }, 0xd8cfe8, 4, 0.22);
          } else if (type === ZT.DROOLER) sfx.at(y).gurgle(x, z);
          else if (type === ZT.SNATCHER) sfx.at(y).lasso(x, z);
          else if (type === ZT.WEEPER) sfx.at(y).weeperWarn(x, z);
          else if (isBoss(type)) sfx.at(y).bossWindup(type, x, z); // sound: bosses tell through their own cue (or 'bfx'), not the Leaper's
          else if (
            type !== ZT.UNDERBED &&
            type !== ZT.SNORER &&
            type !== ZT.HARDHAT &&
            type !== ZT.TOOTH_FAIRY &&
            type !== ZT.FLOATIE &&
            type !== ZT.SHEEP
          )
            sfx.at(y).leap(x, z); // never chapter 5/6 types without a lunge
        }
        if (st === ZSTATE.CHARGE) sfx.at(y).chargeGo(x, z);
        // Swipes: at most ~7 a second however big the crowd around you is.
        if (st === ZSTATE.ATTACK && dist < 14 && time - this.lastSwipe > 0.14) {
          this.lastSwipe = time;
          sfx.at(y).swipe(x, z);
        }
      }
      zd.st = st;
    }
    for (const [id, zd] of this.zeds)
      if (!seen.has(id)) {
        this.releaseChibi(zd.chibi);
        this.zeds.delete(id);
      }
  }

  /** Keep the source of an impact consistent across the squad. */
  kill(id: number, head: boolean, by = 0, time = 0, doors = 0): void {
    const { me, sfx, fx } = this.deps;
    const zd = this.zeds.get(id);
    if (!zd) return;
    if (zd.st === ZSTATE.BUBBLE) sfx.at(zd.y).bubblePop(zd.x, zd.z);
    this.zeds.delete(id);
    const source = by === me.id ? me : this.mates.get(by);
    const impulse = zd.impulse && time - zd.impulse.time < 0.46 ? zd.impulse : null;
    const dx = impulse?.x ?? (source ? zd.x - source.x : Math.sin(zd.ry)),
      dz = impulse?.z ?? (source ? zd.z - source.z : Math.cos(zd.ry)),
      d = Math.hypot(dx, dz) || 1;
    const s = ZTYPES[zd.type].scale;
    zd.chibi.visible = true;
    if (zd.type === ZT.SNORER) {
      // Done for: he does not pop where he lies, he rolls off (BFX.SNORE_OFF told bosses.ts which way and for how long; it left that on the Zed).
      const yaw = zd.rollOff?.[0] ?? zd.ry + Math.PI,
        secs = Math.max(0.6, zd.rollOff?.[1] ?? SNORER.off);
      this.corpses.push({
        chibi: zd.chibi,
        t: 0,
        vx: -Math.sin(yaw) * 3.2,
        vz: -Math.cos(yaw) * 3.2,
        x: zd.x,
        y: zd.y,
        z: zd.z,
        scale: s,
        roll: secs,
      });
      sfx.at(zd.y).pop(zd.x, zd.z, zd.type);
      return;
    }
    const rig = zd.chibi,
      dist = Math.hypot(zd.x - me.x, zd.y - me.gy, zd.z - me.z);
    if (dist > 48 && !rig.onScreen) {
      this.releaseChibi(rig);
    } else {
      while (this.corpses.length >= 18) {
        const i = this.corpses.findIndex((c) => !c.roll && (!c.chibi.onScreen || c.t > 2.4));
        const old = this.corpses.splice(Math.max(0, i), 1)[0];
        this.releaseChibi(old.chibi);
      }
      const speed = (0.75 + 0.431 * (impulse?.force ?? 0.68)) / d;
      const fall = rig.motion
        ? new Collapse(rig.motion, rig.root, {
            x: zd.x,
            y: zd.y,
            z: zd.z,
            yaw: zd.ry,
            scale: s,
            seed: id,
            high: head,
            lift: rig.group.getPosition().y - zd.y,
            vx: dx * speed,
            vz: dz * speed,
            level: this.sightOf ?? undefined,
            doors,
          })
        : undefined;
      rig.group.setLocalEulerAngles(0, zd.ry * RAD, 0);
      this.corpses.push({
        chibi: rig,
        t: 0,
        vx: fall ? 0 : dx * speed,
        vz: fall ? 0 : dz * speed,
        x: zd.x,
        y: zd.y,
        z: zd.z,
        scale: s,
        fall,
        boss: isBoss(zd.type),
      });
      if (!fall && !isPillow(zd.type)) fx.settle(zd, s * (head ? 1.22 : 1));
    }
    sfx.at(zd.y).pop(zd.x, zd.z, zd.type);
  }

  /** Survivor `pid` is held by zombie `zid`. */
  pin(pid: number, zid: number): void {
    this.pinned.add(pid);
    this.pinBy.set(zid, pid);
  }
  /** Survivor `pid` is free. */
  unpin(pid: number): void {
    this.pinned.delete(pid);
    for (const [zid, p] of this.pinBy) if (p === pid) this.pinBy.delete(zid);
  }

  /** Drop every zombie and corpse on screen, and every hold. */
  clear(): void {
    this.reflected?.chibi.dispose();
    this.reflected = undefined;
    this.onlyIn = -1;
    for (const z of this.zeds.values()) this.releaseChibi(z.chibi);
    this.zeds.clear();
    for (const c of this.corpses) this.releaseChibi(c.chibi);
    this.corpses.length = 0;
    this.pinned.clear();
    this.pinBy.clear();
    setMateTorches([]);
  }

  /** Spare zombie chibis by look: reused instead of building (and later destroying) a new one per spawn. */
  private readonly pool = new Map<ChibiLook, Chibi[]>();
  /** A zombie chibi for `look`, from the pool if one is spare: shown, in a fresh pose. */
  private takeChibi(look: ChibiLook): Chibi {
    const c = this.pool.get(look)?.pop();
    if (!c) return new Chibi(look, true); // drawn by the horde (see horde.ts), so not in the scene graph
    c.reset();
    c.visible = true;
    return c;
  }
  /** Done with a zombie chibi: hidden and kept for reuse (destroyed if that look's pool is full). */
  private releaseChibi(c: Chibi): void {
    let list = this.pool.get(c.look);
    if (!list) this.pool.set(c.look, (list = []));
    if (list.length >= POOL_MAX) {
      c.dispose();
      return;
    }
    c.visible = false;
    list.push(c);
  }

  /** Bullets bouncing off a Tinpot: say why, once. */
  tinpotTip(): void {
    if (this.tinpotTipped) return;
    this.tinpotTipped = true;
    this.deps.hud.feed(
      t("A Tinpot's front soaks up most of a bullet — shove it first, or hit it from behind"),
    );
  }

  private firstSight(z: Zed): void {
    const { me, hud } = this.deps;
    if (
      this.deps.inRange() ||
      Math.hypot(z.x - me.x, z.z - me.z) > (z.type === ZT.WEEPER ? 30 : 22)
    )
      return;
    this.seenTypes.add(z.type);
    if (TIPS[z.type]) hud.feed(t(TIPS[z.type]));
  }

  // ----------------------------------------------------------------- frame
  /**
   * Teammates' flashlights light the world as yours does: the nearest MATE_TORCHES to the camera that are on.
   * Like your own (main.ts updateCamera) a beam is out while they are down, and with them inside a boss.
   */
  private mateTorches(cam: V3): void {
    torches.length = 0;
    for (const m of this.mates.values()) {
      if (
        !m.chibi.group.enabled ||
        m.st !== PSTATE.ALIVE ||
        !(m.anim & ANIM.TORCH) ||
        m.status & PSTATUS.SWALLOWED
      )
        continue;
      // From just under their eye, the way they look (main.ts: your beam starts 0.1 m under the camera).
      const y = m.y + (m.anim & ANIM.CROUCH ? PLAYER.crouchEye : PLAYER.eye) - 0.1,
        d = Math.hypot(m.x - cam.x, y - cam.y, m.z - cam.z);
      if (d > TORCH_SEE) continue;
      let i = torches.length;
      if (i === MATE_TORCHES) {
        if (d >= torches[i - 1].d) continue;
        i--;
      } else torches.push(torchPool[i]);
      // Insertion into the short list, nearest first.
      const t = torches[i];
      for (; i > 0 && torches[i - 1].d > d; i--) torches[i] = torches[i - 1];
      torches[i] = t;
      const c = Math.cos(m.aim);
      t.x = m.x;
      t.y = y;
      t.z = m.z;
      t.d = d;
      t.dx = -Math.sin(m.ry) * c;
      t.dy = Math.sin(m.aim);
      t.dz = -Math.cos(m.ry) * c;
    }
    setMateTorches(torches);
  }

  private equip(m: Figure, w: number) {
    if (m.gunW !== w) {
      // The gun meshes are shared per weapon (see handledGun), so swapping only replaces a small entity.
      m.gun?.destroy();
      m.carried = handledGun(WEAPONS[w]?.id ?? 'pistol');
      m.gun = m.carried.ent;
      // Posed every frame in update: a close-in weapon held upright, a bottle or rattle neck up, a gun pointed.
      m.gun.setLocalPosition(0, 0, GUN_Z);
      m.gunPivot.addChild(m.gun);
      m.gunW = w;
    }
  }
  private pose(m: Figure, px: number, pz: number, dt: number, time: number, mounts: Mounts) {
    // Manning a mounted gun, the hands are on it (drawn by mounts.ts), not on a gun of their own.
    // Patching up or reviving, they are in use: the gun is put away. Reloading, it is tipped over to work the magazine.
    const covering = m.st === PSTATE.DOWN && WEAPONS[m.gunW]?.slot === 'sidearm';
    const act = m.st === PSTATE.ALIVE || (covering && m.act === ACT.RELOAD) ? m.act : ACT.NONE;
    m.actT += dt;
    m.swing -= dt;
    m.toss -= dt;
    m.shove -= dt;
    m.kick = Math.max(0, m.kick - (m.kick === 1 ? Math.min(dt, 0.032) : dt) * 6.65);
    const impulse = impulseAt(m.kick);
    const progress = act === ACT.RELOAD ? Math.min(1, this.actProgress(m)) : 0;
    const reload = Math.sin(Math.PI * progress);
    const wd = WEAPONS[m.gunW],
      alive = m.st === PSTATE.ALIVE;
    // Throwing (MATE_TOSS): the arm drawn back for the first part, then flung forward. A throwable in hand drawn
    // back to aim (ANIM.LOB) holds the drawn-back pose.
    const tossK = m.toss > 0 ? 1 - m.toss / MATE_TOSS : -1,
      lob = alive && m.toss <= 0 && (m.anim & ANIM.LOB) !== 0;
    const busy = act !== ACT.NONE && m.swing <= 0 && m.toss <= 0;
    // Chapter 5: an ankle held by an Under-Bed (they still aim and fire), a drum on the shoulder, an eye to a scope.
    const carry = alive && (m.status & PSTATUS.CARRY) !== 0,
      rooted = (m.status & PSTATUS.ROOTED) !== 0,
      riding = alive && (m.status & PSTATUS.RIDE) !== 0;
    const pose: Pose =
      m.st === PSTATE.DOWN || m.status & PSTATUS.KNOCKED
        ? 'down'
        : rooted
          ? 'rooted'
          : this.pinned.has(m.id)
            ? 'stagger'
            : m.swing > 0
              ? wd?.id === 'machete'
                ? 'slash'
                : 'swing'
              : m.shove > 0
                ? 'shove'
                : lob || (tossK >= 0 && tossK < TOSS_BACK)
                  ? 'lob'
                  : tossK >= 0
                    ? 'toss'
                    : busy
                      ? ACT_POSE[act]
                      : carry
                        ? 'carry'
                        : m.anim & ANIM.SCOPE && alive
                          ? 'scope'
                          : riding
                            ? 'ride'
                            : m.speed > 1
                              ? 'run'
                              : 'aim';
    // Gun up, it points where they look (up or down, as their torch does); otherwise it eases back to level.
    const up =
      m.mount < 0 &&
      (covering || pose === 'aim' || pose === 'run' || pose === 'scope' || pose === 'ride');
    m.tilt +=
      ((up ? Math.max(AIM_TILT_DOWN, Math.min(AIM_TILT_UP, m.aim)) : 0) - m.tilt) *
      Math.min(1, dt * 14);
    // What is in their hands, posed on the pivot each frame: swept round by a swing (MATE_SWINGS, the arms follow
    // it), drawn back over the shoulder and flung forward by a throw, thrust out by a shove, kicked back by a shot.
    let pivotX = m.tilt * RAD,
      pivotY = 0,
      gunX = wd?.melee ? CARRIED : wd?.thrown ? 80 : 0,
      gunZ = !wd?.melee && !wd?.thrown ? -34 * reload : 0,
      gunPush = 0,
      hidden = false;
    if (reload && !wd?.melee && !wd?.thrown) gunX = -16 * reload;
    m.chibi.swingYaw = null;
    const sw = m.swing > 0 && wd?.melee ? MATE_SWINGS[wd.id] : undefined;
    if (sw) {
      const keys = m.swings % 2 === 0 && sw.alt ? sw.alt : sw.keys;
      const [, yaw, pitch] = mateSwingPose(keys, 1 - m.swing / sw.secs);
      pivotY = yaw * RAD;
      gunX = pitch;
      m.chibi.swingYaw = yaw;
      m.chibi.swingPitch = pitch / RAD;
    } else if (wd?.thrown && (pose === 'lob' || pose === 'toss')) {
      // The bottle or rattle rides the throwing hand: up behind the head, then over and out (gone once it leaves).
      const f = pose === 'lob' ? 0 : Math.min(1, (tossK - TOSS_BACK) / 0.25);
      pivotX = 110 - f * 130;
      hidden = tossK > TOSS_BACK + 0.2;
    } else if (pose === 'lob' || pose === 'toss') {
      // A quick throw (G) with a gun in hand: the gun is put by while the throwing hand is busy.
      hidden = true;
    } else if (pose === 'shove') {
      gunPush = Math.sin(Math.min(1, 1 - m.shove / MATE_SHOVE) * Math.PI) * 0.16;
    }
    if (!wd?.melee && !wd?.thrown) gunX += impulse * (m.carried?.support ? 6 : 9);
    m.gunPivot.setLocalEulerAngles(pivotX, pivotY, 0);
    if (m.gun) {
      m.gun.enabled =
        (alive || covering) && m.mount < 0 && act !== ACT.HEAL && act !== ACT.REVIVE && !hidden;
      m.gun.setLocalEulerAngles(gunX, reload * 24, gunZ);
      m.gun.setLocalPosition(0, -0.019 * reload, GUN_Z - gunPush + impulse * 0.046 + reload * 0.04);
    }
    if (m.carried) articulate(m.carried, dt, progress);
    m.chibi.aimPitch = m.tilt;
    const legs = m.chibi.motion!;
    legs.braced = covering;
    legs.handles = m.mount >= 0 ? mounts.handles(m.mount) : undefined;
    if (legs.handles) legs.stationToBody.copy(m.chibi.root.getWorldTransform()).invert();
    legs.mount = m.gunPivot;
    legs.held = m.gun;
    legs.gear = m.carried;
    legs.vertical = !!(wd?.melee || wd?.thrown);
    legs.thrown = !!wd?.thrown;
    legs.shove = m.shove / MATE_SHOVE;
    legs.reload = progress;
    const aid = pose === 'heal' ? MEDS[m.actW]?.id : pose === 'revive' ? 'revive' : null;
    if (aid && !m.care) m.care = new Care(m.chibi.root);
    m.care?.channel(aid, this.actProgress(m), legs.weight * 0.319);
    legs.help = aid ? m.care?.hands : undefined;
    legs.update((m.anim & ANIM.CROUCH) !== 0 && !riding, m.x - px, m.z - pz, m.ry, dt);
    m.chibi.animate(pose, time, dt, riding ? 2 : (busy || carry) && m.speed > 1 ? 1 : 0);
  }
  // A reflection shares its pose, action timing and hand targets with teammates.
  // No network actor, nameplate, simulation entity, footsteps or second torch.
  reflect(
    layer: number | undefined,
    me: LocalPose,
    look: number,
    anim: number,
    mounts: Mounts,
    time: number,
    dt: number,
  ) {
    if (layer == null || me.st === PSTATE.DEAD || me.status & PSTATUS.SWALLOWED) {
      if (this.reflected) this.reflected.chibi.group.enabled = false;
      return;
    }
    if (!this.reflected || this.reflected.look !== look || this.reflected.id !== me.id) {
      this.reflected?.chibi.dispose();
      this.reflected = this.figure({ id: me.id, name: '', look });
      this.reflected.chibi.group.name = 'Local reflection';
      this.onlyIn = -1;
    }
    const m = this.reflected,
      body = m.chibi.group;
    const reset = !body.enabled || Math.hypot(me.x - m.x, me.z - m.z) > 2.5;
    const px = reset ? me.x : m.x,
      pz = reset ? me.z : m.z;
    const act = actOf(anim),
      w = act === ACT.HEAL ? animMed(anim) : me.weapon;
    const refresh = this.onlyIn !== layer || m.gunW !== me.weapon || act !== m.act || w !== m.actW;
    if (act !== m.act || w !== m.actW) m.actT = 0;
    if (act === ACT.RELOAD) m.actT = Math.max(0, (WEAPONS[w]?.reload ?? 1) - me.reloadT - dt);
    if (act === ACT.HEAL) m.actT = Math.max(0, me.healT - dt);
    m.anim = anim;
    m.act = act;
    m.actW = w;
    m.status = me.status;
    m.st = me.st;
    m.mount = me.mount;
    m.aim = me.pitch;
    m.ry = me.yaw;
    m.x = me.x;
    m.y = me.y;
    m.z = me.z;
    m.speed += (Math.hypot(m.x - px, m.z - pz) / Math.max(dt, 0.001) - m.speed) * 0.24;
    m.shove = MATE_SHOVE - me.shoveRest + dt;
    if (reset) {
      m.tilt = me.pitch;
      m.chibi.motion?.reset();
      m.toss = 0;
      m.swing = 0;
      m.kick = 0;
    }
    body.enabled = true;
    body.setPosition(m.x, m.y, m.z);
    body.setLocalEulerAngles(0, m.ry * RAD, 0);
    this.equip(m, me.weapon);
    this.pose(m, px, pz, dt, time, mounts);
    if (refresh) {
      this.onlyIn = layer;
      for (const render of body.findComponents('render') as pc.RenderComponent[])
        render.layers = [layer];
    }
  }
  reflectUse(wi: number) {
    const m = this.reflected;
    if (!m?.chibi.group.enabled) return;
    const w = WEAPONS[wi];
    if (w?.melee) this.swung(m, wi);
    else if (w?.thrown) this.tossed(m);
    else this.fired(m);
  }

  /** Ease everyone toward their latest snapshot, pose and draw them, and voice the crowd. */
  update(dt: number, time: number, view: RemotesView): void {
    const { me, sfx, fx } = this.deps;
    const { cam, level: L } = view;
    if (this.sightOf !== L) {
      this.sightOf = L;
      this.sight = new Sight(L);
    }
    const far = L.def.theme.fogFar + FOG_CULL,
      far2 = far * far;
    const inFog = (x: number, y: number, z: number) =>
      (x - cam.x) ** 2 + (y - cam.y) ** 2 + (z - cam.z) ** 2 > far2;
    const k = Math.min(1, dt * 13);
    for (const m of this.mates.values()) {
      if (!m.chibi.group.enabled) continue;
      const px = m.x,
        pz = m.z;
      m.x += (m.tx - m.x) * k;
      m.y += (m.ty - m.y) * k;
      m.z += (m.tz - m.z) * k;
      m.ry = lerpAngle(m.ry, m.tr, k);
      m.aim += (m.pitch - m.aim) * k;
      m.speed += (Math.hypot(m.x - px, m.z - pz) / Math.max(dt, 1e-4) - m.speed) * 0.2;
      const ground = m.st === PSTATE.ALIVE && m.speed > 0.28 && m.speed < 12;
      const fl = ground ? L.floorBelow(m.x, m.y + 0.3, m.z) : m.y;
      if (
        m.pace.advance(
          dt,
          m.x - px,
          m.z - pz,
          m.ry,
          !!(m.anim & ANIM.CROUCH),
          ground && Math.abs(m.y - fl) < 0.1,
        ) &&
        Math.hypot(m.x - cam.x, m.y + PLAYER.eye - cam.y, m.z - cam.z) < 16
      )
        sfx.at(fl).step(isIndoor(L.floorAt(m.x, fl, m.z)), m.x, m.z);
      m.chibi.group.setPosition(m.x, m.y, m.z);
      m.chibi.group.setLocalEulerAngles(0, m.ry * RAD, 0);
      // Out in the fog: the body (and its shadow) are not drawn, but the name tag still shows where they are.
      const near = !inFog(m.x, m.y + 0.8, m.z);
      if (near !== m.near) {
        m.near = near;
        for (const c of m.chibi.group.children)
          if (c !== m.chibi.root && c !== m.tag) c.enabled = near;
      }
      // Your eye inside their body (you walked into them, or a teleport put you there): drawn, its inside and
      // ink hull would black out the whole screen, so leave them out until you have stepped apart.
      // Swallowed by a boss: they are inside it, not drawn (their name tag still shows where).
      m.chibi.root.enabled =
        near &&
        !(m.status & PSTATUS.SWALLOWED) &&
        !(Math.hypot(m.x - cam.x, m.z - cam.z) < 0.55 && cam.y > m.y - 0.1 && cam.y < m.y + 1.9);
      this.pose(m, px, pz, dt, time, view.mounts);
      const act = m.st === PSTATE.ALIVE ? m.act : ACT.NONE;
      // Buzzing on an Espresso: sparks off the top of the head.
      if (near && m.status & PSTATUS.BUZZ && m.st === PSTATE.ALIVE && Math.random() < dt * 5)
        fx.puff(
          m.x + (Math.random() - 0.5) * 0.5,
          m.y + 1.5,
          m.z + (Math.random() - 0.5) * 0.5,
          (Math.random() - 0.5) * 1.5,
          1.6,
          (Math.random() - 0.5) * 1.5,
          0xffd43b,
          0.07,
          0.45,
          -0.5,
          0,
          true,
        );
      m.tag.setRotation(cam.rot);
      m.actTag.set(act ? this.actText(m) : null, this.actProgress(m), ACT_COLOR[act]);
      if (act) m.actTag.entity.setRotation(cam.rot);
    }
    this.mateTorches(cam);
    let walled = 0;
    for (const z of this.zeds.values()) {
      const oldX = z.x,
        oldZ = z.z;
      z.x += (z.tx - z.x) * k;
      z.y += (z.ty - z.y) * k;
      z.z += (z.tz - z.z) * k;
      z.ry = lerpAngle(z.ry, z.tr, k);
      if (z.chibi.motion) {
        const scale = ZTYPES[z.type].scale;
        z.chibi.motion.update(false, (z.x - oldX) / scale, (z.z - oldZ) / scale, z.ry, dt);
      }
      // A riding Piggyback clings to its victim's back: just behind their shoulders, facing the way they face
      // (whichever way it is steering them), so it is never drawn in front of their face.
      const riding = z.type === ZT.PIGGYBACK && z.st === ZSTATE.PIN;
      const rid = riding ? this.pinBy.get(z.id) : undefined,
        host = rid === me.id ? me : rid !== undefined ? this.mates.get(rid) : undefined;
      const g = z.chibi.group;
      if (host) {
        const hry = host === me ? me.yaw : (host as Mate).ry;
        z.x = host.x + Math.sin(hry) * PIGGY.rideBack;
        z.y = host.y;
        z.z = host.z + Math.cos(hry) * PIGGY.rideBack;
        g.setPosition(z.x, z.y + PIGGY.rideLift, z.z);
        g.setLocalEulerAngles(0, hry * RAD, 0);
      } else {
        // (An Under-Bed under its prop is laid flat by its pose, chibi.ts: slippers out while it hides, arms out while it holds.)
        const bubbled = z.st === ZSTATE.BUBBLE,
          bob = bubbled ? Math.sin(time * 4 + z.id) * 0.08 : 0;
        g.setPosition(z.x, z.y + (riding ? PIGGY.rideLift : bubbled ? BUBBLE.lift + bob : 0), z.z);
        // An Under-Bed with an ankle in its hands stretches out from its spot toward whoever it has (up to its 2.2 m reach).
        const held =
            z.type === ZT.UNDERBED && z.st === ZSTATE.PIN ? this.pinBy.get(z.id) : undefined,
          hv = held === me.id ? me : held !== undefined ? this.mates.get(held) : undefined;
        if (hv) {
          z.chibi.reach = Math.hypot(hv.x - z.x, hv.z - z.z) / ZTYPES[z.type].scale;
          g.setLocalEulerAngles(0, Math.atan2(z.x - hv.x, z.z - hv.z) * RAD, 0);
        } else g.setLocalEulerAngles(0, z.ry * RAD, 0);
      }
      // Out in the fog, or behind walls: not drawn (fog measured from its middle, so a Brute's head can't poke out).
      const p = g.getPosition();
      const fogged = inFog(p.x, p.y + 0.75 * ZTYPES[z.type].scale, p.z);
      const shown = (z.chibi.visible = !fogged && !this.hide(z, p, cam, time));
      // Pose it only when it can be seen: not fog-hidden, and on screen last frame (just shown again: always).
      // Asleep far off, a few times a second is plenty. The pose eases toward its target, so a skipped
      // stretch catches up in a frame or two.
      const seen = shown && (!z.shown || z.chibi.onScreen);
      if (seen) {
        z.idleT += dt;
        const lazy =
          z.st === ZSTATE.IDLE &&
          z.shown &&
          z.seen &&
          (p.x - cam.x) ** 2 + (p.z - cam.z) ** 2 > ASLEEP_FAR * ASLEEP_FAR;
        if (!lazy || z.idleT >= 1 / ASLEEP_HZ) {
          z.chibi.animate(zombiePose(z), time, z.idleT, z.aux);
          z.idleT = 0;
        }
      }
      z.shown = shown;
      z.seen = seen;
      if (z.walled && !fogged) walled++;
      // A Snatcher's scarf, from its hands to whoever it has.
      if (z.type === ZT.SNATCHER && z.st === ZSTATE.PIN) {
        const pid = this.pinBy.get(z.id),
          v = pid === me.id ? me : pid !== undefined ? this.mates.get(pid) : undefined;
        if (v) {
          _a.x = z.x - Math.sin(z.ry) * 0.4;
          _a.y = z.y + 0.95;
          _a.z = z.z - Math.cos(z.ry) * 0.4;
          _b.x = v.x;
          _b.y = v.y + (pid === me.id ? 0.75 : 0.8);
          _b.z = v.z;
          fx.rope(_a, _b);
        }
      }
      if (!this.seenTypes.has(z.type)) this.firstSight(z);
      // A ringing Alarm Clock keeps rattling until it is shot (or rings out).
      if (z.st === ZSTATE.RING) {
        z.sfxT -= dt;
        if (z.sfxT <= 0) {
          z.sfxT = 0.3;
          sfx.at(z.y).ring(z.x, z.z);
          if (Math.random() < 0.5)
            fx.burst(
              { x: z.x, y: z.y + 1.45 * ZTYPES[z.type].scale, z: z.z },
              0xffd43b,
              1,
              2,
              0.1,
              true,
              0.25,
              0,
            );
        }
      }
    }
    this.frame++;
    this.walled = walled;
    for (let i = this.corpses.length - 1; i >= 0; i--) {
      const c = this.corpses[i];
      c.t += dt;
      c.x += c.vx * dt;
      c.z += c.vz * dt;
      c.chibi.group.setPosition(c.x, c.y, c.z);
      if (c.roll) {
        // Backwards, away from the team, out through the door behind him.
        c.chibi.spin = -(c.t * c.t * 2.2 + c.t * 2);
        c.chibi.animate('idle', time, dt, 0);
        if (Math.random() < dt * 14)
          fx.poof(
            {
              x: c.x + (Math.random() - 0.5) * 3,
              y: c.y + 0.15,
              z: c.z + (Math.random() - 0.5) * 3,
            },
            0xe8dcc0,
            3,
            0.45,
          );
        if (c.t > c.roll) {
          fx.poof({ x: c.x, y: c.y + 0.5, z: c.z }, 0xf3f0ff, 18, 0.9);
          this.releaseChibi(c.chibi);
          this.corpses.splice(i, 1);
        }
        continue;
      }
      if (c.fall) {
        if (c.chibi.settle(c.fall, dt)) {
          fx.settle(c.fall.place, c.scale);
        }
      } else {
        // Non-humanoid bosses retain their authored pose path.
        c.vx *= Math.exp(-dt * 3.84);
        c.vz *= Math.exp(-dt * 3.84);
        const k = Math.min(1, c.t / 0.72);
        c.chibi.tumble(k * k * 1.47, Math.sin(Math.PI * k) * 0.087, k, dt);
      }
      // Prefer recycling unseen bodies. Bound both the retained poses
      // and the age of still-visible debris in a prolonged holdout.
      if (c.t > (c.boss ? 3 : 16) || (c.t > 2.4 && !c.chibi.onScreen)) {
        this.releaseChibi(c.chibi);
        this.corpses.splice(i, 1);
      }
    }
    this.audio(dt, cam, view.listenY);
  }

  /**
   * Is zombie `z` (standing at `p`) hidden behind walls from the camera? Conservative (see sight.ts and the WALL_
   * constants): only walls hide, a single sight line that gets through shows it, and it stays shown for a grace
   * period after the last one did.
   */
  private hide(z: Zed, p: pc.Vec3, cam: V3, time: number): boolean {
    const s = this.sight;
    if (!s || !walls.on || isBoss(z.type)) return (z.walled = false);
    const dx = p.x - cam.x,
      dz = p.z - cam.z,
      d = Math.hypot(dx, dz);
    if (d < WALL_NEAR) {
      z.sawT = time;
      return (z.walled = false);
    }
    if (z.walled ? (this.frame + z.id) % WALL_EVERY !== 0 : time < z.lookT) return z.walled;
    z.lookT = time + WALL_LOOK * (0.75 + 0.5 * ((z.id * 0.618) % 1)); // spread out, so the crowd is not all looked at on one frame
    const sc = ZTYPES[z.type].scale,
      side = 0.5 * sc + WALL_SIDE,
      ux = (-dz / d) * side,
      uz = (dx / d) * side,
      mid = p.y + 0.85 * sc;
    if (
      s.clear(cam.x, cam.y, cam.z, p.x, mid, p.z) ||
      s.clear(cam.x, cam.y, cam.z, p.x, p.y + 1.6 * sc, p.z) ||
      s.clear(cam.x, cam.y, cam.z, p.x + ux, mid, p.z + uz) ||
      s.clear(cam.x, cam.y, cam.z, p.x - ux, mid, p.z - uz) ||
      s.clear(cam.x, cam.y, cam.z, p.x, p.y + 0.2, p.z)
    )
      z.sawT = time;
    return (z.walled = time - z.sawT > WALL_GRACE);
  }

  /**
   * Crowd voices, throttled: one walker voice at a time (more often in a crowd, at most ~5 a second;
   * the horde murmur bed carries the mass), dozing walkers snore, and each special nearby makes its
   * own presence cue on its own timer.
   */
  private audio(dt: number, cam: V3, ly: number): void {
    const { sfx } = this.deps;
    let awake = 0;
    for (const z of this.zeds.values()) {
      const d = Math.hypot(z.x - cam.x, z.y - ly, z.z - cam.z);
      if (z.st !== ZSTATE.IDLE && d < 22) awake++;
      if (!isCommon(z.type) && z.st !== ZSTATE.RING && d < 40) {
        z.vox -= dt;
        if (z.vox <= 0) z.vox = sfx.at(z.y).special(z.type, z.x, z.z, z.st);
      }
    }
    this.threat = awake;
    this.groanT -= dt;
    if (this.groanT <= 0 && this.zeds.size) {
      this.groanT = (0.4 + Math.random() * 1.3) / Math.min(2.5, 1 + awake / 8);
      const near = [...this.zeds.values()].filter(
        (z) =>
          isCommon(z.type) &&
          Math.hypot(z.x - cam.x, z.y - ly, z.z - cam.z) < (z.st === ZSTATE.IDLE ? 14 : 26),
      );
      if (near.length) {
        const z = near[(Math.random() * near.length) | 0];
        if (z.st === ZSTATE.IDLE) sfx.at(z.y).snore(z.x, z.z);
        else sfx.at(z.y).groan(z.x, z.z);
      }
    }
  }
}
