/* 워드몬 킹덤 — 3D 무대
   · 몬스터 = 단어의 철자(3D 글자). 색은 품사, 글자에 눈·발·팔·뿔 등이 붙는다.
   · thumb(m): 카드용 3D 스냅샷 이미지 / stage: 왕국·상세·전투 3D 화면 */
import * as THREE from 'three';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';

const PC = { v: 0xff4d5e, n: 0x3d9bff, a: 0x2ee67f, d: 0xffc22e, p: 0xc277ff };
const RC = [0, 0x5aa9ff, 0xc084fc, 0xffc83d];
const WHITE = new THREE.Color(1, 1, 1);
const hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = p => p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;

let font; const glyphs = {};
export async function loadAssets() {
  const r = await fetch('lib/droid_sans_bold.typeface.json');
  font = new FontLoader().parse(await r.json());
}
function glyph(ch) {
  if (glyphs[ch]) return glyphs[ch];
  const geo = new TextGeometry(ch, { font, size: 1, height: .42, depth: .42, curveSegments: 5, bevelEnabled: true, bevelThickness: .05, bevelSize: .035, bevelSegments: 2 });
  geo.computeBoundingBox(); const b = geo.boundingBox;
  geo.translate(-b.min.x, 0, -.21);
  return glyphs[ch] = { geo, w: b.max.x - b.min.x, minY: b.min.y, maxY: b.max.y };
}

/* ---------- 재질·공용 도형 ---------- */
const matC = {};
function mats(pos, rar, unique) {
  const k = pos + rar; if (!unique && matC[k]) return matC[k];
  const c = new THREE.Color(PC[pos]);
  const o = {
    body: new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: .95 + rar * .15, roughness: .25, metalness: .2 }),
    halo: new THREE.MeshBasicMaterial({ color: c.clone().lerp(WHITE, .35), transparent: true, opacity: .2 + rar * .03, blending: THREE.AdditiveBlending, depthWrite: false }),
    part: new THREE.MeshStandardMaterial({ color: c.clone().lerp(WHITE, .5), emissive: c, emissiveIntensity: .3, roughness: .5 }),
    skin: new THREE.MeshStandardMaterial({ color: c.clone().lerp(new THREE.Color(0, 0, 0), .55), emissive: c.clone().multiplyScalar(.2), roughness: .42, metalness: .12 }),
    inner: new THREE.MeshStandardMaterial({ color: 0xffb3c6, emissive: 0xff7a9a, emissiveIntensity: .25, roughness: .6 }),
    shell: new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .2 + rar * .03, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide }),
    shell2: new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .09, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide }),
    glow: new THREE.SpriteMaterial({ map: glowTex(), color: c, transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false })
  };
  if (!unique) matC[k] = o; return o;
}
let _gt; function glowTex() {
  if (_gt) return _gt;
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(.4, 'rgba(255,255,255,.3)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128); return _gt = new THREE.CanvasTexture(c);
}
const eyeW = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: .35, roughness: .2 });
const eyeB = new THREE.MeshStandardMaterial({ color: 0x1a1030, roughness: .15 });
const G = {
  eye: new THREE.SphereGeometry(.15, 16, 12), pupil: new THREE.SphereGeometry(.078, 12, 10), shine: new THREE.SphereGeometry(.026, 8, 6),
  foot: new THREE.SphereGeometry(.13, 12, 8), leg: new THREE.CylinderGeometry(.035, .035, 1, 6), arm: new THREE.CapsuleGeometry(.055, .26, 4, 8),
  cone: new THREE.ConeGeometry(.09, .34, 8), spike: new THREE.ConeGeometry(.055, .2, 6), ball: new THREE.SphereGeometry(.08, 10, 8), rod: new THREE.CylinderGeometry(.018, .018, .4, 6),
  wing: new THREE.ConeGeometry(.17, .6, 3), spark: new THREE.SphereGeometry(.05, 6, 5), unit: new THREE.SphereGeometry(1, 36, 24), ear: new THREE.ConeGeometry(.2, .55, 10), earRound: new THREE.SphereGeometry(.24, 14, 10), earLong: new THREE.CapsuleGeometry(.12, .5, 4, 10), claw: new THREE.ConeGeometry(.035, .13, 6), mouth: new THREE.TorusGeometry(.11, .028, 6, 14, Math.PI)
};

