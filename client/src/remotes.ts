// Presentation of remote actors. Roster, snapshots and interpolation are common.
import { leftBehind, MAX_FALLEN, recycle, type Remains } from './realism/remains';
import {
  RemoteState,
  type Companion,
  type ActorView,
  type SelfView,
  companion,
  type Infected,
  ACT,
  ACT_HEAR,
  actOf,
  movePartner,
} from './remote-state';
export { ACT, type SelfView } from './remote-state';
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
  PSTATE,
  PSTATUS,
  SURVIVORS,
  ANIM,
  MEDS,
  animMed,
  isBoss,
  isPillow,
} from '../../shared/constants';
import { isIndoor } from '../../shared/level';
import type { RosterEntry } from '../../shared/protocol';
import { SNORER } from '../../shared/bosses';
import { Chibi, survivorLook, zombieLook, type ChibiLook } from './chibi';
import { Portage, type Load } from './realism/portage';
import { Clearance, crowding } from './realism/clearance';
import { Nameplate } from './realism/ui/nameplate';
import { type Gun, handledGun, pulse, articulate } from './realism/gear';
import { app, setMateTorches } from './gfx';
import { nearestTorches } from './torches';
import {
  RAD,
  CARRIED,
  MATE_SWINGS,
  TOSS_BACK,
  MATE_SHOVE,
  mateSwingPose,
  hex,
  POOL_MAX,
  zombiePose,
} from './actor-motion';
export { walls } from './remote-state';
import type { FX } from './fx';
import type { Sfx } from './audio';
import type { Hud } from './hud';
import type { V3 } from './shots';
import { t } from './i18n';

type Figure = Omit<Mate, 'tag'>;
type LocalPose = SelfView & {
  hp?: number;
  reviving: number;
  status: number;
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
  gunPivot: pc.Entity;
  pace: Pace;
  clearance: Clearance;
  care?: Care;
  cargo?: Portage;
  assistYaw?: number;
  assistTime?: number;
  assistReload?: number;
  carried: Gun | null;
}

const ACT_COLOR = ['#f4f1e7', '#f0b65f', '#a6e1d4', '#a6e1d4'];
export type Zed = Infected<Chibi>;
interface Corpse extends Remains {
  fall?: Collapse;
  chibi: Chibi;
  vx: number;
  vz: number;
  scale: number;
}

export interface RemotesView extends ActorView {
  doors: number;
  mounts: Mounts;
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

export class Remotes extends RemoteState<Chibi, Mate, RemotesDeps> {
  private readonly corpses: Corpse[] = [];
  private nextScuff = 0;
  private openDoors = 0;
  private readonly lines = new ClimbLines();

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
      ...companion(r.id, chibi),
      name: r.name,
      look: r.look,
      color,
      carried: null,
      gun: null,
      gunPivot,
      pace: new Pace(),
      clearance: new Clearance(),
    };
  }
  protected addMate(r: RosterEntry): Mate {
    const base = this.figure(r),
      { chibi, color } = base;
    const tag = new Nameplate(r.id, r.name, color, chibi.group);
    const m: Mate = { ...base, tag };
    return m;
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

  // ----------------------------------------------------------------- frame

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
    m.kick = Math.max(0, m.kick - (m.kick === 1 ? Math.min(dt, 0.032) : dt) * 6.65);
    const impulse = impulseAt(m.kick);
    const { act, pose, alive, covering, tossK, helping, concurrentReload, cover, held, stride } =
      m.gesture.step(m, this.pinned.has(m.id), dt);
    const wd = WEAPONS[m.gunW],
      riding = stride === 2;
    if (concurrentReload) m.assistReload = (m.assistReload ?? 0) + dt;
    else if (m.assistReload) m.assistReload = 0;
    const progress = concurrentReload
      ? Math.min(1, (m.assistReload ?? 0) / (WEAPONS[m.gunW]?.reload || 1))
      : act === ACT.RELOAD
        ? Math.min(1, this.actProgress(m))
        : 0;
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
      m.gun.enabled = held && !hidden;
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
    m.chibi.animate(pose, time, dt, stride);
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
    m.reviving = me.reviving;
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

  protected advanceMotion(
    z: Zed,
    oldX: number,
    oldZ: number,
    dt: number,
    time: number,
    { level: L, cam }: ActorView,
  ) {
    const { sfx, fx } = this.deps;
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
  }

  protected preparePose(z: Zed, riding: boolean, { level: L, cam }: ActorView) {
    z.chibi.motion?.floor.locate(riding ? null : L, z.x, z.y, z.z, z.ry, ZTYPES[z.type].scale);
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
  }

  /** Ease everyone toward their latest snapshot, pose and draw them, and voice the crowd. */
  update(dt: number, time: number, view: RemotesView): void {
    const { sfx, fx } = this.deps;
    const { cam, level: L } = view;
    this.beginFrame(L);
    this.openDoors = view.doors;
    for (const m of this.mates.values()) {
      if (!m.received || m.st === PSTATE.DEAD) {
        m.tag.hide();
        continue;
      }
      const px = m.x,
        pz = m.z;
      movePartner(m, dt);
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
      const near = !this.inFog(cam, m.x, m.y + 0.8, m.z);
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
    setMateTorches(nearestTorches(this.mates.values(), cam));
    this.updateInfected(dt, time, view);
    for (let i = this.corpses.length - 1; i >= 0; i--) {
      const c = this.corpses[i];
      c.t += dt;
      if (!c.roll) {
        if (leftBehind(c, dt, cam, this.far2)) {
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
}
