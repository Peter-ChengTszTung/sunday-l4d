// Independent of browser tests. A discarded graph can be replaced again
// from the same snapshot after a failed allocation, without replaying cues.
import assert from 'node:assert/strict';
import { Entity } from 'playcanvas';
import { WEAPONS, FIRE, DROOLER, STOREY } from '../shared/constants';
import { HandMotion } from '../client/src/hand-motion';
import { Hazards } from '../client/src/hazards';
import { QuestState } from '../client/src/quest-state';
import { getLevel } from '../shared/chapters';
import { CARRY_ST, SPLIT_ST } from '../shared/quests';

function questMounts() {
  const level = getLevel(4);
  const split = level.def.steps.findIndex((s) => s.kind === 'split');
  assert(split >= 0);
  const cues: unknown[] = [];
  class View extends QuestState<never> {
    mount() {
      return this.changeStep(level, split);
    }
    protected showCarry(
      id: number,
      state: number,
      pid: number,
      x: number,
      z: number,
      y: number,
      cue: boolean,
    ) {
      cues.push([id, state, pid, x, z, y, cue]);
    }
    protected showSwitch() {
      cues.push('flash');
    }
    protected animateCar() {}
  }
  const make = () => new View({ puff() {}, poof() {}, burst() {} }, () => cues.push('pickup'));
  const old = make();
  assert(old.mount());
  old.sw(1, SPLIT_ST.LIVE, 7);
  old.carry(3, CARRY_ST.DROPPED, 7, 6, 8, STOREY);
  const data = old.capture();
  assert.deepEqual(cues, ['flash', 'pickup', [3, CARRY_ST.DROPPED, 7, 6, 8, STOREY, true]]);
  for (let attempt = 0; attempt < 2; attempt++) {
    const next = make();
    cues.length = 0;
    next.restore(data);
    assert(next.mount(), 'the current step needs its own meshes on a new graph');
    assert(!next.mount());
    assert.equal(next.swState(1), SPLIT_ST.LIVE);
    assert.deepEqual(next.capture(), data);
    assert.deepEqual(cues, [[3, CARRY_ST.DROPPED, 7, 6, 8, STOREY, false]]);
  }
}

class Rig extends HandMotion {
  protected readonly flash = new Entity();
  protected readonly guns = WEAPONS.map(() => ({ ent: new Entity(), muzzle: [0, 1, 2] as const }));
  setWeapon(i: number) {
    this.current = i;
    this.reload = 0;
    this.swap = 1;
  }
}
export function handoffContract() {
  questMounts();
  const a = new Rig(WEAPONS.map((w) => w.id));
  const b = new Rig(WEAPONS.map((w) => w.id));
  for (let i = 0; i < WEAPONS.length; i++) {
    a.setWeapon(i);
    a.setReload(0.64);
    a.toss();
    a.shove();
    a.setAim(true, false);
    a.visible = i % 2 === 0;
    const state = structuredClone(a.capture());
    b.restore(state);
    assert.deepEqual(b.capture(), state, WEAPONS[i].id);
  }
  const log: string[] = [];
  const drawing = () =>
    new Hazards({
      shell: () => new Entity(),
      dropShell: () => log.push('shell'),
      openFlame: (_, fresh) => {
        if (fresh) log.push('ignite');
      },
      drawGlob() {},
      drawPuddle() {},
      drawFlame() {},
      shake: () => log.push('rattle'),
      gooSplash: () => log.push('splash'),
    });
  const source = drawing();
  source.fire(1, 4, 8, 1, 2, STOREY);
  source.puddle(2, 5, 8, 1, 1.3, STOREY);
  source.lure(3, 8, 1, STOREY);
  source.glob(0, 0, 9, 8, 0.55, 0, STOREY);
  source.update(0.36);
  assert.deepEqual(log, ['ignite', 'rattle']);
  const state = structuredClone(source.capture());
  assert(!('ent' in state.rattles[0]));
  source.clear();
  const into = drawing();
  let impacts = 0;
  into.onSplat = (x, y, z) => {
    assert.deepEqual([x, y, z], [9, STOREY, 8]);
    impacts++;
  };
  for (let i = 0; i < 2; i++) {
    log.length = 0;
    into.restore(state);
    assert.deepEqual(into.capture(), state);
    assert(into.inFire(4, 8, STOREY) && !into.inFire(4, 8, 0));
    assert(into.inGoo(5, 8, STOREY) && !into.inGoo(5, 8, 0));
    into.update(0.01);
    assert.deepEqual(log, []);
    into.update(0.21);
    assert.deepEqual(log, ['splash', 'rattle']);
    assert.deepEqual(into.removePuddle(2), { x: 5, y: STOREY, z: 8 });
    assert.equal(into.removePuddle(2), null);
    into.update(2);
    assert.equal(into.inFire(4, 8, STOREY), false);
    assert.deepEqual(into.capture(), { globs: [], puddles: [], flames: [], rattles: [] });
    assert.deepEqual(log, ['splash', 'rattle', 'shell']);
  }
  assert.equal(impacts, 2);
  for (let i = 0; i < DROOLER.maxPuddles + 1; i++) into.puddle(i, 0, 0, 1, 2);
  for (let i = 0; i < FIRE.max + 1; i++) into.fire(i, 0, 0, 1, 2);
  assert.equal(into.capture().puddles.length, DROOLER.maxPuddles);
  assert.equal(into.capture().flames.length, FIRE.max);
  assert.equal(into.removePuddle(0), null);
  assert.equal(into.removeFire(0), null);
  assert.deepEqual(into.removeFire(1), { x: 0, y: 0, z: 0 });
}
