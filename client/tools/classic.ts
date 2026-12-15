// Development camera harness. Play the checkpoint shot list through
// the actual Classic builders without loading any enhanced assets.
import * as pc from 'playcanvas';
import { getLevel } from '../../shared/chapters';
import { vehicleAt } from '../../shared/level';
import { PLAYER } from '../../shared/constants';
import { app, prewarmShaders, setTorch, setFog } from '../src/classic/gfx';
import { quatYXZ } from '../src/geo';
import { buildWorld } from '../src/classic/world';
import { buildMounts } from '../src/classic/mounts';
import { buildSetPieces } from '../src/classic/setpieces';
import { previewRide } from './level-ride';
import { previewTrap } from './level-traps';
import { buildTraps } from '../src/classic/traps';
import { Ch5View } from '../src/classic/ch5view';
import { Sfx } from '../src/classic/audio';
import { FX } from '../src/classic/fx';
import { buildShots } from './level-shots';
import { FlyCam } from './level-cam';

const DEG = Math.PI / 180,
  canvas = document.getElementById('game') as HTMLCanvasElement;
const camera = new pc.Entity('camera');
camera.addComponent('camera', {
  fov: 74,
  nearClip: 0.08,
  farClip: 600,
  clearColor: new pc.Color(0.1, 0.07, 0.15),
});
const aspect = canvas.clientWidth / canvas.clientHeight;
if (aspect > 16 / 9)
  camera.camera!.fov = (2 * Math.atan((Math.tan(37 * DEG) * 16) / 9 / aspect)) / DEG;
// Match the viewer's explicit projection when the cut plane is off.
camera.camera!.calculateProjection = (m) => {
  const c = camera.camera!;
  m.setPerspective(c.fov, c.aspectRatio, c.nearClip, c.farClip, c.horizontalFov);
};
app.root.addChild(camera);
const fly = new FlyCam(canvas),
  rot = new pc.Quat(),
  fx = new FX(),
  sfx = new Sfx();
let level = getLevel(Number(new URLSearchParams(location.search).get('ch') || 0));
const ch5 = new Ch5View({ fx, world: () => world, mates: new Map() });
function build() {
  const world = buildWorld(level),
    pieces = buildSetPieces(level, sfx, fx, world),
    mounts = buildMounts(level),
    traps = buildTraps(level, sfx);
  return { world, pieces, mounts, traps };
}
let { world, pieces, mounts, traps } = build();
let shots = buildShots(level),
  step = 0,
  torch = false,
  time = 0;
let previewWheel: ReturnType<typeof previewRide> | undefined;
function setStep(index: number) {
  previewWheel = undefined;
  step = index;
  world.setStep(step);
  world.setDoors(level.doorsAfter(step), true);
  if (level.def.vehicles.length)
    ch5.vehicles(level.def.vehicles.map((v) => vehicleAt(level.def.steps, v.id, step)));
  ch5.step();
}
function pose(i: number, high = false) {
  const shot = shots[i];
  setStep(shot.step);
  fly.goto(high ? shot.high : shot.eye);
}
function mount() {
  ch5.level(level);
  prewarmShaders();
  const th = level.def.theme;
  setFog(th.fog, th.fogNear, th.fogFar);
  for (const p of world.pickups) world.setTaken(p.def.id, false);
  pose(0);
}
mount();
app.on('update', (dt: number) => {
  time += dt;
  fly.update(dt);
  const { x, y, z } = fly,
    f = fly.forward();
  quatYXZ(fly.pitch, fly.yaw, 0, rot);
  camera.setPosition(x, y, z);
  camera.setRotation(rot);
  setTorch(torch, x, y - 0.1, z, f[0], f[1], f[2]);
  mounts.update(dt, () => null);
  ch5.update(dt, { myId: 0, x, y: y - PLAYER.eye, z, yaw: fly.yaw });
  world.update(time, dt, x, y, z);
  traps.update(time, dt, x, y, z);
  pieces.update(time, dt, step, !!previewWheel, previewWheel?.qx, undefined, previewWheel?.seat);
  fx.update(dt, rot);
});
app.start();
async function settled() {
  await world.cull.ready;
  for (let i = 0; i < 4; i++) await new Promise<void>((r) => app.once('frameend', () => r()));
}
Object.assign(window, {
  __level: {
    camera,
    async load(ch: number) {
      world.dispose();
      pieces.dispose();
      mounts.dispose();
      traps.dispose();
      level = getLevel(ch);
      ({ world, pieces, mounts, traps } = build());
      shots = buildShots(level);
      mount();
      await settled();
    },
    set(opts: { torch: boolean }) {
      torch = opts.torch;
      return settled();
    },
    async ride(phase: number, pitch: number) {
      previewWheel = previewRide(level, step, fly, phase, pitch);
      await settled();
    },
    async signal(state: number) {
      const preview = previewTrap(level, traps, fly, state);
      time = preview.time;
      await settled();
      return preview;
    },
    stats: () => ({ step, cull: world.culled() }),
    shots: () => shots.map(({ name }, index) => ({ name, index })),
    step(i: number) {
      setStep(i);
      return settled();
    },
    shot(i: number, high: boolean) {
      pose(i, high);
      return settled();
    },
    goto(x: number, y: number, z: number, yaw: number, pitch: number) {
      fly.goto({ x, y, z, yaw: yaw * DEG, pitch: pitch * DEG });
      return settled();
    },
    pose: () => ({ ...fly.pose(), yaw: fly.yaw / DEG, pitch: fly.pitch / DEG }),
  },
});
