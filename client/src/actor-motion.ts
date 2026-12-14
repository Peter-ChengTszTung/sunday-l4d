// One vocabulary from simulation and wire state to both animation rigs.
// Numeric keys are the protocol values. Extending an enum requires an
// explicit mapping, including intentional aliases such as a suspended pose.
import {
  ANIM,
  PSTATE,
  PSTATUS,
  isCommon,
  SLEEP_ACT,
  ZSTATE,
  ZT,
  WEAPONS,
} from '../../shared/constants';
import type { Pose } from './cast';
/** A teammate's hands-busy action, from their ANIM bits. */
export const ACT = { NONE: 0, RELOAD: 1, HEAL: 2, REVIVE: 3 } as const;

type Values<T> = T[keyof T];
export const infectedPoses = {
  [ZSTATE.IDLE]: 'idle',
  [ZSTATE.RUN]: 'run',
  [ZSTATE.ATTACK]: 'attack',
  [ZSTATE.STAGGER]: 'stagger',
  [ZSTATE.WINDUP]: 'windup',
  [ZSTATE.LEAP]: 'leap',
  [ZSTATE.CHARGE]: 'charge',
  [ZSTATE.PIN]: 'pin',
  [ZSTATE.RING]: 'ring',
  [ZSTATE.ALERT]: 'alert',
  [ZSTATE.CLIMB]: 'climb',
  [ZSTATE.BUBBLE]: 'stagger',
} as const satisfies Record<Values<typeof ZSTATE>, Pose>;
export const sleepPoses = {
  [SLEEP_ACT.SWAY]: 'idle',
  [SLEEP_ACT.DOZE]: 'doze',
  [SLEEP_ACT.RUB_EYES]: 'rubEyes',
  [SLEEP_ACT.ROAM]: 'shuffle',
} as const satisfies Record<Values<typeof SLEEP_ACT>, Pose>;
export const handPoses = {
  [ACT.NONE]: 'aim',
  [ACT.RELOAD]: 'reload',
  [ACT.HEAL]: 'heal',
  [ACT.REVIVE]: 'revive',
} as const satisfies Record<Values<typeof ACT>, Pose>;

export function zombiePose(z: { type: number; st: number; aux: number }): Pose {
  if (z.st !== ZSTATE.IDLE) return infectedPoses[z.st as Values<typeof ZSTATE>] ?? 'idle';
  if (z.type === ZT.WEEPER) return 'sit';
  return isCommon(z.type) ? (sleepPoses[z.aux as Values<typeof SLEEP_ACT>] ?? 'idle') : 'idle';
}

interface Survivor {
  st: number;
  status: number;
  swing: number;
  shove: number;
  gunW: number;
  anim: number;
  speed: number;
}
/** The arm rig can keep shooting during aid. Its current hand action is
 * separate from the authoritative revive flag, which stays set throughout. */
export function teammatePose(
  m: Survivor,
  pinned: boolean,
  tossK: number,
  lob: boolean,
  hands: number,
): Pose {
  if (m.st === PSTATE.DOWN || m.status & PSTATUS.KNOCKED) return 'down';
  if (m.status & PSTATUS.ROOTED) return 'rooted';
  if (pinned) return 'stagger';
  if (m.swing > 0) return WEAPONS[m.gunW]?.id === 'machete' ? 'slash' : 'swing';
  if (m.shove > 0) return 'shove';
  if (lob || (tossK >= 0 && tossK < TOSS_BACK)) return 'lob';
  if (tossK >= 0) return 'toss';
  if (hands !== ACT.NONE) return handPoses[hands as Values<typeof ACT>];
  if (m.st === PSTATE.ALIVE) {
    if (m.status & PSTATUS.CARRY) return 'carry';
    if (m.anim & ANIM.SCOPE) return 'scope';
    if (m.status & PSTATUS.RIDE) return 'ride';
  }
  return m.speed > 1 ? 'run' : 'aim';
}

export const RAD = 180 / Math.PI;
/** How far a teammate's gun (and arms) tilt with their look pitch, radians: past this the pose stops reading as aiming. */
export const AIM_TILT_UP = 1.1,
  AIM_TILT_DOWN = -1.0;
