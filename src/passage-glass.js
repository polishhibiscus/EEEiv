import { renderLiquidGlassMaps } from './lib/liquidGlassOptics.js';

const cacheLimit = 24;

function mountSlab(element, { id, type, content, host = element, filters }) {
  element.dataset.liquidGlass = type;
  for (const foreground of element.querySelectorAll(content)) foreground.dataset.liquidForeground = '';

  const optical = document.createElement('span');
  optical.className = 'lg-core';
  optical.setAttribute('aria-hidden', 'true');
  const rim = document.createElement('span');
  rim.className = 'lg-rim';
  rim.setAttribute('aria-hidden', 'true');
  rim.innerHTML = '<i class="lg-glint"></i><i class="lg-sweep"></i>';
  host.prepend(optical, rim);

  return mountOptics(element, id, type === 'card', filters, optical);
}

// A phone surface filters its backdrop directly. A filtered parent would isolate
// its children from the scenery that supplies the incident light.
function mountOptics(element, id, card, filters, optical = element) {
  let map, displacement;
  if (filters) {
    filters.insertAdjacentHTML('beforeend', `<filter id="${id}" x="0%" y="0%" width="100%" height="100%" color-interpolation-filters="sRGB">
      <feImage x="0" y="0" result="disp" preserveAspectRatio="none"/>
      <feDisplacementMap in="SourceGraphic" in2="disp" scale="0" xChannelSelector="R" yChannelSelector="G"/>
    </filter>`);
    [map, displacement] = filters.lastElementChild.children;
  }

  let lastSize;
  return {
    element,
    measure(width, height) {
      if (!width || !height) return null;
      const radius = Math.min(parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0, width / 2, height / 2);
      const size = `${card}:${width}x${height}:${radius}`;
      if (size === lastSize) return null;
      return { width, height, radius, size };
    },
    apply({ width, height, radius, size }, cache) {
      lastSize = size;
      let maps = cache.get(size);
      if (!maps) {
        maps = renderLiquidGlassMaps(width, height, card, Boolean(map), radius);
        if (!maps) return;
        if (cache.size === cacheLimit) cache.delete(cache.keys().next().value);
        cache.set(size, maps);
      }
      element.style.setProperty('--lg-bevel-map', `url("${maps.bevelImage}")`);
      if (maps.displacementImage) {
        map.setAttribute('width', width);
        map.setAttribute('height', height);
        map.setAttribute('href', maps.displacementImage);
        // Each channel ranges from -.5 to +.5 in feDisplacementMap.
        displacement.setAttribute('scale', 2 * maps.maxOffset);
        element.style.setProperty('--lg-refract', `url(#${id})`);
        optical.dataset.refract = '';
      }
    },
  };
}

