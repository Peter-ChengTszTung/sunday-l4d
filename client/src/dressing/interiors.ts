// Choose a single owner of a wall face. Only solid stretches from the
// closed-door architectural pass can host services. All measurements are
// in the same face frame used by the print atlas, in world metres.
import { F, PROP_TOP, type AreaOverride, hash2 } from '../../../shared/level';
import { STOREY, TILE } from '../../../shared/constants';
import { type Ctx } from '../worldkit';
import type { Stock } from '../realism/stock';
import { type V3, rgb } from '../gfx';
import { type facade, PRINT } from '../realism/city';
import { type Service, service } from './utilities';
import { type ServicePlan, type Panel, type WallService } from './schema';
import { resolveDressingKit } from './render';
import { trs } from '../geo';
const { max, min, floor, abs, atan2 } = Math;
type Mount = Panel | WallService;
type Owner = { zone: AreaOverride; plan: ServicePlan };
type Enclosure = (
  c: V3,
  u0: number,
  u1: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
) => void;
interface Bay {
  rn: number;
  room: number;
  di: number;
  h: number;
  mx: number;
  mz: number;
  yb: number;
  dx: number;
  dz: number;
  hL: number;
  hR: number;
  industrial: boolean;
  place: ReturnType<typeof facade>;
  lbox: Enclosure;
}
const body: Record<WallService, [base: number, height: number, paint: number]> = {
  towels: [1.512, 1.369, 0x8e8778],
  shirt: [1.57, 1.369, 0x8e8778],
  exhaust: [2.073, 1.182, 0x827c68],
  clock: [2.3, 0.648, 0x625c55],
  meter: [1.238, 2.15, 0x728385],
  reel: [1.191, 1.144, 0x9c3829],
};

