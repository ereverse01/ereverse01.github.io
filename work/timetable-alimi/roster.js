// 명렬 파일 읽기 (xlsx, csv). 학생 이름이 들어 있으니 이 브라우저 안에서만 읽고 어디에도 보내지 않는다. 바깥 라이브러리도 쓰지 않는다.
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
  // 행들 → {head, rows, name(이름 열), no(번호 열 또는 -1)}
  function fromRows(src) {
    const g = src.map(r => r.map(x => String(x).replace(/\s+/g, ' ').trim())), isName = s => /^[가-힣]{2,5}$/.test(s.replace(/ /g, ''));
    let h = g.findIndex(r => r.some(x => /^(학생\s*)?(이름|성명|학생명)$/.test(x.replace(/ /g, '')))), name, head;
    if (h >= 0) { head = g[h]; name = head.findIndex(x => /^(학생)?(이름|성명|학생명)$/.test(x.replace(/ /g, '')));
      if (head.filter(x => /^(학생)?(이름|성명|학생명)$/.test(x.replace(/ /g, ''))).length > 1) throw new Error('이름 열이 여러 개라 읽지 못했어요. 반마다 시트를 나누거나, 한 줄에 한 명씩 학년·반·번호·이름으로 정리해 주세요.'); }
    else {
      const w = Math.max(0, ...g.map(r => r.length)), cnt = Array.from({ length: w }, (_, c) => g.filter(r => isName(r[c] || '')).length);
      name = cnt.indexOf(Math.max(...cnt)); if (!w || cnt[name] < 2) throw new Error('이름이 있는 열을 찾지 못했어요. 첫 줄에 ‘번호’, ‘이름’을 적어 주세요.');
      head = [];
    }
    let rows = g.slice(h + 1).filter(r => /[가-힣A-Za-z]/.test(r[name] || '') && !/^(이름|성명|합계|계)$/.test(r[name]));
    if (!rows.length) throw new Error('학생 이름을 찾지 못했어요.');
    const w = Math.max(head.length, ...rows.map(r => r.length)), use = [];
    for (let c = 0; c < w; c++) if (rows.some(r => r[c])) use.push(c);
    let no = use.findIndex(c => /^(번호|번|연번|순)$/.test((head[c] || '').replace(/ /g, '')));
    if (no < 0) no = use.findIndex(c => c !== name && rows.every(r => /^\d{1,3}$/.test(r[c] || '')));
    rows = rows.map(r => use.map(c => r[c] || ''));
    if (no >= 0 && rows.every(r => /^\d+$/.test(r[no])) && new Set(rows.map(r => r[no])).size === rows.length) rows.sort((a, b) => a[no] - b[no]);
    return { head: use.map((c, i) => head[c] || (c === name ? '이름' : i === no ? '번호' : '')), rows, name: use.indexOf(name), no };
  }
  const byNo = r => { if (r.no >= 0 && r.rows.every(x => /^\d+$/.test(x[r.no]))) r.rows.sort((a, b) => a[r.no] - b[r.no]); return r; };
  // '1-3', '1학년 3반', '103' → '1-3'
  const clsOf = s => { const m = String(s).match(/([1-3])\s*(?:학년|[-_])\s*0?(\d{1,2})(?!\d)/) || String(s).trim().match(/^([1-3])(\d{2})(?:반)?$/); return m && +m[2] ? m[1] + '-' + +m[2] : ''; };
  // 한 시트를 반별로 나눔 → [{cls: '1-3' 또는 '', head, rows, name, no}]
  function split(sheet) {
    const r = fromRows(sheet), col = re => r.head.findIndex(h => re.test(h.replace(/ /g, '')));
    const g = col(/^학년$/), c = col(/^(반|학급|학년반)$/), id = col(/^학번$/), title = sheet.title || '';
    const only = clsOf(title), grade = (title.match(/([1-3])\s*학년/) || [])[1] || '', out = {};
    let lg = '', lc = '';   // 합친 칸은 첫 줄에만 값이 있으므로 이어서 씀
    r.rows.forEach(x => {
      let k = only;
      if (c >= 0) {
        lg = (g >= 0 && x[g].replace(/\D/g, '')) || lg; lc = x[c] || lc;
        const n = lc.replace(/반/g, '').trim();
        k = clsOf(lc) || (/^\d{1,2}$/.test(n) && (lg || grade) ? (lg || grade) + '-' + +n : '');
        if (!k) throw new Error('몇 학년인지 알 수 없는 줄이 있어요. ‘학년’ 열을 넣어 주세요.');
      } else if (id >= 0 && /^[1-3]\d{3,4}$/.test(x[id])) k = x[id][0] + '-' + +x[id].slice(1, -2);
      (out[k] = out[k] || []).push(x);
    });
    return Object.entries(out).map(([cls, rows]) => byNo({ ...r, cls, rows }));
  }
  // 여러 반이 든 파일이면 want('1-3') 반만 고름. 다른 반 학생은 저장하지 않는다
  function pick(sheets, want) {
    const parts = [], errs = [];
    sheets.forEach(s => { try { parts.push(...split(s)); } catch (e) { errs.push(e); } });
    if (!parts.length) throw errs[0] || new Error('빈 파일이에요.');
    const known = [...new Set(parts.map(p => p.cls).filter(Boolean))];
    if (!known.length) return parts[0];
    if (!want) { if (known.length === 1) return parts.find(p => p.cls); throw new Error('여러 반이 든 파일이에요. ⚙ 설정에서 담임반을 먼저 골라 주세요.'); }
    const mine = parts.filter(p => p.cls === want);
    if (!mine.length) throw new Error('이 파일에는 ' + want + '반이 없어요. (들어 있는 반: ' + known.slice(0, 8).join(', ') + (known.length > 8 ? ' 등' : '') + ')\n담임반이 다르면 ⚙ 설정에서 바꿔 주세요.' + (errs.length ? '\n읽지 못한 시트도 있어요: ' + errs[0].message : ''));
    return mine[0];
  }
  // 새 명렬에서 들어온·빠진 학생
  function changes(a, b) {
    const n = r => r.rows.map(x => x[r.name]), left = (x, y) => { const c = [...y]; return x.filter(v => { const i = c.indexOf(v); if (i < 0) return true; c.splice(i, 1); return false; }); };
    return { add: left(n(b), n(a)), out: left(n(a), n(b)) };
  }
  async function read(file, want) {
    const buf = await file.arrayBuffer(), b = new Uint8Array(buf);
    let sheets;
    if (b[0] === 0x50 && b[1] === 0x4b && !/\.hwpx$/i.test(file.name)) sheets = await xlsx(buf);
    else if (/\.(csv|txt)$/i.test(file.name)) { let t; try { t = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) { t = new TextDecoder('euc-kr').decode(buf); } sheets = [csv(t.replace(/^\uFEFF/, ''))]; }
    else throw new Error('엑셀(xlsx)이나 csv 파일만 읽을 수 있어요. xls·한글 파일이나 암호가 걸린 파일은 엑셀에서 암호 없는 xlsx로 저장해 주세요.');
    return { ...pick(sheets, want), file: file.name };
  }
  root.ROSTER = { read, fromRows, csv, pick, changes };
  if (typeof module !== 'undefined') module.exports = root.ROSTER;
})(typeof window !== 'undefined' ? window : globalThis);
