/* Personal logo: "tap the egg". The logo sits in a matte clay shell. Each tap knocks it: the shell cracks a little
   more (seams open and the chrome glints through), then pieces start peeling away, and on the last tap the whole
   shell bursts off to reveal the chrome mark. Drag to rotate & inspect. */
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

let renderer, scene, camera, controls, group, chrome, chunks = [], clayMat, ready, host, ui, hint, flash;
let state = "clay", tCrack = 0, taps = 0, tTap = -1e9;
const TAPS = 8;                                   // knocks needed to break the shell

function init() {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 800 ? 1.5 : 2)); // phones: a touch lighter
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .95;
  scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture;
  camera = new THREE.PerspectiveCamera(30, 1, .1, 100); camera.position.set(0, .05, 4.6);
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(2.5, 3, 4); scene.add(key);
  const fill = new THREE.DirectionalLight(0xfff4e8, .7); fill.position.set(-3, 1, 2); scene.add(fill);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb9b4aa, .6));
  controls = new OrbitControls(camera, renderer.domElement);
  Object.assign(controls, { enableZoom: false, enablePan: false, enableDamping: true, dampingFactor: .07, rotateSpeed: .9, autoRotate: true, autoRotateSpeed: 1.4 });
  controls.addEventListener("start", () => { controls.autoRotate = false; hint && (hint.style.opacity = 0); });
  controls.addEventListener("end", () => { clearTimeout(controls._t); controls._t = setTimeout(() => controls.autoRotate = true, 3000); });
  group = new THREE.Group(); scene.add(group);

  // click (not drag) on the clay cracks it
  let down = null;
  renderer.domElement.addEventListener("pointerdown", e => down = [e.clientX, e.clientY]);
  renderer.domElement.addEventListener("pointerup", e => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6 && state === "clay") knock(); down = null; });

  ready = fetch("assets/3d/logo.bin").then(r => r.arrayBuffer()).then(build);
  renderer.setAnimationLoop(tick);
}

function build(buf) {
  const [nv, nt] = new Uint32Array(buf, 0, 2);
  const pos = new Float32Array(buf, 8, nv * 3), idx = new Uint32Array(buf, 8 + nv * 12, nt * 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); smoothRing(g);

  chrome = new THREE.Mesh(g, chromeMaterial(renderer));
  chrome.visible = false; group.add(chrome);          // waits inside the shell; after the first knock it glints through the cracks

  // split the clay into chunks: each triangle joins its nearest seed
  clayMat = new THREE.MeshStandardMaterial({ color: 0xd8d2c6, roughness: .85, metalness: 0, transparent: true });
  const K = 26, seeds = [];
  for (let s = 0; s < K; s++) { const v = idx[Math.floor((s + .5) / K * nt) * 3] * 3; seeds.push([pos[v], pos[v + 1], pos[v + 2]]); }
  const lists = seeds.map(() => []);
  for (let t = 0; t < nt; t++) {
    const a = idx[t * 3] * 3; let best = 0, bd = Infinity;
    for (let s = 0; s < K; s++) { const dx = pos[a] - seeds[s][0], dy = pos[a + 1] - seeds[s][1], dz = pos[a + 2] - seeds[s][2], d = dx * dx + dy * dy + dz * dz; if (d < bd) { bd = d; best = s; } }
    lists[best].push(idx[t * 3], idx[t * 3 + 1], idx[t * 3 + 2]);
  }
  lists.forEach((l, s) => {
    if (!l.length) return;
    const cg = new THREE.BufferGeometry();
    cg.setAttribute("position", g.getAttribute("position")); cg.setAttribute("normal", g.getAttribute("normal"));
    cg.setIndex(new THREE.BufferAttribute(new Uint32Array(l), 1));
    const mat = clayMat.clone(); mat.color.offsetHSL(0, 0, (Math.random() - .5) * .05); // a touch of variation so seams read
    const m = new THREE.Mesh(cg, mat); m.scale.setScalar(1.014);
    const dir = new THREE.Vector3(...seeds[s]); if (dir.lengthSq() < 1e-4) dir.set(Math.random() - .5, .5, Math.random() - .5);
    m.userData = { dir: dir.normalize(), axis: new THREE.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize(), spin: 2 + Math.random() * 4, speed: 1.6 + Math.random() * 1.4, gap: .6 + Math.random() * .9, order: Math.random(), peel: -1 };
    group.add(m); chunks.push(m);
  });
  // prepare the chrome now (shaders and lighting), so the first tap and the final burst never stall
  chrome.visible = true; renderer.compile(scene, camera); chrome.visible = false;
}

