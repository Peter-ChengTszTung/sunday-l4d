// Headless end-to-end check: boots the server, joins two bots, walks one out
// of the safe room and verifies zombies wake, take damage and hurt players,
// then plays chapter 1's quest start to finish (teleporting between steps).
import { spawn } from 'node:child_process';
import WebSocket from 'ws';
import { getLevel } from '../shared/chapters';
import { F, cellOf } from '../shared/level';
import {
  TILE,
  STOREY,
  PSTATE,
  ZT,
  WEAPONS,
  ANIM,
  ANIM_MED,
  animMed,
  weaponIndex,
} from '../shared/constants';
import {
  ZombieTable,
  type ClientMsg,
  type GameEvent,
  type ServerMsg,
  type Snapshot,
} from '../shared/protocol';

// Random port so parallel runs (e.g. several agents) do not collide.
const PORT = Number(process.env.SMOKE_PORT) || 4000 + Math.floor(Math.random() * 900);
const server = spawn('npx', ['tsx', 'server/index.ts'], {
  env: { ...process.env, PORT: String(PORT), HOLDOUT_SCALE: '0.03' },
  stdio: ['ignore', 'pipe', 'inherit'],
});
const L = getLevel(0),
  MAP = L.def;
const fail = (msg: string): never => {
  console.error('FAIL:', msg);
  server.kill();
  process.exit(1);
};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface Bot {
  ws: WebSocket;
  id: number;
  room: string;
  /** Pickups taken at join (includes thinned loot). */ taken: Set<number>;
  snap: Snapshot | null;
  zt: ZombieTable;
  events: GameEvent[];
  send(m: ClientMsg): void;
}
function bot(name: string, room: string): Promise<Bot> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://localhost:${PORT}/ws`);
    const b: Bot = {
      ws,
      id: 0,
      room: '',
      taken: new Set(),
      snap: null,
      zt: new ZombieTable(),
      events: [],
      send: (m) => ws.send(JSON.stringify(m)),
    };
    ws.on('open', () => b.send({ t: 'j', name, room, ch: 0 }));
    ws.on('error', reject);
    ws.on('message', (raw) => {
      const m = JSON.parse(raw.toString()) as ServerMsg;
      if (m.t === 'w') {
        b.id = m.id;
        b.room = m.room;
        b.taken = new Set(m.taken);
        resolve(b);
      } else if (m.t === 's') {
        b.snap = b.zt.snapshot(m);
        b.events.push(...m.ev);
      }
    });
  });
}

await new Promise<void>((resolve) =>
  server.stdout!.on('data', (d: Buffer) => {
    if (d.toString().includes('running at')) resolve();
  }),
);
const page = await fetch(`http://localhost:${PORT}/`).then((r) => r.text());
if (!page.includes('Chibi Outbreak')) fail('index.html not served');

const a = await bot('Alpha', 'TEST');
const b = await bot('Beta', 'TEST');
if (a.room !== 'TEST' || a.id === b.id) fail('room join');
await sleep(500); // past the server's post-teleport grace (TP_GRACE), so the bots' first moves count
if (a.snap?.p.length !== 2) fail(`expected 2 players, saw ${a.snap?.p.length}`);
const dormant = a.snap!.z.length;
if (dormant < 10) fail(`expected wandering zombies, saw ${dormant}`);
console.log(`ok: 2 players joined room ${a.room}, ${dormant} wanderers placed`);

// Pick up the first weapon and medkit in the chapter (loot thinning may hide some medkits; b's join only reveals more).
const gun = MAP.pickups.find(
  (p) => p.kind === 'smg' || p.kind === 'shotgun' || p.kind === 'rifle',
)!;
const kit = MAP.pickups.find((p) => p.kind === 'medkit' && !a.taken.has(p.id))!;
if (!kit) fail('no medkit left after loot thinning');
a.send({ t: 'p', x: gun.x, y: gun.y, z: gun.z, ry: 0, rx: 0, w: 0, a: 0 });
await sleep(100);
a.send({ t: 'u', id: gun.id });
a.send({ t: 'p', x: kit.x, y: kit.y, z: kit.z, ry: 0, rx: 0, w: 1, a: 0 });
await sleep(100);
a.send({ t: 'u', id: kit.id });
await sleep(200);
if (!a.events.some((e) => e[0] === 'got' && e[1] === a.id)) fail('pickup not granted');
// The start room's guns are stacks (Level.stacks): they stay for teammates, and each survivor gets one.
if (!L.stacks().has(gun.id)) fail('start safe-room gun is not a stack');
if (b.events.some((e) => e[0] === 'pk' && e[1] === gun.id))
  fail('a safe-room stack vanished for teammates');
