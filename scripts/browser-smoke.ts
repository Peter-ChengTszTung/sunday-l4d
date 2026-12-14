// Test the production build in a fresh browser. A temporary page around
// the built entry collects frame data. No probe or test endpoint ships.
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { preview } from 'vite';
import { clickInFirefox } from './browser-input';

const [browser, run] = process.argv.slice(2);
assert(browser === 'firefox' || browser === 'webkit');
assert(run && /^[a-zA-Z0-9_-]+$/.test(run));
const dir = join('docs/reviews/realism', run);
mkdirSync(dir, { recursive: true });
const base = 'http://127.0.0.1:' + (process.env.PORT || 3000);
const path = '/audit-' + randomUUID();
const scratch = mkdtempSync(join(tmpdir(), 'outbreak-desktop-'));
type View = 'classic' | 'realistic';
type Report = {
  mode: View;
  error?: string;
  image?: string;
  renderer?: string;
  movement?: number;
  snaps?: number;
  shots?: number;
  warnings?: string[];
  worlds?: number;
  styles?: View[];
  backgroundFrames?: number;
  cull?: string;
  modules?: string[];
  workers?: string[];
  linked?: number;
  audio?: string;
  audioSeconds?: number;
  trusted?: boolean;
};
function harness(mode: View) {
  return `<script>
  (()=>{
    const mode='${mode}', warnings=[], started=performance.now();
    const workers=[];
    const data={mode,warnings,browser:navigator.userAgent,workers};
    const MakeWorker=window.Worker;
    window.Worker=class extends MakeWorker {
      constructor(url,options){super(url,options); workers.push(new URL(url,location.href).pathname)}
    };
    let done=false;
    function finish(error){
      if(done)return;
      done=true;
      if(error)data.error=String(error)+' '+String(error.stack||'');
      fetch('${path}',{method:'POST',body:JSON.stringify(data)}).catch(console.warn);
    }
    window.addEventListener('error',e=>warnings.push(e.message));
    window.addEventListener('unhandledrejection',e=>warnings.push(String(e.reason)));
    const old=console.error;
    console.error=(...args)=>{warnings.push(String(args[0]).slice(0,1024));old(...args)};
    const until=async(test,label,ms=18000)=>{
      const limit=performance.now()+ms;
      do {
        if (test())return;
        if (warnings.length)throw Error(warnings.join(' | '));
        await new Promise(ok=>setTimeout(ok,45));
      } while(performance.now()<limit);
      const active=window.__game,me=active?.me;
      throw Error(label+' timeout '+JSON.stringify({focus:document.hasFocus(),hidden:document.hidden,state:active?.state(),
        frame:active?.app.frame,keys:[...active?.keys||[]],x:me?.x,z:me?.z,population:active?.zeds.size}));
    };
    (async()=>{
      localStorage.setItem('chibi.presentation',mode);
      const scratch=document.createElement('canvas');
      const test=scratch.getContext('webgl2');
      if(!test)throw Error('No WebGL2 on this browser surface');
      test.getExtension('WEBGL_lose_context')?.loseContext();
      const links=[];
      const p=WebGL2RenderingContext.prototype,link=p.linkProgram;
      p.linkProgram=function(program){link.call(this,program);links.push(program)};
      await until(()=>window.__game,'start',45000);
      const g=window.__game,m=g.me,d=g.app.graphicsDevice;
      if (!d.isWebGL2||g.presentation!==mode)throw Error('wrong renderer or preset');
      const gl=d.canvas.getContext('webgl2');
      const ext=gl.getExtension('WEBGL_debug_renderer_info');
      data.renderer=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
      data.screen=[d.width,d.height];
      data.sceneSamples=g.camera.camera.renderTarget?.samples??d.samples;
      data.bootMs=performance.now()-started;
      let snaps=0,shots=0;
      const receive=g.net.onMessage;
      g.net.onMessage=msg=>{
        if(msg.t==='s'){
          snaps++;
          for(const e of msg.ev)if(e[0]==='shot')shots++;
        }
        receive(msg);
      };
      document.querySelector('#priv').checked=true;
      const play=document.querySelector('#play');
      play.addEventListener('click',e=>{data.trusted=e.isTrusted},{capture:true,once:true});
      if (${browser === 'firefox'}){
        // Firefox requires user activation for playback. Exercise the
        // actual control without changing the autoplay preference.
        play.scrollIntoView({block:'center',behavior:'instant'});
        await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)));
        const r=play.getBoundingClientRect();
        const x=Math.floor(r.x+r.width/2),y=Math.floor(r.y+r.height/2);
        if(!play.contains(document.elementFromPoint(x,y))) throw Error('Play is obscured at '+[x,y]);
        await fetch('${path}?press',{method:'POST',body:JSON.stringify({mode,x,y})});
      }else play.click();
      await until(()=>g.state().inGame&&m.id&&snaps>3,'private game',30000);
      data.room=location.hash;
      data.chapter=g.level.def.id;
      data.backgroundFrames=0;
      // A fully occluded WKWebView can receive snapshots but never get a
      // first animation callback. Drive the same PlayCanvas frame on wall
      // time only while hidden. tick cancels the pending request and arms
      // the next one. This is a compatibility check, never a timing sample.
      if (${browser === 'webkit'} && document.hidden && !g.app.frame) {
        const clock=setInterval(()=>{
          if(done||!document.hidden){clearInterval(clock);return}
          data.backgroundFrames++;
          g.app.tick(performance.now());
        },33);
      }
      const x=m.x,z=m.z;
      data.initial=[x,z,m.yaw];
      g.keys.add('KeyW');
      await until(()=>Math.hypot(m.x-x,m.z-z)>1,'walk');
      g.keys.delete('KeyW');
      data.movement=Math.hypot(m.x-x,m.z-z);
      g.spawn(0,m.x-2.24*Math.sin(m.yaw),m.z-2.24*Math.cos(m.yaw));
      await until(()=>g.zeds.size>0,'walker');
      const frame=()=>new Promise(ok=>g.app.once('frameend',()=>ok()));
      for(let i=0;i<7;i++)await frame();
      data.image=await new Promise(ok=>g.app.once('frameend',()=>ok(d.canvas.toDataURL('image/png'))));
      g.mouse.left=true;
      await until(()=>shots>0,'combat');
      g.mouse.left=false;
      data.draws=g.app.stats.drawCalls.total;
      data.snaps=snaps;
      data.shots=shots;
      const c=g.sound.ctx;
      await until(()=>c?.state==='running'&&c.currentTime>0.12,'Web Audio');
      data.audio=c.state;
      data.audioSeconds=c.currentTime;
      data.cull=g.world.culled().mode;
      data.worlds=document.querySelectorAll('canvas#game').length;
      // Presentation CSS travels inline with each lazy entry so that
      // switching can replace the rules on an already-running page.
      const sheets=document.querySelectorAll('style#presentation-style');
      if(sheets.length!==1||!sheets[0].sheet?.cssRules.length||
        document.documentElement.dataset.presentation!==mode)throw Error('Missing active stylesheet');
      const styles=getComputedStyle(document.documentElement);
      data.styles=[];
      if(styles.getPropertyValue('--font').includes('ui-rounded'))data.styles.push('classic');
      if(styles.getPropertyValue('--paper').trim())data.styles.push('realistic');
      data.linked=links.length;
      const bad=links.filter(p=>gl.isProgram(p)&&!gl.getProgramParameter(p,gl.LINK_STATUS));
      if(gl.isContextLost()||bad.length)throw Error('shader failure '+bad.map(p=>gl.getProgramInfoLog(p)).join(' ').slice(0,2048));
      data.modules=performance.getEntriesByType('resource').map(e=>new URL(e.name).pathname);
      const socket=g.net.ws;
      if (socket?.readyState===1) {
        socket.close(1000,'finish isolated browser test');
        await until(()=>socket.readyState===3,'socket closure');
      }
      finish();
    })().catch(finish);
  })()
  </script>`;
}
const index = readFileSync('dist/index.html', 'utf8');
function pendingReport() {
  let resolve!: (data: Report) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<Report>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}
