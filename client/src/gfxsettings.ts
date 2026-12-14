// Player-facing graphics settings: where they are stored and how they are read. No engine or DOM
// imports, so gfx.ts can read them before the device exists; the controls live in gfxui.ts.
//   Resolution     `chibi.scale` for Classic, `chibi.realism.scale` for Realism. `?scale=` overrides. Live.
//   Anti-aliasing  localStorage `chibi.aa` ('0' = off), `?aa=0` / `?aa=1` overrides. Live.
//   Stats panel    localStorage `chibi.stats` ('1' = shown); `?debug` always shows it. Live.
// Presentation is independent of the numeric cap. Existing devices
// with a saved resolution keep it. A fresh install starts on Sharp.
import {
  displayOption as stored,
  saveDisplayOption as store,
  temporaryDisplay,
} from './preferences';

export const SCALE_KEY = 'chibi.scale';
const scaleKey = (mode: Presentation) => (mode === 'realistic' ? 'chibi.realism.scale' : SCALE_KEY);
export const AA_KEY = 'chibi.aa';
export const STATS_KEY = 'chibi.stats';
/** The sharpest render scale preset: native pixels, up to 2x. */
export const SCALE_DEFAULT = 2;
export type Presentation = 'classic' | 'realistic';
export const PRESENTATION_KEY = 'chibi.presentation';
export const SCALES = [
  { v: 0.75, label: 'Fastest', hint: 'blurry, for slow computers' },
  { v: 1, label: 'Fast', hint: 'softer, much faster' },
  { v: 1.25, label: 'Balanced', hint: 'a little softer, faster' },
  { v: SCALE_DEFAULT, label: 'Sharp', hint: 'full detail' },
] as const;
export const MODES = [
  { value: 'classic', label: 'Classic' },
  { value: 'realistic', label: 'Realism' },
] as const satisfies readonly { value: Presentation; label: string }[];

/** A touch-only device (phone, tablet): the same test as the touch controls (touch.ts). */
const touchOnly = (): boolean =>
  typeof matchMedia !== 'undefined' &&
  matchMedia('(pointer: coarse)').matches &&
  !matchMedia('(any-pointer: fine)').matches;
/** A screen of 2 or more device pixels per CSS pixel (Retina, 4K laptops, phones). */
const dense = (): boolean => typeof devicePixelRatio !== 'undefined' && devicePixelRatio >= 2;
/** Render scale cap for a player who never chose one. Sharp on every device. */
export function defaultScale(): number {
  return SCALE_DEFAULT;
}

export const query = (k: string): string | null =>
  typeof location === 'undefined' ? null : new URLSearchParams(location.search).get(k);
export function qualityIsTemporary(mode: Presentation): boolean {
  return temporaryDisplay(PRESENTATION_KEY) || temporaryDisplay(scaleKey(mode));
}
export function selection(): Presentation {
  return stored(PRESENTATION_KEY) === 'realistic' ? 'realistic' : 'classic';
}
/** Changing another tab's preference cannot change the active renderer.
 * Only the presentation transaction may publish this live binding. */
export let presentation: Presentation = typeof location === 'undefined' ? 'classic' : selection();
export function publishMode(mode: Presentation) {
  presentation = mode;
}
export function chooseMode(mode: Presentation): boolean {
  store(PRESENTATION_KEY, mode);
  return selection() === mode;
}
const clampScale = (v: number): number => Math.min(Math.max(v, 0.25), 3);

/**
 * Render scale cap: the engine takes min(this, the live devicePixelRatio) on every resize, so a window
 * dragged to a sharper screen follows it. `?scale=1` (or 1.5, 2) wins over the saved choice.
 */
export function savedScale(mode: Presentation): number {
  const v = Number(stored(scaleKey(mode)));
  return Number.isFinite(v) && v > 0 ? clampScale(v) : defaultScale();
}
export function renderScale(mode = presentation): number {
  const v = Number(query('scale'));
  return Number.isFinite(v) && v > 0 ? clampScale(v) : savedScale(mode);
}
/**
 * Texture anisotropy (before the device's own limit) that goes with a render scale cap: full 16x only on Sharp,
 * since a softer image hides the difference and anisotropic filtering of every floor texel is not free.
 */
export function anisotropyFor(scale: number): number {
  return scale >= SCALE_DEFAULT ? 16 : scale >= 1.25 ? 8 : 4;
}
/** Remember the render scale cap (the caller applies it to the device). */
export function saveRenderScale(v: number, mode = presentation): boolean {
  if (!Number.isFinite(v) || v <= 0) return false;
  const key = scaleKey(mode);
  const value = String(clampScale(v));
  store(key, value);
  return stored(key) === value;
}

export const parseSwitch = (s: string | null): boolean | null =>
  s === '0' || s === 'off' || s === 'false'
    ? false
    : s === '1' || s === 'on' || s === 'true'
      ? true
      : null;
/** The saved anti-aliasing choice (what a new context will use unless `?aa=` says otherwise). By default on, but off on touch or high-density screens. */
export const defaultAntialias = () => !(touchOnly() || dense());
export function savedAntialias(): boolean {
  return parseSwitch(stored(AA_KEY)) ?? defaultAntialias();
}
/** Anti-aliasing for this page load: `?aa=0`/`?aa=1`, then the saved choice, else the default. */
export function antialias(): boolean {
  return parseSwitch(query('aa')) ?? savedAntialias();
}
/** Remember the anti-aliasing choice. */
export function saveAntialias(on: boolean): void {
  store(AA_KEY, on ? '1' : '0');
}

/** Whether the performance stats panel is shown: `?debug` always, else the saved choice (off by default). */
export function statsOn(): boolean {
  return query('debug') !== null || stored(STATS_KEY) === '1';
}
/** Remember the stats panel choice. */
export function saveStats(on: boolean): void {
  store(STATS_KEY, on ? '1' : '0');
}
