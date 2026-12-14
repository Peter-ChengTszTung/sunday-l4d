// One source of bind geometry for worker delivery and immediate requests.
// Signature costumes keep their authored silhouette at all distances.
import { type ChibiLook, isBossKind } from '../cast';
import { citizen } from './wardrobe';
import { signature } from './signatures';
import { garment, outfit } from './garment';

export function costumeKey(look: ChibiLook, near: boolean) {
  return outfit(look) + (near || isBossKind(look.zombie) ? '' : '|far');
}

export function costume(look: ChibiLook, near: boolean) {
  const z = look.zombie;
  return garment(
    () => (isBossKind(z) ? signature(z, look) : citizen(look, near)),
    near && z === 'walker',
  );
}
