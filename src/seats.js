import { legs } from './data/tripData.js';

const picker = document.querySelector('.seat-picker');
const berthMap = document.getElementById('berth-map');
const exchangeDialog = document.getElementById('seat-exchange');
const chart = document.getElementById('berth-chart');
const status = document.getElementById('berth-status');
const loadRoster = {
  himsagar: () => import('../seats/passengers.js'),
  swarn: () => import('../seats/swarn.js'),
  runicha: () => import('../seats/runicha.js'),
  millennium: () => import('../seats/millennium.js')
};
let request = 0;
let displayedTrain;
let disposeBerthMap;

function renderStop(label, { station, code, time, date }) {
  return `<div class="seat-train-stop">
    <span>${label} · ${code}</span>
    <strong>${station}</strong>
    <span class="seat-train-time"><b>${time}</b> ${date}</span>
  </div>`;
}

const railLegs = legs.filter(leg => leg.mode === 'rail');
const waitlisted = railLegs.filter(leg => leg.berthWaitlisted);
document.getElementById('rail-legs').innerHTML = railLegs.map(leg => `
  <li class="seat-train">
    <div class="seat-train-heading"><h2>${leg.name}</h2><span>${leg.number}</span></div>
    <div class="seat-train-route">
      ${renderStop('Departure', leg.dep)}
      <span class="seat-train-arrow" aria-hidden="true">→</span>
      ${renderStop('Arrival', leg.arr)}
    </div>
    <div class="seat-train-footer">
      ${leg.berth
        ? `<a data-trip-link href="${leg.berth}">Open berth map <span aria-hidden="true">→</span></a>`
        : '<span>Berth details pending</span>'}
      ${leg.berthPartial ? '<p class="seat-roster-note">Partial berth map. More tickets to be added.</p>' : ''}
    </div>
  </li>`).join('') + (waitlisted.length ? `
  <li class="seat-waitlist"><span aria-hidden="true">!</span>
    <div><strong>Some passengers are waitlisted</strong>
      Open the ${waitlisted.map(leg => `<a data-trip-link href="${leg.berth}">${leg.name} berth map</a>`).join(', ')}
      for confirmed assignments, RAC and waitlist positions.
    </div>
  </li>` : '');

document.getElementById('exchange-seats').addEventListener('click', () => exchangeDialog.showModal());

export async function showSeats(path, anchor) {
  const leg = legs.find(entry => entry.berth === path)
    ?? (anchor === 'seat-map' ? legs.find(entry => entry.id === 'himsagar') : undefined);
  const visit = ++request;
  picker.hidden = Boolean(leg);
  berthMap.hidden = !leg;
  if (!leg) return;

  if (displayedTrain !== leg.id) {
    chart.hidden = true;
    status.hidden = false;
    status.textContent = 'Loading berth map…';
    try {
      const [{ mountBerthMap }, roster] = await Promise.all([
        import('../seats/app.js'), loadRoster[leg.id]()
      ]);
      if (visit !== request || berthMap.closest('[hidden], .view-panel:not(.is-active)')) return;
      displayedTrain = undefined;
      chart.hidden = false;
      disposeBerthMap?.();
      disposeBerthMap = mountBerthMap(chart, leg, roster);
      displayedTrain = leg.id;
    } catch {
      if (visit === request) {
        chart.hidden = true;
        status.textContent = 'Couldn’t load the berth map. Reopen it from Seats to retry.';
      }
      return;
    }
  }
  chart.hidden = false;
  status.hidden = true;
  if (anchor === 'seat-map' && location.hash === '#seat-map') chart.querySelector('#seat-map')?.scrollIntoView();
}
