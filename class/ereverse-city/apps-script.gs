// eReverse (이레버스) — Apps Script
//
// 1) 새 구글 시트를 만들고 확장 프로그램 > Apps Script 에 이 파일 내용을 그대로 붙여넣고 저장
// 2) 아래 TEACHER_PW 의 따옴표 안에 선생님 비밀번호를 적고 저장 (이 비밀번호로 앱에서 선생님 로그인)
// 3) 배포 > 새 배포 > 유형: 웹 앱, 실행: 나, 액세스: 모든 사용자 > 배포 (권한 허용)
// 4) 나온 웹 앱 URL(…/exec)을 index.html 의 SHEET_URL 에 넣기
// 5) 코드를 고치면: 배포 > 배포 관리 > 연필(수정) > 버전: 새 버전 > 배포 (URL 은 그대로)
//
// 시트 다섯 개(학생, 게시글, 제출, 지급, 땅)가 자동으로 생겨요. 엑셀처럼 열어서 볼 수 있어요.
// - 제출: 학생이 낸 답안.  - 지급: 선생님이 준 재료와 피드백(이 시트에서 직접 고쳐도 앱에 반영돼요).
// - 학생: 접속 코드·닉네임. 학번과 이름은 저장하지 않아요.
// 열 순서와 맨 윗줄 제목은 바꾸지 마세요.
//
// ※ 이 파일은 core.js 에서 만들어졌어요(node build.js). 앱 규칙을 고칠 때는 core.js 를 고치고 다시 만드세요.

var TEACHER_PW = ""; // 예: "my-secret-1234"

/* eReverse 핵심 규칙 (저장소와 무관한 순수 로직)
   - 구글 시트(Apps Script)와 연습 모드(브라우저 localStorage)가 같은 코드를 쓴다.
   - 이 파일을 고친 뒤에는 `node build.js` 로 apps-script.gs 를 다시 만든다. */
