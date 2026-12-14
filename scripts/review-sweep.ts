// Whole-map visual review sweep (client/tools/level-sweep.ts plans it; the map-review skill runs the review).
//
// Capture: plans the sweep, renders every frame in GPU-backed headless Chrome through `/tools/level.html`, and writes
//   <out>/plan.json, <out>/<batch>/<frame>.png, one <out>/ledger-<batch>.json per batch (every verdict null) and
//   <out>/index.html (a contact board). Needs `npm run dev` running.
// Merge: reads every ledger back, checks each entry, writes <out>/defects.json and a contact board coloured by
//   verdict, prints the counts, and exits 1 while any frame is unreviewed or any entry is malformed.
//
// Usage:
//   npx tsx scripts/review-sweep.ts <chapterIndex> [--out dir] [--url http://localhost:3000] [--size 800x450]
//     [--grid 16] [--yaws 4] [--route 16] [--angles 2] [--sector 40] [--batch 90]
//     [--kinds subject,door,suspect] [--sectors L0-1-2,L0-2-2] [--no-suspects] [--plan-only] [--swiftshader] [--force]
//   npx tsx scripts/review-sweep.ts <chapterIndex> --merge [--out dir]
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CHAPTERS, getLevel } from '../shared/chapters';
import {
  buildSweep,
  DEFECT_CLASSES,
  FRAME_KINDS,
  SWEEP_DEFAULTS,
  type FrameKind,
  type LedgerFrame,
  type Suspect,
  type SweepOpts,
  type SweepPlan,
} from '../client/tools/level-sweep';
import { launchChromium } from './cdp';

