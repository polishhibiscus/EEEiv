// The train is a transparent render of our WAP-7 and six coaches on straight
// track (passage-train.js). Match that camera here so rails, wire and bridge
// stay in perspective as the tracking shot moves. Units are metres.
import express from './assets/cinema/express.webp';

export function mountMobileRail(canvas, requestDraw, imageUrl, saveData) {
  const ctx = canvas.getContext('2d');
  const train = new Image();
  train.decoding = 'async';
  train.src = express;
  train.decode().then(requestDraw, requestDraw);
  const trees = new Map();
  let width, height, ratio;

  // Trackside vegetation passes closer to the lens than the bridge. Keep
  // the central sightline clear at each stop and load only local species.
  function foreground(position) {
    const travel = position * 2;
    const i = Math.round(travel - .32);
    const kind = i < 2 || i > 12 ? 0 : i >= 9 ? 2 : 1;
    if (!trees.has(kind)) {
      const image = new Image();
      image.decoding = 'async';
      image.src = imageUrl('tree-' + kind);
      image.decode().then(requestDraw, requestDraw);
      trees.set(kind, image);
    }
    const image = trees.get(kind);
    if (!image.naturalWidth) return;
    const h = Math.min(height * .42, width * .86);
    const w = Math.min(width * .66, h * image.naturalWidth / image.naturalHeight);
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

  function face(fill, a, b, c, d) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(...a);
    ctx.lineTo(...b);
    ctx.lineTo(...c);
    ctx.lineTo(...d);
    ctx.fill();
  }

  function line(color, weight, from, to) {
    ctx.strokeStyle = color;
    ctx.lineWidth = weight;
    ctx.beginPath();
    ctx.moveTo(...from);
    ctx.lineTo(...to);
    ctx.stroke();
  }

  function strip(color, y1, z1, y2, z2, start = -450, end = 23) {
    face(color, point(start,y1,z1), point(end,y1,z1), point(end,y2,z2), point(start,y2,z2));
  }

  function viaduct(distance) {
    // All repeating parts use world coordinates. The same scroll position
    // produces exactly the same frame, including when travelling backwards.
    strip('#293038', -1.6, -1.9, -1.6, 1.9);
    for (let x = -168 - distance % 14; x < 24; x += 14) {
      strip('#4b5051', -1.6, 1.3, -180, 1.3, x-1, x+1);
      face('#89887d', point(x+1,-1.6,1.3),point(x+1,-1.6,-1.3),point(x+1,-180,-1.3),point(x+1,-180,1.3));
      strip('#666a66', -1.6, 1.75, -2.2, 1.75, x-1.45, x+1.45);
      strip('#323939', -2.18, 1.75, -2.38, 1.3, x-1.45, x+1.45);
    }

    strip('#35474e', -.48, 1.82, -1.7, 1.82);
    strip('#1e2d34', -.48, 1.82, -.78, 1.82);
    strip('#17272e', -1.5, 1.9, -1.69, 1.9);
    strip('#92a39e', -1.45, 1.82, -1.5, 1.94);
    for (let x = -72 - distance % 2; x < 23; x += 2) {
      strip('#1e3036', -.55, 1.88, -1.54, 1.88, x-.18, x+.07);
      strip('#748485', -.55, 1.98, -1.54, 1.98, x, x+.09);
    }
    strip('#465456', -.3, 2.02, -.59, 2.02);
    strip('#aba998', -.27, 2.03, -.36, 2.03);
    strip('#504f48', -.28, -2.03, -.28, 2.03);
    strip('#999480', -.28, 1.38, -.28, 2.04);

    // Sleepers under the train are in shade. Only the approach needs detail.
    for (let x = -7 - distance % .72; x < 23; x += .72) {
      strip('#292825', -.13, 1.27, -.28, 1.27, x, x+.24);
      face('#998f7f', point(x,-.13,-1.27),point(x+.24,-.13,-1.27),point(x+.24,-.13,1.27),point(x,-.13,1.27));
    }
    for (const side of [-.84, .84]) {
      strip('#382c23', 0, side+.06, -.18, side+.06);
      strip('#e3dacf', 0, side-.06, 0, side+.06);
    }
    strip('#101a1bbd', .01, -1.4, .01, 1.35, -160, -.5);
  }

  function catenary(distance) {
    for (let x = -120 - distance % 30; x < 22; x += 30) {
      strip('#344248', 7.2, -2.1, -.33, -2.1, x-.14, x+.12);
      strip('#a09f8f', 7.2, -2.1, -.33, -2.1, x+.1, x+.17);
      const thickness = 1.25 / (24 - .8*x);
      line('#3c4646', thickness, point(x,5.6,-2.1), point(x,6.35,.25));
      line('#3c4646', thickness, point(x,6.35,.25), point(x,6.96,-2.1));
      line('#3c4646', thickness, point(x,5.38,-2.1), point(x,5.22,0));
      // Clip the last wire span before it passes behind the camera.
      const mid = Math.min(x + 15, 25);
      const sag = 6.26 - (mid - x) * .03;
      line('#334142cf', .032, point(x,6.26,0), point(mid,sag,0));
      if (mid < 25) {
        const end = Math.min(x + 30, 25);
        line('#334142cf', .032, point(mid,sag,0), point(end,sag + (end - mid) * .03,0));
        line('#334142bf', .025, point(mid,sag,0), point(mid,5.22,0));
      }
    }
    line('#253233d9', .043, point(-450,5.22,0), point(23,5.22,0));
  }

  return {
    resize,
    draw(position) {
      const distance = position * 54;
      const phase = position * Math.PI;
      const zoom = 1 + .09 * Math.sin(phase * .86);
      const wide = width > height;
      const scale = Math.min(width / 15, height / (wide ? 18 : 30)) * zoom;
      const sweep = .105 * Math.sin(phase * .92) - .055 * Math.cos(phase * .45);
      const x = wide ? Math.min(14 * scale, width * (.39 + sweep * .48)) : width * (.63 + sweep);
      const y = height * (.63 + .015 * Math.sin(phase)) - scale * 6;
      ctx.setTransform(1,0,0,1,0,0);
      ctx.clearRect(0,0,canvas.width,canvas.height);
      ctx.setTransform(scale * ratio,0,0,scale * ratio,x * ratio,y * ratio);
      catenary(distance);
      viaduct(distance);
      if (train.naturalWidth) {
        ctx.drawImage(train,-16,-1 + .012 * Math.sin(distance * 1.5),18,9);
        const light = ctx.createRadialGradient(-.32,3.8,0,-.32,3.8,.58);
        light.addColorStop(0,'#fff');
        light.addColorStop(.18,'#fff3c5');
        light.addColorStop(.45,'#ffc66966');
        light.addColorStop(1,'#ffa34800');
        ctx.fillStyle = light;
        ctx.fillRect(-.91,3.21,1.18,1.18);
      }
      if (!saveData) {
        ctx.setTransform(ratio,0,0,ratio,0,0);
        foreground(position);
      }
      return train.complete;
    },
  };
}
