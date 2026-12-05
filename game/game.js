import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

const $ = (s) => document.querySelector(s);
const OWNER = window.OWNER, STORY = window.STORY, CH = STORY.chapters;
const PROJECTS = [...(window.PROJECTS || [])].sort((a, b) => a.year - b.year || (a.month || 0) - (b.month || 0));
const CATS = { ops: "Quản trị", edu: "Giáo dục & STEM", bid: "Hồ sơ thầu", life: "Đời sống", ai: "AI & thử nghiệm" };
const CAT_TONE = { ops: "#17406e", edu: "#145c45", bid: "#6e3c10", life: "#6a2340", ai: "#1c4f6b" };
const CAT_RIM = { ops: "#5aa9ff", edu: "#4dffb0", bid: "#ffa24d", life: "#ff6f9a", ai: "#4fe3ff" };
const ACC = ["#ffb547", "#38d3ff", "#9dff5c", "#ff6f61", "#ffe9a8"];
// zone boundaries along -z: chapter i spans Z[i]..Z[i+1]
const Z = [5, -60, -120, -172, -262, -320];
const GAP = [-141, -147], GATE_Z = -117, SHARDS = 5, CH4_GOAL = 12;
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

document.querySelectorAll("[data-owner]").forEach((el) => (el.textContent = OWNER));
$("#tagline").textContent = STORY.tagline;
$("#total").textContent = PROJECTS.length;

// ---------- fallback ----------
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const hasGL = (() => { try { return !!document.createElement("canvas").getContext("webgl2"); } catch { return false; } })();
const notice = (msg) => { const n = $("#notice"); n.textContent = msg; n.hidden = false; };
if (!hasGL) {
  notice("Trình duyệt không hỗ trợ WebGL 2. Đang chuyển sang chế độ xem nhanh…");
  setTimeout(() => (location.href = "gallery.html"), 4000);
  throw new Error("no webgl2");
}
if (reduced) notice("Máy bạn đang bật giảm chuyển động. Gợi ý: dùng chế độ xem nhanh. Bạn vẫn có thể vào game.");

// ---------- renderer / scene ----------
const canvas = $("#scene");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
scene.background = new THREE.Color("#04060c");
scene.fog = new THREE.FogExp2("#04060c", 0.022);
const camera = new THREE.PerspectiveCamera(innerWidth < innerHeight ? 80 : 60, innerWidth / innerHeight, 0.1, 400);
scene.add(new THREE.HemisphereLight("#6a8cff", "#0a0a12", 0.6));
const sun = new THREE.DirectionalLight("#ffffff", 1.2); sun.position.set(5, 10, 4); scene.add(sun);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.8, 0.5, 0.8);
composer.addPass(bloom);
composer.addPass(new OutputPass());

const glow = (c, k = 2.2) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: false });
const G = { box: new THREE.BoxGeometry(1, 1, 1), sphere: new THREE.IcosahedronGeometry(1, 1), cyl: new THREE.CylinderGeometry(1, 1, 1, 6), plane: new THREE.PlaneGeometry(1, 1) };

