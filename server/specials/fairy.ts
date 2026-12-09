// The Tooth Fairy (牙仙子), Chapter 6's looting special (server/specials/fairy.ts; specials-kit owns this file in Phase 2).
// Stalks survivors, snatches one throwable (duck -> rattle -> firebomb) or small med (espresso -> cocoa -> vitamins ->
// plaster; never medkit, guns, melee, armor, or carry items) on melee contact, then flees. Shoving during STALK deals
// tripDmg, trips for tripStun s, knocks back tripKnock m/s, and emits BFX.TF_TRIP. Surviving fleeTime escapes cleanly
// with BFX.TF_ESCAPE; dying drops any stolen item plus 1 bonus random small med via host.dropLoot at host.openSpot.
import {
  MEDS,
  PSTATE,
  ZSTATE,
  ZT,
  medIndex,
  weaponIndex,
  type WeaponId,
} from '../../shared/constants';
import { BFX } from '../../shared/bosses';
import type { LootKind, SmallMed } from '../../shared/level';
import { FAIRY, TFACT, packTfAux } from '../../shared/specials';
import { REACH_DY } from '../tuning';
import type { Player, Zombie } from '../types';
import { state } from '../bosses/kit';
import type { BossDef, BossHost } from '../bosses/types';

const THROW_ORDER = ['duck', 'rattle', 'firebomb'] as const;
const MED_ORDER: readonly SmallMed[] = ['espresso', 'cocoa', 'vitamins', 'plaster'];

interface St {
  act: number;
  /** Stolen LootKind, or null if none. */
  stolen: LootKind | null;
  /** Seconds left in current state (flee or tripped). */
  t: number;
}

function setAux(z: Zombie, s: St): void {
  z.aux = packTfAux(s.act, s.stolen !== null);
}

function dropStolen(z: Zombie, s: St, host: BossHost): void {
  if (!s.stolen) return;
  const kind = s.stolen;
  s.stolen = null;
  const spot = host.openSpot(z.x, z.y, z.z);
  host.dropLoot(kind, spot.x, spot.y, spot.z);
}

function pickSteal(p: Player): LootKind | null {
  for (const id of THROW_ORDER) {
    const wi = weaponIndex(id);
    if (wi >= 0 && (p.thr[wi] ?? 0) > 0) {
      p.thr[wi]--;
      return id;
    }
  }
  for (const id of MED_ORDER) {
    const mk = medIndex(id);
    if (mk >= 0 && p.meds[mk] > 0) {
      p.meds[mk]--;
      return id;
    }
  }
  return null;
}

function pickVictim(z: Zombie, host: BossHost): { p: Player | null; fromTarget: boolean } {
  const tgt = host.target(z);
  if (tgt && tgt.st === PSTATE.ALIVE && !host.riding(tgt) && !host.benched(tgt))
    return { p: tgt, fromTarget: true };
  let best: Player | null = null,
    bd = Infinity;
  for (const q of host.candidates(z)) {
    if (q.st !== PSTATE.ALIVE || host.riding(q)) continue;
    const d = Math.hypot(q.x - z.x, q.z - z.z, q.gy - z.y);
    if (d < bd) {
      bd = d;
      best = q;
    }
  }
  return { p: best, fromTarget: false };
}

export const fairy: BossDef = {
  types: [ZT.TOOTH_FAIRY],

  spawn(z) {
    const s: St = { act: TFACT.STALK, stolen: null, t: 0 };
    z.bs = s;
    setAux(z, s);
  },

  tick(z, host, dt) {
    const s = state<St>(z);

    if (s.act === TFACT.TRIPPED) {
      s.t -= dt;
      if (s.t <= 0) {
        s.act = TFACT.FLEE;
        s.t = FAIRY.emptyFleeTime;
        z.keep = true;
      }
      setAux(z, s);
      return;
    }

    if (s.act === TFACT.FLEE) {
      s.t -= dt;
      host.flee(z, dt, 1);
      if (s.t <= 0) {
        host.fx(z, BFX.TF_ESCAPE, z.x, z.y, z.z);
        host.remove(z);
        return;
      }
      setAux(z, s);
      return;
    }

    // STALK
    const { p, fromTarget } = pickVictim(z, host);
    if (!p) {
      z.st = ZSTATE.IDLE;
      setAux(z, s);
      return;
    }
    const d = Math.hypot(p.x - z.x, p.z - z.z);
    if (
      d <= FAIRY.stealDist &&
      Math.abs(p.gy - z.y) <= REACH_DY &&
      p.st === PSTATE.ALIVE &&
      host.sight(z.x, z.y, z.z, p.x, p.gy, p.z)
    ) {
      const took = pickSteal(p);
      if (took) {
        s.stolen = took;
        s.act = TFACT.FLEE;
        s.t = FAIRY.fleeTime;
        z.keep = true;
        host.fx(z, BFX.TF_STEAL, z.x, z.y, z.z, p.id, 1);
        host.msg(`Tooth Fairy snatched something from ${p.name}!`);
      } else {
        const kx = p.x - z.x,
          kz = p.z - z.z,
          kd = Math.hypot(kx, kz) || 1;
        host.knockback(p, (kx / kd) * FAIRY.jostlePush, (kz / kd) * FAIRY.jostlePush);
        s.act = TFACT.FLEE;
        s.t = FAIRY.emptyFleeTime;
        z.keep = true;
        host.fx(z, BFX.TF_STEAL, z.x, z.y, z.z, p.id, 0);
        host.msg(`Tooth Fairy jostled ${p.name} empty-handed!`);
      }
    } else {
      host.chase(z, dt, 1, fromTarget ? undefined : p);
    }
    setAux(z, s);
  },

  shovedSpecial(z, p, host) {
    const s = state<St>(z);
    if (s.act === TFACT.TRIPPED) return true;
    if (s.act !== TFACT.STALK) return false;
    s.act = TFACT.TRIPPED;
    s.t = 0; // Room.updateZombie steps z.stun = FAIRY.tripStun before calling tick again
    z.dormant = false;
    z.stun = FAIRY.tripStun;
    z.st = ZSTATE.STAGGER;
    const dx = z.x - p.x,
      dz = z.z - p.z,
      d = Math.hypot(dx, dz) || 1;
    z.vx = (dx / d) * FAIRY.tripKnock;
    z.vz = (dz / d) * FAIRY.tripKnock;
    dropStolen(z, s, host);
    setAux(z, s);
    host.fx(z, BFX.TF_TRIP, z.x, z.y, z.z, p.id, FAIRY.tripStun);
    host.damageZombie(z, FAIRY.tripDmg, p, false, { kind: 'shove', sx: p.x, sz: p.z });
    return true;
  },

  died(z, _by, host) {
    const s = state<St>(z);
    const at = z.drownFrom ?? z;
    const spot = host.openSpot(at.x, at.y, at.z);
    if (s.stolen) {
      host.dropLoot(s.stolen, spot.x, spot.y, spot.z);
      s.stolen = null;
    }
    const bonus = MED_ORDER[Math.floor(Math.random() * MED_ORDER.length)];
    host.dropLoot(bonus, spot.x, spot.y, spot.z);
  },
};
void MEDS;
