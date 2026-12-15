import { getLevel } from '../shared/chapters';
import { CEIL_H } from '../shared/constants';
import { portal, consignment, dislodge } from '../client/src/realism/cargo';
import { extractor, girder } from '../client/src/realism/portal';
import { spindles, yoke } from '../client/src/blueprints/gallopers';
import { gondola, rim } from '../client/src/blueprints/promenade';
import { VEHICLES } from '../shared/quests';
import { convoy, paddle } from '../client/src/realism/convoy';
import { supplies, supplyList } from '../client/src/realism/supplies';
import { archiveList, archiveModel } from '../client/src/realism/archive';
import { finishesInUse } from '../client/src/realism/finish-use';
import { hand } from '../client/src/realism/hands';
import { forearm } from '../client/src/realism/forearms';
import { shelter } from '../client/src/realism/nest';
import { WEAPONS } from '../shared/constants';
import { inventoryArt } from '../client/src/realism/carry';
import { isBossKind } from '../client/src/bossmodels';
import { slab } from '../client/src/realism/slab';
import { patient } from '../client/src/realism/patient';
import { signature, infusion } from '../client/src/realism/signatures';
import { seedStream } from '../client/src/realism/grain';
import { linen } from '../client/src/realism/ui/shroud';
import { infusions, ivBuffers, unbroken } from '../client/src/realism/infusions';
import { ZT } from '../shared/constants';
import { BPART, bossParts, packAux } from '../shared/bosses';
// Run the procedural model code without a DOM or graphics device. Report
// the actual geometry, including LODs and attachments, not proxy boxes.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { writeFileSync, mkdirSync } from 'node:fs';
import { PROP_TOP } from '../shared/level';
import { merge, type Geo } from '../client/src/geo';
import { buffers } from '../client/src/realism/garment';
import { costume, costumeKey } from '../client/src/realism/costume';
import { rankIndices } from '../client/src/realism/ranks';
import { M, traceGrids, type Topology } from '../client/src/realism/forge';
import { Forge, cross, dot, length, sub, type V, type Point } from '../client/src/realism/forge';
import { carModel, haulageModel } from '../client/src/realism/vehicles';

