/* 걸어 다닐 때 보이는 하늘과 먼 풍경, 지도에 깔리는 구름바다·별빛. 사령탑 실내(command.js)의 창밖 풍경과 짝을 맞춘다.
   번호는 디자인 번호(land.js 의 SKY 와 같다). 1(마을 시대)은 원래의 맑은 하늘을 그대로 쓴다. */
var EreverseSky = (function () {
"use strict";
/* top→mid→low: 하늘색, haze: 멀리 흐려지는 색, gain: 분위기는 두고 전체를 밝히는 배수 */
const LOOK = {
  5: { sky: ["#3b3f63", "#a8606a", "#f0a064"], haze: 0xe39a68, gain: 1.22 },
  2: { sky: ["#0b1430", "#1a2c5c", "#4a5f96"], haze: 0x3d5186, gain: 1.6 },
  4: { sky: ["#0a0628", "#2a1464", "#7a35a0"], haze: 0x5b2c8a, gain: 1.5 },
  3: { sky: ["#1f64b4", "#63b2e4", "#dcf6fb"], haze: 0xc4eaf4 },
  7: { sky: ["#07041c", "#251056", "#6a3aa6"], haze: 0x4f2d8c, gain: 1.5 },
  6: { sky: ["#6b78b8", "#d79ab8", "#ffd9a8"], haze: 0xf6cdb4 }
};
const W = 2048, H = 1024, HZ = 520, cache = {};
function paint(era) {
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H; const x = cv.getContext("2d"), k = LOOK[era], r = EreverseLand.rng(era * 977 + 5);
  const g = x.createLinearGradient(0, 0, 0, HZ); g.addColorStop(0.15, k.sky[0]); g.addColorStop(0.62, k.sky[1]); g.addColorStop(1, k.sky[2]); x.fillStyle = g; x.fillRect(0, 0, W, H);
  const orb = (px, py, rad, c, halo) => { const a = x.createRadialGradient(px, py, rad * 0.8, px, py, rad * 5); a.addColorStop(0, halo); a.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = a; x.fillRect(px - rad * 5, py - rad * 5, rad * 10, rad * 10); x.fillStyle = c; x.beginPath(); x.arc(px, py, rad, 0, 7); x.fill(); };
  const stars = (n, low) => { for (let i = 0; i < n; i++) { x.fillStyle = "rgba(255,255,255," + (0.3 + r() * 0.7) + ")"; const s = r() < 0.08 ? 3 : 1.6; x.fillRect(r() * W, 60 + r() * low, s, s); } };
  const puff = (px, py, w, c) => { for (let i = 0; i < 9; i++) { const q = px + (i / 8 - 0.5) * w, s = w * (0.09 + 0.09 * Math.sin(i / 8 * 3.14) + r() * 0.04), a = x.createRadialGradient(q, py, 0, q, py - s * 0.3, s * 1.5); a.addColorStop(0, c); a.addColorStop(1, c.replace(/[\d.]+\)$/, "0)")); x.fillStyle = a; x.fillRect(q - s * 2, py - s * 2, s * 4, s * 4); } };
  /* 건물이 늘어선 지평선. o: 색, 높이, 창 색, 창 비율, 네온 */
  const city = (o) => { for (let q = -10; q < W; ) { const w = o.w[0] + r() * o.w[1], h = o.h[0] + Math.pow(r(), 1.8) * o.h[1], top = HZ - h; x.fillStyle = o.c; if (o.round) { x.beginPath(); x.moveTo(q, HZ); x.lineTo(q, top + w / 2); x.quadraticCurveTo(q + w / 2, top - w * 0.4, q + w, top + w / 2); x.lineTo(q + w, HZ); x.fill(); } else x.fillRect(q, top, w, h + 4);
      if (o.win) for (let a = top + 6; a < HZ - 5; a += 8) for (let b = q + 4; b < q + w - 5; b += 7) if (r() < o.lit) { x.fillStyle = o.win[Math.floor(r() * o.win.length)]; x.fillRect(b, a, 3, 4); }
      if (o.neon && r() < 0.5) { x.fillStyle = o.neon[Math.floor(r() * o.neon.length)]; if (r() < 0.6) x.fillRect(q + w - 2, top - 14, 2, h + 14); else x.fillRect(q, top + 8, w, 2); }
      q += w + (o.gap || 0) * r(); } };
  if (era === 5) {
    orb(620, 452, 34, "#ffe2a4", "rgba(255,196,110,.75)"); for (let i = 0; i < 14; i++) puff(r() * W, 250 + r() * 190, 180 + r() * 200, "rgba(120,62,80,.32)");
    city({ c: "#8a4f58", w: [30, 60], h: [16, 40] });
    for (let i = 0; i < 26; i++) { const q = r() * W, h = 60 + r() * 60; x.fillStyle = "#5a3444"; x.beginPath(); x.moveTo(q - 7, HZ); x.lineTo(q - 4, HZ - h); x.lineTo(q + 4, HZ - h); x.lineTo(q + 7, HZ); x.fill(); if (i % 2) for (let j = 0; j < 4; j++) puff(q + 14 + j * 22, HZ - h - 14 - j * 15, 40 + j * 22, "rgba(90,58,76,.4)"); }
    city({ c: "#5a3444", w: [26, 60], h: [12, 34], win: ["#ffcf7a"], lit: 0.16 });
  } else if (era === 2) {
    stars(420, 330); orb(1500, 210, 30, "#f6f2dc", "rgba(200,214,255,.4)");
    city({ c: "#2c3d70", w: [26, 40], h: [40, 120], win: ["#8fa6d8"], lit: 0.1 }); city({ c: "#141f42", w: [30, 44], h: [24, 104], win: ["#ffd98a", "#fff0c8", "#a8cdf8"], lit: 0.34 });
  } else if (era === 4) {
    stars(320, 300); city({ c: "#3c1f7c", w: [26, 44], h: [60, 190], win: ["#c79bff"], lit: 0.1, neon: ["#5ff0ff", "#ff6ad8"] }); city({ c: "#170c44", w: [30, 50], h: [30, 140], win: ["#5ff0ff", "#ff8ae0", "#d9c4ff"], lit: 0.22, neon: ["#5ff0ff", "#ff4fc8"] });
  } else if (era === 3) {
    for (let i = 0; i < 12; i++) puff(r() * W, 330 + r() * 120, 160 + r() * 200, "rgba(255,255,255,.5)");
    city({ c: "#a9d8ec", w: [24, 34], h: [40, 150], round: 1, gap: 40 }); city({ c: "#eefafd", w: [22, 34], h: [20, 110], round: 1, gap: 60, neon: ["#4fd8ee"], win: ["#a4dcec"], lit: 0.4 });
  } else if (era === 7) {
    for (let i = 0; i < 46; i++) { const u = r(); puff(u * W, 260 + Math.sin(u * 6.28) * 120 + (r() - 0.5) * 110, 160 + r() * 220, ["rgba(190,80,220,.2)", "rgba(90,110,255,.18)", "rgba(255,130,200,.14)"][i % 3]); }
    stars(1300, 440); orb(560, 270, 78, "#e9a06a", "rgba(255,170,220,.3)");
    x.save(); x.beginPath(); x.arc(560, 270, 78, 0, 7); x.clip(); ["#f6c48e", "#c97a5a", "#f2b27c", "#b4685c"].forEach((c, i) => { x.fillStyle = c; x.fillRect(470, 206 + i * 34, 180, 14); }); const s = x.createLinearGradient(482, 0, 638, 0); s.addColorStop(0.35, "rgba(20,6,50,0)"); s.addColorStop(1, "rgba(20,6,50,.8)"); x.fillStyle = s; x.fillRect(470, 180, 180, 180); x.restore();
    [[150, 9, "rgba(255,226,180,.85)"], [132, 6, "rgba(214,170,255,.8)"], [168, 3, "rgba(255,240,220,.6)"]].forEach(q => { x.strokeStyle = q[2]; x.lineWidth = q[1]; x.beginPath(); x.ellipse(560, 270, q[0], q[0] * 0.24, -0.25, -0.35, 3.5); x.stroke(); });
    orb(1480, 190, 26, "#bfe6ff", "rgba(120,190,255,.4)"); orb(1120, 380, 13, "#ffc0e4", "rgba(255,150,220,.35)");
  } else if (era === 6) {
    stars(120, 200); orb(1420, 300, 52, "#fff6e4", "rgba(255,236,200,.7)");
    for (let i = 0; i < 9; i++) { const q = 110 + i * 226 + r() * 60, y = 270 + r() * 120, w = 46 + r() * 50; x.fillStyle = "#8e7ab0"; x.beginPath(); x.moveTo(q - w, y); x.quadraticCurveTo(q - w * 0.3, y + w * 0.3, q, y + w * 0.9); x.quadraticCurveTo(q + w * 0.4, y + w * 0.3, q + w, y); x.fill(); x.fillStyle = "#a4cf9a"; x.beginPath(); x.ellipse(q, y, w, 7, 0, 0, 7); x.fill(); for (let j = -3; j < 4; j++) { const h = (1 - Math.abs(j) / 4.4) * w * 1.1; x.fillStyle = j % 2 ? "#fff4ea" : "#ead6e2"; x.beginPath(); x.moveTo(q + j * w * 0.22 - 4, y); x.lineTo(q + j * w * 0.22, y - h - 8); x.lineTo(q + j * w * 0.22 + 4, y); x.fill(); } }
    for (let i = 0; i < 60; i++) puff(r() * W, 430 + r() * 100, 180 + r() * 220, i % 3 ? "rgba(255,240,236,.5)" : "rgba(240,176,186,.45)");
  }
  const f = x.createLinearGradient(0, HZ - 26, 0, HZ + 4), c = "#" + new THREE.Color(k.haze).getHexString(); f.addColorStop(0, c + "00"); f.addColorStop(1, c); x.fillStyle = f; x.fillRect(0, HZ - 26, W, 30); x.fillStyle = c; x.fillRect(0, HZ + 3, W, H - HZ);
  if (k.gain) { const v = Math.round(255 * (1 - 1 / k.gain)); x.globalCompositeOperation = "color-dodge"; x.fillStyle = "rgb(" + v + "," + v + "," + v + ")"; x.fillRect(0, 0, W, H); }
  return cv;
}
function dome(era) {
  if (!LOOK[era]) return null; if (cache[era]) return cache[era];
  const t = new THREE.CanvasTexture(paint(era)); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
  const m = new THREE.Mesh(new THREE.SphereGeometry(300, 40, 24), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false })); m.renderOrder = -100; m.frustumCulled = false; return cache[era] = m;
}
/* 지도에 까는 것: 하늘 도시의 구름바다, 은하의 별빛 바다 */
function ground(scene, era) {
  const old = scene.userData.ground; if (old) { scene.remove(old); old.geometry.dispose(); old.material.dispose(); scene.userData.ground = null; }
  let o = null; const r = EreverseLand.rng(era * 31);
  if (era === 6) {
    o = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x2c1c30 }), 1500); const q = new THREE.Object3D(), c = new THREE.Color();
    for (let i = 0; i < 1500; i++) { const a = r() * 6.283, d = 24 + Math.sqrt(r()) * 150, s = 1.4 + r() * r() * 5; q.position.set(Math.cos(a) * d, -0.85 - s * 0.3, Math.sin(a) * d); q.scale.set(s * 1.5, 0.6 + s * 0.42, s); q.rotation.y = r() * 3; q.updateMatrix(); o.setMatrixAt(i, q.matrix); o.setColorAt(i, c.set([0xf6eef4, 0xf4dcd8, 0xe6cbe0][i % 3])); }
  } else if (era === 7) {
    const p = [], col = []; for (let i = 0; i < 1500; i++) { p.push((r() - 0.5) * 420, -0.45, (r() - 0.5) * 420); const c = new THREE.Color([0xffffff, 0xffc8ec, 0xa8e4ff][i % 3]); col.push(c.r, c.g, c.b); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); o = new THREE.Points(g, new THREE.PointsMaterial({ size: 2.4, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0.8 }));
  }
  if (o) { o.frustumCulled = false; scene.add(o); scene.userData.ground = o; }
}
/* 가로등 아래로 번지는 불빛 */
const POOL = { 5: 0xff9a3c, 2: 0xffc46a, 4: 0xa04bff, 7: 0xff9a50 }, pools = {}; let spot = null;
function pool(era) {
  if (!POOL[era]) return null; if (pools[era]) return pools[era];
  if (!spot) { const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, "rgba(255,255,255,.75)"); g.addColorStop(0.4, "rgba(255,255,255,.3)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); spot = new THREE.CanvasTexture(c); }
  const m = new THREE.MeshBasicMaterial({ map: spot, color: POOL[era], transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }); EreverseModels.SHARED.add(m); return pools[era] = m;
}
return { dome, ground, pool, haze: era => LOOK[era] && new THREE.Color(LOOK[era].haze).multiplyScalar(LOOK[era].gain || 1) };
})();
