// 명렬 파일 읽기 (xlsx, xls, hwpx, csv). 학생 이름이 들어 있으니 이 브라우저 안에서만 읽고 어디에도 보내지 않는다. 바깥 라이브러리도 쓰지 않는다.
(function (root) {
  async function unzip(buf) {
    const v = new DataView(buf), u = new Uint8Array(buf), dec = new TextDecoder();
    let e = buf.byteLength - 22;
    while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('엑셀 파일을 읽지 못했어요. 암호가 걸린 파일이면 암호를 풀고 다시 올려 주세요.');
    const files = {};
    for (let i = 0, p = v.getUint32(e + 16, true), n = v.getUint16(e + 10, true); i < n; i++) {
      const nl = v.getUint16(p + 28, true), at = v.getUint32(p + 42, true);
      files[dec.decode(u.subarray(p + 46, p + 46 + nl))] = { method: v.getUint16(p + 10, true), size: v.getUint32(p + 20, true), at };
      p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    }
    return async name => {
      const f = files[name]; if (!f) return null;
      const s = f.at + 30 + v.getUint16(f.at + 26, true) + v.getUint16(f.at + 28, true), raw = u.subarray(s, s + f.size);
      return f.method === 0 ? dec.decode(raw) : new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
    };
  }
  const xml = s => new DOMParser().parseFromString(s, 'application/xml');
  const all = (n, t) => [...n.getElementsByTagNameNS('*', t)];
  const colNo = ref => [...ref.replace(/\d/g, '')].reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0) - 1;
  // → [시트의 행들, …]
  async function xlsx(buf) {
    const get = await unzip(buf), wb = await get('xl/workbook.xml');
    if (!wb) throw new Error('엑셀(xlsx) 파일이 아니에요.');
    const text = n => all(n, 't').filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join('');
    const ss = await get('xl/sharedStrings.xml'), strs = ss ? all(xml(ss), 'si').map(text) : [];
    const sty = await get('xl/styles.xml'), dates = new Set();
    if (sty) {
      const x = xml(sty), fmt = {}; all(x, 'numFmt').forEach(f => { fmt[f.getAttribute('numFmtId')] = f.getAttribute('formatCode'); });
      const xfs = all(x, 'cellXfs')[0];
      if (xfs) all(xfs, 'xf').forEach((f, i) => { const id = +f.getAttribute('numFmtId'), c = (fmt[id] || '').replace(/"[^"]*"|\[[^\]]*\]/g, ''); if ((id >= 14 && id <= 17) || id === 22 || /y|d/i.test(c)) dates.add(i); });
    }
    const rel = {}; all(xml(await get('xl/_rels/workbook.xml.rels')), 'Relationship').forEach(r => { rel[r.getAttribute('Id')] = r.getAttribute('Target').replace(/^\/?(xl\/)?/, 'xl/'); });
    const out = [];
    for (const sh of all(xml(wb), 'sheet')) {
      if (/hidden/i.test(sh.getAttribute('state') || '')) continue;   // 숨긴 시트
      const id = sh.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') || sh.getAttribute('r:id'), t = await get(rel[id]);
      if (!t) continue;
      const rows = all(xml(t), 'row').map(r => {
        const row = [];
        all(r, 'c').forEach((c, i) => {
          const ty = c.getAttribute('t'), vv = all(c, 'v')[0], raw = vv ? vv.textContent : '', at = c.getAttribute('r') ? colNo(c.getAttribute('r')) : i;
          let s = ty === 's' ? strs[+raw] || '' : ty === 'inlineStr' ? text(c) : ty === 'e' ? '' : raw;
          if (s && (!ty || ty === 'n') && dates.has(+c.getAttribute('s'))) s = new Date(Date.UTC(1899, 11, 30) + Math.floor(+s) * 864e5).toISOString().slice(0, 10);
          row[at] = s;
        });
        return Array.from(row, x => x || '');
      });
      rows.title = sh.getAttribute('name') || ''; out.push(rows);
    }
    return out;
  }
  function csv(t) {
    const rows = []; let row = [], cur = '', q = false;
    const sep = (t.split('\n')[0].match(/\t/g) || []).length ? '\t' : ',';
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (q) { if (c === '"' && t[i + 1] === '"') { cur += c; i++; } else if (c === '"') q = false; else cur += c; }
      else if (c === '"') q = true;
      else if (c === sep) { row.push(cur); cur = ''; }
      else if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
      else if (c !== '\r') cur += c;
    }
    if (cur || row.length) { row.push(cur); rows.push(row); }
    return rows;
  }
  /* ---------- 옛날 엑셀(xls) ---------- */
  function xls(buf) {
    const v = new DataView(buf), u = new Uint8Array(buf), u16 = p => v.getUint16(p, true), u32 = p => v.getUint32(p, true), ss = 1 << u16(30), END = 0xfffffffa;
    const at = n => (n + 1) * ss, bad = () => new Error('엑셀 파일을 읽지 못했어요. 엑셀에서 열어 xlsx로 저장한 뒤 올려 주세요.');
    const fatSecs = []; for (let k = 0; k < 109; k++) { const x = u32(76 + k * 4); if (x < END) fatSecs.push(x); }
    for (let d = u32(68), g = 0; d < END && g++ < 1000; d = u32(at(d) + ss - 4)) for (let k = 0; k < ss / 4 - 1; k++) { const x = u32(at(d) + k * 4); if (x < END) fatSecs.push(x); }
    const fat = n => u32(at(fatSecs[Math.floor(n / (ss / 4))]) + (n % (ss / 4)) * 4);
    const join = (n, next, get) => { const a = []; for (let g = 0; n < END && g++ < 1e6; n = next(n)) a.push(get(n)); const o = new Uint8Array(a.reduce((t, x) => t + x.length, 0)); let p = 0; a.forEach(x => { o.set(x, p); p += x.length; }); return o; };
    const big = n => join(n, fat, x => u.subarray(at(x), at(x) + ss)), dir = big(u32(48)), dv = new DataView(dir.buffer), ent = [];
    for (let p = 0; p + 128 <= dir.length; p += 128) ent.push({ name: String.fromCharCode(...Array.from({ length: Math.max(0, dv.getUint16(p + 64, true) / 2 - 1) }, (_, k) => dv.getUint16(p + k * 2, true))), start: dv.getUint32(p + 116, true), size: dv.getUint32(p + 120, true) });
    const wb = ent.find(e => /^workbook$/i.test(e.name));
    if (!wb) throw ent.some(e => /^(EncryptedPackage|EncryptionInfo)$/.test(e.name)) ? new Error('암호가 걸린 파일이에요. 엑셀에서 암호를 풀고 다시 올려 주세요.') : ent.some(e => e.name === 'FileHeader') ? new Error('한글(hwp) 파일은 읽지 못해요. 표를 엑셀에 붙여 넣어 저장하거나, 한글에서 hwpx로 저장해 올려 주세요.') : bad();
    let d;
    if (wb.size < u32(56)) { const mini = big(ent[0].start), mf = big(u32(60)), mv = new DataView(mf.buffer); d = join(wb.start, n => mv.getUint32(n * 4, true), n => mini.subarray(n * 64, n * 64 + 64)); } else d = big(wb.start);
    const w = new DataView(d.buffer), R = []; for (let p = 0; p + 4 <= Math.min(d.length, wb.size);) { const l = w.getUint16(p + 2, true); R.push({ t: w.getUint16(p, true), p: p + 4, l, at: p }); p += 4 + l; }
    if (R.some(r => r.t === 0x2f)) throw new Error('암호가 걸린 파일이에요. 엑셀에서 암호를 풀고 다시 올려 주세요.');
    if (!R.length || w.getUint16(R[0].p, true) !== 0x600) throw bad();
    const chars = (p, n, wide) => { let o = ''; for (let k = 0; k < n; k++) o += String.fromCharCode(wide ? w.getUint16(p + k * 2, true) : d[p + k]); return o; };
    const str16 = p => chars(p + 3, w.getUint16(p, true), d[p + 2] & 1);
    const strs = [], fmt = {}, xf = [], sheets = [];
    R.forEach((r, k) => {
      if (r.t === 0x85) sheets.push({ at: w.getUint32(r.p, true), hide: d[r.p + 4] & 3, type: d[r.p + 5], name: chars(r.p + 8, d[r.p + 6], d[r.p + 7] & 1) });
      if (r.t === 0x41e) fmt[w.getUint16(r.p, true)] = str16(r.p + 2);
      if (r.t === 0xe0) xf.push(w.getUint16(r.p + 2, true));
      if (r.t !== 0xfc) return;
      let c = k, p = r.p + 8, end = r.p + r.l; const next = () => { if (!R[c + 1] || R[c + 1].t !== 0x3c) throw bad(); c++; p = R[c].p; end = p + R[c].l; }, skip = n => { while (n > end - p) { n -= end - p; next(); } p += n; };
      for (let m = w.getUint32(r.p + 4, true); m-- > 0;) {
        if (p >= end) next();
        let n = w.getUint16(p, true), f = d[p + 2], o = ''; p += 3; const runs = f & 8 ? w.getUint16(p, true) : 0; if (f & 8) p += 2; const ext = f & 4 ? w.getUint32(p, true) : 0; if (f & 4) p += 4;
        while (n) { if (p >= end) { next(); f = d[p++]; } const z = f & 1 ? 2 : 1, g = Math.min(n, Math.floor((end - p) / z)); o += chars(p, g, f & 1); p += g * z; n -= g; }
        skip(runs * 4 + ext); strs.push(o);
      }
    });
    const isD = xf.map(id => (id >= 14 && id <= 17) || id === 22 || /y|d/i.test((fmt[id] || '').replace(/"[^"]*"|\[[^\]]*\]/g, '')));
    const num = (x, f) => isD[f] ? new Date(Date.UTC(1899, 11, 30) + Math.floor(x) * 864e5).toISOString().slice(0, 10) : String(x);
    const rk = p => { const x = w.getUint32(p, true); let n; if (x & 2) n = w.getInt32(p, true) >> 2; else { const t = new DataView(new ArrayBuffer(8)); t.setUint32(4, x & 0xfffffffc, true); n = t.getFloat64(0, true); } return x & 1 ? n / 100 : n; };
    return sheets.filter(x => !x.hide && !x.type).map(sh => {
      const g = [], put = (p, s) => { const r = w.getUint16(p, true); (g[r] = g[r] || [])[w.getUint16(p + 2, true)] = s; };
      let deep = 0, wait = null;
      for (let k = R.findIndex(r => r.at === sh.at); k >= 0 && k < R.length; k++) {
        const { t, p, l } = R[k];
        if (t === 0x809) deep++; else if (t === 0x0a && !--deep) break;
        if (deep !== 1) continue;   // 시트 안의 차트는 건너뜀
        const f = l >= 6 ? w.getUint16(p + 4, true) : 0;
        if (t === 0xfd) put(p, strs[w.getUint32(p + 6, true)] || ''); else if (t === 0x204) put(p, str16(p + 6)); else if (t === 0x203) put(p, num(w.getFloat64(p + 6, true), f)); else if (t === 0x27e) put(p, num(rk(p + 6), f));
        else if (t === 0xbd) { const row = w.getUint16(p, true), c0 = w.getUint16(p + 2, true); for (let c = 0; c < (l - 6) / 6; c++) (g[row] = g[row] || [])[c0 + c] = num(rk(p + 6 + c * 6), w.getUint16(p + 4 + c * 6, true)); }
        else if (t === 6) { if (w.getUint16(p + 12, true) !== 0xffff) put(p, num(w.getFloat64(p + 6, true), f)); else wait = d[p + 6] === 0 ? p : null; }
        else if (t === 0x207 && wait != null) { put(wait, str16(p)); wait = null; }
      }
      const rows = Array.from(g, r => Array.from(r || [], x => x || '')); rows.title = sh.name; return rows;
    });
  }
  /* ---------- 표가 든 웹 문서(이름만 xls인 파일)·한글 hwpx ---------- */
  function table(trs, cellsOf, spanOf, textOf) {
    const g = []; trs.forEach((tr, r) => { g[r] = g[r] || []; let c = 0; cellsOf(tr).forEach(td => { while (g[r][c] !== undefined) c++; const [cs, rs] = spanOf(td); for (let a = 0; a < rs; a++) for (let b = 0; b < cs; b++) (g[r + a] = g[r + a] || [])[c + b] = a || b ? '' : textOf(td); c += cs; }); });
    return Array.from(g, r => Array.from(r || [], x => x || ''));
  }
  function html(t) {
    const doc = new DOMParser().parseFromString(t, 'text/html'), one = [];
    [...doc.querySelectorAll('table')].filter(x => !x.querySelector('table')).forEach(x => one.push(...table([...x.rows], r => [...r.cells], d => [d.colSpan || 1, Math.max(1, d.rowSpan)], d => d.textContent)));
    return [one];
  }
  async function hwpx(buf) {
    const get = await unzip(buf), out = [];
    for (let k = 0; k < 50; k++) {
      const t = await get('Contents/section' + k + '.xml'); if (!t) break;
      const kid = (n, name) => [...n.children].filter(x => x.localName === name), one = [];
      all(xml(t), 'p').filter(p => p.parentNode.localName === 'sec').forEach(p => {
        const tb = all(p, 'tbl'); if (!tb.length) { one.push([all(p, 't').map(x => x.textContent).join('')]); return; }
        tb.forEach(b => one.push(...table(kid(b, 'tr'), r => kid(r, 'tc'), d => { const x = kid(d, 'cellSpan')[0]; return x ? [+x.getAttribute('colSpan') || 1, +x.getAttribute('rowSpan') || 1] : [1, 1]; }, d => all(d, 't').map(x => x.textContent).join(''))));
      });
      out.push(one);
    }
    return out;
  }
  /* ---------- 표에서 반과 학생 찾기 ---------- */
  const flat = s => s.replace(/ /g, ''), isHead = s => /^(학생)?(한글)?(이름|성명|학생명)$/.test(flat(s).replace(/[(（[].*$/, '')), isName = s => /^[가-힣]{2,5}$/.test(flat(s));
  const isNo = s => /^(번호|번|연번|순|순번|출석번호|no\.?)$/i.test(flat(s)), int = s => /^\d{1,3}$/.test(s || '') ? +s : 0;
  // 글 속의 반 표시: '1-3', '1학년 3반' (날짜·학기는 아님)
  const mark = s => { const m = String(s).match(/(?<![\d.\-/])([1-3])\s*(?:학년\s*0?(\d{1,2})\s*(?:반|$)|[-_]\s*0?(\d{1,2})(?![\d\-.]|\s*학기))/); const n = m && +(m[2] || m[3]); return n ? m[1] + '-' + n : ''; };
  // 반 칸·시트 이름: '103'도 1-3으로 봄
  const clsOf = s => { const m = String(s).trim().match(/^([1-3])(\d{2})(?:반)?$/); return mark(s) || (m && +m[2] ? m[1] + '-' + +m[2] : ''); };
  const gradeOf = s => (String(s).match(/(?<!\d)([1-3])\s*학년(?!도)/) || [])[1] || '';
  const notPupil = s => !/[가-힣A-Za-z]/.test(s) || s.length > 30 || isHead(s) || /학년|학급|명렬|명단|담임|합계|총계|재적|인원|선생님|^\d+\s*(명|반)/.test(s) || /^(계|소계|총|남|여|남자|여자|이상|끝|번호|비고)$/.test(flat(s)) || !!mark(s);
  const uneven = () => new Error('여러 반이 한 파일에 있는데 몇 반인지 표시를 찾지 못했어요. 담임반만 남기거나 ‘학년’, ‘반’ 열을 넣어 주세요.');
  // 필요한 열만 남기고 번호 순으로 → {head, rows, name(이름 열), no(번호 열 또는 -1)}
  function build(head, rows, name) {
    const w = Math.max(head.length, ...rows.map(r => r.length)), use = [];
    for (let c = 0; c < w; c++) if (rows.some(r => r[c])) use.push(c);
    let no = use.findIndex(c => /^(번호|출석번호)$/.test(flat(head[c] || ''))); if (no < 0) no = use.findIndex(c => isNo(head[c] || ''));   // '연번'과 '번호'가 다 있으면 번호
    if (no < 0) no = use.findIndex(c => c !== name && rows.every(r => /^\d{1,3}$/.test(r[c] || '')));
    return { head: use.map((c, i) => head[c] || (c === name ? '이름' : i === no ? '번호' : '')), rows: rows.map(r => use.map(c => r[c] || '')), name: use.indexOf(name), no };
  }
  const byNo = r => { if (r.no >= 0 && r.rows.every(x => /^\d+$/.test(x[r.no])) && new Set(r.rows.map(x => r.no >= 0 && x[r.no])).size === r.rows.length) r.rows.sort((a, b) => a[r.no] - b[r.no]); return r; };
  // 한 시트 → [{cls: '1-3' · ''(표시 없음) · '?'(다른 반 같은데 표시 없음), head, rows, name, no}]
  // 표가 위아래로 이어지거나(쪽마다 제목·머리글), 옆으로 나란하거나, 반마다 한 열씩인 모양을 모두 다룸
  function blocks(src) {
    const g = src.map(r => Array.from(r, x => String(x || '').replace(/\s+/g, ' ').trim())), title = src.title || '', w = Math.max(0, ...g.map(r => r.length));
    const labels = (r, gr) => r.map((x, c) => ({ c, k: mark(x) || (/^\(?0?\d{1,2}\s*반\)?$/.test(x) && gr ? gr + '-' + parseInt(x.replace(/\D/g, ''), 10) : '') })).filter(x => x.k);
    let spans = [], strict = false;
    const headSpans = r => {
      const n = r.map((x, c) => isHead(x) ? c : -1).filter(c => c >= 0); if (n.length === 1) return [{ a: 0, b: w, name: n[0], head: r }];
      let off = 0; while (n[0] - off - 1 >= 0 && r[n[0] - off - 1] && r[n[0] - off - 1] === r[n[1] - off - 1]) off++;
      return n.map((c, i) => { const a = c - off, b = i + 1 < n.length ? n[i + 1] - off : w; return { a, b, name: c - a, head: r.slice(a, b) }; });
    };
    const anyHead = g.some(r => r.some(isHead));
    let grade = gradeOf(title);
    if (!anyHead) {
      strict = true;
      // '1 홍길동'처럼 번호와 이름이 한 칸이면 나눔
      let gr = grade; const cols = g.findIndex(r => { gr = r.map(gradeOf).filter(Boolean).pop() || gr; return labels(r, gr).length > 1; });
      if (cols >= 0) {   // 반마다 한 열(또는 몇 열)씩
        const L = labels(g[cols], gr), num = g.slice(cols + 1).length && [...Array(L[0].c).keys()].find(c => g.slice(cols + 1).filter(r => int(r[c])).length > 1);
        const out = L.map((x, i) => {
          const b = i + 1 < L.length ? L[i + 1].c : Math.max(x.c + 1, Math.min(w, x.c + (L[1].c - L[0].c))), body = [];
          const cut = s => (s || '').replace(/^\d{1,5}[.)\s-]*(?=[가-힣])/, ''), cnt = Array.from({ length: b - x.c }, (_, k) => g.slice(cols + 1).filter(r => isName(cut(r[x.c + k])) && !notPupil(cut(r[x.c + k]))).length), c = x.c + cnt.indexOf(Math.max(...cnt));
          for (const r of g.slice(cols + 1)) { if (labels(r, gr).length > 1) throw uneven(); const s = cut(r[c]); if (!isName(s) || notPupil(s)) continue; const lead = (r[c].match(/^\d{1,3}(?=\D)/) || [])[0]; body.push([lead || (c > x.c && int(r[c - 1]) ? r[c - 1] : num !== undefined && num !== 0 || num === 0 ? r[num] || '' : ''), s]); }
          return body.length && { ...build(['번호', '이름'], body, 1), cls: x.k };
        }).filter(Boolean);
        if (out.length) return out;
      }
      const joined = g.filter(r => r.some(x => /^\d{1,5}[.)\s-]*[가-힣]{2,5}$/.test(x) && !notPupil(x.replace(/^\d+[.)\s-]*/, '')))).length;
      if (joined > 1 && joined > g.filter(r => r.some(x => isName(x) && !notPupil(x))).length) g.forEach((r, i) => { const c = r.findIndex(x => /^\d{1,5}[.)\s-]*[가-힣]{2,5}$/.test(x)); if (c >= 0) { const m = r[c].match(/^(\d+)[.)\s-]*(.+)$/); g[i] = [...r.slice(0, c), m[1], m[2], ...r.slice(c + 1)]; } });
      const W = Math.max(0, ...g.map(r => r.length)), cnt = Array.from({ length: W }, (_, c) => g.filter(r => isName(r[c] || '') && !notPupil(r[c])).length), name = cnt.indexOf(Math.max(...cnt));
      if (!W || cnt[name] < 2) throw new Error('이름이 있는 열을 찾지 못했어요. 첫 줄에 ‘번호’, ‘이름’을 적어 주세요.');
      spans = [{ a: 0, b: W, name, head: [], k: '' }];
    }
    const groups = []; let pend = [];   // pend: 아직 학생이 나오지 않은 반 표시 줄
    const key = () => {
      if (!pend.length) return; const L = pend[pend.length - 1]; pend = [];
      spans.forEach(s => { const own = L.find(x => x.c >= s.a && x.c < s.b); if (own) s.k = own.k; else if (L.length === 1) s.k = L[0].k; else return; s.fresh = true; });
    };
    g.forEach(r => {
      if (r.some(isHead)) { const old = spans; spans = headSpans(r); spans.forEach((s, i) => { const o = old[i] || old[0] || {}; s.k = o.k || ''; s.seen = (old[i] || {}).seen || new Set(); }); return; }
      const hits = spans.map(s => { const x = r[s.a + s.name] || ''; return x && !notPupil(x) && (!strict || isName(x)) && !r.some(y => /^담임(교사)?\s*:?$/.test(y)); });
      if (!hits.some(Boolean)) { grade = r.map(gradeOf).filter(Boolean).pop() || grade; const L = labels(r, grade); if (L.length) pend.push(L); return; }
      key();
      spans.forEach((s, i) => {
        if (!hits[i]) return;
        const row = r.slice(s.a, s.b), nc = s.head.findIndex(isNo), no = int(row[nc >= 0 ? nc : s.name - 1]);
        const col = s.head.some(h => /^(반|학급|학년반|학번)$/.test(flat(h)));
        if (s.fresh || !s.seen) s.seen = new Set();
        if (no && s.seen.has(no) && !col && !s.head.some((h, c) => /^(1|2|3)\d{4}$/.test(row[c]))) { s.k = '?'; s.seen = new Set(); }   // 같은 번호가 또 나오는데 반 표시가 없음
        s.fresh = false; if (no) s.seen.add(no);
        let q = groups.find(x => x.k === s.k && x.name === s.name && x.head.join('|') === s.head.join('|')); if (!q) groups.push(q = { k: s.k || '', name: s.name, head: s.head, rows: [], span: i });
        q.rows.push(row);
        if (i && !s.k && no === 1 && groups.some(x => x !== q || x.rows.length > 1)) q.twin = true;   // 표시 없이 나란한 표가 각각 1번부터
      });
    });
    if (!groups.length) throw new Error('학생 이름을 찾지 못했어요.');
    if (groups.some(x => x.twin)) throw uneven();
    return groups.map(q => ({ ...build(q.head, q.rows, q.name), cls: q.k || clsOf(title), own: !!q.k }));
  }
  const fromRows = src => byNo(blocks(src)[0]);
  // 같은 반이 두 표로 나뉘어 있으면 하나로 (열 이름이 같은 것끼리 맞춤)
  function merge(a, b) {
    const lab = r => r.head.map((h, i) => i === r.name ? '이름' : i === r.no ? '번호' : h), A = lab(a), B = lab(b), H = [...new Set([...A, ...B])].filter(Boolean), row = L => x => H.map(h => L.includes(h) ? x[L.indexOf(h)] : '');
    return { ...a, head: H, rows: [...a.rows.map(row(A)), ...b.rows.map(row(B))], name: H.indexOf('이름'), no: H.indexOf('번호') };
  }
  // 한 시트를 반별로 나눔
  function split(sheet) {
    const out = {}, gr = gradeOf(sheet.title || '');
    blocks(sheet).forEach(r => {
      const col = re => r.head.findIndex(h => re.test(flat(h))), g = col(/^학년$/), c = col(/^(반|학급|학년반)$/), five = i => r.rows.every(x => /^[1-3][0-3]\d[0-6]\d$/.test(x[i])), part = {};
      let id = col(/^학번$/); if (id < 0) id = r.head.findIndex((h, i) => (!h || isNo(h)) && five(i));
      if (id >= 0 && !r.head[id]) r.head[id] = '학번';
      let lg = '', lc = '';   // 합친 칸은 첫 줄에만 값이 있으므로 이어서 씀
      r.rows.forEach(x => {
        let k = r.cls;
        if (c >= 0) {
          lg = (g >= 0 && x[g].replace(/\D/g, '')) || lg; lc = x[c] || lc;
          const n = lc.replace(/반/g, '').trim(), G = lg || gr || (/^[1-3]-/.test(r.cls) ? r.cls[0] : '');
          k = clsOf(lc) || (/^\d{1,2}$/.test(n) && G ? G + '-' + +n : '');
          if (!k && r.cls && r.cls !== '?') k = r.cls;
          if (!k) throw new Error('몇 학년인지 알 수 없는 줄이 있어요. ‘학년’ 열을 넣어 주세요.');
        } else if (id >= 0 && /^[1-3]\d{3,4}$/.test(x[id])) k = x[id][0] + '-' + +x[id].slice(1, -2);
        (part[k] = part[k] || []).push(x);
      });
      Object.entries(part).forEach(([k, rows]) => { const p = { ...r, cls: k, rows }; out[k] = out[k] ? merge(out[k], p) : p; });
    });
    return Object.values(out).map(byNo);
  }
  // 여러 반이 든 파일이면 want('1-3') 반만 고름. 다른 반 학생은 저장하지 않는다
  function pick(sheets, want) {
    const parts = [], errs = [];
    sheets.forEach(s => { try { parts.push(...split(s)); } catch (e) { errs.push(e); } });
    if (!parts.length) throw errs[0] || new Error('빈 파일이에요.');
    const known = [...new Set(parts.map(p => p.cls).filter(k => k && k !== '?'))], most = a => a.reduce((x, y) => y.rows.length > x.rows.length ? y : x);
    if (parts.some(p => p.cls === '?') && !(want && known.includes(want))) throw uneven();
    if (!known.length) return parts[0];
    if (!want) { if (known.length === 1) return most(parts.filter(p => p.cls)); throw new Error('여러 반이 든 파일이에요. ⚙ 설정에서 담임반을 먼저 골라 주세요.'); }
    const mine = parts.filter(p => p.cls === want);
    if (!mine.length) throw new Error('이 파일에는 ' + want + '반이 없어요. (들어 있는 반: ' + known.slice(0, 8).join(', ') + (known.length > 8 ? ' 등' : '') + ')\n담임반이 다르면 ⚙ 설정에서 바꿔 주세요.' + (errs.length ? '\n읽지 못한 시트도 있어요: ' + errs[0].message : ''));
    return most(mine);
  }
  // 담당교과용: 시트마다 반별로도, 한 덩어리로도 돌려준다 → {classes: [명렬…], wholes: [명렬…], multi(한 시트에 여러 반), small(반마다 몇 명뿐 = 선택과목)}
  function whole(parts, title) {
    const ks = new Set(parts.map(p => p.cls)), seq = p => p.no >= 0 && !/^(번호|번|출석번호|no\.?)$/i.test(flat(p.head[p.no]));
    if (parts.length === 1) return { ...parts[0], title, cls: parts[0].cls === '?' ? '' : parts[0].cls, mix: parts[0].head.some(h => /^반$/.test(flat(h))) && !parts[0].cls };
    const add = parts.map(p => ({ ...p, head: ['학급', ...p.head], rows: p.rows.map(x => [p.cls === '?' ? '' : p.cls, ...x]), name: p.name + 1, no: p.no < 0 || seq(p) ? -1 : p.no + 1 }));
    return { ...add.reduce(merge), title, cls: '', mix: true, unsure: ks.has('?') };
  }
  function groups(sheets) {
    const by = {}, loose = [], wholes = [], errs = []; let n = 0, k = 0;
    sheets.forEach(s => {
      const t = s.title || ''; let parts;
      try { parts = split(s); } catch (e) { try { wholes.push(whole(blocks(s), t)); loose.push(wholes[wholes.length - 1]); } catch (x) { errs.push(x); } return; }
      parts.sort((a, b) => parseInt(a.cls) - parseInt(b.cls) || (a.cls.slice(2) - b.cls.slice(2)) || 0);
      const w = whole(parts, t), known = parts.filter(p => p.cls && p.cls !== '?'); wholes.push(w);
      if (known.length !== parts.length) { loose.push(w); return; }
      if (parts.length > 1) { k += parts.length; n += w.rows.length; }
      known.forEach(p => { if (!by[p.cls] || by[p.cls].rows.length < p.rows.length) by[p.cls] = p; });
    });
    if (!wholes.length) throw errs[0] || new Error('빈 파일이에요.');
    const ord = c => c.split('-').reduce((a, x) => a * 100 + +x, 0);
    return { classes: [...Object.values(by).sort((a, b) => ord(a.cls) - ord(b.cls)), ...loose], wholes, multi: k > 0, small: k > 0 && n / k <= 12 };
  }
  // 새 명렬에서 들어온·빠진 학생
  function changes(a, b) {
    const n = r => r.rows.map(x => x[r.name]), left = (x, y) => { const c = [...y]; return x.filter(v => { const i = c.indexOf(v); if (i < 0) return true; c.splice(i, 1); return false; }); };
    return { add: left(n(b), n(a)), out: left(n(a), n(b)) };
  }
  async function sheetsOf(file) {
    const buf = await file.arrayBuffer(), b = new Uint8Array(buf);
    const text = () => { let t; try { t = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) { t = new TextDecoder(b[0] === 0xff && b[1] === 0xfe ? 'utf-16le' : 'euc-kr').decode(buf); } return t.replace(/^\uFEFF/, ''); };
    let sheets;
    if (b[0] === 0x50 && b[1] === 0x4b) sheets = /\.hwpx$/i.test(file.name) ? await hwpx(buf) : await xlsx(buf);
    else if (b[0] === 0xd0 && b[1] === 0xcf) { try { sheets = xls(buf); } catch (e) { throw e instanceof RangeError || e instanceof TypeError ? new Error('엑셀 파일을 읽지 못했어요. 엑셀에서 열어 xlsx로 저장한 뒤 올려 주세요.') : e; } }
    else if (b[0] === 0x25 && b[1] === 0x50) throw new Error('PDF는 읽지 못해요. 엑셀 파일로 받아 올려 주세요.');
    else { const t = text(); if (/^\s*</.test(t) && /<table/i.test(t)) sheets = html(t); else if (/\.(csv|txt)$/i.test(file.name)) sheets = [csv(t)]; else throw new Error('엑셀(xlsx, xls), 한글(hwpx), csv 파일만 읽을 수 있어요.'); }
    return sheets;
  }
  const read = async (file, want) => ({ ...pick(await sheetsOf(file), want), file: file.name });
  const readAll = async file => groups(await sheetsOf(file));
  /* ---------- 엑셀 파일 만들기 (메모 내보내기) ---------- */
  function zip(files) {
    const enc = new TextEncoder(), crcOf = b => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1; } return ~c >>> 0; }, parts = [], dir = []; let at = 0;
    const head = (sig, n, fill) => { const b = new Uint8Array(n), v = new DataView(b.buffer); v.setUint32(0, sig, true); fill(v); return b; };
    Object.entries(files).forEach(([name, text]) => {
      const n = enc.encode(name), d = enc.encode(text), c = crcOf(d), sizes = (v, p) => { v.setUint16(p, 0x21, true); v.setUint32(p + 2, c, true); v.setUint32(p + 6, d.length, true); v.setUint32(p + 10, d.length, true); v.setUint16(p + 14, n.length, true); };
      parts.push(head(0x04034b50, 30, v => { v.setUint16(4, 20, true); sizes(v, 12); }), n, d);
      dir.push(head(0x02014b50, 46, v => { v.setUint16(4, 20, true); v.setUint16(6, 20, true); sizes(v, 14); v.setUint32(42, at, true); }), n); at += 30 + n.length + d.length;
    });
    const len = dir.reduce((a, x) => a + x.length, 0), k = dir.length / 2, all = [...parts, ...dir, head(0x06054b50, 22, v => { v.setUint16(8, k, true); v.setUint16(10, k, true); v.setUint32(12, len, true); v.setUint32(16, at, true); })];
    const out = new Uint8Array(all.reduce((a, x) => a + x.length, 0)); let p = 0; all.forEach(x => { out.set(x, p); p += x.length; }); return out;
  }
  // rows: 첫 줄은 머리글. 숫자가 아니면 모두 글자로 넣으므로 '='로 시작해도 수식이 되지 않음
  function toXlsx(rows, widths, title) {
    const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', NS = 'http://schemas.openxmlformats.org/', M = NS + 'spreadsheetml/2006/main', R = NS + 'officeDocument/2006/relationships', P = NS + 'package/2006/', CT = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
    const safe = s => String(s).replace(/\r\n?/g, '\n').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g, '').slice(0, 32767).toWellFormed().replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const cell = (x, r, c) => { const a = String.fromCharCode(65 + c) + (r + 1), s = r ? 2 : 1; return typeof x === 'number' ? '<c r="' + a + '" s="' + s + '"><v>' + x + '</v></c>' : '<c r="' + a + '" s="' + s + '" t="inlineStr"><is><t xml:space="preserve">' + safe(x) + '</t></is></c>'; };
    const bd = '<border><left/><right/><top/><bottom/></border><border>' + ['left', 'right', 'top', 'bottom'].map(k => '<' + k + ' style="thin"><color rgb="FFBFBFBF"/></' + k + '>').join('') + '</border>', al = '<alignment vertical="top" wrapText="1"/>';
    return zip({
      '[Content_Types].xml': X + '<Types xmlns="' + P + 'content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="' + CT + 'sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="' + CT + 'worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="' + CT + 'styles+xml"/></Types>',
      '_rels/.rels': X + '<Relationships xmlns="' + P + 'relationships"><Relationship Id="rId1" Type="' + R + '/officeDocument" Target="xl/workbook.xml"/></Relationships>',
      'xl/workbook.xml': X + '<workbook xmlns="' + M + '" xmlns:r="' + R + '"><sheets><sheet name="' + safe(title) + '" sheetId="1" r:id="rId1"/></sheets></workbook>',
      'xl/_rels/workbook.xml.rels': X + '<Relationships xmlns="' + P + 'relationships"><Relationship Id="rId1" Type="' + R + '/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="' + R + '/styles" Target="styles.xml"/></Relationships>',
      'xl/styles.xml': X + '<styleSheet xmlns="' + M + '"><fonts count="2"><font><sz val="11"/><name val="맑은 고딕"/></font><font><b/><sz val="11"/><name val="맑은 고딕"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE3EEFA"/></patternFill></fill></fills><borders count="2">' + bd + '</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1">' + al + '</xf></cellXfs></styleSheet>',
      'xl/worksheets/sheet1.xml': X + '<worksheet xmlns="' + M + '"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>' + widths.map((w, i) => '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>').join('') + '</cols><sheetData>' + rows.map((r, i) => '<row r="' + (i + 1) + '">' + r.map((x, c) => cell(x, i, c)).join('') + '</row>').join('') + '</sheetData></worksheet>',
    });
  }
  root.ROSTER = { toXlsx, read, readAll, groups, fromRows, csv, xls, pick, changes };
  if (typeof module !== 'undefined') module.exports = root.ROSTER;
})(typeof window !== 'undefined' ? window : globalThis);
