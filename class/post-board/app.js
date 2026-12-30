(() => {
"use strict";
const NAME = "광장게시판"; // 앱 이름. 바꾸면 index.html 의 <title>도 함께
const API = window.API_URL || "", DEMO = !API;
// 메모지 색 코드. 실제 색은 배색(palettes.js)의 memo 가 같은 순서로 정함
const COLORS = ["yellow", "orange", "pink", "red", "green", "mint", "blue", "purple", "white", "gray"].map(c => [c]);
// 무늬: [코드, 이름, 색종이 재질에서 메모지를 붙이는 방법]
const PATTERNS = [["plain", "무늬 없음", "pin"], ["grid", "모눈", "tape"], ["dots", "점무늬", "pin"], ["stripe", "빗금", "tape"], ["sea", "물결", "tape"], ["meadow", "꽃", "pin"], ["night", "별", "tape"],
  ["sky", "구름", "pin"], ["sunset", "그러데이션", "tape"], ["chalk", "칠판", "magnet"], ["cork", "코르크", "pin"], ["wood", "나뭇결", "pin"], ["hanji", "한지결", "tape"]];
// 판의 꾸미기는 "무늬.배색.재질" 한 줄로 저장 (예: plain.sea.drop)
const DEFAULT_LOOK = "plain.sea.drop";
function look(s) {
  const [t, p, k] = String(s || "").split("."), d = DEFAULT_LOOK.split(".");
  return { pat: PATTERNS.find(x => x[0] === t) || PATTERNS[0], pal: PALETTES[p] ? p : d[1], skin: SKINS.some(x => x[0] === k) ? k : d[2] };
}
let pal = DEFAULT_LOOK.split(".")[1];
const colorsOf = p => COLORS.map((x, i) => [x[0], `${i + 1}번 색`, PALETTES[p].memo[i]]);
const hex = (c, p = pal) => (colorsOf(p).find(x => x[0] === c) || colorsOf(p)[0])[2];
function wear(s) { const l = look(s); pal = l.pal; document.body.dataset.pal = l.pal; document.body.dataset.skin = l.skin; return l; }
const ERR = { forbidden: "비밀번호가 맞지 않거나 권한이 없어요.", nopassword: "Apps Script의 스크립트 속성에 TEACHER_PASSWORD를 먼저 넣어 주세요.", noboard: "판을 찾을 수 없어요. 주소를 다시 확인해 주세요.",
  full: "이 판이 가득 찼어요.", gone: "답글을 달려던 글이 지워졌어요.", empty: "빈칸을 채워 주세요.", photo: "사진을 올릴 수 없어요. 다른 사진으로 해 보세요.", storage: "이 기기의 저장 공간이 가득 찼어요. 체험 모드에서는 사진을 많이 저장할 수 없어요." };

/* ---------- 도구 ---------- */
const $ = id => document.getElementById(id);
const app = $("app"), dlg = $("dlg");
// 글자는 언제나 텍스트로만 넣는다 (innerHTML 로 넣지 않음)
function h(tag, props, ...kids) {
  const [t, ...cls] = tag.split("."), el = document.createElement(t);
  if (cls.length) el.className = cls.join(" ");
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "style") el.style.cssText = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  el.append(...kids.flat(Infinity).filter(x => x != null && x !== false));
  return el;
}
const store = {
  get(s, k) { try { return s.getItem("postboard." + k) || ""; } catch (e) { return ""; } },
  set(s, k, v) { try { s.setItem("postboard." + k, v); } catch (e) {} },
};
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), x => "abcdefghjkmnpqrstuvwxyz23456789"[x % 31]).join("");
let toastT;
function toast(s) { $("toast").textContent = s; $("toast").classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => $("toast").classList.remove("on"), 2600); }
function ago(t) {
  const m = Math.floor((Date.now() - t) / 60000);
  if (m < 1) return "방금";
  if (m < 60) return m + "분 전";
  if (m < 1440) return Math.floor(m / 60) + "시간 전";
  const d = new Date(t); return `${d.getMonth() + 1}월 ${d.getDate()}일`;
}

