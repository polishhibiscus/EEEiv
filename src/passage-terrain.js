// Each tile covers ten metres of track. Paint the detail once, then project
// the textures along the track from the same camera as the rolling stock.
const span = 10;
const crossings = [[-30, 10], [310, 330], [360, 390]];
const size = 480;

function tile() {
  const surface = document.createElement('canvas');
  surface.width = size;
  surface.height = 288;
  return surface.getContext('2d');
}

function seededRandom() {
  let seed = 345;
  return () => {
    seed = Math.imul(seed, 16807) >>> 0;
    return seed / 4294967296;
  };
}

function stoneArch() {
  const g = tile();
  const random = seededRandom();
  const stone = () => {
    const tone = 65 + random() * 65;
    return `rgb(${tone + 16},${tone + 8},${tone - 9})`;
  };
  g.fillStyle = '#494534';
  g.fillRect(0,0,size,288);
  for (let y = 0; y < 288; y += 13) {
    for (let x = -random()*40; x < size;) {
      const w = 22 + random()*38;
      g.fillStyle = stone();
      g.fillRect(x,y,w-1,12);
      g.fillStyle = '#ffedbb44';
      g.fillRect(x,y,w-1,1.5);
      x += w;
    }
  }
  // Radial masonry around the arch and a shaded inner barrel.
  g.save();
  g.translate(240,235);
  g.scale(1,.88);
  for (let i = 0; i < 32; i++) {
    g.beginPath();
    g.arc(0,0,212,Math.PI,Math.PI + .095);
    g.arc(0,0,188,Math.PI + .095,Math.PI,true);
    g.fillStyle = stone();
    g.fill();
    g.rotate(Math.PI / 32);
  }
  g.restore();
  g.beginPath();
  g.ellipse(240,235,188,165,0,Math.PI,2*Math.PI);
  g.lineTo(428,288);
  g.lineTo(52,288);
  g.fillStyle = '#27251c';
  g.fill();
  g.globalCompositeOperation = 'destination-out';
  g.beginPath();
  g.ellipse(260,248,164,153,0,Math.PI,2*Math.PI);
  g.lineTo(424,288);
  g.lineTo(96,288);
  g.fill();
  g.globalCompositeOperation = 'source-atop';
  const shade = g.createLinearGradient(0,0,0,288);
  shade.addColorStop(0,'#191807ad');
  shade.addColorStop(.12,'#ffd79c12');
  shade.addColorStop(.62,'#1b2c2226');
  shade.addColorStop(1,'#0b211ddd');
  g.fillStyle = shade;
  g.fillRect(0,0,size,288);
  g.fillStyle = '#b2a58a';
  g.fillRect(0,0,size,6);
  // Patches of moss follow the damp joints near the abutments.
  for (let i = 0; i < 1800; i++) {
    const x = random()*size;
    const y = random() ** 3 * (20 + 95 * Math.cos(x * .019) ** 6);
    g.fillStyle = random() > .5 ? '#364321b0' : '#83923e91';
    g.fillRect(x,y,random()*6,random()*6);
  }
  // Vines growing down from the coping break up the stone edge.
  for (let i = 0; i < 32; i++) {
    let x = random() * size;
    const length = 12 + random() ** 3 * 95;
    for (let y = 0; y < length; y += 2) {
      x += random()*5-2.5;
      g.fillStyle = y < 22 ? '#798334' : '#384725';
      g.fillRect(x,y,4+random()*6,4);
      g.fillStyle = '#a3a345';
      g.fillRect(x+random()*4,y,3,2);
    }
  }
  return g.canvas;
}

function waterSurface(ctx, arch) {
  const g = tile();
  const random = seededRandom();
  const reflection = tile();
  // Sample the inverted stonework in rippled rows. The result moves with
  // each pier, while the horizontal highlights lie flat on the water.
  for (let y = 0; y < 288; y++) {
    const shift = 14 * (random() - .5) + 7 * Math.sin(y * .25);
    reflection.drawImage(arch,0,287-y,size,1,shift,y,size,1);
  }
  g.fillStyle = '#467970';
  g.fillRect(0,0,size,288);
  for (let i = 0; i < 2400; i++) {
    g.fillStyle = ['#bededa26','#21453955','#d4efd929','#25554d77'][i % 4];
    g.fillRect(random()*size,random()*288,2+random()*80,random()*3);
  }
  const water = ctx.createPattern(g.canvas,'repeat');
  water.setTransform(new DOMMatrix().scale(.023));
  return { water, reflection: reflection.canvas };
}

