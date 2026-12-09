// Counting Sheep (數羊羊), Chapter 6's signature boss: numbered 1..N across Parade Plaza.
// docs/ch6-contract.md section 3, docs/boss-contract.md, tuning shared/bosses.ts SHEEP.
import { PLAYER, PSTATE, SPLASH, ZSTATE, ZT, ZTYPES } from '../../shared/constants';
import { BACT, BFLAG, BFX, SHEEP, packAux } from '../../shared/bosses';
import { dist } from '../../shared/geom';
import type { Pos3 } from '../../shared/level';
import { DSHAPE } from '../../shared/testcmd';
import { REACH_DY } from '../tuning';
import { debugShape } from '../sandbox';
import type { Player, Zombie } from '../types';
import { meleeTick, state } from './kit';
import type { BossDef, BossHost } from './types';

const AS = BACT.sheep;
const T = ZTYPES[ZT.SHEEP];
const HIT_REACH = T.radius + PLAYER.radius + 0.35;

interface Flock {
  root: Zombie;
  total: number;
  spots: Pos3[];
  members: Zombie[];
  litNum: number;
  litT: number;
  spawned: boolean;
  lastTickAt: number;
  enragedMsg: boolean;
}

interface SheepState {
  flock: Flock;
  num: number;
  act: number;
  /** Seconds left in WINDUP / POUNCE / CHARGE / RECOVER. */
  t: number;
  /** Next attack act after WINDUP (AS.POUNCE or AS.CHARGE). */
  nextAct: number;
  /** Cooldown until next pounce or charge. */
  atkCd: number;
  /** Current patrol waypoint index into flock.spots. */
  spotIdx: number;
  /** Distance accumulated toward next patrol hurdle hop (BFX.SHEEP_HOP). */
  hopDist: number;
  /** Locked lunge/charge unit direction. */
  dx: number;
  dz: number;
  /** Patrol stuck detector. */
  stuckT: number;
  spx: number;
  spz: number;
  /** Last room time SHEEP_HIT FX was emitted for fire throttling. */
  hitFxAt: number;
}

function setAux(z: Zombie, s: SheepState): void {
  const lit = s.num === s.flock.litNum;
  z.aux = packAux(s.act, (s.num & 0x0f) | (lit ? BFLAG.SHEEP_LIT : 0));
}

function syncAux(flock: Flock, h: BossHost): void {
  for (const m of flock.members) {
    if (h.zombies.has(m.id) && m.hp > 0) setAux(m, state<SheepState>(m));
  }
}

function livingMembers(flock: Flock, h: BossHost, exclude?: Zombie): Zombie[] {
  return flock.members.filter((m) => m !== exclude && h.zombies.has(m.id) && m.hp > 0);
}

function nextLitNum(alive: Zombie[], cur: number): number {
  if (!alive.length) return 0;
  for (const m of alive) {
    const n = state<SheepState>(m).num;
    if (n > cur) return n;
  }
  return state<SheepState>(alive[0]).num;
}

function litDuration(aliveCount: number): number {
  return aliveCount <= SHEEP.enragedLeft ? SHEEP.enragedLitTime : SHEEP.litTime;
}

function pounceCooldown(flock: Flock, aliveCount: number): number {
  const span = Math.max(1, flock.total - (SHEEP.enragedLeft + 1));
  const k = Math.min(1, Math.max(0, (flock.total - aliveCount) / span));
  return SHEEP.pounceEvery[0] + (SHEEP.pounceEvery[1] - SHEEP.pounceEvery[0]) * k;
}

/** Patrol spots from Step.bossSpots, or a synthesized ring of SHEEP.ringR via openSpot. */
function buildSpots(z: Zombie, h: BossHost): Pos3[] {
  const arena = h.arena(z);
  const out: Pos3[] = [];
  const pushUnique = (pt: Pos3): void => {
    if (out.every((q) => Math.hypot(q.x - pt.x, q.z - pt.z) > 1.2)) out.push(pt);
  };
  if (arena && arena.spots.length >= 2) {
    for (const p of arena.spots) pushUnique(p);
  }
  if (out.length < 2) {
    out.length = 0;
    const center = arena?.at ?? { x: z.x, y: z.y, z: z.z };
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const pt = h.openSpot(
        center.x + Math.cos(ang) * SHEEP.ringR,
        center.y,
        center.z + Math.sin(ang) * SHEEP.ringR,
      );
      if (Math.abs(pt.y - center.y) <= REACH_DY && h.pathTiles(center, pt, 18) < 18) {
        pushUnique(pt);
      }
    }
  }
  return out;
}

