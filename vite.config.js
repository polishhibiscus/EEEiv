import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

import { readFileSync } from 'node:fs';
const railJSON = readFileSync(new URL('./src/assets/iv-rail.json', import.meta.url), 'utf8');
const railIds = Object.keys(JSON.parse(railJSON).routes);
const routesFile = fileURLToPath(new URL('./src/assets/routes.json', import.meta.url));

// Nearby points share most digits. Store exact integer offsets in the delivery copy.
function packRouteLines(source, id) {
  if (id !== routesFile) return;
  const data = JSON.parse(source);
  // The new rail tracks already carry their own encoded polylines.
  for (const id of railIds) data.routes[id].lines = [];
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

function serveSeatsPage(server) {
  server.middlewares.use((request, _response, next) => {
    request.url = request.url?.replace(/^\/seats(?:\/[a-z0-9-]+|\/index\.html)?\/?(?=\?|$)/, '/index.html');
    next();
  });
}

export default defineConfig({
  json: { namedExports: false, stringify: true },
  build: {
    assetsDir: 'build',
    reportCompressedSize: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three/')) return 'three-vendor';
          if (id.includes('node_modules/d3-geo/')) return 'd3-geo-vendor';
        },
      },
    },
  },
  plugins: [{ name: 'pack-route-lines', enforce: 'pre', transform: packRouteLines }, {
    name: 'preload-primary-fonts',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        if (!ctx.bundle) return html;
        const fonts = Object.keys(ctx.bundle).filter(file =>
          /\/(?:dm-sans|instrument|instrument-italic)[^/]*\.woff2$/.test('/' + file)
        );
        return fonts.map(file => ({
          tag: 'link',
          attrs: { rel: 'preload', as: 'font', type: 'font/woff2', crossorigin: '', href: '/' + file },
          injectTo: 'head',
        }));
      },
    },
  }, {
    name: 'vault-offline-assets',
    generateBundle(_, bundle) {
      this.emitFile({ type: 'asset', fileName: 'iv-rail.json', source: railJSON });
      const paths = Object.keys(bundle).filter(file => file.endsWith('.js') || file.endsWith('.css'));
      this.emitFile({ type: 'asset', fileName: 'offline-assets.json', source: JSON.stringify(paths.map(file => '/' + file)) });
    },
  }, {
    name: 'seats-page',
    configureServer: serveSeatsPage,
    configurePreviewServer: serveSeatsPage,
  }],
});
