'use strict';
/* 모두의 진도표 – 계산 부분 (화면과 무관). 시험: node test.js
 *
 * 저장은 모두 "항목"으로 한다: items[이름] = { v: 내용, t: 고친 시각 }  (v 가 null 이면 지운 것)
 *   sched            학사일정        sem:0, sem:1   학기 (기간 + 시간표들)
 *   classes          반별 학년       times          교시 시작 시각
 *   ov:날짜          그날만 바꾼 것   lx:수업id      수업 하나만 빼기/넣기 ('off'/'on')
 *   plan:계획id      공통 계획       pd:차시id      차시 자세한 설명
 *   rec:수업id       수업 기록 { text, done, item, title, hold }
 *   lost:수업id      들어갈 자리가 없어진 기록
 * 두 기기 내용을 합칠 때는 항목마다 더 나중에 고친 쪽을 쓴다.
 */
const DOW = ['일', '월', '화', '수', '목', '금', '토'];
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseD = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const clean = s => String(s).replace(/_x000D_/g, '').replace(/\r/g, '').trim();
const byName = (a, b) => a.localeCompare(b, 'ko', { numeric: true });
const clone = x => JSON.parse(JSON.stringify(x));

class Store {
  constructor(items) { this.items = items || {}; }
  get(k) { const x = this.items[k]; return x && x.v != null ? x.v : null; }
  keys(prefix) { return Object.keys(this.items).filter(k => k.startsWith(prefix) && this.items[k].v != null); }
  set(k, v) {
    const old = this.items[k];
    if (v == null && (!old || old.v == null)) return;
    if (old && JSON.stringify(old.v) === JSON.stringify(v)) return;
    // 기기 시계가 늦어도 방금 고친 것이 이기도록
    this.items[k] = { v: v == null ? null : clone(v), t: Math.max(Date.now(), old ? (old.t || 0) + 1 : 0) };
  }
  merge(items) {
    let changed = false;
    for (const k in items) {
      const x = items[k], mine = this.items[k];
      if (!x || (mine && (mine.t || 0) >= (x.t || 0))) continue;
      this.items[k] = x; changed = true;
    }
    return changed;
  }
  // 통째로 바꾸기 (백업 불러오기·되돌리기). 없어진 항목은 지운 것으로 남겨 다른 기기에도 전해지게 함
  replaceAll(items) {
    for (const k in this.items) if (!items[k]) this.set(k, null);
    for (const k in items) this.set(k, items[k].v);
  }
}

/* ---------- 학기 · 시간표 · 반 ---------- */
function getSem(st, i) { return st.get('sem:' + i) || { name: `${i + 1}학기`, start: '', end: '', tts: [] }; }
function ttsOf(st, i) {
  const own = getSem(st, i).tts;
  if (own.length) return [...own].sort((a, b) => (a.from || '').localeCompare(b.from || ''));
  // 이 학기 시간표가 없으면 다른 학기의 마지막 시간표
  const other = [...getSem(st, 1 - i).tts].sort((a, b) => (a.from || '').localeCompare(b.from || ''));
  return other.length ? [{ ...other[other.length - 1], from: '' }] : [];
}
function gridAt(tts, key) {
  let g = null;
  for (const t of tts) if (!t.from || t.from <= key) g = t.grid;
  return g || {};
}
function guessGrade(lab) {
  const m = lab.match(/^([1-6])\d{2}$/) || lab.match(/^([1-6])\s*-/) || lab.match(/^[A-Za-z]+([1-6])$/) || lab.match(/([1-6])\s*학년/);
  return m ? +m[1] : 0;
}
const PALETTE = {
  1: ['#2f6fde', '#1689c9', '#5562d6', '#0f8f9e', '#3d5fa8', '#7a5ad0', '#2563eb', '#0e7490'],
  2: ['#c2410c', '#b45309', '#be185d', '#a16207', '#9a3412', '#db2777', '#ca8a04', '#e11d48'],
  3: ['#2e9e63', '#6b9a1f', '#15803d', '#0d9488', '#4d7c0f', '#047857', '#65a30d', '#059669'],
  0: ['#6b7280', '#7c3aed', '#475569', '#9333ea', '#334155', '#a21caf'],
};
function classesOf(st) {
  const labs = new Set();
  for (const i of [0, 1]) for (const t of getSem(st, i).tts) for (const w in t.grid) for (const p in t.grid[w]) if (t.grid[w][p]) labs.add(t.grid[w][p]);
  const saved = st.get('classes') || {}, used = {}, out = {};
  for (const lab of [...labs].sort(byName)) {
    const grade = saved[lab] ? saved[lab].grade : guessGrade(lab);
    const g = PALETTE[grade] ? grade : 0;
    used[g] = used[g] || 0;
    out[lab] = { id: lab, grade, color: PALETTE[g][used[g]++ % PALETTE[g].length] };
  }
  return out;
}

