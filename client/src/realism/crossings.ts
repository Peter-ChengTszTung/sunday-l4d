import { crossingTravel } from '../door-plan';
import { runway } from '../blueprints/berths';
// Interactive barricades use the same drawn materials as parked traffic,
// while the gameplay mask, travel, ease and timing remain door-driven.
import * as pc from 'playcanvas';
import type { Ctx } from '../worldkit';
import { Construction } from '../blueprints/surfaces';
import { boxWagon } from '../blueprints/wagons';
import { railBase } from '../blueprints/bogie';
import { steelBox } from '../blueprints/shipping';
import { tractor, capsized } from '../blueprints/recovery';
import { procession } from '../blueprints/festival';
import { display } from './stock';
import { ease } from './forge';
import { routes, type Crossing, type Route } from '../crossing-plan';
import type { AxleSink } from './axles';
const { PI, sin, hypot } = Math;
const colors: Record<Crossing, number> = {
  wagon: 0x476575,
  hoist: 0x455f74,
  float: 0xc97a64,
  tanker: 0x96382b,
  flatbed: 0x456156,
};

type Stage = Pick<Ctx, 'def' | 'isWall' | 'mesh' | 'root' | 'add'>;
function obstruction(ctx: Stage, r: Route) {
  const { x, z, len, base, yaw, id, dx, dz } = r;
  const frame = ctx.add(new pc.Entity('barricade-' + r.d.id));
  const paint = colors[id];
  const wheels: { wheel: ReturnType<typeof display>; radius: number }[] = [];
  const axle: AxleSink = (geo, height, z, radius) => {
    const wheel = display(ctx, frame, geo, paint, 'axle');
    wheel.node.setLocalPosition(0, height, z);
    wheels.push({ wheel, radius });
  };
  const f = new Construction(true, {});
  switch (id) {
    case 'wagon':
      boxWagon(f, len, false, axle);
      break;
    case 'hoist': {
      const box = new Construction(true, {});
      steelBox(box, len, Math.min(3.31, r.width - 0.128));
      f.put(box.g, [0, 0, 0], -PI * 0.5);
      break;
    }
    case 'tanker':
      tractor(f, len, axle);
      break;
    case 'flatbed':
      capsized(f, len);
      break;
    case 'float':
      procession(f, len, axle);
      break;
  }
  const hoist =
    id === 'hoist'
      ? (() => {
          const { fixed, crab, rope } = runway(len, f);
          const beams = display(ctx, ctx.root, fixed, paint, 'runway');
          beams.node.setPosition(x, base, z);
          beams.node.setEulerAngles(0, (yaw * 180) / PI, 0);
          beams.sync();
          const trolley = display(ctx, frame, crab, paint, 'carriage');
          const falls = display(ctx, frame, rope, paint, 'falls');
          return {
            fit(h: number) {
              trolley.node.setLocalPosition(0, -h, 0);
              falls.node.setLocalPosition(0, 2.711, 0);
              falls.node.setLocalScale(1, 3.09 - h - 2.711, 1);
              trolley.sync();
              falls.sync();
            },
            dispose() {
              beams.dispose();
              trolley.dispose();
              falls.dispose();
            },
          };
        })()
      : undefined;
  const body = display(ctx, frame, f.g, paint, id);
  const deg = 180 / PI;
  // Meadow's tractor backs across the fallen barriers. Its coupling
  // must face the disconnected trailer, with the cab facing away.
  const reverse = id === 'tanker';
  const bearing = yaw * deg + (reverse ? 180 : 0);
  const place = (p: number) => {
    const k = ease(p),
      distance = hypot(dx, dz) * k * (reverse ? -1 : 1);
    const arc = p === 0 || p === 1 ? 0 : sin(PI * p);
    const lift =
      id === 'wagon'
        ? railBase
        : (id === 'hoist' ? 0.214 * ease(p / 0.236) * ease((1 - p) / 0.236) : 0) +
          0.046 * ease((k - 0.087) * 1.9);
    frame.setPosition(x + dx * k, base + lift, z + dz * k);
    frame.setEulerAngles(0, bearing, 0);
    if (hoist) {
      // Keep the trolley against the underside of the bridge. Camber
      // the hanging load just enough for its weight to transfer.
      hoist.fit(lift);
      body.node.setLocalEulerAngles(
        0.094 * arc * sin(p * 11),
        0.162 * arc * sin(p * 9),
        0.087 * arc * sin(p * 8),
      );
    } else if (id === 'tanker' || id === 'float') {
      // Keep contact patches planted while the suspension settles.
      body.node.setLocalPosition(0, 0.009 * arc * sin(p * 40), 0);
      body.node.setLocalEulerAngles(0.24 * arc * sin(p * 17), 0, 0.17 * arc * sin(p * 14));
    }
    body.sync();
    for (const { wheel, radius } of wheels) {
      wheel.node.setLocalEulerAngles((distance / radius) * deg, 0, 0);
      wheel.sync();
    }
  };
  place(0);
  let p = 0,
    goal = 0;
  return {
    d: r.d,
    frame,
    set(mask: number, instant = false) {
      goal = mask & (1 << r.d.id) ? 1 : 0;
      if (instant && p !== goal) place((p = goal));
    },
    update(dt: number) {
      if (p === goal) return;
      p = crossingTravel(p, goal, dt);
      place(p);
    },
    dispose() {
      hoist?.dispose();
      body.dispose();
      for (const { wheel } of wheels) wheel.dispose();
    },
  };
}
export function crossings(ctx: Stage) {
  return routes(ctx).map((r) => obstruction(ctx, r));
}
