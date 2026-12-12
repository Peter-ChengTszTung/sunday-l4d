import { mosaic, diamond, terrazzo, type Venue } from './realism/venues';
import { TILE, STOREY } from '../../shared/constants';
import { F, isIndoor, PROP_TOP, type Prop, type Vec2 } from '../../shared/level';
import { saltLine } from './realism/foreshore';
import type { Storeys } from './worldkit';

// Matches the light map's storeys and texel centres. R = occlusion on the
// ground, G = polish. Only this atlas depends on the level. Do not bake doors
// or actors, and use the closed wall stacks so burst rooms remain disguised.
export function surfaceAtlas(
  w: number,
  h: number,
  cells: number,
  stack: Storeys,
  props: readonly Prop[],
  lamps: readonly Vec2[],
  sun: readonly [number, number, number],
  rain: boolean,
  spills: readonly [number, number, number][] = [],
  rooms?: ReadonlyMap<number, Venue>,
) {
  const { WH, levels, look, wall, top } = stack;
  const width = w * cells * levels;
  // Bound the sweep even when a chapter places the sun at the horizon.
  const elevation = Math.max(0.1, sun[1]);
  const data = new Uint8Array(width * h * cells * 2);
  const gloss = new Uint8Array(16);
  gloss[F.TILES] = 218;
  gloss[F.SAFE] = 184;
  gloss[mosaic] = 191;
  gloss[terrazzo] = 208;
  gloss[diamond] = 121;
  gloss[F.INTERIOR] = 123;
  gloss[F.WOOD] = 106;
  gloss[F.ASPHALT] = rain ? 248 : 30;
  gloss[F.SIDEWALK] = rain ? 149 : 42;
  gloss[F.CONCRETE] = rain ? 96 : 36;
  for (let lv = 0; lv < levels; lv++) {
    const base = lv * WH;
    // Rasterize a swept footprint into this storey only. Sampling the mask
    // bilinearly gives half-metre penumbrae without a per-frame shadow pass.
    function cast(
      x: number,
      z: number,
      dx: number,
      dz: number,
      height: number,
      density: number,
      dirX = -sun[0] / elevation,
      dirZ = -sun[2] / elevation,
    ) {
      const sx = ((dirX * height) / TILE) * cells;
      const sz = ((dirZ * height) / TILE) * cells;
      const steps = Math.max(1, Math.ceil(Math.max(Math.abs(sx), Math.abs(sz))));
      for (let i = 0; i <= steps; i++) {
        const ax = Math.round(x * cells + (sx * i) / steps),
          az = Math.round(z * cells + (sz * i) / steps);
        const endX = Math.min(w * cells, ax + Math.round(dx * cells));
        const endZ = Math.min(h * cells, az + Math.round(dz * cells));
        for (let j = Math.max(0, az); j < endZ; j++) {
          let o = 2 * (j * width + lv * w * cells + Math.max(ax, 0));
          for (let k = Math.max(0, ax); k < endX; k++, o += 2) data[o] = Math.max(data[o], density);
        }
      }
    }
    for (let z = 0; z < h; z++)
      for (let x = 0; x < w; x++) {
        const n = base + z * w + x;
        if (wall[n]) {
          // Only walls on the exposed perimeter can cast on walkable ground.
          if (
            (x > 0 && !wall[n - 1]) ||
            (x + 1 < w && !wall[n + 1]) ||
            (z > 0 && !wall[n - w]) ||
            (z + 1 < h && !wall[n + w])
          ) {
            cast(x, z, 1, 1, Math.min(12, Math.max(0, top[n] - lv * STOREY)), 255);
          }
          continue;
        }
        const polish = gloss[look[n] === F.SAFE ? (rooms?.get(n)?.kind ?? F.SAFE) : look[n]];
        if (!polish) continue;
        for (let j = 0; j < cells; j++) {
          let o = 2 * ((z * cells + j) * width + (lv * w + x) * cells) + 1;
          for (let i = 0; i < cells; i++, o += 2) data[o] = polish;
        }
      }
    // Sun shadows stop at the room threshold. Inside, shade a narrow strip
    // beside walls and project the furnishings away from a nearby fixture.
    for (let z = 0; z < h; z++)
      for (let x = 0; x < w; x++) {
        const n = base + z * w + x;
        if (!isIndoor(look[n])) continue;
        for (let j = 0; j < cells; j++) {
          let o = 2 * ((z * cells + j) * width + (lv * w + x) * cells);
          for (let i = 0; i < cells; i++, o += 2) {
            const dist = Math.min(
              x > 0 && wall[n - 1] ? i : cells,
              x + 1 < w && wall[n + 1] ? cells - i - 1 : cells,
              z > 0 && wall[n - w] ? j : cells,
              z + 1 < h && wall[n + w] ? cells - j - 1 : cells,
            );
            data[o] = dist === 0 ? 148 : dist === 1 ? 72 : 0;
          }
        }
      }
    const fixtures = lamps.filter((l) => Math.floor(((l.y ?? 0) + 0.01) / STOREY) === lv);
    for (const p of props) {
      if ((p.lv ?? 0) !== lv) continue;
      const height = PROP_TOP[p.type] ?? 1.1;
      if (!isIndoor(look[base + p.z * w + p.x])) {
        cast(p.x, p.z, p.w, p.d, height, 224);
        continue;
      }
      let near = 81,
        dx = 0,
        dz = 0;
      for (const lamp of fixtures) {
        const a = (p.x + p.w / 2) * TILE - lamp.x,
          b = (p.z + p.d / 2) * TILE - lamp.z;
        const d = a * a + b * b;
        if (d < near) {
          near = d;
          dx = a;
          dz = b;
        }
      }
      // Cap the throw from tall proxies so the shadow stays near the prop.
      const scale = 0.78 / Math.max(STOREY, Math.sqrt(near));
      cast(p.x, p.z, p.w, p.d, Math.min(1.85, height), 192, dx * scale, dz * scale);
    }
  }
  // Keep the highest indoor polish values for actual water. Half-metre
  // texels store only its broad shape. Shader noise breaks up the meniscus.
  for (const [x, y, z] of spills) {
    const lv = Math.round(y / STOREY);
    const cx = Math.floor((x * cells) / TILE),
      cz = Math.floor((z * cells) / TILE);
    if (lv < 0 || lv >= levels) continue;
    for (let j = cz - 3; j <= cz + 3; j++)
      for (let i = cx - 3; i <= cx + 3; i++) {
        if (i < 0 || i >= w * cells || j < 0 || j >= h * cells) continue;
        const dx = ((i + 0.5) * TILE) / cells - x,
          dz = ((j + 0.5) * TILE) / cells - z;
        const d = Math.min(
          Math.hypot(dx * 0.89, dz * 1.4),
          Math.hypot((dx - 0.36) * 1.1, (dz - 0.24) * 1.6) + 0.14,
        );
        const k = 2 * (j * width + lv * w * cells + i) + 1;
        data[k] = Math.max(data[k], Math.min(255, Math.round(302 - 94 * d)));
      }
  }
  saltLine(data, width, w, h, cells, look);
  return data;
}
