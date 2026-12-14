// Presentation of remote actors. Roster, snapshots and interpolation are common.
import { leftBehind, MAX_FALLEN, recycle, type Remains } from './realism/remains';
import {
  RemoteState,
  type Companion,
  type Infected,
  ACT,
  ACT_HEAR,
  actOf,
  interpolate,
  movePartner,
} from './remote-state';
export { ACT } from './remote-state';
import { impulseAt } from './realism/pulse';
import { fatigue } from './realism/stains';
import { ClimbLines } from './realism/climb-line';
import { Pace } from './realism/carriage';
import { Collapse } from './realism/collapse';
import { Care } from './realism/care';
import { GUN_Z, partnerAction } from './realism/handling';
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
import type { RosterEntry } from '../../shared/protocol';
import { SNORER } from '../../shared/bosses';
import { Chibi, survivorLook, zombieLook, type ChibiLook, type Pose } from './chibi';
import { Portage, type Load } from './realism/portage';
import { Clearance, crowding } from './realism/clearance';
import { Nameplate } from './realism/ui/nameplate';
import { type Gun, handledGun, pulse, articulate } from './realism/gear';
import { app, setMateTorches, MATE_TORCHES, type MateTorch } from './gfx';
import { Sight } from './sight';
import type { FX } from './fx';
import type { Sfx } from './audio';
import type { Hud } from './hud';
import type { V3 } from './shots';
import { t } from './i18n';

type Figure = Omit<Mate, 'tag'>;
type LocalPose = SelfView & {
  hp?: number;
  st: number;
  status: number;
  pitch: number;
  mount: number;
  weapon: number;
  shoveRest: number;
  healT: number;
  reloadT: number;
};
export interface Mate extends Companion<Chibi> {
  name: string;
  look: number;
  color: string;
  tag: Nameplate;
  gun: pc.Entity | null;
  gunW: number;
  gunPivot: pc.Entity;
  tilt: number;
  pace: Pace;
  clearance: Clearance;
  care?: Care;
  cargo?: Portage;
  assistYaw?: number;
  assistTime?: number;
  assistReload?: number;
  carried: Gun | null;
  /** Seconds left of the close-in swing pose, and swings seen so far (alternating cuts use it). */ swing: number;
  swings: number;
  /** Seconds left of a throw (MATE_TOSS) and of a shove (MATE_SHOVE); a gun's kick from its last shot (1 -> 0). */
  toss: number;
  shove: number;
  kick: number;
  /** Body drawn (not swallowed by the fog); the name tag shows regardless. */ near: boolean;
}
const ACT_POSE: Pose[] = ['aim', 'reload', 'heal', 'revive'];
const ACT_COLOR = ['#f4f1e7', '#f0b65f', '#a6e1d4', '#a6e1d4'];
export type Zed = Infected<Chibi>;
interface Corpse extends Remains {
  fall?: Collapse;
  chibi: Chibi;
  vx: number;
  vz: number;
  scale: number;
}

/** You, as the remotes see you: where you stand (`y` feet, `gy` floor) and face. */
export interface SelfView {
  id: number;
  x: number;
  y: number;
  z: number;
  gy: number;
  yaw: number;
  pitch: number;
  st: number;
  rev: number;
}
/** The listener for a frame: the camera (position and rotation), the floor under it, and the level. */
export interface RemotesView {
  doors: number;
  mounts: Mounts;
  cam: V3 & { rot: pc.Quat };
  listenY: number;
  level: Level;
}

export interface RemotesDeps {
  loadFor?: (id: number) => Load | undefined;
  camera: pc.Entity;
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

export class Remotes extends RemoteState<Chibi, Mate, RemotesDeps> {
  /** Awake infected within 22 m of the listener, for the horde murmur and tension bed (see main.ts `listen`). */
  threat = 0;
  private readonly corpses: Corpse[] = [];
  private readonly seenTypes = new Set<number>([ZT.WALKER, ZT.BRUTE]);
  private tinpotTipped = false;
  private groanT = 2;
  private nextScuff = 0;
  /** Walls the zombies hide behind, for the level they were worked out for. */
  private sight: Sight | null = null;
  private sightOf: Level | null = null;
  private openDoors = 0;
  private readonly lines = new ClimbLines();
  private frame = 0;
  /** Zombies hidden behind walls last frame (for `?debug`). */
  walled = 0;