/* The sculpt has two small dents on the inside floor of the centre ring. Fit a smooth curved surface (quadric) to the
   clean floor around them and lay the dented spot onto it, feathered softly into the floor. Cheap (a few ms), so it
   adds nothing noticeable to loading. Normals are computed once at the end, as before. */
export function smoothRing(g) {
  const pos = g.getAttribute("position").array, idx = g.getIndex().array, nv = pos.length / 3, nt = idx.length / 3;
  const [cx, cy, cz] = DENT.c, R = DENT.r1 + .03;
  // upward-facing test: area-weighted normals, only for vertices near the patch
  const near = new Map();
  for (let t = 0; t < nt; t++) {
    const a = idx[t * 3], b = idx[t * 3 + 1], c = idx[t * 3 + 2];
    const ia = a * 3; if (Math.abs(pos[ia] - cx) > R || Math.abs(pos[ia + 1] - cy) > R || Math.abs(pos[ia + 2] - cz) > R) continue;
    const ib = b * 3, ic = c * 3;
    const ux = pos[ib] - pos[ia], uy = pos[ib + 1] - pos[ia + 1], uz = pos[ib + 2] - pos[ia + 2];
    const vx = pos[ic] - pos[ia], vy = pos[ic + 1] - pos[ia + 1], vz = pos[ic + 2] - pos[ia + 2];
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (const v of [a, b, c]) { const s = near.get(v) || [0, 0, 0]; s[0] += n[0]; s[1] += n[1]; s[2] += n[2]; near.set(v, s); }
  }
  const A = Array.from({ length: 6 }, () => new Float64Array(6)), B = new Float64Array(6), fit = [], inner = [];
  for (const [i, n] of near) {
    const ny = n[1] / (Math.hypot(n[0], n[1], n[2]) || 1);
    const dx = pos[i * 3] - cx, dy = pos[i * 3 + 1] - cy, dz = pos[i * 3 + 2] - cz, r = Math.hypot(dx, dz);
    if (Math.abs(dy) > .05 || ny < .55 || r > DENT.r1) continue;
    (r < DENT.r0 ? inner : fit).push(i);
  }
  for (const i of fit) {
    const x = pos[i * 3] - cx, z = pos[i * 3 + 2] - cz, y = pos[i * 3 + 1] - cy, f = [1, x, z, x * x, x * z, z * z];
    for (let a = 0; a < 6; a++) { B[a] += f[a] * y; for (let b = 0; b < 6; b++) A[a][b] += f[a] * f[b]; }
  }
  if (fit.length > 30) {
    for (let a = 0; a < 6; a++) A[a][a] += 1e-9;
    for (let c = 0; c < 6; c++) { // Gaussian elimination
      let m = c; for (let r = c + 1; r < 6; r++) if (Math.abs(A[r][c]) > Math.abs(A[m][c])) m = r;
      [A[c], A[m]] = [A[m], A[c]]; [B[c], B[m]] = [B[m], B[c]];
      for (let r = c + 1; r < 6; r++) { const k = A[r][c] / A[c][c]; for (let q = c; q < 6; q++) A[r][q] -= k * A[c][q]; B[r] -= k * B[c]; }
    }
    const co = new Float64Array(6); for (let r = 5; r >= 0; r--) { let s = B[r]; for (let q = r + 1; q < 6; q++) s -= A[r][q] * co[q]; co[r] = s / A[r][r]; }
    for (const i of inner) {
      const x = pos[i * 3] - cx, z = pos[i * 3 + 2] - cz, r = Math.hypot(x, z);
      const y = co[0] + co[1] * x + co[2] * z + co[3] * x * x + co[4] * x * z + co[5] * z * z;
      const u = Math.min(1, Math.max(0, (DENT.r0 - r) / (DENT.r0 * .75))), k = u * u * (3 - 2 * u); // long, soft feather
      pos[i * 3 + 1] += (cy + y - pos[i * 3 + 1]) * k;
    }
  }
  g.computeVertexNormals();
}
const DENT = { c: [-.028, .133, -.075], r0: .085, r1: .13 };

