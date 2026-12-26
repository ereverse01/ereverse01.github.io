/* 본도와 반 섬 지도: 가운데 본도(사령탑과 활동 건물), 둘레에 반 섬, 다리로 연결. 활동에 입장할 때 우주선이 길을 따라 간다.
   three.js, models.js, house.js, land.js, village.js 가 먼저 로드되어 있어야 한다. */
var EreverseHub = (function () {
"use strict";
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches, coarse = matchMedia("(pointer: coarse)").matches;
const PLACES = {
  command: { n: "사령탑", i: "🗼" }, school: { n: "학교", i: "🏫" }, library: { n: "도서관", i: "📚" },
  plaza: { n: "광장", i: "⛲" }, gym: { n: "체육관", i: "🎯" }, post: { n: "우체국", i: "📮" }
};
const TOWERS = ["우주 관제탑", "등대 사령탑", "시계탑 성", "유리 마천루"];
const ERAS = ["마을 시대", "도시 시대", "왕국 시대", "빛의 문명"];  // 1~4단계
const L = () => EreverseLand, K = () => Object.assign({}, EreverseLand, EreverseVillage.kit);
const ISL = 76, MR = 36, S = 0.52;                      // 섬까지 거리, 본도 반지름, 반 섬 축척
const ang = i => -Math.PI / 2 + i * Math.PI / 3 + [0.05, -0.1, 0.08, -0.04, 0.1, -0.07][((i % 6) + 6) % 6];
const polar = (r, a) => [Math.cos(a) * r, Math.sin(a) * r];
/* 본도 건물 자리: 반듯하지 않게 */
const SPOT = { command: [0, -1], school: [17, -13], library: [20, 9], plaza: [-2, 16], gym: [-20, 7], post: [-16, -15] };
const bPos = id => SPOT[id];
let main = null;                                          // 본도 지형과 길

let host, renderer, scene, camera, built = false, running = false, raf = 0, islands, marks, towerG, ship, rider, hits = [], movers = [], spin = [], townSpin = [], opts = {}, sig = "";
let townG, mainG, zoom = 1, cx = 0, cz = 0, trip = null, towerKey = "", townKey = "", classesShown = [], lotsData = {};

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
/* 1단계부터 번듯한 건물(금빛 단, 첨탑, 가로등). 2 별채와 정원, 3 뒤편의 큰 성탑, 4 떠 있는 수정 고리와 빛기둥 */
const ACCENT = { school: 0xe8803c, library: 0x4f86b8, plaza: 0x46a86a, gym: 0x62a860, post: 0xc4483a };
function evolved(id, lv) {
  const k = K(), g = new THREE.Group(), m = (geo, c, x, y, z, o) => k.mesh(g, geo, k.mat(c, o), x, y, z), gold = { emissive: 0x8a6500 }, anim = [];
  const base = building(id); g.add(base); g.userData.anim = anim;
  base.position.y = 0.5; base.scale.setScalar(1.12);
  m(cyl(5, 5.4, 0.5, 40), 0xf2c94c, 0, 0.25, 0, gold);
  for (let i = 0; i < 8; i++) { const p = polar(4.8, i * 0.785 + 0.39); m(cyl(0.08, 0.1, 1.8, 8), 0x39465e, p[0], 1.4, p[1]); m(new THREE.SphereGeometry(0.24, 10, 8), 0xfff2b0, p[0], 2.4, p[1], { emissive: 0xffc83d }); }
  [-3.6, 3.6].forEach(x => { m(cyl(0.45, 0.6, 5, 12), 0xf6f2e6, x, 3, -1.6); m(new THREE.ConeGeometry(0.75, 1.6, 12), 0xf2c94c, x, 6.3, -1.6, gold); m(k.box(0.07, 1.2, 0.07), 0x444444, x, 7.6, -1.6); m(k.box(0.9, 0.5, 0.05), 0x5ff0d8, x + 0.45, 7.9, -1.6, { emissive: 0x2fc0a8 }); });
  if (lv >= 2) {                                      // 도시 시대: 넓은 아래 단, 별채 두 채, 꽃 정원
    m(cyl(6.6, 7, 0.3, 40), 0xe4dccb, 0, 0.12, 0);
    [-1, 1].forEach(s => { const c = k.cottage(g, { w: 2.2, d: 2, h: 1.5, rh: 1.1, roof: ACCENT[id] }); c.position.set(s * 5.2, 0.27, 1.2); c.rotation.y = -s * 0.5; });
    for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283, p = polar(6.3, a); if (Math.sin(a) > 0.9) continue; m(new THREE.IcosahedronGeometry(0.34, 0), 0x4f9440, p[0], 0.55, p[1]); if (i % 2) m(new THREE.IcosahedronGeometry(0.15, 0), [0xff7aa8, 0xffd33d, 0xffffff][i % 3], p[0], 0.88, p[1]); }
  }
  if (lv >= 3) {                                      // 왕국 시대: 성탑과 아치
    m(cyl(1.3, 1.7, 9, 16), 0xf6f2e6, 0, 4.8, -4.4);
    [4.5, 7].forEach(y => { for (let i = -2; i <= 2; i++) { const a = Math.PI / 2 + i * 0.55; m(k.box(0.34, 0.7, 0.2), 0xbfe3f7, Math.cos(a) * 1.5, y, -4.4 + Math.sin(a) * 1.5, { emissive: 0x2c5a73 }).rotation.y = -a + Math.PI / 2; } });
    m(cyl(1.9, 1.6, 0.5, 16), 0xf2c94c, 0, 9.5, -4.4, gold);
    m(new THREE.SphereGeometry(1.5, 20, 12, 0, 6.283, 0, 1.5708), ACCENT[id], 0, 9.7, -4.4); m(new THREE.ConeGeometry(0.28, 2, 8), 0xf2c94c, 0, 12, -4.4, gold);
    [-1, 1].forEach(s => { m(cyl(0.6, 0.75, 6.2, 12), 0xf6f2e6, s * 2.9, 3.4, -4.2); m(new THREE.ConeGeometry(0.95, 2.2, 12), ACCENT[id], s * 2.9, 7.6, -4.2); m(k.box(1.8, 0.4, 0.5), 0xe9d6ac, s * 1.6, 5.4, -4.3); });
  }
  if (lv === 4) {                                     // 빛의 문명: 빛기둥, 도는 수정 고리, 떠 있는 별
    const beam = m(cyl(0.5, 1, 9, 16), 0xbff6ff, 0, 17, -4.4, { emissive: 0x6fe0ff, transparent: true, opacity: 0.35 }); beam.castShadow = false; beam.userData.keep = true;
    const halo = new THREE.Group(), star = new THREE.Group(); g.add(halo, star); halo.position.set(0, 7.8, -4.4); star.position.set(0, 15, -4.4);
    k.mesh(halo, new THREE.TorusGeometry(2.7, 0.1, 8, 48).rotateX(Math.PI / 2), k.mat(0x8ff4ff, { emissive: 0x39c8e0 }), 0, 0, 0).castShadow = false;
    for (let i = 0; i < 6; i++) { const p = polar(2.7, i * 1.047); k.mesh(halo, new THREE.OctahedronGeometry(0.4), k.mat(0xf6c945, { emissive: 0xb98a00 }), p[0], 0, p[1]); }
    k.mesh(star, new THREE.OctahedronGeometry(1.2), k.mat(0xfff2b0, { emissive: 0xffc83d }), 0, 0, 0);
    anim.push(t => { halo.rotation.y = t * 0.45; halo.position.y = 7.8 + Math.sin(t * 1.3) * 0.35; star.rotation.y = -t; star.position.y = 15 + Math.sin(t * 2) * 0.4; });
  }
  return g;
}
/* 사령탑도 1단계부터 완성된 탑. 2 둘레의 작은 탑, 3 떠 있는 고리, 4 빛기둥과 왕관 */
function commandTower(no, lv) {
  const k = K(), g = new THREE.Group(), t = tower(no), anim = t.userData.anim.slice(); g.add(t); g.userData.anim = anim;
  const halo = new THREE.Group(); halo.position.y = 1.4; g.add(halo);
  for (let i = 0; i < 10; i++) { const p = polar(6.4, i * 0.628); k.mesh(halo, new THREE.OctahedronGeometry(0.45), k.mat(0xf6c945, { emissive: 0xb98a00 }), p[0], 0, p[1]); }
  anim.push(s => halo.rotation.y = s * 0.4);
  if (lv >= 2) for (let i = 0; i < 4; i++) { const p = polar(7.6, i * 1.571 + 0.785); k.mesh(g, cyl(0.7, 0.9, 5.5, 12), k.mat(0xf6f2e6), p[0], 2.75, p[1]); k.mesh(g, new THREE.ConeGeometry(1.1, 2.2, 12), k.mat([0xe8564a, 0x4f86b8, 0x46a86a, 0x9a6bd0][i]), p[0], 6.6, p[1]); k.mesh(g, k.box(0.9, 0.5, 0.06), k.mat(0x5ff0d8, { emissive: 0x2fc0a8 }), p[0] + 0.45, 8.2, p[1]); k.mesh(g, k.box(0.07, 1.2, 0.07), k.mat(0x444444), p[0], 8, p[1]); }
  if (lv >= 3) { const ring = new THREE.Group(); g.add(ring); ring.position.y = 12; k.mesh(ring, new THREE.TorusGeometry(5, 0.18, 8, 60).rotateX(Math.PI / 2), k.mat(0x8ff4ff, { emissive: 0x39c8e0 }), 0, 0, 0).castShadow = false; for (let i = 0; i < 6; i++) { const p = polar(5, i * 1.047); k.mesh(ring, new THREE.OctahedronGeometry(0.6), k.mat(0x8ff4ff, { emissive: 0x39c8e0 }), p[0], 0, p[1]); } anim.push(s => { ring.rotation.y = -s * 0.6; ring.position.y = 12 + Math.sin(s) * 0.6; }); }
  if (lv === 4) {
    const beam = k.mesh(g, cyl(0.6, 1.2, 14, 16), k.mat(0xbff6ff, { emissive: 0x6fe0ff, transparent: true, opacity: 0.35 }), 0, 23, 0); beam.castShadow = false;
    const crown = new THREE.Group(); g.add(crown); crown.position.y = 23;
    k.mesh(crown, new THREE.OctahedronGeometry(1.6), k.mat(0xfff2b0, { emissive: 0xffc83d }), 0, 0, 0);
    for (let i = 0; i < 8; i++) { const p = polar(2.8, i * 0.785); k.mesh(crown, new THREE.ConeGeometry(0.35, 1.3, 6), k.mat(0xf6c945, { emissive: 0xb98a00 }), p[0], 0, p[1]); }
    anim.push(s => { crown.rotation.y = s * 0.7; crown.position.y = 23 + Math.sin(s * 1.7) * 0.5; });
  }
  return g;
}
/* ---------- 활동 건물 ---------- */
function building(id) {
  const k = K(), g = new THREE.Group(), m = (geo, c, x, y, z, o) => k.mesh(g, geo, k.mat(c, o), x, y, z);
  const house = (x, z, o) => { const c = k.cottage(g, o); c.position.set(x, 0.1, z); return c; };
  m(k.cyl(4.6, 5, 0.22, 11), 0xd8cdb2, 0, 0.05, 0);
  if (id === "school") {                               // 종탑이 있는 주황 지붕 학교
    house(0, -0.4, { w: 6, d: 3, h: 2.2, roof: 0xe8803c, wall: 0xf8e6bd });
    m(k.box(1.6, 2.2, 1.6), 0xf8e6bd, 0, 4.2, -0.4); m(new THREE.ConeGeometry(1.45, 1.6, 4).rotateY(Math.PI / 4), 0x3f7a78, 0, 6.1, -0.4); m(k.cyl(0.5, 0.5, 0.12, 20).rotateX(Math.PI / 2), 0xffffff, 0, 4.5, 0.45); m(k.box(0.08, 0.36, 0.06), 0x222222, 0, 4.62, 0.53); m(k.box(0.3, 0.08, 0.06), 0x222222, 0.1, 4.5, 0.53);
  } else if (id === "library") {                       // 파란 지붕 두 채와 큰 책
    house(-0.7, -0.6, { w: 4.4, d: 3, h: 2.4, roof: 0x4f86b8, wall: 0xf4ead2, door: 0x8a4a3a, rh: 1.9 });
    house(2.6, 0.4, { w: 2.2, d: 2.2, h: 1.7, roof: 0x3f6f9e, wall: 0xf4ead2, rh: 1.3 });
    [[0xd9604f, 0], [0x59a86a, 0.36], [0xf2c14a, 0.72]].forEach(b => m(k.box(1.5 - b[1] * 0.3, 0.34, 1.05), b[0], -3, 0.42 + b[1], 2));
  } else if (id === "plaza") {                         // 큰 나무 무대, 분수, 천막 가게
    m(k.cyl(2.3, 2.5, 0.5, 20), 0xb98556, 0, 0.35, 0); m(k.cyl(1.9, 1.9, 0.1, 20), 0xd9ab73, 0, 0.65, 0);
    k.tree(g, -0.3, 0.6, -0.3, 2.3, 0);
    m(k.cyl(1.2, 1.3, 0.55, 18), 0xaab2bd, 3, 0.4, 1.4); m(k.cyl(1, 1, 0.08, 18), 0x6fc8ee, 3, 0.7, 1.4, { emissive: 0x1d6f99 }); m(new THREE.ConeGeometry(0.35, 1.1, 10), 0xd6f2ff, 3, 1.3, 1.4, { transparent: true, opacity: 0.8 });
    [[0xe8564a, -3, 1.6], [0x4f9fe0, -1.6, 3]].forEach(s => { [-0.55, 0.55].forEach(x => m(k.box(0.09, 1.5, 0.09), 0x6b4428, s[1] + x, 0.95, s[2])); m(k.gable(1.6, 1.2, 0.5), s[0], s[1], 1.7, s[2]); m(k.box(1.3, 0.55, 0.7), 0xc99b62, s[1], 0.45, s[2]); });
  } else if (id === "gym") {                           // 초록 둥근 지붕 체육관
    m(k.box(6, 2, 3.8), 0xf1e2c0, 0, 1.2, 0); m(k.cyl(2.2, 2.2, 6.2, 24).rotateZ(Math.PI / 2).scale(1, 0.8, 0.95), 0x62a860, 0, 2.2, 0);
    [-3.1, 3.1].forEach(x => m(k.cyl(2.32, 2.32, 0.22, 24).rotateZ(Math.PI / 2).scale(1, 0.8, 0.95), 0x6b4428, x, 2.2, 0));
    m(k.box(1.5, 1.6, 0.16), 0x6b4428, 0, 0.95, 1.95); [-2.1, 2.1].forEach(x => m(k.box(0.9, 0.8, 0.12), 0xbfe3f7, x, 1.4, 1.93, { emissive: 0x2c5a73 }));
    [[0xffffff, 0.7], [0xe2463f, 0.46], [0xffffff, 0.22]].forEach((c, i) => m(k.cyl(c[1], c[1], 0.1, 20).rotateX(Math.PI / 2), c[0], 0, 2.7, 1.95 + i * 0.05));
    [-3.6, 3.6].forEach(x => { m(k.box(0.09, 2.6, 0.09), 0x6b4428, x, 1.3, 2.2); m(k.box(0.9, 0.55, 0.05), 0xe8564a, x + 0.45, 2.3, 2.2); });
  } else {                                             // 빨간 지붕 우체국과 우체통
    house(-0.4, -0.3, { w: 4.6, d: 3, h: 2, roof: 0xc4483a, wall: 0xfaf0da, door: 0x8a4a3a });
    for (let i = 0; i < 5; i++) m(k.box(0.42, 0.12, 0.8), i % 2 ? 0xffffff : 0xd9483b, -1.24 + i * 0.42, 1.8, 1.6);
    m(k.cyl(0.45, 0.45, 1.1, 14), 0xd3302a, 3, 0.75, 1.5); m(new THREE.SphereGeometry(0.46, 14, 8), 0xd3302a, 3, 1.3, 1.5); m(k.box(0.5, 0.1, 0.1), 0x222222, 3, 1.05, 1.95);
  }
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
  camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 900);
  scene.add(new THREE.HemisphereLight(0xfff4e2, 0x66805a, 0.6));
  const sun = new THREE.DirectionalLight(0xffeccb, 0.68); sun.position.set(-60, 110, 36); sun.castShadow = !coarse; sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -115, right: 115, top: 115, bottom: -115, far: 340 }); sun.shadow.bias = -0.0006; scene.add(sun);
  const sea = k.mesh(scene, new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), k.mat(0x2f9fd0, { transparent: true, opacity: 0.86 }), 0, k.SEA, 0); sea.castShadow = false;
  buildMain();
  townG = new THREE.Group(); scene.add(townG);
  islands = new THREE.Group(); scene.add(islands); marks = new THREE.Group(); scene.add(marks); ship = makeShip(); scene.add(ship);
  [0xf2c230, 0xe25c4f, 0x4f8fe0].forEach((c, i) => { const m = k.car(c); m.scale.setScalar(1.3); scene.add(m); const n = main.ring.length; movers.push(t => { const u = (t * 1.6 + i * n / 3) % n, a = main.ring[Math.floor(u)], b = main.ring[(Math.floor(u) + 1) % n], f = u % 1, x = a[0] + (b[0] - a[0]) * f, z = a[1] + (b[1] - a[1]) * f; m.position.set(x, main.land.height(x, z) + 0.1, z); m.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]); }); });
  [0, 1].forEach(i => { const b = k.boat(); scene.add(b); movers.push(t => { const a = t * 0.04 + i * 3.1; b.position.set(Math.cos(a) * 112, -0.5, Math.sin(a) * 112); b.rotation.y = -a - Math.PI / 2; }); });
  const pl = k.plane(); scene.add(pl); movers.push(t => { const p = ((t * 7) % 220) - 110; pl.position.set(p, 30, -p * 0.3 - 20); pl.rotation.y = 0.29; });
  for (let i = 0; i < 5; i++) { const c = k.cloud(); scene.add(c); movers.push(t => c.position.set(((t * (0.8 + i * 0.15) + i * 47) % 230) - 115, 34, -80 + i * 37)); }
}
const center = cls => polar(ISL + [0, 5, -2, 4, -1, 3][(cls - 1) % 6], ang(cls - 1));
const rot = cls => { const a = ang(cls - 1); return Math.atan2(-Math.cos(a), -Math.sin(a)); };   // 섬의 부두가 본도를 보게
const toWorld = (cls, p) => { const c = center(cls), t = rot(cls), x = p[0] * S, z = p[1] * S; return [c[0] + x * Math.cos(t) + z * Math.sin(t), c[1] - x * Math.sin(t) + z * Math.cos(t)]; };
/* ---------- 본도: 언덕, 돌바닥 광장, 구불구불한 흙길, 연못·밭·우물 ---------- */
function buildMain() {
  const k = K(), r = k.rng(4242), pond = [-9, 27], farm = [27, -4], well = [9, 17], others = Object.keys(SPOT).filter(id => id !== "command");
  const land = k.island({ seed: 17, R: MR, hill: 7, pads: [{ x: 0, z: -1, r: 11 }, { x: pond[0], z: pond[1], r: 4 }, { x: farm[0], z: farm[1], r: 4.5 }].concat(others.map(id => ({ x: SPOT[id][0], z: SPOT[id][1], r: 7.5 }))) });
  const H = land.height;
  mainG = new THREE.Group(); scene.add(mainG); mainG.add(k.terrain(land, coarse ? 110 : 150));
  /* 광장 둘레를 도는 일그러진 길 */
  const ringPts = []; for (let i = 0; i < 12; i++) ringPts.push(polar(11.5 + [0.5, -1, 1.2, 0, -0.8, 1.5, -0.5, 0.8, -1.2, 1, 0, -0.6][i], i / 12 * 6.283));
  const ring = k.curve(ringPts, true); k.dirt(mainG, ring.concat([ring[0]]), 2.4, H);
  const nearRing = p => ring.reduce((b, q, i) => Math.hypot(q[0] - p[0], q[1] - p[1]) < Math.hypot(ring[b][0] - p[0], ring[b][1] - p[1]) ? i : b, 0);
  const paths = {}, spokes = {};
  others.forEach(id => {
    const p = SPOT[id], door = [p[0] * 0.86, p[1] * 0.86 + 3.4 * (p[1] < 6 ? 1 : 0.2)], at = nearRing(door), from = ring[at];
    paths[id] = { at: at, pts: k.curve([from, [(from[0] + door[0]) / 2 + (r() - 0.5) * 5, (from[1] + door[1]) / 2 + (r() - 0.5) * 5], door], false) };
    k.dirt(mainG, paths[id].pts, 1.8, H);
  });
  for (let i = 0; i < 6; i++) { const a = ang(i), at = nearRing(polar(11.5, a)); spokes[i] = { at: at, pts: k.curve([ring[at], polar(19, a + (r() - 0.5) * 0.3), polar(land.radius(a) * 0.9, a)], false) }; k.dirt(mainG, spokes[i].pts, 2, H); }
  /* 광장: 돌바닥과 깃발, 가로등 */
  const stones = [0xd9d2c3, 0xcfc6b6, 0xe6e0d3, 0xc9a99a];
  for (let n0 = 0; n0 < 8; n0++) { const rad = 2 + n0 * 0.95, n = Math.round(rad * 5.2); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + n0 * 0.3, q = polar(rad, a); k.mesh(mainG, k.box(0.95, 0.1, 0.82), k.mat(stones[n0 === 7 ? 3 : (i * 7 + n0) % 3]), q[0], H(q[0], q[1] - 1) + 0.12, q[1] - 1, -a + Math.PI / 2).castShadow = false; } }
  const posts = [0.5, 1.75, 3.4, 4.7].map(a => { const q = polar(8.6, a), y = H(q[0], q[1] - 1); k.lamp(mainG, q[0], y, q[1] - 1); return [q[0], y + 2.2, q[1] - 1]; });
  posts.forEach((p, i) => k.bunting(mainG, p, posts[(i + 1) % 4]));
  /* 연못과 오리 */
  const py = H(pond[0], pond[1]);
  k.mesh(mainG, k.cyl(3.6, 3.8, 0.16, 14), k.mat(0x6fc3e8, { emissive: 0x174f6b }), pond[0], py + 0.1, pond[1]).scale.z = 0.75;
  for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283; k.mesh(mainG, new THREE.DodecahedronGeometry(0.4 + r() * 0.2), k.mat(0xa4a9a2, { flatShading: true }), pond[0] + Math.cos(a) * 3.8, py + 0.15, pond[1] + Math.sin(a) * 2.9); }
  [[-1, 0.4], [1.1, -0.6]].forEach(d => { const x = pond[0] + d[0], z = pond[1] + d[1]; k.mesh(mainG, new THREE.SphereGeometry(0.34, 10, 8), k.mat(0xffffff), x, py + 0.4, z).scale.set(1.3, 0.8, 1); k.mesh(mainG, new THREE.SphereGeometry(0.19, 8, 6), k.mat(0xffffff), x + 0.4, py + 0.72, z); k.mesh(mainG, new THREE.ConeGeometry(0.08, 0.22, 5).rotateZ(-1.57), k.mat(0xf2a12f), x + 0.65, py + 0.7, z); });
  /* 밭과 울타리 */
  for (let row = 0; row < 5; row++) for (let i = 0; i < 9; i++) { const x = farm[0] - 3.2 + i * 0.8, z = farm[1] - 2.6 + row * 1.3, y = H(x, z); k.mesh(mainG, k.box(0.8, 0.12, 0.7), k.mat(0x9a6b42), x, y + 0.08, z).castShadow = false; if (row < 2) k.mesh(mainG, new THREE.ConeGeometry(0.16, 0.9, 5), k.mat(0xe4bb43), x, y + 0.55, z); else k.mesh(mainG, new THREE.IcosahedronGeometry(0.27, 0), k.mat(row === 2 ? 0xf08a2c : 0x7fbc50), x, y + 0.32, z); }
  k.fence(mainG, [[farm[0] - 4.2, farm[1] - 3.6], [farm[0] + 4.2, farm[1] - 3.6], [farm[0] + 4.4, farm[1] + 3.8], [farm[0] - 4, farm[1] + 3.9]], H);
  /* 우물 */
  const wy = H(well[0], well[1]);
  k.mesh(mainG, k.cyl(1, 1.1, 0.8, 12), k.mat(0xaaa59a), well[0], wy + 0.4, well[1]); k.mesh(mainG, k.cyl(0.75, 0.75, 0.05, 12), k.mat(0x3f8fbf), well[0], wy + 0.82, well[1]);
  [-0.8, 0.8].forEach(x => k.mesh(mainG, k.box(0.16, 1.8, 0.16), k.mat(0x6b4428), well[0] + x, wy + 1.3, well[1])); k.mesh(mainG, k.gable(2.4, 1.6, 0.8), k.mat(0xc4503c), well[0], wy + 2.2, well[1]);
  /* 나무, 풀꽃 */
  const roadPts = ring.concat(...Object.values(paths).map(p => p.pts), ...Object.values(spokes).map(p => p.pts));
  const free = (x, z) => Math.hypot(x, z + 1) > 10.5 && !Object.keys(SPOT).some(id => Math.hypot(SPOT[id][0] - x, SPOT[id][1] - z) < 9) && Math.hypot(x - pond[0], z - pond[1]) > 5 && Math.hypot(x - farm[0], z - farm[1]) > 6 && Math.hypot(x - well[0], z - well[1]) > 2.5 && !roadPts.some(p => Math.hypot(p[0] - x, p[1] - z) < 2.1);
  for (let i = 0, made = 0; i < 2500 && made < 150; i++) { const x = (r() - 0.5) * MR * 2.2, z = (r() - 0.5) * MR * 2.2, y = H(x, z); if (y < 0.3 || !free(x, z)) continue; made++; k.tree(mainG, x, y - 0.1, z, 1.1 + r() * 0.8, r() < 0.35 ? 1 : r() < 0.12 ? 2 : r() < 0.1 ? 3 : 0); }
  k.scatter(mainG, land, coarse ? 700 : 1400, 8, free);
  k.bake(mainG);
  main = { land: land, ring: ring, paths: paths, spokes: spokes };
}
/* 섬에서 본도까지의 다리: 살짝 휘고 가운데가 솟는다 */
function bridge(cls) {
  const a = ang(cls - 1), i = (cls - 1) % 6, start = toWorld(cls, L().layout(cls).gate), spoke = main.spokes[i].pts, end = spoke[spoke.length - 1], bend = i % 2 ? 4 : -4;
  return L().curve([start, [(start[0] + end[0]) / 2 - Math.sin(a) * bend, (start[1] + end[1]) / 2 + Math.cos(a) * bend], end], false, 1.6);
}
/* 반 섬: 우리 섬과 같은 지형·길을 줄여서 그린다 */
function buildIslands() {
  const k = K();
  EreverseModels.dispose(islands); islands.clear(); hits = hits.filter(h => h.userData.place);
  classesShown.forEach(cls => {
    const g = new THREE.Group(), p = center(cls); g.position.set(p[0], 0, p[1]); g.rotation.y = rot(cls); g.scale.setScalar(S); g.userData.cls = cls; islands.add(g); hits.push(g);
    const v = k.villageBase(g, cls, false), H = v.land.height;
    v.layout.lots.forEach(l => { const o = (lotsData[cls] || {})[l.n]; if (!o) return; const y = H(l.x, l.z);
      if (o.mine) k.mesh(g, k.cyl(3, 3, 0.2, 9), k.mat(0xffdc6b), l.x, y + 0.1, l.z);
      if (o.wall) { const w = EreverseHouse.model(o.wall); w.scale.setScalar(3.4); w.position.set(l.x, y + 0.15, l.z); g.add(w); } else k.mesh(g, new THREE.ConeGeometry(1.4, 2, 5), k.mat(0xf28a5c), l.x, y + 1.1, l.z, l.n);
    });
    k.bake(g);
    const sp = label("🏝 " + cls + "반", 0, 10); sp.position.set(p[0], 7, p[1]); islands.add(sp);
    const line = bridge(cls), n = line.length - 1, deck = (x, z) => { let b = 0, bd = 1e9; line.forEach((q, i) => { const d = (q[0] - x) ** 2 + (q[1] - z) ** 2; if (d < bd) { bd = d; b = i; } }); return 0.3 + Math.sin(b / n * Math.PI) * 1.7; };
    k.ribbon(islands, line, 2.3, deck, 0xc39460, 0.05);
    line.forEach((q, i) => { if (i % 3 !== 1) return; const o = line[Math.min(n, i + 1)], a = Math.atan2(o[1] - q[1], o[0] - q[0]), y = deck(q[0], q[1]); [-1.2, 1.2].forEach(s => { const x = q[0] - Math.sin(a) * s, z = q[1] + Math.cos(a) * s; k.mesh(islands, k.box(0.22, y + 2, 0.22), k.mat(0x7a5230), x, (y - 2) / 2 + 0.4, z); k.mesh(islands, k.box(0.3, 0.14, 0.3), k.mat(0xe3c995), x, y + 0.72, z); }); });
  });
}
/* d: { classes:[1,..], lots:{cls:{n:{wall,mine}}}, tower:1~4, marks:{건물:개수} } */
function setData(d) {
  if (!built) return;
  const s = JSON.stringify(d); if (s === sig) return; sig = s;
  classesShown = d.classes.filter(c => c >= 1 && c <= 6); lotsData = d.lots; buildIslands();
  const lv = d.levels || {};
  if (townKey !== JSON.stringify(lv)) {
    townKey = JSON.stringify(lv); EreverseModels.dispose(townG); townG.clear(); townSpin = [];
    Object.keys(SPOT).filter(id => id !== "command").forEach(id => { const n = lv[id] || 1, p = bPos(id), g = evolved(id, n); g.position.set(p[0], main.land.height(p[0], p[1]), p[1]); g.rotation.y = -p[0] * 0.014; g.scale.setScalar(1.25); g.userData.place = id; g.add(label(PLACES[id].i + " " + PLACES[id].n + " Lv." + n, 9.8, 11)); townSpin.push(...g.userData.anim); townG.add(g); });
  }
  hits = hits.filter(h => !h.userData.place); townG.children.forEach(g => hits.push(g));
  const tl = lv.command || 1;
  if (towerKey !== d.tower + "-" + tl) { towerKey = d.tower + "-" + tl; if (towerG) scene.remove(towerG); towerG = commandTower(d.tower, tl); towerG.position.set(SPOT.command[0], main.land.height(SPOT.command[0], SPOT.command[1]), SPOT.command[1]); towerG.userData.place = "command"; towerG.add(label("🗼 사령탑 Lv." + tl, 20, 12)); scene.add(towerG); spin = towerG.userData.anim; }
  hits.push(towerG);
  EreverseModels.dispose(marks); marks.clear();
  Object.keys(d.marks || {}).forEach(id => { if (!PLACES[id]) return; const p = bPos(id), sp = label("❗ 새 활동 " + d.marks[id], id === "command" ? 22.5 : 13, 7); sp.position.x = p[0]; sp.position.z = p[1]; sp.position.y += main.land.height(p[0], p[1]) + 2; marks.add(sp); });
}
/* ---------- 우주선 이동 ---------- */
function route(cls, lot, place) {
  let pts = [];
  const ring = main.ring, n = ring.length, along = (i, j) => { const out = [], step = (j - i + n) % n <= n / 2 ? 1 : -1; for (let k = i; k !== j; k = (k + step + n) % n) out.push(ring[k]); out.push(ring[j]); return out; };
  const home = cls && classesShown.includes(cls), spoke = main.spokes[home ? (cls - 1) % 6 : 0];
  if (home) pts = L().routeToGate(cls, lot).map(p => toWorld(cls, p)).concat(bridge(cls), spoke.pts.slice().reverse());
  if (place === "command") pts = pts.concat([ring[spoke.at], [SPOT.command[0], SPOT.command[1] + 7]]);
  else { const way = main.paths[place]; pts = pts.concat(along(spoke.at, way.at), way.pts); }
  return pts;
}
/* 지금 위치의 땅(또는 다리) 높이 */
function ground(x, z) {
  if (Math.hypot(x, z) < MR * 1.1) return Math.max(0.3, main.land.height(x, z));
  for (const c of classesShown) { const o = center(c); if (Math.hypot(x - o[0], z - o[1]) < 36 * S) return 1.4; }
  return 2;
}
function travel(cls, lot, place, seconds, done) {
  if (!built || reduce) return done();
  if (trip) return;
  const pts = route(cls, lot, place), len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const keep = [cx, cz, zoom]; ship.visible = true; ship.userData.y = 0;
  const finish = () => { if (!trip) return; trip = null; ship.visible = false; cx = keep[0]; cz = keep[1]; zoom = keep[2]; place_(); done(); };
  trip = { t0: performance.now(), dur: seconds * 1000, pts: pts, len: len, finish: finish };
}
function moveTrip(now, t) {
  const u = (now - trip.t0) / trip.dur, board = 0.16, v = Math.max(0, Math.min(1, (u - board) / (0.96 - board))), e = v * v * (3 - 2 * v), L = trip.len[trip.len.length - 1], d = e * L;
  let i = 1; while (i < trip.len.length - 1 && trip.len[i] < d) i++;
  const a = trip.pts[i - 1], b = trip.pts[i], f = (d - trip.len[i - 1]) / ((trip.len[i] - trip.len[i - 1]) || 1), x = a[0] + (b[0] - a[0]) * f, z = a[1] + (b[1] - a[1]) * f;
  const rise = Math.min(1, u / board);                       // 타는 동안 떠오른다
  const gy = ground(x, z); ship.userData.y = (ship.userData.y || gy) * 0.8 + gy * 0.2; ship.position.set(x, ship.userData.y + 0.6 + rise * 1.6 + Math.sin(t * 8) * 0.12, z); ship.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]);
  rider.position.set((1 - rise) * 1.4, (1 - rise) * -0.4, 0);   // 집에서 나와 올라탄다
  cx += (x - cx) * 0.18; cz += (z - cz) * 0.18; zoom += (4.4 - zoom) * 0.08; place_();
  if (u >= 1) trip.finish();
}
function place_() {
  const w = host.clientWidth || 1, h = host.clientHeight || 1, view = Math.max(140, 215 / (w / h)) / zoom, vw = view * (w / h);
  Object.assign(camera, { left: -vw / 2, right: vw / 2, top: view / 2, bottom: -view / 2 }); camera.updateProjectionMatrix();
  camera.position.set(cx + 190, 180, cz + 190); camera.lookAt(cx, 0, cz);
}
function resize() { if (!built) return; const w = host.clientWidth, h = host.clientHeight; if (w && h) { renderer.setSize(w, h, false); place_(); } }
function frame(now) {
  if (!running) return; raf = requestAnimationFrame(frame);
  const t = reduce ? 0 : now / 1000; movers.forEach(f => f(t)); spin.forEach(f => f(t)); townSpin.forEach(f => f(t)); marks.position.y = Math.sin(t * 3) * 0.3; if (trip) moveTrip(now, t); renderer.render(scene, camera);
}
function wire() {
  const el = renderer.domElement, pts = new Map(); let moved = 0, pinch = 0;
  const setZoom = z => { zoom = Math.max(0.8, Math.min(7, z)); place_(); };
  el.addEventListener("pointerdown", e => { pts.set(e.pointerId, [e.clientX, e.clientY]); el.setPointerCapture(e.pointerId); if (pts.size === 1) moved = 0; pinch = 0; });
  el.addEventListener("pointermove", e => {
    const p = pts.get(e.pointerId); if (!p || trip) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    if (pts.size === 1) { const k = (camera.right - camera.left) / host.clientWidth; cx -= (dx * 0.707 + dy * 1.32) * k; cz -= (-dx * 0.707 + dy * 1.32) * k; cx = Math.max(-90, Math.min(90, cx)); cz = Math.max(-90, Math.min(90, cz)); place_(); }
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
  _screen(id) { const p = bPos(id), v = new THREE.Vector3(p[0], main.land.height(p[0], p[1]) + (id === "command" ? 5 : 2), p[1]).project(camera), r = renderer.domElement.getBoundingClientRect(); return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height }; }
};
})();
