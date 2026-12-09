// Chapter 5's quest kinds (docs/ch5-contract.md): `escort`, `carry` and `split` steps, the carry gates of a holdout
// (HoldGate.carry) and the escorted vehicles themselves. The room owns the step list, doors, checkpoints and the
// snapshot; this module owns everything inside one of these steps and tells the room when it is done
// (QuestHost.finishStep). Numbers, and what each one is for: shared/quests.ts (ESCORT, CARRY, SPLIT).
import {
  ANIM,
  PLAYER,
  PSTATE,
  STOREY,
  TILE,
  ZSTATE,
  ZTYPES,
  isBoss,
  isRooter,
  type DifficultyId,
} from '../shared/constants';
import {
  F,
  vehicleAt,
  type Level,
  type Pos3,
  type Rect,
  type RideDef,
  type Step,
  type Vehicle,
} from '../shared/level';
import type { GameEvent } from '../shared/protocol';
import {
  ESCORT,
  ESCORT_ST,
  CARRY,
  CARRY_ST,
  SPLIT,
  SPLIT_ST,
  QUIET,
  QUIET_ST,
  RIDE,
  RIDE_ST,
  VEHICLES,
  carPose,
  ridePose,
  pushOut,
  type CarPose,
} from '../shared/quests';
import { DIFFICULTY, REACH_DY, isCrouched, r2 } from './tuning';
import type { Player, Zombie } from './types';

/** What the quests need from the room (Room implements it). */
export interface QuestHost {
  readonly time: number;
  readonly L: Level;
  /** Open-door bitmask. */
  readonly doors: number;
  readonly players: Map<number, Player>;
  readonly zombies: Map<number, Zombie>;
  readonly events: GameEvent[];
  /** The step in play (undefined once the chapter is won). */
  readonly activeStep: Step | undefined;
  /** A holdout's timer is running on the active step. */
  readonly holding: boolean;
  /** The room's difficulty: `hurt` gets damage after its multiplier, and CARRY.dropDmg is measured before it. */
  readonly difficulty: DifficultyId;
  standing(): Player[];
  /** A Testing Room bench bot (never counts as a survivor walking with the bus). Always false in a real game. */
  benched(p: Player): boolean;
  /** Pickup `id` is taken (delivered items and thrown switches stay taken across a checkpoint restart, like collected items). */
  isTaken(id: number): boolean;
  take(id: number): void;
  /** The active step is complete: doors, checkpoint, the next step. */
  finishStep(): void;
  /** How fast `p`'s hands are (1; ESPRESSO.use while buzzing): multiply hold-to-use progress by it. */
  useMul(p: Player): number;
  /** Wake sleepers near a tripped quiet zone and feed line. */
  wakeQuiet(x: number, y: number, z: number): void;
  /** Trigger a horde wave when a quiet zone trips. */
  quietWave(): void;
  /** Push a feed line. */
  msg(text: string): void;
  /** Start a step's holdout timer & horde (for ride steps). */
  startHoldout(s: Step): void;
  /** Hold a riding survivor at seat world coordinates. */
  holdPlayer(p: Player, x: number, y: number, z: number): void;
  /** Release a riding survivor onto open ground with TP_GRACE so stale client packets do not snap back. */
  releasePlayer(p: Player, x: number, y: number, z: number): void;
  /** Nearest open walkable tile centre on the same storey. */
  openSpot(x: number, y: number, z: number): Pos3;
}

/** A carry item that is not at home. `t`: room time it was last picked up or put down. */
interface Item {
  st: number;
  pid: number;
  x: number;
  y: number;
  z: number;
  t: number;
}
/** A split switch: hold progress 0-1, seconds left of its LIVE window, who has a hand on it now, who threw it. */
interface Switch {
  prog: number;
  left: number;
  by: number;
  thrower: number;
}
const out = { x: 0, z: 0 },
  pose: CarPose = { x: 0, z: 0, yaw: 0 };
/** How far ahead (metres of track) the "survivor in the way" test looks, in steps: 0 = where the cars stand now. */
const SWEEP = 0.5;
/** A survivor beside a car touches it at exactly wid / 2 + radius (the client's pushOut): this much less still counts as beside it. */
const BESIDE = 0.1;
/** A zombie this far inside a car's box on both axes did not walk in: the car came to be on top of it (shoulder). */
const DEEP = 0.5;

/**
 * Where point (px, pz) is in a car's own frame: `f` metres ahead of its middle, `w` to its right. Writes into `o`.
 * (Same frame as shared/quests.ts pushOut: forward = (-sin yaw, -cos yaw).)
 */
function local(c: CarPose, px: number, pz: number, o: { f: number; w: number }): typeof o {
  const fx = -Math.sin(c.yaw),
    fz = -Math.cos(c.yaw),
    dx = px - c.x,
    dz = pz - c.z;
  o.f = dx * fx + dz * fz;
  o.w = dx * -fz + dz * fx;
  return o;
}
const loc = { f: 0, w: 0 },
  tloc = { f: 0, w: 0 };
/**
 * Which way along a car's face (+1 or -1) is the shorter way round it: from `a` on that face to a target at `b` behind
 * it, round the corner at +`half` or the one at -`half`. The nearer the walker gets to a corner the more that corner
 * wins, so it never dithers.
 */
const round = (a: number, b: number, half: number): number =>
  half - a + Math.abs(half - b) <= half + a + Math.abs(half + b) ? 1 : -1;

