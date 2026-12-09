// The Under-Bed (docs/ch5-contract.md; tuning and the full rule: shared/specials.ts UNDERBED). It hides under a car or a
// bed at one of the map's Hide spots with only its slippers showing, giggles when someone comes near, and grabs the
// ankle of whoever then walks within reach. Its victim is rooted (a pin by an isRooter zombie): they can't walk but can
// still shoot, and do. A teammate's shove (on the victim or on it), UNDERBED.breakDmg of survivors' fire, holdMax or the
// solo break has it let go and crawl out; one shot while it hides flushes it out before it grabs anyone. Out, it is a
// slow special on foot that never hides again.
//
// Acts (aux, UBACT) and states (ZombieSnap state), for the renderer and the sound:
//   HIDE + IDLE   under its prop at the spot (slippers only, zedHitSpheres). Giggles: BFX.UB_GIGGLE (a = s until armed, 0 = a reminder).
//   GRAB + PIN    holding `target`'s ankle (BFX.UB_GRAB once; BFX.UB_HIT as damage breaks its grip).
//   OUT  + STAGGER  crawling out (BFX.UB_OUT once): UNDERBED.outStun s, sliding out from under the prop.
//   OUT  + RUN / ATTACK / STAGGER  on foot.
import { PSTATE, ZSTATE, ZT, ZTYPES } from '../../shared/constants';
import { BFX, packAux } from '../../shared/bosses';
import type { Hide } from '../../shared/level';
import { UBACT, UNDERBED } from '../../shared/specials';
import { REACH_DY } from '../tuning';
import type { Player, Zombie } from '../types';
import { meleeTick, state } from '../bosses/kit';
import type { BossDef, BossHost } from '../bosses/types';
import { debugShape } from '../sandbox';
import { DSHAPE } from '../../shared/testcmd';

interface St {
  act: number;
  /** The spot it hides at (where the slippers show) and the way out from under its prop; fx = fz = 0 if it never hid. */
  hx: number;
  hy: number;
  hz: number;
  fx: number;
  fz: number;
  /** HIDE: room time it is armed (Infinity: settled, no giggle yet), of its last giggle, and when a survivor was last within `notice`. */
  armAt: number;
  gigAt: number;
  nearAt: number;
  /** GRAB: survivors' damage this hold (toward breakDmg), and the clock toward the next chunk of damage. */
  hit: number;
  acc: number;
  /** Room time it let go of someone (UNDERBED.again), -Infinity if never. */
  freedAt: number;
}

const fresh = (): St => ({
  act: UBACT.OUT,
  hx: 0,
  hy: 0,
  hz: 0,
  fx: 0,
  fz: 0,
  armAt: Infinity,
  gigAt: -Infinity,
  nearAt: -Infinity,
  hit: 0,
  acc: 0,
  freedAt: -Infinity,
});
/** A low line from its slippers to a survivor's shins: it notices and grabs only what it can reach round. */
const lowLine = (z: Zombie, p: Player, h: BossHost): boolean =>
  h.los(z.x, z.y + 0.3, z.z, p.x, p.gy + 0.6, p.z);

/** Put a freshly spawned Under-Bed `z` under hide spot `hd` (server/specials/hiders.ts, the Testing Room's 'trigger hide'). */
export function hideAt(z: Zombie, hd: Hide): void {
  const s = fresh();
  s.act = UBACT.HIDE;
  s.hx = hd.x;
  s.hy = hd.y;
  s.hz = hd.z;
  s.fx = hd.fx;
  s.fz = hd.fz;
  z.bs = s;
  z.x = hd.x;
  z.y = hd.y;
  z.z = hd.z;
  z.ry = Math.atan2(-hd.fx, -hd.fz);
  z.st = ZSTATE.IDLE;
  z.aux = packAux(UBACT.HIDE, 0);
  z.keep = true;
  z.dormant = true;
  z.vx = z.vz = 0;
}

/**
 * Team-wide pacing: no grab while a survivor is down (as the director rolls no grabbers then), while UNDERBED.holds
 * survivors are already held by Under-Beds, or within UNDERBED.again s of one letting go of someone.
 */
