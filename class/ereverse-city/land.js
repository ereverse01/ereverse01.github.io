/* 섬 지형과 만화풍 소품: 울퉁불퉁한 해안, 언덕, 구불구불한 길, 흩어진 집터. village.js(우리 섬)와 hub.js(본도 지도)가 함께 쓴다.
   three.js, models.js 가 먼저 로드되어 있어야 한다. 같은 씨앗이면 어느 기기에서나 같은 모양이 나온다. */
var EreverseLand = (function () {
"use strict";
const SEA = -0.55;
function rng(a) { a = (a % 2147483646) + 1; return () => { a = (a * 48271) % 2147483647; return a / 2147483647; }; }
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function noise(seed) {
  const h = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7 + seed * 74.7) * 43758.5453; return s - Math.floor(s); };
  return (x, z) => { const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; };
}
/* ---------- 재료와 기본 도형 ---------- */
const mats = {};
function mat(c, o) { const key = c + JSON.stringify(o || ""); if (!mats[key]) { mats[key] = new THREE.MeshLambertMaterial(Object.assign({ color: c }, o)); EreverseModels.SHARED.add(mats[key]); } return mats[key]; }
function mesh(parent, geo, m, x, y, z, ry) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); if (ry) o.rotation.y = ry; o.castShadow = o.receiveShadow = true; parent.add(o); return o; }
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (a, b, h, n) => new THREE.CylinderGeometry(a, b, h, n || 20);
/* 맞배지붕: 너비 w(용마루 방향), 깊이 d, 높이 h */
function gable(w, d, h) {
  const s = new THREE.Shape(); s.moveTo(-d / 2, 0); s.lineTo(d / 2, 0); s.lineTo(0, h); s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2).rotateY(Math.PI / 2);
}
/* 같은 재료의 조각을 하나로 합쳐 그리는 횟수를 줄인다 (휴대폰에서 가볍게) */
/* 무늬도 빛도 없는 단색은 색을 꼭짓점에 옮겨 재질 하나로 합친다 (그리는 횟수가 크게 준다) */
const PLAIN = {}, isPlain = m => m.isMeshLambertMaterial && !m.map && !m.transparent && !m.vertexColors && m.opacity === 1 && !m.emissive.getHex() && m.side !== THREE.BackSide;
function plainMat(m) { const k = (m.flatShading ? 1 : 0) + "-" + m.side; if (!PLAIN[k]) { PLAIN[k] = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: m.flatShading, side: m.side }); EreverseModels.SHARED.add(PLAIN[k]); } return PLAIN[k]; }
function bake(group) {
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert(), by = new Map(), gone = [];
  group.traverse(o => { if (!o.isMesh || o.userData.keep || Array.isArray(o.material) || o.material.visible === false) return; const k = (isPlain(o.material) ? plainMat(o.material) : o.material).uuid + (o.castShadow ? "s" : ""); if (!by.has(k)) by.set(k, []); by.get(k).push(o); gone.push(o); });
  const out = [];
  by.forEach(list => {
    const pos = [], nor = [], uv = [], col = [], first = list[0], m = isPlain(first.material) ? plainMat(first.material) : first.material;
    list.forEach(o => {
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      const push = (a, n) => { const src = g.attributes[n].array; for (let i = 0; i < src.length; i++) a.push(src[i]); };
      push(pos, "position"); push(nor, "normal"); if (m.map) push(uv, "uv"); if (m.vertexColors) { if (isPlain(o.material)) { const c = o.material.color; for (let i = g.attributes.position.count; i--;) col.push(c.r, c.g, c.b); } else push(col, "color"); } g.dispose();
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    if (m.map) g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); if (m.vertexColors) g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    const o = new THREE.Mesh(g, m); o.castShadow = first.castShadow; o.receiveShadow = true; out.push(o);
  });
  gone.forEach(o => { o.parent.remove(o); o.geometry.dispose(); });
  out.forEach(o => group.add(o));
}
/* ---------- 디자인 번호별 하늘·바다·빛·땅 색: 1 마을, 2 현대, 3 첨단, 4 미래, 5 산업, 6 하늘, 7 은하 ---------- */
/* 문명 단계(1~7) → 디자인 번호. 마을 → 산업 → 현대 → 미래 → 첨단 → 은하 → 하늘 */
const ORDER = [0, 1, 5, 2, 4, 3, 7, 6], ERAS = ["마을 시대", "산업 시대", "현대 도시", "미래 도시", "첨단 도시", "은하 문명", "하늘 도시"];
const style = lv => ORDER[Math.max(1, Math.min(7, lv || 1))];
const SKY = [0,
  { bg: 0x3fb0dd, sea: 0x2f9fd0, hemi: 0xfff4e2, gnd: 0x66805a, hi: 0.6, sun: 0xffeccb, si: 0.68 },
  { bg: 0x315596, sea: 0x2b5594, hemi: 0xcfdcff, gnd: 0x6f80a6, hi: 0.82, sun: 0xe6ecff, si: 0.66 },
  { bg: 0x3fc3d6, sea: 0x22a6c0, hemi: 0xf2ffff, gnd: 0x6f9088, hi: 0.6, sun: 0xffffff, si: 0.62 },
  { bg: 0x3c2c92, sea: 0x382c94, hemi: 0xdcd2ff, gnd: 0x7468c0, hi: 0.86, sun: 0xeee0ff, si: 0.66 },
  { bg: 0xb08488, sea: 0x8a7c94, hemi: 0xffe6d0, gnd: 0xa88478, hi: 0.76, sun: 0xffcc98, si: 0.84 },
  { bg: 0xb4bce4, sea: 0xaab6e2, hemi: 0xfff0f2, gnd: 0xc09ab0, hi: 0.62, sun: 0xffdcb0, si: 0.6 },
  { bg: 0x3e2c8c, sea: 0x43349a, hemi: 0xf0e6ff, gnd: 0x8472c8, hi: 0.9, sun: 0xffeef8, si: 0.72 }];
const SOIL = [0, [0x6fae45, 0xa9d65f, 0x5f9a48, 0xf3dfa8, 0xcdb982], [0x68b04c, 0x94cf62, 0x4f9850, 0xeadfb8, 0xc8bd92], [0x4fb878, 0x8fe0a0, 0x3f9f80, 0xf6f1df, 0xcfd8c8], [0x2f9c96, 0x5fd0b8, 0x3f78a8, 0xcfd6f2, 0x8fa0d0], [0x7f9a48, 0xa8b45c, 0x7a8a50, 0xdcc79c, 0xb09a78], [0x7fce72, 0xb4e68a, 0xf3f0e4, 0xfff6e0, 0xc9e6f2], [0x4a3aa0, 0x7a5cc8, 0x3a6ac0, 0xe0c8ff, 0x8a78d8]];
/* 하늘·바다·조명을 단계에 맞춘다. o: { scene, sea, hemi, sun } */
function sky(o, era) { const k = SKY[era]; o.scene.userData.era = era; if (window.EreverseSky) EreverseSky.ground(o.scene, era); o.scene.background = new THREE.Color(k.bg); o.sea.material = mat(k.sea, { transparent: true, opacity: 0.86 }); o.hemi.color.set(k.hemi); o.hemi.groundColor.set(k.gnd); o.hemi.intensity = k.hi; o.sun.color.set(k.sun); o.sun.intensity = k.si; }
/* ---------- 섬 지형 ---------- */
/* opt: seed, R(평균 반지름), hill(언덕 높이), flat(언덕 없는 평지. 반 섬), level(길·집터를 다지는 높이), pads:[{x,z,r}] 평평하게 다질 곳 */
function island(opt) {
  const n1 = noise(opt.seed), n2 = noise(opt.seed + 9), R = opt.R, p1 = opt.seed % 7, p2 = opt.seed % 5;
  const radius = a => R * (1 + 0.11 * Math.sin(2 * a + p1) + 0.08 * Math.sin(3 * a + p2 * 2) + 0.05 * Math.sin(7 * a + p1 * 3) + 0.025 * Math.sin(13 * a + p2));
  const raw = (x, z) => {
    const d = Math.hypot(x, z) / radius(Math.atan2(z, x));
    const hills = Math.pow(n1(x * 0.085 + 3, z * 0.085 + 5), 2.6) * opt.hill * 1.5 + n2(x * 0.16, z * 0.16) * 0.9 - 0.35;
    const edge = smooth(0.6, 1, d);
    return (0.45 + Math.max(0, opt.flat ? 0 : hills) * (1 - edge)) * (1 - smooth(0.9, 1.1, d)) - 1.5 * smooth(0.93, 1.12, d);
  };
  const pads = (opt.pads || []).map(p => ({ x: p.x, z: p.z, r: p.r, h: opt.level || Math.max(0.3, raw(p.x, p.z)) }));
  const height = (x, z) => {
    let h = raw(x, z);
    for (const p of pads) { const d = Math.hypot(x - p.x, z - p.z); if (d < p.r + 3) h += (p.h - h) * (1 - smooth(p.r, p.r + 3, d)); }
    if (flat) { let b = 99; const i = Math.floor(x / 5), j = Math.floor(z / 5); for (let a = i - 1; a <= i + 1; a++) for (let c = j - 1; c <= j + 1; c++) for (const p of flat[a + "," + c] || []) b = Math.min(b, Math.hypot(x - p[0], z - p[1])); if (b < 5) h += (opt.level - h) * (1 - smooth(1.9, 5, b)); }
    return h;
  };
  /* 길을 opt.level 높이로 평평하게 다진다. 언덕은 길 바깥에만 남는다 */
  let flat = null;
  const level = lines => { flat = {}; lines.forEach(l => l.forEach((p, i) => { const q = l[i + 1] || p; [0, 0.5].forEach(u => { const x = p[0] + (q[0] - p[0]) * u, z = p[1] + (q[1] - p[1]) * u, k = Math.floor(x / 5) + "," + Math.floor(z / 5); (flat[k] = flat[k] || []).push([x, z]); }); })); };
  return { R: R, radius: radius, height: height, level: level, pads: pads, noise: n2 };
}
function terrain(land, seg, era) {
  const size = land.R * 2.7, g = new THREE.PlaneGeometry(size, size, seg, seg); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color(), [dark, light, high, sand, wet] = SOIL[era || 1].map(v => new THREE.Color(v));
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), h = land.height(x, z); p.setY(i, h);
    c.copy(dark).lerp(light, smooth(0.25, 0.75, land.noise(x * 0.13 + 11, z * 0.13 + 2))); c.lerp(high, smooth(1.3, 4.5, h));
    c.lerp(sand, 1 - smooth(0.12, 0.38, h)); c.lerp(wet, 1 - smooth(-0.9, -0.5, h));
    c.multiplyScalar(0.95 + 0.1 * land.noise(x * 0.9, z * 0.9)); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
  const src = g.index.array, keep = [];
  for (let i = 0; i < src.length; i += 3) if (p.getY(src[i]) > -1 || p.getY(src[i + 1]) > -1 || p.getY(src[i + 2]) > -1) keep.push(src[i], src[i + 1], src[i + 2]);
  g.setIndex(keep);
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })); m.receiveShadow = true; m.userData.keep = true; return m;
}
/* 제어점을 지나는 부드러운 곡선을 촘촘한 점으로 */
function curve(pts, closed, step) {
  const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], 0, p[1])), !!closed, "centripetal");
  return c.getSpacedPoints(Math.max(8, Math.round(c.getLength() / (step || 1.2)))).map(v => [v.x, v.z]);
}
/* 지형을 따라 눕는 길 */
function ribbon(parent, pts, width, height, color, lift, opt) {
  const pos = [], idx = [];
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l * width / 2, nz = dx / l * width / 2;
    for (const s of [1, 0, -1]) { const x = p[0] + nx * s, z = p[1] + nz * s; pos.push(x, height(x, z) + (lift || 0.09), z); }
    if (i) { const k = (i - 1) * 3; for (const j of [0, 1]) idx.push(k + j, k + j + 3, k + j + 1, k + j + 1, k + j + 3, k + j + 4); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = mesh(parent, g, mat(color, Object.assign({ side: THREE.DoubleSide }, opt)), 0, 0, 0); m.castShadow = false; return m;
}
const glow = (c, k) => ({ emissive: c, emissiveIntensity: k || 0.8 });
/* 길. 단계마다 흙길 → 차선 그은 아스팔트 → 테두리가 빛나는 하얀 길 → 빛줄기가 흐르는 짙은 길. 아래층(테두리)이 위층(길바닥)보다 늘 낮아 갈림길이 깔끔하다 */
function road(parent, pts, w, height, era) {
  const fine = []; pts.forEach((p, i) => { if (i) { const a = pts[i - 1], n = Math.max(1, Math.ceil(Math.hypot(p[0] - a[0], p[1] - a[1]) / 0.45)); for (let k = 1; k <= n; k++) fine.push([a[0] + (p[0] - a[0]) * k / n, a[1] + (p[1] - a[1]) * k / n]); } else fine.push(p); });   // 언덕에서 끊겨 보이지 않게 촘촘히
  const dash = (on, off, width, color, lift, opt) => { for (let i = 3; i + on < fine.length - 2; i += on + off) ribbon(parent, fine.slice(i, i + on + 1), width, height, color, lift, opt); };
  if (era === 2) { ribbon(parent, fine, w + 0.8, height, 0xd5d9de, 0.13); ribbon(parent, fine, w, height, 0x5a626e, 0.19); if (w > 1.5) dash(3, 3, 0.14, 0xffffff, 0.24); }
  else if (era === 3) { ribbon(parent, fine, w + 0.75, height, 0xffffff, 0.12); ribbon(parent, fine, w + 0.34, height, 0x4fe0f2, 0.17, glow(0x22c4e4)); ribbon(parent, fine, w, height, 0xdce5ec, 0.22); if (w > 1.5) dash(6, 2, 0.34, 0x8fd3a0, 0.27); }
  else if (era === 4) { ribbon(parent, fine, w + 0.7, height, 0xe8edff, 0.13); ribbon(parent, fine, w + 0.42, height, 0x5ff0ff, 0.19, glow(0x22d4f4, 0.95)); ribbon(parent, fine, w, height, 0x2b3a78, 0.25); if (w > 1.5) dash(5, 2, 0.2, 0xd9a8ff, 0.3, glow(0xa24bff, 0.95)); }
  else if (era === 5) { ribbon(parent, fine, w + 0.6, height, 0x8a6a52, 0.13); ribbon(parent, fine, w, height, 0xa89a88, 0.19); if (w > 1.5) { const off = d => fine.map((p, i) => { const a = fine[Math.max(0, i - 1)], b = fine[Math.min(fine.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - (b[1] - a[1]) / l * d, p[1] + (b[0] - a[0]) / l * d]; }); dash(1, 2, 1.3, 0x7a5a40, 0.23); [-0.42, 0.42].forEach(d => ribbon(parent, off(d), 0.12, height, 0x4b5563, 0.28)); } }   // 자갈길과 전차 선로
  else if (era === 6) { ribbon(parent, fine, w + 0.7, height, 0xfdfbf6, 0.13); ribbon(parent, fine, w + 0.32, height, 0xf0bf4a, 0.18, glow(0x9a6a10, 0.4)); ribbon(parent, fine, w, height, 0xf6ead0, 0.23); if (w > 1.5) dash(2, 3, 0.4, 0xa8d8f4, 0.28); }
  else if (era === 7) { ribbon(parent, fine, w + 0.7, height, 0xffe9a8, 0.13, glow(0xffb020, 0.7)); ribbon(parent, fine, w + 0.3, height, 0x2d1f5e, 0.19); ribbon(parent, fine, w, height, 0x3d2c80, 0.24); if (w > 1.5) { dash(1, 2, 0.3, 0xff9ae0, 0.29, glow(0xe040b0, 0.8)); dash(1, 5, 0.6, 0xa8f4ff, 0.3, glow(0x22b8f0, 0.8)); } }
  else { ribbon(parent, fine, w + 0.45, height, 0xb89a68, 0.13); ribbon(parent, fine, w, height, 0xe3c995, 0.19); }
}
/* ---------- 소품 ---------- */
function tree(parent, x, y, z, s, kind) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s); g.rotation.y = x * 7 + z; parent.add(g);
  if (kind < 5) mesh(g, cyl(0.13, 0.19, 0.8, 6), mat(0x8a5a32), 0, 0.4, 0);
  if (kind === 4) { mesh(g, new THREE.SphereGeometry(0.78, 14, 10), mat(0x4f9f45), 0, 1.45, 0); mesh(g, box(0.9, 0.16, 0.9), mat(0xc4cad1), 0, 0.1, 0); }                          // 다듬은 가로수
  else if (kind === 5) { mesh(g, cyl(0.12, 0.2, 1.8, 8), mat(0xffffff), 0, 0.9, 0); [[0.95, 1.1], [0.72, 1.6], [0.46, 2.05]].forEach(d => { mesh(g, cyl(d[0], d[0] * 0.8, 0.24, 18), mat(0x46b07c), 0, d[1], 0); mesh(g, cyl(d[0] * 0.8, d[0] * 0.96, 0.1, 18), mat(0x8fe6b4), 0, d[1] + 0.16, 0); }); }   // 층층 원반 나무
  else if (kind === 6 || kind === 7) { const c = kind === 6 ? 0x6ff5e0 : 0xd79bff, e = kind === 6 ? 0x14c8b0 : 0x9a3ff0; mesh(g, cyl(0.07, 0.16, 1.7, 6), mat(0xf4f7ff), 0, 0.85, 0); [[0, 1.95, 0, 0.62], [0.5, 1.45, 0.15, 0.34], [-0.45, 1.6, -0.2, 0.38]].forEach(b => { mesh(g, new THREE.IcosahedronGeometry(b[3], 1), mat(c, { emissive: e, emissiveIntensity: 0.55, transparent: true, opacity: 0.82 }), b[0], b[1], b[2]); }); mesh(g, cyl(0.42, 0.42, 0.06, 12), mat(c, glow(e)), 0, 0.12, 0); }   // 빛나는 나무
  else if (kind === 8) { mesh(g, cyl(0.1, 0.18, 1.1, 8), mat(0xffffff), 0, 0.55, 0); [[0, 1.5, 0, 0.7, 0xffffff], [0.55, 1.3, 0.15, 0.48, 0xffe0ec], [-0.52, 1.35, -0.1, 0.5, 0xffd0e2], [0.1, 1.95, 0.1, 0.45, 0xffe9f2]].forEach(b => mesh(g, new THREE.SphereGeometry(b[3], 12, 8), mat(b[4]), b[0], b[1], b[2]).scale.y = 0.78); }   // 구름 꽃나무
  else if (kind === 9 || kind === 10) { const c = kind === 9 ? [0xa8f4ff, 0x22b8f0] : [0xff9ae0, 0xe040b0]; [[0, 0, 0.34, 2.2, 0], [0.38, 0.1, 0.22, 1.4, -0.35], [-0.36, -0.1, 0.24, 1.55, 0.35], [0.05, 0.36, 0.2, 1.2, 0.1]].forEach((q, i) => { const o = mesh(g, new THREE.ConeGeometry(q[2], q[3], 5), mat(i % 2 ? 0xb79bff : c[0], Object.assign({ flatShading: true }, glow(i % 2 ? 0x7a3bff : c[1], 0.5))), q[0], q[3] / 2, q[1]); o.rotation.z = q[4]; }); }   // 수정 나무
  else if (kind === 1) { mesh(g, new THREE.ConeGeometry(0.75, 1.2, 8), mat(0x35805a), 0, 1.15, 0); mesh(g, new THREE.ConeGeometry(0.55, 1, 8), mat(0x479a66), 0, 1.75, 0); }
  else { const c = mat(kind === 2 ? 0xf2a6c2 : kind === 3 ? 0xeaa84a : 0x66ab48, { flatShading: true }), ball = new THREE.IcosahedronGeometry(1, 0); [[0, 1.35, 0, 0.72], [0.45, 1.15, 0.1, 0.45], [-0.42, 1.2, -0.12, 0.48], [0.05, 1.85, 0.05, 0.42]].forEach(b => mesh(g, ball, c, b[0], b[1], b[2]).scale.setScalar(b[3])); }
}
/* 단계에 어울리는 나무 고르기 (r: 0~1 난수 두 개) */
const treeKind = (era, a, b) => era === 5 ? (a < 0.4 ? 4 : b < 0.45 ? 3 : b < 0.7 ? 0 : 1) : era === 6 ? (a < 0.75 ? 8 : b < 0.5 ? 2 : 0) : era === 7 ? (a < 0.85 ? (b < 0.55 ? 9 : 10) : 7) : era >= 2 && a < [0, 0, 0.55, 0.7, 1][era] ? (era === 2 ? 4 : era === 3 ? 5 : b < 0.3 ? 5 : b < 0.72 ? 6 : 7) : b < 0.35 ? 1 : b < 0.45 ? 2 : b < 0.52 ? 3 : 0;
/* 흩어 놓는 작은 것들: 풀, 꽃, 바위 */
function scatter(parent, land, count, seed, free, era) {
  const r = rng(seed), tuft = new THREE.ConeGeometry(0.09, 0.3, 4), bloom = new THREE.IcosahedronGeometry(0.11, 0), rock = new THREE.DodecahedronGeometry(0.34, 0), colors = [0xfff6fb, 0xffd33d, 0xff8fb4, 0xb89aff];
  for (let i = 0; i < count; i++) {
    const x = (r() - 0.5) * land.R * 2.3, z = (r() - 0.5) * land.R * 2.3, h = land.height(x, z), k = r();
    if (h < 0.05 || !free(x, z)) continue;
    if (h < 0.3 || k < 0.04) mesh(parent, rock, mat(0xa4a9a2, { flatShading: true }), x, h + 0.08, z, r() * 6).scale.setScalar(0.5 + r());
    else if (k < 0.6) mesh(parent, tuft, era === 4 ? mat(0x7ff5e0, glow(0x14c8b0, 0.5)) : era === 7 ? mat(0xff9ae0, glow(0xe040b0, 0.5)) : mat(era === 3 ? 0x3fa070 : 0x5c9a3c), x, h + 0.14, z).castShadow = false;
    else mesh(parent, bloom, mat(colors[Math.floor(r() * 4)]), x, h + 0.14, z).castShadow = false;
  }
}
function fence(parent, pts, height) {
  const line = curve(pts, false, 1);
  line.forEach((p, i) => {
    mesh(parent, box(0.14, 0.7, 0.14), mat(0x9a6b3f), p[0], height(p[0], p[1]) + 0.35, p[1]);
    if (i) { const a = line[i - 1], l = Math.hypot(p[0] - a[0], p[1] - a[1]), mx = (a[0] + p[0]) / 2, mz = (a[1] + p[1]) / 2; mesh(parent, box(l, 0.08, 0.07), mat(0xb07d4c), mx, height(mx, mz) + 0.52, mz, -Math.atan2(p[1] - a[1], p[0] - a[0])); }
  });
}
function lamp(parent, x, y, z, era) {
  const pool = window.EreverseSky && EreverseSky.pool(era); if (pool) { const q = mesh(parent, new THREE.PlaneGeometry(7, 7).rotateX(-Math.PI / 2), pool, x, y + 0.36, z); q.castShadow = false; }
  if (era === 5) { mesh(parent, cyl(0.16, 0.24, 0.3, 8), mat(0x3a4350), x, y + 0.15, z); mesh(parent, cyl(0.06, 0.08, 2.4, 8), mat(0x3a4350), x, y + 1.3, z); [-0.38, 0.38].forEach(d => { mesh(parent, box(0.4, 0.06, 0.06), mat(0x3a4350), x + d / 2, y + 2.35, z); mesh(parent, new THREE.SphereGeometry(0.2, 10, 8), mat(0xfff0b8, glow(0xffb83d)), x + d, y + 2.55, z); }); return; }
  if (era === 6) { mesh(parent, cyl(0.1, 0.14, 2.2, 10), mat(0xfdfbf6), x, y + 1.1, z); mesh(parent, cyl(0.28, 0.14, 0.2, 10), mat(0xf0bf4a, glow(0x9a6a10, 0.5)), x, y + 2.25, z); mesh(parent, new THREE.SphereGeometry(0.28, 12, 8), mat(0xffffff, glow(0xffe0a0, 0.6)), x, y + 2.6, z); return; }
  if (era === 7) { mesh(parent, cyl(0.05, 0.2, 1.7, 5), mat(0x2d1f5e), x, y + 0.85, z); [0, 1].forEach(i => { const s = mesh(parent, new THREE.OctahedronGeometry(0.42), mat(0xffe9a8, glow(0xffb020, 0.95)), x, y + 2.3, z); s.scale.set(i ? 0.35 : 1, i ? 1.25 : 0.35, 0.35); }); return; }
  if (era === 2) { mesh(parent, cyl(0.07, 0.1, 3, 8), mat(0x59636f), x, y + 1.5, z); mesh(parent, box(1.1, 0.1, 0.16), mat(0x59636f), x + 0.45, y + 3, z); mesh(parent, box(0.55, 0.08, 0.26), mat(0xfff7cf, glow(0xffd86b)), x + 0.75, y + 2.93, z); return; }
  if (era === 3) { mesh(parent, cyl(0.06, 0.16, 2.8, 10), mat(0xffffff), x, y + 1.4, z); mesh(parent, new THREE.TorusGeometry(0.42, 0.07, 6, 24).rotateX(Math.PI / 2), mat(0x8ff4ff, glow(0x22c4e4)), x, y + 2.85, z); return; }
  if (era === 4) { mesh(parent, cyl(0.3, 0.4, 0.24, 6), mat(0xf4f7ff), x, y + 0.12, z); mesh(parent, cyl(0.03, 0.12, 1.9, 6), mat(0x9ff6ff, { emissive: 0x22d4f4, transparent: true, opacity: 0.5 }), x, y + 1.2, z); mesh(parent, new THREE.OctahedronGeometry(0.34), mat(0xe9d2ff, glow(0xa24bff, 0.9)), x, y + 2.5, z); return; }
  mesh(parent, cyl(0.08, 0.11, 2.2, 6), mat(0x3b4258), x, y + 1.1, z); mesh(parent, box(0.36, 0.4, 0.36), mat(0xffe9a8, { emissive: 0xc88a12 }), x, y + 2.3, z); mesh(parent, new THREE.ConeGeometry(0.36, 0.3, 4), mat(0x3b4258), x, y + 2.65, z, Math.PI / 4); }
