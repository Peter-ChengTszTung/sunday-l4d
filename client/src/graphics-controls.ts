// Native controls keep keyboard, touch, focus and assistive labels in
// sync on both the lobby card and the in-game pause panel.
import { t } from './i18n';
import { reflections } from './reflections';
import { defaults, type DisplayProfile } from './render-options';
import { detectedPreset, levels, targets, preset, type Quality } from './quality-levels';
import { SCALES } from './gfxsettings';
import '../graphics-controls.css';

export const detailLevels = () => ({
  low: t('Low'),
  medium: t('Medium'),
  high: t('High'),
  ultra: t('Ultra'),
});

export function optionField(
  body: HTMLElement,
  id: string,
  name: string,
  caption: string,
  hint: string,
  entries: Record<string, string>,
  change: (value: string) => void,
) {
  const row = document.createElement('div');
  row.className = 'display-row';
  const select = document.createElement('select');
  select.name = name;
  select.id = id + name;
  const label = document.createElement('label');
  label.htmlFor = select.id;
  label.textContent = caption;
  const help = document.createElement('small');
  help.id = select.id + '-help';
  help.textContent = hint;
  select.setAttribute('aria-describedby', help.id);
  for (const [key, text] of Object.entries(entries)) select.add(new Option(text, key));
  select.addEventListener('change', () => change(select.value));
  row.append(label, select, help);
  body.append(row);
  return select;
}

export function rangeField(
  body: HTMLElement,
  id: string,
  name: string,
  caption: string,
  hint: string,
  min: number,
  max: number,
  change: (value: number) => void,
  suffix = '',
) {
  const row = document.createElement('div');
  row.className = 'display-row display-range';
  const input = document.createElement('input');
  input.type = 'range';
  input.name = name;
  input.id = id + name;
  input.min = String(min);
  input.max = String(max);
  input.step = '1';
  const label = document.createElement('label');
  label.htmlFor = input.id;
  label.textContent = caption;
  const value = document.createElement('output');
  value.htmlFor.add(input.id);
  const help = document.createElement('small');
  help.id = input.id + '-help';
  help.textContent = hint;
  input.setAttribute('aria-describedby', help.id);
  if (suffix === '%') {
    // A long drag could otherwise allocate every intermediate MSAA size.
    // Report each input immediately, settle when held and commit on release.
    let timer = 0;
    const apply = () => {
      clearTimeout(timer);
      if (input.isConnected) change(input.valueAsNumber);
    };
    input.addEventListener('input', () => {
      clearTimeout(timer);
      value.value = input.value + suffix;
      input.setAttribute('aria-valuetext', value.value);
      timer = window.setTimeout(apply, 90);
    });
    input.addEventListener('change', apply);
  } else input.addEventListener('input', () => change(input.valueAsNumber));
  row.append(label, value, input, help);
  body.append(row);
  return (n: number) => {
    input.disabled = n === 0;
    input.valueAsNumber = Math.max(n, min);
    value.value = String(n) + suffix;
    input.setAttribute('aria-valuetext', n === 0 ? t('Off') : String(n) + suffix);
  };
}

export function checkField(
  body: HTMLElement,
  id: string,
  name: string,
  caption: string,
  hint: string,
  change: (on: boolean) => void,
) {
  const row = document.createElement('div');
  row.className = 'display-row display-toggle';
  const label = document.createElement('label');
  label.className = 'check';
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.id = id + name;
  input.name = name;
  label.htmlFor = input.id;
  const help = document.createElement('small');
  help.id = input.id + '-help';
  input.setAttribute('aria-describedby', help.id);
  help.textContent = hint;
  label.append(input, caption);
  row.append(label, help);
  body.append(row);
  input.addEventListener('change', () => change(input.checked));
  return input;
}

