import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { build } from 'esbuild';

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist/src', { recursive: true });

// The page and its measurement worker are bundled so the production site serves
// only same-origin scripts, which is what the Content-Security-Policy allows.
await build({
  entryPoints: { app: 'app.js', 'src/measure-worker': 'src/measure-worker.js' },
  outdir: 'dist',
  bundle: true,
  format: 'esm',
  target: 'es2022',
  minify: true,
  sourcemap: false,
  legalComments: 'linked',
});

for (const file of ['index.html', 'styles.css', '_headers']) cpSync(file, 'dist/' + file);
console.log('Built static Cloudflare artifact in dist/');
