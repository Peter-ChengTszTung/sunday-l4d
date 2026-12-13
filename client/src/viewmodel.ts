// First-person weapon rig. Lives in its own layer and is drawn by a second
// camera that clears depth, so the gun never clips into walls.
import { fatigue } from './realism/stains';
import { comfort } from './realism/comfort';
import type { Carriage } from './realism/carriage';
import * as pc from 'playcanvas';

import { app, setRot, setGlint, VM } from './gfx';
import { PLAYER, WEAPONS, type WeaponDef } from '../../shared/constants';
import { buildGun, pulse, articulate, type Gun } from './realism/gear';
import { burn, flare, impulseAt } from './realism/pulse';
import { installLens } from './realism/lens';
import { Care, type Track } from './realism/care';
import { Clearance } from './realism/clearance';
import { Portage, type Load } from './realism/portage';
import { handling } from './realism/handling';
import { Arm } from './realism/reach';
import { clamp, ease } from './realism/forge';
export { worldGun, gunMuzzle, buildGun, type Gun } from './realism/gear';
type GunId = WeaponDef['id'];

/** Vertical FOV of the first-person camera: fixed, so the gun looks the same whatever the world FOV is. */
const VM_FOV = 52;
const _mv = new pc.Vec3(),
  _mq = new pc.Quat();

/** One pose of a close-in swing at progress `k` (0..1): rig offset (x, y, z) from its rest position and rotation (rx, ry, rz). */
type SwingKey = [k: number, x: number, y: number, z: number, rx: number, ry: number, rz: number];
/** Rest pose of every close-in weapon: upright at the right of the screen (positive rx tips the business end up). */
const HELD: SwingKey = [0, 0, 0, 0, 1.05, 0.25, -0.2];
const rest = (k: number): SwingKey => [k, HELD[1], HELD[2], HELD[3], HELD[4], HELD[5], HELD[6]];
/**
 * First-person swings, one style per weapon. `secs`: how long the whole motion takes (under the
 * weapon's `rate`); `keys`: poses to ease through; `alt`: a second set used on every other swing.
 * Positive ry turns the tip toward the left of the screen.
 */
const SWINGS: Partial<Record<GunId, { secs: number; keys: SwingKey[]; alt?: SwingKey[] }>> = {
  // Bonk Bat: a flat baseball swing. Wound up over the right shoulder, then levelled and swept right to left.
  bat: {
    secs: 0.46,
    keys: [
      rest(0),
      [0.2, 0.03, 0.04, 0.04, 0.8, -0.55, -0.45],
      [0.48, -0.2, -0.03, -0.12, 0.18, 0.75, 0.25],
      [0.62, -0.36, -0.05, -0.06, 0.22, 1.5, 0.45],
      rest(1),
    ],
  },
  // Snip-Snap: quick diagonal cuts that alternate, forehand (top right to bottom left) then backhand.
  machete: {
    secs: 0.3,
    keys: [
      rest(0),
      [0.16, 0.07, 0.11, 0.02, 1.55, -0.25, -0.55],
      [0.5, -0.27, -0.15, -0.14, -0.3, 0.95, 0.75],
      rest(1),
    ],
    alt: [
      rest(0),
      [0.16, -0.3, -0.1, 0.0, 0.25, 1.15, 0.85],
      [0.5, 0.1, 0.1, -0.14, 1.05, -0.7, -0.7],
      rest(1),
    ],
  },
};
const _swing: SwingKey = [0, 0, 0, 0, 0, 0, 0];
/** The swing pose at progress `k`, eased between the two keys around it (into `_swing`). */
function swingPose(keys: SwingKey[], k: number): SwingKey {
  let i = 1;
  while (i < keys.length - 1 && keys[i][0] < k) i++;
  const a = keys[i - 1],
    b = keys[i],
    u = Math.min(1, Math.max(0, (k - a[0]) / (b[0] - a[0] || 1))),
    e = u * u * (3 - 2 * u);
  for (let j = 1; j < 7; j++) _swing[j] = a[j] + (b[j] - a[j]) * e;
  return _swing;
}

