// A single quad reprojects the illustration using its depth map. The picture beneath
// is the first frame and remains the fallback for low-power or unsupported devices.
export function mountCamera(stage, requestDraw) {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl', { alpha:false, antialias:false, depth:false, powerPreference:'low-power' });
  if (!gl) return;
  const program = gl.createProgram();
  const sources = [
    [gl.VERTEX_SHADER, `
      attribute vec2 corner;
      varying vec2 uv;
      void main() {
        uv = .5 + corner * vec2(.5, -.5);
        gl_Position = vec4(corner, 0., 1.);
      }`],
    [gl.FRAGMENT_SHADER, `
      precision mediump float;
      varying vec2 uv;
      uniform sampler2D image, depth;
      uniform vec2 cover, crop, look;
      uniform float progress;
      void main() {
        vec2 base = (uv-.5)*cover + .5;
        float distance = texture2D(depth, vec2(crop.x+base.x*crop.y, base.y)).r;
        float zoom = 1. + .032*length(look) + progress*(.10+.18*distance);
        vec2 camera = (look * .023 + vec2(.033,-.075)*progress) * cover;
        vec2 sampleAt = .5 + (base-.5)/zoom + camera*(distance-.40);
        gl_FragColor = texture2D(image, sampleAt);
      }`]
  ];
  for (const [type, source] of sources) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { gl.deleteProgram(program); return; }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
  const vertex = gl.getAttribLocation(program, 'corner');
  gl.enableVertexAttribArray(vertex);
  gl.vertexAttribPointer(vertex, 2, gl.FLOAT, false, 0, 0);
  const uniforms = Object.fromEntries(['cover','crop','look','progress'].map(key=>[key,gl.getUniformLocation(program,key)]));
  for (const [slot,name] of ['image','depth'].entries()) {
    gl.activeTexture(gl.TEXTURE0 + slot);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform1i(gl.getUniformLocation(program,name), slot);
  }
  canvas.setAttribute('aria-hidden','true');
  stage.append(canvas);
  canvas.addEventListener('webglcontextlost', () => { canvas.remove(); });
  let uploaded = '';
  return {
    reset() { canvas.classList.remove('is-current'); },
    draw(shot, x, y, progress, reduced) {
      if (reduced || gl.isContextLost() || !(x || y || progress)) {
        canvas.classList.remove('is-current');
        return;
      }
      if (!shot.depthImage) {
        shot.depthImage = new Image();
        shot.depthImage.onload = requestDraw;
        shot.depthImage.src = shot.depth;
      }
      if (!shot.image.complete || !shot.image.naturalWidth || !shot.depthImage.naturalWidth) return;
      const w=stage.clientWidth, h=stage.clientHeight;
      if (!w || !h) return;
      const scale=Math.min(devicePixelRatio, 1.4, 1800 / Math.max(w,h));
      const width=Math.round(w*scale), height=Math.round(h*scale);
      if (canvas.width!==width || canvas.height!==height) {
        canvas.width=width; canvas.height=height; gl.viewport(0,0,width,height);
      }
      if (uploaded!==shot.image.currentSrc) {
        for (const [slot, bitmap] of [shot.image,shot.depthImage].entries()) {
          gl.activeTexture(gl.TEXTURE0+slot);
          gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,bitmap);
        }
        uploaded=shot.image.currentSrc;
      }
      const portrait = shot.image.naturalWidth < shot.image.naturalHeight;
      const ratio = (w/h) / (shot.image.naturalWidth/shot.image.naturalHeight);
      gl.uniform2f(uniforms.cover,Math.min(1,ratio),Math.min(1,1/ratio));
      gl.uniform2f(uniforms.crop,portrait?shot.cropLeft:0,portrait?684/1536:1);
      gl.uniform2f(uniforms.look,x,y);
      gl.uniform1f(uniforms.progress,progress);
      gl.drawArrays(gl.TRIANGLES,0,3);
      canvas.classList.add('is-current');
    }
  };
}
