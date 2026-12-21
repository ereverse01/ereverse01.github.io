/* 워드몬 킹덤 — 전투 지도: 단면으로 잘린 3층 성 (인형의 집처럼 앞이 열려 있다)
   방 0..8 = ARENAS의 부대(층 3 × 방 3). 1층은 왼→오, 2층은 오→왼, 3층은 왼→오 순서로 정복하고
   층 끝의 계단으로 올라간다. 실제 그리기는 stage.js의 frame()이 한다.
   makeMap(같은 이름)으로 내보내 stage.js가 그대로 쓴다: set / select / walk / pick / tick / drag */
import * as THREE from 'three';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const WID = 13, CW = WID / 3, FH = 3.2, STEP = 3.4, DEPTH = 6;
const zf = f => 3 - f * STEP, zb = f => zf(f) - DEPTH, y0 = f => f * FH;
const colX = c => -WID / 2 + CW * (c + .5);
const colOf = k => { const f = Math.floor(k / 3), i = k % 3; return f % 2 ? 2 - i : i; };
const FLOOR_COL = [[0xf4a6b8, 0xa8dcc0, 0x7fb0d8], [0x7fb0d8, 0xf5dc8a, 0xf4a6b8], [0xc9b2f0, 0xf4a6b8, 0xf5dc8a]];
const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .75, ...o });

/* 방 안의 서는 자리, 계단 */
const roomPt = k => { const f = Math.floor(k / 3); return new THREE.Vector3(colX(colOf(k)), y0(f) + .02, zf(f) - 1.6); };
const stairX = f => f % 2 ? -WID / 2 + .6 : WID / 2 - .6;           // 0층 계단은 오른쪽, 1층 계단은 왼쪽
const ROUTE = [new THREE.Vector3(0, .02, 7)], NODE_R = [];
for (let k = 0; k < 9; k++) {
  const f = Math.floor(k / 3);
  if (k === 0) ROUTE.push(new THREE.Vector3(colX(0), .02, zf(0) + .6));
  if (k % 3 === 0 && f > 0) { const sx = stairX(f - 1); ROUTE.push(new THREE.Vector3(sx, y0(f - 1) + .02, zf(f - 1) - .4), new THREE.Vector3(sx, y0(f) + .02, zf(f) - .3)); }
  NODE_R[k] = ROUTE.length; ROUTE.push(roomPt(k));
}

function glowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,230,180,1)'); g.addColorStop(.35, 'rgba(255,190,120,.45)'); g.addColorStop(1, 'rgba(255,170,100,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
let GT = null;
function lamp(parent, x, y, z, ry = 0) {
  GT = GT || glowTex();
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry;
  const b = new THREE.Mesh(new THREE.BoxGeometry(.22, .28, .12), mat(0xfff2d0, { emissive: 0xffc070, emissiveIntensity: 1.4 })); b.position.z = .06; g.add(b);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: GT, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); s.scale.setScalar(1.6); s.position.z = .25; g.add(s);
  parent.add(g); return g;
}
/* 아치 문(장식): 테두리 + 어두운 안쪽 */
function door(parent, x, y, z, ry, col, w = .9, h = 1.7) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry;
  const fr = mat(col), dk = mat(0x231a3a, { roughness: 1 });
  const L = new THREE.Mesh(new THREE.BoxGeometry(.16, h, .14), fr); L.position.set(-w / 2, h / 2, .07);
  const Rr = L.clone(); Rr.position.x = w / 2;
  const top = new THREE.Mesh(new THREE.ConeGeometry(w / 2 + .14, .5, 4, 1, true), fr); top.rotation.y = Math.PI / 4; top.scale.z = .2; top.position.set(0, h + .22, .07);
  const inn = new THREE.Mesh(new THREE.PlaneGeometry(w - .1, h), dk); inn.position.set(0, h / 2, .02);
  const tip = new THREE.Mesh(new THREE.CircleGeometry(w / 2 - .05, 3), dk); tip.rotation.z = Math.PI / 2; tip.position.set(0, h, .02); tip.scale.y = .9;
  g.add(L, Rr, top, inn, tip); parent.add(g); return g;
}
function stairs(parent, x, yA, zA, yB, zB, w, col) {
  const n = 11, dz = (zB - zA) / n, dy = (yB - yA) / n, m = mat(col);
  for (let i = 0; i < n; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(w, dy * (i + 1), Math.abs(dz) + .01), m); s.position.set(x, yA + dy * (i + 1) / 2, zA + dz * (i + .5)); parent.add(s); }
}
function flag(color) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, 1.3, 6), mat(0xeeeeee)); pole.position.y = .65; g.add(pole);
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(.6, .38), mat(color, { side: THREE.DoubleSide })); cloth.position.set(.32, 1.1, 0); g.add(cloth);
  g.userData.cloth = cloth; return g;
}

