/* eReverse 건물 모델: 세계지도(world.js)와 1인칭 탐험(explore.js)이 함께 쓴다. three.js(전역 THREE)가 먼저 로드되어 있어야 한다.
   칸 하나 = 1 단위. 쓰는 쪽에서 scale 로 크기를 맞춘다. */
var EreverseModels = (function () {
"use strict";
const M = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, flatShading: true, roughness: 0.85, metalness: 0 }, o || {}));
function h32(s) { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
const SHARED = new Set();
function disposeGroup(g) { g.traverse(o => { if (o.geometry && !SHARED.has(o.geometry)) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (SHARED.has(m)) return; if (m.map) m.map.dispose(); m.dispose(); }); }); }

/* 여러 도형을 하나로 합친다 (색을 주면 꼭짓점 색으로 칠한다). 그리는 횟수를 줄여 휴대폰에서도 가볍게. list: [도형, 색, 행렬] */
function merge(list) {
  const pos = [], nor = [], col = [], c = new THREE.Color(); let colored = false;
  list.forEach(([geo, color, mtx]) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); if (mtx) g.applyMatrix4(mtx);
    const p = g.attributes.position.array, n = g.attributes.normal.array;
    for (let i = 0; i < p.length; i++) { pos.push(p[i]); nor.push(n[i]); }
    if (color != null) { colored = true; c.setHex(color); for (let i = 0; i < p.length; i += 3) col.push(c.r, c.g, c.b); }
    g.dispose();
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  if (colored) out.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return out;
}
/* 뭉게구름 모양 나뭇잎: 크고 작은 둥근 덩어리를 겹친다. r 은 전체 크기 */
const PUFFS = [[0, 0, 0, .72], [.66, -.14, .08, .48], [-.64, -.1, -.06, .52], [.1, -.16, .66, .46], [-.08, -.12, -.66, .46], [.3, .5, .12, .46], [-.34, .44, .1, .42], [.02, .5, -.34, .4]];
function cloudGeo(r, detail) {
  const ball = new THREE.IcosahedronGeometry(1, detail == null ? 1 : detail);
  const g = merge(PUFFS.map(p => [ball, null, new THREE.Matrix4().makeScale(p[3] * r, p[3] * r, p[3] * r).setPosition(p[0] * r, p[1] * r, p[2] * r)]));
  ball.dispose(); return g;
}

