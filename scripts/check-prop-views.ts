import assert from 'node:assert/strict';
import { chapterCount, getLevel } from '../shared/chapters';
import { PROP_SIZE, type Prop } from '../shared/level';
import { TESTROOM_CH } from '../shared/testroom';
import { STOREY, TILE } from '../shared/constants';
import type { LookKit } from '../client/src/look-kit';
import type { Model } from '../client/src/realism/stock';
import { BLUEPRINTS } from '../client/src/blueprints';
import { declaredIds } from './declared-ids';
import { meshContract } from './visual-contract';
import { M } from '../client/src/realism/forge';
import type { Mat4 } from 'playcanvas';
await import('./headless');
const { Stock } = await import('../client/src/realism/stock');
const { Batch } = await import('../client/src/classic/gfx');
const { drawPropLook } = await import('../client/src/classic/proplooks');
const { drawBasin, drawColumn } = await import('../client/src/proplooks');
const { arrange } = await import('../client/src/blueprints/surfaces');
const { setPiece } = await import('../client/src/blueprints/collection');
const { foundation } = await import('../client/src/blueprints/formwork');
const looks = new Set(BLUEPRINTS.keys()),
  types = new Set<string>();
const tested = new Set<string>();
let spans = 0,
  sites = 0,
  effects = 0;
class Audit extends Stock {
  readonly draws: { model: Model; m: Mat4 }[] = [];
  override place(model: Model, m: Mat4) {
    this.draws.push({ model, m });
  }
}

function attachments() {
  const events: unknown[] = [];
  const kit: LookKit = {
    sign: (label, m, ...rest) => events.push(['sign', label, ...m.data, ...rest]),
    halo: (...v) => events.push(['halo', ...v]),
    blink: (...v) => events.push(['blink', ...v]),
    glow: (_, color, m) => events.push(['glow', color, ...m.data]),
    ceil: () => STOREY,
  };
  return { kit, events };
}

function compare(p: Prop, props: Prop[], ch: string) {
  const id = p.look ?? p.type;
  if (!Object.hasOwn(foundation, id)) return;
  const location = [ch, id, p.x, p.z].join('/');
  const old = attachments(),
    enhanced = attachments();
  const b = new Batch();
  if (p.type === 'fountain') drawBasin(b, p, old.kit);
  else
    assert(
      (p.type === 'pillar' && drawColumn(b, p, STOREY)) ||
        drawPropLook(b, p, props, [], () => true, old.kit),
      location + ' Classic dispatch',
    );
  const { solids } = b.take();
  assert(solids.length > 0, location + ' absent Classic model');
  for (const g of solids) meshContract(g, location);

  const stock = new Audit();
  const a = arrange(stock, p, '', () => true, ch);
  a.neighbours = props;
  a.height = STOREY;
  a.kit = enhanced.kit;
  assert(setPiece(a), location + ' Realism dispatch');
  assert.equal(stock.draws.length, 1, location + ' missing or duplicate primary model');
  assert.deepEqual(enhanced.events, old.events, location + ' light, sign or switch moved');
  effects += old.events.length;
  for (const { model, m } of stock.draws) {
    assert.deepEqual(
      Array.from(m.data.slice(12, 15)),
      [a.x, a.y, a.z].map(Math.fround),
      location + ' shifted origin',
    );
    for (const near of [true, false]) {
      const g = model.build(near);
      meshContract(g, location, true);
      if (id === 'curtain_glass') {
        assert(g.finish!.includes(M.glass), location + ' missing glazing');
        // The shoulder-level opening must have only narrow highlights and
        // 9 cm mullions. A solid sheet across it would obstruct aim.
        for (let i = 0; i < g.idx.length; i += 3) {
          const axis = p.w > p.d ? 0 : 2;
          const vertices = g.idx.slice(i, i + 3);
          if (
            vertices.some((j) => g.pos[j * 3 + 1] > 0.6) &&
            vertices.some((j) => g.pos[j * 3 + 1] < 2.3)
          ) {
            const z = vertices.map((j) => g.pos[j * 3 + axis]);
            const width = Math.max(...z) - Math.min(...z);
            assert(
              width < 0.11 || vertices.every((j) => g.finish![j] === M.reflector),
              location + ' opaque curtain at eye level',
            );
          }
        }
      }
    }
  }
  if (a.spans) {
    const { model, lines } = a.spans;
    assert(id === 'climber' || id === 'mast', location + ' unrecognised cross-tile span');
    for (const { a: from, b: to, r } of lines) {
      assert(r > 0 && r <= 0.03, location + ' thick cable');
      if (id === 'mast') {
        const pole = props.find(
          (q) =>
            q.type === 'beacon' &&
            !q.look &&
            (q.x + q.w / 2) * TILE === a.x + to[0] &&
            (q.z + q.d / 2) * TILE === a.z + to[2],
        );
        assert(
          pole && Math.abs(to[1] + a.y - (pole.lv ?? 0) * STOREY - 3.2) < 0.001,
          location + ' detached guy',
        );
        assert.equal(from[1], 15);
      } else {
        assert(
          Math.max(from[1], to[1]) < 0.85 && Math.min(from[1], to[1]) >= r,
          location + ' ungrounded playground rail',
        );
      }
    }
    for (const near of [true, false]) {
      const g = model.build(near);
      meshContract(g, location + ' ties', true);
      for (const { a, b, r } of lines)
        for (const [x, y, z] of [a, b]) {
          let closest = Infinity;
          for (let i = 0; i < g.pos.length; i += 3)
            closest = Math.min(
              closest,
              Math.hypot(g.pos[i] - x, g.pos[i + 1] - y, g.pos[i + 2] - z),
            );
          assert(closest <= r + 0.001, location + ' missing anchor');
        }
    }
    spans += lines.length;
  }
  if (id === 'mast') assert((a.spans?.lines.length ?? 0) > 0, location + ' missing guy wires');
  tested.add(id);
  sites++;
}
for (const i of [...Array.from({ length: chapterCount() }, (_, j) => j), TESTROOM_CH]) {
  const { props, id } = getLevel(i).def;
  for (const p of props) {
    if (p.look) looks.add(p.look);
    else types.add(p.type);
    compare(p, props, id);
  }
}
// Catalogue entries whose map placements are currently absent.
for (const look of ['crimson_post', 'stone_column', 'brick_pier', 'float'] as const) {
  const type = look === 'float' ? 'bus' : 'pillar';
  const { wid: w, len: d } = PROP_SIZE[type];
  const p: Prop = { type, look, w, d, x: 1, z: 2 };
  compare(p, [p], 'preview');
  looks.add(look);
}
assert.deepEqual([...tested].sort(), Object.keys(foundation).sort());
assert.deepEqual([...looks].sort(), declaredIds('PropLook'), 'Undemonstrated appearance');
assert.deepEqual([...types].sort(), declaredIds('PropType'), 'Undemonstrated base type');
console.log(
  'OK check:prop-views',
  types.size,
  'base types,',
  looks.size,
  'looks,',
  sites,
  'special placements,',
  effects,
  'shared effects,',
  spans,
  'ties.',
);
