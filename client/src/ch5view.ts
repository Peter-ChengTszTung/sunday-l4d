// QuestState owns wire data, collision samples and animation timing.
// Rigid sprung bodies, separate rolling axles and a two-sided stop paddle.
// Keep the actor roots on carPose. Only the visuals below them can move.
import { convoy, paddle } from './realism/convoy';
import { display } from './realism/stock';
import * as pc from 'playcanvas';
import { receiving } from './realism/receiving';
import type { Level, Rect, VehicleKind } from '../../shared/level';
import { CARRY_ST, SPLIT_ST } from '../../shared/quests';
import { type Geo, toMesh } from './geo';
import { app, device, meshEntity, makeUnlit, toonMat, flatMat, setRot } from './gfx';
import { carriedItem } from './mission-items';
import { cargoMesh, type Load } from './realism/portage';
import type { FX } from './fx';
import type { World } from './world';
import type { Mate } from './remotes';
import { QuestState, type Ch5Frame, type CarMotion } from './quest-state';

export interface Ch5Deps {
  fx: FX;
  /** The world being drawn (its pickups: a carry item away from home hides its pickup). */
  world: () => World;
  /** Teammates, by id (remotes.ts): the load a teammate carries is drawn on them. */
  mates: Map<number, Mate>;
}

const RAD = 180 / Math.PI;
const LAMP = { idle: 0xe8413c, live: 0xffa53a, done: 0x51cf66, dim: 0x6a2a2a };

interface CarView {
  root: pc.Entity;
  sync(distance: number): void;
  dispose(): void;
  body: pc.Entity;
  lamps: pc.Entity;
  brake: pc.Entity;
  arm: pc.Entity | null;
  yaw: number;
}
interface SwitchView {
  id: number;
  flash: number;
}
export class Ch5View extends QuestState<CarView> {
  private root: pc.Entity | null = null;
  private L: Level | null = null;
  private readonly meshes: pc.Mesh[] = [];
  /** Only dropped loads live here. Carriers attach the same mesh to their respective rigs. */
  private readonly loads = new Map<number, pc.Entity>();

  /** The switches of the split step in play (built when it begins, gone when it ends), and the step they were built for. */
  private swViews: SwitchView[] = [];
  /** The delivery area's floor marking, for a carry step or a hold with carry gates. */
  private area: pc.Entity | null = null;
  private readonly areaMat = makeUnlit({
    color: 0xffffff,
    alpha: 0.8,
    blend: 'normal',
    cull: 'none',
    vertexAlpha: true,
  });
  private readonly contactMat = makeUnlit({
    alpha: 0.96,
    blend: 'normal',
    vertexAlpha: true,
    cull: 'none',
  });
  private readonly last = { myId: 0, x: 0, y: 0, z: 0 };

  constructor(private readonly d: Ch5Deps) {
    super(d.fx, (id, away) => d.world().setTaken(id, away));
  }