/* ---------- 몬스터 만들기 ---------- */
function rngFrom(h) { let s = h >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const UP = new THREE.Vector3(0, 1, 0), FWD = new THREE.Vector3(0, 0, 1);
function build(m, unique) {
  const pos = m.pos, rar = m.rar || 0, M = mats(pos, rar, unique), word = m.w, h = hash(pos + word), rnd = rngFrom(h);
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  /* 1) 글자 배치 (긴 표현은 두 줄) */
  let lines = [word];
  if (word.includes(' ') && word.length > 9) { let best = 0, bd = 99; [...word].forEach((c, i) => { if (c === ' ' && Math.abs(i - (word.length - i - 1)) < bd) { bd = Math.abs(i - (word.length - i - 1)); best = i; } }); lines = [word.slice(0, best), word.slice(best + 1)]; }
  const LH = 1.15, L = []; let total = 0;
  lines.forEach((ln, li) => {
    let x = 0; const row = [];
    for (const ch of ln) {
      if (ch === ' ') { x += .4; continue; }
      const q = glyph(ch), lg = new THREE.Group(); lg.position.x = x;
      lg.add(new THREE.Mesh(q.geo, M.body));
      const sh = new THREE.Mesh(q.geo, M.halo); sh.scale.setScalar(1.09); sh.position.set(-q.w * .045, -(q.minY + q.maxY) * .045, 0); lg.add(sh);
      body.add(lg); const l = { g: lg, w: q.w, minY: q.minY, maxY: q.maxY, by: (lines.length - 1 - li) * LH }; row.push(l); L.push(l); x += q.w + .1;
    }
    const lw = x - .1; total = Math.max(total, lw); row.forEach(l => { l.g.position.x -= lw / 2; l.g.position.y = l.by; });
  });
  const tTop = Math.max(...L.map(l => l.by + l.maxY)), tBot = Math.min(...L.map(l => l.by + l.minY)), tH = tTop - tBot;
  /* 2) 몸통: 글자를 한 덩어리로 묶는 3D 타원체 */
  const cy = (tTop + tBot) / 2 + .22, ry = tH / 2 + 1.25, rx = total / 2 + .62, rz = .78, cz = -.62;
  const bm = new THREE.Mesh(G.unit, M.skin); bm.scale.set(rx, ry, rz); bm.position.set(0, cy, cz); body.add(bm);
  const sh1 = new THREE.Mesh(G.unit, M.shell); sh1.scale.set(rx * 1.1, ry * 1.1, rz * 1.3); sh1.position.copy(bm.position); body.add(sh1);
  const sh2 = new THREE.Mesh(G.unit, M.shell2); sh2.scale.set(rx * 1.28, ry * 1.26, rz * 1.6); sh2.position.copy(bm.position); body.add(sh2);
  const surf = (nx, ny) => { const x = nx * rx, y = cy + ny * ry, z = cz + rz * Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)); return { p: new THREE.Vector3(x, y, z), n: new THREE.Vector3(x / (rx * rx), (y - cy) / (ry * ry), (z - cz) / (rz * rz)).normalize() }; };
  const anims = [], eyes = [], pupils = [], pivots = [];
  /* 3) 눈·입 (몸통 윗부분) */
  for (const d of [-1, 1]) {
    const s = surf(d * .3, .56), e = new THREE.Group(), w = new THREE.Mesh(G.eye, eyeW), p = new THREE.Mesh(G.pupil, eyeB), sp = new THREE.Mesh(G.shine, eyeW);
    w.scale.set(1.25, 1.25, .8); p.scale.setScalar(1.25); p.position.z = .1; sp.position.set(.04, .05, .17); e.add(w, p, sp);
    e.position.copy(s.p).addScaledVector(s.n, .02); e.quaternion.setFromUnitVectors(FWD, s.n); body.add(e); eyes.push(e); pupils.push(p);
  }
  { const s = surf(0, .34), mo = new THREE.Mesh(G.mouth, eyeB); mo.rotation.z = Math.PI; mo.position.copy(s.p).addScaledVector(s.n, .03); mo.quaternion.premultiply(new THREE.Quaternion().setFromUnitVectors(FWD, s.n)); body.add(mo); }
  /* 4) 귀 — 철자마다 랜덤 */
  const earType = Math.floor(rnd() * 4), earMat = earType === 3 ? M.part : M.skin;
  for (const d of [-1, 1]) {
    const s = surf(d * .56, .78), dir = s.n.clone().add(new THREE.Vector3(d * .55, .35, 0)).normalize();
    const pv = new THREE.Group(); pv.position.copy(s.p).addScaledVector(s.n, -.06); pv.quaternion.setFromUnitVectors(UP, dir); pv.scale.setScalar(1.6);
    const wob = new THREE.Group(); pv.add(wob); let mesh;
    if (earType === 0) { mesh = new THREE.Mesh(G.ear, earMat); mesh.position.y = .22; const inn = new THREE.Mesh(G.ear, M.inner); inn.scale.set(.55, .7, .5); inn.position.set(0, .18, .09); wob.add(inn); }
    else if (earType === 1) { mesh = new THREE.Mesh(G.earRound, earMat); mesh.position.y = .1; mesh.scale.set(1, 1, .6); const inn = new THREE.Mesh(G.earRound, M.inner); inn.scale.set(.6, .6, .4); inn.position.set(0, .1, .08); wob.add(inn); }
    else if (earType === 2) { mesh = new THREE.Mesh(G.earLong, earMat); mesh.position.y = .35; mesh.scale.z = .6; }
    else { mesh = new THREE.Mesh(G.cone, earMat); mesh.position.y = .18; mesh.scale.set(1.2, 1.3, 1.2); }
    wob.add(mesh); body.add(pv); pivots.push({ wob, d });
  }
  /* 5) 발 */
  const footType = Math.floor(rnd() * 2), bottom = cy - ry - .08;
  for (const d of [-1, 1]) {
    const f = new THREE.Mesh(G.foot, M.part); f.scale.set(2.1, 1.1, 2.3); f.position.set(d * rx * .44, bottom + .1, cz + rz * .55); body.add(f);
    if (footType === 1) for (let k = -1; k <= 1; k++) { const t = new THREE.Mesh(G.claw, M.part); t.rotation.x = Math.PI / 2; t.position.set(d * rx * .44 + k * .1, bottom + .07, cz + rz * .55 + .26); body.add(t); }
  }
  /* 6) 손 (흔들림) */
  const handType = Math.floor(rnd() * 2), hands = [];
  for (const d of [-1, 1]) {
    const sh = new THREE.Group(); sh.scale.setScalar(1.6); sh.position.set(d * rx * .93, cy - .12 * ry, cz + .32);
    const arm = new THREE.Mesh(G.arm, M.part); arm.position.set(d * .2, -.12, 0); arm.rotation.z = d * -1.15; sh.add(arm);
    const hd = new THREE.Mesh(G.foot, M.part); hd.position.set(d * .38, -.3, 0); sh.add(hd);
    if (handType === 1) for (let k = -1; k <= 1; k++) { const c = new THREE.Mesh(G.claw, M.part); c.position.set(d * .43 + k * .03, -.4 + Math.abs(k) * .03, 0); c.rotation.z = Math.PI + k * .4; sh.add(c); }
    body.add(sh); hands.push({ sh, d });
  }
  /* 7) 추가 부위 두 가지 (꼬리·날개·더듬이·등가시·볼) */
  const all = ['tail', 'wings', 'antenna', 'spikes', 'cheeks'], ex = [];
  while (ex.length < 2) { const k = all[Math.floor(rnd() * all.length)]; if (!ex.includes(k)) ex.push(k); }
  const flap = [];
  if (ex.includes('tail')) { const tail = new THREE.Group(); tail.position.set(rx * .78, cy - ry * .35, cz - rz * .35); let r = .17; for (let i = 0; i < 5; i++) { const s = new THREE.Mesh(G.ball, i === 4 ? M.part : M.skin); s.scale.setScalar(r / .08); s.position.set(i * .2, i * .1 + Math.sin(i) * .05, 0); tail.add(s); r *= .86; } body.add(tail); anims.push(t => { tail.rotation.z = Math.sin(t * 4) * .3; }); }
  if (ex.includes('wings')) for (const d of [-1, 1]) { const w = new THREE.Mesh(G.wing, M.part); w.scale.set(1.5, 1.4, .25); w.position.set(d * .42, .22, 0); w.rotation.z = -d * 1.0; const wg = new THREE.Group(); wg.position.set(d * rx * .62, cy + ry * .1, cz - rz * .55); wg.add(w); body.add(wg); flap.push({ wg, d }); }
  if (ex.includes('antenna')) { const r = new THREE.Mesh(G.rod, M.part), bl = new THREE.Mesh(G.ball, new THREE.MeshBasicMaterial({ color: 0xffffff })); r.position.set(0, cy + ry + .1, cz + .08); bl.position.set(0, cy + ry + .36, cz + .08); const gl = new THREE.Sprite(M.glow); gl.scale.set(.9, .9, 1); gl.position.copy(bl.position); body.add(r, bl, gl); anims.push(t => { bl.scale.setScalar(1.2 + Math.sin(t * 5) * .35); gl.material.opacity = .5; }); }
  if (ex.includes('spikes')) for (let i = -2; i <= 2; i++) { const nx = i * .2, yy = cy + ry * Math.sqrt(Math.max(0, 1 - nx * nx)) - .06, c = new THREE.Mesh(G.spike, M.part); c.position.set(nx * rx, yy, cz - .05); c.rotation.z = -nx * .9; c.scale.setScalar(1.3 - Math.abs(i) * .15); body.add(c); }
  if (ex.includes('cheeks')) for (const d of [-1, 1]) { const s = surf(d * .62, .3), c = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xff8fb0, transparent: true, opacity: .75, blending: THREE.AdditiveBlending, depthWrite: false })); c.position.copy(s.p).addScaledVector(s.n, .1); c.scale.set(.5, .38, 1); body.add(c); }
  /* 8) 왕관·후광·링·반짝이 */
  let crown; if (m.phrase) { crown = new THREE.Group(); for (let i = 0; i < 5; i++) { const c = new THREE.Mesh(G.cone, new THREE.MeshStandardMaterial({ color: 0xffd84a, emissive: 0xffa800, emissiveIntensity: .9 })); const a = i / 5 * Math.PI * 2; c.position.set(Math.cos(a) * .3, 0, Math.sin(a) * .3); crown.add(c); } crown.position.set(0, cy + ry + .55, cz + .1); body.add(crown); }
  const spr = new THREE.Sprite(M.glow); spr.scale.set(rx * 4.2, ry * 3.6, 1); spr.position.set(0, cy, cz - .7); body.add(spr);
  let ring; if (rar > 0) { ring = new THREE.Mesh(new THREE.TorusGeometry(rx + .5, .035, 8, 56), new THREE.MeshBasicMaterial({ color: RC[rar], transparent: true, opacity: .9 })); ring.rotation.x = Math.PI / 2; ring.position.y = bottom + .04; body.add(ring); }
  const sp = []; for (let i = 0; i < 16; i++) sp.push((rnd() - .5) * (rx * 2.8), cy + (rnd() - .4) * ry * 2.6, cz + (rnd() - .3) * 1.8);
  const spg = new THREE.BufferGeometry(); spg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  const sparks = new THREE.Points(spg, new THREE.PointsMaterial({ color: new THREE.Color(PC[pos]).lerp(WHITE, .6), size: .14, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false, map: glowTex() })); body.add(sparks);
  body.position.y = -bottom;
  const out = {
    group: g, width: rx * 2 + .8, top: cy + ry + .75 - bottom, L, pupils,
    update(t) {
      L.forEach((l, i) => { l.g.position.y = l.by + Math.sin(t * 2.4 + i * .7) * .03; });
      bm.scale.set(rx, ry * (1 + Math.sin(t * 2.6) * .018), rz);
      const b = ((t * .9 + (h % 7)) % 3.4) < .12 ? .1 : 1; eyes.forEach(e => e.scale.y = b);
      pupils.forEach((p, i) => { p.position.x = Math.sin(t * .9 + i * 2) * .035; });
      pivots.forEach(({ wob, d }, i) => { wob.rotation.z = Math.sin(t * 3 + i * 2) * .12 * d; });
      hands.forEach(({ sh, d }, i) => { sh.rotation.z = d * Math.sin(t * 3 + i * 2.2) * .35; });
      flap.forEach(({ wg, d }) => { wg.rotation.y = d * (.15 + Math.sin(t * 6) * .35); });
      anims.forEach(f => f(t)); if (crown) crown.rotation.y = t * 1.2; if (ring) ring.rotation.z = t * .8;
      sparks.rotation.y = t * .5; sparks.position.y = Math.sin(t * 1.5) * .08; sh1.material.opacity = (.2 + rar * .03) * (.85 + Math.sin(t * 2) * .15);
    }
  };
  out.update(.4); return out;
}
function fit(mon, W, min = .3, max = 1.25) { const s = clamp(W / mon.width, min, max); mon.group.scale.setScalar(s); mon.s = s; mon.h = mon.top * s; return mon; }
function lights(scene, col) {
  scene.add(new THREE.AmbientLight(0xffffff, .75)); const d = new THREE.DirectionalLight(0xffffff, 1.5); d.position.set(2, 5, 6); scene.add(d);
  const p = new THREE.PointLight(col || 0x9a7cff, 28, 14, 2); p.position.set(0, 3, 3); scene.add(p); return p;
}

