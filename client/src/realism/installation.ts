import { batten, gather, tabs, lantern as winter, lamp as projector } from '../blueprints/witching';
import { surfaceModel } from '../blueprints/surfaces';
import { projectors, tabsPlan } from './limelight';
import { fete } from './fete';
import { streetFair } from '../blueprints/fete';
import { canopies, shelterAt } from './canopy';
import { saloonCeiling, aisle, headliner, straps } from '../blueprints/saloon';
import { desks, datum, underside, length as trayLength } from '../blueprints/outpatients';
import type { servicePlan } from '../dressing/service-plan';
import { rack, riser } from '../dressing/rack';
import { trials } from '../blueprints/clinical';
import type { Counter } from '../dressing/counters';
import { interiorFinishes } from './venues';
import { fitTheatres } from '../dressing/auditorium';
import { auditorium } from './picturehouse';
// A visual plan of the electrical fixtures. It never mutates authored
// lamps, floor IDs or visibility used by the simulation.
import type { Threshold } from '../side-plan';
import { TILE, STOREY } from '../../../shared/constants';
import { F, isIndoor, hash2, type Vec2 } from '../../../shared/level';
import { type Ctx } from '../worldkit';
import { trs } from '../geo';
import { type GlowSpot } from '../atmo';
import { type Stock } from './stock';
import { lampCentre } from '../blueprints/cookhouse';
import { partition } from '../blueprints/glazing';
import { midwayYaw } from '../blueprints/camp';
import { type Placement } from '../blueprints/surfaces';
import { luminaire, type Lamp } from './luminaires';
import { Supply, iron } from './supply';
import { type Luminaire, Source } from './gridlights';

