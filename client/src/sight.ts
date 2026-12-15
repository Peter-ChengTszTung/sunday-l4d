// Is a point hidden from the camera by the walls? Rendering only (remotes.ts uses it to leave zombies behind a
// wall unposed and undrawn), so every rule errs on the side of "in sight":
//   - only wall stacks block, at the height they are drawn (worldkit.ts `storeysOf`; a wall face beside a room is
//     drawn taller than that, which only hides more); doors count as open, props and floors never block;
//   - each wall tile is shrunk by MARGIN on every side, so a sight line grazing a corner passes;
//   - an eye inside a wall sees everything.
// No engine imports: `npm run check:sight` runs it headless against the level's own line of sight.
import { TILE, STOREY } from '../../shared/constants';
import { F, type Level } from '../../shared/level';

/** Wall tiles are tested this much (m) smaller on each side than they are. */
const MARGIN = 0.12;

export class Sight {
  private readonly W: number;
  private readonly H: number;
  private readonly WH: number;
  private readonly levels: number;
  /** Per column (tile): the first of its wall intervals in `iv`, `at[c]..at[c + 1]`. */
  private readonly at: Int32Array;
  /** Wall intervals, two numbers each: bottom and top (m). */
  private readonly iv: Float32Array;

  private readonly seams?: Uint8Array;

  constructor(L: Level) {
    const def = L.def,
      { W, H, WH, levels } = L;
    this.W = W;
    this.H = H;
    this.WH = WH;
    this.levels = levels;
    const isWall = (n: number) => def.floor[n] === F.NONE && !def.air[n];
    const at = new Int32Array(WH + 1),
      iv: number[] = [];
    // The wall stacks as worldkit.ts storeysOf draws them: from the storey a stack starts on, up to its drawn top.
    for (let c = 0; c < WH; c++) {
      at[c] = iv.length / 2;
      for (let k = 0; k < levels;) {
        const n = k * WH + c;
        if (!(isWall(n) && (k === 0 || def.wallH[n] > 0))) {
          k++;
          continue;
        }
        let j = k + 1;
        while (j < levels && isWall(j * WH + c) && def.wallH[j * WH + c] === 0) j++;
        const top = j < levels ? Math.min(def.wallH[n], j * STOREY) : def.wallH[n];
        // A bevel cuts the stack along a diagonal. Its open half can
        // reveal a target in the next tile. Only whole square columns
        // are safe to use as rectangular occluders.
        let cut = false;
        if (def.bevel) for (let l = k; l < j; l++) if (def.bevel[l * WH + c]) cut = true;
        if (!cut && top > k * STOREY) iv.push(k === 0 ? -1e6 : k * STOREY, top);
        k = j;
      }
    }
    at[WH] = iv.length / 2;
    this.at = at;
    this.iv = Float32Array.from(iv);

    // The shared wall plan omits the vertical face between neighbouring
    // walls that differ by at most 5 cm. An eye can see through such a
    // step on a graded bank. If this would be the first blocker, keep
    // drawing the actor. A farther wall may be inside the same bank.
    let seams: Uint8Array | undefined;
    for (let c = 0; c < WH; c++) {
      for (let i = at[c]; i < at[c + 1]; i++) {
        const h = iv[2 * i + 1];
        for (let side = 0; side < 4; side++) {
          if ((side === 0 && c % W === 0) || (side === 1 && c % W === W - 1)) continue;
          const d = c + (side === 0 ? -1 : side === 1 ? 1 : side === 2 ? -W : W);
          if (d < 0 || d >= WH) continue;
          for (let j = at[d]; j < at[d + 1]; j++) {
            const rise = h - iv[2 * j + 1];
            if (rise > 0 && rise <= 0.05) (seams ??= new Uint8Array(WH))[c] = 1;
          }
        }
      }
    }
    this.seams = seams;
  }

