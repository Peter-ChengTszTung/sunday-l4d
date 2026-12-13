// A second local production build made directly from the supplied Git
// checkpoint. Nothing from the working tree is copied into this client.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

export const checkpoint = 'c2d169c';

export function originalClient() {
  const scratch = mkdtempSync(join(realpathSync(tmpdir()), 'sunday-client-'));
  const current = resolve('node_modules');
  const dispose = () => rmSync(scratch, { recursive: true, force: true });
  try {
    const tar = execFileSync(
      'git',
      [
        'archive',
        '--format=tar',
        checkpoint,
        'client',
        'shared',
        'tsconfig.json',
        'vite.config.ts',
        'package.json',
      ],
      { maxBuffer: 100 << 20 },
    );
    execFileSync('tar', ['-xf', '-', '-C', scratch], { input: tar });
    symlinkSync(current, join(scratch, 'node_modules'), 'dir');
    return { scratch, current, dispose };
  } catch (error) {
    dispose();
    throw error;
  }
}

export async function originalBuild() {
  const { scratch, dispose } = originalClient();
  try {
    // Load the checkpoint's Vite config. Specify absolute paths here so
    // the build never resolves client/ or dist/ relative to today's tree.
    const options = {
      root: join(scratch, 'client'),
      configFile: join(scratch, 'vite.config.ts'),
      cacheDir: join(scratch, 'cache'),
      logLevel: 'error' as const,
    };
    const { build } = await import('vite');
    await build(options);
    return { options, dispose };
  } catch (error) {
    dispose();
    throw error;
  }
}
