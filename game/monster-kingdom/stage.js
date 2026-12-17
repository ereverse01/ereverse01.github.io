/* 워드몬 킹덤 — 3D 무대
   · 몬스터 모양은 mon.js (품사별 생물 + 배의 철자판). 여기서는 희귀도 고리·합체 왕관만 덧붙인다.
   · thumb(m): 카드용 3D 스냅샷 이미지 / stage: 왕국·상세·전투 3D 화면 */
import * as THREE from 'three';
import { loadMon, buildMon, pickKind } from './mon.js';
import { makeMap } from './map3d.js';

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
    if (mapW.el !== el) { mapW.el = el; if (!mapW.started) { mapW.started = 1; const p = mapW.pointAt(mapW.tokenT); mapW.focus.set(p.x * .35, p.z + 1); mapW.want.copy(mapW.focus); } }
    base = { kind: 'map', M: mapW, el, clip };
    let sx = 0, sy = 0, fz = 0, drag = false, down = false;
    el.onpointerdown = e => { down = true; drag = false; sx = e.clientX; sy = e.clientY; fz = mapW.want.y; try { el.setPointerCapture(e.pointerId); } catch (x) {} };
    el.onpointermove = e => { if (!down) return; const dy = e.clientY - sy; if (Math.abs(dy) + Math.abs(e.clientX - sx) > 8) drag = true; if (drag) mapW.want.y = mapW.focus.y = Math.max(-42, Math.min(7, fz - dy * .045)); };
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
    scene.fog = new THREE.Fog(TH.sky, 22, 46); stars.visible = !!TH.stars;
    const LIM = 17, rng = srand(opts.seed || 7), obs = field(scene, TH, rng, LIM);
    hud.innerHTML = '';
    const units = [];
    /* 적 진지: 지도 곳곳에 흩어져 있다 */
    const spots = [[-9, -9], [9, -7], [0, -14], [-11, 2], [11, 3], [-4, -2], [5, -12]];
    for (let i = spots.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [spots[i], spots[j]] = [spots[j], spots[i]]; }
    const nc = Math.min(spots.length, Math.max(1, Math.ceil(en.length / 2))), camps = spots.slice(0, nc).map(([x, z], k) => {
      const ring = new THREE.Mesh(new THREE.RingGeometry(2.6, 2.9, 40), new THREE.MeshBasicMaterial({ color: 0xff6a8a, transparent: true, opacity: .55, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2; ring.position.set(x, .04, z); scene.add(ring);
      const flag = new THREE.Group(), pole = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 2.2, 6), new THREE.MeshStandardMaterial({ color: 0x4a3a5a }));
      pole.position.y = 1.1; const cl = new THREE.Mesh(new THREE.PlaneGeometry(.8, .5), new THREE.MeshStandardMaterial({ color: 0xff5a7a, side: THREE.DoubleSide, emissive: 0x801030 })); cl.position.set(.42, 1.9, 0);
      flag.add(pole, cl); flag.position.set(x + 2.2, 0, z - 1.4); scene.add(flag);
      return { x, z, ring, flag, aggro: false, k };
    });
    for (const c of camps) for (const o of obs) if (Math.hypot(o.x - c.x, o.z - c.z) < 4) o.dead = true;
    obs.forEach(o => { if (o.dead) scene.remove(o.mesh); }); const OB = obs.filter(o => !o.dead && o.r > 0);
    const mk = (f, side, k, n) => {
      let x, z, camp = null;
      if (side === 0) { x = (k - (n - 1) / 2) * 2; z = 12 + (k % 2) * 1.2; }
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
    camT.copy(focus()); cam.position.copy(camT).add(camO); cam.lookAt(camT);
    const pop = (u, txt, cls) => { if (u.off) return; const s = document.createElement('span'); s.className = 'pop ' + (cls || ''); s.textContent = txt; s.style.left = u.sx + 'px'; s.style.top = (u.sy - 10) + 'px'; hud.appendChild(s); setTimeout(() => s.remove(), 900); };
    const sparks = [];
    const burst = (u, col) => { for (let i = 0; i < 8; i++) { const s = new THREE.Mesh(G.spark, new THREE.MeshBasicMaterial({ color: col, transparent: true })); s.position.copy(u.g.position).add(new THREE.Vector3(0, u.mon.h * .5, 0)); s.userData.v = new THREE.Vector3((Math.random() - .5) * 5, Math.random() * 4 + 1, (Math.random() - .5) * 5); s.userData.t = 0; scene.add(s); sparks.push(s); } };
    /* 조이스틱 · 길잡이 화살표 · 작은 지도 */
    const joy = document.createElement('div'); joy.className = 'joy'; joy.innerHTML = '<i></i>'; joy.hidden = true; hud.appendChild(joy);
    const hint = document.createElement('div'); hint.className = 'bhint'; hint.textContent = '👆 끌어서 👑대장을 움직여 적 진지(🚩)를 찾아요'; hud.appendChild(hint);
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
    const strike = (u, t) => {
      const r = opts.hit ? opts.hit(u.f, t.f) : { dmg: Math.max(1, Math.round(u.f.atk * .6)), crit: false, miss: false, a: 1 };
      u.swing = .001; if (t.camp) wake(t.camp);
      setTimeout(() => { if (t.dead || u.dead) return;
        if (r.miss) { pop(t, '회피!', 'weak'); return; }
        const dmg = Math.round(r.dmg * (u.leader ? 1.25 : 1)); t.hp = Math.max(0, t.hp - dmg); t.lbl.querySelector('i').style.width = (t.hp / t.max * 100) + '%';
        pop(t, '-' + dmg + (r.crit ? '!' : ''), r.crit ? 'crit' : r.a > 1 ? 'good' : r.a < 1 ? 'weak' : ''); burst(t, PC[t.f.m.pos] || 0xffffff);
        const push = t.g.position.clone().sub(u.g.position).setY(0).normalize().multiplyScalar(u.leader ? .7 : .35); t.g.position.add(push);
        if (t.hp <= 0) { t.dead = true; t.lbl.style.opacity = .25; t.deadT = 0;
          if (t.camp && !units.some(q => q.camp === t.camp && !q.dead)) { t.camp.ring.material.color.set(0x7df0a8); t.camp.flag.visible = false; pop(t, '🏳️ 진지 정복!', 'good'); } }
      }, 180 / speed);
      u.cd = Math.max(.55, 1.5 - (u.f.spd || 10) * .012) * (u.leader ? .8 : 1);
    };
    const B = { kind: 'battle', scene, cam, stars, el, clip: null, units, done };
    B.auto = v => { auto = v; };
    B.tick = (t, dtRaw, r, fw, fh) => {
      if (over2) units.forEach(u => { if (!u.dead) { u.mon.update(t + u.ph); if (u.side === B.winSide) u.g.position.y = Math.abs(Math.sin(t * 4 + u.ph)) * .45; } });
      const dt = over2 ? 0 : Math.min(.05, dtRaw) * speed;
      idle += dt;
      const A = alive(0), E = alive(1), lead = L && !L.dead ? L : A[0];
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
        else if (u.leader) { if (auto || idle > 2.5) { if (d > range * .9) goal = tg.g.position; } }
        else {                                       // 아군 병사: 싸울 적이 근처면 덤비고, 아니면 대장을 따라간다
          if (d < 8 || (tg.camp && tg.camp.aggro && d < 12)) { if (d > range * .9) goal = tg.g.position; }
          else if (lead && lead !== u) { const k = A.indexOf(u), fx = lead.g.position.x + ((k % 3) - 1) * 1.7, fz = lead.g.position.z + 1.8 + Math.floor(k / 3) * 1.4;
            if (Math.hypot(fx - u.g.position.x, fz - u.g.position.z) > .6) goal = new THREE.Vector3(fx, 0, fz); }
        }
        if (goal) { const v = goal.clone().sub(u.g.position).setY(0); if (v.lengthSq() > 1e-4) { v.normalize(); mx = v.x; mz = v.z; } }
        u.g.position.x = clamp(u.g.position.x + mx * sp * dt, -LIM, LIM); u.g.position.z = clamp(u.g.position.z + mz * sp * dt, -LIM, LIM);
        for (const o of OB) { const dx = u.g.position.x - o.x, dz = u.g.position.z - o.z, dd = Math.hypot(dx, dz), m = o.r + .55; if (dd < m && dd > 1e-4) { u.g.position.x = o.x + dx / dd * m; u.g.position.z = o.z + dz / dd * m; } }
        if (mx || mz) { u.g.rotation.y = Math.atan2(mx, mz); u.g.position.y = Math.abs(Math.sin(t * 10 + u.ph)) * .12; } else u.g.position.y = 0;
        if (d < range && u.cd <= 0 && (u.side === 0 || u.camp.aggro)) { u.g.rotation.y = Math.atan2(tg.g.position.x - u.g.position.x, tg.g.position.z - u.g.position.z); strike(u, tg); }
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
      camT.lerp(focus(), Math.min(1, dtRaw * 4)); cam.position.copy(camT).add(camO); cam.lookAt(camT.x, 0, camT.z - 1);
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
      if (!over2) {
        const el2 = (performance.now() - t0) / 1000;
        if (!A.length || !E.length || el2 > 180) { over2 = true; const hp = s => units.filter(u => u.side === s).reduce((q, u) => q + u.hp / u.max, 0) / Math.max(1, units.filter(u => u.side === s).length);
          const win = E.length === 0 || (A.length > 0 && el2 > 180 && hp(0) > hp(1)); B.winSide = win ? 0 : 1; joy.hidden = true; hint.remove(); arrow.hidden = true; setTimeout(() => resolve({ win }), 700); }
      }
    };
    B.dispose = () => { if (over === B) over = null; hud.innerHTML = ''; el.onpointerdown = el.onpointermove = el.onpointerup = el.onpointercancel = null; sparks.forEach(s => scene.remove(s)); };
    over = B;
    return B;
  }
};
/* 전투 테마 지도 */
const THEMES = {
  1: { n: '🌾 초원', sky: 0xbfe8ff, light: 0xfff0a0, ground: 0x9ed99a, patch: [0x8acb86, 0xb4e6a6, 0xffe1f0], grid: 0x6fbf7a, props: ['tree', 'tree', 'tree', 'bush', 'rock', 'flower', 'flower'] },
  2: { n: '⛰️ 협곡', sky: 0xffd9b8, light: 0xffa070, ground: 0xe9b98e, patch: [0xdca37a, 0xf2caa0, 0xc98d6a], grid: 0xc8875e, props: ['mesa', 'mesa', 'rock', 'rock', 'cactus', 'cactus'] },
  3: { n: '🏰 성채', sky: 0x2a2150, light: 0xc9a2ff, ground: 0x8f87b8, patch: [0x7d76a8, 0xa39bd0, 0x6c6598], grid: 0xc9a2ff, stars: 1, props: ['pillar', 'pillar', 'wall', 'torch', 'crystal'] },
};
function srand(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
function field(scene, TH, rng, LIM) {
  const S = LIM * 2 + 6, lam = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .85, flatShading: true, ...o });
  const gnd = new THREE.Mesh(new THREE.PlaneGeometry(S + 30, S + 30), lam(TH.ground)); gnd.rotation.x = -Math.PI / 2; scene.add(gnd);
  for (let i = 0; i < 26; i++) { const p = new THREE.Mesh(new THREE.CircleGeometry(1.5 + rng() * 3, 9), lam(TH.patch[i % TH.patch.length])); p.rotation.x = -Math.PI / 2; p.position.set((rng() - .5) * S, .01 + i * .0004, (rng() - .5) * S); scene.add(p); }
  const grid = new THREE.GridHelper(LIM * 2, 17, TH.grid, TH.grid); grid.material.transparent = true; grid.material.opacity = .25; grid.position.y = .03; scene.add(grid);
  const bm = new THREE.MeshStandardMaterial({ color: 0xc9a2ff, emissive: 0x9a6aff, emissiveIntensity: .9, transparent: true, opacity: .7 });
  [[0, -LIM - .6, LIM * 2 + 1.2, .3], [0, LIM + .6, LIM * 2 + 1.2, .3], [-LIM - .6, 0, .3, LIM * 2 + 1.2], [LIM + .6, 0, .3, LIM * 2 + 1.2]].forEach(([x, z, w, d]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, .5, d), bm); m.position.set(x, .25, z); scene.add(m); });
  const obs = [], put = (mesh, x, z, r) => { mesh.position.x = x; mesh.position.z = z; scene.add(mesh); if (r) obs.push({ x, z, r, mesh }); else obs.push({ x, z, r: 0, mesh, soft: 1 }); };
  for (let i = 0; i < 46; i++) {
    const x = (rng() - .5) * LIM * 2, z = (rng() - .5) * LIM * 2; if (z > 9 && Math.abs(x) < 7) continue;
    const kind = TH.props[Math.floor(rng() * TH.props.length)], g = new THREE.Group(), sc = .8 + rng() * .6; let r = 0;
    if (kind === 'tree') { const tr = new THREE.Mesh(new THREE.CylinderGeometry(.18, .26, 1.4, 6), lam(0x9a6a4a)); tr.position.y = .7; const c = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1, 0), lam([0x7fd08a, 0x9fe0a0, 0xffb7d5][Math.floor(rng() * 3)])); c.position.y = 2; g.add(tr, c); r = .7; }
    else if (kind === 'bush') { const c = new THREE.Mesh(new THREE.IcosahedronGeometry(.7, 0), lam(0x86cf8a)); c.position.y = .45; c.scale.y = .7; g.add(c); r = .6; }
    else if (kind === 'flower') { for (let k = 0; k < 4; k++) { const f = new THREE.Mesh(new THREE.SphereGeometry(.13, 6, 4), lam([0xff9ec8, 0xfff07a, 0xc9a2ff, 0xffffff][k], { emissive: 0x222222 })); f.position.set((rng() - .5) * 1.2, .2, (rng() - .5) * 1.2); g.add(f); } }
    else if (kind === 'rock') { const c = new THREE.Mesh(new THREE.DodecahedronGeometry(.7, 0), lam(TH.stars ? 0x6a628f : 0xb8aeb0)); c.position.y = .35; c.scale.set(1, .7, 1.1); c.rotation.y = rng() * 3; g.add(c); r = .65; }
    else if (kind === 'mesa') { const h = 1.6 + rng() * 2.2, w = 1.4 + rng() * 1.2; for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(w * (1 - k * .08), w * (1.05 - k * .08), h / 3, 7), lam([0xd98a6a, 0xe8a882, 0xc97a5a][k])); c.position.y = h / 6 + k * h / 3; g.add(c); } r = w + .1; }
    else if (kind === 'cactus') { const m = lam(0x6fbf7a), c = new THREE.Mesh(new THREE.CylinderGeometry(.22, .25, 1.6, 7), m); c.position.y = .8; const a = new THREE.Mesh(new THREE.CylinderGeometry(.13, .13, .7, 6), m); a.position.set(.35, 1, 0); g.add(c, a); r = .4; }
    else if (kind === 'pillar') { const c = new THREE.Mesh(new THREE.CylinderGeometry(.45, .55, 3, 8), lam(0xe6e0ff)); c.position.y = 1.5; const cap = new THREE.Mesh(new THREE.OctahedronGeometry(.35), new THREE.MeshStandardMaterial({ color: 0x8ff0ff, emissive: 0x8ff0ff, emissiveIntensity: 1.2 })); cap.position.y = 3.4; g.add(c, cap); r = .6; }
    else if (kind === 'wall') { const w = 2.5 + rng() * 2, c = new THREE.Mesh(new THREE.BoxGeometry(w, 1.4, .6), lam(0xb9b0e0)); c.position.y = .7; g.add(c); g.rotation.y = rng() > .5 ? Math.PI / 2 : 0; r = w / 2; }
    else if (kind === 'torch') { const c = new THREE.Mesh(new THREE.CylinderGeometry(.08, .1, 1.4, 6), lam(0x5a4a7a)); c.position.y = .7; const fl = new THREE.Mesh(new THREE.SphereGeometry(.2, 8, 6), new THREE.MeshStandardMaterial({ color: 0xffc06a, emissive: 0xff8a2a, emissiveIntensity: 1.6 })); fl.position.y = 1.5; g.add(c, fl); r = .25; }
    else if (kind === 'crystal') { const c = new THREE.Mesh(new THREE.OctahedronGeometry(.6), new THREE.MeshStandardMaterial({ color: 0xc9a2ff, emissive: 0x7a4aff, emissiveIntensity: .7, transparent: true, opacity: .85, flatShading: true })); c.position.y = .8; c.scale.y = 1.6; g.add(c); r = .5; }
    g.scale.setScalar(sc); g.rotation.y += rng() * 6; put(g, x, z, r * sc);
  }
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
