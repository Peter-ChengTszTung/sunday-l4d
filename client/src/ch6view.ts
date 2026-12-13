// Chapter 6 runtime visuals (docs/ch6-contract.md, Look section).
// Renders dynamic Tooth Fairy drops (the same field caches as on the map), waddling Wind-Up Ducks
// (with rotating dorsal wind-up key, lure pulse rings, expiry flash & feather burst), iridescent soap bubbles
// floating ZSTATE.BUBBLE zombies, and Pop/Splash/Wash particle & shock-ring bursts.
import * as pc from 'playcanvas';
import { DUCK, ZSTATE, ZTYPES } from '../../shared/constants';
import type { LootKind } from '../../shared/level';
import { app, meshEntity, device, toonMat, makeUnlit, setRot, rgb } from './gfx';
import { toMesh } from './geo';
import { Forge, tau } from './realism/forge';
import { comfort } from './realism/comfort';
import { steps } from './realism/escapement';
import { runningDecoy } from './realism/clockwork';
import { bubble } from './realism/film';
import { supplies } from './realism/supplies';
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
}

interface DuckView {
  id: number;
  ent: pc.Entity;
  body: pc.Entity;
  feet: pc.Entity[];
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
  lastTick: number;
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

function ringProfile(radii: number[], opacity: number[], length = 1) {
  const f = new Forge();
  f.surface(
    (u, v, i, j) => [0xffffff, opacity[j]],
    64,
    radii.length - 1,
    (u, v, i, j) => [radii[j] * Math.sin(u * tau), 0, radii[j] * Math.cos(u * tau) * length],
    { loop: true },
  );
  return toMesh(device, f.g);
}

function mechanism() {
  const art = runningDecoy();
  const shell = toMesh(device, art.shell),
    key = toMesh(device, art.key);
  const shoes = art.feet.map((g) => toMesh(device, g));
  const shade = ringProfile([0.001, 0.09, 0.176, 0.241, 0.285], [213, 159, 73, 24, 0], 1.43);
  const contactMat = makeUnlit({
    color: 0x0a0806,
    vertexAlpha: true,
    blend: 'normal',
    alpha: 0.656,
  });
  return () => {
    const ent = new pc.Entity('Wind-up duck'),
      body = meshEntity(shell, toonMat);
    ent.addChild(body);
    const keyPivot = meshEntity(key, toonMat);
    keyPivot.setLocalPosition(...art.spindle);
    body.addChild(keyPivot);
    const feet = shoes.map((mesh, i) => {
      const foot = meshEntity(mesh, toonMat);
      foot.setLocalPosition(...art.pivots[i]);
      ent.addChild(foot);
      return foot;
    });
    const shadeEnt = meshEntity(shade, contactMat);
    ent.addChild(shadeEnt);
    shadeEnt.setLocalPosition(0, 0.014, 0);
    const tint = new Float32Array([1, 1, 1]);
    for (const e of [body, keyPivot, ...feet])
      e.render!.meshInstances[0].setParameter('uTint', tint);
    return { ent, body, keyPivot, feet, tint };
  };
}

export class Ch6View {
  private readonly root = new pc.Entity('ch6view');
  private readonly drops = new Map<number, DropView>();
  private readonly takenKinds = new Map<number, LootKind>();
  private readonly duckEnts = new Map<number, DuckView>();
  private readonly bubbleEnts = new Map<number, BubbleView>();
  private readonly rings: ShockRing[] = [];
  private readonly spareRings: pc.Entity[] = [];

  private readonly dropMeshes = new Map<string, pc.Mesh>();
  private decoy?: ReturnType<typeof mechanism>;
  private readonly shockMesh: pc.Mesh;
  private readonly shockMat: pc.Material;
  private t = 0;

  constructor(private readonly deps: Ch6ViewDeps) {
    app.root.addChild(this.root);
    this.shockMesh = ringProfile([0.743, 0.877, 0.948, 0.966, 0.994, 1], [0, 13, 57, 174, 115, 0]);
    this.shockMat = makeUnlit({ blend: 'normal', vertexAlpha: true, alpha: 0.85, cull: 'none' });
  }