/* ---------- 수업 일정 만들기 ---------- */
function dayStatus(st, key, wd) {
  const sched = st.get('sched');
  const info = (sched && sched.days[key]) || null;
  const o = st.get('ov:' + key) || {};
  const offFor = grade => {
    if (o.mode === 'off') return o.reason || '수업 없음';
    if (o.mode === 'on') return '';
    if (o.mode === 'grades') return (o.grades || []).includes(grade) ? (o.reason || '수업 없음') : '';
    if (!info) return '';
    return info.offAll || (grade && info.off[grade]) || '';
  };
  const offAll = o.mode === 'off' ? (o.reason || '수업 없음') : !o.mode && info ? info.offAll : '';
  return { info, o, useDow: o.swap || (info && info.swap) || wd, offFor, offAll };
}

const getRec = (st, id) => st.get('rec:' + id) || { text: '', done: false };
function setRec(st, id, patch) {
  const r = Object.assign({}, getRec(st, id), patch);
  for (const k of Object.keys(r)) if (r[k] === '' || r[k] === false || r[k] === undefined) delete r[k];
  // 다 비면 항목을 지움
  st.set('rec:' + id, r.text || r.done || r.hold ? Object.assign({ text: '', done: false }, r) : null);
}

function build(st, i) {
  const sem = getSem(st, i), tts = ttsOf(st, i), classes = classesOf(st);
  const M = { sem, idx: i, classes, days: [], byClass: {}, lessonById: {}, asg: {}, unplaced: {} };
  if (sem.start && sem.end && sem.start <= sem.end && tts.length) {
    const count = {};
    for (let d = parseD(sem.start); ymd(d) <= sem.end; d = addDays(d, 1)) {
      const dow = d.getDay();
      if (dow === 0 || dow === 6) continue;
      const key = ymd(d), s = dayStatus(st, key, dow);
      const day = { key, dow, useDow: s.useDow, holiday: s.offAll || null, partial: [], lessons: [], skipped: [], edited: !!(s.o.mode || s.o.swap) };
      const slots = Object.entries(gridAt(tts, key)[s.useDow] || {}).map(([p, cls]) => ({ p: +p, cls })).filter(x => x.cls).sort((a, b) => a.p - b.p);
      for (const { p, cls } of slots) {
        const id = `${key}_${p}_${cls}`, lx = st.get('lx:' + id);
        let why = s.offFor(classes[cls].grade);
        if (lx === 'off') why = why || '이날만 뺌';
        if (lx === 'on') why = '';
        if (lx) day.edited = true;
        const L = { id, key, p, cls, no: 0 };
        if (why) {
          day.skipped.push({ ...L, why });
          const same = day.partial.find(x => x.reason === why);
          if (same) same.classes.push(cls); else day.partial.push({ reason: why, classes: [cls] });
          continue;
        }
        L.no = count[cls] = (count[cls] || 0) + 1;
        day.lessons.push(L);
        (M.byClass[cls] = M.byClass[cls] || []).push(L);
        M.lessonById[id] = L;
      }
      if (day.lessons.length) day.holiday = null; else if (day.holiday) day.partial = [];
      M.days.push(day);
    }
  }
  M.plans = st.keys('plan:').map(k => ({ id: k.slice(5), ...st.get(k) })).filter(p => p.sem === i)
    .sort((a, b) => (a.made || 0) - (b.made || 0));
  M.planOf = {};
  for (const p of M.plans) for (const c of p.classes) if (!M.planOf[c]) M.planOf[c] = p;
  for (const cls in M.byClass) assign(st, M, cls);
  return M;
}

