// Tiny zero-dependency Chromium CDP driver for headless review capture scripts (render-prop, render-prefab, render-review,
// review-sweep). Use { gpu: true } to request native acceleration for map review.
// Uses a local Chromium build + Node 26 native WebSocket & fetch.
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';

export interface CPUProfile {
  nodes: {
    id: number;
    children?: number[];
    callFrame: { functionName: string; url: string; lineNumber: number };
  }[];
  startTime: number;
  endTime: number;
  samples: number[];
  timeDeltas: number[];
}
interface HeapUsage {
  usedSize: number;
  totalSize: number;
  embedderHeapUsedSize: number;
  backingStorageSize: number;
}
interface AllocationSite {
  selfSize: number;
  callFrame: { functionName: string; url: string; lineNumber: number; columnNumber: number };
  children: AllocationSite[];
}
export interface CdpPage {
  /** Force collection only between resource checks, never during a timed trial. */
  heap(collect?: boolean): Promise<HeapUsage>;
  domCounters(): Promise<{ documents: number; nodes: number; jsEventListeners: number }>;
  /** Local diagnostic profiles only, always outside a timed trial. */
  heapSnapshot(write: (chunk: string) => void): Promise<void>;
  /** Cumulative main-thread counters, in a diagnostic browser only. */
  pageCosts(): Promise<() => Promise<Record<string, number>>>;
  allocations(): Promise<() => Promise<{ bytes: number; sites: [string, number][] }>>;
  profile(): Promise<() => Promise<CPUProfile>>;
  /** Short timeline in this test browser, only for a requested event. */
  trace(kind?: 'audio'): Promise<() => Promise<unknown[]>>;
  init(source: string): Promise<void>;
  device(width: number, height: number, ratio: number, touch?: boolean): Promise<void>;
  goto(url: string): Promise<void>;
  eval<T = unknown>(expr: string): Promise<T>;
  /** Chromium input events, including trusted user activation for WebAudio. */
  focus(): Promise<void>;
  press(x: number, y: number, pressed: boolean): Promise<void>;
  click(selector: string): Promise<void>;
  key(code: string, pressed: boolean): Promise<void>;
  touch(
    type: 'touchStart' | 'touchMove' | 'touchEnd',
    points?: Array<{ x: number; y: number; id?: number }>,
  ): Promise<void>;
  screenshot(): Promise<Buffer>;
  /** Request an unobscured native content area for screencast capture. */
  fitWindow(): Promise<void>;
  /** Timestamped compositor frames including WebGL and the real DOM HUD. */
  record(
    receive: (image: Buffer, epochMs: number) => void,
    quality?: number,
  ): Promise<() => Promise<void>>;
  close(): Promise<void>;
}

function findChromeBin(): string {
  if (process.env.CHROME_BIN) return process.env.CHROME_BIN;
  if (process.env.CHROMIUM_BIN) return process.env.CHROMIUM_BIN;
  if (process.platform === 'darwin') {
    const cache = join(homedir(), 'Library/Caches/ms-playwright');
    const chrome = 'Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
    const builds = existsSync(cache)
      ? readdirSync(cache).filter((s) => /^chromium-\d+$/.test(s))
      : [];
    for (const build of builds.sort((a, b) => b.localeCompare(a, 'en', { numeric: true }))) {
      const bin = join(
        cache,
        build,
        process.arch === 'arm64' ? 'chrome-mac-arm64' : 'chrome-mac-x64',
        chrome,
      );
      if (existsSync(bin)) return bin;
    }
  }
  for (const bin of [
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/opt/google/chrome/google-chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/google-chrome-stable',
  ]) {
    if (existsSync(bin)) return bin;
  }
  return 'google-chrome-stable';
}

