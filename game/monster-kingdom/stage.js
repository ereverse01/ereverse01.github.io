/* 워드몬 킹덤 — 3D 무대
   · 몬스터 모양은 mon.js (품사별 생물 + 배의 철자판). 여기서는 희귀도 고리·합체 왕관만 덧붙인다.
   · thumb(m): 카드용 3D 스냅샷 이미지 / stage: 왕국·상세·전투 3D 화면 */
import * as THREE from 'three';
import { loadMon, buildMon, pickKind } from './mon.js';
import { makeMap } from './castle3d.js';

const PC = { v: 0xff4d5e, n: 0x3d9bff, a: 0x2ee67f, d: 0xffc22e, p: 0xc277ff };
const RC = [0, 0x5aa9ff, 0xc084fc, 0xffc83d];
const WHITE = new THREE.Color(1, 1, 1);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = p => p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;

export async function loadAssets() {
  await loadMon('./');
}
const G = {
  eye: new THREE.SphereGeometry(.15, 16, 12), pupil: new THREE.SphereGeometry(.078, 12, 10), shine: new THREE.SphereGeometry(.026, 8, 6),
  foot: new THREE.SphereGeometry(.13, 12, 8), leg: new THREE.CylinderGeometry(.035, .035, 1, 6), arm: new THREE.CapsuleGeometry(.055, .26, 4, 8),
  cone: new THREE.ConeGeometry(.09, .34, 8), spike: new THREE.ConeGeometry(.055, .2, 6), ball: new THREE.SphereGeometry(.08, 10, 8), rod: new THREE.CylinderGeometry(.018, .018, .4, 6),
  wing: new THREE.ConeGeometry(.17, .6, 3), spark: new THREE.SphereGeometry(.05, 6, 5), unit: new THREE.SphereGeometry(1, 36, 24), ear: new THREE.ConeGeometry(.2, .55, 10), earRound: new THREE.SphereGeometry(.24, 14, 10), earLong: new THREE.CapsuleGeometry(.12, .5, 4, 10), claw: new THREE.ConeGeometry(.035, .13, 6), mouth: new THREE.TorusGeometry(.11, .028, 6, 14, Math.PI)
};