a.send({ t: 'u', id: gun.id });
b.send({ t: 'p', x: gun.x, y: gun.y, z: gun.z, ry: 0, rx: 0, w: 0, a: 0 });
await sleep(100);
b.send({ t: 'u', id: gun.id });
await sleep(200);
if (!b.events.some((e) => e[0] === 'got' && e[1] === b.id && e[2] === gun.id))
  fail('a teammate could not take from the stack');
if (a.events.filter((e) => e[0] === 'got' && e[1] === a.id && e[2] === gun.id).length !== 1)
  fail('a stack was granted twice to one survivor');
// A weapon out on the map is single-use: gone for teammates once taken.
const loose = MAP.pickups.find(
  (p) =>
    WEAPONS.some((w) => w.id === p.kind && w.slot === 'primary') &&
    !L.stacks().has(p.id) &&
    !a.taken.has(p.id),
)!;
a.send({ t: 'p', x: loose.x, y: loose.y, z: loose.z, ry: 0, rx: 0, w: 0, a: 0 });
await sleep(100);
a.send({ t: 'u', id: loose.id });
await sleep(200);
if (!b.events.some((e) => e[0] === 'pk' && e[1] === loose.id))
  fail('weapon pickup did not disappear for teammates');
b.send({ t: 'p', x: loose.x, y: loose.y, z: loose.z, ry: 0, rx: 0, w: 0, a: 0 });
await sleep(100);
b.send({ t: 'u', id: loose.id });
await sleep(200);
if (b.events.some((e) => e[0] === 'got' && e[1] === b.id && e[2] === loose.id))
  fail('a taken weapon was granted twice');
if (a.snap!.p.find((p) => p[0] === a.id)![9] !== 1) fail('medkit not carried');
// Ammo piles serve each survivor once and never vanish for teammates.
const pile = MAP.pickups.find((p) => p.kind === 'ammo' && !a.taken.has(p.id))!;
a.send({ t: 'p', x: pile.x, y: pile.y, z: pile.z, ry: 0, rx: 0, w: 1, a: 0 });
await sleep(100);
a.send({ t: 'u', id: pile.id });
a.send({ t: 'u', id: pile.id });
await sleep(200);
if (a.events.filter((e) => e[0] === 'got' && e[1] === a.id && e[2] === pile.id).length !== 1)
  fail('ammo pile should serve a survivor exactly once');
if (b.events.some((e) => e[0] === 'pk' && e[1] === pile.id))
  fail('ammo pile disappeared for a teammate');
console.log('ok: pickups work');
// Beta waits back in the start room: the horde goes for one survivor at a time, and one in a safe room never draws it.
{
  const s = MAP.spawns[1] ?? MAP.spawns[0];
  for (let i = 0; i < 4; i++) {
    b.send({ t: 'p', x: s.x, y: s.y ?? 0, z: s.z, ry: 0, rx: 0, w: 0, a: 0 });
    await sleep(60);
  }
}

// Start rooms are sealed until step 1 (usually "use the radio") opens the door: do that first.
const first = MAP.steps[0];
if (first.kind === 'use') {
  const t = MAP.pickups[first.target!];
  for (const [dx, dz] of [
    [0, 1],
    [0, -1],
    [1, 0],
    [-1, 0],
    [1, 1],
    [-1, 1],
    [1, -1],
    [-1, -1],
  ]) {
    if (L.solidAt(cellOf(t.x) + dx, cellOf(t.z) + dz, 0)) continue;
    a.send({ t: 'p', x: t.x + dx * TILE, y: t.y, z: t.z + dz * TILE, ry: 0, rx: 0, w: 1, a: 0 });
    break;
  }
  await sleep(100);
  a.send({ t: 'u', id: t.id });
  await sleep(300);
  if (a.snap!.q !== 1) fail('first quest step (use) did not complete');
}
// Walk Alpha out of the safe room (a cell ~12 tiles away, not safe floor) and wait for the horde to engage.
const field = L.distanceField(
  [L.nodeAt(MAP.spawns[0].x, MAP.spawns[0].y ?? 0, MAP.spawns[0].z)],
  L.doorsAfter(1),
);
let outside = -1;
for (let i = 0; i < field.length; i++)
  if (field[i] >= 12 && field[i] < 16 && MAP.floor[i] !== F.SAFE && !MAP.solid[i] && !MAP.ramp[i]) {
    outside = i;
    break;
  }
