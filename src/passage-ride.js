import { saveSouvenir } from './passage-souvenir.js';
import { createSky } from './passage-sky.js';
import './styles/passage-ride.css';

const ink = ['#117161', '#ae414e', '#ad4625', '#945025', '#335485', '#34637a', '#275e49', '#1a6978'];
// Bespoke railway cancellation marks in trip order.
const dies = [
  'M3 24q12 3 26 0l-5 4H8z M10 23Q16 10 8 8M2 13Q4 5 10 8Q15 3 20 11M10 8q-1-6-6-5M10 8q6-2 6 7M22 22V12l7 8h-7',
  'M3 27h26M5 26V11M27 26V11M9 26V15h14v11M13 26v-5q3-6 6 0v5M10 15Q7 10 16 5Q25 10 22 15M16 5V2',
  'M16 3 28 14 16 26 4 14Z M4 14Q16 7 28 14M16 3v23l-4 4m4-4 4 4',
  'M4 27V11h4v4h4V8h8v7h4v-4h4v16H4M13 27v-5q3-5 6 0v5M16 8V2l6 2-6 2',
  'M4 27h24M6 27V10h20v17M11 27v-7a5 5 0 0 1 10 0v7M9 10V6h14v4M13 6V3h6v3',
  'M2 26 14 5l7 12 3-6 7 15z M9 14l4 2 3-4 3 2M21 17l4 9',
  'M2 24h12L8 15h4L8 7l-4 8h4z M13 21h16l-6-9h3L21 3l-5 9h3z M8 24v5M21 21v8',
  'M2 27q4-3 8 0t8 0t8 0M9 24 15 4l5 20M4 9 29 19M15 4 4 9M15 4 29 19M4 9v10l7-6',
];

let audio;
function whistle() {
  if (!window.AudioContext) return;
  audio ??= new AudioContext();
  audio.resume().catch(() => {});
  const start = audio.currentTime;
  for (const [delay, length] of [
    [0, 0.19],
    [0.4, 0.5],
  ]) {
    for (const pitch of [311, 392, 466]) {
      const tone = audio.createOscillator();
      const gain = audio.createGain();
      const at = start + delay;
      tone.type = 'triangle';
      tone.frequency.setValueAtTime(pitch * 0.95, at);
      tone.frequency.linearRampToValueAtTime(pitch, at + 0.06);
      tone.frequency.linearRampToValueAtTime(pitch * 0.98, at + length);
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(0.043, at + 0.045);
      gain.gain.setTargetAtTime(0.0001, at + length, 0.08);
      tone.connect(gain).connect(audio.destination);
      tone.start(at);
      tone.stop(at + length + 0.48);
    }
  }
}

