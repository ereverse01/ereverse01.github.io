// 10종 3D 캐릭터 — 외부 모델 파일 없이 three.js 기본 도형만으로 만든다.
// 각 build() 는 { root, anim(t, walk, talk, dt), yaw(dir, walking, last), top } 를 돌려준다.
//   root: 발바닥이 y=0 에 닿는 Group / top: 머리 꼭대기 높이(말풍선 위치)
import * as THREE from './three.module.js';

const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.62, metalness: 0.02, ...o });
const sph = (r, w = 28, h = 18) => new THREE.SphereGeometry(r, w, h);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (rt, rb, h, s = 24) => new THREE.CylinderGeometry(rt, rb, h, s);
const cone = (r, h, s = 24) => new THREE.ConeGeometry(r, h, s);

function mesh(geo, m, x = 0, y = 0, z = 0, parent) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  if (parent) parent.add(o);
  return o;
}
function scaled(o, x, y, z) { o.scale.set(x, y, z); return o; }

// 관절(어깨·엉덩이)에서 아래로 늘어지는 팔다리
function limb(parent, x, y, len, r, m, end, opt = {}) {
  const g = new THREE.Group();
  g.position.set(x, y, 0);
  parent.add(g);
  if (opt.box) mesh(box(r * 2, len, r * 2), m, 0, -len / 2, 0, g);
  else mesh(cyl(r, r * 0.9, len, 14), m, 0, -len / 2, 0, g);
  if (end) {
    const e = mesh(sph(r * (opt.endR || 1.15)), end, 0, -len, opt.endZ || 0, g);
    if (opt.endScale) e.scale.set(...opt.endScale);
  }
  return g;
}

function eyes(parent, y, z, gap, r, color = 0x1a1a22) {
  const m = mat(color, { roughness: 0.3 });
  const w = mat(0xffffff, { roughness: 0.2 });
  [-1, 1].forEach(s => {
    mesh(sph(r), m, s * gap, y, z, parent);
    mesh(sph(r * 0.32, 12, 8), w, s * gap + r * 0.28, y + r * 0.34, z + r * 0.78, parent);
  });
}
function blush(parent, y, z, gap, r, c = 0xff9aa8) {
  [-1, 1].forEach(s => scaled(mesh(sph(r), mat(c, { transparent: true, opacity: 0.75 }), s * gap, y, z, parent), 1, 0.6, 0.3));
}
function smile(parent, y, z, r = 0.12, c = 0x5a2a2a) {
  const t = mesh(new THREE.TorusGeometry(r, r * 0.16, 8, 20, Math.PI), mat(c), 0, y, z, parent);
  t.rotation.z = Math.PI;
  return t;
}

