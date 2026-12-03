// Night Nurse (夜班護士), chapter 2's signature boss. Boss agent A owns this file. docs/boss-contract.md,
// spec: docs/specials-review.zh-hant.html part 3. Tuning: shared/bosses.ts NURSE.
//
// A support boss that teaches "kill the healer's tools first":
// - Tuck (BACT.nurse.TUCK): every NURSE.tuckEvery[bags popped] s she picks the nearest common that died in the last
//   corpseAge s within tuckRange, on her floor and in her sight, and stands still beaming it (BFX.TUCK) for
//   riseDelay s; then it stands back up (BFX.TUCK_RISE). Killing her mid-beam leaves it dead.
// - IV bags (BPART.BAG0..2 on her cart, bagHp each, their own health: a bag hit takes nothing off hers). Each pop
//   (BFX.BAG_POP) slows her tucks (5 -> 7.5 -> 11 s); the third stops them and enrages her (BFX.ENRAGE,
//   BFLAG.NURSE_ENRAGED): enragedSpeed x speed, enragedDmg melee.
// - Sheet (BACT.nurse.THROW_WINDUP): a standing survivor she can see between sheetMin and sheetRange, the furthest
//   (the one hanging back to shoot bags). sheetWindup s arm back (the aux act is the telegraph), then BFX.SHEET_THROW
//   at where they stand; sheetFlight s later anyone still within sheetHit of that spot is covered (h.sheet,
//   sheetTime s; a teammate's shove clears it). Stepping aside dodges it.
// - Otherwise she chases and swings (ZTYPES dmg 15, knock NURSE.knock).
// Cheese guard as the Snacker's: no walkable way to anyone for stuckAfter s = damage x stuckMul; the sheet still
// reaches a perched survivor in sight.
import { PSTATE, ZSTATE, ZT, ZTYPES } from '../../shared/constants';
import { BACT, BFLAG, BFX, BPART, NURSE, bossParts, packAux, partWorld } from '../../shared/bosses';
import { dist, dist3 } from '../../shared/geom';
import { DSHAPE } from '../../shared/testcmd';
import { REACH_DY } from '../tuning';
import { debugShape } from '../sandbox';
import type { Corpse, Player, Zombie } from '../types';
import type { BossDef, BossHost } from './types';
import { meleeTick, state } from './kit';

const A = BACT.nurse;
const ALL_BAGS = 7;

interface S {
  act: number;
  /** Bag i popped = bit (1 << i) (the same bits as BFLAG.NURSE_BAG0 << i). */ popped: number;
  /** Health left in each bag. */ bags: number[];
  /** Tuck cooldown (s), beam time left (s), the corpse being tucked in. */ tuckT: number;
  beamT: number;
  corpse: Corpse | null;
  /** Sheet cooldown (s), windup left (s), who it's for. */ sheetCd: number;
  windT: number;
  sheetTgt: number;
  /** A sheet in the air: seconds to landing, for whom, where it lands. */ flightT: number;
  flightTgt: number;
  aimX: number;
  aimZ: number;
  /** Seconds with no walkable way to its target. */ stuck: number;
}

const st = (z: Zombie): S => state<S>(z);
const count = (bits: number): number => (bits & 1) + ((bits >> 1) & 1) + ((bits >> 2) & 1);
const enraged = (s: S): boolean => s.popped === ALL_BAGS;
const setAux = (z: Zombie, s: S): void => {
  z.aux = packAux(s.act, (s.popped * BFLAG.NURSE_BAG0) | (enraged(s) ? BFLAG.NURSE_ENRAGED : 0));
};
const scratch = { x: 0, y: 0, z: 0 };

export const nurse: BossDef = {
  types: [ZT.NURSE],

  spawn(z) {
    const s: S = {
      act: A.IDLE,
      popped: 0,
      bags: [NURSE.bagHp, NURSE.bagHp, NURSE.bagHp],
      tuckT: NURSE.firstTuck,
      beamT: 0,
      corpse: null,
      sheetCd: NURSE.firstSheet,
      windT: 0,
      sheetTgt: 0,
      flightT: 0,
      flightTgt: 0,
      aimX: 0,
      aimZ: 0,
      stuck: 0,
    };
    z.bs = s;
    setAux(z, s);
  },

  tick(z, h, dt) {
    const s = st(z);
    s.sheetCd -= dt;
    if (!enraged(s)) s.tuckT -= dt;
    if (s.flightT > 0 && (s.flightT -= dt) <= 0) land(h, s);
    switch (s.act) {
      case A.TUCK: {
        const c = s.corpse!;
        z.st = ZSTATE.IDLE;
        h.face(z, c.x, c.z);
        debugShape(
          h,
          `tuck${z.id}`,
          DSHAPE.SEG,
          [z.x, z.y + 1.6, z.z, c.x, c.y + 0.3, c.z],
          0xb197fc,
          0.2,
        );
        if ((s.beamT -= dt) <= 0) {
          const nz = h.spawn(c.type, c.x, c.y, c.z);
          h.fx(z, BFX.TUCK_RISE, c.x, c.y, c.z, nz.id, 0);
          s.corpse = null;
          s.act = A.IDLE;
          s.tuckT = NURSE.tuckEvery[count(s.popped)] ?? Infinity;
          z.st = ZSTATE.RUN;
        }
        break;
      }
      case A.THROW_WINDUP: {
        const p = h.players.get(s.sheetTgt);
        z.st = ZSTATE.WINDUP; // the arm-back pose and the sound's wind-up cue (client keys it off WINDUP + the aux act)
        if (p) h.face(z, p.x, p.z);
        if ((s.windT -= dt) <= 0) {
          if (p && p.st === PSTATE.ALIVE && !p.pinned) {
            s.flightT = NURSE.sheetFlight;
            s.flightTgt = p.id;
            s.aimX = p.x;
            s.aimZ = p.z;
            h.fx(z, BFX.SHEET_THROW, p.x, p.gy, p.z, p.id, NURSE.sheetFlight);
            debugShape(
              h,
              `sheet${z.id}`,
              DSHAPE.RING,
              [p.x, p.gy + 0.05, p.z, NURSE.sheetHit],
              0xe6e6ff,
              NURSE.sheetFlight,
            );
          }
          s.act = A.IDLE;
          s.sheetCd = NURSE.sheetCd;
          z.st = ZSTATE.RUN;
        }
        break;
      }
      default:
        idle(z, h, s, dt);
    }
    setAux(z, s);
  },

  damage(z, dmg, hit, _by, h) {
    const s = st(z);
    const i = hit.part - BPART.BAG0;
    const mul = s.stuck > NURSE.stuckAfter ? NURSE.stuckMul : 1;
    if (i >= 0 && i < 3) {
      if (s.popped & (1 << i)) return dmg * mul; // already gone (combat drops such claims to body anyway)
      s.bags[i] -= dmg * mul;
      if (s.bags[i] <= 0) pop(z, h, s, i);
      return 0;
    }
    return dmg * mul;
  },
};

