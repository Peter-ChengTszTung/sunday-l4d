// Tab wayfinder check (docs/wayfinding-and-story-props.md): from each step's place (the start spawn for the first), shared/wayfind.ts
// finds a walk to the next step's target with the doors open as they are when that step is current.
// Usage: npx tsx scripts/check-wayfind.ts [chapter index ...] (default: every chapter).
import { getLevel, CHAPTERS } from '../shared/chapters/index';
import { wayPath, pathLength } from '../shared/wayfind';

const want = process.argv.slice(2).map(Number);
let bad = 0;
for (const c of CHAPTERS) {
  if (want.length && !want.includes(c.index)) continue;
  const L = getLevel(c.index);
  const sp = L.def.spawns[0];
  let from = { x: sp.x, y: L.groundY(sp.x, (sp.y ?? 0) + 0.1, sp.z), z: sp.z };
  console.log(`== ${c.id}`);
  for (let i = 0; i < L.def.steps.length; i++) {
    const s = L.def.steps[i];
    if (!s.at) continue;
    let p = wayPath(L, L.doorsAfter(i), from, s.at),
      boss = false;
    // A boss step's own door opens when its boss dies: until then "No way through yet" is the right answer.
    if (!p && s.bossOpens?.length) {
      p = wayPath(
        L,
        s.bossOpens.reduce((m, d) => m | (1 << d), L.doorsAfter(i)),
        from,
        s.at,
      );
      boss = !!p;
    }
    if (!p) bad++;
    console.log(
      `  ${p ? (boss ? 'boss' : 'ok  ') : 'FAIL'} ${String(i + 1).padStart(2)} ${s.kind.padEnd(8)} ${p ? `${pathLength(p).toFixed(0).padStart(4)} m` : '   -  '}  ${s.objective}`,
    );
    from = { x: s.at.x, y: L.groundY(s.at.x, (s.at.y ?? 0) + 0.1, s.at.z), z: s.at.z };
  }
}
if (bad) {
  console.log(`${bad} step(s) without a way`);
  process.exit(1);
}
console.log('WAYFIND CHECK PASSED');
