/* eReverse 광장 마을: 학생들 집이 있는 들판과 따로 떨어진, 길·상점·공공기관·학교·정류장·공원·하천이 갖춰진 완성된 마을.
   높이 규칙(mod)과 배치 정보는 THREE 없이도 쓸 수 있고, build()가 THREE 로 3D 마을을 만든다. */
var EreverseTown = (function () {
"use strict";
const TX = 40, TZ = -17, TH = 1.7, FLAT = 42, HOME_KEEP = 54;   // 마을 중심(월드), 바닥 높이, 평평한 반지름, 학생 집터 금지 반지름
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const streamX = lz => 31 + 2 * Math.sin(lz * 0.12);
const W = (lx, lz) => [TX + lx, TZ + lz];

/* 지형: 마을 터를 평평하게 고르고 하천(동쪽)과 연못을 판다. 월드 좌표 → 높이 */
function mod(x, z, h) {
  const lx = x - TX, lz = z - TZ, d = Math.hypot(lx, lz);
  if (d > 62) return h;
  const k = 1 - smooth(FLAT, 58, d); h = h + (TH - h) * k;
  const kk = 1 - smooth(40, 52, d);
  if (kk > 0) {
    let c = (1 - smooth(2.0, 4.8, Math.abs(lx - streamX(lz)))) * (1 - smooth(34, 46, Math.abs(lz)));
    c = Math.max(c, 1 - smooth(4, 7, Math.hypot(lx - 31, lz + 40)), 1 - smooth(4, 7, Math.hypot(lx - 31, lz - 44)));
    if (c > 0) h = h * (1 - c * kk) + (-0.75) * c * kk;
  }
  return h;
}
function inTown(x, z, r) { return Math.hypot(x - TX, z - TZ) < (r || FLAT + 4); }

/* 다리 (월드 좌표): 높이를 데크로 올려 걸어서 건널 수 있게 한다 */
const BRIDGES = [
  { x: TX + 31, z: TZ + 0, len: 11, wid: 8, deck: TH + 0.15 },
  { x: TX + 31, z: TZ - 22, len: 9, wid: 3.4, deck: TH + 0.15 },
  { x: TX + 31, z: TZ + 25, len: 11, wid: 4.5, deck: TH + 0.15 }
];
function deckAt(x, z) {
  for (const b of BRIDGES) { const k = (1 - smooth(b.len / 2 - 1.5, b.len / 2, Math.abs(x - b.x))) * (1 - smooth(b.wid / 2 - 0.4, b.wid / 2, Math.abs(z - b.z))); if (k > 0) return { k, y: b.deck }; }
  return null;
}

/* 건물 배치 (마을 중심 기준 로컬 좌표, face: 문이 향하는 쪽) */
const SHOP = [0xff8a65, 0x4fc3f7, 0xf06292, 0x81c784, 0xffd54f, 0xba68c8];
const BUILDINGS = [
  // 상점가 (남쪽 큰길)
  { name: "빵집", icon: "🥐", x: -12, z: 20, w: 5.5, d: 8, h: 5.5, wall: 0xffe0b2, roof: 0xc0763a, face: "+x", aw: SHOP[0], kind: "shop" },
  { name: "편의점", icon: "🏪", x: -12, z: 30, w: 5.5, d: 8, h: 5.5, wall: 0xeaf4ff, roof: 0x3d7fd1, face: "+x", aw: SHOP[1], kind: "shop" },
  { name: "꽃집", icon: "💐", x: -12, z: 40, w: 5.5, d: 8, h: 5.5, wall: 0xffe3ec, roof: 0xd6638a, face: "+x", aw: SHOP[2], kind: "shop" },
  { name: "문구점", icon: "✏️", x: 12, z: 20, w: 5.5, d: 8, h: 5.5, wall: 0xe6f4d8, roof: 0x4f9f5f, face: "-x", aw: SHOP[3], kind: "shop" },
  { name: "카페", icon: "☕", x: 12, z: 30, w: 5.5, d: 8, h: 5.5, wall: 0xf1e1cf, roof: 0x7a4b2a, face: "-x", aw: SHOP[4], kind: "shop" },
  { name: "서점", icon: "📚", x: 12, z: 40, w: 5.5, d: 8, h: 5.5, wall: 0xe8defc, roof: 0x6f55b8, face: "-x", aw: SHOP[5], kind: "shop" },
  // 공공기관
  { name: "시청", icon: "🏛", x: 0, z: -36, w: 24, d: 10, h: 9, wall: 0xf3efe3, roof: 0x5c6f8a, face: "+z", kind: "hall" },
  { name: "주민센터", icon: "🏢", x: -14, z: -21, w: 8, d: 10, h: 6.5, wall: 0xf6e7c8, roof: 0xa2593a, face: "+x", kind: "plain" },
  { name: "병원", icon: "🏥", x: -20, z: -12, w: 12, d: 9, h: 8, wall: 0xffffff, roof: 0xe05252, face: "+z", kind: "hospital" },
  { name: "소방서", icon: "🚒", x: -33, z: -12, w: 11, d: 9, h: 7, wall: 0xf2d6d0, roof: 0xc94a3d, face: "+z", kind: "fire" },
  { name: "도서관", icon: "📖", x: 19, z: -12, w: 12, d: 9, h: 7.5, wall: 0xf0e6d2, roof: 0x7a5a3a, face: "+z", kind: "library" },
  { name: "우체국", icon: "✉️", x: 18, z: 12, w: 9, d: 8, h: 6, wall: 0xfff0d0, roof: 0xe0553d, face: "-z", kind: "post" },
  { name: "마트", icon: "🛒", x: -25, z: 12, w: 11, d: 8, h: 6, wall: 0xe9f3df, roof: 0x3f9a5c, face: "-z", aw: 0x4caf50, kind: "shop" },
  { name: "학교", icon: "🏫", x: -29, z: 21, w: 18, d: 10, h: 9.5, wall: 0xf3d98b, roof: 0xb34a33, face: "+z", kind: "school" }
];
const POIS = [
  { key: "plaza", name: "광장", icon: "⛲", x: 0, z: 0 },
  { key: "hall", name: "시청", icon: "🏛", x: 0, z: -28 },
  { key: "school", name: "학교", icon: "🏫", x: -28, z: 34 },
  { key: "shops", name: "상점가", icon: "🛍", x: 0, z: 26 },
  { key: "bus", name: "정류장", icon: "🚌", x: 8, z: 18 },
  { key: "park", name: "공원", icon: "🌳", x: 18, z: -23 },
  { key: "stream", name: "하천", icon: "🏞", x: 28, z: 6 },
  { key: "library", name: "도서관", icon: "📖", x: 19, z: -6 },
  { key: "market", name: "시장", icon: "🧺", x: 8.5, z: 8.5 }
];
function footprint(b) { const sw = b.face === "+x" || b.face === "-x"; return { x: b.x, z: b.z, hw: (sw ? b.d : b.w) / 2, hd: (sw ? b.w : b.d) / 2 }; }
const OBST = BUILDINGS.map(footprint).concat([{ x: 8.5, z: -8.5, hw: 5.2, hd: 5.2 }, { x: -8.5, z: -8.5, hw: 1.6, hd: 1.6 }, { x: 18, z: -22, hw: 4.2, hd: 3.4 }, { x: 22, z: -27, hw: 2.6, hd: 2.6 }]);
function blocked(wx, wz) {
  const lx = wx - TX, lz = wz - TZ;
  for (const o of OBST) if (Math.abs(lx - o.x) < o.hw + 0.5 && Math.abs(lz - o.z) < o.hd + 0.5) return true;
  return false;
}
/* 지도에 그릴 도로와 구역 (로컬) */
const ROADS = [[-4, -30, 4, 40], [-40, -4, 40, 4]].map(r => [r[0], r[1], r[2], r[3]]);
const ZONES = [{ c: "#e9dcbf", r: [-13, -13, 13, 13] }, { c: "#a6e08a", r: [8, -30, 28, -15] }, { c: "#c98b5e", r: [-38, 30, -18, 39] }, ...[[-19.2, 4, -16.4, 42], [-19.2, 23.2, -4, 26.8], [-19.2, 33.2, -4, 36.8], [4, 23.2, 36, 26.8], [4, 33.2, 18, 36.8]].map(r => ({ c: "#d9a85c", r }))];

/* 마감 손질: 둥근 것은 매끈하게, 벽·길·지붕에는 옅은 질감을 입힌다 */
function grain(THREE, kind, rx, ry) {
  const cv = document.createElement("canvas"); cv.width = cv.height = 128; const x = cv.getContext("2d");
  let a = 7; const r = () => (a = (a * 16807) % 2147483647) / 2147483647;
  x.fillStyle = "#fafafa"; x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 1400; i++) { const v = 208 + Math.floor(r() * 48); x.fillStyle = "rgb(" + v + "," + v + "," + v + ")"; x.fillRect(r() * 128, r() * 128, 1 + r() * 2, 1 + r() * 2); }
  if (kind === "brick") { x.fillStyle = "rgba(0,0,0,.08)"; for (let y = 0; y < 128; y += 16) { x.fillRect(0, y, 128, 1.5); for (let i = (y / 16 % 2) * 16; i < 128; i += 32) x.fillRect(i, y, 1.5, 16); } }
  if (kind === "tile") { x.fillStyle = "rgba(0,0,0,.16)"; for (let y = 0; y < 128; y += 16) x.fillRect(0, y, 128, 3); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; return t;
}
function refine(THREE, root) {
  const geos = {}, mats = {};
  root.traverse(o => {
    if (!o.isMesh) return;
    const g = o.geometry, q = g.parameters || {}; let smooth = false;
    const key = g.uuid;
    if (g.type === "SphereGeometry") { geos[key] = geos[key] || new THREE.SphereGeometry(q.radius, 24, 18); smooth = true; }
    else if (g.type === "CylinderGeometry" && q.radialSegments >= 6) { geos[key] = geos[key] || new THREE.CylinderGeometry(q.radiusTop, q.radiusBottom, q.height, Math.max(28, q.radialSegments)); smooth = true; }
    else if (g.type === "ConeGeometry" && q.radialSegments >= 7) { geos[key] = geos[key] || new THREE.ConeGeometry(q.radius, q.height, 28, 1, q.openEnded); smooth = true; }
    else if (g.type === "IcosahedronGeometry") { geos[key] = geos[key] || new THREE.IcosahedronGeometry(q.radius, 2); smooth = true; }
    if (geos[key]) o.geometry = geos[key];
    let kind = null, rx = 1, ry = 1;
    if (g.type === "BoxGeometry") {
      if (q.height <= 0.2 && q.width > 3 && q.depth > 3) { kind = "plain"; rx = Math.round(q.width / 4); ry = Math.round(q.depth / 4); }
      else if (q.height >= 4 && q.width >= 5) { kind = "brick"; rx = Math.round(q.width / 3); ry = Math.round(q.height / 3); }
    } else if (g.type === "CylinderGeometry" && q.radialSegments === 3) { kind = "tile"; rx = 4; ry = 3; }
    const m = o.material;
    if (!smooth && !kind) return;
    if (!m || m.transparent || m.map) return;
    const mk = m.uuid + "|" + smooth + "|" + kind + "|" + rx + "|" + ry;
    if (!mats[mk]) { const c = m.clone(); if (smooth) c.flatShading = false; if (kind) c.map = grain(THREE, kind, Math.max(1, rx), Math.max(1, ry)); mats[mk] = c; }
    o.material = mats[mk];
  });
}

/* ---------- 사람 · 꽃 · 먹거리: 작은 도형을 색칠해 한 덩어리로 합친다 ---------- */
function kit(THREE, Mo) {
  const U = {
    ball: new THREE.SphereGeometry(1, 12, 9), dot: new THREE.SphereGeometry(1, 7, 5), box: new THREE.BoxGeometry(1, 1, 1),
    cyl: new THREE.CylinderGeometry(1, 1, 1, 10), taper: new THREE.CylinderGeometry(0.72, 1, 1, 14), pot: new THREE.CylinderGeometry(1, 0.84, 1, 24),
    cap: new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), ring: new THREE.TorusGeometry(1, 0.09, 6, 28),
    smile: new THREE.TorusGeometry(1, 0.2, 5, 12, Math.PI), banana: new THREE.TorusGeometry(1, 0.2, 7, 10, Math.PI * 0.75)
  };
  const v = new THREE.Vector3(), sc = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler();
  /* P(도형, 색, x, y, z, 크기x, y, z, 회전x, y, z) */
  const P = (g, col, x, y, z, sx, sy, sz, rx, ry, rz) => [U[g], col, new THREE.Matrix4().compose(v.set(x, y, z), q.setFromEuler(e.set(rx || 0, ry || 0, rz || 0)), sc.set(sx, sy == null ? sx : sy, sz == null ? sx : sz))];
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 });
  const mesh = (list, parent, x, y, z) => { const m = new THREE.Mesh(Mo.merge(list), mat); m.position.set(x || 0, y || 0, z || 0); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };

  /* 사람: 눈·코·입·눈썹·귀·머리카락이 있고 팔다리를 흔든다. 앞은 +z */
  const SKIN = [0xf5cfa0, 0xe8b488, 0xd09a6c, 0xf7d9b5], HAIR = [0x1f1a17, 0x3b2418, 0x6b4226, 0x15131a, 0x8a5a2b];
  const CLOTH = [0xe57373, 0x64b5f6, 0x81c784, 0xffd54f, 0xba68c8, 0xff8a65, 0x4db6ac, 0xf06292], PANTS = [0x37474f, 0x3f51b5, 0x6d4c41, 0x546e7a];
  function person(i, parent, apron) {
    const skin = SKIN[i % 4], hair = HAIR[(i * 3) % 5], top = CLOTH[i % 8], pants = PANTS[i % 4], style = i % 5, H = 1.63;
    const g = new THREE.Group(); parent.add(g);
    const L = [
      P("taper", top, 0, 1.04, 0, 0.27, 0.6, 0.2), P("ball", top, 0, 1.3, 0, 0.27, 0.11, 0.17), P("cyl", pants, 0, 0.75, 0, 0.26, 0.1, 0.19),
      P("cyl", skin, 0, 1.39, 0, 0.08, 0.1, 0.08), P("ball", skin, 0, H, 0, 0.27, 0.28, 0.265),
      P("dot", skin, -0.265, H - 0.01, 0, 0.045, 0.065, 0.04), P("dot", skin, 0.265, H - 0.01, 0, 0.045, 0.065, 0.04),
      P("dot", skin, 0, H - 0.035, 0.265, 0.035, 0.052, 0.045), P("smile", 0xb8433f, 0, H - 0.09, 0.25, 0.06, 0.045, 0.05, 0, 0, Math.PI)
    ];
    [-1, 1].forEach(s => L.push(
      P("dot", 0xffffff, s * 0.095, H + 0.03, 0.245, 0.055, 0.042, 0.022), P("dot", 0x2b1c14, s * 0.093, H + 0.028, 0.265, 0.027, 0.031, 0.012),
      P("dot", 0xffffff, s * 0.093 + 0.01, H + 0.04, 0.277, 0.008), P("box", hair, s * 0.098, H + 0.098, 0.246, 0.095, 0.018, 0.02, 0, 0, -s * 0.1),
      P("dot", 0xf29a8e, s * 0.155, H - 0.055, 0.215, 0.045, 0.028, 0.015)));
    L.push(P("cap", hair, 0, H + 0.015, -0.005, 0.292, 0.3, 0.29, -0.45));
    [-2, -1, 0, 1, 2].forEach(k => L.push(P("dot", hair, k * 0.075, H + 0.19 - Math.abs(k) * 0.018, 0.2 - Math.abs(k) * 0.012, 0.07, 0.05, 0.055)));
    if (style === 1) L.push(P("ball", hair, 0, H - 0.06, -0.09, 0.305, 0.28, 0.22), P("dot", hair, -0.265, H - 0.08, 0.03, 0.065, 0.18, 0.11), P("dot", hair, 0.265, H - 0.08, 0.03, 0.065, 0.18, 0.11));
    else if (style === 3) L.push(P("ball", hair, 0, H - 0.21, -0.14, 0.29, 0.45, 0.16));
    else L.push(P("ball", hair, 0, H - 0.005, -0.085, 0.278, 0.235, 0.21));
    if (style === 2) L.push(P("dot", 0xff5c8a, 0, H + 0.06, -0.3, 0.07), P("ball", hair, 0, H - 0.14, -0.36, 0.1, 0.25, 0.09, 0.32));
    if (style === 4) L.push(P("ball", hair, 0, H + 0.3, -0.07, 0.13, 0.115, 0.13));
    if (apron) L.push(P("box", 0xfaf6ec, 0, 0.94, 0.212, 0.34, 0.48, 0.02));
    mesh(L, g);
    const arms = [-1, 1].map(s => mesh([P("cyl", top, 0, -0.14, 0, 0.078, 0.3, 0.078), P("ball", top, 0, 0, 0, 0.09), P("cyl", skin, 0, -0.4, 0, 0.058, 0.24, 0.058), P("ball", skin, 0, -0.55, 0, 0.072, 0.082, 0.072)], g, s * 0.33, 1.28, 0));
    const legs = [-1, 1].map(s => mesh([P("cyl", pants, 0, -0.33, 0, 0.1, 0.66, 0.1), P("ball", 0x3a2a22, 0, -0.69, 0.06, 0.11, 0.07, 0.17)], g, s * 0.13, 0.76, 0));
    arms[0].rotation.z = -0.1; arms[1].rotation.z = 0.1;
    return { g, arms, legs };
  }

  /* 꽃 한 송이: 줄기·잎·꽃잎·꽃술. kind 0 데이지 1 튤립 2 장미 */
  function flower(L, x, y, z, col, kind, h, turn) {
    L.push(P("cyl", 0x3f8f3a, x, y + h / 2, z, 0.022, h, 0.022));
    [-1, 1].forEach(s => L.push(P("dot", 0x4caf50, x + Math.cos(turn) * s * 0.09, y + h * 0.35, z + Math.sin(turn) * s * 0.09, 0.1, 0.022, 0.05, 0, -turn, s * 0.5)));
    const t = y + h;
    if (kind === 1) { for (let k = 0; k < 3; k++) { const a = turn + k * 2.094; L.push(P("dot", col, x + Math.cos(a) * 0.045, t + 0.07, z + Math.sin(a) * 0.045, 0.068, 0.125, 0.068, Math.sin(a) * 0.22, 0, -Math.cos(a) * 0.22)); } }
    else if (kind === 2) { L.push(P("dot", col, x, t + 0.04, z, 0.085, 0.08, 0.085)); for (let k = 0; k < 5; k++) { const a = turn + k * 1.257; L.push(P("dot", col, x + Math.cos(a) * 0.085, t + 0.01, z + Math.sin(a) * 0.085, 0.075, 0.045, 0.075, Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5)); } }
    else { for (let k = 0; k < 7; k++) { const a = turn + k * 0.898; L.push(P("dot", col, x + Math.cos(a) * 0.095, t + 0.015, z + Math.sin(a) * 0.095, 0.082, 0.022, 0.042, 0, -a, 0.18)); } L.push(P("dot", 0xffc928, x, t + 0.035, z, 0.055, 0.042, 0.055)); }
  }
  /* 둥근 화분 */
  function planter(parent, x, z, cols) {
    const L = [P("pot", 0x9b6a50, 0, 0.3, 0, 1, 0.56, 1), P("ring", 0xb98466, 0, 0.58, 0, 0.97, 0.97, 0.97, Math.PI / 2), P("cyl", 0x4a2f1f, 0, 0.57, 0, 0.9, 0.04, 0.9)];
    for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 0.82 * Math.sqrt((i + 0.5) / 26); flower(L, Math.cos(a) * r, 0.56, Math.sin(a) * r, cols[i % cols.length], i % 3, 0.24 + (i % 5) * 0.055, a * 1.7); }
    for (let i = 0; i < 18; i++) { const a = i * 0.349; L.push(P("dot", i % 2 ? 0x3f9b46 : 0x58b556, Math.cos(a) * 0.78, 0.66, Math.sin(a) * 0.78, 0.17, 0.09, 0.14, 0, -a, 0)); }
    mesh(L, parent, x, 0, z);
  }
  /* 네모 꽃밭 */
  function bed(parent, x, z, col) {
    const L = [P("box", 0x8d6e63, 0, 0.18, 0, 2, 0.34, 1.2), P("box", 0x4a2f1f, 0, 0.36, 0, 1.84, 0.04, 1.04)];
    for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) { const n = i * 3 + j; flower(L, -0.75 + i * 0.3 + (j % 2) * 0.08, 0.36, -0.34 + j * 0.34, n % 4 === 3 ? 0xffffff : col, (n + Math.round(x)) % 3 === 0 ? 1 : n % 2 ? 0 : 2, 0.2 + (n % 4) * 0.05, n * 1.9); L.push(P("dot", 0x4a9e48, -0.75 + i * 0.3, 0.42, -0.2 + j * 0.3, 0.16, 0.07, 0.13)); }
    mesh(L, parent, x, 0.1, z);
  }

  /* 시장 가판: 과일 가게(kind "fruit") 또는 떡 가게(kind "tteok"). 앞은 +z */
  function stall(parent, kind, awning, n) {
    const L = [P("box", 0xb98a52, 0, 0.45, 0.1, 3, 0.9, 1.6), P("box", 0x8a6a45, 0, 0.93, 0.1, 3.1, 0.08, 1.7)];
    [-1.45, 1.45].forEach(x => [-0.8, 0.95].forEach(z => L.push(P("cyl", 0x8a6a45, x, 1.35, z, 0.06, 2.7, 0.06))));
    for (let i = 0; i < 8; i++) { const x = -1.47 + i * 0.42, c = i % 2 ? 0xffffff : awning; L.push(P("box", c, x, 2.74, 0.08, 0.42, 0.08, 2.3, 0.16), P("dot", c, x, 2.53, 1.22, 0.21, 0.15, 0.04)); }
    [-1.0, 0, 1.0].forEach((tx, k) => {
      const tilt = 0.2, at = (dx, dz, up) => [tx + dx, 1.08 + (up || 0) - dz * Math.sin(tilt), 0.3 + dz * Math.cos(tilt)];
      L.push(P("box", kind === "fruit" ? 0x9c6b3f : 0xe9dcc0, tx, 1.02, 0.3, 0.92, 0.05, 1.1, tilt), P("box", 0x6b4a2c, tx, 0.98, 0.88, 0.94, 0.13, 0.05));
      const put = (g, col, dx, dz, up, sx, sy, sz, rx, ry, rz) => { const p = at(dx, dz, up); L.push(P(g, col, p[0], p[1], p[2], sx, sy, sz, rx, ry, rz)); };
      const grid = (nx, nz, sx, sz, f) => { for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) f((i - (nx - 1) / 2) * sx, (j - (nz - 1) / 2) * sz, i * nz + j); };
      const item = (n + k) % 3;
      if (kind === "fruit" && item === 0) {          // 사과와 귤 더미
        const col = k === 0 ? 0xd7262f : 0xff9418;
        grid(4, 4, 0.2, 0.23, (x, z) => put("ball", col, x, z, 0.08, 0.105));
        grid(3, 3, 0.2, 0.23, (x, z) => { put("ball", col, x, z, 0.23, 0.105); put("cyl", 0x5b3a1e, x, z, 0.34, 0.012, 0.06, 0.012); });
      } else if (kind === "fruit" && item === 1) {   // 바나나와 수박
        grid(3, 1, 0.3, 0, (x, z, i) => { for (let b = 0; b < 3; b++) put("banana", 0xffd93b, x - 0.07 + b * 0.07, -0.22, 0.09 + b * 0.012, 0.2, 0.2, 0.2, -Math.PI / 2, 0, 0.3); put("dot", 0x6b4a1e, x, -0.42, 0.09, 0.04); });
        put("ball", 0x2e7d32, -0.16, 0.25, 0.2, 0.25, 0.23, 0.25); put("ball", 0x388e3c, 0.24, 0.28, 0.17, 0.21, 0.19, 0.21);
        for (let s = 0; s < 6; s++) put("ring", 0x14461b, -0.16, 0.25, 0.2, 0.243, 0.223, 0.243, 0, s * 0.52, 0);
      } else if (kind === "fruit") {                  // 포도와 딸기
        [[-0.2, -0.25], [0.2, -0.2]].forEach(c => { for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 0.16 * (1 - i / 20); put("dot", i % 2 ? 0x6a2c91 : 0x7e3fb0, c[0] + Math.cos(a) * r, c[1] + i * 0.016, 0.07 + (i % 3) * 0.045, 0.068); } put("dot", 0x3f9b46, c[0], c[1] - 0.14, 0.14, 0.09, 0.02, 0.07); });
        grid(5, 3, 0.16, 0.14, (x, z) => { put("dot", 0xe8243c, x, z + 0.28, 0.08, 0.062, 0.075, 0.062); put("dot", 0x2e8b3a, x, z + 0.28, 0.155, 0.04, 0.016, 0.04); });
      } else if (item === 0) {                        // 송편
        grid(3, 4, 0.26, 0.23, (x, z, i) => put("ball", [0xfdfaf0, 0x9ccc65, 0xf6a5c0][i % 3], x, z, 0.08, 0.115, 0.065, 0.075, 0, (i % 3 - 1) * 0.3, 0));
        grid(2, 2, 0.26, 0.25, (x, z, i) => put("ball", [0xf6a5c0, 0xfdfaf0, 0x9ccc65][i % 3], x, z, 0.18, 0.115, 0.065, 0.075, 0, 0.6, 0));
      } else if (item === 1) {                        // 인절미와 꿀떡
        grid(4, 3, 0.19, 0.19, (x, z, i) => put("box", i % 2 ? 0xd9a94e : 0xe6bd66, x, z - 0.18, 0.085, 0.15, 0.11, 0.14, 0, (i % 3) * 0.18, 0));
        grid(5, 2, 0.16, 0.16, (x, z, i) => put("ball", [0xfdfaf0, 0xf6a5c0, 0x9ccc65, 0xffe082][i % 4], x, z + 0.36, 0.07, 0.072, 0.055, 0.072));
      } else {                                        // 무지개떡과 가래떡
        grid(3, 2, 0.28, 0.26, (x, z) => [0xf48fb1, 0xfdfaf0, 0xaed581].forEach((c, h) => put("box", c, x, z - 0.22, 0.06 + h * 0.065, 0.23, 0.062, 0.21)));
        for (let i = 0; i < 6; i++) { put("cyl", 0xfbf8ee, 0, 0.12 + i * 0.075, 0.07, 0.033, 0.72, 0.033, 0, 0, Math.PI / 2); }
      }
    });
    mesh(L, parent);
    const s = person(n * 3 + 2, parent, true); s.g.position.set(0, 0, -1.05); s.arms.forEach(a => { a.rotation.x = -0.45; });
    const sp = Mo.nameSprite(kind === "fruit" ? "🍎 과일" : "🍡 떡", 2.6, 0.65); sp.position.set(0, 3.35, 0.6); parent.add(sp);
  }

  /* 분수: 넓은 수반과 2단 물받이, 솟고 흘러내리는 물줄기 */
  function fountain(parent, upd) {
    const stone = new THREE.MeshStandardMaterial({ color: 0xd9d4c8, roughness: 0.65, metalness: 0, side: THREE.DoubleSide, flatShading: true });
    const lathe = pts => { const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), 48), stone); m.castShadow = true; m.receiveShadow = true; parent.add(m); };
    lathe([[4.15, 0], [4.65, 0], [4.55, 0.2], [4.55, 0.72], [4.85, 0.86], [4.85, 1.02], [4.3, 1.02], [4.15, 0.9], [4.15, 0.2]]);
    lathe([[1.2, 0.2], [0.75, 0.6], [0.42, 1.1], [0.4, 2.0], [0.9, 2.3], [2.05, 2.52], [2.22, 2.76], [1.98, 2.78], [1.6, 2.62], [0.36, 2.55], [0.3, 2.9], [0.27, 3.55], [0.65, 3.82], [1.14, 3.98], [1.18, 4.16], [0.98, 4.17], [0.7, 4.05], [0.17, 4.02], [0.17, 4.55], [0.3, 4.68], [0.01, 4.95]]);
    const cv = document.createElement("canvas"); cv.width = cv.height = 128; const x = cv.getContext("2d");
    x.fillStyle = "#58b7e6"; x.fillRect(0, 0, 128, 128); x.lineWidth = 2;
    for (let i = 0; i < 46; i++) { const a = (i * 53) % 128, b = (i * 89) % 128; x.strokeStyle = "rgba(235,250,255," + (0.25 + (i % 4) * 0.12) + ")"; x.beginPath(); x.arc(a, b, 3 + (i % 7), 0.2, 2.6); x.stroke(); }
    const tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(3, 3);
    const water = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.15, metalness: 0.05, emissive: 0x1d6f9c, emissiveIntensity: 0.35, transparent: true, opacity: 0.88 });
    [[4.15, 0.74], [1.9, 2.68], [1.0, 4.09]].forEach(w => { const m = new THREE.Mesh(new THREE.CircleGeometry(w[0], 40), water); m.rotation.x = -Math.PI / 2; m.position.y = w[1]; parent.add(m); });
    /* 물줄기: [시작 반지름, 높이, 바깥 속도, 위 속도, 도착 높이, 갈래 수, 갈래당 물방울] */
    const S = [[0.05, 4.9, 0.75, 3.6, 4.1, 10, 26], [1.15, 4.15, 0.85, 0.5, 2.7, 18, 16], [2.2, 2.75, 1.25, 0.7, 0.75, 24, 20], [4.1, 1.05, -1.5, 4.6, 0.75, 10, 34]];
    const drops = [];
    S.forEach((s, si) => { const T = (s[3] + Math.sqrt(s[3] * s[3] + 19.6 * (s[1] - s[4]))) / 9.8; for (let k = 0; k < s[5]; k++) { const a = (k + si * 0.37) / s[5] * Math.PI * 2; for (let i = 0; i < s[6]; i++) drops.push({ s, T, cos: Math.cos(a), sin: Math.sin(a), off: (i + (k % 3) * 0.33) / s[6], j: ((i * 37 + k * 11) % 13 - 6) * 0.006 }); } });
    const pos = new Float32Array(drops.length * 3), geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const dc = document.createElement("canvas"); dc.width = dc.height = 32; const d = dc.getContext("2d"), gr = d.createRadialGradient(16, 16, 1, 16, 16, 15);
    gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.6, "rgba(215,242,255,.85)"); gr.addColorStop(1, "rgba(190,230,255,0)"); d.fillStyle = gr; d.fillRect(0, 0, 32, 32);
    const spray = new THREE.Points(geo, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(dc), size: 0.2, transparent: true, depthWrite: false })); spray.frustumCulled = false; parent.add(spray);
    const flow = t => {
      drops.forEach((p, i) => { const u = ((t / p.T + p.off) % 1) * p.T, r = p.s[0] + p.s[2] * u; pos[i * 3] = p.cos * r - p.sin * p.j; pos[i * 3 + 1] = p.s[1] + p.s[3] * u - 4.9 * u * u; pos[i * 3 + 2] = p.sin * r + p.cos * p.j; });
      geo.attributes.position.needsUpdate = true; tex.offset.set(Math.sin(t * 0.5) * 0.05, t * 0.06);
    };
    flow(0.4); upd.push(flow);
  }
  /* ---------- 탈것: 옆모습을 그려 둥글게 밀어낸 차체 + 유리·바퀴·전조등 (앞은 +z) ---------- */
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.12 });
  const shine = (list, parent) => { const m = new THREE.Mesh(Mo.merge(list), paint); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
  const GLASS = 0x2f4a60, TRIM = 0x2b2f33, CHROME = 0xcfd5da;
  /* 옆모습(draw: u=앞뒤, v=높이)을 폭 w 만큼 밀어낸다 */
  function side(col, w, draw, b) {
    const sh = new THREE.Shape(); draw(sh);
    const g = new THREE.ExtrudeGeometry(sh, { depth: w - b * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 4, curveSegments: 14 });
    g.rotateY(-Math.PI / 2); g.translate((w - b * 2) / 2, 0, 0); return [g, col, null];
  }
  /* 바퀴 자리를 둥글게 판 아랫부분 */
  const under = (sh, rear, front, axles, y, r) => { sh.lineTo(rear, y); axles.forEach(z => { sh.lineTo(z - r, y); sh.absarc(z, y, r, Math.PI, 0, true); }); sh.lineTo(front, y); };
  function wheel(L, x, y, z, r) {
    const out = Math.sign(x), Z = Math.PI / 2;
    L.push(P("cyl", 0x17181a, x, y, z, r * 0.95, 0.34, r * 0.95, 0, 0, Z), P("ring", 0x17181a, x + out * 0.15, y, z, r * 0.9, r * 0.9, r * 1.1, 0, Z),
      P("cyl", CHROME, x + out * 0.175, y, z, r * 0.62, 0.02, r * 0.62, 0, 0, Z), P("ball", CHROME, x + out * 0.19, y, z, 0.045, r * 0.18, r * 0.18));
    for (let k = 0; k < 5; k++) { const a = k * 1.2566; L.push(P("box", 0x6d757d, x + out * 0.188, y + Math.cos(a) * r * 0.36, z + Math.sin(a) * r * 0.36, 0.012, r * 0.42, r * 0.11, a)); }
  }
  function lamps(L, w, y, front, rear) {
    [-1, 1].forEach(s => L.push(P("ball", CHROME, s * w, y, front - 0.02, 0.23, 0.15, 0.07), P("ball", 0xfff7cf, s * w, y, front + 0.02, 0.18, 0.11, 0.08),
      P("ball", 0xffa726, s * (w + 0.24), y - 0.05, front - 0.04, 0.07, 0.07, 0.06), P("box", 0xc62828, s * w, y + 0.02, rear, 0.32, 0.18, 0.08)));
    L.push(P("box", 0xffffff, 0, y - 0.24, front + 0.14, 0.62, 0.17, 0.03), P("box", 0xffffff, 0, y - 0.1, rear - 0.04, 0.62, 0.17, 0.03));
  }
  function car(parent, col) {
    const L = [
      side(col, 2, sh => { sh.moveTo(-2.05, 0.6); under(sh, -1.98, 1.95, [-1.3, 1.3], 0.44, 0.52); sh.quadraticCurveTo(2.12, 0.5, 2.08, 0.75); sh.quadraticCurveTo(2.04, 0.98, 1.7, 1.02); sh.lineTo(0.95, 1.16); sh.lineTo(-1.75, 1.2); sh.quadraticCurveTo(-2.1, 1.14, -2.05, 0.6); }, 0.09),
      side(GLASS, 1.76, sh => { sh.moveTo(-1.62, 1.18); sh.quadraticCurveTo(-1.4, 1.82, -0.95, 1.86); sh.lineTo(0.22, 1.86); sh.quadraticCurveTo(0.5, 1.84, 1.02, 1.18); sh.lineTo(-1.62, 1.18); }, 0.05),
      side(col, 1.78, sh => { sh.moveTo(-1.24, 1.82); sh.quadraticCurveTo(-0.4, 2.02, 0.42, 1.82); sh.lineTo(-1.24, 1.82); }, 0.06),
      P("box", TRIM, 0, 0.5, 2.06, 1.9, 0.22, 0.22), P("box", TRIM, 0, 0.5, -2.04, 1.9, 0.22, 0.2), P("box", TRIM, 0, 0.74, 2.15, 0.72, 0.2, 0.05)
    ];
    for (let k = -1; k <= 1; k++) L.push(P("box", CHROME, 0, 0.74 + k * 0.06, 2.185, 0.66, 0.018, 0.012));
    [-1, 1].forEach(s => {
      L.push(P("box", col, s * 0.885, 1.5, -0.3, 0.04, 0.68, 0.11), P("box", col, s * 0.885, 1.5, 0.63, 0.04, 0.96, 0.09, -0.79), P("box", col, s * 0.885, 1.5, -1.35, 0.04, 0.76, 0.14, 0.52),
        P("ball", col, s * 1.13, 1.27, 0.92, 0.14, 0.11, 0.08), P("box", TRIM, s * 1.02, 1.2, 0.93, 0.14, 0.05, 0.06), P("box", CHROME, s * 1.005, 1.17, -0.35, 0.02, 0.03, 2.55));
      [0.78, -0.3, -1.3].forEach(z => L.push(P("box", TRIM, s * 1.0, 0.82, z, 0.012, 0.62, 0.018)));
      [0.0, -1.02].forEach(z => L.push(P("box", CHROME, s * 1.012, 0.98, z, 0.02, 0.05, 0.22)));
      [-1.3, 1.3].forEach(z => wheel(L, s * 0.93, 0.44, z, 0.45));
    });
    lamps(L, 0.64, 0.84, 2.13, -2.13);
    shine(L, parent);
  }
  function bus(parent) {
    const Y = 0xfbc02d, L = [
      side(Y, 2.6, sh => { sh.moveTo(-4, 0.85); under(sh, -3.85, 3.85, [-2.6, 2.6], 0.56, 0.68); sh.quadraticCurveTo(4.02, 0.6, 4.02, 0.9); sh.lineTo(3.96, 2.85); sh.quadraticCurveTo(3.9, 3.22, 3.5, 3.24); sh.lineTo(-3.55, 3.24); sh.quadraticCurveTo(-3.98, 3.22, -4, 2.8); sh.lineTo(-4, 0.85); }, 0.12),
      P("box", 0xfff8e1, 0, 3.4, 0, 2.2, 0.1, 6.6), P("box", 0xeceff1, 0, 3.52, -1.2, 1.4, 0.18, 1.8),
      P("box", GLASS, 0, 2.2, 4.11, 2.3, 1.25, 0.04), P("box", TRIM, 0, 2.2, 4.135, 0.05, 1.25, 0.02), P("box", 0x101418, 0, 3.0, 4.08, 1.6, 0.3, 0.05),
      P("box", GLASS, 0, 2.35, -4.11, 2.1, 0.9, 0.04), P("box", TRIM, 0, 0.72, 4.06, 2.66, 0.3, 0.24), P("box", TRIM, 0, 0.72, -4.06, 2.66, 0.3, 0.22)
    ];
    for (let k = -3; k <= 3; k++) L.push(P("box", 0xffc107, k * 0.18, 3.0, 4.11, 0.11, 0.11, 0.01));   // 행선판 불빛
    [-0.6, 0.6].forEach(x => L.push(P("box", TRIM, x, 1.72, 4.14, 0.04, 0.8, 0.02, 0, 0, 1.15)));
    [-1, 1].forEach(s => {
      L.push(P("box", TRIM, s * 1.305, 2.25, -0.55, 0.02, 1.1, 6.2), P("box", 0xe53935, s * 1.31, 1.42, 0, 0.02, 0.22, 7.7), P("box", 0xffffff, s * 1.31, 1.22, 0, 0.02, 0.08, 7.7));
      for (let k = 0; k < 5; k++) { const z = -3.05 + k * 1.22; L.push(P("box", GLASS, s * 1.32, 2.25, z, 0.02, 0.96, 1.08), P("box", 0x7d98ac, s * 1.334, 2.42, z - 0.16, 0.006, 0.55, 0.14, 0.5)); }
      L.push(P("box", TRIM, s * 1.62, 2.55, 3.85, 0.1, 0.5, 0.14), P("box", TRIM, s * 1.46, 2.82, 3.92, 0.4, 0.05, 0.05));
      [-2.6, 2.6].forEach(z => wheel(L, s * 1.2, 0.58, z, 0.6));
    });
    L.push(P("box", TRIM, -1.32, 1.8, 3.4, 0.03, 2.2, 0.9), P("box", GLASS, -1.34, 2.05, 3.62, 0.02, 1.5, 0.36), P("box", GLASS, -1.34, 2.05, 3.18, 0.02, 1.5, 0.36));   // 앞문
    lamps(L, 0.9, 1.15, 4.14, -4.13);
    shine(L, parent);
  }
  function firetruck(parent) {
    const R = 0xd32f2f, L = [
      side(R, 2.3, sh => { sh.moveTo(0.55, 0.62); under(sh, 0.6, 2.95, [1.95], 0.6, 0.62); sh.quadraticCurveTo(3.12, 0.65, 3.1, 0.95); sh.lineTo(3.04, 2.25); sh.quadraticCurveTo(2.98, 2.68, 2.55, 2.7); sh.lineTo(0.75, 2.7); sh.quadraticCurveTo(0.55, 2.68, 0.55, 2.45); sh.lineTo(0.55, 0.62); }, 0.09),
      side(R, 2.3, sh => { sh.moveTo(-3.0, 0.62); under(sh, -2.95, 0.4, [-1.85, -0.55], 0.6, 0.62); sh.lineTo(0.4, 2.1); sh.lineTo(-3.0, 2.1); sh.lineTo(-3.0, 0.62); }, 0.07),
      P("box", GLASS, 0, 2.02, 3.14, 2.0, 0.82, 0.04), P("box", TRIM, 0, 2.02, 3.165, 0.05, 0.82, 0.02), P("box", CHROME, 0, 0.72, 3.16, 2.36, 0.3, 0.26), P("box", TRIM, 0, 0.72, -3.04, 2.3, 0.26, 0.18),
      P("box", 0xff1744, -0.55, 2.9, 2.2, 0.5, 0.2, 0.34), P("box", 0x2979ff, 0.55, 2.9, 2.2, 0.5, 0.2, 0.34), P("box", CHROME, 0, 2.86, 2.2, 0.6, 0.12, 0.3), P("box", 0xffffff, 0, 1.3, 3.2, 1.0, 0.45, 0.03)
    ];
    for (let k = -2; k <= 2; k++) L.push(P("box", TRIM, 0, 1.3 + k * 0.08, 3.22, 0.94, 0.028, 0.01));
    [-0.55, 0.55].forEach(x => L.push(P("box", CHROME, x, 2.55, -0.95, 0.09, 0.09, 4.6, 0.045)));   // 사다리
    for (let k = 0; k < 13; k++) { const z = -3.1 + k * 0.36; L.push(P("box", CHROME, 0, 2.55 - (z + 0.95) * 0.045, z, 1.1, 0.05, 0.07)); }
    [-2.4, 0.2].forEach(z => L.push(P("box", TRIM, 0, 2.3, z, 1.3, 0.38, 0.14)));
    [-1, 1].forEach(s => {
      L.push(P("box", GLASS, s * 1.155, 2.02, 2.3, 0.02, 0.72, 0.92), P("box", GLASS, s * 1.155, 2.02, 1.16, 0.02, 0.72, 0.82), P("box", 0xffffff, s * 1.16, 1.36, 0, 0.02, 0.14, 5.9),
        P("box", TRIM, s * 1.16, 1.2, 1.7, 0.012, 1.7, 0.02), P("box", TRIM, s * 1.45, 2.1, 3.0, 0.09, 0.44, 0.12), P("box", TRIM, s * 1.3, 2.34, 3.04, 0.3, 0.04, 0.04));
      [-2.45, -1.2, 0.0].forEach(z => L.push(P("box", CHROME, s * 1.16, 1.78, z, 0.02, 0.46, 1.0), P("box", TRIM, s * 1.175, 1.62, z, 0.02, 0.05, 0.3)));
      L.push(P("ring", 0xd7ccc8, s * 1.19, 1.0, 0.1, 0.24, 0.24, 0.6, 0, Math.PI / 2), P("ring", 0xbcaaa4, s * 1.2, 1.0, 0.1, 0.15, 0.15, 0.6, 0, Math.PI / 2));
      [-1.85, -0.55, 1.95].forEach(z => wheel(L, s * 1.07, 0.6, z, 0.56));
    });
    lamps(L, 0.82, 1.05, 3.19, -3.1);
    shine(L, parent);
  }
  return { person, planter, bed, stall, fountain, car, bus, firetruck };
}

