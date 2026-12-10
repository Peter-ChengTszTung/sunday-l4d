// Automated Building Prefab Review Sheet generator.
// Launches headless Chromium against `/tools/level.html?prefab=<id>`, captures exterior 3/4 view,
// per-storey cutaways, and all compatible skin variants, writing a self-contained HTML review board.
// Usage: npx tsx scripts/render-prefab.ts <prefabId> [--url http://localhost:3000] [--out docs/reviews/prefab-<id>.html]
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { STOREY, TILE } from '../shared/constants';
import { PREFABS } from '../shared/prefabs';
import { launchChromium } from './cdp';

const args = process.argv.slice(2);
const prefabId = args.find((a) => !a.startsWith('--'));
const flag = (name: string, def: string) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
};

if (!prefabId || !PREFABS.has(prefabId)) {
  console.error(
    `Usage: tsx scripts/render-prefab.ts <prefabId> [--url http://localhost:3000] [--out path.html]`,
  );
  console.error(`Available prefabs: ${[...PREFABS.keys()].join(', ')}`);
  process.exit(1);
}

const prefab = PREFABS.get(prefabId)!;
const baseUrl = flag('--url', 'http://localhost:3000');
const outPath = flag('--out', `docs/reviews/prefab-${prefabId}.html`);
const skins = prefab.skins?.length ? prefab.skins : [prefab.defaultSkin];
const PAD = 6;
const cx = (PAD + prefab.w / 2) * TILE;
const cz = (PAD + prefab.d / 2) * TILE;
const rad = Math.max(prefab.w, prefab.d) * TILE * 0.95;

const page = await launchChromium(720, 450);
try {
  await page.goto(`${baseUrl}/tools/level.html?prefab=${encodeURIComponent(prefabId)}`);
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
    ty = prefab.storeys * STOREY * 0.45,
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

  // Exterior 3/4 views (dead-center on building)
  await snap(
    `Exterior Front 3/4 (${prefab.defaultSkin})`,
    cx - rad * 0.72,
    prefab.storeys * STOREY + 7,
    cz - rad * 0.82,
  );
  await snap(
    `Exterior Rear 3/4 (${prefab.defaultSkin})`,
    cx + rad * 0.72,
    prefab.storeys * STOREY + 7,
    cz + rad * 0.82,
  );

  // Per-storey cutaways
  for (let lv = 0; lv < prefab.storeys; lv++) {
    await page.eval(`window.__level.set({ cutaway: true, storey: ${lv} })`);
    await snap(`Cutaway Storey ${lv}`, cx, lv * STOREY + rad * 1.15, cz + 4, cx, lv * STOREY, cz);
  }
  await page.eval(`window.__level.set({ cutaway: false })`);

  // Skin variants
  for (const skin of skins) {
    if (skin === prefab.defaultSkin) continue;
    await page.eval(
      `window.__level.loadPrefab(${JSON.stringify(prefabId)}, ${JSON.stringify(skin)}, 0, 4)`,
    );
    await page.eval(`window.__level.set({ ui: false, fog: false, markers: false, doors: 'open' })`);
    await snap(`Skin: ${skin}`, cx - rad * 0.72, prefab.storeys * STOREY + 7, cz - rad * 0.82);
  }

  const html = `<!doctype html>
<html><head><meta charset="utf-8"><title>Prefab Review: ${prefabId}</title>
<style>
  body { margin: 24px; background: #14111f; color: #f4eefc; font-family: system-ui, sans-serif; }
  h1 { margin: 0 0 6px; font-size: 20px; }
  .meta { color: #b9a6ee; font-size: 13px; margin-bottom: 18px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(400px, 1fr)); gap: 14px; }
  figure { margin: 0; background: #1f1a30; border: 1px solid #352e52; border-radius: 8px; overflow: hidden; }
  img { width: 100%; display: block; }
  figcaption { padding: 8px 12px; font-size: 13px; color: #e6dff2; }
</style></head><body>
  <h1>Building Prefab Review: <code>${prefabId}</code></h1>
  <div class="meta">Size: ${prefab.w} × ${prefab.d} tiles · Storeys: ${prefab.storeys} · Rooms: ${prefab.rooms.map((r) => r.id).join(', ')} · Skins: ${skins.join(', ')}</div>
  <div class="grid">${shots.map((s) => `<figure><img src="${s.dataUri}"><figcaption>${s.title}</figcaption></figure>`).join('')}</div>
</body></html>`;

  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, html);
  console.log(`Wrote ${shots.length} views to ${outPath}`);
} finally {
  await page.close();
}
