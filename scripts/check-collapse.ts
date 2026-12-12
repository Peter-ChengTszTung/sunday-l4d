// Measure actual deformed vertex heights, as well as skeleton linkage.
import assert from 'node:assert/strict';
import { B, THIGH, SHIN, encode, type Segment } from '../client/src/realism/skeleton';
import { zombieLook, SPECIAL_LOOKS } from '../client/src/realism/cast';
import { testRoomLevel } from '../shared/testroom';
import { STOREY } from '../shared/constants';

await import('./headless');
const { Chibi } = await import('../client/src/chibi');
const { Collapse } = await import('../client/src/realism/collapse');
const { citizen } = await import('../client/src/realism/wardrobe');
const { isBossKind } = await import('../client/src/bossmodels');
const looks = [zombieLook(0, 0), ...SPECIAL_LOOKS.slice(1).filter((l) => !isBossKind(l.zombie))];
const stage = testRoomLevel();
const names = Object.keys(B);
function bound(parts: Float32Array, segments: Segment[], skin: Float32Array) {
  const low = new Array<number>(names.length).fill(Infinity);
  let below = 0,
    index = 0;
  for (const [geo, slot] of segments) {
    const m = slot * 12 + 4;
    for (let j = 0; j < geo.pos.length; j += 3, index += 4) {
      const x = geo.pos[j],
        y = geo.pos[j + 1],
        z = geo.pos[j + 2];
      let h = parts[m] * x + parts[m + 1] * y + parts[m + 2] * z + parts[m + 3];
      const id = skin[index + 3] % 32;
      const blend = 2 * (id - Math.floor(id));
      if (blend > 0) {
        const n = Math.floor(id) * 12 + 4;
        h +=
          blend *
          (parts[n] * (x + skin[index]) +
            parts[n + 1] * (y + skin[index + 1]) +
            parts[n + 2] * (z + skin[index + 2]) +
            parts[n + 3] -
            h);
      }
      if (h < -0.03) below++;
      // Same soft-floor limit as the instanced character program.
      const projected = h < 0.031 ? 0.003 + 0.028 * Math.exp((h - 0.031) / 0.028) : h;
      assert(projected >= 0.003 && Number.isFinite(projected));
      low[slot] = Math.min(low[slot], h);
    }
  }
  const lo = Math.min(...low);
  return { lo, bone: names[low.indexOf(lo)], below, vertices: index / 4 };
}
let trials = 0,
  maxSpan = 0,
  subs = 0,
  verts = 0;
const summary = [];
for (const [i, look] of looks.entries()) {
  const c = new Chibi(look, true);
  assert(c.motion);
  const segments = citizen(look, true),
    { skin } = encode(segments);
  const n = c.motion.joints;
  c.manner(i + 1);
  const id = look.zombie + '-' + i;
  for (let j = 0; j < (i ? 4 : 16); j++) {
    const roll = j * 1.37;
    const seed = i * 17 + j + 1;
    const opts = {
      x: j % 2 ? 29 : 169,
      y: j % 2 ? 0 : STOREY,
      z: j % 2 ? 26 : 18,
      yaw: roll * 0.576,
      scale: 1,
      vx: 1.17 * Math.cos(roll),
      vz: 1.17 * Math.sin(roll),
      seed,
      high: j % 2 === 1,
      level: stage,
    };
    const ends = [];
    for (const fps of [30, 60, 144]) {
      c.reset();
      assert.equal(c.support, false, 'pool retained floor support');
      c.motion.bell = undefined;
      for (let a = 0; a < 8; a++)
        c.animate(j % 3 === 2 ? 'attack' : j % 3 === 1 ? 'run' : 'idle', a / 60, 1 / 60);
      const fall = new Collapse(c.motion, c.root, opts);
      let contacts = 0;
      for (let t = 0; t < fps * 2; t++) {
        if (c.settle(fall, 1 / fps)) contacts++;
        assert(c.parts.every(Number.isFinite), id + ' bad transform');
        for (let s = 0; s <= 1; s++) {
          const length = (a: number, b: number) =>
            n[a + s].getLocalPosition().distance(n[b + s].getLocalPosition());
          maxSpan = Math.max(
            maxSpan,
            Math.abs(length(B.legL, B.shinL) - THIGH),
            Math.abs(length(B.shinL, B.bootL) - SHIN),
            Math.abs(length(B.armL, B.foreL) - c.motion.frame.arms[s].upper),
            Math.abs(length(B.foreL, B.handL) - c.motion.frame.arms[s].lower),
          );
        }
        trials++;
        if (fall.settled) break;
      }
      assert(fall.settled);
      assert.equal(contacts, 1, id + ' landing');
      assert(fall.flat);
      assert(c.support);
      ends.push(c.parts.slice());
    }
    assert.deepEqual(ends[0], ends[1], id + ' 30 vs 60');
    assert.deepEqual(ends[0], ends[2], id + ' 30 vs 144');
    const sample = bound(c.parts, segments, skin);
    subs += sample.below;
    verts += sample.vertices;
    summary.push({ id, j, ...sample });
  }
  c.dispose();
}
if (process.argv.includes('--inspect')) console.table(summary.sort((a, b) => a.lo - b.lo));
// Prevent the last centimetres of cloth compression from concealing a
// broken solve. Bound the original skin before any shader correction.
assert(subs / verts < 0.009 && summary.every((row) => row.below / row.vertices < 0.045));
console.log(
  'Falls',
  summary.length,
  'pose frames',
  trials,
  'link error',
  maxSpan,
  'below -3 cm',
  subs,
  '/',
  verts,
  subs / verts,
);
assert(maxSpan < 0.00001);