/* ---------- 공통 계획을 반별 수업에 나눠 넣기 ----------
 * 1) 완료한 수업은 완료할 때의 차시로 고정 (나중에 계획·시간표가 바뀌어도 그대로)
 * 2) 밀기(hold)한 수업은 아무 차시도 쓰지 않음 → 뒤가 한 차시씩 밀림
 * 3) 날짜가 정해진 수업은 그 기간에 먼저. 기간 안에 다 못 하면 바로 다음 수업으로 이어짐
 * 4) 나머지는 차례대로, 다 끝나면 '남는 시간' 내용
 */
function assign(st, M, cls) {
  const plan = M.planOf[cls], list = M.byClass[cls];
  const items = {};
  if (plan) {
    plan.items.forEach(x => items[x.id] = x);
    plan.fixed.forEach(f => f.items.forEach(x => items[x.id] = x));
  }
  const pinned = new Set();
  for (const L of list) { const r = getRec(st, L.id); if (r.done && r.item) pinned.add(r.item); }
  const seq = plan ? plan.items.filter(x => !pinned.has(x.id)) : [];
  const wins = plan ? [...plan.fixed].sort((a, b) => a.from.localeCompare(b.from)).map(f => ({ ...f, left: f.items.filter(x => !pinned.has(x.id)) })) : [];
  for (const L of list) {
    const r = getRec(st, L.id);
    if (r.done) {
      M.asg[L.id] = { kind: 'pin', item: r.item ? items[r.item] || { id: r.item, title: r.title || '' } : null, title: r.item ? '' : r.title || '' };
      continue;
    }
    if (r.hold) { M.asg[L.id] = { kind: 'hold', item: null }; continue; }
    const w = wins.find(f => f.left.length && f.from <= L.key);
    if (w) M.asg[L.id] = { kind: 'fixed', item: w.left.shift() };
    else if (seq.length) M.asg[L.id] = { kind: 'seq', item: seq.shift() };
    else if (plan && plan.after && plan.after.text && (!plan.after.until || L.key <= plan.after.until)) M.asg[L.id] = { kind: 'after', item: null, title: plan.after.text };
    else M.asg[L.id] = { kind: 'free', item: null };
  }
  const left = [...wins.flatMap(f => f.left), ...seq];
  if (left.length) M.unplaced[cls] = left.map(x => x.title);
}

const titleOf = (M, L) => { const a = M.asg[L.id]; return !a ? '' : a.item ? a.item.title : a.title || ''; };
function detailOf(st, M, L) { const a = M.asg[L.id]; return (a && a.item && st.get('pd:' + a.item.id)) || ''; }
function defaultText(st, M, L) {
  const c = titleOf(M, L), d = c ? detailOf(st, M, L) : '';
  return d ? `${c}\n${d}` : c;
}
const shownText = (st, M, L) => getRec(st, L.id).text || defaultText(st, M, L);

function setDone(st, M, L, done) {
  const a = M.asg[L.id] || {};
  if (done) setRec(st, L.id, { done: true, hold: false, item: a.item ? a.item.id : '', title: titleOf(M, L) });
  else setRec(st, L.id, { done: false, item: '', title: '' });
}

/* ---------- 일정이 바뀌어도 적은 내용을 지키기 ----------
 * fn 으로 설정·계획을 바꾸고, 바뀌기 전후의 수업을 견주어 직접 적은 내용을 옮긴다.
 *  - 완료한 기록: 날짜에 붙어 있음. 같은 날 교시만 바뀌었으면 따라감
 *  - 아직 안 한 수업에 적은 내용: 공통 차시가 있으면 그 차시를 따라가고, 없으면 순서대로
 *  - 갈 곳이 없으면 lost 에 보관 (지우지 않음)
 * shift=false (계획 편집) 면 공통 차시가 없는 수업의 내용은 그 자리에 둔다.
 */
