// Shared wire consumer for moving collision boxes, split switches, and carry items.
// Both presentations mount their car models at the eased track sample main.ts
// reads for collision. Sprung bodies, wheels and lights sit below those mounts.
import type { Level, Vehicle } from '../../shared/level';
import {
  VEHICLES,
  CARRY_ST,
  ESCORT_ST,
  SPLIT_ST,
  carPose,
  trackLen,
  type CarPose,
} from '../../shared/quests';
import type { FX } from './fx';

/** A carry item as the client knows it: its CARRY_ST state, who holds (or last held) it, and where it lies when DROPPED. */
export interface CarryItem {
  state: number;
  pid: number;
  x: number;
  z: number;
  y: number;
}
/** What a frame of the view needs: your id, and where you stand and look (a drum you carry rides on your shoulder). */
export interface Ch5Frame {
  myId: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** Live hold progress uses the existing split counts from the snapshot. */
  quest?: readonly number[] | null;
}

const RAD = 180 / Math.PI,
  TAU = Math.PI * 2;
/** How fast a drawn vehicle catches up with the server's (1/s): snapshots come at 15 Hz and it only crawls. */
const EASE = 8;
const RED = 0xe8413c,
  AMBER = 0xffa53a;

/** A vehicle not on an escort leg (before its first 'esc', after a reset, on any other step): standing quiet, no hazards, no stop arm, no exhaust. */
const PARKED = -1;

interface Mount {
  root: {
    setPosition(x: number, y: number, z: number): void;
    setEulerAngles(x: number, y: number, z: number): void;
  };
  yaw: number;
  sync?(distance: number): void;
}
export interface CarMotion {
  dip: number;
  arm: number;
  t: number;
  lit: boolean;
  stopped: boolean;
  moving: boolean;
}
interface Convoy<Car> extends CarMotion {
  v: Vehicle;
  s: number;
  target: number;
  state: number;
  cars: Car[];
  vel: number;
  puff: number;
}

export abstract class QuestState<Car extends Mount> {
  protected vehs: Convoy<Car>[] = [];
  protected readonly items = new Map<number, CarryItem>();
  protected readonly switches: number[] = [SPLIT_ST.IDLE, SPLIT_ST.IDLE];
  protected scoped = false;
  private time = 0;
  private shownStep = -2;
  private needsMount = false;
  private readonly pose: CarPose = { x: 0, z: 0, yaw: 0 };

  constructor(
    private readonly fx: Pick<FX, 'puff' | 'poof' | 'burst'>,
    private readonly setTaken: (id: number, away: boolean) => void,
  ) {}

  protected abstract showCarry(
    item: number,
    state: number,
    pid: number,
    x: number,
    z: number,
    y: number,
    cue: boolean,
  ): void;
  protected abstract showSwitch(index: number, state: number): void;
  protected abstract animateCar(car: Car, motion: Readonly<CarMotion>): void;

  protected track(v: Vehicle, cars: Car[]): Convoy<Car> {
    return {
      v,
      cars,
      s: 0,
      target: 0,
      state: PARKED,
      vel: 0,
      dip: 0,
      puff: 0,
      arm: 0,
      t: 0,
      lit: false,
      stopped: false,
      moving: false,
    };
  }
  protected forgetLevel(): void {
    this.vehs = [];
    this.shownStep = -2;
    this.items.clear();
    this.step();
    this.scoped = false;
  }

  /** The client's collision check reads s, independently of target.
   * Preserve both values, including while a convoy is in motion. */
  capture() {
    return {
      t: this.time,
      scoped: this.scoped,
      shownStep: this.shownStep,
      items: [...this.items],
      switches: [...this.switches],
      vehicles: this.vehs.map(({ v, cars, ...motion }) => ({
        id: v.id,
        motion,
        yaw: cars.map((c) => c.yaw),
      })),
    };
  }
  restore(state: ReturnType<QuestState<Mount>['capture']>) {
    this.time = state.t;
    this.scoped = state.scoped;
    this.shownStep = state.shownStep;
    // Keep the current escort, but a fresh scene still needs its delivery
    // zone and switches. Mount these once, without replaying a step event.
    this.needsMount = true;
    for (const [id, v] of state.items) {
      this.items.set(id, { ...v });
      this.showCarry(id, v.state, v.pid, v.x, v.z, v.y, false);
    }
    for (const [i, s] of state.switches.entries()) this.switches[i] = s;
    for (const { id, motion, yaw } of state.vehicles) {
      const v = this.vehs[id];
      if (!v || v.cars.length !== yaw.length) throw Error('Convoy changed during graphics switch');
      Object.assign(v, motion);
      v.cars.forEach((c, i) => {
        c.yaw = yaw[i];
      });
    }
  }

