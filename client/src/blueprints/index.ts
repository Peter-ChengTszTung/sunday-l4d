// Blueprint registry, skin resolver, and pure-math evaluator shared by both the WebGL renderer
// (render.ts) and the headless linter (scripts/check-blueprints.ts).
import { PROP_TOP, type PropType, type SkinOverride } from '../../../shared/level';
import { SKIN_PALETTES, SUB_KITS } from './kits';
import { PROP_BLUEPRINTS } from './props';
import type {
  BlueprintNode,
  ColorRef,
  OutlineMode,
  PrimKind,
  PrimPart,
  PropBlueprint,
  RefPart,
  SkinDef,
  V3,
} from './schema';

export * from './schema';
export { SKIN_PALETTES, SUB_KITS, PROP_BLUEPRINTS };

export const BLUEPRINTS = new Map<string, PropBlueprint>(PROP_BLUEPRINTS.map((b) => [b.id, b]));
export const KITS = new Map<string, PropBlueprint>([
  ...SUB_KITS.map((b) => [b.id, b] as const),
  ...PROP_BLUEPRINTS.map((b) => [b.id, b] as const),
]);

export interface AABB {
  min: [number, number, number];
  max: [number, number, number];
}

export interface EvalPart {
  kind: PrimKind;
  pos: [number, number, number];
  /** Rotation in radians [rx, ry, rz]. */
  rot: [number, number, number];
  /** Scale / size parameters: box [w,h,d], cyl/cone [r,h,r], sphere/dome [rx,ry,rz], sign [w,h,0]. */
  size: [number, number, number];
  /** For rod/bar: local endpoints. */
  from?: [number, number, number];
  to?: [number, number, number];
  r?: number;
  color: number;
  color2: number;
  text: string;
  outline: OutlineMode;
  outlineTh: number;
  nightK: number;
  /** Approximate local-space axis-aligned bounding box (metres). */
  aabb: AABB;
  /** Estimated triangle count for budget checks. */
  tris: number;
  /** Whether this part contributes to solid geometry (false for halo/blink/fog). */
  solid: boolean;
}

export interface EvalResult {
  parts: EvalPart[];
  aabb: AABB;
  tris: number;
  errors: string[];
}

const DEG = Math.PI / 180;

export function toneColor(c: number, k: number): number {
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return (f((c >> 16) & 255) << 16) | (f((c >> 8) & 255) << 8) | f(c & 255);
}

export function liftColor(c: number, k: number): number {
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v + (255 - v) * k)));
  return (f((c >> 16) & 255) << 16) | (f((c >> 8) & 255) << 8) | f(c & 255);
}

/** Resolve skin slots and extra attachments for a blueprint + optional skin override + Prop.color. */
export function resolveSkin(
  bp: PropBlueprint,
  skin?: SkinOverride,
  propColor?: number,
): { slots: Record<string, number | string>; attach: BlueprintNode[]; errors: string[] } {
  const errors: string[] = [];
  const slots: Record<string, number | string> = { ...bp.slots };
  const attach: BlueprintNode[] = [];

  const applySkinDef = (name: string, seen: Set<string>, fromPaletteOnly = false): void => {
    const key = fromPaletteOnly ? `palette:${name}` : `skin:${name}`;
    if (seen.has(key)) {
      errors.push(`Circular skin inheritance: '${name}'`);
      return;
    }
    seen.add(key);
    const localDef = fromPaletteOnly ? undefined : bp.skins?.[name];
    const def: SkinDef | undefined = localDef ?? SKIN_PALETTES[name];
    if (!def) {
      errors.push(`Unknown skin '${name}' on blueprint '${bp.id}'`);
      return;
    }
    if (def.extends) {
      // Allow a local skin named e.g. 'dreamwell' to extend the global SKIN_PALETTES['dreamwell']
      applySkinDef(def.extends, seen, Boolean(localDef && def.extends === name));
    }
    Object.assign(slots, def.slots);
    if (def.attach) attach.push(...def.attach);
  };

  if (typeof skin === 'string' && skin !== 'default') {
    applySkinDef(skin, new Set());
  }
  if (propColor !== undefined && (typeof skin !== 'object' || skin.body === undefined)) {
    slots.body = propColor;
  }
  if (typeof skin === 'object' && skin !== null) {
    Object.assign(slots, skin);
  }
  return { slots, attach, errors };
}