function canvasTex(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ── 공통: 사람 모양 뼈대 ─────────────────────────────
function humanoid(o) {
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  const P = { root, body };
  const skin = mat(o.skin ?? 0xffd2b0);
  const shoe = mat(o.shoe ?? 0x333333);
  P.legL = limb(body, -0.2, 0.85, 0.85, 0.15, mat(o.pants), shoe, { endScale: [1.1, 0.75, 1.7], endZ: 0.1, endR: 1.2 });
  P.legR = limb(body, 0.2, 0.85, 0.85, 0.15, mat(o.pants), shoe, { endScale: [1.1, 0.75, 1.7], endZ: 0.1, endR: 1.2 });
  P.torso = mesh(box(0.8, 0.9, 0.46), mat(o.shirt), 0, 1.3, 0, body);
  const hand = o.hand == null ? skin : mat(o.hand);
  P.armL = limb(body, -0.5, 1.65, 0.75, 0.12, mat(o.sleeve ?? o.shirt), hand);
  P.armR = limb(body, 0.5, 1.65, 0.75, 0.12, mat(o.sleeve ?? o.shirt), hand);
  P.head = new THREE.Group();
  P.head.position.set(0, 2.12, 0);
  body.add(P.head);
  mesh(sph(0.4), skin, 0, 0, 0, P.head);
  mesh(cyl(0.11, 0.13, 0.12, 12), skin, 0, -0.38, 0, P.head);
  eyes(P.head, 0.04, 0.34, 0.15, 0.055);
  blush(P.head, -0.1, 0.33, 0.24, 0.07);
  smile(P.head, -0.12, 0.37, 0.09);
  P.skin = skin;
  return P;
}

// 걷기·말하기 공통 동작
function swing(P, t, walk, talk, dt) {
  const s = Math.sin(t * 9) * walk;
  if (P.legL) P.legL.rotation.x = s * 0.75;
  if (P.legR) P.legR.rotation.x = -s * 0.75;
  const idle = Math.sin(t * 2) * 0.05;
  if (P.armL) { P.armL.rotation.x = -s * 0.65 + idle; P.armL.rotation.z = 0.08; }
  if (P.armR) { P.armR.rotation.x = s * 0.65 - idle; P.armR.rotation.z = -0.08; }
  let y = Math.abs(Math.sin(t * 9)) * 0.09 * walk;
  if (talk) {
    y += Math.abs(Math.sin(t * 11)) * 0.07;
    if (P.armR) P.armR.rotation.z = -0.9 - Math.sin(t * 11) * 0.3;
  }
  P.body.position.y = (P.base || 0) + y;
  if (P.head) P.head.rotation.z = Math.sin(t * 1.7) * 0.04;
}

const defaultYaw = (dir, walking) => (walking ? dir * 0.9 : 0);

function wrap(P, anim, top, yaw) {
  return {
    root: P.root,
    top,
    yaw: yaw || defaultYaw,
    anim: (t, walk, talk, dt) => { swing(P, t, walk, talk, dt); anim && anim(t, walk, talk, dt); },
  };
}

// ───────────────────────── 1. 요정 ─────────────────────────
function fairy() {
  const P = humanoid({ shirt: 0xff9ad5, pants: 0xffd2b0, shoe: 0xff6fbf, skin: 0xffe0c8, sleeve: 0xffd2b0 });
  P.base = 0.28;
  P.torso.visible = false;
  P.legL.scale.set(0.8, 0.9, 0.8); P.legR.scale.set(0.8, 0.9, 0.8);
  mesh(cyl(0.38, 0.85, 1.15, 28), mat(0xff8fd0, { emissive: 0x401030 }), 0, 1.22, 0, P.body);
  mesh(new THREE.TorusGeometry(0.85, 0.06, 8, 32), mat(0xffd7f0), 0, 0.67, 0, P.body).rotation.x = Math.PI / 2;
  mesh(cyl(0.4, 0.4, 0.1, 20), mat(0xffe27a, { emissive: 0x554400 }), 0, 1.5, 0, P.body);
  // 머리카락
  const hair = mat(0xc99bff);
  mesh(sph(0.43), hair, 0, 0.06, -0.12, P.head).scale.set(1.02, 1, 0.95);
  scaled(mesh(sph(0.3), hair, 0, 0.3, 0.14, P.head), 1.15, 0.5, 0.9);
  mesh(sph(0.19), hair, 0, 0.5, -0.05, P.head);
  mesh(cone(0.07, 0.3), mat(0xffe27a, { emissive: 0x665500 }), 0, 0.78, -0.05, P.head);
  // 요정 귀
  [-1, 1].forEach(s => { const e = mesh(cone(0.06, 0.28), mat(0xffe0c8), s * 0.43, 0.05, 0, P.head); e.rotation.z = -s * 1.1; });
  // 날개
  const wingM = mat(0xbfefff, { transparent: true, opacity: 0.62, emissive: 0x2a6a88, side: THREE.DoubleSide });
  const wings = [];
  [-1, 1].forEach(s => {
    const g = new THREE.Group(); g.position.set(s * 0.12, 1.55, -0.26); P.body.add(g);
    const up = scaled(mesh(sph(0.55), wingM, s * 0.5, 0.35, 0, g), 1, 1.35, 0.06);
    up.rotation.z = -s * 0.5;
    const lo = scaled(mesh(sph(0.38), wingM, s * 0.38, -0.25, 0, g), 1, 1.2, 0.06);
    lo.rotation.z = s * 0.4;
    g.userData.s = s; wings.push(g);
  });
  // 요술봉
  const wand = new THREE.Group(); P.armR.add(wand); wand.position.set(0, -0.78, 0.1);
  mesh(cyl(0.02, 0.02, 0.7, 8), mat(0xffffff), 0, 0.15, 0.1, wand);
  const star = mesh(new THREE.OctahedronGeometry(0.15), mat(0xffe84a, { emissive: 0xaa8800 }), 0, 0.55, 0.1, wand);
  // 반짝이
  const sparks = [0, 1, 2, 3].map(i => mesh(sph(0.05, 8, 6), mat(0xffffff, { emissive: 0xffffaa }), 0, 0, 0, P.body));
  return wrap(P, (t) => {
    wings.forEach(g => { g.rotation.y = g.userData.s * (0.45 + Math.sin(t * 22) * 0.35); });
    star.rotation.y = t * 2;
    sparks.forEach((s, i) => { const a = t * 1.6 + i * 1.57; s.position.set(Math.cos(a) * 0.95, 1.6 + Math.sin(a * 1.4) * 0.5, Math.sin(a) * 0.7); s.scale.setScalar(0.6 + 0.4 * Math.sin(t * 5 + i)); });
    P.body.position.y += Math.sin(t * 2.4) * 0.07;
  }, 2.95);
}

// ───────────────────────── 2. 몬스터 ─────────────────────────
function monster() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const P = { root, body };
  const green = mat(0x78d964), dark = mat(0x4a2a6a), white = mat(0xffffff, { roughness: 0.3 });
  scaled(mesh(sph(0.88), green, 0, 1.1, 0, body), 1, 1.1, 0.95);
  scaled(mesh(sph(0.6), mat(0xc8f2a8), 0, 0.85, 0.5, body), 0.95, 0.95, 0.5);
  [[-0.5, 1.5, 0.6, 0.12], [0.6, 1.0, 0.65, 0.1], [-0.65, 0.8, 0.55, 0.09], [0.35, 1.7, 0.55, 0.08], [0.1, 0.45, 0.8, 0.09]].forEach(([x, y, z, r]) => mesh(sph(r), mat(0x9b59d6), x, y, z, body));
  // 큰 외눈 + 작은 눈 두 개
  mesh(sph(0.34), white, 0, 1.5, 0.68, body);
  const pupil = mesh(sph(0.16), mat(0x1a1a2a, { roughness: 0.2 }), 0, 1.5, 0.98, body);
  mesh(sph(0.05), white, 0.05, 1.56, 1.1, body);
  [-1, 1].forEach(s => {
    mesh(cyl(0.04, 0.04, 0.3, 8), green, s * 0.45, 2.05, 0.2, body);
    mesh(sph(0.14), white, s * 0.45, 2.25, 0.2, body);
    mesh(sph(0.065), dark, s * 0.45, 2.25, 0.32, body);
    const h = mesh(cone(0.12, 0.42, 14), mat(0xffd84a), s * 0.5, 2.1, -0.15, body); h.rotation.z = -s * 0.5;
  });
  // 입과 이빨
  mesh(box(0.56, 0.16, 0.12), dark, 0, 0.98, 0.84, body);
  [-0.18, 0, 0.18].forEach(x => { const c = mesh(cone(0.06, 0.16, 8), white, x, 0.88, 0.9, body); c.rotation.x = Math.PI; });
  P.armL = limb(body, -0.86, 1.2, 0.6, 0.1, green, mat(0xffd84a), { endR: 1.5 });
  P.armR = limb(body, 0.86, 1.2, 0.6, 0.1, green, mat(0xffd84a), { endR: 1.5 });
  P.legL = limb(body, -0.35, 0.5, 0.5, 0.17, mat(0x66c456), mat(0xff9f40), { endScale: [1.3, 0.6, 1.8], endZ: 0.08 });
  P.legR = limb(body, 0.35, 0.5, 0.5, 0.17, mat(0x66c456), mat(0xff9f40), { endScale: [1.3, 0.6, 1.8], endZ: 0.08 });
  return wrap(P, (t, w, talk) => {
    pupil.position.x = Math.sin(t * 1.3) * 0.1;
    P.armL.rotation.z = 0.5 + Math.sin(t * 3) * 0.1;
    P.armR.rotation.z = -0.5 - Math.sin(t * 3 + 1) * 0.1;
    body.scale.y = 1 + Math.sin(t * 3) * 0.015;
  }, 2.6);
}