/* 두 점 사이에 늘어뜨린 깃발 줄 */
function bunting(parent, a, b) {
  const flag = new THREE.ConeGeometry(0.18, 0.42, 3).rotateX(Math.PI), n = Math.max(3, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.6)), cs = [0xe8564a, 0xf6c945, 0x4f9fe0, 0x59b56a];
  for (let i = 0; i <= n; i++) { const u = i / n; mesh(parent, flag, mat(cs[i % 4]), a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - Math.sin(u * Math.PI) * 0.45 - 0.2, a[2] + (b[2] - a[2]) * u).castShadow = false; }
}
/* 뼈대 나무가 보이는 만화풍 집. 앞은 +z */
function cottage(parent, o) {
  const g = new THREE.Group(), w = o.w || 3.6, d = o.d || 2.8, h = o.h || 1.9, beam = mat(0x6b4428), m = (geo, material, x, y, z) => mesh(g, geo, material, x, y, z);
  parent.add(g);
  m(box(w + 0.25, 0.3, d + 0.25), mat(0xa9a397), 0, 0.15, 0);
  m(box(w, h, d), mat(o.wall || 0xf6e8c8), 0, 0.3 + h / 2, 0);
  [-1, 1].forEach(sx => [-1, 1].forEach(sz => m(box(0.16, h, 0.16), beam, sx * w / 2, 0.3 + h / 2, sz * d / 2)));
  [0.36, 0.3 + h].forEach(y => { m(box(w + 0.1, 0.12, 0.1), beam, 0, y, d / 2); m(box(0.1, 0.12, d + 0.1), beam, w / 2, y, 0); });
  [-1, 1].forEach(s => { const b = m(box(0.1, h * 0.75, 0.08), beam, s * w * 0.4, 0.3 + h / 2, d / 2 + 0.02); b.rotation.z = s * 0.55; });
  const rh = o.rh || 1.55;
  m(gable(w + 0.55, d + 0.7, rh), mat(o.roof || 0xd8603f), 0, 0.3 + h, 0);
  m(gable(w + 0.02, d, rh * 0.86), mat(o.wall || 0xf6e8c8), 0, 0.3 + h, 0).scale.x = 1.12;
  m(box(w + 0.7, 0.14, 0.2), beam, 0, 0.3 + h + rh, 0);
  m(box(0.45, 1.25, 0.45), mat(0xa9553f), w * 0.28, 0.3 + h + rh * 0.75, -d * 0.18); m(box(0.58, 0.16, 0.58), mat(0x7a3f30), w * 0.28, 0.3 + h + rh * 0.75 + 0.66, -d * 0.18);
  m(box(0.72, 1.15, 0.1), mat(o.door || 0x3f7a78), 0, 0.88, d / 2 + 0.05); m(box(0.86, 0.1, 0.14), beam, 0, 1.5, d / 2 + 0.06); m(new THREE.SphereGeometry(0.06, 8, 6), mat(0xf6c945), 0.2, 0.86, d / 2 + 0.13);
  const win = (x, y, z, ry) => {
    const p = new THREE.Group(); p.position.set(x, y, z); p.rotation.y = ry; g.add(p);
    mesh(p, box(0.74, 0.7, 0.08), beam, 0, 0, 0); mesh(p, box(0.6, 0.56, 0.1), mat(0xbfe3f7, { emissive: 0x2c5a73 }), 0, 0, 0.01); mesh(p, box(0.06, 0.56, 0.13), beam, 0, 0, 0.01); mesh(p, box(0.6, 0.06, 0.13), beam, 0, 0, 0.01);
    mesh(p, box(0.84, 0.16, 0.24), mat(0x8a5a32), 0, -0.46, 0.09); [-0.24, 0, 0.24].forEach((fx, i) => mesh(p, new THREE.IcosahedronGeometry(0.11, 0), mat([0xff7aa8, 0xffd33d, 0xffffff][i]), fx, -0.33, 0.12));
  };
  if (w > 2.6) { win(-w * 0.3, 1.35, d / 2 + 0.04, 0); win(w * 0.3, 1.35, d / 2 + 0.04, 0); }
  win(w / 2 + 0.04, 1.35, 0, Math.PI / 2); win(-w / 2 - 0.04, 1.35, 0, -Math.PI / 2);
  m(cyl(0.22, 0.2, 0.46, 10), mat(0x9a6b3f), w / 2 + 0.32, 0.23, d / 2 - 0.3);
  return g;
}
/* 굴뚝 연기: 돌려주는 함수를 매 장면 부른다 */
function smoke(parent, x, y, z) {
  const puffs = [0, 1, 2].map(() => { const m = mesh(parent, new THREE.IcosahedronGeometry(0.26, 1), mat(0xffffff, { transparent: true, opacity: 0.6 }), x, y, z); m.castShadow = false; m.userData.keep = true; return m; });
  return t => puffs.forEach((p, i) => { const u = (t * 0.35 + i / 3) % 1; p.position.set(x + u * 0.7, y + u * 2.2, z); p.scale.setScalar(0.5 + u * 1.1 - Math.max(0, u - 0.7) * 3); });
}
/* ---------- 반 섬 마을: 구불구불한 순환길 + 남쪽 부두에서 올라오는 길, 길가에 흩어진 집터 36곳 ---------- */
const VR = 36, cache = {};
function layout(cls) {
  if (cache[cls]) return cache[cls];
  const r = rng(cls * 977 + 13), J = v => (r() - 0.5) * v;
  const loopPts = []; for (let i = 0; i < 11; i++) { const a = Math.PI / 2 + i / 11 * Math.PI * 2, rad = (i ? 18.5 + J(9) : 18); loopPts.push([Math.cos(a) * rad, Math.sin(a) * rad]); }
  const loop = curve(loopPts, true), gate = [0, VR * 0.86];
  const spine = curve([gate, [J(8), 26], loopPts[0]], false), cross = curve([loopPts[0], [J(12), 7], [J(12), -5], loopPts[5]], false);
  const roads = spine.concat(cross, loop), lots = [];
  for (let min = 6.8; lots.length < 36 && min > 5; min -= 0.3)
    for (let t = 0; t < 2500 && lots.length < 36; t++) {
      const a = r() * 6.283, d = Math.sqrt(r()) * 30, x = Math.cos(a) * d, z = Math.sin(a) * d;
      let best = null, bd = 1e9; for (const p of roads) { const q = Math.hypot(p[0] - x, p[1] - z); if (q < bd) { bd = q; best = p; } }
      if (bd < 3.6 || bd > 10 || lots.some(l => Math.hypot(l.x - x, l.z - z) < min)) continue;
      lots.push({ x: x, z: z, road: best });
    }
  lots.sort((a, b) => Math.round(a.z / 9) - Math.round(b.z / 9) || a.x - b.x);
  lots.forEach((l, i) => { l.n = i + 1; l.face = Math.atan2(l.road[0] - l.x, l.road[1] - l.z); l.path = curve([l.road, [(l.road[0] + l.x) / 2 + J(1.6), (l.road[1] + l.z) / 2 + J(1.6)], [l.x, l.z]], false, 0.8); });
  return (cache[cls] = { R: VR, loop: loop, spine: spine, cross: cross, lots: lots, gate: gate, seed: cls * 31 + 5 });
}
/* 집터에서 부두까지 가는 길 (우주선이 달린다) */
function routeToGate(cls, n) {
  const v = layout(cls), l = v.lots[n - 1], near = (line, p) => line.reduce((b, q, i) => Math.hypot(q[0] - p[0], q[1] - p[1]) < Math.hypot(line[b][0] - p[0], line[b][1] - p[1]) ? i : b, 0);
  const home = v.spine.slice().reverse();                  // 순환길 남쪽 끝 → 부두
  if (!l) return [[0, 0], home[0]].concat(home);
  const out = l.path.slice().reverse(), p = l.road, on = line => line.some(q => q === p);
  if (on(v.spine)) return out.concat(v.spine.slice(0, near(v.spine, p) + 1).reverse());
  if (on(v.cross)) return out.concat(v.cross.slice(0, near(v.cross, p) + 1).reverse(), home);
  const i = near(v.loop, p), j = near(v.loop, v.spine[v.spine.length - 1]), n2 = v.loop.length, fwd = (j - i + n2) % n2, step = fwd <= n2 / 2 ? 1 : -1;
  for (let k = i; k !== j; k = (k + step + n2) % n2) out.push(v.loop[k]);
  return out.concat(home);
}
function villageLand(cls, hill) { const v = layout(cls); const land = island({ seed: v.seed, R: v.R, hill: hill, level: 0.45, flat: true, pads: v.lots.map(l => ({ x: l.x, z: l.z, r: 3 })) }); land.level([v.loop.concat([v.loop[0]]), v.spine, v.cross].concat(v.lots.map(l => l.path))); return land; }
/* 마을의 땅·길·나무. detail 이 낮으면(본도 지도의 작은 섬) 소품을 줄인다 */
function villageBase(parent, cls, detail, era) {
  era = era || 1;
  const v = layout(cls), land = villageLand(cls, 6), H = land.height;
  parent.add(terrain(land, detail ? 110 : 56, era));
  v.lots.forEach(l => road(parent, l.path, 0.9, H, era));
  road(parent, v.loop.concat([v.loop[0]]), 2, H, era); road(parent, v.spine, 2.2, H, era); road(parent, v.cross, 1.7, H, era);
  const roads = v.loop.concat(v.spine, v.cross), free = (x, z) => !v.lots.some(l => Math.hypot(l.x - x, l.z - z) < 3.4) && !roads.some(p => Math.hypot(p[0] - x, p[1] - z) < 1.8);
  const r = rng(cls + 71), trees = [];
  for (let i = 0, made = 0; i < 1400 && made < (detail ? 120 : 45); i++) { const x = (r() - 0.5) * 80, z = (r() - 0.5) * 80, h = H(x, z); if (h < 0.3 || !free(x, z)) continue; made++; const s = (detail ? 0.95 : 1.3) + r() * 0.6; trees.push([x, z]); tree(parent, x, h - 0.1, z, s, treeKind(era, r(), r())); }
  if (detail) scatter(parent, land, 900, cls + 5, free, era);
  return { land: land, layout: v, trees: trees };
}
return { ORDER, ERAS, style, SEA, rng, mat, mesh, box, cyl, gable, bake, island, terrain, curve, ribbon, road, sky, treeKind, glow, tree, scatter, fence, lamp, bunting, cottage, smoke, layout, routeToGate, villageBase };
})();
