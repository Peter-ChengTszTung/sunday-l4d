import { checkpoint } from '../checkpoint';
// These sides are simultaneous players with separate points of view.
// Keep each full frame beside the other instead of aligning unlike cameras.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { CARRY_ST } from '../../shared/quests';
import { getLevel } from '../../shared/chapters';
import { asset, raw, ref, root, shot } from './files';
import type { Card } from './reader';

export function sideBySide(a: string, b: string, twin: string) {
  const dest = join(root, twin);
  if (
    !existsSync(dest) ||
    statSync(dest).mtimeMs <
      Math.max(statSync(join(root, a)).mtimeMs, statSync(join(root, b)).mtimeMs)
  )
    execFileSync(
      'ffmpeg',
      [
        '-v',
        'error',
        '-y',
        '-i',
        a,
        '-i',
        b,
        '-filter_complex',
        'hstack=inputs=2',
        '-q:v',
        '1',
        '-frames:v',
        '1',
        twin,
      ],
      { cwd: root },
    );
  return asset(twin);
}
interface Arrival {
  room: string;
  id: number;
  distance: number;
  presentation: string;
  audio: string;
  trips: number;
  warnings: string[];
  status: string;
  step: number;
  snaps: number;
  peak: number;
}
interface Passage {
  room: string;
  ids: number[];
  seconds: number;
  kills: number;
  shots: number;
  events: unknown[][];
}
const dir = 'last-stop';
const summary = dir + '/passage.json';
const path = dir + '/travel.json';
export function passageData() {
  const run = raw<Passage>(summary),
    travel = raw<Record<string, Arrival[]>>(path);
  const steps = getLevel(0).def.steps;
  const last = 'leg-' + (steps.length - 1);
  return { run, travel, steps, finish: travel[last] };
}

