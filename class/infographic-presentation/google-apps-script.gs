/**
 * Infographic Presentation — 학생 기록 자동 수집용 Google Apps Script
 *
 * 학생이 입력한 글 기록(학번, 이름, Title, Main Message, Key Information, Organizer, Design Prompt)을
 * 학생이 파일을 내지 않아도 이 스프레드시트의 "Records" 시트에 자동으로 모읍니다. (무료, 학생 로그인 불필요)
 * 학생이 STEP 4에서 올린 그래픽 이미지는 내 Google Drive의 "Infographic 그래픽" 폴더에 저장되고,
 * "Graphics" 시트에 목록이 남습니다. 교사 화면의 [반별 그래픽 열람]에서 반별로 볼 수 있습니다.
 * 교사 화면 [발표 평가 · 생기부]에서 불러온 명렬은 "Roster" 시트에, 상/중/하·서술 평가·생기부 문구는
 * "Evaluations" 시트에 저장됩니다. (시트에서 직접 고쳐도 됩니다)
 * 생기부 문구는 교사 화면에서 요청문·그래픽을 복사해 무료 AI(Claude 웹 등)에 붙여넣어 만듭니다. (API 키·비용 없음)
 * 기록을 지키는 장치: 빈 칸이 와도 이미 저장된 내용은 지우지 않고, 한 번 제출한 기록은 미제출로 되돌아가지 않습니다.
 * 학생이 [최종 제출]을 누를 때마다, 그리고 기록·그래픽 줄을 지울 때마다 "Backup" 시트에 사본을 남깁니다.
 * (사라진 기록은 Backup 시트의 data 열에서 찾을 수 있습니다)
 * 녹음·영상 파일은 여기로 오지 않습니다. 그것들은 학생이 내는 제출 ZIP으로 받습니다.
 *
 * [설치 방법 — 교사가 한 번만]
 * 1. Google 스프레드시트를 새로 만든다.
 * 2. 메뉴 [확장 프로그램] → [Apps Script]를 연다.
 * 3. 편집기에 있던 내용을 지우고 이 파일 전체를 붙여넣는다.
 * 4. 아래 TEACHER_KEY 를 나만 아는 문자열로 바꾼다. (교사 화면에서 기록을 불러올 때 입력)
 * 5. 위쪽 함수 목록에서 setup 을 고르고 [실행] → 권한 승인. (Drive에 그래픽 폴더를 만든다)
 * 6. [배포] → [새 배포] → 유형 "웹 앱" → 실행: "나" / 액세스 권한: "모든 사용자" → [배포].
 * 7. 표시된 "웹 앱 URL"(https://script.google.com/macros/s/…/exec)을 복사해
 *    index.html 의 SHEET_URL = '' 따옴표 안에 붙여넣는다.
 *
 * 이 코드를 고친 뒤에는 [배포] → [배포 관리] → 수정(연필) → 버전 "새 버전" → [배포]를 해야 반영됩니다.
 */

const TEACHER_KEY = '여기에_교사용_키를_정하세요';

const HEAD = ['학번', '이름', 'Title', 'Main Message', 'Key Information', 'Graphic Organizer', 'Graphic Design Prompt',
  'Presentation Script', '그래픽 업로드', '발표 녹음', '제출 여부', '제출 시간', '마지막 저장 시간', 'data'];
const SCRIPT_COL = 8;   // 'Presentation Script' 열 (예전 시트에는 없어서 자동으로 끼워 넣는다)
const HEAD_G = ['학번', '이름', '파일 ID', '업로드 시간', '파일 링크'];
const HEAD_E = ['학번', '이름', '상중하', '서술 평가', '생기부 문구', '프롬프트·이미지 분석', '평가 시간'];
const HEAD_R = ['학번', '학년', '반', '번호', '성명'];
const HEAD_B = ['보관 시간', '사유', '종류', '학번', '이름', '제출 시간', '파일 ID', 'data'];
const FOLDER_NAME = 'Infographic 그래픽';

