// 선생님이 배포한 Apps Script 웹 앱 주소 (apps-script.gs). 비어 있으면 이 기기에만 저장된다.
const API_URL = 'https://script.google.com/macros/s/AKfycbysNezCjYUZpQjQ0abHKny-Q5LMEkwC5GCNvBytDjBgHXWOUSiKLPAwumwOsu2-KKyT/exec';
// 학생 본인 드라이브에 단어장 시트를 만들어 주는 Apps Script. 영어 독해 멘토링 앱과 같은 것을 함께 쓴다 (english-mentoring 저장소의 sheet-gas/)
const MY_SHEETS_URL = 'https://script.google.com/macros/s/AKfycbxVZEZL1ZmusCHYcnYSr2pokEBojj-5z2NGjSa3uFeJkqITZ_Y0p5ohob71kxI-mqhWCw/exec';
// 이레버스 (보상 코드를 쓰는 곳)
const CITY_URL = '../ereverse-city/';
// 이레버스 서버: 닉네임이 있는지 물어보기만 한다 (ereverse-city/index.html의 REAL_URL과 같은 주소)
const CITY_API = 'https://script.google.com/macros/s/AKfycbx-oiYmaQMlADccKrnf_vJxAhl88SJoE9r2zrj5qBHD57NH-uhR-0WfckdabnlHOExngA/exec';

const C = Core, app = document.getElementById('app');
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (s) => app.querySelector(s);
const on = (s, f, ev = 'click') => { const e = $(s); if (e) e.addEventListener(ev, f); };
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('vchk.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('vchk.' + k, JSON.stringify(v)); return true; } catch { return false; } },
};
const LABEL = { known: '확실히 앎', guess: '찍은 것 같음', unk: '몰랐음' };

// ---------- 서버 ----------
async function send(body) {
  let j;
  try { j = await (await fetch(API_URL, { method: 'POST', body: JSON.stringify(body) })).json(); } // text/plain이라 CORS 문제가 없다
  catch { throw new Error('인터넷 연결을 확인해 주세요.'); }
  if (!j.ok) throw new Error(j.error || '저장하지 못했어요.');
  return j;
}
async function loadSets() {
  if (!API_URL) return store.get('sets', []);
  try {
    const j = await (await fetch(API_URL, { cache: 'no-store' })).json();
    if (!j.ok) throw new Error(j.error);
    store.set('cache', j.sets); return j.sets;
  } catch (e) { const c = store.get('cache'); if (c) return c; throw new Error('지문 목록을 불러오지 못했어요. 인터넷을 확인하고 새로고침해 주세요.'); }
}

// ---------- 학생 ----------
// 개인정보를 받지 않으려고 학번·이름 대신 이레버스 닉네임으로 학생을 구분한다. 서버의 '학번' 칸에는 닉네임이, '이름' 칸에는 언제나 '시민'이 들어간다.
const NAME = '시민';
const normCode = (v) => { const m = /^(\d{1,2})([A-Z0-9]{5})$/.exec(String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '')); return m ? m[1] + '-' + m[2] : ''; };
let me = store.get('me', null);
if (me && me.name !== NAME) { me = null; store.set('me', null); } // 진짜 학번·이름으로 들어왔던 예전 로그인
// 같은 기기에서 이레버스에 들어가 있으면 그 접속 코드 (닉네임을 알아내는 데만 쓴다)
function cityCode() { try { const c = JSON.parse(localStorage.getItem('ereverse-city-cred')); return c && c.role === 'student' ? normCode(c.code) : ''; } catch { return ''; } }
let cityFor = ''; // 지금 들어온 학생을 찾는 데 쓴 접속 코드
let auto = true; // [다른 학생으로 바꾸기]를 누르면 자동으로 들어가지 않는다
// 이레버스에서 받은 닉네임으로 들어간다. 접속 코드를 적어도 그 학생의 닉네임을 찾아 준다
async function enter(v) {
  const code = normCode(v), nick = String(v || '').normalize('NFC').replace(/\s/g, '').toLowerCase();
  let j;
  try { j = await (await fetch(CITY_API, { method: 'POST', body: JSON.stringify(code ? { action: 'state', code } : { action: 'state' }) })).json(); }
  catch { throw new Error('닉네임을 확인하지 못했어요. 인터넷 연결을 확인하고 다시 해 주세요.'); }
  const u = (j.students || []).find((x) => code ? x.id === j.me : x.nick.toLowerCase() === nick);
  if (!u) throw new Error('이레버스에 없는 닉네임이에요. 다시 확인해 주세요.');
  me = { sid: u.nick, name: NAME }; store.set('me', me); cityFor = code;
}
const recKey = (u) => `rec.${u.sid}|${u.name}`;
const recs = () => store.get(recKey(me), {});
function saveRec(rec) { const all = recs(); all[rec.set] = rec; if (!store.set(recKey(me), all)) alert('이 기기에 기록을 저장하지 못했어요. 저장 공간이나 비공개 창인지 확인해 주세요.'); }

let sending = Promise.resolve();
// 기록 보내기. 실패하면 dirty로 남아 다음에 다시 보낸다
function sync(rec) {
  if (!API_URL) return Promise.resolve(true);
  const u = me, copy = JSON.parse(JSON.stringify(rec)); delete copy.dirty;
  return (sending = sending.then(async () => {
    try {
      await send({ action: 'record', sid: u.sid, name: u.name, rec: copy });
      const all = store.get(recKey(u), {}), r = all[rec.set];
      if (r && r.run === copy.run && r.n === copy.n && r.phase === copy.phase) { delete r.dirty; delete rec.dirty; store.set(recKey(u), all); }
      return true;
    } catch { return false; }
  }));
}
// 다른 기기에서 한 기록을 합치고, 못 보낸 기록을 다시 보낸다
async function pull() {
  if (!API_URL || !me) return;
  try {
    const u = me, j = await send({ action: 'mine', sid: u.sid, name: u.name }), all = store.get(recKey(u), {});
    j.recs.forEach((r) => { all[r.set] = C.newer(all[r.set], r); });
    store.set(recKey(u), all);
  } catch { /* 이 기기 기록으로 계속 */ }
  Object.values(recs()).filter((r) => r.dirty).forEach(sync);
}

