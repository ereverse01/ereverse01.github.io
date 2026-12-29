/**
 * 지문 어휘 체크 — 지문·학생 기록 서버 (Google Apps Script)
 *
 * [처음 한 번 설치]
 * 1. 새 구글 시트를 만들고 [확장 프로그램 → Apps Script]를 연다.
 * 2. 원래 코드를 지우고 이 파일 내용을 통째로 붙여넣고 저장한다.
 * 3. [프로젝트 설정 → 스크립트 속성]에 TEACHER_PASSWORD 를 추가하고 비밀번호를 적는다. (코드에는 적지 않는다)
 * 4. [배포 → 새 배포 → 웹 앱]  실행: 나 / 액세스 권한: 모든 사용자
 * 5. 나온 주소(https://script.google.com/macros/s/.../exec)를 app.js 맨 위 API_URL에 넣는다.
 *
 * '지문' 탭: 선생님이 저장한 지문과 단어
 * '학생기록' 탭: 학생 × 지문마다 한 줄. 모르는 단어(단어장)가 자동으로 적힌다.
 *   '학번' 칸에는 이레버스 닉네임이, '이름' 칸에는 '시민'이 들어간다. 진짜 학번과 이름은 받지 않는다.
 * '보상코드' 탭: 단어장 시트를 만든 학생에게 준 이레버스 보상 코드.
 *
 * [코드를 새것으로 바꿀 때] 붙여넣고 저장 → 배포 관리 → 연필 → 버전: 새 버전 → 배포 (주소는 그대로)
 */
const ZW = '\u200B'; // 앞에 붙여 두면 시트가 글을 수식·숫자로 바꾸지 않는다
const SETS = { name: '지문', head: ['id', '제목', '지문', '단어(데이터)', '동형문제 횟수', '저장한 때', '이레버스 열쇠'] };
const CODES = { name: '보상코드', head: ['학번', '이름', '지문', '학생 시트 주소', '보상 코드', '받은 때', 'key', '시트 번호'] };
const RECS = { name: '학생기록', head: ['학번', '이름', '지문', '아는 단어 수', '모르는 단어 수', '모르는 단어(단어장)', '외운 단어 수', '마지막으로 한 때', 'key', '데이터'] };

function tab_(t) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(t.name);
  if (!sh) { sh = ss.insertSheet(t.name); sh.appendRow(t.head); sh.setFrozenRows(1); }
  else if (sh.getLastColumn() < t.head.length) sh.getRange(1, 1, 1, t.head.length).setValues([t.head]); // 새로 생긴 열의 제목
  return sh;
}
function rows_(t) { return tab_(t).getDataRange().getValues().slice(1); }
function safe_(s, max) { return ZW + String(s == null ? '' : s).slice(0, max || 45000); }
function plain_(v) { return String(v).replace(/^\u200B/, ''); }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function parse_(v) { try { return JSON.parse(plain_(v)); } catch (e) { return null; } }

function sets_() {
  return rows_(SETS).filter(function (r) { return r[0]; }).map(function (r) {
    return { id: String(r[0]), title: plain_(r[1]), text: plain_(r[2]), words: parse_(r[3]) || [], rounds: Number(r[4]) || 3, reward: !!plain_(r[6] || '') }; // 열쇠 자체는 내보내지 않는다
  });
}
function put_(t, col, key, row) {
  const sh = tab_(t), last = sh.getLastRow();
  const keys = last > 1 ? sh.getRange(2, col + 1, last - 1, 1).getValues() : [];
  for (let i = 0; i < keys.length; i++) if (plain_(keys[i][0]) === key) { sh.getRange(i + 2, 1, 1, row.length).setValues([row]); return; }
  sh.appendRow(row);
}
function who_(q) {
  const sid = String(q.sid || '').replace(/\s/g, '').slice(0, 20), name = String(q.name || '').replace(/\s/g, '').slice(0, 30);
  if (!sid || !name) throw new Error('학번과 이름이 필요해요.');
  return { sid: sid, name: name, key: sid + '|' + name };
}

function doGet() {
  try { return json_({ ok: true, sets: sets_() }); }
  catch (e) { return json_({ ok: false, error: e.message }); }
}

function doPost(e) {
  try {
    const q = JSON.parse(e.postData.contents);
    // ----- 학생 -----
    if (q.action === 'mine') { // 다른 기기에서 하던 기록 이어 하기
      const pre = who_(q).key + '|';
      return json_({ ok: true, recs: rows_(RECS).filter(function (r) { return plain_(r[8]).indexOf(pre) === 0; }).map(function (r) { return parse_(r[9]); }).filter(Boolean) });
    }
    if (q.action === 'code') return locked_(function () { return code_(q); });
    if (q.action === 'record') return locked_(function () { return record_(q); });

    // ----- 선생님 -----
    const pw = PropertiesService.getScriptProperties().getProperty('TEACHER_PASSWORD');
    if (!pw) return json_({ ok: false, error: '스크립트 속성에 TEACHER_PASSWORD가 없어요.' });
    if (q.password !== pw) return json_({ ok: false, error: '교사 비밀번호가 틀렸어요.' });
    if (q.action === 'records') {
      return json_({ ok: true, recs: rows_(RECS).map(function (r) { return { sid: plain_(r[0]), name: plain_(r[1]), rec: parse_(r[9]) }; }).filter(function (x) { return x.rec; }) });
    }
    if (q.action === 'save') return locked_(function () {
      const s = q.set, id = s.id || 'v' + Utilities.getUuid().slice(0, 8);
      const words = JSON.stringify(s.words);
      if (words.length > 44000 || s.text.length > 44000) throw new Error('지문이나 단어가 너무 많아요. 지문을 나눠서 저장해 주세요.');
      const old = rows_(SETS).filter(function (r) { return String(r[0]) === id; })[0];
      let key = old ? plain_(old[6] || '') : '';
      if (s.rkey != null) { key = String(s.rkey).toUpperCase().replace(/[^A-Z0-9]/g, ''); if (String(s.rkey).trim() && key.length !== 16) throw new Error('이레버스 열쇠는 16글자예요. 이레버스의 [열쇠 복사]로 다시 붙여넣어 주세요.'); }
      put_(SETS, 0, id, [id, safe_(s.title, 200), safe_(s.text), safe_(words), Number(s.rounds) || 3, new Date(), key ? safe_(key) : '']);
      return json_({ ok: true, id: id, reward: !!key });
    });
    if (q.action === 'delete') return locked_(function () { // 학생 기록은 남긴다
      const ids = rows_(SETS).map(function (r) { return String(r[0]); }), i = ids.indexOf(String(q.id));
      if (i >= 0) tab_(SETS).deleteRow(i + 2);
      return json_({ ok: true });
    });
    return json_({ ok: false, error: '알 수 없는 요청이에요.' });
  } catch (err) {
    return json_({ ok: false, error: err.message });
  }
}

