import './styles/tokens.css';
import './styles/spatial-layout.css';
import './components/NavShell.css';
import './components/BottomSheet.css';
import './components/BoardingPassCard.css';
import './styles/dashboard.css';
import './styles/atlas-refresh.css';
import './styles/departure.css';
import './styles/rail-nav.css';
import './styles/ice-glass.css';
import './styles/shell-theme.css';
import './styles/seat-picker.css';
import './styles/dark-appearance.css';
import './styles/passage.css';
import './styles/passage-glass.css';
import './styles/liquid-glass.css';
import './styles/discovery-cues.css';
import { renderNavShell } from './components/NavShell.js';
import { mountDiscoveryCues } from './components/discovery-cues.js';
import { formatWhatsAppUpdate } from './components/BoardingPassCard.js';
import { applyPlaceTheme } from './map/map-themes.js';
import { trip, days, legs, legsById, scheduleEvent, isClockTime } from './data/tripData.js';
import { showSeats } from './seats.js';
import { enterJourney } from './scenes.js';
import { mountRouteList } from './map/route-list.js';

const el = id => document.getElementById(id);
const preview = el('preview');
let toastTimer;
preview.innerHTML = '<option value="">Select day</option>' + days.map((d,i) => `<option value="${i}">${d.date}</option>`).join('');
preview.onchange = () => {
  if (preview.value === '') return;
  const row = el('schedule-days').querySelectorAll('details')[Number(preview.value)];
  row.open = true;
  row.querySelector('summary').focus({preventScroll:true});
  row.scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block:'center'});
};
const chapters = {
  0: ['01', 'RAIL NORTH', 'Kottayam / Agra', 'rail'],
  2: ['02', 'AGRA / DAUSA', 'Uttar Pradesh / Rajasthan', 'agra'],
  4: ['03', 'THAR', 'Jaisalmer / Sam Dunes', 'thar'],
  6: ['04', 'DELHI', 'Industrial visit', 'capital'],
  7: ['05', 'HIMACHAL PRADESH', 'Kullu / Manali / Kasol', 'mountain'],
  10: ['06', 'RETURN', 'Delhi / Ernakulam', 'home']
};
el('schedule-dates').textContent = `${trip.startLabel} – ${trip.endLabel} ${trip.year} · ${days.length} days`;
el('schedule-days').innerHTML = days.map((d,i) => {
  const { station, time, kind } = scheduleEvent(d);
  const timing = time ? `<span class="schedule-time${isClockTime(time) ? '' : ' is-flexible'}"><b>${time}</b>${kind ? `<small>${kind}</small>` : ''}</span>` : '';
  return `${chapters[i] ? `<div class="terrain terrain-${chapters[i][3]}"><span>${chapters[i][0]}</span><div><strong>${chapters[i][1]}</strong><small>${chapters[i][2]}</small></div><i aria-hidden="true"></i></div>` : ''}<details><summary><span class="day-number">${d.day}</span><span class="schedule-station"><small>${d.date}</small><b>${station}</b></span>${timing}</summary><div class="day-body"><p><strong>${d.title}</strong> · ${d.intro}</p><ul>${d.steps.map(s=>'<li>'+s+'</li>').join('')}</ul><p>${d.tip}</p><p><strong>Overnight</strong> · ${d.sleep}</p><button class="iv-btn-ghost" data-day="${i}">Copy update</button></div></details>`;
}).join('');
el('schedule-days').querySelectorAll('summary').forEach((s,i)=>s.onclick=()=>applyPlaceTheme(days[i].place));
const watchCue = mountDiscoveryCues();
watchCue('.scene-options > summary');
watchCue('.rail-link');
watchCue('#schedule-days > details > summary', 'schedule');
watchCue('#rail-legs .seat-train-footer a', 'berth');
watchCue('.resources > summary');

function dayUpdate(day) {
  return ['[IV 2026 · EEE] Day '+day.day+' · '+day.date, day.title, ...day.steps].join('\n');
}
document.addEventListener('click',async event=>{
  const button=event.target.closest('[data-copy-leg],[data-day]');
  if (!button) return;
  const leg=legsById[button.dataset.copyLeg];
  const message=leg ? formatWhatsAppUpdate(leg) : dayUpdate(days[button.dataset.day]);
  try { await navigator.clipboard.writeText(message); el('toast').textContent='Update copied'; }
  catch { window.prompt('Copy this trip update',message); }
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>el('toast').textContent='',2300);
});
let essentialsRendered = false;
function renderTravelEssentials() {
  if (essentialsRendered) return;
  el('bookings').innerHTML=legs.filter(l=>l.booking).map(l=>`<p class="booking"><strong>${l.name} · ${l.number}</strong><span>${l.booking} · 08:00 IST</span></p>`).join('');
  const packing=['College ID and government photo ID','Tickets and berth details','Formal clothing for the industrial visit','Warm layers and walking shoes','Medication and drinking water','Phone charger and power bank'];
  el('packing').innerHTML=packing.map((item,i)=>`<label><input type="checkbox" data-item="${i}"> ${item}</label>`).join('');
  for (const input of el('packing').querySelectorAll('input')) {
    const key='iv-packing-'+input.dataset.item;
    input.checked=localStorage.getItem(key)==='1';
    input.onchange=()=>localStorage.setItem(key,input.checked?'1':'0');
  }
  essentialsRendered = true;
}
let mapTask;
let mapReady = false;
function loadMap() {
  if (!mapTask) mapTask = Promise.all([
    import('./map/atlas.js'),
    new Promise((resolve, reject) => {
      const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = '/assets/leaflet.css'; document.head.append(css);
      const script = document.createElement('script'); script.src = '/assets/leaflet.js'; script.onload = resolve; script.onerror = reject; document.head.append(script);
    })
  ]).catch(error => { mapTask = null; throw error; });
  return mapTask.then(([atlas]) => atlas);
}
const schedule = document.querySelector('.journey-content');
const masthead = el('iv-nav-root');
const routeAliases = { now: 'train', journey: 'train', itinerary: 'schedule' };
let currentURL, spyFrame;

