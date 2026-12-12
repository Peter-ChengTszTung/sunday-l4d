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
  INST_FORMAT,
  INST_FLOATS,
} from '../src/gfx';
import { box, make, toMesh, trs, type Geo } from '../src/geo';
import { installLens } from '../src/realism/lens';
import { carModel, haulageModel } from '../src/realism/vehicles';
import type { Model } from '../src/realism/stock';
import type { V } from '../src/realism/forge';
import { Chibi, type Pose } from '../src/chibi';
import { bagModels } from '../src/bossmodels';
import { infusion } from '../src/realism/signatures';
import { worldGun } from '../src/viewmodel';
import { WEAPONS } from '../../shared/constants';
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
installLens(app, camera);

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
const models = new Map<string, () => void>();
const cleanup: (() => void)[] = [];
const id = (q: string) => q.replace(/\//g, '-');
let updateFrame = (time: number, _dt: number) => {};
let used = 0;
let nTris = 0;
function model(m: Model, colour = 0xffffff, pose: Partial<typeof defaults> = {}) {
  models.set(id(m.key), () => {
    const geo = m.build(view.near);
    addModel(geo, colour);
    Object.assign(view, pose);
  });
}

function addModel(geo: Geo, colour: number, frame = new pc.Mat4()) {
  const mesh = toMesh(device, geo, false);
  const group = meshEntity(mesh, sceneryMat);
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
    actor = item;
    item.phase = 0.711;
    used = item.mesh.vertexBuffer.numVertices;
    nTris = item.mesh.primitive[0].count / 3;
    sample.addChild(item.group);
    item.group.setLocalEulerAngles(0, 180, 0);
    const pose = (query.get('action') || 'idle') as Pose;
    const wi = query.get('weapon');
    const weapon = WEAPONS.find((w) => w.id === wi);
    if (weapon && item.motion) {
      const pivot = new pc.Entity('gun-pivot'),
        gun = worldGun(weapon.id);
      item.root.addChild(pivot);
      pivot.addChild(gun);
      gun.setLocalPosition(0, 0, -0.36);
      const rig = item.motion;
      rig.held = gun;
      rig.mount = pivot;
      rig.support = weapon.id === 'pistol' ? -0.012 : 0.099;
      item.aimPitch = Number(query.get('aim') ?? 0);
      pivot.setLocalEulerAngles((180 / Math.PI) * item.aimPitch, 0, 0);
    }
    const crouch = query.has('crouch');
    const speed = Number(
      query.get('speed') ?? (pose === 'run' ? 4.23 : pose === 'shuffle' ? 0.815 : 0),
    );
    const aux = Number(query.get('aux') ?? 0);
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
      item.motion?.update(crouch, 0, -speed * dt, 0, dt);
      item.animate(pose, time, dt, aux);
    };
    for (let i = 67; i >= 0; i--) advance(view.time - i / 60, 1 / 60);
    updateFrame = advance;
    cleanup.push(() => {
      actor = null;
      item.dispose();
    });
    Object.assign(view, {
      yaw: 0.377,
      pitch: 0.041,
      y: crouch ? 0.56 : 0.739,
      dist:
        look.zombie === 'snorer'
          ? 4.44
          : look.zombie === 'bell'
            ? 4.7
            : look.zombie === 'pillow'
              ? 3.8
              : 3.14,
      z: 0.026,
    });
  });
}
for (let n = 0; n < 8; n++) figure('squad-' + n, survivorLook(n));
for (let n = 0; n < 6; n++) figure('walker-' + n, zombieLook(0, n));
for (let n = 1; n < SPECIAL_LOOKS.length; n++) figure('infected-' + n, SPECIAL_LOOKS[n]);

function light() {
  const i = view.day;
  const night = i === 1;
  camera.camera!.clearColor = new pc.Color(
    ...(night ? ([0.024, 0.037, 0.052] as V) : ([0.121, 0.152, 0.172] as V)),
  );
  setFog(night ? 0x0a131b : 0x20282c, 11, 28);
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
function show(key: string, overrides: Partial<typeof view> = {}) {
  if (!models.has(key)) throw Error('Unknown model ' + key);
  for (const release of cleanup) release();
  cleanup.length = 0;
  for (const child of [...sample.children]) child.destroy();
  used = nTris = 0;
  updateFrame = () => {};
  sample.setLocalPosition(0, 0, 0);
  sample.setLocalEulerAngles(0, 0, 0);
  ground.enabled = true;
  const { day, near } = view;
  Object.assign(view, defaults, { day, near }, overrides);
  models.get(key)!();
  Object.assign(view, overrides);
  select.value = key;
  info.textContent = used ? used.toLocaleString() + ' V  /  ' + nTris.toLocaleString() + ' T' : '';
  light();
  tick(0);
  return { key, vertices: used, triangles: nTris, view: { ...view } };
}
function tick(dt: number) {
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
  view.dist = Math.max(0.04, Math.min(53, view.dist * Math.exp(e.deltaY * 0.0015)));
};
show(query.get('model') || select.value);
Object.assign(window, {
  __studio: {
    view,
    show,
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
