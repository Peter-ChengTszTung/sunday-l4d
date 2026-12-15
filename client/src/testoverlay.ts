// Testing Room debug overlay (docs/testing-room.md): wire shapes drawn over the world, off by default.
// - Zombie hit spheres (shared/constants.ts zedHitSpheres) and live boss weak spots (shared/bosses.ts bossParts),
//   placed exactly as the hitscan tests them (client/src/shots.ts castShot): at the position the zombie is drawn.
// - Server debug shapes: the 'dshape' event (shared/testcmd.ts DSHAPE), kept by key until their ttl runs out.
// Everything goes into two reused number arrays and one immediate-mode line batch a frame (not depth tested, so
// the shapes show through walls). Nothing is built or drawn while `on` is false.
import type * as pc from 'playcanvas';
import { zedHitSpheres } from '../../shared/constants';
import { bossParts, partWorld } from '../../shared/bosses';
import { TAU, fwdX, fwdZ } from '../../shared/geom';
import { DSHAPE } from '../../shared/testcmd';
import type { Zed } from './presentation';

/** Overlay colours (0xRRGGBB): body sphere, head sphere, boss weak spot. */
const BODY = 0x40e0ff,
  HEAD = 0xffd43b,
  PART = 0xff40ff;
/** Circle segments near the camera, and past LOD_FAR m (a far sphere is a few pixels wide). */
const SEG = 16,
  SEG_FAR = 8,
  LOD_FAR = 25;
/** Unit circles: cos/sin at each of n + 1 points (the last closes the loop). */
function unitCircle(n: number): Float32Array {
  const t = new Float32Array((n + 1) * 2);
  for (let i = 0; i <= n; i++) {
    t[i * 2] = Math.cos((i / n) * TAU);
    t[i * 2 + 1] = Math.sin((i / n) * TAU);
  }
  return t;
}
const CIRCLE = unitCircle(SEG),
  CIRCLE_FAR = unitCircle(SEG_FAR);
/** Scratch for zedHitSpheres and partWorld. */
const hitScratch = { headY: 0, headR: 0, bodyY: 0, bodyR: 0 },
  partPt = { x: 0, y: 0, z: 0 };

/** One server debug shape: `t` seconds left. */
interface Shape {
  kind: number;
  data: number[];
  color: number;
  t: number;
}

export class TestOverlay {
  private readonly shapes = new Map<string, Shape>();
  /** Line vertices of this frame (x, y, z each) and their colours (r, g, b, a each); `np` / `nc` floats used. */
  private readonly pos: number[] = [];
  private readonly col: number[] = [];
  private np = 0;
  private nc = 0;
  /** Current line colour, 0..1. */
  private r = 1;
  private g = 1;
  private b = 1;
  private shown = false;

  /** `app`: the PlayCanvas app (client/src/gfx.ts). Lines go to its default immediate layer, which the main camera draws. */
  constructor(private readonly app: pc.AppBase) {}

  /** Whether the overlay draws. Off (the default): update() returns at once, shape() drops what it is given. Turning it off forgets the stored shapes. */
  get on(): boolean {
    return this.shown;
  }
  set on(v: boolean) {
    this.shown = v;
    if (!v) this.shapes.clear();
  }

  /** A 'dshape' event from a snapshot (shared/protocol.ts): a newer shape with the same key replaces the older one. Dropped while off. */
  shape(key: string, kind: number, data: number[], color: number, ttl: number): void {
    if (!this.shown) return;
    const s = this.shapes.get(key);
    if (s) {
      s.kind = kind;
      s.data = data;
      s.color = color;
      s.t = ttl;
    } else this.shapes.set(key, { kind, data, color, t: ttl });
  }

  /** Forget every server shape (room reset). */
  clear(): void {
    this.shapes.clear();
  }

