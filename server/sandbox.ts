// The Testing Room's command layer (docs/testing-room.md). One Sandbox per Testing Room (Room.sandbox), made only on a
// dev server (Room's constructor); every command a tester, a browser agent (window.__test) or a headless scenario
// (scripts/scenarios.ts) sends lands in `run`. It drives the real Room: spawning goes through Room.spawn, damage
// through damageZombie, bots through the client messages. It also owns the room's clock (time scale, pause,
// single-step), records every event, and holds the per-zombie freezes and forced targets and per-survivor god mode
// that the hooks in room.ts read.
import {
  ZTYPES,
  ZT,
  ZSTATE,
  WEAPONS,
  MEDS,
  ARMOR,
  THROW_MAX,
  MAX_PLAYERS,
  DROOLER,
  TICK_HZ,
  SNAP_EVERY,
  DIFFICULTIES,
  medIndex,
  isSignature,
  type DifficultyId,
} from '../shared/constants';
import { BOSS_TYPE, type BossId } from '../shared/bosses';
import { BAYS, BENCH, HUB, RACK, TEST_QUESTS, bayById, spotM } from '../shared/testroom';
import {
  COMMANDS,
  DSHAPE,
  argValue,
  parseLine,
  type ArgValue,
  type Command,
} from '../shared/testcmd';
import type { ClientMsg, GameEvent, ServerMsg } from '../shared/protocol';
import { cellOf } from '../shared/level';
import { yawFromTo, fwdX, fwdZ } from '../shared/geom';
import { HORDE, r2 } from './tuning';
import {
  BOT_MODES,
  NO_SOCKET,
  botEvent,
  botStep,
  newBot,
  type Bot,
  type BotMode,
} from './testbots';
import type { Room } from './room';
import type { Player, Zombie } from './types';
import { zombieAux } from './types';

/** A recorded event: room time, fixed-step count, the event. */
export interface Recorded {
  t: number;
  k: number;
  ev: GameEvent;
}
type Pos = { x: number; y: number; z: number; yaw?: number };
/** A command's result, or a refusal (thrown as CmdError). */
class CmdError extends Error {}
const fail = (msg: string): never => {
  throw new CmdError(msg);
};
const RECORD_MAX = 20000;

/**
 * Push a debug shape for the Testing Room overlay (client/src/testoverlay.ts): a no-op unless `h` is a Testing Room
 * with its overlay on, so boss modules and room code may call it freely (pass `this` / the BossHost). Kinds and
 * data layouts: shared/testcmd.ts DSHAPE. A shape with the same `key` replaces the last one.
 */
export function debugShape(
  h: { events: GameEvent[] },
  key: string,
  kind: number,
  data: number[],
  color = 0xffffff,
  ttl = 0.5,
): void {
  const sb = (h as { sandbox?: Sandbox | null }).sandbox;
  if (!sb?.overlay) return;
  h.events.push(['dshape', key, kind, data.map(r2), color, ttl]);
}

export class Sandbox {
  // ---- clock
  scale = 1;
  paused = false;
  private pending = 0;
  private acc = 0;
  private realTicks = 0;
  /** Fixed steps run so far. */ steps_ = 0;
  // ---- hooks read by room.ts
  aiFrozen = false;
  private frozenIds = new Set<number>();
  private forced = new Map<number, number>();
  private gods = new Set<number>();
  // ---- bots, overlay, recording
  readonly bots = new Map<number, Bot>();
  overlay = false;
  readonly log: Recorded[] = [];
  private logArr: GameEvent[] | null = null;
  private logAt = 0;

  constructor(private readonly room: Room) {}

