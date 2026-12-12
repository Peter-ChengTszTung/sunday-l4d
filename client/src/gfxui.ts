// Both settings panels write one quality preference. Resolution changes
// within the current renderer are live. Renderer swaps use a fresh page
// so all its DOM, AudioContext, PlayCanvas handlers and GPU storage retire
// together. A live session is only left by the explicit reload button.
import { reloadDisplay } from './preferences';
import { rememberLobby } from './lobby';
import * as pc from 'playcanvas';
import { app, device, sceneSamples, setRenderScale, AA_REQUESTED } from './presentation';
import {
  SCALES,
  comfort,
  saveComfort,
  type MotionAmount,
  renderScale,
  presentation,
  chooseQuality,
  qualityIsTemporary,
  type Quality,
  saveAntialias,
  statsOn,
  saveStats,
} from './gfxsettings';
import { t } from './i18n';

interface Panel {
  scale: HTMLSelectElement;
  res: HTMLElement;
  aa: HTMLInputElement;
  note: HTMLElement;
  explanation: HTMLElement;
  button: HTMLButtonElement;
  leaves: boolean;
  stats: HTMLInputElement;
  motion: HTMLSelectElement;
  dim: HTMLInputElement;
}

/**
 * The engine's MiniStats panel (frame, CPU and GPU time, draw calls), made only while shown and destroyed
 * when hidden, so it costs nothing when off (it also switches on the GPU timer queries). It draws in the
 * canvas's bottom-left corner, where the HUD's health block sits: that block moves to its right meanwhile.
 */
let mini: pc.MiniStats | null = null;
const status = () => document.getElementById('status');
function moveHud(): void {
  const s = status();
  if (!s || !mini) return;
  const right = (parseFloat(mini.div.style.left) || 0) + (parseFloat(mini.div.style.width) || 0);
  const left = `${Math.round(right + 8)}px`;
  if (s.style.left !== left) s.style.left = left;
}
function showStats(on: boolean): void {
  if (on === !!mini) return;
  if (on) {
    // The engine's default rows plus frames per second (app.stats.frame.fps, counted over each second), on top.
    const opts = pc.MiniStats.getDefaultOptions();
    opts.stats.unshift({ name: 'FPS', stats: ['frame.fps'], decimalPlaces: 0, watermark: 1000 });
    // Audio (app.stats.audio, set from Sfx.perf in main.ts): live voices, NaN trips (sanitizer or watchdog), 1 while the context runs.
    opts.stats.push(
      { name: 'Voices', stats: ['audio.voices'], decimalPlaces: 0, watermark: 90 },
      { name: 'Audio NaN', stats: ['audio.trips'], decimalPlaces: 0, watermark: 1 },
      { name: 'Audio on', stats: ['audio.running'], decimalPlaces: 0, watermark: 1 },
    );
    mini = new pc.MiniStats(app, opts);
    app.on('postrender', moveHud);
  } else {
    app.off('postrender', moveHud);
    mini!.destroy();
    mini = null;
    if (device.gpuProfiler) device.gpuProfiler.enabled = false; // MiniStats leaves the GPU timer queries on
    const s = status();
    if (s) s.style.left = '';
  }
}

let uid = 0;
const el = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls = '',
  text = '',
): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
};

/**
 * Build the Graphics section into every host element. `open` hosts start expanded; `leaves` hosts
 * warn that reloading drops the game in progress (the pause card).
 */
