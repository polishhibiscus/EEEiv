// The reflection stretches across the rim and fades without redrawing the dock.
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

    const position = `translateX(${tab * 100}%)`;
    ripple?.cancel();
    ripple = reflection.animate([
      { transform: `${position} scale(.55, .65)`, opacity: .75 },
      { transform: `${position} scale(2.7, 1.45)`, opacity: 0 },
    ], { duration: 200, easing: 'cubic-bezier(.18,.7,.32,1)' });
  }

  nav.addEventListener('pointerdown', event => {
    if (event.button === 0) reflect(event);
  }, { passive: true });
  nav.addEventListener('click', event => {
    if (event.detail === 0) reflect(event);
  });
  reducedMotion.addEventListener('change', () => ripple?.cancel());
}
