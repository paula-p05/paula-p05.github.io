/* Big project card: flies out of the clicked card, flips between projects, Back bottom-left */
(() => {
  const P = window.PROJECTS; if (!P) return;
  const $ = id => document.getElementById(id);
  const wrap = $("sheetWrap"), sheet = $("sheet"), stage = $("sheetStage"), thumbs = $("sheetThumbs");
  const pad = n => String(n).padStart(2, "0");
  let cur = -1, media = 0, busy = false, logo3d = null;

  const posterHTML = `<div class="poster"><div class="poster__cream"></div>
    <div class="poster__steps"><div><span>Step 1</span><span>:</span><b>Prep.</b></div><div class="struck"><span>Step 2</span><span>:</span><b>Treat.</b></div><div><span>Step 3</span><span>:</span><b>Seal.</b></div></div>
    <div class="poster__tag"><small>Don’t look for concerns.</small><strong>Start with a base.</strong></div>
    <div class="poster__brand">The<br>Ordinary.</div></div>`;

  function showMedia(k) {
    const p = P[cur], m = p.media[k]; media = k;
    logo3d?.unmount();
    stage.className = "sheet__stage" + (m.poster ? " steel" : "");
    stage.innerHTML = `<span class="sheet__cap mono">${m.cap}</span>`;
    // phones size the picture box to the picture's own shape (clamped), so wide pictures leave no empty band
    const fitTo = im => { const set = () => im.naturalWidth && stage.style.setProperty("--ar", Math.max(.8, Math.min(1.9, im.naturalWidth / im.naturalHeight)).toFixed(3)); if (im.naturalWidth) set(); else im.addEventListener("load", set, { once: true }); };
    stage.style.setProperty("--ar", m.logo3d ? "1" : m.poster ? ".75" : "1.4");
    if (m.strike) {
      // the real poster, with the "Step 2 : Treat." row redrawn live so the strike-through can be animated
      stage.insertAdjacentHTML("beforeend", `<div class="ppx" title="Click to replay"><img src="${m.img}" alt="${m.cap}"><div class="ppx__cover"></div>
        <div class="ppx__row"><span class="ppx__s">Step<span class="ppx__n">2</span></span><span class="ppx__c">:</span><span class="ppx__w">Treat.</span></div>
        <svg class="ppx__line" viewBox="0 0 685 45" aria-hidden="true"><path d="M3 27 C 90 22, 170 25, 250 20 S 420 16, 520 15 S 640 11, 682 13"/></svg></div>`);
      fitTo(stage.querySelector(".ppx img"));
      const box = stage.querySelector(".ppx"), play = () => { box.classList.remove("go"); void box.offsetWidth; box.classList.add("go"); };
      setTimeout(play, sheet.classList.contains("ready") ? 250 : 900);
      box.addEventListener("click", play);
    } else if (m.img) {
      const img = new Image(); img.src = m.img; img.alt = m.cap; stage.appendChild(img);
      fitTo(img);
      img.addEventListener("click", () => stage.classList.toggle("zoom"));
    } else if (m.poster) stage.insertAdjacentHTML("beforeend", posterHTML);
    else if (m.logo3d) {
      const box = document.createElement("div"); box.className = "logo3d"; box.dataset.drag = ""; box.dataset.cursor = "Drag"; stage.appendChild(box);
      import("./logo3d.js?v=20261216m").then(mod => { logo3d = mod; if (P[cur].media[media] === m) mod.mount(box); })
        .catch(() => { box.innerHTML = `<img src="assets/img/logo-3q.jpg" alt="" style="width:100%;height:100%;object-fit:contain">`; });
    }
    [...thumbs.children].forEach((b, n) => b.classList.toggle("on", n === k));
  }

  /* headings decode from pixel glyphs when the read-more opens */
  function scramble(root) {
    const G = "▖▗▘▝▚▞█▓▒░";
    root.querySelectorAll("[data-scr]").forEach((h, k) => {
      const txt = h.dataset.txt || (h.dataset.txt = h.textContent); let f = 0;
      const tick = () => { const n = f / 18 * txt.length; h.textContent = [...txt].map((c, j) => j < n || c === " " ? c : G[(Math.random() * G.length) | 0]).join(""); if (f++ < 18) setTimeout(tick, 32); else h.textContent = txt; };
      setTimeout(tick, 90 * k);
    });
  }
  function fill(i) {
    cur = i; const p = P[i];
    $("sheetCount").innerHTML = `Case ${pad(i + 1)} / ${pad(P.length)}${p.year ? ` · ${p.year}` : ""}${p.brief ? ` <span class="brief">University brief</span>` : ""}`;
    $("sheetTitle").textContent = p.title;
    $("sheetLine").textContent = p.line;
    $("sheetSummary").textContent = p.summary;
    $("sheetTag").textContent = p.tag;
    $("sheetNum").textContent = `${pad(i + 1)} / ${pad(P.length)}`;
    const more = $("sheetMore"); more.hidden = true; more.innerHTML = (p.more || []).map(b =>
      b.kpis ? `<div class="kpis">${b.kpis.map(([h, l]) => `<div><span class="mono">${h}</span><ul>${l.map(x => `<li>${x}</li>`).join("")}</ul></div>`).join("")}</div>`
      :       b.runes ? `<ol class="runes">${b.runes.map(([src, n, t], k) => `<li><img src="${src}" alt="${n}" loading="lazy"><p><b>${n}</b><span class="mono">0${k + 1}</span> symbolises ${t}</p></li>`).join("")}</ol>`
      : b.jewels ? `<figure class="more__fig jewels">${b.jewels.map(s => `<img src="${s}" alt="" loading="lazy">`).join("")}<figcaption class="mono">${b.cap}</figcaption></figure>`
      : b.imgs ? `<div class="more__pair${b.fit ? " is-fit" : ""}" style="--n:${b.imgs.length}">${b.imgs.map(s => `<img src="${s}" alt="" loading="lazy">`).join("")}</div>`
      : b.img ? `<figure class="more__fig${b.small ? " is-small" : ""}${b.cut ? " is-cut" : ""}"><img src="${b.img}" alt="${b.cap}" loading="lazy"><figcaption class="mono">${b.cap}</figcaption></figure>`
      : `<div class="more__block">${b.h ? `<h4 data-scr>${b.h}</h4>` : ""}<p>${b.t}</p></div>`).join("");
    const rm = p.more ? `<button class="pill" id="sheetReadMore" aria-expanded="false">Read more +</button>` : "";
    $("sheetReport").innerHTML = p.report ? `<a class="pill pill--solid" href="${p.report}" target="_blank" rel="noopener">${p.reportLabel || "Full report"} <svg class="arr" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 9L9 3M4 3h5v5"/></svg></a>` : ""; $("sheetReport").insertAdjacentHTML("afterbegin", rm);
    $("sheetReadMore")?.addEventListener("click", e => { const open = more.hidden; more.hidden = !open; window.buzz?.(open ? [10, 25, 10] : 8); if (!open) { const inf = more.closest(".sheet__info"); if (inf.scrollHeight > inf.clientHeight + 2) inf.scrollTo({ top: 0, behavior: "smooth" }); else inf.scrollIntoView({ block: "nearest", behavior: "smooth" }); } e.currentTarget.textContent = open ? "Show less −" : "Read more +"; e.currentTarget.setAttribute("aria-expanded", open); if (open) { scramble(more); more.scrollIntoView({ block: "nearest", behavior: "smooth" }); } });;
    thumbs.innerHTML = p.media.length > 1 ? p.media.map((m, n) =>
      `<button aria-label="${m.cap}" data-k="${n}">${m.img ? `<img src="${m.thumbImg || m.img}" alt="">` : m.poster ? `<img src="assets/img/steel-door.jpg" alt="">` : `<img src="assets/img/logo-front.jpg" alt="">`}</button>`).join("") : "";
    sheet.classList.toggle("textonly", !p.media.length);
    sheet.classList.toggle("single", p.media.length === 1 && !!p.media[0].img); // one wide picture: the image box hugs it on phones
    if (p.media.length) showMedia(0); else { logo3d?.unmount(); stage.innerHTML = ""; }
  }
  thumbs.addEventListener("click", e => { const b = e.target.closest("button"); if (b) showMedia(+b.dataset.k); });

  /* FLIP: from a card's rect to the sheet's resting rect */
  function fromRect(r) {
    sheet.classList.remove("animating"); sheet.style.transform = "none";
    const s = sheet.getBoundingClientRect();
    sheet.style.transform = `translate(${r.left - s.left}px, ${r.top - s.top}px) scale(${r.width / s.width}, ${r.height / s.height})`;
  }

  window.openProject = (i, cardEl) => { window.buzz?.([12, 30, 18]);
    if (busy) return; busy = true;
    document.documentElement.classList.add("locked");
    fill(i); sheet.classList.remove("ready");
    wrap.classList.add("open"); wrap.setAttribute("aria-hidden", "false");
    fromRect((cardEl || cardFor(i)).getBoundingClientRect());
    sheet.getBoundingClientRect(); // reflow
    requestAnimationFrame(() => { sheet.classList.add("animating"); sheet.style.transform = "none"; });
    setTimeout(() => { sheet.classList.add("ready"); busy = false; }, 600);
    // its own history entry, so the phone's back gesture / browser Back closes the card instead of leaving the site
    if (history.state?.sheet) history.replaceState({ sheet: 1 }, "", `#${P[i].id}`);
    else history.pushState({ sheet: 1 }, "", `#${P[i].id}`);
  };

  // the copy of the card nearest the middle of the row (the row repeats for the endless carousel)
  const cardFor = i => {
    const all = [...document.querySelectorAll(`.card[data-index="${i}"]`)];
    const mid = innerWidth / 2;
    return all.sort((a, b) => Math.abs(a.getBoundingClientRect().left + a.offsetWidth / 2 - mid) - Math.abs(b.getBoundingClientRect().left + b.offsetWidth / 2 - mid))[0];
  };
  let skipPop = false;
  addEventListener("popstate", () => { if (skipPop) { skipPop = false; return; } if (cur >= 0) close(true); });

  function close(fromHistory) {
    if (cur < 0) return;
    if (busy) { setTimeout(() => close(fromHistory), 120); return; } // a tap mid-animation still closes
    busy = true; window.buzz?.(10);
    if (fromHistory !== true && history.state?.sheet) { skipPop = true; history.back(); }
    logo3d?.unmount();
    sheet.classList.remove("ready"); sheet.classList.add("closing");
    const card = cardFor(cur);
    const r = card.getBoundingClientRect(), s = sheet.getBoundingClientRect();
    sheet.classList.add("animating");
    sheet.style.transform = `translate(${r.left - s.left}px, ${r.top - s.top}px) scale(${r.width / s.width}, ${r.height / s.height})`;
    wrap.classList.remove("open");
    setTimeout(() => {
      wrap.setAttribute("aria-hidden", "true"); sheet.classList.remove("animating", "closing"); sheet.querySelector(".sheet__info").scrollTop = 0; sheet.style.transform = "";
      document.documentElement.classList.remove("locked"); busy = false; cur = -1;
      if (!history.state?.sheet) history.replaceState(null, "", location.pathname + location.search + "#work");
    }, 620);
  }

  function go(dir) {
    if (busy || cur < 0) return; busy = true; window.buzz?.([8, 30, 8]);
    const next = (cur + dir + P.length) % P.length;
    sheet.classList.remove("ready"); sheet.classList.add("flipping");
    sheet.style.transform = `rotateY(${dir * -90}deg)`;
    setTimeout(() => {
      logo3d?.unmount(); fill(next);
      sheet.style.transition = "none"; sheet.style.transform = `rotateY(${dir * 90}deg)`; sheet.getBoundingClientRect();
      sheet.style.transition = ""; sheet.style.transform = "rotateY(0deg)";
      setTimeout(() => { sheet.classList.remove("flipping"); sheet.style.transform = "none"; sheet.classList.add("ready"); busy = false; history.replaceState(history.state, "", `#${P[next].id}`); }, 340);
    }, 320);
  }

  wrap.querySelectorAll("[data-close]").forEach(b => b.addEventListener("click", close));
  $("sheetPrev").addEventListener("click", () => go(-1));
  $("sheetNext").addEventListener("click", () => go(1));
  addEventListener("keydown", e => {
    if (cur < 0) return;
    if (e.key === "Escape") close(); else if (e.key === "ArrowRight") go(1); else if (e.key === "ArrowLeft") go(-1);
  });
  // swipe on touch
  let sx = null;
  sheet.addEventListener("touchstart", e => { if (!e.target.closest(".logo3d")) sx = e.touches[0].clientX; }, { passive: true });
  sheet.addEventListener("touchend", e => { if (sx === null) return; const d = e.changedTouches[0].clientX - sx; if (Math.abs(d) > 60) go(d < 0 ? 1 : -1); sx = null; });

  // deep link: index.html#personal-logo opens that card
  addEventListener("load", () => {
    const i = P.findIndex(p => `#${p.id}` === location.hash);
    if (i >= 0) { document.getElementById("work").scrollIntoView(); setTimeout(() => window.openProject(i), 900); }
  });
})();
