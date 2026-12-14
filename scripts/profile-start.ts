// Review-only, sample startup separately from absolute frame benchmarks.
// Open raw CPU files in DevTools for a flame chart, or inspect the measured
// self time and inclusive time (ms) of the busiest call sites below.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { CdpPage, CPUProfile } from './cdp';

/** Separate diagnostic runs. Profiling and allocation tracking change timing. */
export async function profileRendering(page: CdpPage, dir: string, phase: string) {
  const stopCPU = await page.profile();
  const readCosts = await page.pageCosts();
  const stopHeap = await page.allocations();
  return async () => {
    const browser = await readCosts();
    const trace = await stopCPU();
    const longFrames = await page.eval('window.frameProbe?.slowFrames??null');
    const allocations = await stopHeap();
    const collected = new Set(
      trace.nodes
        .filter((n) => n.callFrame.functionName === '(garbage collector)')
        .map((n) => n.id),
    );
    let sampledGcMs = 0;
    trace.samples.forEach((id, i) => {
      if (collected.has(id)) sampledGcMs += trace.timeDeltas[i] / 1000;
    });
    writeFileSync(join(dir, 'render.cpuprofile'), JSON.stringify(trace));
    writeFileSync(
      join(dir, 'costs.json'),
      JSON.stringify(
        { phase, cpu: breakdown(trace), sampledGcMs, allocations, browser, longFrames },
        null,
        2,
      ) + '\n',
    );
  };
}

export function breakdown(trace: CPUProfile) {
  const parent = new Map<number, number>();
  const frames = new Map<number, string>();
  for (const { id, children, callFrame: f } of trace.nodes) {
    const url = f.url
      .replace(/^https?:\/\/127.0.0.1:\d+\//, '')
      .split('?')[0]
      .replace(/^src\/(realism\/)?/, '');
    frames.set(
      id,
      (f.functionName || 'anonymous') + (url ? ' ' + url + ':' + (1 + f.lineNumber) : ''),
    );
    if (children) for (const child of children) parent.set(child, id);
  }
  const sites = new Map<string, { self: number; tree: number }>();
  let oversleep = 0;
  for (const [i, leaf] of trace.samples.entries()) {
    const delta = trace.timeDeltas[i] / 1000;
    // Record profiling gaps separately. Attribution across an interrupt
    // is only approximate, especially on a cold browser process.
    if (delta > 20) oversleep += delta;
    const seen = new Set<string>();
    for (let item: number | undefined = leaf; item !== undefined; item = parent.get(item)) {
      const key = frames.get(item)!;
      if (seen.has(key)) continue;
      seen.add(key);
      let site = sites.get(key);
      if (!site) sites.set(key, (site = { tree: 0, self: 0 }));
      site.tree += delta;
      if (item === leaf) site.self += delta;
    }
  }
  const ranked = [...sites].map(([site, { self, tree }]) => ({
    site,
    self: Math.round(self),
    tree: Math.round(tree),
  }));
  return {
    ms: (trace.endTime - trace.startTime) / 1000,
    gaps: Math.round(oversleep),
    n: trace.samples.length,
    self: ranked
      .slice()
      .sort((a, b) => b.self - a.self)
      .slice(0, 80),
    tree: ranked.sort((a, b) => b.tree - a.tree).slice(0, 120),
  };
}
export async function profileStart(
  page: CdpPage,
  url: string,
  chapter: number,
  dir: string,
  query: string,
) {
  const done = await page.profile();
  await page.goto(`${url}/?debug&calm&ch=${chapter}&${query}`);
  await page.eval(`(async()=>{
    for(let j=0;j<600;j++){
      if(window.errors?.length)throw Error(errors.join(' '));
      if(window.__game&&window.loadTimes?.menu)break;
      await new Promise(ok=>setTimeout(ok,50));
    }
    for(let i=0;i<8;i++)await new Promise(ok=>engine.once('frameend',ok))
  })()`);
  const raw = await done();
  writeFileSync(join(dir, 'startup.cpuprofile'), JSON.stringify(raw));
  const metrics = await page.eval(`(()=>{
    const d=engine.graphicsDevice;
    const textures={};
    for(const t of d.textures){
      const key=[t.name||'unnamed',t.width,t.height,t.format].join(' ');
      const r=textures[key]??={count:0,mb:0};r.count++;r.mb+=t.gpuSize/1048576;
    }
    return {timing:window.loadTimes,draws:engine.stats.drawCalls.total,
      screen:[d.width,d.height],preparation:window.__game.preparation,actual:window.__game.level.def.id,stock:window.__game.world.stockStats?.(),
      memory:{heap:performance.memory?.usedJSHeapSize,...d._vram},
      textures:Object.entries(textures).map(([name,x])=>({name,...x})).sort((a,b)=>b.mb-a.mb)};
  })()`);
  const times = breakdown(raw);
  writeFileSync(join(dir, 'startup.json'), JSON.stringify({ metrics, ...times }, null, 2) + '\n');
  console.log(times.ms.toFixed(0), 'ms', times.n, 'samples', times.gaps, 'ms in gaps');
}
