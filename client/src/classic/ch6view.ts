// Chapter 6 runtime visuals (docs/ch6-contract.md, Look section).
// Renders dynamic Tooth Fairy drops (with real pickup/weapon models + floor rings), waddling Wind-Up Ducks
// (with rotating dorsal wind-up key, lure pulse rings, expiry flash & feather burst), iridescent soap bubbles
// floating ZSTATE.BUBBLE zombies, and Pop/Splash/Wash particle & shock-ring bursts.
import * as pc from 'playcanvas';
import { FieldState, type Decoy, type BubbleView } from '../field-state';
import { WEAPONS, type WeaponDef } from '../../../shared/constants';
import type { LootKind } from '../../../shared/level';
import { app, meshEntity, device, toonMat, makeUnlit, setRot } from './gfx';
import { box, cylinder, sphere, ring, make, merge, toMesh, trs } from '../geo';
import { pickupGeo } from './pickups';
import { worldGun } from './viewmodel';
import type { FX } from './fx';
import type { Zed } from './remotes';

export interface Ch6ViewDeps {
  fx: FX;
  zeds: Map<number, Zed>;
}

interface DropView {
  ent: pc.Entity;
  floatEnt: pc.Entity;
  ringEnt: pc.Entity;
}

interface DuckView {
  ent: pc.Entity;
  keyPivot: pc.Entity;
  pulseT: number;
  tint: Float32Array;
}

const RING_COLORS: Record<string, number> = {
  medkit: 0x63e6be,
  ammo: 0x74c0fc,
  armor: 0xa78bfa,
  firebomb: 0xff7a3a,
  rattle: 0xff7a3a,
  duck: 0xff7a3a,
  plaster: 0xffd43b,
  vitamins: 0xffd43b,
  cocoa: 0xffd43b,
  espresso: 0xffd43b,
};
const dropRingColor = (kind: string): number =>
  RING_COLORS[kind] ?? ((WEAPONS.find((w) => w.id === kind)?.tier ?? 1) >= 2 ? 0xffa53a : 0x74c0fc);
const isWeaponDrop = (kind: string): kind is WeaponDef['id'] => WEAPONS.some((w) => w.id === kind);

export class Ch6View extends FieldState<DropView, DuckView> {
  private readonly dropMeshes = new Map<string, pc.Mesh>();
  private readonly ringMesh: pc.Mesh;
  private readonly ringMats = new Map<number, pc.Material>();
  private readonly duckBodyMesh: pc.Mesh;
  private readonly duckKeyMesh: pc.Mesh;
  private readonly bubbleMesh: pc.Mesh;
  private readonly bubbleShineMesh: pc.Mesh;
  private readonly bubbleMat: pc.Material;
  private readonly bubbleShineMat: pc.Material;
  private readonly shockMesh: pc.Mesh;
  private readonly shockMat: pc.Material;

