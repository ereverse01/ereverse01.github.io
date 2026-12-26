/* 내 집 벽: 무늬 그림(선택판 견본)과 3D 모델. 벽 목록은 core.js 의 WALLS. */
var EreverseHouse = (function () {
"use strict";
const cache = {}, mats = {};
function canvas(id) {
  if (cache[id]) return cache[id];
  const w = EreverseCore.wallOf(id), cv = document.createElement("canvas"); cv.width = cv.height = 128;
  const x = cv.getContext("2d"), fill = (c, a, b, d, e) => { x.fillStyle = c; x.fillRect(a, b, d, e); };
  let seed = 7; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  fill(w.c, 0, 0, 128, 128);
  if (w.p === "log") for (let i = 0; i < 128; i += 21) { fill(w.c2, 0, i, 128, 4); fill("rgba(255,255,255,.18)", 0, i + 7, 128, 4); }
  else if (w.p === "plank") for (let i = 0; i < 128; i += 21) fill(w.c2, i, 0, 3, 128);
  else if (w.p === "brick") for (let row = 0; row < 8; row++) { fill(w.c2, 0, row * 16, 128, 3); for (let i = (row % 2) * 16; i < 128; i += 32) fill(w.c2, i, row * 16, 3, 16); }
  else if (w.p === "stone") { x.strokeStyle = w.c2; x.lineWidth = 4; for (let row = 0; row < 5; row++) for (let i = (row % 2) * -14; i < 128; i += 30) { x.beginPath(); if (x.roundRect) x.roundRect(i + r() * 4, row * 26 + r() * 4, 26, 22, 9); else x.rect(i, row * 26, 26, 22); x.stroke(); } }
  else if (w.p === "marble") { x.strokeStyle = w.c2; for (let i = 0; i < 9; i++) { x.lineWidth = 0.6 + r() * 1.8; x.beginPath(); x.moveTo(r() * 128, 0); x.bezierCurveTo(r() * 128, 40, r() * 128, 90, r() * 128, 128); x.stroke(); } }
  else if (w.p === "paint") for (let i = 0; i < 260; i++) fill("rgba(255,255,255,.16)", r() * 128, r() * 128, 3, 3);
  else if (w.p === "hanok") [[0, 0, 128, 10], [0, 118, 128, 10], [0, 62, 128, 7], [0, 0, 9, 128], [60, 0, 8, 128], [119, 0, 9, 128]].forEach(a => fill(w.c2, a[0], a[1], a[2], a[3]));
  else if (w.p === "glass") { for (let i = 0; i <= 128; i += 42) { fill(w.c2, i - 2, 0, 5, 128); fill(w.c2, 0, i - 2, 128, 5); } x.strokeStyle = "rgba(255,255,255,.6)"; x.lineWidth = 6; x.beginPath(); x.moveTo(8, 60); x.lineTo(60, 8); x.stroke(); }
  else if (w.p === "rainbow") ["#f47c7c", "#f8ad5f", "#fbe36a", "#8fd68a", "#7cc4f4", "#8f9af0", "#c79af0"].forEach((c, i) => fill(c, 0, i * 18.3, 128, 19));
  else if (w.p === "starry") for (let i = 0; i < 42; i++) { x.fillStyle = w.c2; x.beginPath(); x.arc(r() * 128, r() * 128, 0.8 + r() * 2.4, 0, 7); x.fill(); }
  return (cache[id] = cv);
}
const urls = {};
const swatch = id => urls[id] || (urls[id] = canvas(id).toDataURL());

/* 벽만 선 집. 크기(평수)는 누구나 같고, 가로 1 × 세로 0.8 × 높이 0.55 단위. 지붕·문·창문은 다음 단계에서 얹는다. */
function model(id) {
  const g = new THREE.Group();
  const mat = (key, make) => { if (!mats[key]) { mats[key] = make(); EreverseModels.SHARED.add(mats[key]); } return mats[key]; };
  const tex = () => { const t = new THREE.CanvasTexture(canvas(id)); t.anisotropy = 8; return t; };
  const wall = mat("w" + id, () => new THREE.MeshStandardMaterial({ map: tex(), roughness: id === "glass" || id === "marble" || id === "gold" ? 0.3 : 0.85, emissive: id === "starry" || id === "gold" ? 0x222233 : 0x000000 }));
  const add = (m, w, h, d, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; g.add(b); };
  const H = 0.55, T = 0.06;
  add(mat("floor", () => new THREE.MeshStandardMaterial({ color: 0xcbb38b, roughness: 0.9 })), 1.08, 0.05, 0.88, 0, 0.025, 0);
  add(wall, 1, H, T, 0, H / 2, -0.37);
  add(wall, T, H, 0.68, -0.47, H / 2, 0); add(wall, T, H, 0.68, 0.47, H / 2, 0);
  add(wall, 0.38, H, T, -0.31, H / 2, 0.37); add(wall, 0.38, H, T, 0.31, H / 2, 0.37); add(wall, 0.24, 0.15, T, 0, H - 0.075, 0.37); // 앞쪽 문 자리는 비워 둔다
  return g;
}
return { swatch, model };
})();
