function scheduleDockCue(nav, mobile, reducedMotion) {
  if (!mobile.matches || reducedMotion.matches) return;
  const controller = new AbortController();
  const options = { signal: controller.signal };
  let timer;
  function dismiss() {
    clearTimeout(timer);
    nav.classList.remove('is-introducing');
    controller.abort();
  }
  function schedule() {
    clearTimeout(timer);
    if (nav.classList.contains('is-introducing')) return dismiss();
    if (document.hidden) return;
    timer = setTimeout(() => {
      if (!mobile.matches || reducedMotion.matches) return dismiss();
      nav.classList.add('is-introducing');
      timer = setTimeout(dismiss, 1050);
    }, 1500);
  }
  for (const event of ['pointerdown', 'focusin', 'click']) nav.addEventListener(event, dismiss, options);
  document.addEventListener('visibilitychange', schedule, options);
  schedule();
}

// The highlight travels along the border on tab selection.
export function mountDockRipples(nav) {
  const mobile = matchMedia('(max-width: 768px)');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const reflection = nav.querySelector('.dock-ripple');
  const links = Array.from(nav.querySelectorAll('.iv-nav-item'));
  let ripple;

  scheduleDockCue(nav, mobile, reducedMotion);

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
