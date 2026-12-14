// Exercise actual server cue IDs without a graphics device. Compare effects
// triggered ahead of a snapshot with those targeting an active rig.
import assert from 'node:assert/strict';
import { BossCues } from '../client/src/boss-cues';
import { BFX, BPART } from '../shared/bosses';
import { DROOLER, ZT, ZTYPES } from '../shared/constants';
import type { V3 } from '../client/src/shots';

const self = 17,
  other = 21,
  zombie = 83;
function scene(present: boolean) {
  const events: [string, unknown[]][] = [];
  const emit =
    (name: string) =>
    (...args: unknown[]) => {
      events.push([name, structuredClone(args)]);
    };
  const fx = {
    burst: emit('burst'),
    poof: emit('poof'),
    streak: emit('streak'),
    puff: emit('puff'),
    featherPuff: emit('featherPuff'),
  };
  const actor = {
    x: 10,
    y: 4.2,
    z: 7,
    ry: Math.PI / 2,
    type: ZT.SNACKER,
    chibi: { slamT: 0, hopT: 0 },
    rollOff: undefined as [number, number] | undefined,
  };
  return {
    events,
    emit,
    fx,
    actor,
    zeds: new Map(present ? [[zombie, actor]] : []),
    mates: new Map([[other, { x: 8, y: 4.2, z: 5 }]]),
  };
}
class Signals extends BossCues<ReturnType<typeof scene>> {
  constructor(present: boolean) {
    super(scene(present));
    this.myId = self;
  }
  readonly reaction = { flash: 0.1, ramp: 0.8 };
  readonly dress = new Map([[zombie, this.reaction]]);
  dressOf(id: number) {
    return this.d.zeds.has(id) ? this.dress.get(id) : undefined;
  }
  gust = this.d.emit('gust');
  popBubble = this.d.emit('bubble');
  pulse = this.d.emit('pulse');
  wave = this.d.emit('wave');
  fly = this.d.emit('fly');
  cone = this.d.emit('cone');
  endCone = this.d.emit('endCone');
  tuck = this.d.emit('tuck');
  untuck = this.d.emit('untuck');
  get actor() {
    return this.d.actor;
  }
  get events() {
    return this.d.events;
  }
  get patient() {
    return { inside: this.inside, flash: this.gutFlash, gut: this.gutBreak };
  }
  get status() {
    return {
      acid: this.acidTo,
      hold: this.acidHold,
      knockdown: this.dazed.get(other),
      pull: this.pulls.get(self),
      arriving: this.arriving.get(zombie),
    };
  }
}
export function checkBossReactions() {
  const position: [number, number, number] = [11, 4.2, 8];
  for (const [name, cue] of Object.entries(BFX)) {
    for (const attached of [false, true]) {
      const p = new Signals(attached);
      p.fx(zombie, cue, ...position, self, 0.5);
      if (attached) {
        // Some signals intentionally only reset the current pose.
        assert(
          p.events.length || p.reaction.flash !== 0.1 || p.reaction.ramp !== 0.8,
          name + ' did nothing',
        );
      }
      for (const [kind, values] of p.events) {
        for (const value of values) {
          if (typeof value === 'object')
            for (const n of Object.values(value as V3))
              assert(Number.isFinite(n), name + ' ' + kind);
          if (typeof value === 'number') assert(Number.isFinite(value), name + ' ' + kind);
        }
      }
      if (cue === BFX.BELL_SLAM) {
        assert.equal(p.actor.chibi.slamT, attached ? 0.45 : 0);
        assert.deepEqual(p.events[0], ['wave', [...position, self, 0.5]]);
      }
      if (cue === BFX.SNORE_OFF)
        assert.deepEqual(p.actor.rollOff, attached ? [0.5, self] : undefined);
      if (cue === BFX.SNORE_EXHALE)
        assert.deepEqual(p.events[0], ['gust', [zombie, ...position, 0.5, self]]);
      if (cue === BFX.SHEEP_HOP) assert.equal(p.actor.chibi.hopT, attached ? 0.45 : 0);
      if (cue === BFX.BUBBLE_POP)
        assert.deepEqual(p.events[0], ['bubble', [{ x: 11, y: 4.2, z: 8 }]]);
      if (cue === BFX.SHEET_THROW) {
        const scale = ZTYPES[ZT.SNACKER].scale;
        const from = attached ? [10 - 0.3 * scale, 4.2 + 1.25 * scale, 7] : [11, 6.2, 8];
        assert.deepEqual(p.events[0], [
          'fly',
          [false, ...from, 11, position[1] + 1.1, 8, 0.5, 1.1],
        ]);
      }
    }
  }
  const p = new Signals(true);
  p.arrive(ZT.SNACKER, zombie);
  assert.equal(p.status.arriving, ZT.SNACKER);
  p.fx(zombie, BFX.SWALLOW, ...position, other, 0);
  assert.equal(p.patient.inside, 0);
  p.fx(zombie, BFX.SWALLOW, ...position, self, 0);
  p.fx(zombie, BFX.BELLY_HIT, ...position, self, 0.6);
  assert.deepEqual(p.patient, { inside: zombie, flash: 1, gut: 0.6 });
  p.fx(zombie, BFX.SPIT, ...position, self, 1);
  assert.equal(p.patient.inside, 0);
  assert.equal(p.patient.flash, 0);
  p.reaction.flash = 0;
  p.localHit({ id: zombie, type: ZT.BELL }, BPART.CLAPPER, { x: 10, y: 4.8, z: 5 });
  assert(p.reaction.flash > 0);
  p.knockdown(other, 3);
  p.pull(self, 7, 8, 4, 1);
  p.sizzle(other, 1);
  assert.equal(p.status.acid, 0);
  p.sizzle(self, 0.5);
  assert.equal(p.status.acid, 0.625);
  assert.equal(p.status.hold, DROOLER.tick + 0.25);
  assert.equal(p.status.knockdown, 3);
  assert.deepEqual(p.status.pull, { x: 7, z: 8, t: 1 });
  p.knockdown(other, 0);
  p.pull(self, 0, 0, 0, 0);
  assert.equal(p.status.knockdown, undefined);
  assert.equal(p.status.pull, undefined);
}
