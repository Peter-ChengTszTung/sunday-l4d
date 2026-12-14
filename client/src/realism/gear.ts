// Three presentations of the same shells. Bake unattended props into one
// draw, share each articulated design across peers and only upload the
// highest detail one when it is first brought into the player's hands.
import { WEAPONS } from '../../../shared/constants';
import { flare, burn } from './pulse';
import * as pc from 'playcanvas';
import { renderer, VM, WORLD, device, meshEntity, toonVM, toonInkMat, setRot } from '../gfx';
import { make, merge, toMesh, trs } from '../geo';
import { inventoryArt } from './carry';
import { offsetSlide } from './grasp';
import { animateCell } from './handling';
import { clamp, type V } from './forge';
import type { ActionPart, ItemId } from './workshop';

type Part<T> = { action: ActionPart; origin: V; node: T };
type Shell<T> = { base: T; pieces: Part<T>[]; muzzle: V; sight: number; support: number };
const stock = new Map<string, Shell<pc.Mesh>>();
renderer.onRetire(() => {
  for (const shell of stock.values()) {
    shell.base.destroy();
    for (const { node } of shell.pieces) node.destroy();
  }
  stock.clear();
});
const { sin, cos, PI, max, min } = Math;
function design(id: ItemId, style: 'prop' | 'hand' | 'local') {
  const key = id + '/' + style;
  let m = stock.get(key);
  if (!m) {
    const { body, parts, front, sight, left } = inventoryArt(id, style === 'local');
    const bake = style === 'prop';
    const geo =
      bake && parts.length
        ? merge([body, ...parts.map(({ mesh, origin }) => make(mesh, undefined, trs(...origin)))])
        : body;
    m = {
      base: toMesh(device, geo),
      muzzle: front,
      sight,
      support: left,
      pieces: bake
        ? []
        : parts.map(({ action, mesh, origin }) => ({ action, origin, node: toMesh(device, mesh) })),
    };
    stock.set(key, m);
  }
  return m;
}
export function worldGun(id: ItemId): pc.Entity {
  return meshEntity(design(id, 'prop').base, toonInkMat, WORLD, 'prop-' + id);
}
export function gunMuzzle(id: ItemId): Readonly<V> {
  return design(id, 'hand').muzzle;
}
export interface Gun {
  id: ItemId;
  ent: pc.Entity;
  muzzle: V;
  sightY: number;
  support: number;
  parts: Part<pc.Entity>[];
  cell?: Part<pc.Entity>;
  velocity: number;
  angle: number;
  light?: pc.Entity;
  burst: number;
  time: number;
  slide: number;
}
export function buildGun(id: ItemId, local = true): Gun {
  const d = design(id, local ? 'local' : 'hand');
  const attach = (mesh: pc.Mesh, name: string) =>
    meshEntity(mesh, local ? toonVM : toonInkMat, local ? VM : WORLD, name);
  const ent = attach(d.base, 'carried-' + id);
  const parts = d.pieces.map(({ action, node, origin }) => {
    const piece = attach(node, action);
    piece.setLocalPosition(...origin);
    ent.addChild(piece);
    return { action, origin, node: piece };
  });
  const w = !local && WEAPONS.find((item) => item.id === id);
  let light: pc.Entity | undefined;
  if (w && !w.thrown && !w.melee && id !== 'splash' && id !== 'bubble') {
    light = flare();
    light.setLocalPosition(...d.muzzle);
    ent.addChild(light);
  }
  return {
    id,
    light,
    burst: 0,
    ent,
    muzzle: d.muzzle,
    sightY: d.sight,
    support: d.support,
    parts,
    cell: parts.find((p) => p.action === 'cell'),
    velocity: 0,
    angle: 0,
    time: 0,
    slide: 0,
  };
}
export function handledGun(id: ItemId) {
  return buildGun(id, false);
}
export function pulse(g: Gun) {
  g.velocity = g.id === 'minigun' ? Math.min(g.velocity + 15, 44) : 9.8;
  g.slide = 1;
  if (g.light) g.burst = 1;
}
export function articulate(g: Gun, dt: number, reload = 0) {
  g.time += dt;
  if (g.light && g.burst > 0) {
    const life = g.burst === 1 ? min(0.24, dt / 0.067) : 1 - g.burst + dt / 0.067;
    g.burst = max(0, 1 - life);
    burn(
      g.light,
      life,
      g.angle + g.time * 0.631,
      g.support <= 0 ? 0.161 : g.id === 'minigun' ? 0.284 : 0.216,
    );
  }
  g.velocity = max(0, g.velocity - dt * (g.id === 'minigun' ? 24 : 46));
  g.angle = (g.angle + g.velocity * dt) % (2 * PI);
  g.slide = max(0, g.slide - dt * (g.id === 'shotgun' ? 2.4 : 6.9));
  const t = 1 - g.slide;
  for (const { action, node, origin } of g.parts) {
    const [x, y, z] = origin;
    switch (action) {
      case 'rotor':
        setRot(node, 0, 0, g.angle);
        break;
      case 'shift':
        node.setLocalPosition(
          x,
          y,
          z + 0.033 * max(sin(PI * clamp(t * 1.65)) ** 2, sin(PI * clamp((reload - 0.75) * 7))),
        );
        break;
      case 'return':
        node.setLocalPosition(x, y, z + offsetSlide(t));
        break;
      case 'cell': {
        animateCell(node, origin, g.id, reload);
        break;
      }
      case 'bob':
        setRot(node, 0.07 * sin(g.time * 3.31) + 0.16 * g.slide, 0, 0.123 * cos(g.time * 1.84));
        break;
    }
  }
}
