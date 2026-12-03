// The two illustrations share one optional depth renderer. Only the selected station downloads.
import departure from './assets/passage/kottayam.webp';
import departurePortrait from './assets/passage/kottayam-portrait.webp';
import departureDepth from './assets/passage/kottayam-depth.webp';
import arrival from './assets/passage/agra.webp';
import arrivalPortrait from './assets/passage/agra-portrait.webp';
import arrivalDepth from './assets/passage/agra-depth.webp';

const scenes = {
  kottayam: { wide: departure, portrait: departurePortrait, depth: departureDepth, cropLeft: 600 / 1536,
    description: 'Illustrated Kerala departure. The Himsagar Express crosses a palm-lined river.' },
  agra: { wide: arrival, portrait: arrivalPortrait, depth: arrivalDepth, cropLeft: 220 / 1536,
    description: 'Illustrated Agra arrival. The train pulls beneath a station canopy in afternoon light.' },
};
const portraitMedia = '(max-aspect-ratio: 4/5)';

export function mountPassage(stage) {
  const figure = stage.closest('figure');
  const photos = new Map();
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let active, selected, view, engineTask, failed = false, visible = true, frame = 0;
  let pointerX = 0, pointerY = 0, travel = 0;

  function paint() {
    frame = 0;
    if (!active || !visible || stage.hidden || document.hidden) return;
    view?.draw(active, pointerX, pointerY, travel, reducedMotion.matches);
  }
  function queue() {
    if (!frame && visible && !stage.hidden && !document.hidden) frame = requestAnimationFrame(paint);
  }
  function camera() {
    if (!engineTask && !failed && !reducedMotion.matches && !navigator.connection?.saveData) {
      engineTask = import('./passage-camera.js').then(({ mountCamera }) => {
        view = mountCamera(stage, queue);
        if (view) queue();
      }).catch(() => { failed = true; });
    }
    queue();
  }
  function reveal(shot) {
    if (shot !== selected || !shot.image.naturalWidth || !shot.image.complete) return;
    if (active !== shot) {
      active?.picture.classList.remove('is-current');
      shot.picture.classList.add('is-current');
      active = shot;
      stage.setAttribute('aria-label', shot.description);
    }
    view?.reset();
    queue();
  }
  function prepare(id) {
    let shot = photos.get(id);
    if (shot) return shot;
    const spec = scenes[id];
    const picture = document.createElement('picture');
    const source = document.createElement('source');
    source.media = portraitMedia;
    source.srcset = spec.portrait;
    const image = new Image();
    image.alt = '';
    image.decoding = 'async';
    shot = { ...spec, picture, image };
    photos.set(id, shot);
    image.onload = () => reveal(shot);
    image.onerror = () => {
      photos.delete(id);
      shot.picture.remove();
    };
    picture.append(source, image);
    stage.prepend(picture);
    image.src = spec.wide;
    return shot;
  }
  function show(id) {
    selected = prepare(id);
    reveal(selected);
  }

  const finePointer = matchMedia('(hover:hover) and (pointer:fine)');
  figure.addEventListener('pointermove', event => {
    if (!finePointer.matches || reducedMotion.matches || stage.hidden) return;
    const box = stage.getBoundingClientRect();
    pointerX = (event.clientX - box.left) / box.width * 2 - 1;
    pointerY = (event.clientY - box.top) / box.height * 2 - 1;
    camera();
  }, {passive:true});
  figure.addEventListener('pointerleave', () => { pointerX = pointerY = 0; queue(); });
  new ResizeObserver(() => { view?.reset(); queue(); }).observe(stage);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) queue(); }).observe(stage);
  reducedMotion.addEventListener('change', () => { view?.reset(); queue(); });
  document.addEventListener('visibilitychange', queue);
  return { show, prepare, scroll(value) {
    if (value === travel) return;
    travel = value;
    if (!stage.hidden && visible && travel > 0) camera();
    else queue();
  }};
}
