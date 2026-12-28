/* 집의 바깥: 벽 무늬 그림(선택판 견본)과 벽·지붕·대문·펜스·마당 조경의 3D 모델. 목록은 core.js 의 WALLS 와 CAT. 실내는 interior.js */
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

/* 크기(평수)는 누구나 같고, 가로 1 × 세로 0.8 × 벽 높이 0.55 단위. 앞은 +z. 마당은 가로·세로 약 ±0.95 */
const PI = Math.PI, H = 0.55;
const keep = (key, make) => { if (!mats[key]) { mats[key] = make(); EreverseModels.SHARED.add(mats[key]); } return mats[key]; };
const lam = (c, o) => keep("l" + c + JSON.stringify(o || ""), () => new THREE.MeshLambertMaterial(Object.assign({ color: c }, o)));
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, n) => new THREE.CylinderGeometry(a, b, h, n || 14), cone = (r, h, n) => new THREE.ConeGeometry(r, h, n || 12), ball = (r, n) => new THREE.SphereGeometry(r, n || 14, 10), lump = r => new THREE.IcosahedronGeometry(r, 0);
const maker = g => (geo, c, x, y, z, o) => { const m = new THREE.Mesh(geo, c && c.isMaterial ? c : lam(c, o)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
const sub = (g, x, y, z, ry, s) => { const q = new THREE.Group(); q.position.set(x, y, z); q.rotation.y = ry || 0; if (s) q.scale.setScalar(s); g.add(q); return q; };
const glowing = (c, k) => ({ emissive: c, emissiveIntensity: k || 0.6 }), glassy = o => ({ transparent: true, opacity: o, emissive: 0x2a6a80, emissiveIntensity: 0.5 });
function prism(w, d, h) { const s = new THREE.Shape(); s.moveTo(-d / 2, 0); s.lineTo(d / 2, 0); s.lineTo(0, h); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2).rotateY(PI / 2); }

function wallsOf(g, id) {
  const add = maker(g), T = 0.06, wall = keep("w" + id, () => { const t = new THREE.CanvasTexture(canvas(id)); t.anisotropy = 8; return new THREE.MeshStandardMaterial({ map: t, roughness: id === "glass" || id === "marble" || id === "gold" ? 0.3 : 0.85, emissive: id === "starry" || id === "gold" ? 0x222233 : 0x000000 }); });
  add(box(1.08, 0.05, 0.88), 0xcbb38b, 0, 0.025, 0); add(box(1, H, T), wall, 0, H / 2, -0.37);
  add(box(T, H, 0.68), wall, -0.47, H / 2, 0); add(box(T, H, 0.68), wall, 0.47, H / 2, 0);
  add(box(0.38, H, T), wall, -0.31, H / 2, 0.37); add(box(0.38, H, T), wall, 0.31, H / 2, 0.37); add(box(0.24, 0.15, T), wall, 0, H - 0.075, 0.37);   // 앞쪽 문 자리는 비워 둔다
}
const ROOF = {
  gable(m, a, b) { m(prism(1.18, 1.04, 0.42), a, 0, H, 0); m(box(1.22, 0.05, 0.07), b, 0, H + 0.42, 0); [-0.52, 0.52].forEach(z => m(box(1.2, 0.05, 0.05), b, 0, H + 0.01, z)); m(box(0.13, 0.34, 0.13), 0xa9553f, 0.28, H + 0.36, -0.2); },
  hip(m, a, b) { const r = m(cyl(0.18, 0.8, 0.44, 4).rotateY(PI / 4), a, 0, H + 0.22, 0); r.scale.z = 0.86; m(box(0.24, 0.05, 0.2), b, 0, H + 0.45, 0); m(box(1.16, 0.04, 1), b, 0, H, 0); },
  thatch(m, a, b) { m(cyl(0.74, 0.8, 0.09, 30), b, 0, H - 0.02, 0).scale.z = 0.86; const r = m(new THREE.SphereGeometry(0.76, 28, 12, 0, PI * 2, 0, PI / 2), a, 0, H, 0); r.scale.set(1, 0.62, 0.86); for (let i = 0; i < 3; i++) m(new THREE.TorusGeometry(0.72 - i * 0.17, 0.018, 5, 30).rotateX(PI / 2), b, 0, H + 0.15 + i * 0.12, 0).scale.z = 0.86; m(cyl(0.05, 0.09, 0.1, 8), b, 0, H + 0.49, 0); },
  hanok(m, a, b) { [[1.34, 1.18, 0], [1.2, 1.02, 0.04]].forEach(p => m(box(p[0], 0.045, p[1]), b, 0, H + p[2], 0)); m(prism(1.16, 1.06, 0.34), a, 0, H + 0.05, 0); for (let i = -4; i <= 4; i++) [-1, 1].forEach(s => { const t = m(cyl(0.022, 0.022, 0.6, 6), b, i * 0.13, H + 0.24, s * 0.27); t.rotation.x = s * -1.0; }); m(box(1.22, 0.08, 0.09), 0xe9edf0, 0, H + 0.4, 0); [-1, 1].forEach(sx => [-1, 1].forEach(sz => { const t = m(box(0.2, 0.04, 0.2), b, sx * 0.6, H + 0.04, sz * 0.52); t.rotation.set(sz * -0.35, 0, sx * 0.35); })); },
  flat(m, a, b) { m(box(1.1, 0.09, 0.92), b, 0, H + 0.045, 0); m(box(0.98, 0.04, 0.8), a, 0, H + 0.1, 0); [[-0.35, -0.22], [0.3, 0.2], [0.34, -0.24]].forEach(p => { m(cyl(0.02, 0.03, 0.12, 6), 0x8a5a32, p[0], H + 0.17, p[1]); m(lump(0.11), 0x4f9440, p[0], H + 0.29, p[1]); }); m(cyl(0.2, 0.2, 0.02, 16), 0xe8564a, -0.12, H + 0.36, 0.14); m(cyl(0.012, 0.012, 0.26, 6), 0xffffff, -0.12, H + 0.24, 0.14); for (let i = 0; i < 4; i++) m(lump(0.035), [0xff7aa8, 0xffd33d][i % 2], -0.05 + i * 0.09, H + 0.14, -0.3); },
  glass(m, a, b) { m(prism(1.1, 0.96, 0.42), a, 0, H, 0, glassy(0.55)); for (let i = 0; i < 6; i++) [-1, 1].forEach(s => { const r = m(box(0.03, 0.03, 0.66), b, -0.55 + i * 0.22, H + 0.21, s * 0.24); r.rotation.x = s * 0.72; }); m(box(1.14, 0.04, 0.05), b, 0, H + 0.42, 0); },
  dome(m, a, b) { m(box(1.1, 0.06, 0.92), b, 0, H + 0.02, 0); const d = m(new THREE.SphereGeometry(0.5, 26, 12, 0, PI * 2, 0, PI / 2), a, 0, H + 0.05, 0); d.scale.set(1, 0.86, 0.85); m(cone(0.04, 0.2, 8), b, 0, H + 0.56, 0); m(new THREE.TorusGeometry(0.49, 0.025, 6, 32).rotateX(PI / 2), b, 0, H + 0.07, 0).scale.z = 0.86; },
  tall(m, a, b) { m(box(1.16, 0.04, 1), b, 0, H, 0); m(cone(0.76, 0.95, 4).rotateY(PI / 4), a, 0, H + 0.48, 0).scale.z = 0.86; m(ball(0.05), 0xffd33d, 0, H + 0.97, 0); m(box(0.2, 0.2, 0.2), 0xf6e8c8, 0, H + 0.24, 0.36); m(prism(0.26, 0.26, 0.14), b, 0, H + 0.34, 0.36); },
  shed(m, a, b) { const g = new THREE.Shape(); g.moveTo(-0.5, 0); g.lineTo(0.5, 0); g.lineTo(-0.5, 0.36); g.closePath(); m(new THREE.ExtrudeGeometry(g, { depth: 1.12, bevelEnabled: false }).translate(0, 0, -0.56).rotateY(-PI / 2), b, 0, H, 0); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const p = m(box(0.32, 0.025, 0.4), a, -0.36 + i * 0.36, H + 0.29 - j * 0.155, -0.22 + j * 0.44, glowing(0x10245a, 0.5)); p.rotation.x = 0.345; } },
  castle(m, a, b) { m(box(1.1, 0.14, 0.92), b, 0, H + 0.05, 0); for (let i = -4; i <= 4; i++) [-0.42, 0.42].forEach(z => m(box(0.07, 0.1, 0.07), b, i * 0.125, H + 0.16, z)); [[-0.48, 0.38], [0.48, 0.38], [-0.48, -0.38], [0.48, -0.38]].forEach(p => { m(cyl(0.12, 0.12, H + 0.45, 12), b, p[0], (H + 0.45) / 2, p[1]); m(cone(0.17, 0.32), a, p[0], H + 0.6, p[1]); }); m(box(0.4, 0.4, 0.34), b, 0, H + 0.3, 0); m(cone(0.34, 0.42, 4).rotateY(PI / 4), a, 0, H + 0.7, 0); m(box(0.012, 0.2, 0.012), 0x444444, 0, H + 0.98, 0); m(box(0.14, 0.08, 0.012), 0xe2463f, 0.07, H + 1.03, 0); },
  mushroom(m, a, b) { const d = m(new THREE.SphereGeometry(0.76, 28, 14, 0, PI * 2, 0, PI / 2), a, 0, H - 0.04, 0); d.scale.set(1, 0.85, 0.9); m(cyl(0.72, 0.5, 0.06, 28), b, 0, H - 0.04, 0).scale.z = 0.9; [[0, 0.62, 0.13], [0.42, 0.42, 0.11], [-0.4, 0.44, 0.12], [0.1, 0.34, 0.1, 1], [-0.3, 0.2, 0.09, 1], [0.44, 0.18, 0.09, 1]].forEach(p => { const z = p[3] ? 0.56 : 0.18, q = m(ball(p[2]), b, p[0], H + p[1] - 0.06, z); q.scale.set(1, 0.55, 1); }); }
};
const DOOR = {
  plain(m, a, b) { m(box(0.23, 0.39, 0.04), a, 0, 0.2, 0.37); m(box(0.29, 0.04, 0.06), b, 0, 0.415, 0.38); [-0.13, 0.13].forEach(x => m(box(0.03, 0.42, 0.06), b, x, 0.21, 0.38)); m(box(0.13, 0.12, 0.045), b, 0, 0.29, 0.372); m(ball(0.018), 0xffd33d, 0.075, 0.18, 0.4); },
  arch(m, a, b) { m(box(0.23, 0.3, 0.04), a, 0, 0.15, 0.375); m(cyl(0.115, 0.115, 0.04, 20).rotateX(PI / 2), a, 0, 0.3, 0.375); m(new THREE.TorusGeometry(0.125, 0.022, 6, 20, PI), b, 0, 0.3, 0.39); [-0.125, 0.125].forEach(x => m(box(0.04, 0.3, 0.05), b, x, 0.15, 0.39)); m(ball(0.018), b, 0.07, 0.18, 0.4); },
  round(m, a, b) { m(box(0.24, 0.4, 0.03), 0xe9dcc0, 0, 0.2, 0.37); m(cyl(0.16, 0.16, 0.05, 26).rotateX(PI / 2), a, 0, 0.2, 0.395); m(new THREE.TorusGeometry(0.165, 0.025, 6, 28), b, 0, 0.2, 0.41); m(ball(0.02), 0xffd33d, 0, 0.2, 0.43); },
  double(m, a, b) { [-1, 1].forEach(s => { m(box(0.113, 0.39, 0.04), a, s * 0.06, 0.2, 0.375); m(box(0.06, 0.12, 0.045), b, s * 0.06, 0.28, 0.376); m(box(0.06, 0.1, 0.045), b, s * 0.06, 0.12, 0.376); m(ball(0.015), 0xffd33d, s * 0.02, 0.2, 0.405); }); m(box(0.32, 0.05, 0.1), a, 0, 0.42, 0.4); },
  glass(m, a, b) { m(box(0.23, 0.39, 0.02), a, 0, 0.2, 0.37, glassy(0.6)); [-0.12, 0, 0.12].forEach(x => m(box(0.018, 0.4, 0.035), b, x, 0.2, 0.375)); m(box(0.26, 0.025, 0.035), b, 0, 0.4, 0.375); },
  portal(m, a, b) { m(box(0.23, 0.39, 0.02), a, 0, 0.2, 0.37, glowing(0x8a3bff, 0.9)); m(new THREE.TorusGeometry(0.15, 0.03, 8, 26), b, 0, 0.24, 0.4, glowing(0xffb020)).scale.y = 1.3; [[-0.17, 0.42], [0.18, 0.36], [0, 0.47]].forEach(p => m(new THREE.OctahedronGeometry(0.03), 0xffffff, p[0], p[1], 0.44, glowing(0xffe08a))); }
};
/* 창문은 대문과 함께 달린다 */
function windows(m, frame) { [-0.31, 0.31].forEach(x => { m(box(0.21, 0.2, 0.03), frame, x, 0.3, 0.395); m(box(0.17, 0.16, 0.035), 0xbfe8f8, x, 0.3, 0.397, glowing(0x2c5a73)); m(box(0.015, 0.16, 0.04), frame, x, 0.3, 0.398); m(box(0.24, 0.05, 0.07), 0x9a6b3f, x, 0.18, 0.42); [-0.07, 0, 0.07].forEach((d, i) => m(lump(0.03), [0xff7aa8, 0xffd33d, 0xffffff][i], x + d, 0.22, 0.43)); }); [-0.49, 0.49].forEach(x => { m(box(0.03, 0.2, 0.24), frame, x * 1.02, 0.3, 0); m(box(0.035, 0.16, 0.2), 0xbfe8f8, x * 1.022, 0.3, 0, glowing(0x2c5a73)); }); }
const Y = 0.96, Z0 = -0.62, Z1 = 1.14;   // 마당의 반너비, 뒤, 앞
function fence(g, it) {
  const a = it.c, b = it.c2, m = maker(g), dz = Z1 - Z0;
  /* 한 변씩: 가운데 위치, 길이, 방향. 앞은 대문 자리(가운데)를 비운다 */
  [[0, Z0, Y * 2, 0], [-Y, (Z0 + Z1) / 2, dz, 1], [Y, (Z0 + Z1) / 2, dz, 1], [-0.6, Z1, 0.72, 0], [0.6, Z1, 0.72, 0]].forEach(s => {
    const len = s[2], q = sub(g, s[0], 0, s[1], s[3] ? PI / 2 : 0), n = maker(q), n0 = Math.round(len / 0.12), each = (step, f) => { const c = Math.max(1, Math.round(len / step)); for (let i = 0; i <= c; i++) f(-len / 2 + i * len / c, i); };
    if (it.k === "picket") { each(0.12, x => { n(box(0.055, 0.24, 0.025), a, x, 0.12, 0); n(cone(0.04, 0.05, 4).rotateY(PI / 4), a, x, 0.262, 0); }); [0.08, 0.18].forEach(y => n(box(len, 0.025, 0.035), b, 0, y, 0)); }
    else if (it.k === "rail") { each(0.36, x => n(cyl(0.03, 0.035, 0.28, 7), b, x, 0.13, 0)); [0.1, 0.2].forEach(y => n(cyl(0.022, 0.022, len, 6).rotateZ(PI / 2), a, 0, y, 0)); }
    else if (it.k === "low") { n(box(len + 0.06, 0.2, 0.08), a, 0, 0.1, 0); n(box(len + 0.09, 0.035, 0.11), b, 0, 0.215, 0); each(0.17, (x, i) => i % 2 && n(box(0.012, 0.18, 0.085), b, x, 0.1, 0)); n(box(len, 0.012, 0.085), b, 0, 0.1, 0); }
    else if (it.k === "hedge") { n(box(len, 0.2, 0.12), a, 0, 0.1, 0); each(0.16, (x, i) => n(lump(0.085), i % 2 ? b : a, x, 0.21, 0)); }
    else if (it.k === "iron") { each(0.09, x => { n(cyl(0.009, 0.009, 0.3, 5), a, x, 0.15, 0); n(cone(0.018, 0.045, 5), 0xd9a520, x, 0.32, 0); }); [0.05, 0.25].forEach(y => n(box(len, 0.02, 0.02), a, 0, y, 0)); }
    else if (it.k === "bamboo") { each(0.055, (x, i) => n(cyl(0.02, 0.02, 0.26 + (i % 3) * 0.025, 6), i % 2 ? a : 0xbccc66, x, 0.13, 0)); n(box(len, 0.025, 0.06), b, 0, 0.18, 0); }
    else if (it.k === "glass") { n(box(len, 0.2, 0.018), a, 0, 0.13, 0, glassy(0.45)); each(0.4, x => n(box(0.03, 0.26, 0.03), b, x, 0.13, 0)); n(box(len, 0.02, 0.03), b, 0, 0.24, 0); }
    else if (it.k === "flower") { each(0.3, x => n(box(0.03, 0.26, 0.03), 0xffffff, x, 0.13, 0)); n(box(len, 0.02, 0.03), 0xffffff, 0, 0.22, 0); each(0.075, (x, i) => { n(lump(0.05), a, x, 0.12 + (i * 7 % 4) * 0.035, 0.01); if (i % 2) n(lump(0.032), [b, 0xffd33d, 0xffffff][i % 3], x, 0.15 + (i * 5 % 4) * 0.035, 0.045); }); }
    else { each(0.13, (x, i) => n(new THREE.OctahedronGeometry(0.06), i % 2 ? a : b, x, 0.13, 0, glowing(i % 2 ? 0x22a4e4 : 0x8a4bff, 0.5)).scale.y = 2.1 + (i % 3) * 0.3); n(box(len, 0.03, 0.06), 0xf4f7ff, 0, 0.015, 0); }
  });
}
/* 마당 소품은 가운데가 (0,0), 크기는 0.4 안팎 */
const tree = (m, c, bark) => { m(cyl(0.03, 0.045, 0.26, 7), bark, 0, 0.13, 0); [[0, 0.42, 0, 0.17], [0.11, 0.35, 0.03, 0.11], [-0.11, 0.37, -0.03, 0.12]].forEach(b => m(lump(b[3]), c, b[0], b[1], b[2])); };
const YARD = {
  apple(m, a, b) { tree(m, a, 0x8a5a32); [[0.1, 0.4, 0.13], [-0.08, 0.34, 0.12], [0.02, 0.5, 0.14], [0.17, 0.32, 0.08], [-0.16, 0.42, 0.06]].forEach(p => m(ball(0.028, 8), b, p[0], p[1], p[2])); },
  cherry(m, a, b) { tree(m, a, b); [[0.12, 0.012, 0.1], [-0.1, 0.012, 0.13], [0.03, 0.012, 0.18]].forEach(p => m(cyl(0.025, 0.025, 0.01, 6), a, p[0], p[1], p[2])); },
  pine(m, a, b) { m(cyl(0.03, 0.04, 0.16, 7), b, 0, 0.08, 0); [[0.2, 0.26, 0.26], [0.16, 0.24, 0.4], [0.11, 0.22, 0.54]].forEach(p => m(cone(p[0], p[1], 9), a, 0, p[2], 0)); },
  flowers(m, a, b) { m(cyl(0.2, 0.22, 0.05, 18), 0x9a6b42, 0, 0.025, 0); for (let i = 0; i < 13; i++) { const r = i ? 0.06 + (i % 3) * 0.05 : 0, t = i * 2.4; m(cyl(0.006, 0.006, 0.09, 4), 0x4f9440, Math.cos(t) * r, 0.09, Math.sin(t) * r); m(lump(0.034), [a, b, 0xffffff, 0xb07be8][i % 4], Math.cos(t) * r, 0.145, Math.sin(t) * r); } },
  veg(m, a, b) { m(box(0.42, 0.05, 0.32), a, 0, 0.025, 0); for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) m(lump(0.04), [b, 0xe0603c, 0x8fcf5a][i], -0.15 + j * 0.1, 0.075, -0.1 + i * 0.1); },
  pond(m, a, b) { m(cyl(0.2, 0.21, 0.02, 20), a, 0, 0.015, 0, glowing(0x15607f)); for (let i = 0; i < 12; i++) m(lump(0.045), b, Math.cos(i * 0.5236) * 0.21, 0.025, Math.sin(i * 0.5236) * 0.21); m(cyl(0.04, 0.04, 0.008, 10), 0x5cab4c, 0.07, 0.03, 0.06); m(ball(0.04, 8), 0xffffff, -0.05, 0.05, -0.02); m(ball(0.022, 8), 0xffffff, -0.02, 0.09, -0.02); m(cone(0.01, 0.025, 5).rotateZ(-PI / 2), 0xf2a12f, 0.012, 0.088, -0.02); },
  fountain(m, a, b) { m(cyl(0.2, 0.22, 0.09, 20), a, 0, 0.045, 0); m(cyl(0.17, 0.17, 0.01, 20), b, 0, 0.092, 0, glowing(0x1d6f99)); m(cyl(0.03, 0.04, 0.2, 10), a, 0, 0.17, 0); m(cyl(0.1, 0.04, 0.04, 16), a, 0, 0.27, 0); m(cone(0.05, 0.16, 8), 0xe2f7ff, 0, 0.36, 0, glassy(0.75)); },
  swing(m, a, b) { [-0.18, 0.18].forEach(x => [-1, 1].forEach(s => { const q = m(cyl(0.014, 0.014, 0.42, 6), a, x, 0.2, s * 0.07); q.rotation.x = s * -0.34; })); m(cyl(0.016, 0.016, 0.42, 6).rotateZ(PI / 2), a, 0, 0.4, 0); [-0.07, 0.07].forEach(x => m(cyl(0.004, 0.004, 0.28, 4), 0x555555, x, 0.26, 0)); m(box(0.18, 0.02, 0.08), b, 0, 0.12, 0); },
  bench(m, a, b) { [0, 1].forEach(i => m(box(0.36, 0.02, 0.05), a, 0, 0.12, -0.03 + i * 0.06)); [0, 1].forEach(i => m(box(0.36, 0.045, 0.02), a, 0, 0.18 + i * 0.06, -0.07)); [-0.14, 0.14].forEach(x => { m(box(0.02, 0.12, 0.13), b, x, 0.06, 0); m(box(0.02, 0.16, 0.02), b, x, 0.19, -0.08); }); },
  parasol(m, a, b) { m(cyl(0.1, 0.1, 0.02, 16), 0xf4f0e6, 0, 0.14, 0); m(cyl(0.012, 0.012, 0.46, 6), 0x9a6b3f, 0, 0.23, 0); m(cone(0.24, 0.12, 8), a, 0, 0.46, 0); m(cone(0.12, 0.061, 8), b, 0, 0.492, 0); [-1, 1].forEach(s => { m(cyl(0.045, 0.045, 0.08, 10), a, s * 0.17, 0.04, 0.04); }); },
  doghouse(m, a, b) { m(box(0.2, 0.15, 0.24), b, -0.05, 0.075, -0.03); m(prism(0.24, 0.26, 0.11).rotateY(PI / 2), a, -0.05, 0.15, -0.03); m(cyl(0.05, 0.05, 0.01, 14).rotateX(PI / 2), 0x3a2a20, -0.05, 0.07, 0.092); const d = 0xd9a066; m(box(0.06, 0.06, 0.11), d, 0.14, 0.07, 0.08); m(ball(0.042, 10), d, 0.14, 0.13, 0.14); [-1, 1].forEach(s => { m(ball(0.018, 8), 0x7a4a2c, 0.14 + s * 0.035, 0.15, 0.13); m(box(0.018, 0.045, 0.018), d, 0.14 + s * 0.02, 0.022, 0.12); m(box(0.018, 0.045, 0.018), d, 0.14 + s * 0.02, 0.022, 0.04); }); m(ball(0.01, 6), 0x222222, 0.14, 0.13, 0.183); },
  mailbox(m, a, b) { m(cyl(0.015, 0.015, 0.2, 6), 0x6b4428, 0, 0.1, 0); m(box(0.1, 0.07, 0.17), a, 0, 0.23, 0); m(cyl(0.05, 0.05, 0.17, 14).rotateX(PI / 2), a, 0, 0.265, 0); m(box(0.065, 0.045, 0.01), b, 0, 0.24, 0.088); m(box(0.01, 0.08, 0.03), 0xffd33d, 0.058, 0.29, 0.02); },
  lamp(m, a, b) { m(cyl(0.05, 0.06, 0.03, 8), a, 0, 0.015, 0); m(cyl(0.013, 0.016, 0.42, 6), a, 0, 0.22, 0); m(ball(0.055, 12), b, 0, 0.46, 0, glowing(0xffb830, 0.8)); m(cone(0.06, 0.05, 8), a, 0, 0.52, 0); },
  snowman(m, a, b) { m(ball(0.12), a, 0, 0.1, 0); m(ball(0.085), a, 0, 0.25, 0); m(ball(0.06), a, 0, 0.36, 0); m(cone(0.012, 0.07, 6).rotateX(PI / 2), b, 0, 0.36, 0.085); [-0.02, 0.02].forEach(x => m(ball(0.008, 6), 0x222222, x, 0.38, 0.053)); m(new THREE.TorusGeometry(0.056, 0.016, 6, 16).rotateX(PI / 2), 0xe0483c, 0, 0.31, 0); m(cyl(0.045, 0.045, 0.06, 12), 0x2f3744, 0, 0.44, 0); m(cyl(0.075, 0.075, 0.01, 12), 0x2f3744, 0, 0.41, 0); },
  trampoline(m, a, b) { m(new THREE.TorusGeometry(0.2, 0.022, 6, 26).rotateX(PI / 2), a, 0, 0.13, 0); m(cyl(0.18, 0.18, 0.008, 24), b, 0, 0.13, 0); for (let i = 0; i < 6; i++) { const x = Math.cos(i * 1.047) * 0.2, z = Math.sin(i * 1.047) * 0.2; m(cyl(0.01, 0.01, 0.13, 5), 0xc9ced6, x, 0.065, z); m(cyl(0.007, 0.007, 0.32, 5), 0xffd33d, x, 0.29, z); } m(new THREE.TorusGeometry(0.2, 0.008, 5, 26).rotateX(PI / 2), 0xffd33d, 0, 0.45, 0); },
  unicorn(m, a, b) { m(cyl(0.16, 0.18, 0.08, 14), 0xc9ced6, 0, 0.04, 0); m(box(0.09, 0.1, 0.22), a, 0, 0.25, -0.02); [[-0.03, 0.06], [0.03, 0.06], [-0.03, -0.1], [0.03, -0.1]].forEach(p => m(box(0.025, 0.14, 0.025), a, p[0], 0.14, p[1])); const n = m(box(0.06, 0.17, 0.07), a, 0, 0.36, 0.1); n.rotation.x = 0.35; m(box(0.055, 0.06, 0.13), a, 0, 0.44, 0.17); m(cone(0.018, 0.14, 6), b, 0, 0.53, 0.17, glowing(0xc88a12)).rotation.x = 0.4; ["#f28aa0", "#9fd0f5", "#c79bff"].forEach((c, i) => m(lump(0.035), c, 0, 0.46 - i * 0.055, 0.07 - i * 0.03)); m(lump(0.05), "#f28aa0", 0, 0.27, -0.15); },
  xmas(m, a, b) { YARD.pine(m, a, 0x8a5a32); for (let i = 0; i < 14; i++) { const h = i / 14, r = 0.19 * (1 - h) + 0.03, t = i * 2.1; m(ball(0.02, 8), [0xe0483c, b, 0x4f9fe0, 0xffffff][i % 4], Math.cos(t) * r, 0.2 + h * 0.4, Math.sin(t) * r, glowing([0x8d1f18, 0xa87a10, 0x1d4f80, 0x888888][i % 4])); } m(new THREE.OctahedronGeometry(0.045), b, 0, 0.67, 0, glowing(0xffb020)); }
};
const SLOTS = [[-0.7, 0.8], [0.7, 0.8], [-0.74, 0.32], [0.74, 0.32], [-0.74, -0.2], [0.74, -0.2], [-0.33, 0.92], [0.34, 0.92]];   // 문 앞길은 비워 둔다
/* h: 벽 id 이거나 { wall, u:{roof,door,fence}, m:[...] }. detail 이 false 면(본도 지도) 마당 소품을 줄인다 */
function model(h, detail) {
  const g = new THREE.Group(), m = maker(g); if (typeof h === "string") h = { wall: h }; const u = h.u || {}, I = id => EreverseCore.itemOf(id);
  if (h.wall) wallsOf(g, h.wall);
  if (I(u.roof)) { if (!h.wall) sub(g, 0, 0, 0); ROOF[I(u.roof).k](h.wall ? m : maker(sub(g, 0, -H + 0.02, 0)), I(u.roof).c, I(u.roof).c2); }
  if (I(u.door)) { DOOR[I(u.door).k](m, I(u.door).c, I(u.door).c2); if (h.wall) windows(m, 0xffffff); }
  if (I(u.fence)) fence(g, I(u.fence));
  const yard = (h.m || []).map(I).filter(o => o && o.step === "yard").slice(-(detail === false ? 3 : SLOTS.length));
  yard.forEach((o, i) => { const s = SLOTS[i]; YARD[o.k](maker(sub(g, s[0], 0, s[1], 0, 0.86)), o.c, o.c2); });
  if (I(u.fence) || yard.length) for (let i = 0; i < 4; i++) m(box(0.2, 0.012, 0.13), 0xd9d2c3, (i % 2) * 0.03, 0.006, 0.55 + i * 0.17);   // 문 앞 디딤돌
  return g;
}
/* 아이템 하나만 (견본 그림용) */
function piece(o) { const g = new THREE.Group(), u = {}; if (o.step === "yard") { YARD[o.k](maker(g), o.c, o.c2); return g; } u[o.step] = o.id; if (o.step === "fence") { fence(g, o); return g; } return model({ wall: o.step === "roof" || o.step === "door" ? "plankW" : o.id, u: u }); }
return { swatch, model, piece, _maker: maker, _sub: sub, _prism: prism, _glow: glowing, _glass: glassy, _lam: lam, _keep: keep };
})();
