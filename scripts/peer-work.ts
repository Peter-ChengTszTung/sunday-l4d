// Instrument one live four-client sample. Include all renderer processes,
// including update-only peers, in this diagnostic. Do not combine with the
// scored runner, the V8 CPU profiler or alternate render comparisons.
import assert from 'node:assert/strict';
import type { Party } from './party';

// The reduced graphs are diagnostic controls only. They have no
// game or benchmark-runner switch and cannot count as normal play.
export type PeerCost = false | 'cpu' | 'audio' | 'oneMix' | 'dry' | 'noVoices' | 'buses';
export function peerTrial(name: string, bare: boolean): PeerCost {
  if (!name) return bare ? 'cpu' : false;
  if (
    name === 'cpu' ||
    name === 'audio' ||
    name === 'oneMix' ||
    name === 'dry' ||
    name === 'noVoices' ||
    name === 'buses'
  )
    return name;
  throw Error('Unknown peer cost probe ' + name);
}

// Compare four active game and event streams on one M1. Disconnect only
// a known edge in the local Web Audio graph and put that same edge back.
// Leave the clock running, all guard nodes in place and the observed mix
// untouched for the three-peer contention measurement.
export async function isolateAudio(group: Party, monitor: number, test: PeerCost) {
  if (!test || test === 'cpu' || test === 'audio') return;
  const plans = await group.all((p, i) =>
    p.call(`
    {
    const s=g.sound, plan=${JSON.stringify(test)}, restore=[];
    const cut=(a,b)=>{
       a.disconnect(b);
       restore.push(()=>a.connect(b));
    };
    if(q.restoreOutput)throw Error('Nested mix tests');
    if(plan==='buses'){
       for(const g of s.guards){
         if(['master','out'].includes(g.bus))continue;
         if(!g.node)throw Error('No guard '+g.bus);
         cut(g.from,g.node);
       }
    }else if(plan==='oneMix'){
       if(${i !== monitor})cut(s.outputNode||s.lim,s.ctx.destination);
    }else {
       const except=plan==='dry'?['verb']:['world','ui'];
       for(const bus of except){
         const g=s.guards.find(t=>t.bus===bus);
         if(!g?.node)throw Error('No guard on '+bus);
         cut(g.node,g.to);
       }
    }
    q.restoreOutput=()=>{
      for(const undo of restore)undo();
      delete q.restoreOutput;
    };
    return {edges:restore.length,context:s.ctx.state,rate:s.ctx.sampleRate};
    }
  `),
  );
  group.log('audioIsolation', { test, plans });
  return async () => group.all((p) => p.call('q.restoreOutput()'));
}

// Durations include children. Group them by name and process to distinguish
// the audio service from the renderer. Never add nested durations together.
function summarise(raw: unknown[]) {
  const events = raw as {
    name: string;
    pid: number;
    tid: number;
    ts: number;
    dur?: number;
    tdur?: number;
    args?: { name?: string };
  }[];
  const names = new Map<number, string>();
  const threads = new Map<string, string>();
  for (const e of events) {
    if (e.name === 'process_name') names.set(e.pid, e.args?.name ?? '');
    if (e.name === 'thread_name') threads.set(e.pid + '/' + e.tid, e.args?.name ?? '');
  }
  const work = new Map<string, number[]>();
  const render: number[] = [];
  const calls: [number, number][] = [];
  for (const e of events) {
    if (!e.dur) continue;
    if (e.name === 'AudioDestination::RequestRender' && e.tdur !== undefined) {
      render.push(e.tdur);
      calls.push([e.ts, e.tdur]);
    }
    const id =
      (names.get(e.pid) ?? e.pid) +
      ' / ' +
      (threads.get(e.pid + '/' + e.tid) ?? e.tid) +
      ' / ' +
      e.name;
    const times = work.get(id) ?? [0, 0, 0, 0];
    times[0]++;
    times[1] += e.dur;
    times[2] += e.tdur ?? 0;
    times[3] = Math.max(times[3], e.dur);
    work.set(id, times);
  }
  const ms = (v: number) => Math.round(v) / 1000;
  render.sort((a, b) => a - b);
  const percentile = (p: number) => ms(render[Math.floor(render.length * p)] ?? 0);
  // Percentage of a CPU core over time, including a partial last bin.
  // A growing silent graph can be expensive between GC cycles even if
  // the mean voice count and average callback time look unremarkable.
  const coreBySecond: number[] = [];
  calls.sort((a, b) => a[0] - b[0]);
  for (const [time, cpu] of calls) {
    const i = Math.floor((time - calls[0][0]) / 1e6);
    coreBySecond[i] = (coreBySecond[i] ?? 0) + cpu;
  }
  return {
    coreBySecond: coreBySecond.map((v) => Math.round(v / 10000)),
    callbacks: render.length,
    callbackCpuMs: [percentile(0.5), percentile(0.95), percentile(0.99)],
    events: raw.length,
    top: [...work]
      .sort((a, b) => b[1][1] - a[1][1])
      .slice(0, 50)
      .map(([label, [calls, total, cpu, max]]) => ({
        label,
        calls,
        ms: ms(total),
        cpuMs: ms(cpu),
        max: ms(max),
      })),
  };
}

