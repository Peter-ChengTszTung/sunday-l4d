// Procedural animation for the playable cast. World and network transforms
// stay untouched. The actor poses are in root-local metres, Y up, -Z forward.
import { GraphNode, Vec3, Quat, Mat4 } from 'playcanvas';
import type { Care } from './care';
import { grasp, type GripTarget } from './grasp';
import { Hoist } from './hoist';
import { Rise } from './rising';
import { Ends } from './ends';
import { Attention } from './attention';
import { Jostle } from './jostle';
import type { Measurements } from './identity';
import { Pursuit } from './pursuit';
import { Footing } from './footing';
import { Stride, stepLength, heelHeight } from './stride';
import type { Pace } from './carriage';
import { quatXYZ, quatYXZ } from '../geo';
import {
  B,
  BONES,
  HIP_H,
  LID_LINE,
  THIGH,
  SHIN,
  ANKLE,
  NECK,
  PIVOT,
  THROAT,
  SHOULDER,
  type Frame,
  frame,
} from './skeleton';
import { casting, type Person } from './profile';
import { clamp, ease, tau } from './forge';
import type { ChibiLook, Pose } from '../chibi';

const { PI, abs, max, min, cos, sin, hypot, sqrt, exp } = Math;
const lerp = (x: number, y: number, t: number) => x + (y - x) * t;
type Target = {
  legL: number;
  legR: number;
  legZ: number;
  aL: number;
  aR: number;
  aLz: number;
  aRz: number;
  headX: number;
  headY: number;
  headZ: number;
  lean: number;
  twist: number;
  bodyZ: number;
  bw: number;
  bh: number;
  rootX: number;
  rootY: number;
  rootZ: number;
  squash: number;
};
const q = new Quat(),
  q2 = new Quat(),
  contact = new Quat(),
  local = new Quat();
const hip = new Vec3(),
  end = new Vec3(),
  pole = new Vec3(),
  axis = new Vec3(),
  bend = new Vec3(),
  hinge = new Vec3(),
  arm = new Vec3(),
  dir = new Vec3(),
  v = new Vec3();
function turn(node: GraphNode, x: number, y: number, z: number) {
  node.setLocalRotation(quatXYZ(x, y, z, q));
}
function at(target: GraphNode, parent: GraphNode, x: number, y: number, z: number) {
  parent.getLocalTransform().transformPoint(v.set(x, y, z), v);
  target.setLocalPosition(v);
}
function like(target: GraphNode, parent: GraphNode, x: number, y: number, z: number) {
  target.setLocalRotation(q.copy(parent.getLocalRotation()).mul(quatXYZ(x, y, z, q2)));
}
/** Analytic two-link IK with pole projection. Reach is clamped before the
 * cosine law, and the opposite-axis singularity has a deterministic fallback. */
export function twoLink(
  upper: GraphNode,
  lower: GraphNode,
  tip: GraphNode,
  origin: Vec3,
  target: Vec3,
  hint: Vec3,
  a: number,
  b: number,
) {
  axis.sub2(target, origin);
  const span = axis.length();
  if (span < 1e-6) axis.set(0, -1, 0);
  else axis.mulScalar(1 / span);
  const d = clamp(span, abs(a - b) + 0.002, a + b - 0.00023);
  const along = (a * a - b * b + d * d) / (2 * d);
  bend.copy(hint).addScaled(axis, -axis.dot(hint));
  if (bend.lengthSq() < 1e-7) bend.cross(axis, abs(axis.x) < 0.92 ? Vec3.RIGHT : Vec3.UP);
  bend.normalize();
  hinge
    .copy(origin)
    .addScaled(axis, along)
    .addScaled(bend, sqrt(max(0, a * a - along * along)));
  tip.setLocalPosition(v.copy(origin).addScaled(axis, d));
  lower.setLocalPosition(hinge);
  upper.setLocalPosition(origin);
  upper.setLocalRotation(q.setFromDirections(Vec3.DOWN, dir.sub2(hinge, origin).normalize()));
  lower.setLocalRotation(
    q.setFromDirections(Vec3.DOWN, dir.sub2(tip.getLocalPosition(), hinge).normalize()),
  );
}
export class Movement {
  cargo?: import('./portage').Portage;
  private carryDt = 0;
  readonly person: Person;
  readonly frame: Frame;
  readonly pivot = new Vec3();
  /** Remote item in the same root frame. IK follows its animated local
   * transform for recoil, sighting, carrying, throwing and shoving. */
  mount?: GraphNode;
  handles?: GraphNode;
  readonly stationToBody = new Mat4();
  held?: GraphNode | null;
  gear?: GripTarget | null;
  vertical = false;
  thrown = false;
  reload = 0;
  /** Incapacitated survivors can still cover their rescuer. */
  braced = false;
  assistance = 0;
  private rise = new Rise();
  help?: Care;
  private kneel = 0;
  private returnTime = 0;
  private lastSupport?: Care['assist'];
  shove = 0;
  bell?: { x: number; y: number; z: number; rx: number; rz: number };
  /** Crouch interpolation, preserved through pose changes. */
  weight = 0;
  private travelX = 0;
  private travelZ = 0;
  private cadence = 0;
  private stride = 0;
  private cycle = 0.18;
  private readonly path = new Stride();
  readonly floor = new Footing();
  readonly hoist?: Hoist;
  private readonly pursuit?: Pursuit;
  private build?: Measurements;
  fit(m: Measurements) {
    this.build = m;
    this.cycle = 0.5 + 0.475 * m.balance;
    this.pursuit?.fit(m);
  }
  readonly jostle?: Jostle;
  floating = 0;
  private stepClock?: Pace;
  private energy = 0;
  readonly expression = new Attention();
  private readonly ends?: Ends;
  private closed = 0;
  private planted = false;
  private tracked = false;
  private seat = 0;
  private prone = 0;
  private grip = 0;
  private dying = false;
  private phase = 0;
  private timer = 0;
  private state: Pose = 'idle';
  private lastStep = 0;
  private effort = 0;
  private aim = 0;
  private decay = 0;
  private hitAge = 1;
  private forceX = 0;
  private forceZ = 0;
  private high = 0;
  private impulse = 0;
  /** A short, damped impulse, then a smaller recoil in the opposite
   * direction. The torso receives force first, then neck and loose hands. */
  impact(x: number, z: number, head: boolean) {
    const retain = max(0, this.impulse) * 0.21;
    this.forceX = clamp(x + this.forceX * retain, -1.17, 1.17);
    this.forceZ = clamp(z + this.forceZ * retain, -1.17, 1.17);
    this.high = head ? 1 : 0;
    this.hitAge = 0;
  }

