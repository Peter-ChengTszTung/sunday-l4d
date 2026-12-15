// Dynamic loot, decoys and bubbles. Snapshot decoding, interaction coordinates,
// interpolation, timing and object lifetime must agree in both graphics modes.
import { Entity } from 'playcanvas';
import { DUCK, ZSTATE, ZTYPES } from '../../shared/constants';
import type { LootKind } from '../../shared/level';
import { rgb } from './colour';

interface Attached {
  ent: Entity;
}
interface Floating {
  id: number;
  type: number;
  st: number;
  x: number;
  z: number;
  chibi: { group: Entity };
}
export interface Drop {
  id: number;
  kind: LootKind;
  x: number;
  y: number;
  z: number;
}
export interface Decoy {
  id: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  tx: number;
  ty: number;
  tz: number;
  targetYaw: number;
  age: number;
  seen: number;
}
export interface BubbleView {
  ent: Entity;
  x: number;
  y: number;
  z: number;
  scale: number;
}

interface ShockRing {
  color: number;
  ent: Entity;
  t: number;
  dur: number;
  r0: number;
  r1: number;
}

export abstract class FieldState<D extends Attached, Q extends Attached> {
  protected readonly root = new Entity('ch6view');
  protected readonly drops = new Map<number, Drop & D>();
  private readonly takenKinds = new Map<number, LootKind>();
  private readonly duckEnts = new Map<number, Decoy & Q>();
  private readonly bubbleEnts = new Map<number, BubbleView>();
  private readonly rings: ShockRing[] = [];
  private readonly spareRings: Entity[] = [];
  private snapshot = 0;
  protected t = 0;

  constructor(private readonly zeds: ReadonlyMap<number, Floating>) {}
  protected abstract buildDrop(id: number, kind: LootKind, x: number, y: number, z: number): D;
  protected abstract buildDuck(x: number, y: number, z: number, yaw: number): Q;
  protected abstract animateDuck(d: Decoy & Q, dt: number, hurry: boolean): void;
  protected abstract endDuck(d: Decoy): void;
  protected abstract buildBubble(): Entity;
  protected abstract endBubble(b: BubbleView): void;
  protected abstract buildRing(): Entity;
  protected animateDrops(): void {}

  protected pulse(
    x: number,
    y: number,
    z: number,
    r0: number,
    r1: number,
    dur: number,
    color: number,
  ): void {
    if (this.rings.length >= 24) return;
    const ent = this.spareRings.pop() ?? this.buildRing();
    if (!ent.parent) this.root.addChild(ent);
    ent.enabled = true;
    ent.setPosition(x, y, z);
    ent.setLocalScale(r0, 1, r0);
    const mi = ent.render!.meshInstances[0];
    mi.setParameter('uTint', rgb(color));
    mi.setParameter('uAlpha', 0.85);
    this.rings.push({ ent, t: 0, dur, r0, r1, color });
  }

  capture() {
    return {
      t: this.t,
      snapshot: this.snapshot,
      drops: Array.from(this.drops.values(), ({ id, x, y, z, kind }) => ({ id, x, y, z, kind })),
      taken: [...this.takenKinds],
      ducks: Array.from(
        this.duckEnts.values(),
        ({ id, x, y, z, yaw, tx, ty, tz, targetYaw, age, seen }) => ({
          id,
          x,
          y,
          z,
          yaw,
          tx,
          ty,
          tz,
          targetYaw,
          age,
          seen,
        }),
      ),
      bubbles: Array.from(this.bubbleEnts, ([id, { ent, ...motion }]) => ({ id, motion })),
      rings: this.rings.map(({ ent, ...pulse }) => ({ centre: ent.getPosition().clone(), pulse })),
    };
  }
  restore(state: ReturnType<FieldState<Attached, Attached>['capture']>) {
    this.t = state.t;
    this.snapshot = state.snapshot;
    for (const v of state.drops) this.drop(v.id, v.kind, v.x, v.y, v.z);
    for (const [id, kind] of state.taken) this.takenKinds.set(id, kind);
    for (const d of state.ducks) {
      const model = this.buildDuck(d.x, d.y, d.z, d.yaw);
      this.root.addChild(model.ent);
      this.duckEnts.set(d.id, { ...model, ...d });
    }
    for (const { id, motion } of state.bubbles) {
      const ent = this.buildBubble();
      this.root.addChild(ent);
      this.bubbleEnts.set(id, { ent, ...motion });
    }
    for (const { centre, pulse } of state.rings) {
      this.pulse(centre.x, centre.y, centre.z, pulse.r0, pulse.r1, pulse.dur, pulse.color);
      this.rings.at(-1)!.t = pulse.t;
    }
  }

  drop(id: number, kind: LootKind, x: number, y: number, z: number): void {
    this.take(id);
    this.takenKinds.delete(id);
    const model = this.buildDrop(id, kind, x, y, z);
    this.root.addChild(model.ent);
    this.drops.set(id, { ...model, id, kind, x, y, z });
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

  getDrops(): ReadonlyMap<number, Drop> {
    return this.drops;
  }

  ducks(dk: number[] | undefined): void {
    // A generation mark avoids allocating a set on every snapshot.
    const seen = ++this.snapshot;
    if (dk) {
      for (let i = 0; i + 4 < dk.length; i += 5) {
        const id = dk[i],
          x = dk[i + 1],
          z = dk[i + 2],
          y = dk[i + 3],
          yaw = dk[i + 4];
        let d = this.duckEnts.get(id);
        if (!d) {
          const model = this.buildDuck(x, y, z, yaw);
          this.root.addChild(model.ent);
          d = { ...model, id, x, y, z, yaw, tx: x, ty: y, tz: z, targetYaw: yaw, age: 0, seen };
          this.duckEnts.set(id, d);
        } else {
          d.seen = seen;
          d.tx = x;
          d.ty = y;
          d.tz = z;
          d.targetYaw = yaw;
        }
      }
    }
    for (const [id, d] of this.duckEnts) {
      if (d.seen === seen) continue;
      this.endDuck(d);
      d.ent.destroy();
      this.duckEnts.delete(id);
    }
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
    this.animateDrops();
    const k = Math.min(1, dt * 14);
    for (const d of this.duckEnts.values()) {
      d.age += dt;
      d.x += (d.tx - d.x) * k;
      d.y += (d.ty - d.y) * k;
      d.z += (d.tz - d.z) * k;
      const dy = Math.atan2(Math.sin(d.targetYaw - d.yaw), Math.cos(d.targetYaw - d.yaw));
      d.yaw += dy * k;
      this.animateDuck(d, dt, d.age > DUCK.time - 1.5);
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
    for (const z of this.zeds.values()) {
      if (z.st !== ZSTATE.BUBBLE) continue;
      const scale = Math.max(0.75, ZTYPES[z.type].scale * 0.78);
      let b = this.bubbleEnts.get(z.id);
      if (!b) {
        const ent = this.buildBubble();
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
      if (this.zeds.get(id)?.st !== ZSTATE.BUBBLE) {
        this.endBubble(b);
        b.ent.destroy();
        this.bubbleEnts.delete(id);
      }
    }
  }
}
