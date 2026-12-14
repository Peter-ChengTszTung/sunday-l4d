// The shape program owns the mounts. The Classic batch supplies ink outlines.
import type { Prop } from '../../../shared/level';
import type { Batch } from './gfx';
import type { FogSource } from './atmo';
import type { LookKit } from '../look-kit';
import { BLUEPRINTS } from '../blueprints';
import { drawBlueprint } from './blueprints/render';
import { drawPropForms } from '../proplooks';
export { drawMoonSign, drawStoryTrail, maskNoteGeo, type LookKit } from '../proplooks';

export function drawPropLook(
  b: Batch,
  p: Prop,
  props: readonly Prop[],
  fog?: FogSource[],
  open?: (tx: number, tz: number) => boolean,
  kit?: LookKit,
): boolean {
  let bp = p.look ? BLUEPRINTS.get(p.look) : undefined;
  let propIn = p;
  if (!bp && p.look === 'dead_shuttle') {
    bp = BLUEPRINTS.get('transit_vehicle_kit');
    propIn = { ...p, skin: p.skin ?? 'dead_shuttle' };
  }
  if (bp) return drawBlueprint(bp, b, propIn, fog, open, kit);

  return drawPropForms(b, p, props, fog, open, kit);
}
