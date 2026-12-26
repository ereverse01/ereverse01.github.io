/* 본도와 반 섬 지도: 가운데 본도(사령탑과 활동 건물), 둘레에 반 섬, 다리로 연결. 활동에 입장할 때 우주선이 길을 따라 간다.
   three.js, models.js, house.js, village.js 가 먼저 로드되어 있어야 한다. */
var EreverseHub = (function () {
"use strict";
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches, coarse = matchMedia("(pointer: coarse)").matches;
const PLACES = {
  command: { n: "사령탑", i: "🗼" }, school: { n: "학교", i: "🏫" }, library: { n: "도서관", i: "📚" },
  plaza: { n: "광장", i: "⛲" }, gym: { n: "체육관", i: "🎯" }, post: { n: "우체국", i: "📮" }
};
const TOWERS = ["우주 관제탑", "등대 사령탑", "시계탑 성", "유리 마천루"];
const ERAS = ["개척 시대", "마을 시대", "도시 시대", "빛의 문명"];  // 1~4단계
const K = () => EreverseVillage.kit;
const RING = 11, BR = 17, ISL = 54, MR = 24, S = 0.5;        // 순환도로, 건물 거리, 섬까지 거리, 본도 반지름, 반 섬 축척
const ang = i => -Math.PI / 2 + i * Math.PI / 3;
const polar = (r, a) => [Math.cos(a) * r, Math.sin(a) * r];
const SLOT = { school: 0, library: 1, plaza: 2, gym: 3, post: 4 };
const bPos = id => id === "command" ? [0, 0] : polar(BR, ang(SLOT[id]) + Math.PI / 6);

let host, renderer, scene, camera, built = false, running = false, raf = 0, islands, marks, towerG, ship, rider, hits = [], movers = [], spin = [], opts = {}, sig = "";
let townG, zoom = 1, cx = 0, cz = 0, trip = null, towerKey = "", townKey = "", classesShown = [], lotsData = {};

const cyl = (a, b, h, n) => new THREE.CylinderGeometry(a, b, h, n || 24);
/* ---------- 사령탑 4가지 ---------- */
function tower(no) {
  const k = K(), g = new THREE.Group(), m = (geo, c, x, y, z, o) => k.mesh(g, geo, k.mat(c, o), x, y, z), glow = c => ({ emissive: c, emissiveIntensity: 0.75 }), anim = [];
  m(cyl(5.2, 5.6, 0.5, 40), 0xcfd3dc, 0, 0.25, 0); m(cyl(4.4, 4.7, 0.4, 40), 0xe9ecf2, 0, 0.7, 0);
  const lamps = (r, y, n, c) => { for (let i = 0; i < n; i++) { const p = polar(r, i / n * 6.283); m(new THREE.SphereGeometry(0.16, 8, 6), c, p[0], y, p[1], glow(c)); } };
  if (no === 1) {                                   // 우주 관제탑
    for (let i = 0; i < 4; i++) { const p = polar(2.6, i * Math.PI / 2 + Math.PI / 4), f = m(k.box(0.5, 5, 1.4), 0x8fa0bd, p[0], 3, p[1]); f.rotation.y = -(i * Math.PI / 2 + Math.PI / 4); }
    m(cyl(1.2, 1.9, 10), 0xeef1f7, 0, 5.8, 0); for (let y = 2.5; y < 10; y += 1.5) m(cyl(1.92 - y * 0.07, 1.92 - y * 0.07, 0.18), 0x3f8fd0, 0, y, 0, glow(0x1d5f99));
    m(cyl(3.6, 2, 1), 0x6d7b99, 0, 11, 0); m(cyl(3.3, 3.6, 1.5, 32), 0x9fe6ff, 0, 12.2, 0, { emissive: 0x2b7f9c, emissiveIntensity: 0.6, transparent: true, opacity: 0.85 });
    for (let i = 0; i < 16; i++) { const p = polar(3.48, i / 16 * 6.283); m(k.box(0.12, 1.55, 0.12), 0x44516e, p[0], 12.2, p[1]); }
    m(cyl(2.4, 3.8, 0.6, 32), 0xeef1f7, 0, 13.3, 0); lamps(3.7, 13.1, 14, 0xffd54a);
    const dish = new THREE.Group(); dish.position.set(0, 14.6, 0); g.add(dish); k.mesh(dish, cyl(0.12, 0.12, 1.6, 8), k.mat(0x555f74), 0, -0.4, 0);
    k.mesh(dish, new THREE.SphereGeometry(1.5, 24, 12, 0, 6.283, 0, 1), k.mat(0xffffff, { side: THREE.DoubleSide }), 0.3, 1.7, 0).rotation.z = 2.4; anim.push(t => dish.rotation.y = t * 0.8);
    m(cyl(0.06, 0.06, 3, 6), 0x555f74, -1.2, 15, 0); m(new THREE.SphereGeometry(0.25, 10, 8), 0xff5a4d, -1.2, 16.6, 0, glow(0xff2a1d));
  } else if (no === 2) {                            // 등대 사령탑
    for (let i = 0; i < 6; i++) m(cyl(2.5 - (i + 1) * 0.2, 2.5 - i * 0.2, 1.9), i % 2 ? 0xe04b42 : 0xfaf7ef, 0, 1.85 + i * 1.9, 0);
    for (let i = 0; i < 4; i++) m(k.box(0.5, 0.7, 0.2), 0x2f4a6b, 0, 3 + i * 2.3, 2.4 - i * 0.25, glow(0xffd98a));
    m(cyl(2.1, 1.6, 0.4), 0x39465e, 0, 12.5, 0); m(cyl(1.3, 1.3, 1.8), 0xfff2b0, 0, 13.6, 0, { emissive: 0xffd54a, emissiveIntensity: 0.9, transparent: true, opacity: 0.9 });
    m(new THREE.ConeGeometry(1.8, 1.8, 24), 0xc53b34, 0, 15.4, 0); m(new THREE.SphereGeometry(0.3, 10, 8), 0xf6c945, 0, 16.5, 0);
    const beam = new THREE.Group(); beam.position.set(0, 13.6, 0); g.add(beam);
    [1, -1].forEach(s => { const b = k.mesh(beam, new THREE.ConeGeometry(1.8, 11, 16, 1, true).rotateZ(s * Math.PI / 2), k.mat(0xfff3b0, { transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }), s * 6.6, 0, 0); b.castShadow = false; });
    anim.push(t => beam.rotation.y = t * 0.9);
    m(k.box(3, 1.8, 2.4), 0xfaf7ef, 3, 1.8, 0); m(new THREE.ConeGeometry(2.3, 1.3, 4).rotateY(Math.PI / 4), 0xc53b34, 3, 3.3, 0);
  } else if (no === 3) {                            // 시계탑 성
    m(k.box(4.4, 9, 4.4), 0xd9c7a4, 0, 5.3, 0); for (let y = 2; y < 10; y += 1.6) m(k.box(4.5, 0.12, 4.5), 0xb59f79, 0, y, 0);
    m(k.box(5, 3, 5), 0xe8d8b6, 0, 11.2, 0); m(new THREE.ConeGeometry(3.9, 4.5, 4).rotateY(Math.PI / 4), 0x2f6f8f, 0, 14.9, 0);
    [[0, 2.55, 0], [2.55, 0, Math.PI / 2]].forEach(p => { const f = m(cyl(1.1, 1.1, 0.12, 32).rotateX(Math.PI / 2), 0xfffdf4, p[0], 11.2, p[1], glow(0x8a8570)); f.rotation.y = p[2]; const h = m(k.box(0.12, 0.8, 0.05), 0x222222, p[0] * 1.04, 11.5, p[1] * 1.04); h.rotation.y = p[2]; const n = m(k.box(0.6, 0.12, 0.05), 0x222222, p[0] * 1.04 + (p[2] ? 0 : 0.25), 11.2, p[1] * 1.04 - (p[2] ? 0.25 : 0)); n.rotation.y = p[2]; });
    [[-3, -3], [3, -3], [-3, 3], [3, 3]].forEach(p => { m(cyl(1, 1.1, 6, 14), 0xe8d8b6, p[0], 3.9, p[1]); m(new THREE.ConeGeometry(1.35, 2.4, 14), 0x2f6f8f, p[0], 8.1, p[1]); m(k.box(0.06, 1.2, 0.06), 0x444444, p[0], 9.8, p[1]); m(k.box(0.8, 0.45, 0.05), 0xe2463f, p[0] + 0.42, 10.1, p[1]); });
    m(k.box(1.4, 2.2, 0.3), 0x6b4426, 0, 2, 2.3); for (let i = 0; i < 2; i++) m(k.box(0.6, 1, 0.2), 0x2f4a6b, 0, 5 + i * 2.4, 2.25, glow(0xffd98a));
  } else {                                          // 유리 마천루
    [[4.2, 5], [3.4, 4.5], [2.6, 4]].reduce((y, p, i) => { m(k.box(p[0], p[1], p[0]), 0x7cc6ef, 0, y + p[1] / 2, 0, { emissive: 0x1a5a86, emissiveIntensity: 0.55 }); for (let h = y + 0.7; h < y + p[1]; h += 0.8) m(k.box(p[0] + 0.08, 0.08, p[0] + 0.08), 0xeaf7ff, 0, h, 0); m(k.box(p[0] + 0.5, 0.3, p[0] + 0.5), 0x33415f, 0, y + p[1], 0); return y + p[1]; }, 0.9);
    m(cyl(0.12, 0.3, 3, 8), 0xdfe4ee, 0, 15.9, 0); m(new THREE.SphereGeometry(0.35, 12, 8), 0xff5a4d, 0, 17.6, 0, glow(0xff2a1d));
    const halo = new THREE.Group(); halo.position.y = 12; g.add(halo);
    k.mesh(halo, new THREE.TorusGeometry(3.6, 0.14, 8, 48).rotateX(Math.PI / 2), k.mat(0x5ff0d8, glow(0x2fc0a8)), 0, 0, 0); for (let i = 0; i < 6; i++) { const p = polar(3.6, i); k.mesh(halo, k.box(0.5, 0.8, 0.12), k.mat(0x5ff0d8, glow(0x2fc0a8)), p[0], 0, p[1]).rotation.y = -i + Math.PI / 2; }
    anim.push(t => { halo.rotation.y = t * 0.5; halo.position.y = 12 + Math.sin(t) * 0.5; });
  }
  g.userData.anim = anim; return g;
}
/* ---------- 문명 단계에 따른 모습: 1 천막·오두막 → 2 나무·벽돌 마을 → 3 도시 건물 → 4 금빛 문명 ---------- */
function evolved(id, lv) {
  const k = K(), g = new THREE.Group(), m = (geo, c, x, y, z, o) => k.mesh(g, geo, k.mat(c, o), x, y, z), gold = { emissive: 0x8a6500 };
  if (lv === 1) {                                    // 개척 시대: 흙바닥, 천막, 모닥불
    m(cyl(4, 4.2, 0.2, 28), 0xc9a873, 0, 0.1, 0);
    m(new THREE.ConeGeometry(2, 2.6, 6), { school: 0xe0a24a, library: 0x9a7bb8, plaza: 0x5aa9c9, gym: 0x5f86c9, post: 0xd9604f }[id], -0.8, 1.5, -0.5);
    m(k.box(0.7, 1.1, 0.1), 0x4a2f1c, -0.8, 0.75, 1.1);
    for (let i = 0; i < 6; i++) { const p = polar(0.55, i); m(new THREE.DodecahedronGeometry(0.2), 0x8f949b, 1.8 + p[0], 0.3, 1.2 + p[1]); }
    m(new THREE.ConeGeometry(0.35, 0.8, 8), 0xff8a2a, 1.8, 0.65, 1.2, { emissive: 0xd9480f });
    [-0.3, 0.3].forEach(x => m(k.box(0.14, 1.2, 0.14), 0x8a5a32, 2.4 + x, 0.8, -1.4)); m(k.box(1.3, 0.7, 0.12), 0xf2dfb0, 2.4, 1.5, -1.4);
    return g;
  }
  if (lv === 2) {                                    // 마을 시대: 통나무·벽돌 집
    m(cyl(4, 4.2, 0.25, 28), 0xc8c0ac, 0, 0.12, 0);
    m(k.box(3.8, 1.9, 2.6), id === "post" || id === "school" ? 0xc0694f : 0xb4804a, 0, 1.2, 0);
    for (let y = 0.6; y < 2; y += 0.45) m(k.box(3.86, 0.07, 2.66), 0x7a5230, 0, y, 0);
    m(new THREE.ConeGeometry(2.4, 1.5, 4).rotateY(Math.PI / 4).scale(1.3, 1, 0.95), 0x6b4a2c, 0, 2.9, 0);
    m(k.box(0.8, 1.2, 0.1), 0x4a2f1c, 0, 0.85, 1.33); [-1.3, 1.3].forEach(x => m(k.box(0.6, 0.6, 0.1), 0xbfe6ff, x, 1.35, 1.32));
    m(k.box(0.45, 1.2, 0.45), 0x8f949b, 1.2, 3, -0.3);
    k.tree(g, -3, 1, 0.9, 0); return g;
  }
  const base = building(id); g.add(base);
  if (lv === 4) {                                    // 빛의 문명: 금빛 단, 첨탑, 깃발, 가로등
    base.position.y = 0.5; base.scale.setScalar(1.12);
    m(cyl(5, 5.4, 0.5, 40), 0xf2c94c, 0, 0.25, 0, gold);
    for (let i = 0; i < 8; i++) { const p = polar(4.8, i * 0.785 + 0.39); m(cyl(0.08, 0.1, 1.8, 8), 0x39465e, p[0], 1.4, p[1]); m(new THREE.SphereGeometry(0.24, 10, 8), 0xfff2b0, p[0], 2.4, p[1], { emissive: 0xffc83d }); }
    [-3.6, 3.6].forEach(x => { m(cyl(0.45, 0.6, 5, 12), 0xf6f2e6, x, 3, -1.6); m(new THREE.ConeGeometry(0.75, 1.6, 12), 0xf2c94c, x, 6.3, -1.6, gold); m(k.box(0.07, 1.2, 0.07), 0x444444, x, 7.6, -1.6); m(k.box(0.9, 0.5, 0.05), 0x5ff0d8, x + 0.45, 7.9, -1.6, { emissive: 0x2fc0a8 }); });
  }
  return g;
}
function commandTower(no, lv) {
  const g = new THREE.Group();
  if (lv === 1) {                                    // 나무 망루
    const k = K(), m = (geo, c, x, y, z, o) => k.mesh(g, geo, k.mat(c, o), x, y, z);
    m(cyl(4.4, 4.8, 0.3, 32), 0xc9a873, 0, 0.15, 0);
    [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]].forEach(p => m(k.box(0.35, 5.5, 0.35), 0x8a5a32, p[0], 3, p[1]));
    m(k.box(4, 0.3, 4), 0xb4804a, 0, 5.8, 0); m(new THREE.ConeGeometry(2.9, 2, 4).rotateY(Math.PI / 4), 0xd9a441, 0, 8.2, 0);
    [[-1.7, -1.7], [1.7, -1.7], [-1.7, 1.7], [1.7, 1.7]].forEach(p => m(k.box(0.2, 1.5, 0.2), 0x8a5a32, p[0], 6.6, p[1]));
    g.userData.anim = []; return g;
  }
  const t = tower(no); t.scale.setScalar([0, 0, 0.6, 0.82, 1][lv]); g.add(t); g.userData.anim = t.userData.anim.slice();
  if (lv === 4) {
    const k = K(), halo = new THREE.Group(); halo.position.y = 1.4; g.add(halo);
    for (let i = 0; i < 10; i++) { const p = polar(6.4, i * 0.628); k.mesh(halo, new THREE.OctahedronGeometry(0.45), k.mat(0xf6c945, { emissive: 0xb98a00 }), p[0], 0, p[1]); }
    g.userData.anim.push(t => halo.rotation.y = t * 0.4);
  }
  return g;
}
/* ---------- 활동 건물 ---------- */
function building(id) {
  const k = K(), g = new THREE.Group(), m = (geo, c, x, y, z, o) => k.mesh(g, geo, k.mat(c, o), x, y, z);
  const win = (x, y, z) => m(k.box(0.55, 0.7, 0.08), 0xbfe6ff, x, y, z, { emissive: 0x335f7f });
  m(cyl(4, 4.2, 0.3, 28), 0xd9d4c6, 0, 0.15, 0);
  if (id === "school") { m(k.box(6, 2.8, 3), 0xf0c76a, 0, 1.7, 0); m(k.box(6.3, 0.35, 3.3), 0xb34a33, 0, 3.25, 0); m(k.box(1.8, 4.2, 3.2), 0xf6d98d, 0, 2.4, 0); m(new THREE.ConeGeometry(1.7, 1.4, 4).rotateY(Math.PI / 4), 0xb34a33, 0, 5.2, 0); m(cyl(0.45, 0.45, 0.1, 20).rotateX(Math.PI / 2), 0xffffff, 0, 3.8, 1.66); [-2.3, -1.45, 1.45, 2.3].forEach(x => { win(x, 2.3, 1.53); win(x, 1.1, 1.53); }); m(k.box(0.9, 1.4, 0.1), 0x6b4426, 0, 1, 1.66); }
  else if (id === "library") { m(k.box(5.4, 0.5, 3.8), 0xcfc8b8, 0, 0.55, 0); m(k.box(4.8, 2.8, 2.8), 0xb9715a, 0, 2.2, -0.3); for (let x = -2.1; x <= 2.1; x += 1.05) m(cyl(0.22, 0.26, 2.8, 12), 0xf6f2e6, x, 2.2, 1.4); m(k.box(5.4, 0.45, 3.8), 0xf6f2e6, 0, 3.8, 0); m(new THREE.CylinderGeometry(0.1, 3, 1.4, 4).rotateY(Math.PI / 4).scale(1.25, 1, 0.85), 0x7a5a8c, 0, 4.7, 0); }
  else if (id === "plaza") { m(cyl(3.4, 3.4, 0.2, 32), 0xe7c9a2, 0, 0.4, 0); m(cyl(1.9, 2.1, 0.6, 28), 0xaab2bd, 0, 0.7, 0); m(cyl(1.65, 1.65, 0.1, 28), 0x6fc8ee, 0, 1.02, 0, { emissive: 0x1d6f99 }); m(cyl(0.2, 0.32, 1.8, 12), 0xd8dee6, 0, 1.8, 0); m(cyl(0.9, 0.4, 0.3, 20), 0xaab2bd, 0, 2.7, 0); m(new THREE.ConeGeometry(0.5, 1, 14), 0xcdefff, 0, 3.3, 0, { transparent: true, opacity: 0.8 }); [0, 1, 2, 3, 4].forEach(i => { const p = polar(3, i * 1.256 + 0.5); m(k.box(0.9, 0.3, 0.35), 0x9a6b3f, p[0], 0.65, p[1]); }); }
  else if (id === "gym") { m(k.box(5.6, 2, 3.6), 0x5f86c9, 0, 1.3, 0); m(cyl(2.1, 2.1, 5.6, 28).rotateZ(Math.PI / 2).scale(1, 0.75, 0.86), 0xe6ebf5, 0, 2.3, 0); m(k.box(1.4, 1.5, 0.15), 0x2f3b55, 0, 1.05, 1.82); [-2, 2].forEach(x => win(x, 1.4, 1.83)); [[0xffffff, 0.75], [0xe2463f, 0.5], [0xffffff, 0.25]].forEach((c, i) => m(cyl(c[1], c[1], 0.1, 24).rotateX(Math.PI / 2), c[0], 0, 2.55, 1.85 + i * 0.05)); }
  else { m(k.box(4.6, 2.6, 3), 0xe4574a, 0, 1.6, 0); m(k.box(5, 0.35, 3.4), 0xfaf3e6, 0, 3.05, 0); m(new THREE.ConeGeometry(2.6, 1.3, 4).rotateY(Math.PI / 4).scale(1.35, 1, 0.9), 0xb8342c, 0, 3.85, 0); m(k.box(1.9, 0.9, 0.1), 0xfffaf0, 0, 2.3, 1.55); m(k.box(1.9, 0.08, 0.12), 0xc9a27a, 0, 2.3, 1.58); m(k.box(0.9, 1.3, 0.1), 0x6b4426, 0, 0.95, 1.55); m(cyl(0.45, 0.45, 1.1, 14), 0xd3302a, 3, 0.85, 1.4); m(new THREE.SphereGeometry(0.46, 14, 8), 0xd3302a, 3, 1.4, 1.4); }
  return g;
}
function label(text, y, w) { const sp = EreverseModels.nameSprite(text, w, w / 4); sp.position.y = y; sp.material.depthTest = false; sp.renderOrder = 6; return sp; }
/* ---------- 이레의 우주선과 같은 모양 ---------- */
function makeShip() {
  const k = K(), g = new THREE.Group(), add = (geo, m, x, y, z) => k.mesh(g, geo, m, x, y, z), std = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c }, o));
  add(new THREE.SphereGeometry(0.6, 36, 18).scale(1, 0.26, 1), std(0xd9d3f7, { metalness: 0.4, roughness: 0.3 }), 0, 0, 0);
  add(new THREE.SphereGeometry(0.36, 24, 12).scale(1, 0.35, 1), std(0x8b7fd6), 0, -0.08, 0);
  add(new THREE.TorusGeometry(0.6, 0.045, 10, 48).rotateX(Math.PI / 2), std(0xf28aa0, { emissive: 0xf28aa0, emissiveIntensity: 0.7 }), 0, 0, 0);
  for (let i = 0; i < 12; i++) { const p = polar(0.6, i / 12 * 6.283), c = i % 2 ? 0x5ff0d8 : 0xf6c945; add(new THREE.SphereGeometry(0.035, 8, 6), std(c, { emissive: c, emissiveIntensity: 1.5 }), p[0], 0.03, p[1]); }
  rider = new THREE.Group(); g.add(rider);
  k.mesh(rider, cyl(0.11, 0.17, 0.3, 10), k.mat(0x3f7fc4), 0, 0.27, 0); k.mesh(rider, new THREE.SphereGeometry(0.17, 14, 10), k.mat(0xf1c9a5), 0, 0.54, 0); k.mesh(rider, new THREE.SphereGeometry(0.18, 14, 10, 0, 6.29, 0, 1.4), k.mat(0x3b2a20), 0, 0.57, 0);
  add(new THREE.SphereGeometry(0.58, 28, 14, 0, 6.283, 0, Math.PI / 2), std(0xcdeeff, { transparent: true, opacity: 0.25, depthWrite: false }), 0, 0.05, 0);
  g.scale.setScalar(2.2); g.visible = false; return g;
}

