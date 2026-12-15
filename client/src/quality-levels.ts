// Display policies only. No fields in this file are sent to the room.
import { anisotropyFor, type Presentation } from './gfxsettings';
import { reflections, type Reflections } from './reflections';

export const levels = ['low', 'medium', 'high', 'ultra'] as const;
export type Detail = (typeof levels)[number];
export const targets = [30, 45, 60, 90, 120] as const;
export const filters = [0, 1, 4, 8, 16] as const;
export interface Quality {
  cap: number;
  resolution: number;
  antialias: boolean;
  filter: (typeof filters)[number];
  adaptive: boolean;
  target: (typeof targets)[number];
  shadows: Detail;
  occlusion: Detail | 'off';
  fog: Detail | 'off';
  bloom: Detail | 'off';
  ssr: Reflections;
}

export function preset(mode: Presentation, level: Detail): Quality {
  const real = mode === 'realistic',
    ultra = level === 'ultra',
    low = level === 'low',
    medium = level === 'medium';
  return {
    cap: ultra ? 3 : 2,
    resolution: low ? 75 : medium ? 90 : 100,
    antialias: !low,
    filter: low ? 4 : medium ? 8 : 16,
    adaptive: false,
    target: 60,
    shadows: level,
    occlusion: level,
    fog: level,
    bloom: level,
    ssr: reflections(real ? level : 'off'),
  };
}
export function detectedPreset(mode: Presentation, q: Quality): Detail | 'custom' {
  const actual = q.filter || anisotropyFor(q.cap);
  for (const level of levels) {
    const v = preset(mode, level);
    if (
      v.cap !== q.cap ||
      v.resolution !== q.resolution ||
      v.antialias !== q.antialias ||
      v.filter !== actual
    )
      continue;
    if (mode === 'classic') return level;
    if (
      !q.adaptive &&
      v.shadows === q.shadows &&
      v.occlusion === q.occlusion &&
      v.fog === q.fog &&
      v.bloom === q.bloom &&
      v.ssr.preset === q.ssr.preset
    )
      return level;
  }
  return 'custom';
}
export function validChoice<T extends string | number>(
  choice: unknown,
  options: readonly T[],
  fallback: T,
): T {
  return options.find((option) => option === choice) ?? fallback;
}
export function normalise(value: Partial<Quality>, defaults: Quality): Quality {
  const detail = (v: unknown, alt: Quality['bloom']) =>
    v === 'off' ? 'off' : validChoice(v, levels, alt);
  const numeric = (value: unknown, low: number, high: number, fallback: number) =>
    typeof value === 'number' && Number.isFinite(value)
      ? Math.max(low, Math.min(high, value))
      : fallback;
  return {
    cap: numeric(value.cap, 0.25, 3, defaults.cap),
    resolution: Math.round(numeric(value.resolution, 50, 100, defaults.resolution)),
    antialias: typeof value.antialias === 'boolean' ? value.antialias : defaults.antialias,
    filter: validChoice(value.filter, filters, defaults.filter),
    adaptive: typeof value.adaptive === 'boolean' ? value.adaptive : defaults.adaptive,
    target: validChoice(value.target, targets, defaults.target),
    shadows: validChoice(value.shadows, levels, defaults.shadows),
    occlusion: detail(value.occlusion, defaults.occlusion),
    fog: detail(value.fog, defaults.fog),
    bloom: detail(value.bloom, defaults.bloom),
    ssr: value.ssr
      ? reflections(value.ssr.preset, value.ssr.steps, value.ssr.refine)
      : defaults.ssr,
  };
}

// All samples use the same world-space distance and caster extents.
export const shadowSize = { low: 1024, medium: 1536, high: 2048, ultra: 3072 };
export const occlusionSamples = { off: 0, low: 6, medium: 8, high: 12, ultra: 20 };
export const volumeSamples = { off: 0, low: 8, medium: 13, high: 19, ultra: 28 };
export const glareReduction = { off: 8, low: 8, medium: 6, high: 4, ultra: 3 };
export const fogReduction = { off: 6, low: 6, medium: 5, high: 4, ultra: 3 };
