/* Intro: a single card waits on graphite. Tap → chrome liquid swirls up, the portfolio cards
   spiral out of the centre, a silver flash, the name, and the site. About 4 s after the tap.
   Sound: one steady, deep bass chord held under the intro, with a soft bass hit on the flash (no bells, chimes or clicks).
   Haptics: light taps on Android (iOS Safari has no vibration API). Shown once per visit. */
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const seen = sessionStorage.getItem("introSeen");
  window.__introPending = !(seen || reduce);

  /* ---------------- sound (shared with the sound toggle) ---------------- */
  const Sound = window.Sound = (() => {
    let ctx, master, wet, pad = [], chordIx = 0, timer = 0, on = false;
    const CHORDS = [[26, 38, 45, 50, 38]]; // one steady, deep chord: D root, fifth and octaves, held
    const PENTA = [74, 76, 78, 81, 83, 86, 88, 90];
    const hz = m => 440 * Math.pow(2, (m - 69) / 12);
    function init() {
      if (ctx) return;
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
      // reverb: generated decaying-noise impulse
      const len = ctx.sampleRate * 4.5, ir = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
      const verb = ctx.createConvolver(); verb.buffer = ir;
      wet = ctx.createGain(); wet.gain.value = .25; wet.connect(verb); verb.connect(master);
      const delay = ctx.createDelay(2), fb = ctx.createGain(); delay.delayTime.value = .48; fb.gain.value = .18;
      wet.connect(delay); delay.connect(fb); fb.connect(delay); delay.connect(master);
      // pad voices: two slightly detuned oscillators per note through one slow low-pass
      const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 260; lp.Q.value = .5;
      const lfo = ctx.createOscillator(), lfoG = ctx.createGain(); lfo.frequency.value = .05; lfoG.gain.value = 0; lfo.connect(lfoG); lfoG.connect(lp.frequency); lfo.start();
      const padBus = ctx.createGain(); padBus.gain.value = .34; lp.connect(padBus); padBus.connect(master); padBus.connect(wet);
      for (let v = 0; v < 5; v++) {
        const g = ctx.createGain(); g.gain.value = 0; g.connect(lp);
        const o1 = ctx.createOscillator(), o2 = ctx.createOscillator();
        o1.type = "sine"; o2.type = "triangle"; o2.detune.value = 3; // triangle adds a soft overtone so small speakers can still hear the bass
        o1.connect(g); o2.connect(g); o1.start(); o2.start();
        pad.push({ g, o1, o2 });
      }
      setChord(0, true);
    }
    function setChord(ix, now) {
      const t = ctx.currentTime, ch = CHORDS[ix % CHORDS.length];
      pad.forEach((p, k) => {
        const f = hz(ch[k]);
        p.o1.frequency.setTargetAtTime(f, t, now ? .01 : 1.2); p.o2.frequency.setTargetAtTime(f, t, now ? .01 : 1.2);
        p.g.gain.setTargetAtTime(.26 / (1 + k * .2), t, now ? .25 : 1.5);
      });
    }
    let noise;
    function flick(strength = 1) {
      if (!on) return;
      if (!noise) { noise = ctx.createBuffer(1, ctx.sampleRate * .25, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      const t = ctx.currentTime, n = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain();
      n.buffer = noise; bp.type = "bandpass"; bp.frequency.value = 1400 + Math.random() * 1600; bp.Q.value = .9;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.11 * strength, t + .004); g.gain.exponentialRampToValueAtTime(.0005, t + .09 + Math.random() * .05);
      n.connect(bp); bp.connect(g); g.connect(master); g.connect(wet); n.start(t); n.stop(t + .2);
      const k = ctx.createOscillator(), kg = ctx.createGain();                     // the faint knock of card on card
      k.type = "sine"; k.frequency.setValueAtTime(170, t); k.frequency.exponentialRampToValueAtTime(90, t + .06);
      kg.gain.setValueAtTime(.05 * strength, t); kg.gain.exponentialRampToValueAtTime(.0005, t + .08);
      k.connect(kg); kg.connect(master); k.start(t); k.stop(t + .1);
    }
    const chime = () => {}; // cards fly out over the steady bass, with no extra sounds
    function swell() { // the flash: low bloom + airy noise rise
      if (!on) return;
      const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sine"; o.frequency.setValueAtTime(hz(38), t); o.frequency.exponentialRampToValueAtTime(hz(26), t + .9);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.22, t + .08); g.gain.exponentialRampToValueAtTime(.001, t + 2.4);
      o.connect(g); g.connect(master); g.connect(wet); o.start(t); o.stop(t + 2.5);
      
    }
    return {
      get on() { return on; },
      start(level = .9) {
        init(); ctx.resume(); on = true;
        master.gain.cancelScheduledValues(ctx.currentTime);
        master.gain.setTargetAtTime(level, ctx.currentTime, .6);
        clearInterval(timer); timer = setInterval(() => setChord(++chordIx), 9000);
        document.documentElement.classList.add("sound-on");
      },
      settle() { if (on) master.gain.setTargetAtTime(.45, ctx.currentTime, 2.5); }, // quieter bed once the site is open
      stop() {
        if (!ctx) return; on = false; clearInterval(timer);
        master.gain.setTargetAtTime(0, ctx.currentTime, .35);
        document.documentElement.classList.remove("sound-on");
      },
      chime, swell
    };
  })();
  const buzz = p => { try { if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(p); } catch (e) {} };
  window.buzz = buzz;

  const done = () => { sessionStorage.setItem("introSeen", "1"); window.__introPending = false; dispatchEvent(new Event("intro:done")); };

  if (!window.__introPending) return;

  /* ---------------- intro overlay ---------------- */
  // build it straight away (this script sits at the end of <body>), not after DOMContentLoaded, which waits for three.js to download
  const build = () => {
    document.documentElement.classList.add("intro-on");
    const P = window.PROJECTS || [];
    const el = document.createElement("div");
    el.className = "intro"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Intro");
    el.innerHTML = `
      <canvas class="intro__fx" aria-hidden="true"></canvas>
      <div class="intro__cards" aria-hidden="true"></div>
      <button class="intro__deck" type="button" aria-label="Enter the portfolio">
        <span class="intro__card"><span class="intro__art"></span><img src="assets/img/logo-front.jpg" alt=""><b class="mono">PP</b><em class="mono">Portfolio ✦</em></span>
      </button>
      <p class="intro__hint mono">Tap the card to enter</p>
      <div class="intro__flash" aria-hidden="true"></div>
      <button class="intro__skip mono" type="button">Skip intro</button>`;
    document.body.append(el);
    document.documentElement.classList.remove("intro-pre");   // the intro is in place: stop covering the page

    /* swirl shader: same chrome language as the page background, wound into a vortex */
    const cv = el.querySelector(".intro__fx"), gl = cv.getContext("webgl", { antialias: false });
    let k = 0, kTarget = 0, raf = 0, t0 = performance.now();
    if (gl) {
      const vs = `attribute vec2 p; void main(){ gl_Position = vec4(p,0.,1.); }`;
      const fs = `precision highp float; uniform vec2 r; uniform float t, k;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+1.),f.x), f.y); }
        float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<4;i++){ v+=a*n(p); p=p*1.9+vec2(1.7,9.2); a*=.5; } return v; }
        void main(){
          vec2 uv = (gl_FragCoord.xy - .5*r) / r.y;
          float rad = length(uv), ang = atan(uv.y, uv.x);
          ang += k * (1.7 / (rad + .35)) + t * (.12 + k * .8);           // the vortex winds tighter as k rises (gently)
          vec2 p = vec2(cos(ang), sin(ang)) * rad * 2.2;
          vec2 q = vec2(fbm(p + t*.08), fbm(p + vec2(5.2,1.3) - t*.07));
          float f = fbm(p + 2.6*q);
          float c = .5 + .5*sin(f*6. + q.x*2.5 - t*.5);               // broad, soft bands
          c = mix(.16, .74, smoothstep(.0, 1., c));                      // graphite → silver, low contrast
          c += .12 * pow(abs(sin(f*6. + 1.3)), 10.);                    // soft chrome sheen
          c *= smoothstep(1.25, .05, rad) * .9 + .1;                    // vignette
          c = mix(.06, c, clamp(k*1.4 + .08, 0., 1.));                  // calm before the tap
          gl_FragColor = vec4(c, c*.995, c*.985 + .01, 1.);
        }`;
      const sh = (y, s) => { const o = gl.createShader(y); gl.shaderSource(o, s); gl.compileShader(o); return o; };
      const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr); gl.useProgram(pr);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,3,-1,-1,3]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      const uR = gl.getUniformLocation(pr, "r"), uT = gl.getUniformLocation(pr, "t"), uK = gl.getUniformLocation(pr, "k");
      const sc = innerWidth < 800 ? .32 : .5;                       // the swirl is soft, so a lower resolution looks the same and runs lighter
      const size = () => { cv.width = innerWidth * sc; cv.height = innerHeight * sc; gl.viewport(0, 0, cv.width, cv.height); };
      size(); addEventListener("resize", size);
      (function frame(now) {
        raf = requestAnimationFrame(frame);
        k += (kTarget - k) * .045;
        gl.uniform2f(uR, cv.width, cv.height); gl.uniform1f(uT, (now - t0) / 1000); gl.uniform1f(uK, k);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      })(t0);
    }

    /* flying cards: the portfolio's own cards, spiralling out of the centre toward the viewer */
    const stage = el.querySelector(".intro__cards");
    const faces = P.filter(p => p.id !== "the-ordinary").map(p => p.thumb).filter(Boolean);   // no Ordinary poster in the intro
    // decode the card images before the tap, so nothing stalls while the cards fly
    for (const src of [...new Set([...faces, "assets/img/logo-front.jpg"])]) { const im = new Image(); im.src = src; im.decode?.().catch(() => {}); }
    function launch(i) {
      const c = document.createElement("span");
      const face = i % 3 === 1 && faces.length ? `<img src="${faces[i % faces.length]}" alt="">` : `<span class="intro__art"></span><img class="logo" src="assets/img/logo-front.jpg" alt="">`;
      c.className = "intro__fly"; c.innerHTML = face; stage.append(c);
      // cards follow one shared spiral path in two mirrored arms, one right after another, so they read as a flowing ribbon
      const rnd = (a, b) => a + Math.random() * (b - a);
      const arm = i % 3, a0 = arm * Math.PI * 2 / 3 + rnd(-.6, .6), life = rnd(1500, 2300), born = performance.now();
      const R = Math.hypot(innerWidth, innerHeight) * rnd(.45, .75), turns = rnd(2.2, 4.4) * (Math.random() < .2 ? -1 : 1);
      const wob = rnd(.08, .22), wf = rnd(5, 11), wp = rnd(0, 6.3), tumble = rnd(-260, 260), sc = rnd(.75, 1.35);
      const pos = u => { const r = R * Math.pow(u, 1.35) * (1 + wob * Math.sin(u * wf + wp)), a = a0 + turns * u + wob * Math.cos(u * wf * .7 + wp); return [Math.cos(a) * r, Math.sin(a) * r * .8]; };
      (function fly(now) {
        const u0 = Math.max(0, (now - born) / life); if (u0 >= 1) { c.remove(); return; }
        const u = u0 * u0 * (2.2 - 1.2 * u0);                     // eases in, then flows out
        const [x, y] = pos(u), [x2, y2] = pos(Math.min(1, u + .01));
        const ang = Math.atan2(y2 - y, x2 - x) * 180 / Math.PI + 90; // lie along the path, like cards in a dealt stream
        const sway = Math.sin(now / 120 + i * 1.7) * 14;
        c.style.transform = `translate(-50%,-50%) translate(${x}px, ${y}px) rotate(${ang + sway + tumble * u}deg) scale(${(.3 + u * 1.5) * sc})`;
        c.style.opacity = u0 < .1 ? u0 / .1 : u0 > .9 ? (1 - u0) / .1 : 1;
        requestAnimationFrame(fly);
      })(born);
      buzz(i % 4 === 0 ? 14 : 6);
    }

    /* the name is a copy of the hero name, placed exactly on top of it, so when the intro fades the page's own name is already there */
    function showName() {
      const hero = document.querySelector(".hero__name"); if (!hero) return;
      const r = hero.getBoundingClientRect(), cs = getComputedStyle(hero);
      const n = hero.cloneNode(true); n.removeAttribute("data-split"); n.className = "intro__hand"; n.setAttribute("aria-hidden", "true");
      for (const p of ["fontFamily", "fontWeight", "fontSize", "letterSpacing", "lineHeight", "whiteSpace", "textAlign", "textTransform", "color"]) n.style[p] = cs[p];
      n.querySelector(".hero__dots")?.remove(); n.style.color = "#121212"; // solid letters here; they melt into the pixel name at the end
      Object.assign(n.style, { left: r.left + "px", top: r.top + "px", width: r.width + "px" });
      el.append(n); requestAnimationFrame(() => requestAnimationFrame(() => n.classList.add("on")));
    }
    /* the chrome logo rises into the hero logo's exact spot just before the name, so the page's own logo is already in place */
    function showLogo() {
      // best: lift the page's own live 3D logo above the intro, so there is nothing to swap later (no jump at all)
      if (document.querySelector(".hero__stage.is-3d")) {
        const h = document.documentElement; h.classList.add("intro-logo");
        requestAnimationFrame(() => requestAnimationFrame(() => h.classList.add("intro-logo-in")));
        return;
      }
      // fallback (3D not available): a copy of the turntable placed over the hero logo
      const src = [...document.querySelectorAll(".hero__logo")].find(e => e.getBoundingClientRect().width > 0); if (!src) return;
      const r = src.getBoundingClientRect(), im = new Image();
      im.src = "assets/img/logo-turntable-600.gif"; im.alt = ""; im.className = "intro__logo";
      Object.assign(im.style, { left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px" });
      el.append(im); requestAnimationFrame(() => requestAnimationFrame(() => im.classList.add("on")));
    }
    let started = false;
    function go(withSound) {
      if (started) return; started = true;
      scrollTo(0, 0);
      // the intro is silent (no sound at all)
      buzz([22, 35, 14, 35, 30]);
      el.classList.add("go"); kTarget = 1;
      const phone = innerWidth < 800, N = phone ? 26 : 38;       // fewer cards on phones, same rhythm
      const times = Array.from({ length: N }, (_, n) => 150 + n * (2200 / N) + Math.random() * 60);
      times.forEach((ms, i) => setTimeout(() => launch(i), ms));
      setTimeout(() => { el.classList.add("flash"); buzz([60, 40, 110, 50, 35]); showLogo(); }, 2700);
      setTimeout(() => { kTarget = .25; showName(); buzz([14, 60, 14]); }, 2950);
      setTimeout(() => el.classList.add("settle"), 3150);          // the light after the flash evens out into one flat tone
      setTimeout(pixelOut, 4300);                                   // a beat longer, so the logo and name are seen together
    }

    /* seamless entry: the intro breaks into round pixels that shrink away, spreading out from the name, revealing the
       hero underneath. The name stays on top the whole time, exactly over the hero's own name, so it never jumps. */
    function pixelOut() {
      const cv = document.createElement("canvas"), g = cv.getContext("2d"), dpr = Math.min(2, devicePixelRatio || 1);
      const W = innerWidth, H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
      cv.className = "intro__pixels"; document.body.append(cv);
      const hand = el.querySelector(".intro__hand"), hr = hand?.getBoundingClientRect();
      const cx = hr ? hr.left + hr.width / 2 : W / 2, cy = hr ? hr.top + hr.height / 2 : H / 2;
      const GAP = W < 800 ? 15 : 20, R0 = GAP * .74, far = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy));
      const dots = [];
      for (let y = GAP / 2; y < H + GAP; y += GAP) for (let x = GAP / 2; x < W + GAP; x += GAP)
        dots.push({ x, y, d: Math.hypot(x - cx, y - cy) / far * .75 + Math.random() * .25 }); // outward from the name, a little ragged
      // one dot drawn once, then stamped at each size: far lighter than drawing thousands of circles every frame
      const spr = document.createElement("canvas"), S = Math.ceil(R0 * 2 * dpr); spr.width = spr.height = S;
      const sg = spr.getContext("2d"); sg.fillStyle = "#ebebe9"; sg.beginPath(); sg.arc(S / 2, S / 2, S / 2, 0, Math.PI * 2); sg.fill();
      const draw = p => {
        g.clearRect(0, 0, W, H);
        for (const o of dots) {
          const q = Math.min(1, Math.max(0, (p - o.d * .62) / .38)); if (q >= 1) continue;
          const r = R0 * (1 - q * q * (3 - 2 * q)); if (r > .3) g.drawImage(spr, o.x - r, o.y - r, r * 2, r * 2);
        }
      };
      draw(0);
      // the page takes over underneath: the hero name shows instantly, the intro itself goes away behind the pixels
      if (hand) { hand.style.zIndex = 266; document.body.append(hand); }
      const logo = el.querySelector(".intro__logo"); if (logo) { logo.style.zIndex = 266; document.body.append(logo); }
      document.documentElement.classList.add("handoff"); document.documentElement.classList.remove("intro-on"); done();
      cancelAnimationFrame(raf); el.remove();
      const t0 = performance.now(), dur = 1250;
      (function step(now) {
        const p = Math.min(1, (now - t0) / dur); draw(p);
        const fade = Math.max(0, 1 - Math.max(0, p - .35) / .5);
        if (hand) hand.style.opacity = fade;              // the solid name gives way to the pixel name
        if (logo) logo.style.opacity = fade;              // and the intro logo to the live 3D one beneath it
        if (p < 1) return requestAnimationFrame(step);
        cv.remove(); hand?.remove(); logo?.remove();
        document.documentElement.classList.remove("intro-logo", "intro-logo-in"); // the logo was the page's own all along
        setTimeout(() => document.documentElement.classList.remove("handoff"), 400);
      })(t0);
    }
    const deck = el.querySelector(".intro__deck");
    deck.addEventListener("click", () => go(true));
    deck.addEventListener("pointerup", e => { if (e.pointerType !== "mouse") go(true); });
    deck.addEventListener("touchend", e => { e.preventDefault(); go(true); }, { passive: false });
    el.querySelector(".intro__skip").addEventListener("click", () => {
      started = true; el.classList.add("out"); document.documentElement.classList.remove("intro-on"); done();
      setTimeout(() => { cancelAnimationFrame(raf); el.remove(); }, 800);
    });
    addEventListener("keydown", function key(e) { if (!started && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); go(true); removeEventListener("keydown", key); } });
  };
  if (document.body) build(); else addEventListener("DOMContentLoaded", build);
})();