// 한 반이 한꺼번에 쓰면 구글이 가끔 거절하므로 조금씩 쉬었다 다시 보냄 (글 id가 같아 두 번 저장되지 않음)
async function call(body) {
  let r;
  const early = window.early; window.early = null;
  if (early && body.action === "load" && early.id === body.board && early.rev === body.rev) r = await early.res;
  if (r && r.error !== "server") {}
  else if (DEMO) r = await window.demoApi(body);
  else for (let i = 0; ; i++) {
    try {
      const res = await fetch(API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(body), signal: AbortSignal.timeout ? AbortSignal.timeout(70000) : undefined });
      r = await res.json();
      if (r.error !== "server") break;
    } catch (e) { r = null; }
    if (i >= 3) break;
    await new Promise(f => setTimeout(f, 800 * 2 ** i + Math.random() * 800));
  }
  if (!r) throw Object.assign(new Error("연결이 되지 않아요. 잠시 뒤 다시 해 보세요."), { code: "network" });
  if (!r.ok) throw Object.assign(new Error(ERR[r.error] || "문제가 생겼어요. 잠시 뒤 다시 해 보세요."), { code: r.error });
  return r;
}
let pw = DEMO ? "demo" : store.get(sessionStorage, "pw");
const mine = () => { try { return JSON.parse(store.get(localStorage, "mine") || "{}"); } catch (e) { return {}; } };

function openDlg(content, wide) { dlg.className = wide ? "wide" : ""; dlg.replaceChildren(content); if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; }
const closeDlg = () => dlg.close();
// 폼 창: 보내는 동안 단추를 잠그고, 실패하면 쓴 내용을 그대로 둔 채 이유를 보여 줌
function formDlg(title, fields, okText, submit) {
  const err = h("p.err", { role: "alert", hidden: true }), ok = h("button.btn.main", { type: "submit" }, okText);
  let busy = false;
  const form = h("form.box", { onsubmit: async e => {
    e.preventDefault();
    if (busy) return;
    busy = ok.disabled = true; ok.textContent = "보내는 중…"; err.hidden = true;
    try { await submit(form); }
    catch (x) { err.textContent = x.message; err.hidden = false; }
    busy = ok.disabled = false; ok.textContent = okText;
  } }, h("h2", {}, title), fields, err, h("div.end", {}, h("button.btn", { type: "button", onclick: closeDlg }, "취소"), ok));
  openDlg(form);
  return form;
}
function ask(title, text, okText, fn) {
  const form = formDlg(title, h("p", {}, text), okText, async () => { await fn(); closeDlg(); });
  form.querySelector("[type=submit]").className = "btn danger";
}
const field = (label, input) => h("label", {}, label, input);
const radios = (cls, legend, name, list, picked, face) => h("fieldset", {}, h("legend", {}, legend), h("div." + cls, {},
  list.map(x => h("label", { title: x[1] }, h("input", { type: "radio", name, value: x[0], checked: x[0] === picked, "aria-label": x[1] }), face(x)))));