let result: ReturnType<typeof pendingReport>;
let chosen: View = 'classic';
let input = { port: 0 };
const local = await preview({
  logLevel: 'error',
  preview: {
    host: '127.0.0.1',
    port: 0,
    proxy: { '/api/rooms': base, '/ws': { target: base, ws: true } },
  },
  plugins: [
    {
      name: 'local-render-audit',
      configurePreviewServer(s) {
        s.middlewares.use(async (req, res, next) => {
          if (req.url?.split('?')[0] !== path) return next();
          console.log(browser, chosen, req.method);
          res.setHeader('Cache-Control', 'no-store');
          if (req.method === 'POST') {
            let body = '';
            try {
              for await (const chunk of req) {
                body += chunk;
                if (body.length > 24 * 1024 * 1024) throw Error('unexpected capture size');
              }
              const data = JSON.parse(body);
              assert.equal(data.mode, chosen);
              if (req.url === path + '?press') {
                assert.equal(browser, 'firefox');
                await clickInFirefox(input.port, path, data.x, data.y);
              } else result.resolve(data);
            } catch (e) {
              result.reject(e);
            }
            res.end();
            return;
          }
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.end(index.replace('<head>', '<head>' + harness(chosen)));
        });
      },
    },
  ],
});

const reports: Report[] = [];
try {
  const endpoint = local.httpServer.address();
  assert(endpoint && typeof endpoint !== 'string');
  const url = 'http://127.0.0.1:' + endpoint.port + path + '?debug&calm&god&ch=0&scale=1';
  let exe =
    process.env.FIREFOX_BIN ||
    (process.platform === 'darwin'
      ? '/Applications/Firefox.app/Contents/MacOS/firefox'
      : 'firefox');
  if (browser === 'webkit') {
    assert(process.platform === 'darwin');
    exe = join(scratch, 'webkit');
    execFileSync('swiftc', ['scripts/webkit.swift', '-o', exe]);
  }
  const windowed =
    process.argv.includes('--window') ||
    (process.platform === 'darwin' && !process.argv.includes('--headless'));
  const seen = new Set<string>();
  for (const mode of ['classic', 'realistic'] as const) {
    chosen = mode;
    result = pendingReport();
    const profile = join(scratch, mode);
    mkdirSync(profile);
    const options =
      browser === 'firefox'
        ? [
            // Firefox can hand the command to a running application on
            // macOS. Keep the test on its disposable, independently owned process.
            '--new-instance',
            '--remote-debugging-port=0',
            '--profile',
            profile,
            ...(windowed ? [] : ['-headless']),
            '-width',
            '1152',
            '-height',
            '760',
            url,
          ]
        : [url];
    // The previous process can still drain stderr after 'exit'. Its
    // listener must never publish a port into the next profile.
    const session = (input = { port: 0 });
    const browserProcess = spawn(exe, options, { stdio: ['ignore', 'pipe', 'pipe'] });
    let logs = '';
    for (const output of [browserProcess.stdout, browserProcess.stderr]) {
      output.setEncoding('utf8').on('data', (s: string) => {
        process.stdout.write(s);
        if (browser === 'firefox' && !session.port) {
          logs = (logs + s).slice(-2048);
          const match = /WebDriver BiDi listening on ws:\/\/(?:127\.0\.0\.1|localhost):(\d+)/i.exec(
            logs,
          );
          if (match) session.port = Number(match[1]);
        }
      });
    }
    const end = once(browserProcess, 'exit');
    end.then(
      ([code, signal]) =>
        result.reject(Error('Browser exited before the result ' + code + ' ' + signal)),
      (e) => result.reject(e),
    );
    const limit = setTimeout(() => result.reject(Error('Timed out at ' + mode)), 95000);
    try {
      const { image, ...data } = await result.promise;
      const { modules, ...summary } = data;
      console.log(browser, mode, summary);
      reports.push(data);
      writeFileSync(join(dir, 'browser.json'), JSON.stringify(reports, null, 2) + '\n');
      if (data.error || !image) throw Error(data.error || 'No frame received');
      const bytes = Buffer.from(image.split(',')[1], 'base64');
      assert(bytes.length > 10000, 'empty capture');
      writeFileSync(join(dir, mode + '.png'), bytes);
      assert.deepEqual(data.warnings, []);
      assert.equal(data.worlds, 1);
      if (browser === 'firefox') assert.equal(data.trusted, true);
      assert.equal(data.audio, 'running');
      assert((data.audioSeconds ?? 0) > 0.12);
      assert.equal(data.cull, 'baked');
      assert((data.linked ?? 0) > 0);
      assert(modules);
      const entries = [...new Set(modules.filter((f) => /^\/assets\/(?:entry|ch1)-/.test(f)))];
      assert.deepEqual(data.styles, [mode], 'only the selected entry may style the page');
      assert.equal(entries.length, 2);
      for (const group of ['entry', 'ch1']) {
        const files = entries.filter(
          (f) => f.startsWith('/assets/' + group + '-') && f.endsWith('.js'),
        );
        assert.equal(files.length, 1, 'expected one ' + group + ' module');
      }
      for (const name of entries) {
        assert(!seen.has(name), 'unexpected shared presentation asset ' + name);
        seen.add(name);
      }
      assert.equal(
        modules.some((f) => /^\/assets\/(?:prepare|prewarm)-/.test(f)),
        mode === 'realistic',
      );
      if (mode === 'classic') assert.deepEqual(data.workers, []);
      assert((data.movement || 0) > 1 && (data.shots || 0) > 0 && (data.snaps || 0) > 3);
    } finally {
      clearTimeout(limit);
      if (browserProcess.pid) {
        browserProcess.kill('SIGTERM');
        const reap = setTimeout(() => browserProcess.kill('SIGKILL'), 4000);
        try {
          await end;
        } finally {
          clearTimeout(reap);
        }
      }
    }
  }
} finally {
  await local.close();
  rmSync(scratch, { recursive: true, force: true, maxRetries: 3 });
}
