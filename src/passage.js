import { drawTrain } from './passage-train.js';
import overviewURL from './assets/rail-panorama/overview.webp';
import cabURL from './assets/rail-panorama/cab.webp';
import engineURL from './assets/rail-panorama/engine.webp';
import coachURL from './assets/rail-panorama/coach.webp';

const tiles = Object.values(import.meta.glob('./assets/rail-panorama/land-*.webp', {
  eager: true, query: '?url', import: 'default',
}));
const tileWidth = 1024, artworkHeight = 720, worldWidth = tiles.length * tileWidth;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function mountPassage(stage) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', {alpha: false});
  if (!ctx) throw new Error('Canvas unavailable');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const images = new Map();
  const figure = stage.closest('figure');
  let progress = 0, pointer = 0, frame = 0, visible = true;
  let width = 0, height = 0;

  function queue() {
    if (visible && !stage.hidden && !document.hidden && !frame) frame = requestAnimationFrame(draw);
  }
  function image(url) {
    if (!images.has(url)) {
      const item = new Image();
      item.decoding = 'async';
      item.onload = queue;
      item.src = url;
      images.set(url, item);
    }
    const item = images.get(url);
    return item.complete && item.naturalWidth ? item : null;
  }
  function draw() {
    frame = 0;
    if (!width || !height || stage.hidden || !visible || document.hidden) return;
    const ratio = Math.min(1.5, devicePixelRatio, 2100 / width);
    const w = Math.round(width * ratio), h = Math.round(height * ratio);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const scale = h / artworkHeight, viewWidth = w / scale;
    const tilt = motion.matches ? 0 : pointer;
    const centre = 800 + progress * (worldWidth - 1600);
    const span = Math.min(viewWidth, worldWidth);
    const start = clamp(centre - span / 2 + tilt * 8, 0, worldWidth - span);
    ctx.setTransform(scale,0,0,scale,0,0);
    const overview = image(overviewURL);
    const materials = {cab:image(cabURL),engine:image(engineURL),coach:image(coachURL)};
    // A very small copy of the complete landscape covers fast scrollbar jumps
    // while the newly visible high-resolution tiles decode.
    if (overview) {
      ctx.drawImage(overview, start/worldWidth*overview.width,0,span/worldWidth*overview.width,overview.height,0,0,viewWidth,artworkHeight);
    } else {
      ctx.fillStyle = '#b6c9c6'; ctx.fillRect(0,0,viewWidth,artworkHeight);
    }
    const first = Math.floor(start / tileWidth);
    const last = Math.min(tiles.length-1,Math.floor((start+span) / tileWidth));
    const bend = motion.matches ? 0 : 3.7*Math.sin(progress*Math.PI*4.2) + tilt*1.2;
    for (let i=first; i<=last; i++) {
      const panel = image(tiles[i]);
      if (!panel) continue;
      // A single shallow lens curve in viewport coordinates spans every tile seam.
      const step = tileWidth/12;
      for (let j=0; j<12; j++) {
        const left = (i*tileWidth+j*step-start)*viewWidth/span;
        const fraction = (left + step/2)/viewWidth;
        const shift = bend*Math.sin(fraction*Math.PI);
        ctx.drawImage(panel,j*step,0,step,panel.height,left,-4+shift,step*viewWidth/span+.35,artworkHeight+8);
      }
    }
    if (materials.engine && materials.coach && materials.cab) {
      drawTrain(ctx,viewWidth,progress,materials);
      canvas.classList.add('is-current');
    }
    if (!navigator.connection?.saveData && last+1<tiles.length && start+span>tileWidth*(last+.72)) image(tiles[last+1]);
  }

  stage.append(canvas);
  new ResizeObserver(([entry]) => {
    width = entry.contentRect.width;
    height = entry.contentRect.height;
    queue();
  }).observe(stage);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) queue();
  }).observe(stage);
  figure.addEventListener('pointermove', event => {
    if (stage.hidden || motion.matches || !width) return;
    const next = clamp((event.clientX-stage.getBoundingClientRect().left)/width*2-1,-1,1);
    if (Math.abs(next-pointer)>.015) { pointer=next; queue(); }
  }, {passive:true});
  figure.addEventListener('pointerleave', () => { pointer=0; queue(); });
  motion.addEventListener('change',queue);
  document.addEventListener('visibilitychange',queue);
  return { scroll(value) { progress=value; queue(); } };
}