/* ---------- 선생님 첫 화면 ---------- */
let boards = [], groupBy = "klass", fKlass = "", fAct = "";
async function home(changed) {
  document.title = NAME; wear(store.get(localStorage, "home"));
  if (!pw) return gate();
  const before = changed === true || !boards.length ? "" : JSON.stringify(boards);
  before ? drawHome() : app.replaceChildren(h("p.empty", {}, "판을 불러오는 중…"));
  try { boards = (await call({ action: "boards", pw })).boards; }
  catch (e) {
    if (location.hash.startsWith("#b=")) return;
    if (e.code === "forbidden" || e.code === "nopassword") { pw = ""; store.set(sessionStorage, "pw", ""); boards = []; return gate(e.message); }
    if (before) return toast("판 목록을 새로 받지 못했어요. 잠시 뒤 다시 열어 주세요.");
    return app.replaceChildren(h("div.empty", {}, h("p", {}, e.message), h("button.btn", { onclick: home }, "다시 불러오기")));
  }
  if (!location.hash.startsWith("#b=") && JSON.stringify(boards) !== before) drawHome();
}
const logo = () => h("h1.logo", {}, NAME);
function gate(msg) {
  const input = h("input", { type: "password", autocomplete: "current-password", required: true });
  app.replaceChildren(h("form.gate", { onsubmit: e => { e.preventDefault(); pw = input.value; store.set(sessionStorage, "pw", pw); home(); } },
    logo(), h("p", {}, "글을 쓰러 왔다면 선생님이 준 주소나 QR 코드로 들어오세요."),
    field("선생님 비밀번호", input), msg && h("p.err", { role: "alert" }, msg), h("button.btn.main", {}, "내 판 보기")));
}
const uniq = k => [...new Set(boards.map(b => b[k]).filter(Boolean))].sort((a, b) => a.localeCompare(b, "ko", { numeric: true }));
function drawHome() {
  const pick = (label, list, val, set) => h("select", { "aria-label": label, onchange: e => { set(e.target.value); drawHome(); } },
    h("option", { value: "" }, label + " 전체"), list.map(x => h("option", { value: x, selected: x === val }, x)));
  const shown = boards.filter(b => (!fKlass || b.klass === fKlass) && (!fAct || b.act === fAct)).sort((a, b) => b.at - a.at);
  const groups = new Map();
  for (const b of shown) { const k = b[groupBy] || ""; groups.has(k) ? groups.get(k).push(b) : groups.set(k, [b]); }
  const names = [...groups.keys()].sort((a, b) => !a - !b || a.localeCompare(b, "ko", { numeric: true }));
  const seg = (k, t) => h("button", { type: "button", "aria-pressed": String(groupBy === k), onclick: () => { groupBy = k; drawHome(); } }, t);
  app.replaceChildren(h("div.home", {},
    h("header", {}, logo(), h("div.row", {},
      boards.length > 0 && h("button.btn", { onclick: e => exportXlsx(e.target, shown, NAME + "_모음") }, shown.length === boards.length ? "모든 판 엑셀로 받기" : "고른 판 엑셀로 받기"),
      h("button.btn", { onclick: homeLook }, "첫 화면 꾸미기"),
      h("button.btn.main", { onclick: () => boardForm() }, "새 판 만들기"))),
    boards.length > 0 && h("div.row.filters", {}, h("div.seg", {}, seg("klass", "반별"), seg("act", "활동별")),
      pick("반", uniq("klass"), fKlass, v => fKlass = v), pick("활동", uniq("act"), fAct, v => fAct = v)),
    !shown.length && h("p.empty", {}, boards.length ? "여기에 맞는 판이 없어요." : "아직 판이 없어요. ‘새 판 만들기’를 눌러 시작하세요."),
    h("div.groups.by-" + groupBy, {}, names.map(n => h("section.group", {}, h("h2", {}, n || (groupBy === "klass" ? "반을 정하지 않은 판" : "활동을 정하지 않은 판")), h("div.boards", {}, groups.get(n).map(boardCard)))))));
}
function boardCard(b) {
  return h("article.bcard", {},
    h("a", { href: "#b=" + b.id }, thumb(b.theme),
      h("div.info", {}, h("h3", {}, b.title), h("small", {}, [b.klass, b.act, `글 ${b.count}개`].filter(Boolean).join(" · ")))),
    h("div.tools", {}, h("button.link", { onclick: () => share(b) }, "주소·QR"), h("button.link", { onclick: () => boardForm(b) }, "고치기"),
      h("button.link", { onclick: () => ask("판을 지울까요?", `‘${b.title}’ 판이 목록에서 사라지고 학생들도 들어올 수 없어요.`, "판 지우기", async () => { await call({ action: "editBoard", pw, id: b.id, deleted: true }); home(true); }) }, "지우기")));
}
function boardForm(b, after) {
  const lists = [["dlK", "klass"], ["dlA", "act"]].map(([id, k]) => h("datalist", { id }, uniq(k).map(x => h("option", { value: x }))));
  const ids = new Map(); // 다시 보내도 같은 판이 두 개 생기지 않게
  formDlg(b ? "판 고치기" : "새 판 만들기", [
    field("판 제목", h("input", { name: "title", required: true, maxlength: 60, value: b ? b.title : "", placeholder: "예: 우리 동네의 좋은 점" })),
    h("div.two", {}, field("반", h("input", { name: "klass", maxlength: b ? 20 : 200, list: "dlK", value: b ? b.klass : "", placeholder: b ? "" : "예: 1반, 2반, 3반" })),
      field("활동", h("input", { name: "act", maxlength: 30, list: "dlA", value: b ? b.act : "", placeholder: "예: 생각 나누기" }))),
    !b && h("p.muted", {}, "반을 쉼표로 나눠 적으면 반마다 판이 하나씩 생겨요."),
    lookPicker(b ? b.theme : store.get(localStorage, "look")), lists,
  ], b ? "저장" : "만들기", async f => {
    const v = Object.fromEntries(new FormData(f)), base = { pw, title: v.title.trim(), act: v.act.trim(), theme: `${v.pat}.${v.pal}.${v.skin}` };
    if (!base.title) throw new Error("판 제목을 적어 주세요.");
    if (b) await call({ ...base, action: "editBoard", id: b.id, klass: v.klass.trim() });
    else {
      const ks = [...new Set(v.klass.split(/[,，]/).map(s => s.trim()).filter(Boolean))];
      for (const klass of ks.length ? ks : [""]) {
        if (!ids.has(klass)) ids.set(klass, newId());
        await call({ ...base, action: "createBoard", id: ids.get(klass), klass });
      }
      toast(ks.length > 1 ? `판 ${ks.length}개를 만들었어요.` : "판을 만들었어요.");
    }
    store.set(localStorage, "look", base.theme);
    closeDlg(); after ? after() : home(true);
  });
  dlg.className = "mid";
}
function homeLook() {
  formDlg("첫 화면 꾸미기", [h("p.muted", {}, "이 기기의 판 목록 화면만 바뀌어요. 학생들이 보는 판은 판마다 ‘고치기’에서 바꿀 수 있어요."), lookPicker(store.get(localStorage, "home"), true)], "저장", async f => {
    const v = Object.fromEntries(new FormData(f));
    store.set(localStorage, "home", `plain.${v.pal}.${v.skin}`); wear(store.get(localStorage, "home")); closeDlg();
  });
  dlg.className = "mid";
}

