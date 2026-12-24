/**
 * 모두의 진도표 – 구글 시트 저장소
 *
 * 모두의 진도표(index.html)이 보낸 내용을 이 시트의 'data' 탭에 저장하고,
 * 저장된 최신 내용을 돌려줍니다.
 * 여러 기기에서 고친 내용은 항목(학기·시간표·날짜별 수정)마다 더 나중에 고친 쪽을 남깁니다.
 */

const SHEET_NAME = 'data';
const CHUNK = 40000; // 셀 하나에 5만 자까지라 나눠서 저장

function emptyData_() {
  return { app: 'jindo-share', v: 1, items: {} };
}

// 주소를 브라우저로 열면 연결 확인용으로 저장된 항목 수를 보여줌
function doGet() {
  const d = read_();
  return json_({ app: 'jindo-share', ok: true, count: Object.keys(d.items).length });
}

// 모두의 진도표이 보낸 내용과 합쳐서 저장하고, 합친 결과를 돌려줌
function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const incoming = JSON.parse(e.postData.contents);
    if (!incoming || incoming.app !== 'jindo-share') return json_({ error: 'not jindo-share data' });
    const merged = merge_(read_(), incoming);
    write_(merged);
    return json_(merged);
  } finally {
    lock.releaseLock();
  }
}

function merge_(a, b) {
  const out = emptyData_();
  const A = a.items || {}, B = b.items || {};
  Object.keys(A).concat(Object.keys(B)).forEach(function (k) {
    const x = A[k], y = B[k];
    out.items[k] = !x ? y : !y ? x : ((y.t || 0) > (x.t || 0) ? y : x);
  });
  return out;
}

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  return ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
}

function read_() {
  const sh = sheet_();
  const n = sh.getLastRow();
  if (!n) return emptyData_();
  // 각 칸 앞의 '~' 는 수식(=…)으로 읽히지 않게 붙인 표시
  const s = sh.getRange(1, 1, n, 1).getValues().map(function (r) { return String(r[0]).slice(1); }).join('');
  try {
    const d = JSON.parse(s);
    return d && d.items ? d : emptyData_();
  } catch (err) {
    return emptyData_();
  }
}

function write_(data) {
  const s = JSON.stringify(data);
  const rows = [];
  for (let i = 0; i < s.length; i += CHUNK) rows.push(['~' + s.slice(i, i + CHUNK)]);
  const sh = sheet_();
  sh.clearContents();
  sh.getRange(1, 1, rows.length, 1).setValues(rows);
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