  /**
   * Once a frame, after remotes.update. `zeds`: the zombies as drawn; `cam`: the camera position. Zombies farther
   * than `range` m, or drawn but off screen (Zed.seen), are skipped; fog-hidden ones in range are still outlined,
   * since a shot hits them all the same.
   */
  update(
    dt: number,
    zeds: Iterable<Zed>,
    cam: { x: number; y: number; z: number },
    range = 60,
  ): void {
    if (!this.shown) return;
    this.np = this.nc = 0;
    const r2 = range * range,
      far2 = LOD_FAR * LOD_FAR;
    for (const z of zeds) {
      const dx = z.x - cam.x,
        dy = z.y - cam.y,
        dz = z.z - cam.z,
        d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > r2 || (z.shown && !z.seen)) continue;
      const circle = d2 > far2 ? CIRCLE_FAR : CIRCLE;
      const hs = zedHitSpheres(z.type, z.st, hitScratch);
      this.ink(BODY);
      this.sphere(z.x, z.y + hs.bodyY, z.z, hs.bodyR, circle);
      this.ink(HEAD);
      this.sphere(z.x, z.y + hs.headY, z.z, hs.headR, circle);
      // Weak spots: PartSphere rows are already in metres at the type's scale. bossParts returns a shared scratch list.
      const parts = bossParts(z.type, z.aux);
      if (parts.length) this.ink(PART);
      for (const p of parts) {
        partWorld(p, z.x, z.y, z.z, z.ry, partPt);
        this.sphere(partPt.x, partPt.y, partPt.z, p.rad, CIRCLE);
      }
    }
    for (const [key, s] of this.shapes) {
      this.ink(s.color);
      this.drawShape(s.kind, s.data);
      if ((s.t -= dt) <= 0) this.shapes.delete(key);
    }
    if (!this.np) return;
    // The arrays only ever grow by appending; cut them back to this frame's length (drawLineArrays reads .length).
    if (this.pos.length !== this.np) {
      this.pos.length = this.np;
      this.col.length = this.nc;
    }
    this.app.drawLineArrays(this.pos, this.col, false);
  }

  private ink(c: number): void {
    this.r = ((c >> 16) & 255) / 255;
    this.g = ((c >> 8) & 255) / 255;
    this.b = (c & 255) / 255;
  }

  private seg(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): void {
    const p = this.pos,
      c = this.col,
      { r, g, b } = this;
    p[this.np++] = x0;
    p[this.np++] = y0;
    p[this.np++] = z0;
    p[this.np++] = x1;
    p[this.np++] = y1;
    p[this.np++] = z1;
    c[this.nc++] = r;
    c[this.nc++] = g;
    c[this.nc++] = b;
    c[this.nc++] = 1;
    c[this.nc++] = r;
    c[this.nc++] = g;
    c[this.nc++] = b;
    c[this.nc++] = 1;
  }

  /** A circle of radius `r` about (x, y, z) in plane 0 = x/z (flat), 1 = x/y, 2 = z/y. */
  private circle(x: number, y: number, z: number, r: number, plane: number, t: Float32Array): void {
    for (let i = 0; i + 3 < t.length; i += 2) {
      const a0 = t[i] * r,
        b0 = t[i + 1] * r,
        a1 = t[i + 2] * r,
        b1 = t[i + 3] * r;
      if (plane === 0) this.seg(x + a0, y, z + b0, x + a1, y, z + b1);
      else if (plane === 1) this.seg(x + a0, y + b0, z, x + a1, y + b1, z);
      else this.seg(x, y + b0, z + a0, x, y + b1, z + a1);
    }
  }

  /** A sphere as its three axis great circles. */
  private sphere(x: number, y: number, z: number, r: number, t: Float32Array): void {
    this.circle(x, y, z, r, 0, t);
    this.circle(x, y, z, r, 1, t);
    this.circle(x, y, z, r, 2, t);
  }

  /** One DSHAPE (shared/testcmd.ts lists the data layouts). */
  private drawShape(kind: number, d: number[]): void {
    switch (kind) {
      case DSHAPE.SPHERE:
        this.sphere(d[0], d[1], d[2], d[3], CIRCLE);
        break;
      case DSHAPE.RING:
        this.circle(d[0], d[1], d[2], d[3], 0, CIRCLE);
        break;
      case DSHAPE.SEG:
        this.seg(d[0], d[1], d[2], d[3], d[4], d[5]);
        break;
      case DSHAPE.CONE: {
        // A flat sector at height y: yaw `d[3]` is its axis (forward = (-sin yaw, -cos yaw)), `half` each side, `len` long.
        const x = d[0],
          y = d[1],
          z = d[2],
          yaw = d[3],
          half = Math.min(d[4], Math.PI),
          len = d[5];
        const n = Math.max(2, Math.ceil((half * 2) / (TAU / SEG)));
        let px = x + fwdX(yaw - half) * len,
          pz = z + fwdZ(yaw - half) * len;
        if (half < Math.PI) this.seg(x, y, z, px, y, pz);
        for (let i = 1; i <= n; i++) {
          const a = yaw - half + (i / n) * half * 2,
            qx = x + fwdX(a) * len,
            qz = z + fwdZ(a) * len;
          this.seg(px, y, pz, qx, y, qz);
          px = qx;
          pz = qz;
        }
        if (half < Math.PI) this.seg(px, y, pz, x, y, z);
        break;
      }
      case DSHAPE.BOX: {
        const x0 = d[0],
          y0 = d[1],
          z0 = d[2],
          x1 = d[3],
          y1 = d[4],
          z1 = d[5];
        for (let i = 0; i < 4; i++) {
          // The four edges along each axis: (i & 1, i & 2) pick the corner on the other two.
          const a = i & 1,
            b = i & 2;
          this.seg(x0, a ? y1 : y0, b ? z1 : z0, x1, a ? y1 : y0, b ? z1 : z0);
          this.seg(a ? x1 : x0, y0, b ? z1 : z0, a ? x1 : x0, y1, b ? z1 : z0);
          this.seg(a ? x1 : x0, b ? y1 : y0, z0, a ? x1 : x0, b ? y1 : y0, z1);
        }
        break;
      }
    }
  }
}
