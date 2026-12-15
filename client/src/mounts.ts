// Mounted support guns in the world (shared/level.ts Mount, shared/constants.ts MOUNT): a sandbag
// nest and a post, with the gun on a pivot that turns and tilts with whoever mans it. Your own gun
// is hidden while you man it (the first-person rig draws it instead).
import * as pc from 'playcanvas';
import { MOUNT } from '../../shared/constants';
import type { Level } from '../../shared/level';
import { app, device, meshEntity, toonMat } from './gfx';
import { toMesh } from './geo';
import { handledGun, pulse, articulate } from './realism/gear';
import { shelter, PIVOT_Y } from './realism/nest';

const GUN_SCALE = 1.39;
const tip = new pc.Vec3();

/** How a mount is aimed this frame: the gunner's yaw and pitch, and whether the gunner is you. */
export interface MountAim {
  yaw: number;
  pitch: number;
  mine: boolean;
}

export interface Mounts {
  /** `aim(id)`: the gunner's aim for mount `id`, or null while nobody mans it. */
  update(dt: number, aim: (id: number) => MountAim | null): void;
  /** Return the actual visible, smoothed attachment point, also on moving mounts. */
  fire(id: number, out: { x: number; y: number; z: number }): void;
  handles(id: number): pc.GraphNode | undefined;
  dispose(): void;
}

export function buildMounts(L: Level): Mounts {
  const root = new pc.Entity('mounts');
  app.root.addChild(root);
  const base = L.def.mounts.length ? toMesh(device, shelter()) : null;
  const views = L.def.mounts.map((m) => {
    const nest = meshEntity(base!, toonMat, undefined, 'barricade');
    nest.setLocalPosition(m.x, m.y, m.z);
    nest.setLocalEulerAngles(0, (m.yaw * 180) / Math.PI, 0);
    root.addChild(nest);
    // Yaw on the pivot, pitch on the gun. The model's grips sit behind the pivot, toward the seat.
    const pivot = new pc.Entity('pivot');
    pivot.setPosition(m.x, m.y + PIVOT_Y, m.z);
    root.addChild(pivot);
    const carried = handledGun(m.kind),
      gun = carried.ent;
    gun.setLocalScale(GUN_SCALE, GUN_SCALE, GUN_SCALE);
    gun.setLocalPosition(0, -0.019, 0.037);
    const tilt = new pc.Entity('tilt');
    tilt.addChild(gun);
    pivot.addChild(tilt);
    return { m, carried, pivot, tilt, yaw: m.yaw, pitch: 0 };
  });

  return {
    update(dt, aim) {
      const k = Math.min(1, dt * 12);
      for (const v of views) {
        const a = aim(v.m.id);
        articulate(v.carried, dt);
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
    fire(id, out) {
      const g = views[id].carried;
      pulse(g);
      g.ent.getWorldTransform().transformPoint(tip.set(...g.muzzle), tip);
      out.x = tip.x;
      out.y = tip.y;
      out.z = tip.z;
    },
    handles(id) {
      return views[id]?.carried.ent;
    },
    dispose() {
      root.destroy();
      base?.destroy();
    },
  };
}
