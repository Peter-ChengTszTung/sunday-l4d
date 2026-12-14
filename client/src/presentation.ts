// Keep the session on a single PlayCanvas application. Loading a different
// graph is asynchronous. Publishing the prepared graph is synchronous, so a
// snapshot handler or a frame always sees one coherent set of bindings.
import { presentation, publishMode, type Presentation } from './gfxsettings';

export async function prepareView(mode: Presentation) {
  if (mode === 'classic') return import('./classic/entry');
  const recipes = await import('./realism/prepare');
  recipes.startPainting();
  try {
    const next = await import('./realism/entry');
    await next.painting?.before();
    return next;
  } catch (e) {
    recipes.stopPainting();
    throw e;
  }
}

export let view = await prepareView(presentation);
export type View = typeof view;
export type Mate = import('./remotes').Mate | import('./classic/remotes').Mate;
export type Zed = import('./remotes').Zed | import('./classic/remotes').Zed;
export type Character = ReturnType<typeof view.survivor>;

export const { app, device } = view.graphics;
export let { setTorch, setNearShrink, prewarmShaders } = view.graphics;

// Vite delivers the sheet with the selected entry. Never leave rules from
// a previous mode in the cascade, even if switching more than once.
const sheet = document.createElement('style');
sheet.id = 'presentation-style';
document.head.append(sheet);
export function publishView(next: View, antialias: boolean) {
  const { graphics } = next;
  if (graphics.app !== app || graphics.device !== device)
    throw Error('Renderer tried to replace the WebGL device');
  view = next;
  const mode = graphics.quality.mode;
  publishMode(mode);
  ({ setTorch, setNearShrink, prewarmShaders } = graphics);
  document.documentElement.dataset.presentation = mode;
  sheet.textContent = next.styles;
  graphics.renderer.activate(antialias);
}
publishView(view, view.graphics.quality.value.antialias);