// ---------- sky ----------
{
  const n = 1800, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const t = Math.random() * Math.PI * 2, p = Math.random() * 0.45 * Math.PI, r = 180;
    pos.set([Math.cos(t) * Math.cos(p) * r, Math.sin(p) * r + 5, Math.sin(t) * Math.cos(p) * r - 160], i * 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  scene.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 1.1, color: "#cfe0ff", fog: false, sizeAttenuation: false })));
}
// floating motes, one buffer coloured per zone
const motes = (() => {
  const n = 900, pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const z = Z[0] - Math.random() * (Z[0] - Z[5]);
    const zone = Z.findIndex((v, k) => k > 0 && z > v) - 1;
    pos.set([(Math.random() - 0.5) * 50, Math.random() * 14, z], i * 3);
    const c = new THREE.Color(ACC[Math.max(0, zone)]); col.set([c.r, c.g, c.b], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  const m = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.12, vertexColors: true, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(m); return m;
})();

// ---------- ground: one platform per chapter (ch3 split by the gap) ----------
const groundMat = new THREE.MeshStandardMaterial({ color: "#0c1220", roughness: 0.9 });
function slab(z0, z1, w, accent) {
  const m = new THREE.Mesh(G.box, groundMat); m.scale.set(w, 1, z0 - z1); m.position.set(0, -0.5, (z0 + z1) / 2); scene.add(m);
  for (const sx of [-1, 1]) { const e = new THREE.Mesh(G.box, glow(accent, 0.9)); e.scale.set(0.05, 0.05, z0 - z1); e.position.set(sx * w / 2, 0.02, (z0 + z1) / 2); scene.add(e); }
}
const W = [14, 14, 10, 44, 18];
slab(Z[0], Z[1], W[0], ACC[0]); slab(Z[1], Z[2], W[1], ACC[1]);
slab(Z[2], GAP[0], W[2], ACC[2]); slab(GAP[1], Z[3], W[2], ACC[2]);
slab(Z[3], Z[4], W[3], ACC[3]); slab(Z[4], Z[5], W[4], ACC[4]);
const halfW = (z) => W[zoneOf(z)] / 2 - 0.4;
const zoneOf = (z) => { for (let i = 0; i < 5; i++) if (z > Z[i + 1]) return i; return 4; };
const overGap = (z) => z < GAP[0] && z > GAP[1];

// ---------- story nodes (ch1, ch3, ch5) ----------
const nodes = [];
function addNode(ch, i, x, z) {
  const m = new THREE.Mesh(G.sphere, glow(ACC[ch], 3)); m.scale.setScalar(0.35); m.position.set(x, 1.6, z); scene.add(m);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.03, 6, 32), glow(ACC[ch], 2)); ring.rotation.x = Math.PI / 2; ring.position.set(x, 0.05, z); scene.add(ring);
  nodes.push({ ch, i, m, seen: false });
}
// ch1 family tree: recursive glowing branches
{
  const mat = glow(ACC[0], 1.4), tips = [];
  const branch = (from, dir, len, depth) => {
    const to = from.clone().addScaledVector(dir, len);
    const b = new THREE.Mesh(G.cyl, mat); b.scale.set(0.06 * depth + 0.04, len, 0.06 * depth + 0.04);
    b.position.copy(from).lerp(to, 0.5); b.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); scene.add(b);
    if (!depth) return tips.push(to);
    for (const a of [-0.55, 0.55]) branch(to, dir.clone().applyAxisAngle(new THREE.Vector3(0, 0, 1), a).applyAxisAngle(new THREE.Vector3(0, 1, 0), a * 1.3).normalize(), len * 0.72, depth - 1);
  };
  branch(new THREE.Vector3(0, 0, -34), new THREE.Vector3(0, 1, 0), 3.4, 4);
  const inst = new THREE.InstancedMesh(G.sphere, glow(ACC[0], 3), tips.length), mtx = new THREE.Matrix4();
  tips.forEach((p, i) => inst.setMatrixAt(i, mtx.compose(p, new THREE.Quaternion(), new THREE.Vector3(0.18, 0.18, 0.18))));
  scene.add(inst);
  CH[0].lines.forEach((_, i) => addNode(0, i, [-2.5, 2.5, -2, 2][i % 4], -16 - i * 12));
}
CH[2].lines.forEach((_, i) => addNode(2, i, i % 2 ? 2.5 : -2.5, -126 - i * 6));
CH[4].lines.forEach((_, i) => {
  const x = [-5, 5, 0][i % 3], z = -272 - i * 8;
  addNode(4, i, x, z);
  const mono = new THREE.Mesh(G.box, new THREE.MeshStandardMaterial({ color: "#1a2233", emissive: ACC[4], emissiveIntensity: 0.15 }));
  mono.scale.set(1.2, 4, 0.4); mono.position.set(x, 2, z - 1.2); scene.add(mono);
});
// ch5 beacon
const beacon = new THREE.Mesh(G.cyl, glow(ACC[4], 2.5)); beacon.scale.set(0.5, 30, 0.5); beacon.position.set(0, 15, -308); scene.add(beacon);

