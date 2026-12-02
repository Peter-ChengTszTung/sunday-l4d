// Midnight Snacker (宵夜大胃王), chapter 1's signature boss. Boss agent A owns this file. docs/boss-contract.md,
// spec: docs/specials-review.zh-hant.html part 3. Tuning: shared/bosses.ts SNACKER.
//
// Acts (aux, BACT.snacker), one at a time:
//   IDLE           chase and slap (ZTYPES dmg + SNACKER.slapKnock). With the inhale ready and its target in sight
//                  within inhaleStart m, it plants its feet, locks its facing and starts the windup.
//   INHALE_WINDUP  inhaleWindup s, cone fixed (BFX.INHALE_WINDUP carries its yaw): step out of it or behind a pillar.
//   INHALE         inhaleTime s: anyone standing in the cone (inhaleRange, inhaleHalf) with eye-to-eye sight is
//                  dragged toward it at `pull` m/s (short h.pull refreshes, stopped the moment they leave the cone or
//                  a pillar cuts the sight). The first one within swallowDist on its floor is swallowed.
//   CHEW           someone inside (a pin, BFLAG.SNACKER_FULL): it stands and chews, turning its glowing belly toward
//                  the nearest teammate. digestDps (quiet). bellyBreak belly damage frees them and stuns it spitStun s.
//                  Shots from inside count insideMul x. Out after holdMax s regardless.
//
// Belly damage also comes off its health (a teammate's belly hit at 1x, a shot from inside at insideMul x): shooting
// the belly is never a wasted shot, so the team call "shoot the belly" doesn't fight "kill the boss".
//
// Cheese guard: while it has had no walkable way to anyone for SNACKER.stuckAfter s, it takes SNACKER.stuckMul damage
// (the inhale still reaches a perched survivor it can see, and drags them off the perch).
import { PLAYER, PSTATE, ZSTATE, ZT, ZTYPES } from '../../shared/constants';
import {
  BACT,
  BFLAG,
  BFX,
  BPART,
  SNACKER,
  bossParts,
  packAux,
  partWorld,
} from '../../shared/bosses';
import { inCone, turnToward, yawFromTo, fwdX, fwdZ } from '../../shared/geom';
import { DSHAPE } from '../../shared/testcmd';
import { REACH_DY } from '../tuning';
import { debugShape } from '../sandbox';
import type { Player, Zombie } from '../types';
import type { BossDef, BossHost } from './types';
import { meleeTick, state } from './kit';

const A = BACT.snacker;
const COS_HALF = Math.cos(SNACKER.inhaleHalf);

interface S {
  act: number;
  /** Inhale cooldown (s). */ cd: number;
  /** Time left in the windup or the pull (s). */ t: number;
  /** Cone axis, fixed for the whole inhale. */ yaw: number;
  /** Next pull refresh (s). */ refresh: number;
  /** Survivors being pulled now (ids). */ pulled: number[];
  /** The one inside (pid), 0 = empty. */ victim: number;
  /** Time held (s), digest clock (s), belly damage so far. */ held: number;
  dig: number;
  belly: number;
  /** The coming spit was earned by belly damage (sent as SPIT b = 1, then the stun). */ broke: boolean;
  /** Seconds with no walkable way to its target. */ stuck: number;
}

const st = (z: Zombie): S => state<S>(z);
const setAux = (z: Zombie, s: S): void => {
  z.aux = packAux(s.act, s.victim ? BFLAG.SNACKER_FULL : 0);
};
const scratch = { x: 0, y: 0, z: 0 };

