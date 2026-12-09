import emblem from './assets/zaptora-emblem.svg?raw';
import { places } from './data/tripData.js';

const ids = Object.keys(places);
const el = id => document.getElementById(id);
const figure = document.querySelector('.diorama');
const passageStage = el('passage-scene');
const desktopPassage = matchMedia('(min-width: 769px) and (hover: hover) and (pointer: fine)');
let passage, passageTask;
const stationButtons = [...figure.querySelectorAll('[data-station]')];
let selected = 0, globe, globeTask, trainTask;
function chooseStop(index, fromScroll = false) {
  selected = (index + ids.length) % ids.length;
  const id = ids[selected], place = places[id];
  el('stop-count').textContent = `Stop ${String(selected + 1).padStart(2, '0')} / ${String(ids.length).padStart(2, '0')}`;
  el('open-place').textContent = place.name;
  el('open-place').setAttribute('aria-label', `Explore ${place.name} in Map`);
  el('open-place').href = '#map/' + id;
  for (const button of stationButtons) button.setAttribute('aria-pressed', String(button.dataset.station === id));
  if (figure.dataset.scene === 'passage') {
    passageStage.dataset.location = place.name;
    passageStage.setAttribute('aria-label', `Illustrated rail journey through the landscapes of ${place.name}`);
    if (!fromScroll) {
      const position = selected / (ids.length - 1);
      passage?.scroll(position, true);
      const hold = theatre.offsetHeight - figure.offsetHeight;
      if (hold > 1 && !reducedMotion.matches && !navigator.connection?.saveData) {
        const top = theatre.getBoundingClientRect().top + scrollY;
        // At the opening the theatre may extend under the fixed masthead.
        window.scrollTo({ top: Math.max(0,top) + position * hold, behavior: 'instant' });
      }
    }
  } else if (figure.dataset.scene === 'globe') {
    globe?.focus(id);
  }
}
const globeStage = el('globe-stage');
const introButton = figure.querySelector('.globe-intro');
const introActions = introButton.parentElement;
const scrollCue = figure.querySelector('.journey-scroll-cue');
const loader = figure.querySelector('.journey-loader');
loader.querySelector('.journey-loader-emblem').innerHTML = emblem;
let introTaps = 0;
let focusJourney = false;
let passageReady = false;

function finishJourneyLoading() {
  passageReady = true;
  loader.hidden = true;
  if (focusJourney && !passageStage.hidden && nowPanel.classList.contains('is-active')) {
    passageStage.focus({ preventScroll: true });
  }
  focusJourney = false;
}

function advanceGlobeIntro() {
  if (introActions.hidden) return false;
  if (++introTaps === 1) {
    introButton.firstElementChild.textContent = desktopPassage.matches
      ? 'Click again to board the train' : 'Tap again to board the train';
    introButton.classList.add('is-ready');
  } else {
    focusJourney = true;
    showScene('passage');
  }
  return true;
}
introButton.addEventListener('click', advanceGlobeIntro);

