import { M } from './forge';

// These are unions over a complete class of models, including hidden parts,
// promotional poses and far meshes. They never depend on the current frame.
// Keep the compiler's dead branches aligned with the production generators
// via check:models and check:compatibility.
const both = [
  M.steel,
  M.rubber,
  M.glass,
  M.cloth,
  M.hide,
  M.hair,
  M.wet,
  M.plastic,
  M.weave,
  M.tooth,
  M.scar,
  M.canvas,
  M.lock,
];
export const finishesInUse = {
  survivor: new Set<number>([...both, M.skin, M.cornea]),
  infected: new Set<number>([
    ...both,
    M.trim,
    M.wood,
    M.eye,
    M.paper,
    M.rust,
    M.lit,
    M.ceramic,
    M.infected,
    M.iris,
    M.tape,
    M.linen,
    M.clouded,
  ]),
  firstPerson: new Set<number>([
    M.steel,
    M.enamel,
    M.rubber,
    M.glass,
    M.skin,
    M.hide,
    M.wet,
    M.plastic,
    M.paper,
    M.rust,
    M.ceramic,
    M.window,
    M.weave,
    M.scar,
    M.canvas,
    M.tape,
    M.oxide,
    M.machined,
    M.knurl,
    M.wipe,
    M.phosphor,
    M.marker,
    M.digit,
  ]),
};
export type FinishGroup = keyof typeof finishesInUse;

// A constant false lets the GLSL compiler discard entire branches. Keep
// the general expression available for controlled, same-frame comparisons.
export function finishTest(group?: FinishGroup) {
  return (...values: number[]) =>
    values
      .map((value) =>
        !group || finishesInUse[group].has(value)
          ? 'tag==' + value + '.'
          : '(allFinishes&&tag==' + value + '.)',
      )
      .join('||');
}
export type FinishTest = ReturnType<typeof finishTest>;
