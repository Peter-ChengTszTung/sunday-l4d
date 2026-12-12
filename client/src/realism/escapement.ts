// Cumulative half turns of the foot crank, shared by the mechanism
// and the acoustic ratchet. Snapshots give position but no phase, so
// each client starts its clock on first sight of this duck.
import { DUCK } from '../../../shared/constants';
const change = DUCK.time - 1.5;
export const steps = (age: number) =>
  Math.min(age, change) / 0.22 + Math.max(0, age - change) / 0.14;
