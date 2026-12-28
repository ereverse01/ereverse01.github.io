/* eReverse 아바타 꾸미기 화면 (window.EreverseWardrobe). 모양은 wardrobe.css, 그림은 interior.js 의 hero·turns·item.
   화면이 다시 그려져도 이 상자(host)는 그대로 옮겨 붙여서 옆으로 넘긴 자리가 유지된다. */
window.EreverseWardrobe = (() => {
"use strict";
const AV = () => EreverseCore.AV;
/* 얼굴 표정 6종: [이름, 눈, 입] */
const FACES = [["미소", 0, 0], ["윙크", 4, 0], ["눈웃음", 2, 1], ["무표정", 0, 3], ["놀람", 7, 2], ["화남", 8, 6]];
const CLOTH = ["top", "bottom", "shoes", "colorB"], OFF = ["hat", "acc", "bag", "held", "pet", "outfit"];
/* 칸 그림이 무엇에 따라 달라지는지. 여기 없는 것이 바뀌면 다시 그리지 않는다 */
const DEP = { top: ["color"], bottom: ["colorB"], shoes: ["color"], bag: ["color"], hat: ["color"], held: ["color"], pet: [], acc: ["color"], hair: ["hairC", "skin"], eyes: ["hair", "hairC", "skin"], mouth: ["hair", "hairC", "skin"], face: ["hair", "hairC", "skin"], outfit: ["color", "hair", "hairC", "skin"] };
const FACEY = (p, i) => (p === "acc" && (i === 4 || i === 7)) || (p === "held" && i === 12);
const range = (p, from) => AV()[p].map((v, i) => [p, i]).slice(from || 0);
/* 안경·야구모자·헤드폰·비니를 앞에, 나머지는 뒤에 */
const accs = () => { const h = [["acc", 1], ["hat", 1], ["hat", 5], ["hat", 2]], has = q => h.some(f => f[0] === q[0] && f[1] === q[1]); return h.concat(range("hat", 1).concat(range("acc", 1)).filter(q => !has(q))); };
const pics = new Map();
let host = null, o = null, jobs = [], busy = 0, big = 0, io = null, sig = "";

const put = (k, p, i) => { const t = Object.assign({}, k); if (p === "face") { t.eyes = FACES[i][1]; t.mouth = FACES[i][2]; return t; } t[p] = OFF.includes(p) && k[p] === i ? 0 : i; if (CLOTH.includes(p)) t.outfit = 0; return t; };
const isOn = (k, p, i) => p === "face" ? k.eyes === FACES[i][1] && k.mouth === FACES[i][2] : k[p] === i && !(k.outfit && CLOTH.includes(p));
const nameOf = (p, i) => p === "face" ? FACES[i][0] : AV()[p][i].n || AV()[p][i];
const keyOf = (k, p, i) => [p, i].concat((FACEY(p, i) ? DEP.face : DEP[p]).map(d => k[d])).join();

const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const cell = q => { const v = q[0] === "face" ? 0 : AV()[q[0]][q[1]], ok = !v || o.has(v), n = esc(nameOf(q[0], q[1])); return '<button type="button" class="wd-c" data-wp="' + q[0] + '" data-wi="' + q[1] + '" title="' + n + '" aria-label="' + n + (ok ? "" : " (선생님께 선물로 받아요)") + '"' + (ok ? "" : " disabled") + '><img alt="">' + (ok ? "" : "<i>🔒</i>") + "</button>"; };
const dot = p => (c, i) => '<button type="button" class="wd-d" data-wp="' + p + '" data-wi="' + i + '" style="background:' + c + '" aria-label="' + (i + 1) + '번 색"></button>';
const dots = (p, n) => '<div class="wd-dots" role="group" aria-label="' + n + '">' + AV()[p].map(dot(p)).join("") + "</div>";
const sec = (title, cls, inner, extra) => '<section class="wd-s ' + cls + '"><div class="wd-h"><h3>' + title + "</h3>" + (extra || "") + '</div><div class="wd-p">' + inner + "</div></section>";
const line = l => '<div class="wd-scroll">' + l.map(cell).join("") + "</div>";
const row = (...a) => '<div class="wd-row">' + a.join("") + "</div>";

function build() {
  host.innerHTML = '<div class="wd-l"><img class="wd-hero" alt="내 아바타"><div class="wd-act"><button type="button" class="wd-b" data-act="av-rand">아무거나</button><button type="button" class="wd-b go" data-act="av-save">저장</button></div><p class="wd-hint">고른 것을 한 번 더 누르면 벗어요.</p></div>' +
    '<div class="wd-r"><div class="wd-turn">' + ["앞", "옆", "뒤", "비스듬한"].map(n => '<div><img alt="' + n + ' 모습"></div>').join("") + "</div>" +
    row(sec("헤어 스타일", "fc", line(range("hair", 1).concat([["hair", 0]]))), sec("헤어 컬러", "w0 col", '<div class="wd-cs" role="group" aria-label="머리 색">' + AV().hairC.map(dot("hairC")).join("") + "</div>"), sec("얼굴 표정", "w0 ex fc", '<div class="wd-g">' + FACES.map((f, i) => cell(["face", i])).join("") + "</div>")) +
    row(sec("상의", "", line(range("top")), dots("color", "상의 색"))) + row(sec("하의", "", line(range("bottom")), dots("colorB", "하의 색"))) +
    row(sec("신발", "sm", line(range("shoes"))), sec("액세서리", "sm", line(accs())), sec("꾸미기 아이템", "sm", line(range("bag", 1)))) +
    row(sec("코스튬", "tall", line(range("outfit", 1)))) + row(sec("손에 든 것", "sm", line(range("held", 1))), sec("반려동물", "sm", line(range("pet", 1)))) +
    row(sec("눈", "fc sm", line(range("eyes"))), sec("입", "fc sm", line(range("mouth")))) + row(sec("피부색", "w0", '<div class="wd-dots">' + AV().skin.map(dot("skin")).join("") + "</div>")) + "</div>";
  if (io) io.disconnect();
  io = new IntersectionObserver(l => { l.forEach(e => { e.target._see = e.isIntersecting; if (e.isIntersecting) want(e.target); }); pump(); }, { rootMargin: "120px" });
  cells().forEach(b => io.observe(b));
}
const cells = () => [...host.querySelectorAll(".wd-c")];
const at = b => [b.dataset.wp, +b.dataset.wi];
/* 보이는 칸만, 한 번에 하나씩 그린다 */
function want(b) { const [p, i] = at(b), key = keyOf(o.look, p, i); if (b._key === key) return; const p0 = pics.get(key); if (p0) { b._key = key; b.firstChild.src = p0; } else if (!jobs.includes(b)) jobs.push(b); }
function pump() { if (busy || big || !jobs.length) return; busy = setTimeout(() => { busy = 0; const b = jobs.shift(); if (b && b._see && host.isConnected) { const [p, i] = at(b), key = keyOf(o.look, p, i); if (!pics.has(key)) { if (pics.size > 500) [...pics.keys()].slice(0, 200).forEach(k => pics.delete(k)); const k = Object.assign({}, EreverseAvatar.DEF, o.look, p === "face" ? { eyes: FACES[i][1], mouth: FACES[i][2] } : { [p]: i }); pics.set(key, EreverseRoom.item(p, k)); } b._key = key; b.firstChild.src = pics.get(key); } pump(); }, 0); }
/* 큰 모습은 바로 보여 주고, 손을 멈추면 네 방향과 고운 빛으로 다시 그린다 */
function paint() {
  clearTimeout(big); const k = o.look, H = host.querySelector(".wd-hero"), T = [...host.querySelectorAll(".wd-turn img")], later = (f, ms) => { big = setTimeout(() => { if (host.isConnected) f(); else sig = ""; }, ms); };
  H.src = EreverseRoom.hero(k, 1, 400, 900);
  later(() => { EreverseRoom.turns(k, 1, 300, 520).forEach((s, i) => { T[i].src = s; }); later(() => { H.src = EreverseRoom.hero(k, 8, 580, 1300); later(() => { EreverseRoom.turns(k, 5, 400, 694).forEach((s, i) => { T[i].src = s; }); big = 0; pump(); }, 60); }, 260); }, 30);
}
function marks() { host.querySelectorAll("[data-wp]").forEach(b => { const on = isOn(o.look, b.dataset.wp, +b.dataset.wi); b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); }); const s = host.querySelector("[data-act=av-save]"), d = JSON.stringify(o.look) !== JSON.stringify(o.saved); s.disabled = !d; s.textContent = d ? "이 모습으로 저장" : "저장됨"; }
function update() { marks(); cells().forEach(b => { if (b._see) want(b); }); const s = JSON.stringify(o.look); if (s !== sig) { sig = s; paint(); } pump(); }

/* slot 에 붙인다. opt: { look, saved, has(아이템), onChange(새 look) } */
function sync(slot, opt) {
  const locks = JSON.stringify(Object.keys(AV()).map(p => AV()[p].map(v => opt.has(v)))); o = opt;
  if (!host) { host = document.createElement("div"); host.className = "wd"; host.addEventListener("click", e => { const b = e.target.closest("[data-wp]"); if (!b || b.disabled) return; o.look = put(o.look, b.dataset.wp, +b.dataset.wi); o.onChange(o.look); update(); }); host.addEventListener("scroll", e => { e.target._x = e.target.scrollLeft; }, true); }
  if (host._locks !== locks) { host._locks = locks; sig = ""; build(); }
  if (host.parentNode !== slot) { slot.appendChild(host); host.querySelectorAll(".wd-scroll,.wd-cs,.wd-dots").forEach(e => { if (e._x) e.scrollLeft = e._x; }); }
  update(); host._h = host.offsetHeight;
}
/* height: 화면을 다시 그리는 동안 자리를 잡아 두어 보던 곳이 맨 위로 튀지 않게 한다 */
return { sync, FACES, height: () => (host && host.offsetHeight) || (host && host._h) || 0 };
})();
