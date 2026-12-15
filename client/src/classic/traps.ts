import * as gfx from './gfx';
import { trapRenderer } from '../trapgfx';
import { classicTraps } from './trapgfx';
export type { TrapView } from '../trap-state';
export const { buildTraps, buildTrapLooks } = trapRenderer(gfx, classicTraps);
