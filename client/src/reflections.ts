// Server and world data never depend on reflection quality. A single
// uniform block can switch presets without recompiling on slider input.
export const reflectionPresets = {
  off: [0, 0],
  low: [8, 2],
  medium: [16, 3],
  high: [23, 5],
  ultra: [32, 8],
} as const;
export type ReflectionPreset = keyof typeof reflectionPresets | 'custom';
export interface Reflections {
  preset: ReflectionPreset;
  steps: number;
  refine: number;
}
export function reflections(preset: unknown, steps?: number, refine?: number): Reflections {
  const bound = (value: number | undefined, lo: number, hi: number, fallback: number) =>
    typeof value === 'number' && Number.isFinite(value)
      ? Math.min(hi, Math.max(lo, Math.round(value)))
      : fallback;
  if (preset === 'custom')
    return {
      preset,
      steps: bound(steps, 4, 32, 23),
      refine: bound(refine, 1, 8, 5),
    };
  const selected =
    typeof preset === 'string' && Object.hasOwn(reflectionPresets, preset)
      ? (preset as keyof typeof reflectionPresets)
      : 'high';
  const [n, k] = reflectionPresets[selected];
  return { preset: selected, steps: n, refine: k };
}

/**
 * Keep both endpoints of High's geometric march. For N intervals, choose
 * r^N = 1.145^23 then rescale the first interval by (r-1)/.145.
 * This keeps the sum of all N lengths, including per-pixel jitter,
 * invariant. The small initial offset is independent of step count.
 */
export function reflectionPlan({ steps, refine }: Reflections) {
  if (steps === 0) return new Float32Array(4);
  const growth = 1.145 ** (23 / steps);
  return new Float32Array([steps, refine, steps === 23 ? 1 : (growth - 1) / 0.145, growth]);
}