  // ------------------------------------------------------------------ room hooks
  /** Fixed steps to run this tick (Room.tick). */
  steps(): number {
    this.realTicks++;
    // Burst rooms never go by themselves here: all duds until a 'trigger burst N mode=...' arms one (kept across resets).
    if (this.realTicks === 1)
      for (let i = 0; i < (this.room.L.def.bursts?.length ?? 0); i++)
        this.room.bursts.setForce(i, 'dud');
    if (this.paused) {
      const n = this.pending;
      this.pending = 0;
      return n;
    }
    this.acc += this.scale;
    const n = Math.floor(this.acc);
    this.acc -= n;
    return Math.min(n, 8);
  }
  /** A snapshot goes out this tick (real-time cadence, whatever the time scale). */
  snapDue(): boolean {
    return this.realTicks % SNAP_EVERY === 0;
  }
  /** Before each fixed step: bots act. */
  preStep(dt: number): void {
    this.steps_++;
    for (const b of this.bots.values()) botStep(this.room, b, dt);
    if (this.overlay && this.steps_ % 6 === 0) this.shapes();
  }
  /** After each fixed step (and before a snapshot clears them): copy new room events into the log. */
  record(): void {
    const evs = this.room.events;
    if (evs !== this.logArr) {
      this.logArr = evs;
      this.logAt = 0;
    }
    for (; this.logAt < evs.length; this.logAt++) {
      const ev = evs[this.logAt];
      this.log.push({ t: r2(this.room.time), k: this.steps_, ev });
      // A knockback or pull aimed at a bot: it has no client to apply it, so the bot does (testbots.ts botPush).
      if ((ev[0] === 'kb' || ev[0] === 'pull') && this.bots.size) {
        const b = this.bots.get(ev[1]);
        if (b) botEvent(b, ev);
      }
    }
    if (this.log.length > RECORD_MAX) this.log.splice(0, this.log.length - RECORD_MAX);
  }
  /** Zombie `z` skips its AI this step (AI freeze). */
  frozen(z: Zombie): boolean {
    return this.aiFrozen || this.frozenIds.has(z.id);
  }
  /** Survivors `z` may pick as a target: never a bench bot; only its forced target while that one is up. */
  targets(z: Zombie, players: Player[]): Player[] {
    const f = this.forced.get(z.id);
    if (f !== undefined) {
      const p = players.find((q) => q.id === f);
      if (p) return [p];
    }
    return this.bench.size ? players.filter((p) => !this.bench.has(p.id)) : players;
  }
  /** A piece `child` split off `parent` keeps its per-spawn freeze and forced target. */
  inherit(child: Zombie, parent: Zombie): void {
    if (this.frozenIds.has(parent.id)) this.frozenIds.add(child.id);
    const f = this.forced.get(parent.id);
    if (f !== undefined) {
      this.forced.set(child.id, f);
      child.target = f;
    }
  }
  /** Zombie `z`'s forced target ('spawn ... target=WHO') if it is among `players`; else null. */
  forcedOf(z: Zombie, players: Player[]): Player | null {
    const f = this.forced.get(z.id);
    return f === undefined ? null : (players.find((q) => q.id === f) ?? null);
  }
  isGod(p: Player): boolean {
    return this.gods.has(p.id) || this.bench.has(p.id);
  }
  isBench(p: Player): boolean {
    return this.bench.has(p.id);
  }
  private get bench(): Set<number> {
    const s = new Set<number>();
    for (const b of this.bots.values()) if (b.bench) s.add(b.p.id);
    return s;
  }

  // ------------------------------------------------------------------ entry points
  /** A client's 'sbx' message: run it and say how it went. */
  handle(from: Player, m: Extract<ClientMsg, { t: 'sbx' }>): ServerMsg {
    const id = typeof m.id === 'number' ? m.id : 0;
    let c: Command | null = null;
    if (typeof m.line === 'string') c = parseLine(m.line.slice(0, 300));
    else if (typeof m.cmd === 'string') {
      // window.__test / __test.call: strings are read as the console reads a token ('107,40' is metres, 'on' is true).
      const val = (v: unknown): ArgValue => (typeof v === 'string' ? argValue(v) : (v as ArgValue));
      const opt: Record<string, ArgValue> = {};
      if (m.opt && typeof m.opt === 'object')
        for (const [k, v] of Object.entries(m.opt)) opt[k.toLowerCase()] = val(v);
      c = { cmd: m.cmd.toLowerCase(), pos: Array.isArray(m.pos) ? m.pos.map(val) : [], opt };
    }
    if (!c) return { t: 'sbx', id, ok: false, err: 'Empty command' };
    try {
      return { t: 'sbx', id, ok: true, out: this.run(c, from) };
    } catch (e) {
      if (e instanceof CmdError) return { t: 'sbx', id, ok: false, err: e.message };
      console.error('[testing room]', e);
      return { t: 'sbx', id, ok: false, err: `Error: ${(e as Error).message}` };
    }
  }
  /** Run a console line (headless scenarios); throws on a refused command. */
  line(text: string, from: Player | null = null): unknown {
    const c = parseLine(text);
    if (!c) fail('Empty command');
    return this.run(c!, from);
  }
  /** Run a command. `from`: who sent it (null: a script; 'me' is then the first survivor who is not a bot). */
  run(c: Command, from: Player | null): unknown {
    const fn = (
      this.cmds as Record<string, ((c: Command, from: Player | null) => unknown) | undefined>
    )[c.cmd];
    if (!fn || !(c.cmd in COMMANDS)) fail(`Unknown command '${c.cmd}' (try help)`);
    return fn!.call(this, c, from);
  }

