import '../../realistic.css';
import { Vec3, type Entity } from 'playcanvas';
import {
  PSTATUS,
  WEAPONS,
  ZT,
  zedHitSpheres,
  isPillow,
  type WeaponDef,
} from '../../../shared/constants';
import type { Level } from '../../../shared/level';
import { routeEvents, type Wound } from '../view-events';
import type { V3 } from '../shots';
import { Chibi, survivorLook } from '../chibi';
import * as graphics from '../gfx';
import { FX } from '../fx';
import { Sfx } from '../audio';
import { Hud } from '../hud';
import { ViewModel, gunMuzzle } from '../viewmodel';
import { crowding } from './clearance';
import { Remotes, type RemotesView, type SelfView } from '../remotes';
import { BossView, prepareBags } from '../bosses';
import { Ch5View } from '../ch5view';
import { Ch6View } from '../ch6view';
import { buildWorld } from '../world';
import { buildSetPieces } from '../setpieces';
import { buildMounts } from '../mounts';
import { buildTraps } from '../traps';
import { createWayView } from '../wayview';
export { graphics, gunMuzzle };
export { cameraControls } from './ui/settings';
export { zombieHorde } from '../chibi';
import { Landmarks } from '../sound/scenery';
import { footing } from '../sound/foley';
import { home } from './ui/home';
import { TitleScene } from './ui/sequence';
import { Carriage } from './carriage';
import { installLens } from './lens';
import { AdaptiveWorld } from './adaptive';
import { peerStrike, strike } from './strike';
import { accept, painting } from './prepare';
import { prepareLinen } from './ui/shroud';
import { prepareActor } from '../chibi';
import { stageLeaves } from './herbarium';
export { preparation, painting } from './prepare';
accept({ linen: prepareLinen, actor: prepareActor, leaves: stageLeaves, bags: prepareBags });
if (painting) await painting.before();
export function survivor(look: number) {
  return new Chibi(survivorLook(look));
}
export const adaptive = new AdaptiveWorld();
export function install(camera: Entity) {
  installLens(graphics.app, camera, false, undefined, adaptive);
  return new Carriage();
}