async function login(then) {
  const tk = token, cc = auto && cityCode();
  if (cc) {
    app.innerHTML = '<p class="mut">이레버스 닉네임으로 들어가는 중…</p>';
    try { await enter(cc); if (tk === token) then(); return; } catch { if (tk !== token) return; }
  }
  app.innerHTML = `<form class="card quiz"><h1>내 닉네임을 적어 주세요</h1><p class="mut">이레버스에서 받은 닉네임이에요. 학번과 이름은 쓰지 않아요.</p>
    <label for="cd">닉네임</label><input type="text" id="cd" maxlength="40" autocomplete="off" autocapitalize="none" spellcheck="false" required placeholder="예: 씩씩한수달">
    <p class="err" id="ce" role="alert"></p><div class="row"><button class="pri grow">시작하기</button></div></form>`;
  on('form', async (e) => {
    e.preventDefault();
    const b = $('form button'); b.disabled = true; $('#ce').textContent = '';
    try { await enter($('#cd').value); }
    catch (err) { if (tk === token) { $('#ce').textContent = err.message; b.disabled = false; $('#cd').select(); } return; }
    if (tk !== token) return;
    app.innerHTML = '<p class="mut">기록을 불러오는 중…</p>';
    await pull(); if (tk === token) then();
  }, 'submit');
}

async function home(tk) {
  if (!me) return login(route);
  app.innerHTML = '<p class="mut">지문을 불러오는 중…</p>';
  let sets;
  try { [sets] = await Promise.all([loadSets(), pull()]); } catch (e) { if (tk === token) app.innerHTML = `<div class="card err">${esc(e.message)}</div>`; return; }
  if (tk !== token) return;
  const all = recs(), n = Object.values(all).flatMap(C.book).filter((x) => !x.m).length;
  app.innerHTML = `<div class="card"><h1>${esc(me.sid)}</h1>
    <div class="row"><a class="btn" href="#book">내 단어장${n ? ` (외울 단어 ${n}개)` : ''}</a><button id="out">다른 학생으로 바꾸기</button></div></div>
    <div class="card"><h2>지문 고르기</h2><ul class="list">${sets.map((s) => {
      const r = all[s.id], st = !r ? '' : r.phase !== 'diag' ? '<span class="tag">끝냄</span>' : '<span class="tag guess">하던 중</span>';
      return `<li><span class="grow">${esc(s.title)} <span class="mut">단어 ${s.words.length}개</span></span>${st}<a class="btn ${r ? '' : 'pri'}" href="#s=${encodeURIComponent(s.id)}">${!r ? '시작' : r.phase !== 'diag' ? '결과 보기' : '이어 하기'}</a></li>`;
    }).join('') || '<li class="mut">아직 올라온 지문이 없어요.</li>'}</ul></div>`;
  on('#out', () => { auto = false; me = null; store.set('me', null); route(); });
}

async function openSet(get, tk) {
  if (!me) return login(route);
  app.innerHTML = '<p class="mut">불러오는 중…</p>';
  let set;
  try { set = await get(); if (!set) throw new Error('지문을 찾지 못했어요. 선생님께 링크를 확인해 주세요.'); await pull(); }
  catch (e) { if (tk === token) app.innerHTML = `<div class="card err">${esc(e.message)}</div>`; return; }
  if (tk !== token) return;
  const old = recs()[set.id], rec = old ? C.sync(old, set) : C.newRec(set);
  saveRec(rec);
  if (rec.phase !== 'diag') return result(set, rec); // 연습하다 나갔어도 결과부터
  if (rec.n) return quiz(set, rec);
  app.innerHTML = `<div class="card quiz"><h1>${esc(set.title)}</h1><p>한국어 뜻을 보고 알맞은 영어 단어를 고르세요. 단어 ${set.words.length}개를 ${rec.rounds > 1 ? '한두 번씩만' : '한 번씩만'} 물어봐요. 모르는 단어는 바로 내 단어장에 들어가요.</p>
    <p><b>모르면 찍지 말고 [모르겠어요]를 누르세요.</b> 점수를 매기는 게 아니라, 내가 모르는 단어를 찾아 단어장을 만드는 거예요.</p>
    <p class="mut">처음에는 맞았는지 알려 주지 않아요.</p><div class="row"><button class="pri grow" id="go">시작하기</button></div></div>`;
  on('#go', () => quiz(set, rec)); $('#go').focus();
}

let keys = null;
document.addEventListener('keydown', (e) => { if (keys && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) keys(e); });

function quiz(set, rec) {
  const tk = token;
  const step = () => {
    if (tk !== token) return;
    const q = C.next(rec, set);
    if (!q) {
      C.advance(rec); rec.dirty = 1; saveRec(rec);
      return result(set, rec);
    }
    const diag = rec.phase === 'diag', pct = Math.round(C.progress(rec, set) * 100), r = rec.words[q.w];
    app.innerHTML = `<div class="quiz"><div class="mut">${diag ? '아는 단어인지 확인' : '모르는 단어 연습'} <span style="float:right">${pct}%</span></div><div class="bar"><i style="width:${pct}%"></i></div>
      <div class="ko">${esc(q.k)}</div><div>${q.opts.map((o, i) => `<button class="opt" data-i="${i}"><span>${i + 1}</span>${esc(o)}</button>`).join('')}</div>
      <button class="idk">모르겠어요</button><div id="fb" aria-live="polite"></div></div>`;
    const btns = [...app.querySelectorAll('.opt')];
    let locked = false;
    const pick = (i) => {
      if (locked) return; locked = true;
      const choice = i < 0 ? null : q.opts[i], ok = C.answer(rec, q, choice);
      rec.dirty = 1; saveRec(rec);
      if (rec.n % 15 === 0) sync(rec);
      btns.forEach((b) => { b.disabled = true; }); $('.idk').disabled = true;
      if (diag) { if (i >= 0) btns[i].classList.add('sel'); setTimeout(step, 260); return; } // 맞았는지 알려 주면 다음 동형문제가 의미 없어진다
      btns[q.opts.indexOf(q.w)].classList.add('ok');
      if (ok) { $('#fb').innerHTML = `<p style="text-align:center">맞았어요${r.c ? (r.m ? ' · 외운 단어가 됐어요' : ` · 연속 ${r.q}/${C.GOAL}`) : ''}</p>`; setTimeout(step, 750); return; }
      if (i >= 0) btns[i].classList.add('no');
      $('.idk').remove();
      $('#fb').innerHTML = `<div class="card" style="margin-top:14px"><span class="en">${esc(q.w)}</span> ${esc(q.k)}${q.s ? `<p class="mut">${esc(q.s)}</p>` : ''}<div class="row"><button class="pri grow" id="nx">다음</button></div></div>`;
      on('#nx', step); $('#nx').focus(); $('#nx').scrollIntoView({ block: 'nearest' });
    };
    btns.forEach((b, i) => b.addEventListener('click', () => pick(i)));
    on('.idk', () => pick(-1));
    keys = (e) => { const i = '1234'.indexOf(e.key); if (e.key === '0') pick(-1); else if (e.key.length === 1 && i >= 0 && i < btns.length) pick(i); };
  };
  step();
}

