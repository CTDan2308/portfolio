const OWNER = "Chu Thế Dân"; // chưa xác nhận — sửa tên ở đây duy nhất

document.documentElement.classList.add("js");

const CATS = {
  ops: "Quản trị doanh nghiệp",
  edu: "Giáo dục & STEM",
  bid: "Hồ sơ thầu & catalog",
  life: "Cộng đồng & đời sống",
  ai: "AI & thử nghiệm",
};
const START = 2020;
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

function media(p, eager) {
  if (p.shot) return `<img src="shots/${esc(p.shot)}.jpg" data-shot="${esc(p.shot)}" data-id="${esc(p.id)}" alt="Ảnh chụp màn hình ${esc(p.title)}" width="1440" height="900"${eager ? "" : ' loading="lazy"'} draggable="false">`;
  return `<div class="cover c-${esc(p.cat)}" role="img" aria-label="${esc(p.title)}">${esc(p.title)}</div>`;
}
// shots may be .jpg or .png; after both fail fall back to the drawn cover
document.addEventListener("error", (e) => {
  const img = e.target;
  if (img.tagName !== "IMG" || !img.dataset.shot) return;
  if (img.src.endsWith(".jpg")) { img.src = `shots/${img.dataset.shot}.png`; return; }
  const p = byId[img.dataset.id] || { title: img.alt, cat: "ops" };
  img.outerHTML = `<div class="cover c-${p.cat}">${esc(p.title)}</div>`;
}, true);

let P = [], byId = {}, limit = 0, cat = "all";
const idx = (p) => (p.year - START) * 12 + ((p.month || 1) - 1);
const lit = (p) => idx(p) <= limit;
const date = (p) => (p.month ? `${String(p.month).padStart(2, "0")}/` : "") + p.year;

function init() {
  P = (window.PROJECTS || []).slice().sort((a, b) => idx(b) - idx(a));
  P.forEach((p) => (byId[p.id] = p));
  const S = window.STATS || {};
  const total = S.projects || S.total || P.length;
  S.since = +(S.first || S.since || START);

  document.querySelectorAll("[data-owner]").forEach((el) => (el.textContent = OWNER));
  document.title = `${OWNER} — ${total} sản phẩm tự tay làm ra`;
  $("#h1a").textContent = `${total} sản phẩm`;

  const time = $("#time");
  time.max = Math.max(...P.map(idx), 0);
  time.value = time.max;
  limit = +time.max;

  buildRing();
  buildFilters();
  renderGallery();
  buildAbout(S, total);
  const footShot = P.find((p) => p.shot);
  if (footShot) { const f = $("#footImg"); f.dataset.shot = footShot.shot; f.src = `shots/${footShot.shot}.jpg`; }

  time.addEventListener("input", () => { limit = +time.value; applyTime(); });
  applyTime();

  window.addEventListener("hashchange", fromHash);
  fromHash();
  entrances();
}

/* ---------- hero ring ---------- */
let frames = [], rot = 0, vel = 0, hover = false;
function buildRing() {
  const ring = $("#ring");
  const pick = [...P.filter((p) => p.shot), ...P.filter((p) => !p.shot)].slice(0, innerWidth < 760 ? 12 : 22);
  ring.innerHTML = pick.map((p, i) => `<a class="frame${i % 3 === 1 ? " tall" : ""}" href="#p=${esc(p.id)}" data-id="${esc(p.id)}" aria-label="${esc(p.title)}, ${p.year}" draggable="false">${media(p, true)}</a>`).join("");
  frames = [...ring.children].map((el, i) => ({ el, p: byId[el.dataset.id], a: (i / pick.length) * Math.PI * 2 }));

  const sub = $("#sub"), subText = sub.textContent;
  const on = (el) => { hover = true; ring.classList.add("hovering"); frames.forEach((f) => f.el.classList.toggle("lit", f.el === el)); const p = byId[el.dataset.id]; sub.textContent = `${p.title} · ${p.year}`; };
  const off = () => { hover = false; ring.classList.remove("hovering"); sub.textContent = subText; };
  ring.addEventListener("pointerover", (e) => { const f = e.target.closest(".frame"); if (f && e.pointerType === "mouse") on(f); });
  ring.addEventListener("pointerout", (e) => { if (e.target.closest(".frame") && !e.relatedTarget?.closest?.(".frame")) off(); });
  ring.addEventListener("focusin", (e) => on(e.target));
  ring.addEventListener("focusout", off);
  // a focused frame on the far side is rotated to the front
  ring.addEventListener("focusin", (e) => { const f = frames.find((x) => x.el === e.target); if (f) rot = Math.PI / 2 - f.a; });

  // drag / swipe with inertia
  const stage = $("#stage");
  let down = null, moved = 0, lastX = 0, lastT = 0;
  stage.addEventListener("pointerdown", (e) => { if (e.target.closest(".core")) return; down = e.clientX; lastX = e.clientX; lastT = performance.now(); moved = 0; vel = 0; });
  addEventListener("pointermove", (e) => {
    if (down === null) return;
    const dx = e.clientX - lastX, now = performance.now();
    moved += Math.abs(dx);
    if (moved > 6) stage.classList.add("dragging");
    rot += dx * 0.005;
    vel = (dx * 0.005) / Math.max(now - lastT, 1) * 16;
    lastX = e.clientX; lastT = now;
  });
  addEventListener("pointerup", () => { down = null; stage.classList.remove("dragging"); });
  stage.addEventListener("click", (e) => { if (moved > 6) { e.preventDefault(); e.stopPropagation(); } }, true);

  addEventListener("resize", place);
  const tick = () => {
    if (down === null) {
      vel *= 0.95;
      if (!hover && !reduced && Math.abs(vel) < 0.0012) rot += 0.0012;
      else rot += vel;
    }
    place();
    requestAnimationFrame(tick);
  };
  place();
  requestAnimationFrame(tick);
  // hooks for the Three.js scene in gallery.html (DOM frames stay as keyboard targets and the no-WebGL fallback)
  window.RING = { frames, rot: () => rot, on: (id) => { const f = frames.find((x) => x.p.id === id); f ? on(f.el) : off(); }, lit, onTime: null };
  window.dispatchEvent(new Event("ring-ready"));
}

