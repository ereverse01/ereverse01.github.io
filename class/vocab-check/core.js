// 지문 어휘 체크 — 계산 부분 (화면 없음). 고치면 `node test.js`로 시험할 것.
(function (root) {
'use strict';
const D = typeof module !== 'undefined' ? require('./dict.js') : root.VocabDict;

const DICT = new Map();
D.raw.split('\n').forEach((l) => { const i = l.indexOf('='); if (i > 0) DICT.set(l.slice(0, i).trim().toLowerCase(), l.slice(i + 1).trim()); });
const IRR = {};
D.irregular.split('|').forEach((p) => { const [f, b] = p.split(':'); f.split(',').forEach((x) => { IRR[x] = b; }); });

// 문제로 낼 필요가 없는 아주 쉬운 단어 (오답 보기에도 쓰지 않음)
const BASIC = new Set(`a an the i me my mine we us our ours you your yours he him his she her hers it its they them their theirs myself yourself himself herself itself ourselves themselves
this that these those who whom whose which what when where why how be do have can could will would shall should may might must not no yes and or but so if because as than then though although while until since
of in on at to for from by with about into onto over under up down out off above below between among through during before after against without within near behind beside along across around toward towards
all any some many much more most few little less least every each both either neither other another such same own only just also too very really quite even still already yet again ever never always often sometimes usually
here there now today tomorrow yesterday soon later ago once twice one two three four five six seven eight nine ten eleven twelve twenty thirty hundred thousand million first second third last next zero
go come get give take make let put say tell ask talk speak see look watch hear listen know think want need like love hate feel find use work play run walk sit stand eat drink sleep wake buy sell pay read write study learn teach help try start begin stop end finish open close live die call show keep leave meet turn move bring send wait sing dance swim fly drive ride win lose cut clean cook wash wear build
good bad big small large long short tall high low old new young hot cold warm cool nice great fine happy sad angry sick tired hungry easy hard fast slow early late right wrong left best better worst worse beautiful pretty ugly strong weak rich poor full empty dark light clean dirty busy free sure true false important different favorite
man woman boy girl child baby person people friend family father mother dad mom parent brother sister son daughter uncle aunt cousin grandfather grandmother husband wife teacher student doctor king queen mr mrs ms
day week month year hour minute time morning afternoon evening night noon spring summer fall autumn winter birthday holiday monday tuesday wednesday thursday friday saturday sunday january february march april june july august september october november december
house home room door window wall floor table chair desk bed kitchen bathroom school class classroom book pen pencil paper bag box cup glass bottle phone computer tv radio game ball toy car bus train plane airplane bike bicycle ship boat road street city town country world park store shop hospital restaurant library station
food water milk juice coffee tea bread rice meat fish egg fruit apple banana orange vegetable cake cookie candy sugar salt lunch dinner breakfast
dog cat bird horse cow pig chicken bear lion tiger mouse animal tree flower grass leaf sun moon star sky sea river lake mountain rain snow wind cloud fire earth
head face eye ear nose mouth tooth hair hand arm leg foot finger body heart red blue green yellow black white brown pink gray purple color
name number word letter story picture photo music song movie sport soccer baseball basketball tennis money thing way place part side top line lot kind idea job question answer problem hello hi bye please thank thanks sorry ok okay
english korean korea america american china chinese japan japanese clothes shirt shoe hat coat dress away back maybe else something anything nothing everything someone anyone everyone nobody everybody somebody anybody`.split(/\s+/));

const norm = (w) => w.toLowerCase().replace(/’/g, "'").replace(/'s$|'$/, '');

// 단어 → 원형. 사전에 있을 때만 어미를 뗀다. -er/-ly는 뜻이 달라질 수 있어(manage/manager) 떼지 않는다.
function lemma(word) {
  const w = norm(word);
  if (IRR[w]) return IRR[w];
  if (DICT.has(w) || BASIC.has(w)) return w;
  const c = [];
  const verb = (stem) => {
    const cvc = /^[^aeiou]*[aeiou][^aeiouwxy]$/.test(stem);
    if (/([b-df-hj-np-tv-z])\1$/.test(stem)) c.push(stem, stem.slice(0, -1));
    else if (cvc) c.push(stem + 'e', stem); // staring → stare (star 아님)
    else c.push(stem, stem + 'e');
  };
  if (/ie[sd]$/.test(w)) c.push(w.slice(0, -3) + 'y');
  if (/s$/.test(w) && !/ss$/.test(w)) { c.push(w.slice(0, -1)); if (/es$/.test(w)) c.push(w.slice(0, -2)); }
  if (/ed$/.test(w)) verb(w.slice(0, -2));
  if (/ing$/.test(w)) verb(w.slice(0, -3));
  return c.find((x) => DICT.has(x) || BASIC.has(x))
    || (w.length > 5 && /[^siu]s$/.test(w) && !/(ics|[iszx]es|[cs]hes)$/.test(w) ? w.slice(0, -1) : w); // 사전에 없는 복수형: honeybees → honeybee
}

function sentences(text) {
  // Dr. / U.S. / e.g. / 3.5 의 점은 문장 끝이 아니다
  const t = text.replace(/\s+/g, ' ').replace(/\b(Dr|Mr|Mrs|Ms|Prof|St|vs|etc|[A-Za-z])\.(?=[\sA-Za-z])/g, '$1\u0001').replace(/(\d)\.(?=\d)/g, '$1\u0001');
  return (t.match(/[^.!?]+(?:[.!?]+["'”’)]*|$)/g) || []).map((s) => s.replace(/\u0001/g, '.').trim()).filter(Boolean);
}

// 지문 → 문제 후보 단어. [{w 원형, k 뜻, f 지문 속 형태, s 문장, on 출제 여부}]
function extract(text, limit) {
  const map = new Map();
  sentences(text).forEach((s) => {
    let first = true;
    for (const m of s.matchAll(/[A-Za-z]+(?:['’][A-Za-z]+)*/g)) {
      const f = m[0], proper = !first && /^[A-Z]/.test(f);
      first = false;
      if (/['’](?!s$)/.test(f) || f.length < 3) continue; // don't, I'm …
      const w = lemma(f);
      if (BASIC.has(w)) continue;
      const it = map.get(w);
      if (it) { if (!proper) it.name = false; continue; }
      map.set(w, { w, k: DICT.get(w) || '', f, s, name: proper });
    }
  });
  const list = [...map.values()].filter((x) => x.k || !x.name); // 사전에 없는 고유명사는 뺀다
  // 어려울 것 같은 순: 기본 사전에 없는 단어 → 긴 단어
  const pick = new Set([...list].sort((a, b) => (!b.k - !a.k) || b.w.length - a.w.length).slice(0, limit || 20));
  return list.map((x) => ({ w: x.w, k: x.k, f: x.f, s: x.s, on: pick.has(x) }));
}

// ---------- Claude에게 받기 ----------
function prompt(text, n) {
  return `한국 고등학생용 어휘 문제를 만들려고 해. 아래 영어 지문으로 두 가지를 해 줘.
1. 복사하다 빠진 띄어쓰기만 고친 지문. 단어·문장부호·빈칸(____)은 절대 바꾸지 마.
2. 독해에 중요하고 학생이 모를 만한 단어 ${n}개 이내. 아주 쉬운 단어와 고유명사는 빼 줘. 뜻은 이 지문의 문맥에 맞는 짧은 한국어 1~2개로, 원형의 품사에 맞춰 쓰고, 단어끼리 뜻이 겹치지 않게 해 줘.
답은 설명 없이 코드 블록 하나에 아래 형식 그대로 써 줘.
[지문]
(띄어쓰기를 고친 지문)
[단어]
지문에 나온 형태 = 원형 = 뜻
(예: studied = study = 공부하다)

--- 영어 지문 ---
${text.trim()}
--- 지문 끝 ---`;
}
// Claude 답 → { words, text, fixed }. fixed: 'yes' 띄어쓰기 고침 / 'same' 고칠 것 없음 / 'no' 글자가 달라져서(또는 지문이 없어서) 원래 지문을 씀
function parseAnswer(ans, text) {
  const clean = String(ans).replace(/\r/g, '').replace(/^\s*```.*$/gm, '');
  const m = clean.match(/\[지문\]([\s\S]*?)\[단어\]/);
  const bare = (s) => s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/_+/g, '_').replace(/\s+/g, '');
  let out = text, fixed = 'no';
  if (m && m[1].trim() && bare(m[1]) === bare(text)) { fixed = m[1].trim() === text.trim() ? 'same' : 'yes'; if (fixed === 'yes') out = m[1].trim(); }
  const ss = sentences(out), seen = new Set(), words = [];
  (m ? clean.slice(m.index + m[0].length) : clean).split('\n').forEach((l) => {
    const p = l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').replace(/\*\*|`/g, '').split(/\s*=\s*/).map((x) => x.trim());
    if (p.length < 2 || !/^[A-Za-z][A-Za-z'’ -]*$/.test(p[0])) return;
    const three = p.length > 2 && /^[A-Za-z][A-Za-z'’ -]*$/.test(p[1]);
    const f = p[0], w = three ? p[1] : lemma(f), k = p.slice(three ? 2 : 1).join(' = ');
    if (!/[가-힣]/.test(k) || seen.has(w.toLowerCase())) return;
    seen.add(w.toLowerCase());
    const re = new RegExp('(^|[^A-Za-z])' + f.replace(/['’]/g, "['’]") + '($|[^A-Za-z])', 'i');
    words.push({ w, k, f, s: ss.find((s) => re.test(s)) || '', on: true });
  });
  return { words, text: out, fixed };
}

// ---------- 보기 만들기 ----------
const senses = (k) => k.replace(/\([^)]*\)/g, '').split(/[,;/·]/).map((x) => x.replace(/[~\s]/g, '').replace(/(하다|되다|시키다|적인|스러운|한|의|하게|히|이다)$/, '')).filter(Boolean);
// 뜻이 겹치거나 생김새가 한 집안(achieve/achievement)이면 함께 보기에 넣지 않는다
function clash(a, b) {
  const x = a.w.toLowerCase(), y = b.w.toLowerCase();
  if (x === y) return true;
  const n = Math.min(x.length, y.length, 5);
  if (n >= 4 && x.slice(0, n) === y.slice(0, n)) return true;
  const A = senses(a.k), B = senses(b.k);
  return A.some((p) => B.some((q) => p === q || (p.length > 1 && q.includes(p)) || (q.length > 1 && p.includes(q))));
}
function pos(k) {
  const t = k.replace(/\([^)]*\)/g, '').split(/[,;/]/)[0].trim();
  if (/다$/.test(t)) return 'v';
  if (/(게|히|으로)$/.test(t)) return 'r';
  if (/(은|는|한|운|의|된|인|있는|없는)$/.test(t)) return 'a';
  return 'n';
}
let POOL;
const pool = () => POOL || (POOL = [...DICT].filter(([w]) => w.length > 3 && !BASIC.has(w) && !IRR[w]).map(([w, k]) => ({ w, k, p: pos(k) })));

function shuffle(a, rnd) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// 동형문제: 뜻은 같고 보기 구성·순서는 매번 다르다. avoid = 직전 문제의 보기, mix = 전에 헷갈린 단어
function options(item, words, rnd, avoid, mix) {
  const out = [], p = pos(item.k), used = new Set(avoid || []);
  const take = (list, n) => { for (const x of list) { if (n <= 0 || out.length >= 3) return; if (!clash(x, item) && !out.some((o) => clash(o, x))) { out.push(x); n--; } } };
  const others = shuffle(words.filter((x) => x.w !== item.w), rnd);
  if (mix && mix.length && rnd() < 0.6) { const w = mix[Math.floor(rnd() * mix.length)]; take([...others, ...pool()].filter((x) => x.w === w), 1); }
  // 같은 지문 단어를 2개까지 섞어야 "자꾸 나오는 단어가 답"이라는 눈치로 못 푼다
  take(others.filter((x) => pos(x.k) === p && !used.has(x.w)), 2 - out.length);
  take(others.filter((x) => !used.has(x.w)), 1 - out.length);
  const near = shuffle(pool().filter((x) => !used.has(x.w)), rnd);
  take(near.filter((x) => x.p === p && Math.abs(x.w.length - item.w.length) <= 2), 3);
  take(near.filter((x) => x.p === p), 3);
  take(near, 3);
  return shuffle([item.w, ...out.map((x) => x.w)], rnd);
}

// ---------- 학생 기록 ----------
// 단어마다 { d:진단 기록, p:연습 기록, q:연속 정답, c:'guess'|'unk' 단어장에 들어간 까닭, m:외움, mix:헷갈린 단어 }
// 기록 글자: O 맞음, X 틀림, ? 모르겠어요
const GOAL = 2; // 연습에서 이만큼 연속으로 맞혀야 외운 것
const MAX = 2;  // 확인은 단어마다 많아야 2번. 예전에 3~4번으로 저장한 지문도 2번으로 친다
const roundsOf = (n) => Math.min(MAX, Math.max(1, Number(n) || MAX));
function newRec(set) { return sync({ set: set.id, title: set.title, run: 1, n: 0, t: Date.now(), phase: 'diag', words: {} }, set); }

// 선생님이 지문·단어를 고쳤을 때 맞춰 준다. 단어장에 들어간 단어는 문제에서 빠져도 남긴다.
function sync(rec, set) {
  rec.title = set.title; rec.rounds = roundsOf(set.rounds);
  const now = new Set(set.words.map((x) => x.w));
  for (const w of Object.keys(rec.words)) if (!now.has(w) && !rec.words[w].c) delete rec.words[w];
  for (const x of set.words) Object.assign(rec.words[x.w] || (rec.words[x.w] = { d: '', p: '', q: 0, c: '', m: 0, mix: [] }), { k: x.k, s: x.s || '' });
  if (rec.phase !== 'diag' && set.words.some((x) => !diagDone(rec, rec.words[x.w]))) rec.phase = 'diag';
  return rec;
}
const failed = (r) => /[X?]/.test(r.d);
const diagDone = (rec, r) => failed(r) || r.d.length >= rec.rounds;
const learning = (r) => r.c && !r.m;

function restart(rec, set) {
  for (const w in rec.words) Object.assign(rec.words[w], { d: '', p: '', q: 0, m: 0 });
  rec.run++; rec.n = 0; rec.phase = 'diag'; rec.last = [];
  return sync(rec, set);
}

// 다음 문제. 단계가 끝났으면 null
function next(rec, set, rnd) {
  rnd = rnd || Math.random;
  const last = rec.last || [];
  const R = (x) => rec.words[x.w];
  const diag = rec.phase === 'diag';
  const todo = set.words.filter((x) => (diag ? !diagDone(rec, R(x)) : learning(R(x))));
  if (!todo.length) return null;
  let cand = [], filler = false;
  for (const gap of [3, 2, 1]) { // 방금 나온 단어는 되도록 떨어뜨려서 다시 낸다
    if (cand.length) break;
    cand = todo.filter((x) => !last.slice(-gap).includes(x.w));
  }
  if (cand.length && diag) { const min = Math.min(...cand.map((x) => R(x).d.length)); cand = cand.filter((x) => R(x).d.length === min); }
  if (!cand.length) { // 한 단어만 남으면 다른 단어를 사이에 끼워, 바로 앞 답을 외워 맞히지 못하게
    cand = set.words.filter((x) => !last.slice(-1).includes(x.w)); filler = cand.length > 0;
    if (!filler) cand = todo;
  }
  const item = cand[Math.floor(rnd() * cand.length)];
  const r = R(item);
  return { w: item.w, k: item.k, s: item.s, filler, opts: options(item, set.words, rnd, r.o, r.mix) };
}

// 답 기록. choice가 null이면 '모르겠어요'
function answer(rec, q, choice) {
  const r = rec.words[q.w], ok = choice === q.w, ch = ok ? 'O' : choice == null ? '?' : 'X';
  rec.n++; rec.last = [...(rec.last || []), q.w].slice(-3);
  r.o = q.opts.filter((x) => x !== q.w);
  if (ch === 'X' && !r.mix.includes(choice)) r.mix = [...r.mix, choice].slice(-4);
  if (rec.phase === 'diag') {
    if (q.filler) return ok;
    r.d += ch;
    if (!ok) { r.c = r.d.includes('O') ? 'guess' : 'unk'; r.q = 0; r.m = 0; }
    else if (r.c && r.d.length >= rec.rounds) r.m = 1; // 다시 하기에서 전부 맞힘 → 외움
  } else {
    r.p = (r.p + ch).slice(-60);
    if (ok) { r.q++; if (r.c && r.q >= GOAL) r.m = 1; }
    else { r.q = 0; r.m = 0; r.c = r.c || 'guess'; }
  }
  return ok;
}

function progress(rec, set) {
  const rs = set.words.map((x) => rec.words[x.w]);
  if (rec.phase === 'diag') return rs.reduce((a, r) => a + (diagDone(rec, r) ? 1 : r.d.length / rec.rounds), 0) / (rs.length || 1);
  const b = rs.filter((r) => r.c);
  return b.length ? b.reduce((a, r) => a + (r.m ? 1 : r.q / GOAL), 0) / b.length : 1;
}
// 확인이 끝나면 바로 끝. 모르는 단어는 이미 단어장에 있고, 연습(learn)은 학생이 버튼을 눌러야만 한다
function advance(rec) { return (rec.phase = 'done'); }
// 이번 진단 결과: 'known' | 'guess' | 'unk' | ''(아직)
function verdict(rec, r) {
  if (failed(r)) return r.d.includes('O') ? 'guess' : 'unk';
  if (r.d.length < rec.rounds) return '';
  return r.c && !r.m ? 'guess' : 'known';
}
const book = (rec) => Object.entries(rec.words).filter(([, r]) => r.c).map(([w, r]) => ({ w, k: r.k, s: r.s, c: r.c, m: r.m, d: r.d, p: r.p }));
// 학생 구글 시트에 쌓을 줄. 지문마다 한 묶음([영어, 뜻]의 배열), 먼저 공부한 지문부터
function sheetRows(recs) {
  const day = (t) => { const d = new Date(t); return t ? ` (${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()})` : ''; };
  return recs.map((r) => ({ r, b: book(r) })).filter((x) => x.b.length).sort((a, b) => (a.r.t || 0) - (b.r.t || 0)).map(({ r, b }) => {
    const rows = [['📖 ' + r.title + day(r.t), '']];
    [['❌ 몰랐던 단어', (x) => !x.m && x.c === 'unk'], ['❓ 찍은 것 같은 단어', (x) => !x.m && x.c === 'guess'], ['✅ 외운 단어', (x) => x.m]].forEach(([h, f]) => {
      const l = b.filter(f); if (l.length) rows.push([`${h} ${l.length}개`, ''], ...l.map((x) => [x.w, x.k]));
    });
    rows.set = r.set;
    return rows;
  });
}
// 두 기기의 기록 중 더 많이 한 쪽
const newer = (a, b) => (!a ? b : !b ? a : (b.run - a.run || b.n - a.n) > 0 ? b : a);

const api = { DICT, BASIC, GOAL, roundsOf, lemma, sentences, extract, prompt, parseAnswer, clash, pos, options, newRec, sync, restart, next, answer, progress, advance, verdict, book, sheetRows, newer };
if (typeof module !== 'undefined') module.exports = api; else root.Core = api;
})(this);
