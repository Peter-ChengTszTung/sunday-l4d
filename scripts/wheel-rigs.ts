// Measure the *drawn* cabin lines as well as the pure motor clock. At the
// top of a turn, advancing by a rounded wire sample can jump half a metre.
import { Tri, Ray, Vec3, type RenderComponent, type Entity } from 'playcanvas';
import type { RideDef, Prop } from '../shared/level';
import { PLAYER, STOREY, TILE } from '../shared/constants';
import type { SetPieces } from '../client/src/step-cues';
import assert from 'node:assert/strict';
import { CHAPTERS, getLevel } from '../shared/chapters';
import { TESTROOM_CH } from '../shared/testroom';
import { ridePose, RIDE_ST, RIDE } from '../shared/quests';

await import('./headless');
for (const { index, id } of [...CHAPTERS, { index: TESTROOM_CH, id: 'testroom' }]) {
  const L = getLevel(index),
    step = L.def.steps.findIndex((s) => s.kind === 'ride');
  if (step < 0) continue;
  const ride = L.def.steps[step].ride!;
  for (const classic of [true, false]) {
    const mode = classic ? 'Classic' : 'Realism';
    const { app } = classic
      ? await import('../client/src/classic/gfx')
      : await import('../client/src/gfx');
    let audible = false;
    const sound = {
      at: () => sound,
      ferris: (on: boolean) => {
        audible = on;
      },
    } as never;
    const pieces = classic
      ? (await import('../client/src/classic/setpieces')).buildSetPieces(
          L,
          sound,
          {} as never,
          {} as never,
        )
      : (await import('../client/src/setpieces')).buildSetPieces(
          L,
          sound,
          {} as never,
          {} as never,
        );
    const wheel = app.root.findByName('ferris-spin')!;
    const cars = wheel.children.filter((e) => e.name.startsWith('gondola-'));
    assert.equal(cars.length, 12, mode + ' baskets');
    for (const rider of [false, true]) {
      let max = 0;
      pieces.update(0, 0, step - 1, true, [1, 0.8]);
      assert(!audible);
      assert.equal(wheel.parent!.enabled, index !== TESTROOM_CH);
      const hz = 60,
        dt = 1 / hz;
      for (let frame = 1; frame < hz * RIDE.duration; frame++) {
        const t = frame * dt,
          progress = t / RIDE.duration;
        const packet = Math.floor(t * 15) / 15 / RIDE.duration;
        const seated = ridePose(ride, packet);
        pieces.update(
          t,
          dt,
          step,
          true,
          [RIDE_ST.RUNNING, Math.round(packet * 100) / 100],
          Math.ceil(RIDE.duration - t),
          rider ? seated : undefined,
        );
        assert(audible && wheel.parent!.enabled);
        if (index === TESTROOM_CH && frame === 1) {
          const bearing = app.root.findByName('test-bearing') as Entity;
          const draw = bearing.render!.meshInstances[0];
          const vertices: number[] = [];
          draw.mesh!.getPositions(vertices);
          const transform = bearing.getWorldTransform();
          let feet = 0;
          for (let k = 0; k < vertices.length; k += 3) {
            const p = transform.transformPoint(
              new Vec3(vertices[k], vertices[k + 1], vertices[k + 2]),
            );
            if (p.y >= 3) continue;
            feet++;
            assert(
              L.solidAt(Math.floor(p.x / TILE), Math.floor(p.z / TILE), 0, 0),
              'support in the aisle ' + p,
            );
          }
          assert(feet > 10, mode + ' floating support');
        }
        const ref = rider ? seated : ridePose(ride, progress);
        const p = cars[0].getPosition();
        max = Math.max(max, Math.hypot(ref.x - p.x, ref.y - p.y, ref.z - p.z));
        if (frame % 13 === 0)
          for (const c of cars) {
            const v = c.getPosition();
            assert(
              Math.abs(Math.hypot(v.x - ride.cx, v.y - ride.hubY, v.z - ride.cz) - ride.r) < 0.0001,
            );
            assert(c.up.y > 0.99999, mode + ' tilted gondola');
          }
      }
      console.log(
        id,
        mode,
        rider ? 'seated' : 'on foot',
        'maximum error',
        +(max * 100).toFixed(3),
        'cm',
      );
      assert(max < (rider ? 0.01 : 0.07), mode + ' gondola drift');
      pieces.update(RIDE.duration, dt, step, false, [RIDE_ST.DONE, 1]);
      assert(!audible);
      assert(Math.abs(cars[0].getPosition().y - (ride.hubY - ride.r)) < 0.0001);
    }
    sight(
      app.root.findByName('ferris-frame') as Entity,
      ride,
      pieces,
      step,
      L.def.props.find((p) => p.look === 'tanker13'),
    );
    pieces.dispose();
    assert(!app.root.findByName('ferris-spin'));
  }
}

