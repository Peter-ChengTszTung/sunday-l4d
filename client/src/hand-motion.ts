// The two rigs use the same action timeline and world-space effect origin.
// Only the held mesh, its pose and the character's hands belong to the skin.
import * as pc from 'playcanvas';
import { WEAPONS, type WeaponDef } from '../../shared/constants';
type GunId = WeaponDef['id'];

/** Vertical FOV of the first-person camera: fixed, so the gun looks the same whatever the world FOV is. */
export const VM_FOV = 52;
const _mv = new pc.Vec3(),
  _mq = new pc.Quat();

/** One pose of a close-in swing at progress `k` (0..1): rig offset (x, y, z) from its rest position and rotation (rx, ry, rz). */
type SwingKey = [k: number, x: number, y: number, z: number, rx: number, ry: number, rz: number];
/** Rest pose of every close-in weapon: upright at the right of the screen (positive rx tips the business end up). */
export const HELD: SwingKey = [0, 0, 0, 0, 1.05, 0.25, -0.2];
const rest = (k: number): SwingKey => [k, HELD[1], HELD[2], HELD[3], HELD[4], HELD[5], HELD[6]];
/**
 * First-person swings, one style per weapon. `secs`: how long the whole motion takes (under the
 * weapon's `rate`); `keys`: poses to ease through; `alt`: a second set used on every other swing.
 * Positive ry turns the tip toward the left of the screen.
 */
export const SWINGS: Partial<Record<GunId, { secs: number; keys: SwingKey[]; alt?: SwingKey[] }>> =
  {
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
export function swingPose(keys: SwingKey[], k: number): SwingKey {
  let i = 1;
  while (i < keys.length - 1 && keys[i][0] < k) i++;
  const a = keys[i - 1],
    b = keys[i],
    u = Math.min(1, Math.max(0, (k - a[0]) / (b[0] - a[0] || 1))),
    e = u * u * (3 - 2 * u);
  for (let j = 1; j < 7; j++) _swing[j] = a[j] + (b[j] - a[j]) * e;
  return _swing;
}

export abstract class HandMotion {
  protected readonly cam = new pc.Entity('vm-camera');
  protected abstract readonly guns: { ent: pc.Entity; muzzle: readonly [number, number, number] }[];
  protected current = 0;
  protected kick = 0;
  protected swap = 0;
  protected reload = 0; // 0..1 progress, 0 = idle
  protected shoveT = 0;
  /** Close-in swing (1 -> 0 over a swing) and throw flick. */
  protected swingT = 0;
  protected tossT = 0;
  protected melee: boolean[];
  /** Throwables: held loosely at the right; `aim` (0..1) is the arm drawn back for a throw, `held` whether there is one in the hand. */
  protected thrown: boolean[];
  protected mounted: boolean[];
  protected aim = 0;
  protected aimWant = false;
  protected held = true;
  /** Swings made so far (alternating styles use it). */
  protected swings = 0;
  protected flashT = 0;
  protected bob = 0;
  protected swayX = 0;
  protected swayY = 0;
  visible = true;
  constructor(protected readonly ids: GunId[]) {
    this.melee = ids.map((id) => !!WEAPONS.find((w) => w.id === id)?.melee);
    this.thrown = ids.map((id) => !!WEAPONS.find((w) => w.id === id)?.thrown);
    this.mounted = ids.map((id) => WEAPONS.find((w) => w.id === id)?.slot === 'mount');
  }
  abstract setWeapon(i: number): void;

  capture() {
    return {
      current: this.current,
      kick: this.kick,
      swap: this.swap,
      reload: this.reload,
      shoveT: this.shoveT,
      swingT: this.swingT,
      tossT: this.tossT,
      aim: this.aim,
      aimWant: this.aimWant,
      held: this.held,
      swings: this.swings,
      flashT: this.flashT,
      bob: this.bob,
      swayX: this.swayX,
      swayY: this.swayY,
      visible: this.visible,
    };
  }
  restore({ current, ...state }: ReturnType<HandMotion['capture']>) {
    this.setWeapon(current);
    Object.assign(this, state);
    if (state.flashT > 0) this.flash.setLocalPosition(...this.guns[current].muzzle);
  }
  protected abstract readonly flash: pc.Entity;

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
}
