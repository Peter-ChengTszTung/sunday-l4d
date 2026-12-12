// One roster, snapshot interpreter and interpolation law for both presentations.
// The simulation reads these positions for traces, pickup prompts and revives.
// The renderer supplies the figure and equipment for a newly seen actor.
import type { Entity } from 'playcanvas';
import type { RosterEntry, PlayerSnap, ZombieSnap } from '../../shared/protocol';
import { ZTYPES, ZT, ZSTATE, PSTATE, ANIM, isBoss, WEAPONS, animMed } from '../../shared/constants';
import type { Sfx as ClassicSound } from './classic/audio';
import type { Sfx as SpatialSound } from './audio';
import type { FX as ClassicFX } from './classic/fx';
import type { FX as SpatialFX } from './fx';

interface Figure {
  group: Entity;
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
}
interface Bindings {
  me: { x: number; gy: number; z: number };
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
/** A teammate's hands-busy action, from their ANIM bits. */
export const ACT = { NONE: 0, RELOAD: 1, HEAL: 2, REVIVE: 3 } as const;
export const actOf = (a: number): number =>
  a & ANIM.REVIVE ? ACT.REVIVE : a & ANIM.HEAL ? ACT.HEAL : a & ANIM.RELOAD ? ACT.RELOAD : ACT.NONE;

export const ACT_HEAR = 20;
const lerpAngle = (a: number, b: number, k: number) => {
  const d = ((((b - a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
  return a + d * k;
};

export function interpolate(m: Target, k: number) {
  m.x += (m.tx - m.x) * k;
  m.y += (m.ty - m.y) * k;
  m.z += (m.tz - m.z) * k;
  m.ry = lerpAngle(m.ry, m.tr, k);
}
export function movePartner(m: Companion<Figure>, k: number, dt: number) {
  const px = m.x,
    pz = m.z;
  interpolate(m, k);
  m.aim += (m.pitch - m.aim) * k;
  m.speed += (Math.hypot(m.x - px, m.z - pz) / Math.max(dt, 1e-4) - m.speed) * 0.2;
}

export abstract class RemoteState<T extends Figure, M extends Companion<T>, D extends Bindings> {
  readonly mates = new Map<number, M>();
  readonly zeds = new Map<number, Infected<T>>();
  readonly pinned = new Set<number>();
  readonly pinBy = new Map<number, number>();
  private lastSwipe = 0;

  constructor(protected readonly deps: D) {}
  protected abstract addMate(r: RosterEntry): M;
  protected abstract equip(m: M, wi: number): void;
  protected abstract infected(type: number, id: number): T;
  protected abstract releaseChibi(c: T): void;
  /** The room's roster changed: drop teammates who left, add those who joined (not `myId`). */
  sync(list: RosterEntry[], myId: number): void {
    const ids = new Set(list.map((r) => r.id));
    for (const [id, m] of this.mates)
      if (!ids.has(id)) {
        if ('releaseAction' in this.deps.sfx) this.deps.sfx.releaseAction(m, false);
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
        const chibi = this.infected(type, id);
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
}
