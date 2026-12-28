/* 본도 건물의 디자인 2~4번. 5~7번은 civic2.js. 단계가 오르면 장식이 느는 것이 아니라 건축 양식이 통째로 바뀐다.
   2 현대 도시(벽돌·콘크리트·통유리), 3 첨단 도시(하얀 곡선·유리·옥상 정원), 4 미래 도시(떠 있는 구조물·빛).
   three.js, models.js, land.js 가 먼저 로드되어 있어야 한다. 돌려주는 group.userData.anim 의 함수를 매 장면 부른다. */
var EreverseCivic = (function () {
"use strict";
const MORE = {};                                          // civic2.js 가 5~7번 시대를 채운다
const T = THREE, L = () => EreverseLand, PI = Math.PI;
const cyl = (a, b, h, n, open) => new T.CylinderGeometry(a, b, h, n || 28, 1, !!open), box = (w, h, d) => new T.BoxGeometry(w, h, d), ball = (r, a, b) => new T.SphereGeometry(r, a || 20, b || 14);
const torus = (r, t, n) => new T.TorusGeometry(r, t, 8, n || 56).rotateX(PI / 2), polar = (r, a) => [Math.cos(a) * r, Math.sin(a) * r];
const gl = (c, k) => ({ emissive: c, emissiveIntensity: k || 0.7 }), clear = (o, c, k) => Object.assign({ transparent: true, opacity: o, depthWrite: false, side: T.DoubleSide }, c ? gl(c, k) : {});
const GLASS = 0x8fd3f2, GL = gl(0x1b5a7d, 0.6), CYAN = 0x6ff2ff, CY = gl(0x22c4e4, 0.85), WHITE = 0xf7f9fc, GREEN = 0x5cab4c;
const HUE = { school: 0xf28a3c, library: 0x3f7fd0, plaza: 0x2fae7a, gym: 0x58b947, post: 0xe0483c };
/* 고리 모양 판 */
function ring(ro, ri, h) { const s = new T.Shape(); s.absarc(0, 0, ro, 0, PI * 2, false); const p = new T.Path(); p.absarc(0, 0, ri, 0, PI * 2, true); s.holes.push(p); return new T.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 36 }).rotateX(-PI / 2); }
const maker = g => (geo, c, x, y, z, o) => L().mesh(g, geo, L().mat(c, o), x, y, z);
/* 두 점을 잇는 막대 */
function bar(g, a, b, r, c, o) { const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), m = L().mesh(g, cyl(r, r, d.length(), 6), L().mat(c, o), 0, 0, 0); m.position.copy(A).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); return m; }
/* 층층이 통유리와 바닥판이 있는 현대식 건물 */
function block(g, x, y, z, w, d, n, wall, ry) {
  const b = new T.Group(), m = maker(b); b.position.set(x, y, z); b.rotation.y = ry || 0; g.add(b);
  for (let i = 0; i < n; i++) {
    const h = i * 1.15; m(box(w, 0.32, d), wall, 0, h + 0.16, 0); m(box(w - 0.24, 0.83, d - 0.24), GLASS, 0, h + 0.73, 0, GL);
    for (let k = 0; k <= Math.round(w); k++) m(box(0.12, 0.83, d - 0.1), wall, -w / 2 + 0.12 + k * (w - 0.24) / Math.round(w), h + 0.73, 0);
    for (let k = 1; k < Math.round(d); k++) m(box(w - 0.1, 0.83, 0.12), wall, 0, h + 0.73, -d / 2 + k * d / Math.round(d));
  }
  m(box(w + 0.16, 0.3, d + 0.16), 0xe9ecf0, 0, n * 1.15 + 0.15, 0); m(box(w - 0.4, 0.06, d - 0.4), 0x9aa3ad, 0, n * 1.15 + 0.32, 0);
  return b;
}
function vent(g, x, y, z) { const m = maker(g); m(box(0.8, 0.5, 0.6), 0xb9c1ca, x, y + 0.25, z); m(cyl(0.2, 0.2, 0.1, 10), 0x59636f, x, y + 0.55, z); }

