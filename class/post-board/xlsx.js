// 외부 라이브러리 없이 .xlsx 만들기 (압축하지 않은 zip). 모든 글자는 문자열로 넣어 수식이 되지 않음
(function (root) {
  const enc = new TextEncoder();
  const esc = s => String(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g, "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const col = i => String.fromCharCode(65 + i); // 26칸까지만 씀
  const table = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc = d => { let c = ~0; for (const x of d) c = table[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };

  function zip(files) {
    const parts = [], central = [];
    let pos = 0;
    const rec = (sig, fields) => {
      const size = fields.reduce((a, f) => a + f[0], 4), v = new DataView(new ArrayBuffer(size));
      v.setUint32(0, sig, true);
      let o = 4;
      for (const [n, x] of fields) { n === 2 ? v.setUint16(o, x, true) : v.setUint32(o, x, true); o += n; }
      return new Uint8Array(v.buffer);
    };
    for (const [name, text] of files) {
      const n = enc.encode(name), d = enc.encode(text), c = crc(d);
      const common = [[2, 20], [2, 0x800], [2, 0], [2, 0], [2, 0x21], [4, c], [4, d.length], [4, d.length], [2, n.length], [2, 0]];
      const head = rec(0x04034b50, common);
      parts.push(head, n, d);
      central.push(rec(0x02014b50, [[2, 20], ...common, [2, 0], [2, 0], [2, 0], [4, 0], [4, pos]]), n);
      pos += head.length + n.length + d.length;
    }
    const size = central.reduce((a, x) => a + x.length, 0);
    const end = rec(0x06054b50, [[2, 0], [2, 0], [2, files.length], [2, files.length], [4, size], [4, pos], [2, 0]]);
    const all = [...parts, ...central, end], res = new Uint8Array(pos + size + end.length);
    let o = 0;
    for (const x of all) { res.set(x, o); o += x.length; }
    return res;
  }

  // cols: [[제목, 너비], …], rows: [[값, …], …]
  function make(sheetName, cols, rows) {
    const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
    const M = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
    const R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
    const P = "http://schemas.openxmlformats.org/package/2006/relationships";
    const row = (vals, r, st) => `<row r="${r}">` + vals.map((v, i) => typeof v === "number"
      ? `<c r="${col(i)}${r}" s="${st}"><v>${v}</v></c>`
      : `<c r="${col(i)}${r}" s="${st}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`).join("") + "</row>";
    const ref = `A1:${col(cols.length - 1)}${rows.length + 1}`;
    const name = esc(sheetName.replace(/[\\/?*[\]:']/g, " ").slice(0, 31));
    return zip([
      ["[Content_Types].xml", X + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],
      ["_rels/.rels", X + `<Relationships xmlns="${P}"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ["xl/workbook.xml", X + `<workbook xmlns="${M}" xmlns:r="${R}"><sheets><sheet name="${name}" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">'${name}'!$A$1:$${col(cols.length - 1)}$${rows.length + 1}</definedName></definedNames></workbook>`],
      ["xl/_rels/workbook.xml.rels", X + `<Relationships xmlns="${P}"><Relationship Id="rId1" Type="${R}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${R}/styles" Target="styles.xml"/></Relationships>`],
      ["xl/styles.xml", X + `<styleSheet xmlns="${M}"><fonts count="2"><font><sz val="11"/><name val="맑은 고딕"/></font><font><b/><sz val="11"/><name val="맑은 고딕"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFE99A"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf/><xf applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/></cellXfs></styleSheet>`],
      ["xl/worksheets/sheet1.xml", X + `<worksheet xmlns="${M}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c[1]}" customWidth="1"/>`).join("")}</cols><sheetData>${row(cols.map(c => c[0]), 1, 2)}${rows.map((r, i) => row(r, i + 2, 1)).join("")}</sheetData><autoFilter ref="${ref}"/></worksheet>`],
    ]);
  }

  // 닉네임 → 내용 순으로 정렬한 표
  function sortedRows(boards, posts) {
    const cmp = new Intl.Collator("ko", { numeric: true }).compare;
    const bd = new Map(boards.map(b => [b.id, b])), byId = new Map(posts.map(p => [p.id, p]));
    const two = n => String(n).padStart(2, "0");
    const when = t => { const d = new Date(t); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`; };
    return posts.filter(p => bd.has(p.board))
      .sort((a, b) => cmp(a.name, b.name) || cmp(a.text, b.text) || a.at - b.at)
      .map(p => {
        const b = bd.get(p.board), up = byId.get(p.parent);
        return [p.name, p.text, p.title, p.parent ? "답글" : "글", up ? `${up.name}: ${up.title}` : "", p.ratio ? "있음" : "", when(p.at), b.klass, b.act, b.title];
      });
  }
  const COLS = [["닉네임", 16], ["내용", 60], ["제목", 26], ["구분", 8], ["어느 글의 답글", 30], ["사진", 8], ["쓴 시각", 18], ["반", 10], ["활동", 18], ["판 제목", 28]];
  const api = { build: (boards, posts) => make("광장게시판", COLS, sortedRows(boards, posts)), sortedRows };
  if (typeof module === "object") module.exports = api; else root.XlsxExport = api;
})(this);
