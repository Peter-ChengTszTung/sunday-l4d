import '../../realistic.css';
import type { Entity } from 'playcanvas';
import { WEAPONS, type WeaponDef } from '../../../shared/constants';
import type { Level } from '../../../shared/level';
import type { V3 } from '../shots';
import { Chibi, survivorLook } from '../chibi';
import * as graphics from '../gfx';
import { FX } from '../fx';
import { Sfx } from '../audio';
import { Hud } from '../hud';
import { ViewModel, gunMuzzle } from '../viewmodel';
import { Remotes, type SelfView } from '../remotes';
import { BossView } from '../bosses';
import { Ch5View } from '../ch5view';
import { Ch6View } from '../ch6view';
import { buildWorld } from '../world';
import { buildSetPieces } from '../setpieces';
import { buildMounts } from '../mounts';
import { buildTraps } from '../traps';
import { createWayView } from '../wayview';
export { graphics, gunMuzzle };
export { zombieHorde } from '../chibi';
import { Carriage } from './carriage';
import { installLens } from './lens';
import { peerStrike, strike } from './strike';
export function survivor(look: number) {
  return new Chibi(survivorLook(look));
}
export function install(camera: Entity) {
  installLens(graphics.app, camera);
  return new Carriage();
}

/** This graph's objects stay paired even when an old chapter is torn down. */
export function start(L: Level) {
  let world = buildWorld(L);
  const fx = new FX(),
    sfx = new Sfx(),
    way = createWayView();
  fx.contact = (at, dir, front, back) => world.contact(at, dir, front, back);
  const hud = new Hud(),
    vm = new ViewModel(WEAPONS.map((w) => w.id));
  function scenery(next?: Level) {
    if (next) {
      L = next;
      world = buildWorld(L);
    }
    const pieces = buildSetPieces(L, sfx, fx, world),
      mounts = buildMounts(L),
      traps = buildTraps(L, sfx);
    function flash(id: number, out: V3, wi: number, pitch: number, yaw: number) {
      mounts.fire(id, out);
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
        if (z) strike(z, dir, head, force, time);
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
      ) {
        peerStrike(fx, zeds, w, from, to, codes, time);
      },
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
      fx.vapor(from, to, strength);
    },
    hard(p: V3, dir: V3, k: number, shield = false) {
      fx.hard(p, dir, k);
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
      if (helmet) fx.hard(p, dir, k);
      else if (!water) fx.wound(p, dir, k, bonus, pillow);
    },
    surface(p: V3, dir: V3, k: number, water: boolean) {
      if (!water) fx.surface(p, dir, k);
    },
  };
  return { fx, sfx, way, hud, vm, actors, scenery, marks };
}
