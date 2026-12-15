// One stride clock shared by sounds, the shoulder and the observer.
// All translations are cosmetic metres in the eye frame. The game keeps
// its authoritative eye, aim direction and player motion.
import { comfort } from './comfort';
import { EyeRise } from './rising';
import { stepLength } from './stride';
import { PLAYER } from '../../../shared/constants';

const { abs, min, max, PI, exp, sin, cos, hypot } = Math;
const signed = (x: number, k: number) => max(-k, min(k, x));
const sat = (x: number) => max(0, min(1, x));

export class Pace {
  distance = 0;
  phase = 0.568;
  count = 0;
  speed = 0;
  side = 0;
  surge = 0;
  // Step length follows mean speed. Interpolation after each 15 Hz
  // snapshot compresses travel into the first few frames. Only distance,
  // not the apparent velocity of a single frame, should drive phase.
  spacing = 0;
  private mean = 0;
  private rest = 0;
  reset() {
    this.spacing = 0;
    this.distance = this.count = this.rest = this.speed = this.surge = this.side = 0;
    this.phase = 0.568;
  }
  // Do not count a teleport, shove or interpolation snap as footfalls.
  advance(
    dt: number,
    dx: number,
    dz: number,
    yaw: number,
    crouched: boolean,
    ground: boolean,
    limit = 8,
  ) {
    this.speed = this.side = this.surge = 0;
    const dist = hypot(dx, dz);
    const d = dist > dt * 12 || !ground ? 0 : min(dist, dt * limit);
    if (dt <= 0 || d < dt * 0.28) {
      if ((this.rest += dt) > 0.24) {
        this.spacing = 0;
        this.phase = 0.568;
        this.distance = 0;
      }
      return false;
    }
    this.rest = 0;
    const v = (this.speed = d / dt);
    this.side = ((cos(yaw) * dx - sin(yaw) * dz) * v) / dist;
    this.surge = ((-sin(yaw) * dx - cos(yaw) * dz) * v) / dist;
    this.mean += (v - this.mean) * (this.spacing ? 1 - exp(-dt * 10.56) : 1);
    const stride = stepLength(this.mean, Number(crouched), this.side / v);
    this.spacing += (stride - this.spacing) * (this.spacing ? 1 - exp(-dt * 5.17) : 1);
    this.distance += d;
    this.phase += d / this.spacing;
    if (this.phase >= 1) {
      this.phase %= 1;
      this.distance = 0;
      this.count++;
      return true;
    }
    return false;
  }
  // One visual cycle = two footfalls. Keep the remainder at a foot plant.
  get wave() {
    return PI * ((this.count & 1) + this.phase);
  }
}

// Closed form transition of a damped harmonic oscillator. Impulses are
// velocities. Time constants, the first crest and the release agree at
// high refresh rates and on a phone dropping frames.
export class Spring {
  x = 0;
  v = 0;
  constructor(
    private readonly drag: number,
    private readonly omega: number,
  ) {}
  update(dt: number, target = 0) {
    const a = this.drag,
      b = this.omega,
      e = exp(-a * dt),
      c = e * cos(b * dt),
      s = (e * sin(b * dt)) / b;
    const p = this.x - target;
    this.x = target + (c + a * s) * p + s * this.v;
    this.v = (c - a * s) * this.v - (a * a + b * b) * s * p;
    return this.x;
  }
  add(v: number) {
    this.v = signed(this.v + v, 4);
  }
  reset() {
    this.x = this.v = 0;
  }
}
export class Carriage {
  get motion() {
    return comfort.motion;
  }
  readonly pace = new Pace();
  private readonly rise = new EyeRise();
  private readonly weight = new Spring(15.8, 12.4);
  private readonly sway = new Spring(14.4, 11.6);
  private readonly surge = new Spring(13.8, 11.1);
  private readonly hand = new Spring(11.4, 14.8);
  private readonly soles = new Spring(23, 18.6);
  private readonly flex = new Spring(12.7, 14.5);
  private readonly yaw = new Spring(11.5, 11.7);
  private readonly twist = new Spring(14.5, 16.3);
  private readonly bank = new Spring(13.3, 12.6);
  private readonly inertia = new Spring(19.4, 15.8);
  private readonly bob = new Spring(27.3, 20.8);
  private effort = 0;
  private clock = 0;
  private fatigue = 0;
  private inhale = 0;
  private previousCrouch = 0;
  private readonly springs = [
    this.weight,
    this.sway,
    this.surge,
    this.hand,
    this.soles,
    this.flex,
    this.yaw,
    this.twist,
    this.bank,
    this.inertia,
    this.bob,
  ];
  // Eye and hand outputs, evaluated once per frame.
  y = 0;
  x = 0;
  roll = 0;
  pan = 0;
  pitch = 0;
  armX = 0;
  armY = 0;
  armZ = 0;
  armPitch = 0;
  armYaw = 0;
  armRoll = 0;
  load = 0;
  breath = 0;
  reset() {
    this.pace.reset();
    this.rise.reset();
    for (const s of this.springs) s.reset();
    this.effort = this.clock = this.fatigue = this.inhale = this.previousCrouch = 0;
    this.y = this.x = this.roll = this.pan = this.pitch = 0;
    this.armX =
      this.armY =
      this.armZ =
      this.armPitch =
      this.armYaw =
      this.armRoll =
      this.load =
      this.breath =
        0;
  }
  plant() {
    const f = sat(this.pace.speed / PLAYER.speed);
    this.soles.add(-0.28 * f);
    this.inertia.add((this.pace.count & 1 ? -0.16 : 0.16) * f);
  }
  standUp(dt: number, down: boolean, eye: number, motion: number, interrupt: boolean) {
    this.rise.step(dt, down, eye, motion, interrupt, this.pace.speed > 0.1);
    const { load, drop } = this.rise;
    this.y -= drop;
    this.roll -= 0.038 * load;
    this.armRoll += 0.146 * load;
    this.armPitch -= 0.103 * load;
    this.armY -= 0.034 * load;
  }
  takeoff() {
    this.hand.add(-1.21);
    this.flex.add(0.32);
    this.weight.add(0.441);
  }
  land(speed: number) {
    const energy = sat((speed - 1.15) / 5.26);
    this.weight.add(-1.931 * energy);
    this.hand.add(-1.55 * energy);
    this.flex.add(-1.59 * energy);
    this.inertia.add((this.pace.count & 1 ? -0.31 : 0.31) * energy);
  }
  hurt(angle: number, damage: number) {
    const k = sat(0.32 + damage * 0.033);
    this.twist.add(k * (0.48 * sin(angle * 2) + 1.26 * sin(angle)));
    this.yaw.add(-k * 0.88 * sin(angle));
    this.flex.add(k * (1.21 * cos(angle) - 0.15));
    this.hand.add(-k * 0.76);
    this.fatigue = max(this.fatigue, k);
  }