export const snacker: BossDef = {
  types: [ZT.SNACKER],
  swallows: true,

  spawn(z) {
    const s: S = {
      act: A.IDLE,
      cd: SNACKER.firstInhale,
      t: 0,
      yaw: z.ry,
      refresh: 0,
      pulled: [],
      victim: 0,
      held: 0,
      dig: 0,
      belly: 0,
      broke: false,
      stuck: 0,
    };
    z.bs = s;
    setAux(z, s);
  },

  tick(z, h, dt) {
    const s = st(z);
    s.cd -= dt;
    switch (s.act) {
      case A.CHEW:
        chew(z, h, s, dt);
        break;
      case A.INHALE_WINDUP:
        z.st = ZSTATE.WINDUP;
        z.ry = s.yaw;
        s.t -= dt;
        cone(z, h, s, 0xffd43b);
        if (s.t <= 0) {
          s.act = A.INHALE;
          s.t = SNACKER.inhaleTime;
          s.refresh = 0;
          h.fx(z, BFX.INHALE, z.x, z.y, z.z, SNACKER.inhaleTime, s.yaw);
        }
        break;
      case A.INHALE:
        z.st = ZSTATE.WINDUP;
        z.ry = s.yaw;
        s.t -= dt;
        cone(z, h, s, 0xff7ac8);
        inhale(z, h, s, dt);
        if (s.act === A.INHALE && s.t <= 0) {
          stopPulls(h, s);
          s.act = A.IDLE;
          s.cd = SNACKER.inhaleCd;
          z.st = ZSTATE.RUN;
        }
        break;
      default:
        idle(z, h, s, dt);
    }
    setAux(z, s);
  },

  damage(z, dmg, hit, by, h) {
    const s = st(z);
    let out = dmg;
    if (s.act === A.CHEW && s.victim) {
      const inside = hit.inside,
        belly = inside || hit.part === BPART.BELLY;
      if (inside) out = dmg * SNACKER.insideMul;
      if (belly) {
        s.belly += out;
        const b = bossParts(z.type, z.aux)[0];
        if (b) partWorld(b, z.x, z.y, z.z, z.ry, scratch);
        else {
          scratch.x = z.x;
          scratch.y = z.y + 1;
          scratch.z = z.z;
        }
        h.fx(
          z,
          BFX.BELLY_HIT,
          scratch.x,
          scratch.y,
          scratch.z,
          by?.id ?? 0,
          Math.min(1, s.belly / SNACKER.bellyBreak),
        );
        if (s.belly >= SNACKER.bellyBreak) {
          spit(z, h, s, true);
          // Winded: it reels back from the one it lost.
          z.stun = SNACKER.spitStun;
          z.vx = -fwdX(z.ry) * 1.5;
          z.vz = -fwdZ(z.ry) * 1.5;
        }
      }
    }
    if (s.stuck > SNACKER.stuckAfter && !hit.inside) out *= SNACKER.stuckMul;
    return out;
  },

  released(z, p, h) {
    const s = st(z);
    if (p.id !== s.victim) return;
    // Out in front of it, on floor it can reach, whatever let them go (belly break, time up, its death, their down).
    placeOut(z, h, p);
    h.fx(z, BFX.SPIT, p.x, p.gy, p.z, p.id, s.broke ? 1 : 0);
    if (p.st === PSTATE.ALIVE)
      h.knockback(p, fwdX(z.ry) * SNACKER.spitPush, fwdZ(z.ry) * SNACKER.spitPush);
    if (s.broke) h.msg(`${p.name} burst out of the Midnight Snacker!`);
    s.victim = 0;
    s.broke = false;
    s.held = 0;
    s.dig = 0;
    s.belly = 0;
    s.act = A.IDLE;
    s.cd = SNACKER.inhaleCd;
    if (z.st === ZSTATE.PIN) z.st = ZSTATE.RUN;
    setAux(z, s);
  },
};

/** Chase and slap; start the inhale when it is ready and the target is in sight and range. */
function idle(z: Zombie, h: BossHost, s: S, dt: number): void {
  if (s.cd <= 0 && z.st !== ZSTATE.ATTACK) {
    const tg = h.target(z);
    if (
      tg &&
      tg.st === PSTATE.ALIVE &&
      !tg.pinned &&
      Math.hypot(tg.x - z.x, tg.z - z.z) <= SNACKER.inhaleStart &&
      h.sight(z.x, z.y, z.z, tg.x, tg.gy, tg.z)
    ) {
      s.yaw = yawFromTo(z.x, z.z, tg.x, tg.z);
      z.ry = s.yaw;
      s.act = A.INHALE_WINDUP;
      s.t = SNACKER.inhaleWindup;
      z.st = ZSTATE.WINDUP;
      z.target = tg.id;
      h.fx(z, BFX.INHALE_WINDUP, z.x, z.y, z.z, SNACKER.inhaleWindup, s.yaw);
      return;
    }
  }
  const hit = meleeTick(z, h, dt, ZTYPES[z.type].dmg, SNACKER.slapKnock);
  if (hit) h.fx(z, BFX.SLAP, z.x, z.y, z.z, hit.id, 0);
  // No walkable way to anyone (h.chase left it IDLE): the cheese guard's clock.
  s.stuck = z.st === ZSTATE.IDLE ? s.stuck + dt : 0;
}

/** Can the inhale reach `p` now: standing, free, in the cone and in sight. */
function inReach(z: Zombie, h: BossHost, s: S, p: Player): boolean {
  return (
    p.st === PSTATE.ALIVE &&
    !p.pinned &&
    inCone(z.x, z.z, s.yaw, SNACKER.inhaleRange, COS_HALF, p.x, p.z, PLAYER.radius) &&
    h.sight(z.x, z.y, z.z, p.x, p.gy, p.z)
  );
}

