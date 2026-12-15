// Regression checks for the ground data, cutout UVs and shared colour and
// shadow stream culling. Run with the PlayCanvas math package, no GPU.
import assert from 'node:assert/strict';
import { BoundingBox, Vec3, GraphNode, type Entity } from 'playcanvas';
import { Sight } from '../client/src/realism/sight';
import { seedStream } from '../client/src/realism/grain';
import { makeLoam, LOAM_SIZE } from '../client/src/realism/loam';
import { copse, patches } from '../client/src/blueprints/woodland';
import { coverPlants } from '../client/src/blueprints/turf';
import { surfaceModel } from '../client/src/blueprints/surfaces';
import { boroughs } from '../client/src/realism/boroughs';
import { relief, RANGE_H, RANGE_W } from '../client/src/realism/orography';
import { roadGrade } from '../client/src/realism/gradient';
import { rockline } from '../client/src/realism/escarpment';
import { cliffFace, stones } from '../client/src/blueprints/geology';
import { WATER_Y, waterLevelOf } from '../client/src/water-level';
import { inlet, saltLine } from '../client/src/realism/foreshore';
import type { Geo } from '../client/src/geo';
import { F, PROP_TOP } from '../shared/level';
import { STOREY, TILE } from '../shared/constants';
import { M } from '../client/src/realism/forge';

// The panoramic height field wraps once around the viewer. Coverage
// is continuous through the seam. No crest reaches the clipping plane.
const ridge = relief();
assert.deepEqual(ridge, relief());
const profile = new Int16Array(RANGE_W);
for (let x = 0; x < RANGE_W; x++) {
  for (let y = 0; y < RANGE_H; y++) {
    const a = ridge[(y * RANGE_W + x) * 4 + 3];
    if (a === 0) continue;
    assert.equal(profile[x]++, y);
  }
  assert(profile[x] > 0 && profile[x] < RANGE_H);
}
assert(Math.abs(profile[0] - profile[RANGE_W - 1]) < 4);
// Buildings fit between the playable scenery and the sky dome.
for (const city of [boroughs(701, true), boroughs(712, false, 0)]) {
  assert(city.idx.length && city.idx.length < 24_000);
  assert.equal(city.pos.length, city.nor.length);
  assert.equal(city.pos.length, city.col.length);
  assert.equal(city.pos.length * 2, city.uv.length * 3);
  for (let i = 0; i < city.pos.length; i += 3) {
    const d = Math.hypot(city.pos[i], city.pos[i + 1], city.pos[i + 2]);
    assert(d > 280 && d < 500);
  }
}
// Nine horizontal lantern bands in the eastern tower and one small crown light.
const tier = boroughs(712, false, 0);
const bands = new Set<number>();
for (let i = 0; i < tier.pos.length; i += 3) {
  const finish = Math.round(tier.col[i + 1] * 255);
  if ((finish === 9 || finish === 10) && tier.pos[i + 1] < 182) bands.add(tier.pos[i + 1]);
}
assert.equal(bands.size, 18);
// Generated boulders fit the one-cell obstacle and share its sight height.
for (const bp of stones)
  for (const near of [true, false]) {
    const g = surfaceModel(bp).build(near);
    let top = 0;
    for (let i = 0; i < g.pos.length; i += 3) {
      const [x, y, z] = [g.pos[i], g.pos[i + 1], g.pos[i + 2]];
      assert(Math.abs(x) < 1 && Math.abs(z) < 1 && y >= -1e-7);
      top = Math.max(top, y);
    }
    assert(Math.abs(top - PROP_TOP.rock!) < 1e-5);
  }
for (const xAxis of [true, false])
  for (const sgn of [1, -1]) {
    const g = roadGrade(7, 88, sgn, 43, 51, STOREY, xAxis, 0x425242);
    let length = 0;
    for (let i = 0; i < g.finish.length; i++) {
      if (g.finish[i] !== M.carriageway) continue;
      const d = sgn * (g.pos[i * 3 + (xAxis ? 0 : 2)] - 7);
      assert(d >= 0 && d <= 88 && g.nor[i * 3 + 1] > 0.99);
      assert(Math.abs(g.pos[i * 3 + 1] - STOREY * (1 + d / 88)) < 0.00001);
      length = Math.max(length, d);
    }
    assert.equal(length, 88);
  }
