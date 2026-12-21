/* 워드몬 킹덤 — 몬스터 3D 모델 (디자인 시안1)
   · 품사별 생물: 명사=사물, 동사=육지동물, 형용사=바다동물, 부사=하늘동물, 전치사=세균
   · 동물·사물 몸통은 models/*.bin (미리 조각한 모델), 배의 하얀 판에 철자
   · buildMon(단어, 품사) → { group, width, height, kind, update(t) } */
import * as THREE from 'three';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { mergeVertices, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { REAL, loadReal, realBody } from './real.js';
export { REAL };

/* 품사별 기본 색(base) + 가장자리 글로우(glow) + 안쪽을 알록달록하게 하는 보조색(acc) */
const PAL = {
  v: { n: '동사', base: 0xff3b4e, glow: 0xff9aa5, acc: [0xffd23f, 0xff8a3d, 0xff5fb0, 0xffffff] },
  n: { n: '명사', base: 0x2f7bff, glow: 0x86ccff, acc: [0x35e8ff, 0x9a6bff, 0x3ef0b4, 0xffffff] },
  a: { n: '형용사', base: 0x1fc962, glow: 0x9dffc0, acc: [0xc9ff3a, 0x35e8d4, 0xffe45c, 0xffffff] },
  d: { n: '부사', base: 0xffb400, glow: 0xffe685, acc: [0xff7a3d, 0xff5fb0, 0xb8ff3a, 0xffffff] },
  p: { n: '전치사', base: 0xa24dff, glow: 0xe2b8ff, acc: [0xff62d6, 0x52b8ff, 0xffd84a, 0xffffff] }
};
const hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
function rngFrom(h) { let s = h >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const UP = new THREE.Vector3(0, 1, 0), FWD = new THREE.Vector3(0, 0, 1);
const FAT = .24;
const lerp = (a, b, t) => a + (b - a) * t;
const cfg = { letters: 'dark', style: 'toy' };
const DEEP = { v: 0x4a0010, n: 0x08185e, a: 0x033d20, d: 0x5a2c00, p: 0x2e0868 };

/* ---------- 글자 ---------- */
let font; const glyphs = {};
function glyph(ch) {
  if (glyphs[ch]) return glyphs[ch];
  const o = { font, size: 1, curveSegments: 5, bevelEnabled: true };
  const geo = new TextGeometry(ch, { ...o, height: .36, depth: .36, bevelThickness: .05, bevelSize: .035, bevelSegments: 2 });
  geo.computeBoundingBox(); const b = geo.boundingBox;
  const fat = new TextGeometry(ch, { ...o, curveSegments: 6, height: .12, depth: .12, bevelThickness: .09, bevelSize: FAT, bevelOffset: 0, bevelSegments: 5 });
  geo.translate(-b.min.x, 0, -.18); fat.translate(-b.min.x, 0, -.2);
  return glyphs[ch] = { geo, fat, w: b.max.x - b.min.x, minY: b.min.y, maxY: b.max.y };
}

/* ---------- 재질: 안쪽은 선명한 색, 빛은 가장자리(림)에만 ---------- */
function vivid(color, rim, o = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? .34, metalness: .04, emissive: new THREE.Color(color).multiplyScalar(o.em ?? .12), vertexColors: !!o.vc, side: o.double ? THREE.DoubleSide : THREE.FrontSide });
  const rc = new THREE.Color(rim), pw = o.power ?? 3.6, k = o.k ?? 1.4;
  m.onBeforeCompile = sh => {
    sh.uniforms.rimColor = { value: rc };
    sh.fragmentShader = 'uniform vec3 rimColor;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
       float rimF = pow(1.0 - clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0), ${pw.toFixed(2)});
       totalEmissiveRadiance += rimColor * rimF * ${k.toFixed(2)};`);
  };
  m.customProgramCacheKey = () => 'rim' + pw + k + (o.em ?? '') + (o.vc ? 'v' : '') + (o.double ? 'd' : '');
  return m;
}
let _gt; function glowTex() {
  if (_gt) return _gt;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); return _gt = new THREE.CanvasTexture(c);
}
const U = new THREE.SphereGeometry(1, 36, 24);
const eyeWhite = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .15, emissive: 0x666666 });
const dark = new THREE.MeshStandardMaterial({ color: 0x1a0f2e, roughness: .2 });
const pinkIn = new THREE.MeshStandardMaterial({ color: 0xff6b8b, roughness: .4, emissive: 0x551122 });
const toothM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .3, emissive: 0x444444 });
const G = {
  ear: new THREE.ConeGeometry(.22, .6, 12), earLong: new THREE.CapsuleGeometry(.14, .55, 5, 12), cone: new THREE.ConeGeometry(.1, .4, 10), spike: new THREE.ConeGeometry(.07, .26, 8),
  arm: new THREE.CapsuleGeometry(.07, .3, 5, 10), claw: new THREE.ConeGeometry(.04, .15, 6), rod: new THREE.CylinderGeometry(.02, .02, .5, 6), wing: new THREE.ConeGeometry(.2, .7, 3),
  mouth: new THREE.TorusGeometry(.2, .045, 8, 20, Math.PI), fang: new THREE.ConeGeometry(.045, .16, 6), cyl: new THREE.CylinderGeometry(1, 1, 1, 12), fin: new THREE.ConeGeometry(.12, .5, 4), ring: new THREE.TorusGeometry(.5, .035, 8, 40)
};

/* ---------- 머리 뼈대 15종 + 변형 연산(변형의 변형) ---------- */
function roundBox() { const g = new THREE.BoxGeometry(1.7, 1.55, 1.55, 14, 14, 14), p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const r = v.clone().normalize().multiplyScalar(1.05); v.lerp(r, .55); p.setXYZ(i, v.x, v.y, v.z); } return g; }
function lumps(rnd, n, spread) { const gs = []; for (let i = 0; i < n; i++) { const s = new THREE.SphereGeometry(1, 28, 20), r = .55 + rnd() * .35; s.scale(r, r, r); s.translate((i - (n - 1) / 2) * spread + (rnd() - .5) * .3, (rnd() - .4) * .55, (rnd() - .5) * .3); s.deleteAttribute('uv'); s.deleteAttribute('normal'); gs.push(s); } return mergeGeometries(gs.map(g => g.toNonIndexed())); }
function withSnout() { const a = new THREE.SphereGeometry(1, 36, 26), b = new THREE.CapsuleGeometry(.5, .75, 8, 20); b.rotateX(Math.PI / 2); b.translate(0, -.22, .95); a.deleteAttribute('uv'); a.deleteAttribute('normal'); b.deleteAttribute('uv'); b.deleteAttribute('normal'); return mergeGeometries([a.toNonIndexed(), b.toNonIndexed()]); }
const KINDS = [
  { id: 'blob', w: 0, geo: () => new THREE.SphereGeometry(1, 48, 32), S: [1, .95, .95] },
  { id: 'egg', w: 0, geo: () => new THREE.SphereGeometry(1, 48, 32), S: [.85, 1.3, .85], ops: [['taper', .3]] },
  { id: 'bean', w: 1, geo: () => new THREE.CapsuleGeometry(.85, .8, 14, 36), S: [1.05, .95, .9], ops: [['bend', .45]] },
  { id: 'cloud', w: 1, geo: (r) => lumps(r, 4, .85), S: [1.1, .95, .95] },
  { id: 'frog', w: 2, geo: () => new THREE.SphereGeometry(1, 48, 32), S: [1.4, .7, 1], ops: [['flat', .3]] },
  { id: 'cube', w: 3, geo: roundBox, S: [1.05, .95, .95] },
  { id: 'onion', w: 3, geo: () => new THREE.SphereGeometry(1, 48, 40), S: [.95, 1.2, .95], ops: [['taper', -.7]] },
  { id: 'mush', w: 4, geo: () => new THREE.SphereGeometry(1, 48, 32), S: [1.4, .85, 1.3], ops: [['flat', .2]] },
  { id: 'ghost', w: 4, geo: () => new THREE.CapsuleGeometry(.9, 1.1, 14, 40), S: [.95, 1.1, .9], ops: [['flat', .92], ['hem', .2]], ghost: true },
  { id: 'snout', w: 5, geo: withSnout, S: [1, 1, 1] },
  { id: 'jelly', w: 5, geo: () => new THREE.SphereGeometry(1, 48, 32), S: [1.15, .9, 1.1], ops: [['flat', .45]], tent: true },
  { id: 'twin', w: 6, geo: (r) => lumps(r, 2, 1.0), S: [1, .9, .9] },
  { id: 'urchin', w: 7, geo: () => new THREE.IcosahedronGeometry(1, 6), S: [1, 1, 1], ops: [['spike', .5]] },
  { id: 'gem', w: 8, geo: () => new THREE.OctahedronGeometry(1.15, 5), S: [.95, 1.25, .9], ops: [['round', .4]] },
  { id: 'cyclops', w: 9, geo: () => new THREE.SphereGeometry(1, 48, 32), S: [1, 1.1, 1], cyc: true, ops: [['skew', .25]] }
];
function deform(geo, rnd, ops) {
  const p = geo.attributes.position, v = new THREE.Vector3(), f1 = 2 + rnd() * 3, f2 = 2 + rnd() * 3, f3 = 2 + rnd() * 3, ph = [rnd() * 6, rnd() * 6, rnd() * 6];
  const bump = (x, y, z) => Math.sin(x * f1 + ph[0]) * Math.sin(y * f2 + ph[1]) * Math.sin(z * f3 + ph[2]);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    for (const [op, a] of ops) {
      const y = v.y;
      if (op === 'taper') { const f = 1 + a * y; v.x *= f; v.z *= f; }
      else if (op === 'bend') v.x += a * (y * y - .25);
      else if (op === 'twist') { const t = a * y, c = Math.cos(t), s = Math.sin(t), x = v.x * c - v.z * s, z = v.x * s + v.z * c; v.x = x; v.z = z; }
      else if (op === 'skew') v.z += a * y;
      else if (op === 'noise') { const r = 1 + a * bump(v.x, v.y, v.z); v.multiplyScalar(r); }
      else if (op === 'spike') { const b = Math.max(0, bump(v.x * 1.7, v.y * 1.7, v.z * 1.7)); v.multiplyScalar(1 + a * b * b * 3); }
      else if (op === 'flat') v.y = Math.max(v.y, -a);
      else if (op === 'hem') { if (v.y < -.55) v.y += Math.sin(Math.atan2(v.z, v.x) * 5) * a * (-.55 - v.y) * 1.2; }
      else if (op === 'asym') { v.x *= v.x > 0 ? 1 + a : 1 - a * .5; }
      else if (op === 'squashx') v.x *= a;
      else if (op === 'round') { const l = v.length(); v.multiplyScalar(lerp(1, 1.15 / l, a)); }
    }
    p.setXYZ(i, v.x, v.y, v.z);
  }
  return geo;
}
function smooth(geo) { geo.deleteAttribute('uv'); geo.deleteAttribute('normal'); const g = mergeVertices(geo, 1e-4); g.computeVertexNormals(); return g; }

/* ---------- 몬스터 ---------- */

/* ---------- 실감나는 사지: 관절(어깨·팔꿈치·무릎) + 두툼한 손·발 ---------- */
function mkLimb(mat, clawM, o) { // o: r 굵기, u 윗팔, f 아랫팔, a 어깨각, b 팔꿈치각
  const sh = new THREE.Group(), up = new THREE.Group(); up.rotation.z = o.a; sh.add(up);
  const ball = (r, p, g) => { const m = new THREE.Mesh(U, mat); m.scale.setScalar(r); m.position.set(...p); g.add(m); return m; };
  ball(o.r * 1.35, [0, 0, 0], up);
  const ua = new THREE.Mesh(new THREE.CapsuleGeometry(o.r, o.u, 6, 14), mat); ua.position.y = -o.u / 2; up.add(ua);
  const el = new THREE.Group(); el.position.y = -o.u; el.rotation.z = o.b; up.add(el);
  ball(o.r * 1.15, [0, 0, 0], el);
  const fa = new THREE.Mesh(new THREE.CapsuleGeometry(o.r * .88, o.f, 6, 14), mat); fa.position.y = -o.f / 2; el.add(fa);
  const hd = ball(o.r * 1.6, [0, -o.f - o.r * .5, 0], el); hd.scale.set(o.r * 1.6, o.r * 1.75, o.r * 1.35);
  for (let k = -1; k <= 1; k++) { const c = new THREE.Mesh(G.claw, clawM); c.scale.setScalar(o.r * 9); c.position.set(k * o.r * .85, -o.f - o.r * 2.1, o.r * .2); c.rotation.z = Math.PI + k * .25; el.add(c); }
  return sh;
}
function mkLeg(mat, clawM, len, r) {
  const g = new THREE.Group();
  const ball = (rr, p) => { const m = new THREE.Mesh(U, mat); m.scale.setScalar(rr); m.position.set(...p); g.add(m); return m; };
  ball(r * 1.25, [0, 0, 0]);
  const th = new THREE.Mesh(new THREE.CapsuleGeometry(r, len * .5, 6, 14), mat); th.position.y = -len * .27; g.add(th);
  ball(r * 1.1, [0, -len * .52, .02]);
  const sn = new THREE.Mesh(new THREE.CapsuleGeometry(r * .85, len * .42, 6, 14), mat); sn.position.y = -len * .76; g.add(sn);
  const ft = ball(1, [0, -len - r * .2, r * 1.1]); ft.scale.set(r * 1.7, r * .8, r * 2.4);
  for (let k = -1; k <= 1; k++) { const c = new THREE.Mesh(G.claw, clawM); c.scale.setScalar(r * 7); c.rotation.x = Math.PI / 2; c.position.set(k * r * .8, -len - r * .15, r * 3.3); g.add(c); }
  return g;
}

function build(word, pos, salt = 0, wild = .8, force = null, opts = {}) {
  if (cfg.style === 'toy' || opts.toon) return buildToy(word, pos, salt, force, opts);
  if (cfg.style === 'cute') return buildCute(word, pos, salt, force);
  const P = PAL[pos], h = hash(pos + word) + salt * 7919, rnd = rngFrom(h);
  const baseC = new THREE.Color(P.base), acc = P.acc.map(c => new THREE.Color(c)), rim = P.glow;
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  /* 1) 아래쪽: 철자 몸 */
  let lines = [word];
  if (word.includes(' ') && word.length > 9) { let best = 0, bd = 99; [...word].forEach((c, i) => { if (c === ' ' && Math.abs(i - (word.length - i - 1)) < bd) { bd = Math.abs(i - (word.length - i - 1)); best = i; } }); lines = [word.slice(0, best), word.slice(best + 1)]; }
  const LH = .98, L = [], rows = []; let total = 0;
  const plateMat = vivid(baseC.clone().lerp(new THREE.Color(1, 1, 1), .06), rim, { k: 1.7 });
  const letterMat = vivid(cfg.letters === 'white' ? 0xffffff : DEEP[pos], 0xffffff, { rough: .3, k: .18, power: 3 });
  const order = acc.map((c, i) => i).sort(() => rnd() - .5); let ci = 0;
  lines.forEach((ln, li) => {
    let x = 0; const row = [];
    for (const ch of ln) {
      if (ch === ' ') { x += .42; continue; }
      const q = glyph(ch), lg = new THREE.Group(); lg.position.x = x;
      lg.add(new THREE.Mesh(q.fat, plateMat));
      lg.add(new THREE.Mesh(q.geo, letterMat));
      body.add(lg); const l = { g: lg, w: q.w, minY: q.minY, maxY: q.maxY, by: (lines.length - 1 - li) * LH }; row.push(l); L.push(l); x += q.w + .08;
    }
    const lw = x - .08; total = Math.max(total, lw); row.forEach(l => { l.g.position.x -= lw / 2; l.g.position.y = l.by; }); rows.push(row);
  });
  const topRow = rows[0], botRow = rows[rows.length - 1], n = topRow.length;
  const tTop = Math.max(...L.map(l => l.by + l.maxY)) + FAT, tBot = Math.min(...L.map(l => l.by + l.minY)) - FAT;
  const anims = [], pivots = [], hands = [], eyes = [], pupils = [], flap = [], sway = [];

  /* 2) 머리: 뼈대 선택 → 변형 연산 여러 겹 */
  const ki = Math.floor(rnd() * Math.min(KINDS.length, 3 + wild * KINDS.length)), K = force ? KINDS.find(k => k.id === force) : KINDS[ki];
  const GH = !!K.ghost;
  let hgeo = K.geo(rnd); const ops = [...(K.ops || [])];
  const extraOps = [['twist', (rnd() - .5) * 1.2], ['bend', (rnd() - .5) * .7], ['skew', (rnd() - .5) * .5], ['noise', .08 + rnd() * .12], ['asym', (rnd() - .5) * .6], ['taper', (rnd() - .5) * .8]];
  const nOps = Math.round(wild * (1 + rnd() * 2.2));
  for (let i = 0; i < nOps; i++) { const [o, a] = extraOps[Math.floor(rnd() * extraOps.length)]; ops.push([o, a * (.5 + wild)]); }
  hgeo = smooth(deform(hgeo, rnd, ops));
  hgeo.computeBoundingBox(); const bb = hgeo.boundingBox, by0 = bb.min.y, by1 = bb.max.y;
  // 색: 세로 그라데이션 / 줄무늬 / 투톤 / 배 부분
  const cmode = GH ? [0, 2][Math.floor(rnd() * 2)] : Math.floor(rnd() * 4), pa = hgeo.attributes.position, cols = [];
  const topC = baseC.clone().lerp(acc[0], .3), lowC = baseC.clone().lerp(acc[1], .25), bands = 3 + Math.floor(rnd() * 3), stripeC = baseC.clone().lerp(acc[(1 + Math.floor(rnd() * 2))], .55), belly = baseC.clone().lerp(acc[0], .45);
  for (let i = 0; i < pa.count; i++) {
    const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i), t = (y - by0) / (by1 - by0); let c;
    if (cmode === 0) c = t > .5 ? baseC.clone().lerp(topC, (t - .5) * 2) : lowC.clone().lerp(baseC, t * 2);
    else if (cmode === 1) c = Math.sin(t * bands * Math.PI * 2) > .15 ? stripeC.clone() : baseC.clone();
    else if (cmode === 2) c = baseC.clone().lerp(stripeC, clamp(x * 3 + .5, 0, 1));
    else c = baseC.clone().lerp(belly, clamp((.2 - t) * 2.5, 0, 1) * (z > 0 ? 1 : .3));
    cols.push(c.r, c.g, c.b);
  }
  hgeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const sc = clamp(total * .4 + .6, 1.35, 2.1) * (.78 + rnd() * .55) * (K.id === 'frog' || K.id === 'mush' ? .85 : 1);
  const sx = sc * K.S[0], sy = sc * K.S[1], sz = sc * K.S[2];
  const hcy = GH ? (tBot - .55) - by0 * sy : tTop - by0 * sy - .14 + rnd() * .08, hcx = GH ? 0 : (rnd() - .5) * Math.min(1.2, total * .25), hcz = GH ? -sz * .78 : -.02, tilt = (rnd() - .5) * .5 * (.4 + wild) * (GH ? .3 : 1);
  const hg = new THREE.Group(); hg.position.set(hcx, hcy, hcz); hg.rotation.z = tilt; body.add(hg);
  const head = new THREE.Mesh(hgeo, vivid(0xffffff, rim, { vc: true, k: 1.6 })); head.scale.set(sx, sy, sz); hg.add(head);
  body.updateMatrixWorld(true);
  const rc = new THREE.Raycaster(), nm = new THREE.Matrix3();
  const cast = (o, d) => { rc.set(o, d.clone().normalize()); const hit = rc.intersectObject(head, false)[0]; if (!hit) return null; nm.getNormalMatrix(head.matrixWorld); return { p: hit.point.clone(), n: hit.face.normal.clone().applyMatrix3(nm).normalize() }; };
  const front = (nx, ny) => cast(new THREE.Vector3(hcx + nx * sx, hcy + ny * sy, 14), new THREE.Vector3(0, 0, -1)) || { p: new THREE.Vector3(hcx + nx * sx, hcy + ny * sy, hcz + sz * .85), n: FWD.clone() };
  const topAt = nx => cast(new THREE.Vector3(hcx + nx * sx, hcy + sy * 3, hcz), new THREE.Vector3(0, -1, 0)) || { p: new THREE.Vector3(hcx + nx * sx, hcy + sy * .9, hcz), n: UP.clone() };
  const orient = (obj, n, pt, off = .02) => { obj.position.copy(pt).addScaledVector(n, off); obj.quaternion.setFromUnitVectors(FWD, n); };

  // 얼굴 무늬 점
  const spotN = Math.floor(rnd() * 4);
  for (let i = 0; i < spotN; i++) { const s = front((rnd() - .5) * 1.3, .42 + rnd() * .35), sp = new THREE.Mesh(U, vivid(acc[(i + 1) % acc.length], 0xffffff, { k: .4, power: 3 })); sp.scale.set(.12 + rnd() * .12, .12 + rnd() * .12, .05); orient(sp, s.n, s.p, -.01); body.add(sp); }
  // 눈: 개수·모양·크기가 제각각
  const eyeCount = K.cyc ? 1 : [2, 2, 2, 2, 3, 4, 1][Math.floor(rnd() * 7)], eyeStyle = Math.floor(rnd() * 4), er = sc * (K.cyc ? .36 : .14 + rnd() * .1) * (eyeCount >= 3 ? .75 : 1), irisC = acc[Math.floor(rnd() * 3)], sep = .3 + rnd() * .15;
  const eyePos = { 1: [[0, .12]], 2: [[-sep, .12], [sep, .12]], 3: [[-sep, .1], [sep, .1], [0, .42]], 4: [[-sep * 1.1, .24], [sep * 1.1, .24], [-sep * .5, -.06], [sep * .5, -.06]] }[eyeCount].map(([a, b]) => [a, b + (GH ? .5 : 0)]);
  for (const [ex, ey] of eyePos) {
    const s = front(ex, ey), e = new THREE.Group();
    if (eyeStyle === 3 && eyeCount > 1) { // 눈자루
      const top = topAt(ex * .7), st = new THREE.Mesh(G.cyl, vivid(baseC, rim, { k: 1 })); st.scale.set(.06, .38, .06); const tp = top.p.clone().addScaledVector(top.n, .2); st.position.copy(tp).addScaledVector(top.n, .05); st.quaternion.setFromUnitVectors(UP, top.n);
      const eg = new THREE.Group(); eg.position.copy(tp).addScaledVector(top.n, .38); const ball = new THREE.Mesh(U, eyeWhite); ball.scale.setScalar(er * .95); const pu = new THREE.Mesh(U, dark); pu.scale.setScalar(er * .45); pu.position.set(0, 0, er * .75); eg.add(ball, pu); body.add(st, eg); eyes.push(eg); pupils.push(pu); continue;
    }
    const w = new THREE.Mesh(U, eyeStyle === 2 ? vivid(0xfff04a, 0xffffff, { k: .3 }) : eyeWhite); w.scale.set(er, er * (eyeStyle === 1 ? 1.45 : 1.1), er * .55);
    const pu = new THREE.Mesh(U, dark);
    if (eyeStyle === 2) { pu.scale.set(er * .13, er * .85, er * .2); pu.position.z = er * .45; e.add(w, pu); }
    else { const ir = new THREE.Mesh(U, vivid(irisC, 0xffffff, { k: .3 })); ir.scale.set(er * .66, er * .72, er * .3); ir.position.z = er * .42; pu.scale.set(er * .38, er * .42, er * .2); pu.position.z = er * .6; const sh = new THREE.Mesh(U, eyeWhite); sh.scale.setScalar(er * .14); sh.position.set(er * .2, er * .24, er * .78); e.add(w, ir, pu, sh); }
    orient(e, s.n, s.p, .02); body.add(e); eyes.push(e); pupils.push(pu);
  }
  // 입
  const mouthStyle = Math.floor(rnd() * 6), my = GH ? .22 : K.id === 'snout' ? -.12 : -.34 + (eyeCount === 4 ? -.12 : 0);
  if (!K.cyc || rnd() > .3) { const s = front(0, my), mo = new THREE.Group(), mw = sc * .85;
    if (mouthStyle === 0) { const a = new THREE.Mesh(G.mouth, dark); a.rotation.z = Math.PI; a.scale.setScalar(mw); mo.add(a); }
    else if (mouthStyle === 1) { const a = new THREE.Mesh(U, dark); a.scale.set(sc * .2, sc * .15, .05); const t = new THREE.Mesh(U, pinkIn); t.scale.set(sc * .12, sc * .07, .03); t.position.set(0, -sc * .06, .04); mo.add(a, t); }
    else if (mouthStyle === 2) { const a = new THREE.Mesh(U, dark); a.scale.set(sc * .34, sc * .15, .05); mo.add(a); for (const d of [-1, 1]) { const f = new THREE.Mesh(G.fang, toothM); f.rotation.x = Math.PI; f.scale.setScalar(sc * .8); f.position.set(d * sc * .2, sc * .1, .05); mo.add(f); } }
    else if (mouthStyle === 3) { const a = new THREE.Mesh(U, dark); a.scale.set(sc * .38, sc * .09, .05); mo.add(a); for (let k = -2; k <= 2; k++) { const f = new THREE.Mesh(G.fang, toothM); f.rotation.x = k % 2 ? 0 : Math.PI; f.scale.setScalar(sc * .45); f.position.set(k * sc * .13, k % 2 ? -sc * .02 : sc * .02, .05); mo.add(f); } }
    else if (mouthStyle === 4) { const b = new THREE.Mesh(G.cone, vivid(acc[1], 0xffffff, { k: .3 })); b.rotation.x = Math.PI / 2; b.scale.set(sc * 1.6, sc * 1.4, sc * 1.6); b.position.z = sc * .15; mo.add(b); }
    else { const a = new THREE.Mesh(new THREE.TorusGeometry(.12, .04, 8, 18), dark); a.scale.setScalar(sc * 1.1); mo.add(a); }
    orient(mo, s.n, s.p, .03); body.add(mo); }
  // 볼터치
  if (rnd() > .25) for (const d of [-1, 1]) { const s = front(d * .64, -.12), c = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xff7aa8, transparent: true, opacity: .8, depthWrite: false })); c.position.copy(s.p).addScaledVector(s.n, .04); c.scale.set(sc * .4, sc * .28, 1); body.add(c); }
  // 해파리 촉수
  if (K.tent) for (let i = -2; i <= 2; i++) { const tg = new THREE.Group(); tg.position.set(hcx + i * sx * .36, hcy - sy * .42, hcz + .15 + (i % 2) * .2); let r = .13; for (let k = 0; k < 5; k++) { const s = new THREE.Mesh(U, vivid(acc[(i + 4) % 3], rim, { k: 1.1 })); s.scale.setScalar(r); s.position.set(0, -k * .17, 0); tg.add(s); r *= .86; } body.add(tg); sway.push({ tg, ph: i }); }

  /* 3) 머리 위 장식: 귀/뿔/볏/후광/새싹 등 (뼈대마다 다르게) */
  const topPool = ['ears', 'horns', 'crest', 'halo', 'sprout', 'antenna', 'spikes', 'none'], topPick = [];
  while (topPick.length < 1 + Math.floor(rnd() * 2)) { const k = topPool[Math.floor(rnd() * topPool.length)]; if (!topPick.includes(k)) topPick.push(k); }
  const earType = Math.floor(rnd() * 5), accM = vivid(baseC.clone().lerp(acc[0], .15), rim, { k: 1.6 }), horn = vivid(acc[2], rim, { k: 1.2 });
  const spread = .35 + rnd() * .35;
  if (topPick.includes('ears')) for (const d of [-1, 1]) {
    const s = topAt(d * spread), dir = s.n.clone().add(new THREE.Vector3(d * .6, .2, 0)).normalize();
    const pv = new THREE.Group(); pv.position.copy(s.p).addScaledVector(s.n, -.08); pv.quaternion.setFromUnitVectors(UP, dir); pv.scale.setScalar(sc * .85 * (.8 + rnd() * .6));
    const wob = new THREE.Group(); pv.add(wob); let mesh;
    if (earType === 0) { mesh = new THREE.Mesh(G.ear, accM); mesh.position.y = .26; const inn = new THREE.Mesh(G.ear, pinkIn); inn.scale.set(.55, .7, .4); inn.position.set(0, .2, .08); wob.add(inn); }
    else if (earType === 1) { mesh = new THREE.Mesh(U, accM); mesh.scale.set(.28, .28, .16); mesh.position.y = .1; const inn = new THREE.Mesh(U, pinkIn); inn.scale.set(.16, .16, .1); inn.position.set(0, .1, .1); wob.add(inn); }
    else if (earType === 2) { mesh = new THREE.Mesh(G.earLong, accM); mesh.position.y = .42; mesh.scale.z = .55; const inn = new THREE.Mesh(G.earLong, pinkIn); inn.scale.set(.55, .85, .3); inn.position.set(0, .42, .07); wob.add(inn); }
    else if (earType === 3) { mesh = new THREE.Mesh(G.cone, accM); mesh.position.y = .22; mesh.scale.set(1.2, 1.5, 1.2); }
    else { mesh = new THREE.Mesh(U, accM); mesh.scale.set(.2, .3, .2); mesh.position.y = .2; const tip = new THREE.Mesh(U, vivid(acc[1], 0xffffff, { k: .4 })); tip.scale.setScalar(.1); tip.position.y = .55; wob.add(tip); }
    wob.add(mesh); body.add(pv); pivots.push({ wob, d });
  }
  if (topPick.includes('horns')) for (const d of [-1, 1]) { // 휘어진 큰 뿔
    const s = topAt(d * (.3 + rnd() * .3)), hgp = new THREE.Group(); hgp.position.copy(s.p).addScaledVector(s.n, -.05);
    let cur = new THREE.Vector3(d * .3, 1, 0).normalize(), pt = new THREE.Vector3(), r = .13 * sc * .8; const curl = (.25 + rnd() * .35) * d;
    for (let k = 0; k < 5; k++) { const seg = new THREE.Mesh(G.cyl, horn); seg.scale.set(r, .2 * sc * .8, r); seg.position.copy(pt).addScaledVector(cur, .1 * sc * .8); seg.quaternion.setFromUnitVectors(UP, cur); hgp.add(seg); pt.addScaledVector(cur, .2 * sc * .8); cur.applyAxisAngle(new THREE.Vector3(0, 0, 1), -curl); r *= .74; }
    body.add(hgp);
  }
  if (topPick.includes('crest')) for (let k = -2; k <= 2; k++) { const s = cast(new THREE.Vector3(hcx, hcy + sy * 3, hcz + k * sz * .3), new THREE.Vector3(0, -1, 0)); if (!s) continue; const f = new THREE.Mesh(G.fin, vivid(acc[(k + 4) % 4], 0xffffff, { k: .5 })); f.scale.set(.5, 1.2 - Math.abs(k) * .15, 1.5); f.position.copy(s.p).addScaledVector(s.n, .18 * sc); f.quaternion.setFromUnitVectors(UP, s.n); body.add(f); }
  if (topPick.includes('halo')) { const r = new THREE.Mesh(G.ring, vivid(0xffe45c, 0xffffff, { k: 1 })); r.scale.setScalar(sc * .9); r.rotation.x = Math.PI / 2 - .25; r.position.set(hcx, hcy + sy * 1.0 + .5, hcz); body.add(r); anims.push(t => { r.position.y = hcy + sy + .5 + Math.sin(t * 2) * .05; }); }
  if (topPick.includes('sprout')) { const s = topAt(0), st = new THREE.Mesh(G.cyl, vivid(0x32c35a, 0xffffff, { k: .5 })); st.scale.set(.04, .3, .04); st.position.copy(s.p).addScaledVector(s.n, .12); body.add(st); for (const d of [-1, 1]) { const lf = new THREE.Mesh(U, vivid(0x4be07a, 0xffffff, { k: .6 })); lf.scale.set(.28 * sc * .8, .12 * sc * .8, .05); lf.position.copy(s.p).addScaledVector(s.n, .3).add(new THREE.Vector3(d * .2, 0, 0)); lf.rotation.z = d * .5; body.add(lf); anims.push(t => { lf.rotation.z = d * (.5 + Math.sin(t * 3) * .12); }); } }
  if (topPick.includes('antenna')) for (const d of (rnd() > .5 ? [0] : [-1, 1])) { const s = topAt(d * .3), r = new THREE.Mesh(G.rod, accM), bl = new THREE.Mesh(U, vivid(0xffffff, P.glow, { k: .8 })); r.position.copy(s.p).addScaledVector(s.n, .22); r.quaternion.setFromUnitVectors(UP, s.n); bl.position.copy(s.p).addScaledVector(s.n, .5); bl.scale.setScalar(.12); body.add(r, bl); anims.push(t => bl.scale.setScalar(.12 + Math.sin(t * 5 + d) * .03)); }
  if (topPick.includes('spikes')) for (let i = -2; i <= 2; i++) { const s = topAt(i * .24); const c = new THREE.Mesh(G.spike, vivid(acc[(i + 4) % 4], 0xffffff, { k: .4 })); c.position.copy(s.p).addScaledVector(s.n, .05); c.quaternion.setFromUnitVectors(UP, s.n); c.scale.setScalar(1.3 * sc * .8); body.add(c); }

  /* 4) 팔(0·2·4개)·다리(여러 종류) */
  const limbMat = vivid(baseC.clone().lerp(acc[0], .25), rim, { k: 1.4 }), clawM = vivid(acc[3], 0xffffff, { k: .2 });
  const legType = GH ? 0 : Math.floor(rnd() * 4), handType = Math.floor(rnd() * 2), armN = GH ? 2 : [0, 2, 2, 2, 4][Math.floor(rnd() * 5)];
  let bottom = tBot - .24; if (legType === 2) bottom += .3; if (legType === 0 || legType === 1) bottom = tBot - .95;
  const feetLetters = legType === 1 ? [botRow[0], botRow[Math.min(1, botRow.length - 1)], botRow[Math.max(0, botRow.length - 2)], botRow[botRow.length - 1]] : [botRow[0], botRow[botRow.length - 1]];
  if (legType === 0 || legType === 1) feetLetters.forEach(l => { const len = .7; const lg = mkLeg(limbMat, clawM, len, .13); lg.position.set(l.w / 2, tBot + .12 - l.by, .05); l.g.add(lg); });
  if (legType === 3) [botRow[0], botRow[Math.floor(botRow.length / 2)], botRow[botRow.length - 1]].forEach((l, i) => { const tg = new THREE.Group(); tg.position.set(l.w / 2, tBot + .1 - l.by, 0); let r = .13; for (let k = 0; k < 4; k++) { const s = new THREE.Mesh(U, limbMat); s.scale.setScalar(r); s.position.set(0, -k * .15, 0); tg.add(s); r *= .85; } l.g.add(tg); sway.push({ tg, ph: i * 2 }); bottom = Math.min(bottom, tBot - .62); });
  if (GH) { // 유령: 옆구리에서 나온 굵은 팔(번쩍) + 굵은 다리
    for (const d of [-1, 1]) {
      const hit = cast(new THREE.Vector3(hcx + d * sx * 3, hcy + sy * .1, hcz), new THREE.Vector3(-d, 0, 0)); const pt = hit ? hit.p : new THREE.Vector3(hcx + d * sx, hcy, hcz);
      const sh = mkLimb(limbMat, clawM, { r: .15, u: .55, f: .5, a: d * 2.35, b: d * .75 }); sh.scale.setScalar(1.7); sh.position.copy(pt).add(new THREE.Vector3(d * -.2, 0, .1)); body.add(sh); hands.push({ sh, d: -d * .6 });
      const lg = mkLeg(limbMat, clawM, .85, .2); lg.scale.setScalar(1.25); lg.position.set(hcx + d * sx * .42, hcy + by0 * sy + .35, hcz + sz * .35); body.add(lg);
    }
  }
  const armSets = (armN === 0 || GH) ? [] : armN === 2 ? [[topRow[0], -1], [topRow[n - 1], 1]] : [[topRow[0], -1], [topRow[n - 1], 1], [botRow[0], -1], [botRow[botRow.length - 1], 1]];
  armSets.forEach(([l, d]) => {
    const sh = mkLimb(limbMat, clawM, { r: .1, u: .4, f: .38, a: d * .75, b: -d * .7 }); sh.scale.setScalar(1.35); sh.position.set(d < 0 ? -FAT - .02 : l.w + FAT + .02, l.by + .3, .02);
    l.g.add(sh); hands.push({ sh, d });
  });
  /* 5) 꼬리·날개 */
  const lastB = botRow[botRow.length - 1], exMat = vivid(acc[1], rim, { k: 1.3 }), tailT = Math.floor(rnd() * 3);
  if (tailT === 0 || rnd() > .6) { const tail = new THREE.Group(); tail.position.set(lastB.w + FAT * .6, lastB.by + .15, -.05); let r = .17; for (let i = 0; i < 5; i++) { const s = new THREE.Mesh(U, i === 4 ? vivid(acc[0], 0xffffff, { k: .4 }) : exMat); s.scale.setScalar(r); s.position.set(i * .2, i * .1 + Math.sin(i) * .05, 0); tail.add(s); r *= .85; } lastB.g.add(tail); anims.push(t => { tail.rotation.z = Math.sin(t * 4) * .3; }); }
  if (tailT === 1 || rnd() > .65) for (const d of [-1, 1]) { const w = new THREE.Mesh(G.wing, exMat); w.scale.set(1.5, 1.5, .22); w.position.set(d * .45, .25, 0); w.rotation.z = -d * 1.0; const wg = new THREE.Group(); wg.position.set(d * (total / 2 + .05), (tTop + tBot) / 2 + .1, -.35); wg.add(w); body.add(wg); flap.push({ wg, d }); }
  body.position.y = -bottom;
  g.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(g), width = Math.max(box.max.x - box.min.x, total + 1) + .6, height = box.max.y + .3;
  return {
    group: g, width, height, kind: K.id,
    update(t) {
      L.forEach((l, i) => { l.g.position.y = l.by + Math.sin(t * 2.4 + i * .7) * .04; l.g.rotation.z = Math.sin(t * 1.7 + i) * .03; });
      hg.scale.y = 1 + Math.sin(t * 2.6) * .02;
      const b = ((t * .9 + (h % 7)) % 3.4) < .12 ? .1 : 1; eyes.forEach(e => e.scale.y = b);
      pupils.forEach((p, i) => { p.position.x = Math.sin(t * .9 + i * 2) * .012 * sc; });
      pivots.forEach(({ wob, d }, i) => { wob.rotation.z = Math.sin(t * 3 + i * 2) * .12 * d; });
      hands.forEach(({ sh, d }, i) => { sh.rotation.z = d * Math.sin(t * 3 + i * 2.2) * .35; });
      flap.forEach(({ wg, d }) => { wg.rotation.y = d * (.15 + Math.sin(t * 6) * .35); });
      sway.forEach(({ tg, ph }) => { tg.rotation.z = Math.sin(t * 2.2 + ph) * .25; });
      anims.forEach(f => f(t));
    }
  };
}

/* ---------- 귀염뽀짝 몬스터 베이스 (참고 일러스트를 3D로) ---------- */
const CUTE_SETS = [
  { body: 0xf49bb6, spot: 0xe9799f, horn: 0xffd36a, acc: 0xb48cf0 },
  { body: 0x7fc9dc, spot: 0x57aac4, horn: 0xffe08a, acc: 0xff9fb4 },
  { body: 0xc7e46c, spot: 0xa3ca46, horn: 0xffd84a, acc: 0xff8aa8 },
  { body: 0xf8cd62, spot: 0xf0a63a, horn: 0xff9a5a, acc: 0x8fd0ff },
  { body: 0xbda3e6, spot: 0x9a7fd4, horn: 0x8db4f0, acc: 0xffd36a },
  { body: 0xf6ead2, spot: 0xe8d3a8, horn: 0x8db4f0, acc: 0xf49bb6 },
  { body: 0xff9e80, spot: 0xf07a58, horn: 0xffe08a, acc: 0x7fc9dc },
  { body: 0x8fd6b8, spot: 0x66bb98, horn: 0xf8cd62, acc: 0xbda3e6 },
  { body: 0x9db8f0, spot: 0x7a98de, horn: 0xffd36a, acc: 0xff9fb4 },
  { body: 0xe6a0d8, spot: 0xd07cc2, horn: 0xc7e46c, acc: 0x7fc9dc }
];
/* 품사 구별은 색이 아니라 "장착 아이템"으로 */
const ITEM = { v: 'wings', n: 'crown', a: 'ribbon', d: 'glasses', p: 'cape' };
const ITEM_KO = { wings: '날개', crown: '왕관', ribbon: '리본', glasses: '안경', cape: '망토' };
const CK = {
  tall:   { sy: 1.3,  pear: -.1,  flat: 1, eye: 'big2',    top: 'horns',   mouth: 'open' },
  dome:   { sy: 1.2,  pear: .02,  flat: 1, eye: 'cyclops', top: 'antenna', mouth: 'smile' },
  wide:   { sy: .95,  pear: .12,  flat: 1, eye: 'stalk',   top: 'none',    mouth: 'smile' },
  fluffy: { sy: 1.02, pear: .06,  flat: 1, eye: 'happy',   top: 'horns',   mouth: 'open', fur: 1 },
  slime:  { sy: 1.08, pear: .2,   flat: 1, eye: 'happy',   top: 'antenna', mouth: 'open', scallop: 1, spots: 9 },
  yeti:   { sy: 1.05, pear: .05,  flat: 1, eye: 'dots',    top: 'horns',   mouth: 'open', fur: 1, tooth: 1 },
  dino:   { sy: 1.12, pear: .16,  flat: 1, eye: 'happy',   top: 'none',    mouth: 'open', spikes: 1, belly: 1 }
};
const CUTE_KINDS = Object.keys(CK);
const mStd = (c, r = .85) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0 }); // 광택·발광 없음
function dShape(w, h, depth) { const s = new THREE.Shape(); s.moveTo(-1, 0); s.lineTo(1, 0); s.absarc(0, 0, 1, 0, Math.PI, true); const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 20 }); g.scale(w, h, 1); return g; }
function starGeo(r) { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .5 : r; i ? s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } return new THREE.ExtrudeGeometry(s, { depth: r * .3, bevelEnabled: true, bevelThickness: r * .15, bevelSize: r * .12, bevelSegments: 3 }); }
const lighten = (c, t) => new THREE.Color(c).lerp(new THREE.Color(1, 1, 1), t);
function buildCute(word, pos, salt = 0, force = null) {
  const h = hash(pos + word) + salt * 7919, rnd = rngFrom(h), pick = a => a[Math.floor(rnd() * a.length)], C = pick(CUTE_SETS), item = ITEM[pos], deep = new THREE.Color(C.body).setHSL(new THREE.Color(C.body).getHSL({}).h, .6, .2);
  const g = new THREE.Group();
  const bodyMat = mStd(C.body, .9);
  const spotM = mStd(C.spot, .9), hornM = mStd(C.horn, .8), stripeM = mStd(new THREE.Color(C.horn).multiplyScalar(.8), .8), cream = mStd(0xfff1dc, .9);
  const letterMat = mStd(cfg.letters === 'white' ? 0xffffff : deep, .7);
  let lines = [word];
  if (word.includes(' ') && word.length > 9) { let best = 0, bd = 99; [...word].forEach((c, i) => { if (c === ' ' && Math.abs(i - (word.length - i - 1)) < bd) { bd = Math.abs(i - (word.length - i - 1)); best = i; } }); lines = [word.slice(0, best), word.slice(best + 1)]; }
  const LH = .98, rows = []; let total = 0;
  lines.forEach(ln => { let x = 0; const row = []; for (const ch of ln) { if (ch === ' ') { x += .42; continue; } const q = glyph(ch); row.push({ q, x }); x += q.w + .08; } const lw = x - .08; row.forEach(r => r.x -= lw / 2); total = Math.max(total, lw); rows.push(row); });
  const k = Math.min(1, 5.4 / (total + .4)), Wd = total * k, Hd = (lines.length - 1) * LH * k + .85 * k + .35;
  /* 몸통 */
  const kind = CK[force] ? force : pick(CUTE_KINDS), K = CK[kind];
  const sx = Math.max(1.8, Wd * .74 + .6) * (.95 + rnd() * .1);
  const sy = Math.max(sx * K.sy * (.95 + rnd() * .1), (1.9 + Hd + .8) / 2), sz = sx * (.82 + rnd() * .08);
  const geo = new THREE.SphereGeometry(1, 60, 44), pp = geo.attributes.position;
  for (let i = 0; i < pp.count; i++) {
    let x = pp.getX(i), y = pp.getY(i), z = pp.getZ(i);
    const f = 1 + K.pear * (-y); x *= f; z *= f;
    if (K.flat && y < -.76) y = -.76 + (y + .76) * .2;
    if (K.scallop && y < -.45) { const a = Math.atan2(z, x), w = 1 + .1 * Math.sin(a * 6) * (-y - .45) * 2.2; x *= w; z *= w; if (y < -.76) y -= .06 * Math.abs(Math.sin(a * 3)); }
    pp.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  const cy = sy + .15, bm = new THREE.Mesh(geo, bodyMat); bm.scale.set(sx, sy, sz); bm.position.y = cy; g.add(bm); g.updateMatrixWorld(true);
  const rc = new THREE.Raycaster(), nm = new THREE.Matrix3();
  const cast = (o, d) => { rc.set(o, d.clone().normalize()); const hit = rc.intersectObject(bm, false)[0]; if (!hit) return null; nm.getNormalMatrix(bm.matrixWorld); return { p: hit.point.clone(), n: hit.face.normal.clone().applyMatrix3(nm).normalize() }; };
  const front = (x, y) => cast(new THREE.Vector3(x, y, 30), new THREE.Vector3(0, 0, -1)) || { p: new THREE.Vector3(x, y, sz * .8), n: FWD.clone() };
  const topAt = x => cast(new THREE.Vector3(x, cy + sy * 3, 0), new THREE.Vector3(0, -1, 0)) || { p: new THREE.Vector3(x, cy + sy * .9, 0), n: UP.clone() };
  const orient = (o, n) => o.quaternion.setFromUnitVectors(FWD, n);
  const yc = cy - sy + Hd / 2 + sy * .3, wordTop = yc + Hd / 2;
  /* 복슬복슬 털 뭉치 (몸 표면 정점에서 뽑아 심기) */
  if (K.fur) {
    const lo = new THREE.SphereGeometry(1, 8, 6), N = 240, im = new THREE.InstancedMesh(lo, mStd(lighten(C.body, .08), .9, .4), N), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(); let c = 0;
    for (let t = 0; t < N * 4 && c < N; t++) {
      const i = Math.floor(rnd() * pp.count), nx = geo.attributes.normal.getX(i), ny = geo.attributes.normal.getY(i), nz = geo.attributes.normal.getZ(i), px = pp.getX(i) * sx, py = cy + pp.getY(i) * sy, pz = pp.getZ(i) * sz;
      if (nz > .35 && Math.abs(px) < sx * .85 && py < cy + sy * .95 && py > wordTop - sy * .5) continue;
      const r = .2 + rnd() * .16; sc.set(r, r * .85, r); m4.compose(new THREE.Vector3(px + nx * .06, py + ny * .06, pz + nz * .06), q, sc); im.setMatrixAt(c++, m4);
    }
    im.count = c; g.add(im);
  }
  /* 배의 철자 (몸 곡면을 따라 감싸기) */
  const L = [];
  if (K.belly) { const bh = front(0, yc), bl = new THREE.Mesh(U, cream); bl.scale.set(Math.min(sx * .78, Wd * .62 + .9), Hd * .75 + .25, .18); orient(bl, bh.n); bl.position.copy(bh.p).addScaledVector(bh.n, -.14); g.add(bl); }
  rows.forEach((row, li) => {
    const lineY = yc + (((lines.length - 1) / 2 - li) * LH) * k;
    row.forEach(r => {
      const xc = (r.x + r.q.w / 2) * k, hit = front(xc, lineY), piv = new THREE.Group();
      piv.position.set(hit.p.x, lineY - .37 * k, hit.p.z + .26 * k); piv.rotation.y = Math.atan2(hit.n.x, hit.n.z) * .7; piv.scale.setScalar(k);
      const lg = new THREE.Group(); lg.position.x = -r.q.w / 2; lg.add(new THREE.Mesh(r.q.fat, cream)); lg.add(new THREE.Mesh(r.q.geo, letterMat)); piv.add(lg); g.add(piv); L.push(piv);
    });
  });
  /* 얼굴: 크고 동글동글 */
  const fc = (wordTop + cy + sy * .86) / 2, es = clamp(sx / 2.0, .85, 1.5);
  let eyeKind = rnd() < .22 ? 'big2' : K.eye; if (item === 'glasses' && eyeKind === 'stalk') eyeKind = 'big2';
  const blink = [], bob = [], eyePts = [], dk = mStd(0x2a1a2e, .4), wh = mStd(0xffffff, .6);
  const mkEye = (r, n, p, pupil = .56) => { n = n.clone().lerp(FWD, .7).normalize(); const e = new THREE.Group(); orient(e, n); e.position.copy(p).addScaledVector(n, r * .15); const w = new THREE.Mesh(U, wh); w.scale.setScalar(r); e.add(w);
    const pu = new THREE.Mesh(U, dk); pu.scale.set(r * pupil, r * pupil, r * pupil * .6); pu.position.set(0, -r * .02, r * .8); e.add(pu);
    const hl = new THREE.Mesh(U, wh); hl.scale.setScalar(r * .16); hl.position.set(r * .17, r * .2, r * .8 + r * .24); e.add(hl); g.add(e); blink.push(e); eyePts.push({ p: p.clone(), n, r }); return e; };
  const eyeY = fc + .34 * es, sep = .6 * es + sx * .09;
  if (eyeKind === 'big2') [-1, 1].forEach(d => { const hh = front(d * sep, eyeY); mkEye(.42 * es, hh.n, hh.p); });
  else if (eyeKind === 'cyclops') { const hh = front(0, eyeY + .08); mkEye(.74 * es, hh.n, hh.p, .6); }
  else if (eyeKind === 'dots') [-1, 1].forEach(d => { const hh = front(d * sep * 1.15, eyeY); const e = new THREE.Mesh(U, dk); e.scale.set(.15 * es, .19 * es, .09); orient(e, hh.n); e.position.copy(hh.p); g.add(e); blink.push(e); eyePts.push({ p: hh.p.clone(), n: hh.n.clone().lerp(FWD, .7).normalize(), r: .36 * es, flat: 1 }); });
  else if (eyeKind === 'happy') [-1, 1].forEach(d => { const hh = front(d * sep, eyeY); const a = new THREE.Mesh(new THREE.TorusGeometry(.2 * es, .05, 8, 20, Math.PI), dk); orient(a, hh.n); a.position.copy(hh.p).addScaledVector(hh.n, .02); g.add(a); eyePts.push({ p: hh.p.clone(), n: hh.n.clone().lerp(FWD, .7).normalize(), r: .4 * es, flat: 1 }); });
  else [-1, 1].forEach(d => { const t = topAt(d * sx * .36), st = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, .65, 8), mStd(lighten(C.body, .1), .85)); st.position.copy(t.p).add(new THREE.Vector3(d * .02, .22, 0)); g.add(st);
    const e = new THREE.Group(); e.position.copy(t.p).add(new THREE.Vector3(d * .02, .78, 0)); const w = new THREE.Mesh(U, wh); w.scale.setScalar(.34 * es); e.add(w); const pu = new THREE.Mesh(U, dk); pu.scale.set(.17 * es, .17 * es, .1); pu.position.z = .3 * es; e.add(pu);
    const rg = new THREE.Mesh(new THREE.TorusGeometry(.35 * es, .045, 8, 24), mStd(C.acc, .8)); e.add(rg); g.add(e); blink.push(e); bob.push(e); });
  if (eyeKind === 'happy' || eyeKind === 'dots' || rnd() > .4) [-1, 1].forEach(d => { const hh = front(d * (sep + .62 * es), eyeY - .3 * es), c = new THREE.Mesh(U, mStd(0xff9fb4, .9)); c.scale.set(.24 * es, .17 * es, .04); orient(c, hh.n); c.position.copy(hh.p).addScaledVector(hh.n, -.005); g.add(c); });
  const my = fc - .4 * es, mh = front(0, my);
  if (K.mouth === 'open' || eyeKind === 'big2' && rnd() > .3) {
    const mw = .44 * es, mhh = .36 * es, mo = new THREE.Mesh(dShape(mw, mhh, .06), mStd(0x8a3d36, .5)); orient(mo, mh.n); mo.position.copy(mh.p).addScaledVector(mh.n, -.01); g.add(mo);
    const tg = new THREE.Mesh(dShape(mw * .64, mhh * .5, .05), mStd(0xf0806a, .5)); tg.position.set(0, -mhh * .52, .018); mo.add(tg);
    [-1, 1].forEach(d => { if (!K.tooth && rnd() > .5) return; const t = new THREE.Mesh(new THREE.BoxGeometry(.11 * es, .15 * es, .04), wh); t.position.set(d * mw * .55, -.08 * es, .05); mo.add(t); });
  } else { const a = new THREE.Mesh(new THREE.TorusGeometry(.24 * es, .05, 8, 20, Math.PI), dk); orient(a, mh.n); a.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI))); a.position.copy(mh.p).addScaledVector(mh.n, .015).add(new THREE.Vector3(0, .16 * es, 0)); g.add(a); }
  /* 뿔(줄무늬)·더듬이·등 가시 */
  if (K.top === 'horns') [-1, 1].forEach(d => { const t = topAt(d * sx * .55), hg = new THREE.Group(); hg.position.copy(t.p).add(new THREE.Vector3(d * .02, .16, 0)); hg.rotation.z = -d * .45;
    const hn = new THREE.Mesh(new THREE.ConeGeometry(.3 * es, .82 * es, 18), hornM); hn.position.y = .41 * es; hg.add(hn);
    for (let b = 0; b < 3; b++) { const rr = .3 * es * (1 - (.2 + b * .22)), br = new THREE.Mesh(new THREE.TorusGeometry(rr * 1.0, .028 * es, 6, 18), stripeM); br.rotation.x = Math.PI / 2; br.position.y = (.2 + b * .22) * .82 * es; hg.add(br); }
    g.add(hg); });
  if (K.top === 'antenna') [-1, 1].forEach(d => { const t = topAt(d * sx * .42), a = new THREE.Group(); a.position.copy(t.p).add(new THREE.Vector3(0, -.06, 0)); a.rotation.z = -d * .3; const st = new THREE.Mesh(new THREE.CylinderGeometry(.05, .06, .75, 8), mStd(lighten(C.body, .1), .85)); st.position.y = .37; a.add(st); const bl = new THREE.Mesh(U, hornM); bl.scale.setScalar(.2); bl.position.y = .8; a.add(bl); g.add(a); bob.push(a); });
  if (K.spikes) for (let i = 0; i < 6; i++) { const yy = cy - sy * .5 + i * sy * .27, hh = cast(new THREE.Vector3(0, yy, -30), new THREE.Vector3(0, 0, 1)); if (!hh) continue; const s = new THREE.Mesh(new THREE.ConeGeometry(.24 * (1 - i * .08), .6 * (1 - i * .07), 4), spotM); s.quaternion.setFromUnitVectors(UP, hh.n); s.position.copy(hh.p).addScaledVector(hh.n, .13); g.add(s); }
  /* 얼룩 무늬 */
  if (K.spots || rnd() > .5) for (let i = 0, nS = (K.spots || 5) + Math.floor(rnd() * 4); i < nS; i++) {
    const ang = rnd() * Math.PI * 2, yy = cy + (rnd() - .5) * sy * 1.4, dir = new THREE.Vector3(Math.sin(ang), 0, Math.cos(ang)), org = new THREE.Vector3(0, yy, 0).addScaledVector(dir, 30);
    if (dir.z > .3 && Math.abs(Math.sin(ang)) < .8 && yy > cy - sy * .9) continue;
    const hh = cast(org, dir.clone().negate()); if (!hh) continue; const sp = new THREE.Mesh(U, spotM); const s = .17 + rnd() * .22; sp.scale.set(s, s * 1.3, .04); orient(sp, hh.n); sp.position.copy(hh.p).addScaledVector(hh.n, -.01); g.add(sp);
  }
  /* 팔: 넓적한 손 + 손가락 세 개, 만세! */
  const hands = [], as = clamp(sx * .45, .9, 1.55), pose = pick(['up', 'wave', 'up', 'wave', 'down']);
  [-1, 1].forEach(d => {
    const hh = cast(new THREE.Vector3(d * 30, cy + sy * (.08 + rnd() * .12), 0), new THREE.Vector3(-d, 0, 0)); if (!hh) return;
    const sh = new THREE.Group(); sh.position.copy(hh.p).add(new THREE.Vector3(-d * .14, 0, .05)); sh.scale.setScalar(as);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(.27, .5, 8, 16), bodyMat), hd = new THREE.Mesh(U, bodyMat); arm.position.y = .36; hd.scale.set(.4, .44, .17); hd.position.y = .92; sh.add(arm, hd);
    for (let f = -1; f <= 1; f++) { const fg = new THREE.Mesh(U, bodyMat); fg.scale.set(.12, .2, .1); fg.position.set(f * .2, 1.22 - Math.abs(f) * .06, 0); fg.rotation.z = -f * .25; sh.add(fg); }
    const a = pose === 'up' ? 1.05 : pose === 'down' ? 2.5 : (d > 0 ? 1.1 : 2.5), base = -d * a; sh.rotation.z = base; g.add(sh); hands.push({ sh, base, d, amp: pose === 'down' ? .1 : .25 });
  });
  if (rnd() > .6) [-1, 1].forEach(d => { const ft = new THREE.Mesh(U, spotM); ft.scale.set(.5, .24, .62); ft.position.set(d * sx * .4, .2, sz * .42); g.add(ft); });
  /* 품사 아이템 */
  const itemM = mStd(C.acc, .8), gold = mStd(0xffc83d, .6), flaps = [];
  if (item === 'crown') { const t = topAt(0), cg = new THREE.Group(); cg.position.copy(t.p).add(new THREE.Vector3(0, .02, 0)); cg.scale.setScalar(es); cg.rotation.z = (rnd() - .5) * .25;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(.4, .46, .26, 24), gold); band.position.y = .1; cg.add(band);
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, c = new THREE.Mesh(new THREE.ConeGeometry(.1, .32, 8), gold); c.position.set(Math.sin(a) * .36, .38, Math.cos(a) * .36); cg.add(c); const b2 = new THREE.Mesh(U, mStd(0xff6f8e, .5)); b2.scale.setScalar(.06); b2.position.set(Math.sin(a) * .36, .56, Math.cos(a) * .36); cg.add(b2); }
    const jw = new THREE.Mesh(U, mStd(0x5ec8ff, .4)); jw.scale.setScalar(.09); jw.position.set(0, .1, .46); cg.add(jw); g.add(cg); }
  if (item === 'ribbon') { const t = topAt(-sx * .28), rg = new THREE.Group(); rg.position.copy(t.p).add(new THREE.Vector3(0, .1, .1)); rg.scale.setScalar(es * 1.15); rg.rotation.z = .3;
    [-1, 1].forEach(d => { const w = new THREE.Mesh(U, itemM); w.scale.set(.34, .22, .1); w.position.x = d * .3; w.rotation.z = d * .35; rg.add(w); });
    const kn = new THREE.Mesh(U, mStd(lighten(C.acc, -.0).multiplyScalar(.85), .8)); kn.scale.set(.14, .14, .12); rg.add(kn); g.add(rg); }
  if (item === 'glasses') { const fr = mStd(0x5a3a20, .5);
    eyePts.forEach(({ p, n, r, flat }) => { const rr = new THREE.Mesh(new THREE.TorusGeometry(flat ? r * 1.15 : r * 1.0, .04 * es, 8, 32), fr); orient(rr, n); rr.position.copy(p).addScaledVector(n, flat ? .06 : r * .5); g.add(rr); });
    if (eyePts.length === 2) { const [A, B] = eyePts, gap = Math.abs(A.p.x - B.p.x) - (A.r + B.r) * 1.05; if (gap > 0) { const br = new THREE.Mesh(new THREE.CylinderGeometry(.03 * es, .03 * es, gap, 6), fr); br.rotation.z = Math.PI / 2; br.position.set((A.p.x + B.p.x) / 2, (A.p.y + B.p.y) / 2, Math.max(A.p.z, B.p.z) + A.r * .5); g.add(br); } } }
  if (item === 'wings') [-1, 1].forEach(d => { const wg = new THREE.Group(); wg.position.set(d * sx * .85, cy + sy * .05, -sz * .1); wg.rotation.y = d * .25; wg.scale.setScalar(clamp(sx * .75, 1.4, 2.4));
    const wl = new THREE.Group(); wl.rotation.z = d * .55; wg.add(wl);
    const wc = lighten(C.acc, .35), big = new THREE.Mesh(U, mStd(wc, .9)); big.scale.set(.2, .75, .08); big.position.set(d * .2, .45, 0); big.rotation.z = -d * .35; wl.add(big);
    const sm = new THREE.Mesh(U, mStd(wc, .9)); sm.scale.set(.15, .5, .07); sm.position.set(d * .42, .2, 0); sm.rotation.z = -d * .85; wl.add(sm); g.add(wg); flaps.push({ wl, d }); });
  if (item === 'cape') { const hgt = sy * 1.15, cg = new THREE.CylinderGeometry(sx * 1.08, sx * 1.22, hgt, 36, 1, true, Math.PI - 1.55, 3.1), cm = new THREE.Mesh(cg, new THREE.MeshStandardMaterial({ color: C.acc, roughness: .9, side: THREE.DoubleSide }));
    cm.scale.z = sz / sx * 1.05; cm.position.y = cy + sy * .34 - hgt / 2; g.add(cm);
    [-1, 1].forEach(d => { const hh = front(d * sx * .66, cy + sy * .4), br = new THREE.Mesh(U, gold); br.scale.setScalar(.15); br.position.copy(hh.p).addScaledVector(hh.n, .05); g.add(br); }); }
  /* 반짝이 별·줄 장식 (일러스트처럼) */
  const deco = [], starCols = [0xd8aef0, 0xffd85a, 0x8fd0ff, 0xffb3d1];
  const box0 = new THREE.Box3().setFromObject(g), cxm = 0, hw = Math.max(box0.max.x - box0.min.x, 4) / 2;
  [[-1, .82, .34], [1, .9, .26], [-.9, .3, .22], [.95, .4, .3]].forEach(([sxn, yn, rr], i) => { const st = new THREE.Mesh(starGeo(rr * es * 1.2), mStd(starCols[(i + Math.floor(rnd() * 4)) % 4], .5, .35)); st.position.set(sxn * (hw + .3), box0.max.y * yn + .2, .3); g.add(st); deco.push(st); });
  [-1, 1].forEach(d => { for (let i = -1; i <= 1; i += 2) { const dash = new THREE.Mesh(new THREE.CapsuleGeometry(.055, .32, 4, 8), mStd(0xffd85a, .5, .4)); dash.position.set(d * (sx * .55 + i * .22 + .3), box0.max.y + .35 + (i > 0 ? .1 : -.05), .2); dash.rotation.z = -d * (.5 + i * .25) ; g.add(dash); deco.push(dash); } });
  const box = new THREE.Box3().setFromObject(g);
  return {
    group: g, width: Math.max(box.max.x - box.min.x, 4) + .6, height: box.max.y + .3, kind,
    update(t) {
      const s = Math.sin(t * 2.4); g.scale.set(1 - s * .008, 1 + s * .016, 1);
      const bl = ((t * .9 + (h % 7)) % 3.4) < .12 ? .1 : 1; blink.forEach(e => e.scale.y = bl);
      hands.forEach(({ sh, base, d, amp }, i) => { sh.rotation.z = base + d * Math.sin(t * 3 + i * 2.4) * amp; });
      bob.forEach((e, i) => { e.rotation.z = Math.sin(t * 2.6 + i * 2) * .08; });
      flaps.forEach(({ wl, d }) => { wl.rotation.z = d * (.55 + Math.sin(t * 5) * .22); });
      deco.forEach((e, i) => { const sc = 1 + Math.sin(t * 3 + i * 1.7) * .12; e.scale.setScalar(sc); if (e.geometry.type === 'ExtrudeGeometry') e.rotation.y = Math.sin(t * 1.3 + i) * .5; });
    }
  };
}

/* ---------- 장난감 3D 몬스터: 품사 = 생물 종류 (보내주신 이미지 기준) ---------- */
const TOY = {
  n: { tag: '사물', glow: 0xb36bff, kinds: ['book', 'bulb', 'pack', 'apple', 'cup', 'cupcake'] },
  v: { tag: '육지동물', glow: 0x4dff7a, kinds: ['dog', 'rabbit', 'bear', 'cat', 'pig', 'fox', 'lion'] },
  a: { tag: '해양동물', glow: 0x4da6ff, kinds: ['whale', 'jelly', 'fish', 'octopus', 'turtle', 'penguin'] },
  d: { tag: '하늘에 사는 동물', glow: 0xffa63d, kinds: ['chick', 'butterfly', 'bee', 'owl', 'ladybug', 'bat'] },
  p: { tag: '세균', glow: 0x3dffd0, kinds: ['germ'] }
};
const TOY_PRESET = {
  book: { kind: 'book', col: 0x4a62d8, mouth: 'frown', arms: 'wave' }, idea: { kind: 'bulb', mouth: 'open' }, bag: { kind: 'pack', col: 0x4cc49a, mouth: 'frown', arms: 'wave' },
  run: { kind: 'dog', col: 0xf2b65a, mouth: 'frown', arms: 'wave' }, jump: { kind: 'rabbit', col: 0xf6e6f0, mouth: 'frown', arms: 'down' }, walk: { kind: 'bear', col: 0xc8693a, mouth: 'frown', arms: 'up2' },
  big: { kind: 'whale', col: 0x5c6cf0, mouth: 'frown' }, cute: { kind: 'jelly', col: 0xa77cf5, mouth: 'frown' }, blue: { kind: 'fish', col: 0x4b8ff0, mouth: 'frown' },
  slowly: { kind: 'chick', col: 0xffd25a }, really: { kind: 'butterfly', col: 0xc8707a, wing: 0xd8a0f5, mouth: 'frown' }, often: { kind: 'bee', col: 0xffc23a, mouth: 'frown', arms: 'wave' },
  in: { kind: 'germ', col: 0x6be06a, eye: 'cyclops', mouth: 'none' }, on: { kind: 'germ', col: 0x9a52f0, eye: 'stalks', mouth: 'smile' }, under: { kind: 'germ', col: 0x45dcc8, eye: 'two', mouth: 'smile' }
};
const TOY_ALL = Object.values(TOY).flatMap(t => t.kinds);
const TPAL = { pig: [0xf6b8c4, 0xf2c8b0, 0xe8a8b8], fox: [0xf08a3a, 0xe07a2a, 0xc86a3a], lion: [0xf0c060, 0xe8b050, 0xd8a868], octopus: [0xf06a6a, 0xa070e0, 0xf09050], turtle: [0x7ac070, 0x5ab0a0, 0x90c060], penguin: [0x2c3550, 0x34405e, 0x3a3a48], owl: [0xa07850, 0x8a8a9a, 0xc09060], ladybug: [0xe0303a, 0xf08a20, 0xf0c020], bat: [0x6a5a8a, 0x5a5060, 0x8a6a6a], apple: [0xe0403a, 0x8fd04a, 0xf0c040], cup: [0xf2f0ea, 0x6fb8e8, 0xf08a8a], cupcake: [0xf8a8c8, 0x9ae0c8, 0x8a5a40], dog: [0xf2b65a, 0xd9924a, 0xf5d7a0], rabbit: [0xf6e6f0, 0xece4f6, 0xfbe0ea], bear: [0xc8693a, 0x9a5c3a, 0xd9a273], cat: [0xf3b87a, 0x9aa0b8, 0xf2e6d0], book: [0x4a62d8, 0xc04a5a, 0x2f9d6a, 0x8a4fd0], pack: [0x4cc49a, 0xe0884a, 0x4f8fe8], bulb: [0xe8f4ff], whale: [0x5c6cf0, 0x4aa5e8, 0x7a6cf0], jelly: [0xa77cf5, 0xff9ad8, 0x8fd3ff], fish: [0x4b8ff0, 0x35c4b0, 0xf08a5a], chick: [0xffd25a, 0xffb44a, 0xfff07a], butterfly: [0xc8707a, 0xa86a9a, 0xd08a6a], bee: [0xffc23a, 0xffd95a], germ: [0x6be06a, 0x9a52f0, 0x45dcc8, 0xf06ab0] };
/* 광택 + 살짝 비치는 가장자리(림) — 이미지의 말랑한 장난감 질감 */
function toyM(c, o = {}) {
  const { rim, rimK = .55, ...rest } = o;
  const m = new THREE.MeshPhysicalMaterial({ color: c, roughness: .34, metalness: 0, clearcoat: .8, clearcoatRoughness: .25, ...rest });
  if (rim !== undefined) { const rc = new THREE.Color(rim); m.onBeforeCompile = sh => { sh.uniforms.rimColor = { value: rc }; sh.fragmentShader = 'uniform vec3 rimColor;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float rimF = pow(1.0 - clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0), 2.6); totalEmissiveRadiance += rimColor * rimF * ${rimK.toFixed(2)};`); }; m.customProgramCacheKey = () => 'trim' + rimK; }
  return m;
}
function blobGeo(pear, flat) {
  const geo = new THREE.SphereGeometry(1, 56, 40), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const f = 1 + pear * (-y); x *= f; z *= f; if (flat && y < -.78) y = -.78 + (y + .78) * .2; p.setXYZ(i, x, y, z); }
  geo.computeVertexNormals(); return geo;
}
function rrShape(w, h, r) { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; }
function rbox(w, h, d, r, bev) { const g = new THREE.ExtrudeGeometry(rrShape(w, h, r), { depth: d, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 5, curveSegments: 10 }); g.translate(0, 0, -d / 2); return g; }
function fanGeo(r, a0, a1, t) { const s = new THREE.Shape(); s.moveTo(0, 0); s.absarc(0, 0, r, a0, a1, false); s.lineTo(0, 0); for (let i = 0; i < 4; i++) {} const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelThickness: t * .6, bevelSize: t * .6, bevelSegments: 3, curveSegments: 16 }); g.translate(0, 0, -t / 2); return g; }
/* 단어마다 다른 생김새: 단어표 순서대로 동물을 골고루 나누고, 같은 동물끼리는 색과 장식이 겹치지 않게 한다 */
const ACC = ['', 'crown', 'horns', 'wizard', 'flower', 'bow', 'halo', 'antenna', 'leaf', 'spikes', 'star', 'cap'];
function lookOf(word, pos) {
  const T = TOY[pos], WL = typeof W !== 'undefined' ? W : null, list = (WL && WL[pos]) || [], i0 = list.findIndex(x => x[0] === word), idx = i0 >= 0 ? i0 : hash(pos + word) % 997;
  const K = T.kinds.length, kind = T.kinds[idx % K], j = Math.floor(idx / K);
  return { kind, hue: (j % 8) / 8, acc: ACC[(Math.floor(j / 8) + j) % ACC.length] };
}
function accessory(g, name, rnd) {
  if (!name) return;
  g.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(g), rc = new THREE.Raycaster(), ms = []; g.traverse(o => { if (o.isMesh && !o.isInstancedMesh && o.visible) ms.push(o); }); let top = null;
  for (const z of [0, .3, .6, -.3]) for (const x of [0, .2, -.2]) { rc.set(new THREE.Vector3(x, box.max.y + 5, z), new THREE.Vector3(0, -1, 0)); const h = rc.intersectObjects(ms, false)[0]; if (h && (!top || h.point.y > top.y + .05)) top = h.point; }
  if (!top) top = new THREE.Vector3(0, box.max.y, 0);
  const s = Math.max(.6, Math.min(1.3, (box.max.x - box.min.x) / 3.2)), a = new THREE.Group(); a.position.copy(top); a.scale.setScalar(s); g.add(a);
  const M = (c, o = {}) => toyM(c, { roughness: .3, ...o }), gold = M(0xffd23a, { metalness: .4, emissive: 0x4a3000 });
  const add = (geo, m, x, y, z, rx = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); a.add(o); return o; };
  if (name === 'crown') { add(new THREE.CylinderGeometry(.42, .38, .26, 24, 1, true), gold, 0, .1, 0); for (let i = 0; i < 5; i++) { const t = i / 5 * Math.PI * 2; add(new THREE.ConeGeometry(.09, .22, 8), gold, Math.cos(t) * .4, .32, Math.sin(t) * .4); } add(new THREE.SphereGeometry(.07, 12, 8), M(0xff3a6a, { emissive: 0x400010 }), 0, .14, .41); }
  else if (name === 'horns') { [-1, 1].forEach(d => add(new THREE.ConeGeometry(.12, .55, 12), M(0xfff2d8), d * .3, .2, 0, 0, -d * .35)); }
  else if (name === 'wizard') { add(new THREE.CylinderGeometry(.55, .55, .05, 24), M(0x5a3ac8), 0, .03, 0); add(new THREE.ConeGeometry(.36, .9, 20), M(0x6a4ae0), 0, .5, 0, -.15); add(new THREE.SphereGeometry(.06, 8, 6), gold, .05, .7, .17); }
  else if (name === 'flower') { const c = [0xff7aa8, 0xffe14a, 0x8ac8ff][Math.floor(rnd() * 3)]; for (let i = 0; i < 5; i++) { const t = i / 5 * Math.PI * 2; add(new THREE.SphereGeometry(.14, 12, 8), M(c), Math.cos(t) * .18 + .15, .12, Math.sin(t) * .18); } add(new THREE.SphereGeometry(.1, 12, 8), M(0xffd84a), .15, .16, 0); }
  else if (name === 'bow') { const m = M(0xff4a7a); [-1, 1].forEach(d => { const o = add(new THREE.ConeGeometry(.17, .34, 12), m, d * .2, .1, 0, 0, d * Math.PI / 2); o.scale.z = .5; }); add(new THREE.SphereGeometry(.09, 12, 8), m, 0, .1, 0); }
  else if (name === 'halo') { const h = add(new THREE.TorusGeometry(.38, .05, 10, 36), new THREE.MeshBasicMaterial({ color: 0xfff2a0 }), 0, .45, 0, Math.PI / 2); a.userData.spin = h; }
  else if (name === 'antenna') { [-1, 1].forEach(d => { add(new THREE.CylinderGeometry(.025, .025, .5, 6), M(0x333344), d * .18, .25, 0, 0, -d * .25); add(new THREE.SphereGeometry(.09, 12, 8), M(0xff5a5a, { emissive: 0x801010 }), d * .3, .5, 0); }); }
  else if (name === 'leaf') { add(new THREE.CylinderGeometry(.03, .03, .25, 6), M(0x4a8a3a), 0, .12, 0); [-1, 1].forEach(d => { const l = add(new THREE.SphereGeometry(.16, 12, 8), M(0x6fd060), d * .14, .26, 0, 0, d * .6); l.scale.set(1, .45, .6); }); }
  else if (name === 'spikes') { for (let i = -2; i <= 2; i++) add(new THREE.ConeGeometry(.08, .3 - Math.abs(i) * .04, 8), M(0x8a5af0), 0, .13, i * .16, i * .2); }
  else if (name === 'star') { const st = add(new THREE.OctahedronGeometry(.2), M(0xffd84a, { emissive: 0x6a4a00 }), 0, .35, 0); st.scale.set(1, 1, .4); a.userData.spin = st; }
  else if (name === 'cap') { add(new THREE.SphereGeometry(.4, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), M(0x3a8aff), 0, 0, 0); const b = add(new THREE.CylinderGeometry(.32, .32, .04, 20, 1, false, 0, Math.PI), M(0x2a6ad0), 0, .02, .25); b.rotation.y = -Math.PI / 2; }
  return a;
}
function buildToy(word, pos, salt = 0, force = null, opts = {}) {
  const T = TOY[pos], h = hash(pos + word) + salt * 7919, rnd = rngFrom(h), pick = a => a[Math.floor(rnd() * a.length)];
  const PR = TOY_PRESET[word] && T.kinds.includes(TOY_PRESET[word].kind) && !force && !salt ? TOY_PRESET[word] : null;
  const LK = !PR && !force && !salt ? lookOf(word, pos) : null;
  const kind = PR ? PR.kind : T.kinds.includes(force) ? force : LK ? LK.kind : pick(T.kinds);
  let col = PR?.col ?? (LK ? TPAL[kind][0] : pick(TPAL[kind]));
  if (LK && LK.hue) { const c = new THREE.Color(col), hl = {}; c.getHSL(hl); c.setHSL((hl.h + LK.hue) % 1, Math.max(hl.s, .45), Math.min(.72, Math.max(hl.l, .42))); col = c.getHex(); }
  const C0 = new THREE.Color(col), rimC = lighten(col, .55);
  const bodyM = toyM(col, { rim: rimC, emissive: C0.clone().multiplyScalar(.1) }), darkM = toyM(C0.clone().multiplyScalar(.68), { rim: rimC, rimK: .3 }), lightM = toyM(lighten(col, .45), { roughness: .45 });
  const pinkM = toyM(0xff9fb8, { roughness: .5 });
  const g = new THREE.Group(), anims = [], blink = [], hands = [];
  let lines = [word];
  if (word.includes(' ') && word.length > 9) { let best = 0, bd = 99; [...word].forEach((c, i) => { if (c === ' ' && Math.abs(i - (word.length - i - 1)) < bd) { bd = Math.abs(i - (word.length - i - 1)); best = i; } }); lines = [word.slice(0, best), word.slice(best + 1)]; }
  const LH = .98, rows = []; let total = 0;
  lines.forEach(ln => { let x = 0; const row = []; for (const ch of ln) { if (ch === ' ') { x += .42; continue; } const q = glyph(ch); row.push({ q, x }); x += q.w + .06; } const lw = x - .06; row.forEach(r => r.x -= lw / 2); total = Math.max(total, lw); rows.push(row); });
  const k = Math.min(1.05, 4.6 / (total + .4)), Wd = total * k, Hd = (lines.length - 1) * LH * k + .85 * k + .3, sxB = Math.max(2.0, Wd * .68 + .75), es = clamp(sxB / 2.1, .85, 1.4);
  const ell = (mat, p, s, par = g, r) => { const m = new THREE.Mesh(U, mat); m.position.set(...p); m.scale.set(...s); if (r) m.rotation.set(...r); par.add(m); return m; };
  let B = null; const rc = new THREE.Raycaster(), nmx = new THREE.Matrix3();
  const setBody = (bm, sx, sy, sz, cy, o = {}) => { bm.position.y = cy; if (!o.keepScale) bm.scale.set(sx, sy, sz); g.add(bm); g.updateMatrixWorld(true); const padY = cy - sy + Hd / 2 + sy * .3; B = { bm, sx, sy, sz, cy, padY, faceY: (padY + Hd / 2 + cy + sy * .86) / 2, ...o }; };
  const cast = (o, d) => { rc.set(o, d.clone().normalize()); const hit = rc.intersectObject(B.bm, false)[0]; if (!hit) return null; nmx.getNormalMatrix(B.bm.matrixWorld); return { p: hit.point.clone(), n: hit.face.normal.clone().applyMatrix3(nmx).normalize() }; };
  const front = (x, y) => cast(new THREE.Vector3(x, y, 30), new THREE.Vector3(0, 0, -1)) || { p: new THREE.Vector3(x, y, B.sz * .8), n: FWD.clone() };
  const topAt = x => cast(new THREE.Vector3(x, B.cy + B.sy * 3, 0), new THREE.Vector3(0, -1, 0)) || { p: new THREE.Vector3(x, B.cy + B.sy * .9, 0), n: UP.clone() };
  const side = (d, y) => cast(new THREE.Vector3(d * 30, y, 0), new THREE.Vector3(-d, 0, 0));
  const onSurf = (mat, a, y, s) => { const hh = cast(new THREE.Vector3(Math.sin(a) * 30, y, Math.cos(a) * 30), new THREE.Vector3(-Math.sin(a), 0, -Math.cos(a))); if (!hh) return null; const sp = ell(mat, [0, 0, 0], s); orient(sp, hh.n); sp.position.copy(hh.p); return sp; };
  const orient = (o, n) => o.quaternion.setFromUnitVectors(FWD, n);
  const SY = sx => Math.max(sx * .98, (2.0 + Hd + .8) / 2);
  const animal = ear => {
    const sx = sxB, sy = SY(sx), sz = sx * .88, bm = new THREE.Mesh(blobGeo(.12, true), bodyM); setBody(bm, sx, sy, sz, sy + .2);
    [-1, 1].forEach(d => { const P = topAt(d * sx * .58).p;
      if (ear === 'floppy') { const e = new THREE.Group(); e.position.set(P.x + d * .1, P.y - .05, P.z); e.rotation.z = d * 1.05; ell(darkM, [d * .1, -.55, 0], [.42, .78, .22], e); g.add(e); anims.push(t => { e.rotation.z = d * (1.05 + Math.sin(t * 3 + d) * .06); }); }
      if (ear === 'long') { const e = new THREE.Group(); e.position.set(P.x * .8, P.y - .1, P.z); e.rotation.z = -d * .18; ell(bodyM, [0, .95, 0], [.3, 1.05, .17], e); ell(pinkM, [0, .95, .1], [.16, .78, .08], e); g.add(e); anims.push(t => { e.rotation.z = -d * (.18 + Math.sin(t * 2.4 + d) * .05); }); }
      if (ear === 'round') { ell(bodyM, [P.x + d * .05, P.y + .05, P.z], [.46, .46, .26]); ell(lightM, [P.x + d * .05, P.y + .05, P.z + .14], [.26, .26, .12]); }
      if (ear === 'point') { const c = new THREE.Mesh(new THREE.ConeGeometry(.4, .8, 4), darkM); c.position.set(P.x + d * .15, P.y + .22, P.z); c.rotation.z = -d * .25; g.add(c); const c2 = new THREE.Mesh(new THREE.ConeGeometry(.22, .5, 4), pinkM); c2.position.set(P.x + d * .15, P.y + .18, P.z + .12); c2.rotation.z = -d * .25; g.add(c2); }
    });
    if (kind === 'dog') { const P = topAt(0).p; [-1, 0, 1].forEach(i => { const c = new THREE.Mesh(new THREE.ConeGeometry(.12, .42, 10), bodyM); c.position.set(P.x + i * .14, P.y + .12, P.z + .05); c.rotation.z = -i * .5; g.add(c); });
      [[2.2, .25, .55], [2.9, -.2, .6], [3.6, .4, .45], [-2.3, -.3, .5], [1.9, -.55, .35], [-1.7, .35, .4]].forEach(([a, yy, s]) => onSurf(darkM, a, B.cy + yy * sy, [s, s * .8, .05])); }
    if (kind === 'bear' || kind === 'dog') for (let i = 0; i < 6; i++) onSurf(toyM(C0.clone().multiplyScalar(.85)), rnd() * 6.28, B.cy + (rnd() - .3) * sy, [.05, .05, .03]);
    const f = front(0, B.faceY - .4 * es); ell(kind === 'rabbit' ? bodyM : lightM, [0, f.p.y, f.p.z - .02], [.5 * es, .34 * es, .3]); ell(toyM(kind === 'rabbit' ? 0xf08aa8 : 0x2a1a22), [0, f.p.y + .12 * es, f.p.z + .26], [.15 * es, .1 * es, .1]); B.mouthY = f.p.y - .14 * es; B.mouthZ = .28;
    ell(kind === 'rabbit' ? lightM : darkM, [0, B.cy - B.sy * .4, -sz * .95], [.34, .34, .34]);
    if (kind === 'cat') [-1, 1].forEach(d => [0, 1].forEach(j => { const w = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, .8, 4), toyM(0xffffff)); w.rotation.z = Math.PI / 2 + d * (j - .5) * .3; w.position.set(d * (sx * .62 + .3), f.p.y + .12 + (j - .5) * .16, f.p.z - .2); g.add(w); }));
    B.arms = bodyM; B.paw = true; B.feet = bodyM;
  };
  const KF = {
    dog: () => animal('floppy'), rabbit: () => animal('long'), bear: () => animal('round'), cat: () => animal('point'),
    book() {
      const sx = sxB * .95, sy = Math.max(sx * 1.15, (2 + Hd + .9) / 2), d = 1.35, bm = new THREE.Mesh(rbox(2 * sx, 2 * sy, d, .3, .12), bodyM); setBody(bm, sx, sy, sx, sy + .2, { keepScale: true }); B.sz = d / 2 + .12;
      const pg = new THREE.Mesh(new THREE.BoxGeometry(2 * sx - .1, 2 * sy - .3, d * .78), toyM(0xfff3dc, { roughness: .85, clearcoat: 0 })); pg.position.set(.16, B.cy, 0); g.add(pg);
      for (let i = 0; i < 6; i++) { const ln = new THREE.Mesh(new THREE.BoxGeometry(.02, 2 * sy - .34, .01), toyM(0xd8c8a8)); ln.position.set(sx + .07, B.cy, -d * .35 + i * d * .14); g.add(ln); }
      const goldM = toyM(0xd8b25a, { metalness: .6, roughness: .35, clearcoat: .3 }), fz = d / 2 + .13;
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b2]) => { const h1 = new THREE.Mesh(new THREE.BoxGeometry(.55, .045, .03), goldM), v1 = new THREE.Mesh(new THREE.BoxGeometry(.045, .55, .03), goldM); h1.position.set(a * (sx - .45), B.cy + b2 * (sy - .2), fz); v1.position.set(a * (sx - .2), B.cy + b2 * (sy - .45), fz); g.add(h1, v1); const dot = ell(goldM, [a * (sx - .32), B.cy + b2 * (sy - .32), fz], [.06, .06, .03]); });
      const vig = new THREE.Mesh(new THREE.ShapeGeometry(rrShape(2 * sx - .5, 2 * sy - .5, .3)), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .0 })); vig.position.set(0, B.cy, fz); g.add(vig);
      const rib = new THREE.Group(); rib.position.set(-sx * .2, B.cy + sy + .1, fz - .02); const rm = toyM(0xf2b632, { roughness: .4 }); const r1 = new THREE.Mesh(new THREE.BoxGeometry(.34, .9, .05), rm); r1.position.y = -.38; rib.add(r1); [-1, 1].forEach(s => { const n1 = new THREE.Mesh(new THREE.BoxGeometry(.2, .26, .05), rm); n1.position.set(s * .09, -.88, 0); n1.rotation.z = s * .5; rib.add(n1); }); const top = new THREE.Mesh(new THREE.BoxGeometry(.34, .05, d * .7), rm); top.position.set(0, .02, -d * .32); rib.add(top); g.add(rib);
      B.arms = toyM(new THREE.Color(col).lerp(new THREE.Color(0x9fb0ff), .35), { rim: rimC }); B.feet = B.arms; B.mouth = 'squiggle';
    },
    bulb() {
      const sx = sxB * .98, sy = Math.max(sx * 1.08, (2 + Hd + .8) / 2), cy = sy + 1.25;
      const glass = toyM(0xeaf6ff, { transparent: true, opacity: .2, roughness: .02, clearcoat: 1, depthWrite: false, rim: 0xffffff, rimK: .9 });
      const bm = new THREE.Mesh(blobGeo(-.3, false), glass); bm.renderOrder = 2; setBody(bm, sx, sy, sx * .95, cy);
      const base = toyM(0x55596a, { metalness: .85, roughness: .3, clearcoat: .2 }), gold = toyM(0xc9a24a, { metalness: .8, roughness: .3 });
      const nk = new THREE.Mesh(new THREE.CylinderGeometry(sx * .46, sx * .5, .3, 32), gold); nk.position.y = cy - sy * .88; g.add(nk);
      for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(sx * (.44 - i * .03), sx * (.44 - i * .03), .2, 32), base); c.position.y = cy - sy * .88 - .24 - i * .24; g.add(c); const tr = new THREE.Mesh(new THREE.TorusGeometry(sx * (.44 - i * .03), .05, 8, 32), base); tr.rotation.x = Math.PI / 2; tr.position.y = c.position.y - .1; g.add(tr); }
      const fm = new THREE.MeshBasicMaterial({ color: 0xfff2b0 }), fy = cy + sy * .48, fz = sx * .2;
      [-1, 1].forEach(d => { const w = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, sy * .9, 6), toyM(0xb0b4c0, { metalness: .7 })); w.position.set(d * .22, fy - sy * .45, fz - .1); w.rotation.z = d * .12; g.add(w); });
      for (let i = 0; i < 6; i++) { const c = new THREE.Mesh(new THREE.TorusGeometry(.13, .035, 6, 14, Math.PI), fm); c.position.set(-.33 + i * .13, fy + (i % 2 ? .08 : -.02), fz); c.rotation.z = i % 2 ? Math.PI : 0; g.add(c); }
      [[-.4, 0], [.4, 0]].forEach(([x]) => { const s1 = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, .5, 6), fm); s1.position.set(x * .8, fy + .15, fz); s1.rotation.z = x * .9; g.add(s1); });
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xffc040, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: .9 })); sp.scale.set(sx * 2.4, sx * 2.2, 1); sp.position.set(0, fy, fz); g.add(sp); anims.push(t => { sp.material.opacity = .78 + Math.sin(t * 3) * .12; });
      B.noEyes = true; B.mouth = 'open'; B.faceY = cy + sy * .05; B.mouthY = cy + sy * .12; B.padY = cy - sy * .42; B.arms = base; B.mech = true; B.feet = base; B.padCol = 0xffc040;
    },
    pack() {
      const sx = sxB, sy = Math.max(sx * 1.05, (2 + Hd + .8) / 2), d = sx * 1.05, bm = new THREE.Mesh(rbox(2 * sx, 2 * sy, d, 1.0, .3), bodyM); setBody(bm, sx, sy, d, sy + .2, { keepScale: true }); B.sz = d / 2 + .3;
      const hd = new THREE.Mesh(new THREE.TorusGeometry(.42, .13, 12, 28, Math.PI), darkM); hd.position.set(0, B.cy + sy + .18, 0); g.add(hd);
      [-1, 1].forEach(s => { const pk = new THREE.Mesh(rbox(.5, sy * .95, d * .7, .22, .1), darkM); pk.position.set(s * (sx + .22), B.cy - sy * .2, 0); g.add(pk); const fl = new THREE.Mesh(rbox(.56, .3, d * .74, .12, .06), bodyM); fl.position.set(s * (sx + .22), B.cy + sy * .3, 0); g.add(fl); });
      const fp = new THREE.Mesh(rbox(Wd + 1.1, Hd + .6, .3, .4, .1), darkM); fp.position.set(0, B.padY = B.cy - sy + Hd / 2 + sy * .3, B.sz - .05); g.add(fp);
      [-1, 1].forEach(s => { const st = new THREE.Mesh(new THREE.BoxGeometry(.22, sy * 1.2, .08), darkM); st.position.set(s * sx * .55, B.cy + sy * .45, B.sz - .02); st.scale.y = .35; g.add(st); });
      B.arms = bodyM; B.feet = darkM; B.padZ = .2;
    },
    whale() {
      const sx = sxB * 1.08, sy = SY(sx) * .95, sz = sx * .88, bm = new THREE.Mesh(blobGeo(.08, true), bodyM); setBody(bm, sx, sy, sz, sy + .2);
      const tl = new THREE.Group(); tl.position.set(-sx * .85, B.cy - sy * .15, -.2); ell(bodyM, [-.35, .35, 0], [.38, .7, .32], tl, [0, 0, .75]); const fk = new THREE.Group(); fk.position.set(-.82, .95, 0); [-1, 1].forEach(s => ell(bodyM, [s * .32, .1, 0], [.5, .22, .14], fk, [0, 0, s * .55])); tl.add(fk); g.add(tl); anims.push(t => { fk.rotation.z = Math.sin(t * 2.5) * .15; });
      const wm = toyM(0xa8d8ff, { transparent: true, opacity: .8, roughness: .1, emissive: new THREE.Color(0x5aa0ff).multiplyScalar(.3) }), P = topAt(0).p;
      const col0 = new THREE.Mesh(new THREE.CylinderGeometry(.08, .12, .55, 10), wm); col0.position.set(0, P.y + .25, P.z); g.add(col0);
      [-1, 0, 1].forEach(s => { for (let i = 0; i < 5; i++) { const a = i / 4; ell(wm, [s * (.1 + a * .55), P.y + .55 + Math.sin(a * Math.PI * .8) * .35 + (s === 0 ? .15 * a : 0), P.z], [.11 - a * .01, .11, .1]); } });
      [-1, 1].forEach(s => { if (s > 0) ell(bodyM, [sx * .95, B.cy - sy * .15, .15], [.55, .24, .2], g, [0, 0, -.6]); });
      for (let i = 0; i < 12; i++) onSurf(lightM, rnd() * 6.28, B.cy + (rnd() * .9 - .1) * sy, [.06, .06, .03]);
      B.feet = bodyM;
    },
    jelly() {
      const sx = sxB * .95, sy = SY(sx) * .92, cy = sy + 1.7, jm = toyM(col, { transparent: true, opacity: .72, roughness: .1, clearcoat: 1, emissive: C0.clone().multiplyScalar(.25), rim: lighten(col, .6), rimK: .8 });
      const bm = new THREE.Mesh(blobGeo(-.12, false), jm); setBody(bm, sx, sy, sx * .9, cy);
      const tm = toyM(lighten(col, .2), { transparent: true, opacity: .7, roughness: .15, emissive: C0.clone().multiplyScalar(.25) });
      const sk = new THREE.Mesh(new THREE.TorusGeometry(sx * .92, .2, 12, 48), jm); sk.rotation.x = Math.PI / 2; sk.position.y = cy - sy * .62; g.add(sk);
      for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; ell(jm, [Math.sin(a) * sx * 1.0, cy - sy * .7, Math.cos(a) * sx * .9], [.26, .2, .22]); }
      for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + .2, tg = new THREE.Group(); tg.position.set(Math.sin(a) * sx * .6, cy - sy * .78, Math.cos(a) * sx * .45); let r = .14; const segs = []; for (let j = 0; j < 10; j++) { segs.push(ell(tm, [0, -j * .17, 0], [r, r, r], tg)); r *= .93; } g.add(tg);
        anims.push(t => segs.forEach((s, j) => { s.position.x = Math.sin(t * 2.2 + i + j * .55) * .05 * j; s.position.z = Math.cos(t * 1.8 + i + j * .5) * .03 * j; })); }
      B.noPed = false; B.flat = true;
    },
    fish() {
      const sx = sxB * 1.04, sy = SY(sx) * .95, sz = sx * .85, bm = new THREE.Mesh(blobGeo(.05, true), bodyM); setBody(bm, sx, sy, sz, sy + .2);
      const fm = toyM(lighten(col, .3), { transparent: true, opacity: .88, roughness: .25, emissive: C0.clone().multiplyScalar(.15) });
      const tf = new THREE.Mesh(fanGeo(1.25, -.7, .7, .06), fm); tf.position.set(sx * .88, B.cy + .1, -.1); g.add(tf); anims.push(t => { tf.rotation.y = Math.sin(t * 4) * .35; });
      const df = new THREE.Mesh(fanGeo(1.0, Math.PI * .5, Math.PI * .95, .05), fm); df.position.set(sx * .15, B.cy + sy * .75, -.2); g.add(df);
      const sf = new THREE.Mesh(fanGeo(.65, Math.PI * .75, Math.PI * 1.25, .05), fm); sf.position.set(-sx * .92, B.cy - .1, .2); g.add(sf); anims.push(t => { sf.rotation.y = Math.sin(t * 3) * .4; });
      for (let i = 0; i < 9; i++) onSurf(lightM, rnd() * 6.28, B.cy + (rnd() - .4) * sy, [.07, .07, .03]);
      B.feet = darkM;
    },
    chick() {
      const sx = sxB, sy = SY(sx), bm = new THREE.Mesh(blobGeo(.08, true), bodyM); setBody(bm, sx, sy, sx * .9, sy + .2);
      const wM = toyM(0xfffaf4, { rim: 0xffffff, rimK: .3 });
      [-1, 1].forEach(s => { const wg = new THREE.Group(); wg.position.set(s * sx * .85, B.cy + sy * .2, -.2); for (let j = 0; j < 5; j++) ell(wM, [s * (.35 + j * .18), .2 + j * .2, 0], [.7 - j * .06, .17, .1], wg, [0, 0, s * (.35 + j * .18)]); g.add(wg); anims.push(t => { wg.rotation.z = s * Math.sin(t * 5) * .12; }); });
      const P = topAt(0).p; [-.22, 0, .22].forEach((x, i) => ell(toyM(0xf0607a), [x, P.y + .18 + (i === 1 ? .12 : 0), P.z], [.15, .27, .14], g, [0, 0, -x * 1.6]));
      B.beak = true; B.feet = toyM(0xf0902a); B.arms = bodyM;
    },
    butterfly() {
      const sx = sxB * 1.0, sy = SY(sx), bm = new THREE.Mesh(blobGeo(.08, true), bodyM); setBody(bm, sx, sy, sx * .85, sy + .2);
      const wc = PR?.wing ?? lighten(col, .45), wm = toyM(wc, { transparent: true, opacity: .85, side: THREE.DoubleSide, roughness: .2, emissive: new THREE.Color(0xff8ad0).multiplyScalar(.35), rim: 0xffffff, rimK: .4 }), spm = new THREE.MeshBasicMaterial({ color: 0xffc8ee, transparent: true, opacity: .9 });
      [-1, 1].forEach(s => { const wg = new THREE.Group(); wg.position.set(s * sx * .4, B.cy + sy * .1, -.5);
        ell(wm, [s * sx * .6, sy * .55, 0], [sx * .62, sy * .7, .06], wg, [0, 0, s * -.35]); ell(spm, [s * sx * .62, sy * .6, .08], [.4, .5, .02], wg, [0, 0, s * -.35]); ell(spm, [s * sx * .45, sy * .2, .08], [.22, .26, .02], wg);
        ell(wm, [s * sx * .5, -sy * .4, 0], [sx * .45, sy * .45, .06], wg, [0, 0, s * .45]); ell(spm, [s * sx * .5, -sy * .4, .08], [.26, .3, .02], wg);
        g.add(wg); anims.push(t => { wg.rotation.y = s * Math.sin(t * 3.5) * .25; }); });
      [-1, 1].forEach(s => { const P = topAt(s * sx * .22).p, a = new THREE.Group(); a.position.copy(P); a.rotation.z = -s * .35; const st = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, .8, 8), darkM); st.position.y = .4; a.add(st); ell(darkM, [0, .82, 0], [.15, .15, .15], a); g.add(a); });
      B.feet = darkM; B.arms = bodyM;
    },
    bee() {
      const sx = sxB, sy = SY(sx), geo = blobGeo(.04, true), p = geo.attributes.position, cs = [], yel = new THREE.Color(col), brn = new THREE.Color(0x5a3418);
      for (let i = 0; i < p.count; i++) { const y = p.getY(i), z = p.getZ(i); const c = (y < .02 || (y > .3 && y < .44 && z < .4)) ? brn : yel; cs.push(c.r, c.g, c.b); } geo.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3));
      const bm = new THREE.Mesh(geo, toyM(0xffffff, { vertexColors: true, rim: rimC, rimK: .4 })); setBody(bm, sx, sy, sx * .88, sy + .2);
      const wm = toyM(0xeef6ff, { transparent: true, opacity: .75, roughness: .1, rim: 0xffffff, rimK: .6, side: THREE.DoubleSide });
      [-1, 1].forEach(s => { const w = ell(wm, [s * sx * .75, B.cy + sy * .9, -sx * .35], [.45, .95, .06], g, [.2, 0, -s * .7]); anims.push(t => { w.rotation.z = -s * (.7 + Math.sin(t * 18) * .1); }); });
      [-1, 1].forEach(s => { const P = topAt(s * sx * .3).p, a = new THREE.Group(); a.position.copy(P); a.rotation.z = -s * .35; const st = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, .75, 8), toyM(0x3a2418)); st.position.y = .37; a.add(st); ell(toyM(0x3a2418), [0, .78, 0], [.16, .16, .16], a); g.add(a); });
      B.arms = toyM(col, { rim: rimC }); B.feet = toyM(0x3a2418);
    },
    germ() {
      const sx = sxB * .95, sy = Math.max(sx, (2 + Hd + .8) / 2), sz = sx;
      const gm = toyM(col, { clearcoat: 1, roughness: .15, transparent: true, opacity: .9, emissive: C0.clone().multiplyScalar(.2), rim: lighten(col, .6), rimK: .7 });
      const bm = new THREE.Mesh(new THREE.SphereGeometry(1, 56, 40), gm); setBody(bm, sx, sy, sz, sy + .3);
      const n = 20, tipM = toyM(lighten(col, .35), { emissive: C0.clone().multiplyScalar(.3), rim: 0xffffff, rimK: .5 }), stalks = PR?.eye === 'stalks';
      for (let i = 0; i < n; i++) { const y = 1 - (i + .5) / n * 2, rr = Math.sqrt(1 - y * y), a = i * 2.39996, d = new THREE.Vector3(Math.cos(a) * rr, y, Math.sin(a) * rr); if (d.z > .45 && d.y < .7 && d.y > -.75) continue; if (stalks && d.y > .6) continue;
        const o = new THREE.Group(); o.position.set(d.x * sx * .95, B.cy + d.y * sy * .95, d.z * sz * .95); o.quaternion.setFromUnitVectors(UP, new THREE.Vector3(d.x / sx, d.y / sy, d.z / sz).normalize());
        const st = new THREE.Mesh(new THREE.CylinderGeometry(.11, .16, .45, 10), gm); st.position.y = .2; o.add(st); ell(tipM, [0, .48, 0], [.24, .24, .24], o); g.add(o); anims.push(t => { o.scale.setScalar(1 + Math.sin(t * 3 + i) * .05); }); }
      if (stalks) [[-.5, .85], [-.2, 1.05], [.2, 1.05], [.5, .85], [0, .95]].forEach(([x, yy], i) => { const P = topAt(x * sx).p, o = new THREE.Group(); o.position.copy(P).add(new THREE.Vector3(0, -.05, i === 4 ? -.3 : 0)); o.rotation.z = -x * .6; const st = new THREE.Mesh(new THREE.CylinderGeometry(.08, .1, .5, 8), gm); st.position.y = .22; o.add(st);
        const eg = new THREE.Group(); eg.position.y = .58; ell(toyM(0xffffff, { clearcoat: .5 }), [0, 0, 0], [.24, .24, .24], eg); ell(toyM(0x1d1630, { roughness: .15 }), [0, 0, .17], [.13, .13, .1], eg); ell(new THREE.MeshBasicMaterial({ color: 0xffffff }), [.04, .05, .26], [.04, .04, .02], eg); ell(gm, [0, .14, .04], [.27, .14, .26], eg); o.add(eg); g.add(o); anims.push(t => { o.rotation.x = Math.sin(t * 2 + i) * .12; }); blink.push(eg); });
      for (let i = 0; i < 8; i++) onSurf(tipM, rnd() * 6.28, B.cy + (rnd() - .5) * sy * 1.5, [.09, .09, .04]);
      B.cyclops = PR ? PR.eye === 'cyclops' : rnd() > .5; B.feet = gm;
    }
  };
  /* ===== 사실적인 동물 형체 (머리·몸통·다리·꼬리를 따로 만들어 실제 비율로) ===== */
  const V3 = a => new THREE.Vector3(...a), upd = () => g.updateMatrixWorld(true);
  const LP = new THREE.SphereGeometry(1, 12, 9), ellL = (mat, p, s, par = g, r) => { const m = new THREE.Mesh(LP, mat); m.position.set(...p); m.scale.set(...s); if (r) m.rotation.set(...r); par.add(m); return m; };
  const tube = (p1, p2, r1, r2, mat, par = g) => { const a = V3(p1), b = V3(p2), d = b.clone().sub(a), L = d.length(); const m = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, L, 16, 1, true), mat); m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(UP, d.clone().normalize()); par.add(m); ell(mat, p1, [r1, r1, r1], par); ell(mat, p2, [r2, r2, r2], par); return m; };
  const castM = (mesh, o, d) => { rc.set(o, d.clone().normalize()); const hit = rc.intersectObject(mesh, false)[0]; if (!hit) return null; nmx.getNormalMatrix(mesh.matrixWorld); return { p: hit.point.clone(), n: hit.face.normal.clone().applyMatrix3(nmx).normalize() }; };
  const frontOn = (mesh, x, y) => castM(mesh, new THREE.Vector3(x, y, 40), new THREE.Vector3(0, 0, -1));
  const EM = { dk: toyM(0x1a1226, { roughness: .12, clearcoat: 1 }), wh: new THREE.MeshBasicMaterial({ color: 0xffffff }), lid: toyM(C0.clone().multiplyScalar(.92), { roughness: .4 }), brow: toyM(C0.clone().multiplyScalar(.45), { roughness: .5 }) };
  const eyeP = (p, n, r, d, lid = true) => { n = n.clone().lerp(FWD, .45).normalize(); const e = new THREE.Group(); orient(e, n); e.position.copy(p).addScaledVector(n, .01);
    const ball = new THREE.Group(); ell(EM.dk, [0, 0, r * .2], [r, r * 1.05, r * .6], ball); ell(EM.wh, [-r * .32, r * .3, r * .74], [r * .26, r * .26, r * .1], ball); ell(EM.wh, [r * .28, -r * .28, r * .74], [r * .12, r * .12, r * .08], ball); e.add(ball);
    g.add(e); blink.push(ball); };
  const cheekP = (p, n, s) => { const c = ell(toyM(0xff8fae, { roughness: .8, clearcoat: 0, transparent: true, opacity: .7 }), [0, 0, 0], [s, s * .65, .03]); orient(c, n); c.position.copy(p).addScaledVector(n, -.004); };
  const frownP = (p, n, w) => { const a = new THREE.Mesh(new THREE.TorusGeometry(w, w * .2, 8, 16, Math.PI), EM.dk); orient(a, n); a.position.copy(p).addScaledVector(n, .01); g.add(a); };
  const wMouthP = (p, n, w) => [-1, 1].forEach(s => { const a = new THREE.Mesh(new THREE.TorusGeometry(w * .5, w * .16, 6, 12, Math.PI), EM.dk); orient(a, n); a.rotateZ(Math.PI); a.position.copy(p).addScaledVector(n, .01).add(new THREE.Vector3(s * w * .5, 0, 0)); g.add(a); });
  const faceFront = (head, hx, hy, hr, o = {}) => { upd(); [-1, 1].forEach(d => { const f = frontOn(head, hx + d * hr * (o.sep ?? .4), hy + hr * (o.ey ?? .15)); if (f) eyeP(f.p, f.n, hr * (o.er ?? .2), d, o.lid ?? true); }); [-1, 1].forEach(d => { const f = frontOn(head, hx + d * hr * .6, hy - hr * .12); if (f) cheekP(f.p, f.n, hr * .15); }); };
  const furGeo = (geo, amp, fr) => { const p = geo.attributes.position, nn = geo.attributes.normal; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = amp * Math.sin(x * fr) * Math.sin(y * fr * 1.1 + 1) * Math.sin(z * fr * .9 + 2); p.setXYZ(i, x + nn.getX(i) * d, y + nn.getY(i) * d, z + nn.getZ(i) * d); } geo.computeVertexNormals(); return geo; };
  const mesh = (geo, mat, p, s, r) => { const m = new THREE.Mesh(geo, mat); m.position.set(...p); if (s) m.scale.set(...s); if (r) m.rotation.set(...r); g.add(m); return m; };
  const setB = (bm, sx, sy, sz, cy, o = {}) => { upd(); B = { bm, sx, sy, sz, cy, custom: true, padZ: .03, ...o }; };
  const pw0 = Wd + .85, tw = clamp(pw0 / 2 * 1.28, 1.25, 3.6);
  const nose = (p, s) => ell(toyM(0x2a1a22, { roughness: .2 }), p, s);
  const pawPads = (p, s) => { ellL(pinkM, [p[0], p[1], p[2]], [s * .5, s * .35, s * .2]); for (let t = -1; t <= 1; t++) ellL(pinkM, [p[0] + t * s * .42, p[1] + s * .55, p[2] - s * .05], [s * .16, s * .16, s * .1]); };
  const surfSpots = (target, mat, n, yLo, yHi, size, avoidFront = true) => { for (let i = 0; i < n * 3 && n > 0; i++) { const a = rnd() * 6.28, y = yLo + rnd() * (yHi - yLo); if (avoidFront && Math.cos(a) > .55) continue; const hh = castM(target, new THREE.Vector3(Math.sin(a) * 40, y, Math.cos(a) * 40), new THREE.Vector3(-Math.sin(a), 0, -Math.cos(a))); if (!hh) continue; const s = size * (.6 + rnd() * .7); const sp = ell(mat, [0, 0, 0], [s, s * .8, .03]); orient(sp, hh.n); sp.position.copy(hh.p).addScaledVector(hh.n, -.01); n--; } };
  const quad = (kindQ) => {
    const s = tw, cat = kindQ === 'cat', sl = cat ? .88 : 1, ty = s * 1.3 + .35;
    const torso = mesh(furGeo(new THREE.SphereGeometry(1, 56, 40), .012, 10), bodyM, [0, ty, 0], [s * sl, s * 1.3, s * .95], [-.1, 0, 0]);
    [-1, 1].forEach(d => {
      ell(bodyM, [d * s * .7 * sl, s * .6, -s * .28], [s * .5, s * .52, s * .78]);
      ell(bodyM, [d * s * .9 * sl, .14, s * .22], [s * .23, s * .13, s * .42]);
      tube([d * s * .6 * sl, ty - s * .45, s * .38], [d * s * .56 * sl, .26, s * .6], s * .21 * sl, s * .16 * sl, bodyM);
      ell(bodyM, [d * s * .56 * sl, .14, s * .72], [s * .21, s * .13, s * .3]);
      for (let t = -1; t <= 1; t++) ellL(bodyM, [d * s * .56 * sl + t * s * .1, .12, s * .97], [s * .065, s * .065, s * .065]);
    });
    const hr = s * (cat ? .68 : .7), hy = ty + s * 1.28 + hr * .35, hz = s * .3;
    ell(bodyM, [0, ty + s * 1.02, s * .14], [s * .55 * sl, s * .5, s * .55]);
    const head = ell(bodyM, [0, hy, hz], cat ? [hr * 1.05, hr * .92, hr * .9] : [hr, hr * .9, hr * .92]);
    if (cat) {
      [-1, 1].forEach(d => { ell(lightM, [d * hr * .2, hy - hr * .32, hz + hr * .76], [hr * .24, hr * .19, hr * .2]); const c = new THREE.Mesh(new THREE.ConeGeometry(hr * .36, hr * .75, 4), bodyM); c.position.set(d * hr * .55, hy + hr * .82, hz - hr * .05); c.rotation.set(0, Math.PI / 4, -d * .3); g.add(c); const c2 = new THREE.Mesh(new THREE.ConeGeometry(hr * .2, hr * .45, 4), pinkM); c2.position.set(d * hr * .55, hy + hr * .76, hz + hr * .1); c2.rotation.set(0, Math.PI / 4, -d * .3); g.add(c2);
        [-.12, .12].forEach(j => { const w = new THREE.Mesh(new THREE.CylinderGeometry(.008 * s, .008 * s, hr * 1.1, 4), toyM(0xffffff)); w.rotation.z = Math.PI / 2 + d * j * 1.5; w.position.set(d * hr * .75, hy - hr * .33 + j * hr * .4, hz + hr * .7); g.add(w); }); });
      ell(pinkM, [0, hy - hr * .2, hz + hr * .93], [hr * .1, hr * .07, hr * .07]);
      const pts = []; for (let i = 0; i <= 10; i++) { const a = -Math.PI * .9 + i / 10 * Math.PI * 1.25; pts.push([Math.cos(a) * s * 1.1, .18 + Math.sin(i / 10 * Math.PI) * .1, Math.sin(a) * s * .95]); } for (let i = 0; i < 10; i++) tube(pts[i], pts[i + 1], s * .13, s * .12, darkM);
    } else {
      ell(lightM, [0, hy - hr * .32, hz + hr * .72], [hr * .46, hr * .34, hr * .52]); nose([0, hy - hr * .17, hz + hr * 1.2], [hr * .17, hr * .12, hr * .12]);
      [-1, 1].forEach(d => { const e = new THREE.Group(); e.position.set(d * hr * .72, hy + hr * .5, hz - hr * .05); e.rotation.z = d * .3; ell(darkM, [d * hr * .12, -hr * .62, 0], [hr * .32, hr * .76, hr * .14], e); g.add(e); anims.push(t => { e.rotation.z = d * (.3 + Math.sin(t * 3 + d) * .05); }); });
      tube([0, s * .5, -s * .85], [s * .3, s * .95, -s * 1.2], s * .13, s * .1, bodyM); tube([s * .3, s * .95, -s * 1.2], [s * .22, s * 1.4, -s * 1.08], s * .1, s * .06, bodyM);
    }
    setB(torso, s * 1.05, s * 1.3, s, ty, { padY: ty - s * .08 });
    faceFront(head, 0, hy, hr, { sep: .4, ey: .2, er: .2 });
    if (cat) frownP(V3([0, hy - hr * .38, hz + hr * .9]), FWD, hr * .07); else wMouthP(V3([0, hy - hr * .5, hz + hr * 1.15]), FWD, hr * .13);
    if (kind === 'dog') { surfSpots(torso, darkM, 5, ty - s * .8, ty + s, s * .32); upd(); surfSpots(head, darkM, 1, hy, hy + hr * .6, hr * .3); }
  };
  Object.assign(KF, {
    dog: () => quad('dog'), cat: () => quad('cat'),
    rabbit() {
      const s = tw, ty = s * 1.12 + .18;
      const torso = mesh(furGeo(new THREE.SphereGeometry(1, 56, 40), .012, 10), bodyM, [0, ty, 0], [s, s * 1.15, s * .95]);
      [-1, 1].forEach(d => { ell(bodyM, [d * s * .68, s * .6, -s * .12], [s * .55, s * .62, s * .85]); ell(bodyM, [d * s * .72, .12, s * .42], [s * .22, s * .12, s * .62]); ellL(pinkM, [d * s * .72, .06, s * .9], [s * .1, s * .03, s * .14]);
        tube([d * s * .45, s * .62, s * .62], [d * s * .42, .2, s * .82], s * .14, s * .12, bodyM); ell(bodyM, [d * s * .42, .13, s * .9], [s * .15, s * .11, s * .2]); });
      const hr = s * .66, hy = ty + s * 1.02 + hr * .42, hz = s * .2;
      const head = ell(bodyM, [0, hy, hz], [hr * 1.05, hr * .9, hr * .95]);
      [-1, 1].forEach(d => { ell(lightM, [d * hr * .2, hy - hr * .36, hz + hr * .8], [hr * .24, hr * .2, hr * .2]); const e = new THREE.Group(); e.position.set(d * hr * .32, hy + hr * .65, hz - hr * .1); e.rotation.set(-.15, 0, -d * .14); ell(bodyM, [0, hr * 1.05, 0], [hr * .27, hr * 1.1, hr * .12], e); ell(pinkM, [0, hr * 1.02, hr * .07], [hr * .15, hr * .88, hr * .05], e); g.add(e); anims.push(t => { e.rotation.z = -d * (.14 + Math.sin(t * 2.4 + d) * .05); }); });
      ell(pinkM, [0, hy - hr * .2, hz + hr * .92], [hr * .12, hr * .08, hr * .08]);
      ell(lightM, [0, s * .55, -s * 1.0], [s * .3, s * .3, s * .28]);
      setB(torso, s * 1.05, s * 1.15, s, ty, { padY: ty - s * .12 });
      faceFront(head, 0, hy, hr, { sep: .42, ey: .15, er: .2 }); frownP(V3([0, hy - hr * .5, hz + hr * .95]), FWD, hr * .06);
    },
    bear() {
      const s = tw, legTop = s * .85, ty = legTop + s * 1.0;
      [-1, 1].forEach(d => { tube([d * s * .5, legTop, 0], [d * s * .52, .32, s * .05], s * .36, s * .3, bodyM); ell(bodyM, [d * s * .52, .18, s * .26], [s * .34, s * .18, s * .48]); pawPads([d * s * .52, .14, s * .72], s * .3); for (let t = -1; t <= 1; t++) ellL(lightM, [d * s * .52 + t * s * .12, .12, s * .76], [s * .05, s * .05, s * .08]); });
      const torso = mesh(furGeo(new THREE.SphereGeometry(1, 56, 40), .012, 10), bodyM, [0, ty, 0], [s, s * 1.2, s * .86]);
      const up = (PR?.arms ?? 'up2') !== 'down';
      [-1, 1].forEach(d => { const sh = new THREE.Group(); sh.position.set(d * s * .82, ty + s * .55, 0); const el = up ? [d * s * .5, s * .12, s * .1] : [d * s * .3, -s * .5, s * .2], hd = up ? [d * s * .62, s * .78, s * .16] : [d * s * .35, -s * 1.0, s * .42];
        tube([0, 0, 0], el, s * .28, s * .25, bodyM, sh); tube(el, hd, s * .25, s * .23, bodyM, sh); ell(bodyM, hd, [s * .3, s * .32, s * .24], sh);
        const pd = new THREE.Group(); pd.position.set(hd[0], hd[1], hd[2] + s * .18); ellL(pinkM, [0, -s * .04, 0], [s * .16, s * .13, s * .06], pd); for (let t = -1; t <= 1; t++) ellL(pinkM, [t * s * .13, s * .16, -s * .02], [s * .06, s * .06, s * .04], pd); sh.add(pd);
        g.add(sh); hands.push({ sh, base: 0, d, amp: up ? .12 : .05 }); });
      const hr = s * .62, hy = ty + s * 1.15 + hr * .55, hz = s * .08;
      const head = ell(bodyM, [0, hy, hz], [hr * 1.05, hr * .92, hr * .92]);
      [-1, 1].forEach(d => { ell(bodyM, [d * hr * .74, hy + hr * .72, hz - hr * .1], [hr * .32, hr * .32, hr * .18]); ell(lightM, [d * hr * .74, hy + hr * .72, hz + hr * .02], [hr * .18, hr * .18, hr * .1]); });
      ell(lightM, [0, hy - hr * .32, hz + hr * .7], [hr * .46, hr * .34, hr * .42]); nose([0, hy - hr * .17, hz + hr * 1.08], [hr * .16, hr * .11, hr * .11]);
      setB(torso, s * 1.1, s * 1.2, s * .86, ty, { padY: ty - s * .1 });
      faceFront(head, 0, hy, hr, { sep: .4, ey: .18, er: .2 }); frownP(V3([0, hy - hr * .5, hz + hr * 1.06]), FWD, hr * .08);
    },
    whale() {
      const L = Math.max(2.5, pw0 * .9 + .5), H = L * .5, W = L * .45, cy = H * .82 + .12;
      const geo = new THREE.SphereGeometry(1, 80, 44), p = geo.attributes.position, cs = [], top = new THREE.Color(col), bel = lighten(col, .55), grv = lighten(col, .3);
      for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const t = (x + 1) / 2, f = t < .62 ? .3 + .7 * Math.sin(t / .62 * Math.PI / 2) : 1 - .25 * ((t - .62) / .38) ** 2; y *= f * (y < 0 ? .82 : 1); z *= f;
        const c = y < -.3 * f ? (t > .45 && Math.sin(y * 48) > .3 ? grv : bel) : top; cs.push(c.r, c.g, c.b); p.setXYZ(i, x * L, y * H, z * W); }
      geo.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3)); geo.computeVertexNormals();
      const body = mesh(geo, toyM(0xffffff, { vertexColors: true, rim: rimC, rimK: .45 }), [0, cy, 0]);
      tube([-L * .88, cy + H * .02, 0], [-L * 1.22, cy + H * .42, 0], H * .22, H * .13, bodyM);
      const fg = new THREE.Group(); fg.position.set(-L * 1.28, cy + H * .5, 0); fg.rotation.set(.9, 0, .45); [-1, 1].forEach(sd => ell(bodyM, [0, 0, sd * W * .45], [H * .3, H * .06, W * .55], fg, [0, sd * .45, 0])); g.add(fg); anims.push(t => { fg.rotation.z = .45 + Math.sin(t * 2.2) * .18; });
      ell(bodyM, [L * .28, cy - H * .5, W * .7], [H * .72, H * .11, H * .3], g, [0, -.35, -.65]);
      const df = new THREE.Mesh(new THREE.ConeGeometry(H * .16, H * .38, 16), bodyM); df.scale.z = .35; df.position.set(-L * .48, cy + H * .72, 0); df.rotation.z = .5; g.add(df);
      setB(body, L * .8, H, W, cy, { padX: -L * .22, padY: cy - H * .02 });
      const ep = castM(body, new THREE.Vector3(L * .52, cy + H * .02, 40), new THREE.Vector3(0, 0, -1)); if (ep) { eyeP(ep.p, ep.n, H * .15, 1); }
      for (let i = 0; i <= 26; i++) { const x = L * (.97 - i * .024), y = cy - H * .06 - (i / 26) ** 1.4 * H * .24; const hh = castM(body, new THREE.Vector3(x, y, 40), new THREE.Vector3(0, 0, -1)); if (hh) ellL(EM.dk, [hh.p.x, hh.p.y, hh.p.z + .005], [.028, .028, .02]); }
      const ck = castM(body, new THREE.Vector3(L * .4, cy - H * .2, 40), new THREE.Vector3(0, 0, -1)); if (ck) cheekP(ck.p, ck.n, H * .12);
      const wm = toyM(0xa8d8ff, { transparent: true, opacity: .8, roughness: .1, emissive: new THREE.Color(0x5aa0ff).multiplyScalar(.3) }), bh = castM(body, new THREE.Vector3(L * .5, cy + H * 3, 0), new THREE.Vector3(0, -1, 0)), P = bh ? bh.p : V3([L * .5, cy + H, 0]);
      const col0 = new THREE.Mesh(new THREE.CylinderGeometry(.07, .11, .5, 10), wm); col0.position.set(P.x, P.y + .22, P.z); g.add(col0);
      [-1, 0, 1].forEach(sd => { for (let i = 0; i < 5; i++) { const a = i / 4; ellL(wm, [P.x + sd * (.08 + a * .5), P.y + .5 + Math.sin(a * Math.PI * .8) * .32 + (sd === 0 ? .14 * a : 0), P.z], [.1, .1, .09]); } });
      for (let i = 0; i < 10; i++) { const x = -L * .6 + rnd() * L * 1.2, hh = castM(body, new THREE.Vector3(x, cy + H * (.2 + rnd() * .45), 40), new THREE.Vector3(0, 0, -1)); if (hh && Math.abs(x + L * .22) > pw0 * .55) ellL(lightM, [hh.p.x, hh.p.y, hh.p.z], [.05, .05, .02]); }
    },
    fish() {
      const L = Math.max(2.2, pw0 * .9 + .45), H = L * .62, W = L * .3, cy = H + .75;
      const geo = new THREE.SphereGeometry(1, 80, 44), p = geo.attributes.position, cs = [], back = new THREE.Color(col).multiplyScalar(.72), mid = new THREE.Color(col), bel = lighten(col, .6);
      for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const t = (x + 1) / 2, f = t < .55 ? .16 + .84 * Math.sin(t / .55 * Math.PI / 2) : Math.sqrt(1 - ((t - .55) / .45) ** 2 * .82); y *= f; z *= f;
        const yy = y / Math.max(f, .01); const c = yy > .35 ? back.clone().lerp(mid, (1 - yy) / .65) : yy < -.25 ? mid.clone().lerp(bel, Math.min(1, (-yy - .25) * 2.5)) : mid; const sc = (Math.sin(x * 26 + (Math.floor(y * 9) % 2) * Math.PI) > .85 && t < .8) ? .9 : 1; cs.push(c.r * sc, c.g * sc, c.b * sc); p.setXYZ(i, x * L, y * H, z * W); }
      geo.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3)); geo.computeVertexNormals();
      const body = mesh(geo, toyM(0xffffff, { vertexColors: true, rim: rimC, rimK: .45 }), [0, cy, 0]);
      const fm = toyM(lighten(col, .3), { transparent: true, opacity: .82, roughness: .2, side: THREE.DoubleSide, emissive: C0.clone().multiplyScalar(.15) }), ray = toyM(new THREE.Color(col).multiplyScalar(.75));
      const ext = (sh, d = .05) => new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: true, bevelThickness: .02, bevelSize: .02, bevelSegments: 2, curveSegments: 14 });
      const cs1 = new THREE.Shape(); cs1.moveTo(0, .14); cs1.quadraticCurveTo(-.5, .55, -1.1, 1.0); cs1.quadraticCurveTo(-.85, .3, -.68, 0); cs1.quadraticCurveTo(-.85, -.3, -1.1, -1.0); cs1.quadraticCurveTo(-.5, -.55, 0, -.14); cs1.lineTo(0, .14);
      const tf = new THREE.Group(); tf.position.set(-L * .93, cy, 0); tf.scale.setScalar(H * .85); const tm = new THREE.Mesh(ext(cs1), fm); tm.position.z = -.025; tf.add(tm); [[-1.05, .92], [-.9, .5], [-.7, 0], [-.9, -.5], [-1.05, -.92]].forEach(([x, y]) => { const d = new THREE.Vector3(x, y, 0), r1 = new THREE.Mesh(new THREE.CylinderGeometry(.012, .018, d.length() * .92, 5), ray); r1.position.copy(d.clone().multiplyScalar(.46)); r1.position.z = .04; r1.quaternion.setFromUnitVectors(UP, d.clone().normalize()); tf.add(r1); }); g.add(tf); anims.push(t => { tf.rotation.y = Math.sin(t * 4) * .35; });
      const ds = new THREE.Shape(); ds.moveTo(-.65, 0); ds.quadraticCurveTo(-.35, .95, .2, .78); ds.quadraticCurveTo(.5, .4, .62, 0); ds.lineTo(-.65, 0); const df = mesh(ext(ds, .04), fm, [-L * .08, cy + H * .86, -.02], [H * .85, H * .85, 1]);
      const as = new THREE.Shape(); as.moveTo(-.4, 0); as.quadraticCurveTo(-.25, -.55, .15, -.45); as.quadraticCurveTo(.35, -.2, .4, 0); as.lineTo(-.4, 0); mesh(ext(as, .04), fm, [-L * .42, cy - H * .62, -.02], [H * .8, H * .8, 1]); mesh(ext(as, .04), fm, [L * .15, cy - H * .9, -.02], [H * .55, H * .55, 1]);
      const pf = new THREE.Group(); pf.position.set(L * .38, cy - H * .25, W * .85); const pm = new THREE.Mesh(fanGeo(H * .55, Math.PI * .78, Math.PI * 1.22, .04), fm); pf.add(pm); pf.rotation.y = -.5; g.add(pf); anims.push(t => { pf.rotation.y = -.5 + Math.sin(t * 3) * .4; });
      setB(body, L * .7, H, W, cy, { padX: -L * .1, padY: cy - H * .05 });
      const ep = castM(body, new THREE.Vector3(L * .66, cy + H * .17, 40), new THREE.Vector3(0, 0, -1)); if (ep) eyeP(ep.p, ep.n, H * .17, 1);
      for (let i = 0; i <= 18; i++) { const a = i / 18, x = L * (.5 - Math.sin(a * Math.PI) * .07), y = cy + H * (.42 - a * .84); const hh = castM(body, new THREE.Vector3(x, y, 40), new THREE.Vector3(0, 0, -1)); if (hh) ellL(toyM(new THREE.Color(col).multiplyScalar(.6)), [hh.p.x, hh.p.y, hh.p.z], [.03, .03, .02]); }
      ell(lightM, [L * .985, cy - H * .1, 0], [H * .1, H * .08, W * .45]); const mp = castM(body, new THREE.Vector3(L * .9, cy - H * .12, 40), new THREE.Vector3(0, 0, -1)); if (mp) frownP(mp.p, mp.n, H * .06);
      const ck = castM(body, new THREE.Vector3(L * .6, cy - H * .12, 40), new THREE.Vector3(0, 0, -1)); if (ck) cheekP(ck.p, ck.n, H * .1);
      const bm2 = toyM(0xdff4ff, { transparent: true, opacity: .45, roughness: 0, rim: 0xffffff, rimK: .8 }); [0, 1, 2].forEach(i => { const b = ellL(bm2, [L * 1.05, cy + H * .4, .2], [.1 + i * .03, .1 + i * .03, .1 + i * .03]); anims.push(t => { const ph = (t * .35 + i / 3) % 1; b.position.y = cy + H * .3 + ph * H * 1.2; b.position.x = L * 1.02 + Math.sin(t * 2 + i) * .1; b.visible = ph < .9; }); });
    },
    jelly() {
      const R = Math.max(2.3, pw0 * .62 + .3), cy = R * 2.0 + .4;
      const jm = toyM(col, { transparent: true, opacity: .72, roughness: .08, clearcoat: 1, emissive: C0.clone().multiplyScalar(.3), rim: lighten(col, .7), rimK: 1.0, depthWrite: false });
      const bell = mesh(new THREE.SphereGeometry(1, 64, 32, 0, Math.PI * 2, 0, Math.PI * .56), jm, [0, cy + R * .16, 0], [R, R * .85, R]); bell.renderOrder = 3;
      mesh(new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, Math.PI * .56), toyM(new THREE.Color(col).multiplyScalar(.7), { transparent: true, opacity: .35, side: THREE.BackSide, depthWrite: false }), [0, cy + R * .1, 0], [R * .93, R * .76, R * .93]);
      const gm = toyM(lighten(col, .4), { emissive: new THREE.Color(0xff9ad8), emissiveIntensity: .35, transparent: true, opacity: .85 });
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, tr = new THREE.Mesh(new THREE.TorusGeometry(R * .2, R * .045, 8, 20, Math.PI * 1.3), gm); tr.position.set(Math.cos(a) * R * .3, cy + R * .45, Math.sin(a) * R * .3); tr.rotation.set(-Math.PI / 2, 0, a + Math.PI * .35); g.add(tr); }
      for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2; ellL(jm, [Math.sin(a) * R * .99, cy, Math.cos(a) * R * .99], [.17, .11, .15]); }
      const om = toyM(lighten(col, .25), { transparent: true, opacity: .75, roughness: .2, emissive: C0.clone().multiplyScalar(.3), side: THREE.DoubleSide });
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, segs = []; for (let j = 0; j < 18; j++) { const m = ellL(om, [0, 0, 0], [R * .16 * (1 - j / 26), R * .05, R * .11 * (1 - j / 26)]); segs.push(m); }
        anims.push(t => segs.forEach((m, j) => { const sw = Math.sin(t * 1.6 + i + j * .35) * .06 * j; m.position.set(Math.cos(a) * R * (.1 + j * .012) + sw, cy - .05 - j * R * .1, Math.sin(a) * R * (.1 + j * .012) + Math.cos(t * 1.3 + j * .3 + i) * .04 * j); m.rotation.y = j * .7 + a; m.rotation.x = .3; })); }
      const tmm = toyM(lighten(col, .35), { transparent: true, opacity: .7, emissive: C0.clone().multiplyScalar(.3) });
      for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2, segs = []; for (let j = 0; j < 16; j++) segs.push(ellL(tmm, [0, 0, 0], [.035, .07, .035]));
        anims.push(t => segs.forEach((m, j) => m.position.set(Math.sin(a) * R * .95 + Math.sin(t * 1.8 + i + j * .4) * .025 * j, cy - .05 - j * R * .11, Math.cos(a) * R * .95 + Math.cos(t * 1.5 + i + j * .3) * .02 * j))); }
      setB(bell, R, R * .85, R, cy + R * .3, { padY: cy + R * .2 });
      faceFront(bell, 0, cy + R * .52, R, { sep: .28, ey: .16, er: .12 }); const mp = frontOn(bell, 0, cy + R * .5); if (mp) frownP(mp.p, mp.n, R * .05);
    },
    chick() {
      const s = tw, by = s * 1.0 + s * .6, bodyCol = new THREE.Color(col);
      const body = mesh(furGeo(new THREE.SphereGeometry(1, 56, 40), .02, 13), bodyM, [0, by, 0], [s, s * 1.02, s * 1.08], [.1, 0, 0]);
      const hr = s * .62, hy = by + s * .86 + hr * .32, hz = s * .22;
      const head = mesh(furGeo(new THREE.SphereGeometry(1, 48, 36), .025, 14), bodyM, [0, hy, hz], [hr, hr * .95, hr * .95]);
      [-1, 0, 1].forEach(i => { const c = new THREE.Mesh(new THREE.ConeGeometry(hr * .08, hr * .34, 8), bodyM); c.position.set(i * hr * .14, hy + hr * .98, hz - hr * .05); c.rotation.z = -i * .5; g.add(c); });
      const bkM = toyM(0xf0902a), up = new THREE.Mesh(new THREE.ConeGeometry(hr * .17, hr * .34, 16), bkM); up.rotation.x = Math.PI / 2 + .15; up.position.set(0, hy - hr * .12, hz + hr * 1.0); g.add(up); const lo = new THREE.Mesh(new THREE.ConeGeometry(hr * .12, hr * .22, 16), toyM(0xe06a2a)); lo.rotation.x = Math.PI / 2 + .55; lo.position.set(0, hy - hr * .24, hz + hr * .93); g.add(lo);
      const wingM = toyM(bodyCol.clone().multiplyScalar(.93), { rim: rimC, rimK: .35 });
      [-1, 1].forEach(d => { const wg = new THREE.Group(); wg.position.set(d * s * .93, by + s * .12, -s * .02); wg.rotation.set(.35, 0, d * .12); ell(wingM, [0, 0, 0], [s * .16, s * .5, s * .66], wg); for (let j = 0; j < 3; j++) ellL(wingM, [d * s * .02, -s * .32 - j * .06 * s, -s * .38 - j * s * .12], [s * .07, s * .16, s * .2], wg, [-.6, 0, 0]); g.add(wg); anims.push(t => { wg.rotation.z = d * (.12 + Math.max(0, Math.sin(t * 2.2)) * .25); }); });
      [-1, 0, 1].forEach(i => { const c = new THREE.Mesh(new THREE.ConeGeometry(s * .1, s * .45, 8), wingM); c.position.set(i * s * .15, by + s * .25, -s * 1.08); c.rotation.set(-1.0, 0, i * .4); g.add(c); });
      const legM = toyM(0xf0902a);
      [-1, 1].forEach(d => { const x = d * s * .36; tube([x, by - s * .85, s * .05], [x * 1.05, .14, s * .12], s * .075, s * .06, legM); [-1, 0, 1].forEach(t => tube([x * 1.05, .1, s * .12], [x * 1.05 + t * s * .2, .06, s * .12 + s * .34 - Math.abs(t) * s * .05], s * .045, s * .035, legM)); tube([x * 1.05, .1, s * .12], [x * 1.05, .06, -s * .12], s * .04, s * .03, legM); });
      setB(body, s * 1.05, s * 1.02, s * 1.08, by, { padY: by - s * .15 });
      faceFront(head, 0, hy, hr, { sep: .42, ey: .14, er: .2 });
    },
    butterfly() {
      const u = Math.max(1.0, pw0 / 3.1), cy = 2.3 * u + .35, bc = new THREE.Color(col).multiplyScalar(.75), bodyM2 = toyM(bc, { rim: rimC, rimK: .35 });
      const head = ell(bodyM2, [0, cy + 1.08 * u, .06 * u], [.33 * u, .3 * u, .3 * u]);
      const thorax = mesh(furGeo(new THREE.SphereGeometry(1, 40, 30), .03, 18), bodyM2, [0, cy + .45 * u, 0], [.38 * u, .52 * u, .36 * u]);
      for (let j = 0; j < 7; j++) { const r = .34 * u * (1 - j * .1); ell(j % 2 ? bodyM2 : toyM(bc.clone().multiplyScalar(.8)), [0, cy - .12 * u - j * .27 * u, -.04 * u], [r, .19 * u, r]); }
      const wc = new THREE.Color(PR?.wing ?? lighten(col, .35)), dark = toyM(0x2a1830, { side: THREE.DoubleSide, roughness: .5 }), wm = toyM(wc, { side: THREE.DoubleSide, roughness: .3, emissive: wc.clone().multiplyScalar(.35), transparent: true, opacity: .95 }), wl = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
      const fw = new THREE.Shape(); fw.moveTo(0, 0); fw.quadraticCurveTo(.4, 1.3, 1.6, 1.9); fw.quadraticCurveTo(2.35, 1.6, 2.0, .7); fw.quadraticCurveTo(1.3, .05, 0, 0);
      const hw = new THREE.Shape(); hw.moveTo(0, 0); hw.quadraticCurveTo(1.45, 0, 1.6, -.9); hw.quadraticCurveTo(1.5, -1.85, .6, -1.75); hw.quadraticCurveTo(.05, -1.0, 0, 0);
      const wGeo = sh => new THREE.ExtrudeGeometry(sh, { depth: .025, bevelEnabled: false, curveSegments: 18 });
      const vein = (par, x, y) => { const d = new THREE.Vector3(x, y, 0), v = new THREE.Mesh(new THREE.CylinderGeometry(.012, .02, d.length(), 4), dark); v.position.copy(d.clone().multiplyScalar(.5)); v.position.z = .05; v.quaternion.setFromUnitVectors(UP, d.clone().normalize()); par.add(v); };
      [-1, 1].forEach(sd => { const wg = new THREE.Group(); wg.position.set(sd * .2 * u, cy + .5 * u, -.22 * u); wg.scale.set(sd * u, u, u);
        const f1 = new THREE.Mesh(wGeo(fw), dark); wg.add(f1); const f2 = new THREE.Mesh(wGeo(fw), wm); f2.scale.setScalar(.86); f2.position.z = .02; wg.add(f2);
        const h1 = new THREE.Mesh(wGeo(hw), dark); wg.add(h1); const h2 = new THREE.Mesh(wGeo(hw), wm); h2.scale.setScalar(.85); h2.position.z = .02; wg.add(h2);
        [[1.75, 1.6], [2.0, 1.25], [2.05, .9], [1.9, .6]].forEach(([x, y]) => ellL(wl, [x, y, .05], [.07, .07, .01], wg));
        [[1.0, -1.1, .24, 0x2a1830], [1.0, -1.1, .17, 0xffb84a], [1.0, -1.1, .09, 0x2a1830], [1.03, -1.07, .035, 0xffffff]].forEach(([x, y, r, c], i) => ellL(new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }), [x, y, .05 + i * .006], [r, r, .01], wg));
        [[1.5, 1.7], [1.95, 1.2], [1.75, .55], [1.0, .3]].forEach(([x, y]) => vein(wg, x * .86, y * .86)); [[1.45, -.8], [1.05, -1.5], [.5, -1.45]].forEach(([x, y]) => vein(wg, x * .85, y * .85));
        g.add(wg); anims.push(t => { wg.rotation.y = sd * (.15 + Math.sin(t * 3.2) * .3); }); });
      [-1, 1].forEach(sd => { tube([sd * .1 * u, cy + 1.3 * u, .1 * u], [sd * .45 * u, cy + 1.95 * u, .16 * u], .025 * u, .022 * u, dark); tube([sd * .45 * u, cy + 1.95 * u, .16 * u], [sd * .72 * u, cy + 2.25 * u, .2 * u], .022 * u, .02 * u, dark); ell(dark, [sd * .74 * u, cy + 2.28 * u, .2 * u], [.08 * u, .1 * u, .08 * u]); });
      [-1, 1].forEach(sd => [0, 1, 2].forEach(i => { const y0 = cy + (.25 + i * .15) * u; tube([sd * .25 * u, y0, .2 * u], [sd * .55 * u, y0 - .35 * u, .4 * u], .025 * u, .02 * u, dark); tube([sd * .55 * u, y0 - .35 * u, .4 * u], [sd * .5 * u, y0 - .85 * u, .45 * u], .02 * u, .015 * u, dark); }));
      const pr = new THREE.Mesh(new THREE.TorusGeometry(.08 * u, .014 * u, 6, 16, Math.PI * 1.6), dark); pr.position.set(0, cy + .82 * u, .32 * u); g.add(pr);
      setB(thorax, 1.3 * u, .6 * u, .5 * u, cy, { padP: { p: V3([0, cy - .75 * u, .5 * u]), n: FWD.clone() } });
      faceFront(head, 0, cy + 1.08 * u, .33 * u, { sep: .45, ey: .1, er: .24 }); frownP(V3([0, cy + .95 * u, .38 * u]), FWD, .04 * u);
    },
    bee() {
      const A = Math.max(1.25, pw0 * .45 + .25), cy = A * 1.25 + .25, yel = new THREE.Color(col), brn = new THREE.Color(0x3d2412);
      const ag = new THREE.SphereGeometry(1, 64, 44), ap = ag.attributes.position, cs = []; for (let i = 0; i < ap.count; i++) { const x = ap.getX(i), band = Math.floor((x + 1.05) * 2.6) % 2, c = (x < -.82) ? brn : band ? brn : yel; cs.push(c.r, c.g, c.b); } ag.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3));
      const abd = mesh(furGeo(ag, .012, 16), toyM(0xffffff, { vertexColors: true, rim: rimC, rimK: .35 }), [-A * .45, cy, 0], [A, A * .76, A * .74], [0, 0, .2]);
      const st = new THREE.Mesh(new THREE.ConeGeometry(A * .07, A * .3, 10), toyM(0x2a1a10)); st.position.set(-A * .45 - Math.cos(.2) * A * 1.08, cy - Math.sin(.2) * A * 1.08, 0); st.rotation.z = Math.PI / 2 + .2; g.add(st);
      const thM = toyM(yel.clone().lerp(new THREE.Color(0x8a5a20), .35), { rim: rimC, rimK: .3 });
      mesh(furGeo(new THREE.SphereGeometry(1, 48, 36), .05, 20), thM, [A * .58, cy + A * .12, 0], [A * .52, A * .5, A * .5]);
      const hM = toyM(0x4a2c16, { rim: 0xffd890, rimK: .25 }), head = ell(hM, [A * 1.15, cy + A * .02, 0], [A * .36, A * .42, A * .38]);
      ell(toyM(0x1a1020, { roughness: .1, clearcoat: 1 }), [A * 1.13, cy + A * .1, A * .22], [A * .17, A * .27, A * .12], g, [0, .3, 0]);
      [[1, 0], [-1, -.3]].forEach(([zs, dz]) => { tube([A * 1.2, cy + A * .38, zs * A * .1], [A * 1.32, cy + A * .78, zs * A * .14], A * .035, A * .03, hM); tube([A * 1.32, cy + A * .78, zs * A * .14], [A * 1.62, cy + A * .86, zs * A * .2], A * .03, A * .028, hM); });
      const wGlass = toyM(0xeef7ff, { transparent: true, opacity: .45, roughness: .05, rim: 0xffffff, rimK: .7, side: THREE.DoubleSide, depthWrite: false }), vm = toyM(0x6a5a50);
      const fw = new THREE.Shape(); fw.moveTo(0, 0); fw.quadraticCurveTo(-.6, .5, -1.6, .42); fw.quadraticCurveTo(-2.15, .25, -1.95, -.05); fw.quadraticCurveTo(-1.0, -.28, 0, 0);
      const hw = new THREE.Shape(); hw.moveTo(0, 0); hw.quadraticCurveTo(-.5, .28, -1.05, .22); hw.quadraticCurveTo(-1.35, .05, -1.1, -.1); hw.quadraticCurveTo(-.5, -.2, 0, 0);
      [[A * .1, .45, fw, 1], [A * .05, .2, hw, .9], [-A * .1, .65, fw, 1]].forEach(([z, rz, sh, sc], i) => { const wg = new THREE.Group(); wg.position.set(A * .5, cy + A * .55, z); wg.rotation.z = rz; wg.scale.setScalar(A * .62 * sc); const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: .01, bevelEnabled: false, curveSegments: 16 }), wGlass); m.renderOrder = 4; wg.add(m);
        [[-1.5, .3], [-1.8, .0], [-1.0, -.15]].forEach(([x, y]) => { const d = new THREE.Vector3(x * sc, y * sc, 0), v = new THREE.Mesh(new THREE.CylinderGeometry(.008, .012, d.length(), 4), vm); v.position.copy(d.clone().multiplyScalar(.5)); v.quaternion.setFromUnitVectors(UP, d.clone().normalize()); wg.add(v); });
        g.add(wg); anims.push(t => { wg.rotation.x = Math.sin(t * 22 + i) * .18; }); });
      [1, -1].forEach(zs => [0, 1, 2].forEach(i => { const z0 = zs * A * .25, hip = [A * (.78 - i * .26), cy - A * .22, z0], knee = [A * (.92 - i * .5), cy - A * .55, z0 * 1.5], foot = [A * (.98 - i * .72), .1, z0 * 1.65];
        tube(hip, knee, A * .07, A * .06, hM); tube(knee, foot, A * .055, A * .04, hM); if (i === 2) ell(toyM(0xffb020), [(knee[0] + foot[0]) / 2, (knee[1] + foot[1]) / 2, z0 * 1.6], [A * .1, A * .16, A * .1]); }));
      setB(abd, A * 1.2, A * .76, A * .74, cy, { padX: -A * .5, padY: cy - A * .05 });
      const ep = castM(head, new THREE.Vector3(A * 1.2, cy - A * .0, 40), new THREE.Vector3(0, 0, -1)); if (ep) eyeP(ep.p, ep.n, A * .13, 1);
      const mp = castM(head, new THREE.Vector3(A * 1.32, cy - A * .22, 40), new THREE.Vector3(0, 0, -1)); if (mp) frownP(mp.p, mp.n, A * .05);
      const ck = castM(head, new THREE.Vector3(A * 1.05, cy - A * .14, 40), new THREE.Vector3(0, 0, -1)); if (ck) cheekP(ck.p, ck.n, A * .08);
    }
  });
  /* ===== 사실적인 사물(책·전구·가방)과 세균(막대균·바이러스·짚신벌레) ===== */
  const phd = Hd + .3;
  const weave = (rep = 1) => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#808080'; x.fillRect(0, 0, 64, 64); for (let i = 0; i < 64; i += 4) for (let j = 0; j < 64; j += 4) { const o = ((i + j) / 4) % 2; x.fillStyle = o ? '#a8a8a8' : '#585858'; x.fillRect(i, j, 4, 2); x.fillStyle = o ? '#585858' : '#a8a8a8'; x.fillRect(i, j + 2, 4, 2); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); return t; };
  const stripeTex = (vert, n = 70) => { const c = document.createElement('canvas'); c.width = vert ? 256 : 8; c.height = vert ? 8 : 256; const x = c.getContext('2d'); x.fillStyle = '#f7f0dc'; x.fillRect(0, 0, c.width, c.height); for (let i = 0; i < n; i++) { const v = 200 + Math.floor(rnd() * 40); x.fillStyle = `rgb(${v},${v - 8},${v - 30})`; const q = (i + rnd() * .5) / n * 256; if (vert) x.fillRect(q, 0, 1, 8); else x.fillRect(0, q, 8, 1); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const local = (par, p) => { upd(); return par.localToWorld(V3(p)); }, nrm = par => FWD.clone().applyQuaternion(par.getWorldQuaternion(new THREE.Quaternion()));
  const bigEye = (p, n, r) => { const e = new THREE.Group(); orient(e, n.clone().lerp(FWD, .5).normalize()); e.position.copy(p).addScaledVector(n, -r * .2); const ball = new THREE.Group();
    ell(toyM(0xfbfbff, { roughness: .12, clearcoat: 1 }), [0, 0, 0], [r, r, r * .75], ball); ell(toyM(C0.clone().multiplyScalar(.5).lerp(new THREE.Color(0xffd040), .35), { roughness: .2, clearcoat: 1 }), [0, -r * .05, r * .6], [r * .55, r * .55, r * .2], ball); ell(EM.dk, [0, -r * .05, r * .7], [r * .3, r * .32, r * .12], ball); ell(EM.wh, [-r * .2, r * .17, r * .8], [r * .13, r * .13, r * .05], ball); e.add(ball);
    g.add(e); blink.push(ball); };
  const smileP = (p, n, w) => { const a = new THREE.Mesh(new THREE.TorusGeometry(w, w * .2, 8, 16, Math.PI), EM.dk); orient(a, n); a.rotateZ(Math.PI); a.position.copy(p).addScaledVector(n, .01); g.add(a); };
  Object.assign(KF, {
    book() {
      const W = Math.max(2.3, pw0 + .75), H = Math.max(W * 1.32, phd + 2.4), T = Math.max(.75, W * .3), cy = H / 2 + .12, bk = new THREE.Group(); bk.rotation.y = .32; g.add(bk);
      const cloth = toyM(col, { roughness: .66, clearcoat: .2, bumpMap: weave(1.2), bumpScale: 1.2, rim: rimC, rimK: .25 }), clothD = toyM(C0.clone().multiplyScalar(.62), { roughness: .6, clearcoat: .2, side: THREE.DoubleSide, bumpMap: weave(1.2), bumpScale: 1.2 });
      const gold = toyM(0xd9b24c, { metalness: .85, roughness: .28, clearcoat: .4 }), brass = toyM(0xb8954a, { metalness: .9, roughness: .3 });
      const M = (geo, mat, p, r, s) => { const m = new THREE.Mesh(geo, mat); m.position.set(...p); if (r) m.rotation.set(...r); if (s) m.scale.set(...s); bk.add(m); return m; };
      const coverF = M(rbox(W - .08, H - .08, .06, .08, .04), cloth, [0, cy, T / 2 + .04]); M(rbox(W - .08, H - .08, .06, .08, .04), cloth, [0, cy, -T / 2 - .04]);
      const sr = T / 2 + .1; M(new THREE.CylinderGeometry(sr, sr, H + .02, 40, 1, true, Math.PI, Math.PI), toyM(col, { roughness: .66, clearcoat: .2, side: THREE.DoubleSide, bumpMap: weave(1.2), bumpScale: 1.2, rim: rimC, rimK: .25 }), [-W / 2 + .02, cy, 0], null, [.5, 1, 1]);
      [-.36, -.13, .13, .36].forEach(f => M(new THREE.CylinderGeometry(sr + .035, sr + .035, .1, 40, 1, true, Math.PI, Math.PI), clothD, [-W / 2 + .02, cy + f * H, 0], null, [.53, 1, 1]));
      [-.245, 0, .245].forEach(f => [-.05, .05].forEach(o => M(new THREE.BoxGeometry(.02, .025, T * .5), gold, [-W / 2 + .02 - sr * .5 - .02, cy + f * H + o * H * .5, 0])));
      const side = stripeTex(true), top = stripeTex(false), pm = toyM(0xf7f0dc, { roughness: .9, clearcoat: 0 });
      M(new THREE.BoxGeometry(W - .16, H - .2, T - .04), [new THREE.MeshStandardMaterial({ map: side, roughness: .9 }), pm, new THREE.MeshStandardMaterial({ map: top, roughness: .9 }), new THREE.MeshStandardMaterial({ map: top, roughness: .9 }), pm, pm], [-.04, cy, 0]);
      [-1, 1].forEach(s => M(new THREE.CylinderGeometry(.05, .05, T - .08, 10), toyM(0xc23a3a, { roughness: .5 }), [-W / 2 + .1, cy + s * (H / 2 - .1), 0], [Math.PI / 2, 0, 0]));
      const fz = T / 2 + .12;
      [[.2, .035], [.3, .018]].forEach(([ins, th]) => { M(new THREE.BoxGeometry(W - 2 * ins, th, .02), gold, [0, cy + H / 2 - ins, fz]); M(new THREE.BoxGeometry(W - 2 * ins, th, .02), gold, [0, cy - H / 2 + ins, fz]); [-1, 1].forEach(s => M(new THREE.BoxGeometry(th, H - 2 * ins, .02), gold, [s * (W / 2 - ins), cy, fz])); });
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b]) => { const fl = M(new THREE.SphereGeometry(.07, 12, 8), gold, [a * (W / 2 - .3), cy + b * (H / 2 - .3), fz], null, [1, 1, .4]); [0, 1, 2, 3].forEach(q => { const l = M(new THREE.SphereGeometry(.045, 10, 6), gold, [a * (W / 2 - .3) + Math.cos(q * 1.57 + .78) * .1, cy + b * (H / 2 - .3) + Math.sin(q * 1.57 + .78) * .1, fz], [0, 0, q * 1.57 + .78], [1.6, .7, .4]); }); });
      [1, -1].forEach(b => { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(-.42, 0); sh.lineTo(0, -.42 * b); sh.lineTo(0, 0); const eg = new THREE.ExtrudeGeometry(sh, { depth: T + .18, bevelEnabled: true, bevelThickness: .015, bevelSize: .015, bevelSegments: 2 }); eg.translate(0, 0, -(T + .18) / 2); M(eg, brass, [W / 2 - .02, cy + b * (H / 2 - .02), 0]); });
      const rp = [[.25, cy + H / 2 - .1, -.05], [.27, cy + H / 2 + .12, -T * .3], [.3, cy + H / 2 + .02, -T / 2 - .16], [.32, cy + H / 2 - .55, -T / 2 - .18]].map(V3);
      const rib = M(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rp), 20, .045, 6), toyM(0xd23a4a, { roughness: .45 }), [0, 0, 0], null, [1, 1, 1]); rib.scale.x = 1;
      upd(); const n = nrm(bk);
      const er = clamp(W * .095, .2, .34);
      [-1, 1].forEach(d => { eyeP(local(bk, [d * W * .2, cy + H * .25, fz]), n, er, d); cheekP(local(bk, [d * W * .33, cy + H * .15, fz]), n, er * .7); });
      frownP(local(bk, [0, cy + H * .12, fz]), n, er * .32);
      setB(coverF, W / 2 + .25, H / 2, T / 2 + .35, cy, { padP: { p: local(bk, [0, cy - H * .17, fz - .03]), n }, padZ: .04 });
    },
    bulb() {
      const R = Math.max(1.55, pw0 * .5 + .35), rN = R * .46, y0 = .08;
      const brass = toyM(0xc9a24a, { metalness: .85, roughness: .28, clearcoat: .3 }), alu = toyM(0xc9cdd6, { metalness: .92, roughness: .24, clearcoat: .2 }), blk = toyM(0x16161c, { roughness: .2, clearcoat: 1 });
      ell(brass, [0, y0 + R * .06, 0], [R * .13, R * .07, R * .13]);
      let y = y0 + R * .1; mesh(new THREE.CylinderGeometry(rN * .66, rN * .42, R * .16, 32), blk, [0, y + R * .08, 0]); y += R * .16;
      const hB = R * .8, sp = []; for (let i = 0; i <= 80; i++) { const t = i / 80, yy = t * hB, taper = t < .08 ? .9 + t / .08 * .1 : 1; sp.push(new THREE.Vector2(rN * taper * (.93 + .07 * Math.sin(t * 3.5 * Math.PI * 2)), y + yy)); }
      mesh(new THREE.LatheGeometry(sp, 64), alu, [0, 0, 0]); y += hB;
      mesh(new THREE.TorusGeometry(rN * .99, R * .03, 8, 48), alu, [0, y, 0], null, [Math.PI / 2, 0, 0]);
      const yN = y + R * .25, cy = yN + R * .766 + R * .5, a0 = 140 / 180 * Math.PI, gp = [new THREE.Vector2(rN * .98, y)];
      const P0 = new THREE.Vector2(rN, yN), P1 = new THREE.Vector2(R * Math.sin(a0), cy + R * Math.cos(a0)), T0 = new THREE.Vector2(0, R * .9), T1 = new THREE.Vector2(-Math.cos(a0), Math.sin(a0)).multiplyScalar(R * .9);
      for (let i = 0; i <= 16; i++) { const t = i / 16, h1 = 2 * t ** 3 - 3 * t * t + 1, h2 = t ** 3 - 2 * t * t + t, h3 = -2 * t ** 3 + 3 * t * t, h4 = t ** 3 - t * t; gp.push(new THREE.Vector2(P0.x * h1 + T0.x * h2 + P1.x * h3 + T1.x * h4, P0.y * h1 + T0.y * h2 + P1.y * h3 + T1.y * h4)); }
      for (let i = 1; i <= 40; i++) { const a = a0 * (1 - i / 40); gp.push(new THREE.Vector2(Math.max(.001, R * Math.sin(a)), cy + R * Math.cos(a))); }
      const glassM = toyM(0xf2f8ff, { transparent: true, opacity: .16, roughness: .02, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false, rim: 0xffffff, rimK: .9 });
      const glass = mesh(new THREE.LatheGeometry(gp, 72), glassM, [0, 0, 0]); glass.renderOrder = 3;
      const warm = mesh(new THREE.SphereGeometry(R * .92, 32, 24), new THREE.MeshBasicMaterial({ color: 0xffb030, transparent: true, opacity: .1, blending: THREE.AdditiveBlending, depthWrite: false }), [0, cy, 0]); warm.renderOrder = 2;
      const stemM = toyM(0xeaf4ff, { transparent: true, opacity: .4, roughness: .05, clearcoat: 1, depthWrite: false });
      const sTop = cy - R * .28; mesh(new THREE.CylinderGeometry(rN * .14, rN * .62, sTop - y + R * .05, 24), stemM, [0, (sTop + y - R * .05) / 2, 0]); ell(stemM, [0, sTop, 0], [rN * .2, rN * .12, rN * .2]);
      const wireM = toyM(0x9a8a7a, { metalness: .7, roughness: .3 }), fy = cy + R * .02, fx = R * .42;
      [-1, 1].forEach(d => tube([d * rN * .12, sTop, 0], [d * fx, fy, 0], R * .014, R * .012, wireM));
      tube([0, sTop, 0], [0, fy + R * .2, 0], R * .01, R * .01, wireM);
      class Coil extends THREE.Curve { getPoint(t, o = new THREE.Vector3()) { const a = t * 30 * Math.PI * 2, rc = R * .035; return o.set(-fx + 2 * fx * t, fy + Math.sin(t * Math.PI) * R * .2 + Math.cos(a) * rc, Math.sin(a) * rc); } }
      const fil = new THREE.Mesh(new THREE.TubeGeometry(new Coil(), 900, R * .008, 5), new THREE.MeshBasicMaterial({ color: 0xfff1b8 })); g.add(fil);
      const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xffb53a, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: .6 })); spr.scale.set(R * 2.2, R * 1.6, 1); spr.position.set(0, fy + R * .1, 0); g.add(spr); anims.push(t => { spr.material.opacity = .52 + Math.sin(t * 3) * .1; });
      upd(); const er = R * .15;
      [-1, 1].forEach(d => { const f = frontOn(glass, d * R * .34, cy + R * .5); if (f) eyeP(f.p, f.n, er, d); const c = frontOn(glass, d * R * .58, cy + R * .3); if (c) cheekP(c.p, c.n, er * .7); });
      const mp = frontOn(glass, 0, cy + R * .3); if (mp) frownP(mp.p, mp.n, er * .3);
      const pp = frontOn(glass, 0, cy - R * .56);
      setB(glass, R, R, R, cy, { padP: { p: pp.p, n: pp.n.clone().lerp(FWD, .65).normalize() }, padZ: .05, padCol: 0xffc040 });
    },
    pack() {
      const Wb = Math.max(2.5, pw0 + .95), Hb = Math.max(Wb * 1.2, phd + 2.7), Db = Math.max(1.15, Wb * .42), cy = Hb / 2 + .12, bev = Db * .22, bg = new THREE.Group(); bg.rotation.y = -.3; g.add(bg);
      const fab = toyM(col, { roughness: .84, clearcoat: .04, bumpMap: weave(1.4), bumpScale: 1.4, rim: rimC, rimK: .2 }), fabL = toyM(lighten(col, .14), { roughness: .84, clearcoat: .04, bumpMap: weave(1.4), bumpScale: 1.4 }), fabD = toyM(C0.clone().multiplyScalar(.6), { roughness: .84, clearcoat: .04, bumpMap: weave(1.4), bumpScale: 1.4 });
      const web = toyM(0x2b2d35, { roughness: .75, clearcoat: 0, bumpMap: weave(3), bumpScale: 1.5 }), plast = toyM(0x1c1d23, { roughness: .35, clearcoat: .6 }), zipM = toyM(0x3a3c44, { metalness: .6, roughness: .35 });
      const M = (geo, mat, p, r, s, par = bg) => { const m = new THREE.Mesh(geo, mat); m.position.set(...p); if (r) m.rotation.set(...r); if (s) m.scale.set(...s); par.add(m); return m; };
      const shp = (w, h, rt, rb) => { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + rb, y); s.lineTo(x + w - rb, y); s.quadraticCurveTo(x + w, y, x + w, y + rb); s.lineTo(x + w, y + h - rt); s.quadraticCurveTo(x + w, y + h, x + w - rt, y + h); s.lineTo(x + rt, y + h); s.quadraticCurveTo(x, y + h, x, y + h - rt); s.lineTo(x, y + rb); s.quadraticCurveTo(x, y, x + rb, y); return s; };
      const bw = Wb - 2 * bev, bh = Hb - 2 * bev, rt = Math.min(bw * .45, 1.3), bodyG = new THREE.ExtrudeGeometry(shp(bw, bh, rt, .25), { depth: Db - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 6, curveSegments: 16 }); bodyG.translate(0, 0, -(Db - 2 * bev) / 2);
      const body = M(bodyG, fab, [0, cy, 0]);
      const botG = new THREE.ExtrudeGeometry(shp(bw + .03, .42, .01, .2), { depth: Db - 2 * bev + .03, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 6 }); botG.translate(0, 0, -(Db - 2 * bev + .03) / 2); M(botG, fabD, [0, .12 + bev + .2, 0]);
      const pkW = Math.max(pw0 + .55, Wb * .74), pkH = phd + .75, py = .12 + .45 + pkH / 2, pz = Db / 2 + .1;
      M(rbox(pkW - .3, pkH - .3, .22, .38, .15), fabL, [0, py, pz]); const pf = pz + .26;
      const st = new THREE.InstancedMesh(new THREE.BoxGeometry(.08, .016, .01), toyM(lighten(col, .55), { roughness: .8 }), 200); let si = 0; const mt = new THREE.Matrix4();
      const stitch = (x1, y1, x2, y2, z) => { const L = Math.hypot(x2 - x1, y2 - y1), n2 = Math.floor(L / .14), a = Math.atan2(y2 - y1, x2 - x1); for (let i = 0; i < n2 && si < 200; i++) { const t = (i + .5) / n2; mt.makeRotationZ(a).setPosition(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, z); st.setMatrixAt(si++, mt); } };
      const iw = pkW / 2 - .22, ih = pkH / 2 - .22; stitch(-iw + .2, py - ih, iw - .2, py - ih, pf); stitch(-iw, py - ih + .2, -iw, py + ih - .35, pf); stitch(iw, py - ih + .2, iw, py + ih - .35, pf); st.count = si; bg.add(st);
      const zy = py + pkH / 2 - .2; M(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-pkW / 2 + .25, zy - .05, pf - .04], [0, zy + .05, pf], [pkW / 2 - .25, zy - .05, pf - .04]].map(V3)), 30, .035, 6), zipM, [0, 0, 0]);
      const pull = (x, yy, z) => { const pg2 = new THREE.Group(); pg2.position.set(x, yy, z + .03); M(new THREE.TorusGeometry(.05, .014, 6, 14), zipM, [0, -.04, 0], null, null, pg2); M(rbox(.09, .26, .03, .04, .01), plast, [0, -.22, 0], null, null, pg2); bg.add(pg2); anims.push(t => { pg2.rotation.z = Math.sin(t * 2.2 + x) * .12; }); };
      pull(pkW * .28, zy, pf);
      const zp = [], zr = Db / 2 - bev * .3; for (let i = 0; i <= 40; i++) { const a = Math.PI * i / 40, ax = (bw / 2 + bev * .45) * Math.cos(Math.PI - a), ay = cy + bh / 2 - rt + bev * .2 + (rt + bev * .2) * Math.sin(a) ** .55; zp.push(V3([ax, i === 0 || i === 40 ? cy - bh * .05 : ay, zr])); }
      M(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(zp), 80, .035, 6), zipM, [0, 0, 0]); [-.35, .35].forEach(x => pull(x * Wb * .5, cy + bh / 2 + bev * .4, zr - .04));
      M(new THREE.TorusGeometry(.34, .08, 10, 24, Math.PI), web, [0, cy + bh / 2 + bev - .04, 0], [0, Math.PI / 2, 0]);
      [-1, 1].forEach(s => { const c = new THREE.CatmullRomCurve3([[s * Wb * .22, cy + bh * .44, -Db / 2 + .05], [s * Wb * .26, cy + bh * .2, -Db / 2 - .42], [s * Wb * .3, cy - bh * .2, -Db / 2 - .4], [s * Wb * .36, .45, -Db / 2 + .02]].map(V3)); M(new THREE.TubeGeometry(c, 30, .15, 10), web, [0, 0, 0], null, [1, 1, 1]); M(rbox(.26, .2, .06, .05, .02), plast, [s * Wb * .32, cy - bh * .32, -Db / 2 - .36]); });
      [-1, 1].forEach(s => { M(rbox(Db * .7, 1.1, .22, .14, .08), fabD, [s * (Wb / 2 + .04), .12 + .75, 0], [0, Math.PI / 2, 0]); M(new THREE.BoxGeometry(.03, .05, Db * .74), web, [s * (Wb / 2 + .2), .12 + 1.25, 0]); });
      M(new THREE.CylinderGeometry(.24, .24, 1.35, 24), toyM(0x8fd0ff, { transparent: true, opacity: .55, roughness: .05, clearcoat: 1 }), [Wb / 2 + .26, .12 + 1.05, 0]); M(new THREE.CylinderGeometry(.16, .18, .2, 20), plast, [Wb / 2 + .26, .12 + 1.82, 0]);
      upd(); const n = nrm(bg), fz = Db / 2 + .02, ey = zy + (cy + Hb / 2 - zy) * .42, er = clamp(Wb * .085, .22, .34);
      [-1, 1].forEach(d => { eyeP(local(bg, [d * Wb * .19, ey, fz]), n, er, d); cheekP(local(bg, [d * Wb * .32, ey - er * 1.3, fz - .01]), n, er * .7); });
      frownP(local(bg, [0, ey - er * 1.5, fz]), n, er * .3);
      setB(body, Wb / 2 + .3, Hb / 2, Db / 2 + .5, cy, { padP: { p: local(bg, [0, py - .08, pf]), n }, padZ: .04 });
    },
    germ() {
      const sub = PR ? { cyclops: 'rod', stalks: 'virus', two: 'cilia' }[PR.eye] : pick(['rod', 'virus', 'cilia']);
      const memM = (o = {}) => toyM(col, { roughness: .38, clearcoat: .7, sheen: 1, sheenColor: lighten(col, .6), rim: lighten(col, .55), rimK: .45, ...o });
      const acc = new THREE.Color(col).offsetHSL(.1, .05, .08), accM = toyM(acc, { roughness: .35, clearcoat: .8, rim: lighten(acc, .5), rimK: .4 });
      if (sub === 'rod') {
        const r = Math.max(1.6, (phd + 2.0) / 2), L = Math.max(pw0 - .4, 1.2), cy = r + .3;
        const body = mesh(furGeo(new THREE.CapsuleGeometry(r, L, 20, 56), .03, 5), memM(), [0, cy, 0], null, [0, 0, Math.PI / 2]); upd();
        const hg = new THREE.CylinderGeometry(.012, .022, 1, 5), hm = toyM(lighten(col, .3), { roughness: .5 });
        for (let i = 0; i < 160; i++) { const d = V3([rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1]).normalize(); if (d.z > .35 && d.y > -.8) continue; const a = V3([clamp(d.x * 9, -L / 2, L / 2), cy, 0]), hh = castM(body, a.clone().addScaledVector(d, 30), d.clone().negate()); if (!hh) continue; const len = .14 + rnd() * .16, m = new THREE.Mesh(hg, hm); m.scale.y = len; m.quaternion.setFromUnitVectors(UP, hh.n); m.position.copy(hh.p).addScaledVector(hh.n, len / 2); g.add(m); }
        [[-1, .2, 0], [-1, -.1, 1], [1, .15, 2], [1, -.25, 3]].forEach(([s, yo, i]) => { const fg = new THREE.Group(); fg.position.set(s * (L / 2 + r * .9), cy + yo * r, -r * .35); const pts = []; for (let j = 0; j <= 24; j++) { const t = j / 24; pts.push(V3([s * t * 1.6, Math.sin(t * 9 + i) * .16 * t - t * .4, -t * 1.0 + Math.cos(t * 9 + i) * .12 * t])); } fg.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, .045, 6), hm)); g.add(fg); anims.push(t => { fg.rotation.x = Math.sin(t * 5 + i) * .2; fg.rotation.y = Math.sin(t * 3.5 + i) * .12; }); });
        surfSpots(body, toyM(C0.clone().multiplyScalar(.8), { roughness: .5 }), 7, cy - r * .7, cy + r * .7, .22);
        const e = frontOn(body, 0, cy + r * .48); if (e) bigEye(e.p, e.n, r * .42);
        const pp = frontOn(body, 0, cy - r * .45); setB(body, L / 2 + r, r, r, cy, { padP: { p: pp.p, n: FWD.clone() }, padZ: .06 });
      } else if (sub === 'virus') {
        const R = Math.max(1.6, pw0 * .5 + .4, (phd + 1.7) / 2), cy = R + .65;
        const body = mesh(furGeo(new THREE.SphereGeometry(1, 72, 54), .025, 9), memM(), [0, cy, 0], [R, R, R]); upd();
        const N = 54; for (let i = 0; i < N; i++) { const yv = 1 - (i + .5) / N * 2, rr = Math.sqrt(1 - yv * yv), a = i * 2.39996, d = V3([Math.cos(a) * rr, yv, Math.sin(a) * rr]); if ((d.z > .38 && d.y < .62 && d.y > -.75) || d.y > .78) continue;
          const o = new THREE.Group(); o.position.set(0, cy, 0).addScaledVector(d, R * .97); o.quaternion.setFromUnitVectors(UP, d); const stl = new THREE.Mesh(new THREE.CylinderGeometry(.045, .07, .4, 8), memM()); stl.position.y = .2; o.add(stl);
          [0, 1, 2].forEach(q => ell(accM, [Math.cos(q * 2.09) * .07, .46, Math.sin(q * 2.09) * .07], [.1, .13, .1], o)); g.add(o); anims.push(t => { o.scale.setScalar(1 + Math.sin(t * 2.5 + i) * .04); }); }
        for (let i = 0; i < 70; i++) { const d = V3([rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1]).normalize(); if (d.z > .38 && d.y < .62 && d.y > -.75) continue; ell(toyM(lighten(col, .35), { roughness: .4 }), [d.x * R * 1.0, cy + d.y * R * 1.0, d.z * R * 1.0], [.07, .07, .07]); }
        [[-.42, .2], [0, -.05], [.42, .2]].forEach(([x, z], i) => { const d = V3([x, .9, z + .2]).normalize(), o = new THREE.Group(); o.position.set(0, cy, 0).addScaledVector(d, R * .95); o.quaternion.setFromUnitVectors(UP, V3([x * 1.4, 1, .25]).normalize());
          o.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3([0, 0, 0]), V3([.05, .3, .05]), V3([0, .6, .08])]), 12, .075, 8), memM()));
          const eg = new THREE.Group(); eg.position.set(0, .82, .1); ell(toyM(0xffffff, { clearcoat: .6, roughness: .15 }), [0, 0, 0], [.27, .27, .25], eg); ell(EM.dk, [0, -.02, .19], [.14, .15, .08], eg); ell(EM.wh, [-.05, .05, .26], [.045, .045, .02], eg); o.add(eg);
          g.add(o); blink.push(eg); anims.push(t => { o.rotation.x = Math.sin(t * 2 + i) * .1; }); });
        upd(); const mp = frontOn(body, 0, cy + R * .45); if (mp) wMouthP(mp.p, mp.n, R * .1);
        const pp = frontOn(body, 0, cy - R * .18); setB(body, R + .35, R, R + .35, cy, { padP: { p: pp.p, n: FWD.clone() }, padZ: .06 });
      } else {
        const R = Math.max(1.55, (phd + 2.1) / 2), A = Math.max(R * 1.35, pw0 * .5 + .6), cy = R + .5, Z = .82;
        const geo = new THREE.SphereGeometry(1, 72, 48), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setY(i, p.getY(i) * (1 + .1 * x) - .06 * x * x); } geo.computeVertexNormals();
        const inner = [];
        ell(toyM(C0.clone().multiplyScalar(.55), { roughness: .3, clearcoat: .8 }), [-A * .12, cy + R * .05, -R * .3], [R * .38, R * .27, R * .28], g, [0, 0, .3]);
        ell(toyM(C0.clone().multiplyScalar(.4)), [A * .05, cy + R * .2, -R * .35], [R * .1, R * .1, R * .1]);
        for (let i = 0; i < 8; i++) { const c = [0xffb36b, 0xffd97a, 0xff8f8f, 0x9be07a][i % 4]; inner.push(ell(toyM(c, { roughness: .3, clearcoat: .8 }), [(rnd() * 1.5 - .75) * A, cy + (rnd() - .55) * R * .9, -R * (.15 + rnd() * .45)], [R * .09, R * .09, R * .09].map(v => v * (.7 + rnd() * .7)))); }
        [-1, 1].forEach(s => { const cv = new THREE.Group(); cv.position.set(s * A * .62, cy + R * .18, -R * .25); ell(toyM(0xe8fbff, { transparent: true, opacity: .8, roughness: .1 }), [0, 0, 0], [R * .12, R * .12, R * .12], cv); for (let q = 0; q < 7; q++) { const a = q / 7 * 6.28; tube([Math.cos(a) * R * .1, Math.sin(a) * R * .1, 0], [Math.cos(a) * R * .34, Math.sin(a) * R * .34, 0], R * .025, R * .012, toyM(0xd8f6ff, { transparent: true, opacity: .7 }), cv); } g.add(cv); anims.push(t => { cv.scale.setScalar(.85 + .15 * Math.sin(t * 2 + s)); }); });
        const body = mesh(geo, memM({ transparent: true, opacity: .45, roughness: .15 }), [0, cy, 0], [A, R, R * Z]); body.renderOrder = 2; upd();
        const ci = new THREE.InstancedMesh(new THREE.CylinderGeometry(.007, .012, .17, 4).translate(0, .085, 0), toyM(lighten(col, .2), { roughness: .5 }), 520), cd = []; let k2 = 0;
        for (let i = 0; i < 1400 && k2 < 520; i++) { const yv = 1 - (i + .5) / 1400 * 2, rr = Math.sqrt(1 - yv * yv), a = i * 2.39996, d = V3([Math.cos(a) * rr, yv, Math.sin(a) * rr]); if (d.z > .45 && d.y > -.85 && d.y < .9) continue; if (i % 4) continue;
          const pt = V3([d.x * A, cy + (d.y * (1 + .1 * d.x) - .06 * d.x * d.x) * R, d.z * R * Z]), nn = V3([d.x / A, d.y / R, d.z / (R * Z)]).normalize(); cd.push({ pt, q: new THREE.Quaternion().setFromUnitVectors(UP, nn), x: d.x }); k2++; }
        ci.count = cd.length; g.add(ci); const tq = new THREE.Quaternion(), ax = new THREE.Vector3(0, 0, 1), one = new THREE.Vector3(1, 1, 1);
        const setC = t => { cd.forEach((c, i) => { tq.setFromAxisAngle(ax, .45 * Math.sin(t * 6 - c.x * 5)); mt2.compose(c.pt, c.q.clone().multiply(tq), one); ci.setMatrixAt(i, mt2); }); ci.instanceMatrix.needsUpdate = true; }; const mt2 = new THREE.Matrix4(); setC(0); anims.push(setC);
        const er = R * .17; [-1, 1].forEach(d => { const f = frontOn(body, d * A * .2, cy + R * .5); if (f) eyeP(f.p, f.n, er, d); const c = frontOn(body, d * A * .36, cy + R * .3); if (c) cheekP(c.p, c.n, er * .7); });
        const mp = frontOn(body, 0, cy + R * .28); if (mp) frownP(mp.p, mp.n, er * .3);
        const pp = frontOn(body, 0, cy - R * .33); setB(body, A, R, R * Z, cy, { padP: { p: pp.p, n: FWD.clone() }, padZ: .06 });
      }
    }
  });
  if (REAL[kind]) { const rb = realBody(kind, col, { rnd, toon: opts.toon }); g.add(rb.group); anims.push(...rb.anims); blink.push(...rb.blink); upd();
    const pm = rb.mt.pad; let p, n;
    if (pm.p) { p = V3(pm.p); n = FWD.clone(); } else { const hit = castM(rb.body, new THREE.Vector3(pm.x ?? 0, pm.y, 40), new THREE.Vector3(0, 0, -1)); p = hit ? hit.p : V3([pm.x ?? 0, pm.y, rb.sz]); n = hit ? hit.n.clone().lerp(FWD, pm.flat ?? .7).normalize() : FWD.clone(); }
    B = { custom: true, sx: rb.sx, sy: rb.top / 2, sz: rb.sz, cy: rb.top / 2, padP: { p, n }, padZ: pm.z ?? .02, padScale: pm.w * 1.2 / (Wd + .85), real: true };
  } else KF[kind]();
  const { sx, sy, sz, cy } = B;
  let padCol = B.padCol ?? col; { const hl = {}; new THREE.Color(padCol).getHSL(hl); if (hl.l > .72) padCol = new THREE.Color(padCol).offsetHSL(0, .15, -.32).getHex(); }
  /* 얼굴: 눈꺼풀이 내려온 찡그린 눈 + 눈썹 + 볼터치 */
  const dkE = toyM(0x1a1226, { roughness: .12, clearcoat: 1 }), wht = new THREE.MeshBasicMaterial({ color: 0xffffff }), lidM = toyM(C0.clone().multiplyScalar(.92), { roughness: .4 }), browM = toyM(C0.clone().multiplyScalar(.45), { roughness: .5 });
  const eyeY = B.faceY + .3 * es, sep = .55 * es + sx * .08;
  const mkEye = (d, r, lid) => { const f = front(d * sep, eyeY), n = f.n.clone().lerp(FWD, .75).normalize(), e = new THREE.Group(); orient(e, n); e.position.copy(f.p).addScaledVector(n, .04);
    const ball = new THREE.Group(); ell(dkE, [0, 0, r * .2], [r, r * 1.05, r * .6], ball); ell(wht, [-r * .32, r * .3, r * .74], [r * .26, r * .26, r * .1], ball); ell(wht, [r * .28, -r * .28, r * .74], [r * .12, r * .12, r * .08], ball); e.add(ball);
    if (lid) { ell(lidM, [0, r * .62, r * .3], [r * 1.2, r * .58, r * .55], e, [0, 0, d * .32]); const br = new THREE.Mesh(new THREE.CapsuleGeometry(r * .17, r * 1.3, 4, 10), browM); br.rotation.z = Math.PI / 2 + d * .38; br.position.set(0, r * 1.12, r * .4); e.add(br); }
    g.add(e); blink.push(ball); };
  if (!B.noEyes && !B.custom) {
    if (B.cyclops) { const f = front(0, eyeY + .1), n = f.n.clone().lerp(FWD, .7).normalize(), e = new THREE.Group(); orient(e, n); e.position.copy(f.p).addScaledVector(n, .08); const r = .7 * es; const ball = new THREE.Group(); ell(toyM(0xffffff, { clearcoat: .6, roughness: .2 }), [0, 0, 0], [r, r, r * .7], ball); ell(dkE, [0, -r * .05, r * .5], [r * .5, r * .5, r * .3], ball); ell(wht, [-r * .15, r * .15, r * .76], [r * .12, r * .12, r * .1], ball); e.add(ball);
      ell(lidM, [0, r * .62, r * .2], [r * 1.12, r * .5, r * .7], e); g.add(e); blink.push(ball); }
    else { const lid = !(PR?.eye === 'stalks' || PR?.eye === 'two'); mkEye(-1, .3 * es, lid); mkEye(1, .3 * es, lid); }
    [-1, 1].forEach(d => { const f = front(d * (sep + .55 * es), eyeY - .32 * es), c = ell(toyM(0xff8fae, { roughness: .8, clearcoat: 0, transparent: true, opacity: .75 }), [0, 0, 0], [.24 * es, .15 * es, .04]); orient(c, f.n); c.position.copy(f.p).addScaledVector(f.n, -.005); });
  }
  if (B.beak && !B.custom) { const f = front(0, eyeY - .32 * es); const bk = new THREE.Group(); bk.position.set(0, f.p.y, f.p.z + .05); const up = new THREE.Mesh(new THREE.ConeGeometry(.2 * es, .34 * es, 12), toyM(0xf0902a)); up.rotation.x = Math.PI / 2; up.position.set(0, .04, .12); up.scale.y = 1; bk.add(up); const lo = new THREE.Mesh(new THREE.ConeGeometry(.15 * es, .22 * es, 12), toyM(0xe06a2a)); lo.rotation.x = Math.PI / 2 + .5; lo.position.set(0, -.08, .08); bk.add(lo); g.add(bk); B.mouth = 'none'; }
  const mouth = PR?.mouth ?? B.mouth ?? 'frown';
  if (mouth !== 'none' && !B.custom) { const f = front(0, B.mouthY ?? eyeY - .62 * es), z0 = B.mouthZ ?? .02;
    if (mouth === 'open') { const mo = new THREE.Mesh(dShape(.42 * es, .36 * es, .06), toyM(0x8a2a26)); orient(mo, f.n); mo.position.copy(f.p).addScaledVector(f.n, B.noEyes ? -sz * .15 : -.01); g.add(mo); const tg = new THREE.Mesh(dShape(.26 * es, .16 * es, .05), toyM(0xf0806a)); tg.position.set(0, -.18 * es, .02); mo.add(tg); }
    else if (mouth === 'smile') { const a = new THREE.Mesh(new THREE.TorusGeometry(.12 * es, .03, 8, 16, Math.PI), dkE); orient(a, f.n); a.rotateZ(Math.PI); a.position.copy(f.p).addScaledVector(f.n, .02).add(new THREE.Vector3(0, .1 * es, 0)); g.add(a); }
    else if (mouth === 'squiggle') { [-1, 1].forEach(s => { const a = new THREE.Mesh(new THREE.TorusGeometry(.07 * es, .025, 6, 12, Math.PI), dkE); orient(a, f.n); if (s > 0) a.rotateZ(Math.PI); a.position.copy(f.p).addScaledVector(f.n, .02).add(new THREE.Vector3(s * .07 * es, 0, 0)); g.add(a); }); }
    else { const a = new THREE.Mesh(new THREE.TorusGeometry(.12 * es, .03, 8, 16, Math.PI), dkE); orient(a, f.n); a.position.copy(f.p).addScaledVector(f.n, z0).add(new THREE.Vector3(0, -.06 * es, 0)); g.add(a); } }
  /* 배: 안에서 빛나는 창 + 빛나는 흰 글자 */
  const pf = B.padP ?? front(B.padX ?? 0, B.padY), pg = new THREE.Group(); orient(pg, pf.n); pg.position.copy(pf.p).addScaledVector(pf.n, B.padZ ?? 0); g.add(pg); if (B.padScale) pg.scale.setScalar(B.padScale);
  const pw = Wd + .85, ph = Hd + .3;
  const plate = new THREE.Mesh(new THREE.ExtrudeGeometry(rrShape(pw, ph, Math.min(.5, ph * .45)), { depth: .06, bevelEnabled: true, bevelThickness: .08, bevelSize: .1, bevelSegments: 5, curveSegments: 12 }), toyM(0xffffff, { emissive: 0xffffff, emissiveIntensity: .22, roughness: .35, clearcoat: .6 }));
  plate.position.z = -.06; pg.add(plate);
  const rim = new THREE.Mesh(new THREE.ExtrudeGeometry(rrShape(pw + .16, ph + .16, Math.min(.58, (ph + .16) * .45)), { depth: .04, bevelEnabled: true, bevelThickness: .05, bevelSize: .08, bevelSegments: 4, curveSegments: 12 }), toyM(new THREE.Color(padCol).multiplyScalar(.8), { roughness: .3, clearcoat: .8 })); rim.position.z = -.1; pg.add(rim);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: padCol, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 })); halo.scale.set(pw * 1.7, ph * 2.3, 1); halo.position.z = -.2; pg.add(halo);
  const lm = new THREE.MeshBasicMaterial({ color: 0x16131c }), gl2 = new THREE.MeshBasicMaterial({ color: lighten(padCol, .5), transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false });
  rows.forEach((row, li) => { const ly = (((lines.length - 1) / 2 - li) * LH) * k - .37 * k; row.forEach(r => { const lg = new THREE.Group(); lg.position.set(r.x * k, ly, .1); lg.scale.set(k, k, k * .25); lg.add(new THREE.Mesh(r.q.geo, lm)); pg.add(lg); }); });
  /* 팔·발 */
  const armPose = PR?.arms ?? pick(['wave', 'up2', 'down', 'wave']);
  if (B.arms && !B.custom) [-1, 1].forEach(d => {
    const hh = side(d, cy + sy * .02); if (!hh) return;
    const sh = new THREE.Group(); sh.position.copy(hh.p).add(new THREE.Vector3(-d * .12, 0, .1)); sh.scale.setScalar(clamp(sx * .45, .95, 1.45));
    if (B.mech) { ell(B.arms, [0, 0, 0], [.16, .16, .16], sh); const a1 = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, .45, 8), B.arms); a1.position.y = .25; sh.add(a1); ell(B.arms, [0, .5, 0], [.13, .13, .13], sh); const a2 = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, .35, 8), B.arms); a2.position.y = .72; sh.add(a2); ell(B.arms, [0, .95, 0], [.2, .2, .16], sh); }
    else { const arm = new THREE.Mesh(new THREE.CapsuleGeometry(.24, .38, 8, 16), B.arms); arm.position.y = .3; sh.add(arm); ell(B.arms, [0, .78, 0], [.32, .32, .26], sh); for (let f = -1; f <= 1; f++) ell(B.arms, [f * .17, 1.04, .03], [.1, .12, .1], sh);
      if (B.paw) { ell(pinkM, [0, .74, .22], [.14, .12, .05], sh); for (let f = -1; f <= 1; f++) ell(pinkM, [f * .15, .98, .12], [.05, .05, .03], sh); } }
    const up = armPose === 'up2' || (armPose === 'wave' && d < 0), a = up ? 1.05 : 2.55; const base = -d * a; sh.rotation.z = base; g.add(sh); hands.push({ sh, base, d, amp: up ? .25 : .08 });
  });
  if (B.feet && !B.flat && !B.custom) [-1, 1].forEach(d => { const fz = Math.min(sz * .55, 1.0); ell(B.feet, [d * sx * .38, .3, fz], [.48, .28, .58]); for (let f = -1; f <= 1; f++) ell(B.feet, [d * sx * .38 + f * .16, .27, fz + .52], [.1, .1, .1]); });
  const accG = LK ? accessory(g, LK.acc, rnd) : null; if (accG && accG.userData.spin) anims.push(t => { accG.userData.spin.rotation.z = t * 1.5; accG.userData.spin.rotation.y = t; });
  /* 받침대 */
  const Rr = Math.max(sx, sz) * 1.15 + .35;
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(Rr, Rr * 1.03, .12, 64), toyM(0x2c3042, { metalness: .75, roughness: .22, clearcoat: 1 })); ped.position.y = 0; if (!opts.card) g.add(ped);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(Rr * 1.0, .03, 8, 80), new THREE.MeshBasicMaterial({ color: lighten(padCol, .35) })); ring.rotation.x = Math.PI / 2; ring.position.y = .05; if (!opts.card) g.add(ring);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(Rr * 2.6, Rr * 2.6), new THREE.MeshBasicMaterial({ map: glowTex(), color: padCol, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: .55 })); fl.rotation.x = -Math.PI / 2; fl.position.y = .07;
  if (opts.toon && !B.real) blink.forEach(b => b.parent.scale.multiplyScalar(.55));
  const box = new THREE.Box3().setFromObject(g); if (!opts.card) g.add(fl);
  if (opts.toon) toonify(g, box.max.y - box.min.y);
  return {
    group: g, width: Math.max(box.max.x - box.min.x, B.real ? 2.2 : 4) + (B.real ? .2 : .5), height: box.max.y + (B.real ? .15 : .3), kind,
    update(t) {
      const s = Math.sin(t * 2.4); g.scale.set(1 - s * .008, 1 + s * .016, 1);
      const bl = ((t * .9 + (h % 7)) % 3.4) < .12 ? .1 : 1; blink.forEach(e => e.scale.y = bl);
      hands.forEach(({ sh, base, d, amp }, i) => { sh.rotation.z = base + d * Math.sin(t * 3 + i * 2.4) * amp; });
      anims.forEach(f => f(t));
    }
  };
}