function pair(
  cards: Card[],
  dir: string,
  id: string,
  group: string,
  number: string,
  title: string,
  left: string,
  right: string,
  note: string,
  data: string,
  seats: readonly [string, string] = ['mara', 'ren'],
) {
  const a = shot(dir, id + '-' + seats[0], left),
    b = shot(dir, id + '-' + seats[1], right);
  // Live players have independent pixel caps. Compare the two unscaled
  // screenshots that we actually join. Keep the WebGL sizes as evidence.
  const pixels = (capture: typeof a) => {
    const png = readFileSync(join(root, capture.source.path));
    assert.equal(png.readUInt32BE(0), 0x89504e47);
    assert.equal(png.toString('ascii', 12, 16), 'IHDR');
    const w = png.readUInt32BE(16),
      h = png.readUInt32BE(20);
    assert(w > 0 && h > 0 && capture.width > 0 && capture.height > 0);
    assert(Math.abs((capture.width * h) / w - capture.height) <= 1, capture.source.path);
    return [w, h];
  };
  const [w, height] = pixels(a);
  assert.deepEqual([w, height], pixels(b), dir + '/' + id);
  const width = w * 2;
  if ([a, b].some((s) => s.width !== w || s.height !== height)) {
    note += ` Captured at ${w} × ${height} per view. Game canvases measured ${a.width} × ${a.height} on the left and ${b.width} × ${b.height} on the right.`;
  }
  const frame = sideBySide(a.source.path, b.source.path, dir + '/pair-' + id + '.jpg');
  cards.push({
    section: 'Stills',
    group,
    key: dir + '-' + id,
    title,
    number,
    width,
    height,
    images: [ref('Both cameras', frame)],
    caption: width + ' × ' + height + ' · ' + left + ' / ' + right,
    note,
    evidence: [a.source, b.source, ref('Snapshots', dir + '/shots.json'), ref('Session', data)],
  });
}
export function live(cards: Card[], preview: boolean) {
  const switches = 'switch-battle';
  const game = switches + '/party.json';
  if (!preview || existsSync(join(root, game))) {
    const session = raw<{
      conclusion: { room: string; ids: number[] };
      'live-changes': { totals: number[]; ids: number[] };
    }>(game);
    const run = session['live-changes'];
    assert.deepEqual(run.ids, session.conclusion.ids);
    assert.equal(run.ids.length, 4);
    const snapshots = raw<
      Record<
        string,
        { pose: { presentation: string; player: number; population: number; code: string } }
      >
    >(switches + '/shots.json');
    for (const [i, [id, title]] of (
      [
        ['down', 'Incapacitation'],
        ['aid', 'Revival in progress'],
        ['recovery', 'Back on foot'],
        ['split', 'Boss split'],
        ['pack', '96 infected before changing modes'],
        ['pack-after', '96 infected after changing modes'],
        ['pack-combat', 'Live fire after switching back'],
      ] as const
    ).entries()) {
      const names = ['ivo', 'mara'] as const;
      const seats = names
        .map((name, seat) => {
          const { pose } = snapshots[id + '-' + name];
          assert.equal(pose.code, '#' + session.conclusion.room);
          assert.equal(pose.player, run.ids[seat]);
          if (id === 'pack' || id === 'pack-after') assert.equal(pose.population, 96);
          return { name, mode: pose.presentation, seat };
        })
        .sort((a, b) => a.mode.localeCompare(b.mode));
      assert.deepEqual(
        seats.map((s) => s.mode),
        ['classic', 'realistic'],
      );
      const [a, b] = seats;
      const name = (s: typeof a) => (s.seat === 0 ? 'Ivo' : 'Mara');
      pair(
        cards,
        switches,
        id,
        'Live graphics changes',
        'Room ' + session.conclusion.room + ' · ' + (i + 1),
        title,
        name(a) + ' · Classic',
        name(b) + ' · Realism',
        'Four connected players changed presentation ' +
          run.totals.join(' / ') +
          ' times respectively. The left camera follows the Classic player of the pair. Both retained their original player IDs.',
        game,
        [a.name, b.name],
      );
    }
  }
  if (!preview || existsSync(join(root, summary))) {
    const { run, travel, steps, finish } = passageData();
    const holds = steps.filter((s) => s.hold);
    assert.equal(Object.keys(travel).length, steps.length + holds.length + 5);
    assert.equal(run.events.filter((e) => e[0] === 'step').length, steps.length - 1);
    assert.equal(run.events.filter((e) => e[0] === 'checkpoint').length, 3);
    assert.equal(run.events.find((e) => e[0] === 'end')?.[1], 1);
    assert(finish.every((r) => r.status === 'won'));
    assert(travel['leg-onward'].every((r) => r.status === 'play' && r.step === 0));
    const fuseVisits = Object.keys(travel).filter((id) => id.startsWith('leg-fuses-'));
    assert.equal(fuseVisits.length, 2);
    for (const [id, current] of Object.entries(travel)) {
      assert.deepEqual(
        current.map((q) => q.presentation),
        ['classic', 'realistic'],
      );
      assert.deepEqual(
        current.map((q) => q.id),
        run.ids,
      );
      for (const rec of current) {
        assert.equal(rec.room, run.room);
        assert.equal(rec.trips, 0);
        assert.equal(rec.audio, 'running');
        assert.deepEqual(rec.warnings, []);
      }
      const match = /^leg-(\d+)(-defence)?$/.exec(id);
      const idx = match ? Number(match[1]) : -1;
      const title = match
        ? steps[idx].objective
        : id === 'leg-entry'
          ? 'Inside the laundromat'
          : id === 'leg-supplies'
            ? 'Collect starting supplies'
            : id === 'leg-onward'
              ? 'Arrival in chapter two'
              : id === fuseVisits[0]
                ? 'First two fuses'
                : 'Final two fuses';
      const number = match
        ? 'Objective ' + (idx + 1) + ' / ' + steps.length + (match[2] ? ' · Hold' : '')
        : 'Last Stop';
      const distances = current
        .map((q) => Math.round(q.distance).toLocaleString('en-US') + ' m')
        .join(' and ');
      pair(
        cards,
        dir,
        id,
        'Last Stop · full route',
        number,
        title,
        'Classic',
        'Realism',
        'Two continuous runs in the same room, pictured at a shared milestone. The left and right players have travelled ' +
          distances +
          ' respectively. Both have protected health. The director runs during the defences and the boss fight uses the usual chapter logic.',
        path,
      );
    }
  }
  const convoyPath = 'convoy/party.json';
  if (!preview || existsSync(join(root, 'convoy/arrived-nell.png'))) {
    const { lineup, entry, route, trails } = raw<{
      lineup: string[];
      entry: { room: string }[];
      route: { end: number; checked: number; distances: number[]; maxError: number; gap: number };
      trails: { samples: unknown[]; events: unknown[][]; progress: number }[];
    }>(convoyPath);
    assert.deepEqual(lineup, ['classic', 'realistic', 'classic', 'realistic']);
    assert.equal(entry.length, 4);
    assert.equal(new Set(entry.map((e) => e.room)).size, 1);
    assert.equal(trails.length, 4);
    for (const trail of trails) {
      assert.deepEqual(trail.events, trails[0].events);
      assert(trail.samples.length > 240 && trail.progress >= 0.99);
    }
    assert(route.maxError < 0.001 && route.checked > 2880);
    assert.equal(route.distances.length, 4);
    assert(route.distances.every((n) => n > 400));
    for (const [frame, title, left, right, detail] of [
      [
        'brakes',
        'A survivor in the lane',
        'Ivo',
        'Mara',
        'The bus stopped for Mara. The gap from her centre to the bumper was ' +
          Math.round(route.gap * 100) +
          ' cm.',
      ],
      [
        'school-bus',
        'On the shoulder',
        'Ren',
        'Nell',
        'All four escorts left the checkpoint shelter on foot. One bus and two trucks follow a single track.',
      ],
      [
        'first-bend',
        'The first bend',
        'Ivo',
        'Mara',
        'The drivers cleared the corner with all four survivors alongside.',
      ],
      [
        'highway',
        'Halfway along the highway',
        'Ren',
        'Nell',
        'The server reports progress on the lead car. Each carriage follows the turning points at its own distance.',
      ],
      [
        'last-bend',
        'Leaving the highway',
        'Ivo',
        'Nell',
        'The test checked ' +
          route.checked.toLocaleString('en') +
          ' car positions against the shared collision track. Every error was below 1 mm.',
      ],
      [
        'arrived',
        'Delivery',
        'Ren',
        'Mara',
        'The driver reported arrival at ' +
          route.end.toFixed(1) +
          ' metres. All four clients received the same step change.',
      ],
    ]) {
      pair(
        cards,
        'convoy',
        frame,
        'Chapter 5B · escort',
        entry[0].room,
        title,
        left + ' · Classic',
        right + ' · Realism',
        detail + ' This run starts at the checkpoint with protected health and a quiet director.',
        convoyPath,
        [left.toLowerCase(), right.toLowerCase()],
      );
    }
  }
  const yardPath = 'yard/party.json';
  if (!preview || existsSync(join(root, 'yard/empty-yard-nell.png'))) {
    const { entry, alarm, deck } = raw<{
      entry: { id: number; room: string }[];
      alarm: { value: number[]; events: unknown[][] }[];
      deck: { ids: number[]; y: number; progress: number }[];
    }>(yardPath);
    assert.equal(new Set(entry.map((e) => e.room)).size, 1);
    assert.equal(alarm.length, 4);
    assert.equal(deck.length, 4);
    for (const observation of alarm) assert.deepEqual(observation, alarm[0]);
    for (const observation of deck)
      assert.deepEqual(
        observation.ids,
        entry.slice(0, 2).map((e) => e.id),
      );
    for (const [frame, title, detail] of [
      ['calm', 'Quiet zone', 'Both styles display the same calm state.'],
      [
        'too-loud',
        'The alarm trips',
        'Gunfire fills the shared meter. All four clients receive the same warning and horde event.',
      ],
      [
        'call',
        'The test wheel',
        'The yard is ready for boarding. The two observers stand outside the activation area.',
      ],
      [
        'test-wheel',
        'On the ride',
        'The server carries the first two survivors around a seven-metre orbit.',
      ],
      [
        'empty-yard',
        'Back to idle',
        'Both riders have been released. Clearing the active step also clears the wheel.',
      ],
    ])
      pair(
        cards,
        'yard',
        frame,
        'Testing Room · Daydream',
        entry[0].room,
        title,
        'Ren · Classic',
        'Nell · Realism',
        detail + ' These sandbox exercises use protected health and frozen enemy AI.',
        yardPath,
        ['ren', 'nell'],
      );
  }
  const orbitPath = 'ride/party.json';
  if (!preview || existsSync(join(root, 'ride/back-on-deck-nell.png'))) {
    const { lineup, entry, orbit } = raw<{
      lineup: string[];
      entry: { id: number; room: string }[];
      orbit: {
        frames: number;
        packets: number;
        radius: number;
        tilt: number;
        maxDrift: number;
        high: number;
        seats: number[];
        events: unknown[][];
      }[];
    }>(orbitPath);
    assert.deepEqual(lineup, ['classic', 'realistic', 'classic', 'realistic']);
    assert.equal(entry.length, 4);
    assert.equal(new Set(entry.map((e) => e.room)).size, 1);
    assert.equal(orbit.length, 4);
    const wheel = getLevel(7).def.steps.find((s) => s.kind === 'ride')!.ride!;
    for (const observation of orbit) {
      assert.deepEqual(
        observation.seats,
        entry.slice(0, 2).map((e) => e.id),
      );
      assert.deepEqual(observation.events, orbit[0].events);
      assert(observation.frames > 100 && observation.packets >= 75);
      assert(observation.tilt < 0.0001 && observation.radius < 0.001 && observation.maxDrift < 0.1);
      assert(Math.abs(observation.high - wheel.hubY - wheel.r) < 0.02);
    }
    const drift = Math.ceil(Math.max(...orbit.map((a) => a.maxDrift)) * 1000);
    for (const [frame, title, onDeck, note] of [
      [
        'boarding',
        'The call button',
        false,
        'Ivo and Mara walk to the switch. Ren and Nell stay outside the boarding area.',
      ],
      [
        'rising',
        'From the deck',
        true,
        'Both observers see the wheel carrying the same two players.',
      ],
      [
        'siding',
        'The freight siding',
        false,
        'At the radio cue the riders look east toward the lavender tanker.',
      ],
      [
        'apex',
        'Above the fog',
        false,
        'Both cameras reach the top. Maximum rider offset over the measured arc was ' +
          drift +
          ' mm.',
      ],
      [
        'descent',
        'The return arc',
        true,
        'All twelve cabins rotate in the same direction and the floors remain level.',
      ],
      [
        'back-on-deck',
        'Gate release',
        false,
        'The server sets both riders down and opens the gate for all four players.',
      ],
    ] as const) {
      pair(
        cards,
        'ride',
        frame,
        'Dream Wheel · full turn',
        'Chapter 6B · ' + entry[0].room,
        title,
        onDeck ? 'Ren · Classic' : 'Ivo · Classic',
        onDeck ? 'Nell · Realism' : 'Mara · Realism',
        note + ' This run uses a checkpoint start, protected health and a quiet director.',
        orbitPath,
        onDeck ? ['ren', 'nell'] : ['ivo', 'mara'],
      );
    }
  }
  const freightPath = 'freight/party.json';
  if (!preview || existsSync(join(root, 'freight/coupled-nell.png'))) {
    const { lineup, entry, siding, events } = raw<{
      lineup: string[];
      entry: { id: number; room: string }[];
      siding: { distance: number }[];
      events: (number | string)[][][];
    }>(freightPath);
    assert.deepEqual(lineup, ['classic', 'realistic', 'classic', 'realistic']);
    assert.equal(new Set(entry.map((e) => e.room)).size, 1);
    assert.equal(siding.length, 4);
    assert.equal(events.length, 4);
    for (const log of events) {
      assert.deepEqual(log, events[0]);
      assert.equal(log.filter((e) => e[0] === 'item').length, 3);
      assert.deepEqual(
        log.filter((e) => e[0] === 'cy').map((e) => [e[2], e[3]]),
        [
          [CARRY_ST.HELD, entry[0].id],
          [CARRY_ST.DROPPED, entry[0].id],
          [CARRY_ST.HELD, entry[3].id],
          [CARRY_ST.DONE, entry[3].id],
        ],
      );
    }
    const route = Math.round(siding[3].distance);
    for (const [frame, title, classic, real, note] of [
      [
        'manifold',
        'Three shutoff valves',
        'Ren',
        'Mara',
        'Each player at a valve interacts with it. The server opens the next objective when the third closes.',
      ],
      [
        'pin-rack',
        'At the winch',
        'Ren',
        'Mara',
        'All four players walk from the tanker to the same steel pin on the loading dock.',
      ],
      [
        'pin-shoulder',
        'First carrier',
        'Ivo',
        'Mara',
        'Ivo picks up the pin in Classic. Mara watches in Realism.',
      ],
      [
        'pin-ground',
        'Drop point',
        'Ren',
        'Mara',
        'The server reports the same landing point to all four players.',
      ],
      [
        'pin-transfer',
        'Second carrier',
        'Ren',
        'Nell',
        'Nell takes the pin in Realism. Ren watches in Classic.',
      ],
      [
        'coupled',
        'The gate opens',
        'Ivo',
        'Nell',
        'Nell walks ' +
          route +
          ' metres through the siding. Delivery advances the team to the pier.',
      ],
    ]) {
      pair(
        cards,
        'freight',
        frame,
        'Tanker 13 · handoff',
        'Chapter 6B · ' + entry[0].room,
        title,
        classic + ' · Classic',
        real + ' · Realism',
        note +
          ' The developer checkpoint sets up the first objective with protected health and a quiet director. Movement and interaction use the ordinary controls.',
        freightPath,
        [classic.toLowerCase(), real.toLowerCase()],
      );
    }
  }
  const rosterPath = 'capacity/party.json';
  if (
    !preview ||
    (existsSync(join(root, rosterPath)) && raw<{ panels?: unknown }>(rosterPath).panels)
  ) {
    const { entry, panels, revive } = raw<{
      entry: {
        id: number;
        room: string;
        name: string;
        quality: string;
        style: string;
        screen: number[];
        team: { id: number }[];
      }[];
      panels: { name: string; lang: string; visible: number; snaps: number }[];
      revive: { hp: number[] };
    }>(rosterPath);
    const grades: Record<string, string> = {
      '0.75': 'Fastest',
      '1': 'Fast',
      '1.25': 'Balanced',
      '2': 'Sharp',
    };
    assert.equal(new Set(entry.map((r) => r.room)).size, 1);
    assert.equal(new Set(entry.map((r) => r.id)).size, 8);
    const label = (r: (typeof entry)[number]) =>
      (r.style === 'realistic' ? 'Realism' : 'Classic') + ' · ' + grades[r.quality];
    assert.deepEqual(new Set(entry.map((r) => r.style)), new Set(['classic', 'realistic']));
    assert.equal(new Set(entry.map((r) => grades[r.quality])).size, 4);
    assert.equal(new Set(entry.map(label)).size, 6);
    assert.equal(revive.hp.length, 8);
    assert.equal(new Set(revive.hp).size, 1);
    for (const i of [0, 4, 3, 1, 2, 5, 7, 6]) {
      const r = entry[i],
        panel = panels[i],
        name = panel.name.toLowerCase();
      assert(r.team.length === 7 && r.name === panel.name && grades[r.quality]);
      const shots = [
        ['formation', 'Formation'],
        ['contact', 'Contact'],
        ['aid', 'Revive'],
        ['equipped', 'Pickup'],
      ].map(([k, label]) => shot('capacity', k + '-' + name, label));
      const { width, height } = shots[0];
      assert(shots.every((t) => t.width === width && t.height === height));
      cards.push({
        key: 'capacity-' + name,
        section: 'Stills',
        group: 'Room at capacity',
        number: 'Room ' + r.room + ' · ' + (r.id === 1 ? 'Host' : 'Player ' + r.id),
        title: panel.name + ' · ' + label(r),
        note: 'Eight clients with seven teammates apiece. All received the same combat, revival and supply events. Switch moments, then move between players to keep that moment selected. These are separate cameras in a controlled Testing Room.',
        width,
        height,
        sequence: true,
        images: shots.map((t) => t.source),
        caption:
          r.screen.join(' × ') +
          ' render · ' +
          panel.lang +
          ' · ' +
          panel.snaps.toLocaleString('en-US') +
          ' snapshots',
        evidence: [ref('Session', rosterPath), ref('Frame details', 'capacity/shots.json')],
      });
    }
  }
  const attractions = [
    {
      id: 'wheel-final',
      name: 'Dream Wheel',
      number: 'One rider · 50 s',
      left: 'Rider in Realism',
      right: 'Classic spectator',
      moments: [
        ['station', 'Boarding platform'],
        ['lift', 'First lift'],
        ['horizon', 'Over the pier'],
        ['siding', 'Passing the support'],
        ['crest', 'At the top'],
        ['tower', 'Looking back'],
        ['return', 'Approach'],
        ['dock', 'Both back on the deck'],
      ],
      note: 'One player boards from the switch. The other watches from the pier. Both clients advance when the gondola returns. The test uses a step jump and protected health, with no random waves.',
    },
    {
      id: 'carousel-final',
      name: 'Carousel',
      number: 'Hold the pier · 60 s',
      left: 'Classic operator',
      right: 'Observer in Realism',
      moments: [
        ['idle', 'Before the switch'],
        ['start', 'Starting the motor'],
        ['working', 'The organ starts'],
        ['hold', 'Defending the platform'],
        ['done', 'Open the bridge'],
      ],
      note: 'Two players at the same defence in the amusement park. The test positions them at the switch with protected health. The director runs for the full hold. The stereo file covers the first fifteen seconds from the observer’s position.',
    },
  ];
  for (const v of attractions) {
    if (preview && !existsSync(join(root, v.id, v.moments.at(-1)![0] + '-ren.png'))) continue;
    for (const [frame, label] of v.moments) {
      pair(
        cards,
        v.id,
        frame,
        v.name,
        v.number,
        label,
        v.left,
        v.right,
        v.note,
        'runs/team/' + v.id + '.txt',
      );
      if (v.id === 'carousel-final') {
        cards
          .at(-1)!
          .evidence.push(ref('Audio', v.id + '/master.wav'), ref('Mix', v.id + '/master.json'));
      }
    }
  }
  const cover = 'cover/shots.json';
  if (!preview || existsSync(join(root, cover))) {
    for (const [frame, title] of [
      ['defence', 'Cover from the ground'],
      ['aid', 'Take a knee'],
      ['cover', 'Respond while giving aid'],
      ['resume', 'Return to the patient'],
      ['recovery', 'Both standing'],
    ]) {
      pair(
        cards,
        'cover',
        frame,
        'Assistance under pressure',
        'Two Realism clients',
        title,
        'Patient',
        'Helper',
        'Two views of one uninterrupted revival in the Testing Room. An additional action switches the arms to a different task while the helper keeps one knee down. Both players receive the same result.',
        'runs/team/cover.txt',
      );
    }
  }
  const old = 'previous',
    history = old + '/continuity.json';
  if (!preview || existsSync(join(root, history))) {
    const records = raw<
      Record<
        string,
        {
          owner: {
            guest?: number;
            snaps: number;
            id: number;
            entry: number;
            alive: boolean;
            room: string;
          };
          guest: {
            quality: string;
            entry: number;
            snaps: number;
            sockets: number;
            presentation: string;
            connected: boolean;
            worlds: number;
            sound: number;
          };
        }
      >
    >(history);
    const snapshots = Object.values(records).filter((x) => x.owner);
    const initial = records.invite.owner;
    assert.equal(snapshots.length, 12);
    for (const label of ['to-sharp', 'to-realistic']) {
      const before = records[label + '-joined'];
      for (const key of ['live', 'back', 'kept']) {
        const r = records[label + '-' + key];
        assert.equal(r.owner.guest, before.owner.guest);
        assert.equal(r.guest.entry, before.guest.entry);
        assert(r.guest.connected && r.guest.sockets === 1 && r.guest.snaps > before.guest.snaps);
        assert.equal(r.guest.presentation === before.guest.presentation, key === 'back');
      }
    }
    for (const [i, { owner, guest }] of snapshots.entries()) {
      assert(
        owner.alive &&
          owner.entry === initial.entry &&
          owner.id === initial.id &&
          owner.room === initial.room,
      );
      assert(!i || owner.snaps > snapshots[i - 1].owner.snaps);
      assert(guest.worlds === 1 && guest.sound === Number(guest.connected));
    }
    assert.deepEqual(
      ['to-sharp-joined', 'to-realistic-joined', 'restored'].map(
        (id) => records[id].guest.presentation,
      ),
      ['realistic', 'classic', 'realistic'],
    );
    for (const [id, title] of [
      ['ready', 'Initial positions'],
      ['contact', 'Shared hit'],
      ['lethal', 'Defeat'],
      ['fall', 'Fall'],
      ['rest', 'Aftermath'],
      ['shove', 'Two contacts'],
      ['palm', 'Partner reaction'],
      ['reload', 'Reload'],
      ['down', 'Partner down'],
      ['defence', 'Defending from the ground'],
      ['aid', 'Giving aid'],
      ['recovery', 'Both standing'],
      ['to-sharp-joined', 'Follow the original invitation'],
      ['to-sharp-live', 'Switch to Classic in the room'],
      ['to-realistic-joined', 'Return in Classic'],
      ['to-realistic-live', 'Switch to Realism in the room'],
      ['restored', 'Return in Realism'],
    ]) {
      const action = !(id.startsWith('to-') || id === 'restored');
      const style = !action && records[id].guest.presentation === 'classic' ? 'Classic' : 'Realism';
      pair(
        cards,
        old,
        id,
        'Checkpoint compatibility',
        action ? 'Live co-op' : 'Switching graphics',
        title,
        checkpoint.slice(0, 7),
        style,
        'The left player runs an unmodified build from the original checkpoint. ' +
          (action
            ? 'Both clients share the same Testing Room. The driver controls positions and spawns to isolate the action.'
            : 'The guest changed graphics three times per session with one socket and one player ID. Separate reloads checked that saved preferences and invitations survived a reconnect.'),
        history,
      );
    }
  }
}
