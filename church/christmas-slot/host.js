// 은혜 잭팟 대잔치 (질문 슬롯머신) — TV(아이패드) 진행 화면
import { DEFAULT_NAMES, ABSENT_SEATS, LIGHT, HEAVY, HEAVY_PLAN, QUIZZES, SCORE, DEFAULT_SCHEDULE } from './data.js?v=20261219n';
import { ICONS, PRAISE_ICONS, injectIcons, icon } from './icons.js?v=20261219n';
import { connect, parseDb, defaultDb } from './net.js?v=20261219n';

const KEY = 'xmas-slot-host-v1';
const $ = s => document.querySelector(s);
const app = $('#app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pick = a => a[Math.floor(Math.random() * a.length)];
const clone = o => JSON.parse(JSON.stringify(o));
const LOCAL = new URLSearchParams(location.search).has('local');
const EV = { quiz: '🎄 퀴즈', praise: '💬 칭찬', gift: '🎁 선물' };
const TOTAL = () => S.schedule.length;

injectIcons();

// ------------------------------------------------------------ 상태
function fresh(prev, keepRoom) {
  return {
    phase: 'setup',
    names: prev?.names || [...DEFAULT_NAMES],
    db: prev?.db ?? defaultDb(),
    quizSec: prev?.quizSec || 15,
    schedule: prev?.schedule || clone(DEFAULT_SCHEDULE),
    room: keepRoom && prev?.room ? prev.room : Math.random().toString(36).slice(2, 6).toUpperCase(),
    schedVer: 2, turn: 0, again: false, step: 'ready', override: '',
    reels: ['tree', 'gift', 'bell'],
    usedLight: [], usedHeavy: [], heavyGot: {}, heavyIdx: {},
    quizIdx: 0, quizOrder: shuffledQuizzes(prev?.schedule), math: Array.from({ length: 3 }, () => 51 + Math.floor(Math.random() * 49)), scores: {}, card: null, quiz: null, praiseIdx: 0, history: [],
  };
}
const norm = t => String(t ?? '').replace(/\s+/g, '');
const isText = q => q.type === 'text';
// ---- 서술형 정답: 이 아이패드에만 저장 (공개 저장소에 이름을 올리지 않기 위해)
const ANS_KEY = 'xmas-slot-answers';
let ANS = (() => { try { return JSON.parse(localStorage.getItem(ANS_KEY)) || {}; } catch { return {}; } })();
let ansFromLink = false;
(() => { // 주소 뒤 #answers=… 링크로 한 번에 넣기 (# 뒤는 서버로 보내지지 않음)
  const m = location.hash.match(/answers=([^&]+)/); if (!m) return;
  try {
    const b = atob(m[1].replace(/-/g, '+').replace(/_/g, '/'));
    ANS = JSON.parse(new TextDecoder().decode(Uint8Array.from(b, c => c.charCodeAt(0))));
    localStorage.setItem(ANS_KEY, JSON.stringify(ANS)); ansFromLink = true;
  } catch (e) { console.warn(e); }
  history.replaceState(null, '', location.pathname + location.search);
})();
// 이미 열린 화면에서 링크를 눌러 # 뒤만 바뀐 경우에도 반영
addEventListener('hashchange', () => { if (/answers=/.test(location.hash)) location.reload(); });
const fieldAnswers = f => {
  if (f.key === 'absent' && ANS.absent?.length) return ANS.absent;
  if ((f.key === 'pastor' || f.key === 'wife') && ANS[f.key]) return [ANS[f.key]];
  return f.answers;
};
const resolveQuiz = q => (isText(q) && q.fields.some(f => f.key) ? { ...q, fields: q.fields.map(f => ({ ...f, answers: fieldAnswers(f) })) } : q);
const quizReady = q0 => { const q = resolveQuiz(q0); return !isText(q) || q.gen || q.fields.every(f => f.answers.length && f.answers.every(a => norm(a))); };
const readyIdx = () => QUIZZES.map((q, i) => (quizReady(q) ? i : -1)).filter(i => i >= 0);
function shuffledQuizzes(schedule) {
  const sh = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const ids = readyIdx(), must = sh(ids.filter(i => QUIZZES[i].must)), rest = sh(ids.filter(i => !QUIZZES[i].must));
  const cnt = (schedule || DEFAULT_SCHEDULE).filter(x => x.e === 'quiz').length || 10;
  const k = Math.max(0, cnt - must.length);
  return [...sh([...must, ...rest.slice(0, k)]), ...rest.slice(k)];
}
let S = (() => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } })() || fresh();
// 저장된 이름이 예전 기본값 그대로면 지금 정해 둔 이름으로 바꾼다
const OLD_NAMES = [Array.from({ length: 8 }, (_, i) => `${i + 1}번`), ['성찬', '민영', '희원', '원빈', '진원', '이레', '상희', '석우']];
if (OLD_NAMES.some(o => S.names.every((n, i) => n === o[i]))) S.names = [...DEFAULT_NAMES];
// 쓸 수 있는 문제가 바뀌면(정답 입력 등) 이미 낸 문제는 그대로 두고 남은 순서만 다시 짠다
const quizSlots = () => (S.schedule || DEFAULT_SCHEDULE).filter(x => x.e === 'quiz').length || 10;
// 꼭 나와야 하는 문제(must)가 이번 게임 퀴즈 칸 안에 다 들어 있는지
const mustInPlace = () => {
  const head = S.quizOrder.slice(0, quizSlots());
  return readyIdx().filter(i => QUIZZES[i].must).every(i => head.includes(i));
};
function refreshQuizOrder() {
  const ok = Array.isArray(S.quizOrder) && S.quizOrder.length === readyIdx().length && !S.quizOrder.some(i => !QUIZZES[i] || !quizReady(QUIZZES[i])) && mustInPlace();
  if (ok) return;
  const used = (S.quizOrder || []).slice(0, S.quizIdx || 0).filter(i => QUIZZES[i]);
  // 남은 퀴즈 칸에 아직 안 낸 must 문제를 먼저 넣고, 남는 칸만 랜덤 객관식으로 채운다
  const sh = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const left = readyIdx().filter(i => !used.includes(i));
  const must = sh(left.filter(i => QUIZZES[i].must)), rest = sh(left.filter(i => !QUIZZES[i].must));
  const k = Math.max(0, quizSlots() - used.length - must.length);
  S.quizOrder = [...used, ...sh([...must, ...rest.slice(0, k)]), ...rest.slice(k)];
}
// 참석 인원이 바뀐 새 순서표로 갈아 끼우기 (예전 8명 순서표가 저장돼 있으면)
if (S.schedVer !== 2) { S.schedule = clone(DEFAULT_SCHEDULE); S.schedVer = 2; if (S.turn >= S.schedule.length) { S.turn = 0; S.again = false; S.step = 'ready'; } }
refreshQuizOrder();
const newMath = () => Array.from({ length: 3 }, () => 51 + Math.floor(Math.random() * 49)); // 51~99
if (!Array.isArray(S.math)) S.math = newMath();
const quizAt = n => {
  const qz = QUIZZES[S.quizOrder[n % S.quizOrder.length]];
  if (qz.gen === 'sum3') { const [a, b, c] = S.math; return { ...qz, q: `${a} + ${b} + ${c} = ?`, fields: [{ label: '답', answers: [String(a + b + c)] }] }; }
  return resolveQuiz(qz);
};
const quizSec = qz => qz.sec || S.quizSec;
if (!S.db && !LOCAL) S.db = defaultDb(); // 저장된 주소가 비어 있으면 기본 주소 사용
const save = () => localStorage.setItem(KEY, JSON.stringify(S));

const pid = i => 'p' + i;
const name = i => S.names[i] || `${i + 1}번`;
const coupleOf = i => Math.floor(i / 2);
const isAbsent = i => ABSENT_SEATS.includes(i);
const ACTIVE = [0, 1, 2, 3, 4, 5, 6, 7].filter(i => !isAbsent(i));
const PER = ACTIVE.length; // 한 바퀴 판 수
const mateOf = i => i ^ 1;
// 퀴즈는 개인전이라 못 온 사람 몫을 대신 답하지 않는다 (대신 답하게 하려면 아래 [] 를 ABSENT_SEATS.filter(i => !isAbsent(mateOf(i))) 로)
const PROXIED = [];
const rowName = i => (isAbsent(i) ? `${name(i)} (${name(mateOf(i))} 대신)` : name(i));
const coupleName = c => [c * 2, c * 2 + 1].filter(i => !isAbsent(i)).map(name).join(' · ');
const coupleScore = c => (S.scores[pid(c * 2)] || 0) + (S.scores[pid(c * 2 + 1)] || 0);
const slot = () => S.schedule[S.turn];

