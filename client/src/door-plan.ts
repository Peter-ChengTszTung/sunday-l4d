// Common door survey and motion clocks. The authoritative bit mask is
// consumed as-is. Meshes and the path taken by a folding panel are local.
import * as pc from 'playcanvas';
import { TILE as T, STOREY, CEIL_H } from '../../shared/constants';
import type { Door } from '../../shared/level';
import type { Ctx, Storeys } from './worldkit';

export type Closure = 'shutter' | 'lift' | 'barricade' | 'fence';
type Grid = Pick<Ctx, 'W' | 'H' | 'S'>;
export function doorRole(d: Door) {
  if (d.look) return 'crossing';
  switch (d.kind) {
    case 'side':
      return 'burst';
    case 'boss':
      return 'boss';
    case 'bridge':
    case 'boom':
      return 'hinge';
    case 'lift':
    case 'shutter':
    case 'fence':
    case 'barricade':
      return 'panel';
    default:
      d.kind satisfies never;
      throw Error('Unknown door ' + d.kind);
  }
}
export function opening({ W, H, S }: Grid, closedS: Storeys, d: Door) {
  const WH = W * H;
  // With storeys the door stops 3 cm under the floor above (at the hung ceiling): its top on that floor flickered.
  const dh = S.levels > 1 ? 0.03 : 0;
  const lv = d.lv ?? 0,
    base = lv * STOREY;
  // Its height: a storey, or in a wall lower than that (a bus, a hut, a locomotive cab, a fence) the wall's own, so it
  // does not stand up over the roof. Read off the walls at the two ends of the doorway.
  let dhh = CEIL_H - dh;
  {
    const alongX = d.x1 - d.x0 >= d.z1 - d.z0;
    const jamb = (cx: number, cz: number): void => {
      if (cx < 0 || cz < 0 || cx >= W || cz >= H) return;
      const n = lv * WH + cz * W + cx,
        top = closedS.top[n] - base;
      if (closedS.wall[n] === 1 && top < CEIL_H - 0.01)
        dhh = Math.min(dhh, Math.max(2, top - 0.02));
    };
    if (alongX)
      for (let cz = d.z0; cz <= d.z1; cz++) {
        jamb(d.x0 - 1, cz);
        jamb(d.x1 + 1, cz);
      }
    else
      for (let cx = d.x0; cx <= d.x1; cx++) {
        jamb(cx, d.z0 - 1);
        jamb(cx, d.z1 + 1);
      }
  }
  const short = dhh < CEIL_H - dh - 0.001;
  // A flat map's door slides away whole: a shutter up into the wall above, the others down into the
  // ground. With storeys that would poke into the room above or below, so there it rolls up (or
  // folds down) in place: `fold` squashes it against the ceiling (1) or the floor (-1).
  let fold = 0;
  if (S.levels > 1) {
    const up = d.kind === 'shutter',
      k = up ? lv + 1 : lv - 1;
    let clear = k >= 0 && k < S.levels;
    for (let cz = d.z0; cz <= d.z1 && clear; cz++) {
      for (let cx = d.x0; cx <= d.x1 && clear; cx++) {
        if (!S.wall[k * WH + cz * W + cx]) {
          clear = false;
          break;
        }
        // For upward shutters on multi-storey maps, require ALL 4 neighbors above to also be solid wall mass
        // so the rising shutter NEVER bleeds onto an upper room face (e.g. Signal Box 2F) or exterior facade!
        if (up) {
          for (const [ox, oz] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ]) {
            const nx = cx + ox,
              nz = cz + oz;
            if (nx < 0 || nz < 0 || nx >= W || nz >= H || !S.wall[k * WH + nz * W + nx]) {
              clear = false;
              break;
            }
          }
        }
      }
    }
    if (!clear && !(k < 0)) fold = up ? 1 : -1;
  }
  // A shutter in a low wall has nothing above it to slide into: it rolls up under its own top, on any map.
  if (short && d.kind === 'shutter') fold = 1;

  const w = (d.x1 - d.x0 + 1) * T,
    dd = (d.z1 - d.z0 + 1) * T;
  return {
    d,
    w,
    dd,
    base,
    h: dhh,
    fold,
    x: ((d.x0 + d.x1 + 1) / 2) * T,
    z: ((d.z0 + d.z1 + 1) / 2) * T,
  };
}

interface Skin {
  bridge(pivot: pc.Entity, width: number, length: number, rail: boolean): void;
  stand(root: pc.Entity, x: number, base: number, z: number, height: number, alongX: boolean): void;
  arm(pivot: pc.Entity, length: number): void;
  panel(plan: ReturnType<typeof opening>, kind: Closure): (y: number, travel: number) => void;
}

export function bossGateTravel(p: number, goal: number, dt: number) {
  return goal > p ? Math.min(1, p + dt * 1.4) : Math.max(0, p - dt * 3);
}
export function crossingTravel(p: number, goal: number, dt: number) {
  return goal > p ? Math.min(1, p + dt / 3.2) : Math.max(0, p - dt / 1.2);
}

