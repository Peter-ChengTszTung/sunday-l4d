import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import assert from 'node:assert/strict';
import type { Source } from './reader';

export const root = 'docs/reviews/realism';
// Re-test an archived release on the same local server and review scripts
// as today's dist. Limit Vite's preview root to a named, ignored build.
export function releasePath(bundle: string) {
  if (!bundle) return resolve('dist');
  assert(/^[a-zA-Z0-9_-]+$/.test(bundle), 'Name the archived build');
  const dir = resolve(root, 'releases', bundle);
  assert(statSync(join(dir, 'index.html')).isFile() && statSync(join(dir, 'assets')).isDirectory());
  return dir;
}
export const files = new Set<string>();
export function verifyFile(path: string, sha: string) {
  assert(/^[\w-]+(?:\/[\w-]+)*\.(?:png|jpg|mp4|json|html|txt|wav|md)$/.test(path), path);
  const file = join(root, path);
  assert(statSync(file).size > 0, path);
  if (sha) assert.equal(createHash('sha256').update(readFileSync(file)).digest('hex'), sha, path);
}
export function asset(path: string, sha = '') {
  verifyFile(path, sha);
  files.add(path);
  return path;
}
export function raw<T>(path: string): T {
  return JSON.parse(readFileSync(join(root, asset(path)), 'utf8'));
}
export function ref(label: string, path: string, sha = ''): Source {
  return { label, path: asset(path, sha) };
}
export type Shot = {
  info: { width: number; height: number };
  pose: { x: number; y: number; z: number; yaw: number; pitch: number; step: number; fov: number };
  sha: string;
  identical?: boolean;
  paintClock?: boolean;
  geometryControl?: boolean;
  suppliesControl?: boolean;
};
const cached = new Map<string, Record<string, Shot>>();
export function shot(dir: string, id: string, label: string, check = false) {
  let captures = cached.get(dir);
  if (!captures) cached.set(dir, (captures = raw<Record<string, Shot>>(dir + '/shots.json')));
  const item = captures[id];
  assert(item, dir + '/' + id);
  if (check) assert(item.identical, 'Exposure changed ' + dir + '/' + id);
  const { width, height } = item.info;
  return { width, height, pose: item.pose, source: ref(label, dir + '/' + id + '.png', item.sha) };
}
export type Recording = Awaited<ReturnType<typeof import('../recording').film>>;
export type TableRow = (string | number)[];
export const escapeText = (text: string | number) =>
  String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
export const href = (label: string, path: string) =>
  `<a href="${asset(path)}" target="_blank" rel="noopener">${escapeText(label)} ↗</a>`;
export function table(head: string[], rows: TableRow[]) {
  return `<div class="wide"><table><thead><tr>${head.map((k) => '<th scope="col">' + escapeText(k) + '</th>').join('')}</tr></thead><tbody>${rows.map((row) => '<tr>' + row.map((k) => '<td>' + k + '</td>').join('') + '</tr>').join('')}</tbody></table></div>`;
}
