import { panels as life } from '../../panel-life';
import { comfort, saveComfort, type MotionAmount } from '../comfort';
import { t } from '../../i18n';
import type { Sfx } from '../../audio';
import { strips, type Strip } from '../../sound/mixer';
import { button, el, icon, node, type Icon } from './symbols';

export function fold(caption: string, mark: Icon, open = false) {
  const details = node('details', 'gfxset');
  const summary = node('summary', '', caption);
  summary.prepend(icon(mark));
  details.append(summary);
  details.open = open;
  return details;
}
const key = 'chibi.legibility.1';
const within = (value: number, lo: number, hi: number) =>
  Number.isFinite(value) ? Math.max(lo, Math.min(hi, Math.round(value))) : 100;
function preferences() {
  let values;
  try {
    values = JSON.parse(localStorage.getItem(key) ?? '{}');
  } catch {
    /* private window */
  }
  return {
    hud: within(values?.hud, 85, 150),
    subtitles: within(values?.subtitles, 100, 200),
    contrast: values?.contrast === true,
  };
}

export function configure(sfx: Sfx) {
  life.onClose(() => {
    const root = document.documentElement;
    root.style.removeProperty('--hud-scale');
    root.style.removeProperty('--caption-scale');
    root.classList.remove('high-contrast', 'large-display', 'large-captions');
  });
  const mix = sfx.mix;
  const names: Record<Strip, string> = {
    master: t('Master volume'),
    music: t('Music'),
    environment: t('Ambience'),
    effects: t('Effects'),
    radio: t('Radio'),
    interface: t('Interface'),
  };
  const sync: (() => void)[] = [];
  const prefs = preferences();
  const reflect = () => {
    const root = document.documentElement;
    root.style.setProperty('--hud-scale', String(prefs.hud / 100));
    root.style.setProperty('--caption-scale', String(prefs.subtitles / 100));
    root.classList.toggle('high-contrast', prefs.contrast);
    root.classList.toggle('large-display', prefs.hud > 116);
    root.classList.toggle('large-captions', prefs.subtitles > 135);
  };
  const update = () => {
    reflect();
    try {
      localStorage.setItem(key, JSON.stringify(prefs));
    } catch {
      /* transient */
    }
    sync.forEach((show) => show());
  };
  function slider(
    label: string,
    read: () => number,
    apply: (v: number) => void,
    min: number,
    max: number,
  ) {
    const row = node('label', 'level');
    const control = node('input'),
      amount = node('span', 'amount');
    control.type = 'range';
    control.min = String(min);
    control.max = String(max);
    control.setAttribute('aria-label', label);
    amount.setAttribute('aria-hidden', 'true');
    control.addEventListener('input', () => {
      apply(control.valueAsNumber);
      sync.forEach((show) => show());
    });
    sync.push(() => {
      const value = Math.round(read());
      if (control.valueAsNumber !== value) control.value = String(value);
      control.setAttribute('aria-valuetext', value + '%');
      control.style.setProperty('--value', ((value - min) * 100) / (max - min) + '%');
      amount.textContent = value + '%';
    });
    row.append(node('span', '', label), control, amount);
    return row;
  }
  for (const name of ['lobby', 'pause']) {
    const host = el(name + 'gfx');
    host.querySelector('summary')!.prepend(icon('screen'));
    const mixer = fold(t('Audio'), 'speaker');
    mixer.id = name + 'mix';
    const bank = node('div', 'levels');
    for (const strip of strips) {
      bank.append(
        slider(
          names[strip],
          () => mix.levels[strip] * 100,
          (v) => mix.set(strip, v / 100),
          0,
          100,
        ),
      );
    }
    const restore = button('retry', t('Reset volume'));
    restore.addEventListener('click', () => {
      for (const k of strips) mix.set(k, 1);
      sync.forEach((show) => show());
      sfx.wayfind();
    });
    bank.append(restore);
    mixer.append(bank);
    const legibility = fold(t('Readability'), 'access');
    legibility.id = name + 'read';
    const controls = node('div', 'levels');
    controls.append(
      slider(
        t('HUD size'),
        () => prefs.hud,
        (k) => {
          prefs.hud = k;
          update();
        },
        85,
        150,
      ),
    );
    controls.append(
      slider(
        t('Subtitle size'),
        () => prefs.subtitles,
        (k) => {
          prefs.subtitles = k;
          update();
        },
        100,
        200,
      ),
    );
    const check = node('label', 'check'),
      box = node('input');
    box.type = 'checkbox';
    box.onchange = () => {
      prefs.contrast = box.checked;
      update();
    };
    sync.push(() => {
      box.checked = prefs.contrast;
    });
    check.append(box, t('High contrast'));
    const sample = node('p', 'sample', t('Follow the streetlights.'));
    controls.append(check, sample);
    legibility.append(controls);
    host.append(mixer, legibility);
  }
  reflect();
  sync.forEach((show) => show());
}

export function cameraControls(body: HTMLElement, sync: () => void) {
  const motionLabel = node('label', '', t('Camera motion'));
  const motion = node('select');
  motion.name = 'gfxmotion';
  for (const [v, label] of [
    [1, t('Full motion')],
    [0.5, t('Reduced motion')],
    [0, t('Steady camera')],
  ] as const) {
    const opt = node('option', '', label);
    opt.value = String(v);
    motion.append(opt);
  }
  motionLabel.append(motion);
  const dimLabel = node('label', 'check');
  const dim = node('input');
  dim.type = 'checkbox';
  dim.name = 'gfxdim';
  dimLabel.append(dim, t('Reduce bright flashes'));
  const update = () => {
    saveComfort(Number(motion.value) as MotionAmount, dim.checked);
    sync();
  };
  dim.addEventListener('change', update);
  motion.addEventListener('change', update);
  body.append(motionLabel, dimLabel);
  return () => {
    motion.value = String(comfort.motion);
    dim.checked = comfort.dim;
  };
}
