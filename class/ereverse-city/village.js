/* 섬 마을(비스듬히 내려다보기): 길은 미리 깔려 있고 학생은 빈 집터만 고른다. 반마다 섬 하나.
   three.js(전역 THREE), models.js, house.js, avatar.js, land.js 가 먼저 로드되어 있어야 한다. */
var EreverseVillage = (function () {
"use strict";
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const L = () => EreverseLand, LOTS = 36;
let host, renderer, scene, camera, built = false, running = false, raf = 0, lotGroup, onPick = null, last = 0, sig = "";
let zoom = 1, cx = 0, cz = 0, lotHits = [], movers = [], fx = [], world = null, cur = null, look = null, seaY = -0.55, W = null, shown = null, folk = [];
const mat = (c, o) => L().mat(c, o), mesh = (...a) => L().mesh(...a), box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
/* 탈것도 단계에 맞춰: 3 매끈한 자율주행차, 4 떠다니는 비행차 */
function car(color, era) {
  const g = new THREE.Group();
  if (era === 5) {                                      // 증기 자동차
    mesh(g, box(1, 0.2, 0.5), mat(0x3a2f2a), 0, 0.34, 0); mesh(g, new THREE.CylinderGeometry(0.2, 0.2, 0.55, 12).rotateZ(Math.PI / 2), mat(color), 0.3, 0.55, 0); mesh(g, box(0.45, 0.42, 0.5), mat(color), -0.25, 0.64, 0); mesh(g, box(0.62, 0.06, 0.62), mat(0xf3e6c8), -0.25, 0.92, 0); mesh(g, new THREE.CylinderGeometry(0.07, 0.05, 0.3, 8), mat(0xd9a441), 0.42, 0.85, 0);
    [[-0.34, 0.3], [0.36, 0.3], [-0.34, -0.3], [0.36, -0.3]].forEach(p => mesh(g, new THREE.TorusGeometry(0.18, 0.045, 6, 14), mat(0xd9a441), p[0], 0.22, p[1])); return g;
  }
  if (era === 6) {                                      // 날개 달린 구름 마차
    mesh(g, new THREE.SphereGeometry(1, 14, 10), mat(0xfdfbf6), 0, 0.62, 0).scale.set(0.62, 0.26, 0.34); mesh(g, new THREE.SphereGeometry(1, 12, 8), mat(color), 0, 0.78, 0).scale.set(0.34, 0.24, 0.26); mesh(g, new THREE.TorusGeometry(1, 0.05, 6, 28).rotateX(Math.PI / 2), mat(0xf0bf4a, { emissive: 0x9a6a10, emissiveIntensity: 0.5 }), 0, 0.6, 0).scale.set(0.64, 1, 0.36);
    [-1, 1].forEach(s => { const w = mesh(g, new THREE.SphereGeometry(1, 10, 8), mat(0xffffff), -0.1, 0.78, s * 0.48); w.scale.set(0.26, 0.06, 0.34); w.rotation.x = -s * 0.5; }); [[0.3, 0.1], [-0.3, -0.08], [0, 0.12], [-0.5, 0.05]].forEach(p => mesh(g, new THREE.SphereGeometry(0.18, 8, 6), mat(0xffffff, { transparent: true, opacity: 0.85 }), p[0], 0.3, p[1]).castShadow = false); return g;
  }
  if (era === 7) era = 4;
  if (era >= 3) {
    const up = era === 4 ? 0.34 : 0, b = new THREE.SphereGeometry(1, 16, 10);
    mesh(g, b, mat(era === 4 ? color : 0xffffff), 0, 0.36 + up, 0).scale.set(0.72, 0.24, 0.38); mesh(g, b, mat(0x35506e, { emissive: 0x143a55 }), 0.04, 0.5 + up, 0).scale.set(0.45, 0.24, 0.3);
    const line = mesh(g, new THREE.TorusGeometry(1, 0.05, 6, 28).rotateX(Math.PI / 2), mat(era === 4 ? 0x8ff4ff : color, { emissive: era === 4 ? 0x22d4f4 : color, emissiveIntensity: 0.8 }), 0, 0.34 + up, 0); line.scale.set(0.74, 1, 0.4);
    if (era === 4) { const f = mesh(g, new THREE.CylinderGeometry(0.5, 0.25, 0.3, 14), mat(0x8ff4ff, { emissive: 0x22d4f4, transparent: true, opacity: 0.4 }), 0, 0.34, 0); f.castShadow = false; }
    return g;
  }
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
  scene = new THREE.Scene();
  camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 500);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x66805a, 0.6); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffeccb, 0.66); sun.position.set(-35, 60, 18); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, far: 200 }); sun.shadow.bias = -0.0006; scene.add(sun);
  const sea = mesh(scene, new THREE.PlaneGeometry(600, 600).rotateX(-Math.PI / 2), mat(0x2f9fd0, { transparent: true, opacity: 0.86 }), 0, seaY, 0); sea.castShadow = false; look = { scene: scene, sea: sea, hemi: hemi, sun: sun };
  lotGroup = new THREE.Group(); scene.add(lotGroup);
}
/* 반이 바뀌면 그 반의 섬을 새로 만든다 */
function buildWorld(cls, era) {
  L().sky(look, era);
  if (world) { scene.remove(world); EreverseModels.dispose(world); }
  world = new THREE.Group(); scene.add(world); movers = []; folk = []; cur = L().villageBase(world, cls, true, era); cur.cls = cls; cur.era = era;
  const H = cur.land.height, v = cur.layout, g = v.gate;
  for (let i = 0; i < 9; i++) mesh(world, box(2.4, 0.18, 0.75), mat([0, i % 2 ? 0xb98a52 : 0xa87b46, 0xc3c9d0, 0xf4f7ff, 0xf4f7ff, i % 2 ? 0x9c5a44 : 0xb06a50, 0xfdfbf6, 0x4a35a0][era]), g[0], 0.42, g[1] + i * 0.85);
  [1, 4, 8].forEach(i => [-1.1, 1.1].forEach(x => mesh(world, L().cyl(0.14, 0.14, 1.6, 6), era === 5 ? mat(0x3a4350) : era === 6 ? mat(0xf0bf4a, { emissive: 0x9a6a10 }) : era >= 3 ? mat(0x6ff2ff, { emissive: 0x22c4e4 }) : mat(0x7a5230), g[0] + x, -0.15, g[1] + i * 0.85)));
  [4, 14, 24].forEach(i => { const p = v.spine[Math.min(i, v.spine.length - 1)]; L().lamp(world, p[0] + 1.7, H(p[0] + 1.7, p[1]), p[1], era); });
  if (era > 1) for (let i = 4; i < v.loop.length; i += 9) { const a = v.loop[i], b = v.loop[i - 1], l = Math.hypot(a[0] - b[0], a[1] - b[1]), x = a[0] - (a[1] - b[1]) / l * 1.8, z = a[1] + (a[0] - b[0]) / l * 1.8; if (!v.lots.some(q => Math.hypot(q.x - x, q.z - z) < 2.8)) L().lamp(world, x, H(x, z), z, era); }
  L().bake(world);
  [0xe25c4f, 0x4f8fe0, 0x58b98a].forEach((col, i) => {
    const m = car(col, era); world.add(m); const n = v.loop.length;
    movers.push(t => { const u = (t * 2.2 + i * n / 3) % n, a = v.loop[Math.floor(u)], b = v.loop[(Math.floor(u) + 1) % n], f = u % 1, x = a[0] + (b[0] - a[0]) * f, z = a[1] + (b[1] - a[1]) * f; m.position.set(x, H(x, z) + 0.05, z); m.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]); });
  });
  for (let i = 0; i < 12; i++) {
    const line = i % 2 ? v.cross : v.spine, m = person([0xd95f4b, 0x3f7fc4, 0x2e9d6b, 0xe0a82f, 0x7b5bc4][i % 5]); world.add(m); folk.push(m);
    movers.push(t => { const n = line.length - 1, u = Math.abs(((t * 0.55 + i * 3.7) % (n * 2)) - n), k = Math.min(n - 1, Math.floor(u)), f = u - k, x = line[k][0] + (line[k + 1][0] - line[k][0]) * f + (i % 3 - 1) * 0.5, z = line[k][1] + (line[k + 1][1] - line[k][1]) * f; m.position.set(x, H(x, z) + 0.08 + Math.abs(Math.sin(t * 8 + i)) * 0.05, z); });
  }
  const b = boat(); world.add(b); movers.push(t => { const a = t * 0.05; b.position.set(Math.cos(a) * 50, seaY + 0.05, Math.sin(a) * 50); b.rotation.y = -a - Math.PI / 2; });
  const pl = plane(); world.add(pl); movers.push(t => { const p = ((t * 5) % 160) - 80; pl.position.set(p, 20, -p * 0.3 - 8); pl.rotation.y = 0.29; });
  for (let i = 0; i < 4; i++) { const c = cloud(); world.add(c); movers.push(t => c.position.set(((t * (0.5 + i * 0.12) + i * 29) % 110) - 55, 20, -34 + i * 22)); }
}