const args = process.argv.slice(2);
const has = (f: string) => args.includes(f);
const flag = (f: string, def: string) => {
  const i = args.indexOf(f);
  return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : def;
};
const num = (f: string, def: number) => Number(flag(f, String(def))) || def;
const list = (f: string) =>
  flag(f, '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

const chIndex = Number(args.find((a) => /^\d+$/.test(a)) ?? -1);
if (!CHAPTERS[chIndex]) {
  console.error(
    'Usage: npx tsx scripts/review-sweep.ts <chapterIndex> [options] | --merge (see the header comment)',
  );
  process.exit(1);
}
const L = getLevel(chIndex);
const out = flag('--out', `docs/reviews/${L.def.id}-sweep`);
const ledgerFiles = () =>
  existsSync(out)
    ? readdirSync(out)
        .filter((f) => /^ledger-.*\.json$/.test(f))
        .sort()
    : [];
const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

function board(plan: SweepPlan, ledgers: Map<string, LedgerFrame[]>): string {
  const colour = { ok: '#3e7d4a', defects: '#d9534f', blind: '#8a6d3b' } as const;
  const sections = plan.batches
    .map((b) => {
      const frames = ledgers.get(b.id) ?? [];
      const figs = frames
        .map((f) => {
          const c = f.verdict ? colour[f.verdict] : '#352e52';
          const defects = f.defects
            .map(
              (d) => `<li><b>${d.severity} ${d.class}</b> ${esc(d.subject)}: ${esc(d.note)}</li>`,
            )
            .join('');
          return `<figure style="border-color:${c}"><img loading="lazy" src="${esc(f.image)}"><figcaption><b>${f.id}</b> · ${f.kind} · tile ${f.tile.join(',')} · step ${f.step}<br>${esc(f.subjects.slice(0, 3).join(' | '))}${f.subjects.length > 3 ? ` (+${f.subjects.length - 3})` : ''}${defects ? `<ul>${defects}</ul>` : ''}</figcaption></figure>`;
        })
        .join('');
      return `<h2 id="${b.id}">${b.id} · ${b.frames} frames · ${b.sectors.join(', ')}</h2><div class="grid">${figs}</div>`;
    })
    .join('');
  const c = plan.coverage;
  return `<!doctype html><html><head><meta charset="utf-8"><title>Sweep: ${esc(plan.id)}</title><style>
body{margin:20px;background:#14111f;color:#f4eefc;font-family:system-ui,sans-serif}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:10px}
figure{margin:0;background:#1f1a30;border:3px solid #352e52;border-radius:6px;overflow:hidden}
img{width:100%;display:block}figcaption{padding:6px 8px;font-size:12px}ul{margin:4px 0 0 16px;color:#ffb3b0}
h2{font-size:15px;margin:22px 0 8px;color:#b9a6ee}</style></head><body>
<h1>Review sweep: ${esc(plan.id)} — ${esc(plan.title)}</h1>
<p>${plan.frames.length} frames in ${plan.batches.length} batches · props ${c.propsSeen}/${c.props} seen (${c.propsTwoAngles} from 2+ bearings) · doors ${c.doorsSeen}/${c.doors} · walkable tiles near an eye ${c.walkableNearEye}/${c.walkable} · route ${c.routeMetres} m · suspects ${c.suspectsSeen}/${c.suspects}</p>
<p>${plan.batches.map((b) => `<a href="#${b.id}" style="color:#ffd43b">${b.id}</a>`).join(' ')}</p>
${sections}</body></html>`;
}

// ------------------------------------------------------------------ merge
if (has('--merge')) {
  const plan = JSON.parse(readFileSync(join(out, 'plan.json'), 'utf8')) as SweepPlan;
  const ledgers = new Map<string, LedgerFrame[]>();
  const problems: string[] = [];
  let total = 0,
    unreviewed = 0,
    blind = 0;
  const byClass = new Map<string, number>(),
    bySev = new Map<string, number>(),
    all: (LedgerFrame['defects'][number] & { frame: string; tile: number[] })[] = [];
  for (const file of ledgerFiles()) {
    const l = JSON.parse(readFileSync(join(out, file), 'utf8')) as {
      batch: string;
      frames: LedgerFrame[];
    };
    ledgers.set(l.batch, l.frames);
    for (const f of l.frames) {
      total++;
      if (f.verdict === null) unreviewed++;
      else if (f.verdict === 'blind') blind++;
      else if (f.verdict === 'defects' && !f.defects.length)
        problems.push(`${f.id}: verdict 'defects' with no defects`);
      else if (f.verdict === 'ok' && f.defects.length)
        problems.push(`${f.id}: verdict 'ok' with defects`);
      for (const d of f.defects) {
        if (!(DEFECT_CLASSES as readonly string[]).includes(d.class))
          problems.push(`${f.id}: unknown class '${d.class}'`);
        if (!['P0', 'P1', 'P2'].includes(d.severity))
          problems.push(`${f.id}: severity must be P0, P1 or P2`);
        if (!d.note || !d.fix) problems.push(`${f.id}: every defect needs a note and a fix`);
        byClass.set(d.class, (byClass.get(d.class) ?? 0) + 1);
        bySev.set(d.severity, (bySev.get(d.severity) ?? 0) + 1);
        all.push({ ...d, frame: f.id, tile: f.tile });
      }
    }
  }
  const order = { P0: 0, P1: 1, P2: 2 } as const;
  all.sort((a, b) => order[a.severity] - order[b.severity] || a.class.localeCompare(b.class));
  writeFileSync(join(out, 'defects.json'), JSON.stringify(all, null, 2));
  writeFileSync(join(out, 'index.html'), board(plan, ledgers));
  console.log(
    `${plan.id}: ${total} frames, ${total - unreviewed} reviewed, ${blind} blind, ${all.length} defects`,
  );
  console.log(`  by severity: ${[...bySev].map(([k, v]) => `${k} ${v}`).join(', ') || 'none'}`);
  console.log(
    `  by class:    ${
      [...byClass]
        .sort((a, b) => b[1] - a[1])
        .map(([k, v]) => `${k} ${v}`)
        .join(', ') || 'none'
    }`,
  );
  for (const p of problems) console.log(`  BAD ${p}`);
  if (unreviewed) {
    const batches = [...ledgers]
      .filter(([, fs]) => fs.some((f) => f.verdict === null))
      .map(([b]) => b);
    console.log(`  UNREVIEWED ${unreviewed} frame(s) in ${batches.join(', ')}`);
  }
  console.log(`  wrote ${join(out, 'defects.json')} and ${join(out, 'index.html')}`);
  process.exit(unreviewed || problems.length ? 1 : 0);
}

// ------------------------------------------------------------------ plan
const opts: Partial<SweepOpts> = {
  grid: num('--grid', SWEEP_DEFAULTS.grid),
  yaws: num('--yaws', SWEEP_DEFAULTS.yaws),
  route: num('--route', SWEEP_DEFAULTS.route),
  angles: num('--angles', SWEEP_DEFAULTS.angles),
  sector: num('--sector', SWEEP_DEFAULTS.sector),
  batch: num('--batch', SWEEP_DEFAULTS.batch),
  sectors: list('--sectors'),
  kinds: list('--kinds').filter((k): k is FrameKind => {
    if ((FRAME_KINDS as string[]).includes(k)) return true;
    console.error(`unknown kind '${k}' (${FRAME_KINDS.join(', ')})`);
    process.exit(1);
  }),
};
let suspects: Suspect[] = [];
if (!has('--no-suspects')) {
  try {
    const mod = (await import('../shared/validate-look')) as {
      findLookIssues?: (l: typeof L) => Suspect[];
    };
    suspects = mod.findLookIssues?.(L) ?? [];
  } catch {
    console.warn('(no shared/validate-look.ts yet: no suspect frames)');
  }
}
const plan = buildSweep(L, opts, suspects);
const c = plan.coverage;
console.log(
  `${plan.id}: ${plan.frames.length} frames in ${plan.batches.length} batches (${FRAME_KINDS.map((k) => `${k} ${plan.frames.filter((f) => f.kind === k).length}`).join(', ')})`,
);
console.log(
  `  coverage: props ${c.propsSeen}/${c.props} (${c.propsTwoAngles} from 2+ bearings), doors ${c.doorsSeen}/${c.doors}, walkable ${c.walkableNearEye}/${c.walkable}, route ${c.routeMetres} m, suspects ${c.suspectsSeen}/${c.suspects}`,
);

if (ledgerFiles().some((f) => readFileSync(join(out, f), 'utf8').includes('"verdict": "'))) {
  if (!has('--force')) {
    console.error(
      `${out} holds reviewed ledgers: pick a new --out (e.g. ${out}-r2) or pass --force to overwrite.`,
    );
    process.exit(1);
  }
}
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'plan.json'), JSON.stringify(plan, null, 1));
const ledgers = new Map<string, LedgerFrame[]>();
for (const b of plan.batches) {
  const frames: LedgerFrame[] = plan.frames
    .filter((f) => f.batch === b.id)
    .map((f) => ({
      id: f.id,
      kind: f.kind,
      image: `${b.id}/${f.id}.png`,
      tile: f.tile,
      step: f.step,
      subjects: f.subjects,
      verdict: null,
      defects: [],
    }));
  ledgers.set(b.id, frames);
  writeFileSync(
    join(out, `ledger-${b.id}.json`),
    JSON.stringify({ chapter: plan.id, batch: b.id, sectors: b.sectors, frames }, null, 2),
  );
}
writeFileSync(join(out, 'index.html'), board(plan, ledgers));
if (has('--plan-only')) {
  console.log(`  wrote the plan and ledgers to ${out} (no captures)`);
  process.exit(0);
}

