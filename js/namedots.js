/* Pixel name: the big hero name in Drowner's flowing shapes, made of very fine round pixels (so fine they almost
   disappear, giving the letters a soft screen-printed texture). A slow liquid ripple shifts the letters between black
   and silver while black stays the main tone, so the name always reads clearly. Hovering a letter turns it fully
   chrome silver and lifts it. The real text stays in the page (see-through) for screen readers, selection, hover
   and the load animation: each letter's image follows its own span, so every existing letter motion carries over.
   Speed: each letter is drawn once as a dotted image (black and silver); every frame only stamps those images and
   one small, blurred ripple layer, so it stays smooth however fine the pixels are. */
(() => {
  const name = document.querySelector(".hero__name");
  if (!name || !document.createElement("canvas").getContext) return;
  const dpr = Math.min(3, devicePixelRatio || 1);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const cv = document.createElement("canvas"); cv.className = "hero__dots"; cv.setAttribute("aria-hidden", "true");
  const g = cv.getContext("2d");
  const layer = document.createElement("canvas"), lg = layer.getContext("2d");      // silver letters, masked by the ripple
  const wave = document.createElement("canvas"), wg = wave.getContext("2d");        // the ripple, at low resolution
  const WS = 10;                                                                    // one ripple sample per 10 css px
  let letters = [], raf = 0, visible = true, pressed = null;   // pressed: the letter a finger is on (phones)

  // a tile with one round pixel in it; repeated, it covers a letter in fine dots
  function dotPattern(ctx, cellPx, fill) {
    const t = document.createElement("canvas"); t.width = t.height = Math.max(2, Math.round(cellPx));
    const x = t.getContext("2d"), m = t.width / 2;
    x.beginPath(); x.arc(m, m, m * 1.18, 0, Math.PI * 2); x.fillStyle = fill; x.fill(); // slightly fuller than the tile, so letters stay dark
    return ctx.createPattern(t, "repeat");
  }

  function build() {
    const chars = [...name.querySelectorAll(".ch")]; if (!chars.length) return false;
    chars.forEach(c => { c.style.marginLeft = ""; });     // even spacing everywhere (set in the CSS)
    const cs = getComputedStyle(chars[0]), fs = parseFloat(cs.fontSize);
    const cellPx = Math.max(2, Math.round(Math.max(1.1, fs / 75) * dpr));          // pixel size in device pixels
    letters = chars.map(span => {
      const w = span.offsetWidth, h = span.offsetHeight, P = Math.ceil(fs * .12);   // padding so round tails aren't cut
      const make = paint => {
        const c = document.createElement("canvas"); c.width = Math.ceil((w + P * 2) * dpr); c.height = Math.ceil((h + P * 2) * dpr);
        const x = c.getContext("2d"); x.scale(dpr, dpr);
        x.font = `${cs.fontWeight} ${fs}px ${cs.fontFamily}`; x.textBaseline = "alphabetic";
        const m = x.measureText(span.textContent), asc = m.fontBoundingBoxAscent ?? fs * .8, desc = m.fontBoundingBoxDescent ?? fs * .2;
        x.fillStyle = "#000"; x.fillText(span.textContent, P + (w - m.width) / 2, P + (h - (asc + desc)) / 2 + asc);
        x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = "source-in"; paint(x, c); return c;
      };
      const black = make((x, c) => { x.fillStyle = dotPattern(x, cellPx, "#111"); x.fillRect(0, 0, c.width, c.height); });
      const silver = make((x, c) => {
        const gr = x.createLinearGradient(0, 0, 0, c.height);                       // chrome: bright top, dark band, light base
        gr.addColorStop(0, "#fbfbfd"); gr.addColorStop(.38, "#bdbdc4"); gr.addColorStop(.55, "#6e6e76"); gr.addColorStop(.8, "#d8d8dd"); gr.addColorStop(1, "#9c9ca3");
        x.fillStyle = gr; x.fillRect(0, 0, c.width, c.height);
        x.globalCompositeOperation = "destination-in"; x.fillStyle = dotPattern(x, cellPx, "#000"); x.fillRect(0, 0, c.width, c.height);
      });
      return { span, black, silver, P };
    });
    return true;
  }

  function size() {
    const r = cv.getBoundingClientRect();
    cv.width = layer.width = Math.round(r.width * dpr); cv.height = layer.height = Math.round(r.height * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0); lg.setTransform(dpr, 0, 0, dpr, 0, 0);
    wave.width = Math.ceil(r.width / WS); wave.height = Math.ceil(r.height / WS);
  }

  function draw(now) {
    raf = requestAnimationFrame(draw);
    if (!visible || document.documentElement.classList.contains("intro-on") || !letters.length || document.getElementById("sheetWrap")?.classList.contains("open")) return;
    const box = cv.getBoundingClientRect(), W = box.width, H = box.height, t = reduce ? 0 : now / 1000;

    // the name rests in plain black; only a letter you hover or press turns silver and shimmers
    g.clearRect(0, 0, W, H);
    const hot = [];
    for (const L of letters) {
      const r = L.span.getBoundingClientRect(), op = +getComputedStyle(L.span).opacity; if (op < .02) continue;
      const sx = r.width / L.span.offsetWidth || 1, sy = r.height / L.span.offsetHeight || 1;
      const x = r.left - box.left - L.P * sx, y = r.top - box.top - L.P * sy, w = L.black.width / dpr * sx, h = L.black.height / dpr * sy;
      g.globalAlpha = op; g.drawImage(L.black, x, y, w, h);
      if (L.span.matches(":hover") || L.span === pressed) hot.push([L, x, y, w, h, op]);
    }
    g.globalAlpha = 1;
    // a hovered letter: chrome, with bright bands of light gliding across it
    // (only that letter's own shape is swapped, never a box around it, so its neighbours stay whole)
    for (const [L, x, y, w, h, op] of hot) {
      lg.clearRect(0, 0, W, H); lg.globalCompositeOperation = "source-over"; lg.globalAlpha = 1;
      lg.drawImage(L.silver, x, y, w, h);
      lg.globalCompositeOperation = "source-atop";
      const s = (t * .35) % 1, gr = lg.createLinearGradient(x - w, y + h, x + w * 2, y);
      for (const [o, a] of [[s - .5, 0], [s - .44, .9], [s - .38, 0], [s - .02, 0], [s + .06, .75], [s + .14, 0]]) {
        if (o >= 0 && o <= 1) gr.addColorStop(o, `rgba(255,255,255,${a})`);
      }
      lg.fillStyle = gr; lg.fillRect(x, y, w, h);
      lg.globalCompositeOperation = "source-over";
      g.globalCompositeOperation = "destination-out"; g.globalAlpha = 1; g.drawImage(L.black, x, y, w, h);
      g.globalCompositeOperation = "source-over"; g.globalAlpha = op; g.drawImage(layer, 0, 0, W, H);
    }
    g.globalAlpha = 1;
  }

  function start() {
    if (!build()) return;
    name.append(cv); size(); name.classList.add("is-dots");
    name.addEventListener("pointerdown", e => { pressed = e.target.closest(".ch"); });
    addEventListener("pointerup", () => { setTimeout(() => { pressed = null; }, 600); });
    addEventListener("pointercancel", () => { pressed = null; });
    new ResizeObserver(() => { build(); size(); }).observe(name);
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(name);
    cancelAnimationFrame(raf); raf = requestAnimationFrame(draw);
  }
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => requestAnimationFrame(start));
})();
