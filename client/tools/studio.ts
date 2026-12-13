import { contact, fatigue } from '../src/realism/stains';
// In-engine inspection and screenshot stage. Mount the very same generators,
// shaders, geometry and rigs as the game. The browser drives all rendering.
import * as pc from 'playcanvas';
import {
  app,
  device,
  meshEntity,
  setAtmosphere,
  setFog,
  setTime,
  setTorch,
  toonMat,
  sceneryMat,
  foliageMat,
  oceanMat,
  INST_FORMAT,
  INST_FLOATS,
} from '../src/gfx';
import { box, make, toMesh, trs, type Geo } from '../src/geo';
import { installLens } from '../src/realism/lens';
import { carModel, haulageModel } from '../src/realism/vehicles';
import { surfaceModel } from '../src/blueprints/surfaces';
import { services, service } from '../src/dressing/utilities';
import { luminaire, lamps } from '../src/realism/luminaires';
import { exhibit } from '../src/blueprints/collection';
import type { Model } from '../src/realism/stock';
import type { V } from '../src/realism/forge';
import { Chibi, type Pose } from '../src/chibi';
import { bagModels } from '../src/bossmodels';
import { slab } from '../src/realism/slab';
import { patient } from '../src/realism/patient';
import { infusion } from '../src/realism/signatures';
import { inventoryArt } from '../src/realism/carry';
import { archiveList, archiveModel } from '../src/realism/archive';
import { supplies, supplyList, extent } from '../src/realism/supplies';
import { shelter, PIVOT_Y } from '../src/realism/nest';
import { ViewModel } from '../src/viewmodel';
import { GUN_Z, partnerAction } from '../src/realism/handling';
import { handledGun, articulate, pulse } from '../src/realism/gear';
import { Care } from '../src/realism/care';
import { MEDS, WEAPONS } from '../../shared/constants';
import { survivorLook, zombieLook, SPECIAL_LOOKS, type ChibiLook } from '../src/realism/cast';
import { casting } from '../src/realism/profile';
import { groom } from '../src/realism/groom';
import { Skull } from '../src/realism/portrait';
import { t } from '../src/i18n';

const query = new URLSearchParams(location.search);
const canvas = document.getElementById('game') as HTMLCanvasElement;
const controls = document.getElementById('controls')!;
controls.hidden = query.has('capture');
const select = document.getElementById('model') as HTMLSelectElement;
const info = document.getElementById('info')!;
const camera = new pc.Entity('camera');
camera.addComponent('camera', {
  nearClip: 0.018,
  farClip: 130,
  fov: 32,
  clearColor: new pc.Color(0.092, 0.107, 0.123),
});
app.root.addChild(camera);

