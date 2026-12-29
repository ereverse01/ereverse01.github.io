// 시간표 알리미 — 시간표 계산 (화면 없음). 개인시간표 앱(work/personal-timetable)의 dayCells와 같은 규칙이라, 그쪽 규칙을 바꾸면 여기도 고칠 것.
(function (root) {
  const DOW = ['일', '월', '화', '수', '목', '금', '토'];
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const parseIso = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (s, n) => { const d = parseIso(s); d.setDate(d.getDate() + n); return iso(d); };
  const dowOf = s => DOW[parseIso(s).getDay()];
  const isWeekend = s => /[토일]/.test(dowOf(s));
  const md = s => { const d = parseIso(s); return (d.getMonth() + 1) + '/' + d.getDate(); };
  const monday = s => addDays(s, -((parseIso(s).getDay() + 6) % 7));
  const school = (s, dir) => { while (isWeekend(s)) s = addDays(s, dir || 1); return s; };
  const names = s => String(s || '').split(/[,\n\/·]+/).map(x => x.trim()).filter(Boolean);

  // st = {data: 3학년 날짜별, g12: 1·2학년 요일별, cal: 특별한 날, chg: 날짜별 교체}
  function autoPlan(st, d) {
    const info = st.data && st.data.dayInfo[d], note = info ? info.note || '' : '';
    const m = note.match(/([월화수목금])요일\s*수업/);
    if (m) return { mode: 'dow', dow: m[1], label: note };
    if (/1\s*[,·.]\s*2\s*학년/.test(note)) return { mode: 'off', label: note };
    if (info) {
      const whole = info.events.find(e => e.periods[0] === 1 && e.periods.length >= Math.min(4, info.maxP));
      if (whole && !/^3\s*학년|진로체험|장행식/.test(whole.text) && /휴업|성탄|신정|수능|공휴|휴일|종업|방학|학력평가|개교기념/.test(whole.text))
        return { mode: 'off', label: whole.text };
    }
    return { mode: 'normal' };
  }
  function day3(st, d) {
    const D = st.data;
    if (!D) return { off: true, label: '' };
    const info = D.dayInfo[d];
    if (!info) {
      const rn = (D.rangeNotes || []).find(r => d >= r.from && d <= r.to);
      return { off: true, label: rn ? '3학년 ' + rn.text.replace(/^3\s*학년\s*/, '') : '' };
    }
    if (info.events.length && Object.entries(st.chg[d] || {}).some(([k, v]) => v.h && k.includes('|c:')))
      return { info: { ...info, events: [], note: [info.note, ...info.events.map(e => e.text)].filter(Boolean).join(' · ') }, off: false, label: '' };
    const whole = info.events.find(e => e.periods[0] === 1 && e.periods.length >= info.maxP);
    return { info, off: !!whole, label: whole ? whole.text : '' };
  }
  function dayCells(st, d) {
    const W = st.g12, pl = W ? (st.cal && st.cal[d]) || autoPlan(st, d) : { mode: 'off' }, s3 = day3(st, d);
    const dw = pl.mode === 'dow' ? pl.dow : dowOf(d);
    const max12 = W && pl.mode !== 'off' ? W.maxP[dw] || 0 : 0, info = s3.info, max3 = info && !s3.off ? info.maxP : 0;
    const evP = new Set(info ? info.events.flatMap(e => e.periods) : []), cells = {};
    if (max12) W.lessons.filter(l => l.dow === dw).forEach(l => { const col = 'a:' + l.col; cells[l.p + '|' + col] = { p: l.p, col, s: l.subject, t: l.teacher }; });
    if (max3) st.data.lessons.filter(l => l.date === d && !l.deleted && !evP.has(l.p)).forEach(l => {
      const col = 'c:' + l.place, k = l.p + '|' + col;
      if (cells[k]) cells[k].t += ', ' + l.teacher; else cells[k] = { p: l.p, col, s: l.sub || '', t: l.teacher };
    });
    Object.values(cells).forEach(c => { c.base = { s: c.s, t: c.t }; });
    Object.entries(st.chg[d] || {}).forEach(([k, v]) => {
      const i = k.indexOf('|'), p = +k.slice(0, i), col = k.slice(i + 1);
      if (!(col[0] === 'a' ? p <= max12 : p <= max3 && !evP.has(p))) return;
      if (v.x) { delete cells[k]; return; }
      if (v.h) { cells[k] = { p, col, s: v.s, t: v.t, base: { s: v.s, t: v.t } }; return; }
      const c = cells[k] || (cells[k] = { p, col, base: null });
      c.s = v.s; c.t = v.t; c.changed = true; c.bo = v.bo || '';
    });
    return { d, pl, s3, cells, off: (!W || pl.mode === 'off') && s3.off };
  }
  function label(st, col) {
    const x = col.slice(2);
    if (col[0] === 'a') return ((st.g12.cols || []).find(c => c.key === x) || {}).label || x;
    if (/도서관|자습/.test(x)) return '도서관 자습감독';
    return /^\d+반$/.test(x) ? '3-' + x.replace('반', '') : x;
  }
  // 한 선생님의 하루: {off, notes:[…], rows:{교시:[{cls, s, mark:'교체'|'보강'|'', out, by}]}, n}
  function myDay(st, name, d) {
    const dc = dayCells(st, d), info = dc.s3.info, notes = [], rows = {};
    if (info && info.note) notes.push(info.note);
    if (dc.pl.mode === 'dow' && !(info && (info.note || '').includes(dc.pl.dow + '요일'))) notes.push('1·2학년 ' + dc.pl.dow + '요일 시간표');
    if (st.g12 && dc.pl.mode === 'off') notes.push(dc.off || /학년/.test(dc.pl.label || '') ? dc.pl.label || '수업 없음' : '1·2학년 ' + (dc.pl.label || '수업 없음'));
    if (dc.s3.off && dc.s3.label && dc.s3.label !== dc.pl.label) notes.push(/학년/.test(dc.s3.label) ? dc.s3.label : '3학년 ' + dc.s3.label);
    if (info && !dc.s3.off) info.events.forEach(e => notes.push('3학년 ' + e.text + ' (' + e.periods[0] + '~' + e.periods[e.periods.length - 1] + '교시)'));
    if (info && (info.excluded || []).includes(name)) notes.push('당일수업제외명단');
    let n = 0;
    Object.values(dc.cells).sort((a, b) => a.p - b.p || a.col.localeCompare(b.col)).forEach(c => {
      const now = names(c.t).includes(name), was = c.changed && c.base && names(c.base.t).includes(name);
      if (now) n++;
      if (now || was) (rows[c.p] = rows[c.p] || []).push({ cls: label(st, c.col), s: c.s || (c.base && c.base.s) || '', mark: c.changed ? (c.bo ? '보강' : '교체') : '', out: !now, by: !now && c.bo ? c.t : '' });
    });
    return { d, off: dc.off, notes: [...new Set(notes.filter(Boolean))], rows, n };
  }
  function teachers(st) {
    const all = new Set([...((st.data || {}).teachers || []), ...((st.g12 || {}).teachers || [])]);
    Object.values(st.chg || {}).forEach(m => Object.values(m).forEach(v => { if (v.h) names(v.t).forEach(t => all.add(t)); }));
    return [...all].sort((a, b) => a.localeCompare(b, 'ko'));
  }
  // 오늘부터 14일 동안의 내 수업 모습 (바뀐 것 찾기용) {날짜: {교시: '1-4 공영A, …'}}
  function snapshot(st, name, from) {
    const out = {};
    for (let i = 0; i < 14; i++) {
      const d = addDays(from, i);
      if (isWeekend(d)) continue;
      const r = out[d] = {};
      Object.entries(myDay(st, name, d).rows).forEach(([p, ls]) => { const t = ls.filter(x => !x.out).map(x => (x.cls + ' ' + x.s).trim()).join(', '); if (t) r[p] = t; });
    }
    return out;
  }
  // 두 모습에 다 있는 날짜만 비교 → [{d, p, from, to}]
  function diff(a, b) {
    const out = [];
    Object.keys(b).filter(d => a[d]).sort().forEach(d => {
      for (let p = 1; p <= 8; p++) if ((a[d][p] || '') !== (b[d][p] || '')) out.push({ d, p, from: a[d][p] || '', to: b[d][p] || '' });
    });
    return out;
  }
  // ---------- 학급시간표 ----------
  function classes(st) {
    const a = ((st.g12 || {}).cols || []).filter(c => /^\d+$/.test(c.cls)).map(c => ({ col: 'a:' + c.key, label: c.label }));
    const b = [...new Set(((st.data || {}).lessons || []).map(l => l.place))].filter(x => /^\d+반$/.test(x)).sort((x, y) => parseInt(x) - parseInt(y)).map(x => ({ col: 'c:' + x, label: '3-' + x.replace('반', '') }));
    return a.concat(b);
  }
  // 이 선생님이 수업하는 반 ['1-3', …] (선택과목처럼 반 이름이 아닌 곳은 뺌)
  function teach(st, name) {
    const out = new Set(), put = (col, t) => { if (names(t).includes(name)) { const l = label(st, col); if (/^[1-3]-\d+$/.test(l)) out.add(l); } };
    ((st.g12 || {}).lessons || []).forEach(l => put('a:' + l.col, l.teacher)); ((st.data || {}).lessons || []).forEach(l => { if (!l.deleted) put('c:' + l.place, l.teacher); });
    return [...out];
  }
  // 담임·부담임 배정 기록에서 이 선생님의 담임반 찾기 (없으면 '')
  function homeOf(st, name) {
    for (const m of Object.values(st.chg || {})) for (const [k, v] of Object.entries(m)) if (v.h && v.s === '담임' && names(v.t).includes(name)) return k.slice(k.indexOf('|') + 1);
    return '';
  }
  // 한 반의 하루: {off, label, rows:{교시:{s, t, mark}}}
  function classDay(st, col, d) {
    const dc = dayCells(st, d), g3 = col[0] === 'c', rows = {}, info = dc.s3.info;
    const off = g3 ? dc.s3.off : dc.pl.mode === 'off';
    if (off) return { off, label: g3 ? dc.s3.label : dc.pl.label || '수업 없음', rows };
    const m = info && (info.note || '').match(/([월화수목금])요일\s*수업/), dw = m ? m[1] : dowOf(d);
    for (let p = 1; p <= 8; p++) {
      const c = dc.cells[p + '|' + col], mark = c && c.changed ? (c.bo ? '보강' : '교체') : '';
      const ev = g3 && info && info.events.find(e => e.periods.includes(p));
      if (ev) { rows[p] = { s: ev.text, t: '', mark: '' }; continue; }
      if (g3) {   // 선택과목 시간이면 묶음 이름으로 (개인시간표 앱 classCell과 같은 규칙)
        const k = (st.g12 && st.g12.slot3 && st.g12.slot3[dw + '|' + p]) || '';
        const el = Object.values(dc.cells).some(x => x.p === p && /^c:(선택과목|교과교실)/.test(x.col) && x.t);
        if (el && (k ? k !== 'C' : !(c && c.t))) { rows[p] = { s: '선택과목', t: k !== 'C' ? k : '', mark }; continue; }
      }
      if (c && c.t) rows[p] = { s: c.s, t: c.t, mark };
    }
    return { off: false, label: '', rows };
  }
  // ---------- 교시 시각 (개인시간표 담당자가 정함) ----------
  const BELL = { times: ['08:20', '09:20', '10:20', '11:20', '13:00', '14:00', '15:00', '16:00'], len: 50 };
  const bellOf = (st, d) => { const b = (st && st.bell) || {}; return (b.days && b.days[d]) || b.base || BELL; };
  // ---------- 수업까지 남은 시간 ----------
  // rows: myDay().rows, times: ['08:20', …], len: 수업 길이(분), now: 지금(분) → {kind:'now'|'next'|'done'|'none', p, cls, min}
  const mins = t => { const [h, m] = String(t).split(':').map(Number); return h * 60 + m; };
  function nextInfo(rows, times, len, now) {
    const ps = Object.keys(rows).map(Number).filter(p => rows[p].some(x => !x.out) && times[p - 1]).sort((a, b) => a - b);
    if (!ps.length) return { kind: 'none' };
    for (const p of ps) {
      const a = mins(times[p - 1]), cls = rows[p].filter(x => !x.out).map(x => (x.cls + ' ' + x.s).trim()).join(', ');
      if (now < a) return { kind: 'next', p, cls, min: a - now };
      if (now < a + len) return { kind: 'now', p, cls, min: a + len - now };
    }
    return { kind: 'done' };
  }
  const slot = c => md(c.d) + '(' + dowOf(c.d) + ') ' + c.p + '교시';
  // 아직 확인하지 않은 알림에 새 변경을 합침. 처음과 같아졌어도 지우지 않음 ('빠졌어요'만 보고 다시 생긴 것을 모르면 안 되므로)
  function addNews(news, ch) {
    const out = [...news];
    ch.forEach(c => { const i = out.findIndex(x => x.d === c.d && x.p === c.p); out.push(i >= 0 ? { ...c, from: out.splice(i, 1)[0].from } : c); });
    return out;
  }
  const changeText = c => slot(c) + ': ' + (c.from === c.to ? (c.to ? c.to + ' 수업으로 되돌아왔어요' : '새로 생겼던 수업이 취소됐어요') : c.from && c.to ? c.from + ' → ' + c.to : c.to ? c.to + ' 수업이 생겼어요' : c.from + ' 수업이 빠졌어요');

  root.TT = { iso, parseIso, addDays, dowOf, isWeekend, md, monday, school, names, dayCells, myDay, teachers, teach, snapshot, diff, addNews, slot, changeText, classes, homeOf, classDay, mins, nextInfo, bellOf };
  if (typeof module !== 'undefined') module.exports = root.TT;
})(typeof window !== 'undefined' ? window : globalThis);