/** Spawn sibling sheep #2..total once root's sandbox/step flags (dbg, frozen, forced) are set. */
function ensureFlock(flock: Flock, h: BossHost): void {
  if (flock.spawned) return;
  flock.spawned = true;
  const root = flock.root;
  const spots = flock.spots;
  for (let num = 2; num <= flock.total; num++) {
    let sx = root.x;
    let sy = root.y;
    let sz = root.z;
    if (spots.length >= 2) {
      const sp = spots[(num - 1) % spots.length];
      const ring = Math.floor((num - 1) / spots.length);
      if (ring === 0) {
        sx = sp.x;
        sy = sp.y;
        sz = sp.z;
      } else {
        const ang = ((num - 1) / flock.total) * Math.PI * 2;
        const pt = h.openSpot(sp.x + Math.cos(ang) * 1.4, sp.y, sp.z + Math.sin(ang) * 1.4);
        sx = pt.x;
        sy = pt.y;
        sz = pt.z;
      }
    } else {
      const ang = ((num - 1) / flock.total) * Math.PI * 2;
      const pt = h.openSpot(root.x + Math.cos(ang) * 1.6, root.y, root.z + Math.sin(ang) * 1.6);
      sx = pt.x;
      sy = pt.y;
      sz = pt.z;
    }
    const child = h.spawn(ZT.SHEEP, sx, sy, sz, root);
    if (root.dormant) child.dormant = true;
    const cs = state<SheepState>(child);
    if (spots.length >= 2) {
      const next = spots[cs.spotIdx];
      h.face(child, next.x, next.z);
    }
  }
  syncAux(flock, h);
  const alive = livingMembers(flock, h);
  const lit = alive.find((m) => state<SheepState>(m).num === flock.litNum) ?? root;
  h.fx(lit, BFX.SHEEP_COUNT, lit.x, lit.y, lit.z, flock.litNum, alive.length);
}

/** Once-per-tick flock maintenance: cleanup if root was removed, sibling spawn, lit rotation, debug overlay. */
function tickFlock(flock: Flock, h: BossHost, dt: number): boolean {
  if (flock.lastTickAt === h.time) return true;
  if (flock.root.hp > 0 && !h.zombies.has(flock.root.id)) {
    for (const m of flock.members) {
      if (h.zombies.has(m.id)) h.remove(m);
    }
    return false;
  }
  flock.lastTickAt = h.time;
  const justSpawned = !flock.spawned;
  ensureFlock(flock, h);
  const alive = livingMembers(flock, h);
  if (!alive.length) return false;

  if (alive.length === 1) {
    const last = alive[0];
    const ls = state<SheepState>(last);
    if (flock.litNum !== ls.num) {
      flock.litNum = ls.num;
      setAux(last, ls);
      h.fx(last, BFX.SHEEP_COUNT, last.x, last.y, last.z, flock.litNum, 1);
    }
  } else {
    if (!alive.some((m) => state<SheepState>(m).num === flock.litNum)) {
      flock.litNum = state<SheepState>(alive[0]).num;
      flock.litT = litDuration(alive.length);
      syncAux(flock, h);
    } else if (!justSpawned) {
      const maxLit = litDuration(alive.length);
      if (flock.litT > maxLit) flock.litT = maxLit;
      flock.litT -= dt;
      if (flock.litT <= 0) {
        flock.litNum = nextLitNum(alive, flock.litNum);
        flock.litT = maxLit;
        syncAux(flock, h);
        const lit = alive.find((m) => state<SheepState>(m).num === flock.litNum)!;
        h.fx(lit, BFX.SHEEP_COUNT, lit.x, lit.y, lit.z, flock.litNum, alive.length);
      }
    }
  }

  overlay(flock, alive, h);
  return true;
}

function findContactHit(z: Zombie, h: BossHost): Player | null {
  for (const p of h.players.values()) {
    if (p.st !== PSTATE.ALIVE || h.benched(p)) continue;
    if (Math.abs(p.gy - z.y) > REACH_DY) continue;
    if (dist(z.x, z.z, p.x, p.z) <= HIT_REACH) return p;
  }
  return null;
}

