import { legs, places } from '../data/tripData.js';
import { LEG_TRACK_STYLES } from './map-themes.js';
import { BottomSheet } from '../components/BottomSheet.js';

export function renderRouteList(routes = legs) {
  document.getElementById('list-legs').innerHTML = `Trip routes · ${routes.length} <span aria-hidden="true">↑</span>`;
  document.getElementById('leg-list').innerHTML = routes.map(leg =>
    `<button data-leg="${leg.id}" data-travel-mode="${leg.mode}" style="--track:${LEG_TRACK_STYLES[leg.id].color}">
      <span class="route-swatch" aria-hidden="true"></span>
      <small>${leg.mode} · ${leg.date}</small><strong>${leg.name}</strong>
      <span>${places[leg.from].name} → ${places[leg.to].name}</span>
    </button>`
  ).join('');
}

export function mountRouteList(onSelect) {
  const sheet = new BottomSheet(document.querySelector('.iv-sheet'));
  const list = document.getElementById('leg-list');
  const listButton = document.getElementById('list-legs');
  listButton.disabled = sheet.handle.disabled = false;
  listButton.onclick = () => {
    sheet.el.dataset.sheetView = 'list';
    sheet.snapTo('full');
    list.querySelector('button')?.focus({ preventScroll: true });
  };
  document.getElementById('read-leg').onclick = () => {
    sheet.el.dataset.sheetView = 'detail';
    sheet.snapTo('full');
    sheet.body.scrollTop = 0;
    document.getElementById('selection').focus({ preventScroll: true });
  };
  document.getElementById('show-map').onclick = () => {
    sheet.snapTo('peek');
    listButton.focus({ preventScroll: true });
  };
  list.onclick = event => {
    const row = event.target.closest('[data-leg]');
    if (row) onSelect(row.dataset.leg);
  };
  renderRouteList();
  return sheet;
}
