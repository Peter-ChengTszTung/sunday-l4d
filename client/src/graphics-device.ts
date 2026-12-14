// The PlayCanvas application belongs to the session. A renderer can retune
// its targets and samplers without replacing the canvas or input handlers.
import * as pc from 'playcanvas';
import { fitWindow } from './viewport';
import { anisotropyFor, type Presentation } from './gfxsettings';
import { DisplayProfile } from './render-options';
import type { Quality } from './quality-levels';

function createBackEnd(value: Quality, composite: boolean) {
  const app = new pc.Application(document.getElementById('game') as HTMLCanvasElement, {
    graphicsDeviceOptions: {
      antialias: !composite && value.antialias,
      alpha: false,
      powerPreference: 'high-performance',
    },
  });
  retireBackbufferDepth(app);
  app.maxDeltaTime = 0.05;
  const resize = fitWindow(app, value.cap, value.resolution);
  let firstPerson: pc.Layer | undefined;
  function viewmodel() {
    if (!firstPerson) {
      firstPerson = new pc.Layer({ name: 'Viewmodel' });
      app.scene.layers.push(firstPerson);
    }
    return firstPerson.id;
  }
  return { app, device: app.graphicsDevice, resize, viewmodel };
}

// PlayCanvas 2.24 releases multisampled depth *textures* via its cache.
// A WebGL backbuffer has no texture key. WebglRenderTarget.destroy drops
// its private depth/stencil renderbuffer without gl.deleteRenderbuffer.
// Retire it only once the replacement has rendered (also covers an OS
// resize, and a failed resize that rolls back within the same frame).
// Do not touch camera attachments or retain handles across context loss.
function retireBackbufferDepth(app: pc.Application) {
  const device = app.graphicsDevice;
  let current: WebGLRenderbuffer | null = null;
  const record = (next: WebGLRenderbuffer | null) => {
    if (current && current !== next) {
      const { gl } = device as unknown as { gl: WebGL2RenderingContext };
      gl.deleteRenderbuffer(current);
    }
    current = next;
  };
  app.on('postrender', () => {
    const target = device.backBuffer;
    const impl = target?.impl as
      | { _glMsaaDepthBuffer?: WebGLRenderbuffer; msaaDepthBufferKey?: string }
      | undefined;
    record(impl && !impl.msaaDepthBufferKey ? (impl._glMsaaDepthBuffer ?? null) : null);
  });
  device.on('devicelost', () => {
    current = null;
  });
  device.once('destroy', () => record(null));
}

let host: ReturnType<typeof createBackEnd> | undefined;
let current: DisplayProfile | undefined;

/** PlayCanvas 2.24 WebGL2 always requests a single-sample browser surface.
 * MSAA lives on the engine's replaceable framebuffer. Invalidate the cached
 * dimensions so the engine recreates it on its next frame, including depth
 * and stencil. Keep private PlayCanvas details confined to this adapter. */
function configureSamples(device: pc.GraphicsDevice, samples: number) {
  if (device.samples === samples) return;
  const gl = device as unknown as {
    samples: number;
    backBufferAntialias: boolean;
    backBufferSize?: pc.Vec2;
  };
  if (!gl.backBufferSize?.set || typeof gl.backBufferAntialias !== 'boolean')
    throw Error('Incompatible PlayCanvas WebGL2 backbuffer');
  gl.samples = samples;
  gl.backBufferAntialias = samples > 1;
  gl.backBufferSize.set(0, 0);
}

export function rendererDevice(mode: Presentation, composite = false) {
  const quality = new DisplayProfile(mode);
  const { app, device, resize, viewmodel } = (host ??= createBackEnd(quality.value, composite));
  const filtered = new Set<pc.Texture>();
  const filter = (q: Quality) => Math.min(q.filter || anisotropyFor(q.cap), device.maxAnisotropy);
  const samples = (q: Quality) => (q.antialias ? device.maxSamples : 1);
  function apply(q: Quality, prev?: Quality) {
    if (quality !== current) return;
    if (!prev || q.antialias !== prev.antialias)
      configureSamples(device, composite ? 1 : samples(q));
    if (!prev || q.cap !== prev.cap || q.resolution !== prev.resolution)
      resize(q.cap, q.resolution);
    if (!prev || filter(q) !== filter(prev)) {
      for (const t of filtered) t.anisotropy = filter(q);
    }
  }
  // ES modules (and the engine's program cache) outlive a presentation.
  // Register each module's fixed lifecycle hooks once. In particular
  // importing a candidate must not overwrite the current camera's uniforms.
  const enter: (() => void)[] = [];
  const leave: (() => void)[] = [];
  function onActivate(fn: () => void) {
    enter.push(fn);
    if (current === quality) fn();
  }
  function onRetire(fn: () => void) {
    leave.push(fn);
  }
  function activate(aa = quality.value.antialias) {
    if (current === quality) return;
    if (current) throw Error('Retire the active presentation first');
    quality.inheritAntialias(aa);
    current = quality;
    apply(quality.value);
    for (const fn of enter) fn();
  }
  function retire() {
    if (current !== quality) return;
    current = undefined;
    for (let i = leave.length - 1; i >= 0; i--) {
      try {
        leave[i]();
      } catch (error) {
        console.error('Releasing a presentation resource', error);
      }
    }
  }
  if (!current) current = quality;
  quality.onChange(apply);
  return {
    app,
    device,
    quality,
    activate,
    retire,
    onActivate,
    onRetire,
    get active() {
      return current === quality;
    },
    viewmodel,
    filtered,
    get anisotropy() {
      return filter(quality.value);
    },
    get sceneSamples() {
      return samples(quality.value);
    },
  };
}