// ------------------------------------------------------------ 실시간 연결
let net = null, joined = {}, notes = {}, netNote = '';
const roomPath = p => `rooms/${S.room}${p ? '/' + p : ''}`;
async function ensureNet() {
  if (net) return net;
  if (!S.db && !LOCAL) { netNote = '연결 주소가 없어 휴대폰 참여 없이 진행해요'; return null; }
  try {
    net = await connect(S.db, { local: LOCAL });
    net.on(roomPath('joined'), v => { joined = v || {}; onJoined(); });
    net.on(roomPath('notes'), v => { notes = v || {}; onJoined(); if (S.step === 'praise' && $('#overlay:not(.hidden) .praise')) showPraise(); });
    netNote = '';
  } catch (e) {
    console.error(e);
    netNote = '실시간 연결에 실패했어요. 휴대폰 참여 없이 진행할 수 있어요.';
    net = null;
  }
  return net;
}
async function publishRoom() {
  if (!net) return;
  const players = {};
  S.names.forEach((n, i) => (players[pid(i)] = { name: name(i), seat: i + 1, couple: coupleOf(i), absent: isAbsent(i) }));
  await net.update(roomPath(), { players, scores: S.scores, createdAt: net.TS() });
}
let onJoinedHook = () => {};
function onJoined() { onJoinedHook(); }

// ------------------------------------------------------------ 소리
let ac = null, sfxOut = null, bgmOut = null;
let muted = localStorage.getItem('xmas-mute') === '1';
let musicOn = localStorage.getItem('xmas-music') !== '0';
// 아이패드·아이폰은 무음 스위치가 켜져 있으면 웹 소리가 안 난다. 소리 없는 <audio>를 함께 틀면 무음 모드에서도 들린다.
let unlockEl = null;
function silentWav() {
  const n = 800, b = new Uint8Array(44 + n), v = new DataView(b.buffer), w = (o, t) => [...t].forEach((c, i) => b[o + i] = c.charCodeAt(0));
  w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true); b.fill(128, 44);
  return 'data:audio/wav;base64,' + btoa(String.fromCharCode(...b));
}
function audio() {
  if (!ac) {
    try {
      if (navigator.audioSession) navigator.audioSession.type = 'playback';
      ac = new (window.AudioContext || window.webkitAudioContext)();
      sfxOut = ac.createGain(); sfxOut.gain.value = 1; sfxOut.connect(ac.destination);
      bgmOut = ac.createGain(); bgmOut.gain.value = 0; bgmOut.connect(ac.destination);
    } catch {}
  }
  if (!unlockEl) { unlockEl = new Audio(silentWav()); unlockEl.loop = true; unlockEl.setAttribute('playsinline', ''); }
  if (unlockEl.paused) unlockEl.play().catch(() => {});
  if (ac?.state === 'suspended' || ac?.state === 'interrupted') ac.resume();
  return ac;
}
function tone(f, d = .15, type = 'sine', v = .2, when = 0, out) {
  if (!audio()) return;
  if (!out && muted) return;
  const t = ac.currentTime + when, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + d);
  o.connect(g).connect(out || sfxOut); o.start(t); o.stop(t + d + .05);
}

// ---- 배경음악: '고요한 밤 거룩한 밤' 오르골 (1818년 곡, 저작권 없음)
const bgm = (() => {
  const N = { C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392, A4: 440, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46 };
  // [음, 길이(8분음표 단위)]
  const MEL = [
    ['G4',3],['A4',1],['G4',2],['E4',6], ['G4',3],['A4',1],['G4',2],['E4',6],
    ['D5',4],['D5',2],['B4',6], ['C5',4],['C5',2],['G4',6],
    ['A4',4],['A4',2],['C5',3],['B4',1],['A4',2], ['G4',3],['A4',1],['G4',2],['E4',6],
    ['A4',4],['A4',2],['C5',3],['B4',1],['A4',2], ['G4',3],['A4',1],['G4',2],['E4',6],
    ['D5',4],['D5',2],['F5',3],['D5',1],['B4',2], ['C5',6],['E5',6],
    ['C5',3],['G4',1],['E4',2],['G4',3],['F4',1],['D4',2], ['C4',12],
  ];
  // 반 마디(8분음표 6개)마다 화음 뿌리음
  const CH = ['C','C','C','C','G','G','C','C','F','F','C','C','F','F','C','C','G','G','C','C','C','G','C','C'];
  const ROOT = { C: [130.81, 196, 261.63], F: [174.61, 261.63, 349.23], G: [98, 146.83, 246.94] };
  const E8 = .3; // 8분음표 길이(초)
  const events = []; let t = 0;
  MEL.forEach(([n, d]) => { events.push({ t, f: N[n], d: d * E8, mel: 1 }); t += d; });
  CH.forEach((c, i) => { const [r, f5, oc] = ROOT[c]; events.push({ t: i * 6, f: r, d: 6 * E8, bass: 1 }); events.push({ t: i * 6 + 2, f: f5, d: 2 * E8 }); events.push({ t: i * 6 + 4, f: oc, d: 2 * E8 }); });
  events.sort((a, b) => a.t - b.t);
  const LOOP = (t + 6) * E8; // 끝나고 잠깐 쉬었다 다시
  let timer = null, loopStart = 0, idx = 0, round = 0;
  const box = (f, when, d, v) => { tone(f, Math.min(d, 1.6) + .4, 'sine', v, when, bgmOut); tone(f * 2, .5, 'triangle', v * .18, when, bgmOut); };
  function schedule() {
    const now = ac.currentTime;
    while (true) {
      if (idx >= events.length) { idx = 0; round++; loopStart += LOOP; }
      const e = events[idx], at = loopStart + e.t * E8;
      if (at > now + 1.2) break;
      if (at >= now - .05) {
        const up = round % 2 ? 2 : 1; // 한 바퀴씩 번갈아 한 옥타브 높게
        if (e.mel) box(e.f * up, at - now, e.d, .11);
        else if (e.bass) tone(e.f, e.d * .9, 'sine', .07, at - now, bgmOut);
        else box(e.f * up, at - now, e.d, .03);
      }
      idx++;
    }
  }
  // ---- MP3 파일 모드: 설정 화면에서 고른 파일(아이패드에 저장) 또는 music/ 폴더의 파일
  let el = null, srcNode = null, tracks = [], ti = 0, url = null, playing = false;
  const LEVEL = { box: .8, file: .55 };
  const level = () => (tracks.length ? LEVEL.file : LEVEL.box);
  function playTrack() {
    if (!tracks.length) return;
    const t = tracks[ti % tracks.length];
    if (url) URL.revokeObjectURL(url);
    url = t.blob ? URL.createObjectURL(t.blob) : null;
    el.src = url || t.src;
    el.play().catch(e => console.warn('music', e));
  }
  function startFile() {
    if (!el) {
      el = new Audio(); el.preload = 'auto'; el.setAttribute('playsinline', '');
      el.addEventListener('ended', () => { ti = (ti + 1) % tracks.length; playTrack(); });
      try { srcNode = ac.createMediaElementSource(el); srcNode.connect(bgmOut); } catch (e) { console.warn(e); }
    }
    ti = Math.floor(Math.random() * tracks.length);
    playTrack();
  }
  return {
    setTracks(list) { const was = playing; this.stop(); tracks = list || []; if (was) this.start(); },
    get mode() { return tracks.length ? 'file' : 'box'; },
    start() {
      if (!musicOn || playing || !audio()) return;
      playing = true;
      bgmOut.gain.cancelScheduledValues(ac.currentTime); bgmOut.gain.setTargetAtTime(level(), ac.currentTime, .5);
      if (tracks.length) startFile();
      else { loopStart = ac.currentTime + .3; idx = 0; round = 0; timer = setInterval(schedule, 250); schedule(); }
    },
    stop() {
      if (!playing) return; playing = false;
      clearInterval(timer); timer = null; if (el) el.pause();
      if (bgmOut) bgmOut.gain.setTargetAtTime(0, ac.currentTime, .2);
    },
    duck(on) { if (bgmOut && playing) bgmOut.gain.setTargetAtTime(on ? level() * .2 : level(), ac.currentTime, on ? .08 : .8); },
  };
})();

