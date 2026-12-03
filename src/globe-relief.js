// Subtle relief from the bundled NASA Blue Marble map. The vector globe is always usable.
import reliefUrl from './assets/earth-shading.webp?url';

const vertexSource = `
  attribute vec2 corner;
  varying vec2 screen;
  void main() {
    screen = corner;
    gl_Position = vec4(corner, 0., 1.);
  }
`;

const fragmentSource = `
  precision highp float;
  varying vec2 screen;
  uniform sampler2D terrain;
  uniform vec2 extent;
  uniform vec3 camera;
  void main() {
    vec2 p = screen * extent;
    float r2 = dot(p, p);
    if (r2 >= 1.) discard;
    float z = sqrt(1. - r2);
    float lat = asin(clamp(p.y * camera.y + z * camera.z, -1., 1.));
    float lon = camera.x + atan(p.x, z * camera.y - p.y * camera.z);
    vec2 uv = vec2(.5 + lon / 6.2831853, .5 - lat / 3.14159265);
    float tone = texture2D(terrain, uv).r * 2. - 1.;
    float ink = step(0., tone);
    gl_FragColor = vec4(vec3(ink), abs(tone) * .46 * smoothstep(0., .18, z));
  }
`;

export function mountRelief(stage, requestDraw) {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl', {
    powerPreference: 'low-power', antialias: false, depth: false, premultipliedAlpha: false
  });
  if (!gl) return;

  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return;
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, 'corner');
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  const camera = gl.getUniformLocation(program, 'camera');
  const extent = gl.getUniformLocation(program, 'extent');
  const bitmap = new Image();
  let ready = false;
  canvas.className = 'globe-relief';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.addEventListener('webglcontextlost', () => { ready = false; canvas.remove(); });
  bitmap.onload = () => {
    if (gl.isContextLost()) return;
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, bitmap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.generateMipmap(gl.TEXTURE_2D);
    ready = true;
    stage.append(canvas);
    requestDraw();
  };
  bitmap.src = reliefUrl;
  return (width, height, radius, scale, lon, lat) => {
    if (!ready) return;
    const w = Math.round(width * scale), h = Math.round(height * scale);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
    const rad = Math.PI / 180;
    gl.uniform2f(extent, width / (2 * radius), height / (2 * radius));
    gl.uniform3f(camera, lon * rad, Math.cos(lat * rad), Math.sin(lat * rad));
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}