  constructor(
    look: ChibiLook,
    readonly joints: GraphNode[],
  ) {
    this.person = casting(look);
    if (look.style === 'bob' || look.style === 'mess') this.ends = new Ends();
    if (look.zombie === 'brute') this.hoist = new Hoist();
    if (look.zombie === 'walker') this.jostle = new Jostle();
    if (look.zombie === 'walker' && look.extra) this.pursuit = new Pursuit(look.extra);
    this.frame = frame(this.person);
    while (joints.length < BONES) joints.push(new GraphNode());
  }
  reset() {
    this.jostle?.reset();
    this.floating = 0;
    this.braced = false;
    this.kneel = 0;
    this.lastSupport = undefined;
    this.returnTime = 0;
    this.help = undefined;
    this.assistance = 0;
    this.rise.reset();
    this.hitAge = 1;
    this.impulse = this.forceX = this.forceZ = this.high = 0;
    this.weight =
      this.travelX =
      this.travelZ =
      this.stride =
      this.cadence =
      this.energy =
      this.closed =
      this.prone =
      this.grip =
      this.effort =
      this.seat =
      this.decay =
      this.phase =
      this.timer =
      this.aim =
        0;
    this.cycle = 0.18;
    this.state = 'idle';
    this.dying = this.planted = this.tracked = false;
    this.stepClock = undefined;
    this.floor.reset();
    this.pursuit?.reset();
    this.hoist?.reset();
    this.expression.reset();
    this.ends?.reset();
  }
  /** Advance the contact phase by actual travel. Sudden corrections, teleports
   * and vehicles don't introduce a high-speed running cycle. */
  update(
    crouched: boolean,
    dx: number,
    dz: number,
    yaw: number,
    dt: number,
    gait?: Pose,
    clock?: Pace,
  ) {
    this.stepClock = clock;
    this.hoist?.update(dt);
    const k = 1 - exp(-17 * dt);
    this.weight += ((crouched ? 1 : 0) - this.weight) * k;
    if (this.weight < 0.0008) this.weight = 0;
    const dist = hypot(dx, dz);
    const speed = dist / max(0.0001, dt);
    const live = speed > 0.036 && speed < 13;
    const scale = live ? min(1, speed / 0.39) / dist : 0;
    const c = cos(yaw),
      s = sin(yaw);
    this.ends?.facing(c, s);
    this.travelX += ((c * dx - s * dz) * scale - this.travelX) * k;
    this.travelZ += ((s * dx + c * dz) * scale - this.travelZ) * k;
    this.cadence += ((live ? speed : 0) - this.cadence) * (1 - exp(-9 * dt));
    if (gait !== undefined) {
      // Keep infected foot plants phase-locked to their rig even when
      // animation is culled off-screen. Never sample the entire skeleton.
      this.tracked = this.planted = true;
      const dragging = gait === 'shuffle' || this.person.look.zombie === 'puffer';
      const plant = this.footfall(1 - exp(-14 * dt), dragging, live ? dist : 0);
      return plant && live && speed > 0.32 ? (this.cycle < 0.5 ? -1 : 1) : 0;
    }
    // Distant, idle actors can be sampled less often than network interpolation.
    this.lastStep = (this.planted ? this.lastStep : 0) + (live ? dist : 0);
    this.planted = true;
    return 0;
  }
  get speed() {
    return this.cadence;
  }
  private footfall(k: number, dragging: boolean, distance: number) {
    const drive = ease((this.cadence - 0.46) / 3.62) * (1 - this.weight * 0.68);
    this.energy += ((dragging ? 0.1 : drive) - this.energy) * k;
    const base = 2 * stepLength(this.cadence, this.weight, this.travelX);
    const z = this.person.look.zombie;
    const gaitScale =
      z === 'leaper'
        ? 0.802
        : z === 'brute'
          ? 1.126
          : z === 'alarm'
            ? 0.763
            : z === 'snatcher'
              ? 1.1
              : z === 'walker'
                ? 1 + 0.066 * sin(this.person.seed * 4.578) + 0.066 * (this.build?.reach ?? 0)
                : 1;
    const target = base * gaitScale;
    this.stride += (target - this.stride) * (this.stride ? k * 0.481 : 1);
    const clock = this.stepClock;
    if (clock && clock.speed > 0) {
      this.cycle = clock.wave / tau;
      this.stride = clock.spacing * 2;
      return false;
    }
    const next = this.cycle + distance / this.stride;
    const plant = Math.floor(next * 2) !== Math.floor(this.cycle * 2);
    this.cycle = next % 1;
    return plant;
  }
  pursue(
    target: Parameters<Pursuit['animate']>[0],
    pose: Pose,
    t: number,
    dt: number,
    style: number,
  ) {
    this.pursuit?.animate(
      target,
      pose,
      (pose === this.state ? this.timer : 0) + dt,
      t,
      this.cycle,
      style,
    );
  }
  advance(
    pose: Pose,
    t: number,
    dt: number,
    aim: number,
    moving: boolean,
    seat: number,
    prone: boolean,
  ) {
    if (pose !== this.state) {
      this.timer = 0;
      this.state = pose;
    }
    this.carryDt = dt;
    this.timer += dt;
    if (pose === 'revive' || (this.help && pose !== 'heal')) {
      this.lastSupport = this.help?.assist;
      this.kneel = this.lastSupport?.knee ?? ease(this.timer / 0.42);
      this.returnTime = this.kneel > 0.01 ? 1 : 0;
    } else if (this.lastSupport && this.returnTime > 0) {
      this.returnTime = max(0, this.returnTime - dt * 2.74);
      this.kneel = this.lastSupport.knee * ease(this.returnTime);
    } else this.kneel = max(0, this.kneel - dt * 3.47);
    this.hitAge = min(1, this.hitAge + dt);
    this.impulse =
      this.hitAge >= 0.61 ? 0 : 1.904 * exp(-10.79 * this.hitAge) * sin(21.71 * this.hitAge);
    this.phase = t;
    this.aim = aim;
    const k = 1 - exp(-dt * 14);
    const ill = this.person.infected;
    const gait = pose === 'run' || pose === 'charge' || pose === 'shuffle' || moving;
    const dragging = pose === 'shuffle' || this.person.look.zombie === 'puffer';
    if (!this.planted) {
      this.cadence += ((gait ? (dragging ? 0.93 : ill ? 3.43 : 4.6) : 0) - this.cadence) * k;
      this.travelX *= 1 - k;
      this.travelZ += ((gait ? -1 : 0) - this.travelZ) * k;
      this.lastStep = dt * this.cadence;
    }
    if (!this.tracked) this.footfall(k, dragging, !prone && seat < 0.5 ? this.lastStep : 0);
    this.tracked = false;
    this.seat = seat;
    if (!ill) this.rise.advance(dt, this.braced, this.assistance, gait);
    this.prone += ((prone ? 1 : 0) - this.prone) * min(1, dt * 17);
    const effort =
      pose === 'attack' ||
      pose === 'charge' ||
      pose === 'leap' ||
      pose === 'shove' ||
      pose === 'alert' ||
      pose === 'stagger';
    this.effort += ((effort ? 1 : 0) - this.effort) * k;
    const inHand = [
      'aim',
      'scope',
      'run',
      'swing',
      'slash',
      'reload',
      'ride',
      'lob',
      'toss',
      'shove',
      'carry',
    ].includes(pose);
    // The first frame of an interruption already has a visible prop.
    // Constrain both wrists to its current contacts even at high frame rates.
    if (inHand && this.help && !ill) this.grip = 1;
    else this.grip += ((!ill && (inHand || this.braced) ? 1 : 0) - this.grip) * min(1, dt * 24);
    this.expression.advance(
      pose,
      t,
      dt,
      this.energy,
      ill,
      max(0, this.impulse),
      this.effort,
      this.reload,
      this.braced,
    );
    const wink = (t + sin(t * 0.86) * 0.17 + 0.27 * sin(t * 0.51)) % 4.42;
    const shut =
      pose === 'doze' ||
      (pose === 'down' && !this.braced) ||
      pose === 'rubEyes' ||
      pose === 'stagger' ||
      pose === 'sit';
    this.closed = shut
      ? min(1, this.closed + dt * 9)
      : ill
        ? 0
        : // Close sharply and allow the upper lid to recover more slowly.
          1 - ease(max(0, (1.297 - wink) / 0.071, (wink - 1.319) / 0.139));
    this.planted = false;
  }
  fall(k: number) {
    this.pursuit?.reset();
    this.dying = true;
    this.decay = k;
    this.closed = 1;
  }
  place(p: Target, bob: number, hit: number) {
    const n = this.joints,
      ill = this.person.infected,
      pose = this.state,
      z = this.person.look.zombie;
    const { energy, weight, seat, phase: t, prone, effort, decay } = this;
    const ground = 1 - prone;
    const gait = clamp(hypot(this.travelX, this.travelZ)) * (1 - seat) * ground;
    const stride = tau * this.cycle;
    const wave = sin(stride),
      swing = cos(stride),
      sway = 0.022 * wave * gait;
    const breath = sin(t * (ill ? 2.04 : 1.81)) * 0.005;
    const crouch = weight * (1 - seat) * ground;
    const sit = pose === 'sit' || (z === 'toothfairy' && p.rootY < -0.18);
    const work = pose !== 'heal' ? this.help?.assist : undefined;
    const returnMix = work ? 0 : ease(this.returnTime);
    const recovering = work || this.lastSupport ? 0 : this.kneel;
    const knee = this.kneel;

    const dive = pose === 'leap';
    const lunge = z === 'leaper' && !dive;
    const bow = clamp(p.lean, -0.63, 1.27);
    const force = this.dying ? 0 : this.impulse * (1 - 0.42 * this.high);
    const dx = this.forceX * force,
      dz = this.forceZ * force;
    const ready = this.handles || ill ? 0 : this.grip * ground * (1 - seat) * (1 - knee);
    const stoop =
      (ill ? 0.179 : 0.061) +
      0.66 * bow +
      0.091 * crouch -
      0.042 * hit -
      0.169 * dz +
      ready * (0.108 - 0.061 * crouch) +
      0.073 * energy * max(0, -this.travelZ) +
      this.floor.lean();
    const bend =
      work?.bend ?? lerp(lerp(stoop, 0.62, recovering), this.lastSupport?.bend ?? 0, returnMix);
    const load = this.hoist?.weight && !this.dying ? this.hoist : null;
    const angle =
      (load ? lerp(bend, load.bend, load.weight) : bend) * ground * (this.dying ? 0.14 : 1);
    const twist =
      (work?.swing ?? p.twist * 0.79) +
      dx * 0.141 +
      0.103 * dz * (this.person.seed % 2 ? 1 : -1) -
      0.107 * swing * gait +
      (ill || this.handles
        ? 0
        : (this.gear && !this.vertical && this.gear.support > 0 ? -0.248 : -0.094) * this.grip);
    const roll =
      (p.bodyZ * 0.73 - dx * 0.176 + p.rootZ * 0.21 + sway * 1.09 + 0.019 * cos(t * 1.18)) * ground;
    this.path.prepare(this.stride, energy, crouch, this.travelX, this.travelZ);
    const stepBounce = -this.path.compression(this.cycle) * gait * (1 - 0.593 * crouch);
    const low = clamp((1 - p.squash) * 0.58, -0.036, 0.129);
    const drop = ill ? 0.028 : 0.016;
    const pelvis = n[B.pelvis];
    const spine = n[B.spine];
    let root =
      HIP_H -
      (drop + 0.011 + 0.319 * crouch + low) * ground +
      stepBounce +
      (0.23 - 0.214 * gait) * bob -
      0.012 * ready;
    root =
      work?.height ?? lerp(lerp(root, 0.36, recovering), this.lastSupport?.height ?? 0, returnMix);
    if (load) root = lerp(root, load.hips, load.weight);
    if (sit) root = 0.147;
    if (lunge) root -= 0.137;
    if (this.dying) root = HIP_H;
    root = lerp(root, 0.515, seat);
    const { weight: supported, brace, heave, stand } = this.rise;
    root = lerp(root, 0.146 + breath * 0.41, supported) + 0.109 * heave;
    const leanBack = clamp((0.178 - 0.182 * gait) * angle, -0.052, 0.084);
    let zhip = ground * (leanBack + 0.063 * crouch) - (this.handles ? 0.084 : 0);
    zhip = work?.hip ?? lerp(lerp(zhip, -0.051, recovering), this.lastSupport?.hip ?? 0, returnMix);
    if (this.pursuit) zhip -= 0.067 * this.pursuit.contact;
    if (load) zhip = lerp(zhip, load.offset, load.weight);
    if (sit) zhip = 0.073;
    zhip = lerp(zhip, -0.056, supported) + 0.084 * brace - 0.114 * heave - 0.044 * stand;
    hip.set(
      sway + 0.027 * knee + 0.062 * dx - 0.032 * brace,
      root - 0.04 * max(0, force),
      zhip + 0.069 * dz,
    );
    if (!this.dying && !prone && !seat) this.floor.seat(hip, weight);
    pelvis.setLocalPosition(hip);
    const yaw = -twist * 0.22 + 0.14 * swing * gait;
    turn(
      pelvis,
      -angle * 0.21 + 0.326 * supported - 0.196 * brace - 0.123 * heave,
      yaw,
      -sway * 1.4 - 0.071 * brace,
    );
    spine.setLocalPosition(hip);
    turn(
      spine,
      lerp(
        -angle - (this.handles ? 0.22 : 0),
        0.752 + 0.056 * cos(t * 3.26) - 0.137 * dz,
        supported,
      ) -
        0.462 * brace -
        0.582 * heave -
        0.148 * stand,
      twist - 0.058 * supported + 0.191 * brace,
      roll - 0.102 * supported + 0.123 * heave,
    );
    spine.setLocalScale(
      1 + (p.bw - 1) * 0.25,
      1 + (p.bh - 1) * 0.32 + breath * 0.63,
      1 + (p.bw - 1) * 0.32 + breath,
    );
    const neck = n[B.neck],
      head = n[B.head];
    at(neck, spine, 0, NECK, -THROAT);
    like(
      neck,
      spine,
      angle * 0.38 + p.headX * 0.31 - 0.428 * supported + 0.197 * brace + 0.308 * heave,
      p.headY * 0.28,
      p.headZ * 0.28,
    );
    at(head, neck, 0, PIVOT - NECK, -0.017 - (ill ? 0.022 : 0.009) * ground);
    if (this.dying || prone > 0.1) this.jostle?.reset();
    else this.jostle?.settle(spine, neck, head);
    const face = this.expression;
    const lag = max(0, this.hitAge - 0.029);
    const whip =
      this.dying || lag > 0.54
        ? 0
        : 1.92 * exp(-10.31 * lag) * sin(26.3 * lag) * (0.182 + 0.219 * this.high);
    const flinch = hit * 0.063 + whip * this.forceZ;
    const pitch = clamp(
      p.headX * 0.77 +
        face.pitch -
        0.17 * angle +
        flinch +
        breath * 2 -
        0.284 * knee -
        (load ? load.weight * (0.14 + 0.178 * load.bend) : 0),
      -0.76,
      0.94,
    );
    const heading = p.headY * 0.85 + twist * 0.26 + face.yaw - this.forceX * whip * 0.84;
    turn(
      head,
      pitch,
      heading,
      p.headZ * 0.75 +
        face.roll +
        roll * 0.48 +
        0.033 * sin(t * 1.67) -
        hit * 0.046 -
        this.forceX * whip * 0.739,
    );
    const scale = this.frame.head;
    const sx = scale * (this.build?.skull ?? 1),
      sy = scale * (this.build?.length ?? 1),
      sz = scale * (this.build?.bridge ?? 1);
    head.setLocalScale(sx, sy, sz);
    this.ends?.pose(head, n[B.ends], this.carryDt);
    // Close the lash line about the eyelid crease, and rotate the jaw
    // independently about the ear in gasps, attacks and breathing.
    const lid = n[B.lid],
      jaw = n[B.jaw];
    like(lid, head, 0, 0, 0);
    const fit = this.build;
    const squint = fit
      ? clamp(face.squint + 0.047 + 0.122 * fit.loose + 0.042 * fit.reach, -0.116, 0.94)
      : face.squint;
    const shut = (this.closed + (1 - this.closed) * squint) * 0.979;
    at(lid, head, 0, LID_LINE * shut, 0);
    lid.setLocalScale(sx, sy * (1 - shut), sz);
    // Pitch is in the snapshot aim frame. When the hands become the
    // task the eyes also come down and lead the chin.
    const busy = pose === 'heal' || pose === 'reload' || pose === 'revive';
    const target = busy ? -0.341 : ill ? pitch * 0.683 : this.aim;
    const gaze = n[B.gaze];
    // Store aperture in the unused linear part of the optical joint.
    // Translation still carries gaze and pupil size. No extra pose fetch.
    gaze.setLocalScale(1, 1 - shut, 1);
    gaze.setLocalPosition(
      face.horizontal(heading),
      face.vertical(target, pitch),
      face.pupil + (fit?.balance ?? 0) * 0.000482,
    );
    const brow = n[B.brow];
    like(brow, head, 0, 0, 0);
    at(brow, head, 0, face.brow, -0.07 * abs(face.brow));
    brow.setLocalScale(sx * (1 + min(0, face.brow) * 24), sy, sz);
    const gape = this.dying
      ? 0.1
      : fit
        ? clamp(face.jaw * (0.979 + 0.194 * fit.loose) + 0.017 * (1 + fit.slouch), 0, 0.215)
        : face.jaw;
    like(jaw, head, -gape, (fit?.reach ?? 0) * gape * 0.153, (fit?.balance ?? 0) * gape * 0.12);
    at(jaw, head, 0, 0.026 * (1 - cos(gape)), 0.026 * sin(gape));
    jaw.setLocalScale(sx, sy, sz);
    const pack = n[B.pack],
      loose = n[B.loose];
    at(pack, spine, 0, -0.007 + 0.009 * sin(2 * stride - 0.71) * gait, 0.006);
    like(pack, spine, 0.022 * wave * gait, -0.038 * swing * gait, 0.046 * sway);
    at(loose, spine, 0, 0, 0);
    like(loose, spine, 0.044 * sin(t * 3.31), 0.027 * cos(stride - 0.27), 0.042 * wave);
    if (this.bell) {
      const b = this.bell;
      loose.setLocalPosition(b.x, b.y, b.z);
      turn(loose, b.rx, 0, b.rz);
    } else if (z === 'nurse') {
      loose.setLocalPosition(0, 0, 0);
      turn(loose, 0, 0, 0);
    }
    if (!ill) {
      spine.getLocalTransform().transformPoint(v.set(0.083, SHOULDER - 0.011, 0), this.pivot);
      if (pose === 'reload') this.pivot.y -= 0.049 * sin(PI * clamp(this.reload));
      if (pose === 'scope') this.pivot.y += 0.043;
      this.mount?.setLocalPosition(this.pivot);
    }
    this.leg(-1, p, root, gait, sit);
    this.leg(1, p, root, gait, sit);
    this.cargo?.shoulder(spine, this.carryDt);
    this.arm(-1, p, bob);
    this.arm(1, p, bob);
  }

