// Dev check for client/src/sight.ts (zombies hidden behind walls are not drawn, see remotes.ts), no browser: builds
// each chapter's world against a stand-in for WebGL and, from random eyes to random points a zombie could be at,
// compares Sight's answer with
//   1. every opaque triangle of the world as drawn (back faces culled, lit panes left out): Sight saying "hidden"
//      where a ray reaches the point is a zombie you could see that is not drawn: an error;
//   2. the level's own line of sight with every door open (Level.hasLOS): Sight must never block what that lets
//      through (it only knows walls, which the level's columns hold too): an error otherwise.
// Prints how much of what is really hidden Sight finds, and what a test costs. Exit code 1 on errors.
// Usage: npm run check:sight [--classic] [chapterIndex] [pairs per chapter, default 20000]
await import('./headless');
// Only now the client modules: gfx.ts starts the engine on import.
const { getLevel, chapterCount, chapterNo } = await import('../shared/chapters');
const { TILE, STOREY, PLAYER } = await import('../shared/constants');
const classic = process.argv.includes('--classic');
const argv = process.argv.slice(2).filter((a) => a !== '--classic');
const { buildWorld } = classic
  ? await import('../client/src/classic/world')
  : await import('../client/src/world');
const gfx = classic ? await import('../client/src/classic/gfx') : await import('../client/src/gfx');
const pc = await import('playcanvas');
const { BEVEL } = await import('../shared/level');
const { Sight } = await import('../client/src/sight');
import type * as PC from 'playcanvas';
import { sightMaterials } from './sight-materials';

const only = Number(argv[0] ?? -1),
  PAIRS = Number(argv[1] ?? 20000);
if (
  argv.length > 2 ||
  !Number.isInteger(only) ||
  only < -1 ||
  only >= chapterCount() ||
  !Number.isInteger(PAIRS) ||
  PAIRS < 1
)
  throw Error('check:sight [--classic] [chapterIndex] [pairs]');
const HEIGHTS = [PLAYER.eye, PLAYER.eye, 1.6, 0.42, 2.3];
const ALL_OPEN = 0x7fffffff;
let seed = 20261202;
const rnd = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};
let failed = false;

