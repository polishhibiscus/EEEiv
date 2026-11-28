/**
 * Unified 4-tab Navigation Shell shared by / (main dashboard) and /seats (berth map).
 */

export function renderNavShell(container, { activeTab = 'now', isSeatsPage = false, onSelectTab = () => {} } = {}) {
  const items = [
    { id: 'now',   label: 'Now',   href: isSeatsPage ? '/#now' : '#now',     icon: 'icon-compass' },
    { id: 'map',   label: 'Atlas', href: isSeatsPage ? '/#map' : '#map',     icon: 'icon-map' },
    { id: 'seats', label: 'Seats', href: '/seats',                           icon: 'icon-ticket' },
    { id: 'vault', label: 'Vault', href: isSeatsPage ? '/#vault' : '#vault', icon: 'icon-vault' },
  ];

  container.innerHTML = `
    <nav class="iv-nav" aria-label="Industrial Visit 2026 EEE Navigation">
      <a class="iv-nav-brand" href="/" title="Industrial Visit 2026 · EEE" aria-label="Home">
        <svg width="24" height="24" viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <path d="M5 23L13 11L19 19L23 14L27 23H5Z" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/>
          <line x1="5" y1="27" x2="27" y2="27" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
        </svg>
      </a>
      ${items.map((item) => {
        const active = item.id === activeTab ? 'is-active' : '';
        if (item.id === 'seats' || isSeatsPage) {
          return `<a class="iv-nav-item ${active}" href="${item.href}" data-tab="${item.id}">
            <span class="iv-nav-icon-wrap"><svg><use href="/assets/icons.svg#${item.icon}"/></svg></span>
            <span>${item.label}</span>
          </a>`;
        }
        return `<button type="button" class="iv-nav-item ${active}" data-tab="${item.id}">
          <span class="iv-nav-icon-wrap"><svg><use href="/assets/icons.svg#${item.icon}"/></svg></span>
          <span>${item.label}</span>
        </button>`;
      }).join('')}
    </nav>
  `;

  if (!isSeatsPage) {
    container.querySelectorAll('button[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.tab;
        container.querySelectorAll('.iv-nav-item').forEach((el) => el.classList.toggle('is-active', el.dataset.tab === tab));
        onSelectTab(tab);
      });
    });
  }
}
