// Piggyback rework: the victim's movement keys ('p' mv) slow or speed its steering; it steers toward goo or fire nearby.
import { scenario, type T } from './kit';
import { PIGGY, ZHIT, ZSTATE, ZT, ZTYPES } from '../../shared/constants';
import { castShot } from '../../client/src/shots';
import type { Zombie } from '../../server/types';

/** The tester ridden in the arena, a teammate 4 m south so it steers them north (-z). */
function ridden(t: T): Zombie {
  t.cmd('god on all');
  t.cmd('tp arena');
  t.cmd('bot add Mate stand');
  t.cmd(`tp ${t.me.x},${t.me.z + 4} Mate`);
  const [z] = t.spawn('piggyback ahead ahead=3 target=me');
  t.room.grab(z, t.me);
  t.ticks(1);
  return z;
}
/** The way the tester's keys push while held (one 'p' message, as the client sends every 0.05 s). */
function keys(t: T, mx: number, mz: number): void {
  const p = t.me;
  t.room.onMessage(p, {
    t: 'p',
    x: p.x,
    y: p.y,
    z: p.z,
    ry: p.ry,
    rx: 0,
    w: p.w,
    a: 0,
    mv: [mx, mz],
  });
}
/**
 * Ground speed of the tester over `secs`. With `mv`, the tester's client keeps sending those keys at its 20 Hz
 * position rate (its own eased position, as main.ts sendPos does while held); without, it sends nothing.
 */
function speed(t: T, secs: number, mv?: [number, number]): number {
  const p = t.me,
    x = p.x,
    z = p.z;
  let acc = 0.05,
    cx = p.x,
    cz = p.z; // the keys go out at once, then every 0.05 s
  for (let i = 0; i < Math.round(secs * 30); i++) {
    cx += (p.x - cx) * 0.4;
    cz += (p.z - cz) * 0.4;
    if (mv && acc >= 0.05) {
      acc -= 0.05;
      t.room.onMessage(p, { t: 'p', x: cx, y: p.y, z: cz, ry: p.ry, rx: 0, w: p.w, a: 0, mv });
    }
    t.ticks(1);
    acc += 1 / 30;
  }
  return Math.hypot(p.x - x, p.z - z) / secs;
}

