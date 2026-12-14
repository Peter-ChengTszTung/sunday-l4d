// Lobby and pause use the same local display profile.
import { reloadDisplay } from './preferences';
import { rememberLobby } from './lobby';
import * as pc from 'playcanvas';
import { app, device, view } from './presentation';
import { MODES, chooseMode, presentation, statsOn, saveStats, query } from './gfxsettings';
import { t } from './i18n';
import { checkField, optionField, qualityControls } from './graphics-controls';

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

export function initGraphicsUi(
  hosts: { host: HTMLElement; open?: boolean; leaves?: boolean }[],
  active: () => boolean,
) {
  const profile = view.graphics.quality;
  const real = profile.mode === 'realistic';
  const reduced = matchMedia('(pointer: coarse)').matches;
  const pacing = 'adaptive' in view ? view.adaptive : undefined;
  const capabilities = {
    adaptive: !!pacing?.available,
    samples: device.maxSamples,
    shadows: real && !reduced && !['0', 'low'].includes(query('shadows') ?? ''),
    volume:
      real && !reduced && query('haze') !== '0' && !['0', 'low'].includes(query('post') ?? ''),
  };
  let mode = presentation;
  const changed = () => mode !== presentation;
  let message = '';
  const refresh: (() => void)[] = [];
  const readouts: HTMLElement[][] = [];
  const resolution = () => {
    const [w, h] = pacing?.available ? pacing.stats().world : [device.width, device.height];
    const dw = Math.round(device.clientRect.width * devicePixelRatio);
    const dh = Math.round(device.clientRect.height * devicePixelRatio);
    const fps = app.stats.frame.fps;
    const values = [
      w + ' × ' + h,
      dw + ' × ' + dh,
      (fps > 0 ? Math.round(fps) : '–') + ' FPS',
      profile.temporary ? t('Saved in this tab only.') : '',
    ];
    for (const meter of readouts) {
      for (let i = 0; i < values.length; i++) {
        if (meter[i].textContent !== values[i]) meter[i].textContent = values[i];
      }
    }
  };
  const sync = () => {
    for (const update of refresh) update();
    resolution();
  };
  let loading = false;
  const reload = () => {
    if (loading) return;
    loading = true;
    rememberLobby(!active());
    const url = new URL(location.href);
    url.searchParams.delete('scale');
    reloadDisplay(url);
  };
  const apply = (result: ReturnType<typeof profile.set>) => {
    message =
      result === 'failed'
        ? t('Could not apply that change. Previous settings restored.')
        : result === 'unsaved'
          ? t('This browser could not save the quality setting.')
          : '';
    sync();
  };

  for (const { host, open, leaves } of hosts) {
    const id = 'gfx' + uid++;
    const box = el('details', 'gfxset');
    box.open = !!open;
    box.append(el('summary', '', t('Graphics')));
    const body = el('div', 'gfxbody');
    const res = el('div', 'gfxres display-meter');
    const cells = [t('Render size'), t('Display size'), t('Frame rate')].map((label) => {
      const cell = el('div');
      const value = el('b');
      cell.append(el('span', '', label), value);
      res.append(cell);
      return value;
    });
    const notice = el('span');
    res.append(notice);
    readouts.push([...cells, notice]);
    body.append(res);
    const note = el('p', 'gfxnote');
    note.id = id + 'note';
    note.setAttribute('role', 'status');
    const button = el('button', 'btn', t('RELOAD AND LEAVE'));
    button.type = 'button';
    button.addEventListener('click', reload);
    const explanation = el('span');
    note.append(explanation, button);
    body.append(note);
    const modeSelect = optionField(
      body,
      id,
      'gfxmode',
      t('Graphics mode'),
      leaves
        ? t('Mode changes take effect back in the lobby.')
        : t('Changing mode reloads this page. You can play with either mode in any room.'),
      Object.fromEntries(MODES.map((o) => [o.value, t(o.label)])),
      (key) => {
        const choice = MODES.find((o) => o.value === key);
        if (!choice) return;
        if (!chooseMode(choice.value)) return apply('unsaved');
        mode = choice.value;
        if (changed() && !active()) return reload();
        apply('ok');
      },
    );
    const quality = qualityControls(body, id, profile, capabilities, apply);
    const camera = 'cameraControls' in view ? view.cameraControls(body, sync) : undefined;
    const stats = checkField(
      body,
      id,
      'gfxstats',
      t('Show performance stats'),
      t('Show FPS, frame costs and draw calls while playing.'),
      (enabled) => {
        saveStats(enabled);
        showStats(enabled);
        sync();
      },
    );
    refresh.push(() => {
      modeSelect.value = mode;
      note.hidden = !message && !changed();
      explanation.textContent =
        message ||
        (changed()
          ? t(
              'Your graphics mode will change when you return to the lobby. Reloading leaves this game.',
            )
          : '');
      button.hidden = !changed();
      quality();
      camera?.();
      stats.checked = !!mini;
    });
    box.append(body);
    box.addEventListener('mousedown', (e) => e.stopPropagation());
    box.addEventListener('toggle', resolution);
    host.append(box);
  }
  let sampled = 0;
  const sample = () => {
    const now = performance.now();
    if (now - sampled >= 500) {
      sampled = now;
      resolution();
    }
  };
  app.on('postrender', sample);
  device.on('resizecanvas', resolution);
  if (pacing) pacing.onResize = resolution;
  showStats(statsOn());
  sync();
  return {
    applyOnReturn() {
      if (!changed() || active()) return false;
      reload();
      return true;
    },
    destroy() {
      app.off('postrender', sample);
      device.off('resizecanvas', resolution);
      if (pacing) pacing.onResize = undefined;
    },
  };
}
