export function mountDiscoveryCues() {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  if (reducedMotion.matches || !('IntersectionObserver' in window)) return () => {};

  const mobile = matchMedia('(max-width: 768px)').matches;
  const watched = new Map();
  const visible = new Map();
  const seen = new Set();
  // Let the dock finish its entrance before highlighting any other control.
  let nextCueTime = performance.now() + (mobile ? 2900 : 0);
  let timer;
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!watched.has(entry.target)) continue;
      if (entry.isIntersecting && entry.intersectionRatio >= .8) {
        visible.set(entry.target, performance.now() + 850);
      } else {
        visible.delete(entry.target);
      }
    }
    schedule();
  }, { threshold: .8, rootMargin: mobile ? '0px 0px -80px' : '0px' });

  function schedule() {
    clearTimeout(timer);
    if (document.hidden || reducedMotion.matches || !visible.size) return;
    const readyTime = Math.min(...visible.values());
    timer = setTimeout(play, Math.max(nextCueTime, readyTime) - performance.now());
  }

  function finishGroup(group) {
    seen.add(group);
    for (const [target, key] of watched) {
      if (key !== group) continue;
      observer.unobserve(target);
      watched.delete(target);
      visible.delete(target);
    }
  }

  function play() {
    if (document.hidden || reducedMotion.matches) return;
    const now = performance.now();
    for (const [target, readyTime] of visible) {
      if (readyTime > now) continue;
      finishGroup(watched.get(target));
      target.classList.add('has-discovery-cue');
      setTimeout(() => target.classList.remove('has-discovery-cue'), 1100);
      nextCueTime = now + 2400;
      break;
    }
    schedule();
  }

  function acknowledge(event) {
    const target = event.target.closest('a,button,summary');
    if (!target) return;
    target.classList.remove('has-discovery-cue');
    if (!watched.has(target)) return;
    finishGroup(watched.get(target));
    schedule();
  }

  document.addEventListener('pointerdown', acknowledge, { capture: true, passive: true });
  document.addEventListener('focusin', acknowledge);
  document.addEventListener('visibilitychange', schedule);
  reducedMotion.addEventListener('change', schedule);

  return function watch(selector, group) {
    for (const target of document.querySelectorAll(selector)) {
      const key = group ?? target;
      if (seen.has(key) || watched.has(target)) continue;
      watched.set(target, key);
      observer.observe(target);
    }
  };
}
