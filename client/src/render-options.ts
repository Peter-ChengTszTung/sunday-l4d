import {
  AA_KEY,
  antialias,
  defaultAntialias,
  defaultScale,
  query,
  renderScale,
  saveRenderScale,
  saveAntialias,
  qualityIsTemporary,
  type Presentation,
} from './gfxsettings';
import { displayOption, saveDisplayOption, temporaryDisplay } from './preferences';
import { reflections, reflectionPlan, type Reflections } from './reflections';
import { normalise, preset, type Quality } from './quality-levels';

const ssrKey = 'chibi.realism.ssr';
const pacingKey = 'chibi.realism.adaptive';

function read<T extends object>(key: string): Partial<T> {
  try {
    const value = JSON.parse(displayOption(key) ?? 'null');
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) return value;
  } catch {
    /* Recover individual malformed preferences independently. */
  }
  return {};
}

export function defaults(mode: Presentation): Quality {
  return { ...preset(mode, 'high'), cap: defaultScale(), antialias: defaultAntialias(), filter: 0 };
}
function rays() {
  const fromUrl = query('ssr');
  if (fromUrl !== null)
    return reflections(fromUrl, +(query('march') ?? 23), +(query('refine') ?? 5));
  const pref = read<Reflections>(ssrKey);
  return reflections(pref.preset, pref.steps, pref.refine);
}

type Listener = (value: Readonly<Quality>, previous: Readonly<Quality>) => void;

/** One local profile per renderer. A setter runs synchronously between frames.
 * Every consumer must accept its previous value if a later step fails.
 * Never persist a target change that could not be applied. */
export class DisplayProfile {
  private readonly key: string;
  private readonly listeners = new Set<Listener>();
  private current: Quality;
  readonly rayPlan: Float32Array;
  constructor(readonly mode: Presentation) {
    this.key = mode === 'realistic' ? 'chibi.realism.quality.v1' : 'chibi.classic.quality.v1';
    const saved = read<Quality>(this.key);
    const real = this.mode === 'realistic';
    this.current = normalise(
      {
        ...saved,
        cap: renderScale(mode),
        antialias: antialias(),
        adaptive: real && (query('adaptive') ?? displayOption(pacingKey)) === '60',
        ssr: real ? rays() : reflections('off'),
      },
      defaults(mode),
    );
    this.rayPlan = reflectionPlan(this.current.ssr);
  }
  get value(): Readonly<Quality> {
    return this.current;
  }
  get temporary() {
    return (
      qualityIsTemporary(this.mode) ||
      temporaryDisplay(this.key) ||
      temporaryDisplay(AA_KEY) ||
      (this.mode === 'realistic' && (temporaryDisplay(pacingKey) || temporaryDisplay(ssrKey)))
    );
  }
  /** AA is shared between presentations. Copy the outgoing live value
   * before attaching the next camera, including when storage is blocked.
   * The other quality choices stay with this renderer. */
  inheritAntialias(antialias: boolean) {
    this.current = { ...this.current, antialias };
  }
  onChange(listener: Listener) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
  set(changes: Partial<Quality>): 'ok' | 'unsaved' | 'failed' {
    const prev = this.current;
    const next = normalise({ ...prev, ...changes }, prev);
    const applied: Listener[] = [];
    try {
      this.current = next;
      this.rayPlan.set(reflectionPlan(next.ssr));
      for (const f of this.listeners) {
        applied.push(f);
        f(next, prev);
      }
    } catch (error) {
      this.current = prev;
      this.rayPlan.set(reflectionPlan(prev.ssr));
      for (const f of applied.reverse()) {
        try {
          f(prev, next);
        } catch (recovery) {
          console.error('Restoring display settings', recovery);
        }
      }
      console.warn('Unable to apply display settings', error);
      return 'failed';
    }
    const { cap, antialias: aa, adaptive, ssr, ...more } = next;
    let saved = true;
    const store = (key: string, value: string) => {
      saveDisplayOption(key, value);
      if (displayOption(key) !== value) saved = false;
    };
    if (changes.cap !== undefined) saved = saveRenderScale(cap, this.mode);
    if (changes.antialias !== undefined) {
      saveAntialias(aa);
      if (displayOption(AA_KEY) !== (aa ? '1' : '0')) saved = false;
    }
    if (this.mode === 'realistic') {
      if (changes.adaptive !== undefined) store(pacingKey, adaptive ? '60' : '0');
      if (changes.ssr !== undefined) store(ssrKey, JSON.stringify(ssr));
    }
    store(this.key, JSON.stringify(more));
    return saved ? 'ok' : 'unsaved';
  }
}