export function mountRide(stage, { stops, places, seek, reduced, saveData }, train) {
  const figure = stage.closest('figure');
  const theatre = figure.closest('.journey-theatre');
  const phone = figure.querySelector('.journey-phone-nav');
  const sheet = phone.querySelector('dialog');
  const trigger = phone.querySelector('.station-trigger');
  const paint = createSky(stage);
  // Each stop occupies one bit. No identity or passenger details are stored.
  const key = 'iv-2027-rail-marks';
  let collected = 0;
  try {
    collected = Number(localStorage.getItem(key)) & 255;
  } catch {}
  const names = stops.map((id) => places[id].name);
  const has = (i) => Boolean(collected & (1 << i));
  const count = () => names.filter((_, i) => has(i)).length;
  const stamp = (i) => `<svg viewBox="0 0 52 52" aria-hidden="true">
    <circle cx="26" cy="26" r="24"/><circle cx="26" cy="26" r="21" stroke-dasharray="1 3"/>
    <path transform="translate(10 10)" d="${dies[i]}"/></svg>`;
  const play = document.createElement('button');
  play.className = 'ride-play';
  play.innerHTML =
    '<svg viewBox="0 0 24 24" width="21" height="21" fill="currentColor" aria-hidden="true"><path d="M7 4.7Q7 3 8.6 4L20 11Q21.5 12 20 13L8.6 20Q7 21 7 19.3Z"/><path d="M5 5h5v14H5zm9 0h5v14h-5z"/></svg>';
  const bar = document.createElement('div');
  bar.className = 'ride-bar';
  trigger.before(bar);
  bar.append(play, trigger);
  const engine = document.createElement('button');
  engine.className = 'ride-cab';
  const receipt = document.createElement('button');
  receipt.className = 'ride-receipt';
  receipt.hidden = true;
  receipt.setAttribute('aria-live', 'polite');
  phone.append(engine, receipt);
  const album = document.createElement('details');
  album.className = 'rail-album';
  album.innerHTML = `<summary></summary><p></p>
    <div>${names.map((name, i) => `<button type="button" style="--tilt:${i % 2 ? 9 : -8}deg">${stamp(i)}${name}</button>`).join('')}</div>`;
  sheet.querySelector('.station-views').before(album);
  const marks = [...album.querySelectorAll('button')];
  marks.forEach(
    (mark, i) =>
      (mark.onclick = () => {
        sheet.close();
        seek(i);
      }),
  );
  const souvenir = document.createElement('button');
  souvenir.className = 'ride-souvenir';
  souvenir.textContent = 'Save souvenir ticket';
  souvenir.onclick = () => saveSouvenir(train, stops, places, dies, ink);
  album.append(souvenir);
  function refresh() {
    souvenir.hidden = count() !== names.length;
    album.querySelector('p').textContent = souvenir.hidden
      ? 'Tap the engine at each stop to sound the horn. Collect all eight stamps to unlock a souvenir ticket.'
      : 'All eight stops collected. Your souvenir ticket is ready.';
    album.querySelector('summary').textContent = 'Journey stamps · ' + count() + ' / ' + names.length;
    marks.forEach((mark, i) => {
      mark.dataset.found = has(i);
      mark.setAttribute('aria-label', 'Visit ' + names[i] + (has(i) ? ', collected' : ', stamp missing'));
    });
  }
  refresh();

  let wake,
    frame = 0,
    active = false,
    playing = false,
    last = 0,
    scene;
  let t = 0,
    horn = -10,
    lastPaint = -100,
    receiptTimer,
    lastStop = -1,
    progress = 0;
  const motion = () => !reduced.matches && !saveData;
  function startFrames() {
    clearTimeout(wake);
    if (active && scene && !sheet.open && motion() && !frame) frame = requestAnimationFrame(tick);
  }
  function playback(value) {
    playing = value;
    play.setAttribute('aria-pressed', String(value));
    play.setAttribute('aria-label', value ? 'Pause journey' : 'Play journey');
  }
  function pause() {
    playback(false);
  }
  pause();
  function tick(now) {
    frame = 0;
    if (!active || sheet.open || !motion()) return;
    const dt = Math.max(0, Math.min(60, now - last)) / 1000;
    last = now;
    t += dt;
    if (playing) {
      // Retain subpixel progress on phones that round window.scrollY.
      const span = theatre.offsetHeight - figure.offsetHeight;
      if (span <= 0) pause();
      else {
        progress = Math.min(1, progress + dt / 49);
        const top = theatre.getBoundingClientRect().top + scrollY;
        window.scrollTo({ top: Math.max(0, top) + span * progress, behavior: 'instant' });
        if (progress >= 1) pause();
      }
    }
    // Small atmospheric details need fewer frames when the train is still.
    if (now - lastPaint >= 30) {
      paint(scene, t, t - horn, count() === names.length);
      lastPaint = now;
    }
    if (playing || t - horn < 2.7) startFrames();
    else wake = setTimeout(startFrames, 32);
  }
  play.onclick = () => {
    if (playing) return pause();
    if (!motion() || !scene) return;
    progress = scene.position / (names.length - 1);
    if (progress > 0.999) {
      progress = 0;
      seek(0);
    }
    playback(true);
    startFrames();
  };
  // Never capture vertical swipes. A drag, navigation or opening the sheet
  // gives scrolling straight back to the passenger.
  window.addEventListener(
    'pointerdown',
    (event) => {
      if (playing && !play.contains(event.target) && event.target !== engine) pause();
    },
    { passive: true },
  );
  for (const type of ['touchmove', 'wheel', 'keydown'])
    window.addEventListener(
      type,
      (event) => {
        if (playing && !(event.type === 'keydown' && event.target === play)) pause();
      },
      { passive: true },
    );
  sheet.addEventListener('close', startFrames);
  // A change of theme must relight a stationary train in reduced-motion mode.
  new MutationObserver(() => {
    if (active && scene) paint(scene, t, motion() ? t - horn : 10, count() === names.length);
  }).observe(document.documentElement, { attributeFilter: ['data-appearance'] });
  receipt.onclick = () => {
    pause();
    receipt.hidden = true;
    album.open = true;
    sheet.showModal();
  };
  let sounded = -Infinity;
  engine.onclick = () => {
    if (!scene || performance.now() - sounded < 950) return;
    sounded = performance.now();
    const i = Math.round(scene.position);
    collected |= 1 << i;
    try {
      localStorage.setItem(key, String(collected));
    } catch {}
    refresh();
    horn = t;
    startFrames();
    receipt.style.setProperty('--ink-color', ink[i]);
    receipt.innerHTML =
      stamp(i) +
      `<span><strong>${names[i]}</strong><small>${count() === names.length ? 'Get ticket →' : count() + ' / ' + names.length + ' stamps'}</small></span>`;
    receipt.hidden = false;
    if (motion())
      receipt.animate(
        [
          { opacity: 0, transform: 'translateY(10px) rotate(8deg) scale(1.3)' },
          { opacity: 1, transform: 'rotate(-5deg) scale(.95)', offset: 0.52 },
          { transform: 'rotate(-3deg)' },
        ],
        { duration: 330, easing: 'ease-out' },
      );
    clearTimeout(receiptTimer);
    receiptTimer = setTimeout(() => (receipt.hidden = true), 2900);
    try {
      whistle();
    } catch {} // Stamps still work with audio disabled.
  };

  return {
    active(value) {
      active = value;
      play.hidden = !motion();
      if (!active || !motion()) {
        receipt.hidden = true;
        pause();
        clearTimeout(wake);
        cancelAnimationFrame(frame);
        frame = 0;
        if (scene && active) paint(scene, 0, 10, false);
      }
      if (active) startFrames();
    },
    draw(next) {
      const i = Math.round(next.position);
      if (i !== lastStop) {
        lastStop = i;
        receipt.hidden = true;
        engine.setAttribute('aria-label', 'Sound the horn and stamp ' + names[i]);
      }
      engine.style.transform =
        'translate3d(' + next.lampX + 'px,' + next.lampY + 'px,0) translate(-65%,-50%)';
      scene = next;
      paint(scene, t, motion() ? t - horn : 10, count() === names.length);
      lastPaint = performance.now();
      startFrames();
    },
  };
}
