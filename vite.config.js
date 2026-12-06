import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

const routesFile = fileURLToPath(new URL('./src/assets/routes.json', import.meta.url));

// Nearby points share most digits. Store exact integer offsets in the delivery copy.
function packRouteLines(source, id) {
  if (id !== routesFile) return;
  const data = JSON.parse(source);
  const scale = 100000;
  for (const route of Object.values(data.routes)) {
    const exact = route.lines.every(line => line.every(point =>
      point.length === 2 && point.every(value => Math.round(value * scale) / scale === value)
    ));
    if (!exact) continue;
    route.deltaScale = scale;
    route.lines = route.lines.map(line => {
      const offsets = [];
      let lat = 0, lon = 0;
      for (const point of line) {
        const nextLat = Math.round(point[0] * scale);
        const nextLon = Math.round(point[1] * scale);
        offsets.push(nextLat - lat, nextLon - lon);
        lat = nextLat;
        lon = nextLon;
      }
      return offsets;
    });
  }
  return { code: JSON.stringify(data), map: null };
}

function serveAppRoutes(server) {
  server.middlewares.use((request, _response, next) => {
    request.url = request.url?.replace(/^\/(?:map|seats(?:\/[a-z0-9-]+|\/index\.html)?)\/?(?=\?|$)/, '/index.html');
    next();
  });
}

export default defineConfig({
  json: { namedExports: false, stringify: true },
  build: { assetsDir: 'build', reportCompressedSize: false },
  plugins: [{ name: 'pack-route-lines', enforce: 'pre', transform: packRouteLines }, {
    name: 'vault-offline-assets',
    generateBundle(_, bundle) {
      const paths = Object.keys(bundle).filter(file => file.endsWith('.js') || file.endsWith('.css'));
      this.emitFile({ type: 'asset', fileName: 'offline-assets.json', source: JSON.stringify(paths.map(file => '/' + file)) });
    },
  }, {
    name: 'app-routes',
    configureServer: serveAppRoutes,
    configurePreviewServer: serveAppRoutes,
  }],
});
