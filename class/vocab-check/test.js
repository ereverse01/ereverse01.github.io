// node test.js
const C = require('./core.js'), assert = require('assert');
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const T = (n, f) => { f(); console.log('ok', n); };
const text = `Honeybees communicate through dance. When a scout discovers flowers, she returned to the hive and performed a special movement. Scientists were staring at the hives for decades. Dr. Frisch analyzed the pattern and achieved remarkable success. His achievements changed how managers studied insects. Don't ignore them.`;
const mk = (n) => { const w = C.extract(text, 99).filter((x) => x.k).slice(0, n || 12); return { id: 's', title: 't', rounds: 3, words: w }; };
// know(w, k): 정답을 아는지
function play(rec, set, choose) {
  let c = 0;
  for (;;) { const q = C.next(rec, set, rnd); if (!q) { const was = rec.phase; assert.equal(C.advance(rec), 'done'); if (was === 'diag' && C.book(rec).some((x) => !x.m)) { rec.phase = 'learn'; continue; } return c; }
    assert.equal(new Set(q.opts).size, 4); assert(q.opts.includes(q.w)); if (set.words.length > 1) assert.notEqual((rec.last || []).at(-1), q.w);
    C.answer(rec, q, choose(q, rec)); assert(++c < 5000, '끝나지 않음'); }
}
T('원형 찾기', () => { for (const [a, b] of [['staring', 'stare'], ['studied', 'study'], ['causes', 'cause'], ['stopped', 'stop'], ['children', 'child'], ['hoped', 'hope'], ['achieved', 'achieve'], ['manager', 'manager'], ['honeybees', 'honeybee'], ['genetics', 'genetics']]) assert.equal(C.lemma(a), b); });
T('지문에서 단어 뽑기', () => { const w = C.extract(text, 5).map((x) => x.w); assert(w.includes('achieve') && w.includes('hive')); assert(!w.includes('the') && !w.includes('frisch') && !w.includes('flower')); assert.equal(C.extract(text, 5).filter((x) => x.on).length, 5); });
T('보기: 뜻이 겹치지 않고 매번 다름', () => { const s = mk(); for (const it of s.words) { let prev; for (let i = 0; i < 60; i++) { const o = C.options(it, s.words, rnd, prev, []); const d = o.filter((x) => x !== it.w); assert.equal(o.length, 4);
  for (const x of d) assert(!C.clash({ w: x, k: (s.words.find((y) => y.w === x) || { k: C.DICT.get(x) }).k }, it)); if (prev) assert(!d.some((x) => prev.includes(x))); prev = d; } } });
