// Collect a specific part of the desktop review, sequentially. In
// particular do not run a second capture while timing or recording play.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, createWriteStream } from 'node:fs';
import { join } from 'node:path';
import { finished } from 'node:stream/promises';
import { commands, invocation, modes } from './plan';
import { root } from './files';
const [task, ...only] = process.argv.slice(2);
if (!modes.includes(task))
  throw Error('Use npm run review:collect -- ' + modes.join(' | ') + ' [case ...]');
const suite = join(root, 'runs', task);
mkdirSync(suite, { recursive: true });
const tasks = commands(task, only);
for (const id of only)
  if (!tasks.has(id))
    throw Error('Unknown case ' + id + '. Available names include ' + [...tasks.keys()].join(', '));
const results: string[] = [];
for (const [name, run] of tasks) {
  if (only.length && !only.includes(name)) continue;
  const entry = invocation(run);
  const command = ['npm', ...entry].join(' ');
  const out = createWriteStream(join(suite, name + '.txt'));
  const start = Date.now();
  const record = join(suite, name + '.json');
  writeFileSync(
    record,
    JSON.stringify({ name, command, start: new Date(start).toISOString(), code: null }) + '\n',
  );
  console.log('Running', command);
  out.write(command + '\n');
  const child = spawn('npm', entry, { stdio: ['ignore', 'pipe', 'pipe'] });
  child.stdout.pipe(out, { end: false });
  child.stderr.pipe(out, { end: false });
  const code = await new Promise<number>((resolve, reject) => {
    child.on('error', reject);
    child.on('close', (code) => resolve(code ?? 1));
  });
  out.end();
  await finished(out);
  const seconds = +(0.001 * (Date.now() - start)).toFixed(2);
  const result = { name, command, start: new Date(start).toISOString(), seconds, code };
  writeFileSync(record, JSON.stringify(result, null, 2) + '\n');
  console.log(code ? 'FAIL' : 'PASS', name, seconds + 's');
  if (code) results.push(name);
}
if (results.length) throw Error('Failed ' + results.join(', '));