var EreverseCore = (function () {
  var MK = ["wood", "brick", "glass", "stone"];
  var BUILD = {
    road: { cost: { stone: 1 } }, garden: { cost: { wood: 1 } }, cabin: { cost: { wood: 3 } },
    house: { cost: { wood: 2, brick: 3 } }, shop: { cost: { brick: 4, glass: 2 } },
    school: { cost: { brick: 5, glass: 3, stone: 2 } }, fountain: { cost: { stone: 4, glass: 1 } },
    tower: { cost: { stone: 6, glass: 4, brick: 4 } }
  };
  /* 집 벽: p=무늬, c=바탕색, c2=줄눈·무늬색, special=선생님만 줄 수 있는 특별 벽 */
  var WALLS = [
    { id: "log", n: "통나무", g: "나무", p: "log", c: "#a9713f", c2: "#6f4522" },
    { id: "plankW", n: "흰 나무판자", g: "나무", p: "plank", c: "#f4f0e6", c2: "#c9c1ad" },
    { id: "plankM", n: "민트 판자", g: "나무", p: "plank", c: "#a8dfcc", c2: "#6fb8a1" },
    { id: "brickR", n: "빨간 벽돌", g: "벽돌", p: "brick", c: "#bf5540", c2: "#ead9c6" },
    { id: "brickY", n: "노란 벽돌", g: "벽돌", p: "brick", c: "#e0ac4a", c2: "#f6ead0" },
    { id: "brickW", n: "흰 벽돌", g: "벽돌", p: "brick", c: "#efece4", c2: "#b9b4a8" },
    { id: "stone", n: "회색 돌담", g: "돌", p: "stone", c: "#9aa0a6", c2: "#666c73" },
    { id: "basalt", n: "제주 현무암", g: "돌", p: "stone", c: "#4a4a4e", c2: "#232326" },
    { id: "marble", n: "대리석", g: "돌", p: "marble", c: "#eeedf0", c2: "#a9a6b4" },
    { id: "sky", n: "하늘색", g: "색칠", p: "paint", c: "#9fd0f5", c2: "#7fb4de" },
    { id: "pink", n: "분홍색", g: "색칠", p: "paint", c: "#f7b8cb", c2: "#de97ac" },
    { id: "lemon", n: "레몬색", g: "색칠", p: "paint", c: "#fbe577", c2: "#ddc651" },
    { id: "hanok", n: "한옥 흙벽", g: "특색", p: "hanok", c: "#e8dcc0", c2: "#6b4426" },
    { id: "glass", n: "통유리", g: "특색", p: "glass", c: "#8fd3ee", c2: "#3f5a70" },
    { id: "gold", n: "황금 벽", g: "선생님 특별", p: "brick", c: "#f2c43d", c2: "#fff3b0", special: true },
    { id: "rainbow", n: "무지개 벽", g: "선생님 특별", p: "rainbow", c: "#f28aa0", c2: "#ffffff", special: true },
    { id: "starry", n: "별밤 벽", g: "선생님 특별", p: "starry", c: "#22306b", c2: "#ffe58a", special: true }
  ];
  function wallOf(id) { for (var i = 0; i < WALLS.length; i++) if (WALLS[i].id === id) return WALLS[i]; return null; }
  var ADJ = ["Brave", "Swift", "Calm", "Bright", "Clever", "Gentle", "Happy", "Lucky", "Mighty", "Quiet", "Rapid", "Sunny", "Witty", "Zesty", "Bold", "Cosmic", "Dapper", "Eager", "Fuzzy", "Jolly", "Keen", "Lively", "Merry", "Noble", "Plucky"];
  var ANI = ["Otter", "Fox", "Panda", "Falcon", "Koala", "Lynx", "Heron", "Badger", "Dolphin", "Gecko", "Hawk", "Ibis", "Jaguar", "Kiwi", "Lemur", "Marten", "Newt", "Owl", "Pika", "Quokka", "Raven", "Seal", "Tapir", "Urchin", "Wren"];
  /* 표(시트)마다 열 순서와 시트에 보이는 한글 제목 */
  var TABLES = {
    students: { name: "학생", cols: ["no", "nick", "seed", "plot", "pin", "claimedAt"], labels: ["접속 코드", "닉네임", "아바타 씨앗", "땅 번호", "(사용 안 함)", "처음 접속 시각"] },
    posts: { name: "게시글", cols: ["id", "board", "title", "body", "due", "at", "place", "cls"], labels: ["글 번호", "게시판(activity/homework)", "제목", "내용", "마감일", "올린 시각", "건물", "반(0=모두)"] },
    config: { name: "설정", cols: ["key", "value"], labels: ["항목", "값"] },
    subs: { name: "제출", cols: ["postId", "no", "nick", "text", "at", "updatedAt", "place"], labels: ["과제 번호", "접속 코드", "닉네임", "답안", "처음 제출", "마지막 수정", "건물"] },
    grants: { name: "지급", cols: ["id", "no", "nick", "wood", "brick", "glass", "stone", "note", "ref", "at"], labels: ["지급 번호", "접속 코드", "닉네임", "목재", "벽돌", "유리", "돌", "피드백·사유", "과제 번호", "지급 시각"] },
    homes: { name: "집터", cols: ["no", "nick", "x", "z", "at"], labels: ["접속 코드", "닉네임", "가로 위치(x)", "세로 위치(z)", "집터 정한 시각"] },
    lands: { name: "땅", cols: ["no", "nick", "tiles", "openedAt", "updatedAt"], labels: ["접속 코드", "닉네임", "건물 배치(JSON)", "땅 받은 시각", "마지막 수정"] },
    boards: { name: "선택판", cols: ["id", "title", "limit", "postId", "open", "at"], labels: ["선택판 번호", "제목", "한 보기당 인원(0=제한 없음)", "제출해야 하는 과제 번호", "열림(1)/마감(0)", "만든 시각"] },
    picks: { name: "선택", cols: ["boardId", "no", "nick", "item", "at"], labels: ["선택판 번호", "접속 코드", "닉네임", "고른 벽", "고른 시각"] },
    gifts: { name: "특별지급", cols: ["id", "no", "nick", "item", "note", "at"], labels: ["지급 번호", "접속 코드", "닉네임", "받은 벽", "사유", "지급 시각"] },
    lots: { name: "마을집터", cols: ["no", "nick", "lot", "at"], labels: ["접속 코드", "닉네임", "집터 번호", "고른 시각"] },
    houses: { name: "내집", cols: ["no", "nick", "wall", "updatedAt"], labels: ["접속 코드", "닉네임", "지금 쓰는 벽", "마지막 수정"] }
  };
  var HOME_R = 92 * 1.8, HOME_GAP = 26, TOWN_X = 40, TOWN_Z = -17, TOWN_KEEP = 54; // 대륙 안쪽 반지름, 집터 사이 최소 거리(미터)
  var LIM = { text: 3000, body: 5000, title: 100, note: 300 };

  function S(v) { return v == null ? "" : String(v); }
  function N(v) { var n = Number(v); return isFinite(n) ? n : 0; }
  function fail(code) { return { ok: false, error: code }; }
  function pid(plot) { return "p" + plot; }

  function students(st) { return st.rows("students").map(function (r) { return { no: S(r.no), nick: S(r.nick), seed: S(r.seed), plot: N(r.plot), pin: S(r.pin), claimedAt: N(r.claimedAt) }; }); }
  /* 접속 코드: "반-다섯 글자" (예: 3-K7P2M). 헷갈리는 글자(0 O 1 I L)는 뺀다. 학번·이름은 받지 않는다. */
  var CODE_ABC = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  function normCode(c) { var m = /^(\d{1,2})([A-Z0-9]{5})$/.exec(S(c).toUpperCase().replace(/[^A-Z0-9]/g, "")); return m ? m[1] + "-" + m[2] : ""; }
  /* 반 번호가 두 자리면 "-" 없이 붙여 써도 뒤의 다섯 글자가 코드 */
  function newCode(st, cls) {
    for (;;) {
      var c = cls + "-";
      for (var i = 0; i < 5; i++) c += CODE_ABC[Math.floor(Math.random() * CODE_ABC.length)];
      if (!byNo(st, c)) return c;
    }
  }
  var PLACES = { command: 1, school: 1, library: 1, plaza: 1, gym: 1, post: 1 }; // 본도의 건물
  var LOTS = 36; // 반마다 있는 섬 마을의 집터 수
  function clsOf(no) { return parseInt(no, 10) || 0; }
  /* 학생의 접속 코드를 바꿀 때 모든 표를 함께 옮긴다 */
  function moveRows(st, from, patch) {
    ["subs", "grants", "lands", "homes", "picks", "gifts", "houses", "lots", "students"].forEach(function (t) {
      var hit = st.rows(t).filter(function (r) { return S(r.no) === from; });
      if (!hit.length) return;
      st.del(t, function (r) { return S(r.no) === from; });
      hit.forEach(function (r) { for (var k in patch) if (t === "students" || r[k] !== undefined) r[k] = patch[k]; st.add(t, r); });
    });
  }
  function byNo(st, no) { no = S(no); var l = students(st); for (var i = 0; i < l.length; i++) if (l[i].no === no) return l[i]; return null; }
  function byPid(st, id) { var l = students(st); for (var i = 0; i < l.length; i++) if (pid(l[i].plot) === S(id)) return l[i]; return null; }
  function parseTiles(s) { try { var o = JSON.parse(S(s) || "{}"); return o && typeof o === "object" ? o : {}; } catch (e) { return {}; } }
  function costOf(tiles) {
    var c = { wood: 0, brick: 0, glass: 0, stone: 0 };
    Object.keys(tiles).forEach(function (k) { var b = BUILD[tiles[k]]; if (b) for (var m in b.cost) c[m] += b.cost[m]; });
    return c;
  }
  function earned(st, no) {
    var e = { wood: 0, brick: 0, glass: 0, stone: 0 };
    st.rows("grants").forEach(function (g) { if (S(g.no) === S(no)) MK.forEach(function (m) { e[m] += N(g[m]); }); });
    return e;
  }
  function ensureLand(st, stu, now) {
    var has = st.rows("lands").some(function (l) { return S(l.no) === stu.no; });
    if (!has) st.put("lands", ["no"], { no: stu.no, nick: stu.nick, tiles: "{}", openedAt: now, updatedAt: now });
  }

  function owns(st, no, item) {
    var f = function (r) { return S(r.no) === S(no) && S(r.item) === item; };
    return st.rows("picks").some(f) || st.rows("gifts").some(f);
  }
  function setHouse(st, stu, wall, now) { st.put("houses", ["no"], { no: stu.no, nick: stu.nick, wall: wall, updatedAt: now }); }

  /* ----- 로그인 확인 ----- */
  function who(st, req) {
    if (req.tpw != null && req.tpw !== "") {
      var pw = S(st.cfg("teacherPw"));
      if (!pw) return { err: "setup" };
      return S(req.tpw) === pw ? { role: "teacher" } : { err: "badtpw" };
    }
    if (req.code != null && req.code !== "") {
      var code = normCode(req.code), stu = code && byNo(st, code);
      return stu ? { role: "student", stu: stu } : { err: "badcode" };
    }
    return { role: "guest" };
  }

  /* ----- 화면에 보낼 상태 ----- */
  function stateFor(st, w) {
    var list = students(st), idOf = {};
    list.forEach(function (s) { idOf[s.no] = pid(s.plot); });
    var out = { ok: true, v: st.version(), role: w.role, now: Date.now() };
    out.students = list.sort(function (a, b) { return a.plot - b.plot; }).map(function (s) {
      var o = { id: pid(s.plot), cls: clsOf(s.no), nick: s.nick, seed: s.seed, plot: s.plot, claimed: s.claimedAt > 0 };
      if (w.role === "teacher") o.no = s.no;
      return o;
    });
    out.posts = st.rows("posts").map(function (p) { return { id: S(p.id), board: S(p.board), title: S(p.title), body: S(p.body), due: S(p.due), at: N(p.at), place: S(p.place), cls: N(p.cls) }; }).sort(function (a, b) { return b.at - a.at; });
    out.lands = {};
    st.rows("lands").forEach(function (l) { if (idOf[S(l.no)]) out.lands[idOf[S(l.no)]] = { tiles: parseTiles(l.tiles), openedAt: N(l.openedAt) }; });
    out.homes = {};
    st.rows("homes").forEach(function (h) { if (idOf[S(h.no)]) out.homes[idOf[S(h.no)]] = { x: N(h.x), z: N(h.z) }; });
    var mine = w.role === "student" ? w.stu.no : null;
    if (mine) out.me = idOf[mine];
    out.grants = st.rows("grants").filter(function (g) { return w.role === "teacher" || (mine && S(g.no) === mine); }).map(function (g) {
      return { id: S(g.id), no: idOf[S(g.no)] || "", items: { wood: N(g.wood), brick: N(g.brick), glass: N(g.glass), stone: N(g.stone) }, note: S(g.note), ref: S(g.ref), at: N(g.at) };
    });
    out.subs = st.rows("subs").filter(function (s) { return w.role === "teacher" || (mine && S(s.no) === mine); }).map(function (s) {
      return { postId: S(s.postId), no: idOf[S(s.no)] || "", text: S(s.text), at: N(s.at), updatedAt: N(s.updatedAt) };
    });
    out.boards = st.rows("boards").map(function (b) { return { id: S(b.id), title: S(b.title), limit: N(b.limit), postId: S(b.postId), open: S(b.open) === "1", at: N(b.at) }; }).sort(function (a, b) { return b.at - a.at; });
    out.picks = st.rows("picks").filter(function (p) { return idOf[S(p.no)]; }).map(function (p) { return { boardId: S(p.boardId), no: idOf[S(p.no)], item: S(p.item), at: N(p.at) }; });
    out.gifts = st.rows("gifts").filter(function (g) { return w.role === "teacher" || (mine && S(g.no) === mine); }).map(function (g) { return { no: idOf[S(g.no)] || "", item: S(g.item), note: S(g.note), at: N(g.at) }; });
    /* 본도 문명 단계를 정하는 건물별 누적 제출 수 (모든 반 합산) */
    out.progress = {};
    st.rows("subs").forEach(function (s) { var k = S(s.place) || "post"; out.progress[k] = (out.progress[k] || 0) + 1; });
    out.config = {};
    st.rows("config").forEach(function (c) { out.config[S(c.key)] = S(c.value); });
    out.lots = {};
    st.rows("lots").forEach(function (l) { if (idOf[S(l.no)]) out.lots[idOf[S(l.no)]] = N(l.lot); });
    out.houses = {};
    st.rows("houses").forEach(function (h) { if (idOf[S(h.no)] && wallOf(S(h.wall))) out.houses[idOf[S(h.no)]] = { wall: S(h.wall) }; });
    return out;
  }

  function newNick(st, taken) {
    for (var i = 0; i < 2000; i++) {
      var n = ADJ[Math.floor(Math.random() * ADJ.length)] + ANI[Math.floor(Math.random() * ANI.length)];
      if (!taken[n]) return n;
    }
    return "Citizen" + Math.floor(Math.random() * 9000 + 1000);
  }
  function validTiles(t) {
    if (!t || typeof t !== "object") return false;
    var ks = Object.keys(t);
    if (ks.length > 64) return false;
    for (var i = 0; i < ks.length; i++) {
      var m = /^([0-7]),([0-7])$/.exec(ks[i]);
      if (!m || !BUILD[t[ks[i]]]) return false;
    }
    return true;
  }
  function items(it) {
    var o = { wood: 0, brick: 0, glass: 0, stone: 0 }, any = false;
    MK.forEach(function (m) { var n = Math.floor(N(it && it[m])); if (n > 0) { o[m] = Math.min(99, n); any = true; } });
    return { o: o, any: any };
  }

  var WRITES = { setTower: 1, setLot: 1, login: 1, newCode: 1, submit: 1, saveLand: 1, setHome: 1, addPost: 1, delPost: 1, addStudents: 1, reroll: 1, delStudent: 1, openLand: 1, grant: 1, addBoard: 1, setBoard: 1, delBoard: 1, gift: 1, pick: 1, setWall: 1 };
  var TEACHER = { setTower: 1, newCode: 1, addPost: 1, delPost: 1, addStudents: 1, reroll: 1, delStudent: 1, openLand: 1, grant: 1, addBoard: 1, setBoard: 1, delBoard: 1, gift: 1 };

  function route(st, req) {
    var a = S(req.action), now = Date.now();
    if (a === "ping") return { ok: true, app: "ereverse" };
    var w = who(st, req);
    if (w.err) return fail(w.err);
    if (TEACHER[a] && w.role !== "teacher") return fail("needteacher");
    if (a === "state") {
      if (req.v != null && S(req.v) === S(st.version())) return { ok: true, same: true, v: st.version(), role: w.role };
      return stateFor(st, w);
    }
    if (!WRITES[a]) return fail("action");

    if (a === "login") {
      if (w.role !== "student") return fail("badcode");
      if (w.stu.claimedAt) return stateFor(st, w);
      var me = w.stu;
      st.put("students", ["no"], { no: me.no, nick: me.nick, seed: me.seed, plot: me.plot, pin: "", claimedAt: now });
    } else if (a === "submit") {
      if (w.role !== "student") return fail("needstudent");
      var post = st.rows("posts").filter(function (p) { return S(p.id) === S(req.postId) && S(p.board) === "homework"; })[0];
      if (!post) return fail("nopost");
      var text = S(req.text).trim();
      if (!text) return fail("empty");
      if (text.length > LIM.text) return fail("toolong");
      var old = st.rows("subs").filter(function (s) { return S(s.postId) === S(post.id) && S(s.no) === w.stu.no; })[0];
      st.put("subs", ["postId", "no"], { postId: S(post.id), no: w.stu.no, nick: w.stu.nick, text: text, at: old ? N(old.at) : now, updatedAt: now, place: PLACES[S(post.place)] ? S(post.place) : "post" });
      ensureLand(st, w.stu, now);
    } else if (a === "saveLand") {
      if (w.role !== "student") return fail("needstudent");
      var land = st.rows("lands").filter(function (l) { return S(l.no) === w.stu.no; })[0];
      if (!land) return fail("noland");
      if (!validTiles(req.tiles)) return fail("badtiles");
      var spent = costOf(req.tiles), have = earned(st, w.stu.no);
      for (var i = 0; i < MK.length; i++) if (spent[MK[i]] > have[MK[i]]) return fail("lack");
      st.put("lands", ["no"], { no: w.stu.no, nick: w.stu.nick, tiles: JSON.stringify(req.tiles), openedAt: N(land.openedAt), updatedAt: now });
    } else if (a === "setHome") {
      if (w.role !== "student") return fail("needstudent");
      var ln = st.rows("lands").filter(function (l) { return S(l.no) === w.stu.no; })[0];
      if (!ln) return fail("noland");
      var hx = Math.round(N(req.x) * 10) / 10, hz = Math.round(N(req.z) * 10) / 10;
      if (!isFinite(hx) || !isFinite(hz) || Math.hypot(hx, hz) > HOME_R || Math.hypot(hx - TOWN_X, hz - TOWN_Z) < TOWN_KEEP) return fail("badspot");
      var clash = st.rows("homes").some(function (h) { return S(h.no) !== w.stu.no && Math.hypot(N(h.x) - hx, N(h.z) - hz) < HOME_GAP; });
      if (clash) return fail("spotTaken");
      st.put("homes", ["no"], { no: w.stu.no, nick: w.stu.nick, x: hx, z: hz, at: now });
    } else if (a === "pick") {
      if (w.role !== "student") return fail("needstudent");
      var bd = st.rows("boards").filter(function (b) { return S(b.id) === S(req.boardId); })[0];
      if (!bd || S(bd.open) !== "1") return fail("closed");
      var wl = wallOf(S(req.item));
      if (!wl || wl.special) return fail("baditem");
      if (S(bd.postId) && !st.rows("subs").some(function (s) { return S(s.postId) === S(bd.postId) && S(s.no) === w.stu.no; })) return fail("needsub");
      var others = st.rows("picks").filter(function (p) { return S(p.boardId) === S(bd.id) && S(p.item) === wl.id && S(p.no) !== w.stu.no && clsOf(p.no) === clsOf(w.stu.no); }).length;
      if (N(bd.limit) > 0 && others >= N(bd.limit)) return fail("full");
      st.put("picks", ["boardId", "no"], { boardId: S(bd.id), no: w.stu.no, nick: w.stu.nick, item: wl.id, at: now });
      ensureLand(st, w.stu, now);
      setHouse(st, w.stu, wl.id, now);
    } else if (a === "setTower") {
      st.put("config", ["key"], { key: "tower", value: S(Math.max(1, Math.min(4, Math.floor(N(req.tower)) || 1))) });
    } else if (a === "setLot") {
      if (w.role !== "student") return fail("needstudent");
      var lot = Math.floor(N(req.lot));
      if (!(lot >= 1 && lot <= LOTS)) return fail("badspot");
      if (st.rows("lots").some(function (l) { return N(l.lot) === lot && clsOf(l.no) === clsOf(w.stu.no) && S(l.no) !== w.stu.no; })) return fail("lotTaken");
      st.put("lots", ["no"], { no: w.stu.no, nick: w.stu.nick, lot: lot, at: now });
      ensureLand(st, w.stu, now);
    } else if (a === "setWall") {
      if (w.role !== "student") return fail("needstudent");
      var item = S(req.item);
      if (!wallOf(item) || !owns(st, w.stu.no, item)) return fail("notowned");
      setHouse(st, w.stu, item, now);
    } else if (a === "addBoard") {
      var bt = S(req.title).trim().slice(0, LIM.title);
      if (!bt) return fail("empty");
      st.add("boards", { id: st.uid(), title: bt, limit: Math.max(0, Math.min(99, Math.floor(N(req.limit)))), postId: S(req.postId), open: "1", at: now });
    } else if (a === "setBoard") {
      var b1 = st.rows("boards").filter(function (b) { return S(b.id) === S(req.id); })[0];
      if (!b1) return fail("closed");
      b1.open = req.open ? "1" : "0";
      st.put("boards", ["id"], b1);
    } else if (a === "delBoard") {
      st.del("boards", function (b) { return S(b.id) === S(req.id); });
    } else if (a === "gift") {
      var gw = wallOf(S(req.item));
      if (!gw) return fail("baditem");
      var tg = (Array.isArray(req.ids) ? req.ids : []).map(function (x) { return byPid(st, x); }).filter(Boolean);
      if (!tg.length) return fail("nostudent");
      tg.forEach(function (t) {
        st.add("gifts", { id: st.uid(), no: t.no, nick: t.nick, item: gw.id, note: S(req.note).trim().slice(0, LIM.note), at: now });
        ensureLand(st, t, now);
        setHouse(st, t, gw.id, now);
      });
    } else if (a === "addPost") {
      var board = S(req.board) === "homework" ? "homework" : "activity", title = S(req.title).trim().slice(0, LIM.title);
      if (!title) return fail("empty");
      st.add("posts", { id: st.uid(), board: board, title: title, body: S(req.body).slice(0, LIM.body), due: /^\d{4}-\d{2}-\d{2}$/.test(S(req.due)) ? S(req.due) : "", at: now, place: PLACES[S(req.place)] ? S(req.place) : "", cls: Math.max(0, Math.min(20, Math.floor(N(req.cls)))) });
    } else if (a === "delPost") {
      st.del("posts", function (p) { return S(p.id) === S(req.id); });
    } else if (a === "addStudents") {
      var cls = Math.floor(N(req.cls)), num = Math.floor(N(req.count));
      if (!(cls >= 1 && cls <= 20 && num >= 1 && num <= 40)) return fail("badclass");
      var cur = students(st), taken = {}, maxPlot = -1;
      cur.forEach(function (s) { taken[s.nick] = 1; maxPlot = Math.max(maxPlot, s.plot); });
      for (var k = 0; k < num; k++) {
        var nick = newNick(st, taken); taken[nick] = 1;
        st.add("students", { no: newCode(st, cls), nick: nick, seed: nick + st.uid(), plot: ++maxPlot, pin: "", claimedAt: "" });
      }
      st.bump(); var r = stateFor(st, w); r.added = num; return r;
    } else if (a === "reroll" || a === "delStudent" || a === "newCode" || a === "openLand") {
      var s0 = byPid(st, req.id);
      if (!s0) return fail("nostudent");
      if (a === "reroll") {
        var tk = {}; students(st).forEach(function (s) { tk[s.nick] = 1; });
        var nn = newNick(st, tk);
        moveRows(st, s0.no, { nick: nn, seed: nn + st.uid() });
      } else if (a === "delStudent") {
        st.del("students", function (r) { return S(r.no) === s0.no; });
        ["subs", "grants", "lands", "homes", "picks", "gifts", "houses", "lots"].forEach(function (t) { st.del(t, function (r) { return S(r.no) === s0.no; }); });
      } else if (a === "newCode") {
        moveRows(st, s0.no, { no: newCode(st, parseInt(s0.no, 10) || 1) });
      } else ensureLand(st, s0, now);
    } else if (a === "grant") {
      var it = items(req.items), note = S(req.note).trim().slice(0, LIM.note);
      if (!it.any && !note) return fail("empty");
      var targets = (Array.isArray(req.ids) ? req.ids : [req.id]).map(function (x) { return byPid(st, x); }).filter(Boolean);
      if (!targets.length) return fail("nostudent");
      targets.forEach(function (t) {
        st.add("grants", { id: st.uid(), no: t.no, nick: t.nick, wood: it.o.wood, brick: it.o.brick, glass: it.o.glass, stone: it.o.stone, note: note, ref: S(req.ref), at: now });
      });
    }
    st.bump();
    return stateFor(st, who(st, req));
  }

  function handle(st, req) {
    try { return route(st, req || {}); }
    catch (e) { return { ok: false, error: "server", msg: String(e && e.message || e) }; }
  }

  return { HOME_R: HOME_R, HOME_GAP: HOME_GAP, handle: handle, isWrite: function (a) { return !!WRITES[a]; }, TABLES: TABLES, MK: MK, BUILD: BUILD, WALLS: WALLS, wallOf: wallOf, LIM: LIM };
})();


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
  return sh;
}
function _rows(t) {
  var sh = _sheet(t), cols = EreverseCore.TABLES[t].cols, n = sh.getLastRow() - 1;
  if (n < 1) return [];
  return sh.getRange(2, 1, n, cols.length).getValues().map(function (v) {
    var o = {}; cols.forEach(function (c, i) { o[c] = v[i]; }); return o;
  });
}
function _vals(t, o) { return EreverseCore.TABLES[t].cols.map(function (c) { return o[c] == null ? "" : String(o[c]); }); }
function _same(r, keys, o) { return keys.every(function (k) { return String(r[k]) === String(o[k]); }); }
var STORE = {
  rows: _rows,
  put: function (t, keys, o) {
    var list = _rows(t), sh = _sheet(t), cols = EreverseCore.TABLES[t].cols, row = -1;
    for (var i = 0; i < list.length; i++) if (_same(list[i], keys, o)) { row = i + 2; break; }
    if (row < 0) row = sh.getLastRow() + 1;
    sh.getRange(row, 1, 1, cols.length).setValues([_vals(t, o)]);
  },
  add: function (t, o) {
    var sh = _sheet(t), cols = EreverseCore.TABLES[t].cols;
    sh.getRange(sh.getLastRow() + 1, 1, 1, cols.length).setValues([_vals(t, o)]);
  },
  del: function (t, pred) {
    var list = _rows(t), sh = _sheet(t);
    for (var i = list.length - 1; i >= 0; i--) if (pred(list[i])) sh.deleteRow(i + 2);
  },
  cfg: function (n) { return n === "teacherPw" ? (PropertiesService.getScriptProperties().getProperty("TEACHER_PW") || TEACHER_PW) : ""; },
  version: function () { return PropertiesService.getScriptProperties().getProperty("V") || "1"; },
  bump: function () { var p = PropertiesService.getScriptProperties(); p.setProperty("V", String(Number(p.getProperty("V") || "1") + 1)); },
  uid: function () { return Utilities.getUuid().slice(0, 8); }
};

function doGet() { return _out({ ok: true, app: "ereverse" }); }

function doPost(e) {
  var req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return _out({ ok: false, error: "bad" }); }
  if (!EreverseCore.isWrite(req.action)) return _out(EreverseCore.handle(STORE, req));
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return _out(EreverseCore.handle(STORE, req)); }
  finally { lock.releaseLock(); }
}

function _out(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }
