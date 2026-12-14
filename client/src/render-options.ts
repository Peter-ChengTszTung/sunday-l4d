import { query } from './gfxsettings';
import { displayOption, saveDisplayOption, temporaryDisplay } from './preferences';
import { reflections, reflectionPlan, type Reflections } from './reflections';

const key = 'chibi.realism.ssr';

function load(): Reflections {
  const preset = query('ssr');
  if (preset !== null) return reflections(preset, +(query('march') ?? 23), +(query('refine') ?? 5));
  try {
    const saved = JSON.parse(displayOption(key) ?? 'null');
    return reflections(saved?.preset, saved?.steps, saved?.refine);
  } catch {
    return reflections('high');
  }
}

export const reflectionSettings = {
  selected: load(),
  get temporary() {
    return temporaryDisplay(key);
  },
  select(choice: Reflections) {
    this.selected = reflections(choice.preset, choice.steps, choice.refine);
    rayPlan.set(reflectionPlan(this.selected));
    const value = JSON.stringify(this.selected);
    saveDisplayOption(key, value);
    return displayOption(key) === value;
  },
};
export const rayPlan = reflectionPlan(reflectionSettings.selected);