const say = (w) => `<button data-say="${esc(w)}" class="no-print" aria-label="${esc(w)} 발음 듣기" style="padding:2px 10px;margin-top:4px;font-size:.85rem;font-weight:400;white-space:nowrap">듣기</button>`;
app.addEventListener('click', (e) => {
  const b = e.target.closest('[data-say]'); if (!b || !window.speechSynthesis) return;
  const u = new SpeechSynthesisUtterance(b.dataset.say); u.lang = 'en-US'; u.rate = 0.9; speechSynthesis.cancel(); speechSynthesis.speak(u);
});
const marks = (h) => [...h].map((c) => ({ O: '○', X: '✕', '?': '?' }[c])).join(' ');
const bookTable = (list) => `<div class="scroll"><table><thead><tr><th>영어</th><th>뜻</th><th>상태</th></tr></thead><tbody>${list.map((x) => `<tr><td class="en">${esc(x.w)}<div>${say(x.w)}</div></td><td>${esc(x.k)}${x.s ? `<div class="mut">${esc(x.s)}</div>` : ''}</td>
  <td><span class="tag ${x.c}">${LABEL[x.c]}</span>${x.m ? ' <span class="tag">외움</span>' : ''}<div class="mut">확인 ${marks(x.d) || '-'}${x.p ? `<br>연습 ${marks(x.p)}` : ''}</div></td></tr>`).join('')}</tbody></table></div>`;

function passageHtml(set, words) {
  const ws = new Set(words);
  return esc(set.text).replace(/&[^;\s]+;|[A-Za-z]+/g, (m) => (m[0] !== '&' && ws.has(C.lemma(m)) ? `<mark>${m}</mark>` : m));
}

function result(set, rec) {
  keys = null;
  const v = { known: 0, guess: 0, unk: 0 };
  set.words.forEach((x) => { const k = C.verdict(rec, rec.words[x.w]); if (k) v[k]++; });
  const bk = C.book(rec), left = bk.filter((x) => !x.m).length;
  app.innerHTML = `<div class="card"><h1>${esc(set.title)}</h1><div class="num"><div><b>${v.known}</b>확실히 앎</div><div><b>${v.guess}</b>찍은 것 같음</div><div><b>${v.unk}</b>몰랐음</div></div>
    ${left ? `<p>모르는 단어 ${left}개를 단어장에 넣었어요. 테스트는 끝났어요. 더 외우고 싶으면 연습해 보세요. ${C.GOAL}번 연속 맞히면 외운 단어가 돼요.</p>` : bk.length ? '<p>단어장에 들어간 단어를 모두 외웠어요.</p>' : '<p>모든 단어를 확실히 알고 있어요. 이제 지문을 읽어 보세요.</p>'}
    <div class="row">${left ? '<button id="go">모르는 단어 연습하기 (선택)</button>' : ''}<button id="again">처음부터 다시 확인</button><a class="btn" href="#book">내 단어장</a><a class="btn" href="#">지문 목록</a></div>
    <p class="mut" id="sent"></p></div>
    ${API_URL && set.reward ? '<div class="card" id="rw"></div>' : ''}
    ${bk.length ? `<div class="card"><h2>이 지문의 내 단어장 (${bk.length})</h2>${bookTable(bk)}</div>` : ''}
    <div class="card"><details ${left ? '' : 'open'}><summary>지문 읽기</summary><p class="pass">${passageHtml(set, bk.map((x) => x.w))}</p></details></div>`;
  scrollTo(0, 0);
  on('#go', () => { rec.phase = 'learn'; saveRec(rec); quiz(set, rec); });
  on('#again', () => { C.restart(rec, set); rec.dirty = 1; saveRec(rec); quiz(set, rec); });
  if ($('#rw')) reward(set, rec, bk.length > 0);
  if (API_URL) {
    const el = $('#sent'); el.textContent = '선생님께 기록을 보내는 중…';
    (rec.dirty ? sync(rec) : Promise.resolve(true)).then((ok) => {
      el.textContent = ok ? '선생님께 기록을 보냈어요.' : '기록을 아직 보내지 못했어요. 이 기기에 저장해 뒀고, 다음에 열면 다시 보내요.';
    });
  }
}

