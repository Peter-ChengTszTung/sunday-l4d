// Optional frame pacing for the world colour, depth and post targets only.
// Eighteenths are exact 16:9 sizes on the 1440 × 810 reference display.
// Leave the display, foreground and the pixel-based LOD policy alone.
const full = 18,
  floor = 12;
const windowFrames = 20;
export class WorldScale {
  private step = full;
  private samples = 0;
  private total = 0;
  private peak = 0;
  private late = 0;
  private stable = 0;
  private settle = 0;
  private probing = false;
  private recovery = 4000;
  changes = 0;

  get ratio() {
    return this.step / full;
  }
  size(width: number, height: number): [number, number] {
    // Don't shrink an already small canvas. Keep its original orientation.
    const r = Math.min(
      1,
      Math.max(this.ratio, 960 / Math.max(width, height), 540 / Math.min(width, height)),
    );
    return [Math.max(1, Math.round(width * r)), Math.max(1, Math.round(height * r))];
  }
  private clear() {
    this.samples = 0;
    this.total = 0;
    this.peak = 0;
    this.late = 0;
  }
  reset() {
    this.clear();
    this.step = full;
    this.settle = 0;
    this.stable = 0;
    this.probing = false;
    this.recovery = 4000;
    this.changes = 0;
  }
  /** Accept display intervals only. Returns true when attachments need resizing. */
  advance(ms: number, target = 60): boolean {
    const budget = 1000 / target;
    if (!(ms > 0 && ms < 250)) {
      this.clear();
      this.stable = 0;
      return false;
    }
    // Discard reallocation and queued frames after a change. Bound the weight
    // of a single long task and require several misses in the same window.
    if (this.settle > 0) {
      this.settle--;
      return false;
    }
    const interval = Math.min(ms, 2 * budget);
    this.total += interval;
    this.peak = Math.max(this.peak, interval);
    if (ms > budget * 1.055) this.late++;
    if (++this.samples < windowFrames) return false;
    const span = this.total,
      mean = (span - this.peak) / (windowFrames - 1);
    const over = mean > budget * 1.032 && (this.late >= 4 || mean > budget * 1.05);
    this.clear();
    const previous = this.step;
    if (over) {
      // A failed attempt to restore detail needs more time before retrying.
      // At a refresh cap there is no timing signal for spare GPU capacity.
      if (this.probing) this.recovery = Math.min(32000, this.recovery * 2);
      this.probing = false;
      this.stable = 0;
      this.step = Math.max(floor, this.step - (mean > budget * 1.28 ? 2 : 1));
    } else if (this.step < full || this.probing) {
      if (mean <= budget * 1.017) this.stable += span;
      else this.stable = 0;
      if (this.stable >= 1400 && this.probing) {
        this.probing = false;
        this.recovery = 4000;
      }
      if (this.stable >= this.recovery && this.step < full) {
        this.step++;
        this.probing = true;
        this.stable = 0;
      }
    }
    if (previous === this.step) return false;
    this.settle = 8;
    this.changes++;
    return true;
  }
}
