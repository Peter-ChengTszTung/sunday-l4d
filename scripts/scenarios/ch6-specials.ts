// Chapter 6 specials and kit: Tooth Fairy, Pool Floatie, Bubble Blaster, Wind-Up Duck, Splash Cannon,
// and quiet trap/special noise spikes (docs/ch6-contract.md). Owner in phase 2: specials-kit.
import { scenario, type T } from './kit';
import {
  DUCK,
  BUBBLE,
  MEDS,
  PSTATUS,
  WEAPONS,
  ZSTATE,
  medIndex,
  weaponIndex,
  zedHitSpheres,
  TILE,
} from '../../shared/constants';
import { BFX } from '../../shared/bosses';
import { QUIET, QUIET_ST } from '../../shared/quests';
import { FAIRY, TFACT, tfAct, tfStolen } from '../../shared/specials';
import { TEST_MOUNTS, TEST_TRAPS } from '../../shared/testroom';

function throwWeapon(
  t: T,
  wId: 'duck' | 'rattle' | 'firebomb',
  tx: number,
  ty: number,
  tz: number,
) {
  const wi = weaponIndex(wId);
  t.face(t.me, tx, tz);
  t.room.onMessage(t.me, { t: 'f', w: wi, h: [], e: [tx, ty, tz], n: 1 });
  t.run(0.4);
  t.room.onMessage(t.me, { t: 'g', x: tx, y: ty, z: tz, n: 1 });
  t.ticks(1);
}

