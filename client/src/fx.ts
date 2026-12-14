// Shared effects in the gameplay client and the level inspector. The server
// owns the life and footprint of hazards. World marks, vapour and debris are
// cosmetic, including camera-dependent sorting and near-field attenuation.
import { type WeaponId } from '../../shared/constants';
import { A, AIR_LIMIT, type Suspension, type Point } from './realism/suspension';
import { makeAerosol } from './realism/aerosol';
import { makePaperDraw } from './realism/paper-draw';
import { cargoBurst } from './realism/draught';
import type { Door } from '../../shared/level';
import { Tracks } from './realism/tracks';
import { Impacts } from './realism/impacts';
import { worldGun } from './realism/gear';
import { Forge, M } from './realism/forge';
import * as pc from 'playcanvas';
import { box, ring, make, toMesh, trs } from './geo';
import { setHeat, app, device, DRAW, drawAs, meshEntity, makeUnlit, toonMat } from './gfx';

import { Hazards, type Glob, type Puddle, type Flame, type Rattle } from './hazards';
export type P3 = Point;
const TRACER_MESH = toMesh(device, make(box(), undefined, trs(0, 0, -0.5)));
// Plaited cord under tension, with a small colour band on each repeat.
function ropeMesh() {
  const f = new Forge();
  for (let i = 0; i < 4; i++) {
    const path: [number, number, number][] = [];
    for (let k = 0; k <= 27; k++) {
      const t = k / 27,
        a = i * Math.PI * 0.5 + t * 3 * Math.PI;
      path.push([0.232 * Math.sin(a), 0.232 * Math.cos(a), -t]);
    }
    f.tube([i === 0 ? 0xd2c4a4 : i === 2 ? 0x852b22 : 0x5c1917, M.weave], path, 0.187, 6);
  }
  return toMesh(device, f.g);
}
const ROPE = ropeMesh();
const _p: P3 = { x: 0, y: 0, z: 0 };
export const GOO = 0xaac759,
  GOO_DARK = 0x5c722f;
const puddleMat = makeUnlit({ alpha: 0.82, blend: 'normal' });
// Throw preview: pale dashes and a ring where it lands.
const arcMat = drawAs(DRAW.SPARK, makeUnlit({ color: 0xfff1a8, fog: false }));
const ARC_RING = toMesh(device, make(ring(0.78, 1, 28), 0xffd43b));

export class FX extends Impacts {
  releaseLoad(door: Door) {
    cargoBurst(this, door);
  }
  readonly tracks = new Tracks(this.air);
  private uploadPaper =
    new URLSearchParams(location.search).get('papers') === '0' ? null : makePaperDraw();
  private aerosol = makeAerosol(AIR_LIMIT);
  private shells: pc.Entity[] = [];

  /** Snatcher scarves drawn this frame (see `rope`); `ropeN` of them are in use. */
  private ropes: pc.Entity[] = [];
  private ropeN = 0;
  /** Throw preview drawn this frame (see `aimArc`): dash entities in use, and the landing ring. */
  private dashes: pc.Entity[] = [];
  private dashN = 0;
  private arcRing: pc.Entity | null = null;
  private arcOn = false;
  /**
   * Floor height at or below height y at (x, z) (set by main.ts), so particles bounce on the storey they
   * were spawned over. Unset: the ground (y = 0).
   */
  set groundAt(fn: Suspension['groundAt']) {
    this.air.groundAt = fn;
  }
  get groundAt() {
    return this.air.groundAt;
  }

  readonly hazards = new Hazards(this);

  clearGoo(): void {
    this.hazards.clear();
    this.clear();
    this.tracks.reset();
  }
  gooSplash(x: number, y: number, z: number) {
    _p.x = x;
    _p.y = y;
    _p.z = z;
    this.burst(_p, GOO, 14, 5, 0.13);
  }

  openFlame({ x, y, z, r }: Flame, start: boolean) {
    if (!start) return;
    this.air.ignite({ x, y: y + 0.23, z }, 0.86, true);
    this.paper.wake(x, y, z, Math.min(4, r + 1), 2.12);
  }

  drawFlame(f: Flame, k: number, dt: number) {
    this.air.burn(f, f.id, f.age, k, f.r, dt);
  }
  drawGlob(g: Glob, x: number, y: number, z: number, dt: number) {
    this.air.glob(x, y, z, g.t, dt);
  }
  drawPuddle(p: Puddle, k: number, dt: number) {
    this.air.spill(p, p.id, p.age, k, p.r, dt);
  }
  shake(r: Rattle) {
    this.air.puff(A.GLOW, r.x, r.y + 0.24, r.z, 0.45, 0xff6721, 0.91, 0.136).hot(1.43);
    this.air.light.add(r, 1.2, 1.9, 0.36, 0xff551e, 0.148, 0.19);
    this.air.fan(r.x, r.y + 0.21, r.z, 0, 1, 0, 0xffbb73, 3, 2.47, r.y);
  }
  /** Draw a Snatcher's scarf from `a` to `b` for this frame only (call every frame while it holds someone). */
  rope(a: P3, b: P3): void {
    const segs = 9;
    for (let i = 0; i < segs; i++) {
      let e = this.ropes[this.ropeN];
      if (!e) {
        e = meshEntity(ROPE, toonMat);
        app.root.addChild(e);
        this.ropes.push(e);
      }
      this.ropeN++;
      // Tension leaves a little sag between endpoints.
      const k0 = i / segs,
        k1 = (i + 1) / segs,
        sag = (k: number) => -Math.sin(k * Math.PI) * 0.25;
      const x0 = a.x + (b.x - a.x) * k0,
        y0 = a.y + (b.y - a.y) * k0 + sag(k0),
        z0 = a.z + (b.z - a.z) * k0;
      const x1 = a.x + (b.x - a.x) * k1,
        y1 = a.y + (b.y - a.y) * k1 + sag(k1),
        z1 = a.z + (b.z - a.z) * k1;
      const len = Math.hypot(x1 - x0, y1 - y0, z1 - z0);
      e.enabled = len > 0.02;
      if (!e.enabled) continue;
      e.setPosition(x0, y0, z0);
      e.lookAt(x1, y1, z1);
      e.setLocalScale(0.097, 0.097, len + 0.006);
    }
  }