  // ------------------------------------------------------------------ argument helpers
  /** The issuing survivor, else the first real one. */
  private me(from: Player | null): Player | null {
    if (from) return from;
    for (const p of this.room.players.values()) if (!this.bots.has(p.id)) return p;
    return null;
  }
  /** Survivors named by `v` (me, all, a name, an id). */
  private who(v: ArgValue | undefined, from: Player | null): Player[] {
    const all = [...this.room.players.values()];
    if (v === undefined || v === 'me') {
      const m = this.me(from);
      return m ? [m] : fail('No survivor to act on');
    }
    if (v === 'all') return all.filter((p) => !this.isBench(p));
    if (typeof v === 'number') {
      const p = this.room.players.get(v);
      return p ? [p] : fail(`No survivor ${v}`);
    }
    const name = String(v).toLowerCase(),
      p = all.find((q) => q.name.toLowerCase() === name);
    return p ? [p] : fail(`No survivor '${v}'`);
  }
  private one(v: ArgValue | undefined, from: Player | null): Player {
    return this.who(v, from)[0];
  }
  /** A place: a bay (its default spawn spot, or `bay.stand` / `bay.cam`), `ahead`, a survivor, or metres. `kind` picks a bay's default spot. */
  private where(
    v: ArgValue | undefined,
    from: Player | null,
    kind: 'at' | 'stand',
    ahead = 8,
  ): Pos {
    const L = this.room.L;
    const me = this.me(from);
    if (v === undefined || v === 'ahead') {
      if (!me) return { ...spotM(HUB.at) };
      const x = me.x + fwdX(me.ry) * ahead,
        z = me.z + fwdZ(me.ry) * ahead;
      return { x, y: me.gy, z };
    }
    if (Array.isArray(v)) {
      if (v.length === 3) return { x: v[0], y: v[1], z: v[2] };
      if (v.length !== 2) fail('A position is x,z or x,y,z (metres)');
      const y = me ? me.gy : 0,
        n = L.nodeAt(v[0], y, v[1]);
      return {
        x: v[0],
        y:
          L.inBounds(cellOf(v[0]), cellOf(v[1])) && !L.blocked(n, this.room.doors)
            ? L.heightAt(n, v[0], v[1])
            : y,
        z: v[1],
      };
    }
    if (typeof v === 'string') {
      const [id, part] = v.toLowerCase().split('.');
      const bay = bayById(id);
      if (bay) {
        const k = part === 'cam' ? 'cam' : part === 'stand' ? 'stand' : part === 'at' ? 'at' : kind;
        if (k === 'cam') return { ...spotM(bay.cam.at), yaw: bay.cam.yaw };
        const s = spotM(bay[k]),
          t = spotM(k === 'stand' ? bay.at : bay.stand);
        return { ...s, yaw: yawFromTo(s.x, s.z, t.x, t.z) };
      }
    }
    if (typeof v === 'boolean') fail(`Not a place: ${v}`);
    const p = this.one(v, from);
    return { x: p.x, y: p.gy, z: p.z, yaw: p.ry };
  }
  private zType(v: ArgValue | undefined): number {
    if (typeof v === 'number' && ZTYPES[v]) return v;
    const s = String(v ?? '').toLowerCase();
    if (s in BOSS_TYPE) return BOSS_TYPE[s as BossId];
    const i = ZTYPES.findIndex((t) => t.id.toLowerCase() === s);
    return i >= 0 ? i : fail(`Unknown zombie type '${v}' (${ZTYPES.map((t) => t.id).join(', ')})`);
  }
  private flag(c: Command, name: string): boolean {
    return c.pos.includes(name) || c.opt[name] === true;
  }
  private num(v: ArgValue | undefined, def: number): number {
    return typeof v === 'number' && Number.isFinite(v) ? v : def;
  }

