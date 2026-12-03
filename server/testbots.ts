// Testing Room bot teammates (docs/testing-room.md): plain survivors the server drives itself, so one tester (or a
// scenario) can try rescues, helper rules and sheet clearing alone. A bot is a Player with no socket; it acts only
// through the same messages a client sends ('p' moves, 'f' shots, 'v' shoves, 'r' revives), so the room checks it
// exactly like a person. Modes: stand, follow WHO, shove [WHO], shoot [ZID | nearest], goto WHERE.
import {
  PLAYER,
  PSTATE,
  WEAPONS,
  ZSTATE,
  ZT,
  ZTYPES,
  LADDER_SPEED,
  zedHitSpheres,
} from '../shared/constants';
import { yawFromTo } from '../shared/geom';
import type { Room } from './room';
import type { Player, Zombie } from './types';
import type { GameEvent } from '../shared/protocol';
import { REACH_DY } from './tuning';

export type BotMode = 'stand' | 'follow' | 'shove' | 'shoot' | 'goto';
export const BOT_MODES: readonly BotMode[] = ['stand', 'follow', 'shove', 'shoot', 'goto'];

export interface Bot {
  p: Player;
  mode: BotMode;
  /** follow / shove: the survivor (id, 0 = anyone who needs it); shoot: the zombie (id, 0 = nearest). */
  who: number;
  /** goto: where (metres, y = floor height). */
  goal: { x: number; y: number; z: number } | null;
  /** Weapon it fires (WEAPONS index); dev rooms accept weapons never picked up. */
  weapon: number;
  /** An idle bench bot (survivors N): sealed away, never targeted, never acts. */
  bench: boolean;
  nextShot: number;
  nextShove: number;
  nextRevive: number;
  /** Walk field toward its current goal node, the node, and when it was worked out. */
  field: Int16Array | null;
  fieldNode: number;
  fieldAt: number;
  /**
   * What a client does to itself on the server's say-so, done here for the bot (botPush): knockback velocity ('kb',
   * easing out as main.ts updateMe does) and a pull toward (pullX, pullZ) at pullV m/s for pullT s ('pull').
   */
  kx: number;
  kz: number;
  pullX: number;
  pullZ: number;
  pullV: number;
  pullT: number;
}

/** A socket that never sends: the room skips sockets that are not open. */
export const NO_SOCKET = { readyState: 3, send() {}, close() {}, terminate() {} };

export function newBot(p: Player, bench: boolean): Bot {
  return {
    p,
    mode: 'stand',
    who: 0,
    goal: null,
    weapon: WEAPONS.findIndex((w) => w.id === 'rifle'),
    bench,
    nextShot: 0,
    nextShove: 0,
    nextRevive: 0,
    field: null,
    fieldNode: -1,
    fieldAt: -9,
    kx: 0,
    kz: 0,
    pullX: 0,
    pullZ: 0,
    pullV: 0,
    pullT: 0,
  };
}

/** A room event aimed at bot `b`'s client: 'kb' and 'pull' move it (botPush), as they would a person's client. */
export function botEvent(b: Bot, ev: GameEvent): void {
  if (ev[0] === 'kb') {
    b.kx = ev[2];
    b.kz = ev[3];
  } else if (ev[0] === 'pull') {
    b.pullX = ev[2];
    b.pullZ = ev[3];
    b.pullV = ev[4];
    b.pullT = ev[5];
  }
}

/**
 * Knockback and a pull move the bot (a person's client does this in main.ts updateMe and sends where it ended up),
 * knocked flat or not; held or not standing, they stop. True if it moved (the step's 'p' already went out).
 */