// 처음 한 번 편집기에서 실행: Drive 권한 승인 + 그래픽 폴더 만들기
function setup() {
  Logger.log('그래픽 폴더: ' + folder_().getUrl());
  gSheet_();
}

function doPost(e) {
  try {
    const req = JSON.parse(e.postData.contents);
    const teacher = TEACHER_KEY.indexOf('여기에') !== 0 && req.key === TEACHER_KEY;

    // 학생 요청은 확인 코드 검사 ("Codes" 시트에 코드가 하나라도 있을 때부터)
    if (['check', 'save', 'image', 'load'].indexOf(req.action) >= 0) {
      const who = req.action === 'save' ? (req.data || {}) : req;
      const bad = checkCode_(String(who.studentId || '').trim(), String(who.name || '').trim(), String(req.code || '').trim());
      if (bad) return out_({ ok: false, error: bad });
      if (codesOn_()) delete req.old;   // 코드를 쓰는 동안에는 학생 요청으로 다른 줄을 지우지 않는다
      if (req.action === 'check') return out_({ ok: true });
    }

    // 교사: 확인 코드 만들기·보기 (이미 있는 코드는 바꾸지 않는다. 기록·그래픽 시트는 읽기만 한다)
    if (req.action === 'codes') {
      if (!teacher) return out_({ ok: false, error: 'key' });
      return locked_(function () { return out_({ ok: true, codes: makeCodes_() }); });
    }

    if (req.action === 'list') {
      if (!teacher) return out_({ ok: false, error: 'key' });
      const sh = sheet_();
      const rows = sh.getLastRow() > 1 ? sh.getRange(2, HEAD.length, sh.getLastRow() - 1, 1).getValues() : [];
      const records = [];
      rows.forEach(function (r) { try { records.push(JSON.parse(r[0])); } catch (err) {} });
      return out_({ ok: true, records: records });
    }

    if (req.action === 'save') {
      const incoming = req.data || {};
      const id = String(incoming.studentId || '').trim(), name = String(incoming.name || '').trim();
      if (!id || !name || JSON.stringify(incoming).length > 40000) return out_({ ok: false, error: 'data' });
      return locked_(function () {
        const sh = sheet_();
        // 학번과 이름이 모두 같은 줄만 고친다 (학번을 잘못 쳐도 다른 친구 기록을 덮어쓰지 않게)
        const found = findRow_(sh, id, name), at = found || sh.getLastRow() + 1;
        const before = found ? recordAt_(sh, found) : null;
        // 빈 칸으로 온 항목은 이미 있는 내용을 지우지 않는다 (다른 컴퓨터·지워진 브라우저에서 빈 기록이 와도 안전)
        const d = merge_(before, incoming);
        if (before && before.submittedAt && !incoming.submittedAt) d.submittedAt = before.submittedAt;   // 제출 → 미제출로 되돌리지 않음
        const json = JSON.stringify(d);
        const row = [id, name, d.title || '', d.mainMessage || '',
          (d.keyInformation || []).map(function (k, i) { return (i + 1) + '. ' + k; }).join('\n'),
          d.organizer || '', d.designPrompt || '', d.presentationScript || '', d.hasGraphic ? 'O' : '', d.hasAudio ? 'O' : '',
          d.submittedAt ? '제출' : '미제출', time_(d.submittedAt), time_(d.savedAt), json];
        sh.getRange(at, 1, 1, HEAD.length).setNumberFormat('@').setValues([row]);
        if (d.submittedAt && (!before || before.submittedAt !== d.submittedAt)) backup_('최종 제출', '기록', id, name, d.submittedAt, '', json);
        dropOld_(req.old, id, name);
        return out_({ ok: true });
      });
    }

    // 학생 그래픽 업로드: 파일은 잠금 밖에서 만들고, 목록 시트만 잠금 안에서 고친다
    if (req.action === 'image') {
      const id = String(req.studentId || '').trim(), name = String(req.name || '').trim();
      const b64 = String(req.data || '');
      if (!id || !name || !b64 || b64.length > 20000000) return out_({ ok: false, error: 'data' });
      const png = req.mime === 'image/png';
      const folder = locked_(folder_);
      const file = folder.createFile(Utilities.newBlob(Utilities.base64Decode(b64), png ? 'image/png' : 'image/jpeg',
        id + '_' + name + (png ? '.png' : '.jpg')));
      return locked_(function () {
        const sh = gSheet_();
        let at = findRow_(sh, id, name);   // 학번과 이름이 모두 같은 줄만 바꾼다
        if (at) {
          const old = String(sh.getRange(at, 3).getValue());   // 예전 그래픽은 휴지통으로
          if (old) try { DriveApp.getFileById(old).setTrashed(true); } catch (err) {}
        } else at = sh.getLastRow() + 1;
        sh.getRange(at, 1, 1, HEAD_G.length).setNumberFormat('@')
          .setValues([[id, name, file.getId(), time_(new Date().toISOString()), file.getUrl()]]);
        dropOld_(req.old, id, name);
        return out_({ ok: true });
      });
    }

    // 교사: 그래픽 목록
    if (req.action === 'images') {
      if (!teacher) return out_({ ok: false, error: 'key' });
      const sh = gSheet_();
      const rows = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, 4).getValues() : [];
      return out_({ ok: true, images: rows.filter(function (r) { return r[2]; }).map(function (r) {
        return { studentId: String(r[0]), name: String(r[1]), fileId: String(r[2]), at: String(r[3]) };
      }) });
    }

    // 교사: 그래픽 한 장 (목록에 있는 파일만)
    if (req.action === 'img') {
      if (!teacher) return out_({ ok: false, error: 'key' });
      const sh = gSheet_();
      const ids = sh.getLastRow() > 1 ? sh.getRange(2, 3, sh.getLastRow() - 1, 1).getValues() : [];
      if (!ids.some(function (r) { return String(r[0]) === req.fileId; })) return out_({ ok: false, error: 'file' });
      const blob = DriveApp.getFileById(req.fileId).getBlob();
      return out_({ ok: true, mime: blob.getContentType(), data: Utilities.base64Encode(blob.getBytes()) });
    }

    // 학생: 다른 컴퓨터에서 이어 하기 — 학번과 이름이 모두 맞는 내 기록과 그래픽을 돌려준다
    if (req.action === 'load') {
      const id = String(req.studentId || '').trim(), name = String(req.name || '').trim();
      if (!id || !name) return out_({ ok: false, error: 'data' });
      const sh = sheet_(), at = findRow_(sh, id, name);
      const record = at ? recordAt_(sh, at) : null;
      let graphic = null;
      const g = gSheet_(), ga = findRow_(g, id, name);
      if (ga) try {
        const blob = DriveApp.getFileById(String(g.getRange(ga, 3).getValue())).getBlob();
        graphic = { mime: blob.getContentType(), data: Utilities.base64Encode(blob.getBytes()) };
      } catch (err) {}
      return out_({ ok: true, record: record, graphic: graphic });
    }

    // 교사: 잘못 들어간 그래픽 지우기 (파일은 Drive 휴지통으로)
    if (req.action === 'imgDel') {
      if (!teacher) return out_({ ok: false, error: 'key' });
      return locked_(function () {
        const sh = gSheet_();
        const ids = sh.getLastRow() > 1 ? sh.getRange(2, 3, sh.getLastRow() - 1, 1).getValues() : [];
        for (let i = ids.length - 1; i >= 0; i--) if (String(ids[i][0]) === String(req.fileId || '')) {
          const r = sh.getRange(i + 2, 1, 1, 2).getValues()[0];
          backup_('교사가 그래픽 삭제 (Drive 휴지통)', '그래픽', r[0], r[1], '', req.fileId, '');
          try { DriveApp.getFileById(req.fileId).setTrashed(true); } catch (err) {}
          sh.deleteRow(i + 2);
          return out_({ ok: true });
        }
        return out_({ ok: false, error: 'file' });
      });
    }

    // 교사: 잘못 들어간 학생 기록 줄 지우기 (학번 + 이름이 같은 줄)
    if (req.action === 'recDel') {
      if (!teacher) return out_({ ok: false, error: 'key' });
      return locked_(function () {
        const sh = sheet_(), at = findRow_(sh, String(req.studentId || '').trim(), String(req.name || '').trim());
        if (!at) return out_({ ok: false, error: 'data' });
        const old = recordAt_(sh, at) || {};
        backup_('교사가 기록 줄 삭제', '기록', req.studentId, req.name, old.submittedAt || '', '', JSON.stringify(old));
        sh.deleteRow(at);
        return out_({ ok: true });
      });
    }

    // 교사: 발표 평가 목록
    if (req.action === 'evals') {
      if (!teacher) return out_({ ok: false, error: 'key' });
      const sh = eSheet_();
      const rows = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, HEAD_E.length).getDisplayValues() : [];
      return out_({ ok: true, evals: rows.filter(function (r) { return String(r[0]).trim(); }).map(function (r) {
        return { studentId: String(r[0]).trim(), name: r[1], level: r[2], note: r[3], seteuk: r[4], analysis: r[5], at: r[6] };
      }) });
    }

    // 교사: 발표 평가 저장 (같은 학번이 있으면 그 줄을 고친다)
    if (req.action === 'evalSave') {
      if (!teacher) return out_({ ok: false, error: 'key' });
      const ev = req.eval || {};
      const id = String(ev.studentId || '').trim();
      const cut = function (v, n) { return String(v || '').slice(0, n); };
      if (!id) return out_({ ok: false, error: 'data' });
      return locked_(function () {
        const sh = eSheet_();
        const at = findRow_(sh, id) || sh.getLastRow() + 1;
        const at_ = time_(new Date().toISOString());
        sh.getRange(at, 1, 1, HEAD_E.length).setNumberFormat('@')
          .setValues([[id, String(ev.name || '').trim(), cut(ev.level, 10), cut(ev.note, 20000), cut(ev.seteuk, 20000), cut(ev.analysis, 20000), at_]]);
        return out_({ ok: true, at: at_ });
      });
    }

    // 교사: 명렬
    if (req.action === 'roster') {
      if (!teacher) return out_({ ok: false, error: 'key' });
      const sh = rSheet_();
      const rows = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, HEAD_R.length).getDisplayValues() : [];
      return out_({ ok: true, roster: rows.filter(function (r) { return String(r[0]).trim(); }).map(function (r) {
        return { studentId: String(r[0]).trim(), grade: r[1], cls: r[2], num: r[3], name: r[4] };
      }) });
    }

    // 교사: 명렬 저장 (통째로 바꾼다)
    if (req.action === 'rosterSave') {
      if (!teacher) return out_({ ok: false, error: 'key' });
      const list = (req.students || []).slice(0, 3000).map(function (s) {
        return [String(s.studentId || '').trim(), String(s.grade || ''), String(s.cls || ''), String(s.num || ''), String(s.name || '').trim()];
      }).filter(function (r) { return r[0] && r[4]; });
      return locked_(function () {
        const sh = rSheet_();
        if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, HEAD_R.length).clearContent();
        if (list.length) sh.getRange(2, 1, list.length, HEAD_R.length).setNumberFormat('@').setValues(list);
        return out_({ ok: true, count: list.length });
      });
    }

    return out_({ ok: false, error: 'action' });
  } catch (err) {
    return out_({ ok: false, error: String(err) });
  }
}

function cSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName('Codes');
  if (!sh) sh = ss.insertSheet('Codes');
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, 3).setValues([['학번', '이름', '확인 코드']]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function codeRows_() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Codes');
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, 3).getDisplayValues()
    .map(function (r) { return r.map(function (v) { return String(v).trim(); }); });
}

function codesOn_() { return codeRows_().length > 0; }

// 통과하면 '', 아니면 'code'(틀림) 또는 'wait'(10번 넘게 틀려 10분 잠금)
function checkCode_(id, name, code) {
  const rows = codeRows_();
  if (!rows.length) return '';
  const cache = CacheService.getScriptCache(), k = 'fail:' + id;
  const fails = Number(cache.get(k) || 0);
  if (fails >= 10) return 'wait';
  if (code && rows.some(function (r) { return r[0] === id && r[1] === name && r[2] === code; })) return '';
  cache.put(k, String(fails + 1), 600);
  return 'code';
}

// 명렬 + 이미 낸 학생(기록·그래픽) 가운데 코드가 없는 학생에게 6자리 코드를 만든다
function makeCodes_() {
  const have = {}, add = [];
  codeRows_().forEach(function (r) { have[r[0] + '|' + r[1]] = true; });
  const take = function (name, idCol, nameCol) {
    const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
    if (!sh || sh.getLastRow() < 2) return;
    sh.getRange(2, 1, sh.getLastRow() - 1, nameCol).getDisplayValues().forEach(function (r) {
      const id = String(r[idCol - 1]).trim(), nm = String(r[nameCol - 1]).trim(), key = id + '|' + nm;
      if (!id || !nm || have[key]) return;
      have[key] = true;
      add.push([id, nm, String(Math.floor(100000 + Math.random() * 900000))]);
    });
  };
  take('Roster', 1, 5);
  take('Records', 1, 2);
  take('Graphics', 1, 2);
  if (add.length) {
    const sh = cSheet_();
    sh.getRange(sh.getLastRow() + 1, 1, add.length, 3).setNumberFormat('@').setValues(add);
  }
  return codeRows_().map(function (r) { return { studentId: r[0], name: r[1], code: r[2] }; });
}

