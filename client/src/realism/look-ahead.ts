// Prepare the next few metres of scenery in genuine browser idle slices.
// The current camera is never made to wait for a queue. Demand always wins.
// A prepared mesh belongs to the level, including when it is never used.
export type PendingMesh = {
  built: boolean;
  build(): { bytes: number; ms: number };
};
export interface Neighbourhood {
  group: {
    list: readonly { x: number; y: number; z: number; region?: number }[];
    model: { radius: number; range?: number; detail: number };
  };
  lod: readonly PendingMesh[];
}

export class LookAhead {
  private handle?: number;
  private x = Infinity;
  private y = 0;
  private z = 0;
  private dirty = false;
  private queue: PendingMesh[] = [];
  private spare = new Map<PendingMesh, number>();
  private regions?: Uint8Array;
  private readonly budget = 4 * 1024 * 1024;
  readonly stats = { prepared: 0, needed: 0, bytes: 0, ms: 0, peak: 0 };
  get scheduled() {
    return this.handle !== undefined;
  }
  constructor(
    private readonly sources: readonly Neighbourhood[],
    private readonly grass: string | null,
  ) {}

  /** Calling this never constructs models on the input or rendering path. */
  move(x: number, y: number, z: number, regions?: Uint8Array) {
    this.regions = regions;
    if (document.hidden || (x - this.x) ** 2 + (y - this.y) ** 2 + (z - this.z) ** 2 < 2 ** 2)
      return;
    this.x = x;
    this.y = y;
    this.z = z;
    this.dirty = true;
    this.schedule();
  }

  take(mesh: PendingMesh) {
    const bytes = this.spare.get(mesh);
    if (bytes === undefined) return;
    this.spare.delete(mesh);
    this.stats.needed++;
    this.stats.bytes -= bytes;
    if (this.dirty || this.queue.length) this.schedule();
  }

  private schedule() {
    if (this.handle === undefined && this.stats.bytes < this.budget)
      this.handle = requestIdleCallback(this.work);
  }
  private work = (slice: IdleDeadline) => {
    this.handle = undefined;
    if (document.hidden) {
      this.x = Infinity;
      return;
    }
    if (slice.timeRemaining() < 3) {
      this.schedule();
      return;
    }
    if (this.dirty) {
      this.dirty = false;
      this.plan();
    }
    if (slice.timeRemaining() >= 2.5) {
      // Never issue more than one full mesh in one callback. A pending
      // visibility change may have consumed the stream in the meantime.
      while (this.queue.length) {
        const mesh = this.queue.pop()!;
        if (mesh.built) continue;
        const { bytes, ms } = mesh.build();
        this.spare.set(mesh, bytes);
        this.stats.prepared++;
        this.stats.bytes += bytes;
        this.stats.ms += ms;
        this.stats.peak = Math.max(this.stats.peak, ms);
        break;
      }
    }
    if (this.queue.length) this.schedule();
  };

  private plan() {
    const next: { idle: PendingMesh; distance: number }[] = [];
    // Use the same LOD boundary as the visible stream. Allow an extra
    // 5 m for a sprint. Don't build the distant representation of an
    // object simply because another copy is already in arm's reach.
    for (const {
      group: { list, model },
      lod,
    } of this.sources) {
      if (model.range && this.grass === '0') continue;
      for (let i = 0; i < lod.length; i++) {
        const idle = lod[i];
        if (idle.built || (i === 0 && model.range && this.grass === 'low')) continue;
        let distance = Infinity;
        for (const p of list) {
          const dx = p.x - this.x,
            dy = p.y - this.y,
            dz = p.z - this.z;
          const d2 = dx * dx + dy * dy + dz * dz;
          if (
            this.regions &&
            p.region !== undefined &&
            !this.regions[p.region] &&
            d2 > (model.radius + 8) ** 2
          )
            continue;
          if (i && this.grass !== 'low' && d2 < (model.radius + Math.max(0, model.detail - 4)) ** 2)
            continue;
          if (d2 < distance) distance = d2;
        }
        distance = Math.sqrt(distance) - model.radius;
        if (i === 0) {
          if (distance > Math.min(18, 5 + model.detail)) continue;
        } else if (distance > Math.min(21, (model.range ?? 21) + 4)) continue;
        next.push({ idle, distance });
      }
    }
    next.sort((a, b) => b.distance - a.distance);
    this.queue = next.map((item) => item.idle);
  }

  dispose() {
    if (this.handle !== undefined) cancelIdleCallback(this.handle);
    this.handle = undefined;
    this.queue.length = 0;
    this.spare.clear();
    this.stats.bytes = 0;
  }
}
