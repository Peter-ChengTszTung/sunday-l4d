// Dev-only studio for scripts/build-courier.py. Nothing here is imported by the game.
import {
  Application,
  Color,
  Entity,
  FILLMODE_FILL_WINDOW,
  FOG_LINEAR,
  RESOLUTION_AUTO,
  StandardMaterial,
  TONEMAP_NEUTRAL,
  type ContainerResource,
} from 'playcanvas';

const canvas = document.querySelector('canvas')!;
const app = new Application(canvas, {
  graphicsDeviceOptions: { antialias: true, alpha: false },
});
app.setCanvasFillMode(FILLMODE_FILL_WINDOW);
app.setCanvasResolution(RESOLUTION_AUTO);

const camera = new Entity('Studio');
camera.addComponent('camera', {
  fov: 32,
  nearClip: 0.1,
  farClip: 80,
  toneMapping: TONEMAP_NEUTRAL,
  clearColor: new Color().fromString('#142338'),
});
let angle = -0.36;
function orbit() {
  const r = 5.1 * Math.max(1, (1.1 * canvas.height) / canvas.width);
  camera.setPosition(0.13 + Math.sin(angle) * r, 1.81, Math.cos(angle) * r);
  camera.lookAt(0.13, 1.09, 0);
}
window.addEventListener('resize', () => {
  app.resizeCanvas();
  orbit();
});
let lastX = 0;
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId);
  lastX = e.clientX;
};
canvas.onpointermove = (e) => {
  if (!canvas.hasPointerCapture(e.pointerId)) return;
  angle -= (e.clientX - lastX) * 0.009;
  lastX = e.clientX;
  orbit();
};
const pause = document.querySelector('button')!;
pause.onclick = () => {
  app.timeScale = app.timeScale ? 0 : 1;
  pause.textContent = app.timeScale ? 'Pause' : 'Play';
};
orbit();
app.root.addChild(camera);
app.scene.ambientLight.set(0.49, 0.54, 0.61);
app.scene.fog.type = FOG_LINEAR;
app.scene.fog.start = 6;
app.scene.fog.end = 13;
app.scene.fog.color.fromString('#142338');

function light(pitch: number, yaw: number, color: Color, intensity: number, key = false) {
  const lamp = new Entity();
  lamp.addComponent('light', {
    type: 'directional',
    color,
    intensity,
    castShadows: key,
    shadowDistance: 9,
    shadowResolution: 2048,
    normalOffsetBias: 0.006,
  });
  lamp.setEulerAngles(pitch, yaw, 0);
  app.root.addChild(lamp);
}
light(52, -37, new Color(1, 0.9, 0.8), 1.65, true);
light(28, 123, new Color(0.36, 0.84, 1), 2.1);
light(12, 35, new Color(0.73, 0.81, 1), 0.65);

function plinth(width: number, height: number, y: number, color: string) {
  const e = new Entity();
  e.addComponent('render', { type: 'cylinder', castShadows: false });
  const mat = new StandardMaterial();
  mat.diffuse.fromString(color);
  mat.gloss = 0.2;
  mat.update();
  e.render!.material = mat;
  e.setLocalScale(width, height, width);
  e.setPosition(0, y, 0);
  app.root.addChild(e);
}
plinth(100, 0.2, -0.29, '#1b2840');
plinth(3.25, 0.12, -0.13, '#192240');
plinth(3.24, 0.02, -0.06, '#55dec6');
plinth(3.24, 0.05, -0.025, '#43546b');

async function preview(blob: Blob) {
  const url = URL.createObjectURL(blob);
  let model: ContainerResource;
  try {
    model = await new Promise<ContainerResource>((resolve, reject) => {
      app.assets.loadFromUrlAndFilename(url, 'courier.glb', 'container', (err, asset) => {
        if (err || !asset?.resource) reject(new Error(String(err ?? 'Missing GLB')));
        else resolve(asset.resource);
      });
    });
  } finally {
    URL.revokeObjectURL(url);
  }
  const paint = model.materials.find((m) => m.resource?.name === 'Tangerine enamel')?.resource;
  if (
    !(paint instanceof StandardMaterial) ||
    !paint.useMetalness ||
    !paint.diffuseMap ||
    !paint.normalMap ||
    !paint.glossMap ||
    !paint.glossInvert ||
    paint.metalnessMap !== paint.glossMap ||
    paint.metalnessMapChannel !== 'b' ||
    paint.glossMapChannel !== 'g'
  )
    throw new Error('Incomplete enamel maps or invalid roughness/metallic channels');

  const track = model.animations.find((asset) => asset.resource?.name === 'Hello')?.resource;
  if (!track) throw new Error('Missing Hello animation');
  const robot = model.instantiateRenderEntity();
  robot.addComponent('anim', { activate: true });
  robot.anim!.assignAnimation('Hello', track);
  app.root.addChild(robot);
  document.querySelector('label')!.hidden = true;
  document.querySelector('nav')!.hidden = false;
  return {
    clip: track.name,
    duration: track.duration,
    materials: model.materials.length,
    maps: [paint.diffuseMap, paint.normalMap, paint.glossMap].map((m) => [
      m.name,
      m.width,
      m.height,
    ]),
  };
}

document.querySelector('input')!.onchange = (event) => {
  const file = (event.target as HTMLInputElement).files?.[0];
  if (file) void preview(file).catch((error) => alert(error.message));
};
Object.assign(window, { preview });
app.start();
