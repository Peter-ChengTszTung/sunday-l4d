// Automated DressingKit Review Sheet generator.
// Launches headless Chromium against `/tools/level.html?dress=<id>`, captures eye-level room views
// and a cutaway top-down view, writing a self-contained HTML contact sheet.
// Usage: npx tsx scripts/render-dressing.ts <kitId> [--url http://localhost:3000] [--out docs/reviews/dress-<id>.html]
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { TILE } from '../shared/constants';
import { DRESSING_KITS } from '../client/src/dressing/index';
import { launchChromium } from './cdp';

const args = process.argv.slice(2);
const kitId = args.find((a) => !a.startsWith('--'));
const flag = (name: string, def: string) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
};

if (!kitId || !DRESSING_KITS.has(kitId)) {
  console.error(
    `Usage: tsx scripts/render-dressing.ts <kitId> [--url http://localhost:3000] [--out path.html]`,
  );
  console.error(`Available dressing kits: ${[...DRESSING_KITS.keys()].join(', ')}`);
  process.exit(1);
}

const baseUrl = flag('--url', 'http://localhost:3000');
const outPath = flag('--out', `docs/reviews/dress-${kitId}.html`);
const cx = 10 * TILE;
const cz = 9 * TILE;

const page = await launchChromium(720, 450);
try {
  await page.goto(`${baseUrl}/tools/level.html?dress=${encodeURIComponent(kitId)}`);
  await page.eval(`(async () => {
    for (let i = 0; i < 400 && !window.__level; i++) await new Promise(r => setTimeout(r, 50));
    if (!window.__level) throw new Error('window.__level did not initialize');
    await window.__level.set({ ui: false, fog: false, markers: false, doors: 'open' });
  })()`);

  const shots: { title: string; dataUri: string }[] = [];
  const snap = async (
    title: string,
    x: number,
    y: number,
    z: number,
    tx = cx,
    ty = 1.4,
    tz = cz,
  ) => {
    const dx = tx - x,
      dy = ty - y,
      dz = tz - z;
    const horiz = Math.hypot(dx, dz) || 1e-6;
    const yaw = (Math.atan2(-dx, -dz) * 180) / Math.PI;
    const pitch = (Math.atan2(dy, horiz) * 180) / Math.PI;
    await page.eval(
      `window.__level.goto(${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)}, ${yaw.toFixed(1)}, ${pitch.toFixed(1)})`,
    );
    const png = await page.screenshot();
    shots.push({ title, dataUri: `data:image/png;base64,${png.toString('base64')}` });
  };

  await snap('Eye-level Corner A', 5 * TILE, 1.8, 5 * TILE, 14 * TILE, 1.3, 12 * TILE);
  await snap('Eye-level Corner B', 15 * TILE, 1.8, 13 * TILE, 5 * TILE, 1.3, 5 * TILE);
  await page.eval(`window.__level.set({ cutaway: true, storey: 0 })`);
  await snap('Cutaway Overview', cx, 18, cz + 3, cx, 0, cz);

  const html = `<!doctype html>
<html><head><meta charset="utf-8"><title>Dressing Kit Review: ${kitId}</title>
<style>
  body { margin: 24px; background: #14111f; color: #f4eefc; font-family: system-ui, sans-serif; }
  h1 { margin: 0 0 6px; font-size: 20px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(400px, 1fr)); gap: 14px; }
  figure { margin: 0; background: #1f1a30; border: 1px solid #352e52; border-radius: 8px; overflow: hidden; }
  img { width: 100%; display: block; }
  figcaption { padding: 8px 12px; font-size: 13px; color: #e6dff2; }
</style></head><body>
  <h1>Dressing Kit Review: <code>${kitId}</code></h1>
  <div class="grid">${shots.map((s) => `<figure><img src="${s.dataUri}"><figcaption>${s.title}</figcaption></figure>`).join('')}</div>
</body></html>`;

  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, html);
  console.log(`Wrote ${shots.length} views to ${outPath}`);
} finally {
  await page.close();
}
