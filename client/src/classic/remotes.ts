// Presentation of remote actors. Roster, snapshots and interpolation are common.
import {
  RemoteState,
  type Companion,
  type ActorView,
  type SelfView,
  companion,
  type Infected,
  ACT,
  movePartner,
} from '../remote-state';
export { ACT, type SelfView } from '../remote-state';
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
} from '../../../shared/constants';
import { isIndoor } from '../../../shared/level';
import type { RosterEntry } from '../../../shared/protocol';
import { SNORER } from '../../../shared/bosses';
import { Chibi, ActionTag, survivorLook, zombieLook, nameTag, type ChibiLook } from './chibi';
import { worldGun } from './viewmodel';
import { app, setMateTorches } from './gfx';
import { nearestTorches } from '../torches';
import {
  RAD,
  CARRIED,
  MATE_SWINGS,
  TOSS_BACK,
  MATE_SHOVE,
  mateSwingPose,
  hex,
  POOL_MAX,
} from '../actor-motion';
export { walls } from '../remote-state';
import type { FX } from './fx';
import type { Sfx } from './audio';
import type { Hud } from './hud';
import { t } from '../i18n';

export interface Mate extends Companion<Chibi> {
  name: string;
  look: number;
  color: string;
  tag: pc.Entity;
  gun: pc.Entity | null;
  gunPivot: pc.Entity;
  stride: number;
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

export type RemotesView = ActorView;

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
const grip = new pc.Vec3();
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
      ...companion(r.id, chibi),
      name: r.name,
      look: r.look,
      color,
      tag,
      gun: null,
      gunPivot,
      stride: 0,
      actTag,
    };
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

  /** Ease everyone toward their latest snapshot, pose and draw them, and voice the crowd. */
  update(dt: number, time: number, view: RemotesView): void {
    const { sfx, fx } = this.deps;
    const { cam, level: L } = view;
    this.beginFrame(L);
    for (const m of this.mates.values()) {
      if (!m.received || m.st === PSTATE.DEAD) continue;
      const px = m.x,
        pz = m.z;
      movePartner(m, dt);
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
      const near = !this.inFog(cam, m.x, m.y + 0.8, m.z);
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
      m.kick = Math.max(0, m.kick - dt * 10);
      const { act, pose, covering, tossK, concurrentReload, held, stride } = m.gesture.step(
        m,
        this.pinned.has(m.id),
        dt,
      );
      const wd = WEAPONS[m.gunW],
        riding = stride === 2;
      // What is in their hands, posed on the pivot each frame: swept round by a swing (MATE_SWINGS, the arms follow
      // it), drawn back over the shoulder and flung forward by a throw, thrust out by a shove, kicked back by a shot.
      let pivotX = m.tilt * RAD,
        pivotY = 0,
        gunX = wd?.melee ? CARRIED : wd?.thrown ? 80 : 0,
        gunZ = (act === ACT.RELOAD || concurrentReload) && !wd?.melee && !wd?.thrown ? 40 : 0,
        gunPush = 0,
        hidden = false;
      if ((act === ACT.RELOAD || concurrentReload) && !wd?.melee && !wd?.thrown) gunX = -30;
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
      if (m.gun) {
        m.gun.enabled = held && !hidden;
        m.gun.setLocalEulerAngles(gunX, 0, gunZ);
        if (covering) m.gun.setLocalPosition(0, 0.05, -0.027 + m.kick * 0.036);
        else m.gun.setLocalPosition(0, 0, GUN_Z - gunPush + m.kick * 0.06);
      }
      m.chibi.aimPitch = m.tilt;
      m.chibi.braced = covering;
      const legs = m.chibi.survivorLegs!;
      legs.update((m.anim & ANIM.CROUCH) !== 0 && !riding, m.x - px, m.z - pz, m.ry, dt);
      m.chibi.animate(pose, time, dt, stride);
      // A downed survivor supports the body on the free arm. Follow the
      // hand through the fall and counter the prone torso tilt.
      if (covering) {
        m.gunPivot.setLocalPosition(m.chibi.rightGrip(grip));
        m.gunPivot.setLocalEulerAngles(pivotX - m.chibi.bodyPitch * RAD, pivotY, 0);
      } else {
        m.gunPivot.setLocalEulerAngles(pivotX, pivotY, 0);
        m.gunPivot.setLocalPosition(0.1, 0.74 - 0.04 * legs.weight, -0.09 * legs.weight);
      }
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
    setMateTorches(nearestTorches(this.mates.values(), cam));
    this.updateInfected(dt, time, view);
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
