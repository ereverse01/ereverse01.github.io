/* 1인칭으로 걸어 다니기. 본도(hub.js)와 섬 마을(village.js)이 함께 쓴다. 장면은 그대로 두고 카메라와 조종만 맡는다.
   three.js 가 먼저 로드되어 있어야 한다.
   world: { host, scene, renderer, height(x,z) → 숫자(못 가는 곳은 null), solids() → [{x,z,r,h}], spots() → [{id,x,z,r,near,label,auto}], labels() → [이름표], see(안개·이름표 거리), far(이름표 거리), eye, speed, size(친구 아바타 크기) }
   paths() → { lines: [{ pts, w(반 너비) }], rooms: [{x,z,r}] }: 걸을 수 있는 길과 광장
   opts: { onEnter(id), onExit(), goal() → {id,label}|null, note } */
var EreverseWalk = (function () {
"use strict";
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches, coarse = matchMedia("(pointer: coarse)").matches;
const CSS = `.wk{position:absolute;inset:0;touch-action:none;user-select:none;-webkit-user-select:none;cursor:grab;z-index:3;outline:none}
.wk[hidden]{display:none}
.wk button{font:700 15px/1.2 inherit;font-family:inherit;border:0;border-radius:999px;padding:11px 18px;cursor:pointer;min-height:44px}
.wk-exit{position:absolute;right:12px;top:12px;background:rgba(20,24,44,.8);color:#fff}
.wk-menu{position:absolute;right:12px;top:64px;background:rgba(20,24,44,.8);color:#ffd84d}
.wk-menu[hidden]{display:none}
.wk .wk-goal{position:absolute;left:12px;top:12px;max-width:calc(100% - 150px);display:flex;gap:8px;align-items:center;background:rgba(20,24,44,.8);color:#fff;border-radius:999px;padding:9px 16px 9px 11px;font-weight:700;font-size:14px;text-align:left}
.wk-goal[hidden],.wk-in[hidden],.wk-tip[hidden],.wk-joy[hidden]{display:none}
.wk-goal i{font-style:normal;display:inline-block;color:#ffd84d;font-size:20px;line-height:1}
.wk .wk-in{position:absolute;left:50%;bottom:26px;transform:translateX(-50%);background:#ffd84d;color:#22284a;font-size:17px;padding:14px 24px;box-shadow:0 6px 20px rgba(0,0,0,.35);max-width:calc(100% - 150px)}
.wk-tip{position:absolute;left:50%;top:118px;transform:translateX(-50%);width:max-content;max-width:calc(100% - 24px);background:rgba(20,24,44,.8);color:#fff;border-radius:14px;padding:9px 16px;font-size:14px;text-align:center;pointer-events:none}
.wk-joy{position:absolute;left:16px;bottom:16px;width:112px;height:112px;border-radius:50%;background:rgba(20,24,44,.42);border:2px solid rgba(255,255,255,.55);touch-action:none}
.wk-joy i{position:absolute;left:50%;top:50%;width:46px;height:46px;border-radius:50%;background:#fff;opacity:.92;transform:translate(-50%,-50%)}
@media(max-width:700px){.wk .wk-in{left:auto;right:14px;transform:none}}
@media(hover:hover) and (pointer:fine){.wk-joy{opacity:.55}}`;
const live = new Set(), keys = {}; let told = 0;
const typing = e => /INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || "") || document.querySelector(".modal");
const CODE = { KeyW: "f", ArrowUp: "f", KeyS: "b", ArrowDown: "b", KeyA: "tl", KeyD: "tr", ArrowLeft: "tl", ArrowRight: "tr", ShiftLeft: "run", ShiftRight: "run" };   // 글쇠 자리로 읽어 한글 상태에서도 움직인다
addEventListener("keydown", e => { if (!live.size || typing(e) || e.ctrlKey || e.metaKey || e.altKey) return; const k = CODE[e.code]; if (k) { keys[k] = true; if (e.code.startsWith("Arrow")) e.preventDefault(); } });
addEventListener("keyup", e => { const k = CODE[e.code]; if (k) keys[k] = false; });
addEventListener("blur", () => { for (const k in keys) keys[k] = false; });

function create(W) {
  if (!document.getElementById("wk-css")) { const s = document.createElement("style"); s.id = "wk-css"; s.textContent = CSS; document.head.appendChild(s); }
  const cam = new THREE.PerspectiveCamera(68, 1, 0.15, 420), ui = document.createElement("div"); ui.className = "wk"; ui.hidden = true; ui.tabIndex = -1;
  ui.innerHTML = '<button type="button" class="wk-goal" hidden><i>↑</i><span></span></button><button type="button" class="wk-exit">🗺 지도로 보기</button><button type="button" class="wk-menu" hidden>📋 활동 메뉴</button><div class="wk-tip"></div><button type="button" class="wk-in" hidden></button><div class="wk-joy" aria-hidden="true"><i></i></div>';
  W.host.appendChild(ui);
  const $ = c => ui.querySelector(c), goalEl = $(".wk-goal"), inEl = $(".wk-in"), tip = $(".wk-tip"), joyEl = $(".wk-joy"), knob = joyEl.firstChild, joy = { x: 0, z: 0 };
  let on = false, x = 0, z = 0, y = 0, yaw = 0, pitch = 0, to = null, spots = [], solids = [], armed = true, near = null, opts = {}, last = 0, placed = false, slow = 0, tipT = 0, keep = null, goal = null, stuck = 0, goalAt = 0;
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 26, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd84d, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false, fog: false })); beam.visible = false; W.scene.add(beam);

  /* ---------- 길: 길과 광장 밖으로는 나가지 않는다 ---------- */
  let segs = [], lines = [], rooms = [], nodes = [];
  function pave() {
    const p = W.paths(); lines = p.lines; rooms = p.rooms; segs = []; nodes = []; to = null;
    lines.forEach((l, k) => l.pts.forEach((q, i) => {
      const n = { x: q[0], z: q[1], k: k, near: [] }; nodes.push(n); if (!i) return;
      const a = l.pts[i - 1], dx = q[0] - a[0], dz = q[1] - a[1], len = Math.hypot(dx, dz); if (len < 1e-4) { link(n, nodes[nodes.length - 2], 0); return; }
      segs.push({ k: k, i: i - 1, x: a[0], z: a[1], dx: dx / len, dz: dz / len, len: len, w: l.w }); link(n, nodes[nodes.length - 2], len);
    }));
    for (let a = 0; a < nodes.length; a++) for (let b = a + 1; b < nodes.length; b++) { const m = nodes[a], n = nodes[b]; if (m.k === n.k && b - a < 6) continue; const d = Math.hypot(m.x - n.x, m.z - n.z); if (d < 1.7) link(m, n, d); }
  }
  function link(a, b, d) { a.near.push([b, d]); b.near.push([a, d]); }
  const foot = (g, px, pz) => { const t = Math.max(0, Math.min(g.len, (px - g.x) * g.dx + (pz - g.z) * g.dz)), fx = g.x + g.dx * t, fz = g.z + g.dz * t; return { x: fx, z: fz, d: Math.hypot(px - fx, pz - fz), t: t }; };
  /* 길 위면 그대로, 벗어나면 가장 가까운 길 가장자리로 */
  function onRoad(px, pz) {
    if (!segs.length || rooms.some(r => Math.hypot(r.x - px, r.z - pz) <= r.r)) return [px, pz];
    let best = null, bd = 1e9; for (const g of segs) { const f = foot(g, px, pz), d = f.d - g.w; if (d <= 0) return [px, pz]; if (d < bd) { bd = d; best = f; best.w = g.w; } }
    for (const r of rooms) { const d = Math.hypot(r.x - px, r.z - pz); if (d - r.r < bd) { bd = d - r.r; best = { x: r.x, z: r.z, d: d, w: r.r }; } }
    const k = best.w * 0.98 / best.d; return [best.x + (px - best.x) * k, best.z + (pz - best.z) * k];
  }
  /* 앞으로 갈 때 굽은 길을 따라 고개를 돌려 준다. 갈림길에서는 보고 있는 쪽 길을 고른다 */
  function steer(dt) {
    if (rooms.some(r => Math.hypot(r.x - x, r.z - z) < r.r - 0.5)) return;
    const hx = -Math.sin(yaw), hz = -Math.cos(yaw); let best = null, bs = 0.25;
    for (const g of segs) { const f = foot(g, x, z); if (f.d > g.w + 0.4) continue; const c = hx * g.dx + hz * g.dz, e = Math.abs(c) - f.d * 0.05; if (e > bs) { bs = e; best = { g: g, f: f, s: c > 0 ? 1 : -1 }; } }
    if (!best) return; const pts = lines[best.g.k].pts, n = pts.length, closed = Math.hypot(pts[0][0] - pts[n - 1][0], pts[0][1] - pts[n - 1][1]) < 0.01; let i = best.s > 0 ? best.g.i + 1 : best.g.i, left = 3, cx = best.f.x, cz = best.f.z;
    for (let c = 0; c < 12; c++) { const q = pts[i], d = Math.hypot(q[0] - cx, q[1] - cz); if (d >= left) { cx += (q[0] - cx) * left / d; cz += (q[1] - cz) * left / d; break; } left -= d; cx = q[0]; cz = q[1]; i += best.s; if (i < 0 || i >= n) { if (!closed) break; i = i < 0 ? n - 2 : 1; } }
    if (Math.hypot(cx - x, cz - z) < 0.8) return; let a = Math.atan2(-(cx - x), -(cz - z)) - yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(a) < 1.4) yaw += a * Math.min(1, dt * 3);
  }
  /* 갈림길 끌어 주기: 옆길 쪽을 보고 앞으로 밀면, 입구에서 몇 걸음 비켜 있어도 그 길로 데려간다 */
  let lead = null;
  function fork() {
    const hx = -Math.sin(yaw), hz = -Math.cos(yaw); let best = null, bs = 0, cur = 0.64;
    for (const g of segs) { const f = foot(g, x, z); if (f.d <= g.w) cur = Math.max(cur, Math.abs(hx * g.dx + hz * g.dz)); }   // 지금 길보다 옆길 쪽을 더 똑바로 볼 때만
    lines.forEach(l => { for (const p of [l.pts, l.pts.slice().reverse()]) {
      const e = p[0], d = Math.hypot(e[0] - x, e[1] - z); if (d > 5.5) continue;
      const at = n => { let left = n; for (let i = 1; i < p.length; i++) { const s = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (s >= left) return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * left / s, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * left / s]; left -= s; } return p[p.length - 1]; };
      const a = at(3.5), len = Math.hypot(a[0] - e[0], a[1] - e[1]); if (len < 2.5) continue;
      const c = (hx * (a[0] - e[0]) + hz * (a[1] - e[1])) / len, v = c - d * 0.05; if (c > cur + 0.05 && v > bs) { bs = v; best = [e, at(1.8), a]; }
    } });
    return best;
  }
  /* 길을 따라가는 가장 짧은 길 찾기 */
  function route(tx, tz) {
    const close = (px, pz) => nodes.reduce((b, n) => { const d = Math.hypot(n.x - px, n.z - pz); return d < b[1] ? [n, d] : b; }, [null, 1e9]), a = close(x, z)[0], b = close(tx, tz);
    if (!a || b[1] > 12) return null; const cost = new Map([[a, 0]]), from = new Map(), open = new Set([a]);
    while (open.size) { let c = null; for (const n of open) if (!c || cost.get(n) < cost.get(c)) c = n; if (c === b[0]) break; open.delete(c); for (const [n, d] of c.near) { const v = cost.get(c) + d; if (v < (cost.has(n) ? cost.get(n) : 1e9)) { cost.set(n, v); from.set(n, c); open.add(n); } } }
    if (!cost.has(b[0])) return null; const out = [[tx, tz]]; for (let n = b[0]; n && n !== a; n = from.get(n)) out.unshift([n.x, n.z]);
    if (Math.hypot(tx - x, tz - z) < 4 && out.length < 4) return [[tx, tz]]; return out;
  }
  let dest = null;
  function walkTo(tx, tz, id) { to = route(tx, tz); if (id === undefined) { const p = spots.find(q => q.auto && Math.hypot(q.x - tx, q.z - tz) < q.r + 0.4); id = p ? p.id : null; } dest = id; stuck = 0; }
  const toSpot = p => walkTo(p.x, p.z, p.id);
  const free = (nx, nz) => { if (W.height(nx, nz) === null) return false; if (to) return true; return !solids.some(s => { const d = Math.hypot(s.x - nx, s.z - nz); return d < s.r && d < Math.hypot(s.x - x, s.z - z); }); };
  const go = (dx, dz) => { for (const a of [0, 0.5, -0.5, 1, -1, 1.4, -1.4]) { const c = Math.cos(a), s = Math.sin(a), k = Math.max(0.3, c), q = onRoad(x + (dx * c - dz * s) * k, z + (dx * s + dz * c) * k); if (free(q[0], q[1])) { x = q[0]; z = q[1]; return; } } };   // 막히면 옆으로 미끄러진다
  const inside = s => Math.hypot(s.x - x, s.z - z) < s.r;
  function enter(s) {                                       // 들어갔다 나오면 문 앞에서 바깥을 보고 서 있게 한다
    const d = Math.hypot(x - s.x, z - s.z) || 1, ux = (x - s.x) / d, uz = (z - s.z) / d;
    for (const r of [s.r + 1.4, s.r + 0.6]) { const [nx, nz] = onRoad(s.x + ux * r, s.z + uz * r); if (W.height(nx, nz) !== null) { x = nx; z = nz; break; } }
    yaw = Math.atan2(-ux, -uz); pitch = 0; to = lead = null; armed = false; stopJoy(); for (const k in keys) keys[k] = false;
    opts.onEnter(s.id);
  }
  /* 건물 앞까지 저절로 날아간다: 문 앞에서 떠올라 길 위를 날고 내려앉으면 들어간다. 화면을 누르면 바로 도착 */
  let wing = null; const p3 = new THREE.Vector3();
  function fly(id, sec, note) {
    const s = spots.find(q => q.id === id); if (!on || !s) return false; if (wing) return true;
    const road = [[x, z]].concat(route(s.x, s.z) || [[s.x, s.z]]).filter((q, i, l) => !i || Math.hypot(q[0] - l[i - 1][0], q[1] - l[i - 1][1]) > 0.05);
    const far = q => Math.hypot(q[0] - s.x, q[1] - s.z), rim = s.r > 3 ? s.r + 0.5 : 0; let q = null; while (rim && road.length > 1 && far(road[road.length - 1]) < rim) q = road.pop(); if (q) { const o = road[road.length - 1], k = (far(o) - rim) / ((far(o) - far(q)) || 1); road.push([o[0] + (q[0] - o[0]) * k, o[1] + (q[1] - o[1]) * k]); }   // 사령탑은 문 자리가 탑 한가운데라 그 앞에서 멈춘다
    if (reduce || road.length < 2) { land(s, road); return true; }
    wing = { s: s, road: road, line: new THREE.CatmullRomCurve3(road.map(q => new THREE.Vector3(q[0], 0, q[1])), false, "centripetal"), t: 0, sec: sec };
    to = null; near = null; inEl.hidden = goalEl.hidden = joyEl.hidden = true; beam.visible = false; stopJoy(); tip.textContent = note; tip.hidden = false; tipT = 0; return true;
  }
  function land(s, road) { wing = null; joyEl.hidden = false; tip.hidden = true; goalAt = 0; eyeAt = null; const q = road[road.length - 2] || road[0]; x = q[0]; z = q[1]; y = W.height(x, z) || 0; if (Math.hypot(x - s.x, z - s.z) < 0.05) z += 0.1; enter(s); }
  function alight() { if (!wing) return; wing = null; joyEl.hidden = false; tip.hidden = true; pitch = 0; eyeAt = null; [x, z] = onRoad(x, z); }   // 도중에 그만두면 그 자리 길 위에 선다
  function glide(ms) {
    wing.t += ms / 1000 / wing.sec; const u = wing.t; if (u >= 1) return land(wing.s, wing.road);
    const ease = v => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); }, v = ease((u - 0.14) / 0.82), up = Math.min(ease(u / 0.3), ease((1 - u) / 0.22));
    wing.line.getPointAt(v, p3); x = p3.x; z = p3.z; const g = W.height(x, z); if (g !== null) y += (g - y) * Math.min(1, ms * 0.004);
    wing.line.getPointAt(Math.min(1, v + 0.12), p3); if (Math.hypot(p3.x - x, p3.z - z) > 0.6) { let a = Math.atan2(-(p3.x - x), -(p3.z - z)) - yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); yaw += a * Math.min(1, ms * 0.004); }
    pitch = -0.28 * up; cam.position.set(x, y + W.eye + 7 * up, z); cam.rotation.set(pitch, yaw, 0, "YXZ"); if (dome) dome.position.copy(cam.position);
  }
  let pace = 1 / 60, eyeAt = null;
  function step(now) {
    if (!on) return; const gone = now - (last || now), ms = Math.min(100, gone), raw = Math.min(0.05, ms / 1000); last = now; pace += (raw - pace) * 0.2; const dt = raw ? pace : 0;   // 그림 간격이 들쭉날쭉해도 걸음은 고르게
    if (wing) { if (W.scene.userData.era !== airEra) { keep[0] = W.scene.background; air(); } glide(Math.min(300, gone)); return movePeers(now, dt); }
    if (ms > 40) { if (++slow > 45) { slow = 0; const r = W.renderer.getPixelRatio(); if (r > 0.8) { W.renderer.setPixelRatio(Math.max(0.75, r * 0.75)); resize(); } } } else if (slow) slow -= 0.5;   // 느린 기기에서는 그림을 조금 거칠게
    let f = (keys.f ? 1 : 0) - (keys.b ? 1 : 0) - joy.z, side = Math.max(0, Math.abs(joy.x) - 0.3) / 0.7; const turn = (keys.tl ? 1 : 0) - (keys.tr ? 1 : 0) - Math.sign(joy.x) * side * side;   // 곧장 밀 때 손가락이 조금 흔들려도 고개는 돌지 않는다
    yaw += turn * dt * 1.8; if (f || turn) to = null;
    while (to && Math.hypot(to[0][0] - x, to[0][1] - z) < (to.length > 1 ? 0.9 : 0.4)) { to.shift(); if (!to.length) to = null; }
    if (to) { const dx = to[0][0] - x, dz = to[0][1] - z; { let a = Math.atan2(-dx, -dz) - yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); yaw += a * Math.min(1, dt * 7); if (Math.abs(a) < 0.9) f = 1; } }
    if (f > 0 && !to && Math.abs(turn) < 0.35 && !drag) { lead = lead || fork(); if (!lead) steer(dt); } else lead = null;
    while (lead && Math.hypot(lead[0][0] - x, lead[0][1] - z) < 0.8) { lead.shift(); if (!lead.length) lead = null; }
    let way = yaw; if (lead) { way = Math.atan2(-(lead[0][0] - x), -(lead[0][1] - z)); const q = lead[lead.length - 1]; let a = Math.atan2(-(q[0] - x), -(q[1] - z)) - yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); yaw += a * Math.min(1, dt * 4); }
    const moving = !!f;
    if (moving) {
      const sp = W.speed * (keys.run ? 1.8 : 1) * dt * f, ox = x, oz = z; go(-Math.sin(way) * sp, -Math.cos(way) * sp);
      stuck = Math.hypot(x - ox, z - oz) > Math.abs(sp) * 0.2 ? 0 : stuck + dt; if (to && stuck > 1.2) to = null; if (lead && stuck > 0.4) lead = null;
    }
    if (tipT && now > tipT) { tip.hidden = true; tipT = 0; }
    const h = W.height(x, z), ty = h === null ? y : h; y += (ty - y) * Math.min(1, dt * 9);
    /* 보는 자리는 부드럽게 따라간다. 걸음에 맞춘 흔들림은 어지러워서 넣지 않는다 */
    const jump = !eyeAt || Math.hypot(x - eyeAt.x, z - eyeAt.z) > 2.5; if (jump) eyeAt = { x, y, z }; else { const s = Math.min(1, dt * 14); eyeAt.x += (x - eyeAt.x) * s; eyeAt.y += (y - eyeAt.y) * s; eyeAt.z += (z - eyeAt.z) * s; }
    cam.position.set(eyeAt.x, eyeAt.y + W.eye, eyeAt.z); cam.rotation.set(pitch, yaw, 0, "YXZ"); if (W.scene.userData.era !== airEra) { keep[0] = W.scene.background; air(); } if (dome) dome.position.copy(cam.position);
    /* 문 앞 */
    let best = null, bd = 1e9; for (const p of spots) { const d = Math.hypot(p.x - x, p.z - z); if (d < p.near && d < bd) { bd = d; best = p; } }
    /* 길 입구에서 마을 쪽을 보고 있으면, 눌러서 저절로 걸어갈 수 있다(가까운 건물보다 먼저) */
    if (!to && !(best && best.mouth)) for (const p of spots) if (p.mouth) {
      const d = Math.hypot(p.mouth[0] - x, p.mouth[1] - z), l = Math.hypot(p.x - x, p.z - z) || 1, face = (-Math.sin(yaw) * (p.x - x) - Math.cos(yaw) * (p.z - z)) / l;
      if (d < 4 && face > 0.6) best = p.path || (p.path = { go: p, label: p.label + " · 자동으로 걷기" });
    }
    if (best !== near) { near = best; inEl.hidden = !near; if (near) inEl.textContent = near.label; }
    if (!armed && !spots.some(p => p.auto && inside(p))) armed = true;
    if (armed && moving) { const p = spots.find(q => q.auto && inside(q) && (!to || dest === q.id)); if (p) return enter(p); }
    /* 갈 곳 화살표 */
    if (now > goalAt) { goalAt = now + 1000; const g = opts.goal && opts.goal(); goal = g ? Object.assign({}, spots.find(p => p.id === g.id), { label: g.label }) : null; if (goal && goal.x === undefined) goal = null; goalEl.hidden = beam.visible = !goal; if (goal) { goalEl.hidden = false; beam.visible = true; beam.position.set(goal.x, 13, goal.z); } }
    if (goal) { const d = Math.hypot(goal.x - x, goal.z - z), a = Math.atan2(-(goal.x - x), -(goal.z - z)) - yaw; goalEl.firstChild.style.transform = "rotate(" + (-a) + "rad)"; const t = goal.label + " · " + Math.max(1, Math.round(d)) + "걸음 · 누르면 자동으로 걷기"; if (goalEl.lastChild.textContent !== t) goalEl.lastChild.textContent = t; beam.material.opacity = Math.min(0.34, d * 0.02); }
    if (W.labels) W.labels().forEach(o => { o.getWorldPosition(tmp); o.visible = Math.hypot(tmp.x - x, tmp.z - z) < (o.userData.near || W.far); if (o.material.depthTest !== true) { o.material.depthTest = true; o.userData.flat = true; } });
    movePeers(now, dt);
  }
  /* ---------- 함께 걷는 친구들: 머리 위에 작은 닉네임 간판이 따라다닌다 ---------- */
  const crowd = new THREE.Group(), peers = {}, tmp = new THREE.Vector3(); crowd.visible = false; W.scene.add(crowd);
  const drop = id => { const p = peers[id]; EreverseModels.dispose(p.g); crowd.remove(p.g); delete peers[id]; };
  /* list: [{ id, nick, look, x, z, r }], gap: 다음 소식까지 걸리는 시간(초) */
  function setPeers(list, gap) {
    const now = performance.now(), seen = {};
    list.map(p => Object.assign({ d: Math.hypot(p.x - x, p.z - z) }, p)).sort((a, b) => a.d - b.d).slice(0, coarse ? 14 : 24).forEach(p => {
      seen[p.id] = true; const key = JSON.stringify([p.nick, p.look]); let q = peers[p.id]; if (q && q.key !== key) { drop(p.id); q = null; }
      if (!q) {
        const g = new THREE.Group(), a = EreverseAvatar.model(p.look, 0.42); a.scale.setScalar(W.size); g.add(a); crowd.add(g);
        const top = new THREE.Box3().setFromObject(a).max.y, sign = EreverseModels.nameSprite(p.nick, 1.5, 0.375); sign.position.y = top + 0.3; g.add(sign);
        q = peers[p.id] = { key: key, g: g, x: p.x, z: p.z, r: p.r, sign: sign };
      }
      const far = Math.hypot(p.x - q.x, p.z - q.z) > 25; if (far) { q.x = p.x; q.z = p.z; }
      Object.assign(q, { tx: p.x, tz: p.z, tr: p.r, v: Math.hypot(p.x - q.x, p.z - q.z) / Math.max(0.5, gap || 3), at: now });
    });
    Object.keys(peers).forEach(id => { if (!seen[id]) drop(id); });
  }
  function movePeers(now, dt) {
    for (const id in peers) {
      const q = peers[id], dx = q.tx - q.x, dz = q.tz - q.z, d = Math.hypot(dx, dz), walking = d > 0.05; let want = q.tr;
      if (walking) { const m = Math.min(d, q.v * dt); q.x += dx / d * m; q.z += dz / d * m; want = Math.atan2(-dx, -dz); }
      let a = want - q.r; a = Math.atan2(Math.sin(a), Math.cos(a)); q.r += a * Math.min(1, dt * 6);
      const h = W.height(q.x, q.z); q.y = h === null ? q.y || 0 : h; q.g.position.set(q.x, q.y + (walking && !reduce ? Math.abs(Math.sin(now * 0.009)) * 0.08 : 0), q.z); q.g.rotation.y = q.r + Math.PI;
      q.g.visible = Math.hypot(q.x - x, q.z - z) < W.see * 2;
    }
  }
  /* ---------- 조종: 끌면 둘러보고, 바닥을 누르면 그리로 걷는다 ---------- */
  let drag = null, joyId = null;
  function tap(cx, cy) {
    const r = ui.getBoundingClientRect(), d = new THREE.Vector3((cx - r.left) / r.width * 2 - 1, 1 - (cy - r.top) / r.height * 2, 0.5).unproject(cam).sub(cam.position).normalize(), o = cam.position;
    for (let t = 0.5; t < 70; t += 0.25) {
      const px = o.x + d.x * t, py = o.y + d.y * t, pz = o.z + d.z * t, s = solids.find(q => Math.hypot(q.x - px, q.z - pz) < q.r && py < (W.height(q.x, q.z) || 0) + q.h), h = W.height(px, pz);
      if (s) { const p = spots.filter(q => q.auto).map(q => [Math.hypot(q.x - s.x, q.z - s.z), q]).sort((a, b) => a[0] - b[0])[0]; return p && p[0] < s.r + 3 ? toSpot(p[1]) : walkTo(s.x, s.z); } if (h !== null && py < h) { const q = onRoad(px, pz); return walkTo(q[0], q[1]); }
    }
  }
  ui.addEventListener("pointerdown", e => { if (e.target.closest("button,.wk-joy") || drag) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, m: 0, t: performance.now() }; ui.setPointerCapture(e.pointerId); });
  ui.addEventListener("pointermove", e => { if (!drag || drag.id !== e.pointerId) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.m += Math.abs(dx) + Math.abs(dy); if (wing) return; if (drag.m > 8) to = null; yaw += dx * 0.0045; pitch = Math.max(-1, Math.min(1, pitch + dy * 0.0035)); });
  const end = e => { if (!drag || drag.id !== e.pointerId) return; const q = drag; drag = null; if (e.type === "pointerup" && q.m < 8 && performance.now() - q.t < 600) wing ? land(wing.s, wing.road) : tap(e.clientX, e.clientY); };
  ["pointerup", "pointercancel", "lostpointercapture"].forEach(n => ui.addEventListener(n, end));
  function stopJoy() { joyId = null; joy.x = joy.z = 0; knob.style.transform = ""; }
  const jm = e => { const r = joyEl.getBoundingClientRect(); let a = (e.clientX - r.left) / r.width * 2 - 1, b = (e.clientY - r.top) / r.height * 2 - 1; const l = Math.hypot(a, b); if (l > 1) { a /= l; b /= l; } joy.x = Math.abs(a) < 0.12 ? 0 : a; joy.z = Math.abs(b) < 0.12 ? 0 : b; knob.style.transform = "translate(calc(-50% + " + a * 34 + "px),calc(-50% + " + b * 34 + "px))"; };
  joyEl.addEventListener("pointerdown", e => { if (joyId !== null) return; joyId = e.pointerId; joyEl.setPointerCapture(joyId); jm(e); });
  joyEl.addEventListener("pointermove", e => { if (e.pointerId === joyId) jm(e); });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach(n => joyEl.addEventListener(n, e => { if (e.pointerId === joyId) stopJoy(); }));
  $(".wk-exit").addEventListener("click", () => opts.onExit()); goalEl.addEventListener("click", () => { if (goal) toSpot(goal); }); $(".wk-menu").addEventListener("click", () => opts.menu()); inEl.addEventListener("click", () => { if (near) near.go ? toSpot(near.go) : enter(near); });

  function resize() { const w = W.host.clientWidth, h = W.host.clientHeight; if (w && h) { W.renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 78 : 66; cam.updateProjectionMatrix(); } }
  /* 시대에 맞는 하늘과 먼 풍경 (sky.js) */
  let dome = null, airEra = 0;
  function air() {
    airEra = W.scene.userData.era; const S = window.EreverseSky, h = S && S.haze(airEra), c = new THREE.Color(h || 0xbfe4f7); if (!h && keep[0] && keep[0].isColor) c.lerp(keep[0], 0.35);
    if (dome) W.scene.remove(dome); dome = (S && S.dome(airEra)) || null; if (dome) W.scene.add(dome); W.scene.background = c; W.scene.fog = new THREE.Fog(c, W.see * (h ? 0.8 : 1.2), W.see * 5);
  }
  function refresh() { const was = to && dest; spots = W.spots(); solids = W.solids(); pave(); if (placed && !wing) [x, z] = onRoad(x, z); near = null; inEl.hidden = true; goalAt = 0; const p = was && spots.find(q => q.id === was); if (p) toSpot(p); }
  return {
    camera: cam, step, fly, alight, get flying() { return !!wing; }, resize, refresh, setPeers, walkTo(p) { walkTo(p[0], p[1]); }, goTo(id) { const p = spots.find(q => q.id === id); if (p) toSpot(p); return !!p; }, onRoad, get walking() { return !!to; },
    get on() { return on; }, get placed() { return placed; }, pos: () => ({ x, z, yaw }),
    /* 어디에 서서 어디를 볼지 */
    put(p, look) { pave(); [x, z] = onRoad(p[0], p[1]); y = W.height(x, z) || 0; if (look) yaw = Math.atan2(-(look[0] - x), -(look[1] - z)); pitch = 0; to = lead = null; armed = false; placed = true; eyeAt = null; },
    start(o) {
      opts = o; if (on) return; on = true; live.add(ui); refresh(); last = 0; keep = [W.scene.background, W.scene.fog, W.renderer.getPixelRatio()]; ui.hidden = false; $(".wk-menu").hidden = !o.menu;
      air();
      tip.textContent = o.note || (coarse ? "왼쪽 동그라미를 위로 밀면 길을 따라 걸어요. 바닥이나 건물을 누르면 그리로 걸어가요." : "↑(W) 키를 누르면 길을 따라 걸어요. ←→로 방향을 바꾸고, 바닥이나 건물을 누르면 그리로 걸어가요."); tip.hidden = told > 1; told++; tipT = performance.now() + 7000; crowd.visible = true; resize();
    },
    stop() { if (!on) return; on = false; alight(); live.delete(ui); ui.hidden = true; beam.visible = crowd.visible = false; setPeers([]); stopJoy(); drag = to = null; for (const k in keys) keys[k] = false; if (dome) W.scene.remove(dome); dome = null; W.scene.background = keep[0]; W.scene.fog = keep[1]; W.renderer.setPixelRatio(keep[2]); if (W.labels) W.labels().forEach(o => { o.visible = !o.userData.near; if (o.userData.flat) o.material.depthTest = o.userData.flat = false; }); }
  };
}
return { create };
})();
