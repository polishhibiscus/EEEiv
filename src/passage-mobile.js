// The train is a transparent render of our WAP-7 and six coaches on straight
// track (passage-train.js). Match that camera here so rails, wire and bridge
// stay in perspective as the tracking shot moves. Units are metres.
import { mountRide } from './passage-ride.js';
import { createTerrain, plantSprite } from './passage-terrain.js';
import express from './assets/cinema/express.webp';

export function mountMobileRail(canvas, requestDraw, imageUrl, saveData, options) {
  const ctx = canvas.getContext('2d');
  const train = new Image();
  train.decoding = 'async';
  train.src = express;
  const ride = mountRide(canvas.parentNode, options, train);
  train.decode().then(requestDraw, requestDraw);
  const trees = new Map();
  let width, height, ratio;

  // Pre-build the static locomotive headlight gradient once in train-local coordinates.
  const headlight = ctx.createRadialGradient(-.32, 3.8, 0, -.32, 3.8, .58);
  headlight.addColorStop(0, '#fff');
  headlight.addColorStop(.18, '#fff3c5');
  headlight.addColorStop(.45, '#ffc66966');
  headlight.addColorStop(1, '#ffa34800');

  // Trackside vegetation passes closer to the lens than the bridge. Keep
  // the central sightline clear at each stop and load only local species.
  function foreground(position) {
    const travel = position * 2;
    const i = Math.round(travel - .32);
    const kind = i < 2 || i > 12 ? 'palm' : i >= 9 ? 'cedar' : 'acacia';
    const h = Math.min(height * .42, width * .86);
    if (!trees.has(kind)) {
      // Size the texture for the screen, bounded even on high-density tablets.
      const pixels = Math.min(768, Math.ceil(h * ratio));
      trees.set(kind, plantSprite(imageUrl(kind), requestDraw, { height: pixels }));
    }
    const image = trees.get(kind);
    if (!image.width) return;
    const w = Math.min(width * .66, h * image.width / image.height);
    const x = width * (1.05 + (i - travel) * 1.7);
    const y = height * (i % 2 ? .69 : .62);
    ctx.drawImage(image, x - w / 2, y, w, h);
  }

  function resize(w, h) {
    if (!w || !h || (w === width && h === height)) return;
    width = w;
    height = h;
    ratio = Math.min(devicePixelRatio, 2, Math.sqrt(760000 / (w * h)));
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
  }

  // A level camera 24 m from the cab, six metres above the rails. A point
  // in front of the engine has positive x. Positive z faces the viewer.
  function point(x, y, z) {
    const scale = 24 / (24 - .8 * x - .6 * z);
    return [(.6 * x - .8 * z) * scale, (6 - y) * scale];
  }

  function addQuad(x1, y1, z1, x2, y2, z2, x3, y3, z3, x4, y4, z4) {
    const s1 = 24 / (24 - .8 * x1 - .6 * z1);
    const s2 = 24 / (24 - .8 * x2 - .6 * z2);
    const s3 = 24 / (24 - .8 * x3 - .6 * z3);
    const s4 = 24 / (24 - .8 * x4 - .6 * z4);
    ctx.moveTo((.6 * x1 - .8 * z1) * s1, (6 - y1) * s1);
    ctx.lineTo((.6 * x2 - .8 * z2) * s2, (6 - y2) * s2);
    ctx.lineTo((.6 * x3 - .8 * z3) * s3, (6 - y3) * s3);
    ctx.lineTo((.6 * x4 - .8 * z4) * s4, (6 - y4) * s4);
    ctx.closePath();
  }

  function addSegment(x1, y1, z1, x2, y2, z2) {
    const s1 = 24 / (24 - .8 * x1 - .6 * z1);
    const s2 = 24 / (24 - .8 * x2 - .6 * z2);
    ctx.moveTo((.6 * x1 - .8 * z1) * s1, (6 - y1) * s1);
    ctx.lineTo((.6 * x2 - .8 * z2) * s2, (6 - y2) * s2);
  }

  function strip(color, y1, z1, y2, z2, start = -450, end = 23) {
    ctx.fillStyle = color;
    ctx.beginPath();
    addQuad(start, y1, z1, end, y1, z1, end, y2, z2, start, y2, z2);
    ctx.fill();
  }

  const ground = createTerrain(ctx, point, imageUrl, requestDraw, saveData);

  function railway(distance, left, right) {
    ground(distance, strip, left, right);
    // Sleepers under the train are in shade. Only the approach needs detail.
    // Batch all sleeper sides into one fill and all sleeper tops into one fill.
    const startX = -7 - distance % .72;
    ctx.fillStyle = '#292825';
    ctx.beginPath();
    for (let x = startX; x < 23; x += .72) {
      addQuad(x, -.13, 1.27, x + .24, -.13, 1.27, x + .24, -.28, 1.27, x, -.28, 1.27);
    }
    ctx.fill();
    ctx.fillStyle = '#998f7f';
    ctx.beginPath();
    for (let x = startX; x < 23; x += .72) {
      addQuad(x, -.13, -1.27, x + .24, -.13, -1.27, x + .24, -.13, 1.27, x, -.13, 1.27);
    }
    ctx.fill();
    for (const side of [-.84, .84]) {
      strip('#382c23', 0, side+.06, -.18, side+.06);
      strip('#e3dacf', 0, side-.06, 0, side+.06);
    }
    strip('#101a1bbd', .01, -1.4, .01, 1.35, -160, -.5);
  }

  function catenary(distance) {
    const startX = -120 - distance % 30;
    // Batch mast shadows and highlights across all spans.
    ctx.fillStyle = '#344248';
    ctx.beginPath();
    for (let x = startX; x < 22; x += 30) {
      addQuad(x - .14, 7.2, -2.1, x + .12, 7.2, -2.1, x + .12, -.33, -2.1, x - .14, -.33, -2.1);
    }
    ctx.fill();
    ctx.fillStyle = '#a09f8f';
    ctx.beginPath();
    for (let x = startX; x < 22; x += 30) {
      addQuad(x + .1, 7.2, -2.1, x + .17, 7.2, -2.1, x + .17, -.33, -2.1, x + .1, -.33, -2.1);
    }
    ctx.fill();
    // Brackets vary in lineWidth by depth, so stroke each mast's 3 arms together.
    ctx.strokeStyle = '#3c4646';
    for (let x = startX; x < 22; x += 30) {
      ctx.lineWidth = 1.25 / (24 - .8 * x);
      ctx.beginPath();
      addSegment(x, 5.6, -2.1, x, 6.35, .25);
      addSegment(x, 6.35, .25, x, 6.96, -2.1);
      addSegment(x, 5.38, -2.1, x, 5.22, 0);
      ctx.stroke();
    }
    // Batch catenary messenger wires and droppers into two strokes.
    ctx.strokeStyle = '#334142cf';
    ctx.lineWidth = .032;
    ctx.beginPath();
    for (let x = startX; x < 22; x += 30) {
      const mid = Math.min(x + 15, 25);
      const sag = 6.26 - (mid - x) * .03;
      addSegment(x, 6.26, 0, mid, sag, 0);
      if (mid < 25) {
        const end = Math.min(x + 30, 25);
        addSegment(mid, sag, 0, end, sag + (end - mid) * .03, 0);
      }
    }
    ctx.stroke();
    ctx.strokeStyle = '#334142bf';
    ctx.lineWidth = .025;
    ctx.beginPath();
    for (let x = startX; x < 22; x += 30) {
      const mid = Math.min(x + 15, 25);
      if (mid < 25) {
        const sag = 6.26 - (mid - x) * .03;
        addSegment(mid, sag, 0, mid, 5.22, 0);
      }
    }
    ctx.stroke();
    ctx.strokeStyle = '#253233d9';
    ctx.lineWidth = .043;
    ctx.beginPath();
    addSegment(-450, 5.22, 0, 23, 5.22, 0);
    ctx.stroke();
  }

  return {
    resize,
    active: ride.active,
    draw(position) {
      const distance = position * 54;
      const phase = position * Math.PI;
      // Pull back into the desert and snowfields to reveal the coaches.
      const zoom = 1 + .075 * Math.sin(phase * .86)
        - .16 * Math.exp(-((position-3)**2)*4) - .13 * Math.exp(-((position-5)**2)*5);
      const wide = width > height;
      const scale = Math.min(width / 15, height / (wide ? 18 : 30)) * zoom;
      const sweep = .105 * Math.sin(phase * .92) - .055 * Math.cos(phase * .45);
      const x = wide ? Math.min(14 * scale, width * (.39 + sweep * .48)) : width * (.63 + sweep);
      const y = height * (.595 + .015 * Math.sin(phase)) - scale * 6;
      ctx.setTransform(1,0,0,1,0,0);
      ctx.clearRect(0,0,canvas.width,canvas.height);
      ctx.setTransform(scale * ratio,0,0,scale * ratio,x * ratio,y * ratio);
      catenary(distance);
      railway(distance, -x/scale, (width-x)/scale);
      const bounce = .018*Math.sin(distance*1.5) + .009*Math.sin(distance*3.2);
      if (train.naturalWidth) {
        ctx.drawImage(train,-16,-1 + bounce,18,9);
        ctx.fillStyle = headlight;
        ctx.fillRect(-.91,3.21,1.18,1.18);
      }
      if (!saveData) {
        ctx.setTransform(ratio,0,0,ratio,0,0);
        foreground(position);
      }
      const lx = -.32, ly = 3.8 + bounce;
      ride.draw({width,height,position,scale,lampX:x+lx*scale,lampY:y+ly*scale});
      return train.complete;
    },
  };
}