function transact(st, fn, shift = true) {
  const movable = (M, L) => { const r = getRec(st, L.id); return !r.done && !r.hold; };
  const before = [0, 1].map(i => build(st, i));
  const snap = before.map(M => {
    const o = {};
    for (const c in M.byClass) o[c] = M.byClass[c].filter(L => movable(M, L)).map(L => {
      const a = M.asg[L.id]; return { L, item: a.item ? a.item.id : null, text: getRec(st, L.id).text || '' };
    });
    return o;
  });
  fn();
  for (const i of [0, 1]) {
    const B = before[i];
    let A = build(st, i);
    if (!B.days.length || !A.days.length || A.sem.start > B.sem.end || A.sem.end < B.sem.start) continue; // 다른 해 학기면 옮기지 않음
    let moved = false;
    for (const id in B.lessonById) {
      const L = B.lessonById[id], r = st.get('rec:' + id);
      if (A.lessonById[id] || !r || !(r.done || r.hold)) continue;
      const to = (A.byClass[L.cls] || []).find(x => x.key === L.key && !B.lessonById[x.id] && !st.get('rec:' + x.id));
      if (to) { st.set('rec:' + to.id, r); st.set('rec:' + id, null); moved = true; }
    }
    if (moved) A = build(st, i);
    for (const cls in snap[i]) {
      const ents = snap[i][cls];
      if (!A.byClass[cls] || !ents.some(e => e.text)) continue;
      const to = A.byClass[cls].filter(L => movable(A, L));
      const free = to.filter(L => !A.asg[L.id].item), where = {}, toIds = new Set(to.map(L => L.id));
      to.forEach(L => { const x = A.asg[L.id].item; if (x) where[x.id] = L.id; });
      const put = {}, rest = [];
      let n = 0;
      for (const e of ents) {
        const nth = e.item ? null : free[n++];
        if (!e.text) continue;
        const target = e.item ? where[e.item] : shift ? nth && nth.id : toIds.has(e.L.id) ? e.L.id : null;
        if (target) (put[target] = put[target] || []).push(e.text); else rest.push(e);
      }
      const lost = [];
      for (const e of rest) {
        if (toIds.has(e.L.id) && (!put[e.L.id] || !shift)) (put[e.L.id] = put[e.L.id] || []).push(e.text);
        else lost.push(e);
      }
      for (const e of ents) if (e.text && !put[e.L.id]) setRec(st, e.L.id, { text: '' });
      const had = new Set(ents.map(e => e.L.id));
      for (const id in put) {
        // 밀기를 취소한 수업에 따로 적어 둔 메모가 있으면 함께 남김
        const own = had.has(id) ? '' : getRec(st, id).text;
        setRec(st, id, { text: [...put[id], own].filter(Boolean).join('\n') });
      }
      for (const e of lost) st.set('lost:' + e.L.id, { ...e.L, text: e.text });
    }
    // 자리가 다시 생긴 보관 기록은 제자리로
    for (const k of st.keys('lost:')) {
      const x = st.get(k), L = A.lessonById[x.id];
      if (L && movable(A, L) && !getRec(st, L.id).text) { setRec(st, L.id, { text: x.text }); st.set(k, null); }
    }
  }
}

function setHold(st, L, hold) { transact(st, () => setRec(st, L.id, { hold })); }

/* 자리를 잃은 기록 모으기: 보관함 + 지금 일정에 없는 날짜·교시의 기록 */
function lostRecords(st) {
  const Ms = [0, 1].map(i => build(st, i)).filter(M => M.sem.start && M.sem.end);
  const out = st.keys('lost:').map(k => ({ key: k, ...st.get(k) }));
  for (const k of st.keys('rec:')) {
    const id = k.slice(4), r = st.get(k);
    if (!(r.text || r.done)) continue;
    const [date, p, ...c] = id.split('_');
    if (!Ms.some(M => M.sem.start <= date && date <= M.sem.end) || Ms.some(M => M.lessonById[id])) continue;
    out.push({ key: k, id: date + p, cls: c.join('_'), p: +p, date, text: r.text || r.title || '', done: r.done, item: r.item, title: r.title });
  }
  return out.map(x => ({ ...x, date: x.date || x.key && x.id.slice(0, 10) })).sort((a, b) => a.date.localeCompare(b.date) || a.p - b.p);
}

if (typeof module !== 'undefined') module.exports = { Store, build, transact, setHold, setRec, getRec, setDone, titleOf, shownText, defaultText, lostRecords, getSem, ymd, parseD, addDays };
