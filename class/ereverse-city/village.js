/* 섬 마을(비스듬히 내려다보기): 도로는 미리 깔려 있고 학생은 빈 집터만 고른다. 반마다 섬 하나.
   three.js(전역 THREE), models.js, house.js 가 먼저 로드되어 있어야 한다. */
var EreverseVillage = (function () {
"use strict";
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const C = 4, N = 10;                       // 칸 크기, 가로·세로 칸 수
const isRoad = i => i % 3 === 0;           // 0,3,6,9번 줄이 도로
const at = i => (i - (N - 1) / 2) * C;
/* 집터 36곳: 위 왼쪽부터 1번. 어느 집터든 도로에 닿는다 */
const LOTS = [];
for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (!isRoad(r) && !isRoad(c)) LOTS.push({ n: LOTS.length + 1, x: at(c), z: at(r), r, c });

let host, renderer, scene, camera, built = false, running = false, raf = 0, lotGroup, onPick = null, last = 0, sig = "";
let zoom = 1, cx = 0, cz = 0, lotHits = [], movers = [], fx = [];
const mats = {};
const mat = (c, o) => mats[c + JSON.stringify(o || "")] || (mats[c + JSON.stringify(o || "")] = new THREE.MeshLambertMaterial(Object.assign({ color: c }, o)));
function mesh(parent, geo, m, x, y, z, ry) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); if (ry) o.rotation.y = ry; o.castShadow = o.receiveShadow = true; parent.add(o); return o; }
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
function rng(a) { return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; }

function tree(parent, x, z, s, kind) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); parent.add(g);
  mesh(g, new THREE.CylinderGeometry(0.12, 0.17, 0.8, 7), mat(0x8a5a32), 0, 0.4, 0);
  if (kind === 1) { mesh(g, new THREE.ConeGeometry(0.7, 1.2, 9), mat(0x2f8a4e), 0, 1.15, 0); mesh(g, new THREE.ConeGeometry(0.52, 1, 9), mat(0x3aa35b), 0, 1.75, 0); }
  else mesh(g, EreverseModels.cloudGeo(0.68, 1), mat(kind === 2 ? 0xf4a8c4 : 0x58b04a), 0, 1.3, 0);
}
function car(color) {
  const g = new THREE.Group();
  mesh(g, box(1.1, 0.3, 0.6), mat(color), 0, 0.33, 0); mesh(g, box(0.56, 0.26, 0.54), mat(0xdff1ff), -0.06, 0.6, 0); mesh(g, box(0.58, 0.06, 0.56), mat(color), -0.06, 0.76, 0);
  [[-0.36, 0.3], [0.36, 0.3], [-0.36, -0.3], [0.36, -0.3]].forEach(p => mesh(g, new THREE.CylinderGeometry(0.14, 0.14, 0.1, 10).rotateX(Math.PI / 2), mat(0x2b2f38), p[0], 0.18, p[1]));
  return g;
}
function person(color) {
  const g = new THREE.Group();
  mesh(g, new THREE.CylinderGeometry(0.12, 0.18, 0.45, 8), mat(color), 0, 0.4, 0); mesh(g, new THREE.SphereGeometry(0.16, 10, 8), mat(0xf1c9a5), 0, 0.78, 0);
  mesh(g, new THREE.SphereGeometry(0.17, 10, 8, 0, 6.29, 0, 1.5), mat(0x3b2a20), 0, 0.81, 0);
  return g;
}
function boat() { const g = new THREE.Group(); mesh(g, box(3.2, 0.5, 1.2), mat(0xfdfdfd), 0, 0.25, 0); mesh(g, new THREE.ConeGeometry(0.6, 1, 4).rotateZ(-Math.PI / 2), mat(0xfdfdfd), 2.1, 0.25, 0); mesh(g, box(1.6, 0.5, 0.9), mat(0x8fc4ee), -0.3, 0.75, 0); mesh(g, box(1.2, 0.12, 0.95), mat(0xe25c4f), -0.3, 1.06, 0); return g; }
function plane() { const g = new THREE.Group(); mesh(g, box(3, 0.6, 0.6), mat(0xfafafa), 0, 0, 0); mesh(g, box(0.8, 0.12, 4.2), mat(0xe2463f), 0.2, 0.15, 0); mesh(g, box(0.5, 0.1, 1.6), mat(0xe2463f), -1.3, 0.1, 0); mesh(g, box(0.5, 0.8, 0.1), mat(0xe2463f), -1.35, 0.6, 0); return g; }
function cloud() { const g = new THREE.Group(); mesh(g, EreverseModels.cloudGeo(2, 1), mat(0xffffff, { transparent: true, opacity: 0.85 }), 0, 0, 0).castShadow = false; g.scale.y = 0.45; return g; }

