// 광장게시판 — Apps Script (구글 시트 > 확장 프로그램 > Apps Script 에 붙여넣기)
//
// 1) 새 구글 시트 > 확장 프로그램 > Apps Script 에 이 파일 내용을 그대로 붙여넣고 저장
// 2) 왼쪽 톱니바퀴(프로젝트 설정) > 스크립트 속성 추가 > 속성: TEACHER_PASSWORD, 값: 쓰고 싶은 비밀번호
// 3) 배포 > 새 배포 > 유형: 웹 앱, 실행: 나, 액세스: 모든 사용자 > 배포 (권한 허용)
// 4) 나온 웹 앱 주소(…/exec)를 config.js 의 API_URL 에 넣기
// 코드를 고치면: 배포 > 배포 관리 > 연필 > 버전: 새 버전 > 배포 (주소는 그대로)
//
// 시트 "판", "글"과 드라이브 폴더 "광장게시판 사진"이 자동으로 생깁니다. 사진 파일은 비공개로 둡니다.

const BOARD_HEAD = ["판 코드", "제목", "반", "활동", "디자인", "만든 시각", "삭제됨"];
const POST_HEAD = ["판 코드", "글 id", "원글 id", "닉네임", "제목", "내용", "색", "사진 파일", "사진 비율", "삭제 코드", "쓴 시각"];
const MAX_POSTS = 1000;       // 판 하나에 붙일 수 있는 글+답글 수
const KEEP = 600;             // 판 내용을 기억해 두는 시간(초)
const MAX_PHOTO = 1500000;    // 사진 한 장(base64) 최대 길이
const JPEG = "data:image/jpeg;base64,";

function doGet() { return out({ ok: true, app: "post-board", version: 2 }); }

function doPost(e) {
  let b;
  try { b = JSON.parse(e.postData.contents); } catch (err) { return out({ ok: false, error: "bad" }); }
  try { return out(handle(b)); }
  catch (err) { console.error(err); return out({ ok: false, error: "server" }); }
}

function handle(b) {
  if (b.action === "load") return load(b);
  if (b.action === "photos") return photos(b);
  if (b.action === "add") return addPost(b);
  if (b.action === "remove") return removePost(b);

  // 아래는 선생님만
  const no = denied(b.pw);
  if (no) return { ok: false, error: no };
  if (b.action === "boards") return listBoards();
  if (b.action === "all") return exportAll();
  if (b.action === "createBoard") return locked(() => createBoard(b));
  if (b.action === "editBoard") return locked(() => editBoard(b));
  return { ok: false, error: "action" };
}

function out(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function denied(pw) {
  const real = PropertiesService.getScriptProperties().getProperty("TEACHER_PASSWORD");
  if (!real) return "nopassword";
  if (String(pw || "") === real) return "";
  Utilities.sleep(1000); // 마구 찍어 보는 것을 늦춤
  return "forbidden";
}

function locked(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try { return fn(); } finally { SpreadsheetApp.flush(); lock.releaseLock(); }
}

function sheet(name, head) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, head.length).setValues([head]);
    sh.setFrozenRows(1);
  }
  return sh;
}
const boardSheet = () => sheet("판", BOARD_HEAD);
const postSheet = () => sheet("글", POST_HEAD);

function rows(sh, width) {
  const n = sh.getLastRow() - 1;
  return n > 0 ? sh.getRange(2, 1, n, width).getValues() : [];
}
const boardRows = () => rows(boardSheet(), BOARD_HEAD.length);
const postRows = () => rows(postSheet(), POST_HEAD.length);

const clip = (s, n) => String(s == null ? "" : s).trim().slice(0, n);
const safeId = s => /^[a-z0-9]{6,20}$/.test(String(s || ""));
// 앞에 ' 를 붙여야 "=…"가 수식으로, "007"이 숫자로 바뀌지 않음 (시트에는 ' 가 보이지 않음)
const T = s => "'" + s;
const append = (sh, row) => sh.getRange(sh.getLastRow() + 1, 1, 1, row.length).setValues([row]);
const time = d => d instanceof Date ? d.getTime() : Number(d) || 0;

const boardOut = r => ({ id: String(r[0]), title: String(r[1]), klass: String(r[2]), act: String(r[3]), theme: String(r[4]), at: time(r[5]) });
const postOut = r => ({
  id: String(r[1]), parent: String(r[2]), name: String(r[3]), title: String(r[4]), text: String(r[5]),
  color: String(r[6]), ratio: r[7] ? Number(r[8]) || 1 : 0, at: time(r[10]),
});