export class Quests {
  /** Metres each vehicle's lead car is along its track (index = Vehicle.id), and its speed now (m/s). */
  private s: number[] = [];
  private v: number[] = [];
  /** The running escort leg's state (ESCORT_ST), -1 when no escort step is active. */
  private esc = -1;
  /**
   * The running leg: seconds its way has been clear, seconds zombies have blocked it (run down while they don't;
   * ESCORT.patience), and whether it has stopped waiting for them (`pushing`: it noses on at ESCORT.crawl).
   */
  private clearT = 0;
  private blockT = 0;
  private pushing = false;
  /** The running leg: seconds a survivor on their feet has stood in its way (run down while none does; ESCORT.crowd). */
  private crowdT = 0;
  /** Parks waiting for the spot to be free of survivors (vehicle id -> metres along its track); Step.park. */
  private parks = new Map<number, number>();
  /** Carry items that are not at home (pickup id -> state), who carries what (survivor id -> pickup id), and items delivered this step. */
  private items = new Map<number, Item>();
  private held = new Map<number, number>();
  delivered = 0;
  /** Room time until which a survivor who had an item knocked off them can't pick one up (CARRY.fumble). */
  private fumble = new Map<number, number>();
  /** The split's two switches, and the room time the team was last told one survivor can't throw both. */
  private sw: [Switch, Switch] = [
    { prog: 0, left: 0, by: 0, thrower: 0 },
    { prog: 0, left: 0, by: 0, thrower: 0 },
  ];
  private nagAt = -Infinity;
  /** Scratch: each car's pose this tick (shoulder). */
  private poses: CarPose[] = [];
  /** Chapter 6 `quiet` step state (QUIET_ST), noise meter [0..100], last noise timestamp, and tripped wave timer. */
  private qState: number = QUIET_ST.CALM;
  private qNoise = 0;
  private qNoiseAt = -Infinity;
  private qWaveT = 0;
  private prevPos = new Map<number, { x: number; z: number }>();
  /** Chapter 6 `ride` step state (RIDE_ST), elapsed ride time, wheel angle, apex cue flag, active ride step, and riding survivor ids -> seat index. */
  private rState: number = RIDE_ST.IDLE;
  private rT = 0;
  private rAng = 0;
  private rCueSent = false;
  private rStep: Step | null = null;
  private riders = new Map<number, number>();
  private rOut = { x: 0, y: 0, z: 0 };

  constructor(private readonly h: QuestHost) {}

  private get vehicles() {
    return this.h.L.def.vehicles ?? [];
  }

  // ------------------------------------------------------------------ lifecycle (called by the room)
  /**
   * A fresh attempt with steps [0, done) already complete (a chapter start: 0; a checkpoint restart or a dev jump: the
   * step it resumes at). Every vehicle stands where its last completed leg ended, every item not yet delivered is back
   * home, no switch is thrown. Clients do the same on 'reset'.
   */
  reset(done: number, tell = false): void {
    const steps = this.h.L.def.steps;
    // `tell`: no 'reset' event goes with this one (the Testing Room's `quest`), so clients are told each item is home
    // and any seated Dream Wheel riders are set back down onto solid ground.
    if (tell) {
      this.home();
      if (this.riders.size) {
        const deck =
          this.rStep?.kind === 'ride' && this.rStep.ride
            ? this.rideDeck(this.rStep, this.rStep.ride)
            : null;
        for (const pid of this.riders.keys()) {
          const p = this.h.players.get(pid);
          if (p && p.st !== PSTATE.DEAD) {
            const at = deck ?? this.h.openSpot(p.x, this.h.L.floorBelow(p.x, p.y, p.z), p.z);
            this.h.releasePlayer(p, at.x, at.y, at.z);
          }
        }
      }
    }
    this.s = this.vehicles.map((v) => vehicleAt(steps, v.id, done));
    this.v = this.vehicles.map(() => 0);
    this.parks.clear();
    this.clear();
    this.items.clear();
    for (const p of this.h.players.values()) {
      p.using = -1;
    }
  }
  /** Step `s` begins (Room.beginStep): whatever the last step left lying about goes home. */
  begin(s: Step): void {
    this.home();
    this.clear();
    if (s.kind === 'escort' && s.vehicle !== undefined) {
      // A leg starts from where the last one ended, even if this step was begun out of order (a dev jump).
      this.s[s.vehicle] = Math.max(this.s[s.vehicle] ?? 0, s.from ?? 0);
      this.parks.delete(s.vehicle);
      this.setEsc(s.vehicle, ESCORT_ST.WAITING);
    }
  }
  /**
   * Step `s` is complete (Room.completeStep, before the next begins): its `park` moves its vehicle on. The vehicle is
   * simply there (clients take a jump in `vh` at once, never driven), as soon as no survivor is where its cars will
   * stand: nobody is ever inside one.
   */
  done(s: Step): void {
    const k = s.park;
    if (!k || !this.vehicles[k.vehicle]) return;
    this.parks.set(k.vehicle, Math.max(this.parks.get(k.vehicle) ?? 0, k.to));
    this.updateParks();
  }
  private updateParks(): void {
    for (const [id, to] of this.parks) {
      const v = this.vehicles[id];
      if (to <= (this.s[id] ?? 0)) {
        this.parks.delete(id);
        continue;
      }
      let free = true;
      for (const p of this.h.players.values()) {
        if (p.st === PSTATE.DEAD || this.h.benched(p) || Math.abs(p.gy - v.y) > REACH_DY) continue;
        if (pushOut(v, to, p.x, p.z, PLAYER.radius, out)) {
          free = false;
          break;
        }
      }
      if (!free) continue;
      this.s[id] = to;
      this.v[id] = 0;
      this.parks.delete(id);
    }
  }
  /** Everything a step keeps while it runs, back to nothing (the items map is the caller's: it decides whether clients are told). */
  private clear(): void {
    this.held.clear();
    this.fumble.clear();
    this.delivered = 0;
    for (const w of this.sw) {
      w.prog = 0;
      w.left = 0;
      w.by = 0;
      w.thrower = 0;
    }
    this.nagAt = -Infinity;
    this.esc = -1;
    this.clearT = 0;
    this.blockT = 0;
    this.pushing = false;
    this.crowdT = 0;
    this.qState = QUIET_ST.CALM;
    this.qNoise = 0;
    this.qNoiseAt = -Infinity;
    this.qWaveT = 0;
    this.prevPos.clear();
    this.rState = RIDE_ST.IDLE;
    this.rT = 0;
    this.rAng = 0;
    this.rCueSent = false;
    this.rStep = null;
    this.riders.clear();
    for (let i = 0; i < this.v.length; i++) this.v[i] = 0;
  }
  /** Every item that is held or lying about goes back where it came from ('cy' HOME, nobody's doing). */
  private home(): void {
    for (const [id, it] of this.items)
      if (it.st !== CARRY_ST.DONE) this.h.events.push(['cy', id, CARRY_ST.HOME, 0, 0, 0, 0]);
    this.items.clear();
    this.held.clear();
  }