export function initGraphicsUi(
  hosts: { host: HTMLElement; open?: boolean; leaves?: boolean }[],
  active: () => boolean,
) {
  /** The cap in force (a `?scale=` or hand-saved value may not be one of the presets). */
  let scale: Quality = presentation === 'realistic' ? 'realistic' : renderScale();
  const changed = () => (scale === 'realistic') !== (presentation === 'realistic');
  let denied = false;

  /** What the next load will use; AA_REQUESTED is what this one is using. */
  let aaNext = AA_REQUESTED;
  /** The browser cannot multisample the scene (the engine turns it off on some), so the switch would do nothing. */
  const aaUnsupported = AA_REQUESTED && sceneSamples <= 1;
  const panels: Panel[] = [];

  const sync = (): void => {
    const custom = !SCALES.some((s) => s.v === scale);
    const res =
      t('Drawing {w} × {h} pixels', { w: device.width, h: device.height }) +
      (qualityIsTemporary() ? ' · ' + t('Saved in this tab only.') : '');
    for (const p of panels) {
      let opt = p.scale.querySelector<HTMLOptionElement>('option[data-custom]');
      if (custom) {
        if (!opt) {
          opt = el('option');
          opt.dataset.custom = '1';
          p.scale.append(opt);
        }
        opt.value = String(scale);
        opt.textContent = t('Custom ({n}×)', { n: scale });
      } else opt?.remove();
      p.scale.value = String(scale);
      if (p.res.textContent !== res) p.res.textContent = res;
      p.aa.checked = !aaUnsupported && aaNext;
      const leave = active() || p.leaves;
      p.note.hidden = !denied && !changed() && (aaUnsupported || aaNext === AA_REQUESTED);
      p.explanation.textContent = denied
        ? t('This browser could not save the quality setting.')
        : changed()
          ? t(
              'Quality changes on return to the lobby or after a reload. Reloading leaves this game.',
            )
          : leave
            ? t('Smooth edges change after a reload. Reloading leaves this game.')
            : t('Smooth edges change after a reload.');
      p.button.hidden = denied;
      p.button.textContent = leave ? t('RELOAD AND LEAVE') : t('RELOAD NOW');
      p.stats.checked = !!mini;
      p.motion.value = String(comfort.motion);
      p.dim.checked = comfort.dim;
    }
  };
  const pickScale = (v: Quality): void => {
    if (!SCALES.some((s) => s.v === v)) return;
    denied = !chooseQuality(v);
    if (!denied) {
      scale = v;
      if (!changed()) setRenderScale(v === 'realistic' ? renderScale() : v);
      else if (!active()) {
        reload();
        return;
      }
    }
    sync();
  };
  const pickAa = (on: boolean): void => {
    aaNext = on;
    saveAntialias(on);
    sync();
  };
  const pickStats = (on: boolean): void => {
    saveStats(on);
    showStats(on);
    sync();
  };
  /** Reload so the anti-aliasing choice takes hold; a `?aa=` in the address would override it, so drop that. */
  let loading = false;
  const reload = (): void => {
    if (loading) return;
    loading = true;
    if (changed()) rememberLobby(!active());
    const u = new URL(location.href);
    u.searchParams.delete('aa');
    if (changed()) u.searchParams.delete('scale');
    reloadDisplay(u);
  };

  for (const { host, open, leaves } of hosts) {
    const id = `gfx${uid++}`;
    const box = el('details', 'gfxset');
    box.open = !!open;
    box.append(el('summary', '', t('Graphics')));
    const body = el('div', 'gfxbody');

    const scaleLabel = el('label', '', t('Graphics quality'));
    const scaleSel = el('select');
    scaleSel.name = 'gfxscale';
    scaleSel.setAttribute('aria-describedby', `${id}res`);
    for (const s of SCALES) {
      const o = el('option', '', t('{a}: {b}', { a: t(s.label), b: t(s.hint) }));
      o.value = String(s.v);
      scaleSel.append(o);
    }
    scaleLabel.append(scaleSel);
    const res = el('small', 'gfxres');
    res.id = `${id}res`;
    scaleSel.addEventListener('change', () =>
      pickScale(scaleSel.value === 'realistic' ? 'realistic' : Number(scaleSel.value)),
    );

    const aaLabel = el('label', 'check');
    const aaBox = el('input');
    aaBox.type = 'checkbox';
    aaBox.name = 'gfxaa';
    aaBox.disabled = aaUnsupported;
    aaBox.setAttribute('aria-describedby', `${id}note`);
    aaLabel.append(aaBox, t('Smooth edges (anti-aliasing)'));
    aaBox.addEventListener('change', () => pickAa(aaBox.checked));

    const note = el('p', 'gfxnote');
    note.id = `${id}note`;
    note.setAttribute('role', 'status');
    const btn = el('button', 'btn', t('RELOAD NOW'));
    btn.type = 'button';
    btn.addEventListener('click', reload);
    const explanation = el('span');
    note.append(explanation, btn);

    const statsLabel = el('label', 'check');
    const statsBox = el('input');
    statsBox.type = 'checkbox';
    statsBox.name = 'gfxstats';
    statsLabel.append(statsBox, t('Show performance stats'));
    statsBox.addEventListener('change', () => pickStats(statsBox.checked));

    const motionLabel = el('label', '', t('Camera motion'));
    const motion = el('select');
    motion.name = 'gfxmotion';
    for (const [v, label] of [
      [1, t('Full motion')],
      [0.5, t('Reduced motion')],
      [0, t('Steady camera')],
    ] as const) {
      const opt = el('option', '', label);
      opt.value = String(v);
      motion.append(opt);
    }
    motionLabel.append(motion);
    const dimLabel = el('label', 'check');
    const dim = el('input');
    dim.type = 'checkbox';
    dim.name = 'gfxdim';
    dimLabel.append(dim, t('Reduce bright flashes'));
    const update = () => {
      saveComfort(Number(motion.value) as MotionAmount, dim.checked);
      sync();
    };
    dim.addEventListener('change', update);
    motion.addEventListener('change', update);
    body.append(scaleLabel, res, aaLabel);
    if (presentation === 'realistic') body.append(motionLabel, dimLabel);
    body.append(statsLabel);
    if (aaUnsupported) body.append(el('p', 'gfxnote', t('This browser cannot smooth edges.')));
    body.append(note);
    box.append(body);
    // On the pause card a click anywhere re-grabs the mouse: not while using these controls.
    box.addEventListener('mousedown', (e) => e.stopPropagation());
    host.append(box);
    panels.push({
      scale: scaleSel,
      res,
      aa: aaBox,
      note,
      explanation,
      button: btn,
      leaves: !!leaves,
      stats: statsBox,
      motion,
      dim,
    });
  }

  // gfx.ts resizes the canvas on the same event (its listener is registered first), so the size read here is the new one.
  window.addEventListener('resize', sync);
  showStats(statsOn());
  sync();
  return {
    applyOnReturn() {
      if (!changed() || active()) return false;
      reload();
      return true;
    },
  };
}