  /** A map was loaded (or swapped): build its vehicles, parked at the start of their tracks; forget every carry item and switch. */
  level(L: Level): void {
    this.dispose();
    this.L = L;
    const root = (this.root = new pc.Entity('ch5'));
    app.root.addChild(root);
    const vs = L.def.vehicles ?? [];
    const models: Partial<Record<VehicleKind, ReturnType<typeof convoy>>> = {};
    const shared = new WeakMap<Geo, pc.Mesh>();
    const ctx = {
      mesh: (g: Geo) => {
        let m = shared.get(g);
        if (!m) {
          m = this.keep(toMesh(device, g, false));
          shared.set(g, m);
        }
        return m;
      },
    };
    this.vehs = vs.map((v) =>
      this.track(
        v,
        v.cars.map((kind, index) => {
          const car = new pc.Entity(`car-${v.id}-${kind}`);
          const model = (models[kind] ??= convoy(kind));
          const paint = kind === 'bus' ? 0xd79522 : index === 1 ? 0x697057 : 0x626449;
          const shell = display(ctx, car, model.body, paint, 'coachwork');
          const body = shell.node;
          const axles = model.pairs.map(({ geo, y, z, r }) => {
            const pair = display(ctx, car, geo, paint, 'axle');
            pair.node.setLocalPosition(0, y, z);
            return { pair, r };
          });
          const lamps = meshEntity(ctx.mesh(model.hazard), flatMat);
          const brake = meshEntity(ctx.mesh(model.brake), flatMat);
          lamps.enabled = brake.enabled = false;
          body.addChild(lamps);
          body.addChild(brake);
          car.addChild(meshEntity(ctx.mesh(model.shade), this.contactMat));
          const arm = kind === 'bus' ? meshEntity(ctx.mesh(paddle()), toonMat) : null;
          if (arm) {
            arm.setLocalPosition(-1.249, 1.506, -2.492);
            body.addChild(arm);
          }
          root.addChild(car);
          return {
            root: car,
            body,
            lamps,
            brake,
            arm,
            yaw: NaN,
            sync(distance: number) {
              shell.sync();
              for (const { pair, r } of axles) {
                pair.node.setLocalEulerAngles((-distance / r) * RAD, 0, 0);
                pair.sync();
              }
            },
            dispose() {
              for (const { pair } of axles) pair.dispose();
              shell.dispose();
            },
          };
        }),
      ),
    );
    this.place(1);
  }

  protected showCarry(
    item: number,
    state: number,
    pid: number,
    x: number,
    z: number,
    y: number,
    cue: boolean,
  ): void {
    if (state === CARRY_ST.HOME) {
      this.removeLoad(item);
      return;
    }
    if (state === CARRY_ST.DONE || state === CARRY_ST.HELD) {
      this.removeLoad(item);
      if (cue && state === CARRY_ST.DONE) {
        const carrier = pid === this.last.myId ? this.last : this.d.mates.get(pid);
        if (carrier)
          this.d.fx.poof({ x: carrier.x, y: carrier.y + 0.19, z: carrier.z }, 0xb7a37c, 6, 0.28);
      }
      return;
    }
    const key = this.itemKey(item);
    let e = this.loads.get(item);
    if (!e) {
      e = meshEntity(cargoMesh(key), toonMat, undefined, 'dropped-' + key);
      (this.root ?? app.root).addChild(e);
      this.loads.set(item, e);
    }
    // The collar is slightly wider than the heel. Tip the pin down
    // towards the heel so both rings make contact with the floor.
    const pin = key === 'coupling';
    e.setPosition(x, y + (pin ? 0.089 : 0.215), z);
    e.setEulerAngles(pin ? 87.91 : 90, (item * 57) % 360, 0);
    if (cue) this.d.fx.poof({ x, y: y + 0.144, z }, 0xb3a387, 5, 0.32);
  }
  private itemKey(item: number): Load {
    return carriedItem(this.L?.def.pickups[item]);
  }
  loadFor(pid: number) {
    const held = this.heldBy(pid);
    if (held >= 0 && (!this.scoped || pid !== this.last.myId)) return this.itemKey(held);
  }
  protected showSwitch(index: number, state: number): void {
    const v = this.swViews[index];
    if (!v) return;
    v.flash = 1;
    const light = this.d.world().pickups[v.id]?.light;
    if (!light) return;
    const p = light.getPosition(),
      at = { x: p.x, y: p.y + 2.146, z: p.z };
    if (state === SPLIT_ST.LIVE) this.d.fx.burst(at, 0xffa53a, 6, 3.5, 0.13, true, 0.4, 2);
    else if (state === SPLIT_ST.BACK) this.d.fx.burst(at, 0xe8413c, 5, 3, 0.1, false, 0.4, 9);
    else if (state === SPLIT_ST.DONE) this.d.fx.burst(at, 0x51cf66, 9, 4.5, 0.16, true, 0.6, 1);
  }
  protected animateCar(c: CarView, e: Readonly<CarMotion>): void {
    const { moving, lit, stopped } = e;
    c.lamps.enabled = lit;
    c.brake.enabled = stopped || e.dip > 0.24;
    if (c.arm) {
      setRot(c.arm, 0, e.arm * Math.PI * 0.5, 0);
    }
    // The engine's shudder while it runs, the nose dipping as it brakes and lifting as it pulls away.
    setRot(c.body, -e.dip * 0.009, 0, moving ? Math.sin(e.t * 31) * 0.0025 : 0);
    c.body.setLocalPosition(0, moving ? Math.abs(Math.sin(e.t * 17)) * 0.012 : 0, 0);
  }
  /** Once a frame, after the remotes: ease the vehicles along, keep held items on their carriers, work the switches and the delivery marking. */
  update(dt: number, f: Ch5Frame): void {
    const t = this.advance(dt);
    this.stepThings(dt, t, f.quest);
    this.last.myId = f.myId;
    this.last.x = f.x;
    this.last.y = f.y;
    this.last.z = f.z;
  }

