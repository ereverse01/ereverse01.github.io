// 하루한장 — Apps Script (구글 시트 > 확장 프로그램 > Apps Script 에 붙여넣기)
//
// 1) 새 구글 시트 > 확장 프로그램 > Apps Script 에 이 파일 내용을 그대로 붙여넣고 저장
// 2) 왼쪽 톱니바퀴(프로젝트 설정) > 스크립트 속성 추가 > 두 줄을 넣고 저장
//      속성 GROUP_CODE       값: 모임 코드 (친구들에게 알려 줄 것. 6글자 이상 권장)
//      속성 ADMIN_PASSWORD   값: 관리자 비밀번호 (읽기 순서를 바꿀 때만 씀. 혼자만 알 것)
//    NIV·NLT·MSG(메시지 성경)를 앱 안에서 보려면 열쇠도 여기에 넣기 (없으면 외부 사이트 링크만 보임)
//      속성 API_BIBLE_KEY    값: https://api.bible 에서 받은 키 (그 사이트에서 NIV, NLT, MSG를 골라 둘 것)
//      속성 NLT_KEY          값: https://api.nlt.to 에서 받은 키 (api.bible 에서 NLT를 고를 수 없을 때만)
// 3) 배포 > 새 배포 > 유형: 웹 앱, 실행: 나, 액세스: 모든 사용자 > 배포 (권한 허용)
// 4) 나온 웹 앱 주소(…/exec)를 config.js 의 API_URL 에 넣기
// 코드를 고치면: 배포 > 배포 관리 > 연필 > 버전: 새 버전 > 배포 (주소는 그대로)
//
// 시트 "사람", "읽음", "묵상", "반응", "댓글"이 자동으로 생깁니다.
// 모임에서 내보내려면 "사람" 시트에서 그 줄을 지우고 모임 코드를 바꾸면 됩니다.
// 누가 개인 비밀번호를 잊으면 "사람" 시트에서 그 사람의 "비밀번호" 칸을 비우세요. 다음에 들어올 때 넣은 것이 새 비밀번호가 됩니다.
//
// 이 파일은 앱의 체험 모드와 test.js 에서도 그대로 돌아갑니다 (gas-mock.js 가 구글 시트 흉내를 냄).

const HEADS = {
  "사람": ["id", "닉네임", "비밀번호", "열쇠", "읽기표 공개", "들어온 시각"],
  "읽음": ["사람 id", "장", "시각"],
  "묵상": ["글 id", "사람 id", "장", "내용", "쓴 시각", "고친 시각"],
  "반응": ["글 id", "사람 id", "종류"],
  "댓글": ["댓글 id", "글 id", "사람 id", "내용", "쓴 시각"]
};
const COUNTS = [50,40,27,36,34,24,21,4,31,24,22,25,29,36,10,13,10,42,150,31,12,8,66,52,5,48,12,14,3,9,1,4,7,3,3,3,2,14,4,28,16,24,21,28,16,16,13,6,6,4,4,5,3,6,4,3,1,13,5,5,3,5,1,1,1,22];
const MAX_POST = 3000, MAX_COMMENT = 500, PAGE = 20;

function doGet() { return out({ ok: true, app: "daily-devotion", version: 2 }); }

function doPost(e) {
  let b;
  try { b = JSON.parse(e.postData.contents); } catch (err) { return out({ ok: false, error: "bad" }); }
  try { return out(handle(b)); }
  catch (err) { console.error(err); return out({ ok: false, error: "server" }); }
}

