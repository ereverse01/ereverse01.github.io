// 담임·부담임 명단과 일과시간표(단축 포함) 파일 읽기. 화면과 상관없는 계산만 둔다. (고치면 node test-upload.js)
(function (root) {
  const norm = v => String(v == null ? '' : v).replace(/\s/g, '');
  const LIB = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/';

  // ---------- 담임·부담임 명단 ----------
  // ① '학반 | 담임 | 부담임' (학반 = 1-1)  ② '학급 | 1학년 담임·부담임 | 2학년 담임·부담임 | …' (배정표)
  // sheets: [{name, rows}] → { '1-1': [담임, 부담임] }. 여러 시트가 맞으면 부담임이 있고 학년도가 가장 최근인 시트
  function rosterFromSheets(sheets) {
    const who = v => norm(v).replace(/\(.*?\)/g, '');
    let best = null;
    sheets.forEach(({ name, rows }, i) => {
      rows = rows.map(r => Array.from(r, norm));
      const hi = rows.findIndex(r => r.includes('담임') && r.some(v => /^(학반|학급|반)$/.test(v)));
      if (hi < 0) return;
      const head = rows[hi], a = head.findIndex(v => /^(학반|학급|반)$/.test(v)), out = {};
      const cols = head.map((v, c) => v === '담임' ? c : -1).filter(c => c >= 0).map(c => {
        let g = '';
        for (let r = hi - 1; r >= 0 && r >= hi - 3 && !g; r--) for (let x = c; x >= 0 && !g; x--) { const m = (rows[r][x] || '').match(/^([1-3])학년$/); if (m) g = m[1]; }
        const next = head.indexOf('담임', c + 1), sub = head.indexOf('부담임', c + 1);
        return { c, g, sub: sub >= 0 && (next < 0 || sub < next) ? sub : -1 };
      });
      rows.slice(hi + 1).forEach(r => cols.forEach(({ c, g, sub }) => {
        const m = (r[a] || '').match(/^(?:([1-3])-)?(\d{1,2})반?$/);
        if (!m || !(m[1] || g) || !who(r[c])) return;
        out[(m[1] || g) + '-' + m[2]] = [who(r[c]), sub >= 0 ? who(r[sub]) : ''];
      }));
      const n = Object.keys(out).length;
      if (!n) return;
      const years = (name + ' ' + rows.slice(0, hi).flat().join(' ')).match(/20\d\d/g) || [0];
      const score = [Object.values(out).some(v => v[1]) ? 1 : 0, Math.max(...years.map(Number)), i];
      if (!best || score.map((v, k) => v - best.score[k]).find(x => x) > 0) best = { score, out, sheet: name };
    });
    return best && { roster: best.out, sheet: best.sheet };
  }

  // ---------- 일과시간표 ----------
  // 글에서 '08:20 ~ 09:00' 꼴을 모아 교시를 가려낸다. 한 파일에 표가 여럿이면(시각이 앞으로 되돌아가면) 표마다 하나씩
  //  - 시각 바로 앞에 '1교시'가 차례대로 있으면 그것만
  //  - PDF에서 글자와 시각의 줄이 어긋나면 모양으로: 25분보다 짧으면 조회, 앞뒤와 쉬는 시간 없이 붙어 있으면 점심
  const mins = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const hm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  function bellsFromText(text, fileName, today, loose) {
    const re = new RegExp('(\\d{1,2})\\s?:\\s?(\\d{2})[ \\t]*' + (loose ? '[~∼〜～\\-–—]?' : '[~∼〜～\\-–—]') + '[ \\t]*(\\d{1,2})\\s?:\\s?(\\d{2})', 'g');
    const tables = [];
    let end = 0;
    for (const m of text.matchAll(re)) {
      const at = (h, x) => (+h < 7 ? +h + 12 : +h) * 60 + +x, s = at(m[1], m[2]), e = at(m[3], m[4]), before = text.slice(end, m.index);
      if (e <= s) continue;
      end = m.index + m[0].length;
      let t = tables[tables.length - 1];
      if (!t || s <= t.r[t.r.length - 1].s) tables.push(t = { head: before, r: [] });
      const no = norm(before).match(/(\d)교시(?:\([^)]*\))?$/);
      t.r.push({ s, e, no: no ? +no[1] : 0, skip: /(등교|조회|점심|점심시간|점심식사|종례|청소)$/.test(norm(before)) });
    }
    return tables.map(({ head, r }) => {
      const len = x => x.e - x.s, named = r.filter(x => x.no);
      const shape = r.filter(x => !x.skip && len(x) >= 25 && len(x) <= 120).filter((x, i, a) => !(i && a[i + 1] && a[i - 1].e === x.s && a[i + 1].s === x.e));
      const ps = (named.length && named.every((x, i) => x.no === i + 1) && named.length >= shape.length - 1 ? named : shape).slice(0, 8);
      if (!ps.length) return null;
      const lens = ps.map(len), min = Math.min(...lens), src = fileName + '\n' + head;
      const label = /방학식/.test(fileName) ? '방학식' : /단축/.test(src) || min < 50 ? '단축수업' : '일과시간표';
      const hl = head.split('\n').map(x => x.trim()).filter(x => /[가-힣]/.test(x)), title = hl.filter(x => /일과|단축/.test(x)).pop() || hl[0] || fileName;
      return { times: ps.map(x => hm(x.s)), len: min, lens, label, title: title.slice(0, 60), short: label !== '일과시간표', ...periodOf(head, tables.length > 1 ? '' : fileName, today) };
    }).filter(Boolean);
  }
  // 적용 기간: 글 앞부분 → 파일 이름 순서로 '12월 28일(월) ~ 2027년 1월 7일(목)' 꼴을 찾는다
  function periodOf(text, fileName, today) {
    const DT = '(?:(20\\d\\d)\\s*[년.]\\s*)?(\\d{1,2})\\s*[월.]\\s*(\\d{1,2})\\s*일?', re = new RegExp(DT + '(?:\\s*\\(\\s*[월화수목금토일]\\s*\\))?(?:\\s*[~∼〜～_\\-–]\\s*' + DT + ')?');
    const ok = (m, d) => +m >= 1 && +m <= 12 && +d >= 1 && +d <= 31;
    const near = (m, d) => { const t = new Date(today), y = t.getFullYear(); return [y - 1, y, y + 1].sort((a, b) => Math.abs(new Date(a, m - 1, d) - t) - Math.abs(new Date(b, m - 1, d) - t))[0]; };
    const iso = (y, m, d) => y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
    for (const s of [text.slice(0, 200), fileName.normalize('NFC')]) {
      const m = s.match(re);
      if (!m || !ok(m[2], m[3])) continue;
      const y = +(m[1] || near(+m[2], +m[3])), from = iso(y, m[2], m[3]);
      if (!m[5] || !ok(m[5], m[6])) return { from, to: from };
      let to = iso(+(m[4] || y), m[5], m[6]);
      if (to < from) to = iso(y + 1, m[5], m[6]);
      return { from, to };
    }
    return { from: '', to: '' };
  }

  // ---------- 파일 → 글 ----------
  const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('PDF 읽기 도구를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.')); document.head.appendChild(s); });
  async function pdfText(buf) {
    if (!root.pdfjsLib) { await script(LIB + 'build/pdf.min.js'); root.pdfjsLib.GlobalWorkerOptions.workerSrc = LIB + 'build/pdf.worker.min.js'; }
    const pdf = await root.pdfjsLib.getDocument({ data: new Uint8Array(buf), cMapUrl: LIB + 'cmaps/', cMapPacked: true }).promise;
    let out = '';
    for (let n = 1; n <= Math.min(pdf.numPages, 5); n++) {
      const lines = [];
      (await (await pdf.getPage(n)).getTextContent()).items.filter(i => i.str.trim()).forEach(i => {
        const x = i.transform[4], y = i.transform[5];
        let l = lines.find(l => Math.abs(l.y - y) < 4);
        if (!l) lines.push(l = { y, w: [] });
        l.w.push({ x, s: i.str });
      });
      out += lines.sort((a, b) => b.y - a.y).map(l => l.w.sort((a, b) => a.x - b.x).map(w => w.s).join(' ')).join('\n') + '\n';
    }
    return out;
  }
  const bytes = c => c instanceof Uint8Array ? c : Uint8Array.from(c);
  const xmlText = s => s.replace(/<\/hp:p>|<hp:lineBreak\/>/g, '\n').replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  function hwpxText(X, buf) {
    const z = X.CFB.read(new Uint8Array(buf), { type: 'array' });
    return z.FullPaths.map((p, i) => /Contents\/section\d+\.xml$/i.test(p) ? xmlText(new TextDecoder().decode(bytes(z.FileIndex[i].content))) : '').join('\n');
  }
  async function inflate(u8) {   // 뒤에 덧붙은 바이트가 있어도 읽은 데까지 돌려줌
    const rd = new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), parts = [];
    try { for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); } } catch (e) { if (!parts.length) throw e; }
    return new Uint8Array(await new Blob(parts).arrayBuffer());
  }
  async function hwpText(X, buf) {
    const c = X.CFB.read(new Uint8Array(buf), { type: 'array' }), h = X.CFB.find(c, 'FileHeader');
    const flag = h ? bytes(h.content)[36] : 0;
    if (!h || flag & 6) throw new Error('암호가 걸렸거나 배포용으로 잠긴 한글 파일이라 읽지 못해요. PDF로 저장해서 올려 주세요.');
    let out = '';
    for (let i = 0; i < c.FullPaths.length; i++) {
      if (!/BodyText\/Section\d+$/.test(c.FullPaths[i])) continue;
      let u = bytes(c.FileIndex[i].content);
      if (flag & 1) u = await inflate(u);
      const v = new DataView(u.buffer, u.byteOffset, u.byteLength);
      for (let p = 0; p + 4 <= u.length;) {
        const hd = v.getUint32(p, true); let size = hd >>> 20; p += 4;
        if (size === 0xfff) { if (p + 4 > u.length) break; size = v.getUint32(p, true); p += 4; }
        if ((hd & 0x3ff) === 67) {   // 문단 글자
          for (let q = p; q + 1 < Math.min(p + size, u.length); q += 2) {
            const ch = v.getUint16(q, true);
            if (ch >= 32) out += String.fromCharCode(ch);
            else if (ch === 10 || ch === 13) out += '\n';
            else if (![0, 24, 25, 26, 27, 28, 29, 30, 31].includes(ch)) { q += 14; if (ch === 9) out += ' '; }   // 8글자짜리 조판 기호
          }
          out += '\n';
        }
        p += size;
      }
    }
    return out;
  }
  const sheetsOf = (X, buf) => { const wb = X.read(buf, { type: 'array' }); return wb.SheetNames.map(name => ({ name, rows: X.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: '', raw: false }) })); };
  const readRoster = (X, buf) => rosterFromSheets(sheetsOf(X, buf));
  async function readBells(X, buf, fileName, today) {
    const ext = (fileName.match(/\.(\w+)$/) || [])[1].toLowerCase();
    if (/^xls/.test(ext)) {
      for (const s of sheetsOf(X, buf)) { const b = bellsFromText(s.rows.map(r => r.join(' ')).join('\n'), fileName, today, true); if (b.length) return b; }
      return [];
    }
    const text = ext === 'pdf' ? await pdfText(buf) : ext === 'hwpx' ? hwpxText(X, buf) : await hwpText(X, buf);
    return bellsFromText(text, fileName, today);
  }

  const api = { rosterFromSheets, bellsFromText, periodOf, readRoster, readBells, mins };
  if (typeof module !== 'undefined') module.exports = api; else root.TTUpload = api;
})(typeof window !== 'undefined' ? window : globalThis);