// ---------- ch2 shards + gate ----------
const shards = [];
for (let i = 0; i < SHARDS; i++) {
  const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.4), glow(ACC[1], 3));
  m.position.set([-4, 4, -2, 3, 0][i], 1.4, -68 - i * 10); scene.add(m); shards.push(m);
}
const gate = new THREE.Group();
for (const sx of [-1, 1]) { const p = new THREE.Mesh(G.box, glow(ACC[1], 1.8)); p.scale.set(0.4, 6, 0.4); p.position.set(sx * 7, 3, 0); gate.add(p); }
const gateField = new THREE.Mesh(G.plane, new THREE.MeshBasicMaterial({ color: ACC[1], transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false }));
gateField.scale.set(14, 6, 1); gateField.position.y = 3; gate.add(gateField); gate.position.z = GATE_Z; scene.add(gate);
// ch3 gap: glowing lips so the edge reads clearly
for (const z of GAP) { const e = new THREE.Mesh(G.box, glow(ACC[2], 1.1)); e.scale.set(W[2], 0.06, 0.08); e.position.set(0, 0.02, z); scene.add(e); }

// ---------- ch4 trophy wall ----------
const WALL_C = new THREE.Vector3(4, 0, -217), WALL_R = 20, COLS = Math.ceil(PROJECTS.length / 3);
const cards = [], tex = { loaded: 0, total: PROJECTS.filter((p) => p.shot).length };
function cover(p) {
  const c = document.createElement("canvas"); c.width = 512; c.height = 320; const g = c.getContext("2d");
  g.fillStyle = CAT_TONE[p.cat] || "#1c2a40"; g.fillRect(0, 0, 512, 320);
  g.fillStyle = "rgba(255,255,255,.7)"; g.font = "600 22px Archivo, sans-serif"; g.fillText(`${p.month ? p.month + "/" : ""}${p.year} · ${CATS[p.cat] || ""}`, 32, 52);
  g.fillStyle = "#fff"; g.font = "800 40px Archivo, sans-serif";
  let line = "", y = 130;
  for (const w of p.title.split(" ")) { if (g.measureText(line + w).width > 440) { g.fillText(line, 32, y); line = ""; y += 48; } line += w + " "; }
  g.fillText(line, 32, y);
  return c;
}
function rim(c, color) { const g = c.getContext("2d"); g.strokeStyle = color; g.lineWidth = 10; g.strokeRect(5, 5, 502, 310); return c; }
PROJECTS.forEach((p, i) => {
  const col = Math.floor(i / 3), row = i % 3;
  const a = THREE.MathUtils.lerp(-1.25, 1.25, col / Math.max(1, COLS - 1));
  const home = new THREE.Vector3(WALL_C.x - Math.cos(a) * WALL_R, 1.5 + row * 1.75, WALL_C.z - Math.sin(a) * WALL_R);
  const t = new THREE.CanvasTexture(rim(cover(p), CAT_RIM[p.cat])); t.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, side: THREE.DoubleSide });
  const m = new THREE.Mesh(G.plane, mat); m.scale.set(2.3, 1.44, 1); m.position.copy(home);
  m.lookAt(WALL_C.x, home.y, WALL_C.z); m.userData.i = i; scene.add(m);
  const card = { p, m, home, homeQ: m.quaternion.clone(), haloT: 0, found: false, on: true, a };
  cards.push(card);
  if (p.shot) {
    const img = new Image();
    img.onload = () => { const c = document.createElement("canvas"); c.width = 512; c.height = 320; const g = c.getContext("2d"); g.drawImage(img, 0, 0, 512, 320); g.fillStyle = "rgba(4,8,16,.28)"; g.fillRect(0, 0, 512, 320); t.image = rim(c, CAT_RIM[p.cat]); t.needsUpdate = true; tick(); };
    img.onerror = tick; img.src = `shots/${p.shot}.jpg`;
  }
});
// luminous rims: one instanced frame per card, drawn just behind it, synced each frame
const rims = new THREE.InstancedMesh(G.plane, new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true }), cards.length);
cards.forEach((c, i) => rims.setColorAt(i, new THREE.Color(CAT_RIM[c.p.cat]).multiplyScalar(2.2)));
rims.frustumCulled = false; scene.add(rims);
const rimOff = new THREE.Matrix4().makeTranslation(0, 0, -0.02).multiply(new THREE.Matrix4().makeScale(1.07, 1.11, 1));
const rimM = new THREE.Matrix4();
function syncRims() { cards.forEach((c, i) => { c.m.updateMatrix(); rims.setMatrixAt(i, rimM.multiplyMatrices(c.m.matrix, rimOff)); }); rims.instanceMatrix.needsUpdate = true; }
// year axis on the floor below the wall
{
  const firstCol = {};
  cards.forEach((c, i) => { if (!(c.p.year in firstCol)) firstCol[c.p.year] = c; });
  for (const [y, c] of Object.entries(firstCol)) {
    const cv = document.createElement("canvas"); cv.width = 256; cv.height = 64; const g = cv.getContext("2d");
    g.fillStyle = ACC[3]; g.font = "800 44px Archivo, sans-serif"; g.fillText(y, 8, 48);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), toneMapped: false }));
    s.scale.set(2, 0.5, 1); s.position.set(c.home.x + Math.cos(c.a) * 1.2, 0.35, c.home.z + Math.sin(c.a) * 1.2); scene.add(s);
  }
  const arc = new THREE.Mesh(new THREE.TorusGeometry(WALL_R - 1.3, 0.03, 4, 80, 2.5), glow(ACC[3], 2));
  arc.rotation.set(Math.PI / 2, 0, Math.PI - 1.25); arc.position.set(WALL_C.x, 0.05, WALL_C.z); scene.add(arc);
}
function tick() { tex.loaded++; const v = Math.round((tex.loaded / Math.max(1, tex.total)) * 100); $("#loadbar i").style.width = v + "%"; $("#loadbar").setAttribute("aria-valuenow", v); if (tex.loaded >= tex.total) ready(); }
if (!tex.total) ready();
setTimeout(ready, 8000); // never block the start on a slow image
function ready() { $("#play").disabled = false; }

