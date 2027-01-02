'use strict';
/* 워드몬 킹덤 — 영어 단어 몬스터 육성 전략 게임 (시험판, 3D) */
import { loadAssets, thumb as thumb3d, stage } from './stage.js';
import { MODES } from './minigames.js';
import { pickKind } from './mon.js';
(() => {
const $ = (s, r = document) => r.querySelector(s);
const rnd = (a, b) => a + Math.random() * (b - a);
const ri = (a, b) => Math.floor(rnd(a, b + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const wpick = ws => { let r = Math.random() * ws.reduce((a, b) => a + b, 0); for (let i = 0; i < ws.length; i++) if ((r -= ws[i]) < 0) return i; return ws.length - 1; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
function seeded(seed) { return () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ---------- 데이터 ---------- */
const POS = {
  v: { n: '동사', c: '#ef5b5b', c2: '#ffb4a8', hp: 1, atk: 1.2, def: .9, spd: 1 },
  n: { n: '명사', c: '#3b82f6', c2: '#a8cdff', hp: 1.25, atk: .9, def: 1.15, spd: .85 },
  a: { n: '형용사', c: '#34b36b', c2: '#b0f2c8', hp: 1, atk: 1, def: 1, spd: 1.2 },
  d: { n: '부사', c: '#e0a800', c2: '#ffe28a', hp: .9, atk: 1, def: .9, spd: 1.3 },
  p: { n: '표현', c: '#a855f7', c2: '#e9d5ff', hp: 1.1, atk: 1.1, def: 1.1, spd: 1.1 }
};
const NEXT = { v: 'n', n: 'a', a: 'd' };
const RAR = [{ n: '일반', m: 1 }, { n: '희귀', m: 1.3 }, { n: '영웅', m: 1.7 }, { n: '전설', m: 2.3 }];
const LOOK = {};
for (const p in W) for (const [e, k] of W[p]) LOOK[e] = { pos: p, ko: k };
for (const [e, k] of PREPS) LOOK[e] = { pos: 'i', ko: k };   // i = 전치사 아이템
const TOTAL = ['v', 'n', 'a', 'd'].reduce((s, p) => s + W[p].length, 0);
const EGG_COST = 50, FUSE_COST = 150, MERGE_N = 5, MAXEGG = 5;
const TM = { v: 1, n: 1.4, a: 1.9, d: 2.5 }; // 품사가 뒤로 갈수록 강함 (동사 → 명사 → 형용사 → 부사)
const ARENAS = [
  { id: 1, n: '1층 분홍 홀', ic: '🚪', prep: ['up', 'down', 'in', 'at'], troops: [
    { n: '현관 경비대', cnt: 2, k: 1, rar: 0, g: 80, pr: 'bal' }, { n: '민트 계단방', cnt: 3, k: 1.1, rar: 0, g: 110, pr: 'fast' }, { n: '분홍 응접실', cnt: 4, k: 1.3, rar: 1, g: 150, pr: 'wall' }] },
  { id: 2, n: '2층 파란 회랑', ic: '🪞', prep: ['on', 'off', 'away', 'back', 'for'], troops: [
    { n: '파란 회랑', cnt: 3, k: 1.6, rar: 1, g: 200, pr: 'fast' }, { n: '창가 서재', cnt: 4, k: 1.9, rar: 1, g: 250, pr: 'sniper' }, { n: '달빛 무기고', cnt: 5, k: 1.9, rar: 2, g: 320, pr: 'brute' }] },
  { id: 3, n: '3층 왕좌의 탑', ic: '👑', prep: ['out', 'up', 'down', 'about', 'around', 'with', 'into'], troops: [
    { n: '수정 갤러리', cnt: 4, k: 2.2, rar: 2, g: 380, pr: 'wall' }, { n: '근위대 대기실', cnt: 5, k: 2.5, rar: 2, g: 450, pr: 'tank' }, { n: '왕좌의 방', cnt: 6, k: 2.4, rar: 3, g: 600, pr: 'elite' }] }
];
const tid = (a, i) => a.id + '-' + i;
/* 적 부대 성향: 능력치 배율과 공략 힌트 */
const PROF = {
  bal: { n: '균형형', g: { atk: 1, hp: 1, def: 1, spd: 1, foc: 1 }, tip: '골고루 강한 군대를 보내요' },
  fast: { n: '스피드형', g: { atk: .9, hp: .85, def: .8, spd: 1.4, foc: 1 }, tip: '먼저 때리고 잘 피해요 → 스피드·집중 높은 몬스터로' },
  wall: { n: '방어형', g: { atk: .8, hp: 1.1, def: 1.7, spd: .8, foc: .8 }, tip: '단단해요 → 파워·집중(치명타) 높은 몬스터로' },
  sniper: { n: '저격형', g: { atk: 1.35, hp: .75, def: .8, spd: 1.1, foc: 1.6 }, tip: '치명타가 아파요 → 방어·끈기 높은 몬스터로' },
  brute: { n: '괴력형', g: { atk: 1.5, hp: 1.15, def: .85, spd: .75, foc: .8 }, tip: '한 방이 세요 → 끈기·스피드(회피)로 버티기' },
  tank: { n: '끈기형', g: { atk: .85, hp: 1.7, def: 1.2, spd: .8, foc: .9 }, tip: '오래 버텨요 → 파워 높은 몬스터 여럿으로' },
  elite: { n: '정예', g: { atk: 1.15, hp: 1.15, def: 1.15, spd: 1.15, foc: 1.15 }, tip: '모든 능력이 높아요 → 가장 강한 군대로' }
};
const TITLES = [[0, '견습 조련사'], [1, '1층 정복자'], [3, '회랑의 영주'], [6, '탑 공략자'], [9, '워드몬 킹']];

/* ---------- 상태 ---------- */
const KEY = 'wordmon-kingdom-v3'; // 먹이·레벨을 없앤 새 규칙 (예전 저장은 초기화)
try { ['wordmon-kingdom-v1', 'wordmon-kingdom-v2'].forEach(k => localStorage.removeItem(k)); } catch (e) {}
let S;
const ui = { tab: 'home', dex: 'v', army: false };
function fresh() {
  const s = { gold: 1500, mons: [], eggs: [], owned: {}, best: {}, phr: {}, items: {}, cleared: {}, army: [], seq: 1, last: Date.now(), claimed: 0 };
  s.tut = 0;
  return s;
}
function load() { try { S = JSON.parse(localStorage.getItem(KEY)); } catch (e) { S = null; } if (!S || !S.mons) S = fresh(); if (S.tut === undefined) S.tut = -1;
  S.mons.forEach(m => { if (!m.g || m.g.foc == null) m.g = genes(); }); }
function save() { S.last = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

/* ---------- 단어·몬스터 ---------- */
const keyOf = m => m.pos + ':' + m.w;
const clearedCount = () => Object.keys(S.cleared).length;
const slots = () => Math.min(6, 3 + Math.floor(clearedCount() / 3));
const monCap = () => 60 + 10 * clearedCount();
const tierOf = m => m.k ?? (m.phrase ? 1.6 * avgTier(m.parts) : TM[m.pos] ?? 1);
const avgTier = ps => { const t = (ps || []).map(w => TM[LOOK[w]?.pos]).filter(Boolean); return t.length ? t.reduce((a, b) => a + b, 0) / t.length : 1; };
/* 능력치 5가지: 파워(공격) · 끈기(체력) · 방어 · 스피드(먼저 공격·회피) · 집중(치명타)
   몬스터마다 유전자(g)가 0.65~1.4로 제각각이고, 특기 1개는 더 높고 약점 1개는 더 낮다 */
const STATS = [['atk', '파워', '💥'], ['hp', '끈기', '❤️'], ['def', '방어', '🛡'], ['spd', '스피드', '💨'], ['foc', '집중', '🎯']];
const SN = Object.fromEntries(STATS.map(x => [x[0], x[1]]));
function stats(m) {
  const P = POS[m.pos], k = tierOf(m) * RAR[m.rar].m, g = { hp: 1, atk: 1, def: 1, spd: 1, foc: 1, ...(m.g || {}) };
  return { hp: Math.round(60 * P.hp * k * g.hp), atk: Math.round(12 * P.atk * k * g.atk), def: Math.round(8 * P.def * k * g.def), spd: Math.round(10 * P.spd * k * g.spd), foc: Math.round(10 * k * g.foc) };
}
const critOf = (f, t) => Math.min(.35, .04 + .3 * f.foc / (f.foc + t.def * .8 + 20));   // 집중이 높을수록 치명타
const dodgeOf = (f, t) => Math.max(0, Math.min(.25, (t.spd - f.spd) / (t.spd + f.spd + 1) * .6)); // 빠를수록 잘 피함
const power = m => { const s = stats(m); return Math.round(s.hp / 5 + s.atk * 2 + s.def * 1.5 + s.spd + s.foc); };
const grade = g => { const a = ['hp', 'atk', 'def', 'spd', 'foc'].reduce((t, k) => t + (g[k] ?? 1), 0) / 5; return a >= 1.12 ? 'S' : a >= 1.03 ? 'A' : a >= .95 ? 'B' : 'C'; };
function genes() {
  const g = {}; STATS.forEach(([k]) => g[k] = +rnd(.65, 1.4).toFixed(3));
  const ks = STATS.map(x => x[0]).sort(() => Math.random() - .5);
  g[ks[0]] = +(g[ks[0]] * 1.25).toFixed(3); g[ks[1]] = +(g[ks[1]] * .8).toFixed(3); g.best = ks[0]; g.weak = ks[1]; return g;
}
const traitOf = m => { const g = m.g || {}; if (g.best) return { best: g.best, weak: g.weak };
  const ks = STATS.map(x => x[0]).filter(k => g[k] != null); if (!ks.length) return null; ks.sort((a, b) => g[b] - g[a]); return { best: ks[0], weak: ks[ks.length - 1] }; };
const rollRar = () => wpick([70, 22, 7, 1]);
function mkMon(pos, w, rar) {
  const m = { id: S.seq++, pos, w, ko: LOOK[w].ko, rar, g: genes() };
  S.mons.push(m); S.owned[keyOf(m)] = 1; S.best[keyOf(m)] = Math.max(S.best[keyOf(m)] ?? 0, rar); return m;
}
const monById = id => S.mons.find(m => m.id == id);
// 골드는 시간으로 쌓이지 않음 (부화·합체·전투 승리·전치사 줍기로 얻음)
const HATCH_GOLD = 20, FUSE_GOLD = 200, MG_COOL = 3 * 60 * 1000, MG_TIME = 25, CG_COOL = 5 * 60 * 1000, CG_ROUNDS = 3, CG_HEARTS = 3;

/* ---------- 그림 (3D 스냅샷) ---------- */
const thumb = m => { try { return thumb3d(m); } catch (e) { console.warn(e); return ''; } };
const th = (m, px = 72) => `<img class="th" style="width:${px}px;height:${px}px" src="${thumb(m)}" alt="">`;
const card = (m, extra = '', more = '') => `<div class="mon r${m.rar} pos-${m.pos}${S.army.includes(m.id) ? ' army' : ''}" ${extra}><span class="tag" style="color:${POS[m.pos].c2}">${POS[m.pos].n}</span>${th(m)}<div class="w">${m.phrase ? m.w : m.w}</div><div class="k">${m.ko}</div><div class="lv">⚔️ ${power(m)}${m.phrase ? ' ✦' : ''}</div>${S.army.includes(m.id) && extra.includes('toggle') ? '<i class="sel">✓ 출전</i>' : ''}${extra.includes('data-n=') ? `<i class="cnt">×${extra.match(/data-n="(\d+)"/)[1]}</i>` : ''}${more}</div>`;
/* 능력치 막대 (mx: 능력치별 최댓값 — 막대 길이 기준) */
const statMax = list => Object.fromEntries(STATS.map(([k]) => [k, Math.max(1, ...list.map(m => stats(m)[k]))]));
function statBars(m, mx, big) {
  const s = stats(m), tr = traitOf(m) || {};
  return `<div class="st5${big ? ' big' : ''}">${STATS.map(([k, n, ic]) => `<div class="sr ${k}${tr.best === k ? ' best' : ''}${tr.weak === k ? ' weak' : ''}"><span>${big ? ic + ' ' + n : n[0]}</span><i><b style="width:${Math.round(s[k] / mx[k] * 100)}%"></b></i><em>${s[k]}</em></div>`).join('')}</div>`;
}
const traitTag = m => { const t = traitOf(m); return t ? `<div class="trait"><span class="tb">특기 ${SN[t.best]}</span><span class="tw">약점 ${SN[t.weak]}</span></div>` : ''; };
const teamSum = list => { const o = { atk: 0, hp: 0, def: 0, spd: 0, foc: 0 }; list.forEach(m => { const s = stats(m); for (const k in o) o[k] += s[k]; }); return o; };
function compareBars(me, en) {
  const A = teamSum(me), B = teamSum(en);
  return `<div class="cmp"><div class="cmph"><span>내 군대</span><span>적</span></div>${STATS.map(([k, n, ic]) => { const mx = Math.max(1, A[k], B[k]), win = A[k] >= B[k];
    return `<div class="cr"><em class="${win ? 'up' : ''}">${A[k]}</em><i class="l"><b style="width:${A[k] / mx * 100}%"></b></i><span>${ic} ${n}</span><i class="r"><b style="width:${B[k] / mx * 100}%"></b></i><em class="${win ? '' : 'up'}">${B[k]}</em></div>`; }).join('')}</div>`;
}

/* ---------- 알·부화·번식 ---------- */
function pickLetter() {
  const ls = [], ws = [];
  for (const l in LETTER_W) { const left = ['v', 'n', 'a', 'd'].some(p => W[p].some(w => w[0][0] === l && !S.owned[p + ':' + w[0]])); ls.push(l); ws.push(LETTER_W[l] * (left ? 1 : .05)); } // 새 단어가 남은 글자 위주
  return ls.length ? ls[wpick(ws)] : null;
}
function buyEgg() {
  if (S.eggs.length >= MAXEGG) return toast('알은 최대 ' + MAXEGG + '개까지 가질 수 있어요');
  if (S.gold < EGG_COST) return toast('골드가 부족해요');
  S.gold -= EGG_COST;
  if (S.tut >= 0 && !S.mons.length && !S.eggs.length) { /* 튜토리얼 첫 알: make 알, 금방 부화 */
    S.eggs.push({ id: S.seq++, kind: 'l', letter: 'm', force: 'make', rar: 1, end: Date.now() + 3000, dur: 3000 }); commit(); eggPop('m'); return; }
  const letter = pickLetter();
  S.eggs.push({ id: S.seq++, kind: 'l', letter, end: Date.now() + 20000, dur: 20000 });
  commit(); eggPop(letter);
}
/* 알 뽑기 연출: 알이 톡 나타나고 → 연구실 버튼으로 날아가고 → "연구실로 가세요" 말풍선 */
function eggPop(letter) {
  document.querySelectorAll('.eggpop,.labbub').forEach(e => e.remove());
  const tut = S.tut >= 0, onLab = ui.tab === 'lab';
  const w = document.createElement('div'); w.className = 'eggpop';
  w.innerHTML = `<div class="egg"><b>${letter.toUpperCase()}</b></div><div class="eggt">${letter.toUpperCase()} 알을 뽑았어요!</div>`;
  document.body.appendChild(w);
  const nb = $('#nav [data-v="lab"]');
  setTimeout(() => {
    if (nb) { const r = nb.getBoundingClientRect(), e = w.querySelector('.egg').getBoundingClientRect();
      w.style.setProperty('--dx', (r.left + r.width / 2 - (e.left + e.width / 2)) + 'px'); w.style.setProperty('--dy', (r.top + 10 - (e.top + e.height / 2)) + 'px'); }
    w.classList.add('fly');
  }, 1300);
  setTimeout(() => {
    w.remove(); if (nb) { nb.classList.remove('bump'); void nb.offsetWidth; nb.classList.add('bump'); }
    if (onLab || tut || !nb || !nb.isConnected) return;
    const r = nb.getBoundingClientRect(), bb = document.createElement('div'); bb.className = 'labbub';
    bb.innerHTML = '연구실로 가세요! 🥚<small>20초 뒤에 부화해요</small>';
    bb.style.left = Math.min(innerWidth - 98, Math.max(98, r.left + r.width / 2)) + 'px'; bb.style.bottom = (innerHeight - r.top + 10) + 'px';
    bb.style.setProperty('--ax', (r.left + r.width / 2 - Math.min(innerWidth - 98, Math.max(98, r.left + r.width / 2))) + 'px');
    bb.onclick = () => { bb.remove(); ACT.tab({ v: 'lab' }); };
    document.body.appendChild(bb); setTimeout(() => bb.remove(), 4500);
  }, 2000);
}
/* 같은 몬스터 5마리 합체 → 다음 품사 몬스터 1마리 랜덤 */
const groupOf = (pos, w) => S.mons.filter(x => !x.phrase && x.pos === pos && x.w === w);
const posGroup = pos => S.mons.filter(x => !x.phrase && x.pos === pos);
const canMerge = pos => NEXT[pos] && posGroup(pos).length >= MERGE_N;
const dupPick = pool => { const ws = pool.map(w => S.owned[w.pos + ":" + w.w] ? 7 : 1); return pool[wpick(ws)]; }; // 가진 단어가 7배 잘 나옴 → 같은 몬을 모을 수 있게
function takeMons(list, n) { // 약한 것·출전 안 한 것부터 재료로 씀
  const use = [...list].sort((a, b) => (S.army.includes(a.id) - S.army.includes(b.id)) || a.rar - b.rar).slice(0, n);
  const ids = new Set(use.map(x => x.id)); S.mons = S.mons.filter(x => !ids.has(x.id)); S.army = S.army.filter(id => !ids.has(id)); return use;
}
/* 진화 합체: 같은 품사 몬스터 아무거나 5마리 → 다음 품사의 새 단어 몬스터 1마리 (도감 기록은 그대로 남는다) */
function merge(pos) {
  if (!canMerge(pos)) return;
  const used = takeMons(posGroup(pos), MERGE_N), np = NEXT[pos], nw = W[np].filter(x => !S.owned[np + ':' + x[0]]);
  const c = pick(nw.length ? nw : W[np]), fresh1 = !S.owned[np + ':' + c[0]], m = mkMon(np, c[0], Math.max(rollRar(), ...used.map(x => x.rar)));
  if (fresh1) S.gold += HATCH_GOLD;
  closeModal(); commit(); showHatch(m, `${POS[pos].n}몬 ${MERGE_N}마리(${used.map(x => x.w).join(', ')})가 진화 합체해서 태어났어요!`, fresh1);
}
function hatch(id) {
  const e = S.eggs.find(x => x.id == id); if (!e || e.end > Date.now()) return;
  if (S.mons.length >= monCap()) return toast('몬스터 보관 한도예요. 영토를 넓히면 늘어나요');
  S.eggs = S.eggs.filter(x => x.id != id);
  /* 알에서는 늘 '처음 보는 단어'만 나온다. 품사는 동사 50% · 명사 27% · 형용사 15% · 부사 8% */
  const isNew = (p, w) => !S.owned[p + ':' + w[0]];
  let pos, w;
  if (e.force) { pos = 'v'; w = W.v.find(x => x[0] === e.force); }
  else {
    const order = e.kind === 'l' ? [['v', 'n', 'a', 'd'][wpick([50, 27, 15, 8])]] : [e.pos]; ['v', 'n', 'a', 'd'].forEach(p => order.includes(p) || order.push(p));
    for (const p of order) {
      const nw = W[p].filter(x => isNew(p, x)); if (!nw.length) continue;
      const byL = e.kind === 'l' ? nw.filter(x => x[0][0] === e.letter) : []; const L = byL.length ? byL : nw;
      const kindCnt = {}; S.mons.forEach(m => { if (m.pos === p) { const k = pickKind(m.w, p); kindCnt[k] = (kindCnt[k] || 0) + 1; } });
      pos = p; w = L[wpick(L.map(x => 1 / (1 + (kindCnt[pickKind(x[0], p)] || 0)) ** 1.5))]; break;
    }
    if (!w) { pos = e.pos || 'v'; w = pick(W[pos]); }       // 도감을 다 채웠을 때만 아는 단어
  }
  const fresh1 = isNew(pos, w), m = mkMon(pos, w[0], e.rar ?? rollRar());
  if (fresh1) S.gold += HATCH_GOLD; commit(); showHatch(m, null, fresh1);
}

/* ---------- 합체 ---------- */
function partOf(sp) {
  const L = LOOK[sp];
  if (L.pos === 'i') return { item: true, sp, ok: (S.items[sp] || 0) > 0 };
  const ms = groupOf(L.pos, sp);
  return { item: false, sp, m: ms[0], ms, ok: ms.length > 0 };
}
function fuseStatus(c) {
  const A = partOf(c[0]), B = partOf(c[1]);
  return { A, B, done: !!S.phr[c[2]], ready: A.ok && B.ok, half: A.ok || B.ok };
}
function fuse(i) {
  const c = COLLOC[i], st = fuseStatus(c);
  if (!st.ready) return;
  if (S.gold < FUSE_COST) return toast('골드가 부족해요');
  if (S.mons.length >= monCap()) return toast('몬스터 보관 한도예요');
  const first = !st.done;
  const ms = [st.A, st.B].filter(p => !p.item).flatMap(p => takeMons(p.ms, 1)); // 재료 몬스터는 사라짐
  [st.A, st.B].forEach(p => { if (p.item) S.items[p.sp]--; });
  S.gold -= FUSE_COST;
  const m = { id: S.seq++, pos: 'p', phrase: true, w: c[2], ko: c[3], ex: c[4], exKo: c[5], parts: [c[0], c[1]], rar: Math.max(...ms.map(x => x.rar)),
    g: Object.fromEntries(STATS.map(([k]) => [k, Math.max(...ms.map(x => (x.g || {})[k] ?? 1)) * .5 + avg(ms.map(x => ({ g: { [k]: 1, ...x.g } })), k) * .5])) };
  S.mons.push(m); S.phr[c[2]] = 1; S.owned['p:' + c[2]] = 1; S.best['p:' + c[2]] = Math.max(S.best['p:' + c[2]] ?? 0, m.rar);
  if (first) S.gold += FUSE_GOLD; commit(); showFuse(m, first);
}
const avg = (ms, k) => ms.reduce((s, x) => s + x.g[k], 0) / ms.length;

/* ---------- 전투 ---------- */
const ADV = { v: 'n', n: 'a', a: 'd', d: 'v' };
const adv = (a, b) => ADV[a] === b ? 1.3 : ADV[b] === a ? .8 : 1;
const arenaDone = a => a.troops.every((_, i) => S.cleared[tid(a, i)]);
const arenaOpen = a => a.id === 1 || arenaDone(ARENAS[a.id - 2]);
/* 성의 방: 0..8 (층 3 × 방 3), 앞 방을 정복해야 다음 방이 열린다 */
const NODES = ARENAS.flatMap((a, ai) => a.troops.map((t, i) => ({ a, ai, t, i, k: ai * 3 + i })));
const nodeDone = k => !!S.cleared[tid(NODES[k].a, NODES[k].i)];
const nodeOpen = k => k === 0 || nodeDone(k - 1) || nodeDone(k);
const nodeState = k => nodeDone(k) ? 'done' : nodeOpen(k) ? 'open' : 'lock';
const nextNode = () => { const k = NODES.findIndex(n => !nodeDone(n.k)); return k < 0 ? NODES.length - 1 : k; };
function leaderMon() { const am = armyMons(); const l = am.length ? am : S.mons; return l.length ? [...l].sort((a, b) => power(b) - power(a))[0] : null; }
function mapData() {
  return { nodes: NODES.map(n => ({ name: n.t.n, stars: n.i + 1, state: nodeState(n.k), enemy: enemies(n.a, n.i)[0], enemies: nodeState(n.k) === 'open' ? enemies(n.a, n.i) : null, need: n.k > 0 ? NODES[n.k - 1].t.n : '' })), at: S.at ?? -1, leader: leaderMon(), sel: ui.node ?? nextNode(),
    regions: ARENAS.map((a, ai) => ({ name: a.ic + ' ' + a.n, k: ai * 3 + 1 })) };
}
function nodeCard(k) {
  const n = NODES[k], st = nodeState(k), en = enemies(n.a, n.i), ep = en.reduce((s, m) => s + power(m), 0), ap = armyPower(), here = (S.at ?? -1) === k;
  return `<div class="card nodecard ${st}"><div class="row sp"><div><span class="dim">${n.a.ic} ${n.a.n} · ${k + 1}번 방</span><div class="big"><b>${n.t.n}</b> <span style="color:var(--gold)">${'★'.repeat(n.i + 1)}</span></div></div>
    <div class="nst">${st === 'done' ? '🚩 정복' : st === 'open' ? '⚔️ 공격 가능' : '🔒 잠김'}</div></div>
    <div class="row" style="gap:6px;margin:6px 0 8px;flex-wrap:wrap">${en.map(m => `<img class="ethumb" src="${thumb3d(m)}" alt="${m.w}">`).join('')}</div>
    <div class="dim">적 병력 ${n.t.cnt} · 전투력 <b style="color:var(--ink)">${ep}</b> · 내 군대 <b style="color:var(--ink)">${ap}</b></div>
    <div class="dim" style="margin-top:3px"><span class="ptag">${PROF[n.t.pr || 'bal'].n}</span> ${PROF[n.t.pr || 'bal'].tip}</div>
    <div class="dim">${st === 'done' ? '재도전 보상 🪙' + Math.round(n.t.g * .3) : '정복 보상 🪙' + n.t.g + ' + 전치사 아이템'}</div>
    ${st === 'lock' ? `<div class="lockbox"><b>🔒 왜 잠겨 있나요?</b><div>성은 방을 <b>하나씩 순서대로</b> 함락해요. 층 끝 계단을 올라 윗층으로 가요. 바로 앞의 <b>${NODES[k - 1].t.n}</b>를 아직 이기지 못했어요.</div>
      <b>🔓 여는 방법</b><ol><li>지금 공격할 수 있는 <b>${NODES[nextNode()].t.n}</b>(${nextNode() + 1}번)부터 이겨요.</li><li>이길 때마다 다음 방이 하나씩 열려요. ${k + 1}번까지 <b>${k - nextNode()}번</b> 더 이기면 열려요.</li><li>지면 알을 더 뽑고 합체해서 능력치를 키운 뒤 다시 도전해요.</li></ol></div>
      <button class="btn" style="width:100%;margin-top:8px" data-act="gonode" data-k="${nextNode()}">⚔️ 지금 공격할 곳(${NODES[nextNode()].t.n})으로</button>`
      : `<button class="btn" style="width:100%;margin-top:8px" data-act="sortie" data-a="${n.ai}" data-i="${n.i}">${here ? '' : '🚶 이동해서 '}${st === 'done' ? '재도전' : '공격!'}</button>`}</div>`;
}
/* 지도 위에 늘 보이는 짧은 공격 막대 */
function nodeBar(k) {
  const n = NODES[k], st = nodeState(k), here = (S.at ?? -1) === k;
  return `<div class="nodebar ${st}"><div class="nbtxt"><small>${k + 1}번 방 · ${st === 'done' ? '🚩 정복함' : st === 'open' ? '⚔️ 공격 가능' : '🔒 잠김'}</small><b>${n.t.n} <span>${'★'.repeat(n.i + 1)}</span></b></div>
    ${st === 'lock' ? `<button class="btn sm sec" data-act="gonode" data-k="${nextNode()}">공격할 곳으로</button>` : `<button class="btn" data-act="sortie" data-a="${n.ai}" data-i="${n.i}">${here ? '⚔️ ' : '🚶 이동해서 '}${st === 'done' ? '재도전' : '공격!'}</button>`}</div>`;
}
function pickNode(k) { ui.node = k; stage.mapSelect(k); if (ui.siege && $('#sghud')) siegeHud(); const c = $('#nodecard'); if (c) c.innerHTML = nodeCard(k); const nb = $('#nodebar'); if (nb) nb.innerHTML = nodeBar(k); if (nodeState(k) === 'lock') toast(`🔒 ${NODES[nextNode()].t.n}부터 차례로 이기면 열려요`); }
/* ---------- 성 함락 화면 (전체 화면 3D) ---------- */
const COLS = k => { const f = Math.floor(k / 3), i = k % 3; return f % 2 ? 2 - i : i; };
function floorMap(act) {             // 층별 방 진행 상황 (위층이 위)
  return [2, 1, 0].map(f => `<div class="fl"><span class="fn">${ARENAS[f].ic} ${f + 1}층</span>${[0, 1, 2].map(c => { const k = [0, 1, 2].map(i => f * 3 + i).find(k => COLS(k) === c), st = nodeState(k);
    return `<button class="rm ${st}${(ui.node ?? nextNode()) === k ? ' sel' : ''}" ${act ? `data-act="${act}" data-k="${k}"` : ''}><b>${st === 'done' ? '🚩' : st === 'open' ? '⚔️' : '🔒'}${k + 1}</b><small>${NODES[k].t.n}</small></button>`; }).join('')}</div>`).join('');
}
/* 성 그림 지도: 함락한 방은 파랗게 칠하고 깃발, 공격할 방은 빨갛게 반짝 */
function castleSVG(act) {
  const W0 = 36, CWd = 96, FHt = 66, Y0 = 264, sel = ui.node ?? nextNode();
  const rx = k => W0 + COLS(k) * CWd, ry = k => Y0 - (Math.floor(k / 3) + 1) * FHt, cx = k => rx(k) + CWd / 2, cy = k => ry(k) + FHt / 2 + 6;
  const fill = { done: 'url(#gdone)', open: 'url(#gopen)', lock: '#3e3858' }, WALL = ['#f4a6b8', '#7fb0d8', '#c9b2f0'];
  let o = `<svg class="castlemap" viewBox="0 0 360 300" xmlns="http://www.w3.org/2000/svg"><defs>
    <linearGradient id="gdone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7ab0ff"/><stop offset="1" stop-color="#3d6fe0"/></linearGradient>
    <linearGradient id="gopen" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff8a9a"/><stop offset="1" stop-color="#e2455a"/></linearGradient></defs>`;
  /* 성벽 · 탑 · 지붕 */
  o += `<rect x="${W0 - 14}" y="${Y0 - 3 * FHt - 8}" width="${CWd * 3 + 28}" height="${3 * FHt + 14}" rx="10" fill="#2a2150" stroke="#c9a2ff" stroke-width="2"/>`;
  for (let f = 0; f < 3; f++) o += `<rect x="${W0 - 8}" y="${Y0 - (f + 1) * FHt}" width="${CWd * 3 + 16}" height="${FHt}" fill="${WALL[f]}" opacity=".22"/>`;
  for (let i = 0; i < 13; i++) o += `<rect x="${W0 - 14 + i * 25}" y="${Y0 - 3 * FHt - 20}" width="14" height="14" rx="2" fill="#c9b2f0"/>`;
  [W0 - 22, W0 + CWd * 3 + 4].forEach((x, i) => { o += `<rect x="${x}" y="${Y0 - 3 * FHt - 40}" width="18" height="${3 * FHt + 46}" rx="4" fill="#3a2f68" stroke="#c9a2ff" stroke-width="1.5"/><path d="M${x - 5} ${Y0 - 3 * FHt - 40} L${x + 9} ${Y0 - 3 * FHt - 72} L${x + 23} ${Y0 - 3 * FHt - 40}Z" fill="${i ? '#ff8ab0' : '#8ab8ff'}"/><path d="M${x + 9} ${Y0 - 3 * FHt - 72} v-14 l12 5 -12 5" fill="#ffd84a" stroke="#ffd84a"/>`; });
  o += `<path d="M150 ${Y0 - 3 * FHt - 20} L180 ${Y0 - 3 * FHt - 58} L210 ${Y0 - 3 * FHt - 20}Z" fill="#ffd84a"/><text x="180" y="${Y0 - 3 * FHt - 26}" font-size="15" text-anchor="middle">👑</text>`;
  /* 층 바닥선과 층 이름 */
  for (let f = 0; f < 3; f++) o += `<line x1="${W0 - 8}" x2="${W0 + CWd * 3 + 8}" y1="${Y0 - f * FHt}" y2="${Y0 - f * FHt}" stroke="#c9a2ff" stroke-width="2"/>`;
  /* 계단 (1→2층 오른쪽, 2→3층 왼쪽) */
  const stair = (x, y, d) => { let p = `M${x} ${y}`; for (let i = 0; i < 6; i++) p += ` h${d * 5} v-${FHt / 6}`; return `<path d="${p}" fill="none" stroke="#ffe27a" stroke-width="3" stroke-linejoin="round"/>`; };
  o += stair(W0 + CWd * 3 - 4, Y0, -1) + stair(W0 + 4, Y0 - FHt, 1);
  /* 길 (함락한 데까지는 금색, 나머지는 점선) */
  const pts = [[cx(0), Y0 + 22], ...NODES.map(n => [cx(n.k), cy(n.k)])], lastDone = NODES.reduce((m, n) => nodeDone(n.k) ? n.k + 1 : m, 0);
  const pl = a => a.map(p => p.join(',')).join(' ');
  o += `<polyline points="${pl(pts)}" fill="none" stroke="#ffffff55" stroke-width="3" stroke-dasharray="4 5"/><polyline points="${pl(pts.slice(0, lastDone + 1))}" fill="none" stroke="#ffd84a" stroke-width="4" stroke-linecap="round"/>`;
  /* 방 */
  NODES.forEach(n => { const k = n.k, st = nodeState(k), x = rx(k) + 6, y = ry(k) + 8, w = CWd - 12, h = FHt - 12;
    o += `<g class="room ${st}${sel === k ? ' sel' : ''}" ${act ? `data-act="${act}" data-k="${k}"` : ''}><path d="M${x} ${y + h} V${y + 14} Q${x} ${y} ${x + 14} ${y} H${x + w - 14} Q${x + w} ${y} ${x + w} ${y + 14} V${y + h}Z" fill="${fill[st]}" stroke="${sel === k ? '#fff' : st === 'done' ? '#bcd6ff' : st === 'open' ? '#ffd0d8' : '#5a5478'}" stroke-width="${sel === k ? 3 : 1.5}"/>
      <text x="${x + w / 2}" y="${y + 24}" text-anchor="middle" font-size="17" fill="${st === 'lock' ? '#8f88aa' : '#fff'}" font-weight="800">${st === 'done' ? '🚩' : st === 'open' ? '⚔️' : '🔒'}${k + 1}</text>
      <text x="${x + w / 2}" y="${y + 42}" text-anchor="middle" font-size="10.5" fill="${st === 'lock' ? '#8f88aa' : '#fff'}">${n.t.n}</text></g>`; });
  /* 입구 · 내 진영 */
  o += `<text x="${cx(0)}" y="${Y0 + 30}" text-anchor="middle" font-size="11" fill="#ffe27a">⛺ 내 진영 → 입구</text>`;
  return o + '</svg>';
}
function siegeBot(k) {
  const n = NODES[k], st = nodeState(k), en = enemies(n.a, n.i), ep = en.reduce((s, m) => s + power(m), 0), here = (S.at ?? -1) === k;
  return `<div class="row sp"><div><small>${n.a.ic} ${n.a.n} · ${k + 1}번 방</small><div class="big"><b>${n.t.n}</b> <span style="color:var(--gold)">${'★'.repeat(n.i + 1)}</span></div></div>
    <div class="row" style="gap:4px">${en.slice(0, 4).map(m => `<img class="ethumb" src="${thumb3d(m)}" alt="${m.w}">`).join('')}</div></div>
    <div class="dim">적 ${n.t.cnt} · 전투력 <b style="color:var(--ink)">${ep}</b> vs 내 군대 <b style="color:var(--ink)">${armyPower()}</b> · <span class="ptag">${PROF[n.t.pr || 'bal'].n}</span></div>
    ${st === 'lock' ? `<button class="btn sec" style="width:100%;margin-top:8px" data-act="gonode" data-k="${nextNode()}">🔒 잠긴 방 — ${nextNode() + 1}번 방부터 이겨요</button>`
      : `<button class="btn" style="width:100%;margin-top:8px" data-act="sortie" data-a="${n.ai}" data-i="${n.i}">${here ? '⚔️ 이 방에서 싸우기' : st === 'done' ? '🚶 걸어가서 재도전' : '🚶 길 따라 걸어가서 싸우기'}</button>`}`;
}
function siegeHud() {
  let h = $('#sghud'); if (!h) { h = document.createElement('div'); h.id = 'sghud'; document.body.appendChild(h); const o = document.createElement('div'); o.id = 'siege'; o.innerHTML = '<div id="sgwin"></div>'; document.body.appendChild(o); }
  const done = NODES.filter(n => nodeDone(n.k)).length, k = ui.node ?? nextNode();
  h.innerHTML = `<div class="sgtop"><button class="sgb" data-act="sgexit">✕</button><div class="sgprog"><b>🏰 함락 ${done}/${NODES.length}</b><div class="dots">${[0, 1, 2].map(f => `<span>${f + 1}층 ${[0, 1, 2].map(i => `<i class="${nodeState(f * 3 + i)}"></i>`).join('')}</span>`).join('')}</div></div>
    <button class="sgb" data-act="sgview">${ui.sgv === 'over' ? '👁️ 대장 시점' : '🗺️ 성 전체'}</button></div>
    ${ui.sgv === 'over' ? `<div class="sgmap">${castleSVG('pickroom')}</div>` : `<div class="sghint">👆 화면을 끌어 둘러보기 · 🗺️ 성 전체로 함락 상황 보기</div>`}
    <div class="sgbot card" id="sgbot">${siegeBot(k)}</div>`;
}
(function sgLoop() { requestAnimationFrame(sgLoop); const h = $('#sghud'), o = $('#siege'); if (!h) return;
  const show = !!ui.siege; o.hidden = !show; h.hidden = !show || !$('#modal').hidden || !$('#battle').hidden || !!($('#mg') && !$('#mg').hidden); })();
function enemies(a, i) {
  const t = a.troops[i], r = seeded(a.id * 100 + i + 1), out = [];
  for (let j = 0; j < t.cnt; j++) {
    const pos = ['v', 'n', 'a', 'd'][Math.floor(r() * 4)], w = W[pos][Math.floor(r() * W[pos].length)];
    const pg = PROF[t.pr || 'bal'].g, g = {}; STATS.forEach(([k]) => g[k] = pg[k] * (.9 + r() * .2));
    out.push({ id: -(j + 1), pos, w: w[0], ko: w[1], rar: t.rar, k: t.k * TM[pos] / 1.7 * .92, g });
  }
  return out;
}
const armyMons = () => S.army.map(monById).filter(Boolean);
const armyPower = () => armyMons().reduce((s, m) => s + power(m), 0);
const fighter = (m, side, idx) => { const s = stats(m); return { m, side, idx, pos: m.pos, hp: s.hp, max: s.hp, atk: s.atk, def: s.def, spd: s.spd, foc: s.foc }; };
function simulate(A, B) {
  const ev = [];
  for (let round = 0; round < 80 && A.some(f => f.hp > 0) && B.some(f => f.hp > 0); round++) {
    const order = [...A, ...B].filter(f => f.hp > 0).sort((x, y) => y.spd - x.spd);
    for (const f of order) {
      if (f.hp <= 0) continue;
      const foes = (f.side ? A : B).filter(x => x.hp > 0); if (!foes.length) break;
      const t = pick(foes), a = adv(f.pos, t.pos);
      if (Math.random() < dodgeOf(f, t)) { ev.push({ f: f.side + '-' + f.idx, t: t.side + '-' + t.idx, dmg: 0, a, crit: false, miss: true, hp: t.hp, max: t.max }); continue; }
      const crit = Math.random() < critOf(f, t);
      const dmg = Math.max(1, Math.round(f.atk * 60 / (60 + t.def * 1.6) * a * rnd(.9, 1.1) * (crit ? 1.7 : 1)));
      t.hp = Math.max(0, t.hp - dmg);
      ev.push({ f: f.side + '-' + f.idx, t: t.side + '-' + t.idx, dmg, a, crit, hp: t.hp, max: t.max });
    }
  }
  return { ev, win: A.some(f => f.hp > 0) && !B.some(f => f.hp > 0) };
}
function sortieModal(ai, i) {
  const a = ARENAS[ai], t = a.troops[i], en = enemies(a, i), ep = en.reduce((s, m) => s + power(m), 0), ap = armyPower();
  const cleared = S.cleared[tid(a, i)];
  openModal(`<h3>${a.ic} ${t.n} ${'★'.repeat(ai + 1)}</h3>
  <div class="dim">병력 ${t.cnt}명 · ${RAR[t.rar].n} 등급 · 보상 🪙${t.g} ${cleared ? '· ✅ 격파함 (재도전은 보상 30%)' : ''}</div>
  <div class="grid" style="margin:10px 0">${en.map(m => card(m)).join('')}</div>
  <div class="card tip"><span class="ptag">${PROF[t.pr || 'bal'].n}</span> ${PROF[t.pr || 'bal'].tip}</div>
  ${compareBars(armyMons(), en)}
  <div class="dim" style="margin:6px 0">💥파워=데미지 · ❤️끈기=체력 · 🛡방어=받는 피해↓ · 💨스피드=먼저 공격·회피 · 🎯집중=치명타<br>품사 상성: 동사 → 명사 → 형용사 → 부사 → 동사 (유리하면 ×1.3)</div>
  <div class="row" style="margin-bottom:8px"><button class="btn sec sm" data-act="armyedit">군대 편성 바꾸기</button><span class="dim">(${S.army.length}/${slots()}명)</span></div>
  ${S.army.length ? `<div class="card tip">👑 대장: <b>${armyMons().reduce((b, m) => power(m) > power(b) ? m : b).w}</b> — 전투 중 화면을 끌어서 직접 움직여요. 나머지는 스스로 싸워요.</div>` : ''}
  <div class="row stickybtns"><button class="btn sec" data-act="close">취소</button><button class="btn ${S.army.length ? '' : 'off'}" style="flex:1" data-act="go" data-a="${ai}" data-i="${i}">⚔️ 출전!</button></div>`);
}
async function battle(ai, i) {
  const a = ARENAS[ai], t = a.troops[i];
  if (!S.army.length) return toast('군대를 편성하세요');
  closeModal(false);
  const me = armyMons().map((m, k) => fighter(m, 0, k)), en = enemies(a, i).map((m, k) => fighter(m, 1, k));
  en.forEach(f => { f.hp = f.max = Math.round(f.max * 1.8); });   // 실시간 전투: 적은 보호막 틈에만 맞으니 체력을 넉넉히
  const ov = $('#battle'); ov.hidden = false;
  const li = me.reduce((b, f, k) => power(f.m) > power(me[b].m) ? k : b, 0);
  ov.innerHTML = `<div class="row sp" style="padding:4px 4px 8px"><b>${a.ic} ${t.n}</b><button class="btn sec sm" id="skip">자동 ⏩</button></div><div id="bwin"></div><div class="vs" id="vs">👑 대장 <b>${me[li].m.w}</b> — 💊캡슐로 보호막 켜고, 적 보호막이 꺼졌을 때 공격!</div><div id="res"></div>`;
  const hit = (f, t) => { const a = adv(f.pos, t.pos);
    if (Math.random() < dodgeOf(f, t)) return { miss: true, a, dmg: 0 };
    const crit = Math.random() < critOf(f, t);
    return { a, crit, dmg: Math.max(1, Math.round(f.atk * 60 / (60 + t.def * 1.6) * a * rnd(.9, 1.1) * (crit ? 1.7 : 1))) }; };
  let B = null, res;
  try { B = stage.battle($('#bwin'), me, en, { leader: li, hit, theme: a.id, seed: a.id * 31 + i * 7 + 3 }); window.WKB = B; } catch (e) { console.warn(e); }
  $('#skip').onclick = () => { if (B) B.auto(true); stage.speed(3); $('#skip').disabled = true; };
  if (B) res = await B.done; else res = simulate(me, en);
  const first = !S.cleared[tid(a, i)];
  let html;
  if (res.win) {
    const gold = Math.round(t.g * (first ? 1 : .3)); S.gold += gold;
    let drop = '';
    if (first || Math.random() < .3) { const p = pick(a.prep); S.items[p] = (S.items[p] || 0) + 1; drop = `<div>🎁 전치사 아이템 <b>${p}</b> (${LOOK[p].ko}) 획득!</div>`; }
    S.cleared[tid(a, i)] = 1;
    const opened = arenaDone(a) ? `<div>🏁 <b>${a.n}</b> 정복 완료!</div>` : '';
    html = `<div class="card"><h3 style="margin:0 0 6px">🏆 승리!</h3><div>🪙 골드 +${gold}</div>${drop}${opened}</div>`;
  } else {
    html = `<div class="card"><h3 style="margin:0 0 6px">💥 패배…</h3><div class="dim">알을 더 뽑고 합체해서 더 강한 몬스터로 다시 도전하세요. 뒤 품사(명사·형용사·부사)와 합체 표현일수록 강해요!</div></div>`;
  }
  commit(false); $('#vs').textContent = res.win ? '승리!' : '패배…'; $('#res').innerHTML = html + '<button class="btn" style="width:100%" id="bclose">돌아가기</button>';
  $('#bclose').onclick = () => { if (B) B.dispose(); stage.speed(1); ov.hidden = true; if (res.win) ui.node = null; render(); };
}

/* ---------- 모달·토스트 ---------- */
function openModal(h, mon) {
  const m = $('#modal'); m.innerHTML = `<div class="sheet">${h}</div>`; m.hidden = false;
  try { if (mon) stage.view(mon, $('#vwin'), $('#modal .sheet')); else stage.view(null); } catch (e) { console.warn(e); }
}
function closeModal() { $('#modal').hidden = true; try { stage.view(null); } catch (e) {} }
let tt; function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 1800); }
const gradeText = m => m.phrase ? '' : `재능 <b>${grade(m.g)}</b>`;
function monBody(m) {
  return `<div class="vwin" id="vwin"></div><div class="big hatch"><div class="ko">${m.ko}</div><div style="margin-top:6px"><span class="chip" style="--c:${POS[m.pos].c}">${POS[m.pos].n}</span> <span class="chip" style="--c:#555">${RAR[m.rar].n}</span></div></div>`;
}
function showHatch(m, why, isNew = true) { const n = posGroup(m.pos).length; openModal(`<h3 class="big">${isNew ? '🎉 새 몬스터!' : '🐣 또 만났어요!'}</h3>${monBody(m)}<div class="dim big" style="margin:8px 0">${why || '알파벳 ' + m.w[0].toUpperCase() + ' 알에서 태어났어요'}${isNew ? ` · 도감 등록 🪙 +${HATCH_GOLD}` : ''}</div>${NEXT[m.pos] ? `<div class="card" style="text-align:center">${POS[m.pos].n}몬 <b>${n}</b> / ${MERGE_N}마리 ${n >= MERGE_N ? `— 연구실에서 ${POS[NEXT[m.pos]].n}몬으로 진화 합체할 수 있어요!` : ''}</div>` : ''}<button class="btn" style="width:100%" data-act="close">좋아요</button>`, m); render(); }
function showFuse(m, first) { openModal(`<h3 class="big">✦ 합체 성공!</h3>${monBody(m)}<div class="card" style="margin-top:10px"><div><b>${m.ex}</b></div><div class="dim">${m.exKo}</div></div><div class="dim">힘이 1.6배! 재료 몬스터는 하나가 됐어요.${first ? ` <b style="color:var(--gold)">첫 합체 🪙 +${FUSE_GOLD}</b>` : ''}</div><button class="btn" style="width:100%;margin-top:8px" data-act="close">확인</button>`, m); render(); }
function showMon(id) {
  const m = monById(id); if (!m) return; const s = stats(m), inA = S.army.includes(m.id), n = m.phrase ? 0 : groupOf(m.pos, m.w).length;
  openModal(`${monBody(m)}
  ${m.phrase ? `<div class="card"><b>${m.ex}</b><div class="dim">${m.exKo}</div></div>` : ''}
  ${traitTag(m)}${statBars(m, statMax(S.mons.concat([m])), true)}
  <div class="stats"><div><span>전투력</span><b>${power(m)}</b></div><div><span>재능</span><b>${grade(m.g || {})}</b></div><div><span>🎯 치명타</span><b>${Math.round(critOf(s, { def: s.def }) * 100)}%</b></div><div><span>${m.phrase ? '합체' : '품사'}</span><b>${m.phrase ? '×1.6' : POS[m.pos].n}</b></div></div>
  ${NEXT[m.pos] && !m.phrase ? `<div class="card row sp"><div>${POS[m.pos].n}몬 <b>${posGroup(m.pos).length}</b> / ${MERGE_N}마리<div class="dim">${POS[m.pos].n}몬 아무거나 ${MERGE_N}마리 → ${POS[NEXT[m.pos]].n}몬 새 단어 1마리로 진화!</div></div><button class="btn sm ${canMerge(m.pos) ? '' : 'off'}" data-act="merge" data-p="${m.pos}">진화</button></div>` : ''}
  <div class="row" style="flex-wrap:wrap"><button class="btn sec" data-act="army" data-id="${m.id}">${inA ? '편성 해제' : '⚔️ 출전 편성'}</button></div>
  <button class="btn sec" style="width:100%;margin-top:10px" data-act="close">닫기</button>`, m);
}
function armyEdit() {
  const so = ui.asort || 'pow', key = m => so === 'pow' ? power(m) : stats(m)[so];
  const list = [...S.mons].sort((a, b) => key(b) - key(a)), mx = statMax(list), T = teamSum(armyMons());
  const nk = ui.node ?? (typeof nextNode === 'function' ? nextNode() : 0), tgt = NODES[nk], pr = PROF[tgt.t.pr || 'bal'];
  const am = armyMons(), picked = Array.from({ length: slots() }, (_, i) => { const m = am[i];
    return m ? `<button class="slot on" data-act="toggle" data-id="${m.id}"><img src="${thumb(m)}" alt=""><b>${m.w}</b><i>✕</i></button>` : `<div class="slot"><span>＋</span><small>빈 자리</small></div>`; }).join('');
  openModal(`<h3>군대 편성 (${S.army.length}/${slots()})</h3>
  <div class="picked"><div class="pkh">출전할 몬스터 <small>누르면 빠져요</small></div><div class="pkrow">${picked}</div></div>
  <div class="card tip">다음 상대 <b>${tgt.t.n}</b> · <span class="ptag">${pr.n}</span><div class="dim">${pr.tip}</div></div>
  <div class="teamsum">${STATS.map(([k, n, ic]) => `<span class="${k}"><small>${ic} ${n}</small><b>${T[k]}</b></span>`).join('')}</div>
  <div class="tabs sorts">${[['pow', '전투력'], ...STATS.map(x => [x[0], x[1]])].map(([k, n]) => `<button class="${so === k ? 'on' : ''}" data-act="asort" data-v="${k}">${n}</button>`).join('')}</div>
  <div class="grid">${list.map(m => card(m, `data-act="toggle" data-id="${m.id}"`, statBars(m, mx))).join('')}</div><button class="btn" style="width:100%;margin-top:10px" data-act="close">완료</button>`);
}

/* ---------- 화면 ---------- */
/* 탭 아이콘 (홀로그램 테마: 왕관 · 알 생물 · 부화기 · 책 · 칼) */
const ICO = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const TABS = [['home', ICO('M3 8l4 4 5-7 5 7 4-4-2 11H5zM5 19h14'), '왕국'],
  ['mons', ICO('M12 3c4 0 7 6 7 11a7 7 0 0 1-14 0c0-5 3-11 7-11zM9.5 13h.01M14.5 13h.01M10 16.5q2 1.2 4 0'), '몬스터'],
  ['lab', ICO('M4 21h16M6 21v-3h12v3M6 18a6 6 0 0 1 12 0M12 9.5c1.8 0 3 2.3 3 4.5s-1.2 3-3 3-3-.8-3-3 1.2-4.5 3-4.5zM12 3v2M7 5l1 1.5M17 5l-1 1.5'), '연구실'],
  ['dex', ICO('M4 19V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2 2 2 0 0 0 2 2h13M9 8h6'), '도감'],
  ['war', ICO('M14.5 17.5L3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M9.5 14.5L5 19M14.5 6.5L18 3h3v3l-3.5 3.5'), '전투']];
function renderHead() { $('#head').innerHTML = `<div class="res"><span class="pill gold">${ICO('M12 4a8 8 0 1 0 0 16 8 8 0 1 0 0-16M12 8v8M9.5 10h5')}${Math.floor(S.gold)}</span><span class="pill pow">${ICO(TABS[4][1].match(/d="([^"]+)/)[1])}${armyPower()}</span></div><b class="logo">워드몬 킹덤</b>`; }
function renderNav() { $('#nav').innerHTML = TABS.map(t => `<button class="${ui.tab === t[0] ? 'on' : ''}" data-act="tab" data-v="${t[0]}"><b>${t[1]}</b>${t[2]}${t[0] === 'lab' && S.eggs.length ? `<i class="nb">${S.eggs.length}</i>` : ''}</button>`).join('');
  if (ui.tab === 'lab') document.querySelectorAll('.labbub').forEach(e => e.remove()); }
function render() {
  renderHead(); renderNav(); $('#view').innerHTML = VIEWS[ui.tab](); tickBars();
  try {
    if (ui.tab === 'home') {
      const am = armyMons(), list = am.length ? am : [...S.mons].sort((a, b) => power(b) - power(a)).slice(0, 3);
      stage.home(list, $('#win'), $('#view'), id => showMon(id));
    } else if (ui.siege) { siegeHud(); stage.map($('#sgwin'), $('#siege'), { ...mapData(), mode: ui.sgv || 'follow' }, pickNode); }
    else stage.off();
  } catch (e) { console.warn(e); }
}
function commit(r = true) { save(); renderHead(); if (r) render(); }
const fmt = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

const VIEWS = {
  home() {
    const c = clearedCount(), t = TITLES.filter(x => x[0] <= c).pop()[1], own = ['v', 'n', 'a', 'd'].reduce((s, p) => s + W[p].filter(w => S.owned[p + ':' + w[0]]).length, 0);
    return `<div class="window" id="win"></div>
    ${quickBar()}
    <div class="card titlecard"><div class="tlab">칭호</div><div class="ttl">${t}</div>
    <div class="tstats"><span class="s1"><small>정복한 부대</small><b>${c}<i>/9</i></b></span><span class="s2"><small>단어</small><b>${own}<i>/${TOTAL}</i></b></span><span class="s3"><small>합체</small><b>${Object.keys(S.phr).length}<i>/${COLLOC.length}</i></b></span></div></div>
    <div class="card dim">🪙 골드는 새 몬스터 부화·합체·전투 승리·전치사 줍기로 얻어요</div>
    <div style="margin-top:24px;text-align:center"><button class="btn sec sm" data-act="reset">🔄 튜토리얼부터 다시 하기</button><div class="dim" style="font-size:12px;margin-top:4px">저장된 몬스터·골드가 모두 지워지고 처음부터 배워요</div></div>`;
  },
  mons() {
    const grp = {}; for (const m of S.mons) { const k = keyOf(m); (grp[k] = grp[k] || []).push(m); }
    const list = Object.values(grp).map(g => g.sort((a, b) => power(b) - power(a))).sort((a, b) => power(b[0]) - power(a[0]));
    return `<div class="row sp"><h2>내 몬스터 ${S.mons.length}/${monCap()}</h2><span class="dim">같은 품사 ${MERGE_N}마리 → 진화</span></div>` + (list.length ? `<div class="grid">${list.map(g => card(g[0], `data-act="mon" data-id="${g[0].id}"${g.length > 1 ? ` data-n="${g.length}"` : ''}`)).join('')}</div>` : '<div class="card dim">아직 몬스터가 없어요. 🥚 알을 부화시켜 보세요!</div>');
  },
  lab() {
    const now = Date.now();
    /* 부화 캡슐: 알이 유리관 속 배양액에 떠 있고, 배양액이 차오르면 부화 */
    const pods = Array.from({ length: MAXEGG }, (_, i) => {
      const e = S.eggs[i];
      if (!e) return `<button class="pod empty" data-act="buyegg"><div class="cap"><i class="led"></i></div><div class="tube"><div class="plus">＋</div><small>빈 캡슐</small></div><div class="base"><span class="lcd">-- : --</span><span class="pno">#${i + 1}</span></div></button>`;
      const left = (e.end - now) / 1000, ready = left <= 0, L = e.kind === 'l' ? e.letter.toUpperCase() : POS[e.pos].n[0];
      return `<div class="pod${ready ? ' ready' : ''}"><div class="cap"><i class="led"></i></div><div class="tube">
        <div class="liq" data-start="${e.end - e.dur}" data-end="${e.end}" data-h="1"><span></span><span></span><span></span></div>
        <div class="pegg"><b>${L}</b></div></div>
        <div class="base"><span class="lcd" data-left="${e.end}">${ready ? 'READY' : fmt(left)}</span><span class="pno">#${i + 1} · ${e.kind === 'l' ? L + ' 알' : POS[e.pos].n + '몬'}</span>
        <button class="btn sm ${ready ? '' : 'off'}" data-act="hatch" data-id="${e.id}">부화</button></div></div>`;
    }).join('');
    const eggs = `<div class="labpanel"><div class="labtop"><b>🧪 부화 연구실</b><span class="lights"><i></i><i></i><i></i></span><span class="lcd">캡슐 ${S.eggs.length}/${MAXEGG}</span></div>
      <div class="pods">${pods}</div>
      <button class="btn eggbtn" data-act="buyegg">＋ 새 알 넣기 (🪙${EGG_COST})</button></div>`;
    const br = ['v', 'n', 'a'].map(p => { const n = posGroup(p).length, ok = n >= MERGE_N;
      return `<div class="card row sp evo"><div style="flex:1"><b><span class="chip" style="--c:${POS[p].c}">${POS[p].n}몬</span> ${n}/${MERGE_N} → <span class="chip" style="--c:${POS[NEXT[p]].c}">${POS[NEXT[p]].n}몬</span></b>
        <div class="bar" style="margin:6px 0 2px"><i style="width:${Math.min(100, n / MERGE_N * 100)}%"></i></div><div class="dim">${ok ? '진화할 수 있어요! (출전 안 한 약한 몬스터부터 써요)' : `${MERGE_N - n}마리 더 모으면 진화`}</div></div>
        <button class="btn sm ${ok ? '' : 'off'}" data-act="merge" data-p="${p}">✨ 진화</button></div>`; }).join('');
    const items = PREPS.map(p => `<span class="chip" style="--c:${(S.items[p[0]] || 0) ? 'var(--p)' : '#555'}">${p[0]} ×${S.items[p[0]] || 0}</span>`).join(' ');
    const fs = COLLOC.map((c, i) => ({ c, i, st: fuseStatus(c) }));
    const ready = fs.filter(x => x.st.ready), near = fs.filter(x => !x.st.ready && !x.st.done && x.st.half && x.st.A.ok !== x.st.B.ok).slice(0, 8), hidden = fs.filter(x => !x.st.done).length - ready.length - near.length;
    const line = x => { const [a, b] = x.c; return `<b>${a}</b> + <b>${b}</b>`; };
    return `${eggs}
    <h2>🧬 진화 합체</h2><div class="dim" style="margin-bottom:8px">같은 품사 몬스터 아무거나 ${MERGE_N}마리 → 다음 품사의 <b>새 단어</b> 몬스터 1마리 (동사 → 명사 → 형용사 → 부사). 도감 기록은 그대로 남아요.</div>${br || '<div class="card dim">알을 뽑아서 같은 몬스터를 모아 보세요</div>'}
    <h2>✦ 단어 합체</h2><div class="card"><div class="dim" style="margin-bottom:6px">보유 전치사 (전치사 줍기·전투에서 얻고, 합체하면 1개씩 없어져요)</div>${items}</div>
    <div class="dim" style="margin-bottom:8px">어울리는 조합만 합체돼요. 🪙${FUSE_COST} 필요. 합체하면 재료 몬스터는 사라지고 더 강한 표현 몬스터 1마리가 돼요. 같은 합체를 여러 번 할 수도 있어요.</div>
    ${ready.map(x => `<div class="card"><div class="row sp"><div><div>${line(x)}</div><div style="font-size:17px;font-weight:900;color:var(--gold)">${x.c[2]}</div><div class="dim">${x.c[3]}${x.st.done ? '' : ' · <b style="color:var(--gold)">첫 합체!</b>'}</div></div><button class="btn" data-act="fuse" data-i="${x.i}">합체!</button></div></div>`).join('') || '<div class="card dim">지금 합체할 수 있는 조합이 없어요. 몬스터를 더 모아 보세요.</div>'}
    ${near.map(x => { const miss = x.st.A.ok ? x.st.B : x.st.A, have = x.st.A.ok ? x.st.A : x.st.B; return `<div class="card fuse lock"><div class="f">${line(x)}<div class="dim">${have.sp}은(는) 있어요! <b>${miss.sp}</b>(${miss.item ? '전치사 아이템' : POS[LOOK[miss.sp].pos].n}) 필요</div></div></div>`; }).join('')}
    ${x_hidden(hidden)}`;
  },
  dex() {
    const tabs = ['v', 'n', 'a', 'd', 'p'];
    const cnt = p => p === 'p' ? Object.keys(S.phr).length : W[p].filter(w => S.owned[p + ':' + w[0]]).length;
    const tot = p => p === 'p' ? COLLOC.length : W[p].length;
    const ownAll = ['v', 'n', 'a', 'd'].reduce((s, p) => s + cnt(p), 0), avail = Math.floor(ownAll / 15) - S.claimed;
    let body;
    if (ui.dex === 'p') {
      body = COLLOC.map(c => S.phr[c[2]] ? `<div class="card"><b style="color:var(--gold)">${c[2]}</b> <span class="dim">${c[3]}</span><div class="dim">${c[4]} — ${c[5]}</div></div>` : `<div class="card dim">??? <span style="opacity:.6">(${c[0][0]}… + ${c[1][0]}…)</span></div>`).join('');
    } else {
      body = '<div class="grid">' + W[ui.dex].map(w => {
        const k = ui.dex + ':' + w[0];
        if (S.owned[k]) { const m = { pos: ui.dex, w: w[0], ko: w[1], rar: S.best[k] || 0, g: {}, id: 0 }; return `<div class="mon r${m.rar} pos-${m.pos}">${th(m)}<div class="w">${w[0]}</div><div class="k">${w[1]}</div></div>`; }
        return `<div class="mon" style="opacity:.55"><div style="font-size:34px;height:72px;line-height:72px;color:var(--dim)">?</div><div class="w">${w[0][0].toUpperCase()}…</div><div class="k">${w[0].length}글자</div></div>`;
      }).join('') + '</div>';
    }
    return `<div class="card row sp"><div><b>📖 단어 도감</b> <span class="dim">${ownAll}/${TOTAL}</span><div class="dim">15개 모일 때마다 보상 🪙500</div></div><button class="btn sm ${avail > 0 ? '' : 'off'}" data-act="claim">보상 받기${avail > 0 ? ' ×' + avail : ''}</button></div>
    <div class="tabs">${tabs.map(p => `<button class="${ui.dex === p ? 'on' : ''}" data-act="dex" data-v="${p}">${POS[p].n}<br><small>${cnt(p)}/${tot(p)}</small></button>`).join('')}</div>${body}`;
  },
  war() {
    const am = armyMons(), done = NODES.filter(n => nodeDone(n.k)).length;
    return `<div class="card row sp warbar"><div><b>⚔️ ${armyPower()}</b> <span class="dim">내 군대 ${am.length}/${slots()}</span><div class="armyrow">${am.map(m => `<img src="${thumb3d(m)}" alt="${m.w}" data-act="mon" data-id="${m.id}">`).join('') || '<span class="dim">편성 버튼으로 몬스터를 골라요</span>'}</div></div><button class="btn sm" data-act="armyedit">편성</button></div>
    <div class="card siegecard"><div class="row sp"><b>🏰 성 함락 ${done}/${NODES.length}방</b><span class="dim">다음: ${NODES[nextNode()].t.n}</span></div>
      <div class="cmwrap">${castleSVG('pickroom')}</div>
      <div class="dim" style="margin:6px 0 8px">1층 → 2층 → 3층 순서로 방을 하나씩 함락해요. 층 끝 계단으로 올라가요.</div>
      <button class="btn" style="width:100%;font-size:18px;padding:14px" data-act="siege">🏰 성으로 들어가기</button></div>
    <div style="margin-top:10px">${quickBar()}</div>`;
  }
};
const x_hidden = n => n > 0 ? `<div class="dim" style="text-align:center;margin:8px 0">🔍 아직 모르는 조합이 ${n}개 더 있어요</div>` : '';

/* ---------- 이벤트 ---------- */
const ACT = {
  tab: d => { ui.tab = d.v; render(); $('#view').scrollTop = 0; },
  dex: d => { ui.dex = d.v; render(); },
  close: () => { closeModal(); render(); },
  mon: d => showMon(d.id),
  army: d => { const i = S.army.indexOf(+d.id); if (i >= 0) S.army.splice(i, 1); else if (S.army.length < slots()) S.army.push(+d.id); else return toast('편성 칸이 가득 찼어요'); commit(false); showMon(+d.id); },
  armyedit: () => armyEdit(),
  asort: d => { ui.asort = d.v; const sc = $('#modal .sheet')?.scrollTop || 0; armyEdit(); const sh = $('#modal .sheet'); if (sh) sh.scrollTop = sc; },
  toggle: d => { const i = S.army.indexOf(+d.id); if (i >= 0) S.army.splice(i, 1); else if (S.army.length < slots()) S.army.push(+d.id); else toast('편성 칸이 가득 찼어요'); commit(false); armyEdit(); },
  buyegg: () => buyEgg(),
  mg: () => miniGame(),
  mgplay: d => playMini(d.m),
  cg: () => collocGame(),
  hatch: d => hatch(d.id),
  merge: d => merge(d.p),
  fuse: d => fuse(+d.i),
  gonode: d => { pickNode(+d.k); },
  siege: d => { ui.siege = true; ui.sgv = 'follow'; if (d && d.k != null) ui.node = +d.k; render(); },
  sgexit: () => { ui.siege = false; render(); },
  sgview: () => { ui.sgv = ui.sgv === 'over' ? 'follow' : 'over'; render(); },
  pickroom: d => { if (ui.siege) pickNode(+d.k); else { ui.node = +d.k; render(); } },
  sortie: async d => {
    const k = +d.a * 3 + +d.i; if (ui.walking) return;
    if ((S.at ?? -1) !== k) { ui.walking = true; const sb = $('#sgbot'); if (sb) sb.style.opacity = .4; try { await stage.mapWalk(k); } catch (e) {} ui.walking = false; S.at = k; save(); if (sb) { sb.style.opacity = ''; sb.innerHTML = siegeBot(k); } }
    sortieModal(+d.a, +d.i);
  },
  go: d => battle(+d.a, +d.i),
  claim: () => { const own = ['v', 'n', 'a', 'd'].reduce((s, p) => s + W[p].filter(w => S.owned[p + ':' + w[0]]).length, 0); const av = Math.floor(own / 15) - S.claimed; if (av <= 0) return; S.claimed += av; S.gold += 500 * av; commit(); toast(`🪙 ${500 * av} 획득!`); },
  reset: () => { if (confirm('저장된 몬스터·골드를 모두 지우고 튜토리얼부터 다시 시작할까요?')) { try { localStorage.removeItem(KEY); } catch (e) {} S = fresh(); ui.tab = 'home'; ui.node = null; closeModal(); const b = $('#battle'); if (b) b.hidden = true; commit(); scrollTo(0, 0); } }
};
document.addEventListener('click', e => {
  if (e.target.id === 'modal') return ACT.close();
  const b = e.target.closest('[data-act]'); if (b && ACT[b.dataset.act]) ACT[b.dataset.act](b.dataset);
});

/* ---------- 따라 하기 튜토리얼 ---------- */
const phraseId = () => { const m = S.mons.find(x => x.phrase); return m ? m.id : 0; };
const navSel = v => () => `#nav [data-v="${v}"]`;
const closeSel = () => '#modal [data-act="close"]';
const modalHidden = () => $('#modal').hidden;
const TUT = [
  { t: '👑 워드몬 킹덤에 온 걸 환영해요!\n영어 단어 몬스터 ‘워드몬’을 부화시키고 합체시켜 군대를 키워요. 그 군대로 왕국을 하나씩 점령해 나가는 게임이에요.', sel: () => null, next: true, center: true },
  { t: '이제 부화를 위해 알을 뽑아 보자! 🥚 알 뽑기 버튼을 눌러요.', sel: () => '#view [data-act="buyegg"]', done: () => S.eggs.length > 0 || S.mons.length > 0, home: true },
  { t: '알을 뽑았어요! 알은 연구실에서 부화해요. 연구실로 가요!', sel: navSel('lab'), done: () => ui.tab === 'lab' },
  { t: '알이 다 자라면 부화 버튼을 눌러 알을 깨워요!', sel: () => '[data-act="hatch"]', done: () => S.mons.length > 0 },
  { t: '첫 몬스터 탄생! 동사몬은 육지 동물이에요. 배에 붙은 철자를 확인하고 닫아요.', sel: closeSel, done: modalHidden },
  { t: '뽑은 몬스터는 도감에 등록돼요. 도감 탭에서 확인해요! 📖', sel: navSel('dex'), done: () => ui.tab === 'dex', after: () => { if (ui.dex !== 'v') { ui.dex = 'v'; render(); } } },
  { t: '방금 얻은 make가 도감에 들어왔어요! 단어를 모을수록 도감이 채워지고, 15개마다 보상을 받아요.', sel: () => '#view .mon:not([style])', next: true, scroll: true },
  { t: '알에서는 늘 처음 보는 새 단어가 나와요! 가끔 명사·형용사·부사도 바로 나와요. 같은 품사 몬스터 아무거나 5마리를 모으면 다음 품사 새 몬스터로 진화해요! (동사 → 명사 → 형용사 → 부사)', sel: () => null, next: true, center: true,
    after: () => { if (!S.mons.some(m => m.w === 'decision')) mkMon('n', 'decision', 0); commit(false); toast('선물로 decision(결정)이 합류했어요!'); } },
  { t: '어울리는 단어끼리도 합체할 수 있어요. 선물 받은 decision과 합체하러 연구실로!', sel: navSel('lab'), done: () => ui.tab === 'lab' },
  { t: 'make + decision = make a decision (결정을 내리다). 합체!', sel: () => '[data-act="fuse"]', done: () => Object.keys(S.phr).length > 0 },
  { t: '합체 성공! 두 몬스터가 더 강한 한 마리가 됐어요. 닫아요', sel: closeSel, done: modalHidden },
  { t: '이제 싸워요. 전투 탭으로!', sel: navSel('war'), done: () => ui.tab === 'war' },
  { t: '군대를 편성해요', sel: () => '[data-act="armyedit"]', done: () => !modalHidden() },
  { t: '방금 합체한 몬스터를 골라요', sel: () => `#modal [data-act="toggle"][data-id="${phraseId()}"]`, done: () => S.army.length > 0 },
  { t: '완료를 눌러요', sel: closeSel, done: modalHidden },
  { t: '🏰 성으로 들어가요! 대장 바로 뒤에서 따라가며 방을 하나씩 함락해요.', sel: () => '#view [data-act="siege"]', done: () => !!ui.siege },
  { t: '👣 길을 따라 첫 방으로 걸어가서 싸워요!', sel: () => '#sghud [data-act="sortie"]', done: () => !modalHidden() },
  { t: '출전!', sel: () => '#modal [data-act="go"]', done: () => !$('#battle').hidden },
  { t: '👑 대장을 끌어서 움직여요. 💊 빨간 캡슐을 먹으면 내 보호막 ON! 적의 빨간 보호막이 꺼졌을 때 다가가 공격하고, 내 보호막이 꺼지면 빠져요. 병사들은 대장을 따라와요.', sel: () => null, done: () => !!$('#bclose') },
  { t: '승리! 돌아가요', sel: () => '#bclose', done: () => $('#battle').hidden }
];
const tutOn = () => S && S.tut != null && S.tut >= 0;
function finishTut() {
  S.tut = -1; S.gold += 200; commit(false); $('#tut').hidden = true;
  openModal(`<h3 class="big">🎉 튜토리얼 끝!</h3><div class="card" style="text-align:center">이제 자유롭게 키워 보세요.<br>알을 더 뽑고, 같은 몬스터 5마리를 모아 합체하고, 단어 합체로 강해져서 영토를 넓혀요!<br><b>🪙 200 선물!</b></div><button class="btn" style="width:100%" data-act="close">시작하기</button>`);
}
function tutLoop() {
  requestAnimationFrame(tutLoop);
  const box = $('#tut'); if (!tutOn()) { box.hidden = true; return; }
  const st = TUT[S.tut]; if (!st) return finishTut();
  if (st.home && ui.tab !== 'home' && !S.eggs.length) { ui.tab = 'home'; render(); }
  if (st.next ? ui.tutNext : st.done()) { ui.tutNext = false; if (st.after) st.after(); S.tut++; save(); if (S.tut >= TUT.length) finishTut(); return; }
  box.hidden = false;
  const sel = st.sel(), el = sel ? document.querySelector(sel) : null, spot = $('#tutspot'), hand = $('#tuthand'), bub = $('#tutbub');
  $('#tuttext').textContent = st.t; $('#tutstep').textContent = (S.tut + 1) + ' / ' + TUT.length; $('#tutnext').hidden = !st.next; bub.classList.toggle('center', !!st.center); box.classList.toggle('dim', !!st.center);
  if (el && st.scroll && ui.tutScrolled !== S.tut) { ui.tutScrolled = S.tut; el.scrollIntoView({ block: 'center' }); }
  if (el) {
    const r = el.getBoundingClientRect(); spot.style.display = 'block';
    spot.style.cssText += `;left:${r.left - 5}px;top:${r.top - 5}px;width:${r.width + 10}px;height:${r.height + 10}px`;
    hand.style.display = 'block'; hand.style.left = (r.left + r.width / 2 - 14) + 'px'; hand.style.top = (r.bottom - 6) + 'px';
    const low = r.top > innerHeight * .5; bub.style.top = low ? '84px' : 'auto'; bub.style.bottom = low ? 'auto' : '90px';
  } else { spot.style.display = 'none'; hand.style.display = 'none'; bub.style.top = 'auto'; bub.style.bottom = '90px'; }
}
document.addEventListener('click', e => {
  if (!tutOn()) return;
  if (e.target.closest('#tutskip') || e.target.closest('#skip')) return;
  if (e.target.closest('#tutnext')) { ui.tutNext = true; return; }
  const st = TUT[S.tut], sel = st && st.sel(), tgt = sel ? document.querySelector(sel) : null;
  if (tgt && tgt.contains(e.target)) return;
  e.stopPropagation(); e.preventDefault();
}, true);
$('#tutskip').addEventListener('click', () => { S.tut = -1; save(); $('#tut').hidden = true; });


/* ---------- 미니게임: 전치사 줍기 ---------- */
/* 첫 화면 위쪽: 한눈에 보이는 동글동글 놀이 버튼 3개 */
function quickBar() {
  const now = Date.now(), ml = (S.mgNext || 0) - now, cl = (S.cgNext || 0) - now, none = !cgTargets().length;
  const b = (act, ic, name, sub, off, cls, left, until) => `<button class="qb ${cls}${off ? ' off' : ''}" data-act="${act}"><span class="qi"><em>${ic}</em></span><b>${name}</b><small>${left > 0 ? `⏳ <span data-left="${until}">${fmt(left / 1000)}</span>` : sub}</small></button>`;
  return `<div class="qbar">${b('buyegg', '🥚', '알 뽑기', `🪙${EGG_COST}`, false, 'q1', 0)}${b('mg', '🫧', '전치사 줍기', '사격·리듬·버블', ml > 0, 'q2', ml, S.mgNext)}${b('cg', '🔗', '콜로케이션', none ? '짝 단어 없음' : '짝 찾기', cl > 0 || none, 'q3', cl, S.cgNext)}</div>`;
}
function mgBtn() {
  const left = (S.mgNext || 0) - Date.now();
  return `<button class="btn mgbtn${left > 0 ? ' off' : ''}" data-act="mg">🫧 전치사 줍기 <small>${left > 0 ? `<span data-left="${S.mgNext}">${fmt(left / 1000)}</span> 뒤에 다시` : '사격 · 리듬 · 버블 중 골라서! 아이템 + 골드'}</small></button>`;
}
function miniGame() {
  if ((S.mgNext || 0) > Date.now()) return toast('조금 쉬었다가 다시 할 수 있어요');
  openModal(`<h3>🫧 전치사 미니게임</h3><div class="dim" style="margin-bottom:10px">하나를 골라요. 주운 전치사는 연구실 합체에 쓰여요.</div>
    ${Object.entries(MODES).map(([k, m]) => `<button class="card mgpick" data-act="mgplay" data-m="${k}"><b>${m.n}</b><span>${m.d}</span></button>`).join('')}
    <button class="btn sec" style="width:100%" data-act="close">닫기</button>`);
}
async function playMini(mode) {
  const M = MODES[mode]; if (!M || (S.mgNext || 0) > Date.now()) return; closeModal();
  const box = document.createElement('div'); box.id = 'mg';
  box.innerHTML = `<div class="mgtop"><b>${M.n}</b><span id="mga"></span><span id="mgb"></span><span id="mgc" class="mgcombo"></span><button class="btn sm sec" id="mgx">그만</button></div>
    <div id="mgf"><div class="mghelp"><div>${M.help.replace(/\n/g, '<br><small>').replace(/<small>/g, '</small><small>')}</div><button class="btn" id="mggo">시작!</button></div></div>`;
  document.body.appendChild(box);
  const words = { preps: PREPS.map(p => p[0]), others: ['v', 'n', 'a', 'd'].flatMap(p => W[p].map(w => w[0])).filter(w => w.length <= 7 && !PREPS.some(p => p[0] === w)) };
  const hud = { set: (a, b, c) => { box.querySelector('#mga').textContent = a; box.querySelector('#mgb').textContent = b; box.querySelector('#mgc').textContent = c; }, stop: null };
  let quit = false; box.querySelector('#mgx').onclick = () => { if (hud.stop) hud.stop(); else { quit = true; box.remove(); } };
  await new Promise(res => box.querySelector('#mggo').onclick = res); if (quit) return;
  box.querySelector('.mghelp').remove();
  const R = await M.run(box.querySelector('#mgf'), hud, words);
  box.remove(); S.mgNext = Date.now() + MG_COOL;
  for (const k in R.got) S.items[k] = (S.items[k] || 0) + R.got[k];
  const gold = Math.round(R.gold) + (R.n >= 10 ? 50 : 0); S.gold += gold; commit();
  openModal(`<h3 class="big">${M.n} 끝!</h3><div class="card" style="text-align:center"><div style="font-size:30px;font-weight:900">전치사 ${R.n}개</div>
    ${R.n ? `<div style="margin:8px 0">${Object.keys(R.got).map(k => `<span class="chip" style="--c:var(--p)">${k} ×${R.got[k]}</span>`).join(' ')}</div>` : '<div class="dim">다음엔 더 많이 모아 봐요!</div>'}
    <div>🪙 +${gold}${R.n >= 10 ? ' <small class="dim">(10개 이상 보너스 50 포함)</small>' : ''}</div>${R.note ? `<div class="dim" style="margin-top:4px">${R.note}</div>` : ''}<div class="dim" style="margin-top:6px">주운 전치사는 연구실에서 합체에 써요</div></div>
    <button class="btn" style="width:100%" data-act="close">좋아요</button>`);
}

/* ---------- 미니게임: 콜로케이션 찾기 ---------- */
// 내 몬스터 단어와 어울리는 단어를 모두 찾으면 그 단어 몬스터들을 받는다
const partnersOf = w => COLLOC.filter(c => c[0] === w || c[1] === w).map(c => ({ w: c[0] === w ? c[1] : c[0], c }));
const cgTargets = () => [...new Set(S.mons.filter(m => !m.phrase).map(m => m.w))].filter(w => partnersOf(w).length);
function cgBtn() {
  const left = (S.cgNext || 0) - Date.now(), none = !cgTargets().length;
  return `<button class="btn mgbtn cgbtn${left > 0 || none ? ' off' : ''}" data-act="cg">🔗 콜로케이션 찾기 <small>${left > 0 ? `<span data-left="${S.cgNext}">${fmt(left / 1000)}</span> 뒤에 다시` : none ? '어울리는 단어가 있는 몬스터가 필요해요' : '내 몬스터와 어울리는 단어를 모두 찾으면 그 몬스터를 받아요'}</small></button>`;
}
function collocGame() {
  if ((S.cgNext || 0) > Date.now()) return toast('조금 쉬었다가 다시 할 수 있어요');
  const targets = cgTargets(); if (!targets.length) return toast('어울리는 단어가 있는 몬스터가 아직 없어요');
  const order = [...targets].sort(() => Math.random() - .5).slice(0, CG_ROUNDS), got = [], items = {};
  let round = 0, alive = true;
  const box = document.createElement('div'); box.id = 'mg'; box.className = 'cg'; document.body.appendChild(box);
  const finish = () => { if (!alive) return; alive = false; box.remove(); S.cgNext = Date.now() + CG_COOL;
    const ms = got.map(g => mkMon(LOOK[g.w].pos, g.w, 0)); for (const k in items) S.items[k] = (S.items[k] || 0) + items[k]; commit();
    openModal(`<h3 class="big">🔗 콜로케이션 찾기 끝!</h3><div class="card" style="text-align:center">${ms.length || Object.keys(items).length ? `<div style="margin-bottom:8px">새로 받은 몬스터</div><div class="grid">${ms.map(m => card(m)).join('')}</div>${Object.keys(items).map(k => `<span class="chip" style="--c:var(--p)">전치사 ${k} ×${items[k]}</span>`).join(' ')}` : '<div class="dim">이번엔 받은 몬스터가 없어요. 다음엔 꼭 다 찾아봐요!</div>'}</div>
      <button class="btn" style="width:100%" data-act="close">좋아요</button>`); };
  const play = () => {
    if (round >= order.length) return finish();
    const w = order[round], L = LOOK[w], ps = partnersOf(w), ans = new Set(ps.map(p => p.w));
    const pool = ['v', 'n', 'a', 'd'].flatMap(p => W[p].map(x => x[0])).concat(PREPS.map(x => x[0])).filter(x => !ans.has(x) && x !== w);
    const ansShow = [...ans].sort(() => Math.random() - .5).slice(0, 6), wrongN = Math.max(3, 8 - ansShow.length);
    const opts = [...ansShow, ...pool.sort(() => Math.random() - .5).slice(0, wrongN)].sort(() => Math.random() - .5);
    let hearts = CG_HEARTS, found = new Set();
    box.innerHTML = `<div class="mgtop"><b>🔗 콜로케이션 찾기 ${round + 1}/${order.length}</b><span id="cgh">${'❤️'.repeat(hearts)}</span><button class="btn sm sec" id="mgx">그만</button></div>
      <div class="cgbody"><div class="cgt"><img class="th" src="${thumb({ pos: L.pos, w, rar: 0 })}" style="width:120px;height:120px"><div class="cgw">${w}</div><div class="dim">${L.ko} · ${POS[L.pos].n}</div></div>
      <div class="cgq"><b>${w}</b>와(과) 함께 쓰는 단어를 <b>모두</b> 찾아요! <small>(${ansShow.length}개)</small></div>
      <div class="cgopts">${opts.map(o => `<button class="cgo" data-w="${o}">${o}</button>`).join('')}</div><div class="cgmsg" id="cgmsg"></div></div>`;
    box.querySelector('#mgx').onclick = finish;
    box.querySelectorAll('.cgo').forEach(b => b.onclick = () => {
      if (!alive || b.disabled) return; const o = b.dataset.w; b.disabled = true;
      if (ans.has(o)) { found.add(o); const c = ps.find(p => p.w === o).c; b.classList.add('ok'); b.innerHTML = `${o}<small>${c[2]}</small>`;
        if (ansShow.every(x => found.has(x))) { ansShow.forEach(x => { if (LOOK[x].pos === 'i') items[x] = (items[x] || 0) + 1; else got.push({ w: x }); });
          box.querySelector('#cgmsg').innerHTML = `🎉 모두 찾았어요! <b>${ansShow.join(', ')}</b> 몬스터를 받아요`; box.querySelectorAll('.cgo').forEach(x => x.disabled = true); round++; setTimeout(play, 1800); } }
      else { hearts--; b.classList.add('no'); box.querySelector('#cgh').textContent = '❤️'.repeat(hearts) + '🤍'.repeat(CG_HEARTS - hearts);
        if (hearts <= 0) { box.querySelector('#cgmsg').innerHTML = `😢 아쉬워요! 정답: <b>${ansShow.join(', ')}</b>`; box.querySelectorAll('.cgo').forEach(x => { x.disabled = true; if (ans.has(x.dataset.w)) x.classList.add('ok'); }); round++; setTimeout(play, 2200); } }
    });
  };
  play();
}
/* ---------- 시계 ---------- */
function tickBars() {
  const now = Date.now(); let ready = false;
  document.querySelectorAll('[data-end]').forEach(el => { const s = +el.dataset.start, en = +el.dataset.end, v = Math.min(100, (now - s) / (en - s) * 100) + '%'; if (el.dataset.h) el.style.height = v; else el.style.width = v; });
  document.querySelectorAll('[data-left]').forEach(el => { const l = (+el.dataset.left - now) / 1000; if (l > 0) el.textContent = fmt(l); else if (!el.dataset.r) { el.dataset.r = 1; ready = true; if (el.classList.contains('lcd')) el.textContent = 'READY'; } });
  return ready;
}
async function init() {
  load();
  try { await loadAssets(); } catch (e) { console.warn('3D 자원 로드 실패', e); }
  render(); save(); tutLoop();
  setInterval(() => { if (tickBars() && ui.tab === 'lab' && $('#modal').hidden) render(); }, 1000);
  setInterval(save, 5000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
  window.WK = { get S() { return S; }, ACT, ui, render, fuse, hatch, mkMon, COLLOC, simulate, power, stats, TUT, fighter, enemies, ARENAS, genes };
}
init();
})();
