/* eReverse 마을: 반별 마을을 직접 걸어 다니고 내 땅에 집을 짓는 3D 화면.
   three.js r128(전역 THREE)이 먼저 로드되어 있어야 한다. 데이터는 index.html 이 setData 로 넣어 준다.
   - 땅 하나 = 8x8 칸(도시 탭의 '내 땅'과 같은 데이터)
   - 마을 단계(STAGES)는 반 전체가 지은 건물의 재료 합계로 정해진다. */
(function () {
"use strict";
const T = 2.2, PLOT = T * 8, GAP = 5, PITCH = PLOT + GAP, COLS = 6;
/* need: 시민 한 명당 평균 재료 수. 발전 속도를 바꾸려면 이 숫자를 고친다. */
const STAGES = [{ n: "들판", need: 0 }, { n: "시골 마을", need: 3 }, { n: "읍내", need: 12 }, { n: "첨단도시", need: 30 }];
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

let host, renderer, scene, camera, sun, built = false, running = false, raf = 0, last = 0;
let D = null, cb = {}, sig = "", tileSig = "", stage = 0, rows = 5, plots = [];
let town = null, homes = null, people = [], player = null, playerSig = "", movers = [], grid = null;
let build = false, yaw = 0, pitch = 0.3, dist = 11, near = null, walk = 0, placedFor = null;
const pos = { x: 0, z: 0, dir: Math.PI }, joy = { x: 0, y: 0 }, keys = {}, ui = {};

/* ---------- 도형 도우미: 여러 조각을 색 입힌 도형 하나로 합친다 ---------- */
const lambert = new Map();
function mat(o) { const k = JSON.stringify(o || {}); if (!lambert.has(k)) lambert.set(k, new THREE.MeshLambertMaterial(Object.assign({ vertexColors: true }, o))); return lambert.get(k); }
function P(geo, color, x, y, z, rx, ry, rz, s) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x || 0, y || 0, z || 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0)), s ? new THREE.Vector3(s[0], s[1], s[2]) : new THREE.Vector3(1, 1, 1));
  g.applyMatrix4(m); g.computeVertexNormals();
  return { g, c: new THREE.Color(color) };
}
function merge(parts) {
  let n = 0; parts.forEach(p => { n += p.g.attributes.position.count; });
  const a = new Float32Array(n * 3), b = new Float32Array(n * 3), c = new Float32Array(n * 3); let o = 0;
  parts.forEach(p => {
    const k = p.g.attributes.position.count;
    a.set(p.g.attributes.position.array, o * 3); b.set(p.g.attributes.normal.array, o * 3);
    for (let i = 0; i < k; i++) { c[(o + i) * 3] = p.c.r; c[(o + i) * 3 + 1] = p.c.g; c[(o + i) * 3 + 2] = p.c.b; }
    o += k; p.g.dispose();
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(a, 3)); g.setAttribute("normal", new THREE.BufferAttribute(b, 3)); g.setAttribute("color", new THREE.BufferAttribute(c, 3));
  return g;
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (a, b, h, n) => new THREE.CylinderGeometry(a, b, h, n || 8);
const cone = (r, h, n) => new THREE.ConeGeometry(r, h, n || 8);
const ball = (r, d) => new THREE.IcosahedronGeometry(r, d == null ? 1 : d);
function solid(parts, opt) { const m = new THREE.Mesh(merge(parts), mat(opt)); m.castShadow = m.receiveShadow = true; return m; }
function many(geo, list, shadow) {
  const m = new THREE.InstancedMesh(geo, mat(), Math.max(1, list.length)); m.count = list.length;
  const o = new THREE.Object3D();
  list.forEach((p, i) => { o.position.set(p[0], p[1] || 0, p[2]); o.rotation.y = p[3] || 0; o.scale.setScalar(p[4] || 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
  m.castShadow = shadow !== false; m.receiveShadow = true; m.frustumCulled = false; return m;
}
function rnd(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
/* 삼각 지붕 */
function gable(w, h, d) {
  const x = w / 2, z = d / 2, v = [-x, 0, z, x, 0, z, 0, h, z, x, 0, -z, -x, 0, -z, 0, h, -z, x, 0, z, x, 0, -z, 0, h, -z, x, 0, z, 0, h, -z, 0, h, z, -x, 0, -z, -x, 0, z, 0, h, z, -x, 0, -z, 0, h, z, 0, h, -z];
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(v), 3)); return g;
}

/* ---------- 건물 8종 (도시 탭과 같은 종류) ---------- */
let KIT = null;
function kit() {
  if (KIT) return KIT;
  const win = "#bfe6f5", K = {};
  K.road = [P(box(T, 0.06, T), "#a9a49a", 0, 0.05, 0), P(box(0.7, 0.05, 0.6), "#c2bdb2", -0.5, 0.075, 0.45), P(box(0.8, 0.05, 0.6), "#bab4a8", 0.45, 0.075, -0.4), P(box(0.6, 0.05, 0.5), "#cbc6bb", 0.55, 0.075, 0.55), P(box(0.6, 0.05, 0.6), "#b3ada1", -0.55, 0.075, -0.5)];
  K.garden = [P(cyl(0.12, 0.17, 0.9, 6), "#7a4e2b", 0, 0.45, 0), P(ball(0.72), "#3a9a55", 0, 1.35, 0), P(ball(0.48), "#55b56a", 0.42, 1.05, 0.2), P(ball(0.45), "#2f8449", -0.4, 1.1, -0.15),
    P(ball(0.11, 0), "#f28aa0", 0.6, 0.12, 0.7), P(ball(0.11, 0), "#f6c945", -0.65, 0.12, 0.6), P(ball(0.1, 0), "#fff7ea", 0.1, 0.12, 0.85)];
  K.cabin = [P(box(1.6, 1, 1.4), "#b87f45", 0, 0.5, 0), P(box(1.66, 0.08, 1.46), "#9a6533", 0, 0.35, 0), P(box(1.66, 0.08, 1.46), "#9a6533", 0, 0.7, 0), P(gable(2, 0.85, 1.75), "#7d4b2a", 0, 1, 0), P(box(0.42, 0.7, 0.06), "#4b2e1a", 0, 0.35, 0.73), P(box(0.3, 0.3, 0.06), "#ffe39a", 0.52, 0.6, 0.73), P(box(0.24, 0.7, 0.24), "#8b8078", 0.5, 1.6, -0.3)];
  K.house = [P(box(1.7, 1.25, 1.5), "#d9694f", 0, 0.62, 0), P(box(1.78, 0.12, 1.58), "#f3e6d0", 0, 0.06, 0), P(gable(2.1, 1, 1.85), "#4a5568", 0, 1.25, 0), P(box(0.44, 0.8, 0.06), "#3b2a22", 0, 0.4, 0.78), P(box(0.36, 0.38, 0.06), win, -0.56, 0.78, 0.76), P(box(0.36, 0.38, 0.06), win, 0.56, 0.78, 0.76), P(box(0.06, 0.4, 0.5), win, 0.86, 0.75, 0), P(box(0.26, 0.9, 0.26), "#a8493a", -0.55, 1.9, -0.3)];
  K.shop = [P(box(1.9, 1.5, 1.4), "#efe0bb", 0, 0.75, -0.1), P(box(2, 0.18, 1.5), "#d8c391", 0, 1.55, -0.1), P(box(0.8, 0.7, 0.06), win, -0.42, 0.6, 0.62), P(box(0.5, 0.95, 0.06), "#6b4a2c", 0.55, 0.48, 0.62), P(box(1.2, 0.3, 0.1), "#f6c945", 0, 1.8, 0.5)]
    .concat([0, 1, 2, 3, 4].map(i => P(box(0.39, 0.06, 0.62), i % 2 ? "#ffffff" : "#2f7fc1", -0.78 + i * 0.39, 1.16, 0.86, 0.4)));
  K.school = [P(box(2.05, 1.35, 1.35), "#e9cf84", 0, 0.68, -0.15), P(gable(2.2, 0.6, 1.55), "#a2452f", 0, 1.35, -0.15), P(box(0.6, 2, 0.5), "#f1dca0", 0, 1, 0.45), P(cone(0.5, 0.55, 4), "#a2452f", 0, 2.27, 0.45, 0, Math.PI / 4), P(cyl(0.17, 0.17, 0.06, 14), "#ffffff", 0, 1.6, 0.71, Math.PI / 2), P(box(0.36, 0.65, 0.05), "#5b3a20", 0, 0.33, 0.72), P(cyl(0.02, 0.02, 0.7, 4), "#555555", 0, 2.8, 0.45), P(box(0.34, 0.2, 0.02), "#e04b4b", 0.18, 3.02, 0.45)]
    .concat([-0.72, 0.72].map(x => P(box(0.4, 0.42, 0.05), win, x, 0.75, 0.54)));
  K.fountain = [P(cyl(0.95, 1, 0.3, 14), "#aab3bb", 0, 0.15, 0), P(cyl(0.8, 0.8, 0.04, 14), "#6fc3e8", 0, 0.31, 0), P(cyl(0.12, 0.16, 0.9, 8), "#c9d1d8", 0, 0.7, 0), P(cyl(0.48, 0.2, 0.18, 12), "#c9d1d8", 0, 1.12, 0), P(cyl(0.4, 0.4, 0.03, 12), "#8fd6f2", 0, 1.22, 0), P(cone(0.13, 0.5, 6), "#d8f3fd", 0, 1.45, 0)];
  K.tower = [P(box(1.45, 4.4, 1.45), "#5d7388", 0, 2.2, 0), P(box(1.6, 0.2, 1.6), "#3f5366", 0, 4.45, 0), P(box(0.9, 0.6, 0.9), "#6f879e", 0, 4.8, 0), P(cyl(0.03, 0.03, 1, 4), "#dddddd", 0, 5.5, 0), P(box(0.55, 0.8, 0.05), "#2a3946", 0, 0.4, 0.74)];
  for (let f = 0; f < 5; f++) [[0, 0.73, 1], [0, -0.73, 1], [0.73, 0, 0], [-0.73, 0, 0]].forEach(([x, z, a]) => { if (f || !(a && z > 0)) K.tower.push(P(a ? box(1.15, 0.5, 0.03) : box(0.03, 0.5, 1.15), f % 2 ? "#a9dcf5" : "#c8ecfb", x, 0.75 + f * 0.78, z)); });
  KIT = {}; Object.keys(K).forEach(k => { KIT[k] = merge(K[k]); });
  return KIT;
}

/* ---------- 사람 ---------- */
function figure(look, whole) {
  const L = Object.assign({ skin: "#f6d3b4", hair: "#3b2618", shirt: "#f59ac0", style: 0, glasses: false }, look || {});
  const pants = "#3f5a8a", shoe = "#2a2f45";
  const leg = x => [P(cyl(0.085, 0.08, 0.42), pants, x, -0.21, 0), P(box(0.15, 0.09, 0.24), shoe, x, -0.45, 0.04)];
  const arm = x => [P(cyl(0.06, 0.055, 0.42), L.shirt, x, -0.2, 0), P(ball(0.07), L.skin, x, -0.43, 0)];
  const b = [P(cyl(0.17, 0.23, 0.46, 10), L.shirt, 0, 0.72, 0), P(cyl(0.2, 0.19, 0.12, 10), pants, 0, 0.5, 0), P(ball(0.27, 2), L.skin, 0, 1.2, 0),
    P(ball(0.035, 0), "#1d1d1d", -0.09, 1.22, 0.255), P(ball(0.035, 0), "#1d1d1d", 0.09, 1.22, 0.255), P(ball(0.04, 0), "#f4a0a0", -0.16, 1.13, 0.215), P(ball(0.04, 0), "#f4a0a0", 0.16, 1.13, 0.215)];
  const cap = (c, h) => P(new THREE.SphereGeometry(0.295, 14, 8, 0, Math.PI * 2, 0, Math.PI * h), c, 0, 1.23, -0.025, -0.25);
  if (L.style === 3) { b.push(cap(L.shirt, 0.45), P(box(0.36, 0.04, 0.2), L.shirt, 0, 1.33, 0.32)); } else b.push(cap(L.hair, 0.5));
  if (L.style === 1) b.push(P(box(0.46, 0.42, 0.14), L.hair, 0, 1.06, -0.2));
  if (L.style === 2) b.push(P(ball(0.14), L.hair, 0, 1.55, -0.06));
  if (L.glasses) [-0.1, 0.1].forEach(x => b.push(P(new THREE.TorusGeometry(0.07, 0.012, 4, 12), "#222222", x, 1.22, 0.28)));
  const g = new THREE.Group();
  if (whole) {
    const lift = (ps, x, y, rz) => ps.map(p => { p.g.applyMatrix4(new THREE.Matrix4().makeRotationZ(rz || 0)); p.g.translate(x, y, 0); p.g.computeVertexNormals(); return p; });
    g.add(solid(b.concat(lift(leg(0), -0.1, 0.49), lift(leg(0), 0.1, 0.49), lift(arm(0), -0.22, 0.92, -0.2), lift(arm(0), 0.22, 0.92, 2.5))));
    return g;
  }
  g.add(solid(b));
  const limb = (ps, x, y) => { const m = solid(ps); m.position.set(x, y, 0); g.add(m); return m; };
  g.userData = { legL: limb(leg(0), -0.1, 0.49), legR: limb(leg(0), 0.1, 0.49), armL: limb(arm(0), -0.24, 0.92), armR: limb(arm(0), 0.24, 0.92) };
  return g;
}
function textPlane(text, w, h, bg, fg) {
  const c = document.createElement("canvas"); c.width = 512; c.height = Math.round(512 * h / w);
  const x = c.getContext("2d"); x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height);
  let f = c.height * 0.62; x.textAlign = "center"; x.textBaseline = "middle";
  do { x.font = "600 " + f + "px Fredoka, Jua, 'Noto Sans KR', sans-serif"; f -= 3; } while (x.measureText(text).width > c.width - 40 && f > 12);
  x.fillStyle = fg; x.fillText(text, c.width / 2, c.height / 2 + 3);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t }));
}