/* ---------- 꾸미기 ---------- */
// 미리보기는 지금 화면의 재질과 섞이지 않게 따로 떨어진 상자(shadow DOM) 안에 그림
let boxCss;
function box(s, cls, ...kids) {
  if (!boxCss) {
    let t = "";
    for (const x of document.styleSheets) { try { for (const r of x.cssRules) t += r.cssText + "\n"; } catch (e) {} } // 다른 사이트의 글꼴 파일은 읽을 수 없어 건너뜀
    boxCss = new CSSStyleSheet();
    boxCss.replaceSync(t.replaceAll(":root", ":host") + ":host{display:block;line-height:1.5} .fill{height:100%;background:none} .fill > .thumb{height:100%;position:relative} .fill > .board{height:100%;min-height:0;padding:16px 18px;background-attachment:scroll;overflow:hidden;pointer-events:none} .fill .colm{grid-template-columns:minmax(0,1fr)} .fill .memo h3{white-space:nowrap} .fill .memo .txt{white-space:nowrap;overflow:hidden;text-overflow:ellipsis} .one i{left:26%;width:48%;top:12px!important;height:38px}");
  }
  const l = look(s), host = h("div", { "aria-hidden": "true" }), root = host.attachShadow({ mode: "open" });
  root.adoptedStyleSheets = [boxCss];
  root.append(h("div.fill", { "data-pal": l.pal, "data-skin": l.skin }, h(`div.${cls}.t-${l.pat[0]}.fix-${l.pat[2]}`, {}, ...kids)));
  return host;
}
const thumb = s => { const p = look(s).pal, x = box(s, "thumb", ["yellow", "red", "blue", "mint"].map((c, i) => h("i", { style: `left:${7 + i * 22.5}%;--c:${hex(c, p)}` }))); x.className = "pic"; return x; };
function lookPicker(s, noPattern) {
  const l = look(s), wrap = h("div", { style: "display:grid;gap:16px;grid-template-columns:minmax(0,1fr)" }), show = h("div.look");
  const face = (pic, name) => h("span.face", {}, pic, name);
  const group = (title, name, list, on, f) => { const g = h("fieldset", {}, h("legend", {}, title), h("div.opts", {}, list.map(x => h("label", {}, h("input", { type: "radio", name, value: x[0], checked: x[0] === on }), f(x))))); return g; };
  const skins = p => group("재질", "skin", SKINS, now().skin, x => face(box(`plain.${p}.${x[0]}`, "thumb.one", h("i", { style: "--c:" + hex("red", p) })), x[1]));
  const pats = p => group("판 무늬", "pat", PATTERNS, now().pat, x => face(h("span.pat.t-" + x[0], { style: `--wallc:${PALETTES[p].wall};--wallInk:${PALETTES[p].wallInk}` }), x[1]));
  const val = n => (wrap.querySelector(`[name=${n}]:checked`) || {}).value;
  const now = () => ({ skin: val("skin") || l.skin, pal: val("pal") || l.pal, pat: val("pat") || l.pat[0] });
  let gs = skins(l.pal), gt = noPattern ? "" : pats(l.pal);
  const gp = group("배색", "pal", Object.entries(PALETTES), l.pal, ([, p]) => face(h("span.sw", {}, [p.head, p.wall, p.memo[0], p.memo[3], p.memo[6], p.main].map(c => h("i", { style: "background:" + c }))), p.n));
  const draw = () => {
    const n = now(), m = (c, t, x) => h("article.memo", { style: "--c:" + hex(c, n.pal) }, h("h3", {}, t), h("p.txt", {}, x));
    show.replaceChildren(box(`${n.pat}.${n.pal}.${n.skin}`, "board", h("h1", { style: "font:700 22px/1.3 var(--title);margin:0 0 20px" }, "미리보기"),
      h("div.wall", {}, h("div.colm", {}, m("yellow", "찬성해요", "이유는 두 가지예요.")), h("div.colm", {}, m("red", "제 생각은요", "조금 달라요.")), innerWidth > 620 && h("div.colm", {}, m("blue", "궁금해요", "왜 그럴까요?")))));
  };
  wrap.append(show, gs, gp, gt);
  wrap.addEventListener("change", e => {
    if (e.target.name === "pal") { // 재질·무늬 조각도 고른 배색으로 다시 그림
      const s2 = skins(e.target.value); gs.replaceWith(s2); gs = s2;
      if (gt) { const t2 = pats(e.target.value); gt.replaceWith(t2); gt = t2; }
    }
    draw();
  });
  draw();
  return wrap;
}
function share(b) {
  const url = location.href.split("#")[0] + "#b=" + b.id;
  const q = qrcode(0, "M"); q.addData(url); q.make();
  const box = h("div.qr"); box.innerHTML = q.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
  openDlg(h("div.box", {}, h("h2", {}, [b.title, b.klass].filter(Boolean).join(" · ")), DEMO && h("p.err", {}, "체험 모드라서 다른 기기에서는 이 판이 열리지 않아요."), box,
    field("판 주소", h("input", { readonly: true, value: url, onfocus: e => e.target.select() })),
    h("div.end", {}, h("button.btn", { onclick: closeDlg }, "닫기"), h("button.btn.main", { onclick: async () => { try { await navigator.clipboard.writeText(url); toast("주소를 복사했어요."); } catch (e) { dlg.querySelector("input").select(); } } }, "주소 복사"))));
}
async function exportXlsx(btn, list, name) {
  const old = btn.textContent; btn.disabled = true; btn.textContent = "엑셀 만드는 중…";
  try {
    const all = await call({ action: "all", pw }), ids = new Set(list.map(b => b.id));
    const bytes = XlsxExport.build(all.boards.filter(b => ids.has(b.id)), all.posts);
    const d = new Date(), url = URL.createObjectURL(new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    const a = h("a", { href: url, download: `${name.replace(/[\\/:*?"<>|]/g, " ").trim()}_${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}.xlsx` });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000);
    toast("닉네임과 내용 순으로 정렬한 엑셀을 받았어요.");
  } catch (e) { toast(e.message); }
  btn.disabled = false; btn.textContent = old;
}