import { survivorLook, zombieLook, SPECIAL_LOOKS } from '../client/src/cast';
import { Skull } from '../client/src/realism/portrait';
import { groom } from '../client/src/realism/groom';
import { casting } from '../client/src/realism/profile';
import { citizen } from '../client/src/realism/wardrobe';
import { encode, BONES } from '../client/src/realism/skeleton';
const manifest: unknown[] = [];
function verify(
  id: string,
  geo: Geo,
  opts: { size?: Point; maxTris?: number; minY?: number; convex?: boolean; strict?: boolean } = {},
) {
  const { pos, nor, col, idx, finish } = geo;
  const count = pos.length / 3,
    triangles = idx.length / 3;
  assert(
    count > 0 && Number.isInteger(count) && triangles > 0 && Number.isInteger(triangles),
    id + ' missing surface',
  );
  assert.equal(nor.length, pos.length, id + ' incomplete normals');
  assert.equal(col.length, pos.length, id + ' incomplete colour');
  if (finish) assert.equal(finish.length, count, id + ' incomplete finishes');
  const lo: V = [Infinity, Infinity, Infinity],
    hi: V = [-Infinity, -Infinity, -Infinity];
  const get = (arr: number[], i: number): V => [arr[3 * i], arr[3 * i + 1], arr[3 * i + 2]];
  for (let j = 0; j < count; j++) {
    const n = get(nor, j);
    assert(Math.abs(length(n) - 1) < 0.003, id + ' bad normal at ' + j + ': ' + n);
    for (let d = 0; d < 3; d++) {
      const x = pos[3 * j + d];
      assert(Number.isFinite(x), id + ' nonfinite position at ' + j);
      lo[d] = Math.min(lo[d], x);
      hi[d] = Math.max(hi[d], x);
      const c = col[3 * j + d];
      assert(c >= 0 && c <= 1, id + ' invalid colour at ' + j);
    }
    if (finish) assert(finish[j] === (finish[j] & 255), id + ' bad material ID');
  }
  let folded = 0;
  for (let j = 0; j < triangles; j++) {
    const i = j * 3;
    const a = get(pos, idx[i]),
      b = get(pos, idx[i + 1]),
      c = get(pos, idx[i + 2]);
    const n = cross(sub(b, a), sub(c, a));
    assert(
      length(n) > 1e-11,
      id + ' invalid or collapsed triangle ' + j + ' at ' + a + ' / ' + b + ' / ' + c,
    );
    if (opts.convex) assert(dot(n, a) > 0, id + ' inward triangle ' + j);
    if (
      dot(get(nor, idx[i]), n) < 0 &&
      dot(get(nor, idx[i + 1]), n) < 0 &&
      dot(get(nor, idx[i + 2]), n) < 0
    )
      folded++;
  }
  if (opts.strict) assert.equal(folded, 0, id + ' opposed normals');
  if (opts.maxTris) assert(triangles <= opts.maxTris, id + ' over budget at ' + triangles);
  if (opts.minY !== undefined)
    assert(Math.abs(lo[1] - opts.minY) < 0.001, id + ' not grounded ' + lo[1]);
  if (opts.size) {
    const [w, h, d] = opts.size;
    assert(
      Math.max(-lo[0], hi[0]) <= w / 2 + 0.001 &&
        Math.max(-lo[2], hi[2]) <= d / 2 + 0.001 &&
        hi[1] <= h + 0.001,
      id + ' violates bounds ' + lo + ' / ' + hi + ' vs ' + opts.size,
    );
  }
  const h = createHash('sha256');
  for (const arr of [pos, nor, col, idx, finish ?? []]) h.update(new Float64Array(arr));
  return { vertices: count, triangles, folded, bounds: [lo, hi], sha256: h.digest('hex') };
}
const shapes = {
  block: (f: Forge) => f.block(0, [0, 0, 0], [0.5, 0.65, 1.1], 0.08),
  lathe: (f: Forge) =>
    f.lathe(0, [0, 0, 0], 2, [
      [-0.6, 0.28],
      [0.56, 0.29],
    ]),
  tube: (f: Forge) =>
    f.tube(
      0,
      [
        [0, -1, 0],
        [0, 1, 0],
      ],
      0.85,
    ),
  loft: (f: Forge) =>
    f.loft(0, [
      [-1, 1, 0.83],
      [1, 1, 1],
    ]),
  oval: (f: Forge) => f.oval(0, [0, 0, 0], [0.4, 0.2, 0.7]),
};
for (const [key, shape] of Object.entries(shapes)) {
  const f = new Forge();
  shape(f);
  verify(key, f.g, { convex: true, strict: true });
}
const record = (id: string, path: string, role: string, technical: unknown) => {
  manifest.push({
    id,
    path,
    role,
    status: 'generated',
    source: {
      kind: 'procedural',
      url_or_tool: 'TypeScript and WebGL2',
      creator: 'Codex',
      license: 'Original project source, no external art',
      prompt_or_source_record: 'docs/realism-log.md',
    },
    technical,
    verification: { technical_checks_passed: true },
  });
};
const gate = getLevel(4).def.doors.find((d) => d.kind === 'boss')!;
const portalFrame = portal(gate);
assert.equal(portalFrame.span, 18);
for (let i = 0; i < portalFrame.count; i++) {
  const id = 'cargo/' + i;
  const kit = consignment(portalFrame, i);
  const row = verify(id, kit, {
    size: [portalFrame.slot, CEIL_H, portalFrame.depth],
    maxTris: 23800,
    strict: true,
  });
  assert(row.bounds[0][1] >= 0 && row.bounds[0][1] < 0.073);
  assert.deepEqual(row, verify(id, consignment(portalFrame, i)));
  // Backing spans each complete bay. The lintel is clear of the gallery
  // sightline and the occupied part of the gate has no walkable gap.
  assert.equal(row.bounds[0][0], -portalFrame.slot / 2);
  assert.equal(row.bounds[1][0], portalFrame.slot / 2);
  let prior = 0;
  for (let n = 0; n <= 90; n++) {
    const pose = dislodge(i, n / 90);
    assert(Object.values(pose).every(Number.isFinite));
    assert(pose.up <= prior && pose.back <= 0);
    prior = pose.up;
  }
  assert(prior <= -CEIL_H);
  record(id, 'client/src/realism/cargo.ts', 'boss gate', row);
}
for (const model of [extractor, girder]) {
  const test = (full: boolean) => {
    const g = model.build(full);
    const row = verify(model.key, g, { maxTris: 6800, strict: true });
    for (let i = 0; i < g.pos.length; i += 3) {
      const x = g.pos[i],
        y = g.pos[i + 1],
        z = g.pos[i + 2];
      assert(Math.hypot(x, y, z) <= model.radius);
      if (g.finish?.[i / 3] === M.fan) {
        // The vertex shader turns in local XZ around Y. Test the swept radius.
        assert(Math.hypot(x, z) < 0.325 && Math.abs(y) < 1.23);
      }
    }
    return row;
  };
  record(model.key, 'client/src/realism/portal.ts', 'tunnel', {
    near: test(true),
    far: test(false),
  });
}
record('gallopers', 'client/src/blueprints/gallopers.ts', 'ride', {
  columns: verify('columns', spindles(), { strict: true, maxTris: 6000 }),
  horses: [0, 1].map((i) => {
    const group = verify('gallopers ' + i, yoke(i), { strict: true, maxTris: 19800 });
    assert(group.bounds[0][1] + 1.539 - 0.174 > 0.415 && group.bounds[1][1] + 1.539 + 0.174 < 3.21);
    return group;
  }),
});
record('wheel', 'client/src/blueprints/promenade.ts', 'ride', {
  rim: verify('sky wheel', rim(8.5), { strict: true, maxTris: 19000 }),
  cabins: Array.from({ length: 12 }, (_, i) =>
    verify('gondola ' + i, gondola(i), { strict: true, maxTris: 4500 }),
  ),
});
for (const [id, build, maxTris] of [
  ['patient', patient, 52000],
  ['slab', slab, 7500],
] as const) {
  const geo = verify(id, build(), { strict: true, maxTris });
  if (id === 'patient') assert(Math.abs(geo.bounds[0][1]) < 0.001);
  assert.deepEqual(geo, verify(id, build()), 'non-deterministic ' + id);
  record(id, 'client/src/realism/' + id + '.ts', 'boss event', geo);
}
for (const kind of ['bus', 'truck'] as const) {
  const { len, wid, h } = VEHICLES[kind];
  const check = () => {
    const model = convoy(kind);
    const parts: Record<string, ReturnType<typeof verify>> = {};
    for (const key of ['body', 'hazard', 'brake'] as const)
      parts[key] = verify(kind + ' ' + key, model[key], {
        size: [wid, h, len],
        strict: true,
        maxTris: 11000,
      });
    parts.shade = verify(kind + ' contact', model.shade, { strict: true, maxTris: 2000 });
    if (kind === 'bus')
      parts.paddle = verify('stop arm', paddle(), { strict: true, maxTris: 1500 });
    assert.equal(model.pairs.length, 2);
    for (const { geo, y, z, r } of model.pairs) {
      const wheel = (parts['axle' + z] = verify(kind + ' wheel', geo, {
        minY: -y,
        strict: true,
        size: [wid, r, r * 2],
      }));
      assert(Math.abs(z) + r < len / 2);
      assert(Math.abs(wheel.bounds[1][1] - r) < 0.001);
    }
    return parts;
  };
  const model = check();
  assert.deepEqual(check(), model);
  record('convoy/' + kind, 'client/src/realism/convoy.ts', 'escort', model);
}
for (const style of ['saloon', 'hatch', 'taxi', 'patrol', 'staff', 'salvage'] as const) {
  const model = carModel(style);
  const opts = { size: [2, PROP_TOP.car!, 4] as V, minY: 0, strict: true };
  const near = verify(model.key, model.build(true), { ...opts, maxTris: 23000 });
  const far = verify(model.key, model.build(false), { ...opts, maxTris: 5000 });
  assert(far.triangles < near.triangles * 0.32);
  assert.deepEqual(near, verify(model.key, model.build(true), opts), 'non-deterministic output');
  record(model.key, 'client/src/realism/motor.ts', 'car', {
    anchor: 'ground centre',
    collision: opts.size,
    near,
    far,
  });
}
for (const style of [
  'medical',
  'panel',
  'delivery',
  'dreamwell',
  'security',
  'citybus',
  'freight',
  'relief',
] as const) {
  const type =
    style === 'citybus' ? 'bus' : style === 'freight' || style === 'relief' ? 'truck' : 'van';
  const lengths =
    type === 'bus'
      ? [8, 12, 14, 16, 18, 20, 24]
      : type === 'truck'
        ? [4, 6, 8, 10, 12, 14, 16]
        : [4, 6];
  for (const len of lengths) {
    const model = haulageModel(style, len);
    const opts = {
      size: [type === 'van' ? 2 : 4, PROP_TOP[type]!, len] as V,
      minY: 0,
      strict: true,
    };
    const near = verify(model.key, model.build(true), { ...opts, maxTris: 40500 });
    const far = verify(model.key, model.build(false), { ...opts, maxTris: 11000 });
    assert(far.triangles < near.triangles * 0.45, model.key + ' distance model too large');
    record(model.key, 'client/src/realism/haulage.ts', type, {
      anchor: 'ground centre',
      collision: opts.size,
      near,
      far,
    });
  }
}
// The actor shader strips the branches for venue surfaces, vehicle
// cabins, machined parts and other non-wearables. Reject any future
// costume that introduces an unreviewed material, including far meshes.
const wardrobe = new Set<number>([
  M.steel,
  M.alloy,
  M.trim,
  M.enamel,
  M.dye,
  M.ceramic,
  M.rubber,
  M.plastic,
  M.glass,
  M.lamp,
  M.lit,
  M.wood,
  M.rust,
  M.stone,
  M.skin,
  M.infected,
  M.wet,
  M.scar,
  M.cornea,
  M.clouded,
  M.eye,
  M.iris,
  M.tooth,
  M.cloth,
  M.canvas,
  M.hide,
  M.weave,
  M.linen,
  M.lock,
  M.hair,
  M.paper,
  M.tape,
]);
// Preserve the hand-off between the procedural fabric and the ink pass.
// The original single-threaded painter draws the fields, one sample per
// pixel and then the warp threads in one continuous random stream.
{
  const raw = linen();
  const cloth = structuredClone(raw, { transfer: [raw.data.buffer] });
  assert.equal(raw.data.byteLength, 0);
  assert.equal(cloth.data.length, 512 * 316 * 4);
  assert.equal(
    createHash('sha256').update(cloth.data).digest('hex'),
    '99c8fb821e86f02966be5bbc33f9be06fd6067d94403f3f2fafae786df28668b',
  );
  const next = seedStream(15192);
  for (let i = 0; i < 12 ** 2 + 29 ** 2 + 74 ** 2 + 512 * 316; i++) next();
  const resumed = seedStream(cloth.seed);
  for (let i = 0; i < 256; i++) assert.equal(resumed(), next());
}
// Check both the worker transfer and all live bag combinations. Compare
// the actual indexed corners against the original separate constructions.
{
  const original = infusions(),
    transfer = ivBuffers(original);
  const data = structuredClone(original, { transfer });
  assert(transfer.every((b) => b.byteLength === 0));
  for (let mask = 0; mask < 8; mask++) {
    const expected = bossParts(ZT.NURSE, packAux(0, mask)).map((p) => ({ ...p }));
    const live = data.ranges.filter((p) => !(p.bit & mask));
    assert.deepEqual(
      live.map(({ bit, x, y, z, r }) => ({ bit, x, y, z, r })),
      expected.map((p) => ({ bit: 1 << (p.part - BPART.BAG0), x: p.r, y: p.y, z: -p.f, r: p.rad })),
    );
    const actual = unbroken(data, mask);
    if (!live.length) {
      assert.equal(actual, undefined);
      continue;
    }
    const check = merge(expected.map((p) => infusion(p.r, p.y, -p.f, p.rad, p.part - BPART.BAG0)));
    assert.equal(actual?.length, check.idx.length);
    for (let i = 0; i < check.idx.length; i++) {
      const a: number = actual![i],
        b = check.idx[i];
      for (let k = 0; k < 3; k++) {
        assert.equal(data.pos[a * 3 + k], Math.fround(check.pos[b * 3 + k]));
        assert.equal(data.nor[a * 3 + k], Math.fround(check.nor[b * 3 + k]));
        assert.equal(data.col[a * 3 + k], check.col[b * 3 + k]);
      }
      assert.equal(data.finish?.[a], check.finish?.[b]);
    }
  }
  console.log('Nurse transfer, live weak points and eight IV masks match');
}
const looks = [
  ...Array.from({ length: 8 }, (_, i) => survivorLook(i)),
  ...Array.from({ length: 6 }, (_, i) => zombieLook(0, i)),
  ...SPECIAL_LOOKS.slice(1),
];
for (const [i, look] of looks.entries()) {
  if (look.zombie === 'pillow' || look.zombie === 'sheep') continue;
  const p = casting(look);
  const id = 'cast/' + (look.zombie ?? 'survivor') + '-' + i;
  const make = (near: boolean) => groom(new Skull(p, near).make()).geo();
  const near = verify(id, make(true), { maxTris: 47000 });
  const far = verify(id, make(false), { maxTris: 4400 });
  if (near.folded > near.triangles * 0.008)
    throw Error(id + ' excessive folded surfaces ' + near.folded);
  if (i === 1 || i === 8) assert.deepEqual(near, verify(id, make(true)));
  record(id, 'client/src/realism/portrait.ts', 'head', { anchor: 'occipital hinge', near, far });
}
const costumeKeys = new Map<string, string>();
for (const [i, look] of looks.entries()) {
  const boss = look.zombie;
  const id = 'actor/' + (look.zombie ?? 'survivor') + '-' + i;
  const build = (near: boolean) => {
    const recipe = () => (isBossKind(boss) ? signature(boss, look) : citizen(look, near));
    const trace: Topology | undefined = near && boss === 'walker' ? new WeakMap() : undefined;
    const segments = trace ? traceGrids(trace, recipe) : recipe();
    const { ids, skin } = encode(segments);
    // Reference the full merged geometry and original byte packing. A
    // transferred actor must be identical, including its middle index set.
    const merged = merge(segments.map(([g]) => g));
    const key = costumeKey(look, near);
    const owner = id + (near ? '/near' : '/far');
    assert.equal(costumeKeys.get(key) ?? owner, owner, 'Duplicate costume key ' + id);
    costumeKeys.set(key, owner);
    const data = costume(look, near);
    const transfers = buffers(data);
    const received = structuredClone(data, { transfer: transfers });
    assert(
      transfers.every((b) => !b.byteLength),
      id + ' copied payload',
    );
    const color = new Uint8Array(ids.length * 4);
    for (let v = 0; v < ids.length; v++) {
      for (let k = 0; k < 3; k++) color[v * 4 + k] = Math.round(merged.col[v * 3 + k] * 255);
      color[v * 4 + 3] = ids[v];
    }
    const element = ids.length > 65535 ? Uint32Array : Uint16Array;
    assert.deepEqual(
      received,
      {
        pos: new Float32Array(merged.pos),
        nor: new Float32Array(merged.nor),
        col: color,
        idx: new element(merged.idx),
        skin,
        middle: trace ? rankIndices(segments, trace, merged.idx, ids.length) : undefined,
      },
      id + ' transfer drift',
    );
    // A hidden vertex must never pull a visible triangle across the
    // viewport, including when a coarser index buffer is selected.
    for (const index of [received.idx, received.middle])
      if (index) {
        for (let j = 0; j < index.length; j += 3) {
          const mask: number = ids[index[j]] >> 5;
          assert.equal(ids[index[j + 1]] >> 5, mask);
          assert.equal(ids[index[j + 2]] >> 5, mask);
        }
      }
    let triangles = 0,
      vertices = 0,
      folded = 0;
    const hash = createHash('sha256');
    hash.update(ids).update(skin);
    for (const [g, j] of segments) {
      const info = verify(id + '/' + j, g);
      triangles += info.triangles;
      vertices += info.vertices;
      folded += info.folded;
      hash.update(info.sha256);
    }
    assert.equal(ids.length, vertices);
    for (let k = 0; k < ids.length; k++) {
      assert((ids[k] & 31) < BONES);
      assert(ids[k] >> 5 <= (boss === 'walker' ? 4 : 0));
      const c = skin[k * 4 + 3];
      const group = boss ? 'infected' : 'survivor';
      if (!finishesInUse[group].has(Math.floor(c / 32)))
        throw Error(id + ' ' + group + ' unsupported material ' + Math.floor(c / 32));
      if (!wardrobe.has(Math.floor(c / 32)))
        throw Error(id + ' unexpected actor finish ' + Math.floor(c / 32));
      assert(Math.floor(c) % 32 < BONES && c - Math.floor(c) <= 0.501);
      assert(Number.isFinite(skin[k * 4] + skin[k * 4 + 1] + skin[k * 4 + 2]));
    }
    assert(folded < triangles * 0.009, id + ' ' + folded + ' inverted faces of ' + triangles);
    return { triangles, vertices, folded, sha256: hash.digest('hex') };
  };
  const near = build(true);
  if (isBossKind(boss)) {
    assert(near.triangles < 155000, id + ' over budget');
    assert.deepEqual(near, build(true), id + ' changed on rebuild');
    record(id, 'client/src/realism/signatures.ts', 'signature costume', { anchor: 'floor', near });
    continue;
  }
  const far = build(false);
  assert(near.triangles < 135000 && far.triangles < 17000, id + ' over budget');
  assert(far.triangles < near.triangles * 0.21);
  record(id, 'client/src/realism/wardrobe.ts', 'skinned body', { anchor: 'sole', near, far });
}
for (const { id } of WEAPONS) {
  const design = (near: boolean) => {
    const { body, parts, front, sight, left } = inventoryArt(id, near);
    const housing = verify(id, body, { strict: true });
    const moving = parts.map(({ action, mesh, origin }) => ({
      action,
      origin,
      ...verify(id + '/' + action, mesh, { strict: true }),
    }));
    const triangles = moving.reduce((k, p) => k + p.triangles, housing.triangles);
    const vertices = moving.reduce((k, p) => k + p.vertices, housing.vertices);
    assert(triangles < (near ? 58000 : 17000), id + ' high polygon count ' + triangles);
    assert(Number.isFinite(sight + left + front[1]) && front[2] < 0, id + ' invalid effect anchor');
    assert(front[2] <= housing.bounds[0][2] + 0.06, id + ' effect anchor too far inside prop');
    return { triangles, vertices, housing, moving, front, sight, left };
  };
  const near = design(true),
    far = design(false);
  assert.deepEqual(near.front, far.front, id + ' changed effect anchor');
  assert.equal(near.left, far.left, id + ' changed palm anchor');
  assert.equal(near.sight, far.sight, id + ' changed alignment');
  assert.deepEqual(
    near.moving.map((p) => [p.action, p.origin]),
    far.moving.map((p) => [p.action, p.origin]),
  );
  assert.deepEqual(near, design(true), id + ' changed on rebuild');
  record('gear/' + id, 'client/src/realism/carry.ts', 'equipment', { anchor: 'grip', near, far });
}
for (let n = 0; n < 8; n++) {
  const p = casting(survivorLook(n));
  for (const side of [-1, 1]) {
    const id = 'arms/' + n + '/' + (side === 1 ? 'right' : 'left');
    const arm = forearm(p, side);
    for (const tag of new Set(arm.finish))
      assert(finishesInUse.firstPerson.has(tag), id + ' missing sleeve finish ' + tag);
    const sleeve = verify(id, arm, { maxTris: 24800 });
    const poses = ['slack', 'point', 'brace', 'palm', 'cradle', 'closed', 'open'] as const;
    const shapes = poses.map((grip) => {
      const g = hand({
        s: -side,
        near: true,
        macro: true,
        skin: p.skin,
        grip,
        glove: p.seed === 2 ? 0x414946 : 0x302b24,
      });
      const name = id + '/' + grip;
      for (const tag of new Set(g.finish))
        assert(finishesInUse.firstPerson.has(tag), name + ' missing hand finish ' + tag);
      // The hand shader unpacks normalized radial and axial coordinates
      // from vertex colour. No triangle may straddle the chart boundary.
      let charts = 0,
        last = 0;
      for (let i = 0; i < g.finish.length; i++) {
        if (g.finish[i] !== M.digit) continue;
        const a = g.col[3 * i] * 2 - 1,
          b = g.col[3 * i + 1] * 2 - 1,
          t = g.col[3 * i + 2];
        assert(Math.abs(Math.hypot(a, b) - 1) < 0.006, name + ' broken radial direction');
        if (g.finish[i - 1] !== M.digit) {
          charts++;
          assert.equal(t, 1, name + ' missing glove edge');
        } else assert(t <= last, name + ' reversed skin');
        if (g.finish[i + 1] !== M.digit) assert.equal(t, 0, name + ' missing tip');
        last = t;
      }
      assert.equal(charts, 5, name + ' finger charts');
      for (let i = 0; i < g.idx.length; i += 3) {
        const k =
          Number(g.finish[g.idx[i]] === M.digit) +
          Number(g.finish[g.idx[i + 1]] === M.digit) +
          Number(g.finish[g.idx[i + 2]] === M.digit);
        assert(k === 0 || k === 3, name + ' interpolated pigment into digit');
      }
      return verify(name, g, { maxTris: 18400 });
    });
    for (const m of [sleeve, ...shapes])
      assert(m.folded < m.triangles * 0.004, id + ' inverted faces ' + m.folded);
    record(id, 'client/src/realism/forearms.ts', 'first-person rig', {
      anchor: 'wrist',
      sleeve,
      poses,
      shapes,
    });
  }
}
record(
  'station',
  'client/src/realism/nest.ts',
  'sandbagged post',
  verify('station', shelter(), { maxTris: 52000 }),
);
for (const m of [
  ...supplyList.map(supplies),
  ...WEAPONS.filter((w) => w.slot !== 'mount').map((w) => supplies(w.id)),
  ...archiveList.map(archiveModel),
]) {
  const close = verify(m.key, m.build(true), { minY: 0, strict: true, maxTris: 12000 });
  const far =
    m.detail === Infinity
      ? undefined
      : verify(m.key, m.build(false), { minY: 0, strict: true, maxTris: 3200 });
  const file = m.key.startsWith('supply/') ? 'supplies' : 'archive';
  record(m.key, 'client/src/realism/' + file + '.ts', 'grounded supplies or lore', {
    anchor: 'floor',
    near: close,
    far,
  });
}
import { exhibit } from '../client/src/blueprints/collection';
import { surfaceModel } from '../client/src/blueprints/surfaces';
const keys = new Set<string>();
for (const { bp, skin } of exhibit) {
  const m = surfaceModel(bp, skin);
  assert(!keys.has(m.key), 'Duplicate Studio key ' + m.key);
  keys.add(m.key);
  const attachment = bp.id.startsWith('service-demount');
  const minY = attachment ? undefined : 0;
  const near = verify(m.key, m.build(true), { strict: true, maxTris: 64000, minY });
  const far = verify(m.key, m.build(false), { strict: true, maxTris: 8500, minY });
  assert(far.triangles <= near.triangles, 'Expensive LOD for ' + m.key);
  assert(near.sha256 === verify(m.key, m.build(true)).sha256, 'Non-deterministic form ' + m.key);
  const attrs = bp.parts.map(({ id, size }) => [id, size]);
  record(m.key, 'client/src/blueprints/collection.ts', 'instanced environment prop', {
    anchor: attachment ? 'worktop' : 'floor',
    near,
    far,
    attrs,
  });
}
import { coachParts } from '../client/src/blueprints/coachwork';
for (const m of coachParts) {
  const near = verify(m.key, m.build(true), { strict: true, maxTris: 16500 });
  const far = verify(m.key, m.build(false), { strict: true, maxTris: 4500 });
  assert(near.triangles >= far.triangles);
  for (const {
    bounds: [lo, hi],
  } of [near, far]) {
    for (let k = 0; k < 3; k++)
      assert(Math.max(Math.abs(lo[k]), Math.abs(hi[k])) <= m.radius, m.key);
    if (m.key === 'coach/tyre') assert(Math.abs(lo[1]) < 0.002, m.key + lo);
  }
  record(m.key, 'client/src/blueprints/coachwork.ts', 'boarding exterior', { near, far });
}
import { saloonParts } from '../client/src/blueprints/saloon';
for (const m of saloonParts) {
  const near = verify(m.key, m.build(true), { strict: true, maxTris: 15500 });
  const far = verify(m.key, m.build(false), { strict: true, maxTris: 3100 });
  for (const {
    bounds: [lo, hi],
  } of [near, far]) {
    for (let k = 0; k < 3; k++)
      assert(Math.max(Math.abs(lo[k]), Math.abs(hi[k])) < m.radius, m.key);
    if (m.key.startsWith('saloon/hang'))
      assert(lo[1] + (m.key.endsWith('1') ? 3.478 : 2.8) - 0.085 > 2.028, m.key);
  }
  record(m.key, 'client/src/blueprints/saloon.ts', 'boarding interior', { near, far });
}
import { underside } from '../client/src/blueprints/outpatients';
{
  const m = underside;
  const near = verify(m.key, m.build(true), { strict: true, maxTris: 2900 });
  const far = verify(m.key, m.build(false), { strict: true, maxTris: 490 });
  assert(Math.min(near.bounds[0][1], far.bounds[0][1]) > 2.31);
  record(m.key, 'client/src/blueprints/outpatients.ts', 'hospital desk light', { near, far });
}
import { trialRig, trialKinds } from '../client/src/blueprints/clinical';
for (const k of trialKinds) {
  const m = trialRig(k);
  const near = verify(m.key, m.build(true), { strict: true, maxTris: 7500 });
  const far = verify(m.key, m.build(false), { strict: true, maxTris: 1250 });
  for (const {
    bounds: [low, high],
  } of [near, far]) {
    assert(high[1] <= 4.2 && low[0] > -2 && high[0] < 2 && low[2] > -3 && high[2] < 3);
    if (k === 'vacant') assert(low[1] > 2.178);
  }
  record(m.key, 'client/src/blueprints/clinical.ts', 'overhead', { near, far });
}
import { lamps, luminaire } from '../client/src/realism/luminaires';
for (const k of lamps) {
  const m = luminaire(k);
  const near = verify(m.key, m.build(true), { strict: true, minY: 0, maxTris: 5000 });
  const far = verify(m.key, m.build(false), { strict: true, minY: 0, maxTris: 1200 });
  record(m.key, 'client/src/realism/luminaires.ts', 'luminaire', { near, far });
}
import { rack, spans, riser } from '../client/src/dressing/rack';
for (const k of spans)
  for (const accent of [false, true]) {
    const m = rack(k, accent);
    const near = verify(m.key, m.build(true), { strict: true, maxTris: 4200 });
    const far = verify(m.key, m.build(false), { strict: true, maxTris: 490 });
    for (const b of [near, far]) {
      const [lo, hi] = b.bounds;
      assert(lo[1] >= -1.6 && hi[1] < 0.003 && lo[0] >= -1.003 && hi[0] <= 1.003);
    }
    record(m.key, 'client/src/dressing/rack.ts', 'hanging service', { near, far });
  }
