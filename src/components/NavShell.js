import { mountDockRipples } from './dock-ripples.js';

const tabs = [
  { id: 'now', label: 'Globe', href: '/#now', icon: 'compass' },
  { id: 'itinerary', label: 'Schedule', href: '/#itinerary', icon: 'vault' },
  { id: 'map', label: 'Map', href: '/#map', icon: 'map' },
  { id: 'seats', label: 'Seats', href: '/seats', icon: 'ticket' },
];
const preference = matchMedia('(prefers-color-scheme: dark)');
let override = null;
try { const saved = localStorage.getItem('iv-appearance'); if (saved === 'light' || saved === 'dark') override = saved; } catch {}
function syncToggle() {
  const dark = document.documentElement.dataset.appearance === 'dark';
  const shape = dark
    ? '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"/>'
    : '<path d="M20.8 14.2A9 9 0 0 1 9.8 3.1a9 9 0 1 0 11 11.1Z"/>';
  document.querySelector('meta[name="theme-color"]').content = dark ? '#000000' : '#edf3f2';
  for (const button of document.querySelectorAll('[data-appearance-toggle]')) {
    button.setAttribute('aria-label', dark ? 'Switch to light appearance' : 'Switch to dark appearance');
    button.title = dark ? 'Switch to light appearance' : 'Switch to dark appearance';
    button.innerHTML = `<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${shape}</svg><span>${dark ? 'Light' : 'Dark'}</span>`;
  }
}
function applyAppearance(value) {
  document.documentElement.dataset.appearance = value;
  syncToggle();
}
preference.addEventListener('change', event => { if (!override) applyAppearance(event.matches ? 'dark' : 'light'); });
window.addEventListener('storage', event => {
  if (event.key !== 'iv-appearance') return;
  override = event.newValue === 'light' || event.newValue === 'dark' ? event.newValue : null;
  applyAppearance(override || (preference.matches ? 'dark' : 'light'));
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

  container.innerHTML = `<header class="site-masthead"><a class="site-wordmark" href="/#now">EEE / IV 2027</a><button class="appearance-toggle" type="button" data-appearance-toggle></button></header><nav class="iv-nav" aria-label="Trip navigation">
    <span class="dock-selection" aria-hidden="true"></span>
    <span class="dock-rim" aria-hidden="true"><span class="dock-ripple"></span></span>
    ${tabs.map(tab => `<a class="iv-nav-item" href="${tab.href}" data-tab="${tab.id}"
      ${tab.id === activeTab ? 'aria-current="page"' : ''}>
      <svg aria-hidden="true"><use href="/assets/icons.svg#icon-${tab.icon}"/></svg>
      <span>${tab.label}</span></a>`).join('')}
  </nav>`;
  container.querySelector('[data-appearance-toggle]').onclick = () => {
    override = document.documentElement.dataset.appearance === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('iv-appearance', override); } catch {}
    applyAppearance(override);
  };
  const nav = container.querySelector('.iv-nav');
  nav.style.setProperty('--active-index', tabs.findIndex(tab => tab.id === activeTab));
  mountDockRipples(nav);
  shells.set(container, { nav, activeTab });
  syncToggle();
}
