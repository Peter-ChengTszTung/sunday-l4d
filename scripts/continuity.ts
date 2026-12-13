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
    assert.equal(guest.quality, value);
    assert.equal(guest.comfortControls, presentation === 'realistic' ? 4 : 0);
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
  await wait("!document.getElementById('invite').hidden&&quality('lobby').value==='realistic'");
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
    const r = await inspect(id, value === 'realistic' ? 'realistic' : 'classic', value, true);
    assert(r.owner.guest && !seen.has(r.owner.guest));
    seen.add(r.owner.guest);
    await Promise.all([a.shot(id), capture(id + '-ren', r, page)]);
    return r;
  };
  let prior = initial.guest.entry;
  for (const [label, v, target] of [
    ['to-sharp', 'realistic', '2'],
    ['to-realistic', '2', 'realistic'],
  ]) {
    const start = await joinRoom(label + '-joined', v);
    assert.equal(start.guest.entry, prior);
    const style = start.guest.presentation;
    const note = `document.querySelector('${warning}')`;
    await choose(target);
    await wait('observer.snaps>' + (start.guest.snaps + 10) + '&& !' + note + '.hidden');
    await page.eval(note + ".scrollIntoView({block:'center',behavior:'instant'})");
    const warn = await inspect(label + '-request', style, target, true);
    assert.match(warn.guest.summary, /Reloading leaves this game/);
    assert.match(warn.guest.summary, /RELOAD AND LEAVE/);
    assert.equal(warn.guest.entry, prior);
    assert.equal(warn.owner.guest, start.owner.guest);
    await Promise.all([a.shot(label + '-warn'), capture(label + '-warn-ren', warn, page)]);
    await choose(v);
    await wait('observer.snaps>' + (warn.guest.snaps + 5) + '&& ' + note + '.hidden');
    const cancel = await inspect(label + '-cancel', style, v, true);
    assert.equal(cancel.owner.guest, start.owner.guest);
    assert.equal(cancel.guest.entry, prior);
    await choose(target);
    await wait('!' + note + '.hidden');
    await page.click(warning + ' button');
    await a.until('g.mates.size===0', 'explicit departure');
    await wait('performance.timeOrigin!==' + prior + "&&!document.getElementById('invite').hidden");
    const r = await inspect(
      label + '-lobby',
      target === '2' ? 'classic' : 'realistic',
      target,
      false,
    );
    assert.notEqual(r.guest.entry, prior);
    prior = r.guest.entry;
    await capture(label + '-lobby-ren', r, page);
  }
  const end = await joinRoom('restored', 'realistic');
  assert.equal(end.guest.entry, prior);
  assert.equal(seen.size, 4);
  console.log('Same checkpoint host across both reloads and rejoined presentations', first.room, [
    ...seen,
  ]);
}