// ---- 배경음악 파일 저장 (아이패드 브라우저 안의 IndexedDB)
const musicStore = (() => {
  const open = () => new Promise((res, rej) => { const r = indexedDB.open('xmas-slot', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const tx = async (mode, fn) => { const db = await open(); return new Promise((res, rej) => { const t = db.transaction('kv', mode); const st = t.objectStore('kv'); const out = fn(st); t.oncomplete = () => res(out.result); t.onerror = () => rej(t.error); }); };
  return {
    get: () => tx('readonly', st => st.get('music')).catch(() => null),
    set: list => tx('readwrite', st => st.put(list, 'music')),
    clear: () => tx('readwrite', st => st.delete('music')),
  };
})();
let musicInfo = '내장 오르골 (고요한 밤)';
async function loadMusic() {
  let list = (await musicStore.get()) || [];
  if (!list.length) {
    // 저장소 music/ 폴더에 넣어 둔 파일 (music/list.json에 파일 이름 목록)
    try { const r = await fetch('music/list.json', { cache: 'no-cache' }); if (r.ok) list = (await r.json()).map(n => ({ name: n, src: 'music/' + encodeURIComponent(n) })); } catch {}
  }
  bgm.setTracks(list);
  musicInfo = list.length ? `MP3 ${list.length}곡: ${list.map(t => t.name.replace(/\.[^.]+$/, '')).join(', ')}` : '내장 오르골 (고요한 밤)';
  const el = document.getElementById('musicInfo'); if (el) el.textContent = musicInfo;
}
loadMusic();

// 슬롯이 도는 동안 '띠리리리리' 소리
const spinSound = (() => {
  const PAT = [1047, 1319, 1568, 2093, 1568, 1319];
  let timer = null, k = 0;
  return {
    start() { if (timer) return; k = 0; timer = setInterval(() => { tone(PAT[k++ % PAT.length], .06, 'square', .06); }, 55); },
    stop() { clearInterval(timer); timer = null; },
  };
})();
const sfx = {
  stop: () => { tone(220, .12, 'triangle', .25); tone(660, .2, 'sine', .12, .02); },
  ding: () => { tone(1319, .5, 'sine', .2); tone(1760, .6, 'sine', .12, .12); },
  jingle: () => { const E = 659, G = 784, C = 523, D = 587; [[E, .2], [E, .2], [E, .4], [E, .2], [E, .2], [E, .4], [E, .2], [G, .2], [C, .3], [D, .1], [E, .7]].reduce((w, [f, d]) => { tone(f, d * .95, 'triangle', .22, w); tone(f * 2, d * .6, 'sine', .05, w); return w + d * .8; }, 0); },
  bell: () => [0, .18, .36].forEach((w, i) => tone([1568, 1319, 1047][i], .9, 'sine', .16, w)),
  beep: () => tone(880, .08, 'square', .06),
  reveal: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, .3, 'triangle', .18, i * .09)),
};

// ------------------------------------------------------------ 눈
const snow = (() => {
  const c = $('#snowfall'), x = c.getContext('2d'); let W, H, flakes = [];
  const size = () => { W = c.width = innerWidth * devicePixelRatio; H = c.height = innerHeight * devicePixelRatio; };
  const add = (n, top) => { for (let i = 0; i < n; i++) flakes.push({ x: Math.random() * W, y: top ? -Math.random() * H * .3 : Math.random() * H, r: (1 + Math.random() * 3) * devicePixelRatio, v: (.4 + Math.random()) * devicePixelRatio, w: Math.random() * 6, life: top ? 1 : 0 }); };
  size(); add(90); addEventListener('resize', size);
  (function loop() {
    x.clearRect(0, 0, W, H); x.fillStyle = '#ffffffcc';
    flakes.forEach(f => { f.y += f.v; f.w += .02; f.x += Math.sin(f.w) * .5 * devicePixelRatio; if (f.y > H) { if (f.life) f.dead = 1; else { f.y = -5; f.x = Math.random() * W; } } x.beginPath(); x.arc(f.x, f.y, f.r, 0, 7); x.fill(); });
    flakes = flakes.filter(f => !f.dead); requestAnimationFrame(loop);
  })();
  return { burst: () => add(260, true) };
})();

// ------------------------------------------------------------ 화면 꺼짐 방지 · 전체화면
let wake = null;
async function keepAwake() { try { if ('wakeLock' in navigator && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => (wake = null)); } } catch {} }
document.addEventListener('visibilitychange', () => { if (!document.hidden) keepAwake(); });
const isFS = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
const standalone = () => matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone;
// 버튼을 누를 때 자동으로 전체화면 (이미 전체화면이거나 홈 화면 앱이면 그대로)
function enterFS() {
  if (isFS() || standalone()) return;
  const d = document.documentElement;
  try { const r = (d.requestFullscreen || d.webkitRequestFullscreen)?.call(d); r?.catch?.(() => {}); } catch {}
}
function fullscreen() {
  const d = document.documentElement;
  if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
  else if (d.requestFullscreen) d.requestFullscreen().catch(() => toast('사파리 공유 버튼 → "홈 화면에 추가"로 열면 꽉 찬 화면이 돼요'));
  else if (d.webkitRequestFullscreen) d.webkitRequestFullscreen();
  else toast('사파리 공유 버튼 → "홈 화면에 추가"로 열면 꽉 찬 화면이 돼요');
}
function toast(msg, ms = 2600) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.append(t); setTimeout(() => t.remove(), ms); }
document.addEventListener('pointerdown', () => { audio(); keepAwake(); if (S.phase === 'play' && S.step !== 'spinning') setTimeout(() => bgm.start(), 400); }, { passive: true });