export async function peerWork(group: Party, audio: boolean) {
  const stop = audio ? await group.all((p) => p.page.trace('audio')) : undefined;
  const counters = await group.all((p) => p.page.pageCosts());
  await group.all((p) =>
    p.call(`{
  const proto=BaseAudioContext.prototype;
  const bins=[],keys=['createBufferSource','createOscillator','createBiquadFilter','createGain','createStereoPanner'];
  const original=keys.map(k=>proto[k]);
  const counts=keys.map(()=>0);
  keys.forEach((k,i)=>{proto[k]=function(...args){counts[i]++;return original[i].apply(this,args)}});
  const step=engine.update;
  let renders=0,frames=0,millis=0,peak=0,voices=0;
  let now=performance.now(),last=now,t=__audio.time,previous=q.snaps;
  const draw=()=>++renders;
  engine.on('prerender',draw);
  const bin=at=>{
     bins.push({ms:at-last,frames,renders,updateMs:millis,peakMs:peak,voices,nodes:counts.slice(),audioTime:__audio.time-t,snaps:q.snaps-previous});
     t=__audio.time;last=at;previous=q.snaps;
     frames=renders=millis=peak=voices=0;
     counts.fill(0);
  };
  engine.update=dt=>{
    const entry=performance.now();
    step.call(engine,dt);
    const end=performance.now();
    const delta=end-entry;
    millis+=delta;peak=Math.max(peak,delta);
    voices=Math.max(voices,__audio.voices);
    frames++;
    if(end-last>=1500)bin(end);
  };
  q.peerEnd=()=>{
    engine.update=step;
    engine.off('prerender',draw);
    keys.forEach((k,i)=>{proto[k]=original[i]});
    bin(performance.now());
    delete q.peerEnd;
    return {keys,bins,trips:__audio.trips};
  };
  }`),
  );
  return async () => {
    const rows = await group.all(async (p, i) => {
      const { bins, keys, trips } = await p.call<{
        bins: {
          ms: number;
          frames: number;
          renders: number;
          updateMs: number;
          peakMs: number;
          voices: number;
          nodes: number[];
          audioTime: number;
          snaps: number;
        }[];
        keys: string[];
        trips: number;
      }>('return q.peerEnd()');
      const countersMs = await counters[i]();
      const audioTrace = stop ? summarise(await stop[i]()) : undefined;
      assert(bins.length > 0 && bins.some((b) => b.snaps > 0 && b.audioTime > 0));
      assert.equal(trips, 0);
      const total = bins.reduce((a, b) => a + b.ms, 0);
      const ratio = (n: number) => Math.round((n * 100) / total);
      const nodes = keys.map((_, i) =>
        Math.round((bins.reduce((a, b) => a + b.nodes[i], 0) * 1000) / total),
      );
      const summary = {
        process: ratio(countersMs.ProcessTimeMs),
        thread: ratio(countersMs.ThreadTimeMs),
        tasks: ratio(countersMs.TaskDurationMs),
        updates: ratio(bins.reduce((a, b) => a + b.updateMs, 0)),
        rate: Math.round((bins.reduce((a, b) => a + b.frames, 0) * 1000) / total),
        peak: Math.round(Math.max(...bins.map((b) => b.peakMs))),
        voices: Math.max(...bins.map((b) => b.voices)),
        nodes,
      };
      for (const key of ['ProcessTimeMs', 'ThreadTimeMs', 'TaskDurationMs'])
        assert(Number.isFinite(countersMs[key]), key);
      console.log('peer', p.label, JSON.stringify(summary));
      return { label: p.label, mode: group.modes[i], keys, bins, countersMs, summary, audioTrace };
    });
    return rows;
  };
}