/* ---------- 땅 배치: 가운데 두 자리는 광장 ---------- */
function layout(n) {
  rows = 5; while (rows * COLS - 2 < n) rows += 2;
  const mid = (rows - 1) / 2, out = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < COLS; c++) {
    if (r === mid && (c === 2 || c === 3)) continue;
    out.push({ x: (c - (COLS - 1) / 2) * PITCH, z: (r - mid) * PITCH });
  }
  return out;
}
const halfW = () => COLS * PITCH / 2 + 2, halfH = () => rows * PITCH / 2 + 2;
const riverZ = x => -halfH() - 16 + Math.sin(x * 0.03) * 6;

function dispose(g) {
  if (!g) return; scene.remove(g);
  g.traverse(o => { if (o.geometry && !Object.values(KIT || {}).includes(o.geometry)) o.geometry.dispose(); if (o.material && o.material.map) { o.material.map.dispose(); o.material.dispose(); } });
}

/* ---------- 마을 풍경 (단계마다 달라진다) ---------- */
function makeTown() {
  dispose(town); town = new THREE.Group(); scene.add(town); movers = [];
  const R = rnd(4711), W = halfW(), H = halfH(), s = stage;
  const base = new THREE.Mesh(new THREE.CircleGeometry(330, 48).toNonIndexed(), new THREE.MeshLambertMaterial({ color: s > 2 ? 0x86bf86 : 0x8fcb74 }));
  base.rotation.x = -Math.PI / 2; base.position.y = -0.04; base.receiveShadow = true; town.add(base);
  const add = m => { town.add(m); return m; };

  /* 강과 다리, 언덕 */
  const riv = [], bank = [];
  for (let x = -260; x < 260; x += 10) { const z = riverZ(x + 5), a = -Math.atan2(riverZ(x + 10) - riverZ(x), 10); bank.push(P(box(11.5, 0.04, 14), "#e6d3a0", x + 5, 0, z, 0, a)); riv.push(P(box(11.5, 0.04, 10.5), (x / 10) % 2 ? "#58b4dd" : "#61bce3", x + 5, 0.03, z, 0, a)); }
  add(solid(bank)).castShadow = false; add(solid(riv)).castShadow = false;
  const br = [P(box(5, 0.3, 17), s > 1 ? "#b9bec5" : "#a9743f", 0, 0.5, riverZ(0))];
  [-2.4, 2.4].forEach(x => { br.push(P(box(0.18, 0.2, 17), s > 1 ? "#8d959e" : "#7d4b2a", x, 1.25, riverZ(0))); for (let i = -3; i <= 3; i++) br.push(P(box(0.2, 1, 0.2), s > 1 ? "#8d959e" : "#7d4b2a", x, 0.85, riverZ(0) + i * 2.6)); });
  add(solid(br));
  const hills = [];
  for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2, r = 215 + R() * 45, q = 30 + R() * 30; hills.push(P(new THREE.SphereGeometry(1, 14, 8), ["#7dbb72", "#6bab70", "#8cc67c"][i % 3], Math.cos(a) * r, -4, Math.sin(a) * r, 0, 0, 0, [q * 1.3, q * 0.55, q])); }
  add(solid(hills)).castShadow = false;

  /* 길 */
  const rc = ["#cfae7c", "#c3b18f", "#a3a8ae", "#59647c"][s], rd = [];
  const strip = (w, d, x, z) => { rd.push(P(box(w, 0.05, d), rc, x, 0, z)); if (s === 3) rd.push(P(box(w > d ? w : 0.16, 0.06, w > d ? 0.16 : d), "#74f0e0", x, 0.005, z)); };
  for (let c = 0; c <= COLS; c++) strip(3.4, rows * PITCH + 3.4, (c - COLS / 2) * PITCH, 0);
  for (let r = 0; r <= rows; r++) strip(COLS * PITCH + 3.4, 3.4, 0, (r - rows / 2) * PITCH);
  rd.push(P(box(3.4, 0.05, 14), rc, 0, 0, -H - 5));
  add(solid(rd)).castShadow = false;

  /* 땅과 팻말 */
  const ls = [], sg = [];
  plots.forEach((p, i) => {
    const c = D.citizens[i], open = c && c.opened, mine = c && c.no === D.me;
    ls.push(P(box(PLOT, 0.08, PLOT), !c ? "#8fcb74" : open ? "#a8dc86" : "#c9c383", p.x, 0, p.z));
    if (!c) return;
    if (mine) [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(([a, b]) => ls.push(P(box(a ? 0.3 : PLOT + 0.3, 0.2, a ? PLOT : 0.3), "#f6c945", p.x + a * PLOT / 2, 0.06, p.z + b * PLOT / 2)));
    const sx = p.x - PLOT / 2 + 2.6, sz = p.z + PLOT / 2 + 0.45;
    sg.push(P(box(0.16, 1.3, 0.16), "#7d4b2a", sx - 1.5, 0.65, sz), P(box(0.16, 1.3, 0.16), "#7d4b2a", sx + 1.5, 0.65, sz), P(box(3.9, 1, 0.12), mine ? "#c9971b" : "#9a6533", sx, 1.35, sz));
    const t = textPlane(c.nick, 3.6, 0.76, mine ? "#fff0b8" : "#fbf1dc", "#3b2618"); t.position.set(sx, 1.35, sz + 0.11); add(t);
  });
  add(solid(ls)).castShadow = false; if (sg.length) add(solid(sg));

  /* 나무와 꽃 */
  const pine = merge([P(cyl(0.18, 0.25, 1, 6), "#6b4426", 0, 0.5, 0), P(cone(1.3, 2, 7), "#3e8e5e", 0, 1.9, 0), P(cone(1, 1.7, 7), "#4a9d68", 0, 2.9, 0), P(cone(0.65, 1.3, 7), "#58ad72", 0, 3.8, 0)]);
  const oak = merge([P(cyl(0.2, 0.32, 1.5, 6), "#7a4e2b", 0, 0.75, 0), P(ball(1.35), "#5aae5f", 0, 2.4, 0), P(ball(0.95), "#6cbd6a", 0.9, 1.95, 0.3), P(ball(0.9), "#4c9d55", -0.8, 2, -0.3)]);
  const flower = merge([P(cyl(0.02, 0.02, 0.3, 4), "#4c9d55", 0, 0.15, 0), P(ball(0.13, 0), "#ffffff", 0, 0.34, 0), P(cyl(0.02, 0.02, 0.25, 4), "#4c9d55", 0.3, 0.12, 0.2), P(ball(0.13, 0), "#f28aa0", 0.3, 0.28, 0.2), P(cyl(0.02, 0.02, 0.28, 4), "#4c9d55", -0.25, 0.14, 0.22), P(ball(0.13, 0), "#f6c945", -0.25, 0.32, 0.22)]);
  const A = [], B = [], F = [];
  for (let i = 0; i < 1400 && A.length + B.length < 230; i++) {
    const x = (R() - 0.5) * 360, z = (R() - 0.5) * 340;
    if (Math.abs(x) < W + 5 && Math.abs(z) < H + 5) continue;
    if (Math.abs(z - riverZ(x)) < 9 || (Math.abs(x) < 5 && z < 0) || (z > 0 && z < H + 34 && Math.abs(x) < W)) continue;
    (R() < 0.55 ? A : B).push([x, 0, z, R() * 6, 0.9 + R() * 0.9]);
  }
  for (let i = 0; i < 240; i++) { const x = (R() - 0.5) * 230, z = (R() - 0.5) * 210; if ((Math.abs(x) > W || Math.abs(z) > H) && Math.abs(z - riverZ(x)) > 8) F.push([x, 0, z, R() * 6, 1 + R()]); }
  add(many(pine, A)); add(many(oak, B)); add(many(flower, F, false));

  /* 남쪽 들판: 양과 텃밭 */
  const farm = [];
  for (let i = 0; i < 6; i++) { farm.push(P(box(16, 0.18, 0.9), "#9a6b42", -W + 14, 0.05, H + 8 + i * 1.9)); for (let k = 0; k < 8; k++) farm.push(P(cone(0.32, 0.8, 5), i % 2 ? "#5aae5f" : "#d9b23c", -W + 7 + k * 2, 0.5, H + 8 + i * 1.9)); }
  add(solid(farm));
  const sheepG = merge([P(ball(0.62), "#fbf8f0", 0, 0.85, 0, 0, 0, 0, [1, 0.85, 1.3]), P(ball(0.28), "#4a4148", 0, 1.08, 0.85), P(cyl(0.07, 0.07, 0.5, 5), "#4a4148", 0.28, 0.25, 0.4), P(cyl(0.07, 0.07, 0.5, 5), "#4a4148", -0.28, 0.25, 0.4), P(cyl(0.07, 0.07, 0.5, 5), "#4a4148", 0.28, 0.25, -0.4), P(cyl(0.07, 0.07, 0.5, 5), "#4a4148", -0.28, 0.25, -0.4)]);
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Mesh(sheepG, mat()); m.castShadow = true; const cx = 14 + R() * 34, cz = H + 9 + R() * 14, r = 1.5 + R() * 3, sp = 0.08 + R() * 0.1, ph = R() * 6; add(m);
    const mv = t => { const a = ph + t * sp; m.position.set(cx + Math.cos(a) * r, 0, cz + Math.sin(a) * r); m.rotation.y = -a; }; mv(0); movers.push(mv);
  }

  /* 광장 */
  const pz = [P(cyl(9.2, 9.2, 0.1, 28), ["#d9bf90", "#d3c3a0", "#c9ccd1", "#e6ebf2"][s], 0, 0.03, 0)];
  if (s === 0) {
    pz.push(P(cyl(0.7, 0.8, 0.2, 9), "#8b8078", 0, 0.15, 0));
    [0, 1, 2].forEach(i => pz.push(P(cyl(0.09, 0.09, 1.1, 5), "#6b4426", 0, 0.45, 0, 1, i * 2.1), P(cyl(0.35, 0.35, 2.2, 8), "#8a5a34", Math.cos(i * 2.1 + 0.5) * 3, 0.35, Math.sin(i * 2.1 + 0.5) * 3, 0, -i * 2.1 - 0.5 + Math.PI / 2, Math.PI / 2)));
    const fire = new THREE.Mesh(merge([P(cone(0.42, 1.1, 6), "#ff9a3c", 0, 0.9, 0), P(cone(0.22, 0.7, 6), "#ffe27a", 0, 0.8, 0.15)]), new THREE.MeshBasicMaterial({ vertexColors: true })); add(fire);
    movers.push(t => { fire.scale.y = 1 + 0.15 * Math.sin(t * 9); fire.rotation.y = t; });
  } else if (s === 1) {
    pz.push(P(cyl(1, 1.05, 0.9, 12), "#9b958c", 0, 0.45, 0), P(cyl(0.82, 0.82, 0.04, 12), "#4aa3cf", 0, 0.9, 0), P(box(0.14, 1.8, 0.14), "#7d4b2a", -0.9, 1.6, 0), P(box(0.14, 1.8, 0.14), "#7d4b2a", 0.9, 1.6, 0), P(gable(1.8, 0.7, 2.4), "#a2452f", 0, 2.4, 0, 0, Math.PI / 2));
  } else {
    pz.push(P(cyl(3, 3.2, 0.6, 20), "#e8ebee", 0, 0.3, 0), P(cyl(2.7, 2.7, 0.04, 20), "#6fc3e8", 0, 0.61, 0), P(cyl(0.4, 0.6, 2.2, 10), "#e8ebee", 0, 1.3, 0), P(cyl(1.4, 0.5, 0.4, 14), "#e8ebee", 0, 2.3, 0), P(cone(0.35, 1.4, 8), "#c9f0ff", 0, 3.1, 0));
  }
  if (s > 0) [[-6.5, 0], [6.5, 0], [0, -6.8], [0, 6.8]].forEach(([x, z]) => { const a = x ? Math.PI / 2 : 0; pz.push(P(box(2.4, 0.14, 0.7), "#b87f45", x, 0.55, z, 0, a), P(box(2, 0.5, 0.4), "#7d4b2a", x, 0.28, z, 0, a)); });
  add(solid(pz));

  /* 2단계부터: 풍차와 꽃길 */
  const blades = (x, y, z, col, n, len, white) => { const g = new THREE.Group(), ps = [P(cyl(0.3, 0.3, 0.6, 8), "#7d4b2a", 0, 0, 0, Math.PI / 2)]; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; ps.push(P(box(white ? 0.35 : 1, len, 0.1), col, -Math.sin(a) * len * 0.55, Math.cos(a) * len * 0.55, 0.2, 0, 0, a)); } g.add(solid(ps)); g.position.set(x, y, z); add(g); movers.push(t => { g.rotation.z = t * 0.6; }); };
  if (s >= 1) {
    const mx = W + 14, mz = 6;
    add(solid([P(cyl(1.9, 2.9, 9, 10), "#f3e6d0", mx, 4.5, mz), P(cone(2.4, 2.4, 10), "#a2452f", mx, 10.2, mz), P(box(1.1, 2, 0.2), "#7d4b2a", mx, 1, mz + 2.8), P(box(0.8, 0.8, 0.3), "#bfe6f5", mx, 5, mz + 2.3)]));
    blades(mx, 8.6, mz + 2.5, "#fbf6ec", 4, 5);
    const bed = []; plots.forEach((p, i) => { if (D.citizens[i]) for (let k = 0; k < 6; k++) bed.push([p.x + 1 + k * 1.3, 0, p.z + PLOT / 2 + 0.5, k, 1.3]); }); add(many(flower.clone(), bed, false));
  }
  /* 3단계부터: 가로등과 시계탑 */
  if (s >= 2) {
    const lamp = merge([P(cyl(0.07, 0.11, 3.4, 6), s > 2 ? "#dfe7f0" : "#3f4a5a", 0, 1.7, 0), P(ball(0.3), s > 2 ? "#8ffbee" : "#ffe9a8", 0, 3.5, 0)]), ps = [];
    for (let c = 0; c <= COLS; c++) for (let r = 0; r <= rows; r++) ps.push([(c - COLS / 2) * PITCH + 2.1, 0, (r - rows / 2) * PITCH + 2.1]);
    add(many(lamp, ps));
    const x = -W - 14, k = [P(box(4, 11, 4), "#d9694f", x, 5.5, 0), P(box(4.6, 0.5, 4.6), "#f3e6d0", x, 11.2, 0), P(cone(3.3, 4, 4), "#4a5568", x, 13.4, 0, 0, Math.PI / 4)];
    [[0, 2.05, 0], [2.05, 0, Math.PI / 2], [-2.05, 0, -Math.PI / 2]].forEach(([a, b, r]) => k.push(P(new THREE.CircleGeometry(1.4, 24), "#ffffff", x + a, 9, b, 0, r)));
    add(solid(k));
  }
  /* 4단계: 유리 빌딩, 공중 열차, 드론, 풍력 발전 */
  if (s >= 3) {
    const g = [], R2 = rnd(99);
    for (let i = 0; i < 26; i++) {
      const west = i % 2, x = (west ? -1 : 1) * (W + 26 + R2() * 34), z = -H + (i / 26) * H * 2 + R2() * 5, h = 14 + R2() * 30, w = 5 + R2() * 4, c = ["#7fb7d8", "#9ad0e6", "#8fa8dc", "#a7e0dc"][i % 4];
      g.push(P(cyl(w * 0.42, w * 0.55, h, i % 3 ? 4 : 10), c, x, h / 2, z, 0, R2())); for (let y = 3; y < h - 1; y += 3.2) g.push(P(cyl(w * 0.56, w * 0.56, 0.22, i % 3 ? 4 : 10), "#eafcff", x, y, z)); g.push(P(ball(0.6), "#74f0e0", x, h + 0.6, z));
    }
    add(solid(g));
    const rx = W + 7, rz = H + 7, ry = 6.5, rail = [];
    [[1, 0], [-1, 0]].forEach(([a]) => rail.push(P(box(0.6, 0.4, rz * 2), "#eef3f8", a * rx, ry, 0))); [1, -1].forEach(a => rail.push(P(box(rx * 2 + 0.6, 0.4, 0.6), "#eef3f8", 0, ry, a * rz)));
    for (let i = -3; i <= 3; i++) { [1, -1].forEach(a => { rail.push(P(cyl(0.3, 0.4, ry, 6), "#c3ccd6", a * rx, ry / 2, i * rz / 3)); if (i) rail.push(P(cyl(0.3, 0.4, ry, 6), "#c3ccd6", i * rx / 3, ry / 2, a * rz)); }); }
    add(solid(rail));
    const per = 4 * (rx + rz);
    for (let i = 0; i < 4; i++) { const car = solid([P(box(1.7, 1.5, 4.6), "#ffffff", 0, 1, 0), P(box(1.75, 0.6, 4), "#2c5f86", 0, 1.2, 0), P(box(1.76, 0.18, 4.62), "#f28aa0", 0, 0.6, 0)]); add(car);
      const mv = t => { let d = ((t * 11 - i * 5) % per + per) % per; if (d < 2 * rx) { car.position.set(-rx + d, ry, rz); car.rotation.y = Math.PI / 2; } else if ((d -= 2 * rx) < 2 * rz) { car.position.set(rx, ry, rz - d); car.rotation.y = 0; } else if ((d -= 2 * rz) < 2 * rx) { car.position.set(rx - d, ry, -rz); car.rotation.y = Math.PI / 2; } else { car.position.set(-rx, ry, -rz + d - 2 * rx); car.rotation.y = 0; } }; mv(0); movers.push(mv); }
    for (let i = 0; i < 8; i++) { const d = solid([P(box(0.7, 0.25, 0.7), "#ffffff", 0, 0, 0), P(box(1.8, 0.06, 0.1), "#59647c", 0, 0.1, 0, 0, 0.8), P(box(1.8, 0.06, 0.1), "#59647c", 0, 0.1, 0, 0, -0.8), P(ball(0.13), "#74f0e0", 0, -0.18, 0)]); const r = 14 + R() * 38, h = 8 + R() * 6, sp = 0.1 + R() * 0.15, ph = R() * 6; add(d); movers.push(t => d.position.set(Math.cos(ph + t * sp) * r, h + Math.sin(t + ph) * 0.6, Math.sin(ph + t * sp) * r)); }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.14, 8, 48), new THREE.MeshBasicMaterial({ color: 0x74f0e0 })); ring.position.y = 6; add(ring); movers.push(t => { ring.rotation.set(Math.PI / 2 + Math.sin(t * 0.5) * 0.25, 0, 0); });
  }
  /* 구름 */
  const cg = merge([P(ball(4), "#ffffff", 0, 0, 0, 0, 0, 0, [1.3, 0.6, 1]), P(ball(3), "#ffffff", 4.5, -0.4, 0.5, 0, 0, 0, [1, 0.6, 1]), P(ball(3), "#ffffff", -4.6, -0.5, 0, 0, 0, 0, [1.1, 0.55, 1])]);
  for (let i = 0; i < 9; i++) { const c = new THREE.Mesh(cg, mat({ emissive: 0x8899aa })); const x = (R() - 0.5) * 320, z = -60 - R() * 130; c.position.set(x, 44 + R() * 22, i % 3 ? z : -z); add(c); movers.push(t => { c.position.x = ((x + t * 0.7 + 180) % 360) - 180; }); }

  /* 시민: 자기 땅 팻말 옆에서 인사한다 */
  people = [];
  D.citizens.forEach((c, i) => {
    if (!c.opened || c.no === D.me) return;
    const f = figure(c.look, true), p = plots[i]; f.position.set(p.x - PLOT / 2 + 5.6, 0, p.z + PLOT / 2 + 0.7); add(f);
    people.push({ no: c.no, nick: c.nick, x: f.position.x, z: f.position.z, f }); movers.push(t => { f.position.y = Math.abs(Math.sin(t * 2 + i)) * 0.05; });
  });
}
function makeHomes() {
  dispose(homes); homes = new THREE.Group(); scene.add(homes);
  const by = {};
  D.citizens.forEach((c, i) => { if (c.opened) Object.keys(c.tiles).forEach(k => { const [r, q] = k.split(",").map(Number), t = c.tiles[k], p = plots[i]; if (kit()[t]) (by[t] = by[t] || []).push([p.x + (q - 3.5) * T, 0, p.z + (r - 3.5) * T, 0, 1, c.no, r, q]); }); });
  Object.keys(by).forEach(t => { const m = many(KIT[t], by[t]); m.userData.cells = by[t]; homes.add(m); });
}

