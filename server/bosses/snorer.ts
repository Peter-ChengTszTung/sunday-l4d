// The Snorer (打呼大王), chapter 5's signature boss: Big Lou, a long-haul trucker asleep on his mattress across the
// Maple Tunnel's east mouth. The boss agent owns this file. docs/ch5-contract.md, docs/boss-contract.md; design: the
// 打呼大王 card in docs/new-chapters.zh-hant.html, docs/campaign2.md 5.15. Tuning and the full rules: shared/bosses.ts SNORER.
//
// He never walks: the fight is pushing up the tube against his snore. Acts (aux, BACT.snorer):
//   REST    between breaths (SNORER.rest s; + afterRoll after a roll). Get behind a car now.
//   EXHALE  the gust (SNORE_EXHALE): survivors in the gust zone with a clear knee-height line from his face are pushed
//           down the tube and, after SNORER.grace s in the open, knocked flat (SNORE_BLOWN + 'kd'). Cover is anything
//           that cuts that line (a car), exactly like the Bell Ringer's ring. It also wakes sleepers in the cars
//           (SNORE_WAKE).
//   INHALE  the nose bubble swells (SNORE_INHALE) and is a weak spot: no gust, the time to dash up to the next car.
//           SNORER.bubbleHp of bubble damage pops it (BUBBLE_HIT, BUBBLE_POP).
//   CHOKE   awake and spluttering for SNORER.choke s at SNORER.chokeMul x, or until his health reaches this phase's
//           floor, whichever is first.
//   ROLL    rolls to the next lane (SNORE_ROLL, SNORER.roll s), so the safe side of every car changes.
// The SNORER.rolls-th choke ends with him rolling off the mouth instead: he kills himself, dying() sends SNORE_OFF and
// the room opens Step.bossOpens. 0 health in that last choke does the same.
//
// Phases (floorOf): his health can't go below 1 - k / rolls of what he came with until roll k has begun, nor below
// SNORER.lastFloor until the last bubble has popped. So every fight has SNORER.rolls pops and rolls - 1 rolls, whatever
// the team: a lone survivor's 3600 health no longer runs out in the second choke.
//
// Anti-cheese (he can't reach anyone, so "stand out of range and plink" must not work): only survivors inside the
// gust zone hurt him. Out there damage is x SNORER.farMul (0) and a bubble claim is not a bubble hit; a feed line says
// why. The zone is also where the gust blows, so every point he can be hurt from is a point the gust can punish, and
// the only safe spots in it (behind cars) can't see the bubble over the car's roof. Asleep he takes SNORER.sleepMul x,
// so popping the bubble is the way to hurt him, and the phase floors keep the pop-roll loop going at any team size.
//
// Per tick: O(survivors) (one knee ray each during the exhale). Lanes and wake spots are worked out once, on the
// first tick (a dev spawn's facing is set after `spawn` runs).
import { PLAYER, PSTATE, TILE, ZSTATE, ZT, ZTYPES } from '../../shared/constants';
import { BACT, BFX, BPART, SNORER, bossParts, packAux, partWorld } from '../../shared/bosses';
import { DSHAPE } from '../../shared/testcmd';
import { debugShape } from '../sandbox';
import type { Player, Zombie } from '../types';
import type { BossDef, BossHost } from './types';
import { state } from './kit';

const A = BACT.snorer;
const R = ZTYPES[ZT.SNORER].radius;
/** Props sleepers doze in. */
const CARS = new Set(['car', 'van', 'truck', 'bus']);

interface Spot {
  x: number;
  y: number;
  z: number;
}
interface St {
  act: number;
  /** Seconds into the current act. */ t: number;
  /** This rest's length (s). */ restLen: number;
  /** Lanes, facing and wake spots are set (first tick). */ ready: boolean;
  /** The gust's way (his facing, fixed). */ yaw: number;
  lanes: Spot[];
  lane: number;
  /** Roll from / to. */ from: Spot;
  to: Spot;
  /** Bubble damage this inhale; bubbles popped. */ bubble: number;
  pops: number;
  /** Health at spawn; this choke has hit its phase's floor (it ends now). */ max: number;
  floored: boolean;
  /** Room time of the last "pop the bubble" feed line. */ floorAt: number;
  /** This exhale: seconds each survivor has spent in the open, who was knocked, who is being pushed. */
  open: Map<number, number>;
  blown: Set<number>;
  pushed: Set<number>;
  /** Next push refresh (s); push refreshes this exhale. */ refresh: number;
  gusts: number;
  /** Survivors already flattened by this roll. */ rolledOver: Set<number>;
  /** Spots beside the cars in front of him where sleepers climb out; ids of the commons he woke. */
  wakeSpots: Spot[];
  woke: number[];
  /** Room time of the last "too far" feed line. */ hintAt: number;
  /** Rolling off: the self-kill's damage goes through untouched. */ off: boolean;
}

