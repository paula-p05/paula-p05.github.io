/* About: the face card. Idles with a slow float and sway; tilts toward the pointer with a moving glare;
   hover (desktop) or tap (touch) pops the info panel underneath. */
(() => {
  const el = document.querySelector(".pcard"); if (!el) return;
  const card = el.querySelector(".pcard__card"), glare = el.querySelector(".pcard__glare");
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  let tx = 0, ty = 0, rx = 0, ry = 0, gx = 30, gy = 20, gtx = 30, gty = 20;
  el.addEventListener("pointermove", e => {
    const r = card.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
    tx = x * 22; ty = -y * 22;
    gtx = (x + .5) * 100; gty = (y + .5) * 100;
  });
  el.addEventListener("pointerleave", () => { tx = ty = 0; if (fine) set(false); });
  let seen = true; if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => { seen = e.isIntersecting; }, { rootMargin: "200px 0px" }).observe(el);
  (function loop() { requestAnimationFrame(loop); if (!seen) return; rx += (ty - rx) * .05; ry += (tx - ry) * .05; card.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg)`;
    gx += (gtx - gx) * .04; gy += (gty - gy) * .04; glare.style.setProperty("--gx", `${gx}%`); glare.style.setProperty("--gy", `${gy}%`); /* the shine drifts slowly after the pointer */ })();
  const set = open => {
    if (open === el.classList.contains("open")) return;
    el.classList.toggle("open", open); el.setAttribute("aria-expanded", open);
    if (open) window.buzz?.([10, 30, 16]); else window.buzz?.(6);
  };
  if (fine) el.addEventListener("pointerenter", () => set(true));
  el.addEventListener("click", () => set(fine ? true : !el.classList.contains("open")));
  el.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); set(!el.classList.contains("open")); } });
  document.addEventListener("click", e => { if (!el.contains(e.target)) set(false); });
})();
