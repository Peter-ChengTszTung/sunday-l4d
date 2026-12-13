import { SLEEP_ACT, ZSTATE, ZTYPES } from '../../shared/constants';
import { WANDERERS } from '../../server/tuning';
import { Room } from '../../server/room';
import { ZombieTable, type ServerMsg, type ZombieSnap } from '../../shared/protocol';
import { DT, scenario } from './kit';

export default [
  scenario({
    name: 'common-sleeper-avenue',
    about:
      'From the laundromat doorway, several unaware commons visibly travel down the street within six seconds.',
    seed: 14,
    run(t) {
      const room = new Room('WALK', 0, false);
      room.destroy(); // advance the campaign on the scenario clock
      const table = new ZombieTable();
      let zeds: ZombieSnap[] = [];
      const player = room.addPlayer(
        {
          readyState: 1,
          send(raw: string) {
            const m = JSON.parse(raw) as ServerMsg;
            if (m.t === 's') zeds = table.apply(m.z);
          },
        } as never,
        'Tester',
      )!;
      const walkTo = (x: number, z: number) =>
        room.onMessage(player, { t: 'p', x, y: 0, z, ry: Math.PI, rx: 0, w: player.w, a: 0 });
      const tick = (n: number) => {
        for (let i = 0; i < n; i++) room.tick(DT);
      };
      walkTo(player.x, player.z);
      tick(60);
      walkTo(23, 19); // inside the laundromat, by the CB radio
      room.onMessage(player, { t: 'u', id: room.L.def.steps[0].target! });
      tick(15);
      walkTo(37, 19); // out of the shutter onto Marshmallow Avenue's west sidewalk
      tick(15);
      t.expect(room.doors & (1 << room.L.def.steps[0].opens[0]), 'the radio opened the shutter');

      const visible = zeds.filter(
        ([, , x, z, , st, y]) =>
          st === ZSTATE.IDLE &&
          z > player.z &&
          Math.hypot(x - player.x, z - player.z) < 65 &&
          room.sight(player.x, player.gy, player.z, x, y, z),
      );
      t.expect(visible.length >= 3, 'sleepers in sight on Marshmallow Avenue');
      const starts = new Map(visible.map((s) => [s[0], s]));
      const travelled = new Set<number>();
      for (let i = 0; i < 6 / DT; i++) {
        tick(1);
        for (const [id, , x, z, , st, y] of zeds) {
          const start = starts.get(id);
          if (
            start &&
            st === ZSTATE.IDLE &&
            Math.hypot(x - start[2], z - start[3]) > 3 &&
            room.sight(player.x, player.gy, player.z, x, y, z)
          )
            travelled.add(id);
        }
      }
      // At least two: how many of the sleepers in view happen to be mid-rest for the whole six seconds is a matter of
      // the seed, so a share of them made the check flip with unrelated map edits.
      t.expect(
        travelled.size >= 2,
        `walked at least 3 m in sight in six seconds: ${travelled.size}/${visible.length}`,
      );
    },
  }),
  scenario({
    name: 'common-sleeper-roaming',
    about:
      'Unaware commons shuffle near home on their own floor and show different idle actions to clients.',
    run(t) {
      const sleepers = [...t.spawn('walker arena 3 asleep'), ...t.spawn('tinpot stairs asleep')];
      const homes = sleepers.map(({ x, y, z }) => ({ x, y, z }));
      const seen = new Set<number>();
      const moved = new Set<number>();
      let different = false;
      for (let i = 0; i < 75 / DT; i++) {
        t.ticks();
        for (const [j, z] of sleepers.entries()) {
          const home = homes[j],
            d = Math.hypot(z.x - home.x, z.z - home.z);
          t.expect(z.dormant && z.st === ZSTATE.IDLE, 'still asleep');
          t.eq(z.y, home.y, 'stays on its floor');
          t.expect(
            !t.room.L.boxBlocked(z.x, z.y, z.z, ZTYPES[z.type].radius, t.room.doors),
            'clear of walls',
          );
          t.expect(d <= WANDERERS.roamRadius, 'stays near home');
          for (let k = 0; k < j; k++) {
            const other = sleepers[k];
            if (other.y !== z.y) continue;
            t.expect(
              Math.hypot(other.x - z.x, other.z - z.z) >=
                ZTYPES[other.type].radius + ZTYPES[z.type].radius - 0.03,
              'sleepers leave space for each other',
            );
          }
          if (d > 0.8) moved.add(z.id);
          if (z.sent) seen.add(z.sent[7] ?? SLEEP_ACT.SWAY);
        }
        if (sleepers[0].sent?.[7] !== sleepers[1].sent?.[7]) different = true;
      }
      t.eq(moved.size, sleepers.length, 'each sleeper moved');
      for (const act of Object.values(SLEEP_ACT))
        t.expect(seen.has(act), `snapshot carried act ${act}`);
      t.expect(different, 'neighbors pick activities independently');
    },
  }),
  scenario({
    name: 'common-sleeper-interrupted',
    about: 'Gunfire interrupts a roaming walker and its old walking pose clears during the alert.',
    run(t) {
      t.cmd('tp arena');
      const [z] = t.spawn('walker ahead ahead=20 asleep');
      t.until(() => z.sent?.[7] === SLEEP_ACT.ROAM, 60, 'walker starts shuffling');
      t.fireAt(t.me, t.me.x, t.me.y, t.me.z);
      t.ticks();
      t.eq(z.st, ZSTATE.ALERT, 'gunfire interrupts the shuffle');
      const { x, z: beforeZ } = z;
      t.until(() => z.sent?.[5] === ZSTATE.ALERT, 0.3, 'alert snapshot');
      t.eq(z.sent?.[7] ?? 0, 0, 'no dormant action on the alert snapshot');
      t.eq(z.x, x, 'alert holds position');
      t.eq(z.z, beforeZ, 'alert holds position');
      t.until(() => z.st === ZSTATE.RUN, 1, 'chase after alert');
    },
  }),
  scenario({
    name: 'common-alert-chase',
    about: 'A sleeper turns on sight, startles a neighbor, then commits to the chase.',
    run(t) {
      t.cmd('tp arena');
      const [walker] = t.spawn('walker ahead ahead=11 asleep');
      const [neighbor] = t.spawn('tinpot ahead ahead=17 asleep');
      const { x, z, ry } = walker;
      walker.ry += Math.PI;
      t.ticks(1);
      t.eq(walker.st, ZSTATE.ALERT, 'walker noticed the survivor');
      t.eq(walker.ry, ry, 'walker turned to the survivor');
      t.eq(neighbor.st, ZSTATE.ALERT, 'nearby sleeper heard the walker');
      const elapsed = t.until(
        () => {
          if (walker.st !== ZSTATE.ALERT) return true;
          t.eq(walker.x, x, 'still gathering its feet');
          t.eq(walker.z, z, 'still gathering its feet');
          return false;
        },
        1,
        'walker starts chasing',
      );
      t.expect(
        elapsed >= WANDERERS.alertTime[0] - DT && elapsed <= WANDERERS.alertTime[1],
        'brief hesitation',
      );
      t.eq(walker.st, ZSTATE.RUN, 'running after the tell');
      t.log(`Walker started running after ${elapsed.toFixed(2)} s`);
      t.until(() => walker.st === ZSTATE.ATTACK, 5, 'walker reaches melee range');
      const hp = t.me.hp;
      t.until(() => t.me.hp < hp, 1, 'swipe lands');
    },
  }),
  scenario({
    name: 'common-alert-close',
    about: 'Even in swiping range a sleeper hesitates, but a direct hit interrupts its tell.',
    run(t) {
      t.cmd('tp arena');
      const [walker] = t.spawn('walker ahead ahead=1 asleep');
      t.run(0.3);
      t.eq(walker.st, ZSTATE.ALERT, 'no immediate swipe');
      t.fire(t.me, walker, { w: 'pistol' });
      t.ticks(1);
      t.eq(walker.st, ZSTATE.ATTACK, 'hurt walker can fight back immediately');
    },
  }),
];