// ───────────────────────── 3. 레고 ─────────────────────────
function lego() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const P = { root, body };
  const yellow = mat(0xffd500, { roughness: 0.25 }), red = mat(0xd01012, { roughness: 0.25 }), blue = mat(0x0055bf, { roughness: 0.25 });
  P.legL = limb(body, -0.2, 0.78, 0.78, 0.19, blue, null, { box: true });
  P.legR = limb(body, 0.2, 0.78, 0.78, 0.19, blue, null, { box: true });
  [-1, 1].forEach(s => mesh(box(0.4, 0.14, 0.44), mat(0x1a1a1a), s * 0.2, 0.07, 0.03, body));
  mesh(box(0.84, 0.26, 0.5), blue, 0, 0.88, 0, body);
  P.torso = mesh(box(0.86, 0.82, 0.5), red, 0, 1.4, 0, body);
  mesh(box(0.5, 0.1, 0.02), mat(0xffffff), 0, 1.45, 0.26, body);
  mesh(box(0.5, 0.1, 0.02), mat(0xffffff), 0, 1.25, 0.26, body);
  mesh(cyl(0.12, 0.12, 0.12, 16), yellow, 0, 1.87, 0, body);
  const mkArm = s => {
    const a = limb(body, s * 0.58, 1.75, 0.7, 0.14, red, null, { box: true });
    const h = mesh(cyl(0.13, 0.13, 0.2, 14), yellow, 0, -0.8, 0, a); h.rotation.z = Math.PI / 2;
    body.add(a); return a;
  };
  P.armL = mkArm(-1); P.armR = mkArm(1);
  P.head = new THREE.Group(); P.head.position.set(0, 2.2, 0); body.add(P.head);
  mesh(cyl(0.4, 0.4, 0.52, 28), yellow, 0, 0, 0, P.head);
  mesh(cyl(0.17, 0.17, 0.16, 20), yellow, 0, 0.34, 0, P.head);
  eyes(P.head, 0.07, 0.385, 0.14, 0.05);
  smile(P.head, -0.06, 0.4, 0.14);
  return wrap(P, null, 2.8);
}

