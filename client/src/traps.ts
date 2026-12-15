import * as gfx from './gfx';
import { trapRenderer } from './trapgfx';
import { realismTraps } from './realism/alarms';
export type { TrapView } from './trap-state';
export const { buildTraps, buildTrapLooks } = trapRenderer(gfx, realismTraps);
