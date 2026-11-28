import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const __dirname = dirname(fileURLToPath(import.meta.url));

function serveSeatsPage(server) {
  server.middlewares.use((request, _response, next) => {
    request.url = request.url?.replace(/^\/seats(?=\?|$)/, '/seats/index.html');
    next();
  });
}

export default defineConfig({
  plugins: [{
    name: 'vault-offline-assets',
    generateBundle(_, bundle) {
      const paths = Object.keys(bundle).filter(file => file.endsWith('.js') || file.endsWith('.css'));
      this.emitFile({ type: 'asset', fileName: 'offline-assets.json', source: JSON.stringify(paths.map(file => '/' + file)) });
    },
  }, {
    name: 'seats-page',
    configureServer: serveSeatsPage,
    configurePreviewServer: serveSeatsPage,
  }],
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        seats: resolve(__dirname, 'seats/index.html'),
      },
    },
  },
});
