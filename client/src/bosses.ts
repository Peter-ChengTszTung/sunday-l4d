// Signature bosses and the new special/survivor effects on the client (docs/boss-contract.md). main.ts calls into
// one BossView: every boss/special event lands in a method here, and `update` runs once a frame after the remotes.
//
// Owner (phase 2): the renderer agent. Everything here is a PLACEHOLDER that only reuses FX bursts so playtests show
// something; replace the bodies (models, overlays, beams, rings, markers, outlines) and keep the method signatures,
// or agree a change with whoever calls them (main.ts). Positions: metres; y = floor height unless noted.
import { BFX, BPART } from '../../shared/bosses';
import type { Level } from '../../shared/level';
import type { FX } from './fx';
import type { Hud } from './hud';
import type { Mate, Zed } from './remotes';
import type { V3 } from './shots';

export interface BossViewDeps {
  fx: FX; hud: Hud;
  /** Zombies and teammates as shown (client/src/remotes.ts): read only. */
  zeds: Map<number, Zed>; mates: Map<number, Mate>;
}
/** What a frame needs: the camera, the level, open doors, and your own state. */
export interface BossFrame {
  cam: V3; level: Level; doors: number; time: number;
  /** You: id, position (y: feet), PSTATUS bits, seconds left knocked / under a sheet, and the zombie holding you (0 = none). */
  me: { id: number; x: number; y: number; z: number; status: number; kdT: number; sheetT: number; pinBy: number };
}

export class BossView {
  constructor(private readonly d: BossViewDeps) {}

  /** A signature boss (ZT `type`) arrived ('boss' event). main.ts already shows the banner and plays sfx.bossArrive. */
  arrive(_type: number, _zid: number): void {}

  /** A boss effect ('bfx', shared/bosses.ts BFX): see BFX for what (x, y, z), `a` and `b` mean per effect. */
  fx(_zid: number, fx: number, x: number, y: number, z: number, _a: number, _b: number): void {
    const big = fx === BFX.BELL_SLAM || fx === BFX.SPLIT || fx === BFX.BAG_POP || fx === BFX.ENRAGE || fx === BFX.SWALLOW || fx === BFX.SPIT;
    this.d.fx.burst({ x, y: y + 1, z }, big ? 0xffffff : 0xc77dff, big ? 14 : 5, big ? 6 : 3, 0.14, true, 0.4, 3);
  }

  /** Survivor `pid` knocked flat for `secs` (0: back up early). Yours: main.ts already lowers the camera and blocks input. */
  knockdown(_pid: number, _secs: number): void {}

  /** A sheet over survivor `pid` for `secs` (0: off; `by`: who shoved it off). Yours: cover the view while it lasts (see update). */
  sheet(_pid: number, _secs: number, _by: number): void {}

  /** You (or a teammate) are being dragged toward (x, z): air streaks. main.ts moves you. */
  pull(_pid: number, _x: number, _z: number, _speed: number, _secs: number): void {}

  /** A Brute is heaving debris (throws in `secs`). */
  heave(_zid: number, _secs: number): void {}

  /** Debris in flight from (x0, y0 absolute, z0) to (x1, y1 floor, z1) over `flight` s: arc and a landing marker for the whole flight. */
  debris(_zid: number, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, flight: number): void {
    this.d.fx.glob(x0, z0, x1, z1, flight, y0, y1);
  }

  /** Debris landed at (x, y, z); survivors within r m were hit. */
  crash(x: number, z: number, y: number, r: number): void {
    this.d.fx.burst({ x, y: y + 0.4, z }, 0xd8cfe8, 12, 5, 0.16, false, 0.5, 9);
    this.d.fx.poof({ x, y: y + 0.2, z }, 0xd8cfe8, 8, 0.3 * r);
  }

  /** Your own shot landed on zombie `zed` at `p` (`part`: BPART weak spot, 0 = head/body): feathers off a pillow, sparks off a bag. */
  localHit(_zed: Zed, part: number, p: V3): void {
    if (part === BPART.NONE) return;
    this.d.fx.burst(p, part === BPART.CLAPPER ? 0xffd84a : 0xc77dff, 4, 3, 0.1, true, 0.3, 4);
  }

  /**
   * Once a frame, after the remotes. Overlays for you (belly interior while PSTATUS.SWALLOWED, the sheet while
   * sheetT > 0, a knocked-flat tint), per-zombie dressing read from Zed.aux (glowing belly, IV bags, Nurse beams,
   * raised bell), shockwave rings in flight, debris markers, and the Alarm Clock's outline through walls while it
   * rings (Zed.type === ZT.ALARM && Zed.st === ZSTATE.RING).
   */
  update(_dt: number, _f: BossFrame): void {}

  /** A reset or a new chapter: drop every overlay, ring, beam and marker. */
  clear(): void {}
}