// ---------- avatar ----------
const avatar = new THREE.Group(), limbs = {};
{
  const body = new THREE.MeshStandardMaterial({ color: "#d9e2f2", flatShading: true, roughness: 0.5 });
  const dark = new THREE.MeshStandardMaterial({ color: "#2a3448", flatShading: true });
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.5, 2, 6), body); torso.position.y = 1.15; avatar.add(torso);
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.27, 0), body); head.position.y = 1.85; avatar.add(head);
  limbs.visor = new THREE.Mesh(G.box, glow(ACC[0], 3)); limbs.visor.scale.set(0.34, 0.08, 0.08); limbs.visor.position.set(0, 1.88, -0.22); avatar.add(limbs.visor);
  const limb = (x, y, w, h, mat) => { const piv = new THREE.Group(); piv.position.set(x, y, 0); const m = new THREE.Mesh(G.box, mat); m.scale.set(w, h, w); m.position.y = -h / 2; piv.add(m); avatar.add(piv); return piv; };
  limbs.la = limb(-0.42, 1.45, 0.14, 0.6, body); limbs.ra = limb(0.42, 1.45, 0.14, 0.6, body);
  limbs.ll = limb(-0.16, 0.75, 0.18, 0.72, dark); limbs.rl = limb(0.16, 0.75, 0.18, 0.72, dark);
  scene.add(avatar);
}
const trail = (() => {
  const n = 40, pos = new Float32Array(n * 3), g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const m = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.1, color: new THREE.Color(ACC[0]).multiplyScalar(2), transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  m.frustumCulled = false; scene.add(m); return { m, pos, n, k: 0, t: 0 };
})();

// ---------- state ----------
const S = { pos: new THREE.Vector3(0, 0, 0), vel: new THREE.Vector3(), vy: 0, grounded: true, coyote: 0, jumpBuf: 0,
  yaw: 0, camYaw: 0, done: [false, false, false, false, false], shards: 0, found: 0, filter: "all", running: false, zone: 0, near: null, finalShown: false };
