// Chapter 6 runtime visuals (docs/ch6-contract.md, Look section).
// Renders dynamic Tooth Fairy drops (the same field caches as on the map), waddling Wind-Up Ducks
// (with rotating dorsal wind-up key, lure pulse rings, expiry flash & feather burst), iridescent soap bubbles
// floating ZSTATE.BUBBLE zombies, and Pop/Splash/Wash particle & shock-ring bursts.
import * as pc from 'playcanvas';
import { FieldState, type Decoy, type BubbleView } from './field-state';
import type { LootKind } from '../../shared/level';
import { app, meshEntity, device, toonMat, makeUnlit, setRot } from './gfx';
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
  ent: pc.Entity;
}

interface DuckView {
  ent: pc.Entity;
  body: pc.Entity;
  feet: pc.Entity[];
  keyPivot: pc.Entity;
  lastTick: number;
  tint: Float32Array;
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

function mechanism(owner: pc.Entity) {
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
  owner.once('destroy', () => {
    for (const m of [shell, key, ...shoes, shade]) m.destroy();
    contactMat.destroy();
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

export class Ch6View extends FieldState<DropView, DuckView> {
  private readonly dropMeshes = new Map<string, pc.Mesh>();
  private decoy?: ReturnType<typeof mechanism>;
  private readonly shockMesh: pc.Mesh;
  private readonly shockMat: pc.Material;

  constructor(private readonly deps: Ch6ViewDeps) {
    super(deps.zeds);
    app.root.addChild(this.root);
    this.shockMesh = ringProfile([0.743, 0.877, 0.948, 0.966, 0.994, 1], [0, 13, 57, 174, 115, 0]);
    this.shockMat = makeUnlit({ blend: 'normal', vertexAlpha: true, alpha: 0.85, cull: 'none' });

    this.root.once('destroy', () => {
      this.shockMesh.destroy();
      this.shockMat.destroy();
      for (const m of this.dropMeshes.values()) m.destroy();
      this.dropMeshes.clear();
    });
  }

  private dropMesh(kind: string): pc.Mesh {
    let m = this.dropMeshes.get(kind);
    if (!m) {
      m = toMesh(device, supplies(kind).build(true));
      this.dropMeshes.set(kind, m);
    }
    return m;
  }

  protected buildRing() {
    return meshEntity(this.shockMesh, this.shockMat);
  }
  protected buildDrop(id: number, kind: LootKind, x: number, y: number, z: number): DropView {
    const group = new pc.Entity(`drop-${id}`);
    group.setPosition(x, y, z);
    group.setLocalEulerAngles(0, (id * 57.29) % 360, 0);
    group.addChild(meshEntity(this.dropMesh(kind), toonMat));
    return { ent: group };
  }

  protected buildDuck(x: number, y: number, z: number, yaw: number): DuckView {
    const { ent, body, keyPivot, feet, tint } = (this.decoy ??= mechanism(this.root))();
    ent.setPosition(x, y, z);
    setRot(ent, 0, yaw, 0);
    return { ent, keyPivot, tint, body, feet, lastTick: -1 };
  }
  protected endDuck(d: Decoy) {
    const pos = { x: d.x, y: d.y + 0.271, z: d.z };
    this.deps.fx.feathers(pos, 8, 3.41, 1.8, 0xcfb278);
    this.deps.fx.air.fan(d.x, d.y + 0.157, d.z, 0, 1, 0, 0xffab57, 12, 5.46, d.y);
    this.deps.fx.air.plume(pos, 0xa3967a, 7, 0.251, 0.128);
    this.pulse(d.x, d.y + 0.04, d.z, 0.3, 3.2, 0.465, 0xe5a854);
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
    const pos =
      kind === 0 ? this.deps.fx.hazards.removePuddle(id) : this.deps.fx.hazards.removeFire(id);
    if (!pos) return;
    const p = { x: pos.x, y: pos.y + 0.2, z: pos.z };
    this.deps.fx.drench(p);
    this.deps.fx.poof(p, 0xdcefe8, kind === 0 ? 4 : 11, 0.268, 0.386);
  }

  protected animateDuck(d: Decoy & DuckView, dt: number, hurry: boolean) {
    const crank = steps(d.age),
      angle = Math.PI * crank;
    const roll = Math.cos(angle);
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
  protected buildBubble() {
    const ent = bubble();
    return ent;
  }
  protected endBubble(b: BubbleView) {
    const pos = { x: b.x, y: b.y, z: b.z };
    this.deps.fx.rupture(pos, b.scale);
  }
}
