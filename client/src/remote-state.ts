// One roster, snapshot interpreter and interpolation law for both presentations.
// The simulation reads these positions for traces, pickup prompts and revives.
// The renderer supplies the figure and equipment for a newly seen actor.
import type { Pose } from './cast';
import {
  RAD,
  ASLEEP_FAR,
  ASLEEP_HZ,
  FOG_CULL,
  zombiePose,
  ACT,
  MATE_SWINGS,
  MATE_TOSS,
  TOSS_BACK,
  MATE_SHOVE,
  PartnerMotion,
} from './actor-motion';
import type { Level } from '../../shared/level';
import type { V3 } from './shots';
import { Sight } from './sight';
import { t } from './i18n';
import type { Entity, Quat } from 'playcanvas';
import type { RosterEntry, PlayerSnap, ZombieSnap } from '../../shared/protocol';
import {
  ZTYPES,
  ZT,
  ZSTATE,
  PIGGY,
  BUBBLE,
  PLAYER,
  MEDS,
  PSTATE,
  ANIM,
  isBoss,
  isCommon,
  WEAPONS,
  animMed,
} from '../../shared/constants';
import type { Sfx as ClassicSound } from './classic/audio';
import type { Sfx as SpatialSound } from './audio';
import type { FX as ClassicFX } from './classic/fx';
import type { FX as SpatialFX } from './fx';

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
export const walls = { on: new URLSearchParams(globalThis.location?.search).get('occ') !== 'off' };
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
interface Figure {
  group: Entity;
  visible: boolean;
  readonly onScreen: boolean;
  reach: number;
  animate(pose: Pose, time: number, dt: number, aux: number): void;
  dispose(): void;
}
interface Target {
  x: number;
  y: number;
  z: number;
  ry: number;
  tx: number;
  ty: number;
  tz: number;
  tr: number;
}
export interface Companion<T extends Figure> extends Target {
  id: number;
  chibi: T;
  hp: number;
  st: number;
  rev: number;
  respawn: number;
  mount: number;
  pitch: number;
  status: number;
  anim: number;
  aim: number;
  speed: number;
  act: number;
  actW: number;
  actT: number;
  reviving: number;
  /** Whether a snapshot has arrived since this roster entry was added. */
  received: boolean;
  gunW: number;
  tilt: number;
  /** Seconds left of the close-in swing pose, and swings seen so far (alternating cuts use it). */ swing: number;
  swings: number;
  /** Seconds left of a throw (MATE_TOSS) and of a shove (MATE_SHOVE); a gun's kick from its last shot (1 -> 0). */
  toss: number;
  shove: number;
  kick: number;
  gesture: PartnerMotion;
  /** Body drawn (not swallowed by the fog); the name tag shows regardless. */ near: boolean;
}
export function companion<T extends Figure>(id: number, chibi: T): Companion<T> {
  return {
    id,
    chibi,
    received: false,
    reviving: 0,
    gunW: -1,
    tilt: 0,
    x: 0,
    y: 0,
    z: 0,
    ry: 0,
    tx: 0,
    ty: 0,
    tz: 0,
    tr: 0,
    hp: PLAYER.hp,
    st: PSTATE.ALIVE,
    respawn: 0,
    rev: 0,
    speed: 0,
    swing: 0,
    swings: 0,
    toss: 0,
    shove: 0,
    kick: 0,
    gesture: new PartnerMotion(),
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
interface Bindings {
  hud: { feed(message: string): void };
  inRange(): boolean;
  me: SelfView;
  sfx: ClassicSound | SpatialSound;
  fx: ClassicFX | SpatialFX;
}
export interface Infected<T extends Figure> extends Target {
  id: number;
  type: number;
  chibi: T;
  impulse?: { x: number; z: number; time: number; force: number };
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
export { ACT } from './actor-motion';
export const actOf = (a: number): number =>
  a & ANIM.REVIVE ? ACT.REVIVE : a & ANIM.HEAL ? ACT.HEAL : a & ANIM.RELOAD ? ACT.RELOAD : ACT.NONE;

export const ACT_HEAR = 20;
const lerpAngle = (a: number, b: number, k: number) => {
  const d = ((((b - a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
  return a + d * k;
};

/** The camera and floor from which the squad is observed this frame. */
export interface ActorView {
  cam: V3 & { rot: Quat };
  listenY: number;
  level: Level;
}
function interpolate(m: Target, dt: number) {
  const k = Math.min(1, dt * 13);
  m.x += (m.tx - m.x) * k;
  m.y += (m.ty - m.y) * k;
  m.z += (m.tz - m.z) * k;
  m.ry = lerpAngle(m.ry, m.tr, k);
  return k;
}
export function movePartner(m: Companion<Figure>, dt: number) {
  const px = m.x,
    pz = m.z;
  const k = interpolate(m, dt);
  m.aim += (m.pitch - m.aim) * k;
  m.speed += (Math.hypot(m.x - px, m.z - pz) / Math.max(dt, 1e-4) - m.speed) * 0.2;
}

export abstract class RemoteState<T extends Figure, M extends Companion<T>, D extends Bindings> {
  readonly mates = new Map<number, M>();
  readonly zeds = new Map<number, Infected<T>>();
  readonly pinned = new Set<number>();
  readonly pinBy = new Map<number, number>();
  /** Awake infected within 22 m of the listener, for the horde murmur and tension bed (see main.ts `listen`). */
  threat = 0;
  private readonly seenTypes = new Set<number>([ZT.WALKER, ZT.BRUTE]);
  private tinpotTipped = false;
  private groanT = 2;
  /** Walls the zombies hide behind, for the level they were worked out for. */
  protected sight: Sight | null = null;
  protected sightOf: Level | null = null;
  private frame = 0;
  /** Zombies hidden behind walls last frame (for `?debug`). */
  walled = 0;

  private lastSwipe = 0;
  protected far2 = 0;
  protected inFog(cam: V3, x: number, y: number, z: number) {
    return (x - cam.x) ** 2 + (y - cam.y) ** 2 + (z - cam.z) ** 2 > this.far2;
  }

  /** Called before either roster. Survivors also use the level for contact poses. */
  protected beginFrame(L: Level) {
    this.far2 = (L.def.theme.fogFar + FOG_CULL) ** 2;
    if (this.sightOf !== L) {
      this.sightOf = L;
      this.sight = new Sight(L);
    }
  }

  constructor(protected readonly deps: D) {}
  protected abstract addMate(r: RosterEntry): M;
  protected abstract equip(m: M, wi: number): void;
  protected abstract infected(type: number, id: number): T;
  protected abstract releaseChibi(c: T): void;
  /** Move the interpolants themselves. Feeding old snapshots through
   * applyMates/Players would change action timers, hit positions and audio.
   * Explicit fields keep meshes, names, labels and effects out of the copy. */
  capture() {
    const peers = Array.from(
      this.mates.values(),
      (m) =>
        ({
          id: m.id,
          received: m.received,
          reviving: m.reviving,
          gunW: m.gunW,
          tilt: m.tilt,
          x: m.x,
          y: m.y,
          z: m.z,
          ry: m.ry,
          tx: m.tx,
          ty: m.ty,
          tz: m.tz,
          tr: m.tr,
          hp: m.hp,
          st: m.st,
          respawn: m.respawn,
          rev: m.rev,
          speed: m.speed,
          swing: m.swing,
          swings: m.swings,
          toss: m.toss,
          shove: m.shove,
          kick: m.kick,
          gesture: m.gesture,
          near: m.near,
          mount: m.mount,
          pitch: m.pitch,
          aim: m.aim,
          status: m.status,
          anim: m.anim,
          act: m.act,
          actW: m.actW,
          actT: m.actT,
        }) satisfies Omit<Companion<Figure>, 'chibi'>,
    );
    return {
      peers,
      infected: Array.from(this.zeds.values(), ({ chibi, ...values }) => values),
      holds: [...this.pinBy],
      pinned: [...this.pinned],
      types: [...this.seenTypes],
      tipped: this.tinpotTipped,
      frame: this.frame,
      threat: this.threat,
      groanT: this.groanT,
      lastSwipe: this.lastSwipe,
    };
  }
  restore(state: ReturnType<RemoteState<Figure, Companion<Figure>, Bindings>['capture']>) {
    this.tinpotTipped = state.tipped;
    this.frame = state.frame;
    this.threat = state.threat;
    this.groanT = state.groanT;
    this.lastSwipe = state.lastSwipe;
    for (const type of state.types) this.seenTypes.add(type);
    for (const id of state.pinned) this.pinned.add(id);
    for (const [zid, pid] of state.holds) this.pinBy.set(zid, pid);
    for (const { gunW, ...values } of state.peers) {
      const m = this.mates.get(values.id);
      if (!m) throw Error('Missing survivor in presentation handoff');
      Object.assign(m, values);
      if (gunW >= 0) this.equip(m, gunW);
      m.chibi.group.enabled = m.received && m.st !== PSTATE.DEAD;
      m.chibi.group.setPosition(m.x, m.y, m.z);
    }
    for (const z of state.infected) {
      const chibi = this.figureFor(z.type, z.id, z.x, z.y, z.z);
      chibi.visible = z.shown;
      // Force the first visible pose with the new skeleton.
      this.zeds.set(z.id, { ...z, chibi, shown: false, seen: false });
    }
  }

  /** The room's roster changed: drop teammates who left, add those who joined (not `myId`). */
  sync(list: RosterEntry[], myId: number): void {
    const ids = new Set(list.map((r) => r.id));
    for (const [id, m] of this.mates)
      if (!ids.has(id)) {
        if ('releaseAction' in this.deps.sfx) this.deps.sfx.releaseAction(m, false);
        m.chibi.dispose();
        this.mates.delete(id);
      }
    for (const r of list)
      if (r.id !== myId && !this.mates.has(r.id)) this.mates.set(r.id, this.addMate(r));
  }

  /** Teammates' part of a snapshot (your own entry, `myId`, is skipped). */
  applyMates(list: PlayerSnap[], myId: number): void {
    for (const p of list) {
      const [id, x, y, z, ry, rx, hp, st, w, , rev, anim, respawn] = p;
      if (id === myId) continue;
      const m = this.mates.get(id);
      if (!m) continue;
      const fresh = (!m.received || m.st === PSTATE.DEAD) && st !== PSTATE.DEAD;
      m.received = true;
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
      m.reviving = m.anim & ANIM.REVIVE ? (p[17] ?? 0) : 0;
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

  /** Teammate `m` started, finished or dropped a hands-busy action: cue its sound where they stand. */
  private setAct(m: M, act: number, what: number): void {
    if (act === m.act && what === m.actW) return;
    const { sfx, me } = this.deps;
    const near =
        m.st === PSTATE.ALIVE && Math.hypot(m.tx - me.x, m.ty - me.gy, m.tz - me.z) < ACT_HEAR,
      at = [m.tx, m.tz] as const;
    // A reload that ran its course (not cut short by a weapon swap) racks the gun.
    if (m.act === ACT.RELOAD) {
      const finished = near && m.actT >= (WEAPONS[m.actW]?.reload ?? 1) * 0.75;
      const spatial = 'releaseAction' in sfx;
      if (spatial) sfx.releaseAction(m, finished && what === m.actW);
      if (finished && (!spatial || what === m.actW)) sfx.at(m.ty).reloadDone(m.actW, at);
    }
    m.act = act;
    m.actW = what;
    m.actT = 0;
    if (!near) return;
    if (act === ACT.RELOAD) {
      if ('releaseAction' in sfx) sfx.at(m.ty).reload(what, at, m);
      else sfx.at(m.ty).reload(what, at);
    } else if (act === ACT.HEAL) sfx.at(m.ty).bandage(at);
  }

  /** Teammate `m` swung close-in weapon `wi` (a 'shot' event): play the swing on their chibi. */
  swung(m: Companion<T>, wi: number): void {
    m.swing = MATE_SWINGS[WEAPONS[wi]?.id]?.secs ?? 0.4;
    m.swings++;
  }
  /** Teammate `m` threw something (a 'shot' event with a throwable): the arm goes back and over. */
  tossed(m: Companion<T>): void {
    // Drawn back to aim already: straight into the fling.
    m.toss = m.anim & ANIM.LOB ? MATE_TOSS * (1 - TOSS_BACK) : MATE_TOSS;
  }
  /** Teammate `m` shoved (a 'shove' event): both arms thrust out, with the whoosh where they stand. */
  shoved(m: Companion<T>): void {
    m.shove = MATE_SHOVE;
    const { sfx, me } = this.deps;
    if (Math.hypot(m.x - me.x, m.y - me.gy, m.z - me.z) < ACT_HEAR) sfx.at(m.y).shove(m.x, m.z);
  }
  /** Teammate `pid` used a medical item: a puff of pink crosses on them. */
  healed(pid: number): void {
    const m = this.mates.get(pid);
    if (m?.received && m.st !== PSTATE.DEAD)
      this.deps.fx.burst({ x: m.x, y: m.y + 1.1, z: m.z }, 0xff7eb6, 6, 2.2, 0.1, true, 0.55, -1);
  }

  /** How far along teammate `m`'s action is (0..1): their reload or med by its time, a revive by the downed one's progress. */
  protected actProgress(m: Companion<T>): number {
    if (m.act === ACT.RELOAD) return m.actT / (WEAPONS[m.actW]?.reload || 1);
    if (m.act === ACT.HEAL) return m.actT / (MEDS[m.actW]?.time || 1);
    return this.patient(m)?.rev ?? m.actT / PLAYER.reviveTime;
  }
  /** Follow the server's accepted target, including the local patient.
   * Older hosts omit the id. Only then estimate by proximity on this floor. */
  protected patient(m: Companion<T>) {
    const self = this.deps.me;
    if (m.reviving) {
      const patient = self.id === m.reviving ? self : this.mates.get(m.reviving);
      return patient?.st === PSTATE.DOWN ? patient : undefined;
    }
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

  private figureFor(type: number, id: number, x: number, y: number, z: number) {
    const chibi = this.infected(type, id);
    chibi.group.name = `zed-${id}`;
    const sc = ZTYPES[type].scale;
    chibi.group.setLocalScale(sc, sc, sc);
    chibi.group.setPosition(x, y, z);
    return chibi;
  }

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
        const chibi = this.figureFor(type, id, x, y, z);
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
  /** Bullets bouncing off a Tinpot: say why, once. */
  tinpotTip(): void {
    if (this.tinpotTipped) return;
    this.tinpotTipped = true;
    this.deps.hud.feed(
      t("A Tinpot's front soaks up most of a bullet — shove it first, or hit it from behind"),
    );
  }

  private readonly scarfStart: V3 = { x: 0, y: 0, z: 0 };
  private readonly scarfEnd: V3 = { x: 0, y: 0, z: 0 };
  /** Rig work can add footfalls, ground contact or cloth motion. The shared
   * pass owns positions, attachments, sight tests, poses and effect timing. */
  protected advanceMotion?(
    z: Infected<T>,
    oldX: number,
    oldZ: number,
    dt: number,
    time: number,
    view: ActorView,
  ): void;
  protected preparePose?(z: Infected<T>, riding: boolean, view: ActorView): void;
  protected updateInfected(dt: number, time: number, view: ActorView) {
    const { me, sfx, fx } = this.deps;
    const { cam } = view;
    let walled = 0;
    for (const z of this.zeds.values()) {
      const oldX = z.x,
        oldZ = z.z;
      interpolate(z, dt);
      this.advanceMotion?.(z, oldX, oldZ, dt, time, view);
      // A riding Piggyback clings to its victim's back: just behind their shoulders, facing the way they face
      // (whichever way it is steering them), so it is never drawn in front of their face.
      const riding = z.type === ZT.PIGGYBACK && z.st === ZSTATE.PIN;
      const rid = riding ? this.pinBy.get(z.id) : undefined,
        host = rid === me.id ? me : rid !== undefined ? this.mates.get(rid) : undefined;
      const g = z.chibi.group;
      if (host) {
        const hry = 'yaw' in host ? host.yaw : host.ry;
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
      const fogged = this.inFog(cam, p.x, p.y + 0.75 * ZTYPES[z.type].scale, p.z);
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
          this.preparePose?.(z, riding, view);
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
          this.scarfStart.x = z.x - Math.sin(z.ry) * 0.4;
          this.scarfStart.y = z.y + 0.95;
          this.scarfStart.z = z.z - Math.cos(z.ry) * 0.4;
          this.scarfEnd.x = v.x;
          this.scarfEnd.y = v.y + (pid === me.id ? 0.75 : 0.8);
          this.scarfEnd.z = v.z;
          fx.rope(this.scarfStart, this.scarfEnd);
        }
      }
      this.firstSight(z);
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
  }

  private firstSight(z: Infected<T>): void {
    if (this.seenTypes.has(z.type)) return;
    const { me, hud } = this.deps;
    if (
      this.deps.inRange() ||
      Math.hypot(z.x - me.x, z.z - me.z) > (z.type === ZT.WEEPER ? 30 : 22)
    )
      return;
    this.seenTypes.add(z.type);
    if (TIPS[z.type]) hud.feed(t(TIPS[z.type]));
  }

  /**
   * Is zombie `z` (standing at `p`) hidden behind walls from the camera? Conservative (see sight.ts and the WALL_
   * constants): only walls hide, a single sight line that gets through shows it, and it stays shown for a grace
   * period after the last one did.
   */
  private hide(z: Infected<T>, p: V3, cam: V3, time: number): boolean {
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
  protected audio(dt: number, cam: V3, ly: number): void {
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
