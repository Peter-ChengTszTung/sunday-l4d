// A second local production build made directly from the supplied Git
// checkpoint. Only the optional development viewer control has a patch.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

// Upstream plus the original Classic overlay and the shared footprint corrections.
// A different archived control can be selected for historical comparisons.
const unsplit = 'b52725f5ded8deb1d32f0562652fd79002ed30fc';
export const checkpoint = process.env.REALISM_CHECKPOINT ?? unsplit;
// Last parent of the restored basins and beverage cabinets. Capture both
// original presentations from its own working copy, including map dressing.
export const civicControl = '695d8dc840ada6839dda220078359b6d81098e9c';
// After the campaign and art migration, before changes to distant ground
// and the late native-resolution shading trials.
export const surfaceControl = '3219f0f80351d641f239035cb9ddfa84d3c97d00';
if (!/^[0-9a-f]{7,40}$/.test(checkpoint))
  throw Error('REALISM_CHECKPOINT must be a Git revision hash');

export function originalClient(revision = checkpoint) {
  if (!/^[0-9a-f]{7,40}$/.test(revision)) throw Error('Expected a Git revision hash');
  const scratch = mkdtempSync(join(realpathSync(tmpdir()), 'sunday-client-'));
  const current = resolve('node_modules');
  const dispose = () => rmSync(scratch, { recursive: true, force: true });
  try {
    const tar = execFileSync(
      'git',
      [
        'archive',
        '--format=tar',
        revision,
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
export async function originalTools(
  geometryControl = false,
  suppliesControl = false,
  revision = checkpoint,
) {
  const { scratch, current, dispose } = originalClient(revision);
  try {
    // An independent backport onto the original, unsplit renderer. Only
    // the coach jambs, truss supports, lantern anchors and bevel mask
    // differ in the original control. Use live visibility, never today's PVS.
    if (suppliesControl && !geometryControl)
      throw Error('Supply control requires geometry control');
    if (geometryControl) {
      if (revision !== unsplit) throw Error('Wrong checkpoint for the Classic geometry control');
      execFileSync('git', ['apply', resolve('scripts/review/classic-geometry.patch')], {
        cwd: scratch,
      });
      // Keep the original sweep as well. This second control adds the
      // reviewed models and its own lookup, with no live client imports.
      if (suppliesControl)
        execFileSync('git', ['apply', resolve('scripts/review/classic-supplies.patch')], {
          cwd: scratch,
        });
    }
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