/* ---------- 땅 위 건물 모델 (칸 하나 = 1 단위) ---------- */
const T = 0.125, TY = 2.1;
const GC = {}, MC = {};
function sg(key, make) { if (!GC[key]) { GC[key] = make(); SHARED.add(GC[key]); } return GC[key]; }
function sm(key, col, o) { const k = key + col; if (!MC[k]) { MC[k] = M(col, o); SHARED.add(MC[k]); } return MC[k]; }
function part(g, geo, mat, x, y, z, ry) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (ry) m.rotation.y = ry; g.add(m); return m; }
const WALLS = [0xfbf6ec, 0xffe3c2, 0xffd6dd, 0xd9ecff, 0xe3f5d2, 0xfff0a8];
const ROOFS = [0xe8833a, 0xd95d7a, 0x2a9d8f, 0x5b6bc4, 0xc9654a, 0xf6c945, 0x8e6bd1];
const glow = (c) => sm("glow", c, { emissive: c, emissiveIntensity: 0.9 });
let towerBlink = null;
function tileModel(type, v) {
  const g = new THREE.Group(), box = (w, h, d) => sg("b" + w + h + d, () => new THREE.BoxGeometry(w, h, d));
  const roof4 = (r, h) => sg("r" + r + h, () => new THREE.ConeGeometry(r, h, 4));
  if (type === "road") {
    part(g, box(1, 0.08, 1), sm("road", 0x7f8991), 0, 0.04, 0);
    part(g, box(0.1, 0.02, 0.4), sm("dash", 0xf4f7fa), 0, 0.09, 0);
  } else if (type === "garden") {
    part(g, sg("trk", () => new THREE.CylinderGeometry(0.07, 0.09, 0.4, 5)), sm("trk", 0x7a4b2a), 0, 0.2, 0);
    const bl = v % 3 === 0 ? 0xff9ec4 : v % 3 === 1 ? 0x49b86e : 0xffc94d;
    part(g, sg("cloudCrown", () => cloudGeo(0.36)), sm("leaf", bl, { flatShading: false }), 0, 0.64, 0, (v % 6) * 1.05);
  } else if (type === "cabin") {
    part(g, box(0.8, 0.5, 0.7), sm("cab", 0xc98b4e), 0, 0.25, 0);
    part(g, roof4(0.65, 0.42), sm("cabr", 0x7d4b2a), 0, 0.71, 0, Math.PI / 4);
    part(g, box(0.16, 0.26, 0.04), sm("door", 0x4b2e1a), 0, 0.13, 0.36);
    part(g, box(0.1, 0.4, 0.1), sm("chim", 0x8c8c8c), 0.25, 0.75, 0);
  } else if (type === "house") {
    part(g, box(0.8, 0.6, 0.7), sm("wall", WALLS[v % WALLS.length]), 0, 0.3, 0);
    part(g, roof4(0.7, 0.5), sm("roof", ROOFS[v % ROOFS.length]), 0, 0.85, 0, Math.PI / 4);
    part(g, box(0.16, 0.3, 0.04), sm("door", 0x7a4b2a), 0, 0.15, 0.36);
    part(g, box(0.16, 0.16, 0.04), glow(0xffe08a), -0.25, 0.38, 0.36);
    part(g, box(0.16, 0.16, 0.04), glow(0xffe08a), 0.25, 0.38, 0.36);
  } else if (type === "shop") {
    part(g, box(0.95, 0.62, 0.8), sm("shop", 0xf1e3bd), 0, 0.31, 0);
    const aw = part(g, box(1.0, 0.1, 0.42), sm("aw", 0x2f7fc1), 0, 0.62, 0.42); aw.rotation.x = 0.35;
    part(g, box(0.5, 0.3, 0.04), glow(0xbfe6f5), -0.12, 0.28, 0.41);
    part(g, box(0.2, 0.42, 0.04), sm("sdoor", 0x6b4a2c), 0.33, 0.21, 0.41);
    part(g, box(0.9, 0.06, 0.76), sm("shopt", 0xe05a4e), 0, 0.65, 0);
  } else if (type === "school") {
    part(g, box(1.0, 0.7, 0.82), sm("sch", 0xf0d27c), 0, 0.35, 0);
    part(g, roof4(0.82, 0.5), sm("schr", 0xb34a33), 0, 0.97, 0, Math.PI / 4);
    part(g, sg("clk", () => new THREE.CylinderGeometry(0.12, 0.12, 0.04, 14)), sm("clk", 0xffffff), 0, 0.78, 0.42).rotation.x = Math.PI / 2;
    part(g, box(0.22, 0.34, 0.04), sm("sdr", 0x5b3a20), 0, 0.17, 0.42);
    part(g, sg("pole", () => new THREE.CylinderGeometry(0.02, 0.02, 0.6, 4)), sm("pole", 0x444444), 0.3, 1.35, 0);
    part(g, box(0.28, 0.16, 0.02), sm("flag", 0xe04b4b), 0.45, 1.55, 0);
  } else if (type === "fountain") {
    part(g, sg("fb", () => new THREE.CylinderGeometry(0.46, 0.5, 0.18, 12)), sm("fb", 0xa7b0b8), 0, 0.09, 0);
    part(g, sg("fw", () => new THREE.CylinderGeometry(0.4, 0.4, 0.04, 12)), sm("fw", 0x6fc3e8, { emissive: 0x2a8fc0, emissiveIntensity: 0.5 }), 0, 0.19, 0);
    part(g, sg("fc", () => new THREE.CylinderGeometry(0.06, 0.08, 0.5, 6)), sm("fc", 0xd3dae0), 0, 0.42, 0);
    part(g, sg("fj", () => new THREE.ConeGeometry(0.2, 0.34, 8, 1, true)), sm("fj", 0xbfe9fb, { emissive: 0x8fd6f5, emissiveIntensity: 0.6, transparent: true, opacity: 0.8 }), 0, 0.72, 0);
  } else if (type === "tower") {
    part(g, box(0.62, 2.3, 0.62), sm("twr", 0x5d7388), 0, 1.15, 0);
    part(g, box(0.74, 0.12, 0.74), sm("twt", 0x3f5366), 0, 2.36, 0);
    for (let i = 0; i < 4; i++) { part(g, box(0.5, 0.14, 0.04), glow(0xa9dcf5), 0, 0.5 + i * 0.5, 0.32); part(g, box(0.04, 0.14, 0.5), glow(0xa9dcf5), 0.32, 0.5 + i * 0.5, 0); }
    if (!towerBlink) { towerBlink = M(0xff4444, { emissive: 0xff2222, emissiveIntensity: 1 }); SHARED.add(towerBlink); }
    part(g, sg("tb", () => new THREE.SphereGeometry(0.08, 8, 6)), towerBlink, 0, 2.5, 0);
  }
  return g;
}
function nameSprite(text, w, h) {
  const cv = document.createElement("canvas"); cv.width = 512; cv.height = 128;
  const x = cv.getContext("2d"); x.scale(2, 2);   // 글자가 또렷하게 보이도록 두 배로 그린다
  x.fillStyle = "rgba(10,14,40,.72)"; x.beginPath(); if (x.roundRect) x.roundRect(4, 8, 248, 48, 24); else x.rect(4, 8, 248, 48); x.fill();
  x.font = "700 28px 'Jua','Noto Sans KR',sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#fff4c2"; x.fillText(text, 128, 33);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: Object.assign(new THREE.CanvasTexture(cv), { anisotropy: 4 }), transparent: true, depthWrite: false }));
  sp.scale.set(w || 0.95, h || 0.24, 1); return sp;
}

return { T, TY, merge, cloudGeo, tileModel, nameSprite, ROOFS, WALLS, SHARED, dispose: disposeGroup, h32, M, part, sm, sg,
  tick(t) { if (towerBlink) towerBlink.emissiveIntensity = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * 3)); } };
})();