// ───────────────────────── 4. 설인 예티 ─────────────────────────
function yeti() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const P = { root, body };
  const fur = mat(0xf2f6ff, { roughness: 0.95 }), ice = mat(0xa8dcff), dark = mat(0x23304a);
  scaled(mesh(sph(0.9), fur, 0, 1.05, 0, body), 1, 1.12, 0.95);
  // 털 뭉치
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4, y = 0.4 + (i % 6) * 0.28;
    const c = mesh(cone(0.14, 0.34, 8), fur, Math.cos(a) * 0.85, y, Math.sin(a) * 0.55 - 0.1, body);
    c.rotation.set(Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9);
  }
  P.head = new THREE.Group(); P.head.position.set(0, 2.05, 0.05); body.add(P.head);
  scaled(mesh(sph(0.6), fur, 0, 0, 0, P.head), 1.05, 0.95, 0.95);
  for (let i = 0; i < 7; i++) { const c = mesh(cone(0.12, 0.34, 8), fur, (i - 3) * 0.17, 0.52 - Math.abs(i - 3) * 0.05, -0.1, P.head); c.rotation.z = -(i - 3) * 0.2; }
  scaled(mesh(sph(0.42), ice, 0, -0.02, 0.36, P.head), 1, 0.95, 0.5);
  eyes(P.head, 0.1, 0.62, 0.17, 0.065);
  [-1, 1].forEach(s => { const b = mesh(box(0.26, 0.07, 0.07), fur, s * 0.17, 0.24, 0.66, P.head); b.rotation.z = s * 0.35; });
  mesh(sph(0.07), mat(0x3a5a8a), 0, 0.0, 0.7, P.head);
  mesh(box(0.34, 0.1, 0.06), dark, 0, -0.2, 0.68, P.head);
  [-0.1, 0.1].forEach(x => { const c = mesh(cone(0.04, 0.12, 8), mat(0xffffff), x, -0.27, 0.7, P.head); c.rotation.x = Math.PI; });
  blush(P.head, -0.08, 0.6, 0.3, 0.07, 0xff9aa8);
  P.armL = limb(body, -0.95, 1.55, 1.0, 0.22, fur, ice, { endR: 1.3 });
  P.armR = limb(body, 0.95, 1.55, 1.0, 0.22, fur, ice, { endR: 1.3 });
  P.legL = limb(body, -0.4, 0.5, 0.5, 0.26, fur, ice, { endScale: [1.2, 0.6, 1.8], endZ: 0.12, endR: 1.1 });
  P.legR = limb(body, 0.4, 0.5, 0.5, 0.26, fur, ice, { endScale: [1.2, 0.6, 1.8], endZ: 0.12, endR: 1.1 });
  return wrap(P, (t, w) => { body.scale.y = 1 + Math.sin(t * 2) * 0.012; }, 2.85);
}

// ───────────────────────── 5. 수퍼맨 ─────────────────────────
function superman() {
  const blue = 0x1f5fd1, red = 0xd01c1c;
  const P = humanoid({ shirt: blue, pants: blue, shoe: red, sleeve: blue });
  mesh(box(0.84, 0.3, 0.5), mat(red), 0, 0.93, 0, P.body);
  mesh(box(0.84, 0.07, 0.5), mat(0xffd500), 0, 1.1, 0, P.body);
  const emb = mesh(new THREE.OctahedronGeometry(0.2), mat(0xffd500, { emissive: 0x443300 }), 0, 1.45, 0.24, P.body);
  emb.scale.set(1, 1, 0.12);
  const s = mesh(new THREE.OctahedronGeometry(0.11), mat(red), 0, 1.45, 0.265, P.body); s.scale.set(1, 1, 0.1);
  const hairM = mat(0x16161c);
  mesh(new THREE.SphereGeometry(0.42, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), hairM, 0, 0.01, -0.03, P.head);
  mesh(sph(0.07), hairM, 0.03, 0.4, 0.33, P.head);
  const curl = mesh(new THREE.TorusGeometry(0.07, 0.025, 8, 14, Math.PI * 1.5), hairM, 0.04, 0.33, 0.42, P.head);
  const cape = new THREE.Group(); cape.position.set(0, 1.7, -0.26); P.body.add(cape);
  const cm = mat(red, { side: THREE.DoubleSide, roughness: 0.5 });
  mesh(new THREE.PlaneGeometry(1.1, 1.55, 8, 10), cm, 0, -0.78, 0, cape);
  mesh(sph(0.1), mat(0xffd500), -0.4, 0, 0.02, cape); mesh(sph(0.1), mat(0xffd500), 0.4, 0, 0.02, cape);
  return wrap(P, (t, w) => {
    cape.rotation.x = 0.12 + Math.sin(t * 3) * 0.06 + w * 0.5;
    P.armL.rotation.z = 0.3; P.armR.rotation.z = -0.3;
    // 수퍼맨 포즈: 손을 허리에
    if (w < 0.1) { P.armL.rotation.x = -0.1; P.armR.rotation.x = -0.1; P.armL.rotation.z = 0.5; P.armR.rotation.z = -0.5; }
  }, 2.75);
}