  constructor(private readonly deps: Ch6ViewDeps) {
    super(deps.zeds);
    app.root.addChild(this.root);
    this.ringMesh = toMesh(device, make(ring(0.42, 0.56, 24)));
    this.shockMesh = toMesh(device, make(ring(0.76, 1, 28), 0xffffff));
    this.shockMat = makeUnlit({ blend: 'normal', alpha: 0.85, cull: 'none' });

    // Procedural Wind-Up Duck world mesh: canary-yellow body+head, orange flat bill+feet, glossy dark eyes.
    const sph = sphere(12, 8),
      cube = box(),
      cyl = cylinder(12);
    this.duckBodyMesh = toMesh(
      device,
      merge([
        make(sph, 0xffd43b, trs(0, 0.16, 0.02, 0, 0, 0, 0.16, 0.13, 0.21)),
        make(sph, 0xffd43b, trs(0, 0.33, -0.11, 0, 0, 0, 0.11, 0.105, 0.11)),
        make(cube, 0xffd43b, trs(0, 0.24, 0.2, -0.5, 0, 0, 0.08, 0.06, 0.09)),
        make(sph, 0xf0b429, trs(-0.145, 0.17, 0.02, 0, 0, 0, 0.035, 0.075, 0.14)),
        make(sph, 0xf0b429, trs(0.145, 0.17, 0.02, 0, 0, 0, 0.035, 0.075, 0.14)),
        // Flat orange bill & webbed orange feet
        make(cube, 0xff7a1a, trs(0, 0.31, -0.235, 0, 0, 0, 0.12, 0.042, 0.11)),
        make(cube, 0xff7a1a, trs(-0.075, 0.02, -0.02, 0, 0, 0, 0.075, 0.026, 0.12)),
        make(cube, 0xff7a1a, trs(0.075, 0.02, -0.02, 0, 0, 0, 0.075, 0.026, 0.12)),
        // Eyes
        make(sph, 0x1a1226, trs(-0.072, 0.36, -0.185, 0, 0, 0, 0.024)),
        make(sph, 0x1a1226, trs(0.072, 0.36, -0.185, 0, 0, 0, 0.024)),
      ]),
    );
    // Brass T-shaped wind-up key spinning about its dorsal stem.
    this.duckKeyMesh = toMesh(
      device,
      merge([
        make(cyl, 0xf0b429, trs(0, 0.06, 0, 0, 0, 0, 0.022, 0.14, 0.022)),
        make(cyl, 0xf0b429, trs(0, 0.135, 0, 0, 0, Math.PI / 2, 0.024, 0.17, 0.024)),
        make(cyl, 0xffe066, trs(-0.075, 0.135, 0, Math.PI / 2, 0, 0, 0.034, 0.028, 0.034)),
        make(cyl, 0xffe066, trs(0.075, 0.135, 0, Math.PI / 2, 0, 0, 0.034, 0.028, 0.034)),
      ]),
    );

    // Iridescent soap bubble orb + crisp cartoon specular crescent patch.
    this.bubbleMesh = toMesh(device, make(sphere(18, 12), 0xbfe9ff));
    this.bubbleShineMesh = toMesh(
      device,
      merge([
        make(sphere(8, 6), 0xffffff, trs(-0.34, 0.42, -0.58, 0.3, -0.4, 0, 0.22, 0.11, 0.06)),
        make(sphere(6, 5), 0xffffff, trs(-0.48, 0.22, -0.62, 0.2, -0.4, 0, 0.09, 0.08, 0.04)),
      ]),
    );
    this.bubbleMat = makeUnlit({ color: 0xbfe9ff, alpha: 0.34, blend: 'normal', fog: true });
    this.bubbleShineMat = makeUnlit({ color: 0xffffff, alpha: 0.78, blend: 'normal', fog: true });

    this.root.once('destroy', () => {
      this.shockMesh.destroy();
      this.shockMat.destroy();
      for (const m of this.dropMeshes.values()) m.destroy();
      this.dropMeshes.clear();
      this.ringMesh.destroy();
      for (const material of this.ringMats.values()) material.destroy();
      this.duckBodyMesh.destroy();
      this.duckKeyMesh.destroy();
      this.bubbleMesh.destroy();
      this.bubbleShineMesh.destroy();
      this.bubbleMat.destroy();
      this.bubbleShineMat.destroy();
    });
  }

  private dropMesh(kind: string): pc.Mesh {
    let m = this.dropMeshes.get(kind);
    if (!m) {
      m = toMesh(device, pickupGeo(kind));
      this.dropMeshes.set(kind, m);
    }
    return m;
  }

  private ringMat(color: number): pc.Material {
    let m = this.ringMats.get(color);
    if (!m) {
      m = makeUnlit({ color, alpha: 0.85, blend: 'normal' });
      this.ringMats.set(color, m);
    }
    return m;
  }

  protected buildRing() {
    return meshEntity(this.shockMesh, this.shockMat);
  }
  protected buildDrop(id: number, kind: LootKind, x: number, y: number, z: number): DropView {
    const group = new pc.Entity(`drop-${id}`);
    group.setPosition(x, y, z);
    const floatEnt = isWeaponDrop(kind)
      ? (() => {
          const w = worldGun(kind);
          w.setLocalScale(1.35, 1.35, 1.35);
          return w;
        })()
      : meshEntity(this.dropMesh(kind), toonMat);
    floatEnt.setLocalPosition(0, 0.65, 0);
    const ringEnt = meshEntity(this.ringMesh, this.ringMat(dropRingColor(kind)));
    ringEnt.setLocalPosition(0, 0.04, 0);
    group.addChild(floatEnt);
    group.addChild(ringEnt);
    return { ent: group, floatEnt, ringEnt };
  }

