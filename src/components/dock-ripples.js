// The highlight travels along the border on tab selection.
export function mountDockRipples(nav) {
  const mobile = matchMedia('(max-width: 768px)');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const reflection = nav.querySelector('.dock-ripple');
  const links = Array.from(nav.querySelectorAll('.iv-nav-item'));
  let ripple;

  function reflect(event) {
    if (!mobile.matches || reducedMotion.matches) return;
    const tab = links.indexOf(event.target.closest('.iv-nav-item'));
    if (tab < 0) return;

    const active = links.findIndex(link => link.hasAttribute('aria-current'));
    const from = active === tab ? tab - .35 : Math.max(0, active);
    ripple?.cancel();
    ripple = reflection.animate([
      { transform: `translateX(${from * 100}%) scaleX(.6)`, opacity: .3 },
      { opacity: .92, offset: .45 },
      { transform: `translateX(${tab * 100}%) scaleX(1.15)`, opacity: 0 },
    ], { duration: 320, easing: 'cubic-bezier(.18,.7,.32,1)' });
  }

  nav.addEventListener('pointerdown', event => {
    if (event.button === 0) reflect(event);
  }, { passive: true });
  nav.addEventListener('click', event => {
    if (event.detail === 0) reflect(event);
  });
  reducedMotion.addEventListener('change', () => ripple?.cancel());
}