  /** Snapshot `vh`: metres along its track per vehicle (absent on maps without any). */
  vehicles(vh: number[] | undefined): void {
    if (!vh) return;
    for (let i = 0; i < this.vehs.length && i < vh.length; i++) {
      const e = this.vehs[i];
      // A jump (a reset, a checkpoint restart, the first snapshot after joining) is taken at once, never driven.
      // So is any move at all while it is parked or arrived (a step that parks it further along its track), and a move of more
      // than a metre while it is stopped on a leg. A smaller one then is only the eased lag behind its last roll: let it ease out.
      if (
        Math.abs(vh[i] - e.s) > 6 ||
        vh[i] < e.target - 0.01 ||
        ((e.state === PARKED || e.state === ESCORT_ST.ARRIVED) && Math.abs(vh[i] - e.s) > 0.05) ||
        (e.state !== ESCORT_ST.MOVING && Math.abs(vh[i] - e.s) > 1)
      ) {
        e.s = vh[i];
        e.vel = 0;
        for (const c of e.cars) c.yaw = NaN;
      }
      e.target = vh[i];
    }
  }
  /** Where vehicle `id` is drawn: metres its lead car is along its track (eased toward the server's), or 0. main.ts keeps you out of its box at this spot. */
  carS(id: number): number {
    return this.vehs[id]?.s ?? 0;
  }
  /** The lead car's pose now (the escort waypoint), or null. Reuses one object. */
  lead(id: number): CarPose | null {
    const e = this.vehs[id];
    return e ? carPose(e.v, e.s, 0, this.pose) : null;
  }
  /** 'esc': vehicle `vehicle` is now in ESCORT_ST `state`. */
  escort(vehicle: number, state: number): void {
    const e = this.vehs[vehicle];
    if (!e) return;
    const was = e.state;
    e.state = state;
    const tail = carPose(e.v, e.s, e.v.cars.length - 1, this.pose),
      tl = VEHICLES[e.v.cars[e.v.cars.length - 1]].len / 2;
    const tx = tail.x + Math.sin(tail.yaw) * tl,
      tz = tail.z + Math.cos(tail.yaw) * tl;
    if (state === ESCORT_ST.MOVING)
      this.fx.poof({ x: tx, y: e.v.y + 0.5, z: tz }, 0x8a86a0, 7, 0.45); // pulling away: a cough of exhaust
    else if (was === ESCORT_ST.MOVING) {
      // Stopping: the brakes sigh (dust under the nose); stopped by something in its way, stars off the bumper too.
      const head = carPose(e.v, e.s, 0, this.pose),
        hl = VEHICLES[e.v.cars[0]].len / 2,
        hx = head.x - Math.sin(head.yaw) * hl,
        hz = head.z - Math.cos(head.yaw) * hl;
      this.fx.poof({ x: hx, y: e.v.y + 0.2, z: hz }, 0xe8dcc0, 5, 0.35);
      if (state === ESCORT_ST.BLOCKED || state === ESCORT_ST.CROWDED)
        this.fx.burst(
          { x: hx, y: e.v.y + 1.2, z: hz },
          state === ESCORT_ST.BLOCKED ? RED : AMBER,
          5,
          3.5,
          0.16,
          true,
          0.5,
          1,
        );
    }
  }

  /** 'cy': carry item `item` (a pickup id) is now in CARRY_ST `state`; (x, z, y) is where it lies when DROPPED. */
  carry(item: number, state: number, pid: number, x: number, z: number, y: number): void {
    const away = state !== CARRY_ST.HOME;
    if (away) this.items.set(item, { state, pid, x, z, y });
    else this.items.delete(item);
    this.setTaken(item, away);
    this.showCarry(item, state, pid, x, z, y, true);
  }

  /** The carry item survivor `pid` has on their shoulder (a pickup id), or -1. */
  heldBy(pid: number): number {
    for (const [id, it] of this.items) if (it.state === CARRY_ST.HELD && it.pid === pid) return id;
    return -1;
  }
  /** Carry item `item` as last heard (absent: at home, where its pickup is). */
  item(item: number): CarryItem | undefined {
    return this.items.get(item);
  }
  /** Every carry item away from home, by pickup id. */
  get carried(): ReadonlyMap<number, CarryItem> {
    return this.items;
  }

  /** 'sw': split switch `index` (0 or 1 of Step.pair) is now in SPLIT_ST `state`, thrown by `pid` (0: it sprang back). */
  sw(index: number, state: number, _pid: number): void {
    if (index !== 0 && index !== 1) return;
    this.switches[index] = state;

    this.showSwitch(index, state);
  }
  /** Switch `index`'s last SPLIT_ST state. */
  swState(index: number): number {
    return this.switches[index] ?? SPLIT_ST.IDLE;
  }
  /** A new step began: both switches idle again. */
  step(): void {
    this.switches[0] = this.switches[1] = SPLIT_ST.IDLE;
  }

