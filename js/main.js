/* Shared interactions for every page */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* split text into letters */
  $$("[data-split]").forEach(el => {
    const txt = el.textContent; el.textContent = ""; el.setAttribute("aria-label", txt);
    // letters are grouped per word so a line can only break between words
    let word = null;
    [...txt].forEach((c, i) => {
      const s = document.createElement("span");
      s.className = c === " " ? "sp" : "ch"; s.textContent = c === " " ? "" : c;
      s.style.setProperty("--i", i); s.setAttribute("aria-hidden", "true");
      if (c === " ") { el.appendChild(s); word = null; return; }
      if (!word) { word = document.createElement("span"); word.className = "word"; el.appendChild(word); }
      word.appendChild(s);
    });
  });

  /* intro */
  const unload = () => requestAnimationFrame(() => setTimeout(() => document.body.classList.remove("load"), 60));
  if (window.__introPending) addEventListener("intro:done", unload, { once: true }); else unload();

  /* custom cursor */
  const cur = $(".cursor");
  let mx = innerWidth / 2, my = innerHeight / 2, cx = mx, cy = my;
  addEventListener("pointermove", e => { mx = e.clientX; my = e.clientY; if (cur && !cur.classList.contains("is-on")) { cx = mx; cy = my; cur.classList.add("is-on"); } }, { passive: true }); // hidden until the mouse first moves
  // the star cursor runs whenever a mouse is in use (checked live), and only then is the normal pointer hidden
  const mqFine = matchMedia("(hover: hover) and (pointer: fine)");
  const syncCursor = () => document.documentElement.classList.toggle("has-cursor", !!cur && mqFine.matches);
  syncCursor(); mqFine.addEventListener?.("change", syncCursor);
  if (cur) {
    (function loop() { cx += (mx - cx) * .2; cy += (my - cy) * .2; cur.style.transform = `translate(${cx}px, ${cy}px)`; requestAnimationFrame(loop); })();
    document.addEventListener("pointerover", e => {
      const t = e.target.closest("[data-cursor], .card, .next");
      cur.classList.toggle("is-big", !!t && !t.matches("[data-drag]"));
      cur.classList.toggle("is-drag", !!t && t.matches("[data-drag]"));
      cur.classList.toggle("is-link", !t && !!e.target.closest("a, button"));
      if (t) cur.querySelector("span").textContent = t.dataset.cursor || "View";
    });
  }

  /* cursor trail: little symbols that fall away as you move; a click bursts them */
  const trail = $(".trail");
  const GLYPHS = ["✦", "✧", "✳", "✴", "※", "✕", "◇", "+", "⁂", "✶"];
  const spawn = (x, y, burst) => {
    const s = document.createElement("span");
    s.textContent = GLYPHS[Math.random() * GLYPHS.length | 0];
    const a = burst ? Math.random() * 6.283 : 0, d = burst ? 40 + Math.random() * 70 : 0;
    s.style.cssText = `left:${x}px;top:${y}px;--dx:${burst ? Math.cos(a) * d : (Math.random() - .5) * 30}px;--dy:${burst ? Math.sin(a) * d : 20 + Math.random() * 40}px;--rot:${(Math.random() - .5) * 360}deg;--sz:${10 + Math.random() * 14}px`;
    s.addEventListener("animationend", () => s.remove());
    trail.appendChild(s);
  };
  // (trail switched off: the moving background is busy enough)

  /* magnetic buttons: pills and round buttons lean towards the cursor */
  if (fine) $$(".pill, .round, .nav__links a").forEach(b => {
    b.classList.add("magnet");
    b.addEventListener("pointermove", e => {
      const r = b.getBoundingClientRect();
      b.style.translate = `${(e.clientX - r.left - r.width / 2) * .3}px ${(e.clientY - r.top - r.height / 2) * .4}px`;
    });
    b.addEventListener("pointerleave", () => b.style.translate = "");
  });

  /* onScreen(el): true while el is on (or near) the screen. Per-frame loops skip their work otherwise. */
  const onScreen = el => { const s = { on: true }; if (el && 'IntersectionObserver' in window) new IntersectionObserver(([e]) => { s.on = e.isIntersecting; }, { rootMargin: "200px 0px" }).observe(el); return () => s.on; };

  /* staggered headings drift sideways as you scroll.
     Layout is measured once (and on resize / font load), so a scroll frame only writes transforms. */
  const drifters = $$("[data-drift]");
  const coarseDrift = matchMedia("(pointer: coarse)").matches;
  if (drifters.length && !reduce && !coarseDrift) {
    const items = drifters.map(l => ({ l, d: +l.dataset.drift, top: 0, h: 0, max: Infinity }));
    const pageTop = el => { let y = 0; for (let n = el; n; n = n.offsetParent) y += n.offsetTop; return y; };
    let raf = 0;
    const draw = () => {
      raf = 0;
      const y = scrollY, vh = innerHeight, amp = Math.min(90, innerWidth * .06);   // smaller on phones
      items.forEach(it => {
        const top = it.top - y; if (top + it.h < -200 || top > vh + 200) return;
        const p = Math.max(-.5, Math.min(.5, (top + it.h / 2) / vh - .5));
        // only ever slide right of the line's own spot, so nothing runs off the left edge
        const tx = Math.min(it.max, (.5 - p * it.d) * amp);
        it.l.style.transform = `translate3d(${tx.toFixed(1)}px,0,0)`;
      });
    };
    const measure = () => {
      items.forEach(it => it.l.style.transform = "");
      items.forEach(it => {
        const l = it.l, r = l.getBoundingClientRect();
        it.top = pageTop(l); it.h = l.offsetHeight; it.max = Infinity;
        // never slide into the text beside the heading (e.g. "Hover to turn · click to open")
        const head = l.closest(".section__head");
        if (head) for (const o of head.children) { if (o.contains(l)) continue; const b = o.getBoundingClientRect();
          if (b.width && b.top < r.bottom && b.bottom > r.top && b.left > r.right - 40) it.max = Math.min(it.max, Math.max(0, b.left - r.right - 24)); }
      });
      draw();
    };
    addEventListener("scroll", () => { if (!raf) raf = requestAnimationFrame(draw); }, { passive: true });
    addEventListener("resize", measure);
    document.fonts?.ready.then(measure);
    addEventListener("load", measure);
    measure();
  } else if (drifters.length && !reduce) {
    /* phones: a scroll-linked drift trails behind the finger, so each heading glides into place by itself
       when it comes into view (a CSS transition the browser runs on its own) and resets once it leaves */
    const amp = Math.round(Math.min(70, innerWidth * .16));
    drifters.forEach(l => l.style.setProperty("--from", `${+l.dataset.drift > 0 ? amp : -amp}px`));
    const heads = [...new Set(drifters.map(l => l.parentElement))];
    const dio = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle("drift-in", e.isIntersecting)), { threshold: .3 });
    heads.forEach(h => { h.classList.add("drift-touch"); dio.observe(h); });
  }

  /* nav: hide on scroll down, solid after hero */
  const nav = $(".nav"); let lastY = scrollY;
  addEventListener("scroll", () => {
    const y = scrollY;
    nav?.classList.toggle("is-solid", y > 60);
    nav?.classList.toggle("is-hidden", y > lastY && y > 400);
    lastY = y;
  }, { passive: true });

  /* reveals */
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: .18 });
  window.__reveal = el => io.observe(el);
  $$(".reveal, .poster, .concept__big").forEach(el => io.observe(el));

  /* hero logo tilt */
  const logo = $(".hero__logo");
  if (logo && fine) addEventListener("pointermove", e => {
    const x = e.clientX / innerWidth - .5, y = e.clientY / innerHeight - .5;
    logo.style.setProperty("--ry", `${x * 22}deg`); logo.style.setProperty("--rx", `${-y * 16}deg`);
  }, { passive: true });

  /* ───── MY WORK cards ───── */
  if (!fine) { const h = $(".section__head > .mono"); if (h) h.textContent = matchMedia("(pointer: coarse)").matches && innerWidth <= 800 ? "Swipe the top card \u00b7 tap to open" : "Swipe \u2192 \u00b7 tap a card to turn it"; }
  const deck = $("#cards");
  if (deck && window.PROJECTS) {
    // three copies of the deck side by side; the scroll position is quietly re-centred so the row never ends
    const N = PROJECTS.length;
    [...PROJECTS, ...PROJECTS, ...PROJECTS].forEach((p, k) => {
      const i = k % N;
      const a = document.createElement("a");
      a.className = "card"; a.href = `#${p.id}`; a.dataset.index = i; a.style.setProperty("--i", i);
      if (k < N || k >= 2 * N) { a.dataset.clone = "1"; a.setAttribute("aria-hidden", "true"); a.tabIndex = -1; }
      a.style.setProperty("--deal", `${(i - 2) * 4}deg`); a.dataset.cursor = "Open";
      // phones and tablets: every card shows its logo side; a tap opens the project
      a.innerHTML = `
        <div class="card__inner">
          <div class="card__face card__back">
            <div class="card__back-art"></div>
            <img class="card__back-logo" src="assets/img/logo-cut.png" alt="">
            <span class="card__back-num">${String(i + 1).padStart(2, "0")}</span>
            <span class="card__back-mark">Portfolio ✦</span>
            <div class="card__holo"></div><div class="card__glare"></div>
          </div>
          <div class="card__face card__front">
            <div class="card__img">${p.brief ? `<span class="card__brief mono">Uni brief</span>` : ""}${p.year ? `<span class="card__no mono">${p.year}</span>` : ""}${p.thumb ? `<img src="${(!fine && /\.gif$/.test(p.thumb) && p.media?.find(m => m.thumbImg) ? p.media.find(m => m.thumbImg).thumbImg : p.thumb).replace(/^assets\/img\/(?!.*\.gif$)/, "assets/img/thumbs/")}" decoding="async" alt="" loading="lazy">` : `<span class="card__type">${p.title.replace(/([a-z])([A-Z])/g, "$1<br>$2")}</span>`}</div>
            <div class="card__title"><h3>${p.title}</h3><p>${p.line}</p></div>
            <div class="card__bar"><span>${p.tag}</span><span class="orb"></span></div>
            <div class="card__holo"></div><div class="card__glare"></div>
          </div>
        </div>`;
      deck.appendChild(a);

      const set = (k, v) => a.style.setProperty(k, v);
      // hover flips for a real mouse, checked on each event (not once at load, which a touchscreen laptop or a resized window can get wrong)
      a.addEventListener("pointerenter", e => { if (e.pointerType !== "mouse") return; deck.classList.add("has-hover"); a.classList.add("is-hover"); });
      // tilt and shine ease slowly after the pointer, like the About card
      const tl = { rx: 0, ry: 0, gx: 50, gy: 50, trx: 0, try: 0, tgx: 50, tgy: 50, on: false };
      const glide = () => {
        if (!a.classList.contains("is-hover")) { tl.trx = tl.try = 0; }
        tl.rx += (tl.trx - tl.rx) * .06; tl.ry += (tl.try - tl.ry) * .06; tl.gx += (tl.tgx - tl.gx) * .04; tl.gy += (tl.tgy - tl.gy) * .04;
        set("--rx", `${tl.rx}deg`); set("--ry", `${tl.ry}deg`); set("--gx", `${tl.gx}%`); set("--gy", `${tl.gy}%`);
        const still = Math.abs(tl.trx - tl.rx) + Math.abs(tl.try - tl.ry) + Math.abs(tl.tgx - tl.gx) + Math.abs(tl.tgy - tl.gy) < .05;
        if (still) tl.on = false; else requestAnimationFrame(glide);
      };
      const kick = () => { if (!tl.on) { tl.on = true; requestAnimationFrame(glide); } };
      a.addEventListener("pointerleave", () => {
        a.classList.remove("is-hover"); deck.classList.remove("has-hover");
        tl.trx = tl.try = 0; kick();
      });
      a.addEventListener("pointermove", e => {
        if (e.pointerType !== "mouse") return;
        if (!a.classList.contains("is-hover")) { deck.classList.add("has-hover"); a.classList.add("is-hover"); } // e.g. a card slid under a still mouse
        const r = a.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        tl.try = (x - .5) * -22; tl.trx = (y - .5) * 16; tl.tgx = x * 100; tl.tgy = y * 100; kick();
        set("--hx", `${20 + x * 60}%`); set("--hy", `${20 + y * 60}%`);
      });
      // click opens the big card; on touch, the first tap flips, the second opens
      a.addEventListener("click", e => {
        e.preventDefault();
        window.openProject?.(i, a);
      });
    });
    /* endless carousel: the row is a track that slides (no native scrolling, so it never jumps).
       Three copies of the deck sit side by side; when the track passes a copy's width it is shifted back by exactly
       one copy, which looks identical. Trackpad sideways swipe, drag, touch swipe and the arrows all move it,
       and when nobody is touching it, it drifts slowly on its own. */
    const cards = deck.children, setW = () => cards[N].offsetLeft - cards[0].offsetLeft;
    const step = () => cards[1].offsetLeft - cards[0].offsetLeft;
    let x = 0, target = 0, idleAt = 0, hovering = false, dragging = null, moved = 0;
    let setWc = 0; const wrapX = () => { const w = setWc || (setWc = setW()); if (!w) return; if (x > -w * .5) { x -= w; target -= w; } else if (x < -w * 1.5) { x += w; target += w; } };
    /* phones and tablets: the row scrolls natively (the finger's own momentum, never fights the page scroll);
       the middle copy is shown, and the scroll position is shifted by one copy when it drifts too far */
    const native = matchMedia("(pointer: coarse)").matches;
    if (native) deck.classList.add("cards--native");
    // phones: one pile of cards instead of the row; flick the top card away to see the next, a tap opens it
    const stack = native && innerWidth <= 800;
    if (stack) { deck.classList.remove("cards--native"); deck.classList.add("cards--stack"); }
    let nSet = -1, nUserAt = 0, nTouch = false, nDx = 0, lastDx = "", flipped = null;
    const nRail = () => native && !stack && innerWidth <= 800;
    const centre = () => { if (stack) return; setWc = setW();
      if (nRail()) { deck.style.removeProperty("--tx"); nSet = deck.scrollLeft = setWc; return; }
      x = target = -setWc; deck.style.setProperty("--tx", x + "px"); };
    if (native) {
      deck.addEventListener("touchstart", () => { nTouch = true; nUserAt = performance.now(); }, { passive: true });
      addEventListener("touchend", () => { nTouch = false; nUserAt = performance.now(); }, { passive: true });
      addEventListener("touchcancel", () => { nTouch = false; nUserAt = performance.now(); }, { passive: true });
      deck.addEventListener("scroll", () => { if (Math.abs(deck.scrollLeft - nSet) > 1.5) nUserAt = performance.now(); }, { passive: true });
    }
    requestAnimationFrame(centre); addEventListener("load", centre); addEventListener("resize", centre);
    const touchNow = () => { idleAt = performance.now() + 3500; };
    const deckSeen = onScreen(deck); let lastTx = "";
    (function run(now) {
      if (stack) return;
      requestAnimationFrame(run);
      if (!deckSeen() && !dragging) { if (flipped) { flipped.classList.remove("is-flipped"); flipped = null; } return; }   // off screen: nothing to move
      if (nRail()) {
        // the finger scrolls the row natively; the slow drift slides the cards themselves (a transform), so it never
        // depends on the browser accepting scroll changes
        const w = setWc || (setWc = setW());
        if (!nTouch && now - nUserAt > 250 && w) { const sl = deck.scrollLeft; if (sl < w * .5 || sl > w * 1.5) nSet = deck.scrollLeft = sl + (sl < w * .5 ? w : -w); }
        const sheetOpen = document.getElementById("sheetWrap")?.classList.contains("open");
        if (!nTouch && now - nUserAt > 2500 && !flipped && !sheetOpen && !reduce && w) {
          nDx -= .35; if (nDx <= -w) nDx += w;
          const v = nDx.toFixed(1) + "px"; if (v !== lastDx) { lastDx = v; deck.style.setProperty("--dx", v); }
        }
        return;
      }
      const sheetOpen = document.getElementById("sheetWrap")?.classList.contains("open");
      if (!dragging && !hovering && !sheetOpen && now > idleAt && !reduce) target -= .35; // gentle drift
      x += (target - x) * (dragging ? .5 : .12);
      wrapX(); const nx = x.toFixed(2) + "px"; if (nx !== lastTx) { lastTx = nx; deck.style.setProperty("--tx", nx); }
    })(0);
    deck.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") hovering = true; });
    deck.addEventListener("pointerleave", () => { hovering = false; });
    /* flip back: a card only stays turned while the mouse is really over it. Browsers don't always report the mouse
       leaving (cards sliding under a still mouse, page scroll, the window losing focus, a project opening on top),
       so this checks the real mouse position and turns any card back that is no longer under it */
    let px = -1, py = -1;
    addEventListener("pointermove", e => { if (e.pointerType === "mouse") { px = e.clientX; py = e.clientY; } }, { passive: true });
    const unflip = c => { c.classList.remove("is-hover"); c.style.setProperty("--rx", "0deg"); c.style.setProperty("--ry", "0deg"); };
    const syncHover = () => {
      const on = deck.querySelectorAll(".card.is-hover"); if (!on.length) return;
      const sheetOpen = document.getElementById("sheetWrap")?.classList.contains("open");
      on.forEach(c => {
        const r = c.getBoundingClientRect(), inside = px >= r.left && px <= r.right && py >= r.top - 24 && py <= r.bottom + 24; // a little slack for the lift
        if (sheetOpen || !inside) unflip(c);
      });
      if (!deck.querySelector(".card.is-hover")) { deck.classList.remove("has-hover"); hovering = false; }
    };
    (function watch() { if (px >= 0) syncHover(); requestAnimationFrame(watch); })();
    const clearAll = () => { px = py = -1; syncHover(); };
    addEventListener("blur", clearAll); document.documentElement.addEventListener("mouseleave", clearAll);
    const isRail = () => innerWidth <= 800; // desktop shows a 4 + 3 grid instead
    deck.addEventListener("wheel", e => {
      if (!isRail()) return;
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) && !e.shiftKey) return;   // vertical wheel still scrolls the page
      e.preventDefault(); target -= (e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX); touchNow();
    }, { passive: false });
    deck.addEventListener("pointerdown", e => { if (e.button || !isRail()) return; dragging = { x: e.clientX, y: e.clientY, t: target, axis: null, at: performance.now(), card: e.target.closest(".card") }; moved = 0; touchNow(); });
    addEventListener("pointermove", e => {
      if (!dragging) return;
      const dx = e.clientX - dragging.x, dy = e.clientY - dragging.y;
      if (!dragging.axis && Math.hypot(dx, dy) > 12) dragging.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      if (dragging.axis === "x" && !nRail()) { target = dragging.t + dx; moved = Math.abs(dx); touchNow(); }
    });
    /* a real finger tap opens the card straight from pointerup (a small wobble is still a tap), so taps never get
       lost to the browser's own scroll handling; the click that may follow is then ignored */
    let tapOpenedAt = 0;
    const endDrag = e => {
      if (!dragging) return;
      const d = dragging; dragging = null; touchNow(); setTimeout(() => { moved = 0; }, 0);
      if (e?.type === "pointerup" && e.pointerType !== "mouse" && !d.axis && d.card && performance.now() - d.at < 700) {
        tapOpenedAt = performance.now();
        if (!stack && !d.card.classList.contains("is-flipped")) {   // first tap turns the card over, a second tap opens it
          flipped?.classList.remove("is-flipped"); d.card.classList.add("is-flipped"); flipped = d.card; nUserAt = performance.now(); return;
        }
        const i = [...cards].indexOf(d.card) % N;
        window.openProject?.(i, d.card);
      }
    };
    addEventListener("pointerup", endDrag); addEventListener("pointercancel", endDrag);
    deck.addEventListener("click", e => {
      if (moved > 12 || performance.now() - tapOpenedAt < 800) { e.preventDefault(); e.stopPropagation(); } // a drag is not a tap; a tap already opened
    }, true);
    deck.addEventListener("dragstart", e => e.preventDefault());
    window.__rail = dir => { if (nRail()) { if (flipped) { flipped.classList.remove("is-flipped"); flipped = null; } deck.scrollBy({ left: dir * step(), behavior: "smooth" }); nUserAt = performance.now(); return; } target = Math.round(target / step()) * step() - dir * step(); touchNow(); };
    const dio = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { deck.classList.add("in"); setTimeout(() => { deck.classList.add("settled"); }, 1400); dio.disconnect(); }
    }), { threshold: .25 });
    if (stack) {
      dio.disconnect(); deck.classList.add("in", "settled");
      const order = [...cards].filter(c => !c.dataset.clone);   // order[0] is the top card
      const count = document.createElement("div"); count.className = "pile-count mono"; deck.after(count);
      const layout = () => {
        order.forEach((c, k) => {
          c.style.zIndex = 30 - k; c.style.setProperty("--pk", Math.min(k, 4));
          c.classList.toggle("is-top", k === 0); c.classList.toggle("is-flipped", k === 0);
          c.classList.toggle("is-deep", k > 3);
        });
        count.textContent = `${String(+order[0].dataset.index + 1).padStart(2, "0")} / ${String(N).padStart(2, "0")}`;
      };
      layout();
      let p = null;
      deck.addEventListener("touchstart", e => {
        const c = e.target.closest(".card"); if (c !== order[0] || p) return;
        p = { c, x: e.touches[0].clientX, y: e.touches[0].clientY, dx: 0, axis: null, t: performance.now() }; c.classList.add("is-drag");
      }, { passive: true });
      deck.addEventListener("touchmove", e => {
        if (!p) return;
        const dx = e.touches[0].clientX - p.x, dy = e.touches[0].clientY - p.y;
        if (!p.axis && Math.hypot(dx, dy) > 8) p.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
        if (p.axis === "x") { p.dx = dx; p.c.style.setProperty("--dragx", `${dx}px`); p.c.style.setProperty("--dragr", `${dx * .06}deg`); }
      }, { passive: true });
      const release = () => {
        if (!p) return; const { c, dx, t } = p; p = null; c.classList.remove("is-drag");
        const fast = Math.abs(dx) > 30 && Math.abs(dx) / (performance.now() - t) > .5;
        c.style.removeProperty("--dragx"); c.style.removeProperty("--dragr");
        if (Math.abs(dx) < 90 && !fast) return;                  // not far enough: springs back
        c.style.setProperty("--dir", dx > 0 ? 1 : -1); c.classList.add("is-thrown");
        order.push(order.shift()); layout();                      // the next card turns over at once
        setTimeout(() => c.classList.remove("is-thrown"), 420);   // then the thrown card slides back under the pile
      };
      addEventListener("touchend", release, { passive: true }); addEventListener("touchcancel", release, { passive: true });
    } else dio.observe(deck);
  }

  /* sparkles behind cards */
  const sc = $(".work__sparkles");
  if (sc && !reduce) {
    const ctx = sc.getContext("2d"); let W, H, dots;
    const size = () => { W = sc.width = sc.offsetWidth * devicePixelRatio; H = sc.height = sc.offsetHeight * devicePixelRatio;
      dots = Array.from({ length: 70 }, () => ({ x: Math.random() * W, y: Math.random() * H, r: (Math.random() * 1.6 + .4) * devicePixelRatio, v: Math.random() * .3 + .08, p: Math.random() * 6.28 })); };
    size(); addEventListener("resize", size);
    let seen = false; new IntersectionObserver(([e]) => { seen = e.isIntersecting; }).observe(sc);
    (function draw(t) {
      requestAnimationFrame(draw); if (!seen || document.documentElement.classList.contains("intro-on")) return;   // only while the sparkles are on screen
      ctx.clearRect(0, 0, W, H);
      for (const d of dots) { d.y -= d.v; if (d.y < 0) d.y = H; const a = .35 + .45 * Math.sin(t / 700 + d.p);
        ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 7); ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.fill(); }
    })(0);
  }

  /* marquee — speeds up and skews with scroll velocity */
  const track = $(".marquee__track"), mq = $(".marquee"); const coarseMq = matchMedia("(pointer: coarse)").matches;
  if (track) {
    let x = 0, vel = 0, prev = scrollY, w = 0, sk = "";
    const measureW = () => { w = track.scrollWidth / 2; };
    measureW(); addEventListener("resize", measureW); addEventListener("load", measureW); document.fonts?.ready.then(measureW);
    const seen = onScreen(mq);
    (function run() {
      requestAnimationFrame(run);
      const d = scrollY - prev; prev = scrollY; vel += ((coarseMq ? 0 : d) - vel) * .1;   // phones: no scroll-linked speed-up or skew
      if (!seen()) return;
      x -= 1 + Math.abs(vel) * .6; if (w && -x > w) x += w;
      track.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`;
      const s = Math.max(-4, Math.min(4, vel * .15)).toFixed(2); if (s !== sk) { sk = s; mq.style.setProperty("--skew", `${s}deg`); }
    })();
  }

  /* contact letters push away from the cursor */
  $$("[data-warp]").forEach(el => {
    const chs = $$(".ch", el);
    if (!fine) return;
    addEventListener("pointermove", e => {
      chs.forEach(c => {
        const r = c.getBoundingClientRect(); const dx = r.left + r.width / 2 - e.clientX, dy = r.top + r.height / 2 - e.clientY;
        const dist = Math.hypot(dx, dy), f = Math.max(0, 1 - dist / 260);
        c.style.transform = f ? `translate(${dx / dist * f * 26}px, ${dy / dist * f * 26}px) scaleY(${1 + f * .25})` : "";
      });
    }, { passive: true });
  });

  /* copy email */
  const toast = $(".toast");
  $$("[data-copy]").forEach(b => b.addEventListener("click", () => {
    navigator.clipboard?.writeText(b.dataset.copy);
    toast?.classList.add("show"); setTimeout(() => toast?.classList.remove("show"), 1800);
  }));

  /* page transition — chrome wipe */
  const wipe = $(".wipe");
  document.addEventListener("click", e => {
    const a = e.target.closest("a"); if (!a || !wipe) return;
    const url = new URL(a.href, location.href);
    if (a.target === "_blank" || url.origin !== location.origin || url.pathname.endsWith(".pdf") || (url.pathname === location.pathname && url.hash) || e.metaKey || e.ctrlKey) return;
    if (e.defaultPrevented) return;
    e.preventDefault(); wipe.classList.remove("in"); wipe.classList.add("out");
    setTimeout(() => location.href = a.href, 650);
  });
  addEventListener("pageshow", e => { if (e.persisted && wipe) { wipe.classList.remove("out"); wipe.classList.add("in"); } });
})();

/* card rail arrows (desktop): step one card at a time */
(() => {
  const rail = document.querySelector(".cards"); if (!rail) return;
  document.querySelectorAll("[data-rail]").forEach(b => b.addEventListener("click", () => {
    const c = rail.querySelector(".card"); const step = c ? c.getBoundingClientRect().width + 20 : 300;
    window.__rail?.(+b.dataset.rail); window.buzz?.(6);
  }));
})();

/* a card tag that is too long for its bar tightens its spacing, then its size, a little until it fits on one line */
(() => {
  const fit = () => document.querySelectorAll(".card__bar > span:first-child").forEach(s => {
    s.style.letterSpacing = ""; s.style.fontSize = "";
    if (s.scrollWidth <= s.clientWidth) return;
    s.style.letterSpacing = ".02em";
    for (let f = 8.5; s.scrollWidth > s.clientWidth && f >= 6.5; f -= .5) s.style.fontSize = f + "px";
  });
  addEventListener("load", fit); addEventListener("resize", fit); document.fonts?.ready.then(fit); setTimeout(fit, 600);
})();
