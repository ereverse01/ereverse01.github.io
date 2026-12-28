'use strict';
const XLSX_SRI = 'sha384-vtjasyidUo0kW94K5MXDXntzOJpQgBKXmE7e2Ga4LG0skTTLeBi97eFAXsqewJjw';
/* 모두의 진도표 – 화면. 계산은 core.js, 엑셀 읽기는 excel.js */
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const md = s => { const d = parseD(s); return `${d.getMonth() + 1}/${d.getDate()}`; };
const mdDow = s => `${md(s)}(${DOW[parseD(s).getDay()]})`;
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const TODAY = ymd(new Date());
const APP = 'jindo-share';

/* ========== 저장 (이 브라우저) ========== */
const KEY = 'jindo-share-v1', UNDO_KEY = KEY + '-undo';
const local = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } };
const S = new Store((() => { try { return JSON.parse(local(KEY)).items || {}; } catch (e) { return {}; } })());
let updatedAt = Object.values(S.items).reduce((m, x) => Math.max(m, x.t || 0), 0);
function save() {
  updatedAt = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify({ items: S.items })); }
  catch (e) { alert('저장하지 못했어요. [설정]에서 백업 저장으로 파일을 받아 두세요.'); }
  showSaved(); scheduleSync();
}
// 다른 탭에서 고친 내용도 받아들임
window.addEventListener('storage', e => { if (e.key === KEY && e.newValue) { try { if (S.merge(JSON.parse(e.newValue).items)) refresh(true); } catch (x) {} } });

/* ========== 지금 학기의 일정 ========== */
let M, weeks = [], months = [], semIdx = 0, weekIdx = 0, monthIdx = 0, curGrade = null, view = 'week';
const TIMES = { 1: '08:20', 2: '09:20', 3: '10:20', 4: '11:20', 5: '13:00', 6: '14:00', 7: '15:00' };
const times = () => S.get('times') || TIMES;
const colorOf = c => (M.classes[c] || { color: '#6b7280' }).color;
const rec = id => getRec(S, id);
const ready = i => { const s = getSem(S, i); return !!(s.start && s.end && s.start <= s.end); };

function pickSem() { // 오늘이 든 학기 → 다가올 학기 → 마지막 학기
  const c = [0, 1].filter(ready).sort((a, b) => getSem(S, a).start.localeCompare(getSem(S, b).start));
  const i = c.find(i => TODAY <= getSem(S, i).end);
  return i ?? c[c.length - 1] ?? 0;
}
function rebuild() {
  M = build(S, semIdx);
  weeks = []; let mon = '';
  for (const d of M.days) { const k = ymd(addDays(parseD(d.key), 1 - d.dow)); if (k !== mon) { weeks.push([]); mon = k; } weeks[weeks.length - 1].push(d); }
  months = [...new Set(M.days.map(d => d.key.slice(0, 7)))];
  weekIdx = Math.max(0, Math.min(weekIdx, weeks.length - 1));
  monthIdx = Math.max(0, Math.min(monthIdx, months.length - 1));
}
function goToday() {
  const i = weeks.findIndex(w => TODAY <= w[w.length - 1].key);
  weekIdx = i === -1 ? Math.max(0, weeks.length - 1) : i;
  const m = months.indexOf(TODAY.slice(0, 7));
  monthIdx = m !== -1 ? m : months.length && TODAY < months[0] ? 0 : Math.max(0, months.length - 1);
}
let pending = false;
function refresh(polite) { // polite: 글을 쓰는 중이면 다 쓴 뒤에 다시 그림
  const a = document.activeElement;
  if (polite && (document.querySelector('dialog[open]') || draft || (a && /TEXTAREA|INPUT|SELECT/.test(a.tagName)))) { pending = true; return; }
  pending = false;
  rebuild(); renderTop(); VIEWS[view].render();
}
document.addEventListener('focusout', () => setTimeout(() => { if (pending) refresh(true); }, 0));
// 일정·계획을 바꿀 때는 모두 이 함수로: 적어 둔 내용을 지키며 바꾸고 저장
function change(fn, shift) { transact(S, fn, shift); save(); refresh(); }
function changeSetup(label, fn) {
  local(UNDO_KEY, JSON.stringify({ label, items: S.items }));
  change(fn);
}

function renderTop() {
  const c = [0, 1].filter(ready);
  $('semSel').hidden = c.length < 2;
  $('semSel').innerHTML = c.map(i => `<option value="${i}" ${i === semIdx ? 'selected' : ''}>${esc(getSem(S, i).name)}</option>`).join('');
  $('range').textContent = M.days.length ? `${md(M.sem.start)} ~ ${md(M.sem.end)}` : '';
  const n = lostRecords(S).length;
  $('lostBar').innerHTML = n ? `<div class="warnbox warnbar">일정이 바뀌어 자리가 없어진 기록이 ${n}개 있습니다. <button class="mini" id="openLost">확인하기</button></div>` : '';
  if (n) $('openLost').onclick = openLost;
}
$('semSel').onchange = e => { semIdx = +e.target.value; curGrade = null; e.target.blur(); rebuild(); goToday(); refresh(); };

/* ========== 수업 카드 ========== */
const isLate = L => { const r = rec(L.id); return L.key < TODAY && !r.done && !r.hold; };
function lessonCard(L, inGrid) {
  const r = rec(L.id), late = isLate(L);
  const cls = `lesson ${r.done ? 'done' : ''} ${late ? 'late' : ''} ${r.hold ? 'hold' : ''} ${L.key === TODAY ? 'today' : ''}`;
  const check = r.hold ? '' : `<button class="check" aria-label="${esc(L.cls)} ${md(L.key)} ${L.p}교시 완료" aria-pressed="${!!r.done}">✔</button>`;
  const hold = r.hold ? `<div class="holdline">다음 시간으로 밀림 <button class="mini unhold">밀기 취소</button></div>` : '';
  const ta = `<textarea rows="1" aria-label="수업 내용" placeholder="${r.hold ? '이날 한 일 (예: 자습)' : inGrid ? '내용' : '내용 적기'}">${esc(shownText(S, M, L))}</textarea>`;
  if (inGrid) return `<div class="${cls}" data-id="${esc(L.id)}" style="--c:${colorOf(L.cls)}">
      <div class="lhead"><span class="meta"><b>${mdDow(L.key)}</b><br>${L.p}교시</span>${check}</div>${hold}${ta}</div>`;
  return `<div class="${cls}" data-id="${esc(L.id)}" style="--c:${colorOf(L.cls)}">
      <div class="lhead"><span class="pnum">${L.p}교시</span><span class="badge">${esc(L.cls)}</span><span class="meta nowrap"><b>${L.no}차시</b></span></div>
      ${late ? '<div class="latetag">체크 안 됨</div>' : ''}${hold}
      <div class="lbody">${ta}<div class="side">${check}${r.done || r.hold ? '' : `<button class="mini push" title="진도를 못 나갔을 때: 이 수업부터 한 차시씩 뒤로" aria-label="${esc(L.cls)} 진도 한 차시 밀기">밀기</button>`}</div></div></div>`;
}
function autoGrow(t) { t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; }
const growAll = root => root.querySelectorAll('textarea').forEach(autoGrow);
for (const box of [$('week'), $('classList')]) {
  box.addEventListener('input', e => {
    if (e.target.tagName !== 'TEXTAREA') return;
    const L = M.lessonById[e.target.closest('.lesson').dataset.id];
    // 기본 내용과 같게 되돌리면 다시 공통 계획을 따라감
    setRec(S, L.id, { text: e.target.value === defaultText(S, M, L) ? '' : e.target.value });
    save(); autoGrow(e.target);
  });
  box.addEventListener('click', e => {
    const card = e.target.closest('.lesson'); if (!card) return;
    const L = M.lessonById[card.dataset.id];
    if (e.target.closest('.check')) { setDone(S, M, L, !rec(L.id).done); save(); refresh(); }
    else if (e.target.closest('.push')) { change(() => setRec(S, L.id, { hold: true })); toast(`${L.cls} 진도를 ${mdDow(L.key)}부터 한 차시 밀었어요.`); }
    else if (e.target.closest('.unhold')) { change(() => setRec(S, L.id, { hold: false })); toast('밀기를 취소했어요.'); }
  });
}

