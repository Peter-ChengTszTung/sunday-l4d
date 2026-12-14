import { spindles, yoke } from './blueprints/gallopers';
import { railBase, industrial } from './blueprints/bogie';
import { shuttle, yawOf } from './blueprints/transit';
import type { World } from './world';
import { Supply, brass, graphite, iron } from './realism/supply';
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
import { TILE } from '../../shared/constants';
import { type Level, type RideDef, type Door, type Prop } from '../../shared/level';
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

import { testStand } from './wheel-stand';
import { anchor } from './cue-anchor';
import type { FairClock } from './fair-clock';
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
  function tramPiece(_i: number, p: Prop) {
    const { x: cx, z: cz, base } = anchor(p);
    const a = yawOf(p);
    const roof = () => ({
      x: cx + Math.sin(a) * 0.159 + (Math.random() - 0.5) * 0.59,
      y: base + railBase + (shuttle(p) ? 2.71 : 3.678),
      z: cz + Math.cos(a) * 0.159 + (Math.random() - 0.5) * 0.59,
    });
    return {
      roof,
      power(lit: boolean, charge: number) {
        if (lit) station(cx, cz, charge);
        else station();
      },
    };
  }

  /** Follow the same entity as the body, including when a checkpoint
   * opens the gate immediately, the camera jumps, or a chapter rewinds. */
  function floatPiece(i: number, host: Door | Prop) {
    const frame = new pc.Entity('float-cue');
    let len: number;
    if ('x0' in host) {
      world.obstacle(host.id)!.addChild(frame);
      len = (Math.max(host.x1 - host.x0, host.z1 - host.z0) + 1) * T;
    } else {
      const { x, z, base } = anchor(host);
      root.addChild(frame);
      frame.setPosition(x, base, z);
      frame.setEulerAngles(0, yawOf(host) * RAD, 0);
      len = Math.max(host.w, host.d) * T;
    }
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
  function carouselPiece(_i: number, p: Prop) {
    const { x: cx, z: cz, base } = anchor(p);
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
    return (clock: FairClock) => {
      wheel.setLocalEulerAngles(0, clock.angle % 360, 0);
      horses[0].setLocalPosition(0, 1.539 + clock.lift, 0);
      horses[1].setLocalPosition(0, 1.539 - clock.lift, 0);
    };
  }

  /** Move the hanging cars around the rider line. Their roof bearings
   * describe a congruent circle one hanger height higher on the tower. */
  function ferrisPiece(i: number, r: RideDef) {
    const wheelFrame = new pc.Entity('ferris-frame');
    wheelFrame.setPosition(r.cx, r.hubY, r.cz);
    wheelFrame.setLocalEulerAngles(0, r.yaw * RAD, 0);
    root.addChild(wheelFrame);
    if (def.id === 'testroom') {
      const f = new Supply(true);
      const finish = {
        post: industrial(0x2a635e),
        tie: iron,
        beam: industrial(0x4d756f),
        diagonal: iron,
        bearing: graphite,
        strap: brass,
      };
      testStand(L, r, (part, a, b, radius) =>
        f.tube(finish[part], [a, b], radius, part === 'bearing' ? 24 : 10),
      );
      const stand = meshEntity(
        toMesh(device, f.orient().g, false),
        toonMat,
        undefined,
        'test-bearing',
      );
      stand.setLocalPosition(0, suspension, 0);
      wheelFrame.addChild(stand);
    }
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
    return orbit(i, r, wheelSpin, cars, sfx, drive, def.id === 'testroom');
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