function botPush(room: Room, b: Bot, dt: number): boolean {
  const p = b.p;
  if (p.st !== PSTATE.ALIVE || p.pinned || p.mount >= 0) {
    b.kx = b.kz = 0;
    b.pullT = 0;
    return false;
  }
  let vx = b.kx,
    vz = b.kz;
  if (b.pullT > 0) {
    b.pullT = Math.max(0, b.pullT - dt);
    const dx = b.pullX - p.x,
      dz = b.pullZ - p.z,
      d = Math.hypot(dx, dz);
    if (d > 0.3) {
      vx += (dx / d) * b.pullV;
      vz += (dz / d) * b.pullV;
    }
  }
  const ease = Math.max(0, 1 - dt * 5);
  b.kx *= ease;
  b.kz *= ease;
  if (Math.abs(b.kx) + Math.abs(b.kz) < 0.05) b.kx = b.kz = 0;
  if (Math.hypot(vx, vz) * dt < 1e-4) return false;
  tmp.x = p.x;
  tmp.y = p.gy;
  tmp.z = p.z;
  room.L.moveSlide(tmp, vx * dt, vz * dt, PLAYER.radius, room.doors);
  send(room, p, tmp.x, tmp.y, tmp.z, p.ry);
  return true;
}

const tmp = { x: 0, y: 0, z: 0 };

/** One fixed step of bot `b` (before the room's own step). */
export function botStep(room: Room, b: Bot, dt: number): void {
  const p = b.p;
  if (b.bench) return;
  // Shoved about by the world first (knocked flat too); it walks again once that has eased off.
  if (botPush(room, b, dt) && (b.kx || b.kz || b.pullT > 0)) return;
  if (p.st !== PSTATE.ALIVE || p.pinned || p.kdT > 0) return;
  const mates = [...room.players.values()].filter((q) => q !== p && !room.sandbox?.isBench(q));
  // Anyone may help a downed teammate up who is right there (all modes but stand).
  if (b.mode !== 'stand') {
    const down = mates.find(
      (q) =>
        q.st === PSTATE.DOWN &&
        Math.hypot(q.x - p.x, q.z - p.z) < PLAYER.useRange &&
        Math.abs(q.gy - p.gy) < REACH_DY,
    );
    if (down && room.time >= b.nextRevive) {
      b.nextRevive = room.time + 1;
      room.onMessage(p, { t: 'r', id: down.id });
    }
    if (down || p.reviving) {
      if (down) face(room, b, down.x, down.z);
      return;
    }
  }
  switch (b.mode) {
    case 'stand':
      return;
    case 'goto':
      if (b.goal) walk(room, b, b.goal, 0.4, dt);
      return;
    case 'follow': {
      const q = room.players.get(b.who) ?? mates.find((m) => !b.who && m.st !== PSTATE.DEAD);
      if (q) walk(room, b, { x: q.x, y: q.gy, z: q.z }, 2.2, dt);
      return;
    }
    case 'shove': {
      // A held or sheeted teammate (the named one, else anyone): a pinning Charger is shoved itself (it counts toward
      // CHARGER.pinBreakDmg), a lasso or a rider by shoving the teammate, a sheet the same way.
      const q = b.who
        ? room.players.get(b.who)
        : mates.find((m) => m.st === PSTATE.ALIVE && (m.pinned || m.sheetT > 0));
      if (!q || q.st !== PSTATE.ALIVE || !(q.pinned || q.sheetT > 0)) {
        if (q) walk(room, b, { x: q.x, y: q.gy, z: q.z }, 2.2, dt);
        return;
      }
      const cap = q.pinned ? room.zombies.get(q.pinned) : undefined;
      const aim =
        cap && cap.type === ZT.CHARGER && cap.st === ZSTATE.PIN
          ? { x: cap.x, y: cap.y, z: cap.z, r: ZTYPES[cap.type].radius }
          : { x: q.x, y: q.gy, z: q.z, r: PLAYER.radius };
      const d = Math.hypot(aim.x - p.x, aim.z - p.z);
      if (d > PLAYER.shoveRange + aim.r - 0.5) {
        walk(room, b, aim, PLAYER.shoveRange + aim.r - 0.7, dt);
        return;
      }
      face(room, b, aim.x, aim.z);
      if (room.time >= b.nextShove) {
        b.nextShove = room.time + 0.6;
        room.onMessage(p, { t: 'v' });
      }
      return;
    }
    case 'shoot': {
      const z = pickZombie(room, b);
      if (!z) return;
      const hs = zedHitSpheres(z.type, z.st),
        aimY = z.y + hs.bodyY;
      face(room, b, z.x, z.z);
      const w = WEAPONS[b.weapon];
      if (room.time < b.nextShot) return;
      b.nextShot = room.time + w.rate;
      room.onMessage(p, { t: 'f', w: b.weapon, h: [[z.id, w.pellets, 0]], e: [z.x, aimY, z.z] });
      return;
    }
  }
}