// Partition a beach at a chunk boundary. Keeping edge heights and
// water displacement equal prevents transparent cracks at changing tide.
const makeGeo = (): Geo => ({ pos: [], nor: [], idx: [], uv: [], col: [] });
for (const tide of [WATER_Y, waterLevelOf('ch1')])
  for (const bare of [F.DIRT, F.GRASS]) {
    const shore = (x: number, z: number) => (x <= 0 || (x === 1 && z === 4) ? bare : F.WATER);
    const edges = new Map<string, number[]>();
    for (let z = 0; z < 4; z++) {
      const land = makeGeo(),
        water = makeGeo();
      const build = inlet(shore, 1, z, tide);
      assert(build);
      build(land, water, 0, 0);
      assert(water.idx.length > land.idx.length && land.idx.length);
      assert(land.nor.every(Number.isFinite));
      for (let i = 0; i < land.pos.length; i += 3) {
        const [x, y, d] = land.pos.slice(i, i + 3);
        assert(y <= 0 && land.nor[i + 1] > 0);
        assert.equal(land.finish![i / 3], bare);
        assert.equal(water.pos[i + 1], tide);
        if (x === TILE) assert(Math.abs(y) < 1e-6);
        if (d > z * TILE + 0.0001 && d < (z + 1) * TILE - 0.0001) continue;
        const key = x + ',' + d;
        if (edges.has(key)) {
          const [py, amplitude] = edges.get(key)!;
          assert(Math.abs(y - py) < 1e-6);
          assert.equal(water.col[i + 1], amplitude);
        } else edges.set(key, [y, water.col[i + 1]]);
      }
    }
    const data = new Uint8Array(6 * 4 * 4 * 2);
    saltLine(data, 24, 6, 1, 4, [bare, bare, bare, bare, F.WATER, F.SIDEWALK]);
    assert.equal(data[1], 0);
    assert.equal(data[45], 0);
    for (let j = 4; j < 17; j++) assert(data[j * 2 + 1] >= data[j * 2 - 1]);
    assert(Math.abs(data[31] - data[33]) < 23);
  }
assert.equal(
  inlet((x) => (x === 0 ? F.CONCRETE : F.WATER), 1, 1),
  null,
);
const material = makeLoam();
assert.equal(material.length, LOAM_SIZE ** 2 * 4);
assert.deepEqual(material, makeLoam());
for (let k = 0; k < 4; k++) {
  let sum = 0,
    sqr = 0;
  for (let i = k; i < material.length; i += 4) {
    const x = material[i] / 255;
    sum += x;
    sqr += x * x;
  }
  const count = LOAM_SIZE ** 2;
  const mean = sum / count;
  assert(mean > 0.18 && mean < 0.79 && sqr / count - mean ** 2 > 0.004);
}

const ids = new Set<number>();
for (const bp of [...copse, ...patches, ...coverPlants]) {
  const m = surfaceModel(bp);
  assert(m.foliage);
  for (const near of [true, false]) {
    const { finish, col, idx, pos } = m.build(near);
    assert.equal(finish.length * 3, pos.length);
    for (let j = 0; j < idx.length; j += 3) {
      const tag = finish[idx[j]];
      assert.equal(tag, finish[idx[j + 1]]);
      assert.equal(tag, finish[idx[j + 2]]);
      if (tag < M.spray) {
        assert(tag === M.bark || tag === M.culm);
        continue;
      }
      ids.add(tag - M.spray);
      assert(tag < M.spray + 16);
      for (let k = 0; k < 3; k++) {
        const off = 3 * idx[j + k];
        assert(
          col[off] >= 0 &&
            col[off] <= 1 &&
            col[off + 1] >= 0 &&
            col[off + 1] <= 1 &&
            col[off + 2] > 0,
        );
      }
    }
  }
}
assert(ids.size >= 14);

// A caster may lie outside a frustum whose receiver is in full view. Feed
// random sunlit points, offset the caster towards the key, then make sure
// stream admission survives the position and angle hysteresis.
const sight = new Sight(),
  rand = seedStream(11591);
const entity = new GraphNode() as Entity;
const camera = { frustumCulling: true, fov: 70, aspectRatio: 1.62, horizontalFov: false };
Object.assign(entity, { camera });
const { tan, sin, cos, PI } = Math;
const origin = new Vec3(),
  receiver = new Vec3(),
  point = new Vec3(),
  sun = new Vec3(),
  bounds = new BoundingBox();
let checks = 0,
  offCamera = 0;