const st = (z: Zombie): St => state<St>(z);
const P = { x: 0, y: 0, z: 0 };
const fwdX = (yaw: number): number => -Math.sin(yaw),
  fwdZ = (yaw: number): number => -Math.cos(yaw);
/** Right of facing (fx, fz) is (-fz, fx). */
const rightX = (yaw: number): number => Math.cos(yaw),
  rightZ = (yaw: number): number => -Math.sin(yaw);

function to(z: Zombie, s: St, act: number): void {
  s.act = act;
  s.t = 0;
  z.aux = packAux(act, 0);
}

/**
 * The health he can't be brought below now. A choke belongs to the phase it ends (pops - 1): phase k < rolls - 1 stops
 * at 1 - (k + 1) / rolls of his starting health; the last phase at SNORER.lastFloor asleep and at nothing once choking.
 */
function floorOf(s: St): number {
  const k = s.act === A.CHOKE ? s.pops - 1 : s.pops,
    last = SNORER.rolls - 1;
  if (k < last) return s.max * (1 - (k + 1) / SNORER.rolls);
  return s.act === A.CHOKE ? 0 : s.max * SNORER.lastFloor;
}

/** In the gust zone (= his reach): on his floor, from his back to gustRange ahead, within gustWide of his line. */
function inZone(z: Zombie, s: St, x: number, y: number, zz: number): boolean {
  if (Math.abs(y - z.y) > SNORER.floorDy) return false;
  const dx = x - z.x,
    dz = zz - z.z;
  const f = dx * fwdX(s.yaw) + dz * fwdZ(s.yaw),
    l = dx * rightX(s.yaw) + dz * rightZ(s.yaw);
  return f >= -R && f <= SNORER.gustRange + PLAYER.radius && Math.abs(l) <= SNORER.gustWide;
}

/** Where the gust (and the cover ray) starts: just in front of his face, on his floor. */
function face(z: Zombie, s: St): Spot {
  const d = R + 0.2;
  return { x: z.x + fwdX(s.yaw) * d, y: z.y, z: z.z + fwdZ(s.yaw) * d };
}

/** Out in the open: in the zone with nothing cutting the knee-height line from his face. */
function exposed(z: Zombie, s: St, h: BossHost, p: Player, f: Spot): boolean {
  if (!inZone(z, s, p.x, p.gy, p.z)) return false;
  return h.los(f.x, f.y + SNORER.knee, f.z, p.x, p.gy + SNORER.knee, p.z);
}

/** Lanes, facing and wake spots, once. */
function setUp(z: Zombie, h: BossHost, s: St): void {
  if (s.ready) return;
  s.ready = true;
  const a = h.arena(z);
  s.yaw = a ? a.yaw : z.ry;
  z.ry = s.yaw;
  const here: Spot = { x: z.x, y: z.y, z: z.z };
  const lanes: Spot[] = [here];
  const add = (p: Spot): void => {
    if (lanes.every((q) => Math.hypot(q.x - p.x, q.z - p.z) > 1))
      lanes.push({ x: p.x, y: p.y, z: p.z });
  };
  if (a) for (const p of a.spots) add(p);
  // No lanes from the map (a dev spawn, a Testing Room trigger): a lane laneGap m to each side, or as near as fits.
  if (lanes.length < 2) {
    for (const side of [1, -1]) {
      for (const k of [1, 0.75, 0.5]) {
        const d = SNORER.laneGap * k * side,
          x = z.x + rightX(s.yaw) * d,
          zz = z.z + rightZ(s.yaw) * d;
        const y = h.L.groundY(x, z.y, zz);
        if (Math.abs(y - z.y) > 0.3 || h.L.boxBlocked(x, y, zz, R, h.doors)) continue;
        if (!h.los(z.x, z.y + 0.5, z.z, x, y + 0.5, zz)) continue;
        add({ x, y, z: zz });
        break;
      }
    }
  }
  s.lanes = lanes;
  s.lane = 0;
  s.wakeSpots = wakeSpots(z, h, s);
}

