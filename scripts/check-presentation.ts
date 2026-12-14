// npm run check:presentation — audit real production chunks in memory.
// Vite may share engine modules and pure data but never eager-load either
// presentation, or pull the other graph through a shared helper.
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { build } from 'vite';

interface Chunk {
  fileName: string;
  imports: readonly string[];
  dynamicImports: readonly string[];
  modules: Record<string, unknown>;
  code: string;
  isEntry: boolean;
}
const chunks = new Map<string, Chunk>();
await build({
  logLevel: 'error',
  build: { write: false },
  plugins: [
    {
      name: 'check-client-boundaries',
      enforce: 'post',
      generateBundle(_, bundle) {
        for (const asset of Object.values(bundle)) {
          if (asset.type === 'chunk') chunks.set(asset.fileName, asset);
        }
      },
    },
  ],
});
function members(chunk: Chunk) {
  return Object.keys(chunk.modules).map((n) => n.split('?')[0].replaceAll('\\', '/'));
}
function find(path: string) {
  const matches = [...chunks.values()].filter((c) => members(c).some((id) => id.endsWith(path)));
  assert.equal(matches.length, 1, 'Missing or repeated module ' + path);
  return matches[0];
}
function graph(root: Chunk) {
  const seen = new Set<Chunk>();
  const visit = (chunk: Chunk) => {
    if (seen.has(chunk)) return;
    seen.add(chunk);
    for (const name of chunk.imports) {
      const child = chunks.get(name);
      if (child) visit(child);
    }
  };
  visit(root);
  return [...seen];
}
const start = [...chunks.values()].find(
  (c) => c.isEntry && members(c).some((m) => m.endsWith('index.html')),
);
assert(start, 'Missing production entry');
const classic = find('/classic/entry.ts'),
  real = find('/realism/entry.ts');
assert.notEqual(classic, real);
const direct = graph(start),
  base = direct.flatMap(members);
const classicGraph = graph(classic),
  realGraph = graph(real);
const classicFiles = classicGraph.flatMap(members);
const enhancedFiles = realGraph.flatMap(members);
// For each shared client contract there must be one compiled implementation.
// Vite may put it in the bootstrap or a common chunk behind the selection.
for (const name of [
  'remote-state',
  'actor-motion',
  'hand-motion',
  'hazards',
  'view-events',
  'boss-cues',
  'quest-state',
  'field-state',
  'trap-state',
  'cue-anchor',
  'step-cues',
  'wheel-clock',
  'hud-status',
  'viewport',
  'audio-output',
  'voice-tails',
]) {
  const contract = find('/src/' + name + '.ts');
  assert(
    direct.includes(contract) || (classicGraph.includes(contract) && realGraph.includes(contract)),
    'Shared client contract missing from one presentation: ' + name,
  );
}
const isEnhanced = (p: string) =>
  /\/src\/(realism\/|sound\/|(?:gfx|chibi|audio|world|viewmodel|hud|fx)\.ts$)|\/realistic\.css$/.test(
    p,
  );
const generatedBlueprint = (p: string) =>
  p.includes('/src/blueprints/') &&
  !/\/(index|schema|props|kits|ch1|ch1_v2|urban|assembly)\.ts$/.test(p);
assert.deepEqual(
  [...base, ...classicFiles].filter(generatedBlueprint),
  [],
  'Enhanced dressing leaked into Classic',
);
assert.deepEqual(
  base.filter((m) => m.includes('/pvs/')),
  [],
  'Visibility data must stay lazy',
);
const isClassic = (p: string) => p.includes('/src/classic/') || p.endsWith('/client/style.css');
assert.deepEqual(
  base.filter((p) => isClassic(p) || isEnhanced(p)),
  [],
  'Eager presentation dependency',
);
assert.deepEqual(classicFiles.filter(isEnhanced), [], 'Enhanced modules in classic');
assert.deepEqual(enhancedFiles.filter(isClassic), [], 'Classic modules in enhanced');
for (const p of ['audio', 'chibi', 'world', 'fx', 'hud', 'gfx', 'viewmodel']) {
  assert(
    classicFiles.some((id) => id.endsWith('/src/classic/' + p + '.ts')),
    'Missing original ' + p,
  );
  assert(
    enhancedFiles.some((id) => id.endsWith('/src/' + p + '.ts')),
    'Missing new ' + p,
  );
}
for (const p of [
  'main',
  'shots',
  'net',
  'lobby',
  'remote-state',
  'actor-motion',
  'hand-motion',
  'hazards',
  'cast',
  'sight',
  'side-plan',
  'side-role',
  'door-plan',
  'crossing-plan',
  'view-events',
  'quest-target',
  'cull',
  'worldkit',
  'structure',
  'ground-plan',
  'light-site',
  'fixtures',
  'closed-storeys',
  'storeys',
])
  find('/src/' + p + '.ts');
const reach = direct.flatMap((c) => c.dynamicImports);
assert(
  reach.includes(classic.fileName) && reach.includes(real.fileName),
  'Renderer not dynamically reachable',
);
for (const [name, parts] of [
  ['Common', direct],
  ['Classic', classicGraph],
  ['Realistic', realGraph],
] as const) {
  const added = parts.filter((c) => parts === direct || !direct.includes(c));
  const total = added.reduce((sum, c) => sum + gzipSync(c.code).length, 0);
  console.log(
    name +
      ' · ' +
      (total / 1024).toFixed(1) +
      ' KiB gzip JS · ' +
      added.map((c) => c.fileName).join(', '),
  );
}
console.log('Production renderer dependencies are disjoint.');
