// Sample both ends of the same animation. These checks complement the
// studio exposure sheets by exercising all body variants at game speed.
import assert from 'node:assert/strict';
import { B } from '../client/src/realism/skeleton';
import { WEAPONS } from '../shared/constants';
import { survivorLook } from '../client/src/realism/cast';
await import('./headless');
const { Chibi } = await import('../client/src/chibi');
const { Entity, GraphNode, Vec3, Quat, Mat4 } = await import('playcanvas');
const { grasp } = await import('../client/src/realism/grasp');
const { partnerAction, handling } = await import('../client/src/realism/handling');
const { inventoryArt } = await import('../client/src/realism/carry');
const { articulate } = await import('../client/src/realism/gear');

const wanted = new Vec3(),
  previous = new Vec3(),
  local = new Vec3(),
  relative = new Vec3(),
  mount = new Mat4(),
  rot = new Quat();
const results = [];
for (const w of WEAPONS) {
  if (w.slot === 'mount' || !w.reload) continue;
  const { parts, left, front: muzzle } = inventoryArt(w.id, false);
  const pieces = parts.map(({ origin, action }) => ({ node: new Entity(), origin, action }));
  const prop = new Entity();
  for (const p of pieces) prop.addChild(p.node);
  const gear = {
    id: w.id,
    ent: prop,
    support: left,
    cell: pieces.find((p) => p.action === 'cell'),
    muzzle,
    parts: pieces,
    sightY: 0,
    slide: 0,
    time: 0,
    velocity: 0,
    angle: 0,
    burst: 0,
  };
  for (const t of [0, 1]) {
    const { x, y, z, rx, ry, rz } = handling(w.id, t, left <= 0);
    for (const delta of [x, y, z, rx, ry, rz])
      assert(Math.abs(delta) < 1e-8, 'discontinuous endpoint ' + w.id);
  }
  let frames = 0,
    right = 0,
    other = 0,
    extend = 1,
    far = 1,
    back = -1,
    elbow = 1,
    speed = 0,
    lock = 0,
    slip = 0;
  const n = Math.round(60 * w.reload);
  for (let i = 0; i < 8; i++) {
    const c = new Chibi(survivorLook(i)),
      rig = c.motion!;
    rig.mount = new GraphNode();
    rig.held = prop;
    rig.gear = gear;
    rig.vertical = false;
    rig.mount.addChild(prop);
    c.root.addChild(rig.mount);
    const joints = rig.joints;
    const dt = 1 / 60;
    for (let k = -34; k <= n; k++) {
      const u = (rig.reload = Math.max(0, k / n));
      partnerAction(prop, w.id, u, left <= 0);
      articulate(gear, dt, u);
      rig.update(i % 2 === 1, 0, 0, 0, dt);
      c.animate(k < 0 ? 'aim' : 'reload', k * dt, dt);
      if (k < 0) continue;
      mount.copy(joints[B.spine].getLocalTransform()).invert();
      for (const s of [-1, 1]) {
        grasp(gear, s, wanted, rot, false, false, false, false, u);
        if (s < 0 && gear.cell && u > 0.143 && u < 0.687) {
          local.copy(wanted);
          gear.cell.node
            .getLocalRotation()
            .clone()
            .invert()
            .transformVector(local.sub(gear.cell.node.getLocalPosition()), local);
          if (!lock) relative.copy(local);
          slip = Math.max(slip, local.distance(relative));
          lock++;
        }
        prop.getLocalTransform().transformPoint(wanted, wanted);
        rig.mount.getLocalTransform().transformPoint(wanted, wanted);
        const hand = joints[s > 0 ? B.handR : B.handL].getLocalPosition();
        const error = hand.distance(wanted);
        if (process.argv.includes('--verbose') && error > 0.001) console.log(w.id, i, s, u, error);
        if (s > 0) right = Math.max(right, error);
        else {
          other = Math.max(other, error);
          mount.transformPoint(hand, local);
          far = Math.min(far, -local.z);
          const arm = joints[B.armL].getLocalPosition();
          extend = Math.min(extend, arm.distance(hand));
          const fore = joints[B.foreL].getLocalPosition();
          if (k) speed = Math.max(speed, previous.distance(fore) / dt);
          previous.copy(fore);
          back = Math.max(back, fore.z - arm.z);
          elbow = Math.min(elbow, arm.y - fore.y);
        }
      }
      frames++;
    }
    rig.mount.removeChild(prop);
    c.dispose();
  }
  if (gear.cell) assert(lock > n * 3);
  prop.destroy();
  const mm = (v: number) => Math.round(v * 1000);
  results.push({
    id: w.id,
    frames,
    left: mm(other),
    right: mm(right),
    far: mm(far),
    back: mm(back),
    elbow: mm(elbow),
    span: mm(extend),
    speed: Math.round(speed * 100) / 100,
    slip: mm(slip),
  });
}
console.table(results);
for (const r of results) {
  const id = JSON.stringify(r);
  assert.equal(r.slip, 0, id);
  assert(r.right <= 1 && r.left <= 1, id);
  assert(r.far >= 145 && r.span >= 160, id);
  assert(r.speed < 2.75 && r.back < 100 && r.elbow >= 0, id);
}
