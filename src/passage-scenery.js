import { stopIds } from './data/tripData.js';

const previews = import.meta.glob('./assets/cinema/previews/*.webp', {
  eager: true, import: 'default', query: '?inline',
});
const openingImage = document.querySelector('meta[name="journey-opening-image"]').content;
const panoramas = {
  kottayam: [null, 'coast', '54% 53%'],
  agra: ['c177f3da', 'plains', '57% 62%'],
  dausa: ['8132b574', 'desert', '63% 61%'],
  jaisalmer: ['c265743b', 'desert', '56% 60%'],
  delhi: ['5fda1268', 'plains', '55% 55%'],
  manali: ['0f549790', 'alpine', '61% 57%'],
  kasol: ['eaf5a465', 'alpine', '53% 57%'],
  ernakulam: ['bff601e6', 'coast', '36% 62%'],
};

export function journeyClimate(stop) {
  return panoramas[stop][1];
}

export function mountScenery(stage, { isVisible, saveData }) {
  const viewport = document.createElement('div');
  viewport.className = 'journey-vistas';
  stage.prepend(viewport);
  const shots = new Map();
  let lastActive, idle;

  function load(index, priority) {
    if (shots.has(index)) return shots.get(index);
    const stop = stopIds[index];
    const [hash, , focus] = panoramas[stop];
    const shot = document.createElement('div');
    shot.className = 'journey-vista';
    shot.dataset.stop = stop;
    shot.style.setProperty('--vista-focus', focus);
    const preview = new Image();
    preview.alt = '';
    preview.src = previews[`./assets/cinema/previews/${stop}.webp`];
    shot.append(preview);

    const image = new Image();
    image.alt = '';
    image.decoding = 'async';
    image.fetchPriority = priority;
    image.src = hash ? `/journey/panoramas/${stop}.${hash}.webp` : openingImage;
    const entry = { shot, failed: false };
    shots.set(index, entry);
    image.decode().then(() => shot.replaceChildren(image)).catch(() => { entry.failed = true; });
    return entry;
  }

  return {
    draw({ from, to, blend, activeStopIndex }) {
      const first = load(blend === 1 ? to : from, 'high').shot;
      const second = blend > 0 && blend < 1 ? load(to, 'auto').shot : null;
      for (const node of [...viewport.children]) {
        if (node !== first && node !== second) node.remove();
      }
      if (viewport.firstChild !== first) viewport.prepend(first);
      first.style.opacity = 1;
      if (second) {
        if (viewport.lastChild !== second) viewport.append(second);
        second.style.opacity = blend;
      }
      // Prewarm only neighbors, after the currently visible panorama has started.
      if (activeStopIndex === lastActive) return;
      lastActive = activeStopIndex;
      clearTimeout(idle);
      if (saveData) return;
      idle = setTimeout(() => {
        if (!isVisible()) return;
        for (const neighbor of [activeStopIndex + 1, activeStopIndex - 1]) {
          if (stopIds[neighbor]) load(neighbor, 'low');
        }
      }, 300);
    },
    pause() {
      clearTimeout(idle);
      lastActive = undefined;
      for (const [index, entry] of shots) if (entry.failed) shots.delete(index);
    },
  };
}