const sample = new pc.Entity('sample');
app.root.addChild(sample);
const ground = meshEntity(
  toMesh(device, make(box(), 0x585650, trs(0, -0.06, 0, 0, 0, 0, 130, 0.12, 130))),
  toonMat,
);
app.root.addChild(ground);
const defaults = {
  yaw: 0.83,
  pitch: 0.205,
  dist: 6.25,
  x: 0,
  y: 0.81,
  z: 0,
  fov: 31,
  spin: false,
  day: 0,
  near: true,
  time: 0,
};
const view = { ...defaults };
installLens(app, camera, false, () => view.dist);
const models = new Map<string, () => void>();
const cleanup: (() => void)[] = [];
const id = (q: string) => q.replace(/\//g, '-');
let sampleAction: ((progress: number) => void) | undefined;
let updateFrame = (time: number, _dt: number) => {};
let used = 0;
let nTris = 0;
// Solve the four edge inequalities of the perspective frustum against
// the actual vertices. In view space, a point fits horizontally when
// dist >= z + abs(x - centreX) / tanX. The two extreme inequalities
// determine both the minimum orbit distance and its optimal centre.
let fit: { geo: Geo; lift: number } | undefined;
function frameModel(geo: Geo, lift: number) {
  const { sin, cos, tan, max } = Math;
  const { yaw, pitch, fov } = view;
  const a = sin(yaw),
    b = cos(yaw),
    c = sin(pitch),
    d = cos(pitch);
  const ty = 0.886 * tan((fov * Math.PI) / 360),
    tx = (ty * device.width) / device.height;
  let xp = -Infinity,
    xn = -Infinity,
    yp = -Infinity,
    yn = -Infinity;
  const v = geo.pos;
  for (let i = 0; i < v.length; i += 3) {
    const u = v[i] * a + v[i + 2] * b;
    const y = v[i + 1] + lift;
    const dx = (b * v[i] - a * v[i + 2]) / tx,
      dy = (d * y - c * u) / ty,
      z = d * u + c * y;
    xp = max(xp, z + dx);
    xn = max(xn, z - dx);
    yp = max(yp, z + dy);
    yn = max(yn, z - dy);
  }
  const x = 0.5 * tx * (xp - xn),
    y = 0.5 * ty * (yp - yn);
  view.x = b * x - a * c * y;
  view.y = d * y;
  view.z = -a * x - b * c * y;
  view.dist = max(0.1, 0.5 * (xp + xn), 0.5 * (yp + yn));
}
function model(m: Model, colour = 0xffffff, pose: Partial<typeof defaults> = {}, lift = 0) {
  models.set(id(m.key), () => {
    const geo = m.build(view.near);
    addModel(geo, colour, new pc.Mat4().setTranslate(0, lift, 0), m.foliage, !!m.current);
    Object.assign(view, pose);
    fit = { geo, lift };
  });
}

function addModel(
  geo: Geo,
  colour: number,
  frame = new pc.Mat4(),
  foliage = false,
  current = false,
) {
  const mesh = toMesh(device, geo, false);
  const group = meshEntity(mesh, foliage ? foliageMat : current ? oceanMat : sceneryMat);
  const row = new Float32Array(INST_FLOATS);
  row.set(frame.data);
  row[16] = ((colour >> 16) & 255) / 255;
  row[17] = ((colour >> 8) & 255) / 255;
  row[18] = (colour & 255) / 255;
  row[19] = 1;
  const vb = new pc.VertexBuffer(device, INST_FORMAT, 1, { data: row });
  const mi = group.render!.meshInstances[0];
  mi.setInstancing(vb);
  sample.addChild(group);
  used += geo.pos.length / 3;
  nTris += geo.idx.length / 3;
  cleanup.push(() => {
    mi.setInstancing(null);
    vb.destroy();
  });
}
for (const k of services) {
  const dist = {
    duct: 2.86,
    outlet: 2.86,
    supply: 2.46,
    steam: 2.46,
    meter: 3.7,
    clock: 1.25,
    reel: 2.1,
    exhaust: 2.18,
    shirt: 2.78,
    towels: 2.78,
  }[k];
  const y = {
    duct: 0.34,
    outlet: 0.34,
    supply: 0.24,
    steam: 0.127,
    meter: 1,
    clock: 0.314,
    reel: 0.572,
    exhaust: 0.53,
    shirt: 0.761,
    towels: 0.761,
  }[k];
  const lift = k === 'steam' ? 0.407 : k === 'meter' ? 0.215 : 0.066;
  model(service(k), 0x858c86, { dist: dist * 1.25, y: y + lift, yaw: 0.313, pitch: 0.076 }, lift);
}
for (const k of lamps) {
  const outdoor = k === 'arc' || k === 'quay',
    wall = k === 'watch' || k === 'exit' || k === 'bulkhead',
    ring = k === 'dome' || k === 'shade';
  model(luminaire(k), outdoor ? 0x486057 : ring || wall ? 0x71817a : 0x9e9f92, {
    dist: outdoor ? 9.52 : ring ? 2.96 : wall ? 1.23 : 2.68,
    y: outdoor ? 2.1 : ring ? 0.552 : wall ? 0.156 : 0.311,
    yaw: outdoor ? 0.864 : 0.426,
    pitch: outdoor ? 0.014 : wall ? 0.09 : 0.182,
  });
}
for (const { bp, colour, pose, skin } of exhibit) model(surfaceModel(bp, skin), colour, pose);
model(carModel('saloon'), 0x6c7d81);
model(carModel('hatch'), 0x994b3b);
model(carModel('taxi'), 0xe2a537);
model(carModel('salvage'), 0x685a48);
model(carModel('patrol'), 0x283340);
model(carModel('staff'), 0xbab9b3);

model(haulageModel('panel', 4), 0x6b7b82);
model(haulageModel('delivery', 6), 0xc59c43, { dist: 8.42 });
model(haulageModel('medical', 6), 0xcac9c4, { dist: 8.42 });
model(haulageModel('security', 6), 0x293746, { dist: 8.42 });
model(haulageModel('dreamwell', 6), 0xc7beb8, { dist: 8.42 });
model(haulageModel('freight', 10), 0x848d8a, { dist: 13.28, y: 1.5 });
model(haulageModel('relief', 10), 0x5a6744, { dist: 13.28, y: 1.5 });
model(haulageModel('citybus', 12), 0x647878, { dist: 14.9, y: 1.53 });

for (let n = 0; n < 14; n++) {
  const look = n < 8 ? survivorLook(n) : zombieLook(0, n - 8);
  models.set('face-' + n, () => {
    const skull = new Skull(casting(look), view.near).make();
    addModel(groom(skull).geo(), 0xffffff, trs(0, 1, 0, 0, Math.PI, 0));
    Object.assign(view, { pitch: 0.031, yaw: 0.211, dist: 0.573, y: 1.061, z: 0.014 });
  });
}
let actor: Chibi | null = null;
function figure(key: string, look: ChibiLook) {
  models.set(key, () => {
    const item = new Chibi(look, false, !view.near);
    if (query.has('middle') && item.middle) {
      item.root.render!.meshInstances[0].mesh = item.middle;
    }
    actor = item;
    if (look.zombie === 'walker' && query.has('identity'))
      item.manner(Number(query.get('identity')));
    item.phase = 0.711;
    used = item.mesh.vertexBuffer.numVertices;
    nTris = item.root.render!.meshInstances[0].mesh!.primitive[0].count / 3;
    sample.addChild(item.group);
    item.group.setLocalEulerAngles(0, 180, 0);
    const pose = (query.get('action') || 'idle') as Pose;
    const wi = query.get('weapon');
    const weapon = WEAPONS.find((w) => w.id === wi);
    if (weapon && !look.zombie && item.motion) {
      const pivot = new pc.Entity('gun-pivot'),
        carried = handledGun(weapon.id),
        gun = carried.ent;
      item.root.addChild(pivot);
      pivot.addChild(gun);
      gun.setLocalPosition(0, 0, GUN_Z);
      const rig = item.motion;
      rig.held = gun;
      rig.mount = pivot;
      rig.gear = carried;
      rig.vertical = !!(weapon.melee || weapon.thrown);
      rig.thrown = !!weapon.thrown;
      rig.reload = Number(query.get('reload') ?? 0);
      if (weapon.melee || weapon.thrown) gun.setLocalEulerAngles(weapon.thrown ? 80 : 61, 0, 0);
      if (query.has('fire')) pulse(carried);
      if (pose === 'reload') {
        let phase = rig.reload;
        partnerAction(gun, carried.id, phase, carried.support <= 0);
        sampleAction = (progress) => {
          const frames = Math.max(1, Math.round((progress - phase) * 60 * weapon.reload));
          for (let j = 1; j <= frames; j++) {
            const u = (rig.reload = phase + ((progress - phase) * j) / frames);
            partnerAction(gun, carried.id, u, carried.support <= 0);
            articulate(carried, 1 / 60, u);
            tick(1 / 60);
          }
          phase = progress;
        };
      }
      articulate(carried, 1 / 60, rig.reload);
      item.aimPitch = Number(query.get('aim') ?? 0);
      pivot.setLocalEulerAngles((180 / Math.PI) * item.aimPitch, 0, 0);
    }
    if (query.has('injury')) {
      item.condition = look.zombie
        ? contact(contact(0, 0.072, 1, false), -0.441, 1, true, look.shirt)
        : fatigue(Number(query.get('hp') ?? 22), false, item.motion?.person.seed);
    }
    if (item.motion) {
      item.motion.expression.speech = Number(query.get('speaking') ?? 0);
      item.motion.expression.wounded = Number(query.get('hurt') ?? 0);
    }
    const crouch = query.has('crouch');
    const speed = Number(
      query.get('speed') ?? (pose === 'run' ? 4.23 : pose === 'shuffle' ? 0.815 : 0),
    );
    const aux = Number(query.get('aux') ?? 0);
    const travel = Number(query.get('travel') ?? 0);
    if (look.zombie === 'nurse') {
      for (const [i, b] of bagModels().entries()) {
        if ((aux >> 4) & (1 << i)) continue;
        const mesh = toMesh(device, infusion(b.x, b.y, b.z, b.r, i));
        const ent = meshEntity(mesh, toonMat);
        item.group.addChild(ent);
        cleanup.push(() => {
          ent.destroy();
          mesh.destroy();
        });
      }
    }
    const advance = (time: number, dt: number) => {
      if (dt <= 0) return;
      item.motion?.update(
        crouch,
        Math.sin(travel) * speed * dt,
        -Math.cos(travel) * speed * dt,
        0,
        dt,
      );
      item.animate(pose, time, dt, aux);
    };
    const settled = query.has('windup')
      ? Math.max(0, Math.min(300, Number(query.get('windup'))))
      : 68;
    for (let i = settled - 1; i >= 0; i--) advance(view.time - i / 60, 1 / 60);
    updateFrame = advance;
    cleanup.push(() => {
      actor = null;
      item.dispose();
    });
    Object.assign(view, {
      yaw: 0.377,
      pitch: 0.041,
      y: crouch ? 0.56 : 0.739,
      dist: 3.14,
      z: 0.026,
    });
    // Allow room for reaching hands and carried props. The sleeping
    // attacker's bed extends sideways, especially on a square plate.
    switch (look.zombie) {
      case 'snorer':
        Object.assign(view, {
          dist: Math.max(4.44, (5.24 * device.height) / device.width),
          y: 0.45,
          pitch: 0.261,
          yaw: 0.53,
        });
        break;
      case 'bell':
        view.dist = 3.48;
        break;
      case 'pillow':
        view.dist = 3.8;
        break;
      case 'nurse':
        Object.assign(view, { dist: 3.83, y: 0.67, yaw: 0.574, pitch: 0.083 });
        break;
      case 'piggyback':
        Object.assign(view, { dist: 3.51, y: 0.827 });
        break;
    }
  });
}
for (let n = 0; n < 8; n++) figure('squad-' + n, survivorLook(n));
for (let n = 0; n < 6; n++) figure('walker-' + n, zombieLook(0, n));
for (let n = 1; n < SPECIAL_LOOKS.length; n++) figure('infected-' + n, SPECIAL_LOOKS[n]);

models.set('ward-slab', () => {
  addModel(slab(), 0xffffff, trs(0, 0.304, 0));
  Object.assign(view, { dist: 1.39, y: 0.296, yaw: 0.713, pitch: 0.523 });
});
models.set('ward-patient', () => {
  addModel(patient(), 0xffffff);
  Object.assign(view, { dist: 1.92, y: 0.14, z: 0.067, yaw: 1.975, pitch: 0.627 });
});
for (const key of archiveList) {
  models.set('archive-' + key, () => {
    const g = archiveModel(key).build(view.near);
    const { lo, hi } = extent(g);
    addModel(g, 0xffffff);
    Object.assign(view, {
      dist: Math.max(hi[1] * 2.441, (hi[0] - lo[0]) * 1.75, 1.097),
      y: hi[1] * 0.49,
      yaw: 0.373,
      pitch: hi[1] > 0.7 ? 0.146 : 0.648,
    });
  });
}
for (const tag of [...supplyList, ...WEAPONS.filter((w) => w.slot !== 'mount').map((w) => w.id)]) {
  models.set('supply-' + tag, () => {
    const g = supplies(tag).build(view.near);
    const { lo, hi } = extent(g);
    addModel(g, 0xffffff);
    Object.assign(view, {
      dist: Math.max(hi[1] * 2.59, (hi[0] - lo[0]) * 1.68, 0.933),
      y: hi[1] * 0.49,
      yaw: 0.487,
      pitch: 0.494,
    });
  });
}
for (const med of [...MEDS.map((m) => m.id), 'revive'] as const) {
  models.set('use-' + med, () => {
    const vm = new ViewModel(['pistol']);
    vm.setLook(Number(query.get('look') ?? 0), Number(query.get('hp') ?? 100));
    const other = new Chibi(survivorLook(3));
    sample.addChild(other.group);
    other.group.setLocalEulerAngles(0, 180, 0);
    const care = new Care(other.root);
    const step = (time: number, dt: number) => {
      const k = query.has('progress') ? Number(query.get('progress')) : time % 1;
      vm.setCare(med, k);
      vm.update(dt, 0, 0, 0);
      care.channel(med, k);
      if (dt > 0) {
        const rig = other.motion!;
        rig.help = care;
        rig.update(false, 0, 0, 0, dt);
        other.animate(med === 'revive' ? 'revive' : 'heal', time, dt);
      }
    };
    for (let i = 0; i < 35; i++) step(view.time, 1 / 60);
    updateFrame = step;
    Object.assign(view, { dist: 2.18, y: 1.041, pitch: 0.226, yaw: 1.17, z: 0.149, fov: 46 });
    cleanup.push(() => {
      vm.dispose();
      other.dispose();
    });
  });
}
for (const w of WEAPONS) {
  if (w.slot === 'mount')
    models.set('post-' + w.id, () => {
      const mesh = toMesh(device, shelter(), false);
      sample.addChild(meshEntity(mesh, toonMat));
      const g = handledGun(w.id);
      const tilt = new pc.Entity('pivot');
      sample.addChild(tilt);
      tilt.setLocalPosition(0, PIVOT_Y, 0);
      tilt.setLocalEulerAngles((Number(query.get('aim') ?? 0.12) * 180) / Math.PI, 0, 0);
      g.ent.setLocalScale(1.39, 1.39, 1.39);
      tilt.addChild(g.ent);
      g.ent.setLocalPosition(0, -0.019, 0.037);
      const op = new Chibi(survivorLook(1));
      op.group.setLocalPosition(0, 0, 0.9);
      sample.addChild(op.group);
      const rig = op.motion!;
      rig.handles = g.ent;
      rig.stationToBody.copy(op.root.getWorldTransform()).invert();
      const advance = (t: number, dt: number) => {
        if (dt <= 0) return;
        articulate(g, dt);
        rig.update(false, 0, 0, 0, dt);
        op.animate('aim', t, dt);
      };
      for (let i = 45; i >= 0; i--) advance(view.time - i / 60, 1 / 60);
      updateFrame = advance;
      cleanup.push(() => op.dispose());
      Object.assign(view, { dist: 4.79, y: 0.663, pitch: 0.203, yaw: 2.55 });
    });
  models.set('fp-' + w.id, () => {
    const vm = new ViewModel([w.id]);
    vm.setLook(Number(query.get('look') ?? 0), Number(query.get('hp') ?? 100));
    const action = query.get('action');
    const move = Number(query.get('moving') ?? 0);
    const sights = Number(query.get('sight') ?? 0);
    const next = (_: number, dt: number) =>
      vm.update(dt, move, 0, 0, Number(query.has('crouch')), sights);
    vm.setAim(action === 'aim', true);
    for (let i = 0; i < 32; i++) next(0, 1 / 60);
    vm.setReload(Number(query.get('reload') ?? 0));
    if (action === 'fire') vm.fire();
    if (action === 'shove') vm.shove();
    if (action === 'toss') {
      vm.toss();
      vm.setAim(false, false);
    }
    for (let i = 0; i < Number(query.get('frame') ?? 1); i++) next(0, 1 / 60);
    let phase = 0;
    sampleAction = (progress) => {
      const frames = Math.max(1, Math.round((progress - phase) * 60 * w.reload));
      const delta = (progress - phase) / frames;
      for (let j = 1; j <= frames; j++) {
        vm.setReload(phase + delta * j);
        tick(1 / 60);
      }
      phase = progress;
    };
    updateFrame = next;
    Object.assign(view, { dist: 2, y: 1.32, pitch: -0.194, yaw: 0, fov: 72 });
    cleanup.push(() => vm.dispose());
  });
  models.set('kit-' + w.id, () => {
    const art = inventoryArt(w.id, view.near);
    const rear = Math.max(...art.body.pos.filter((v, i) => i % 3 === 2));
    const center = (art.front[2] + rear) * 0.5;
    const attach = (geo: Geo, offset: number[]) => {
      const mesh = toMesh(device, geo);
      const part = meshEntity(mesh, toonMat);
      part.setLocalPosition(offset[0], offset[1], offset[2]);
      sample.addChild(part);
      used += geo.pos.length / 3;
      nTris += geo.idx.length / 3;
    };
    attach(art.body, [0, 0, 0]);
    for (const p of art.parts) attach(p.mesh, p.origin);
    sample.setLocalPosition(-center, 0.789, 0);
    sample.setLocalEulerAngles(0, 90, 0);
    Object.assign(view, {
      y: 0.781,
      pitch: 0.246,
      dist: Math.max(0.615, (rear - art.front[2]) * 1.42),
      yaw: 0.304,
    });
    if (w.thrown) {
      sample.setLocalEulerAngles(90, 90, 0);
      sample.setLocalPosition(0, 0.789 + center, 0);
      Object.assign(view, { yaw: 0.473, dist: 0.628, pitch: 0.221 });
    } else if (w.slot === 'mount') {
      Object.assign(view, { dist: 1.65, y: 0.817 });
    }
  });
}
function light() {
  const i = view.day;
  const night = i === 1;
  camera.camera!.clearColor = new pc.Color(
    ...(night ? ([0.024, 0.037, 0.052] as V) : ([0.121, 0.152, 0.172] as V)),
  );
  background();
  setAtmosphere(
    night ? [0.062, 0.056, 0.053] : [0.169, 0.145, 0.12],
    night ? [0.14, 0.21, 0.32] : [0.39, 0.481, 0.583],
    night ? [0.92, 0.443, 0.204] : [1.09, 1.04, 0.96],
    [1, 1, 1],
    1,
    { sunDir: i === 2 ? [-0.46, 0.68, 0.44] : [0.68, 0.93, 0.38] },
  );
  device.scope.resolve('uClimate').setValue(night ? [0, 0, 1, 0.6] : [0.75, 0.02, 0.1, 0.6]);
}
// The camera fits everything from a dressing to a signal tower. The
// backdrop must recede with that fit or tall models dissolve into it.
let lastRadius = 0;
function background() {
  const r = Math.max(3.85, view.dist);
  setFog(view.day === 1 ? 0x0a131b : 0x20282c, r * 2.9, r * 8.1);
  const s = Math.max(1, r * 0.161);
  ground.setLocalScale(s, 1, s);
  camera.camera!.farClip = Math.max(130, r * 9);
  camera.camera!.nearClip = Math.max(0.018, Math.min(0.42, r * 0.005));
  lastRadius = view.dist;
}
function fitSample() {
  if (fit) frameModel(fit.geo, fit.lift);
}
function show(key: string, overrides: Partial<typeof view> = {}) {
  if (!models.has(key)) throw Error('Unknown model ' + key);
  for (const release of cleanup) release();
  cleanup.length = 0;
  for (const child of [...sample.children]) child.destroy();
  used = nTris = 0;
  updateFrame = () => {};
  sampleAction = undefined;
  sample.setLocalPosition(0, 0, 0);
  sample.setLocalEulerAngles(0, 0, 0);
  ground.enabled = true;
  // The aquarium places swimming models inside a water column in play.
  // Keep the studio floor below moving fins at the same camera scale.
  ground.setLocalPosition(0, /^(form-(manta|blacktip|school))$/.test(key) ? -1.5 : 0, 0);
  const { day, near } = view;
  Object.assign(view, defaults, { day, near }, overrides);
  fit = undefined;
  models.get(key)!();
  Object.assign(view, overrides);
  if (
    overrides.dist === undefined &&
    overrides.x === undefined &&
    overrides.y === undefined &&
    overrides.z === undefined
  )
    fitSample();
  select.value = key;
  info.textContent = used ? used.toLocaleString() + ' V  /  ' + nTris.toLocaleString() + ' T' : '';
  light();
  tick(0);
  return { key, vertices: used, triangles: nTris, view: { ...view } };
}
function tick(dt: number) {
  if (lastRadius !== view.dist) background();
  view.time += dt;
  if (view.spin) view.yaw += dt * 0.38;
  const d = view.dist * Math.cos(view.pitch);
  const x = view.x + d * Math.sin(view.yaw),
    y = view.y + Math.sin(view.pitch) * view.dist,
    z = view.z + d * Math.cos(view.yaw);
  camera.camera!.fov = view.fov;
  camera.setPosition(x, Math.max(0.047, y), z);
  camera.lookAt(view.x, view.y, view.z);
  setTime(view.time);
  const forward = camera.forward;
  setTorch(query.has('torch'), x, y, z, forward.x, forward.y, forward.z);
  updateFrame(view.time, dt);
}
for (const key of models.keys()) select.add(new Option(key, key));
select.onchange = () => show(select.value);
function button(id: string, text: string, fn: () => void) {
  const b = document.getElementById(id)!;
  b.textContent = t(text);
  b.onclick = fn;
}
button('rotate', 'Rotate', () => {
  view.spin = !view.spin;
});
button('light', 'Lighting', () => {
  view.day = (view.day + 1) % 3;
  light();
});
button('detail', 'Detail', () => show(select.value, { ...view, near: !view.near }));
select.setAttribute('aria-label', t('Model'));
let mouse = [0, 0];
canvas.onpointerdown = (e) => {
  mouse = [e.clientX, e.clientY];
  canvas.setPointerCapture(e.pointerId);
  view.spin = false;
};
canvas.onpointermove = (e) => {
  if (!canvas.hasPointerCapture(e.pointerId)) return;
  view.yaw -= (e.clientX - mouse[0]) * 0.009;
  view.pitch = Math.max(-0.48, Math.min(1.55, view.pitch + (e.clientY - mouse[1]) * 0.006));
  mouse = [e.clientX, e.clientY];
};
canvas.onwheel = (e) => {
  e.preventDefault();
  view.dist = Math.max(0.04, Math.min(140, view.dist * Math.exp(e.deltaY * 0.0015)));
};
show(query.get('model') || select.value);
Object.assign(window, {
  __studio: {
    view,
    show,
    exposure(progress: number) {
      if (!sampleAction)
        throw Error('Select a first person model or a survivor with a reload action');
      if (!Number.isFinite(progress) || progress < 0 || progress > 1)
        throw Error('Bad action fraction');
      sampleAction(progress);
      return { ...view, progress };
    },
    advance(frames: number) {
      for (let i = 0; i < frames; i++) tick(1 / 60);
      return view.time;
    },
    get actor() {
      return actor;
    },
    keys: [...models.keys()],
  },
});
app.on('update', tick);
app.start();
