// Reconstruct the UV references used by the campaign floor cells and
// their real shore patches. A former point on the sheet must still
// address its original world texel after cropping and Float32 upload.
import assert from 'node:assert/strict';
import { getLevel, chapterCount } from '../shared/chapters';
import { TILE } from '../shared/constants';
import { F } from '../shared/level';
import { waterLevelOf } from '../client/src/water-level';
import { residue, RESIDUE_SIZE } from '../client/src/realism/residue';
import { signAtlas } from '../client/src/realism/sign-atlas';
import { inlet } from '../client/src/realism/foreshore';
import { paper } from '../client/src/realism/paper';
await import('./headless');
const { CHUNK, newGeo } = await import('../client/src/worldkit');
const { grooved, rails } = await import('../client/src/blueprints/track');
const { surfaceModel } = await import('../client/src/blueprints/surfaces');
for (const near of [false, true]) {
  const heights = [grooved, rails].map((bp) => {
    const { pos } = surfaceModel(bp).build(near);
    assert(pos.length > 0 && pos.every(Number.isFinite));
    const y = pos.filter((_, i) => i % 3 === 1);
    for (const side of [-1, 1]) {
      const xs = pos.filter((v, i) => i % 3 === 0 && v * side > 0);
      assert(
        Math.min(...xs) < side * 0.72 && Math.max(...xs) > side * 0.72,
        bp.id + ' misses gauge',
      );
    }
    return Math.max(...y);
  });
  assert(
    Math.abs(heights[0] - 0.031) < 1e-5 && heights[1] > 0.18,
    'tram and ballast rail profiles',
  );
}
let corners = 0;
let points = 0,
  max = 0,
  pages = 0,
  area = 0,
  kept = 0;
for (let i = 0; i < chapterCount(); i++) {
  const { W, H, floor, bevel, id } = getLevel(i).def;
  const at = (x: number, z: number) =>
    x < 0 || x >= W || z < 0 || z >= H ? F.NONE : floor[z * W + x];
  for (let z0 = 0; z0 < H; z0 += CHUNK)
    for (let x0 = 0; x0 < W; x0 += CHUNK) {
      const x1 = Math.min(W, x0 + CHUNK),
        z1 = Math.min(H, z0 + CHUNK),
        w = x1 - x0,
        h = z1 - z0;
      const g = newGeo();
      for (let z = z0; z < z1; z++)
        for (let x = x0; x < x1; x++) {
          const f = at(x, z);
          if (f === F.NONE) {
            if (!bevel?.[z * W + x]) continue;
            corners++;
          }
          if (f === F.WATER) {
            inlet(at, x, z, waterLevelOf(id))?.(
              g,
              newGeo(),
              (x + 0.5 - x0) / w,
              (z + 0.5 - z0) / h,
            );
            continue;
          }
          for (const dx of [0, 1])
            for (const dz of [0, 1]) {
              g.pos.push((x + dx) * TILE, 0, (z + dz) * TILE);
              g.uv.push((x + dx - x0) / w, (z + dz - z0) / h);
            }
        }
      if (!g.uv.length) continue;
      const ref = g.uv.slice();
      Object.freeze(g.pos);
      const rect = paper(g, { x0, z0, x1, z1 });
      const rw = rect.x1 - rect.x0,
        rh = rect.z1 - rect.z0;
      assert(rw > 0 && rh > 0 && rw <= w && rh <= h);
      for (let k = 0; k < g.uv.length; k += 2) {
        const u = Math.fround(g.uv[k]),
          v = Math.fround(g.uv[k + 1]);
        assert(u >= 0 && u <= 1 && v >= 0 && v <= 1);
        const x = x0 + ref[k] * w,
          z = z0 + ref[k + 1] * h;
        max = Math.max(
          max,
          Math.abs(x - rect.x0 - u * rw) * 32,
          Math.abs(z - rect.z0 - v * rh) * 32,
        );
        const p = (k / 2) * 3,
          px = g.pos[p] / TILE,
          pz = g.pos[p + 2] / TILE;
        assert((rect.x0 === x0 || px >= rect.x0 + 1) && (rect.x1 === x1 || px <= rect.x1 - 1));
        assert((rect.z0 === z0 || pz >= rect.z0 + 1) && (rect.z1 === z1 || pz <= rect.z1 - 1));
        points++;
      }
      pages++;
      area += w * h;
      kept += rw * rh;
    }
}
assert(corners > 0, 'missing cut floor coverage');
console.log(corners, 'bevel corners and both rail profiles');
console.log(
  pages,
  'pages,',
  points,
  'addresses. Retained',
  kept,
  'of',
  area,
  'tiles. Max error',
  max,
  'texels',
);
assert(max < 0.00004);
assert(kept < area);

