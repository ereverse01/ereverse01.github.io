/* 1인칭으로 걸어 다니기. 본도(hub.js)와 섬 마을(village.js)이 함께 쓴다. 장면은 그대로 두고 카메라와 조종만 맡는다.
   three.js 가 먼저 로드되어 있어야 한다.
   world: { host, scene, renderer, height(x,z) → 숫자(못 가는 곳은 null), solids() → [{x,z,r,h}], spots() → [{id,x,z,r,near,label,auto}], labels() → [이름표], see(안개·이름표 거리), far(이름표 거리), eye, speed, size(친구 아바타 크기) }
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
.wk-goal{position:absolute;left:12px;top:12px;max-width:calc(100% - 150px);display:flex;gap:8px;align-items:center;background:rgba(20,24,44,.8);color:#fff;border-radius:999px;padding:9px 16px 9px 11px;font-weight:700;font-size:14px;pointer-events:none}
.wk-goal[hidden],.wk-in[hidden],.wk-tip[hidden]{display:none}
.wk-goal i{font-style:normal;display:inline-block;color:#ffd84d;font-size:20px;line-height:1}
.wk .wk-in{position:absolute;left:50%;bottom:26px;transform:translateX(-50%);background:#ffd84d;color:#22284a;font-size:17px;padding:14px 24px;box-shadow:0 6px 20px rgba(0,0,0,.35);max-width:calc(100% - 150px)}
.wk-tip{position:absolute;left:50%;top:118px;transform:translateX(-50%);width:max-content;max-width:calc(100% - 24px);background:rgba(20,24,44,.8);color:#fff;border-radius:14px;padding:9px 16px;font-size:14px;text-align:center;pointer-events:none}
.wk-joy{position:absolute;left:16px;bottom:16px;width:112px;height:112px;border-radius:50%;background:rgba(20,24,44,.42);border:2px solid rgba(255,255,255,.55);touch-action:none}
.wk-joy i{position:absolute;left:50%;top:50%;width:46px;height:46px;border-radius:50%;background:#fff;opacity:.92;transform:translate(-50%,-50%)}
@media(max-width:700px){.wk .wk-in{left:auto;right:14px;transform:none}}
@media(hover:hover) and (pointer:fine){.wk-joy{opacity:.55}}`;
const live = new Set(), keys = {}; let told = 0;
const typing = e => /INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || "") || document.querySelector(".modal");
const CODE = { KeyW: "f", ArrowUp: "f", KeyS: "b", ArrowDown: "b", KeyA: "l", KeyD: "r", ArrowLeft: "tl", ArrowRight: "tr", ShiftLeft: "run", ShiftRight: "run" };   // 글쇠 자리로 읽어 한글 상태에서도 움직인다
addEventListener("keydown", e => { if (!live.size || typing(e) || e.ctrlKey || e.metaKey || e.altKey) return; const k = CODE[e.code]; if (k) { keys[k] = true; if (e.code.startsWith("Arrow")) e.preventDefault(); } });
addEventListener("keyup", e => { const k = CODE[e.code]; if (k) keys[k] = false; });
addEventListener("blur", () => { for (const k in keys) keys[k] = false; });

function create(W) {
  if (!document.getElementById("wk-css")) { const s = document.createElement("style"); s.id = "wk-css"; s.textContent = CSS; document.head.appendChild(s); }
  const cam = new THREE.PerspectiveCamera(68, 1, 0.08, 420), ui = document.createElement("div"); ui.className = "wk"; ui.hidden = true; ui.tabIndex = -1;
  ui.innerHTML = '<div class="wk-goal" hidden><i>↑</i><span></span></div><button type="button" class="wk-exit">🗺 지도로 보기</button><button type="button" class="wk-menu" hidden>📋 활동 메뉴</button><div class="wk-tip"></div><button type="button" class="wk-in" hidden></button><div class="wk-joy" aria-hidden="true"><i></i></div>';
  W.host.appendChild(ui);
  const $ = c => ui.querySelector(c), goalEl = $(".wk-goal"), inEl = $(".wk-in"), tip = $(".wk-tip"), joyEl = $(".wk-joy"), knob = joyEl.firstChild, joy = { x: 0, z: 0 };
  let on = false, x = 0, z = 0, y = 0, yaw = 0, pitch = 0, bob = 0, to = null, spots = [], solids = [], armed = true, near = null, opts = {}, last = 0, placed = false, slow = 0, tipT = 0, keep = null, goal = null, stuck = 0, goalAt = 0;
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 26, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd84d, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false, fog: false })); beam.visible = false; W.scene.add(beam);

  const free = (nx, nz) => { const h = W.height(nx, nz); if (h === null || h - y > 0.9) return false; return !solids.some(s => { const d = Math.hypot(s.x - nx, s.z - nz); return d < s.r && d < Math.hypot(s.x - x, s.z - z); }); };
  const go = (dx, dz) => { for (const a of [0, 0.5, -0.5, 1, -1, 1.4, -1.4]) { const c = Math.cos(a), s = Math.sin(a), k = Math.max(0.3, c), mx = (dx * c - dz * s) * k, mz = (dx * s + dz * c) * k; if (free(x + mx, z + mz)) { x += mx; z += mz; return true; } } return false; };   // 막히면 옆으로 미끄러진다
  const inside = s => Math.hypot(s.x - x, s.z - z) < s.r;
  function enter(s) {                                       // 들어갔다 나오면 문 앞에서 바깥을 보고 서 있게 한다
    const d = Math.hypot(x - s.x, z - s.z) || 1, ux = (x - s.x) / d, uz = (z - s.z) / d;
    for (const r of [s.r + 1.4, s.r + 0.6]) { const nx = s.x + ux * r, nz = s.z + uz * r; if (W.height(nx, nz) !== null) { x = nx; z = nz; break; } }
    yaw = Math.atan2(-ux, -uz); pitch = 0; to = null; armed = false; stopJoy(); for (const k in keys) keys[k] = false;
    opts.onEnter(s.id);
  }
  function step(now) {
    if (!on) return; const ms = Math.min(100, now - (last || now)), dt = Math.min(0.05, ms / 1000); last = now;
    if (ms > 40) { if (++slow > 45) { slow = 0; const r = W.renderer.getPixelRatio(); if (r > 0.8) { W.renderer.setPixelRatio(Math.max(0.75, r * 0.75)); resize(); } } } else if (slow) slow -= 0.5;   // 느린 기기에서는 그림을 조금 거칠게
    let f = (keys.f ? 1 : 0) - (keys.b ? 1 : 0) - joy.z, s = (keys.r ? 1 : 0) - (keys.l ? 1 : 0) + joy.x;
    if (keys.tl) yaw += dt * 1.9; if (keys.tr) yaw -= dt * 1.9;
    if (f || s) to = null;
    if (to) { const dx = to.x - x, dz = to.z - z; if (Math.hypot(dx, dz) < 0.4) to = null; else { let a = Math.atan2(-dx, -dz) - yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); yaw += a * Math.min(1, dt * 7); if (Math.abs(a) < 0.9) f = 1; } }
    const moving = !!(f || s);
    if (moving) {
      const l = Math.max(1, Math.hypot(f, s)), sp = W.speed * (keys.run ? 1.8 : 1) * dt / l, sn = Math.sin(yaw), cs = Math.cos(yaw);
      const ok = go((-sn * f + cs * s) * sp, (-cs * f - sn * s) * sp); bob += dt * 9; stuck = ok ? 0 : stuck + dt; if (to && stuck > 0.4) to = null;
    }
    if (tipT && now > tipT) { tip.hidden = true; tipT = 0; }
    const h = W.height(x, z), ty = h === null ? y : h; y += (ty - y) * Math.min(1, dt * 12);
    cam.position.set(x, y + W.eye + (moving && !reduce ? Math.sin(bob) * 0.045 : 0), z); cam.rotation.set(pitch, yaw, 0, "YXZ");
    /* 문 앞 */
    let best = null, bd = 1e9; for (const p of spots) { const d = Math.hypot(p.x - x, p.z - z); if (d < p.near && d < bd) { bd = d; best = p; } }
    if (best !== near) { near = best; inEl.hidden = !near; if (near) inEl.textContent = near.label; }
    if (!armed && !spots.some(p => p.auto && inside(p))) armed = true;
    if (armed && moving) { const p = spots.find(q => q.auto && inside(q)); if (p) return enter(p); }
    /* 갈 곳 화살표 */
    if (now > goalAt) { goalAt = now + 1000; const g = opts.goal && opts.goal(); goal = g ? Object.assign({}, spots.find(p => p.id === g.id), { label: g.label }) : null; if (goal && goal.x === undefined) goal = null; goalEl.hidden = beam.visible = !goal; if (goal) { goalEl.hidden = false; beam.visible = true; beam.position.set(goal.x, 13, goal.z); } }
    if (goal) { const d = Math.hypot(goal.x - x, goal.z - z), a = Math.atan2(-(goal.x - x), -(goal.z - z)) - yaw; goalEl.firstChild.style.transform = "rotate(" + (-a) + "rad)"; const t = goal.label + " · " + Math.max(1, Math.round(d)) + "걸음"; if (goalEl.lastChild.textContent !== t) goalEl.lastChild.textContent = t; beam.material.opacity = Math.min(0.34, d * 0.02); }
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
      if (s) { to = { x: s.x, z: s.z }; stuck = 0; return; } if (h !== null && py < h) { to = { x: px, z: pz }; stuck = 0; return; }
    }
  }
  ui.addEventListener("pointerdown", e => { if (e.target.closest("button,.wk-joy") || drag) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, m: 0, t: performance.now() }; ui.setPointerCapture(e.pointerId); });
  ui.addEventListener("pointermove", e => { if (!drag || drag.id !== e.pointerId) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.m += Math.abs(dx) + Math.abs(dy); if (drag.m > 8) to = null; yaw += dx * 0.0045; pitch = Math.max(-1, Math.min(1, pitch + dy * 0.0035)); });
  const end = e => { if (!drag || drag.id !== e.pointerId) return; const q = drag; drag = null; if (e.type === "pointerup" && q.m < 8 && performance.now() - q.t < 600) tap(e.clientX, e.clientY); };
  ["pointerup", "pointercancel", "lostpointercapture"].forEach(n => ui.addEventListener(n, end));
  function stopJoy() { joyId = null; joy.x = joy.z = 0; knob.style.transform = ""; }
  const jm = e => { const r = joyEl.getBoundingClientRect(); let a = (e.clientX - r.left) / r.width * 2 - 1, b = (e.clientY - r.top) / r.height * 2 - 1; const l = Math.hypot(a, b); if (l > 1) { a /= l; b /= l; } joy.x = Math.abs(a) < 0.12 ? 0 : a; joy.z = Math.abs(b) < 0.12 ? 0 : b; knob.style.transform = "translate(calc(-50% + " + a * 34 + "px),calc(-50% + " + b * 34 + "px))"; };
  joyEl.addEventListener("pointerdown", e => { if (joyId !== null) return; joyId = e.pointerId; joyEl.setPointerCapture(joyId); jm(e); });
  joyEl.addEventListener("pointermove", e => { if (e.pointerId === joyId) jm(e); });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach(n => joyEl.addEventListener(n, e => { if (e.pointerId === joyId) stopJoy(); }));
  $(".wk-exit").addEventListener("click", () => opts.onExit()); $(".wk-menu").addEventListener("click", () => opts.menu()); inEl.addEventListener("click", () => { if (near) enter(near); });

  function resize() { const w = W.host.clientWidth, h = W.host.clientHeight; if (w && h) { W.renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 78 : 66; cam.updateProjectionMatrix(); } }
  function refresh() { spots = W.spots(); solids = W.solids(); near = null; inEl.hidden = true; goalAt = 0; }
  return {
    camera: cam, step, resize, refresh, setPeers, walkTo(p) { to = p && { x: p[0], z: p[1] }; stuck = 0; },
    get on() { return on; }, get placed() { return placed; }, pos: () => ({ x, z, yaw }),
    /* 어디에 서서 어디를 볼지 */
    put(p, look) { x = p[0]; z = p[1]; y = W.height(x, z) || 0; if (look) yaw = Math.atan2(-(look[0] - x), -(look[1] - z)); pitch = 0; to = null; armed = false; placed = true; },
    start(o) {
      opts = o; if (on) return; on = true; live.add(ui); refresh(); last = 0; keep = [W.scene.background, W.scene.fog, W.renderer.getPixelRatio()]; ui.hidden = false; $(".wk-menu").hidden = !o.menu;
      const c = new THREE.Color(0xbfe4f7); if (keep[0] && keep[0].isColor) c.lerp(keep[0], 0.35); W.scene.background = c; W.scene.fog = new THREE.Fog(c, W.see * 1.2, W.see * 5);
      tip.textContent = o.note || (coarse ? "왼쪽 동그라미로 걷고, 화면을 끌어 둘러봐요. 바닥을 누르면 그리로 걸어가요." : "W·A·S·D나 화살표 키로 걷고, 마우스로 끌어 둘러봐요. 바닥을 누르면 그리로 걸어가요."); tip.hidden = told > 1; told++; tipT = performance.now() + 7000; crowd.visible = true; resize();
    },
    stop() { if (!on) return; on = false; live.delete(ui); ui.hidden = true; beam.visible = crowd.visible = false; setPeers([]); stopJoy(); drag = to = null; for (const k in keys) keys[k] = false; W.scene.background = keep[0]; W.scene.fog = keep[1]; W.renderer.setPixelRatio(keep[2]); if (W.labels) W.labels().forEach(o => { o.visible = !o.userData.near; if (o.userData.flat) o.material.depthTest = o.userData.flat = false; }); }
  };
}
return { create };
})();