let sceneStarted = false;
function showScene(mode) {
  sceneStarted = true;
  introActions.hidden = true;
  const enteringJourney = mode === 'passage' && figure.dataset.scene !== 'passage';
  const returnToHero = figure.dataset.scene === 'passage' && mode !== 'passage'
    && !passageStage.hidden && figure.getBoundingClientRect().top <= 0
    && figure.getBoundingClientRect().bottom > 0;
  figure.dataset.scene = mode;
  loader.hidden = mode !== 'passage' || passageReady;
  passageStage.hidden = mode !== 'passage';
  figure.querySelector('.globe-instrument').hidden = mode !== 'globe';
  if (mode === 'passage') {
    if (passage) {
      chooseStop(selected);
      if (passageReady) finishJourneyLoading();
    }
    else if (!passageTask) {
      passageTask = import('./passage.js').then(({ mountPassage }) => {
        passage = mountPassage(passageStage, chooseStop, index => chooseStop(index, true), selected, finishJourneyLoading);
        if (figure.dataset.scene === 'passage') {
          chooseStop(selected, true);
          passage.scroll(selected / (ids.length - 1));
          updateScroll();
        }
      }).catch(() => {
        passageTask = null;
        focusJourney = false;
        if (figure.dataset.scene === 'passage') {
          showScene('globe');
          introActions.hidden = false;
        }
      });
    }
  }
  if (returnToHero || enteringJourney) theatre.scrollIntoView({block:'start', behavior:'instant'});
  if (mode === 'globe') globe?.focus(ids[selected]);
  el('globe-panel').hidden = mode === 'railway';
  el('railway-panel').hidden = mode !== 'railway';
  for (const button of figure.querySelectorAll('[data-scene-choice]')) button.setAttribute('aria-pressed', String(button.dataset.sceneChoice === mode));
  if (mode === 'railway' && !trainTask) trainTask = import('./train-scene.js').then(m => m.mountTrain(el('train-stage'))).catch(() => { el('scene-hint').textContent = 'Railway preview unavailable'; });
  requestScroll();
  if (mode === 'globe' && !globeTask) {
    globeStage.querySelector('.globe-error')?.remove();
    globeTask = import('./globe-canvas.js')
      .then(module => module.mountGlobe(globeStage, id => chooseStop(ids.indexOf(id)), advanceGlobeIntro))
      .then(view => { globe = view; globe.focus(ids[selected]); updateScroll(); })
      .catch(() => {
        globeTask = null;
        globeStage.insertAdjacentHTML('beforeend', '<p class="globe-error" role="status">Globe unavailable. Open Views &amp; stops to explore the route.</p>');
      });
  }
}
for (const button of stationButtons) button.onclick = () => chooseStop(ids.indexOf(button.dataset.station));
for (const button of figure.querySelectorAll('[data-scene-choice]')) button.onclick = () => showScene(button.dataset.sceneChoice);
el('prev-place').onclick = () => chooseStop(selected - 1);
el('next-place').onclick = () => chooseStop(selected + 1);
el('atlas-surprise').onclick = () => {
  const offset = 1 + Math.floor(Math.random() * (ids.length - 1));
  chooseStop(selected + offset);
  el('atlas-note').textContent = `A little detour: ${places[ids[selected]].name}. Open the stop to explore its route.`;
  if (figure.dataset.scene === 'passage' && !reducedMotion.matches && !navigator.connection?.saveData) return;
  document.querySelector('.journey-theatre').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
};
const postcards = ['A window seat, a long train ride, and the whole country in between.', 'From the backwaters to the mountains: remember to look out of the window.', 'Fourteen days, eight stops, and a lot of stories to bring home.'];
let postcard = 0;
el('atlas-postcard').onclick = () => { el('atlas-note').textContent = postcards[postcard++ % postcards.length]; };
chooseStop(0);
const globeObserver = new IntersectionObserver(entries => {
  if (!entries.some(entry => entry.isIntersecting)) return;
  globeObserver.disconnect();
  if (sceneStarted) return;
  showScene('globe');
  introButton.firstElementChild.textContent = desktopPassage.matches
    ? 'Click the globe for fun' : 'Tap the globe for fun';
  introActions.hidden = false;
  if (!navigator.connection?.saveData) {
    import('./passage-scenery.js').then(({ preloadScenery }) => preloadScenery()).catch(() => {
      // Journey can still retry when opened.
    });
  }
});
globeObserver.observe(figure);

// A bounded, scroll-driven drawing: normal document flow stays in control.
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const nowPanel = el('globe-view');
let sceneNearby = false;
let scrollFrame = 0;
let lastProgress = -1;
let lastTravel = -1;
const theatre = figure.closest('.journey-theatre');
scrollCue.onclick = () => {
  const hold = theatre.offsetHeight - figure.offsetHeight;
  window.scrollBy({ top: hold / (ids.length - 1), behavior: 'instant' });
  passageStage.focus({ preventScroll: true });
};
document.documentElement.classList.toggle('passage-save-data', Boolean(navigator.connection?.saveData));
function updateScroll() {
  scrollFrame = 0;
  if (!nowPanel.classList.contains('is-active')) return;
  const passageActive = figure.dataset.scene === 'passage';
  const hold = passageActive ? theatre.offsetHeight - figure.offsetHeight : 0;
  const travelled = Math.max(0, -theatre.getBoundingClientRect().top);
  const scrollTravel = hold > 1 && !reducedMotion.matches && !navigator.connection?.saveData;
  scrollCue.hidden = !desktopPassage.matches || !scrollTravel || travelled > 36;
  const progress = reducedMotion.matches ? 0 : Math.min(1, Math.max(0, scrollY / (hold || innerHeight * .85)));
  if (scrollTravel) {
    const position = Math.min(1, travelled / hold);
    passage?.scroll(position);
    return;
  }
  const travelLimit = innerWidth > 768 ? Math.min(280, innerHeight * .34) : Math.min(200, innerHeight * .25);
  const travel = Math.round(progress * travelLimit);
  if (progress === lastProgress && travel === lastTravel) return;
  lastProgress = progress;
  lastTravel = travel;
  figure.style.setProperty('--globe-travel', `${travel}px`);
  figure.style.setProperty('--globe-scale', String(1 - progress * .17));
  figure.style.setProperty('--hint-opacity', String(Math.max(0, 1 - progress * 4)));
}
function requestScroll() {
  if (sceneNearby && !scrollFrame) scrollFrame = requestAnimationFrame(updateScroll);
}
const scrollObserver = new IntersectionObserver(([entry]) => {
  sceneNearby = entry.isIntersecting;
  if (sceneNearby) requestScroll();
  else {
    cancelAnimationFrame(scrollFrame);
    scrollFrame = 0;
  }
}, { rootMargin: '280px 0px 0px' });
scrollObserver.observe(figure);
window.addEventListener('scroll', requestScroll, {passive:true});
window.addEventListener('resize', requestScroll);
window.addEventListener('hashchange', requestScroll);
reducedMotion.addEventListener('change', requestScroll);
