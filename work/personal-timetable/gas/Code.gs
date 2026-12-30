// 3학년 개인시간표 앱 저장소 (GitHub Pages 앱에서 fetch로 사용)
// 열람 암호: 담당자가 앱에서 정하면(setview) 그때부터 잠긴다. 스크립트 속성 vpw에 해시로만 저장. 정하지 않았으면 예전처럼 누구나 읽음
// GET  ?a=load            → 저장된 data(3학년)/g12(1·2학년)/cal(특별한 날)/chg(수업 교체)/bell(교시 시각) 전부. 잠겨 있으면 글자 LOCKED만
//                           (JSON으로 답하면 예전 화면이 저장해 둔 시간표를 빈 것으로 덮어쓰므로 꼭 JSON이 아닌 글자로 둘 것)
// POST {a:'load',vp}       → 위와 같은 자료 (vp: 열람 암호 또는 담당자 암호). 틀리면 {ok:false, locked:true}
// POST {a:'setview',pw,view} → 열람 암호 정하기·바꾸기, view가 비어 있으면 잠금 풀기 (담당자만)
// GET  ?a=ver             → 마지막으로 바뀐 시각(updated)과 잠겼는지(locked)만. 여러 PC의 시간표 알리미가 5분마다 물어보므로 여기서 다른 속성을 읽지 말 것 (하루 읽기 한도)
// POST {a:'setpw',pw}      → 담당자 암호가 없을 때만 처음 정하기
// POST {a:'check',pw}      → 담당자 암호 확인
// POST {a:'save',pw,set}   → set의 키들(data) 저장 (담당자만)
// POST {a:'roster',pw}     → 담임·부담임 명단 (담당자만)
// POST {a:'chpw',pw,newPw} → 암호 바꾸기
// POST {a:'chg',pw,ops,add,remove} → 수업 교체를 서버에 있는 최신 내역 위에 합치기 (다른 창·기기에서 한 교체를 덮어쓰지 않음)
//   ops: [{d,k,v}] (v=null 이면 원래대로), add: 교체 내역 1건, remove: 지울 내역의 id
var KEYS = ['data', 'g12', 'cal', 'chg', 'bell'];
var ADMIN_KEYS = ['roster']; // 담임·부담임 명단: load로는 내주지 않고 담당자에게만
var CHUNK = 2500; // 속성 하나당 9KB 제한 → 한글 3바이트 고려해 2500자씩 나눠 저장