// ------------------------------------------------------------ 1. 설정 화면
function renderSetup() {
  onJoinedHook = () => {};
  const inGame = S.turn > 0 || S.again || S.quizIdx > 0;
  const cell = (s, i) => `<td>
      <select data-i="${i}" data-k="t"><option value="L"${s.t === 'L' ? ' selected' : ''}>가벼운</option><option value="H"${s.t === 'H' ? ' selected' : ''}>무거운</option></select>
      <select data-i="${i}" data-k="e"><option value="">—</option>${Object.entries(EV).map(([k, v]) => `<option value="${k}"${s.e === k ? ' selected' : ''}>${v}</option>`).join('')}</select></td>`;
  const rounds = Math.ceil(TOTAL() / PER);
  app.innerHTML = `<div class="page">
    <h1>🎰 은혜 잭팟 대잔치</h1>
    <p class="sub">목장 크리스마스 나눔 · 진행자 설정</p>
    <div class="box"><h2>🎅 참가자 (앉은 순서대로, 두 사람씩 부부)</h2>
      <div class="couples">${[0, 1, 2, 3].map(c => `<div class="couple"><b>${c + 1}번째 부부</b>
        <input data-n="${c * 2}" value="${esc(S.names[c * 2])}" placeholder="${c * 2 + 1}번">
        <input data-n="${c * 2 + 1}" value="${esc(S.names[c * 2 + 1])}" placeholder="${c * 2 + 2}번"></div>`).join('')}</div>
      <p class="help">순서표의 1번~8번이 이 순서예요. 퀴즈는 개인전이고, 맨 마지막 시상식에서만 부부 점수를 합쳐 1위를 발표해요. 오늘 못 오는 사람(1번)은 순서에서 빠지고, 그 배우자는 혼자 점수로 계산해요.</p></div>
    <div class="box"><h2>📱 휴대폰 연결 (Firebase)</h2>
      <textarea id="db" rows="2" placeholder="https://프로젝트이름-default-rtdb.firebaseio.com">${esc(S.db)}</textarea>
      <div class="status" id="dbst"></div>
      <p class="help">Firebase 콘솔 → Realtime Database 화면 맨 위에 있는 주소를 붙여 넣으세요. 설정 코드 덩어리를 통째로 붙여 넣어도 주소만 찾아 써요. 비워 두면 퀴즈를 TV에서만 보고 휴대폰 제출 없이 진행해요.</p></div>
    <div class="box"><h2>🎵 배경음악</h2>
      <div class="status">지금: <b id="musicInfo">${esc(musicInfo)}</b></div>
      <div class="row" style="margin-top:10px"><label class="ghost" style="cursor:pointer">📂 MP3 파일 고르기 (여러 곡 가능)<input id="mfile" type="file" accept="audio/*,.mp3,.m4a" multiple style="display:none"></label>
        <button class="ghost" id="mtest">▶ 미리 듣기</button><button class="ghost" id="mclear">오르골로 되돌리기</button></div>
      <p class="help">아이패드의 '파일' 앱에 받아 둔 캐럴 MP3를 고르면 이 아이패드에 저장돼서 다음에도 그대로 나와요. 여러 곡을 고르면 차례로 이어서 틀어요.</p></div>
    <div class="box"><h2>✍️ 서술형 퀴즈 정답 <small style="font-weight:400;color:#c9d3f2">(이 아이패드에만 저장)</small></h2>
      <p class="help" id="quizMix" style="font-size:15px;color:#ffe9a8"></p>
      <details><summary style="cursor:pointer">정답 보기 · 고치기 <span id="ansSum"></span></summary>
      <div style="margin-top:10px">오늘 참석하지 않은 목원 (띄어쓰기나 쉼표로 구분)</div>
      <div class="row" style="margin:6px 0 10px"><span>정답 링크 붙여넣기</span><input id="ansLink" type="password" autocomplete="off" placeholder="받은 링크를 여기에 붙여넣기" style="flex:1;min-width:200px"></div>
      <textarea id="ansAbsent" rows="3">${esc((ANS.absent || []).join(' '))}</textarea>
      <div class="row" style="margin-top:8px"><span>담임 목사님</span><input id="ansPastor" style="width:140px" value="${esc(ANS.pastor || '')}"><span>사모님</span><input id="ansWife" style="width:140px" value="${esc(ANS.wife || '')}"></div></details>
      <p class="help">비어 있는 문제는 게임에 나오지 않아요. 채점은 띄어쓰기를 무시하고 글자가 정확히 같아야 정답이에요.</p></div>
    <div class="box"><h2>🎄 퀴즈</h2>
      <div class="row">제한 시간 <input id="sec" type="number" min="5" max="60" value="${S.quizSec}" style="width:90px"> 초</div>
      <p class="help">점수: 맞히면 ${SCORE.correct}점, 맞힌 사람 중 가장 빠른 1·2·3등은 +${SCORE.bonus.join(', +')}점. 퀴즈는 개인전이고, 마지막 시상식에서만 부부 점수를 합쳐 1위를 발표해요.</p></div>
    <div class="box"><details><summary style="cursor:pointer;font-weight:800">📋 순서표 보기 · 고치기 (${TOTAL()}판)</summary>
      <div style="overflow:auto;margin-top:10px"><table class="sched"><tr><th></th>${ACTIVE.map(i => `<th>${esc(name(i))}</th>`).join('')}</tr>
      ${Array.from({ length: rounds }, (_, r) => `<tr><th>${r + 1}바퀴</th>${S.schedule.slice(r * PER, r * PER + PER).map((s, j) => cell(s, r * PER + j)).join('')}</tr>`).join('')}</table></div>
      <p class="help" id="count"></p>
      <div class="row"><button class="ghost" id="resetSched">기본 순서표로 되돌리기</button></div></details></div>
    <div class="actions">
      ${inGame ? '<button class="big green" id="resume">게임으로 돌아가기 ▶</button>' : ''}
      <button class="ghost" id="fs3">⛶ 전체화면</button>
      <button class="big" id="go">${inGame ? '휴대폰 입장 화면' : '참가자 입장 화면으로 ▶'}</button>
    </div>
    ${inGame ? '<div class="actions"><button class="ghost" id="restart">처음부터 새로 시작 (점수·진행 모두 지우기)</button></div>' : ''}
  </div>`;
  const count = () => {
    const c = { L: 0, H: 0, quiz: 0, praise: 0, gift: 0 };
    S.schedule.forEach(s => { c[s.t]++; if (s.e) c[s.e]++; });
    $('#count').textContent = `가벼운 ${c.L} · 무거운 ${c.H} · 퀴즈 ${c.quiz} · 칭찬 ${c.praise} · 선물 ${c.gift}`;
  };
  count();
  const dbst = () => { const u = parseDb($('#db').value); $('#dbst').innerHTML = LOCAL ? '<span class="ok">연습 모드 (같은 브라우저의 다른 탭에서 휴대폰 화면 열기)</span>' : u ? `<span class="ok">✓ ${esc(u)}</span>` : $('#db').value.trim() ? '<span class="bad">주소를 찾지 못했어요</span>' : '<span class="warn">비어 있음: 휴대폰 제출 없이 진행</span>'; };
  dbst();
  app.querySelectorAll('[data-n]').forEach(el => el.oninput = () => { S.names[+el.dataset.n] = el.value.trim() || `${+el.dataset.n + 1}번`; save(); });
  app.querySelectorAll('select[data-i]').forEach(el => el.onchange = () => { S.schedule[+el.dataset.i][el.dataset.k] = el.value; save(); count(); });
  $('#db').oninput = () => { dbst(); };
  $('#db').onchange = () => { const u = parseDb($('#db').value); if (u !== S.db) { S.db = u; net = null; save(); } };
  $('#mfile').onchange = async e => {
    const files = [...e.target.files]; if (!files.length) return;
    $('#musicInfo').textContent = '저장 중…';
    try { await musicStore.set(files.map(f => ({ name: f.name, blob: f }))); } catch (err) { alert('파일을 저장하지 못했어요: ' + err); }
    await loadMusic(); toast('배경음악을 바꿨어요');
  };
  $('#mtest').onclick = () => { audio(); if ($('#mtest').dataset.on) { bgm.stop(); delete $('#mtest').dataset.on; $('#mtest').textContent = '▶ 미리 듣기'; } else { musicOn = true; bgm.start(); $('#mtest').dataset.on = 1; $('#mtest').textContent = '■ 멈추기'; } };
  $('#mclear').onclick = async () => { await musicStore.clear(); await loadMusic(); toast('내장 오르골로 되돌렸어요'); };
  const ansSum = () => {
    $('#ansSum').textContent = `· 목원 ${(ANS.absent || []).length}명, 목사님 ${ANS.pastor ? '✓' : '✗'}, 사모님 ${ANS.wife ? '✓' : '✗'}`;
    const mine = QUIZZES.filter(q => q.must).length, ready = readyIdx().filter(i => QUIZZES[i].must).length, slots = quizSlots();
    const el = $('#quizMix'); if (el) el.innerHTML = `이번 게임 퀴즈 ${slots}번 = 직접 낸 문제 ${Math.min(ready, slots)}개 + 랜덤 객관식 ${Math.max(0, slots - ready)}개`
      + (ready < mine ? ` <b style="color:#ff9b9b">· 정답이 비어 있는 서술형 ${mine - ready}개는 빠져요 (위 정답 링크를 붙여넣어 주세요)</b>` : '');
  };
  ansSum();
  const saveAns = () => {
    ANS = { absent: $('#ansAbsent').value.split(/[\s,]+/).map(x => x.trim()).filter(Boolean), pastor: $('#ansPastor').value.trim(), wife: $('#ansWife').value.trim() };
    localStorage.setItem(ANS_KEY, JSON.stringify(ANS)); refreshQuizOrder(); save(); ansSum();
  };
  ['#ansAbsent', '#ansPastor', '#ansWife'].forEach(k => $(k).onchange = saveAns);
  // 홈 화면 앱은 사파리와 저장 공간이 달라서, 받은 정답 링크를 여기에 붙여넣어 넣는다 (정답은 화면에 보이지 않음)
  $('#ansLink').oninput = () => {
    const m = $('#ansLink').value.match(/answers=([A-Za-z0-9_-]+)/); if (!m) return;
    try {
      const b = atob(m[1].replace(/-/g, '+').replace(/_/g, '/'));
      ANS = JSON.parse(new TextDecoder().decode(Uint8Array.from(b, c => c.charCodeAt(0))));
      localStorage.setItem(ANS_KEY, JSON.stringify(ANS)); refreshQuizOrder(); save();
      $('#ansAbsent').value = (ANS.absent || []).join(' '); $('#ansPastor').value = ANS.pastor || ''; $('#ansWife').value = ANS.wife || '';
      $('#ansLink').value = ''; ansSum(); toast('서술형 정답을 저장했어요');
    } catch { toast('링크를 읽지 못했어요'); }
  };
  $('#sec').onchange = () => { S.quizSec = Math.min(60, Math.max(5, +$('#sec').value || 15)); save(); };
  $('#resetSched').onclick = () => { if (confirm('순서표를 처음 정한 기본값으로 되돌릴까요?')) { S.schedule = clone(DEFAULT_SCHEDULE); save(); renderSetup(); } };
  $('#fs3').onclick = fullscreen;
  $('#go').onclick = () => { enterFS(); bgm.stop(); $('#db').onchange(); S.phase = 'lobby'; save(); render(); };
  if ($('#resume')) $('#resume').onclick = () => { bgm.stop(); $('#db').onchange(); S.phase = 'play'; save(); render(); };
  if ($('#restart')) $('#restart').onclick = () => { if (confirm('점수와 진행 상황을 모두 지우고 처음부터 시작할까요?\n(이름·순서표·연결 주소는 그대로예요)')) { S = fresh(S); net = null; save(); render(); } };
}

