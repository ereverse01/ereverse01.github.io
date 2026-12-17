/* 워드몬 킹덤 — 전투 지도 (3D 지형)
   카메라·지형·지점·행군을 만든다. 실제 그리기는 stage.js의 frame()이 한다.
   지점 0..8 = ARENAS의 부대(지역 3 × 부대 3), 길의 맨 앞은 내 진영(캠프). */
import * as THREE from 'three';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ss = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
function rng(seed) { return () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* 길: 캠프 → 초원 3 → 협곡 3 → 성채 3 */
export const PTS = [[0, 7.5], [-3.2, 2.2], [2.8, -3], [-2.2, -8.2], [2.6, -14], [-2.8, -19.5], [1.8, -25], [-2.4, -31], [2.6, -36.5], [0, -42]];
const curve = new THREE.CatmullRomCurve3(PTS.map(p => new THREE.Vector3(p[0], 0, p[1])), false, 'centripetal');
const SAMP = curve.getPoints(480).map(v => [v.x, v.z]);
const nodeT = k => (k + 1) / (PTS.length - 1); // 캠프=0, 지점 k
function roadDist(x, z) { let m = 1e9; for (const [a, b] of SAMP) { const d = (x - a) * (x - a) + (z - b) * (z - b); if (d < m) m = d; } return Math.sqrt(m); }
const wts = z => { const c = ss(-9.5, -12.5, z), f = ss(-27.5, -30.5, z); return { g: 1 - c, c: c * (1 - f), f }; };
const noise = (x, z) => Math.sin(x * .55 + z * .31) * .5 + Math.sin(x * 1.3 - z * .9 + 1.7) * .25 + Math.sin(x * 2.7 + z * 2.1) * .12 + Math.sin(z * .45 + x * .2) * .4;
function height(x, z, d = roadDist(x, z)) {
  const w = wts(z), n = noise(x, z);
  const hg = .45 + n * .55 + ss(2.6, 7, d) * (1.1 + n * .5);
  let hc = .4 + ss(2.3, 5.5, d) * (3.1 + n * 1.0) + n * .25; hc = mix(hc, Math.round(hc / .75) * .75, .7); // 계단식 절벽
  const hf = 1.3 + n * .35 + ss(3, 7.5, d) * (2.6 + n * 1.2);
  let h = w.g * hg + w.c * hc + w.f * hf;
  const rh = w.g * .4 + w.c * .45 + w.f * 1.3;
  h = mix(rh, h, ss(1.05, 2.5, d));
  const e = Math.max(0, Math.abs(x) - 8.6) + Math.max(0, z - 9, -46 - z);
  return h - e * e * .9 - e * .5;
}
export const H = (x, z) => height(x, z);

const C = c => new THREE.Color(c);
function terrain() {
  let g = new THREE.PlaneGeometry(26, 62, 78, 186); g.rotateX(-Math.PI / 2); g.translate(0, 0, -18.5);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, height(x, z)); }
  g = g.toNonIndexed(); const q = g.attributes.position, col = new Float32Array(q.count * 3), r = rng(7), c = new THREE.Color();
  const pal = {
    sand: C(0xf1dfa8), grass: [C(0x86d86f), C(0x74cb62), C(0x67bf5c)], hill: C(0x58ad55), groad: C(0xf3dca4),
    can: [C(0xe2955f), C(0xd27d4f), C(0xeaa874), C(0xc96f45)], croad: C(0xf0c48e),
    fort: [C(0x9b97bd), C(0x8a86ad), C(0xa9a5c8)], froad: C(0xd9d3ea), snow: C(0xf6f6ff)
  };
  for (let i = 0; i < q.count; i += 3) {
    const x = (q.getX(i) + q.getX(i + 1) + q.getX(i + 2)) / 3, y = (q.getY(i) + q.getY(i + 1) + q.getY(i + 2)) / 3, z = (q.getZ(i) + q.getZ(i + 1) + q.getZ(i + 2)) / 3;
    const d = roadDist(x, z), w = wts(z), j = r();
    if (y < .02) c.copy(pal.sand);
    else if (d < .85) c.copy(w.f > .5 ? pal.froad : w.c > .5 ? pal.croad : pal.groad);
    else if (w.f > .5) c.copy(y > 3.4 ? pal.snow : pal.fort[Math.floor(j * 3)]);
    else if (w.c > .5) c.copy(pal.can[(Math.floor(y * 1.35) + (j < .15 ? 1 : 0)) % 4]);
    else c.copy(y > 1.6 ? pal.hill : pal.grass[Math.floor(j * 3)]);
    c.offsetHSL(0, 0, (j - .5) * .04);
    for (let k = 0; k < 3; k++) col.set([c.r, c.g, c.b], (i + k) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .95 }));
}
function road() {
  const N = 420, pos = [], col = [], idx = [], ts = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, p = curve.getPoint(t), tg = curve.getTangent(t), nx = -tg.z, nz = tg.x, L = Math.hypot(nx, nz) || 1;
    for (const s of [-1, 1]) { const x = p.x + nx / L * .5 * s, z = p.z + nz / L * .5 * s; pos.push(x, height(x, z) + .06, z); col.push(1, 1, 1); ts.push(t); }
    if (i < N) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.userData.ts = ts;
  m.userData.paint = upto => { const a = g.attributes.color, gold = C(0xffc94a), pale = C(0xfff3d6); for (let i = 0; i < ts.length; i++) { const c = ts[i] <= upto + 1e-4 ? gold : pale; a.setXYZ(i, c.r, c.g, c.b); } a.needsUpdate = true; };
  return m;
}
function props(scene) {
  const r = rng(42), dummy = new THREE.Object3D();
  /* 나무 (초원은 둥근 나무, 성채는 뾰족한 침엽수) */
  const leafG = new THREE.IcosahedronGeometry(.55, 0), pineG = new THREE.ConeGeometry(.5, 1.4, 6), trunkG = new THREE.CylinderGeometry(.09, .12, .5, 5);
  const leaf = new THREE.InstancedMesh(leafG, new THREE.MeshStandardMaterial({ color: 0x4fae4c, flatShading: true }), 90);
  const pine = new THREE.InstancedMesh(pineG, new THREE.MeshStandardMaterial({ color: 0x3f7f5a, flatShading: true }), 60);
  const trunk = new THREE.InstancedMesh(trunkG, new THREE.MeshStandardMaterial({ color: 0x8a5a3a, flatShading: true }), 150);
  const rock = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(.45, 0), new THREE.MeshStandardMaterial({ color: 0xb8673f, flatShading: true }), 50);
  let nl = 0, np = 0, nt = 0, nr = 0;
  for (let tries = 0; tries < 2500 && (nl < 90 || np < 60 || nr < 50); tries++) {
    const x = (r() - .5) * 17, z = 8 - r() * 53, d = roadDist(x, z); if (d < 1.9) continue;
    const y = height(x, z, d); if (y < .15) continue; const w = wts(z), s = .7 + r() * .6;
    if (w.g > .6 && nl < 90) { dummy.position.set(x, y + .55 + .4 * s, z); dummy.scale.set(s, s * (.9 + r() * .4), s); dummy.rotation.set(0, r() * 6, 0); dummy.updateMatrix(); leaf.setMatrixAt(nl++, dummy.matrix); }
    else if (w.f > .6 && np < 60) { dummy.position.set(x, y + .55 + .55 * s, z); dummy.scale.setScalar(s); dummy.rotation.set(0, r() * 6, 0); dummy.updateMatrix(); pine.setMatrixAt(np++, dummy.matrix); }
    else if (w.c > .6 && nr < 50) { dummy.position.set(x, y + .1, z); dummy.scale.set(s, s * .7, s); dummy.rotation.set(r(), r() * 6, r()); dummy.updateMatrix(); rock.setMatrixAt(nr++, dummy.matrix); continue; }
    else continue;
    if (nt < 150) { dummy.position.set(x, y + .25, z); dummy.scale.set(1, 1, 1); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); trunk.setMatrixAt(nt++, dummy.matrix); }
  }
  leaf.count = nl; pine.count = np; trunk.count = nt; rock.count = nr; scene.add(leaf, pine, trunk, rock);
  /* 물 */
  const water = new THREE.Mesh(new THREE.PlaneGeometry(90, 120), new THREE.MeshStandardMaterial({ color: 0x5cc3f0, roughness: .3, metalness: .1, transparent: true, opacity: .92 }));
  water.rotation.x = -Math.PI / 2; water.position.set(0, -.12, -18); scene.add(water);
  /* 구름 */
  const cloudM = new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true, transparent: true, opacity: .95 }), clouds = [];
  for (let i = 0; i < 7; i++) { const c = new THREE.Group(); for (let k = 0; k < 4; k++) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(.6 + r() * .5, 1), cloudM); b.position.set(k * .7 - 1, r() * .3, r() * .4); c.add(b); }
    c.position.set((i % 2 ? 1 : -1) * (11 + r() * 3), 3 + r() * 1.5, 6 - i * 8); c.userData.v = .2 + r() * .3; scene.add(c); clouds.push(c); }
  /* 내 진영 (천막) */
  const camp = new THREE.Group(), [cx, cz] = PTS[0], cy = height(cx, cz);
  const tent = new THREE.Mesh(new THREE.ConeGeometry(.9, 1.2, 4), new THREE.MeshStandardMaterial({ color: 0x3d9bff, flatShading: true })); tent.position.set(-1.6, .6, .6); tent.rotation.y = Math.PI / 4; camp.add(tent);
  const tent2 = tent.clone(); tent2.material = new THREE.MeshStandardMaterial({ color: 0xffcf4a, flatShading: true }); tent2.position.set(1.6, .55, .8); tent2.scale.setScalar(.85); camp.add(tent2);
  camp.position.set(cx, cy, cz); scene.add(camp);
  /* 성 (마지막 지점 뒤) */
  const castle = new THREE.Group(), stone = new THREE.MeshStandardMaterial({ color: 0xd8d2ee, flatShading: true }), roof = new THREE.MeshStandardMaterial({ color: 0xe0485c, flatShading: true });
  const wall = new THREE.Mesh(new THREE.BoxGeometry(5, 1.6, .8), stone); wall.position.y = .8; castle.add(wall);
  for (const x of [-2.6, 2.6, -1, 1]) { const big = Math.abs(x) > 2; const tw = new THREE.Mesh(new THREE.CylinderGeometry(big ? .6 : .45, big ? .65 : .5, big ? 2.6 : 3.4, 8), stone); tw.position.set(x, (big ? 2.6 : 3.4) / 2, big ? 0 : -.6); castle.add(tw);
    const rf = new THREE.Mesh(new THREE.ConeGeometry(big ? .75 : .6, 1.1, 8), roof); rf.position.set(x, (big ? 2.6 : 3.4) + .55, big ? 0 : -.6); castle.add(rf); }
  const gate = new THREE.Mesh(new THREE.BoxGeometry(1, 1.1, .2), new THREE.MeshStandardMaterial({ color: 0x5a3a2a })); gate.position.set(0, .55, .42); castle.add(gate);
  castle.position.set(0, height(0, -44.6), -44.6); scene.add(castle);
  return clouds;
}

