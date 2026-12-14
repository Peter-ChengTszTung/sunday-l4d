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
  id?: string;
  /** Semantic paint key before palette inheritance and per-skin overrides. */
  slot?: string;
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
  // Only let Prop.color override `body` when no named skin preset was requested (or inline object without `body`)
  const hasNamedSkin = typeof skin === 'string' && skin !== 'default';
  if (
    propColor !== undefined &&
    !hasNamedSkin &&
    (typeof skin !== 'object' || skin === null || skin.body === undefined)
  ) {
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
      return [sz[0], sz[1] / 2, sz[2]];
    case 'capsule':
      return [sz[0], sz[1] / 2 + sz[0], sz[2]];
    case 'sphere':
    case 'bag':
      return [sz[0], sz[1], sz[2]];
    case 'dome':
      // Hemisphere mesh sits in y ∈ [0, +sy] (base at y = 0), so half-extent is sy / 2 around center y + sy / 2
      return [sz[0], sz[1] / 2, sz[2]];
    case 'ring':
      return [sz[2], 0.01, sz[2]];
    case 'sign':
      return [sz[0] / 2, sz[1] / 2, 0.01];
    default:
      return [0.05, 0.05, 0.05];
  }
}

/** Rotate a local point [x, y, z] by Euler angles [rx, ry, rz] (Rx·Ry·Rz order). */
function rotatePoint(
  x: number,
  y: number,
  z: number,
  rx: number,
  ry: number,
  rz: number,
): [number, number, number] {
  if (rx === 0 && ry === 0 && rz === 0) return [x, y, z];
  const cx = Math.cos(rx),
    sx = Math.sin(rx);
  const cy = Math.cos(ry),
    sy = Math.sin(ry);
  const cz = Math.cos(rz),
    sz = Math.sin(rz);
  // Rz
  const x1 = x * cz - y * sz;
  const y1 = x * sz + y * cz;
  const z1 = z;
  // Ry
  const x2 = x1 * cy + z1 * sy;
  const y2 = y1;
  const z2 = -x1 * sy + z1 * cy;
  // Rx
  return [x2, y2 * cx - z2 * sx, y2 * sx + z2 * cx];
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

function estimateTris(kind: PrimKind, outline: OutlineMode): number {
  let base = 0;
  switch (kind) {
    case 'box':
    case 'glow':
    case 'bar':
    case 'prism':
      base = 12;
      break;
    case 'cyl':
    case 'rod':
      base = 56;
      break;
    case 'cone':
      base = 30;
      break;
    case 'sphere':
      base = 140;
      break;
    case 'bag':
      base = 160;
      break;
    case 'dome':
      base = 100;
      break;
    case 'capsule':
      base = 180;
      break;
    case 'ring':
      base = 40;
      break;
    case 'sign':
      base = 2;
      break;
    default:
      return 0;
  }
  const hasOutline = outline !== 'none' && kind !== 'glow' && kind !== 'sign';
  return hasOutline ? base * 2 : base;
}

const EVAL_CACHE = new Map<string, EvalResult>();

function isRef(n: BlueprintNode): n is RefPart {
  return 'ref' in n;
}

/** City buses and depot trucks have a 4.04 m template with a +Z cab.
 * Insert the extra wheelbase through the middle of the chassis. Sliding
 * both end assemblies preserves round tyres and legible plates at 8–12 m. */
function coachBody(parts: EvalPart[], length: number) {
  const extra = (length - 0.5 - 4.04) * 0.5;
  if (extra <= 0) return;
  const shift = (z: number) => extra * Math.max(-1, Math.min(1, z / 0.72));
  for (const pt of parts) {
    if (pt.from && pt.to) {
      pt.from[2] += shift(pt.from[2]);
      pt.to[2] += shift(pt.to[2]);
      const r = pt.r ?? 0;
      pt.aabb.min[2] = Math.min(pt.from[2], pt.to[2]) - r;
      pt.aabb.max[2] = Math.max(pt.from[2], pt.to[2]) + r;
      continue;
    }
    const span =
      (pt.kind === 'box' || pt.kind === 'prism' || pt.kind === 'glow') &&
      pt.size[2] > 1.6 &&
      pt.pos[2] - pt.size[2] / 2 < 0 &&
      pt.pos[2] + pt.size[2] / 2 > 0;
    const offset = span ? 0 : shift(pt.pos[2]);
    if (span) pt.size[2] += 2 * extra;
    pt.pos[2] += offset;
    pt.aabb.min[2] += span ? -extra : offset;
    pt.aabb.max[2] += span ? extra : offset;
  }
}

/**
 * Purely evaluate a PropBlueprint into flat local-space parts with exact AABBs & triangle counts.
 * `propType` and `propLen` (metres along the long axis) are used for `fitHeight`, `tileStep`, and `repeat: { axis: 'length' }`.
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
  const canCache = opts.skin === undefined || typeof opts.skin === 'string';
  const cacheKey = canCache
    ? `${bp.id}|${opts.skin ?? ''}|${opts.color ?? ''}|${opts.propType ?? ''}|${opts.propLen ?? ''}`
    : '';
  if (canCache) {
    const hit = EVAL_CACHE.get(cacheKey);
    if (hit) return hit;
  }

  const { slots, attach, errors } = resolveSkin(bp, opts.skin, opts.color);
  const parts: EvalPart[] = [];
  const stack = new Set<string>([bp.id]);

  const evalList = (
    owner: PropBlueprint,
    nodes: BlueprintNode[],
    curSlots: Record<string, number | string>,
    origin: [number, number, number],
    scale: [number, number, number],
    parentRot: [number, number, number],
    parentMx: number,
  ): number => {
    const tops = new Map<string, number>();
    let listMaxTop = -Infinity;

    for (const node of nodes) {
      let bx = origin[0],
        by = origin[1],
        bz = origin[2];

      if (node.anchor) {
        const a = owner.anchors?.[node.anchor];
        if (!a) errors.push(`Unknown anchor '${node.anchor}' on '${owner.id}'`);
        else {
          const [ax, ay, az] = rotatePoint(
            a[0] * scale[0] * parentMx,
            a[1] * scale[1],
            a[2] * scale[2],
            parentRot[0],
            parentRot[1],
            parentRot[2],
          );
          bx += ax;
          by += ay;
          bz += az;
        }
      }

      const at = node.at ?? [0, 0, 0];

      // Repeat offsets (for faceOpen blueprints, 'length' runs along local X; otherwise local Z)
      const offsets: [number, number, number][] = [[0, 0, 0]];
      if (node.repeat) {
        offsets.length = 0;
        const margin = node.repeat.margin ?? 0;
        const axisSpan = opts.propLen ?? 2;
        const span = Math.max(node.repeat.step, axisSpan - margin * 2);
        const count = Math.max(1, Math.floor(span / node.repeat.step));
        const alongX =
          node.repeat.axis === 'x' || (node.repeat.axis === 'length' && Boolean(bp.faceOpen));
        for (let i = 0; i < count; i++) {
          const d = (i - (count - 1) / 2) * node.repeat.step;
          offsets.push(alongX ? [d, 0, 0] : [0, 0, d]);
        }
      }

      // MirrorX multipliers (skip duplicate when at[0] === 0)
      const mirrors = node.mirrorX && at[0] !== 0 ? [1, -1] : [1];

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
        const refRotDeg = node.rot ?? [0, 0, 0];

        stack.add(child.id);
        let refMaxTop = -Infinity;
        for (const [ox, oy, oz] of offsets) {
          for (const mx of mirrors) {
            const effMx = parentMx * mx;
            const lx = (at[0] * mx + ox) * scale[0] * parentMx;
            let ly = (at[1] + oy) * scale[1];
            const lz = (at[2] + oz) * scale[2];
            const [rxOff, ryOff, rzOff] = rotatePoint(
              lx,
              ly,
              lz,
              parentRot[0],
              parentRot[1],
              parentRot[2],
            );
            let py = by + ryOff;
            if (node.onTopOf) {
              const t = tops.get(node.onTopOf);
              if (t === undefined)
                errors.push(`Unknown onTopOf '${node.onTopOf}' in '${owner.id}'`);
              else py = t + (at[1] + oy) * scale[1];
            }
            const nextRot: [number, number, number] = [
              parentRot[0] + refRotDeg[0] * DEG,
              parentRot[1] + refRotDeg[1] * DEG * effMx,
              parentRot[2] + refRotDeg[2] * DEG * effMx,
            ];
            const childTop = evalList(
              child,
              child.parts,
              childSlots,
              [bx + rxOff, py, bz + rzOff],
              sc,
              nextRot,
              effMx,
            );
            refMaxTop = Math.max(refMaxTop, childTop);
          }
        }
        stack.delete(child.id);
        if (node.id && refMaxTop > -Infinity) tops.set(node.id, refMaxTop);
        listMaxTop = Math.max(listMaxTop, refMaxTop);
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
      const outline: OutlineMode = node.outline ?? 'none';
      const tris = estimateTris(node.kind, outline);

      let maxTop = -Infinity;

      for (const [ox, oy, oz] of offsets) {
        for (const mx of mirrors) {
          const effMx = parentMx * mx;
          const rx = parentRot[0] + rotDeg[0] * DEG;
          const ry = parentRot[1] + rotDeg[1] * DEG * effMx;
          const rz = parentRot[2] + rotDeg[2] * DEG * effMx;
          const [hx, hy, hz] = rotatedExtents(hx0, hy0, hz0, rx, ry, rz);

          const [rxOff, ryOff, rzOff] = rotatePoint(
            (at[0] * mx + ox) * scale[0] * parentMx,
            (at[1] + oy) * scale[1],
            (at[2] + oz) * scale[2],
            parentRot[0],
            parentRot[1],
            parentRot[2],
          );
          let px = bx + rxOff;
          let py = by + ryOff;
          let pz = bz + rzOff;

          if (node.onTopOf) {
            const t = tops.get(node.onTopOf);
            if (t === undefined) errors.push(`Unknown onTopOf '${node.onTopOf}' in '${owner.id}'`);
            else py = t + (node.kind === 'dome' ? 0 : hy) + (at[1] + oy) * scale[1];
          }

          let from: [number, number, number] | undefined;
          let to: [number, number, number] | undefined;
          let aabb: AABB;

          if ((node.kind === 'rod' || node.kind === 'bar') && node.from && node.to) {
            const defaultR = node.kind === 'bar' ? 0.04 : 0.03;
            const r = (node.r ?? defaultR) * scale[0];
            const [fx, fy, fz] = rotatePoint(
              (node.from[0] * mx + at[0] * mx + ox) * scale[0] * parentMx,
              (node.from[1] + at[1] + oy) * scale[1],
              (node.from[2] + at[2] + oz) * scale[2],
              parentRot[0],
              parentRot[1],
              parentRot[2],
            );
            const [tx, ty, tz] = rotatePoint(
              (node.to[0] * mx + at[0] * mx + ox) * scale[0] * parentMx,
              (node.to[1] + at[1] + oy) * scale[1],
              (node.to[2] + at[2] + oz) * scale[2],
              parentRot[0],
              parentRot[1],
              parentRot[2],
            );
            const baseRodY = node.onTopOf && tops.has(node.onTopOf) ? tops.get(node.onTopOf)! : by;
            from = [bx + fx, baseRodY + fy, bz + fz];
            to = [bx + tx, baseRodY + ty, bz + tz];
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
          } else if (node.kind === 'dome') {
            // Hemisphere pivot is at base (y = 0); center is shifted by +sy/2 along local +Y
            const [cxOff, cyOff, czOff] = rotatePoint(0, sz[1] / 2, 0, rx, ry, rz);
            const dcx = px + cxOff,
              dcy = py + cyOff,
              dcz = pz + czOff;
            aabb = {
              min: [dcx - hx, dcy - hy, dcz - hz],
              max: [dcx + hx, dcy + hy, dcz + hz],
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
            id: node.id,
            slot:
              typeof node.color === 'string' && node.color.startsWith('$')
                ? node.color.slice(1)
                : undefined,
            pos: [px, py, pz],
            rot: [rx, ry, rz],
            // Mirrored and repeated parts receive independent dimensional fitting.
            size: [...sz],
            from,
            to,
            r:
              node.r !== undefined
                ? node.r * scale[0]
                : node.kind === 'bar'
                  ? 0.04 * scale[0]
                  : node.kind === 'rod'
                    ? 0.03 * scale[0]
                    : undefined,
            color,
            color2,
            text,
            outline,
            outlineTh: node.outlineTh ?? 0.02,
            nightK: node.nightK ?? 0.5,
            aabb,
            tris,
            solid,
          });
        }
      }

      if (node.id && maxTop > -Infinity) tops.set(node.id, maxTop);
      listMaxTop = Math.max(listMaxTop, maxTop);
    }

    return listMaxTop;
  };

  // For `fill: 'run'` blueprints with `tileStep`, tile structural parts along the long axis to fill multi-tile footprints.
  const tileCount =
    bp.tileStep && opts.propLen && opts.propLen > bp.tileStep * 1.25
      ? Math.max(1, Math.round(opts.propLen / bp.tileStep))
      : 1;
  if (tileCount > 1 && bp.tileStep) {
    const alongX = Boolean(bp.faceOpen);
    const tileAttach = attach.filter(
      (n) =>
        isRef(n) ||
        (n.kind !== 'sign' && n.kind !== 'blink' && n.kind !== 'halo' && n.kind !== 'fog'),
    );
    const centerAttach = attach.filter(
      (n) =>
        !isRef(n) &&
        (n.kind === 'sign' || n.kind === 'blink' || n.kind === 'halo' || n.kind === 'fog'),
    );
    for (let i = 0; i < tileCount; i++) {
      const off = (i - (tileCount - 1) / 2) * bp.tileStep;
      const origin: [number, number, number] = alongX ? [off, 0, 0] : [0, 0, off];
      evalList(bp, [...bp.parts, ...tileAttach], slots, origin, [1, 1, 1], [0, 0, 0], 1);
    }
    if (centerAttach.length) {
      evalList(bp, centerAttach, slots, [0, 0, 0], [1, 1, 1], [0, 0, 0], 1);
    }
  } else {
    evalList(bp, [...bp.parts, ...attach], slots, [0, 0, 0], [1, 1, 1], [0, 0, 0], 1);
  }

  if (opts.propLen && (bp.id === 'transit_vehicle_kit' || bp.id === 'dead_shuttle')) {
    coachBody(parts, opts.propLen);
  }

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

  // Optional fitWidth: shrink local X uniformly so compact footprints (e.g. 1x1 desks) never overhang tiles
  if (bp.fitWidth && opts.propLen && aabb.max[0] - aabb.min[0] > opts.propLen - 0.14) {
    const spanX = aabb.max[0] - aabb.min[0];
    const sx = Math.max(0.5, (opts.propLen - 0.16) / spanX);
    for (const pt of parts) {
      pt.pos[0] *= sx;
      if (
        pt.kind === 'box' ||
        pt.kind === 'glow' ||
        pt.kind === 'prism' ||
        pt.kind === 'sign' ||
        pt.kind === 'sphere' ||
        pt.kind === 'dome' ||
        pt.kind === 'bag'
      ) {
        pt.size[0] *= sx;
      }
      if (pt.from) pt.from[0] *= sx;
      if (pt.to) pt.to[0] *= sx;
      pt.aabb.min[0] *= sx;
      pt.aabb.max[0] *= sx;
    }
    aabb.min[0] *= sx;
    aabb.max[0] *= sx;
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
          pt.kind === 'sign' ||
          pt.kind === 'sphere' ||
          pt.kind === 'dome' ||
          pt.kind === 'bag' ||
          pt.kind === 'capsule'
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

  const result: EvalResult = { parts, aabb, tris, errors };
  if (canCache) EVAL_CACHE.set(cacheKey, result);
  return result;
}