/* ---------- 자료 넣기 ---------- */
function points() { let n = 0; D.citizens.forEach(c => Object.values(c.tiles).forEach(t => { n += D.worth[t] || 0; })); return n; }
function setData(d) {
  D = d; if (!built) return;
  const pop = Math.max(1, D.citizens.length), pt = points();
  let s = 0; STAGES.forEach((q, i) => { if (pt >= q.need * pop) s = i; });
  if (D.stage != null) s = D.stage;
  const ns = JSON.stringify([D.cls, D.me, s, D.citizens.map(c => [c.no, c.nick, c.opened])]);
  const ts = JSON.stringify([D.cls, D.citizens.map(c => c.opened ? c.tiles : 0)]);
  const grew = sig && s > stage && placedFor === D.cls;
  if (ns !== sig) { stage = s; plots = layout(D.citizens.length); makeTown(); }
  if (ts !== tileSig || ns !== sig) { makeHomes(); drawMap(); }
  sig = ns; tileSig = ts;
  const ps = JSON.stringify(D.look);
  if (ps !== playerSig) { if (player) dispose(player); player = figure(D.look); scene.add(player); playerSig = ps; }
  if (placedFor !== D.cls) { placedFor = D.cls; if (mine()) goHome(); else goPlaza(); }
  if (build && !mine()) setBuild(false);
  if (grew) toast("마을이 '" + STAGES[stage].n + "'(으)로 발전했어요!");
  /* 화면 글자 */
  const nx = STAGES[stage + 1];
  ui.stage.textContent = (stage + 1) + "단계 " + STAGES[stage].n;
  ui.next.textContent = nx ? "다음 '" + nx.n + "'까지 재료 " + Math.max(0, nx.need * pop - pt) + "개" : "마을이 끝까지 발전했어요";
  ui.bar.style.width = (nx ? Math.max(3, Math.min(100, (pt - STAGES[stage].need * pop) / ((nx.need - STAGES[stage].need) * pop) * 100)) : 100) + "%";
  const opts = JSON.stringify(D.villages);
  if (ui.sel.dataset.sig !== opts) { ui.sel.replaceChildren(...D.villages.map(v => { const o = document.createElement("option"); o.value = v.id; o.textContent = v.name; return o; })); ui.sel.dataset.sig = opts; }
  ui.sel.value = D.cls;
  ui.home.hidden = ui.build.hidden = !mine() || build;
  if (ui.pal.dataset.sig !== D.palette) { const x = ui.pal.scrollLeft; ui.pal.innerHTML = D.palette; ui.pal.dataset.sig = D.palette; ui.pal.scrollLeft = x; }
}
function mine() { const i = D ? D.citizens.findIndex(c => c.no === D.me && c.opened) : -1; return i < 0 ? null : plots[i]; }
function goHome() { const p = mine(); if (p) { pos.x = p.x - PLOT / 2 + 5; pos.z = p.z + PLOT / 2 + 2.6; pos.dir = Math.PI; yaw = 0; pitch = 0.3; } }
function goPlaza() { pos.x = 0; pos.z = 7.8; pos.dir = Math.PI; yaw = 0; pitch = 0.3; }
let toastT = 0;
function toast(m) { ui.toast.textContent = m; ui.toast.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { ui.toast.hidden = true; }, 4000); }
function setBuild(on) {
  build = !!on && !!mine(); host.classList.toggle("building", build);
  if (grid) { scene.remove(grid); grid.geometry.dispose(); grid = null; }
  if (build) { const p = mine(); grid = new THREE.GridHelper(PLOT, 8, 0xffffff, 0xffffff); grid.material.transparent = true; grid.material.opacity = 0.55; grid.position.set(p.x, 0.09, p.z); scene.add(grid); }
  ui.home.hidden = ui.build.hidden = !mine() || build; joy.x = joy.y = 0; ui.knob.style.transform = "";
}

