// A paper roll for the pier. E minor, one slot per eighth-note. The
// upper reed misses some holes in the third pass. Each bar is 1.5 s.
const melody = [
  [7, 10, 15, null, 14, 10],
  [7, null, 3, 0, -2, 0],
  [1, null, 5, 8, 12, 17],
  [14, null, null, 10, 7, null],
  [12, 11, 10, 7, 3, null],
  [5, 8, 12, 14, 15, null],
  [14, 10, 7, null, 2, -2],
  [0, null, null, null, -2, 3],
];
const changes = [0, -5, 1, -2, 0, -4, -2, 0];
/** One short valve may speak twice, lightly out of tune. Intervals are
 * semitones relative to A3. Keep the lower rank well under the melody. */
export function roll(beat: number, play: (step: number, vol: number, at: number) => void) {
  const i = Math.floor(beat / 6) % 8,
    k = beat % 6,
    v = Math.floor(beat / 48) % 5,
    base = changes[i] + 7;
  const degree = melody[i][k];
  if (degree !== null && !(v === 2 && (beat % 5 === 0 || k === 3))) {
    const a = degree + 7 + (v === 3 ? -12 : 0);
    play(a, 0.119, k === 0 ? 0.008 : 0.016);
    if (v !== 1 && k % 2 === 0) play(a - 12 + 0.071, 0.064, 0.032);
  }
  if (k === 0) play(base - 12, 0.114, 0.002);
  else if (k === 2 || k === 4) play(base + (k === 4 ? 3 : 7), 0.071, 0.018);
}

// Keep both ranks inside the mixer's playback-rate limit, preserving
// the upper melody instead of clamping its highest notes together.
export function register(step: number) {
  return step > 9
    ? { name: 'piccolo' as const, speed: 2 ** ((step - 12) / 12) }
    : { name: 'pipe' as const, speed: 2 ** (step / 12) };
}
