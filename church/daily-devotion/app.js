// 하루한장 — 화면
(function () {
"use strict";
const P = window.Plan, $ = (s, r) => (r || document).querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const DEMO = !window.API_URL, NS = DEMO ? "devotion-demo:" : "devotion:";
const ls = {
  get(k, d) { try { const v = localStorage.getItem(NS + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(NS + k, JSON.stringify(v)); } catch (e) {} },
  del(k) { try { localStorage.removeItem(NS + k); } catch (e) {} }
};
const ERR = {
  code: "모임 코드가 맞지 않아요.", nick: "닉네임은 12글자까지 쓸 수 있어요.", pinform: "비밀번호는 숫자 4~8자리로 적어 주세요.",
  pin: "이미 있는 닉네임인데 비밀번호가 달라요. 처음 오셨다면 다른 닉네임을 써 주세요.", wait: "비밀번호를 여러 번 틀렸어요. 10분 뒤에 다시 해 주세요.",
  nocode: "아직 모임 코드가 정해지지 않았어요. 모임을 만든 분께 알려 주세요.", noadmin: "Apps Script의 스크립트 속성에 ADMIN_PASSWORD를 먼저 넣어 주세요.",
  forbidden: "비밀번호가 맞지 않아요.", gone: "이미 지워진 글이에요.", empty: "내용을 적어 주세요.", plan: "읽기 순서에 잘못된 곳이 있어요.",
  net: "연결되지 않았어요. 인터넷을 확인하고 다시 눌러 주세요."
};
const BIBLE_ERR = {
  bad: "이 번역본은 Apps Script를 새 코드로 바꿔 배포하면 나와요.",
  nokey: "아직 앱 안에서 볼 수 있게 연결되지 않았어요.", license: "API.Bible에서 이 번역본이 아직 선택되지 않았어요.", badkey: "성경 본문 열쇠(API 키)가 맞지 않아요.",
  limit: "이번 달에 불러올 수 있는 횟수를 다 썼어요.", site: "본문을 보내 주는 사이트가 응답하지 않아요.", net: "연결되지 않았어요. 인터넷을 확인해 주세요."
};
const msg = e => ERR[e] || "잠시 문제가 생겼어요. 다시 해 주세요.";

/* ---------- 서버 ---------- */
let demoServer = null;
async function demo() {
  if (demoServer) return demoServer;
  const r = await fetch("apps-script.gs?v=3");
  if (!r.ok) throw new Error("demo");
  const s = window.makeServer(await r.text(), { get: () => ls.get("db", null), set: v => ls.set("db", v) }, { GROUP_CODE: "1234", ADMIN_PASSWORD: "1234" });
  if (!s.db.sheets["사람"]) seed(s);
  return demoServer = s;
}
function seed(s) { // 체험용 예시
  const add = (nick, share, n, text) => {
    const t = s.handle({ action: "join", code: "1234", nick, pin: "0000" }).token, k = P.schedule(P.DEFAULT_PLAN).days;
    s.handle({ token: t, action: "share", on: share });
    for (let i = 0; i < n; i++) s.handle({ token: t, action: "read", key: k[i].key, on: true });
    if (text) s.handle({ token: t, action: "post", id: "demo" + Math.random().toString(36).slice(2, 12).padEnd(10, "0"), key: "b41c1", text });
  };
  add("바다(예시)", true, 3, "새벽 아직도 밝기 전에 한적한 곳으로 가신 예수님이 마음에 남아요. 내일은 저도 조금 일찍 일어나 보려고요.");
  add("나무(예시)", true, 2, "");
}
async function api(action, data) {
  const body = { action, token: ls.get("token", ""), ...data };
  let r;
  try {
    if (DEMO) r = (await demo()).handle(body);
    else {
      const ac = new AbortController(), t = setTimeout(() => ac.abort(), 30000);
      try { r = await (await fetch(window.API_URL, { method: "POST", body: JSON.stringify(body), signal: ac.signal })).json(); }
      finally { clearTimeout(t); }
    }
  } catch (e) { r = { ok: false, error: "net" }; }
  if (!r.ok && r.error === "auth") { logout(); toast("다시 들어와 주세요."); }
  return r;
}

/* ---------- 상태 ---------- */
let S = ls.get("state", null);          // { me:{nick,share,reads}, people:[{nick,reads}], plan }
let posts = [], postsKey = null, more = false, postsErr = false;   // 지금 화면의 묵상
let editing = null, view = 0;
let weekOf = null, chartTab = "week", chartWho = null;
const bibleCache = {}, enCache = {};
let ver = ls.get("ver", "KRV"); // 읽을 번역본. 다음에도 기억한다
const plan = () => (S && S.plan) || P.DEFAULT_PLAN;
const sched = () => P.schedule(plan());
const didRead = k => S.me.reads.includes(k);
const newId = () => { const a = crypto.getRandomValues(new Uint8Array(12)); return [...a].map(x => x.toString(16).padStart(2, "0")).join(""); };
const keep = () => ls.set("state", S);

let tt;
function toast(t) { const e = $("#toast"); e.textContent = t; e.classList.add("show"); clearTimeout(tt); tt = setTimeout(() => e.classList.remove("show"), 2800); }
const DAY = "일월화수목금토";
const dateText = d => `${+d.slice(5, 7)}월 ${+d.slice(8)}일 ${d && P.dow(d) === 0 ? "주일" : DAY[P.dow(d)] + "요일"}`;
function when(iso) {
  const d = P.today(Date.parse(iso)), now = P.today();
  if (d === now) return "오늘 " + new Date(Date.parse(iso) + 9 * 36e5).toISOString().slice(11, 16);
  return d === P.addDays(now, -1) ? "어제" : `${+d.slice(5, 7)}월 ${+d.slice(8)}일`;
}

async function refresh() {
  const pending = writes, r = await api("load");
  if (!r.ok || pending !== writes) return; // 불러오는 사이에 내가 바꾼 것을 옛 값으로 덮지 않는다
  const before = JSON.stringify(S);
  S = { me: r.me, people: r.people, plan: r.plan };
  if (JSON.stringify(S) === before) return;
  keep();
  if (!busy()) render(true);
}
let writes = 0;
// 글을 쓰는 중에는 화면을 다시 그리지 않는다
const busy = () => /TEXTAREA|INPUT/.test((document.activeElement || {}).tagName || "") || $("#dlg").open || sel.size > 0;

/* ---------- 화면 ---------- */
const route = () => location.hash.slice(1) || "today";
const top = () => `<div class="top"><b>하루한장 <span class="en">Daily Devotion</span></b><button class="link" data-do="settings">설정</button></div>` +
  (DEMO ? `<p class="demo">체험 모드예요. 기록은 이 기기에만 저장되고 다른 사람에게 보이지 않아요.</p>` : "");

function render(same) {
  const y = scrollY, r = route();
  view++;
  clearSel();
  if (!S || !ls.get("token", "")) { $("#tabs").hidden = true; return renderJoin(); }
  $("#tabs").hidden = false;
  const tab = P.parse(r) ? null : r.split("/")[0];
  document.querySelectorAll("#tabs a").forEach(a => a.getAttribute("href") === "#" + tab ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
  if (P.parse(r)) chapterView(r, false);
  else if (tab === "share") shareView();
  else if (tab === "chart") chartView();
  else if (tab === "bible") bibleView(+r.split("/")[1]);
  else todayView();
  scrollTo(0, same ? y : 0);
}
const paint = h => { $("#app").innerHTML = `<main>${top()}${h}</main>`; };

function renderJoin() {
  $("#app").innerHTML = `<main class="join"><h1>하루한장</h1><p class="en">Daily Devotion</p><p>같이 읽고 묵상을 나눠요.</p>
  ${DEMO ? `<p class="demo" style="margin-top:16px">체험 모드예요. 모임 코드에 1234를 넣고 둘러보세요.</p>` : ""}
  <form data-form="join">
    <label for="jc">모임 코드</label><input id="jc" type="text" autocomplete="off" autocapitalize="off" required>
    <label for="jn">닉네임</label><input id="jn" type="text" maxlength="12" autocomplete="nickname" required>
    <label for="jp">내 비밀번호 <span class="hint">숫자 4~8자리</span></label><input id="jp" type="password" inputmode="numeric" maxlength="8" autocomplete="current-password" required>
    <p class="hint">처음이면 새로 정하고, 다른 기기에서는 같은 닉네임과 비밀번호로 들어오세요.</p>
    <p class="err" role="alert"></p>
    <button class="main">들어가기</button>
  </form></main>`;
}

function todayView() {
  const s = sched(), now = P.today(), d = s.byDate[now];
  if (d) return chapterView(d.key, true);
  if (now < s.start) {
    const k = s.days[0].key;
    return paint(`<div class="head"><p class="muted">${dateText(now)}</p><h1>${dateText(s.start)}에 시작해요</h1></div>
      <p style="margin-bottom:20px">첫 본문은 ${P.label(k)}이에요. 미리 읽어도 읽기표에 표시돼요.</p><a class="main" href="#${k}">${P.label(k)} 미리 보기</a>`);
  }
  if (now > s.end) return paint(`<div class="head"><p class="muted">${dateText(now)}</p><h1>정해 둔 본문을 다 읽었어요</h1></div>
    <p style="margin-bottom:20px">설정의 ‘읽기 순서 바꾸기’에서 다음에 읽을 책을 더하면 이어져요.</p><a class="main" href="#chart">읽기표 보기</a>`);
  // 주일
  const mon = P.monday(now), miss = s.days.filter(x => x.date >= mon && x.date < now && !didRead(x.key)), next = s.byDate[P.addDays(now, 1)];
  paint(`<div class="head"><p class="muted">${dateText(now)}</p><h1>오늘은 쉬어요</h1></div>` +
    (miss.length ? `<p style="margin-bottom:14px">이번 주에 못 읽은 본문이에요. 나에게만 보여요.</p><div class="books">${miss.map(x => `<a href="#${x.key}">${P.label(x.key)}</a>`).join("")}</div>`
      : `<p>이번 주 본문을 모두 읽었어요.</p>`) +
    (next ? `<p class="muted" style="margin-top:26px">내일은 ${P.label(next.key)}을 읽어요.</p>` : ""));
}

function chapterView(k, isToday) {
  const p = P.parse(k), day = sched().days.find(x => x.key === k), on = didRead(k), b = p.book;
  const nb = (n, t) => n ? `<a class="sub" href="#${n}">${t}</a>` : "<span></span>";
  const prev = p.c > 1 ? P.key(p.b, p.c - 1) : p.b > 1 ? P.key(p.b - 1, P.BOOKS[p.b - 2].count) : null;
  const next = p.c < b.count ? P.key(p.b, p.c + 1) : p.b < 66 ? P.key(p.b + 1, 1) : null;
  paint(`<div class="head"><p class="muted">${day ? dateText(day.date) : "성경"}</p><h1>${P.label(k)}</h1></div>
    <div class="tools"><div class="vers" role="group" aria-label="번역본">${[["KRV", "개역한글"], ["NIV", "NIV"], ["NLT", "NLT"], ["MSG", "MSG"]].map(x => `<button data-do="ver" data-v="${x[0]}" aria-pressed="${ver === x[0]}">${x[1]}</button>`).join("")}</div>
      ${ext(`https://www.bskorea.or.kr/bible/korbibReadpage.php?version=GAE&book=${b.bsk}&chap=${p.c}`, "개역개정 ↗")}
      <div class="size"><button data-do="size" data-v="-1" aria-label="글자 작게">가</button><button data-do="size" data-v="1" aria-label="글자 크게" style="font-size:1.35rem">가</button></div></div>
    <div id="text"></div>
    <button class="main ${on ? "on" : ""}" data-do="read" data-k="${k}" aria-pressed="${on}">${on ? "읽었어요 ✓" : "읽었어요"}</button>
    ${isToday ? `<div class="row" style="margin-top:12px"><button class="sub" data-do="kakao" data-k="${k}">오늘 본문 공유하기</button></div>` : `<div class="pn">${nb(prev, "이전 장")}${nb(next, "다음 장")}</div>`}
    <section class="write"><h2>내 묵상 쓰기</h2><form data-form="post" data-k="${k}">
      <textarea name="t" maxlength="3000" aria-label="내 묵상" placeholder="마음에 남은 말씀이나 생각을 적어 보세요">${esc(ls.get("draft:" + k, ""))}</textarea>
      <div class="row"><span class="muted">모임 사람 모두가 봅니다</span><button class="main">올리기</button></div></form></section>
    <section><h2>이 본문의 묵상</h2><div id="posts"></div></section>
`);
  loadText(p);
  loadPosts(k);
}

const ext = (u, t) => `<a href="${esc(u)}" target="_blank" rel="noopener">${t}</a>`;
const gateway = (p, v) => `https://www.biblegateway.com/passage/?search=${encodeURIComponent(p.book.en + " " + p.c)}&version=${v}`;
// 절 번호가 없는 것(시편 표제)은 고를 수 없다
const verseList = (l, lang) => `${ls.get("picked", false) ? "" : `<p class="muted tip">구절을 누르면 형광펜을 칠하거나 복사할 수 있어요.</p>`}<ol class="text" lang="${lang}">${l.map((v, i) =>
  `<li data-n="${esc(v[0])}"><span><span ${v[0] ? `class="v" data-do="pick" data-i="${i}" role="button" tabindex="0" aria-pressed="false"` : ""}>${esc(v[1])}</span></span></li>`).join("")}</ol>`;

/* ---------- 구절 고르기: 형광펜·복사 ---------- */
// 형광펜은 이 기기에만 저장한다. 번역본이 달라도 같은 절이면 같이 칠해진다.
const PENS = [["y", "노랑"], ["g", "초록"], ["p", "분홍"], ["b", "파랑"]];
const sel = new Set();
let shown = null; // 지금 보이는 본문 { p, v: 번역본, list }
const hlKey = () => "hl:" + S.me.nick;
// "3" → [3], "1-3" → [1,2,3] (메시지 성경은 여러 절을 묶는다)
const nums = n => { const [a, z] = String(n).split(/[-–]/).map(Number); return Array.from({ length: (z || a) - a + 1 }, (_, i) => a + i); };
function paintVerses() {
  if (!shown) return;
  const h = ls.get(hlKey(), {})[P.key(shown.p.b, shown.p.c)] || {};
  document.querySelectorAll("#text .v").forEach(e => {
    const i = +e.dataset.i, c = nums(shown.list[i][0]).map(n => h[n]).find(Boolean);
    e.className = "v" + (c ? " hl-" + c : "") + (sel.has(i) ? " sel" : "");
    e.setAttribute("aria-pressed", sel.has(i));
  });
  const bar = $("#bar"), on = [...sel].some(i => nums(shown.list[i][0]).some(n => h[n]));
  bar.hidden = !sel.size;
  if (sel.size) bar.innerHTML = `<b aria-label="${sel.size}개 구절 선택">${sel.size}절</b><span class="pens">${PENS.map(x => `<button class="pen hl-${x[0]}" data-do="pen" data-v="${x[0]}" aria-label="${x[1]} 형광펜"></button>`).join("")}${on ? `<button class="pen none" data-do="pen" data-v="" aria-label="형광펜 지우기"></button>` : ""}</span>
    <button class="sub" data-do="copy">복사</button><button class="plain" data-do="unpick" aria-label="선택 취소">✕</button>`;
}
function clearSel() { sel.clear(); $("#bar").hidden = true; }
function setPen(c) {
  const all = ls.get(hlKey(), {}), k = P.key(shown.p.b, shown.p.c), h = all[k] || {};
  sel.forEach(i => nums(shown.list[i][0]).forEach(n => { if (c) h[n] = c; else delete h[n]; }));
  if (Object.keys(h).length) all[k] = h; else delete all[k];
  ls.set(hlKey(), all); sel.clear(); paintVerses();
}
// 이어진 절은 1-3, 떨어진 절은 1-3, 5 로 적는다
function copyText() {
  const { p, v, list } = shown, pick = [...sel].sort((a, b) => a - b).map(i => list[i]), runs = [];
  pick.flatMap(x => nums(x[0])).forEach(n => { const r = runs[runs.length - 1]; if (r && n === r[1] + 1) r[1] = n; else runs.push([n, n]); });
  const ref = `${v === "KRV" ? p.book.name : p.book.en} ${p.c}:${runs.map(r => r[0] === r[1] ? r[0] : r.join("-")).join(", ")} ${v === "KRV" ? "개역한글" : v}`;
  return (pick.length === 1 ? pick[0][1] : pick.map(x => x[0] + " " + x[1]).join("\n")) + `\n(${ref})`;
}
let textJob = 0;
async function loadText(p) {
  clearSel(); shown = null;
  const job = ++textJob, box = $("#text"), v = ver, ck = v + P.key(p.b, p.c);
  const show = (h, list) => { if (job !== textJob || !box.isConnected) return; box.innerHTML = h; if (list) { shown = { p, v, list }; paintVerses(); } };
  const wait = `<p class="empty">본문을 불러오고 있어요.</p>`;
  if (v === "KRV") {
    const f = String(p.b).padStart(2, "0");
    try {
      if (!bibleCache[f]) { show(wait); const r = await fetch(`bible/${f}.json?v=1`); if (!r.ok) throw 0; bibleCache[f] = await r.json(); }
      const list = bibleCache[f][p.c - 1].map((t, i) => [String(i + 1), t]);
      show(verseList(list, "ko") + `<p class="copy">성경전서 개역한글판, 대한성서공회</p>`, list);
    } catch (e) { show(`<p class="empty">본문을 불러오지 못했어요.</p><button class="sub" data-do="retext">다시 불러오기</button>`); }
    return;
  }
  let r = enCache[ck];
  if (!r) { show(wait); r = await api("bible", { key: P.key(p.b, p.c), ver: v }); }
  if (!r.ok) return show(`<p class="empty">${BIBLE_ERR[r.error] || BIBLE_ERR.site}</p><div class="row" style="margin-bottom:30px">${ext(gateway(p, v), `${v === "MSG" ? "메시지 성경" : v} 사이트에서 읽기 ↗`)}${r.error === "nokey" ? "" : `<button class="sub" data-do="retext">다시 불러오기</button>`}</div>`);
  const first = !enCache[ck];
  enCache[ck] = r; // 이 화면을 닫으면 사라진다
  show(verseList(r.verses, "en") + `<div class="copy"><p>${esc(r.copyright)}</p>${r.info && r.info !== r.copyright ? `<details><summary>${v} 번역본 안내</summary><p>${esc(r.info)}</p></details>` : ""}</div>`, r.verses);
  if (first && job === textJob) report(r.token);
}
// API.Bible 이용 조건: 본문을 화면에 보여 줄 때마다 횟수를 알린다(FUMS). 이름이나 묵상은 보내지 않는다.
function report(token) {
  if (!token) return;
  if (!window.fums) {
    window.fumsData = window.fumsData || [];
    window.fums = function () { window.fumsData.push(arguments); };
    const s = document.createElement("script"); s.src = "https://pkg.api.bible/fumsV3.min.js"; s.async = true; document.body.append(s);
  }
  window.fums("trackView", token);
}

/* ---------- 나눔 ---------- */
function shareView() {
  paint(`<div class="head"><h1>나눔</h1></div><div id="posts"></div>`);
  loadPosts(null);
}
async function loadPosts(k, skip) {
  const v = view;
  if (postsKey !== k || !skip) { if (postsKey !== k) posts = []; postsKey = k; postsErr = false; }
  drawPosts(!posts.length);
  const r = await api("posts", k ? { key: k } : { skip: skip || 0 });
  if (v !== view) return;
  if (r.ok) { posts = skip ? posts.concat(r.posts.filter(x => !posts.some(y => y.id === x.id))) : r.posts; more = r.more; }
  postsErr = !r.ok;
  // 댓글을 쓰는 중이면 그대로 둔다
  if (!(document.activeElement && document.activeElement.closest("#posts form"))) drawPosts(false);
}
function drawPosts(loading) {
  const box = $("#posts"); if (!box) return;
  const drafts = {}; box.querySelectorAll(".cform input").forEach(i => { if (i.value) drafts[i.closest("form").dataset.id] = i.value; });
  const fail = postsErr ? `<p class="empty">묵상을 불러오지 못했어요.</p><button class="sub" data-do="reposts">다시 불러오기</button>` : "";
  box.innerHTML = loading ? `<p class="empty">묵상을 불러오고 있어요.</p>` : fail +
    (posts.length ? `<div class="posts">${posts.map(postHtml).join("")}</div>` : fail ? "" : `<p class="empty">아직 묵상이 없어요. 첫 묵상을 나눠 보세요.</p>`) +
    (more && !postsKey ? `<button class="sub" data-do="more" style="width:100%">지난 묵상 더 보기</button>` : "");
  Object.keys(drafts).forEach(id => { const i = $(`.cform[data-id="${id}"] input`, box); if (i) i.value = drafts[id]; });
}
const openCmt = new Set(); // 댓글을 펼쳐 둔 글
function postHtml(p) {
  const id = esc(p.id), open = openCmt.has(p.id), n = p.comments.length;
  const meta = `<span>${when(p.at)}${p.edited ? " 고침" : ""}</span>${postsKey ? "" : `<a href="#${esc(p.key)}" aria-label="${P.label(p.key)}">${P.short(p.key)}</a>`}`;
  const body = editing === p.id ? `<b>${esc(p.nick)}</b><form data-form="edit" data-id="${id}" style="margin:6px 0"><textarea name="t" maxlength="3000" aria-label="묵상 고치기">${esc(p.text)}</textarea>
      <div class="row" style="margin-top:8px"><button class="sub">고친 글 저장</button><button type="button" class="plain" data-do="canceledit">그만두기</button></div></form>`
    : `<p class="body"><b>${esc(p.nick)}</b> ${esc(p.text)}</p>`;
  return `<article class="post">${body}
    <div class="acts"><button class="amen" data-do="react" data-id="${id}" data-v="amen" aria-pressed="${!!p.myamen}" aria-label="아멘 ${p.amen}"><i aria-hidden="true">🙏</i>${p.amen || ""}</button>
      <button class="plain" data-do="cmt" data-id="${id}" aria-expanded="${open}">댓글${n ? " " + n : ""}</button>${meta}
      ${p.mine && editing !== p.id ? `<span class="own"><button class="plain" data-do="edit" data-id="${id}">고치기</button><button class="plain" data-do="unpost" data-id="${id}">지우기</button></span>` : ""}</div>
    ${open ? `<div class="cmts">${n ? `<ul>${p.comments.map(c => `<li><b>${esc(c.nick)}</b> ${esc(c.text)}${c.mine ? ` <button class="plain" data-do="uncomment" data-id="${id}" data-v="${esc(c.id)}" aria-label="내 댓글 지우기">지우기</button>` : ""}</li>`).join("")}</ul>` : ""}
      <form class="cform" data-form="comment" data-id="${id}"><input type="text" name="t" maxlength="500" placeholder="댓글 쓰기" aria-label="댓글 쓰기" autocomplete="off"><button class="sub">올리기</button></form></div>` : ""}</article>`;
}
function swap(post) { posts = posts.map(x => x.id === post.id ? post : x); drawPosts(false); }

/* ---------- 읽기표 ---------- */
function chartView() {
  const seg = (k, t) => `<button data-do="charttab" data-v="${k}" aria-pressed="${chartTab === k}">${t}</button>`;
  paint(`<div class="head"><h1>읽기표</h1></div><div class="seg">${seg("week", "우리 모임")}${seg("all", "성경 전체")}</div>${chartTab === "week" ? weekHtml() : allHtml()}`);
}
const shareOpt = id => `<div class="opt"><label for="${id}" style="margin:0">내 읽기표 보여주기<div class="hint">${S.me.share ? "모임 사람들이 내 읽기표를 볼 수 있어요." : "지금은 나만 봐요."}</div></label><input type="checkbox" class="switch" role="switch" id="${id}" data-change="share" ${S.me.share ? "checked" : ""}></div>`;
function weekHtml() {
  const s = sched(), now = P.today(), first = P.monday(s.start), last = P.monday(s.end);
  if (!weekOf) weekOf = P.monday(now);
  weekOf = weekOf < first ? first : weekOf > last ? last : weekOf;
  const days = [0, 1, 2, 3, 4, 5, 6].map(i => P.addDays(weekOf, i)), sun = days[6];
  const head = days.map(d => { const x = s.byDate[d]; return `<th scope="col" class="${d === now ? "now" : ""}">${DAY[P.dow(d)]}<br>${x ? `<a href="#${x.key}" aria-label="${P.label(x.key)}">${P.short(x.key)}</a>` : P.dow(d) === 0 ? "쉼" : "–"}</th>`; }).join("");
  const line = (nick, reads, who) => `<tr><th scope="row"><button data-do="who" data-v="${who}">${esc(nick)}</button></th>${days.map(d => { const x = s.byDate[d]; if (!x) return "<td></td>"; const on = reads.includes(x.key); return `<td><span class="dot ${on ? "on" : ""}" role="img" aria-label="${on ? "읽음" : "아직"}"></span></td>`; }).join("")}</tr>`;
  const f = d => `${+d.slice(5, 7)}월 ${+d.slice(8)}일`;
  return `<div class="weeknav"><button class="sub" data-do="week" data-v="-7" ${weekOf <= first ? "disabled" : ""}>지난주</button><b>${f(weekOf)} ~ ${f(sun)}</b><button class="sub" data-do="week" data-v="7" ${weekOf >= last ? "disabled" : ""}>다음 주</button></div>
    <div class="wrap"><table><thead><tr><th scope="col">닉네임</th>${head}</tr></thead><tbody>${line(S.me.nick, S.me.reads, -1)}${S.people.map((p, i) => line(p.nick, p.reads, i)).join("")}</tbody></table></div>
    <p class="muted" style="margin-top:10px">본문을 누르면 그날의 말씀과 묵상이, 닉네임을 누르면 그 사람의 성경 전체 표가 열려요.</p>${shareOpt("sw")}`;
}
function allHtml() {
  const other = chartWho !== null && S.people.find(p => p.nick === chartWho);
  const reads = new Set(other ? other.reads : S.me.reads);
  const chip = (v, t, on) => `<button class="chip" data-do="who" data-v="${v}" aria-pressed="${on}">${esc(t)}</button>`;
  const book = b => {
    let n = 0, cells = "";
    for (let c = 1; c <= b.count; c++) { const k = P.key(b.no, c), on = reads.has(k); n += on; cells += other ? `<span class="${on ? "on" : ""}">${c}</span>` : `<a href="#${k}" class="${on ? "on" : ""}" aria-label="${P.label(k)}${on ? " 읽음" : ""}">${c}</a>`; }
    return `<div class="bk"><h3>${b.name}<span>${n}/${b.count}</span></h3><div class="cells">${cells}</div></div>`;
  };
  return `<div class="who">${chip(-1, "나", !other)}${S.people.map((p, i) => chip(i, p.nick, other === p)).join("")}</div>
    <p><b>${esc(other ? other.nick : S.me.nick)}</b> 1,189장 가운데 ${reads.size}장 읽음</p>
    <section><h2>구약</h2>${P.BOOKS.slice(0, 39).map(book).join("")}</section><section><h2>신약</h2>${P.BOOKS.slice(39).map(book).join("")}</section>`;
}

function bibleView(n) {
  const b = P.BOOKS[n - 1];
  if (!b) {
    const g = l => `<div class="books">${l.map(x => `<a href="#bible/${x.no}">${x.name}</a>`).join("")}</div>`;
    return paint(`<div class="head"><h1>성경</h1></div><section style="margin-top:0"><h2>구약</h2>${g(P.BOOKS.slice(0, 39))}</section><section><h2>신약</h2>${g(P.BOOKS.slice(39))}</section>`);
  }
  let c = ""; for (let i = 1; i <= b.count; i++) { const k = P.key(n, i), on = didRead(k); c += `<a href="#${k}" class="${on ? "on" : ""}" aria-label="${P.label(k)}${on ? " 읽음" : ""}">${i}</a>`; }
  paint(`<div class="head"><a class="link" href="#bible">책 목록</a><h1>${b.name}</h1></div><div class="cells big">${c}</div>`);
}

/* ---------- 창 ---------- */
function open(h) { const d = $("#dlg"); d.innerHTML = h; if (!d.open) d.showModal(); }
const close = () => $("#dlg").close();
function settings() {
  open(`<h2>설정</h2><p class="muted">${esc(S.me.nick)}</p>${shareOpt("sw2")}
    <p class="muted" style="margin-top:12px">묵상과 읽은 기록은 모임을 만든 분의 구글 시트에 저장돼요. 읽기표를 꺼 두어도 시트 주인은 시트에서 볼 수 있어요.</p>
    <div class="row"><button class="sub" data-do="invite">친구 초대하기</button><button class="sub" data-do="adminask">읽기 순서 바꾸기</button></div>
    <div class="row"><button class="main" data-do="close">닫기</button></div><div class="row"><button class="plain" data-do="logout">이 기기에서 나가기</button></div>`);
}
function askShare() {
  open(`<h2>내 읽기표를 모임에 보여줄까요?</h2><p>보여주면 어떤 장을 읽었는지 모임 사람들이 볼 수 있어요. 언제든 설정에서 바꿀 수 있어요.</p>
    <div class="row"><button class="main" data-do="askshare" data-v="1">보여줄게요</button><button class="main" data-do="close">나만 볼게요</button></div>`);
}
let adminPw = "", edit = null;
function adminAsk() {
  open(`<h2>읽기 순서 바꾸기</h2><form data-form="admin"><label for="ap">관리자 비밀번호</label><input id="ap" type="password" autocomplete="off" required><p class="err" role="alert"></p>
    <div class="row"><button class="main">확인</button><button type="button" class="plain" data-do="close">그만두기</button></div></form>`);
}
const lockedItems = pl => { const now = P.today(), s = P.schedule(pl); let n = 0; s.days.forEach(d => { if (d.date <= now) n = Math.max(n, d.item + 1); }); return n; };
function planEditor(err) {
  const s = P.schedule(edit), lock = lockedItems(edit), one = s.days.reduce((m, d) => ((m[d.item] = m[d.item] || [d.date, d.date])[1] = d.date, m), {});
  const f = d => `${+d.slice(0, 4)}.${+d.slice(5, 7)}.${+d.slice(8)}`;
  const y = $("#dlg").scrollTop;
  open(`<h2>읽기 순서 바꾸기</h2><p class="muted">이미 시작한 책은 기록이 어긋나지 않게 고정돼요.</p>
    <label for="ps">시작하는 날</label><input id="ps" type="date" value="${edit.start}" data-change="start"><p class="hint">시작하는 날을 바꾸면 모든 본문의 날짜가 새로 맞춰져요.</p>
    <ol class="plan">${edit.items.map((it, i) => { const u = P.unit(it[0]), b = P.BOOKS[it[0] - 1], past = i < lock;
      const btn = (a, t, l, dis) => `<button data-do="plan" data-a="${a}" data-i="${i}" aria-label="${b.name} ${l}" ${dis ? "disabled" : ""}>${t}</button>`;
      return `<li class="${past ? "past" : ""}"><span>${b.name} ${it[1] === 1 && it[2] === b.count ? "전체" : it[1] === it[2] ? it[1] + u : `${it[1]}~${it[2]}${u}`}${it[3] ? ` <small>${it[3].join("·")}${u} 빼고</small>` : ""}<small>${f(one[i][0])} ~ ${f(one[i][1])}</small></span>${past ? "" : btn("up", "↑", "위로", i <= lock) + btn("down", "↓", "아래로", i === edit.items.length - 1) + btn("del", "✕", "빼기", edit.items.length === 1)}</li>`; }).join("")}</ol>
    <h3>책 더하기</h3><form data-form="planadd"><div class="add"><select name="b" aria-label="책" data-change="addbook">${P.BOOKS.map(b => `<option value="${b.no}">${b.name}</option>`).join("")}</select>
      <input type="number" name="f" min="1" value="1" aria-label="첫 장"><input type="number" name="t" min="1" value="50" aria-label="끝 장"></div><button class="sub" style="margin-top:8px">맨 뒤에 더하기</button></form>
    <p class="err" role="alert">${err || ""}</p><div class="row"><button class="main" data-do="plansave">저장</button><button class="plain" data-do="close">그만두기</button></div>`);
  $("#dlg").scrollTop = y;
}

/* ---------- 동작 ---------- */
async function share(text) {
  const url = location.href.split("#")[0];
  if (navigator.share) { try { await navigator.share({ text, url }); return; } catch (e) { if (e.name === "AbortError") return; } }
  try { await navigator.clipboard.writeText(text + "\n" + url); toast("복사했어요. 카톡에 붙여넣으세요."); } catch (e) { toast("공유하지 못했어요."); }
}
function logout() { ls.del("token"); ls.del("state"); S = null; posts = []; postsKey = null; if ($("#dlg").open) close(); render(); }
async function setShare(on) {
  S.me.share = on; keep(); writes++;
  const r = await api("share", { on }); writes++;
  if (!S) return;
  if (!r.ok) { S.me.share = !on; keep(); toast(msg(r.error)); } else toast(on ? "이제 모임 사람들이 내 읽기표를 봐요." : "이제 나만 봐요.");
  if (route() === "chart") render(true);
  if ($("#sw2")) settings();
}
const readQueue = {};
function toggleRead(k) { // 연달아 눌러도 마지막에 누른 대로 저장되게 차례로 보낸다
  const on = !didRead(k);
  setRead(k, on); writes++;
  readQueue[k] = (readQueue[k] || Promise.resolve()).then(async () => {
    const r = await api("read", { key: k, on }); writes++;
    if (!r.ok && S && didRead(k) === on) { setRead(k, !on); toast(msg(r.error)); }
  });
}
function setRead(k, on) {
  S.me.reads = S.me.reads.filter(x => x !== k).concat(on ? [k] : []); keep();
  const b = $(`[data-do=read][data-k=${k}]`);
  if (b) { b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); b.textContent = on ? "읽었어요 ✓" : "읽었어요"; }
}

const DO = {
  pick(e) {
    if (String(getSelection())) return; // 길게 눌러 글자를 고르는 중
    const i = +e.dataset.i;
    if (!sel.delete(i)) sel.add(i);
    ls.set("picked", true); paintVerses();
  },
  unpick() { sel.clear(); paintVerses(); },
  pen: e => setPen(e.dataset.v),
  async copy() {
    try { await navigator.clipboard.writeText(copyText()); sel.clear(); paintVerses(); toast("복사했어요."); } catch (e) { toast("복사하지 못했어요. 다시 눌러 주세요."); }
  },
  settings, close, adminask: adminAsk,
  read: e => toggleRead(e.dataset.k),
  size(e) { const n = Math.min(30, Math.max(15, ls.get("fs", 19) + 2 * e.dataset.v)); ls.set("fs", n); document.documentElement.style.setProperty("--fs", n + "px"); },
  kakao: e => share(`오늘 본문은 ${P.label(e.dataset.k)}이에요. 같이 읽어요.`),
  invite: () => share("하루한장에서 성경을 같이 읽어요. 모임 코드는 따로 알려 드릴게요."),
  ver(e) {
    ver = e.dataset.v; ls.set("ver", ver);
    document.querySelectorAll("[data-do=ver]").forEach(b => b.setAttribute("aria-pressed", b === e));
    DO.retext();
  },
  retext: () => loadText(P.parse(route()) || P.parse(sched().byDate[P.today()].key)),
  reposts: () => loadPosts(postsKey),
  more: () => loadPosts(null, posts.length),
  charttab(e) { chartTab = e.dataset.v; chartWho = null; render(true); },
  week(e) { weekOf = P.addDays(weekOf, +e.dataset.v); render(true); },
  who(e) { const p = S.people[+e.dataset.v]; chartWho = p ? p.nick : null; const was = chartTab; chartTab = "all"; render(was === "all"); },
  logout() { if (confirm("이 기기에서 나갈까요? 기록은 그대로 남아 있어요.")) logout(); },
  askshare() { close(); setShare(true); },
  async react(e) {
    const on = e.getAttribute("aria-pressed") !== "true"; e.disabled = true;
    const r = await api("react", { id: e.dataset.id, kind: e.dataset.v, on });
    if (r.ok) swap(r.post); else { e.disabled = false; toast(msg(r.error)); }
  },
  cmt(e) {
    const id = e.dataset.id, was = openCmt.delete(id);
    if (!was) openCmt.add(id);
    drawPosts(false);
    const i = $(`.cform[data-id="${id}"] input`); // 댓글이 아직 없으면 바로 쓸 수 있게
    if (i && !(posts.find(x => x.id === id) || { comments: [] }).comments.length) i.focus();
  },
  edit(e) { editing = e.dataset.id; drawPosts(false); const t = $("#posts [data-form=edit] textarea"); if (t) t.focus(); },
  canceledit() { editing = null; drawPosts(false); },
  async unpost(e) {
    if (!confirm("이 묵상을 지울까요? 달린 댓글도 함께 지워져요.")) return;
    const r = await api("unpost", { id: e.dataset.id });
    if (r.ok) { posts = posts.filter(x => x.id !== e.dataset.id); drawPosts(false); toast("지웠어요."); } else toast(msg(r.error));
  },
  async uncomment(e) {
    if (!confirm("이 댓글을 지울까요?")) return;
    const r = await api("uncomment", { id: e.dataset.id, cid: e.dataset.v });
    if (r.ok) swap(r.post); else toast(msg(r.error));
  },
  plan(e) {
    const i = +e.dataset.i, l = edit.items, a = e.dataset.a;
    if (a === "del") l.splice(i, 1); else { const j = a === "up" ? i - 1 : i + 1; [l[i], l[j]] = [l[j], l[i]]; }
    planEditor();
  },
  async plansave(e) {
    e.disabled = true;
    const r = await api("plan", { pw: adminPw, plan: edit });
    if (!r.ok) return planEditor(msg(r.error));
    S.plan = r.plan; keep(); writes++; weekOf = null; close(); render(); toast("읽기 순서를 저장했어요.");
  }
};
const FORM = {
  async join(f) {
    const r = await api("join", { code: $("#jc").value, nick: $("#jn").value, pin: $("#jp").value });
    if (!r.ok) return $(".err", f).textContent = msg(r.error);
    ls.set("token", r.token);
    const l = await api("load");
    if (!l.ok) { const e = $(".err", f); if (e) e.textContent = msg(l.error); return; }
    S = { me: l.me, people: l.people, plan: l.plan }; keep(); render();
    if (r.isNew) askShare();
  },
  async post(f) {
    const text = f.t.value.trim(), k = f.dataset.k; if (!text) return toast(msg("empty"));
    f.dataset.id = f.dataset.id || newId(); // 실패해서 다시 눌러도 같은 글로 보낸다
    const r = await api("post", { id: f.dataset.id, key: k, text });
    if (!r.ok) return toast(msg(r.error) + " 쓴 글은 그대로 있어요.");
    delete f.dataset.id; f.t.value = ""; ls.del("draft:" + k); toast("묵상을 올렸어요.");
    if (postsKey === k) { posts = posts.filter(x => x.id !== r.post.id).concat(r.post); drawPosts(false); }
  },
  async edit(f) {
    const r = await api("post", { id: f.dataset.id, key: (posts.find(x => x.id === f.dataset.id) || {}).key, text: f.t.value, edit: true });
    if (!r.ok) return toast(msg(r.error));
    editing = null; swap(r.post);
  },
  async comment(f) {
    const text = f.t.value.trim(); if (!text) return;
    f.dataset.cid = f.dataset.cid || newId();
    const r = await api("comment", { id: f.dataset.id, cid: f.dataset.cid, text });
    if (!r.ok) return toast(msg(r.error));
    delete f.dataset.cid; f.t.value = ""; swap(r.post);
  },
  async admin(f) {
    const pw = $("#ap").value, r = await api("admin", { pw });
    if (!r.ok) return $(".err", f).textContent = msg(r.error);
    adminPw = pw; edit = JSON.parse(JSON.stringify(plan())); planEditor();
  },
  planadd(f) {
    const b = P.BOOKS[f.b.value - 1], a = +f.f.value, z = +f.t.value;
    if (!Number.isInteger(a) || !Number.isInteger(z) || a < 1 || z > b.count || a > z) return planEditor(`${b.name}: 1부터 ${b.count}까지 고를 수 있어요.`);
    edit.items.push([b.no, a, z]); planEditor();
  }
};
document.addEventListener("click", e => { const b = e.target.closest("[data-do]"); if (b && !b.disabled) DO[b.dataset.do](b); });
document.addEventListener("keydown", e => {
  if (e.target.matches && e.target.matches(".v") && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); DO.pick(e.target); }
  if (e.key === "Escape" && sel.size) DO.unpick();
});
document.addEventListener("submit", async e => {
  const f = e.target.closest("[data-form]"); if (!f) return;
  e.preventDefault();
  const b = f.querySelector("button:not([type=button])"); if (b.disabled) return;
  b.disabled = true;
  try { await FORM[f.dataset.form](f); } finally { b.disabled = false; }
});
document.addEventListener("change", e => {
  const t = e.target, c = t.dataset.change;
  if (c === "share") setShare(t.checked);
  if (c === "start" && t.value) { edit.start = t.value; planEditor(); }
  if (c === "addbook") { t.form.f.value = 1; t.form.t.value = P.BOOKS[t.value - 1].count; }
});
document.addEventListener("input", e => { const f = e.target.closest("[data-form=post]"); if (f) e.target.value ? ls.set("draft:" + f.dataset.k, e.target.value) : ls.del("draft:" + f.dataset.k); });
addEventListener("hashchange", () => { editing = null; openCmt.clear(); if ($("#dlg").open) close(); render(); if (S) refresh(); });
let shownDay = P.today();
document.addEventListener("visibilitychange", () => {
  if (document.hidden || !S) return;
  if (shownDay !== P.today()) { shownDay = P.today(); weekOf = null; if (!busy()) render(); } // 밤새 켜 두었으면 오늘 본문으로
  refresh();
});

document.documentElement.style.setProperty("--fs", ls.get("fs", 19) + "px");
render();
if (S) refresh();
})();