  protected infected(type: number, id: number) {
    const rig = this.takeChibi(zombieLook(type, id));
    rig.manner(id);
    return rig;
  }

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
      clearance: new Clearance(),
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
  protected addMate(r: RosterEntry): Mate {
    const base = this.figure(r),
      { chibi, color } = base;
    const tag = new Nameplate(r.id, r.name, color, chibi.group);
    const m: Mate = { ...base, tag };
    this.mates.set(r.id, m);
    return m;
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

  /** What teammate `m` is busy with, for the team panel ('' = nothing). */
  actText(m: Mate): string {
    if (m.st !== PSTATE.ALIVE) return '';
    switch (m.act) {
      case ACT.RELOAD:
        return t('Reloading');
      case ACT.HEAL: {
        const med = MEDS[m.actW];
        return med ? t(med.name) : '';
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
    return this.patient(m)?.rev ?? m.actT / PLAYER.reviveTime;
  }
  /** Use the shared range and the same nearest downed rule as the prompt.
   * Include the local patient, who is absent from the remote roster. */
  private patient(m: Figure) {
    const self = this.deps.me;
    let best: Pick<SelfView, 'x' | 'y' | 'z' | 'rev'> | undefined;
    let bd = PLAYER.useRange + 0.25;
    if (self.id !== m.id && self.st === PSTATE.DOWN) {
      const dist = Math.hypot(self.x - m.x, self.y - m.y, self.z - m.z);
      if (dist < bd) {
        bd = dist;
        best = self;
      }
    }
    for (const o of this.mates.values()) {
      if (o.id === m.id || o.st !== PSTATE.DOWN) continue;
      const d = Math.hypot(o.x - m.x, o.y - m.y, o.z - m.z);
      if (d < bd) {
        bd = d;
        best = o;
      }
    }
    return best;
  }

  // --------------------------------------------------------------- zombies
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
      if (this.corpses.length >= MAX_FALLEN) {
        const slot = recycle(this.corpses, me, true);
        this.releaseChibi(this.corpses.splice(Math.max(0, slot), 1)[0].chibi);
      }
      this.corpses.push({
        chibi: zd.chibi,
        t: 0,
        unseen: 0,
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
    const full = this.corpses.length >= MAX_FALLEN;
    const slot = full ? recycle(this.corpses, me, rig.onScreen) : -1;
    if ((dist > 48 && !rig.onScreen) || (full && slot === -1)) {
      this.releaseChibi(rig);
    } else {
      if (slot >= 0) this.releaseChibi(this.corpses.splice(slot, 1)[0].chibi);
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
        unseen: 0,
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

  /** Drop every zombie and corpse on screen, and every hold. */
  clear(): void {
    this.lines.dispose();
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
  protected releaseChibi(c: Chibi): void {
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

  protected equip(m: Figure, w: number) {
    if (m.gunW !== w) {
      if (m.gunW >= 0 && m !== this.reflected && m.st === PSTATE.ALIVE) {
        const { sfx, me } = this.deps;
        if (Math.hypot(m.tx - me.x, m.ty - me.gy, m.tz - me.z) < ACT_HEAR)
          sfx.at(m.ty).draw(w, [m.tx, m.tz]);
      }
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
    const helping = act === ACT.REVIVE;
    const concurrentReload = helping && !!(m.anim & ANIM.RELOAD);
    if (concurrentReload) m.assistReload = (m.assistReload ?? 0) + dt;
    else if (m.assistReload) m.assistReload = 0;
    const progress = concurrentReload
      ? Math.min(1, (m.assistReload ?? 0) / (WEAPONS[m.gunW]?.reload || 1))
      : act === ACT.RELOAD
        ? Math.min(1, this.actProgress(m))
        : 0;
    const wd = WEAPONS[m.gunW],
      alive = m.st === PSTATE.ALIVE;
    // Throwing (MATE_TOSS): the arm drawn back for the first part, then flung forward. A throwable in hand drawn
    // back to aim (ANIM.LOB) holds the drawn-back pose.
    const tossK = m.toss > 0 ? 1 - m.toss / MATE_TOSS : -1,
      lob = alive && m.toss <= 0 && (m.anim & ANIM.LOB) !== 0;
    if (helping && !m.care) m.care = new Care(m.chibi.root);
    const cover = m.care?.covering(
      dt,
      helping,
      m.kick > 0,
      m.swing > 0 ||
        m.shove > 0 ||
        m.toss > 0 ||
        lob ||
        concurrentReload ||
        !!(m.anim & ANIM.SCOPE),
    );
    const busy = act !== ACT.NONE && !cover && m.swing <= 0 && m.toss <= 0;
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
                    : concurrentReload
                      ? 'reload'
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
      gunZ = 0,
      gunPush = 0,
      hidden = false;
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
    const rest =
      !riding &&
      alive &&
      m.mount < 0 &&
      !wd?.melee &&
      !wd?.thrown &&
      (pose === 'aim' || pose === 'run');
    const tuck = m.clearance.settle(
      dt,
      rest && this.sightOf
        ? crowding(
            this.sightOf,
            this.openDoors,
            this.zeds,
            m.x,
            m.y + PLAYER.eye - m.chibi.motion!.weight * (PLAYER.eye - PLAYER.crouchEye),
            m.z,
            m.ry,
            m.tilt,
          )
        : 0,
    );
    const fold = rest ? tuck * (1 - 0.491 * impulse) : 0;
    pivotX -= fold * 5.75;
    gunZ -= fold * 10.41;
    m.gunPivot.setLocalEulerAngles(pivotX, pivotY, 0);
    if (m.gun) {
      m.gun.enabled =
        (alive || covering) && m.mount < 0 && act !== ACT.HEAL && (!helping || !!cover) && !hidden;
      if (progress && m.carried && !wd?.melee && !wd?.thrown)
        partnerAction(
          m.gun,
          m.carried.id,
          progress,
          m.carried.support <= 0,
          gunX / RAD,
          gunPush - impulse * 0.046,
        );
      else {
        m.gun.setLocalEulerAngles(gunX, 0, gunZ);
        m.gun.setLocalPosition(
          0.023 * fold,
          -0.051 * fold,
          GUN_Z + 0.066 * fold - gunPush + impulse * 0.046,
        );
      }
    }
    if (m.carried) articulate(m.carried, dt, progress);
    m.chibi.aimPitch = m.tilt;
    const legs = m.chibi.motion!;
    legs.braced = covering;
    legs.assistance = covering ? m.rev : 0;
    legs.handles = m.mount >= 0 ? mounts.handles(m.mount) : undefined;
    if (legs.handles) legs.stationToBody.copy(m.chibi.root.getWorldTransform()).invert();
    legs.mount = m.gunPivot;
    legs.held = m.gun;
    legs.gear = m.carried;
    legs.vertical = !!(wd?.melee || wd?.thrown);
    legs.thrown = !!wd?.thrown;
    legs.shove = m.shove / MATE_SHOVE;
    legs.reload = progress;
    // Keep the planted lower body throughout the assistance channel.
    // Interrupt only the arms when a separate action arrives.
    const aid =
      pose === 'heal'
        ? MEDS[m.actW]?.id
        : helping && pose !== 'down' && pose !== 'stagger' && pose !== 'rooted'
          ? 'revive'
          : null;
    if (aid && !m.care) m.care = new Care(m.chibi.root);
    const patient = aid === 'revive' ? this.patient(m) : undefined;
    const recovering = !patient || !!cover;
    if (patient || m.assistYaw !== undefined) {
      const heading = patient && !cover ? Math.atan2(m.x - patient.x, m.z - patient.z) : m.ry;
      const old = m.ry + (m.assistYaw ?? 0);
      const delta = Math.atan2(Math.sin(heading - old), Math.cos(heading - old));
      const yaw = old + delta * (1 - Math.exp(-dt * 14));
      const turn = Math.atan2(Math.sin(yaw - m.ry), Math.cos(yaw - m.ry));
      // Rotate only the rendered figure. Snapshot positions, aim and the
      // ray and movement transforms still belong to the original player.
      m.chibi.group.setLocalEulerAngles(0, yaw * RAD, 0);
      m.assistYaw = recovering && Math.abs(turn) < 0.004 ? undefined : turn;
    }
    let fraction = aid ? this.actProgress(m) : 0;
    if (aid === 'revive') {
      const old = m.assistTime ?? fraction;
      fraction = old + (fraction - old) * (1 - Math.exp(-dt * 24));
      m.assistTime = fraction;
    } else m.assistTime = undefined;
    m.care?.channel(
      aid,
      fraction,
      legs.weight * 0.319,
      patient ? Math.hypot(patient.x - m.x, patient.z - m.z) : undefined,
      patient ? patient.y - m.y : undefined,
    );
    const key = alive ? this.deps.loadFor?.(m.id) : undefined;
    if (key !== m.cargo?.key) {
      m.cargo?.node.destroy();
      m.cargo = key ? new Portage(m.chibi.root, key) : undefined;
    }
    legs.cargo = m.cargo;
    legs.help = aid ? m.care : undefined;
    const focus = legs.expression;
    const { sfx, me } = this.deps;
    const speaking = sfx.speaker;
    focus.speech = speaking ? sfx.reading(t(SURVIVORS[m.look % SURVIVORS.length].name)) : 0;
    m.chibi.condition = fatigue(m.hp, !alive, m.look);
    focus.wounded = alive ? Math.max(0, 1 - m.hp / 68) : 1;
    focus.fire = m.kick;
    focus.begin();
    if ((covering || pose === 'aim' || pose === 'ride') && m.mount < 0 && m.speed < 0.96) {
      const eye = covering ? 0.664 : PLAYER.eye - legs.weight * (PLAYER.eye - PLAYER.crouchEye);
      if (me.id !== m.id && me.st !== PSTATE.DEAD) {
        const down = me.st === PSTATE.DOWN;
        const talking =
          speaking && t(SURVIVORS[sfx.listenerLook % SURVIVORS.length].name) === speaking;
        focus.partner(
          m,
          eye,
          m.ry,
          me,
          down ? 0.674 : PLAYER.eye,
          down || covering ? 1 : talking ? 0.78 : 0,
          this.sight,
        );
      }
      for (const other of this.mates.values()) {
        if (other === m || other.st === PSTATE.DEAD) continue;
        const down = other.st === PSTATE.DOWN;
        const talking = speaking && t(SURVIVORS[other.look % SURVIVORS.length].name) === speaking;
        const height = down ? 0.674 : other.anim & ANIM.CROUCH ? PLAYER.crouchEye : PLAYER.eye;
        focus.partner(
          m,
          eye,
          m.ry,
          other,
          height,
          down || other.act === ACT.REVIVE ? 1 : talking ? 0.78 : 0,
          this.sight,
        );
      }
    }
    legs.floor.locate(riding ? null : this.sightOf, m.x, m.y, m.z, m.ry);
    this.lines.hold(legs.floor.ladder);
    legs.update(
      (m.anim & ANIM.CROUCH) !== 0 && !riding,
      m.x - px,
      m.z - pz,
      m.ry,
      dt,
      undefined,
      m.pace,
    );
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
    m.hp = me.hp ?? PLAYER.hp;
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
      m.clearance.reset();
      m.toss = 0;
      m.swing = 0;
      m.kick = 0;
    }
    body.enabled = true;
    body.setPosition(m.x, m.y, m.z);
    body.setLocalEulerAngles(0, m.ry * RAD, 0);
    this.equip(m, me.weapon);
    const cargo = m.cargo;
    this.pose(m, px, pz, dt, time, mounts);
    if (refresh || m.cargo !== cargo) {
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
    this.openDoors = view.doors;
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
      if (!m.chibi.group.enabled) {
        m.tag.hide();
        continue;
      }
      const px = m.x,
        pz = m.z;
      movePartner(m, k, dt);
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
      ) {
        const step = {
          x: m.x,
          y: fl,
          z: m.z,
          foot: m.pace.count,
          speed: m.pace.speed,
          crouch: !!(m.anim & ANIM.CROUCH),
        };
        fx.tracks.plant(L, m.id, m.ry, step, m.pace);
        sfx.at(fl).step(isIndoor(L.floorAt(m.x, fl, m.z)), m.x, m.z, step);
      }
      m.chibi.group.setPosition(m.x, m.y, m.z);
      m.chibi.group.setLocalEulerAngles(0, m.ry * RAD, 0);
      // Out in the fog: the body (and its shadow) are not drawn, but the name tag still shows where they are.
      const near = !inFog(m.x, m.y + 0.8, m.z);
      if (near !== m.near) {
        m.near = near;
        for (const c of m.chibi.group.children) if (c !== m.chibi.root) c.enabled = near;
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
      m.tag.update(
        this.deps.camera,
        m.chibi.root,
        m.chibi.head,
        act ? this.actText(m) : '',
        act ? this.actProgress(m) : 0,
        ACT_COLOR[act],
        m.st === PSTATE.DOWN,
      );
    }
    Nameplate.arrange();
    this.mateTorches(cam);
    let walled = 0;
    for (const z of this.zeds.values()) {
      const oldX = z.x,
        oldZ = z.z;
      interpolate(z, k);
      if (z.chibi.motion) {
        const scale = ZTYPES[z.type].scale;
        const pose = zombiePose(z);
        const motion = z.chibi.motion;
        if (z.st === ZSTATE.BUBBLE)
          motion.floating += (1 - motion.floating) * (1 - Math.exp(-dt * 12));
        else if (motion.floating) motion.floating = Math.max(0, motion.floating - dt * 7.8);
        const side = z.chibi.motion.update(
          false,
          (z.x - oldX) / scale,
          (z.z - oldZ) / scale,
          z.ry,
          dt,
          pose,
        );
        // In a crowd let a closer step through before the next distant one.
        // A plant behind the camera matters just as much as one on screen.
        if (side && (pose === 'run' || pose === 'charge' || pose === 'shuffle')) {
          const d2 = (z.x - cam.x) ** 2 + (z.z - cam.z) ** 2 + (z.y + 1 - cam.y) ** 2;
          if (d2 < 16 ** 2 && time >= this.nextScuff + (d2 < 22 ? 0 : d2 < 67 ? 0.048 : 0.091)) {
            const fl = L.floorBelow(z.x, z.y + 0.14, z.z);
            if (Math.abs(z.y - fl) < 0.21) {
              this.nextScuff = time + 0.069;
              const step = {
                x: z.x,
                y: fl,
                z: z.z,
                foot: side > 0 ? 1 : 0,
                speed: z.chibi.motion.speed * scale,
                mass: scale,
                infected: true,
              };
              fx.tracks.plant(L, z.id, z.ry, step);
              sfx.at(fl).step(isIndoor(L.floorAt(z.x, fl, z.z)), z.x, z.z, step);
            }
          }
        }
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
          z.chibi.motion?.floor.locate(
            riding ? null : L,
            z.x,
            z.y,
            z.z,
            z.ry,
            ZTYPES[z.type].scale,
          );
          this.lines.hold(z.chibi.motion?.floor.ladder);
          const space = z.chibi.motion?.jostle;
          if (space) {
            space.begin(z.chibi.root);
            space.consider(cam.x, cam.y, cam.z);
            for (const mate of this.mates.values())
              if (mate.st === PSTATE.ALIVE) {
                space.consider(
                  mate.x,
                  mate.y + (mate.anim & ANIM.CROUCH ? PLAYER.crouchEye : PLAYER.eye),
                  mate.z,
                );
              }
          }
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
      if (!c.roll) {
        if (leftBehind(c, dt, cam, far2)) {
          this.releaseChibi(c.chibi);
          this.corpses.splice(i, 1);
          continue;
        }
        // Leave the instanced palette intact and stop dirtying the rig.
        if (c.fall?.settled || (!c.fall && c.t > 2.4)) continue;
      }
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
          sfx.fallAt(c.fall.place, c.scale);
        }
      } else {
        // Non-humanoid bosses retain their authored pose path.
        c.vx *= Math.exp(-dt * 3.84);
        c.vz *= Math.exp(-dt * 3.84);
        const k = Math.min(1, c.t / 0.72);
        c.chibi.tumble(k * k * 1.47, Math.sin(Math.PI * k) * 0.087, k, dt);
      }
    }
    this.lines.finish();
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
        if (z.st === ZSTATE.IDLE) sfx.at(z.y).snore(z.x, z.z, z.id);
        else sfx.at(z.y).groan(z.x, z.z, false, z.id);
      }
    }
  }
}