// ───────────────────────── 6. 공주 ─────────────────────────
function princess() {
  const P = humanoid({ shirt: 0xff7fb8, pants: 0xffe0c8, shoe: 0xffffff, sleeve: 0xff7fb8, hand: 0xffffff });
  P.legL.visible = P.legR.visible = false;
  P.torso.scale.set(0.9, 1, 0.9);
  const dress = mat(0xff8fc8, { emissive: 0x401028 });
  const skirt = mesh(cyl(0.4, 0.95, 1.25, 32), dress, 0, 0.78, 0, P.body);
  mesh(new THREE.TorusGeometry(0.95, 0.07, 8, 36), mat(0xffd7ec), 0, 0.17, 0, P.body).rotation.x = Math.PI / 2;
  mesh(cyl(0.42, 0.42, 0.1, 22), mat(0xffe27a, { emissive: 0x443300 }), 0, 1.42, 0, P.body);
  [-1, 1].forEach(s => { mesh(sph(0.2), dress, s * 0.5, 1.7, 0, P.body); });
  // 긴 금발
  const hair = mat(0xffd84a);
  mesh(sph(0.43), hair, 0, 0.06, -0.13, P.head).scale.set(1.02, 1, 0.95);
  scaled(mesh(sph(0.3), hair, 0, 0.3, 0.14, P.head), 1.15, 0.5, 0.9);
  mesh(cyl(0.34, 0.22, 1.0, 20), hair, 0, -0.5, -0.22, P.head);
  mesh(sph(0.22), hair, 0, -1.0, -0.22, P.head);
  [-1, 1].forEach(s => mesh(sph(0.1), hair, s * 0.27, 0.32, 0.28, P.head));
  // 왕관
  const gold = mat(0xffd02a, { metalness: 0.5, roughness: 0.3, emissive: 0x443300 });
  const crown = new THREE.Group(); crown.position.set(0, 0.46, 0); P.head.add(crown);
  mesh(cyl(0.27, 0.3, 0.14, 20), gold, 0, 0, 0, crown);
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; mesh(cone(0.07, 0.2, 8), gold, Math.cos(a) * 0.25, 0.16, Math.sin(a) * 0.25, crown); mesh(sph(0.04), mat(0xff3a6a), Math.cos(a) * 0.25, 0.28, Math.sin(a) * 0.25, crown); }
  mesh(sph(0.07), mat(0x3ad0ff, { emissive: 0x104050 }), 0, 0.02, 0.3, crown);
  return wrap(P, (t, w) => { skirt.rotation.z = Math.sin(t * 9) * 0.04 * w; skirt.scale.x = 1 + Math.sin(t * 2) * 0.01; }, 3.0);
}

