// The fixed frame is steeper than the one-tile traversal in Level.heightAt.
// A pull-down pair of webbing stiles puts the grips under the moving rig
// without offsetting the torso, changing a target or occupying a sidewalk
// when nobody is climbing. One mesh is shared by all active climbs.
import type { Entity, Mesh } from 'playcanvas';
import { TILE, STOREY } from '../../../shared/constants';
import { meshEntity, device, toonMat, app } from '../gfx';
import { toMesh } from '../geo';
import { rungY, rungWidth, pullout, climbRun } from '../stair-geometry';
import { Forge, M, type V } from './forge';
import type { Footing } from './footing';

export function climbLine() {
  const f = new Forge();
  const depth = (h: number) => pullout + (climbRun * h) / STOREY - TILE / 2;
  const cord = [0x745542, M.weave] as const;
  const ferrule = [0x9b9081, M.alloy] as const;
  for (const side of [-1, 1]) {
    const x = 0.266 * side;
    f.tube(
      cord,
      [
        [x, 0.026, depth(0)],
        [x, STOREY, depth(STOREY)],
        [0.338 * side, STOREY + 0.025, depth(STOREY)],
      ],
      0.015,
      7,
    );
    f.block(ferrule, [0.335 * side, STOREY + 0.016, depth(STOREY)], [0.118, 0.051, 0.12], 0.009);
    f.block([0x373331, M.rubber], [x, 0.031, depth(0)], [0.072, 0.062, 0.096], 0.014);
  }
  for (let i = 1; i * rungY < STOREY - 0.045; i++) {
    const y = i * rungY;
    const point = (x: number): V => [x, y, depth(y)];
    f.tube([0x645a4a, M.rubber], [point(-0.272), point(0.272)], rungWidth / 2, 8);
    for (const s of [-1, 1]) {
      f.tube(ferrule, [point(s * 0.242), point(s * 0.284)], 0.038, 8);
      f.tube([0xd89c3d, M.enamel], [point(s * 0.225), point(s * 0.241)], 0.036, 8);
    }
  }
  return f.g;
}

export class ClimbLines {
  private mesh?: Mesh;
  private slots: { entity: Entity; surface: Footing['ladder']; used: boolean }[] = [];
  hold(surface: Footing['ladder']) {
    if (!surface) return;
    const found = this.slots.find((s) => s.surface === surface);
    if (found) {
      found.used = true;
      return;
    }
    let slot = this.slots.find((s) => !s.surface);
    if (!slot) {
      const entity = meshEntity(
        (this.mesh ??= toMesh(device, climbLine())),
        toonMat,
        undefined,
        'climbing-line',
      );
      app.root.addChild(entity);
      this.slots.push((slot = { entity, surface, used: true }));
    }
    slot.surface = surface;
    slot.used = true;
    const e = slot.entity;
    e.setPosition(surface.cx, surface.base, surface.cz);
    e.setEulerAngles(0, (Math.atan2(surface.x, surface.z) * 180) / Math.PI, 0);
    e.enabled = true;
  }
  finish() {
    for (const slot of this.slots) {
      if (!slot.used && slot.surface) {
        slot.entity.enabled = false;
        slot.surface = undefined;
      }
      slot.used = false;
    }
  }
  dispose() {
    for (const slot of this.slots) slot.entity.destroy();
    this.slots.length = 0;
    this.mesh?.destroy();
    this.mesh = undefined;
  }
}