/* ---------- 3D ---------- */
function build(THREE, Mo, scene, ctx) {
  const { part, sm, sg } = Mo, root = new THREE.Group(); root.position.set(TX, TH, TZ); scene.add(root);
  const upd = [], coarse = ctx && ctx.coarse, K = kit(THREE, Mo);
  const box = (w, h, d) => sg("tb" + w + "_" + h + "_" + d, () => new THREE.BoxGeometry(w, h, d));
  const cyl = (r0, r1, h, n) => sg("tc" + r0 + "_" + r1 + "_" + h + "_" + n, () => new THREE.CylinderGeometry(r0, r1, h, n || 10));
  const B = (g, w, h, d, col, x, y, z, o) => { const m = part(g, box(w, h, d), sm("t", col, o), x, y, z); m.castShadow = !coarse; m.receiveShadow = true; return m; };
  const C = (g, r0, r1, h, col, x, y, z, n, o) => { const m = part(g, cyl(r0, r1, h, n), sm("t", col, o), x, y, z); m.castShadow = !coarse; return m; };
  const glowM = (c) => sm("tg", c, { emissive: c, emissiveIntensity: 0.6 });
  const sign = (g, text, y, w) => { const s = Mo.nameSprite(text, w || 8, (w || 8) / 4); s.position.set(0, y, 0); g.add(s); };

  /* 바닥: 도로·보도·광장·잔디 */
  const flat = (x1, z1, x2, z2, col, y, th) => B(root, x2 - x1, th || 0.08, z2 - z1, col, (x1 + x2) / 2, y == null ? 0.04 : y, (z1 + z2) / 2);
  flat(-13, -13, 13, 13, 0xe3d6b8, 0.05, 0.1);
  for (let i = -6; i < 6; i++) for (let j = -6; j < 6; j++) if ((i + j) % 2 === 0) flat(i * 2.2, j * 2.2, i * 2.2 + 2.2, j * 2.2 + 2.2, 0xd8c9a6, 0.11, 0.02);
  [[-4, -30, 4, -13], [-4, 13, 4, 41], [13, -4, 36, 4], [-40, -4, -13, 4]].forEach(r => flat(r[0], r[1], r[2], r[3], 0x4b5058, 0.07, 0.1));
  [[-7, -30, -4, -13], [4, -30, 7, -13], [-7, 13, -4, 41], [4, 13, 7, 41], [13, -7, 26, -4], [13, 4, 26, 7], [-40, -7, -13, -4], [-40, 4, -13, 7]].forEach(r => flat(r[0], r[1], r[2], r[3], 0xd2cabb, 0.1, 0.16));
  /* 골목: 상점 사이로 학교·운동장(서쪽)과 하천 다리(동쪽)까지 */
  ZONES.slice(3).forEach(({ r }) => flat(r[0], r[1], r[2], r[3], 0xeadbb5, 0.13, 0.1));
  for (let z = 14; z < 40; z += 4) B(root, 0.25, 0.02, 2, 0xf4f0d8, 0, 0.13, z);
  for (let z = -28; z < -14; z += 4) B(root, 0.25, 0.02, 2, 0xf4f0d8, 0, 0.13, z);
  for (let x = 14; x < 26; x += 4) B(root, 2, 0.02, 0.25, 0xf4f0d8, x, 0.13, 0);
  for (let x = -38; x < -14; x += 4) B(root, 2, 0.02, 0.25, 0xf4f0d8, x, 0.13, 0);
  for (let i = -3; i <= 3; i++) { B(root, 0.7, 0.02, 3, 0xffffff, i * 1.1, 0.13, 15); B(root, 0.7, 0.02, 3, 0xffffff, i * 1.1, 0.13, -15); }
  flat(8, -30, 28, -15, 0x93df78, 0.03, 0.1);                                  // 공원 잔디
  flat(-38, 30, -18, 39.5, 0xc98b5e, 0.04, 0.1); flat(-36, 31.5, -20, 38, 0x6fc76a, 0.06, 0.04);   // 운동장
  [[-36, 34.75, 0.1, 6.5], [-20, 34.75, 0.1, 6.5], [-28, 31.5, 16, 0.1], [-28, 38, 16, 0.1], [-28, 34.75, 0.1, 6.5]].forEach(l => B(root, l[2], 0.02, l[3], 0xffffff, l[0], 0.09, l[1]));
  [[-36.5, 34.75], [-19.5, 34.75]].forEach(g => { B(root, 0.2, 2.4, 0.2, 0xffffff, g[0], 1.2, g[1] - 1.5); B(root, 0.2, 2.4, 0.2, 0xffffff, g[0], 1.2, g[1] + 1.5); B(root, 0.2, 0.2, 3.2, 0xffffff, g[0], 2.4, g[1]); });

  /* 하천(물은 월드 물 면이 보이고, 여기선 둑과 다리) */
  BRIDGES.forEach(b => {
    const lx = b.x - TX, lz = b.z - TZ, g = new THREE.Group(); g.position.set(lx, b.deck - TH, lz); root.add(g);
    B(g, b.len, 0.3, b.wid, 0xb98a52, 0, -0.15, 0);
    [-1, 1].forEach(s => { B(g, b.len, 0.15, 0.2, 0x7a5230, 0, 1.0, s * (b.wid / 2 - 0.1)); for (let i = -b.len / 2 + 0.5; i <= b.len / 2; i += 2) B(g, 0.25, 1.1, 0.25, 0x7a5230, i, 0.5, s * (b.wid / 2 - 0.1)); });
  });
  for (let z = -34; z <= 36; z += 7) { const x = streamX(z) - 3.8, x2 = streamX(z) + 3.8; [x, x2].forEach((xx, i) => { C(root, 0.9, 1.1, 0.5, 0x8d8a85, xx, 0.2, z + (i ? 2 : 0), 7); }); }

  /* 건물 */
  const YAW = { "+z": 0, "-z": Math.PI, "+x": Math.PI / 2, "-x": -Math.PI / 2 };
  function windowsOn(g, w, h, d, floors, z, col) {
    const n = Math.max(1, Math.floor(w / 2.6));
    for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * (w / n); B(g, 1.1, 1.3, 0.12, col || 0xbfe6f5, x, 1.9 + f * 3.0, z, { emissive: 0x6fb7d8, emissiveIntensity: 0.25 }); }
  }
  function roofGable(g, w, d, h, col) {
    const r = (d + 1) / 1.732, geo = sg("rg" + r.toFixed(2) + "_" + w, () => { const gm = new THREE.CylinderGeometry(r, r, w + 1, 3); gm.rotateZ(Math.PI / 2); gm.rotateX(-Math.PI / 2); gm.scale(1, 0.62, 1); return gm; });
    const m = part(g, geo, sm("t", col), 0, h + r * 0.31, 0); m.castShadow = !coarse; return m;
  }
  function building(o) {
    const g = new THREE.Group(); g.position.set(o.x, 0, o.z); g.rotation.y = YAW[o.face]; root.add(g);
    B(g, o.w, o.h, o.d, o.wall, 0, o.h / 2, 0);
    const fz = o.d / 2 + 0.07;
    if (o.kind === "shop" || o.kind === "plain" || o.kind === "post" || o.kind === "library" || o.kind === "fire" || o.kind === "hospital") {
      if (o.kind === "hospital" || o.kind === "library" || o.kind === "fire") B(g, o.w + 0.6, 0.6, o.d + 0.6, o.roof, 0, o.h + 0.3, 0); else roofGable(g, o.w, o.d, o.h, o.roof);
    }
    const floors = Math.max(1, Math.round((o.h - 1) / 3.2));
    if (o.kind === "shop") {
      B(g, o.w - 1, 2.6, 0.12, 0xcdeefc, 0, 1.6, fz, { emissive: 0x6fb7d8, emissiveIntensity: 0.35 });
      const aw = B(g, o.w + 0.6, 0.22, 2.4, o.aw || 0xff8a65, 0, 3.15, fz + 1.1); aw.rotation.x = 0.28;
      B(g, 1.3, 2.2, 0.14, 0x6b4a2c, o.w / 2 - 1.3, 1.1, fz + 0.04);
      if (floors > 1) windowsOn(g, o.w, o.h, o.d, floors - 1, fz, 0xbfe6f5);
    } else {
      windowsOn(g, o.w, o.h, o.d, floors, fz);
      B(g, 2, 2.6, 0.14, 0x5b3a20, 0, 1.3, fz + 0.04);
    }
    if (o.kind === "hall") {
      for (let i = -4; i <= 4; i++) C(g, 0.45, 0.45, o.h - 0.4, 0xfaf7ee, i * 2.6, (o.h - 0.4) / 2 + 0.2, fz + 1.4, 10);
      B(g, o.w + 1, 0.9, 4.4, 0xe5dfcf, 0, o.h + 0.4, fz + 0.4);
      const tri = part(g, sg("hallroof", () => { const gm = new THREE.CylinderGeometry(3.2, 3.2, o.w + 2, 3); gm.rotateZ(Math.PI / 2); gm.rotateX(-Math.PI / 2); gm.scale(1, 0.5, 0.9); return gm; }), sm("t", o.roof), 0, o.h + 1.9, 0);
      C(g, 1.6, 1.6, 0.5, 0xffffff, 0, o.h + 3.3, fz + 0.3, 20).rotation.x = Math.PI / 2;
      C(g, 0.06, 0.06, 5, 0xdddddd, 0, o.h + 4.6, 0, 6); B(g, 1.6, 0.9, 0.05, 0xe04b4b, 0.9, o.h + 6.4, 0);
      for (let s = 0; s < 4; s++) B(g, o.w * 0.5 + s * 0.4, 0.22, 1.2, 0xd8d2c2, 0, 0.11 + s * 0.2, fz + 3.2 - s * 0.35);
    } else if (o.kind === "school") {
      B(g, 4, 3.4, 4, o.wall, 0, o.h + 1.7, 0); roofGable(g, 4, 4, o.h + 3.4, o.roof).scale.set(1, 1, 1);
      C(g, 1.3, 1.3, 0.4, 0xffffff, 0, o.h + 1.9, 2.1, 20).rotation.x = Math.PI / 2; B(g, 0.12, 0.9, 0.12, 0x333333, 0, o.h + 1.9, 2.35); B(g, 0.8, 0.1, 0.12, 0x333333, 0.3, o.h + 1.9, 2.35);
      B(g, 4, 0.9, 0.5, 0xb34a33, 0, 0.45, fz + 0.5); roofGable(g, o.w, o.d, o.h, 0xc65a3f);
      C(g, 0.07, 0.07, 6, 0xdddddd, o.w / 2 + 1, 3, o.d / 2 + 2, 6); B(g, 1.5, 0.9, 0.05, 0x2f7fc1, o.w / 2 + 1.8, 5.4, o.d / 2 + 2);
    } else if (o.kind === "hospital") {
      B(g, 3.4, 1, 0.12, 0xe05252, 0, o.h - 1.5, fz + 0.1); B(g, 1, 3.4, 0.12, 0xe05252, 0, o.h - 1.5, fz + 0.1);
    } else if (o.kind === "fire") {
      [-2.6, 2.6].forEach(x => B(g, 3.4, 3.8, 0.14, 0xc94a3d, x, 1.9, fz + 0.06)); B(g, 2.2, 8.8, 2.2, 0xd8b8b0, o.w / 2 - 1.2, 4.4, -o.d / 2 + 1.3);
      const tr = new THREE.Group(); tr.position.set(-2.6, 0, fz + 3.4); g.add(tr); K.firetruck(tr);
    } else if (o.kind === "library") {
      B(g, 6, 0.5, 0.2, 0x7a5a3a, 0, o.h - 1.2, fz + 0.1); for (let i = -2; i <= 2; i++) B(g, 0.4, 1.2, 0.14, [0xe53935, 0x1e88e5, 0xfdd835, 0x43a047, 0x8e24aa][i + 2], i * 0.9, o.h - 0.4, fz + 0.12);
    } else if (o.kind === "post") {
      C(g, 0.5, 0.5, 1.5, 0xe53935, o.w / 2 + 1.2, 0.75, fz + 1.6, 10); B(g, 1.1, 0.35, 1.1, 0xe53935, o.w / 2 + 1.2, 1.7, fz + 1.6);
    }
    const sp = Mo.nameSprite(o.icon + " " + o.name, 9, 2.25); sp.position.set(0, o.h + (o.kind === "hall" ? 8.4 : o.kind === "school" ? 6.8 : 3.2), 0); g.add(sp);
    return g;
  }
  BUILDINGS.forEach(building);

  /* 광장: 분수(북동) · 시계탑(북서) · 시장(남동) · 쉼터(남서) */
  const fnt = new THREE.Group(); fnt.position.set(8.5, 0.2, -8.5); root.add(fnt); K.fountain(fnt, upd);
  C(root, 5.6, 5.6, 0.25, 0xcfc7b6, 8.5, 0.15, -8.5, 28);
  const tw = new THREE.Group(); tw.position.set(-8.5, 0.1, -8.5); root.add(tw);
  B(tw, 3, 1, 3, 0xd8d2c2, 0, 0.5, 0); B(tw, 2, 10, 2, 0xc9a37a, 0, 6, 0); B(tw, 2.6, 0.6, 2.6, 0x7a4b2a, 0, 11.3, 0);
  [[0, 1.05, 0], [0, -1.05, Math.PI], [1.05, 0, Math.PI / 2], [-1.05, 0, -Math.PI / 2]].forEach(f => { const c = C(tw, 0.9, 0.9, 0.2, 0xffffff, f[0], 9, f[1], 20); c.rotation.set(Math.PI / 2, 0, 0); c.position.set(f[0], 9, f[1]); if (f[0]) { c.rotation.set(0, 0, Math.PI / 2); } });
  const cone = part(tw, sg("twcone", () => new THREE.ConeGeometry(1.9, 2.6, 4)), sm("t", 0xc0553a), 0, 12.9, 0); cone.rotation.y = Math.PI / 4;
  [[-12, -11], [-6, -12], [-12, -6], [-6, -6]].forEach((p, i) => K.planter(root, p[0], p[1], [[0xff5c8a, 0xffd23d, 0xffffff], [0xe53950, 0xb58cff, 0xffd23d], [0xff8a3d, 0xffffff, 0xff7aa8], [0x8e6bd1, 0xff5c8a, 0xffe066]][i]));
  [[5.5, 5.5, 0xe53935, "fruit"], [10.5, 5.5, 0x43a047, "tteok"], [5.5, 10.5, 0x1e88e5, "tteok"], [10.5, 10.5, 0xf5a623, "fruit"]].forEach((p, i) => {
    const s = new THREE.Group(); s.position.set(p[0], 0.1, p[1]); s.rotation.y = p[1] < 8 ? Math.PI : 0; root.add(s); K.stall(s, p[3], p[2], i);
  });
  const mk = Mo.nameSprite("🧺 시장", 6, 1.5); mk.position.set(8, 6.8, 8); root.add(mk);
  const mnm = new THREE.Group(); mnm.position.set(-8.5, 0.1, 8.5); root.add(mnm); C(mnm, 1.3, 1.5, 0.8, 0xcfc7b6, 0, 0.4, 0, 12); C(mnm, 0.7, 0.9, 2.6, 0xb0a89a, 0, 2, 0, 10); part(mnm, sg("star", () => new THREE.OctahedronGeometry(0.9, 0)), glowM(0xffd54f), 0, 4.2, 0);
  upd.push(t => { mnm.children[2].rotation.y = t * 0.8; });
  [[-12, 5], [-5.5, 12], [-12, 11], [-5, 6]].forEach(p => { const t = Mo.tileModel("garden", Mo.h32("p" + p[0]) % 97); t.scale.set(4, 4.4, 4); t.position.set(p[0], 0.1, p[1]); root.add(t); });
  [[-8.5, 5.5, 0], [-8.5, 11.5, Math.PI], [-12.3, 8.5, Math.PI / 2], [-4.7, 8.5, -Math.PI / 2]].forEach(b => { const bn = new THREE.Group(); bn.position.set(b[0], 0.1, b[1]); bn.rotation.y = b[2]; root.add(bn); B(bn, 2.2, 0.15, 0.7, 0x9a6b3c, 0, 0.55, 0); B(bn, 2.2, 0.6, 0.12, 0x9a6b3c, 0, 0.95, -0.3); B(bn, 0.12, 0.55, 0.6, 0x555555, -0.9, 0.28, 0); B(bn, 0.12, 0.55, 0.6, 0x555555, 0.9, 0.28, 0); });

  /* 가로등·가로수 */
  const lamp = (x, z) => { C(root, 0.09, 0.12, 5.2, 0x3a3f4a, x, 2.7, z, 6); part(root, sg("lampb", () => new THREE.SphereGeometry(0.34, 8, 6)), glowM(0xffe9a6), x, 5.4, z); };
  for (let z = -28; z <= 38; z += 11) if (Math.abs(z) > 14) { lamp(-7.2, z); lamp(7.2, z); }
  for (let x = 16; x <= 36; x += 10) { lamp(x, -7.2); lamp(x, 7.2); } for (let x = -16; x >= -38; x -= 11) { lamp(x, -7.2); lamp(x, 7.2); }
  [[-13.5, -13.5], [13.5, -13.5], [-13.5, 13.5], [13.5, 13.5]].forEach(p => lamp(p[0], p[1]));
  const treeAt = (x, z, s) => { const t = Mo.tileModel("garden", Mo.h32("t" + x + z) % 97); t.scale.set(s || 3.6, (s || 3.6) * 1.15, s || 3.6); t.position.set(x, 0.1, z); root.add(t); };
  [-23, -15, 20, 30, 41].forEach(z => { treeAt(-7.6, z, 3.4); treeAt(7.6, z, 3.4); });   // 골목 입구(z=25, 35)는 비워 둔다
  for (let x = -37; x <= -15; x += 8) { treeAt(x, -7.7, 3.4); treeAt(x, 7.7, 3.4); } treeAt(33, -7.5, 3.4); treeAt(33, 7.5, 3.4);

  /* 정류장 */
  const stop = (x, z, rot) => {
    const s = new THREE.Group(); s.position.set(x, 0.1, z); s.rotation.y = rot; root.add(s);
    [-1.6, 1.6].forEach(px => C(s, 0.07, 0.07, 2.6, 0x555b66, px, 1.3, 0, 6)); B(s, 3.8, 0.14, 1.9, 0x2f7fc1, 0, 2.65, 0); B(s, 3.4, 1.6, 0.08, 0xcdeefc, 0, 1.6, -0.85, { transparent: true, opacity: 0.55 });
    B(s, 2.6, 0.12, 0.6, 0x9a6b3c, 0, 0.6, -0.5); C(s, 0.05, 0.05, 3.2, 0x777777, 2.3, 1.6, 0.6, 6); B(s, 1.1, 0.7, 0.08, 0x2f7fc1, 2.3, 3.0, 0.6);
    const sp = Mo.nameSprite("🚌 정류장", 5, 1.25); sp.position.set(0, 4.1, 0); s.add(sp);
  };
  stop(6, 17, Math.PI / 2); stop(-6, -17, -Math.PI / 2);

  /* 공원: 연못 · 정자 · 놀이터 · 꽃밭 · 산책로 */
  C(root, 4.3, 4.3, 0.12, 0xd6d0c0, 18, 0.14, -22, 24); C(root, 3.8, 3.8, 0.14, 0x4fb4e6, 18, 0.2, -22, 24, { emissive: 0x2a8fc0, emissiveIntensity: 0.4 });
  const duck = (x, z) => { const d = new THREE.Group(); d.position.set(x, 0.3, z); root.add(d); B(d, 0.5, 0.35, 0.7, 0xfff3a0, 0, 0.1, 0); part(d, sg("duckh", () => new THREE.SphereGeometry(0.2, 6, 5)), sm("t", 0xfff3a0), 0, 0.42, 0.28); return d; };
  const ducks = [duck(17, -22), duck(19.5, -21), duck(18, -23.5)]; upd.push(t => ducks.forEach((d, i) => { d.position.x = 18 + Math.cos(t * 0.4 + i * 2) * (1.6 + i * 0.3); d.position.z = -22 + Math.sin(t * 0.4 + i * 2) * (1.4 + i * 0.3); d.rotation.y = -(t * 0.4 + i * 2); }));
  const gz = new THREE.Group(); gz.position.set(22, 0.1, -27); root.add(gz);
  for (let a = 0; a < 6; a++) C(gz, 0.12, 0.12, 3, 0xf5efe0, Math.cos(a * 1.047) * 2.2, 1.5, Math.sin(a * 1.047) * 2.2, 6);
  part(gz, sg("gzr", () => new THREE.ConeGeometry(3.2, 1.8, 6)), sm("t", 0x4a8f6a), 0, 3.9, 0); C(gz, 2.6, 2.6, 0.2, 0xcfc7b6, 0, 0.1, 0, 12); B(gz, 1.8, 0.14, 0.5, 0x9a6b3c, 0, 0.6, 0);
  const pg = new THREE.Group(); pg.position.set(13, 0.1, -27); root.add(pg);
  B(pg, 5.5, 0.12, 4.5, 0xf2dfa4, 0, 0.06, 0);
  B(pg, 1.1, 0.2, 3.4, 0xe53935, 1.3, 1.1, 0.3).rotation.x = -0.55; B(pg, 0.12, 2.4, 0.12, 0x607d8b, 1.3, 1.2, -1.5); B(pg, 0.8, 0.14, 0.8, 0xfdd835, 1.3, 2.4, -1.6);
  B(pg, 0.14, 3.2, 0.14, 0x607d8b, -2, 1.6, 0); B(pg, 0.14, 3.2, 0.14, 0x607d8b, -0.2, 1.6, 0); B(pg, 1.9, 0.14, 0.14, 0x607d8b, -1.1, 3.2, 0);
  const sw = [-1.5, -0.7].map(x => { const s = new THREE.Group(); s.position.set(x, 3.2, 0); pg.add(s); B(s, 0.05, 2.2, 0.05, 0x888888, 0, -1.1, 0); B(s, 0.6, 0.1, 0.4, 0x1e88e5, 0, -2.2, 0); return s; }); upd.push(t => sw.forEach((s, i) => { s.rotation.x = Math.sin(t * 1.6 + i) * 0.45; }));
  const seesaw = new THREE.Group(); seesaw.position.set(0.2, 0.7, 1.6); pg.add(seesaw); B(seesaw, 3, 0.14, 0.4, 0x43a047, 0, 0, 0); B(pg, 0.3, 0.7, 0.4, 0x777777, 0.2, 0.35, 1.6); upd.push(t => { seesaw.rotation.z = Math.sin(t * 1.2) * 0.22; });
  [[10, -17.5, 0xff6f91], [12.5, -17.5, 0xffd54f], [15, -17.5, 0xba68c8], [24, -17.5, 0xff8a65], [26, -17.5, 0x4fc3f7], [10, -25.5, 0xff6f91], [26, -22, 0xffd54f]].forEach(f => K.bed(root, f[0], f[1], f[2]));
  B(root, 14, 0.04, 1.2, 0xeadbb5, 18, 0.12, -17.7); B(root, 1.2, 0.04, 12, 0xeadbb5, 10.5, 0.12, -22.5); B(root, 1.2, 0.04, 12, 0xeadbb5, 26.5, 0.12, -22.5); B(root, 14, 0.04, 1.2, 0xeadbb5, 18, 0.12, -27.3);
  [[9.5, -20], [12, -29], [26, -29], [27, -19], [16, -16], [21, -16]].forEach(p => treeAt(p[0], p[1], 4.4));
  [[13, -18.5, 0], [24, -18.5, 0], [18, -26.2, Math.PI]].forEach(b => { const bn = new THREE.Group(); bn.position.set(b[0], 0.1, b[1]); bn.rotation.y = b[2]; root.add(bn); B(bn, 2.2, 0.15, 0.7, 0x9a6b3c, 0, 0.55, 0); B(bn, 2.2, 0.6, 0.12, 0x9a6b3c, 0, 0.95, -0.3); B(bn, 0.12, 0.55, 0.6, 0x555555, -0.9, 0.28, 0); B(bn, 0.12, 0.55, 0.6, 0x555555, 0.9, 0.28, 0); });
  const ps = Mo.nameSprite("🌳 공원", 6, 1.5); ps.position.set(18, 7, -23); root.add(ps);
  const ss = Mo.nameSprite("🏞 하천", 6, 1.5); ss.position.set(31, 5, 6); root.add(ss);
  const gate = new THREE.Group(); gate.position.set(0, 0.1, 41.5); root.add(gate);
  [-6.5, 6.5].forEach(x => B(gate, 1.4, 7, 1.4, 0xe3d6b8, x, 3.5, 0)); B(gate, 15, 1.6, 1.2, 0xc9a37a, 0, 7, 0); const gs = Mo.nameSprite("eReverse 광장마을", 11, 2.75); gs.position.set(0, 9.8, 0); gate.add(gs);

  /* 버스·자동차·마을 사람들 */
  const car = (x, z, rot, col) => { const c = new THREE.Group(); c.position.set(x, 0.1, z); c.rotation.y = rot; root.add(c); K.car(c, col); return c; };
  car(-5.6, 19, 0, 0xe53935); car(5.6, 30, Math.PI, 0x1e88e5); car(-5.6, 30, 0, 0xfdd835); car(20, 5.4, Math.PI / 2, 0x43a047);
  const bus = new THREE.Group(); root.add(bus); K.bus(bus);
  const bsp = Mo.nameSprite("🚌 마을버스", 4, 1); bsp.position.set(0, 4.5, 0); bus.add(bsp);
  upd.push(t => {                                   // 남쪽 입구에서 출발 → 정류장에서 잠깐 멈춤 → 북쪽 끝까지
    const T = 36, u = t % T; let d;
    if (u < 10) d = 23 * u / 10; else if (u < 14) d = 23; else if (u < 34) d = 23 + 47 * (u - 14) / 20; else d = 70;
    bus.visible = u < 34; bus.position.set(2.2, 0.1, 41 - d); bus.rotation.y = Math.PI;
  });
  const people = [];
  const loops = [
    [[-6, -6], [6, -6], [6, 6], [-6, 6]], [[-5.5, 14], [-5.5, 38], [5.5, 38], [5.5, 14]], [[-10, 5.5], [-30, 5.5], [-30, -5.5], [-10, -5.5]], [[14, 5.5], [26, 5.5], [26, -5.5], [14, -5.5]],
    [[10, -17.5], [26, -17.5], [26, -27.3], [10, -27.3]], [[-35, 33], [-21, 33], [-21, 37], [-35, 37]], [[-5.5, -14], [-5.5, -29], [5.5, -29], [5.5, -14]]
  ];
  for (let i = 0; i < 16; i++) {
    const who = K.person(i, root); who.g.scale.setScalar((i >= 12 ? 0.68 : 0.9) + (i % 3) * 0.05);
    people.push(Object.assign(who, { loop: loops[i % loops.length], off: i * 0.37 + (i % 2 ? 0.5 : 0), sp: 0.9 + (i % 5) * 0.18 }));
  }
  upd.push(t => people.forEach(o => {
    const L = o.loop, segs = []; let tot = 0;
    for (let k = 0; k < L.length; k++) { const a = L[k], b = L[(k + 1) % L.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); segs.push(l); tot += l; }
    let s = (t * o.sp + o.off * 6) % tot, k = 0; while (s > segs[k]) { s -= segs[k]; k++; }
    const a = L[k], b = L[(k + 1) % L.length], f = s / segs[k];
    o.g.position.set(a[0] + (b[0] - a[0]) * f, 0.1 + Math.abs(Math.sin(t * o.sp * 4.5 + o.off * 9)) * 0.045, a[1] + (b[1] - a[1]) * f); o.g.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]);
    const swing = Math.sin(t * o.sp * 4.5 + o.off * 9) * 0.55;   // 팔다리를 번갈아 흔든다
    o.legs.forEach((m, k) => { m.rotation.x = k ? -swing : swing; }); o.arms.forEach((m, k) => { m.rotation.x = (k ? swing : -swing) * 0.8; });
  }));
  refine(THREE, root);
  return { group: root, update(t) { upd.forEach(f => f(t)); } };
}
return { TX, TZ, TH, FLAT, HOME_KEEP, mod, inTown, deckAt, blocked, BUILDINGS, POIS, ROADS, ZONES, BRIDGES, streamX, W, build };
})();