export function interiors(ctx: Ctx, stock: Stock) {
  const {
    W,
    H,
    def,
    S: { WH },
  } = ctx;
  const hung = (ctx.hung = new Uint8Array(def.floor.length));
  const high = (ctx.highFittings = new Map<number, number>());
  const zones: Owner[] = [];
  const region = new Uint16Array(def.floor.length);
  const occupied = new Float32Array(def.floor.length);
  const busy = new Uint8Array(def.floor.length);
  const overhead = new Uint8Array(def.floor.length);
  const sentinel = resolveDressingKit('refuge')!.services!;
  const offset = (x: number, z: number, lv: number) => x + z * W + lv * WH;
  for (const zone of def.areaOverrides ?? []) {
    if (!zone.dressing) continue;
    const plan = resolveDressingKit(zone.dressing)?.services;
    const k = plan ? zones.push({ zone, plan }) : 0;
    for (let z = max(0, zone.z0); z <= min(H - 1, zone.z1); z++)
      for (let x = max(0, zone.x0); x <= min(W - 1, zone.x1); x++)
        region[offset(x, z, zone.lv)] = k;
  }
  for (const p of def.props) {
    let h = PROP_TOP[p.type] ?? 2.4;
    if (p.look === 'dryers') h = 1.92;
    for (let z = p.z; z < p.z + p.d; z++)
      for (let x = p.x; x < p.x + p.w; x++) occupied[offset(x, z, p.lv ?? 0)] = h;
  }
  // Jamb and ramp buffers stay clear, even on the storey above a landing.
  for (const d of [...def.doors, ...def.ramps]) {
    for (let z = max(0, d.z0 - 1); z <= min(H - 1, d.z1 + 1); z++)
      for (let x = max(0, d.x0 - 1); x <= min(W - 1, d.x1 + 1); x++) {
        const n = offset(x, z, d.lv);
        busy[n] = 1;
        if ('ladder' in d) busy[n + WH] = 1;
      }
  }
  for (const d of def.decos) {
    if (d.kind === 'trail') continue;
    const lv = floor((d.y + 0.05) / STOREY);
    const j = offset(floor(d.x / TILE), floor(d.z / TILE), lv);
    if (d.kind !== 'poster') {
      if (!busy[j]) busy[j] = 1;
      continue;
    }
    // The centre of a lightbox is exactly on a seam. Reserve its
    // entire face on the side the reader stands on (also negative X/Z).
    const a = d.rot ?? 0,
      dx = Math.sin(a),
      dz = Math.cos(a),
      half = (d.w ?? 2) * 0.5 + 0.048;
    for (let i = -1; i <= 1; i++) {
      const k = offset(
        floor((d.x + dx * 0.17 + dz * half * i) / TILE),
        floor((d.z + dz * 0.17 - dx * half * i) / TILE),
        lv,
      );
      busy[k] = 2;
      hung[k] = 1;
    }
  }
  for (const p of def.lamps) {
    const lv = floor(((p.y ?? 0) + 0.05) / STOREY);
    for (const dx of [-0.37, 0.37])
      for (const dz of [-0.37, 0.37])
        overhead[offset(floor((p.x + dx) / TILE), floor((p.z + dz) / TILE), lv)] = 1;
  }
  // Avoid repeated, individually recognisable fixtures on one stretch.
  const last = new Map<string, number>();
  return function wall(b: Bay) {
    const { rn, room, h, di, mx, mz, dx, dz, yb, hL, hR, place, lbox, industrial } = b;
    if (busy[rn] === 2) return true;
    const safe = def.floor[rn] === F.SAFE;
    const owner = zones[region[rn] - 1];
    const plan = owner?.plan ?? (safe ? sentinel : undefined);
    if (!plan || h < 2.837 || def.ramp[rn] || busy[rn]) return false;
    const stockY = (key: Service, y: number, paint: number, shift = 0) => {
      stock.place(
        service(key),
        trs(mx + dz * shift, yb + y, mz - dx * shift, 0, atan2(dx, dz), 0),
        paint,
      );
    };
    const along = floor((dz ? mx : mz) / TILE);
    const row = dz ? mz : mx;
    const r = hash2(147 * along + di * 17, row * 33 + floor(yb * 27)),
      q = hash2(row * 87 + di * 21, 103 * along + 21);
    const zone = owner?.zone;
    const corner = !hL || !hR;
    let run: Service | null | undefined = plan.runs?.[di];
    // Avoid two perpendicular runs occupying the same ceiling corner.
    if ((overhead[rn] && run === 'duct') || h < 3.921 || (dx && corner) || occupied[rn] > h - 0.89)
      run = null;
    if (h < 3.921 && h > 3.041 && plan.runs?.[di] && !corner && occupied[rn] < 1.93) run = 'supply';
    let clear = h - 0.516;
    if (run) {
      const duct = run === 'duct',
        steam = run === 'steam';
      const y = h - (duct ? 0.761 : 0.483);
      if (duct && (along + row) % 3 === 1) run = 'outlet';
      stockY(run, y, industrial ? 0x7b8081 : 0x93978e);
      clear = y - (steam ? 0.398 : 0.053);
      high.set(rn * 4 + di, clear);
    }
    if (corner || def.doorCell[rn] >= 0 || occupied[rn] + 0.68 > clear) return false;
    const mid = zone ? floor((dz ? zone.x0 + zone.x1 : zone.z0 + zone.z1) * 0.5) : -1;
    const boundary = zone && [zone.x0, zone.x1 + 1, zone.z0, zone.z1 + 1][di] * TILE === row;
    const rel = along - mid;
    const special = boundary && dz && rel === 0 ? plan.focus?.[di - 2] : undefined;
    const paired = boundary ? plan.bays?.[di][rel] : undefined;
    if (!paired && boundary && dz && abs(rel) === 1 && plan.focus) {
      // Reserve both bordering bays for the overhang of the central board.
      hung[rn] = 1;
      return true;
    }
    if (!special && !paired && r > (plan.density ?? 0.3)) return !!plan.focus;
    const list: readonly Mount[] = q < 0.513 ? plan.fittings : plan.signs;
    const pick = hash2(37 * row + along * 53, di * 17 + 91);
    const key = special ?? paired ?? list[floor(pick * list.length)];
    const tag = room + '-' + row + '-' + di + '-' + key;
    if (!key || abs((last.get(tag) ?? -1e6) - along) < 7) return false;
    if (key in body) {
      const k = key as WallService;
      const [base, size, paint] = body[k];
      const y = min(base, clear - size);
      if (y < max(1.142, occupied[rn] + 0.09)) return false;
      stockY(k, y, paint, k === 'shirt' || k === 'towels' ? 0 : (q - 0.5) * 0.497);
    } else {
      const id = PRINT[key as Panel];
      const wide = special && zone && zone.x1 - zone.x0 >= 6 && h > 3.43;
      const notice = key === 'lost' || key === 'noticeboard';
      const radius = wide ? 1.731 : notice ? 0.851 : 0.792;
      const height = radius * (notice ? 1.167 : 0.656);
      const top = min(clear - 0.079, wide ? 3.228 : paired && dz > 0 ? 3.03 : 2.158 + q * 0.345);
      const y = top - height;
      if (y < max(1.162, occupied[rn] + 0.086)) return false;
      lbox(rgb(notice ? 0x60402a : 0x31322d), -radius, radius, y, top, 0, 0.073);
      const lip = wide ? 0.037 : 0.023;
      for (const k of [-1, 1]) {
        const ux = k * (radius - lip * 0.5);
        lbox(rgb(0x736654), ux - 0.5 * lip, ux + 0.5 * lip, y, top, 0.072, 0.097);
      }
      place(id, -radius + lip, radius - lip, y + lip, top - lip, 0.082);
    }
    last.set(tag, along);
    hung[rn] = 1;
    return true;
  };
}
