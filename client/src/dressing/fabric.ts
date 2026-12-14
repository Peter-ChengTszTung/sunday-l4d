// Physical counterparts to the common DressingKit vocabulary. Like a prop,
// an item is manufactured once per palette, then instanced at its mounts.
import { manufacture } from '../blueprints/fabrication';
import { finishPaint } from '../blueprints/finishes';
import { M, tint, type V } from '../realism/forge';
import { Supply, sides } from '../realism/supply';
import type { Model } from '../realism/stock';
import { dressParts, resolveDressColor, type ResolvedDressPart } from './render';
import type { DressItemDef } from './schema';

const { max, cos, sin, hypot, PI } = Math;
const coatings = new Map<string, number>();
function coat(finish: number, keys: string) {
  for (const key of keys.split(' ')) coatings.set(key, finish);
}
// For a new semantic paint slot, choose a substrate here. Use item.slot where
// the same noun (such as a seat or mat) represents two different materials.
coat(M.steel, 'metal frame bar cage lever pipe plate tank tool iron basin backing');
coat(M.machined, 'rim drum spout flash grille pin dish');
coat(M.oxide, 'chain');
coat(M.enamel, 'accent base board body cap chest oilCan bucket tray top target signBg');
coat(M.alloy, 'brass gold chrome copper');
coat(M.wood, 'wood post timber slat plank stick');
coat(M.cork, 'cork');
coat(M.stone, 'curb soil cobble_welcome_mat.center cobble_welcome_mat.border');
coat(M.ceramic, 'pot');
coat(M.rubber, 'hose wheel cable tar rubber_work_mat.mat rubber_work_mat.trim');
coat(M.trim, 'trim handle');
coat(M.plastic, 'beak bottle marker radio helmet crate crateA crateB crateC candy');
coat(M.opal, 'jar dome shade');
coat(M.lit, 'glow neon neonA neonB neon2');
coat(M.marine, 'buoy');
coat(M.tape, 'band tape hazard stripe signStripe strip');
coat(M.marker, 'ink stain text crest');
coat(M.paper, 'paper boxCol boxA boxB note noteA noteB page bookA bookB bookC primary');
coat(M.oil, 'liquid oil');
coat(M.wet, 'water wet wet_puddle.liquid');
coat(M.rock, 'pebble_cluster.primary');
coat(M.leaf, 'leaf fallen_leaf.primary');
coat(M.feather, 'bird gull wing feather_tuft.primary');
coat(M.oxide, 'supply_can_scatter.primary oil_can_spill.primary');
coat(M.wrap, 'wrapper_bit.primary pie bread');
coat(M.canvas, 'sack rope pack flagA flagB straw stripeA stripeB ribbon rope_scrap.primary');
coat(
  M.weave,
  'seat fabric border mat red cream checkA checkB tileA tileB center velvet_stanchion.rope',
);
coat(
  M.weave,
  'floor_rug.base floor_rug.trim rug_runner.base rug_runner.trim lavender_carpet_tile.base lavender_carpet_tile.trim',
);
coat(M.coverlet, 'fleece face');
coat(M.linen, 'pillow');
coat(M.sheet, 'steam');

function paint(id: string, part: ResolvedDressPart) {
  const { slot, color, kind } = part;
  const finish = slot
    ? (coatings.get(id + '.' + slot) ?? coatings.get(slot))
    : kind === 'sheet'
      ? M.paper
      : M.steel;
  if (finish === undefined) throw Error('Choose a material for ' + id + '.' + slot);
  return finishPaint(color, kind === 'glow', finish);
}

