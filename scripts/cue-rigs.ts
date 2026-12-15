// Replay live, rewind and join-in-progress snapshots through both builders.
// Test the real render hierarchy as well as the events that reach each mixer.
import assert from 'node:assert/strict';
import { Entity } from 'playcanvas';
import { CHAPTERS, getLevel } from '../shared/chapters';
import { anchor, cueAnchor } from '../client/src/cue-anchor';
import { RIDE_ST } from '../shared/quests';

await import('./headless');
for (const { index, id } of CHAPTERS) {
  const L = getLevel(index),
    { def } = L;
  for (const [step, s] of def.steps.entries()) {
    const match = cueAnchor(def, s);
    if (!match || match.cue === 'ferris') continue;
    const both = [];
    for (const classic of [true, false]) {
      const { app } = classic
        ? await import('../client/src/classic/gfx')
        : await import('../client/src/gfx');
      const { buildSetPieces } = classic
        ? await import('../client/src/classic/setpieces')
        : await import('../client/src/setpieces');
      let y = 0;
      const heard: (number | string)[][] = [];
      const tap =
        (name: string) =>
        (x: number, z: number, ...rest: number[]) =>
          heard.push([name, x, y, z, ...rest]);
      const sound = {
        at(height: number) {
          y = height;
          return sound;
        },
        tramPower: tap('power'),
        tramBell: tap('bell'),
        liftFault: tap('fault'),
        liftDing: tap('floor'),
        organ: tap('music'),
        ferris: () => {},
      };
      const float = new Entity('carrier');
      app.root.addChild(float);
      const pieces = buildSetPieces(L, sound as never, { burst: () => {} } as never, {
        obstacle: (n) => {
          assert.equal(n, def.doors.find((d) => d.look === 'float')?.id);
          return float;
        },
      });
      const dt = 1 / 30,
        duration = s.hold!;
      let t = 0;
      const tick = (i: number, remaining = -1) =>
        pieces.update((t += dt), dt, i, remaining >= 0, [RIDE_ST.IDLE, 0], remaining);
      // A join just past a hold should install the result silently.
      tick(step + 1);
      assert.equal(heard.length, 0);
      tick(step - 1);
      tick(step);
      const direction: number[] = [];
      for (let round = 0; round < 2; round++) {
        const start = heard.length;
        const seconds = round ? duration : Math.floor(duration * 0.39);
        for (let k = 0; k < seconds * 30; k++) {
          tick(step, Math.ceil(seconds - k * dt));
          if (k % 30 === 0 && match.cue === 'carousel') {
            const drum = app.root.findByName(classic ? 'carousel-cue' : 'carousel-drive')!;
            const forward = drum.forward;
            direction.push(forward.x, forward.z);
          }
        }
        tick(step + 1);
        tick(step + 1);
        const replay = heard.slice(start);
        switch (match.cue) {
          case 'lift':
            assert.deepEqual(
              replay.map((e) => e[0]),
              round ? ['floor', 'floor', 'floor', 'fault'] : ['floor', 'fault'],
            );
            break;
          case 'carousel':
            assert.equal(replay[0][4], (duration - seconds) * 4);
            assert.equal(replay.at(-1)![4], duration * 4 - 1);
            assert.equal(replay.length, seconds * 4);
            break;
          case 'tram':
          case 'monorail': {
            const { x, z, base } = anchor(match.prop);
            assert.deepEqual(replay[0], ['power', x, base, z]);
            assert(replay.length > 3 && replay.slice(1).every((e) => e[0] === 'bell'));
            break;
          }
          case 'float': {
            const frame = app.root.findByName('float-cue')!;
            assert.equal(frame.parent, float);
            assert(frame.children.length >= 2);
            for (const z of [58, 64, 70, 58]) {
              float.setPosition(400, 4.2, z);
              tick(step + 1);
              assert.equal(frame.getPosition().z, z);
            }
            break;
          }
        }
        tick(step - 1);
      }
      pieces.dispose();
      float.destroy();
      assert(!app.root.findByName('setpieces'));
      both.push({ heard, direction });
    }
    assert.deepEqual(both[0], both[1]);
    console.log(id, match.cue, both[0].heard.length, 'matched audio events');
  }
}
