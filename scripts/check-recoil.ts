// Recoil (client/src/recoil.ts) at game speed: what a held trigger climbs to for every gun, that the climb does not
// depend on the frame rate, that a burst always takes the same path, and what the aim does once the gun stops, with
// and without the player pulling against it. Prints the table to tune WeaponDef.recoil and RECOIL against.
import assert from 'node:assert/strict';
import { RECOIL, WEAPONS } from '../shared/constants';
import { newRecoil, recoilKick, recoilSteer, recoilUpdate } from '../client/src/recoil';

const DEG = 180 / Math.PI;
/** Hold the trigger for `secs` at `fps`, then let go for `after` s. `pull`: the player keeps the view where it started while firing. */
function spray(wi: number, fps: number, secs: number, after: number, pull: boolean) {
  const w = WEAPONS[wi],
    r = newRecoil(),
    look = { pitch: 0, yaw: 0 },
    dt = 1 / fps;
  let cd = 0,
    shots = 0,
    peak = 0,
    side = 0,
    atStop = 0;
  const path: number[] = [];
  const frames = Math.round((secs + after) * fps),
    firing = Math.round(secs * fps);
  for (let f = 0; f < frames; f++) {
    recoilUpdate(r, dt, look);
    cd -= dt;
    if (f < firing && cd <= 0) {
      // main.ts fire(): one shot a frame at most, the frame's leftover kept.
      cd = (cd < -w.rate ? 0 : cd) + w.rate;
      recoilKick(r, wi);
      shots++;
      path.push(r.pitch, r.yaw);
      if (shots > 12) {
        peak = Math.max(peak, r.pitch);
        side = Math.max(side, Math.abs(r.yaw));
      }
    }
    if (f < firing && pull) {
      const dp = -(look.pitch + r.pitch),
        dy = -(look.yaw + r.yaw);
      look.pitch += dp;
      look.yaw += dy;
      recoilSteer(r, dp, dy);
    }
    if (f === firing - 1) atStop = look.pitch + r.pitch;
  }
  return { r, look, shots, peak, side, path, atStop, end: look.pitch + r.pitch };
}

const rows: Record<string, string | number>[] = [];
WEAPONS.forEach((w, wi) => {
  if (!w.recoil) {
    // Nothing to kick: a bat, a throwable.
    const r = newRecoil();
    recoilKick(r, wi);
    assert.equal(r.pitch, 0, w.id + ' kicks without a recoil value');
    return;
  }
  // One shot: up by exactly the weapon's value, and back where it was aimed with nothing left over.
  const one = newRecoil(),
    look = { pitch: 0.3, yaw: 1 };
  recoilKick(one, wi);
  assert.equal(one.pitch, w.recoil, w.id + ' first kick');
  assert(
    Math.abs(one.yaw) <= (w.recoil * RECOIL.side) / RECOIL.settle + 1e-9,
    w.id + ' first shot goes sideways',
  );
  for (let t = 0; t < 3; t += 1 / 60) recoilUpdate(one, 1 / 60, look);
  assert.equal(one.pitch, 0, w.id + ' never comes to rest');
  assert.deepEqual(
    look,
    { pitch: 0.3, yaw: 1 },
    w.id + ' moved the look of a player who did not steer',
  );

  // Held: the climb levels off where the constants say, at any frame rate.
  const secs = Math.max(3, w.rate * 30),
    want = w.recoil / (1 - Math.exp(-RECOIL.recover * w.rate));
  const held = [30, 60, 144].map((fps) => spray(wi, fps, secs, 3, false));
  held.forEach((h, i) => {
    const fps = [30, 60, 144][i];
    assert(
      Math.abs(h.shots - secs / w.rate) <= 1.5,
      `${w.id} fired ${h.shots} rounds at ${fps} FPS`,
    );
    assert(
      Math.abs(h.peak / want - 1) < 0.08,
      `${w.id} climbs ${(h.peak * DEG).toFixed(2)} deg at ${fps} FPS, not ${(want * DEG).toFixed(2)}`,
    );
    assert(h.side < h.peak, w.id + ' wanders further than it climbs');
    // Let ride: the aim returns to where it was.
    assert(
      Math.abs(h.end) < 1e-4 && h.look.pitch === 0 && h.look.yaw === 0,
      w.id + ' does not return',
    );
  });
  // The same burst twice takes the same path.
  assert.deepEqual(spray(wi, 60, secs, 3, false).path, held[1].path, w.id + ' is not repeatable');

  // Pulled down onto the target while firing: it stays there (an automatic gives back its last round's sink).
  const pulled = spray(wi, 60, secs, 3, true);
  assert(Math.abs(pulled.atStop) < 1e-9);
  assert(
    pulled.end <= 1e-4 && -pulled.end <= (w.auto ? w.recoil * 1.5 : 1e-4),
    `${w.id} sinks ${(-pulled.end * DEG).toFixed(2)} deg after a held spray`,
  );
  assert.equal(pulled.r.pitch, 0);

  rows.push({
    weapon: w.id,
    'kick°': +(w.recoil * DEG).toFixed(2),
    'rounds/s': +(1 / w.rate).toFixed(1),
    'held climb°': +(held[1].peak * DEG).toFixed(2),
    'side ±°': +(held[1].side * DEG).toFixed(2),
    'sink if pulled°': +(-pulled.end * DEG).toFixed(2),
  });
});
console.table(rows);
console.log(
  `recoil: ${rows.length} guns, held climb matches RECOIL at 30/60/144 FPS, bursts repeat, the aim returns or stays as steered`,
);
