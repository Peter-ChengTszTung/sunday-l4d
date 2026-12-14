// Compile both renderers against the live gameplay vocabulary, including
// definitions absent from today's maps. Exercise the same factories and
// animation sampling paths the web clients use. No display required.
import { cueAnchor } from '../client/src/cue-anchor';
import assert from 'node:assert/strict';
import type { Entity, Mesh, RenderComponent } from 'playcanvas';
import {
  ANIM,
  ANIM_MED,
  MEDS,
  PLAYER,
  PSTATE,
  PSTATUS,
  SLEEP_ACT,
  STOREY,
  SURVIVORS,
  TILE,
  WEAPONS,
  ZSTATE,
  ZT,
  ZTYPES,
  animMed,
  weaponIndex,
} from '../shared/constants';
import { checkBossReactions } from './boss-reactions';
import { isBossCue } from '../client/src/view-events';
import { BFX, BACT, BOSS_IDS, BOSS_TYPE, bossIdOf, packAux, auxAct } from '../shared/bosses';
import { missionItem, missionModels, carriedItem } from '../client/src/mission-items';
import { chapterCount, getLevel } from '../shared/chapters';
import { TESTROOM_CH } from '../shared/testroom';
import { propUnits, type Pickup, type Prop } from '../shared/level';
import {
  WALKER_LOOKS,
  SPECIAL_LOOKS,
  survivorLook,
  zombieLook,
  type Pose,
  type ChibiLook,
} from '../client/src/cast';
import { nearestTorches } from '../client/src/torches';
import { ACT, actOf } from '../client/src/remote-state';
import {
  PartnerMotion,
  infectedPoses,
  sleepPoses,
  handPoses,
  zombiePose,
} from '../client/src/actor-motion';
import { meshContract } from './visual-contract';
import { trapContract } from './trap-contract';
import { declaredIds } from './declared-ids';

function exact(ids: string[], expected: string[], label: string) {
  assert.deepEqual([...ids].sort(), [...expected].sort(), label);
  assert.equal(new Set(ids).size, ids.length, 'duplicate ' + label);
}
const ids = (name: string) => declaredIds(name, 'shared/constants.ts');
const poses = declaredIds('Pose', 'client/src/cast.ts');
const equipment = WEAPONS.map((w) => w.id);
exact(equipment, ids('WeaponId'), 'equipment');
exact(
  WEAPONS.filter((w) => w.slot === 'mount').map((w) => w.id),
  ids('MountKind'),
  'mounted models',
);
exact(
  MEDS.map((m) => m.id),
  ids('MedId'),
  'medical models',
);
exact(BOSS_IDS, declaredIds('BossId', 'shared/bosses.ts'), 'bosses');
const cues = Object.values(BFX);
assert.equal(cues.length, new Set(cues).size, 'overlapping boss effect IDs');
assert(cues.every((c) => Number.isInteger(c) && c >= 0 && isBossCue(c)));
assert(!isBossCue(-1) && !isBossCue(Math.max(...cues) + 1));
checkBossReactions();
exact(Object.keys(BACT), BOSS_IDS, 'boss acts');
assert.equal(SPECIAL_LOOKS.length, ZTYPES.length);
assert.deepEqual(
  Object.values(ZT).sort((a, b) => a - b),
  ZTYPES.map((_, i) => i),
);
function checkLook(type: number, look: ChibiLook) {
  const id = ZTYPES[type].id,
    boss = bossIdOf(type);
  assert(look, id + ' missing cast entry');
  if (boss === 'pillow') assert.equal(id, 'pillow' + ['L', 'M', 'S'][look.size!], 'split size');
  assert.equal(look.zombie, boss ?? id, id + ' appearance');
  if (boss && boss !== 'pillow') assert.equal(type, BOSS_TYPE[boss], id);
}
for (const [i] of ZTYPES.entries()) checkLook(i, zombieLook(i, 0));
for (const [i, look] of WALKER_LOOKS.entries()) {
  assert.equal(zombieLook(ZT.WALKER, i), look);
  checkLook(ZT.WALKER, look);
}
assert.throws(() => checkLook(ZT.LEAPER, zombieLook(ZT.WALKER, 0)), /appearance/);

