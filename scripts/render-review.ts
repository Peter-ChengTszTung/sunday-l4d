// Automated Map Review Pack generator.
// Drives `/tools/level.html?ch=<index>` via headless Chromium, captures all key shots (eye + raised),
// embeds the `validateChapter` report and metrics, and writes a self-contained HTML review board.
// Usage: npx tsx scripts/render-review.ts <chapterIndex> [--url http://localhost:3000] [--max 16] [--out docs/reviews/ch.html]
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { CHAPTERS, getLevel } from '../shared/chapters';
import { validateChapter } from '../shared/validate';
import { launchChromium } from './cdp';

const args = process.argv.slice(2);
const chArg = args.find((a) => !a.startsWith('--'));
const flag = (name: string, def: string) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
};

const chIndex = chArg !== undefined ? Number(chArg) : -1;
if (!Number.isInteger(chIndex) || !CHAPTERS[chIndex]) {
  console.error(
    `Usage: tsx scripts/render-review.ts <chapterIndex> [--url http://localhost:3000] [--max 16] [--out path.html]`,
  );
  console.error(`Valid indices: 0..${CHAPTERS.length - 1}`);
  process.exit(1);
}

const L = getLevel(chIndex);
const report = validateChapter(L);
const baseUrl = flag('--url', 'http://localhost:3000');
const fromIdx = Math.max(0, Number(flag('--from', '0')) || 0);
const maxShots = Math.max(1, Number(flag('--max', '16')) || 16);
const outPath = flag('--out', `docs/reviews/${L.def.id}-review.html`);

const page = await launchChromium(800, 450);
try {
  await page.goto(`${baseUrl}/tools/level.html?ch=${chIndex}`);
  await page.eval(`(async () => {
    for (let i = 0; i < 400 && !window.__level; i++) await new Promise(r => setTimeout(r, 50));
    if (!window.__level) throw new Error('window.__level did not initialize');
    await window.__level.set({ ui: false, markers: false });
  })()`);

  const shotList =
    await page.eval<{ index: number; name: string; kind: string; step: number }[]>(
      `window.__level.shots()`,
    );
  const picks = shotList.slice(fromIdx, fromIdx + maxShots);
  const captures: { title: string; dataUri: string }[] = [];

  for (const s of picks) {
    await page.eval(`window.__level.shot(${s.index}, false)`);
    const png = await page.screenshot();
    captures.push({
      title: `#${s.index} · ${s.name} (step ${s.step})`,
      dataUri: `data:image/png;base64,${png.toString('base64')}`,
    });
  }

  const statusColor = report.errors.length
    ? '#ff5a5a'
    : report.warnings.length
      ? '#ffd43b'
      : '#7ddc6a';
  const html = `<!doctype html>
<html><head><meta charset="utf-8"><title>Map Review: ${L.def.id}</title>
<style>
  body { margin: 24px; background: #14111f; color: #f4eefc; font-family: system-ui, sans-serif; }
  h1 { margin: 0 0 6px; font-size: 20px; }
  .meta { color: #b9a6ee; font-size: 13px; margin-bottom: 14px; }
  .badge { display: inline-block; padding: 2px 8px; border-radius: 999px; font-weight: 700; font-size: 12px; color: #14111f; background: ${statusColor}; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(380px, 1fr)); gap: 14px; margin-top: 16px; }
  figure { margin: 0; background: #1f1a30; border: 1px solid #352e52; border-radius: 8px; overflow: hidden; }
  img { width: 100%; display: block; }
  figcaption { padding: 8px 12px; font-size: 13px; color: #e6dff2; }
  ul { margin: 8px 0 0 18px; color: #ffd43b; font-size: 12px; }
</style></head><body>
  <h1>Map Review Pack: <code>${L.def.id}</code> — ${L.def.title} (${L.def.subtitle})</h1>
  <div class="meta">
    <span class="badge">${report.errors.length} errors · ${report.warnings.length} warnings</span>
    &nbsp; Size: ${report.stats.size} · Path: ${report.stats.pathMetres} m · Est: ${report.stats.estMinutes[0]}–${report.stats.estMinutes[1]} min · Checkpoints: ${report.stats.checkpoints} · Doors: ${report.stats.doors}
  </div>
  ${report.errors.length ? `<ul>${report.errors.map((e) => `<li style="color:#ff5a5a">${e}</li>`).join('')}</ul>` : ''}
  <div class="grid">${captures.map((c) => `<figure><img src="${c.dataUri}"><figcaption>${c.title}</figcaption></figure>`).join('')}</div>
</body></html>`;

  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, html);
  console.log(`Wrote ${captures.length} shots to ${outPath}`);
} finally {
  await page.close();
}