function findBoard(id) {
  const r = boardRows();
  const i = r.findIndex(x => String(x[0]) === String(id || "") && !x[6]);
  return i < 0 ? null : { row: i + 2, data: boardOut(r[i]) };
}

// 판마다 "마지막으로 바뀐 표시"를 기억해, 바뀐 것이 없으면 시트를 읽지 않음
function bump(id) {
  const rev = Utilities.getUuid();
  CacheService.getScriptCache().put("rev_" + id, rev, KEEP);
  return rev;
}

function load(b) {
  const id = String(b.board || "");
  if (!safeId(id)) return { ok: false, error: "noboard" };
  let rev = CacheService.getScriptCache().get("rev_" + id);
  if (rev && b.rev === rev) return { ok: true, same: true };
  const kept = rev && recall(rev);
  if (kept) return kept;
  const bd = findBoard(id);
  if (!bd) return { ok: false, error: "noboard" };
  if (!rev) rev = bump(id); // 글을 읽기 전에 정해야, 읽는 사이 바뀐 것이 옛 내용으로 굳지 않음
  const res = { ok: true, rev, board: bd.data, posts: postRows().filter(r => String(r[0]) === id).map(postOut) };
  remember(rev, res);
  return res;
}

// 시트를 여는 데 오래 걸려서, 읽은 판 내용을 "바뀐 표시"와 함께 잠시 기억해 둠.
// 글이 바뀌면 표시도 바뀌어 옛 내용은 쓰이지 않음. 시트를 손으로 고친 것은 KEEP(초) 안에 반영됨
const PIECE = 30000; // 캐시 한 칸은 100KB. 한글은 한 글자가 3바이트
function remember(rev, res) {
  // 이모지가 칸 사이에서 잘려도 깨지지 않게 \\u… 로 적음
  const s = JSON.stringify(res).replace(/[\ud800-\udfff]/g, c => "\\u" + c.charCodeAt(0).toString(16));
  const n = Math.ceil(s.length / PIECE), parts = {};
  if (n > 20) return;
  for (let i = 0; i < n; i++) parts["bd_" + rev + "_" + i] = (i ? "" : n + "|") + s.slice(i * PIECE, (i + 1) * PIECE);
  try { CacheService.getScriptCache().putAll(parts, KEEP); } catch (e) {}
}
function recall(rev) {
  const cache = CacheService.getScriptCache(), first = cache.get("bd_" + rev + "_0");
  if (!first) return null;
  const at = first.indexOf("|"), n = Number(first.slice(0, at));
  const keys = Array.from({ length: n - 1 }, (_, i) => "bd_" + rev + "_" + (i + 1)), got = n > 1 ? cache.getAll(keys) : {};
  if (!keys.every(k => got[k])) return null;
  return JSON.parse(first.slice(at + 1) + keys.map(k => got[k]).join(""));
}

function listBoards() {
  const count = {};
  postRows().forEach(r => { if (!r[2]) count[r[0]] = (count[r[0]] || 0) + 1; });
  return { ok: true, boards: boardRows().filter(r => !r[6]).map(r => Object.assign(boardOut(r), { count: count[r[0]] || 0 })) };
}

function exportAll() {
  return {
    ok: true,
    boards: boardRows().filter(r => !r[6]).map(boardOut),
    posts: postRows().map(r => Object.assign(postOut(r), { board: String(r[0]) })),
  };
}

function createBoard(b) {
  if (!safeId(b.id)) return { ok: false, error: "bad" };
  // 같은 요청이 두 번 와도 판은 하나만
  if (boardRows().some(r => String(r[0]) === b.id)) return { ok: true };
  append(boardSheet(), [T(b.id), T(clip(b.title, 60) || "제목 없는 판"), T(clip(b.klass, 20)), T(clip(b.act, 30)), T(clip(b.theme, 40)), new Date(), ""]);
  return { ok: true };
}

function editBoard(b) {
  const bd = findBoard(b.id);
  if (!bd) return { ok: false, error: "noboard" };
  const sh = boardSheet();
  if (b.deleted) sh.getRange(bd.row, 7).setValue("삭제"); // 글은 시트에 그대로 남음
  else sh.getRange(bd.row, 2, 1, 4).setValues([[T(clip(b.title, 60) || "제목 없는 판"), T(clip(b.klass, 20)), T(clip(b.act, 30)), T(clip(b.theme, 40))]]);
  SpreadsheetApp.flush();
  bump(b.id);
  return { ok: true };
}

