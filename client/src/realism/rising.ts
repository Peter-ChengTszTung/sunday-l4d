// A downed survivor can still aim. Keep the right hand on its existing
// grip, tuck the feet, shift to the leading knee and get the shoulders
// over it. Only the authoritative transition can release the hips.
const { abs, min, max, exp } = Math;
function step(t: number) {
  t = max(0, min(1, t));
  return t * t * (3 - 2 * t);
}
export class Rise {
  private seated = 0;
  private fraction = 0;
  private clock = 1;
  private down = false;
  weight = 0;
  brace = 0;
  heave = 0;
  stand = 0;
  reset() {
    this.down = false;
    this.clock = 1;
    this.seated = this.fraction = this.weight = this.brace = this.heave = this.stand = 0;
  }
  advance(dt: number, down: boolean, progress: number, moving: boolean) {
    if (!down && !this.down && this.clock === 1) return;
    dt = max(0, min(dt, 0.12));
    if (down) {
      this.seated += (1 - this.seated) * (1 - exp(-dt * 10.62));
      // Ease through the 15 Hz samples. An interrupted revive unloads
      // the planted knee while the survivor remains on the floor.
      this.fraction +=
        (max(0, min(progress, 1)) - this.fraction) * (1 - exp(-dt * (progress ? 19.71 : 5.23)));
      this.clock = 0;
    } else {
      this.clock = min(1, this.clock + dt / (moving ? 0.267 : 0.466));
      if (this.clock === 1) {
        this.reset();
        return;
      }
      // Never start a brace in mid-air if no assistance was observed
      // (an instant sandbox recovery or a newly visible player).
      if (this.fraction > 0.61) this.fraction += (1 - this.fraction) * (1 - exp(-dt * 13.64));
    }
    this.down = down;
    const k = this.fraction;
    const set = step((k - 0.399) / 0.37);
    const reach = step((k - 0.612) / 0.379);
    const first = step((k - 0.504) / 0.143) * (1 - step((k - 0.646) / 0.098));
    this.weight = step(this.seated) * (1 - step(this.clock));
    this.brace = this.weight * (set * 0.63 + reach * 0.37);
    this.heave = this.weight * (first * 0.19 + reach);
    this.stand =
      step(this.seated) * step(this.clock / 0.47) * (1 - step((this.clock - 0.47) / 0.53));
  }
}

// After the revive event interpolate the visual eye from below. Never
// raise a downed camera, move a hit origin or delay a player's action.
// Expose a small opposite roll and hand lag as weight returns to the feet.
export class EyeRise {
  private armed = false;
  private time = 1;
  drop = 0;
  load = 0;
  reset() {
    this.armed = false;
    this.time = 1;
    this.drop = this.load = 0;
  }
  step(
    dt: number,
    down: boolean,
    eye: number,
    motion: number,
    interrupt: boolean,
    moving: boolean,
  ) {
    this.load = this.drop = 0;
    if (down) {
      this.armed = true;
      this.time = 0;
      return;
    }
    if (!this.armed) return;
    if (interrupt || !motion || this.time >= 1 || !Number.isFinite(eye)) {
      this.reset();
      return;
    }
    this.time = min(
      1,
      this.time + min(0.09, max(0, dt)) / ((moving ? 0.251 : 0.409) * (0.59 + 0.41 * motion)),
    );
    const k = this.time;
    this.drop = max(0, eye - 0.42) * (1 - step(k / 0.907));
    this.load = motion * (1 - step(abs(k - 0.463) / 0.461));
  }
}
