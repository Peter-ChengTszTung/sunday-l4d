// Automated Prop Blueprint Review Contact Sheet generator.
// Launches headless Chromium against the dev server's `/tools/level.html?bp=<id>`,
// captures 4 turntable angles + day/night lighting + all skin variants, and writes a self-contained HTML review board.
// Usage: npx tsx scripts/render-prop.ts <blueprintId> [--url http://localhost:3000] [--out docs/reviews/prop-<id>.html]
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { PROP_SIZE, PROP_TOP } from '../shared/level';
import { BLUEPRINTS, evalBlueprint } from '../client/src/blueprints';
import { launchChromium } from './cdp';

const args = process.argv.slice(2);
const bpId = args.find((a) => !a.startsWith('--'));
const flag = (name: string, def: string) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
};

if (!bpId || !BLUEPRINTS.has(bpId)) {
  console.error(
    `Usage: tsx scripts/render-prop.ts <blueprintId> [--url http://localhost:3000] [--out path.html]`,
  );
  console.error(`Available blueprints: ${[...BLUEPRINTS.keys()].join(', ')}`);
  process.exit(1);
}

const bp = BLUEPRINTS.get(bpId)!;
const baseUrl = flag('--url', 'http://localhost:3000');
const outPath = flag('--out', `docs/reviews/prop-${bpId}.html`);
const propType = bp.types[0];
const skins = ['default', ...Object.keys(bp.skins ?? {})];
const ev = evalBlueprint(bp, {
  propType,
  propLen: (PROP_SIZE[propType].min ?? PROP_SIZE[propType].len) * 2,
});
const cx = 11,
  cz = 11,
  cy = Math.max(0.8, ev.aabb.max[1] * 0.55);
const rad = Math.max(
  3.6,
  Math.hypot(ev.aabb.max[0] - ev.aabb.min[0], ev.aabb.max[2] - ev.aabb.min[2]) * 1.15,
);

const page = await launchChromium(640, 400);
try {
  await page.goto(`${baseUrl}/tools/level.html?bp=${encodeURIComponent(bpId)}`);
  await page.eval(`(async () => {
    for (let i = 0; i < 400 && !window.__level; i++) await new Promise(r => setTimeout(r, 50));
    if (!window.__level) throw new Error('window.__level did not initialize');
    await window.__level.set({ ui: false, fog: false, markers: false });
  })()`);

  const shots: { title: string; dataUri: string }[] = [];
  const snap = async (
    title: string,
    yawDeg: number,
    pitchDeg: number,
    dist = rad,
    y = cy + 0.9,
  ) => {
    const r = (yawDeg * Math.PI) / 180;
    const x = cx + Math.sin(r) * dist;
    const z = cz + Math.cos(r) * dist;
    await page.eval(
      `window.__level.goto(${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)}, ${yawDeg}, ${pitchDeg})`,
    );
    const png = await page.screenshot();
    shots.push({ title, dataUri: `data:image/png;base64,${png.toString('base64')}` });
  };

  // 4 turntable angles (default skin, daylight)
  await snap('3/4 Hero (Day)', 35, -18);
  await snap('Front', 0, -10);
  await snap('Side', 90, -10);
  await snap('Top-Down', 0, -68, rad * 0.95, cy + rad * 1.25);

  // Night lighting check
  await page.eval(
    `window.__level.loadBlueprint(${JSON.stringify(bpId)}, 'default', ${JSON.stringify(propType)}, 0)`,
  );
  await page.eval(`window.__level.set({ ui: false, fog: false, markers: false })`);
  await snap('3/4 Hero (Night)', 35, -18);

  // Skin variants strip (daylight = chapter 4 / ch5a)
  for (const skin of skins) {
    if (skin === 'default') continue;
    await page.eval(
      `window.__level.loadBlueprint(${JSON.stringify(bpId)}, ${JSON.stringify(skin)}, ${JSON.stringify(propType)}, 4)`,
    );
    await page.eval(`window.__level.set({ ui: false, fog: false, markers: false })`);
    await snap(`Skin: ${skin}`, 35, -18);
  }

  const html = `<!doctype html>
<html><head><meta charset="utf-8"><title>Prop Review: ${bpId}</title>
<style>
  body { margin: 24px; background: #14111f; color: #f4eefc; font-family: system-ui, sans-serif; }
  h1 { margin: 0 0 6px; font-size: 20px; }
  .meta { color: #b9a6ee; font-size: 13px; margin-bottom: 18px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(360px, 1fr)); gap: 14px; }
  figure { margin: 0; background: #1f1a30; border: 1px solid #352e52; border-radius: 8px; overflow: hidden; }
  img { width: 100%; display: block; }
  figcaption { padding: 8px 12px; font-size: 13px; color: #e6dff2; }
</style></head><body>
  <h1>Prop Blueprint Review: <code>${bpId}</code></h1>
  <div class="meta">Types: ${bp.types.join(', ')} · Skins: ${skins.join(', ')} · Parts: ${ev.parts.length} · Tris: ${ev.tris} · Size: ${(ev.aabb.max[0] - ev.aabb.min[0]).toFixed(2)} × ${ev.aabb.max[1].toFixed(2)} × ${(ev.aabb.max[2] - ev.aabb.min[2]).toFixed(2)} m (PROP_TOP: ${PROP_TOP[propType] ?? 'n/a'} m)</div>
  <div class="grid">${shots.map((s) => `<figure><img src="${s.dataUri}"><figcaption>${s.title}</figcaption></figure>`).join('')}</div>
</body></html>`;

  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, html);
  console.log(`Wrote ${shots.length} views to ${outPath}`);
} finally {
  await page.close();
}