  // ------------------------------------------------------------------ commands (shared/testcmd.ts COMMANDS)
  private cmds = {
    help(this: Sandbox, c: Command) {
      const k = c.pos[0] === undefined ? '' : String(c.pos[0]);
      if (k) {
        const d = COMMANDS[k];
        return d ? { msg: `${d.use} — ${d.help}` } : fail(`Unknown command '${k}'`);
      }
      return {
        msg: Object.values(COMMANDS)
          .map((d) => d.use)
          .join('\n'),
        commands: COMMANDS,
      };
    },
    bays(this: Sandbox) {
      const bays = [HUB, ...BAYS].map((b) => ({
        id: b.id,
        name: b.name,
        about: b.about,
        stand: spotM(b.stand),
        at: spotM(b.at),
        cam: { ...spotM(b.cam.at), yaw: r2(b.cam.yaw), pitch: b.cam.pitch },
      }));
      return { msg: bays.map((b) => `${b.id}: ${b.about}`).join('\n'), bays };
    },
    spawn(this: Sandbox, c: Command, from: Player | null) {
      const type = this.zType(c.pos[0]);
      const at = this.where(
        c.pos.find(
          (v, i) =>
            i > 0 && v !== 'asleep' && v !== 'awake' && v !== 'frozen' && typeof v !== 'number',
        ),
        from,
        'at',
        this.num(c.opt.ahead, 8),
      );
      const count = Math.max(
        1,
        Math.min(
          60,
          this.num(c.opt.count ?? c.pos.find((v, i) => i > 0 && typeof v === 'number'), 1),
        ),
      );
      const tgt = c.opt.target !== undefined ? this.one(c.opt.target, from) : null;
      const me = this.me(from),
        ids: number[] = [];
      for (let i = 0; i < count; i++) {
        // A ring around the spot for a crowd (1.3 m apart).
        const a = i * 2.4,
          r = i ? 1.3 * Math.sqrt(i) : 0;
        const zb = this.room.spawn(type, at.x + Math.cos(a) * r, at.y, at.z + Math.sin(a) * r);
        zb.dbg = true;
        zb.hold = 0;
        if (me) zb.ry = yawFromTo(zb.x, zb.z, me.x, me.z);
        if (type === ZT.WEEPER && !this.flag(c, 'awake')) {
          zb.sit = true;
          zb.st = ZSTATE.IDLE;
        } else if (this.flag(c, 'asleep')) {
          zb.dormant = true;
          zb.st = ZSTATE.IDLE;
        }
        if (this.flag(c, 'frozen')) this.frozenIds.add(zb.id);
        if (tgt) {
          this.forced.set(zb.id, tgt.id);
          zb.target = tgt.id;
        }
        if (isSignature(type)) this.room.events.push(['boss', type, zb.id]);
        ids.push(zb.id);
      }
      return { msg: `Spawned ${count} ${ZTYPES[type].id} (${ids.join(', ')})`, ids };
    },
    clear(this: Sandbox, c: Command) {
      const what = String(c.pos[0] ?? 'all');
      let n = 0;
      if (what === 'zombies' || what === 'all') {
        for (const z of [...this.room.zombies.values()]) {
          this.room.remove(z);
          n++;
        }
        this.frozenIds.clear();
        this.forced.clear();
      }
      if (what === 'hazards' || what === 'all') this.room.clearHazards();
      return { msg: `Cleared ${what} (${n} zombies)` };
    },
    reset(this: Sandbox) {
      this.room.reset(false);
      this.frozenIds.clear();
      this.forced.clear();
      this.rebench();
      return { msg: 'Room reset' };
    },
    god(this: Sandbox, c: Command, from: Player | null) {
      const on = c.pos[0] !== false;
      const ps = this.who(
        c.pos.find((v) => typeof v !== 'boolean'),
        from,
      );
      for (const p of ps) {
        if (on) this.gods.add(p.id);
        else this.gods.delete(p.id);
      }
      return { msg: `God mode ${on ? 'on' : 'off'}: ${ps.map((p) => p.name).join(', ')}` };
    },
    give(this: Sandbox, c: Command, from: Player | null) {
      const what = String(c.pos[0] ?? '').toLowerCase();
      const ps = this.who(c.pos[1], from);
      const list =
        what === 'kit'
          ? ['rifle', 'magnum', 'bat', 'medkit', 'armor', 'firebomb', 'rattle', 'ammo']
          : [what];
      for (const p of ps) for (const k of list) this.giveOne(p, k);
      return { msg: `Gave ${what} to ${ps.map((p) => p.name).join(', ')}` };
    },
    tp(this: Sandbox, c: Command, from: Player | null) {
      const at = this.where(c.pos[0], from, 'stand');
      const ps = this.who(c.pos[1], from);
      ps.forEach((p, i) =>
        this.room.teleport(p, at.x + (i % 2) * 0.9, at.y, at.z + (i >> 1) * 0.9, at.yaw ?? p.ry),
      );
      return { msg: `Teleported ${ps.map((p) => p.name).join(', ')}`, at };
    },
    hp(this: Sandbox, c: Command, from: Player | null) {
      const v = this.num(c.pos[0], NaN);
      if (!Number.isFinite(v)) fail('hp N [WHO] [z=ID]');
      if (c.opt.z !== undefined) {
        const z = this.room.zombies.get(this.num(c.opt.z, -1));
        if (!z) fail(`No zombie ${c.opt.z}`);
        z!.hp = Math.max(1, v);
        return { msg: `Zombie ${z!.id} hp ${z!.hp}` };
      }
      const ps = this.who(c.pos[1], from);
      for (const p of ps) this.room.setHealth(p, v);
      return { msg: `Health ${v}: ${ps.map((p) => p.name).join(', ')}` };
    },
    difficulty(this: Sandbox, c: Command) {
      const id = String(c.pos[0] ?? '').toLowerCase();
      if (!DIFFICULTIES.some((d) => d.id === id))
        fail(`Difficulty is one of ${DIFFICULTIES.map((d) => d.id).join(', ')}`);
      this.room.difficulty = id as DifficultyId;
      return { msg: `Difficulty ${id}` };
    },
    survivors(this: Sandbox, c: Command) {
      const want = Math.max(1, Math.min(MAX_PLAYERS, this.num(c.pos[0], NaN)));
      if (!Number.isFinite(want)) fail('survivors N');
      while (this.room.players.size < want) this.addBot('', true);
      for (const b of [...this.bots.values()])
        if (b.bench && this.room.players.size > want) this.removeBot(b);
      return {
        msg:
          `Team of ${this.room.players.size}` +
          (this.room.players.size > want
            ? ' (bench bots are all gone; remove bots or leave to shrink it)'
            : ''),
      };
    },
    horde(this: Sandbox, c: Command, from: Player | null) {
      const size = this.num(
        c.pos.find((v) => typeof v === 'number'),
        1,
      );
      const place = c.pos.find((v) => typeof v !== 'number');
      if (place === undefined) {
        this.room.horde(1, size);
        return { msg: `Horde x${size} queued` };
      }
      const at = this.where(place, from, 'at'),
        n = Math.round(size >= 3 ? size : size * (HORDE.base + HORDE.per * this.room.players.size));
      this.room.miniHorde(n, at.x, at.y, at.z);
      return { msg: `${n} walkers queued from ${String(place)}` };
    },
    trigger(this: Sandbox, c: Command, from: Player | null) {
      const kind = String(c.pos[0] ?? ''),
        id = c.pos[1];
      if (kind === 'trap') {
        const i = this.num(id, -1);
        if (!this.room.traps.devTrigger(i, from?.id ?? 0))
          fail(`Trap ${id} can't go off (spent, ringing, dark or no such trap)`);
        return { msg: `Trap ${i} set off` };
      }
      if (kind === 'burst') {
        const i = this.num(id, -1),
          mode = c.opt.mode;
        if (mode !== undefined) {
          const m =
            mode === 'auto'
              ? null
              : mode === 'fuse' || mode === 'behind' || mode === 'dud'
                ? mode
                : fail('mode is fuse, behind, dud or auto');
          if (!this.room.bursts.setForce(i, m)) fail(`No burst room ${id}`);
          return { msg: this.room.bursts.describe() };
        }
        if (!this.room.bursts.fire(i)) fail(`Burst room ${id} is spent or missing`);
        return { msg: `Burst room ${i} burst` };
      }
      if (kind === 'step' || kind === 'boss') {
        const boss = (kind === 'boss' ? id : c.opt.boss) as string | undefined;
        if (boss !== undefined && !(String(boss) in BOSS_TYPE))
          fail(`boss is one of ${Object.keys(BOSS_TYPE).join(', ')}`);
        const place = kind === 'boss' ? c.pos[2] : c.opt.at;
        const at = place !== undefined ? this.where(place, from, 'at') : null;
        this.room.runStep({
          ...(boss ? { boss: boss as BossId } : {}),
          ...(at ? { bossAt: { x: at.x, y: at.y, z: at.z } } : {}),
          brute: this.flag(c, 'brute'),
          horde: this.flag(c, 'horde'),
        });
        return { msg: `Step begun${boss ? ` with ${boss}` : ''}` };
      }
      if (kind === 'hide') {
        const z = this.room.hiders.place(this.num(id, -1)) ?? fail(`No hide spot ${id}`);
        z.dbg = true;
        return { msg: `Under-Bed ${z.id} under hide spot ${id}`, ids: [z.id] };
      }
      // Every hide spot rolled and filled as a real attempt's start would (UNDERBED pacing for this room's survivors and
      // difficulty), after clearing out any Under-Bed still under one.
      if (kind === 'hides') {
        const room = this.room;
        for (const z of [...room.zombies.values()])
          if (z.type === ZT.UNDERBED && z.keep) room.remove(z);
        const filled = room.hiders.reset(true),
          ids: number[] = [];
        for (const z of room.zombies.values())
          if (z.type === ZT.UNDERBED && z.keep) {
            z.dbg = true;
            ids.push(z.id);
          }
        return {
          msg: filled.length
            ? `Under-Beds under hide spots ${filled.join(', ')}`
            : 'No hide spot filled this roll',
          ids,
          hides: filled,
        };
      }
      return fail('trigger trap|burst|step|boss|hide ID|hides');
    },
    quest(this: Sandbox, c: Command) {
      // ('off' arrives as false: shared/testcmd.ts argValue reads on/off as booleans.)
      const kind = c.pos[0] === false ? 'off' : String(c.pos[0] ?? '');
      if (kind === 'off') {
        this.room.runQuest(0);
        return { msg: 'No quest step' };
      }
      const i =
        (TEST_QUESTS as Record<string, number>)[kind] ??
        fail('quest escort|carry|split|quiet|ride|off');
      this.room.runQuest(i);
      return { msg: `Quest step ${i} (${kind}) begun`, step: i };
    },
    hazard(this: Sandbox, c: Command, from: Player | null) {
      const kind = String(c.pos[0] ?? '');
      const at = this.where(c.pos[1], from, 'at');
      if (kind === 'goo') {
        this.room.addPuddle(
          at.x,
          at.y,
          at.z,
          this.num(c.opt.r, DROOLER.puddleR),
          this.num(c.opt.life, 30),
        );
        return { msg: 'Goo puddle' };
      }
      if (kind === 'fire') {
        const by = this.me(from) ?? fail('Fire needs a survivor to have thrown it');
        this.room.addFire(at.x, at.y, at.z, by);
        return { msg: 'Fire patch' };
      }
      return fail('hazard goo|fire [WHERE]');
    },
    freeze(this: Sandbox, c: Command) {
      const on = c.pos[0] !== false,
        ids = c.pos.filter((v): v is number => typeof v === 'number');
      // No ids: all AI. `freeze off` also lifts every per-zombie freeze ('spawn ... frozen', 'freeze on ZID').
      if (!ids.length) {
        this.aiFrozen = on;
        if (!on) this.frozenIds.clear();
        return { msg: `AI ${on ? 'frozen' : 'running'}` };
      }
      for (const i of ids) {
        if (on) this.frozenIds.add(i);
        else this.frozenIds.delete(i);
      }
      return { msg: `${on ? 'Froze' : 'Unfroze'} ${ids.join(', ')}` };
    },
    time(this: Sandbox, c: Command) {
      this.scale = Math.max(0.1, Math.min(4, this.num(c.pos[0], 1)));
      return { msg: `Time x${this.scale}` };
    },
    pause(this: Sandbox) {
      this.paused = true;
      return { msg: 'Paused' };
    },
    resume(this: Sandbox) {
      this.paused = false;
      this.pending = 0;
      return { msg: 'Running' };
    },
    tick(this: Sandbox, c: Command) {
      const n = Math.max(1, Math.min(TICK_HZ * 60, Math.round(this.num(c.pos[0], 1))));
      this.paused = true;
      this.pending += n;
      return { msg: `${n} step(s) queued (${r2(n / TICK_HZ)} s)` };
    },
    events(this: Sandbox, c: Command) {
      if (c.pos[0] === 'clear') {
        this.log.length = 0;
        return { msg: 'Event log cleared' };
      }
      const type = c.pos[0] === undefined ? '' : String(c.pos[0]);
      const since = this.num(c.opt.since, -1),
        limit = Math.max(1, Math.min(500, this.num(c.opt.limit, 50)));
      const out = this.query(type, since).slice(-limit);
      return {
        msg: out.map((e) => `${e.t.toFixed(2)} ${JSON.stringify(e.ev)}`).join('\n') || 'No events',
        events: out,
      };
    },
    state(this: Sandbox, c: Command) {
      const s = this.state(),
        what = String(c.pos[0] ?? 'all');
      if (what !== 'all' && what in s)
        return {
          msg: JSON.stringify((s as Record<string, unknown>)[what]),
          [what]: (s as Record<string, unknown>)[what],
        };
      return {
        msg: `t=${s.time} zombies ${s.zombies.length}, survivors ${s.players.length}, pins ${s.pins.length}${this.paused ? ', paused' : ''}`,
        ...s,
      };
    },
    bot(this: Sandbox, c: Command, from: Player | null) {
      const sub = String(c.pos[0] ?? '');
      if (sub === 'add') {
        if (this.room.players.size >= MAX_PLAYERS) fail(`Room is full (${MAX_PLAYERS})`);
        const isMode = (v: ArgValue | undefined) => BOT_MODES.includes(v as BotMode);
        const name = c.pos[1] !== undefined && !isMode(c.pos[1]) ? String(c.pos[1]) : '';
        const rest = name ? c.pos.slice(2) : c.pos.slice(1);
        const b = this.addBot(name, false);
        const me = this.me(from);
        if (me && me !== b.p)
          this.room.teleport(
            b.p,
            me.x + fwdX(me.ry + Math.PI / 2) * 1.2,
            me.gy,
            me.z + fwdZ(me.ry + Math.PI / 2) * 1.2,
            me.ry,
          );
        if (rest.length) this.setMode(b, rest, c, from);
        return { msg: `Bot ${b.p.name} (${b.p.id}) ${b.mode}`, id: b.p.id, name: b.p.name };
      }
      if (sub === 'remove') {
        const which = c.pos[1];
        const list =
          which === 'all'
            ? [...this.bots.values()].filter((b) => !b.bench)
            : [this.botOf(which, from)];
        for (const b of list) this.removeBot(b);
        return { msg: `Removed ${list.length} bot(s)` };
      }
      const b = this.botOf(c.pos[0], from);
      this.setMode(b, c.pos.slice(1), c, from);
      return { msg: `Bot ${b.p.name}: ${b.mode}${b.who ? ` ${b.who}` : ''}` };
    },
    overlay(this: Sandbox, c: Command) {
      this.overlay = c.pos[0] !== false;
      return { msg: `Overlay shapes ${this.overlay ? 'on' : 'off'}` };
    },
  };