function mappings(states: Record<string, number>, table: Record<number, string>) {
  for (const [key, k] of Object.entries(states)) {
    assert(Object.hasOwn(table, k) && poses.includes(table[k]), 'unmapped pose ' + key);
  }
}
mappings(ZSTATE, infectedPoses);
mappings(SLEEP_ACT, sleepPoses);
mappings(ACT, handPoses);
assert.throws(
  () => mappings(ZSTATE, { ...infectedPoses, [ZSTATE.LEAP]: 'missing' }),
  /unmapped pose/,
);
for (const aux of Object.values(SLEEP_ACT))
  assert.equal(zombiePose({ type: ZT.WALKER, st: ZSTATE.IDLE, aux }), sleepPoses[aux]);
assert.equal(zombiePose({ type: ZT.WEEPER, st: ZSTATE.IDLE, aux: 0 }), 'sit');
const idle = {
  st: PSTATE.ALIVE as number,
  status: 0,
  swing: 0,
  shove: 0,
  gunW: weaponIndex('pistol'),
  anim: 0,
  speed: 0,
  act: 0,
  actT: 0,
  tilt: 0,
  aim: 0,
  mount: -1,
  toss: 0,
  kick: 0,
};
// The same three beams reach the shaders in either mode. Check a late
// nearer entry displacing a more distant one, and a fresh empty frame.
{
  const source = { ...idle, received: true, x: 0, y: 0, z: 0, ry: 0, anim: ANIM.TORCH };
  const lamps = nearestTorches(
    [
      { ...source, received: false },
      { ...source, anim: 0 },
      { ...source, st: PSTATE.DOWN },
      { ...source, status: PSTATUS.SWALLOWED },
      ...[8, 4, 5, 6].map((x) => ({ ...source, x })),
      { ...source, x: 2, ry: Math.PI / 2, anim: ANIM.TORCH | ANIM.CROUCH },
    ],
    source,
  );
  assert.deepEqual(
    lamps.map((t) => t.x),
    [2, 4, 5],
  );
  assert.equal(lamps[0].dx, -1);
  assert.equal(lamps[0].y, PLAYER.crouchEye - 0.1);
  assert.equal(lamps[2].y, PLAYER.eye - 0.1);
  assert.equal(nearestTorches([{ ...source, x: 50 }], source).length, 0);
}
function sample(want: Pose, fields: Partial<typeof idle>, pinned = false) {
  const m = { ...idle, ...fields, act: actOf(fields.anim ?? 0) };
  const action = new PartnerMotion().step(m, pinned, 1 / 60);
  assert.equal(action.pose, want, JSON.stringify(fields));
  return action;
}
sample('run', { speed: 2 });
sample('stagger', { swing: 1 }, true);
sample('rooted', { status: PSTATUS.ROOTED }, true);
sample('down', { status: PSTATUS.KNOCKED, anim: ANIM.REVIVE });
sample('scope', { anim: ANIM.SCOPE });
sample('carry', { status: PSTATUS.CARRY, anim: ANIM.SCOPE });
assert.equal(sample('ride', { status: PSTATUS.RIDE }).stride, 2);
assert(!sample('aim', { mount: 1 }).held);
assert(!sample('aim', { st: PSTATE.DEAD }).held);
sample('shove', { shove: 0.2 });
sample('lob', { anim: ANIM.LOB });
sample('toss', { toss: 0.16 });
for (const [gunW, w] of WEAPONS.entries()) {
  if (w.melee) sample(w.id === 'machete' ? 'slash' : 'swing', { gunW, swing: 1 });
  assert.equal(
    sample('down', { st: PSTATE.DOWN, gunW, anim: ANIM.RELOAD }).held,
    w.slot === 'sidearm',
  );
}
for (const [i] of MEDS.entries()) {
  const anim = ANIM.HEAL + ANIM_MED * i;
  assert.equal(animMed(anim), i);
  assert(!sample('heal', { anim }).held);
}
assert(!sample('revive', { anim: ANIM.REVIVE }).held);
const combined = sample('reload', { anim: ANIM.REVIVE | ANIM.RELOAD });
assert(combined.held && combined.helping && combined.concurrentReload);
const aid = new PartnerMotion(),
  helper = { ...idle, act: ACT.REVIVE, kick: 1 };
assert(aid.step(helper, false, 0.016).held);
helper.kick = 0;
assert(aid.step(helper, false, 0.08).held);
assert(!aid.step(helper, false, 0.18).held);

const items = declaredIds('ItemLook'),
  controls = declaredIds('ObjLook'),
  notes = declaredIds('NoteLook');
