import type { Delivery } from './prepare-worker';
import type { Infusions } from './infusions';
import type { Linen } from './ui/shroud';
import type { Garment } from './garment';

type Handlers = {
  linen(data: Linen): void;
  bags(data: Infusions): void;
  leaves(art?: ImageBitmap): void;
  actor(key: string, data: Garment, stage: boolean): void;
};
let sink: Handlers | undefined;
const backlog: Delivery[] = [];
export function accept(handlers: Handlers) {
  sink = handlers;
  for (const item of backlog) route(item);
  backlog.length = 0;
}
function route(d: Delivery) {
  if (!sink) {
    backlog.push(d);
    return;
  }
  if (d.kind === 'leaves') sink.leaves(d.art);
  if (d.kind === 'bags') sink.bags(d.data);
  if (d.kind === 'linen') sink.linen(d.data);
  if (d.kind === 'actor') sink.actor(d.key, d.data, !d.extra && preparation.stage);
}

// Both gates are bounded. A browser with no module workers or a late
// worker still generates exactly the same models on the main thread.
function gate() {
  let release!: () => void;
  const pending = new Promise<void>((ok) => (release = ok));
  return {
    release,
    async wait(limit: number) {
      const timer = setTimeout(release, limit);
      await pending;
      clearTimeout(timer);
    },
  };
}
export const preparation = {
  running: false,
  delivered: 0,
  extras: 0,
  bags: false,
  linen: false,
  extended: false,
  stage: false,
  leaves: false,
  bytes: 0,
  waiting: 0,
  completed: 0,
};
function prepare() {
  if (typeof Worker === 'undefined' || new URLSearchParams(location.search).get('prepare') === '0')
    return;
  const started = performance.now();
  let worker: Worker;
  try {
    worker = new Worker(new URL('./prepare-worker.ts', import.meta.url), { type: 'module' });
  } catch {
    return;
  }
  preparation.running = true;
  const begin = gate(),
    ready = gate();
  let dropLeaves: ReturnType<typeof setTimeout> | undefined;
  const limit = setTimeout(stop, 15000);
  function stop() {
    clearTimeout(limit);
    worker.onmessage = worker.onerror = worker.onmessageerror = null;
    worker.terminate();
    preparation.running = false;
    preparation.completed = performance.now() - started;
    begin.release();
    ready.release();
  }
  worker.onerror = (e) => {
    e.preventDefault();
    stop();
  };
  worker.onmessageerror = stop;
  worker.onmessage = ({ data: d }: MessageEvent<Delivery>) => {
    if (d.kind === 'done') stop();
    else if (d.kind === 'begin') begin.release();
    else if (d.kind === 'leaves') {
      preparation.leaves = !!d.art;
      route(d);
      begin.release();
      ready.release();
      // A room with no vegetation in its opening view needs no CPU copy.
      if (d.art) dropLeaves = setTimeout(() => sink?.leaves(), 10000);
    } else {
      route(d);
      if (d.kind === 'linen') preparation.linen = true;
      else if (d.kind === 'bags') preparation.bags = true;
      else if (d.extra) preparation.extras++;
      else preparation.delivered++;
      for (const a of Object.values(d.data))
        if (ArrayBuffer.isView(a)) preparation.bytes += a.byteLength;
    }
  };
  // The extra CPU packets replace a synchronous build on first receipt.
  // Keep the smaller cache for touch devices and memory-limited desktops.
  const ram = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  preparation.extended =
    (ram === undefined || ram > 4) &&
    !matchMedia('(pointer: coarse)').matches &&
    new URLSearchParams(location.search).get('costumes') !== '0';
  preparation.stage =
    preparation.extended && new URLSearchParams(location.search).get('stageCast') !== '0';
  worker.postMessage(preparation.extended);
  // Serve any pending module requests before the long world build.
  // Collect the transferred atlas immediately afterwards.
  async function pause(g: ReturnType<typeof gate>, limit: number) {
    const t = performance.now();
    await g.wait(limit);
    preparation.waiting += performance.now() - t;
  }
  return {
    before: () => pause(begin, 40),
    after: () => pause(ready, 48),
    cancel() {
      clearTimeout(dropLeaves);
      if (preparation.running) stop();
    },
  };
}

export let painting: ReturnType<typeof prepare>;
export function startPainting() {
  if (painting) return;
  Object.assign(preparation, {
    delivered: 0,
    extras: 0,
    bytes: 0,
    bags: false,
    leaves: false,
    linen: false,
    waiting: 0,
    completed: 0,
  });
  painting = prepare();
}
export function stopPainting() {
  painting?.cancel();
  painting = undefined;
  for (const item of backlog) if (item.kind === 'leaves') item.art?.close();
  backlog.length = 0;
}
