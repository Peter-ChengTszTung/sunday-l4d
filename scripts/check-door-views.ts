// Exercise the controller used by both renderers against real tile masks.
// An upright leaf and a folded one must correspond to the same cell on every storey.
import assert from 'node:assert/strict';
import type { Door } from '../shared/level';
import type { Entity } from 'playcanvas';
import { getLevel, chapterCount } from '../shared/chapters';
import { CEIL_H, TILE, STOREY } from '../shared/constants';
import { TESTROOM_CH } from '../shared/testroom';
import { declaredIds } from './declared-ids';
import { meshContract } from './visual-contract';
await import('./headless');
const { worldGrid } = await import('../client/src/worldkit');
const { closedStoreys } = await import('../client/src/closed-storeys');
const { doorMotion, opening, doorRole } = await import('../client/src/door-plan');
const { routes } = await import('../client/src/crossing-plan');
const { leaf, aperture, closureTone } = await import('../client/src/realism/closures');

const roles = new Map<string, number>();
const looks = new Set<string>();
let doors = 0,
  tiles = 0,
  folded = 0;
const close = (x: number, y: number, id: string) =>
  assert(Math.abs(x - y) < 1e-5, id + ' ' + x + ' != ' + y);
for (const index of [...Array(chapterCount()).keys(), TESTROOM_CH]) {
  const grid = worldGrid(getLevel(index));
  const { def, L } = grid;
  const closed = closedStoreys(grid).S;
  const roots: Entity[] = [],
    pivots: Entity[] = [];
  const panels = new Map<number, number>();
  const motion = doorMotion(
    {
      ...grid,
      add: (node) => {
        roots.push(node);
        return node;
      },
    },
    closed,
    {
      arm(node, len) {
        pivots.push(node);
        assert(len > 0);
      },
      stand(_root, x, y, z, h) {
        assert([x, y, z, h].every(Number.isFinite) && h > 0);
      },
      bridge(node, w, len) {
        pivots.push(node);
        assert(w >= TILE && len >= TILE);
      },
      panel({ d, x, z, w, dd, base, h, fold }, kind) {
        const name = def.id + '/' + d.id + '/' + kind;
        close(x, ((d.x0 + d.x1 + 1) * TILE) / 2, name);
        close(z, ((d.z0 + d.z1 + 1) * TILE) / 2, name);
        close(base, (d.lv ?? 0) * STOREY, name);
        assert(h >= 2 && h <= CEIL_H, name);
        if (fold) folded++;
        const len = Math.max(w, dd);
        const tone = closureTone(kind, d.id + Math.floor(x * 2) + Math.floor(z));
        for (const g of [leaf(kind, len, h, tone, true), aperture(kind, len, h, tone)]) {
          meshContract(g, name, true);
          for (let i = 1; i < g.pos.length; i += 3)
            assert(g.pos[i] <= h + 0.0002, name + ' outside jamb');
        }
        return (y, progress) => {
          const extent = kind === 'shutter' ? CEIL_H - 0.3 : -CEIL_H - 0.1;
          close(y, CEIL_H / 2 + extent * progress, name);
          panels.set(d.id, progress);
        };
      },
    },
  );
  const paths = routes(grid);
  for (const d of def.doors) {
    const name = def.id + '/' + d.id + '/' + d.kind;
    const role = doorRole(d);
    roles.set(role, (roles.get(role) ?? 0) + 1);
    doors++;
    assert.equal(def.doors[d.id], d, name + ' wire identifier');
    const mask = 1 << d.id;
    for (let x = d.x0; x <= d.x1; x++)
      for (let z = d.z0; z <= d.z1; z++) {
        const node = L.node(x, z, d.lv ?? 0);
        assert.equal(def.doorCell[node], d.id, name + ' wrong stamp');
        assert(L.blocked(node, 0), name + ' open at rest');
        assert.equal(L.blocked(node, mask), !L.walkable(node), name + ' wrong mask');
        tiles++;
      }
    if (d.look) {
      looks.add(d.look);
      assert.equal(d.kind, 'barricade', name);
      const r = paths.find((v) => v.d === d);
      assert(r, name);
      close(Math.hypot(r.dx, r.dz), r.len, name);
    }
    if (role !== 'panel') continue;
    motion.set(0, true);
    motion.set(mask);
    motion.update(0.1);
    close(panels.get(d.id)!, 0.18, name);
    for (const [id, p] of panels) if (id !== d.id) close(p, 0, name + ' opened sibling ' + id);
    motion.set(0);
    motion.update(0.1);
    close(panels.get(d.id)!, 0.18 * 0.82, name);
    motion.set(mask, true);
    close(panels.get(d.id)!, 1, name);
  }
  motion.set(0, true);
  const angles = () => pivots.map((p) => p.getLocalRotation().clone());
  const shut = angles();
  motion.set(-1);
  motion.update(0.5);
  const moving = angles();
  motion.set(-1, true);
  const open = angles();
  motion.set(0, true);
  for (const [i, q] of angles().entries()) {
    assert(q.equals(shut[i]));
    assert(!shut[i].equals(moving[i]) && !moving[i].equals(open[i]) && !shut[i].equals(open[i]));
  }
  for (const node of roots) node.destroy();
}

// A shutter may translate through a full, enclosed upper wall. A single
// exposed neighbour on *any* side requires an in-place roll, even when
// the wall directly above covers every shutter tile.
{
  const W = 6,
    H = 5,
    WH = W * H;
  const wall = new Uint8Array(WH * 2).fill(1);
  const S = {
    WH,
    wall,
    levels: 2,
    base: new Float32Array(WH * 2),
    top: new Float32Array(WH * 2).fill(STOREY),
    look: new Uint8Array(WH * 2),
  };
  const d: Door = { id: 0, kind: 'shutter', lv: 0, x0: 2, x1: 3, z0: 2, z1: 2 };
  const plan = () => opening({ W, H, S }, S, d);
  assert.equal(plan().fold, 0);
  for (const [x, z] of [
    [1, 2],
    [4, 2],
    [2, 1],
    [3, 1],
    [2, 3],
    [3, 3],
    [2, 2],
    [3, 2],
  ]) {
    const i = WH + z * W + x;
    wall[i] = 0;
    assert.equal(plan().fold, 1, 'upper exposure ' + x + ',' + z);
    wall[i] = 1;
  }
  S.top[2 * W + 1] = 3.4;
  assert.equal(plan().fold, 1);
  close(plan().h, 3.38, 'low shutter');
}
assert.deepEqual([...looks].sort(), declaredIds('DoorLook'));
assert.deepEqual([...roles.keys()].sort(), ['boss', 'burst', 'crossing', 'hinge', 'panel']);
console.log(
  doors,
  'doors,',
  tiles,
  'tile stamps,',
  folded,
  'folding panels',
  Object.fromEntries(roles),
);
