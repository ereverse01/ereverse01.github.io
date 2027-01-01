// node test.js — 읽기 순서 계산, 성경 파일, 서버(apps-script.gs) 시험
const fs = require("fs"), path = require("path"), assert = require("assert");
const P = require("./plan.js"), makeServer = require("./gas-mock.js");
const read = f => fs.readFileSync(path.join(__dirname, f), "utf8");

// 성경 파일
let chapters = 0, verses = 0;
P.BOOKS.forEach(b => {
  const d = JSON.parse(read("bible/" + String(b.no).padStart(2, "0") + ".json"));
  assert.equal(d.length, b.count, b.name);
  d.forEach(c => { assert(c.length && c.every(v => typeof v === "string" && v)); verses += c.length; });
  chapters += d.length;
});
assert.equal(chapters, 1189); assert.equal(verses, 31102);

// 읽기 순서
const s = P.schedule(P.DEFAULT_PLAN);
assert.equal(s.days.length, 312);
assert.equal(s.start, "2027-01-04"); assert.equal(s.end, "2028-01-01");
assert(s.days.every(d => P.dow(d.date) !== 0 && P.parse(d.key)));
assert.equal(new Set(s.days.map(d => d.key)).size, 312);
assert(!s.days.some(d => ["b1c5", "b1c10", "b1c36", "b16c7"].includes(d.key)));
assert.equal(P.schedule({ start: "2027-01-03", items: [[32, 1, 4]] }).start, "2027-01-04"); // 주일 시작이면 월요일로
assert.equal(P.monday("2027-01-10"), "2027-01-04");
assert.equal(P.today(Date.parse("2027-01-03T15:00:00Z")), "2027-01-04"); // 한국 자정
assert.equal(P.label("b19c23"), "시편 23편"); assert.equal(P.parse("b41c17"), null);

// 서버
let mem = null;
const code = read("apps-script.gs");
const sv = makeServer(code, { get: () => mem, set: v => mem = v }, { GROUP_CODE: "sample-code", ADMIN_PASSWORD: "sample-admin" }, (u, o) => web(u, o));
let web = () => { throw new Error("부르면 안 됨"); };
const h = sv.handle, err = r => r.ok ? "ok" : r.error;
const counts = new Function(code.match(/const COUNTS = .*;/)[0] + "return COUNTS")();
assert.deepEqual(counts, P.BOOKS.map(b => b.count));

assert.equal(err(h({ action: "join", code: "x", nick: "가", pin: "1111" })), "code");
assert.equal(err(h({ action: "join", code: "sample-code", nick: "가", pin: "12" })), "pinform");
const A = h({ action: "join", code: "sample-code", nick: "하늘", pin: "0123" }), B = h({ action: "join", code: "sample-code", nick: "바다", pin: "2222" });
assert(A.isNew && B.isNew);
assert.equal(h({ action: "join", code: "sample-code", nick: "하늘", pin: "0123" }).token, A.token);
const a = o => h({ token: A.token, ...o }), b = o => h({ token: B.token, ...o });
assert.equal(err(h({ action: "load" })), "auth"); assert.equal(err(h({ action: "posts", token: "" })), "auth");

// 읽기표는 기본이 비공개이고, 비공개인 사람은 흔적도 없다
a({ action: "read", key: "b41c1", on: true }); a({ action: "read", key: "b41c1", on: true });
assert.deepEqual(a({ action: "load" }).me, { nick: "하늘", share: false, reads: ["b41c1"] });
assert(!JSON.stringify(b({ action: "load" })).includes("하늘"));
a({ action: "share", on: true });
assert.deepEqual(b({ action: "load" }).people, [{ nick: "하늘", reads: ["b41c1"] }]);
a({ action: "share", on: false }); assert.deepEqual(b({ action: "load" }).people, []);
a({ action: "read", key: "b41c1", on: false }); assert.deepEqual(a({ action: "load" }).me.reads, []);
assert.equal(err(a({ action: "read", key: "b41c17", on: true })), "key");

// 묵상·반응·댓글
const id = "abcdef123456", text = "=1+1 로 시작해도\n글자 그대로 '따옴표'";
const p = a({ action: "post", id, key: "b41c1", text }); a({ action: "post", id, key: "b41c1", text });
assert.equal(p.post.text, text);
assert.equal(b({ action: "posts", key: "b41c1" }).posts.length, 1);
assert.equal(b({ action: "posts", key: "b41c1" }).posts[0].mine, false);
assert.equal(err(b({ action: "post", id, key: "b41c1", text: "남의 글" })), "forbidden");
assert.equal(err(b({ action: "unpost", id })), "forbidden");
b({ action: "react", id, kind: "amen", on: true });
const r = b({ action: "react", id, kind: "amen", on: true }).post; assert(r.amen === 1 && r.myamen && !r.mypray);
b({ action: "comment", id, cid: "c12345678901", text: "+ 감사해요" });
assert.equal(err(a({ action: "uncomment", id, cid: "c12345678901" })), "forbidden");
assert.equal(a({ action: "posts" }).posts[0].comments[0].text, "+ 감사해요");
assert.equal(a({ action: "post", id, key: "b41c1", text: "고침", edit: true }).post.edited, true);
a({ action: "unpost", id });
assert.equal(mem.sheets["묵상"].length + mem.sheets["반응"].length + mem.sheets["댓글"].length, 3); // 머리글만
assert.equal(err(a({ action: "post", id, key: "b41c1", text: "x", edit: true })), "gone");
for (let i = 0; i < 25; i++) a({ action: "post", id: "abcdefabcd" + (10 + i), key: "b41c2", text: "글" + i });
const pg = a({ action: "posts" }); assert(pg.more && pg.posts.length === 20 && pg.posts[0].text === "글24");
assert(a({ action: "posts", skip: 20 }).posts.length === 5);