  protected buildDuck(x: number, y: number, z: number, yaw: number): DuckView {
    const ent = meshEntity(this.duckBodyMesh, toonMat);
    const keyPivot = meshEntity(this.duckKeyMesh, toonMat);
    keyPivot.setLocalPosition(0, 0.24, 0.08);
    ent.addChild(keyPivot);
    const tint = new Float32Array([1, 1, 1]);
    ent.render!.meshInstances[0].setParameter('uTint', tint);
    keyPivot.render!.meshInstances[0].setParameter('uTint', tint);
    ent.setPosition(x, y, z);
    setRot(ent, 0, yaw, 0);
    return { ent, keyPivot, tint, pulseT: 0.2 };
  }
  protected endDuck(d: Decoy) {
    // Playful duck burst: yellow feathers + comic stars + golden lure pop ring.
    const pos = { x: d.x, y: d.y + 0.35, z: d.z };
    this.deps.fx.featherPuff(pos, 14, 4.5, 2.2);
    this.deps.fx.burst(pos, 0xffd43b, 14, 6.5, 0.22, true, 0.45, 2);
    this.deps.fx.poof(pos, 0xfff3b0, 9, 0.45);
    this.pulse(d.x, d.y + 0.08, d.z, 0.3, 3.2, 0.45, 0xffd43b);
  }

  pop(x: number, y: number, z: number): void {
    const pos = { x, y: y + 0.9, z };
    this.deps.fx.burst(pos, 0xffffff, 1, 0, 0.9, true, 0.14, 0);
    this.deps.fx.burst(pos, 0xff5a5a, 14, 7, 0.18);
    this.deps.fx.burst(pos, 0xfff3b0, 10, 6.5, 0.16, true, 0.4, 2);
    this.deps.fx.poof(pos, 0xffd6e3, 6, 0.4);
    this.pulse(x, y + 0.1, z, 0.3, 2.4, 0.35, 0xff5a5a);
  }

  splash(x: number, y: number, z: number): void {
    const pos = { x, y: y + 0.3, z };
    this.deps.fx.burst(pos, 0x4fd4f0, 18, 7.5, 0.2, false, 0.55, 10);
    this.deps.fx.burst(pos, 0xf4fbff, 10, 6, 0.16, true, 0.4, 3);
    this.deps.fx.poof(pos, 0xbfe9ff, 6, 0.45);
    this.pulse(x, y + 0.08, z, 0.35, 2.6, 0.4, 0x4fd4f0);
  }

  wash(kind: number, id: number): void {
    const pos =
      kind === 0 ? this.deps.fx.hazards.removePuddle(id) : this.deps.fx.hazards.removeFire(id);
    if (!pos) return;
    const p = { x: pos.x, y: pos.y + 0.2, z: pos.z };
    this.deps.fx.poof(p, 0xf4fbff, 9, 0.5, 0.4);
    this.deps.fx.burst(p, 0x9bf6ff, 10, 4.5, 0.12, false, 0.38, 6);
    this.pulse(pos.x, pos.y + 0.08, pos.z, 0.3, 1.8, 0.35, 0x9bf6ff);
  }

  protected override animateDrops() {
    for (const d of this.drops.values()) {
      d.floatEnt.setLocalPosition(0, 0.65 + Math.sin(this.t * 3 + d.id) * 0.08, 0);
      d.floatEnt.setLocalEulerAngles(0, (this.t * 70 + d.id * 25) % 360, 0);
    }
  }
  protected animateDuck(d: Decoy & DuckView, dt: number, hurry: boolean) {
    const waddleRad = Math.sin(d.age * 16) * ((14 * Math.PI) / 180),
      hop = Math.abs(Math.sin(d.age * 16)) * 0.04;
    d.ent.setPosition(d.x, d.y + hop, d.z);
    setRot(d.ent, 0, d.yaw, waddleRad);
    d.keyPivot.setLocalEulerAngles(0, (d.age * (hurry ? -720 : -360)) % 360, 0);
    if (hurry) {
      const f = Math.sin(this.t * 28) > 0 ? 1 : 0;
      d.tint[0] = 1 + f * 0.4;
      d.tint[1] = 1 - f * 0.45;
      d.tint[2] = 1 - f * 0.55;
    }
    if ((d.pulseT -= dt) <= 0) {
      d.pulseT = hurry ? 0.24 : 0.48;
      this.pulse(d.x, d.y + 0.06, d.z, 0.2, 1.8, 0.42, hurry ? 0xff7a1a : 0xffd43b);
    }
  }
  protected buildBubble() {
    const ent = meshEntity(this.bubbleMesh, this.bubbleMat);
    ent.addChild(meshEntity(this.bubbleShineMesh, this.bubbleShineMat));
    return ent;
  }
  protected endBubble(b: BubbleView) {
    const pos = { x: b.x, y: b.y, z: b.z };
    this.deps.fx.burst(pos, 0x9bf6ff, 12, 5.5, 0.12, false, 0.35, 8);
    this.deps.fx.burst(pos, 0xffffff, 4, 4, 0.14, true, 0.25, 1);
    this.pulse(b.x, b.y - 0.3, b.z, 0.3, 1.5, 0.28, 0x9bf6ff);
  }
}