export async function launchChromium(
  width = 960,
  height = 540,
  options: boolean | { gpu?: boolean } = false,
): Promise<CdpPage> {
  const gpu = typeof options === 'boolean' ? options : options.gpu;
  const angle = process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=default';
  const bin = findChromeBin();
  const userDataDir = mkdtempSync(join(tmpdir(), 'sunday-cdp-'));
  const proc: ChildProcess = spawn(
    bin,
    [
      '--headless=new',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-background-networking',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      ...(process.platform === 'darwin' ? ['--use-mock-keychain'] : []),
      ...(process.platform === 'linux' && process.getuid?.() === 0 ? ['--no-sandbox'] : []),
      '--disable-crash-reporter',
      '--disable-breakpad',
      ...(gpu
        ? typeof options === 'boolean'
          ? []
          : ['--use-gl=angle', angle, '--ignore-gpu-blocklist']
        : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']),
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

  // Read Chromium's ephemeral port from its private profile. The macOS
  // browser can start without ever emitting the listening banner on stderr.
  let diagnostic = '';
  proc.stderr?.on('data', (chunk) => {
    diagnostic = (diagnostic + chunk).slice(-2000);
  });
  proc.stdout?.resume();
  const stop = () => {
    const clean = () => rmSync(userDataDir, { recursive: true, force: true, maxRetries: 3 });
    if (proc.exitCode !== null || proc.signalCode !== null || !proc.pid) return clean();
    const deadline = setTimeout(() => proc.kill('SIGKILL'), 3000);
    proc.once('exit', () => {
      clearTimeout(deadline);
      clean();
    });
    proc.kill('SIGTERM');
  };
  async function connect() {
    const portFile = join(userDataDir, 'DevToolsActivePort');
    let error: Error | undefined;
    proc.once('error', (e) => {
      error = e;
    });
    for (let i = 0; i < 400; i++) {
      if (error) throw error;
      if (proc.exitCode !== null || proc.signalCode !== null)
        throw Error('Chromium exited: ' + diagnostic);
      const port = existsSync(portFile) ? readFileSync(portFile, 'utf8').split('\n')[0] : '';
      if (port) {
        const res = await fetch(`http://127.0.0.1:${Number(port)}/json`, {
          signal: AbortSignal.timeout(15000),
        });
        const targets = (await res.json()) as { type: string; webSocketDebuggerUrl: string }[];
        const target = targets.find((t) => t.type === 'page');
        if (target) {
          const socket = new WebSocket(target.webSocketDebuggerUrl);
          await new Promise<void>((resolve, reject) => {
            const timeout = setTimeout(() => reject(Error('Chromium socket timeout')), 15000);
            socket.addEventListener(
              'open',
              () => {
                clearTimeout(timeout);
                resolve();
              },
              { once: true },
            );
            socket.addEventListener(
              'error',
              () => {
                clearTimeout(timeout);
                reject(Error('Chromium connection failed'));
              },
              { once: true },
            );
          });
          return socket;
        }
      }
      await new Promise((r) => setTimeout(r, 100));
    }
    throw Error('Chromium startup timeout: ' + diagnostic);
  }
  const ws = await connect().catch((error) => {
    stop();
    throw error;
  });
  let nextId = 1;
  const pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();
  ws.addEventListener('close', () => {
    for (const request of pending.values()) request.reject(Error('Chromium closed: ' + diagnostic));
    pending.clear();
  });
  let recording: ((image: Buffer, epochMs: number) => void) | undefined;
  let heapWriter: ((chunk: string) => void) | undefined;
  let videoError: Error | undefined;
  let tracing: { events: unknown[]; resolve: () => void; dropped?: boolean } | undefined;
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(String(ev.data)) as {
      id?: number;
      result?: unknown;
      error?: { message: string };
      method?: string;
      params?: {
        metadata: { timestamp?: number };
        sessionId: number;
        data: string;
        chunk?: string;
        value?: unknown[];
        dataLossOccurred?: boolean;
        entry?: { level: string; source: string; text: string };
      };
    };
    if (msg.method === 'HeapProfiler.addHeapSnapshotChunk' && msg.params?.chunk) {
      heapWriter?.(msg.params.chunk);
      return;
    }
    if (msg.method === 'Log.entryAdded' && msg.params?.entry) {
      const { level, source, text } = msg.params.entry;
      if (
        (source === 'rendering' || /WebGL|GL_INVALID/.test(text)) &&
        (level === 'error' || level === 'warning')
      )
        console.warn(level, source, text.slice(0, 300));
      return;
    }
    if (msg.method === 'Tracing.dataCollected' && tracing) {
      for (const e of msg.params?.value ?? []) tracing.events.push(e);
      return;
    }
    if (msg.method === 'Tracing.tracingComplete' && tracing) {
      tracing.dropped = msg.params?.dataLossOccurred;
      tracing.resolve();
      return;
    }
    if (msg.method === 'Page.screencastFrame' && msg.params) {
      const { sessionId, data, metadata } = msg.params;
      // Acknowledge promptly. Encoding the movie runs after capture.
      void send('Page.screencastFrameAck', { sessionId }).catch((e) => {
        videoError ??= e;
      });
      try {
        if (!Number.isFinite(metadata.timestamp)) throw Error('Compositor frame missing timestamp');
        if (!videoError) recording?.(Buffer.from(data, 'base64'), metadata.timestamp! * 1000);
      } catch (e) {
        videoError ??= e as Error;
      }
      return;
    }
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
      const deadline = setTimeout(() => {
        pending.delete(id);
        reject(new Error('Timed out waiting for ' + method));
      }, 120000);
      pending.set(id, {
        resolve(value) {
          clearTimeout(deadline);
          resolve(value as T);
        },
        reject(error) {
          clearTimeout(deadline);
          reject(error);
        },
      });
      ws.send(JSON.stringify({ id, method, params }));
    });

  try {
    await send('Page.enable');
    if (process.argv.includes('--driver-log')) await send('Log.enable');
    await send('Runtime.enable');
    await send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: false,
    });
  } catch (error) {
    ws.close();
    stop();
    throw error;
  }

  const page: CdpPage = {
    domCounters: () => send('Memory.getDOMCounters'),
    async heapSnapshot(write) {
      if (heapWriter) throw Error('Heap snapshot in progress');
      await send('HeapProfiler.enable');
      heapWriter = write;
      try {
        await send('HeapProfiler.takeHeapSnapshot', { reportProgress: false });
      } finally {
        heapWriter = undefined;
        await send('HeapProfiler.disable');
      }
    },
    heap: async (collect = false) => {
      if (collect) await send('HeapProfiler.collectGarbage');
      return send<HeapUsage>('Runtime.getHeapUsage');
    },
    async trace(kind) {
      if (tracing) throw Error('Trace already recording');
      const events: unknown[] = [];
      let resolve!: () => void;
      const finished = new Promise<void>((done) => {
        resolve = done;
      });
      tracing = { events, resolve };
      await send('Tracing.start', {
        categories:
          kind === 'audio'
            ? '-*,audio,webaudio,disabled-by-default-audio,disabled-by-default-webaudio'
            : '-*,devtools.timeline,blink.user_timing,v8,toplevel,cc,gpu,viz,disabled-by-default-gpu.service,disabled-by-default-gpu.device,disabled-by-default-v8.gc',
        transferMode: 'ReportEvents',
      });
      return async () => {
        let timer: NodeJS.Timeout | undefined;
        try {
          await send('Tracing.end');
          await Promise.race([
            finished,
            new Promise<never>((_, fail) => {
              timer = setTimeout(() => fail(Error('Incomplete trace')), 20000);
            }),
          ]);
          if (tracing?.dropped || !events.length) throw Error('Lost events in browser trace');
          return events;
        } finally {
          clearTimeout(timer);
          tracing = undefined;
        }
      };
    },
    async pageCosts() {
      const read = async () => {
        const result = await send<{ metrics: { name: string; value: number }[] }>(
          'Performance.getMetrics',
        );
        return new Map(result.metrics.map((m) => [m.name, m.value]));
      };
      await send('Performance.enable');
      const initial = await read();
      return async () => {
        const final = await read();
        await send('Performance.disable');
        const delta: Record<string, number> = {};
        // Align performance.now() from the page with the CDP profile's
        // monotonic clock to inspect individual combat and upload stalls.
        if (initial.has('NavigationStart'))
          delta.navigationStartUs = initial.get('NavigationStart')! * 1e6;
        for (const [key, value] of final) {
          if (
            !initial.has(key) ||
            !(
              /(Duration|Count)$/.test(key) ||
              ['ThreadTime', 'ProcessTime', 'Timestamp'].includes(key)
            )
          )
            continue;
          const count = key.endsWith('Count');
          delta[key + (count ? '' : 'Ms')] = (value - initial.get(key)!) * (count ? 1 : 1000);
        }
        return delta;
      };
    },
    async allocations() {
      await send('HeapProfiler.enable');
      // Include short-lived objects as well as survivors. This is V8's
      // statistical estimate, separate from retained/backing store bytes.
      await send('HeapProfiler.startSampling', {
        samplingInterval: 32768,
        includeObjectsCollectedByMajorGC: true,
        includeObjectsCollectedByMinorGC: true,
      });
      return async () => {
        const { profile } = await send<{ profile: { head: AllocationSite } }>(
          'HeapProfiler.stopSampling',
        );
        await send('HeapProfiler.disable');
        const out = new Map<string, number>();
        let bytes = 0;
        function visit(node: AllocationSite) {
          const f = node.callFrame;
          const k =
            (f.functionName || 'anonymous') +
            ' ' +
            f.url.split('/').at(-1) +
            ':' +
            (1 + f.lineNumber) +
            ':' +
            (1 + f.columnNumber);
          bytes += node.selfSize;
          if (node.selfSize) out.set(k, (out.get(k) || 0) + node.selfSize);
          for (const child of node.children) visit(child);
        }
        visit(profile.head);
        return { bytes, sites: [...out].sort((a, b) => b[1] - a[1]).slice(0, 32) };
      };
    },
    async profile() {
      await send('Profiler.enable');
      await send('Profiler.setSamplingInterval', { interval: 750 });
      await send('Profiler.start');
      return async () => {
        const { profile } = await send<{ profile: CPUProfile }>('Profiler.stop');
        await send('Profiler.disable');
        return profile;
      };
    },
    async device(width, height, ratio, touch = false) {
      await send('Emulation.setDeviceMetricsOverride', {
        width,
        height,
        deviceScaleFactor: ratio,
        mobile: touch,
      });
      await send('Emulation.setTouchEmulationEnabled', { enabled: touch, maxTouchPoints: 5 });
    },
    async init(source) {
      await send('Page.addScriptToEvaluateOnNewDocument', { source });
    },
    async goto(url: string) {
      await send('Page.navigate', { url });
      // Wait for document readyState === complete
      for (let i = 0; i < 120; i++) {
        const ready = await page.eval<boolean>(
          `location.href !== 'about:blank' && location.pathname === ${JSON.stringify(new URL(url).pathname)} && document.readyState === 'complete'`,
        );
        if (ready) return;
        await new Promise((r) => setTimeout(r, 100));
      }
    },
    async eval<T = unknown>(expr: string): Promise<T> {
      const res = await send<{
        result?: { value?: T };
        exceptionDetails?: { text: string; exception?: { description?: string } };
      }>('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
      if (res.exceptionDetails)
        throw new Error(
          (res.exceptionDetails.exception?.description ?? res.exceptionDetails.text).slice(0, 2000),
        );
      return res.result?.value as T;
    },
    async focus() {
      await send('Page.bringToFront');
      await send('Emulation.setFocusEmulationEnabled', { enabled: true });
    },
    async press(x, y, pressed) {
      await send('Input.dispatchMouseEvent', {
        type: pressed ? 'mousePressed' : 'mouseReleased',
        x,
        y,
        button: 'left',
        buttons: pressed ? 1 : 0,
        clickCount: 1,
      });
    },
    async click(selector) {
      const { x, y } = await page.eval<{ x: number; y: number }>(`(()=>{
          const button=document.querySelector(${JSON.stringify(selector)});
          if(!button||button.disabled)throw Error('Button unavailable '+${JSON.stringify(selector)});
          button.scrollIntoView({block:'center',inline:'center',behavior:'instant'});
          const r=button.getBoundingClientRect(), x=r.x+r.width*.5,y=r.y+r.height*.5;
          if(!button.contains(document.elementFromPoint(x,y)))throw Error('Cannot click '+button.id+' at '+[x,y].join(','));
          return {x,y};
      })()`);
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
      await page.press(x, y, true);
      await page.press(x, y, false);
    },
    async touch(type, points = []) {
      await send('Input.dispatchTouchEvent', { type, touchPoints: points });
    },
    async key(code, pressed) {
      const key = code.startsWith('Key')
        ? code.substring(3).toLowerCase()
        : code.startsWith('Digit')
          ? code.substring(5)
          : code === 'Space'
            ? ' '
            : code.startsWith('Shift')
              ? 'Shift'
              : code;
      const windowsVirtualKeyCode =
        key.length === 1
          ? key.toUpperCase().charCodeAt(0)
          : key === 'Escape'
            ? 27
            : key === 'Enter'
              ? 13
              : key === 'Tab'
                ? 9
                : key === 'Shift'
                  ? 16
                  : 0;
      await send('Input.dispatchKeyEvent', {
        type: pressed ? 'keyDown' : 'keyUp',
        code,
        key,
        windowsVirtualKeyCode,
      });
    },
    async fitWindow() {
      // In new headless Chrome a metrics override affects screenshots but
      // not the video compositor. Its native view can end above the HUD.
      await send('Emulation.clearDeviceMetricsOverride');
      // Apply the resize before checking the viewport. Runtime.evaluate
      // immediately after the command can still report the emulated size.
      const settle = () =>
        page.eval('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))');
      await settle();
      const { windowId } = await send<{ windowId: number }>('Browser.getWindowForTarget');
      for (let pass = 0; pass < 4; pass++) {
        const [w, h] = await page.eval<number[]>('[innerWidth,innerHeight]');
        if (w === width && h === height) {
          if ((w | h) & 1) throw Error('Use even video dimensions for YUV 4:2:0');
          return;
        }
        const { bounds } = await send<{ bounds: { width: number; height: number } }>(
          'Browser.getWindowBounds',
          { windowId },
        );
        const size = { width: bounds.width + width - w, height: bounds.height + height - h };
        console.log('Native viewport', w, h, '→', width, height, 'window', size);
        await send('Browser.setWindowBounds', { windowId, bounds: size });
        await settle();
      }
      throw Error('Unusable video viewport ' + (await page.eval('[innerWidth,innerHeight]')));
    },
    async record(receive, quality = 94) {
      if (recording) throw Error('Already recording');
      videoError = undefined;
      recording = receive;
      try {
        await send('Page.startScreencast', { format: 'jpeg', quality, everyNthFrame: 1 });
      } catch (e) {
        recording = undefined;
        throw e;
      }
      return async () => {
        try {
          await send('Page.stopScreencast');
        } finally {
          recording = undefined;
        }
        if (videoError) throw videoError;
      };
    },
    async screenshot(): Promise<Buffer> {
      const res = await send<{ data: string }>('Page.captureScreenshot', { format: 'png' });
      return Buffer.from(res.data, 'base64');
    },
    async close() {
      ws.close();
      stop();
    },
  };
  return page;
}