  // ------------------------------------------------------------------ give
  private giveOne(p: Player, k: string): void {
    const room = this.room,
      pickup = room.L.def.pickups.find((q) => q.kind === k && RACK.includes(q.kind as never));
    const got = () => {
      if (pickup) room.events.push(['got', p.id, pickup.id]);
    };
    const mk = medIndex(k as never);
    if (mk >= 0) {
      p.meds[mk] = Math.min(MEDS[mk].max, p.meds[mk] + 1);
      got();
      return;
    }
    if (k === 'ammo') {
      got();
      return;
    }
    if (k === 'armor') {
      p.armor = ARMOR.max;
      got();
      return;
    }
    const wi = WEAPONS.findIndex((w) => w.id === k),
      w = WEAPONS[wi];
    if (!w || w.slot === 'mount')
      fail(
        `Can't give '${k}' (weapon ids: ${WEAPONS.filter((x) => x.slot !== 'mount')
          .map((x) => x.id)
          .join(', ')}; ammo, armor, kit, ${MEDS.map((m) => m.id).join(', ')})`,
      );
    if (w.slot === 'throw') {
      if (Object.values(p.thr).reduce((a, b) => a + b, 0) >= THROW_MAX)
        fail(`${p.name} carries ${THROW_MAX} throwables already`);
      p.thr[wi] = (p.thr[wi] ?? 0) + 1;
    } else if (w.slot === 'sidearm') p.sidearm = wi;
    else if (w.slot === 'melee') p.melee = wi;
    else p.primary = wi;
    if (pickup) got();
    else if (w.id === 'pistol') p.sidearm = 0;
  }

