/* npm run build: bundles the staff page (React + Astryx) into assets/build/, which staff.html loads and the Pages workflow publishes. */
import { build } from 'esbuild';
import { readFile } from 'node:fs/promises';

const root = new URL('../../', import.meta.url);

const adapt = {
  name: 'astryx-for-this-site',
  setup(b) {
    // The owner wants the same movement on every device, whatever its settings (see assets/css/site.css).
    b.onLoad({ filter: /@astryxdesign[\\/]core[\\/]dist[\\/].*\.(js|css)$/ }, async ({ path }) => ({
      contents: (await readFile(path, 'utf8'))
        .replaceAll('(prefers-reduced-motion: reduce)', '(max-width: 0px)')
        .replaceAll('(prefers-reduced-motion: no-preference)', '(min-width: 0px)'),
      loader: path.endsWith('css') ? 'css' : 'js'
    }));
  }
};

const result = await build({
  absWorkingDir: decodeURIComponent(root.pathname).replace(/^\/([A-Z]:)/, '$1'),
  entryPoints: { staff: 'src/staff/main.jsx' },
  outdir: 'assets/build',
  bundle: true, minify: true, metafile: true, jsx: 'automatic', format: 'iife', legalComments: 'eof', external: ['*.woff2'],
  target: ['chrome111', 'edge111', 'firefox114', 'safari16.4'],
  define: { 'process.env.NODE_ENV': '"production"' },
  plugins: [adapt], logLevel: 'info'
});
if (Object.keys(result.metafile.outputs).length !== 2) throw new Error('expected staff.js and staff.css');
