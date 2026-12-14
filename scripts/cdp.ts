// Tiny zero-dependency Chromium CDP driver for headless review capture scripts (render-prop, render-prefab, render-review,
// review-sweep). Uses a local Chrome/Chromium (`CHROME_BIN` overrides) + Node 26 native WebSocket & fetch.
// `gpu: true` renders on the machine's GPU (Metal on macOS) instead of SwiftShader: use it for visual review.
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export interface CdpPage {
  goto(url: string): Promise<void>;
  eval<T = unknown>(expr: string): Promise<T>;
  screenshot(): Promise<Buffer>;
  close(): Promise<void>;
}

function findChromeBin(): string {
  if (process.env.CHROME_BIN) return process.env.CHROME_BIN;
  if (process.env.CHROMIUM_BIN) return process.env.CHROMIUM_BIN;
  for (const bin of [
    '/opt/google/chrome/google-chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/google-chrome-stable',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
  ]) {
    if (existsSync(bin)) return bin;
  }
  return 'google-chrome-stable';
}

export async function launchChromium(
  width = 960,
  height = 540,
  opts: { gpu?: boolean } = {},
): Promise<CdpPage> {
  const bin = findChromeBin();
  const userDataDir = mkdtempSync(join(tmpdir(), 'sunday-cdp-'));
  const proc: ChildProcess = spawn(
    bin,
    [
      '--headless=new',
      '--no-sandbox',
      '--disable-gpu-sandbox',
      '--disable-crash-reporter',
      '--disable-breakpad',
      '--use-gl=angle',
      ...(opts.gpu
        ? [
            process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=default',
            '--ignore-gpu-blocklist',
          ]
        : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']),
      `--window-size=${width},${height}`,
      `--user-data-dir=${userDataDir}`,
      '--remote-debugging-port=0',
      'about:blank',
    ],
    {
      stdio: ['ignore', 'pipe', 'pipe'],
      env: {
        ...process.env,
        HOME: userDataDir,
        XDG_CONFIG_HOME: userDataDir,
        XDG_CACHE_HOME: userDataDir,
      },
    },
  );

  // Wait for DevTools listening URL on stderr
  const wsUrl = await new Promise<string>((resolve, reject) => {
    let buf = '';
    const onData = (d: Buffer) => {
      buf += d.toString();
      const m = buf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) {
        proc.stderr?.off('data', onData);
        resolve(m[1]);
      }
    };
    proc.stderr?.on('data', onData);
    proc.once('exit', (code) => reject(new Error(`Chromium exited early (${code}): ${buf}`)));
  });

  // Discover page target via HTTP /json
  const base = wsUrl.replace(/^ws:/, 'http:').replace(/\/devtools\/browser\/.*$/, '');
  const targets = (await (await fetch(`${base}/json`)).json()) as {
    type: string;
    webSocketDebuggerUrl: string;
  }[];
  const pageTarget = targets.find((t) => t.type === 'page');
  if (!pageTarget) throw new Error('No Chromium page target found');

  const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
  await new Promise<void>((resolve, reject) => {
    ws.addEventListener('open', () => resolve(), { once: true });
    ws.addEventListener('error', (e) => reject(e), { once: true });
  });

  let nextId = 1;
  const pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(String(ev.data)) as {
      id?: number;
      result?: unknown;
      error?: { message: string };
    };
    if (msg.id && pending.has(msg.id)) {
      const p = pending.get(msg.id)!;
      pending.delete(msg.id);
      if (msg.error) p.reject(new Error(msg.error.message));
      else p.resolve(msg.result);
    }
  });

  const send = <T = unknown>(method: string, params: Record<string, unknown> = {}): Promise<T> =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      pending.set(id, { resolve: resolve as (v: unknown) => void, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: false,
  });

  const page: CdpPage = {
    async goto(url: string) {
      await send('Page.navigate', { url });
      // Wait for document readyState === complete
      for (let i = 0; i < 120; i++) {
        const ready = await page.eval<string>('document.readyState');
        if (ready === 'complete') break;
        await new Promise((r) => setTimeout(r, 100));
      }
    },
    async eval<T = unknown>(expr: string): Promise<T> {
      const res = await send<{ result?: { value?: T }; exceptionDetails?: { text: string } }>(
        'Runtime.evaluate',
        { expression: expr, awaitPromise: true, returnByValue: true },
      );
      if (res.exceptionDetails) throw new Error(res.exceptionDetails.text);
      return res.result?.value as T;
    },
    async screenshot(): Promise<Buffer> {
      const res = await send<{ data: string }>('Page.captureScreenshot', { format: 'png' });
      return Buffer.from(res.data, 'base64');
    },
    async close() {
      ws.close();
      proc.kill('SIGTERM');
      try {
        rmSync(userDataDir, { recursive: true, force: true });
      } catch {
        /* ignore race while browser finishes exiting */
      }
    },
  };
  return page;
}