const keys = new Set();
const pressed = (...k) => k.some((x) => keys.has(x));
const joy = { x: 0, y: 0 };

// ---------- HUD ----------
const chapsEl = $("#chaps");
CH.forEach((c, i) => { const li = document.createElement("li"); li.style.setProperty("--c", ACC[i]); li.title = `Chương ${i + 1}: ${c.title}`; li.setAttribute("aria-label", `Chương ${i + 1}: ${c.title}, chưa xong`); chapsEl.append(li); });
const track = $("#track");
CH.forEach((c, i) => { const s = document.createElement("span"); s.style.left = (i / 4) * 100 + "%"; s.textContent = c.years; track.append(s); });
const filters = $("#filters");
for (const [k, label] of [["all", "Tất cả"], ...Object.entries(CATS)]) {
  const b = document.createElement("button"); b.textContent = label; b.setAttribute("aria-pressed", k === "all");
  b.onclick = () => { S.filter = k; filters.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x === b)); cards.forEach((c) => { c.on = k === "all" || c.p.cat === k; c.m.material.opacity = c.on ? 1 : 0.12; rims.setColorAt(cards.indexOf(c), new THREE.Color(CAT_RIM[c.p.cat]).multiplyScalar(c.on ? 2.2 : 0.15)); }); rims.instanceColor.needsUpdate = true; };
  filters.append(b);
}
function toast(html) { const t = document.createElement("div"); t.className = "toast"; t.innerHTML = html; $("#toasts").append(t); setTimeout(() => t.remove(), 3300); }
function complete(i) {
  if (S.done[i]) return; S.done[i] = true;
  const li = chapsEl.children[i]; li.classList.add("on"); li.setAttribute("aria-label", `Chương ${i + 1}: ${CH[i].title}, đã xong`);
  $("#level").textContent = S.done.filter(Boolean).length;
  toast(`Huy hiệu mở khóa: <b>${esc(CH[i].badge)}</b><br>Chương ${i + 1} · ${esc(CH[i].title)}`);
}
let storyTimer;
function say(ch, text) {
  const el = $("#story"); el.style.borderLeftColor = ACC[ch]; el.querySelector("b").style.color = ACC[ch];
  el.querySelector("b").textContent = `Chương ${ch + 1} · ${CH[ch].title} · ${CH[ch].years}`; el.querySelector("span").textContent = text; el.hidden = false;
  clearTimeout(storyTimer); storyTimer = setTimeout(() => (el.hidden = true), 6000);
}
function discover(c) { if (c.found) return; c.found = true; S.found++; $("#found").textContent = S.found; if (S.found >= CH4_GOAL) complete(3); }

// ---------- dialogs ----------
const cardDlg = $("#card");
function openCard(c) {
  discover(c); const p = c.p;
  const img = $("#cardImg");
  if (p.shot) { img.src = `shots/${p.shot}.jpg`; img.alt = `Ảnh chụp màn hình ${p.title}`; img.hidden = false; } else { img.hidden = true; img.removeAttribute("src"); }
  $("#cardMeta").textContent = `${p.month ? "Tháng " + p.month + "/" : ""}${p.year} · ${CATS[p.cat] || p.cat}`;
  $("#cardTitle").textContent = p.title; $("#cardBlurb").textContent = p.blurb;
  $("#cardTech").innerHTML = (p.tech || []).map((t) => `<li>${esc(t)}</li>`).join("");
  $("#cardLink").innerHTML = p.url ? `<a class="btn primary" href="${esc(p.url)}" target="_blank" rel="noopener">Mở sản phẩm</a>` : `<span class="internal">Nội bộ</span>`;
  keys.clear(); cardDlg.showModal();
}
$("#cardClose").onclick = () => cardDlg.close();
const finalDlg = $("#final");
$("#finalTitle").textContent = CH[4].title;
$("#finalLines").innerHTML = CH[4].lines.map((l) => `<li>${esc(l)}</li>`).join("");
$("#finalLinks").innerHTML = CH[4].links.map((l) => `<li><a class="btn" href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a></li>`).join("");
$("#finalClose").onclick = () => finalDlg.close();
const modalOpen = () => cardDlg.open || finalDlg.open;

