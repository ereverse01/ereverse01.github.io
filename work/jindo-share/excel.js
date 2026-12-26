'use strict';
/* 학사일정·시간표 엑셀 읽기 (수업 진도 달력에서 가져옴). core.js 의 날짜 도우미를 같이 씀.
   파일은 이 브라우저 안에서만 읽고 어디에도 보내지 않는다. */

/* ========== 엑셀 → 칸 배열 ========== */
function sheetGrid(ws) {
  if (!ws || !ws['!ref']) return [];
  const R = XLSX.utils.decode_range(ws['!ref']);
  const g = [];
  for (let r = 0; r <= R.e.r; r++) {
    const row = [];
    for (let c = 0; c <= Math.min(R.e.c, 80); c++) {
      const cell = ws[XLSX.utils.encode_cell({ r, c })];
      let v = null;
      if (cell && cell.v != null && cell.v !== '') {
        if (cell.t === 'n' && cell.z && XLSX.SSF.is_date(cell.z)) { const p = XLSX.SSF.parse_date_code(cell.v); v = { y: p.y, m: p.m, d: p.d }; }
        else if (cell.t === 'n') v = cell.v;
        else if (cell.t === 'b') v = null;
        else v = clean(cell.w != null && cell.t !== 's' ? cell.w : cell.v);
        if (v === '') v = null;
      }
      row.push(v);
    }
    g.push(row);
  }
  return g;
}
const isStr = v => typeof v === 'string';
const WD_RE = /^\s*(월|화|수|목|금|토)\s*(요일)?\s*$/;
const WD_IDX = { '월':1,'화':2,'수':3,'목':4,'금':5,'토':6 };

// 한 줄에서 '월 화 수 목 금' 열 위치 찾기 (앞의 '월(月)' 열과 구별)
function findDayCols(row) {
  const pos = {};
  row.forEach((v, c) => { if (isStr(v)) { const m = v.match(WD_RE); if (m) (pos[m[1]] ||= []).push(c); } });
  if (!pos['화'] || !pos['수'] || !pos['목']) return null;
  const tue = pos['화'][0];
  const mon = (pos['월'] || []).filter(c => c < tue).pop();
  if (mon == null) return null;
  const cols = { 1: mon, 2: tue };
  let last = tue;
  for (const [w, n] of [['수',3],['목',4],['금',5],['토',6]]) {
    const c = (pos[w] || []).find(c => c > last);
    if (c == null) { if (n <= 5) return null; break; }
    cols[n] = c; last = c;
  }
  const monthCol = (pos['월'] || []).find(c => c < mon);
  return { cols, monthCol };
}

/* ========== 학사일정 해석 ========== */
const HOLI_RE = /공휴일|대체\s*휴일|휴업|방학(?!식)|설날|설\s*연휴|추석|성탄|크리스마스|신정|개천절|한글날|광복절|3\.?\s*1\s*절|삼일절|어린이날|현충일|부처님|석가탄신|제헌절|선거일|재보궐\s*선거|지방\s*선거|대통령\s*선거|국회의원\s*선거/;
const EXAM_RE = /(중간|기말|정기|지필)\s*(고사|평가|시험)|학력\s*평가|모의\s*평가|대학수학능력시험|수능\s*(시험|일)|^수능$/;
const TRIP_RE = /현장\s*체험\s*학습|수학여행|수련회|소풍|체험\s*학습/;
const SWAP_RE = /([월화수목금])\s*요일\s*(수업|시간표)/;

function parseGrades(line) {
  let m = line.match(/([1-6](?:\s*[,·~\-]\s*[1-6])*)\s*학년/);
  if (!m) m = line.match(/(?:고사|평가|시험)\s*\(\s*([1-6](?:\s*,\s*[1-6])*)\s*\)/);
  if (!m) return null;
  const s = m[1];
  const r = s.match(/([1-6])\s*[~\-]\s*([1-6])/);
  if (r) { const out = []; for (let g = +r[1]; g <= +r[2]; g++) out.push(g); return out; }
  return [...new Set(s.match(/[1-6]/g).map(Number))];
}
const shortReason = t => (clean(t).replace(/\s+/g, ' ').replace(/\([^)]*\)?/g, '').trim() || clean(t)).slice(0, 14);