const variants = Object.values(missionModels).flatMap((group) => Object.values(group));
const loose = [...new Set(['ammo', 'armor', ...MEDS.map((m) => m.id), ...items, ...variants])];
function checkItem(q: Pickup, name: string) {
  if (q.look === 'part' || q.look === 'key') {
    assert(
      q.group && Object.hasOwn(missionModels[q.look], q.group),
      name + ' unreviewed mission variant ' + q.look + '/' + q.group,
    );
  }
  const model = missionItem(q);
  assert(q.look && items.includes(q.look) && loose.includes(model), name + ' missing ' + q.look);
}
assert.throws(
  () => checkItem({ look: 'part', group: 'new-machine' } as Pickup, 'fixture'),
  /unreviewed/,
);

function control(q: Pickup, props: Prop[], name: string) {
  assert(q.look && controls.includes(q.look), name + ' unknown control');
  const at = props.filter(
    (p) =>
      p.type === q.look &&
      (p.x + p.w / 2) * TILE === q.x &&
      (p.z + p.d / 2) * TILE === q.z &&
      (p.lv ?? 0) * STOREY === q.y,
  );
  assert.equal(at.length, 1, name + ' control anchor ' + q.id + ' ' + q.look);
}
let anchors = 0,
  drops = 0;
const maps = Array.from({ length: chapterCount() }, (_, i) => i).concat(TESTROOM_CH);
for (const ch of maps) {
  const d = getLevel(ch).def,
    props = d.props.flatMap(propUnits);
  for (const [i, q] of d.pickups.entries()) {
    const name = d.id + '/' + q.id;
    assert.equal(q.id, i, name);
    assert([q.x, q.y, q.z].every(Number.isFinite), name);
    if (q.kind === 'obj') {
      control(q, props, name);
      if (!anchors++)
        assert.throws(() => control({ ...q, x: q.x + 0.05 }, props, name), /control anchor/);
    } else {
      if (q.kind === 'item') checkItem(q, name);
      const key = q.kind === 'item' ? missionItem(q) : q.kind;
      assert(key && [...equipment, ...loose].includes(key), name + ' missing ' + key);
      drops++;
    }
  }
  for (const n of d.notes) assert(!n.look || notes.includes(n.look), d.id + ' note ' + n.id);
  for (const s of d.steps) {
    if (s.cue || s.kind === 'ride') {
      const match = cueAnchor(d, s);
      assert(match, d.id + ' missing host for ' + s.cue);
      assert(
        s.target !== undefined && d.pickups[s.target]?.kind === 'obj',
        d.id + ' cue has no control',
      );
      assert(s.hold && s.hold > 0, d.id + ' missing hold duration');
      assert.equal(
        s.kind,
        match.cue === 'ferris' ? 'ride' : 'use',
        d.id + ' cue for unrelated objective',
      );
      if (match.cue === 'float' && 'x0' in match.host)
        assert(s.opens.includes(match.host.id), d.id + ' float not opened by cue');
      if (match.cue === 'ferris')
        assert(match.ride.r > 0 && match.ride.hubY > match.ride.r, d.id + ' invalid wheel track');
    }
    if (s.kind === 'carry' || s.gates?.some((g) => g.carry !== undefined)) {
      const cargo = d.pickups.filter((q) => q.kind === 'item' && q.group === s.group);
      assert(cargo.length > 0, d.id + ' has no load for ' + s.group);
      for (const q of cargo)
        assert.equal(
          carriedItem(q),
          missionItem(q),
          d.id + ' carry differs from pickup ' + s.group,
        );
    }
    for (const id of s.pair ?? [])
      assert.equal(d.pickups[id]?.kind, 'obj', d.id + ' unbound control');
    if (s.kind === 'use')
      assert(s.target !== undefined && d.pickups[s.target]?.kind === 'obj', d.id + ' use control');
    for (const id of [...s.opens, ...(s.closes ?? []), ...(s.bossOpens ?? [])])
      assert.equal(d.doors[id]?.id, id, d.id + ' unbound door');
  }
}
console.log({ maps: maps.length, anchors, drops, poses: poses.length });

await import('./headless');
const { handoffContract } = await import('./handoff-contract');
handoffContract();
const C = await import('../client/src/classic/chibi');
const R = await import('../client/src/chibi');
const classicKit = await import('../client/src/classic/viewmodel');
const realKit = await import('../client/src/realism/gear');
const { inventoryArt } = await import('../client/src/realism/carry');
const { supplies, supplyList } = await import('../client/src/realism/supplies');
const { archiveModel, archiveList } = await import('../client/src/realism/archive');
const classicPickups = await import('../client/src/classic/pickups');
const realPickups = await import('../client/src/pickups');
const { maskNoteGeo } = await import('../client/src/classic/proplooks');
const { Vec3, Entity: Node3D } = await import('playcanvas');
const { finishesInUse } = await import('../client/src/realism/finish-use');
const { toonVM } = await import('../client/src/gfx');
function localMaterials(m: Mesh, name: string) {
  const data = new Uint8Array(m.vertexBuffer.numVertices * 4);
  assert.equal(m.getColors(data), m.vertexBuffer.numVertices);
  for (let i = 3; i < data.length; i += 4)
    if (!finishesInUse.firstPerson.has(data[i]))
      throw Error(name + ' unsupported first-person finish ' + data[i]);
}

