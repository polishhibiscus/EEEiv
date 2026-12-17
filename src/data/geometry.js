import railData from '../assets/iv-rail.json';
import { buildRoute } from './rail.js';
import land from '../assets/natural-earth.json';
import geometry from '../assets/routes.json';

// Expand once, when the first map or globe is opened. Higher precision routes
// pass through the build verbatim and already contain coordinate pairs.
for (const route of Object.values(geometry.routes)) {
  if (!route.deltaScale) continue;
  const scale = route.deltaScale;
  route.lines = route.lines.map(offsets => {
    const line = [];
    let lat = 0, lon = 0;
    for (let i = 0; i < offsets.length; i += 2) {
      lat += offsets[i];
      lon += offsets[i + 1];
      line.push([lat / scale, lon / scale]);
    }
    return line;
  });
  delete route.deltaScale;
}

export const rail = {};
for (const [id, data] of Object.entries(railData.routes)) {
  const route = rail[id] = buildRoute(data);
  geometry.routes[id].lines = [route.points];
  geometry.routes[id].km = route.km;
}
export { land, geometry };
