/* 내 집 보기: 바깥(집과 마당)과 안(방 구조·벽지·가전·가구·부엌·화장실·특별 방). 안은 밖의 평수와 상관없이 방을 계속 이어 붙인다.
   아이템 목록은 core.js 의 CAT, 여기서는 모양(k)을 그린다. 아이템 견본 그림(thumb)도 여기서 만든다.
   three.js, models.js, core.js, house.js, avatar.js, land.js 가 먼저 로드되어 있어야 한다. */
var EreverseRoom = (function () {
"use strict";
const T = THREE, PI = Math.PI, C = () => EreverseCore, HS = () => EreverseHouse, reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const box = (w, h, d) => new T.BoxGeometry(w, h, d), cyl = (a, b, h, n) => new T.CylinderGeometry(a, b, h, n || 18), ball = (r, n) => new T.SphereGeometry(r, n || 16, 12), cone = (r, h, n) => new T.ConeGeometry(r, h, n || 14), tor = (r, t, arc) => new T.TorusGeometry(r, t, 8, 26, arc || PI * 2), half = r => new T.SphereGeometry(r, 22, 12, 0, PI * 2, 0, PI / 2);
const gl = (c, k) => ({ emissive: c, emissiveIntensity: k || 0.6 }), M = g => HS()._maker(g), legs = (m, c, w, d, h, r) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(p => m(box(r || 0.07, h, r || 0.07), c, p[0] * (w / 2 - 0.05), h / 2, p[1] * (d / 2 - 0.05)));
/* ---------- 벽지와 바닥 무늬 ---------- */
const canv = {}, texs = {};
function draw(k, c, c2) {
  const key = k + c + c2; if (canv[key]) return canv[key];
  const cv = document.createElement("canvas"), W = 160; cv.width = cv.height = W; const x = cv.getContext("2d"), R = EreverseLand.rng(7); x.fillStyle = c; x.fillRect(0, 0, W, W); x.fillStyle = x.strokeStyle = c2;
  const dot = (a, b, r) => { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); }, grid = (n, f) => { for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) f((i + (j % 2) * 0.5 + 0.25) * W / n, (j + 0.5) * W / n, i + j); };
  if (k === "stripe") for (let i = 0; i < 4; i++) x.fillRect(i * 40, 0, 18, W);
  else if (k === "dot") grid(4, (a, b) => dot(a, b, 7));
  else if (k === "cloud") grid(2, (a, b) => { dot(a, b, 11); dot(a + 13, b + 3, 8); dot(a - 13, b + 3, 8); x.fillRect(a - 18, b + 3, 37, 8); });
  else if (k === "check") { x.globalAlpha = 0.5; for (let i = 0; i < 4; i++) { x.fillRect(i * 40, 0, 20, W); x.fillRect(0, i * 40, W, 20); } x.globalAlpha = 1; }
  else if (k === "flower") grid(3, (a, b, i) => { for (let q = 0; q < 5; q++) dot(a + Math.cos(q * 1.257) * 6, b + Math.sin(q * 1.257) * 6, 5); x.fillStyle = "#ffd33d"; dot(a, b, 4); x.fillStyle = c2; });
  else if (k === "wood") for (let i = 0; i < 4; i++) { x.fillRect(i * 40, 0, 2, W); x.globalAlpha = 0.35; for (let j = 0; j < 5; j++) x.fillRect(i * 40 + 6 + R() * 28, R() * 120, 1.5, 30 + R() * 40); x.globalAlpha = 1; }
  else if (k === "plank") for (let i = 0; i < 4; i++) { x.fillRect(0, i * 40, W, 2); x.fillRect(((i * 67) % 160), i * 40, 2, 40); x.globalAlpha = 0.25; for (let j = 0; j < 4; j++) x.fillRect(R() * 120, i * 40 + 6 + R() * 30, 30 + R() * 30, 1.5); x.globalAlpha = 1; }
  else if (k === "brick") { for (let j = 0; j < 8; j++) { x.fillRect(0, j * 20, W, 2); for (let i = 0; i < 4; i++) x.fillRect(i * 40 + (j % 2) * 20, j * 20, 2, 20); } }
  else if (k === "dia") grid(4, (a, b) => { x.beginPath(); x.moveTo(a, b - 14); x.lineTo(a + 9, b); x.lineTo(a, b + 14); x.lineTo(a - 9, b); x.fill(); });
  else if (k === "star") grid(4, (a, b, i) => { const r = 4 + (i % 3) * 2; x.beginPath(); for (let q = 0; q < 10; q++) { const s = q % 2 ? r * 0.45 : r, t = q * 0.628 - 1.57; x.lineTo(a + Math.cos(t) * s, b + Math.sin(t) * s); } x.fill(); });
  else if (k === "leaf") grid(3, (a, b, i) => { x.save(); x.translate(a, b); x.rotate(i * 1.1); [[0, 0], [0.9, 0], [-0.9, 0]].forEach(q => { x.save(); x.rotate(q[0]); x.beginPath(); x.ellipse(0, -10, 4.5, 11, 0, 0, 7); x.fill(); x.restore(); }); x.restore(); });
  else if (k === "space") { for (let i = 0; i < 46; i++) { x.fillStyle = ["#ffffff", c2, "#8ff4ff"][i % 3]; dot(R() * W, R() * W, 0.8 + R() * 1.6); } x.fillStyle = "#e8a870"; dot(50, 55, 13); x.strokeStyle = "#ffe9a8"; x.lineWidth = 3; x.beginPath(); x.ellipse(50, 55, 22, 6, -0.35, 0, 7); x.stroke(); x.fillStyle = "#5fb8ff"; dot(118, 112, 9); }
  else if (k === "tile") { for (let i = 0; i < 4; i++) { x.fillRect(i * 40, 0, 2, W); x.fillRect(0, i * 40, W, 2); } }
  else x.fillRect(0, 118, W, 2);
  return (canv[key] = cv);
}
function pmat(k, c, c2) { const key = k + c + c2; if (!texs[key]) { const t = new T.CanvasTexture(draw(k, c, c2)); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; texs[key] = new T.MeshLambertMaterial({ map: t, side: T.DoubleSide }); EreverseModels.SHARED.add(texs[key]); } return texs[key]; }