let draws = 0,
  samples = 0,
  models = 0;
function mesh(m: Mesh | null, name: string): asserts m is Mesh {
  assert(m && m.vertexBuffer && m.vertexBuffer.numVertices > 0, name + ' missing mesh');
  assert(m.primitive[0]?.count >= 3, name + ' empty primitive');
  for (const v of [m.aabb.center, m.aabb.halfExtents])
    assert([v.x, v.y, v.z].every(Number.isFinite), name + ' invalid bounds');
  assert(m.aabb.halfExtents.length() > 0, name + ' collapsed mesh');
}
function model(root: Entity, name: string) {
  const render = root.findComponents('render') as RenderComponent[];
  const instances = render.flatMap((r) => r.meshInstances);
  assert(instances.length, name + ' missing draws');
  for (const { mesh: m, material, node } of instances) {
    mesh(m, name);
    if (material === toonVM) localMaterials(m, name);
    assert(material && Number.isFinite(material.id), name + ' invalid material');
    const matrix = node.getWorldTransform().data;
    assert(matrix.every(Number.isFinite), name + ' invalid transform');
    draws++;
  }
  models++;
}

await trapContract(maps, model);

// Malformed procedural outputs must fail even if a fallback exists for
// the player. Keep these corruptions local to copies of the fixtures.
const valid = realPickups.pickupGeo('medkit');
assert.throws(() => mesh(null, 'fixture'), /missing mesh/);
assert.throws(
  () => meshContract({ ...valid, idx: [0, 1, valid.pos.length] }, 'fixture', true),
  /invalid triangle index/,
);
assert.throws(
  () => meshContract({ ...valid, finish: undefined }, 'fixture', true),
  /missing material/,
);
assert.throws(
  () => meshContract({ ...valid, finish: valid.finish!.map(() => -1) }, 'fixture', true),
  /unsupported material/,
);
for (const p of [classicPickups, realPickups])
  for (const bad of ['not-an-item', 'constructor']) {
    assert(!p.hasPickupModel(bad));
    assert.throws(() => p.pickupGeo(bad), /supply model/);
  }
{
  const { Care } = await import('../client/src/realism/care');
  const { cargoMesh } = await import('../client/src/realism/portage');
  const root = new Node3D();
  const aid = new Care(root, true);
  for (const med of MEDS) aid.channel(med.id, 0.5);
  aid.channel('revive', 0.6);
  model(root, 'first person aid');
  root.destroy();
  for (const load of ['drum', 'coupling'] as const) localMaterials(cargoMesh(load), load);
}
for (const [gunW, { id }] of WEAPONS.entries()) {
  assert.equal(weaponIndex(id), gunW);
  const c = classicKit.buildGun(id),
    r = realKit.buildGun(id),
    mate = realKit.handledGun(id);
  for (const [label, item] of [
    ['Classic first person', c],
    ['Realism first person', r],
    ['Realism partner', mate],
  ] as const) {
    assert(
      item.muzzle.every(Number.isFinite) && Number.isFinite(item.sightY),
      id + ' bad attachment',
    );
    model(item.ent, label + '/' + id);
    item.ent.destroy();
  }
  for (const [kind, make] of [
    ['Classic', classicKit.worldGun],
    ['Realism', realKit.worldGun],
  ] as const) {
    const prop = make(id);
    model(prop, kind + '/world/' + id);
    prop.destroy();
  }
  for (const near of [true, false]) {
    const art = inventoryArt(id, near);
    meshContract(art.body, id, true);
    for (const part of art.parts) {
      assert(part.origin.every(Number.isFinite), id + ' moving attachment');
      meshContract(part.mesh, id + '/' + part.action, true);
    }
    meshContract(supplies(id).build(near), 'package/' + id, true);
  }
}
assert.throws(() => classicKit.buildGun('missing' as never), /No Classic model/);
assert.throws(() => inventoryArt('missing' as never, true));
exact([...supplyList], loose, 'supply catalogue');
assert.throws(() => supplies('missing').build(true), /No supply model/);
for (const key of ['coupling', 'tankerValve', 'staffToken']) {
  for (const p of [classicPickups, realPickups]) {
    assert.notDeepEqual(
      p.pickupGeo(key).pos,
      p.pickupGeo(key === 'staffToken' ? 'key' : 'part').pos,
      key + ' reuses generic geometry',
    );
  }
}
for (const id of loose) {
  for (const p of [classicPickups, realPickups]) {
    assert(p.hasPickupModel(id), 'missing supply ' + id);
    meshContract(p.pickupGeo(id), 'pickup/' + id, p === realPickups);
  }
}
for (const key of supplyList)
  for (const near of [true, false]) meshContract(supplies(key).build(near), key, true);