/* ========== 주간 ========== */
const EMPTY = '<div class="empty-msg">[설정]에서 시간표와 학기 기간을 먼저 넣어 주세요.</div>';
const flower = c => `<svg class="${c}"><use href="#fl"/></svg>`;
function renderWeek() {
  const w = weeks[weekIdx];
  $('prevWeek').disabled = weekIdx === 0; $('nextWeek').disabled = weekIdx >= weeks.length - 1;
  if (!w) { $('weekLabel').textContent = ''; $('week').innerHTML = EMPTY; return; }
  $('weekLabel').innerHTML = `${weekIdx + 1}주차<small>${mdDow(w[0].key)} ~ ${mdDow(w[w.length - 1].key)}</small>`;
  $('week').innerHTML = w.map(day => {
    let b = '';
    if (day.useDow !== day.dow) b += `<div class="note swap">${DOW[day.useDow]}요일 시간표로 수업</div>`;
    for (const p of day.partial) b += `<div class="note off">${esc(p.reason)}: ${esc(p.classes.join(', '))} 수업 없음</div>`;
    if (day.holiday) b += `<div class="holiday-msg">${flower('fl')}${esc(day.holiday)}<br><small>수업 없음</small></div>`;
    else if (!day.lessons.length) b += `<div class="empty-msg">${flower('fl')}수업 없음</div>`;
    else b += day.lessons.map(L => lessonCard(L)).join('');
    return `<div class="day d${day.dow} ${day.key === TODAY ? 'today' : ''} ${day.holiday ? 'holiday' : ''}" data-key="${day.key}">
      <div class="dhead"><span class="dname">${flower('dchar')}${DOW[day.dow]} ${md(day.key)}</span>
        <span class="dtools">${day.key === TODAY ? '<span class="todaytag">오늘</span>' : ''}
          <button class="dprint dedit" title="이날 수업 바꾸기" aria-label="${md(day.key)} 수업 바꾸기">✎</button>
          ${day.lessons.length ? `<button class="dprint dpr" title="이날 진도 인쇄" aria-label="${md(day.key)} 진도 인쇄"><svg><use href="#printer"/></svg></button>` : ''}</span></div>${b}</div>`;
  }).join('');
  growAll($('week'));
}
$('week').addEventListener('click', e => {
  const d = e.target.closest('.day'); if (!d) return;
  if (e.target.closest('.dedit')) openDay(d.dataset.key);
  else if (e.target.closest('.dpr')) printDay(d.dataset.key);
});
$('prevWeek').onclick = () => { weekIdx--; renderWeek(); };
$('nextWeek').onclick = () => { weekIdx++; renderWeek(); };
$('thisWeek').onclick = () => {
  goToday(); renderWeek();
  if (!M.days.length) return;
  if (TODAY < M.sem.start) return toast(`아직 학기 전이라 첫 주(${mdDow(M.sem.start)}~)를 보여 드려요.`);
  if (TODAY > M.sem.end) return toast('학기가 끝나서 마지막 주를 보여 드려요.');
  flash(TODAY);
  if (!document.querySelector('.day.today')) toast('오늘은 주말이라 다음 주를 보여 드려요.');
};
function flash(key) {
  const el = document.querySelector(`#week .day[data-key="${key}"]`) || document.querySelector('#week .day');
  if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.classList.add('flash'); }
}

/* ---------- 이날 수업 바꾸기 ---------- */
function openDay(key) {
  const day = M.days.find(d => d.key === key), st = dayStatus(S, key, day.dow), o = st.o, dlg = $('dayDlg');
  const grades = [...new Set(Object.values(M.classes).map(c => c.grade))].filter(Boolean).sort();
  const auto = st.info ? st.info.offAll ? `수업 없음 (${st.info.offAll})` : Object.entries(st.info.off).map(([g, r]) => `${g}학년 없음 (${r})`).join(', ') || '평소대로' : '평소대로';
  const mode = o.mode || 'auto', all = [...day.lessons, ...day.skipped].sort((a, b) => a.p - b.p);
  const radio = (v, t) => `<label class="opt"><input type="radio" name="mode" value="${v}" ${mode === v ? 'checked' : ''}> ${t}</label>`;
  dlg.innerHTML = `<h3>${mdDow(key)} 수업 바꾸기</h3>
    ${st.info && st.info.ev.length ? `<p class="hint">${st.info.ev.map(esc).join('<br>')}</p>` : ''}
    ${radio('auto', `학사일정대로: ${esc(auto)}`)}${radio('off', '모든 수업 없음')}
    ${grades.length ? radio('grades', '이 학년만 없음 ' + grades.map(g => `<label><input type="checkbox" name="g" value="${g}" ${(o.grades || []).includes(g) ? 'checked' : ''}> ${g}학년</label>`).join(' ')) : ''}
    ${radio('on', '모두 수업함')}
    <input class="in" id="dWhy" placeholder="사유 (예: 체육대회)" value="${esc(o.reason || '')}">
    <p><label>시간표 요일 <select id="dSwap"><option value="0">자동 (${DOW[(st.info && st.info.swap) || day.dow]}요일)</option>${[1, 2, 3, 4, 5].map(w => `<option value="${w}" ${o.swap === w ? 'selected' : ''}>${DOW[w]}요일 시간표</option>`).join('')}</select></label></p>
    ${all.length ? `<b>수업 하나씩 빼거나 넣기</b>${all.map(L => `<label class="opt"><input type="checkbox" name="one" data-id="${esc(L.id)}" ${L.why ? '' : 'checked'}> ${L.p}교시 <b>${esc(L.cls)}</b> ${L.why ? `<small>${esc(L.why)}</small>` : ''}</label>`).join('')}` : ''}
    <div class="foot"><button class="btn" id="dReset">처음대로</button><button class="btn" id="dCancel">취소</button><button class="btn primary" id="dOk">저장</button></div>`;
  $('dCancel').onclick = () => dlg.close();
  const clearOnes = () => all.forEach(L => S.set('lx:' + L.id, null));
  $('dReset').onclick = () => { dlg.close(); change(() => { S.set('ov:' + key, null); clearOnes(); }); };
  $('dOk').onclick = () => {
    const m = dlg.querySelector('[name=mode]:checked').value, no = {};
    if (m !== 'auto') no.mode = m;
    if (m === 'grades') no.grades = [...dlg.querySelectorAll('[name=g]:checked')].map(x => +x.value);
    const why = $('dWhy').value.trim(); if (why && /off|grades/.test(m)) no.reason = why;
    if (+$('dSwap').value) no.swap = +$('dSwap').value;
    const ones = [...dlg.querySelectorAll('[name=one]')].filter(c => c.checked !== c.defaultChecked);
    const dayChanged = ['mode', 'swap', 'grades'].some(k => JSON.stringify(no[k]) !== JSON.stringify(o[k]));
    dlg.close();
    change(() => {
      if (dayChanged) clearOnes();
      S.set('ov:' + key, Object.keys(no).length ? no : null);
      for (const c of ones) {
        const L = all.find(x => x.id === c.dataset.id), offNow = !!dayStatus(S, key, day.dow).offFor(M.classes[L.cls].grade);
        S.set('lx:' + L.id, c.checked === !offNow ? null : c.checked ? 'on' : 'off');
      }
    });
  };
  dlg.showModal();
}

/* ========== 반별 ========== */
const gradeName = g => +g ? `${g}학년` : '기타';
function stats(c) {
  const l = (M.byClass[c] || []).filter(L => !rec(L.id).hold);
  return { total: l.length, done: l.filter(L => rec(L.id).done).length, late: l.filter(isLate).length };
}
function renderGrade() {
  const by = {};
  for (const c of Object.keys(M.byClass).sort(byName)) (by[M.classes[c].grade] = by[M.classes[c].grade] || []).push(c);
  const gs = Object.keys(by).sort((a, b) => (+a || 9) - (+b || 9));
  if (!gs.length) { $('tabs').innerHTML = ''; $('classList').innerHTML = EMPTY; $('classList').style.setProperty('--n', 1); return; }
  if (!gs.includes(curGrade)) curGrade = gs[0];
  $('tabs').innerHTML = gs.map(g => { const s = by[g].map(stats); return `<button class="tab ${g === curGrade ? 'on' : ''}" data-grade="${g}"><b>${gradeName(g)}</b><small>${s.reduce((n, x) => n + x.done, 0)}/${s.reduce((n, x) => n + x.total, 0)}</small></button>`; }).join('');
  const cs = by[curGrade], lists = cs.map(c => M.byClass[c]);
  let h = '<div class="gh corner">차시</div>' + cs.map(c => { const s = stats(c); return `<div class="gh" style="--c:${colorOf(c)}"><div class="ghead"><b>${esc(c)}</b><span>${s.done}/${s.total}</span></div><div class="bar"><span style="width:${s.total ? Math.round(s.done / s.total * 100) : 0}%"></span></div>${s.late ? `<div class="warn">체크 안 됨 ${s.late}</div>` : ''}</div>`; }).join('');
  for (let i = 0; i < Math.max(...lists.map(l => l.length)); i++) h += `<div class="gno">${i + 1}</div>` + lists.map(l => l[i] ? lessonCard(l[i], true) : '<div></div>').join('');
  const box = $('classList');
  box.style.setProperty('--n', cs.length); box.classList.toggle('narrow', cs.length <= 2);
  box.innerHTML = h; setTopH(); growAll(box);
}
function setTopH() { document.documentElement.style.setProperty('--topH', document.querySelector('.top').offsetHeight + 'px'); }
$('tabs').onclick = e => { const t = e.target.closest('.tab'); if (t) { curGrade = t.dataset.grade; renderGrade(); } };

/* ========== 달력 ========== */
function renderCal() {
  $('prevMonth').disabled = monthIdx === 0; $('nextMonth').disabled = monthIdx >= months.length - 1;
  if (!months.length) { $('monthLabel').textContent = ''; $('cal').innerHTML = EMPTY; return; }
  const [y, m] = months[monthIdx].split('-').map(Number), map = Object.fromEntries(M.days.map(d => [d.key, d]));
  $('monthLabel').textContent = `${y}년 ${m}월`;
  let h = [1, 2, 3, 4, 5].map(w => `<div class="dow">${DOW[w]}</div>`).join('');
  const first = new Date(y, m - 1, 1), last = new Date(y, m, 0);
  for (let mon = addDays(first, -((first.getDay() + 6) % 7)); mon <= last; mon = addDays(mon, 7)) {
    const wk = [0, 1, 2, 3, 4].map(i => addDays(mon, i));
    if (!wk.some(d => d.getMonth() === m - 1 && map[ymd(d)])) continue;
    h += wk.map(d => {
      const day = map[ymd(d)], inM = d.getMonth() === m - 1;
      if (!inM || !day) return `<div class="cell out"><div class="cdate">${inM ? d.getDate() : ''}</div></div>`;
      let b = '';
      if (day.useDow !== day.dow) b += `<span class="cnote swap">${DOW[day.useDow]}요일 시간표</span>`;
      for (const p of day.partial) b += `<span class="cnote off">${esc(p.classes.join('·'))} 없음</span>`;
      if (day.holiday) b += `<div class="choliday">${esc(day.holiday)}</div>`;
      b += day.lessons.map(L => { const r = rec(L.id), t = (r.hold ? '밀림 ' : '') + shownText(S, M, L).split('\n')[0];
        return `<div class="centry ${r.done ? 'done' : ''}" style="--c:${colorOf(L.cls)}"><span class="cb">${esc(L.cls)}</span><span class="ct ${t ? '' : 'empty'}">${esc(t) || '—'}</span></div>`; }).join('');
      return `<button class="cell ${day.holiday ? 'holiday' : ''} ${day.key === TODAY ? 'today' : ''}" data-key="${day.key}"><div class="cdate"><span>${d.getDate()}</span></div>${b}</button>`;
    }).join('');
  }
  $('cal').innerHTML = h;
}
$('cal').onclick = e => {
  const c = e.target.closest('.cell[data-key]'); if (!c) return;
  weekIdx = weeks.findIndex(w => w.some(x => x.key === c.dataset.key));
  setView('week'); flash(c.dataset.key);
};
$('prevMonth').onclick = () => { monthIdx--; renderCal(); };
$('nextMonth').onclick = () => { monthIdx++; renderCal(); };
$('thisMonth').onclick = () => { goToday(); renderCal(); };

