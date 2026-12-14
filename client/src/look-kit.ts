import type { Mat4 } from 'playcanvas';
import type { Geo } from './geo';

/** What a look may ask of the world besides its batch (world.ts hands these in). */
export interface LookKit {
  /** A lettered plate `w` x `h` m centred on `m`'s origin in its xy plane, read from +z (the chapter's sign atlas). */
  sign(text: string, m: Mat4, w: number, h: number, fg: number, bg: number, lit?: boolean): void;
  /** A lamp that flashes (atmo.ts `blinks`), at a point of the world. */
  blink(x: number, y: number, z: number, size: number, color: number): void;
  /** A piece that is lit (a light strip, a bulb): unlit and unfogged, in the world's one glow mesh. `m` is in the world. */
  glow?(g: Geo, color: number, m: Mat4): void;
  /** A soft halo at a point of the world (atmo.ts `glows`), `k` its strength at night. */
  halo?(x: number, y: number, z: number, size: number, color: number, k: number): void;
  /** How dark the chapter is: 0 by day, 1 at night. */
  night?: number;
  /** The ceiling over tile (tx, tz) of storey `lv`, in metres above that floor; 0 under the sky or under glazing. */
  ceil?(tx: number, tz: number, lv: number): number;
  /** The glazing of an atrium over the point (x, z) metres, in metres above the floor at height `y`; 0 where there is none. */
  skylight?(x: number, z: number, y: number): number;
  /** Whether tile (tx, tz) is water, or off the map (a crane booms out over it). */
  water?(tx: number, tz: number): boolean;
  /** Water surface Y level (metres) so moored barge/ferry blueprints float cleanly at waterline. */
  waterY?: number;
}