// 이레버스 보상: 단어장 시트를 만들고 그 주소를 내면 나만의 코드를 받는다
function reward(set, rec, hasBook) {
  const box = $('#rw'), tk = token, ck = `code.${me.sid}|${me.name}`, lk = `sheet.${me.sid}|${me.name}`;
  const showCode = (code) => {
    box.innerHTML = `<h2>이레버스 보상 코드</h2><p class="ko" style="margin:10px 0">${esc(code)}</p><div class="row"><a class="btn pri" target="_blank" rel="noopener" href="${CITY_URL}?coupon=${encodeURIComponent(code)}">이레버스에서 받기</a><button id="cc">코드 복사</button></div><p class="mut">이레버스에 내 접속 코드로 들어가 [집 짓기] 탭에 이 코드를 넣으면 재료와 아이템을 받아요. 한 번만 쓸 수 있으니 친구에게 알려 주지 마세요.</p>`;
    on('#cc', () => { if (copy(code)) $('#cc').textContent = '복사했어요'; });
  };
  const had = store.get(ck, {})[set.id]; if (had) return showCode(had);
  const get = async () => {
    const link = hasBook ? $('#sl').value.trim() : '', b = $('#gc'), m = $('#rm');
    if (hasBook && !/docs\.google\.com\/.*spreadsheets\/.*d\/[\w-]{20,}/.test(link)) { m.className = 'err'; m.textContent = '구글 시트 주소를 붙여넣어 주세요. https://docs.google.com/spreadsheets/ 로 시작해요.'; return; }
    b.disabled = true; m.className = 'mut'; m.textContent = '확인하는 중…';
    try {
      if (rec.dirty && !await sync(rec)) throw new Error('기록을 보내지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.');
      const j = await send({ action: 'code', sid: me.sid, name: me.name, set: set.id, link });
      store.set(ck, { ...store.get(ck, {}), [set.id]: j.code }); if (link) store.set(lk, link);
      if (tk === token && box.isConnected) showCode(j.code);
    } catch (e) { if (box.isConnected) { m.className = 'err'; m.textContent = e.message; b.disabled = false; } }
  };
  box.innerHTML = '<h2>이레버스 보상 받기</h2>' + (hasBook ? `<p>단어장을 내 구글 시트로 만들면 이레버스에서 쓸 보상 코드를 받아요.</p>
    <p><b>1.</b> 버튼을 눌러 이 지문의 단어를 내 시트에 쌓으세요.</p><div class="row" id="rl"></div>
    <label for="sl">2. 만들어진 시트를 열고 주소를 복사해 붙여넣으세요</label><input type="text" id="sl" inputmode="url" autocomplete="off" placeholder="https://docs.google.com/spreadsheets/d/…" value="${esc(store.get(lk, ''))}">
    <p class="mut">휴대폰에서는 완성 화면의 [내 구글 시트 열기]를 길게 눌러 링크를 복사하세요. 한 번 낸 주소는 다음 지문에도 그대로 써요.</p>
    <div class="row"><button class="pri" id="gc" disabled>3. 보상 코드 받기</button></div>` : '<p>모르는 단어가 없어서 단어장을 만들지 않아도 돼요. 바로 코드를 받으세요.</p><div class="row"><button class="pri" id="gc">보상 코드 받기</button></div>') + '<p id="rm" class="mut" role="status"></p>';
  on('#gc', get);
  if (!hasBook) return;
  sheetLinks().then((ls) => {
    const el = $('#rl'), l = ls.find((x) => x.sets.includes(set.id)); if (!el || !box.isConnected || !l) return;
    el.innerHTML = `<a class="btn pri" target="_blank" rel="noopener" href="${esc(l.url)}">내 구글 시트에 쌓기</a>`;
    el.firstChild.onclick = () => { $('#gc').disabled = false; };
  }).catch(() => { $('#rm').className = 'err'; $('#rm').textContent = '이 브라우저에서는 구글 시트를 만들 수 없어요. 크롬이나 사파리를 최신으로 바꿔 주세요.'; });
}

// 내 구글 시트로 보내기: 그동안의 모든 지문을 한 탭에 쌓는다.
// 주소가 길면 구글 로그인에서 막히므로(약 5천 자) 넘치면 '모든 지문 2' 탭으로 나눈다.
const SHEET_MAX = 4800;
async function sheetLinks() {
  const name = me.sid, out = [];
  const make = async (gs, i) => {
    const rows = gs.flatMap((g, j) => (j ? [['', ''], ...g] : g));
    const data = { title: '모든 지문' + (i ? ' ' + (i + 1) : ''), name, book: name + ' 어휘 체크 단어장', rows };
    return { tab: data.title, sets: gs.map((g) => g.set), url: MY_SHEETS_URL + '?d=' + await pack(data, 'gzip') };
  };
  let cur = [], link = null;
  for (const g of C.sheetRows(Object.values(recs()))) {
    const next = await make([...cur, g], out.length);
    if (link && next.url.length > SHEET_MAX) { out.push(link); cur = [g]; link = await make(cur, out.length); }
    else { cur.push(g); link = next; }
  }
  if (link) out.push(link);
  return out;
}

function bookPage() {
  if (!me) return login(route);
  const show = () => {
    const all = Object.values(recs()).map((r) => ({ title: r.title, list: C.book(r) })).filter((x) => x.list.length);
    app.innerHTML = `<div class="card"><h1>${esc(me.sid)}의 단어장</h1><p class="mut">모르는 단어로 확인된 단어가 자동으로 모여요.</p>
      <div class="row no-print"><button id="pr">인쇄 · PDF 저장</button><label style="margin:0;font-weight:400"><input type="checkbox" id="hide"> 외운 단어 숨기기</label></div><div id="gs" class="no-print"></div></div><div id="bk"></div>`;
    const draw = () => {
      const hide = $('#hide').checked;
      $('#bk').innerHTML = all.map((x) => ({ ...x, list: hide ? x.list.filter((y) => !y.m) : x.list })).filter((x) => x.list.length)
        .map((x) => `<div class="card"><h2>${esc(x.title)} (${x.list.length})</h2>${bookTable(x.list)}</div>`).join('') || '<div class="card mut">단어가 없어요. 지문을 골라 어휘를 확인해 보세요.</div>';
    };
    draw(); on('#hide', draw, 'change'); on('#pr', () => print());
    const box = $('#gs');
    sheetLinks().then((ls) => {
      if (!ls.length) return;
      box.innerHTML = `<div class="row">${ls.map((l) => `<a class="btn pri" target="_blank" rel="noopener" href="${esc(l.url)}">내 구글 시트에 쌓기${ls.length > 1 ? ` · ${esc(l.tab)}` : ''}</a>`).join('')}</div>
        <p class="mut">내 구글 드라이브의 "${esc(me.sid)} 어휘 체크 단어장" 시트에 지금까지 공부한 지문의 단어가 차례로 쌓여요. 새 지문을 공부한 뒤 다시 누르면 아래에 이어 붙어요.${ls.length > 1 ? ' 단어가 많아 탭이 나뉘었어요. 버튼을 하나씩 모두 눌러 주세요.' : ''} 처음 한 번은 구글 계정을 고르고 [허용]을 눌러 주세요.</p>
        <p class="mut">누를 때마다 탭 전체를 최신 내용으로 다시 써요. 따로 적고 싶은 메모는 다른 탭에 적어 주세요.</p>`;
    }).catch(() => { box.innerHTML = '<p class="mut">이 브라우저에서는 구글 시트로 보낼 수 없어요. 크롬이나 사파리를 최신으로 바꿔 주세요.</p>'; });
  };
  show();
  const tk = token; pull().then(() => { if (tk === token && API_URL && !$('#hide').checked) show(); });
}