/** This graph's objects stay paired even when an old chapter is torn down. */
export function start(L: Level, camera: Entity) {
  let world = buildWorld(L);
  const fx = new FX(),
    sfx = new Sfx(),
    way = createWayView();
  sfx.groundAt = (x, y, z) => footing(L, world.areaName(x, y, z), x, y, z);
  fx.tracks.onBrush = (x, y, z, speed, mass) => {
    const count = fx.paper.wake(x, y, z, 0.63 * mass, Math.min(1.43, speed * 0.26) * mass);
    if (count) sfx.rustle(x, y, z, count, speed);
  };
  fx.onContact = (p, material, weight) => {
    sfx.at(L.floorBelow(p.x, p.y + 0.071, p.z)).impact(p, material, weight);
  };
  fx.contact = (at, dir, front, back) => world.contact(at, dir, front, back);
  const hud = new Hud(),
    vm = new ViewModel(WEAPONS.map((w) => w.id));
  let rider: (SelfView & { status?: number }) | undefined;
  let activeMounts: ReturnType<typeof buildMounts>;
  function scenery(next?: Level) {
    if (next) {
      L = next;
      world = buildWorld(L);
    }
    hud.cargo(L.def.steps.find((step) => step.kind === 'carry')?.group);
    fx.paper.setLevel(L);
    sfx.landmarks = new Landmarks(L, world.areaName);
    const pieces = buildSetPieces(L, sfx, fx, world, () =>
        (rider?.status ?? 0) & PSTATUS.RIDE ? rider : undefined,
      ),
      mounts = buildMounts(L),
      traps = buildTraps(L, sfx);
    activeMounts = mounts;
    function flash(id: number, out: V3, wi: number, pitch: number, yaw: number) {
      mounts.fire(id, out);
    }
    return { world, pieces, mounts, traps, flash };
  }
  function actors(me: SelfView, inRange: () => boolean) {
    rider = me;
    const remotes: Remotes = new Remotes({
      camera,
      fx,
      sfx,
      hud,
      me,
      inRange,
      loadFor: (id) => ch5.loadFor(id),
    });
    const { zeds, mates } = remotes;
    const bossView = new BossView({ fx, hud, zeds, mates });
    const ch5: Ch5View = new Ch5View({ fx, world: () => world, mates });
    ch5.level(L);
    const ch6 = new Ch6View({ fx, zeds });
    const start = new Vec3();
    const trails: { id: number; w: WeaponDef; from: V3; to: V3 }[] = [];
    function flushTrails() {
      for (const { id, w, from, to } of trails) {
        const m = mates.get(id);
        if (!m) continue;
        if (m.gun?.enabled && m.carried?.id === w.id) {
          start.set(...m.carried.muzzle);
          m.gun.getWorldTransform().transformPoint(start, start);
        } else start.set(from.x, from.y, from.z);
        if (w.id === 'bubble') fx.bubbleShot(start, to);
        else if (w.id === 'splash') fx.waterJet(start, to);
        else {
          fx.tracer(start, to, w.pierce > 2 ? 0.05 : 0.03);
          fx.vapor(start, to, w.pellets > 1 ? 1.31 : 1);
        }
      }
      trails.length = 0;
    }
    return {
      ...routeEvents(remotes, bossView),
      queueTrail(id: number, w: WeaponDef, from: V3, to: V3) {
        // Both input points are scratch vectors reused within the packet.
        if (trails.length < 128)
          trails.push({
            id,
            w,
            from: { x: from.x, y: from.y, z: from.z },
            to: { x: to.x, y: to.y, z: to.z },
          });
      },
      update(dt: number, time: number, cam: RemotesView['cam'], listenY: number, doors = 0) {
        remotes.update(dt, time, { cam, level: L, listenY, mounts: activeMounts, doors });
        if (trails.length) flushTrails();
        vm.setLoad(ch5.loadFor(me.id));
        vm.space = crowding(L, doors, zeds, me.x, cam.y, me.z, me.yaw, me.pitch);
      },
      mirror: {
        use: (wi: number) => remotes.reflectUse(wi),
        render(
          show: boolean,
          pose: Parameters<Remotes['reflect']>[1],
          look: number,
          bits: number,
          time: number,
          dt: number,
        ) {
          if (world.reflectionLayer !== undefined || remotes.hasDouble)
            remotes.reflect(
              show ? world.reflectionLayer : undefined,
              pose,
              look,
              bits,
              activeMounts,
              time,
              dt,
            );
        },
      },
      remotes,
      bossView,
      ch5,
      ch6,
      strike(id: number, dir: V3, head: boolean, force: number, time: number, liquid = false) {
        const z = zeds.get(id);
        if (z) strike(z, dir, head, force, time, liquid, me);
      },
      pushContacts(id: number, contacts: readonly number[], time: number) {
        const from = id === me.id ? me : mates.get(id);
        if (!from) return;
        let nearest: V3 | undefined;
        let floor = 0,
          distance = Infinity;
        let count = 0;
        for (const key of contacts) {
          const z = zeds.get(key);
          if (!z) continue;
          const x = z.x - from.x,
            d = z.z - from.z;
          const h = Math.hypot(x, d);
          if (h < 0.001) continue;
          const dir = { x: x / h, y: 0.085, z: d / h };
          const bounce = z.type === ZT.FLOATIE;
          // Drive the shoulders and hands, without painting a wound.
          strike(z, dir, false, bounce ? 0.42 : 0.89, time, true);
          const { bodyR, bodyY } = zedHitSpheres(z.type, z.st);
          const front = Math.min(h * 0.5, bodyR * 0.68);
          const at = { x: z.x - dir.x * front, y: z.y + bodyY + 0.129, z: z.z - dir.z * front };
          if (count++ < 10) fx.pushDust(at, dir, key, bounce);
          if (h < distance) {
            distance = h;
            nearest = at;
            floor = z.y;
          }
        }
        if (nearest) sfx.brace(nearest.x, floor, nearest.z, count);
      },
      peerStrike(
        w: WeaponDef,
        from: V3,
        to: V3,
        codes: readonly number[] | undefined,
        time: number,
        id: number,
      ) {
        peerStrike(fx, zeds, w, from, to, codes, time, mates.get(id));
      },
    };
  }
  const marks = {
    push: undefined,
    vapor(from: V3, to: V3, strength: number, remote: boolean) {
      fx.vapor(from, to, strength);
    },
    hard(p: V3, dir: V3, k: number, shield = false) {
      fx.hard(p, dir, k);
    },
    wound(p: V3, dir: V3, k: number, hit: Wound) {
      if (hit.kind === 'helmet') fx.hard(p, dir, k);
      else if (hit.kind !== 'liquid') fx.wound(p, dir, k, !!hit.bonus, isPillow(hit.type));
    },
    surface(p: V3, dir: V3, k: number, water: boolean) {
      if (!water) fx.surface(p, dir, k);
    },
  };
  const title = new TitleScene();
  return {
    fx,
    sfx,
    way,
    hud,
    vm,
    actors,
    scenery,
    marks,
    preview(ch: number, dt: number, camera: Entity, cam: Parameters<TitleScene['view']>[4]) {
      title.view(ch, L, dt, camera, cam, fx);
    },
    menus: () => home(sfx),
    leaveTitle: () => title.leave(),
  };
}
