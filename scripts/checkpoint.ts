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

// The original development viewers are absent from a release build.
// Isolate their dependency cache and disable watching the live project.
export async function originalTools() {
  const { scratch, current, dispose } = originalClient();
  try {
    const { createServer } = await import('vite');
    const server = await createServer({
      root: join(scratch, 'client'),
      configFile: false,
      cacheDir: join(scratch, 'cache'),
      logLevel: 'error',
      server: { host: '127.0.0.1', port: 0, hmr: false, fs: { allow: [scratch, current] } },
    });
    try {
      await server.listen();
      const endpoint = server.httpServer?.address();
      if (!endpoint || typeof endpoint === 'string') throw Error('No checkpoint viewer');
      return {
        url: 'http://127.0.0.1:' + endpoint.port,
        async close() {
          try {
            await server.close();
          } finally {
            dispose();
          }
        },
      };
    } catch (error) {
      await server.close();
      throw error;
    }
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