export function doorMotion(ctx: Grid & Pick<Ctx, 'def' | 'add'>, closedS: Storeys, skin: Skin) {
  const { def, add } = ctx;
  /**
   * Hinged doors swing instead of sliding. Each hinge is a pivot whose local +z is the moving part's
   * length; `closed` and `open` are its two rotations, blended by the view's progress.
   */
  interface Hinge {
    pivot: pc.Entity;
    closed: pc.Quat;
    open: pc.Quat;
  }
  const yawed = (yaw: number, pitch: number): pc.Quat =>
    new pc.Quat().mul2(
      new pc.Quat().setFromEulerAngles(0, yaw, 0),
      new pc.Quat().setFromEulerAngles(pitch, 0, 0),
    );
  const hingesFor = (d: (typeof def.doors)[number], root: pc.Entity, base: number): Hinge[] => {
    const alongX = d.x1 - d.x0 >= d.z1 - d.z0;
    const w = (d.x1 - d.x0 + 1) * T,
      dd = (d.z1 - d.z0 + 1) * T;
    if (d.kind === 'bridge') {
      // A bascule leaf hinged on the gap's near edge: raised it stands upright, lowered it lies on the deck
      // across the gap (a hair proud of it, so the two never share a plane).
      const len = alongX ? dd : w,
        wid = alongX ? w : dd;
      const pivot = new pc.Entity('leaf');
      root.addChild(pivot);
      pivot.setPosition(d.x0 * T + (alongX ? w / 2 : 0), base, d.z0 * T + (alongX ? 0 : dd / 2));
      const cx = (d.x0 + d.x1 + 1) * T * 0.5,
        cz = (d.z0 + d.z1 + 1) * T * 0.5;
      const rail = def.decos.some(
        (a) =>
          a.kind === 'rail' &&
          a.z1 !== undefined &&
          a.x1 !== undefined &&
          Math.abs(a.y - base) < 0.01 &&
          Math.min(a.x, a.x1) <= cx &&
          Math.max(a.x, a.x1) >= cx &&
          Math.min(a.z, a.z1) <= cz &&
          Math.max(a.z, a.z1) >= cz,
      );
      skin.bridge(pivot, wid, len, rail);
      const yaw = alongX ? 0 : 90;
      return [{ pivot, closed: yawed(yaw, -90), open: yawed(yaw, 0) }];
    }
    // Boom gate: a post at each end of the opening, an arm from each meeting in the middle; they swing up.
    const L = alongX ? w : dd,
      out: Hinge[] = [],
      armY = 1.05;
    for (const end of [0, 1]) {
      const sgn = end ? -1 : 1,
        off = 0.3;
      const px = alongX ? d.x0 * T + (end ? w - off : off) : d.x0 * T + w / 2;
      const pz = alongX ? d.z0 * T + dd / 2 : d.z0 * T + (end ? dd - off : off);
      skin.stand(root, px, base, pz, armY, alongX);
      const pivot = new pc.Entity('arm');
      root.addChild(pivot);
      pivot.setPosition(px, base + armY, pz);
      const len = L / 2 - off - 0.05;
      skin.arm(pivot, len);
      const yaw = alongX ? (sgn > 0 ? 90 : -90) : sgn > 0 ? 0 : 180;
      out.push({ pivot, closed: yawed(yaw, 0), open: yawed(yaw, -82) });
    }
    return out;
  };

  const q = new pc.Quat();
  const views: {
    d: Door;
    base: number;
    extent: number;
    secs: number;
    position: number;
    goal: number;
    pose: (p: number) => void;
  }[] = [];
  for (const d of def.doors) {
    const role = doorRole(d);
    if (role === 'hinge') {
      const hinges = hingesFor(d, add(new pc.Entity(d.kind)), (d.lv ?? 0) * STOREY);
      for (const h of hinges) h.pivot.setLocalRotation(h.closed);
      views.push({
        d,
        base: 0,
        extent: 1,
        position: 0,
        goal: 0,
        secs: d.kind === 'bridge' ? 7 : 1.8,
        pose(p) {
          const k = p * p * (3 - 2 * p);
          for (const h of hinges) h.pivot.setLocalRotation(q.slerp(h.closed, h.open, k));
        },
      });
    } else if (role === 'panel') {
      const position = CEIL_H / 2;
      const extent = d.kind === 'shutter' ? CEIL_H - 0.3 : -CEIL_H - 0.1;
      const panel = skin.panel(opening(ctx, closedS, d), d.kind as Closure);
      panel(position, 0);
      views.push({
        d,
        base: position,
        extent,
        position,
        goal: position,
        secs: 0,
        pose(y) {
          panel(y, Math.min(1, Math.abs((y - position) / extent)));
        },
      });
    }
  }
  return {
    set(mask: number, instant = false) {
      for (const v of views) {
        v.goal = v.base + (mask & (1 << v.d.id) ? v.extent : 0);
        if (instant) v.pose((v.position = v.goal));
      }
    },
    update(dt: number) {
      for (const v of views) {
        const { goal, position, secs } = v;
        if (secs) {
          if (position === goal) continue;
          v.position =
            goal > position
              ? Math.min(goal, position + dt / secs)
              : Math.max(goal, position - dt / secs);
        } else {
          if (Math.abs(goal - position) <= 0.001) continue;
          v.position += (goal - position) * Math.min(1, dt * 1.8);
        }
        v.pose(v.position);
      }
    },
  };
}