/* ---------- 가전과 가구: 가운데가 (0,0), 바닥이 0, 앞은 +z. 크기 [가로, 세로], 놓는 방 ---------- */
const V = {
  tv: [2, 0.6, "live", (m, a, b) => { m(box(1.9, 0.4, 0.5), "#8a5a32", 0, 0.2, 0); m(box(1.6, 0.92, 0.08), a, 0, 1, 0); m(box(1.48, 0.8, 0.02), b, 0, 1, 0.05, gl("#1c6fa0", 0.7)); m(box(0.5, 0.06, 0.2), a, 0, 0.45, 0); m(ball(0.13), "#ffd33d", 0.4, 1.15, 0.055, gl("#c88a10")).scale.z = 0.1; }],
  aircon: [1.4, 0.4, "live", (m, a, b) => { m(box(1.3, 0.42, 0.32), a, 0, 1.95, -0.02); m(box(1.1, 0.05, 0.04), b, 0, 1.8, 0.15, gl(b, 0.6)); [-0.3, 0, 0.3].forEach(x => m(box(0.05, 0.3, 0.02), "#cdeeff", x, 1.55, 0.18, { transparent: true, opacity: 0.6 })); }, "wall"],
  pc: [1.5, 0.8, "bed", (m, a, b) => { m(box(1.4, 0.07, 0.7), "#c99a66", 0, 0.72, 0); legs(m, "#59636f", 1.4, 0.7, 0.7); m(box(0.8, 0.5, 0.05), a, -0.1, 1.12, -0.15); m(box(0.72, 0.42, 0.02), b, -0.1, 1.12, -0.115, gl("#1f8a6a", 0.7)); m(box(0.1, 0.16, 0.1), a, -0.1, 0.83, -0.15); m(box(0.55, 0.03, 0.18), "#ffffff", -0.1, 0.77, 0.14); m(box(0.22, 0.5, 0.5), a, 0.55, 0.3, 0); m(box(0.02, 0.4, 0.05), "#ff7ad0", 0.55, 0.3, 0.26, gl("#e040b0", 0.9)); m(box(0.45, 0.06, 0.42), "#e0483c", -0.1, 0.45, 0.65); m(cyl(0.04, 0.04, 0.4, 8), "#59636f", -0.1, 0.22, 0.65); m(box(0.45, 0.5, 0.06), "#e0483c", -0.1, 0.75, 0.86); }],
  washer: [0.8, 0.8, "bath", (m, a, b) => { m(box(0.74, 0.95, 0.7), a, 0, 0.48, 0); m(tor(0.24, 0.045), "#c9d0d8", 0, 0.45, 0.36); m(cyl(0.22, 0.22, 0.03).rotateX(PI / 2), b, 0, 0.45, 0.355, gl(b, 0.4)); m(box(0.7, 0.14, 0.02), "#dfe6ee", 0, 0.84, 0.355); m(ball(0.035), "#e0483c", 0.24, 0.84, 0.37); }],
  purifier: [0.5, 0.5, "live", (m, a, b) => { m(cyl(0.22, 0.25, 1, 22), a, 0, 0.5, 0); m(cyl(0.225, 0.225, 0.06, 22), b, 0, 0.85, 0, gl(b, 0.8)); m(cyl(0.16, 0.16, 0.03, 18), "#59636f", 0, 1.01, 0); }],
  floorlamp: [0.5, 0.5, "live", (m, a, b) => { m(cyl(0.2, 0.22, 0.05), a, 0, 0.03, 0); m(cyl(0.022, 0.022, 1.5, 8), a, 0, 0.78, 0); m(cyl(0.18, 0.3, 0.36, 20), b, 0, 1.6, 0, gl("#ffb830", 0.75)); }],
  vacuum: [0.6, 0.6, "live", (m, a, b) => { m(cyl(0.26, 0.26, 0.11, 24), a, 0, 0.08, 0); m(cyl(0.12, 0.12, 0.02, 18), b, 0, 0.145, 0, gl(b, 0.8)); }, "roam"],
  speaker: [0.6, 0.5, "live", (m, a, b) => { m(box(0.42, 1.1, 0.36), a, 0, 0.55, 0); [[0.3, 0.15], [0.68, 0.12], [0.94, 0.07]].forEach(p => { m(cyl(p[1], p[1], 0.03).rotateX(PI / 2), "#2b2320", 0, p[0], 0.185); m(tor(p[1], 0.018), b, 0, p[0], 0.195); }); }],
  fan: [0.6, 0.5, "live", (m, a, b) => { m(cyl(0.2, 0.22, 0.05), a, 0, 0.03, 0); m(cyl(0.025, 0.025, 0.9, 8), a, 0, 0.48, 0); m(tor(0.3, 0.02), a, 0, 1.1, 0.06); [0, 1, 2].forEach(i => { const q = m(box(0.13, 0.27, 0.02), b, Math.sin(i * 2.094) * 0.14, 1.1 + Math.cos(i * 2.094) * 0.14, 0.05); q.rotation.z = -i * 2.094; }); m(ball(0.06), a, 0, 1.1, 0.07); }],
  arcade: [0.8, 0.8, "play", (m, a, b) => { m(box(0.7, 1.75, 0.55), a, 0, 0.88, -0.08); m(box(0.7, 0.12, 0.34), b, 0, 0.92, 0.3).rotation.x = 0.2; m(box(0.56, 0.5, 0.02), "#5ff0ff", 0, 1.3, 0.205, gl("#12a0d8", 0.8)); m(box(0.72, 0.2, 0.06), b, 0, 1.66, 0.21, gl("#c88a10", 0.8)); m(cyl(0.02, 0.02, 0.14, 6), "#222222", -0.18, 1.04, 0.3); m(ball(0.05), "#e0483c", -0.18, 1.12, 0.3); [0.05, 0.18].forEach((x, i) => m(cyl(0.04, 0.04, 0.03), ["#58b947", "#e0483c"][i], x, 1, 0.32)); }],
  holo: [1.6, 0.8, "live", (m, a, b) => { m(cyl(0.6, 0.7, 0.16, 28), "#f3f5f8", 0, 0.08, 0); m(cyl(0.5, 0.5, 0.02, 28), a, 0, 0.17, 0, gl(a, 0.9)); m(cyl(0.75, 0.42, 1.3, 28), a, 0, 0.85, 0, { transparent: true, opacity: 0.18, emissive: 0x22c4e4 }); m(ball(0.34), b, 0, 1.1, 0, gl("#7a3bff", 0.7)); m(tor(0.55, 0.03).rotateX(1.3), "#ffe9a8", 0, 1.1, 0, gl("#ffb020", 0.9)); }],
  bot: [0.6, 0.6, "live", (m, a, b) => { m(cyl(0.2, 0.26, 0.5, 20), a, 0, 0.35, 0); m(ball(0.27), a, 0, 0.82, 0); m(box(0.34, 0.16, 0.06), "#1c2a40", 0, 0.84, 0.235); [-0.08, 0.08].forEach(x => m(ball(0.035), b, x, 0.85, 0.27, gl(b, 0.95))); m(cyl(0.012, 0.012, 0.2, 6), "#8b95a5", 0, 1.16, 0); m(ball(0.05), b, 0, 1.27, 0, gl(b, 0.9)); [-1, 1].forEach(s => m(ball(0.08), "#c9d0d8", s * 0.29, 0.42, 0.06)); }, "roam"],
  bed: [1.7, 2.2, "bed", (m, a, b) => { m(box(1.6, 0.3, 2.1), "#c99a66", 0, 0.2, 0); m(box(1.5, 0.2, 2), b, 0, 0.42, 0); m(box(1.54, 0.14, 1.35), a, 0, 0.5, 0.35); m(box(1.6, 0.9, 0.12), "#a9713f", 0, 0.5, -1.05); [-0.36, 0.36].forEach(x => m(ball(0.26), "#ffffff", x, 0.58, -0.68).scale.set(1.15, 0.42, 0.8)); }],
  bunk: [1.3, 2.2, "bed", (m, a, b) => { [[-0.58, -1], [0.58, -1], [-0.58, 1], [0.58, 1]].forEach(p => m(box(0.1, 2, 0.1), a, p[0], 1, p[1])); [0.35, 1.4].forEach((y, i) => { m(box(1.2, 0.12, 2.05), a, 0, y, 0); m(box(1.08, 0.16, 1.95), "#ffffff", 0, y + 0.13, 0); m(box(1.1, 0.1, 1.2), i ? "#5fbfe0" : b, 0, y + 0.22, 0.35); m(box(0.7, 0.12, 0.35), "#fff6dc", 0, y + 0.26, -0.75); }); [0.35, 0.65, 0.95, 1.25].forEach(y => m(box(0.42, 0.05, 0.05), a, 0.32, y, 1.08)); m(box(0.05, 1.5, 0.05), a, 0.1, 0.8, 1.08); m(box(1.2, 0.08, 0.06), a, 0, 1.78, 1); }],
  sofa: [2.2, 1, "live", (m, a, b) => { m(box(2, 0.34, 0.8), a, 0, 0.3, 0); m(box(2, 0.6, 0.24), a, 0, 0.62, -0.32); [-1, 1].forEach(s => { m(box(0.24, 0.55, 0.85), a, s * 0.95, 0.36, 0); m(box(0.8, 0.16, 0.6), b, s * 0.41, 0.52, 0.08); }); const c = m(box(0.36, 0.36, 0.13), "#ffd33d", 0.55, 0.75, -0.08); c.rotation.set(-0.25, 0, 0.4); }],
  desk: [1.5, 0.9, "bed", (m, a, b) => { m(box(1.4, 0.07, 0.65), a, 0, 0.74, -0.05); legs(m, b, 1.4, 0.65, 0.72); m(box(0.4, 0.4, 0.55), a, 0.45, 0.5, -0.05); [["#e0483c", 0], ["#3f8fe0", 0.06], ["#58b947", 0.12]].forEach(q => m(box(0.34, 0.055, 0.24), q[0], -0.45, 0.81 + q[1], -0.15)); m(cyl(0.02, 0.02, 0.35, 6), b, 0.45, 0.95, -0.2); m(cone(0.13, 0.14), "#ffe08a", 0.4, 1.15, -0.14, gl("#c88a10")); m(box(0.45, 0.05, 0.42), b, 0, 0.45, 0.55); legs(sub(m, 0, 0, 0.55), b, 0.45, 0.42, 0.44, 0.05); m(box(0.45, 0.5, 0.05), b, 0, 0.72, 0.75); }],
  bookcase: [1.4, 0.5, "live", (m, a, b) => { m(box(1.3, 1.9, 0.06), a, 0, 0.95, -0.16); [-0.64, 0.64].forEach(x => m(box(0.07, 1.9, 0.38), a, x, 0.95, 0)); [0.04, 0.5, 0.96, 1.42, 1.88].forEach(y => m(box(1.34, 0.07, 0.38), a, 0, y, 0)); for (let r = 0; r < 4; r++) for (let i = 0; i < 9; i++) if ((i + r * 2) % 7) m(box(0.1, 0.27 + (i * 5 % 4) * 0.03, 0.24), [b, "#e0483c", "#f6c53a", "#58b947", "#9a5bd0", "#ffffff"][(i + r) % 6], -0.53 + i * 0.13, 0.23 + r * 0.46, 0.02); }],
  closet: [1.4, 0.7, "bed", (m, a, b) => { m(box(1.3, 1.95, 0.6), a, 0, 0.98, 0); [-1, 1].forEach(s => { m(box(0.6, 1.8, 0.04), "#fff6e2", s * 0.31, 1, 0.31); m(box(0.42, 1.5, 0.02), a, s * 0.31, 1, 0.335); m(ball(0.035), b, s * 0.07, 1, 0.35); }); m(box(1.4, 0.08, 0.68), b, 0, 1.98, 0); }],
  table: [1.9, 1.9, "kitchen", (m, a, b) => { m(cyl(0.6, 0.6, 0.07, 28), a, 0, 0.72, 0); m(cyl(0.07, 0.07, 0.7, 10), a, 0, 0.36, 0); m(cyl(0.32, 0.36, 0.05), a, 0, 0.03, 0); m(cyl(0.2, 0.2, 0.012, 22), "#ffffff", 0, 0.76, 0); m(cyl(0.07, 0.05, 0.16), "#7cc6ef", 0, 0.84, 0); [["#f28aa0", -0.05], ["#ffd33d", 0.05]].forEach(q => m(ball(0.06), q[0], q[1], 0.98, 0)); [0, 1, 2, 3].forEach(i => { const s = sub(m, Math.sin(i * PI / 2) * 0.75, 0, Math.cos(i * PI / 2) * 0.75, i * PI / 2); s(cyl(0.2, 0.2, 0.06), b, 0, 0.42, 0); s(cyl(0.04, 0.12, 0.4, 8), a, 0, 0.2, 0); s(box(0.36, 0.4, 0.05), a, 0, 0.68, 0.17); }); }],
  rocker: [0.9, 1.1, "live", (m, a, b) => { [-0.28, 0.28].forEach(x => { const t = m(tor(0.75, 0.035, 1.3), a, x, 0.76, 0); t.rotation.set(0, PI / 2, 0); t.geometry.rotateZ(-PI / 2 - 0.65); m(box(0.05, 0.4, 0.05), a, x, 0.24, 0.2); m(box(0.05, 0.4, 0.05), a, x, 0.24, -0.2); m(box(0.06, 0.05, 0.6), a, x * 1.1, 0.7, 0.02); }); m(box(0.6, 0.12, 0.55), b, 0, 0.46, 0); const k = m(box(0.6, 0.8, 0.08), a, 0, 0.85, -0.3); k.rotation.x = -0.2; m(box(0.5, 0.6, 0.08), b, 0, 0.82, -0.24).rotation.x = -0.2; }],
  rug: [2.4, 2.4, "live", (m, a, b) => { [[1.2, a], [0.95, "#fff6e2"], [0.72, b], [0.4, a]].forEach((q, i) => m(cyl(q[0], q[0], 0.02, 36), q[1], 0, 0.012 + i * 0.008, 0)); }, "rug"],
  plant: [0.7, 0.7, "live", (m, a, b) => { m(cyl(0.24, 0.17, 0.36), b, 0, 0.18, 0); m(cyl(0.21, 0.21, 0.02), "#6b4428", 0, 0.36, 0); for (let i = 0; i < 9; i++) { const l = m(ball(0.2), i % 2 ? a : "#7cc46a", Math.sin(i * 2.4) * 0.2, 0.68 + i * 0.075, Math.cos(i * 2.4) * 0.2); l.scale.set(0.55, 1.35, 0.3); l.rotation.set(Math.cos(i * 2.4) * 0.6, i * 2.4, 0); } }],
  mirror: [0.8, 0.5, "bed", (m, a, b) => { const q = m(box(0.66, 1.6, 0.07), a, 0, 0.88, 0); const r = m(box(0.54, 1.46, 0.02), b, 0, 0.88, 0.045, gl("#5f8fa8", 0.5)); q.rotation.x = r.rotation.x = -0.08; [[-0.08, 1.2], [0.05, 1.05]].forEach(p => { const s = m(box(0.05, 0.5, 0.01), "#ffffff", p[0], p[1], 0.05); s.rotation.set(-0.08, 0, -0.6); }); [-0.28, 0.28].forEach(x => m(box(0.06, 0.08, 0.4), a, x, 0.04, 0)); }],
  bean: [1, 1, "live", (m, a, b) => { m(ball(0.48), a, 0, 0.3, 0).scale.set(1, 0.65, 1); m(ball(0.34), a, 0, 0.55, -0.2).scale.set(1.1, 1, 0.75); m(ball(0.06), b, 0, 0.9, -0.24); }],
  throne: [1.2, 1.1, "live", (m, a, b) => { m(box(1.2, 0.14, 1.1), "#8d251f", 0, 0.07, 0); m(box(0.8, 0.4, 0.7), a, 0, 0.34, 0, gl("#7a5a08", 0.4)); m(box(0.66, 0.1, 0.6), b, 0, 0.58, 0.03); m(box(0.85, 1.5, 0.12), a, 0, 1.1, -0.34, gl("#7a5a08", 0.4)); m(box(0.62, 1, 0.06), b, 0, 1.12, -0.26); [-1, 1].forEach(s => { m(box(0.12, 0.34, 0.66), a, s * 0.42, 0.72, 0, gl("#7a5a08", 0.4)); m(ball(0.09), a, s * 0.42, 0.93, 0.3, gl("#7a5a08", 0.5)); m(cone(0.1, 0.3, 4), a, s * 0.36, 2, -0.34, gl("#7a5a08", 0.5)); }); m(cone(0.13, 0.42, 4), a, 0, 2.05, -0.34, gl("#7a5a08", 0.5)); m(new T.OctahedronGeometry(0.09), "#e0483c", 0, 1.72, -0.26, gl("#8d1f18")); }],
  canopy: [1.9, 2.3, "bed", (m, a, b) => { [[-0.85, -1.05], [0.85, -1.05], [-0.85, 1.05], [0.85, 1.05]].forEach(p => { m(cyl(0.05, 0.05, 2.1, 10), "#ffd98a", p[0], 1.05, p[1]); m(ball(0.09), "#ffd98a", p[0], 2.14, p[1]); const q = m(cyl(0.11, 0.17, 1.6, 10), a, p[0] * 0.98, 1.2, p[1] * 0.98); q.scale.z = 1.2; }); m(box(1.8, 0.1, 2.2), a, 0, 2.05, 0); m(box(1.86, 0.2, 2.26), b, 0, 1.94, 0); m(box(1.7, 0.42, 2.1), b, 0, 0.26, 0); m(box(1.72, 0.14, 1.4), a, 0, 0.53, 0.33); m(ball(0.5), "#ffd98a", 0, 0.75, -1.02).scale.set(1.2, 1, 0.15); [-0.36, 0.36].forEach(x => m(ball(0.27), "#ffffff", x, 0.62, -0.66).scale.set(1.15, 0.42, 0.8)); }]
};
function sub(m, x, y, z, ry) { const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = ry || 0; const p = m(box(0.001, 0.001, 0.001), "#ffffff", 0, 0, 0); p.parent.add(g); return M(g); }
function piece(id) { const o = C().itemOf(id), g = new T.Group(); if (V[o.k]) V[o.k][3](M(g), o.c, o.c2); return g; }