for (let i = 0; i < 400; i++) {
  const a = rand() * 6.28,
    yaw = rand() * 360,
    pitch = rand() * 131 - 64,
    roll = rand() * 40 - 20;
  camera.aspectRatio = 0.51 + rand() * 2.62;
  camera.horizontalFov = rand() < 0.21;
  camera.fov = 42 + rand() * 64;
  origin.set(rand() * 100, 1 + 10 * rand(), rand() * 100);
  entity.setEulerAngles(pitch, yaw, roll);
  sun.set(sin(a), 0.09 + rand() * 1.61, cos(a)).normalize();
  const dir = [sun.x, sun.y, sun.z];
  const e = tan((camera.fov * PI) / 360);
  const xMax = e * (camera.horizontalFov ? 1 : camera.aspectRatio),
    yMax = e * (camera.horizontalFov ? 1 / camera.aspectRatio : 1);
  sight.set(entity, dir);
  entity.setEulerAngles(pitch + rand() - 0.5, yaw + rand() - 0.5, roll + rand() - 0.5);
  for (let k = 0; k < 250; k++) {
    const depth = 1 + rand() * 143;
    receiver
      .copy(entity.forward)
      .mulScalar(depth)
      .addScaled(entity.right, depth * xMax * (rand() < 0.5 ? -1 : 1) * (k % 2 ? 1 : rand()))
      .addScaled(entity.up, depth * yMax * (rand() < 0.5 ? -1 : 1) * (k % 3 ? 1 : rand()))
      .add(origin);
    if (receiver.y < -1 || receiver.y > 35) continue;
    receiver.x += rand() * 0.28;
    point.copy(receiver).addScaled(sun, k % 4 ? rand() * 63 : 0);
    bounds.halfExtents.set(0.1 + rand() * 4, 0.1 + rand() * 9, 0.1 + rand() * 4);
    const size = bounds.halfExtents;
    bounds.center.set(
      point.x + (2 * rand() - 1) * size.x,
      point.y + (rand() * 2 - 1) * size.y,
      point.z + (rand() * 2 - 1) * size.z,
    );
    const d = bounds.center.distance(origin);
    assert(
      !sight.outside(bounds, origin.x, origin.y, origin.z, d * d),
      'a caster could have reached a visible receiver',
    );
    checks++;
    bounds.center.copy(origin).addScaled(entity.forward, -85);
    if (sight.outside(bounds, origin.x, origin.y, origin.z, 85 * 85)) offCamera++;
  }
}
assert(checks > 16000 && offCamera > checks * 0.47);
assert(sight.set(undefined, []));
assert(!sight.outside(bounds, 0, 0, 0, 40000));
console.log(
  'Verified',
  ids.size,
  'plant masks, terrain data and',
  checks,
  'visible receiver samples.',
  offCamera,
  'off-camera control boxes rejected.',
);

// Cross the two heights of the cut, with each face looking along a
// cardinal. Keep the leaned stone inside the authored vertical extent.
{
  let checks = 0,
    trees = 0,
    ridges = 0,
    highest = 0,
    lowest = 10;
  for (let x = 92; x <= 191; x++)
    for (let side = 0; side < 4; side++) {
      const yaw = side * Math.PI * 0.5,
        dx = Math.round(Math.sin(yaw)),
        dz = Math.round(Math.cos(yaw));
      rockline(
        {
          place(model, m) {
            assert(m.data.every(Number.isFinite));
            if (model.key === 'form/bluff') {
              ridges++;
              highest = Math.max(highest, m.data[5]);
              lowest = Math.min(lowest, m.data[5]);
            }
            if (model.key.includes('fir')) trees++;
          },
        },
        x,
        2,
        11,
        dx,
        dz,
      );
      for (const h of [4, 5, 7.6, 9.9, 11, 11.8, 16]) {
        let count = 0;
        cliffFace(
          {
            place(_, m) {
              assert(m.data.every(Number.isFinite));
              const [rot, up, side, y] = [m.data[1], m.data[5], m.data[9], m.data[13]];
              const dy = Math.abs(rot) * 1.55 + Math.abs(side) * 0.65;
              assert(up > 0.14 && y - dy >= -0.0001 && y + 3 * up + dy <= h + 0.0001);
              count++;
            },
          },
          x * 2 + dx,
          5 + dz,
          0,
          yaw,
          h,
          ((x * 13) % 97) / 97,
          false,
          side < 2,
          true,
        );
        assert(count >= 1 && count <= 8);
        checks += count;
      }
    }
  assert(ridges === 400 && trees > 45 && highest - lowest > 1.8);
  console.log({ ridges, trees, beds: checks });
}
