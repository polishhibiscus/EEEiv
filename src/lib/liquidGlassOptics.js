const eta = 1 / 1.52;
const etaSq = eta * eta;
const fresnelAtNormal = ((1 - 1.52) / (1 + 1.52)) ** 2;
const skyLength = Math.hypot(.45, .65, .60);
const halfVector = [-.45 / skyLength, -.65 / skyLength, .60 / skyLength + 1];
const halfLength = Math.hypot(...halfVector);
const [lightX, lightY, lightZ] = halfVector.map(value => value / halfLength);
const isLittleEndian = new Uint8Array(new Uint32Array([0x01020304]).buffer)[0] === 0x04;
const neutralDisplacement32 = isLittleEndian ? 0xff808080 : 0x808080ff;

let scratchCanvas, scratchCtx;

function roundedBoxDistance(x, y, innerX, innerY, radius) {
  const qx = Math.abs(x) - innerX;
  const qy = Math.abs(y) - innerY;
  const cx = qx > 0 ? qx : 0;
  const cy = qy > 0 ? qy : 0;
  const maxQ = qx > qy ? qx : qy;
  return Math.sqrt(cx * cx + cy * cy) + (maxQ < 0 ? maxQ : 0) - radius;
}

export function renderLiquidGlassMaps(width, height, card, refraction, radius = Math.min(card ? 30 : Infinity, width / 2, height / 2)) {
  if (!scratchCanvas) {
    scratchCanvas = document.createElement('canvas');
    scratchCtx = scratchCanvas.getContext('2d');
  }
  const ctx = scratchCtx;
  if (!ctx) return null;
  if (scratchCanvas.width !== width) scratchCanvas.width = width;
  if (scratchCanvas.height !== height) scratchCanvas.height = height;

  const horizontal = width / 2;
  const vertical = height / 2;
  const innerX = horizontal - radius;
  const innerY = vertical - radius;
  const bevel = Math.min(card ? 22 : 12, horizontal, vertical);
  const thickness = card ? 18 : 10;
  const invBevel = 1 / bevel;
  const slopeScale = thickness * invBevel;
  const rim = ctx.createImageData(width, height);
  const rimData = rim.data;
  const totalPixels = width * height;
  const rays = refraction ? new Float32Array(totalPixels * 2) : null;
  const activePixels = refraction ? new Int32Array(totalPixels) : null;
  let activeCount = 0;
  let maxOffset = 0;

  // Interior pixels strictly deeper than `bevel` from all edges and corner arcs are flat;
  // jumping across the flat band skips ~80% of SDF evaluations with bit-exact output.
  const flatY = vertical - bevel;
  const edgeFlatX = horizontal - bevel;
  const edgeFlatStart = Math.max(0, Math.ceil(horizontal - edgeFlatX - .5));
  const edgeFlatEnd = Math.min(width, Math.floor(horizontal + edgeFlatX - .5));
  const cornerFlatStart = Math.max(0, Math.ceil(horizontal - innerX - .5));
  const cornerFlatEnd = Math.min(width, Math.floor(horizontal + innerX - .5));

  for (let row = 0; row < height; row++) {
    const y = row + .5 - vertical;
    const absY = y < 0 ? -y : y;
    const rowBase = row * width;
    let skipStart = width, skipEnd = width;
    if (absY < flatY) {
      if (absY <= innerY && edgeFlatEnd > edgeFlatStart) {
        skipStart = edgeFlatStart;
        skipEnd = edgeFlatEnd;
      } else if (cornerFlatEnd > cornerFlatStart) {
        skipStart = cornerFlatStart;
        skipEnd = cornerFlatEnd;
      }
    }

    for (let column = 0; column < width; column++) {
      if (column === skipStart) {
        column = skipEnd;
        if (column >= width) break;
      }
      const x = column + .5 - horizontal;
      const distance = roundedBoxDistance(x, y, innerX, innerY, radius);
      if (distance >= 0 || distance <= -bevel) continue;

      const u = -distance * invBevel > .008 ? -distance * invBevel : .008;
      const remaining = 1 - u;
      const rem2 = remaining * remaining;
      const rem3 = rem2 * remaining;
      const section = 1 - rem2 * rem2;
      const sectionPow = Math.sqrt(Math.sqrt(section));
      const bevelHeight = thickness * sectionPow;
      const slope = slopeScale * rem3 / (sectionPow * sectionPow * sectionPow);
      // Central differences point inward, from the edge into the flat core.
      const dx = roundedBoxDistance(x - .5, y, innerX, innerY, radius)
        - roundedBoxDistance(x + .5, y, innerX, innerY, radius);
      const dy = roundedBoxDistance(x, y - .5, innerX, innerY, radius)
        - roundedBoxDistance(x, y + .5, innerX, innerY, radius);
      const length = Math.sqrt(dx * dx + dy * dy) || 1;
      const normalZ = 1 / Math.sqrt(slope * slope + 1);
      const scaleN = -slope * normalZ / length;
      const normalX = dx * scaleN;
      const normalY = dy * scaleN;
      const pixel = rowBase + column;

      if (rays) {
        const k = 1 - etaSq * (1 - normalZ * normalZ);
        const bend = eta * normalZ - Math.sqrt(k > 0 ? k : 0);
        const projection = bend / (-eta + bend * normalZ) * (8 + bevelHeight);
        const rayX = normalX * projection;
        const rayY = normalY * projection;
        const p2 = pixel * 2;
        rays[p2] = rayX;
        rays[p2 + 1] = rayY;
        activePixels[activeCount++] = pixel;
        const absX = rayX < 0 ? -rayX : rayX;
        const absY2 = rayY < 0 ? -rayY : rayY;
        if (absX > maxOffset) maxOffset = absX;
        if (absY2 > maxOffset) maxOffset = absY2;
      }

      const oneMinusNZ = 1 - normalZ;
      const fresnel = fresnelAtNormal + (1 - fresnelAtNormal) * oneMinusNZ * oneMinusNZ * oneMinusNZ * oneMinusNZ * oneMinusNZ;
      const dotL = normalX * lightX + normalY * lightY + normalZ * lightZ;
      const grazing = dotL > 0 ? dotL : 0;
      let white = .55 * (fresnel - fresnelAtNormal) + .85 * (grazing ** 48);
      if (white > .7) white = .7;
      const du = (u - .14) / .048;
      const dark = .23 * Math.exp(-(du * du));
      const alpha = white + dark * (1 - white);
      const shade = alpha ? 255 * white / alpha : 0;
      const offset = pixel * 4;
      rimData[offset] = rimData[offset + 1] = rimData[offset + 2] = shade;
      const fade = remaining / .16;
      rimData[offset + 3] = 255 * alpha * (fade < 1 ? fade : 1);
    }
  }

  ctx.putImageData(rim, 0, 0);
  const bevelImage = scratchCanvas.toDataURL('image/png');
  if (!rays || !maxOffset) return { bevelImage };

  const displacement = ctx.createImageData(width, height);
  new Uint32Array(displacement.data.buffer).fill(neutralDisplacement32);
  const dispData = displacement.data;
  const dispScale = 127 / maxOffset;
  for (let i = 0; i < activeCount; i++) {
    const pixel = activePixels[i];
    const offset = pixel * 4;
    const p2 = pixel * 2;
    dispData[offset] = 128 + dispScale * rays[p2];
    dispData[offset + 1] = 128 + dispScale * rays[p2 + 1];
  }
  ctx.putImageData(displacement, 0, 0);
  return { bevelImage, displacementImage: scratchCanvas.toDataURL('image/png'), maxOffset };
}