function mayGrab(h: BossHost): boolean {
  for (const p of h.players.values()) if (p.st === PSTATE.DOWN) return false;
  let held = 0;
  for (const o of h.zombies.values()) {
    if (o.type !== ZT.UNDERBED || o.hp <= 0) continue;
    const s = state<St>(o);
    if (s.act === UBACT.GRAB) held++;
    if (h.time - s.freedAt < UNDERBED.again) return false;
  }
  const n = Math.min(Math.max(h.players.size, 1), UNDERBED.holds.length);
  return held < UNDERBED.holds[n - 1];
}

/**
 * Out from under (or out of a hold that already ended): stunned UNDERBED.outStun s while it slides out from under its
 * prop, then on foot for good. `victim`: who it held (let go of here if still held), else null. `by`: UB_OUT's b.
 */
function comeOut(z: Zombie, h: BossHost, victim: Player | null, by: number): void {
  const s = state<St>(z),
    was = s.act;
  s.act = UBACT.OUT;
  z.aux = packAux(UBACT.OUT, 0);
  z.keep = false;
  z.dormant = false;
  if (was === UBACT.GRAB) s.freedAt = h.time;
  if (victim && victim.pinned === z.id) h.unpin(victim);
  if (z.hp <= 0) return;
  // Its spot is just outside the prop's edge, its body still under it: step clear first, then crawl on out.
  if (s.fx || s.fz) {
    const x = s.hx + s.fx * 0.25,
      zz = s.hz + s.fz * 0.25;
    if (!h.L.boxBlocked(x, s.hy, zz, ZTYPES[ZT.UNDERBED].radius, h.doors)) {
      z.x = x;
      z.z = zz;
    }
  }
  z.st = ZSTATE.STAGGER;
  z.stun = Math.max(z.stun, UNDERBED.outStun);
  z.vx = s.fx * UNDERBED.crawl;
  z.vz = s.fz * UNDERBED.crawl;
  h.fx(z, BFX.UB_OUT, z.x, z.y, z.z, victim ? victim.id : 0, by);
}

function tickHide(z: Zombie, h: BossHost, s: St): void {
  // Asleep to the director (no special slot, never culled), and kept on its spot whatever bumps it.
  z.st = ZSTATE.IDLE;
  z.dormant = true;
  z.keep = true;
  z.vx = z.vz = 0;
  z.x = s.hx;
  z.y = s.hy;
  z.z = s.hz;
  const t = h.time;
  let near = false,
    reach: Player | null = null,
    rd = Infinity;
  for (const p of h.candidates(z)) {
    if (p.pinned || p.kdT > 0 || h.riding(p) || Math.abs(p.gy - z.y) > REACH_DY) continue;
    const d = Math.hypot(p.x - z.x, p.z - z.z);
    if (d > UNDERBED.notice || !lowLine(z, p, h)) continue;
    near = true;
    if (d <= UNDERBED.grabR && d < rd) {
      rd = d;
      reach = p;
    }
  }
  if (near) s.nearAt = t;
  // Testing Room overlay: where it notices (white; gold once armed) and where it grabs (red).
  debugShape(
    h,
    `ub${z.id}n`,
    DSHAPE.RING,
    [s.hx, s.hy + 0.05, s.hz, UNDERBED.notice],
    s.armAt <= t ? 0xffd43b : 0xffffff,
    0.15,
  );
  debugShape(
    h,
    `ub${z.id}g`,
    DSHAPE.RING,
    [s.hx, s.hy + 0.05, s.hz, UNDERBED.grabR],
    0xff6b6b,
    0.15,
  );
  if (s.armAt === Infinity) {
    if (!near) return;
    // The tell: a giggle, then armed.
    s.armAt = t + UNDERBED.tell;
    s.gigAt = t;
    h.fx(z, BFX.UB_GIGGLE, s.hx, s.hy, s.hz, UNDERBED.tell);
    return;
  }
  if (!near) {
    if (t - s.nearAt >= UNDERBED.calm) s.armAt = Infinity;
    return;
  }
  if (t - s.gigAt >= UNDERBED.giggleEvery) {
    s.gigAt = t;
    h.fx(z, BFX.UB_GIGGLE, s.hx, s.hy, s.hz, 0);
  }
  if (t < s.armAt || !reach || !mayGrab(h)) return;
  z.dormant = false;
  s.act = UBACT.GRAB;
  s.hit = 0;
  s.acc = 0;
  h.grab(z, reach); // (it keeps facing out from under its prop: the renderer reaches its arm to the victim, 'pin')
  z.aux = packAux(UBACT.GRAB, 0);
  h.fx(z, BFX.UB_GRAB, z.x, z.y, z.z, reach.id);
  h.msg(`Something under there has ${reach.name} by the ankle!`);
}