  // ------------------------------------------------------------------ what the room reads
  /** SnapMsg.vh: where each vehicle is (undefined on maps without any). */
  vh(): number[] | undefined {
    return this.vehicles.length ? this.s.map(r2) : undefined;
  }
  /** SnapMsg.qx for the active step (see shared/protocol.ts), or undefined. */
  snap(): number[] | undefined {
    const s = this.h.activeStep;
    if (!s) return undefined;
    if (s.kind === 'escort' && s.vehicle !== undefined && this.esc >= 0) {
      const from = s.from ?? 0,
        to = s.to ?? from;
      return [
        this.esc,
        r2(Math.min(1, Math.max(0, (this.s[s.vehicle] - from) / Math.max(0.01, to - from)))),
      ];
    }
    if (s.kind === 'split')
      return this.sw.flatMap((w) => [r2(Math.min(1, w.prog)), r2(w.left), w.by]);
    if (s.kind === 'quiet') return [r2(Math.min(1, this.qNoise / 100)), this.qState];
    if (s.kind === 'ride')
      return [this.rState, r2(Math.min(1, this.rT / Math.max(0.01, RIDE.duration)))];
    return undefined;
  }
  /** Survivor `p` has a carry item on their shoulder (PSTATUS.CARRY; sidearm only, see server/combat.ts). */
  carrying(p: Player): boolean {
    return this.held.has(p.id);
  }
  /** Events that bring a survivor who just joined up to date: one 'cy' per item that is not at home. */
  catchUp(): GameEvent[] {
    const evs: GameEvent[] = [];
    for (const [id, it] of this.items)
      if (it.st !== CARRY_ST.DONE)
        evs.push(
          it.st === CARRY_ST.DROPPED
            ? ['cy', id, it.st, it.pid, r2(it.x), r2(it.z), r2(it.y)]
            : ['cy', id, it.st, it.pid, 0, 0, 0],
        );
    return evs;
  }
  /** Test hooks (scripts, the Testing Room's `state`): a vehicle's place and speed, an item's state. */
  at(vehicle: number): number {
    return this.s[vehicle] ?? 0;
  }
  speed(vehicle: number): number {
    return this.v[vehicle] ?? 0;
  }
  itemState(id: number): number {
    return this.items.get(id)?.st ?? (this.h.isTaken(id) ? CARRY_ST.DONE : CARRY_ST.HOME);
  }
  /** Where item `id` lies or rides (its carrier's spot when it was picked up), or null while it is at home or delivered. */
  itemAt(id: number): { x: number; y: number; z: number } | null {
    const it = this.items.get(id);
    return it && it.st !== CARRY_ST.DONE ? { x: it.x, y: it.y, z: it.z } : null;
  }

