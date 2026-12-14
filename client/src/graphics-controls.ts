// Native controls keep keyboard, touch, focus and assistive labels in
// sync on both the lobby card and the in-game pause panel.
import { t } from './i18n';
import { reflections } from './reflections';
import { reflectionSettings } from './render-options';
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
  input.addEventListener('input', () => change(input.valueAsNumber));
  row.append(label, value, input, help);
  body.append(row);
  return (n: number) => {
    input.disabled = n === 0;
    input.valueAsNumber = Math.max(n, min);
    value.value = String(n);
    input.setAttribute('aria-valuetext', n === 0 ? t('Off') : String(n));
  };
}

export function advancedGraphics(body: HTMLElement, id: string, save: (ok: boolean) => void) {
  const details = document.createElement('details');
  details.className = 'display-advanced';
  const summary = document.createElement('summary');
  summary.textContent = t('Advanced graphics');
  const section = document.createElement('div');
  details.append(summary, section);
  body.append(details);
  const select = optionField(
    section,
    id,
    'gfxssr',
    t('Screen-Space Reflections (SSR)'),
    t('Reflect visible scenery on wet floors and water. Off keeps surface highlights.'),
    { off: t('Off'), ...detailLevels(), custom: t('Custom') },
    (key) => {
      const current = reflectionSettings.selected;
      save(reflectionSettings.select(reflections(key, current.steps || 23, current.refine || 5)));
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
    (n) =>
      save(reflectionSettings.select(reflections('custom', n, reflectionSettings.selected.refine))),
  );
  const refine = rangeField(
    section,
    id,
    'gfxrefine',
    t('Refinement steps'),
    t('More steps locate the reflected edge more precisely.'),
    1,
    8,
    (n) =>
      save(reflectionSettings.select(reflections('custom', reflectionSettings.selected.steps, n))),
  );
  return () => {
    const r = reflectionSettings.selected;
    select.value = r.preset;
    steps(r.steps);
    refine(r.refine);
  };
}
