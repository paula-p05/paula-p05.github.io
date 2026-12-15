/* Moving liquid-chrome background: a slow silver flow that ripples around the cursor */
(() => {
  const cv = document.querySelector(".bgfx"); if (!cv) return;
  const gl = cv.getContext("webgl", { antialias: false, alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: false });
  if (!gl) { cv.classList.add("off"); return; }
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const vs = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;
  const fs = `precision highp float;
  uniform vec2 r; uniform float t; uniform vec2 m; uniform float s; uniform float k;
  float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
    return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+1.), f.x), f.y); }
  float fbm(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 4; i++){ v += a*n(p); p = p*1.9 + vec2(1.7, 9.2); a *= .5; } return v; }
  void main(){
    vec2 uv = gl_FragCoord.xy / r.y, mm = m / r.y;
    float d = distance(uv, mm);
    uv += normalize(uv - mm + 1e-4) * .025 * k * exp(-d * 5.) * sin(d * 28. - t * 5.);
    vec2 p = uv * 1.35 + vec2(0., s);
    vec2 q = vec2(fbm(p + t*.035), fbm(p + vec2(5.2, 1.3) - t*.03));
    vec2 w = vec2(fbm(p + 3.*q + vec2(1.7, 9.2) + t*.045), fbm(p + 3.*q + vec2(8.3, 2.8) - t*.02));
    float f = fbm(p + 3.4*w);
    float c = .855 + .1 * sin(f*11. + w.x*4. + t*.15);
    c -= .26 * pow(1. - abs(sin(f*7.5 + q.y*3.)), 12.);   /* dark chrome ridges */
    c += .09 * pow(abs(sin(f*9. + 1.3)), 18.);             /* bright highlights */
    c += .06 * exp(-d * 3.5);                               /* soft light under the cursor */
    c = clamp(c, 0., 1.);
    gl_FragColor = vec4(c, c * .996, c * .986, 1.);
  }`;
  const sh = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); return o; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { cv.classList.add("off"); return; }
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = n => gl.getUniformLocation(pr, n), uR = U("r"), uT = U("t"), uM = U("m"), uS = U("s"), uK = U("k");

  const scale = innerWidth < 800 ? .5 : .75; // render below full resolution: soft and cheap (lower still on phones)
  // size from the canvas itself (CSS: the largest viewport height), so a phone toolbar sliding in or out never resizes or clears it
  const size = () => { const w = Math.ceil((cv.clientWidth || innerWidth) * scale), h = Math.ceil((cv.clientHeight || innerHeight) * scale);
    if (w === cv.width && h === cv.height) return false; cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); return true; };
  size(); addEventListener("resize", () => { if (size()) last = 0; });   // repaint straight away after a real resize

  let mx = innerWidth / 2, my = innerHeight / 2, tx = mx, ty = my, kick = 0, last = 0;
  addEventListener("pointermove", e => { tx = e.clientX; ty = e.clientY; kick = Math.min(1, kick + .08); }, { passive: true });
  addEventListener("pointerdown", () => kick = 1.6);

  // fail-safe: if the GPU drops the context, hide the canvas so the plain paper colour shows
  cv.addEventListener("webglcontextlost", e => { e.preventDefault(); cv.classList.add("off"); });
  let shown = false;
  // phones: hold the background still while the page is scrolling, so the GPU is free for a smooth scroll
  const touch = matchMedia("(pointer: coarse)").matches; let scrollingUntil = 0;
  if (touch) addEventListener("scroll", () => { scrollingUntil = performance.now() + 220; }, { passive: true });
  // the flow keeps its own clock, which stands still while paused, so it carries on from where it stopped instead of jumping
  let clock = performance.now() / 1000, prevNow = 0;
  (function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden || (last && document.documentElement.classList.contains("intro-on")) || (shown && last && now < scrollingUntil) || document.getElementById("sheetWrap")?.classList.contains("open")) { prevNow = 0; return; }   // paused
    if (now - last < 30) return; last = now; // ~30fps is plenty for a background
    clock += prevNow ? Math.min(.05, (now - prevNow) / 1000) : 0; prevNow = now;
    mx += (tx - mx) * .08; my += (ty - my) * .08; kick *= .96;
    gl.uniform2f(uR, cv.width, cv.height);
    gl.uniform1f(uT, reduce ? 0 : clock);
    gl.uniform2f(uM, mx * scale, cv.height - my * scale);
    gl.uniform1f(uS, touch ? 0 : scrollY / innerHeight * .25);   // phones: the pattern does not follow the scroll, so it never jumps
    gl.uniform1f(uK, kick);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!shown && !gl.isContextLost()) { shown = true; cv.classList.add("on"); }
  })(0);
})();
