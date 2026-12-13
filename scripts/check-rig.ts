// Exercise the real animation owner, geometric IK and the encoded GPU rest
// offsets without a display or network. The companion studio renders inspect
// lighting and silhouette in a hardware-backed web browser.
import assert from 'node:assert/strict';
import { Ends } from '../client/src/realism/ends';
import { B, BONES, THIGH, SHIN, ANKLE } from '../client/src/realism/skeleton';
import type { Pose } from '../client/src/chibi';
import { survivorLook, zombieLook, SPECIAL_LOOKS } from '../client/src/realism/cast';
import { PLAYER, WEAPONS, MEDS } from '../shared/constants';
import { mkdirSync, writeFileSync } from 'node:fs';
await import('./headless');
const { Chibi } = await import('../client/src/chibi');
const { Vec3, GraphNode, Quat } = await import('playcanvas');
const { GUN_Z, grasp } = await import('../client/src/realism/grasp');
const { inventoryArt } = await import('../client/src/realism/carry');
const { BACT, BFLAG, packAux } = await import('../shared/bosses');
const { isBossKind, bagModels, bellyModel, clapperModel, BELL_H, snorerLayout } =
  await import('../client/src/bossmodels');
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
      const aperture = c.parts[B.gaze * 12 + 5];
      const height = (id: number) =>
        Math.hypot(c.parts[id * 12 + 1], c.parts[id * 12 + 5], c.parts[id * 12 + 9]);
      assert(aperture > 0 && aperture <= 1.13);
      assert(
        Math.abs(height(B.lid) / height(B.head) - aperture) < 0.00002,
        id + ' detached iris ' + pose,
      );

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
// Walk each signature animation on a live rig. Verify the world axes for
// the detachable targets after settling, including breathing and recoil.
const bosses = [];
const point = (c: InstanceType<typeof Chibi>, joint: number, x: number, y: number, z: number) => {
  const p = c.parts,
    i = joint * 12;
  const axis = (k: number) => p[i + k] * x + p[i + k + 1] * y + p[i + k + 2] * z + p[i + k + 3];
  return c.root.getLocalTransform().transformPoint(new Vec3(axis(0), axis(4), axis(8)));
};
for (const look of SPECIAL_LOOKS.slice(1)) {
  const kind = look.zombie;
  if (!isBossKind(kind)) continue;
  const c = new Chibi(look);
  c.phase = 0.49;
  const acts = Object.values(BACT[kind]);
  const flags = kind === 'snacker' ? BFLAG.SNACKER_FULL : 0;
  let maxError = 0,
    frames = 0,
    contacts = 0,
    limit = 0;
  for (const act of acts)
    for (let i = 0; i < 147; i++) {
      const pose = i < 13 ? 'stagger' : 'idle';
      c.animate(pose, frames++ / 60, 1 / 60, packAux(act, flags));
      assert(c.parts.every(Number.isFinite), kind + ' produced an invalid pose');
      if (i < 100) continue;
      const check = (
        target: { x: number; y: number; z: number; r: number },
        q: InstanceType<typeof Vec3>,
        tol: number,
      ) => {
        const error = q.distance(new Vec3(target.x, target.y, target.z));
        maxError = Math.max(error, maxError);
        limit = tol;
        contacts++;
        assert(error <= tol, kind + ' missed by ' + error + ' at ' + i);
      };
      if (kind === 'bell' && act === BACT.bell.RAISE)
        check(clapperModel(), point(c, B.loose, 0, -BELL_H, 0), 0.0001);
      if (kind === 'nurse')
        for (const bag of bagModels()) check(bag, point(c, B.loose, bag.x, bag.y, bag.z), 0.0001);
      if (kind === 'snorer' && act === BACT.snorer.INHALE) {
        const { nose, bubble } = snorerLayout();
        check({ ...nose, r: bubble.r }, point(c, B.head, 0, 0.029, -0.111), 0.031);
      }
      if (kind === 'snacker' && act === BACT.snacker.CHEW) {
        const b = bellyModel();
        check(b, point(c, B.spine, 0, 0, b.z), 0.057);
      }
    }
  bosses.push({ kind, size: look.size, frames, contacts, maxError, limit });
  trials += frames;
  c.dispose();
}
assert.equal(bosses.length, 8);
console.table(bosses);
// Posed attachments use the actual prop anchor and both solved wrists.
// Check the world presentation against the authored local contact, allowing
// shortening for fully extended left arms. Do not stretch the bones.
const equipment: { id: string; right: number; left: number; frames: number }[] = [];
const rotation = new Quat();
const layouts = WEAPONS.filter((w) => w.slot !== 'mount').map((w) => ({
  w,
  support: inventoryArt(w.id, false).left,
}));
for (const { w, support } of layouts) {
  let right = 0,
    left = 0,
    frames = 0;
  for (let i = 0; i < 8; i++) {
    const c = new Chibi(survivorLook(i));
    const rig = c.motion!;
    const pivot = (rig.mount = new GraphNode());
    const prop = (rig.held = new GraphNode());
    c.root.addChild(pivot);
    pivot.addChild(prop);
    prop.setLocalPosition(0, 0, GUN_Z);
    const vertical = !!(w.melee || w.thrown);
    if (vertical) prop.setLocalEulerAngles(w.thrown ? 80 : 61, 0, 0);
    const gear = { id: w.id, slide: 0, support };
    rig.gear = gear;
    rig.vertical = vertical;
    rig.thrown = !!w.thrown;
    const supported = w.slot === 'sidearm';
    for (let k = 0; k < (supported ? 154 : 44); k++) {
      rig.braced = supported && k >= 44 && k < 112;
      c.aimPitch = rig.braced ? 0.17 * Math.sin(k / 31) : 0;
      pivot.setLocalEulerAngles((c.aimPitch * 180) / Math.PI, 0, 0);
      const dt = 1 / 60;
      rig.update(false, 0, 0, 0, dt);
      c.animate(rig.braced ? 'down' : 'aim', k * dt, dt);
      if (supported && k === 99) {
        const skull = rig.joints[B.head].getLocalPosition();
        const hips = rig.joints[B.pelvis].getLocalPosition();
        assert(
          hips.y < 0.17 && skull.y > 0.37 && skull.y < 0.72,
          'incapacitation pose ' + skull.toString(),
        );
        for (const j of [B.bootL, B.bootR]) assert(rig.joints[j].getLocalPosition().y > 0.045);
      }
      if (supported && k === 153)
        assert(rig.joints[B.pelvis].getLocalPosition().y > 0.66, 'return to standing');
      if (k > 28) {
        for (const s of [1, -1]) {
          if (s < 0 && vertical) continue;
          grasp(gear, s, want, rotation, false, vertical, !!w.thrown, false, 0);
          prop.getLocalTransform().transformPoint(want, want);
          pivot.getLocalTransform().transformPoint(want, want);
          const actual = rig.joints[s > 0 ? B.handR : B.handL];
          const error = actual.getLocalPosition().distance(want);
          if (s > 0) right = Math.max(right, error);
          else left = Math.max(left, error);
          assert(
            Number.isFinite(error) && Math.abs(actual.getLocalRotation().length() - 1) < 0.0001,
          );
        }
      }
      frames++;
    }
    c.dispose();
  }
  equipment.push({ id: w.id, right, left, frames });
  trials += frames;
}
console.table(equipment);
for (const e of equipment) {
  assert(e.right < 0.001, e.id + ' carried too far from the right hand');
  assert(e.left < 0.005, e.id + ' left arm beyond reach');
}
const { Care } = await import('../client/src/realism/care');
const careSamples = [];
for (const id of [...MEDS.map((m) => m.id), 'revive'] as const) {
  const avatar = new Chibi(survivorLook(4)),
    rig = avatar.motion!;
  const peer = new Care(avatar.root),
    local = new Care(avatar.root, true);
  let error = 0;
  const path = [0, 0];
  const previous = [new Vec3(), new Vec3()];
  for (let frame = 0; frame <= 60; frame++) {
    const t = frame / 60;
    local.channel(id, t);
    peer.channel(id, t);
    rig.help = peer;
    rig.update(false, 0, 0, 0, 1 / 60);
    avatar.animate(id === 'revive' ? 'revive' : 'heal', t, 1 / 60);
    for (const side of [0, 1]) {
      const h = local.hands[side];
      assert(h.p.z < 0 && Math.abs(h.q.length() - 1) < 0.00001);
      const value = peer.hands[side];
      const actual = rig.joints[side === 0 ? B.handL : B.handR].getLocalPosition();
      error = Math.max(error, actual.distance(value.p));
      if (frame) path[side] += h.p.distance(previous[side]);
      previous[side].copy(h.p);
    }
    trials++;
  }
  assert(
    path.every((x) => x > 0.05 && x < 3),
    id + ' wrist trajectory ' + path,
  );
  local.channel(null, 0);
  peer.channel(null, 0);
  careSamples.push({ id, frames: 61, error, path });
  avatar.dispose();
}
console.table(careSamples);
for (const row of careSamples) assert(row.error < 0.001, row.id + ' reach ' + row.error);
// Exercise the planted reach, assisted rise and an interruption from
// standing and crouched starts. Use the actual transformed boot soles.
const { boot } = await import('../client/src/realism/garments');
const rescueSamples = [];
for (let look = 0; look < 8; look++) {
  const avatar = new Chibi(survivorLook(look)),
    rig = avatar.motion!,
    peer = new Care(avatar.root);
  const shoe = boot(rig.person, 1, true).pos;
  const sole = () => {
    const m = rig.joints[B.bootR].getLocalTransform().data;
    let y = 1e3;
    for (let i = 0; i < shoe.length; i += 3)
      y = Math.min(y, m[1] * shoe[i] + m[5] * shoe[i + 1] + m[9] * shoe[i + 2] + m[13]);
    return y;
  };
  let knee = 10,
    high = 0,
    reach = 0,
    lowSole = 1,
    highSole = -1,
    step = 0,
    jerk = 0,
    head = 0,
    ankle = 0;
  const prev = new Vec3(),
    lastHeel = new Vec3();
  for (const crouch of [false, true]) {
    for (const [distance, level, stop] of [
      [PLAYER.useRange, 0, 180],
      [0.6, 0.25, 180],
      [1.28, -0.127, 180],
      [1.62, 0, 90],
    ]) {
      avatar.reset();
      avatar.phase = 0.861;
      for (let i = -44; i <= stop + 32; i++) {
        const k = i / 180;
        rig.update(crouch, 0, 0, 0, 1 / 60);
        const assisting = i >= 0 && i <= stop;
        rig.help = assisting ? peer : undefined;
        peer.channel(assisting ? 'revive' : null, k, rig.weight * 0.319, distance, level);
        avatar.animate(assisting ? 'revive' : 'aim', k * 3, 1 / 60);
        const n = rig.joints;
        if (i >= 0) {
          knee = Math.min(knee, n[B.shinR].getLocalPosition().y);
          const foot = sole();
          lowSole = Math.min(lowSole, foot);
          highSole = Math.max(highSole, foot);
          step = Math.max(step, Math.abs(n[B.bootL].getLocalPosition().y - ANKLE));
          if (assisting)
            for (const s of [0, 1])
              reach = Math.max(reach, n[B.handL + s].getLocalPosition().distance(peer.hands[s].p));
          jerk = Math.max(jerk, n[B.head].getLocalPosition().distance(prev));
          ankle = Math.max(ankle, n[B.bootR].getLocalPosition().distance(lastHeel));
          if (assisting && k >= 0.23 && k < 0.7) {
            high = Math.max(high, n[B.shinR].getLocalPosition().y);
            head = Math.max(head, n[B.head].getLocalPosition().y);
          }
        }
        prev.copy(n[B.head].getLocalPosition());
        lastHeel.copy(n[B.bootR].getLocalPosition());
        trials++;
      }
      assert(
        Math.abs(rig.joints[B.bootR].getLocalPosition().y - ANKLE) < 0.002,
        'heel still raised after release',
      );
    }
  }
  rescueSamples.push({ look, knee, high, head, reach, lowSole, highSole, step, jerk, ankle });
  avatar.dispose();
}
console.table(rescueSamples);
for (const r of rescueSamples) {
  const label = 'assistance look ' + r.look;
  assert(r.knee >= 0.074 && r.high < 0.086 && r.head < 0.846, label + ' failed to plant knee');
  assert(r.reach < 0.001, label + ' wrist outside the solver radius');
  assert(
    r.lowSole > -0.002 && r.highSole < 0.003 && r.step < 0.002,
    label + ' support left the floor',
  );
  assert(r.jerk < 0.06 && r.ankle < 0.034, label + ' abrupt pose change');
}

