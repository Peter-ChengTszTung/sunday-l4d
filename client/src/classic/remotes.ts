// Presentation of remote actors. Roster, snapshots and interpolation are common.
import {
  RemoteState,
  type Companion,
  type Infected,
  ACT,
  ACT_HEAR,
  interpolate,
  movePartner,
} from '../remote-state';
export { ACT } from '../remote-state';
import * as pc from 'playcanvas';
import {
  PLAYER,
  WEAPONS,
  ZTYPES,
  ZT,
  ZSTATE,
  PSTATE,
  PSTATUS,
  SURVIVORS,
  ANIM,
  MEDS,
  isBoss,
  BUBBLE,
  PIGGY,
} from '../../../shared/constants';
import { isIndoor, type Level } from '../../../shared/level';
import type { RosterEntry } from '../../../shared/protocol';
import { SNORER } from '../../../shared/bosses';
import { Chibi, ActionTag, survivorLook, zombieLook, nameTag, type ChibiLook } from './chibi';
import { worldGun } from './viewmodel';
import { app, setMateTorches, MATE_TORCHES, type MateTorch } from './gfx';
import {
  RAD,
  AIM_TILT_UP,
  AIM_TILT_DOWN,
  CARRIED,
  MATE_SWINGS,
  MATE_TOSS,
  TOSS_BACK,
  MATE_SHOVE,
  mateSwingPose,
  hex,
  FOG_CULL,
  POOL_MAX,
  ASLEEP_FAR,
  ASLEEP_HZ,
  zombiePose,
  teammatePose,
} from '../actor-motion';
export { walls } from '../remote-state';
import type { FX } from './fx';
import type { Sfx } from './audio';
import type { Hud } from './hud';
import type { V3 } from '../shots';
import { t } from '../i18n';

export interface Mate extends Companion<Chibi> {
  name: string;
  look: number;
  color: string;
  tag: pc.Entity;
  gun: pc.Entity | null;
  gunW: number;
  gunPivot: pc.Entity;
  tilt: number;
  stride: number;
  /** Seconds left of the close-in swing pose, and swings seen so far (alternating cuts use it). */ swing: number;
  swings: number;
  /** Seconds left of a throw (MATE_TOSS) and of a shove (MATE_SHOVE); a gun's kick from its last shot (1 -> 0). */
  toss: number;
  shove: number;
  kick: number;
  /** Body drawn (not swallowed by the fog); the name tag shows regardless. */ near: boolean;
  actTag: ActionTag;
}

/** Bar colours: reload yellow, meds pink, revive green (as on the HUD). */
const ACT_COLOR = [0xffffff, 0xffd43b, 0xff7eb6, 0x6be675];
export type Zed = Infected<Chibi>;
interface Corpse {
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

/** How far in front of the shoulder pivot a teammate holds their weapon (m). */
const GUN_Z = -0.36;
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
  private readonly corpses: Corpse[] = [];

  protected infected(type: number, id: number) {
    const rig = this.takeChibi(zombieLook(type, id));
    return rig;
  }

  // ------------------------------------------------------------- teammates
  protected addMate(r: RosterEntry): Mate {
    const chibi = new Chibi(survivorLook(r.look));
    chibi.group.name = `mate-${r.id}`;
    const color = hex(SURVIVORS[r.look % SURVIVORS.length].shirt);
    const tag = nameTag(r.name, color);
    tag.setLocalPosition(0, 1.72, 0);
    chibi.group.addChild(tag);
    const actTag = new ActionTag();
    actTag.entity.setLocalPosition(0, 2.12, 0);
    chibi.group.addChild(actTag.entity);
    chibi.group.enabled = false;
    app.root.addChild(chibi.group);
    const gunPivot = new pc.Entity('gun-pivot');
    gunPivot.setLocalPosition(0.1, 0.74, 0);
    chibi.root.addChild(gunPivot);
    const m: Mate = {
      id: r.id,
      name: r.name,
      look: r.look,
      color,
      chibi,
      tag,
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
      stride: 0,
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
      actTag,
    };
    this.mates.set(r.id, m);
    return m;
  }

