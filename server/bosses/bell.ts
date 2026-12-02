// Bell Ringer (敲鐘人), chapter 4's finale boss on Pinecone Hill. Boss agent B owns this file. docs/boss-contract.md,
// spec: docs/specials-review.zh-hant.html part 3.
//
// A rhythm fight. Every BELL.every s (when someone is within BELL.raiseRange on its floor) it stops and raises the
// bell for BELL.raise s (BFX.BELL_RAISE, aux RAISE: the clapper is a x3 weak spot), then slams it down: a ground
// shockwave ring expands from it (BFX.BELL_SLAM) at BELL.ringSpeed out to BELL.ringMax. The ring is simulated here,
// swept per tick (geom ringSwept) so it can't skip anyone, and each survivor is judged once, when the front reaches
// them: hit (BELL.slamDmg + knockdown) unless airborne or behind low cover (the line from the bell to them at knee
// height is blocked), or on another floor. Every BELL.summonEvery slams also calls a mini-horde (BFX.SUMMON).
// Between slams it walks and sweeps (BELL.sweepDmg). BELL.jamDmg of clapper damage jams the bell for BELL.jamTime s:
// no raise, no slam, no summon (BFX.BELL_JAM / BELL_UNJAM).
import { PLAYER, PSTATE, ZSTATE, ZT } from '../../shared/constants';
import { BACT, BELL, BFX, BPART, bossParts, packAux, partWorld } from '../../shared/bosses';
import { DSHAPE } from '../../shared/testcmd';
import { dist, ringSwept } from '../../shared/geom';
import { REACH_DY } from '../tuning';
import { debugShape } from '../sandbox';
import type { Player, Zombie } from '../types';
import type { BossDef, BossHost } from './types';
import { meleeTick, state } from './kit';

const enum Phase {
  WALK,
  RAISE,
  RECOVER,
}

interface Ring {
  x: number;
  y: number;
  z: number;
  r: number;
  /** Survivors already judged by this ring. */ done: Set<number>;
}
interface BellState {
  phase: Phase;
  /** Seconds left in RAISE / RECOVER; in WALK, seconds until it may raise again. */ t: number;
  /** Seconds left jammed (0 = not). */ jam: number;
  /** Slams so far (every BELL.summonEvery-th calls a horde). */ slams: number;
  /** Clapper damage toward BELL.jamDmg (resets on a jam). */ clap: number;
  ring: Ring | null;
}

const isBench = (h: BossHost, p: Player): boolean => h.benched(p);
const act = (s: BellState): number =>
  s.jam > 0 ? BACT.bell.JAMMED : s.phase === Phase.RAISE ? BACT.bell.RAISE : BACT.bell.IDLE;
const scratch = { x: 0, y: 0, z: 0 };

/** Grow the ring one tick and judge everyone the front swept. */
function tickRing(z: Zombie, s: BellState, h: BossHost, dt: number): void {
  const g = s.ring;
  if (!g) return;
  const r0 = g.r,
    r1 = Math.min(BELL.ringMax, g.r + BELL.ringSpeed * dt);
  for (const p of h.players.values()) {
    if (p.st !== PSTATE.ALIVE || g.done.has(p.id) || isBench(h, p)) continue;
    if (!ringSwept(g.x, g.z, r0, r1, BELL.ringWidth, p.x, p.z, PLAYER.radius)) continue;
    g.done.add(p.id); // judged once, as the front reaches them
    if (Math.abs(p.gy - g.y) > BELL.floorDy) continue; // up on a platform (or below): the wave runs along its own floor
    if (p.y - p.gy > BELL.airborne) continue; // jumped it
    if (!h.los(g.x, g.y + BELL.knee, g.z, p.x, p.gy + BELL.knee, p.z)) continue; // low cover (or a wall) in the way
    h.damagePlayer(p, BELL.slamDmg, g.x, g.z);
    h.knockdown(p, BELL.knock, g.x, g.z, BELL.push);
  }
  g.r = r1;
  debugShape(h, `bellring${z.id}`, DSHAPE.RING, [g.x, g.y + 0.1, g.z, g.r], 0xffd43b, 0.15);
  if (g.r >= BELL.ringMax) s.ring = null;
}

/** Someone worth slamming at: standing within raiseRange on its floor. */
function inRange(z: Zombie, h: BossHost): boolean {
  for (const p of h.players.values()) {
    if (p.st !== PSTATE.ALIVE || isBench(h, p)) continue;
    if (Math.abs(p.gy - z.y) < REACH_DY && dist(z.x, z.z, p.x, p.z) < BELL.raiseRange) return true;
  }
  return false;
}