if (outside < 0) fail('no open cell near the start');
const pos = L.centre(outside);
const walk = setInterval(
  () => a.send({ t: 'p', x: pos.x, y: pos.y, z: pos.z, ry: Math.PI, rx: 0, w: 1, a: 0 }),
  50,
);
let hurt = false,
  kills = 0;
for (let i = 0; i < 400 && !(hurt && kills >= 3); i++) {
  await sleep(50);
  hurt ||= a.events.some((e) => e[0] === 'hurt' && e[1] === a.id);
  // Shoot whatever is closest (claims a head hit, as the real client would).
  const near = a
    .snap!.z.filter((z) => Math.hypot(z[2] - pos.x, z[3] - pos.z) < 12)
    .sort(
      (p, q) => Math.hypot(p[2] - pos.x, p[3] - pos.z) - Math.hypot(q[2] - pos.x, q[3] - pos.z),
    )[0];
  if (near && hurt) a.send({ t: 'f', w: 1, h: [[near[0], 0, 1]], e: [near[2], 1, near[3]] });
  kills = a.events.filter((e) => e[0] === 'zdie' && e[6] === a.id).length;
}
clearInterval(walk);
if (!hurt) fail('zombies never reached the player');
if (kills < 3) fail(`expected kills, got ${kills}`);
if (!b.events.some((e) => e[0] === 'shot' && e[1] === a.id)) fail('shots not relayed to teammate');
console.log(`ok: zombies attacked, ${kills} killed, shots relayed`);

// New weapons: a Desert Eagle round through two walkers in a line, then a Bloop Tube grenade.
const DEAGLE = weaponIndex('deagle'),
  LAUNCHER = weaponIndex('launcher');
const hold = () =>
  a.send({ t: 'p', x: pos.x, y: pos.y, z: pos.z, ry: Math.PI, rx: 0, w: DEAGLE, a: 0 });
const walkersInSight = () =>
  a
    .snap!.z.filter(
      (z) =>
        z[1] === ZT.WALKER &&
        Math.hypot(z[2] - pos.x, z[3] - pos.z) < 30 &&
        L.hasLOS(pos.x, pos.y + 1.2, pos.z, z[2], z[6] + 1.2, z[3], a.snap!.g),
    )
    .sort(
      (p, q) => Math.hypot(p[2] - pos.x, p[3] - pos.z) - Math.hypot(q[2] - pos.x, q[3] - pos.z),
    );
let pierced = false;
for (let i = 0; i < 80 && !pierced; i++) {
  hold();
  const w = walkersInSight();
  if (w.length < 2) {
    await sleep(100);
    continue;
  }
  const near = w[0],
    far = w[w.length - 1];
  a.send({
    t: 'f',
    w: DEAGLE,
    h: [
      [near[0], 1, 0],
      [far[0], 1, 0],
    ],
    e: [far[2], 1, far[3]],
  });
  await sleep(500);
  pierced = a.events.some((e) => e[0] === 'zdie' && e[1] === far[0] && e[6] === a.id);
}
if (!pierced) fail('a piercing Desert Eagle round did not kill the second walker in line');
let boomed = false;
for (let i = 0; i < 80 && !boomed; i++) {
  hold();
  const t = walkersInSight()[0];
  if (!t) {
    await sleep(100);
    continue;
  }
  a.send({ t: 'g', x: t[2], y: t[6] + 0.1, z: t[3] }); // no grenade in flight: ignored
  await sleep(150);
  if (a.events.some((e) => e[0] === 'blast'))
    fail('a grenade impact claim without a launch was accepted');
  await sleep(250);
  // Like the real client: number the shell, and claim the impact only after its time of flight.
  const seq = i + 1,
    flight = Math.hypot(t[2] - pos.x, t[3] - pos.z) / WEAPONS[LAUNCHER].blast!.speed;
  a.send({ t: 'f', w: LAUNCHER, h: [], e: [t[2], t[6] + 0.1, t[3]], n: seq });
  await sleep(flight * 1000 + 80);
  a.send({ t: 'g', x: t[2], y: t[6] + 0.1, z: t[3], n: seq });
  await sleep(250);
  if (!a.events.some((e) => e[0] === 'blast' && e[1] === a.id)) fail('grenade blast not applied');
  boomed = a.events.some((e) => e[0] === 'zdie' && e[1] === t[0] && e[6] === a.id);
  if (!boomed) fail('the grenade did not kill the walker at ground zero');
}
if (!boomed) fail('no walker in sight for the grenade test');
console.log('ok: piercing Desert Eagle round and grenade blast validated');

