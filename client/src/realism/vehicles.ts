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
// Old placements mix absolute heading with skew relative to the long
// axis. Project the nearest quarter-turn onto the collision rectangle,
// then preserve the small parking angles. The mirrors are the outboard
// limit, so narrow just the track on skewed vehicles, keeping tyres round.
function parked(p: Prop) {
  const { PI, abs, round, min, max } = Math;
  const axis = p.w > p.d ? PI * 0.5 : 0;
  let requested = p.rot ?? axis;
  if (p.w !== p.d && Math.abs(Math.cos(requested - axis)) < Math.SQRT1_2) requested += PI * 0.5;
  const heading = p.w === p.d ? requested : axis + round((requested - axis) / PI) * PI;
  const car = p.type === 'car',
    van = p.type === 'van',
    wide = min(p.w, p.d) > 2;
  const cap = car ? 0.074 : van ? 0.028 : wide ? 0.18 : 0.04;
  const skew = max(-cap, min(cap, requested - heading));
  const yaw = heading + skew + (p.look === 'car_kit' || p.look === 'van_kit' ? 0 : PI);
  return trs(
    (p.x + p.w * 0.5) * TILE,
    (p.lv ?? 0) * STOREY,
    (p.z + p.d * 0.5) * TILE,
    0,
    yaw,
    0,
    1 - abs(skew) * (car ? 0.63 : van ? 1.88 : 0),
    1,
    wide ? 0.995 : 1,
  );
}
function placeLarge(stock: Stock, p: Prop) {
  if (p.type !== 'van' && p.type !== 'truck' && p.type !== 'bus') return false;
  if (p.look && p.look !== 'van_kit' && p.look !== 'ambulance') return false;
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
  stock.place(haulageModel(style, Math.max(p.w, p.d) * TILE), parked(p), paint);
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
  stock.place(carModel(style), parked(p), colour);
  return true;
}