function castle(scene) {
  const C = new THREE.Group(); scene.add(C);
  /* 바닥 받침 + 반사되는 바닥 */
  const gnd = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ color: 0x18122c, roughness: .25, metalness: .6 })); gnd.rotation.x = -Math.PI / 2; gnd.position.y = -.42; scene.add(gnd);
  const base = new THREE.Mesh(new THREE.BoxGeometry(WID + .8, .4, 14.4), mat(0x7fb0d8)); base.position.set(0, -.2, -3.6); C.add(base);
  const floors = [];
  for (let f = 0; f < 3; f++) {
    const Y = y0(f), F = zf(f), Bk = zb(f), cols = FLOOR_COL[f];
    /* 이 층 바닥판 (윗층은 아래층 방의 천장이 된다) */
    if (f > 0) { const slab = new THREE.Mesh(new THREE.BoxGeometry(WID, .24, DEPTH), mat(0xf3e6d0)); slab.position.set(0, Y - .12, (F + Bk) / 2); C.add(slab); }
    /* 윗층을 받치는 뒤쪽 덩어리 (= 이 층 방의 뒷벽) */
    const bd = Math.max(.35, Bk - zb(2));
    const blk = new THREE.Mesh(new THREE.BoxGeometry(WID, FH, bd), mat(cols[0])); blk.position.set(0, Y + FH / 2, Bk - bd / 2); C.add(blk);
    if (f === 2) { const crown = new THREE.Mesh(new THREE.BoxGeometry(WID + .4, .5, bd + .4), mat(cols[1])); crown.position.set(0, Y + FH + .25, Bk - bd / 2); C.add(crown);
      for (let i = 0; i < 7; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(.9, .6, bd + .4), mat(cols[(i % 2) * 2])); m.position.set(-WID / 2 + .45 + i * (WID - .9) / 6, Y + FH + .8, Bk - bd / 2); C.add(m); } }
    /* 방 3개: 칸막이(문 구멍 있음), 뒷벽 장식 */
    for (let c = 0; c < 3; c++) {
      const x = colX(c), col = cols[c];
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(CW, FH), mat(col, { side: THREE.DoubleSide })); wall.position.set(x, Y + FH / 2, Bk + .002); C.add(wall);
      door(C, x + (c === 1 ? 0 : c === 0 ? .6 : -.6), Y, Bk + .01, 0, [0x4f8fc4, 0x6fc3a0, 0xf0c060][(c + f) % 3]);
      lamp(C, x + (c === 1 ? -1.3 : 1.2), Y + 2.2, Bk + .01, 0);
    }
    for (const px of [-WID / 2 + CW, WID / 2 - CW]) {         // 칸막이: 앞쪽에 문 구멍
      const pz = F - 1.6, gap = 1.5, m = mat(cols[1]);
      const back = new THREE.Mesh(new THREE.BoxGeometry(.3, FH, (pz - gap / 2) - Bk), m); back.position.set(px, Y + FH / 2, (Bk + pz - gap / 2) / 2); C.add(back);
      const front = new THREE.Mesh(new THREE.BoxGeometry(.3, FH * .55, F - (pz + gap / 2)), m); front.position.set(px, Y + FH * .275, (F + pz + gap / 2) / 2); C.add(front);
      const lint = new THREE.Mesh(new THREE.BoxGeometry(.32, .5, gap + .02), mat(cols[2])); lint.position.set(px, Y + 2.3, pz); C.add(lint);
    }
    /* 왼쪽 바깥벽(높게, 둥근 창) · 오른쪽은 낮은 난간 */
    const lw = new THREE.Mesh(new THREE.BoxGeometry(.4, FH, DEPTH), mat(cols[2])); lw.position.set(-WID / 2 - .2, Y + FH / 2, (F + Bk) / 2); C.add(lw);
    if (f === 0) { const ring = new THREE.Mesh(new THREE.TorusGeometry(.6, .14, 8, 24), mat(0xfff0f4)); ring.rotation.y = Math.PI / 2; ring.position.set(-WID / 2 - .41, 1.9, F - 2.5); C.add(ring);
      const hole = new THREE.Mesh(new THREE.CircleGeometry(.58, 24), mat(0x1a1430)); hole.rotation.y = -Math.PI / 2; hole.position.set(-WID / 2 - .42, 1.9, F - 2.5); C.add(hole); }
    const rw = new THREE.Mesh(new THREE.BoxGeometry(.3, .7, DEPTH), mat(cols[1])); rw.position.set(WID / 2 + .15, Y + .35, (F + Bk) / 2); C.add(rw);
    /* 앞 턱 */
    const curb = new THREE.Mesh(new THREE.BoxGeometry(WID, .22, .25), mat(0xfff0f4)); curb.position.set(0, Y + .11, F - .12); C.add(curb);
    /* 층 끝 계단 (다음 층으로) */
    if (f < 2) stairs(C, stairX(f), Y, zf(f) - .4, y0(f + 1), zf(f + 1) - .1, 1.0, [0xf4a6b8, 0xa8dcc0][f]);
    floors.push({ Y, F, Bk });
  }
  /* 왼쪽 바깥 큰 벽 장식 등 */
  lamp(C, -WID / 2 - .42, 5.4, -3.5, -Math.PI / 2); lamp(C, -WID / 2 - .42, 8.6, -6.8, -Math.PI / 2);
  /* 성 입구 앞길 */
  const path = new THREE.Mesh(new THREE.BoxGeometry(2.2, .1, 4), mat(0xf3e6d0)); path.position.set(colX(0), -.36, 5.2); C.add(path);
  return C;
}

