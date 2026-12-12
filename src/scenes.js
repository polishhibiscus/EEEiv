import emblem from './assets/zaptora-emblem.svg?raw';
import { places } from './data/tripData.js';

const ids = Object.keys(places);
const el = id => document.getElementById(id);
const figure = document.querySelector('.diorama');
const passageStage = el('passage-scene');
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
const rideButton = figure.querySelector('.slip-journey');
const invite = figure.querySelector('.globe-invite');
const inviteCopy = invite.querySelector('.globe-invite-copy');
const globeBack = figure.querySelector('.journey-back');
const scrollCue = figure.querySelector('.journey-scroll-cue');
const scrollCopy = scrollCue.querySelector('.journey-scroll-copy');
const loader = figure.querySelector('.journey-loader');
loader.querySelector('.journey-loader-emblem').innerHTML = emblem;
let introTaps = 0;
let inviteOffered = false;
let scrollOffered = false;
let inviteTimer, scrollTimer;
let focusJourney = false;
let passageReady = false;
const touchInput = matchMedia('(pointer: coarse), (hover: none)');
const desktopLayout = matchMedia('(min-width: 769px) and (hover: hover) and (pointer: fine)');
const onboardingKey = 'iv-journey-discovered-v1';
const inviteDuration = 10_000;
invite.style.setProperty('--globe-invite-duration', `${inviteDuration}ms`);
try { inviteOffered = scrollOffered = sessionStorage.getItem(onboardingKey) === '1'; } catch {}

function dismissGlobeInvite() {
  clearTimeout(inviteTimer);
  invite.hidden = true;
  delete invite.dataset.armed;
  introTaps = 0;
}

function offerGlobeInvite() {
  if (inviteOffered || figure.dataset.scene !== 'globe' || !nowPanel.classList.contains('is-active')) return;
  inviteOffered = true;
  inviteCopy.textContent = touchInput.matches ? 'Tap the globe twice to ride' : 'Click the globe twice to ride';
  invite.hidden = false;
  inviteTimer = setTimeout(() => {
    if (invite.matches(':focus-visible')) invite.addEventListener('blur', dismissGlobeInvite, { once: true });
    else dismissGlobeInvite();
  }, inviteDuration);
}

function dismissScrollCue() {
  clearTimeout(scrollTimer);
  if (document.activeElement === scrollCue) passageStage.focus({ preventScroll: true });
  scrollCue.hidden = true;
}

function offerScrollCue() {
  if (scrollOffered || figure.dataset.scene !== 'passage' || !nowPanel.classList.contains('is-active')
    || reducedMotion.matches || navigator.connection?.saveData
    || theatre.offsetHeight - figure.offsetHeight <= 1 || theatre.getBoundingClientRect().top < -36) return;
  scrollOffered = true;
  try { sessionStorage.setItem(onboardingKey, '1'); } catch {}
  scrollCopy.textContent = touchInput.matches ? 'Swipe up to ride' : 'Scroll to ride';
  scrollCue.hidden = false;
  scrollTimer = setTimeout(() => {
    if (document.activeElement === scrollCue) scrollCue.addEventListener('blur', dismissScrollCue, { once: true });
    else dismissScrollCue();
  }, 5900);
}

function finishJourneyLoading() {
  passageReady = true;
  loader.hidden = true;
  if (focusJourney && !passageStage.hidden && nowPanel.classList.contains('is-active')) {
    passageStage.focus({ preventScroll: true });
  }
  focusJourney = false;
  offerScrollCue();
}

function boardJourney() {
  focusJourney = true;
  showScene('passage');
}

function advanceGlobeIntro(pin) {
  if (figure.dataset.scene !== 'globe') return false;
  // After onboarding fades, pins keep their normal action; an open part of the globe re-arms boarding.
  if (invite.hidden && (pin || scrollY > 72)) return false;
  if (++introTaps === 1) {
    invite.hidden = false;
    inviteCopy.textContent = touchInput.matches ? 'Tap again to board' : 'Click again to board';
    invite.dataset.armed = 'true';
    clearTimeout(inviteTimer);
    inviteTimer = setTimeout(() => {
      if (!invite.matches(':focus-visible')) dismissGlobeInvite();
      else invite.addEventListener('blur', dismissGlobeInvite, { once: true });
    }, inviteDuration);
  } else boardJourney();
  return true;
}
invite.addEventListener('click', () => advanceGlobeIntro());
rideButton.addEventListener('click', boardJourney);
globeBack.addEventListener('click', () => {
  showScene('globe');
  theatre.scrollIntoView({ block: 'start', behavior: 'instant' });
  globeStage.focus({ preventScroll: true });
});