// ---------- input ----------
addEventListener("keydown", (e) => {
  if (!S.running || modalOpen()) return;
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code) && document.activeElement === document.body) e.preventDefault();
  keys.add(e.code);
  if (e.code === "Space") S.jumpBuf = 0.15;
  if (e.code === "KeyE") interact();
});
addEventListener("keyup", (e) => keys.delete(e.code));
addEventListener("blur", () => keys.clear());
let drag = null;
canvas.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY, moved: 0 }; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener("pointermove", (e) => { if (!drag) return; const dx = e.clientX - drag.x; drag.moved += Math.abs(dx); drag.x = e.clientX; S.camYaw = THREE.MathUtils.clamp(S.camYaw - dx * 0.004, -0.7, 0.7); });
canvas.addEventListener("pointerup", (e) => { if (drag && drag.moved < 6) pick(e); drag = null; });
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function pick(e) {
  ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObjects(cards.filter((c) => c.on).map((c) => c.m))[0];
  if (hit && hit.distance < 30) openCard(cards[hit.object.userData.i]);
}
function interact() {
  const near = cards.filter((c) => c.on && c.haloT > 0.5).sort((a, b) => a.m.position.distanceTo(S.pos) - b.m.position.distanceTo(S.pos))[0];
  if (near) return openCard(near);
  if (S.zone === 4 && S.pos.z < -300) showFinal();
}
// touch controls
const isTouch = matchMedia("(hover: none), (pointer: coarse)").matches;
{
  const stick = $("#stick"), knob = stick.querySelector("i");
  const move = (e) => { const r = stick.getBoundingClientRect(); let x = (e.clientX - r.left - 64) / 48, y = (e.clientY - r.top - 64) / 48; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } joy.x = x; joy.y = y; knob.style.transform = `translate(${x * 40}px, ${y * 40}px)`; };
  const end = () => { joy.x = joy.y = 0; knob.style.transform = ""; };
  stick.addEventListener("pointerdown", (e) => { stick.setPointerCapture(e.pointerId); move(e); });
  stick.addEventListener("pointermove", (e) => e.buttons && move(e));
  stick.addEventListener("pointerup", end); stick.addEventListener("pointercancel", end);
  $("#tJump").addEventListener("pointerdown", (e) => { e.preventDefault(); S.jumpBuf = 0.15; });
  $("#tE").addEventListener("click", interact);
}

// ---------- loop ----------
const clock = new THREE.Clock();
const camPos = new THREE.Vector3(0, 4, 8), camLook = new THREE.Vector3();
const tmp = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
const SPEED = 8.5, JUMP = 11, GRAV = 26;
function showFinal() { if (finalDlg.open) return; keys.clear(); finalDlg.showModal(); }

