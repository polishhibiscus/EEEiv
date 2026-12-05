const eta = 1 / 1.52;
const fresnelAtNormal = ((1 - 1.52) / (1 + 1.52)) ** 2;
const skyLength = Math.hypot(.45, .65, .60);
const halfVector = [-.45 / skyLength, -.65 / skyLength, .60 / skyLength + 1];
const halfLength = Math.hypot(...halfVector);
const [lightX, lightY, lightZ] = halfVector.map(value => value / halfLength);

function roundedBoxDistance(x, y, horizontal, vertical, radius) {
  const qx = Math.abs(x) - (horizontal - radius);
  const qy = Math.abs(y) - (vertical - radius);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - radius;
}

export function renderLiquidGlassMaps(width, height, card, refraction) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const horizontal = width / 2;
  const vertical = height / 2;
  const radius = Math.min(card ? 30 : Infinity, horizontal, vertical);
  const bevel = Math.min(card ? 22 : 12, horizontal, vertical);
  const thickness = card ? 18 : 10;
  const rim = ctx.createImageData(width, height);
  const rays = refraction ? new Float32Array(width * height * 2) : null;
  let maxOffset = 0;

  for (let row = 0; row < height; row++) {
    const y = row + .5 - vertical;
    for (let column = 0; column < width; column++) {
      const x = column + .5 - horizontal;
      const distance = roundedBoxDistance(x, y, horizontal, vertical, radius);
      if (distance >= 0 || distance <= -bevel) continue;

      const u = Math.max(-distance / bevel, .008);
      const remaining = 1 - u;
      const section = 1 - remaining ** 4;
      const bevelHeight = thickness * section ** .25;
      const slope = (thickness / bevel) * remaining ** 3 * section ** -.75;
      // Central differences point inward, from the edge into the flat core.
      const dx = roundedBoxDistance(x - .5, y, horizontal, vertical, radius)
        - roundedBoxDistance(x + .5, y, horizontal, vertical, radius);
      const dy = roundedBoxDistance(x, y - .5, horizontal, vertical, radius)
        - roundedBoxDistance(x, y + .5, horizontal, vertical, radius);
      const length = Math.hypot(dx, dy) || 1;
      const normalZ = 1 / Math.hypot(slope, 1);
      const normalX = -slope * dx / length * normalZ;
      const normalY = -slope * dy / length * normalZ;
      const pixel = row * width + column;

      if (rays) {
        const k = 1 - eta ** 2 * (1 - normalZ ** 2);
        const bend = eta * normalZ - Math.sqrt(Math.max(k, 0));
        const projection = bend / (-eta + bend * normalZ) * (8 + bevelHeight);
        const rayX = normalX * projection;
        const rayY = normalY * projection;
        rays[pixel * 2] = rayX;
        rays[pixel * 2 + 1] = rayY;
        maxOffset = Math.max(maxOffset, Math.abs(rayX), Math.abs(rayY));
      }

      const fresnel = fresnelAtNormal + (1 - fresnelAtNormal) * (1 - normalZ) ** 5;
      const grazing = Math.max(normalX * lightX + normalY * lightY + normalZ * lightZ, 0);
      const white = Math.min(.7, .55 * (fresnel - fresnelAtNormal) + .85 * grazing ** 48);
      const dark = .23 * Math.exp(-(((u - .14) / .048) ** 2));
      const alpha = white + dark * (1 - white);
      const shade = alpha ? 255 * white / alpha : 0;
      const offset = pixel * 4;
      rim.data[offset] = rim.data[offset + 1] = rim.data[offset + 2] = shade;
      rim.data[offset + 3] = 255 * alpha * Math.min(1, remaining / .16);
    }
  }

  ctx.putImageData(rim, 0, 0);
  const bevelImage = canvas.toDataURL('image/png');
  if (!rays || !maxOffset) return { bevelImage };

  const displacement = ctx.createImageData(width, height);
  for (let pixel = 0; pixel < width * height; pixel++) {
    const offset = pixel * 4;
    displacement.data[offset] = 128 + 127 * rays[pixel * 2] / maxOffset;
    displacement.data[offset + 1] = 128 + 127 * rays[pixel * 2 + 1] / maxOffset;
    displacement.data[offset + 2] = 128;
    displacement.data[offset + 3] = 255;
  }
  ctx.putImageData(displacement, 0, 0);
  return { bevelImage, displacementImage: canvas.toDataURL('image/png'), maxOffset };
}
