// Watercolour bloom: tap (or move over) the stencil and a drop of pigment lands, bleeds out through the paper with
// a darker pooled rim, and the real tattoo shows through where it is wet. Raw WebGL2, no library.
// The wetness map lives in a small ping-pong texture; each step every cell takes the largest of its noisy
// neighbours minus a little, so blooms spread in irregular, organic edges and stop by themselves.
const VS = `#version 300 es
in vec2 p; out vec2 uv; void main() { uv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;
const NOISE = `
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }`;
const SIM = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D prev, region; uniform vec2 px; uniform vec4 drop; uniform float t, flood, aspect;
${NOISE}
void main() {
  float c = texture(prev, uv).r;
  // jittered neighbours: the jitter is what makes the edge look like water in paper, not a circle
  float j = n2(uv * 38. + t * .7) * 6.2832, r = 1. + n2(uv * 90.) * 1.6;
  vec2 d = vec2(cos(j), sin(j)) * px * r;
  float m = max(max(texture(prev, uv + d).r, texture(prev, uv - d).r), max(texture(prev, uv + d.yx * vec2(1, -1)).r, texture(prev, uv - d.yx * vec2(1, -1)).r));
  float reg = texture(region, vec2(uv.x, 1. - uv.y)).r;
  float fibre = n2(uv * vec2(60., 220.));       // paper fibres let it run further one way
  float loss = mix(.06, .028, reg) + .012 * (1. - fibre) - flood * .09; // spreads further over the tattoo
  c = max(c, c + (m - loss - c) * (.22 + flood * .5)); // creeps outwards, like water soaking into paper
  vec2 q = (uv - drop.xy) * vec2(aspect, 1.);
  c = max(c, drop.w * smoothstep(drop.z, drop.z * .2, length(q)));
  o = vec4(clamp(c, 0., 1.), 0., 0., 1.);
}`;
const SHOW = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D wet, ink, sten; uniform vec2 crop; uniform float t;
${NOISE}
void main() {
  vec2 iv = vec2(.5) + (vec2(uv.x, 1. - uv.y) - .5) * crop;  // object-fit: cover
  float w = texture(wet, uv).r + (n2(uv * 140.) - .5) * .05;
  float k = smoothstep(.1, .3, w);
  float rim = smoothstep(.06, .16, w) - smoothstep(.16, .42, w);   // pigment pools at the drying edge
  vec3 s = texture(sten, iv).rgb, i = texture(ink, iv).rgb;
  float gran = n2(uv * 320.) * .1 + n2(uv * 47.) * .08;            // granulation in the wash
  vec3 col = mix(s, i * (1. - .08 * gran), k);
  col = mix(col, col * vec3(.55, .62, .78), rim * .55);            // darker, slightly blue rim like real watercolour
  col += (smoothstep(.85, 1., w) - smoothstep(.97, 1., w)) * .025;  // a faint wet sheen inside fresh drops
  o = vec4(col, 1.);
}`;
const COUNT = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D wet; void main() { o = vec4(texture(wet, uv).r, 0, 0, 1); }`;

