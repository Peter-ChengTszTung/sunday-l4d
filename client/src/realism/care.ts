// A shared gesture track. Channel progress comes from the existing action
// owner, so cancelling, interruption and reviving follow the networked state.
import * as pc from 'playcanvas';
import { quatXYZ, toMesh } from '../geo';
import { device, meshEntity, VM, WORLD, toonVM, toonMat } from '../gfx';
import { type MedId } from '../../../shared/constants';
import { clamp, ease, M, type V } from './forge';
import { Supply, chalk, paper, ink, bottleCap, smallMed, trauma } from './supply';
import { canvas, weave } from './garments';
import type { Grip } from './hands';

export type Track = MedId | 'revive';
type Prop = Exclude<Track, 'revive'> | 'cap' | 'gauze' | 'strip';
const models = new Map<Prop, pc.Mesh>();
const { PI, sin, cos } = Math;
function build(key: Prop) {
  const f = new Supply(true);
  if (key === 'medkit') trauma(f);
  else if (key === 'cap') {
    bottleCap(f);
    for (let i = 1; i < f.g.pos.length; i += 3) f.g.pos[i] -= 0.118;
  } else if (key === 'gauze') {
    f.lathe(
      weave(0xd6cba8),
      [0, 0, 0],
      0,
      [
        [-0.043, 0.023],
        [-0.044, 0.035],
        [-0.041, 0.038],
        [0.043, 0.038],
        [0.046, 0.032],
        [0.044, 0.021],
        [0.043, 0.018],
        [-0.041, 0.018],
      ],
      25,
      false,
      true,
    );
    f.lathe(
      paper(0x806345),
      [0, 0, 0],
      0,
      [
        [-0.04, 0.018],
        [0.042, 0.018],
        [0.042, 0.015],
        [-0.04, 0.015],
      ],
      19,
      false,
      true,
    );
    f.surface(
      canvas(0xd8d0b5),
      12,
      16,
      (u, v) => [
        (u - 0.5) * 0.086,
        0.01 - 0.113 * v + 0.011 * sin(1.7 * PI * v + 1.6 * u),
        0.036 + 0.024 * v + 0.009 * sin(v * 4.28) * cos(u * PI),
      ],
      { reverse: true },
    );
    f.lathe(
      paper(0x944835),
      [0, 0, 0],
      0,
      [
        [-0.016, 0.0384],
        [-0.009, 0.0384],
      ],
      28,
      false,
    );
  } else if (key === 'strip') {
    f.block(chalk, [0, 0, 0], [0.028, 0.003, 0.107], 0.0013);
    f.block(canvas(0xd4a06f), [0, 0.0017, 0], [0.021, 0.001, 0.093], 0.0004);
    f.stamp(paper(0xf1dab1), 0, 0.0023, 0, 0.018, 0.031, true);
    for (let i = 0; i < 6; i++) f.stamp(ink, 0.004 * (i - 3), 0.002, -0.049, 0.001, 0.004, true);
  } else smallMed(f, key, key === 'vitamins');
  return f.g;
}

export interface Wrist {
  p: pc.Vec3;
  q: pc.Quat;
  grip: Grip;
}
function wrist(): Wrist {
  return { p: new pc.Vec3(), q: new pc.Quat(), grip: 'slack' };
}
const tmp = new pc.Quat(),
  reserve = new pc.Vec3();