// ------------------------------------------------------------ 2. 입장 화면 (QR)
async function renderLobby() {
  app.innerHTML = `<div class="page"><h1 class="gname">🎰 은혜 잭팟 대잔치</h1><h1>📱 휴대폰으로 QR을 찍어 들어오세요</h1><p class="sub" id="lnote">연결 중…</p>
    <div class="lobby"><div><div class="qr" id="qr"></div><div class="url" id="url"></div></div>
    <div><div class="joined" id="joined"></div>
    <div class="actions"><button class="big green" id="start">${S.turn || S.again ? '게임으로 돌아가기 ▶' : '🎄 게임 시작'}</button></div>
    <div class="actions"><button class="ghost" id="back">← 설정</button><button class="ghost" id="fs2">⛶ 전체화면</button></div></div></div></div>`;
  $('#back').onclick = () => { S.phase = 'setup'; save(); render(); };
  $('#fs2').onclick = fullscreen;
  $('#start').onclick = () => { enterFS(); audio(); keepAwake(); S.phase = 'play'; save(); render(); sfx.jingle(); setTimeout(() => bgm.start(), 2500); };
  const n = await ensureNet();
  if (S.phase !== 'lobby') return;
  if (!n) {
    $('#lnote').innerHTML = `<span class="warn">${esc(netNote)}</span>`;
    $('#qr').parentElement.classList.add('hidden');
  } else {
    await publishRoom();
    const u = new URL('play.html', location.href);
    u.search = '';
    u.searchParams.set('r', S.room);
    if (LOCAL) u.searchParams.set('local', '1'); else u.searchParams.set('db', S.db);
    const q = qrcode(0, 'M'); q.addData(u.href); q.make();
    $('#qr').innerHTML = q.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
    $('#url').textContent = u.href;
    $('#lnote').innerHTML = `방 번호 ${S.room} · 자기 이름을 누르고, <b style="color:#ffe680">다른 분들에게 한마디씩</b> 적어 주세요<br><small>칭찬, 하고 싶은 말, 격려의 한마디 모두 좋아요 · 키워드 또는 문구 또는 문장으로</small>`;
  }
  const wrote = i => Object.values(notes).filter(o => o && o[pid(i)]).length;
  const draw = () => { const el = $('#joined'); if (el) el.innerHTML = ACTIVE.map(i => `<div class="chip ${joined[pid(i)] ? 'on' : ''}">${joined[pid(i)] ? '✓ ' : ''}${esc(name(i))}${joined[pid(i)] ? ` <small>✍️ ${wrote(i)}/${PER - 1}</small>` : ''}</div>`).join(''); };
  onJoinedHook = draw; draw();
}

// ------------------------------------------------------------ 3. 게임 화면
function renderPlay() {
  onJoinedHook = () => { if (S.step === 'quiz-open') drawSubs(); };
  const dots = Array.from({ length: 22 }, (_, i) => {
    const per = i / 22, side = Math.floor(per * 4), f = (per * 4) % 1;
    const pos = [[f * 100, 0], [100, f * 100], [100 - f * 100, 100], [0, 100 - f * 100]][side];
    return `<i style="left:calc(${pos[0]}% - .7vmin);top:calc(${pos[1]}% - .7vmin)"></i>`;
  }).join('');
  app.innerHTML = `
    <header class="top"><div class="prog" id="prog"></div><div class="who" id="who"></div>
      <div class="tools"><button id="music" title="배경음악">${musicOn ? '🎵' : '<s>🎵</s>'}</button><button id="mute" title="효과음">${muted ? '🔇' : '🔊'}</button><button id="fs" title="전체화면">⛶</button><button id="gear" title="진행자 메뉴">⚙️</button></div></header>
    <main class="center">
      <div class="machine" id="machine"><div class="lights">${dots}</div>
        <div class="hat">${icon('hat')}</div>
        <div class="title">★ 은혜 잭팟 대잔치 ★</div>
        <div class="reels">${S.reels.map(r => `<div class="reel"><div class="strip"><div class="cell">${icon(r)}</div></div></div>`).join('')}</div>
        <div class="lever" id="lever"><div class="ball"></div><div class="stick"></div></div>
      </div>
      <button class="big" id="spin">🎰 돌리기</button>
    </main>
    <footer class="board" id="board"></footer>
    <div id="overlay" class="hidden"></div>`;
  $('#music').onclick = () => { musicOn = !musicOn; localStorage.setItem('xmas-music', musicOn ? '1' : '0'); $('#music').innerHTML = musicOn ? '🎵' : '<s>🎵</s>'; musicOn ? bgm.start() : bgm.stop(); toast(musicOn ? '배경음악 켬' : '배경음악 끔', 1200); };
  $('#mute').onclick = () => { muted = !muted; localStorage.setItem('xmas-mute', muted ? '1' : '0'); $('#mute').textContent = muted ? '🔇' : '🔊'; };
  $('#fs').onclick = fullscreen;
  $('#gear').onclick = menu;
  $('#spin').onclick = () => (S.step === 'stopped' ? reveal() : spin());
  $('#lever').onclick = spin;
  drawTop(); drawBoard();
  ensureNet().then(n => n && publishRoom());
  // 이어서 보여 주기 (새로고침해도 이어짐)
  if (S.step === 'spinning') S.step = 'ready';
  if (S.step === 'question') showQuestion();
  else if (S.step === 'event') showEvent();
  else if (S.step === 'praise') showPraise();
  else if (S.step === 'quiz-open') { S.step = 'event'; showEvent(); }
  else if (S.step === 'quiz-reveal') showReveal();
  else if (S.step === 'end') showEnd();
}

function drawTop() {
  if (!$('#prog')) return;
  const t = Math.min(S.turn, TOTAL() - 1), s = S.schedule[t];
  $('#prog').innerHTML = `${Math.floor(t / PER) + 1}바퀴 · ${t + 1} / ${TOTAL()}${S.override ? ` <b style="color:#ffe680">(${EV[S.override]} 예약)</b>` : ''}`;
  $('#who').innerHTML = S.step === 'end' ? '🎄 Merry Christmas 🎄' : `🎅 ${esc(name(s.p))} 님 차례${S.again ? '<small>질문 받으러 한 번 더!</small>' : ''}`;
  const b = $('#spin');
  if (b) {
    const stopped = S.step === 'stopped', show = stopped || S.step === 'ready';
    b.textContent = stopped ? REVEAL_LABEL[S.pending] || '보기 ▶' : S.again ? '🎰 한 번 더!' : '🎰 돌리기';
    b.classList.toggle('green', stopped);
    b.disabled = !show; b.style.visibility = show ? 'visible' : 'hidden';
  }
}
function drawBoard() {
  const el = $('#board'); if (!el) return;
  // 게임 중에는 개인 점수만 (부부 합산은 마지막 시상식에서 공개)
  const sc = i => S.scores[pid(i)] || 0;
  const best = Math.max(...ACTIVE.map(sc));
  el.innerHTML = ACTIVE.map(i => `<div class="team ${best > 0 && sc(i) === best ? 'lead' : ''}"><div class="n">${esc(name(i))}</div><div class="s">⭐ ${sc(i)}</div></div>`).join('');
}
function overlay(html) { const o = $('#overlay'); o.innerHTML = html; o.classList.remove('hidden'); return o; }
function closeOverlay() { const o = $('#overlay'); if (o) { o.classList.add('hidden'); o.innerHTML = ''; } }

