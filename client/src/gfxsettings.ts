// Player-facing graphics settings: where they are stored and how they are read. No engine or DOM
// imports, so gfx.ts can read them before the device exists; the controls live in gfxui.ts.
//   Resolution     localStorage `chibi.scale` (a cap on devicePixelRatio), `?scale=` overrides. Live.
//   Anti-aliasing  localStorage `chibi.aa` ('0' = off), `?aa=0` / `?aa=1` overrides. Needs a reload:
//                  the engine picks the backbuffer's sample count once, when the device is created.
//   Stats panel    localStorage `chibi.stats` ('1' = shown); `?debug` always shows it. Live.
// Presentation is independent of the numeric cap. Existing devices
// with a saved resolution keep it. A fresh install starts on Sharp.
import {
  displayOption as stored,
  saveDisplayOption as store,
  temporaryDisplay,
} from './preferences';

export const SCALE_KEY = 'chibi.scale';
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
  { v: 'realistic', label: 'Realistic', hint: 'slightly more detail' },
] as const;
export type Quality = number | 'realistic';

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

const query = (k: string): string | null =>
  typeof location === 'undefined' ? null : new URLSearchParams(location.search).get(k);
export function qualityIsTemporary(): boolean {
  return (
    temporaryDisplay(PRESENTATION_KEY) || (selection() === 'classic' && temporaryDisplay(SCALE_KEY))
  );
}
export function selection(): Presentation {
  return stored(PRESENTATION_KEY) === 'realistic' ? 'realistic' : 'classic';
}
/** Immutable for the life of one WebGL context. Dev tools use their own
 * fixed renderers. Settings changed in another tab apply at the next load. */
export const presentation = selection();
export function chooseQuality(value: Quality): boolean {
  if (value !== 'realistic' && !(Number.isFinite(value) && value > 0)) return false;
  const next = value === 'realistic' ? 'realistic' : 'classic';
  store(PRESENTATION_KEY, next);
  if (value !== 'realistic') saveRenderScale(value);
  return (
    selection() === next &&
    (value === 'realistic' || Number(stored(SCALE_KEY)) === clampScale(value))
  );
}
const clampScale = (v: number): number => Math.min(Math.max(v, 0.25), 3);

/**
 * Render scale cap: the engine takes min(this, the live devicePixelRatio) on every resize, so a window
 * dragged to a sharper screen follows it. `?scale=1` (or 1.5, 2) wins over the saved choice.
 */
export function renderScale(): number {
  let v = Number(query('scale'));
  if (!(v > 0)) v = presentation === 'realistic' ? SCALE_DEFAULT : Number(stored(SCALE_KEY));
  return v > 0 ? clampScale(v) : defaultScale();
}
/**
 * Texture anisotropy (before the device's own limit) that goes with a render scale cap: full 16x only on Sharp,
 * since a softer image hides the difference and anisotropic filtering of every floor texel is not free.
 */
export function anisotropyFor(scale: number): number {
  return scale >= SCALE_DEFAULT ? 16 : scale >= 1.25 ? 8 : 4;
}
/** Remember the render scale cap (the caller applies it to the device). */
export function saveRenderScale(v: number): void {
  store(SCALE_KEY, String(clampScale(v)));
}

const parseAa = (s: string | null): boolean | null =>
  s === '0' || s === 'off' || s === 'false'
    ? false
    : s === '1' || s === 'on' || s === 'true'
      ? true
      : null;
/** The saved anti-aliasing choice (what the next load will use unless `?aa=` says otherwise). By default on, but off on touch or high-density screens. */
export function savedAntialias(): boolean {
  return parseAa(stored(AA_KEY)) ?? !(touchOnly() || dense());
}
/** Anti-aliasing for this page load: `?aa=0`/`?aa=1`, then the saved choice, else the default. */
export function antialias(): boolean {
  return parseAa(query('aa')) ?? savedAntialias();
}
/** Remember the anti-aliasing choice; it takes effect on the next load. */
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

/** Cosmetic motion is independent from gameplay recoil. Honor the OS
 * preference on a fresh installation and remember subsequent choices. */
const motionKey = 'chibi.motion',
  flashesKey = 'chibi.dim';
export type MotionAmount = 0 | 0.5 | 1;
const amount = (s: string | null): MotionAmount => {
  if (s === '0' || s === 'off') return 0;
  if (s === '0.5' || s === 'low') return 0.5;
  if (s === '1' || s === 'on') return 1;
  return typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
    ? 0
    : 1;
};
export const comfort = {
  motion: amount(query('motion') ?? stored(motionKey)),
  dim: parseAa(query('dim') ?? stored(flashesKey)) ?? false,
  get flash() {
    return this.dim ? 0.18 : 1;
  },
};
export function saveComfort(motion: MotionAmount, dim: boolean) {
  comfort.motion = motion;
  comfort.dim = dim;
  store(motionKey, String(motion));
  store(flashesKey, dim ? '1' : '0');
}