  private leg(s: number, p: Target, root: number, gait: number, sit: boolean) {
    const right = s > 0,
      n = this.joints;
    const thigh = n[right ? B.legR : B.legL],
      shin = n[right ? B.shinR : B.shinL],
      boot = n[right ? B.bootR : B.bootL];
    const { energy, phase: t, cycle, weight, frame, seat, prone, state: pose } = this;
    const ill = this.person.infected;
    const a = right ? p.legR : p.legL;
    const offset = (cycle + (right ? 0.5 : 0)) % 1;
    const kind = this.person.look.zombie;
    const limp = ill && right ? (kind === 'walker' ? 0.677 : kind === 'puffer' ? 0.596 : 0.911) : 1;
    const path = this.path;
    path.leg(offset, limp);
    let toe = path.pitch;
    const lift = path.lift * gait;
    const side = abs(this.travelX);
    const open = 0.035 + 0.051 * weight + 0.049 * clamp(p.legZ * 2.7);
    const wide = open * (1 - 0.57 * gait) + 0.026 * side;
    const lead = s * (0.107 * (1 - gait) + 0.086 * side) + 0.039 * weight;
    const yaw =
      -s * (0.138 + 0.151 * weight + 0.076 * sin(t * 0.5) * this.effort) * (1 - 0.72 * gait) -
      this.travelX * 0.387;
    const o = arm;
    n[B.pelvis].getLocalTransform().transformPoint(v.set(s * frame.hip, 0, 0), o);
    end.set(
      s * (frame.hip + wide) + path.step * this.travelX + path.shift * sin(yaw),
      heelHeight(toe) + lift,
      lead + path.step * this.travelZ + path.shift * cos(yaw),
    );
    pole.set(s * (0.215 + weight * 0.33), 0, -1);
    const load = this.hoist;
    if (load?.weight && !this.dying) {
      // Brace both feet, keeping the knees outside the wrists at pickup.
      end.lerp(end, v.set(0.184 * s, ANKLE, 0.092 * s), load.weight);
      pole.lerp(pole, v.set(0.711 * s, 0.027, -0.98), load.weight);
    }
    if (sit) end.set(s * 0.213, ANKLE, -0.372);
    const kneel = this.kneel;
    if (kneel > 0) {
      if (right) {
        // Solve backward from a planted knee. The toe box, not the
        // underside of the heel, bears the weight of the trailing leg.
        const height = 0.079,
          dx = 0.057;
        const kneeZ =
          o.z - sqrt(max(0.001, THIGH * THIGH - min(0.313, o.y - height) ** 2 - dx * dx));
        // Project the lower welt and the swept-up toe of boot() to
        // find the lowest support as the foot rolls off the heel.
        const heel = heelHeight(-1.081 * kneel);

        const back = sqrt(SHIN * SHIN - (heel - height) ** 2 - 0.035 ** 2);
        end.lerp(end, v.set(o.x + dx + 0.035, heel, kneeZ + back), kneel);
        end.y = heel;
        pole.lerp(pole, v.set(dx, height - o.y, kneeZ - o.z), kneel);
      } else {
        end.lerp(end, v.set(-0.196, ANKLE, -0.343), kneel);
        pole.lerp(pole, v.set(-0.72, 0.089, -1), kneel);
      }
    }
    if (pose === 'rooted' && !right) end.y += max(0, sin(t * 7)) * 0.181;
    if (!this.dying && !prone && !seat && !sit && kneel === 0 && this.floor.slope)
      toe = this.floor.foot(end, s, lift, yaw, toe);
    if (pose === 'climb' && !this.floor.climb) {
      end.y += 0.142 + 0.13 * sin(t * 7 + s * PI * 0.5);
      end.z -= 0.163;
    }
    if (pose === 'pin') {
      end.x += s * 0.107;
      if (this.person.look.zombie === 'piggyback') end.set(s * 0.214, 0.389, -0.241);
    }
    if (seat > 0.001) end.lerp(end, v.set(s * 0.132, 0.157, -0.312), seat);
    if (this.dying || prone > 0.001 || pose === 'leap') {
      const blend = this.dying || pose === 'leap' ? 1 : prone;
      end.lerp(
        end,
        v.set(
          s * (frame.hip + 0.056 + p.legZ * 0.196),
          o.y - 0.667 * cos(a * 0.72),
          o.z - 0.591 * sin(a * 0.72),
        ),
        blend,
      );
    }
    if (this.floating && !this.dying) {
      const buoy = this.floating;
      const wobble = sin(3.41 * t + s * 1.71 + this.person.seed * 0.016);
      // No floor contacts. Hold one knee high and let the other toe
      // trail until gravity takes over at the pop.
      const h = (right ? 0.261 : 0.178) + 0.056 * wobble;
      end.lerp(
        end,
        v.set(s * (0.133 + 0.031 * wobble), h, 0.048 + 0.088 * wobble + (right ? 0 : 0.111)),
        buoy,
      );
      pole.lerp(pole, v.set(s * 0.351, 0.09, -0.973), buoy);
      toe = lerp(toe, -0.647 - 0.134 * wobble, buoy);
    }
    const { weight: supported, brace, heave } = this.rise;
    if (supported) {
      // One heel stretched out and the other knee raised off the floor.
      end.lerp(
        end,
        v.set(s * (right ? 0.196 : 0.238), right ? 0.074 : 0.064, right ? -0.707 : -0.391),
        supported,
      );
      // Draw one heel back as the shoulders come forward. The
      // planted left boot stays ahead of the hips through push-off.
      end.z += right ? 0.446 * brace + 0.119 * heave : 0.113 * brace - 0.041 * heave;
      const pitch = toe + (right ? 1.22 : 0.138) * (supported - brace);
      end.y =
        heelHeight(pitch) + lift * (1 - supported) + (right ? 0.019 : 0.0015) * brace * (1 - heave);
      end.x -= s * 0.031 * brace;
      pole.lerp(pole, v.set(s * (right ? 0.81 : 0.39), 1, -0.27), supported);
      pole.z -= 0.42 * brace;
    }
    twoLink(thigh, shin, boot, o, end, pole, THIGH, SHIN);
    const pitch =
      toe -
      (right ? 1.081 : 0) * kneel +
      0.39 * a * prone +
      (right ? 1.22 : 0.138) * (supported - brace);
    if (kneel || prone || this.dying) turn(boot, pitch, yaw, -0.062 * s * lift);
    else boot.setLocalRotation(quatYXZ(pitch, yaw, -0.062 * s * lift, q));
  }
  private arm(s: number, p: Target, bob: number) {
    let target = false;
    const right = s > 0,
      n = this.joints;
    const upper = n[right ? B.armR : B.armL],
      lower = n[right ? B.foreR : B.foreL],
      hand = n[right ? B.handR : B.handL];
    const { frame, phase: t, cycle, weight, state: pose, person, prone } = this;
    const z = person.look.zombie;
    const shoulder = frame.shoulder,
      size = frame.arms[+right];
    const length = size.upper + size.lower;
    const armX = right ? p.aR : p.aL,
      armZ = right ? p.aRz : p.aLz;
    const wind = sin(t * 1.63 + s * 0.23),
      step = sin(tau * cycle + 0.26);
    const drift = wind * 0.028 + (person.infected ? 0.037 : 0);
    const shrug = 0.014 * this.effort + 0.0027 * wind;
    n[B.spine].getLocalTransform().transformPoint(v.set(s * shoulder, SHOULDER + shrug, 0), arm);
    // Convert the authored gesture into a wrist trajectory. A lowered
    // forearm bends towards the centre while the elbow clears the rib cage.
    const pitch = armX + drift;
    const abduction = armZ * 0.771 + s * (z === 'brute' || z === 'puffer' ? 0.197 : 0.063);
    const r = length * clamp(0.967 - 0.089 * abs(sin(pitch)) + 0.1 * this.effort, 0.735, 0.998);
    const side = sin(abduction) * r;
    end.copy(arm);
    end.x += side;
    end.y -= r * cos(pitch) * cos(abduction);
    end.z -= r * sin(pitch) * cos(abduction);
    pole.set(0.79 * s, -0.96, 0.75);
    let wrist = 0.14 + 0.132 * wind;
    let roll = s * 1.28;
    if (armX > 2.18) pole.set(s, -0.48, 1);
    if (person.infected) {
      end.z += s * 0.032 * step;
      end.x += s * 0.01 * wind;
      wrist += 0.199 * sin(t * 2.7 + s) + 0.14;
      const action = this.pursuit;
      if (action) {
        const leading = s === action.lead;
        const strike = leading ? action.contact : 0;
        const burden = person.look.extra === 'teddy' && !right;
        const balance = leading ? 1 : -0.43;
        // Carry the torso's angular momentum through the wrist after
        // contact. The off hand carries a load or counters the reach.
        end.z -= strike * 0.103;
        pole.x += s * (0.17 + 0.19 * action.tension);
        pole.z -= 0.452 * strike;
        wrist += balance * action.pitch - 0.14 * step - 0.222 * strike;
        // Turn the palm towards the other hand as the arm comes
        // forward, then pronate to curl the fingers over the contact.
        const forwards = ease((pitch - 0.37) / 0.89);
        roll =
          s *
          (1.226 +
            0.796 * forwards +
            0.443 * strike +
            0.386 * action.turn * balance +
            0.194 * step);
        if (burden) {
          wrist = -0.132 + 0.12 * wind;
          roll = -0.616 + 0.17 * step;
          end.x -= 0.042;
        }
      }
      if ((pose === 'idle' || pose === 'run' || pose === 'attack') && z === 'leaper') {
        end.set(s * 0.244, 0.132 + 0.174 * max(0, s * step), -0.316 + s * 0.194 * step);
        pole.set(s * 0.63, 0.23, 0.91);
        roll *= 0.34;
      }
      if (pose === 'sit' || (pose === 'rubEyes' && right)) {
        n[B.head].getLocalTransform().transformPoint(v.set(0.058 * s, 0.006, -0.152), end);
        pole.set(s * 0.267, -1, -0.22);
        roll = s * 0.412;
      }
      if (this.floating) {
        const buoy = this.floating;
        const wave = sin(t * 3.836 + s * 1.57 + this.person.seed * 0.029);
        end.lerp(
          end,
          v.set(
            s * (0.362 + 0.041 * wave),
            0.906 + 0.148 * wave + s * 0.061,
            -0.309 + 0.067 * step,
          ),
          buoy,
        );
        pole.lerp(pole, v.set(s, -0.831, 0.321), buoy);
        roll = lerp(roll, s * 1.127, buoy);
        wrist = lerp(wrist, -0.418 + 0.281 * wave, buoy);
      }
      if (z === 'nurse') {
        const hold = 1 - ease((abs(armX - 1.33) + abs(armZ + s * 0.1) * 0.8 - 0.025) * 2.9);
        end.lerp(end, v.set(s * 0.159, 0.832, -0.339), hold);
        roll = lerp(roll, 0, hold);
        wrist = lerp(wrist, 0.452, hold);
      }
      if (this.bell) {
        // Carried on the back until both palms catch the yoke.
        const hold = ease((0.443 - this.bell.z) * 8.8);
        n[B.loose].getLocalTransform().transformPoint(v.set(0.248 * s, -0.245, 0.04), v);
        end.lerp(end, v, hold);
        pole.lerp(pole, v.set(0.98 * s, -0.66, 0.275), hold);
        roll = lerp(roll, s * 1.184, hold);
        wrist = lerp(wrist, -0.246, hold);
      }
      if (z === 'floatie') {
        end.x += s * 0.145 * clamp(1 - abs(end.y - 0.78));
        pole.x += s * 0.72;
      }
      if (z === 'alarm' && right) {
        roll = 0.13;
        wrist = -0.28;
      }
      if (z === 'snatcher' && pose === 'pin') end.x *= 0.51;
    } else {
      if (pose === 'heal' || pose === 'revive') {
        if (pose === 'heal')
          end.set(
            0.038 * s + 0.073 * cos(t * 8.8 + s),
            arm.y - 0.17 + 0.046 * sin(t * 8.8 + s),
            arm.z - 0.183 + 0.026 * wind,
          );
        else end.set(0.09 * s, arm.y - 0.376 + 0.058 * cos(t * 6), arm.z - 0.139);
        roll = s * 0.55;
      }
      if (pose === 'rubEyes')
        n[B.head].getLocalTransform().transformPoint(v.set(0.061 * s, 0.015, -0.133), end);
      if (
        this.grip > 0.005 &&
        (right || (!this.vertical && !(pose === 'lob' || pose === 'toss' || pose === 'carry')))
      ) {
        const reload = pose === 'reload' && !right;
        const aim = this.aim;
        const kick = right ? 0.0 : pose === 'shove' ? 0.058 : 0;
        // The contact is offset from the wrist by the metacarpals.
        if (this.handles) {
          this.handles.getWorldTransform().transformPoint(v.set(s * 0.166, 0.049, 0.209), v);
          this.stationToBody.transformPoint(v, v);
        } else if (this.mount && this.held && this.gear) {
          target = true;
          grasp(this.gear, s, v, local, false, this.vertical, this.thrown, false, this.reload);
          contact.mul2(this.mount.getLocalRotation(), this.held.getLocalRotation()).mul(local);
          this.held.getLocalTransform().transformPoint(v, v);
          this.mount.getLocalTransform().transformPoint(v, v);
        } else {
          const z = right ? -0.298 : -0.391 + kick;
          v.set(
            this.pivot.x + (right ? 0.02 : -0.09),
            this.pivot.y - 0.056 - z * sin(aim),
            this.pivot.z + z * cos(aim),
          );
        }
        if (!target && reload) v.z += 0.092 * cos(t * 9);
        end.lerp(end, v, this.grip);
        pole.set(s * (0.491 - 0.19 * this.grip), -1, 0.614);
        roll = s * (right ? 1.36 : 0.75);
        wrist = -0.101 + aim * 0.23;
      }
    }
    // The right hand remains free to aim. Release the other wrist with
    // the planted leg, even if the server has already cleared the down flag.
    if (!right && this.rise.brace > 0 && !this.handles) {
      const k = this.rise.brace;
      const knee = n[B.shinL].getLocalPosition();
      end.lerp(end, v.set(knee.x - 0.028, knee.y + 0.108, knee.z + 0.068), k);
      pole.lerp(pole, v.set(-1, -0.45, 0.68), k);
      if (!target) contact.copy(n[B.spine].getLocalRotation());
      contact.slerp(local.copy(contact), quatXYZ(1.174, 0.23, -1.226, q), k);
      target = true;
    }
    if (!person.infected && !right && pose === 'shove') {
      const reach = sin(clamp(this.shove) * PI);
      end.lerp(end, v.set(-0.026, arm.y + 0.044, -0.584), reach);
      if (!target) contact.copy(n[B.spine].getLocalRotation());
      contact.slerp(local.copy(contact), quatXYZ(-0.472, -0.229, PI - 0.34, q), reach);
      target = true;
    }
    if (this.impulse && person.infected && !this.dying) {
      const lag = this.impulse - 0.54 * sin(23 * this.hitAge) * exp(-6 * this.hitAge);
      end.x -= this.forceX * lag * 0.15;
      end.y += lag * 0.061;
      end.z -= this.forceZ * lag * 0.21;
      wrist += 0.23 * lag;
    }
    if (this.dying) {
      end.x += s * 0.12;
      end.y += 0.08 * cos(this.decay * PI);
      end.z += 0.11 * wind;
      wrist -= 0.78 * this.decay;
    }
    if (
      this.floor.climb &&
      !this.dying &&
      !prone &&
      !this.handles &&
      (person.infected
        ? ['run', 'climb', 'shuffle', 'idle'].includes(pose)
        : !right && (pose === 'aim' || pose === 'run'))
    ) {
      const reach = this.floor.reach(end, s, arm, length);
      if (reach > 0) {
        pole.set(s * 0.632, -0.77, 0.43);
        if (!target) contact.copy(n[B.spine].getLocalRotation());
        contact.slerp(local.copy(contact), quatXYZ(1.69, 1.021 * s, -0.069 * s, q), reach);
        target = true;
      }
    }
    const load = this.hoist;
    if (load?.weight && !this.dying) {
      end.lerp(end, v.set(s * load.side, load.y + s * load.tremor, load.z), load.weight);
      pole.lerp(
        pole,
        v.set(s, 0.31 - 1.38 * ease((load.time - 0.223) / 0.251), 0.796),
        load.weight,
      );
    }
    const carry = !right && pose === 'carry' ? this.cargo?.hand : undefined;
    const help = pose === 'heal' || pose === 'revive' ? this.help?.hands[+right] : carry;
    if (help) {
      end.copy(help.p);
      if (carry) pole.set(-1, -0.773, -0.211);
      else pole.set(s * 0.523, -0.876, 0.217);
    }
    this.jostle?.guide(end, n[B.spine].getLocalPosition(), s);
    twoLink(upper, lower, hand, arm, end, pole, size.upper, size.lower);
    if (help) {
      hand.setLocalRotation(help.q);
      return;
    }
    like(hand, lower, wrist, roll, s * 0.057 * sin(t * 1.91));
    if (load?.weight && !this.dying) {
      // The knuckles hook inward around the broken sides.
      const pitch = load.pitch;
      const grip = quatXYZ(pitch, s * 0.204, -s * 0.47, q);
      hand.setLocalRotation(contact.slerp(hand.getLocalRotation(), grip, load.weight));
    }
    if (target && !this.dying) {
      q.slerp(
        hand.getLocalRotation(),
        contact,
        person.infected ? this.floor.climb : clamp(this.grip),
      );
      hand.setLocalRotation(q);
    }
  }
}
