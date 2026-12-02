// Testing Room scenarios, headless (docs/testing-room.md). Runs every scenario in scripts/scenarios/*.ts (each file
// default-exports one scenario or an array) in its own fresh Testing Room: no network, Math.random seeded, fixed steps.
//   npm run test:scenarios                   all of them
//   npm run test:scenarios -- NAME [NAME...]  just these (a name, or a prefix ending in *: 'snatcher*')
//   npm run test:scenarios -- --list         list them
//   SEED=7 npm run test:scenarios            every scenario at that Math.random seed instead of its own (default 1)
// Exit code 1 if any fails.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { T, ScenarioFail, seeded, type Scenario } from './scenarios/kit';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'scenarios');
const argv = process.argv.slice(2);
const list = argv.includes('--list');
const want = argv.filter((a) => !a.startsWith('--'));
const SEED = process.env.SEED ? Number(process.env.SEED) : NaN;
if (process.env.SEED && !Number.isFinite(SEED)) {
  console.error(`SEED=${process.env.SEED} is not a number`);
  process.exit(1);
}

const all: { s: Scenario; file: string }[] = [];
for (const f of fs
  .readdirSync(DIR)
  .filter((f) => f.endsWith('.ts') && f !== 'kit.ts')
  .sort()) {
  const mod = await import(pathToFileURL(path.join(DIR, f)).href);
  const got = mod.default as Scenario | Scenario[] | undefined;
  if (!got) {
    console.error(`${f}: no default export`);
    process.exit(1);
  }
  for (const s of Array.isArray(got) ? got : [got]) all.push({ s, file: f });
}
const names = new Set<string>();
for (const { s, file } of all) {
  if (names.has(s.name)) {
    console.error(`duplicate scenario name ${s.name} (${file})`);
    process.exit(1);
  }
  names.add(s.name);
}
const match = (n: string) =>
  !want.length || want.some((w) => (w.endsWith('*') ? n.startsWith(w.slice(0, -1)) : n === w));
const picked = all.filter(({ s }) => match(s.name));
if (list) {
  for (const { s, file } of all) console.log(`${s.name.padEnd(28)} ${file.padEnd(18)} ${s.about}`);
  process.exit(0);
}
if (!picked.length) {
  console.error(`no scenario matches ${want.join(' ')} (--list shows them)`);
  process.exit(1);
}

const realRandom = Math.random;
let failed = 0;
for (const { s } of picked) {
  Math.random = seeded(Number.isFinite(SEED) ? SEED : (s.seed ?? 1));
  const t0 = performance.now();
  let t: T | null = null;
  try {
    t = new T();
    s.run(t);
    console.log(
      `ok   ${s.name} (${((performance.now() - t0) / 1000).toFixed(2)} s, ${t.time.toFixed(1)} s game)${t.notes.length ? `\n       ${t.notes.join('\n       ')}` : ''}`,
    );
  } catch (e) {
    failed++;
    const msg = e instanceof ScenarioFail ? e.message : ((e as Error).stack ?? String(e));
    console.log(
      `FAIL ${s.name}: ${msg}${t?.notes.length ? `\n       ${t.notes.join('\n       ')}` : ''}`,
    );
  } finally {
    Math.random = realRandom;
  }
}
console.log(
  (failed
    ? `${failed} of ${picked.length} scenario(s) failed`
    : `All ${picked.length} scenario(s) passed`) + (Number.isFinite(SEED) ? ` (SEED=${SEED})` : ''),
);
process.exit(failed ? 1 : 0);