/* ---------- 2단계: 현대 도시 ---------- */
const MODERN = {
  school(g, m) {                                      // 벽돌 캠퍼스와 디지털 시계탑, 육상 트랙
    block(g, -0.6, 0.3, -2, 7, 2.6, 3, 0xc9714a); block(g, 3.1, 0.3, 0.8, 2.4, 3.4, 2, 0xe8d9c4);
    m(box(1.5, 6.4, 1.5), 0xf0e6d6, -3.4, 3.5, -0.4); m(box(1.1, 1.1, 1.56), 0x1d2a3d, -3.4, 5.8, -0.4); m(box(1.56, 1.1, 1.1), 0x1d2a3d, -3.4, 5.8, -0.4);
    [[0.79, 0], [0, 0.79]].forEach(p => [-0.28, 0.28].forEach(o => m(box(p[0] ? 0.05 : 0.24, 0.55, p[0] ? 0.24 : 0.05), 0xffd54a, -3.4 + p[0] + (p[0] ? 0 : o), 5.8, -0.4 + p[1] + (p[0] ? o : 0), gl(0xffa800))));
    const tr = m(ring(1.6, 1, 0.08), 0xc75b41, -0.9, 0.32, 2.6); tr.scale.x = 1.35; m(cyl(1, 1, 0.08), GREEN, -0.9, 0.35, 2.6).scale.x = 1.4;
    vent(g, 0.6, 4.1, -2); vent(g, -1.6, 4.1, -2.2);
  },
  library(g, m) {                                     // 어긋나게 쌓은 책 같은 유리 상자
    [[0, 0, 6, 4.2, 0x3f7fd0, 0], [0.7, -0.4, 5, 3.6, 0xf2f0ea, 0.16], [-0.5, 0.2, 5.4, 3.4, 0xf0b63c, -0.12], [0.5, -0.3, 4, 3, 0xd9604f, 0.1]].forEach((b, i) => block(g, b[0], 0.3 + i * 1.5, b[1] - 0.5, b[2], b[3], 1, b[4], b[5]));
    for (let i = 0; i < 4; i++) m(box(3 - i * 0.2, 0.14, 0.45), 0xd7dbe0, 0, 0.72 - i * 0.14 + 0.05, 2 + i * 0.42);
    [-3.6, 3.8].forEach(x => { m(box(0.4, 1.7, 1.1), 0x3f7fd0, x, 1.1, 2.2); m(box(0.42, 1.4, 0.2), 0xffffff, x, 1.1, 2.2); });
  },
  plaza(g, m) {                                       // 반원 계단 광장, 대형 전광판, 바닥 분수
    for (let i = 0; i < 5; i++) { const o = 4.8 - i * 0.5, s = new T.Shape(); s.absarc(0, 0, o, 0.1, PI - 0.1, false); s.absarc(0, 0, o - 0.52, PI - 0.1, 0.1, true); m(new T.ExtrudeGeometry(s, { depth: 2 - i * 0.36, bevelEnabled: false, curveSegments: 24 }).rotateX(-PI / 2), i % 2 ? 0x4f9fe0 : 0xe6eaef, 0, 0.3, 0.6); }
    m(cyl(2, 2, 0.12), 0x5b6675, 0, 0.36, 0.6); m(torus(1.5, 0.07), 0x9fe6ff, 0, 0.44, 0.6, CY);
    for (let i = 0; i < 10; i++) { const p = polar(1.5, i * 0.628); m(new T.ConeGeometry(0.1, 1.3, 6), 0xe2f7ff, p[0], 1.05, 0.6 + p[1], clear(0.7, 0x3aa0c8)); }
    [-1.6, 1.6].forEach(x => m(box(0.2, 5, 0.2), 0x3b4454, x, 2.8, -3.6)); m(box(4.6, 2.6, 0.3), 0x232c3b, 0, 5, -3.6); m(box(4.2, 2.2, 0.1), 0x4fc3f0, 0, 5, -3.42, gl(0x1c7fb5));
    m(box(1.6, 0.9, 0.06), 0xffd54a, -0.9, 5.2, -3.36, gl(0xffa800)); m(ball(0.55, 14, 10), 0xff7a59, 1.1, 5, -3.4, gl(0xd4452a)).scale.z = 0.1;
    [-3.4, 3.4].forEach(x => { m(box(1.9, 0.14, 1.4), 0x2fae7a, x, 2, 2.6); m(box(0.12, 1.7, 0.12), 0x3b4454, x, 1.15, 2.6); m(box(1.2, 0.5, 0.8), 0xf3f5f7, x, 0.55, 2.6); });
  },
  gym(g, m) {                                         // 타원 경기장: 관중석, 잔디 구장, 조명탑
    const bowl = new T.Group(), b = maker(bowl); g.add(bowl); bowl.scale.set(1.15, 1, 0.86); bowl.position.y = 0.3;
    b(ring(4.5, 3.9, 2.6), 0xe6eaef, 0, 0, 0); [[3.9, 3.4, 2], [3.4, 2.95, 1.45], [2.95, 2.5, 0.9]].forEach((r, i) => b(ring(r[0], r[1], r[2]), [0x4f9fe0, 0xf5f7fa, 0x4f9fe0][i], 0, 0, 0));
    b(ring(4.75, 3.7, 0.2), 0x58b947, 0, 2.7, 0); for (let i = 0; i < 28; i++) { const p = polar(4.55, i * 0.2244); b(box(0.16, 2.6, 0.16), 0x8e99a8, p[0], 1.3, p[1]); }
    b(cyl(2.5, 2.5, 0.1), 0x4fa845, 0, 0.2, 0); b(torus(0.7, 0.04), 0xffffff, 0, 0.27, 0); b(box(0.06, 0.04, 4.6), 0xffffff, 0, 0.27, 0);
    [[-4, -3], [4, -3], [-4, 3], [4, 3]].forEach(p => { m(cyl(0.12, 0.18, 5.6, 8), 0x7b8696, p[0] * 1.1, 3, p[1]); m(box(1.3, 0.8, 0.25), 0xfff7cf, p[0] * 1.08, 5.9, p[1], gl(0xffd86b)).rotation.y = Math.atan2(-p[0], -p[1]); });
  },
  post(g, m) {                                        // 물류센터: 톱니지붕, 하역장, 배송 트럭
    block(g, 2.2, 0.3, -1.6, 2.8, 3, 3, 0xf3f5f7); m(box(5, 2.4, 4), 0xe0483c, -1.8, 1.5, -1); m(box(5.04, 0.4, 4.04), 0xffffff, -1.8, 1.9, -1);
    for (let i = 0; i < 4; i++) { const s = new T.Shape(); s.moveTo(0, 0); s.lineTo(1.2, 0); s.lineTo(0, 0.9); s.closePath(); m(new T.ExtrudeGeometry(s, { depth: 3.8, bevelEnabled: false }), 0xdfe4ea, -4.2 + i * 1.2, 2.7, -2.9); m(box(0.05, 0.7, 3.6), GLASS, -4.22 + i * 1.2, 3.1, -1, GL); }
    [-3.5, -1.8, -0.1].forEach(x => { m(box(1.2, 1.4, 0.1), 0x3d4756, x, 1.05, 1.02); m(box(1.3, 0.14, 0.6), 0xffd54a, x, 1.9, 1.25); });
    [[-3, 2.8, 0xffffff], [-0.4, 3.2, 0xffffff]].forEach(t => { m(box(1.1, 1.1, 1.7), t[2], t[0], 1, t[1]); m(box(1.12, 0.3, 1.72), 0xe0483c, t[0], 0.9, t[1]); m(box(1, 0.8, 0.6), 0xe0483c, t[0], 0.85, t[1] + 1.15); m(box(0.9, 0.35, 0.1), 0x24344a, t[0], 1.05, t[1] + 1.42); [-0.5, 1].forEach(z => m(cyl(0.22, 0.22, 1.2, 12).rotateZ(PI / 2), 0x23272f, t[0], 0.5, t[1] + z)); });
    m(box(1.7, 1.1, 0.12), 0xffffff, 2.2, 3.1, -0.02); m(box(1.2, 0.12, 0.16), 0xe0483c, 2.2, 3.1, 0.02);
  }
};
/* ---------- 3단계: 첨단 도시 ---------- */
function rimTree(g, x, y, z, s) { L().tree(g, x, y, z, s, 5); }
const SMART = {
  school(g, m, anim) {                                // 고리 모양 캠퍼스, 옥상 정원, 가운데 천체관
    [[4.7, 2.7, 0.4], [4.5, 2.9, 2]].forEach((r, i) => { m(ring(r[0], r[1], 0.3), WHITE, 0, r[2], 0); m(ring(r[0] - 0.25, r[1] + 0.2, 1.3), GLASS, 0, r[2] + 0.3, 0, GL); });
    m(ring(4.8, 2.6, 0.3), WHITE, 0, 3.6, 0); m(ring(4.5, 2.9, 0.12), GREEN, 0, 3.88, 0); m(torus(4.82, 0.07), CYAN, 0, 3.75, 0, CY);
    for (let i = 0; i < 7; i++) { const p = polar(3.7, i * 0.9); rimTree(g, p[0], 3.95, p[1], 0.55); }
    m(cyl(0.5, 0.9, 1.8), WHITE, 0, 1.2, 0); m(ball(1.7), 0xf28a3c, 0, 3.4, 0); m(torus(1.75, 0.08), WHITE, 0, 3.4, 0);
    const o = new T.Group(); o.position.y = 3.4; o.rotation.z = 0.4; g.add(o); o.userData.move = 1; const m2 = maker(o); m2(torus(2.3, 0.05), CYAN, 0, 0, 0, CY); m2(ball(0.28, 12, 8), 0xffffff, 2.3, 0, 0); anim.push(t => o.rotation.y = t * 0.8);
  },
  library(g, m) {                                     // 펼친 책 모양의 하얀 곡선 지붕
    m(box(6.4, 2.7, 3.8), GLASS, 0, 1.75, -0.4, GL); for (let i = 0; i < 9; i++) m(box(0.1, 2.7, 3.9), WHITE, -3.2 + i * 0.8, 1.75, -0.4);
    m(box(6.5, 0.1, 3.9), WHITE, 0, 1.75, -0.4);
    [[0, 0.42, WHITE, 5.4], [0.45, 0.16, 0x3f7fd0, 5.2], [0.64, 0.4, WHITE, 5]].forEach(p => { const s = new T.Shape(), h = p[1]; s.moveTo(0, 0); s.quadraticCurveTo(1.4, 1.7, 4.9, 1.5); s.lineTo(4.9, 1.5 + h); s.quadraticCurveTo(1.4, 1.7 + h, 0, h); s.quadraticCurveTo(-1.4, 1.7 + h, -4.9, 1.5 + h); s.lineTo(-4.9, 1.5); s.quadraticCurveTo(-1.4, 1.7, 0, 0); m(new T.ExtrudeGeometry(s, { depth: p[3], bevelEnabled: false, curveSegments: 14 }).translate(0, 0, -p[3] / 2), p[2], 0, 3 + p[0], -0.4); });
    [-3.6, -2.2, 2.2, 3.6].forEach((x, i) => m(box(1, 0.05, 3.4), CYAN, x, 5.62 - (Math.abs(x) < 3 ? 0.12 : 0), -0.4, CY));
    m(cyl(1.5, 1.5, 0.12), 0x7fdcf5, 0, 0.42, 3.2, CY).scale.z = 0.6; rimTree(g, -4, 0.35, 2.6, 0.9); rimTree(g, 4, 0.35, 2.6, 0.9);
  },
  plaza(g, m) {                                       // 슈퍼트리 정원과 공중 산책로
    [[0, -0.6, 7, 2.6, 0xc86bd6], [-3, 1.4, 4.8, 1.8, 0x35c3a4], [3, 1.2, 5.6, 2, 0xf0a83c]].forEach(t => {
      m(cyl(0.28, 0.6, t[2], 12), 0x3f9a5a, t[0], t[2] / 2 + 0.3, t[1]);
      for (let i = 0; i < 14; i++) { const a = i * 0.4488, p = polar(t[3], a), q = polar(0.3, a), y = t[2] + 0.3, n = polar(t[3] * 0.55, a); bar(g, [t[0] + q[0], y - 1.6, t[1] + q[1]], [t[0] + n[0], y - 0.4, t[1] + n[1]], 0.06, t[4]); bar(g, [t[0] + n[0], y - 0.4, t[1] + n[1]], [t[0] + p[0], y + 0.5, t[1] + p[1]], 0.06, t[4]); }
      m(torus(t[3], 0.08), 0xffffff, t[0], t[2] + 0.8, t[1], gl(t[4])); m(torus(t[3] * 0.55, 0.06), t[4], t[0], t[2] - 0.1, t[1], gl(t[4], 0.5)); m(cyl(t[3] * 0.94, t[3] * 0.94, 0.05), t[4], t[0], t[2] + 0.74, t[1], clear(0.35, t[4], 0.4));
    });
    m(ring(3.5, 3, 0.16), WHITE, 0, 3, 0.6); m(torus(3.5, 0.05), CYAN, 0, 3.35, 0.6, CY); m(ring(3.9, 1.4, 0.1), 0x7fdcf5, 0, 0.36, 0.6, gl(0x1c87a8));
  },
  gym(g, m) {                                         // 조개껍데기 같은 하얀 돔
    const s = new T.Group(), b = maker(s); g.add(s); s.scale.set(5, 3.6, 3.7); s.position.y = 0.35;
    b(ball(0.93, 32, 14), GLASS, 0, 0, 0, GL);
    for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.33; const sh = b(new T.TorusGeometry(1, 0.055, 6, 30, PI), i === 4 ? 0x58b947 : WHITE, 0, 0, 0); sh.rotation.x = a; }
    [-1, 1].forEach(k => { const sh = b(new T.SphereGeometry(1.02, 24, 12, 0, PI * 2, 0, 0.62), WHITE, 0, 0, 0); sh.rotation.x = k * 0.95; });
    m(torus(1, 0.02), CYAN, 0, 0.5, 0, CY).scale.set(5.15, 6, 3.85); m(box(2, 1.3, 0.8), WHITE, 0, 1, 3.6); m(box(1.5, 0.95, 0.1), CYAN, 0, 0.95, 4.02, CY);
    const tr = m(ring(5.8, 5.4, 0.1), 0x58b947, 0, 0.32, 0); tr.scale.z = 0.86;
  },
  post(g, m, anim) {                                  // 드론 우체국: 착륙판이 달린 탑
    m(cyl(1.1, 1.5, 7.6), WHITE, 0, 4.1, 0); for (let i = 0; i < 5; i++) m(cyl(1.42 - i * 0.07, 1.46 - i * 0.07, 0.5), GLASS, 0, 1.6 + i * 1.3, 0, GL);
    [[2, 2.4, 0.4], [3.7, 2.1, 2.5], [5.4, 1.8, 4.6], [7.9, 2.3, 0]].forEach((p, i) => { const q = i === 3 ? [0, 0] : polar(1.9, p[2]); m(cyl(p[1], p[1] * 0.75, 0.3), WHITE, q[0], p[0], q[1]); m(torus(p[1], 0.07), i % 2 ? CYAN : 0xe0483c, q[0], p[0] + 0.12, q[1], i % 2 ? CY : gl(0xc02a1f)); m(cyl(p[1] * 0.45, p[1] * 0.45, 0.04), 0xe0483c, q[0], p[0] + 0.17, q[1]); });
    m(ring(4.6, 3.2, 1.1), WHITE, 0, 0.35, 0); m(ring(4.65, 3.15, 0.3), GLASS, 0, 0.8, 0, GL); m(ring(4.4, 3.4, 0.08), GREEN, 0, 1.45, 0);
    for (let i = 0; i < 4; i++) { const d = drone(g, 0xe0483c); d.userData.move = 1; anim.push(t => { const a = t * (0.5 + i * 0.07) + i * 1.57, r = 3.2 + i * 0.4; d.position.set(Math.cos(a) * r, 4 + i * 1.3 + Math.sin(t * 2 + i) * 0.3, Math.sin(a) * r); d.rotation.y = -a; }); }
  }
};
function drone(g, c) { const d = new T.Group(), m = maker(d); g.add(d); m(box(0.5, 0.18, 0.36), 0xffffff, 0, 0, 0); m(box(0.34, 0.28, 0.34), c, 0, -0.24, 0); [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(p => m(cyl(0.2, 0.2, 0.03, 12), 0x38455a, p[0] * 0.38, 0.12, p[1] * 0.32)); return d; }
/* ---------- 4단계: 미래 도시 ---------- */
const FUTURE = {
  school(g, m, anim) {                                // 지식의 행성: 떠 있는 유리 구와 궤도 교실
    m(ball(2.3, 28, 20), 0x6fb8ff, 0, 4.4, 0, clear(0.45, 0x2a7fe0, 0.6)); m(ball(1.2), 0xffb45c, 0, 4.4, 0, gl(0xff8a1c, 0.8)); [2.2, 4.4, 6.6].forEach(y => { const r = Math.sqrt(Math.max(0.2, 5.3 - (y - 4.4) ** 2)); m(torus(r, 0.05), WHITE, 0, y, 0); });
    m(cyl(0.25, 1.1, 1.8, 24), CYAN, 0, 1.4, 0, clear(0.45, 0x22c4e4));
    [[3.5, 0.35, 0.5, 3], [4.3, -0.5, -0.35, 4]].forEach((o, k) => { const tilt = new T.Group(), s = new T.Group(), b = maker(s); tilt.position.y = 4.4; tilt.rotation.set(o[1], 0, o[1] / 1.4); tilt.add(s); g.add(tilt); tilt.userData.move = 1; b(torus(o[0], 0.05), k ? 0xc79bff : CYAN, 0, 0, 0, k ? gl(0x8a4bff) : CY); for (let i = 0; i < o[3]; i++) { const p = polar(o[0], i / o[3] * 6.283); b(ball(0.5, 14, 10), WHITE, p[0], 0, p[1]).scale.y = 0.6; b(cyl(0.52, 0.52, 0.1, 18), k ? 0xc79bff : 0xffb45c, p[0], 0, p[1], gl(k ? 0x8a4bff : 0xff8a1c)); } anim.push(t => s.rotation.y = t * o[2]); });
  },
  library(g, m, anim) {                               // 빛의 책장: 빛기둥을 감아 오르는 홀로그램 책장
    m(cyl(0.35, 0.5, 9), 0xd9fbff, 0, 5, 0, gl(0x54dcff, 0.9)); m(cyl(1, 1.3, 9), CYAN, 0, 5, 0, clear(0.16, 0x22c4e4)); 
    for (let f = 0; f < 4; f++) {                     // 층층이 떠서 도는 원형 서가
      const s = new T.Group(), b = maker(s), r = [3.7, 3.1, 2.5, 1.9][f], y = 1.5 + f * 2; s.userData.move = 1; g.add(s); s.position.y = y;
      b(ring(r, r - 1, 0.2), WHITE, 0, 0, 0); b(torus(r, 0.06), f % 2 ? 0xc79bff : CYAN, 0, 0.1, 0, f % 2 ? gl(0x8a4bff) : CY);
      const n = Math.round(r * 7); for (let i = 0; i < n; i++) { if (i % 7 === 6) continue; const a = i / n * 6.283, p = polar(r - 0.5, a), h = 0.8 + (i * 5 % 4) * 0.1; b(box(0.6, h, 0.34), [0x3f7fd0, 0x8fd3f2, 0xf5f8ff, 0x7a6be0][i % 4], p[0], 0.2 + h / 2, p[1], gl([0x173f80, 0x1b7aa0, 0x556080, 0x3a2f9a][i % 4], 0.5)).rotation.y = -a; }
      anim.push(t => { s.rotation.y = t * (f % 2 ? -0.18 : 0.18); s.position.y = y + Math.sin(t + f) * 0.1; });
    }
    m(new T.OctahedronGeometry(0.9), 0xffffff, 0, 10.4, 0, gl(0x54dcff)); 
  },
  plaza(g, m, anim) {                                 // 에너지 나무: 빛나는 줄기와 떠 있는 잎 구슬
    for (let i = 0; i < 7; i++) { const a = i * 0.8976, p = polar(1.5, a), q = polar(0.35, a + 0.8), e = polar(2.4, a + 1.3); bar(g, [p[0], 0.8, p[1]], [q[0], 3.6, q[1]], 0.16, WHITE); bar(g, [q[0], 3.6, q[1]], [e[0], 6.2, e[1]], 0.1, 0x9ffff0, gl(0x1fd6a8)); }
    [[0, 7.4, 0, 1.7], [2.2, 6.5, 0.8, 1.2], [-1.9, 6.7, 1.2, 1.25], [0.5, 6.3, -2.2, 1.2], [-1.5, 6.1, -1.5, 0.95], [1, 6, 2.4, 0.9]].forEach((o, i) => { m(ball(o[3], 18, 12), i % 2 ? 0x7dffd0 : 0x9fe8ff, o[0], o[1], o[2], clear(0.5, i % 2 ? 0x12c98e : 0x22a4e4)); m(ball(o[3] * 0.42, 10, 8), 0xffffff, o[0], o[1], o[2], gl(0x9fffe0)); });
    const s = new T.Group(), b = maker(s); g.add(s); s.userData.move = 1; for (let i = 0; i < 12; i++) { const p = polar(3.2 + (i % 3) * 0.5, i * 0.524); b(new T.OctahedronGeometry(0.18), 0xd8fff2, p[0], 2 + (i * 7 % 5) * 0.9, p[1], gl(0x1fe0a8)); } anim.push(t => { s.rotation.y = t * 0.3; s.position.y = Math.sin(t) * 0.3; });
    [2.2, 3.3, 4.3].forEach(r => m(torus(r, 0.06), 0x9ffff0, 0, 0.8, 0, gl(0x1fd6a8)));
  },
  gym(g, m, anim) {                                   // 무중력 경기장: 도는 고리와 빛나는 구장
    m(cyl(2.6, 2.6, 0.14), 0x8dff9a, 0, 3.4, 0, clear(0.55, 0x2fd84a)); m(torus(2.6, 0.1), WHITE, 0, 3.4, 0); m(torus(0.9, 0.05), 0xffffff, 0, 3.5, 0, gl(0xffffff)); [-1, 1].forEach(k => m(new T.TorusGeometry(0.55, 0.08, 8, 24).rotateY(PI / 2), 0xffd54a, k * 2.3, 4.6, 0, gl(0xffa800)));
    [[3.7, 0.42, 0.32, 0.9, WHITE], [4.5, 0.2, -0.28, -0.6, 0x8dff9a]].forEach((o, k) => { const tilt = new T.Group(), s = new T.Group(), b = maker(s); tilt.add(s); g.add(tilt); tilt.userData.move = 1; tilt.position.y = 3.9; tilt.rotation.set(o[2], 0, o[2]); b(new T.TorusGeometry(o[0], o[1], 10, 60).rotateX(PI / 2), o[4], 0, 0, 0, k ? gl(0x2fd84a) : undefined); for (let i = 0; i < 10; i++) { const p = polar(o[0], i * 0.628); b(box(0.5, o[1] * 2.3, 0.5), k ? WHITE : 0x3a4a68, p[0], 0, p[1]).rotation.y = -i * 0.628; } anim.push(t => s.rotation.y = t * o[3] * 0.5); });
    m(ball(0.5), 0xffffff, 0, 5.6, 0, gl(0xffe27a)); m(cyl(0.2, 1.2, 2.4), 0x8dff9a, 0, 1.9, 0, clear(0.4, 0x2fd84a));
  },
  post(g, m, anim) {                                  // 순간이동 문: 빛의 막과 드나드는 소포
    const p0 = new T.Group(), b = maker(p0); g.add(p0); p0.position.y = 4.6; p0.rotation.y = PI / 4; p0.userData.move = 1;
    b(new T.TorusGeometry(3.3, 0.42, 12, 60), WHITE, 0, 0, 0); b(new T.TorusGeometry(3.3, 0.14, 8, 60), 0xff8a7a, 0, 0, 0.36, gl(0xff3b28)); b(new T.CircleGeometry(3, 48), 0xff9ad0, 0, 0, 0, clear(0.4, 0xd038a0)); b(new T.CircleGeometry(1.7, 40), 0xffe0f2, 0, 0, 0.05, clear(0.5, 0xff70c0));
    for (let i = 0; i < 12; i++) { const p = polar(3.75, i * 0.524), q = b(box(0.5, 0.7, 0.8), i % 3 ? 0xdfe6f2 : 0xe0483c, p[0], p[1], 0); q.rotation.z = i * 0.524; }
    [-1, 1].forEach(k => { b(box(0.9, 1.4, 1.5), WHITE, k * 2.2, -3.6, 0); });
    for (let i = 0; i < 4; i++) { const s = b(box(0.6, 0.45, 0.6), [0xffffff, 0xffd54a, 0xe0483c, CYAN][i], 0, 0, 0, i === 3 ? CY : undefined); s.userData.keep = true; anim.push(t => { const u = ((t * 0.22 + i / 4) % 1) * 2 - 1; s.position.set(Math.sin(i * 2) * 0.9, Math.cos(i * 3) * 0.8, u * 4.6); s.scale.setScalar(Math.max(0.01, Math.min(1, (1 - Math.abs(u)) * 4))); s.rotation.y = t + i; }); }
  }
};
/* 움직이지 않는 조각은 합치고, 움직이는 묶음은 묶음 안에서만 합친다 */
function pack(g) { const moving = []; g.children.slice().forEach(c => { if (c.userData.move) { moving.push(c); g.remove(c); } }); L().bake(g); moving.forEach(c => g.add(c)); return g; }
function ground(g, m, lv, id) {
  if (lv === 2) { m(cyl(6, 6.2, 0.3, 8), 0xd3d8de, 0, 0.15, 0); m(cyl(5.4, 5.4, 0.04, 8), 0xbfc6ce, 0, 0.32, 0); for (let i = 0; i < 8; i++) { if (i === 1 || i === 2) continue; const a = i * 0.785 + 0.39, p = polar(5.35, a); m(box(2.4, 0.5, 0.45), 0x4f9440, p[0], 0.5, p[1]).rotation.y = -a + PI / 2; } }
  else if (lv === 3) { m(cyl(6.2, 6.4, 0.3, 56), WHITE, 0, 0.15, 0); m(cyl(5.7, 5.7, 0.06, 56), 0x86cf74, 0, 0.31, 0); m(cyl(5, 5, 0.06, 56), 0xe9eef4, 0, 0.33, 0); m(torus(6.2, 0.07), CYAN, 0, 0.3, 0, CY); }
  else { m(cyl(5.4, 4.2, 0.5, 6), WHITE, 0, 0.35, 0); m(cyl(5.45, 5.45, 0.12, 6), 0x33498f, 0, 0.62, 0); m(cyl(4.9, 4.9, 0.04, 6), 0x5a74c4, 0, 0.7, 0); m(new T.TorusGeometry(5.45, 0.09, 6, 6).rotateX(PI / 2).rotateY(PI / 6), HUE[id], 0, 0.7, 0, gl(HUE[id], 0.9)); m(cyl(4.2, 2.6, 0.9, 6, true), CYAN, 0, -0.3, 0, clear(0.45, 0x22c4e4)); }
}
function building(id, lv) {
  const g = new T.Group(), anim = [], m = maker(g); g.userData.anim = anim;
  if (MORE[lv]) MORE[lv].ground(g, m, id); else ground(g, m, lv, id); (MORE[lv] || [0, 0, MODERN, SMART, FUTURE][lv])[id](g, m, anim); pack(g);
  if (lv === 4 || lv > 5) { const lift = lv === 6 ? 3.4 : lv === 7 ? 1.9 : 1, inner = new T.Group(); while (g.children.length) inner.add(g.children[0]); g.add(inner); const s = id.length; anim.push(t => inner.position.y = lift + Math.sin(t * 0.9 + s) * 0.22); }
  return g;
}
/* ---------- 사령탑: 고른 머리 모양은 지키고, 몸통과 재료가 단계마다 바뀐다 ---------- */
function head(no, lv, anim) {
  const g = new T.Group(), m = maker(g), body = [0, 0, 0xdde3ea, WHITE, WHITE, 0xd9a441, 0xfdfbf6, 0xf3ecff][lv], dark = [0, 0, 0x3d4a63, 0x8fa5bd, 0x24365f, 0x5a3a2c, 0xf0bf4a, 0x2d1f5e][lv], glow = [0, 0, 0xffd54a, CYAN, 0xc79bff, 0xffdf9a, 0xf0bf4a, 0xff9ae0][lv], ge = gl([0, 0, 0xffa800, 0x22c4e4, 0x8a4bff, 0xc8862a, 0xb07a10, 0xe040b0][lv], 0.85);
  if (lv > 4) lv -= 3;                                   // 5·6·7번은 2·3·4번과 같은 뼈대에 다른 재료
  const turn = (fn, sp) => { const s = new T.Group(); fn(maker(s), s); g.add(s); s.userData.move = 1; anim.push(t => s.rotation.y = t * sp); return s; };
  if (no === 1) {                                     // 관제 원반
    if (lv === 2) { m(cyl(3.5, 2.2, 0.9, 32), dark, 0, 0.45, 0); m(cyl(3.3, 3.5, 1.2, 32), GLASS, 0, 1.5, 0, GL); m(cyl(2.8, 3.6, 0.5, 32), body, 0, 2.35, 0); turn((b, s) => { b(new T.SphereGeometry(1.3, 20, 10, 0, 6.283, 0, 1), body, 0.3, 4.4, 0, { side: T.DoubleSide }).rotation.z = 2.4; b(cyl(0.1, 0.1, 1.4, 8), dark, 0, 3.2, 0); }, 0.7); }
    else { m(ball(1, 36, 18), body, 0, 1.4, 0).scale.set(4.2, 1, 4.2); m(torus(4.2, 0.14), glow, 0, 1.4, 0, ge); m(new T.SphereGeometry(1.9, 24, 12, 0, 6.283, 0, PI / 2), GLASS, 0, 1.9, 0, GL); if (lv === 4) { m(ball(1, 36, 18), dark, 0, 4.6, 0).scale.set(2.4, 0.5, 2.4); m(torus(2.4, 0.09), CYAN, 0, 4.6, 0, CY); } turn(b => { for (let i = 0; i < 8; i++) { const p = polar(4.9, i * 0.785); b(lv === 4 ? new T.OctahedronGeometry(0.34) : box(0.5, 0.16, 0.5), lv === 4 ? CYAN : body, p[0], 1.4, p[1], lv === 4 ? CY : undefined); } if (lv === 3) b(torus(4.9, 0.05), glow, 0, 1.4, 0, ge); }, 0.5); }
  } else if (no === 2) {                              // 빛을 비추는 등대
    m(cyl(2, 1.5, 0.5, lv === 2 ? 8 : 32), dark, 0, 0.25, 0); m(lv === 2 ? cyl(1.35, 1.35, 2, 8) : ball(1.5), lv === 4 ? 0xe6d8ff : 0xfff2b0, 0, 1.6, 0, gl(lv === 4 ? 0x8a4bff : 0xffc83d, 0.9)); m(lv === 2 ? new T.ConeGeometry(1.8, 1.2, 8) : torus(2.1, 0.16), lv === 2 ? 0xc53b34 : body, 0, lv === 2 ? 3.2 : 1.6, 0); if (lv > 2) m(new T.TorusGeometry(2.1, 0.12, 8, 48), body, 0, 1.6, 0);
    turn(b => { for (let i = 0; i < (lv === 4 ? 4 : 2); i++) { const a = i * PI / (lv === 4 ? 2 : 1), p = polar(6, a), c = b(new T.ConeGeometry(1.5, 9, 16, 1, true).rotateZ(PI / 2).rotateY(0), lv === 4 ? 0xd0b0ff : 0xfff3b0, p[0], 1.6, p[1], clear(0.24, lv === 4 ? 0x8a4bff : 0xffd54a, 0.4)); c.rotation.y = -a; c.castShadow = false; } }, 0.7);
  } else if (no === 3) {                              // 시계
    const face = (b, r, z) => { b(new T.CircleGeometry(r, 40), lv === 2 ? 0xfffdf4 : lv === 3 ? 0xe8fbff : 0x3b2f7a, 0, 0, z, lv === 2 ? gl(0x8a8570) : clear(lv === 4 ? 0.5 : 0.85, lv === 4 ? 0x5a35c0 : 0x3a90b0, 0.4)); b(new T.TorusGeometry(r, 0.13, 8, 48), lv === 2 ? dark : glow, 0, 0, z, lv === 2 ? undefined : ge); for (let i = 0; i < 12; i++) { const p = polar(r * 0.82, i * 0.5236); b(box(0.12, 0.12, 0.08), lv === 4 ? 0xffffff : dark, p[0], p[1], z + 0.05); } const h1 = b(box(0.16, r * 0.6, 0.08), lv === 4 ? 0xffffff : 0x26324a, 0, r * 0.28, z + 0.08); const h2 = b(box(r * 0.45, 0.16, 0.08), lv === 4 ? 0xffffff : 0x26324a, r * 0.2, 0, z + 0.08); };
    if (lv === 2) { m(box(3.8, 3.8, 3.8), body, 0, 1.9, 0); m(box(4.1, 0.3, 4.1), dark, 0, 3.9, 0); m(cyl(0.08, 0.2, 2.2, 8), dark, 0, 5, 0); [0, PI / 2].forEach(a => { const s = new T.Group(); s.position.y = 1.9; s.rotation.y = a; g.add(s); face(maker(s), 1.5, 1.92); }); }
    else { const s = new T.Group(), b = maker(s); s.position.y = 3; s.rotation.y = PI / 4; g.add(s); face(b, 2.7, 0.1); if (lv === 3) b(new T.TorusGeometry(3.1, 0.24, 10, 48), body, 0, 0, 0); else [3.3, 3.9].forEach((r, i) => { const q = new T.Group(); q.position.y = 3; q.userData.move = 1; g.add(q); maker(q)(new T.TorusGeometry(r, 0.09, 8, 60), i ? CYAN : body, 0, 0, 0, i ? CY : undefined); anim.push(t => { q.rotation.y = t * (i ? -0.5 : 0.35); q.rotation.x = i ? 0.5 : 0; }); }); }
  } else {                                            // 수정 첨탑
    if (lv === 2) { m(cyl(1.6, 2.1, 2, 4), 0x7cc6ef, 0, 1, 0, GL); m(new T.ConeGeometry(1.6, 4, 4), 0x9fdcf5, 0, 4, 0, GL); m(cyl(0.05, 0.1, 2, 6), dark, 0, 6.8, 0); }
    else { m(new T.OctahedronGeometry(1), lv === 4 ? 0xe6d8ff : 0xbff3ff, 0, 3, 0, lv === 4 ? clear(0.75, 0x8a4bff) : GL).scale.set(1.9, 3.4, 1.9); m(new T.OctahedronGeometry(0.5), 0xffffff, 0, 3, 0, ge).scale.set(1.6, 3, 1.6); turn(b => { for (let i = 0; i < (lv === 4 ? 8 : 5); i++) { const p = polar(lv === 4 ? 3.4 : 2.8, i * 6.283 / (lv === 4 ? 8 : 5)); b(new T.OctahedronGeometry(0.5), i % 2 ? CYAN : glow, p[0], 2 + (i % 3) * 0.7, p[1], i % 2 ? CY : ge).scale.y = 1.9; } }, 0.45); }
  }
  return g;
}
function tower(no, lv) {
  const g = new T.Group(), m = maker(g), anim = []; g.userData.anim = anim; let top;
  if (MORE[lv]) top = MORE[lv].tower(g, m, anim);
  else if (lv === 2) {                                     // 철골 격자를 두른 유리 탑
    m(cyl(5.2, 5.6, 0.5, 8), 0xc8ced6, 0, 0.25, 0); m(cyl(3.6, 4, 1.4, 8), 0xe6eaef, 0, 1.2, 0); m(cyl(3.65, 3.85, 0.7, 8), GLASS, 0, 1.2, 0, GL); m(cyl(1.3, 2, 9.4, 8), GLASS, 0, 6.4, 0, GL);
    const R = y => 2.75 - y * 0.085, n = 6; for (let f = 0; f < 5; f++) { const y = 1.9 + f * 1.8; for (let i = 0; i < n; i++) { const a = i / n * 6.283, d = PI / n, A = polar(R(y), a + (f % 2 ? d : 0)), B = polar(R(y + 1.8), a + (f % 2 ? 0 : d)), C = polar(R(y + 1.8), a + (f % 2 ? 0 : d) + (f % 2 ? 2 * d : -2 * d)); bar(g, [A[0], y, A[1]], [B[0], y + 1.8, B[1]], 0.13, 0xf4f6f9); bar(g, [A[0], y, A[1]], [C[0], y + 1.8, C[1]], 0.13, 0xf4f6f9); } m(cyl(R(y) - 0.25, R(y) - 0.25, 0.14, 8), 0x3d4a63, 0, y, 0); }
    top = 11;
  } else if (lv === 3) {                              // 층마다 비틀린 하얀 탑과 공중 정원
    m(cyl(5.6, 5.9, 0.4, 56), WHITE, 0, 0.2, 0); m(cyl(5, 5, 0.08, 56), 0x7fdcf5, 0, 0.42, 0, gl(0x1c87a8)); m(cyl(3.4, 3.6, 0.5, 40), WHITE, 0, 0.6, 0); m(torus(5.6, 0.08), CYAN, 0, 0.4, 0, CY); m(cyl(1.2, 1.7, 11, 24), GLASS, 0, 6, 0, GL);
    for (let i = 0; i < 20; i++) { const w = 4 - i * 0.075, y = 1.1 + i * 0.52, q = m(box(w, 0.2, w), WHITE, 0, y, 0); q.rotation.y = i * 0.11; if (i % 5 === 2) { m(box(w - 0.15, 0.16, w - 0.15), GREEN, 0, y + 0.15, 0).rotation.y = i * 0.11; for (let k = 0; k < 4; k++) { const p = polar(w * 0.6, i * -0.11 + PI / 4 + k * PI / 2); m(new T.IcosahedronGeometry(0.34, 1), 0x4fa04a, p[0], y + 0.42, p[1]); } } }
    top = 11.4;
  } else {                                            // 빛줄기 둘레에 마디가 떠 있는 탑
    m(cyl(5.4, 5, 0.5, 6), WHITE, 0, 0.35, 0); m(cyl(4.9, 4.9, 0.06, 6), 0x24365f, 0, 0.63, 0); [2.6, 3.6, 4.6].forEach(r => m(torus(r, 0.07), CYAN, 0, 0.7, 0, CY)); m(cyl(0.45, 0.45, 13, 20), 0xe2fdff, 0, 7, 0, gl(0x54dcff, 0.95)); m(cyl(1, 1, 12.4, 24), CYAN, 0, 6.8, 0, clear(0.2, 0x22c4e4));
    for (let i = 0; i < 5; i++) { const s = new T.Group(), b = maker(s), r = 2.7 - i * 0.24, y = 2.2 + i * 2.15; s.userData.move = 1; g.add(s); b(cyl(r, r * 0.72, 1.3, 6), WHITE, 0, 0, 0); b(cyl(r * 0.93, r * 0.86, 0.3, 6), 0x24365f, 0, 0.1, 0).scale.set(1.06, 1, 1.06); b(new T.TorusGeometry(r, 0.07, 6, 6).rotateX(PI / 2).rotateY(PI / 6), i % 2 ? 0xc79bff : CYAN, 0, 0.66, 0, i % 2 ? gl(0x8a4bff) : CY); anim.push(t => { s.position.y = y + Math.sin(t * 1.1 + i) * 0.16; s.rotation.y = t * (i % 2 ? 0.16 : -0.16); }); }
    top = 13;
  }
  const h = head(no, lv, anim); h.position.y = top; pack(h); if (lv === 4 || lv > 5) anim.push(t => h.position.y = top + 0.2 + Math.sin(t * 0.9) * 0.25); h.userData.move = 1; g.add(h); return pack(g);
}
return { MORE, building, tower, drone, GL, CY, clear, gl, ring, torus, bar };
})();