// one knock on the shell: more cracks, and from the third knock on, pieces peel away; the last knock breaks it open
function knock() {
  if (state !== "clay" || !chunks.length) return;
  taps++; tTap = performance.now(); chrome.visible = true; hint && (hint.style.opacity = 0);
  window.buzz?.(taps >= TAPS ? [14, 40, 22] : 8);
  if (taps >= TAPS) { crack(); return; }
  const peelN = taps < 3 ? 0 : Math.round((taps - 2) / (TAPS - 2) * chunks.length * .6);
  [...chunks].sort((a, b) => a.userData.order - b.userData.order).slice(0, peelN)
    .forEach(m => { if (m.userData.peel < 0) m.userData.peel = performance.now(); });
  label();
}
function label() { if (ui) ui.textContent = state === "clay" ? (taps ? `Keep tapping · ${taps}/${TAPS}` : "Tap the logo to crack it ✦") : "Back to clay ↺"; }
function crack() {
  if (state !== "clay") return;
  state = "shake"; tCrack = performance.now(); label();
}

function reset() {
  state = "clay"; taps = 0; if (chrome) { chrome.visible = false; chrome.scale.setScalar(.985); }
  chunks.forEach(m => { m.position.set(0, 0, 0); m.quaternion.identity(); m.scale.setScalar(1.014); m.visible = true; m.material.opacity = 1; m.material.depthWrite = true; m.userData.peel = -1; });
  group.position.set(0, 0, 0); label();
}

// a peeling piece lifts off, turns and drops away; it keeps going even after the final knock
function peelStep(m, t) {
  const u = m.userData, p = (t - u.peel) / 1000;
  m.position.copy(u.dir).multiplyScalar(.03 * u.gap * (u.taps ?? taps) + .5 * p); m.position.y -= 1.6 * p * p;
  m.quaternion.setFromAxisAngle(u.axis, u.spin * .7 * p); m.material.opacity = Math.max(0, 1 - p / 1.1);
  m.visible = p < 1.2;
}

function tick(t) {
  if (!host) return;
  const e = (t - tCrack) / 1000;
  if (state === "shake") {
    // one quick, smooth knock (the last tap breaks it straight away, so it never feels like the tap was missed)
    const a = .03 * Math.sin(Math.PI * Math.min(1, e / .12));
    group.position.set(Math.sin(e * 46) * a, Math.sin(e * 37 + 1) * a * .5, 0); group.rotation.z = Math.sin(e * 40) * a * .9;
    if (e > .12) { group.rotation.z = 0; state = "burst"; tCrack = t; group.position.set(0, 0, 0); chrome.scale.setScalar(.96); chunks.forEach(m => { m.userData.from = m.position.clone(); m.material.depthWrite = false; }); flash?.classList.remove("go"); void flash?.offsetWidth; flash?.classList.add("go"); }
  } else if (state === "burst") {
    // the pieces never stop: they fly out, keep tumbling and fall away under gravity while they fade
    const D = .85, k = Math.min(1, e / D), fade = Math.max(0, Math.min(1, (e - .3) / (D - .3)));
    chunks.forEach(m => {
      const u = m.userData;
      if (u.peel >= 0) { peelStep(m, t); return; }             // already peeling: let it finish falling
      m.position.copy(u.dir).multiplyScalar(u.speed * (1.7 * e - .45 * e * e)).add(u.from); m.position.y -= 1.9 * e * e;
      m.quaternion.setFromAxisAngle(u.axis, u.spin * e * 1.5); m.scale.setScalar(1.014 * (1 - .15 * k));
      m.material.opacity = 1 - fade * fade * (3 - 2 * fade); m.visible = fade < .98; // gone pieces stop drawing
    });
    chrome.scale.setScalar(.96 + .04 * (1 - Math.pow(1 - k, 3)));
    if (k >= 1) { state = "chrome"; chrome.scale.setScalar(1); chunks.forEach(m => { if (m.userData.peel < 0) m.visible = false; }); }
  } else if (state === "chrome") {
    chunks.forEach(m => { if (m.visible && m.userData.peel >= 0) peelStep(m, t); });   // late peels finish their fall
  } else if (state === "clay") {
    // each knock jolts the logo; the shell's seams open a little more with every knock
    const j = (t - tTap) / 1000, jolt = j < .35 ? Math.sin(j * 60) * .025 * (1 - j / .35) : 0;
    group.position.set(jolt, Math.sin(t / 900) * .03, 0);
    const c = taps / TAPS;
    chunks.forEach(m => {
      const u = m.userData;
      if (u.peel >= 0) { u.taps = taps; peelStep(m, t); return; }
      const gap = .012 * u.gap * c * TAPS * .5;                  // seams open (the chrome glints through)
      m.position.lerp(new THREE.Vector3().copy(u.dir).multiplyScalar(gap), .2);
      m.quaternion.setFromAxisAngle(u.axis, .025 * u.gap * c);
    });
  }
  controls.update();
  renderer.render(scene, camera);
}