  // ------------------------------------------------------------------ carry
  /**
   * Where carry items go and how many are wanted now: a `carry` step's area and count, or the carry gates' areas of a
   * running holdout and the most any of them asks for; null when nothing is being carried.
   */
  private carryJob(): { group: string; areas: Rect[]; need: number; hold: boolean } | null {
    const s = this.h.activeStep;
    if (!s || !s.group) return null;
    if (s.kind === 'carry' && s.area)
      return { group: s.group, areas: [s.area], need: s.count ?? 0, hold: false };
    if (this.h.holding && s.gates) {
      const gates = s.gates.filter((g) => g.carry !== undefined && g.area);
      if (gates.length)
        return {
          group: s.group,
          areas: gates.map((g) => g.area!),
          need: Math.max(...gates.map((g) => g.carry!)),
          hold: true,
        };
    }
    return null;
  }
  /**
   * Survivor `p` pressed E on pickup `id` ('u'). True if that was a quest thing and is dealt with: a carry item (at
   * home or where it was dropped) goes onto their shoulder if it is in reach, their hands are free, they did not just
   * have one knocked off them, and the job still wants one more than is already on a shoulder; a split's switch takes
   * a hold ('hu'), so a tap does nothing.
   */
  use(p: Player, id: number): boolean {
    const s = this.h.activeStep,
      pk = this.h.L.def.pickups[id];
    if (!s || !pk) return false;
    if (s.kind === 'split' && s.pair?.includes(id)) return true;
    const job = this.carryJob();
    if (!job || pk.kind !== 'item' || pk.group !== job.group) return false;
    const it = this.items.get(id);
    if (this.h.isTaken(id) || it?.st === CARRY_ST.HELD || it?.st === CARRY_ST.DONE) return true;
    if (p.st !== PSTATE.ALIVE || p.pinned || p.kdT > 0 || p.mount >= 0 || this.held.has(p.id))
      return true;
    if ((this.fumble.get(p.id) ?? 0) > this.h.time) return true;
    // A hold with more drums about than its gates ask for: no more on shoulders than are still wanted.
    if (this.delivered + this.held.size >= job.need) return true;
    const x = it ? it.x : pk.x,
      y = it ? it.y : pk.y,
      z = it ? it.z : pk.z;
    if (Math.hypot(x - p.x, z - p.z) > CARRY.pick || Math.abs(y - p.gy) > REACH_DY) return true;
    // Not through a wall: chest height to the top of the drum, so one lying behind a low prop can still be reached over it.
    if (!this.h.L.hasLOS(p.x, p.gy + 1, p.z, x, y + 0.6, z, this.h.doors)) return true;
    this.items.set(id, { st: CARRY_ST.HELD, pid: p.id, x: p.x, y: p.gy, z: p.z, t: this.h.time });
    this.held.set(p.id, id);
    this.h.events.push(['cy', id, CARRY_ST.HELD, p.id, 0, 0, 0]);
    return true;
  }
  /**
   * `p` puts down (or loses) what they carry: it lies where they stand, or on the nearest clear floor if that spot is
   * inside something (`settle`). No-op if they carry nothing.
   */
  drop(p: Player): void {
    const id = this.held.get(p.id);
    if (id === undefined) return;
    this.held.delete(p.id);
    const at = this.settle(p);
    this.items.set(id, {
      st: CARRY_ST.DROPPED,
      pid: p.id,
      x: at.x,
      y: at.y,
      z: at.z,
      t: this.h.time,
    });
    this.h.events.push(['cy', id, CARRY_ST.DROPPED, p.id, r2(at.x), r2(at.z), r2(at.y)]);
  }
  /**
   * Where an item dropped by `p` comes to rest: where they stand if it fits there (not in a wall, a prop or a car of a
   * vehicle, not on a ladder), else the nearest spot within CARRY.settle m that does, on their floor and in plain view
   * of them (never through a wall). If there is none it lies where they stand after all: they got there, so can others.
   */
  private settle(p: Player): { x: number; y: number; z: number } {
    const L = this.h.L,
      go = this.h.doors,
      y = p.gy,
      R = CARRY.size;
    const fits = (x: number, z: number): boolean => {
      if (L.boxBlocked(x, y, z, R, go) || L.floorAt(x, y, z) === F.NONE) return false;
      if (L.levels > 1 && L.isLadder(L.nodeAt(x, y, z))) return false;
      for (const v of this.vehicles)
        if (Math.abs(v.y - y) <= REACH_DY && pushOut(v, this.s[v.id] ?? 0, x, z, R, out))
          return false;
      return true;
    };
    if (fits(p.x, p.z)) return { x: p.x, y, z: p.z };
    for (let d = 0.7; d <= CARRY.settle + 0.01; d += 0.7) {
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4,
          x = p.x + Math.sin(a) * d,
          z = p.z + Math.cos(a) * d;
        // On their floor (not over a drop, not up a step) and with nothing between: knee height, so a low prop counts.
        if (
          !fits(x, z) ||
          Math.abs(L.floorBelow(x, y + 0.3, z) - y) > 0.5 ||
          !L.hasLOS(p.x, y + 0.5, p.z, x, y + 0.5, z, go)
        )
          continue;
        return { x, y, z };
      }
    }
    return { x: p.x, y, z: p.z };
  }
  /**
   * `p` took `dmg` from a hit (after the difficulty's multiplier and armour): a hard enough one knocks the item off
   * their shoulder, unless they are on their own, and they fumble for a moment before they can pick one up again.
   */
  hurt(p: Player, dmg: number): void {
    if (!this.held.has(p.id) || dmg < CARRY.dropDmg * (DIFFICULTY[this.h.difficulty]?.dmg ?? 1))
      return;
    if (CARRY.soloKeep && this.h.players.size === 1) return;
    this.drop(p);
    this.fumble.set(p.id, this.h.time + CARRY.fumble);
  }
  private updateCarry(): void {
    if (!this.items.size) return;
    const job = this.carryJob(),
      s = this.h.activeStep,
      L = this.h.L;
    if (!job) {
      this.home();
      return;
    }
    for (const [pid, id] of [...this.held]) {
      const p = this.h.players.get(pid);
      if (!p) {
        this.held.delete(pid);
        this.items.delete(id);
        this.h.events.push(['cy', id, CARRY_ST.HOME, 0, 0, 0, 0]);
        continue;
      }
      if (p.st !== PSTATE.ALIVE || p.pinned || p.kdT > 0) {
        this.drop(p);
        continue;
      }
      if (!job.areas.some((a) => L.inRect(p.x, p.gy, p.z, a))) continue;
      this.held.delete(pid);
      this.items.set(id, { st: CARRY_ST.DONE, pid, x: 0, y: 0, z: 0, t: this.h.time });
      this.h.take(id);
      this.delivered++;
      this.h.events.push(['cy', id, CARRY_ST.DONE, pid, this.delivered, 0, 0], ['pk', id]);
      if (s?.kind === 'carry' && this.delivered >= job.need) {
        this.h.finishStep();
        return;
      }
    }
    for (const [id, it] of this.items) {
      if (it.st !== CARRY_ST.DROPPED) continue;
      // A hold has all the drums it asked for: the spare ones lying about go back to their store.
      let back = job.hold && this.delivered >= job.need;
      // Lost: nobody anywhere near it for a long time (a carrier knocked somewhere odd, a team that moved on).
      if (!back && this.h.time - it.t > CARRY.lost) {
        back = true;
        for (const p of this.h.players.values())
          if (
            p.st !== PSTATE.DEAD &&
            !this.h.benched(p) &&
            Math.hypot(p.x - it.x, p.z - it.z) <= CARRY.watch
          ) {
            back = false;
            it.t = this.h.time;
            break;
          }
      }
      if (back) {
        this.items.delete(id);
        this.h.events.push(['cy', id, CARRY_ST.HOME, 0, 0, 0, 0]);
      }
    }
  }

  // ------------------------------------------------------------------ split
  /** `p` has a hand on switch `pk`: holding E on it ('hu', heard within the last second), on their feet, free and in reach. */
  private handOn(p: Player, pk: { id: number; x: number; y: number; z: number }): boolean {
    if (
      p.using !== pk.id ||
      this.h.time - p.useAt > 1 ||
      p.st !== PSTATE.ALIVE ||
      p.pinned ||
      p.kdT > 0
    )
      return false;
    return (
      Math.hypot(pk.x - p.x, pk.z - p.z) <= PLAYER.useRange + 1 && Math.abs(pk.y - p.gy) <= REACH_DY
    );
  }
  private updateSplit(dt: number): void {
    const s = this.h.activeStep;
    if (!s || s.kind !== 'split' || !s.pair) return;
    const pks = this.h.L.def.pickups;
    // On their own (nobody else alive: a room of one, or the last one left of a team) a survivor gets the long window
    // and may throw both. With anybody else alive the two switches take two survivors.
    let alive = 0;
    for (const p of this.h.players.values()) if (p.st !== PSTATE.DEAD) alive++;
    const alone = alive < 2,
      window = alone ? SPLIT.soloWindow : SPLIT.window;
    for (let i = 0; i < 2; i++) {
      const w = this.sw[i],
        o = this.sw[1 - i],
        pk = pks[s.pair[i]];
      // Whoever has a hand on it keeps it; else the first survivor found holding it. Not the one who threw the other
      // while that one is live, unless they are on their own.
      const barred = !alone && o.left > 0 ? o.thrower : 0;
      let who = w.by ? (this.h.players.get(w.by) ?? null) : null;
      if (who && (who.id === barred || !this.handOn(who, pk))) who = null;
      if (!who)
        for (const p of this.h.players.values()) {
          if (!this.handOn(p, pk)) continue;
          if (p.id === barred) {
            if (this.h.time - this.nagAt >= SPLIT.nag) {
              this.nagAt = this.h.time;
              this.h.events.push([
                'msg',
                `${p.name} can't throw both switches — someone else has to take the other one!`,
              ]);
            }
            continue;
          }
          who = p;
          break;
        }
      w.by = who ? who.id : 0;
      if (w.left > 0) continue;
      w.prog = who
        ? w.prog + (dt * this.h.useMul(who)) / SPLIT.hold
        : Math.max(0, w.prog - (dt * SPLIT.drain) / SPLIT.hold);
      if (w.prog >= 1 && who) {
        w.prog = 1;
        w.left = window;
        w.thrower = who.id;
        this.h.events.push(['sw', i, SPLIT_ST.LIVE, who.id]);
      }
    }
    if (this.sw[0].left > 0 && this.sw[1].left > 0) {
      for (let i = 0; i < 2; i++) {
        this.h.take(s.pair[i]);
        this.h.events.push(['sw', i, SPLIT_ST.DONE, this.sw[i].thrower]);
      }
      this.h.finishStep();
      return;
    }
    // The window runs down. It does not run out under a hand that is already throwing the other one: that hold
    // finishes (in SPLIT.hold s at most) or is let go, and only then does this one spring back.
    for (let i = 0; i < 2; i++) {
      const w = this.sw[i],
        o = this.sw[1 - i];
      if (!(w.left > 0)) continue;
      w.left -= dt;
      if (w.left > 0) continue;
      if (o.by && o.prog > 0) {
        w.left = 0.01;
        continue;
      }
      w.left = 0;
      w.prog = 0;
      w.thrower = 0;
      this.h.events.push(['sw', i, SPLIT_ST.BACK, 0]);
    }
  }

  // ------------------------------------------------------------------ escort
  private setEsc(vehicle: number, st: number): void {
    if (st === this.esc) return;
    this.esc = st;
    this.h.events.push(['esc', vehicle, st]);
  }
  /** Metres from (px, pz) to the side of the nearest car of `v` (0 inside one), with its lead car `s` m along the track. */
  private toBody(v: Vehicle, s: number, px: number, pz: number): number {
    let best = Infinity;
    for (let c = 0; c < v.cars.length; c++) {
      const dim = VEHICLES[v.cars[c]],
        l = local(carPose(v, s, c, pose), px, pz, loc);
      best = Math.min(
        best,
        Math.hypot(
          Math.max(0, Math.abs(l.f) - dim.len / 2),
          Math.max(0, Math.abs(l.w) - dim.wid / 2),
        ),
      );
    }
    return best;
  }
  /**
   * A body of radius `r` at (px, pz) is where a car of `v` will be within the next `reach` m of track (lead car now
   * `s` m along): every car, round corners, from where they stand now. Touching a car's side (walking beside it) is
   * not in its way, and nor is anything at or behind a car's back: it only ever drives forward, so a survivor leaning
   * on the tail (where the client's pushOut parks them, a hair inside after rounding) is left behind, and one standing
   * between two cars is in the way of the car behind, whose sweep reaches them nose first.
   */
  private inPath(v: Vehicle, s: number, reach: number, px: number, pz: number, r: number): boolean {
    for (let d = 0; d <= reach + 0.001; d += SWEEP) {
      for (let c = 0; c < v.cars.length; c++) {
        const dim = VEHICLES[v.cars[c]],
          l = local(carPose(v, s + d, c, pose), px, pz, loc);
        if (l.f > -dim.len / 2 && l.f < dim.len / 2 + r && Math.abs(l.w) < dim.wid / 2 + r - BESIDE)
          return true;
      }
    }
    return false;
  }
  /**
   * (px, pz) is within ESCORT.lane m of the line the lead car's nose takes from 1 m ahead of its bumper to `reach` m
   * ahead, along the track (so round a corner, not straight on into whatever lies past it) and never past `end` (the
   * leg's last bumper position: nothing beyond where it stops is in its way).
   */
  private onRoad(
    v: Vehicle,
    s: number,
    reach: number,
    end: number,
    px: number,
    pz: number,
  ): boolean {
    const nose = s + VEHICLES[v.cars[0]].len / 2;
    for (let d = 1; d <= reach + 0.001; d += 0.5) {
      if (nose + d > end + 1) break;
      const c = carPose(v, nose + d, 0, pose);
      if (Math.hypot(px - c.x, pz - c.z) <= ESCORT.lane) return true;
    }
    return false;
  }
  private updateEscort(dt: number): void {
    const s = this.h.activeStep;
    if (!s || s.kind !== 'escort' || s.vehicle === undefined) return;
    const v = this.vehicles[s.vehicle];
    if (!v) return;
    const to = s.to ?? 0,
      at = this.s[v.id],
      top = v.speed || ESCORT.speed,
      lead = VEHICLES[v.cars[0]];
    // Somebody on their feet walking with it (beside any of its cars; a little further once it rolls)...
    const reach = ESCORT.near + (this.esc === ESCORT_ST.WAITING ? 0 : ESCORT.leash);
    let near = false,
      crowded = false,
      lying = false,
      blocked = false;
    for (const p of this.h.players.values()) {
      if (p.st === PSTATE.DEAD || this.h.benched(p) || Math.abs(p.gy - v.y) > REACH_DY) continue;
      if (p.st === PSTATE.ALIVE && !near && this.toBody(v, at, p.x, p.z) <= reach) near = true;
      // ...nobody, standing or down, where any of its cars is about to be (`lying`: one of them can't get out of the way),
      // and never past the end of the leg: it does not go there, so whoever is there is not in its way...
      if (
        (!crowded || !lying) &&
        this.inPath(v, at, Math.min(ESCORT.clear, to - at), p.x, p.z, PLAYER.radius)
      ) {
        crowded = true;
        if (p.st !== PSTATE.ALIVE || p.pinned || p.kdT > 0) lying = true;
      }
    }
    // A survivor on their feet who just stands in its way (away from the keys, or being difficult) does not hold it for
    // ever: after ESCORT.crowd s of it in all, it noses forward at ESCORT.crawl and their own client moves them out of
    // its box (pushOut). Never into one who is down, held or flat on their back.
    // (Time stopped for one who is lying there does not count: it must not lurch on the moment they are picked up.)
    if (near && crowded && !lying) this.crowdT = Math.min(ESCORT.crowd + 1, this.crowdT + dt);
    else if (!crowded) this.crowdT = Math.max(0, this.crowdT - dt);
    const nosing = crowded && !lying && this.crowdT >= ESCORT.crowd;
    // ...and nothing awake on the road ahead of its nose (an Under-Bed under its prop, hiding or holding somebody from
    // there, is not on the road).
    const far = lead.len + ESCORT.block + ESCORT.lane,
      front = carPose(v, at, 0, pose),
      fx = front.x,
      fz = front.z;
    for (const z of this.h.zombies.values()) {
      if (
        z.dormant ||
        z.hp <= 0 ||
        (isRooter(z.type) && z.st === ZSTATE.PIN) ||
        Math.abs(z.y - v.y) > REACH_DY ||
        Math.abs(z.x - fx) > far ||
        Math.abs(z.z - fz) > far
      )
        continue;
      if (this.onRoad(v, at, ESCORT.block, to + lead.len / 2, z.x, z.z)) {
        blocked = true;
        break;
      }
    }
    // Patience: blocked long enough in all, it stops waiting for zombies and noses on through them.
    if (near && blocked) this.blockT = Math.min(ESCORT.patience + 1, this.blockT + dt);
    else if (!blocked) this.blockT = Math.max(0, this.blockT - dt);
    if (this.blockT >= ESCORT.patience) this.pushing = true;
    else if (this.blockT < ESCORT.patience - ESCORT.calm) this.pushing = false;
    const stopped =
      blocked && !this.pushing ? ESCORT_ST.BLOCKED : crowded && !nosing ? ESCORT_ST.CROWDED : -1;
    // Once stopped for something in its way it sets off only when the way has stayed clear a moment.
    this.clearT = near && stopped < 0 ? this.clearT + dt : 0;
    let st: number = !near ? ESCORT_ST.WAITING : stopped >= 0 ? stopped : ESCORT_ST.MOVING;
    if (
      st === ESCORT_ST.MOVING &&
      (this.esc === ESCORT_ST.BLOCKED || this.esc === ESCORT_ST.CROWDED) &&
      this.clearT < ESCORT.resume
    )
      st = this.esc;
    this.setEsc(v.id, st);
    // Speed: up gently, down hard for anything in the way, and easing into the end of the leg.
    const acc = top / ESCORT.accel,
      dec = top / ESCORT.brake;
    let want = st !== ESCORT_ST.MOVING ? 0 : blocked || crowded ? Math.min(top, ESCORT.crawl) : top;
    want = Math.min(want, Math.sqrt(2 * acc * Math.max(0, to - at)) + 0.1);
    const was = this.v[v.id] ?? 0;
    this.v[v.id] = was < want ? Math.min(want, was + acc * dt) : Math.max(want, was - dec * dt);
    this.s[v.id] = Math.min(to, at + this.v[v.id] * dt);
    if (this.s[v.id] >= to - 0.001) {
      this.s[v.id] = to;
      this.v[v.id] = 0;
      this.setEsc(v.id, ESCORT_ST.ARRIVED);
      this.h.finishStep();
    }
  }
  /**
   * Zombies are kept out of every car's box (the grid knows nothing of vehicles, so their paths run straight through
   * it). One inside a box goes out through the nearest face; one deep inside through a side unless the front or back
   * is much nearer (ESCORT.shoulder). One pressing against a car to get at somebody on the far side of it is also
   * moved along that face (ESCORT.slide), the shorter way round to its target, so they flow round a car instead of
   * piling up against it; and one on the nose of a rolling car is moved aside whatever it wants, so the car parts
   * them rather than pushing them down the road. A spot it can't be pushed to (a wall) is tried without the slide,
   * then through the other face; failing all that it is left alone.
   */
  private shoulder(dt: number): void {
    const L = this.h.L,
      go = this.h.doors;
    for (const v of this.vehicles) {
      const s = this.s[v.id] ?? 0,
        n = v.cars.length;
      let reach = 0;
      for (let c = 0; c < n; c++) {
        carPose(v, s, c, (this.poses[c] ??= { x: 0, z: 0, yaw: 0 }));
        reach = Math.max(reach, VEHICLES[v.cars[c]].len);
      }
      for (const z of this.h.zombies.values()) {
        // Not a boss (too big to shove), not one sitting or holding a survivor, not an Under-Bed under its prop.
        if (
          isBoss(z.type) ||
          z.hp <= 0 ||
          z.sit ||
          z.st === ZSTATE.PIN ||
          (z.keep && z.dormant) ||
          Math.abs(z.y - v.y) > REACH_DY
        )
          continue;
        const r = ZTYPES[z.type].radius;
        for (let c = 0; c < n; c++) {
          const p = this.poses[c];
          if (Math.abs(z.x - p.x) > reach || Math.abs(z.z - p.z) > reach) continue;
          const dim = VEHICLES[v.cars[c]],
            hf = dim.len / 2 + r,
            hw = dim.wid / 2 + r,
            l = local(p, z.x, z.z, loc),
            f = l.f,
            w = l.w;
          if (Math.abs(f) >= hf || Math.abs(w) >= hw) continue;
          const sf = f >= 0 ? 1 : -1,
            sw = w >= 0 ? 1 : -1,
            inF = hf - Math.abs(f),
            inW = hw - Math.abs(w);
          // Just inside (walked into it, or nudged by its nose): out through the nearer face, as off any wall. Deep inside
          // (it was standing where a car now is): through a side unless the front or back is much nearer.
          const bySide = inW <= inF * (Math.min(inF, inW) > DEEP ? ESCORT.shoulder : 1),
            rolling = (this.v[v.id] ?? 0) > 0.01;
          // Its target, in the car's frame: is the car between them, and which way round is shorter?
          const t =
            !z.dormant && z.stun <= 0 && z.st === ZSTATE.RUN && z.target
              ? this.h.players.get(z.target)
              : undefined;
          const tl = t ? local(p, t.x, t.z, tloc) : null,
            step = (z.speed || ZTYPES[z.type].speed) * ESCORT.slide * dt;
          const fx = -Math.sin(p.yaw),
            fz = -Math.cos(p.yaw),
            rx = -fz,
            rz = fx;
          // What its own walk did along each face this tick: a slide makes up for the part that went the other way, so it
          // gets along the car at a steady pace however hard it leans back toward its target.
          const wf = (z.wvx * fx + z.wvz * fz) * dt,
            ww = (z.wvx * rx + z.wvz * rz) * dt;
          let done = false;
          for (let k = 0; k < 4 && !done; k++) {
            // Tries: the preferred face with the slide, then without it, then the other face with and without.
            const side = k < 2 ? bySide : !bySide,
              slide = k % 2 === 0;
            let nf = f,
              nw = w;
            if (side) {
              nw = sw * hw;
              if (slide) {
                if (!tl || (tl.w - nw) * sw > -0.3) continue;
                const d = round(f, tl.f, hf);
                nf = f + d * (step + Math.max(0, -d * wf));
              }
            } else {
              nf = sf * hf;
              // Off the front of a car that is rolling it always goes aside, target or none: the nose parts them.
              if (slide) {
                const thru = !!tl && (tl.f - nf) * sf <= -0.3;
                if (!thru && !(rolling && sf > 0)) continue;
                const d = thru ? round(w, tl!.w, hw) : sw;
                nw = w + d * (step + Math.max(0, -d * ww));
              }
            }
            const x = p.x + fx * nf + rx * nw,
              zz = p.z + fz * nf + rz * nw;
            if (L.boxBlocked(x, z.y, zz, r, go)) continue;
            z.x = x;
            z.z = zz;
            done = true;
          }
        }
      }
    }
  }

  // ------------------------------------------------------------------ tick
  /** Once per fixed step while the room is in play (before the room's own step checks). */
  update(dt: number): void {
    if (this.vehicles.length) {
      if (this.s.length !== this.vehicles.length) this.reset(0);
      if (this.parks.size) this.updateParks();
      this.shoulder(dt);
    }
    this.updateEscort(dt);
    this.updateCarry();
    this.updateSplit(dt);
    this.updateQuiet(dt);
    this.updateRide(dt);
  }

  // ------------------------------------------------------------------ quiet & ride (Chapter 6)
  /** True while a `quiet` step is active and the noise meter has not tripped (director pauses ambient/specials). */
  quietCalm(): boolean {
    return this.h.activeStep?.kind === 'quiet' && this.qState === QUIET_ST.CALM;
  }

  /** Add noise (0..100%) to an active `quiet` step; trips wave at 100%. */
  addNoise(amount: number, x?: number, y?: number, z?: number): void {
    const s = this.h.activeStep;
    if (!s || s.kind !== 'quiet' || !(amount > 0)) return;
    this.qNoise = Math.min(100, this.qNoise + amount);
    this.qNoiseAt = this.h.time;
    if (this.qNoise >= 100 && this.qState === QUIET_ST.CALM) {
      this.qState = QUIET_ST.TRIPPED;
      this.qWaveT = 0;
      const p = this.h.standing().find((q) => !this.h.benched(q)) ?? this.h.standing()[0];
      this.h.wakeQuiet(x ?? p?.x ?? 0, y ?? p?.gy ?? 0, z ?? p?.z ?? 0);
      this.h.quietWave();
      this.h.msg('Too loud — keep quiet!');
    }
  }

  /** True if survivor `p` is currently seated on an active `ride` step. */
  riding(p: Player): boolean {
    return this.rState === RIDE_ST.RUNNING && this.riders.has(p.id);
  }

  /** True while the Dream Wheel ride is in progress (keeps holdouts from finishing the step mid-orbit). */
  rideRunning(): boolean {
    return this.rState === RIDE_ST.RUNNING;
  }

  private canBoard(q: Player): boolean {
    return q.st === PSTATE.ALIVE && !q.pinned && q.kdT <= 0 && q.mount < 0 && !this.h.benched(q);
  }

  private onBoardingZone(q: Player, s: Step, r: RideDef): boolean {
    if (s.area && this.h.L.inRect(q.x, q.gy, q.z, s.area)) return true;
    return (
      Math.hypot(q.x - r.cx, q.z - r.cz) <= RIDE.boardRadius &&
      Math.abs(q.gy - (r.hubY - r.r)) <= REACH_DY * 2
    );
  }

  private rideDeck(s: Step, r: RideDef): Pos3 {
    if (s.area) {
      const a = s.area,
        lv = a.lv ?? 0,
        y = lv * STOREY,
        cx = ((a.x0 + a.x1 + 1) / 2) * TILE,
        cz = ((a.z0 + a.z1 + 1) / 2) * TILE;
      let best: Pos3 | null = null,
        bestD = Infinity;
      for (let tz = a.z0; tz <= a.z1; tz++)
        for (let tx = a.x0; tx <= a.x1; tx++) {
          if (this.h.L.solidAt(tx, tz, this.h.doors, lv)) continue;
          const c = this.h.L.centre(this.h.L.node(tx, tz, lv)),
            d = Math.hypot(c.x - cx, c.z - cz);
          if (d < bestD) {
            bestD = d;
            best = c;
          }
        }
      return best ?? this.h.openSpot(cx, y, cz);
    }
    return this.h.openSpot(r.cx, Math.max(0, r.hubY - r.r), r.cz);
  }

  /** Start a `ride` step when a survivor presses E on its switch (`Room.onUse`). */
  startRide(p: Player, s: Step): void {
    if (s.kind !== 'ride' || !s.ride || this.rState !== RIDE_ST.IDLE) return;
    if (s.target !== undefined) this.h.take(s.target);
    this.rState = RIDE_ST.RUNNING;
    this.rT = 0;
    this.rAng = 0;
    this.rCueSent = false;
    this.rStep = s;
    this.riders.clear();
    const r = s.ride;
    const stand = this.h.standing().filter((q) => !this.h.benched(q));
    let seat = 0;
    if (this.canBoard(p)) {
      if (this.carrying(p)) this.drop(p);
      this.riders.set(p.id, seat++);
    }
    for (const q of stand) {
      if (q.id === p.id || !this.canBoard(q)) continue;
      if (this.onBoardingZone(q, s, r)) {
        if (this.carrying(q)) this.drop(q);
        this.riders.set(q.id, seat++);
      }
    }
    ridePose(r, 0, this.rOut);
    for (const pid of this.riders.keys()) {
      const q = this.h.players.get(pid);
      if (q) this.h.holdPlayer(q, this.rOut.x, this.rOut.y, this.rOut.z);
    }
    if (s.hold && !this.h.holding) this.h.startHoldout(s);
    if (s.target !== undefined) this.h.events.push(['use', p?.id ?? 0, s.target]);
    this.h.msg(s.objective || 'Hold on until the ride finishes!');
  }

  private updateQuiet(dt: number): void {
    const s = this.h.activeStep;
    if (!s || s.kind !== 'quiet') {
      if (this.prevPos.size) this.prevPos.clear();
      return;
    }
    const stand = this.h.standing().filter((p) => !this.h.benched(p));
    const scale = stand.length > 0 ? 1 / Math.sqrt(stand.length) : 1;
    const seen = new Set<number>();
    let noisy = false;
    for (const p of stand) {
      seen.add(p.id);
      let pRate = 0;
      const prev = this.prevPos.get(p.id);
      if (prev && dt > 0 && !isCrouched(p) && !p.pinned) {
        const spd = Math.hypot(p.x - prev.x, p.z - prev.z) / dt;
        if (spd > QUIET.moveSpeed) pRate += QUIET.moveRate;
      }
      if (p.anim & ANIM.TORCH) pRate += QUIET.torchRate;
      if (pRate > 0) {
        noisy = true;
        this.addNoise(pRate * scale * dt, p.x, p.gy, p.z);
      }
      this.prevPos.set(p.id, { x: p.x, z: p.z });
    }
    for (const pid of this.prevPos.keys()) if (!seen.has(pid)) this.prevPos.delete(pid);
    if (
      !noisy &&
      this.qState === QUIET_ST.CALM &&
      this.h.time - this.qNoiseAt >= QUIET.decayDelay
    ) {
      this.qNoise = Math.max(0, this.qNoise - QUIET.decayRate * dt);
    }
    if (this.qState === QUIET_ST.TRIPPED) {
      this.qWaveT += dt;
      if (this.qWaveT >= QUIET.waveEvery) {
        this.qWaveT = 0;
        this.h.quietWave();
      }
    }
    if (s.area && stand.some((p) => this.h.L.inRect(p.x, p.gy, p.z, s.area!))) {
      this.h.finishStep();
    }
  }

  private updateRide(dt: number): void {
    const s = this.h.activeStep;
    if (!s || s.kind !== 'ride' || !s.ride || this.rState !== RIDE_ST.RUNNING) return;
    const r = s.ride;
    const dur = RIDE.duration;
    this.rT += dt;
    const prog = Math.min(1, this.rT / dur);
    this.rAng = prog * Math.PI * 2;
    if (prog <= RIDE.boardMaxProgress) {
      let seat = this.riders.size;
      for (const q of this.h.standing()) {
        if (this.riders.has(q.id) || !this.canBoard(q)) continue;
        if (this.onBoardingZone(q, s, r)) {
          if (this.carrying(q)) this.drop(q);
          this.riders.set(q.id, seat++);
        }
      }
    }
    ridePose(r, prog, this.rOut);
    for (const pid of this.riders.keys()) {
      const p = this.h.players.get(pid);
      if (!p || p.st !== PSTATE.ALIVE || p.pinned) {
        this.riders.delete(pid);
        if (p && p.st !== PSTATE.DEAD) {
          const deck = this.rideDeck(s, r);
          this.h.releasePlayer(p, deck.x, deck.y, deck.z);
        }
        continue;
      }
      this.h.holdPlayer(p, this.rOut.x, this.rOut.y, this.rOut.z);
    }
    if (!this.rCueSent && prog >= RIDE.cueRange[0] && prog <= RIDE.cueRange[1]) {
      this.rCueSent = true;
      if (s.rideCue?.length) {
        for (const [who, line] of s.rideCue) this.h.msg(`${who}: ${line}`);
      }
    }
    if (this.rT >= dur) {
      this.rState = RIDE_ST.DONE;
      const deck = this.rideDeck(s, r);
      for (const pid of this.riders.keys()) {
        const p = this.h.players.get(pid);
        if (p) this.h.releasePlayer(p, deck.x, deck.y, deck.z);
      }
      this.riders.clear();
      if (!this.h.holding) this.h.finishStep();
    }
  }
}