  private dropMesh(kind: string): pc.Mesh {
    let m = this.dropMeshes.get(kind);
    if (!m) {
      m = toMesh(device, supplies(kind).build(true));
      this.dropMeshes.set(kind, m);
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
    group.setLocalEulerAngles(0, (id * 57.29) % 360, 0);
    group.addChild(meshEntity(this.dropMesh(kind), toonMat));
    this.root.addChild(group);
    this.drops.set(id, { id, kind, x, y, z, ent: group });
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
          const { ent, body, keyPivot, feet, tint } = (this.decoy ??= mechanism())();
          ent.setPosition(x, y, z);
          setRot(ent, 0, yaw, 0);
          this.root.addChild(ent);
          d = {
            id,
            ent,
            keyPivot,
            body,
            feet,
            x,
            y,
            z,
            yaw,
            tx: x,
            ty: y,
            tz: z,
            try: yaw,
            age: 0,
            lastTick: -1,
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
        const pos = { x: d.x, y: d.y + 0.271, z: d.z };
        this.deps.fx.feathers(pos, 8, 3.41, 1.8, 0xcfb278);
        this.deps.fx.air.fan(d.x, d.y + 0.157, d.z, 0, 1, 0, 0xffab57, 12, 5.46, d.y);
        this.deps.fx.air.plume(pos, 0xa3967a, 7, 0.251, 0.128);
        this.pulse(d.x, d.y + 0.04, d.z, 0.3, 3.2, 0.465, 0xe5a854);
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
    this.deps.fx.drench(pos);
  }

  wash(kind: number, id: number): void {
    const pos = kind === 0 ? this.deps.fx.removePuddle(id) : this.deps.fx.removeFire(id);
    if (!pos) return;
    const p = { x: pos.x, y: pos.y + 0.2, z: pos.z };
    this.deps.fx.drench(p);
    this.deps.fx.poof(p, 0xdcefe8, kind === 0 ? 4 : 11, 0.268, 0.386);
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
    const k = Math.min(1, dt * 14);
    for (const d of this.duckEnts.values()) {
      d.age += dt;
      d.x += (d.tx - d.x) * k;
      d.y += (d.ty - d.y) * k;
      d.z += (d.tz - d.z) * k;
      const dy = Math.atan2(Math.sin(d.try - d.yaw), Math.cos(d.try - d.yaw));
      d.yaw += dy * k;
      const crank = steps(d.age),
        angle = Math.PI * crank;
      const roll = Math.cos(angle);
      const hurry = d.age > DUCK.time - 1.5;
      d.ent.setPosition(d.x, d.y, d.z);
      setRot(d.ent, 0, d.yaw, 0);
      const lift = Math.abs(Math.sin(angle));
      d.body.setLocalPosition(0, 0.002 + 0.007 * lift, 0);
      setRot(d.body, 0.027 * Math.sin(angle * 2), 0, -0.093 * roll);
      for (let i = 0; i < 2; i++) {
        const s = i ? 1 : -1;
        const off = Math.max(0, -s * roll);
        const shoe = d.feet[i];
        shoe.setLocalPosition(
          0.068944 * s,
          0.054 + 0.029 * off,
          -0.002224 + 0.039 * s * Math.sin(angle),
        );
        setRot(shoe, -0.203 * off * lift, 0, 0);
      }
      d.keyPivot.setLocalEulerAngles(0, -(crank * 76 + 4.19 * Math.sin(angle * 2)) % 360, 0);
      const flash = hurry ? Math.pow(0.5 + 0.5 * Math.cos(angle * 2), 2) * comfort.flash : 0;
      d.tint[0] = 1 + 0.478 * flash;
      d.tint[1] = 1 - 0.319 * flash;
      d.tint[2] = 1 - 0.437 * flash;
      const beat = Math.floor(crank * 0.5);
      if (beat !== d.lastTick) {
        d.lastTick = beat;
        this.pulse(
          d.x,
          d.y + 0.031,
          d.z,
          0.189,
          1.8,
          hurry ? 0.278 : 0.421,
          hurry ? 0xed7935 : 0xf9b84e,
        );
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
    for (const z of this.deps.zeds.values()) {
      if (z.st !== ZSTATE.BUBBLE) continue;
      const scale = Math.max(0.75, ZTYPES[z.type].scale * 0.78);
      let b = this.bubbleEnts.get(z.id);
      if (!b) {
        const ent = bubble();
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
      if (this.deps.zeds.get(id)?.st !== ZSTATE.BUBBLE) {
        const pos = { x: b.x, y: b.y, z: b.z };
        this.deps.fx.rupture(pos, b.scale);
        b.ent.destroy();
        this.bubbleEnts.delete(id);
      }
    }
  }
}