// 관리자
assert.equal(err(a({ action: "plan", pw: "x", plan: P.DEFAULT_PLAN })), "forbidden");
assert.equal(err(a({ action: "plan", pw: "sample-admin", plan: { start: "2027-01-04", items: [[41, 1, 17]] } })), "plan");
assert(a({ action: "plan", pw: "sample-admin", plan: P.DEFAULT_PLAN }).ok);
assert.deepEqual(b({ action: "load" }).plan, P.DEFAULT_PLAN);

// 비밀번호를 계속 틀리면 잠시 막고, 시트에서 비우면 새로 정한다
for (let i = 0; i < 8; i++) assert.equal(err(h({ action: "join", code: "sample-code", nick: "하늘", pin: "9999" })), "pin");
assert.equal(err(h({ action: "join", code: "sample-code", nick: "하늘", pin: "0123" })), "wait");
mem.sheets["사람"][2][2] = "";
assert.equal(h({ action: "join", code: "sample-code", nick: "바다", pin: "3333" }).token, B.token);
assert.equal(err(h({ action: "join", code: "sample-code", nick: "바다", pin: "2222" })), "pin");

// NIV·NLT (응답 모양은 API.Bible 공식 SDK 의 기록을 본뜬 것. 글은 지어낸 것)
assert.equal(err(h({ action: "bible", key: "b32c1", ver: "NIV" })), "auth"); // 모임 사람만
assert.equal(err(a({ action: "bible", key: "b32c1", ver: "NIV" })), "nokey");
mem.props.API_BIBLE_KEY = "sample-key";
const calls = [], reply = (code, o) => ({ code, text: JSON.stringify(o) });
web = (u, o) => {
  calls.push(u); assert.equal(o.headers["api-key"], "sample-key"); assert(!u.includes("sample-key"));
  if (u.includes("/bibles?")) return reply(200, { data: [{ id: "xnlt-01", abbreviation: "NLTUK", abbreviationLocal: "NLTUK" }, { id: "nlt-01", abbreviation: "engNLT", abbreviationLocal: "NLT" }] });
  if (u.includes("/chapters/")) return reply(200, { data: { content: "A title psalm.\n    \n [1] First  verse\n    goes on. [2-3] Second [note] &  third.\n", copyright: "<p>Copyright &copy; X</p>" }, meta: { fumsToken: "tok" } });
  return reply(200, { data: { copyright: "C", info: "<p>About</p>" } });
};
const en = a({ action: "bible", key: "b32c1", ver: "NIV" });
assert(calls[0].startsWith("https://rest.api.bible/v1/bibles/78a9f6124f344018-01/chapters/JON.1?content-type=text"));
assert.deepEqual(en, { ok: true, verses: [["", "A title psalm."], ["1", "First verse goes on."], ["2-3", "Second [note] & third."]], copyright: "Copyright © X", info: "C\nAbout", token: "tok" });
assert(a({ action: "bible", key: "b41c3", ver: "NLT" }).ok && calls.some(u => u.includes("/nlt-01/chapters/MRK.3?")));
web = u => u.includes("/bibles?") ? (assert(u.endsWith("abbreviation=MSG")), reply(200, { data: [{ id: "msg-01", abbreviation: "MSG", abbreviationLocal: "MSG" }] }))
  : reply(200, { data: { content: " [1-3] One to three. [4–5] Four, five.\n [6] Six.", copyright: "M", info: "" }, meta: {} });
assert.deepEqual(a({ action: "bible", key: "b41c1", ver: "MSG" }).verses, [["1-3", "One to three."], ["4–5", "Four, five."], ["6", "Six."]]);
assert.equal(err(a({ action: "bible", key: "b41c1", ver: "XYZ" })), "bad");
web = () => reply(403, { message: "You are not authorized to access that bible" }); assert.equal(err(a({ action: "bible", key: "b1c1", ver: "NIV" })), "license");
web = () => reply(403, { message: "Monthly limit exceeded" }); assert.equal(err(a({ action: "bible", key: "b1c1", ver: "NIV" })), "limit");
web = () => { throw new Error("x"); }; assert.equal(err(a({ action: "bible", key: "b1c1", ver: "NIV" })), "site");
mem.props.NLT_KEY = "k2";
web = u => { assert(u.includes("ref=Mark.3&key=k2")); return { code: 200, text: '<section><h2 class="bk_ch_vs_header">Mark 3</h2><verse_export orig="mark_3_1" bk="mark" ch="3" vn="1"><cn>3</cn><h3 class="subhead">Head</h3><p class="body"><span class="vn">1</span>One <span class="sc">Lord</span><a class="a-tn">*</a><span class="tn"><span class="tn-ref">3:1</span> note</span>&#8217;s day.</verse_export><verse_export vn="2"><span class="vn">2</span>Two.</p></verse_export></section>' }; };
assert.deepEqual(a({ action: "bible", key: "b41c3", ver: "NLT" }).verses, [["1", "One Lord’s day."], ["2", "Two."]]);
web = u => { assert(u.includes("ref=1%20Samuel.3&")); return { code: 200, text: '<verse_export vn="1"><p class="psa-title">A title.<a class="a-tn">*</a></p><p class="poet1"><span class="vn">1</span>One;</p>\n<p class="poet2">two.</p></verse_export>' }; };
assert.deepEqual(a({ action: "bible", key: "b9c3", ver: "NLT" }).verses, [["", "A title."], ["1", "One; two."]]);
console.log("모두 통과");