/* ========== 차시 (공통 계획 편집) ========== */
const planOf = id => { const p = S.get('plan:' + id); return { items: [], fixed: [], classes: [], ...p }; };
const editPlan = (id, fn) => change(() => { const p = planOf(id); fn(p); S.set('plan:' + id, p); }, false);
const lines = s => s.split('\n').map(x => x.trim()).filter(Boolean).map(title => ({ id: newId(), title }));
function planItem(x, no, i, n) {
  return `<div class="pitem" data-item="${x.id}"><div class="pno">${no}</div><div class="pmain">
    <div class="ptitle"><input class="in ti" value="${esc(x.title)}" aria-label="차시 제목">
      <span class="pbtns"><button class="mini mv" data-d="-1" ${i ? '' : 'disabled'} aria-label="위로">▲</button><button class="mini mv" data-d="1" ${i < n - 1 ? '' : 'disabled'} aria-label="아래로">▼</button><button class="mini del">삭제</button></span></div>
    <textarea class="detail" rows="2" aria-label="자세한 설명" placeholder="활동, 준비물, 유의점 (모든 반 카드에 함께 나옵니다)">${esc(S.get('pd:' + x.id) || '')}</textarea></div></div>`;
}
function renderPlan() {
  const cs = Object.keys(M.byClass).sort(byName);
  if (!cs.length) { $('planList').innerHTML = EMPTY; return; }
  $('planList').innerHTML = M.plans.map(p => {
    const miss = cs.filter(c => p.classes.includes(c) && M.unplaced[c]);
    return `<div class="box planbox" data-plan="${p.id}">
      <h2><input class="in pname" value="${esc(p.name)}" aria-label="계획 이름"><button class="mini delplan">계획 삭제</button></h2>
      <p class="hint">이 계획을 쓸 반을 고르세요. 반마다 수업 순서대로 차시가 하나씩 들어갑니다.</p>
      <div class="row">${cs.map(c => { const o = M.planOf[c], other = o && o.id !== p.id; return `<button class="chip ${p.classes.includes(c) ? 'on' : ''}" data-cls="${esc(c)}" aria-pressed="${p.classes.includes(c)}" ${other ? `disabled title="'${esc(o.name)}'에서 쓰는 반"` : ''}>${esc(c)}</button>`; }).join('')}</div>
      ${miss.length ? `<div class="warnbox">학기 안에 다 들어가지 못하는 차시가 있습니다. ${miss.map(c => `<b>${esc(c)}</b> ${M.unplaced[c].length}개`).join(', ')}</div>` : ''}
      <h3>차례대로 나갈 차시</h3>
      <div data-list="items">${p.items.map((x, i) => planItem(x, i + 1, i, p.items.length)).join('')}</div>
      <textarea class="in addtx" rows="2" aria-label="추가할 차시" placeholder="추가할 차시를 한 줄에 하나씩 적으세요&#10;예: 1과 본문 1"></textarea>
      <div class="row"><button class="btn additems">차시 추가</button></div>
      <h3>날짜가 정해진 수업 (수행평가 등)</h3>
      <p class="hint">이 기간에는 아래 수업이 먼저 들어가고, 위의 차시는 그다음으로 이어집니다.</p>
      ${p.fixed.map(f => `<div data-list="${f.id}"><div class="row"><b>${mdDow(f.from)} ~ ${mdDow(f.to)}</b><button class="mini delfix">기간 삭제</button></div>${f.items.map((x, i) => planItem(x, '★', i, f.items.length)).join('')}</div>`).join('')}
      <div class="row"><input class="in ff" type="date" aria-label="첫날" min="${M.sem.start}" max="${M.sem.end}"> ~ <input class="in ft" type="date" aria-label="마지막 날" min="${M.sem.start}" max="${M.sem.end}"></div>
      <textarea class="in fx" rows="2" aria-label="정해진 수업" placeholder="한 줄에 하나씩&#10;예: 수행 1차시"></textarea>
      <div class="row"><button class="btn addfix">기간 추가</button></div>
      <h3>차시가 끝난 뒤 남는 시간</h3>
      <div class="row"><input class="in at" value="${esc(p.after ? p.after.text : '')}" placeholder="예: 복습 (비우면 빈칸)" aria-label="남는 시간 내용"><label>이날까지 <input class="in au" type="date" value="${esc(p.after ? p.after.until : '')}"></label></div>
    </div>`;
  }).join('') + `<div class="box"><h2>${M.plans.length ? '다른 공통 계획 만들기' : '공통 계획 만들기'}</h2>
    <p class="hint">같은 내용을 가르치는 반끼리 계획을 하나씩 만듭니다. 반 카드에 직접 적은 내용은 공통 계획보다 먼저 보입니다.</p>
    <div class="row">${[...new Set(cs.map(c => M.classes[c].grade))].sort().map(g => `<button class="btn newplan" data-g="${g}">${gradeName(g)} 계획 만들기</button>`).join('')}</div></div>`;
  growAll($('planList'));
}
const listIn = (p, id) => id === 'items' ? p.items : p.fixed.find(f => f.id === id).items;
$('planList').addEventListener('input', e => {
  if (e.target.classList.contains('detail')) { S.set('pd:' + e.target.closest('.pitem').dataset.item, e.target.value || null); save(); }
  if (e.target.tagName === 'TEXTAREA') autoGrow(e.target);
});
$('planList').addEventListener('change', e => {
  const t = e.target, box = t.closest('[data-plan]'); if (!box) return;
  const id = box.dataset.plan, v = t.value.trim();
  // 글자만 바뀌므로 화면은 다시 그리지 않음 (커서와 다음 클릭이 끊기지 않게)
  const quiet = fn => { transact(S, () => { const p = planOf(id); fn(p); S.set('plan:' + id, p); }, false); save(); rebuild(); };
  if (t.classList.contains('ti')) { const it = t.closest('.pitem').dataset.item, l = t.closest('[data-list]').dataset.list; if (!v) { t.value = listIn(planOf(id), l).find(x => x.id === it).title; return; } quiet(p => { listIn(p, l).find(x => x.id === it).title = v; }); }
  else if (t.classList.contains('pname')) quiet(p => { p.name = v || '공통 계획'; });
  else if (t.classList.contains('at') || t.classList.contains('au')) quiet(p => { p.after = { text: box.querySelector('.at').value.trim(), until: box.querySelector('.au').value }; });
});
$('planList').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.classList.contains('newplan')) {
    const g = +b.dataset.g, id = newId();
    change(() => S.set('plan:' + id, { sem: semIdx, made: Date.now(), name: `${gradeName(g)} 공통 계획`, items: [], fixed: [], after: null, classes: Object.keys(M.byClass).filter(c => M.classes[c].grade === g && !M.planOf[c]).sort(byName) }), false);
    return;
  }
  const box = b.closest('[data-plan]'); if (!box) return;
  const id = box.dataset.plan, L = b.closest('[data-list]'), it = b.closest('.pitem');
  if (b.classList.contains('chip')) editPlan(id, p => { const c = b.dataset.cls; p.classes = p.classes.includes(c) ? p.classes.filter(x => x !== c) : [...p.classes, c]; });
  else if (b.classList.contains('additems')) { const add = lines(box.querySelector('.addtx').value); if (add.length) editPlan(id, p => { p.items.push(...add); }); else toast('추가할 차시를 적어 주세요.'); }
  else if (b.classList.contains('mv')) editPlan(id, p => { const a = listIn(p, L.dataset.list), i = a.findIndex(x => x.id === it.dataset.item), j = i + +b.dataset.d; [a[i], a[j]] = [a[j], a[i]]; });
  else if (b.classList.contains('del')) { if (S.get('pd:' + it.dataset.item) && !confirm('이 차시와 적어 둔 설명을 지울까요?')) return; editPlan(id, p => { const a = listIn(p, L.dataset.list); a.splice(a.findIndex(x => x.id === it.dataset.item), 1); }); }
  else if (b.classList.contains('addfix')) {
    const from = box.querySelector('.ff').value, to = box.querySelector('.ft').value || from, items = lines(box.querySelector('.fx').value);
    if (!from || to < from || !items.length) return toast('기간과 수업을 모두 적어 주세요.');
    editPlan(id, p => { p.fixed.push({ id: newId(), from, to, items }); p.fixed.sort((x, y) => x.from.localeCompare(y.from)); });
  }
  else if (b.classList.contains('delfix')) { if (confirm('이 기간의 정해진 수업을 지울까요?')) editPlan(id, p => { p.fixed = p.fixed.filter(f => f.id !== L.dataset.list); }); }
  else if (b.classList.contains('delplan')) { if (confirm('이 공통 계획을 지울까요? 완료한 수업과 반 카드에 직접 적은 내용은 남습니다.')) change(() => S.set('plan:' + id, null), false); }
});

