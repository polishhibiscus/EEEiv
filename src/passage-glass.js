const glassFilters = `<svg class="journey-glass-filters" width="0" height="0" aria-hidden="true" focusable="false">
  <defs>
    <filter id="journey-refraction" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency=".031 .044" numOctaves="1" seed="12" result="ripples"/>
      <feGaussianBlur in="ripples" stdDeviation="2.2" result="lens"/>
      <feDisplacementMap in="SourceGraphic" in2="lens" scale="9" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
    <filter id="journey-frost" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency=".82" numOctaves="2" stitchTiles="stitch"/>
    </filter>
  </defs>
</svg>`;

export function mountJourneyGlass(figure, masthead, { hasMotion, parallax }) {
  // Some engines parse a backdrop URL without rendering SVG displacement.
  const chromium = navigator.userAgentData?.brands?.some(({ brand }) => brand === 'Chromium')
    ?? /\bChrom(?:e|ium)\//.test(navigator.userAgent);
  if (chromium && CSS.supports('backdrop-filter', 'url(#journey-refraction)')) {
    figure.dataset.journeyRefraction = masthead.dataset.journeyRefraction = '';
  }
  figure.insertAdjacentHTML('beforeend', glassFilters);

  for (const slab of [...figure.querySelectorAll('.journey-glass'), masthead]) {
    const host = slab.matches('details') ? slab.querySelector('summary') : slab;
    host.insertAdjacentHTML(slab === masthead ? 'beforeend' : 'afterbegin', `<span class="journey-glass-finish" aria-hidden="true">
      <svg width="100%" height="100%" focusable="false"><rect width="100%" height="100%" filter="url(#journey-frost)"/></svg>
      <i class="journey-glass-sheen"></i><i class="journey-glass-sweep"></i>
    </span>`);
  }

  let pointer, hovered, frame;
  function release() {
    if (!hovered) return;
    hovered.removeAttribute('data-journey-hover');
    for (const name of ['--mx', '--my', '--rx', '--ry']) hovered.style.removeProperty(name);
    hovered = undefined;
  }

  function update() {
    frame = undefined;
    if (!hasMotion() || !pointer) return;
    const { clientX, clientY, target } = pointer;
    const overMasthead = masthead.contains(target);
    const slab = overMasthead ? masthead : target.closest('.journey-glass');
    if (slab !== hovered) release();
    if (slab) {
      hovered = slab;
      const rect = slab.getBoundingClientRect();
      const x = Math.max(-.5, Math.min(.5, (clientX - rect.left) / rect.width - .5));
      const y = Math.max(-.5, Math.min(.5, (clientY - rect.top) / rect.height - .5));
      slab.style.setProperty('--mx', `${x * 100}%`);
      slab.style.setProperty('--my', `${y * 100}%`);
      slab.style.setProperty('--rx', `${-y * 6}deg`);
      slab.style.setProperty('--ry', `${x * 6}deg`);
      slab.dataset.journeyHover = '';
    }
    const bounds = figure.getBoundingClientRect();
    parallax(overMasthead ? 0 : (clientX - bounds.left) / bounds.width - .5,
      overMasthead ? 0 : (clientY - bounds.top) / bounds.height - .5);
  }

  function move(event) {
    if (!hasMotion() || event.pointerType !== 'mouse') return;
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
  return reset;
}