export class Care {
  readonly hands = [wrist(), wrist()];
  private readonly root = new pc.Entity('assistance');
  private active?: Track;
  private supplies?: pc.Entity;
  private extra?: pc.Entity;
  private parts = new Map<Prop, pc.Entity>();
  constructor(
    parent: pc.Entity,
    private first = false,
  ) {
    parent.addChild(this.root);
    this.root.enabled = false;
  }
  private part(id: Prop) {
    let e = this.parts.get(id);
    if (e) return e;
    let mesh = models.get(id);
    if (!mesh) {
      mesh = toMesh(device, build(id));
      models.set(id, mesh);
    }
    e = meshEntity(mesh, this.first ? toonVM : toonMat, this.first ? VM : WORLD, id);
    this.root.addChild(e);
    this.parts.set(id, e);
    return e;
  }
  private bind(
    hand: Wrist,
    actor: pc.Entity,
    offset: V,
    rx: number,
    ry: number,
    rz: number,
    grip: Grip,
  ) {
    actor.getLocalTransform().transformPoint(hand.p.set(...offset), hand.p);
    hand.q.mul2(actor.getLocalRotation(), quatXYZ(rx, ry, rz, tmp));
    hand.grip = grip;
  }
  channel(id: Track | null, progress: number, drop = 0) {
    this.root.enabled = !!id;
    if (!id) return;
    if (id !== this.active) {
      this.active = id;
      for (const part of this.parts.values()) part.enabled = false;
      this.supplies = id === 'revive' ? undefined : this.part(id);
      this.extra =
        id === 'vitamins'
          ? this.part('cap')
          : id === 'plaster'
            ? this.part('strip')
            : id === 'medkit'
              ? this.part('gauze')
              : undefined;
      if (this.supplies) this.supplies.enabled = true;
      if (this.extra) this.extra.enabled = true;
    }
    const [left, right] = this.hands;
    const k = clamp(progress),
      take = ease(k / 0.16) * (1 - ease((k - 0.848) / 0.17));
    const bend = ease((k - 0.211) / 0.28) * (1 - ease((k - 0.716) / 0.217));
    const t = k * PI,
      wave = sin(8 * t),
      near = this.first;
    const fall = near ? (1 - take) * 0.24 : drop + 0.073 * (1 - take);
    const y = (near ? 0 : 1.135) - fall;
    if (id === 'revive') {
      for (const s of [-1, 1]) {
        const w = s < 0 ? left : right;
        w.grip = 'open';
        const lift = sin(t * 5.62 + 0.122 * s);
        w.p.set(
          s * (0.069 + 0.018 * lift),
          near ? y - 0.172 + 0.047 * lift : 0.604 + 0.04 * lift - drop,
          near ? -0.495 - 0.079 * lift : -0.367,
        );
        quatXYZ(1.06 + 0.312 * lift, s * 0.191, -s * 0.347, w.q);
      }
      return;
    }
    const main = this.supplies!,
      second = this.extra;
    const up = near ? -0.124 : -0.17;
    if (id === 'medkit' && second) {
      main.setLocalPosition(
        -0.023,
        y + (near ? -0.286 : -0.318) - 0.061 * bend,
        near ? -0.594 : -0.321,
      );
      main.setLocalRotation(quatXYZ(0.072, -0.191 + 0.096 * wave, 0.036 * cos(t * 4), tmp));
      main.setLocalScale(0.841, 0.841, 0.841);
      this.bind(left, main, [-0.185, 0.164, 0.154], 1.412, -1.22, -0.041, 'brace');
      second.setLocalPosition(
        0.123 - 0.087 * bend + 0.029 * wave,
        y - (near ? 0.112 : 0.073) - 0.014 * wave,
        near ? -0.491 + 0.067 * bend : -0.245,
      );
      second.setLocalRotation(quatXYZ(-0.31 - 0.14 * wave, 0.31, -0.321 * wave, tmp));
      this.bind(right, second, [0.068, -0.018, 0.063], 1.618, 1.412, 0.234, 'closed');
    } else if (id === 'plaster' && second) {
      const pull = ease((k - 0.244) / 0.471);
      main.setLocalPosition(-0.046, y + up + 0.013 * cos(t * 4), near ? -0.394 : -0.303);
      main.setLocalRotation(quatXYZ(-0.074, 0.117, 0.143, tmp));
      this.bind(left, main, [-0.051, -0.003, 0.077], 1.57, -1.462, 0.083, 'brace');
      second.setLocalPosition(
        0.016 + 0.117 * pull,
        y + up + 0.032 + 0.036 * pull,
        near ? -0.381 + 0.038 * pull : -0.298,
      );
      second.setLocalRotation(quatXYZ(0.217, -1.371, 0.38 - 0.41 * pull, tmp));
      right.p.copy(second.getLocalPosition()).add(reserve.set(0.069, -0.026, 0.077));
      quatXYZ(1.492, 1.47, 0.113, right.q);
      right.grip = 'closed';
    } else {
      const medicine = id === 'vitamins';
      const sip = medicine ? ease((k - 0.471) / 0.219) * (1 - ease((k - 0.756) / 0.173)) : bend;
      const h = id === 'cocoa' ? 0.166 : id === 'espresso' ? 0.133 : 0.113;
      const tilt = medicine ? 1.366 : 0.649;
      const x = (near ? 0.107 : 0.092) - sip * (near ? 0.048 : 0.08),
        z = (near ? -0.433 : -0.302) + sip * (near ? 0.149 : 0.019);
      main.setLocalPosition(
        x,
        y + (near ? -0.069 - 0.916 * h : -0.177) + sip * (near ? 0.009 : 0.194) + 0.006 * wave,
        z,
      );
      main.setLocalRotation(quatXYZ(0.034 + tilt * sip, -0.072, -0.166 + 0.244 * sip, tmp));
      this.bind(
        right,
        main,
        [medicine ? 0.049 : 0.067, h * 0.402, 0.069],
        1.458,
        1.373,
        0.203,
        'closed',
      );
      if (second) {
        const pull = ease((k - 0.194) / 0.289);
        main.getLocalTransform().transformPoint(left.p.set(0, 0.118 + 0.041 * pull, 0), left.p);
        left.p.lerp(left.p, reserve.set(-0.126, y + up + 0.018, near ? -0.342 : -0.281), pull);
        second.setLocalPosition(left.p);
        second.setLocalRotation(quatXYZ(0.131, -3.3 * pull, 0.48 * pull, tmp));
        this.bind(left, second, [-0.044, -0.016, 0.056], 1.479, -1.39, -0.211, 'brace');
      } else {
        this.bind(left, main, [-0.057, 0.004, 0.068], 1.322, -1.137, -0.171, 'brace');
        left.p.x -= 0.066 * sip;
        left.p.y -= 0.091 * sip;
      }
    }
  }
}
