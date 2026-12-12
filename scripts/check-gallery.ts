// Compare the original and recovered models without checking out over
// any ongoing work. Only the client and shared code in the named local
// checkpoint are unpacked. Run alongside the ordinary development server.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  appendFileSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createServer } from 'vite';
import { launchChromium, type CdpPage } from './cdp';

const checkpoint = 'c2d169c';
const dev = 'http://127.0.0.1:' + (process.env.PORT || 3000);
const name = process.argv[2] || 'checkpoint-gallery';
assert(/^[a-zA-Z0-9_-]+$/.test(name));
const dir = join('docs/reviews/realism', name);
mkdirSync(dir, { recursive: true });
type View = 'checkpoint' | 'classic' | 'realistic';
type Entry = { key: string; label: string; tab: string };
async function gallery(page: CdpPage, url: string, view: View) {
  const sub = join(dir, view);
  mkdirSync(sub, { recursive: true });
  await page.goto(url + '/tools/guide.html' + (view === 'classic' ? '?classic' : ''));
  const entries = await page.eval<Entry[]>(`(async()=>{
    for(let i=0;i<600;i++){
      if(errors.length)throw Error(errors.join(' '));
      if (document.body && !document.getElementById('game')) throw Error('Guide page unavailable '+document.title);
      if(window.engine&&window.__guide){
        await document.fonts.ready;
        return __guide.items.filter(it=>it.tab==='zombies'||it.tab==='weapons')
            .map(({key,label,tab})=>({key,label,tab}));
      }
      await new Promise(done=>setTimeout(done,50));
    }
    throw Error('Timed out waiting for local guide');
  })()`);
  assert(entries.length >= 49);
  const photos: Record<string, string> = {};
  for (const [i, { key }] of entries.entries()) {
    assert(/^[a-zA-Z0-9_-]+$/.test(key));
    const url = await page.eval<string>(`(async()=>{
      let seed=6259+${i};
      Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
      const g=__guide;
      g.select(g.items.find(o=>o.key===${JSON.stringify(key)}));
      Object.assign(g.view,{spin:false,yaw:.48});
      for(let j=0;j<4;j++)await new Promise(done=>engine.once('frameend',done));
      if(errors.length)throw Error(errors.join(' '));
      const d=engine.graphicsDevice;
      if(!d.isWebGL2||d.width!==1152||d.height!==648)throw Error('invalid guide viewport');
      return new Promise(ok=>engine.once('frameend',()=>ok(d.canvas.toDataURL())));
    })()`);
    const bytes = Buffer.from(url.split(',')[1], 'base64');
    assert(bytes.length > 10000, key + ' empty readback');
    writeFileSync(join(sub, key + '.png'), bytes);
    photos[key] = createHash('sha256').update(bytes).digest('hex');
  }
  const deps = await page.eval<string[]>(
    `performance.getEntriesByType('resource').map(e=>new URL(e.name).pathname)`,
  );
  if (view === 'classic') assert(!deps.some((d) => /src\/(realism|sound)\//.test(d)));
  if (view === 'realistic') assert(!deps.some((d) => d.includes('/src/classic/')));
  console.log(view, entries.length, 'views');
  return { entries, photos };
}

const scratch = mkdtempSync(join(realpathSync(tmpdir()), 'sunday-guide-'));
const current = resolve('node_modules');
try {
  const tar = execFileSync(
    'git',
    ['archive', '--format=tar', checkpoint, 'client', 'shared', 'tsconfig.json'],
    { maxBuffer: 100 << 20 },
  );
  execFileSync('tar', ['-xf', '-', '-C', scratch], { input: tar });
  // The old guide crashes on types 12+ because its copy table ends
  // at Raincoat. Supply missing metadata in this scratch tool only.
  // No pose code, engine source, geometry or material is patched.
  appendFileSync(
    join(scratch, 'client/tools/guide.ts'),
    `
    for(const [i,t] of ZTYPES.entries())ZNOTES[i]??={
      name:t.name,poses:BASE_POSES,like:'',lore:'',does:'',beat:''
    };
  `,
  );
  symlinkSync(current, join(scratch, 'node_modules'), 'dir');
  const server = await createServer({
    root: join(scratch, 'client'),
    configFile: false,
    cacheDir: join(scratch, 'cache'),
    logLevel: 'error',
    server: { host: '127.0.0.1', port: 0, hmr: false, fs: { allow: [scratch, current] } },
  });
  try {
    await server.listen();
    const endpoint = server.httpServer?.address();
    assert(endpoint && typeof endpoint !== 'string');
    const page = await launchChromium(1152, 648, true);
    try {
      await page.init(`
        window.errors=[];
        addEventListener('error',e=>errors.push(e.message));
        addEventListener('unhandledrejection',e=>errors.push(String(e.reason)));
        const warn=console.error;
        console.error=(...args)=>{errors.push(String(args[0]));warn(...args)};
        const key=Symbol.for('playcanvas.inspector'),prev=window[key];
        window[key]={register(app,info){
          app.timeScale=0; window.engine=app; prev?.register?.(app,info)
        },unregister(app){prev?.unregister?.(app)}};
      `);
      const original = await gallery(page, 'http://127.0.0.1:' + endpoint.port, 'checkpoint');
      const classic = await gallery(page, dev, 'classic');
      const realistic = await gallery(page, dev, 'realistic');
      const { entries } = classic;
      for (const { entries: items } of [original, realistic])
        assert.deepEqual(
          items.map((x) => x.key),
          entries.map((x) => x.key),
        );
      const differences = entries.filter((e) => original.photos[e.key] !== classic.photos[e.key]);
      const unchanged = entries.filter((e) => original.photos[e.key] === realistic.photos[e.key]);
      writeFileSync(
        join(dir, 'gallery.json'),
        JSON.stringify(
          {
            checkpoint,
            entries,
            differences,
            unchanged,
            original: original.photos,
            classic: classic.photos,
            realistic: realistic.photos,
          },
          null,
          2,
        ) + '\n',
      );
      console.log(
        'differences from original',
        differences.length,
        'unchanged enhanced',
        unchanged.length,
      );
      assert.deepEqual(differences, []);
      assert.deepEqual(unchanged, []);
    } finally {
      await page.close();
    }
  } finally {
    await server.close();
  }
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