/* ---------- 부엌·화장실·특별 방: 방 크기 (w, d)에 맞춰 채운다. 뒤쪽 벽이 -z ---------- */
function kitchen(g, o, w, d) {
  const m = M(g), a = o.c, b = o.c2, z = -d / 2 + 0.36, x0 = -w / 2 + 0.1, top = o.k === "island" ? "#5a4636" : "#efe6d6", n = Math.floor(w - 0.9);
  m(box(0.78, 1.9, 0.66), o.id === "ktRetro" ? a : "#e9eef2", x0 + 0.42, 0.95, z); m(box(0.8, 0.03, 0.68), b, x0 + 0.42, 1.2, z); [1.45, 0.95].forEach(y => m(box(0.05, 0.3, 0.05), "#8b95a5", x0 + 0.72, y, z + 0.36));
  for (let i = 0; i < n; i++) { const x = x0 + 1.32 + i; m(box(0.98, 0.8, 0.6), a, x, 0.4, z); m(box(0.84, 0.62, 0.02), b, x, 0.4, z + 0.31); m(box(0.3, 0.04, 0.04), "#8b95a5", x, 0.64, z + 0.34); m(box(0.98, 0.55, 0.34), a, x, 1.75, z - 0.12); m(box(0.84, 0.42, 0.02), b, x, 1.75, z + 0.06); }
  m(box(n, 0.08, 0.66), top, x0 + 0.82 + n / 2, 0.84, z); const s = x0 + 1.32, k = x0 + 0.32 + n;
  m(box(0.6, 0.02, 0.4), "#9fb4c2", s, 0.89, z); m(tor(0.1, 0.02, PI), "#c9d0d8", s, 1.05, z - 0.18); m(box(0.02, 0.18, 0.02), "#c9d0d8", s + 0.1, 0.96, z - 0.18);
  m(box(0.7, 0.03, 0.5), "#23272f", k, 0.9, z); [-0.16, 0.16].forEach(x => m(tor(0.11, 0.018).rotateX(PI / 2), "#ff8a3c", k + x, 0.92, z, gl("#e04a10", 0.8))); m(cyl(0.16, 0.14, 0.2), "#e0483c", k + 0.16, 1.03, z); m(cyl(0.17, 0.17, 0.03), "#c9d0d8", k + 0.16, 1.14, z);
  if (o.k === "island") { m(box(1.6, 0.8, 0.7), a, 0.1, 0.4, d / 2 - 0.95); m(box(1.8, 0.08, 0.9), top, 0.1, 0.84, d / 2 - 0.95); [-0.45, 0.45].forEach(x => { m(cyl(0.19, 0.19, 0.07), b, 0.1 + x, 0.62, d / 2 - 0.3); m(cyl(0.03, 0.16, 0.6, 8), "#8b95a5", 0.1 + x, 0.3, d / 2 - 0.3); }); m(half(0.2), "#ffffff", 0.1, 1.06, d / 2 - 0.95).rotation.x = PI; ["#e0483c", "#f6c53a", "#58b947"].forEach((c, i) => m(ball(0.08), c, 0.03 + i * 0.08, 1.08, d / 2 - 0.95 + (i % 2) * 0.06)); }
}
function bath(g, o, w, d) {
  const m = M(g), a = o.c, b = o.c2, L = -w / 2, Bk = -d / 2, wet = gl("#3a9ac8", 0.45), wh = o.k === "tub" ? a : "#ffffff";
  if (o.k === "round") { m(cyl(0.78, 0.7, 0.5, 30), a, L + 0.92, 0.25, Bk + 0.92); m(cyl(0.66, 0.66, 0.03, 30), b, L + 0.92, 0.5, Bk + 0.92, wet); for (let i = 0; i < 9; i++) m(ball(0.09 + (i % 3) * 0.03), "#ffffff", L + 0.92 + Math.sin(i * 2.4) * 0.42, 0.55, Bk + 0.92 + Math.cos(i * 2.4) * 0.42, { transparent: true, opacity: 0.85 }); }
  else if (o.k === "shower") { m(box(1.1, 0.08, 1.1), "#ffffff", L + 0.65, 0.04, Bk + 0.65); m(box(0.03, 1.8, 1.1), b, L + 1.2, 0.95, Bk + 0.65, { transparent: true, opacity: 0.4, emissive: 0x2a6a80 }); m(box(1.1, 0.03, 0.03), a, L + 0.65, 1.85, Bk + 1.2); m(cyl(0.02, 0.02, 1.4, 6), a, L + 0.6, 1.2, Bk + 0.12); m(cyl(0.18, 0.1, 0.06), a, L + 0.6, 1.88, Bk + 0.3); for (let i = 0; i < 7; i++) m(box(0.012, 0.5, 0.012), "#9fdcf5", L + 0.6 + Math.sin(i * 2.4) * 0.12, 1.45 - (i % 3) * 0.25, Bk + 0.3 + Math.cos(i * 2.4) * 0.12); }
  else { m(box(0.85, 0.5, 1.6), wh, L + 0.55, 0.27, Bk + 0.95); m(box(0.66, 0.03, 1.4), "#9fdcf5", L + 0.55, 0.52, Bk + 0.95, wet); m(ball(0.1), "#ffd33d", L + 0.55, 0.6, Bk + 1.2); m(ball(0.065), "#ffd33d", L + 0.55, 0.72, Bk + 1.24); m(cone(0.025, 0.06, 6).rotateX(PI / 2), "#f08a2c", L + 0.55, 0.72, Bk + 1.33); for (let i = 0; i < 5; i++) m(ball(0.09), "#ffffff", L + 0.4 + (i % 3) * 0.15, 0.55, Bk + 0.5 + (i % 2) * 0.13); m(box(0.05, 0.25, 0.05), "#c9d0d8", L + 0.55, 0.62, Bk + 0.18); }
  const x = w / 2 - 0.5; m(box(0.4, 0.42, 0.2), "#ffffff", x, 0.6, Bk + 0.18); m(cyl(0.21, 0.16, 0.38, 18), "#ffffff", x, 0.2, Bk + 0.5).scale.z = 1.25; m(cyl(0.22, 0.22, 0.05, 18), b === "#ffffff" ? "#f28aa8" : b, x, 0.41, Bk + 0.5).scale.z = 1.25;
  const sx = L + 1.9 > x - 0.7 ? null : 0.1; const z = d / 2 - 0.5; if (sx === null || d > 2.6) { m(box(0.5, 0.7, 0.6), o.id === "btWood" ? a : "#e9eef2", w / 2 - 0.35, 0.35, z); m(half(0.22), "#ffffff", w / 2 - 0.35, 0.86, z).rotation.x = PI; m(box(0.03, 0.2, 0.03), "#c9d0d8", w / 2 - 0.15, 0.82, z); } else { m(box(0.6, 0.7, 0.5), "#e9eef2", sx, 0.35, Bk + 0.3); m(half(0.22), "#ffffff", sx, 0.86, Bk + 0.3).rotation.x = PI; }
  m(cyl(0.5, 0.5, 0.02, 24), "#ffe3ec", 0.2, 0.02, 0.35).scale.z = 0.7;
}
const EX = {
  study: { n: "서재", f: ["plank", "#8a5a3c", "#6b4028"], p: ["wood", "#a9713f", "#7a4e2b"], go(g, m, w, d) { [-1.55, 0, 1.55].forEach(x => { const q = piece("fuBook"); q.position.set(x, 0, -d / 2 + 0.3); g.add(q); }); const q = piece("fuDesk"); q.position.set(0.3, 0, 0.6); g.add(q); m(ball(0.3), "#5fb8ff", -1.6, 0.95, 0.9); m(tor(0.34, 0.025), "#d9a441", -1.6, 0.95, 0.9); m(cyl(0.04, 0.22, 0.65, 10), "#8a5a32", -1.6, 0.32, 0.9); } },
  play: { n: "놀이방", f: ["check", "#ffe9b0", "#ffb8c8"], p: ["dot", "#fff3c4", "#f6b03c"], go(g, m, w, d) { m(cyl(1, 1, 0.4, 28), "#5fbfe0", 1.2, 0.2, 1.1); for (let i = 0; i < 30; i++) m(ball(0.12, 8), ["#e0483c", "#ffd33d", "#58b947", "#9a5bd0", "#ff8ac0"][i % 5], 1.2 + Math.sin(i * 2.4) * Math.sqrt(i / 30) * 0.85, 0.44, 1.1 + Math.cos(i * 2.4) * Math.sqrt(i / 30) * 0.85); const s = m(box(0.7, 0.06, 2), "#ffd33d", -1.3, 0.75, 0.2); s.rotation.x = 0.62; m(box(0.8, 0.08, 0.7), "#e0483c", -1.3, 1.35, -1.05); [-1.65, -0.95].forEach(x => m(box(0.08, 1.4, 0.08), "#3f8fe0", x, 0.7, -1.35)); [["#e0483c", 0, 0], ["#3f8fe0", 0.36, 0], ["#58b947", 0.18, 0.34]].forEach(b => m(box(0.32, 0.32, 0.32), b[0], 0.6 + b[1], 0.17 + b[2], -1.6)); } },
  music: { n: "음악실", f: ["plank", "#6b4a8a", "#533870"], p: ["stripe", "#e6d9f7", "#c9b3ec"], go(g, m, w, d) { m(box(1.7, 0.9, 0.9), "#23272f", -1, 0.75, -1.5); m(box(1.6, 0.05, 0.3), "#ffffff", -1, 0.9, -0.95); for (let i = 0; i < 9; i++) m(box(0.07, 0.05, 0.17), "#23272f", -1.65 + i * 0.165, 0.94, -1.0); m(box(1.7, 0.05, 0.9), "#23272f", -1, 1.6, -1.75).rotation.x = -1; m(box(0.8, 0.4, 0.35), "#8a5a32", -1, 0.25, -0.3); m(cyl(0.4, 0.4, 0.45, 22).rotateX(PI / 2), "#e0483c", 1.2, 0.42, 0.6); m(cyl(0.38, 0.38, 0.47, 22).rotateX(PI / 2), "#ffffff", 1.2, 0.42, 0.6); [[0.75, 0.3], [1.65, 0.3]].forEach(p => { m(cyl(0.22, 0.2, 0.22), "#e0483c", p[0], 0.75, p[1]); }); [[0.5, 0.9], [1.9, 0.9]].forEach(p => { m(cyl(0.02, 0.02, 1.2, 6), "#c9d0d8", p[0], 0.6, p[1]); m(cyl(0.3, 0.3, 0.02, 20), "#f2c43d", p[0], 1.2, p[1], gl("#8a6500", 0.4)); }); } },
  gym: { n: "운동방", f: ["tile", "#59636f", "#454d58"], p: ["plain", "#dfe6ee", "#7cc46a"], go(g, m, w, d) { m(box(0.9, 0.2, 1.8), "#2b2f3a", -1.3, 0.15, -0.8); m(box(0.7, 0.03, 1.6), "#7cc46a", -1.3, 0.26, -0.8); [-0.42, 0.42].forEach(x => m(box(0.06, 1.2, 0.06), "#c9d0d8", -1.3 + x, 0.8, -1.6)); m(box(0.9, 0.3, 0.08), "#2b2f3a", -1.3, 1.4, -1.58); m(cyl(0.03, 0.03, 2, 8).rotateZ(PI / 2), "#c9d0d8", 1.1, 1.1, -1.4); [0.35, 1.85].forEach(x => { m(cyl(0.34, 0.34, 0.12, 22).rotateZ(PI / 2), "#e0483c", x, 1.1, -1.4); m(box(0.08, 1.1, 0.08), "#59636f", x + (x < 1 ? 0.3 : -0.3), 0.55, -1.4); }); m(box(0.45, 0.4, 1.3), "#2b2f3a", 1.1, 0.25, -0.5); m(box(0.8, 0.03, 1.8), "#9a5bd0", 1, 0.02, 1.4); m(cyl(0.24, 0.24, 0.9, 16), "#e0483c", -1.5, 1.35, 1.2); m(cyl(0.02, 0.02, 0.6, 5), "#59636f", -1.5, 2.05, 1.2); } },
  green: { n: "온실방", f: ["tile", "#cfe6c4", "#a9cf9a"], p: ["leaf", "#e6f5da", "#7cc46a"], go(g, m, w, d) { [[-1.8, -1.8], [-0.7, -1.9], [0.5, -1.9], [1.7, -1.8], [-1.9, 0], [1.9, 0.4]].forEach((p, i) => { const q = piece("fuPlant"); q.position.set(p[0], 0, p[1]); q.scale.setScalar(0.85 + (i % 3) * 0.25); g.add(q); }); m(box(2, 0.4, 0.9), "#9a6b42", 0, 0.2, 1.3); for (let i = 0; i < 12; i++) m(new T.IcosahedronGeometry(0.13, 0), ["#f28aa0", "#ffd33d", "#ffffff", "#b07be8"][i % 4], -0.8 + (i % 6) * 0.32, 0.5, 1.1 + Math.floor(i / 6) * 0.4); m(cyl(0.5, 0.56, 0.3, 24), "#cfd6de", 0.1, 0.15, -0.3); m(cyl(0.44, 0.44, 0.02, 24), "#6fc8ee", 0.1, 0.31, -0.3, gl("#1d6f99", 0.5)); m(cone(0.12, 0.5, 8), "#e2f7ff", 0.1, 0.55, -0.3, { transparent: true, opacity: 0.8 }); } },
  cinema: { n: "영화관", f: ["plain", "#4a1f26", "#4a1f26"], p: ["stripe", "#7a2028", "#641820"], go(g, m, w, d) { m(box(3.8, 1.7, 0.08), "#1c1e26", 0, 1.35, -d / 2 + 0.12); m(box(3.6, 1.5, 0.02), "#cfeaff", 0, 1.35, -d / 2 + 0.18, gl("#5f9fd0", 0.7)); m(ball(0.4), "#ffd33d", 0.8, 1.6, -d / 2 + 0.2, gl("#c88a10")).scale.z = 0.05; m(cone(0.7, 0.9, 3), "#58b947", -0.8, 1.05, -d / 2 + 0.2, gl("#2a7a1c")).scale.z = 0.05; [-2, 2].forEach(x => m(box(0.3, 2, 0.2), "#c8323c", x, 1.1, -d / 2 + 0.18)); [0.1, 1.5].forEach((z, r) => [-1.2, 0, 1.2].forEach(x => { m(box(0.9, 0.35, 0.7), "#c8323c", x, 0.3 + r * 0.25, z); m(box(0.9, 0.7, 0.2), "#a8262f", x, 0.7 + r * 0.25, z + 0.35); if (r) m(box(1.2, 0.25, 1), "#3a161b", x, 0.12, z); })); m(cyl(0.18, 0.13, 0.3), "#ffffff", 2.05, 0.6, 0.6); for (let i = 0; i < 6; i++) m(ball(0.07, 8), "#ffe9a8", 2.05 + Math.sin(i * 2) * 0.09, 0.77, 0.6 + Math.cos(i * 2) * 0.09); } },
  space: { n: "우주방", f: ["star", "#241a55", "#c79bff"], p: ["space", "#1b1740", "#c79bff"], go(g, m, w, d) { m(cyl(0.55, 0.48, 1.7, 22), "#f3f5f8", -1.3, 1.1, -1.1); m(cone(0.55, 0.9, 22), "#e8506a", -1.3, 2.4, -1.1); m(cyl(0.24, 0.24, 0.05, 18).rotateX(PI / 2), "#a8f4ff", -1.3, 1.5, -0.57, gl("#22b8f0", 0.9)); [0, 1, 2, 3].forEach(i => { const f = m(box(0.45, 0.6, 0.08), "#e8506a", -1.3 + Math.sin(i * PI / 2 + 0.8) * 0.6, 0.35, -1.1 + Math.cos(i * PI / 2 + 0.8) * 0.6); f.rotation.y = i * PI / 2 + 0.8 - PI / 2; }); [[1, 1.7, -0.8, 0.5, "#e8a870"], [1.7, 1.1, 0.6, 0.3, "#5fb8ff"], [-0.3, 1.2, 1, 0.24, "#ff9ae0"]].forEach((p, i) => { m(ball(p[3]), p[4], p[0], p[1], p[2], gl(p[4], 0.35)); if (!i) m(tor(0.8, 0.05).rotateX(1.25), "#ffe9a8", p[0], p[1], p[2], gl("#ffb020", 0.8)); }); m(cyl(0.9, 1, 0.12, 6), "#5a4a9a", 1, 0.06, 1.3); m(tor(0.9, 0.04).rotateX(PI / 2), "#8ff4ff", 1, 0.13, 1.3, gl("#22c4e4", 0.9)); } },
  aqua: { n: "수족관방", f: ["tile", "#2f7fae", "#256a94"], p: ["cloud", "#4fb0d8", "#8fd8f0"], go(g, m, w, d) { m(box(4.2, 1.7, 0.8), "#6fd0f0", 0, 1.1, -d / 2 + 0.55, { transparent: true, opacity: 0.55, emissive: 0x1a80b0 }); m(box(4.3, 0.25, 0.9), "#1c4a68", 0, 0.13, -d / 2 + 0.55); m(box(4.3, 0.12, 0.9), "#1c4a68", 0, 2, -d / 2 + 0.55); for (let i = 0; i < 9; i++) { const x = -1.8 + i * 0.45, y = 0.7 + (i * 5 % 7) * 0.17, c = ["#ff8a3c", "#ffd33d", "#ff7ab0", "#9a5bd0"][i % 4]; m(ball(0.13, 10), c, x, y, -d / 2 + 0.85, gl(c, 0.35)).scale.set(1.3, 0.8, 0.5); m(cone(0.1, 0.14, 4).rotateZ(-PI / 2), c, x - 0.2, y, -d / 2 + 0.85); } for (let i = 0; i < 6; i++) m(cone(0.08, 0.6, 5), "#3fae6a", -1.7 + i * 0.65, 0.55, -d / 2 + 0.7); m(ball(0.75), "#5a8fd8", 0.6, 0.75, 0.9).scale.set(1.35, 0.8, 0.85); m(ball(0.6), "#eaf4ff", 0.7, 0.58, 0.9).scale.set(1.35, 0.7, 0.85); [-1, 1].forEach(s => { m(ball(0.05), "#222222", 1.35, 0.95, 0.9 + s * 0.42); const f = m(ball(0.22), "#5a8fd8", -0.55, 1, 0.9 + s * 0.2); f.scale.set(0.8, 0.3, 0.9); f.rotation.x = s * 0.5; }); m(cyl(0.05, 0.1, 0.3, 8), "#bfeaff", 0.7, 1.45, 0.9, { transparent: true, opacity: 0.8 }); } }
};
/* ---------- 방 구조: [종류, x, z, 가로, 세로] (한 칸 = 1). 어떤 구조든 부엌과 화장실이 들어 있다 ---------- */
const LAY = {
  one: [["live", 0, 0, 6, 5], ["kitchen", 6, 0, 3, 3], ["bath", 6, 3, 3, 2]],
  two: [["live", 0, 0, 6, 5], ["bed", 6, 0, 4, 5], ["kitchen", 0, 5, 4, 3], ["bath", 4, 5, 3, 3]],
  three: [["bed", 0, 0, 4, 5], ["live", 4, 0, 6, 5], ["bed", 10, 0, 4, 5], ["kitchen", 4, 5, 4, 3], ["bath", 8, 5, 3, 3]],
  long: [["live", 0, 0, 5, 4], ["bed", 5, 0, 4, 4], ["bath", 9, 0, 3, 4], ["hall", 0, 4, 12, 2], ["kitchen", 0, 6, 5, 3]],
  wide: [["live", 0, 0, 10, 6], ["bed", 10, 0, 4, 4], ["bath", 10, 4, 3, 3], ["kitchen", 0, 6, 5, 3]],
  ell: [["live", 0, 0, 5, 5], ["kitchen", 5, 0, 4, 4], ["bed", 0, 5, 5, 4], ["bath", 0, 9, 4, 3]],
  palace: [["live", 0, 0, 10, 8], ["bed", 10, 0, 5, 5], ["bath", 10, 5, 4, 3], ["kitchen", 0, 8, 5, 3], ["bed", 5, 8, 5, 3]]
};
const KN = { live: "거실", bed: "방", kitchen: "부엌", bath: "화장실", hall: "복도" };
function plan(h) {
  const it = C().itemOf(h.u.room), rooms = (it ? LAY[it.k] : [["live", 0, 0, 6, 5]]).map(r => ({ kind: r[0], n: KN[r[0]], x: r[1], z: r[2], w: r[3], d: r[4] })), X = Math.max(...rooms.map(r => r.x + r.w));
  h.m.map(id => C().itemOf(id)).filter(o => o && o.step === "extra").forEach((o, i) => rooms.push({ kind: "extra", ex: EX[o.k], k: o.k, n: EX[o.k].n, x: X + Math.floor(i / 3) * 5, z: (i % 3) * 5, w: 5, d: 5 }));
  return rooms;
}
/* 집 안을 그린다. 돌려주는 값: { g, rooms, spots:{id:[x,z,rot]}, pieces } */
function inside(h) {
  const g = new T.Group(), rooms = plan(h), base = new T.Group(), m = M(base), owner = {}, key = (x, z) => x + "," + z; g.add(base);
  rooms.forEach((r, i) => { for (let x = 0; x < r.w; x++) for (let z = 0; z < r.d; z++) owner[key(r.x + x, r.z + z)] = i; });
  const pp = C().itemOf(h.u.paper), bt = C().itemOf(h.u.bath), kt = C().itemOf(h.u.kitchen), done = !!C().itemOf(h.u.room), palace = (C().itemOf(h.u.room) || {}).k === "palace";
  const floorOf = r => r.ex ? r.ex.f : !done ? ["plain", "#c4beb2", "#c4beb2"] : r.kind === "kitchen" ? ["tile", "#f0ece2", "#cfc6b4"] : r.kind === "bath" ? ["tile", bt ? (bt.c === "#ffffff" ? "#e4eff6" : bt.c) : "#e9eef2", bt ? bt.c2 : "#c9d3dc"] : palace && r.kind === "live" ? ["check", "#fff6e2", "#e3c077"] : ["plank", r.kind === "bed" ? "#d9b384" : "#c89a68", "#a87c4e"];
  const paperOf = r => r.ex ? r.ex.p : r.kind === "bath" ? ["tile", bt ? (bt.c === "#ffffff" ? "#f3f9fc" : bt.c) : "#eef2f5", "#ffffff"] : pp ? [pp.k, pp.c, pp.c2] : ["plain", "#d8d3c8", "#c9c3b6"];
  const quad = (w, hh, u0, v0) => { const q = new T.PlaneGeometry(w, hh), uv = q.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * w / 2, v0 + uv.getY(i) * hh / 2); return q; };
  /* 뒤에 다른 방이 있으면 낮은 벽으로 그려 가리지 않게 한다 */
  const hides = (x, z, side) => { for (let k = 1; k < 5; k++) for (let a = 0; a <= k; a++) if (owner[side ? key(x - k, z - a) : key(x - a, z - k)] != null) return true; return false; }, doors = {}, blocked = [];
  const cells = Object.keys(owner).map(k => k.split(",").map(Number)), shared = {};
  cells.forEach(([x, z]) => { [[0, -1], [-1, 0]].forEach((s, a) => { const o = owner[key(x + s[0], z + s[1])], me = owner[key(x, z)]; if (o != null && o !== me) { const id = Math.min(o, me) + "-" + Math.max(o, me) + "-" + a; (shared[id] = shared[id] || []).push([x, z, a]); } }); });
  Object.keys(shared).forEach(id => { const l = shared[id].sort((p, q) => p[0] - q[0] || p[1] - q[1]), d = l[Math.floor(l.length / 2)]; doors[d.join()] = 1; blocked.push(d[2] ? { x: d[0], z: d[1] + 0.5, w: 1.6, d: 1 } : { x: d[0] + 0.5, z: d[1], w: 1, d: 1.6 }); });
  cells.forEach(([x, z]) => {
    const i = owner[key(x, z)], r = rooms[i], f = floorOf(r), fl = m(quad(1, 1, x / 2, -z / 2), pmat(...f), x + 0.5, 0, z + 0.5); fl.rotation.x = -PI / 2; fl.castShadow = false;
    [[0, -1], [-1, 0]].forEach((s, a) => {
      const o = owner[key(x + s[0], z + s[1])]; if (o === i || doors[[x, z, a].join()]) return;
      const tall = o == null && !hides(x, z, a), hh = tall ? (palace && r.kind === "live" ? 3 : 2.5) : 0.95, w = m(quad(1, hh, a ? -z / 2 : x / 2, 0), pmat(...paperOf(r)), a ? x + 0.06 : x + 0.5, hh / 2, a ? z + 0.5 : z + 0.06); if (a) w.rotation.y = PI / 2; w.castShadow = false;
      m(a ? box(0.12, hh, 1.12) : box(1.12, hh, 0.12), "#efe8da", a ? x - 0.005 : x + 0.5, hh / 2 - 0.01, a ? z + 0.5 : z - 0.005); m(a ? box(0.05, 0.12, 1) : box(1, 0.12, 0.05), "#fffaf0", a ? x + 0.08 : x + 0.5, 0.06, a ? z + 0.5 : z + 0.08);
      if (tall && (a ? z - r.z : x - r.x) % 3 === 1 && r.kind !== "extra" && r.kind !== "kitchen" && r.kind !== "bath") { const q = sub(m, a ? x + 0.07 : x + 0.5, 1.6, a ? z + 0.5 : z + 0.07, a ? PI / 2 : 0); q(box(1, 0.95, 0.05), "#ffffff", 0, 0, 0); q(box(0.84, 0.79, 0.06), "#bfe8fb", 0, 0, 0.002, gl("#5fa8d0", 0.5)); q(box(0.05, 0.8, 0.07), "#ffffff", 0, 0, 0.003); q(box(0.84, 0.05, 0.07), "#ffffff", 0, 0, 0.003); q(box(1.1, 0.06, 0.14), "#ffffff", 0, -0.5, 0.03); }
    });
    if (owner[key(x, z + 1)] == null) m(box(1.12, 0.16, 0.12), "#efe8da", x + 0.5, -0.02, z + 1.03); if (owner[key(x + 1, z)] == null) m(box(0.12, 0.16, 1.12), "#efe8da", x + 1.03, -0.02, z + 0.5);
    m(box(1.12, 0.3, 1.12), "#b8ab94", x + 0.5, -0.17, z + 0.5);
  });
  rooms.forEach(r => { const q = new T.Group(); q.position.set(r.x + r.w / 2, 0, r.z + r.d / 2); base.add(q); if (r.ex) r.ex.go(q, M(q), r.w, r.d); if (r.kind === "kitchen" && kt) kitchen(q, kt, r.w, r.d); if (r.kind === "bath" && bt) bath(q, bt, r.w, r.d); });
  if (palace) { [[0.6, 0.6], [9.4, 0.6], [0.6, 7.4]].forEach(p => { m(cyl(0.2, 0.22, 3, 18), "#fffaf0", p[0], 1.5, p[1]); m(cyl(0.32, 0.22, 0.2, 18), "#f2c43d", p[0], 2.95, p[1], gl("#8a6500", 0.4)); }); m(box(1.6, 0.02, 6.5), "#c8323c", 5, 0.012, 4.6); }
  EreverseLand.bake(base);
  /* 가구 자리: 저장한 자리가 있으면 거기, 없으면 벽을 따라 알아서 놓는다 */
  const spots = {}, pieces = {}, taken = blocked.slice(), size = (o, r) => { const s = V[o.k]; return r % 2 ? [s[1], s[0]] : [s[0], s[1]]; }, hit = (a, b) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 - 0.02 && Math.abs(a.z - b.z) < (a.d + b.d) / 2 - 0.02;
  const inRoom = (x, z) => owner[key(Math.floor(x), Math.floor(z))] != null, list = h.m.map(id => C().itemOf(id)).filter(o => o && V[o.k]);
  list.forEach(o => { const p = h.p && h.p[o.id]; if (p && inRoom(p[0], p[1])) { const s = size(o, p[2]); spots[o.id] = p.slice(); if (V[o.k][4] !== "rug" && V[o.k][4] !== "wall") taken.push({ x: p[0], z: p[1], w: s[0], d: s[1] }); } });
  const homes = rooms.filter(r => !r.ex);
  list.forEach(o => {
    if (spots[o.id]) return; const def = V[o.k], kind = def[4], order = homes.slice().sort((a, b) => (b.kind === def[2]) - (a.kind === def[2]) || (a.kind === "bath" || a.kind === "kitchen" || a.kind === "hall") - (b.kind === "bath" || b.kind === "kitchen" || b.kind === "hall"));
    const good = [];
    for (const r of order) { if (good.length) break; const push = (x, z, q) => { const s = size(o, q), b = { x: x, z: z, w: s[0], d: s[1] }; if (x - s[0] / 2 < r.x + 0.08 || x + s[0] / 2 > r.x + r.w || z - s[1] / 2 < r.z + 0.08 || z + s[1] / 2 > r.z + r.d) return; if (kind === "rug") { good.push([x, z, q]); return; } if (kind === "wall") { if (owner[key(Math.floor(x), r.z - 1)] == null && !Object.values(pieces).some(p => p.wall && Math.abs(p.x - x) < 1.5)) good.push([x, z, q]); return; } if ((r.kind === "kitchen" && kt && z < r.z + 1.2) || (r.kind === "bath" && bt) || taken.some(t => hit(t, b))) return; good.push([x, z, q]); };
      if (kind === "rug") push(r.x + r.w / 2, r.z + r.d / 2 + 0.3, 0);
      else if (kind === "roam" || o.k === "table" || o.k === "bean") { for (let z = r.d - 0.7; z > 0.6; z -= 0.5) for (let x = r.w - 0.7; x > 0.6; x -= 0.5) push(r.x + x, r.z + z, 0); }
      else { const s0 = size(o, 0), s1 = size(o, 1); for (let x = s0[0] / 2 + 0.12; x < r.w; x += 0.25) push(r.x + x, r.z + s0[1] / 2 + 0.12, 0); for (let z = s1[1] / 2 + 0.12; z < r.d; z += 0.25) push(r.x + s1[0] / 2 + 0.12, r.z + z, 1); for (let z = s0[1] / 2 + 0.1; z < r.d; z += 0.5) for (let x = s0[0] / 2 + 0.1; x < r.w; x += 0.5) push(r.x + x, r.z + z, 0); }
    }
    const p = good[0] || [homes[0].x + homes[0].w / 2, homes[0].z + homes[0].d / 2, 0], s = size(o, p[2]); spots[o.id] = p; pieces[o.id] = { x: p[0], wall: kind === "wall" }; if (kind !== "rug" && kind !== "wall") taken.push({ x: p[0], z: p[1], w: s[0], d: s[1] });
  });
  list.forEach(o => { const q = piece(o.id), p = spots[o.id]; EreverseLand.bake(q); q.position.set(p[0], 0, p[1]); q.rotation.y = p[2] * PI / 2; q.userData.item = o.id; g.add(q); pieces[o.id] = q; });
  const lv = homes[0]; let me = [lv.x + lv.w / 2, lv.z + lv.d - 0.8]; for (const c of [[0.5, 0.75], [0.35, 0.6], [0.7, 0.65], [0.5, 0.5], [0.8, 0.85], [0.2, 0.85]]) { const q = { x: lv.x + lv.w * c[0], z: lv.z + lv.d * c[1], w: 0.8, d: 0.7 }; if (!taken.some(t => hit(t, q))) { me = [q.x, q.z]; break; } }
  return { g: g, rooms: rooms, spots: spots, pieces: pieces, me: me, inRoom: inRoom, X: Math.max(...rooms.map(r => r.x + r.w)), Z: Math.max(...rooms.map(r => r.z + r.d)) };
}
/* ---------- 화면 ---------- */
let host, renderer, scene, camera, root, cur = null, data = null, sig = "", running = false, raf = 0, built = false, zoom = 1, cx = 0, cz = 0, turn = 0, view = 8, wide = 10, me = null, sel = null, mark, opts = {}, moved = false;
function light(sc, inn) { sc.add(new T.HemisphereLight(0xffffff, 0xa8a090, inn ? 0.84 : 0.62)); const s = new T.DirectionalLight(0xfff2dc, inn ? 0.45 : 0.62); s.position.set(inn ? 8 : -7, 18, 12); s.castShadow = true; s.shadow.mapSize.set(2048, 2048); Object.assign(s.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, far: 60 }); s.shadow.bias = -0.0008; s.shadow.normalBias = 0.03; sc.add(s); return s; }
function build() {
  if (scene) EreverseModels.dispose(scene);
  scene = new T.Scene(); const d = data, inn = d.mode === "in"; scene.background = new T.Color(inn ? 0x35406f : 0x8fd4f2); const sun = light(scene, inn); root = new T.Group(); scene.add(root); sel = null; me = null; cur = null; mark = null;
  if (inn) {
    cur = inside(d.house); root.add(cur.g); root.position.set(-cur.X / 2, 0, -cur.Z / 2); wide = (cur.X + cur.Z) * 0.72 + 1.2; view = (cur.X + cur.Z) * 0.42 + 3.6; sun.target.position.set(0, 0, 0);
    cur.rooms.forEach(r => { if (cur.rooms.length < 2) return; const sp = EreverseModels.nameSprite(r.n, 1.2, 0.3); sp.position.set(r.x + r.w - 0.9, 0.25, r.z + r.d - 0.25); sp.material.depthTest = false; sp.renderOrder = 4; root.add(sp); });
    mark = new T.Mesh(new T.TorusGeometry(0.9, 0.06, 8, 40).rotateX(PI / 2), new T.MeshBasicMaterial({ color: 0xffd33d })); mark.visible = false; root.add(mark);
    me = EreverseAvatar.model(d.look); me.scale.setScalar(0.92); me.position.set(cur.me[0], 0.01, cur.me[1]); me.rotation.y = PI / 4; EreverseLand.bake(me); root.add(me);
  } else {
    const m = M(root); m(cyl(4.2, 4.4, 0.3, 48), "#8fce5a", 0, -0.16, 0); m(cyl(4.4, 3.2, 1.1, 14), "#a9835a", 0, -0.85, 0, { flatShading: true }); m(box(0.9, 0.02, 1.2), "#e3c995", 0, 0.0, 3.6);
    const hm = HS().model(d.house); hm.scale.setScalar(2.5); root.add(hm); if (!d.house.wall) { [[-1.4, -1], [1.4, -1], [-1.4, 1], [1.4, 1]].forEach(p => { m(cyl(0.05, 0.05, 0.7, 6), "#a9713f", p[0], 0.35, p[1]); }); m(box(2.8, 0.05, 0.03), "#ffd33d", 0, 0.55, 1); m(box(2.8, 0.05, 0.03), "#ffd33d", 0, 0.55, -1); }
    [[-3.3, -1.4, 0], [3.2, -1.8, 1], [-2.6, -2.6, 0], [2.2, -3, 0]].forEach(p => EreverseLand.tree(root, p[0], 0, p[1], 0.75, p[2])); EreverseLand.bake(root); view = 8.6; wide = 10.5;
    me = EreverseAvatar.model(d.look); me.scale.setScalar(0.85); me.position.set(0.75, 0.02, 3.3); EreverseLand.bake(me); root.add(me);
  }
  place();
}
function place() { const w = host.clientWidth || 1, hh = host.clientHeight || 1, a = w / hh, v = Math.max(view, wide / a) / zoom; Object.assign(camera, { left: -v * a / 2, right: v * a / 2, top: v / 2, bottom: -v / 2 }); camera.updateProjectionMatrix(); const inn = data && data.mode === "in", y = inn ? 0.9 : 1; camera.position.set(cx + (inn ? 30 : 0), y + (inn ? 30 : 13), cz + 30); camera.lookAt(cx, y, cz); if (root && !inn) root.rotation.y = -PI / 5 + turn; }
function choose(id) { sel = id; if (!mark) return; mark.visible = !!id; if (id) { const p = cur.spots[id]; mark.position.set(p[0], 0.05, p[1]); mark.scale.setScalar(Math.max(V[C().itemOf(id).k][0], V[C().itemOf(id).k][1]) / 1.55 + 0.1); } if (opts.onSelect) opts.onSelect(id ? C().itemOf(id).n : "", moved); }
function apply(id) { const p = cur.spots[id], q = cur.pieces[id]; q.position.set(p[0], 0, p[1]); q.rotation.y = p[2] * PI / 2; moved = true; choose(id); }
function tap(e) {
  if (!cur || !data.mine) return; const r = renderer.domElement.getBoundingClientRect(), ray = new T.Raycaster(); ray.setFromCamera(new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), camera);
  const h = ray.intersectObjects(Object.values(cur.pieces), true).find(x => { let o = x.object; while (o && !o.userData.item) o = o.parent; x.id = o && o.userData.item; return x.id && !(V[C().itemOf(x.id).k][4] === "rug" && sel); });
  if (h && h.id !== sel) return choose(h.id); if (!sel) return;
  const at = new T.Vector3(); if (!ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), 0), at)) return; const x = Math.round((at.x - root.position.x) * 4) / 4, z = Math.round((at.z - root.position.z) * 4) / 4; if (h && h.id === sel && Math.hypot(x - cur.spots[sel][0], z - cur.spots[sel][1]) < 0.4) return choose(null);
  if (!cur.inRoom(x, z)) return choose(null); cur.spots[sel] = [x, z, cur.spots[sel][2]]; apply(sel);
}
function frame(now) { if (!running) return; raf = requestAnimationFrame(frame); const t = reduce ? 0 : now / 1000; if (me) { me.position.y = 0.01 + Math.abs(Math.sin(t * 2.2)) * 0.05; me.rotation.z = Math.sin(t * 1.6) * 0.025; } if (mark && mark.visible) mark.position.y = 0.06 + Math.sin(t * 4) * 0.03; renderer.render(scene, camera); }
function wire() {
  const el = renderer.domElement, pts = new Map(); let mv = 0, pinch = 0; const setZoom = z => { zoom = Math.max(0.7, Math.min(5, z)); place(); };
  el.addEventListener("pointerdown", e => { pts.set(e.pointerId, [e.clientX, e.clientY]); el.setPointerCapture(e.pointerId); if (pts.size === 1) mv = 0; pinch = 0; });
  el.addEventListener("pointermove", e => { const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; mv += Math.abs(dx) + Math.abs(dy); if (pts.size === 1) { if (data.mode === "in") { const k = (camera.right - camera.left) / host.clientWidth; cx -= (dx * 0.707 + dy * 1.22) * k; cz -= (-dx * 0.707 + dy * 1.22) * k; cx = Math.max(-16, Math.min(16, cx)); cz = Math.max(-16, Math.min(16, cz)); } else turn += dx * 0.01; place(); } else { const a = [...pts.values()], d2 = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); if (pinch) setZoom(zoom * d2 / pinch); pinch = d2; mv = 99; } });
  const up = e => { if (!pts.delete(e.pointerId) || pts.size || mv > 8 || e.type !== "pointerup") return; tap(e); }; el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up); el.addEventListener("wheel", e => { e.preventDefault(); setZoom(zoom * Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
}
function resize() { if (!built || !data) return; const w = host.clientWidth, h = host.clientHeight; if (w && h) { renderer.setSize(w, h, false); place(); } }
/* ---------- 아이템 견본 그림 ---------- */
const pics = {}; let tr = null;
function shot(g, half, cy, dir, bg, big) {
  if (!tr) { tr = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); tr.setPixelRatio(1); } tr.setSize(big ? 720 : 200, big ? 540 : 150);
  const sc = new T.Scene(); sc.background = new T.Color(bg || 0xbfe3f5); sc.add(new T.HemisphereLight(0xffffff, 0x9aa4b8, 0.75)); const l = new T.DirectionalLight(0xffffff, 0.5); l.position.set(-3, 6, 5); sc.add(l, g); const cam = new T.OrthographicCamera(-half * 4 / 3, half * 4 / 3, half, -half, 0.1, 80); cam.position.set(dir[0] * 3, dir[1] * 3 + cy, dir[2] * 3); cam.lookAt(0, cy, 0); tr.render(sc, cam); const s = tr.domElement.toDataURL("image/jpeg", 0.85); EreverseModels.dispose(sc); return s;
}
function fit(g) { const b = new T.Box3().setFromObject(g), s = b.getSize(new T.Vector3()), c = b.getCenter(new T.Vector3()); g.position.set(-c.x, -b.min.y, -c.z); return [Math.max(s.y * 0.62, (s.x + s.z) * 0.36, 0.2) * 1.06, s.y / 2]; }
function thumb(id) {
  if (pics[id]) return pics[id]; const o = C().itemOf(id); if (!o) return "";
  let g = new T.Group(), dir = [2, 1.9, 3], bg;
  if (o.step === "wall") return (pics[id] = HS().swatch(id));
  if (o.step === "paper") return (pics[id] = draw(o.k, o.c, o.c2).toDataURL());
  if (o.step === "costume") { const k = {}; k[o.k] = o.i; const a = EreverseAvatar.model(k); if (o.k === "pet") { a.children[a.children.length - 1].position.set(0, 0, 0); return (pics[id] = shot(a.children[a.children.length - 1], 0.3, 0.23, [1, 0.6, 3], 0xe6dcff)); } return (pics[id] = portrait(a, o.k === "hat" ? [0.4, 1.5, [0.6, 0.3, 3]] : [0.98, 0.9, [0.7, 0.4, 3]], 240, 180, 0xe6dcff)); }
  if (o.step === "room") { const cv = document.createElement("canvas"), L = LAY[o.k], X = Math.max(...L.map(r => r[1] + r[3])), Z = Math.max(...L.map(r => r[2] + r[4])), s = Math.min(180 / X, 130 / Z), x = cv.getContext("2d"); cv.width = 200; cv.height = 150; x.fillStyle = "#f6efe0"; x.fillRect(0, 0, 200, 150); L.forEach(r => { const a = (200 - X * s) / 2 + r[1] * s, b = (150 - Z * s) / 2 + r[2] * s; x.fillStyle = { live: "#ffe3a8", bed: "#cfe0ff", kitchen: "#ffd0c0", bath: "#bfeaf5", hall: "#e8e0d0" }[r[0]]; x.fillRect(a, b, r[3] * s, r[4] * s); x.strokeStyle = "#5a4636"; x.lineWidth = 3; x.strokeRect(a, b, r[3] * s, r[4] * s); x.fillStyle = "#3a2a20"; x.font = "bold 12px sans-serif"; x.textAlign = "center"; x.fillText(KN[r[0]], a + r[3] * s / 2, b + r[4] * s / 2 + 4); }); return (pics[id] = cv.toDataURL()); }
  if (o.step === "kitchen" || o.step === "bath" || o.step === "extra") { const w = o.step === "extra" ? 5 : o.step === "kitchen" ? 4 : 3, d = o.step === "extra" ? 5 : 3, m = M(g), f = o.step === "extra" ? EX[o.k].p : o.step === "bath" ? ["tile", "#e4f1f8", "#ffffff"] : ["plain", "#fbf0d9", "#ecd6a8"], fl = o.step === "extra" ? EX[o.k].f : ["tile", "#f3efe6", "#d3cab8"]; m(new T.PlaneGeometry(w, 2.4), pmat(...f), 0, 1.2, -d / 2); m(new T.PlaneGeometry(d, 2.4).rotateY(PI / 2), pmat(...f), -w / 2, 1.2, 0); m(new T.PlaneGeometry(w, d).rotateX(-PI / 2), pmat(...fl), 0, 0, 0); const q = new T.Group(); g.add(q); if (o.step === "extra") EX[o.k].go(q, M(q), w, d); else (o.step === "kitchen" ? kitchen : bath)(q, o, w, d); return (pics[id] = shot(g, w * 0.62, 0.75, [3, 2.6, 3], 0x35406f)); }
  g = V[o.k] && (o.step === "appl" || o.step === "furn") ? piece(id) : HS().piece(o); const wrap = new T.Group(); wrap.add(g); const f = fit(g); if (o.step === "fence") f[0] *= 0.72; if (o.step === "door") { g.position.set(0, 0, 0); return (pics[id] = shot(wrap, 0.36, 0.27, [0.8, 0.5, 3])); } return (pics[id] = shot(wrap, f[0], f[1], dir, bg));
}
/* 아바타 그림: head 면 얼굴만 */
const faces = {};
/* 고르는 칸마다 잘 보이는 곳을 확대한다: [보이는 반높이, 가운데 높이, 보는 방향] */
const VIEW = { face: [0.25, 1.4, [0.5, 0.18, 3]], top: [0.4, 1.02, [0.5, 0.2, 3]], bottom: [0.43, 0.43, [0.7, 0.3, 3]], shoes: [0.17, 0.1, [1.4, 1.1, 3]], bag: [0.46, 1.04, [1.7, 0.5, -3]], full: [0.93, 0.87, [0.55, 0.22, 3]], big: [0.9, 0.86, [0.55, 0.22, 3]] };
let ar = null, spot = null, env = null;
/* 사방에서 은은하게 들어오는 사진관 빛 (찰흙 인형처럼 매끈하게 보인다) */
function studio() { const s = new T.Scene(), b = (w, h, d, c, x, y, z) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: c, side: T.DoubleSide })); o.material.color.multiplyScalar(1); o.position.set(x, y, z); s.add(o); }; b(12, 12, 12, 0xb9b2c4, 0, 0, 0); b(11, 0.1, 11, 0xffffff, 0, 5.8, 0); b(11, 0.1, 11, 0xd9bfc0, 0, -5.8, 0); b(5, 6, 0.1, 0xffffff, -3, 2, 5.8); b(0.1, 6, 6, 0xe8ecff, 5.8, 2, 0); b(0.1, 6, 6, 0xfff2e8, -5.8, 2, 0); const p = new T.PMREMGenerator(ar), t = p.fromScene(s, 0.05).texture; p.dispose(); EreverseModels.dispose(s); return t; }
/* 재질을 찰흙처럼 바꾼다. 색만 있는 재질은 계속 다시 쓴다 (버리면 매번 새로 준비하느라 아주 느려진다) */
const CLAY = {};
function clay(o, ds) {
  const a = o.material; if (!a.isMeshLambertMaterial) return; const once = a.map && !EreverseModels.SHARED.has(a), key = [a.color.getHexString(), a.map ? a.map.uuid : "", a.emissive.getHexString(), a.emissiveIntensity, a.transparent, a.opacity, ds ? 2 : a.side, a.vertexColors].join();
  if (!once && CLAY[key]) { o.material = CLAY[key]; return; }
  o.material = new T.MeshStandardMaterial({ color: a.color, map: a.map, emissive: a.emissive, emissiveIntensity: a.emissiveIntensity, transparent: a.transparent, opacity: a.opacity, side: ds ? T.DoubleSide : a.side, vertexColors: a.vertexColors, roughness: 0.58, metalness: 0, envMap: env, envMapIntensity: 0.74 }); if (!once) { CLAY[key] = o.material; EreverseModels.SHARED.add(o.material); }
}
/* 아바타 사진. n: 빛 자리를 조금씩 옮겨 가며 겹쳐 찍는 횟수. 많을수록 그림자가 부드럽다 */
function ready() {
  if (!ar) { ar = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); ar.setPixelRatio(1); ar.shadowMap.enabled = true; ar.shadowMap.type = T.PCFSoftShadowMap; const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d"), q = x.createRadialGradient(64, 64, 6, 64, 64, 64); q.addColorStop(0, "rgba(40,40,80,.5)"); q.addColorStop(1, "rgba(40,40,80,0)"); x.fillStyle = q; x.fillRect(0, 0, 128, 128); spot = new T.CanvasTexture(c); env = studio(); }
}
/* views: [반높이, 가운데 높이, 방향, 가운데 x, 원근 화각] 의 목록. 한 번 만든 모델을 여러 방향에서 찍는다. bg 가 없으면 배경이 투명한 그림 */
function portraits(g, views, w, h, bg, n, o) {
  ready(); o = o || {}; ar.setSize(w, h);
  const cut = bg == null, sc = new T.Scene(), sky = new T.Color(cut ? "#cdd8f8" : bg); sc.background = sky; const l = new T.DirectionalLight(0xfff2e6, n ? 0.3 : 0.4), rim = new T.DirectionalLight(0xdfe6ff, 0.16); l.target.position.set(0, 0.7, 0); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); Object.assign(l.shadow.camera, { left: -1, right: 1, top: 1.2, bottom: -1.2, near: 0.1, far: 14 }); l.shadow.bias = -0.0008; l.shadow.normalBias = 0.012; l.shadow.radius = 4;
  g.traverse(q => { if (q.isMesh) { clay(q, o.ds); q.castShadow = !q.userData.face && !q.material.transparent; q.receiveShadow = !q.userData.hip; } }); sc.add(l, l.target, rim, g);
  if (!o.bare) { const f = new T.Mesh(new T.PlaneGeometry(0.95, 0.62).rotateX(-PI / 2), new T.MeshBasicMaterial({ map: spot.clone(), transparent: true, depthWrite: false })); f.material.map.needsUpdate = true; f.position.set(0, 0.002, 0.03); sc.add(f); }
  let d2 = null; if (n) { d2 = l.clone(); d2.intensity = 0.22; d2.color.set(0xffffff); d2.target = l.target; d2.shadow.mapSize.set(1024, 1024); sc.add(d2); }
  const out = views.map(v => {
    const z = v[2][2] < 0 ? -1 : 1, a = w / h, half = v[0], x0 = v[3] || 0, d = v[2]; let cam;
    if (v[4]) { cam = new T.PerspectiveCamera(v[4], a, 0.1, 40); const r = half / Math.tan(v[4] * PI / 360) / Math.hypot(d[0], d[1], d[2]); cam.position.set(x0 + d[0] * r, v[1] + d[1] * r, d[2] * r); } else { cam = new T.OrthographicCamera(-half * a, half * a, half, -half, 0.1, 40); cam.position.set(x0 + d[0] * 3, d[1] * 3 + v[1], d[2] * 3); } cam.lookAt(x0, v[1], 0);
    l.position.set(-1.6, 5, z * 6); rim.position.set(4, 3, -4 * z); let cv = ar.domElement;
    if (n) {
      cv = document.createElement("canvas"); cv.width = w; cv.height = h; const x = cv.getContext("2d");
      for (let i = 0; i < n; i++) { const t = i * 2.39996, r = Math.sqrt((i + 0.5) / n); l.position.set(-1.6 + Math.cos(t) * r * 1.3, 5 + Math.sin(t) * r * 1.3, z * 6); d2.position.set(Math.cos(t) * r * 5.5, 1.2 + 5 * Math.sqrt(1 - r * r * 0.9), z * (1.6 + Math.sin(t) * r * 4)); ar.render(sc, cam); x.globalAlpha = 1 / (i + 1); x.drawImage(ar.domElement, 0, 0); }
      if (cut) { sc.background = null; ar.setClearColor(0, 0); ar.render(sc, cam); sc.background = sky; x.globalAlpha = 1; x.globalCompositeOperation = "destination-in"; x.drawImage(ar.domElement, 0, 0); }
    } else { if (cut) { sc.background = null; ar.setClearColor(0, 0); } ar.render(sc, cam); sc.background = sky; }
    return cv.toDataURL(cut ? "image/webp" : "image/jpeg", 0.92);
  });
  [l, d2].forEach(q => q && q.shadow.map && q.shadow.map.dispose()); EreverseModels.dispose(sc); return out;
}
const portrait = (g, v, w, h, bg, n) => portraits(g, [v], w, h, bg, n)[0];