/* ---------- 판 화면 ---------- */
let cur = null; // { id, rev, board, posts }
let order = store.get(localStorage, "order") || "new", timer = 0;
const photoCache = new Map(); // 글 id → data URL
const photoKeep = new Set();  // 지금 받는 중인 사진

// 보낼 글: 누르면 판에 바로 보여 주고 저장은 뒤에서 한다.
// state: wait(저장 중) → sent(저장됨, 서버 목록에 나타날 때까지 보관) 또는 fail(다시 보내기)
let outbox = [];
const unsaved = () => outbox.some(o => o.state !== "sent");
const shown = () => { const got = new Set(cur.posts.map(p => p.id)); return [...cur.posts, ...outbox.filter(o => o.board === cur.id && !got.has(o.id))]; };
const looks = () => JSON.stringify([cur.loaded, cur.board, shown().map(({ body, ...p }) => p)]); // 화면에 보일 내용. 마지막으로 그린 것과 다를 때만 다시 그림
const redraw = o => { if (cur && cur.board && cur.id === o.board) drawBoard(); };
async function send(o) {
  o.state = "wait"; redraw(o);
  try { await call({ action: "add", ...o.body }); o.state = "sent"; }
  catch (e) { o.state = "fail"; o.why = e.message; }
  if (!outbox.includes(o)) return; // 기다리는 사이 서버 목록에서 이미 확인됨
  if (o.state === "fail") toast(`‘${o.title || o.text.slice(0, 12) || "사진"}’을 저장하지 못했어요. 판에서 다시 보내 주세요.`);
  redraw(o);
}
addEventListener("beforeunload", e => { if (unsaved()) { e.preventDefault(); e.returnValue = ""; } });

