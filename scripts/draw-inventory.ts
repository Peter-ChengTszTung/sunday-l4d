// Run via npm run bake:icons. Project the actual authored equipment into
// two printable values for the HUD. No browser, textures or PC device.
// --check replays the projection and compares every outline.
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { WEAPONS, type WeaponId } from '../shared/constants';
import { inventoryArt } from '../client/src/realism/carry';

type P = [number, number];
type V = [number, number, number, number];
const { round, max, min, abs, cos, sin } = Math;

// Ramer–Douglas–Peucker, in pixels of the supersampled print.
function reduce(points: P[], limit: number): P[] {
  const a = points[0],
    b = points.at(-1)!;
  const dx = b[0] - a[0],
    dy = b[1] - a[1];
  const norm = 1 / (dx * dx + dy * dy || 1);
  let furthest = limit * limit,
    k = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const x = points[i][0] - a[0],
      y = points[i][1] - a[1];
    const t = max(0, min(1, (x * dx + y * dy) * norm));
    const err = (x - t * dx) ** 2 + (y - t * dy) ** 2;
    if (err > furthest) {
      furthest = err;
      k = i;
    }
  }
  if (!k) return [a, b];
  return [...reduce(points.slice(0, k + 1), limit).slice(0, -1), ...reduce(points.slice(k), limit)];
}

function trace(w: number, h: number, active: Uint8Array, limit: number, threshold: number) {
  const edges = new Map<number, number[]>();
  function add(a: number, b: number) {
    const to = edges.get(a);
    if (!to) edges.set(a, [b]);
    else to.push(b);
  }
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (!active[i]) continue;
      if (!active[i - 1]) add(i + w, i);
      if (!active[i + 1]) add(i + 1, i + w + 1);
      if (!active[i - w]) add(i, i + 1);
      if (!active[i + w]) add(i + w + 1, i + w);
    }
  let path = '';
  while (edges.size) {
    const start = edges.keys().next().value!;
    const poly: P[] = [];
    let i = start,
      area = 0;
    do {
      const to = edges.get(i)!;
      const j = to.pop()!;
      if (!to.length) edges.delete(i);
      const x = i % w,
        y = (i - x) / w;
      area += x * Math.floor(j / w) - y * (j % w);
      poly.push([x, y]);
      i = j;
    } while (i !== start);
    if (abs(area) < threshold * 2) continue;
    const simple = reduce([...poly, poly[0]], limit).slice(0, -1);
    if (simple.length < 3) continue;
    path += 'M' + simple.map((p) => p.join(' ')).join(' ') + 'Z';
  }
  return path;
}

function stencil(id: WeaponId) {
  const { body, parts } = inventoryArt(id, true);
  const points: V[] = [];
  const index: number[] = [];
  const spin =
    id === 'firebomb' || id === 'rattle'
      ? -1.13
      : id === 'bat'
        ? -0.19
        : id === 'machete'
          ? -0.147
          : 0;
  const roll = 0.21;
  for (const { mesh, origin } of [{ mesh: body, origin: [0, 0, 0] }, ...parts]) {
    const base = points.length;
    for (let i = 0; i < mesh.pos.length; i += 3) {
      const x = mesh.pos[i] + origin[0],
        y = mesh.pos[i + 1] + origin[1],
        z = mesh.pos[i + 2] + origin[2];
      const u = -z,
        v = -y * cos(roll) + x * sin(roll);
      const shade = mesh.nor[i + 1] * 0.85 - mesh.nor[i + 2] * 0.28 + (mesh.col[i + 1] || 0) * 0.94;
      points.push([
        u * cos(spin) - v * sin(spin),
        v * cos(spin) + u * sin(spin),
        x * cos(roll) + y * sin(roll),
        shade,
      ]);
    }
    for (const i of mesh.idx) index.push(base + i);
  }
  const range = (k: number) =>
    points.reduce(([a, b], p) => [min(a, p[k]), max(b, p[k])], [Infinity, -Infinity]);
  const [sx, ex] = range(0),
    [sy, ey] = range(1);
  const scale = 296 / max(ex - sx, ey - sy);
  const w = round(8 + (ex - sx) * scale),
    h = round(8 + (ey - sy) * scale);
  const z = new Float32Array(w * h).fill(-Infinity);
  const tone = new Float32Array(w * h);
  for (const p of points) {
    p[0] = (p[0] - sx) * scale + 4;
    p[1] = (p[1] - sy) * scale + 4;
  }
  for (let i = 0; i < index.length; i += 3) {
    const a = points[index[i]],
      b = points[index[i + 1]],
      c = points[index[i + 2]];
    const u = b[0] - a[0],
      v = b[1] - a[1],
      s = c[0] - a[0],
      t = c[1] - a[1];
    const det = u * t - v * s;
    if (abs(det) < 0.0001) continue;
    const x0 = round(min(a[0], b[0], c[0])),
      x1 = round(max(a[0], b[0], c[0]));
    const y0 = round(min(a[1], b[1], c[1])),
      y1 = round(max(a[1], b[1], c[1]));
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const p = x + 0.5 - a[0],
          q = y + 0.5 - a[1];
        const l = (p * t - q * s) / det,
          r = (q * u - p * v) / det,
          m = 1 - r - l;
        if (min(l, r, m) < -1e-4) continue;
        const d = l * b[2] + r * c[2] + m * a[2];
        const k = y * w + x;
        if (d < z[k]) continue;
        z[k] = d;
        tone[k] = l * b[3] + r * c[3] + m * a[3];
      }
  }
  const shell = Uint8Array.from(z, (x) => (Number.isFinite(x) ? 1 : 0));
  const marks = new Uint8Array(w * h);
  for (let i = 0; i < tone.length; i++) {
    if (!shell[i]) continue;
    let p = 0;
    for (let j = -1; j <= 1; j++)
      for (let k = -1; k <= 1; k++) {
        const q = i + j * w + k;
        if (!shell[q]) continue;
        // Cut a shadow on raised trim, or on an overhang.
        if (tone[q] < -0.032 || z[q - w * 3] > z[q] + 2.96 / scale) p++;
      }
    if (p > 4) marks[i] = 1;
  }
  const outline = trace(w, h, shell, 1.23, 13);
  assert.ok(outline.length > 24, id);
  return [w, h, outline, trace(w, h, marks, 1.7, 56)] as const;
}

const results = Object.fromEntries(WEAPONS.map((w) => [w.id, stencil(w.id)]));
if (process.argv.includes('--check')) {
  const { silhouettes } = await import('../client/src/realism/ui/silhouettes');
  assert.deepEqual(results, silhouettes);
} else {
  const source = [
    '// Generated by npm run bake:icons. Edit the procedural models or scripts/draw-inventory.ts.',
    "import type { WeaponId } from '../../../../shared/constants';",
    'export const silhouettes: Record<WeaponId,[number,number,string,string]> = {',
    ...Object.entries(results).map(([k, v]) => '  ' + k + ': ' + JSON.stringify(v) + ','),
    '};',
    '',
  ];
  writeFileSync('client/src/realism/ui/silhouettes.ts', source.join('\n'));
}
console.log(
  WEAPONS.length,
  'projected profiles totaling',
  JSON.stringify(results).length,
  'vector bytes',
);