  override clear(): void {
    for (const id of this.loads.keys()) this.removeLoad(id);
    super.clear();
  }
  dispose(): void {
    for (const e of this.loads.values()) e.destroy();
    this.loads.clear();
    this.swViews = [];
    this.area = null;
    for (const v of this.vehs) for (const car of v.cars) car.dispose();
    this.root?.destroy();
    this.root = null;
    for (const m of this.meshes) m.destroy();
    this.meshes.length = 0;
    this.forgetLevel();
    this.L = null;
  }

  private keep(m: pc.Mesh): pc.Mesh {
    this.meshes.push(m);
    return m;
  }
  private removeLoad(item: number): void {
    const e = this.loads.get(item);
    if (e) {
      e.destroy();
      this.loads.delete(item);
    }
  }
  /** What the step in play puts in the world: a split's two switches, a carry's delivery area (rebuilt when the step changes). */
  private stepThings(dt: number, t: number, quest?: readonly number[] | null): void {
    const L = this.L,
      root = this.root;
    if (!L || !root) return;
    const world = this.d.world(),
      si = world.L === L ? world.step : -1;
    if (this.changeStep(L, si)) {
      this.swViews = [];
      this.area?.destroy();
      this.area = null;
      const s = L.def.steps[si];
      if (s?.kind === 'split' && s.pair) {
        this.swViews = s.pair.map((id) => ({ id, flash: 0 }));
      }
      const rects: Rect[] =
        s?.kind === 'carry' && s.area
          ? [s.area]
          : (s?.gates ?? []).filter((g) => g.carry !== undefined && g.area).map((g) => g.area!);
      if (rects.length) {
        // Owned solely by this quest entity. Repeating a step frees its
        // two previous meshes immediately, even after a checkpoint retry.
        this.area = meshEntity(
          receiving(L, rects, s.group).map((g) => toMesh(device, g, false)),
          [toonMat, this.areaMat],
          undefined,
          'receiving-bay',
        );
        root.addChild(this.area);
      }
    }
    for (let i = 0; i < this.swViews.length; i++) {
      const v = this.swViews[i];
      if (!v) continue;
      const st = this.switches[i],
        down = st === SPLIT_ST.LIVE || st === SPLIT_ST.DONE;
      v.flash = Math.max(0, v.flash - dt * 3);
      const partial = quest?.[i * 3] ?? 0;
      const pull = down
        ? 1
        : st === SPLIT_ST.BACK && v.flash > 0
          ? 0.084 * v.flash * Math.abs(Math.sin(t * 27))
          : Math.min(0.91, partial * 0.91);
      // The lamp: red (waiting), amber and blinking faster as its time runs (live), green (both thrown).
      const c =
        st === SPLIT_ST.DONE
          ? LAMP.done
          : st === SPLIT_ST.LIVE
            ? (t * 5) % 1 < 0.6
              ? LAMP.live
              : LAMP.dim
            : (t * 1.2 + i * 0.5) % 1 < 0.75
              ? LAMP.idle
              : LAMP.dim;
      world.setControl(v.id, pull, v.flash > 0.75 ? 0xffe8b3 : c);
    }
    if (this.area)
      this.area.render!.meshInstances[1].setParameter('uAlpha', 0.71 + Math.sin(t * 3) * 0.269);
  }
}
