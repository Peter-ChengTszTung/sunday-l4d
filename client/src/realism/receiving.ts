// Temporary loading bay. Use the exact inclusive quest footprint and
// the current storey. Two deadlines can point at the same bay.
import { STOREY, TILE } from '../../../shared/constants';
import type { Level, Rect } from '../../../shared/level';
import { Forge, M, type V, type Paint } from './forge';
import { letter } from './lettering';

const edge: Paint = [0xf0b23d, M.marking],
  soot: Paint = [0x292721, M.marking],
  chalk: Paint = [0xf5e7c2, M.marking],
  enamel: Paint = [0xe7a02b, M.reflector],
  foot: Paint = [0x52534c, M.steel];
const up: V = [0, 1, 0];

export function receiving(L: Level, rects: Rect[], group?: string) {
  const f = new Forge(),
    lights = new Forge();
  const seen = new Set<string>();
  for (const r of rects) {
    const x0 = r.x0 * TILE,
      z0 = r.z0 * TILE,
      x1 = (r.x1 + 1) * TILE,
      z1 = (r.z1 + 1) * TILE,
      lv = r.lv ?? 0;
    const id = [x0, z0, x1, z1, lv].join('/');
    if (seen.has(id)) continue;
    seen.add(id);
    const y = L.groundY((x0 + x1) * 0.5, lv * STOREY + 1, (z0 + z1) * 0.5) + 0.016;
    function side(x: number, z: number, dx: number, dz: number, len: number) {
      const p = (a: number, b: number, h = 0): V => [
        x + dx * a - dz * b,
        y + h,
        z + dz * a + dx * b,
      ];
      const strip = (
        paint: Paint,
        start: number,
        end: number,
        b: number,
        w: number,
        offset = 0,
      ) => {
        f.face(
          paint,
          [p(start, b), p(end, b), p(end + offset, b + w), p(start + offset, b + w)],
          up,
        );
      };
      strip(edge, 0.11, len - 0.11, 0.0, 0.082);
      strip(chalk, 0.383, len - 0.383, 0.34, 0.045);
      const n = Math.max(2, Math.floor((len - 1.13) / 0.462)),
        pitch = (len - 1.13) / n;
      for (let j = 0; j < n; j++) {
        const a = 0.391 + j * pitch;
        strip(edge, a, a + 0.53 * pitch, 0.118, 0.191, 0.201);
        strip(soot, a + 0.53 * pitch, a + pitch, 0.118, 0.191, 0.201);
      }
      // Retractable bollard lenses set in low cast-iron corner shoes.
      const corner = p(0.216, 0.219);
      f.lathe(
        foot,
        corner,
        1,
        [
          [-0.015, 0.192],
          [0.014, 0.179],
          [0.033, 0.142],
        ],
        16,
      );
      f.lathe(
        enamel,
        corner,
        1,
        [
          [0.033, 0.13],
          [0.095, 0.122],
          [0.112, 0.096],
        ],
        18,
      );
      f.lathe(
        soot,
        corner,
        1,
        [
          [0.112, 0.102],
          [0.123, 0.097],
        ],
        16,
      );
      lights.lathe(
        [0xffb53c, 231],
        corner,
        1,
        [
          [0.043, 0.132],
          [0.091, 0.127],
          [0.104, 0.115],
        ],
        16,
        false,
      );
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3;
        f.block(
          foot,
          p(0.216 + 0.132 * Math.cos(a), 0.219 + 0.132 * Math.sin(a), 0.072),
          [0.018, 0.1, 0.018],
          0.004,
        );
      }
      for (const a of [len * 0.27, len * 0.73]) {
        const w = Math.min(0.61, len * 0.061);
        for (const u of [-1, 1]) {
          f.face(chalk, [p(a, 0.847), p(a + u * w, 0.531), p(a + u * w, 0.686), p(a, 0.995)], up);
          f.face(edge, [p(a, 1.139), p(a + u * w, 0.806), p(a + u * w, 0.932), p(a, 1.263)], up);
        }
      }
      // The reflective tabs also show the path through darker yards.
      for (let i = 0; i <= Math.floor(len / 2) - 1; i++) {
        const a = (len * (i + 0.5)) / Math.floor(len / 2);
        f.block(
          foot,
          p(a, 0.211, 0.017),
          dx ? [0.189, 0.035, 0.116] : [0.116, 0.035, 0.189],
          0.012,
        );
        f.block(
          enamel,
          p(a, 0.211, 0.037),
          dx ? [0.146, 0.024, 0.083] : [0.083, 0.024, 0.146],
          0.01,
        );
        lights.face(
          [0xffdc76, 255],
          [
            p(a - 0.069, 0.177, 0.051),
            p(a + 0.069, 0.177, 0.051),
            p(a + 0.069, 0.245, 0.051),
            p(a - 0.069, 0.245, 0.051),
          ],
          up,
        );
      }
      const code = group === 'coupling' ? '13' : group === 'diesel' ? '04' : '09';
      letter(f, chalk, code, p(0.5 * len, 0.889), [-dx, 0, -dz], [-dz, 0, dx], 0.538, 0.19);
      // Narrow optical wash along the inside edge. Leave the ground,
      // manholes, other traffic markings and material detail visible.
      const j = lights.g.pos.length / 3;
      for (const [v, a] of [
        [0.401, 62],
        [1.16, 0],
      ])
        for (const u of [v, len - v]) lights.vertex(p(u, v, 0.007), up, [0xffb02c, a]);
      lights.quad(j, j + 1, j + 3, j + 2, true);
    }
    side(x0, z0, 1, 0, x1 - x0);
    side(x1, z0, 0, 1, z1 - z0);
    side(x1, z1, -1, 0, x1 - x0);
    side(x0, z1, 0, -1, z1 - z0);
  }
  return [f.g, lights.g];
}
