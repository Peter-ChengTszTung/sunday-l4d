// Only the selected graph is evaluated. In particular the PlayCanvas
// application, material libraries, CSS and audio graph belong to that graph.
// Simulation, controls, networking and all gameplay state live above it.
import { presentation } from './gfxsettings';
// Give the worker its own small, device-independent entry before
// loading the renderer. It can paint while the main thread builds.
if (presentation === 'realistic') await import('./realism/prepare');
export const view =
  presentation === 'realistic' ? await import('./realism/entry') : await import('./classic/entry');

export type Mate = import('./remotes').Mate | import('./classic/remotes').Mate;
export type Zed = import('./remotes').Zed | import('./classic/remotes').Zed;
export type Character = ReturnType<typeof view.survivor>;
export const {
  app,
  device,
  AA_REQUESTED,
  setRenderScale,
  setTorch,
  setNearShrink,
  prewarmShaders,
} = view.graphics;
export const sceneSamples =
  'sceneSamples' in view.graphics ? view.graphics.sceneSamples : device.samples;
document.documentElement.dataset.presentation = presentation;
