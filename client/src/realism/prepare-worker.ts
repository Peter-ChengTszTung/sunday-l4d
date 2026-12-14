// A single short-lived worker. Botanical paint goes first so a level
// can render while the six common actors finish.
import { WALKER_LOOKS } from '../cast';
import { garment, outfit, buffers, type Garment } from './garment';
import { leafBitmap } from './herbarium';
import { citizen } from './wardrobe';
export type Delivery =
  | { kind: 'begin' }
  | { kind: 'leaves'; art?: ImageBitmap }
  | { kind: 'actor'; key: string; data: Garment }
  | { kind: 'done' };
function deliver(message: Delivery, transfer: Transferable[] = []) {
  globalThis.postMessage(message, { transfer });
}
try {
  const art = leafBitmap(() => deliver({ kind: 'begin' }));
  deliver({ kind: 'leaves', art }, [art]);
} catch {
  deliver({ kind: 'leaves' });
}
for (const look of WALKER_LOOKS) {
  for (const near of [false, true]) {
    const data = garment(() => citizen(look, near), near);
    deliver({ kind: 'actor', key: outfit(look) + (near ? '' : '|far'), data }, buffers(data));
  }
}
deliver({ kind: 'done' });