/**
 * A teammate's close-in swing, as everyone else sees it: one pose at progress `k` (0..1): the gun pivot's yaw
 * (radians, + turns the business end to their left) and the weapon's pitch on it (degrees, + tips it up; 55 is
 * how it is carried).
 */
type MateSwingKey = [k: number, yaw: number, pitch: number];
export const CARRIED = 55;
export const MATE_SWINGS: Partial<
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
export const MATE_TOSS = 0.4,
  TOSS_BACK = 0.3;
/** A teammate's shove (s). */
export const MATE_SHOVE = 0.3;
const _msw: MateSwingKey = [0, 0, 0];
/** The swing pose at progress `k`, eased between the two keys around it (into `_msw`). */
export function mateSwingPose(keys: MateSwingKey[], k: number): MateSwingKey {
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
export const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
/** Chibis farther than this past the fog's far distance are fully fogged: not drawn (m). */
export const FOG_CULL = 2;
/** Spare zombie chibis kept per look for reuse (a Big Hold On spawns and kills hundreds). */
export const POOL_MAX = 40;
/** Asleep zombies farther than this (m) are posed at ASLEEP_HZ instead of every frame. */
export const ASLEEP_FAR = 18,
  ASLEEP_HZ = 12;

/** Keep the hands up between impulses during an uninterrupted revive. */
export class AidCover {
  private time = 0;
  covering(dt: number, helping: boolean, firing: boolean, occupied: boolean) {
    this.time = !helping ? 0 : firing ? 0.214 : Math.max(0, this.time - dt);
    return helping && (occupied || this.time > 0);
  }
}

interface Performer extends Survivor {
  act: number;
  actT: number;
  tilt: number;
  aim: number;
  mount: number;
  toss: number;
  kick: number;
}

/** A reusable per-survivor animation sample. Rig-specific recoil and
 * attachments follow this shared clock and the same action priorities. */
export class PartnerMotion {
  private readonly aid = new AidCover();
  alive = false;
  covering = false;
  act = 0;
  helping = false;
  concurrentReload = false;
  tossK = -1;
  cover = false;
  pose: Pose = 'aim';
  held = false;
  stride = 0;

  step(m: Performer, pinned: boolean, dt: number) {
    this.alive = m.st === PSTATE.ALIVE;
    this.covering = m.st === PSTATE.DOWN && WEAPONS[m.gunW]?.slot === 'sidearm';
    this.act = this.alive || (this.covering && m.act === ACT.RELOAD) ? m.act : ACT.NONE;
    this.helping = this.act === ACT.REVIVE;
    this.concurrentReload = this.helping && !!(m.anim & ANIM.RELOAD);
    m.actT += dt;
    m.swing -= dt;
    m.toss -= dt;
    m.shove -= dt;
    this.tossK = m.toss > 0 ? 1 - m.toss / MATE_TOSS : -1;
    const lob = this.alive && m.toss <= 0 && !!(m.anim & ANIM.LOB);
    this.cover = this.aid.covering(
      dt,
      this.helping,
      m.kick > 0,
      m.swing > 0 ||
        m.shove > 0 ||
        m.toss > 0 ||
        lob ||
        this.concurrentReload ||
        !!(m.anim & ANIM.SCOPE),
    );
    const busy = this.act !== ACT.NONE && !this.cover && m.swing <= 0 && m.toss <= 0;
    const pose = (this.pose = teammatePose(
      m,
      pinned,
      this.tossK,
      lob,
      this.concurrentReload ? ACT.RELOAD : busy ? this.act : ACT.NONE,
    ));
    const up =
      m.mount < 0 &&
      (this.covering || pose === 'aim' || pose === 'run' || pose === 'scope' || pose === 'ride');
    m.tilt +=
      ((up ? Math.max(AIM_TILT_DOWN, Math.min(AIM_TILT_UP, m.aim)) : 0) - m.tilt) *
      Math.min(1, dt * 14);
    const carry = this.alive && !!(m.status & PSTATUS.CARRY);
    this.stride =
      this.alive && m.status & PSTATUS.RIDE ? 2 : (busy || carry) && m.speed > 1 ? 1 : 0;
    this.held =
      (this.alive || this.covering) &&
      m.mount < 0 &&
      this.act !== ACT.HEAL &&
      (!this.helping || this.cover);
    return this;
  }
}
