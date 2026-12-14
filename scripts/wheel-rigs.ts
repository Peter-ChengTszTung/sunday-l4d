// Measure the *drawn* cabin lines as well as the pure motor clock. At the
// top of a turn, advancing by a rounded wire sample can jump half a metre.
import assert from 'node:assert/strict';
import { CHAPTERS, getLevel } from '../shared/chapters';
import { ridePose, RIDE_ST, RIDE } from '../shared/quests';

await import('./headless');
for (const { index, id } of CHAPTERS) {
  const L = getLevel(index),
    step = L.def.steps.findIndex((s) => s.kind === 'ride');
  if (step < 0) continue;
  const ride = L.def.steps[step].ride!;
  for (const classic of [true, false]) {
    const mode = classic ? 'Classic' : 'Realism';
    const { app } = classic
      ? await import('../client/src/classic/gfx')
      : await import('../client/src/gfx');
    let audible = false;
    const sound = {
      at: () => sound,
      ferris: (on: boolean) => {
        audible = on;
      },
    } as never;
    const pieces = classic
      ? (await import('../client/src/classic/setpieces')).buildSetPieces(L, sound, {} as never)
      : (await import('../client/src/setpieces')).buildSetPieces(
          L,
          sound,
          {} as never,
          {} as never,
        );
    const wheel = app.root.findByName('ferris-spin')!;
    const cars = wheel.children.filter((e) => e.name.startsWith('gondola-'));
    assert.equal(cars.length, 12, mode + ' baskets');
    for (const rider of [false, true]) {
      let max = 0;
      pieces.update(0, 0, step - 1, true, [1, 0.8]);
      assert(!audible);
      const hz = 60,
        dt = 1 / hz;
      for (let frame = 1; frame < hz * RIDE.duration; frame++) {
        const t = frame * dt,
          progress = t / RIDE.duration;
        const packet = Math.floor(t * 15) / 15 / RIDE.duration;
        const seated = ridePose(ride, packet);
        pieces.update(
          t,
          dt,
          step,
          true,
          [RIDE_ST.RUNNING, Math.round(packet * 100) / 100],
          Math.ceil(RIDE.duration - t),
          rider ? seated : undefined,
        );
        assert(audible);
        const ref = rider ? seated : ridePose(ride, progress);
        const p = cars[0].getPosition();
        max = Math.max(max, Math.hypot(ref.x - p.x, ref.y - p.y, ref.z - p.z));
        if (frame % 13 === 0)
          for (const c of cars) {
            const v = c.getPosition();
            assert(
              Math.abs(Math.hypot(v.x - ride.cx, v.y - ride.hubY, v.z - ride.cz) - ride.r) < 0.0001,
            );
            assert(c.up.y > 0.99999, mode + ' tilted gondola');
          }
      }
      console.log(
        id,
        mode,
        rider ? 'seated' : 'on foot',
        'maximum error',
        +(max * 100).toFixed(3),
        'cm',
      );
      assert(max < (rider ? 0.01 : 0.07), mode + ' gondola drift');
      pieces.update(RIDE.duration, dt, step, false, [RIDE_ST.DONE, 1]);
      assert(!audible);
      assert(Math.abs(cars[0].getPosition().y - (ride.hubY - ride.r)) < 0.0001);
    }
    pieces.dispose();
    assert(!app.root.findByName('ferris-spin'));
  }
}