export class ViewModel {
  private root = new pc.Entity('viewmodel');
  private readonly care = new Care(this.root, true);
  private action: Track | null = null;
  private progress = 0;
  private cam = new pc.Entity('vm-camera');
  private rig = new pc.Entity('rig');
  private guns: Gun[] = [];
  private arms: Arm[] = [];
  private look = -1;
  private clock = 0;
  private moveBlend = 0;
  private flashSeed = 0;
  private scale = 1;
  private flash: pc.Entity;
  private current = 0;
  private kick = 0;
  private swap = 0;
  private reload = 0; // 0..1 progress, 0 = idle
  private shoveT = 0;
  /** Close-in swing (1 -> 0 over a swing) and throw flick. */
  private swingT = 0;
  private tossT = 0;
  private melee: boolean[];
  /** Throwables: held loosely at the right; `aim` (0..1) is the arm drawn back for a throw, `held` whether there is one in the hand. */
  private thrown: boolean[];
  private mounted: boolean[];
  private aim = 0;
  private aimWant = false;
  private held = true;
  private ids: GunId[];
  /** Swings made so far (alternating styles use it). */
  private swings = 0;
  private flashT = 0;
  private bob = 0;
  private swayX = 0;
  private swayY = 0;
  visible = true;
  space = 0;
  private cargo?: Portage;
  private readonly clearance = new Clearance();

  constructor(ids: GunId[]) {
    this.ids = ids;
    this.melee = ids.map((id) => !!WEAPONS.find((w) => w.id === id)?.melee);
    this.thrown = ids.map((id) => !!WEAPONS.find((w) => w.id === id)?.thrown);
    this.mounted = ids.map((id) => WEAPONS.find((w) => w.id === id)?.slot === 'mount');
    // Parked far below the level so nothing in the world layer is ever near it.
    this.root.setPosition(0, -500, 0);
    const cam = this.cam;
    cam.addComponent('camera', {
      fov: VM_FOV,
      nearClip: 0.01,
      farClip: 10,
      priority: 1,
      layers: [VM],
      clearColorBuffer: false,
      clearDepthBuffer: true,
    });
    this.root.addChild(cam);
    installLens(app, cam, true);
    this.root.addChild(this.rig);
    this.flash = flare(true);
    this.rig.addChild(this.flash);
    app.root.addChild(this.root);
    this.setWeapon(0);
  }

  setLoad(key?: Load) {
    if (this.cargo?.key === key) return;
    this.cargo?.node.destroy();
    this.cargo = key ? new Portage(this.root, key, true) : undefined;
  }
  setCare(action: Track | null, progress = 0) {
    if (this.action && !action && !this.rig.enabled) this.swap = 0.735;
    this.action = action;
    this.progress = progress;
  }
  setLook(look: number, hp: number = PLAYER.hp, down = false) {
    if (this.look !== look) {
      for (const arm of this.arms) arm.dispose();
      this.arms = [new Arm(this.root, -1, look), new Arm(this.root, 1, look)];
    }
    const value = fatigue(hp, down, look);
    for (const arm of this.arms) arm.wear(value);
    this.look = look;
  }
  setWeapon(i: number) {
    if (this.current !== i) {
      this.swap = 1;
      this.kick = 0;
      this.flashT = 0;
      this.swingT = 0;
      this.aim = 0;
    }
    if (this.guns[this.current]) this.guns[this.current].ent.enabled = false;
    this.current = i;
    let gun = this.guns[i];
    if (!gun) {
      gun = buildGun(this.ids[i]);
      this.rig.addChild(gun.ent);
      this.guns[i] = gun;
    }
    gun.ent.enabled = true;
    this.scale = this.mounted[i] ? 0.865 : this.thrown[i] ? 0.955 : this.melee[i] ? 0.89 : 1;
    this.rig.setLocalScale(this.scale, this.scale, this.scale);
    this.reload = 0;
  }

  fire() {
    if (this.melee[this.current]) {
      this.swingT = 1;
      this.swings++;
      return;
    }
    this.kick = 1;
    const g = this.guns[this.current];
    pulse(g);
    if (g.id === 'bubble' || g.id === 'splash' || this.thrown[this.current]) return;
    this.flashSeed = (this.flashSeed + 2.39996) % (2 * Math.PI);
    this.flashT = 0.067;
    this.flash.setLocalPosition(...g.muzzle);
  }
  /**
   * Where the current gun's muzzle is drawn this frame, as a world-space point that lands on the same
   * pixel when seen through `worldCam`. The gun is drawn by its own camera with its own FOV, so the rig
   * position can't be used directly: the muzzle is taken from the posed rig (kick, sway, bob, reload
   * all included), in the first-person camera's view space, and its sideways/vertical offset is rescaled
   * by the ratio of the two FOVs at the same depth. Call after `update`.
   */
  muzzleWorld(worldCam: pc.Entity, out: { x: number; y: number; z: number }): void {
    const gun = this.guns[this.current],
      [mx, my, mz] = gun.muzzle;
    // Gun space -> world -> first-person view space (x right, y up, -z forward).
    gun.ent.getWorldTransform().transformPoint(_mv.set(mx, my, mz), _mv);
    _mv.sub(this.cam.getPosition());
    _mq.copy(this.cam.getRotation()).invert().transformVector(_mv, _mv);
    const k = Math.tan((worldCam.camera!.fov * Math.PI) / 360) / Math.tan((VM_FOV * Math.PI) / 360);
    _mv.x *= k;
    _mv.y *= k;
    worldCam.getRotation().transformVector(_mv, _mv);
    const p = worldCam.getPosition();
    out.x = p.x + _mv.x;
    out.y = p.y + _mv.y;
    out.z = p.z + _mv.z;
  }
  setReload(progress: number): void {
    this.reload = progress;
  }
  shove(): void {
    this.shoveT = 1;
  }
  /** Throwing the carried throwable: the free hand flicks forward. */
  toss(): void {
    this.tossT = 1;
    this.aim = 0;
  }
  /** A throwable in hand: `aiming` draws the arm back; `held` false shows an empty hand (just thrown). */
  setAim(aiming: boolean, held: boolean): void {
    this.aimWant = aiming;
    this.held = held;
  }

