import { spindles, yoke } from './blueprints/gallopers';
import { FairClock } from './realism/fair-clock';
import { railBase } from './blueprints/bogie';
import { shuttle, yawOf } from './blueprints/transit';
import type { World } from './world';
import { Supply } from './realism/supply';
import { bulbs as festivalLamps } from './blueprints/festival';
// Scripted moments on quest steps that carry a `cue` (shared/level.ts StepCue). Purely cosmetic and
// client-side: they read the step index, whether a holdout is running, and optional `qx` progress.
//   lift: floor indicator over the nearest lift door counts down and faults when complete.
//   tram / monorail: nearest carriage powers up headlamps, cabin lights and roof sparks.
//   float: parade float festoon lights blink and celebrate as it clears.
//   carousel: the organ and both yokes follow the shared hold.
//   ferris: occupied basket and spectator view track the existing ride.
import { gondola, rim, suspension } from './blueprints/promenade';
import * as pc from 'playcanvas';
import { TILE, STOREY } from '../../shared/constants';
import { type Level, type RideDef } from '../../shared/level';
import { box, make, trs, toMesh } from './geo';
import {
  app,
  device,
  DRAW,
  drawAs,
  makeUnlit,
  meshEntity,
  canvasTexture,
  freeTexture,
  setTint,
  station,
  toonMat,
} from './gfx';
import type { Sfx } from './audio';
import type { FX } from './fx';

import { bindCues, orbit, type SetPieces } from './step-cues';
export type { SetPieces };
const T = TILE;
const RAD = 180 / Math.PI;

