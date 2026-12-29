import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { cloudflare } from '@cloudflare/vite-plugin';
import { defineConfig, type Plugin } from 'vite';

/** Writes /sw.js with the exact list of files in this build, so the whole app works offline from the first visit. */
const serviceWorker = (): Plugin => ({
  name: 'service-worker',
  apply: 'build',
  applyToEnvironment: (environment) => environment.name === 'client',
  generateBundle: {
    order: 'post',
    handler(_, bundle) {
      const built = Object.keys(bundle).filter((f) => /\.(js|css|woff2)$/.test(f));
      const icons = readdirSync('public').filter((f) => /^(icon.*|favicon.*|manifest.*)$/.test(f));
      const source = readFileSync('sw/sw.js', 'utf8');
      const html = bundle['index.html'];
      const version = createHash('sha256').update(JSON.stringify([built, source, html && 'source' in html ? String(html.source) : '']));
      icons.forEach((f) => version.update(readFileSync(`public/${f}`)));
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: source.replace('__VERSION__', version.digest('hex').slice(0, 10)).replace('__FILES__', JSON.stringify(['/', ...built, ...icons].map((f) => (f === '/' ? f : `/${f}`)))),
      });
    },
  },
});

export default defineConfig({
  plugins: [cloudflare(), serviceWorker()],
  server: { port: 3000, host: true },
  build: { target: ['chrome94', 'safari15.4', 'firefox98'], modulePreload: { polyfill: false } },
});