/* d: { lots: { 번호: {nick, wall, h:{wall,u,m}, look, mine} }, canPick } */
function setData(d) {
  if (!built) return;
  const s = JSON.stringify(d); if (s === sig) return; sig = s;
  const era = L().style(d.era), moved = !cur || cur.cls !== d.cls; if (!cur || cur.cls !== d.cls || cur.era !== era) buildWorld(d.cls, era);
  EreverseModels.dispose(lotGroup); lotGroup.clear(); lotHits = []; fx = [];
  const H = cur.land.height, R = L().rng(d.cls + 3), still = new THREE.Group(); lotGroup.add(still);
  cur.layout.lots.forEach(l => {
    const o = d.lots[l.n], g = new THREE.Group(); g.position.set(l.x, H(l.x, l.z), l.z); g.rotation.y = Math.round(l.face / 0.785) * 0.785 * 0.5; still.add(g);
    const pad = mesh(g, L().cyl(2.75, 2.85, 0.14, 11), mat(o ? (o.mine ? 0xffdc6b : [0, 0x8fc655, 0x8fc655, 0x8fe0a0, 0x58d6b4, 0x9ab85a, 0xa6e08a, 0x8a70e0][era]) : d.canPick ? 0xe6ee9a : 0xb5d672), 0, 0.09, 0); pad.scale.z = 0.86;
    const hit = mesh(lotGroup, box(4.6, 3, 4.6), mat(0, { visible: false }), l.x, H(l.x, l.z) + 1, l.z); hit.castShadow = false; hit.userData.lot = l.n; lotHits.push(hit);
    if (o) {
      const yard = o.h && (o.h.u.fence || o.h.m.length);
      if (o.wall) { const h = EreverseHouse.model(o.h || o.wall); h.scale.setScalar(2.5); h.position.set(0, 0.15, -0.35); g.add(h); }
      else mesh(g, new THREE.ConeGeometry(1.1, 1.4, 5), mat(0xf28a5c), 0, 0.85, -0.3, l.n);
      if (!yard) L().tree(g, -1.8, 0.1, 1.2, 0.6, L().treeKind(era, R() * 0.99, R()));
      if (o.look) { const a = EreverseAvatar.model(o.look, 0.42); a.scale.setScalar(o.mine ? 1.05 : 0.85); a.position.set(1.15, 0.15, 2.5); g.add(a);
        g.updateMatrixWorld(true); const top = new THREE.Box3().setFromObject(a), s2 = EreverseModels.nameSprite(o.nick, 1.4, 0.35); s2.position.set((top.min.x + top.max.x) / 2, top.max.y + 0.25, (top.min.z + top.max.z) / 2); s2.userData.near = 12; s2.visible = false; lotGroup.add(s2); }   // 집 앞에 선 아바타
      if (!yard) [-1, 0, 1].forEach(i => mesh(g, new THREE.IcosahedronGeometry(0.14, 0), mat([0xff7aa8, 0xffd33d, 0xffffff][i + 1]), 1.3 + i * 0.35, 0.28, 1.4));
      const sp = EreverseModels.nameSprite((o.mine ? "⭐ " : "") + o.nick, 4.8, 1.2); sp.position.set(l.x, H(l.x, l.z) + (o.h && o.h.u.roof ? 4 : 2.9), l.z); sp.material.depthTest = false; sp.renderOrder = 5; lotGroup.add(sp);
    } else {
      mesh(g, box(0.14, 0.8, 0.14), mat(0x8a5a32), 0, 0.5, 0.4); mesh(g, box(1.2, 0.7, 0.14), mat(0xfff6dc), 0, 1.05, 0.4);
      const sp = EreverseModels.nameSprite(l.n + "번", 2.6, 0.65); sp.position.set(l.x, H(l.x, l.z) + 1.9, l.z); lotGroup.add(sp);
      if (d.canPick) { const a = mesh(lotGroup, new THREE.ConeGeometry(0.35, 0.7, 8), mat(0xffc93c, { emissive: 0x8a6500 }), l.x, 3, l.z); a.rotation.x = Math.PI; a.userData.keep = true; const y = H(l.x, l.z) + 2.9; fx.push(t => a.position.y = y + Math.sin(t * 3 + l.n) * 0.2); }
    }
  });
  L().bake(still); shown = d; if (W) { if (moved || !W.placed) toGate(); W.refresh(); }
}
/* ---------- 걸어서 구경하기 (조종은 walk.js) ---------- */
function toGate() { const g = cur.layout.gate; W.put([g[0], g[1] + 4.6], [g[0], g[1] - 10]); }
function toHome() {
  const n = Object.keys(shown.lots).find(k => shown.lots[k].mine), l = n && cur.layout.lots[n - 1]; if (!l) return toGate();
  const k = 3.9 / Math.hypot(l.road[0] - l.x, l.road[1] - l.z); W.put([l.x + (l.road[0] - l.x) * k, l.z + (l.road[1] - l.z) * k], l.road);
}
/* 집마다 부딪히는 크기. 옆집으로 가는 길이 바짝 지나가면 조금 줄인다 */
function thick(l) { return Math.max(0.3, Math.min(1.7, ...cur.layout.lots.filter(o => o !== l && Math.hypot(o.x - l.x, o.z - l.z) < 16).map(o => Math.min(...o.path.map(p => Math.hypot(p[0] - l.x, p[1] - l.z))) - 0.35))); }
function walker() {
  return W || (W = EreverseWalk.create({
    host: host, scene: scene, renderer: renderer, eye: 1.7, speed: 5.5, see: 26, far: 26, size: 0.85,
    height(x, z) { const g = cur.layout.gate; if (Math.abs(x - g[0]) < 0.95 && z > g[1] - 0.6 && z < g[1] + 7.4) return Math.max(0.52, cur.land.height(x, z) + 0.12); return Math.max(0.08, cur.land.height(x, z)) + 0.12; },
    solids: () => cur.layout.lots.filter(l => shown.lots[l.n]).map(l => ({ x: l.x, z: l.z, r: thick(l), h: 3 })).concat(cur.trees.map(p => ({ x: p[0], z: p[1], r: 0.45, h: 1.6 }))),
    spots: () => cur.layout.lots.map(l => { const o = shown.lots[l.n]; return o ? { id: l.n, x: l.x, z: l.z, r: thick(l) + 0.55, near: 5, auto: true, label: o.mine ? "🏠 우리 집에 들어가기" : "🏠 " + o.nick + "의 집에 놀러 가기" } : shown.canPick ? { id: l.n, x: l.x, z: l.z, r: 1, near: 3.2, label: "🏡 " + l.n + "번을 내 집터로 고르기" } : null; }).filter(Boolean)
      .concat([{ id: "gate", x: cur.layout.gate[0], z: cur.layout.gate[1] + 7.4, r: 1.3, near: 5, auto: true, label: "🌉 다리 건너 본도로 가기" }]),
    paths: () => { const v = cur.layout, g = v.gate, on = v.lots.filter(l => shown.lots[l.n] || shown.canPick); return {
      lines: [{ pts: v.loop.concat([v.loop[0]]), w: 1.05 }, { pts: [[g[0], g[1] + 7.4], [g[0], g[1] + 5], [g[0], g[1] + 2.5]].concat(v.spine), w: 0.95 }, { pts: v.cross, w: 0.95 }].concat(on.map(l => ({ pts: l.path, w: 0.7 }))),
      rooms: on.map(l => ({ x: l.x, z: l.z, r: 2.9 })) }; },
    labels: () => lotGroup.children.filter(o => o.isSprite)
  }));
}
function place() {
  const w = host.clientWidth || 1, h = host.clientHeight || 1, view = Math.max(56, 80 / (w / h)) / zoom, vw = view * (w / h);
  Object.assign(camera, { left: -vw / 2, right: vw / 2, top: view / 2, bottom: -view / 2 }); camera.updateProjectionMatrix();
  camera.position.set(cx + 90, 88, cz + 90); camera.lookAt(cx, 0, cz);
}
function resize() { if (!built) return; const w = host.clientWidth, h = host.clientHeight; if (w && h) { if (W && W.on) return W.resize(); renderer.setSize(w, h, false); place(); } }
function frame(now) {
  if (!running) return; raf = requestAnimationFrame(frame);
  const t = reduce ? 0 : now / 1000; movers.forEach(f => f(t)); fx.forEach(f => f(t)); const w = W && W.on; if (w) W.step(now); renderer.render(scene, w ? W.camera : camera);
}
function wire() {
  const el = renderer.domElement, pts = new Map(); let moved = 0, pinch = 0;
  const pan = (dx, dy) => { const k = (camera.right - camera.left) / host.clientWidth; /* 화면의 오른쪽·아래가 땅의 어느 방향인지 */
    cx -= (dx * 0.707 + dy * 1.32) * k; cz -= (-dx * 0.707 + dy * 1.32) * k; cx = Math.max(-34, Math.min(34, cx)); cz = Math.max(-34, Math.min(34, cz)); place(); };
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
  LOTS: LOTS, kit: { car: car, cloud: cloud, boat: boat, plane: plane, person: person },
  mount(el, pick) {
    if (built) return true; host = el; onPick = pick;
    try { renderer = new THREE.WebGLRenderer({ antialias: true }); } catch (e) { return false; }
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.setAttribute("aria-label", "섬 마을. 끌어서 움직이고, 빈 집터를 눌러 고르세요."); renderer.domElement.style.cssText = "display:block;width:100%;height:100%;touch-action:none";
    el.appendChild(renderer.domElement); build(); built = true; wire(); new ResizeObserver(resize).observe(el);
    return true;
  },
  setData, resize,
  /* at: "gate" 부두에서, "home" 내 집 앞에서, 없으면 서 있던 자리에서 */
  walk(o, at) { if (!built || !cur) return; walker(); if (at === "gate") toGate(); else if (at === "home" || !W.placed) toHome(); W.start(o); folk.forEach(m => m.scale.setScalar(1.7)); },
  walkOff() { if (W && W.on) { W.stop(); folk.forEach(m => m.scale.setScalar(1)); resize(); } },
  walker: () => W, trail: () => cur.layout.loop,
  start() { if (!built || running) return; running = true; resize(); raf = requestAnimationFrame(frame); },
  stop() { running = false; cancelAnimationFrame(raf); },
  _screen(n) { const l = cur.layout.lots[n - 1], v = new THREE.Vector3(l.x, cur.land.height(l.x, l.z) + 0.6, l.z).project(camera), r = renderer.domElement.getBoundingClientRect(); return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height }; }
};
})();