// Exercise the production street-sign packer with bilingual plate
// proportions, a very tall print and a size-limited graphics device.
for (const limit of [4096, 2048]) {
  const cards = Array.from({ length: 137 }, (_, i) => ({
    pw: i % 7 === 0 ? 1022 : 40 + ((i * 13) % 313),
    ph: i === 3 ? 992 : 55 + ((i * 37) % 124),
    px: 0,
    py: 0,
  }));
  const original = structuredClone(cards);
  const { width, height } = signAtlas(cards, limit);
  assert(width <= limit && height <= limit);
  for (const [i, a] of cards.entries()) {
    assert(a.px >= 3 && a.py >= 3 && a.px + a.pw + 3 <= width && a.py + a.ph + 3 <= height);
    assert(a.pw > 0 && a.ph > 0);
    for (const b of cards.slice(0, i))
      assert(
        a.px + a.pw + 6 <= b.px ||
          b.px + b.pw + 6 <= a.px ||
          a.py + a.ph + 6 <= b.py ||
          b.py + b.ph + 6 <= a.py,
      );
  }
  const maxHeight = Math.max(...cards.map((r) => r.ph));
  if (limit === 4096) assert.equal(maxHeight, 992);
  else assert(maxHeight < 992);
  assert.deepEqual(signAtlas(original, limit), { width, height });
  assert.deepEqual(cards, original);
  console.log(
    cards.length,
    'disjoint plates on a',
    width,
    'x',
    height,
    'sheet with',
    limit,
    'limit',
  );
}

// Independent, sparse masks for old tyres, shoes, dry spill and cart
// traces. A wrapped step must not end in an artificial column of paint.
{
  const s = RESIDUE_SIZE;
  assert((s & (s - 1)) === 0 && s > 0);
  const data = residue();
  assert.equal(data.byteLength, 4 * s * s);
  assert.deepEqual(data, residue());
  const b = residue(51);
  for (let k = 0; k < 4; k++) {
    let nonzero = 0,
      high = 0,
      different = 0,
      seam = 0,
      within = 0;
    for (let z = 0; z < s; z++)
      for (let x = 0; x < s; x++) {
        const i = (z * s + x) * 4 + k,
          v = data[i];
        if (v) nonzero++;
        if (v > 128) high++;
        if (v !== b[i]) different++;
        const u = Math.abs(v - data[x ? i - 4 : i + 4 * (s - 1)]);
        const w = Math.abs(v - data[z ? i - s * 4 : i + 4 * s * (s - 1)]);
        if (x) within += u;
        else seam += u;
        if (z) within += w;
        else seam += w;
      }
    assert(
      nonzero > 0.018 * s * s && nonzero < 0.24 * s * s && high > 128 && different > nonzero * 0.63,
    );
    assert(seam < (3.25 * within) / (s - 1), 'Visible texture boundary in lane ' + k);
    console.log(
      'Traffic mask',
      k,
      nonzero,
      high,
      'wrapped gradient / interior',
      ((seam * (s - 1)) / within).toFixed(3),
    );
  }
}