// Cast against the *visible moving art*, which is deliberately absent
// from game collision. A clear Level ray alone cannot detect a canopy
// below the player's eyes or a rim blocking Tanker 13 at the cue.
function sight(frame: Entity, r: RideDef, pieces: SetPieces, step: number, tank?: Prop) {
  const tri = new Tri(),
    pixel = new Vec3();
  for (const phase of [RIDE.cueRange[0], 0.5]) {
    const seat = ridePose(r, phase);
    pieces.update(RIDE.duration * phase, 0, step, true, [RIDE_ST.RUNNING, phase], undefined, seat);
    const eye = new Vec3(seat.x, seat.y + PLAYER.eye, seat.z);
    const rays: { ray: Ray; range: number; desc: string }[] = [];
    for (let j = 0; j < 4; j++) {
      const a = r.yaw + (j * Math.PI) / 2;
      for (const drop of [-0.27, 0, 0.52])
        rays.push({
          ray: new Ray(eye, new Vec3(-Math.sin(a), -drop, -Math.cos(a)).normalize()),
          range: 1.12,
          desc: 'cab ' + j + ' drop ' + drop,
        });
    }
    if (tank) {
      const target = new Vec3(
        (tank.x + tank.w * 0.5) * TILE,
        (tank.lv ?? 0) * STOREY + 1.6,
        (tank.z + tank.d * 0.5) * TILE,
      );
      const delta = target.sub(eye),
        range = delta.length();
      rays.push({ ray: new Ray(eye, delta.normalize()), range, desc: 'Tanker 13' });
    }
    const cabin = frame.findByName('gondola-0')!;
    let checked = 0,
      cabinDraws = 0;
    for (const render of frame.findComponents('render') as RenderComponent[]) {
      if (!render.enabled || !render.entity.enabled) continue;
      for (const mi of render.meshInstances) {
        const inside = render.entity === cabin || render.entity.isDescendantOf(cabin);
        if (inside) cabinDraws++;
        const tests = rays.filter(
          (p) => (inside || p.desc === 'Tanker 13') && mi.aabb.intersectsRay(p.ray),
        );
        if (!tests.length) continue;
        const coords: number[] = [],
          idx: number[] = [];
        assert(mi.mesh);
        mi.mesh.getPositions(coords);
        mi.mesh.getIndices(idx);
        const m = mi.node.getWorldTransform(),
          v = [];
        for (let k = 0; k < coords.length; k += 3)
          v.push(m.transformPoint(new Vec3(coords[k], coords[k + 1], coords[k + 2])));
        for (let j = 0; j < idx.length; j += 3) {
          checked++;
          tri.set(v[idx[j]], v[idx[j + 1]], v[idx[j + 2]]);
          for (const { ray, range, desc } of tests)
            if (tri.intersectsRay(ray, pixel))
              assert(
                pixel.distance(eye) >= range,
                desc +
                  ' blocked by ' +
                  mi.node.name +
                  ' at ' +
                  phase +
                  ' after ' +
                  pixel.distance(eye).toFixed(2) +
                  ' m',
              );
        }
      }
    }
    assert(checked > 100 && cabinDraws > 0);
  }
}