function syncNav() {
  spyFrame = undefined;
  if (document.body.dataset.view !== 'globe-view') return;
  const inSchedule = schedule.getBoundingClientRect().top <= masthead.offsetHeight + 2;
  renderNavShell(masthead, { activeTab: inSchedule ? 'itinerary' : 'now' });
}
function queueScrollSpy() {
  spyFrame ??= requestAnimationFrame(syncNav);
}

function navigate() {
  const path = location.pathname.replace(/\/$/, '');
  let [tab, place] = location.hash.slice(1).split('/');
  const alias = !path && routeAliases[tab];
  if (alias) {
    tab = alias;
    history.replaceState(null, '', `/#${tab}`);
  }
  const visit = currentURL = location.href;
  const seats = path === '/seats' || path.startsWith('/seats/');
  const active = seats ? 'seats-view' : path === '/map' || tab === 'map' ? 'map' : 'globe-view';
  const activeTab = seats ? 'seats' : active === 'map' ? 'map' : tab === 'schedule' ? 'itinerary' : 'now';
  document.body.dataset.view = active;
  document.querySelectorAll('.view-panel').forEach(panel => panel.classList.toggle('is-active', panel.id === active));
  renderNavShell(masthead, { activeTab });

  if (seats) {
    showSeats(path, tab);
    if (tab !== 'seat-map') window.scrollTo({ top: 0, behavior: 'instant' });
    return;
  }
  if (active === 'map') {
    window.scrollTo({ top: 0, behavior: 'instant' });
    const mapStatus = el('map-status');
    const mapCanvas = el('canvas');
    mapStatus.textContent = '';
    loadMap().then(async atlas => {
      if (currentURL !== visit) return;
      await atlas.openAtlas(routeSheet, place);
      mapReady = true;
      mapCanvas.setAttribute('aria-busy', 'false');
      watchCue('#list-legs');
    }).catch(() => {
      if (currentURL !== visit || mapReady) return;
      mapCanvas.setAttribute('aria-busy', 'false');
      mapStatus.textContent = 'Couldn’t load the map. Tap Map to retry.';
    });
    if (!mapReady) mapCanvas.setAttribute('aria-busy', 'true');
    return;
  }
  enterJourney({ reset: !tab || tab === 'train' });
  delete document.documentElement.dataset.journeyBoot;
  if (tab === 'schedule') {
    const top = schedule.getBoundingClientRect().top + scrollY - masthead.offsetHeight;
    window.scrollTo({ top, behavior: 'instant' });
    el('schedule').focus({ preventScroll: true });
  }
  if (tab === 'vault') {
    renderTravelEssentials();
    el('resources').open = true;
    el('resources').scrollIntoView();
  }
  syncNav();
}
document.addEventListener('click', event => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = event.target.closest('.iv-nav-item, .site-wordmark, [data-trip-link]');
  if (!link || link.origin !== location.origin) return;
  event.preventDefault();
  if (link.href !== location.href) history.pushState(null, '', link.href);
  navigate();
});
function restoreRoute() {
  if (location.href !== currentURL) navigate();
}
window.addEventListener('hashchange', restoreRoute);
window.addEventListener('popstate', restoreRoute);
window.addEventListener('pageshow', event => { if (event.persisted) navigate(); });
window.addEventListener('scroll', queueScrollSpy, { passive: true });
window.addEventListener('resize', queueScrollSpy);
const routeSheet = mountRouteList(id => {
  const visit = currentURL;
  loadMap().then(async atlas => {
    if (currentURL !== visit) return;
    await atlas.openAtlas(routeSheet);
    atlas.selectAtlasLeg(id);
  }).catch(() => {
    if (currentURL === visit) el('map-status').textContent = 'Couldn’t show this route. Tap it to retry.';
  });
});
navigate();

// Prepare the checklist and download offline documents on the first open.
const resources = el('resources');
resources.addEventListener('toggle', () => {
  if (!resources.open) return;
  renderTravelEssentials();
  if (!('serviceWorker' in navigator) || resources.dataset.offlineStarted) return;
  resources.dataset.offlineStarted = 'true';
  navigator.serviceWorker.register('/sw.js').then(() => navigator.serviceWorker.ready).then(() => el('offline').textContent = 'Documents available offline on this device.').catch(() => el('offline').textContent = 'Open the PDFs to download a copy.');
});