/* ---------- 카드용 스냅샷 ---------- */
let TR, TS, TC; const thumbs = {};
function thumbInit() {
  TR = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); TR.setSize(176, 176); TR.setClearColor(0, 0);
  TS = new THREE.Scene(); lights(TS); TC = new THREE.PerspectiveCamera(30, 1, .1, 50); TC.position.set(0, 1.2, 7.6); TC.lookAt(0, .95, 0);
}
export function thumb(m) {
  const k = m.pos + '|' + m.w + '|' + (m.rar || 0); if (thumbs[k]) return thumbs[k];
  if (!TR) thumbInit();
  const mon = fit(build(m), 3.1, .3, 1.2); mon.group.rotation.y = -.28; mon.group.position.y = .2; TS.add(mon.group);
  TR.render(TS, TC); const url = TR.domElement.toDataURL('image/png'); TS.remove(mon.group);
  return thumbs[k] = url;
}

/* ---------- 실시간 3D 화면 ---------- */
let R, canvas, base = null, over = null, speed = 1, hud;
const anims = []; const clock = { last: 0 };
function liveInit() {
  canvas = document.getElementById('stage'); hud = document.getElementById('hud');
  R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); R.setClearColor(0, 0);
  const rs = () => { R.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); R.setSize(innerWidth, innerHeight, false); };
  rs(); addEventListener('resize', rs); requestAnimationFrame(frame);
}
function tween(dur, fn) { return new Promise(res => anims.push({ t0: performance.now(), dur, fn, res })); }
function mkSpace(bg) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(bg); scene.fog = new THREE.Fog(bg, 18, 40);
  const pts = []; for (let i = 0; i < 260; i++) pts.push((Math.random() - .5) * 60, Math.random() * 18 - 2, -Math.random() * 30 - 4);
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xcdbfff, size: .12, transparent: true, opacity: .8 })); scene.add(stars);
  return { scene, stars };
}
function platform(r, y, col) {
  const g = new THREE.Group();
  const top = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.05, .5, 48), new THREE.MeshStandardMaterial({ color: 0x2a2150, roughness: .55, metalness: .4 })); top.position.y = y - .25; g.add(top);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r, .06, 8, 64), new THREE.MeshBasicMaterial({ color: col || 0x9a7cff })); ring.rotation.x = Math.PI / 2; ring.position.y = y; g.add(ring);
  return g;
}