function flag(color) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 1.6, 6), new THREE.MeshStandardMaterial({ color: 0xeeeeee })); pole.position.y = .8; g.add(pole);
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(.75, .45, 6, 1), new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, flatShading: true })); cloth.position.set(.4, 1.35, 0); g.add(cloth);
  g.userData.cloth = cloth; return g;
}

/* 지도 만들기. build/fit은 stage.js의 몬스터 만들기 함수 */
export function makeMap(build, fit, lightsFn) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9ed8ff); scene.fog = new THREE.Fog(0x9ed8ff, 26, 55);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x6aa35a, 1.25)); const sun = new THREE.DirectionalLight(0xfff2d8, 1.7); sun.position.set(6, 12, 5); scene.add(sun);
  scene.add(terrain()); const rd = road(); scene.add(rd); const clouds = props(scene);
  const cam = new THREE.PerspectiveCamera(40, 1, .1, 90);
  const M = { scene, cam, nodes: [], token: null, tokenT: 0, focus: new THREE.Vector2(0, 4), want: new THREE.Vector2(0, 4), sig: '', sel: -1, hud: null, labels: [], fx: [] };
  const selRing = new THREE.Mesh(new THREE.TorusGeometry(1.25, .07, 8, 40), new THREE.MeshBasicMaterial({ color: 0xffffff })); selRing.rotation.x = Math.PI / 2; scene.add(selRing); selRing.visible = false;
  M.pointAt = t => { const p = curve.getPoint(clamp(t, 0, 1)); return new THREE.Vector3(p.x, height(p.x, p.z) + .05, p.z); };
  M.nodeT = nodeT;
  /* data: { nodes:[{name,stars,state:'done'|'open'|'lock',enemy}], at, leader, regions:[{name,k}] } */
  M.set = (data, hud) => {
    M.hud = hud;
    const sig = JSON.stringify([data.nodes.map(n => n.state), data.leader && [data.leader.id, data.leader.rar, data.leader.w]]);
    if (sig === M.sig) return; const prev = M.nodes.map(n => n.state); M.sig = sig;
    M.nodes.forEach(n => scene.remove(n.g)); M.nodes = [];
    data.nodes.forEach((nd, k) => {
      const [x, z] = PTS[k + 1], y = height(x, z), g = new THREE.Group(); g.position.set(x, y, z); g.userData.node = k;
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.1, .3, 28), new THREE.MeshStandardMaterial({ color: nd.state === 'done' ? 0x4f8dff : nd.state === 'open' ? 0xff5d6c : 0x8f8aa6, flatShading: true }));
      disc.position.y = .1; g.add(disc);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(1.02, .06, 6, 36), new THREE.MeshBasicMaterial({ color: nd.state === 'done' ? 0xffcf4a : nd.state === 'open' ? 0xffffff : 0x5d5873 })); rim.rotation.x = Math.PI / 2; rim.position.y = .26; g.add(rim);
      const f = flag(nd.state === 'done' ? 0x3d7bff : 0xe23d50); f.position.set(-.75, .2, -.3); g.add(f);
      if (nd.state === 'done' && prev[k] && prev[k] !== 'done') { f.scale.y = .01; M.fx.push({ t0: performance.now(), f }); }
      let mon = null; if (nd.state !== 'done' && nd.enemy) { mon = fit(build(nd.enemy), 1.5, .25, .7, 1.6); mon.group.position.set(.2, .25, 0); mon.group.rotation.y = .3; g.add(mon.group); }
      if (nd.state === 'lock') g.traverse(o => { if (o.material && o.material.color && o !== disc) { o.material = o.material.clone(); o.material.color.multiplyScalar(.55); } });
      scene.add(g); M.nodes.push({ g, mon, state: nd.state, ph: k * .9, k, f, rim });
    });
    rd.userData.paint(data.nodes.reduce((m, n, k) => n.state === 'done' ? nodeT(k) : m, 0));
    /* 내 군대 대장 */
    if (M.token) scene.remove(M.token.group); M.token = null;
    if (data.leader) { const t = fit(build(data.leader), 1.4, .25, .65, 1.5); const ring = new THREE.Mesh(new THREE.TorusGeometry(.55, .05, 6, 28), new THREE.MeshBasicMaterial({ color: 0x4ad3ff })); ring.rotation.x = Math.PI / 2; ring.position.y = .04; t.group.add(ring); scene.add(t.group); M.token = t; }
    M.place(data.at, data.nodes);
    /* 이름표 */
    hud.innerHTML = ''; M.labels = [];
    data.nodes.forEach((nd, k) => { const el = document.createElement('div'); el.className = 'ml ' + nd.state; el.innerHTML = `<b>${nd.state === 'done' ? '🚩' : nd.state === 'lock' ? '🔒' : '⚔️'} ${nd.name}</b><i>${'★'.repeat(nd.stars)}</i>${nd.state === 'lock' && nd.need ? `<small>${nd.need} 이기면 열림</small>` : ''}`; hud.appendChild(el); M.labels.push({ el, v: new THREE.Vector3(PTS[k + 1][0], height(PTS[k + 1][0], PTS[k + 1][1]) + 2.1, PTS[k + 1][1]) }); });
    data.regions.forEach(rg => { const el = document.createElement('div'); el.className = 'ml region'; el.textContent = rg.name; hud.appendChild(el); const [x, z] = PTS[rg.k + 1]; M.labels.push({ el, v: new THREE.Vector3(x > 0 ? -5.2 : 5.2, 3.6, z - 1.5) }); });
    { const el = document.createElement('div'); el.className = 'ml camp'; el.textContent = '⛺ 내 진영'; hud.appendChild(el); M.labels.push({ el, v: new THREE.Vector3(PTS[0][0], 2, PTS[0][1] + .6) }); }
  };
  /* 지점 k에 서 있기 (적이 남아 있으면 조금 앞에서 대기) */
  M.standT = (k, nodes) => k < 0 ? .015 : nodes && nodes[k] && nodes[k].state !== 'done' ? nodeT(k) - .35 / (PTS.length - 1) : nodeT(k);
  M.place = (k, nodes) => { M.tokenT = M.standT(k, nodes || M.nodes); if (M.token) M.token.group.position.copy(M.pointAt(M.tokenT)); };
  M.select = k => { M.sel = k; selRing.visible = k >= 0; if (k >= 0) { const [x, z] = PTS[k + 1]; selRing.position.set(x, height(x, z) + .3, z); M.want.set(x * .35, z + 1); } };
  M.lookAtT = t => { const p = M.pointAt(t); M.want.set(p.x * .35, p.z + 1); };
  M.tick = (t, dt, rect, clip) => {
    M.focus.lerp(M.want, Math.min(1, dt * 4));
    cam.position.set(M.focus.x, 15.5, M.focus.y + 11.5); cam.lookAt(M.focus.x, 0, M.focus.y - 2); cam.updateMatrixWorld();
    M.nodes.forEach(n => { if (n.mon) { n.mon.update(t + n.ph); n.mon.group.position.y = .25 + Math.abs(Math.sin(t * 2 + n.ph)) * .08; } n.f.userData.cloth.rotation.y = Math.sin(t * 3 + n.ph) * .25; if (n.state === 'open') n.rim.scale.setScalar(1 + Math.sin(t * 4) * .06); });
    for (let i = M.fx.length - 1; i >= 0; i--) { const e = M.fx[i], p = Math.min(1, (performance.now() - e.t0) / 900); e.f.scale.y = Math.max(.01, 1 - Math.pow(1 - p, 3)); if (p >= 1) M.fx.splice(i, 1); }
    if (M.token && !M.walking) { M.token.update(t); M.token.group.position.y = M.pointAt(M.tokenT).y + Math.abs(Math.sin(t * 2.2)) * .06; }
    selRing.rotation.z = t; clouds.forEach(c => { c.position.x += c.userData.v * dt; if (c.position.x > 15) c.position.x = -15; if (Math.abs(c.position.x) < 10.5) c.position.x += Math.sign(c.position.x || 1) * 21; });
    /* 이름표 위치 */
    const v = new THREE.Vector3();
    M.labels.forEach(l => { v.copy(l.v).project(cam); const sx = rect.left + (v.x * .5 + .5) * rect.width, sy = rect.top + (-v.y * .5 + .5) * rect.height;
      const vis = v.z < 1 && sx > clip.x0 + 10 && sx < clip.x1 - 10 && sy - (l.h || (l.h = l.el.offsetHeight || 30)) > clip.y0 + 2 && sy < clip.y1 - 4;
      l.el.style.opacity = vis ? '' : 0; l.el.style.transform = `translate(${sx}px,${sy}px) translate(-50%,-100%)`; });
  };
  /* 행군: 현재 위치에서 지점 k까지 길을 따라 걷는다 */
  M.walk = (k, tween) => {
    const t0 = M.tokenT, t1 = M.standT(k, M.nodes); if (!M.token || Math.abs(t1 - t0) < 1e-3) { M.tokenT = t1; M.lookAtT(t1); return Promise.resolve(); }
    M.walking = true; const dur = clamp(Math.abs(t1 - t0) * (PTS.length - 1) * 650, 500, 2600), g = M.token.group;
    return tween(dur, p => { const e = p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2, tt = t0 + (t1 - t0) * e, pt = M.pointAt(tt), ah = M.pointAt(tt + Math.sign(t1 - t0) * .01);
      g.position.set(pt.x, pt.y + Math.abs(Math.sin(p * dur / 120)) * .22, pt.z); g.rotation.y = Math.atan2(ah.x - pt.x, ah.z - pt.z); M.token.update(performance.now() / 1000 * 2); M.tokenT = tt; M.lookAtT(tt);
      if (p >= 1) { M.walking = false; g.rotation.y = 0; } });
  };
  M.pick = (ndc) => { const rc = new THREE.Raycaster(); rc.setFromCamera(ndc, cam); const hits = rc.intersectObjects(M.nodes.map(n => n.g), true);
    if (hits.length) { let o = hits[0].object; while (o && o.userData.node == null) o = o.parent; if (o) return o.userData.node; }
    /* 지점 근처를 눌러도 인정 */
    let best = -1, bd = 1e9; const v = new THREE.Vector3(); M.nodes.forEach(n => { v.copy(n.g.position).project(cam); const d = Math.hypot(v.x - ndc.x, v.y - ndc.y); if (d < bd) { bd = d; best = n.k; } }); return bd < .16 ? best : -1; };
  return M;
}
