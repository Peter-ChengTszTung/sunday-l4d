// Common infected upper body. Angles are rest-relative radians. The
// controller only supplies gesture targets to the existing IK solver.
import { TICK_HZ, ZT, ZTYPES } from '../../../shared/constants';
import type { Measurements } from './identity';
import type { WalkerExtra } from '../cast';
import type { Pose } from '../chibi';
import { ease, tau } from './forge';

const { sin, cos, floor, max } = Math;
const lerp = (a: number, b: number, w: number) => a + w * (b - a);
const pulse = (t: number, a: number, b: number, c: number, d: number) =>
  ease((t - a) / (b - a)) * (1 - ease((t - c) / (d - c)));

// A brief RUN between attacks may fall between two network snapshots.
// The next attack then starts one sim tick after the preceding recovery.
const duration = ZTYPES[ZT.WALKER].cd + 1 / TICK_HZ;

// Lead shoulder, hunch, preference for one side, backswing on the
// trailing arm, reach at speed, elbow flare, height of the leading hand.
const manner = {
  teddy: [1, 0.222, 0.112, 0.129, 0.994, 0.288, 0.115],
  bandage: [-1, 0.426, -0.101, 0.317, 1.261, 0.081, -0.17],
  bow: [-1, 0.18, 0.091, 0.963, 1.014, 0.241, 0.018],
  badge: [1, 0.359, 0.134, 0.552, 1.422, 0.294, 0.207],
  phones: [1, 0.48, -0.132, 0.736, 0.727, 0.373, -0.242],
  specs: [-1, 0.264, -0.173, 0.291, 1.451, 0.121, -0.133],
} as const;
type Target = {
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
  squash: number;
  bob: number;
  rootZ: number;
  legZ: number;
};
export class Pursuit {
  private k: readonly number[];
  contact = 0;
  lead = 1;
  tension = 0;
  pitch = 0;
  turn = 0;
  constructor(private readonly type: WalkerExtra) {
    this.k = manner[type];
  }
  fit(m: Measurements) {
    const [lead, bend, lean, back, reach, flare, height] = manner[this.type];
    // A torn blanket occupies the left hand of this costume. Otherwise
    // change the leading arm independently of the cut of the jacket.
    this.k = [
      this.type === 'teddy' || m.loose > 0.09 ? lead : -lead,
      bend + 0.107 * m.slouch,
      lean + 0.127 * m.balance,
      back + 0.257 * m.loose,
      reach + 0.283 * m.reach,
      flare + 0.099 * m.slouch,
      height + 0.175 * m.balance,
    ];
    this.reset();
  }
  reset() {
    this.contact = this.pitch = this.tension = this.turn = 0;
    this.lead = this.k[0];
  }
  animate(out: Target, pose: Pose, elapsed: number, t: number, cycle: number, style: number) {
    this.reset();
    const [lead, bend, lean, backswing, reach, flare, height] = this.k;
    const cloth = this.type === 'teddy';
    // Counter-rotation starts at the planted leg. Looser fingers and head
    // follow the shoulder with a delay, independently of the step clock.
    const beat = tau * cycle;
    const step = cos(beat - 0.221),
      hip = sin(beat);
    const drift = sin(t * 2.329 + style) + 0.543 * cos(t * 3.146);
    const twitch = max(0, sin(t * 4.223 + sin(t * 1.313))) ** 9;
    if (pose === 'idle' || pose === 'shuffle') {
      const walk = pose === 'shuffle' ? 1 : 0.164;
      out.lean += bend * 0.315 + 0.037 * drift;
      out.bodyZ += lean * 0.46 + 0.048 * hip * walk;
      out.headX -= 0.099 - 0.127 * twitch;
      out.headZ += 0.079 * drift;
      this.pitch = 0.192 + 0.127 * cos(t * 1.946);
      this.turn = lean;
      const limp = walk * (0.418 + 0.22 * step) + 0.13 * drift;
      if (lead > 0) {
        out.aR += limp;
        out.aL *= 0.58;
      } else {
        out.aL += limp;
        out.aR *= 0.43;
      }
      return;
    }
    if (pose === 'run') {
      const slack = style === 1 ? 0.339 : style === 2 ? 0.094 : 0;
      const brace = reach + 0.139 * drift + 0.209 * step * lead - 0.237 * slack;
      const swing = cloth
        ? 0.103 - 0.28 * step
        : backswing - 0.695 * slack - (0.283 + 0.38 * backswing) * step * lead;
      out.aL = lead < 0 ? brace : swing;
      out.aR = lead > 0 ? brace : swing;
      out.aLz = -flare * (0.744 - 0.256 * step);
      out.aRz = flare * (0.703 + 0.297 * step);
      out.lean = bend + 0.071 * hip - 0.089 * twitch + 0.057 * slack;
      out.twist = 0.253 * step + lead * 0.122 + 0.061 * drift;
      out.bodyZ = lean + 0.084 * hip;
      out.rootZ = 0;
      out.headX = 0.096 * hip + 0.142 * twitch - 0.07;
      out.headY = -out.twist * 0.36 - 0.187 * lean;
      out.headZ = lean * 1.12 + 0.084 * drift - 0.133 * twitch;
      out.bob = 0.017 * step * step;
      this.pitch = 0.246 + 0.166 * step;
      this.turn = lean + 0.14 * drift;
      return;
    }
    if (pose !== 'attack') return;
    const count = floor(elapsed / duration);
    const age = elapsed - count * duration;
    // Server damage is due 300 ms into the attack. Uncoil just ahead
    // of that frame to allow for the eased joint response.
    const prepare = pulse(age, 0, 0.107, 0.116, 0.241);
    const lunge = pulse(age, 0.095, 0.255, 0.302, 0.527);
    const through = pulse(age, 0.224, 0.39, 0.49, 0.732);
    const recover = pulse(age, 0.39, 0.566, 0.594, 0.855);
    const ready = pulse(age, 0, 0.083, 0.64, duration);
    const side = cloth || !(count & 1) ? lead : -lead;
    this.lead = side;
    this.contact = pulse(age, 0.113, 0.268, 0.327, 0.51);
    this.tension = ready;
    this.turn = 0.733 * prepare - 0.575 * through;
    this.pitch = 0.44 * prepare - 0.133 * lunge + 0.282 * through;
    const gather = 0.773 + 0.044 * drift;
    const sweep =
      1.006 +
      (1.028 + height) * prepare +
      (0.581 + height * 0.33) * lunge -
      0.549 * through -
      0.227 * recover;
    const balance =
      (cloth ? 0.181 : 0.723) + 0.363 * prepare - 0.624 * lunge - 0.519 * through + 0.322 * recover;
    const left = side < 0;
    out.aL = cloth ? 0.081 - 0.113 * through : lerp(gather, left ? sweep : balance, ready);
    out.aR = lerp(gather, left ? balance : sweep, ready);
    const distance = 0.192 + (flare + 0.271) * prepare - 0.289 * lunge - 0.389 * through;
    const free = 0.157 + 0.284 * lunge + 0.297 * through;
    out.aLz = -lerp(0.13, left ? distance : free, ready);
    out.aRz = lerp(0.13, left ? free : distance, ready);
    out.lean =
      0.22 + 0.173 * bend - 0.206 * prepare + 0.427 * lunge + 0.129 * through - 0.123 * recover;
    out.twist = side * (-0.306 * prepare + 0.458 * lunge + 0.174 * through - 0.117 * recover);
    out.bodyZ = lean * 0.67 + side * (0.136 * prepare - 0.098 * lunge - 0.149 * through);
    out.headX = -0.102 + 0.286 * lunge - 0.134 * through;
    out.headY = -0.441 * out.twist;
    out.headZ = -0.137 * side * prepare + 0.154 * side * through + lean;
    out.squash = 1 - 0.051 * prepare - 0.049 * through + 0.013 * lunge;
    out.legZ = 0.173;
    out.bob = 0;
  }
}