function resolveColor(
  ref: ColorRef | undefined,
  slots: Record<string, number | string>,
  fallback: number,
  errors: string[],
  tone?: number,
  lift?: number,
): number {
  let c = fallback;
  if (typeof ref === 'number') {
    c = ref;
  } else if (typeof ref === 'string' && ref.startsWith('$')) {
    const key = ref.slice(1);
    const val = slots[key];
    if (typeof val === 'number') c = val;
    else errors.push(`Missing numeric color slot '${ref}'`);
  }
  if (tone !== undefined) c = toneColor(c, tone);
  if (lift !== undefined) c = liftColor(c, lift);
  return c;
}

function resolveText(
  ref: string | undefined,
  slots: Record<string, number | string>,
  errors: string[],
): string {
  if (!ref) return '';
  if (!ref.startsWith('$')) return ref;
  const val = slots[ref.slice(1)];
  if (typeof val === 'string') return val;
  errors.push(`Missing string text slot '${ref}'`);
  return '';
}

function normalizeSize(kind: PrimKind, size: PrimPart['size']): [number, number, number] {
  if (size === undefined) return [1, 1, 1];
  if (typeof size === 'number') return [size, size, size];
  if (size.length === 2) {
    if (kind === 'cyl' || kind === 'cone' || kind === 'capsule') return [size[0], size[1], size[0]];
    if (kind === 'sign') return [size[0], size[1], 0.02];
    if (kind === 'ring') return [size[0], 0.02, size[1]];
    return [size[0], size[1], size[0]];
  }
  return [size[0], size[1], size[2]];
}

function halfExtents(kind: PrimKind, sz: [number, number, number]): [number, number, number] {
  switch (kind) {
    case 'box':
    case 'glow':
    case 'prism':
      return [sz[0] / 2, sz[1] / 2, sz[2] / 2];
    case 'cyl':
    case 'cone':
      return [sz[0], sz[1] / 2, sz[0]];
    case 'capsule':
      return [sz[0], sz[1] / 2 + sz[0], sz[0]];
    case 'sphere':
    case 'dome':
    case 'bag':
      return [sz[0], sz[1], sz[2]];
    case 'ring':
      return [sz[2], 0.01, sz[2]];
    case 'sign':
      return [sz[0] / 2, sz[1] / 2, 0.01];
    default:
      return [0.05, 0.05, 0.05];
  }
}

/** Estimate rotated AABB half-extents for a part (Rx·Ry·Rz order). */
function rotatedExtents(
  hx: number,
  hy: number,
  hz: number,
  rx: number,
  ry: number,
  rz: number,
): [number, number, number] {
  if (rx === 0 && ry === 0 && rz === 0) return [hx, hy, hz];
  const cx = Math.cos(rx),
    sx = Math.sin(rx);
  const cy = Math.cos(ry),
    sy = Math.sin(ry);
  const cz = Math.cos(rz),
    sz = Math.sin(rz);
  // R = Rx * Ry * Rz
  const m00 = cy * cz,
    m01 = -cy * sz,
    m02 = sy;
  const m10 = sx * sy * cz + cx * sz,
    m11 = -sx * sy * sz + cx * cz,
    m12 = -sx * cy;
  const m20 = -cx * sy * cz + sx * sz,
    m21 = cx * sy * sz + sx * cz,
    m22 = cx * cy;
  return [
    Math.abs(m00) * hx + Math.abs(m01) * hy + Math.abs(m02) * hz,
    Math.abs(m10) * hx + Math.abs(m11) * hy + Math.abs(m12) * hz,
    Math.abs(m20) * hx + Math.abs(m21) * hy + Math.abs(m22) * hz,
  ];
}

function estimateTris(kind: PrimKind): number {
  switch (kind) {
    case 'box':
    case 'glow':
    case 'bar':
      return 12;
    case 'prism':
      return 8;
    case 'cyl':
    case 'rod':
      return 56;
    case 'cone':
      return 20;
    case 'sphere':
    case 'bag':
      return 140;
    case 'dome':
      return 70;
    case 'capsule':
      return 160;
    case 'ring':
      return 48;
    case 'sign':
      return 2;
    default:
      return 0;
  }
}

function isRef(n: BlueprintNode): n is RefPart {
  return 'ref' in n;
}

/**
 * Purely evaluate a PropBlueprint into flat local-space parts with exact AABBs & triangle counts.
 * `propType` and `propLen` (metres along the long axis) are used for `fitHeight` and `repeat: { axis: 'length' }`.
 */
