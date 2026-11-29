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
  for (const button of document.querySelectorAll('[data-appearance-toggle]')) {
    button.setAttribute('aria-label', dark ? 'Switch to light appearance' : 'Switch to dark appearance');
    button.title = dark ? 'Switch to light appearance' : 'Switch to dark appearance';
    button.innerHTML = `<span aria-hidden="true">${dark ? '☀' : '☾'}</span><span>${dark ? 'Light' : 'Dark'}</span>`;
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
  let shell = shells.get(container);
  if (shell) {
    if (shell.activeTab !== activeTab) {
      const next = shell.nav.querySelector(`[data-tab="${activeTab}"]`);
      shell.nav.querySelector('[aria-current]')?.removeAttribute('aria-current');
      next.setAttribute('aria-current', 'page');
      shell.nav.style.setProperty('--active-index', tabs.findIndex(tab => tab.id === activeTab));
      shell.ripple(next);
      shell.activeTab = activeTab;
    }
    return;
  }

  container.innerHTML = `<header class="site-masthead"><a class="site-wordmark" href="/#now">EEE / IV 2027</a><button class="appearance-toggle" type="button" data-appearance-toggle></button></header><nav class="iv-nav" aria-label="Trip navigation">
    <span class="dock-selection" aria-hidden="true"></span>
    <canvas class="dock-ripples" aria-hidden="true"></canvas>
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
  shell = { nav, activeTab, ripple: mountDockRipples(nav) };
  shells.set(container, shell);
  syncToggle();
}
