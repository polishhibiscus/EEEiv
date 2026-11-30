import landUrl from '../assets/natural-earth.json?url';
import routesUrl from '../assets/routes.json?url';

function jsonLoader(url) {
  let request;
  return function load() {
    if (!request) {
      request = fetch(url).then(response => {
        if (!response.ok) throw new Error(`Could not load ${url}`);
        return response.json();
      }).catch(error => {
        request = undefined;
        throw error;
      });
    }
    return request;
  };
}

export const loadLand = jsonLoader(landUrl);
export const loadRoutes = jsonLoader(routesUrl);