function worldScene() {
  const { scene, stars } = mkSpace(0x1a1238), cam = new THREE.PerspectiveCamera(42, 1, .1, 80); lights(scene);
  scene.add(platform(7, 0)); const grp = new THREE.Group(); scene.add(grp);
  return { scene, cam, stars, grp, mons: [], sig: '' };
}
const SLOTS = [[[0, 1.6]], [[-1.9, 1.4], [1.9, 1.4]], [[-3, 1.2], [0, 1.7], [3, 1.2]]];
function slotPos(n) {
  const front = n <= 3 ? SLOTS[Math.max(0, n - 1)] : SLOTS[2], backN = Math.max(0, n - 3);
  const back = backN === 1 ? [[0, -2.4]] : backN === 2 ? [[-1.7, -2.2], [1.7, -2.2]] : backN === 3 ? [[-3, -2], [0, -3], [3, -2]] : [];
  return [...front, ...back];
}
let world;
let lastRect = null, pickCb = null;
export const stage = {
  speed: v => { speed = v; },
  /* 왕국: 군대 몬스터가 서 있는 3D 섬 */
  home(list, el, clip, onTap) {
    if (!R) liveInit(); if (!world) world = worldScene();
    const sig = list.map(m => m.id + ':' + m.rar).join(',');
    if (sig !== world.sig) {
      world.sig = sig; world.mons.forEach(o => world.grp.remove(o.mon.group)); world.mons = [];
      const ps = slotPos(list.length);
      list.forEach((m, i) => { const mon = fit(build(m), list.length > 3 ? 2.2 : 2.6, .4, 1.1); mon.group.position.set(ps[i][0], 0, ps[i][1]); mon.group.userData.mid = m.id; world.grp.add(mon.group); world.mons.push({ mon, id: m.id, ph: i * 1.3 }); });
    }
    base = { kind: 'home', w: world, el, clip }; pickCb = onTap; if (el) el.onclick = e => pickWorld(e);
  },
  off() { base = null; },
  /* 상세·부화·합체: 한 마리를 크게 */
  view(m, el, clip) {
    if (!m) { if (over && over.kind === 'view') over = null; return; }
    if (!R) liveInit();
    const { scene, stars } = mkSpace(0x1a1238), cam = new THREE.PerspectiveCamera(36, 1, .1, 60); lights(scene, PC[m.pos]);
    const d = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.4, .3, 40), new THREE.MeshStandardMaterial({ color: 0x2a2150, roughness: .5, metalness: .4 })); d.position.y = -.15; scene.add(d);
    const rg = new THREE.Mesh(new THREE.TorusGeometry(2.3, .05, 8, 56), new THREE.MeshBasicMaterial({ color: PC[m.pos] })); rg.rotation.x = Math.PI / 2; scene.add(rg);
    const mon = fit(build(m), 4.2, .5, 1.6); scene.add(mon.group); cam.position.set(0, mon.h * .45 + .8, 8.2); cam.lookAt(0, mon.h * .42, 0);
    over = { kind: 'view', scene, cam, stars, mon, el, clip, t0: performance.now() };
  },
  /* 전투 */
  battle(el, me, en, onDone) {
    if (!R) liveInit();
    const { scene, stars } = mkSpace(0x140d2c), cam = new THREE.PerspectiveCamera(46, 1, .1, 80); lights(scene, 0xff8aa0);
    const fl = new THREE.Mesh(new THREE.CylinderGeometry(9, 9.4, .4, 56), new THREE.MeshStandardMaterial({ color: 0x241a45, roughness: .6, metalness: .35 })); fl.position.y = -.2; scene.add(fl);
    const grid = new THREE.GridHelper(18, 18, 0x6a55c8, 0x3a2f78); grid.position.y = .01; scene.add(grid);
    for (const [z, c] of [[1.8, 0x4ade80], [-3.8, 0xff5a6e]]) { const r = new THREE.Mesh(new THREE.TorusGeometry(5.3, .06, 8, 64), new THREE.MeshBasicMaterial({ color: c })); r.rotation.x = Math.PI / 2; r.scale.y = .42; r.position.set(0, .03, z); scene.add(r); }
    hud.innerHTML = ''; const actors = {};
    const place = (list, side) => list.forEach((f, k) => {
      const per = Math.ceil(list.length / (list.length > 3 ? 2 : 1)), row = k >= per ? 1 : 0, inRow = row ? list.length - per : Math.min(per, list.length), col = row ? k - per : k;
      const x = (col - (inRow - 1) / 2) * 3.3, z = side === 0 ? 3.4 - row * 2.7 : -2.6 - row * 2.7;
      const mon = fit(build(f.m, true), 2.6, .45, 1.1); mon.group.position.set(x, 0, z); mon.group.userData.pos = f.m.pos; scene.add(mon.group);
      const lbl = document.createElement('div'); lbl.className = 'lbl ' + (side ? 'foe' : 'me'); lbl.innerHTML = `<b>${f.m.w}</b><div class="bar hp"><i style="width:100%"></i></div>`; hud.appendChild(lbl);
      actors[side + '-' + k] = { mon, base: mon.group.position.clone(), lbl, hp: f.hp, max: f.max, dead: false, side, sx: 0, sy: 0, ph: k };
    });
    place(me, 0); place(en, 1);
    cam.position.set(0, 10.5, 13.5); cam.lookAt(0, 0, -.8);
    const B = { kind: 'battle', scene, cam, stars, actors, el, clip: null, cheer: -1 };
    over = B;
    const pop = (a, txt, cls) => { const s = document.createElement('span'); s.className = 'pop ' + (cls || ''); s.textContent = txt; s.style.left = a.sx + 'px'; s.style.top = (a.sy - 10) + 'px'; hud.appendChild(s); setTimeout(() => s.remove(), 900); };
    const burst = (a, col) => { const ps = []; for (let i = 0; i < 9; i++) { const s = new THREE.Mesh(G.spark, new THREE.MeshBasicMaterial({ color: col, transparent: true })); s.position.copy(a.mon.group.position).add(new THREE.Vector3(0, a.mon.h * .5, .3)); s.userData.v = new THREE.Vector3((Math.random() - .5) * 4, Math.random() * 3 + 1, (Math.random() - .3) * 3); scene.add(s); ps.push(s); }
      tween(520 / speed, p => { ps.forEach(s => { s.position.addScaledVector(s.userData.v, .016); s.material.opacity = 1 - p; s.scale.setScalar(1 + p); }); if (p >= 1) ps.forEach(s => scene.remove(s)); }); };
    B.attack = async (fk, tk, dmg, crit, adv, hpAfter) => {
      const A = actors[fk], T = actors[tk]; if (!A || !T) return;
      const to = T.base.clone().lerp(A.base, .38); let hit = false;
      await tween(420 / speed, p => {
        const q = p < .5 ? ease(p * 2) : ease(1 - (p - .5) * 2); A.mon.group.position.lerpVectors(A.base, to, q); A.mon.group.rotation.x = -.25 * Math.sin(p * Math.PI);
        if (p > .45 && !hit) { hit = true; T.hp = hpAfter; T.lbl.querySelector('i').style.width = (hpAfter / T.max * 100) + '%'; pop(T, '-' + dmg + (crit ? '!' : ''), crit ? 'crit' : adv > 1 ? 'good' : adv < 1 ? 'weak' : ''); burst(T, PC[T.mon.group.userData.pos || 'v']); tween(260 / speed, pp => { T.mon.group.position.x = T.base.x + Math.sin(pp * 30) * .22 * (1 - pp); }); }
      });
      A.mon.group.position.copy(A.base); A.mon.group.rotation.x = 0;
      if (hpAfter <= 0 && !T.dead) { T.dead = true; T.lbl.style.opacity = .25; await tween(420 / speed, p => { T.mon.group.rotation.z = 1.35 * p; T.mon.group.position.y = -.35 * p; T.mon.group.scale.setScalar(T.mon.s * (1 - .35 * p)); }); }
    };
    B.cheer = side => { B.cheerSide = side; };
    B.dispose = () => { if (over === B) over = null; hud.innerHTML = ''; };
    return B;
  }
};
function pickWorld(e) {
  if (!world || !lastRect || !pickCb) return;
  const r = lastRect, v = new THREE.Vector2(((e.clientX - r.x) / r.w) * 2 - 1, -((e.clientY - r.top) / r.h) * 2 + 1);
  const rc = new THREE.Raycaster(); rc.setFromCamera(v, world.cam);
  const hits = rc.intersectObjects(world.mons.map(o => o.mon.group), true);
  if (hits.length) { let o = hits[0].object; while (o && o.userData.mid == null) o = o.parent; if (o) pickCb(o.userData.mid); }
}

