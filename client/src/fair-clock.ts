/** Seconds remaining are rounded up by the server. Follow the transitions
 * between whole seconds, keeping fractional motion between packets. A late
 * arrival starts inside the correct beat, without replaying missed notes. */
export class FairClock {
  time = 0;
  angle = 0;
  lift = 0;
  beat = -1;
  private remaining = -1;
  private rolling = false;
  private coast = 0;
  private last = -1;
  private correction = 0;
  constructor(readonly duration: number) {}
  advance(dt: number, run: boolean, past: boolean, remaining?: number) {
    if (!run && !past) {
      this.correction = this.angle = this.time = this.lift = this.coast = 0;
      this.last = this.beat = this.remaining = -1;
      this.rolling = false;
      return;
    }
    this.beat = -1;
    if (run) {
      const seconds = remaining ?? -1;
      const boundary = seconds < 0 ? 0 : Math.max(0, this.duration - seconds);
      const error = boundary - this.time;
      if (!this.rolling || (Math.abs(error) > 1.6 && seconds >= 0)) this.time = boundary;
      else if (this.remaining !== seconds) {
        // Remove late-join phase error on the next real boundary.
        const rate = error > 0.12 ? 0.312 : 0.041;
        this.correction = Math.max(-rate, Math.min(rate, error));
      }
      if (Math.abs(this.correction) > 0.00001) {
        const delta = Math.max(-0.117 * dt, Math.min(0.253 * dt, this.correction));
        this.correction -= delta;
        this.time += delta;
      }
      this.time += dt;
      this.rolling = true;
      this.remaining = seconds;
      this.coast = 0;
      // One turn in six seconds. A brief run-up then opposing vertical
      // movement so the horses rise alternately with each organ phrase.
      const t = this.time;
      this.angle = 60 * (t - 0.59 * (1 - Math.exp(-t / 0.59)));
      const key = Math.min(this.duration * 4 - 1, Math.floor(t * 4));
      if (key > this.last) {
        this.beat = key;
        this.last = key;
      }
    } else {
      // The bridge is down. The drum brakes to a crawl.
      this.angle += dt * (12 + 48 * Math.exp(-this.coast * 0.81));
      this.coast += dt;
      this.rolling = false;
    }
    this.lift = 0.174 * Math.sin((this.angle * Math.PI) / 45);
  }
}