T('다 아는 학생: 단어장 비어 있고 단어당 2번 (예전 3번 지문도)', () => { const s = mk(), r = C.newRec(s); assert.equal(play(r, s, (q) => q.w), s.words.length * 2); assert.equal(C.book(r).length, 0); assert.equal(r.phase, 'done'); });
T('모르겠어요 → 단어장 → 연습해서 외움', () => { const s = mk(), r = C.newRec(s); const bad = s.words[2].w; play(r, s, (q, rec) => (q.w === bad && rec.phase === 'diag' ? null : q.w)); const b = C.book(r); assert.deepEqual(b.map((x) => [x.w, x.c, x.m, x.p]), [[bad, 'unk', 1, 'OO']]); });
T('처음만 맞힘 → 찍음', () => { const s = mk(), r = C.newRec(s), g = s.words[0].w; play(r, s, (q, rec) => (q.w === g && rec.phase === 'diag' && rec.words[g].d ? q.opts.find((x) => x !== g) : q.w)); assert.equal(C.book(r)[0].c, 'guess'); assert.equal(r.words[g].d, 'OX'); });
T('연습에서 틀리면 연속이 처음부터', () => { const s = mk(), r = C.newRec(s), g = s.words[0].w; let n = 0; play(r, s, (q, rec) => (q.w !== g ? q.w : rec.phase === 'diag' ? null : ++n === 2 ? null : q.w)); assert.equal(r.words[g].p, 'O?OO'); });
T('마구 찍는 학생: 거의 다 걸러짐', () => { let known = 0, all = 0; for (let i = 0; i < 200; i++) { const s = mk(), r = C.newRec(s); for (let q; (q = C.next(r, s, rnd));) C.answer(r, q, q.opts[Math.floor(rnd() * 4)]); for (const x of s.words) { all++; known += C.verdict(r, r.words[x.w]) === 'known'; } } console.log('   찍어서 통과', (known / all * 100).toFixed(1) + '%'); assert(known / all < 0.09); });
T('모르면 바로 단어장: 한 번만 묻고 연습 없이 끝', () => { for (const n of [1, 2]) { const s = { ...mk(), rounds: n }, r = C.newRec(s); let c = 0; for (let q; (q = C.next(r, s, rnd)); c++) C.answer(r, q, null); assert.equal(c, s.words.length); assert.equal(C.advance(r), 'done'); assert.equal(C.book(r).length, c); const k = C.newRec(s); for (c = 0; ; c++) { const q = C.next(k, s, rnd); if (!q) break; C.answer(k, q, q.w); } assert(c <= s.words.length * n + 2); } });
T('단어 1~3개도 됨', () => { for (const n of [1, 2, 3]) { const s = mk(n); play(C.newRec(s), s, (q, rec) => (rec.phase === 'diag' ? null : q.w)); } });
T('다시 하기·단어 바뀜', () => { const s = mk(), r = C.newRec(s), g = s.words[0].w; play(r, s, (q, rec) => (q.w === g && rec.phase === 'diag' ? null : q.w)); C.restart(r, s); assert.equal(r.run, 2); play(r, s, (q) => q.w); assert.equal(C.book(r).length, 1); assert.equal(C.book(r)[0].m, 1);
  const s2 = { ...s, words: [...s.words.slice(1), { w: 'zeal', k: '열의' }] }; C.sync(r, s2); assert.equal(r.phase, 'diag'); assert(r.words[g]); play(r, s2, (q) => q.w); assert.equal(r.phase, 'done'); });
T('기록 고르기', () => { assert.equal(C.newer({ run: 1, n: 9 }, { run: 2, n: 0 }).run, 2); assert.equal(C.newer(null, 3), 3); });
T('Claude 답 읽기', () => { const src = "It was waiting to berevealed. We don't see the things that______.\nOur inherent giftsare hidden.";
  const a = "여기 있어요\n```\n[지문]\nIt was waiting to be revealed. We don’t see the things that ____.\nOur inherent gifts are hidden.\n[단어]\nrevealed = reveal = 드러내다\n- inherent = inherent = 타고난, 고유한\n3. hidden = 숨겨진\nrevealed = reveal = 중복\n```\n";
  const r = C.parseAnswer(a, src); assert.equal(r.fixed, 'yes'); assert(r.text.includes('be revealed')); assert.deepEqual(r.words.map((x) => [x.w, x.k]), [['reveal', '드러내다'], ['inherent', '타고난, 고유한'], ['hide', '숨겨진']]); assert(r.words[1].s.startsWith('Our'));
  const bad = C.parseAnswer(a.replace('waiting', 'ready'), src); assert.equal(bad.fixed, 'no'); assert.equal(bad.text, src); });
T('구글 시트에 쌓을 줄', () => { const w = (c, m) => ({ k: '뜻', c, m, d: 'X', p: '' });
  const g = C.sheetRows([{ title: '나중', t: 2e12, words: { b: w('unk', 0) } }, { title: '먼저', t: 1e12, words: { a: w('guess', 0), c: w('unk', 1), z: w('', 0) } }, { title: '다 앎', words: { q: w('', 0) } }]);
  assert.equal(g.length, 2); assert(g[0][0][0].startsWith('📖 먼저 (2001-')); assert.deepEqual(g[0].slice(1).map((x) => x[0]), ['❓ 찍은 것 같은 단어 1개', 'a', '✅ 외운 단어 1개', 'c']); });