/** Chase and swing; start a tuck or a sheet throw when one is due. */
function idle(z: Zombie, h: BossHost, s: S, dt: number): void {
  if (z.st !== ZSTATE.ATTACK) {
    if (!enraged(s) && s.tuckT <= 0) {
      const c = pickCorpse(z, h);
      if (c) {
        h.takeCorpse(c);
        s.corpse = c;
        s.beamT = NURSE.riseDelay;
        s.act = A.TUCK;
        z.st = ZSTATE.IDLE;
        h.face(z, c.x, c.z);
        h.fx(z, BFX.TUCK, c.x, c.y, c.z, NURSE.riseDelay, 0);
        return;
      }
    }
    if (s.sheetCd <= 0) {
      const p = pickSheet(z, h);
      if (p) {
        s.sheetTgt = p.id;
        s.windT = NURSE.sheetWindup;
        s.act = A.THROW_WINDUP;
        z.st = ZSTATE.WINDUP;
        h.face(z, p.x, p.z);
        return;
      }
    }
  }
  const mad = enraged(s);
  meleeTick(
    z,
    h,
    dt,
    mad ? NURSE.enragedDmg : ZTYPES[z.type].dmg,
    mad ? NURSE.enragedKnock : NURSE.knock,
  );
  s.stuck = z.st === ZSTATE.IDLE ? s.stuck + dt : 0;
}

/** The nearest fresh common corpse in range, on her floor and in her sight. */
function pickCorpse(z: Zombie, h: BossHost): Corpse | null {
  let best: Corpse | null = null,
    bd = Infinity;
  for (const c of h.corpses()) {
    if (h.time - c.t > NURSE.corpseAge || Math.abs(c.y - z.y) >= REACH_DY) continue;
    const d = dist3(z.x, z.y, z.z, c.x, c.y, c.z);
    if (d > NURSE.tuckRange || d >= bd || !h.sight(z.x, z.y, z.z, c.x, c.y, c.z)) continue;
    best = c;
    bd = d;
  }
  return best;
}

/** Who gets the sheet: a free standing survivor in sight within reach, the furthest one (the one hanging back). */
function pickSheet(z: Zombie, h: BossHost): Player | null {
  let best: Player | null = null,
    bd = -1;
  for (const p of h.players.values()) {
    if (p.st !== PSTATE.ALIVE || p.pinned || p.sheetT > 0 || p.kdT > 0) continue;
    const d = dist(z.x, z.z, p.x, p.z);
    if (
      d < NURSE.sheetMin ||
      d > NURSE.sheetRange ||
      d <= bd ||
      !h.sight(z.x, z.y, z.z, p.x, p.gy, p.z)
    )
      continue;
    best = p;
    bd = d;
  }
  return best;
}

/** The sheet comes down where it was aimed: whoever it was for and is still under it is covered. */
function land(h: BossHost, s: S): void {
  const p = h.players.get(s.flightTgt);
  s.flightTgt = 0;
  if (p && p.st === PSTATE.ALIVE && !p.pinned && dist(p.x, p.z, s.aimX, s.aimZ) <= NURSE.sheetHit)
    h.sheet(p, NURSE.sheetTime);
}

/** IV bag i burst. The third one enrages her. */
function pop(z: Zombie, h: BossHost, s: S, i: number): void {
  // Where it hung, before the aux bit hides it from bossParts.
  const sph = bossParts(z.type, z.aux).find((p) => p.part === BPART.BAG0 + i);
  if (sph) partWorld(sph, z.x, z.y, z.z, z.ry, scratch);
  else {
    scratch.x = z.x;
    scratch.y = z.y + 2;
    scratch.z = z.z;
  }
  s.popped |= 1 << i;
  s.bags[i] = 0;
  const left = 3 - count(s.popped);
  h.fx(z, BFX.BAG_POP, scratch.x, scratch.y, scratch.z, i, left);
  if (left === 0) {
    z.speed = ZTYPES[z.type].speed * NURSE.enragedSpeed;
    h.fx(z, BFX.ENRAGE, z.x, z.y, z.z, 0, 0);
    h.msg('The Night Nurse is furious!');
  }
  setAux(z, s);
}