const proj = new THREE.Vector3();
function frame(ts) {
  requestAnimationFrame(frame);
  const now = performance.now(), t = ts / 1000;
  for (let i = anims.length - 1; i >= 0; i--) { const a = anims[i], p = Math.min(1, (now - a.t0) / a.dur); a.fn(p); if (p >= 1) { anims.splice(i, 1); a.res(); } }
  R.setScissorTest(false); R.setClearColor(0x000000, 0); R.setViewport(0, 0, innerWidth, innerHeight); R.clear();
  if (over && over.kind === 'view' && (!(over.el && over.el.isConnected) || document.getElementById('modal').hidden)) over = null;
  const act = over || base; if (!act) return;
  if (!over && !document.getElementById('modal').hidden) return;
  const el = act.kind === 'home' ? act.el : act.el; if (!el || !el.isConnected) return;
  let r = el.getBoundingClientRect(), x0 = r.left, y0 = r.top, x1 = r.right, y1 = r.bottom;
  const cl = act.clip && act.clip.isConnected ? act.clip.getBoundingClientRect() : null;
  if (cl) { x0 = Math.max(x0, cl.left); y0 = Math.max(y0, cl.top); x1 = Math.min(x1, cl.right); y1 = Math.min(y1, cl.bottom); }
  const w = x1 - x0, h = y1 - y0; if (w < 4 || h < 4) return;
  // 카메라는 요소 전체 크기 기준으로 계산하고, 보이는 부분만 잘라서 그린다
  const fw = r.width, fh = r.height; lastRect = { x: r.left, top: r.top, w: fw, h: fh };
  const cam = act.kind === 'home' ? act.w.cam : act.cam, scene = act.kind === 'home' ? act.w.scene : act.scene;
  cam.aspect = fw / fh; cam.updateProjectionMatrix();
  if (act.kind === 'home') {
    const W = act.w; cam.position.set(Math.sin(t * .25) * 1.2, 3.2, 11.8); cam.lookAt(0, 1.5, -.4);
    W.mons.forEach(o => { o.mon.update(t + o.ph); o.mon.group.position.y = Math.abs(Math.sin(t * 1.6 + o.ph)) * .12; o.mon.group.rotation.y = Math.sin(t * .5 + o.ph) * .18; }); W.stars.rotation.y = t * .01;
  } else if (act.kind === 'view') {
    act.mon.update(t); act.mon.group.rotation.y = Math.sin(t * .8) * .45; act.mon.group.position.y = Math.sin(t * 1.5) * .08;
  } else {
    act.stars.rotation.y = t * .01;
    for (const k in act.actors) { const a = act.actors[k]; if (!a.dead) a.mon.update(t + a.ph); if (act.cheerSide === a.side && !a.dead) a.mon.group.position.y = Math.abs(Math.sin(t * 4 + a.ph)) * .5;
      proj.copy(a.mon.group.position); proj.y += (a.mon.h || 1.2) + .35; proj.project(cam); a.sx = r.left + (proj.x * .5 + .5) * fw; a.sy = r.top + (-proj.y * .5 + .5) * fh; a.lbl.style.transform = `translate(${a.sx}px,${a.sy}px) translate(-50%,-100%)`; }
  }
  // 요소의 일부만 보일 때: 전체 요소 크기의 뷰포트를 만들고 보이는 영역만 scissor
  R.setViewport(r.left, innerHeight - r.bottom, fw, fh); R.setScissor(x0, innerHeight - y1, w, h); R.setScissorTest(true);
  R.render(scene, cam);
}
