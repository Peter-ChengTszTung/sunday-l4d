// Same visible steps and rungs for both material pipelines and the articulated rig.
// The simulation still uses the continuous slope in Level.heightAt.
import { TILE, STOREY } from '../../shared/constants';
import { type Ramp, RAMP_DX, RAMP_DZ } from '../../shared/level';
const { max, round, hypot } = Math;
export const ladderFoot = TILE - 0.54,
  ladderLip = 0.06,
  rungSpacing = 0.3,
  rungWidth = 0.07;
// The fixed wall ladder hugs the facade. In use the flexible foot loops
// run to the floor across the full ramp so grasp and stance can follow the
// simulation without moving a targetable actor away from its hit volume.
export const pullout = 0.12;
export const climbRun = TILE - pullout - ladderLip;
export const rungY = (STOREY * rungSpacing) / hypot(STOREY, climbRun);

export function flight(r: Ramp) {
  const x = RAMP_DX[r.dir],
    z = RAMP_DZ[r.dir];
  const cells = x ? r.x1 - r.x0 + 1 : r.z1 - r.z0 + 1;
  const road = r.style === 'garage_ramp';
  const count = cells * max(3, round(STOREY / cells / 0.2));
  const run = (cells * TILE) / count;
  const rise = STOREY / count;
  return {
    x,
    z,
    cx: (r.x0 + 0.5) * TILE,
    cz: (r.z0 + 0.5) * TILE,
    cells,
    road,
    run,
    rise,
    count,
    ladder: r.ladder,
    base: r.lv * STOREY,
  };
}
