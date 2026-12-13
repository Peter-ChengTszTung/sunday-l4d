// Fixed-step, render-only body dynamics. Capture the displayed pose at the
// instant of death, including its root lean. A small rigid shoulder/hip
// cage carries hinged limbs. Project the solved limbs back to the same IK
// rig, so the clothes, expressive joints and horde instancing all survive.
import { GraphNode, Mat4, Quat, Vec3 } from 'playcanvas';
import type { Level } from '../../../shared/level';
import type { Point } from './suspension';
import { B, LID_LINE, NECK, PIVOT, THROAT, THIGH, SHIN } from './skeleton';
import { twoLink, type Movement } from './movement';
import { clamp } from './forge';
import { quatXYZ } from '../geo';
const { abs, sin, cos, min, max, sqrt, PI, atan2 } = Math;
const dt = 1 / 90,
  rays = 24;
const local = new Vec3(),
  bar = new Vec3(),
  up = new Vec3(),
  back = new Vec3(),
  hint = new Vec3();
const q = new Quat(),
  delta = new Quat(),
  basis = new Mat4();
const frame = (origin: Vec3, left: Vec3, right: Vec3) => {
  bar.sub2(right, left).normalize();
  up.lerp(left, right, 0.5).sub(origin).normalize();
  back.cross(bar, up).normalize();
  bar.cross(up, back).normalize();
  const d = basis.data;
  d[0] = bar.x;
  d[1] = bar.y;
  d[2] = bar.z;
  d[4] = up.x;
  d[5] = up.y;
  d[6] = up.z;
  d[8] = back.x;
  d[9] = back.y;
  d[10] = back.z;
  q.setFromMat4(basis);
};
class Node {
  readonly p: Vec3;
  readonly last: Vec3;
  floor = 0;
  constructor(
    pos: Vec3,
    readonly r: number,
    readonly inv: number,
    vx: number,
    vy: number,
    vz: number,
  ) {
    this.p = pos;
    this.last = new Vec3(pos.x - dt * vx, pos.y - dt * vy, pos.z - dt * vz);
  }
}
interface Link {
  a: Node;
  b: Node;
  lo: number;
  hi: number;
  ka: number;
  kb: number;
}
interface Limb {
  upper: Node;
  bend: Node;
  tip: Node;
  side: number;
  leg: boolean;
  start: number;
  mid: number;
  end: number;
  a: number;
  b: number;
}
export interface Landing extends Point {
  yaw: number;
  scale: number;
  vx: number;
  vz: number;
  seed: number;
  high: boolean;
  lift?: number;
  level?: Level;
  doors?: number;
}
export class Collapse {
  private nodes: Node[] = [];
  private links: Link[] = [];
  private limbs: Limb[] = [];
  private hip: Node;
  private top: Node;
  private a: Node;
  private b: Node;
  private band = new Float32Array(rays);
  private duration = 0;
  private remainder = 0;
  private twist = 0;
  private nod = 0;
  private side = 0;
  private landed = false;
  private gravity = 0;
  private cos = 1;
  private sin = 0;
  private scale = 1;
  private restY = 0;
  private originX = 0;
  private originZ = 0;
  private world?: Level;
  readonly place = new Vec3();
  settled = false;
  // Only compress loose material against a common horizontal support.
  flat = true;
  constructor(
    private motion: Movement,
    root: GraphNode,
    at: Landing,
  ) {
    const { x, y, z, yaw, seed, level: L } = at;
    this.originX = x;
    this.originZ = z;
    this.restY = y;
    this.scale = at.scale;
    this.world = L;
    const c = (this.cos = cos(yaw)),
      s = (this.sin = sin(yaw)),
      sc = at.scale;
    this.gravity = (9.81 / sc) * dt * dt;
    // Probe a small local envelope against the current storey's obstructions
    // once. It limits penetration without putting bodies into game collision.
    for (let i = 0; i < rays; i++) {
      const angle = (i * 2 * PI) / rays + yaw;
      this.band[i] = L
        ? min(3, L.ray(x, y + 0.28, z, sin(angle), 0, cos(angle), sc * 3, at.doors ?? 0) / sc)
        : 3;
    }
    const f = motion.frame;
    const phase = (seed * 1.72317) % 6.283;
    this.side = sin(phase) > 0.0 ? 1 : -1;
    this.twist = this.side * (0.24 + 0.34 * abs(sin(seed * 0.733)));
    this.nod = 0.09 + 0.23 * sin(seed * 0.542);
    const lift = max(0, at.lift ?? 0) / sc;
    const force = at.high ? 1.21 : 1;
    const sx = ((c * at.vx - s * at.vz) * force) / sqrt(sc) + sin(phase) * 0.241;
    const sz = ((s * at.vx + c * at.vz) * force) / sqrt(sc) + cos(phase) * 0.176;
    const torso = root.getLocalTransform();
    const nodes = motion.joints;
    const create = (
      i: number,
      r: number,
      inv: number,
      speed: number,
      h = 0,
      dx = 0,
      dz = 0,
      sway = 0,
    ) => {
      const p = nodes[i].getLocalPosition().clone();
      if (h || dx || dz) nodes[i].getLocalTransform().transformPoint(local.set(dx, h, dz), p);
      torso.transformPoint(p, p);
      p.y += lift;
      const n = new Node(
        p,
        r,
        inv,
        sx * speed + sway,
        -0.212 - 0.331 * speed,
        sz * speed + cos(phase + sway) * 0.167,
      );
      this.nodes.push(n);
      return n;
    };
    const hip = (this.hip = create(B.pelvis, 0.129 * max(1, f.bulk), 0.34, 0.61));
    const top = (this.top = create(B.head, 0.128 * f.head, 0.81, 1.61, 0.037));
    const a = (this.a = create(B.armL, 0.093, 0.59, 1.26, 0, 0, 0, -0.24 * cos(phase)));
    const b = (this.b = create(B.armR, 0.093, 0.59, 1.28, 0, 0, 0, 0.24 * cos(phase)));
    const chest = create(B.spine, 0.144 * max(0.977, f.bulk), 0.36, 0.87, 0.281);
    const front = create(B.spine, 0.079 * max(1, f.bulk), 0.68, 1.17, 0.296, 0, -0.092 * f.bulk);
    const l = create(B.legL, 0.09, 0.71, 0.467),
      r = create(B.legR, 0.09, 0.71, 0.439);
    const cage = [hip, a, b, chest, front, l, r];
    for (let i = 1; i < cage.length; i++)
      for (let j = 0; j < i; j++) this.connect(cage[i], cage[j]);
    // A leaned-over attacker can start with the chin almost on the chest.
    // Use the projected neck frame to constrain skull clearance at rest.
    frame(hip.p, a.p, b.p);
    top.last.sub(top.p);
    top.p
      .copy(hip.p)
      .addScaled(up, PIVOT + 0.036)
      .addScaled(back, -THROAT - 0.046);
    top.last.add(top.p);
    for (const anchor of cage) this.connect(anchor, top, 0.979, 1.023);
    for (let index = 0; index < 2; index++) {
      const left = !index;
      const sign = left ? -1 : 1;
      const arm = left ? a : b;
      const leg = left ? l : r;
      const elbow = create(left ? B.foreL : B.foreR, 0.06, 0.9, 0.546, 0, 0, 0, 0.38 * sign);
      const hand = create(
        left ? B.handL : B.handR,
        0.061,
        1.18,
        0.241,
        0,
        0,
        0,
        (0.61 + 0.44 * sin(phase + sign)) * sign,
      );
      const knee = create(left ? B.shinL : B.shinR, 0.076, 0.85, 0.162, 0, 0, 0, 0.239 * sign);
      const ankle = create(left ? B.bootL : B.bootR, 0.082, 0.79, -0.177, 0, 0, 0, 0.18 * sign);
      // Buckle the leading leg and leave one arm slower to follow.
      knee.last.z += dt * (0.69 + 0.42 * cos(seed + sign));
      ankle.last.z -= dt * (0.24 + 0.31 * sin(seed * 0.436 + sign));
      hand.last.y -= dt * 0.726 * cos(phase + sign);
      const size = f.arms[index];
      this.limbs.push({
        upper: arm,
        bend: elbow,
        tip: hand,
        side: sign,
        leg: false,
        start: left ? B.armL : B.armR,
        mid: left ? B.foreL : B.foreR,
        end: left ? B.handL : B.handR,
        a: size.upper,
        b: size.lower,
      });
      this.limbs.push({
        upper: leg,
        bend: knee,
        tip: ankle,
        side: sign,
        leg: true,
        start: left ? B.legL : B.legR,
        mid: left ? B.shinL : B.shinR,
        end: left ? B.bootL : B.bootR,
        a: THIGH,
        b: SHIN,
      });
      this.distance(arm, elbow, size.upper);
      this.distance(elbow, hand, size.lower);
      this.distance(leg, knee, THIGH);
      this.distance(knee, ankle, SHIN);
      this.distance(arm, hand, 0.172, size.upper + size.lower - 0.008);
      this.distance(leg, ankle, 0.284, THIGH + SHIN - 0.004);
      // Prevent the arms folding into the ribs or crossing through the face.
      this.distance(chest, elbow, 0.16, 0.526 * max(1, size.upper / 0.25));
      this.distance(hip, hand, 0.164, 1.38);
      this.distance(chest, hand, 0.176, 1.32);
      this.distance(top, hand, 0.185, 1.48);
      this.distance(front, knee, 0.271, 0.79);
      this.distance(front, ankle, 0.453, 1.254);
    }
    this.distance(this.limbs[1].bend, this.limbs[3].bend, 0.153, 0.647);
    this.distance(this.limbs[1].tip, this.limbs[3].tip, 0.148, 0.989);
    // All solved transforms below live in the actor's local (scaled) frame.
    root.setLocalPosition(0, 0, 0);
    root.setLocalEulerAngles(0, 0, 0);
    root.setLocalScale(1, 1, 1);
  }
  private connect(a: Node, b: Node, lo = 1, hi = 1) {
    const rest = a.p.distance(b.p);
    this.distance(a, b, rest * lo, rest * hi);
  }
  private distance(a: Node, b: Node, lo: number, hi = lo) {
    const k = 1 / (a.inv + b.inv);
    this.links.push({ a, b, lo, hi, ka: a.inv * k, kb: b.inv * k });
  }

