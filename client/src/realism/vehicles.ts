import { STOREY, TILE } from '../../../shared/constants';
import { hash2, type Prop } from '../../../shared/level';
import { BLUEPRINTS, resolveSkin } from '../blueprints';
import { trs } from '../geo';
import { mixPaint } from './forge';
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

// Blueprint slots still select all paint and attachment families. The detailed
// mesh replaces the old display geometry in both the game and level viewer.
export function vehicle(stock: Stock, p: Prop) {
  if (p.type !== 'car' || (p.look && p.look !== 'car_kit')) return false;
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