export default [
  scenario({
    name: 'piggyback-resist',
    about: `Pushing against the rider: ${PIGGY.against} m/s; with it: ${PIGGY.along} m/s; hands off: ${PIGGY.steer} m/s`,
    run(t) {
      const z = ridden(t);
      const free = speed(t, 0.5);
      const against = speed(t, 0.5, [0, 1]); // south, against the steer north
      const along = speed(t, 0.5, [0, -1]);
      t.log(
        `hands off ${free.toFixed(2)}, against ${against.toFixed(2)}, along ${along.toFixed(2)} m/s`,
      );
      t.eq(t.me.pinned, z.id, 'still ridden');
      t.expect(Math.abs(free - PIGGY.steer) < 0.1, 'hands off');
      t.expect(Math.abs(against - PIGGY.against) < 0.1, 'against');
      t.expect(Math.abs(along - PIGGY.along) < 0.1, 'along');
    },
  }),
  scenario({
    name: 'piggyback-client-hands-off',
    about: `A real leap and the real client's messages (20 Hz 'p', its eased position, mv [-0, 0] with no keys): ${PIGGY.steer} m/s`,
    run(t) {
      t.cmd('god on all');
      t.cmd('tp arena');
      t.cmd('bot add Mate stand');
      t.cmd(`tp ${t.me.x},${t.me.z + 4} Mate`);
      const [z] = t.spawn('piggyback ahead ahead=9 frozen target=me');
      z.leapCd = 0;
      t.cmd(`freeze off ${z.id}`);
      t.until(() => t.me.pinned === z.id, 3, 'the Piggyback leaps on');
      const free = speed(t, 1, [-0, 0]);
      t.log(`hands off ${free.toFixed(2)} m/s`);
      t.expect(Math.abs(free - PIGGY.steer) < 0.1, 'hands off at the steer speed');
    },
  }),
  scenario({
    name: 'piggyback-stale-keys',
    about:
      'Keys heard once and then nothing (a backgrounded tab stops sending) count as hands off after MV_STALE (0.3 s)',
    run(t) {
      const z = ridden(t);
      keys(t, 0, 1); // against, then silence
      t.run(0.4);
      const after = speed(t, 0.5);
      t.log(`after the keys went stale ${after.toFixed(2)} m/s`);
      t.eq(t.me.pinned, z.id, 'still ridden');
      t.expect(Math.abs(after - PIGGY.steer) < 0.1, 'stale keys are hands off, not held against');
    },
  }),
  scenario({
    name: 'piggyback-steer-goo',
    about:
      'With goo 4 m to the east (inside PIGGY.lureR), the rider steers its victim into it rather than straight north',
    run(t) {
      t.cmd('tp arena');
      const x0 = t.me.x,
        z0 = t.me.z;
      t.cmd(`hazard goo ${x0 + 5},${z0} r=1.5`);
      ridden(t);
      t.run(1.2);
      const dx = t.me.x - x0,
        dz = t.me.z - z0;
      t.log(`moved (${dx.toFixed(2)}, ${dz.toFixed(2)})`);
      t.expect(dx > 2 && dx > -dz, 'mostly east, toward the goo');
    },
  }),
  scenario({
    name: 'piggyback-ride-hitbox',
    about:
      'Riding Piggyback hit spheres lift by PIGGY.rideLift so aiming at its head on a teammate hits',
    run(t) {
      const z = ridden(t);
      const scale = ZTYPES[ZT.PIGGYBACK].scale;
      const headY = z.y + PIGGY.rideLift + ZHIT.headY * scale;
      const ox = z.x,
        oy = t.me.y + 1.22,
        oz = z.z + 6;
      const aimAt = (ty: number) => {
        const dy = ty - oy,
          dz = z.z - oz,
          len = Math.hypot(dy, dz);
        return castShot(
          t.room.L,
          t.room.doors,
          [z],
          { x: ox, y: oy, z: oz },
          { x: 0, y: dy / len, z: dz / len },
          40,
          1,
        );
      };
      const hitHead = aimAt(headY);
      t.expect(
        hitHead.hits.length === 1 && hitHead.hits[0].head,
        'aiming at lifted head registers headshot',
      );
      const missLow = aimAt(z.y + 0.15);
      t.eq(missLow.hits.length, 0, 'aiming near ground misses lifted Piggyback');
    },
  }),
  scenario({
    name: 'piggyback-shoot-off',
    about: `Teammate dealing >= PIGGY.breakDmg (${PIGGY.breakDmg}) knocks a riding Piggyback loose without killing it; lethal damage also unpins`,
    run(t) {
      const z = ridden(t);
      const mate = t.player('Mate');
      t.cmd('give rifle Mate');
      t.run(0.3);
      // One rifle body hit (36 < breakDmg 65): still riding.
      t.fire(mate, z, { w: 'rifle' });
      t.ticks(1);
      t.eq(t.me.pinned, z.id, 'still riding below breakDmg');
      t.eq(z.st, ZSTATE.PIN, 'still in PIN below breakDmg');
      // Second rifle body hit (72 >= 65, still alive < 130 hp): knocked loose and staggered.
      t.ticks(4);
      t.fire(mate, z, { w: 'rifle' });
      t.ticks(1);
      t.eq(t.me.pinned, 0, 'tester freed at breakDmg');
      t.eq(z.st, ZSTATE.STAGGER, 'Piggyback staggered off');
      t.expect(z.hp > 0, 'Piggyback survived non-lethal break');
      t.expect(
        t.events('unpin').some((e) => e[1] === t.me.id),
        'unpin event emitted',
      );
      // Re-grab and kill lethally (two headshots = 108 >= remaining 58 hp): also unpins cleanly.
      t.room.grab(z, t.me);
      t.run(0.3);
      t.fire(mate, z, { w: 'rifle', head: true });
      t.ticks(4);
      t.fire(mate, z, { w: 'rifle', head: true });
      t.ticks(1);
      t.eq(t.me.pinned, 0, 'tester freed on lethal kill');
      t.eq(t.zombies('piggyback').length, 0, 'Piggyback killed');
    },
  }),
];