// ------------------------------------------------------------------ capture
const url = flag('--url', 'http://localhost:3000');
try {
  await fetch(url);
} catch {
  console.error(`Nothing answers on ${url}: start \`npm run dev\` first.`);
  process.exit(1);
}
const [w, h] = flag('--size', '800x450').split('x').map(Number);
const page = await launchChromium(w || 800, h || 450, { gpu: !has('--swiftshader') });
const DEG = 180 / Math.PI;
try {
  await page.goto(`${url}/tools/level.html?ch=${chIndex}`);
  await page.eval(`(async () => {
    for (let i = 0; i < 600 && !window.__level; i++) await new Promise(r => setTimeout(r, 50));
    if (!window.__level) throw new Error('window.__level did not initialize');
    await window.__level.set({ ui: false, markers: false });
  })()`);
  let step = -1,
    fogOff = false,
    done = 0;
  const t0 = Date.now();
  for (const b of plan.batches) mkdirSync(join(out, b.id), { recursive: true });
  for (const f of plan.frames) {
    if (f.step !== step) {
      await page.eval(`window.__level.step(${f.step})`);
      step = f.step;
    }
    if ((f.kind === 'overview') !== fogOff) {
      fogOff = f.kind === 'overview';
      await page.eval(`window.__level.set({ fog: ${!fogOff} })`);
    }
    const p = f.pose;
    await page.eval(
      `window.__level.goto(${p.x}, ${p.y}, ${p.z}, ${p.yaw * DEG}, ${p.pitch * DEG})`,
    );
    writeFileSync(join(out, f.batch, `${f.id}.png`), await page.screenshot());
    if (++done % 100 === 0 || done === plan.frames.length)
      console.log(
        `  ${done}/${plan.frames.length} captured (${Math.round((Date.now() - t0) / 1000)} s)`,
      );
  }
} finally {
  await page.close();
}
console.log(
  `  wrote ${plan.frames.length} frames, ${plan.batches.length} ledgers and the board to ${out}`,
);
