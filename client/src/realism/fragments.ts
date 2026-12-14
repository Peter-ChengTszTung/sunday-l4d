// Asymmetric rock, wood and glass chips. One hardware instance per piece.
// The path uses a short-lived visual bounce and never enters the simulation.
import * as pc from 'playcanvas';
import { toMesh } from '../geo';
import {
  app,
  device,
  INST_FLOATS,
  INST_FORMAT,
  meshEntity,
  toonInstMat,
  unlitInstMat,
} from '../gfx';
import { Forge, M, type V } from './forge';
import { seedStream } from './grain';
import type { Point } from './suspension';

const { min, max, sin, cos, PI } = Math;
function flake() {
  const f = new Forge();
  const ring: V[] = [
    [-0.78, 0.14, -0.64],
    [-0.37, 0.26, -1.01],
    [0.42, 0.18, -0.69],
    [0.85, -0.15, 0.31],
    [0.36, -0.02, 0.61],
    [-0.73, 0.24, 0.84],
  ];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i],
      b = ring[(i + 1) % ring.length];
    f.face([i % 2 ? 0xd5d4d1 : 0xffffff, M.stone], [a, b, [0.13, 0.52, 0.169]], [0, 1, 0]);
    f.face([0x938f86, M.stone], [a, b, [-0.14, -0.34, 0.17]], [0, -1, 0]);
  }
  return f.g;
}
function down() {
  const f = new Forge();
  // Serrated outer vane, folded about the pale rachis.
  for (let i = 0; i < 11; i++)
    for (const side of [-1, 1]) {
      const at = (t: number, r: number): V => [
        t * t * 0.13 + side * r,
        t * 1.82 - 0.95,
        0.12 * t * t - 0.27 * r,
      ];
      const t = i / 11,
        r = Math.sin(PI * (0.11 + 0.86 * t)) * 0.236 * (0.94 + 0.065 * cos(i * 21));
      f.face(i % 3 ? 0xf1eadb : 0xbdb4a7, [
        at(t - 0.075, 0),
        at(t + 0.07, r),
        at(t + 0.156, r * 0.9),
        at(t + 0.015, 0),
      ]);
    }
  return f.g;
}
const MAX = 206;
class Flake {
  pos = new pc.Vec3();
  velocity = new pc.Vec3();
  size = new pc.Vec3();
  shade = 0xffffff;
  angle = 0;
  spin = 0;
  life = 0;
  floor = 0;
}
export class Fragments {
  private pieces = Array.from({ length: MAX }, () => new Flake());
  private next = 0;
  private random = seedStream(447532);
  private out = new Float32Array(MAX * INST_FLOATS);
  private vb = new pc.VertexBuffer(device, INST_FORMAT, MAX, { usage: pc.BUFFER_DYNAMIC });
  private mi: pc.MeshInstance;
  private rot = new pc.Quat();
  private roll = new pc.Quat();
  private scale = new pc.Vec3();
  private matrix = new pc.Mat4();
  count = 0;
  constructor(private feather = false) {
    const e = meshEntity(
      toMesh(device, feather ? down() : flake(), false),
      feather ? unlitInstMat : toonInstMat,
      undefined,
      feather ? 'down' : 'fragments',
    );
    this.mi = e.render!.meshInstances[0];
    this.mi.setInstancing(this.vb);
    this.mi.instancingCount = 0;
    e.once('destroy', () => this.vb.destroy());
    app.root.addChild(e);
  }
  clear() {
    for (const p of this.pieces) p.life = 0;
    this.count = 0;
    this.mi.instancingCount = 0;
  }
  emit(
    at: Point,
    floor: number,
    vx: number,
    vy: number,
    vz: number,
    r: number,
    c: number,
    life: number,
    stretch = 1,
    depth = 1,
  ) {
    const p = this.pieces[this.next],
      rnd = this.random;
    this.next = (this.next + 1) % MAX;
    p.pos.set(at.x, at.y, at.z);
    p.velocity.set(vx, vy, vz);
    p.size.set(r * (0.52 + 0.55 * rnd()), r * depth, r * stretch);
    p.floor = floor + r * 0.34 + 0.007;
    p.angle = rnd() * 360;
    p.spin = (rnd() - 0.5) * (this.feather ? 457 : 1730);
    p.life = life;
    p.shade = c;
  }
  update(dt: number, cam: pc.Quat) {
    let n = 0;
    const out = this.out;
    for (const p of this.pieces) {
      if (p.life <= 0 || (p.life -= dt) <= 0) continue;
      const v = p.velocity,
        w = p.pos;
      v.y -= dt * (this.feather ? 2.2 : 11);
      if (this.feather) {
        const drag = max(0, 1 - dt * 2.4);
        v.x *= drag;
        v.z *= drag;
        v.y = max(-0.68, v.y);
        w.x += sin(p.life * 3 + p.angle * 0.012) * dt * 0.57;
        w.z += cos(p.life * 4 + p.angle * 0.018) * dt * 0.49;
      }
      w.x += v.x * dt;
      w.y += v.y * dt;
      w.z += v.z * dt;
      if (w.y < p.floor) {
        w.y = p.floor;
        v.y *= -0.28;
        v.x *= 0.715;
        v.z *= 0.715;
        p.spin *= 0.54;
        if (v.y < 0.23) v.set(0, 0, 0);
      }
      p.angle += p.spin * dt;
      if (this.feather) {
        this.roll.setFromAxisAngle(pc.Vec3.BACK, p.angle);
        this.rot.copy(cam).mul(this.roll);
      } else this.rot.setFromEulerAngles(p.angle * 0.891, p.angle, p.angle * 1.37);
      const s = min(1, p.life * 4.37);
      this.scale.copy(p.size).mulScalar(s);
      this.matrix.setTRS(w, this.rot, this.scale);
      const o = n++ * INST_FLOATS;
      out.set(this.matrix.data, o);
      out[o + 16] = (p.shade >> 16) / 255;
      out[o + 17] = ((p.shade >> 8) & 255) / 255;
      out[o + 18] = (p.shade & 255) / 255;
      out[o + 19] = 1;
    }
    if (n) this.vb.setData(out);
    this.mi.instancingCount = this.count = n;
  }
}
