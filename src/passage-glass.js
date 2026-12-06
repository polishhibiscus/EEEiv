import { renderLiquidGlassMaps } from './lib/liquidGlassOptics.js';

function mountOpticalLayers(figure, masthead) {
  const chromium = navigator.userAgentData?.brands?.some(({ brand }) => brand === 'Chromium')
    ?? /\bChrom(?:e|ium)\//.test(navigator.userAgent);
  if (!chromium || !CSS.supports('backdrop-filter', 'url(#journey-glass)')) return;

  figure.insertAdjacentHTML('beforeend', '<svg class="liquid-filters" width="0" height="0" aria-hidden="true"><defs></defs></svg>');
  const filters = figure.lastElementChild.firstElementChild;
  const surfaces = [...masthead.querySelectorAll('.liquid-glass'), ...figure.querySelectorAll('.liquid-glass')];
  const layers = new Map(surfaces.map((surface, index) => {
    const id = `journey-glass-${index}`;
    filters.insertAdjacentHTML('beforeend', `<filter id="${id}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
      <feImage result="offsets" preserveAspectRatio="none"/>
      <feDisplacementMap in="SourceGraphic" in2="offsets" xChannelSelector="R" yChannelSelector="G"/>
    </filter>`);
    const [map, displacement] = filters.lastElementChild.children;
    const lens = document.createElement('span');
    lens.className = 'liquid-lens';
    lens.setAttribute('aria-hidden', 'true');
    lens.style.setProperty('--liquid-refraction', `url(#${id})`);
    surface.prepend(lens);
    return [surface, { lens, map, displacement }];
  }));

  const cache = new Map();
  const observer = new ResizeObserver(entries => {
    for (const { target, borderBoxSize } of entries) {
      const { lens, map, displacement } = layers.get(target);
      const width = Math.round(borderBoxSize?.[0]?.inlineSize ?? target.offsetWidth);
      const height = Math.round(borderBoxSize?.[0]?.blockSize ?? target.offsetHeight);
      if (!width || !height) continue;
      const corner = parseFloat(getComputedStyle(target).borderTopLeftRadius);
      const card = target.matches('.journey-ticket');
      const key = `${width}x${height}/${corner}/${card}`;
      let maps = cache.get(key);
      if (!maps) {
        maps = renderLiquidGlassMaps(width, height, corner, card);
        if (!maps?.displacementImage) continue;
        if (cache.size >= 16) cache.delete(cache.keys().next().value);
        cache.set(key, maps);
      }
      map.setAttribute('width', width);
      map.setAttribute('height', height);
      map.setAttribute('href', maps.displacementImage);
      displacement.setAttribute('scale', maps.maxOffset * 1.3);
      lens.style.setProperty('--liquid-bevel', `url("${maps.bevelImage}")`);
      target.dataset.opticalGlass = '';
    }
  });
  return active => {
    figure.toggleAttribute('data-liquid-active', active);
    masthead.toggleAttribute('data-liquid-active', active);
    if (active) {
      for (const surface of surfaces) observer.observe(surface, { box: 'border-box' });
    } else observer.disconnect();
  };
}

export function mountJourneyGlass(figure, stage, masthead, hasMotion) {
  const ticket = figure.querySelector('.journey-ticket');
  let pointer, frame, opticalTimer, setOptics;

  function update() {
    frame = undefined;
    if (!hasMotion() || !pointer) return;
    const bounds = figure.getBoundingClientRect();
    stage.style.setProperty('--pointer-x', `${((pointer.clientX - bounds.left) / bounds.width - .5) * 20}px`);
    stage.style.setProperty('--pointer-y', `${((pointer.clientY - bounds.top) / bounds.height - .5) * 14}px`);
    const card = ticket.getBoundingClientRect();
    const x = Math.max(-.5, Math.min(.5, (pointer.clientX - card.left) / card.width - .5));
    const y = Math.max(-.5, Math.min(.5, (pointer.clientY - card.top) / card.height - .5));
    ticket.style.setProperty('--rx', `${-y * 6}deg`);
    ticket.style.setProperty('--ry', `${x * 6}deg`);
  }

  function reset() {
    cancelAnimationFrame(frame);
    frame = pointer = undefined;
    for (const property of ['--pointer-x', '--pointer-y']) stage.style.removeProperty(property);
    for (const property of ['--rx', '--ry']) ticket.style.removeProperty(property);
  }

  figure.addEventListener('pointermove', event => {
    if (!hasMotion() || event.pointerType !== 'mouse') return;
    pointer = event;
    frame ??= requestAnimationFrame(update);
  }, { passive: true });
  figure.addEventListener('pointerleave', reset);
  new MutationObserver(() => { if (!hasMotion()) reset(); })
    .observe(figure, { attributeFilter: ['data-journey-motion'] });

  return {
    setActive(active) {
      clearTimeout(opticalTimer);
      if (!active || setOptics) {
        setOptics?.(active);
        return;
      }
      // Let the CSS glass and opening panorama paint before generating the lens maps.
      opticalTimer = setTimeout(() => {
        setOptics = mountOpticalLayers(figure, masthead) ?? (() => {});
        setOptics(true);
      }, 80);
    },
  };
}
