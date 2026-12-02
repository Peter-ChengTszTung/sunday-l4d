// Testing Room scenario kit (docs/testing-room.md, "Writing a scenario"). A scenario is a file in scripts/scenarios/
// that default-exports `scenario({...})` (or an array of them). The runner (scripts/scenarios.ts) gives each one a
// fresh Testing Room driven headless: no network, Math.random seeded, fixed 1/30 s steps, so a run is repeatable.
// Everything goes through the real Room and the same command layer the console and window.__test use (`t.cmd`).
import { Room } from '../../server/room';
import type { Sandbox, Recorded } from '../../server/sandbox';
import type { Player, Zombie } from '../../server/types';
import { TICK_HZ, WEAPONS, ZTYPES, ZT } from '../../shared/constants';
import { TESTROOM_CH, bayById, spotM } from '../../shared/testroom';
import type { GameEvent, HitClaim } from '../../shared/protocol';

export interface Scenario {
  /** Unique id: `npm run test:scenarios -- NAME` runs just this one. */ name: string;
  /** One line: what it checks. */ about: string;
  /** RNG seed (default 1). */ seed?: number;
  /** Setup, steps and assertions. Throw (t.expect / t.fail) to fail. */ run(t: T): void;
}
export const scenario = (s: Scenario): Scenario => s;

export const DT = 1 / TICK_HZ;
/** A scenario failed: the runner prints the message. */
export class ScenarioFail extends Error {}

/** mulberry32: a small seeded RNG to stand in for Math.random. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const QUIET = { readyState: 3, send() {}, close() {}, terminate() {} };

/** What a scenario drives: one Testing Room with one tester ('Tester', `t.me`) at the hub. */
export class T {
  readonly room: Room;
  readonly sb: Sandbox;
  readonly me: Player;
  /** Notes printed with the result (t.log). */ readonly notes: string[] = [];

  constructor() {
    this.room = new Room('TEST', TESTROOM_CH, true, -1, false);
    this.room.destroy(); // no timer: the scenario steps it
    if (!this.room.sandbox) throw new Error('the Testing Room did not get its sandbox');
    this.sb = this.room.sandbox;
    this.me = this.room.addPlayer(QUIET as never, 'Tester')!;
    this.ticks(2);
  }

  // ---- commands and time
  /** Run a console command ('spawn charger corridor'); returns its result (`ids` for spawns...). Throws if refused. */
  cmd(line: string, from: Player | null = this.me): any {
    return this.sb.line(line, from);
  }
  /** Spawn and return the zombies ('charger corridor frozen'). */
  spawn(args: string): Zombie[] {
    return (this.cmd(`spawn ${args}`).ids as number[]).map((id) => this.room.zombies.get(id)!);
  }
  /** Step the world n fixed ticks (1/30 s each). */
  ticks(n = 1): void {
    for (let i = 0; i < n; i++) this.room.tick(DT);
  }
  /** Step the world `secs` seconds. */
  run(secs: number): void {
    this.ticks(Math.round(secs * TICK_HZ));
  }
  /** Step until `pred` holds (checked after every tick); fails after `maxSecs`. Returns the seconds it took. */
  until(pred: () => boolean, maxSecs: number, what: string): number {
    const n = Math.round(maxSecs * TICK_HZ);
    for (let i = 0; i <= n; i++) {
      if (pred()) return i / TICK_HZ;
      this.ticks(1);
    }
    return this.fail(`timed out after ${maxSecs} s waiting for: ${what}`);
  }
  get time(): number {
    return this.room.time;
  }

  // ---- looking
  state() {
    return this.sb.state();
  }
  zombie(id: number): Zombie | undefined {
    return this.room.zombies.get(id);
  }
  /** Live zombies of a type id ('charger'). */
  zombies(type?: string): Zombie[] {
    return [...this.room.zombies.values()].filter((z) => !type || ZTYPES[z.type].id === type);
  }
  player(name: string): Player {
    const p = [...this.room.players.values()].find((q) => q.name === name);
    return p ?? this.fail(`no player ${name}`);
  }
  /** Recorded events of `type` since room time `since` (default: all). */
  events(type = '', since = -1): GameEvent[] {
    return this.sb.query(type, since).map((r: Recorded) => r.ev);
  }
  /** A bay spot in metres: 'corridor' (its spawn spot), 'corridor.stand', 'corridor.cam'. */
  spot(where: string): { x: number; y: number; z: number } {
    const [id, part] = where.split('.'),
      b = bayById(id) ?? this.fail(`no bay ${id}`);
    return spotM(part === 'stand' ? b.stand : part === 'cam' ? b.cam.at : b.at);
  }

  // ---- acting as a survivor (the same messages a client sends)
  /** Face (x, z) (a 'p' message from where they stand). */
  face(p: Player, x: number, z: number): void {
    this.room.onMessage(p, {
      t: 'p',
      x: p.x,
      y: p.y,
      z: p.z,
      ry: Math.atan2(p.x - x, p.z - z),
      rx: 0,
      w: p.w,
      a: 0,
    });
  }
  /** Fire weapon `w` (id, default rifle) at zombie `z`: `hits` body hits (default the weapon's pellets), or a head shot, or a boss part. */
  fire(
    p: Player,
    z: Zombie,
    o: { w?: string; head?: boolean; part?: number; hits?: number } = {},
  ): void {
    const wi = WEAPONS.findIndex((w) => w.id === (o.w ?? 'rifle')),
      n = o.hits ?? WEAPONS[wi].pellets;
    const claim: HitClaim = o.part ? [z.id, n, 0, o.part] : o.head ? [z.id, 0, n] : [z.id, n, 0];
    this.room.onMessage(p, { t: 'f', w: wi, h: [claim], e: [z.x, z.y + 1, z.z] });
  }
  /** Fire with nothing claimed, the bullet stopping at (x, y, z) (a trap, a wall). */
  fireAt(p: Player, x: number, y: number, z: number, w = 'pistol'): void {
    this.room.onMessage(p, {
      t: 'f',
      w: WEAPONS.findIndex((q) => q.id === w),
      h: [],
      e: [x, y, z],
    });
  }
  shove(p: Player): void {
    this.room.onMessage(p, { t: 'v' });
  }

  // ---- asserting
  expect(cond: unknown, msg: string): void {
    if (!cond) this.fail(msg);
  }
  eq<V>(got: V, want: V, msg: string): void {
    if (got !== want) this.fail(`${msg}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
  }
  fail(msg: string): never {
    throw new ScenarioFail(msg);
  }
  log(msg: string): void {
    this.notes.push(msg);
  }
}

export { ZT };