function out(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function handle(b) {
  if (b.action === "join") return join(b);

  const me = findByToken(b.token);
  if (!me) return { ok: false, error: "auth" };
  if (b.action === "load") return load(me);
  if (b.action === "posts") return posts(me, b);
  if (b.action === "bible") return bible(b);

  if (b.action === "read") return locked(() => markRead(me, b));
  if (b.action === "share") return locked(() => setShare(me, b));
  if (b.action === "post") return locked(() => savePost(me, b));
  if (b.action === "unpost") return locked(() => removePost(me, b));
  if (b.action === "react") return locked(() => react(me, b));
  if (b.action === "comment") return locked(() => addComment(me, b));
  if (b.action === "uncomment") return locked(() => removeComment(me, b));
  if (b.action === "admin" || b.action === "plan") {
    const no = adminDenied(b.pw);
    if (no) return { ok: false, error: no };
    return b.action === "admin" ? { ok: true } : locked(() => savePlan(b));
  }
  return { ok: false, error: "action" };
}

/* ---------- 들어오기 ---------- */

function join(b) {
  const code = prop("GROUP_CODE");
  if (!code) return { ok: false, error: "nocode" };
  if (String(b.code || "").trim() !== code.trim()) {
    Utilities.sleep(1000); // 마구 찍어 보는 것을 늦춤
    return { ok: false, error: "code" };
  }
  const nick = String(b.nick || "").replace(/\s+/g, " ").trim();
  const pin = String(b.pin || "");
  if (!nick || nick.length > 12) return { ok: false, error: "nick" };
  if (!/^\d{4,8}$/.test(pin)) return { ok: false, error: "pinform" };

  return locked(() => {
    const people = rows("사람");
    const i = people.findIndex(r => r[1] === nick);
    if (i < 0) {
      const id = newId(), token = newId() + newId();
      append("사람", [id, nick, hash(id, pin), token, "아니오", now()]);
      return { ok: true, token: token, isNew: true };
    }
    const r = people[i], cache = CacheService.getScriptCache(), ck = "pin" + r[0];
    const fails = Number(cache.get(ck) || 0);
    if (fails >= 8) return { ok: false, error: "wait" };
    if (!r[2]) put("사람", i, 2, hash(r[0], pin));
    else if (r[2] !== hash(r[0], pin)) {
      cache.put(ck, String(fails + 1), 600);
      return { ok: false, error: "pin" };
    }
    cache.remove(ck);
    return { ok: true, token: r[3], isNew: false };
  });
}

function findByToken(token) {
  token = String(token || "");
  if (token.length < 20) return null;
  const list = rows("사람"), i = list.findIndex(r => r[3] === token);
  return i < 0 ? null : { id: list[i][0], nick: list[i][1], share: list[i][4] === "예" };
}

function adminDenied(pw) {
  const real = prop("ADMIN_PASSWORD");
  if (!real) return "noadmin";
  if (String(pw || "") === real) return "";
  Utilities.sleep(1000);
  return "forbidden";
}

/* ---------- 읽기표 ---------- */

// 읽기표를 공개하지 않은 사람은 이름도 기록도 보내지 않는다
function load(me) {
  const reads = {};
  rows("읽음").forEach(r => (reads[r[0]] = reads[r[0]] || []).push(r[1]));
  const people = rows("사람").filter(r => r[4] === "예" && r[0] !== me.id)
    .map(r => ({ nick: r[1], reads: reads[r[0]] || [] }));
  const plan = prop("PLAN");
  return { ok: true, me: { nick: me.nick, share: me.share, reads: reads[me.id] || [] }, people: people, plan: plan ? JSON.parse(plan) : null };
}

function markRead(me, b) {
  if (!validKey(b.key)) return { ok: false, error: "key" };
  const list = rows("읽음"), i = list.findIndex(r => r[0] === me.id && r[1] === b.key);
  if (b.on && i < 0) append("읽음", [me.id, b.key, now()]);
  if (!b.on && i >= 0) removeRow("읽음", i);
  return { ok: true };
}

function setShare(me, b) {
  const i = rows("사람").findIndex(r => r[0] === me.id);
  if (i < 0) return { ok: false, error: "auth" };
  put("사람", i, 4, b.on ? "예" : "아니오");
  return { ok: true };
}

/* ---------- 묵상 나눔 ---------- */

// key 가 있으면 그 장의 묵상 전부(먼저 쓴 것부터), 없으면 최근 묵상
function posts(me, b) {
  let list = rows("묵상");
  let more = false;
  if (b.key) list = list.filter(r => r[2] === b.key);
  else {
    const skip = Math.max(0, Number(b.skip) || 0);
    list = list.slice().reverse();
    more = list.length > skip + PAGE;
    list = list.slice(skip, skip + PAGE);
  }
  return { ok: true, posts: decorate(me, list), more: more };
}

function decorate(me, list) {
  const want = {}, nick = {};
  list.forEach(r => want[r[0]] = true);
  rows("사람").forEach(r => nick[r[0]] = r[1]);
  const re = rows("반응").filter(r => want[r[0]]), co = rows("댓글").filter(r => want[r[1]]);
  const name = id => nick[id] || "(나간 사람)";
  return list.map(r => {
    const mine = re.filter(x => x[0] === r[0]);
    const o = { id: r[0], nick: name(r[1]), mine: r[1] === me.id, key: r[2], text: r[3], at: r[4], edited: !!r[5] };
    ["amen", "pray"].forEach(k => {
      const hit = mine.filter(x => x[2] === k);
      o[k] = hit.length;
      o["my" + k] = hit.some(x => x[1] === me.id);
    });
    o.comments = co.filter(x => x[1] === r[0]).map(x => ({ id: x[0], nick: name(x[2]), mine: x[2] === me.id, text: x[3], at: x[4] }));
    return o;
  });
}

function onePost(me, id) {
  const r = rows("묵상").filter(x => x[0] === id);
  return r.length ? { ok: true, post: decorate(me, r)[0] } : { ok: false, error: "gone" };
}

// id 는 휴대폰이 만든다. 인터넷이 끊겨 다시 보내도 글이 두 번 올라가지 않는다.
function savePost(me, b) {
  const text = clean(b.text, MAX_POST), id = String(b.id || "");
  if (!text) return { ok: false, error: "empty" };
  if (!validKey(b.key)) return { ok: false, error: "key" };
  if (!validId(id)) return { ok: false, error: "bad" };
  const list = rows("묵상"), i = list.findIndex(r => r[0] === id);
  if (i < 0) {
    if (b.edit) return { ok: false, error: "gone" };
    append("묵상", [id, me.id, b.key, text, now(), ""]);
  } else {
    if (list[i][1] !== me.id) return { ok: false, error: "forbidden" };
    if (list[i][3] !== text) { put("묵상", i, 3, text); put("묵상", i, 5, now()); }
  }
  return onePost(me, id);
}

function removePost(me, b) {
  const list = rows("묵상"), i = list.findIndex(r => r[0] === b.id);
  if (i < 0) return { ok: true };
  if (list[i][1] !== me.id) return { ok: false, error: "forbidden" };
  removeRow("묵상", i);
  removeWhere("반응", r => r[0] === b.id);
  removeWhere("댓글", r => r[1] === b.id);
  return { ok: true };
}

function react(me, b) {
  if (b.kind !== "amen" && b.kind !== "pray") return { ok: false, error: "bad" };
  if (!rows("묵상").some(r => r[0] === b.id)) return { ok: false, error: "gone" };
  const i = rows("반응").findIndex(r => r[0] === b.id && r[1] === me.id && r[2] === b.kind);
  if (b.on && i < 0) append("반응", [b.id, me.id, b.kind]);
  if (!b.on && i >= 0) removeRow("반응", i);
  return onePost(me, b.id);
}

function addComment(me, b) {
  const text = clean(b.text, MAX_COMMENT), cid = String(b.cid || "");
  if (!text) return { ok: false, error: "empty" };
  if (!validId(cid)) return { ok: false, error: "bad" };
  if (!rows("묵상").some(r => r[0] === b.id)) return { ok: false, error: "gone" };
  if (!rows("댓글").some(r => r[0] === cid)) append("댓글", [cid, b.id, me.id, text, now()]);
  return onePost(me, b.id);
}

function removeComment(me, b) {
  const list = rows("댓글"), i = list.findIndex(r => r[0] === b.cid);
  if (i >= 0) {
    if (list[i][2] !== me.id) return { ok: false, error: "forbidden" };
    removeRow("댓글", i);
  }
  return onePost(me, b.id);
}

/* ---------- NIV·NLT·MSG 본문 ---------- */
// 본문은 저작권이 있어 저장하지 않고 읽을 때마다 공식 서비스에서 받는다.
// api.bible 은 저작권 문구를 보여 주고, 볼 때마다 token 을 알리는 것(FUMS. app.js 의 report)이 이용 조건이다.

const CODES = "GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV".split(" ");
const NLT_BOOKS = "Genesis,Exodus,Leviticus,Numbers,Deuteronomy,Joshua,Judges,Ruth,1 Samuel,2 Samuel,1 Kings,2 Kings,1 Chronicles,2 Chronicles,Ezra,Nehemiah,Esther,Job,Psalms,Proverbs,Ecclesiastes,Song of Songs,Isaiah,Jeremiah,Lamentations,Ezekiel,Daniel,Hosea,Joel,Amos,Obadiah,Jonah,Micah,Nahum,Habakkuk,Zephaniah,Haggai,Zechariah,Malachi,Matthew,Mark,Luke,John,Acts,Romans,1 Corinthians,2 Corinthians,Galatians,Ephesians,Philippians,Colossians,1 Thessalonians,2 Thessalonians,1 Timothy,2 Timothy,Titus,Philemon,Hebrews,James,1 Peter,2 Peter,1 John,2 John,3 John,Jude,Revelation".split(",");
const KNOWN_IDS = { NIV: "78a9f6124f344018-01" };
const NLT_NOTICE = "Scripture quotations are taken from the Holy Bible, New Living Translation, copyright © 1996, 2004, 2015 by Tyndale House Foundation. Used by permission of Tyndale House Publishers, Carol Stream, Illinois 60188. All rights reserved.";

function bible(b) {
  if (!validKey(b.key)) return { ok: false, error: "key" };
  if (["NIV", "NLT", "MSG"].indexOf(b.ver) < 0) return { ok: false, error: "bad" };
  const m = /^b(\d+)c(\d+)$/.exec(b.key), book = Number(m[1]), ch = Number(m[2]);
  try {
    if (b.ver === "NLT" && prop("NLT_KEY")) return fromNlt(book, ch);
    if (prop("API_BIBLE_KEY")) return fromApiBible(b.ver, book, ch);
  } catch (err) { return { ok: false, error: "site" }; } // 오류 글에 키가 들어 있을 수 있어 남기지 않는다
  return { ok: false, error: "nokey" };
}

function apiBible(path) {
  const r = UrlFetchApp.fetch("https://rest.api.bible/v1" + path, { headers: { "api-key": prop("API_BIBLE_KEY").trim() }, muteHttpExceptions: true });
  let j = {};
  try { j = JSON.parse(r.getContentText()); } catch (err) {}
  if (r.getResponseCode() === 200 && j.data) return { data: j.data, meta: j.meta || {} };
  const why = String(j.message || "");
  return { error: /limit exceeded/i.test(why) ? "limit" : /not authorized/i.test(why) ? "license" : /api key/i.test(why) ? "badkey" : "site" };
}

function fromApiBible(ver, book, ch) {
  const cache = CacheService.getScriptCache();
  let ids = KNOWN_IDS[ver] ? [KNOWN_IDS[ver]] : JSON.parse(cache.get("ids" + ver) || "[]");
  if (!ids.length) {
    const list = apiBible("/bibles?language=eng&abbreviation=" + ver);
    if (list.error) return { ok: false, error: list.error };
    ids = list.data.filter(x => x.abbreviationLocal === ver || x.abbreviation === ver).map(x => x.id);
    if (!ids.length) return { ok: false, error: "license" };
  }
  let r = { error: "license" }, id = "";
  for (id of ids) {
    r = apiBible("/bibles/" + id + "/chapters/" + CODES[book - 1] + "." + ch + "?content-type=text&include-titles=false&include-notes=false&include-verse-numbers=true");
    if (r.error !== "license") break;
  }
  if (r.error) return { ok: false, error: r.error };
  cache.put("ids" + ver, JSON.stringify([id]), 21600);

  const verses = splitVerses(r.data.content);
  if (!verses.length) return { ok: false, error: "site" };
  let info = cache.get("info" + id);
  if (info === null) {
    const about = apiBible("/bibles/" + id);
    info = about.error ? "" : plain([about.data.copyright, about.data.info].filter(String).join("\n")).slice(0, 4000);
    if (!about.error) cache.put("info" + id, info, 21600);
  }
  return { ok: true, verses: verses, copyright: plain(r.data.copyright), info: info, token: r.meta.fumsToken || "" };
}

// "[1] In the beginning … [2] Now …" 을 [["1","In the beginning …"], …] 로. 시편의 표제처럼 1절 앞에 있는 글은 번호 없이 둔다.
function splitVerses(text) {
  const tidy = s => s.replace(/\s+/g, " ").trim();
  const parts = String(text || "").split(/\[(\d+(?:[-–]\d+)?)\]/), list = [];
  if (parts.length < 3) return list;
  if (tidy(parts[0])) list.push(["", tidy(parts[0])]);
  for (let i = 1; i < parts.length; i += 2) list.push([parts[i], tidy(parts[i + 1])]);
  return list;
}

function fromNlt(book, ch) {
  const r = UrlFetchApp.fetch("https://api.nlt.to/api/passages?version=NLT&ref=" + encodeURIComponent(NLT_BOOKS[book - 1] + "." + ch) + "&key=" + encodeURIComponent(prop("NLT_KEY").trim()), { muteHttpExceptions: true });
  const verses = r.getResponseCode() === 200 ? nltVerses(r.getContentText()) : [];
  return verses.length ? { ok: true, verses: verses, copyright: NLT_NOTICE, info: "", token: "" } : { ok: false, error: "site" };
}

// <verse_export … vn="1"> 마다 한 절. 제목(h2~h4), 장·절 번호, 각주(span.tn)는 뺀다.
function nltVerses(html) {
  const list = [], re = /<verse_export\b([^>]*)>([\s\S]*?)<\/verse_export>/gi;
  let m;
  while ((m = re.exec(html))) {
    const vn = /\bvn="([^"]+)"/.exec(m[1]);
    const title = /<p class="psa-title">([\s\S]*?)<\/p>/.exec(m[2]); // 시편의 표제는 1절과 따로
    if (title) list.push(["", plain(dropSpans(title[1], /class="[^"]*\btn\b/)).replace(/\*/g, "")]);
    const t = dropSpans(m[2].replace(title ? title[0] : "", ""), /class="[^"]*\b(tn|vn|cw|cw_ch)\b[^"]*"/)
      .replace(/<(h\d|cn)\b[\s\S]*?<\/\1>/gi, " ").replace(/<a\b[^>]*class="a-tn"[^>]*>[\s\S]*?<\/a>/gi, "");
    if (vn && plain(t)) list.push([vn[1], plain(t).replace(/\s+/g, " ")]);
  }
  return list;
}
// 안에 span 이 또 들어 있어도 짝을 맞춰 통째로 뺀다
function dropSpans(html, test) {
  let out = "", depth = 0;
  html.split(/(<\/?span\b[^>]*>)/i).forEach(p => {
    const open = /^<span\b/i.test(p), close = /^<\/span/i.test(p);
    if (depth) { if (open) depth++; if (close) depth--; }
    else if (open && test.test(p)) depth = 1;
    else out += p;
  });
  return out;
}
function plain(html) {
  const names = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ldquo: "“", rdquo: "”", lsquo: "‘", rsquo: "’", mdash: "—", ndash: "–", hellip: "…", copy: "©", reg: "®" };
  return String(html || "").replace(/<(br|\/p|\/div|p)\b[^>]*>/gi, " \n").replace(/<[^>]*>/g, "")
    .replace(/&(?:#(\d+)|#x([0-9a-f]+)|(\w+));/gi, (a, d, h, n) => d ? String.fromCodePoint(+d) : h ? String.fromCodePoint(parseInt(h, 16)) : names[n] || a)
    .replace(/[ \t]*\n\s*/g, "\n").trim();
}

/* ---------- 읽기 순서 (관리자) ---------- */

function savePlan(b) {
  const p = b.plan || {};
  if (!/^\d{4}-\d\d-\d\d$/.test(p.start || "") || isNaN(Date.parse(p.start))) return { ok: false, error: "plan" };
  if (!Array.isArray(p.items) || !p.items.length || p.items.length > 150) return { ok: false, error: "plan" };
  const items = [];
  for (const it of p.items) {
    if (!Array.isArray(it)) return { ok: false, error: "plan" };
    const bk = it[0], from = it[1], to = it[2], skip = (Array.isArray(it[3]) ? it[3] : []).filter(n => n >= from && n <= to);
    const max = COUNTS[bk - 1];
    if (![bk, from, to].every(Number.isInteger) || !skip.every(Number.isInteger)) return { ok: false, error: "plan" };
    if (!max || from < 1 || to > max || from > to || skip.length > to - from) return { ok: false, error: "plan" };
    items.push(skip.length ? [bk, from, to, skip] : [bk, from, to]);
  }
  const plan = { start: p.start, items: items };
  PropertiesService.getScriptProperties().setProperty("PLAN", JSON.stringify(plan));
  return { ok: true, plan: plan };
}

/* ---------- 도구 ---------- */

function prop(k) { return PropertiesService.getScriptProperties().getProperty(k) || ""; }
function now() { return new Date().toISOString(); }
function newId() { return Utilities.getUuid().replace(/-/g, ""); }
function hash(id, pin) {
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, id + ":" + pin, Utilities.Charset.UTF_8));
}
function clean(v, max) { return String(v || "").replace(/\r\n?/g, "\n").trim().slice(0, max); }
function validId(v) { return /^[a-z0-9]{12,40}$/.test(v); }
function validKey(k) {
  const m = /^b(\d{1,2})c(\d{1,3})$/.exec(String(k || ""));
  return !!m && String(Number(m[1])) === m[1] && String(Number(m[2])) === m[2] && Number(m[2]) >= 1 && Number(m[2]) <= (COUNTS[m[1] - 1] || 0);
}

function locked(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try { return fn(); } finally { SpreadsheetApp.flush(); lock.releaseLock(); }
}

function sheet(name) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.appendRow(HEADS[name]); sh.setFrozenRows(1); }
  return sh;
}
function rows(name) {
  const sh = sheet(name), n = sh.getLastRow() - 1;
  return n < 1 ? [] : sh.getRange(2, 1, n, HEADS[name].length).getValues().map(r => r.map(String));
}
// 앞에 ' 를 붙여 언제나 글자로 저장한다 (=로 시작하는 글이 수식이 되거나 1-1 이 날짜로 바뀌는 것을 막음)
function asText(v) { return v === "" ? "" : "'" + v; }
function append(name, r) { sheet(name).appendRow(r.map(asText)); }
function put(name, i, col, v) { sheet(name).getRange(i + 2, col + 1, 1, 1).setValues([[asText(v)]]); }
function removeRow(name, i) { sheet(name).deleteRow(i + 2); }
function removeWhere(name, test) {
  const list = rows(name);
  for (let i = list.length - 1; i >= 0; i--) if (test(list[i])) removeRow(name, i);
}
