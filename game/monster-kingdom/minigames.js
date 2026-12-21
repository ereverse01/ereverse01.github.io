/* 워드몬 킹덤 — 전치사 미니게임 3종 (캔버스 2D)
   · shoot  : 아래에 고정된 대포를 좌우로 움직여 떨어지는 전치사 방울만 맞힌다
   · rhythm : 박자에 맞춰 4줄 건반 위로 쏟아지는 전치사 음표를 누른다 (콤보가 쌓일수록 전치사 획득)
   · bubble : 위에 쌓인 구슬 중 전치사 구슬만 각도를 맞춰 쏘아 터뜨린다
   각 게임은 run(host, hud, words) → Promise<{ got, n, gold, note }> */

const FONT = 'Jua, "Apple SD Gothic Neo", sans-serif';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function canvasIn(host) {
  const c = document.createElement('canvas'); c.style.cssText = 'position:absolute;inset:0;touch-action:none;display:block'; host.appendChild(c);
  const ctx = c.getContext('2d'), g = { c, ctx, W: 0, H: 0 };
  g.fit = () => { const r = host.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); g.W = r.width; g.H = r.height; c.width = r.width * d; c.height = r.height * d; c.style.width = r.width + 'px'; c.style.height = r.height + 'px'; ctx.setTransform(d, 0, 0, d, 0, 0); };
  g.fit(); addEventListener('resize', g.fit); g.off = () => removeEventListener('resize', g.fit);
  g.pt = e => { const r = c.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  return g;
}
function bubble(ctx, x, y, r, word, hue, opt = {}) {
  ctx.save(); ctx.translate(x, y); if (opt.scale) ctx.scale(opt.scale, opt.scale); ctx.globalAlpha = opt.alpha ?? 1;
  const gr = ctx.createRadialGradient(-r * .35, -r * .4, r * .1, 0, 0, r);
  gr.addColorStop(0, '#ffffff'); gr.addColorStop(.35, `hsl(${hue},90%,82%)`); gr.addColorStop(1, `hsl(${hue},70%,58%)`);
  ctx.shadowColor = opt.glow || `hsla(${hue},90%,70%,.8)`; ctx.shadowBlur = opt.glow ? 22 : 10;
  ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
  ctx.lineWidth = 2; ctx.strokeStyle = opt.ring || 'rgba(255,255,255,.85)'; ctx.stroke();
  ctx.fillStyle = '#1f1442'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  let fs = r * .62; ctx.font = `${fs}px ${FONT}`; while (ctx.measureText(word).width > r * 1.7 && fs > 8) { fs -= 1; ctx.font = `${fs}px ${FONT}`; }
  ctx.fillText(word, 0, 1); ctx.restore();
}
function floaters() {
  const list = [];
  return {
    add: (x, y, txt, col) => list.push({ x, y, txt, col, t: 0 }),
    burst: (x, y, hue) => { for (let i = 0; i < 10; i++) { const a = Math.random() * Math.PI * 2, v = rand(60, 200); list.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, hue, t: 0, p: 1 }); } },
    draw(ctx, dt) {
      for (let i = list.length - 1; i >= 0; i--) { const f = list[i]; f.t += dt; if (f.t > (f.p ? .5 : .8)) { list.splice(i, 1); continue; }
        if (f.p) { f.x += f.vx * dt; f.y += f.vy * dt; ctx.globalAlpha = 1 - f.t / .5; ctx.fillStyle = `hsl(${f.hue},90%,75%)`; ctx.beginPath(); ctx.arc(f.x, f.y, 4, 0, Math.PI * 2); ctx.fill(); }
        else { ctx.globalAlpha = 1 - f.t / .8; ctx.font = `20px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = f.col || '#ffe48a'; ctx.shadowColor = '#000'; ctx.shadowBlur = 6; ctx.fillText(f.txt, f.x, f.y - f.t * 50); ctx.shadowBlur = 0; }
        ctx.globalAlpha = 1; }
    }
  };
}
function bg(ctx, W, H, top, bot) { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, top); g.addColorStop(1, bot); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
function addGot(R, w, k = 1) { R.got[w] = (R.got[w] || 0) + k; R.n += k; }

/* ================= 1. 대포 사격 ================= */
export function shoot(host, hud, words) {
  return new Promise(done => {
    const g = canvasIn(host), { ctx } = g, fx = floaters(), R = { got: {}, n: 0, gold: 0 };
    const TIME = 30; let t = TIME, combo = 0, best = 0, cx = g.W / 2, tx = cx, fireT = 0, spawnT = .3, last = 0, alive = true;
    const bullets = [], drops = [];
    /* 아래 조종판을 끌면 좌우 이동, 위쪽 화면을 탭하면 그때만 한 발 발사 */
    const PAD = 100, CY = () => g.H - PAD - 34, ptrs = {}, SW = () => g.W * .66, FB = () => ({ x: g.W * .835, y: g.H - PAD / 2 - 4, r: Math.min(40, g.W * .12) });
    const fire = () => { if (fireT > 0 || !alive) return; bullets.push({ x: cx, y: CY() - 36 }); fireT = .08; recoil = 1; tone(900, .05, 'square', .04); };
    /* 두 손 조작: 왼쪽 아래 막대를 끌면 이동, 오른쪽 아래 버튼을 누르면 발사 (동시에 눌러도 된다).
       위쪽 화면을 눌러도 지금 자리에서 발사 */
    const slide = x => { tx = clamp(26 + (x - 14) / (SW() - 28) * (g.W - 52), 26, g.W - 26); };
    let holdFire = 0, fireDown = false;
    g.c.addEventListener('pointerdown', e => { e.preventDefault(); g.c.setPointerCapture?.(e.pointerId); const p = g.pt(e), fb = FB();
      if (p.y > g.H - PAD - 14 && p.x < SW()) { ptrs[e.pointerId] = 'move'; slide(p.x); }
      else { ptrs[e.pointerId] = 'fire'; fire(); holdFire = .22; } });
    g.c.addEventListener('pointermove', e => { if (ptrs[e.pointerId] === 'move') slide(g.pt(e).x); });
    const up = e => { delete ptrs[e.pointerId]; }; g.c.addEventListener('pointerup', up); g.c.addEventListener('pointercancel', up);
    const key = e => { if (e.key === 'ArrowLeft') tx = clamp(tx - 40, 26, g.W - 26); else if (e.key === 'ArrowRight') tx = clamp(tx + 40, 26, g.W - 26); else if (e.key === ' ' || e.key === 'ArrowUp') { e.preventDefault(); fire(); } };
    addEventListener('keydown', key); let recoil = 0;
    const spawn = () => { const isP = Math.random() < .5, w = isP ? pick(words.preps) : pick(words.others), r = 30;
      drops.push({ x: rand(r + 6, g.W - r - 6), y: -r, r, w, isP, hue: Math.floor(rand(0, 360)), v: 45 + (TIME - t) * 2.4 + rand(0, 25), sway: rand(0, 6) }); };
    const finish = () => { if (!alive) return; alive = false; g.off(); removeEventListener('keydown', key); R.gold += best >= 8 ? 30 : 0; R.note = `최고 콤보 ${best}`; done(R); };
    hud.stop = finish;
    const loop = now => {
      if (!alive) return; const dt = Math.min(.05, (now - (last || now)) / 1000); last = now;
      t -= dt; if (t <= 0) return finish(); hud.set(`⏱ ${Math.ceil(t)}`, `🎯 ${R.n}`, combo > 1 ? `🔥 ${combo}` : '');
      spawnT -= dt; if (spawnT <= 0) { spawn(); spawnT = Math.max(.42, .95 - (TIME - t) * .018); }
      fireT -= dt; recoil = Math.max(0, recoil - dt * 8); fireDown = Object.values(ptrs).includes('fire');
      if (fireDown) { holdFire -= dt; if (holdFire <= 0) { fire(); holdFire = .2; } }
      cx += (tx - cx) * Math.min(1, dt * 14);
      bg(ctx, g.W, g.H, '#1c2f6e', '#120c34');
      ctx.strokeStyle = 'rgba(143,240,255,.08)'; ctx.lineWidth = 1; for (let y = (now / 30) % 40; y < g.H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(g.W, y); ctx.stroke(); }
      for (let i = bullets.length - 1; i >= 0; i--) { const b = bullets[i]; b.y -= 640 * dt; if (b.y < -10) { bullets.splice(i, 1); continue; }
        ctx.fillStyle = '#8ff0ff'; ctx.shadowColor = '#8ff0ff'; ctx.shadowBlur = 12; ctx.beginPath(); ctx.ellipse(b.x, b.y, 3.5, 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
        for (const d of drops) if (!d.dead && Math.hypot(d.x - b.x, d.y - b.y) < d.r + 4) { bullets.splice(i, 1); d.dead = true;
          if (d.isP) { combo++; best = Math.max(best, combo); addGot(R, d.w); const gg = 2 + Math.min(combo, 4); R.gold += gg; fx.burst(d.x, d.y, d.hue); fx.add(d.x, d.y, `+${gg}`); }
          else { combo = 0; t = Math.max(0, t - 1.5); fx.add(d.x, d.y, '✕ -1.5초', '#ff9aa8'); fx.burst(d.x, d.y, 350); }
          break; }
      }
      for (let i = drops.length - 1; i >= 0; i--) { const d = drops[i]; if (d.dead) { drops.splice(i, 1); continue; } d.y += d.v * dt; d.x += Math.sin(now / 500 + d.sway) * 12 * dt;
        if (d.y > CY() - 24) { if (d.isP) { combo = 0; fx.add(d.x, g.H - 90, '놓쳤어요', '#b9b0dc'); } drops.splice(i, 1); continue; }
        bubble(ctx, d.x, d.y, d.r, d.w, d.hue); }
      /* 대포 */
      ctx.save(); ctx.translate(cx, CY() + recoil * 5);
      ctx.fillStyle = '#2a2160'; ctx.strokeStyle = '#c9a2ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(-30, 6, 60, 26, 10); ctx.fill(); ctx.stroke();
      const bg2 = ctx.createLinearGradient(-12, -36, 12, 0); bg2.addColorStop(0, '#8ff0ff'); bg2.addColorStop(1, '#c9a2ff'); ctx.fillStyle = bg2; ctx.shadowColor = '#8ff0ff'; ctx.shadowBlur = 16;
      ctx.beginPath(); ctx.roundRect(-10, -34, 20, 44, 8); ctx.fill(); ctx.beginPath(); ctx.arc(0, 8, 18, Math.PI, 0); ctx.fill();
      if (recoil > .4) { ctx.fillStyle = '#fff6b0'; ctx.shadowColor = '#ffd84a'; ctx.beginPath(); ctx.arc(0, -40, 10 * recoil, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore(); ctx.shadowBlur = 0;
      /* 조종판: 왼쪽 이동 막대 + 오른쪽 발사 버튼 */
      const py = g.H - PAD, sw = SW(), my = py + (PAD - 10) / 2, fb = FB();
      ctx.fillStyle = 'rgba(201,162,255,.14)'; ctx.strokeStyle = 'rgba(201,162,255,.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(8, py, sw - 8, PAD - 10, 20); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(143,240,255,.35)'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(26, my); ctx.lineTo(sw - 18, my); ctx.stroke();
      const kx = 14 + (cx - 26) / (g.W - 52) * (sw - 28);
      ctx.fillStyle = '#8ff0ff'; ctx.shadowColor = '#8ff0ff'; ctx.shadowBlur = 14; ctx.beginPath(); ctx.arc(kx, my, 20, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.font = '800 12px Jua, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('◀ 왼손으로 끌어서 이동 ▶', sw / 2 + 4, py + PAD - 22);
      const pr = fireDown ? .9 : 1; ctx.save(); ctx.translate(fb.x, fb.y); ctx.scale(pr, pr);
      const gr = ctx.createRadialGradient(-10, -12, 4, 0, 0, fb.r); gr.addColorStop(0, '#ffd0e0'); gr.addColorStop(1, '#ff4a7a'); ctx.fillStyle = gr; ctx.shadowColor = '#ff5d8a'; ctx.shadowBlur = fireDown ? 26 : 14;
      ctx.beginPath(); ctx.arc(0, 0, fb.r, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0; ctx.fillStyle = '#fff'; ctx.font = '900 17px Jua, sans-serif'; ctx.fillText('발사', 0, 1); ctx.restore();
      if (TIME - t < 4) { ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.font = '800 16px Jua, sans-serif'; ctx.fillText('🫲 왼손 이동 · 오른손 발사 🫱 (함께 눌러도 돼요)', g.W / 2, g.H * .45); }
      fx.draw(ctx, dt); requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
}

/* ================= 2. 리듬 건반 ================= */
let AC = null;
function tone(freq, dur = .12, type = 'sine', vol = .15) {
  try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume();
    const o = AC.createOscillator(), gn = AC.createGain(); o.type = type; o.frequency.value = freq; gn.gain.setValueAtTime(vol, AC.currentTime); gn.gain.exponentialRampToValueAtTime(.001, AC.currentTime + dur);
    o.connect(gn).connect(AC.destination); o.start(); o.stop(AC.currentTime + dur); } catch (e) {}
}

/* 리듬 게임 배경 노래: 직접 지은 짧은 곡 (C–G–Am–F 진행, 드럼·베이스·화음·멜로디) */
const mf = m => 440 * Math.pow(2, (m - 69) / 12);
let NZ = null;
function voice(at, m, dur, type, vol, dest) {
  const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.value = mf(m);
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + .015); g.gain.exponentialRampToValueAtTime(.001, at + dur);
  o.connect(g).connect(dest); o.start(at); o.stop(at + dur + .05);
}
function drum(at, kind, dest) {
  if (kind === 'k') { const o = AC.createOscillator(), g = AC.createGain(); o.frequency.setValueAtTime(150, at); o.frequency.exponentialRampToValueAtTime(40, at + .15);
    g.gain.setValueAtTime(.55, at); g.gain.exponentialRampToValueAtTime(.001, at + .2); o.connect(g).connect(dest); o.start(at); o.stop(at + .22); return; }
  if (!NZ) { NZ = AC.createBuffer(1, AC.sampleRate * .3, AC.sampleRate); const d = NZ.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const n = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); n.buffer = NZ;
  f.type = kind === 's' ? 'bandpass' : 'highpass'; f.frequency.value = kind === 's' ? 1800 : 7000;
  const v = kind === 's' ? .35 : .08, d = kind === 's' ? .16 : .04; g.gain.setValueAtTime(v, at); g.gain.exponentialRampToValueAtTime(.001, at + d);
  n.connect(f).connect(g).connect(dest); n.start(at); n.stop(at + d + .02);
}
const CH = [[48, 52, 55], [43, 47, 50], [45, 48, 52], [41, 45, 48]];
/* 8분음표 32개 = 4마디 멜로디 (null = 쉼) */
const MEL_A = [72, null, 76, 79, 79, null, 76, 74, 74, null, 71, 74, 79, null, 77, 76, 76, null, 72, 76, 81, null, 79, 76, 77, 76, 74, 72, 72, null, null, null];
const MEL_B = [79, 81, 79, 76, 72, null, 76, 79, 83, null, 81, 79, 74, null, 71, 74, 76, 79, 81, 84, 83, null, 81, 79, 77, 79, 81, 77, 76, null, 74, null];
function songStep(i, at, dest) {           // i = 8분음표 번호 (0부터)
  const beat = i / 2, bar = Math.floor(beat / 4), inBar = beat % 4, q = Number.isInteger(beat);
  if (bar === 0) { if (q) drum(at, inBar === 3 ? 's' : 'h', dest); if (q && inBar < 3) voice(at, 84, .06, 'square', .05, dest); return; }   // 카운트 인
  const sec = Math.floor((bar - 1) / 4), c = CH[(bar - 1) % 4], E = 60 / 100 / 2;
  if (q && (inBar === 0 || inBar === 2)) drum(at, 'k', dest); if (q && (inBar === 1 || inBar === 3)) drum(at, 's', dest); drum(at, 'h', dest);
  if (inBar === 2.5 && sec > 0) drum(at, 'k', dest);
  voice(at, c[0] - 12 + (i % 2 ? 12 : 0), E * .9, 'triangle', .22, dest);                                                       // 베이스
  if (q && inBar % 2 === 0) c.forEach(m => voice(at, m + 12, E * 3.6, 'sawtooth', .025, dest));                                  // 화음
  const mel = sec % 2 ? MEL_B : MEL_A, m = mel[((bar - 1) % 4) * 8 + (i % 8)];
  if (m) voice(at, m, E * 1.6, 'square', sec === 2 ? .07 : .055, dest);                                                          // 멜로디
}
export function rhythm(host, hud, words) {
  return new Promise(done => {
    const g = canvasIn(host), { ctx } = g, fx = floaters(), R = { got: {}, n: 0, gold: 0 };
    const BPM = 100, B = 60 / BPM, BEATS = 40, TRAVEL = 1.7, LANES = 4, KEYS = [523, 587, 659, 784], LCOL = [190, 275, 320, 45];
    const notes = []; let lastLane = -1;
    for (let b = 4; b < BEATS; b++) {
      const add = tm => { let ln; do ln = Math.floor(Math.random() * LANES); while (ln === lastLane); lastLane = ln; const isP = Math.random() < .78; notes.push({ tm, ln, isP, w: isP ? pick(words.preps) : pick(words.others), st: 0 }); };
      add(b * B); if (b > 18 && Math.random() < .3) add((b + .5) * B);
    }
    const endT = (BEATS + 2) * B; let ac0 = 0, sch = 0, mix = null, t0 = 0, combo = 0, best = 0, alive = true, last = 0, beatN = -1, flash = [0, 0, 0, 0], judge = null;
    const hitY = () => g.H - 120, speed = () => (hitY() + 30) / TRAVEL;
    const press = ln => { if (!alive) return; flash[ln] = 1; const now = (performance.now() - t0) / 1000;
      let best1 = null; for (const n of notes) if (!n.st && n.ln === ln && Math.abs(n.tm - now) < .2 && (!best1 || Math.abs(n.tm - now) < Math.abs(best1.tm - now))) best1 = n;
      if (!best1) { tone(KEYS[ln] / 2, .08, 'triangle', .05); return; }
      const x = (ln + .5) * g.W / LANES;
      if (!best1.isP) { best1.st = 3; combo = 0; judge = { txt: '앗! 전치사 아님', col: '#ff9aa8', t: 0 }; tone(160, .2, 'sawtooth', .08); fx.add(x, hitY() - 30, '✕', '#ff9aa8'); return; }
      const d = Math.abs(best1.tm - now), perfect = d < .08; best1.st = 1; combo++; best = Math.max(best, combo);
      tone(KEYS[ln] * (perfect ? 2 : 1), .14, 'sine', .09); R.gold += perfect ? 2 : 1; fx.burst(x, hitY(), LCOL[ln]);
      judge = { txt: perfect ? 'PERFECT' : 'GOOD', col: perfect ? '#8ff0ff' : '#ffe48a', t: 0 };
      if (combo % 4 === 0) { addGot(R, best1.w); fx.add(x, hitY() - 40, `${best1.w} +1`, '#7df0a8'); }
      if (combo % 10 === 0) { addGot(R, best1.w); R.gold += 10; fx.add(g.W / 2, hitY() - 90, `🔥 ${combo} 콤보 보너스!`, '#ff9ed8'); }
    };
    g.c.addEventListener('pointerdown', e => { e.preventDefault(); press(clamp(Math.floor(g.pt(e).x / (g.W / LANES)), 0, LANES - 1)); });
    const finish = () => { if (!alive) return; alive = false; g.off(); try { if (mix) { mix.gain.setTargetAtTime(0, AC.currentTime, .08); setTimeout(() => mix.disconnect(), 600); } } catch (e) {} R.gold += best * 2; R.note = `최고 콤보 ${best} (콤보 4마다 전치사 +1)`; done(R); };
    hud.stop = finish;
    const loop = now => {
      if (!alive) return; if (!t0) { t0 = now + 600; try { tone(0, .001, 'sine', 0); mix = AC.createGain(); mix.gain.value = .8; mix.connect(AC.destination); ac0 = AC.currentTime + .6; } catch (e) {} } const dt = Math.min(.05, (now - (last || now)) / 1000); last = now;
      const tt = (now - t0) / 1000; if (tt > endT) return finish();
      if (mix) while (sch < BEATS * 2 && sch * B / 2 < tt + .25) { try { songStep(sch, ac0 + sch * B / 2, mix); } catch (e) {} sch++; }
      const bn = Math.floor(tt / B); if (bn !== beatN && tt >= 0) beatN = bn;
      hud.set(`🎵 ${Math.max(0, BEATS - Math.max(0, bn))}박`, `🎯 ${R.n}`, combo > 1 ? `🔥 ${combo}` : '');
      const W = g.W, H = g.H, lw = W / LANES, hy = hitY(), sp = speed();
      bg(ctx, W, H, '#2a1452', '#0f0a28');
      const pulse = tt >= 0 ? 1 - (tt % B) / B : 0;
      for (let i = 0; i < LANES; i++) { ctx.fillStyle = `hsla(${LCOL[i]},80%,60%,${.06 + flash[i] * .25})`; ctx.fillRect(i * lw + 2, 0, lw - 4, H); flash[i] = Math.max(0, flash[i] - dt * 4); }
      ctx.strokeStyle = `rgba(255,255,255,${.35 + pulse * .5})`; ctx.lineWidth = 3; ctx.shadowColor = '#ff9ed8'; ctx.shadowBlur = 10 + pulse * 14; ctx.beginPath(); ctx.moveTo(0, hy); ctx.lineTo(W, hy); ctx.stroke(); ctx.shadowBlur = 0;
      for (const n of notes) {
        if (!n.st && tt - n.tm > .2) { n.st = 2; if (n.isP) { combo = 0; judge = { txt: 'MISS', col: '#b9b0dc', t: 0 }; } }
        if (n.st === 1 || n.st === 3) continue; const y = hy - (n.tm - tt) * sp; if (y < -40 || y > H + 40) continue;
        const x = (n.ln + .5) * lw;
        if (n.isP) bubble(ctx, x, y, Math.min(30, lw * .36), n.w, LCOL[n.ln], { alpha: n.st === 2 ? .3 : 1 });
        else bubble(ctx, x, y, Math.min(26, lw * .3), n.w, 0, { alpha: n.st === 2 ? .25 : .9, ring: '#ff5a6e', glow: 'rgba(255,60,90,.6)' });
      }
      /* 건반 */
      for (let i = 0; i < LANES; i++) { const x = i * lw + 6, y = H - 104, on = flash[i];
        const kg = ctx.createLinearGradient(0, y, 0, H); kg.addColorStop(0, `hsl(${LCOL[i]},85%,${70 + on * 15}%)`); kg.addColorStop(1, `hsl(${LCOL[i]},60%,40%)`);
        ctx.fillStyle = kg; ctx.shadowColor = `hsl(${LCOL[i]},90%,70%)`; ctx.shadowBlur = 8 + on * 20; ctx.beginPath(); ctx.roundRect(x, y + on * 4, lw - 12, 92, 14); ctx.fill(); ctx.shadowBlur = 0; }
      if (judge) { judge.t += dt; ctx.globalAlpha = Math.max(0, 1 - judge.t / .6); ctx.font = `28px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = judge.col; ctx.shadowColor = judge.col; ctx.shadowBlur = 14; ctx.fillText(judge.txt, W / 2, hy - 70 - judge.t * 30); ctx.shadowBlur = 0; ctx.globalAlpha = 1; }
      if (combo > 1) { ctx.font = `46px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillText(combo + ' COMBO', W / 2, H * .38); }
      if (tt < 0) { ctx.font = `34px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.fillText('준비…', W / 2, H * .4); }
      fx.draw(ctx, dt); requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
}

/* ================= 3. 버블 슈터 ================= */
export function bubbles(host, hud, words) {
  return new Promise(done => {
    const g = canvasIn(host), { ctx } = g, fx = floaters(), R = { got: {}, n: 0, gold: 0 };
    const COLS = 6, Rr = () => g.W / (COLS * 2 + 1), rowH = () => Rr() * 1.74, top = 10;
    let grid = [], par = 0, shots = 18, miss = 0, alive = true, last = 0, aim = null, ball = null, falling = [], shake = null;
    const cell = () => { const isP = Math.random() < .38; return { w: isP ? pick(words.preps) : pick(words.others), isP, hue: Math.floor(rand(0, 360)) }; };
    const shifted = r => (r + par) % 2 === 1, ncol = r => shifted(r) ? COLS - 1 : COLS;
    const newRow = r => Array.from({ length: COLS }, (_, c) => c < ncol(r) ? cell() : null);
    for (let r = 0; r < 6; r++) grid.push(newRow(r));
    const pos = (r, c) => ({ x: Rr() + c * Rr() * 2 + (shifted(r) ? Rr() : 0), y: top + Rr() + r * rowH() });
    const nbrs = (r, c) => { const s = shifted(r), out = [[r, c - 1], [r, c + 1]]; for (const dr of [-1, 1]) { if (s) out.push([r + dr, c], [r + dr, c + 1]); else out.push([r + dr, c - 1], [r + dr, c]); } return out.filter(([a, b]) => grid[a] && grid[a][b]); };
    const prepsLeft = () => grid.some(row => row.some(x => x && x.isP));
    const launcher = () => ({ x: g.W / 2, y: g.H - 56 });
    const setAim = e => { const p = g.pt(e), L = launcher(); let a = Math.atan2(p.y - L.y, p.x - L.x); if (a > -0.17) a = a > Math.PI / 2 ? -Math.PI + .17 : -.17; a = clamp(a, -Math.PI + .17, -.17); aim = a; };
    g.c.addEventListener('pointerdown', e => { if (ball || !alive) return; g.c.setPointerCapture?.(e.pointerId); setAim(e); });
    g.c.addEventListener('pointermove', e => { if (aim != null && !ball && (e.buttons || e.pointerType === 'touch')) setAim(e); });
    g.c.addEventListener('pointerup', () => { if (aim == null || ball || !alive || shots <= 0) return; const L = launcher(), v = 820; ball = { x: L.x, y: L.y, vx: Math.cos(aim) * v, vy: Math.sin(aim) * v }; shots--; tone(660, .06, 'triangle', .06); });
    const dropFloaters = () => {
      const seen = new Set(), q = []; grid[0]?.forEach((x, c) => { if (x) { q.push([0, c]); seen.add('0,' + c); } });
      while (q.length) { const [r, c] = q.shift(); for (const [a, b] of nbrs(r, c)) { const k = a + ',' + b; if (!seen.has(k)) { seen.add(k); q.push([a, b]); } } }
      let n = 0; grid.forEach((row, r) => row.forEach((x, c) => { if (x && !seen.has(r + ',' + c)) { const p = pos(r, c); falling.push({ ...x, x: p.x, y: p.y, vy: 0 }); if (x.isP) addGot(R, x.w); R.gold += x.isP ? 3 : 1; grid[r][c] = null; n++; } }));
      if (n) fx.add(g.W / 2, g.H * .5, `와르르 ${n}개!`, '#7df0a8');
    };
    const hit = (r, c) => {
      const x = grid[r][c], p = pos(r, c); host.dataset.last = x.w + (x.isP ? ':P' : ':X');
      if (!x.isP) { miss++; shake = { r, c, t: 0 }; fx.add(p.x, p.y, '전치사 아님!', '#ff9aa8'); tone(150, .18, 'sawtooth', .07);
        if (miss % 3 === 0) { par = 1 - par; grid.unshift(newRow(0)); fx.add(g.W / 2, g.H * .45, '구슬이 한 줄 내려와요!', '#ffe48a'); } return; }
      const q = [[r, c]], seen = new Set([r + ',' + c]), pop = [];
      while (q.length) { const [a, b] = q.shift(); pop.push([a, b]); for (const [y2, x2] of nbrs(a, b)) { const k = y2 + ',' + x2; if (!seen.has(k) && grid[y2][x2].isP) { seen.add(k); q.push([y2, x2]); } } }
      pop.forEach(([a, b]) => { const pp = pos(a, b), it = grid[a][b]; addGot(R, it.w); R.gold += 3; fx.burst(pp.x, pp.y, it.hue); grid[a][b] = null; });
      fx.add(p.x, p.y, pop.length > 1 ? `연쇄 ${pop.length}!` : `${x.w} +1`); tone(880, .15, 'sine', .12);
      dropFloaters(); while (grid.length && grid[grid.length - 1].every(v => !v)) grid.pop();
    };
    const finish = why => { if (!alive) return; alive = false; g.off(); if (!prepsLeft()) R.gold += 30; R.note = why; done(R); };
    hud.stop = () => finish('그만했어요');
    const loop = now => {
      if (!alive) return; const dt = Math.min(.04, (now - (last || now)) / 1000); last = now;
      const W = g.W, H = g.H, rr = Rr(), L = launcher();
      hud.set(`🔵 ${shots}발`, `🎯 ${R.n}`, miss ? `✕ ${miss}` : '');
      bg(ctx, W, H, '#123a5a', '#0e0b2c');
      const deadY = H - 150; ctx.strokeStyle = 'rgba(255,154,168,.4)'; ctx.setLineDash([6, 6]); ctx.beginPath(); ctx.moveTo(0, deadY); ctx.lineTo(W, deadY); ctx.stroke(); ctx.setLineDash([]);
      grid.forEach((row, r) => row.forEach((x, c) => { if (!x) return; const p = pos(r, c); let dx = 0; if (shake && shake.r === r && shake.c === c) dx = Math.sin(shake.t * 50) * 5 * (1 - shake.t / .4);
        bubble(ctx, p.x + dx, p.y, rr - 1.5, x.w, x.hue); }));
      if (shake) { shake.t += dt; if (shake.t > .4) shake = null; }
      falling = falling.filter(f => { f.vy += 1400 * dt; f.y += f.vy * dt; bubble(ctx, f.x, f.y, rr - 1.5, f.w, f.hue, { alpha: .8 }); return f.y < H + 40; });
      /* 조준선 */
      if (aim != null && !ball) { let x = L.x, y = L.y, vx = Math.cos(aim), vy = Math.sin(aim); ctx.fillStyle = 'rgba(143,240,255,.8)';
        for (let i = 0; i < 70; i++) { x += vx * 9; y += vy * 9; if (x < rr || x > W - rr) vx = -vx; if (y < top) break; if (i % 2 === 0) { ctx.beginPath(); ctx.arc(x, y, 2.5, 0, Math.PI * 2); ctx.fill(); } } }
      if (ball) {
        const steps = 4; for (let s = 0; s < steps && ball; s++) {
          ball.x += ball.vx * dt / steps; ball.y += ball.vy * dt / steps;
          if (ball.x < rr * .6) { ball.x = rr * .6; ball.vx *= -1; } if (ball.x > W - rr * .6) { ball.x = W - rr * .6; ball.vx *= -1; }
          if (ball.y < top) { ball = null; fx.add(W / 2, 60, '빗나갔어요', '#b9b0dc'); break; }
          let found = null, fd = rr * 1.45; grid.forEach((row, r) => row.forEach((x, c) => { if (x) { const p = pos(r, c), d = Math.hypot(p.x - ball.x, p.y - ball.y); if (d < fd) { fd = d; found = [r, c]; } } }));
          if (found) { ball = null; hit(...found); }
        }
        if (ball) { ctx.fillStyle = '#fff'; ctx.shadowColor = '#8ff0ff'; ctx.shadowBlur = 16; ctx.beginPath(); ctx.arc(ball.x, ball.y, rr * .55, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0; }
      }
      /* 발사대 */
      ctx.save(); ctx.translate(L.x, L.y); ctx.rotate((aim ?? -Math.PI / 2) + Math.PI / 2);
      const lg = ctx.createLinearGradient(0, -40, 0, 10); lg.addColorStop(0, '#8ff0ff'); lg.addColorStop(1, '#c9a2ff'); ctx.fillStyle = lg; ctx.shadowColor = '#8ff0ff'; ctx.shadowBlur = 14;
      ctx.beginPath(); ctx.roundRect(-9, -44, 18, 44, 8); ctx.fill(); ctx.restore(); ctx.shadowBlur = 0;
      ctx.fillStyle = '#2a2160'; ctx.strokeStyle = '#c9a2ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(L.x, L.y, 24, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      if (!ball && shots > 0) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(L.x, L.y, rr * .5, 0, Math.PI * 2); ctx.fill(); }
      ctx.font = `13px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = '#b9b0dc'; ctx.fillText('끌어서 조준 → 손을 떼면 발사', W / 2, H - 14);
      fx.draw(ctx, dt);
      const lowest = grid.reduce((m, row, r) => row.some(Boolean) ? r : m, -1);
      if (!prepsLeft()) return finish('전치사 구슬을 모두 터뜨렸어요! 🪙+30');
      if (lowest >= 0 && pos(lowest, 0).y + rr > deadY) return finish('구슬이 선까지 내려왔어요');
      if (shots <= 0 && !ball && !falling.length) return finish('구슬을 다 쐈어요');
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
}
export const MODES = { shoot: { run: shoot, n: '🔫 전치사 사격', d: '왼손으로 대포를 옮기고 오른손으로 발사!', help: '왼쪽 아래 막대를 끌면 대포가 움직여요 · 오른쪽 아래 발사 버튼을 누르면 쏴요 (누르고 있으면 연발)\n두 손으로 동시에 눌러도 돼요\n전치사가 아닌 방울을 맞히면 1.5초 줄어요' },
  rhythm: { run: rhythm, n: '🎹 전치사 리듬', d: '신나는 노래 박자에 맞춰 건반을 눌러요. 콤보 4마다 전치사 +1', help: '음표가 빛나는 선에 닿을 때 그 줄 건반을 눌러요\n빨간 테두리(전치사 아님)는 누르지 마세요' },
  bubble: { run: bubbles, n: '🫧 전치사 버블', d: '각도를 맞춰 쏘아 전치사 구슬만 터뜨려요', help: '끌어서 조준하고 손을 떼면 발사! 벽에 튕겨요\n전치사 구슬끼리 붙어 있으면 연쇄로 터지고, 매달린 구슬은 와르르 떨어져요\n전치사가 아닌 구슬을 3번 맞히면 구슬이 한 줄 내려와요' } };