for (let ch = 0; ch < chapterCount(); ch++) {
  // Each chapter draws its own samples, so changing one map never reshuffles another's.
  seed = 20261202 + ch * 7919;
  if (only >= 0 && ch !== only) continue;
  const L = getLevel(ch),
    world = buildWorld(L),
    root = gfx.app.root.findByName('world') as PC.Entity;
  world.update(0, 0.016, -1, 0, -1);
  const sight = new Sight(L);
  // Shoot across every cut corner, from one neighbouring tile to the
  // other. Both endpoints lie outside the bevel tile so this tests an
  // intermediate blocker, independently of the random actor samples.
  if (L.def.bevel) {
    for (let n = 0; n < L.N; n++) {
      const cut = L.def.bevel[n];
      if (!cut) continue;
      const dx = cut === BEVEL.NW || cut === BEVEL.SW ? -1 : 1;
      const dz = cut === BEVEL.NW || cut === BEVEL.NE ? -1 : 1;
      const x = (L.nodeX(n) + 0.5) * TILE;
      const z = (L.nodeZ(n) + 0.5) * TILE;
      const y = L.lvOf(n) * STOREY + 0.6;
      if (!sight.clear(x + dx * 1.2, y, z + dz * 0.2, x + dx * 0.2, y, z + dz * 1.2))
        throw Error(`ch${chapterNo(ch)} incorrectly occludes the cut at node ${n}`);
    }
  }
  // What can cover a point: every opaque triangle that is drawn back-face culled (lit panes left out: the safe side).
  const { wall, opaque: solid, checkWall } = sightMaterials(gfx);
  let wallTris = 0;
  const tris: number[] = [],
    seen = new Set<PC.Mesh>();
  for (const r of root.findComponents('render') as PC.RenderComponent[])
    for (const mi of r.meshInstances) {
      if (!mi.material || !solid.has(mi.material) || !mi.mesh || seen.has(mi.mesh)) continue;
      seen.add(mi.mesh);
      const pos: number[] = [],
        idx: number[] = [];
      mi.mesh.getPositions(pos);
      mi.mesh.getIndices(idx);
      if (mi.material === wall) wallTris += idx.length / 3;
      const m = r.entity.getWorldTransform(),
        v = new pc.Vec3();
      for (const i of idx) {
        m.transformPoint(v.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]), v);
        tris.push(v.x, v.y, v.z);
      }
    }
  checkWall(wallTris);
  const tri = Float32Array.from(tris),
    nt = tri.length / 9;
  // A grid of 2 x 2.1 x 2 m cells over the map, each listing the triangles that touch it (as check-cull.ts).
  const CS = 2,
    CY = 2.1,
    GX = L.W + 4,
    GZ = L.H + 4,
    GY = Math.ceil((L.levels * STOREY + 30) / CY) + 2,
    OX = -2 * CS,
    OZ = -2 * CS,
    OY = -CY;
  const cells: (number[] | undefined)[] = new Array(GX * GY * GZ);
  const ci = (v: number, o: number, s: number, n: number) =>
    Math.max(0, Math.min(n - 1, Math.floor((v - o) / s)));
  for (let t = 0; t < nt; t++) {
    const o = t * 9;
    const x0 = ci(Math.min(tri[o], tri[o + 3], tri[o + 6]) - 0.01, OX, CS, GX),
      x1 = ci(Math.max(tri[o], tri[o + 3], tri[o + 6]) + 0.01, OX, CS, GX);
    const y0 = ci(Math.min(tri[o + 1], tri[o + 4], tri[o + 7]) - 0.01, OY, CY, GY),
      y1 = ci(Math.max(tri[o + 1], tri[o + 4], tri[o + 7]) + 0.01, OY, CY, GY);
    const z0 = ci(Math.min(tri[o + 2], tri[o + 5], tri[o + 8]) - 0.01, OZ, CS, GZ),
      z1 = ci(Math.max(tri[o + 2], tri[o + 5], tri[o + 8]) + 0.01, OZ, CS, GZ);
    for (let y = y0; y <= y1; y++)
      for (let z = z0; z <= z1; z++)
        for (let x = x0; x <= x1; x++) (cells[(y * GZ + z) * GX + x] ??= []).push(t);
  }
  const stamp = new Int32Array(nt);
  let stampN = 0;
  /** Does a drawn triangle facing the eye cross the way from p to q (short of q itself)? */
  const covered = (
    px: number,
    py: number,
    pz: number,
    qx: number,
    qy: number,
    qz: number,
  ): boolean => {
    const dx = qx - px,
      dy = qy - py,
      dz = qz - pz,
      tMax = 1 - 0.003 / Math.hypot(dx, dy, dz);
    stampN++;
    let x = ci(px, OX, CS, GX),
      y = ci(py, OY, CY, GY),
      z = ci(pz, OZ, CS, GZ);
    const sx = dx > 0 ? 1 : -1,
      sy = dy > 0 ? 1 : -1,
      sz = dz > 0 ? 1 : -1;
    let tx = dx !== 0 ? (OX + (x + (dx > 0 ? 1 : 0)) * CS - px) / dx : Infinity,
      ty = dy !== 0 ? (OY + (y + (dy > 0 ? 1 : 0)) * CY - py) / dy : Infinity,
      tz = dz !== 0 ? (OZ + (z + (dz > 0 ? 1 : 0)) * CS - pz) / dz : Infinity;
    const ddx = dx !== 0 ? Math.abs(CS / dx) : Infinity,
      ddy = dy !== 0 ? Math.abs(CY / dy) : Infinity,
      ddz = dz !== 0 ? Math.abs(CS / dz) : Infinity;
    for (;;) {
      const list = cells[(y * GZ + z) * GX + x];
      if (list)
        for (const t of list) {
          if (stamp[t] === stampN) continue;
          stamp[t] = stampN;
          const o = t * 9,
            ax = tri[o],
            ay = tri[o + 1],
            az = tri[o + 2];
          const e1x = tri[o + 3] - ax,
            e1y = tri[o + 4] - ay,
            e1z = tri[o + 5] - az,
            e2x = tri[o + 6] - ax,
            e2y = tri[o + 7] - ay,
            e2z = tri[o + 8] - az;
          const hx = dy * e2z - dz * e2y,
            hy = dz * e2x - dx * e2z,
            hz = dx * e2y - dy * e2x;
          const det = e1x * hx + e1y * hy + e1z * hz;
          if (det < 1e-9) continue; // facing away, or edge on: not drawn
          const ux = px - ax,
            uy = py - ay,
            uz = pz - az,
            u = (ux * hx + uy * hy + uz * hz) / det;
          if (u < -1e-4 || u > 1 + 1e-4) continue;
          const wx = uy * e1z - uz * e1y,
            wy = uz * e1x - ux * e1z,
            wz = ux * e1y - uy * e1x,
            v = (dx * wx + dy * wy + dz * wz) / det;
          if (v < -1e-4 || u + v > 1 + 1e-4) continue;
          const tt = (e2x * wx + e2y * wy + e2z * wz) / det;
          if (tt > 1e-5 && tt < tMax) return true;
        }
      const tn = Math.min(tx, ty, tz);
      if (tn >= 1) return false;
      if (tx === tn) {
        x += sx;
        tx += ddx;
        if (x < 0 || x >= GX) return false;
      } else if (ty === tn) {
        y += sy;
        ty += ddy;
        if (y < 0 || y >= GY) return false;
      } else {
        z += sz;
        tz += ddz;
        if (z < 0 || z >= GZ) return false;
      }
    }
  };

  const nodes: number[] = [];
  for (let n = 0; n < L.N; n++) if (L.walkable(n)) nodes.push(n);
  const at = (n: number, lift: number): [number, number, number] => {
    const x = (L.nodeX(n) + 0.1 + rnd() * 0.8) * TILE,
      z = (L.nodeZ(n) + 0.1 + rnd() * 0.8) * TILE;
    return [x, L.groundY(x, L.lvOf(n) * STOREY, z) + lift, z];
  };
  const far = L.def.theme.fogFar;
  let pairs = 0,
    hidden = 0,
    found = 0,
    bad = 0,
    leaky = 0,
    ms = 0;
  for (let i = 0; i < PAIRS; i++) {
    const [ex, ey, ez] = at(nodes[Math.floor(rnd() * nodes.length)], HEIGHTS[i % HEIGHTS.length]);
    // A point on a zombie somewhere within the fog of the eye: try a few nodes for one in range.
    let q: [number, number, number] | null = null;
    for (let k = 0; k < 20 && !q; k++) {
      const c = at(nodes[Math.floor(rnd() * nodes.length)], 0.15 + rnd() * 1.9);
      if (Math.hypot(c[0] - ex, c[2] - ez) < far) q = c;
    }
    if (!q) continue;
    pairs++;
    const t0 = performance.now(),
      clear = sight.clear(ex, ey, ez, q[0], q[1], q[2]);
    ms += performance.now() - t0;
    const cov = covered(ex, ey, ez, q[0], q[1], q[2]);
    if (cov) hidden++;
    if (!clear) {
      if (cov) found++;
      else {
        bad++;
        if (bad <= 6)
          console.log(
            `   ERROR hidden by Sight but in sight: eye (${ex.toFixed(2)}, ${ey.toFixed(2)}, ${ez.toFixed(2)}) -> (${q[0].toFixed(2)}, ${q[1].toFixed(2)}, ${q[2].toFixed(2)})`,
          );
      }
      if (L.hasLOS(ex, ey, ez, q[0], q[1], q[2], ALL_OPEN)) {
        leaky++;
        if (leaky <= 6)
          console.log(
            `   ERROR hidden by Sight but the level sees through: eye (${ex.toFixed(2)}, ${ey.toFixed(2)}, ${ez.toFixed(2)}) -> (${q[0].toFixed(2)}, ${q[1].toFixed(2)}, ${q[2].toFixed(2)})`,
          );
      }
    }
  }
  console.log(
    `ch${chapterNo(ch)}: ${pairs} eye-point pairs, ${hidden} really hidden; Sight hides ${found} of those (${((100 * found) / Math.max(1, hidden)).toFixed(0)}%), ${bad} wrongly; ${leaky} against the level's line of sight; ${((ms / pairs) * 1000).toFixed(2)} us a test`,
  );
  if (bad || leaky) failed = true;
  world.dispose();
}
console.log(failed ? 'sight check FAILED' : 'sight check passed');
process.exit(failed ? 1 : 0);