function locked_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try { return fn(); } finally { lock.releaseLock(); }
}

// name 을 주면 학번(1열)과 이름(2열)이 모두 같은 줄을 찾는다
function findRow_(sh, id, name) {
  if (sh.getLastRow() < 2) return 0;
  const rows = sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues();
  for (let i = 0; i < rows.length; i++)
    if (String(rows[i][0]).trim() === id && (name === undefined || String(rows[i][1]).trim() === name)) return i + 2;
  return 0;
}

// 같은 학생이 학번(또는 이름)만 고쳐 쓴 경우: 예전에 잘못 보낸 기록·그래픽 줄을 지운다.
// 학번과 이름이 둘 다 바뀌었으면 다른 학생일 수 있으니 지우지 않는다.
// 이미 제출한 기록은 지우지 않고, 지우는 줄은 모두 Backup 시트에 남긴다 (그래픽 파일도 Drive 에 그대로 둔다)
function dropOld_(old, id, name) {
  if (!old) return;
  const oid = String(old.studentId || '').trim(), oname = String(old.name || '').trim();
  if (!oid || !oname || (oid === id && oname === name) || (oid !== id && oname !== name)) return;
  const why = '학번·이름 수정 → ' + id + ' ' + name;
  const r = sheet_(), ra = findRow_(r, oid, oname);
  const rec = ra ? recordAt_(r, ra) : null;
  if (rec && rec.submittedAt) return;   // 제출까지 한 기록이면 다른 학생 것일 수 있으니 그대로 둔다
  if (ra) { backup_(why, '기록', oid, oname, '', '', JSON.stringify(rec || {})); r.deleteRow(ra); }
  const g = gSheet_(), ga = findRow_(g, oid, oname);
  if (ga) { backup_(why, '그래픽', oid, oname, '', String(g.getRange(ga, 3).getValue()), ''); g.deleteRow(ga); }
}