/** One pulling tick: refresh the drags, stop the ones who got clear, swallow the first one at its mouth. */
function inhale(z: Zombie, h: BossHost, s: S, dt: number): void {
  s.refresh -= dt;
  const refresh = s.refresh <= 0;
  if (refresh) s.refresh = SNACKER.pullRefresh;
  let eat: Player | null = null,
    ed = Infinity;
  for (const p of h.players.values()) {
    const was = s.pulled.indexOf(p.id);
    if (!inReach(z, h, s, p)) {
      if (was >= 0) {
        s.pulled.splice(was, 1);
        if (p.st === PSTATE.ALIVE && !p.pinned) h.pull(p, z.x, z.z, SNACKER.pull, 0);
      }
      continue;
    }
    if (was < 0) s.pulled.push(p.id);
    if (refresh || was < 0)
      h.pull(p, z.x, z.z, SNACKER.pull, Math.min(s.t, SNACKER.pullRefresh * 2));
    const d = Math.hypot(p.x - z.x, p.z - z.z);
    if (d <= SNACKER.swallowDist && Math.abs(p.gy - z.y) < REACH_DY && d < ed) {
      ed = d;
      eat = p;
    }
  }
  if (eat) swallow(z, h, s, eat);
}

function stopPulls(h: BossHost, s: S): void {
  for (const id of s.pulled) {
    const p = h.players.get(id);
    if (p && p.st === PSTATE.ALIVE && !p.pinned) h.pull(p, p.x, p.z, SNACKER.pull, 0);
  }
  s.pulled.length = 0;
}

function swallow(z: Zombie, h: BossHost, s: S, p: Player): void {
  stopPulls(h, s);
  h.grab(z, p);
  h.hold(p, z.x, z.y, z.z);
  s.act = A.CHEW;
  s.victim = p.id;
  s.held = 0;
  s.dig = 0;
  s.belly = 0;
  s.broke = false;
  h.fx(z, BFX.SWALLOW, z.x, z.y, z.z, p.id, 0);
  h.bumpIntensity(p, 0.3);
  // No feed line here: every client writes its own on the 'pin' event (main.ts), with the victim's banner.
  setAux(z, s);
}

/** Someone inside: hold them, digest, turn the belly toward the rescue, spit after holdMax. */
function chew(z: Zombie, h: BossHost, s: S, dt: number): void {
  const p = h.players.get(s.victim);
  if (!p || p.pinned !== z.id) {
    s.victim = 0;
    s.act = A.IDLE;
    s.cd = SNACKER.inhaleCd;
    z.st = ZSTATE.RUN;
    return;
  }
  z.st = ZSTATE.PIN;
  z.target = p.id;
  // Face the nearest other survivor on their feet: they see the glowing belly, and so do the bullets.
  let best: Player | null = null,
    bd = Infinity;
  for (const q of h.players.values()) {
    if (q === p || q.st !== PSTATE.ALIVE || q.pinned) continue;
    const d = Math.hypot(q.x - z.x, q.z - z.z);
    if (d < bd) {
      bd = d;
      best = q;
    }
  }
  if (best) z.ry = turnToward(z.ry, yawFromTo(z.x, z.z, best.x, best.z), SNACKER.chewTurn * dt);
  h.hold(p, z.x, z.y, z.z);
  s.held += dt;
  s.dig += dt;
  while (s.dig >= SNACKER.digestEvery) {
    s.dig -= SNACKER.digestEvery;
    h.damagePlayer(p, SNACKER.digestDps * SNACKER.digestEvery, z.x, z.z, true);
    if (s.act !== A.CHEW) return; // they went down inside: released already spat them out
  }
  if (s.held >= SNACKER.holdMax) spit(z, h, s, false);
}

/** Let the one inside go (released does the landing, the event and the reset). */
function spit(z: Zombie, h: BossHost, s: S, broke: boolean): void {
  const p = h.players.get(s.victim);
  if (!p) {
    s.victim = 0;
    s.act = A.IDLE;
    return;
  }
  s.broke = broke;
  placeOut(z, h, p);
  h.unpin(p);
}

/** Put `p` just in front of the Snacker, stepping out in small slides so a wall stops them short instead of past it. */
function placeOut(z: Zombie, h: BossHost, p: Player): void {
  const fx = fwdX(z.ry),
    fz = fwdZ(z.ry),
    out = ZTYPES[z.type].radius + PLAYER.radius + 0.3,
    step = 0.25;
  scratch.x = z.x;
  scratch.y = z.y;
  scratch.z = z.z;
  for (let d = 0; d < out; d += step)
    h.L.moveSlide(scratch, fx * step, fz * step, PLAYER.radius, h.doors);
  h.hold(p, scratch.x, scratch.y, scratch.z);
}

/** Testing Room overlay: the cone (no-op elsewhere). */
function cone(z: Zombie, h: BossHost, s: S, color: number): void {
  debugShape(
    h,
    `inhale${z.id}`,
    DSHAPE.CONE,
    [z.x, z.y + 0.1, z.z, s.yaw, SNACKER.inhaleHalf, SNACKER.inhaleRange],
    color,
    0.2,
  );
}