function folder() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty("PHOTO_FOLDER");
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  const f = DriveApp.createFolder("광장게시판 사진");
  props.setProperty("PHOTO_FOLDER", f.getId());
  return f;
}

function addPost(b) {
  const board = String(b.board || "");
  const name = clip(b.name, 20), title = clip(b.title, 60), text = clip(b.text, 1000);
  const photo = String(b.photo || ""), parent = String(b.parent || "");
  if (!safeId(b.id) || !safeId(b.del)) return { ok: false, error: "bad" };
  if (!name || (!text && !photo) || (!parent && !title)) return { ok: false, error: "empty" };
  if (photo && (photo.indexOf(JPEG) !== 0 || photo.length > MAX_PHOTO)) return { ok: false, error: "photo" };
  if (!findBoard(board)) return { ok: false, error: "noboard" };

  // 사진 저장은 오래 걸리므로 줄 세우기(lock) 밖에서
  let file = null;
  if (photo) file = folder().createFile(Utilities.newBlob(Utilities.base64Decode(photo.slice(JPEG.length)), "image/jpeg", board + "_" + b.id + ".jpg"));

  let saved = false;
  try {
    return locked(() => {
      const mine = postRows().filter(r => String(r[0]) === board);
      if (mine.some(r => String(r[1]) === b.id)) return { ok: true }; // 다시 보낸 요청
      if (mine.length >= MAX_POSTS) return { ok: false, error: "full" };
      if (parent && !mine.some(r => String(r[1]) === parent && !r[2])) return { ok: false, error: "gone" };
      const ratio = Math.min(4, Math.max(0.25, Number(b.ratio) || 1));
      append(postSheet(), [T(board), T(b.id), T(parent), T(name), T(parent ? "" : title), T(text), T(clip(b.color, 12)), file ? T(file.getId()) : "", file ? ratio : "", T(b.del), new Date()]);
      saved = true;
      SpreadsheetApp.flush();
      bump(board);
      return { ok: true };
    });
  } finally {
    if (file && !saved) file.setTrashed(true);
  }
}

function removePost(b) {
  const teacher = !!b.pw;
  if (teacher) { const no = denied(b.pw); if (no) return { ok: false, error: no }; }
  return locked(() => {
    const sh = postSheet(), list = postRows();
    const target = list.find(r => String(r[0]) === String(b.board) && String(r[1]) === String(b.id));
    if (!target) return { ok: true };
    if (!teacher && (!b.del || String(b.del) !== String(target[9]))) return { ok: false, error: "forbidden" };
    // 원글을 지우면 답글도 함께. 줄 번호가 밀리지 않게 아래에서부터
    for (let i = list.length - 1; i >= 0; i--) {
      const r = list[i];
      if (String(r[0]) !== String(b.board) || (String(r[1]) !== String(b.id) && String(r[2]) !== String(b.id))) continue;
      sh.deleteRow(i + 2);
      if (r[7]) { try { DriveApp.getFileById(String(r[7])).setTrashed(true); } catch (e) {} }
    }
    SpreadsheetApp.flush();
    bump(String(b.board));
    return { ok: true };
  });
}

// 사진은 비공개 파일이라 이 스크립트가 읽어서 내줌. 여러 학생이 한꺼번에 열 때를 위해 6시간 기억해 둠
const PART = 95000;
function photos(b) {
  const ids = (Array.isArray(b.ids) ? b.ids : []).slice(0, 4).map(String);
  if (!findBoard(b.board)) return { ok: false, error: "noboard" };
  const cache = CacheService.getScriptCache();
  const list = postRows().filter(r => String(r[0]) === String(b.board) && r[7] && ids.indexOf(String(r[1])) >= 0);
  const res = {};
  list.forEach(r => {
    const key = "ph_" + r[7];
    const n = Number(cache.get(key)) || 0;
    if (n) {
      const keys = Array.from({ length: n }, (_, i) => key + "_" + i);
      const got = cache.getAll(keys);
      if (keys.every(k => got[k])) { res[r[1]] = JPEG + keys.map(k => got[k]).join(""); return; }
    }
    try {
      const data = Utilities.base64Encode(DriveApp.getFileById(String(r[7])).getBlob().getBytes());
      res[r[1]] = JPEG + data;
      const parts = {};
      let c = 0;
      for (let i = 0; i < data.length; i += PART) parts[key + "_" + c++] = data.slice(i, i + PART);
      try { cache.putAll(parts, 21600); cache.put(key, String(c), 21600); } catch (e) {}
    } catch (e) { res[r[1]] = ""; }
  });
  return { ok: true, photos: res };
}
