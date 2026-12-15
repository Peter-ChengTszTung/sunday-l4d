// Fixed-frame stress and shared-window stress answer different questions.
// Each sample in a joint window belongs to a distinct player and render graph.
import assert from 'node:assert/strict';
import type { Sample } from '../live-benchmark';

export const jointMs = 15000;
export const enduranceWindows = 12;
export const intervalName = (i: number) => 'fight-' + String(i + 1).padStart(2, '0');
export const squadScene = (scene: string) =>
  ['stress', 'party', 'skirmish', 'joint', 'endurance'].includes(scene);

/** Consecutive windows of the same fight. Never score disconnected
 * samples, a quiet tail after the ammo ran out, or several warm starts. */
type CombatInterval = Pick<Sample, 'name' | 'ms' | 'startEpochMs' | 'events' | 'snapshots'> & {
  data: Record<string, { median: number }>;
};
export function continuousFight(samples: readonly CombatInterval[]) {
  assert.equal(samples.length, enduranceWindows, 'incomplete endurance trial');
  let stop = 0;
  let measured = 0;
  for (const [i, s] of samples.entries()) {
    assert.equal(s.name, intervalName(i));
    assert(s.ms >= jointMs && s.ms < jointMs + 1500, 'truncated or stalled ' + s.name);
    assert(
      s.events.shot &&
        s.events.zdie &&
        s.snapshots >= (8 * jointMs) / 1000 &&
        s.data.population?.median >= 15,
      'lost sustained action on ' + s.name,
    );
    if (i) assert(s.startEpochMs >= stop - 1 && s.startEpochMs - stop < 1000, 'gap on ' + s.name);
    measured += s.ms;
    stop = s.startEpochMs + s.ms;
  }
  const coverage = measured / (stop - samples[0].startEpochMs);
  assert(coverage >= 0.99, 'less than 99% of the uninterrupted fight sampled');
  return { measured, coverage };
}
export const clientName = (i: number, mode: string) => 'seat-' + (i + 1) + '-' + mode;

export function commonWindow(lineup: readonly string[], samples: readonly Sample[]) {
  assert.equal(lineup.length, 4);
  assert.equal(samples.length, 4);
  for (const [i, s] of samples.entries()) {
    assert.equal(s.name, clientName(i, lineup[i]));
    assert(s.ms >= jointMs && s.ms < jointMs + 1500, 'truncated or stalled ' + s.name);
    assert(
      s.events.shot > 0 && s.snapshots > 0 && s.data.population.median >= 15,
      'no sustained action on ' + s.name,
    );
  }
  const start = Math.max(...samples.map((s) => s.startEpochMs));
  const stop = Math.min(...samples.map((s) => s.startEpochMs + s.ms));
  const overlap = stop - start;
  assert(overlap >= 0.95 * jointMs, 'only ' + overlap + ' ms shared between four cameras');
  return { start, stop, overlap };
}