// Circular turns and the four reflectors share the original rescue ring's
// wall brackets, face and outside radius.
function lifebuoy(f: Supply, paint: readonly [number, number], stripe: number) {
  const steps = f.near ? 16 : 6;
  for (let i = 0; i < 4; i++) {
    const angle = (i * PI) / 2;
    function loop(centre: number, span: number, n: number) {
      return Array.from({ length: n + 1 }, (_, k): V => {
        const a = centre + span * (k / n - 0.5);
        return [0.24 * cos(a), 1.66 + 0.24 * sin(a), 0.08];
      });
    }
    f.tube(paint, loop(angle, PI / 2 + 0.025, steps), 0.055, f.near ? 12 : 7, false);
    f.tube([stripe, M.reflector], loop(angle, 0.42, steps / 2), 0.057, f.near ? 12 : 7);
  }
}

function coil(f: Supply, part: ResolvedDressPart, finish: readonly [number, number]) {
  const [r, h] = part.size;
  const [x, y, z] = part.pos;
  const turns = f.near ? 4 : 2;
  const width = (0.51 * h) / turns;
  for (let j = 0; j < turns; j++) {
    const n = f.near ? 27 : 12;
    const loop = Array.from({ length: n + 1 }, (_, k): V => {
      const a = (2 * PI * k) / n;
      const radius = r - width * (1.07 + 0.06 * cos(3 * a + j));
      return [x + radius * cos(a), y + h * ((j + 0.5) / turns - 0.5), z + radius * sin(a)];
    });
    f.tube([tint(finish[0], 1 - 0.086 * (j % 2)), finish[1]], loop, width, f.near ? 7 : 4, false);
  }
}