function build() {
  scene = new THREE.Scene(); scene.background = new THREE.Color(0x3fb0dd);
  camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 400);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8aa86a, 0.75));
  const sun = new THREE.DirectionalLight(0xfff1d6, 0.75); sun.position.set(-30, 55, 20); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38 }); sun.shadow.bias = -0.0005; scene.add(sun);
  const half = N * C / 2, R = rng(11);
  /* 섬: 얕은 바다 → 모래 → 풀 */
  const slab = (s, h, y, c) => { const sh = new THREE.Shape(), k = 6, a = s / 2; sh.moveTo(-a + k, -a); sh.lineTo(a - k, -a); sh.quadraticCurveTo(a, -a, a, -a + k); sh.lineTo(a, a - k); sh.quadraticCurveTo(a, a, a - k, a); sh.lineTo(-a + k, a); sh.quadraticCurveTo(-a, a, -a, a - k); sh.lineTo(-a, -a + k); sh.quadraticCurveTo(-a, -a, -a + k, -a); mesh(scene, new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2), mat(c), 0, y - h, 0); };
  slab(N * C + 18, 0.3, -0.75, 0x86dbe8); slab(N * C + 13, 0.5, -0.35, 0xf2dfa6); slab(N * C + 7, 0.6, 0, 0x8fce5a);
  /* 도로 */
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    const x = at(c), z = at(r), rr = isRoad(r), rc = isRoad(c);
    if (!rr && !rc) continue;
    mesh(scene, box(C, 0.06, C), mat(0x6f7884), x, 0.03, z);
    if (rr && rc) continue;
    for (const d of [-1, 0, 1]) mesh(scene, box(rr ? 0.6 : 0.14, 0.02, rr ? 0.14 : 0.6), mat(0xf7f3df), x + (rr ? d * 1.3 : 0), 0.07, z + (rr ? 0 : d * 1.3));
    for (const s of [-1, 1]) mesh(scene, box(rr ? C : 0.5, 0.1, rr ? 0.5 : C), mat(0xd9d4c6), x + (rr ? 0 : s * 1.75), 0.08, z + (rr ? s * 1.75 : 0));
  }
  /* 섬 둘레의 나무·바위·야자 */
  for (let i = 0; i < 150; i++) {
    const side = i % 4, t = (R() - 0.5) * (N * C + 2), o = half + 0.8 + R() * 1.8;
    const x = side === 0 ? t : side === 1 ? o : side === 2 ? t : -o, z = side === 0 ? -o : side === 1 ? t : side === 2 ? o : t;
    if (R() < 0.12) mesh(scene, new THREE.DodecahedronGeometry(0.35 + R() * 0.4), mat(0x9aa0a6), x, 0.25, z); else tree(scene, x, z, 0.7 + R() * 0.45, R() < 0.45 ? 1 : R() < 0.12 ? 2 : 0);
  }
  mesh(scene, box(2, 0.18, 7), mat(0xb98a52), 6, -0.15, half + 7.5);
  lotGroup = new THREE.Group(); scene.add(lotGroup);
  /* 움직이는 것들 */
  const E = half - 2;
  const roadZ = [at(0), at(3), at(6), at(9)];
  [0xf2c230, 0xe25c4f, 0x4f8fe0, 0xffffff, 0x58b98a, 0x9b7bd8].forEach((col, i) => {
    const m = car(col), along = i % 2, line = roadZ[i % 4], dir = i % 3 ? 1 : -1, off = dir * 0.6; scene.add(m);
    movers.push(t => { const p = ((t * 3.2 * dir + i * 13) % (E * 2) + E * 2) % (E * 2) - E; if (along) { m.position.set(line - off, 0, p); m.rotation.y = -dir * Math.PI / 2; } else { m.position.set(p, 0, line + off); m.rotation.y = dir > 0 ? 0 : Math.PI; } });
  });
  for (let i = 0; i < 14; i++) {
    const m = person([0xd95f4b, 0x3f7fc4, 0x2e9d6b, 0xe0a82f, 0x7b5bc4][i % 5]), line = roadZ[(i + 1) % 4] + (i % 2 ? 1.75 : -1.75), along = i % 3 === 0; scene.add(m);
    movers.push(t => { const u = t * 0.7 + i * 5.3, p = Math.abs((u % (E * 4)) - E * 2) - E; m.position.set(along ? line : p, 0.13 + Math.abs(Math.sin(t * 8 + i)) * 0.05, along ? p : line); });
  }
  const b = boat(); scene.add(b); movers.push(t => { const a = t * 0.07; b.position.set(Math.cos(a) * (half + 14), -0.7, Math.sin(a) * (half + 14)); b.rotation.y = -a - Math.PI / 2; });
  const pl = plane(); scene.add(pl); movers.push(t => { const p = ((t * 5) % 160) - 80; pl.position.set(p, 13, -p * 0.3 - 8); pl.rotation.y = 0.29; });
  for (let i = 0; i < 4; i++) { const c = cloud(); scene.add(c); movers.push(t => c.position.set(((t * (0.5 + i * 0.12) + i * 27) % 100) - 50, 15, -30 + i * 19)); }
}

