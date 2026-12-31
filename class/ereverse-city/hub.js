/* 본도와 반 섬 지도: 가운데 본도(사령탑과 활동 건물), 둘레에 반 섬, 다리로 연결. 활동에 입장할 때 우주선이 길을 따라 간다.
   three.js, models.js, house.js, avatar.js, land.js, civic.js, civic2.js, village.js 가 먼저 로드되어 있어야 한다. */
var EreverseHub = (function () {
"use strict";
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches, coarse = matchMedia("(pointer: coarse)").matches;
const PLACES = {
  command: { n: "사령탑", i: "🗼" }, school: { n: "Voca School", i: "🏫" }, library: { n: "도서관", i: "📚" },
  plaza: { n: "광장", i: "⛲" }, gym: { n: "체육관", i: "🎯" }, post: { n: "우체국", i: "📮" }
};
const TOWERS = ["우주 관제탑", "등대 사령탑", "시계탑 성", "유리 마천루"];
const L = () => EreverseLand, K = () => Object.assign({}, EreverseLand, EreverseVillage.kit);
const ISL = 76, MR = 36, S = 0.52;                      // 섬까지 거리, 본도 반지름, 반 섬 축척
const ang = i => -Math.PI / 2 + i * Math.PI / 3 + [0.05, -0.1, 0.08, -0.04, 0.1, -0.07][((i % 6) + 6) % 6];
const polar = (r, a) => [Math.cos(a) * r, Math.sin(a) * r];
/* 본도 건물 자리: 반듯하지 않게 */
/* 활동 건물은 반 섬으로 가는 길 사이사이에 사령탑에서 같은 거리로 둔다 */
const SPOT = { command: [0, -1], school: [10.5, -19.8], library: [10.6, 18.3], plaza: [-11.6, 18], gym: [-22, -0.8], post: [-11.2, -19.2] };
const POND = [20.5, -27.5], FARM = [24.5, -2.5], WELL = [-24, 19], GATE = 5.3;
/* 건물에서 사령탑 쪽으로 d 만큼 떨어진 곳 */
const toward = (id, d) => { const p = SPOT[id], c = SPOT.command, l = Math.hypot(c[0] - p[0], c[1] - p[1]); return [p[0] + (c[0] - p[0]) / l * d, p[1] + (c[1] - p[1]) / l * d]; };
const bPos = id => SPOT[id];
let clear = () => true;
let main = null;                                          // 본도 지형과 길

let host, renderer, scene, camera, built = false, running = false, raf = 0, islands, marks, towerG, ship, rider, hits = [], movers = [], spin = [], townSpin = [], cityMove = [], era = 0, look = null, opts = {}, sig = "";
let townG, mainG, zoom = 1, cx = 0, cz = 0, trip = null, towerKey = "", islandKey = "", townKey = "", classesShown = [], lotsData = {}, spanList = [], W = null;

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
/* 1단계는 만화풍 마을 건물(금빛 단, 첨탑, 가로등). 2~7단계는 civic.js·civic2.js 에서 건축 양식이 통째로 바뀐다 */
function evolved(id, lv) {
  if (lv > 1) return EreverseCivic.building(id, L().style(lv));
  const k = K(), g = new THREE.Group(), m = (geo, c, x, y, z, o) => k.mesh(g, geo, k.mat(c, o), x, y, z), gold = { emissive: 0x8a6500 }, anim = [];
  const base = building(id); g.add(base); g.userData.anim = anim;
  base.position.y = 0.5; base.scale.setScalar(1.12);
  m(cyl(5, 5.4, 0.5, 40), 0xf2c94c, 0, 0.25, 0, gold);
  for (let i = 0; i < 8; i++) { const p = polar(4.8, i * 0.785 + 0.39); m(cyl(0.08, 0.1, 1.8, 8), 0x39465e, p[0], 1.4, p[1]); m(new THREE.SphereGeometry(0.24, 10, 8), 0xfff2b0, p[0], 2.4, p[1], { emissive: 0xffc83d }); }
  [-3.6, 3.6].forEach(x => { m(cyl(0.45, 0.6, 5, 12), 0xf6f2e6, x, 3, -1.6); m(new THREE.ConeGeometry(0.75, 1.6, 12), 0xf2c94c, x, 6.3, -1.6, gold); m(k.box(0.07, 1.2, 0.07), 0x444444, x, 7.6, -1.6); m(k.box(0.9, 0.5, 0.05), 0x5ff0d8, x + 0.45, 7.9, -1.6, { emissive: 0x2fc0a8 }); });
  return g;
}
/* 사령탑: 1단계는 고른 디자인 그대로, 2~7단계는 같은 머리 모양에 몸통과 재료가 시대에 맞게 바뀐다 */
function commandTower(no, lv) {
  if (lv > 1) return EreverseCivic.tower(no, L().style(lv));
  const k = K(), g = new THREE.Group(), t = tower(no), anim = t.userData.anim.slice(); g.add(t); g.userData.anim = anim;
  const halo = new THREE.Group(); halo.position.y = 1.4; g.add(halo);
  for (let i = 0; i < 10; i++) { const p = polar(6.4, i * 0.628); k.mesh(halo, new THREE.OctahedronGeometry(0.45), k.mat(0xf6c945, { emissive: 0xb98a00 }), p[0], 0, p[1]); }
  anim.push(s => halo.rotation.y = s * 0.4);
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
  add(new THREE.SphereGeometry(0.58, 28, 14, 0, 6.283, 0, Math.PI / 2), std(0xcdeeff, { transparent: true, opacity: 0.25, depthWrite: false }), 0, 0.05, 0);
  g.scale.setScalar(2.2); g.visible = false; return g;
}

/* 타는 사람: 내 아바타 (자리가 좁으니 손에 든 것과 반려동물은 두고 탄다) */
/* 바다 위를 떠다니는 이레. 섬을 가리지 않게 화면 크기에 맞춰 빈 바다 자리를 고른다 */
let ire, title;
const IRE_S = 15;
function makeIreShip() {
  const g = new THREE.Group(), saucer = makeShip(), who = EreverseIre.make(), arm = who.armR;
  who.fig.traverse(o => { if (o.material) o.material.emissive.copy(o.material.color).multiplyScalar(0.28); });   // 해를 등져도 얼굴이 어둡지 않게
  who.fig.remove(arm); L().bake(who.fig); who.fig.add(arm);          // 흔드는 팔만 따로 움직인다
  saucer.traverse(o => { if (o.material && !o.material.transparent) { o.material.metalness = 0; o.material.roughness = 0.6; } });
  who.fig.scale.setScalar(0.85); who.fig.position.y = -0.12; saucer.visible = true; saucer.scale.setScalar(1); g.add(saucer, who.fig);
  g.scale.setScalar(IRE_S); g.traverse(o => { o.castShadow = false; }); g.userData.arm = arm; g.userData.ire = true; return g;
}
/* 화면의 가로·세로 자리(지도를 옮기지 않았을 때 기준)를 바다 위 좌표로 바꾼다 */
function moveIre(t) {
  const w = host.clientWidth || 1, h = host.clientHeight || 1, view = Math.max(140, 215 / (w / h)), hw = view * (w / h) / 2, hh = view / 2, y = 5 + Math.sin(t * 1.1) * 1.2;
  let sx, sy;
  if (hw > 135) { const a = Math.sin(t * 0.11 + 0.9); sx = Math.min(hw - 13, 126 + (1 - a * a) * 6); sy = a * (hh - 20); }   // 넓은 화면: 오른쪽 바다를 오르내린다
  else if (hh > 100) { sx = Math.sin(t * 0.13 + 0.6) * (hw - 22); sy = 72 + (hh - 100) * 0.35; }                              // 세로 화면: 위쪽 바다를 오간다
  else { sx = hw - 14 + Math.sin(t * 0.2) * 3; sy = -hh + 16; }                                                              // 그 사이: 오른쪽 아래 구석
  const d = (y * 0.831 - sy) / 0.556;
  ire.position.set((sx + d) * 0.7071, y, (d - sx) * 0.7071);
  ire.rotation.set(0, Math.PI / 4 + Math.sin(t * 0.5) * 0.25, Math.sin(t * 0.8) * 0.06);
  ire.userData.arm.rotation.z = 2.5 + Math.sin(t * 5) * 0.3;
}
let riderKey = "";
function dress(look) { const key = JSON.stringify(look || ""); if (key === riderKey) return; riderKey = key; EreverseModels.dispose(rider); rider.clear(); const a = EreverseAvatar.model(Object.assign({}, look, { held: 0, pet: 0 }), 0.6); a.scale.setScalar(0.45); a.position.y = -0.13; L().bake(a); rider.add(a); }
function disc(parent, r, h, y, c) { K().mesh(parent, cyl(r, r, h, 48), K().mat(c), 0, y - h / 2, 0); }

function build() {
  const k = K();
  scene = new THREE.Scene();
  camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 900);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x66805a, 0.6); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffeccb, 0.68); sun.position.set(-60, 110, 36); sun.castShadow = !coarse; sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -115, right: 115, top: 115, bottom: -115, far: 340 }); sun.shadow.bias = -0.0006; scene.add(sun);
  const sea = k.mesh(scene, new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), k.mat(0x2f9fd0, { transparent: true, opacity: 0.86 }), 0, k.SEA, 0); sea.castShadow = false; look = { scene: scene, sea: sea, hemi: hemi, sun: sun };
  townG = new THREE.Group(); scene.add(townG);
  islands = new THREE.Group(); scene.add(islands); marks = new THREE.Group(); scene.add(marks); ship = makeShip(); scene.add(ship);
  ire = makeIreShip(); scene.add(ire); movers.push(moveIre);
  [0, 1].forEach(i => { const b = k.boat(); scene.add(b); movers.push(t => { const a = t * 0.04 + i * 3.1; b.position.set(Math.cos(a) * 112, -0.5, Math.sin(a) * 112); b.rotation.y = -a - Math.PI / 2; }); });
  const pl = k.plane(); scene.add(pl); movers.push(t => { const p = ((t * 7) % 220) - 110; pl.position.set(p, 30, -p * 0.3 - 20); pl.rotation.y = 0.29; });
  for (let i = 0; i < 5; i++) { const c = k.cloud(); scene.add(c); movers.push(t => c.position.set(((t * (0.8 + i * 0.15) + i * 47) % 230) - 115, 34, -80 + i * 37)); }
}
const center = cls => polar(ISL + [0, 5, -2, 4, -1, 3][(cls - 1) % 6], ang(cls - 1));
const rot = cls => { const a = ang(cls - 1); return Math.atan2(-Math.cos(a), -Math.sin(a)); };   // 섬의 부두가 본도를 보게
const toWorld = (cls, p) => { const c = center(cls), t = rot(cls), x = p[0] * S, z = p[1] * S; return [c[0] + x * Math.cos(t) + z * Math.sin(t), c[1] - x * Math.sin(t) + z * Math.cos(t)]; };
/* ---------- 본도: 언덕, 돌바닥 광장, 구불구불한 흙길, 연못·밭·우물 ---------- */
function buildCity(lv) {
  era = lv; L().sky(look, era); cityMove = [];
  if (mainG) { scene.remove(mainG); EreverseModels.dispose(mainG); }
  buildMain();
  const k = K(), ring = main.ring, n = ring.length;
  [0xf2c230, 0xe25c4f, 0x4f8fe0, 0x58b98a, 0xb07be8].slice(0, [0, 2, 3, 4, 5, 3, 3, 5][era]).forEach((c, i, all) => { const m = k.car(c, era); m.scale.setScalar(1.3); mainG.add(m); cityMove.push(t => { const u = (t * 1.6 + i * n / all.length) % n, a = ring[Math.floor(u)], b = ring[(Math.floor(u) + 1) % n], f = u % 1, x = a[0] + (b[0] - a[0]) * f, z = a[1] + (b[1] - a[1]) * f; m.position.set(x, main.land.height(x, z) + 0.2, z); m.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]); }); });
  if (era === 4) for (let i = 0; i < 6; i++) { const m = k.car([0xff8a7a, 0x8ff4ff, 0xc79bff][i % 3], 4), R = 26 + (i % 3) * 5, dir = i % 2 ? 1 : -1; m.scale.setScalar(1.7); mainG.add(m); cityMove.push(t => { const a = dir * t * 0.16 + i * 1.05; m.position.set(Math.cos(a) * R, 12 + (i % 3) * 2.5, Math.sin(a) * R * 0.9); m.rotation.y = -a - dir * Math.PI / 2; }); }
  if (era === 3) for (let i = 0; i < 4; i++) { const m = EreverseCivic.drone(mainG, 0x46b07c); m.scale.setScalar(1.6); cityMove.push(t => { const a = t * 0.2 + i * 1.57; m.position.set(Math.cos(a) * 24, 13 + Math.sin(t + i), Math.sin(a) * 22); }); }
}
function buildMain() {
  const k = K(), r = k.rng(4242), pond = POND, farm = FARM, well = WELL, others = Object.keys(SPOT).filter(id => id !== "command");
  const land = k.island({ seed: 17, R: MR, hill: 7, level: 0.6,   /* 사령탑·건물 입구·길의 높이를 모두 같게 */ pads: [{ x: 0, z: -1, r: 11 }, { x: pond[0], z: pond[1], r: 4 }, { x: farm[0], z: farm[1], r: 4.5 }].concat(others.map(id => ({ x: SPOT[id][0], z: SPOT[id][1], r: 7.5 }))) });
  const H = land.height;
  mainG = new THREE.Group(); scene.add(mainG);
  /* 광장 둘레를 도는 일그러진 길 */
  const ringPts = []; for (let i = 0; i < 12; i++) ringPts.push(polar(11.5 + [0.5, -1, 1.2, 0, -0.8, 1.5, -0.5, 0.8, -1.2, 1, 0, -0.6][i], i / 12 * 6.283));
  const ring = k.curve(ringPts, true);
  const nearRing = p => ring.reduce((b, q, i) => Math.hypot(q[0] - p[0], q[1] - p[1]) < Math.hypot(ring[b][0] - p[0], ring[b][1] - p[1]) ? i : b, 0);
  const paths = {}, spokes = {};
  others.forEach(id => {
    const p = SPOT[id], door = toward(id, GATE + 0.5), at = nearRing(door), from = ring[at];
    paths[id] = { at: at, pts: k.curve([from, [(from[0] + door[0]) / 2 + (r() - 0.5) * 0.8, (from[1] + door[1]) / 2 + (r() - 0.5) * 0.8], door], false) };
  });
  for (let i = 0; i < 6; i++) { const a = ang(i), at = nearRing(polar(11.5, a)); spokes[i] = { at: at, pts: k.curve([ring[at], polar(19, a + (r() - 0.5) * 0.3), polar(land.radius(a) * 0.9, a)], false) }; }
  land.level([ring.concat([ring[0]])].concat(Object.values(paths).map(p => p.pts), Object.values(spokes).map(p => p.pts)));   // 길을 다진 다음에 땅과 길을 만든다
  mainG.add(k.terrain(land, coarse ? 110 : 150, era)); k.road(mainG, ring.concat([ring[0]]), 2.4, H, era);
  Object.values(paths).forEach(p => k.road(mainG, p.pts, 1.8, H, era)); Object.values(spokes).forEach(p => k.road(mainG, p.pts, 2, H, era));
  /* 시작 자리·건물 입구·섬으로 가는 갈림길은 나무가 가리지 않게 비워 둔다 */
  const open = [[0, 9.8, 6.5]].concat(others.map(id => toward(id, GATE + 2).concat(4.5)), ...Object.values(spokes).map(s => [0.05, 0.16, 0.35, 0.55].map(u => s.pts[Math.round((s.pts.length - 1) * u)].concat(3.6))));
  clear = (x, z) => !open.some(p => Math.hypot(p[0] - x, p[1] - z) < p[2]);
  if (era === 1) {
    /* 광장: 돌바닥과 깃발, 가로등 */
    const stones = [0xd9d2c3, 0xcfc6b6, 0xe6e0d3, 0xc9a99a];
    for (let n0 = 0; n0 < 8; n0++) { const rad = 2 + n0 * 0.95, n = Math.round(rad * 5.2); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + n0 * 0.3, q = polar(rad, a); k.mesh(mainG, k.box(0.95, 0.1, 0.82), k.mat(stones[n0 === 7 ? 3 : (i * 7 + n0) % 3]), q[0], H(q[0], q[1] - 1) + 0.12, q[1] - 1, -a + Math.PI / 2).castShadow = false; } }
    const posts = [0.5, 1.75, 3.4, 4.7].map(a => { const q = polar(8.6, a), y = H(q[0], q[1] - 1); k.lamp(mainG, q[0], y, q[1] - 1); return [q[0], y + 2.2, q[1] - 1]; });
    posts.forEach((p, i) => k.bunting(mainG, p, posts[(i + 1) % 4]));
  } else cityScape(k, H, pond, farm, well, ring, Object.values(paths).concat(Object.values(spokes)));
  if (era === 1) {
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
  }
  /* 나무, 풀꽃 */
  const trees = [], roadPts = ring.concat(...Object.values(paths).map(p => p.pts), ...Object.values(spokes).map(p => p.pts));
  const free = (x, z) => clear(x, z) && Math.hypot(x, z + 1) > 10.5 && !Object.keys(SPOT).some(id => Math.hypot(SPOT[id][0] - x, SPOT[id][1] - z) < 9) && Math.hypot(x - pond[0], z - pond[1]) > 5 && Math.hypot(x - farm[0], z - farm[1]) > 6 && Math.hypot(x - well[0], z - well[1]) > 2.5 && !roadPts.some(p => Math.hypot(p[0] - x, p[1] - z) < 2.1);
  for (let i = 0, made = 0; i < 2500 && made < [0, 150, 110, 90, 90, 120, 100, 95][era]; i++) { const x = (r() - 0.5) * MR * 2.2, z = (r() - 0.5) * MR * 2.2, y = H(x, z); if (y < 0.3 || !free(x, z)) continue; made++; trees.push([x, z]); const s = 1.1 + r() * 0.8; k.tree(mainG, x, y - 0.1, z, s, k.treeKind(era, r(), r())); }
  k.scatter(mainG, land, coarse ? 700 : 1400, 8, free, era);
  const floats = mainG.userData.floats || []; floats.forEach(f => mainG.remove(f)); k.bake(mainG);      // 떠 있는 것은 따로 합쳐 움직인다
  floats.forEach(f => { f.traverse(o => o.userData.keep = false); const y = f.position.clone(), r = f.rotation.clone(); f.position.set(0, 0, 0); f.rotation.set(0, 0, 0); k.bake(f); f.position.copy(y); f.rotation.copy(r); mainG.add(f); });
  main = { land: land, ring: ring, paths: paths, spokes: spokes, trees: trees };
}
/* 마을 다음 시대부터 본도의 광장 바닥·가로등·물가·농장·시설. 모양 자체가 시대에 맞게 바뀐다 */
function cityScape(k, H, pond, farm, well, ring, ways) {
  const c = EreverseCivic, m = (geo, col, x, y, z, o) => k.mesh(mainG, geo, k.mat(col, o), x, y, z), CY = c.CY, y0 = H(0, -1), gold = c.gl(0xffa800);
  const flat = (r, col, y, o, n) => { m(k.cyl(r, r, 0.06, n || 56), col, 0, y0 + y, -1, o).castShadow = false; }, line = (r, col, y, o, w) => { m(c.torus(r, w || 0.07), col, 0, y0 + y, -1, o).castShadow = false; };
  const more = c.MORE[era];
  if (more) more.floor(k, m, y0, flat, line, mainG);
  else if (era === 2) {                                    // 화강암 판석과 방사형 줄무늬
    flat(9.8, 0xcfd4da, 0.14); flat(8.6, 0xe9ecef, 0.18); flat(7.2, 0xb9c0c9, 0.22); flat(6.9, 0xe0e4e8, 0.25);
    for (let i = 0; i < 24; i++) { const a = i * 0.2618, p = polar(7.9, a); m(k.box(3.6, 0.05, 0.16), 0x8e98a5, p[0], y0 + 0.27, p[1] - 1).rotation.y = -a; }
    for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.39, p = polar(8.7, a); m(k.box(1.9, 0.45, 0.7), i % 2 ? 0x4f9440 : 0xb98a5a, p[0], y0 + 0.45, p[1] - 1).rotation.y = -a + Math.PI / 2; }
  } else if (era === 3) {                             // 하얀 바닥, 물길, 잔디 띠
    flat(9.8, 0xffffff, 0.14); flat(9, 0x7fdcf5, 0.18, c.gl(0x1c87a8)); flat(8.4, 0xffffff, 0.22); flat(7.6, 0x7fd08a, 0.25); flat(6.7, 0xf1f5f9, 0.28); line(9.8, 0x6ff2ff, 0.16, CY);
    for (let i = 0; i < 6; i++) { const a = i * 1.047, p = polar(8.4, a); m(k.box(3, 0.08, 1.3), 0xffffff, p[0], y0 + 0.31, p[1] - 1).rotation.y = -a; }
  } else {                                            // 짙은 바닥 위 빛의 회로
    flat(9.8, 0xe8edff, 0.14, undefined, 12); flat(9.4, 0x25336e, 0.2, undefined, 12); [6.3, 7.4, 9.1].forEach((r, i) => line(r, i % 2 ? 0xd9a8ff : 0x6ff2ff, 0.24, i % 2 ? c.gl(0xa24bff, 0.9) : CY, 0.08));
    for (let i = 0; i < 18; i++) { const a = i * 0.349, r0 = i % 3 ? 7.4 : 6.3, p = polar((r0 + 9.1) / 2, a); m(k.box(9.1 - r0, 0.06, 0.1), 0x6ff2ff, p[0], y0 + 0.26, p[1] - 1, CY).rotation.y = -a; if (i % 3 === 0) { const q = polar(7.4, a); m(new THREE.SphereGeometry(0.22, 10, 8), 0xffffff, q[0], y0 + 0.4, q[1] - 1, CY); } }
  }
  /* 길가 가로등과 가로수: 길을 따라 고르게 */
  const near = (x, z) => Object.keys(SPOT).some(id => id !== "command" && Math.hypot(SPOT[id][0] - x, SPOT[id][1] - z) < 8), all = ways.map(w => w.pts);
  const line2 = (pts, step, off, fn) => { for (let i = 2; i < pts.length - 1; i += step) { const a = pts[i], b = pts[i - 1], l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; [1, -1].forEach(s => { const x = a[0] - (a[1] - b[1]) / l * off * s, z = a[1] + (a[0] - b[0]) / l * off * s, y = H(x, z); if (y > 0.3 && !near(x, z) && Math.hypot(x, z + 1) > 10 && !all.concat([ring]).some(q => q.some(e => Math.hypot(e[0] - x, e[1] - z) < 1.5))) fn(x, y, z, (i + (s > 0 ? 1 : 0)) % 2); }); } };
  all.concat([ring]).forEach(p => line2(p, 3, 2, (x, y, z, odd) => odd ? k.lamp(mainG, x, y, z, era) : clear(x, z) && k.tree(mainG, x, y, z, 0.95, k.treeKind(era, 0, 0.5))));
  const py = H(pond[0], pond[1]), fy = H(farm[0], farm[1]), wy = H(well[0], well[1]);
  if (more) { mainG.userData.floats = []; more.park(k, m, { g: mainG, pond: pond, farm: farm, well: well, py: py, fy: fy, wy: wy, move: cityMove, floats: mainG.userData.floats }); }
  else if (era === 2) {
    /* 직사각 수변 공원과 분수, 유리 온실, 버스 정류장 */
    m(k.box(8, 0.4, 5.6), 0xd5d9de, pond[0], py + 0.1, pond[1]); m(k.box(7, 0.1, 4.6), 0x4fb4e0, pond[0], py + 0.31, pond[1], c.gl(0x175a80)); [-2, 0, 2].forEach(x => m(new THREE.ConeGeometry(0.25, 1.6, 8), 0xe2f7ff, pond[0] + x, py + 1, pond[1], { transparent: true, opacity: 0.75, emissive: 0x2a6a88 }));
    [-2.5, 0, 2.5].forEach(z => { m(k.box(7, 1.1, 2), 0xbfe8f5, farm[0], fy + 0.7, farm[1] + z, { emissive: 0x2a6070, transparent: true, opacity: 0.72 }); m(k.gable(7, 2.1, 0.8), 0xd6f2fa, farm[0], fy + 1.25, farm[1] + z, { emissive: 0x2a6070, transparent: true, opacity: 0.72 }); m(k.box(6.6, 0.5, 1.2), 0x5cab4c, farm[0], fy + 0.4, farm[1] + z); for (let i = 0; i <= 5; i++) m(k.box(0.08, 1.2, 2.06), 0xffffff, farm[0] - 3.5 + i * 1.4, fy + 0.7, farm[1] + z); });
    m(k.box(3.4, 0.14, 1.5), 0x3f7fd0, well[0], wy + 2.2, well[1]); [-1.5, 1.5].forEach(x => m(k.box(0.12, 2.1, 0.12), 0x59636f, well[0] + x, wy + 1.1, well[1] - 0.5)); m(k.box(3, 1.3, 0.06), 0x9fdcf5, well[0], wy + 1.3, well[1] - 0.55, { transparent: true, opacity: 0.6, emissive: 0x1b5a7d }); m(k.box(2.4, 0.16, 0.5), 0xb98a5a, well[0], wy + 0.6, well[1] - 0.2);
  } else if (era === 3) {
    /* 원형 호수와 흰 다리, 층층 수직 농장과 태양광, 풍력 발전기 */
    m(k.cyl(4.6, 4.8, 0.3, 48), 0xffffff, pond[0], py + 0.08, pond[1]); m(k.cyl(4.2, 4.2, 0.08, 48), 0x5fd6ee, pond[0], py + 0.24, pond[1], c.gl(0x1c87a8)); const arch = m(new THREE.TorusGeometry(4.2, 0.16, 8, 40, Math.PI), 0xffffff, pond[0], py - 0.6, pond[1]); arch.scale.y = 0.55; m(k.cyl(1.2, 1.3, 0.3, 24), 0x7fd08a, pond[0] + 1.6, py + 0.3, pond[1] + 1.6); k.tree(mainG, pond[0] + 1.6, py + 0.4, pond[1] + 1.6, 0.8, 5);
    m(k.cyl(0.6, 0.8, 7.4, 16), 0xffffff, farm[0], fy + 3.7, farm[1]); for (let i = 0; i < 5; i++) { const R = 2.9 - i * 0.35; m(k.cyl(R, R * 0.9, 0.22, 32), 0xffffff, farm[0], fy + 1.2 + i * 1.45, farm[1]); m(k.cyl(R - 0.15, R - 0.15, 0.3, 32), [0x5cab4c, 0x9ccf4a, 0xe89a3c, 0x46b07c, 0xd9604f][i], farm[0], fy + 1.4 + i * 1.45, farm[1]); }
    [[4.4, 2.6], [4.4, 0], [4.2, -2.6]].forEach(p => { const x = farm[0] - p[0], z = farm[1] + p[1], s = m(k.box(1.9, 0.08, 1.7), 0x2b4a86, x, H(x, z) + 1.1, z, c.gl(0x12306a)); s.rotation.x = 0.5; m(k.cyl(0.07, 0.07, 1.1, 6), 0xffffff, x, H(x, z) + 0.55, z); });
    [[well[0], well[1]], [-29, -4], [3, -27], [28, 17]].forEach((p, i) => { const y = H(p[0], p[1]); if (y < 0.2) return; m(k.cyl(0.1, 0.24, 8, 12), 0xffffff, p[0], y + 4, p[1]); const rot = new THREE.Group(); rot.position.set(p[0] + 0.25, y + 8, p[1] + 0.25); rot.rotation.y = Math.PI / 4; const spinner = new THREE.Group(); rot.add(spinner); for (let j = 0; j < 3; j++) { const b = k.mesh(spinner, k.box(0.26, 2.8, 0.07).translate(0, 1.4, 0), k.mat(0xffffff), 0, 0, 0); b.rotation.z = j * 2.094; b.userData.keep = true; } const hub = k.mesh(spinner, new THREE.SphereGeometry(0.26, 10, 8), k.mat(0x46b07c), 0, 0, 0); hub.userData.keep = true; mainG.add(rot); cityMove.push(t => spinner.rotation.z = -t * 1.4 - i); });
  } else {
    /* 빛나는 물 원반과 떠 있는 물방울, 공중 농장 돔, 홀로그램 안내대 */
    m(k.cyl(4.6, 4.2, 0.4, 6), 0xf4f7ff, pond[0], py + 0.1, pond[1]); m(k.cyl(4.1, 4.1, 0.08, 6), 0x5ff0ff, pond[0], py + 0.32, pond[1], { emissive: 0x1290c4, transparent: true, opacity: 0.85 });
    [[0, 3, 0, 1.1], [1.7, 2, 0.8, 0.5], [-1.4, 2.2, -1, 0.62], [0.4, 1.5, -1.6, 0.34]].forEach((o, i) => { const b = m(new THREE.SphereGeometry(o[3], 20, 14), 0x8fe9ff, pond[0] + o[0], 0, pond[1] + o[2], { emissive: 0x1a90d0, transparent: true, opacity: 0.6 }); b.userData.keep = true; cityMove.push(t => b.position.y = py + o[1] + Math.sin(t * 1.2 + i) * 0.35); });
    [[0, 2.6, 0, 2.3], [-3, 1.6, 2.6, 1.4], [2.6, 1.8, -2.8, 1.4]].forEach((o, i) => { const g = new THREE.Group(), add = (geo, col, y, o2) => { const q = k.mesh(g, geo, k.mat(col, o2), 0, y, 0); q.userData.keep = true; return q; }; mainG.add(g); g.position.set(farm[0] + o[0], fy + o[1], farm[1] + o[2]); const R = o[3]; add(k.cyl(R, R * 0.45, 0.6, 24), 0xf4f7ff, -0.3); add(c.torus(R, 0.08), 0x8dff9a, 0, c.gl(0x2fd84a, 0.9)); add(k.cyl(R * 0.85, R * 0.85, 0.3, 20), 0x3fae7a, 0.15); add(new THREE.SphereGeometry(R * 0.96, 24, 12, 0, 6.283, 0, 1.571), 0x9ff6ff, 0, { emissive: 0x1a7088, transparent: true, opacity: 0.35 }); cityMove.push(t => g.position.y = fy + o[1] + Math.sin(t * 0.8 + i * 2) * 0.25); });
    m(k.cyl(0.8, 1, 0.4, 6), 0xf4f7ff, well[0], wy + 0.2, well[1]); m(k.cyl(1.3, 0.3, 2.2, 20), 0x8ff4ff, well[0], wy + 1.5, well[1], { emissive: 0x22c4e4, transparent: true, opacity: 0.25 }); const globe = m(new THREE.IcosahedronGeometry(0.8, 1), 0xd9a8ff, well[0], wy + 3, well[1], { emissive: 0xa24bff, wireframe: true }); globe.userData.keep = true; cityMove.push(t => globe.rotation.y = t);
  }
}
/* 섬에서 본도까지의 다리: 살짝 휘고 가운데가 솟는다 */
function bridge(cls) {
  const a = ang(cls - 1), i = (cls - 1) % 6, start = toWorld(cls, L().layout(cls).gate), spoke = main.spokes[i].pts, end = spoke[spoke.length - 1], bend = i % 2 ? 4 : -4;
  return L().curve([start, [(start[0] + end[0]) / 2 - Math.sin(a) * bend, (start[1] + end[1]) / 2 + Math.cos(a) * bend], end], false, 1.6);
}
/* 건물 입구: 늘 사령탑 쪽(+z)을 보는 빛나는 문. 어느 시대, 어느 건물이든 여기로 들어간다 */
function gate(g, era, z, s) {
  const k = K(), c = [0, [0x8a5a32, 0xffc65a], [0xe6eaef, 0x5fc8ff], [0xffffff, 0x3fe0f0], [0x2b2464, 0xff6ad8], [0x3a4350, 0xffa53c], [0xfdfbf6, 0xffcf5a], [0x2d1f5e, 0xb98aff]][era], q = new THREE.Group(); q.position.z = z; q.scale.setScalar(s); g.add(q);
  const m = (geo, col, x, y, o) => k.mesh(q, geo, k.mat(col, o), x, y, 0);
  [-1.25, 1.25].forEach(x => { m(k.box(0.42, 3.4, 0.5), c[0], x, 1.7); m(k.box(0.1, 3, 0.54), c[1], x, 1.7, k.glow(c[1], 0.7)); }); m(k.box(3.3, 0.5, 0.6), c[0], 0, 3.6); m(k.box(2.9, 0.12, 0.64), c[1], 0, 3.6, k.glow(c[1], 0.7));
  m(k.box(2.1, 3.2, 0.06), c[1], 0, 1.75, { emissive: c[1], emissiveIntensity: 0.5, transparent: true, opacity: 0.42, depthWrite: false }).castShadow = false;
}
/* 반 섬으로 가는 길의 푯말과 떠 있는 투명 간판. 걸을 때만 보인다 */
function signs(cls, line, deck, bg) {
  const k = K(), H = main.land.height, pts = main.spokes[(cls - 1) % 6].pts, wood = era === 1 || era === 5;
  const float = (p, y, text, w) => { const sp = label(text, y, w); sp.material.opacity = 0.82; sp.position.x = p[0]; sp.position.z = p[1]; sp.userData.near = 42; sp.visible = false; islands.add(sp); };
  [0.16, 0.55, 0.92].forEach((u, j) => {
    const i = Math.max(1, Math.round((pts.length - 1) * u)), a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, x = b[0] - dz * 1.75, z = b[1] + dx * 1.75, y = H(x, z);
    k.mesh(bg, k.cyl(0.08, 0.1, 2.1, 8), k.mat(wood ? 0x6b4428 : 0xdfe6f0), x, y + 1.05, z);
    /* 섬 쪽을 가리키는 화살 모양 판 */
    const s = new THREE.Shape(); [[-0.8, -0.26], [0.55, -0.26], [0.95, 0], [0.55, 0.26], [-0.8, 0.26]].forEach((q, n) => n ? s.lineTo(q[0], q[1]) : s.moveTo(q[0], q[1]));
    k.mesh(bg, new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false }).translate(0, 0, -0.06), k.mat(wood ? 0xf0d59a : 0x7fe6f6, wood ? undefined : k.glow(0x2ab4d0, 0.5)), x, y + 1.75, z, -Math.atan2(dz, dx));
    float([x, z], y + 2.55, "🏝 " + cls + "반 마을", 2.7);
  });
  /* 바닥 화살표: 갈림길 입구부터 다리 앞까지 마을 쪽을 가리킨다. 땅 높이에 맞춰 붙인다 */
  const pos = [], tri = (a, b, dx, dz, l) => l.forEach(q => { const x = a + dx * q[0] - dz * q[1], z = b + dz * q[0] + dx * q[1]; pos.push(x, H(x, z) + 0.34, z); });
  for (let i = 1, left = 1.6; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
    for (; left <= l; left += 2.6) tri(a[0] + dx * left, a[1] + dz * left, dx, dz, [[0.75, 0], [-0.05, -0.62], [-0.05, 0.62], [-0.05, 0.24], [-0.05, -0.24], [-0.8, -0.24], [-0.05, 0.24], [-0.8, -0.24], [-0.8, 0.24]]);
    left -= l;
  }
  const ag = new THREE.BufferGeometry(); ag.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); ag.computeVertexNormals();
  const am = new THREE.Mesh(ag, new THREE.MeshBasicMaterial({ color: 0xff8a1f, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); am.name = "arrows"; islands.add(am);
  [0.75, 0.45, 0.18].forEach(u => { const p = line[Math.round((line.length - 1) * u)]; float(p, deck(p[0], p[1]) + 3.7, "🏝 " + cls + "반 마을 가는 길", 3.8); });
}
/* 반 섬: 우리 섬과 같은 지형·길을 줄여서 그린다 */
function buildIslands() {
  const k = K(), spans = []; spanList = [];
  EreverseModels.dispose(islands); islands.clear(); hits = hits.filter(h => h.userData.place);
  classesShown.forEach(cls => {
    const g = new THREE.Group(), p = center(cls); g.position.set(p[0], 0, p[1]); g.rotation.y = rot(cls); g.scale.setScalar(S); g.userData.cls = cls; islands.add(g); hits.push(g);
    const v = k.villageBase(g, cls, false, era), H = v.land.height;
    v.layout.lots.forEach(l => { const o = (lotsData[cls] || {})[l.n]; if (!o) return; const y = H(l.x, l.z);
      if (o.mine) k.mesh(g, k.cyl(3, 3, 0.2, 9), k.mat(0xffdc6b), l.x, y + 0.1, l.z);
      if (o.wall) { const w = EreverseHouse.model(o.h || o.wall, false); w.scale.setScalar(3); w.position.set(l.x, y + 0.15, l.z); g.add(w); } else k.mesh(g, new THREE.ConeGeometry(1.4, 2, 5), k.mat(0xf28a5c), l.x, y + 1.1, l.z, l.n);
    });
    k.bake(g);
    const sp = label("🏝 " + cls + "반", 0, 10); sp.position.set(p[0], 7, p[1]); islands.add(sp);
    const bg = new THREE.Group(); islands.add(bg); spans.push(bg);
    const line = bridge(cls), n = line.length - 1, deck = (x, z) => { let b = 0, bd = 1e9; line.forEach((q, i) => { if (!i) return; const a = line[i - 1], dx = q[0] - a[0], dz = q[1] - a[1], u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))), d = (a[0] + dx * u - x) ** 2 + (a[1] + dz * u - z) ** 2; if (d < bd) { bd = d; b = i - 1 + u; } }); return Math.max(0.3 + Math.sin(b / n * Math.PI) * 1.7, main.land.height(x, z)); };
    spanList.push({ cls: cls, line: line, deck: deck });
    signs(cls, line, deck, bg);
    /* 다리: 나무다리 → 콘크리트 아치교 → 하얀 사장교 → 빛의 고리 다리 */
    const at = (i, s) => { const q = line[i], o = line[Math.min(n, i + 1)], p = line[Math.max(0, i - 1)], a = Math.atan2(o[1] - p[1], o[0] - p[0]); return [q[0] - Math.sin(a) * s, q[1] + Math.cos(a) * s, a]; }, put = (geo, c, x, y, z, o) => k.mesh(bg, geo, k.mat(c, o), x, y, z), C = EreverseCivic;
    if (era === 1) {
      k.ribbon(bg, line, 2.3, deck, 0xc39460, 0.05);
      line.forEach((q, i) => { if (i % 3 !== 1) return; const y = deck(q[0], q[1]); [-1.2, 1.2].forEach(s => { const p = at(i, s); put(k.box(0.22, y + 2, 0.22), 0x7a5230, p[0], (y - 2) / 2 + 0.4, p[1]); put(k.box(0.3, 0.14, 0.3), 0xe3c995, p[0], y + 0.72, p[1]); }); });
    } else {
      if (C.MORE[era]) { k.road(bg, line, 2, deck, era); C.MORE[era].bridge({ g: bg, line: line, n: n, at: at, put: put, deck: deck }); return; }
      k.road(bg, line, 2, deck, era); const mid = n / 2, arch = i => Math.sin(i / n * Math.PI);
      line.forEach((q, i) => {
        const y = deck(q[0], q[1]);
        if (era === 2) { if (i % 4 === 2) put(k.box(1.8, y + 2.4, 0.7), 0xc3c9d0, q[0], (y - 2.4) / 2, q[1]).rotation.y = -at(i, 0)[2]; if (i) [-1.35, 1.35].forEach(s => { const a = at(i - 1, s), b = at(i, s), ya = deck(line[i - 1][0], line[i - 1][1]) + 0.3 + arch(i - 1) * 3.4, yb = y + 0.3 + arch(i) * 3.4; C.bar(bg, [a[0], ya, a[1]], [b[0], yb, b[1]], 0.15, 0xd9503f); if (i % 2) C.bar(bg, [b[0], y + 0.1, b[1]], [b[0], yb, b[1]], 0.05, 0xf2f4f6); }); }
        if (era === 3 && i % 2 === 0) [-1.3, 1.3].forEach(s => { const a = at(i, s), t = line[Math.round(mid)], ty = deck(t[0], t[1]) + 7.4 - Math.abs(i - mid) * 0.12; if (Math.abs(i - mid) > 1) C.bar(bg, [a[0], y + 0.1, a[1]], [t[0], ty, t[1]], 0.045, 0xffffff); });
        if (era === 4 && i % 3 === 1) { const h = put(new THREE.TorusGeometry(1.95, 0.1, 6, 32).rotateY(Math.PI / 2), i % 2 ? 0x6ff2ff : 0xd9a8ff, q[0], y + 0.7, q[1], i % 2 ? C.CY : C.gl(0xa24bff, 0.9)); h.rotation.y = -at(i, 0)[2]; h.castShadow = false; }
      });
      if (era === 3) { const t = line[Math.round(mid)], y = deck(t[0], t[1]); [-1.7, 1.7].forEach(s => { const a = at(Math.round(mid), s); C.bar(bg, [a[0], -2, a[1]], [a[0], y, a[1]], 0.26, 0xffffff); C.bar(bg, [a[0], y, a[1]], [t[0], y + 7.8, t[1]], 0.2, 0xffffff); }); put(new THREE.SphereGeometry(0.34, 12, 8), 0x6ff2ff, t[0], y + 7.9, t[1], C.CY); }
    }
  });
  spans.forEach(k.bake);
}
/* d: { classes:[1,..], lots:{cls:{n:{wall,mine}}}, tower:1~4, marks:{건물:개수} } */
function setData(d) {
  if (!built) return;
  const s = JSON.stringify(d); if (s === sig) return; sig = s;
  const lv = d.levels || {}; if (era !== L().style(lv.command)) buildCity(L().style(lv.command));
  classesShown = d.classes.filter(c => c >= 1 && c <= 6); lotsData = d.lots;
  const ik = JSON.stringify([era, classesShown, lotsData]); if (ik !== islandKey) { islandKey = ik; buildIslands(); }   // 달라졌을 때만 섬을 다시 만든다
  if (townKey !== JSON.stringify(lv)) {
    townKey = JSON.stringify(lv); EreverseModels.dispose(townG); townG.clear(); townSpin = [];
    Object.keys(SPOT).filter(id => id !== "command").forEach(id => { const n = lv[id] || 1, p = bPos(id), g = evolved(id, n); g.position.set(p[0], main.land.height(p[0], p[1]), p[1]); g.scale.setScalar(1.25); g.rotation.y = Math.atan2(SPOT.command[0] - p[0], SPOT.command[1] - p[1]); gate(g, L().style(n), GATE / 1.25, 0.8); g.userData.place = id; g.add(label(PLACES[id].i + " " + PLACES[id].n + " Lv." + n, [0, 9.8, 11.6, 9.8, 11.6, 13.8, 12.4, 12.6][n], 11)); townSpin.push(...g.userData.anim); townG.add(g); });
  }
  hits = hits.filter(h => !h.userData.place); townG.children.forEach(g => hits.push(g));
  const tl = lv.command || 1;
  if (towerKey !== d.tower + "-" + tl) { towerKey = d.tower + "-" + tl; if (towerG) scene.remove(towerG); towerG = commandTower(d.tower, tl); towerG.position.set(SPOT.command[0], main.land.height(SPOT.command[0], SPOT.command[1]), SPOT.command[1]); gate(towerG, L().style(tl), 6.1, 1); towerG.userData.place = "command"; towerG.add(label("🗼 사령탑 Lv." + tl, 20, 12)); scene.add(towerG); spin = towerG.userData.anim; }
  hits.push(towerG);
  EreverseModels.dispose(marks); marks.clear();
  Object.keys(d.marks || {}).forEach(id => { if (!PLACES[id]) return; const p = bPos(id), sp = label("❗ 새 활동 " + d.marks[id], id === "command" ? 22.5 : [0, 13, 15, 13, 16, 18, 17, 17][lv[id] || 1], 7); sp.position.x = p[0]; sp.position.z = p[1]; sp.position.y += main.land.height(p[0], p[1]) + 2; marks.add(sp); });
}
/* ---------- 걸어서 구경하기 (조종은 walk.js) ---------- */
/* 건물 길의 끝이 문이다. 옆으로 지나가는 길에서 저절로 들어가지 않게 문 앞에서만 들어간다 */
const doorOf = id => id === "command" ? [0, -1, 6.9, 13] : main.paths[id].pts.slice(-1)[0].concat([1.3, 6]);
/* 건물마다 부딪히는 크기. 섬으로 가는 길이 바짝 지나가면 줄인다 */
function bulk(id) { const p = SPOT[id]; return Math.max(1.5, Math.min(3.6, Math.min(...main.ring.concat(...Object.values(main.spokes).map(s => s.pts), ...Object.keys(main.paths).filter(o => o !== id).map(o => main.paths[o].pts)).map(q => Math.hypot(q[0] - p[0], q[1] - p[1]))) - 0.4)); }
function toBridge(cls) { const s = spanList.find(b => b.cls === cls); if (s) W.put(s.line[Math.min(4, s.line.length - 2)], [0, 0]); else W.put([0, 13], SPOT.command); }
const walkSolids = () => Object.keys(SPOT).filter(id => id !== "plaza").map(id => ({ x: SPOT[id][0], z: SPOT[id][1], r: id === "command" ? 5.8 : bulk(id), h: id === "command" ? 18 : 8 })).concat([{ x: POND[0], z: POND[1], r: 3.7, h: 0.5 }, { x: WELL[0], z: WELL[1], r: 1.4, h: 3 }], main.trees.map(p => ({ x: p[0], z: p[1], r: 0.5, h: 2 })));
function walker() {
  return W || (W = EreverseWalk.create({
    host: host, scene: scene, renderer: renderer, eye: 1.9, speed: 8, see: 60, far: 150, size: 0.95,
    height(x, z) {
      const h = Math.max(0.08, main.land.height(x, z)) + 0.14;
      for (const b of spanList) if (b.line.some(q => Math.hypot(q[0] - x, q[1] - z) < 1.6)) return Math.max(h, b.deck(x, z) + 0.12);
      return h;
    },
    solids: walkSolids,
    paths: () => ({ lines: [{ pts: main.ring.concat([main.ring[0]]), w: 1.3 }].concat(Object.values(main.paths).map(p => ({ pts: p.pts, w: 1 })), Object.values(main.spokes).map(p => ({ pts: p.pts, w: 1.05 })), spanList.map(b => ({ pts: b.line, w: 1 }))), rooms: [{ x: 0, z: -1, r: 9.6 }] }),
    labels: () => { const out = []; [townG, islands, marks, towerG].forEach(g => g.traverse(o => { if (o.isSprite) out.push(o); })); return out; },
    spots: () => Object.keys(SPOT).map(id => { const d = doorOf(id); return { id: id, x: d[0], z: d[1], r: d[2], near: d[3], auto: true, label: PLACES[id].i + " " + PLACES[id].n + " 들어가기" }; })
      .concat(spanList.map(b => ({ id: "isle" + b.cls, x: b.line[0][0], z: b.line[0][1], r: 1.8, near: 7, auto: true, mouth: main.spokes[(b.cls - 1) % 6].pts[0], label: "🏝 " + b.cls + "반 마을로 가기" })))
  }));
}
/* ---------- 우주선 이동 ---------- */
function route(cls, lot, place, from) {
  let pts = [];
  const ring = main.ring, n = ring.length, along = (i, j) => { const out = [], step = (j - i + n) % n <= n / 2 ? 1 : -1; for (let k = i; k !== j; k = (k + step + n) % n) out.push(ring[k]); out.push(ring[j]); return out; };
  if (from && from !== place) {                              // 건물에서 건물로: 나온 문 앞에서 탄다
    const door = [SPOT.command[0], SPOT.command[1] + 7], at = from === "command" ? ring.reduce((b, q, i) => Math.hypot(q[0] - door[0], q[1] - door[1]) < Math.hypot(ring[b][0] - door[0], ring[b][1] - door[1]) ? i : b, 0) : main.paths[from].at;
    pts = from === "command" ? [door] : main.paths[from].pts.slice().reverse();
    if (place !== "command") return pts.concat(along(at, main.paths[place].at), main.paths[place].pts);
    return pts.concat([ring[at], door]);
  }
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
function travel(cls, lot, place, seconds, done, look, from) {
  if (!built || reduce) return done();
  if (trip) return;
  dress(look);
  const pts = route(cls, lot, place, from), len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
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
  if (title) title.classList.toggle("off", zoom > 1.25 || Math.hypot(cx, cz) > 25);   // 가까이 보거나 옮기면 제목을 숨긴다
}
function resize() { if (!built) return; const w = host.clientWidth, h = host.clientHeight; if (w && h) { if (W && W.on) return W.resize(); renderer.setSize(w, h, false); place_(); } }
function frame(now) {
  if (!running) return; raf = requestAnimationFrame(frame);
  const t = reduce ? 0 : now / 1000; movers.forEach(f => f(t)); spin.forEach(f => f(t)); townSpin.forEach(f => f(t)); cityMove.forEach(f => f(t)); marks.position.y = Math.sin(t * 3) * 0.3; if (trip) moveTrip(now, t); const w = W && W.on; if (w) W.step(now); renderer.render(scene, w ? W.camera : camera);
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
function towerPreviews(lv) {
  lv = lv || 1; if (previews && previews.lv === lv) return previews;
  const r = make({ preserveDrawingBuffer: true }); r.setSize(300, 380);
  previews = [1, 2, 3, 4].map(no => {
    const sc = new THREE.Scene(); sc.background = new THREE.Color([0, 0x8fd0ee, 0xe0a488, 0x6f92d4, 0x5a48b8, 0x8fe0ea, 0x5644ac, 0xe6b8c8][lv]); sc.add(new THREE.HemisphereLight(0xffffff, 0x8aa86a, 0.8));
    const sun = new THREE.DirectionalLight(0xfff1d6, 0.8); sun.position.set(-20, 40, 25); sc.add(sun);
    const t = commandTower(no, lv); t.userData.anim.forEach(f => f(0.6)); sc.add(t); disc(sc, 8, 0.5, 0, 0x8fce5a);
    const cam = new THREE.OrthographicCamera(-9, 9, 12.5, -10.3, 1, 200); cam.position.set(30, 24, 40); cam.lookAt(0, 8, 0); r.render(sc, cam); return r.domElement.toDataURL("image/jpeg", 0.9);
  });
  previews.lv = lv; r.dispose(); r.forceContextLoss(); return previews;
}
return {
  PLACES, TOWERS, towerPreviews, setData, travel, resize,
  /* cls: 그 반 마을에서 건너온 다리 위에서 시작. 없으면 서 있던 자리(처음이면 사령탑 앞) */
  walk(o, cls) { if (!built || !main) return; if (trip) trip.finish(); walker(); if (cls === "start") W.put([0, 9.8], SPOT.command); else if (cls) toBridge(cls); else if (!W.placed) { const p = main.spokes[((o.cls || 1) - 1) % 6].pts; W.put(p[Math.floor(p.length * 0.8)], SPOT.command); } W.refresh(); W.start(o); title.hidden = true; },
  walkOff() { if (W && W.on) { W.stop(); title.hidden = false; resize(); } },
  walker: () => W, trail: () => main.ring, _solids: () => walkSolids(), _spoke: c => main.spokes[(c - 1) % 6].pts, _bridge: c => (spanList.find(b => b.cls === c) || {}).line,
  mount(el, o) {
    if (built) return true; host = el; opts = o || {};
    try { renderer = make(); } catch (e) { return false; }
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.shadowMap.enabled = !coarse; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.setAttribute("aria-label", "본도와 반 섬 지도. 건물을 누르면 들어가요."); renderer.domElement.style.cssText = "display:block;width:100%;height:100%;touch-action:none";
    el.appendChild(renderer.domElement); title = document.createElement("div"); title.className = "htitle"; title.innerHTML = "<small>Welcome to</small><b>e</b>Reverse"; el.appendChild(title); build(); built = true; wire(); new ResizeObserver(resize).observe(el); return true;
  },
  start() { if (!built || running) return; running = true; resize(); raf = requestAnimationFrame(frame); },
  stop() { running = false; cancelAnimationFrame(raf); if (trip) trip.finish(); if (W) W.alight(); },
  busy: () => !!trip || !!(W && W.flying),
  /* 걷는 중에 건물 앞까지 날아가 들어간다 (walk.js) */
  fly: (id, sec) => !!(W && W.on && W.fly(id, sec, PLACES[id].i + " " + PLACES[id].n + "(으)로 날아가요! 화면을 누르면 바로 도착해요.")),
  _screen(id) { const p = bPos(id), v = new THREE.Vector3(p[0], main.land.height(p[0], p[1]) + (id === "command" ? 5 : 2), p[1]).project(camera), r = renderer.domElement.getBoundingClientRect(); return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height }; }
};
})();