// ---- 슬롯 돌리기
function decide() {
  const s = slot();
  const ev = !S.again ? (S.override || s.e) : '';
  if (ev === 'quiz') return { kind: 'quiz', reels: ['tree', 'tree', 'tree'] };
  if (ev === 'gift') return { kind: 'gift', reels: ['gift', 'gift', 'gift'] };
  if (ev === 'praise') { const i = pick(PRAISE_ICONS); return { kind: 'praise', reels: [i, i, i] }; }
  if (s.t === 'H') {
    const a = pick(ICONS), b = pick(ICONS.filter(x => x !== a));
    return { kind: 'H', reels: pick([[a, a, b], [a, b, a], [b, a, a]]) };
  }
  const r = [...ICONS].sort(() => Math.random() - .5).slice(0, 3);
  return { kind: 'L', reels: r };
}
function spinReel(el, from, to, dur) {
  const n = Math.max(8, Math.round(dur / 55));
  const items = [from, ...Array.from({ length: n - 2 }, () => pick(ICONS)), to];
  el.innerHTML = `<div class="strip">${items.map(i => `<div class="cell">${icon(i)}</div>`).join('')}</div>`;
  const s = el.firstChild;
  s.style.transform = 'translateY(0)';
  void s.offsetHeight;
  s.style.transition = `transform ${dur}ms cubic-bezier(.12,.62,.24,1.04)`;
  s.style.transform = `translateY(${-(n - 1) / n * 100}%)`;
  return new Promise(r => setTimeout(() => { el.innerHTML = `<div class="strip"><div class="cell">${icon(to)}</div></div>`; r(); }, dur + 30));
}
async function spin() {
  if (S.step !== 'ready' || !$('#machine')) return;
  audio(); keepAwake();
  const d = decide();
  S.step = 'spinning'; drawTop();
  const lever = $('#lever'); lever.classList.add('pull'); setTimeout(() => lever.classList.remove('pull'), 450);
  const reels = [...document.querySelectorAll('.reel')];
  reels.forEach(r => r.classList.remove('hit'));
  document.querySelectorAll('.badge').forEach(b => b.remove());
  $('#machine').classList.remove('win');
  bgm.duck(true); spinSound.start();
  const same2 = d.reels[0] === d.reels[1];
  const p0 = spinReel(reels[0], S.reels[0], d.reels[0], 1500).then(sfx.stop);
  const p1 = spinReel(reels[1], S.reels[1], d.reels[1], 2100).then(() => { sfx.stop(); if (same2) { reels[2].classList.add('suspense'); sfx.beep(); } });
  const p2 = spinReel(reels[2], S.reels[2], d.reels[2], same2 ? 4300 : 2700).then(sfx.stop);
  await Promise.all([p0, p1, p2]);
  spinSound.stop();
  reels[2].classList.remove('suspense');
  S.reels = d.reels;
  const counts = {}; d.reels.forEach(r => counts[r] = (counts[r] || 0) + 1);
  reels.forEach((r, i) => { if (counts[d.reels[i]] > 1) r.classList.add('hit'); });
  const m = $('#machine');
  setTimeout(() => bgm.duck(false), d.kind === 'L' || d.kind === 'H' ? 600 : 2600);
  if (d.kind === 'L') sfx.ding();
  else if (d.kind === 'H') { sfx.ding(); badge(m, 'DOUBLE!'); }
  else { m.classList.add('win'); sfx.jingle(); snow.burst(); badge(m, d.kind === 'quiz' ? 'QUIZ TIME!' : d.kind === 'gift' ? 'GIFT!' : 'JACKPOT!'); }
  // 결과 그림을 보여 준 채로 멈추고, 버튼을 눌러야 질문·이벤트가 열린다
  S.pending = d.kind; S.step = 'stopped'; save(); drawTop();
}
const REVEAL_LABEL = { L: '📜 질문 보기 ▶', H: '🕯️ 질문 보기 ▶', quiz: '🎄 퀴즈 보기 ▶', praise: '💬 칭찬 릴레이 시작 ▶', gift: '🎁 선물 열기 ▶' };
function reveal() {
  if (S.step !== 'stopped') return;
  const kind = S.pending; S.pending = null;
  document.querySelectorAll('.badge').forEach(b => b.remove());
  if (kind === 'L' || kind === 'H') {
    const p = slot().p;
    S.card = { kind, p, q: kind === 'H' ? pickHeavy(p) : pickLight() };
    S.step = 'question'; S.history.push({ turn: S.turn, ...S.card });
    save(); drawTop(); showQuestion();
  } else {
    S.event = kind; S.override = ''; S.step = kind === 'praise' ? 'praise' : 'event'; S.praiseOrder = null; praiseShown = new Set();
    save(); drawTop(); kind === 'praise' ? showPraise() : showEvent();
  }
}
const wait = ms => new Promise(r => setTimeout(r, ms));
function badge(m, t) { const b = document.createElement('div'); b.className = 'badge'; b.textContent = t; m.append(b); }

function pickLight() {
  let pool = LIGHT.filter(q => !S.usedLight.includes(q));
  if (!pool.length) pool = LIGHT;
  const q = pick(pool); S.usedLight.push(q); return q;
}
function pickHeavy(p) {
  const got = S.heavyGot[p] || (S.heavyGot[p] = []);
  const groups = got.map(k => HEAVY[k].g);
  const idx = S.heavyIdx[p] || 0;
  let key = HEAVY_PLAN[p]?.[idx];
  if (!key || S.usedHeavy.includes(key)) {
    const all = Object.keys(HEAVY);
    const unused = all.filter(k => !S.usedHeavy.includes(k));
    key = pick(unused.filter(k => !groups.includes(HEAVY[k].g))) || pick(unused) || pick(all.filter(k => !groups.includes(HEAVY[k].g))) || pick(all);
  }
  S.heavyIdx[p] = idx + 1; got.push(key); S.usedHeavy.push(key);
  return HEAVY[key].q;
}

// ---- 질문 카드
function showQuestion() {
  const c = S.card; const last = S.turn >= TOTAL() - 1;
  const nx = last ? null : S.schedule[S.turn + 1].p;
  overlay(`<div class="card ${c.kind === 'H' ? 'heavy' : ''}">
    <div class="tag">${c.kind === 'H' ? '🕯️ 마음 나눔 질문' : '🍪 가벼운 질문'}</div>
    <div class="for">${esc(name(c.p))} 님의 질문</div>
    <div class="qtxt">${esc(c.q)}</div>
    <button class="big green" id="next">${last ? '🎄 마무리하기' : `다음 차례 ▶ <small style="font-size:.6em">${esc(name(nx))} 님</small>`}</button></div>`);
  $('#next').onclick = nextTurn;
}
function nextTurn() {
  closeOverlay();
  if (S.turn >= TOTAL() - 1) { S.step = 'end'; save(); showEnd(); drawTop(); return; }
  S.turn++; S.again = false; S.step = 'ready'; S.card = null; save(); drawTop();
}
function afterEvent() { closeOverlay(); S.again = true; S.step = 'ready'; S.event = null; save(); drawTop(); drawBoard(); }

// ---- 이벤트: 선물 · 퀴즈 소개
function showEvent() {
  const p = slot().p;
  if (S.event === 'gift') {
    const c = coupleOf(p);
    overlay(`<div class="ev"><div class="icons">${icon('gift')}${icon('gift')}${icon('gift')}</div>
      <h1>🎁 선물 타임!</h1><p>${esc(coupleName(c))}${coupleName(c).includes("·") ? " 부부" : " 님"}<br>선물을 고르세요!</p>
      <button class="big" id="ok">선물 골랐어요! ${esc(name(p))} 님 한 번 더 ▶</button></div>`);
    $('#ok').onclick = afterEvent;
  } else if (S.event === 'quiz') {
    const qz = quizAt(S.quizIdx);
    overlay(`<div class="ev"><div class="icons">${icon('tree')}${icon('tree')}${icon('tree')}</div>
      <h1>QUIZ TIME</h1><p>${S.quizIdx + 1}번째 퀴즈 · 모두 휴대폰을 준비하세요!<br><span style="font-size:.6em;color:#ffe9a8">${isText(qz) ? '✍️ 서술형 (휴대폰에 직접 쓰기)' : qz.choices.length === 2 ? 'O / X 문제' : '4지선다'} · 제한 시간 ${quizSec(qz)}초</span></p>
      <button class="big" id="open">문제 열기 ▶</button></div>`);
    $('#open').onclick = openQuiz;
  } else afterEvent();
}