// ---------- 링크에 지문 담기 (#p=) ----------
async function pack(obj, how = 'deflate-raw') {
  const b = new Uint8Array(await new Response(new Blob([JSON.stringify(obj)]).stream().pipeThrough(new CompressionStream(how))).arrayBuffer());
  let s = ''; b.forEach((c) => { s += String.fromCharCode(c); });
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
async function unpack(str) {
  try {
    const b = Uint8Array.from(atob(str.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
    const o = JSON.parse(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text());
    return Array.isArray(o.words) && o.words.length ? o : null;
  } catch { throw new Error('링크가 잘렸거나 잘못됐어요. 링크 전체를 다시 받아 주세요.'); }
}

// ---------- 뜻 채우기 ----------
// 기본 사전에 없는 단어: MyMemory 무료 번역 (키 필요 없음)
async function translate(w) {
  const c = store.get('ext', {}); if (c[w]) return c[w];
  try {
    const j = await (await fetch('https://api.mymemory.translated.net/get?langpair=en|ko&q=' + encodeURIComponent(w), { signal: AbortSignal.timeout(10000) })).json();
    const t = ((j.responseData && j.responseData.translatedText) || '').trim().replace(/[.。]$/, '');
    if (Number(j.responseStatus) !== 200 || !t || /[A-Za-z]{3,}/.test(t) || t.length > 40) return '';
    c[w] = t; store.set('ext', c); return t;
  } catch { return ''; }
}

// ---------- 선생님 ----------
let clip; // 복사용 숨은 칸
function copy(t) { // 클릭 직후 바로 되는 방식 + 클립보드 API
  if (!clip) { clip = document.createElement('textarea'); clip.tabIndex = -1; clip.setAttribute('aria-hidden', 'true'); clip.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;min-height:0;padding:0;opacity:0;pointer-events:none'; document.body.append(clip); }
  clip.value = t; clip.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch {}
  clip.value = ''; clip.blur();
  if (navigator.clipboard) navigator.clipboard.writeText(t).catch(() => {});
  return ok;
}
const pw = { get: () => { try { return sessionStorage.getItem('vchk.pw') || ''; } catch { return ''; } }, set: (v) => { try { sessionStorage.setItem('vchk.pw', v); } catch {} } };
// 비밀번호는 이 탭을 닫을 때까지만 기억한다. 시트를 연결하지 않았으면 비밀번호 없이 연다.
const isTeacher = () => !API_URL || !!pw.get();
function teacherLogin(tk, note) {
  app.innerHTML = `<form class="card quiz"><h1>선생님 로그인</h1><p class="mut">지문을 올리고 학생 기록을 볼 수 있어요.</p>
    <label for="pw">교사 비밀번호</label><input type="password" id="pw" autocomplete="current-password" required>
    <p id="lm" class="err" role="alert">${esc(note || '')}</p><div class="row"><button class="pri grow">로그인</button><a class="btn" href="#">학생 화면으로</a></div></form>`;
  $('#pw').focus();
  on('form', async (e) => {
    e.preventDefault();
    const v = $('#pw').value, b = $('form button'); b.disabled = true; $('#lm').textContent = '';
    try { await send({ action: 'check', password: v }); }
    catch (err) { // 서버는 비밀번호를 먼저 보고, 맞으면 'check'를 모르는 요청이라고 답한다 → 비밀번호가 맞다는 뜻
      if (!/알 수 없는 요청/.test(err.message)) { if (tk === token) { $('#lm').textContent = err.message; b.disabled = false; $('#pw').select(); } return; }
    }
    if (tk !== token) return;
    pw.set(v); route();
  }, 'submit');
}
// 이레버스의 Voca School에서 들어왔으면 돌아가는 링크를 보여 준다
let fromCity = false;
try { if (new URLSearchParams(location.search).get('from') === 'city') sessionStorage.setItem('vchk.city', '1'); fromCity = sessionStorage.getItem('vchk.city') === '1'; } catch { /* 저장이 막힌 브라우저 */ }
function header(h) {
  const t = API_URL && pw.get();
  document.querySelector('header').innerHTML = '<b><a href="#">지문 어휘 체크</a></b>' + (fromCity ? `<a href="${CITY_URL}">← 이레버스</a>` : '') + (t ? '<a href="#teacher">선생님 화면</a><a href="#" id="lo">로그아웃</a>'
    : `<a href="#book">내 단어장</a>${h === 'teacher' ? '' : `<a href="#teacher">${API_URL ? '선생님 로그인' : '선생님 화면'}</a>`}`);
  const lo = document.getElementById('lo');
  if (lo) lo.onclick = (e) => { e.preventDefault(); pw.set(''); if (location.hash.length > 1) location.hash = ''; else route(); };
}

// 같은 기기에서 이레버스에 선생님으로 들어가 있으면 만들어 둔 보상 목록을 읽어 온다. 아니면 null
async function cityRewards() {
  try {
    const c = JSON.parse(localStorage.getItem('ereverse-city-cred')); if (!c || c.role !== 'teacher' || !c.tpw) return null;
    const j = await (await fetch(CITY_API, { method: 'POST', body: JSON.stringify({ action: 'state', tpw: c.tpw }) })).json();
    const N = { wall: '벽', roof: '지붕', door: '대문', fence: '마당 펜스', yard: '마당 조경', room: '방 구조', paper: '벽지', appl: '가전', furn: '가구', kitchen: '부엌', bath: '화장실', extra: '방 늘리기', costume: '아바타 꾸미기' };
    return j.ok ? j.rewards.filter((r) => r.open).map((r) => ({ key: r.key, title: r.title, what: (r.picks || []).map((p) => N[p.step] || '').filter(Boolean).join(' + ') })) : null;
  } catch { return null; }
}
async function teacher(tk) {
  const d = store.get('draft', null) || { id: '', title: '', text: '', words: [], rounds: 2, limit: 20 };
  d.rounds = C.roundsOf(d.rounds);
  const keep = () => store.set('draft', d);
  let sets = [];
  app.innerHTML = `<div class="card"><h1>선생님 화면</h1>
    ${API_URL ? '' : '<p class="mut">구글 시트를 아직 연결하지 않아서 지문과 기록이 이 기기에만 저장돼요. 학생에게는 [학생 링크]로 나눠 줄 수 있지만, 학생 기록은 모이지 않아요.</p>'}
    <div class="row"><button id="res">학생 기록 보기</button></div></div>
    <div class="card"><h2>저장한 지문</h2><ul class="list" id="sets"><li class="mut">불러오는 중…</li></ul></div>
    <div class="card"><h2 id="edt"></h2><label for="ti">제목</label><input type="text" id="ti" placeholder="예: 3과 본문 1">
      <label for="tx">영어 지문</label><textarea id="tx" placeholder="지문을 붙여넣으세요."></textarea>
      <div class="row"><span>단어 수</span><input type="number" id="lim" min="4" max="50" style="width:80px"><button class="pri" id="mk">문제 만들기</button><button id="ai">AI로 만들기 (클로드 열기)</button></div>
      <label for="ans">클로드 답 붙여넣기</label><textarea id="ans" style="min-height:80px" placeholder="[AI로 만들기]로 받은 답을 통째로 붙여넣으면 단어와 뜻이 채워져요."></textarea><div class="row"><button id="ap">단어 넣기</button></div>
      <p id="msg" role="status" class="mut"></p><div id="wl"></div></div>`;
  const msg = (t, bad) => { const m = $('#msg'); if (m) { m.textContent = t; m.className = bad ? 'err' : 'mut'; } };

  const fill = () => {
    $('#edt').textContent = d.id ? `고치는 중: ${d.title}` : '새 지문';
    $('#ti').value = d.title; $('#tx').value = d.text; $('#lim').value = d.limit || 20; words();
  };
  const count = () => { const c = $('#cnt'); if (c) c.textContent = d.words.filter((x) => x.on).length; };
  function words() {
    $('#wl').innerHTML = !d.words.length ? '' : `<h2>출제할 단어 <span id="cnt"></span>개</h2><p class="mut">학생에게는 뜻만 보여요. 지문에 맞게 뜻을 고치고, 낼 단어만 체크하세요. 뜻이 빈 단어는 출제되지 않아요.</p>
      <div class="scroll"><table class="words"><tbody>${d.words.map((x, i) => `<tr data-i="${i}"><td><input type="checkbox" ${x.on ? 'checked' : ''} aria-label="${esc(x.w)} 출제"></td><td><input type="text" data-k="w" value="${esc(x.w)}" aria-label="영어"></td><td style="width:60%"><input type="text" data-k="k" value="${esc(x.k)}" class="${x.k ? '' : 'blank'}" placeholder="뜻을 적어 주세요" aria-label="뜻"></td></tr>`).join('')}</tbody></table></div>
      <div class="row"><button id="add">단어 추가</button></div>
      <label for="rd">단어마다 묻는 횟수</label><select id="rd">${[[2, '한 번 맞히면 한 번 더 확인 (추천)'], [1, '딱 한 번만 (찍어서 맞힌 단어는 못 걸러요)']].map(([n, t]) => `<option value="${n}" ${n === d.rounds ? 'selected' : ''}>${t}</option>`).join('')}</select>
      ${API_URL ? `<div id="rsb" hidden><label for="rs">이레버스 보상 <span class="mut">(선택)</span></label><select id="rs"></select></div><label for="rk">이레버스 보상 열쇠 <span class="mut">(선택)</span></label><input type="text" id="rk" autocomplete="off" value="${esc(d.rkey || '')}" placeholder="${d.reward ? '연결되어 있어요. 바꿀 때만 새 열쇠를 붙여넣으세요' : '이레버스 집 짓기 탭에서 복사한 열쇠'}">
      <p class="mut">연결하면 이 지문의 단어장 시트를 만든 학생이 이레버스 보상 코드를 받아요.${d.reward ? ' <button id="rx">연결 끊기</button>' : ''}</p>` : ''}
      <div class="row"><button class="pri" id="sv">${d.id ? '고친 내용 저장' : '저장하기'}</button><button id="lk">링크에 담아 나눠 주기</button><button id="nw">새 지문 쓰기</button></div><div id="lkb"></div>`;
    count();
    $('#rd') && ($('#rd').onchange = (e) => { d.rounds = +e.target.value; keep(); });
    on('#add', () => { d.words.push({ w: '', k: '', f: '', s: '', on: true }); words(); $('#wl tr:last-child input[type=text]').focus(); });
    if ($('#rk')) cityRewards().then((l) => { // 목록을 읽을 수 있으면 열쇠 칸 대신 고르는 칸을 보여 준다
      const s = $('#rs'); if (!s || !l || !l.length) return;
      const clean = (k) => String(k || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      s.innerHTML = `<option value="">${d.reward ? '연결되어 있어요 (그대로 두기)' : '보상 없음'}</option>` + l.map((r) => `<option value="${esc(r.key)}"${clean(d.rkey) === r.key ? ' selected' : ''}>${esc(r.title)}${r.what ? ' · ' + esc(r.what) : ''}</option>`).join('');
      s.onchange = () => { d.rkey = s.value; keep(); };
      $('#rsb').hidden = false; $('#rk').hidden = true; app.querySelector('label[for="rk"]').style.display = 'none';
    });
    if ($('#rk')) $('#rk').oninput = (e) => { d.rkey = e.target.value.trim(); keep(); };
    on('#rx', () => { d.rkey = ''; d.reward = false; d.unlink = true; keep(); words(); msg('저장하면 보상 연결이 끊겨요.'); });
    on('#sv', save); on('#lk', share);
    on('#nw', () => { if (d.text && !confirm('지금 쓰던 내용을 비우고 새로 쓸까요? 저장한 지문은 그대로 있어요.')) return; Object.assign(d, { id: '', title: '', text: '', words: [], rkey: '', reward: false, unlink: false }); keep(); fill(); msg(''); });
  }
  $('#wl').addEventListener('input', (e) => {
    const tr = e.target.closest('tr'); if (!tr) return;
    const x = d.words[tr.dataset.i];
    if (e.target.type === 'checkbox') x.on = e.target.checked;
    else { x[e.target.dataset.k] = e.target.value.trim(); if (e.target.dataset.k === 'k') e.target.classList.toggle('blank', !x.k); }
    count(); keep();
  });
  $('#ti').oninput = (e) => { d.title = e.target.value; keep(); };
  $('#tx').oninput = (e) => { d.text = e.target.value; keep(); };
  $('#lim').onchange = (e) => { d.limit = Math.min(50, Math.max(4, +e.target.value || 20)); e.target.value = d.limit; keep(); };

  const ready = () => {
    if (!/[A-Za-z]{3}/.test(d.text)) { msg('영어 지문을 먼저 붙여넣어 주세요.', true); return false; }
    return !d.words.length || confirm('지금 단어 목록을 지우고 새로 만들까요?');
  };
  on('#mk', async () => {
    if (!ready()) return;
    d.words = C.extract(d.text, d.limit); keep(); words();
    const need = d.words.filter((x) => !x.k && x.on), list = d.words, btn = $('#mk'); btn.disabled = true;
    for (let i = 0; i < need.length; i++) {
      if (tk !== token || d.words !== list) break;
      msg(`기본 사전에 없는 단어의 뜻을 찾는 중… (${i + 1}/${need.length})`);
      const t = await translate(need[i].w);
      if (tk !== token || d.words !== list) break;
      if (t && !need[i].k) {
        need[i].k = t; keep(); // 입력 중인 칸이 지워지지 않게 그 칸만 고친다
        const el = $(`#wl tr[data-i="${list.indexOf(need[i])}"] [data-k=k]`); if (el) { el.value = t; el.classList.remove('blank'); }
      }
    }
    if (tk !== token) return;
    btn.disabled = false;
    const no = d.words.filter((x) => x.on && !x.k).length;
    msg(`단어를 뽑았어요. 뜻이 지문에 맞는지 확인하고 저장하세요.${no ? ` 뜻을 찾지 못한 단어가 ${no}개 있어요.` : ''}`);
  });
  on('#ai', () => {
    if (!/[A-Za-z]{3}/.test(d.text)) return msg('영어 지문을 먼저 붙여넣어 주세요.', true);
    const q = C.prompt(d.text, d.limit || 20), url = 'https://claude.ai/new?q=' + encodeURIComponent(q), long = url.length > 7000;
    const ok = copy(q); // 질문이 자동으로 채워지지 않을 때 붙여넣을 수 있게 늘 복사해 둔다
    window.open(long ? 'https://claude.ai/new' : url, '_blank', 'noopener');
    if (long && !ok) return msg('지문이 길고 복사도 막혀 있어요. 지문을 나눠서 해 주세요.', true);
    msg((ok ? '지문과 질문을 복사하고 클로드를 열었어요. ' : '클로드를 열었어요. ')
      + (long ? '클로드 창에 Ctrl+V로 붙여넣어 보내세요.' : '질문을 보내세요. 질문 칸이 비어 있으면 Ctrl+V로 붙여넣으면 돼요.') + ' 답을 복사해 아래 칸에 붙여넣으면 끝나요.');
  });
  const apply = () => {
    const v = $('#ans').value; if (!v.trim()) return msg('클로드의 답을 먼저 붙여넣어 주세요.', true);
    const res = C.parseAnswer(v, d.text);
    if (!res.words.length) return msg('답에서 단어를 찾지 못했어요. "studied = study = 공부하다"처럼 된 줄까지 복사했는지 확인해 주세요.', true);
    if (d.words.length && !confirm('지금 단어 목록을 지우고 새로 만들까요?')) return;
    d.words = res.words; d.text = res.text; keep(); fill(); $('#ans').value = '';
    msg(`단어 ${res.words.length}개를 넣었어요. ${{ yes: '지문의 띄어쓰기도 고쳤어요. ', same: '', no: '지문은 그대로 뒀으니 띄어쓰기를 확인해 주세요. ' }[res.fixed]}뜻을 한 번 확인하고 저장하세요.`);
  };
  on('#ap', apply); on('#ans', () => setTimeout(apply), 'paste');

  function build() {
    const seen = new Set();
    const ws = d.words.filter((x) => x.on && x.w && x.k && !seen.has(x.w) && seen.add(x.w)).map(({ w, k, s }) => ({ w, k, s: (s || '').slice(0, 300) }));
    if (ws.length < 1) { msg('출제할 단어를 하나 이상 골라 주세요.', true); return null; }
    if (ws.length > 50) { msg(`한 지문에 50개까지 낼 수 있어요. 지금 ${ws.length}개예요.`, true); return null; }
    return { id: d.id, title: d.title.trim() || '제목 없는 지문', text: d.text.trim(), words: ws, rounds: d.rounds };
  }
  async function save() {
    const s = build(); if (!s) return;
    const b = $('#sv'); b.disabled = true; msg('저장하는 중…');
    try {
      let old = false;
      if (API_URL) {
        if (d.rkey || d.unlink) s.rkey = d.rkey || ''; // 비워 두면 서버에 있는 열쇠를 그대로 둔다
        const j = await send({ action: 'save', password: pw.get(), set: s });
        old = !!s.rkey && !j.reward; s.id = j.id; if (!old) Object.assign(d, { rkey: '', reward: !!j.reward, unlink: false });
      }
      else { const all = store.get('sets', []); s.id = s.id || 'v' + Date.now().toString(36); const i = all.findIndex((x) => x.id === s.id); if (i < 0) all.push(s); else all[i] = s; if (!store.set('sets', all)) throw new Error('이 기기에 저장하지 못했어요.'); }
      d.id = s.id; d.title = s.title; keep(); if (tk !== token) return;
      fill(); if (old) msg('지문은 저장했지만 이레버스 열쇠는 저장되지 않았어요. 어휘 앱의 Apps Script를 새 코드로 바꿔 다시 배포한 뒤 저장해 주세요.', true); else msg(`저장했어요. 학생 화면 지문 목록에 바로 나와요.${d.reward ? ' 이레버스 보상도 연결됐어요.' : ''}`); list();
    } catch (e) { if (tk === token) { msg(e.message, true); b.disabled = false; } }
  }
  async function share() {
    const s = build(); if (!s) return;
    // 내용이 같으면 같은 id가 되어, 링크를 다시 만들어도 학생 기록이 이어진다
    let h = 5381; for (const c of s.title + s.text) h = ((h << 5) + h + c.charCodeAt(0)) | 0;
    showLink(location.origin + location.pathname + '#p=' + await pack({ ...s, id: s.id || 'L' + (h >>> 0).toString(36) }));
  }
  function showLink(url) {
    const box = $('#lkb'); if (!box) return prompt('학생 링크', url);
    box.innerHTML = `<div class="link">${esc(url)}</div><div class="row"><button id="cp">링크 복사</button></div>`;
    on('#cp', () => navigator.clipboard.writeText(url).then(() => { $('#cp').textContent = '복사했어요'; }, () => prompt('아래 링크를 복사하세요', url)));
  }
  async function list() {
    try { sets = await loadSets(); } catch (e) { if (tk === token) $('#sets').innerHTML = `<li class="err">${esc(e.message)}</li>`; return; }
    if (tk !== token) return;
    $('#sets').innerHTML = sets.map((s, i) => `<li data-i="${i}"><span class="grow">${esc(s.title)} <span class="mut">단어 ${s.words.length}개</span></span><a class="btn" href="#s=${encodeURIComponent(s.id)}">풀어 보기</a><button data-a="ed">고치기</button><button data-a="rm">삭제</button></li>`).join('') || '<li class="mut">아직 없어요. 아래에 지문을 붙여넣어 보세요.</li>';
  }
  $('#sets').addEventListener('click', async (e) => {
    const a = e.target.dataset.a; if (!a) return;
    const s = sets[e.target.closest('li').dataset.i];
    if (a === 'ed') { Object.assign(d, { id: s.id, title: s.title, text: s.text, rkey: '', reward: !!s.reward, unlink: false, rounds: C.roundsOf(s.rounds), words: s.words.map((x) => ({ ...x, on: true })) }); keep(); fill(); msg(''); $('#edt').scrollIntoView({ behavior: 'smooth' }); return; }
    if (!confirm(`"${s.title}" 지문을 삭제할까요? 학생 기록과 단어장은 남아요.`)) return;
    try {
      if (API_URL) await send({ action: 'delete', password: pw.get(), id: s.id }); else store.set('sets', store.get('sets', []).filter((x) => x.id !== s.id));
      if (d.id === s.id) { d.id = ''; keep(); if (tk === token) fill(); }
      if (tk === token) list();
    } catch (err) { alert(err.message); }
  });
  on('#res', () => { location.hash = '#records'; });
  fill(); list();
}

const who = (s) => s.name === NAME ? s.sid : s.sid + ' ' + s.name; // 예전 기록에는 학번과 이름이 있다
async function records(tk) {
  app.innerHTML = '<p class="mut">학생 기록을 불러오는 중…</p>';
  let rows;
  try {
    if (API_URL) rows = (await send({ action: 'records', password: pw.get() })).recs;
    else { rows = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (!k.startsWith('vchk.rec.')) continue; const [sid, name] = k.slice(9).split('|'); Object.values(store.get(k.slice(5), {})).forEach((rec) => rows.push({ sid, name, rec })); } }
  } catch (e) { if (tk === token && /비밀번호|TEACHER_PASSWORD/.test(e.message)) { pw.set(''); return teacherLogin(tk, e.message); } if (tk === token) app.innerHTML = `<div class="card"><p class="err">${esc(e.message)}</p><a class="btn" href="#teacher">선생님 화면으로</a></div>`; return; }
  if (tk !== token) return;
  rows = rows.filter((r) => r.rec.n || r.rec.run > 1).sort((a, b) => a.sid.localeCompare(b.sid, 'ko', { numeric: true }));
  const titles = new Map(rows.map((r) => [r.rec.set, r.rec.title]));
  app.innerHTML = `<div class="card no-print"><h1>학생 기록</h1><p class="mut">학생은 이레버스 닉네임으로 표시돼요. 누구인지는 이레버스 [시민 관리]에서 내려받은 짝지은 엑셀에서 확인하세요.</p><label for="f">지문</label><select id="f"><option value="">전체 지문</option>${[...titles].map(([id, t]) => `<option value="${esc(id)}">${esc(t)}</option>`).join('')}</select><div class="row"><a class="btn" href="#teacher">선생님 화면으로</a></div></div><div id="o"></div>`;
  const draw = () => {
    const f = $('#f').value, rs = rows.filter((r) => !f || r.rec.set === f), miss = new Map(), st = new Map();
    rs.forEach((r) => {
      const key = r.sid + '|' + r.name, s = st.get(key) || st.set(key, { sid: r.sid, name: r.name, known: 0, guess: 0, unk: 0, m: 0, open: 0, recs: [] }).get(key);
      s.recs.push(r.rec); if (r.rec.phase !== 'done') s.open++;
      Object.entries(r.rec.words).forEach(([w, x]) => {
        if (x.c) { s[x.c]++; if (x.m) s.m++; const y = miss.get(w) || miss.set(w, { k: x.k, u: new Set() }).get(w); y.u.add(key); }
        else if (C.verdict(r.rec, x) === 'known') s.known++;
      });
    });
    const top = [...miss].sort((a, b) => b[1].u.size - a[1].u.size).slice(0, 15), S = [...st.values()];
    $('#o').innerHTML = !S.length ? '<div class="card mut">아직 기록이 없어요.</div>' : `<div class="card no-print"><h2>학생별 (${S.length}명)</h2><div class="scroll"><table><thead><tr><th>학생</th><th>확실히 앎</th><th>찍은 것 같음</th><th>몰랐음</th><th>외움</th><th></th></tr></thead><tbody>${S.map((s, i) => `<tr><td>${esc(who(s))}${s.open ? '<div class="mut">하는 중</div>' : ''}</td><td>${s.known}</td><td>${s.guess}</td><td>${s.unk}</td><td>${s.m}</td><td><button data-i="${i}">단어장</button></td></tr>`).join('')}</tbody></table></div></div>
      ${top.length ? `<div class="card no-print"><h2>많이 모르는 단어</h2><div class="scroll"><table><tbody>${top.map(([w, x]) => `<tr><td class="en">${esc(w)}</td><td>${esc(x.k)}</td><td style="white-space:nowrap">${x.u.size}명</td></tr>`).join('')}</tbody></table></div></div>` : ''}<div id="one"></div>`;
    $('#o').onclick = (e) => {
      if (e.target.id === 'pr') return print();
      const s = e.target.dataset.i && S[e.target.dataset.i]; if (!s) return;
      $('#one').innerHTML = `<div class="card"><h2>${esc(who(s))} 단어장</h2><div class="row"><button id="pr">인쇄 · PDF 저장</button></div>${s.recs.map((r) => { const b = C.book(r); return b.length ? `<h2 style="margin-top:16px">${esc(r.title)} (${b.length})</h2>${bookTable(b)}` : ''; }).join('') || '<p class="mut">모르는 단어가 없어요.</p>'}</div>`;
      $('#one').scrollIntoView({ behavior: 'smooth' });
    };
  };
  draw(); on('#f', draw, 'change');
}

// ---------- 화면 전환 ----------
let token = 0;
function route() {
  const tk = ++token, h = location.hash.slice(1); keys = null;
  const cc = fromCity && auto && cityCode(); if (cc && cc !== cityFor) me = null; // 이레버스에 들어간 학생을 따라간다
  scrollTo(0, 0);
  header(h);
  if ((h === 'teacher' || h === 'records') && !isTeacher()) teacherLogin(tk);
  else if (h === 'teacher') teacher(tk);
  else if (h === 'records') records(tk);
  else if (h === 'book') bookPage();
  else if (h.startsWith('s=')) openSet(async () => (await loadSets()).find((s) => s.id === decodeURIComponent(h.slice(2))), tk);
  else if (h.startsWith('p=')) openSet(() => unpack(h.slice(2)), tk);
  else home(tk);
}
addEventListener('hashchange', route);
route();