for (const duct of [true, false]) {
  const m = riser(duct);
  const near = verify(m.key, m.build(true), { strict: true, maxTris: 2500 });
  const far = verify(m.key, m.build(false), { strict: true, maxTris: 490 });
  record(m.key, 'client/src/dressing/rack.ts', 'service return', { near, far });
}
import { service, services } from '../client/src/dressing/utilities';
for (const k of services) {
  const m = service(k);
  const near = verify(m.key, m.build(true), { strict: true, maxTris: 16000 });
  const far = verify(m.key, m.build(false), { strict: true, maxTris: 2050 });
  assert(near.bounds[0][2] >= -0.0001, m.key + ' behind wall');
  record(m.key, 'client/src/dressing/utilities.ts', 'wall service', { near, far });
}
import {
  aperture,
  leaf,
  pivotArm,
  pivotStand,
  deck,
  closureTone,
} from '../client/src/realism/closures';
const closureFile = 'client/src/realism/closures.ts';
for (const kind of ['shutter', 'lift', 'barricade', 'fence'] as const) {
  const colour = closureTone(kind, 2);
  const samples = [
    [4, 2],
    [6, 4.17],
    [8, 3.38],
    [12, 4.2],
  ].map(([w, h]) => {
    const frame = verify(kind, aperture(kind, w, h, colour), {
      strict: true,
      maxTris: 4800,
      minY: 0,
    });
    const panel = verify(kind, leaf(kind, w, h, colour), { strict: true, maxTris: 22000, minY: 0 });
    assert(
      Math.max(frame.bounds[1][1], panel.bounds[1][1]) <= h + 0.0001,
      kind + ' protrudes into next floor',
    );
    return { w, h, frame, panel };
  });
  record('door/' + kind, closureFile, 'moving closure', { samples });
}
for (const [name, g] of [
  ['stand', pivotStand(1.05)],
  ['arm', pivotArm(8.65)],
  ['deck', deck(12, 8)],
  ['track', deck(8, 4, true)],
] as const) {
  record('door/' + name, closureFile, 'hinged assembly', {
    mesh: verify(name, g, { strict: true, maxTris: 18500 }),
  });
}
import { STYLES } from '../client/src/sidedoor-style';
import { sideFrame, sideSlab, jambWidth, slabHeight } from '../client/src/realism/threshold';
for (const st of Object.values(STYLES)) {
  const samples = [];
  for (const [w, top] of [
    [2, 2.2],
    [4, 3.52],
    [4, 4.17],
    [6, 4.2],
  ])
    for (const near of [true, false]) {
      const height = Math.min(slabHeight, top - 0.55);
      const budget = { strict: true, minY: 0, maxTris: near ? 7300 : 2600 };
      const frame = verify(st.key, sideFrame(st, w, top, height, top === 3.52, near), budget);
      const slab = verify(st.key, sideSlab(st, w * 0.5 - jambWidth, height, near), budget);
      assert(
        frame.bounds[1][1] <= top + 0.0001 && slab.bounds[1][1] <= height + 0.0001,
        st.key + ' exceeds opening',
      );
      assert(
        Math.max(-slab.bounds[0][2], slab.bounds[1][2]) < 0.099,
        st.key + ' intersects floor on landing',
      );
      samples.push({ w, top, near, frame, slab });
    }
  record('portal/' + st.key, 'client/src/realism/threshold.ts', 'breakaway closure', { samples });
}
const dir = 'docs/reviews/realism';
mkdirSync(dir, { recursive: true });
writeFileSync(
  dir + '/asset-manifest.json',
  JSON.stringify(
    { schema_version: 1, art_direction_brief: 'docs/realism-art.md', assets: manifest },
    null,
    2,
  ) + '\n',
);
console.log(
  'Verified ' +
    Object.keys(shapes).length +
    ' geometry generators and ' +
    manifest.length +
    ' models. Wrote ' +
    dir +
    '/asset-manifest.json',
);