exact(archiveList, [...notes, 'paper', 'chalkboard'], 'note catalogue');
for (const key of archiveList) {
  if (key !== 'paper') {
    const g = key === 'mask' ? maskNoteGeo() : classicPickups.noteGeo(key);
    assert(g, 'Classic note ' + key);
    meshContract(g, key);
  }
  for (const near of [true, false]) meshContract(archiveModel(key).build(near), key, true);
}

const living: Pose[] = [
  'aim',
  'run',
  'stagger',
  'down',
  'swing',
  'slash',
  'chop',
  'lob',
  'toss',
  'shove',
  'scope',
  'rooted',
  'ride',
  'carry',
  ...Object.values(handPoses),
];
const undead: Pose[] = [...Object.values(infectedPoses), ...Object.values(sleepPoses), 'sit'];
exact([...new Set([...living, ...undead])], poses, 'sampled poses');
function actor(kind: 'Classic' | 'Realism', look: ChibiLook, name: string, type?: number) {
  const isZombie = type !== undefined;
  const c = kind === 'Classic' ? new C.Chibi(look, isZombie) : new R.Chibi(look, isZombie);
  const boss = isZombie ? bossIdOf(type) : null;
  mesh(c.mesh, name);
  if (!isZombie) model(c.group, name);
  if (isZombie && !boss) mesh(c.far, name + ' far');
  if (c instanceof R.Chibi && type === ZT.WALKER) mesh(c.middle, name + ' middle');
  c.phase = 0.416;
  const exercise = (pose: Pose, aux = 0) => {
    for (const t of [0, 0.183, 0.47]) {
      c.animate(pose, t, 1 / 30, aux);
      assert(c.parts.length && c.parts.every(Number.isFinite), name + ' invalid palette ' + pose);
      assert(
        c.root.getLocalTransform().data.every(Number.isFinite),
        name + ' invalid transform ' + pose,
      );
      assert(
        c.parts.some((x) => x !== 0),
        name + ' no joint matrices ' + pose,
      );
      samples++;
    }
  };
  exercise('idle');
  const start = c.parts.slice();
  for (const pose of new Set(isZombie ? undead : living)) exercise(pose);
  if (boss)
    for (const act of Object.values(BACT[boss])) {
      const wire = packAux(act, 0);
      assert.equal(auxAct(wire), act);
      exercise('idle', wire);
    }
  assert(
    c.parts.some((v, i) => v !== start[i]),
    name + ' frozen rig',
  );
  if (!isZombie && c instanceof C.Chibi) {
    for (let k = 0; k < 24; k++) c.animate('carry', k / 30, 1 / 30, 0);
    const pin = c.couplingGrip(new Vec3());
    assert(
      pin.x <= -0.48 && pin.x > -0.56 && pin.y > 0.82 && Math.abs(pin.z) < 0.16,
      name + ' missing coupling grip ' + pin,
    );
    c.braced = true;
    exercise('down');
    const grip = c.rightGrip(new Vec3());
    assert(grip.x > 0.37 && Number.isFinite(grip.y + grip.z), name + ' missing prone grip');
  }
  c.dispose();
}
for (const kind of ['Classic', 'Realism'] as const) {
  for (const i of SURVIVORS.keys()) actor(kind, survivorLook(i), kind + '/survivor/' + i);
  for (const i of WALKER_LOOKS.keys())
    actor(kind, zombieLook(ZT.WALKER, i), kind + '/walker/' + i, ZT.WALKER);
  for (const [i, z] of ZTYPES.entries())
    if (i !== ZT.WALKER) actor(kind, zombieLook(i, 0), kind + '/' + z.id, i);
}
console.log({
  models,
  draws,
  samples,
  infected: ZTYPES.length,
  bosses: BOSS_IDS.length,
  survivors: SURVIVORS.length,
  equipment: equipment.length,
});