  /** You looked into (true) or out of a scope (main.ts narrows the view and hides the gun; the HUD draws the overlay): a drum of yours is not drawn across the lens. */
  scope(on: boolean): void {
    this.scoped = on;
  }

  protected advance(dt: number): number {
    const t = (this.time += dt),
      k = Math.min(1, dt * EASE);
    for (const e of this.vehs) {
      const was = e.s;
      if (Math.abs(e.target - e.s) > 1e-4) e.s += (e.target - e.s) * k;
      const vel = dt > 0 ? (e.s - was) / dt : 0,
        acc = dt > 0 ? (vel - e.vel) / dt : 0;
      e.vel = vel;
      e.dip += (Math.max(-1, Math.min(1, -acc * 0.25)) - e.dip) * Math.min(1, dt * 6);
      e.t += dt;
      const moving = e.state === ESCORT_ST.MOVING,
        stopped =
          e.state === ESCORT_ST.WAITING ||
          e.state === ESCORT_ST.BLOCKED ||
          e.state === ESCORT_ST.CROWDED;
      // Stopped and waiting on the team: hazards at a walking blink. Something in the way: a hard fast blink.
      const hz = e.state === ESCORT_ST.WAITING ? 1.4 : 4.5,
        lit = stopped && (t * hz) % 1 < 0.55;
      e.arm += ((stopped ? 1 : 0) - e.arm) * Math.min(1, dt * 7);
      // Running: exhaust from the tail pipe every so often.
      if (moving && (e.puff -= dt) <= 0) {
        e.puff = 0.5;
        const tail = carPose(e.v, e.s, e.v.cars.length - 1, this.pose),
          tl = VEHICLES[e.v.cars[e.v.cars.length - 1]].len / 2;
        this.fx.puff(
          tail.x + Math.sin(tail.yaw) * tl + Math.cos(tail.yaw) * 0.8,
          e.v.y + 0.45,
          tail.z + Math.cos(tail.yaw) * tl - Math.sin(tail.yaw) * 0.8,
          Math.sin(tail.yaw) * 1.2,
          0.7,
          Math.cos(tail.yaw) * 1.2,
          0x8a86a0,
          0.16,
          0.7,
          -0.4,
          1.4,
        );
      }
      e.moving = moving;
      e.stopped = stopped;
      e.lit = lit;
      for (const c of e.cars) this.animateCar(c, e);
    }
    this.place(Math.min(1, dt * 5));
    return t;
  }

  /** A 'reset': every item home (main.ts then marks the taken ones), switches idle. Vehicles keep their place until the next `vh`. */
  clear(): void {
    this.items.clear();
    this.step();
    this.scoped = false;
    for (const e of this.vehs) {
      e.state = PARKED;
      e.vel = 0;
      e.dip = 0;
      e.arm = 0;
    }
  }
  /** How far along its whole track vehicle `id` is drawn, 0-1 (for a map or a progress bar). */
  along(id: number): number {
    const e = this.vehs[id];
    return e ? Math.min(1, e.s / Math.max(0.01, trackLen(e.v))) : 0;
  }

  /** Put every car on its track. `k`: how much of a turn it takes this frame (a corner of the track is a kink; the body swings round it). */
  protected place(k: number): void {
    for (const e of this.vehs)
      for (let i = 0; i < e.cars.length; i++) {
        const c = e.cars[i],
          p = carPose(e.v, e.s, i, this.pose);
        if (Number.isNaN(c.yaw)) c.yaw = p.yaw;
        else {
          let d = (p.yaw - c.yaw) % TAU;
          if (d > Math.PI) d -= TAU;
          else if (d < -Math.PI) d += TAU;
          c.yaw += d * k;
        }
        c.root.setPosition(p.x, e.v.y, p.z);
        c.root.setEulerAngles(0, c.yaw * RAD, 0);
        c.sync?.(e.s);
      }
  }

  /** Park all but this leg's convoy when changing steps, including retries. */
  protected changeStep(L: Level, si: number): boolean {
    const mount = this.needsMount;
    this.needsMount = false;
    if (si === this.shownStep) return mount;
    this.shownStep = si;
    const st = L.def.steps[si];
    for (const e of this.vehs) {
      if (st?.kind === 'escort' && st.vehicle === e.v.id) continue;
      e.state = PARKED;
      e.vel = 0;
    }
    return true;
  }
}
