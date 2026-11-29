import { legs } from './data/tripData.js';

const picker = document.querySelector('.seat-picker');
const berthMap = document.getElementById('berth-map');
const exchangeDialog = document.getElementById('seat-exchange');
let berthTask;

function renderStop(label, [station, code, time, date]) {
  return `<div class="seat-train-stop">
    <span>${label} · ${code}</span>
    <strong>${station}</strong>
    <span class="seat-train-time"><b>${time}</b> ${date}</span>
  </div>`;
}

document.getElementById('rail-legs').innerHTML = legs.filter(leg => leg.mode === 'rail').map(leg => `
  <li class="seat-train">
    <div class="seat-train-heading"><h2>${leg.name}</h2><span>${leg.number}</span></div>
    <div class="seat-train-route">
      ${renderStop('Departure', leg.dep)}
      <span class="seat-train-arrow" aria-hidden="true">→</span>
      ${renderStop('Arrival', leg.arr)}
    </div>
    <div class="seat-train-footer">
      ${leg.berth
        ? `<a data-trip-link href="${leg.berth}">Open berth map <span aria-hidden="true">↗</span></a>`
        : '<span>Berth details pending</span>'}
    </div>
  </li>`).join('');

document.getElementById('exchange-seats').addEventListener('click', () => exchangeDialog.showModal());

export function showSeats(showBerths, anchor) {
  picker.hidden = showBerths;
  berthMap.hidden = !showBerths;
  if (!showBerths) return;

  if (!berthTask) {
    const status = document.getElementById('berth-status');
    status.textContent = 'Loading berth map…';
    berthTask = import('../seats/app.js').then(() => {
      status.hidden = true;
    }).catch(() => {
      status.textContent = 'Couldn’t load the berth map. Reopen it from Seats to retry.';
      berthTask = null;
    });
  }
  if (anchor === 'seat-map') {
    berthTask.then(() => {
      if (!berthMap.hidden && location.hash === '#seat-map') {
        document.getElementById(anchor)?.scrollIntoView();
      }
    });
  }
}
