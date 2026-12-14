// Resolver and renderer for declarative DressingKits, emitting directly into dressing.ts's chunk batches.
import { TILE } from '../../../shared/constants';
import { F, isIndoor, hash2, type AreaOverride } from '../../../shared/level';
import { DRESS_ITEMS, DRESSING_KITS } from './kits';
import type { DressColorRef, DressItemDef, DressPart, ResolvedDressingKit } from './schema';

const T = TILE;
const DEG = Math.PI / 180;
const DIRS: readonly [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

export interface DressEmitter {
  begin: (x: number, z: number, yaw: number) => void;
  prim: (
    kind: 'box' | 'cyl' | 'cone' | 'dome' | 'ball' | 'glow',
    color: number,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    outline: number,
    rx: number,
    ry: number,
    rz: number,
  ) => void;
  sheet: (color: number, x: number, y: number, w: number, h: number, z: number) => void;
}

/** A model emitter builds complete instances at the same selected mounts. */
export interface DressModelEmitter {
  begin: DressEmitter['begin'];
  model: (item: DressItemDef, slots: Record<string, number>, yOffset: number) => void;
}

export interface DressZoneContext {
  W: number;
  H: number;
  lv: number;
  zones: AreaOverride[];
  floor: Uint8Array;
  doorCell: Int8Array;
  propCell: Uint8Array;
  mask: Uint8Array;
  taken: Uint8Array;
  NO_FLOOR: number;
  NO_WALL: number;
  isWallC: (cell: number) => boolean;
  /** True when the wall face (wx, wz) facing direction `di` is a plain solid wall (not door/window/natural). */
  isPlainWallFace?: (wx: number, wz: number, di: number, floorType: number) => boolean;
  roomTop: (floorType: number, wallCell: number, cell: number) => number;
  emitter: DressEmitter | DressModelEmitter;
  onWall: () => void;
  onItem: () => void;
  onScatter: () => void;
}

/** Resolve inheritance (`extends`) and merge slots/rules for a DressingKit. */
export function resolveDressingKit(id: string): ResolvedDressingKit | null {
  const seen = new Set<string>();
  const chain: string[] = [];
  let cur: string | undefined = id;
  while (cur) {
    if (seen.has(cur)) throw new Error(`Circular DressingKit extends at '${cur}'`);
    seen.add(cur);
    const k = DRESSING_KITS.get(cur);
    if (!k) return null;
    chain.push(cur);
    cur = k.extends;
  }
  chain.reverse();

  let density = 1;
  let services: ResolvedDressingKit['services'];
  const slots: Record<string, number> = {};
  let walls: ResolvedDressingKit['walls'] = [];
  let edges: ResolvedDressingKit['edges'] = [];
  let islands: ResolvedDressingKit['islands'] = [];
  let scatter: ResolvedDressingKit['scatter'] = [];

  for (const cid of chain) {
    const k = DRESSING_KITS.get(cid)!;
    if (k.density !== undefined) density = k.density;
    if (k.services) services = k.services;
    if (k.slots) Object.assign(slots, k.slots);
    if (k.walls) walls = k.walls;
    if (k.edges) edges = k.edges;
    if (k.islands) islands = k.islands;
    if (k.scatter) scatter = k.scatter;
  }
  return { id, density, slots, walls, edges, islands, scatter, services };
}

export function resolveDressColor(
  ref: DressColorRef,
  slots: Record<string, number>,
  itemSlots?: Record<string, number>,
): number {
  if (typeof ref === 'number') return ref;
  const key = ref.slice(1);
  if (key in slots) return slots[key];
  if (itemSlots && key in itemSlots) return itemSlots[key];
  return 0xc8c4d8;
}

function partDims(p: DressPart): [number, number, number] {
  const s = p.size;
  if (p.kind === 'cyl' || p.kind === 'cone') {
    const rx = s[0];
    const h = s[1] ?? s[0];
    const rz = s[2] ?? rx;
    return [rx, h, rz];
  }
  if (p.kind === 'dome' || p.kind === 'ball') {
    return [s[0], s[1] ?? s[0], s[2] ?? s[0]];
  }
  if (p.kind === 'sheet') {
    return [s[0], s[1] ?? s[0], 0.02];
  }
  return [s[0], s[1] ?? s[0], s[2] ?? s[0]];
}

function outlineCode(p: DressPart): number {
  if (p.kind === 'glow' || p.kind === 'sheet') return 0;
  if (p.outline === 'none') return 0;
  if (p.outline === 'smooth') return 2;
  if (p.outline === 'box') return 1;
  return p.kind === 'dome' || p.kind === 'ball' ? 2 : 1;
}

export interface ResolvedDressPart {
  kind: DressPart['kind'];
  slot?: string;
  color: number;
  pos: [number, number, number];
  size: [number, number, number];
  rot: [number, number, number];
  outline: number;
}

/** Resolve mirrors, rotations and tints just once for either renderer. */
export function* dressParts(
  item: DressItemDef,
  slots: Record<string, number>,
): Iterable<ResolvedDressPart> {
  for (const p of item.parts) {
    const color = resolveDressColor(p.color, slots, item.slots);
    const slot = typeof p.color === 'string' ? p.color.slice(1) : undefined;
    const size = partDims(p);
    const [rx, ry, rz] = p.kind !== 'sheet' && p.rot ? p.rot : [0, 0, 0];
    for (const s of p.mirrorX && p.at[0] !== 0 ? [1, -1] : [1])
      yield {
        kind: p.kind,
        slot,
        color,
        size,
        outline: outlineCode(p),
        pos: [p.at[0] * s, p.at[1], p.at[2]],
        rot: [rx * DEG, ry * DEG * s, rz * DEG * s],
      };
  }
}

export function emitDressItem(
  emitter: DressEmitter | DressModelEmitter,
  item: DressItemDef,
  kitSlots: Record<string, number>,
  yOffset = 0,
  primaryTint?: number,
): void {
  const slots = primaryTint !== undefined ? { ...kitSlots, primary: primaryTint } : kitSlots;
  if ('model' in emitter) return emitter.model(item, slots, yOffset);
  for (const part of dressParts(item, slots)) {
    const {
      kind,
      pos: [x, y, z],
      size,
      color,
    } = part;
    if (kind === 'sheet') emitter.sheet(color, x, y + yOffset, size[0], size[1], z);
    else emitter.prim(kind, color, x, y + yOffset, z, ...size, part.outline, ...part.rot);
  }
}

/** Highest local Y coordinate reached by any part of a DressItemDef. */
export function dressItemMaxY(item: DressItemDef): number {
  let maxY = 0;
  for (const p of item.parts) {
    const [, sy] = partDims(p);
    const top =
      p.kind === 'dome' ? p.at[1] + sy : p.kind === 'ball' ? p.at[1] + sy : p.at[1] + sy / 2;
    if (top > maxY) maxY = top;
  }
  return maxY;
}

/** Dress every AreaStyleZone on this storey that specifies a declarative `dressing` kit. */
export function dressAreaStyleZones(ctx: DressZoneContext): void {
  const { W, H, lv, zones, floor, doorCell, propCell, mask, taken, NO_FLOOR, NO_WALL } = ctx;
  const active = zones.filter((z) => z.lv === lv && z.dressing);
  if (!active.length) return;

  // Last-zone-wins ownership per tile (matching client/src/areas.ts precedence for overlapping zones)
  const owner = new Int32Array(W * H).fill(-1);
  for (let zi = 0; zi < active.length; zi++) {
    const zone = active[zi];
    const x0 = Math.max(0, Math.min(zone.x0, zone.x1));
    const z0 = Math.max(0, Math.min(zone.z0, zone.z1));
    const x1 = Math.min(W - 1, Math.max(zone.x0, zone.x1));
    const z1 = Math.min(H - 1, Math.max(zone.z0, zone.z1));
    for (let z = z0; z <= z1; z++) {
      for (let x = x0; x <= x1; x++) owner[z * W + x] = zi;
    }
  }

  for (let zi = 0; zi < active.length; zi++) {
    const zone = active[zi];
    const kit = resolveDressingKit(zone.dressing!);
    if (!kit) continue;
    const density = kit.density;
    const x0 = Math.max(0, Math.min(zone.x0, zone.x1));
    const z0 = Math.max(0, Math.min(zone.z0, zone.z1));
    const x1 = Math.min(W - 1, Math.max(zone.x0, zone.x1));
    const z1 = Math.min(H - 1, Math.max(zone.z0, zone.z1));
    const zw = x1 - x0 + 1;
    const zh = z1 - z0 + 1;

    // Track placed wall faces (bitmask of dirs 0..3 per zone cell) for fast O(1) spacing + edge conflict avoidance
    const wallFaces = new Uint8Array(zw * zh);

    // 1. Wall decor pass
    if (kit.walls.length) {
      for (let z = z0; z <= z1; z++) {
        for (let x = x0; x <= x1; x++) {
          const i = z * W + x;
          if (owner[i] !== zi) continue;
          const f = floor[i];
          if (
            f === F.NONE ||
            f === F.WATER ||
            propCell[i] ||
            doorCell[i] >= 0 ||
            (mask[i] & NO_WALL) !== 0
          )
            continue;
          for (let di = 0; di < 4; di++) {
            const [dx, dz] = DIRS[di];
            const wx = x - dx;
            const wz = z - dz;
            if (wx < 0 || wz < 0 || wx >= W || wz >= H) continue;
            const wc = wz * W + wx;
            if (!ctx.isWallC(wc)) continue;
            if (ctx.isPlainWallFace && !ctx.isPlainWallFace(wx, wz, di, f)) continue;
            // Never dangle wall pipes/panels past a stairwell or floor-void edge immediately beside this tile.
            const tx = -dz,
              tz = dx;
            let nearVoidEdge = false;
            for (const s of [-1, 1]) {
              const nx = x + tx * s,
                nz = z + tz * s;
              if (nx >= 0 && nz >= 0 && nx < W && nz < H) {
                const ni = nz * W + nx;
                if (floor[ni] === F.NONE && !ctx.isWallC(ni)) nearVoidEdge = true;
              }
            }
            if (nearVoidEdge) continue;
            const topH = ctx.roomTop(f, wc, i);
            const r = hash2(x * 19 + di * 7 + lv * 31, z * 23 + di * 11 + lv * 13);
            const rule =
              kit.walls[Math.floor(hash2(x * 13 + di + lv * 17, z * 29 + 5) * kit.walls.length)];
            const item = DRESS_ITEMS.get(rule.item);
            if (!item) continue;
            const chance = (rule.chance ?? 0.25) * density;
            const yOff = rule.yOffset ?? 0;
            const needH = Math.max(rule.minHeight ?? 2.4, dressItemMaxY(item) + yOff);
            if (r > chance || topH < needH) continue;
            const sp = rule.spacing ?? 2;
            const dirBit = 1 << di;
            let tooClose = false;
            for (let k = -sp + 1; k < sp && !tooClose; k++) {
              const cx = dz ? x + k : x;
              const cz = dx ? z + k : z;
              if (cx < x0 || cx > x1 || cz < z0 || cz > z1) continue;
              if ((wallFaces[(cz - z0) * zw + (cx - x0)] & dirBit) !== 0) tooClose = true;
            }
            if (tooClose) continue;
            wallFaces[(z - z0) * zw + (x - x0)] |= dirBit;
            const px = (x + 0.5 - dx * 0.5) * T;
            const pz = (z + 0.5 - dz * 0.5) * T;
            ctx.emitter.begin(px, pz, Math.atan2(dx, dz));
            emitDressItem(ctx.emitter, item, kit.slots, yOff);
            ctx.onWall();
          }
        }
      }
    }

    // 2. Edge clutter pass (wall-hugging non-colliding items, O(1) grid spacing, avoids occupied wall faces)
    if (kit.edges.length) {
      const edgeGrid = new Uint8Array(zw * zh);
      for (let z = z0; z <= z1; z++) {
        for (let x = x0; x <= x1; x++) {
          const i = z * W + x;
          if (owner[i] !== zi) continue;
          const f = floor[i];
          if (
            f === F.NONE ||
            f === F.WATER ||
            taken[i] ||
            propCell[i] ||
            doorCell[i] >= 0 ||
            (mask[i] & NO_FLOOR) !== 0
          )
            continue;
          const startDir = Math.floor(hash2(x * 7 + lv * 23, z * 11 + 3) * 4);
          let wallDir = -1;
          for (let step = 0; step < 4; step++) {
            const di = (startDir + step) & 3;
            const [dx, dz] = DIRS[di];
            const wx = x - dx;
            const wz = z - dz;
            if (wx < 0 || wz < 0 || wx >= W || wz >= H || !ctx.isWallC(wz * W + wx)) continue;
            if (ctx.isPlainWallFace && !ctx.isPlainWallFace(wx, wz, di, f)) continue;
            if ((wallFaces[(z - z0) * zw + (x - x0)] & (1 << di)) !== 0) continue;
            wallDir = di;
            break;
          }
          if (wallDir < 0) continue;
          const rule =
            kit.edges[Math.floor(hash2(x * 37 + 3, z * 41 + lv * 17) * kit.edges.length)];
          const item = DRESS_ITEMS.get(rule.item);
          if (!item) continue;
          const r = hash2(x * 29 + lv * 13, z * 31 + 9);
          if (r > (rule.chance ?? 0.18) * density) continue;
          const sp = rule.spacing ?? 2;
          let tooClose = false;
          for (let dz = -sp + 1; dz < sp && !tooClose; dz++) {
            const cz = z + dz;
            if (cz < z0 || cz > z1) continue;
            const rem = sp - 1 - Math.abs(dz);
            for (let dx = -rem; dx <= rem; dx++) {
              const cx = x + dx;
              if (cx < x0 || cx > x1) continue;
              if (edgeGrid[(cz - z0) * zw + (cx - x0)]) {
                tooClose = true;
                break;
              }
            }
          }
          if (tooClose) continue;
          edgeGrid[(z - z0) * zw + (x - x0)] = 1;
          taken[i] = 1;
          const [dx, dz] = DIRS[wallDir];
          const inset = rule.inset ?? 0.34;
          const px = (x + 0.5 - dx * 0.5) * T + dx * inset;
          const pz = (z + 0.5 - dz * 0.5) * T + dz * inset;
          ctx.emitter.begin(px, pz, Math.atan2(dx, dz));
          emitDressItem(ctx.emitter, item, kit.slots);
          ctx.onItem();
        }
      }
    }

    // 3. Island pass (open floor mats / grates / puddles)
    for (const rule of kit.islands) {
      const item = DRESS_ITEMS.get(rule.item);
      if (!item) continue;
      const minW = rule.minWallDist ?? 1;
      const cands: number[] = [];
      for (let z = z0 + minW; z <= z1 - minW; z++) {
        for (let x = x0 + minW; x <= x1 - minW; x++) {
          const i = z * W + x;
          if (owner[i] !== zi) continue;
          const f = floor[i];
          if (
            f === F.NONE ||
            f === F.WATER ||
            (rule.item === 'wet_puddle' && isIndoor(f)) ||
            taken[i] ||
            propCell[i] ||
            doorCell[i] >= 0 ||
            (mask[i] & NO_FLOOR) !== 0
          )
            continue;
          let nearWall = false;
          for (let dz = -minW; dz <= minW && !nearWall; dz++) {
            for (let dx = -minW; dx <= minW && !nearWall; dx++) {
              const cx = x + dx;
              const cz = z + dz;
              if (cx < 0 || cz < 0 || cx >= W || cz >= H || ctx.isWallC(cz * W + cx))
                nearWall = true;
            }
          }
          if (!nearWall) cands.push(i);
        }
      }
      const want = Math.max(0, Math.round((rule.count ?? 2) * density));
      if (!want || !cands.length) continue;
      const nPlace = Math.min(want, cands.length);
      for (let k = 0; k < nPlace; k++) {
        const idx = cands[Math.floor(((k + 0.5) * cands.length) / nPlace)];
        const tx = idx % W;
        const tz = Math.floor(idx / W);
        taken[idx] = 1;
        const yaw = hash2(tx * 17 + lv * 29, tz * 19 + lv * 7) < 0.5 ? 0 : Math.PI / 2;
        ctx.emitter.begin((tx + 0.5) * T, (tz + 0.5) * T, yaw);
        emitDressItem(ctx.emitter, item, kit.slots);
        ctx.onItem();
      }
    }

    // 4. Floor scatter pass
    if (kit.scatter.length) {
      for (let z = z0; z <= z1; z++) {
        for (let x = x0; x <= x1; x++) {
          const i = z * W + x;
          if (owner[i] !== zi) continue;
          const f = floor[i];
          if (
            f === F.NONE ||
            f === F.WATER ||
            taken[i] ||
            propCell[i] ||
            doorCell[i] >= 0 ||
            (mask[i] & NO_FLOOR) !== 0
          )
            continue;
          const rule =
            kit.scatter[Math.floor(hash2(x * 43 + 7, z * 47 + lv * 11) * kit.scatter.length)];
          const item = DRESS_ITEMS.get(rule.item);
          if (!item) continue;
          const r = hash2(x * 53 + lv * 19, z * 59 + 3);
          if (r > (rule.chance ?? 0.16) * density) continue;
          const jx = (hash2(x * 61 + lv * 13, z * 67) - 0.5) * 1.1;
          const jz = (hash2(x * 71, z * 73 + lv * 17) - 0.5) * 1.1;
          const yaw = hash2(x * 79 + lv * 5, z * 83) * Math.PI * 2;
          let tint: number | undefined;
          if (rule.tints?.length) {
            const ref = rule.tints[Math.floor(hash2(x * 89 + lv * 23, z * 97) * rule.tints.length)];
            tint = resolveDressColor(ref, kit.slots, item.slots);
          }
          ctx.emitter.begin((x + 0.5) * T + jx, (z + 0.5) * T + jz, yaw);
          emitDressItem(ctx.emitter, item, kit.slots, 0, tint);
          ctx.onScatter();
        }
      }
    }
  }

  // Prevent legacy heuristics in dressing.ts from double-dressing any declarative zone tiles.
  for (let i = 0; i < owner.length; i++) {
    if (owner[i] >= 0) {
      mask[i] |= NO_FLOOR | NO_WALL;
      taken[i] = 1;
    }
  }
}
