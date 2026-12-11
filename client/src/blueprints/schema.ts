// Declarative, composable prop blueprint & skin schema.
// Agents author props using named sub-models (`ref`), relative placement (`onTopOf`, `anchor`, `mirrorX`),
// and semantic skin slots (`$body`, `$trim`, `$accent`, `$glow`, `$signText`).
import type { PropType } from '../../../shared/level';

export type ColorRef = number | `$${string}`;
export type TextRef = string;
export type OutlineMode = 'none' | 'box' | 'smooth';
export type V3 = readonly [number, number, number];

export type PrimKind =
  | 'box'
  | 'cyl'
  | 'sphere'
  | 'cone'
  | 'dome'
  | 'capsule'
  | 'prism'
  | 'bag'
  | 'ring'
  | 'rod'
  | 'bar'
  | 'sign'
  | 'glow'
  | 'halo'
  | 'blink'
  | 'fog';

export interface PartPlacement {
  /** Local offset [x, y, z] in metres (origin = prop footprint center at floor y = 0). */
  at?: V3;
  /** Stack this part's bottom flush on top of a named sibling part's top (eliminates manual y math). */
  onTopOf?: string;
  /** Attach relative to a named anchor declared by this blueprint or a referenced sub-model. */
  anchor?: string;
  /** Rotation [rx, ry, rz] in degrees (converted to radians at build). */
  rot?: V3;
  /** Mirror across local X (emits two parts at +x and -x). */
  mirrorX?: boolean;
  /** Repeat along local axis or the prop's long axis ('length'). */
  repeat?: { axis: 'x' | 'z' | 'length'; step: number; margin?: number };
}

export interface PrimPart extends PartPlacement {
  id?: string;
  kind: PrimKind;
  /** Dimensions: box [w,h,d], cyl/cone [r,h], sphere/dome [rx,ry,rz], capsule [r,len], ring [inner,outer], sign [w,h]. */
  size?: number | readonly [number, number] | V3;
  /** For 'rod'/'bar': endpoints [a, b] and thickness r. */
  from?: V3;
  to?: V3;
  r?: number;
  /** Color slot or hex, with optional tone(k) / lift(k) modifier. */
  color?: ColorRef;
  /** Background color for 'sign'. */
  color2?: ColorRef;
  /** Multiply color channels by k (e.g. 0.82 for darker trim). */
  tone?: number;
  /** Mix color k of the way toward white. */
  lift?: number;
  outline?: OutlineMode;
  outlineTh?: number;
  /** For 'sign': text or '$slot'. */
  text?: TextRef;
  /** For 'halo': night intensity k; for 'blink': bulb size. */
  nightK?: number;
}

export interface RefPart extends PartPlacement {
  id?: string;
  /** Reference another reusable sub-model kit (e.g. 'kit_lightbar', 'kit_monitor'). */
  ref: string;
  /** Remap child slots to parent slots or literal values. */
  slots?: Record<string, ColorRef | TextRef>;
  /** Uniform or per-axis scale applied to the referenced sub-model. */
  scale?: number | V3;
}

export type BlueprintNode = PrimPart | RefPart;

export interface SkinDef {
  /** Base skin to inherit from (resolved within the blueprint's skins or SKIN_PALETTES). */
  extends?: string;
  slots: Record<string, number | string>;
  /** Optional extra attachments enabled by this skin (e.g. roof rack, lightbar, signage). */
  attach?: BlueprintNode[];
}

export interface PropBlueprint {
  id: string;
  /** Allowed PropType(s) this blueprint targets (validated against PROP_SIZE / PROP_TOP). */
  types: PropType[];
  /** Default semantic slots (e.g. { body: 0xfff1e0, trim: 0x2b2540, accent: 0xe8413c }). */
  slots: Record<string, number | string>;
  /** Named attachment points exposed to parts & skins (e.g. { roof: [0, 1.7, 0] }). */
  anchors?: Record<string, V3>;
  /** Auto-orient front (-z) toward open floor tile via openSide(). */
  faceOpen?: boolean;
  /** Scale vertical axis slightly to fit PROP_TOP[p.type] when shared across prop types. */
  fitHeight?: boolean;
  /** Thin non-blocking vertical details (poles, signs, masts) extend above PROP_TOP. */
  tallDetail?: boolean;
  /**
   * Optional unit repeat step (metres) for `fill: 'run'` multi-tile props (e.g. 2.0 for shelf/counter).
   * When `propLen > tileStep * 1.25`, structural parts tile along the prop's long axis to match collision.
   */
  tileStep?: number;
  /** Shrink horizontally to fit inside `propLen` when placed on compact footprints (e.g. 1x1 desks). */
  fitWidth?: boolean;
  /** Named skins built specifically for this blueprint. */
  skins?: Record<string, SkinDef>;
  parts: BlueprintNode[];
}