  /** Is the straight line from (ax, ay, az) to (bx, by, bz) clear of every wall? */
  clear(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
    const dx = bx - ax,
      dy = by - ay,
      dz = bz - az;
    let tx = Math.floor(ax / TILE),
      tz = Math.floor(az / TILE);
    const ex = Math.floor(bx / TILE),
      ez = Math.floor(bz / TILE);
    // An eye inside a wall (clipping, a teleport) sees everything.
    if (this.solidAt(tx, tz, ay)) return true;
    const sx = dx > 0 ? 1 : -1,
      sz = dz > 0 ? 1 : -1;
    const ddx = dx !== 0 ? Math.abs(TILE / dx) : Infinity,
      ddz = dz !== 0 ? Math.abs(TILE / dz) : Infinity;
    let tmx = dx !== 0 ? (sx > 0 ? (tx + 1) * TILE - ax : ax - tx * TILE) / Math.abs(dx) : Infinity;
    let tmz = dz !== 0 ? (sz > 0 ? (tz + 1) * TILE - az : az - tz * TILE) / Math.abs(dz) : Infinity;
    // Tile by tile from the eye's (never tested: see solidAt) to the target's (never tested either: it does not hide itself).
    for (let steps = 0; steps < 4096; steps++) {
      if ((tx === ex && tz === ez) || Math.min(tmx, tmz) >= 1) return true;
      if (tmx < tmz) {
        tx += sx;
        tmx += ddx;
      } else {
        tz += sz;
        tmz += ddz;
      }
      if (!(tx === ex && tz === ez) && this.blocks(tx, tz, ax, ay, az, dx, dy, dz))
        return this.seams?.[tz * this.W + tx] === 1;
    }
    return true;
  }

  /** Inside a wall at height y on tile (tx, tz)? Off the map counts as open. */
  private solidAt(tx: number, tz: number, y: number): boolean {
    if (tx < 0 || tz < 0 || tx >= this.W || tz >= this.H) return false;
    const c = tz * this.W + tx,
      iv = this.iv;
    for (let i = this.at[c]; i < this.at[c + 1]; i++)
      if (y >= iv[i * 2] && y <= iv[i * 2 + 1]) return true;
    return false;
  }

  /** Does the segment a + t·d (t in 0..1) pass through a wall of tile (tx, tz), shrunk by MARGIN? */
  private blocks(
    tx: number,
    tz: number,
    ax: number,
    ay: number,
    az: number,
    dx: number,
    dy: number,
    dz: number,
  ): boolean {
    if (tx < 0 || tz < 0 || tx >= this.W || tz >= this.H) return false;
    const c = tz * this.W + tx,
      i0 = this.at[c],
      i1 = this.at[c + 1];
    if (i0 === i1) return false;
    // Where the segment is over the shrunk tile (slab test in x and z).
    let t0 = 0,
      t1 = 1;
    const x0 = tx * TILE + MARGIN,
      x1 = (tx + 1) * TILE - MARGIN,
      z0 = tz * TILE + MARGIN,
      z1 = (tz + 1) * TILE - MARGIN;
    if (dx !== 0) {
      let a = (x0 - ax) / dx,
        b = (x1 - ax) / dx;
      if (a > b) {
        const s = a;
        a = b;
        b = s;
      }
      t0 = Math.max(t0, a);
      t1 = Math.min(t1, b);
    } else if (ax < x0 || ax > x1) return false;
    if (dz !== 0) {
      let a = (z0 - az) / dz,
        b = (z1 - az) / dz;
      if (a > b) {
        const s = a;
        a = b;
        b = s;
      }
      t0 = Math.max(t0, a);
      t1 = Math.min(t1, b);
    } else if (az < z0 || az > z1) return false;
    if (t0 > t1) return false;
    // The heights the segment has over it, against each wall's span.
    const y0 = ay + dy * t0,
      y1 = ay + dy * t1,
      lo = Math.min(y0, y1),
      hi = Math.max(y0, y1),
      iv = this.iv;
    for (let i = i0; i < i1; i++) if (hi >= iv[i * 2] && lo <= iv[i * 2 + 1]) return true;
    return false;
  }
}
