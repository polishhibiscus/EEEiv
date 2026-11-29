// A damped wave travels along the glass after a touch or a change of tab.
const POINTS = 48;
const STEP = 1000 / 60;

export function mountDockRipples(nav) {
  const mobile = matchMedia('(max-width: 768px)');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = nav.querySelector('.dock-ripples');
  const context = canvas.getContext('2d');
  if (!context) return () => {};

  const displacement = new Float32Array(POINTS);
  const velocity = new Float32Array(POINTS);
  let frame = 0;
  let previousTime = 0;
  let elapsed = 0;
  let width = 0;
  let height = 0;

  function resize() {
    const bounds = canvas.getBoundingClientRect();
    width = bounds.width;
    height = bounds.height;
    const scale = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    context.setTransform(scale, 0, 0, scale, 0, 0);
  }
  new ResizeObserver(resize).observe(canvas);

  function advance() {
    let energy = 0;
    for (let i = 0; i < POINTS; i++) {
      const left = displacement[Math.max(i - 1, 0)];
      const right = displacement[Math.min(i + 1, POINTS - 1)];
      const spring = (left + right - 2 * displacement[i]) * .24;
      velocity[i] = (velocity[i] + spring - displacement[i] * .035) * .93;
    }
    for (let i = 0; i < POINTS; i++) {
      displacement[i] += velocity[i];
      energy = Math.max(energy, Math.abs(displacement[i]), Math.abs(velocity[i]));
    }
    return energy;
  }

  function draw(energy) {
    context.clearRect(0, 0, width, height);
    const light = context.createLinearGradient(0, 0, 0, height);
    light.addColorStop(0, 'rgba(246, 255, 255, .92)');
    light.addColorStop(.35, 'rgba(168, 246, 240, .37)');
    light.addColorStop(1, 'rgba(168, 246, 240, 0)');
    context.globalAlpha = Math.min(.85, energy * .12);
    context.fillStyle = light;
    context.beginPath();
    context.moveTo(0, 0);
    for (let i = 0; i < POINTS; i++) {
      context.lineTo(width * i / (POINTS - 1), height * .17 + displacement[i]);
    }
    context.lineTo(width, 0);
    context.closePath();
    context.fill();
    context.globalAlpha = 1;
  }

  function settle() {
    cancelAnimationFrame(frame);
    frame = 0;
    previousTime = 0;
    elapsed = 0;
    displacement.fill(0);
    velocity.fill(0);
    context.clearRect(0, 0, width, height);
  }

  function tick(time) {
    elapsed += previousTime ? Math.min(time - previousTime, STEP * 3) : STEP;
    previousTime = time;
    let energy = null;
    while (elapsed >= STEP) {
      elapsed -= STEP;
      energy = advance();
    }
    if (energy !== null) {
      if (energy < .045) {
        settle();
        return;
      }
      draw(energy);
    }
    frame = requestAnimationFrame(tick);
  }

  function disturb(fraction, strength) {
    if (!mobile.matches || reducedMotion.matches || !width) return;
    const center = fraction * (POINTS - 1);
    for (let i = 0; i < POINTS; i++) {
      const falloff = Math.exp(-((i - center) ** 2) / 9);
      velocity[i] = Math.max(-6, Math.min(6, velocity[i] + strength * falloff));
    }
    if (!frame) frame = requestAnimationFrame(tick);
  }

  nav.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    const { left, width } = nav.getBoundingClientRect();
    disturb((event.clientX - left) / width, 4.7);
  });
  mobile.addEventListener('change', settle);
  reducedMotion.addEventListener('change', settle);

  return tab => {
    const bounds = nav.getBoundingClientRect();
    const target = tab.getBoundingClientRect();
    disturb((target.left + target.width / 2 - bounds.left) / bounds.width, 3.6);
  };
}
