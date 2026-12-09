// Chapter 6 runtime visuals (docs/ch6-contract.md & docs/ch6-look-spec.md).
// Renders dynamic Tooth Fairy drops (with real pickup/weapon models + floor rings), waddling Wind-Up Ducks
// (with rotating dorsal wind-up key, lure pulse rings, expiry flash & feather burst), iridescent soap bubbles
// floating ZSTATE.BUBBLE zombies, and Pop/Splash/Wash particle & shock-ring bursts.
import * as pc from 'playcanvas';
import { DUCK, WEAPONS, ZSTATE, ZTYPES, type WeaponDef } from '../../shared/constants';
import type { LootKind } from '../../shared/level';
import { app, meshEntity, device, toonMat, makeUnlit, setRot, rgb } from './gfx';
import { box, cylinder, sphere, ring, make, merge, toMesh, trs } from './geo';
import { pickupGeo } from './pickups';
import { worldGun } from './viewmodel';
import type { FX } from './fx';
import type { Zed } from './remotes';

export interface Ch6ViewDeps {
  fx: FX;
  zeds: Map<number, Zed>;
}

interface DropView {
  id: number;
  kind: LootKind;
  x: number;
  y: number;
  z: number;
  ent: pc.Entity;
  floatEnt: pc.Entity;
  ringEnt: pc.Entity;
}

interface DuckView {
  id: number;
  ent: pc.Entity;
  keyPivot: pc.Entity;
  x: number;
  y: number;
  z: number;
  yaw: number;
  tx: number;
  ty: number;
  tz: number;
  try: number;
  age: number;
  pulseT: number;
  tint: Float32Array;
}

interface BubbleView {
  ent: pc.Entity;
  x: number;
  y: number;
  z: number;
  scale: number;
}

interface ShockRing {
  ent: pc.Entity;
  t: number;
  dur: number;
  r0: number;
  r1: number;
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

export class Ch6View {
  private readonly root = new pc.Entity('ch6view');
  private readonly drops = new Map<number, DropView>();
  private readonly takenKinds = new Map<number, LootKind>();
  private readonly duckEnts = new Map<number, DuckView>();
  private readonly bubbleEnts = new Map<number, BubbleView>();
  private readonly rings: ShockRing[] = [];
  private readonly spareRings: pc.Entity[] = [];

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
  private t = 0;

