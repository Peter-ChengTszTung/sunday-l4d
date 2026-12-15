import assert from 'node:assert/strict';
import { contact, fatigue } from '../client/src/realism/stains';
import { strike } from '../client/src/realism/strike';
import type { Zed } from '../client/src/remotes';
import { ZT, PLAYER } from '../shared/constants';
await import('./headless');
const { Chibi, zombieLook } = await import('../client/src/chibi');
let trials = 0;
for (let id = 0; id < 64; id++) {
  for (let i = 0; i < 64; i++)
    for (let j = 0; j < 64; j++) {
      const a = (i * Math.PI) / 32,
        b = (j * Math.PI) / 32;
      const shirt = Math.fround(contact(0, -Math.sin(a), Math.cos(a), false, id));
      const both = Math.fround(contact(shirt, -Math.sin(b), Math.cos(b), true, id));
      const packed = Math.floor(both - 2);
      assert.equal(packed % 65, i + 1);
      assert.equal(Math.floor(packed / 65), j + 1);
      assert.equal((both % 1) * 64, id);
      assert.equal(contact(both, -Math.sin(a), Math.cos(a), false, id), both);
      trials++;
    }
}
for (let i = 0; i < 8; i++) {
  assert.equal(fatigue(PLAYER.hp, false, i), 0);
  assert.equal(fatigue(PLAYER.hp, true, i), -i - 0.875);
  let prev = -1;
  for (let hp = PLAYER.hp - 1; hp >= 0; hp--) {
    const val = -Math.fround(fatigue(hp, false, i));
    assert(Math.floor(val) === i && val >= prev);
    prev = val;
  }
}
const body = new Chibi(zombieLook(0, 0), true);
const other = new Chibi(zombieLook(0, 0), true);
assert.equal(body.mesh, other.mesh);
const z: Zed = {
  id: 15,
  type: ZT.WALKER,
  chibi: body,
  x: 0,
  y: 0,
  z: 0,
  ry: 0,
  tx: 0,
  ty: 0,
  tz: 0,
  tr: 0,
  st: 0,
  sfxT: 0,
  vox: 0,
  aux: 0,
  shown: true,
  seen: true,
  idleT: 0,
  walled: false,
  sawT: 0,
  lookT: 0,
};
const d = { x: 0, y: 0, z: 1 };
for (const [kind, force, liquid] of [
  [ZT.WALKER, 0.48, false],
  [ZT.WALKER, 1, true],
  [ZT.HARDHAT, 1, false],
  [ZT.PILLOW_L, 1, false],
] as const) {
  z.type = kind;
  strike(z, d, true, force, 0, liquid);
  assert.equal(body.condition, 0);
}
z.type = ZT.WALKER;
strike(z, d, false, 1, 0);
assert(body.condition > 2);
assert.equal(other.condition, 0);
body.reset();
assert.equal(body.condition, 0);
body.dispose();
other.dispose();
console.log(
  trials,
  'contact codes, 8 health ranges, blocked and liquid contacts, sharing and reset verified',
);