function place() {
  const W = innerWidth, H = $(".hero").clientHeight, phone = W < 760;
  const rx = phone ? W * 0.66 : Math.min(560, W * 0.4);
  const ry = phone ? W * 0.66 : Math.min(310, H * 0.36);
  const cx = W / 2, cy = phone ? H * 0.47 : H * 0.48;
  for (const f of frames) {
    const t = f.a + rot, s = Math.sin(t), c = Math.cos(t);
    const depth = (s + 1) / 2; // 0 at the back (top), 1 at the front (bottom)
    const scale = 0.68 + depth * 0.36;
    const tilt = Math.max(-30, Math.min(30, (Math.atan2(ry * c, -rx * s) * 180) / Math.PI + (s > 0 ? -180 : 0)));
    const w = f.el.offsetWidth, h = f.el.offsetHeight;
    f.el.style.transform = `translate3d(${cx + rx * c - w / 2}px, ${cy + ry * s - h / 2}px, 0) rotate(${phone ? 0 : tilt * 0.35}deg) scale(${scale})`;
    f.el.style.zIndex = Math.round(depth * 100);
  }
}

/* ---------- timeline ---------- */
function applyTime() {
  const y = START + Math.floor(limit / 12), m = (limit % 12) + 1;
  const n = P.filter(lit).length;
  $("#timeOut").textContent = `${String(m).padStart(2, "0")}/${y} · ${n} sản phẩm`;
  $("#time").setAttribute("aria-valuetext", `Tháng ${m} năm ${y}, ${n} sản phẩm`);
  frames.forEach((f) => f.el.classList.toggle("off", !lit(f.p)));
  window.RING?.onTime?.();
  document.querySelectorAll("[data-pid]").forEach((el) => el.classList.toggle("off", !lit(byId[el.dataset.pid])));
}