// ---- 칭찬 릴레이
let praiseShown = new Set();
function showPraise() {
  const p = slot().p, target = pid(p);
  const got = notes?.[target] || {};
  // 쓴 사람 순서가 드러나지 않게 섞되, 한 번 정한 순서는 유지
  const order = (S.praiseOrder || []).filter(w => got[w]);
  Object.keys(got).filter(w => got[w] && !order.includes(w)).sort(() => Math.random() - .5).forEach(w => order.push(w));
  S.praiseOrder = order; save();
  const ic = S.reels[0], n = order.length;
  const size = n <= 2 ? 'xl' : n <= 4 ? 'lg' : 'md';
  overlay(`<div class="ev praise"><div class="icons small">${icon(ic)}${icon(ic)}${icon(ic)}</div>
    <h1>💬 칭찬 릴레이</h1><p>${esc(name(p))} 님에게 온 한마디</p>
    ${n ? `<div class="bubbles ${size}">${order.map((w, k) => `<div class="bubble b${k % 4}" data-w="${w}" style="animation-delay:${k * .25}s">
        <div class="txt">${esc(got[w])}</div>${praiseShown.has(w) ? `<div class="by">— ${esc(name(+w.slice(1)))}</div>` : ''}</div>`).join('')}</div>
      <div class="hint">누가 쓴 한마디일까요? 말풍선을 누르면 쓴 사람이 나와요</div>`
    : '<div class="note-card"><div class="msg empty">아직 적은 한마디가 없어요. 즉석에서 한마디씩! 🎤</div></div>'}
    <button class="big green" id="ok">칭찬 끝! ${esc(name(p))} 님 한 번 더 ▶</button></div>`);
  document.querySelectorAll('.bubble').forEach(el => el.onclick = () => {
    const w = el.dataset.w;
    praiseShown.has(w) ? praiseShown.delete(w) : praiseShown.add(w);
    sfx.beep();
    const by = el.querySelector('.by');
    if (by) by.remove(); else el.insertAdjacentHTML('beforeend', `<div class="by">— ${esc(name(+w.slice(1)))}</div>`);
  });
  $('#ok').onclick = () => { S.praiseOrder = null; praiseShown = new Set(); afterEvent(); };
}

// ---- 퀴즈
let quizTimer = null, quizAnswers = {}, unsubAns = null;
async function openQuiz() {
  const n = S.quizIdx, qz = quizAt(n);
  const id = `q${n}-${Date.now().toString(36)}`;
  S.quiz = { id, n, startedAt: null };
  S.step = 'quiz-open'; save();
  quizAnswers = {};
  drawQuiz(qz, quizSec(qz));
  sfx.bell();
  let localStart = Date.now();
  if (net) {
    try {
      await net.set(roomPath('quiz'), { id, n: n + 1, q: qz.q, type: isText(qz) ? 'text' : 'mc', choices: qz.choices || null, proxy: isText(qz) && PROXIED.length ? Object.fromEntries(PROXIED.map(i => [pid(mateOf(i)), { pid: pid(i), name: name(i) }])) : null, labels: isText(qz) ? qz.fields.map(f => f.label) : null, num: !!qz.num, sec: quizSec(qz), state: 'open', startedAt: net.TS() });
      S.quiz.startedAt = await net.get(roomPath('quiz/startedAt'));
      localStart = Date.now();
      unsubAns = net.on(roomPath('answers/' + id), v => { quizAnswers = v || {}; drawSubs(); if (allIn()) closeQuiz(); });
    } catch (e) { console.error(e); toast('휴대폰 연결이 불안정해요'); }
  }
  save();
  const end = localStart + quizSec(qz) * 1000;
  clearInterval(quizTimer);
  quizTimer = setInterval(() => {
    const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
    const t = $('#timer'); if (t) { t.textContent = left; t.classList.toggle('low', left <= 3); }
    if (left <= 3 && left > 0) sfx.beep();
    if (left <= 0) closeQuiz();
  }, 1000);
}
const joinedIds = () => ACTIVE.map(pid).filter(p => joined[p]);
// 이번 퀴즈에 답할 자리: 참석자 + (서술형이면) 배우자가 대신 답하는 빈자리
const quizSeats = qz => [...ACTIVE, ...(isText(qz) ? PROXIED : [])].sort((a, b) => a - b);
const allIn = () => { const qz = quizAt(S.quiz.n); const j = quizSeats(qz).filter(i => joined[pid(isAbsent(i) ? mateOf(i) : i)]).map(pid); return j.length > 0 && j.every(p => quizAnswers[p]); };
function drawQuiz(qz, left) {
  overlay(`<div class="quiz"><div class="qhead"><span>🎄 퀴즈 ${S.quizIdx + 1}</span><span class="timer" id="timer">${left}</span><span>휴대폰으로 제출!</span></div>
    <div class="qtxt">${esc(qz.q)}</div>
    ${isText(qz) ? `<div class="textq">✍️ 휴대폰에 ${qz.fields.map(f => `<b>${esc(f.label)}</b>`).join(', ')}을(를) 적어 제출하세요</div>`
      : `<div class="choices ${qz.choices.length === 2 ? 'ox' : ''}">${qz.choices.map((c, i) => `<div class="choice c${i}" data-c="${i}">${qz.choices.length === 2 ? esc(c) : `<span class="no">${i + 1}</span>${esc(c)}`}</div>`).join('')}</div>`}
    <div class="subs" id="subs"></div>
    <button class="ghost" id="close">바로 마감하고 정답 보기</button></div>`);
  $('#close').onclick = closeQuiz;
  drawSubs();
}
function drawSubs() {
  const el = $('#subs'); if (!el) return;
  el.innerHTML = quizSeats(quizAt(S.quiz?.n ?? S.quizIdx)).map(i => { const p = pid(i), on = joined[pid(isAbsent(i) ? mateOf(i) : i)]; return `<span class="${quizAnswers[p] ? 'sent' : on ? 'in' : ''}">${quizAnswers[p] ? '✓ ' : ''}${esc(rowName(i))}</span>`; }).join('');
}
let closing = false;
async function closeQuiz() {
  if (S.step !== 'quiz-open' || closing) return;
  closing = true;
  clearInterval(quizTimer);
  const n = S.quiz.n, qz = quizAt(n);
  if (net) {
    try {
      await net.update(roomPath('quiz'), { state: 'closed' });
      await wait(700); // 마지막 순간에 누른 답이 도착하도록 잠깐 기다림
      quizAnswers = (await net.get(roomPath('answers/' + S.quiz.id))) || {};
    } catch (e) { console.error(e); }
  }
  unsubAns?.(); unsubAns = null;
  // 채점: 서버 시각 기준 걸린 시간
  const st = S.quiz.startedAt, limit = quizSec(qz) * 1000 + 1500;
  const rows = quizSeats(qz).map(i => {
    const p = pid(i), a = quizAnswers[p];
    const t = a && a.t ? Object.values(a.t) : null;
    if (!a || (isText(qz) ? !t || !t.some(x => norm(x)) : typeof a.c !== 'number')) return { p, i, none: true };
    const ms = st && a.at ? Math.max(0, a.at - st) : null;
    if (ms != null && ms > limit) return { p, i, none: true, late: true };
    if (isText(qz)) return { p, i, c: t.map(x => String(x).trim()).join(' / '), ms, ok: qz.fields.every((f, k) => f.answers.map(norm).includes(norm(t[k]))) };
    return { p, i, c: a.c, ms, ok: a.c === qz.answer };
  });
  const right = rows.filter(r => r.ok).sort((a, b) => (a.ms ?? 1e9) - (b.ms ?? 1e9));
  right.forEach((r, k) => { r.rank = k + 1; r.pts = SCORE.correct + (SCORE.bonus[k] || 0); S.scores[r.p] = (S.scores[r.p] || 0) + r.pts; });
  const results = {};
  rows.forEach(r => results[r.p] = { ok: !!r.ok, ms: r.ms ?? null, rank: r.rank || 0, pts: r.pts || 0, none: !!r.none, c: r.none ? -1 : r.c });
  S.quiz.results = results; S.quiz.rows = rows;
  const w1 = rows.find(r => r.rank === 1); (S.quizWinners ||= []).push(w1 ? (isAbsent(w1.i) ? mateOf(w1.i) : w1.i) : -1);
  S.quizIdx++; S.step = 'quiz-reveal'; save();
  if (net) {
    try {
      await net.update(roomPath(), { scores: S.scores, 'quiz/state': 'reveal', 'quiz/answer': isText(qz) ? null : qz.answer, 'quiz/answerText': isText(qz) ? answerText(qz) : null, 'quiz/note': qz.note || '', 'quiz/results': results });
    } catch (e) { console.error(e); }
  }
  closing = false;
  sfx.reveal();
  showReveal();
}
function answerText(qz) {
  return qz.fields.map(f => `${qz.fields.length > 1 ? f.label + ' ' : ''}${f.show || f.answers.join(', ')}`).join(' / ');
}
function showReveal() {
  const n = S.quiz.n, qz = quizAt(n);
  const rows = S.quiz.rows || [];
  const sorted = [...rows.filter(r => r.ok).sort((a, b) => a.rank - b.rank), ...rows.filter(r => !r.ok && !r.none), ...rows.filter(r => r.none)];
  const medal = r => r.rank === 1 ? '🥇' : r.rank === 2 ? '🥈' : r.rank === 3 ? '🥉' : r.ok ? r.rank + '등' : '';
  const sec = r => r.ms != null ? (r.ms / 1000).toFixed(2) + '초' : '';
  const counts = isText(qz) ? [] : qz.choices.map((_, i) => rows.filter(r => !r.none && r.c === i).length);
  const any = rows.some(r => !r.none);
  const win = rows.find(r => r.rank === 1);
  overlay(`<div class="quiz rv"><div class="qhead"><span>🎄 퀴즈 ${n + 1} 정답!</span></div>
    ${win ? `<div class="winner">🥇 ${esc(name(isAbsent(win.i) ? mateOf(win.i) : win.i))} 님 1등! <b>🎁 작은 선물을 받으세요</b></div>` : any ? '<div class="winner none">이번 문제는 정답자가 없어요 😅</div>' : ''}
    <div class="qtxt">${esc(qz.q)}</div>
    ${isText(qz) ? `<div class="answer-box">정답: ${esc(answerText(qz))}</div>` : `<div class="choices ${qz.choices.length === 2 ? 'ox' : ''}">${qz.choices.map((c, i) => `<div class="choice c${i} ${i === qz.answer ? 'right' : 'dim'}">${qz.choices.length === 2 ? esc(c) : `<span class="no">${i + 1}</span>${esc(c)}`}${any ? `<span style="margin-left:auto;font-size:.6em">${counts[i]}명</span>` : ''}</div>`).join('')}</div>`}
    ${qz.note ? `<div class="note">${esc(qz.note)}</div>` : ''}
    ${any ? `<div class="rank">${sorted.map(r => `<div class="${r.ok ? 'ok1' : ''}"><span>${medal(r)}</span><span style="text-align:left">${esc(rowName(r.i))}${isText(qz) && !r.none ? ` <small class="typed">"${esc(r.c)}"</small>` : ''}</span><span>${sec(r)}</span><span>${r.none ? '—' : r.ok ? '⭕' : '❌'}</span><span class="pts">${r.pts ? '+' + r.pts : ''}</span></div>`).join('')}</div>` : ''}
    <button class="big" id="ok">계속 ▶ ${esc(name(slot().p))} 님 한 번 더</button></div>`);
  drawBoard();
  $('#ok').onclick = async () => { if (net) net.update(roomPath('quiz'), { state: 'idle' }).catch(() => {}); afterEvent(); };
}

