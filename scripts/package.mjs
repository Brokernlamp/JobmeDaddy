// Zips dist/ into release/JobMeDaddy-v<version>.zip for the GitHub Release. Run with: npm run release
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const dist = join(root, 'dist');
const releaseDir = join(root, 'release');

if (!existsSync(join(dist, 'manifest.json'))) {
  throw new Error('dist/manifest.json not found. Run npm run build first.');
}

const { version } = JSON.parse(readFileSync(join(root, 'extension', 'manifest.json'), 'utf8'));
const zipName = `JobMeDaddy-v${version}.zip`;
const zipPath = join(releaseDir, zipName);

rmSync(releaseDir, { recursive: true, force: true });
mkdirSync(releaseDir, { recursive: true });

// Run zip inside dist/ so manifest.json sits at the root of the archive.
// Source maps are left out because users do not need them.
execFileSync('zip', ['-r', '-X', '-q', zipPath, '.', '-x', '*.map'], { cwd: dist, stdio: 'inherit' });

console.log(`Created release/${zipName}`);
