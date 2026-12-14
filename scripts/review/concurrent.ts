// Fixed-frame stress and shared-window stress answer different questions.
// Each sample in a joint window belongs to a distinct player and render graph.
import assert from 'node:assert/strict';
import type { Sample } from '../live-benchmark';

export const jointMs = 15000;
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