export function mountJourneyGlass(figure, masthead, { hasMotion, parallax }) {
  let slabs, observer, enabled = false, pointer, hovered, frame;

  function initialize() {
    // Other engines can parse URL filters without supporting their backdrop rendering.
    const chromium = navigator.userAgentData?.brands?.some(({ brand }) => brand === 'Chromium')
      ?? /\bChrom(?:e|ium)\//.test(navigator.userAgent);
    let filters;
    if (chromium && CSS.supports('backdrop-filter', 'url(#lg-refract-card)')) {
      figure.insertAdjacentHTML('beforeend', '<svg class="lg-filters" width="0" height="0" aria-hidden="true" focusable="false"><defs></defs></svg>');
      filters = figure.lastElementChild.firstElementChild;
    }

    const options = figure.querySelector('.scene-options');
    const surfaces = [
      ['badge', masthead.querySelector('.site-wordmark'), 'sky', '.masthead-emblem'],
      ['dates', masthead.querySelector('.masthead-trip-dates'), 'sky', ':scope > span'],
      ['nav', masthead.querySelector('.iv-nav'), 'sky', '.iv-nav-item'],
      ['appearance', masthead.querySelector('.appearance-toggle'), 'sky', '.appearance-track'],
      ['views', options, 'sky', 'summary > span, .scene-options-body', options.querySelector('summary')],
      ['card', figure.querySelector('.journey-ticket'), 'card', '.journey-ticket-content'],
      ['dock', figure.querySelector('.journey-line'), 'dock', '.journey-line-content'],
      ['stop', figure.querySelector('.journey-dock-lens'), 'stop', ':scope > span'],
    ];
    slabs = new Map(surfaces.map(([key, element, type, content, host]) => [
      element, mountSlab(element, { id: `lg-refract-${key}`, type, content, host, filters }),
    ]));
    for (const [key, element, thick] of [
      ['header', masthead.querySelector('.site-masthead'), true],
      ['station', figure.querySelector('.station-trigger'), true],
      ['sheet', figure.querySelector('#station-sheet'), true],
    ]) {
      slabs.set(element, mountOptics(element, `lg-refract-${key}`, thick, filters));
    }
    const cache = new Map();
    observer = new ResizeObserver(entries => {
      if (!enabled) return;
      // Batch all style/layout reads before writing custom properties and SVG attributes.
      const pending = [];
      for (const entry of entries) {
        const { target, borderBoxSize } = entry;
        const width = Math.round(borderBoxSize?.[0]?.inlineSize ?? target.offsetWidth);
        const height = Math.round(borderBoxSize?.[0]?.blockSize ?? target.offsetHeight);
        const slab = slabs.get(target);
        const measured = slab.measure(width, height);
        if (measured) pending.push([slab, measured]);
      }
      for (const [slab, measured] of pending) slab.apply(measured, cache);
    });
  }

  function release() {
    if (!hovered) return;
    hovered.removeAttribute('data-journey-hover');
    for (const name of ['--mx', '--my', '--rx', '--ry', '--lg-shadow-x', '--lg-shadow-y']) hovered.style.removeProperty(name);
    hovered = undefined;
  }

  function update() {
    frame = undefined;
    if (!enabled || !hasMotion() || !pointer) return;
    const { clientX, clientY, target } = pointer;
    const overMasthead = masthead.contains(target);
    const slab = target.closest('[data-liquid-glass]');
    // Read layout rects before mutating styles to avoid forced synchronous layout.
    const slabRect = slab ? slab.getBoundingClientRect() : null;
    const bounds = overMasthead ? null : figure.getBoundingClientRect();
    if (slab !== hovered) release();
    if (slab && slabRect && slabRect.width && slabRect.height) {
      hovered = slab;
      const x = Math.max(-.5, Math.min(.5, (clientX - slabRect.left) / slabRect.width - .5));
      const y = Math.max(-.5, Math.min(.5, (clientY - slabRect.top) / slabRect.height - .5));
      slab.style.setProperty('--mx', `${(x + .5) * 100}%`);
      slab.style.setProperty('--my', `${(y + .5) * 100}%`);
      slab.style.setProperty('--rx', `${-y * 6}deg`);
      slab.style.setProperty('--ry', `${x * 6}deg`);
      slab.style.setProperty('--lg-shadow-x', `${x * 4}px`);
      slab.style.setProperty('--lg-shadow-y', `${y * 4}px`);
      slab.dataset.journeyHover = '';
    }
    parallax(bounds ? (clientX - bounds.left) / bounds.width - .5 : 0,
      bounds ? (clientY - bounds.top) / bounds.height - .5 : 0);
  }

  function move(event) {
    if (!enabled || !hasMotion() || event.pointerType !== 'mouse') return;
    pointer = event;
    frame ??= requestAnimationFrame(update);
  }

  function reset() {
    cancelAnimationFrame(frame);
    frame = pointer = undefined;
    release();
    parallax(0, 0);
  }

  for (const surface of [figure, masthead]) {
    surface.addEventListener('pointermove', move, { passive: true });
    surface.addEventListener('pointerleave', reset, { passive: true });
  }
  return {
    reset,
    setActive(active) {
      if (enabled === active) return;
      enabled = active;
      figure.toggleAttribute('data-journey-glass', active);
      masthead.toggleAttribute('data-journey-glass', active);
      if (active) {
        if (!slabs) initialize();
        for (const element of slabs.keys()) observer.observe(element, { box: 'border-box' });
      } else {
        observer.disconnect();
        reset();
      }
    },
  };
}
