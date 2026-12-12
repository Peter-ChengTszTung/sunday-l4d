import { STOREY, TILE } from '../../../shared/constants';
import { hash2, type Prop } from '../../../shared/level';
import { BLUEPRINTS, resolveSkin } from '../blueprints';
import { trs } from '../geo';
import { mixPaint } from './forge';
import { commercial, type Commercial } from './haulage';
import { motor, type CarStyle } from './motor';
import type { Stock } from './stock';

const cars: Record<string, CarStyle> = {
  taxi: 'taxi',
  police: 'patrol',
  dreamwell: 'staff',
  rust: 'salvage',
};
const lot = [
  0xc0bcb2, 0x405266, 0x757976, 0x413a39, 0x894338, 0x4a6157, 0x8e9ea1, 0x4b4f50, 0xab9672,
  0x7b7978, 0x57676a,
];
const fleet: Partial<Record<CarStyle, number>> = {
  taxi: 0xe7ac37,
  patrol: 0x212d39,
  staff: 0xc2c0b8,
  salvage: 0x745642,
};
export const carModel = (style: CarStyle) => ({
  key: 'motor/' + style,
  radius: 2.36,
  detail: 22,
  build: (near: boolean) => motor(style, near),
});

export const haulageModel = (style: Commercial, length: number) => ({
  key: style + '-' + length,
  radius: Math.hypot(2, length * 0.5, 3),
  detail: 24,
  build: (near: boolean) => commercial(style, length, near),
});
const vans: Record<string, Commercial> = {
  ambulance: 'medical',
  police: 'security',
  delivery: 'delivery',
  dreamwell: 'dreamwell',
};
function placeLarge(stock: Stock, p: Prop) {
  if (p.type !== 'van' && p.type !== 'truck' && p.type !== 'bus') return false;
  if (p.look && p.look !== 'van_kit' && p.look !== 'ambulance') return false;
  const yaw = (p.rot ?? (p.w > p.d ? Math.PI * 0.5 : 0)) + (p.look === 'van_kit' ? 0 : Math.PI);
  const m = trs((p.x + p.w * 0.5) * TILE, (p.lv ?? 0) * STOREY, (p.z + p.d * 0.5) * TILE, 0, yaw);
  let style: Commercial, paint: number;
  if (p.type === 'van') {
    const name =
      p.look === 'ambulance'
        ? p.color === 0x2b3352 || p.color === 0x2b2540
          ? 'police'
          : 'ambulance'
        : typeof p.skin === 'string'
          ? p.skin
          : 'default';
    style = vans[name] ?? 'panel';
    const { slots } = resolveSkin(BLUEPRINTS.get('van_kit')!, name, p.color);
    paint = mixPaint(Number(slots.body), 0x726f5d, 0.22);
  } else {
    const army = p.color === 0x5a6b3a || p.color === 0x5f6b3f;
    style = p.type === 'bus' ? 'citybus' : army ? 'relief' : 'freight';
    paint = mixPaint(p.color ?? (p.type === 'bus' ? 0xb69442 : 0xc4c3b9), 0x535c58, 0.26);
  }
  stock.place(haulageModel(style, Math.max(p.w, p.d) * TILE), m, paint);
  return true;
}

// Blueprint slots still select all paint and attachment families. The detailed
// mesh replaces the old display geometry in both the game and level viewer.
export function vehicle(stock: Stock, p: Prop) {
  if (p.type !== 'car') return placeLarge(stock, p);
  if (p.look && p.look !== 'car_kit') return false;
  const bp = BLUEPRINTS.get('car_kit')!;
  const { slots } = resolveSkin(bp, p.skin, p.color);
  const r = hash2(p.x * 31 + 17, p.z * 47 + 9),
    s = hash2(p.x + 953, p.z + 23);
  const style =
    (typeof p.skin === 'string' ? cars[p.skin] : null) ?? (s < 0.37 ? 'hatch' : 'saloon');
  const brush = lot[Math.floor(r * lot.length)];
  const colour =
    fleet[style] ??
    (p.skin || p.color !== undefined ? mixPaint(Number(slots.body), brush, 0.41) : brush);
  const yaw = (p.rot ?? (p.w > p.d ? Math.PI * 0.5 : 0)) + (p.look ? 0 : Math.PI);
  const root = trs(
    (p.x + p.w * 0.5) * TILE,
    (p.lv ?? 0) * STOREY,
    (p.z + p.d * 0.5) * TILE,
    0,
    yaw,
  );
  stock.place(carModel(style), root, colour);
  return true;
}
