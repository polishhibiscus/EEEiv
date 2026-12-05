const panoramas = {
  kottayam: ['5103efdc', 'coast', '54%'],
  agra: ['6ba7c30d', 'plains', '57%'],
  dausa: ['4053bbd5', 'desert', '63%'],
  jaisalmer: ['300eb23a', 'desert', '56%'],
  delhi: ['2a812e21', 'plains', '55%'],
  manali: ['0f549790', 'alpine', '61%'],
  kasol: ['3359b8b7', 'alpine', '53%'],
  ernakulam: ['7447dc9c', 'coast', '66%'],
};

export function mountScenery(stage, stops, { isVisible, hasMotion, saveData }) {
  const viewport = document.createElement('div');
  viewport.className = 'journey-vistas';
  stage.append(viewport);
  const images = new Map();
  let requested, shown, activeShot, fadingShot, fade;
  let afterPaint, idle, idleFallback;

  function load(stop, priority) {
    if (!images.has(stop)) {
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
    }
    return images.get(stop);
  }

  function cancelPrefetch() {
    cancelAnimationFrame(afterPaint);
    clearTimeout(idleFallback);
    if (idle !== undefined) window.cancelIdleCallback(idle);
    afterPaint = idle = idleFallback = undefined;
  }

  function prefetch() {
    cancelPrefetch();
    if (saveData || !isVisible() || !shown || requested !== shown) return;
    const index = stops.indexOf(shown);
    const neighbours = [stops[index + 1], stops[index - 1]].filter(stop => stop && !images.has(stop));
    if (!neighbours.length) return;

    // Give the active vista a frame to paint before scheduling low-priority requests.
    afterPaint = requestAnimationFrame(() => {
      const warm = () => {
        if (isVisible() && requested === shown) neighbours.forEach(stop => load(stop, 'low'));
      };
      if ('requestIdleCallback' in window) idle = window.requestIdleCallback(warm);
      else idleFallback = setTimeout(warm, 200);
    });
  }

  function finishFade() {
    fade?.cancel();
    fadingShot?.remove();
    fade = fadingShot = undefined;
  }

  async function show(stop) {
    const initial = requested === undefined;
    requested = stop;
    cancelPrefetch();
    if (shown === stop) {
      prefetch();
      return;
    }
    const image = await load(stop, initial ? 'high' : 'auto');
    if (requested !== stop || shown === stop || !image) return;

    finishFade();
    const shot = document.createElement('div');
    shot.className = 'journey-vista';
    shot.dataset.stop = stop;
    shot.style.setProperty('--vista-focus', panoramas[stop][2]);
    const ridge = document.createElement('div');
    ridge.className = 'journey-ridge';
    ridge.append(image.cloneNode());
    shot.append(image, ridge);
    viewport.append(shot);
    fadingShot = activeShot;
    activeShot = shot;
    shown = stop;
    if (fadingShot && hasMotion()) {
      fade = shot.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 490, easing: 'cubic-bezier(.25,.65,.25,1)',
      });
      fade.onfinish = finishFade;
    } else finishFade();
    prefetch();
  }

  return { show, finishFade, pause() { cancelPrefetch(); finishFade(); } };
}

export function journeyClimate(stop) {
  return panoramas[stop][1];
}
