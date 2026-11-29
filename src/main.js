import './styles/tokens.css';
import './styles/spatial-layout.css';
import './components/NavShell.css';
import './components/BottomSheet.css';
import './components/BoardingPassCard.css';
import './styles/dashboard.css';
import { renderNavShell } from './components/NavShell.js';
import { getTripStatus } from './components/NowStatusBanner.js';
import { formatWhatsAppUpdate } from './components/BoardingPassCard.js';
import { applyPlaceTheme } from './map/map-themes.js';
import { openAtlas } from './map/atlas.js';
import { days, legs } from './data/tripData.js';

const el = id => document.getElementById(id);
const preview = el('preview');
let currentDay;
let toastTimer;
function renderStatus(changeTheme = true) {
  const status = getTripStatus(days, new Date(), preview.value === '' ? null : Number(preview.value));
  currentDay = status.day;
  el('phase').textContent = status.label;
  el('headline').textContent = currentDay.title;
  el('intro').textContent = currentDay.intro;
  el('next').textContent = status.phase === 'completed' ? 'The visit has concluded in Ernakulam.' : (status.phase === 'countdown' ? currentDay.steps[0] : days[status.dayIndex + 1]?.title || currentDay.steps.at(-1));
  if (changeTheme) applyPlaceTheme(currentDay.place);
}
preview.innerHTML = '<option value="">Live trip clock</option>' + days.map((d,i) => `<option value="${i}">Day ${d.day} · ${d.date}</option>`).join('');
preview.onchange = () => renderStatus();
renderStatus();
setInterval(() => renderStatus(false), 60000);
el('schedule').innerHTML = days.map((d,i) => `<details><summary><span class="day-number">${d.day}</span><span><small>${d.date}</small><b>${d.title}</b></span></summary><div class="day-body"><p>${d.intro}</p><ul>${d.steps.map(s=>'<li>'+s+'</li>').join('')}</ul><p>${d.tip}</p><p><strong>Overnight</strong> · ${d.sleep}</p><button class="iv-btn-ghost" data-day="${i}">Copy update</button></div></details>`).join('');
el('schedule').querySelectorAll('summary').forEach((s,i)=>s.onclick=()=>applyPlaceTheme(days[i].place));
function dayUpdate(day) {
  return ['[IV 2026 · EEE] Day '+day.day+' · '+day.date, day.title, ...day.steps].join('\n');
}
document.addEventListener('click',async event=>{
  const button=event.target.closest('[data-copy-leg],[data-day],#share-now');
  if (!button) return;
  const leg=legs.find(l=>l.id===button.dataset.copyLeg);
  const message=leg ? formatWhatsAppUpdate(leg) : dayUpdate(days[button.dataset.day] || currentDay);
  try { await navigator.clipboard.writeText(message); el('toast').textContent='Update copied'; }
  catch { window.prompt('Copy this trip update',message); }
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>el('toast').textContent='',2300);
});
el('bookings').innerHTML=legs.filter(l=>l.booking).map(l=>`<p class="booking"><strong>${l.name} · ${l.number}</strong><span>${l.booking} · 08:00 IST</span></p>`).join('');
const packing=['College ID and government photo ID','Tickets and berth details','Formal clothing for the industrial visit','Warm layers and walking shoes','Medication and drinking water','Phone charger and power bank'];
el('packing').innerHTML=packing.map((item,i)=>`<label><input type="checkbox" data-item="${i}"> ${item}</label>`).join('');
for (const input of el('packing').querySelectorAll('input')) {
  const key='iv-packing-'+input.dataset.item;
  input.checked=localStorage.getItem(key)==='1';
  input.onchange=()=>localStorage.setItem(key,input.checked?'1':'0');
}
function navigate() {
  const [tab,place]=location.hash.slice(1).split('/');
  const active=tab==='map'?'map':'now';
  document.querySelectorAll('.view-panel').forEach(panel=>panel.classList.toggle('is-active',panel.id===active));
  renderNavShell(el('iv-nav-root'),{activeTab:active});
  window.scrollTo(0,0);
  if(active==='map') openAtlas(place).catch(()=>el('selection').textContent='The map could not load. Reopen Map to retry.');
  if(active==='now') renderStatus();
  if(tab==='vault'){ el('resources').open=true; el('resources').scrollIntoView(); }
}
window.addEventListener('hashchange',navigate);
navigate();
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').then(()=>navigator.serviceWorker.ready).then(()=>el('offline').textContent='Documents available offline on this device.').catch(()=>el('offline').textContent='Open the PDFs to download a copy.');
}


el('to-itinerary').onclick=()=>{
  const heading=el('itinerary');
  heading.focus({preventScroll:true});
  heading.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
};
import './scenes.js';