/* ---------- 몬스터 만들기 ---------- */
function build(m, unique) {
  let pos = m.pos, kind = null;
  if (m.phrase) { /* 합체 표현: 첫 재료 단어의 생물 모양 + 왕관 */
    const WL = typeof W !== 'undefined' ? W : {}, src = (m.parts || []).map(w => [w, ['v', 'n', 'a', 'd'].find(p => (WL[p] || []).some(x => x[0] === w))]).find(x => x[1]);
    if (src) { pos = src[1]; kind = pickKind(src[0], pos); } }
  const t = buildMon(m.w, pos, { kind }), g = new THREE.Group(); g.add(t.group);
  const rar = m.rar || 0, Wd = t.width; let top = t.height;
  /* 희귀도 고리 */
  let ring; if (rar > 0) { ring = new THREE.Mesh(new THREE.TorusGeometry(Wd * .42 + .2, .04, 8, 56), new THREE.MeshBasicMaterial({ color: RC[rar], transparent: true, opacity: .9 })); ring.rotation.x = Math.PI / 2; ring.position.y = .05; g.add(ring); }
  /* 합체 표현은 왕관 */
  let crown; if (m.phrase) { crown = new THREE.Group(); const cm = new THREE.MeshStandardMaterial({ color: 0xffd84a, emissive: 0xa06800, emissiveIntensity: .5, roughness: .3, metalness: .4 });
    const bandG = new THREE.CylinderGeometry(.32, .3, .16, 24, 1, true); const band = new THREE.Mesh(bandG, cm); band.material.side = THREE.DoubleSide; crown.add(band);
    for (let i = 0; i < 5; i++) { const c = new THREE.Mesh(G.cone, cm); const a = i / 5 * Math.PI * 2; c.position.set(Math.cos(a) * .3, .18, Math.sin(a) * .3); c.scale.setScalar(.8); crown.add(c); }
    crown.position.y = top + .12; g.add(crown); top += .45; }
  const out = { group: g, width: Wd, top, kind: t.kind,
    update(tt) { t.update(tt); if (crown) crown.rotation.y = tt * 1.2; if (ring) ring.rotation.z = tt * .8; } };
  out.update(.4); return out;
}
function fit(mon, W, min = .3, max = 1.25, H = W * 1.2) { const s = clamp(Math.min(W / mon.width, H / mon.top), min, max); mon.group.scale.setScalar(s); mon.s = s; mon.h = mon.top * s; return mon; }
function lights(scene, col) {
  scene.add(new THREE.HemisphereLight(0xffffff, 0x6a5bb0, 1.0)); const d = new THREE.DirectionalLight(0xffffff, 1.3); d.position.set(2, 5, 6); scene.add(d);
  const f = new THREE.DirectionalLight(0xffffff, .5); f.position.set(-4, 2, 3); scene.add(f);
  const p = new THREE.PointLight(col || 0x9a7cff, 6, 14, 2); p.position.set(0, 3, 3); scene.add(p); return p;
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
  const mon = fit(build(m), 3.3, .3, 1.5, 3.3); mon.group.rotation.y = -.28; TC.position.set(0, mon.h * .5 + .5, 7.6); TC.lookAt(0, mon.h * .5, 0); TS.add(mon.group);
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
let world, mapW;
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
      list.forEach((m, i) => { const mon = fit(build(m), list.length > 3 ? 2.2 : 2.6, .4, 1.1, list.length > 3 ? 2.1 : 2.5); mon.group.position.set(ps[i][0], 0, ps[i][1]); mon.group.userData.mid = m.id; world.grp.add(mon.group); world.mons.push({ mon, id: m.id, ph: i * 1.3 }); });
    }
    base = { kind: 'home', w: world, el, clip }; pickCb = onTap; if (el) el.onclick = e => pickWorld(e);
  },
  off() { base = null; },
  /* 전투 지도: 3D 지형 위 지점들. 지점을 누르면 onPick(k) */
  map(el, clip, data, onPick) {
    if (!R) liveInit(); if (!mapW) mapW = makeMap(build, fit);
    let mh = document.getElementById('maphud'); if (!mh) { mh = document.createElement('div'); mh.id = 'maphud'; document.body.appendChild(mh); }
    mapW.set(data, mh); if (data.sel != null) mapW.select(data.sel);
    mapW.el = el;
    base = { kind: 'map', M: mapW, el, clip };
    let sx = 0, sy = 0, drag = false, down = false;
    el.onpointerdown = e => { down = true; drag = false; sx = e.clientX; sy = e.clientY; mapW.drag(0, 0, true); try { el.setPointerCapture(e.pointerId); } catch (x) {} };
    el.onpointermove = e => { if (!down) return; const dx = e.clientX - sx, dy = e.clientY - sy; if (Math.abs(dy) + Math.abs(dx) > 8) drag = true; if (drag) mapW.drag(dx, dy); };
    el.onpointerup = e => { if (!down) return; down = false; if (drag) return; const r = el.getBoundingClientRect(); const k = mapW.pick(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)); if (k >= 0 && onPick) onPick(k); };
    el.onpointercancel = () => { down = false; };
  },
  mapSelect(k) { if (mapW) mapW.select(k); },
  mapWalk(k) { return mapW ? mapW.walk(k, tween) : Promise.resolve(); },
  /* 상세·부화·합체: 한 마리를 크게 */
  view(m, el, clip) {
    if (!m) { if (over && over.kind === 'view') over = null; return; }
    if (!R) liveInit();
    const { scene, stars } = mkSpace(0x1a1238), cam = new THREE.PerspectiveCamera(36, 1, .1, 60); lights(scene, PC[m.pos]);
    const d = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.4, .3, 40), new THREE.MeshStandardMaterial({ color: 0x2a2150, roughness: .5, metalness: .4 })); d.position.y = -.15; scene.add(d);
    const rg = new THREE.Mesh(new THREE.TorusGeometry(2.3, .05, 8, 56), new THREE.MeshBasicMaterial({ color: PC[m.pos] })); rg.rotation.x = Math.PI / 2; scene.add(rg);
    const mon = fit(build(m), 4.2, .5, 1.6, 3.5); scene.add(mon.group); cam.position.set(0, mon.h * .45 + .8, 8.2); cam.lookAt(0, mon.h * .42, 0);
    over = { kind: 'view', scene, cam, stars, mon, el, clip, t0: performance.now() };
  },
  /* 실시간 전투: 대장(가장 센 몬스터)은 사용자가 끌어서 움직이고, 나머지는 스스로 싸운다.
     opts.hit(f, t) → { dmg, crit, miss, a }  (규칙은 game.js가 정한다) */
  battle(el, me, en, opts = {}) {
    if (!R) liveInit();
    const TH = THEMES[opts.theme] || THEMES[1], { scene, stars } = mkSpace(TH.sky), cam = new THREE.PerspectiveCamera(50, 1, .1, 90); lights(scene, TH.light);
    scene.fog = new THREE.Fog(TH.sky, 30, 60); stars.visible = false;
    const LIM = 12, rng = srand(opts.seed || 7), obs = field(scene, TH, rng, LIM);
    hud.innerHTML = '';
    const units = [];
    /* 적 진지: 지도 곳곳에 흩어져 있다 */
    const spots = [[-8, -8], [3, -8.5], [8, -2], [-8, 0], [0, -6.8]];
    for (let i = spots.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [spots[i], spots[j]] = [spots[j], spots[i]]; }
    const nc = Math.min(spots.length, Math.max(1, Math.ceil(en.length / 2))), camps = spots.slice(0, nc).map(([x, z], k) => {
      const ring = new THREE.Mesh(new THREE.RingGeometry(2.6, 2.9, 40), new THREE.MeshBasicMaterial({ color: 0xff6a8a, transparent: true, opacity: .55, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2; ring.position.set(x, .04, z); scene.add(ring);
      const flag = new THREE.Group(), pole = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 2.2, 6), new THREE.MeshStandardMaterial({ color: 0x4a3a5a }));
      pole.position.y = 1.1; const cl = new THREE.Mesh(new THREE.PlaneGeometry(.8, .5), new THREE.MeshStandardMaterial({ color: 0xff5a7a, side: THREE.DoubleSide, emissive: 0x801030 })); cl.position.set(.42, 1.9, 0);
      flag.add(pole, cl); flag.position.set(x + 2.2, 0, z - 1.4); scene.add(flag);
      return { x, z, ring, flag, aggro: false, k };
    });
    const OB = obs.filter(o => o.r > 0);
    const mk = (f, side, k, n) => {
      let x, z, camp = null;
      if (side === 0) { x = (k - (n - 1) / 2) * 2; z = 9.5 + (k % 2) * 1.1; }
      else { camp = camps[k % nc]; const m = Math.floor(k / nc), a = m * 2.4 + camp.k; x = camp.x + Math.cos(a) * (m ? 1.6 : .2); z = camp.z + Math.sin(a) * (m ? 1.6 : .2); }
      const mon = fit(build(f.m, true), 2.2, .4, .9, 2), g = mon.group; g.position.set(x, 0, z); g.rotation.y = side ? 0 : Math.PI; scene.add(g);
      const lbl = document.createElement('div'); lbl.className = 'lbl ' + (side ? 'foe' : 'me'); hud.appendChild(lbl);
      const u = { f, mon, g, side, camp, hp: f.hp, max: f.max, dead: false, cd: .6 + Math.random() * .6, swing: 0, lbl, ph: k * 1.3 };
      lbl.innerHTML = `<b>${f.m.w}</b><div class="bar hp"><i style="width:100%"></i></div>`; units.push(u); return u;
    };
    me.forEach((f, k) => mk(f, 0, k, me.length)); en.forEach((f, k) => mk(f, 1, k, en.length));
    /* 대장: 무기 + 표시 */
    const L = units.filter(u => u.side === 0)[opts.leader ?? 0];
    if (L) {
      L.leader = true; L.lbl.classList.add('lead'); L.lbl.innerHTML = `<b>👑 ${L.f.m.w}</b><div class="bar hp"><i style="width:100%"></i></div>`;
      const wpn = weapon(L.f.m.pos), pivot = new THREE.Group(); pivot.add(wpn);
      pivot.position.set(-(L.mon.width * .5 + .02), L.mon.top * .42, .15); pivot.scale.setScalar(1 / L.mon.s); L.mon.group.add(pivot); L.pivot = pivot;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(.95, .06, 8, 40), new THREE.MeshBasicMaterial({ color: 0x8ff0ff })); ring.rotation.x = Math.PI / 2; ring.position.y = .05; scene.add(ring); L.ring = ring;
    }
    const camT = new THREE.Vector3(), camO = new THREE.Vector3(0, 14, 12.5);
    const focus = () => L && !L.dead ? L.g.position : (units.find(u => u.side === 0 && !u.dead) || units[0]).g.position;
    camT.copy(focus()); camT.z = Math.min(camT.z, LIM - 6); cam.position.copy(camT).add(camO); cam.lookAt(camT);
    /* 보호막: 적은 진지마다 켜졌다 꺼졌다, 나는 빨간 캡슐을 먹으면 잠깐 켜진다 */
    const SH_ON = 3.4, SH_OFF = 3.2, MY_SH = 6;
    camps.forEach((c, i) => { c.off = (i * .5 + rng() * .4) % 1.2; c.sh = true; });
    units.forEach(u => { const h = u.mon.h || 1.6, cap = new THREE.Mesh(new THREE.CapsuleGeometry(.85, Math.max(.1, h - 1.3), 6, 14),
      new THREE.MeshStandardMaterial({ color: u.side ? 0xff3a5a : 0x5af0ff, emissive: u.side ? 0xff2040 : 0x30c0ff, emissiveIntensity: .7, transparent: true, opacity: .28, depthWrite: false }));
      cap.position.y = h / 2 + .05; cap.visible = false; scene.add(cap); u.shield = cap; });
    let myT = 0, gt = 0, blockT = 0; const trail = [];
    const pills = [], free = () => { for (let i = 0; i < 40; i++) { const x = (rng() - .5) * (LIM * 2 - 3), z = (rng() - .5) * (LIM * 2 - 3);
      if (OB.some(o => Math.hypot(o.x - x, o.z - z) < o.r + 1) || camps.some(c => Math.hypot(c.x - x, c.z - z) < 3.4)) continue; return [x, z]; } return [0, 0]; };
    const pillM = new THREE.MeshStandardMaterial({ color: 0xff3a5a, emissive: 0xff2a4a, emissiveIntensity: 1.1, roughness: .3 });
    for (let i = 0; i < 3; i++) { const g = new THREE.Group(), c = new THREE.Mesh(new THREE.CapsuleGeometry(.24, .5, 6, 12), pillM), w = new THREE.Mesh(new THREE.CapsuleGeometry(.245, .24, 6, 12), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .3 }));
      c.rotation.z = Math.PI / 2; w.rotation.z = Math.PI / 2; w.position.x = .2; g.add(c, w); const ring = new THREE.Mesh(new THREE.RingGeometry(.55, .7, 24), new THREE.MeshBasicMaterial({ color: 0xff5a7a, transparent: true, opacity: .6, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.y = -.65; g.add(ring);
      const [x, z] = i === 0 ? [clamp((L ? L.g.position.x : 0) + 4, -LIM + 1, LIM - 1), 3] : free(); g.position.set(x, .8, z); scene.add(g); pills.push({ g, wait: 0 }); }
    const panel = document.createElement('div'); panel.className = 'bshield'; hud.appendChild(panel);
    const go = document.createElement('div'); go.className = 'bgo'; go.textContent = '⚔️ 지금 공격!'; go.hidden = true; hud.appendChild(go);
    const pop = (u, txt, cls) => { if (u.off) return; const s = document.createElement('span'); s.className = 'pop ' + (cls || ''); s.textContent = txt; s.style.left = u.sx + 'px'; s.style.top = (u.sy - 10) + 'px'; hud.appendChild(s); setTimeout(() => s.remove(), 900); };
    const sparks = [];
    const burst = (u, col) => { for (let i = 0; i < 8; i++) { const s = new THREE.Mesh(G.spark, new THREE.MeshBasicMaterial({ color: col, transparent: true })); s.position.copy(u.g.position).add(new THREE.Vector3(0, u.mon.h * .5, 0)); s.userData.v = new THREE.Vector3((Math.random() - .5) * 5, Math.random() * 4 + 1, (Math.random() - .5) * 5); s.userData.t = 0; scene.add(s); sparks.push(s); } };
    /* 조이스틱 · 길잡이 화살표 · 작은 지도 */
    const joy = document.createElement('div'); joy.className = 'joy'; joy.innerHTML = '<i></i>'; joy.hidden = true; hud.appendChild(joy);
    const hint = document.createElement('div'); hint.className = 'bhint'; hint.textContent = '💊 빨간 캡슐을 먹으면 내 보호막 ON · 적 보호막이 꺼졌을 때만 공격돼요!'; hud.appendChild(hint);
    const arrow = document.createElement('div'); arrow.className = 'barrow'; arrow.innerHTML = '<i>➤</i><b></b>'; hud.appendChild(arrow);
    const mini = document.createElement('div'); mini.className = 'bmini'; mini.innerHTML = `<span class="tl">${TH.n}</span>`; hud.appendChild(mini);
    const dots = units.map(u => { const d = document.createElement('i'); d.className = u.leader ? 'L' : u.side ? 'e' : 'a'; mini.appendChild(d); return d; });
    let drag = null, idle = 0, auto = false, t0 = performance.now(), over2 = false, resolve;
    const done = new Promise(r => resolve = r);
    el.style.touchAction = 'none';
    el.onpointerdown = e => { if (over2) return; drag = { x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; idle = 0; try { el.setPointerCapture(e.pointerId); } catch (x) {} joy.hidden = false; joy.style.left = e.clientX + 'px'; joy.style.top = e.clientY + 'px'; hint.style.opacity = 0; };
    el.onpointermove = e => { if (!drag) return; drag.dx = e.clientX - drag.x; drag.dy = e.clientY - drag.y; const d = Math.hypot(drag.dx, drag.dy), k = Math.min(1, 46 / (d || 1)); joy.firstChild.style.transform = `translate(${drag.dx * k}px,${drag.dy * k}px)`; };
    el.onpointerup = el.onpointercancel = () => { drag = null; joy.hidden = true; joy.firstChild.style.transform = ''; };
    const alive = side => units.filter(u => u.side === side && !u.dead);
    const nearest = (u, list) => { let b = null, bd = 1e9; for (const o of list) { const d = u.g.position.distanceTo(o.g.position); if (d < bd) { bd = d; b = o; } } return [b, bd]; };
    const wake = c => { if (c.aggro) return; c.aggro = true; c.ring.material.color.set(0xff2a4a); c.ring.material.opacity = .9; const u = units.find(q => q.camp === c && !q.dead); if (u) pop(u, '❗ 발견!', 'crit'); };
    const canHit = (u, t) => u.side === 0 ? myT > 0 && !(t.camp && t.camp.sh) : true;
    const strike = (u, t) => {
      if (u.side === 1 && myT > 0) { u.cd = 1.2; u.swing = .001; if (blockT <= 0) { pop(t, '🛡️ 막음!', 'good'); blockT = .6; } return; }
      const r = opts.hit ? opts.hit(u.f, t.f) : { dmg: Math.max(1, Math.round(u.f.atk * .6)), crit: false, miss: false, a: 1 };
      u.swing = .001; if (t.camp) wake(t.camp);
      setTimeout(() => { if (t.dead || u.dead) return;
        if (r.miss) { pop(t, '회피!', 'weak'); return; }
        const dmg = Math.round(r.dmg * (u.leader ? 1.25 : 1)); t.hp = Math.max(0, t.hp - dmg); t.lbl.querySelector('i').style.width = (t.hp / t.max * 100) + '%';
        pop(t, '-' + dmg + (r.crit ? '!' : ''), r.crit ? 'crit' : r.a > 1 ? 'good' : r.a < 1 ? 'weak' : ''); burst(t, PC[t.f.m.pos] || 0xffffff);
        const push = t.g.position.clone().sub(u.g.position).setY(0).normalize().multiplyScalar(u.leader ? .7 : .35); t.g.position.add(push);
        if (t.hp <= 0) { t.dead = true; t.lbl.style.opacity = .25; t.deadT = 0;
          if (t.camp && !units.some(q => q.camp === t.camp && !q.dead)) { t.camp.ring.material.color.set(0x7df0a8); t.camp.flag.visible = false; pop(t, '🏳️ 구역 점령!', 'good'); } }
      }, 180 / speed);
      u.cd = Math.max(.55, 1.5 - (u.f.spd || 10) * .012) * (u.leader ? .8 : 1);
    };
    const B = { kind: 'battle', scene, cam, stars, el, clip: null, units, done };
    B.auto = v => { auto = v; };
    B.tick = (t, dtRaw, r, fw, fh) => {
      if (over2) units.forEach(u => { if (!u.dead) { u.mon.update(t + u.ph); if (u.side === B.winSide) u.g.position.y = Math.abs(Math.sin(t * 4 + u.ph)) * .45; } });
      const dt = over2 ? 0 : Math.min(.05, dtRaw) * speed;
      idle += dt; gt += dt; myT = Math.max(0, myT - dt); blockT -= dt;
      const A = alive(0), E = alive(1), lead = L && !L.dead ? L : A[0];
      camps.forEach(c => { const ph = (gt + c.off) % (SH_ON + SH_OFF); c.sh = ph < SH_ON; c.blink = c.sh && ph > SH_ON - .9; });
      if (lead) { const lp = lead.g.position, q = trail[trail.length - 1]; if (!q || Math.hypot(q.x - lp.x, q.z - lp.z) > .3) { trail.push(lp.clone()); if (trail.length > 80) trail.shift(); } }
      for (const pl of pills) { if (pl.wait > 0) { pl.wait -= dt; if (pl.wait <= 0) { const [x, z] = free(); pl.g.position.set(x, .8, z); pl.g.visible = true; } continue; }
        pl.g.rotation.y = t * 2; pl.g.position.y = .8 + Math.sin(t * 3) * .15;
        if (lead && Math.hypot(lead.g.position.x - pl.g.position.x, lead.g.position.z - pl.g.position.z) < 1.3) { myT = MY_SH; pl.g.visible = false; pl.wait = 4.5; pop(lead, '💊 보호막 ON!', 'good'); burst(lead, 0x5af0ff); } }
      for (const u of units) {
        if (u.dead) { if (u.deadT != null && u.deadT < 1) { u.deadT += dt * 2; u.g.rotation.z = 1.35 * Math.min(1, u.deadT); u.g.position.y = -.3 * Math.min(1, u.deadT); } continue; }
        u.mon.update(t + u.ph); u.cd -= dt;
        const foes = u.side ? A : E; if (!foes.length) continue;
        const [tg, d] = nearest(u, foes), range = u.leader ? 2.1 : 1.7, sp = (1.6 + (u.f.spd || 10) * .03) * (u.leader ? 1.35 : 1);
        let mx = 0, mz = 0, goal = null;
        if (u.side === 1) {                         // 적: 가까이 오면 깨어나 덤빈다
          if (!u.camp.aggro && d < 6.5) wake(u.camp);
          if (u.camp.aggro) { if (d > range * .9) goal = tg.g.position; }
          else { u.g.rotation.y += dt * .6; }
        } else if (u.leader && drag && Math.hypot(drag.dx, drag.dy) > 8) { const l = Math.hypot(drag.dx, drag.dy); mx = drag.dx / l; mz = drag.dy / l; idle = 0; }
        else if (u.leader) { if (auto || idle > 2.5) {          // 자동 대장: 보호막 없으면 캡슐부터, 있으면 보호막 꺼진 적에게
          if (myT <= .4) { let bp = null, bd = 1e9; for (const pl of pills) if (pl.g.visible) { const dd = u.g.position.distanceTo(pl.g.position); if (dd < bd) { bd = dd; bp = pl; } } if (bp) goal = bp.g.position.clone().setY(0); }
          else { const open = foes.filter(f => !(f.camp && f.camp.sh)); const [t2, d2] = open.length ? nearest(u, open) : [tg, d]; if (d2 > range * .9) goal = t2.g.position; } } }
        else {                                       // 아군 병사: 대장이 지나간 길을 따라간다. 공격할 수 있을 때만 가까운 적에게
          const k = A.filter(q => q !== lead).indexOf(u), leash = lead ? u.g.position.distanceTo(lead.g.position) : 0;
          if (canHit(u, tg) && d < 3.2 && leash < 5) { if (d > range * .9) goal = tg.g.position; }
          else if (lead && lead !== u) { const tp = trail[Math.max(0, trail.length - 1 - (k + 1) * 4)]; if (tp && Math.hypot(tp.x - u.g.position.x, tp.z - u.g.position.z) > .5) goal = tp; } }
        if (goal) { const v = goal.clone().sub(u.g.position).setY(0); if (v.lengthSq() > 1e-4) { v.normalize(); mx = v.x; mz = v.z; } }
        u.g.position.x = clamp(u.g.position.x + mx * sp * dt, -LIM, LIM); u.g.position.z = clamp(u.g.position.z + mz * sp * dt, -LIM, LIM);
        for (const o of OB) { const dx = u.g.position.x - o.x, dz = u.g.position.z - o.z, dd = Math.hypot(dx, dz), m = o.r + .55; if (dd < m && dd > 1e-4) { u.g.position.x = o.x + dx / dd * m; u.g.position.z = o.z + dz / dd * m; } }
        if (mx || mz) { u.g.rotation.y = Math.atan2(mx, mz); u.g.position.y = Math.abs(Math.sin(t * 10 + u.ph)) * .12; } else u.g.position.y = 0;
        if (d < range && u.cd <= 0 && (u.side === 0 ? canHit(u, tg) : u.camp.aggro)) { u.g.rotation.y = Math.atan2(tg.g.position.x - u.g.position.x, tg.g.position.z - u.g.position.z); strike(u, tg); }
        else if (u.side === 0 && d < range && u.cd <= 0) { u.cd = .9; if (blockT <= 0) { pop(tg, myT > 0 ? '🛡️ 적 보호막!' : '💊 캡슐 먼저!', 'weak'); blockT = .8; } }
        if (u.shield) { u.shield.position.x = u.g.position.x; u.shield.position.z = u.g.position.z; const on = !u.dead && (u.side ? u.camp.sh : myT > 0);
          u.shield.visible = on && !((u.side ? u.camp.blink : myT < 1.2) && Math.floor(t * 8) % 2); u.shield.rotation.y = t; }
        if (u.swing > 0) { u.swing += dt * 3.2; const p = Math.min(1, u.swing), q = Math.sin(p * Math.PI);
          if (u.pivot) u.pivot.rotation.x = 1.0 - 3.0 * q; u.g.rotation.x = (u.pivot ? .12 : .35) * q;
          if (p >= 1) { u.swing = 0; u.g.rotation.x = 0; if (u.pivot) u.pivot.rotation.x = 0; } }
        else if (u.pivot) u.pivot.rotation.x = -.3 + Math.sin(t * 3) * .08;
      }
      const al = units.filter(u => !u.dead);
      for (let i = 0; i < al.length; i++) for (let j = i + 1; j < al.length; j++) { const a = al[i].g.position, b = al[j].g.position, dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), m = 1.1;
        if (d < m && d > 1e-4) { const k = (m - d) / 2 / d; a.x -= dx * k; a.z -= dz * k; b.x += dx * k; b.z += dz * k; } }
      if (L && L.ring) { L.ring.position.x = L.g.position.x; L.ring.position.z = L.g.position.z; L.ring.visible = !L.dead; L.ring.scale.setScalar(1 + Math.sin(t * 5) * .06); }
      camps.forEach(c => { c.flag.children[1].rotation.y = Math.sin(t * 3 + c.k) * .4; if (!c.aggro) c.ring.material.opacity = .4 + Math.sin(t * 3) * .2; });
      for (let i = sparks.length - 1; i >= 0; i--) { const s = sparks[i]; s.userData.t += dtRaw; s.position.addScaledVector(s.userData.v, dtRaw); s.userData.v.y -= 9 * dtRaw; s.material.opacity = 1 - s.userData.t / .6; if (s.userData.t > .6) { scene.remove(s); sparks.splice(i, 1); } }
      /* 카메라: 대장을 따라간다 */
      { const fp = focus(); camT.lerp(new THREE.Vector3(clamp(fp.x, -LIM + 4, LIM - 4), 0, clamp(fp.z, -LIM + 2, LIM - 6)), Math.min(1, dtRaw * 4)); } cam.position.copy(camT).add(camO); cam.lookAt(camT.x, 0, camT.z - 1);
      cam.updateMatrixWorld();
      for (const u of units) { proj.copy(u.g.position); proj.y += (u.mon.h || 1.2) + .3; proj.project(cam); u.sx = r.left + (proj.x * .5 + .5) * fw; u.sy = r.top + (-proj.y * .5 + .5) * fh;
        u.off = proj.z > 1 || u.sx < r.left || u.sx > r.left + fw || u.sy < r.top + 20 || u.sy > r.top + fh; u.lbl.style.display = u.off ? 'none' : ''; u.lbl.style.transform = `translate(${u.sx}px,${u.sy}px) translate(-50%,-100%)`; }
      /* 작은 지도 + 가장 가까운 적 방향 */
      mini.style.left = (r.left + fw - 92) + 'px'; mini.style.top = (r.top + 8) + 'px';
      units.forEach((u, i) => { const d = dots[i]; d.style.left = (42 + u.g.position.x / LIM * 38) + 'px'; d.style.top = (42 + u.g.position.z / LIM * 38) + 'px'; d.style.opacity = u.dead ? .15 : 1; });
      const [ne, nd] = lead && E.length ? nearest(lead, E) : [null, 0];
      if (ne && ne.off && !over2) { const ang = Math.atan2(ne.g.position.z - lead.g.position.z, ne.g.position.x - lead.g.position.x);
        arrow.hidden = false; const cx = r.left + fw / 2, cy = r.top + fh / 2, R2 = Math.min(fw, fh) * .4;
        arrow.style.transform = `translate(${cx + Math.cos(ang) * R2}px,${cy + Math.sin(ang) * R2}px) translate(-50%,-50%)`; arrow.firstChild.style.transform = `rotate(${ang}rad)`; arrow.lastChild.textContent = `적 ${E.length} · ${Math.round(nd)}m`; }
      else arrow.hidden = true;
      { const [ce] = lead && E.length ? nearest(lead, E) : [null]; const c = ce && ce.camp, ph = c ? (gt + c.off) % (SH_ON + SH_OFF) : 0, left = c ? (c.sh ? SH_ON - ph : SH_ON + SH_OFF - ph) : 0;
        panel.style.left = (r.left + 8) + 'px'; panel.style.top = (r.top + 8) + 'px';
        panel.innerHTML = `<div class="${myT > 0 ? 'on' : ''}"><b>🛡️ 내 보호막</b><span>${myT > 0 ? 'ON ' + myT.toFixed(1) + '초' : 'OFF · 💊 먹기'}</span><i style="width:${myT / MY_SH * 100}%"></i></div>
          <div class="foe ${c && c.sh ? 'on' : ''}"><b>🔴 적 보호막</b><span>${c ? (c.sh ? 'ON ' : 'OFF ') + left.toFixed(1) + '초' : '-'}</span></div>`;
        go.hidden = over2 || !(myT > 0 && c && !c.sh && c.aggro); go.style.left = (r.left + fw / 2) + 'px'; go.style.top = (r.top + fh * .2) + 'px'; }
      if (!over2) {
        const el2 = (performance.now() - t0) / 1000;
        if (!A.length || !E.length || el2 > 240) { over2 = true; const hp = s => units.filter(u => u.side === s).reduce((q, u) => q + u.hp / u.max, 0) / Math.max(1, units.filter(u => u.side === s).length);
          const win = E.length === 0 || (A.length > 0 && el2 > 240 && hp(0) > hp(1)); B.winSide = win ? 0 : 1; joy.hidden = true; hint.remove(); arrow.hidden = true; go.hidden = true; units.forEach(u => u.shield && (u.shield.visible = false)); setTimeout(() => resolve({ win }), 700); }
      }
    };
    B.dispose = () => { if (over === B) over = null; hud.innerHTML = ''; el.onpointerdown = el.onpointermove = el.onpointerup = el.onpointercancel = null; sparks.forEach(s => scene.remove(s)); };
    over = B;
    return B;
  }
};
/* 전투 테마 지도 */
const THEMES = {
  1: { n: '🚪 1층', sky: 0x1a1430, light: 0xffb27a, ground: 0xf3e6d0, tile: 0xead8c0, walls: [0xf4a6b8, 0xa8dcc0, 0x7fb0d8], trim: 0xfff0f4, door: 0x4f8fc4 },
  2: { n: '🪞 2층', sky: 0x161a34, light: 0x9ad0ff, ground: 0xe6e8f4, tile: 0xd4d8ec, walls: [0x7fb0d8, 0xf5dc8a, 0xf4a6b8], trim: 0xffffff, door: 0x6fc3a0 },
  3: { n: '👑 3층', sky: 0x1c1236, light: 0xd9a2ff, ground: 0xefe4f8, tile: 0xdccaf0, walls: [0xc9b2f0, 0xf4a6b8, 0xf5dc8a], trim: 0xfff6d8, door: 0xf0c060, throne: 1 },
};
function srand(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
/* 성 안의 방: 앞이 열린 큰 방. 칸막이 벽·기둥·계단 장식·상자 사이를 돌아다니며 싸운다 */
function field(scene, TH, rng, LIM) {
  const lam = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .7, ...o }), obs = [];
  const H = 3.6, W = LIM * 2;
  const out = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.MeshStandardMaterial({ color: 0x18122c, roughness: .25, metalness: .6 })); out.rotation.x = -Math.PI / 2; out.position.y = -.5; scene.add(out);
  const fl = new THREE.Mesh(new THREE.BoxGeometry(W + 1.2, .5, W + 1.2), lam(TH.ground)); fl.position.y = -.25; scene.add(fl);
  for (let i = -LIM; i < LIM; i += 2) for (let j = -LIM; j < LIM; j += 2) if (((i + j) / 2) % 2 === 0) { const t = new THREE.Mesh(new THREE.PlaneGeometry(1.96, 1.96), lam(TH.tile)); t.rotation.x = -Math.PI / 2; t.position.set(i + 1, .005, j + 1); scene.add(t); }
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(4, LIM * 1.4), lam(TH.walls[0], { emissive: TH.walls[0], emissiveIntensity: .08 })); rug.rotation.x = -Math.PI / 2; rug.position.set(0, .012, -LIM * .2); scene.add(rug);
  const wall = (x, z, w, d, h, c) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lam(c)); m.position.set(x, h / 2, z); scene.add(m); return m; };
  const block = (x0, z0, x1, z1) => { const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / .9)); for (let i = 0; i <= n; i++) obs.push({ x: x0 + (x1 - x0) * i / n, z: z0 + (z1 - z0) * i / n, r: .55 }); };
  /* 뒷벽·옆벽 (앞은 열려 있다) */
  wall(0, -LIM - .3, W + 1.2, .6, H, TH.walls[0]); wall(-LIM - .3, 0, .6, W, H, TH.walls[1]); wall(LIM + .3, 0, .6, W, H * .45, TH.walls[2]);
  wall(0, LIM + .45, W + 1.2, .3, .35, TH.trim);
  const dark = lam(0x231a3a, { roughness: 1 });
  const archDoor = (x, z, ry, col) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; const fr = lam(col);
    const L = new THREE.Mesh(new THREE.BoxGeometry(.22, 2.2, .2), fr); L.position.set(-.65, 1.1, 0); const R2 = L.clone(); R2.position.x = .65; const top = new THREE.Mesh(new THREE.BoxGeometry(1.52, .24, .2), fr); top.position.y = 2.3;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(.95, .6, 4), fr); roof.rotation.y = Math.PI / 4; roof.scale.z = .15; roof.position.y = 2.7; const inn = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.2), dark); inn.position.set(0, 1.1, -.05);
    g.add(L, R2, top, roof, inn); scene.add(g); };
  const lampAt = (x, y, z, ry) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; const b = new THREE.Mesh(new THREE.BoxGeometry(.3, .38, .16), lam(0xfff2d0, { emissive: 0xffc070, emissiveIntensity: 1.5 })); g.add(b);
    const c = document.createElement('canvas'); c.width = c.height = 64; const x2 = c.getContext('2d'), gr = x2.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,220,170,1)'); gr.addColorStop(1, 'rgba(255,170,100,0)'); x2.fillStyle = gr; x2.fillRect(0, 0, 64, 64);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); s.scale.setScalar(2.2); s.position.z = .3; g.add(s); scene.add(g); };
  for (let x = -LIM + 3; x < LIM; x += 6) { archDoor(x, -LIM + .02, 0, TH.door); lampAt(x + 2.2, 2.4, -LIM + .05, 0); }
  for (let z = -LIM + 4; z < LIM - 2; z += 7) { archDoor(-LIM + .02, z, Math.PI / 2, TH.door); lampAt(-LIM + .05, 2.4, z + 2.6, Math.PI / 2); }
  /* 뒤쪽 장식 계단 (윗층으로 오르는 계단처럼) */
  const stx = LIM - 3.2; for (let i = 0; i < 9; i++) { const h = .4 * (i + 1); const s2 = new THREE.Mesh(new THREE.BoxGeometry(2.4, h, .6), lam(TH.walls[1])); s2.position.set(stx, h / 2, -LIM + 5.6 - i * .6); scene.add(s2); }
  block(stx - 1.3, -LIM + .6, stx - 1.3, -LIM + 5.6); block(stx + 1.3, -LIM + .6, stx + 1.3, -LIM + 5.6); block(stx - 1.3, -LIM + 5.6, stx + 1.3, -LIM + 5.6);
  /* 칸막이 벽 (문 구멍이 있어서 방이 여러 구역으로 나뉜다) */
  const parts = [[-LIM * .35, -1, 1], [LIM * .35, 1, 1], [0, 0, 0]];
  for (const [px, side, vert] of parts) {
    if (vert) { const z0 = -LIM, z1 = LIM * .45, gz = side * LIM * .25 - LIM * .2, gap = 2.6;
      const a = wall(px, (z0 + gz - gap / 2) / 2, .5, (gz - gap / 2) - z0, H * .8, TH.walls[2]); a.position.z = (z0 + gz - gap / 2) / 2;
      const b = wall(px, (gz + gap / 2 + z1) / 2, .5, z1 - (gz + gap / 2), H * .8, TH.walls[2]);
      block(px, z0, px, gz - gap / 2); block(px, gz + gap / 2, px, z1);
      const lint = new THREE.Mesh(new THREE.BoxGeometry(.6, .5, gap + .1), lam(TH.trim)); lint.position.set(px, H * .8 - .25, gz); scene.add(lint); }
    else { const x0 = -LIM * .35 + .3, x1 = LIM * .35 - .3, gx = (rng() - .5) * 3, gap = 2.6, z = -LIM * .25;
      wall((x0 + gx - gap / 2) / 2, z, (gx - gap / 2) - x0, .5, H * .55, TH.walls[1]); wall((gx + gap / 2 + x1) / 2, z, x1 - (gx + gap / 2), .5, H * .55, TH.walls[1]);
      block(x0, z, gx - gap / 2, z); block(gx + gap / 2, z, x1, z); }
  }
  /* 기둥·상자·화분 */
  const put = (x, z) => !(z > LIM * .45 && Math.abs(x) < 6) && !parts.some(([px, , v]) => v && Math.abs(x - px) < 1.4);
  for (let i = 0; i < 16; i++) {
    const x = (rng() - .5) * (W - 3), z = (rng() - .5) * (W - 3); if (!put(x, z)) continue;
    const k = i % 4;
    if (k === 0) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.45, .55, H, 10), lam(TH.trim)); c.position.set(x, H / 2, z); scene.add(c); obs.push({ x, z, r: .6 }); }
    else if (k === 1) { const c = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), lam(0xd9a875)); c.position.set(x, .5, z); c.rotation.y = rng(); scene.add(c); obs.push({ x, z, r: .7 }); }
    else if (k === 2) { const pot = new THREE.Mesh(new THREE.CylinderGeometry(.35, .28, .6, 10), lam(TH.walls[0])); pot.position.set(x, .3, z); const pl = new THREE.Mesh(new THREE.IcosahedronGeometry(.55, 0), lam(0x7fd08a, { flatShading: true })); pl.position.set(x, 1, z); scene.add(pot, pl); obs.push({ x, z, r: .45 }); }
    else { const t = new THREE.Mesh(new THREE.BoxGeometry(1.8, .7, 1), lam(TH.walls[2])); t.position.set(x, .35, z); scene.add(t); obs.push({ x, z, r: .9 }); }
  }
  /* 왕좌의 방: 뒤쪽에 큰 왕좌 */
  if (TH.throne) { const g = new THREE.Group(), gold = lam(0xffd84a, { metalness: .5, roughness: .3 }), red = lam(0xe0507a);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1, 1.6), red); seat.position.y = .9; const back = new THREE.Mesh(new THREE.BoxGeometry(2.4, 3, .4), gold); back.position.set(0, 2.2, -.8);
    const step = new THREE.Mesh(new THREE.BoxGeometry(3.4, .4, 2.6), lam(TH.walls[0])); step.position.y = .2; g.add(step, seat, back); g.position.set(-LIM * .65, 0, -LIM + 2); scene.add(g); obs.push({ x: -LIM * .65, z: -LIM + 2, r: 1.6 }); }
  return obs;
}
/* 대장 무기: 품사마다 다르게 (동사=칼, 명사=망치, 형용사=창, 부사=마법봉, 표현=황금 칼) */
function weapon(pos) {
  const g = new THREE.Group(), metal = new THREE.MeshStandardMaterial({ color: 0xe8ecff, metalness: .8, roughness: .2, emissive: 0x4a5a9a, emissiveIntensity: .3 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xffd84a, metalness: .6, roughness: .3, emissive: 0x8a5a00, emissiveIntensity: .4 }), wood = new THREE.MeshStandardMaterial({ color: 0x8a5a3a, roughness: .8 });
  const glow = c => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.2 });
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  add(new THREE.CylinderGeometry(.06, .06, .45, 8), wood, 0, 0, 0);
  if (pos === 'n') { add(new THREE.BoxGeometry(.55, .32, .32), metal, 0, .4, 0); add(new THREE.CylinderGeometry(.05, .05, .5, 8), wood, 0, .1, 0); }
  else if (pos === 'a') { add(new THREE.CylinderGeometry(.04, .04, 1.3, 8), wood, 0, .5, 0); add(new THREE.ConeGeometry(.12, .4, 8), metal, 0, 1.3, 0); }
  else if (pos === 'd') { add(new THREE.CylinderGeometry(.04, .05, .9, 8), gold, 0, .35, 0); add(new THREE.OctahedronGeometry(.18), glow(0x8ff0ff), 0, .9, 0); }
  else { add(new THREE.BoxGeometry(.4, .07, .12), pos === 'p' ? gold : gold, 0, .25, 0); const bl = add(new THREE.BoxGeometry(.13, .95, .04), pos === 'p' ? gold : metal, 0, .76, 0); add(new THREE.ConeGeometry(.092, .18, 4), pos === 'p' ? gold : metal, 0, 1.32, 0).rotation.y = Math.PI / 4; }
  g.scale.setScalar(1.25); return g;
}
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
  const act = over || base, mh = document.getElementById('maphud');
  if (mh) mh.style.display = act && act.kind === 'map' && document.getElementById('modal').hidden ? '' : 'none';
  if (!act) return;
  if (!over && !document.getElementById('modal').hidden) return;
  const el = act.kind === 'home' ? act.el : act.el; if (!el || !el.isConnected) return;
  let r = el.getBoundingClientRect(), x0 = r.left, y0 = r.top, x1 = r.right, y1 = r.bottom;
  const cl = act.clip && act.clip.isConnected ? act.clip.getBoundingClientRect() : null;
  if (cl) { x0 = Math.max(x0, cl.left); y0 = Math.max(y0, cl.top); x1 = Math.min(x1, cl.right); y1 = Math.min(y1, cl.bottom); }
  const w = x1 - x0, h = y1 - y0; if (w < 4 || h < 4) return;
  // 카메라는 요소 전체 크기 기준으로 계산하고, 보이는 부분만 잘라서 그린다
  const fw = r.width, fh = r.height; lastRect = { x: r.left, top: r.top, w: fw, h: fh };
  const cam = act.kind === 'home' ? act.w.cam : act.kind === 'map' ? act.M.cam : act.cam, scene = act.kind === 'home' ? act.w.scene : act.kind === 'map' ? act.M.scene : act.scene;
  cam.aspect = fw / fh; cam.updateProjectionMatrix();
  if (act.kind === 'home') {
    const W = act.w; cam.position.set(Math.sin(t * .25) * 1.2, 3.2, 11.8); cam.lookAt(0, 1.5, -.4);
    W.mons.forEach(o => { o.mon.update(t + o.ph); o.mon.group.position.y = Math.abs(Math.sin(t * 1.6 + o.ph)) * .12; o.mon.group.rotation.y = Math.sin(t * .5 + o.ph) * .18; }); W.stars.rotation.y = t * .01;
  } else if (act.kind === 'map') {
    act.M.tick(t, Math.min(.1, (now - (clock.last || now)) / 1000), r, { x0, y0, x1, y1 });
  } else if (act.kind === 'view') {
    act.mon.update(t); act.mon.group.rotation.y = Math.sin(t * .8) * .45; act.mon.group.position.y = Math.sin(t * 1.5) * .08;
  } else if (act.tick) {
    act.stars.rotation.y = t * .01; act.tick(t, Math.min(.1, (now - (clock.last || now)) / 1000), r, fw, fh);
  } else {
    act.stars.rotation.y = t * .01;
    for (const k in act.actors) { const a = act.actors[k]; if (!a.dead) a.mon.update(t + a.ph); if (act.cheerSide === a.side && !a.dead) a.mon.group.position.y = Math.abs(Math.sin(t * 4 + a.ph)) * .5;
      proj.copy(a.mon.group.position); proj.y += (a.mon.h || 1.2) + .35; proj.project(cam); a.sx = r.left + (proj.x * .5 + .5) * fw; a.sy = r.top + (-proj.y * .5 + .5) * fh; a.lbl.style.transform = `translate(${a.sx}px,${a.sy}px) translate(-50%,-100%)`; }
  }
  // 요소의 일부만 보일 때: 전체 요소 크기의 뷰포트를 만들고 보이는 영역만 scissor
  R.setViewport(r.left, innerHeight - r.bottom, fw, fh); R.setScissor(x0, innerHeight - y1, w, h); R.setScissorTest(true);
  R.render(scene, cam); clock.last = now;
}
