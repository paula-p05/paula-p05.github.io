/* Intro: a single card waits on graphite. Tap → chrome liquid swirls up, the portfolio cards
   spiral out of the centre, a silver flash, the name, and the site. About 4 s after the tap.
   Sound: one steady, deep bass chord held under the intro, with a soft bass hit on the flash (no bells, chimes or clicks).
   Haptics: light taps on Android (iOS Safari has no vibration API). Shown once per visit. */
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const force = /[?&]intro\b/.test(location.search);           // ?intro always plays it (to show or check it)
  const seen = !force && sessionStorage.getItem("introSeen");
  window.__introPending = force || !(seen || reduce);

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
      <button class="intro__deck" type="button" aria-label="Enter the portfolio">
        <span class="intro__card"><span class="intro__art"></span><img src="assets/img/logo-cut.png" alt=""><em class="mono">Portfolio ✦</em></span>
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
          // no vortex: the chrome just flows softly in place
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
      const sc = innerWidth < 800 ? .25 : .5;                       // the swirl is soft, so a lower resolution looks the same and runs lighter
      const size = () => { cv.width = innerWidth * sc; cv.height = innerHeight * sc; gl.viewport(0, 0, cv.width, cv.height); };
      size(); addEventListener("resize", size);
      (function frame(now) {
        raf = requestAnimationFrame(frame);
        k += (kTarget - k) * .045;
        gl.uniform2f(uR, cv.width, cv.height); gl.uniform1f(uT, (now - t0) / 1000); gl.uniform1f(uK, k);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      })(t0);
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
    /* the tapped card breaks into its own pixels, which fly to where the logo and name sit on the page and form them */
    const foil = new Image(); foil.src = "assets/img/foil-card.jpg";
    const mark = new Image(); mark.src = "assets/img/logo-cut.png";
    function shatter() {
      const W = innerWidth, H = innerHeight, phone = W < 800, STEP = phone ? 2.5 : 3;   // fine pixels, so the shapes read solid
      const card = el.querySelector(".intro__card").getBoundingClientRect();
      // 1. the card as an image: white border, foil art, logo in the middle
      const src = document.createElement("canvas"), sg = src.getContext("2d");
      src.width = Math.ceil(card.width); src.height = Math.ceil(card.height);
      sg.fillStyle = "#fbfbfa"; sg.fillRect(0, 0, src.width, src.height);
      const inset = 7, aw = src.width - inset * 2, ah = src.height - inset * 2;
      if (foil.naturalWidth) { const s = Math.max(aw / foil.naturalWidth, ah / foil.naturalHeight), fw = foil.naturalWidth * s, fh = foil.naturalHeight * s;
        sg.save(); sg.beginPath(); sg.rect(inset, inset, aw, ah); sg.clip(); sg.filter = "grayscale(1) brightness(1.1)";
        sg.drawImage(foil, inset + (aw - fw) / 2, inset + (ah - fh) / 2, fw, fh); sg.restore(); }
      if (mark.naturalWidth) { const mw = src.width * .64, mh = mw * mark.naturalHeight / mark.naturalWidth; sg.drawImage(mark, (src.width - mw) / 2, src.height * .48 - mh / 2, mw, mh); }
      const cd = sg.getImageData(0, 0, src.width, src.height).data;
      const parts = [];
      for (let y = STEP / 2; y < src.height; y += STEP) for (let x = STEP / 2; x < src.width; x += STEP) {
        const i = ((y | 0) * src.width + (x | 0)) * 4;
        parts.push({ x0: card.left + x, y0: card.top + y, c: (cd[i] + cd[i + 1] + cd[i + 2]) / 3 });
      }
      // 2. where they go: the page's own logo and name, drawn as a mask at their exact spots
      const m = document.createElement("canvas"), mg = m.getContext("2d"); m.width = W; m.height = H;
      const hero = document.querySelector(".hero__name");
      const logoBox = [...document.querySelectorAll(".hero__logo, .hero__stage")].map(e => e.getBoundingClientRect()).find(r => r.width > 0);
      if (logoBox && mark.naturalWidth) { const s = Math.min(logoBox.width / mark.naturalWidth, logoBox.height / mark.naturalHeight) * .78, lw = mark.naturalWidth * s, lh = mark.naturalHeight * s;
        mg.drawImage(mark, logoBox.left + (logoBox.width - lw) / 2, logoBox.top + (logoBox.height - lh) / 2, lw, lh); }
      if (hero) { const cs = getComputedStyle(hero); mg.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; mg.textAlign = "center"; mg.textBaseline = "middle"; mg.fillStyle = "#000";
        // measure the letters on a still copy (the page's own letters are mid-animation, shifted down), placed exactly over the name
        const hr = hero.getBoundingClientRect(), n = hero.cloneNode(true); n.removeAttribute("data-split"); n.className = "intro__hand";   // same styles as the real name that fades in n.querySelector(".hero__dots")?.remove();
        for (const k of ["fontFamily", "fontWeight", "fontSize", "letterSpacing", "lineHeight", "whiteSpace", "textAlign", "textTransform"]) n.style[k] = cs[k];
        Object.assign(n.style, { position: "fixed", left: hr.left + "px", top: hr.top + "px", width: hr.width + "px", margin: 0, visibility: "hidden", transform: "none" });
        n.querySelectorAll("*").forEach(c => { c.style.transform = "none"; c.style.translate = "none"; });
        document.body.append(n);
        const walk = document.createTreeWalker(n, NodeFilter.SHOW_TEXT), rg = document.createRange();
        for (let t; (t = walk.nextNode());) for (let i = 0; i < t.length; i++) { const ch = t.data[i]; if (!ch.trim()) continue;
          rg.setStart(t, i); rg.setEnd(t, i + 1); const r = rg.getBoundingClientRect(); if (r.width) mg.fillText(ch, r.left + r.width / 2, r.top + r.height / 2); }
        n.remove(); }
      const md = mg.getImageData(0, 0, W, H).data, goals = [];
      for (let y = STEP / 2; y < H; y += STEP) for (let x = STEP / 2; x < W; x += STEP) { const i = ((y | 0) * W + (x | 0)) * 4 + 3; if (md[i] > 110) { const nm = hero && y > (logoBox ? logoBox.bottom - 4 : 0); goals.push({ x, y, name: nm, c: nm ? 18 : Math.round(85 + (md[i - 3] + md[i - 2] + md[i - 1]) / 3 * .55) }); } }   // logo pixels take the logo's own shading
      if (!goals.length) return 0;
      // 3. pair them up left-to-right, so the pixels flow across rather than criss-crossing
      parts.sort((a, b) => a.x0 - b.x0 + (a.y0 - b.y0) * .15); goals.sort((a, b) => a.x - b.x + (a.y - b.y) * .15);
      // every pixel gets a goal and every goal gets a pixel, so the letters fill in completely
      const n = parts.length, G = goals.length, M = Math.min(Math.max(n, G), phone ? 7000 : 16000), cx0 = card.left + card.width / 2, all = [];
      for (let i = 0; i < M; i++) { const p = parts[Math.floor(i * n / M)], q = goals[Math.floor(i * G / M)];
        all.push({ x0: p.x0, y0: p.y0, c: p.c, x1: q.x, y1: q.y, c1: q.c, delay: Math.random() * 140 + Math.abs(p.x0 - cx0) / card.width * 80, bend: (Math.random() - .5) * 70 }); }
      // 4. fly
      const cv = document.createElement("canvas"), g = cv.getContext("2d"), dpr = Math.min(2, devicePixelRatio || 1);
      cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0); cv.className = "intro__shatter"; el.append(cv);
      const FLY = 1000, sz = STEP * 1.05, t0 = performance.now(), BLEND = FLY - 140;   // the real logo and name start fading in while the last pixels are still arriving
      el.querySelector(".intro__deck").style.visibility = "hidden";
      (function frame(now) {
        const t = now - t0; g.clearRect(0, 0, W, H);
        for (const p of all) {
          const u = Math.min(1, Math.max(0, (t - p.delay) / FLY)), e = u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
          const x = p.x0 + (p.x1 - p.x0) * e + Math.sin(e * Math.PI) * p.bend, y = p.y0 + (p.y1 - p.y0) * e;
          const c = Math.round(p.c + (p.c1 - p.c) * e), s = sz * (1 + Math.sin(e * Math.PI) * .35);
          g.fillStyle = `rgb(${c},${c},${c})`; g.fillRect(x - s / 2, y - s / 2, s, s);
        }
        const f = Math.min(1, Math.max(0, (t - BLEND) / 480)), fade = f * f * (3 - 2 * f); cv.style.opacity = 1 - fade;   // a quick, even crossfade to the real logo and name
        if (fade < 1) requestAnimationFrame(frame); else cv.remove();
      })(t0);
      return BLEND;                                             // the moment the real logo and name start to fade in
    }

    let started = false;
    function go(withSound) {
      if (started) return; started = true;
      scrollTo(0, 0);
      // the intro is silent (no sound at all)
      buzz([22, 35, 14, 35, 30]);
      el.classList.add("go", "shatter"); document.documentElement.classList.add("intro-shatter"); kTarget = .25;
      setTimeout(() => el.classList.add("flash"), 60);              // the room lightens as the card breaks apart
      let land = 0; try { land = shatter(); } catch (e) {}
      if (!land) { el.querySelector(".intro__deck").style.visibility = ""; el.classList.remove("shatter"); land = 650; }   // fallback: the card simply zooms away
      setTimeout(() => { showLogo(); buzz([60, 40, 110, 50, 35]); }, land);
      setTimeout(() => { showName(); buzz([14, 60, 14]); }, land);
      setTimeout(() => el.classList.add("settle"), land);          // the light evens out into one flat tone
      setTimeout(pixelOut, land + 1100);                            // long enough to see the logo and name together
    }

    /* seamless entry: the intro breaks into round pixels that shrink away, spreading out from the name, revealing the
       hero underneath. The name stays on top the whole time, exactly over the hero's own name, so it never jumps. */
    function pixelOut() {
      const cv = document.createElement("canvas"), g = cv.getContext("2d"), dpr = Math.min(2, devicePixelRatio || 1);
      const W = innerWidth, H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
      cv.className = "intro__pixels"; document.body.append(cv);
      const hand = el.querySelector(".intro__hand"), hr = hand?.getBoundingClientRect();
      const cx = hr ? hr.left + hr.width / 2 : W / 2, cy = hr ? hr.top + hr.height / 2 : H / 2;
      const GAP = W < 800 ? 10 : 13, R0 = GAP * .74, far = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy));
      const dots = [];
      for (let y = GAP / 2; y < H + GAP; y += GAP) for (let x = GAP / 2; x < W + GAP; x += GAP)
        dots.push({ x, y, d: Math.hypot(x - cx, y - cy) / far * .88 + Math.random() * .12 }); // outward from the name in one soft wave
      // one dot drawn once, then stamped at each size: far lighter than drawing thousands of circles every frame
      const spr = document.createElement("canvas"), S = Math.ceil(R0 * 2 * dpr); spr.width = spr.height = S;
      const sg = spr.getContext("2d"); sg.fillStyle = "#ebebe9"; sg.beginPath(); sg.arc(S / 2, S / 2, S / 2, 0, Math.PI * 2); sg.fill();
      const draw = p => {
        g.clearRect(0, 0, W, H);
        for (const o of dots) {
          const q = Math.min(1, Math.max(0, (p - o.d * .5) / .5)); if (q >= 1) continue;
          const e = q * q * (3 - 2 * q), r = R0 * (1 - e), z = 1 + e * .35;   // each pixel shrinks as it zooms outward
          if (r > .3) g.drawImage(spr, cx + (o.x - cx) * z - r, cy + (o.y - cy) * z - r, r * 2, r * 2);
        }
      };
      draw(0);
      // the page takes over underneath: the hero name shows instantly, the intro itself goes away behind the pixels
      if (hand) { hand.style.zIndex = 266; document.body.append(hand); }
      const logo = el.querySelector(".intro__logo"); if (logo) { logo.style.zIndex = 266; document.body.append(logo); }
      document.documentElement.classList.add("handoff"); document.documentElement.classList.remove("intro-on"); done();
      cancelAnimationFrame(raf); el.remove();
      const t0 = performance.now(), dur = 1900;
      (function step(now) {
        const p = Math.min(1, (now - t0) / dur); draw(p); cv.style.opacity = 1 - Math.max(0, p - .6) / .4;   // the last of the dots melt away instead of popping off
        const fade = Math.max(0, 1 - Math.max(0, p - .35) / .5);
        if (hand) hand.style.opacity = fade;              // the solid name gives way to the pixel name
        if (logo) logo.style.opacity = fade;              // and the intro logo to the live 3D one beneath it
        if (p < 1) return requestAnimationFrame(step);
        cv.remove(); hand?.remove(); logo?.remove();
        document.documentElement.classList.remove("intro-logo", "intro-logo-in"); // the logo was the page's own all along
        setTimeout(() => document.documentElement.classList.remove("handoff", "intro-shatter"), 400);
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