// Mounted guns: Beta can't fire one it isn't manning; Alpha mans chapter 1's first one, fires it, lets go.
{
  const M = MAP.mounts[0];
  if (!M) fail('chapter 1 has no mounted gun (a Big Hold On needs one)');
  const MW = weaponIndex(M.kind);
  const shots = (bt: Bot, who: Bot) =>
    bt.events.filter((e) => e[0] === 'shot' && e[1] === who.id && e[2] === MW).length;
  b.send({ t: 'f', w: MW, h: [], e: [M.x, M.y + 1, M.z - 5], n: 900 });
  await sleep(200);
  if (shots(a, b)) fail('a mounted gun fired by a survivor who is not manning it was accepted');
  const near = { x: M.x + Math.sin(M.yaw) * 1.2, z: M.z + Math.cos(M.yaw) * 1.2 };
  for (let i = 0; i < 6; i++) {
    a.send({ t: 'p', x: near.x, y: M.y, z: near.z, ry: M.yaw, rx: 0, w: 1, a: 0 });
    await sleep(60);
  }
  a.send({ t: 'm', id: M.id });
  await sleep(250);
  if (!a.events.some((e) => e[0] === 'mount' && e[1] === a.id && e[2] === M.id))
    fail('manning a mounted gun was refused');
  if (a.snap!.p.find((p) => p[0] === a.id)![15] !== M.id)
    fail('snapshot does not show the gunner on the mount');
  b.send({ t: 'm', id: M.id });
  await sleep(200);
  if (b.events.some((e) => e[0] === 'mount' && e[1] === b.id && e[2] === M.id))
    fail('two survivors manned the same gun');
  a.send({
    t: 'f',
    w: MW,
    h: [],
    e: [M.x - Math.sin(M.yaw) * 20, M.y + 1, M.z - Math.cos(M.yaw) * 20],
    n: 901,
  });
  await sleep(250);
  if (!shots(b, a)) fail("the gunner's mounted-gun shot was not relayed");
  a.send({ t: 'm', id: -1 });
  await sleep(250);
  if (!a.events.some((e) => e[0] === 'mount' && e[1] === a.id && e[2] === -1))
    fail('letting go of the mounted gun failed');
  for (let i = 0; i < 6; i++) {
    a.send({ t: 'p', x: pos.x, y: pos.y, z: pos.z, ry: Math.PI, rx: 0, w: 1, a: 0 });
    await sleep(60);
  }
  console.log(`ok: mounted ${M.kind} manned, fired and let go`);
}

// A crouch can share a snapshot with a reload or a medical item without changing its index.
for (const [busy, what] of [
  [ANIM.RELOAD, 'reloading'],
  [ANIM.CROUCH | (ANIM.HEAL + 1 * ANIM_MED), 'patching up while crouched'],
] as const) {
  a.send({ t: 'p', x: pos.x, y: pos.y, z: pos.z, ry: Math.PI, rx: 0, w: 1, a: busy });
  await sleep(150);
  const seen = b.snap!.p.find((p) => p[0] === a.id)![11];
  if (a.snap!.p.find((p) => p[0] === a.id)![7] !== PSTATE.ALIVE) break; // already bitten down: the revive check below covers that
  if ((seen & busy) !== busy) fail(`a teammate ${what} is not shown (anim ${seen})`);
  if (busy & ANIM.HEAL && animMed(seen) !== 1)
    fail(`the med a teammate uses is not shown (anim ${seen})`);
}
console.log('ok: reloading and patching up while crouched are shown to the team');

