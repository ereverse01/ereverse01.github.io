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
      const mon = fit(build(f.m, true), 2.6, .45, 1.1, 2.3); mon.group.position.set(x, 0, z); mon.group.userData.pos = f.m.pos; scene.add(mon.group);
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
        if (p > .45 && !hit) { hit = true; T.hp = hpAfter; T.lbl.querySelector('i').style.width = (hpAfter / T.max * 100) + '%'; if (!dmg) { pop(T, '회피!', 'weak'); return; } pop(T, '-' + dmg + (crit ? '!' : ''), crit ? 'crit' : adv > 1 ? 'good' : adv < 1 ? 'weak' : ''); burst(T, PC[T.mon.group.userData.pos || 'v']); tween(260 / speed, pp => { T.mon.group.position.x = T.base.x + Math.sin(pp * 30) * .22 * (1 - pp); }); }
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
  } else {
    act.stars.rotation.y = t * .01;
    for (const k in act.actors) { const a = act.actors[k]; if (!a.dead) a.mon.update(t + a.ph); if (act.cheerSide === a.side && !a.dead) a.mon.group.position.y = Math.abs(Math.sin(t * 4 + a.ph)) * .5;
      proj.copy(a.mon.group.position); proj.y += (a.mon.h || 1.2) + .35; proj.project(cam); a.sx = r.left + (proj.x * .5 + .5) * fw; a.sy = r.top + (-proj.y * .5 + .5) * fh; a.lbl.style.transform = `translate(${a.sx}px,${a.sy}px) translate(-50%,-100%)`; }
  }
  // 요소의 일부만 보일 때: 전체 요소 크기의 뷰포트를 만들고 보이는 영역만 scissor
  R.setViewport(r.left, innerHeight - r.bottom, fw, fh); R.setScissor(x0, innerHeight - y1, w, h); R.setScissorTest(true);
  R.render(scene, cam); clock.last = now;
}