function patrolMove(z: Zombie, s: SheepState, h: BossHost, dt: number, aliveCount: number): void {
  const spots = s.flock.spots;
  const slow = (z.slowUntil ?? 0) > h.time ? SPLASH.bossSlow : 1;
  const span = Math.max(1, s.flock.total - (SHEEP.enragedLeft + 1));
  const prog = Math.min(1, Math.max(0, (s.flock.total - aliveCount) / span));
  const spd = (T.speed + (SHEEP.enragedSpeed - T.speed) * 0.4 * prog) * slow;

  const cand = h.candidates(z);
  const nearRing =
    spots.length >= 2 &&
    cand.some((p) =>
      spots.some(
        (sp) =>
          Math.abs(p.gy - sp.y) <= REACH_DY && dist(p.x, p.z, sp.x, sp.z) <= SHEEP.pounceRange + 8,
      ),
    );
  if (!nearRing) {
    h.chase(z, dt, spd / T.speed);
    return;
  }

  const wp = spots[s.spotIdx];
  const px = z.x;
  const pz = z.z;
  let dx = wp.x - z.x;
  let dz = wp.z - z.z;
  const d = Math.hypot(dx, dz);
  if (d > 1e-3) {
    dx /= d;
    dz /= d;
  }
  const minSep = T.radius * 2.2;
  for (const m of s.flock.members) {
    if (m === z || m.hp <= 0 || !h.zombies.has(m.id)) continue;
    const ox = z.x - m.x;
    const oz = z.z - m.z;
    const od = Math.hypot(ox, oz);
    if (od > 1e-3 && od < minSep) {
      const k = ((minSep - od) / minSep) * 1.2;
      dx += (ox / od) * k;
      dz += (oz / od) * k;
    }
  }
  const len = Math.hypot(dx, dz) || 1;
  const step = Math.min(spd * dt, Math.max(0.05, d));
  h.moveBy(z, (dx / len) * step, (dz / len) * step);
  h.face(z, wp.x, wp.z);
  z.st = ZSTATE.RUN;

  const moved = Math.hypot(z.x - px, z.z - pz);
  s.hopDist += moved;
  if (s.hopDist >= SHEEP.hopDist) {
    s.hopDist -= SHEEP.hopDist;
    h.fx(z, BFX.SHEEP_HOP, z.x, z.y, z.z, s.num);
  }

  if (dist(z.x, z.z, wp.x, wp.z) <= 1.2 && Math.abs(wp.y - z.y) <= REACH_DY) {
    s.spotIdx = (s.spotIdx + 1) % spots.length;
    s.stuckT = 0;
    s.spx = z.x;
    s.spz = z.z;
    return;
  }

  s.stuckT += dt;
  if (s.stuckT >= SHEEP.stuckChase) {
    if (Math.hypot(z.x - s.spx, z.z - s.spz) < 0.45) {
      s.spotIdx = (s.spotIdx + 1) % spots.length;
    }
    s.stuckT = 0;
    s.spx = z.x;
    s.spz = z.z;
  }
}

function overlay(flock: Flock, alive: Zombie[], h: BossHost): void {
  for (const m of alive) {
    const ms = state<SheepState>(m);
    if (ms.num === flock.litNum) {
      debugShape(
        h,
        `sheeplit${flock.root.id}`,
        DSHAPE.RING,
        [m.x, m.y + 0.12, m.z, T.radius + 0.4],
        0xffd43b,
        0.15,
      );
    }
  }
  if (alive.length > SHEEP.enragedLeft && flock.spots.length >= 2) {
    for (let i = 0; i < flock.spots.length; i++) {
      const a = flock.spots[i];
      const b = flock.spots[(i + 1) % flock.spots.length];
      debugShape(
        h,
        `sheeploop${flock.root.id}_${i}`,
        DSHAPE.SEG,
        [a.x, a.y + 0.1, a.z, b.x, b.y + 0.1, b.z],
        0xffd6e3,
        0.15,
      );
    }
  }
}

