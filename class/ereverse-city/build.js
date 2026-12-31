// core.js 를 읽어 구글 시트용 apps-script.gs 를 만든다.  사용: node build.js
const fs = require("fs");
const core = fs.readFileSync(__dirname + "/core.js", "utf8");
const boardUrl = /"(https:\/\/script\.google\.com\/macros\/s\/\w[^"…]*\/exec)"/.exec(fs.readFileSync(__dirname + "/../post-board/config.js", "utf8"))[1];
const head = `// eReverse (이레버스) — Apps Script
//
// 1) 새 구글 시트를 만들고 확장 프로그램 > Apps Script 에 이 파일 내용을 그대로 붙여넣고 저장
// 2) 아래 TEACHER_PW 의 따옴표 안에 선생님 비밀번호를 적고 저장 (이 비밀번호로 앱에서 선생님 로그인)
// 3) 배포 > 새 배포 > 유형: 웹 앱, 실행: 나, 액세스: 모든 사용자 > 배포 (권한 허용)
// 4) 나온 웹 앱 URL(…/exec)을 index.html 의 SHEET_URL 에 넣기
// 5) 코드를 고치면: 배포 > 배포 관리 > 연필(수정) > 버전: 새 버전 > 배포 (URL 은 그대로)
//
// 필요한 시트 탭(학생, 게시글, 제출, 선택판, 내집, 아바타 등)이 자동으로 생겨요. 엑셀처럼 열어서 볼 수 있어요.
// - 제출: 학생이 낸 답안.  - 지급: 선생님이 준 재료와 피드백(이 시트에서 직접 고쳐도 앱에 반영돼요).
// - 학생: 접속 코드·닉네임. 학번과 이름은 저장하지 않아요.
// 열 순서와 맨 윗줄 제목은 바꾸지 마세요.
//
// ※ 이 파일은 core.js 에서 만들어졌어요(node build.js). 앱 규칙을 고칠 때는 core.js 를 고치고 다시 만드세요.

var TEACHER_PW = ""; // 예: "my-secret-1234"

`;
const adapter = `

// ---------------- 구글 시트 저장소 ----------------
function _sheet(t) {
  var def = EreverseCore.TABLES[t], ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(def.name);
  if (!sh) {
    sh = ss.insertSheet(def.name);
    sh.getRange(1, 1, 1, def.labels.length).setValues([def.labels]).setFontWeight("bold");
    sh.setFrozenRows(1);
    sh.getRange(1, 1, sh.getMaxRows(), def.cols.length).setNumberFormat("@");
  }
  else if (sh.getLastColumn() < def.labels.length) { // 앱이 새로워져 열이 늘었을 때: 새 제목만 덧붙인다
    if (sh.getMaxColumns() < def.labels.length) sh.insertColumnsAfter(sh.getMaxColumns(), def.labels.length - sh.getMaxColumns());
    sh.getRange(1, 1, 1, def.labels.length).setValues([def.labels]).setFontWeight("bold");
    sh.getRange(1, 1, sh.getMaxRows(), def.cols.length).setNumberFormat("@");
  }
  return sh;
}
/* 시트를 읽는 일이 가장 느리다. 표를 통째로 5분 동안 기억해 두고, 자료가 바뀌면(번호 V가 오르면) 새로 읽는다 */
var FORMAT = "2-", MEM, KEPT, DIRTY, MISS, SHEETS, PROPS, BUMPED, PARTS = 20, PART = 30000;
function _begin() { MEM = {}; KEPT = null; DIRTY = {}; MISS = false; SHEETS = {}; PROPS = null; BUMPED = false; }
function _props() { return PROPS || (PROPS = PropertiesService.getScriptProperties().getProperties()); }
function _tab(t) { return SHEETS[t] || (SHEETS[t] = _sheet(t)); }
function _keys() { var k = []; for (var i = 0; i < PARTS; i++) k.push("T" + STORE.version() + "_" + i); return k; }
function _kept() {
  if (KEPT) return KEPT;
  KEPT = {};
  try {
    var k = _keys(), got = CacheService.getScriptCache().getAll(k), s = "", n = Number((got[k[0]] || "0|").split("|")[0]);
    for (var i = 0; i < n; i++) { if (!got[k[i]]) return KEPT; s += got[k[i]].slice(got[k[i]].indexOf("|") + 1); }
    if (n) KEPT = JSON.parse(s);
  } catch (e) { KEPT = {}; }
  return KEPT;
}
function _keep() {
  if (!MISS) return;
  for (var t in EreverseCore.TABLES) if (!MEM[t]) return;
  try {
    var s = JSON.stringify(MEM), n = Math.ceil(s.length / PART), k = _keys(), o = {};
    if (n > PARTS) return;
    for (var i = 0; i < n; i++) o[k[i]] = n + "|" + s.slice(i * PART, (i + 1) * PART);
    CacheService.getScriptCache().putAll(o, 300);
  } catch (e) {}
}
function _read(t) {
  var cols = EreverseCore.TABLES[t].cols, sh = SHEETS[t] || SpreadsheetApp.getActiveSpreadsheet().getSheetByName(EreverseCore.TABLES[t].name);
  if (!sh) { _tab(t); return []; }
  return sh.getDataRange().getValues().slice(1).map(function (v) {
    var o = {}; cols.forEach(function (c, i) { var x = v[i]; o[c] = x == null ? "" : typeof x === "number" || typeof x === "boolean" ? x : String(x); }); return o;
  });
}
function _rows(t) {
  if (!MEM[t]) { if (!DIRTY[t] && _kept()[t]) MEM[t] = _kept()[t]; else { MEM[t] = _read(t); MISS = true; } }
  return MEM[t].map(function (r) { var o = {}; for (var k in r) o[k] = r[k]; return o; });
}
function _touch(t) { delete MEM[t]; DIRTY[t] = true; }
function _vals(t, o) { return EreverseCore.TABLES[t].cols.map(function (c) { return o[c] == null ? "" : String(o[c]); }); }
function _same(r, keys, o) { return keys.every(function (k) { return String(r[k]) === String(o[k]); }); }
var STORE = {
  rows: _rows,
  put: function (t, keys, o) {
    var list = _read(t), sh = _tab(t), cols = EreverseCore.TABLES[t].cols, row = -1;   // 줄 번호가 필요하니 시트를 직접 읽는다
    for (var i = 0; i < list.length; i++) if (_same(list[i], keys, o)) { row = i + 2; break; }
    if (row < 0) row = sh.getLastRow() + 1;
    sh.getRange(row, 1, 1, cols.length).setValues([_vals(t, o)]); _touch(t);
  },
  add: function (t, o) {
    var sh = _tab(t), cols = EreverseCore.TABLES[t].cols;
    sh.getRange(sh.getLastRow() + 1, 1, 1, cols.length).setValues([_vals(t, o)]); DIRTY[t] = true;
    if (MEM[t]) { var row = {}; _vals(t, o).forEach(function (x, i) { row[cols[i]] = x; }); MEM[t].push(row); }   // 여러 줄을 더할 때 시트를 되풀이해 읽지 않게
  },
  del: function (t, pred) {
    var list = _read(t), sh = _tab(t);
    for (var i = list.length - 1; i >= 0; i--) if (pred(list[i])) { sh.deleteRow(i + 2); _touch(t); }
  },
  cfg: function (n) { return n === "teacherPw" ? (_props().TEACHER_PW || TEACHER_PW) : ""; },
  version: function () { return FORMAT + (_props().V || "1"); },
  bump: function () { SpreadsheetApp.flush(); var v = String(Number(_props().V || "1") + 1); PropertiesService.getScriptProperties().setProperty("V", v); PROPS.V = v; BUMPED = true; },
  uid: function () { return Utilities.getUuid().slice(0, 8); }
};

/* 걸어 다니는 친구 위치: 구글의 임시 기억 공간(캐시)에 20초만 둔다. 자주 불리므로 시트를 읽지 않는다 */
var LIVE = {
  put: function (id, s) { CacheService.getScriptCache().put("P" + id, s, 20); },
  all: function (ids) { var got = CacheService.getScriptCache().getAll(ids.map(function (x) { return "P" + x; })), o = {}; for (var k in got) o[k.slice(1)] = got[k]; return o; }
};
STORE.live = LIVE;
function _here(req) {
  if (req.tpw || !req.code) return EreverseCore.handle(STORE, req);
  var c = CacheService.getScriptCache(), k = "W" + String(req.code).slice(0, 20), id = c.get(k);
  if (!id) { var r = EreverseCore.handle(STORE, { action: "myid", code: req.code }); _keep(); if (!r.ok) return r; id = r.id; c.put(k, id, 1800); }
  return EreverseCore.meet(LIVE, id, req);
}

/* 광장게시판 글 읽기: 한 반이 한꺼번에 눌러도 괜찮게 10초 동안 기억하고, 자료를 잠그기(lock) 전에 읽는다 */
var BOARD_URL = "${boardUrl}", BOARD = null;
function _board(cls, fresh) {
  var id = EreverseCore.PLAZA[cls - 1], c = CacheService.getScriptCache(), k = "B" + cls;
  BOARD = null; if (!id) return false;
  var kept = !fresh && c.get(k);
  if (kept) { BOARD = JSON.parse(kept); return true; }
  try {
    var r = JSON.parse(UrlFetchApp.fetch(BOARD_URL, { method: "post", contentType: "text/plain;charset=utf-8", payload: JSON.stringify({ action: "load", board: id }), muteHttpExceptions: true }).getContentText());
    if (!r.ok) return false;
    BOARD = r.posts.filter(function (p) { return !p.parent; }).map(function (p) { return { id: p.id, name: p.name, title: p.title, at: p.at }; });
    try { c.put(k, JSON.stringify(BOARD), 10); } catch (e) {}
  } catch (e) { console.error("광장게시판을 읽지 못했어요: " + e); }
  return false;
}
STORE.boardPosts = function () { return BOARD; };
/* 처음 한 번: 위쪽 함수 고르는 칸에서 allowBoard 를 고르고 [실행]을 누르면 게시판을 읽는 권한을 물어봐요 */
function allowBoard() { _board(1, true); console.log(BOARD ? "됐어요! 1반 게시판의 글 " + BOARD.length + "개를 읽었어요." : "읽지 못했어요. 위에 나온 오류를 확인하세요."); }

function doGet() { return _out({ ok: true, app: "ereverse" }); }

function doPost(e) {
  var req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return _out({ ok: false, error: "bad" }); }
  _begin();
  if (req.action === "here") return _out(_here(req));
  if (!EreverseCore.isWrite(req.action)) { var seen = EreverseCore.handle(STORE, req); _keep(); return _out(seen); }
  if (req.action === "plazaCheck") {
    var cls = parseInt(req.code, 10), old = _board(cls, false), ans = _write(req);
    if (old && ans.error === "noplazapost") { _board(cls, true); _begin(); ans = _write(req); }   // 기억해 둔 목록에 없으면 새로 읽는다
    return _out(ans);
  }
  return _out(_write(req));
}
function _write(req) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { var done = EreverseCore.handle(STORE, req); if (!Object.keys(DIRTY).length || BUMPED) _keep(); return done; }
  finally { try { if (Object.keys(DIRTY).length && !BUMPED) STORE.bump(); } finally { lock.releaseLock(); } }
}

function _out(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }
`;
fs.writeFileSync(__dirname + "/apps-script.gs", head + core + adapter);
console.log("apps-script.gs 를 만들었어요.");

require("./stamp.js");