// 연 적 있는 판은 지난 내용을 먼저 보여 줌 (이 기기에 최근 6개만, 사진은 빼고)
const seen = {
  get: id => { try { return DEMO ? null : JSON.parse(store.get(localStorage, "b." + id) || "null"); } catch (e) { return null; } },
  put(me) {
    if (DEMO) return;
    let list; try { list = JSON.parse(store.get(localStorage, "seen") || "[]"); } catch (e) { list = []; }
    list = [me.id, ...list.filter(x => x !== me.id)];
    list.splice(6).forEach(seen.drop);
    store.set(localStorage, "seen", JSON.stringify(list));
    seen.drop(me.id); store.set(localStorage, "b." + me.id, JSON.stringify({ rev: me.rev, board: me.board, posts: me.posts }));
  },
  drop(id) { try { localStorage.removeItem("postboard.b." + id); } catch (e) {} },
};
async function openBoard(id) {
  const me = cur = { id, rev: "", board: null, posts: [], sig: "", asked: 0, got: 0, loaded: false };
  const old = seen.get(id), known = boards.find(b => b.id === id);
  if (old) Object.assign(me, old, { loaded: true });
  else if (known) me.board = known;
  if (me.board) { drawBoard(); return refresh(me); }
  app.replaceChildren(h("p.empty", {}, "판을 불러오는 중…"));
  await refresh(me);
}
async function refresh(me = cur) {
  clearTimeout(timer);
  if (!me || me !== cur) return;
  if (!document.hidden || !me.loaded) {
    const turn = ++me.asked, sent = outbox.filter(o => o.state === "sent");
    try {
      const r = await call({ action: "load", board: me.id, rev: me.rev });
      if (me !== cur || turn < me.got) return; // 늦게 온 옛 응답은 버림
      me.got = turn;
      if (!r.same) {
        const ids = new Set(r.posts.map(p => p.id));
        outbox = outbox.filter(o => o.board !== me.id || !(ids.has(o.id) || sent.includes(o)));
        Object.assign(me, { rev: r.rev, board: r.board, posts: r.posts, loaded: true });
        seen.put(me); boards = boards.map(b => b.id === me.id ? { ...b, ...r.board } : b);
        if (looks() !== me.sig) drawBoard();
      }
    } catch (e) {
      if (me !== cur) return;
      if (!me.loaded || e.code === "noboard") {
        me.board = null; me.loaded = false; if (e.code === "noboard") seen.drop(me.id);
        app.replaceChildren(h("div.empty", {}, h("p", {}, e.message), h("button.btn", { onclick: () => openBoard(me.id) }, "다시 불러오기")));
        return;
      }
    }
  }
  clearTimeout(timer);
  timer = setTimeout(() => refresh(me), DEMO ? 60000 : 8000 + Math.random() * 3000);
}
document.addEventListener("visibilitychange", () => { if (!document.hidden && cur && cur.board) refresh(); });