function classifyLine(line) {
  // 수업이 없는 행사면 {grades, reason} 반환
  const hrs = line.match(/\(\s*(\d)\s*\)\s*$/);
  if (HOLI_RE.test(line) || EXAM_RE.test(line) || TRIP_RE.test(line) || (hrs && +hrs[1] >= 6))
    return { grades: parseGrades(line), reason: shortReason(line) };
  return null;
}

function parseScheduleWB(wb, fileName) {
  // 학년도 후보: 파일 이름·시트 제목·올해 앞뒤. 날짜와 요일이 맞는 해를 고름
  const now = new Date(), thisY = now.getMonth() < 2 ? now.getFullYear() - 1 : now.getFullYear();
  const fy = String(fileName).match(/(20\d\d)/);
  const hidden = (wb.Workbook && wb.Workbook.Sheets || []).map(s => s.Hidden);
  const results = [];
  wb.SheetNames.forEach((name, i) => {
    const g = sheetGrid(wb.Sheets[name]);
    const cand = [];
    for (const row of g.slice(0, 6)) for (const v of row) if (isStr(v)) { const m = v.match(/(20\d\d)\s*학년도/); if (m) cand.push(+m[1]); }
    if (fy) cand.push(+fy[1]);
    cand.push(thisY, thisY + 1, thisY - 1);
    let best = null;
    for (const y of [...new Set(cand)]) {
      let res; try { res = parseScheduleGrid(g, y); } catch (e) { continue; }
      const n = Object.keys(res.days).length;
      if (n && (!best || n > best.n)) best = { name, hidden: !!hidden[i], year: y, ...res, n };
    }
    if (best) results.push(best);
  });
  // 보이는 시트 중 날짜를 가장 많이 읽은 시트 (같으면 앞쪽)
  results.sort((a, b) => (a.hidden - b.hidden) || (b.n - a.n));
  return { year: results[0] ? results[0].year : thisY, results };
}