function slam(z: Zombie, s: BellState, h: BossHost): void {
  s.ring = { x: z.x, y: z.y, z: z.z, r: 0, done: new Set() };
  h.fx(z, BFX.BELL_SLAM, z.x, z.y, z.z, BELL.ringSpeed, BELL.ringMax);
  s.slams++;
  if (s.slams % BELL.summonEvery === 0) {
    h.miniHorde(BELL.summonSize, z.x, z.y, z.z);
    h.fx(z, BFX.SUMMON, z.x, z.y, z.z, BELL.summonSize);
  }
  s.phase = Phase.RECOVER;
  s.t = BELL.recover;
  z.st = ZSTATE.ATTACK;
}

export const bell: BossDef = {
  types: [ZT.BELL],

  spawn(z) {
    const s: BellState = {
      phase: Phase.WALK,
      t: BELL.first,
      jam: 0,
      slams: 0,
      clap: 0,
      ring: null,
    };
    z.bs = s;
    z.aux = packAux(BACT.bell.IDLE, 0);
  },

  tick(z, h, dt) {
    const s = state<BellState>(z);
    tickRing(z, s, h, dt); // a ring in flight keeps going whatever the bell does next
    if (s.jam > 0) {
      s.jam -= dt;
      if (s.jam <= 0) {
        s.jam = 0;
        s.t = BELL.every - BELL.raise;
        h.fx(z, BFX.BELL_UNJAM, z.x, z.y, z.z);
      }
    }
    if (z.dormant) {
      if (inRange(z, h)) z.dormant = false;
      else {
        z.st = ZSTATE.IDLE;
        z.aux = packAux(act(s), 0);
        return;
      }
    }
    switch (s.phase) {
      case Phase.RAISE: {
        // Bell held up: rooted, turning to its target; the clapper is out.
        const tgt = h.target(z);
        if (tgt) h.face(z, tgt.x, tgt.z);
        z.st = ZSTATE.WINDUP;
        s.t -= dt;
        if (s.t <= 0) slam(z, s, h);
        break;
      }
      case Phase.RECOVER:
        z.st = ZSTATE.ATTACK;
        s.t -= dt;
        if (s.t <= 0) {
          s.phase = Phase.WALK;
          s.t = BELL.every - BELL.raise - BELL.recover;
          z.st = ZSTATE.RUN;
        }
        break;
      default: {
        if (s.jam <= 0) s.t -= dt;
        // Raise only between swings, and only with someone to slam at (else the timer waits at 0).
        if (s.t <= 0 && s.jam <= 0 && z.st !== ZSTATE.ATTACK && inRange(z, h)) {
          s.phase = Phase.RAISE;
          s.t = BELL.raise;
          z.st = ZSTATE.WINDUP;
          h.fx(z, BFX.BELL_RAISE, z.x, z.y, z.z, BELL.raise);
          break;
        }
        if (s.t < 0) s.t = 0;
        const v = meleeTick(z, h, dt, BELL.sweepDmg);
        if (v) h.fx(z, BFX.SWEEP, z.x, z.y, z.z, v.id);
      }
    }
    z.aux = packAux(act(s), 0);
  },

  damage(z, dmg, hit, by, h) {
    const s = state<BellState>(z);
    if (hit.part !== BPART.CLAPPER || s.phase !== Phase.RAISE || s.jam > 0) return dmg;
    const d = dmg * BELL.clapperMul;
    s.clap += d;
    const p = bossParts(z.type, z.aux).find((q) => q.part === BPART.CLAPPER);
    if (p) partWorld(p, z.x, z.y, z.z, z.ry, scratch);
    else {
      scratch.x = z.x;
      scratch.y = z.y;
      scratch.z = z.z;
    }
    h.fx(
      z,
      BFX.CLAPPER_HIT,
      scratch.x,
      scratch.y,
      scratch.z,
      by ? by.id : 0,
      Math.min(1, s.clap / BELL.jamDmg),
    );
    if (s.clap >= BELL.jamDmg) {
      // Jammed: the raise is called off (no slam, no summon) and it can't raise again until the jam is over.
      s.clap = 0;
      s.jam = BELL.jamTime;
      s.phase = Phase.WALK;
      s.t = 0;
      z.st = ZSTATE.RUN;
      z.aux = packAux(BACT.bell.JAMMED, 0);
      h.fx(z, BFX.BELL_JAM, z.x, z.y, z.z, BELL.jamTime);
    }
    return d;
  },

  died(_z, _by, h) {
    h.msg('The Bell Ringer is down!');
  },
};
