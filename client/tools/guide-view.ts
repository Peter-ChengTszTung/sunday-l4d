// Both inspectors exercise the same guide code. Like the live game,
// load one graph only. The level editor links to the new art by default.
// The checkpoint audit requests ?classic in a separate dev document.
const classic = new URLSearchParams(location.search).has('classic');
const [gfx, cast, items, model, maps, kit, traps, mounts, signs, lens] = await Promise.all([
  classic ? import('../src/classic/gfx') : import('../src/gfx'),
  classic ? import('../src/classic/chibi') : import('../src/chibi'),
  classic ? import('../src/classic/pickups') : import('../src/pickups'),
  classic ? import('../src/classic/viewmodel') : import('../src/viewmodel'),
  classic ? import('../src/classic/world') : import('../src/world'),
  classic ? import('../src/classic/worldkit') : import('../src/worldkit'),
  classic ? import('../src/classic/trapgfx') : import('../src/trapgfx'),
  classic ? import('../src/classic/mounts') : import('../src/mounts'),
  classic ? import('../src/classic/waysigns') : import('../src/waysigns'),
  classic ? null : import('../src/realism/lens'),
]);
export const { app, meshEntity, makeUnlit, toonMat, device, setFog, setAtmosphere, setShade } = gfx;
export const { Chibi, zombieLook } = cast;
export const { pickupGeo, noteModel } = items;
export const { worldGun } = model;
export const { buildWorld, lightboxMount } = maps;
export const { storeysOf } = kit;
export const { buildTrapLooks } = traps;
export const { buildMounts } = mounts;
export const { wayDir } = signs;
export const installLens = lens?.installLens;
export type World = ReturnType<typeof buildWorld>;
export type TrapLooks = ReturnType<typeof buildTrapLooks>;
export type Mounts = ReturnType<typeof buildMounts>;
