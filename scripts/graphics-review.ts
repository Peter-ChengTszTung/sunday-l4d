// Local review artifacts. Keep the generated model and PlayCanvas runtime out
// of the game build. The replay can be opened directly from the file system.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export async function replay(out: string, glb: Buffer) {
  const { build } = await import('vite');
  const result = await build({
    configFile: false,
    logLevel: 'error',
    build: {
      target: 'es2022',
      write: false,
      lib: { entry: 'client/tools/courier.ts', formats: ['iife'], name: 'Courier' },
    },
  });
  const bundle = Array.isArray(result) ? result[0] : result;
  if (!('output' in bundle)) throw Error('Expected a studio bundle');
  const js = bundle.output.find((entry) => entry.type === 'chunk');
  if (!js) throw Error('Missing studio script');
  const license = readFileSync('node_modules/playcanvas/LICENSE', 'utf8');
  const source = readFileSync('client/tools/courier.html', 'utf8');
  const code = js.code.replaceAll('</script', '<\\/script');
  const page = source.replace(
    '<script type="module" src="./courier.ts"></script>',
    () =>
      `<!-- ${license} -->\n<script>${code}</script>
    <script>window.replay = preview(new Blob([Uint8Array.fromBase64('${glb.toString('base64')}')]))</script>`,
  );
  writeFileSync(join(out, 'courier.html'), page);
}

type Timing = { fps: number; gpuMs: number | null; p95Ms: number; meanDraws: number };
const captions: Record<string, string> = {
  game: 'Private room · live HUD',
  character: 'Walker · character viewer',
  'ch0-shot1': 'Laundromat · safe room',
  'ch0-shot2': 'Mallow Bay · rainy street',
  'ch0-shot3': 'Food court · ceiling lights',
  'ch0-shot4': 'Street corner · close detail',
  'ch4-shot1': 'Upper storey · interior',
  'ch4-shot3': 'Meadow Fuels · daylight',
  'ch4-shot6': 'Underpass · sheltered road',
};
function frame(dir: string, key: string, label: string, times: Timing) {
  const src = dir + key + '.png';
  return `<figure><a href="${src}"><img src="${src}" alt="${captions[key]}"></a>
  <figcaption><strong>${label}</strong> ${times.fps} FPS · ${times.p95Ms} ms p95 ·
  ${times.gpuMs === null ? 'GPU timer unavailable' : times.gpuMs + ' ms GPU'} · ${times.meanDraws} draws</figcaption></figure>`;
}

export function board(out: string, compare: string | undefined, demo: boolean) {
  const read = (dir: string) => JSON.parse(readFileSync(join(out, dir, 'results.json'), 'utf8'));
  const current = read('.');
  const dir = compare ? '../' + compare + '/' : '';
  const earlier = compare ? read(dir) : null;
  const sections = Object.keys(captions).map((key) => {
    const before = earlier?.[key],
      after = current[key];
    if (before && JSON.stringify(before.pose) !== JSON.stringify(after.pose))
      throw Error('Pose mismatch for ' + key);
    return `<section><h2>${captions[key]}</h2><div>
      ${before ? frame(dir, key, 'Before', before.sample ?? before) : ''}
      ${frame('', key, before ? 'After' : 'Capture', after.sample ?? after)}
    </div></section>`;
  });
  writeFileSync(
    join(out, 'index.html'),
    `<!doctype html>
  <html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
  <title>Chibi Outbreak · Graphics review</title>
  <style>
    body{margin:4vw auto;width:92%;max-width:1900px;font:16px/1.45 system-ui;background:#101322;color:#f9f6e8}
    h1{font-size:clamp(26px,4vw,54px);letter-spacing:-.04em;margin:0}
    h2{font-size:1.15rem;margin:32px 0 10px}
    p,figcaption{color:#bec5da} a,strong{color:#7de6d2} strong{margin-right:10px}
    div{display:flex;gap:16px} figure{flex:1;min-width:0;margin:0} img{width:100%;border-radius:8px}
    figcaption{font-size:14px} @media(max-width:850px){div{display:block}figure{margin-bottom:14px}}
  </style>
  <h1>Chibi Outbreak</h1>
  <p>Chromium · WebGL2 · 1152 × 648 · 120 frames per view · <a href="results.json">Measurements</a></p>
  ${
    demo
      ? `<h2>Courier · <a href="courier.html">Play the 3D animation</a></h2>
  <div>${[0, 1, 2].map((i) => `<figure><img src="courier-${i}.png" alt="Courier at ${i / 4} seconds"></figure>`).join('')}</div>`
      : ''
  }
  <p>The live room varies with the server. Level shots use fixed poses and a paused clock. Click a frame for full resolution.</p>
  ${sections.join('')}</html>`,
  );
}
