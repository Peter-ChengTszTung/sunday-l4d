// Render the real inventory in headless PlayCanvas. Counts are obtained
// after the room, neighbour and wall-clearance tests, before PVS and LOD.
import { mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { chapterCount, getLevel } from '../shared/chapters';
import type { DetailSample } from '../client/src/dressing';
import { TESTROOM_CH } from '../shared/testroom';
await import('./headless');
const { buildWorld } = await import('../client/src/world');
const folder = 'docs/reviews/realism';
const samples: (DetailSample & { ch: number })[] = [];
const counts = new Map<string, { batch: number; shared: number; total: number; plain: number }>();
const summary = [];
const walls = process.argv.includes('--walls');
const target = process.argv
  .slice(2)
  .filter((s) => /^\d+$/.test(s))
  .map(Number);
for (const ch of target.length
  ? target
  : [...Array.from({ length: chapterCount() }, (_, k) => k), TESTROOM_CH]) {
  const l = getLevel(ch);
  const start = samples.length;
  const world = buildWorld(l, (s) => {
    if ((s.mount != null) !== walls) return;
    const { id, models, batch, x, y, z, yaw } = s;
    assert([x, y, z, yaw, batch].every(Number.isFinite), 'invalid position or batch in ' + id);
    samples.push({ ch, ...s });
    const a = counts.get(id) ?? { batch: 0, shared: 0, total: 0, plain: 0 };
    a.total++;
    a.batch += batch;
    if (models.length) a.shared++;
    else a.plain++;
    counts.set(id, a);
  });
  const n = samples.length - start;
  const unique = samples.slice(start).filter((s) => s.models.length).length;
  console.log(l.def.id, n, 'pieces,', unique, 'with linked blueprints');
  const { ms, ...totals } = world.dressing;
  summary.push({ ch, chapter: l.def.id, count: n, custom: unique, totals });
  await world.cull.ready;
  world.dispose();
  globalThis.gc?.();
}
mkdirSync(folder, { recursive: true });
const byFrequency = Array.from(counts).sort(
  ([, a], [, b]) => b.plain - a.plain || b.total - a.total,
);
const file =
  folder + (walls ? '/walls' : '/survey') + (target.length ? '-' + target.join('-') : '') + '.json';
writeFileSync(
  file,
  JSON.stringify({ summary, counts: Object.fromEntries(byFrequency), samples }, null, 1) + '\n',
);
console.log(samples.length, 'observations of', counts.size, 'designs in', file);
console.log(
  'Static only',
  byFrequency
    .filter(([, v]) => v.plain > 0)
    .map(([k, v]) => k + '=' + v.plain)
    .join(' '),
);