function tickGrab(z: Zombie, h: BossHost, s: St, dt: number): void {
  // The room drops the hold if they go down or it is stunned (released() then has it out).
  const v = h.players.get(z.target);
  if (!v || v.pinned !== z.id || v.st !== PSTATE.ALIVE) {
    comeOut(z, h, null, 0);
    return;
  }
  z.st = ZSTATE.PIN;
  z.dormant = false;
  z.keep = true;
  z.vx = z.vz = 0;
  z.x = s.hx;
  z.y = s.hy;
  z.z = s.hz;
  z.pinT += dt;
  // A steady squeeze: quiet chunks (no flinch), so the victim's aim at their own feet stays theirs.
  s.acc += dt;
  if (s.acc >= UNDERBED.tick) {
    s.acc -= UNDERBED.tick;
    h.damagePlayer(v, UNDERBED.dps * UNDERBED.tick, z.x, z.z, true);
  }
  if (v.pinned !== z.id) return;
  if (z.pinT >= UNDERBED.holdMax || (z.pinT >= UNDERBED.soloBreak && !h.helpers(v))) {
    h.msg(`The Under-Bed lets go of ${v.name}.`);
    comeOut(z, h, v, 0);
  }
}

export const underbed: BossDef = {
  types: [ZT.UNDERBED],
  // Spawned plain (the dev spawn, a Testing Room 'spawn underbed'): already out, on foot. hideAt puts one under a prop.
  spawn(z) {
    z.bs = fresh();
    z.aux = packAux(UBACT.OUT, 0);
  },
  tick(z, h, dt) {
    const s = state<St>(z);
    if (s.act === UBACT.HIDE) tickHide(z, h, s);
    else if (s.act === UBACT.GRAB) tickGrab(z, h, s, dt);
    else {
      z.keep = false;
      meleeTick(z, h, dt, undefined, 4);
    }
  },
  damage(z, dmg, _hit, by, h) {
    const s = state<St>(z);
    // Hiding: anything that hurts it short of killing it has it out (BFX.UB_OUT, b = 0).
    if (s.act === UBACT.HIDE) {
      if (dmg < z.hp) comeOut(z, h, null, 0);
      return dmg;
    }
    if (s.act !== UBACT.GRAB || !by) return dmg;
    // Holding: survivors' damage (its victim's own fire included) breaks its grip at breakDmg.
    s.hit += dmg;
    if (dmg >= z.hp) return dmg;
    const v = h.players.get(z.target) ?? null;
    if (s.hit >= UNDERBED.breakDmg) {
      if (v && by.id === v.id) h.msg(`${v.name} kicked free of the Under-Bed!`);
      comeOut(z, h, v, 1);
    } else h.fx(z, BFX.UB_HIT, z.x, z.y, z.z, v ? v.id : 0, s.hit / UNDERBED.breakDmg);
    return dmg;
  },
  // A shove on it, hiding or holding, has it out (its victim's own shove does nothing: their way out is their gun).
  // Once out it is shoved like any special.
  shovedSpecial(z, p, h) {
    const s = state<St>(z);
    if (s.act === UBACT.OUT) return false;
    if (s.act === UBACT.GRAB && p.id === z.target) return true;
    comeOut(z, h, s.act === UBACT.GRAB ? (h.players.get(z.target) ?? null) : null, 1);
    return true;
  },
  // Let go for any other reason (a teammate shoved the victim free, they went down, a stun, its death): it comes out.
  released(z, p, h) {
    const s = state<St>(z);
    if (s.act !== UBACT.GRAB) return;
    // (`p` is already let go of: comeOut only names them in UB_OUT.)
    comeOut(z, h, p, z.stun > 0 ? 1 : 0);
  },
  frozen() {},
};