// ───────────────────────── 7. 마리오 ─────────────────────────
function mario() {
  const P = humanoid({ shirt: 0xe3262b, pants: 0x2b4fd8, shoe: 0x6b3b1a, sleeve: 0xe3262b, hand: 0xffffff });
  P.legL.children[1].scale.multiplyScalar(1.15); P.legR.children[1].scale.multiplyScalar(1.15);
  const blue = mat(0x2b4fd8);
  mesh(box(0.84, 0.5, 0.5), blue, 0, 1.0, 0, P.body);
  mesh(box(0.56, 0.5, 0.06), blue, 0, 1.45, 0.25, P.body);
  [-1, 1].forEach(s => { mesh(box(0.1, 0.5, 0.52), blue, s * 0.22, 1.62, 0, P.body); mesh(sph(0.055), mat(0xffd84a, { metalness: 0.4 }), s * 0.22, 1.62, 0.3, P.body); });
  const skinM = mat(0xffd2b0), brown = mat(0x4a2a10);
  mesh(sph(0.15), mat(0xffbf9a), 0, -0.02, 0.4, P.head);
  [-1, 1].forEach(s => { scaled(mesh(sph(0.13), brown, s * 0.12, -0.15, 0.35, P.head), 1.4, 0.6, 0.7); mesh(sph(0.1), brown, s * 0.38, -0.02, 0.0, P.head); });
  mesh(sph(0.43, 28, 14), brown, 0, 0.0, -0.1, P.head).scale.set(1, 0.9, 0.85);
  const red = mat(0xe3262b);
  const hat = new THREE.Group(); P.head.add(hat);
  mesh(new THREE.SphereGeometry(0.44, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), red, 0, 0.05, 0, hat);
  scaled(mesh(sph(0.36), red, 0, 0.1, 0.22, hat), 1.1, 0.35, 0.9);
  const tex = canvasTex(128, (g, s) => {
    g.fillStyle = '#fff'; g.beginPath(); g.arc(s / 2, s / 2, s / 2 - 2, 0, 7); g.fill();
    g.fillStyle = '#e3262b'; g.font = 'bold 84px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('M', s / 2, s / 2 + 6);
  });
  const emb = mesh(new THREE.CircleGeometry(0.17, 24), new THREE.MeshBasicMaterial({ map: tex, transparent: true }), 0, 0.3, 0.4, hat);
  emb.rotation.x = -0.45;
  return wrap(P, (t, w) => { if (w < 0.1) P.armR.rotation.z = -0.15; }, 2.75);
}

// ───────────────────────── 8. 쿠로미 ─────────────────────────
function kuromi() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const P = { root, body };
  const white = mat(0xffffff, { roughness: 0.5 }), black = mat(0x1c1626, { roughness: 0.5 }), pink = mat(0xff6fb1);
  P.legL = limb(body, -0.2, 0.42, 0.42, 0.1, white, white, { endScale: [1.3, 0.7, 1.6], endZ: 0.06 });
  P.legR = limb(body, 0.2, 0.42, 0.42, 0.1, white, white, { endScale: [1.3, 0.7, 1.6], endZ: 0.06 });
  mesh(cyl(0.3, 0.52, 0.8, 24), black, 0, 0.82, 0, body);
  mesh(new THREE.TorusGeometry(0.5, 0.05, 8, 28), pink, 0, 0.5, 0, body).rotation.x = Math.PI / 2;
  mesh(sph(0.12), pink, 0, 0.45, -0.52, body); // 꼬리
  P.armL = limb(body, -0.38, 1.12, 0.45, 0.09, white, white);
  P.armR = limb(body, 0.38, 1.12, 0.45, 0.09, white, white);
  P.head = new THREE.Group(); P.head.position.set(0, 1.75, 0); body.add(P.head);
  scaled(mesh(sph(0.66), white, 0, 0, 0, P.head), 1.12, 0.92, 0.95);
  // 검은 후드
  const hood = mesh(new THREE.SphereGeometry(0.69, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), black, 0, 0.0, -0.02, P.head);
  hood.scale.set(1.12, 0.95, 0.97); hood.rotation.x = -0.18;
  // 귀 (끝이 휘어짐)
  const earPink = mat(0xff9ac8);
  const ears = [];
  [-1, 1].forEach(s => {
    const g = new THREE.Group(); g.position.set(s * 0.42, 0.45, -0.05); g.rotation.z = -s * 0.28; P.head.add(g);
    mesh(cone(0.2, 0.9, 20), black, 0, 0.45, 0, g);
    scaled(mesh(cone(0.12, 0.7, 16), earPink, 0, 0.42, 0.07, g), 1, 1, 0.5);
    const tip = new THREE.Group(); tip.position.set(0, 0.85, 0); tip.rotation.z = s * 0.7; g.add(tip);
    mesh(cone(0.09, 0.45, 12), black, 0, 0.2, 0, tip);
    ears.push(g);
  });
  // 분홍 해골 마크
  const skull = canvasTex(128, (g, s) => {
    g.fillStyle = '#ff6fb1'; g.beginPath(); g.arc(s / 2, s / 2 - 6, 40, 0, 7); g.fill();
    g.fillRect(s / 2 - 22, s / 2 + 20, 44, 28);
    g.fillStyle = '#1c1626'; g.beginPath(); g.arc(s / 2 - 17, s / 2 - 6, 11, 0, 7); g.arc(s / 2 + 17, s / 2 - 6, 11, 0, 7); g.fill();
    g.beginPath(); g.moveTo(s / 2, s / 2 + 8); g.lineTo(s / 2 - 6, s / 2 + 20); g.lineTo(s / 2 + 6, s / 2 + 20); g.fill();
    g.fillRect(s / 2 - 12, s / 2 + 34, 3, 14); g.fillRect(s / 2 - 1, s / 2 + 34, 3, 14); g.fillRect(s / 2 + 10, s / 2 + 34, 3, 14);
  });
  const sk = mesh(new THREE.PlaneGeometry(0.4, 0.4), new THREE.MeshBasicMaterial({ map: skull, transparent: true }), 0, 0.33, 0.66, P.head);
  sk.rotation.x = -0.55;
  eyes(P.head, -0.04, 0.6, 0.22, 0.07);
  mesh(sph(0.045), pink, 0, -0.14, 0.66, P.head);
  smile(P.head, -0.2, 0.64, 0.08, 0x7a2a4a);
  blush(P.head, -0.15, 0.58, 0.38, 0.09);
  return wrap(P, (t, w) => {
    ears.forEach((g, i) => { g.rotation.x = Math.sin(t * 2.4 + i) * 0.06 - w * 0.15; });
  }, 3.05);
}