function locked_(f) {
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try { const out = f(); SpreadsheetApp.flush(); return out; } finally { lock.releaseLock(); }
}

function record_(q) {
  const u = who_(q), rec = q.rec;
  if (!rec || !rec.set || !rec.words) throw new Error('기록이 비어 있어요.');
  const data = JSON.stringify(rec);
  if (data.length > 44000) throw new Error('기록이 너무 커요.');
  const key = u.key + '|' + rec.set;
  // 늦게 도착한 옛 기록이 새 기록을 덮지 않게
  const old = rows_(RECS).filter(function (r) { return plain_(r[8]) === key; }).map(function (r) { return parse_(r[9]); })[0];
  if (old && (old.run > rec.run || (old.run === rec.run && old.n > rec.n))) return json_({ ok: true, kept: true });
  const ws = Object.keys(rec.words), book = ws.filter(function (w) { return rec.words[w].c; });
  const known = ws.filter(function (w) { return !rec.words[w].c && rec.words[w].d.length >= rec.rounds; });
  const text = book.map(function (w) { const r = rec.words[w]; return w + ' = ' + r.k + (r.c === 'guess' ? ' (찍음)' : '') + (r.m ? ' ✓' : ''); }).join('\n');
  put_(RECS, 8, key, [safe_(u.sid), safe_(u.name), safe_(rec.title, 200), known.length, book.length, safe_(text),
    book.filter(function (w) { return rec.words[w].m; }).length, new Date(), safe_(key), safe_(data)]);
  return json_({ ok: true });
}

// ---------- 이레버스 보상 코드 ----------
// 단어장 시트를 만든 학생에게 한 사람에 하나씩. 다시 물어도 같은 코드를 준다.
function code_(q) {
  const u = who_(q), key = u.key + '|' + String(q.set);
  const set = rows_(SETS).filter(function (r) { return String(r[0]) === String(q.set); })[0];
  const rkey = set ? plain_(set[6] || '') : '';
  if (!rkey) throw new Error('이 지문에는 이레버스 보상이 없어요.');
  const row = rows_(RECS).filter(function (r) { return plain_(r[8]) === key; })[0], rec = row && parse_(row[9]);
  if (!rec || rec.phase === 'diag') throw new Error('1단계 확인을 끝까지 마친 뒤에 받을 수 있어요.');
  const code = couponFor_(rkey, u.key), all = rows_(CODES);
  const had = all.filter(function (r) { return plain_(r[6]) === key && plain_(r[4]) === code; })[0];
  if (had) return json_({ ok: true, code: code });
  const book = Object.keys(rec.words).some(function (w) { return rec.words[w].c; });
  let link = '', id = '';
  if (book) { // 모르는 단어가 하나도 없으면 만들 시트도 없으니 바로 준다
    const m = String(q.link || '').match(/docs\.google\.com\/(?:a\/[^\/]+\/)?spreadsheets\/(?:u\/\d+\/)?d\/([\w-]{20,})/);
    if (!m) throw new Error('구글 시트 주소가 아니에요. 단어장 시트를 열고 주소를 그대로 복사해 주세요.');
    id = m[1]; link = 'https://docs.google.com/spreadsheets/d/' + id;
    if (all.some(function (r) { return plain_(r[7]) === id && plain_(r[0]) + '|' + plain_(r[1]) !== u.key; })) throw new Error('다른 학생이 이미 낸 시트 주소예요. 내 단어장 시트의 주소를 넣어 주세요.');
  }
  put_(CODES, 6, key, [safe_(u.sid), safe_(u.name), safe_(plain_(set[1]), 200), link, safe_(code), new Date(), safe_(key), safe_(id)]);
  return json_({ ok: true, code: code });
}
// 열쇠 = 보상 번호 3자 + 비밀 13자, 코드 = 보상 번호 3 + 학생마다 다른 일련 5 + 확인 4. ereverse-city/core.js 의 couponOk 와 같아야 한다.
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
function enc_(str, n) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, str, Utilities.Charset.UTF_8).slice(0, n).map(function (b) { return ABC[(b + 256) % 256 % ABC.length]; }).join('');
}
function couponFor_(rkey, who) {
  const secret = rkey.slice(3), ser = enc_(secret + '|s|' + who, 5);
  return (rkey.slice(0, 3) + ser + enc_(secret + '|m|' + ser, 4)).replace(/(.{4})(?=.)/g, '$1-');
}
