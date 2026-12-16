/* Spinning logos: the real chrome sculpt spinning live (smooth at the screen's frame rate), replacing the 12 fps GIF.
   Used twice: the hero logo and the Get in touch logo. Each GIF stays as a fallback and is hidden only once its 3D
   logo has drawn a first frame. Each one pauses when it is off screen or a project card is open. */
import * as THREE from "three";
import { smoothRing, chromeMaterial } from "./logo3d.js?v=20261216q";

const gl = document.createElement("canvas").getContext("webgl2");
const phone = matchMedia("(max-width: 800px), (pointer: coarse)").matches;
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
let mx = 0, my = 0;
addEventListener("pointermove", e => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; }, { passive: true });

// the model is loaded and smoothed once, then shared by both logos
const geometry = fetch("assets/3d/logo.bin").then(r => r.arrayBuffer()).then(buf => {
  const [nv, nt] = new Uint32Array(buf, 0, 2);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(buf, 8, nv * 3), 3));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(buf, 8 + nv * 12, nt * 3), 1)); smoothRing(g);
  return g;
});

function mount(cv, watch, onReady) {
  const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: !phone, alpha: true, powerPreference: phone ? "default" : "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, phone ? 2 : 2)); // phones too: sharp on retina screens
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, .1, 100); camera.position.set(0, .05, 4.6);
  const key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(2.5, 3, 4); scene.add(key);
  const rim = new THREE.DirectionalLight(0xffffff, 1.2); rim.position.set(-3, 1.5, -2); scene.add(rim);
  const spin = new THREE.Group(), tilt = new THREE.Group(); tilt.add(spin); scene.add(tilt);

  const size = () => {
    const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    const vf = THREE.MathUtils.degToRad(camera.fov / 2), hf = Math.atan(Math.tan(vf) * camera.aspect);
    camera.position.setLength(1.02 / Math.sin(Math.min(vf, hf)) * 1.05);
  };
  new ResizeObserver(size).observe(cv);
  let visible = false, last = 0, angle = 0;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { rootMargin: "100px" }).observe(watch);

  geometry.then(g => {
    spin.add(new THREE.Mesh(g, chromeMaterial(renderer)));
    size();
    let first = true;
    renderer.setAnimationLoop(t => {
      const dt = Math.min(.05, (t - last) / 1000 || 0); last = t;
      if (!visible || (!first && document.documentElement.classList.contains("intro-on") && !document.documentElement.classList.contains("intro-logo")) || document.getElementById("sheetWrap")?.classList.contains("open")) return; // nothing renders under the intro
      if (!reduce) angle += dt * (Math.PI * 2 / 9);              // one full turn every 9 s, perfectly even
      spin.rotation.y = angle;
      tilt.rotation.x += (my * .35 - tilt.rotation.x) * .06; tilt.rotation.z += (-mx * .12 - tilt.rotation.z) * .06;
      tilt.position.y = Math.sin(t / 955) * .04;                  // the gentle float
      renderer.render(scene, camera);
      if (first) { first = false; onReady(); size(); }
    });
  }).catch(() => {});
}

if (gl) {
  // hero: the canvas lies exactly over the GIF
  const stage = document.querySelector(".hero__stage");
  if (stage) {
    const cv = document.createElement("canvas"); cv.className = "hero__logo hero__logo--3d"; cv.setAttribute("aria-hidden", "true");
    stage.insertBefore(cv, stage.firstChild);
    mount(cv, stage, () => stage.classList.add("is-3d"));
  }
  // Get in touch: the canvas takes the GIF's place in the layout
  const img = document.querySelector(".contact__logo");
  if (img) {
    const cv = document.createElement("canvas"); cv.className = "contact__logo contact__logo--3d"; cv.setAttribute("aria-hidden", "true");
    img.after(cv);
    mount(cv, cv, () => { img.style.display = "none"; cv.classList.add("is-on"); });
  }
}