// ───────────────────────── 9. 쇠똥구리 ─────────────────────────
function beetle() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  body.position.x = -0.9;                       // 몸+공이 가운데 오도록
  const shell = mat(0x23233a, { metalness: 0.55, roughness: 0.28 }), shine = mat(0x3b5cff, { metalness: 0.7, roughness: 0.25, transparent: true, opacity: 0.35 });
  scaled(mesh(sph(0.72), shell, 0, 0.72, 0, body), 1.3, 0.75, 0.85);
  scaled(mesh(sph(0.7), shine, 0, 0.78, 0, body), 1.28, 0.74, 0.84);
  mesh(box(0.03, 0.5, 0.03), mat(0x0a0a14), -0.05, 0.98, 0, body).rotation.z = 1.5708;
  const line = mesh(box(0.02, 0.02, 0.9), mat(0x0a0a14), -0.1, 1.2, 0, body); line.scale.y = 1;
  // 머리
  const head = new THREE.Group(); head.position.set(1.0, 0.72, 0); body.add(head);
  scaled(mesh(sph(0.34), mat(0x15151f, { metalness: 0.4 }), 0, 0, 0, head), 1, 0.85, 1.1);
  [-1, 1].forEach(s => {
    mesh(sph(0.11), mat(0xffffff), 0.2, 0.1, s * 0.22, head);
    mesh(sph(0.06), mat(0x111111), 0.28, 0.1, s * 0.24, head);
    const a = mesh(cyl(0.015, 0.015, 0.5, 6), mat(0x15151f), 0.25, 0.3, s * 0.18, head); a.rotation.z = -0.7; a.rotation.x = s * 0.3;
    mesh(sph(0.07), mat(0xffb84a), 0.5, 0.52, s * 0.28, head);
  });
  mesh(cone(0.09, 0.3, 8), mat(0x15151f), 0.38, -0.04, 0, head).rotation.z = -1.57;
  // 다리 6개
  const legs = [];
  [-0.45, 0.05, 0.55].forEach((x, i) => [-1, 1].forEach(s => {
    const g = new THREE.Group(); g.position.set(x, 0.5, s * 0.52); g.rotation.x = s * 0.85; body.add(g);
    mesh(cyl(0.045, 0.03, 0.62, 8), mat(0x15151f), 0, -0.3, 0, g);
    g.userData = { ph: i * 2.1 + (s > 0 ? Math.PI : 0), s };
    legs.push(g);
  }));
  // 쇠똥 경단
  const ball = new THREE.Group(); ball.position.set(2.0, 0.62, 0); body.add(ball);
  const dung = mat(0x7a4b22, { roughness: 1 });
  mesh(sph(0.62, 20, 14), dung, 0, 0, 0, ball);
  for (let i = 0; i < 14; i++) { const a = i * 2.39, b = Math.acos(1 - 2 * (i + 0.5) / 14); mesh(sph(0.11, 8, 6), mat(0x5e3716, { roughness: 1 }), 0.62 * Math.sin(b) * Math.cos(a), 0.62 * Math.cos(b), 0.62 * Math.sin(b) * Math.sin(a), ball); }
  mesh(sph(0.07, 8, 6), mat(0xffe84a, { emissive: 0x665500 }), 0.2, 0.62, 0.1, ball);
  let ang = 0;
  const P = { root, body };
  return {
    root, top: 2.0,
    yaw: (dir, walking, last) => (last >= 0 ? -0.5 : Math.PI + 0.5),
    anim: (t, walk, talk, dt) => {
      ang += walk * dt * 2.4;
      ball.rotation.z = -ang;
      legs.forEach(g => { g.rotation.z = Math.sin(t * 11 + g.userData.ph) * 0.5 * walk + (g.position.x > 0.4 ? Math.sin(t * 2 + g.userData.ph) * 0.12 : 0); });
      head.rotation.z = Math.sin(t * 9) * 0.06 * walk + (talk ? Math.sin(t * 12) * 0.15 : 0);
      body.position.y = Math.abs(Math.sin(t * 9)) * 0.04 * walk + (talk ? Math.abs(Math.sin(t * 11)) * 0.08 : 0);
    },
  };
}