// 이레버스의 반 문으로 들어온 창이면 닫고 원래 창으로 돌아가고, 아니면 이레버스 광장을 연다
const CITY = "../ereverse-city/?go=plaza";
function toCity(e) {
  let from = null; try { from = window.opener && !window.opener.closed && window.opener; } catch (x) {}
  if (!from) return;
  e.preventDefault();
  from.focus(); window.close();
  setTimeout(() => { location.href = CITY; }, 400); // 창이 닫히지 않는 기기
}
function drawBoard() {
  cur.sig = looks();
  const { board: b } = cur, posts = cur.view = shown(), l = wear(b.theme);
  document.title = b.title + " · " + NAME;
  const tops = posts.filter(p => !p.parent).sort((x, y) => order === "new" ? y.at - x.at : x.at - y.at);
  const seg = (k, s) => h("button", { type: "button", "aria-pressed": String(order === k), onclick: () => { order = k; store.set(localStorage, "order", k); drawBoard(); } }, s);
  const wall = h("div.wall");
  const y = scrollY;
  app.replaceChildren(h(`div.board.t-${l.pat[0]}.fix-${l.pat[2]}`, {},
    h("div.top", {}, h("div", {}, h("h1", {}, b.title), h("p", {}, [b.klass, b.act, cur.loaded && `글 ${tops.length}개`].filter(Boolean).join(" · "))),
      h("div.row", {}, (window.EREVERSE_BOARDS || []).includes(cur.id) && h("a.btn", { href: CITY, onclick: toCity }, "← 이레버스로"), h("div.seg", {}, seg("new", "최신순"), seg("old", "오래된순")),
        pw && [h("button.btn", { onclick: () => share(b) }, "주소·QR"), h("button.btn", { onclick: () => boardForm(b, () => { cur.rev = ""; refresh(); }) }, "디자인·제목"),
          h("button.btn", { onclick: e => exportXlsx(e.target, [b], [b.title, b.klass].filter(Boolean).join("_")) }, "엑셀로 받기"), h("a.btn", { href: "#" }, "판 목록")])),
    tops.length ? wall : h("p.blank", {}, cur.loaded ? "아직 붙은 글이 없어요. 첫 글을 붙여 보세요." : "글을 불러오는 중…"),
    h("button.btn.main.fab", { onclick: () => postForm() }, "글 붙이기")));
  layout(wall, tops);
  scrollTo(0, y);
}
// 가장 짧은 줄에 차례로 붙여서 시간 순서가 위에서 아래로 이어지게 함
function layout(wall, tops) {
  if (!tops.length) return;
  const n = Math.max(1, Math.floor((wall.clientWidth + 18) / 268)), cols = Array.from({ length: n }, () => h("div.colm"));
  wall.dataset.n = n; wall.append(...cols);
  const eye = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { eye.unobserve(e.target); needPhoto(e.target.dataset.id); } }, { rootMargin: "300px" });
  const own = mine(), heights = cols.map(() => 0);
  for (const p of tops) {
    const i = heights.indexOf(Math.min(...heights)), el = memo(p, own);
    cols[i].append(el); heights[i] += el.offsetHeight + 22;
    el.querySelectorAll(".photo").forEach(x => { if (!setPhoto(x)) eye.observe(x); });
  }
}
function memo(p, own) {
  const replies = cur.view.filter(r => r.parent === p.id).sort((a, b) => a.at - b.at);
  const del = x => (pw || own[x.id]) && h("button.link", { "aria-label": `${x.name}의 ${x.parent ? "답글" : "글"} 지우기`, onclick: () => ask(x.parent ? "답글을 지울까요?" : "글을 지울까요?",
    x.parent || !replies.length ? "지우면 되돌릴 수 없어요." : `답글 ${replies.length}개도 함께 지워지고, 되돌릴 수 없어요.`, "지우기",
    async () => { await call({ action: "remove", board: cur.id, id: x.id, del: own[x.id], pw: own[x.id] ? "" : pw }); outbox = outbox.filter(o => o.id !== x.id && o.parent !== x.id); cur.rev = ""; await refresh(); }) }, "지우기");
  const state = o => o.state === "wait" ? h("span.state", {}, "저장 중…") : h("span.state.bad", {}, h("b", {}, o.why),
    h("button.link", { onclick: () => send(o) }, "다시 보내기"),
    h("button.link", { onclick: () => ask("보내지 못한 글을 버릴까요?", "버리면 되돌릴 수 없어요.", "버리기", () => { outbox = outbox.filter(x => x !== o); redraw(o); }) }, "버리기"));
  const pending = x => x.state && x.state !== "sent";
  return h("article.memo", { "data-post": p.id, style: "--c:" + hex(p.color) },
    h("h3", {}, p.title), h("p.by", {}, `${p.name} · ${ago(p.at)}`), photo(p), h("p.txt", {}, p.text),
    replies.length > 0 && h("div.replies", {}, replies.map(r => h("div.reply", { "data-post": r.id }, h("b", {}, r.name), h("time", {}, ago(r.at)), pending(r) ? state(r) : del(r), photo(r), h("p.txt", {}, r.text)))),
    h("div.acts", {}, pending(p) ? state(p) : [h("button.link", { onclick: () => postForm(p) }, "답글 달기"), del(p)]));
}
const photo = p => p.ratio > 0 && h("button.photo", { type: "button", "data-id": p.id, "aria-label": `${p.name}의 사진 크게 보기`, style: `aspect-ratio:${Number(p.ratio)}`, onclick: () => {
  const src = photoCache.get(p.id); if (!src) return needPhoto(p.id);
  openDlg(h("div.box", {}, h("img.big", { src, alt: `${p.name}의 사진` }), h("div.end", {}, h("button.btn", { onclick: closeDlg }, "닫기"))), true);
} });
function setPhoto(el) {
  const src = photoCache.get(el.dataset.id);
  if (src) el.replaceChildren(h("img", { src, alt: "" }));
  return !!src;
}
let queue = [], qT = 0;
function needPhoto(id) {
  if (photoCache.has(id) || photoKeep.has(id)) return;
  photoKeep.add(id); queue.push(id);
  clearTimeout(qT); qT = setTimeout(pump, 60);
}
let pumping = false;
async function pump() {
  if (pumping) return;
  pumping = true;
  while (queue.length && cur) {
    const ids = queue.splice(0, 4);
    try {
      const { photos } = await call({ action: "photos", board: cur.id, ids });
      for (const id of ids) if (/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(photos[id] || "")) photoCache.set(id, photos[id]);
    } catch (e) {}
    ids.forEach(id => photoKeep.delete(id));
    document.querySelectorAll(".photo").forEach(el => { if (ids.includes(el.dataset.id) && !setPhoto(el)) el.textContent = "사진을 못 불러왔어요. 눌러서 다시 받기"; });
  }
  pumping = false;
}

