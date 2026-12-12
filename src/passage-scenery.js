import { places } from './data/tripData.js';
import { vistaChanges } from './passage-route.js';

// These tiny inline previews keep direct and offline seeks in the correct landscape.
const previews = import.meta.glob('./assets/cinema/previews/*.webp', {
  eager: true, import: 'default', query: '?inline',
});
const panoramas = {
  kottayam: ['5103efdc', 'coast', '54%'],
  lowlands: ['510fb434', 'plains', '50%'],
  agra: ['c177f3da', 'plains', '57%'],
  dausa: ['8132b574', 'desert', '63%'],
  jaisalmer: ['c265743b', 'desert', '56%'],
  delhi: ['5fda1268', 'plains', '55%'],
  manali: ['0f549790', 'alpine', '61%'],
  kasol: ['eaf5a465', 'alpine', '53%'],
  ernakulam: ['bff601e6', 'coast', '66%'],
};

const mobileStops = Object.keys(places);
const mobileChanges = mobileStops.slice(1).map((id, i) => [i + .32, i + .68, id]);
const images = new Map();

function panorama(stop, priority) {
  if (images.has(stop)) return images.get(stop);
  const image = new Image();
  image.alt = '';
  image.decoding = 'async';
  image.fetchPriority = priority;
  image.src = `/journey/panoramas/${stop}.${panoramas[stop][0]}.webp`;
  const decoded = image.decode().then(() => image, () => {
    images.delete(stop);
    return null;
  });
  images.set(stop, decoded);
  return decoded;
}

export function mountScenery(stage, { isVisible, saveData, requestDraw }) {
  const viewport = document.createElement('div');
  viewport.className = 'journey-vistas';
  stage.append(viewport);
  const shots = new Map();
  let lastDistance, lastSection, idle, ready = false;
  let changes = vistaChanges;

  function load(stop, priority) {
    if (shots.has(stop)) return shots.get(stop);
    const shot = document.createElement('div');
    shot.className = 'journey-vista';
    shot.dataset.stop = stop;
    shot.style.setProperty('--vista-focus', panoramas[stop][2]);
    const entry = { shot, ready: false, failed: false };
    shots.set(stop, entry);
    function preview() {
      const image = new Image();
      image.alt = '';
      image.src = previews[`./assets/cinema/previews/${stop}.webp`];
      shot.replaceChildren(image);
      entry.ready = true;
    }
    if (changes === mobileChanges) preview();
    panorama(stop, priority).then(image => {
      if (shots.get(stop) !== entry) return;
      if (!image) {
        entry.failed = true;
        preview();
      } else shot.replaceChildren(image);
      entry.ready = true;
      lastDistance = undefined;
      requestDraw();
    });
    return entry;
  }

  function prefetch(section) {
    clearTimeout(idle);
    if (saveData) return;
    idle = setTimeout(() => {
      if (!isVisible()) return;
      if (changes === mobileChanges) {
        for (const i of [section + 1, section - 1]) {
          if (mobileStops[i]) load(mobileStops[i], 'low');
        }
        return;
      }
      // Prefetch only the immediately adjacent vista so scroll dissolves stay instant without burning extra bandwidth on short visits.
      for (const i of [section, section - 2]) {
        if (i >= 0 && i < changes.length) load(changes[i][2], 'low');
      }
    }, 180);
  }

  function paint(distance) {
    // Both frames use the same physical position as the locomotive. Seeking
    // past a dissolve cannot leave an unrelated city over the current terrain.
    let base = 'kottayam', overlay, blend = 0, i = 0;
    for (; i < changes.length; i++) {
      const [start, end, next] = changes[i];
      if (distance < start) break;
      if (distance < end) {
        const t = (distance - start) / (end - start);
        blend = t * t * (3 - 2 * t);
        overlay = next;
        break;
      }
      base = next;
    }
    const a = load(base, 'high'), b = overlay ? load(overlay, 'auto') : null;
    if (changes === mobileChanges) {
      // A tracking camera pans over each landmark, centred at its stop.
      a.shot.style.transform = `translate3d(${(i - distance) * 26}%,0,0)`;
      if (b) b.shot.style.transform = `translate3d(${(i + 1 - distance) * 26}%,0,0)`;
    }
    if (lastSection !== i) {
      lastSection = i;
      prefetch(i);
      if (changes === mobileChanges) {
        for (const id of shots.keys()) {
          const offset = mobileStops.indexOf(id) - i;
          if (offset < -1 || offset > 1) {
            shots.delete(id);
            images.delete(id);
          }
        }
      }
    }
    ready = a.ready;
    if (!ready) return;
    const first = a.shot, second = b?.ready ? b.shot : null;
    for (const node of [...viewport.children]) {
      if (node !== first && node !== second) node.remove();
    }
    if (viewport.firstChild !== first) viewport.prepend(first);
    if (first.style.opacity) first.style.opacity = '';
    if (second) {
      if (viewport.lastChild !== second) viewport.append(second);
      second.style.opacity = String(blend);
    }

  }

  return {
    draw(distance, mobile) {
      const route = mobile ? mobileChanges : vistaChanges;
      if (changes !== route) {
        changes = route;
        lastDistance = lastSection = undefined;
        for (const { shot } of shots.values()) shot.style.transform = '';
      }
      if (distance === lastDistance) return ready;
      lastDistance = distance;
      paint(distance);
      return ready;
    },
    pause() {
      clearTimeout(idle);
      lastDistance = lastSection = undefined;
      for (const [id, entry] of shots) if (entry.failed) shots.delete(id);
    },
  };
}

export function journeyClimate(stop) {
  return panoramas[stop][1];
}