/** Open tiles beside every car whose middle is within wakeR in front of him (any lane he may roll to). */
function wakeSpots(z: Zombie, h: BossHost, s: St): Spot[] {
  const L = h.L,
    lv = L.storeyOf(z.y),
    out: Spot[] = [];
  for (const pr of L.def.props) {
    if (!CARS.has(pr.type) || (pr.lv ?? 0) !== lv) continue;
    const cx = (pr.x + pr.w / 2) * TILE,
      cz = (pr.z + pr.d / 2) * TILE;
    const near = s.lanes.some((q) => Math.hypot(cx - q.x, cz - q.z) <= SNORER.wakeR);
    if (!near || !inZone(z, s, cx, z.y, cz)) continue;
    const ring: [number, number][] = [];
    for (let x = pr.x; x < pr.x + pr.w; x++) ring.push([x, pr.z - 1], [x, pr.z + pr.d]);
    for (let t = pr.z; t < pr.z + pr.d; t++) ring.push([pr.x - 1, t], [pr.x + pr.w, t]);
    for (const [tx, tz] of ring) {
      if (L.solidAt(tx, tz, h.doors, lv)) continue;
      const x = (tx + 0.5) * TILE,
        zz = (tz + 0.5) * TILE;
      out.push({ x, y: L.groundY(x, z.y, zz), z: zz });
    }
  }
  return out;
}