const patients = [];
for (const rate of [30, 60, 144]) {
  const dt = 1 / rate;
  let low = 10,
    high = -1,
    drop = 0,
    jump = 0,
    headStep = 0,
    wristSpeed = 0,
    knee = 0,
    frames = 0;
  for (let look = 0; look < 8; look++) {
    const avatar = new Chibi(survivorLook(look)),
      rig = avatar.motion!;
    const hip = rig.joints[B.pelvis],
      head = rig.joints[B.head],
      left = rig.joints[B.shinL];
    const boots = [boot(rig.person, -1, true).pos, boot(rig.person, 1, true).pos];
    const action = (down: boolean, rev: number) => {
      rig.braced = down;
      rig.assistance = rev;
      rig.update(false, 0, 0, 0, dt);
      avatar.animate(down ? 'down' : 'aim', frames * dt, dt);
      frames++;
    };
    for (let k = 0; k < rate; k++) action(true, 0);
    // Interrupt once at the end of the lift. An actor must settle back
    // onto the floor even at low refresh rates.
    for (let i = 0; i < rate; i++) action(true, 0.93);
    assert(hip.getLocalPosition().y > 0.19 && hip.getLocalPosition().y < 0.32);
    for (let k = 0; k < rate; k++) action(true, 0);
    assert(hip.getLocalPosition().y < 0.163);
    const prev = head.getLocalPosition().clone();
    const palm = rig.joints[B.handL];
    const oldPalm = palm.getLocalPosition().clone();
    let old = hip.getLocalPosition().y;
    const samples = rate * PLAYER.reviveTime;
    for (let i = 0; i < samples + rate * 0.65; i++) {
      const t = Math.floor((i * 15) / rate) / (15 * PLAYER.reviveTime);
      action(i < samples, i < samples ? t : 0);
      const h = hip.getLocalPosition().y;
      jump = Math.max(jump, (h - old) * rate);
      drop = Math.max(drop, (old - h) * rate);
      headStep = Math.max(headStep, prev.distance(head.getLocalPosition()) * rate);
      prev.copy(head.getLocalPosition());
      wristSpeed = Math.max(wristSpeed, oldPalm.distance(palm.getLocalPosition()) * rate);
      oldPalm.copy(palm.getLocalPosition());
      if (t > 0.9 && t < 0.98)
        knee = Math.max(
          knee,
          rig.joints[B.handL].getLocalPosition().distance(left.getLocalPosition()),
        );
      old = h;
      if (i < samples) assert(h < 0.286);
      for (let j = 0; j < 2; j++) {
        const shoe = boots[j],
          m = rig.joints[j ? B.bootR : B.bootL].getLocalTransform().data;
        let foot = Infinity;
        for (let b = 0; b < shoe.length; b += 3)
          foot = Math.min(foot, m[1] * shoe[b] + m[5] * shoe[b + 1] + m[9] * shoe[b + 2] + m[13]);
        low = Math.min(low, foot);
        high = Math.max(high, foot);
      }
    }
    assert(old > 0.66);
    avatar.dispose();
  }
  const data = { rate, frames, low, high, jump, drop, headStep, wristSpeed, knee };
  console.log('Patients', JSON.stringify(data));
  assert(low > -0.002 && high < 0.03, 'sole loses the ground during recovery');
  assert(jump < 1.56 && headStep < 2.3 && drop < 0.04, 'abrupt lift');
  assert(wristSpeed < 2.83, 'supporting wrist snaps back at release');
  assert(knee < 0.14, 'supporting wrist misses the knee');
  patients.push(data);
}
const dir = 'docs/reviews/realism';
mkdirSync(dir, { recursive: true });
writeFileSync(
  dir + '/rig.json',
  JSON.stringify(
    {
      trials,
      maxLegError,
      maxArmError,
      report,
      bosses,
      equipment,
      careSamples,
      rescueSamples,
      patients,
    },
    null,
    2,
  ) + '\n',
);
console.log(
  report.length +
    bosses.length +
    ' body variants, ' +
    trials +
    ' frames. Largest link error ' +
    Math.max(maxLegError, maxArmError).toExponential(3) +
    ' m.',
);