  constructor(private readonly deps: Ch6ViewDeps) {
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

  private pulse(
    x: number,
    y: number,
    z: number,
    r0: number,
    r1: number,
    dur: number,
    color: number,
  ): void {
    if (this.rings.length >= 24) return;
    const ent =
      this.spareRings.pop() ??
      (() => {
        const e = meshEntity(this.shockMesh, this.shockMat);
        this.root.addChild(e);
        return e;
      })();
    ent.enabled = true;
    ent.setPosition(x, y, z);
    ent.setLocalScale(r0, 1, r0);
    const mi = ent.render!.meshInstances[0];
    mi.setParameter('uTint', rgb(color));
    mi.setParameter('uAlpha', 0.85);
    this.rings.push({ ent, t: 0, dur, r0, r1 });
  }

  drop(id: number, kind: LootKind, x: number, y: number, z: number): void {
    this.take(id);
    this.takenKinds.delete(id);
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
    this.root.addChild(group);
    this.drops.set(id, { id, kind, x, y, z, ent: group, floatEnt, ringEnt });
  }

  take(id: number): void {
    const d = this.drops.get(id);
    if (!d) return;
    this.takenKinds.set(id, d.kind);
    d.ent.destroy();
    this.drops.delete(id);
  }

  pickedKind(id: number): LootKind | undefined {
    return this.drops.get(id)?.kind ?? this.takenKinds.get(id);
  }

  getDrops(): ReadonlyMap<number, { id: number; kind: LootKind; x: number; y: number; z: number }> {
    return this.drops;
  }

  ducks(dk: number[] | undefined): void {
    const seen = new Set<number>();
    if (dk) {
      for (let i = 0; i + 4 < dk.length; i += 5) {
        const id = dk[i],
          x = dk[i + 1],
          z = dk[i + 2],
          y = dk[i + 3],
          yaw = dk[i + 4];
        seen.add(id);
        let d = this.duckEnts.get(id);
        if (!d) {
          const ent = meshEntity(this.duckBodyMesh, toonMat);
          const keyPivot = meshEntity(this.duckKeyMesh, toonMat);
          keyPivot.setLocalPosition(0, 0.24, 0.08);
          ent.addChild(keyPivot);
          const tint = new Float32Array([1, 1, 1]);
          ent.render!.meshInstances[0].setParameter('uTint', tint);
          keyPivot.render!.meshInstances[0].setParameter('uTint', tint);
          ent.setPosition(x, y, z);
          setRot(ent, 0, yaw, 0);
          this.root.addChild(ent);
          d = {
            id,
            ent,
            keyPivot,
            x,
            y,
            z,
            yaw,
            tx: x,
            ty: y,
            tz: z,
            try: yaw,
            age: 0,
            pulseT: 0.2,
            tint,
          };
          this.duckEnts.set(id, d);
        }
        d.tx = x;
        d.ty = y;
        d.tz = z;
        d.try = yaw;
      }
    }
    for (const [id, d] of this.duckEnts) {
      if (!seen.has(id)) {
        // Playful duck burst: yellow feathers + comic stars + golden lure pop ring.
        const pos = { x: d.x, y: d.y + 0.35, z: d.z };
        this.deps.fx.featherPuff(pos, 14, 4.5, 2.2);
        this.deps.fx.burst(pos, 0xffd43b, 14, 6.5, 0.22, true, 0.45, 2);
        this.deps.fx.poof(pos, 0xfff3b0, 9, 0.45);
        this.pulse(d.x, d.y + 0.08, d.z, 0.3, 3.2, 0.45, 0xffd43b);
        d.ent.destroy();
        this.duckEnts.delete(id);
      }
    }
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
    const pos = kind === 0 ? this.deps.fx.removePuddle(id) : this.deps.fx.removeFire(id);
    if (!pos) return;
    const p = { x: pos.x, y: pos.y + 0.2, z: pos.z };
    this.deps.fx.poof(p, 0xf4fbff, 9, 0.5, 0.4);
    this.deps.fx.burst(p, 0x9bf6ff, 10, 4.5, 0.12, false, 0.38, 6);
    this.pulse(pos.x, pos.y + 0.08, pos.z, 0.3, 1.8, 0.35, 0x9bf6ff);
  }

  clear(): void {
    for (const d of this.drops.values()) d.ent.destroy();
    this.drops.clear();
    this.takenKinds.clear();
    for (const d of this.duckEnts.values()) d.ent.destroy();
    this.duckEnts.clear();
    for (const b of this.bubbleEnts.values()) b.ent.destroy();
    this.bubbleEnts.clear();
    for (const r of this.rings) {
      r.ent.enabled = false;
      this.spareRings.push(r.ent);
    }
    this.rings.length = 0;
  }

  update(dt: number): void {
    this.t += dt;
    for (const d of this.drops.values()) {
      d.floatEnt.setLocalPosition(0, 0.65 + Math.sin(this.t * 3 + d.id) * 0.08, 0);
      d.floatEnt.setLocalEulerAngles(0, (this.t * 70 + d.id * 25) % 360, 0);
    }
    const k = Math.min(1, dt * 14);
    for (const d of this.duckEnts.values()) {
      d.age += dt;
      d.x += (d.tx - d.x) * k;
      d.y += (d.ty - d.y) * k;
      d.z += (d.tz - d.z) * k;
      const dy = Math.atan2(Math.sin(d.try - d.yaw), Math.cos(d.try - d.yaw));
      d.yaw += dy * k;
      const waddleRad = Math.sin(d.age * 16) * ((14 * Math.PI) / 180),
        hop = Math.abs(Math.sin(d.age * 16)) * 0.04;
      d.ent.setPosition(d.x, d.y + hop, d.z);
      setRot(d.ent, 0, d.yaw, waddleRad);
      const hurry = d.age > DUCK.time - 1.5;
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
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.t += dt;
      if (r.t >= r.dur) {
        r.ent.enabled = false;
        this.spareRings.push(r.ent);
        this.rings.splice(i, 1);
        continue;
      }
      const p = r.t / r.dur,
        s = r.r0 + (r.r1 - r.r0) * (1 - (1 - p) * (1 - p));
      r.ent.setLocalScale(s, 1, s);
      r.ent.render!.meshInstances[0].setParameter('uAlpha', (1 - p) * 0.8);
    }
    const seen = new Set<number>();
    for (const z of this.deps.zeds.values()) {
      if (z.st !== ZSTATE.BUBBLE) continue;
      seen.add(z.id);
      const scale = Math.max(0.75, ZTYPES[z.type].scale * 0.78);
      let b = this.bubbleEnts.get(z.id);
      if (!b) {
        const ent = meshEntity(this.bubbleMesh, this.bubbleMat);
        ent.addChild(meshEntity(this.bubbleShineMesh, this.bubbleShineMat));
        this.root.addChild(ent);
        b = {
          ent,
          x: z.x,
          y: z.chibi.group.getPosition().y + 0.72 * ZTYPES[z.type].scale,
          z: z.z,
          scale,
        };
        this.bubbleEnts.set(z.id, b);
      }
      const gy = z.chibi.group.getPosition().y,
        sq = 1 + Math.sin(this.t * 6 + z.id) * 0.04;
      b.x = z.x;
      b.y = gy + 0.72 * ZTYPES[z.type].scale;
      b.z = z.z;
      b.ent.setPosition(b.x, b.y, b.z);
      b.ent.setLocalScale(b.scale * sq, b.scale / sq, b.scale * sq);
    }
    for (const [id, b] of this.bubbleEnts) {
      if (!seen.has(id)) {
        const pos = { x: b.x, y: b.y, z: b.z };
        this.deps.fx.burst(pos, 0x9bf6ff, 12, 5.5, 0.12, false, 0.35, 8);
        this.deps.fx.burst(pos, 0xffffff, 4, 4, 0.14, true, 0.25, 1);
        this.pulse(b.x, b.y - 0.3, b.z, 0.3, 1.5, 0.28, 0x9bf6ff);
        b.ent.destroy();
        this.bubbleEnts.delete(id);
      }
    }
  }
}