  // ------------------------------------------------------------------ bots
  addBot(name: string, bench: boolean): Bot {
    const p = this.room.addPlayer(NO_SOCKET as never, name ? name.slice(0, 14) : '');
    if (!p) fail(`Room is full (${MAX_PLAYERS})`);
    if (!name) p!.name = `${bench ? 'Bench' : 'Bot'} ${p!.id}`;
    const b = newBot(p!, bench);
    this.bots.set(p!.id, b);
    if (bench) {
      const s = spotM(BENCH);
      this.room.teleport(p!, s.x, s.y, s.z, 0);
    }
    return b;
  }
  removeBot(b: Bot): void {
    this.bots.delete(b.p.id);
    this.gods.delete(b.p.id);
    if (b.p.pinned) this.room.unpin(b.p);
    this.room.removePlayer(b.p);
  }
  /** Bench bots back in their closet (after a reset put everyone at the hub). */
  private rebench(): void {
    const s = spotM(BENCH);
    for (const b of this.bots.values()) if (b.bench) this.room.teleport(b.p, s.x, s.y, s.z, 0);
  }
  private botOf(v: ArgValue | undefined, from: Player | null): Bot {
    const p = this.one(v, from),
      b = this.bots.get(p.id);
    return b ?? fail(`${p.name} is not a bot`);
  }
  private setMode(b: Bot, args: ArgValue[], c: Command, from: Player | null): void {
    const mode = String(args[0] ?? 'stand') as BotMode;
    if (!BOT_MODES.includes(mode)) fail(`Bot modes: ${BOT_MODES.join(', ')}`);
    b.mode = mode;
    b.who = 0;
    b.goal = null;
    const arg = args[1];
    if (mode === 'follow' || mode === 'shove')
      b.who =
        arg === undefined
          ? mode === 'follow'
            ? (this.me(from)?.id ?? 0)
            : 0
          : this.one(arg, from).id;
    if (mode === 'shoot') b.who = typeof arg === 'number' ? arg : 0;
    if (mode === 'goto') b.goal = this.where(arg, from, 'stand');
    if (c.opt.weapon !== undefined) {
      const wi = WEAPONS.findIndex((w) => w.id === c.opt.weapon);
      if (
        wi < 0 ||
        WEAPONS[wi].slot === 'mount' ||
        WEAPONS[wi].slot === 'throw' ||
        WEAPONS[wi].blast
      )
        fail('weapon: a gun or close-in weapon id');
      b.weapon = wi;
    }
    if (mode === 'shoot') b.p.w = b.weapon;
  }