export function buildSetPieces(
  L: Level,
  sfx: Sfx,
  fx: FX,
  world: Pick<World, 'obstacle'>,
): SetPieces {
  const def = L.def;
  const root = new pc.Entity('setpieces');
  app.root.addChild(root);
  const meshes: pc.Mesh[] = [],
    materials: pc.Material[] = [],
    textures: pc.Texture[] = [];
  const boxMesh = (m: pc.Mat4) => {
    const me = toMesh(device, make(box(), undefined, m));
    meshes.push(me);
    return me;
  };
  const unlit = (color: number, tex?: pc.Texture) => {
    const m = drawAs(DRAW.PIECE, makeUnlit({ color, fog: true, tex }));
    materials.push(m);
    return m;
  };
  const pieces = bindCues(
    def,
    { root, textures, canvasTexture, meshEntity, boxMesh, unlit, sfx, fx },
    { tram: tramPiece, float: floatPiece, carousel: carouselPiece, ferris: ferrisPiece },
  );

  /** Headlamps, cabin lights, pantograph sparks and the bell on the tram or monorail nearest the lever. */
  function tramPiece(i: number, lx: number, lz: number, look?: 'monorail') {
    const trams = def.props.filter((p) => p.type === 'bus' && p.look === (look ?? 'tram'));
    const mid = (p: (typeof trams)[number]) => [(p.x + p.w / 2) * T, (p.z + p.d / 2) * T] as const;
    const p = trams.sort(
      (a, b) =>
        Math.hypot(mid(a)[0] - lx, mid(a)[1] - lz) - Math.hypot(mid(b)[0] - lx, mid(b)[1] - lz),
    )[0];
    if (!p) return () => {};
    const [cx, cz] = mid(p),
      base = (p.lv ?? 0) * STOREY;
    const a = yawOf(p);
    const roof = () => ({
      x: cx + Math.sin(a) * 0.159 + (Math.random() - 0.5) * 0.59,
      y: base + railBase + (shuttle(p) ? 2.71 : 3.678),
      z: cz + Math.cos(a) * 0.159 + (Math.random() - 0.5) * 0.59,
    });
    let on = false,
      bellT = 0,
      sparkT = 0,
      charge = 0;
    const powerUp = (live: boolean) => {
      on = true;
      bellT = sparkT = 0;
      charge = live ? 0 : 1;
      station(cx, cz, charge);
      if (live) {
        sfx.at(base).tramPower(cx, cz);
        for (let k = 0; k < 2; k++) fx.burst(roof(), 0x9bf6ff, 10, 4, 0.07, true, 0.4, 6);
      }
    };
    return (_t: number, dt: number, step: number, hold: boolean) => {
      const lit = step > i || (step === i && hold);
      if (!lit && on) {
        on = false;
        station();
      }
      if (!on && lit) powerUp(step === i);
      if (on && charge < 1) {
        charge = Math.min(1, charge + dt * 1.817);
        station(cx, cz, charge * (1 - (0.05 + 0.05 * Math.cos(28 * charge)) * (1 - charge)));
      }
      if (!(step === i && hold)) return;
      bellT -= dt;
      sparkT -= dt;
      if (bellT <= 0) {
        bellT = 2.4;
        sfx.at(base).tramBell(cx, cz);
      }
      if (sparkT <= 0) {
        sparkT = 1.4 + Math.random() * 2.2;
        fx.burst(roof(), 0x9bf6ff, 6, 3.5, 0.06, true, 0.35, 6);
      }
    };
  }

  /** Two chasing circuits fixed to the real trailer. Read its pose even
   * after a late join, reset, or instant step change in the viewer. */
  function floatPiece(i: number, lx: number, lz: number) {
    const closest = def.doors
      .filter((d) => d.look === 'float')
      .map((d) => {
        const frame = world.obstacle(d.id)!;
        const p = frame.getPosition();
        return { frame, d, dist: Math.hypot(p.x - lx, p.z - lz) };
      })
      .sort((a, b) => a.dist - b.dist)[0];
    if (!closest) return () => {};
    const { frame, d } = closest;
    const len = (Math.max(d.x1 - d.x0, d.z1 - d.z0) + 1) * T;
    const circuits = [0, 1].map((bank) => {
      const f = new Supply(true);
      festivalLamps(f, len, bank);
      const mesh = toMesh(device, f.g);
      meshes.push(mesh);
      const e = meshEntity(mesh, unlit(0x6f5747));
      frame.addChild(e);
      return e;
    });
    let spark = 0;
    return (t: number, dt: number, step: number, hold: boolean) => {
      const active = step === i && hold;
      for (const [bank, e] of circuits.entries()) {
        const flash = Math.floor(t * 6.7 + bank) % 2 === 0;
        setTint(e, active ? (flash ? 0xffcf83 : 0xba482b) : step > i ? 0xffdf91 : 0x806042);
      }
      if ((active || (step > i && step <= i + 1)) && (spark -= dt) <= 0) {
        spark = active ? 0.77 : 1.34;
        const pos = frame
          .getWorldTransform()
          .transformPoint(new pc.Vec3(Math.random() - 0.5, 3.361, len * 0.5 - 1.176));
        fx.burst(pos, 0xe3a554, 5, 3, 0.04, true, 0.26, 2);
      }
    };
  }

  /** The operator tag promises music while the bridge lowers. The two
   * banks rise on their poles, then coast gradually once it is down. */
  function carouselPiece(i: number, lx: number, lz: number) {
    const mid = (p: (typeof def.props)[number]) =>
      [(p.x + 0.5 * p.w) * T, (p.z + 0.5 * p.d) * T] as const;
    const d = (p: (typeof def.props)[number]) => Math.hypot(mid(p)[0] - lx, mid(p)[1] - lz);
    const p = def.props.filter((p) => p.look === 'carousel').sort((a, b) => d(a) - d(b))[0];
    if (!p) return () => {};
    const [cx, cz] = mid(p),
      base = (p.lv ?? 0) * STOREY;
    const clock = new FairClock(def.steps[i].hold ?? 60);
    const wheel = meshEntity(
      toMesh(device, spindles(), false),
      toonMat,
      undefined,
      'carousel-drive',
    );
    root.addChild(wheel);
    wheel.setLocalPosition(cx, base, cz);
    const horses = [0, 1].map((k) => {
      const row = meshEntity(toMesh(device, yoke(k), false), toonMat, undefined, 'gallopers-' + k);
      wheel.addChild(row);
      return row;
    });
    return (
      _t: number,
      dt: number,
      step: number,
      hold: boolean,
      _qx?: number[] | null,
      remaining?: number,
    ) => {
      clock.advance(dt, step === i && hold, step > i, remaining);
      wheel.setLocalEulerAngles(0, clock.angle % 360, 0);
      horses[0].setLocalPosition(0, 1.539 + clock.lift, 0);
      horses[1].setLocalPosition(0, 1.539 - clock.lift, 0);
      if (clock.beat >= 0) sfx.at(base + 1.86).organ(cx, cz, clock.beat);
    };
  }

  /** Move the hanging cars around the rider line. Their roof bearings
   * describe a congruent circle one hanger height higher on the tower. */
  function ferrisPiece(i: number, r: RideDef) {
    const wheelFrame = new pc.Entity('ferris-frame');
    wheelFrame.setPosition(r.cx, r.hubY, r.cz);
    wheelFrame.setLocalEulerAngles(0, r.yaw * RAD, 0);
    root.addChild(wheelFrame);
    const wheelSpin = new pc.Entity('ferris-spin');
    wheelFrame.addChild(wheelSpin);
    const ring = meshEntity(toMesh(device, rim(r.r), false), toonMat);
    // Only the rotor turns above the chassis. Keep the pivot offset in
    // parent space so the axle never travels around its own centre.
    const drive = new pc.Entity('rim-drive');
    wheelFrame.addChild(drive);
    drive.setLocalPosition(0, suspension, 0);
    drive.addChild(ring);
    const cars: pc.Entity[] = [];
    for (let j = 0; j < 12; j++) {
      const e = meshEntity(toMesh(device, gondola(j), false), toonMat, undefined, 'gondola-' + j);
      const a = (j * Math.PI) / 6;
      e.setLocalPosition(0, -Math.cos(a) * r.r, -Math.sin(a) * r.r);
      wheelSpin.addChild(e);
      cars.push(e);
    }
    return orbit(i, r, wheelSpin, cars, sfx, drive);
  }

  return {
    update(t, dt, step, hold, qx, remaining, rider) {
      for (const f of pieces) f(t, dt, step, hold, qx, remaining, rider);
    },
    dispose() {
      station();
      root.destroy();
      for (const m of meshes) m.destroy();
      for (const m of materials) m.destroy();
      for (const x of textures) freeTexture(x);
    },
  };
}
