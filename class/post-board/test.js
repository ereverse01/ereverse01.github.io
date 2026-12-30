// node test.js — 가짜 구글 시트로 apps-script.gs 를 돌려 보고, 엑셀 정렬도 확인
const fs = require("fs"), vm = require("vm"), assert = require("assert"), path = require("path");
const sheets = {}, cache = {}, props = { TEACHER_PASSWORD: "pw" }, files = {};
let reads = 0;
const cell = v => { if (typeof v !== "string") return v; if (v[0] === "'") return v.slice(1); if (v[0] === "=") return "#수식"; return v !== "" && !isNaN(v) ? Number(v) : v; };
const mk = () => { const d = []; return { d, setFrozenRows() {}, getLastRow: () => d.length, deleteRow: r => d.splice(r - 1, 1),
  getRange: (r, c, n = 1, w = 1) => ({ getValues: () => { reads++; return d.slice(r - 1, r - 1 + n).map(x => Array.from({ length: w }, (_, i) => x[c - 1 + i] ?? "")); },
    setValue(v) { d[r - 1][c - 1] = cell(v); }, setValues(vs) { vs.forEach((row, i) => { d[r - 1 + i] ??= []; row.forEach((v, j) => { d[r - 1 + i][c - 1 + j] = cell(v); }); }); } }) }; };
const file = (id, bytes) => ({ getId: () => id, trashed: false, setTrashed(v) { this.trashed = v; }, getBlob: () => ({ getBytes: () => bytes }) });
const g = vm.createContext({ console, Date, // instanceof Date 가 맞도록
  SpreadsheetApp: { flush() {}, getActiveSpreadsheet: () => ({ getSheetByName: n => sheets[n], insertSheet: n => (sheets[n] = mk()) }) },
  CacheService: { getScriptCache: () => ({ get: k => cache[k] ?? null, put: (k, v) => { if (Buffer.byteLength(v) > 1e5) throw new Error("캐시 한 칸이 너무 큼"); cache[k] = v; }, getAll: ks => Object.fromEntries(ks.filter(k => k in cache).map(k => [k, cache[k]])), putAll(o) { for (const k in o) this.put(k, o[k]); } }) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => { props[k] = v; } }) },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  Utilities: { sleep() {}, getUuid: () => String(Math.random()), base64Decode: s => Buffer.from(s, "base64"), base64Encode: b => b.toString("base64"), newBlob: b => b },
  DriveApp: { createFolder: () => ({ getId: () => "dir", createFile: b => { const id = "f" + Object.keys(files).length; return (files[id] = file(id, b)); } }), getFolderById() { return this.createFolder(); }, getFileById: id => files[id] },
  ContentService: { MimeType: {}, createTextOutput: t => ({ setMimeType: () => t }) } });
vm.runInContext(fs.readFileSync(path.join(__dirname, "apps-script.gs"), "utf8"), g);
const api = b => JSON.parse(vm.runInContext("doPost", g)({ postData: { contents: JSON.stringify(b) } }));
const pw = "pw", board = "board1", add = o => api({ action: "add", board, del: "secret1", name: "가", title: "제목", text: "내용", color: "blue", ...o });