function props() { return PropertiesService.getScriptProperties(); }
function json(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function hash(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, 'tt3:' + s, Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}

// all: 속성 전체를 한 번에 읽어 둔 것 (없으면 여기서 읽음)
function readKey(k, all) {
  all = all || props().getProperties();
  var n = Number(all['k:' + k + ':n'] || 0);
  if (!n) return null;
  var s = '';
  for (var i = 0; i < n; i++) s += all['k:' + k + ':' + i] || '';
  try { return JSON.parse(s); } catch (e) { return null; }
}
function writeKey(k, v) {
  var p = props(), s = JSON.stringify(v), old = Number(p.getProperty('k:' + k + ':n') || 0);
  var obj = {}, n = Math.ceil(s.length / CHUNK);
  for (var i = 0; i < n; i++) obj['k:' + k + ':' + i] = s.slice(i * CHUNK, (i + 1) * CHUNK);
  obj['k:' + k + ':n'] = String(n);
  p.setProperties(obj);
  for (var j = n; j < old; j++) p.deleteProperty('k:' + k + ':' + j);
}

// 예전에 압축({z})해서 저장한 교체 내역도 읽기
function readChg(all) {
  var v = readKey('chg', all);
  if (v && v.z) {
    var blob = Utilities.newBlob(Utilities.base64Decode(v.z), 'application/x-gzip');
    v = JSON.parse(Utilities.ungzip(blob).getDataAsString('UTF-8'));
  }
  v = v || {};
  return { CHG: v.CHG || {}, LOG: (v.LOG || []).map(function (e, i) { if (!e.id) e.id = e.at + '#' + i; return e; }) };
}

function doGet(e) {
  if (e && e.parameter && e.parameter.a === 'ver') return json({ ok: true, updated: props().getProperty('updated') || '', locked: !!props().getProperty('vpw') });
  var all = props().getProperties();
  if (all.vpw) return ContentService.createTextOutput('LOCKED');
  return json(everything(all));
}
function everything(all) {
  var r = { ok: true, hasPw: !!all.pw, updated: all.updated || '', locked: !!all.vpw };
  KEYS.forEach(function (k) { r[k] = k === 'chg' ? readChg(all) : readKey(k, all); });
  return r;
}

function doPost(e) {
  var b;
  try { b = JSON.parse(e.postData.contents); } catch (err) { return json({ ok: false, msg: '잘못된 요청' }); }
  if (b.a === 'load') {
    var all = props().getProperties(), h = hash(b.vp || '');
    if (all.vpw && h !== all.vpw && h !== all.pw) return json({ ok: false, locked: true, msg: '열람 암호가 맞지 않아요.' });
    return json(everything(all));
  }
  var p = props(), pw = p.getProperty('pw');
  if (b.a === 'setpw') {
    if (pw) return json({ ok: false, msg: '이미 담당자 암호가 있어요.' });
    if (!b.pw || String(b.pw).length < 4) return json({ ok: false, msg: '암호는 4자 이상으로 해 주세요.' });
    p.setProperty('pw', hash(b.pw));
    return json({ ok: true });
  }
  if (!pw || hash(b.pw || '') !== pw) return json({ ok: false, msg: '담당자 암호가 틀려요.' });
  if (b.a === 'check') return json({ ok: true });
  if (b.a === 'roster') return json({ ok: true, roster: readKey('roster') });
  if (b.a === 'setview') {
    var view = String(b.view || '').trim();
    if (!view) { p.deleteProperty('vpw'); return json({ ok: true, locked: false }); }
    if (view.length < 6) return json({ ok: false, msg: '열람 암호는 6자 이상으로 해 주세요.' });
    if (hash(view) === pw) return json({ ok: false, msg: '담당자 암호와 다르게 정해 주세요.' });
    p.setProperty('vpw', hash(view));
    return json({ ok: true, locked: true });
  }
  if (b.a === 'chpw') {
    if (!b.newPw || String(b.newPw).length < 4) return json({ ok: false, msg: '암호는 4자 이상으로 해 주세요.' });
    p.setProperty('pw', hash(b.newPw));
    return json({ ok: true });
  }
  if (b.a === 'chg') {
    var lk = LockService.getScriptLock();
    lk.waitLock(20000);
    try {
      var c = readChg();
      (b.ops || []).forEach(function (o) {
        if (o.v) { (c.CHG[o.d] = c.CHG[o.d] || {})[o.k] = o.v; }
        else if (c.CHG[o.d]) { delete c.CHG[o.d][o.k]; if (!Object.keys(c.CHG[o.d]).length) delete c.CHG[o.d]; }
      });
      if (b.add) c.LOG.push(b.add);
      if (b.remove) c.LOG = c.LOG.filter(function (e) { return e.id !== b.remove; });
      writeKey('chg', c);
      var t = new Date().toISOString();
      p.setProperty('updated', t);
      return json({ ok: true, updated: t, chg: c });
    } finally { lk.releaseLock(); }
  }
  if (b.a === 'save') {
    // 예전 화면이 교체 내역 전체를 덮어쓰지 못하게
    if (b.set && b.set.chg) return json({ ok: false, msg: '앱이 새로 바뀌었어요. 페이지를 새로고침한 뒤 다시 해 주세요.' });
    var lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      Object.keys(b.set || {}).forEach(function (k) { if (KEYS.concat(ADMIN_KEYS).indexOf(k) >= 0) writeKey(k, b.set[k]); });
      var now = new Date().toISOString();
      p.setProperty('updated', now);
      return json({ ok: true, updated: now });
    } finally { lock.releaseLock(); }
  }
  return json({ ok: false, msg: '알 수 없는 요청' });
}
