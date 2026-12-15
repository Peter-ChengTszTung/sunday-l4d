// Many ground planes are pier approaches or narrow banks. Keep every
// texel that can be addressed by the actual mesh, with an extra tile
// beyond it for the anisotropic footprint. Only UVs change. The shore
// generator samples a single coordinate per patch, so retain its full
// physical bounds too when deciding how early to stream the sheet.
import { TILE } from '../../../shared/constants';
import type { Geo } from '../geo';

export interface Page {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}
export function paper(mesh: Geo, page: Page): Page {
  const { x0, z0, x1, z1 } = page;
  let left = x1,
    right = x0,
    top = z1,
    bottom = z0;
  for (let i = 0; i < mesh.pos.length; i += 3) {
    const x = mesh.pos[i] / TILE,
      z = mesh.pos[i + 2] / TILE;
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, z);
    bottom = Math.max(bottom, z);
  }
  // Round out to pairs of tiles. At 32 texels per tile, coordinates
  // in the six finest mip levels stay on their original lattice.
  left = Math.max(x0, 2 * Math.floor((left - 1) / 2));
  right = Math.min(x1, 2 * Math.ceil((right + 1) / 2));
  top = Math.max(z0, 2 * Math.floor((top - 1) / 2));
  bottom = Math.min(z1, 2 * Math.ceil((bottom + 1) / 2));
  const width = x1 - x0,
    height = z1 - z0,
    w = right - left,
    h = bottom - top;
  if (w === width && h === height) return page;
  for (let i = 0; i < mesh.uv.length; i += 2) {
    mesh.uv[i] = (mesh.uv[i] * width + x0 - left) / w;
    mesh.uv[i + 1] = (mesh.uv[i + 1] * height + z0 - top) / h;
  }
  return { x0: left, z0: top, x1: right, z1: bottom };
}