export function qualityControls(
  body: HTMLElement,
  id: string,
  profile: DisplayProfile,
  capabilities: { samples: number; adaptive: boolean; shadows: boolean; volume: boolean },
  report: (result: ReturnType<DisplayProfile['set']>) => void,
) {
  const { mode } = profile;
  const advanced = document.createElement('details');
  advanced.className = 'display-advanced';
  const summary = document.createElement('summary');
  summary.textContent = t('Advanced graphics');
  const section = document.createElement('div');
  advanced.append(summary, section);
  const sync: ((q: Readonly<Quality>) => void)[] = [];
  const set = (change: Partial<Quality>) => {
    report(profile.set(change));
  };
  const presets = optionField(
    body,
    id,
    'gfxpreset',
    t('Graphics quality'),
    t('Choose a starting point. Changing an individual setting can create a custom profile.'),
    { ...detailLevels(), custom: t('Custom') },
    (key) => {
      const level = levels.find((v) => v === key);
      if (level) set(preset(mode, level));
      else {
        presets.value = detectedPreset(mode, profile.value);
        advanced.open = true;
        summary.focus();
      }
    },
  );
  sync.push((q) => {
    presets.value = detectedPreset(mode, q);
  });
  const scale = rangeField(
    body,
    id,
    'gfxresolution',
    t('Render resolution scale'),
    t('Percentage of the pixel density limit. The HUD and text stay at display resolution.'),
    50,
    100,
    (resolution) => set({ resolution }),
    '%',
  );
  sync.push((q) => scale(q.resolution));

  if (capabilities.adaptive) {
    const adaptive = checkField(
      body,
      id,
      'gfxadaptive',
      t('Adaptive resolution'),
      t('Adjust world resolution during heavy scenes. Hands and menus stay sharp.'),
      (adaptive) => set({ adaptive }),
    );
    const target = optionField(
      body,
      id,
      'gfxtarget',
      t('Target FPS'),
      t('Adaptive resolution aims for this frame rate. It does not cap FPS.'),
      Object.fromEntries(targets.map((fps) => [fps, t('{n} FPS', { n: fps })])),
      (v) => set({ target: Number(v) as Quality['target'] }),
    );
    sync.push((q) => {
      adaptive.checked = q.adaptive;
      target.value = String(q.target);
      target.disabled = !q.adaptive;
    });
  }

  if (mode === 'realistic') {
    const select = optionField(
      body,
      id,
      'gfxssr',
      t('Screen-Space Reflections (SSR)'),
      t('Reflect visible scenery on wet floors and water. Off keeps surface highlights.'),
      { off: t('Off'), ...detailLevels(), custom: t('Custom') },
      (key) => {
        const current = profile.value.ssr;
        set({ ssr: reflections(key, current.steps || 23, current.refine || 5) });
        if (key === 'custom') advanced.open = true;
      },
    );
    const steps = rangeField(
      section,
      id,
      'gfxmarch',
      t('Marching steps'),
      t('More samples help reflections catch thin objects.'),
      4,
      32,
      (n) => set({ ssr: reflections('custom', n, profile.value.ssr.refine) }),
    );
    const refine = rangeField(
      section,
      id,
      'gfxrefine',
      t('Refinement steps'),
      t('More steps locate the reflected edge more precisely.'),
      1,
      8,
      (n) => set({ ssr: reflections('custom', profile.value.ssr.steps, n) }),
    );
    sync.push((q) => {
      select.value = q.ssr.preset;
      steps(q.ssr.steps);
      refine(q.ssr.refine);
    });
  }

  const cap = optionField(
    section,
    id,
    'gfxscale',
    t('Pixel density limit'),
    t('Sharp uses up to two device pixels per CSS pixel. Higher limits help on dense displays.'),
    Object.fromEntries(SCALES.map((s) => [s.v, t('{a}: {b}', { a: t(s.label), b: t(s.hint) })])),
    (value) => set({ cap: Number(value) }),
  );
  // Numeric property enumeration would put the integer caps before 0.75.
  for (const s of SCALES) cap.append(cap.querySelector('option[value="' + s.v + '"]')!);
  sync.push((q) => {
    let opt = cap.querySelector<HTMLOptionElement>('option[data-custom]');
    if (SCALES.some((s) => s.v === q.cap)) opt?.remove();
    else {
      if (!opt) {
        opt = new Option();
        opt.dataset.custom = '1';
        cap.add(opt);
      }
      opt.value = String(q.cap);
      opt.textContent = t('Custom ({n}×)', { n: q.cap });
    }
    cap.value = String(q.cap);
  });

  const aa = checkField(
    section,
    id,
    'gfxaa',
    t('Smooth edges (anti-aliasing)'),
    capabilities.samples > 1
      ? t('Use {n}× multisampling to reduce jagged edges on geometry.', { n: capabilities.samples })
      : t('This browser cannot smooth edges.'),
    (antialias) => set({ antialias }),
  );
  aa.disabled = capabilities.samples <= 1;
  const filter = optionField(
    section,
    id,
    'gfxfilter',
    t('Texture filtering'),
    t('Anisotropic filtering keeps floors and angled surfaces sharp, up to the device limit.'),
    { 0: t('Match pixel density'), 1: t('Trilinear'), 4: '4×', 8: '8×', 16: t('16× Sharp') },
    (v) => set({ filter: Number(v) as Quality['filter'] }),
  );
  sync.push((q) => {
    aa.checked = !aa.disabled && q.antialias;
    filter.value = String(q.filter);
  });

  if (mode === 'realistic') {
    const effect = (
      key: 'shadows' | 'occlusion' | 'fog' | 'bloom',
      label: string,
      help: string,
    ) => {
      const select = optionField(
        section,
        id,
        'gfx' + key,
        label,
        help,
        key === 'shadows' ? detailLevels() : { off: t('Off'), ...detailLevels() },
        (value) => set({ [key]: value }),
      );
      sync.push((q) => {
        select.value = q[key];
      });
    };
    if (capabilities.shadows)
      effect(
        'shadows',
        t('Shadow quality'),
        t('Set the resolution of sunlight, lamp and flashlight shadows.'),
      );
    effect('occlusion', t('Ambient occlusion'), t('Add contact shading where surfaces meet.'));
    if (capabilities.volume)
      effect(
        'fog',
        t('Volumetric fog'),
        t('Set the detail of light shafts. Distance fog stays the same.'),
      );
    effect(
      'bloom',
      t('Bloom and post-processing'),
      t('Set the glow around bright lights. Colour grading and damage cues stay on.'),
    );
  }

  body.append(advanced);
  const reset = document.createElement('button');
  reset.className = 'display-reset';
  reset.type = 'button';
  reset.name = 'gfxdefaults';
  reset.textContent = t('Reset graphics to defaults');
  reset.addEventListener('click', () => set(defaults(mode)));
  body.append(reset);
  return () => {
    for (const show of sync) show(profile.value);
  };
}