const { PI, sin, cos, floor, min } = Math;
const T = TILE;
import type { FixturePlan } from '../fixtures';
export function electrics(
  ctx: Ctx,
  stock: Stock,
  glows: GlowSpot[],
  fixtures: FixturePlan,
  openings: readonly Threshold[],
  counters: readonly Counter[],
  racks: ReturnType<typeof servicePlan>,
) {
  const { def, S, floorOf, isWall, W, H } = ctx;
  const lights: Luminaire[] = [];
  const fair = fete(def.id),
    fitted = new Set<number>();
  const sites = interiorFinishes(def);
  const shelters = [...canopies(def).values()];
  const ceiling = fixtures.ceilingAt;
  // Keep long fixtures parallel in one room. Reject suspended fixtures
  // under low roofs, where even the flex needs a shorter mounting.
  function spot(x: number, y: number, z: number, size: number, color: number, k: number) {
    glows.push({ x, y, z, size, color, k });
  }
  function source(
    x: number,
    y: number,
    z: number,
    height: number,
    hue: number,
    power: number,
    axis = 0,
    pool = true,
  ) {
    if (power <= 0.004) return;
    lights.push({ x, y, z, height, hue, power, axis, pool });
  }
  const seen = new Set<number>();
  const at = (x: number, z: number, lv: number) => x + z * W + lv * S.WH;
  const space = (x: number, z: number, lv: number) => {
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        if (seen.has(at(x + i, z + j, lv))) return false;
      }
    return true;
  };
  function overhead(
    x: number,
    z: number,
    lv: number,
    h: number,
    key: Lamp,
    power: number,
    yaw = 0,
  ) {
    const y = lv * STOREY;
    seen.add(at(floor(x / T), floor(z / T), lv));
    const pendant = key === 'dome' || key === 'shade';
    const length = pendant ? 1.14 : key === 'recess' ? 0.207 : 0.62;
    const f = h - 0.013 - length,
      sourceH = f + (pendant ? 0.043 : 0.007);
    const paint =
      key === 'dome'
        ? 0x45635e
        : key === 'shade'
          ? 0x72584a
          : key === 'fault'
            ? 0x8c9390
            : 0xb0afa4;
    stock.place(luminaire(key), trs(x, y + f, z, 0, yaw, 0), paint);
    if (key === 'dead') return;
    const hue = key === 'fault' ? Source.ballast : pendant ? Source.filament : Source.fluorescent;
    source(x, y, z, sourceH, hue, power, pendant ? 0 : yaw === 0 ? 1 : 2);
    if (pendant) spot(x, y + f + 0.081, z, 1.456, 0xffc880, 0.36 * power);
    else
      for (const s of [-1, 0, 1])
        spot(
          x + s * 0.48 * cos(yaw),
          y + f - 0.031,
          z - s * 0.48 * sin(yaw),
          1.079,
          0xb9e7f2,
          0.229 * power,
        );
  }
  // The falling doors occupy a strip of pavement. Use the same clearance
  // in front of every imitation. Neither network state nor door ID enters
  // the lighting plan. Mount a caged lamp on the lintel instead of a post.
  const mounted = new Set<Threshold>();
  function street(p: Vec2, lv: number) {
    const y = p.y ?? 0,
      x = p.x,
      z = p.z;
    for (const door of openings) {
      if (door.base !== y) continue;
      const { cx, cz, dx, dz, w, lh, top } = door;
      const along = (x - cx) * dz - (z - cz) * dx;
      const out = (x - cx) * dx + (z - cz) * dz;
      if (out < 0 || out > lh + 1.36 || Math.abs(along) > w * 0.5 + 0.756) continue;
      if (!mounted.has(door)) {
        const side = w * 0.5 - 0.266;
        wallLamp(
          cx + dx * 0.187 + side * dz,
          cz + dz * 0.187 - side * dx,
          lv,
          (top + lh) * 0.5,
          Math.atan2(dx, dz),
          'watch',
        );
        mounted.add(door);
      }
      return;
    }
    if (def.id === 'ch1') {
      const { kind, alleyWall, asphDx, asphDz } = fixtures.street(p, lv);
      if (kind === 'bridge') {
        overhead(x, z, lv, 4.67, 'shade', 0.91);
        return;
      }
      if (kind === 'alley') {
        const [dx, dz, d] = alleyWall!;
        wallLamp(x - dx * d, z - dz * d, lv, 2.84, Math.atan2(dx, dz), 'watch');
        return;
      }
      const key = kind === 'courtyard' ? 'quay' : kind;
      const yaw = key === 'arc' ? Math.atan2(asphDx, asphDz) : 0;
      const h = key === 'bollard' ? 1.18 : key === 'yard' ? 3.975 : key === 'arc' ? 3.982 : 3.439;
      const reach = key === 'arc' ? 1.414 : 0;
      const ax = x + sin(yaw) * reach,
        az = z + cos(yaw) * reach;
      stock.place(luminaire(key), trs(x, y, z, 0, yaw, 0), 0x48524e);
      spot(ax, y + h, az, key === 'yard' ? 2.4 : 1.836, 0xffc77b, 0.605);
      source(ax, y, az, h, Source.sodium, key === 'bollard' ? 0.54 : 0.94);
      return;
    }
    // Select the nearest kerb, aiming the long arm over open asphalt.
    let yaw = 0,
      arc = false;
    for (const span of [1.65, 3.3, 4.6]) {
      if (arc) break;
      for (const a of [0, PI, -PI * 0.5, PI * 0.5]) {
        const tx = floor((x + span * sin(a)) / T),
          tz = floor((z + span * cos(a)) / T);
        const armX = floor((x + 1.5 * sin(a)) / T),
          armZ = floor((z + 1.5 * cos(a)) / T);
        if (floorOf(tx, tz, lv) !== F.ASPHALT || isWall(armX, armZ, lv)) continue;
        yaw = a;
        arc = true;
        break;
      }
    }
    // Beneath a structural deck stick to the pedestrian lantern.
    if (arc && lv + 1 < S.levels && floorOf(floor(x / T), floor(z / T), lv + 1) !== F.NONE)
      arc = false;
    const r = hash2(floor(x * 17 + 5), floor(z * 11 + 3));
    stock.place(
      luminaire(arc ? 'arc' : 'quay'),
      trs(x, y, z, 0, yaw, 0),
      r < 0.74 ? 0x505958 : 0x425558,
    );
    if (fair && lv === 1) fitted.add(fair.key(x, z));
    const a = x + (arc ? sin(yaw) * 1.414 : 0),
      b = z + (arc ? cos(yaw) * 1.414 : 0),
      h = arc ? 3.982 : 3.439;
    spot(a, y + h, b, arc ? 2.704 : 1.83, 0xffb55e, 0.6);
    source(a, y, b, h, Source.sodium, 0.823 + 0.173 * r);
  }
  if (def.id === 'ch6b') {
    const curtain = surfaceModel(tabs);
    for (const { x, z, lv, lamp } of tabsPlan) {
      const h = ceiling(x, z, lv);
      const y = lv * STOREY;
      const drop = batten * gather;
      stock.place(curtain, trs(x, y + h - drop, z, 0, 0, 0, 1, gather, 1));
      if (lamp) {
        for (const s of [-1, 1]) {
          source(x, y, z + s * 0.58, h - drop + 0.591, Source.filament, 0.77, 0, false);
          spot(x, y + h - drop + gather * 1.03, z + s * 0.213, 0.895, 0xff7742, 0.32);
        }
      }
    }
    const gobo = surfaceModel(projector);
    for (const { x, z, lv, row, column } of projectors()) {
      const h = ceiling(x, z, lv) - 1.046,
        y = lv * STOREY;
      const q = hash2(row + 19 * lv, column);
      stock.place(gobo, trs(x, y + h, z, 0, q * PI, 0));
      source(x, y, z, h - 0.04, Source.aqua, 0.445, 3, false);
      spot(x, y + h - 0.034, z, 1.816, 0x94bafd, 0.464);
    }
  }
  for (const p of def.lamps) {
    const y = p.y ?? 0;
    const { lv, tx, tz, ch: h, topH, slab, glazing } = fixtures.mount(p);
    const kind = floorOf(tx, tz, lv);
    if (topH > 0) {
      if (kind === F.WOOD) {
        const drop = 5.49;
        overhead(p.x, p.z, lv, drop, 'shade', 0.98);
        stock.place(
          cable,
          trs(p.x, y + drop - 0.02, p.z, 0, 0, 0, 1, topH - drop + 0.03, 1),
          0x403425,
        );
      } else overhead(p.x, p.z, lv, topH, 'recess', 1.3);
    } else if (h > 0) {
      const a = def.areaOverrides?.find(
        (o) => tx >= o.x0 && tz >= o.z0 && tx <= o.x1 && tz <= o.z1 && lv === o.lv,
      );
      if (
        def.id === 'ch6b' &&
        lv >= 1 &&
        p.x > 348 &&
        p.x < 450 &&
        p.z > 24 &&
        p.z < 108 &&
        h > 3.93
      ) {
        const drop = h - 1.628;
        stock.place(surfaceModel(winter), trs(p.x, y + drop, p.z, 0, p.x * 3.14 + p.z, 0));
        source(p.x, y, p.z, drop + 0.76, Source.filament, 1.717, 0, true);
        for (let j = 0; j < 4; j++) {
          const a = j * PI * 0.5;
          spot(
            p.x + sin(a) * 0.772,
            y + drop + 0.839,
            p.z + cos(a) * 0.772,
            1.441,
            0xffac57,
            0.344,
          );
        }
        seen.add(at(tx, tz, lv));
        continue;
      }
      const house = auditorium(def.id, lv, tx, tz);
      const warm = house || kind === F.WOOD || a?.style === 'diner' || a?.style === 'pizzeria';
      const site = sites.get(at(tx, tz, lv));
      if (site?.style === 'carriage') continue;
      const lamp = h < 3.68 ? 'recess' : (site?.lamp ?? (warm ? 'dome' : 'shop'));
      const yaw = a?.style === 'laundry' || floorOf(tx - 1, tz, lv) === kind ? 0 : PI / 2;
      overhead(
        p.x,
        p.z,
        lv,
        h,
        lamp,
        site?.power ?? (house ? 0.394 : kind === F.SAFE ? 0.782 : 0.936),
        yaw,
      );
    } else {
      if (shelterAt(shelters, p.x, y, p.z)) continue;
      if (!glazing) {
        if (slab > 0) overhead(p.x, p.z, lv, slab, 'recess', 0.856);
        else street(p, lv);
        continue;
      }
      const top = glazing;
      const bottom = 4.018;
      overhead(p.x, p.z, lv, bottom, 'shade', 0.827);
      if (top > bottom)
        stock.place(
          cable,
          trs(p.x, y + bottom - 0.019, p.z, 0, 0, 0, 1, top - bottom + 0.025, 1),
          0x383f3e,
        );
    }
  }
  if (fair) streetFair(stock, fair, glows, fitted);
  for (const a of shelters) {
    for (const [x, z, power] of a.lamps) {
      const h = a.y - STOREY * a.lv;
      const key = a.kind === 'band' ? 'dome' : 'recess';
      overhead(x, z, a.lv, h - 0.116, key, power, a.kind === 'stop' ? PI / 2 : 0);
    }
  }
  for (const vehicle of new Set(sites.values())) {
    if (vehicle.style !== 'carriage') continue;
    const metro = vehicle.lv === 2;
    for (const p of aisle(def, vehicle)) {
      const { x, y, z, active, hang } = p;
      const h = saloonCeiling(ceiling(x, z, vehicle.lv));
      stock.place(headliner(active), trs(x, y + h, z), vehicle.trim);
      if (hang) stock.place(straps(metro), trs(x, y + h - 0.085, z + hang), vehicle.trim);
      if (active) {
        source(
          x,
          y,
          z,
          h - 0.201,
          vehicle.lv === 1 ? Source.filament : Source.fluorescent,
          metro ? 0.306 : vehicle.lv === 1 ? 0.513 : x < 194 ? 0.192 : 0.392,
          1,
        );
        spot(x, y + h - 0.173, z, 1.367, vehicle.lv === 1 ? 0xffcc94 : 0xc4e5e8, 0.196);
      }
    }
  }
  for (const b of desks(def)) {
    const { x, y, z, angle, width, ink } = b;
    const dx = cos(angle),
      dz = -sin(angle);
    const lv = Math.round(y / STOREY);
    stock.place(underside, trs(x, y, z, 0, angle, 0, width / trayLength, 1, 1), ink);
    for (let i = -width / 2; i <= width / 2; i += 0.611)
      seen.add(at(floor((x + dx * i) / T), floor((z + dz * i) / T), lv));
    for (const s of [-1, 1]) {
      const sx = x + dx * s * width * 0.25,
        sz = z + dz * s * width * 0.25;
      source(sx, y, sz, datum - 0.626, Source.fluorescent, 0.584, angle === 0 ? 1 : 2, true);
      spot(sx, y + datum - 0.576, sz, 2.071, 0xcdebe7, 0.242);
    }
  }
  for (const bay of trials(def)) {
    const { x, y, z, state } = bay;
    for (const i of [-0.9, 0.9])
      for (const j of [-2, 0, 2]) seen.add(at(floor((x + i) / T), floor((z + j) / T), 2));
    if (state === 'isolated') continue;
    const live = state === 'working';
    source(x, y, z - 0.37, 2.337, live ? Source.aqua : Source.guard, live ? 0.977 : 0.409, 3, true);
    spot(x, y + 2.435, z - 0.19, 1.346, live ? 0x96e1da : 0xfe8353, live ? 0.253 : 0.076);
    if (live)
      for (const s of [-1, 1]) spot(x + 1.093 * s, y + 2.89, z - 1.447, 0.691, 0x9dc8ce, 0.175);
  }
  const avoid = new Set<number>();
  for (const bay of racks) {
    const { x, y, z, key, direction: r, variation: q } = bay;
    const lv = floor((y - 1) / STOREY);
    // Leave just the suspended row free of low emergency luminaires.
    const n = at(floor(x / T), floor(z / T), lv);
    const accent =
      q < (key === 'hook' ? 0.56 : key === 'main' ? 0.224 : key === 'trunk' ? 0.383 : 0.33);
    stock.place(rack(key, accent), trs(x, y, z, 0, r, 0), bay.tint);
    if ((key === 'trunk' || key === 'main') && (bay.first || bay.last)) {
      const duct = key === 'trunk';
      const u = (bay.first ? -1 : 1) * (duct ? 0.617 : 0.816);
      stock.place(riser(duct), trs(x + u * cos(r), y, z - u * sin(r), 0, r, 0), bay.tint);
    }
    if (key === 'crown' && accent) {
      source(x, lv * STOREY, z, y - lv * STOREY - 0.898, Source.shop, 0.284, 3, false);
      spot(x, y - 0.87, z, 0.912, 0xffc283, 0.129);
    }
    avoid.add(n);
  }
  // Don't run a fluorescent tube through a suspended plaque.
  for (const b of counters) {
    seen.add(b.node);
    const h = b.ceiling - 1.633;
    source(
      b.x,
      b.y,
      b.z,
      h,
      b.aid ? Source.aqua : Source.shop,
      b.aid ? 0.524 : 0.431,
      b.dx === 0 ? 1 : 2,
      false,
    );
    spot(b.x, b.y + h, b.z, 0.91, b.aid ? 0x9edad1 : 0xffd68c, 0.213);
  }
  // Emergency lighting in otherwise unlit working bays. A mix of
  // failed and functioning tubes. Skip pools intentionally kept dark.
  for (let lv = 0; lv < S.levels; lv++) {
    for (let z = 1; z < H - 1; z += 3) {
      for (let x = 1; x < W - 1; x += 3) {
        const f = floorOf(x, z, lv);
        if (
          !isIndoor(f) ||
          !space(x, z, lv) ||
          avoid.has(at(x, z, lv)) ||
          auditorium(def.id, lv, x, z)
        )
          continue;
        const r = hash2(71 * x + 139 * lv, z * 337);
        const safe = f === F.SAFE;
        if (!safe && r > 0.394) continue;
        const foyer = def.areaOverrides?.find(
          (o) => o.lv === lv && x >= o.x0 && x <= o.x1 && z >= o.z0 && z <= o.z1,
        );
        if (foyer?.style === 'laundry' || foyer?.style === 'haunted' || foyer?.style === 'aquarium')
          continue;
        const wx = x * T + 1,
          wz = z * T + 1;
        const h = ceiling(wx, wz, lv);
        if (h < 3.64) continue;
        const solidX = isWall(x - 1, z, lv) || isWall(x + 1, z, lv);
        const solidZ = isWall(x, z - 1, lv) || isWall(x, z + 1, lv);
        if (solidX && solidZ) continue;
        const site = sites.get(at(x, z, lv));
        if (site?.style === 'carriage') continue;
        if (site && (r < 0.119 || r > 0.851)) continue;
        const failed = r < (safe ? 0.29 : 0.16);
        const key = failed
          ? 'dead'
          : (site?.lamp ?? (f === F.WOOD ? 'dome' : r < 0.28 ? 'fault' : 'shop'));
        overhead(
          wx,
          wz,
          lv,
          h,
          key,
          site ? site.power * 0.47 : safe ? 0.38 : 0.285,
          solidX ? PI * 0.5 : 0,
        );
      }
    }
  }
  for (const d of def.doors) {
    if (d.kind !== 'shutter' && d.kind !== 'lift') continue;
    const horizontal = d.x0 !== d.x1;
    const u = horizontal ? 1 : 0,
      v = horizontal ? 0 : 1;
    // A caged red lamp on the inside of an emergency shutter. A second
    // cooler lamp marks the opposite jamb where there is wall to hold it.
    for (const side of [-1, 1]) {
      const tx = d.x0 + v * side,
        tz = d.z0 + u * side;
      if (!isIndoor(floorOf(tx, tz, d.lv))) continue;
      for (const edge of [-1, 1]) {
        const x = edge < 0 ? tx - u : d.x1 + v * side + u;
        const z = edge < 0 ? tz - v : d.z1 + u * side + v;
        if (!isIndoor(floorOf(x, z, d.lv)) || !isWall(x - v * side, z - u * side, d.lv)) continue;
        const wx = x * T + 1 - v * side * 0.974,
          wz = z * T + 1 - u * side * 0.974;
        const h = min(2.733, ceiling(wx, wz, d.lv) - 0.384);
        wallLamp(wx, wz, d.lv, h, Math.atan2(v * side, u * side), edge < 0 ? 'exit' : 'watch');
      }
    }
  }
  function wallLamp(
    x: number,
    z: number,
    lv: number,
    h: number,
    yaw: number,
    key: 'watch' | 'exit' | 'bulkhead',
  ) {
    const red = key === 'exit',
      warm = key === 'watch';
    const y = lv * STOREY;
    stock.place(luminaire(key), trs(x, y + h - 0.167, z, 0, yaw, 0), 0x64716b);
    const a = x + 0.234 * sin(yaw),
      b = z + 0.234 * cos(yaw);
    spot(a, y + h, b, 1.212, red ? 0xff4a28 : warm ? 0xffaf58 : 0xa7e3e6, 0.34);
    source(a, y, b, h, red ? Source.guard : warm ? Source.shop : Source.aqua, 0.654, 0, false);
  }
  /** Room-kit additions share the same light set as authored ceiling lamps. */
  function accent(p: Placement) {
    const k = p.p.look ?? p.p.type;
    const x = p.x,
      z = p.z,
      y = p.y,
      a = p.yaw,
      lv = p.p.lv ?? 0;
    if (k === 'lever' && p.chapter === 'ch6b') {
      // Two wired breakers across the two-storey dark ride. A warm
      // impulse above each desk competes with the dying fluorescents.
      const booth = p.p.x === 182 && p.p.z === 18;
      const crypt = p.p.x === 220 && p.p.z === 34;
      if (booth || crypt) {
        const dx = booth ? -0.459 : 0.09,
          dz = booth ? 0.584 : 0.771;
        const h = ceiling(x + dx, z + dz, lv);
        if (h > 3.08) overhead(x + dx, z + dz, lv, h, 'shade', 2.723);
      }
      source(
        x + 0.55 * sin(a),
        y,
        z + 0.55 * cos(a),
        1.716,
        Source.shop,
        booth || crypt ? 0.761 : 0.298,
        3,
        false,
      );
    }
    if (k === 'carousel') {
      for (let j = 0; j < 8; j++) {
        const b = j * PI * 0.25;
        source(x + sin(b) * 5.116, y, z + cos(b) * 5.116, 3.09, Source.filament, 0.517, 3, false);
      }
    }
    if (k === 'souppot') {
      const [u, h, v] = lampCentre;
      source(
        x + u * cos(a) + v * sin(a),
        y,
        z + v * cos(a) - u * sin(a),
        h - 0.076,
        Source.shop,
        1.277,
        3,
        false,
      );
    }
    if (k === 'glass') {
      const info = partition(p);
      if (info?.code === 2) {
        const { count, width, yaw } = info;
        for (let j = 0; j < count; j++) {
          const dx = (j - (count - 1) * 0.5) * width;
          const wx = x + dx * cos(yaw) + 0.46 * sin(yaw);
          const wz = z - dx * sin(yaw) + 0.46 * cos(yaw);
          if (j % 2 === 0) {
            source(wx, y, wz, 2.936, Source.aqua, 0.683, Math.abs(cos(yaw)) > 0.5 ? 1 : 2, false);
          }
          spot(wx, y + 3.799, wz, 1.383, 0x77d7ec, 0.219);
        }
      }
    }
    if (k === 'pillar' && p.area === 'mirrorhouse') {
      const h = (2.458 * (p.height ?? 4.184)) / 4.184;
      for (let i = 0; i < 4; i++) {
        const b = a + i * Math.PI * 0.5;
        const wx = x + 0.794 * sin(b),
          wz = z + 0.794 * cos(b);
        source(wx, y, wz, h, Source.filament, 0.189, 0, false);
        spot(wx, y + h, wz, 0.975, 0xffbf70, 0.132);
      }
    }
    if (
      p.p.type === 'counter' &&
      !p.p.look &&
      (p.dressing === 'diner' || p.area === 'fish market')
    ) {
      const fish = p.area === 'fish market';
      const count = Math.max(1, Math.round(p.len / 4));
      for (let i = 0; i < count; i++) {
        const t = ((i + 0.5) / count - 0.5) * p.len,
          offset = fish ? 0 : 0.53;
        const wx = x + t * cos(a) + offset * sin(a),
          wz = z - t * sin(a) + offset * cos(a);
        const tx = floor(wx / T),
          tz = floor(wz / T);
        if (!isIndoor(floorOf(tx, tz, lv)) || seen.has(at(tx, tz, lv))) continue;
        const h = ceiling(wx, wz, lv);
        const r = hash2(tx * 17, 13 * tz);
        if (h >= 3.62)
          overhead(
            wx,
            wz,
            lv,
            h,
            fish ? (r < 0.224 ? 'dead' : r < 0.392 ? 'fault' : 'shop') : 'shade',
            fish ? 0.411 : r > 0.417 ? 0.251 : 0.104,
            Math.abs(cos(a)) > 0.5 ? 0 : PI * 0.5,
          );
      }
    }
    if (k === 'terminal' && (p.dressing === 'arcade' || p.area === 'arcade')) {
      const warm = p.seed < 0.36 || (p.seed > 0.55 && p.seed < 0.762);
      if (p.seed >= 0.167) {
        const dx = sin(a),
          dz = cos(a);
        source(
          x + 0.69 * dx,
          y,
          z + 0.69 * dz,
          1.573,
          warm ? Source.shop : Source.aqua,
          0.493,
          0,
          false,
        );
        spot(x + 0.59 * dx, y + 1.776, z + 0.59 * dz, 0.873, warm ? 0xff9352 : 0x7db8ee, 0.29);
      }
      return;
    }
    if (k === 'vending_kit' || k === 'coffee' || k === 'console_kit' || k === 'terminal') {
      const coffee = p.p.skin === 'coffee' || k === 'coffee';
      const wx = x + 0.802 * sin(a),
        wz = z + 0.802 * cos(a);
      source(
        wx,
        y,
        wz,
        1.503,
        coffee ? Source.shop : Source.aqua,
        coffee ? 0.563 : 0.294,
        0,
        false,
      );
      spot(wx, y + 1.618, wz, 0.964, coffee ? 0xffb669 : 0x72d1cf, 0.15);
    }
    if (k === 'pod' && p.seed > 0.267) {
      const yaw = p.p.rot ?? (p.p.w > p.p.d ? PI / 2 : 0);
      const a = x - 0.731 * sin(yaw),
        b = z - 0.731 * cos(yaw);
      spot(a, y + 0.794, b, 0.871, 0x7ad5c4, 0.381);
      source(a, y, b, 0.772, Source.aqua, 0.166, 0, false);
    }
    if (k === 'tent' && p.chapter === 'ch6b') {
      const ang = midwayYaw(p.p.x);
      const cx = x + 1.177 * sin(ang);
      for (const s of [-1, 1]) {
        source(cx, y, z + 1.531 * s, 2.063, Source.shop, 0.387, 0, false);
        spot(cx + 0.511 * sin(ang), y + 1.972, z + 1.531 * s, 0.879, 0xffbd72, 0.194);
      }
    }
    if (k === 'counter' && auditorium(p.chapter, lv, p.p.x, p.p.z) === 2 && p.len === 36) {
      for (const s of [-2, -1, 0, 1, 2]) {
        source(x - 0.823, y, z + s * 3.38, 2.417, Source.aqua, s === 0 ? 0.689 : 0.443, 0, false);
      }
      for (const s of [-1, 1])
        for (let j = 0; j < 3; j++) {
          const dz = (10.14 + j * 3.271) * s;
          source(x - 0.72, y, z + dz, 1.138, Source.guard, 0.224, 0, false);
        }
    }
    if (k === 'bench' && p.p.color === 0x8a2b4a && auditorium(p.chapter, lv, p.p.x, p.p.z)) {
      // An amber aisle pool along the strips at either end of a riser.
      const wx = x + (p.p.rot === 0 ? -0.582 : 0.582);
      for (const s of [-1, 1])
        source(wx, y, z + s * (p.len * 0.5 - 0.104), 0.213, Source.shop, 0.1, 0, false);
    }
    if (k === 'radio') {
      const h = ceiling(x, z, lv),
        inside = isIndoor(floorOf(floor(x / T), floor(z / T), lv));
      if (inside && h > 3.6 && space(floor(x / T), floor(z / T), lv))
        overhead(x, z, lv, h, 'dome', 0.614);
      // Tuning dial and amber status light spilling onto the desk.
      source(x + 0.667 * sin(a), y, z + 0.667 * cos(a), 1.358, Source.shop, 0.221, 0, false);
    }
    if (k === 'dryers' && p.p.type === 'counter') {
      // Light the front edge of the laundry, with parallel rows of
      // fixtures above the service and waiting lanes.
      for (let i = 0; i < 3; i++) {
        const t = ((i - 1) * p.len) / 3;
        const wx = x + t * cos(a) + 2.111 * sin(a),
          wz = z - t * sin(a) + 2.111 * cos(a);
        const h = ceiling(wx, wz, lv);
        if (h >= 3.64)
          overhead(wx, wz, lv, h, (['fault', 'dead', 'shop'] as const)[i], i === 0 ? 0.611 : 0.473);
      }
    }
  }
  fitTheatres(ctx, stock, lights);
  return { lights, accent, wallLamp, overhead, source };
}
const cable = {
  key: 'light/flex',
  detail: Infinity,
  radius: 8,
  build() {
    const f = new Supply(false);
    f.lathe(
      iron,
      [0, 0, 0],
      1,
      [
        [0, 0.018],
        [1, 0.017],
      ],
      7,
    );
    return f.g;
  },
};