export const sheep: BossDef = {
  types: [ZT.SHEEP],

  spawn(z, h, parent) {
    if (parent && parent.type === ZT.SHEEP && parent.bs) {
      const ps = state<SheepState>(parent);
      const flock = ps.flock;
      const num = flock.members.length + 1;
      const s: SheepState = {
        flock,
        num,
        act: AS.PATROL,
        t: 0,
        nextAct: AS.POUNCE,
        atkCd: SHEEP.pounceEvery[0] * (0.4 + 0.6 * (num / flock.total)),
        spotIdx: flock.spots.length ? num % flock.spots.length : 0,
        hopDist: 0,
        dx: 0,
        dz: -1,
        stuckT: 0,
        spx: z.x,
        spz: z.z,
        hitFxAt: -1e9,
      };
      flock.members.push(z);
      z.bs = s;
      setAux(z, s);
      return;
    }

    const total = h.players.size <= 1 ? SHEEP.soloCount : SHEEP.count;
    const spots = buildSpots(z, h);
    const flock: Flock = {
      root: z,
      total,
      spots,
      members: [z],
      litNum: 1,
      litT: litDuration(total),
      spawned: false,
      lastTickAt: -1,
      enragedMsg: false,
    };
    const s: SheepState = {
      flock,
      num: 1,
      act: AS.PATROL,
      t: 0,
      nextAct: AS.POUNCE,
      atkCd: SHEEP.pounceEvery[0] * 0.4,
      spotIdx: spots.length >= 2 ? 1 % spots.length : 0,
      hopDist: 0,
      dx: 0,
      dz: -1,
      stuckT: 0,
      spx: z.x,
      spz: z.z,
      hitFxAt: -1e9,
    };
    z.bs = s;
    setAux(z, s);
  },

  tick(z, h, dt) {
    const s = state<SheepState>(z);
    if (!tickFlock(s.flock, h, dt)) return;

    if (z.dormant) {
      const near = h
        .candidates(z)
        .some((p) => Math.abs(p.gy - z.y) < REACH_DY && dist(z.x, z.z, p.x, p.z) < 15);
      if (!near) {
        z.st = ZSTATE.IDLE;
        setAux(z, s);
        return;
      }
      for (const m of s.flock.members) m.dormant = false;
    }

    const alive = livingMembers(s.flock, h);
    const enraged = alive.length <= SHEEP.enragedLeft;
    const tgt = h.target(z);

    if (s.act === AS.WINDUP) {
      if (tgt && tgt.st === PSTATE.ALIVE && Math.abs(tgt.gy - z.y) < REACH_DY) {
        h.face(z, tgt.x, tgt.z);
      }
      z.st = ZSTATE.WINDUP;
      s.t -= dt;
      if (s.t <= 0) {
        let dx = -Math.sin(z.ry);
        let dz = -Math.cos(z.ry);
        if (tgt && tgt.st === PSTATE.ALIVE) {
          const tx = tgt.x - z.x;
          const tz = tgt.z - z.z;
          const td = Math.hypot(tx, tz);
          if (td > 1e-3) {
            dx = tx / td;
            dz = tz / td;
          }
        }
        s.dx = dx;
        s.dz = dz;
        if (s.nextAct === AS.CHARGE) {
          s.act = AS.CHARGE;
          s.t = SHEEP.chargeTime;
          z.st = ZSTATE.CHARGE;
        } else {
          s.act = AS.POUNCE;
          s.t = SHEEP.pounceTime;
          z.st = ZSTATE.LEAP;
          h.fx(z, BFX.SHEEP_HOP, z.x, z.y, z.z, s.num);
        }
      }
    } else if (s.act === AS.POUNCE) {
      s.t -= dt;
      z.st = ZSTATE.LEAP;
      const px = z.x;
      const pz = z.z;
      const step = SHEEP.pounceSpeed * dt;
      h.moveBy(z, s.dx * step, s.dz * step);
      const moved = Math.hypot(z.x - px, z.z - pz);
      const hit = findContactHit(z, h);
      if (hit) {
        h.damagePlayer(hit, SHEEP.pounceDmg, z.x, z.z);
        if (hit.st === PSTATE.ALIVE) h.knockdown(hit, SHEEP.pounceKd, z.x, z.z, SHEEP.pouncePush);
        s.act = AS.RECOVER;
        s.t = SHEEP.recover;
        s.atkCd = pounceCooldown(s.flock, alive.length);
        z.st = ZSTATE.IDLE;
      } else if (s.t <= 0 || moved < step * 0.2) {
        s.act = AS.RECOVER;
        s.t = SHEEP.recover;
        s.atkCd = pounceCooldown(s.flock, alive.length);
        z.st = ZSTATE.IDLE;
      }
    } else if (s.act === AS.CHARGE) {
      s.t -= dt;
      z.st = ZSTATE.CHARGE;
      const px = z.x;
      const pz = z.z;
      const step = SHEEP.chargeSpeed * dt;
      h.moveBy(z, s.dx * step, s.dz * step);
      const moved = Math.hypot(z.x - px, z.z - pz);
      const hit = findContactHit(z, h);
      if (hit) {
        h.damagePlayer(hit, SHEEP.chargeDmg, z.x, z.z);
        if (hit.st === PSTATE.ALIVE) h.knockdown(hit, SHEEP.chargeKd, z.x, z.z, SHEEP.chargePush);
        s.act = AS.RECOVER;
        s.t = SHEEP.recover;
        s.atkCd = SHEEP.chargeCd;
        z.st = ZSTATE.IDLE;
      } else if (moved < step * 0.25) {
        // Wall slam: stun + recover.
        s.act = AS.RECOVER;
        s.t = 0;
        s.atkCd = SHEEP.chargeCd;
        z.stun = SHEEP.chargeWallRecover;
        z.vx = -s.dx * 2.5;
        z.vz = -s.dz * 2.5;
        z.st = ZSTATE.STAGGER;
      } else if (s.t <= 0) {
        s.act = AS.RECOVER;
        s.t = SHEEP.recover;
        s.atkCd = SHEEP.chargeCd;
        z.st = ZSTATE.IDLE;
      }
    } else if (s.act === AS.RECOVER) {
      z.st = ZSTATE.IDLE;
      s.t -= dt;
      if (s.t <= 0) {
        s.act = AS.PATROL;
        z.st = ZSTATE.RUN;
      }
    } else {
      // AS.PATROL
      s.atkCd = Math.max(0, s.atkCd - dt);
      const inClose =
        tgt !== null && Math.abs(tgt.gy - z.y) < REACH_DY && dist(z.x, z.z, tgt.x, tgt.z) < T.range;
      if (z.st === ZSTATE.ATTACK || inClose) {
        meleeTick(z, h, dt, T.dmg, SHEEP.swatPush);
      } else if (
        s.atkCd <= 0 &&
        tgt &&
        tgt.st === PSTATE.ALIVE &&
        Math.abs(tgt.gy - z.y) < REACH_DY
      ) {
        const d = dist(z.x, z.z, tgt.x, tgt.z);
        const maxR = enraged ? SHEEP.pounceRange + 4 : SHEEP.pounceRange;
        const minR = enraged ? 2.2 : 0;
        if (d >= minR && d <= maxR && h.sight(z.x, z.y, z.z, tgt.x, tgt.gy, tgt.z)) {
          s.act = AS.WINDUP;
          s.nextAct = enraged ? AS.CHARGE : AS.POUNCE;
          s.t = enraged ? SHEEP.chargeWindup : SHEEP.windup;
          z.st = ZSTATE.WINDUP;
          z.target = tgt.id;
          h.face(z, tgt.x, tgt.z);
          h.fx(z, BFX.SHEEP_WINDUP, z.x, z.y, z.z, s.t, enraged ? 1 : 0);
          setAux(z, s);
          return;
        }
      }

      if (s.act === AS.PATROL && z.st !== ZSTATE.ATTACK) {
        if (enraged) {
          h.chase(z, dt, SHEEP.enragedSpeed / T.speed);
        } else {
          patrolMove(z, s, h, dt, alive.length);
        }
      }
    }

    setAux(z, s);
  },

  damage(z, dmg, hit, by, h) {
    const s = state<SheepState>(z);
    const isLit = s.num === s.flock.litNum;
    if (hit.kind !== 'fire' || h.time - s.hitFxAt >= 0.4) {
      s.hitFxAt = h.time;
      h.fx(z, BFX.SHEEP_HIT, z.x, z.y, z.z, by ? by.id : 0, isLit ? 1 : 0);
    }
    return dmg * (isLit ? SHEEP.litMul : SHEEP.unlitMul);
  },

  died(z, _by, h) {
    const s = state<SheepState>(z);
    const flock = s.flock;
    const alive = livingMembers(flock, h, z);
    if (!alive.length) {
      h.msg('The Counting Sheep are down!');
      return;
    }

    if (alive.length <= SHEEP.enragedLeft && !flock.enragedMsg) {
      flock.enragedMsg = true;
      h.msg('Only three sheep left — watch out for charges!');
    }

    if (s.num === flock.litNum) {
      flock.litNum = nextLitNum(alive, s.num);
      flock.litT = litDuration(alive.length);
      syncAux(flock, h);
      const lit = alive.find((m) => state<SheepState>(m).num === flock.litNum)!;
      h.fx(lit, BFX.SHEEP_COUNT, lit.x, lit.y, lit.z, flock.litNum, alive.length);
    } else if (alive.length <= SHEEP.enragedLeft && flock.litT > SHEEP.enragedLitTime) {
      flock.litT = SHEEP.enragedLitTime;
    }
  },

  frozen(z, h) {
    const s = state<SheepState>(z);
    if (z === s.flock.root) ensureFlock(s.flock, h);
    setAux(z, s);
  },
};