  private boundary(n: Node) {
    const p = n.p;
    // Radial interpolation only near a solid edge. Most open-ground points
    // stay inside a single bin of the broad phase.
    if (this.world) {
      const a = (atan2(p.x, p.z) / (2 * PI) + 1) * rays;
      const i = Math.floor(a),
        f = a - i;
      const limit = max(0.09, this.band[i % rays] * (1 - f) + this.band[(i + 1) % rays] * f - n.r);
      const d2 = p.x * p.x + p.z * p.z;
      if (d2 > limit * limit) {
        const k = limit / sqrt(d2);
        p.x *= k;
        p.z *= k;
      }
      if (this.world.levels > 1) {
        const x = this.originX + this.scale * (this.cos * p.x + this.sin * p.z);
        const z = this.originZ + this.scale * (this.cos * p.z - this.sin * p.x);
        const y = this.world.floorBelow(x, this.restY + 0.68, z);
        n.floor = clamp((y - this.restY) / this.scale, -0.43, 0.61);
        if (abs(n.floor) > 0.012) this.flat = false;
      }
    }
  }
  private step() {
    this.duration += dt;
    let peak = 0;
    for (const n of this.nodes) {
      const p = n.p,
        l = n.last;
      const friction = p.y - n.floor - n.r < 0.001 ? 0.613 : 0.987;
      const dx = (p.x - l.x) * friction,
        dy = (p.y - l.y) * 0.989 - this.gravity,
        dz = (p.z - l.z) * friction;
      l.copy(p);
      p.x += dx;
      p.y += dy;
      p.z += dz;
      peak = max(peak, dx * dx + dy * dy + dz * dz);
      this.boundary(n);
    }
    const links = this.links,
      nodes = this.nodes;
    // Resolve the heavy trunk first, ending with contact and friction.
    for (let round = 0; round < 6; round++) {
      for (let i = 0; i < links.length; i++) {
        const link = links[i],
          a = link.a.p,
          b = link.b.p;
        const x = b.x - a.x,
          y = b.y - a.y,
          z = b.z - a.z,
          d2 = x * x + y * y + z * z;
        if (d2 < 1e-11 || (d2 >= link.lo * link.lo && d2 <= link.hi * link.hi)) continue;
        const d = sqrt(d2);
        const k = 1 - (d < link.lo ? link.lo : link.hi) / d;
        const u = k * link.ka,
          v = k * link.kb;
        a.x += x * u;
        a.y += y * u;
        a.z += z * u;
        b.x -= x * v;
        b.y -= y * v;
        b.z -= z * v;
      }
      for (const n of nodes) {
        const p = n.p,
          f = n.floor + n.r;
        if (p.y < f) {
          if (
            n === this.hip ||
            n === this.top ||
            n === this.a ||
            n === this.b ||
            n === this.nodes[4]
          )
            this.landed = true;
          if (round === 0 && n.last.y - f > 0.007) n.last.y = f - (n.last.y - f) * 0.168;
          p.y = f;
        }
      }
    }
    if (this.duration > 0.88 && this.hip.p.y - this.hip.floor < 0.312) this.landed = true;
    if (this.duration > 1.613 || (this.duration > 0.889 && peak < 0.0000041)) this.settled = true;
  }
  private rig(shadow: GraphNode) {
    const n = this.motion.joints;
    const hip = this.hip.p;
    const spine = n[B.spine];
    frame(hip, this.a.p, this.b.p);
    // One orthonormal frame for cloth across the shoulder/hip seam.
    for (const key of [B.spine, B.pelvis, B.pack, B.loose]) {
      n[key].setLocalPosition(hip);
      n[key].setLocalRotation(q);
      n[key].setLocalScale(1, 1, 1);
    }
    const rest = clamp(this.duration * 2.22);
    const tilt = this.twist * rest;
    spine.getLocalTransform().transformPoint(local.set(0, NECK, -THROAT), local);
    const neck = n[B.neck],
      head = n[B.head];
    neck.setLocalPosition(local);
    neck.setLocalRotation(
      delta.copy(q).mul(quatXYZ(this.nod * 0.44, tilt * 0.28, -tilt * 0.18, newRotation)),
    );
    neck.getLocalTransform().transformPoint(local.set(0, PIVOT - NECK, -0.037), local);
    const settle = this.landed ? 0 : 0.18 * sin(this.duration * 11);
    const skull = delta.copy(q).mul(quatXYZ(this.nod + settle, tilt, -0.36 * tilt, newRotation));
    local.y = max(local.y, this.top.floor + 0.101 * this.motion.frame.head - 0.031 * up.y);
    head.setLocalPosition(local);
    head.setLocalRotation(skull);
    const scale = this.motion.frame.head;
    head.setLocalScale(scale, scale, scale);
    // Settle the free hair with the fallen head, independent of its
    // last upright spring pose and the recycled character's next pose.
    const hair = n[B.ends];
    hair.setLocalPosition(local);
    hair.setLocalRotation(skull);
    hair.setLocalScale(scale, scale, scale);
    const brow = n[B.brow];
    brow.setLocalPosition(local);
    brow.setLocalRotation(skull);
    brow.setLocalScale(scale, scale, scale);
    const aperture = max(0.019, 1 - this.duration * 7.1);
    n[B.gaze].setLocalPosition(0, 0, 0.002);
    n[B.gaze].setLocalScale(1, aperture, 1);
    const lid = n[B.lid],
      jaw = n[B.jaw];
    head.getLocalTransform().transformPoint(hint.set(0, LID_LINE * (1 - aperture), 0), hint);
    lid.setLocalPosition(hint);
    lid.setLocalRotation(skull);
    lid.setLocalScale(scale, scale * aperture, scale);
    head.getLocalTransform().transformPoint(hint.set(0, 0.00022, 0.0038), hint);
    jaw.setLocalPosition(hint);
    jaw.setLocalRotation(skull.mul(quatXYZ(-0.097, 0, 0, newRotation)));
    for (const l of this.limbs) {
      const start = n[l.start],
        mid = n[l.mid],
        end = n[l.end];
      const from = l.upper.p;
      hint.sub2(l.bend.p, from);
      // Even near extension bias the hinge toward the anatomical side.
      if (l.leg) hint.addScaled(back, -0.043).addScaled(bar, l.side * 0.024);
      else hint.addScaled(bar, l.side * 0.042).addScaled(back, 0.061);
      twoLink(start, mid, end, from, l.tip.p, hint, l.a, l.b);
      delta.copy(mid.getLocalRotation());
      if (l.leg) {
        delta.mul(quatXYZ(-0.151, -0.234 * l.side, l.side * 0.117, newRotation));
      } else delta.mul(quatXYZ(-0.193, 0.37 * l.side, -l.side * 0.14, newRotation));
      // A second contact at the tip of the toe box or fingertips
      // prevents a free ankle or wrist from turning through the floor.
      const clearance = (l.leg ? 0.037 : 0.029) + l.tip.floor - end.getLocalPosition().y;
      delta.transformVector(
        l.leg ? local.set(0, -0.03, -0.143) : local.set(0, -0.139, -0.039),
        hint,
      );
      if (hint.y < clearance) {
        const d = hint.length();
        const y = min(clearance, d * 0.91);
        const k = sqrt(max(0, d * d - y * y) / max(0.000001, hint.x * hint.x + hint.z * hint.z));
        local.set(hint.x * k, y, hint.z * k);
        newRotation.setFromDirections(hint.normalize(), local.normalize());
        delta.mul2(newRotation, delta);
      }
      end.setLocalRotation(delta);
    }
    // Ground contact follows the torso, stretching as the body comes down.
    const h = clamp((0.65 - hip.y) * 2.1);
    const x = hip.x + up.x * 0.01,
      z = hip.z + up.z * 0.01;
    shadow.setLocalPosition(x, this.hip.floor + 0.017, z);
    shadow.setLocalEulerAngles(0, (atan2(up.x, up.z) * 180) / PI, 0);
    shadow.setLocalScale(1 + 0.26 * h, 1, 1 + 1.563 * h);
    this.place.set(
      this.originX + (this.cos * x + this.sin * z) * this.scale,
      this.restY + this.hip.floor * this.scale,
      this.originZ + (this.cos * z - this.sin * x) * this.scale,
    );
  }
  /** Return true on the first substantial contact, once per body. */
  advance(seconds: number, shadow: GraphNode) {
    if (this.settled) return false;
    const landed = this.landed;
    this.remainder += min(0.12, seconds);
    while (this.remainder + 1e-9 >= dt && !this.settled) {
      this.step();
      this.remainder -= dt;
    }
    this.rig(shadow);
    return !landed && this.landed;
  }
}
const newRotation = new Quat();
