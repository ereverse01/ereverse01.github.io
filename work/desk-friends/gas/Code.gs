/**
 * 바탕화면 친구들 — 대화·출근 순서를 모아 주는 작은 서버
 *
 * 설치
 *  1. https://script.google.com 에서 새 프로젝트 → 이 파일 내용을 전부 붙여넣고 저장
 *  2. 배포 → 새 배포 → 유형: 웹 앱 / 실행: 나 / 액세스: 모든 사용자 → 배포 (권한 허용)
 *  3. 나온 웹 앱 주소(.../exec)를 앱 설정의 '서버 주소'에 붙여넣기
 *  4. 친구들에게 앱 주소와 같은 '방 이름'을 알려 주기
 *
 * 대화는 서버 캐시(CacheService)에만 잠깐 있다가 사라지고, 매일 아침(한국 시간) 새로 시작한다.
 * 규칙(handle 함수)은 index.html 안의 같은 이름 함수와 똑같이 유지할 것.
 */
var IDS = ['fairy', 'monster', 'lego', 'yeti', 'superman', 'princess', 'mario', 'kuromi', 'beetle', 'santa'];

function doGet(e) {
  var p = e.parameter || {};
  var out;
  try {
    var room = String(p.room || '').trim().slice(0, 30);
    if (!room || !p.id) throw new Error('room, id 필요');
    var lock = LockService.getScriptLock();
    lock.waitLock(8000);
    try {
      var cache = CacheService.getScriptCache();
      var key = 'room_' + Utilities.base64EncodeWebSafe(room).slice(0, 80);
      var raw = cache.get(key);
      var r = handle(raw ? JSON.parse(raw) : null, String(p.a || 'poll'), p, Date.now());
      cache.put(key, JSON.stringify(r.S), 21600);
      out = r.out;
    } finally { lock.releaseLock(); }
  } catch (err) {
    out = { ok: false, err: String(err.message || err), members: [], msgs: [] };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function kstDay(now) { return new Date(now + 9 * 3600e3).toISOString().slice(0, 10); }
function fresh(day) { return { day: day, members: {}, counter: 0, seq: 0, msgs: [] }; }
function values(o) { return Object.keys(o).map(function (k) { return o[k]; }); }

function handle(S, a, p, now) {
  if (!S || S.day !== kstDay(now)) S = fresh(kstDay(now));   // 매일 아침 새로 시작
  var name = String(p.name || '').trim().slice(0, 12);
  var m = S.members[p.id];
  if (a === 'poll' || a === 'say' || a === 'pick') {
    if (!m) {
      var same = values(S.members).filter(function (x) { return x.name === name; })[0];
      if (same) { delete S.members[same.id]; same.id = p.id; m = S.members[p.id] = same; }
      else m = S.members[p.id] = { id: p.id, name: name || '이름없음', char: null, order: ++S.counter, seen: now };
    }
    m.seen = now; if (name) m.name = name;
  }
  var out = { ok: true };
  var all = function () { return values(S.members); };
  if (a === 'pick') {
    var c = String(p.char);
    if (IDS.indexOf(c) < 0) { out.ok = false; out.err = '없는 캐릭터예요'; }
    else if (all().some(function (x) { return x.id !== m.id && x.char === c; })) { out.ok = false; out.err = '이미 다른 친구가 골랐어요'; }
    else if (!m.char && all().some(function (x) { return x.order < m.order && !x.char && now - x.seen < 25000; })) { out.ok = false; out.err = '앞 순서 친구가 고르는 중이에요'; }
    else m.char = c;
  }
  if (a === 'say' && m) {
    var t = String(p.text || '').trim().slice(0, 60);
    if (t) { S.msgs.push({ n: ++S.seq, id: m.id, t: t, at: now }); S.msgs = S.msgs.slice(-60); }
  }
  if (a === 'leave' && m) m.seen = 0;
  var since = Number(p.since);
  out.msgs = since >= 0 ? S.msgs.filter(function (x) { return x.n > since; }) : [];
  out.seq = S.seq; out.now = now;
  out.members = all().sort(function (x, y) { return x.order - y.order; });
  return { S: S, out: out };
}
