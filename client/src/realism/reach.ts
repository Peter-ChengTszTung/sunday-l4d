import * as pc from 'playcanvas';
import { toMesh, quatXYZ } from '../geo';
import { device, meshEntity, VM, toonVM, rgb } from '../gfx';
import { hand, type Grip } from './hands';
import { casting, type Person } from './profile';
import { survivorLook } from '../cast';
import { forearm } from './forearms';
import { ease } from './forge';
import type { Wrist } from './care';
import type { Gun } from './gear';
import { grasp } from './grasp';

const v = new pc.Vec3(),
  w = new pc.Vec3(),
  q = new pc.Quat(),
  p = new pc.Quat(),
  a = new pc.Quat();
const { sin, cos } = Math;
export class Arm {
  private readonly avatar: Person;
  private readonly sleeve: pc.Entity;
  private readonly shapes = new Map<Grip, pc.Entity>();
  private showing?: pc.Entity;
  constructor(
    private readonly frame: pc.Entity,
    private readonly s: number,
    look: number,
  ) {
    this.avatar = casting(survivorLook(look));
    this.sleeve = meshEntity(toMesh(device, forearm(this.avatar, s), false), toonVM, VM, 'sleeve');
    frame.addChild(this.sleeve);
  }
  private condition = 0;
  wear(value: number) {
    if (value === this.condition) return;
    this.condition = value;
    this.sleeve.render!.meshInstances[0].setParameter('uCondition', value);
    for (const e of this.shapes.values())
      e.render!.meshInstances[0].setParameter('uCondition', value);
  }
  dispose() {
    this.sleeve.destroy();
    for (const e of this.shapes.values()) e.destroy();
  }
  private pose(grip: Grip, pos: pc.Vec3, orientation: pc.Quat, size: number, elbow: number) {
    const s = this.s;
    let e = this.shapes.get(grip);
    if (!e) {
      const g = hand({
        skin: this.avatar.skin,
        s: -s,
        near: true,
        macro: true,
        grip,
        glove: this.avatar.seed === 2 ? 0x414946 : 0x302b24,
      });
      e = meshEntity(toMesh(device, g, false), toonVM, VM, 'hand-' + grip);
      e.render!.meshInstances[0].setParameter('uHandSkin', rgb(this.avatar.skin));
      if (this.condition) e.render!.meshInstances[0].setParameter('uCondition', this.condition);
      this.shapes.set(grip, e);
      this.frame.addChild(e);
    }
    if (e !== this.showing) {
      if (this.showing) this.showing.enabled = false;
      this.showing = e;
      e.enabled = true;
    }
    e.setLocalPosition(pos);
    e.setLocalRotation(orientation);
    e.setLocalScale(size, size, size);
    // Anchor the hidden elbow off frame, with a gentle outward pole.
    // Keep the wrist attached even when a left-handed shove crosses it.
    w.set(s * (0.278 + elbow * 0.07), -0.331 + elbow * 0.04, -0.036).sub(pos);
    const l = w.length();
    p.setFromDirections(pc.Vec3.UP, w.normalize());
    p.mul(quatXYZ(0, -s * 0.21, 0, a));
    this.sleeve.setLocalPosition(pos);
    this.sleeve.setLocalRotation(p);
    this.sleeve.setLocalScale(size, Math.max(0.92 * size, l / 0.378), size);
  }
  steady(h: Wrist) {
    this.pose(h.grip, h.p, h.q, 0.94, 0);
  }
  help(hands: Wrist[]) {
    const h = hands[this.s > 0 ? 1 : 0];
    this.pose(h.grip, h.p, h.q, 1, 0);
  }
  follow(
    rig: pc.Entity,
    gun: Gun,
    size: number,
    mount: boolean,
    vertical: boolean,
    thrown: boolean,
    empty: boolean,
    reload: number,
    shove: number,
    toss: number,
    time: number,
  ) {
    const s = this.s,
      right = s > 0;
    const t = 1 - (shove > 0 ? shove : toss);
    const extended = shove > 0 || (!thrown && toss > 0);
    const returning = t > 0.61;
    const push = ease(t / 0.33) * (1 - ease((t - 0.56) / 0.43));
    const upright = vertical || thrown;
    let grip: Grip = grasp(gun, s, v, p, mount, upright, thrown, empty, reload);
    rig.getLocalTransform().transformPoint(v, v);
    q.mul2(rig.getLocalRotation(), p);
    if (upright && !right) {
      v.set(-0.205 + 0.007 * sin(time * 1.8), -0.268 + 0.007 * cos(time * 1.7), -0.422);
      quatXYZ(1.8, -1.15, 0.35, q);
      grip = 'slack';
    }
    if (!right && extended) {
      const w0 = ease(t / 0.17) * (1 - ease((t - 0.71) / 0.28));
      if (shove > 0) {
        w.set(-0.201 + 0.158 * push + 0.081 * t, -0.212 + 0.131 * push, -0.296 - 0.321 * push);
        quatXYZ(-0.472, -0.229, Math.PI - 0.169 - push * 0.171, p);
      } else {
        w.set(-0.261 + 0.131 * t, -0.237 + 0.204 * push, -0.282 - 0.296 * push);
        quatXYZ(-0.891 + 0.569 * push, -0.72 + 0.66 * t, 2.26 + 0.577 * push, p);
      }
      v.lerp(v, w, w0);
      a.copy(q);
      q.slerp(a, p, w0);
      if (w0 > 0.18) grip = 'open';
    }
    if (right && thrown && empty && toss > 0) {
      v.lerp(v, w.set(0.087, -0.125, -0.578), push);
      a.copy(q);
      q.slerp(a, quatXYZ(-0.713, 0.819, 3.422, p), push);
    }
    this.pose(
      grip,
      v,
      q,
      size,
      (right ? -1 : 1) * sin(time * 1.34) * 0.074 +
        (!right && extended ? (returning ? 0.16 : -0.21) : 0),
    );
  }
}
