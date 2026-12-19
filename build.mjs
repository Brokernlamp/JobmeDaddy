// Bundles the extension into dist/. Run with: npm run build
import { build } from 'esbuild';
import { cpSync, copyFileSync, mkdirSync, rmSync } from 'node:fs';

const DIST = 'dist';
const common = {
  bundle: true,
  platform: 'browser',
  target: 'chrome120',
  sourcemap: true,
  logLevel: 'info',
};

rmSync(DIST, { recursive: true, force: true });
mkdirSync(DIST, { recursive: true });

await build({
  ...common,
  entryPoints: {
    'service-worker': 'src/background/service-worker.js',
    options: 'src/options/options.js',
    link: 'src/link/link.js',
  },
  outdir: DIST,
  format: 'esm',
});

// Content scripts are injected with executeScript, so they must be a classic IIFE script.
await build({
  ...common,
  entryPoints: {
    content: 'src/content/index.js',
    'web-bridge': 'src/content/web-bridge.js',
  },
  outdir: DIST,
  format: 'iife',
});

cpSync('extension', DIST, { recursive: true });
copyFileSync('node_modules/pdfjs-dist/build/pdf.worker.mjs', `${DIST}/pdf.worker.mjs`);

console.log(`Built extension into ${DIST}/. Load this folder in chrome://extensions.`);