export const snorer: BossDef = {
  types: [ZT.SNORER],

  spawn(z, h) {
    const a = h.arena(z);
    if (a) {
      z.x = a.at.x;
      z.y = a.at.y;
      z.z = a.at.z;
      z.ry = a.yaw;
    }
    const here = { x: z.x, y: z.y, z: z.z };
    const s: St = {
      act: A.REST,
      t: 0,
      restLen: SNORER.first,
      ready: false,
      yaw: z.ry,
      lanes: [here],
      lane: 0,
      from: here,
      to: here,
      bubble: 0,
      pops: 0,
      max: z.hp,
      floored: false,
      floorAt: -Infinity,
      open: new Map(),
      blown: new Set(),
      pushed: new Set(),
      refresh: 0,
      gusts: 0,
      rolledOver: new Set(),
      wakeSpots: [],
      woke: [],
      hintAt: -Infinity,
      off: false,
    };
    z.bs = s;
    z.st = ZSTATE.IDLE;
    z.vx = z.vz = 0;
    z.aux = packAux(A.REST, 0);
  },

  tick(z, h, dt) {
    const s = st(z);
    setUp(z, h, s);
    z.st = ZSTATE.IDLE;
    z.vx = z.vz = 0;
    z.ry = s.yaw;
    s.t += dt;
    switch (s.act) {
      case A.REST:
        if (s.t >= s.restLen) exhale(z, h, s);
        break;
      case A.EXHALE:
        gust(z, h, s, dt);
        if (s.t >= SNORER.exhale) {
          stopPushes(h, s);
          to(z, s, A.INHALE);
          s.bubble = 0;
          h.fx(z, BFX.SNORE_INHALE, z.x, z.y, z.z, SNORER.inhale);
        }
        break;
      case A.INHALE:
        if (s.t >= SNORER.inhale) {
          to(z, s, A.REST);
          s.restLen = SNORER.rest;
        }
        break;
      case A.CHOKE:
        if (s.t >= SNORER.choke || s.floored) endChoke(z, h, s);
        break;
      case A.ROLL:
        roll(z, h, s);
        break;
    }
    overlay(z, h, s);
  },

  damage(z, dmg, hit, by, h) {
    const s = st(z);
    if (s.off) return dmg;
    setUp(z, h, s);
    // Where the hurt comes from: a fire patch burns where it lies; everything else counts from the survivor.
    let near = true;
    if (hit.kind === 'fire') near = inZone(z, s, hit.sx, z.y, hit.sz);
    else if (by) near = inZone(z, s, by.x, by.gy, by.z);
    if (!near) {
      if (by && h.time - s.hintAt >= SNORER.farHint) {
        s.hintAt = h.time;
        h.msg("The Snorer can't feel that from out there. Get closer!");
      }
      return dmg * SNORER.farMul;
    }
    // What he may still lose in this phase (floorOf, as it stood before this hit: a pop's own damage is a sleeping hit).
    const room = Math.max(0, z.hp - floorOf(s));
    if (s.act === A.CHOKE) {
      const d = dmg * SNORER.chokeMul;
      if (s.pops >= SNORER.rolls || d < room) return d;
      s.floored = true; // had enough of this one: he rolls on the next tick
      return room;
    }
    if (hit.part !== BPART.BUBBLE || s.act !== A.INHALE) {
      const d = Math.min(dmg * SNORER.sleepMul, room);
      // Sound asleep at a floor: say what does work (a pin drop of a hint, not a line per bullet).
      if (!(d > 0) && by && h.time - s.floorAt >= SNORER.floorHint) {
        s.floorAt = h.time;
        h.msg('The Snorer sleeps right through it. Pop his bubble!');
      }
      return d;
    }
    const d = dmg * SNORER.bubbleMul,
      part = bossParts(z.type, z.aux)[0];
    if (part) partWorld(part, z.x, z.y, z.z, z.ry, P);
    else {
      P.x = z.x;
      P.y = z.y + 1.5;
      P.z = z.z;
    }
    s.bubble += d;
    if (s.bubble >= SNORER.bubbleHp) {
      to(z, s, A.CHOKE);
      s.pops++;
      s.floored = false;
      h.fx(z, BFX.BUBBLE_POP, P.x, P.y, P.z, by ? by.id : 0, SNORER.choke);
      h.msg(by ? `${by.name} popped the Snorer's bubble!` : "The Snorer's bubble popped!");
    } else h.fx(z, BFX.BUBBLE_HIT, P.x, P.y, P.z, by ? by.id : 0, s.bubble / SNORER.bubbleHp);
    // The bubble always takes the hit; his health only down to the floor.
    return Math.min(d, room);
  },

  // Before the kill is announced: clients read the roll-off off the zombie when its 'zdie' comes, so it must be there first.
  dying(z, _by, h) {
    const s = z.bs as St | undefined;
    h.fx(z, BFX.SNORE_OFF, z.x, z.y, z.z, SNORER.off, (s ? s.yaw : z.ry) + Math.PI);
  },
  died(z, _by, h) {
    const s = z.bs as St | undefined;
    if (s) stopPushes(h, s);
    h.msg('The Snorer rolls over. The tunnel is clear!');
  },

  // A frozen Snorer (Testing Room) just lies there.
  frozen() {},
};

/** REST is over: blow, and wake a few sleepers. */
function exhale(z: Zombie, h: BossHost, s: St): void {
  to(z, s, A.EXHALE);
  s.open.clear();
  s.blown.clear();
  s.pushed.clear();
  s.refresh = 0;
  s.gusts = 0;
  h.fx(z, BFX.SNORE_EXHALE, z.x, z.y, z.z, SNORER.exhale, s.yaw);
  const n = wake(z, h, s);
  if (n > 0) h.fx(z, BFX.SNORE_WAKE, z.x, z.y, z.z, n);
}

