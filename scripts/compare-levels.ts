// The renderers have radically different bounds. Compare the actual
// constructed simulation inputs with a fresh build of the original maps.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { CHAPTERS, getLevel, nextChapter } from '../shared/chapters';
import { TESTROOM_CH } from '../shared/testroom';
import { checkpoint, originalClient } from './checkpoint';

const { scratch, dispose } = originalClient();
try {
  const from = (path: string) => join(scratch, 'shared', path);
  // Prototype functions aren't part of the instance comparison.
  for (const file of [
    'constants.ts',
    'level.ts',
    'geom.ts',
    'bosses.ts',
    'quests.ts',
    'specials.ts',
    'wayfind.ts',
  ]) {
    assert(
      readFileSync(from(file)).equals(readFileSync(join('shared', file))),
      file + ' differs from ' + checkpoint,
    );
    console.log('Identical gameplay source', file);
  }
  const old: typeof import('../shared/chapters') = await import(
    pathToFileURL(from('chapters/index.ts')).href
  );
  assert.notEqual(old.getLevel, getLevel);
  assert.deepEqual(CHAPTERS, old.CHAPTERS);
  let nodes = 0,
    positions = 0,
    steps = 0;
  for (const { index, id } of [...CHAPTERS, { index: TESTROOM_CH, id: 'testroom' }]) {
    const current = getLevel(index),
      before = old.getLevel(index);
    assert.notEqual(current, before);
    assert.equal(nextChapter(index), old.nextChapter(index));
    // Compare the contents, including the private column and edge arrays.
    // Extract at the root because each copy has its own Level prototype.
    const now = Object.entries(current),
      then = Object.entries(before);
    assert.deepEqual(
      now.map(([k]) => k),
      then.map(([k]) => k),
    );
    const keys = new Set(now.map(([k]) => k));
    for (const field of ['def', 'adj', 'colN', 'col', 'colDoor', 'colRamp'])
      assert(keys.has(field), field);
    for (const [i, [name, value]] of now.entries()) {
      const previous = then[i][1];
      assert(isDeepStrictEqual(value, previous), id + ' changed ' + name);
      if (ArrayBuffer.isView(value))
        assert(
          Buffer.from(value.buffer, value.byteOffset, value.byteLength).equals(
            Buffer.from(previous.buffer, previous.byteOffset, previous.byteLength),
          ),
          id + ' changed bytes in ' + name,
        );
    }
    const d = current.def;
    console.log(
      id,
      'identical',
      current.N,
      'cells',
      d.props.length,
      'props',
      d.steps.length,
      'steps',
      d.doors.length,
      'doors',
      'next',
      nextChapter(index),
    );
    nodes += current.N;
    positions += d.props.length;
    steps += d.steps.length;
  }
  console.log(
    'All campaigns plus Testing Room matched',
    checkpoint,
    nodes,
    'cells',
    positions,
    'props',
    steps,
    'steps',
  );
} finally {
  dispose();
}