/* ---------- 옷장(wardrobe.js)에서 쓰는 그림 ---------- */
const STAGE = { hero: [0.83, 0.8, [0.42, 0.1, 3], 0, 24], front: [0.9, 0.8, [0, 0.12, 3]], side: [0.9, 0.8, [-3, 0.12, 0.02]], back: [0.9, 0.8, [0, 0.12, -3]], half: [0.9, 0.8, [1.7, 0.12, 2.5]] };
/* 모자나 날개처럼 큰 것도 잘리지 않게: 실제 크기를 재어 화면을 맞춘다 */
function fitView(g, v, a, max) { g.updateMatrixWorld(true); const b = new T.Box3().setFromObject(g), c = v.slice(), d = Math.hypot(v[2][0], v[2][2]), W = (Math.abs(v[2][2]) * Math.max(-b.min.x, b.max.x) + Math.abs(v[2][0]) * Math.max(-b.min.z, b.max.z)) / d, top = Math.max(b.max.y, 1.6); c[0] = Math.max((top + 0.08) / 2, Math.min(max || 9, W * 0.96 / a)); c[1] = Math.min(top / 2 + 0.01, c[0] - 0.04); return c; }
/* 큰 모습. 손이 비어 있으면 레퍼런스처럼 엄지를 든다. n 이 클수록 빛이 부드럽다 */
function hero(look, n, w, h) { const g = EreverseAvatar.model(Object.assign({}, look, { held: look.held || 12 }), 1, 1024); return portraits(g, [fitView(g, STAGE.hero, w / h)], w, h, null, n)[0]; }
function turns(look, n, w, h) { const g = EreverseAvatar.model(look, 1, 512); return portraits(g, ["front", "side", "back", "half"].map(k => fitView(g, STAGE[k], 0.42, 1.12)), w, h, null, n); }
const IV = { top: [0, 0.12, 3], bottom: [0, 0.12, 3], shoes: [1.5, 0.9, 2.4], hat: [0.8, 0.35, 3], acc: [0.5, 0.15, 3], held: [0.4, 0.2, 3], pet: [0.9, 0.5, 3] };
/* 아이템 칸 하나. 옷과 소품은 그것만, 얼굴·머리는 얼굴을 크게, 코스튬은 전신 */
function item(kind, look) {
  const i = look[kind], bust = { outfit: 0, top: 4, color: 12, bag: 0, held: 0, pet: 0, hat: 0, acc: 0, bottom: 0, shoes: 0 };
  if (kind === "outfit") { const g = EreverseAvatar.model(Object.assign({}, look, { held: 0, pet: 0, bag: 0, hat: 0, acc: 0 }), 0.82, 256); return portraits(g, [fitView(g, [0.9, 0.8, [0.5, 0.15, 3]], 0.86)], 206, 240, null, 0)[0]; }
  if (["hair", "eyes", "mouth", "skin", "face"].includes(kind) || (kind === "acc" && (i === 4 || i === 7)) || (kind === "held" && i === 12)) { const g = EreverseAvatar.model(Object.assign({}, look, bust, kind === "acc" ? { acc: i } : kind === "held" ? { held: i } : {}), 0.9, 512), v = kind === "held" ? [0.24, 1.0, [0, 0.1, 3], -0.2] : kind === "hair" ? [0.235, 1.385, [0.25, 0.1, 3]] : [0.222, 1.405, [0, 0.08, 3]]; return portraits(g, [v], 240, 240, null, 1, { bare: 1 })[0]; }
  const g = EreverseAvatar.part(kind, look), d = kind === "bag" ? (i === 4 ? [0.4, 0.2, 3] : [i === 3 ? 1.6 : 0.9, 0.4, -3]) : IV[kind]; g.updateMatrixWorld(true);
  const P = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); P.position.set(d[0], d[1], d[2]); P.lookAt(0, 0, 0); P.updateMatrixWorld(true); const inv = P.matrixWorld.clone().invert(), b = new T.Box3(), q = new T.Vector3(); g.traverse(o => { if (!o.isMesh) return; const a = o.geometry.attributes.position; for (let j = 0; j < a.count; j++) b.expandByPoint(q.fromBufferAttribute(a, j).applyMatrix4(o.matrixWorld).applyMatrix4(inv)); });
  const c = b.getCenter(new T.Vector3()), half = Math.max(b.max.x - b.min.x, b.max.y - b.min.y) / 2 * 1.13; c.applyMatrix4(P.matrixWorld); const w = new T.Group(); w.add(g); const k = 0.5 / half; g.position.sub(c).multiplyScalar(k); g.scale.multiplyScalar(k); w.position.y = 0.7;
  return portraits(w, [[0.5, 0.7, d]], 240, 240, null, 1, { bare: 1, ds: 1 })[0];
}
/* 그 칸에서 안 보이는 것은 빼고 만든다: 빨라지고, 다른 것을 바꿔도 그림을 다시 쓴다 */
const HIDE = { face: { held: 0, pet: 0, bag: 0, bottom: 0, colorB: 0, shoes: 0 }, top: { held: 0, pet: 0, shoes: 0 }, bottom: { held: 0, pet: 0, hat: 0, acc: 0, eyes: 0, mouth: 0, bag: 0, hair: 0, hairC: 0 }, shoes: { held: 0, pet: 0, hat: 0, acc: 0, eyes: 0, mouth: 0, bag: 0, hair: 0, hairC: 0, top: 0 }, bag: { held: 0, pet: 0, shoes: 0, eyes: 0, mouth: 0 } };
/* view: 없으면 얼굴, true 전신, 2 큰 그림, 그 밖에는 VIEW 의 이름 */
function face(look, view) {
  const n = view === 2 ? "big" : view === true ? "full" : view || "face", key = JSON.stringify(look = Object.assign({}, look, HIDE[n])) + n; if (faces[key]) return faces[key]; if (Object.keys(faces).length > 400) Object.keys(faces).slice(0, 200).forEach(k => delete faces[k]);
  const big = n === "big", tall = big && (look.hat || [10, 11, 15].includes(look.hair) || look.outfit); return (faces[key] = portrait(EreverseAvatar.model(look, big ? 1 : 0.82, big ? 1024 : 256), tall ? [1.0, 0.95, VIEW.big[2]] : VIEW[n], big ? 720 : 240, big ? 840 : 180, ["#c3d0f6", "#f7dcc8", "#cfe8d4", "#ecd3ec", "#f3e6b8", "#d6d3f5", "#c4e4ea"][(look.color + look.hairC) % 7], big ? 9 : 0));
}
return {
  thumb, face, plan, portrait, hero, turns, item,
  mount(el, o) { if (built) return true; host = el; opts = o || {}; try { renderer = new T.WebGLRenderer({ antialias: true }); } catch (e) { return false; } renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 120); const c = renderer.domElement; c.setAttribute("aria-label", "내 집 모습. 끌어서 움직이고 가구를 눌러 옮겨요."); c.style.cssText = "display:block;width:100%;height:100%;touch-action:none"; el.appendChild(c); built = true; wire(); new ResizeObserver(resize).observe(el); return true; },
  /* d: { mode:"in"|"out", house:{wall,u,m,p}, look, mine, key } */
  setData(d) { const s = JSON.stringify(d); if (s === sig) return; const same = data && data.mode === d.mode && data.key === d.key; sig = s; data = d; if (!same) { zoom = 1; cx = cz = turn = 0; } moved = false; build(); if (opts.onSelect) opts.onSelect("", false); },
  rotate() { if (!sel) return; const p = cur.spots[sel]; cur.spots[sel] = [p[0], p[1], (p[2] + 1) % 4]; apply(sel); },
  positions() { return cur ? JSON.parse(JSON.stringify(cur.spots)) : {}; },
  resize, start() { if (!built || running) return; running = true; resize(); raf = requestAnimationFrame(frame); }, stop() { running = false; cancelAnimationFrame(raf); },
  _screen(id) { const p = cur.spots[id] || id, v = new T.Vector3(p[0] + root.position.x, 0.3, p[1] + root.position.z).project(camera), r = renderer.domElement.getBoundingClientRect(); return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height }; }
};
})();