export function makeMap(build, fit) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x120d22); scene.fog = new THREE.Fog(0x120d22, 60, 130);
  scene.add(new THREE.HemisphereLight(0xfff4f8, 0x3a2f68, 1.15));
  const sun = new THREE.DirectionalLight(0xffffff, 1.35); sun.position.set(8, 14, 10); scene.add(sun);
  const warm = new THREE.PointLight(0xffb27a, 30, 26, 2); warm.position.set(2, 6, 4); scene.add(warm);
  castle(scene);
  const cam = new THREE.PerspectiveCamera(30, 1, .1, 120);
  const CEN = new THREE.Vector3(-.8, 4.8, -3.2);
  const M = { scene, cam, nodes: [], token: null, at: -1, pos: ROUTE[0].clone(), focus: new THREE.Vector2(0, 0), want: new THREE.Vector2(0, 0), yaw: .62, pitch: .5, mode: 'follow', dir: Math.PI, look: 0, cp: null, cl: null, sig: '', sel: -1, labels: [], fx: [], tgt: CEN.clone(), tgtW: CEN.clone() };
  const selRing = new THREE.Mesh(new THREE.TorusGeometry(1.05, .06, 8, 40), new THREE.MeshBasicMaterial({ color: 0xffffff })); selRing.rotation.x = Math.PI / 2; scene.add(selRing); selRing.visible = false;
  /* 지점 k에 서 있는 자리: 아직 못 이긴 방이면 문 앞에서 기다린다 */
  const standPt = (k, st) => { if (k < 0) return ROUTE[0].clone(); const r = NODE_R[k], p = ROUTE[r].clone(); if (st && st !== 'done') { const q = ROUTE[r - 1], d = q.clone().sub(p); p.add(d.setLength(Math.min(1.4, d.length() * .6))); } return p; };
  M.set = (data, hud) => {
    M.hud = hud; M.setMode(data.mode || 'follow');
    const sig = JSON.stringify([data.nodes.map(n => n.state), data.leader && [data.leader.id, data.leader.rar, data.leader.w]]);
    if (sig === M.sig) return; const prev = M.nodes.map(n => n.state); M.sig = sig;
    M.nodes.forEach(n => scene.remove(n.g)); M.nodes = [];
    data.nodes.forEach((nd, k) => {
      const f = Math.floor(k / 3), x = colX(colOf(k)), g = new THREE.Group(); g.userData.node = k; g.position.set(x, y0(f), 0);
      /* 방 바닥 (누르는 곳) */
      const fl = new THREE.Mesh(new THREE.BoxGeometry(CW - .32, .06, DEPTH - .1), mat(nd.state === 'done' ? 0xfff1d6 : nd.state === 'open' ? 0xffd0d8 : 0x8a84a6, nd.state === 'open' ? { emissive: 0xff4a6a, emissiveIntensity: .25 } : {}));
      fl.position.set(0, .03, (zf(f) + zb(f)) / 2); g.add(fl);
      const fd = flag(nd.state === 'done' ? 0x3d7bff : 0xe23d50); fd.position.set(CW / 2 - .55, .05, zb(f) + .6); g.add(fd);
      if (nd.state === 'done' && prev[k] && prev[k] !== 'done') { fd.scale.y = .01; M.fx.push({ t0: performance.now(), f: fd }); }
      let mon = null, mons = []; if (nd.state !== 'done') { const list = nd.state === 'open' && nd.enemies ? nd.enemies.slice(0, 3) : nd.enemy ? [nd.enemy] : [];
        list.forEach((e, j) => { const m = fit(build(e), 1.25, .2, .6, 1.4); m.group.position.set((j - (list.length - 1) / 2) * 1.15, .06, zf(f) - 3.1 + (j % 2) * .5); g.add(m.group); mons.push(m); }); mon = mons[0]; }
      if (nd.state === 'lock') { const fog = new THREE.Mesh(new THREE.BoxGeometry(CW - .3, FH - .25, DEPTH - .2), new THREE.MeshBasicMaterial({ color: 0x0c0818, transparent: true, opacity: .5, depthWrite: false })); fog.position.set(0, FH / 2, (zf(f) + zb(f)) / 2); g.add(fog); }
      scene.add(g); M.nodes.push({ g, mon, mons, fl, state: nd.state, ph: k * .9, k, f: fd });
    });
    if (M.token) scene.remove(M.token.group); M.token = null;
    if (data.leader) { const t = fit(build(data.leader), 1.15, .2, .55, 1.3); const ring = new THREE.Mesh(new THREE.TorusGeometry(.5, .05, 6, 28), new THREE.MeshBasicMaterial({ color: 0x4ad3ff })); ring.rotation.x = Math.PI / 2; ring.position.y = .04; t.group.add(ring); scene.add(t.group); M.token = t; }
    if (!M.walking) { M.at = data.at; M.pos = standPt(data.at, data.nodes[data.at] && data.nodes[data.at].state);
      const r = data.at < 0 ? 1 : NODE_R[data.at], A = ROUTE[r - 1], B = ROUTE[r]; M.dir = data.at < 0 ? Math.PI : Math.atan2(B.x - A.x, B.z - A.z); }
    if (M.token) { M.token.group.position.copy(M.pos); M.token.group.rotation.y = M.dir; }
    hud.innerHTML = ''; M.labels = [];
    data.nodes.forEach((nd, k) => { const el = document.createElement('div'); el.className = 'ml ' + nd.state; el.innerHTML = `<b><em>${nd.state === 'done' ? '🚩' : nd.state === 'lock' ? '🔒' : '⚔️'}${k + 1}</em><span class="nm"> ${nd.name}</span></b><i>${'★'.repeat(nd.stars)}</i>`; hud.appendChild(el); const p = roomPt(k); M.labels.push({ el, k, v: new THREE.Vector3(p.x, p.y + 2.3, p.z - .9) }); });
    
  };
  M.select = k => { M.sel = k; selRing.visible = k >= 0; if (k >= 0) { const p = roomPt(k); selRing.position.set(p.x, p.y + .1, p.z - .6); M.tgtW.copy(CEN).lerp(new THREE.Vector3(p.x, p.y + 1, p.z), .35); } };
  M.drag = (dx, dy, start) => { if (start) M.d0 = [M.yaw, M.pitch, M.look]; if (M.mode === 'follow') { M.look = clamp(M.d0[2] - dx * .006, -1.4, 1.4); return; } M.yaw = clamp(M.d0[0] - dx * .006, -.15, 1.25); M.pitch = clamp(M.d0[1] + dy * .004, .22, .95); };
  M.setMode = m => { if (m !== M.mode) { M.mode = m; M.look = 0; M.cp = null; } if (M.hud) M.hud.classList.toggle('ov', m !== 'follow'); };
  M.tick = (t, dt, rect, clip) => {
    let cp, cl;
    if (M.mode === 'follow') {               /* 대장 어깨 너머 시점 */
      const p = M.token ? M.token.group.position : M.pos, a = M.dir + M.look, fx = Math.sin(a), fz = Math.cos(a), fy = M.pos.y;
      cp = new THREE.Vector3(p.x - fx * 3.3, fy + 2.55, p.z - fz * 3.3); cl = new THREE.Vector3(p.x + fx * 5, fy + .5, p.z + fz * 5);
      if (cam.fov !== 62) { cam.fov = 62; cam.updateProjectionMatrix(); }
    } else {
      M.tgt.lerp(M.tgtW, Math.min(1, dt * 3)); const D = 42 * Math.max(1, .72 / (rect.width / rect.height));
      cp = new THREE.Vector3(M.tgt.x + Math.sin(M.yaw) * Math.cos(M.pitch) * D, M.tgt.y + Math.sin(M.pitch) * D, M.tgt.z + Math.cos(M.yaw) * Math.cos(M.pitch) * D); cl = M.tgt.clone();
      if (cam.fov !== 30) { cam.fov = 30; cam.updateProjectionMatrix(); }
    }
    if (!M.cp) { M.cp = cp.clone(); M.cl = cl.clone(); } else { const k = Math.min(1, dt * (M.mode === 'follow' ? 5 : 3)); M.cp.lerp(cp, k); M.cl.lerp(cl, k); }
    cam.position.copy(M.cp); cam.lookAt(M.cl); cam.updateMatrixWorld();
    M.nodes.forEach(n => { if (n.mons.length) { n.mons.forEach((m, j) => { m.update(t + n.ph + j); m.group.position.y = .06 + Math.abs(Math.sin(t * 2 + n.ph + j)) * .07; }); } n.f.userData.cloth.rotation.y = Math.sin(t * 3 + n.ph) * .25;
      if (n.state === 'open') n.fl.material.emissiveIntensity = .2 + Math.sin(t * 4) * .15; });
    for (let i = M.fx.length - 1; i >= 0; i--) { const e = M.fx[i], p = Math.min(1, (performance.now() - e.t0) / 900); e.f.scale.y = Math.max(.01, 1 - Math.pow(1 - p, 3)); if (p >= 1) M.fx.splice(i, 1); }
    if (M.token && !M.walking) { M.token.update(t); M.token.group.position.y = M.pos.y + Math.abs(Math.sin(t * 2.2)) * .05; M.token.group.rotation.y = M.dir; }
    selRing.rotation.z = t; selRing.scale.setScalar(1 + Math.sin(t * 4) * .05);
    const v = new THREE.Vector3();
    M.labels.forEach(l => { v.copy(l.v).project(cam); const sx = rect.left + (v.x * .5 + .5) * rect.width, sy = rect.top + (-v.y * .5 + .5) * rect.height;
      const vis = v.z < 1 && sx > clip.x0 + 10 && sx < clip.x1 - 10 && sy - (l.h || (l.h = l.el.offsetHeight || 30)) > clip.y0 + 2 && sy < clip.y1 - 4;
      const near = M.mode !== 'follow' || l.k == null || (M.token && l.v.distanceTo(M.token.group.position) < 7.5); l.el.style.opacity = vis && near ? '' : 0; l.el.style.transform = `translate(${sx}px,${sy}px) translate(-50%,-100%)`; });
  };
  /* 행군: 방 → 칸막이 문 → 계단을 따라 방 k까지 */
  M.walk = (k, tween) => {
    const a = M.at < 0 ? 0 : NODE_R[M.at], b = NODE_R[k], st = M.nodes[k] && M.nodes[k].state;
    const pts = [M.pos.clone()]; if (a !== b) { const s = Math.sign(b - a); for (let r = a + s; s > 0 ? r < b : r > b; r += s) pts.push(ROUTE[r].clone()); }
    pts.push(standPt(k, st)); M.at = k;
    let len = 0; const seg = []; for (let i = 1; i < pts.length; i++) { const d = pts[i].distanceTo(pts[i - 1]); seg.push(d); len += d; }
    if (!M.token || len < .05) { M.pos = pts[pts.length - 1]; if (M.token) M.token.group.position.copy(M.pos); return Promise.resolve(); }
    M.walking = true; const g = M.token.group, dur = clamp(len * 330, 600, 6000);
    return tween(dur, p => { let d = p * len, i = 0; while (i < seg.length - 1 && d > seg[i]) { d -= seg[i]; i++; }
      const A = pts[i], B = pts[i + 1], q = seg[i] ? Math.min(1, d / seg[i]) : 1; M.pos.copy(A).lerp(B, q);
      g.position.set(M.pos.x, M.pos.y + Math.abs(Math.sin(p * dur / 110)) * .18, M.pos.z); if (B.distanceTo(A) > .05) { M.dir = Math.atan2(B.x - A.x, B.z - A.z); g.rotation.y = M.dir; } M.look *= .9; M.token.update(performance.now() / 1000 * 2);
      M.tgtW.copy(CEN).lerp(new THREE.Vector3(M.pos.x, M.pos.y + 1, M.pos.z), .35);
      if (p >= 1) M.walking = false; });
  };
  M.pick = ndc => { const rc = new THREE.Raycaster(); rc.setFromCamera(ndc, cam); const hits = rc.intersectObjects(M.nodes.map(n => n.g), true);
    for (const h of hits) { let o = h.object; while (o && o.userData.node == null) o = o.parent; if (o) return o.userData.node; }
    let best = -1, bd = 1e9; const v = new THREE.Vector3(); M.nodes.forEach(n => { v.copy(roomPt(n.k)).project(cam); const d = Math.hypot(v.x - ndc.x, v.y - ndc.y); if (d < bd) { bd = d; best = n.k; } }); return bd < .14 ? best : -1; };
  return M;
}