/** The zombie a shooting bot aims at: its named one, else the nearest live one it can see within its weapon's range. */
function pickZombie(room: Room, b: Bot): Zombie | null {
  const p = b.p,
    range = WEAPONS[b.weapon].range;
  if (b.who) {
    const z = room.zombies.get(b.who);
    return z && seen(room, p, z) ? z : null;
  }
  let best: Zombie | null = null,
    bd = range;
  for (const z of room.zombies.values()) {
    const d = Math.hypot(z.x - p.x, z.z - p.z, z.y - p.gy);
    if (d < bd && seen(room, p, z)) {
      bd = d;
      best = z;
    }
  }
  return best;
}
const seen = (room: Room, p: Player, z: Zombie) =>
  z.hp > 0 && room.sight(p.x, p.gy, p.z, z.x, z.y, z.z);

/** Turn to face (x, z) (sends the position message, so the server knows which way it faces). */
function face(room: Room, b: Bot, x: number, z: number): void {
  const p = b.p;
  send(room, p, p.x, p.y, p.z, yawFromTo(p.x, p.z, x, z));
}
function send(room: Room, p: Player, x: number, y: number, z: number, ry: number): void {
  room.onMessage(p, { t: 'p', x, y, z, ry, rx: 0, w: p.w, a: 0 });
}

/** Walk toward `to` along the walk graph until within `near` m (straight in once on the same tile). */
function walk(
  room: Room,
  b: Bot,
  to: { x: number; y: number; z: number },
  near: number,
  dt: number,
): void {
  const p = b.p,
    L = room.L,
    d = Math.hypot(to.x - p.x, to.z - p.z);
  if (d <= near && Math.abs(to.y - p.gy) < REACH_DY) {
    face(room, b, to.x, to.z);
    return;
  }
  const goal = L.nodeAt(to.x, to.y, to.z),
    here = p.node;
  if (goal !== b.fieldNode || room.time - b.fieldAt > 0.5 || !b.field) {
    b.field = L.distanceField([goal], room.doors, b.field ?? undefined);
    b.fieldNode = goal;
    b.fieldAt = room.time;
  }
  let tx = to.x,
    tz = to.z;
  if (here !== goal) {
    // The neighbour nearest the goal (4-way graph), aimed at its centre.
    let best = -1,
      bv = b.field[here] ?? 32767;
    for (let k = 0; k < 4; k++) {
      const n = L.adj[here * 4 + k];
      if (n >= 0 && !L.blocked(n, room.doors) && b.field[n] < bv) {
        bv = b.field[n];
        best = n;
      }
    }
    if (best >= 0) {
      const c = L.centre(best);
      tx = c.x;
      tz = c.z;
    }
  }
  const dx = tx - p.x,
    dz = tz - p.z,
    dd = Math.hypot(dx, dz);
  if (dd < 1e-3) return;
  const step = Math.min(dd, PLAYER.speed * dt * L.speedAt(p.x, p.gy, p.z, LADDER_SPEED));
  tmp.x = p.x;
  tmp.y = p.gy;
  tmp.z = p.z;
  L.moveSlide(tmp, (dx / dd) * step, (dz / dd) * step, PLAYER.radius, room.doors);
  send(room, p, tmp.x, tmp.y, tmp.z, yawFromTo(p.x, p.z, to.x, to.z));
}