// Let Alpha go down, then have Beta revive.
for (let i = 0; i < 600; i++) {
  await sleep(50);
  a.send({ t: 'p', x: pos.x, y: pos.y, z: pos.z, ry: Math.PI, rx: 0, w: 1, a: 0 });
  if (a.snap!.p.find((p) => p[0] === a.id)![7] === PSTATE.DOWN) break;
}
if (a.snap!.p.find((p) => p[0] === a.id)![7] !== PSTATE.DOWN) fail('player never went down');
// Downed, Alpha's own busy bits (here a reload) are not shown to the team.
a.send({ t: 'p', x: pos.x, y: pos.y, z: pos.z, ry: Math.PI, rx: 0, w: 1, a: ANIM.RELOAD });
// Beta claims REVIVE itself: only the server may set it (while the revive is really going).
b.send({ t: 'p', x: pos.x + 1, y: pos.y, z: pos.z, ry: 0, rx: 0, w: 0, a: ANIM.REVIVE });
await sleep(150);
if (a.snap!.p.find((p) => p[0] === b.id)![11] & ANIM.REVIVE)
  fail('a client-claimed ANIM.REVIVE was echoed before any revive');
if (b.snap!.p.find((p) => p[0] === a.id)![11] & ANIM.RELOAD)
  fail('a downed survivor is shown reloading');
b.send({ t: 'r', id: a.id });
let revived = false,
  sawRevive = false;
for (let i = 0; i < 100 && !revived; i++) {
  await sleep(50);
  b.send({ t: 'p', x: pos.x + 1, y: pos.y, z: pos.z, ry: 0, rx: 0, w: 0, a: 0 });
  if (a.snap!.p.find((p) => p[0] === b.id)![11] & ANIM.REVIVE) sawRevive = true;
  // Beta keeps the area clear while helping (head-shot claims with the pistol).
  const near = b.snap!.z.filter((z) => Math.hypot(z[2] - pos.x, z[3] - pos.z) < 10)[0];
  if (near) b.send({ t: 'f', w: 0, h: [[near[0], 0, 1]], e: [near[2], 1, near[3]] });
  revived = a.events.some((e) => e[0] === 'revived' && e[1] === a.id);
}
if (!revived)
  fail(
    `revive did not complete: beta state ${b.snap!.p.find((p) => p[0] === b.id)![7]}, alpha ${a.snap!.p.find((p) => p[0] === a.id)![7]}, zombies near ${a.snap!.z.filter((z) => Math.hypot(z[2] - pos.x, z[3] - pos.z) < 3).length}`,
  );
if (!sawRevive) fail('the reviver was never shown reviving (ANIM.REVIVE)');
console.log('ok: down + revive work (reviver shown reviving)');

// Quest: play every step of the chapter, teleporting the bots where each step needs them.
const stay = (bot: Bot, x: number, z: number, y: number) =>
  bot.send({ t: 'p', x, y, z, ry: 0, rx: 0, w: 0, a: 0 });
