// macOS exposes its current throttling state through Foundation. "pmset -g
// therm" reports *warnings*, which can stay empty at elevated temperatures.
// Build a small local reader once before a monitored session. Invoking a JS
// bridge or Swift compiler at every sample would compete with the trial.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const probe = `
#import <Foundation/Foundation.h>
int main(void) {
  @autoreleasepool {
    NSProcessInfo *info = NSProcessInfo.processInfo;
    printf("%ld %lu",(long)info.thermalState,(unsigned long)info.activeProcessorCount);
  }
}
`;

export function thermalReader() {
  if (process.platform !== 'darwin') return;
  const dir = mkdtempSync(join(tmpdir(), 'outbreak-thermal-'));
  process.once('exit', () => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'sample');
  const compiler = spawnSync(
    '/usr/bin/clang',
    ['-x', 'objective-c', '-', '-framework', 'Foundation', '-o', file],
    { input: probe, encoding: 'utf8', timeout: 20000 },
  );
  if (compiler.status !== 0) {
    console.warn(
      'Thermal state unavailable. Retaining pmset output.',
      compiler.error ?? compiler.stderr,
    );
    return;
  }
  const levels = ['nominal', 'fair', 'serious', 'critical'];
  return () => {
    const r = spawnSync(file, [], { encoding: 'utf8', timeout: 1500 });
    if (r.status !== 0) return;
    const [state, active] = r.stdout.split(' ').map(Number);
    if (!levels[state] || !(active > 0)) return;
    return { level: levels[state], active };
  };
}
