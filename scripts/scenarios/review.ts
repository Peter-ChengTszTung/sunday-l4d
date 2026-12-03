// Phase 3 netcode review and playtest fixes: room lifetime with bots, unlisted Testing Rooms, a grab ending a
// knockdown, pruned per-player maps, late joiners hearing the boss, __test strings, forced targets for every special,
// frozen pillow splits and `freeze off`.
import { scenario } from './kit';
import { ZT, ZTYPES, SNAP_EVERY, isCommon, isBoss } from '../../shared/constants';
import { TESTROOM_CH } from '../../shared/testroom';
import { Room } from '../../server/room';
import type { GameEvent, ServerMsg } from '../../shared/protocol';

export default [
  scenario({
    name: 'review-bots-dont-keep-room',
    about:
      'Once the last real survivor leaves, a Testing Room with only bots left is abandoned (server/index.ts closes it)',
    run(t) {
      t.cmd('bot add Helper follow');
      t.cmd('survivors 3');
      t.expect(!t.room.abandoned(), 'not abandoned while the tester is in');
      t.room.removePlayer(t.me);
      t.expect(t.room.players.size > 0, 'bots still in the room');
      t.expect(t.room.abandoned(), 'abandoned with only bots left');
    },
  }),
  scenario({
    name: 'review-testroom-unlisted',
    about:
      'A Testing Room is never listed (even when asked), and without the Testing Room flag chapter 99 is chapter 1',
    run(t) {
      t.expect(!t.room.listed, 'the scenario room is unlisted');
      const a = new Room('UNL1', TESTROOM_CH, true, -1, true);
      a.destroy();
      t.expect(!!a.sandbox && !a.listed, 'asked for listed, still unlisted');
      const b = new Room('UNL2', TESTROOM_CH, true, -1, true, 'normal', false);
      b.destroy();
      t.expect(
        !b.sandbox && b.chapter === 0 && b.listed,
        'ALLOW_DEBUG without ALLOW_TESTROOM: chapter 1, an ordinary room',
      );
      const c = new Room('UNL3', TESTROOM_CH, false, -1, false, 'normal', true);
      c.destroy();
      t.expect(!!c.sandbox, 'ALLOW_TESTROOM alone opens it');
    },
  }),
  scenario({
    name: 'review-grab-ends-knockdown',
    about: "A grab while knocked flat clears it and tells the client ('kd' 0)",
    run(t) {
      t.cmd('god on');
      t.cmd('tp arena');
      const [z] = t.spawn('snatcher ahead ahead=6 frozen');
      t.room.knockdown(t.me, 2, t.me.x, t.me.z - 1);
      t.expect(t.me.kdT > 0, 'knocked flat');
      t.room.grab(z, t.me);
      t.ticks(1);
      t.eq(t.me.kdT, 0, 'kdT after the grab');
      const kd = t.events('kd').filter((e) => e[1] === t.me.id);
      t.eq(kd.at(-1)?.[2], 0, "last 'kd' for the tester");
    },
  }),
  scenario({
    name: 'review-prune-maps',
    about:
      "A survivor's goo and walk-field entries go when they leave; throw aims and walk fields go on reset",
    run(t) {
      t.cmd('god on all');
      t.cmd('tp arena');
      t.cmd('bot add Bait stand');
      const bait = t.player('Bait');
      t.cmd(`hazard goo ${bait.x},${bait.z} r=2`);
      t.spawn(`walker ahead ahead=10 target=Bait`);
      t.run(1);
      const room = t.room as unknown as {
        goo: Map<number, unknown>;
        toFields: Map<number, unknown>;
        heaves: Map<number, unknown>;
      };
      t.expect(room.goo.has(bait.id), 'goo entry for the bot in the puddle');
      t.expect(room.toFields.has(bait.id), 'walk field toward the forced target');
      t.cmd('bot remove Bait');
      t.expect(!room.goo.has(bait.id) && !room.toFields.has(bait.id), 'both gone once it left');
      room.heaves.set(1, { x: 0, y: 0, z: 0 });
      t.cmd('reset');
      t.eq(room.heaves.size + room.toFields.size, 0, 'heaves and walk fields after a reset');
    },
  }),
  scenario({
    name: 'review-late-joiner-boss',
    about:
      "Someone joining while a signature boss is up gets its 'boss' event in their next snapshot; the others don't again",
    run(t) {
      t.cmd('tp arena');
      const [z] = t.spawn('snacker ahead ahead=15 frozen');
      t.ticks(SNAP_EVERY * 2);
      const got: ServerMsg[] = [],
        seen: ServerMsg[] = [];
      const sock = (to: ServerMsg[]) => ({
        readyState: 1,
        send: (s: string) => to.push(JSON.parse(s)),
        close() {},
        terminate() {},
      });
      t.room.addPlayer(sock(seen) as never, 'Early');
      t.ticks(SNAP_EVERY * 2);
      seen.length = 0;
      t.room.addPlayer(sock(got) as never, 'Late');
      t.ticks(SNAP_EVERY * 2);
      const bossEv = (list: ServerMsg[]) =>
        list.flatMap((m) => (m.t === 's' ? m.ev : [])).filter((e: GameEvent) => e[0] === 'boss');
      t.eq(bossEv(got).length, 1, "the late joiner's 'boss' events");
      t.eq(bossEv(got)[0][2], z.id, 'for the Snacker');
      t.eq(bossEv(seen).length, 0, "'boss' events resent to someone already in");
    },
  }),
  scenario({
    name: 'review-test-api-strings',
    about:
      "window.__test sends 'x,z' and 'on' as strings: the server reads them as the console does",
    run(t) {
      const r = t.sb.handle(t.me, {
        t: 'sbx',
        id: 1,
        cmd: 'spawn',
        pos: ['snacker', '107,40'],
        opt: { frozen: 'on' },
      });
      t.expect(r.t === 'sbx' && r.ok, `spawn at '107,40' (${r.t === 'sbx' ? r.err : ''})`);
      const z = t.zombies('snacker')[0];
      t.expect(
        Math.hypot(z.x - 107, z.z - 40) < 1.5 && t.state().zombies[0].frozen,
        'at 107,40 and frozen',
      );
      const tp = t.sb.handle(t.me, { t: 'sbx', id: 2, cmd: 'tp', pos: ['109,49'] });
      t.expect(tp.t === 'sbx' && tp.ok, 'tp to 109,49');
      t.expect(Math.hypot(t.me.x - 109, t.me.z - 49) < 0.5, 'standing at 109,49');
    },
  }),
  scenario({
    name: 'review-forced-target-all',
    about:
      'spawn ... target=Bait: every special and boss (the Brute too, which otherwise follows the horde focus) goes for the bot',
    run(t) {
      t.cmd('god on all');
      t.cmd('tp arena');
      t.cmd('bot add Bait stand');
      const bait = t.player('Bait');
      t.cmd(`tp ${t.me.x + 14},${t.me.z - 2} Bait`);
      const types = ZTYPES.map((d, i) => ({ d, i })).filter(({ i }) => !isCommon(i));
      const wrong: string[] = [];
      for (const { d, i } of types) {
        t.cmd('clear zombies');
        const [z] = t.spawn(`${d.id} ${t.me.x - 4},${t.me.z - 10} awake target=Bait`);
        t.ticks(3);
        const tg = t.room.target(z);
        if (t.room.zombies.has(z.id) && tg !== bait)
          wrong.push(`${d.id} -> ${tg?.name ?? 'nobody'}`);
        if (i === ZT.BRUTE) {
          const d0 = Math.hypot(z.x - bait.x, z.z - bait.z);
          t.run(1);
          t.expect(Math.hypot(z.x - bait.x, z.z - bait.z) < d0 - 2, 'the Brute walks at the bot');
        }
        void isBoss;
      }
      t.expect(!wrong.length, `targets: ${wrong.join(', ')}`);
    },
  }),
  scenario({
    name: 'review-frozen-pillow-splits',
    about:
      'A frozen Pillow Pile still splits when hit past its threshold; the pieces stay frozen; `freeze off` frees them all',
    run(t) {
      t.cmd('god on');
      t.cmd('tp arena');
      const [z] = t.spawn('pillow ahead ahead=10 frozen');
      t.room.damageZombie(z, z.hp, t.me, false, { kind: 'bullet', sx: t.me.x, sz: t.me.z });
      t.ticks(2);
      const pieces = t.zombies('pillowM');
      t.eq(pieces.length, 2, 'medium piles after the split');
      t.expect(!t.room.zombies.has(z.id), 'the large one is gone');
      const st = () => t.state().zombies.filter((q) => q.type === 'pillowM');
      t.expect(
        st().every((q) => q.frozen),
        'the pieces are frozen like their parent',
      );
      t.cmd('freeze off');
      t.expect(
        st().every((q) => !q.frozen),
        '`freeze off` lifts per-zombie freezes',
      );
    },
  }),
];