export async function mountBloom(stage, { ink, sten, region, calm = false, onProgress = () => {}, onDone = () => {} }) {
  const cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true');
  const gl = cv.getContext('webgl2', { antialias: false, premultipliedAlpha: false });
  if (!gl) throw new Error('no webgl2');
  const load = (s) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = s; });
  const [iInk, iSten, iReg] = await Promise.all([ink, sten, region].map(load));
  stage.append(cv);
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const prog = (fs) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); const u = {}; return { p, u: (n) => u[n] ??= gl.getUniformLocation(p, n) }; };
  const P = { sim: prog(SIM), show: prog(SHOW), count: prog(COUNT) };
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const tex = (src, w, h, lin = true) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    if (src) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const f = lin ? gl.LINEAR : gl.NEAREST; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t;
  };
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  const T = { ink: tex(iInk), sten: tex(iSten), reg: tex(iReg) };
  const SW = 200, SH = 250, CW = 20, CH = 25;  // sim grid (4:5 like the photo) and the tiny grid read back for progress
  const fbo = (w, h) => { const t = tex(null, w, h), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; };
  let A = fbo(SW, SH), B = fbo(SW, SH); const C = fbo(CW, CH);
  // region mask sampled on the same tiny grid, so progress counts only the tattoo, not the background
  const rc = document.createElement('canvas'); rc.width = CW; rc.height = CH; const rx = rc.getContext('2d'); rx.drawImage(iReg, 0, 0, CW, CH);
  const regGrid = rx.getImageData(0, 0, CW, CH).data; let regSum = 0; for (let i = 0; i < CW * CH; i++) regSum += regGrid[i * 4] > 128;
  const buf = new Uint8Array(CW * CH * 4);

  let drops = [], flood = 0, done = false, lastCount = 0, run = false, idle = 0, t0 = performance.now();
  const crop = [1, 1];
  const size = () => {
    const r = stage.getBoundingClientRect(), d = Math.min(devicePixelRatio, r.width < 600 ? 1.5 : 2); // the wash is soft; 1.5x is plenty on phones
    cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d);
    const ar = r.width / r.height, ir = iInk.width / iInk.height; // cover crop
    crop[0] = ar < ir ? ar / ir : 1; crop[1] = ar < ir ? 1 : ir / ar;
  };
  size(); new ResizeObserver(size).observe(stage);

  const step = (drop) => {
    gl.useProgram(P.sim.p); gl.bindFramebuffer(gl.FRAMEBUFFER, B.f); gl.viewport(0, 0, SW, SH);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, A.t); gl.uniform1i(P.sim.u('prev'), 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, T.reg); gl.uniform1i(P.sim.u('region'), 1);
    gl.uniform2f(P.sim.u('px'), 1 / SW, 1 / SH); gl.uniform1f(P.sim.u('t'), (performance.now() - t0) / 1000);
    gl.uniform1f(P.sim.u('flood'), flood); gl.uniform1f(P.sim.u('aspect'), SW / SH);
    gl.uniform4fv(P.sim.u('drop'), drop || [0, 0, 0, 0]);
    gl.drawArrays(gl.TRIANGLES, 0, 3); [A, B] = [B, A];
  };
  const draw = () => {
    gl.useProgram(P.show.p); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height);
    [[A.t, 'wet'], [T.ink, 'ink'], [T.sten, 'sten']].forEach(([t, n], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(P.show.u(n), i); });
    gl.uniform2fv(P.show.u('crop'), crop); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const count = () => {
    gl.useProgram(P.count.p); gl.bindFramebuffer(gl.FRAMEBUFFER, C.f); gl.viewport(0, 0, CW, CH);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, A.t); gl.uniform1i(P.count.u('wet'), 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.readPixels(0, 0, CW, CH, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    let wet = 0; for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) { const ri = ((CH - 1 - y) * CW + x) * 4; if (regGrid[ri] > 128 && buf[(y * CW + x) * 4] > 60) wet++; }
    return wet / regSum;
  };
  let acc = 0, prev = 0;
  const loop = (now) => {
    // fixed 120 sim steps a second, whatever the screen's refresh rate (slow Safari frames, 120 Hz phones)
    acc = Math.min(acc + (prev ? now - prev : 16.7), 100); prev = now;
    const d = drops.shift(); if (d) step(d);
    for (; acc >= 8.33; acc -= 8.33) step();
    draw(); idle = d ? 0 : idle + 1;
    if (now - lastCount > 300) { lastCount = now; const p = Math.min(1, count()); onProgress(done ? 1 : p); if (!done && p > .85) { done = true; flood = 1; onDone(); } }
    if (idle < 240 || drops.length) requestAnimationFrame(loop); else { run = false; prev = 0; acc = 0; } // stops once the paper has dried
  };
  const go = () => { if (!run) { run = true; requestAnimationFrame(loop); } };
  const at = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height]; };
  const drop = (x, y, r = .1, s = 1) => { drops.push([x, y, r, s]); go(); };
  // tap = a big drop; moving a mouse over it trails small drops; a finger drag sideways paints too
  let lastMove = 0, down = false;
  cv.addEventListener('pointerdown', (e) => { down = true; const [x, y] = at(e); drop(x, y, .13 + Math.random() * .04); });
  addEventListener('pointerup', () => { down = false; });
  cv.addEventListener('pointermove', (e) => {
    const now = performance.now(); if (now - lastMove < 40) return; lastMove = now;
    if (e.pointerType === 'mouse' || down) { const [x, y] = at(e); drop(x, y, down ? .07 : .045, down ? 1 : .9); }
  });
  draw(); go();
  return {
    drop, finish: () => { if (!done) { done = true; flood = 1; onDone(); } drop(.5, .5, .2); },
    first: () => { if (!calm) [[.42, .55, .12], [.62, .6, .1]].forEach(([x, y, r], i) => setTimeout(() => drop(x, y, r), 500 + i * 650)); },
  };
}
