import { query, parseSwitch } from '../gfxsettings';
import { displayOption as stored, saveDisplayOption as store } from '../preferences';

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
  dim: parseSwitch(query('dim') ?? stored(flashesKey)) ?? false,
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
