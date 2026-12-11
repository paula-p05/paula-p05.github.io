/* Light pixels: a quiet ornament for the open project card. A loose grid of small, pale, round pixels sits in the top-right
   corner; each one slowly fades in and out on its own, so the corner gently shimmers without anything moving around.
   It is very light on purpose, and it fades away as soon as the reader scrolls or opens Read more. */
(() => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const dpr = Math.min(2, devicePixelRatio || 1);

  function field(cv) {
    const g = cv.getContext("2d");
    let W = 0, H = 0, raf = 0, on = false, dots = [];
    const GAP = 16, R = 3.2;
    const size = () => {
      W = cv.offsetWidth; H = cv.offsetHeight; cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
      dots = [];
      const reach = Math.min(W * .42, 190);
      for (let y = GAP / 2; y < H; y += GAP) for (let x = W - GAP / 2; x > 0; x -= GAP) {
        const d = Math.hypot(W - x, y) / reach;                 // distance from the corner, 0..1
        if (d > 1 || Math.random() > (1 - d) * .9) continue;    // thinner the further from the corner
        dots.push({ x, y, ph: Math.random() * Math.PI * 2, sp: .25 + Math.random() * .45, a: (1 - d) * .55 });
      }
    };
    function draw(ts) {
      raf = on ? requestAnimationFrame(draw) : 0;
      if (!W) return;
      const t = ts / 1000;
      g.clearRect(0, 0, W, H);
      for (const p of dots) {
        const a = p.a * (.5 + .5 * Math.sin(t * p.sp + p.ph)) ** 2;
        if (a < .02) continue;
        g.beginPath(); g.arc(p.x, p.y, R, 0, Math.PI * 2);
        g.fillStyle = `rgba(185,185,192,${a.toFixed(3)})`; g.fill();
      }
    }
    return {
      start() { if (on) return; on = true; size(); raf = requestAnimationFrame(draw); },
      stop() { on = false; cancelAnimationFrame(raf); raf = 0; g.clearRect(0, 0, cv.width, cv.height); },
      size
    };
  }

  /* open project card: sits over the text column */
  const sheet = document.querySelector(".sheet"), info = document.querySelector(".sheet__info"), wrap = document.getElementById("sheetWrap");
  if (sheet && info && wrap) {
    const cv = document.createElement("canvas"); cv.className = "pix"; cv.setAttribute("aria-hidden", "true"); sheet.append(cv);
    const place = () => Object.assign(cv.style, { left: info.offsetLeft + "px", top: info.offsetTop + "px", width: info.offsetWidth + "px", height: Math.min(info.offsetHeight, 200) + "px" });
    const f = field(cv);
    const sync = () => { if (wrap.classList.contains("open") && getComputedStyle(info).display !== "none") { place(); f.start(); } else f.stop(); };
    new MutationObserver(sync).observe(wrap, { attributes: true, attributeFilter: ["class"] });
    // fades away as soon as the reader scrolls into the text or opens Read more
    const quiet = () => cv.classList.toggle("is-quiet", info.scrollTop > 8 || sheet.scrollTop > 8 || !document.getElementById("sheetMore").hidden);
    info.addEventListener("scroll", quiet, { passive: true }); sheet.addEventListener("scroll", quiet, { passive: true });
    new MutationObserver(quiet).observe(document.getElementById("sheetMore"), { attributes: true, attributeFilter: ["hidden"] });
    new ResizeObserver(() => { if (wrap.classList.contains("open")) { place(); f.size(); } }).observe(info);
  }
})();