  placement() {
    const p = this.rig.getLocalPosition(),
      r = this.rig.getLocalEulerAngles();
    return [p.x, p.y, p.z, r.x, r.y, r.z];
  }
  update(
    dt: number,
    moving: number,
    lookDX: number,
    lookDY: number,
    crouch = 0,
    sights = 0,
    body?: Carriage,
  ): void {
    this.root.enabled = this.visible;
    setGlint(0);
    if (!this.visible) {
      this.clearance.reset();
      return;
    }
    if (!this.arms.length) this.setLook(0);
    const { sin, cos, PI, min, max } = Math;
    const i = this.current,
      gun = this.guns[i],
      id = gun.id;
    const mount = this.mounted[i],
      thrown = this.thrown[i],
      melee = this.melee[i];
    this.kick = max(0, this.kick - dt * (mount ? 9.2 : 6.65));
    this.swap = max(0, this.swap - dt * 4.72);
    this.shoveT = max(0, this.shoveT - dt * 3.2);
    this.tossT = max(0, this.tossT - dt * 3.4);
    this.swingT = max(0, this.swingT - dt / (SWINGS[id]?.secs ?? 0.4));
    // Guarantee the first luminous frame on a slow client.
    this.flashT -= this.flashT === 0.067 ? min(dt, 0.0167) : dt;
    const k = this.kick,
      pulseTime = 1 - this.flashT / 0.067;
    setGlint(clamp(1 - pulseTime) * comfort.flash);
    burn(
      this.flash,
      pulseTime,
      this.flashSeed,
      mount ? 0.158 : id === 'shotgun' ? 0.126 : gun.support <= 0 ? 0.054 : 0.093,
    );
    this.clock += dt;
    const damp = 1 - Math.exp(-dt * 13);
    if (!body) {
      this.moveBlend += (moving - this.moveBlend) * damp;
      this.bob += dt * (5 + this.moveBlend * 5.3) * (1 - 0.235 * crouch);
    }
    // Input gives displacement since the last frame, so use angular rate
    // for inertia. One continuous turn feels the same at 30 and 144 Hz.
    const perFrame = dt > 0 ? comfort.motion / (60 * dt) : 0;
    this.swayX += (clamp(-lookDX * perFrame * 0.00048, -0.047, 0.047) - this.swayX) * damp;
    this.swayY += (clamp(lookDY * perFrame * 0.00052, -0.041, 0.041) - this.swayY) * damp;
    const r = sin(PI * clamp(this.reload)),
      motion = handling(id, this.reload, gun.support <= 0),
      re = motion.lift;
    const hip = 1 - sights,
      dip = ease(this.swap);
    const wave = this.bob;
    const m = this.moveBlend * (1 - 0.55 * crouch);
    const drift =
      body?.armX ?? 0.00287 * sin(this.clock * 1.71) + 0.011 * m * cos(0.5 * wave + 0.4);
    const heave = body?.armY ?? 0.00316 * sin(this.clock * 2.26) + 0.0082 * m * sin(wave - 0.21);
    const breath = body?.armZ ?? 0.0045 * cos(this.clock * 2.26) + 0.008 * m * cos(wave + 0.33);
    const close = gun.support <= 0;
    const rear = close ? 0.363 : id === 'bubble' ? 0.416 : 0.39;
    const inward = close ? 0.117 : 0.137;
    const aimHeight = (gun.sightY + 0.003) * this.scale;
    // A delayed shoulder response separates the brief contact impulse
    // from the slower recovery, with a little overshoot at the end.
    const impulse = impulseAt(k);
    const lift = (close ? 0.148 : id === 'shotgun' ? 0.153 : 0.092) * impulse;
    const hipDrop = close ? 0.119 : gun.sightY > 0.12 ? 0.164 : 0.146;
    const pitch = close ? 0.028 : 0.041;
    const shove = sin(this.shoveT * PI);
    let x = (inward - 0.016 * crouch + drift + this.swayX) * hip + motion.x + 0.056 * shove;
    let y =
      (-hipDrop + 0.011 * crouch + heave + this.swayY) * hip -
      aimHeight * sights -
      dip * 0.34 +
      motion.y -
      0.152 * shove;
    let z =
      -rear +
      sights * (close ? -0.012 : -0.058) +
      0.034 * impulse +
      0.032 * shove +
      breath * hip +
      motion.z;
    let rx =
      pitch * hip +
      lift +
      motion.rx -
      dip * 0.78 -
      0.16 * shove +
      ((body?.armPitch ?? 0.013 * m * sin(wave)) - 0.09 * this.swayY) * hip;
    let ry =
      (0.153 + this.swayX * 1.34 + (body?.armYaw ?? -0.012 * m * sin(wave * 0.5))) * hip +
      motion.ry +
      impulse * 0.016 * sin(this.flashSeed);
    let rz =
      (-0.044 + (body?.armRoll ?? drift * 1.6) + this.swayX * 1.46) * hip +
      motion.rz -
      0.061 * impulse * cos(this.flashSeed);
    if (melee) {
      const sw = SWINGS[id];
      const p =
        this.swingT > 0 && sw
          ? swingPose(this.swings % 2 === 0 && sw.alt ? sw.alt : sw.keys, 1 - this.swingT)
          : HELD;
      x += p[1] + 0.065;
      y += p[2] - 0.006;
      z += p[3] - 0.038;
      rx += p[4] - 0.092;
      ry += p[5] - 0.173;
      rz += p[6] + 0.174;
    } else if (thrown) {
      this.aim += ((this.aimWant ? 1 : 0) - this.aim) * damp;
      const a = this.aim;
      x += 0.058 + 0.042 * a;
      y += 0.012 + 0.108 * a;
      z += -0.083 + 0.04 * a;
      rx += 1.41 + 0.59 * a;
      ry += 0.084 * a;
      rz -= 0.074 + a * 0.17;
    } else if (mount) {
      x = this.swayX * 0.5 + 0.002 * sin(this.flashSeed) * k;
      y = -0.213 - 0.299 * dip - 0.069 * r + this.swayY * 0.5;
      z = -0.556 + 0.023 * impulse;
      rx = k * 0.029 - r * 0.253 - dip * 0.623;
      ry = this.swayX;
      rz = 0;
    }
    // Leave more of the contact in view. Aiming and full gestures
    // own the camera plane, and share the exact original transforms.
    const tuck = this.clearance.settle(dt, this.space);
    if (!mount && !melee && !thrown) {
      const fold =
        comfort.motion * tuck * hip * (1 - re) * (1 - dip) * (1 - shove) * (1 - 0.491 * impulse);
      x += 0.019 * fold;
      y -= (close ? 0.038 : 0.065) * fold;
      z += (close ? 0.033 : 0.041) * fold;
      rx -= (close ? 0.066 : 0.085) * fold;
      ry -= 0.041 * fold;
      rz -= 0.211 * fold;
    }
    if (this.cargo) {
      this.cargo.first(dt, this.clock, this.cam.camera!.aspectRatio, drift, heave, re);
      rz -= 0.083 * hip;
      x += 0.02 * hip;
    }
    this.rig.setLocalPosition(x, y, z);
    setRot(this.rig, rx, ry, rz);
    gun.ent.enabled = !thrown || this.held;
    articulate(gun, dt, this.reload);
    const occupied = this.shoveT > 0 || this.tossT > 0 || this.swingT > 0;
    const cover = this.care.covering(
      dt,
      this.action === 'revive',
      k > 0,
      occupied || this.reload > 0 || this.aimWant || sights > 0.1,
    );
    const help = occupied || k > 0 || cover ? null : this.action;
    this.care.channel(help, this.progress);
    this.rig.enabled = !help;
    if (help) {
      for (const arm of this.arms) arm.help(this.care.hands);
      return;
    }
    for (const arm of this.arms) {
      // The support hand leaves the load briefly to help a partner,
      // reload, shove or throw. It cannot also brace the sidearm.
      if (this.cargo && arm === this.arms[0] && !this.shoveT && !this.tossT && this.reload <= 0) {
        arm.steady(this.cargo.hand);
        continue;
      }
      arm.follow(
        this.rig,
        gun,
        this.scale,
        mount,
        melee,
        thrown,
        !this.held,
        this.reload,
        this.shoveT,
        this.tossT,
        this.clock,
      );
    }
  }
  dispose() {
    this.root.destroy();
    setGlint(0);
  }
}