  step(
    dt: number,
    crouch: number,
    aim: number,
    airborne: number,
    trauma: number,
    weak: number,
    motion: number,
  ) {
    const gait = this.pace;
    this.clock += dt;
    const speed = sat(gait.speed / PLAYER.speed);
    const k = 1 - exp(-14 * dt);
    this.effort += (speed - this.effort) * k;
    const strain = max(this.effort, weak);
    this.fatigue +=
      (strain - this.fatigue) * (1 - exp(-dt * (strain > this.fatigue ? 1.53 : 0.424)));
    this.inhale += (1.984 + 1.782 * this.fatigue + 0.362 * weak) * dt;
    const breath =
      sin(this.inhale) + 0.163 * sin(this.inhale * 2 + 0.14) + 0.083 * sin(this.clock * 1.694);
    const sway = this.sway.update(dt, signed(gait.side / PLAYER.speed, 1));
    const surge = this.surge.update(dt, signed(gait.surge / PLAYER.speed, 1));
    const step = gait.wave;
    const power = this.effort * (1 - 0.378 * crouch);
    const heel =
      -0.868 * cos(step * 2 - 0.31) - 0.153 * cos(step * 4 - 0.942) + 0.168 * sin(step + 0.035);
    const arc = sin(step - 0.472) + 0.124 * cos(step * 3 + 0.12);
    const rise = this.bob.update(dt, power * heel);
    const strideRoll = this.bank.update(dt, arc * power);
    // Follow rapid changes of stance with a delayed shoulder and an
    // off-axis roll. A calm shoulder at the sight picture is deliberate.
    this.hand.add((crouch - this.previousCrouch) * 1.12);
    this.previousCrouch = crouch;
    const dip = this.weight.update(dt);
    const lag = this.hand.update(dt, -signed(airborne * 0.0038, 0.022));
    const plant = this.soles.update(dt);
    const turn = this.inertia.update(dt);
    const spring = this.twist.update(dt);
    const bend = this.flex.update(dt);
    const startle = this.yaw.update(dt);
    const strength = (1 - aim) * motion,
      bruise = (1 - aim * 0.86) * motion;
    this.load = power;
    this.breath = breath;
    this.y = (0.012 * rise + 0.00121 * breath + 0.74 * plant + dip) * strength;
    this.x = (0.0089 * strideRoll + 0.0058 * sway) * strength;
    this.roll = (0.0052 * strideRoll - 0.0146 * sway + turn) * strength + spring * bruise;
    // Continuous, bounded motion for shock instead of per-frame random
    // rotations. It decays with the original gameplay trauma envelope.
    const t = this.clock;
    const jolt = trauma * trauma;
    this.pan = (startle * 0.52 + 0.0057 * jolt * (sin(t * 73.84) + 0.553 * cos(t * 31.9))) * bruise;
    this.pitch =
      (bend * 0.352 + 0.0092 * jolt * (cos(t * 62.62) + 0.661 * sin(t * 33.17))) * bruise;
    this.roll += jolt * (0.0098 * sin(t * 38.9) + 0.0071 * cos(t * 61.52)) * bruise;

    const pull = 1 + 0.7 * this.fatigue + 0.48 * weak;
    this.armX =
      (0.013 * strideRoll +
        0.0032 * pull * cos(this.inhale * 0.56) -
        0.0138 * sway -
        0.0014 * this.sway.v +
        startle) *
      motion;
    this.armY =
      (0.0121 * rise -
        0.009 * power +
        lag +
        0.46 * plant +
        0.00375 * pull * breath -
        0.00087 * this.surge.v) *
      motion;
    this.armZ =
      (0.0122 * power * cos(2 * step + 0.41) -
        0.00255 * pull * breath +
        0.011 * surge +
        0.00121 * this.surge.v -
        0.223 * dip) *
      motion;
    this.armRoll =
      (0.019 * strideRoll - 0.026 * sway - 0.006 * this.sway.v + 0.38 * turn + 1.37 * spring) *
      motion;
    this.armPitch =
      (0.0122 * power * heel -
        0.022 * surge -
        0.00165 * this.surge.v +
        bend +
        0.0073 * breath +
        0.492 * lag) *
      motion;
    this.armYaw =
      (0.022 * sway - 0.017 * strideRoll - 0.0031 * this.sway.v + 0.651 * startle) * motion;
  }
}