function update(dt, t) {
  // input → world-space wish direction, relative to camera yaw
  let ix = joy.x + (pressed("KeyD", "ArrowRight") ? 1 : 0) - (pressed("KeyA", "ArrowLeft") ? 1 : 0);
  let iz = joy.y + (pressed("KeyS", "ArrowDown") ? 1 : 0) - (pressed("KeyW", "ArrowUp") ? 1 : 0);
  const il = Math.hypot(ix, iz); if (il > 1) { ix /= il; iz /= il; }
  const wish = tmp.set(ix, 0, iz).applyAxisAngle(up, S.camYaw).multiplyScalar(SPEED);
  S.vel.lerp(wish, 1 - Math.exp(-dt * 12));
  S.pos.x += S.vel.x * dt; S.pos.z += S.vel.z * dt;
  if (il > 0.1) S.yaw = Math.atan2(-S.vel.x, -S.vel.z);

  // bounds
  if (!S.done[1] && S.pos.z < GATE_Z + 0.6) { S.pos.z = GATE_Z + 0.6; if (S.vel.z < 0) say(1, `Cổng đang khóa — thu thập ${SHARDS - S.shards} mảnh code nữa.`); }
  S.pos.z = THREE.MathUtils.clamp(S.pos.z, Z[5] + 1, Z[0] - 1);
  const hw = halfW(S.pos.z);
  if (S.pos.y > -0.5) S.pos.x = THREE.MathUtils.clamp(S.pos.x, -hw, hw);

  // jump / gravity, coyote time + jump buffer keep it forgiving
  S.jumpBuf -= dt; S.coyote -= dt;
  if (S.jumpBuf > 0 && (S.grounded || S.coyote > 0)) { S.vy = JUMP; S.grounded = false; S.coyote = 0; S.jumpBuf = 0; }
  S.vy -= GRAV * dt; S.pos.y += S.vy * dt;
  const floor = overGap(S.pos.z) ? -Infinity : 0;
  if (S.pos.y <= floor && S.pos.y > -0.6) { S.pos.y = 0; S.vy = 0; if (!S.grounded) S.grounded = true; S.coyote = 0.12; }
  else if (S.grounded) { S.grounded = false; }
  if (S.pos.y < -10) { S.pos.set(0, 2, GAP[0] + 5); S.vy = 0; S.vel.set(0, 0, 0); say(2, "Thử lại nhé — giữ W rồi nhấn Space ngay mép vạch sáng."); }
  if (S.grounded && S.pos.z < GAP[1] - 0.5 && S.pos.z > Z[3]) complete(2);

  // zone
  const zone = zoneOf(S.pos.z);
  if (zone !== S.zone) { S.zone = zone; say(zone, CH[zone].lines[0] && zone === 3 ? CH[3].lines[0] : `Bạn bước vào chương ${zone + 1}.`); limbs.visor.material.color.set(ACC[zone]).multiplyScalar(3); trail.m.material.color.set(ACC[zone]).multiplyScalar(2); document.documentElement.style.setProperty("--acc", ACC[zone]); }
  filters.hidden = zone !== 3;
  [...chapsEl.children].forEach((li, i) => li.classList.toggle("here", i === zone));

  // story nodes
  for (const n of nodes) {
    n.m.position.y = 1.6 + Math.sin(t * 2 + n.i) * 0.15;
    if (!n.seen && n.m.position.distanceTo(tmp.copy(S.pos).setY(1.6)) < 3.5) {
      n.seen = true; n.m.material.color.multiplyScalar(0.4); say(n.ch, CH[n.ch].lines[n.i]);
      if (nodes.filter((x) => x.ch === n.ch).every((x) => x.seen)) { if (n.ch === 0) complete(0); }
    }
  }
  if (S.pos.z < -300 && !S.done[4]) { complete(4); showFinal(); }

  // shards
  shards.forEach((s, i) => {
    if (!s.visible) return;
    s.rotation.y = t * 2; s.position.y = 1.4 + Math.sin(t * 3 + i) * 0.2;
    if (s.position.distanceTo(tmp.copy(S.pos).setY(1.4)) < 1.6) {
      s.visible = false; S.shards++;
      say(1, `${CH[1].lines[i % CH[1].lines.length]} (${S.shards}/${SHARDS} mảnh code)`);
      if (S.shards >= SHARDS) { complete(1); toast("Cổng chương 3 đã mở"); }
    }
  });
  if (S.done[1]) { gateField.material.opacity = Math.max(0, gateField.material.opacity - dt * 0.5); gateField.visible = gateField.material.opacity > 0; }
  else gateField.material.opacity = 0.2 + Math.sin(t * 3) * 0.06;

  // trophy wall: nearby cards detach into a halo around the avatar
  const near = zone === 3 ? cards.filter((c) => c.on).map((c) => [c, c.home.distanceTo(S.pos)]).filter(([, d]) => d < 9).sort((a, b) => a[1] - b[1]).slice(0, 6).map(([c]) => c) : [];
  let hi = 0;
  for (const c of cards) {
    const want = near.includes(c) ? 1 : 0;
    c.haloT += (want - c.haloT) * (1 - Math.exp(-dt * 4));
    if (want) discover(c);
    if (c.haloT < 0.01) { if (c.haloT !== 0) { c.haloT = 0; c.m.position.copy(c.home); c.m.quaternion.copy(c.homeQ); c.m.scale.set(2.3, 1.44, 1); } continue; }
    const ang = t * 0.5 + ((want ? near.indexOf(c) : hi++) / Math.max(1, near.length)) * Math.PI * 2;
    tmp.set(S.pos.x + Math.cos(ang) * 2.6, S.pos.y + 1.6 + Math.sin(t * 2 + ang) * 0.25, S.pos.z + Math.sin(ang) * 2.6);
    c.m.position.lerpVectors(c.home, tmp, c.haloT);
    c.m.lookAt(camera.position); c.m.quaternion.slerp(c.homeQ, 1 - c.haloT);
    c.m.scale.set(2.3 - c.haloT * 1, 1.44 - c.haloT * 0.63, 1);
  }
  syncRims();
  const nearest = near[0];
  $("#when").textContent = zone === 3 && nearest ? `${nearest.p.month ? "Tháng " + nearest.p.month + " · " : ""}${nearest.p.year}` : CH[zone].years;
  const prog = THREE.MathUtils.clamp((Z[zone] - S.pos.z) / (Z[zone] - Z[zone + 1]), 0, 1);
  $("#marker").style.left = ((zone + prog) / 5) * 100 + "%";

  // avatar pose
  avatar.position.copy(S.pos);
  avatar.rotation.y += (((S.yaw - avatar.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * (1 - Math.exp(-dt * 12));
  const sp = Math.hypot(S.vel.x, S.vel.z) / SPEED, sw = Math.sin(t * 12) * 0.9 * sp;
  limbs.la.rotation.x = sw; limbs.ra.rotation.x = -sw; limbs.ll.rotation.x = -sw; limbs.rl.rotation.x = sw;
  if (!S.grounded) { limbs.la.rotation.x = limbs.ra.rotation.x = -2.4; limbs.ll.rotation.x = 0.5; limbs.rl.rotation.x = -0.3; }
  avatar.children[0].position.y = 1.15 + (S.grounded ? Math.sin(t * (sp > 0.1 ? 24 : 2.5)) * (sp > 0.1 ? 0.04 : 0.03) : 0);
  trail.t -= dt;
  if (trail.t <= 0 && (sp > 0.2 || !S.grounded)) { trail.t = 0.03; trail.pos.set([S.pos.x, S.pos.y + 0.9, S.pos.z], (trail.k++ % trail.n) * 3); trail.m.geometry.attributes.position.needsUpdate = true; }

  motes.rotation.y = Math.sin(t * 0.05) * 0.02;

  // camera
  const off = tmp.set(0, 3.4, 7.5).applyAxisAngle(up, S.camYaw);
  camPos.lerp(off.add(S.pos), 1 - Math.exp(-dt * 5));
  camLook.lerp(new THREE.Vector3(S.pos.x, Math.max(S.pos.y, -2) + 1.4, S.pos.z - 2), 1 - Math.exp(-dt * 8));
  camera.position.copy(camPos); camera.lookAt(camLook);
}

let raf = 0;
function frame() {
  raf = requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (!modalOpen()) update(dt, clock.elapsedTime);
  composer.render();
}
document.addEventListener("visibilitychange", () => {
  if (!S.running) return;
  if (document.hidden) { cancelAnimationFrame(raf); raf = 0; keys.clear(); }
  else if (!raf) { clock.getDelta(); frame(); }
});
addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < 1 ? 80 : 60; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
});

// idle preview behind the start screen
update(0.016, 0); composer.render();

$("#play").onclick = () => {
  $("#start").hidden = true; $("#hud").hidden = false; $("#timeline").hidden = false; $("#touch").hidden = !isTouch;
  S.running = true; clock.getDelta(); frame(); canvas.focus?.();
  say(0, "Đi về phía trước (W / ↑). Chạm vào các quả cầu sáng để đọc câu chuyện.");
};

// debug/test hook: lets automated checks teleport and read state
window.__leap = { S, cards, complete, tp: (z, x = 0) => { S.pos.set(x, 0, z); S.vy = 0; } };
