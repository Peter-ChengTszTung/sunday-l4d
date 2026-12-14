// A single repeatable sheet for the whole renderer. Red is broad wash, green
// is grain, blue is the flecked relief and alpha is the density of ink dots.
// All periods divide the sheet, including across the mipmap seam.
import { TILE, STOREY } from '../../../shared/constants';
import { F, hash2, isIndoor, PROP_TOP, type Prop, type Vec2 } from '../../../shared/level';
import type { Storeys } from '../worldkit';

export const SHEET_SIZE = 256;
export function paintSheet(): Uint8Array {
  const size = SHEET_SIZE;
  const pixels = new Uint8Array(size * size * 4);
  function octave(x: number, y: number, period: number) {
    const u = (x * period) / size,
      v = (y * period) / size;
    const i = Math.floor(u),
      j = Math.floor(v);
    const a = u - i,
      b = v - j;
    const tx = a * a * (3 - 2 * a),
      ty = b * b * (3 - 2 * b);
    const i1 = (i + 1) % period,
      j1 = (j + 1) % period;
    return (
      (hash2(i, j) * (1 - tx) + hash2(i1, j) * tx) * (1 - ty) +
      (hash2(i, j1) * (1 - tx) + hash2(i1, j1) * tx) * ty
    );
  }
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const o = 4 * (y * size + x);
      const wash = 0.55 * octave(x, y, 4) + 0.29 * octave(x, y, 8) + 0.16 * octave(x, y, 16);
      const relief = octave(x, y, 64),
        grain = hash2(x + 383, y + 201);
      const u = ((x + y) % 16) - 8,
        v = ((x - y + size) % 16) - 8;
      pixels[o] = wash * 255;
      pixels[o + 1] = (0.52 * grain + 0.48 * relief) * 255;
      pixels[o + 2] = relief < 0.16 ? 20 : relief > 0.88 ? 240 : 128;
      pixels[o + 3] = Math.max(0, Math.min(255, (13 - u * u - v * v) * 47));
    }
  return pixels;
}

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
) {
  const { WH, levels, look, wall, top } = stack;
  const width = w * cells * levels;
  // Bound the sweep even when a chapter places the sun at the horizon.
  const elevation = Math.max(0.1, sun[1]);
  const data = new Uint8Array(width * h * cells * 2);
  const gloss = new Uint8Array(16);
  gloss[F.TILES] = 218;
  gloss[F.SAFE] = 184;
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
        const polish = gloss[look[n]];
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
  return data;
}

// Inserted into the existing toon pass, before the shoulder and fog. The
// reflection ray hits an approximate plane of lamps above the ground. Clip
// it to this storey and require light locally too, to avoid shining through walls.
export const floorFinish = /* glsl */ `
  if (n.y > 0.9 && uCeil < 0.5) {
    vec2 finish = texture2D(uSurfaceMap, lp).rg;
    float shadow = smoothstep(0.06, 0.86, finish.r) * (0.68+0.32*lm.r);
    float polish = finish.g * mix(0.36, 1.0, smoothstep(0.26,0.64,paint.r));
    float grazing = 1.0 - clamp(eye.y,0.0,1.0);
    vec2 bounce = lp - eye.xz * (3.65 / max(0.13,eye.y)) * uLightScale;
    bounce += (paint.gb - 0.5) * 0.92 * uLightScale;
    vec2 low = vec2(lv / uLightLv.x + uLightLv.z,0.0);
    vec2 high = vec2((lv+1.0) / uLightLv.x - uLightLv.z,1.0);
    vec2 lights = texture2D(uLightMap,clamp(bounce,low,high)).gb;
    vec2 glint = (0.24 * smoothstep(0.32,0.72,lights) + 0.76 * smoothstep(0.69,0.93,lights))
                * smoothstep(0.02,0.24,lm.gb);
    vec3 reflected = (uLampWarm * glint.x + uLampCool * glint.y) * 0.84
                   + mix(uAmbHi,uFogCol,0.52) * grazing * grazing * 0.26;
    light *= mix(vec3(1.0),vec3(0.62,0.68,0.8),shadow);
    accent += reflected * polish * (1.0 - 0.65*shadow);
  }`;

// The real and instanced characters share the same highlight shapes. Their
// unpainted ink hulls still draw separately. The view vector is in world space.
export const characterFinish = /* glsl */ `
  float ndv = max(0.0,dot(n,eye));
  float rim = (1.0 - smoothstep(0.19,0.39,ndv)) * smoothstep(-0.32,0.64,n.y);
  float spec = dot(reflect(-eye,n),uSunDir);
  float glint = 0.028 * smoothstep(0.91,0.95,spec) + 0.084 * smoothstep(0.976,0.996,spec);
  accent += (vec3(0.48,0.79,1.0) * rim * 0.28 + vec3(1.0,0.94,0.78) * glint)
          * (0.55 + lm.r * 0.45 + lamps.b * 0.38);
`;