/** One gust tick: push whoever is in the open, flatten whoever has been in the open for `grace`. */
function gust(z: Zombie, h: BossHost, s: St, dt: number): void {
  const f = face(z, s),
    gx = fwdX(s.yaw),
    gz = fwdZ(s.yaw),
    left = SNORER.exhale - s.t;
  s.refresh -= dt;
  const refresh = s.refresh <= 0;
  if (refresh) s.refresh = SNORER.pullRefresh;
  // Zombies in the open are bowled down the tube too (every other refresh: five knee rays per zombie per exhale).
  if (refresh && (s.gusts++ & 1) === 0)
    for (const o of h.zombies.values()) {
      if (o === z || ZTYPES[o.type].boss || !inZone(z, s, o.x, o.y, o.z)) continue;
      if (!h.los(f.x, f.y + SNORER.knee, f.z, o.x, o.y + SNORER.knee, o.z)) continue;
      bowl(h, o, SNORER.bowl, gx * SNORER.push, gz * SNORER.push);
    }
  for (const p of h.players.values()) {
    if (h.benched(p)) continue;
    const out = p.st === PSTATE.ALIVE && !p.pinned && exposed(z, s, h, p, f);
    if (!out) {
      if (s.pushed.delete(p.id) && p.st === PSTATE.ALIVE && !p.pinned)
        h.pull(p, p.x, p.z, SNORER.push, 0);
      continue;
    }
    // Pushed down the tube, toward a point well past them along the gust (short refreshed pulls: it stops the
    // moment they are sheltered).
    if (refresh || !s.pushed.has(p.id)) {
      s.pushed.add(p.id);
      h.pull(
        p,
        p.x + gx * 40,
        p.z + gz * 40,
        SNORER.push,
        Math.max(0.05, Math.min(left, SNORER.pullRefresh * 2)),
      );
    }
    const secs = (s.open.get(p.id) ?? 0) + dt;
    s.open.set(p.id, secs);
    if (secs >= SNORER.grace && !s.blown.has(p.id)) {
      s.blown.add(p.id);
      h.fx(z, BFX.SNORE_BLOWN, p.x, p.gy, p.z, p.id);
      h.knockdown(p, SNORER.knock, f.x, f.z, 0);
      h.bumpIntensity(p, 0.1);
    }
  }
}

/** Knock an awake non-boss zombie off balance (a dormant one, a hiding Under-Bed among them, sleeps on). */
function bowl(h: BossHost, o: Zombie, secs: number, vx: number, vz: number): void {
  if (!o.dormant) h.stagger(o, secs, vx, vz);
}

function stopPushes(h: BossHost, s: St): void {
  for (const id of s.pushed) {
    const p = h.players.get(id);
    if (p && p.st === PSTATE.ALIVE && !p.pinned) h.pull(p, p.x, p.z, SNORER.push, 0);
  }
  s.pushed.clear();
}

/** Sleepers climb out of the cars in front of him. Returns how many. */
function wake(z: Zombie, h: BossHost, s: St): number {
  const up = h.standing().filter((p) => !h.benched(p));
  if (
    !up.some(
      (p) =>
        Math.hypot(p.x - z.x, p.z - z.z) <= SNORER.wakeNear &&
        Math.abs(p.gy - z.y) <= SNORER.floorDy,
    )
  )
    return 0;
  s.woke = s.woke.filter((id) => h.zombies.has(id));
  const n = Math.min(Math.max(1, h.fighting()), SNORER.wake.length) - 1;
  const want = Math.min(SNORER.wake[n], SNORER.wakeCap[n] - s.woke.length);
  if (want <= 0) return 0;
  const clear = (x: number, zz: number): boolean =>
    up.every((p) => Math.hypot(p.x - x, p.z - zz) >= SNORER.wakeMin);
  const picks: Spot[] = [];
  const pool = s.wakeSpots.filter((q) => clear(q.x, q.z));
  while (picks.length < want && pool.length) {
    const q = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
    if (picks.every((o) => Math.hypot(o.x - q.x, o.z - q.z) >= 3)) picks.push(q);
  }
  // No cars in front of him (a test bay): sleepers come from anywhere open in the far half of the zone.
  for (let tries = 0; picks.length < want && !s.wakeSpots.length && tries < 12 * want; tries++) {
    const fd = SNORER.gustRange * (0.4 + 0.6 * Math.random()),
      ld = (Math.random() * 2 - 1) * Math.min(SNORER.gustWide, 8);
    const x = z.x + fwdX(s.yaw) * fd + rightX(s.yaw) * ld,
      zz = z.z + fwdZ(s.yaw) * fd + rightZ(s.yaw) * ld;
    const y = h.L.groundY(x, z.y, zz);
    if (Math.abs(y - z.y) > 0.3 || h.L.boxBlocked(x, y, zz, 0.4, h.doors) || !clear(x, zz))
      continue;
    picks.push({ x, y, z: zz });
  }
  let top = -1;
  for (const id of h.zombies.keys()) if (id > top) top = id;
  let made = 0;
  for (const q of picks) made += h.spawnCommons(1, q.x, q.y, q.z, z);
  for (const id of h.zombies.keys()) if (id > top) s.woke.push(id);
  return made;
}

