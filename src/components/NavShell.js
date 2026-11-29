const tabs = [
  { id: 'now', label: 'Now', href: '/#now', icon: 'compass' },
  { id: 'map', label: 'Map', href: '/#map', icon: 'map' },
  { id: 'seats', label: 'Seats', href: '/seats', icon: 'ticket' },
];

export function renderNavShell(container, { activeTab = 'now' } = {}) {
  container.innerHTML = `<nav class="iv-nav" aria-label="Trip navigation">
    ${tabs.map(tab => `<a class="iv-nav-item" href="${tab.href}" data-tab="${tab.id}"
      ${tab.id === activeTab ? 'aria-current="page"' : ''}>
      <svg aria-hidden="true"><use href="/assets/icons.svg#icon-${tab.icon}"/></svg>
      <span>${tab.label}</span></a>`).join('')}
  </nav>`;
}
