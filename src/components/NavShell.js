import { trip } from '../data/tripData.js';
import emblem from '../assets/zaptora-emblem.svg?raw';
import { mountDockRipples } from './dock-ripples.js';

const tabs = [
  { id: 'now', label: 'Journey', href: '/#train', icon: 'compass' },
  { id: 'itinerary', label: 'Schedule', href: '/#schedule', icon: 'vault' },
  { id: 'map', label: 'Map', href: '/map', icon: 'map' },
  { id: 'seats', label: 'Seats', href: '/seats', icon: 'ticket' },
];
const sun = '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"/>';
const moon = '<path d="M20.8 14.2A9 9 0 0 1 9.8 3.1a9 9 0 1 0 11 11.1Z"/>';
const appearanceIcon = (shape, mode) => `<svg class="appearance-icon appearance-icon--${mode}" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${shape}</svg>`;

function syncToggle() {
  const dark = document.documentElement.dataset.appearance === 'dark';
  document.querySelector('meta[name="theme-color"]').content = dark ? '#000000' : '#edf3f2';
  for (const button of document.querySelectorAll('[data-appearance-toggle]')) {
    button.setAttribute('aria-checked', String(dark));
    button.title = dark ? 'Switch to light mode' : 'Switch to dark mode';
  }
}
function applyAppearance(value) {
  document.documentElement.dataset.appearance = value;
  syncToggle();
}
window.addEventListener('storage', event => {
  if (event.key !== 'iv-appearance' && event.key !== null) return;
  applyAppearance(event.newValue === 'dark' ? 'dark' : 'light');
});
const shells = new WeakMap();

export function renderNavShell(container, { activeTab = 'now' } = {}) {
  const shell = shells.get(container);
  if (shell) {
    if (shell.activeTab !== activeTab) {
      const next = shell.nav.querySelector(`[data-tab="${activeTab}"]`);
      shell.nav.querySelector('[aria-current]')?.removeAttribute('aria-current');
      next.setAttribute('aria-current', 'page');
      shell.nav.style.setProperty('--active-index', tabs.findIndex(tab => tab.id === activeTab));
      shell.activeTab = activeTab;
    }
    return;
  }

  container.innerHTML = `<header class="site-masthead">
    <a class="site-wordmark liquid-glass" href="/#train" aria-label="Trip home"><span class="masthead-emblem" aria-hidden="true">${emblem}</span></a>
    <p class="masthead-trip-dates liquid-glass">
      <span><time datetime="${trip.startDate}">${trip.startLabel}</time>–<time datetime="${trip.endDate}">${trip.endLabel}</time></span>
      <span class="masthead-trip-line" aria-hidden="true"></span>
    </p>
    <button class="appearance-toggle liquid-glass" type="button" role="switch" aria-label="Dark mode" aria-checked="false" data-appearance-toggle>
      <span class="appearance-track" aria-hidden="true"><span>Light</span><span>Dark</span></span>
      <span class="appearance-map-icons" aria-hidden="true">${appearanceIcon(sun, 'light')}${appearanceIcon(moon, 'dark')}</span>
    </button>
  </header><nav class="iv-nav liquid-glass" aria-label="Trip navigation">
    <span class="dock-cue" aria-hidden="true"></span>
    <span class="dock-selection" aria-hidden="true"></span>
    <span class="dock-rim" aria-hidden="true"><span class="dock-ripple"></span></span>
    ${tabs.map(tab => `<a class="iv-nav-item" href="${tab.href}" data-tab="${tab.id}"
      ${tab.id === activeTab ? 'aria-current="page"' : ''}>
      <svg aria-hidden="true"><use href="/assets/icons.svg#icon-${tab.icon}"/></svg>
      ${tab.id === 'now' ? '<span class="globe-label-nav">Globe</span>' : ''}
      <span class="${tab.id === 'now' ? 'journey-label-nav' : ''}">${tab.label}</span></a>`).join('')}
  </nav>`;
  container.querySelector('[data-appearance-toggle]').onclick = () => {
    const appearance = document.documentElement.dataset.appearance === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('iv-appearance', appearance); } catch {}
    applyAppearance(appearance);
  };
  const nav = container.querySelector('.iv-nav');
  nav.style.setProperty('--active-index', tabs.findIndex(tab => tab.id === activeTab));
  mountDockRipples(nav);
  shells.set(container, { nav, activeTab });
  syncToggle();
}
