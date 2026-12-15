import { TILE } from '../../../shared/constants';
import type { Prop } from '../../../shared/level';
import type { Batch } from '../gfx';
import type { LookKit } from '../look-kit';
import type { FogSource } from '../atmo';
import { make } from '../geo';
import { waterLevelOf } from '../water-level';
import { BLUEPRINTS, type PropBlueprint } from './index';
import { assemble, attachment } from './assembly';
import { fabricatedModel, fabricate } from './fabrication';
import { substrates } from './finishes';
import { onRails } from './track';
import { railBase } from './bogie';
import { boatDraft } from './keels';
import type { Placement } from './surfaces';
export { BAG, PRISM, spanMat } from './assembly';

/** Bespoke older meshes still take priority for their eight original kits.
 * Every later authored model uses its precise, evaluated parts and finish. */
export function placedBlueprint(a: Placement, preview = false) {
  const { p, stock, chapter, kit, fog, open } = a;
  if (!p.look || (preview ? !BLUEPRINTS.has(p.look) : !Object.hasOwn(substrates, p.look)))
    return false;
  const bp = BLUEPRINTS.get(p.look);
  if (!bp || !bp.types.includes(p.type))
    throw Error('Unsupported blueprint ' + p.look + ' for ' + p.type);
  const { root, res, skin } = assemble(bp, p, open, waterLevelOf(chapter));
  if (onRails(p, chapter)) root.data[13] += railBase;
  const variant = JSON.stringify([skin, p.color, p.type, Math.max(p.w, p.d) * TILE]);
  const keel = p.type === 'barge' ? boatDraft - 0.04 : 0;
  stock.place(fabricatedModel(bp.id, variant, res, keel), root);
  for (const pt of res.parts) attachment(bp, pt, root, kit, fog);
  return true;
}

/** Standalone blueprint previews and uninstanced decorative looks. */
export function drawBlueprint(
  bp: PropBlueprint,
  b: Batch,
  p: Prop,
  fog?: FogSource[],
  open?: (x: number, z: number) => boolean,
  kit?: LookKit,
) {
  if (!bp.types.includes(p.type)) return false;
  const { root, res } = assemble(bp, p, open, kit?.waterY);
  b.raw(
    make(fabricate(bp.id, res, true, p.type === 'barge' ? boatDraft - 0.04 : 0), undefined, root),
  );
  for (const pt of res.parts) attachment(bp, pt, root, kit, fog);
  return true;
}