/* ---------- 전체 지도: 아래 가운데 작은 지도, 누르면 크게 ---------- */
const mapBox = () => { const x = halfW() + 24, top = -halfH() - 26, h = halfH() * 2 + 54; return { x: -x, z: top, w: x * 2, h: h }; };
function drawMap() {
  const b = mapBox(), big = ui.map.classList.contains("big"), c = ui.mapc, k = (big ? 1500 : 480) / b.w;
  c.width = Math.round(b.w * k); c.height = Math.round(b.h * k); ui.map.style.setProperty("--r", b.w / b.h);
  const g = c.getContext("2d"), R = (x, z, w, h, f) => { g.fillStyle = f; g.fillRect((x - b.x) * k, (z - b.z) * k, w * k, h * k); };
  R(b.x, b.z, b.w, b.h, "#7fbf68");
  g.strokeStyle = "#58b4dd"; g.lineWidth = 11 * k; g.beginPath();
  for (let x = b.x - 5; x <= b.x + b.w + 5; x += 5) g.lineTo((x - b.x) * k, (riverZ(x) - b.z) * k); g.stroke();
  const road = ["#cfae7c", "#c3b18f", "#a3a8ae", "#59647c"][stage], W = COLS * PITCH, H = rows * PITCH;
  for (let i = 0; i <= COLS; i++) R((i - COLS / 2) * PITCH - 1.7, -H / 2 - 1.7, 3.4, H + 3.4, road);
  for (let i = 0; i <= rows; i++) R(-W / 2 - 1.7, (i - rows / 2) * PITCH - 1.7, W + 3.4, 3.4, road);
  R(-1.7, -H / 2 - 18, 3.4, 18, road);
  g.fillStyle = "#f3e6d0"; g.beginPath(); g.arc(-b.x * k, -b.z * k, 9 * k, 0, 7); g.fill();
  const label = (t, x, z, px, col) => { g.font = "600 " + px + "px Fredoka, Jua, 'Noto Sans KR', sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = col; g.fillText(t, (x - b.x) * k, (z - b.z) * k); };
  const tone = { road: "#a9a49a", garden: "#2e8b4f", cabin: "#8a5a34", house: "#cf5b44", shop: "#2f7fc1", school: "#a2452f", fountain: "#4aa9d6", tower: "#46596c" };
  D.citizens.forEach((q, i) => {
    const p = plots[i], me = q.no === D.me, x = p.x - PLOT / 2, z = p.z - PLOT / 2;
    R(x, z, PLOT, PLOT, me ? "#ffe28a" : q.opened ? "#b9e59a" : "#c9c383");
    if (q.opened) Object.keys(q.tiles).forEach(t => { const a = t.split(","); R(x + a[1] * T + 0.2, z + a[0] * T + 0.2, T - 0.4, T - 0.4, tone[q.tiles[t]] || "#888888"); });
    if (me) { g.strokeStyle = "#d99a00"; g.lineWidth = 1.4 * k; g.strokeRect((x - b.x) * k, (z - b.z) * k, PLOT * k, PLOT * k); }
    if (big) { R(x, p.z + PLOT / 2 - 4.2, PLOT, 4.2, me ? "#d99a00" : "rgba(20,26,53,.78)"); label(q.nick, p.x, p.z + PLOT / 2 - 2, Math.min(22, PLOT * k * 1.65 / q.nick.length), me ? "#141a35" : "#fbf6ec"); }
  });
  if (big) label("광장", 0, 0, 30, "#3b2618");
}
function moveMark() {
  const b = mapBox();
  ui.mark.style.left = clamp((pos.x - b.x) / b.w * 100, 2, 98) + "%"; ui.mark.style.top = clamp((pos.z - b.z) / b.h * 100, 2, 98) + "%";
  ui.mark.firstChild.style.transform = "rotate(" + (Math.PI - pos.dir) + "rad)";
}
function bigMap(on) { ui.map.classList.toggle("big", on); ui.map.setAttribute("aria-label", on ? "전체 지도 닫기" : "전체 지도 크게 보기"); drawMap(); }

/* ---------- 화면 단추와 조작 ---------- */
function css() {
  const s = document.createElement("style");
  s.textContent = `
.vhost{position:fixed;inset:0;z-index:40;background:#bfe6f8;overflow:hidden;color:#fbf6ec;user-select:none;-webkit-user-select:none;touch-action:none}
.vhost[hidden],.vhost [hidden]{display:none!important}
.vhost canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none}
.vtop{position:absolute;left:12px;top:12px;right:12px;display:flex;gap:8px;align-items:flex-start;flex-wrap:wrap;pointer-events:none}
.vtop>*{pointer-events:auto}
.vb{border:1px solid rgba(255,255,255,.22);background:rgba(20,26,53,.88);color:#fbf6ec;border-radius:999px;min-height:44px;padding:8px 18px;font-weight:700;font-size:15px;cursor:pointer}
.vb:hover{background:#2a3566;color:#f6c945}.vb.main{background:#f6c945;color:#141a35;border-color:#f6c945}
select.vb option{color:#141a35;background:#fff}
.vst{background:rgba(20,26,53,.88);border-radius:16px;padding:7px 14px 9px;font-size:13px;line-height:1.35}
.vst b{font-family:"Jua","Noto Sans KR",sans-serif;font-weight:400;font-size:17px;color:#f6c945;margin-right:8px}
.vst i{display:block;height:6px;border-radius:9px;background:rgba(255,255,255,.18);margin-top:5px;overflow:hidden}.vst i span{display:block;height:100%;background:#f6c945;border-radius:9px}
.vgap{flex:1;pointer-events:none}
.vjoy{position:absolute;left:26px;bottom:26px;width:132px;height:132px;border-radius:50%;background:rgba(20,26,53,.38);border:2px solid rgba(255,255,255,.5);touch-action:none}
.vknob{position:absolute;left:36px;top:36px;width:56px;height:56px;border-radius:50%;background:#fbf6ec;box-shadow:0 4px 12px rgba(0,0,0,.35);pointer-events:none}
.vact{position:absolute;right:22px;bottom:26px;display:flex;flex-direction:column;gap:10px;align-items:flex-end}
.vsay{position:absolute;transform:translate(-50%,-100%);background:#fffaf6;color:#3a1530;border:3px solid #f28aa0;border-radius:16px;padding:6px 14px;font-family:"Fredoka","Jua",sans-serif;font-weight:500;font-size:16px;white-space:nowrap;pointer-events:none}
.vtoast{position:absolute;left:50%;top:96px;transform:translateX(-50%);background:#f6c945;color:#141a35;border-radius:999px;padding:10px 24px;font-family:"Jua",sans-serif;font-size:20px;max-width:90vw;text-align:center}
.vpal{position:absolute;left:0;right:0;bottom:0;display:none;gap:8px;overflow-x:auto;padding:12px;background:rgba(20,26,53,.92);touch-action:pan-x}
.vpal .tool{flex:none}.vpal .mats{flex:none;flex-direction:column;gap:2px;font-size:13px;justify-content:center;flex-wrap:nowrap}.vpal .mat{border:0;padding:0 8px;background:none}.vpal .mat b{font-size:15px}
.vdone{display:none}
.vhost .vmap{position:absolute;left:50%;bottom:20px;transform:translateX(-50%);width:clamp(100px,calc(100vw - 296px),200px);aspect-ratio:var(--r,1);padding:0;border:3px solid #fbf6ec;border-radius:14px;overflow:hidden;cursor:pointer;box-shadow:0 6px 18px rgba(0,0,0,.35);background:#7fbf68}
.vhost .vmap canvas{position:static;width:100%;height:100%;touch-action:manipulation}
.vhost .vmap.big{bottom:auto;top:50%;transform:translate(-50%,-50%);width:min(94vw,calc((100vh - 150px) * var(--r,1)));z-index:5}
@media (max-width:480px){.vhost .vmap:not(.big){left:calc(50% + 18px)}}
.vmark{position:absolute;width:22px;height:22px;margin:-11px 0 0 -11px;pointer-events:none}.vmark svg{display:block;width:100%;height:100%}.big .vmark{width:34px;height:34px;margin:-17px 0 0 -17px}
.building .vmap,.building .vjoy,.building .vact,.building .vsay{display:none}.building .vpal{display:flex}.building .vdone{display:block}
body.in-village{overflow:hidden}body.in-village #app{z-index:45}body.in-village #app>header,body.in-village #app>main{display:none}`;
  document.head.appendChild(s);
}
function el(tag, cls, text, parent) { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; (parent || host).appendChild(e); return e; }
function btn(cls, text, parent, fn) { const b = el("button", "vb " + (cls || ""), text, parent); b.type = "button"; b.addEventListener("click", fn); return b; }
function makeUI() {
  const top = el("div", "vtop");
  btn("", "마을 나가기", top, () => { if (build) setBuild(false); cb.exit(); });
  ui.sel = el("select", "vb", "", top); ui.sel.setAttribute("aria-label", "마을 고르기"); ui.sel.addEventListener("change", () => { setBuild(false); cb.village(ui.sel.value); ui.sel.blur(); });
  const st = el("div", "vst", "", top); ui.stage = el("b", "", "", st); ui.next = el("span", "", "", st); ui.bar = el("span", "", "", el("i", "", "", st));
  el("div", "vgap", "", top);
  btn("main vdone", "다 지었어요", top, () => setBuild(false));
  const act = el("div", "vact");
  ui.visit = btn("main", "", act, () => { if (near) cb.pick(near.no); }); ui.visit.hidden = true;
  ui.build = btn("main", "집 짓기", act, () => setBuild(true));
  ui.home = btn("", "내 땅으로", act, goHome);
  btn("", "광장으로", act, goPlaza);
  ui.map = el("button", "vmap"); ui.map.type = "button"; ui.mapc = el("canvas", "", "", ui.map); ui.mark = el("span", "vmark", "", ui.map);
  ui.mark.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5 21 21l-9-4.5L3 21Z" fill="#e8353f" stroke="#fff" stroke-width="2.4" stroke-linejoin="round"/></svg>';
  ui.map.addEventListener("click", () => bigMap(!ui.map.classList.contains("big"))); ui.map.setAttribute("aria-label", "전체 지도 크게 보기");
  ui.joy = el("div", "vjoy"); ui.knob = el("div", "vknob", "", ui.joy);
  ui.say = el("div", "vsay"); ui.say.hidden = true; ui.toast = el("div", "vtoast"); ui.toast.hidden = true; ui.toast.setAttribute("role", "status");
  ui.pal = el("div", "vpal"); ui.pal.addEventListener("click", e => { const b = e.target.closest("[data-tool]"); if (b && !b.disabled) cb.tool(b.dataset.tool); });

  /* 조이스틱 */
  let jid = null;
  const jm = e => { const r = ui.joy.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / 48, y = (e.clientY - r.top - r.height / 2) / 48; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } joy.x = x; joy.y = y; ui.knob.style.transform = "translate(" + x * 40 + "px," + y * 40 + "px)"; };
  const je = e => { if (e.pointerId !== jid) return; jid = null; joy.x = joy.y = 0; ui.knob.style.transform = ""; };
  ui.joy.addEventListener("pointerdown", e => { jid = e.pointerId; ui.joy.setPointerCapture(jid); jm(e); });
  ui.joy.addEventListener("pointermove", e => { if (e.pointerId === jid) jm(e); });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach(n => ui.joy.addEventListener(n, je));

  /* 화면 끌기: 시점 회전, 두 손가락: 확대, 톡: 칸 고르기 */
  const c = renderer.domElement, pts = new Map(); let moved = 0, multi = false, gap = 0;
  c.addEventListener("pointerdown", e => { if (!pts.size) { moved = 0; multi = false; } c.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2) { multi = true; const [a, b] = [...pts.values()]; gap = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
  c.addEventListener("pointermove", e => {
    const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; moved += Math.hypot(dx, dy); pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) { const [a, b] = [...pts.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap && g) dist = clamp(dist * gap / g, 5, 34); gap = g; }
    else if (!build) { yaw -= dx * 0.006; pitch = clamp(pitch + dy * 0.004, 0.12, 1.35); }
  });
  const up = e => { if (!pts.delete(e.pointerId)) return; if (e.type === "pointerup" && !pts.size && !multi && moved < 10) tap(e); };
  c.addEventListener("pointerup", up); c.addEventListener("pointercancel", up);
  c.addEventListener("wheel", e => { e.preventDefault(); dist = clamp(dist * (1 + Math.sign(e.deltaY) * 0.1), 5, 34); }, { passive: false });
  const key = d => e => { if (!running || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; const k = { KeyW: "u", ArrowUp: "u", KeyS: "d", ArrowDown: "d", KeyA: "l", ArrowLeft: "l", KeyD: "r", ArrowRight: "r" }[e.code]; if (k) { keys[k] = d; e.preventDefault(); } };
  addEventListener("keydown", key(1)); addEventListener("keyup", key(0)); addEventListener("blur", () => { for (const k in keys) keys[k] = 0; });
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ray = new THREE.Raycaster(), v2 = new THREE.Vector2(), v3 = new THREE.Vector3(), floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
function tap(e) {
  const r = renderer.domElement.getBoundingClientRect();
  v2.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(v2, camera);
  if (build) {
    const hit = ray.intersectObjects(homes.children)[0];
    if (hit) { const c = hit.object.userData.cells[hit.instanceId]; if (c[5] === D.me) return cb.tile(c[6], c[7]); }
    const p = mine(); if (!p || !ray.ray.intersectPlane(floor, v3)) return;
    const q = Math.floor((v3.x - p.x + PLOT / 2) / T), w = Math.floor((v3.z - p.z + PLOT / 2) / T);
    if (q >= 0 && q < 8 && w >= 0 && w < 8) cb.tile(w, q);
    return;
  }
  for (const p of people) if (ray.intersectObject(p.f, true).length) return cb.pick(p.no);
}

/* ---------- 걷기와 그리기 ---------- */
function blocked(x, z) {
  if (Math.hypot(x, z) < (stage > 1 ? 3.6 : 1.5)) return true;
  for (let i = 0; i < D.citizens.length; i++) {
    const p = plots[i], a = x - p.x + PLOT / 2, b = z - p.z + PLOT / 2; if (a < 0 || b < 0 || a >= PLOT || b >= PLOT) continue;
    const c = D.citizens[i]; if (!c.opened) return false;
    const t = c.tiles[Math.floor(b / T) + "," + Math.floor(a / T)]; return !!t && t !== "road" && t !== "garden";
  }
  return false;
}
function step(dt) {
  let x = joy.x + (keys.r ? 1 : 0) - (keys.l ? 1 : 0), y = joy.y + (keys.d ? 1 : 0) - (keys.u ? 1 : 0); const l = Math.hypot(x, y), go = l > 0.12 && !build;
  if (go) {
    const k = Math.min(1, l) / l, c = Math.cos(yaw), s = Math.sin(yaw), wx = (x * c + y * s) * k, wz = (-x * s + y * c) * k, v = 9 * dt;
    const stuck = blocked(pos.x, pos.z), nx = clamp(pos.x + wx * v, -halfW() - 22, halfW() + 22), nz = clamp(pos.z + wz * v, -halfH() - 7, halfH() + 26);
    if (stuck || !blocked(nx, pos.z)) pos.x = nx; if (stuck || !blocked(pos.x, nz)) pos.z = nz;
    let d = Math.atan2(wx, wz) - pos.dir; d = Math.atan2(Math.sin(d), Math.cos(d)); pos.dir += d * Math.min(1, dt * 12); walk += dt * 11;
  }
  const u = player.userData, a = go ? Math.sin(walk) * 0.7 : 0;
  u.legL.rotation.x = a; u.legR.rotation.x = -a; u.armL.rotation.x = -a; u.armR.rotation.x = a;
  player.position.set(pos.x, go ? Math.abs(Math.sin(walk)) * 0.06 : 0, pos.z); player.rotation.y = pos.dir; player.visible = !build;
}
const look = new THREE.Vector3(), eye = new THREE.Vector3();
function draw(t, dt) {
  step(dt); if (!reduce) movers.forEach(f => f(t));
  const w = host.clientWidth, h = host.clientHeight;
  if (build) {
    const p = mine(); if (p) { const f = Math.tan(camera.fov * Math.PI / 360), need = PLOT * 0.62 / f / Math.min(1, camera.aspect * 0.95) * (h / Math.max(200, h - 190)); eye.set(p.x, need * 0.94, p.z + need * 0.42); look.set(p.x, 0, p.z + 2.2); }
  } else {
    look.set(pos.x, 1.7, pos.z); eye.set(pos.x + Math.sin(yaw) * Math.cos(pitch) * dist, 1.7 + Math.sin(pitch) * dist, pos.z + Math.cos(yaw) * Math.cos(pitch) * dist);
  }
  camera.position.copy(eye); camera.lookAt(look);
  sun.position.set(look.x - 24, 44, look.z + 26); sun.target.position.set(look.x, 0, look.z); sun.target.updateMatrixWorld();
  near = null; if (!build) { let m = 3.6; people.forEach(p => { const d = Math.hypot(p.x - pos.x, p.z - pos.z); if (d < m) { m = d; near = p; } }); }
  ui.visit.hidden = !near; ui.say.hidden = !near;
  if (near) {
    const b = near.nick + "의 땅 보기"; if (ui.visit.textContent !== b) { ui.visit.textContent = b; ui.say.textContent = "Hi, I'm " + near.nick + ". Welcome to my land!"; }
    v3.set(near.x, 1.8, near.z).project(camera); ui.say.hidden = v3.z > 1; ui.say.style.left = clamp((v3.x + 1) / 2 * w, 170, w - 170) + "px"; ui.say.style.top = (1 - v3.y) / 2 * h + "px";
  }
  moveMark();
  renderer.render(scene, camera);
}
function frame(now) { if (!running) return; raf = requestAnimationFrame(frame); const dt = Math.min(0.06, (now - last) / 1000); last = now; draw(now / 1000, dt); }
function resize() { if (!built || !host.clientWidth) return; const w = host.clientWidth, h = host.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 60 : 48; camera.updateProjectionMatrix(); }

window.EreverseVillage = {
  /* callbacks: exit(), village(id), pick(no), tool(k), tile(r,c) */
  mount(callbacks) {
    if (built) return true;
    cb = callbacks;
    try { renderer = new THREE.WebGLRenderer({ antialias: true }); } catch (e) { return false; }
    css(); host = document.createElement("div"); host.className = "vhost"; host.hidden = true; document.body.appendChild(host);
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.domElement.setAttribute("aria-label", "걸어 다니는 반별 마을"); host.appendChild(renderer.domElement);
    scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xcdeaf5, 90, 300); camera = new THREE.PerspectiveCamera(48, 1, 0.2, 500);
    const c = document.createElement("canvas"); c.width = 2; c.height = 256; const x = c.getContext("2d"), g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, "#6fbbe8"); g.addColorStop(0.55, "#cdeaf5"); g.addColorStop(1, "#f4f1dc"); x.fillStyle = g; x.fillRect(0, 0, 2, 256); scene.background = new THREE.CanvasTexture(c);
    scene.add(new THREE.HemisphereLight(0xeaf6ff, 0x8a9a6a, 0.6)); sun = new THREE.DirectionalLight(0xfff0d0, 0.52); sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05; Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 130 }); scene.add(sun, sun.target);
    built = true; makeUI(); new ResizeObserver(resize).observe(host);
    return true;
  },
  setData,
  start() { if (!built || running) return; running = true; host.hidden = false; document.body.classList.add("in-village"); resize(); last = performance.now(); raf = requestAnimationFrame(frame); },
  stop() { if (!running) return; running = false; cancelAnimationFrame(raf); setBuild(false); host.hidden = true; document.body.classList.remove("in-village"); },
  toast,
  /* 시험용 */
  _t: { pos, pause() { running = false; cancelAnimationFrame(raf); }, draw(t, dt) { draw(t || 0, dt || 0.016); }, view(y, p, d) { yaw = y; pitch = p; dist = d; }, get stage() { return stage; }, get info() { return renderer.info.render; }, get building() { return build; } }
};
})();