assert.equal(api({ action: "boards", pw: "x" }).error, "forbidden");
assert.equal(api({ action: "createBoard", id: board, title: "t" }).error, "forbidden");
for (let i = 0; i < 2; i++) assert(api({ action: "createBoard", pw, id: board, title: "=1+1", klass: "007", act: "a", theme: "cork" }).ok);
let L = api({ action: "load", board });
assert.equal(L.board.title, "=1+1"); assert.equal(L.board.klass, "007");
assert.equal(api({ action: "boards", pw }).boards.length, 1);
const pic = "data:image/jpeg;base64," + Buffer.alloc(150000, 7).toString("base64");
assert(add({ id: "aaaaaa", photo: pic, ratio: 1.5 }).ok); assert(add({ id: "aaaaaa", photo: pic }).ok); // 재전송
assert.equal(files.f1.trashed, true); assert.equal(files.f0.trashed, false);
assert(add({ id: "bbbbbb", parent: "aaaaaa", name: "나", text: "=HYPERLINK(1)" }).ok);
assert.equal(add({ id: "cccccc", parent: "zzzzzz" }).error, "gone");
assert.equal(add({ id: "cccccc", name: " " }).error, "empty");
assert.equal(add({ id: "cccccc", photo: "data:text/html,x" }).error, "photo");
L = api({ action: "load", board });
assert.equal(api({ action: "boards", pw }).boards[0].count, 1); // 답글은 세지 않음
assert.equal(L.posts.length, 2); assert.equal(L.posts[1].text, "=HYPERLINK(1)"); assert(L.posts[0].at > 1e12);
assert(!JSON.stringify(L).includes("secret1"), "삭제 코드가 새면 안 됨");
reads = 0; assert.equal(api({ action: "load", board, rev: L.rev }).same, true); assert.equal(reads, 0);
for (let i = 0; i < 2; i++) assert.equal(api({ action: "photos", board, ids: ["aaaaaa"] }).photos.aaaaaa, pic); // 두 번째는 캐시
assert.equal(api({ action: "all", pw }).posts.length, 2); assert.equal(api({ action: "all" }).error, "forbidden");
assert.equal(api({ action: "remove", board, id: "aaaaaa", del: "wrong1" }).error, "forbidden");
assert.equal(api({ action: "remove", board, id: "aaaaaa" }).error, "forbidden");
assert(api({ action: "remove", board, id: "aaaaaa", del: "secret1" }).ok);
assert.equal(api({ action: "load", board, rev: L.rev }).posts.length, 0); assert.equal(files.f0.trashed, true);
// 판 내용 기억하기: 두 번째부터는 시트를 읽지 않고, 글이 바뀌면 바로 새로 읽음. 칸이 나뉘어도 이모지가 그대로
const long = "가😀".repeat(330);
for (let i = 0; i < 90; i++) assert(add({ id: "long" + String(i).padStart(3, "0"), title: "😀" + i, text: (i % 2 ? "나" : "") + long }).ok);
const A = api({ action: "load", board }); reads = 0; const B = api({ action: "load", board });
assert.equal(reads, 0); assert.deepEqual(B, A); assert.equal(B.posts.length, 90); assert(B.posts.every(p => p.text.includes(long)));
assert(Object.keys(cache).filter(k => k.startsWith("bd_" + A.rev)).length > 1);
assert(add({ id: "newone" }).ok); assert.equal(api({ action: "load", board }).posts.length, 91);
delete cache["bd_" + api({ action: "load", board }).rev + "_1"]; assert.equal(api({ action: "load", board }).posts.length, 91); // 한 칸이 사라져도 다시 읽음
for (const p of api({ action: "load", board }).posts) assert(api({ action: "remove", board, id: p.id, pw }).ok);
assert.equal(api({ action: "load", board }).posts.length, 0);
assert(add({ id: "dddddd" }).ok); assert(api({ action: "remove", board, id: "dddddd", pw }).ok);
assert(api({ action: "editBoard", pw, id: board, title: "새", theme: "meadow.celadon.balloon" }).ok); assert.equal(api({ action: "load", board }).board.theme, "meadow.celadon.balloon");
assert(api({ action: "editBoard", pw, id: board, deleted: true }).ok); assert.equal(api({ action: "load", board }).error, "noboard");
assert.equal(add({ id: "eeeeee" }).error, "noboard");

const X = require("./xlsx.js");
const P = (id, name, text, parent = "") => ({ id, board: "b", name, text, title: parent ? "" : "T" + id, parent, at: 0, ratio: 0 });
const bs = [{ id: "b", title: "판 & <1>", klass: "1반", act: "활동" }];
const ps = [P("1", "나비", "다"), P("2", "가람", "하"), P("3", "나비", "=1+1 & <b>", "1"), P("4", "가람", "가\n둘째 줄"), { ...P("5", "x", "x"), board: "other" }];
assert.deepEqual(X.sortedRows(bs, ps).map(r => r[0] + r[1][0]), ["가람가", "가람하", "나비=", "나비다"]);
if (process.argv[2]) fs.writeFileSync(process.argv[2], X.build(bs, ps));
// 배색마다 글자가 바탕에서 잘 보이는지 (4.5 이상)
const lum = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((a, v, i) => a + v * [.2126, .7152, .0722][i], 0);
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
const lighten = h => "#" + [1, 3, 5].map(i => Math.round(parseInt(h.slice(i, i + 2), 16) * .92 + 255 * .08).toString(16).padStart(2, "0")).join("");
for (const [id, p] of Object.entries(require("./palettes.js"))) {
  assert.equal(p.memo.length, 10, id); assert.equal(new Set(p.memo).size, 10, id);
  const small = p.dark ? "#3d3a34" : lighten(p.ink);
  for (const [what, a, b] of [["글자", p.ink, p.desk], ["흐린 글자", p.soft, p.desk], ["단추", p.on, p.main], ["판 제목", p.wallInk, p.wall], ...p.memo.map(m => ["메모 " + m, small, m])])
    assert(ratio(a, b) >= 4.5, `${id} ${what}: ${ratio(a, b).toFixed(2)}`);
}
// 이레버스 단추를 보여 줄 판이 이레버스의 반 문과 같은지
const boardsOf = (f, re) => JSON.parse(re.exec(fs.readFileSync(__dirname + "/" + f, "utf8"))[1]);
assert.deepEqual(boardsOf("config.js", /EREVERSE_BOARDS = (\[.*?\])/), boardsOf("../ereverse-city/core.js", /var PLAZA = (\[.*?\])/));
console.log("모두 통과");
