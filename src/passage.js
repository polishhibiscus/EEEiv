import { places, legs, days } from './data/tripData.js';
import { journeyClimate, mountScenery } from './passage-scenery.js';
import { routeDistance, stopAtDistance } from './passage-route.js';
import { mountJourneyGlass } from './passage-glass.js';
import './styles/passage-glass.css';

const stops = Object.keys(places);
const legsById = new Map(legs.map(item => [item.id, item]));
// Keep the SVGs as cacheable files. Mobile only requests the local species.
const plants = import.meta.glob('./assets/cinema/*.svg', {
  eager: true, import: 'default', query: '?no-inline',
});
const textures = import.meta.glob('./assets/cinema/{coach,ballast}.webp', {
  eager: true, import: 'default', query: '?url',
});
const imageUrl = name => plants[`./assets/cinema/${name}.svg`] ?? textures[`./assets/cinema/${name}.webp`];
const endpoint = ([city, code, time]) => {
  if (!/^\d\d:\d\d$/.test(time)) return city;
  return `${city.length > 15 && code ? code : city} ${time}`;
};
const clamp = value => Math.min(1, Math.max(0, value));
const settleDuration = 560;
const settleTiming = { duration: settleDuration, easing: 'linear' };
const dampingRatio = .64;
const naturalFrequency = 16;
const dampedFrequency = naturalFrequency * Math.sqrt(1 - dampingRatio ** 2);
const springSamples = Array.from({ length: 33 }, (_, step) => {
  if (step === 32) return 0;
  const time = step / 32 * settleDuration / 1000;
  return Math.exp(-dampingRatio * naturalFrequency * time) *
    (Math.cos(dampedFrequency * time) +
      dampingRatio * naturalFrequency / dampedFrequency * Math.sin(dampedFrequency * time));
});