let sceneStarted = false;
function showScene(mode, scrollToScene = true) {
  sceneStarted = true;
  rideButton.hidden = mode !== 'globe';
  globeBack.hidden = mode !== 'passage';
  if (mode !== 'globe') dismissGlobeInvite();
  if (mode !== 'passage') dismissScrollCue();
  const enteringJourney = mode === 'passage' && figure.dataset.scene !== 'passage';
  const returnToHero = figure.dataset.scene === 'passage' && mode !== 'passage'
    && !passageStage.hidden && figure.getBoundingClientRect().top <= 0
    && figure.getBoundingClientRect().bottom > 0;
  figure.dataset.scene = mode;
  loader.hidden = mode !== 'passage' || passageReady;
  passageStage.hidden = mode !== 'passage';
  figure.querySelector('.globe-instrument').hidden = mode !== 'globe';
  if (scrollToScene && (returnToHero || enteringJourney)) theatre.scrollIntoView({block:'start', behavior:'instant'});
  if (mode === 'passage') {
    if (passage) {
      chooseStop(selected, !scrollToScene);
      if (passageReady) finishJourneyLoading();
    }
    else if (!passageTask) {
      passageTask = import('./passage.js').then(({ mountPassage }) => {
        passage = mountPassage(passageStage, chooseStop, index => chooseStop(index, true), selected, finishJourneyLoading);
        if (figure.dataset.scene === 'passage') {
          // The journey stylesheet establishes the scroll range on first load.
          // Seek after it mounts so a selection on the globe survives boarding.
          chooseStop(selected, !scrollToScene || selected === 0);
          updateScroll();
        }
      }).catch(() => {
        passageTask = null;
        focusJourney = false;
        if (figure.dataset.scene !== 'passage') return;
        if (!desktopLayout.matches) {
          showScene('globe');
          return;
        }
        const label = loader.lastElementChild;
        label.textContent = 'Couldn’t load Journey';
        const retry = document.createElement('button');
        retry.type = 'button';
        retry.textContent = 'Retry Journey';
        retry.addEventListener('click', () => location.reload());
        loader.append(retry);
      });
    }
  }
  if (mode === 'globe' && globe) { globe.focus(ids[selected]); offerGlobeInvite(); }
  el('globe-panel').hidden = mode === 'railway';
  el('railway-panel').hidden = mode !== 'railway';
  for (const button of figure.querySelectorAll('[data-scene-choice]')) button.setAttribute('aria-pressed', String(button.dataset.sceneChoice === mode));
  if (mode === 'railway' && !trainTask) trainTask = import('./train-scene.js').then(m => m.mountTrain(el('train-stage'))).catch(() => { el('scene-hint').textContent = 'Railway preview unavailable'; });
  requestScroll();
  if (mode === 'globe' && !globeTask) {
    globeStage.querySelector('.globe-error')?.remove();
    globeTask = import('./globe-canvas.js')
      .then(module => module.mountGlobe(globeStage, id => chooseStop(ids.indexOf(id)), advanceGlobeIntro))
      .then(view => { globe = view; globe.focus(ids[selected]); offerGlobeInvite(); updateScroll(); })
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
const sceneObserver = new IntersectionObserver(entries => {
  if (!entries.some(entry => entry.isIntersecting)) return;
  sceneObserver.disconnect();
  if (sceneStarted) return;
  if (desktopLayout.matches) {
    showScene('passage', false);
    return;
  }
  showScene('globe');
  if (!navigator.connection?.saveData) {
    import('./passage-scenery.js').then(({ preloadScenery }) => preloadScenery()).catch(() => {
      // Journey can still retry when opened.
    });
  }
});
sceneObserver.observe(figure);

// A bounded, scroll-driven drawing: normal document flow stays in control.
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const nowPanel = el('globe-view');
let sceneNearby = false;
let scrollFrame = 0;
let lastProgress = -1;
let lastTravel = -1;
const theatre = figure.closest('.journey-theatre');
figure.addEventListener('journeyentry', () => {
  if (desktopLayout.matches && figure.dataset.scene !== 'passage') showScene('passage', false);
});
scrollCue.onclick = () => {
  const hold = theatre.offsetHeight - figure.offsetHeight;
  dismissScrollCue();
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
  if (!scrollTravel || travelled > 36) dismissScrollCue();
  if (!passageActive && scrollY > 72) dismissGlobeInvite();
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
