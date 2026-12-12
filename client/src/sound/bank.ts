import { synthesize, rate, type Recipe } from './pcm';
import { randomStream } from './random';
/** Small, voice-independent cache. Eviction releases only our reference.
 * AudioBufferSource already playing keeps its own immutable copy. */
export class Bank {
  private cache = new Map<string, AudioBuffer>();
  private last = new Map<string, number>();
  private random = randomStream(0x44cb4bad);
  private bytes = 0;
  private renders = 0;
  private ms = 0;
  private maxMs = 0;
  private evictions = 0;
  private warm = 0;
  private worker?: Worker;
  constructor(
    private c: BaseAudioContext,
    private budget = 40 * 1024 ** 2,
  ) {}
  /** Transfer generated PCM from one short-lived module worker. Playback is
   * always synchronous if a first event beats the worker or workers are blocked. */
  prepare() {
    if (typeof Worker === 'undefined' || this.worker) return;
    try {
      const worker = (this.worker = new Worker(new URL('./prewarm.ts', import.meta.url), {
        type: 'module',
      }));
      worker.onmessage = (e: MessageEvent<{ key: string; pcm: Float32Array<ArrayBuffer> }[]>) => {
        if (!e.data.length || this.bytes > this.budget * 0.94) {
          this.stop();
          return;
        }
        for (const { key, pcm } of e.data)
          if (!this.cache.has(key)) {
            this.save(key, pcm);
            this.warm++;
          }
        worker.postMessage(1);
      };
      worker.onerror = () => this.stop();
      worker.postMessage(1);
    } catch {
      this.stop();
    }
  }
  stop() {
    this.worker?.terminate();
    this.worker = undefined;
  }
  get(r: Recipe, variant?: number) {
    if (variant === undefined) {
      const old = this.last.get(r.name);
      const next = Math.floor(this.random() * (r.variants - (old !== undefined ? 1 : 0)));
      variant = old !== undefined && next >= old && r.variants > 1 ? next + 1 : next;
      // Prefer a ready take in the same family when the worker is active
      // or has already provided a limited bank on a low-memory device.
      if ((this.worker || this.warm > 0) && !this.cache.has(r.name + '@' + variant)) {
        let ready;
        for (let i = 1; i < r.variants; i++) {
          const candidate = (i + variant) % r.variants;
          if (this.cache.has(r.name + '@' + candidate)) {
            ready = candidate;
            if (candidate !== old) break;
          }
        }
        if (ready !== undefined) variant = ready;
      }
      this.last.set(r.name, variant);
    }
    const key = r.name + '@' + variant;
    let b = this.cache.get(key);
    if (b) {
      this.cache.delete(key);
      this.cache.set(key, b);
      return b;
    }
    const t = performance.now(),
      samples = synthesize(r, variant);
    b = this.save(key, samples);
    const elapsed = performance.now() - t;
    this.renders++;
    this.ms += elapsed;
    this.maxMs = Math.max(this.maxMs, elapsed);
    return b;
  }
  private save(key: string, samples: Float32Array<ArrayBuffer>) {
    const b = this.c.createBuffer(1, samples.length, rate);
    b.copyToChannel(samples, 0);
    this.cache.set(key, b);
    this.bytes += b.length * 4;
    while (this.bytes > this.budget && this.cache.size > 1) {
      const [name, drop] = this.cache.entries().next().value!;
      this.cache.delete(name);
      this.bytes -= drop.length * 4;
      this.evictions++;
    }
    return b;
  }
  has(recipe: Recipe) {
    for (let i = 0; i < recipe.variants; i++)
      if (this.cache.has(recipe.name + '@' + i)) return true;
    return false;
  }
  get ready() {
    return !this.worker;
  }
  stats() {
    return {
      samples: this.cache.size,
      generatedInWorker: this.warm,
      preparing: !!this.worker,
      bytes: this.bytes,
      renders: this.renders,
      maxMs: this.maxMs,
      ms: this.ms,
      evictions: this.evictions,
    };
  }
}
