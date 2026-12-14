// Compare real HUD captures in addition to the frozen chapter cameras.
// The original development run exists only in the checkout that took it.
// Never use a reboot of today's client as a substitute on another machine.
import assert from 'node:assert/strict';
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { href, raw, ref, root, table, type TableRow } from './files';
import type { Card } from './reader';

interface Reading {
  size: number[];
  frames: number;
  fps: number;
  p95Ms: number;
  linkedPrograms: number;
  gpuMs: number | null;
  renderCpuMs: number;
  meanDraws: number;
}
export function opening(cards: Card[]) {
  const source = join(root, '..', 'graphics');
  const runs = new Map([
    ['realism-start', 'Original'],
    ['sharp-final', 'Classic'],
    ['realism-final', 'Realism'],
  ]);
  if (!existsSync(join(source, 'realism-start/results.json'))) runs.delete('realism-start');
  const rows: TableRow[] = [];
  const samples = Array.from(runs, ([dir, label]) => {
    const dest = 'opening/' + dir + '/';
    mkdirSync(join(root, dest), { recursive: true });
    for (const f of ['game.png', 'character.png', 'results.json'])
      copyFileSync(join(source, dir, f), join(root, dest, f));
    const path = dest + 'results.json';
    const {
      game: g,
      character,
      presentation,
    } = raw<{ game: Reading; character: Reading; presentation?: string }>(path);
    if (dir !== 'realism-start')
      assert.equal(presentation, dir === 'sharp-final' ? 'classic' : 'realistic');
    for (const r of [g, character]) {
      assert.equal(r.frames, 120);
      assert.deepEqual(r.size, [1152, 648]);
      assert(r.linkedPrograms > 0 && r.meanDraws > 0 && r.fps > 0);
    }
    rows.push([
      href(label, path),
      g.fps,
      g.p95Ms,
      g.renderCpuMs,
      g.gpuMs ?? '—',
      g.meanDraws,
      g.linkedPrograms,
    ]);
    return { dest, label, path };
  });
  for (const [key, title, note] of [
    [
      'game',
      'Opening the first chapter',
      'Separate private rooms at spawn, with the timing panel visible. Look at the narrative panel, captions, objectives, teammate feed, health and inventory. Room codes, effects and animation phase can vary.',
    ],
    [
      'character',
      'Walker in the guide',
      'The same pose controls and camera distance in the development guide. The guide keeps its original interface while the selected renderer supplies the model.',
    ],
  ]) {
    cards.push({
      section: 'Interface',
      group: 'Opening comparison',
      key: 'opening-' + key,
      title,
      number: 'Desktop · 120 frames',
      note,
      images: samples.map(({ label, dest }) => ref(label, dest + key + '.png')),
      width: 1152,
      height: 648,
      evidence: samples.map(({ label, path }) => ref(label + ' data', path)),
      caption: '1152 × 648 · Chromium · WebGL2',
    });
  }
  return `<h3>Starting a private room</h3>
   <p>Development server at 1152 × 648. Each client enters the laundromat with a calm director. The profiler samples 120 frames after 20 warmup frames. CPU measures render submission here. GPU is the PlayCanvas profiler reading and can include overlapping passes. These timings describe an idle opening scene. Compare the <a href="#opening-game">in-game HUD</a> and <a href="#opening-character">walker study</a>.</p>
   ${table(['Build', 'FPS', 'p95 ms', 'CPU ms', 'GPU ms', 'Draws', 'GL programs'], rows)}`;
}
