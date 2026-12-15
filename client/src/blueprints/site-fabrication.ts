// Infrastructure comes in long spans with mounted lettering, cross-wires
// and masonry. Group it by neighbourhood so one bridge does not keep the
// entire street's overhead system resident.
import type { Mat4 } from 'playcanvas';
import { trs } from '../geo';
import { type StructuralBatch, type StructureKind, isInsulator } from '../infrastructure';
import { M, tint, mixPaint, type V, type Paint } from '../realism/forge';
import { Supply } from '../realism/supply';
import type { Stock } from '../realism/stock';
import { pose, rigidFrame } from './fabrication';

const { min, max, hypot, floor, round } = Math;
interface Piece {
  kind: StructureKind;
  insulator: boolean;
  c: number;
  m: Mat4;
}
interface Assembly {
  origin: V;
  pieces: Piece[];
  radius: number;
}

function fabricate({ origin, pieces }: Assembly, near: boolean) {
  const f = new Supply(near);
  for (const { kind, insulator, c, m } of pieces) {
    const { frame, size } = rigidFrame(m, origin);
    const [w, h, d] = size;
    const v = f.g.pos.length;
    const zero: V = [0, 0, 0];
    const steel: Paint = [mixPaint(c, 0x565243, 0.27), M.steel];
    if (insulator) {
      f.oval([0x95a9a1, M.ceramic], zero, size, near ? 16 : 7, near ? 8 : 4);
    } else if (kind === 'cable') {
      f.tube(
        [0x312f2a, M.oxide],
        [
          [-w / 2, 0, 0],
          [w / 2, 0, 0],
        ],
        h / 2,
        near ? 7 : 4,
      );
    } else if (kind === 'portal' || kind === 'crown') {
      // The channel web follows the same centreline as the original
      // square section. Flanges and rivets stay within the rolled profile.
      if (near && w > 0.8 && h <= 0.16 && d < 0.18) {
        f.block(steel, zero, [w, h, d * 0.31], 0.003);
        for (const s of [-1, 1]) {
          f.block(steel, [0, s * h * 0.428, 0], [w, h * 0.144, d], 0.003);
          for (const a of [-1, 1])
            f.pin(
              [0x747570, M.machined],
              a * (w / 2 - 0.081),
              0,
              s * 0.15 * d,
              min(h * 0.19, 0.017),
            );
        }
      } else f.block(steel, zero, size, near ? 0.008 : 0);
    } else {
      const brick = kind === 'brick';
      const stone = mixPaint(c, brick ? 0x82472f : 0x8d8675, 0.37);
      if (near && h > 1.18 && w < 0.83 && d > 0.5) {
        // Hand-laid courses wrap the reveal to show the depth of the pier.
        f.block([tint(stone, 0.61), M.stone], zero, [w - 0.018, h, d - 0.018]);
        const rows = round(h / (brick ? 0.143 : 0.321));
        const dy = h / rows;
        for (let j = 0; j < rows; j++) {
          const blocks = brick ? max(1, round(w / 0.32) + (j % 2)) : 1;
          for (let i = 0; i < blocks; i++) {
            const colour = tint(stone, 1.02 - 0.03 * ((j * 3 + i) % 5));
            f.block(
              [colour, M.stone],
              [((i + 0.5) * w) / blocks - w / 2, (j + 0.5) * dy - h / 2, 0],
              [w / blocks - 0.004, dy - 0.005, d],
              0.007,
            );
          }
        }
      } else if (max(w, h, d) < 0.3 || d <= 0.081) f.block(steel, zero, size, near ? 0.003 : 0);
      else f.block([stone, M.stone], zero, size, near ? min(0.024, min(w, h, d) * 0.06) : 0);
    }
    pose(f.g, v, frame);
  }
  return f.g;
}

export function siteFabrication(chapter: string) {
  const groups = new Map<string, Assembly>();
  const batch: StructuralBatch = (x, z, kind) => {
    const key = ['structure', chapter, floor(x / 24), floor(z / 24)].join('/');
    let group = groups.get(key);
    if (!group) {
      group = { origin: [x, 0, z], pieces: [], radius: 0 };
      groups.set(key, group);
    }
    const assembly = group;
    return {
      add(g, c, m) {
        const insulator = isInsulator(g);
        const a = m.data;
        const delta = hypot(a[12] - assembly.origin[0], a[13], a[14] - assembly.origin[2]);
        const half = hypot(...a.subarray(0, 12)) * (insulator ? 1 : 0.5);
        assembly.radius = max(assembly.radius, delta + half + 0.01);
        assembly.pieces.push({ kind, insulator, c, m });
      },
    };
  };
  function install(stock: Stock) {
    for (const [key, g] of groups) {
      if (!g.pieces.length) continue;
      stock.place(
        { key, radius: g.radius, detail: 22, build: (near) => fabricate(g, near) },
        trs(...g.origin),
      );
    }
  }
  return { batch, install };
}
