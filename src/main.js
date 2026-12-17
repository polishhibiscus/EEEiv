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
import './styles/discovery-cues.css';
import { renderNavShell } from './components/NavShell.js';
import { mountDiscoveryCues } from './components/discovery-cues.js';
import { formatWhatsAppUpdate } from './components/BoardingPassCard.js';
import { applyPlaceTheme } from './map/map-themes.js';
import { days, legs } from './data/tripData.js';
import { showSeats } from './seats.js';

const el = id => document.getElementById(id);
const preview = el('preview');
let toastTimer;
preview.innerHTML = '<option value="">Select day</option>' + days.map((d,i) => `<option value="${i}">${d.date}</option>`).join('');
preview.onchange = () => {
  if (preview.value === '') return;
  const row = el('schedule').querySelectorAll('details')[Number(preview.value)];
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
// Only exact times from the supplied trip data are displayed; descriptive times remain in details.
function timedEvent(day) {
  for (const leg of legs) {
    for (const [kind, stop] of [['DEP', leg.dep], ['ARR', leg.arr]]) {
      if (stop[3] === day.date && /^\d{2}:\d{2}$/.test(stop[2])) return {kind, station: stop[0], time: stop[2]};
    }
  }
  return null;
}
el('schedule').innerHTML = days.map((d,i) => {
  const event = timedEvent(d);
  const tracks = legs.filter(l => l.mode === 'rail' && d.legs.includes(l.id)).map(l =>
    `<a class="iv-btn-ghost rail-open" data-trip-link href="#map/train-${l.number}">Track ${l.number} ↗</a>`).join('');
  const untimed = ['Kottayam','Himsagar Express','Agra','Agra / Dausa','Jaisalmer','Jaisalmer','Delhi','Kullu / Manali','Manali / Kasol','Kasol','Delhi','Delhi','Millennium Express','Ernakulam Junction'];
  const station = event?.station || untimed[i];
  return `${chapters[i] ? `<div class="terrain terrain-${chapters[i][3]}"><span>${chapters[i][0]}</span><div><strong>${chapters[i][1]}</strong><small>${chapters[i][2]}</small></div><i aria-hidden="true"></i></div>` : ''}<details><summary><span class="day-number">${d.day}</span><span class="schedule-station"><small>${d.date}</small><b>${station}</b></span><span class="schedule-time">${event ? `<b>${event.time}</b><small>${event.kind}</small>` : '<b>—</b>'}</span></summary><div class="day-body"><p><strong>${d.title}</strong> · ${d.intro}</p><ul>${d.steps.map(s=>'<li>'+s+'</li>').join('')}</ul><p>${d.tip}</p><p><strong>Overnight</strong> · ${d.sleep}</p><button class="iv-btn-ghost" data-day="${i}">Copy update</button> ${tracks}</div></details>`;
}).join('');
el('schedule').querySelectorAll('summary').forEach((s,i)=>s.onclick=()=>applyPlaceTheme(days[i].place));
const watchCue = mountDiscoveryCues();
watchCue('.scene-options > summary');
watchCue('.rail-link');
watchCue('#schedule > details > summary', 'schedule');
watchCue('#rail-legs .seat-train-footer a', 'berth');
watchCue('.resources > summary');

function dayUpdate(day) {
  return ['[IV 2026 · EEE] Day '+day.day+' · '+day.date, day.title, ...day.steps].join('\n');
}
document.addEventListener('click',async event=>{
  const button=event.target.closest('[data-copy-leg],[data-day]');
  if (!button) return;
  const leg=legs.find(l=>l.id===button.dataset.copyLeg);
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
let currentURL;
function navigate() {
  currentURL = location.href;
  const path = location.pathname.replace(/\/$/, '');
  const [tab, place] = location.hash.slice(1).split('/');
  const seats = path === '/seats' || path.startsWith('/seats/');
  const active = seats ? 'seats-view' : tab === 'map' ? 'map' : 'globe-view';
  document.body.dataset.view = active;
  const activeTab = seats ? 'seats' : tab === 'map' || tab === 'itinerary' ? tab : 'now';
  document.querySelectorAll('.view-panel').forEach(panel => panel.classList.toggle('is-active', panel.id === active));
  renderNavShell(el('iv-nav-root'), { activeTab });

  if (seats) {
    showSeats(path, tab);
    if (tab !== 'seat-map') window.scrollTo(0, 0);
    return;
  }
  if (tab !== 'itinerary') window.scrollTo(0, 0);
  if (!tab || tab === 'now') {
    document.querySelector('.diorama')?.dispatchEvent(new Event('journeyentry'));
    document.querySelector('.diorama[data-scene="passage"]')?.dispatchEvent(new Event('journeyhome'));
  }
  if (active === 'map') {
    const mapStatus = el('map-status');
    mapStatus.textContent = mapReady ? '' : 'Loading map…';
    loadMap().then(atlas => atlas.openAtlas(place)).then(() => {
      mapReady = true;
      mapStatus.textContent = '';
      watchCue('#list-legs');
    }).catch(() => {
      mapStatus.textContent = 'Couldn’t load the map. Tap Map to retry.';
    });
  }
  if(tab==='itinerary') el('itinerary').scrollIntoView();
  if (tab === 'vault') {
    renderTravelEssentials();
    el('resources').open = true;
    el('resources').scrollIntoView();
  }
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
window.addEventListener('pageshow', () => {
  if (location.pathname === '/' && ['', '#now'].includes(location.hash)) window.scrollTo(0, 0);
});
navigate();

// Globe and Schedule share a page, so the visible section sets the dock selection.
const scheduleObserver = new IntersectionObserver(([entry]) => {
  if (!el('globe-view').classList.contains('is-active')) return;
  renderNavShell(el('iv-nav-root'), { activeTab: entry.isIntersecting ? 'itinerary' : 'now' });
}, { rootMargin: '0px 0px -110px 0px' });
scheduleObserver.observe(document.querySelector('.journey-content'));

// Register the service worker on idle after initial load so repeat visits load from local cache without burning Vercel bandwidth.
let swReady;
function ensureServiceWorker() {
  if (!('serviceWorker' in navigator)) return null;
  swReady ??= navigator.serviceWorker.register('/sw.js').then(() => navigator.serviceWorker.ready);
  return swReady;
}
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const start = () => { ensureServiceWorker()?.catch(() => {}); };
    if ('requestIdleCallback' in window) requestIdleCallback(start, { timeout: 2500 });
    else setTimeout(start, 1500);
  }, { once: true });
}

// Prepare the checklist and report offline caching status on first open.
const resources = el('resources');
resources.addEventListener('toggle', () => {
  if (!resources.open) return;
  renderTravelEssentials();
  if (!('serviceWorker' in navigator) || resources.dataset.offlineStarted) return;
  resources.dataset.offlineStarted = 'true';
  ensureServiceWorker().then(() => el('offline').textContent = 'Offline caching active. Opened PDFs save on this device.').catch(() => el('offline').textContent = 'Open the PDFs to download a copy.');
});

import './scenes.js';
