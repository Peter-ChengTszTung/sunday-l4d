// An unmodified checkpoint is the host here. The release guest now
// follows the original invitation without debug input or debug state.
// Keep the host alive while the guest changes styles in both directions.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { CdpPage } from './cdp';
import type { Player } from './cooperative';
import { qualityHooks, waitForQuality, type Report } from './quality';

export async function restore(
  a: Player,
  b: Player,
  url: string,
  code: string,
  dir: string,
  capture: (id: string, pose: unknown, page: CdpPage) => Promise<void>,
) {
  const page = b.page;
  const wait = (cond: string) => waitForQuality(page, cond);
  const host = () =>
    a.call<{
      snaps: number;
      id: number;
      guest?: number;
      room: string;
      entry: number;
      peers: number;
      alive: boolean;
    }>(`
 return {snaps:q.snaps,id:m.id,guest:peer()?.id,room:location.hash,entry:performance.timeOrigin,peers:g.mates.size,alive:g.state().inGame&&g.net.ws.readyState===1}
 `);
  const first = await host();
  const seen = new Set([first.guest]);
  assert(first.alive && first.guest && first.room === '#' + code);
  const observations: Record<string, unknown> = { first };
  let last = first.snaps;
  let latest: Report | undefined;
  async function inspect(id: string, presentation: string, value: string, inRoom: boolean) {
    await wait('document.documentElement.dataset.presentation===' + JSON.stringify(presentation));
    await a.until('q.snaps>' + last, 'host continues receiving');
    const [owner, guest] = await Promise.all([host(), page.eval<Report>('bench()')]);
    assert.equal(owner.entry, first.entry);
    assert.equal(owner.room, first.room);
    assert.equal(owner.id, first.id);
    assert.equal(owner.peers, +inRoom);
    assert(owner.alive && owner.snaps > last);
    last = owner.snaps;
    assert.equal(guest.worlds, 1);
    assert.equal(guest.sound, +inRoom);
    assert.equal(guest.connected, inRoom);
    assert.equal(guest.sockets, +inRoom);
    assert.equal(guest.mode, value);
    assert.equal(guest.quality, '2');
    assert.deepEqual(guest.pause, [value, '2']);
    const same = latest?.entry === guest.entry;
    const built = presentation === 'realistic' && (!same || latest?.presentation !== presentation);
    assert.equal(guest.comfortControls, (same ? latest!.comfortControls : 0) + (built ? 4 : 0));
    latest = guest;
    assert.equal(guest.styles, 1);
    assert.equal(guest.activeCameras, 1);
    assert(!guest.lost && !guest.status);
    assert.equal(guest.presentation, presentation);
    assert.equal(await page.eval('location.hash'), first.room);
    if (inRoom) assert.equal(await page.eval('engine.stats.audio.running'), 1);
    const record = { owner, guest };
    observations[id] = record;
    writeFileSync(join(dir, 'continuity.json'), JSON.stringify(observations, null, 2) + '\n');
    console.log(
      id,
      owner.id,
      owner.guest,
      owner.room,
      owner.snaps,
      guest.snaps,
      presentation,
      value,
    );
    return record;
  }
  // End this guest's automated Testing Room session deliberately. None
  // of the following connections depends on window.__game on the guest.
  await page.init(qualityHooks);
  await page.goto(url + '/?name=Ren&lang=en#' + code);
  await a.until('g.mates.size===0', 'return to invite');
  await wait("!document.getElementById('invite').hidden&&mode('lobby').value==='realistic'");
  const initial = await inspect('invite', 'realistic', 'realistic', false);
  const warning = '#pausegfx .gfxnote[role=status]';
  const choose = (value: string) => page.eval(`pick('pause',${JSON.stringify(value)})`);
  const joinRoom = async (id: string, value: string) => {
    await page.click('#joininvite');
    await a.until('g.mates.size===1&&peer()?.chibi.group.enabled', 'guest in host view', 45000);
    await wait('observer.snaps>9&&engine.stats.audio.running===1');
    await page.eval('document.exitPointerLock()');
    await page.eval('new Promise(r=>setTimeout(r,250))');
    if (await page.eval("document.getElementById('pause').hidden")) await b.key('Escape');
    await wait("!document.getElementById('pause').hidden");
    const r = await inspect(id, value, value, true);
    assert(r.owner.guest && !seen.has(r.owner.guest));
    seen.add(r.owner.guest);
    await Promise.all([a.shot(id), capture(id + '-ren', r, page)]);
    return r;
  };
  let prior = initial.guest.entry;
  for (const [label, v, target] of [
    ['to-sharp', 'realistic', 'classic'],
    ['to-realistic', 'classic', 'realistic'],
  ]) {
    const start = await joinRoom(label + '-joined', v);
    assert.equal(start.guest.entry, prior);
    const note = `document.querySelector('${warning}')`;
    let count = start.guest.snaps;
    for (const [step, mode] of [
      ['live', target],
      ['back', v],
      ['kept', target],
    ]) {
      await choose(mode);
      await wait(
        `document.documentElement.dataset.presentation==='${mode}'&&observer.snaps>${count + 8}&&engine.stats.audio.running===1`,
      );
      await page.eval("mode('pause').scrollIntoView({block:'center',behavior:'instant'})");
      const id = label + '-' + step;
      const changed = await inspect(id, mode, mode, true);
      assert.equal(changed.guest.summary, '');
      assert(await page.eval(note + '.hidden'));
      assert.equal(changed.guest.entry, prior);
      assert.equal(changed.owner.guest, start.owner.guest);
      assert.equal(changed.guest.sockets, 1);
      assert.deepEqual(changed.guest.draft, start.guest.draft);
      count = changed.guest.snaps;
      if (step === 'live') await Promise.all([a.shot(id), capture(id + '-ren', changed, page)]);
    }

    // Preserve the original reconnect test independently of switching.
    // The driver deliberately reloads after all continuity assertions.
    await page.eval('setTimeout(()=>location.reload(),45)');
    await a.until('g.mates.size===0', 'deliberate reconnect between fixtures');
    await wait('performance.timeOrigin!==' + prior + "&&!document.getElementById('invite').hidden");
    const r = await inspect(label + '-lobby', target, target, false);
    assert.notEqual(r.guest.entry, prior);
    assert.equal(r.guest.visited, 1);
    assert.deepEqual(r.guest.prohibited, []);
    prior = r.guest.entry;
    await capture(label + '-lobby-ren', r, page);
  }
  const end = await joinRoom('restored', 'realistic');
  assert.equal(end.guest.entry, prior);
  assert.equal(seen.size, 4);
  console.log(
    'One checkpoint host, six live changes and independent reconnect checks',
    first.room,
    [...seen],
  );
}