export default [
  scenario({
    name: 'toothfairy-steal-priority-and-empty',
    about:
      'Tooth Fairy steals throwables (duck -> rattle -> firebomb) then small meds (never medkit), and empty-handed jostles harmlessly for 6 s before escaping',
    run(t) {
      t.cmd('tp arena.stand');
      t.cmd('give medkit');
      t.cmd('give plaster');
      t.cmd('give espresso');
      t.cmd('give firebomb');
      t.cmd('give duck');

      const duckWi = weaponIndex('duck');
      const fireWi = weaponIndex('firebomb');
      const espMk = medIndex('espresso');
      const medMk = medIndex('medkit');

      // 1. Duck takes priority over firebomb and small meds.
      const [tf1] = t.spawn(`toothfairy ${t.me.x + 1.1},${t.me.z}`);
      t.until(() => (t.me.thr[duckWi] ?? 0) === 0, 1, 'Tooth Fairy steals duck');
      t.eq(t.me.thr[fireWi], 1, 'firebomb untouched');
      t.eq(t.me.meds[espMk], 1, 'espresso untouched');
      t.eq(tfAct(tf1.aux), TFACT.FLEE, 'enters FLEE');
      t.expect(tfStolen(tf1.aux), 'aux stolen bit set');
      t.expect(
        t.events('bfx').some((e) => e[1] === tf1.id && e[2] === BFX.TF_STEAL && e[7] === 1),
        'BFX.TF_STEAL with b=1',
      );
      t.cmd('clear zombies');

      // 2. Clear remaining throwables/small meds leaving only medkit: Tooth Fairy must NOT steal medkit.
      t.me.thr[fireWi] = 0;
      t.me.meds[espMk] = 0;
      t.me.meds[medIndex('plaster')] = 0;
      t.eq(t.me.meds[medMk], 1, 'still holding medkit');
      t.me.hp = 100;
      const since = t.time;
      const [tf2] = t.spawn(`toothfairy ${t.me.x + 1.1},${t.me.z}`);
      t.until(() => tfAct(tf2.aux) === TFACT.FLEE, 1, 'empty-handed jostle enters FLEE');
      t.eq(t.me.meds[medMk], 1, 'medkit never stolen');
      t.eq(t.me.hp, 100, 'jostle deals 0 dmg');
      t.expect(!tfStolen(tf2.aux), 'aux stolen bit clear on empty jostle');
      t.expect(
        t.events('kb', since).some((e) => e[1] === t.me.id),
        'harmless jostle knockback',
      );
      t.expect(
        t.events('bfx', since).some((e) => e[1] === tf2.id && e[2] === BFX.TF_STEAL && e[7] === 0),
        'BFX.TF_STEAL with b=0',
      );

      // 3. Surviving emptyFleeTime removes her cleanly with BFX.TF_ESCAPE.
      t.run(FAIRY.emptyFleeTime + 0.3);
      t.expect(!t.zombie(tf2.id), 'Tooth Fairy removed after emptyFleeTime');
      t.expect(
        t.events('bfx', since).some((e) => e[1] === tf2.id && e[2] === BFX.TF_ESCAPE),
        'BFX.TF_ESCAPE emitted',
      );
    },
  }),

  scenario({
    name: 'toothfairy-trip-and-kill-drop',
    about:
      'Shoving Tooth Fairy during STALK deals tripDmg, stuns 2 s, knocks back, emits TF_TRIP; killing her after a steal drops stolen loot + bonus small med',
    run(t) {
      t.cmd('god on');
      t.cmd('tp arena.stand');
      t.run(0.8);
      const [tf1] = t.spawn(`toothfairy ${t.me.x},${t.me.z - 1.7} frozen`);
      t.cmd('freeze off');
      // Keep her in STALK just outside stealDist, shove immediately.
      t.face(t.me, tf1.x, tf1.z);
      const hp0 = tf1.hp;
      t.shove(t.me);
      t.ticks(1);
      t.eq(tfAct(tf1.aux), TFACT.TRIPPED, 'tripped into TFACT.TRIPPED');
      t.eq(tf1.hp, hp0 - FAIRY.tripDmg, 'dealt tripDmg');
      t.expect(tf1.stun >= FAIRY.tripStun - 0.1, 'stunned for tripStun');
      t.eq(tf1.st, ZSTATE.STAGGER, 'in STAGGER');
      t.expect(
        t
          .events('bfx')
          .some(
            (e) =>
              e[1] === tf1.id &&
              e[2] === BFX.TF_TRIP &&
              e[6] === t.me.id &&
              e[7] === FAIRY.tripStun,
          ),
        'BFX.TF_TRIP emitted with shover id & tripStun',
      );
      t.run(FAIRY.tripStun + 0.2);
      t.eq(tfAct(tf1.aux), TFACT.FLEE, 'transitions to FLEE after tripStun');
      t.cmd('clear zombies');

      // Steal espresso, then kill Tooth Fairy during FLEE -> drops espresso + 1 bonus small med.
      t.cmd('give espresso');
      const espMk = medIndex('espresso');
      const since = t.time;
      const [tf2] = t.spawn(`toothfairy ${t.me.x + 1.0},${t.me.z}`);
      t.until(() => t.me.meds[espMk] === 0, 1, 'Tooth Fairy steals espresso');
      t.cmd(`hp 1 z=${tf2.id}`);
      t.fire(t.me, tf2, { w: 'rifle' });
      t.ticks(1);
      t.expect(!t.zombie(tf2.id), 'Tooth Fairy killed');
      const drops = t.events('drop', since);
      t.eq(drops.length, 2, 'dropped stolen item + 1 bonus small med');
      const stolenDrop = drops.find((e) => e[2] === 'espresso');
      const bonusDrop = drops.find((e) => e !== stolenDrop);
      t.expect(!!stolenDrop, 'stolen espresso dropped');
      t.expect(
        !!bonusDrop && MEDS.slice(1).some((m) => m.id === bonusDrop[2]),
        'bonus drop is a random small med',
      );
      if (stolenDrop) {
        t.cmd(`tp ${stolenDrop[3]},${stolenDrop[5]}`);
        t.room.onMessage(t.me, { t: 'u', id: stolenDrop[1] as number });
        t.ticks(1);
        t.eq(t.me.meds[espMk], 1, 'picking up dynamic drop restores espresso');
      }
    },
  }),

  scenario({
    name: 'floatie-rebound-and-pop',
    about:
      'Shoving a Floatie rebounds the shover (skipped when mounted) with gentle stagger, and killing it pops and wakes sleepers within 20 m',
    run(t) {
      t.cmd('god on');
      t.cmd('tp arena.stand');
      t.run(0.8);
      const [fl] = t.spawn(`floatie ${t.me.x},${t.me.z - 1.6} frozen`);
      const [sleeper] = t.spawn(`walker ${fl.x},${fl.z - 12} asleep`);
      t.expect(sleeper.dormant, 'sleeper starts dormant');

      t.face(t.me, fl.x, fl.z);
      const since = t.time;
      t.shove(t.me);
      t.ticks(1);
      t.expect(
        t.events('kb', since).some((e) => e[1] === t.me.id && (e[3] as number) > 0),
        'shoving Floatie rebounds shover backward',
      );
      t.expect(fl.stun > 0 && fl.stun <= 0.45, 'Floatie gets gentle stagger');

      // Kill Floatie -> pop event + wakes sleeper within 20 m.
      t.cmd(`hp 1 z=${fl.id}`);
      t.fire(t.me, fl, { w: 'pistol' });
      t.ticks(1);
      t.expect(!t.zombie(fl.id), 'Floatie died');
      t.expect(t.events('pop', since).length === 1, 'pop event emitted');
      t.expect(!sleeper.dormant, 'sleeper within 20 m woken by pop');

      // Mounted survivor is NOT rebounded when shoving a Floatie.
      t.cmd('clear zombies');
      const m = t.room.L.def.mounts[TEST_MOUNTS.minigun];
      t.room.teleport(t.me, m.x + Math.sin(m.yaw) * 1.0, m.y, m.z + Math.cos(m.yaw) * 1.0, m.yaw);
      t.room.onMessage(t.me, { t: 'm', id: TEST_MOUNTS.minigun });
      t.ticks(1);
      t.eq(t.me.mount, TEST_MOUNTS.minigun, 'mounted minigun');
      const fx = -Math.sin(t.me.ry),
        fz = -Math.cos(t.me.ry);
      const [fl2] = t.spawn(`floatie ${t.me.x + fx * 1.4},${t.me.z + fz * 1.4} frozen`);
      const sinceMount = t.time;
      t.run(0.8); // wait out shove cooldown
      t.shove(t.me);
      t.ticks(1);
      t.expect(fl2.stun > 0, 'Floatie shoved while mounted');
      t.expect(
        !t.events('kb', sinceMount).some((e) => e[1] === t.me.id),
        'mounted survivor does not rebound',
      );
    },
  }),

  scenario({
    name: 'bubble-blaster-pin-break-and-boss-immunity',
    about:
      'Bubble Blaster floats commons (3 s), breaks pins/roots cleanly on specials (1.5 s + grace), lifts hit spheres, and leaves bosses unbubbled',
    run(t) {
      t.cmd('god on');
      t.cmd('tp arena.stand');
      t.cmd('give bubble');
      t.cmd('bot add Ally stand');
      t.cmd('god on Ally');
      const ally = t.player('Ally');

      // Spawn a Snatcher to pin Ally, then shoot it with Bubble Blaster.
      const [sn] = t.spawn(`snatcher ${ally.x},${ally.z - 8} target=Ally`);
      t.until(() => ally.pinned === sn.id, 4, 'Snatcher lassos Ally');
      t.fire(t.me, sn, { w: 'bubble' });
      t.ticks(1);
      t.eq(sn.st, ZSTATE.BUBBLE, 'Snatcher enters ZSTATE.BUBBLE');
      t.eq(ally.pinned, 0, 'pin broken cleanly');
      t.expect(
        t.events('unpin').some((e) => e[1] === ally.id),
        'unpin event emitted',
      );
      const lifted = zedHitSpheres(sn.type, sn.st);
      const normal = zedHitSpheres(sn.type, ZSTATE.RUN);
      t.expect(
        Math.abs(lifted.headY - (normal.headY + BUBBLE.lift)) < 0.01,
        'hit spheres lifted by BUBBLE.lift',
      );

      // Pops cleanly after specialSecs and respects special grace.
      t.run(BUBBLE.specialSecs + 0.1);
      t.expect(sn.st !== ZSTATE.BUBBLE, 'Snatcher popped out of bubble');
      t.fire(t.me, sn, { w: 'bubble' });
      t.ticks(1);
      t.expect(sn.st !== ZSTATE.BUBBLE, 'special grace prevents immediate re-bubble');

      // Common lasts commonSecs, Brute is immune to ZSTATE.BUBBLE and slowed.
      const [wk] = t.spawn(`walker ${t.me.x},${t.me.z - 6}`);
      const [br] = t.spawn(`brute ${t.me.x + 3},${t.me.z - 6} frozen`);
      t.run(0.6);
      t.fire(t.me, wk, { w: 'bubble' });
      t.run(0.6);
      t.fire(t.me, br, { w: 'bubble' });
      t.ticks(1);
      t.eq(wk.st, ZSTATE.BUBBLE, 'walker bubbled');
      t.expect(br.st !== ZSTATE.BUBBLE, 'Brute immune to ZSTATE.BUBBLE');
      t.expect((br.slowUntil ?? 0) > t.time, 'Brute chilled by Bubble Blaster');
      t.run(BUBBLE.commonSecs - 1.2);
      t.eq(wk.st, ZSTATE.BUBBLE, 'walker still bubbled before commonSecs expires');
      t.run(0.8);
      t.expect(wk.st !== ZSTATE.BUBBLE, 'walker pops cleanly after commonSecs');
    },
  }),

  scenario({
    name: 'windup-duck-waddle-bounce-lure-and-blast',
    about:
      'Wind-Up Duck waddles, bounces off walls, updates BFS lure across tiles to draw commons, wakes sleepers, and blasts at expiry',
    run(t) {
      t.cmd('god on');
      t.cmd('tp 29,22');
      t.cmd('give duck');

      // Throw duck toward the north wall of arena (wall at z=12 m) so it waddles and bounces off the wall.
      const landX = t.me.x;
      const landZ = 13.5;
      const [wk] = t.spawn(`walker ${t.me.x + 8},${landZ + 3}`);
      const [sl] = t.spawn(`walker ${t.me.x - 8},${landZ + 1} asleep`);
      const d0 = Math.hypot(wk.x - landX, wk.z - landZ);

      throwWeapon(t, 'duck', landX, t.me.gy, landZ);
      const dk0 = t.room['ducks']?.[0];
      t.expect(!!dk0, 'duck created');
      const startYaw = dk0.yaw;

      // Run 2.5 s: duck waddles north into wall at z=12 and bounces, waking sleeper and pulling walker.
      t.run(2.5);
      t.expect(!sl.dormant, 'waddling duck woke sleeper');
      t.expect(dk0.yaw !== startYaw, 'duck bounced off wall');
      const d1 = Math.hypot(wk.x - dk0.x, wk.z - dk0.z);
      t.expect(d1 < d0, 'walker lured toward waddling duck');

      // Wait for expiry blast.
      const since = t.time;
      t.until(() => t.events('blast', since).length > 0, DUCK.time + 1, 'duck blasts on expiry');
      t.eq(t.room['ducks'].length, 0, 'duck removed after blast');
    },
  }),

  scenario({
    name: 'splash-cannon-push-wash-and-water-drown',
    about:
      'Splash Cannon washes puddles/fires, slows bosses, blocks mounted pickup use, and pushes non-bosses into F.WATER with gunner kill credit and dry loot drop',
    run(t) {
      t.cmd('god on');
      const m = t.room.L.def.mounts[TEST_MOUNTS.splash];
      t.room.teleport(t.me, m.x + Math.sin(m.yaw) * 1.0, m.y, m.z + Math.cos(m.yaw) * 1.0, m.yaw);
      t.room.onMessage(t.me, { t: 'm', id: TEST_MOUNTS.splash });
      t.ticks(1);
      t.eq(t.me.mount, TEST_MOUNTS.splash, 'manned Splash Cannon');

      const waterZ = 51 * TILE; // pier bay F.WATER starts at tile z=51 (102 m)
      const [wk] = t.spawn(`walker ${m.x - 0.5},${waterZ - 1.2} frozen`);
      const [pf] = t.spawn(`puffer ${m.x + 0.5},${waterZ - 1.4} frozen`);
      const [br] = t.spawn(`brute ${m.x},${m.z + 8} frozen`);
      t.cmd(`hazard goo ${m.x},${m.z + 10}`);
      t.cmd(`hazard fire ${m.x},${m.z + 13}`);
      t.cmd('freeze off');

      const kills0 = t.me.kills;
      const since = t.time;
      const splashWi = weaponIndex('splash');
      t.face(t.me, m.x, waterZ);
      for (let i = 0; i < 4; i++) {
        t.room.onMessage(t.me, { t: 'f', w: splashWi, h: [], e: [m.x, m.y + 0.9, waterZ] });
        t.run(0.15);
      }
      t.run(0.6);

      const washes = t.events('wash', since);
      t.expect(
        washes.some((e) => e[1] === 0) && washes.some((e) => e[1] === 1),
        'washed both puddle (0) and fire (1)',
      );
      t.expect(
        (br.slowUntil ?? 0) > t.time && br.st !== ZSTATE.STAGGER,
        'Brute slowed, not staggered',
      );
      t.expect(!t.zombie(wk.id) && !t.zombie(pf.id), 'walker and puffer drowned in F.WATER');
      t.eq(t.events('splash', since).length, 2, 'two splash drown events emitted');
      t.eq(t.events('boom', since).length, 0, 'drowned Puffer did NOT explode');
      t.expect(t.me.kills >= kills0 + 2, 'gunner credited for both drown-kills');

      // Mounted survivor cannot pick up drops/pickups via 'u'.
      const dropId = t.room.dropLoot('plaster', t.me.x, t.me.y, t.me.z);
      t.room.onMessage(t.me, { t: 'u', id: dropId });
      t.ticks(1);
      t.eq(t.me.meds[medIndex('plaster')], 0, 'mounted gunner cannot use drops');

      // Drowning a Tooth Fairy into F.WATER drops loot on the dry pier edge rather than water.
      const [tfWater] = t.spawn(`toothfairy ${m.x},${waterZ - 1.2} frozen`);
      t.cmd('freeze off');
      const sinceTf = t.time;
      t.face(t.me, m.x, waterZ);
      t.room.onMessage(t.me, { t: 'f', w: splashWi, h: [], e: [m.x, m.y + 0.9, waterZ] });
      t.run(0.6);
      t.expect(!t.zombie(tfWater.id), 'Tooth Fairy drowned in F.WATER');
      const tfDrops = t.events('drop', sinceTf);
      t.expect(tfDrops.length >= 1, 'drowned Tooth Fairy dropped loot');
      for (const d of tfDrops) {
        t.expect(
          (d[5] as number) < waterZ,
          `dropped loot z=${d[5]} stays on dry pier (< ${waterZ})`,
        );
      }
    },
  }),

  scenario({
    name: 'quiet-trap-and-special-spikes',
    about:
      'Trap, Puffer, Floatie, Alarm Clock ring/ring-out, and proximity wakeSpike all feed the quiet noise meter',
    run(t) {
      t.cmd('god on');
      t.cmd('tp daydream.stand');
      t.cmd('quest quiet');
      t.ticks(2);
      t.eq(t.room.quests.snap()?.[1], QUIET_ST.CALM, 'quiet starts CALM');

      // 1. Trap spike (QUIET.spikes.trap = 60).
      t.cmd(`trigger trap ${TEST_TRAPS.car[0]}`);
      t.ticks(1);
      const qAfterTrap = t.room.quests.snap()?.[0] ?? 0;
      t.expect(
        Math.abs(qAfterTrap - QUIET.spikes.trap / 100) < 0.02,
        `trap added ${QUIET.spikes.trap}% noise (got ${qAfterTrap})`,
      );

      // Reset quiet for Puffer + Floatie + Alarm Clock spikes.
      t.cmd('quest quiet');
      t.cmd('give bat');
      t.ticks(2);
      const [pf] = t.spawn(`puffer ${t.me.x},${t.me.z - 1.5} frozen`);
      t.cmd(`hp 1 z=${pf.id}`);
      t.face(t.me, pf.x, pf.z);
      t.fire(t.me, pf, { w: 'bat' }); // silent melee kill -> Puffer explodes (+30%)
      t.ticks(1);
      const qAfterPuffer = t.room.quests.snap()?.[0] ?? 0;
      t.expect(
        Math.abs(qAfterPuffer - QUIET.spikes.puffer / 100) < 0.02,
        `Puffer explosion added ${QUIET.spikes.puffer}% noise (got ${qAfterPuffer})`,
      );

      const [fl] = t.spawn(`floatie ${t.me.x + 1.2},${t.me.z - 1.2} frozen`);
      t.cmd(`hp 1 z=${fl.id}`);
      t.run(0.6);
      t.face(t.me, fl.x, fl.z);
      t.fire(t.me, fl, { w: 'bat' }); // silent melee kill -> Floatie pops (+28%)
      t.ticks(1);
      const qAfterFloatie = t.room.quests.snap()?.[0] ?? 0;
      t.expect(
        qAfterFloatie > qAfterPuffer + 0.25,
        `Floatie pop added ${QUIET.spikes.floatie}% noise (got ${qAfterFloatie})`,
      );

      // Proximity wakeSpike (+5%).
      t.cmd('quest quiet');
      t.ticks(2);
      const [sl] = t.spawn(`walker ${t.me.x},${t.me.z - 4} asleep`);
      t.until(() => !sl.dormant, 2, 'sleeper wakes on proximity');
      const qAfterWake = t.room.quests.snap()?.[0] ?? 0;
      t.expect(
        Math.abs(qAfterWake - QUIET.wakeSpike / 100) < 0.02,
        `proximity wake added ${QUIET.wakeSpike}% noise (got ${qAfterWake})`,
      );

      // Alarm Clock ringing (+25%), Puffer (+30%) mid-ring, and ring-out (+50%) -> >= 100% trips quiet.
      const [al] = t.spawn(`alarm ${t.me.x},${t.me.z - 6}`);
      t.until(() => al.st === ZSTATE.RING, 4, 'Alarm Clock starts ringing');
      const qAtRing = t.room.quests.snap()?.[0] ?? 0;
      t.expect(
        qAtRing >= (QUIET.spikes.alarmRing - 2) / 100,
        `alarmRing added ${QUIET.spikes.alarmRing}% noise (got ${qAtRing})`,
      );
      t.run(1.0);
      const [pf2] = t.spawn(`puffer ${t.me.x},${t.me.z - 1.5} frozen`);
      t.cmd(`hp 1 z=${pf2.id}`);
      t.face(t.me, pf2.x, pf2.z);
      t.fire(t.me, pf2, { w: 'bat' });
      t.until(
        () => t.room.quests.snap()?.[1] === QUIET_ST.TRIPPED,
        5,
        'Alarm Clock + Puffer trips quiet',
      );
    },
  }),

  scenario({
    name: 'ride-late-join-and-catchup',
    about:
      'Late joiner while all mates ride on Dream Wheel spawns on boarding deck (not airborne), and catchUp emits 1 boss event for sheep and deduplicates same-tick drops',
    run(t) {
      t.cmd('god on');
      t.cmd('quest ride');
      const sw = t.room.L.def.steps[t.room.questStep].target!;
      t.cmd(`tp ${t.room.L.def.pickups[sw].x},${t.room.L.def.pickups[sw].z}`);
      t.room.onMessage(t.me, { t: 'u', id: sw });
      t.ticks(2);
      t.expect((t.room.statusOf(t.me) & PSTATUS.RIDE) !== 0, 'tester riding Dream Wheel');
      // Run toward upper half of wheel (hold is 15 s, duration 50 s -> at 12 s wheel is ~8.5 m high).
      t.run(12);
      t.expect(t.me.gy > 6, `rider elevated on wheel (gy=${t.me.gy})`);

      // Late-join via Room.addPlayer while sole standing player is riding: must spawn on boarding deck (y=0), not airborne.
      const quietWs = { readyState: 3, send() {}, close() {}, terminate() {} };
      const late = t.room.addPlayer(quietWs as never, 'LateJoiner')!;
      t.expect(!!late, 'late joiner added');
      t.expect((t.room.statusOf(late) & PSTATUS.RIDE) === 0, 'late joiner not riding');
      t.expect(late.gy < 1, `late joiner spawned on deck (gy=${late.gy}), not airborne`);

      // Also spawn Counting Sheep + drop on same tick and verify catchUp deduplicates boss & drop events.
      t.spawn('sheep');
      t.room.dropLoot('espresso', late.x, late.gy, late.z);
      const extra = (t.room as unknown as { catchUp(): unknown[][] }).catchUp();
      t.eq(
        extra.filter((e) => e[0] === 'boss').length,
        0,
        'same-tick boss announcement not duplicated in catchUp',
      );
      t.eq(
        extra.filter((e) => e[0] === 'drop').length,
        0,
        'same-tick drop event not duplicated in catchUp',
      );
      t.ticks(2);
      const extraNext = (t.room as unknown as { catchUp(): unknown[][] }).catchUp();
      t.eq(
        extraNext.filter((e) => e[0] === 'boss').length,
        1,
        'next-tick catchUp announces Counting Sheep flock exactly once',
      );
      t.eq(
        extraNext.filter((e) => e[0] === 'drop').length,
        1,
        'next-tick catchUp sends existing drop once',
      );
      t.room.removePlayer(late);
    },
  }),
];