/** The choke is over: roll to the next lane, or (the last one) off the mouth. */
function endChoke(z: Zombie, h: BossHost, s: St): void {
  if (s.pops >= SNORER.rolls) {
    s.off = true;
    h.damageZombie(z, z.hp, null, false);
    return;
  }
  s.from = { x: z.x, y: z.y, z: z.z };
  s.lane = (s.lane + 1) % s.lanes.length;
  s.to = s.lanes[s.lane];
  s.rolledOver.clear();
  to(z, s, A.ROLL);
  h.fx(z, BFX.SNORE_ROLL, s.to.x, s.to.y, s.to.z, SNORER.roll, s.pops);
  h.msg('The Snorer rolled over! Find new cover!');
}

/** One rolling tick: move along the line, flatten whoever is in the way, settle at the end. */
function roll(z: Zombie, h: BossHost, s: St): void {
  const k = Math.min(1, s.t / SNORER.roll);
  z.x = s.from.x + (s.to.x - s.from.x) * k;
  z.y = s.from.y + (s.to.y - s.from.y) * k;
  z.z = s.from.z + (s.to.z - s.from.z) * k;
  for (const p of h.standing()) {
    if (h.benched(p) || s.rolledOver.has(p.id) || Math.abs(p.gy - z.y) > SNORER.floorDy) continue;
    if (Math.hypot(p.x - z.x, p.z - z.z) > R + PLAYER.radius + 0.2) continue;
    s.rolledOver.add(p.id);
    h.knockdown(p, SNORER.rollKnock, z.x, z.z, SNORER.rollPush);
  }
  // Commons in the way are shoved aside (away from his middle).
  for (const o of h.zombies.values()) {
    if (o === z || ZTYPES[o.type].boss || Math.abs(o.y - z.y) > SNORER.floorDy) continue;
    const dx = o.x - z.x,
      dz = o.z - z.z,
      d = Math.hypot(dx, dz);
    if (d > R + ZTYPES[o.type].radius + 0.1 || d < 0.01) continue;
    bowl(h, o, SNORER.bowl, (dx / d) * SNORER.rollPush, (dz / d) * SNORER.rollPush);
  }
  if (k >= 1) {
    to(z, s, A.REST);
    s.restLen = SNORER.rest + SNORER.afterRoll;
  }
}

/** Testing Room overlay (no-op elsewhere): the gust zone (white while blowing, gold just before), the lanes, cover rays. */
function overlay(z: Zombie, h: BossHost, s: St): void {
  if (s.act !== A.EXHALE && !(s.act === A.REST && s.restLen - s.t < 1)) return;
  const col = s.act === A.EXHALE ? 0xffffff : 0xffd43b,
    y = z.y + 0.15;
  const fx = fwdX(s.yaw),
    fz = fwdZ(s.yaw),
    rx = rightX(s.yaw),
    rz = rightZ(s.yaw),
    W = SNORER.gustWide,
    F = SNORER.gustRange;
  const c = (f: number, l: number): [number, number] => [
    z.x + fx * f + rx * l,
    z.z + fz * f + rz * l,
  ];
  const pts = [c(-R, -W), c(F, -W), c(F, W), c(-R, W)];
  for (let i = 0; i < 4; i++) {
    const [ax, az] = pts[i],
      [bx, bz] = pts[(i + 1) % 4];
    debugShape(h, `snore${z.id}e${i}`, DSHAPE.SEG, [ax, y, az, bx, y, bz], col, 0.15);
  }
  s.lanes.forEach((q, i) =>
    debugShape(
      h,
      `snore${z.id}l${i}`,
      DSHAPE.RING,
      [q.x, q.y + 0.1, q.z, R],
      i === s.lane ? 0xff7ac8 : 0x5ff2e0,
      0.15,
    ),
  );
  if (s.act !== A.EXHALE) return;
  const f = face(z, s);
  for (const p of h.standing()) {
    if (h.benched(p) || !inZone(z, s, p.x, p.gy, p.z)) continue;
    const open = exposed(z, s, h, p, f);
    debugShape(
      h,
      `snore${z.id}p${p.id}`,
      DSHAPE.SEG,
      [f.x, f.y + SNORER.knee, f.z, p.x, p.gy + SNORER.knee, p.z],
      open ? 0xff6b6b : 0x9be15d,
      0.15,
    );
  }
}