  /** Draw a throw's path for this frame only: `pts` is x, y, z triples along it; the last one is where it lands. */
  aimArc(pts: number[]): void {
    const n = pts.length / 3;
    if (n < 2) return;
    // Every other step is a dash.
    for (let i = 0; i + 1 < n; i += 2) {
      let e = this.dashes[this.dashN];
      if (!e) {
        e = meshEntity(TRACER_MESH, arcMat);
        app.root.addChild(e);
        this.dashes.push(e);
      }
      this.dashN++;
      const a = i * 3,
        b = a + 3,
        len = Math.hypot(pts[b] - pts[a], pts[b + 1] - pts[a + 1], pts[b + 2] - pts[a + 2]);
      e.enabled = len > 0.02;
      if (!e.enabled) continue;
      e.setPosition(pts[a], pts[a + 1], pts[a + 2]);
      e.lookAt(pts[b], pts[b + 1], pts[b + 2]);
      e.setLocalScale(0.035, 0.035, len);
    }
    if (!this.arcRing) {
      this.arcRing = meshEntity(ARC_RING, puddleMat);
      app.root.addChild(this.arcRing);
    }
    const l = (n - 1) * 3;
    this.arcRing.enabled = true;
    this.arcOn = true;
    this.arcRing.setPosition(pts[l], Math.max(0.05, pts[l + 1] - 0.02), pts[l + 2]);
    this.arcRing.setLocalScale(0.55, 1, 0.55);
  }

  private endFrame() {
    // Scarves not redrawn this frame disappear.
    for (let i = this.ropeN; i < this.ropes.length; i++) this.ropes[i].enabled = false;
    this.ropeN = 0;
    for (let i = this.dashN; i < this.dashes.length; i++) this.dashes[i].enabled = false;
    this.dashN = 0;
    if (this.arcRing && !this.arcOn) this.arcRing.enabled = false;
    this.arcOn = false;
  }

  puff(...args: Parameters<Impacts['plumeParticle']>) {
    this.plumeParticle(...args);
  }
  featherPuff(...args: Parameters<Impacts['feathers']>) {
    this.feathers(...args);
  }

  /** A line `len` m long and `width` wide flying at (vx, vy, vz), laid along its motion: airflow, speed lines. It thins away over `life` s. */
  streak(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    color: number,
    len: number,
    width: number,
    life: number,
  ): void {
    this.air
      .puff(A.STREAK, x, y, z, width, color, 0.634, life)
      .motion(vx, vy, vz)
      .hot(1, (len * 0.5) / Math.max(0.001, Math.hypot(vx, vy, vz)));
  }
  poof(pos: P3, color: number, n = 7, size = 0.32, dy = 0): void {
    this.air.plume(pos, color, n, size, dy);
  }

  tracer(from: P3, to: P3, width = 0.03, color = 0xffd6a2) {
    this.trace(from, to, width, color);
  }
  bubbleShot(from: P3, to: P3) {
    this.jet(from, to, true);
  }
  waterJet(from: P3, to: P3) {
    this.jet(from, to, false);
  }

  /** The carried prop and its airborne counterpart share the same meshes. */
  shell(id: WeaponId = 'rattle'): pc.Entity {
    const kind = id === 'firebomb' || id === 'duck' ? id : 'rattle';
    let e = this.shells.find((q) => !q.enabled && q.name === 'prop-' + kind);
    if (!e) {
      e = worldGun(kind);
      app.root.addChild(e);
      this.shells.push(e);
    }
    e.enabled = true;
    return e;
  }
  dropShell(e: pc.Entity) {
    e.enabled = false;
  }
  trail(pos: P3) {
    this.air
      .puff(A.SMOKE, pos.x, pos.y, pos.z, 0.08, 0xc4c1b8, 0.326, 0.429)
      .motion(0.11, 0.31, 0.032, -0.54, 1.37)
      .swell(1.312, 0.81);
  }
  override blast(pos: P3, power = 1) {
    super.blast(pos, power < 1 ? 0.5 : 1);
  }

  update(dt: number, camRot: pc.Quat, eye: P3): void {
    this.tracks.update(dt);
    if (this.uploadPaper) {
      this.paper.update(eye, dt);
      this.uploadPaper(this.paper, eye);
    }
    this.hazards.update(dt);
    this.endFrame();
    this.aerosol.upload(this.air.frame(dt, eye, this.aerosol.data));
    const l = this.air.light;
    setHeat(l.count, l.heat, l.emission);
    this.down.update(dt, camRot);
    this.debris.update(dt, camRot);
    this.newFrame(dt);
  }
}