// ───────────────────────── 10. 산타 ─────────────────────────
function santa() {
  const red = 0xd42a2a;
  const P = humanoid({ shirt: red, pants: red, shoe: 0x1c1c1c, sleeve: red, hand: 0xffffff });
  const white = mat(0xffffff, { roughness: 1 });
  P.torso.scale.set(1.12, 1, 1.15);
  mesh(box(0.1, 0.92, 0.05), white, 0, 1.3, 0.27, P.body);
  mesh(box(0.96, 0.1, 0.58), white, 0, 0.84, 0, P.body);
  mesh(box(0.94, 0.14, 0.56), mat(0x151515), 0, 1.02, 0, P.body);
  mesh(box(0.22, 0.17, 0.05), mat(0xffd02a, { metalness: 0.6, roughness: 0.3 }), 0, 1.02, 0.3, P.body);
  [0.92, 1.4, 1.2].forEach((y, i) => mesh(sph(0.045), mat(0x151515), 0, 1.3 + (i - 1) * 0.3 + 0.1, 0.3, P.body));
  // 소매 털단
  [P.armL, P.armR].forEach(a => { const c = mesh(cyl(0.155, 0.155, 0.1, 14), white, 0, -0.68, 0, a); });
  mesh(sph(0.075), mat(0xff8a8a), 0, -0.02, 0.4, P.head);
  [-1, 1].forEach(s => { scaled(mesh(sph(0.13), white, s * 0.1, -0.1, 0.36, P.head), 1.3, 0.55, 0.7); });
  scaled(mesh(sph(0.36), white, 0, -0.25, 0.24, P.head), 1.12, 1.1, 0.6);
  [-1, 1].forEach(s => mesh(sph(0.1), white, s * 0.4, 0.05, 0.0, P.head));
  mesh(sph(0.15), white, 0, 0.03, -0.3, P.head);
  const hat = new THREE.Group(); hat.position.set(0, 0.3, 0); hat.rotation.z = 0.2; P.head.add(hat);
  mesh(cone(0.44, 0.85, 24), mat(red), 0, 0.42, 0, hat);
  mesh(new THREE.TorusGeometry(0.42, 0.1, 10, 28), white, 0, 0.0, 0, hat).rotation.x = Math.PI / 2;
  const pom = mesh(sph(0.12), white, 0.17, 0.9, 0, hat);
  hat.userData.pom = pom;
  // 선물 자루
  const sack = new THREE.Group(); sack.position.set(0.1, 1.45, -0.5); P.body.add(sack);
  scaled(mesh(sph(0.46), mat(0x9a6a3a, { roughness: 1 }), 0, 0, 0, sack), 1, 1.15, 0.9);
  mesh(cyl(0.12, 0.2, 0.2, 12), mat(0x9a6a3a, { roughness: 1 }), 0, 0.5, 0, sack);
  mesh(new THREE.TorusGeometry(0.15, 0.03, 6, 16), mat(0xd42a2a), 0, 0.44, 0, sack).rotation.x = Math.PI / 2;
  return wrap(P, (t, w) => { hat.rotation.z = 0.2 + Math.sin(t * 9) * 0.1 * w; sack.rotation.z = Math.sin(t * 9) * 0.08 * w; }, 2.95);
}

export const CHARACTERS = [
  { id: 'fairy', label: '요정', emoji: '🧚', build: fairy },
  { id: 'monster', label: '몬스터', emoji: '👾', build: monster },
  { id: 'lego', label: '레고', emoji: '🧱', build: lego },
  { id: 'yeti', label: '설인 예티', emoji: '❄️', build: yeti },
  { id: 'superman', label: '수퍼맨', emoji: '🦸', build: superman },
  { id: 'princess', label: '공주', emoji: '👸', build: princess },
  { id: 'mario', label: '마리오', emoji: '🍄', build: mario },
  { id: 'kuromi', label: '쿠로미', emoji: '💀', build: kuromi },
  { id: 'beetle', label: '쇠똥구리', emoji: '🪲', build: beetle },
  { id: 'santa', label: '산타', emoji: '🎅', build: santa },
];
export const charById = id => CHARACTERS.find(c => c.id === id);

export function addLights(scene) {
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8aa8, 1.25));
  const d = new THREE.DirectionalLight(0xffffff, 2.2);
  d.position.set(3, 7, 6);
  scene.add(d);
  const r = new THREE.DirectionalLight(0xaac8ff, 0.8);
  r.position.set(-5, 3, -4);
  scene.add(r);
}
export { THREE };
