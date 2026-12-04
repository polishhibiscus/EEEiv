import { defineConfig } from 'vite';

function serveSeatsPage(server) {
  server.middlewares.use((request, _response, next) => {
    request.url = request.url?.replace(/^\/seats(?:\/[a-z0-9-]+|\/index\.html)?\/?(?=\?|$)/, '/index.html');
    next();
  });
}

export default defineConfig({
  build: { assetsDir: 'build' },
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
});