/* ---------- 글 쓰기 ---------- */
// 긴 쪽 1000px JPEG로 줄임. 다시 그리면서 사진 속 위치 정보(EXIF)도 사라짐
async function shrink(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url;
    try { await img.decode(); } catch (e) { throw new Error("이 사진은 열 수 없어요. JPG나 PNG 사진으로 골라 주세요."); }
    const s = Math.min(1, 1000 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(img.naturalWidth * s)); c.height = Math.max(1, Math.round(img.naturalHeight * s));
    const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
    return { photo: c.toDataURL("image/jpeg", .72), ratio: Math.round(Math.min(4, Math.max(.25, c.width / c.height)) * 1000) / 1000 };
  } finally { URL.revokeObjectURL(url); }
}
function postForm(parent) {
  const me = cur, id = newId(), del = newId();
  let pic = null, work = null;
  const file = h("input", { type: "file", accept: "image/*" }), prev = h("img.preview", { alt: "고른 사진", hidden: true }), drop = h("button.link", { type: "button", hidden: true, style: "justify-self:start", onclick: () => { file.value = ""; pic = work = null; prev.hidden = drop.hidden = true; } }, "사진 빼기");
  file.addEventListener("change", () => {
    const f = file.files[0]; if (!f) return;
    pic = null; prev.hidden = drop.hidden = true;
    const w = work = shrink(f);
    w.then(r => { if (w === work) { pic = r; prev.src = r.photo; prev.hidden = drop.hidden = false; } }, e => { if (w === work) { work = null; file.value = ""; toast(e.message); } });
  });
  const form = formDlg(parent ? `‘${parent.title}’에 답글 달기` : "글 붙이기", [
    field("닉네임", h("input", { name: "name", required: true, maxlength: 20, autocomplete: "off", value: store.get(localStorage, "nick") || store.get(sessionStorage, "name") })),
    !parent && field("제목", h("input", { name: "title", required: true, maxlength: 60, autocomplete: "off" })),
    field("내용", h("textarea", { name: "text", maxlength: 1000 })),
    field("사진 (없어도 돼요)", file), prev, drop,
    !parent && radios("colors", "메모지 색", "color", colorsOf(pal), store.get(sessionStorage, "color") || "yellow", x => h("span", { style: "--c:" + x[2] })),
  ], parent ? "답글 달기" : "붙이기", async f => {
    if (work) await work;
    const v = Object.fromEntries(new FormData(f)), name = v.name.trim(), title = (v.title || "").trim(), text = v.text.trim();
    if (!name) throw new Error("닉네임을 적어 주세요.");
    if (!parent && !title) throw new Error("제목을 적어 주세요.");
    if (!text && !pic) throw new Error("내용을 적거나 사진을 골라 주세요.");
    const body = { board: me.id, id, del, parent: parent ? parent.id : "", name, title, text, color: v.color || "white", photo: pic ? pic.photo : "", ratio: pic ? pic.ratio : 0 };
    store.set(sessionStorage, "name", name); if (v.color) store.set(sessionStorage, "color", v.color);
    store.set(localStorage, "mine", JSON.stringify({ ...mine(), [id]: del }));
    if (pic) photoCache.set(id, pic.photo);
    closeDlg();
    // 기기 시계가 늦어도 새 글은 언제나 가장 최근 글로
    const o = { board: me.id, id, parent: body.parent, name, title, text, color: body.color, ratio: body.ratio, at: Math.max(Date.now(), ...me.posts.map(p => p.at + 1)), body };
    outbox.push(o); send(o);
    const el = document.querySelector(`[data-post="${id}"]`); if (el) el.scrollIntoView({ block: "nearest" });
  });
  if (form.querySelector("[name=name]").value) form.querySelector(parent ? "textarea" : "[name=title]").focus();
}

/* ---------- 시작 ---------- */
let rT;
addEventListener("resize", () => { clearTimeout(rT); rT = setTimeout(() => {
  const w = document.querySelector(".wall"); if (cur && cur.board && w && w.dataset.n && Number(w.dataset.n) !== Math.max(1, Math.floor((w.clientWidth + 18) / 268))) drawBoard();
}, 150); });
function route() {
  clearTimeout(timer); cur = null; if (dlg.open) dlg.close();
  const m = /^#b=([a-z0-9]+)$/.exec(location.hash);
  scrollTo(0, 0);
  m ? openBoard(m[1]) : home();
}
addEventListener("hashchange", route);
$("demoBar").hidden = !DEMO;
route();
})();