/* ---------- gallery ---------- */
function buildFilters() {
  const box = $("#filters");
  const n = (k) => P.filter((p) => k === "all" || p.cat === k).length;
  box.innerHTML = [["all", "Tất cả"], ...Object.entries(CATS)].map(([k, v]) => `<button type="button" data-cat="${k}" aria-pressed="${k === cat}">${v} <span>${n(k)}</span></button>`).join("");
  box.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) setCat(b.dataset.cat); });
}
function setCat(k) {
  cat = k;
  document.querySelectorAll("#filters button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.cat === k));
  renderGallery();
  applyTime();
  entrances();
}

function renderGallery() {
  const list = P.filter((p) => cat === "all" || p.cat === cat);
  const featured = list.filter((p) => p.shot).slice(0, 8);
  const rest = list.filter((p) => !featured.includes(p));
  $("#scatter").innerHTML = featured.map((p, i) => `
    <figure class="piece" data-pid="${esc(p.id)}" style="grid-row:${i + 1}" data-rise>
      <button type="button" data-open="${esc(p.id)}">
        <figcaption class="name">${esc(p.title)} · ${date(p)}</figcaption>
        <div class="media">${media(p)}</div>
      </button>
      <p class="desc">${esc(p.blurb)}</p>
    </figure>`).join("") + (featured.length > 1 ? `<p class="remark" style="grid-row:2" data-rise>Phần lớn ra đời trong sáu tháng gần đây,<br>khi công việc cần công cụ nhanh hơn.</p>` : "");
  $("#index").innerHTML = rest.map((p) => `
    <li data-pid="${esc(p.id)}"><button type="button" data-open="${esc(p.id)}"><span class="t">${esc(p.title)}</span><span class="c">${CATS[p.cat] || ""}</span><span class="y">${date(p)}</span></button></li>`).join("");
  $("#idxH").hidden = !rest.length;
}
document.addEventListener("click", (e) => { const b = e.target.closest("[data-open]"); if (b) location.hash = `p=${b.dataset.open}`; });

// pointer tilt on featured pictures
document.addEventListener("pointermove", (e) => {
  if (reduced || e.pointerType !== "mouse") return;
  const m = e.target.closest?.(".piece .media");
  document.querySelectorAll(".piece .media.tilt").forEach((x) => { if (x !== m) { x.classList.remove("tilt"); x.style.transform = ""; } });
  if (!m) return;
  const r = m.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
  m.classList.add("tilt");
  m.style.transform = `rotateY(${x * 10}deg) rotateX(${-y * 8}deg) scale(1.02)`;
});

// cursor-following preview for the index
const peek = $("#peek");
let peekId = null;
document.addEventListener("pointermove", (e) => {
  const li = e.target.closest?.("#index li");
  if (!li) { peek.classList.remove("on"); peekId = null; return; }
  if (li.dataset.pid !== peekId) { peekId = li.dataset.pid; peek.innerHTML = media(byId[peekId]); }
  peek.classList.add("on");
  const x = Math.min(e.clientX + 24, innerWidth - 384);
  peek.style.transform = `translate3d(${x}px, ${e.clientY - 112}px, 0)`;
});

/* ---------- detail dialog ---------- */
const dlg = $("#detail");
function fromHash() {
  const m = location.hash.match(/^#p=(.+)$/);
  const p = m && byId[decodeURIComponent(m[1])];
  if (!p) { if (dlg.open) dlg.close(); return; }
  $("#dMedia").innerHTML = media(p, true);
  $("#dTitle").textContent = p.title;
  $("#dDate").textContent = `Tháng ${date(p)} · ${CATS[p.cat] || ""}`;
  $("#dBlurb").textContent = p.blurb;
  $("#dTech").textContent = (p.tech || []).join(" · ");
  $("#dLink").className = "d-link";
  $("#dLink").innerHTML = p.url && !p.private ? `<a href="${esc(p.url)}" target="_blank" rel="noopener">Mở sản phẩm</a>` : p.url ? `<a href="${esc(p.url)}" target="_blank" rel="noopener">Mở sản phẩm</a> · bản nội bộ, cần tài khoản` : "Nội bộ: công cụ dùng trong công ty, không mở công khai.";
  if (!dlg.open) dlg.showModal(); // modal dialog keeps focus inside, Esc closes
}
$("#dClose").addEventListener("click", () => dlg.close());
dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
dlg.addEventListener("close", () => { if (location.hash.startsWith("#p=")) history.replaceState(null, "", location.pathname + location.search); });

/* ---------- about ---------- */
function buildAbout(S, total) {
  const now = Math.max(...P.map(idx));
  const last6 = S.last6 ?? P.filter((p) => idx(p) > now - 6).length;
  const live = S.live ?? P.filter((p) => p.url && !p.private).length;
  const years = (S.until || START + Math.floor(now / 12)) - (S.since || START) + 1;
  $("#aboutLead").textContent = `${OWNER} là CEO của Learn to Leap, công ty giáo dục STEM. Thay vì chờ phần mềm có sẵn, anh tự viết công cụ cho chính việc mình làm: quản trị công ty, dạy và học STEM, hồ sơ thầu, việc cộng đồng, và những thử nghiệm với AI.`;
  $("#stats").innerHTML = [[total, "sản phẩm tự làm"], [last6, "ra đời trong 6 tháng gần đây"], [live, "đang chạy công khai"], [years, "năm, từ " + (S.since || START)]]
    .map(([v, l]) => `<div data-rise><dt>${l}</dt><dd>${v}</dd></div>`).join("");
  $("#areas").innerHTML = Object.entries(CATS).map(([k, v]) => {
    const list = P.filter((p) => p.cat === k), p = list.find((x) => x.shot) || list[0] || { title: v, cat: k };
    return `<li data-rise><button type="button" data-cat="${k}"><div class="media">${media(p)}</div><strong>${v}</strong><span>${list.length} sản phẩm</span></button></li>`;
  }).join("");
  $("#areas").addEventListener("click", (e) => { const b = e.target.closest("[data-cat]"); if (b) { setCat(b.dataset.cat); $("#work").scrollIntoView(); } });
}

/* ---------- entrances ---------- */
let io;
function entrances() {
  document.querySelectorAll("section > h2, .about-grid > .lead, .corners").forEach((el) => el.setAttribute("data-rise", ""));
  if (!("IntersectionObserver" in window)) return document.querySelectorAll("[data-rise]").forEach((el) => el.classList.add("in"));
  io ||= new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" });
  document.querySelectorAll("[data-rise]:not(.in)").forEach((el, i) => { el.style.setProperty("--d", `${(i % 4) * 80}ms`); io.observe(el); });
  io.observe($(".foot"));
  new IntersectionObserver((es, o) => es.forEach((e) => e.isIntersecting && (e.target.classList.add("in"), o.disconnect()))).observe($(".foot"));
}

// data.js (from another agent) wins; otherwise load the sample
if (window.PROJECTS) init();
else {
  const s = document.createElement("script");
  s.src = "data.sample.js";
  s.onload = init;
  document.body.append(s);
}