/* ---------- 시안2: 툰 셰이딩 + 굵은 외곽선 ---------- */
const GRAD = (() => { const d = new Uint8Array([95, 95, 95, 255, 185, 185, 185, 255, 255, 255, 255, 255]); const t = new THREE.DataTexture(d, 3, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
const toonM = m => new THREE.MeshToonMaterial({ color: m.color, vertexColors: m.vertexColors, map: m.map, transparent: m.transparent, opacity: m.opacity, side: m.side, alphaTest: m.alphaTest, depthWrite: m.depthWrite, emissive: m.emissive, emissiveIntensity: m.emissiveIntensity ?? 1, gradientMap: GRAD });
function toonify(g, h) {
  const om = new THREE.ShaderMaterial({ uniforms: { th: { value: h * .012 } }, side: THREE.BackSide, vertexShader: 'uniform float th; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vec3 n = normalize(normalMatrix * normal); mv.xyz += n * th; gl_Position = projectionMatrix * mv; }', fragmentShader: 'void main(){ gl_FragColor = vec4(.1, .07, .08, 1.); }' });
  const list = []; g.traverse(o => { if (o.isMesh) list.push(o); });
  for (const o of list) { const m = o.material;
    if (Array.isArray(m)) { o.material = m.map(x => x.isMeshBasicMaterial ? x : toonM(x)); continue; }
    if (m.transparent && m.opacity < .9 && m.color && m.color.r > .9 && m.color.g < .75) { o.visible = false; continue; }
    if (m.isMeshBasicMaterial || m.isShaderMaterial || m.isSpriteMaterial) continue;
    o.material = toonM(m);
    if (!o.isInstancedMesh && !m.map && !(m.transparent && m.opacity < .9) && o.geometry.attributes.normal) { const ol = new THREE.Mesh(o.geometry, om); ol.raycast = () => {}; o.add(ol); }
  }
}
export async function loadMon(base = './') {
  if (!font) font = new FontLoader().parse(await (await fetch(base + 'lib/droid_sans_bold.typeface.json')).json());
  await loadReal(base + 'models/');
}
export const buildMon = (word, pos, opts = {}) => buildToy(word, pos, 0, opts.kind || null, { card: true, ...opts });
export const MON_KINDS = TOY;
export function pickKind(word, pos) {
  const T = TOY[pos]; if (!T) return null; const PR = TOY_PRESET[word]; if (PR && T.kinds.includes(PR.kind)) return PR.kind;
  return lookOf(word, pos).kind;
}
