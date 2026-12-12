import '../../style.css';
import type { Entity } from 'playcanvas';
import { WEAPONS, type WeaponDef, MOUNT } from '../../../shared/constants';
import type { Level } from '../../../shared/level';
import type { V3 } from '../shots';
import { Chibi, survivorLook } from './chibi';
import * as graphics from './gfx';
import { FX } from './fx';
import { Sfx } from './audio';
import { Hud } from './hud';
import { ViewModel, gunMuzzle } from './viewmodel';
import { Remotes, type SelfView } from './remotes';
import { BossView } from './bosses';
import { Ch5View } from './ch5view';
import { Ch6View } from './ch6view';
import { buildWorld } from './world';
import { buildSetPieces } from './setpieces';
import { buildMounts } from './mounts';
import { buildTraps } from './traps';
import { createWayView } from './wayview';
export { graphics, gunMuzzle };
export { zombieHorde } from './chibi';

export function survivor(look: number) {
  return new Chibi(survivorLook(look));
}
export function install(camera: Entity) {
  return undefined;
}

/** This graph's objects stay paired even when an old chapter is torn down. */
export function start(L: Level) {
  let world = buildWorld(L);
  const fx = new FX(),
    sfx = new Sfx(),
    way = createWayView();

  const hud = new Hud(),
    vm = new ViewModel(WEAPONS.map((w) => w.id));
  function scenery(next?: Level) {
    if (next) {
      L = next;
      world = buildWorld(L);
    }
    const pieces = buildSetPieces(L, sfx, fx),
      mounts = buildMounts(L),
      traps = buildTraps(L, sfx);
    function flash(id: number, out: V3, wi: number, pitch: number, yaw: number) {
      const mt = L.def.mounts[id],
        S = 1.8,
        [gx, gy, gz] = gunMuzzle(WEAPONS[wi].id);
      const a = Math.max(MOUNT.pitchDown, Math.min(MOUNT.pitchUp, pitch));
      const cp = Math.cos(a),
        sp = Math.sin(a),
        cy = Math.cos(yaw),
        sy = Math.sin(yaw);
      const lx = gx * S,
        ly = (gy - 0.06) * S,
        lz = gz * S - 0.05;
      const y1 = ly * cp - lz * sp,
        z1 = ly * sp + lz * cp;
      out.x = mt.x + lx * cy + z1 * sy;
      out.y = mt.y + 1 + y1;
      out.z = mt.z - lx * sy + z1 * cy;
    }
    return { world, pieces, mounts, traps, flash };
  }
  function actors(me: SelfView, inRange: () => boolean) {
    const remotes = new Remotes({ fx, sfx, hud, me, inRange });
    const { zeds, mates } = remotes;
    const bossView = new BossView({ fx, hud, zeds, mates });
    const ch5 = new Ch5View({ fx, world: () => world, mates });
    ch5.level(L);
    const ch6 = new Ch6View({ fx, zeds });
    return {
      remotes,
      bossView,
      ch5,
      ch6,
      strike(id: number, dir: V3, head: boolean, force: number, time: number) {
        const z = zeds.get(id);
        if (z) z.chibi.punch = force;
      },
      localHit(id: number, part: number, p: V3) {
        const z = zeds.get(id);
        if (z) bossView.localHit(z, part, p);
      },
      peerStrike(
        w: WeaponDef,
        from: V3,
        to: V3,
        codes: readonly number[] | undefined,
        time: number,
      ) {},
      action(id: number, verb: 'swung' | 'shoved' | 'tossed' | 'fired', wi = 0) {
        const m = mates.get(id);
        if (!m) return;
        if (verb === 'swung') remotes.swung(m, wi);
        else remotes[verb](m);
      },
      actText(id: number) {
        const m = mates.get(id);
        return m ? remotes.actText(m) : '';
      },
    };
  }
  const marks = {
    vapor(from: V3, to: V3, strength: number, remote: boolean) {
      if (remote) fx.burst(from, 0xffd43b, 1, 0.5, 0.16, true, 0.08, 0);
    },
    hard(p: V3, dir: V3, k: number, shield = false) {
      if (shield) fx.burst(p, 0x9aa5b1, 3, 2.8, 0.08, true, 0.2, 3);
      else fx.burst(p, 0xfff1a8, 3, 3.5, 0.1, true, 0.22, 3);
    },
    wound(
      p: V3,
      dir: V3,
      k: number,
      bonus: boolean,
      pillow: boolean,
      melee: boolean,
      water: boolean,
      helmet: boolean,
    ) {
      if (melee) {
        fx.burst(p, 0xb4f05a, 4, 4, 0.09);
        fx.burst(p, 0xffffff, 3, 4, 0.14, true, 0.25, 3);
      } else {
        fx.burst(p, 0xb4f05a, 2, 3, 0.07);
        if (bonus) fx.burst(p, 0xffd43b, 2, 3.5, 0.12, true, 0.3, 4);
      }
    },
    surface(p: V3, dir: V3, k: number, water: boolean) {
      fx.burst(p, 0xfff1a8, 2, 2.5, 0.07, true, 0.22, 3);
    },
  };
  return { fx, sfx, way, hud, vm, actors, scenery, marks };
}
