// Mounted support guns in the world (shared/level.ts Mount, shared/constants.ts MOUNT): a sandbag
// nest and a post, with the gun on a pivot that turns and tilts with whoever mans it. Your own gun
// is hidden while you man it (the first-person rig draws it instead).
import * as pc from 'playcanvas';
import { MOUNT } from '../../../shared/constants';
import type { Level } from '../../../shared/level';
import { app, Batch } from './gfx';
import { box, inflateBox, make, trs } from '../geo';
import { worldGun } from './viewmodel';

/** Gun-unit to metre scale for a mounted gun's world model, and its pivot height above the floor. */
const GUN_SCALE = 1.8,
  PIVOT_Y = 1.0;
const SAND = 0xc9b27c,
  SAND_DARK = 0xa8915e,
  POST = 0x54506e,
  INK_T = 0.025;

/** How a mount is aimed this frame: the gunner's yaw and pitch, and whether the gunner is you. */
export interface MountAim {
  yaw: number;
  pitch: number;
  mine: boolean;
}

export interface Mounts {
  /** `aim(id)`: the gunner's aim for mount `id`, or null while nobody mans it. */
  update(dt: number, aim: (id: number) => MountAim | null): void;
  dispose(): void;
}

export function buildMounts(L: Level): Mounts {
  const root = new pc.Entity('mounts');
  app.root.addChild(root);
  const meshes: pc.Mesh[] = [];
  const views = L.def.mounts.map((m) => {
    // The nest never moves: its 16 outlined boxes are baked into one toon mesh and one ink hull (2 draws, not 32).
    // Each box is built as `inkBox` builds it (hull inflated in metres, keeping the box's colour), then placed.
    const base = trs(m.x, m.y, m.z, 0, m.yaw, 0),
      nest = new Batch();
    const put = (
      w: number,
      h: number,
      d: number,
      color: number,
      x: number,
      y: number,
      z: number,
      yaw = 0,
    ): void => {
      const g = make(box(), color, new pc.Mat4().setScale(w, h, d)),
        at = new pc.Mat4().mul2(base, trs(x, y, z, 0, yaw, 0));
      nest.raw(make(g, undefined, at), {
        ...make(inflateBox(g, INK_T, INK_T, INK_T), undefined, at),
        nor: [],
      });
    };
    // Sandbags in a horseshoe round the front of the gun (local -Z is where it faces), open at the seat.
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI * 0.75 + (i / 6) * Math.PI * 1.5,
        r = 1.15;
      for (let row = 0; row < 2; row++)
        put(
          0.62,
          0.26,
          0.34,
          row ? SAND : SAND_DARK,
          Math.sin(a) * r,
          0.13 + row * 0.26,
          -Math.cos(a) * r,
          -a + (row ? (8 * Math.PI) / 180 : 0),
        );
    }
    put(0.14, PIVOT_Y, 0.14, POST, 0, PIVOT_Y / 2, 0);
    put(0.7, 0.08, 0.7, POST, 0, 0.04, 0);
    const nestEnt = nest.build(undefined, false, meshes);
    nestEnt.name = `mount-${m.id}`;
    root.addChild(nestEnt);
    // Yaw on the pivot, pitch on the gun. The model's grips sit behind the pivot, toward the seat.
    const pivot = new pc.Entity('pivot');
    pivot.setPosition(m.x, m.y + PIVOT_Y, m.z);
    root.addChild(pivot);
    const gun = worldGun(m.kind);
    gun.setLocalScale(GUN_SCALE, GUN_SCALE, GUN_SCALE);
    gun.setLocalPosition(0, -0.06 * GUN_SCALE, -0.05);
    const tilt = new pc.Entity('tilt');
    tilt.addChild(gun);
    pivot.addChild(tilt);
    return { m, pivot, tilt, yaw: m.yaw, pitch: 0 };
  });

  return {
    update(dt, aim) {
      const k = Math.min(1, dt * 12);
      for (const v of views) {
        const a = aim(v.m.id);
        // Unmanned, it settles back to face the way it was placed, barrel dipped a little.
        const wantYaw = a ? a.yaw : v.m.yaw,
          wantPitch = a ? Math.max(MOUNT.pitchDown, Math.min(MOUNT.pitchUp, a.pitch)) : -0.12;
        let dy = wantYaw - v.yaw;
        dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        v.yaw += dy * k;
        v.pitch += (wantPitch - v.pitch) * k;
        v.pivot.enabled = !a?.mine;
        v.pivot.setLocalEulerAngles(0, (v.yaw * 180) / Math.PI, 0);
        v.tilt.setLocalEulerAngles((v.pitch * 180) / Math.PI, 0, 0);
      }
    },
    dispose() {
      root.destroy();
      for (const me of meshes) me.destroy();
    },
  };
}