function resize() {
  if (!host) return;
  const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  // pull the camera back until the whole logo fits, whichever way it is turned
  const vf = THREE.MathUtils.degToRad(camera.fov / 2), hf = Math.atan(Math.tan(vf) * camera.aspect);
  camera.position.setLength(1.12 / Math.sin(Math.min(vf, hf)) * (innerWidth <= 800 ? .98 : 1.1)); controls.update();   // phones: closer, so the logo fills its small stage
}
const ro = new ResizeObserver(resize);

export function mount(el) {
  if (!renderer) init();
  host = el; reset();
  el.appendChild(renderer.domElement);
  el.insertAdjacentHTML("beforeend", `<div class="logo3d__flash"></div><span class="logo3d__hint mono">↻ Drag to rotate</span><div class="logo3d__ui"><button class="pill pill--solid">Tap the logo to crack it ✦</button></div>`);
  ui = el.querySelector(".logo3d__ui button"); hint = el.querySelector(".logo3d__hint"); flash = el.querySelector(".logo3d__flash");
  ui.addEventListener("click", () => state === "clay" ? knock() : reset());
  controls.reset(); controls.autoRotate = true;
  ro.observe(el); resize();
}

export function unmount() {
  if (!host) return;
  ro.unobserve(host); host = null;
  renderer.domElement.remove();
}

/* The chrome look of the original turntable render: a dark studio with a few bright softboxes, so the metal reads as
   deep, high-contrast silver (not flat grey). LIFT nudges it slightly lighter than the original. Shared by the hero. */
export const LIFT = .6;
export function chromeMaterial(renderer) {
  const env = new THREE.Scene(), box = (w, h, v, p, r = [0, 0, 0]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    m.material.color.setScalar(v); m.position.set(...p); m.rotation.set(...r); env.add(m);
  };
  const room = new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.MeshBasicMaterial({ side: THREE.BackSide, vertexColors: true }));
  const pa = room.geometry.getAttribute("position"), col = [];
  for (let i = 0; i < pa.count; i++) {                       // dark walls, a soft lighter horizon, darker floor
    const y = pa.getY(i) / 20, v = (.06 + .2 * Math.exp(-((y * 4) ** 2)) + (y > 0 ? .05 * y : 0)) * LIFT;
    col.push(v, v, v);
  }
  room.geometry.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); env.add(room);
  box(14, 5, 4 * LIFT, [0, 9, 2], [Math.PI / 2, 0, 0]);            // big softbox overhead
  box(2, 14, 3 * LIFT, [-9, 1, 3], [0, Math.PI / 2, 0]);           // tall strip left
  box(2, 14, 2.2 * LIFT, [9, 1, -2], [0, -Math.PI / 2, 0]);        // tall strip right
  box(10, 1.2, 1.6 * LIFT, [0, -2, -10]);                          // low band behind
  box(18, 9, .22 * LIFT, [0, 0, 12]);                               // soft grey wall behind the viewer, so front faces read as silver
  const map = new THREE.PMREMGenerator(renderer).fromScene(env, .02).texture;
  return new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 1, roughness: .17, clearcoat: .3, clearcoatRoughness: .2, envMap: map, envMapIntensity: 1 });
}