// Paint each SVG once. Replaying its paths for every clump along the track
// would make the cost of each animation frame depend on the leaf detail.
export function plantSprite(url, requestDraw, { fadeBase = false, height } = {}) {
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 0;
  const image = new Image();
  image.src = url;
  image.decode().then(() => {
    sprite.height = height ?? image.naturalHeight;
    sprite.width = Math.round(sprite.height * image.naturalWidth / image.naturalHeight);
    const g = sprite.getContext('2d');
    g.drawImage(image, 0, 0, sprite.width, sprite.height);
    if (fadeBase) {
      const fade = g.createLinearGradient(0, sprite.height * .58, 0, sprite.height);
      fade.addColorStop(0, '#000');
      fade.addColorStop(1, 'transparent');
      g.globalCompositeOperation = 'destination-in';
      g.fillStyle = fade;
      g.fillRect(0, 0, sprite.width, sprite.height);
    }
    requestDraw();
  }, requestDraw);
  return sprite;
}

export function createTerrain(ctx, point, imageUrl, requestDraw, saveData) {
  const arch = stoneArch();
  const { water, reflection } = waterSurface(ctx, arch);
  let shrubs, grass;
  let gravel = '#776e60';
  if (!saveData) {
    shrubs = plantSprite(imageUrl('shrub'), requestDraw);
    grass = plantSprite(imageUrl('reeds'), requestDraw, { fadeBase: true });
    const image = new Image();
    image.src = imageUrl('ballast');
    image.decode().then(() => {
      gravel = ctx.createPattern(image, 'repeat');
      gravel.setTransform(new DOMMatrix().scale(.014));
      requestDraw();
    }).catch(() => {});
  }

  function project(texture, x, depth, level) {
    // A slice is narrow enough to approximate its perspective with a shear.
    const [left, top] = point(x,level,2);
    const [right, bottom] = point(x+span,level,2);
    const steps = Math.max(2, Math.min(24, Math.ceil((right-left)*2)));
    const tileWidth = size / steps;
    let a = left, b = top;
    for (let i = 1; i <= steps; i++) {
      const [c,d] = i === steps ? [right,bottom] : point(x+span*i/steps,level,2);
      ctx.save();
      ctx.transform((c-a)/tileWidth,(d-b)/tileWidth,0,depth*(b+d)/(12-2*level)/288,a,b);
      ctx.drawImage(texture, (i-1)*tileWidth,0,tileWidth,288,0,0,tileWidth+1,288);
      ctx.restore();
      a = c;
      b = d;
    }
  }

  // These shrubs sit in front of the sloping ballast shoulder. Their
  // separation is fixed in world space so they never slide along the bank.
  function verge(start, x, dry) {
    for (let i = 0; i < 10; i++) {
      const seed = start+i;
      const near = i%2;
      const plant = near || dry ? grass : shrubs;
      if (!plant?.width) continue;
      const at = x+i;
      const z = 3 + near*1.6;
      const scale = 24 / (24 - .8*at - .6*z);
      const h = (2.1 + .7*Math.sin(seed*4) + near*1.6)*scale;
      const w = h * (plant === grass ? .82 : 1.8);
      const [u,v] = point(at, -.55 - near*.55 + .5*Math.sin(seed*1.3), z);
      ctx.drawImage(plant,u-w/2,v,w,h);
    }
  }

  return function ground(distance, strip, left, right) {
    strip('#29372c',-.29,2,-180,2,-450,-105);
    const first = Math.floor((distance-110)/span)*span;
    const banks = [];
    // Clip the approach before it crosses the camera plane. Allow extra
    // space for plants nearer to the lens than their roots on the bank.
    for (let start = first; start < distance+15; start += span) {
      const x = start - distance;
      if (point(x+span,0,2)[0] < left - 2 || point(x,0,4)[0] > right + 5) continue;
      const bridge = crossings.some(([a,b]) => start >= a && start < b);
      if (!bridge) {
        const dry = start >= 80 && start < 195;
        strip(gravel,-.29,2,-180,2,x,x+span);
        strip(dry ? '#a5722d61' : '#41382666',-.29,2,-180,2,x,x+span);
        strip(dry ? '#633e1e8c' : '#293619a6',-1.1,3.8,-180,3.8,x,x+span);
        banks.push({start,x,dry});
        continue;
      }
      strip(water,-1.6,2,-180,2,x,x+span);
      strip('#10271e4d',-1.6,2,-5.35,2,x,x+span);
      ctx.globalAlpha = .57;
      project(reflection,x,5,-5.3);
      ctx.globalAlpha = 1;
      project(arch,x,5,-.3);
    }
    for (const {start,x,dry} of banks) verge(start,x,dry);
    strip(gravel,-.29,-2,-.29,2.02);
    strip('#3b332859',-.29,-2,-.29,2.02);
  };
}