// ---- 마무리
function showEnd() {
  if (net) net.update(roomPath('quiz'), { state: 'end' }).catch(() => {});
  // 퀴즈는 개인전, 시상은 마지막에 부부 합산 1위만 (혼자 온 사람은 혼자 점수로)
  const cs = [0, 1, 2, 3].map(c => ({ c, s: coupleScore(c) })).filter(x => coupleName(x.c));
  const bestC = Math.max(...cs.map(x => x.s));
  const tops = cs.filter(x => x.s === bestC);
  const people = ACTIVE.map(i => ({ i, s: S.scores[pid(i)] || 0 }));
  people.forEach(x => (x.rank = 1 + people.filter(y => y.s > x.s).length));
  const step = S.award || 0;
  const btn = label => `<button class="big" id="next">${label}</button>`;
  if (step === 0) {
    const wins = (S.quizWinners || []).filter(i => i >= 0);
    const cnt = {}; wins.forEach(i => (cnt[i] = (cnt[i] || 0) + 1));
    overlay(`<div class="ev award"><div class="icons small">${icon('tree')}${icon('gift')}${icon('bell')}</div>
      <h1>🏆 시상식</h1><p>오늘 함께해 주셔서 감사합니다!</p>
      ${wins.length ? `<div class="mini">🎁 퀴즈 1등 작은 선물: ${Object.entries(cnt).map(([i, k]) => `${esc(name(+i))}${k > 1 ? ` ×${k}` : ''}`).join(', ')}</div>` : ''}
      <div class="rank">${people.sort((a, b) => a.rank - b.rank).map(x => `<div style="grid-template-columns:3.5em 1fr 5em"><span>${x.rank}등</span><span style="text-align:left">${esc(name(x.i))}</span><span class="pts">⭐ ${x.s}</span></div>`).join('')}</div>
      ${btn('두구두구… 부부 합산 1위 발표 ▶')}</div>`);
    sfx.bell();
  } else {
    const solo = c => [c * 2, c * 2 + 1].filter(i => !isAbsent(i)).length === 1;
    overlay(`<div class="ev award">
      <h1>👑 퀴즈왕 ${tops.every(x => solo(x.c)) ? '' : '부부'}</h1>
      <p>개인 점수를 부부끼리 합쳐서 1위!</p>
      <div class="podium top">${tops.map(x => `<div><span>${esc(coupleName(x.c))}</span><b>⭐ ${x.s}</b></div>`).join('')}</div>
      <p style="font-size:clamp(16px,3.4vmin,36px)">Merry Christmas! 🎄<br>"오늘 다윗의 동네에 너희를 위하여 구주가 나셨으니 곧 그리스도 주시니라" (눅 2:11)</p><button class="ghost" id="toSetup">⚙️ 설정 화면</button></div>`);
    sfx.jingle(); snow.burst(); setTimeout(() => snow.burst(), 900);
  }
  const nx = $('#next'); if (nx) nx.onclick = () => { S.award = step + 1; save(); showEnd(); };
  const ts = $('#toSetup'); if (ts) ts.onclick = () => { S.phase = 'setup'; save(); render(); };
}

// ---- 진행자 메뉴
function menu() {
  overlay(`<div class="menu"><h2>⚙️ 진행자 메뉴</h2>
    <button id="m-back">◀ 이전 차례로 돌아가기</button>
    <button id="m-skip">▶ 이 차례 건너뛰기</button>
    <button id="m-qr">📱 휴대폰 입장 QR 다시 보기</button>
    <button id="m-set">📋 설정 · 순서표 · 배경음악</button>
    <button id="m-reset">🔄 처음부터 다시 (점수 지우기)</button>
    <button id="m-close" style="background:#2f9e5b">닫기</button>
    <div class="tip">키보드 단축키 (블루투스 키보드가 있을 때): 스페이스 = 돌리기·다음, Q = 이번 판 퀴즈 예약, C = 칭찬 예약, S = 선물 예약, X = 예약 취소</div></div>`);
  $('#m-close').onclick = () => { closeOverlay(); render(); };
  $('#m-back').onclick = () => { if (S.turn > 0) { S.turn--; } S.again = false; S.step = 'ready'; S.card = null; S.event = null; save(); closeOverlay(); render(); toast(`${name(slot().p)} 님 차례로 돌아왔어요`); };
  $('#m-skip').onclick = () => { if (S.turn < TOTAL() - 1) { S.turn++; S.again = false; S.step = 'ready'; S.card = null; S.event = null; save(); } closeOverlay(); render(); };
  $('#m-qr').onclick = () => { S.phase = 'lobby'; save(); render(); };
  $('#m-set').onclick = () => { S.phase = 'setup'; save(); render(); };
  $('#m-reset').onclick = async () => {
    if (!confirm('점수와 진행을 지우고 맨 첫 화면(QR 입장 화면)으로 돌아갈까요?\n휴대폰 입장과 미리 적은 한마디는 그대로 남아요.')) return;
    S = fresh(S, true); S.phase = 'lobby'; S.award = 0; save(); // 처음부터 다시 → 맨 첫 화면(QR 입장 화면)으로
    if (net) { try { await net.update(roomPath(), { scores: null, quiz: null, answers: null }); } catch {} }
    closeOverlay(); render(); toast('처음부터 다시 시작해요');
  };
}

// ---- 키보드
document.addEventListener('keydown', e => {
  if (S.phase !== 'play' || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  if (e.code === 'Space' || e.code === 'Enter') {
    e.preventDefault();
    const b = $('#overlay:not(.hidden) .big') || $('#overlay:not(.hidden) .ghost#close');
    if (b) b.click(); else if (S.step === 'ready') spin(); else if (S.step === 'stopped') reveal();
    return;
  }
  const k = { KeyQ: 'quiz', KeyC: 'praise', KeyS: 'gift', KeyX: '' }[e.code];
  if (k !== undefined && S.step === 'ready' && !S.again) { S.override = k; save(); drawTop(); toast(k ? `이번 판: ${EV[k]} 예약` : '예약 취소'); }
});

// ------------------------------------------------------------ 시작
if (ansFromLink) setTimeout(() => toast(`서술형 정답을 저장했어요 (목원 ${(ANS.absent || []).length}명, 목사님·사모님)`, 4000), 600);
function render() {
  clearInterval(quizTimer);
  if (S.phase === 'setup') renderSetup();
  else if (S.phase === 'lobby') renderLobby();
  else renderPlay();
}
render();
