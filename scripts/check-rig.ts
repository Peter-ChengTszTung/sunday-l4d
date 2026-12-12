// Exercise the real animation owner, geometric IK and the encoded GPU rest
// offsets without a display or network. The companion studio renders inspect
// lighting and silhouette in a hardware-backed web browser.
import assert from 'node:assert/strict';
import { B, BONES, THIGH, SHIN, ANKLE } from '../client/src/realism/skeleton';
import type { Pose } from '../client/src/chibi';
import { survivorLook, zombieLook, SPECIAL_LOOKS } from '../client/src/realism/cast';
import { PLAYER } from '../shared/constants';
import { mkdirSync, writeFileSync } from 'node:fs';
await import('./headless');
const { Chibi } = await import('../client/src/chibi');
const { Vec3 } = await import('playcanvas');
const { isBossKind } = await import('../client/src/bossmodels');
const actors = [
  ...Array.from({ length: 8 }, (_, i) => survivorLook(i)),
  ...Array.from({ length: 6 }, (_, i) => zombieLook(0, i)),
  ...SPECIAL_LOOKS.slice(1).filter((l) => !isBossKind(l.zombie)),
];
const report: {
  id: string;
  poses: number;
  frames: number;
  head: number;
  step: number;
  hand: number;
  eyes: number;
  stance: number;
}[] = [];
const actions: Pose[] = [
  'idle',
  'aim',
  'scope',
  'run',
  'stagger',
  'reload',
  'lob',
  'toss',
  'shove',
  'swing',
  'slash',
  'chop',
  'carry',
  'revive',
  'heal',
  'rooted',
  'down',
  'ride',
];
const infected: Pose[] = [
  'idle',
  'doze',
  'rubEyes',
  'shuffle',
  'alert',
  'run',
  'climb',
  'attack',
  'stagger',
  'windup',
  'leap',
  'charge',
  'pin',
  'sit',
  'ring',
];
const distance = (a: ArrayLike<number>, b: ArrayLike<number>, i: number) =>
  Math.hypot(
    a[i * 12 + 3] - b[i * 12 + 3],
    a[i * 12 + 7] - b[i * 12 + 7],
    a[i * 12 + 11] - b[i * 12 + 11],
  );
const v = new Vec3(),
  want = new Vec3();
let trials = 0,
  maxLegError = 0,
  maxArmError = 0;
for (const [i, look] of actors.entries()) {
  const c = new Chibi(look);
  const { motion } = c;
  assert(motion);
  const n = motion.joints;
  const isZ = !!look.zombie;
  c.phase = 0.619;
  const id = (look.zombie ?? 'player') + '-' + i;
  const poses = isZ ? infected : actions;
  let head = 0,
    step = 0,
    hand = 0,
    eyes = 0,
    stance = 0,
    frames = 0;
  for (const pose of poses) {
    c.reset();
    let first: Float32Array | undefined;
    for (let k = 0; k < 80; k++) {
      const dt = 1 / 60;
      const speed = pose === 'run' ? 4.73 : pose === 'shuffle' ? 0.61 : 0;
      motion.update(false, 0, -speed * dt, 0, dt);
      c.aimPitch = pose === 'scope' ? 0.14 : 0;
      c.animate(pose, k * dt, dt);
      trials++;
      frames++;
      assert.equal(c.parts.length, 12 * BONES);
      assert(c.parts.every(Number.isFinite), id + ' ' + pose + ' invalid affine rows');
      for (let r = 0; r < 2; r++) {
        const arm = motion.frame.arms[r];
        const span = (a: number, b: number) =>
          n[a + r].getLocalPosition().distance(n[b + r].getLocalPosition());
        maxLegError = Math.max(
          maxLegError,
          Math.abs(span(B.legL, B.shinL) - THIGH),
          Math.abs(span(B.shinL, B.bootL) - SHIN),
        );
        maxArmError = Math.max(
          maxArmError,
          Math.abs(span(B.armL, B.foreL) - arm.upper),
          Math.abs(span(B.foreL, B.handL) - arm.lower),
        );
      }
      if (k === 33) first = c.parts.slice();
      if (first && pose === 'run') {
        step = Math.max(step, distance(first, c.parts, B.bootL));
        hand = Math.max(hand, distance(first, c.parts, B.handR));
      }
      if (first && pose === 'idle') {
        head = Math.max(head, distance(first, c.parts, B.head));
        if (!isZ)
          for (const j of [B.bootL, B.bootR])
            assert(Math.abs(n[j].getLocalPosition().y - ANKLE) < 0.001, id + ' idle floating');
      }
      if (!isZ && pose === 'aim' && k === 79) {
        n[B.head].getLocalTransform().transformPoint(v.set(0, 0.058, -0.087), want);
        eyes = want.y;
        assert(Math.abs(eyes - PLAYER.eye) < 0.072, id + ' eye y ' + eyes);
      }
    }
  }
  if (!isZ) {
    for (let i = 0; i < 90; i++) {
      motion.update(true, 0, 0, 0, 1 / 60);
      c.animate('aim', i / 60, 1 / 60);
    }
    stance = n[B.head].getLocalTransform().transformPoint(v.set(0, 0.058, -0.087), want).y;
    assert(Math.abs(stance - PLAYER.crouchEye) < 0.082, id + ' crouched y ' + stance);
  }
  assert(head > 0.0001 && step > 0.024 && hand > 0.001, id + ' did not move ' + [head, step, hand]);
  for (let j = 0; j < 31; j++) c.tumble(j * 0.048, 0.212, j / 30, 1 / 60);
  c.reset();
  assert(c.parts.every(Number.isFinite));
  report.push({ id, poses: poses.length, frames, head, step, hand, eyes, stance });
  c.dispose();
}
assert(maxLegError < 1e-5 && maxArmError < 1e-5, 'rig lengths ' + [maxLegError, maxArmError]);
const dir = 'docs/reviews/realism';
mkdirSync(dir, { recursive: true });
writeFileSync(
  dir + '/rig.json',
  JSON.stringify({ trials, maxLegError, maxArmError, report }, null, 2) + '\n',
);
console.log(
  report.length +
    ' body variants, ' +
    trials +
    ' frames. Largest link error ' +
    Math.max(maxLegError, maxArmError).toExponential(3) +
    ' m.',
);
process.exit(0);
