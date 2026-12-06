import { places, legsById, days, stopIds, trip, isClockTime } from './data/tripData.js';
import { journeyClimate, mountScenery } from './passage-scenery.js';
import { routeDistance, journeyFrame } from './passage-route.js';
import { mountJourneyGlass } from './passage-glass.js';

const stopCount = stopIds.length;
const railStops = stopIds.map(id => legsById[places[id].leg].mode === 'rail');

export function mountPassage(stage, seek, report, initialStop) {
  const figure = stage.closest('figure');
  const masthead = document.getElementById('iv-nav-root');
  const journeyTab = masthead.querySelector('[data-tab="now"]');
  const caption = document.createElement('section');
  caption.className = 'journey-console';
  caption.innerHTML = `<div class="journey-panel">
    <header class="journey-readout">
      <div class="journey-edition"><span class="journey-folio"></span><small class="journey-stamp"></small></div>
      <div class="journey-title-window"><h1></h1></div>
    </header>
    <div class="journey-buoy"><div class="journey-ticket liquid-glass"><div class="journey-ticket-content">
      <div class="journey-service-row"><a class="journey-service" data-trip-link></a></div>
      <div class="journey-times"></div>
      <details class="journey-day">
        <summary><span><small class="journey-day-date"></small><strong class="journey-day-title"></strong></span></summary>
        <div class="journey-day-detail">
          <p></p><ul></ul><a href="#schedule" data-trip-link>Full schedule <span class="journey-arrow" aria-hidden="true"></span></a>
        </div>
      </details>
    </div></div></div>
  </div>
  <div class="journey-line liquid-glass"><div class="journey-line-content">
    <div class="journey-stations" role="group" aria-label="Journey stops">
      ${stopIds.map((id, index) => `<button type="button" data-index="${index}" aria-label="Show ${places[id].name}"><i aria-hidden="true"></i><span>${places[id].name}</span></button>`).join('')}
    </div>
    <a href="#schedule" class="journey-skip" data-trip-link>Schedule <span class="journey-arrow" aria-hidden="true"></span></a>
  </div></div>`;
  figure.append(caption);

  const stopButtons = [...caption.querySelectorAll('[data-index]')];
  stopButtons.forEach((button, index) => button.addEventListener('click', () => seek(index)));
  const heading = caption.querySelector('h1');
  const folio = caption.querySelector('.journey-folio');
  const stamp = caption.querySelector('.journey-stamp');
  const service = caption.querySelector('.journey-service');
  const times = caption.querySelector('.journey-times');
  const dayCard = caption.querySelector('.journey-day');
  const desktop = matchMedia('(min-width: 1024px) and (hover: hover) and (pointer: fine)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const saveData = Boolean(navigator.connection?.saveData);
  let visible = false;
  const isVisible = () => visible && !stage.hidden && !document.hidden && document.body.dataset.view === 'globe-view';
  const hasMotion = () => isVisible() && desktop.matches && !reduced.matches && !saveData && journeyTab.hasAttribute('aria-current');
  const scenery = mountScenery(stage, { isVisible, saveData });
  const model = document.createElement('canvas');
  model.className = 'journey-world';
  model.setAttribute('aria-hidden', 'true');
  stage.append(model);
  const glass = mountJourneyGlass(figure, stage, masthead, hasMotion);

  let progress = initialStop / (stopCount - 1), paintedProgress, railOpacity;
  let index = -1, frame = 0, ambientTimer, scrollIdle;
  let world, revealedWorld, reveal, loadingWorld = false, failed = false;
  let width = 0, height = 0;

  function renderStop(next) {
    if (next === index) return;
    index = next;
    const stop = stopIds[index], place = places[stop];
    const leg = legsById[place.leg], day = days[place.heroDay ?? place.day];
    figure.dataset.journeyStop = stop;
    figure.dataset.journeyClimate = journeyClimate(stop);
    heading.textContent = place.name;
    folio.textContent = `${String(index + 1).padStart(2, '0')} / ${String(stopCount).padStart(2, '0')}`;
    folio.setAttribute('aria-label', `Stop ${index + 1} of ${stopCount}`);
    stamp.textContent = `${leg.date} ${trip.year}`;
    service.textContent = leg.name + (leg.number ? ` · ${leg.number}` : '');
    service.href = `#map/${stop}`;
    service.setAttribute('aria-label', `Explore ${leg.name} on the map`);
    const readings = [leg.dep, leg.arr].map(({ station, code, time, date }, i) => `
      <div class="journey-time"><small>${i ? 'Arrival' : 'Departure'} · ${date}</small>
        <b${isClockTime(time) ? '' : ' class="journey-time-label"'}>${time}</b>
        <span>${station}${code ? ` · ${code}` : ''}</span>
      </div>`);
    times.innerHTML = `${readings[0]}<div class="journey-route" aria-hidden="true"><i></i></div>${readings[1]}`;
    stopButtons.forEach((button, i) => button.setAttribute('aria-pressed', String(index === i)));
    dayCard.querySelector('.journey-day-date').textContent = day.date;
    dayCard.querySelector('.journey-day-title').textContent = day.title;
    dayCard.querySelector('p').textContent = day.intro;
    dayCard.querySelector('ul').replaceChildren(...day.steps.map(step => {
      const item = document.createElement('li');
      item.textContent = step;
      return item;
    }));
    report(index);
  }

  function renderFrame() {
    if (paintedProgress === progress) return railOpacity;
    paintedProgress = progress;
    const sceneFrame = journeyFrame(progress, stopCount);
    scenery.draw(sceneFrame);
    renderStop(sceneFrame.activeStopIndex);
    const { from, to, blend } = sceneFrame;
    // As the landscape changes, clear the rails before a road or bus stop takes over.
    railOpacity = railStops[from] === railStops[to] ? Number(railStops[from])
      : Math.max(0, railStops[from] ? 1 - 2 * blend : 2 * blend - 1);
    return railOpacity;
  }

  function queue() {
    clearTimeout(ambientTimer);
    if (!frame && isVisible()) frame = requestAnimationFrame(draw);
  }

  function draw(now) {
    frame = 0;
    if (!isVisible() || !width || !height) return;
    const rail = renderFrame();
    if (rail && desktop.matches) prepare();
    if (world && rail && desktop.matches) {
      world.draw(routeDistance(progress), progress, hasMotion() ? now : 0);
      model.style.setProperty('--world-opacity', rail);
      model.classList.add('ready');
      if (revealedWorld !== world) {
        revealedWorld = world;
        if (hasMotion()) {
          reveal = model.animate([{ opacity: 0 }, { opacity: rail }], { duration: 200, easing: 'ease-out' });
        }
      }
      if (hasMotion()) ambientTimer = setTimeout(queue, 74);
    } else model.style.setProperty('--world-opacity', 0);
  }

  function resize() {
    width = stage.clientWidth;
    height = stage.clientHeight;
    if (width && height && desktop.matches) world?.resize(width, height);
    queue();
  }

  async function prepare() {
    if (saveData || failed || loadingWorld || world) return;
    loadingWorld = true;
    try {
      const { loadWorld } = await import('./passage-world.js');
      if (!isVisible() || !desktop.matches) return;
      world = await loadWorld(model);
      resize();
    } catch {
      failed = true;
    } finally {
      loadingWorld = false;
    }
  }

  function updateVisibility() {
    figure.toggleAttribute('data-journey-motion', hasMotion());
    glass.setActive(isVisible());
    if (!isVisible()) {
      scenery.pause();
      clearTimeout(ambientTimer);
      cancelAnimationFrame(frame);
      frame = 0;
      return;
    }
    queue();
  }

  model.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    world = null;
    model.classList.remove('ready');
  });
  model.addEventListener('webglcontextrestored', updateVisibility);
  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    updateVisibility();
  }).observe(figure);
  document.addEventListener('visibilitychange', updateVisibility);
  new MutationObserver(updateVisibility).observe(journeyTab, { attributeFilter: ['aria-current'] });
  desktop.addEventListener('change', () => { resize(); updateVisibility(); });
  reduced.addEventListener('change', updateVisibility);
  renderFrame();

  return { scroll(value, immediate = false) {
    if (value === progress && !immediate) return;
    progress = value;
    reveal?.cancel();
    clearTimeout(scrollIdle);
    document.body.toggleAttribute('data-journey-scrubbing', !immediate);
    if (immediate) {
      model.classList.remove('ready');
      paintedProgress = undefined;
      renderFrame();
    } else {
      // Resume bevel refraction after the camera settles. Keep the tint and rim during the seek.
      scrollIdle = setTimeout(() => document.body.removeAttribute('data-journey-scrubbing'), 180);
    }
    queue();
  } };
}
