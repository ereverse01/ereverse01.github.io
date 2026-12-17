/**
 * QR 파일 교환 — 구글 드라이브를 임시 저장소로 쓰는 서버
 *
 * 설치
 *  1. https://script.google.com 에서 새 프로젝트 → 이 파일 내용을 전부 붙여넣고 저장
 *  2. 위쪽 함수 목록에서 setup 선택 → 실행 → 권한 허용
 *     실행 기록(로그)에 나오는 "비밀번호"를 적어 둔다
 *  3. 배포 → 새 배포 → 유형: 웹 앱 / 실행: 나 / 액세스: 모든 사용자 → 배포
 *  4. 나온 웹 앱 주소(.../exec)와 비밀번호를 앱 첫 화면에 입력
 */

var FOLDER_NAME = 'QR파일교환_임시';
var MAX_TTL_MIN = 24 * 60;

function setup() {
  var p = PropertiesService.getScriptProperties();
  if (!p.getProperty('SECRET')) p.setProperty('SECRET', Utilities.getUuid() + Utilities.getUuid());
  if (!p.getProperty('PASSWORD')) p.setProperty('PASSWORD', Utilities.getUuid().replace(/-/g, '').slice(0, 10));
  root_();
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'cleanup') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('cleanup').timeBased().everyMinutes(10).create();
  Logger.log('비밀번호: ' + p.getProperty('PASSWORD'));
}

/** 10분마다 자동 실행: 시간이 지난 방을 휴지통으로 보낸다 */
function cleanup() {
  var it = root_().getFolders();
  var now = Date.now();
  while (it.hasNext()) {
    var f = it.next();
    var exp = Number(f.getName().split('_')[1]);
    if (exp && exp < now) f.setTrashed(true);
  }
}

function root_() {
  var p = PropertiesService.getScriptProperties();
  var id = p.getProperty('ROOT_ID');
  if (id) {
    try {
      var f = DriveApp.getFolderById(id);
      if (!f.isTrashed()) return f;
    } catch (e) {}
  }
  var nf = DriveApp.createFolder(FOLDER_NAME);
  p.setProperty('ROOT_ID', nf.getId());
  return nf;
}

function sign_(room, exp) {
  var secret = PropertiesService.getScriptProperties().getProperty('SECRET');
  if (!secret) throw new Error('Apps Script에서 setup 함수를 먼저 실행해 주세요.');
  var sig = Utilities.computeHmacSha256Signature(room + '.' + exp, secret);
  return Utilities.base64EncodeWebSafe(sig).replace(/=+$/, '');
}

function room_(q) {
  if (!/^[a-f0-9]{32}$/.test(q.room) || q.token !== sign_(q.room, q.exp)) throw new Error('잘못된 링크입니다.');
  if (Number(q.exp) < Date.now()) throw new Error('시간이 지나 닫힌 방입니다.');
  var it = root_().getFoldersByName(q.room + '_' + q.exp);
  while (it.hasNext()) {
    var f = it.next();
    if (!f.isTrashed()) return f;
  }
  throw new Error('이미 닫힌 방입니다.');
}

function doGet() {
  return json_({ ok: true, app: 'qr-file-share' });
}

function doPost(e) {
  try {
    var q = JSON.parse(e.postData.contents);
    var fn = { create: create_, list: list_, put: put_, commit: commit_, get: get_, close: close_ }[q.action];
    if (!fn) throw new Error('알 수 없는 요청입니다.');
    var out = fn(q) || {};
    out.ok = true;
    return json_(out);
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message || err) });
  }
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function create_(q) {
  var pw = PropertiesService.getScriptProperties().getProperty('PASSWORD');
  if (!pw || q.password !== pw) throw new Error('비밀번호가 맞지 않습니다.');
  var ttl = Math.min(Math.max(Number(q.ttl) || 60, 5), MAX_TTL_MIN);
  var room = Utilities.getUuid().replace(/-/g, '');
  var exp = String(Date.now() + ttl * 60000);
  root_().createFolder(room + '_' + exp);
  return { room: room, exp: exp, token: sign_(room, exp) };
}

function checkFid_(q) {
  if (!/^[a-f0-9]{32}$/.test(q.fid)) throw new Error('잘못된 파일 번호입니다.');
}

function put_(q) {
  checkFid_(q);
  var idx = Math.floor(Number(q.idx));
  if (!(idx >= 0 && idx < 1000)) throw new Error('잘못된 조각 번호입니다.');
  var name = q.fid + '.' + idx;
  var folder = room_(q);
  var old = folder.getFilesByName(name); // 재시도로 같은 조각이 또 온 경우
  while (old.hasNext()) old.next().setTrashed(true);
  folder.createFile(Utilities.newBlob(Utilities.base64Decode(q.data), 'application/octet-stream', name));
}

function commit_(q) {
  checkFid_(q);
  var meta = {
    fid: q.fid,
    name: String(q.name || '파일').slice(0, 200),
    type: String(q.type || ''),
    size: Number(q.size) || 0,
    chunks: Math.floor(Number(q.chunks)) || 0,
    at: Date.now()
  };
  var folder = room_(q);
  if (folder.getFilesByName(q.fid + '.json').hasNext()) return;
  folder.createFile(q.fid + '.json', JSON.stringify(meta), 'application/json');
}

function list_(q) {
  var it = room_(q).getFiles();
  var files = [];
  while (it.hasNext()) {
    var f = it.next();
    if (/^[a-f0-9]{32}\.json$/.test(f.getName()) && !f.isTrashed()) {
      files.push(JSON.parse(f.getBlob().getDataAsString()));
    }
  }
  files.sort(function (a, b) { return b.at - a.at; });
  return { files: files };
}

function get_(q) {
  checkFid_(q);
  var it = room_(q).getFilesByName(q.fid + '.' + Math.floor(Number(q.idx)));
  while (it.hasNext()) {
    var f = it.next();
    if (!f.isTrashed()) return { data: Utilities.base64Encode(f.getBlob().getBytes()) };
  }
  throw new Error('파일 조각을 찾을 수 없습니다.');
}

function close_(q) {
  room_(q).setTrashed(true);
}