function makePart(
  f: Supply,
  item: DressItemDef,
  part: ResolvedDressPart,
  slots: Record<string, number>,
) {
  const { id } = item;
  const { kind, slot, pos, size } = part;
  const finish = paint(id, part);
  const [x, y, z] = pos;
  const [w, h, d] = size;
  if (id === 'wall_lifebuoy' && slot !== 'metal') {
    if (slot === 'buoy' && y > 1.8)
      lifebuoy(f, finish, resolveDressColor('$band', slots, item.slots));
    return;
  }
  if (kind === 'cyl' && (slot === 'rope' || slot === 'hose')) return coil(f, part, finish);
  if (id === 'velvet_stanchion' && slot === 'rope') {
    f.cord(
      finish,
      [
        [-0.4, 0.75, 0],
        [-0.21, 0.68, 0],
        [0, 0.65, 0],
        [0.21, 0.68, 0],
        [0.4, 0.75, 0],
      ],
      0.026,
    );
    return;
  }
  if (id === 'book_cart' && slot === 'wheel') {
    f.lathe(
      finish,
      pos,
      0,
      [
        [-0.034, 0.047],
        [0.034, 0.047],
      ],
      f.n,
    );
    f.lathe(
      [0x8a867e, M.alloy],
      pos,
      0,
      [
        [-0.04, 0.018],
        [0.04, 0.018],
      ],
      f.n,
    );
    return;
  }
  if (
    kind === 'box' &&
    (slot === 'bird' ||
      slot === 'gull' ||
      slot === 'wing' ||
      slot === 'face' ||
      slot === 'fleece' ||
      slot === 'beak' ||
      slot === 'pillow' ||
      slot === 'bread' ||
      (id === 'velvet_stanchion' && y > 0.9))
  ) {
    f.oval(finish, pos, [w / 2, h / 2, d / 2], f.n, f.near ? 10 : 6);
    if (
      f.near &&
      ((slot === 'gull' && y > 0.86) ||
        (id === 'pigeon_roost_post' && slot === 'wing') ||
        slot === 'face')
    ) {
      const dir = id === 'gull_perch' ? -1 : 1;
      for (const s of sides)
        f.oval(
          [0x171618, M.eye],
          [x + w * 0.35 * s, y + h * 0.085, z + dir * d * 0.34],
          [0.009, 0.009, 0.009],
          8,
          4,
        );
    }
    return;
  }
  if (id === 'snoozle_neon_sheep' && (slot === 'accent' || slot === 'fleece')) {
    f.oval(finish, pos, [w * 0.5, h * 0.5, d * 0.5], f.n, 8);
    if (slot === 'fleece')
      for (let i = 0; i < 8; i++) {
        const angle = (i * PI) / 4;
        f.oval(
          finish,
          [x + 0.2 * cos(angle), y + 0.125 * sin(angle), z],
          [0.096, 0.078, 0.018],
          f.near ? 10 : 6,
          6,
        );
      }
    return;
  }
  manufacture(
    f,
    {
      kind: kind === 'ball' ? 'sphere' : kind === 'sheet' ? 'box' : kind,
      size: kind === 'sheet' ? [w, h, 0.0018] : size,
      pos,
      rot: part.rot,
    },
    finish,
  );
  if (!f.near) return;
  const dark: readonly [number, number] = [tint(finish[0], 0.36), M.marker];
  if (
    kind === 'sheet' &&
    (slot === 'note' || slot === 'noteA' || slot === 'noteB' || slot === 'paper' || slot === 'text')
  ) {
    // Irregular letterpress columns and a pinned fold, too small to compete
    // with directional signs or localized interaction prompts.
    for (let i = 0; i < 5; i++) {
      const length = w * (i === 4 ? 0.39 : i % 2 ? 0.78 : 0.69);
      f.stamp(
        dark,
        x - w * 0.38 + length * 0.5,
        y + (0.26 - i * 0.113) * h,
        z + 0.0014,
        length,
        h * (i === 0 ? 0.061 : 0.021),
      );
    }
    f.pin([0x604639, M.alloy], x - w * 0.42, y + h * 0.42, z + 0.001, 0.006);
  }
  if (id === 'ferry_schedule_board' && kind === 'glow') {
    for (let i = -1; i <= 1; i++)
      f.stamp(dark, x, y + i * h * 0.25, z + d / 2 + 0.0005, w * 0.82, h * 0.046);
  }
  if (
    slot === 'frame' &&
    (id === 'floor_grate' || id === 'storm_drain_grate' || id === 'steam_grate')
  ) {
    for (let i = -7; i <= 7; i++)
      f.stamp(
        [0x1c201e, M.oxide],
        x,
        y + h / 2 + 0.0006,
        z + i * d * 0.054,
        w * 0.88,
        d * 0.035,
        true,
      );
  }
  if (
    (id === 'pizzeria_check_mat' && slot === 'cream') ||
    (id === 'checkered_mat' && slot === 'checkB') ||
    (id === 'pastel_checker_mat' && slot === 'tileB')
  ) {
    const colour = resolveDressColor(
      id === 'pizzeria_check_mat' ? '$red' : id === 'checkered_mat' ? '$checkA' : '$tileA',
      slots,
      item.slots,
    );
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 4; j++)
        if ((i + j) % 2 === 0)
          f.stamp(
            [colour, M.weave],
            x + ((i - 3.5) * w) / 8,
            y + h / 2 + 0.0006,
            z + ((j - 1.5) * d) / 4,
            w * 0.124,
            d * 0.248,
            true,
          );
  }
  if (id === 'festival_speaker_box' && slot === 'grille') {
    f.lathe(
      [0x1b1b20, M.rubber],
      [x, y, z],
      2,
      [
        [0.009, 0.203],
        [0.017, 0.185],
        [0.012, 0.071],
        [0.019, 0.063],
      ],
      24,
    );
  }
}

export function dressingModel(item: DressItemDef, slots: Record<string, number>): Model {
  const parts = [...dressParts(item, slots)];
  const variant = Object.keys(item.slots ?? {})
    .filter((k) => k in slots && slots[k] !== item.slots![k])
    .sort()
    .map((k) => k + '-' + slots[k].toString(16))
    .join('/');
  const radius = max(...parts.map(({ pos, size }) => hypot(...pos) + hypot(...size))) + 0.04;
  return {
    key: 'dress/' + item.id + (variant ? '/' + variant : ''),
    radius,
    detail: item.mount === 'scatter' ? 5 : 12,
    build(near) {
      const f = new Supply(near);
      for (const part of parts) makePart(f, item, part, slots);
      return f.g;
    },
  };
}