function disc(parent, r, h, y, c) { K().mesh(parent, cyl(r, r, h, 48), K().mat(c), 0, y - h / 2, 0); }
function road(parent, a, b, w) { const k = K(), dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz), r = k.mesh(parent, k.box(len, 0.08, w), k.mat(0x6f7884), (a[0] + b[0]) / 2, 0.06, (a[1] + b[1]) / 2); r.rotation.y = -Math.atan2(dz, dx); const line = k.mesh(parent, k.box(len * 0.92, 0.02, 0.12), k.mat(0xf7f3df), r.position.x, 0.12, r.position.z); line.rotation.y = r.rotation.y; }

function build() {
  const k = K();
  scene = new THREE.Scene(); scene.background = new THREE.Color(0x3fb0dd);
  camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 600);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8aa86a, 0.75));
  const sun = new THREE.DirectionalLight(0xfff1d6, 0.75); sun.position.set(-40, 80, 30); sun.castShadow = !coarse; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -80, right: 80, top: 80, bottom: -80, far: 250 }); sun.shadow.bias = -0.0006; scene.add(sun);
  disc(scene, MR + 3.2, 0.3, -0.75, 0x86dbe8); disc(scene, MR + 1.6, 0.5, -0.35, 0xf2dfa6); disc(scene, MR, 0.7, 0, 0x8fce5a);
  const ring = k.mesh(scene, new THREE.RingGeometry(RING - 1.3, RING + 1.3, 64).rotateX(-Math.PI / 2), k.mat(0x6f7884), 0, 0.09, 0); ring.castShadow = false;
  k.mesh(scene, new THREE.RingGeometry(RING - 0.07, RING + 0.07, 64).rotateX(-Math.PI / 2), k.mat(0xf7f3df), 0, 0.13, 0).castShadow = false;
  disc(scene, RING - 2.6, 0.1, 0.1, 0xe7e2d3);
  for (let i = 0; i < 6; i++) road(scene, polar(6, ang(i)), polar(RING, ang(i)), 2);
  Object.keys(SLOT).forEach(id => { const a = ang(SLOT[id]) + Math.PI / 6; road(scene, polar(RING, a), polar(BR - 3, a), 2); });
  townG = new THREE.Group(); scene.add(townG);
  for (let i = 0; i < 70; i++) { const a = i * 0.618 * 6.283, r = MR - 1 - (i % 3), p = polar(r, a); if ([0, 1, 2, 3, 4, 5].some(j => Math.abs(Math.atan2(Math.sin(a - ang(j)), Math.cos(a - ang(j)))) < 0.14) || Object.keys(SLOT).some(id => Math.hypot(bPos(id)[0] - p[0], bPos(id)[1] - p[1]) < 5)) continue; k.tree(scene, p[0], p[1], 1.1 + (i % 4) * 0.12, i % 3 === 0 ? 1 : i % 7 === 0 ? 2 : 0); }
  islands = new THREE.Group(); scene.add(islands); marks = new THREE.Group(); scene.add(marks); ship = makeShip(); scene.add(ship);
  [0xf2c230, 0xe25c4f, 0x4f8fe0, 0xffffff].forEach((c, i) => { const m = k.car(c); m.scale.setScalar(1.4); scene.add(m); movers.push(t => { const a = t * 0.3 + i * 1.57, p = polar(RING + 0.6, a); m.position.set(p[0], 0.1, p[1]); m.rotation.y = -a - Math.PI / 2; }); });
  [0, 1].forEach(i => { const b = k.boat(); scene.add(b); movers.push(t => { const a = t * 0.04 + i * 3.1; b.position.set(Math.cos(a) * 78, -0.6, Math.sin(a) * 78); b.rotation.y = -a - Math.PI / 2; }); });
  const pl = k.plane(); scene.add(pl); movers.push(t => { const p = ((t * 7) % 220) - 110; pl.position.set(p, 26, -p * 0.3 - 20); pl.rotation.y = 0.29; });
  for (let i = 0; i < 5; i++) { const c = k.cloud(); scene.add(c); movers.push(t => c.position.set(((t * (0.8 + i * 0.15) + i * 37) % 170) - 85, 30, -60 + i * 27)); }
}
const center = cls => polar(ISL, ang(cls - 1));
/* 반 섬: 도로 격자와 학생 집을 줄여서 그린다 */
function buildIslands() {
  const k = K(), V = EreverseVillage;
  EreverseModels.dispose(islands); islands.clear(); hits = hits.filter(h => h.userData.place);
  classesShown.forEach(cls => {
    const g = new THREE.Group(), p = center(cls); g.position.set(p[0], 0, p[1]); g.userData.cls = cls; islands.add(g); hits.push(g);
    disc(g, 17.5, 0.3, -0.75, 0x86dbe8); disc(g, 16, 0.5, -0.35, 0xf2dfa6); disc(g, 14.8, 0.7, 0, 0x8fce5a);
    const half = k.N * k.C * S / 2;
    for (let i = 0; i < k.N; i++) if (k.isRoad(i)) { road(g, [-half, k.at(i) * S], [half, k.at(i) * S], 1.5); road(g, [k.at(i) * S, -half], [k.at(i) * S, half], 1.5); }
    V.lotList.forEach(l => { const o = (lotsData[cls] || {})[l.n]; if (!o) return; const x = l.x * S, z = l.z * S;
      if (o.mine) k.mesh(g, k.box(1.9, 0.1, 1.9), k.mat(0xffdc6b), x, 0.08, z);
      if (o.wall) { const h = EreverseHouse.model(o.wall); h.scale.setScalar(1.5); h.position.set(x, 0.1, z); g.add(h); } else k.mesh(g, new THREE.ConeGeometry(0.6, 0.9, 4), k.mat(0xf28a5c), x, 0.5, z);
    });
    for (let i = 0; i < 18; i++) { const q = polar(13.4, i * 0.35 + cls); if (Math.abs(q[0]) < 11 && Math.abs(q[1]) < 11) continue; k.tree(g, q[0], q[1], 0.9, i % 3 === 0 ? 1 : 0); }
    g.add(label("🏝 " + cls + "반", 6, 8));
    /* 다리: 본도 끝에서 섬까지 */
    const a = ang(cls - 1), from = polar(RING, a), to = polar(ISL - 10, a); road(islands, from, to, 2.4);
    for (let d = MR + 1; d < ISL - 14; d += 3) [-1.4, 1.4].forEach(s => { const q = polar(d, a); k.mesh(islands, k.box(0.25, 2, 0.25), k.mat(0xb98a52), q[0] - Math.sin(a) * s, -0.3, q[1] + Math.cos(a) * s); });
  });
}
/* d: { classes:[1,..], lots:{cls:{n:{wall,mine}}}, tower:1~4, marks:{건물:개수} } */
function setData(d) {
  if (!built) return;
  const s = JSON.stringify(d); if (s === sig) return; sig = s;
  classesShown = d.classes.filter(c => c >= 1 && c <= 6); lotsData = d.lots; buildIslands();
  const lv = d.levels || {};
  if (townKey !== JSON.stringify(lv)) {
    townKey = JSON.stringify(lv); EreverseModels.dispose(townG); townG.clear();
    Object.keys(SLOT).forEach(id => { const n = lv[id] || 1, p = bPos(id), g = evolved(id, n); g.position.set(p[0], 0, p[1]); g.userData.place = id; g.add(label(PLACES[id].i + " " + PLACES[id].n + " Lv." + n, n === 4 ? 10 : 7, 11)); townG.add(g); });
  }
  hits = hits.filter(h => !h.userData.place); townG.children.forEach(g => hits.push(g));
  const tl = lv.command || 1;
  if (towerKey !== d.tower + "-" + tl) { towerKey = d.tower + "-" + tl; if (towerG) scene.remove(towerG); towerG = commandTower(d.tower, tl); towerG.userData.place = "command"; towerG.add(label("🗼 사령탑 Lv." + tl, [0, 11, 14, 17, 19.5][tl], 12)); scene.add(towerG); spin = towerG.userData.anim; }
  hits.push(towerG);
  EreverseModels.dispose(marks); marks.clear();
  Object.keys(d.marks || {}).forEach(id => { if (!PLACES[id]) return; const p = bPos(id), sp = label("❗ 새 활동 " + d.marks[id], id === "command" ? 22 : 9.6, 7); sp.position.x = p[0]; sp.position.z = p[1]; marks.add(sp); });
}
/* ---------- 우주선 이동 ---------- */
function route(cls, lot, place) {
  const pts = [], a = ang(cls - 1), c = center(cls), k = K(), l = EreverseVillage.lotList[lot - 1];
  if (cls && classesShown.includes(cls)) {
    const x = l ? l.x * S : 0, z = l ? l.z * S : 0, rz = l ? (l.z + (k.isRoad(l.r - 1) ? -k.C : k.C)) * S : 0;
    pts.push([c[0] + x, c[1] + z], [c[0] + x, c[1] + rz], [c[0], c[1] + rz], [c[0], c[1]], polar(ISL - 11, a), polar(RING, a));
  } else pts.push(polar(RING, ang(0)));
  if (place === "command") pts.push(polar(5.8, cls ? a : ang(0)));
  else {
    const b = ang(SLOT[place]) + Math.PI / 6, from = cls ? a : ang(0), turn = Math.atan2(Math.sin(b - from), Math.cos(b - from));
    for (let i = 1; i <= 8; i++) pts.push(polar(RING, from + turn * i / 8));
    pts.push(polar(BR - 4.2, b));
  }
  return pts;
}
function travel(cls, lot, place, seconds, done) {
  if (!built || reduce) return done();
  if (trip) return;
  const pts = route(cls, lot, place), len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const keep = [cx, cz, zoom]; ship.visible = true;
  const finish = () => { if (!trip) return; trip = null; ship.visible = false; cx = keep[0]; cz = keep[1]; zoom = keep[2]; place_(); done(); };
  trip = { t0: performance.now(), dur: seconds * 1000, pts: pts, len: len, finish: finish };
}
function moveTrip(now, t) {
  const u = (now - trip.t0) / trip.dur, board = 0.16, v = Math.max(0, Math.min(1, (u - board) / (0.96 - board))), e = v * v * (3 - 2 * v), L = trip.len[trip.len.length - 1], d = e * L;
  let i = 1; while (i < trip.len.length - 1 && trip.len[i] < d) i++;
  const a = trip.pts[i - 1], b = trip.pts[i], f = (d - trip.len[i - 1]) / ((trip.len[i] - trip.len[i - 1]) || 1), x = a[0] + (b[0] - a[0]) * f, z = a[1] + (b[1] - a[1]) * f;
  const rise = Math.min(1, u / board);                       // 타는 동안 떠오른다
  ship.position.set(x, 0.8 + rise * 1.4 + Math.sin(t * 8) * 0.12, z); ship.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]);
  rider.position.set((1 - rise) * 1.4, (1 - rise) * -0.4, 0);   // 집에서 나와 올라탄다
  cx += (x - cx) * 0.18; cz += (z - cz) * 0.18; zoom += (3.2 - zoom) * 0.08; place_();
  if (u >= 1) trip.finish();
}
function place_() {
  const w = host.clientWidth || 1, h = host.clientHeight || 1, view = Math.max(92, 140 / (w / h)) / zoom, vw = view * (w / h);
  Object.assign(camera, { left: -vw / 2, right: vw / 2, top: view / 2, bottom: -view / 2 }); camera.updateProjectionMatrix();
  camera.position.set(cx + 140, 132, cz + 140); camera.lookAt(cx, 0, cz);
}
function resize() { if (!built) return; const w = host.clientWidth, h = host.clientHeight; if (w && h) { renderer.setSize(w, h, false); place_(); } }
function frame(now) {
  if (!running) return; raf = requestAnimationFrame(frame);
  const t = reduce ? 0 : now / 1000; movers.forEach(f => f(t)); spin.forEach(f => f(t)); marks.position.y = Math.sin(t * 3) * 0.3; if (trip) moveTrip(now, t); renderer.render(scene, camera);
}
function wire() {
  const el = renderer.domElement, pts = new Map(); let moved = 0, pinch = 0;
  const setZoom = z => { zoom = Math.max(0.8, Math.min(5, z)); place_(); };
  el.addEventListener("pointerdown", e => { pts.set(e.pointerId, [e.clientX, e.clientY]); el.setPointerCapture(e.pointerId); if (pts.size === 1) moved = 0; pinch = 0; });
  el.addEventListener("pointermove", e => {
    const p = pts.get(e.pointerId); if (!p || trip) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    if (pts.size === 1) { const k = (camera.right - camera.left) / host.clientWidth; cx -= (dx * 0.707 + dy * 1.32) * k; cz -= (-dx * 0.707 + dy * 1.32) * k; cx = Math.max(-60, Math.min(60, cx)); cz = Math.max(-60, Math.min(60, cz)); place_(); }
    else { const a = [...pts.values()], d2 = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); if (pinch) setZoom(zoom * d2 / pinch); pinch = d2; moved = 99; }
  });
  const up = e => {
    if (!pts.delete(e.pointerId) || pts.size || e.type !== "pointerup") return;
    if (trip) return trip.finish();                          // 이동 중에 누르면 건너뛰기
    if (moved > 8) return;
    const r = el.getBoundingClientRect(), ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), camera);
    const h = ray.intersectObjects(hits, true).find(x => x.object.type === "Mesh"); if (!h) return;
    let o = h.object; while (o && !o.userData.place && !o.userData.cls) o = o.parent;
    if (o && o.userData.place) opts.onPlace(o.userData.place); else if (o) opts.onIsland(o.userData.cls);
  };
  el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
  el.addEventListener("wheel", e => { e.preventDefault(); if (!trip) setZoom(zoom * Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
}
function make(canvasEl) { const r = new THREE.WebGLRenderer(Object.assign({ antialias: true }, canvasEl)); return r; }
/* 선생님이 고를 때 보는 사령탑 그림 4장 */
let previews = null;
function towerPreviews() {
  if (previews) return previews;
  const r = make({ preserveDrawingBuffer: true }); r.setSize(300, 380);
  previews = [1, 2, 3, 4].map(no => {
    const sc = new THREE.Scene(); sc.background = new THREE.Color(0x8fd0ee); sc.add(new THREE.HemisphereLight(0xffffff, 0x8aa86a, 0.8));
    const sun = new THREE.DirectionalLight(0xfff1d6, 0.8); sun.position.set(-20, 40, 25); sc.add(sun);
    const t = tower(no); t.userData.anim.forEach(f => f(0.6)); sc.add(t); disc(sc, 8, 0.5, 0, 0x8fce5a);
    const cam = new THREE.OrthographicCamera(-9, 9, 12.5, -10.3, 1, 200); cam.position.set(30, 24, 40); cam.lookAt(0, 8, 0); r.render(sc, cam); return r.domElement.toDataURL("image/jpeg", 0.9);
  });
  r.dispose(); r.forceContextLoss(); return previews;
}
return {
  PLACES, TOWERS, ERAS, towerPreviews, setData, travel, resize,
  mount(el, o) {
    if (built) return true; host = el; opts = o || {};
    try { renderer = make(); } catch (e) { return false; }
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.shadowMap.enabled = !coarse; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.setAttribute("aria-label", "본도와 반 섬 지도. 건물을 누르면 들어가요."); renderer.domElement.style.cssText = "display:block;width:100%;height:100%;touch-action:none";
    el.appendChild(renderer.domElement); build(); built = true; wire(); new ResizeObserver(resize).observe(el); return true;
  },
  start() { if (!built || running) return; running = true; resize(); raf = requestAnimationFrame(frame); },
  stop() { running = false; cancelAnimationFrame(raf); if (trip) trip.finish(); },
  busy: () => !!trip,
  _screen(id) { const p = bPos(id), v = new THREE.Vector3(p[0], id === "command" ? 5 : 2, p[1]).project(camera), r = renderer.domElement.getBoundingClientRect(); return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height }; }
};
})();