function parseScheduleGrid(g, Y) {
  const days = {}, sections = [];
  const headers = [];
  g.forEach((row, r) => { const h = findDayCols(row); if (h) headers.push({ r, ...h }); });
  const yOf = m => (m >= 3 ? Y : Y + 1);

  headers.forEach((H, hi) => {
    const endRow = hi + 1 < headers.length ? headers[hi + 1].r - 1 : g.length - 1;
    const wds = Object.keys(H.cols).map(Number).sort((a, b) => a - b);
    const block = {};
    wds.forEach((w, i) => {
      const s = H.cols[w];
      const e = i + 1 < wds.length ? H.cols[wds[i + 1]] - 1 : s + (H.cols[wds[i]] - H.cols[wds[i - 1]]) - 1;
      block[w] = { s, e };
    });
    const firstCol = H.cols[1];
    // 학년별 수업/실수업 칸
    const hrow = g[H.r], above = g[H.r - 1] || [];
    const countCols = {};
    for (const w of wds) {
      countCols[w] = [];
      for (let c = block[w].s + 1; c <= block[w].e; c++) {
        const v = hrow[c];
        if (!isStr(v)) continue;
        const kind = /^실\s*수업$/.test(v) ? 'real' : /^수업(일)?$/.test(v) ? 'school' : null;
        if (!kind) continue;
        let gl = null;
        for (let cc = c; cc >= block[w].s; cc--) if (isStr(above[cc])) { gl = above[cc]; break; }
        const grades = gl ? parseGrades(gl.includes('학년') ? gl : gl + '학년') : null;
        countCols[w].push({ c, kind, grades });
      }
    }
    const skipCols = w => new Set([block[w].s, ...countCols[w].map(x => x.c)]);
    // 학기 이름 / 첫 달
    let secName = '', firstMonth = null;
    for (let r = H.r - 1; r >= Math.max(0, H.r - 3); r--) for (const v of g[r] || []) if (isStr(v) && /학기/.test(v)) {
      if (!secName) { const m = v.match(/([12])\s*학기/); secName = m ? m[1] + '학기' : ''; const mm = v.match(/\(\s*(\d{1,2})\s*[.\/]\s*\d{1,2}/); if (mm) firstMonth = +mm[1]; }
    }
    // 날짜 줄 찾기
    const dateRows = [];
    let prevMon = null, curMonth = firstMonth;
    for (let r = H.r + 1; r <= endRow; r++) {
      const row = g[r] || [];
      if (H.monthCol != null && typeof row[H.monthCol] === 'number' && row[H.monthCol] >= 1 && row[H.monthCol] <= 12) curMonth = row[H.monthCol];
      // 왼쪽 이름표가 글자(예: '수업','통계')면 날짜 줄이 아님
      let label = false;
      for (let c = 0; c < firstCol; c++) if (c !== H.monthCol && isStr(row[c]) && !/^\d+$/.test(row[c])) label = true;
      if (label) continue;
      const ent = [];
      for (const w of wds) {
        const v = row[block[w].s];
        let e = null;
        if (typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 31) e = { d: v };
        else if (v && typeof v === 'object') e = { m: v.m, d: v.d, y: v.y };
        else if (isStr(v)) {
          let m = v.match(/^(\d{1,2})\s*[\/.]\s*(\d{1,2})\.?$/);
          if (m) e = { m: +m[1], d: +m[2] };
          else if ((m = v.match(/^(\d{1,2})\s*일?$/))) e = { d: +m[1] };
        }
        if (e) ent.push({ w, ...e });
      }
      if (ent.length < 3) continue;
      const match = mon => mon.getDay() === 1 && ent.every(e => { const d = addDays(mon, e.w - 1); return d.getDate() === e.d && (!e.m || d.getMonth() + 1 === e.m); });
      let mon = null;
      const ex = ent.find(e => e.m);
      if (ex) { const d = new Date(ex.y || yOf(ex.m), ex.m - 1, ex.d); mon = addDays(d, -(ex.w - 1)); if (!match(mon)) mon = null; }
      if (!mon && prevMon) for (let k = 1; k <= 10 && !mon; k++) { const c = addDays(prevMon, 7 * k); if (match(c)) mon = c; }
      if (!mon && curMonth) for (const mm of [curMonth, curMonth - 1 || 12]) {
        const e = ent[0]; const c = addDays(new Date(yOf(mm), mm - 1, e.d), -(e.w - 1));
        if (!mon && match(c)) mon = c;
      }
      if (!mon) continue;
      prevMon = mon;
      dateRows.push({ r, mon, ent });
    }
    // 각 날짜 정보
    let secDays = [];
    dateRows.forEach((DR, i) => {
      const stop = Math.min(i + 1 < dateRows.length ? dateRows[i + 1].r : endRow + 1, DR.r + 4);
      for (const e of DR.ent) {
        const w = e.w;
        if (w > 5) continue;
        const key = ymd(addDays(DR.mon, w - 1));
        const skip = skipCols(w);
        const lines = [];
        for (let r = DR.r; r < stop; r++) for (let c = block[w].s; c <= block[w].e; c++) {
          if (r === DR.r && skip.has(c)) continue;
          if (skip.has(c) && c !== block[w].s) continue;
          const v = (g[r] || [])[c];
          if (isStr(v) && !/^[\d\s.\/=+\-()]+$/.test(v)) {
            const ls = v.split('\n').map(s => s.trim()).filter(Boolean);
            ls.forEach((s, j) => { if (j && /^\d+\s*일(차)?$/.test(s)) lines[lines.length - 1] += ' ' + s; else lines.push(s); });
          }
        }
        const info = { wd: w, ev: [...new Set(lines)], swap: 0, offAll: '', off: {}, cnt: 0 };
        for (const ln of info.ev) {
          const sm = ln.match(SWAP_RE);
          if (sm && WD_IDX[sm[1]] !== w) info.swap = WD_IDX[sm[1]];
        }
        const setOff = (grades, why) => { if (!grades) info.offAll ||= why; else for (const gg of grades) info.off[gg] ||= why; };
        let kwReason = '';
        for (const ln of info.ev) { const k = classifyLine(ln); if (k) { setOff(k.grades, k.reason); kwReason ||= k.reason; } }
        // 수업/실수업 숫자
        const cc = countCols[w];
        if (cc.length) {
          info.cnt = 1;
          const why = kwReason || (info.ev[0] ? shortReason(info.ev[0]) : '수업 없음');
          const sch = {}, real = {};
          for (const x of cc) {
            const v = (g[DR.r] || [])[x.c];
            if (typeof v !== 'number') continue;
            for (const gg of (x.grades || [1, 2, 3])) (x.kind === 'real' ? real : sch)[gg] = v;
          }
          const gs = new Set([...Object.keys(sch), ...Object.keys(real)].map(Number));
          for (const gg of gs) {
            if (sch[gg] === 0) setOff([gg], why);
            else if (real[gg] === 0 && !info.swap) setOff([gg], why);
          }
          // 모든 학년이 빠지면 전체 휴일로
          if (gs.size && [...gs].every(gg => info.off[gg])) { info.offAll ||= info.off[[...gs][0]]; }
        }
        days[key] = info;
        secDays.push(key);
      }
    });
    secDays.sort();
    const school = secDays.filter(k => !days[k].offAll);
    if (school.length) sections.push({ name: secName || `${sections.length + 1}학기`, start: school[0], end: school[school.length - 1] });
  });
  return { days, sections };
}

/* ========== 시간표 해석 ========== */
function parseTimetableWB(wb) {
  const out = [];
  for (const name of wb.SheetNames) {
    const g = sheetGrid(wb.Sheets[name]);
    g.forEach((row, r) => {
      const h = findDayColsTT(row);
      if (!h) return;
      let tname = '';
      for (let c = h.cols[1] - 1; c >= 0; c--) if (isStr(row[c]) && !/교시|요일|시간|구분|^교사명$/.test(row[c])) { tname = row[c]; break; }
      const grid = {}; let found = 0, miss = 0;
      for (let rr = r + 1; rr < g.length && miss < 2; rr++) {
        const rw = g[rr] || [];
        if (findDayColsTT(rw)) break;
        let p = null;
        for (let c = 0; c < h.cols[1]; c++) {
          const v = rw[c];
          if (typeof v === 'number' && v >= 1 && v <= 10) p = v;
          else if (isStr(v)) { const m = v.match(/^(\d{1,2})\s*교시/) || v.match(/^(\d{1,2})$/); if (m) p = +m[1]; }
          if (p) break;
        }
        if (!p) { miss++; continue; }
        miss = 0; found++;
        for (let w = 1; w <= 5; w++) {
          const v = rw[h.cols[w]];
          if (v == null) continue;
          const lab = classLabel(typeof v === 'object' ? `${v.m}-${v.d}` : String(v));
          if (lab) (grid[w] ||= {})[p] = lab;
        }
      }
      if (found) out.push({ name: tname || name, grid });
    });
  }
  return out;
}
function findDayColsTT(row) {
  const pos = {};
  row.forEach((v, c) => { if (isStr(v)) { const m = v.match(WD_RE); if (m && !pos[m[1]]) pos[m[1]] = c; } });
  if (!(pos['월'] < pos['화'] && pos['화'] < pos['수'] && pos['수'] < pos['목'] && pos['목'] < pos['금'])) return null;
  return { cols: { 1: pos['월'], 2: pos['화'], 3: pos['수'], 4: pos['목'], 5: pos['금'] } };
}
function classLabel(text) {
  const lines = clean(text).split('\n').map(s => s.trim()).filter(Boolean);
  if (!lines.length) return '';
  const group = lines.find(s => /^[A-Za-z][1-6]$/.test(s));
  if (group) return group.toUpperCase();
  for (const s of lines) {
    let m = s.match(/(?:^|\D)([1-6])\s*-\s*(\d{1,2})(?:\D|$)/); if (m) return `${m[1]}-${+m[2]}`;
    m = s.match(/([1-6])\s*학년\s*(\d{1,2})\s*반/); if (m) return `${m[1]}-${+m[2]}`;
    m = s.match(/(?:^|\D)([1-6]\d{2})(?:\D|$)/); if (m) return m[1];
  }
  return lines[0].slice(0, 8);
}