  // ------------------------------------------------------------------ queries
  /** Recorded events of `type` (all if empty) since room time `since`. */
  query(type = '', since = -1): Recorded[] {
    return this.log.filter((e) => (!type || e.ev[0] === type) && e.t > since);
  }
  /** Everything a test may want to look at, in plain numbers. */
  state() {
    const room = this.room;
    const zombies = [...room.zombies.values()].map((z) => ({
      id: z.id,
      type: ZTYPES[z.type].id,
      x: r2(z.x),
      y: r2(z.y),
      z: r2(z.z),
      ry: r2(z.ry),
      hp: Math.ceil(z.hp),
      st: z.st,
      aux: zombieAux(z),
      target: z.target,
      dormant: z.dormant,
      stun: r2(z.stun),
      pinT: r2(z.pinT),
      sit: z.sit,
      frozen: this.frozen(z),
      forced: this.forced.get(z.id) ?? 0,
    }));
    const players = [...room.players.values()].map((p) => {
      const b = this.bots.get(p.id);
      return {
        id: p.id,
        name: p.name,
        bot: b ? (b.bench ? 'bench' : b.mode) : '',
        x: r2(p.x),
        y: r2(p.gy),
        z: r2(p.z),
        ry: r2(p.ry),
        hp: Math.ceil(p.hp),
        st: p.st,
        pinned: p.pinned,
        kdT: r2(p.kdT),
        sheetT: r2(p.sheetT),
        status: room.statusOf(p),
        buzzT: r2(p.buzzT),
        god: this.isGod(p),
        w: p.w,
        primary: p.primary,
        sidearm: p.sidearm,
        melee: p.melee,
        meds: [...p.meds],
        armor: p.armor,
        mount: p.mount,
      };
    });
    const pins = [...room.players.values()]
      .filter((p) => p.pinned)
      .map((p) => ({
        pid: p.id,
        zid: p.pinned,
        type: ZTYPES[room.zombies.get(p.pinned)?.type ?? 0].id,
      }));
    return {
      time: r2(room.time),
      steps: this.steps_,
      scale: this.scale,
      paused: this.paused,
      aiFrozen: this.aiFrozen,
      difficulty: room.difficulty,
      doors: room.doors,
      zombies,
      players,
      pins,
      traps: room.traps.states(),
      bursts: room.bursts.liveRooms(),
      // Chapter 5 (docs/ch5-contract.md): the step in play, its SnapMsg.qx, the vehicles (SnapMsg.vh) and items delivered.
      quest: {
        step: room.questStep,
        kind: room.activeStep?.kind ?? '',
        qx: room.quests.snap() ?? [],
        vh: room.quests.vh() ?? [],
        delivered: room.quests.delivered,
      },
      /** Hide spots filled this attempt (Hiders: by 'trigger hides' or 'trigger hide ID'). */
      hides: room.hiders.filled(),
    };
  }

  // ------------------------------------------------------------------ overlay
  /** The server's own shapes: pin links and each special's or boss's line of sight to its target. */
  private shapes(): void {
    const room = this.room;
    for (const p of room.players.values()) {
      const z = p.pinned ? room.zombies.get(p.pinned) : undefined;
      if (z)
        debugShape(
          room,
          `pin${p.id}`,
          DSHAPE.SEG,
          [z.x, z.y + 1, z.z, p.x, p.gy + 1, p.z],
          0xff3b3b,
          0.3,
        );
    }
    for (const z of room.zombies.values()) {
      if (ZTYPES[z.type].common || z.dormant) continue;
      const t = room.target(z);
      if (!t) continue;
      const ok = room.sight(z.x, z.y, z.z, t.x, t.gy, t.z);
      debugShape(
        room,
        `los${z.id}`,
        DSHAPE.SEG,
        [z.x, z.y + 1.2, z.z, t.x, t.gy + 1.2, t.z],
        ok ? 0x5ff27a : 0xffa94d,
        0.3,
      );
    }
  }
}
