// Survey all fixture supports with burst rooms closed, including imitations.
// Both the visible fitting and any related light source use the same result.
import { TILE, CEIL_H, STOREY } from '../../shared/constants';
import { F, isIndoor, type Deco, type Vec2 } from '../../shared/level';
import { type Ctx, lampIndoor, storeyOfY, SLAB_T } from './worldkit';
import { AREA_STYLES, areaMap, wallCaps, ceilingUnder, indoorAtriumMap } from './areas';
import { closedStoreys } from './closed-storeys';
import { waterLevelOf } from './water-level';
import type { LookKit } from './look-kit';
const T = TILE;
export function fixtures(ctx: Pick<Ctx, 'W' | 'H' | 'def' | 'S' | 'floorOf'>) {
  const { W, H, def, floorOf, S } = ctx;
  const WH = W * H;
  const closedS = closedStoreys(ctx).S,
    areas = areaMap(def, closedS),
    caps = wallCaps(def, closedS),
    atriums = indoorAtriumMap(def, closedS);
  /** The named area's look at tile (x, z) on storey `lv` (`AREA_STYLES[0]`, all blank, outside any). */
  const areaAt = (x: number, z: number, lv: number) =>
    AREA_STYLES[x < 0 || z < 0 || x >= W || z >= H ? 0 : areas[lv * WH + z * W + x]];
  /**
   * Height above its floor of the ceiling a fixture at (x, z) metres on storey `lv` hangs from: the lowest over the
   * indoor tiles round the point (lamps sit on tile corners). CEIL_H in an ordinary room, less in a hut, a cab or a
   * bus, 0 where a room there is open to the sky (nothing to hang from).
   */
  const ceilingAt = (x: number, z: number, lv: number): number => {
    let h = CEIL_H;
    for (const [ox, oz] of [
      [-0.3, -0.3],
      [0.3, -0.3],
      [-0.3, 0.3],
      [0.3, 0.3],
    ]) {
      const cx = Math.floor((x + ox) / T),
        cz = Math.floor((z + oz) / T);
      if (cx < 0 || cz < 0 || cx >= W || cz >= H) continue;
      const n = lv * WH + cz * W + cx;
      if (!closedS.wall[n] && isIndoor(closedS.look[n]) && def.floor[n] !== F.NONE)
        h = Math.min(h, ceilingUnder(caps[n]));
    }
    return h;
  };
  /** Food-court style atria: lamps under their glazing hang from it as pendants. */
  const atria = def.decos.filter((d) => d.kind === 'atrium');

  const location: Required<Pick<LookKit, 'ceil' | 'skylight' | 'water' | 'waterY'>> = {
    ceil: (tx, tz, lv) =>
      tx >= 0 && tz >= 0 && tx < W && tz < H && isIndoor(floorOf(tx, tz, lv))
        ? ceilingUnder(caps[lv * WH + tz * W + tx])
        : 0,
    skylight: (x, z, y) => {
      const a = atria.find(
        (a) =>
          Math.abs(a.y - y) < 0.5 &&
          x >= a.x &&
          x <= (a.x1 ?? a.x) &&
          z >= a.z &&
          z <= (a.z1 ?? a.z),
      );
      return a ? (a.h ?? 8) : 0;
    },
    water: (tx, tz) => tx < 0 || tz < 0 || tx >= W || tz >= H || def.floor[tz * W + tx] === F.WATER,
    waterY: waterLevelOf(def.id),
  };

  function mount(l: Vec2) {
    const ly = l.y ?? 0;
    const llv = storeyOfY(ly, S.levels);
    // The ceiling it hangs from: lower in a hut, a cab, a bus. None in a room open to the sky (a flatcar, a pen):
    // such a lamp stands on a post like one in the street. Indoor lamps directly beneath a double-height atrium/chasm
    // void hang from the upper atrium ceiling rather than spawning a streetlamp post indoors!
    const indoor = lampIndoor(ctx, l);
    const ch = indoor ? ceilingAt(l.x, l.z, llv) : 0,
      low = ch < CEIL_H - 0.01;
    const ltx = Math.floor(l.x / T),
      ltz = Math.floor(l.z / T);
    const underAtrium =
      ch === 0 &&
      indoor &&
      llv + 1 < S.levels &&
      ltx >= 0 &&
      ltz >= 0 &&
      ltx < W &&
      ltz < H &&
      atriums[(llv + 1) * WH + ltz * W + ltx] === 1;

    let topH = 0;
    if (underAtrium) {
      let topLv = llv + 1;
      while (topLv + 1 < S.levels && atriums[(topLv + 1) * WH + ltz * W + ltx] === 1) topLv++;
      topH = (topLv - llv + 1) * STOREY - 0.04;
    }

    // Never plant a 3.7 m streetlamp post stabbing into an overhanging bridge/deck slab or rock underpass ceiling directly above!
    const aboveNode =
      S.levels > llv + 1 && ltx >= 0 && ltz >= 0 && ltx < W && ltz < H
        ? (llv + 1) * WH + ltz * W + ltx
        : -1;
    const underDeck =
      aboveNode >= 0 && (def.floor[aboveNode] !== F.NONE || closedS.wall[aboveNode] === 1);

    const slab = underDeck ? STOREY - (def.floor[aboveNode] !== F.NONE ? SLAB_T : 0.02) : 0;
    const glazing = location.skylight(l.x, l.z, ly);
    return { lv: llv, tx: ltx, tz: ltz, ch, low, topH, slab, glazing };
  }
  function street(l: Vec2, llv: number) {
    const ly = l.y ?? 0,
      ltx = Math.floor(l.x / T),
      ltz = Math.floor(l.z / T);
    // Zone-aware Ch1 downtown lamps: truss-hung bridge pendant, wall-bracket narrow-alley sconce, rooftop bulkhead bollard,
    // rail yard flood, canal/plaza globe, or avenue gooseneck.
    // Strictly require flanking bridge truss bars on BOTH sides of the lamp with ZERO end-overshoot
    // so passing-bay or rooftop lamps NEVER emit sky-floating pendant rods (`a4_16`, `a2_37`, `39`, `43`)!
    let trussLo = false,
      trussHi = false;
    for (const d of def.decos) {
      if (d.kind !== 'truss' || Math.abs(d.y - ly) > 1.0) continue;
      const x1 = d.x1 ?? d.x,
        z1 = d.z1 ?? d.z;
      const spanX = Math.abs(x1 - d.x),
        spanZ = Math.abs(z1 - d.z);
      if (spanX >= spanZ) {
        const loX = Math.min(d.x, x1) + 0.35,
          hiX = Math.max(d.x, x1) - 0.35;
        if (l.x < loX || l.x > hiX) continue;
        const dz = l.z - (d.z + z1) * 0.5;
        if (dz >= 0.3 && dz <= 4.4) trussLo = true;
        if (dz <= -0.3 && dz >= -4.4) trussHi = true;
      } else {
        const loZ = Math.min(d.z, z1) + 0.35,
          hiZ = Math.max(d.z, z1) - 0.35;
        if (l.z < loZ || l.z > hiZ) continue;
        const dx = l.x - (d.x + x1) * 0.5;
        if (dx >= 0.3 && dx <= 4.4) trussLo = true;
        if (dx <= -0.3 && dx >= -4.4) trussHi = true;
      }
    }
    const inTruss = trussLo && trussHi;
    // Detect narrow alleys (wall within 1-2 tiles on one side AND opposite wall within <= 3 tiles) so alley lamps mount on walls!
    const wallAtTile = (tx: number, tz: number) =>
      tx >= 0 && tz >= 0 && tx < W && tz < H && closedS.wall[llv * WH + tz * W + tx] === 1;
    let alleyWall: [number, number, number] | null = null; // [dx, dz, wallDistM] pointing FROM wall INTO alley
    const lFloor = floorOf(ltx, ltz, llv);
    if (!inTruss && (lFloor === F.CONCRETE || lFloor === F.SIDEWALK || lFloor === F.ASPHALT)) {
      const checkAxis = (ax: number, az: number): [number, number, number] | null => {
        let neg = 0,
          pos = 0;
        for (let d = 1; d <= 4; d++) {
          if (!neg && wallAtTile(ltx - ax * d, ltz - az * d)) neg = d;
          if (!pos && wallAtTile(ltx + ax * d, ltz + az * d)) pos = d;
        }
        if (neg > 0 && pos > 0 && neg + pos - 1 <= 4) {
          const useNeg = neg <= pos;
          const dist = useNeg ? neg : pos;
          if (dist <= 2) {
            const faceWorld = useNeg
              ? ax
                ? (ltx - dist + 1) * T
                : (ltz - dist + 1) * T
              : ax
                ? (ltx + dist) * T
                : (ltz + dist) * T;
            const curWorld = ax ? l.x : l.z;
            const dM = Math.abs(curWorld - faceWorld);
            if (dM <= 2.4) return [useNeg ? ax : -ax, useNeg ? az : -az, dM];
          }
        }
        return null;
      };
      alleyWall = checkAxis(1, 0) ?? checkAxis(0, 1);
    }
    let nearWater = false,
      nearGrass = false,
      asphDx = 0,
      asphDz = 0,
      hasAsph = false;
    for (const [ox, oz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [2, 0],
      [-2, 0],
      [0, 2],
      [0, -2],
    ]) {
      const nf = floorOf(ltx + ox, ltz + oz, llv);
      if (nf === F.WATER) nearWater = true;
      if (nf === F.GRASS) nearGrass = true;
      if (nf === F.ASPHALT) {
        hasAsph = true;
        asphDx += ox;
        asphDz += oz;
      }
    }
    const stName = areaAt(ltx, ltz, llv).name;
    const nearRail = def.decos.some(
      (d) =>
        d.kind === 'rail' &&
        Math.abs(d.y - ly) < 1.2 &&
        Math.hypot(l.x - (d.x + (d.x1 ?? d.x)) / 2, l.z - (d.z + (d.z1 ?? d.z)) / 2) <
          Math.hypot((d.x1 ?? d.x) - d.x, (d.z1 ?? d.z) - d.z) * 0.6 + 6,
    );

    const kind = inTruss
      ? 'bridge'
      : alleyWall
        ? 'alley'
        : llv >= 1 && lFloor !== F.ASPHALT && stName !== 'depot_bay'
          ? 'bollard'
          : nearRail || stName === 'depot_bay' || stName === 'industrial'
            ? 'yard'
            : nearWater || nearGrass
              ? 'quay'
              : hasAsph
                ? 'arc'
                : 'courtyard';
    return { kind, alleyWall, asphDx, asphDz } as const;
  }
  function garland(d: Deco) {
    // The two carnival streets use the authored hanging elevation. Other
    // maps specify floor elevation and a separate suspension height.
    const elevated = def.id === 'ch6b' && d.h === undefined;
    const lv = storeyOfY(d.y - (elevated ? STOREY : 0), S.levels);
    const base = elevated ? lv * STOREY : d.y;
    const top = elevated ? d.y : base + (d.h ?? 4.4);
    function anchor(x: number, z: number) {
      for (const [dx, dz] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const tx = Math.floor((x + dx * 1.15) / T),
          tz = Math.floor((z + dz * 1.15) / T);
        if (tx < 0 || tz < 0 || tx >= W || tz >= H) continue;
        const n = lv * WH + tz * W + tx;
        if (!closedS.wall[n] || closedS.top[n] < top - 0.16) continue;
        const distance = Math.max(0, (tx * T - x) * dx + (tz * T - z) * dz - (dx + dz < 0 ? T : 0));
        return { kind: 'wall', x, z, dx, dz, distance, cap: closedS.top[n] } as const;
      }
      const tx = Math.floor(x / T),
        tz = Math.floor(z / T);
      const ceiling = location.ceil(tx, tz, lv);
      if (ceiling > 0)
        return { kind: 'ceiling', x, z, y: base + Math.min(ceiling, CEIL_H - 0.04) } as const;
      return {
        kind: 'post',
        x,
        z,
        y: floorOf(tx, tz, lv) === F.WATER ? location.waterY : base,
      } as const;
    }
    let x1 = d.x1 ?? d.x;
    // Keep the Midway pole inside the kerb, clear of the awning.
    if (elevated && x1 === 192) x1 -= 0.235;
    return { base, top, from: anchor(d.x, d.z), to: anchor(x1, d.z1 ?? d.z) };
  }
  return { closedS, areas, caps, areaAt, ceilingAt, location, mount, street, garland };
}
export type FixturePlan = ReturnType<typeof fixtures>;
