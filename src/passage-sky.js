// The moving details use a separate, transparent surface. A wing beat never
// repaints the terrain, locomotive or panoramas. All coordinates are CSS px.
const tau = Math.PI * 2;
const { sin, cos } = Math;
const wrap = (n) => n - Math.floor(n);
const seed = (i) => wrap(sin(i * 153.71 + 14) * 7128);
const clamp = (n) => Math.max(0, Math.min(n, 1));

export function createSky(stage) {
  const canvas = document.createElement('canvas');
  canvas.className = 'rail-weather';
  canvas.setAttribute('aria-hidden', 'true');
  stage.append(canvas);
  const c = canvas.getContext('2d');
  let w, h, unit, density;

  function disc(x, y, r, color) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, tau);
    c.fill();
  }

  function glow(x, y, r, color, edge) {
    const light = c.createRadialGradient(x, y, 0, x, y, r);
    light.addColorStop(0, color);
    light.addColorStop(1, edge);
    disc(x, y, r, light);
  }

  function stroke(color, width) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }

  function bird(x, y, size, beat, color) {
    c.save();
    c.translate(x, y);
    c.scale(size, size);
    c.rotate(0.09 * cos(beat));
    // The elbow leads the tips through each stroke.
    const elbow = -0.24 - 0.24 * sin(beat),
      tip = -0.12 - 0.62 * sin(beat - 0.65);
    c.fillStyle = color;
    c.beginPath();
    for (const side of [-1, 1]) {
      c.moveTo(0, 0);
      c.quadraticCurveTo(0.46 * side, elbow * 1.8, side, tip);
      c.quadraticCurveTo(0.38 * side, elbow * 1.32, 0, 0.13);
    }
    c.fill();
    c.restore();
  }

  function flock(t, p, count, white = false) {
    const phase = wrap(0.28 + t / 23 + p * 0.18);
    for (let i = 0; i < count; i++) {
      const x = w * (1.25 - 1.65 * phase + 0.34 * seed(i));
      const y = h * (0.276 + 0.08 * seed(i + 12) + 0.014 * sin(t * 0.84 + i * 0.55));
      bird(x, y, (4 + seed(i + 7) * 8) * unit, t * (4 + seed(i) * 3) + i, white ? '#fffbee' : '#233640');
    }
  }

  function kite(x, y, size, t, color) {
    c.save();
    c.translate(x, y);
    c.scale(size, size);
    c.rotate(0.27 * sin(t * 0.95) + 0.22);
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(-10, 42, -54, 93);
    stroke('#27343d85', 0.6);
    c.beginPath();
    c.moveTo(0, -15);
    c.lineTo(13, -1);
    c.quadraticCurveTo(4, 8, 0, 17);
    c.quadraticCurveTo(-4, 8, -13, -1);
    c.closePath();
    c.fillStyle = color;
    c.fill();
    c.beginPath();
    c.moveTo(0, -15);
    c.lineTo(-13, -1);
    c.quadraticCurveTo(-4, 8, 0, 17);
    c.fillStyle = '#4e172566';
    c.fill();
    c.beginPath();
    c.moveTo(-13, -1);
    c.quadraticCurveTo(0, -9, 13, -1);
    c.moveTo(0, -15);
    c.lineTo(0, 17);
    stroke('#fff2b9', 0.8);
    for (let j = 0; j < 3; j++) {
      c.beginPath();
      c.moveTo(0, 16);
      for (let i = 1; i < 24; i++)
        c.lineTo((j - 1) * i * 0.25 + i * 0.34 * sin(i * 0.27 - t * 3 + j * 0.4), 16 + i * 1.32);
      stroke(['#ffb543', '#ffecc2', color][j], 1.15);
    }
    c.restore();
  }

  function balloon(x, y, s, color) {
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    for (const i of [-1, 1]) {
      c.beginPath();
      c.moveTo(i * 5, 15);
      c.lineTo(i * 2, 23);
      stroke('#674839', 0.85);
    }
    c.fillStyle = '#513228';
    c.fillRect(-2.8, 22, 5.6, 4.4);
    for (const [k, tint] of [
      [1, color],
      [0.72, '#ffdc90'],
      [0.38, color],
    ]) {
      c.beginPath();
      c.moveTo(-4 * k, 17);
      c.bezierCurveTo(-6 * k, 11, -16 * k, 6, -16 * k, -5);
      c.bezierCurveTo(-16 * k, -25, 16 * k, -25, 16 * k, -5);
      c.bezierCurveTo(16 * k, 6, 6 * k, 11, 4 * k, 17);
      c.closePath();
      c.fillStyle = tint;
      c.fill();
      if (k === 1) c.clip();
    }
    const shade = c.createLinearGradient(-16, 0, 16, 0);
    shade.addColorStop(0, '#431735aa');
    shade.addColorStop(0.68, '#ffae2e00');
    shade.addColorStop(1, '#fff1c777');
    c.fillStyle = shade;
    c.fillRect(-17, -22, 34, 40);
    c.restore();
  }

  function glider(t, p) {
    c.save();
    c.translate(w * (0.21 + 0.094 * sin(t * 0.34) - 0.34 * p), h * (0.268 + 0.014 * cos(t * 0.62)));
    c.scale(unit, unit);
    c.rotate(0.19 * sin(t * 0.55));
    c.beginPath();
    c.moveTo(-21, 2);
    c.bezierCurveTo(-20, -20, 20, -17, 21, 1);
    c.quadraticCurveTo(0, -13, -21, 2);
    c.fillStyle = '#d84721';
    c.fill();
    c.beginPath();
    c.moveTo(-19, 0);
    c.quadraticCurveTo(-4, -20, 19, -2);
    stroke('#ffb339', 2);
    for (const x of [-18, -11, 11, 18]) {
      c.beginPath();
      c.moveTo(x, -4);
      c.lineTo(0, 15);
      stroke('#1527359c', 0.53);
    }
    disc(0, 15, 1.8, '#19263a');
    c.beginPath();
    c.moveTo(0, 17);
    c.lineTo(-1, 20);
    c.lineTo(4, 20);
    stroke('#19263a', 2.6);
    c.restore();
  }

  function particles(t, p, snow) {
    for (let i = 0; i < (snow ? 86 : 30); i++) {
      const depth = seed(i + 5);
      const f = wrap(seed(i) + t * (0.024 + 0.062 * depth));
      const x = w * wrap(seed(i + 3) - p * depth * 0.9 + 0.034 * sin(t * 1.5 + i) - 0.24 * f);
      const y = h * (0.2 + 0.62 * f);
      const a = Math.min(1, f * 10, (1 - f) * 8);
      if (snow) {
        disc(x, y, 0.55 + 1.55 * depth, 'rgba(252,253,255,' + a * (0.34 + 0.64 * depth) + ')');
      } else {
        c.save();
        c.translate(x, y);
        c.rotate(i + t * 1.65);
        c.scale(0.45 + depth, 0.6 + 0.35 * sin(t * 3 + i));
        c.fillStyle = i % 3 ? '#f29b92' : '#ffdbcc';
        c.globalAlpha *= a;
        c.beginPath();
        c.ellipse(0, 0, 3.7, 1.7, 0, 0, tau);
        c.fill();
        c.restore();
      }
    }
  }

  function scene(i, t, p, night) {
    switch (i) {
      case 0:
        flock(t, p, 7, night);
        break;
      case 1:
        particles(t, p, false);
        flock(t, p, 4, night);
        break;
      case 2:
        kite(
          w * (0.18 - 0.32 * p + 0.035 * sin(t)),
          h * (0.264 + 0.02 * sin(t * 0.68)),
          unit * 0.96,
          t,
          '#c0392e',
        );
        kite(
          w * (0.83 - 0.22 * p + 0.024 * cos(t)),
          h * (0.236 + 0.019 * sin(t + 0.8)),
          unit * 0.64,
          t + 2,
          '#18767e',
        );
        break;
      case 3:
        balloon(
          w * (0.81 - 0.26 * p + 0.02 * cos(t * 0.4)),
          h * (0.275 + 0.012 * sin(t * 0.6)),
          unit * 1.12,
          '#b53526',
        );
        balloon(
          w * (0.12 - 0.15 * p + 0.018 * sin(t * 0.32)),
          h * (0.263 + 0.008 * cos(t * 0.52)),
          unit * 0.52,
          '#236678',
        );
        break;
      case 4:
        flock(t, p, 16, night);
        break;
      case 5:
        glider(t, p);
        particles(t, p, true);
        break;
      case 6:
        bird(
          w * (0.5 + 0.35 * sin(t * 0.38) - p * 0.35),
          h * (0.307 + 0.023 * cos(t * 0.7)),
          17 * unit,
          0.83 + 0.24 * sin(t * 2),
          '#26323a',
        );
        for (let j = 0; j < 21; j++) {
          const x = w * wrap(seed(j) - p * 0.58 + 0.022 * cos(t + j));
          const y = h * (0.38 + 0.36 * seed(j + 16) + 0.024 * sin(t * 0.9 + j));
          const r = 1.2 + 0.7 * sin(j + t * 2);
          glow(x, y, r * 4, '#ffca528a', '#ffed6a00');
          disc(x, y, r * 0.73, '#fff697');
        }
        break;
      case 7:
        flock(t + 6, p, 10, true);
        break;
    }
  }

  function stars(t, p) {
    for (let i = 0; i < 65; i++) {
      const x = w * wrap(seed(i) - p * 0.035),
        y = h * (0.05 + 0.28 * seed(i + 8));
      disc(x, y, 0.68 + 0.44 * sin(i + t * 1.56), '#fffce3');
    }
    const x = w * (0.86 - 0.04 * sin(p)),
      y = h * 0.28;
    glow(x, y, 49 * unit, '#efffff80', '#edfaff00');
    disc(x, y, 11 * unit, '#fff5d7');
    const f = wrap(t / 9) * 7;
    if (f < 1) {
      const u = w * (0.92 - f * 0.69),
        v = h * (0.08 + 0.19 * f);
      const tail = c.createLinearGradient(u, v, u + 84, v - 44);
      tail.addColorStop(0, '#fff');
      tail.addColorStop(1, '#fff0');
      c.beginPath();
      c.moveTo(u, v);
      c.lineTo(u + 84, v - 44);
      stroke(tail, 1.5);
    }
  }

  function fireworks(age) {
    for (let j = 0; j < 5; j++) {
      const f = (age - 0.54 * j) / 1.65;
      if (f < 0 || f > 1) continue;
      const x = w * [0.23, 0.68, 0.5, 0.82, 0.32][j],
        y = h * (0.26 + 0.125 * seed(j));
      const r = unit * 78 * (1 - (1 - f) ** 3);
      c.globalAlpha = (1 - f) ** 1.25;
      for (let i = 0; i < 34; i++) {
        const a = (tau * i) / 34,
          d = r * (0.46 + seed(i) * 0.65);
        c.beginPath();
        c.moveTo(x + d * cos(a), y + d * sin(a) + f * f * 56);
        c.lineTo(x + 0.89 * d * cos(a), y + 0.89 * d * sin(a) + f * f * 54);
        stroke(['#ffd07b', '#ff8070', '#fdf6df', '#63eed7'][j % 4], 2.25);
      }
    }
    c.globalAlpha = 1;
  }

  // Build a feathered headlamp cone once, including lateral falloff.
  const beam = document.createElement('canvas');
  beam.width = 288;
  beam.height = 144;
  const light = beam.getContext('2d');
  for (let i = 0; i < 288; i++) {
    const r = 4 + i * 0.23;
    const g = light.createLinearGradient(0, 72 - r, 0, 72 + r);
    g.addColorStop(0, '#ffdd8a00');
    g.addColorStop(0.5, '#ffedbc');
    g.addColorStop(1, '#ffdd8a00');
    light.globalAlpha = (1 - i / 288) ** 1.65;
    light.fillStyle = g;
    light.fillRect(i, 0, 1, 144);
  }

  // Coordinates below follow the cab lamp and the window mullions of the
  // 1296px express render, so the lights share its suspension and zoom.
  function locomotive(x, y, scale, t, age, night, position) {
    const pulse = age < 1.16 ? Math.max(0, 1 - age * 2.4, 1 - Math.abs(age - 0.52) * 3) : 0;
    const r = scale * (0.35 + 0.08 * sin(t * 3) + pulse * 1.65 + (night ? 0.86 : 0));
    if (night || pulse > 0) {
      c.save();
      c.translate(x, y);
      c.rotate(0.28);
      c.globalAlpha = night ? 0.87 : 0.73 * pulse;
      c.drawImage(beam, 0, -scale * 2, scale * 8, scale * 4);
      c.restore();
    }
    glow(x, y, r, '#ffe095e6', '#ffb45300');
    disc(x, y, scale * 0.11, '#fffde7');
    c.save();
    c.translate(x, y);
    c.scale(scale / 72, scale / 72);
    c.translate(-1129, -346);
    if (night) {
      for (let i = 0; i < 13; i++) {
        const u = i / 12;
        const wx = 351 + 161 * u ** 1.16;
        if (x + ((wx - 1100) * scale) / 72 < 0 || i === 3 || i === 8) continue;
        const wy = 160 + (wx - 351) * 0.158;
        c.save();
        c.translate(wx, wy);
        c.transform(1, 0.175, 0, 1, 0, 0);
        const width = 8.5 + u * 6,
          height = 23 + 6 * u;
        c.fillStyle = i % 4 ? '#ffc367c7' : '#ffebb1a8';
        c.fillRect(0, 0, width, height);
        c.fillStyle = '#362c2666';
        c.fillRect(0, height * 0.5, width, 2);
        c.restore();
      }
      for (const wx of [1063, 1195]) {
        const wy = wx === 1063 ? 358 : 344;
        glow(wx, wy, 17, '#ff6e32b0', '#ff5e1000');
        disc(wx, wy, 3, '#ffaa65');
      }
    }
    // A brief blue contact glint at selected wire supports.
    const arc = clamp(1 - Math.abs(wrap((position * 54 - 3) / 30) - 0.12) * 37);
    if (arc > 0) {
      c.globalAlpha = arc;
      glow(994, 124, 58, '#d3faff', '#3f9ffe00');
      disc(994, 124, 6, 'white');
      for (let i = 0; i < 6; i++) {
        c.beginPath();
        c.moveTo(980, 124);
        c.lineTo(968 - seed(i) * 45, 120 + seed(i + 7) * 26);
        stroke('#b6eaff', 1.4);
      }
    }
    c.restore();
  }

  return function paint({ width, height, position, lampX, lampY, scale }, t, age, complete) {
    if (w !== width || h !== height) {
      w = width;
      h = height;
      unit = Math.min(1.45, w / 390, h / 604);
      density = Math.min(devicePixelRatio, 1.65, Math.sqrt(580000 / (w * h)));
      canvas.width = Math.round(w * density);
      canvas.height = Math.round(h * density);
      c.setTransform(density, 0, 0, density, 0, 0);
    }
    c.clearRect(0, 0, w, h);
    const night = document.documentElement.dataset.appearance === 'dark';
    if (night) stars(t, position);
    const base = Math.floor(position),
      mix = clamp((position - base - 0.31) / 0.38);
    for (let i = base; i <= base + 1; i++) {
      c.globalAlpha = i === base ? 1 - mix : mix;
      if (c.globalAlpha > 0.01) scene(i, t, position - i, night);
    }
    c.globalAlpha = 1;
    locomotive(lampX, lampY, scale, t, age, night, position);
    if (complete && age < 4) fireworks(age);
    else if (age < 2.6) {
      c.globalAlpha = clamp(1 - age / 2.6);
      for (let i = 0; i < 9; i++) {
        bird(
          w * (0.34 + 0.4 * seed(i) + age * (seed(i + 7) - 0.54) * 0.74),
          h * (0.44 - 0.19 * Math.sqrt(age) - 0.054 * seed(i + 22)),
          unit * (6 + age * 6),
          i + age * 12,
          night ? '#fff6dc' : '#18363e',
        );
      }
      c.globalAlpha = 1;
    }
  };
}