export function evalBlueprint(
  bp: PropBlueprint,
  opts: {
    skin?: SkinOverride;
    color?: number;
    propType?: PropType;
    propLen?: number;
  } = {},
): EvalResult {
  const { slots, attach, errors } = resolveSkin(bp, opts.skin, opts.color);
  const parts: EvalPart[] = [];
  const stack = new Set<string>([bp.id]);

  const evalList = (
    owner: PropBlueprint,
    nodes: BlueprintNode[],
    curSlots: Record<string, number | string>,
    origin: [number, number, number],
    scale: [number, number, number],
  ): void => {
    const tops = new Map<string, number>();

    for (const node of nodes) {
      let bx = origin[0],
        by = origin[1],
        bz = origin[2];

      if (node.anchor) {
        const a = owner.anchors?.[node.anchor];
        if (!a) errors.push(`Unknown anchor '${node.anchor}' on '${owner.id}'`);
        else {
          bx += a[0] * scale[0];
          by += a[1] * scale[1];
          bz += a[2] * scale[2];
        }
      }

      const at = node.at ?? [0, 0, 0];

      // Repeat offsets
      const offsets: [number, number, number][] = [[0, 0, 0]];
      if (node.repeat) {
        offsets.length = 0;
        const margin = node.repeat.margin ?? 0;
        const span =
          node.repeat.axis === 'length'
            ? Math.max(node.repeat.step, (opts.propLen ?? 2) - margin * 2)
            : Math.max(node.repeat.step, 2 - margin * 2);
        const count = Math.max(1, Math.floor(span / node.repeat.step));
        for (let i = 0; i < count; i++) {
          const d = (i - (count - 1) / 2) * node.repeat.step;
          offsets.push(node.repeat.axis === 'x' ? [d, 0, 0] : [0, 0, d]);
        }
      }

      // MirrorX multipliers
      const mirrors = node.mirrorX ? [1, -1] : [1];

      if (isRef(node)) {
        const child = KITS.get(node.ref);
        if (!child) {
          errors.push(`Unknown sub-kit ref '${node.ref}' in '${owner.id}'`);
          continue;
        }
        if (stack.has(child.id)) {
          errors.push(`Circular blueprint ref '${child.id}'`);
          continue;
        }
        const childSlots: Record<string, number | string> = { ...child.slots };
        if (node.slots) {
          for (const [k, v] of Object.entries(node.slots)) {
            if (typeof v === 'string' && v.startsWith('$')) {
              const resolved = curSlots[v.slice(1)];
              if (resolved !== undefined) childSlots[k] = resolved;
              else errors.push(`Unresolved remapped slot '${v}' for ref '${node.ref}'`);
            } else {
              childSlots[k] = v;
            }
          }
        }
        const sc: [number, number, number] =
          node.scale === undefined
            ? scale
            : typeof node.scale === 'number'
              ? [scale[0] * node.scale, scale[1] * node.scale, scale[2] * node.scale]
              : [scale[0] * node.scale[0], scale[1] * node.scale[1], scale[2] * node.scale[2]];

        stack.add(child.id);
        for (const [ox, oy, oz] of offsets) {
          for (const mx of mirrors) {
            let py = by + (at[1] + oy) * scale[1];
            if (node.onTopOf) {
              const t = tops.get(node.onTopOf);
              if (t === undefined)
                errors.push(`Unknown onTopOf '${node.onTopOf}' in '${owner.id}'`);
              else py = t + (at[1] + oy) * scale[1];
            }
            evalList(
              child,
              child.parts,
              childSlots,
              [bx + (at[0] * mx + ox) * scale[0], py, bz + (at[2] + oz) * scale[2]],
              sc,
            );
          }
        }
        stack.delete(child.id);
        continue;
      }

      // Primitive part
      const rawSz = normalizeSize(node.kind, node.size);
      const sz: [number, number, number] = [
        rawSz[0] * scale[0],
        rawSz[1] * scale[1],
        rawSz[2] * scale[2],
      ];
      const [hx0, hy0, hz0] = halfExtents(node.kind, sz);
      const rotDeg = node.rot ?? [0, 0, 0];
      const color = resolveColor(node.color, curSlots, 0x8f93a8, errors, node.tone, node.lift);
      const color2 = resolveColor(node.color2, curSlots, 0x2b2540, errors);
      const text = resolveText(node.text, curSlots, errors);
      const solid = node.kind !== 'halo' && node.kind !== 'blink' && node.kind !== 'fog';
      const tris = estimateTris(node.kind);

      let maxTop = -Infinity;

      for (const [ox, oy, oz] of offsets) {
        for (const mx of mirrors) {
          const rx = rotDeg[0] * DEG;
          const ry = rotDeg[1] * DEG * mx;
          const rz = rotDeg[2] * DEG * mx;
          const [hx, hy, hz] = rotatedExtents(hx0, hy0, hz0, rx, ry, rz);

          let px = bx + (at[0] * mx + ox) * scale[0];
          let py = by + (at[1] + oy) * scale[1];
          let pz = bz + (at[2] + oz) * scale[2];

          if (node.onTopOf) {
            const t = tops.get(node.onTopOf);
            if (t === undefined) errors.push(`Unknown onTopOf '${node.onTopOf}' in '${owner.id}'`);
            else py = t + hy + (at[1] + oy) * scale[1];
          }

          let from: [number, number, number] | undefined;
          let to: [number, number, number] | undefined;
          let aabb: AABB;

          if ((node.kind === 'rod' || node.kind === 'bar') && node.from && node.to) {
            const r = (node.r ?? 0.03) * scale[0];
            from = [
              bx + (node.from[0] * mx + ox) * scale[0],
              by + (node.from[1] + oy) * scale[1],
              bz + (node.from[2] + oz) * scale[2],
            ];
            to = [
              bx + (node.to[0] * mx + ox) * scale[0],
              by + (node.to[1] + oy) * scale[1],
              bz + (node.to[2] + oz) * scale[2],
            ];
            aabb = {
              min: [
                Math.min(from[0], to[0]) - r,
                Math.min(from[1], to[1]) - r,
                Math.min(from[2], to[2]) - r,
              ],
              max: [
                Math.max(from[0], to[0]) + r,
                Math.max(from[1], to[1]) + r,
                Math.max(from[2], to[2]) + r,
              ],
            };
          } else {
            aabb = {
              min: [px - hx, py - hy, pz - hz],
              max: [px + hx, py + hy, pz + hz],
            };
          }

          maxTop = Math.max(maxTop, aabb.max[1]);
          parts.push({
            kind: node.kind,
            pos: [px, py, pz],
            rot: [rx, ry, rz],
            size: sz,
            from,
            to,
            r: node.r !== undefined ? node.r * scale[0] : undefined,
            color,
            color2,
            text,
            outline: node.outline ?? 'none',
            outlineTh: node.outlineTh ?? 0.02,
            nightK: node.nightK ?? 0.5,
            aabb,
            tris,
            solid,
          });
        }
      }

      if (node.id && maxTop > -Infinity) tops.set(node.id, maxTop);
    }
  };

  evalList(bp, [...bp.parts, ...attach], slots, [0, 0, 0], [1, 1, 1]);

  // Compute aggregate solid AABB
  const aabb: AABB = {
    min: [Infinity, Infinity, Infinity],
    max: [-Infinity, -Infinity, -Infinity],
  };
  let tris = 0;
  for (const pt of parts) {
    tris += pt.tris;
    if (!pt.solid) continue;
    for (let i = 0; i < 3; i++) {
      aabb.min[i] = Math.min(aabb.min[i], pt.aabb.min[i]);
      aabb.max[i] = Math.max(aabb.max[i], pt.aabb.max[i]);
    }
  }
  if (!Number.isFinite(aabb.min[0])) {
    aabb.min = [0, 0, 0];
    aabb.max = [0, 0, 0];
  }

  // Optional fitHeight: scale Y uniformly so total height matches PROP_TOP[propType]
  if (bp.fitHeight && opts.propType && PROP_TOP[opts.propType] && aabb.max[1] > 0.05) {
    const targetH = PROP_TOP[opts.propType]!;
    const sy = targetH / aabb.max[1];
    if (Math.abs(sy - 1) > 0.02) {
      for (const pt of parts) {
        pt.pos[1] *= sy;
        if (
          pt.kind === 'box' ||
          pt.kind === 'glow' ||
          pt.kind === 'cyl' ||
          pt.kind === 'cone' ||
          pt.kind === 'prism' ||
          pt.kind === 'sign'
        ) {
          pt.size[1] *= sy;
        }
        if (pt.from) pt.from[1] *= sy;
        if (pt.to) pt.to[1] *= sy;
        pt.aabb.min[1] *= sy;
        pt.aabb.max[1] *= sy;
      }
      aabb.min[1] *= sy;
      aabb.max[1] *= sy;
    }
  }

  return { parts, aabb, tris, errors };
}