export function mountPassage(stage, seek, report, initialStop, onReady) {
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
    <div class="journey-buoy"><div class="journey-settle"><div class="journey-ticket"><div class="journey-ticket-content">
      <div class="journey-service-row"><a class="journey-service"></a></div>
      <div class="journey-times"></div>
      <details class="journey-day">
        <summary><span><small class="journey-day-date"></small><strong class="journey-day-title"></strong></span></summary>
        <div class="journey-day-detail">
          <p></p><ul></ul><a href="#itinerary" data-trip-link>Full schedule <span class="journey-arrow" aria-hidden="true"></span></a>
        </div>
      </details>
    </div></div></div></div>
  </div>
  <div class="journey-line"><div class="journey-line-content">
    <div class="journey-stations" role="group" aria-label="Journey stops" style="--stop-count:${stops.length}">
      <i class="journey-track-fill" aria-hidden="true"></i><span class="journey-dock-position" aria-hidden="true"><span class="journey-dock-lens"></span></span>
      ${stops.map((id, index) => `<button type="button" data-index="${index}" aria-label="Show ${places[id].name}"><i></i><span>${places[id].name}</span></button>`).join('')}
    </div>
    <a href="#itinerary" class="journey-skip" data-trip-link>Schedule <span class="journey-arrow" aria-hidden="true"></span></a>
  </div></div>
  <div class="journey-phone-nav">
    <header class="mobile-place">
      <small></small><h1></h1>
    </header>
    <button class="station-trigger" aria-haspopup="dialog" aria-controls="station-sheet">
      <span><small></small><strong></strong></span>
      <span class="station-open" aria-hidden="true"><i></i></span>
    </button>
    <dialog id="station-sheet" aria-labelledby="station-title">
      <header><h2 id="station-title">Trip details</h2><form method="dialog"><button autofocus>Close</button></form></header>
      <label>Current stop<select class="station-picker">${stops.map((id, i) => `<option value="${i}">${places[id].n} · ${places[id].name}</option>`).join('')}</select></label>
      <p class="journey-phone-service"></p><div class="journey-times"></div>
      <a href="#itinerary" data-trip-link>Full schedule</a>
      <div class="station-views" role="group" aria-label="Other views">
        <button type="button" data-open-view="globe">Globe</button><button type="button" data-open-view="railway">Railway</button>
      </div>
    </dialog>
  </div>`;
  figure.append(caption);

  const stopButtons = [...caption.querySelectorAll('[data-index]')];
  stopButtons.forEach((button, index) => button.addEventListener('click', () => seek(index)));
  const title = caption.querySelector('.mobile-place');
  const titleH1 = title.querySelector('h1');
  const titleSmall = title.querySelector('small');
  const trigger = caption.querySelector('.station-trigger');
  const triggerSmall = trigger.querySelector('small');
  const triggerStrong = trigger.querySelector('strong');
  const sheet = caption.querySelector('#station-sheet');
  const picker = sheet.querySelector('select');
  const phoneService = sheet.querySelector('.journey-phone-service');
  const phoneTimes = sheet.querySelector('.journey-times');
  trigger.onclick = () => sheet.showModal();
  picker.onchange = () => { sheet.close(); seek(Number(picker.value)); };
  sheet.querySelector('a').addEventListener('click', () => sheet.close());
  for (const button of sheet.querySelectorAll('[data-open-view]')) {
    button.onclick = () => {
      sheet.close();
      figure.querySelector(`[data-scene-choice="${button.dataset.openView}"]`).click();
      figure.querySelector('.scene-options summary').focus({ preventScroll: true });
    };
  }
  const heading = caption.querySelector('h1');
  const folio = caption.querySelector('.journey-folio');
  const stamp = caption.querySelector('.journey-stamp');
  const service = caption.querySelector('.journey-service');
  const times = caption.querySelector('.journey-times');
  const settle = caption.querySelector('.journey-settle');
  const stations = caption.querySelector('.journey-stations');
  const track = caption.querySelector('.journey-track-fill');
  const indicator = caption.querySelector('.journey-dock-position');
  const dock = indicator.firstElementChild;
  const dayCard = caption.querySelector('.journey-day');
  const daySummary = dayCard.querySelector('summary span');
  const dayDateEl = daySummary.querySelector('.journey-day-date');
  const dayTitleEl = daySummary.querySelector('.journey-day-title');
  const dayIntroEl = dayCard.querySelector('p');
  const dayListEl = dayCard.querySelector('ul');
  const desktop = matchMedia('(min-width: 1024px) and (hover: hover) and (pointer: fine)');
  const desktopLayout = matchMedia('(min-width: 769px) and (hover: hover) and (pointer: fine)');
  const mobile = () => !desktopLayout.matches;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const saveData = Boolean(navigator.connection?.saveData);
  const isVisible = () => visible && !stage.hidden && !document.hidden;
  const hasMotion = () => isVisible() && desktop.matches && !reduced.matches && !saveData && journeyTab.hasAttribute('aria-current');
  const scenery = mountScenery(stage, { isVisible, saveData, requestDraw: queue });
  const haze = document.createElement('div');
  haze.className = 'journey-haze';
  haze.setAttribute('aria-hidden', 'true');
  const model = document.createElement('canvas');
  model.className = 'journey-world';
  model.setAttribute('aria-hidden', 'true');
  const rail = document.createElement('canvas');
  rail.className = 'journey-rail';
  rail.setAttribute('aria-hidden', 'true');
  stage.append(haze, model, rail);
  let mobileRail, mobileTask, mobileFailed = false;

  let current = initialStop / (stops.length - 1), target = current;
  let index = -1, dayIndex = -1, frame = 0, last = 0, ambientTimer;
  let visible = false, world, loadingWorld = false, failed = false;
  let width = 0, height = 0;
  let lastTrackScale = -1, lastRailLag = '', worldMarkedReady = false;
  const glass = mountJourneyGlass(figure, masthead, {
    hasMotion,
    parallax(x, y) {
      stage.style.setProperty('--pointer-x', `${x * 20}px`);
      stage.style.setProperty('--pointer-y', `${y * 14}px`);
    },
  });

  function animate(element, keyframes, timing) {
    element.getAnimations().forEach(animation => animation.cancel());
    element.animate(keyframes, timing);
  }

  function animateStop(direction, slideFrom) {
    // The masked window contains one heading, including during rapid reversals.
    animate(heading, [
      { transform: `translateY(${direction * 75}%) scaleX(.975)`, opacity: 0 },
      { transform: 'none', opacity: 1 },
    ], { duration: 380, easing: 'cubic-bezier(.2,.72,.22,1)' });
    animate(settle, springSamples.map(sample => ({
      transform: `translateX(${-direction * 6 * sample}px) rotate(${-direction * .65 * sample}deg) scale(${1 - .015 * sample})`,
    })), settleTiming);
    const sweep = settle.querySelector('.lg-sweep');
    if (sweep) animate(sweep, [
      { backgroundPosition: `${-direction * 95}% center`, opacity: 0 },
      { opacity: .9, offset: .3 },
      { backgroundPosition: `${direction * 95}% center`, opacity: 0 },
    ], settleTiming);
    const destination = index * 100;
    animate(indicator, springSamples.map(sample => ({
      transform: `translateX(${destination + (slideFrom - destination) * sample}%)`,
    })), settleTiming);
    animate(dock, springSamples.map(sample => ({
      transform: `scaleX(${1 + .055 * (1 - sample) * sample})`,
    })), settleTiming);
    times.querySelectorAll('b').forEach((time, i) => animate(time, [
      { transform: `translateY(${direction * 95}%)`, opacity: 0 },
      { transform: 'none', opacity: 1 },
    ], { duration: 370, delay: 45 + i * 65, fill: 'backwards', easing: 'cubic-bezier(.2,.72,.22,1)' }));
  }

  function info(next) {
    if (next === index) return;
    const previous = index;
    index = next;
    const stop = stops[index], place = places[stop];
    const leg = legsById.get(place.leg);
    figure.dataset.journeyStop = stop;
    figure.dataset.journeyClimate = masthead.dataset.journeyClimate = journeyClimate(stop);
    heading.textContent = place.name;
    folio.textContent = `${place.n} / ${String(stops.length).padStart(2, '0')}`;
    folio.setAttribute('aria-label', `Stop ${index + 1} of ${stops.length}`);
    stamp.textContent = `${leg.date} 2027`;
    titleH1.textContent = place.name;
    titleSmall.textContent = `Stop ${folio.textContent}   ·   ${days[place.day].date}`;
    if (previous >= 0 && mobile() && !saveData && !reduced.matches && isVisible()) {
      animate(titleH1, [
        {opacity:.25,transform:'translateY('+Math.sign(index-previous)*13+'px)'},
        {opacity:1,transform:'none'},
      ], {duration:320,easing:'cubic-bezier(.2,.7,.3,1)'});
    }
    triggerSmall.textContent = leg.name + (leg.number ? ` · ${leg.number}` : '');
    triggerStrong.textContent = `${endpoint(leg.dep)}  →  ${endpoint(leg.arr)}`;
    trigger.setAttribute('aria-label', `${place.name}, stop ${index + 1} of ${stops.length}. ${leg.name}. Open trip details`);
    picker.value = String(index);
    service.textContent = leg.name + (leg.number ? ` · ${leg.number}` : '');
    service.href = `#map/${stop}`;
    service.setAttribute('aria-label', `Explore ${leg.name} on the map`);
    const readings = [leg.dep, leg.arr].map(([city, code, time, date], i) => `
      <div class="journey-time"><small>${i ? 'Arrival' : 'Departure'} · ${date}</small>
        <div class="journey-time-window"><b ${/^\d\d:\d\d$/.test(time) ? '' : 'class="journey-time-label"'}>${time}</b></div>
        <span>${city}${code ? ` · ${code}` : ''}</span>
      </div>`);
    times.innerHTML = `${readings[0]}<div class="journey-route" aria-hidden="true"><i></i></div>${readings[1]}`;
    phoneService.textContent = service.textContent;
    phoneTimes.innerHTML = times.innerHTML;
    let slideFrom;
    if (previous >= 0 && hasMotion() && indicator.offsetWidth) {
      const transform = getComputedStyle(indicator).transform;
      slideFrom = transform === 'none' ? previous * 100 : new DOMMatrixReadOnly(transform).m41 / indicator.offsetWidth * 100;
    }
    stations.style.setProperty('--active-stop', index);
    stopButtons.forEach((button, i) => button.setAttribute('aria-pressed', String(index === i)));
    if (slideFrom !== undefined) animateStop(Math.sign(index - previous), slideFrom);
    report(index);
  }

  function dayInfo(next) {
    if (next === dayIndex) return;
    const direction = Math.sign(next - dayIndex);
    const animateDay = dayIndex >= 0 && hasMotion();
    dayIndex = next;
    const day = days[next];
    dayDateEl.textContent = day.date;
    dayTitleEl.textContent = day.title;
    dayIntroEl.textContent = day.intro;
    dayListEl.replaceChildren(...day.steps.map(step => {
      const item = document.createElement('li');
      item.textContent = step;
      return item;
    }));
    if (animateDay) animate(daySummary, [
      { transform: `translateY(${direction * 4}px)`, opacity: .65 },
      { transform: 'none', opacity: 1 },
    ], { duration: 320, easing: 'ease-out' });
  }

  function queue() {
    clearTimeout(ambientTimer);
    if (frame || !isVisible()) return;
    frame = requestAnimationFrame(draw);
  }

  function draw(now) {
    frame = 0;
    if (!isVisible() || !width || !height) return;
    const phone = mobile();
    if (hasMotion() || (phone && !reduced.matches && !saveData)) {
      const dt = Math.min(50, now - (last || now - 16));
      current += (target - current) * (1 - Math.exp(-dt / (phone ? 52 : 103)));
      if (Math.abs(target - current) < .00016) current = target;
    } else current = target;
    last = now;
    const position = current * (stops.length - 1);
    const base = Math.min(stops.length - 2, Math.floor(position));
    const from = places[stops[base]].day, to = places[stops[base + 1]].day;
    const distance = routeDistance(current);
    const sceneryReady = scenery.draw(phone ? position : distance, phone);
    info(phone ? Math.round(position) : stopAtDistance(distance));
    dayInfo(Math.round(from + (to - from) * (position - base)));
    if (current !== lastTrackScale) {
      lastTrackScale = current;
      track.style.transform = `scaleX(${current})`;
    }
    if (hasMotion()) {
      const lag = `${(current - target) * 30}px`;
      if (lag !== lastRailLag) {
        lastRailLag = lag;
        stage.style.setProperty('--rail-lag', lag);
      }
    }
    let trainReady = true;
    if (phone) {
      mobileRail?.resize(width, height);
      trainReady = mobileFailed || mobileRail?.draw(position);
    } else if (desktop.matches && world) {
      world.draw(distance, current, hasMotion() ? now : 0);
      if (!worldMarkedReady) {
        worldMarkedReady = true;
        model.classList.add('ready');
        stage.dataset.render = 'world';
      }
    }
    if (onReady && sceneryReady && trainReady && (phone || stage.dataset.render === 'world' || !loadingWorld)) {
      onReady();
      onReady = null;
    }
    if (current !== target) queue();
    else if (world && hasMotion()) ambientTimer = setTimeout(queue, 74);
  }

  function resize() {
    width = stage.clientWidth;
    height = stage.clientHeight;
    if (width && height && desktop.matches) world?.resize(width, height);
    queue();
  }

  async function prepare() {
    if (mobile()) {
      mobileTask ??= import('./passage-mobile.js').then(({ mountMobileRail }) => {
        mobileRail = mountMobileRail(rail, queue, imageUrl, saveData, {
          stops, places, seek, reduced, saveData,
        });
        mobileRail.active(mobile() && isVisible());
      }).catch(() => {
        // Keep the stop picker and panoramas usable if the renderer fails.
        mobileFailed = true;
      }).finally(queue);
      return;
    }
    if (!desktop.matches || !isVisible() || saveData || failed || loadingWorld || world) return;
    loadingWorld = true;
    try {
      const { loadWorld } = await import('./passage-world.js');
      if (!isVisible() || !desktop.matches) return;
      world = await loadWorld(model, imageUrl);
      resize();
    } catch {
      failed = true;
      stage.dataset.render = 'landscape';
    } finally {
      loadingWorld = false;
      queue();
    }
  }

  function updateVisibility() {
    const active = isVisible();
    const moving = hasMotion();
    mobileRail?.active(active && mobile());
    figure.toggleAttribute('data-journey-visible', active);
    figure.toggleAttribute('data-journey-motion', moving);
    glass.setActive(active && desktop.matches);
    if (!moving) {
      glass.reset();
      if (lastRailLag) {
        lastRailLag = '';
        stage.style.removeProperty('--rail-lag');
      }
      for (const animation of caption.getAnimations({ subtree: true })) {
        if (!('animationName' in animation)) animation.cancel();
      }
    }
    if (!active) {
      scenery.pause();
      clearTimeout(ambientTimer);
      cancelAnimationFrame(frame);
      frame = 0;
      return;
    }
    last = 0;
    queue();
    prepare();
  }

  model.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    world = null;
    worldMarkedReady = false;
    model.classList.remove('ready');
    stage.dataset.render = 'landscape';
  });
  model.addEventListener('webglcontextrestored', updateVisibility);
  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting && entry.intersectionRatio > 0;
    updateVisibility();
  }, { rootMargin: `-${masthead.offsetHeight}px 0px 0px`, threshold: [0, .01] }).observe(figure);
  document.addEventListener('visibilitychange', updateVisibility);
  const visibilityObserver = new MutationObserver(() => {
    if (!isVisible()) sheet.close();
    updateVisibility();
  });
  visibilityObserver.observe(journeyTab, { attributeFilter: ['aria-current'] });
  visibilityObserver.observe(stage, { attributeFilter: ['hidden'] });
  desktopLayout.addEventListener('change', () => { sheet.close(); resize(); updateVisibility(); });
  desktop.addEventListener('change', () => { resize(); updateVisibility(); });
  reduced.addEventListener('change', updateVisibility);
  figure.addEventListener('journeyhome', () => { target = current = 0; queue(); });
  info(initialStop);
  dayInfo(places[stops[initialStop]].day);
  // Start loading the 3D/mobile renderer immediately if already in viewport instead of waiting for IntersectionObserver.
  const initialRect = figure.getBoundingClientRect();
  if (initialRect.width > 0 && initialRect.bottom > 0 && initialRect.top < innerHeight) {
    visible = true;
    updateVisibility();
  }
  resize();

  return { scroll(value, immediate = false) {
    const next = clamp(value);
    target = next;
    if (immediate || reduced.matches || saveData) current = target;
    queue();
  } };
}