const both = (x: number, z: number, y = 0) => {
  stay(a, x, z, y);
  stay(b, x + 0.4, z, y);
};
const curStep = () => a.snap!.q;
/** Tile (tx,tz) on storey lv is walkable right now. */
const tileFree = (x: number, z: number, lv = 0) => !L.solidAt(cellOf(x), cellOf(z), a.snap!.g, lv);
/** A walkable spot next to a solid objective machine (on its storey). */
const besideObj = (x: number, z: number, lv: number) => {
  for (const [dx, dz] of [
    [0, 1],
    [0, -1],
    [1, 0],
    [-1, 0],
    [1, 1],
    [-1, 1],
    [1, -1],
    [-1, -1],
  ])
    if (tileFree(x + dx * TILE, z + dz * TILE, lv)) return { x: x + dx * TILE, z: z + dz * TILE };
  return { x, z };
};
let won = false;
for (let guard = 0; guard < 2000 && !won; guard++) {
  const i = curStep(),
    s = MAP.steps[i];
  // Keep both bots alive through the quest (revive if a stray zombie downed someone).
  for (const [bot, other] of [
    [a, b],
    [b, a],
  ] as const)
    if (bot.snap!.p.find((p) => p[0] === other.id)?.[7] === PSTATE.DOWN)
      bot.send({ t: 'r', id: other.id });
  if (s.kind === 'reach' || s.kind === 'gather') {
    const ar = s.area!,
      lv = ar.lv ?? 0;
    let x = ((ar.x0 + ar.x1 + 1) / 2) * TILE,
      z = ((ar.z0 + ar.z1 + 1) / 2) * TILE;
    if (!tileFree(x, z, lv))
      for (let tz = ar.z0; tz <= ar.z1; tz++)
        for (let tx = ar.x0; tx <= ar.x1; tx++)
          if (!L.solidAt(tx, tz, a.snap!.g, lv)) {
            x = (tx + 0.5) * TILE;
            z = (tz + 0.5) * TILE;
          }
    both(x, z, lv * STOREY);
  } else if (s.kind === 'use') {
    const t = MAP.pickups[s.target!],
      at = besideObj(t.x, t.z, L.storeyOf(t.y));
    both(at.x, at.z, t.y);
    await sleep(60);
    a.send({ t: 'u', id: t.id });
  } else if (s.kind === 'collect') {
    const item = MAP.pickups.find(
      (p) =>
        p.kind === 'item' &&
        p.group === s.group &&
        !a.events.some((e) => e[0] === 'pk' && e[1] === p.id),
    );
    if (item) {
      both(item.x, item.z, item.y);
      await sleep(60);
      a.send({ t: 'u', id: item.id });
    }
  } else both(s.at.x, s.at.z, s.at.y ?? 0);
  await sleep(80);
  won = a.events.some((e) => e[0] === 'end' && e[1] === 1);
  if (a.events.some((e) => e[0] === 'end' && e[1] === 0))
    fail(`squad wiped during quest step ${i + 1}`);
}
if (!won) fail(`quest stalled at step ${curStep() + 1}: ${MAP.steps[curStep()]?.objective}`);
const end = a.events.find((e) => e[0] === 'end' && e[1] === 1)!;
if (end[5] !== 1 % 1 && end[5] === undefined) fail('win did not name the next chapter');
console.log(`ok: all ${MAP.steps.length} quest steps of "${MAP.title}" completed, chapter won`);

// Lobby: listed rooms, and creating a (Hard) room that starts in a chapter's first checkpoint safe room.
const cpStep = MAP.steps.findIndex((s) => s.kind === 'gather' && s.checkpoint);
const c = await new Promise<Bot>((resolve, reject) => {
  const ws = new WebSocket(`ws://localhost:${PORT}/ws`);
  const bt: Bot = {
    ws,
    id: 0,
    room: '',
    taken: new Set(),
    snap: null,
    zt: new ZombieTable(),
    events: [],
    send: (m) => ws.send(JSON.stringify(m)),
  };
  ws.on('open', () =>
    bt.send({ t: 'j', name: 'Gamma', room: '', create: true, ch: 0, cp: cpStep, diff: 'hard' }),
  );
  ws.on('error', reject);
  ws.on('message', (raw) => {
    const m = JSON.parse(raw.toString()) as ServerMsg;
    if (m.t === 'w') {
      bt.id = m.id;
      bt.room = m.room;
      if (m.step !== cpStep + 1)
        fail(`safe-room start began at step ${m.step}, expected ${cpStep + 1}`);
      if (m.diff !== 'hard') fail(`created room reports difficulty ${m.diff}, expected hard`);
      resolve(bt);
    } else if (m.t === 's') {
      bt.snap = bt.zt.snapshot(m);
      bt.events.push(...m.ev);
    }
  });
});
await sleep(300);
const me3 = c.snap!.p.find((p) => p[0] === c.id)!;
if (!L.inRect(me3[1], me3[2], me3[3], MAP.steps[cpStep].area!))
  fail('safe-room start did not spawn the player inside the safe room');
const listed = (await fetch(`http://localhost:${PORT}/api/rooms`).then((r) => r.json())) as {
  code: string;
  step: number;
  diff?: string;
}[];
if (!listed.some((r) => r.code === c.room && r.step === cpStep + 2 && r.diff === 'hard'))
  fail(`room list does not show the new room: ${JSON.stringify(listed)}`);
console.log(
  `ok: room list works; new Hard room ${c.room} started in safe room (step ${cpStep + 1})`,
);
c.ws.close();

a.ws.close();
b.ws.close();
await sleep(200);
server.kill();
console.log('SMOKE TEST PASSED');
process.exit(0);