/* ========== 설정 ========== */
let ttSem = 0, ttFrom = '', cands = [], draft = null, schedAll = null;
const editSem = (i, fn) => { const s = clone(getSem(S, i)); fn(s); S.set('sem:' + i, s); };
function renderSetup() {
  const sc = S.get('sched');
  $('st1').classList.toggle('done', !!sc);
  if (sc) {
    const ks = Object.keys(sc.days).sort().filter(k => sc.days[k].offAll || Object.keys(sc.days[k].off).length || sc.days[k].swap);
    $('schedInfo').innerHTML = `<div class="row"><span class="pill">${esc(sc.file)}</span><span class="pill">${sc.year}학년도</span><span class="pill">평일 ${Object.keys(sc.days).length}일 읽음</span>
      ${schedAll && schedAll.length > 1 ? `<label>시트 <select id="sheetSel">${schedAll.map((r, i) => `<option value="${i}" ${r.name === sc.sheet ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</select></label>` : ''}</div>
      <details><summary>읽어 온 휴일, 시험, 요일 바꿈 ${ks.length}일 확인하기</summary><table class="list"><tr><th>날짜</th><th>수업 없음</th><th>요일 바꿈</th></tr>${ks.map(k => { const d = sc.days[k]; return `<tr><td>${mdDow(k)}</td><td>${d.offAll ? `전체: ${esc(d.offAll)}` : Object.entries(d.off).map(([g, r]) => `${g}학년: ${esc(r)}`).join(', ')}</td><td>${d.swap ? DOW[d.swap] + '요일 시간표' : ''}</td></tr>`; }).join('')}</table></details>`;
    if ($('sheetSel')) $('sheetSel').onchange = e => applySched(sc.file, +e.target.value);
  } else $('schedInfo').innerHTML = '';
  const cls = classesOf(S), grades = [...new Set(Object.values(cls).map(c => c.grade))].filter(Boolean).sort();
  $('offGrade').innerHTML = '<option value="">전체 학년</option>' + grades.map(g => `<option value="${g}">${g}학년</option>`).join('');
  const ovs = S.keys('ov:').map(k => k.slice(3)).sort();
  $('offList').innerHTML = ovs.length ? `<table class="list">${ovs.map(k => { const o = S.get('ov:' + k); const t = [o.mode === 'off' ? '수업 없음' : o.mode === 'on' ? '모두 수업함' : o.mode === 'grades' ? `${o.grades.join(', ')}학년 수업 없음` : '', o.swap ? DOW[o.swap] + '요일 시간표' : '', o.reason || ''].filter(Boolean).join(' · '); return `<tr><td>${mdDow(k)}</td><td>${esc(t)}</td><td><button class="mini" data-ov="${k}">빼기</button></td></tr>`; }).join('')}</table>` : '';

  // 시간표
  const sem = getSem(S, ttSem), vers = [...sem.tts].sort((a, b) => (a.from || '').localeCompare(b.from || ''));
  if (ttFrom && !vers.some(t => t.from === ttFrom) && !(draft && draft.isNew)) ttFrom = '';
  const cur = vers.find(t => (t.from || '') === ttFrom), other = getSem(S, 1 - ttSem);
  $('st2').classList.toggle('done', Object.keys(cls).length > 0);
  $('ttSem').innerHTML = [0, 1].map(i => `<button class="chip ${i === ttSem ? 'on' : ''}" data-i="${i}">${esc(getSem(S, i).name)}</button>`).join('');
  $('ttVer').innerHTML = vers.length ? `<button class="mini ver" data-f="" ${ttFrom === '' ? 'disabled' : ''}>처음 시간표</button>${vers.filter(t => t.from).map(t => `<button class="mini ver" data-f="${t.from}" ${ttFrom === t.from ? 'disabled' : ''}>${mdDow(t.from)}부터</button>`).join('')}
    ${ttFrom && cur ? '<button class="mini" id="delVer">이 시간표 삭제</button>' : ''}<label>학기 중에 바뀌면: <input class="in" type="date" id="verDate" min="${sem.start}" max="${sem.end}"></label><button class="mini" id="addVer">이날부터 새 시간표</button>` : '';
  const grid = draft ? draft.grid : cur ? cur.grid : {}, tm = times();
  let maxP = 7; for (const w in grid) for (const p in grid[w]) maxP = Math.max(maxP, +p);
  $('ttEditor').innerHTML = `${cands.length > 1 ? `<div class="row"><label>선생님 이름 <select id="teacherSel"><option value="">이름을 고르세요 (${cands.length}명)</option>${cands.map((t, i) => `<option value="${i}">${esc(t.name)}</option>`).join('')}</select></label></div>` : ''}
    ${!vers.length && other.tts.length ? `<p class="hint">${esc(sem.name)} 시간표를 넣지 않으면 ${esc(other.name)} 시간표를 그대로 씁니다.</p>` : ''}
    ${ttFrom ? `<p class="hint"><b>${mdDow(ttFrom)}부터</b> 쓰는 시간표입니다. 그 전 수업과 기록은 바뀌지 않습니다.</p>` : ''}
    <div class="scroll"><table class="ttgrid"><tr><th>교시</th><th>시작</th>${[1, 2, 3, 4, 5].map(w => `<th>${DOW[w]}</th>`).join('')}</tr>
    ${Array.from({ length: maxP }, (_, i) => i + 1).map(p => `<tr><th>${p}</th><td><input class="in time" data-time="${p}" value="${esc(tm[p] || '')}" aria-label="${p}교시 시작 시각"></td>${[1, 2, 3, 4, 5].map(w => `<td><input class="in cellin" data-w="${w}" data-p="${p}" value="${esc((grid[w] || {})[p] || '')}" aria-label="${DOW[w]}요일 ${p}교시"></td>`).join('')}</tr>`).join('')}</table></div>
    <div class="row" id="draftRow" ${draft ? '' : 'hidden'}><button class="btn primary" id="applyTT">시간표 저장</button><button class="btn" id="dropTTdraft">고친 것 취소</button></div>
    ${Object.keys(cls).length ? `<p class="hint">학년을 확인하세요. 학년별 시험이나 행사를 계산할 때 씁니다.</p><div class="row">${Object.values(cls).map(c => `<span class="cls"><span class="dot" style="background:${c.color}"></span><b>${esc(c.id)}</b><select data-cls="${esc(c.id)}" aria-label="${esc(c.id)} 학년">${[0, 1, 2, 3, 4, 5, 6].map(g => `<option value="${g}" ${g === c.grade ? 'selected' : ''}>${gradeName(g)}</option>`).join('')}</select></span>`).join('')}</div>` : ''}`;

  $('st3').classList.toggle('done', [0, 1].some(ready));
  $('semBox').innerHTML = [0, 1].map(i => { const s = getSem(S, i); return `<div class="row"><b>${esc(s.name)}</b><input class="in" type="date" data-i="${i}" data-k="start" value="${s.start}" aria-label="${esc(s.name)} 시작일"> ~ <input class="in" type="date" data-i="${i}" data-k="end" value="${s.end}" aria-label="${esc(s.name)} 마지막 날"></div>`; }).join('');
  let u = null; try { u = JSON.parse(local(UNDO_KEY)); } catch (e) {}
  $('undoSet').hidden = !u; if (u) $('undoSet').textContent = `되돌리기: ${u.label}`;
}
$('undoSet').onclick = () => {
  const u = JSON.parse(local(UNDO_KEY));
  if (!confirm(`'${u.label}' 하기 전으로 되돌릴까요? 그 뒤에 적은 내용도 함께 되돌아갑니다.`)) return;
  S.replaceAll(u.items); local(UNDO_KEY, null); draft = null; save(); semIdx = pickSem(); rebuild(); goToday(); refresh();
};

let xlsxLoad = null;
function loadXLSX() {
  if (window.XLSX) return Promise.resolve();
  return xlsxLoad = xlsxLoad || new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'; s.integrity = XLSX_SRI; s.crossOrigin = 'anonymous';
    s.onload = ok; s.onerror = () => { xlsxLoad = null; no(new Error('엑셀 읽기 도구를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.')); };
    document.head.appendChild(s);
  });
}
async function readWB(file) { await loadXLSX(); return XLSX.read(await file.arrayBuffer(), { type: 'array', cellNF: true }); }
async function onSched(file) {
  $('schedInfo').innerHTML = '<p class="hint">읽는 중…</p>';
  try {
    const r = parseScheduleWB(await readWB(file), file.name).results;
    if (!r.length) throw new Error('날짜를 찾지 못했어요. 월~금 머리줄과 날짜가 있는 달력 모양인지 확인해 주세요. 맞지 않으면 아래 [수업 없는 날 직접 넣기]를 쓰세요.');
    schedAll = r; applySched(file.name, 0);
  } catch (e) { console.error(e); renderSetup(); $('schedInfo').insertAdjacentHTML('afterbegin', `<p class="err">${esc(e.message)}</p>`); }
}
function applySched(file, i) {
  const r = schedAll[i], lo = `${r.year}-03-01`, hi = `${r.year + 1}-02-29`;
  changeSetup('학사일정 바꾸기', () => {
    S.set('sched', { file, sheet: r.name, year: r.year, days: r.days });
    r.sections.forEach((sec, n) => {
      const t = sec.name === '1학기' ? 0 : sec.name === '2학기' ? 1 : n;
      if (t > 1) return;
      // 직접 고친 기간은 같은 학년도면 그대로 둠
      editSem(t, s => { if (!s.start || s.start < lo || s.start > hi) { s.start = sec.start; s.end = sec.end; } });
    });
  });
  semIdx = pickSem(); rebuild(); goToday(); refresh();
}
async function onTT(file) {
  $('ttMsg').innerHTML = '<p class="hint">읽는 중…</p>';
  try {
    cands = parseTimetableWB(await readWB(file));
    if (!cands.length) throw new Error('시간표를 찾지 못했어요. 월~금 머리줄과 1교시, 2교시 줄이 있는 모양인지 확인해 주세요. 아래 칸에 직접 적어도 됩니다.');
    $('ttMsg').innerHTML = '';
    if (cands.length === 1) useCand(0); else { renderSetup(); $('teacherSel').focus(); }
  } catch (e) { console.error(e); $('ttMsg').innerHTML = `<p class="err">${esc(e.message)}</p>`; }
}
function useCand(i) { draft = { grid: clone(cands[i].grid), isNew: draft && draft.isNew }; const n = cands[i].name; cands = []; applyDraft(); toast(`${n} 시간표를 넣었어요. 아래 칸에서 확인하세요.`); }
function applyDraft() {
  if (!draft) return;
  const g = {}; for (const w in draft.grid) for (const p in draft.grid[w]) if (draft.grid[w][p]) (g[w] = g[w] || {})[p] = draft.grid[w][p];
  draft = null;
  changeSetup('시간표 바꾸기', () => editSem(ttSem, s => { s.tts = s.tts.filter(t => (t.from || '') !== ttFrom); if (Object.keys(g).length) s.tts.push({ from: ttFrom, grid: g }); }));
  goToday();
}
function drop(lab, inp, fn) {
  const l = $(lab), f = $(inp);
  f.onchange = () => { if (f.files[0]) fn(f.files[0]); f.value = ''; };
  l.ondragover = e => { e.preventDefault(); l.classList.add('over'); };
  l.ondragleave = () => l.classList.remove('over');
  l.ondrop = e => { e.preventDefault(); l.classList.remove('over'); if (e.dataTransfer.files[0]) fn(e.dataTransfer.files[0]); };
}
drop('dropSched', 'fileSched', onSched); drop('dropTT', 'fileTT', onTT);
$('setupView').addEventListener('input', e => {
  const t = e.target; if (!t.classList.contains('cellin')) return;
  if (!draft) { const c = getSem(S, ttSem).tts.find(x => (x.from || '') === ttFrom); draft = { grid: clone(c ? c.grid : {}) }; $('draftRow').hidden = false; }
  (draft.grid[t.dataset.w] = draft.grid[t.dataset.w] || {})[t.dataset.p] = t.value.trim();
});
$('setupView').addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.time) { S.set('times', { ...times(), [t.dataset.time]: t.value.trim() }); save(); }
  else if (t.dataset.cls) { applyDraft(); changeSetup('학년 바꾸기', () => S.set('classes', { ...S.get('classes'), [t.dataset.cls]: { grade: +t.value } })); }
  else if (t.id === 'teacherSel' && t.value !== '') useCand(+t.value);
  else if (t.dataset.k && t.dataset.i) {
    const s = getSem(S, +t.dataset.i), n = { ...s, [t.dataset.k]: t.value };
    if (n.start && n.end && n.start > n.end) { $('goMsg').textContent = '마지막 날이 시작일보다 빠릅니다.'; t.value = s[t.dataset.k]; return; }
    $('goMsg').textContent = '';
    changeSetup('학기 기간 바꾸기', () => S.set('sem:' + t.dataset.i, n)); goToday();
  }
});
$('setupView').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.closest('#ttSem')) { applyDraft(); ttSem = +b.dataset.i; ttFrom = ''; cands = []; renderSetup(); }
  else if (b.classList.contains('ver')) { applyDraft(); ttFrom = b.dataset.f; renderSetup(); }
  else if (b.id === 'addVer') {
    const d = $('verDate').value, s = getSem(S, ttSem);
    if (!d || (s.start && d <= s.start) || (s.end && d > s.end)) return toast('학기 안의 날짜를 골라 주세요.');
    applyDraft(); const base = gridAt(ttsOf(S, ttSem), d); ttFrom = d; draft = { grid: clone(base), isNew: true }; renderSetup();
    toast('바뀐 시간표를 올리거나 칸을 고친 뒤 [시간표 저장]을 누르세요.');
  }
  else if (b.id === 'delVer') { if (!confirm(`${mdDow(ttFrom)}부터 쓰는 시간표를 지울까요?`)) return; draft = null; const f = ttFrom; ttFrom = ''; changeSetup('시간표 삭제', () => editSem(ttSem, s => { s.tts = s.tts.filter(t => t.from !== f); })); }
  else if (b.id === 'applyTT') { applyDraft(); toast('시간표를 저장했어요.'); }
  else if (b.id === 'dropTTdraft') { draft = null; renderSetup(); }
  else if (b.dataset.ov) change(() => S.set('ov:' + b.dataset.ov, null));
  else if (b.id === 'offAdd') {
    const f = $('offFrom').value, t = $('offTo').value || f, g = +$('offGrade').value, why = $('offWhy').value.trim();
    if (!f || t < f || addDays(parseD(f), 120) < parseD(t)) return toast('날짜를 확인해 주세요.');
    changeSetup('수업 없는 날 넣기', () => { for (let d = parseD(f); ymd(d) <= t; d = addDays(d, 1)) if (d.getDay() % 6) {
      const k = 'ov:' + ymd(d), o = S.get(k) || {};
      S.set(k, { ...(o.swap ? { swap: o.swap } : {}), ...(g ? { mode: 'grades', grades: [...new Set([...(o.mode === 'grades' ? o.grades : []), g])] } : { mode: 'off' }), ...(why ? { reason: why } : {}) });
    } });
    $('offFrom').value = $('offTo').value = $('offWhy').value = '';
  }
});
$('goWeek').onclick = () => {
  applyDraft();
  const miss = [];
  if (!Object.keys(classesOf(S)).length) miss.push('시간표');
  if (![0, 1].some(ready)) miss.push('학기 기간');
  $('goMsg').textContent = miss.length ? `먼저 넣어 주세요: ${miss.join(', ')}` : '';
  if (miss.length) return;
  semIdx = pickSem(); rebuild(); goToday(); setView('week');
};

/* ========== 자리가 없어진 기록 ========== */
function openLost() {
  const dlg = $('lostDlg'), list = lostRecords(S);
  if (!list.length) { dlg.close(); return; }
  const Ms = [0, 1].map(i => build(S, i));
  dlg.innerHTML = `<h3>자리가 없어진 기록</h3><p class="hint">시간표나 휴일이 바뀌어 원래 수업이 없어졌습니다. 옮길 수업을 고르거나 지우세요. 그대로 두어도 사라지지 않습니다.</p>
    ${list.map((x, i) => { const to = Ms.flatMap(m => m.byClass[x.cls] || []).filter(L => !rec(L.id).done && !rec(L.id).hold);
      return `<div class="pitem"><div class="pmain"><b>${esc(x.cls)}</b> ${mdDow(x.date)} ${x.p}교시 ${x.done ? '✔ 완료' : ''}<div>${esc(x.text) || '(내용 없음)'}</div>
      <div class="row">${to.length ? `<select data-i="${i}" aria-label="옮길 수업"><option value="">옮길 수업 고르기</option>${to.map(L => `<option value="${esc(L.id)}">${mdDow(L.key)} ${L.p}교시</option>`).join('')}</select>` : ''}<button class="mini" data-del="${i}">지우기</button></div></div></div>`; }).join('')}
    <div class="foot"><button class="btn" id="lostClose">닫기</button></div>`;
  $('lostClose').onclick = () => dlg.close();
  dlg.querySelectorAll('select').forEach(s => s.onchange = () => {
    const x = list[+s.dataset.i], own = rec(s.value).text, full = S.get(x.key);
    const text = [own, full.text].filter(Boolean).join('\n');
    S.set(x.key, null);
    setRec(S, s.value, x.done ? { text, done: true, item: x.item || '', title: x.title || '' } : { text });
    save(); refresh(); openLost();
  });
  dlg.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { if (!confirm('이 기록을 지울까요?')) return; S.set(list[+b.dataset.del].key, null); save(); refresh(); openLost(); });
  if (!dlg.open) dlg.showModal();
}

/* ========== 인쇄 · 크게 보기 ========== */
function daySheet(key) {
  const day = M.days.find(d => d.key === key), d = parseD(key), tm = times(), notes = [];
  if (day.useDow !== day.dow) notes.push(`${DOW[day.useDow]}요일 시간표로 수업`);
  for (const p of day.partial) notes.push(`${p.reason}: ${p.classes.join(', ')} 수업 없음`);
  const rows = day.lessons.map(L => {
    const r = rec(L.id), custom = r.text && r.text !== defaultText(S, M, L);
    const content = (r.hold ? '[다음 시간으로 밀림] ' : '') + (custom ? r.text : titleOf(M, L)), detail = custom ? '' : detailOf(S, M, L);
    return `<tr><td><b>${L.p}교시</b><small>${esc(tm[L.p] || '')}</small></td><td><span class="ps-badge" style="--c:${colorOf(L.cls)}">${esc(L.cls)}</span></td><td>${L.no}차시</td>
      <td><div class="ps-content">${esc(content) || '&nbsp;'}</div>${detail ? `<div class="ps-detail">${esc(detail)}</div>` : ''}<div class="ps-memo"></div></td><td><span class="ps-box">${r.done ? '✔' : ''}</span></td></tr>`;
  }).join('');
  return `<div class="ps-head"><div><div class="ps-date">${d.getMonth() + 1}월 ${d.getDate()}일 ${DOW[day.dow]}요일</div><div class="ps-sub">오늘의 수업 진도 · 수업 ${day.lessons.length}개</div></div>${flower('ps-char')}</div>
    ${notes.map(n => `<div class="ps-note">${esc(n)}</div>`).join(' ')}
    <table class="ps-table"><thead><tr><th style="width:70px">교시</th><th style="width:58px">반</th><th style="width:56px">차시</th><th>수업 내용 · 메모</th><th style="width:54px">완료</th></tr></thead><tbody>${rows}</tbody></table>
    <div class="ps-foot">✿ 모두의 진도표</div>`;
}
function printDay(key) { $('printSheet').innerHTML = `<div class="ps-small">${daySheet(key)}</div>`; window.print(); }
let bigView = null;
function fitBig() {
  if (!bigView) return;
  const page = bigView.querySelector('.bv-page'), body = bigView.querySelector('.bv-body');
  let k = 1;
  const apply = () => { body.style.width = 500 / k + 'px'; body.style.minHeight = 707 / k + 'px'; body.style.transform = `scale(${k})`; };
  apply();
  while (body.offsetHeight * k > 708 && k > .4) { k -= .02; apply(); }
  page.style.transform = `translate(-50%, -50%) scale(${Math.min(bigView.clientWidth / 500, bigView.clientHeight / 707)})`;
}
function openBig(key) {
  closeBig();
  bigView = document.createElement('div'); bigView.className = 'bigview';
  bigView.innerHTML = `<div class="bv-page"><div class="bv-body">${daySheet(key)}</div></div><button class="bv-close" aria-label="닫기">✕</button>`;
  document.body.appendChild(bigView); document.body.style.overflow = 'hidden';
  bigView.querySelector('.bv-close').onclick = () => history.back();
  history.pushState({ big: true }, ''); // 휴대폰 '뒤로' 단추로도 닫히게
  if (bigView.requestFullscreen) bigView.requestFullscreen().catch(() => {});
  fitBig(); if (document.fonts) document.fonts.ready.then(fitBig);
}
function closeBig() {
  if (!bigView) return;
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  bigView.remove(); bigView = null; document.body.style.overflow = '';
}
window.addEventListener('popstate', closeBig);
window.addEventListener('keydown', e => { if (e.key === 'Escape' && bigView) history.back(); });
function withNextDay(verb, fn) {
  const n = M.days.find(d => d.key >= TODAY && d.lessons.length);
  if (!n) return toast('남아 있는 수업이 없어요.');
  if (n.key !== TODAY) toast(`오늘은 수업이 없어서 다음 수업일(${mdDow(n.key)})을 ${verb}.`);
  fn(n.key);
}
$('btnPrint').onclick = () => withNextDay('인쇄해요', printDay);
$('btnBig').onclick = () => withNextDay('보여 드려요', openBig);

/* ========== 구글 시트 동기화 ========== */
const SYNC_KEY = KEY + '-sync-url';
let syncUrl = local(SYNC_KEY) || '', syncState = '', syncedAt = 0, syncTimer, retryTimer, syncing = false, again = false;
const hm = t => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
function showSaved() {
  $('saved').textContent = !syncUrl ? (updatedAt ? `이 기기에 저장됨 ${hm(updatedAt)}` : '') : syncState === 'saving' ? '☁ 저장 중…' : syncState === 'fail' ? '⚠ 시트에 연결 안 됨 (이 기기에 보관 중)' : syncState === 'ok' ? `☁ 구글 시트 저장됨 ${hm(syncedAt)}` : '☁ 연결 중…';
  $('saved').style.color = syncUrl && syncState === 'fail' ? 'var(--late)' : '';
}
function scheduleSync(ms = 1500) { if (syncUrl) { clearTimeout(syncTimer); syncTimer = setTimeout(pushSync, ms); } }
async function pushSync() {
  if (!syncUrl) return;
  if (syncing) { again = true; return; }
  syncing = true; syncState = 'saving'; showSaved(); clearTimeout(retryTimer);
  const url = syncUrl;
  try {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ app: APP, v: 1, items: S.items }) });
    const j = await res.json();
    if (!j || !j.items) throw new Error('bad response');
    if (S.merge(j.items)) {
      local(KEY, JSON.stringify({ items: S.items }));
      if (!M.days.length) { semIdx = pickSem(); rebuild(); goToday(); }
      refresh(true);
    }
    syncState = 'ok'; syncedAt = Date.now();
  } catch (e) { syncState = 'fail'; if (syncUrl) retryTimer = setTimeout(pushSync, 30000); }
  syncing = false; showSaved();
  if (again) { again = false; pushSync(); }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) scheduleSync(0); });
window.addEventListener('online', () => scheduleSync(0));
$('btnSync').onclick = () => { $('syncUrlIn').value = syncUrl; $('syncTest').textContent = $('copyMsg').textContent = ''; $('syncHow').open = !syncUrl; $('syncDlg').showModal(); };
$('syncCancel').onclick = () => $('syncDlg').close();
$('syncOff').onclick = () => { syncUrl = ''; local(SYNC_KEY, null); clearTimeout(retryTimer); clearTimeout(syncTimer); showSaved(); $('syncDlg').close(); };
$('copyGs').onclick = async () => {
  try { await navigator.clipboard.writeText(await (await fetch('google-apps-script.gs', { cache: 'no-store' })).text()); $('copyMsg').textContent = '✔ 복사했어요'; }
  catch (e) { $('copyMsg').innerHTML = '복사하지 못했어요. <a href="google-apps-script.gs" target="_blank">코드를 열어서</a> 직접 복사하세요.'; }
};
$('syncSave').onclick = async () => {
  const url = $('syncUrlIn').value.trim(), out = $('syncTest');
  if (!/^https:\/\/script\.google\.com\/(a\/macros\/[^/]+|macros)\/s\/[^/]+\/exec$/.test(url)) { out.textContent = '웹 앱 주소(https://script.google.com/…/exec)를 넣어 주세요.'; return; }
  out.textContent = '연결해 보는 중…';
  let j = null; try { j = await (await fetch(url)).json(); } catch (e) {}
  if (!j || j.app !== APP) { out.textContent = "연결하지 못했어요. 이 앱의 코드를 붙여 넣었는지, 액세스 권한을 '모든 사용자'로 했는지 확인해 주세요."; return; }
  syncUrl = url; local(SYNC_KEY, url); syncState = ''; $('syncDlg').close(); pushSync();
};

/* ========== 백업 · 새 학년도 · 설치 ========== */
function exportFile() {
  const d = new Date(), a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: APP, v: 1, savedAt: d.toISOString(), items: S.items })], { type: 'application/json' }));
  a.download = `모두의진도표_${ymd(d)}_${pad(d.getHours())}${pad(d.getMinutes())}.json`;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
$('btnExport').onclick = exportFile;
$('btnImport').onclick = () => $('fileInput').click();
$('fileInput').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  let j = null; try { j = JSON.parse(await f.text()); } catch (x) {}
  e.target.value = '';
  if (!j || j.app !== APP || !j.items) return alert('모두의 진도표 백업 파일이 아니에요.');
  if (!confirm(`${hm(j.savedAt)}에 저장한 백업으로 바꿀까요? 지금 내용은 백업 내용으로 바뀝니다.`)) return;
  local(UNDO_KEY, JSON.stringify({ label: '백업 불러오기', items: S.items }));
  S.replaceAll(j.items); draft = null; save(); semIdx = pickSem(); rebuild(); goToday(); refresh(); toast('백업을 불러왔어요.');
};
$('btnNewYear').onclick = () => {
  if (!confirm('새 학년도를 시작할까요?\n지금 내용은 백업 파일로 받아 두고, 학사일정, 시간표, 공통 계획, 수업 기록을 모두 비웁니다.\n연결한 구글 시트의 내용도 함께 비워집니다.')) return;
  exportFile();
  local(UNDO_KEY, JSON.stringify({ label: '새 학년도 시작', items: S.items }));
  for (const k in S.items) if (k !== 'times') S.set(k, null);
  draft = null; schedAll = null; ttSem = 0; ttFrom = ''; save(); semIdx = 0; refresh(); window.scrollTo(0, 0); toast('비웠어요. 새 학사일정부터 올려 주세요.');
};
if (window.chrome && window.chrome.webview) { $('pcHint').hidden = false; $('guideLink').href = 'guide.html#pc'; } // PC 프로그램(desktop/) 안에서 열렸을 때
let installEv = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEv = e; $('btnInstall').hidden = false; });
$('btnInstall').onclick = () => { if (installEv) { installEv.prompt(); installEv = null; $('btnInstall').hidden = true; } };

let toastTimer;
function toast(msg) {
  let t = document.querySelector('.toast');
  if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.textContent = msg; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 3000);
}

/* ========== 보기 전환 · 시작 ========== */
const VIEWS = { week: ['weekView', 'btnWeek', renderWeek], class: ['classView', 'btnClass', renderGrade], cal: ['calView', 'btnCal', renderCal], plan: ['planView', 'btnPlan', renderPlan], setup: ['setupView', 'btnSetup', renderSetup] };
for (const k in VIEWS) { const [section, btn, render] = VIEWS[k]; VIEWS[k] = { section, btn, render }; $(btn).onclick = () => setView(k); }
function setView(v) {
  if (view === 'setup' && v !== 'setup' && draft) { applyDraft(); toast('고친 시간표를 저장했어요.'); }
  view = v;
  for (const k in VIEWS) { $(VIEWS[k].section).hidden = k !== v; $(VIEWS[k].btn).classList.toggle('on', k === v); }
  refresh();
}
semIdx = pickSem(); rebuild(); goToday();
setView(M.days.length ? 'week' : 'setup');
showSaved(); if (syncUrl) pushSync();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
window.addEventListener('resize', () => { fitBig(); setTopH(); if (!$(VIEWS[view].section).hidden) growAll($(VIEWS[view].section)); });