// The hair follows a sudden turn with a bounded lag. The pivot remains
// attached through non-uniform head scaling, pauses and pool reuse.
{
  const run = (hz: number) => {
    const guide = new Ends(),
      head = new GraphNode(),
      ends = new GraphNode();
    const reference = new Vec3(),
      observed = new Vec3();
    head.setLocalPosition(0, 1.291, -0.01);
    head.setLocalScale(0.96, 0.929, 1.01);
    const gap = (x: number, y: number, z: number) => {
      head.getLocalTransform().transformPoint(reference.set(x, y, z), reference);
      ends.getLocalTransform().transformPoint(observed.set(x, y, z), observed);
      return reference.distance(observed);
    };
    const trace: number[] = [];
    let peak = 0;
    for (let i = 0; i <= hz; i++) {
      const t = i / hz;
      const yaw = Math.PI * 0.5 * (1 - Math.cos(Math.PI * Math.min(1, t / 0.25))) * 0.5;
      head.setLocalEulerAngles(17 * Math.sin(2 * yaw), -6, 5);
      guide.facing(Math.cos(yaw), Math.sin(yaw));
      guide.pose(head, ends, 1 / hz);
      const lag = gap(0, -0.012, 0.063);
      assert(Number.isFinite(lag));
      assert(gap(0, 0.097, 0) < 0.000002);
      peak = Math.max(peak, lag);
      if (!(i % (hz / 6))) trace.push(lag);
    }
    assert(peak > 0.006 && peak < 0.042);
    assert(gap(0, -0.012, 0.063) < 0.00001);
    head.setLocalEulerAngles(-34, 19, 7);
    guide.pose(head, ends, 0.5);
    assert(gap(0, -0.012, 0.063) < 0.000002);
    guide.reset();
    head.setLocalEulerAngles(22, -18, 0);
    guide.pose(head, ends, 1 / hz);
    assert(gap(0, -0.012, 0.063) < 0.000002);
    return { peak, trace };
  };
  const baseline = run(144);
  for (const hz of [30, 60, 90, 144]) {
    const result = run(hz);
    const drift = Math.max(...result.trace.map((v, i) => Math.abs(v - baseline.trace[i])));
    console.log(
      'Free ends',
      hz,
      'Hz',
      Math.round(result.peak * 1000),
      'mm peak',
      (drift * 1000).toFixed(2),
      'mm drift',
    );
    assert(drift < 0.004);
  }
}
process.exit(0);