/* d: { lots: { 번호: {nick, wall, mine} }, canPick } */
function setData(d) {
  if (!built) return;
  const s = JSON.stringify(d); if (s === sig) return; sig = s;
  EreverseModels.dispose(lotGroup); lotGroup.clear(); lotHits = []; fx = [];
  const R = rng(5);
  LOTS.forEach(l => {
    const o = d.lots[l.n], g = new THREE.Group(); g.position.set(l.x, 0, l.z); lotGroup.add(g);
    mesh(g, box(C - 0.3, 0.08, C - 0.3), mat(o ? (o.mine ? 0xffdc6b : 0x79c24e) : d.canPick ? 0xd8ee9a : 0xa9d977), 0, 0.04, 0);
    lotHits.push(mesh(g, box(C, 0.2, C), mat(0, { visible: false }), 0, 0.1, 0)); lotHits[lotHits.length - 1].userData.lot = l.n;
    if (o) {
      if (o.wall) { const h = EreverseHouse.model(o.wall); h.scale.setScalar(2.5); h.position.set(0, 0.06, -0.25); g.add(h); }
      else { mesh(g, new THREE.ConeGeometry(0.9, 1.1, 4), mat(0xf28a5c), 0, 0.63, -0.3, Math.PI / 4); }
      tree(g, -1.5, 1.3, 0.55, R() < 0.3 ? 2 : 0);
      const sp = EreverseModels.nameSprite((o.mine ? "⭐ " : "") + o.nick, 4.8, 1.2); sp.position.set(0, 2.6, 0); sp.material.depthTest = false; sp.renderOrder = 5; g.add(sp);
    } else {
      mesh(g, box(0.14, 0.8, 0.14), mat(0x8a5a32), 0, 0.45, 0.4); mesh(g, box(1.2, 0.7, 0.14), mat(0xfff6dc), 0, 1.05, 0.4);
      const sp = EreverseModels.nameSprite(l.n + "번", 2.6, 0.65); sp.position.set(0, 1.8, 0.4); g.add(sp);
      if (d.canPick) { const a = mesh(g, new THREE.ConeGeometry(0.3, 0.6, 8), mat(0xffc93c, { emissive: 0x8a6500 }), 0, 2.7, 0.4); a.rotation.x = Math.PI; fx.push(t => a.position.y = 2.6 + Math.sin(t * 3 + l.n) * 0.2); }
    }
  });
}
function place() {
  const w = host.clientWidth || 1, h = host.clientHeight || 1, view = Math.max(42, 58 / (w / h)) / zoom, vw = view * (w / h);
  Object.assign(camera, { left: -vw / 2, right: vw / 2, top: view / 2, bottom: -view / 2 }); camera.updateProjectionMatrix();
  camera.position.set(cx + 70, 66, cz + 70); camera.lookAt(cx, 0, cz);
}
function resize() { if (!built) return; const w = host.clientWidth, h = host.clientHeight; if (w && h) { renderer.setSize(w, h, false); place(); } }
function frame(now) {
  if (!running) return; raf = requestAnimationFrame(frame);
  const t = reduce ? 0 : now / 1000; movers.forEach(f => f(t)); fx.forEach(f => f(t)); renderer.render(scene, camera);
}
function wire() {
  const el = renderer.domElement, pts = new Map(); let moved = 0, pinch = 0;
  const pan = (dx, dy) => { const k = (camera.right - camera.left) / host.clientWidth; /* 화면의 오른쪽·아래가 땅의 어느 방향인지 */
    cx -= (dx * 0.707 + dy * 1.32) * k; cz -= (-dx * 0.707 + dy * 1.32) * k; cx = Math.max(-24, Math.min(24, cx)); cz = Math.max(-24, Math.min(24, cz)); place(); };
  const setZoom = z => { zoom = Math.max(0.8, Math.min(3.5, z)); place(); };
  el.addEventListener("pointerdown", e => { pts.set(e.pointerId, [e.clientX, e.clientY]); el.setPointerCapture(e.pointerId); if (pts.size === 1) moved = 0; pinch = 0; });
  el.addEventListener("pointermove", e => {
    const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    if (pts.size === 1) pan(dx, dy); else { const a = [...pts.values()], d2 = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); if (pinch) setZoom(zoom * d2 / pinch); pinch = d2; moved = 99; }
  });
  const up = e => {
    if (!pts.delete(e.pointerId) || pts.size || moved > 8 || e.type !== "pointerup") return;
    const r = el.getBoundingClientRect(), ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), camera);
    const hit = ray.intersectObjects(lotHits)[0]; if (hit && onPick) onPick(hit.object.userData.lot);
  };
  el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
  el.addEventListener("wheel", e => { e.preventDefault(); setZoom(zoom * Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
}
return {
  LOTS: LOTS.length, lotList: LOTS, kit: { mat, mesh, box, tree, car, cloud, boat, plane, C, N, isRoad, at },
  mount(el, pick) {
    if (built) return true; host = el; onPick = pick;
    try { renderer = new THREE.WebGLRenderer({ antialias: true }); } catch (e) { return false; }
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.setAttribute("aria-label", "섬 마을. 끌어서 움직이고, 빈 집터를 눌러 고르세요."); renderer.domElement.style.cssText = "display:block;width:100%;height:100%;touch-action:none";
    el.appendChild(renderer.domElement); build(); built = true; wire(); new ResizeObserver(resize).observe(el);
    return true;
  },
  setData, resize,
  start() { if (!built || running) return; running = true; resize(); raf = requestAnimationFrame(frame); },
  stop() { running = false; cancelAnimationFrame(raf); },
  _screen(n) { const l = LOTS[n - 1], v = new THREE.Vector3(l.x, 0.1, l.z).project(camera), r = renderer.domElement.getBoundingClientRect(); return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height }; }
};
})();
