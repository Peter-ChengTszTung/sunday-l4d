/**
 * The sanitizer worklet, loaded from a Blob URL (no extra file for Vite to bundle). Stereo in, stereo out: non-finite
 * samples become 0 (`v - v` is 0 only for finite v), the rest are clamped to ±4. It posts how many it replaced, at most
 * once a second. No allocation in `process` (the post is a number, once a second at most).
 */
const SANITIZE_SRC = `
class SfxSanitize extends AudioWorkletProcessor {
  constructor() { super(); this.bad = 0; this.sent = -1; this.closed = false;
    this.port.onmessage = () => { this.closed = true; this.port.close(); };
  }
  process(inputs, outputs) {
    if (this.closed) return false;
    const inp = inputs[0], out = outputs[0];
    if (inp && inp.length) {
      let bad = 0;
      for (let ch = 0; ch < out.length; ch++) {
        const i = inp[ch < inp.length ? ch : 0], o = out[ch];
        for (let n = 0; n < o.length; n++) {
          const v = i[n];
          if (v - v !== 0) { o[n] = 0; bad++; } else o[n] = v > 4 ? 4 : v < -4 ? -4 : v;
        }
      }
      this.bad += bad;
    } else for (let ch = 0; ch < out.length; ch++) out[ch].fill(0);
    if (this.bad > 0 && currentTime - this.sent >= 1) { this.port.postMessage(this.bad); this.bad = 0; this.sent = currentTime; }
    return true;
  }
}
registerProcessor('sfx-sanitize', SfxSanitize);
`;
/** Where a sanitizer sits (the shared node it protects), or `out`/`pre` (analyser taps) and `stall` (the clock stopped). */
export type Bus = 'world' | 'verb' | 'amb' | 'ui' | 'master' | 'out' | 'pre' | 'stall';
/** A sanitizer slot: `from` feeds `to` directly until the worklet has loaded, then through `node`. */
interface Guard {
  bus: Bus;
  from: AudioNode;
  to: AudioNode;
  node: AudioWorkletNode | null;
}
export interface Trip {
  bus: Bus;
  what: string;
  t: number;
  at: string;
  state: string;
  voices: number;
  healed: string;
}

/** Transfer the running output clock and settings, never a live DSP graph.
 * The next graph recreates its own voices and beds on that same clock. */
export interface AudioHandoff {
  context: AudioContext | null;
  muted: boolean;
  scene: number;
  tension: number;
  shell: number;
  sheetUntil: number;
  rootUntil: number;
  buzzUntil: number;
  alarms: string[];
  trips: number;
  nonFinite: number;
  rebuilds: number;
  lastTrip: Trip | null;
}

// A worklet processor name can only be registered once per AudioContext.
// This also covers an in-flight addModule during a rapid switch.
const modules = new WeakMap<AudioContext, Promise<void>>();
const ready = new WeakSet<AudioContext>();
function prepare(c: AudioContext) {
  if (!c.audioWorklet || typeof AudioWorkletNode === 'undefined') {
    console.info(
      '[audio] AudioWorklet unavailable (needs https or localhost), the watchdog still runs',
    );
    return;
  }
  let pending = modules.get(c);
  if (!pending) {
    const url = URL.createObjectURL(new Blob([SANITIZE_SRC], { type: 'application/javascript' }));
    pending = c.audioWorklet
      .addModule(url)
      .then(
        () => {
          ready.add(c);
        },
        (e: unknown) => {
          modules.delete(c);
          console.warn('[audio] sanitizer worklet failed to load, running without it', e);
        },
      )
      .finally(() => URL.revokeObjectURL(url));
    modules.set(c, pending);
  }
  return pending;
}

/** Own every browser callback that can wake or rebuild one audio graph. */
export class AudioOutput {
  readonly guards: Guard[] = [];
  private context?: AudioContext;
  private events?: AbortController;
  private gesture?: AbortController;
  private timer?: number;
  constructor(
    private readonly unlock: () => void,
    private readonly watch: () => void,
    private readonly report: (bus: Bus, count: number) => void,
  ) {}
  attach(c: AudioContext) {
    this.detach();
    this.context = c;
    const { signal } = (this.events = new AbortController());
    const wake = () => {
      if (!document.hidden && c.state !== 'running' && c.state !== 'closed')
        void c.resume().catch(() => {});
    };
    c.addEventListener(
      'statechange',
      () => {
        console.info(`[audio] context ${c.state} at ${c.currentTime.toFixed(1)} s`);
        if (c.state !== 'running' && c.state !== 'closed') this.arm();
      },
      { signal },
    );
    document.addEventListener('visibilitychange', wake, { signal });
    window.addEventListener('focus', wake, { signal });
    this.timer = window.setInterval(this.watch, 1000);
    if (!ready.has(c))
      prepare(c)?.then(() => {
        if (signal.aborted || !ready.has(c)) return;
        for (const g of this.guards) if (!g.node) this.splice(g, true);
      });
  }
  arm() {
    if (this.gesture || !this.context) return;
    const { signal } = (this.gesture = new AbortController());
    const go = () => {
      this.gesture?.abort();
      this.gesture = undefined;
      this.unlock();
    };
    for (const type of ['pointerdown', 'keydown', 'touchend'])
      window.addEventListener(type, go, { capture: true, signal });
  }
  guard(bus: Bus, from: AudioNode, to: AudioNode) {
    const g: Guard = { bus, from, to, node: null };
    this.guards.push(g);
    if (this.context && ready.has(this.context)) this.splice(g, false);
    else from.connect(to);
  }
  private splice(g: Guard, direct: boolean) {
    let n: AudioWorkletNode;
    try {
      n = new AudioWorkletNode(this.context!, 'sfx-sanitize', {
        numberOfInputs: 1,
        numberOfOutputs: 1,
        outputChannelCount: [2],
        channelCount: 2,
        channelCountMode: 'explicit',
        channelInterpretation: 'speakers',
      });
    } catch (e) {
      if (!direct) g.from.connect(g.to);
      console.warn(`[audio] sanitizer node failed on ${g.bus}, left unguarded`, e);
      return;
    }
    n.port.onmessage = (e: MessageEvent) => this.report(g.bus, Number(e.data) || 0);
    if (direct) g.from.disconnect(g.to);
    g.from.connect(n).connect(g.to);
    g.node = n;
  }
  clear() {
    for (const { from, node, to } of this.guards) {
      // A failed device can already have dropped its output edge.
      try {
        from.disconnect(node ?? to);
      } catch {}
      if (node) {
        node.port.onmessage = null;
        node.port.postMessage('close');
        node.port.close();
        node.disconnect();
      }
    }
    this.guards.length = 0;
  }
  detach() {
    this.clear();
    this.events?.abort();
    this.events = undefined;
    this.gesture?.abort();
    this.gesture = undefined;
    if (this.timer !== undefined) window.clearInterval(this.timer);
    this.timer = undefined;
    this.context = undefined;
  }
}
