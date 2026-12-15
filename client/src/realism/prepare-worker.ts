// A single short-lived worker. Botanical paint goes first so a level
// can render while the six common actors finish.
import { isBossKind, SPECIAL_LOOKS, WALKER_LOOKS } from '../cast';
import { buffers, type Garment } from './garment';
import { costume, costumeKey } from './costume';
import { infusions, ivBuffers, type Infusions } from './infusions';
import { linen, type Linen } from './ui/shroud';
import { leafBitmap } from './herbarium';
export type Delivery =
  | { kind: 'begin' }
  | { kind: 'leaves'; art?: ImageBitmap }
  | { kind: 'actor'; key: string; data: Garment; extra: boolean }
  | { kind: 'bags'; data: Infusions }
  | { kind: 'linen'; data: Linen }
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
function actor(look: (typeof WALKER_LOOKS)[number], extra: boolean) {
  for (const near of isBossKind(look.zombie) ? [true] : [false, true]) {
    const data = costume(look, near);
    deliver({ kind: 'actor', key: costumeKey(look, near), data, extra }, buffers(data));
  }
}
for (const look of WALKER_LOOKS) actor(look, false);
// This does not extend either load gate. After the six common fits use
// the same worker for less frequent arrivals where memory permits.
globalThis.onmessage = ({ data }: MessageEvent<boolean>) => {
  if (data) {
    for (const look of SPECIAL_LOOKS.slice(1)) actor(look, true);
    const bags = infusions();
    deliver({ kind: 'bags', data: bags }, ivBuffers(bags));
  }
  const cloth = linen();
  deliver({ kind: 'linen', data: cloth }, [cloth.data.buffer]);
  deliver({ kind: 'done' });
};