// Records 시트 한 줄의 원본(JSON)
function recordAt_(sh, at) {
  try { return JSON.parse(sh.getRange(at, HEAD.length).getValue()); } catch (err) { return null; }
}

function isEmpty_(v) {
  if (v === undefined || v === null || v === '' || v === false) return true;
  if (Array.isArray(v)) return v.length === 0;
  if (typeof v === 'object') return Object.keys(v).every(function (k) { return isEmpty_(v[k]); });
  return false;
}
// 새 기록을 쓰되, 새 기록에서 비어 있는 항목은 예전 내용을 남긴다
function merge_(oldD, newD) {
  if (!oldD) return newD;
  const out = {};
  Object.keys(oldD).concat(Object.keys(newD)).forEach(function (k) {
    if (k in out) return;
    const o = oldD[k], n = newD[k];
    if (n && o && typeof n === 'object' && typeof o === 'object' && !Array.isArray(n) && !Array.isArray(o)) out[k] = merge_(o, n);
    else out[k] = isEmpty_(n) && !isEmpty_(o) ? o : (n === undefined ? o : n);
  });
  return out;
}

function backup_(why, kind, id, name, submittedAt, fileId, json) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName('Backup');
  if (!sh) sh = ss.insertSheet('Backup');
  if (sh.getLastRow() === 0) { sh.getRange(1, 1, 1, HEAD_B.length).setValues([HEAD_B]).setFontWeight('bold'); sh.setFrozenRows(1); }
  sh.getRange(sh.getLastRow() + 1, 1, 1, HEAD_B.length).setNumberFormat('@')
    .setValues([[time_(new Date().toISOString()), why, kind, String(id || ''), String(name || ''), time_(submittedAt), String(fileId || ''), String(json || '')]]);
}

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName('Records');
  if (!sh) sh = ss.insertSheet('Records');
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, HEAD.length).setValues([HEAD]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.hideColumns(HEAD.length);   // 마지막 'data' 열은 교사 화면이 읽는 원본이라 숨겨 둔다
  } else if (sh.getRange(1, SCRIPT_COL).getValue() !== HEAD[SCRIPT_COL - 1]) {
    sh.insertColumnBefore(SCRIPT_COL);   // 예전 시트: 대본 열을 끼워 넣으면 'data' 열은 맨 끝으로 밀린다
    sh.getRange(1, SCRIPT_COL).setValue(HEAD[SCRIPT_COL - 1]).setFontWeight('bold');
  }
  return sh;
}

function gSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName('Graphics');
  if (!sh) sh = ss.insertSheet('Graphics');
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, HEAD_G.length).setValues([HEAD_G]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function eSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName('Evaluations');
  if (!sh) sh = ss.insertSheet('Evaluations');
  if (sh.getRange(1, 1, 1, HEAD_E.length).getValues()[0].join('|') !== HEAD_E.join('|')) {
    sh.getRange(1, 1, 1, HEAD_E.length).setValues([HEAD_E]).setFontWeight('bold');   // 새 시트 또는 예전 머리글
    sh.setFrozenRows(1);
  }
  return sh;
}

function rSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName('Roster');
  if (!sh) sh = ss.insertSheet('Roster');
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, HEAD_R.length).setValues([HEAD_R]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function folder_() {
  const props = PropertiesService.getScriptProperties();
  const fid = props.getProperty('FOLDER_ID');
  if (fid) try { const f = DriveApp.getFolderById(fid); if (!f.isTrashed()) return f; } catch (err) {}
  const f = DriveApp.createFolder(FOLDER_NAME);
  props.setProperty('FOLDER_ID', f.getId());
  return f;
}

function time_(iso) {
  if (!iso) return '';
  return Utilities.formatDate(new Date(iso), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm');
}

function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