  protected equip(m: Mate, w: number) {
    if (m.gunW !== w) {
      // The gun meshes are shared per weapon (see worldGun), so swapping only replaces a small entity.
      m.gun?.destroy();
      m.gun = worldGun(WEAPONS[w]?.id ?? 'pistol');
      // Posed every frame in update: a close-in weapon held upright, a bottle or rattle neck up, a gun pointed.
      m.gun.setLocalPosition(0, 0, GUN_Z);
      m.gun.setLocalScale(1.15, 1.15, 1.15);
      m.gunPivot.addChild(m.gun);
      m.gunW = w;
    }
  }
  /** Teammate `m` swung close-in weapon `wi` (a 'shot' event): play the swing on their chibi. */
  swung(m: Mate, wi: number): void {
    m.swing = MATE_SWINGS[WEAPONS[wi]?.id]?.secs ?? 0.4;
    m.swings++;
  }
  /** Teammate `m` threw something (a 'shot' event with a throwable): the arm goes back and over. */
  tossed(m: Mate): void {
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
  fired(m: Mate): void {
    m.kick = 1;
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
  private actProgress(m: Mate): number {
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
  /** Zombie `id` died: it tumbles away from you as a corpse and pops. */
  kill(id: number, head: boolean): void {
    const { me, sfx, fx } = this.deps;
    const zd = this.zeds.get(id);
    if (!zd) return;
    if (zd.st === ZSTATE.BUBBLE) sfx.at(zd.y).bubblePop(zd.x, zd.z);
    this.zeds.delete(id);
    const dx = zd.x - me.x,
      dz = zd.z - me.z,
      d = Math.hypot(dx, dz) || 1;
    const s = ZTYPES[zd.type].scale;
    zd.chibi.visible = true; // a fog-culled one still pops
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
    this.corpses.push({
      chibi: zd.chibi,
      t: 0,
      vx: (dx / d) * 3,
      vz: (dz / d) * 3,
      x: zd.x,
      y: zd.y,
      z: zd.z,
      scale: s,
    });
    if (head) fx.burst({ x: zd.x, y: zd.y + 1.1 * s, z: zd.z }, 0xffd43b, 5, 4, 0.14, true, 0.4, 5);
    fx.burst(
      { x: zd.x, y: zd.y + 0.8 * s, z: zd.z },
      0xb4f05a,
      isBoss(zd.type) ? 16 : zd.type === ZT.CHARGER ? 9 : 4,
      4,
      0.1 * s,
    );
    sfx.at(zd.y).pop(zd.x, zd.z, zd.type);
  }

  /** Drop every zombie and corpse on screen, and every hold. */
  clear(): void {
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

  /** Ease everyone toward their latest snapshot, pose and draw them, and voice the crowd. */
  update(dt: number, time: number, view: RemotesView): void {
    const { me, sfx, fx } = this.deps;
    const { cam, level: L } = view;
    this.useSight(L);
    const far = L.def.theme.fogFar + FOG_CULL,
      far2 = far * far;
    const inFog = (x: number, y: number, z: number) =>
      (x - cam.x) ** 2 + (y - cam.y) ** 2 + (z - cam.z) ** 2 > far2;
    const k = Math.min(1, dt * 13);
    for (const m of this.mates.values()) {
      if (!m.chibi.group.enabled) continue;
      const px = m.x,
        pz = m.z;
      movePartner(m, k, dt);
      if (m.st === PSTATE.ALIVE && m.speed > 1 && m.speed < 12) {
        const fl = L.floorBelow(m.x, m.y + 0.3, m.z);
        if (Math.abs(m.y - fl) < 0.1) {
          m.stride += m.speed * dt;
          if (m.stride > 1.8) {
            m.stride = 0;
            if (Math.hypot(m.x - cam.x, m.y + PLAYER.eye - cam.y, m.z - cam.z) < 16)
              sfx.at(fl).step(isIndoor(L.floorAt(m.x, fl, m.z)), m.x, m.z);
          }
        }
      }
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
      // Manning a mounted gun, the hands are on it (drawn by mounts.ts), not on a gun of their own.
      // Patching up or reviving, they are in use: the gun is put away. Reloading, it is tipped over to work the magazine.
      const act = m.st === PSTATE.ALIVE ? m.act : ACT.NONE;
      m.actT += dt;
      m.swing -= dt;
      m.toss -= dt;
      m.shove -= dt;
      m.kick = Math.max(0, m.kick - dt * 10);
      const wd = WEAPONS[m.gunW],
        alive = m.st === PSTATE.ALIVE;
      // Throwing (MATE_TOSS): the arm drawn back for the first part, then flung forward. A throwable in hand drawn
      // back to aim (ANIM.LOB) holds the drawn-back pose.
      const tossK = m.toss > 0 ? 1 - m.toss / MATE_TOSS : -1,
        lob = alive && m.toss <= 0 && (m.anim & ANIM.LOB) !== 0;
      const busy = act !== ACT.NONE && m.swing <= 0 && m.toss <= 0;
      // Chapter 5: an ankle held by an Under-Bed (they still aim and fire), a drum on the shoulder, an eye to a scope.
      const carry = alive && (m.status & PSTATUS.CARRY) !== 0,
        riding = alive && (m.status & PSTATUS.RIDE) !== 0;
      const pose = teammatePose(m, this.pinned.has(m.id), tossK, lob, busy ? act : ACT.NONE);
      // Gun up, it points where they look (up or down, as their torch does); otherwise it eases back to level.
      const up =
        m.mount < 0 && (pose === 'aim' || pose === 'run' || pose === 'scope' || pose === 'ride');
      m.tilt +=
        ((up ? Math.max(AIM_TILT_DOWN, Math.min(AIM_TILT_UP, m.aim)) : 0) - m.tilt) *
        Math.min(1, dt * 14);
      // What is in their hands, posed on the pivot each frame: swept round by a swing (MATE_SWINGS, the arms follow
      // it), drawn back over the shoulder and flung forward by a throw, thrust out by a shove, kicked back by a shot.
      let pivotX = m.tilt * RAD,
        pivotY = 0,
        gunX = wd?.melee ? CARRIED : wd?.thrown ? 80 : 0,
        gunZ = act === ACT.RELOAD && !wd?.melee && !wd?.thrown ? 40 : 0,
        gunPush = 0,
        hidden = false;
      if (act === ACT.RELOAD && !wd?.melee && !wd?.thrown) gunX = -30;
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
      if (!wd?.melee && !wd?.thrown) gunX += m.kick * 9;
      m.gunPivot.setLocalEulerAngles(pivotX, pivotY, 0);
      if (m.gun) {
        m.gun.enabled = alive && m.mount < 0 && act !== ACT.HEAL && act !== ACT.REVIVE && !hidden;
        m.gun.setLocalEulerAngles(gunX, 0, gunZ);
        m.gun.setLocalPosition(0, 0, GUN_Z - gunPush + m.kick * 0.06);
      }
      m.chibi.aimPitch = m.tilt;
      const legs = m.chibi.survivorLegs!;
      legs.update((m.anim & ANIM.CROUCH) !== 0 && !riding, m.x - px, m.z - pz, m.ry, dt);
      m.chibi.animate(pose, time, dt, riding ? 2 : (busy || carry) && m.speed > 1 ? 1 : 0);
      // Keep the grip at the lowered shoulder through the stance transition.
      m.gunPivot.setLocalPosition(0.1, 0.74 - 0.04 * legs.weight, -0.09 * legs.weight);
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
      interpolate(z, k);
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
      c.chibi.tumble(
        Math.min(1.5, c.t * 6),
        Math.sin(Math.min(1, c.t / 0.4) * Math.PI) * 0.35,
        Math.min(1, c.t / 0.4),
        dt,
      );
      if (c.t > 0.4) {
        fx.poof(
          { x: c.x, y: c.y + 0.2 * c.scale, z: c.z },
          0xf3f0ff,
          c.scale > 1.5 ? 14 : 6,
          0.3 * c.scale,
        );
        this.releaseChibi(c.chibi);
        this.corpses.splice(i, 1);
      }
    }
    this.audio(dt, cam, view.listenY);
  }
}
