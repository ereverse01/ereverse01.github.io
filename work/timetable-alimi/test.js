// node test.js : 가짜 시간표로 계산 시험
const T = require('./core.js'), A = require('assert');
const st = {
  data: { teachers: ['다'], rangeNotes: [], dayInfo: { '2027-01-06': { note: '', events: [], excluded: ['다'], maxP: 6 }, '2027-01-07': { note: '', events: [{ text: '행사', periods: [1, 2, 3, 4, 5, 6] }], excluded: [], maxP: 6 }, '2027-01-08': { note: '', events: [{ text: '종업식', periods: [1, 2, 3, 4] }], excluded: [], maxP: 4 } },
    lessons: [{ date: '2027-01-06', p: 1, place: '2반', teacher: '다' }] },
  g12: { teachers: ['가', '나'], cols: [{ key: '1-1', label: '1-1', cls: '1' }], maxP: { 수: 7, 목: 7, 금: 4 }, lessons: [{ dow: '수', p: 2, col: '1-1', subject: '영어', teacher: '가' }, { dow: '목', p: 5, col: '1-1', subject: '국어', teacher: '나' }] }, cal: {}, chg: {} };
A.equal(T.myDay(st, '가', '2027-01-06').rows[2][0].cls, '1-1');
A.equal(T.myDay(st, '다', '2027-01-06').rows[1][0].cls, '3-2');
A.ok(T.myDay(st, '다', '2027-01-06').notes.includes('당일수업제외명단'));
A.equal(T.myDay(st, '다', '2027-01-07').n, 0);
A.ok(T.myDay(st, '가', '2027-01-08').off);
const a = T.snapshot(st, '가', '2027-01-06'), b0 = T.snapshot(st, '나', '2027-01-06');
st.chg = { '2027-01-06': { '2|a:1-1': { s: '영어', t: '나', bo: '가' } }, '2027-01-07': { '1|c:2반': { s: '담임', t: '라', h: 1 }, '5|a:1-1': { s: '', t: '', x: 1 } } };
const g = T.myDay(st, '가', '2027-01-06').rows[2][0]; A.ok(g.out); A.equal(g.by, '나');
A.equal(T.myDay(st, '나', '2027-01-06').rows[2][0].mark, '보강');
A.equal(T.myDay(st, '라', '2027-01-07').rows[1][0].cls, '3-2');
A.equal(T.myDay(st, '나', '2027-01-07').n, 0);
A.ok(T.teachers(st).includes('라'));
A.deepEqual(T.diff(a, T.snapshot(st, '가', '2027-01-06')).map(T.changeText), ['1/6(수) 2교시: 1-1 영어 수업이 빠졌어요']);
A.equal(T.diff(b0, T.snapshot(st, '나', '2027-01-06')).length, 2);
A.equal(T.diff(a, a).length, 0);
A.equal(T.school('2027-01-09'), '2027-01-11'); A.equal(T.school('2027-01-10', -1), '2027-01-08');
A.deepEqual(T.classes(st).map(c => c.label), ['1-1', '3-2']);
A.equal(T.homeOf(st, '라'), 'c:2반'); A.equal(T.homeOf(st, '가'), '');
A.equal(T.classDay(st, 'c:2반', '2027-01-07').rows[1].t, '라');
A.equal(T.classDay(st, 'a:1-1', '2027-01-06').rows[2].mark, '보강');
A.ok(T.classDay(st, 'c:2반', '2027-01-08').off);
const tm = ['08:20', '09:20', '10:20'], rw = { 1: [{ cls: '1-1', s: '' }], 2: [{ cls: '1-2', s: '', out: true }], 3: [{ cls: '1-3', s: '영어' }] };
A.deepEqual(T.nextInfo(rw, tm, 50, 480), { kind: 'next', p: 1, cls: '1-1', min: 20 });
A.deepEqual(T.nextInfo(rw, tm, 50, 510), { kind: 'now', p: 1, cls: '1-1', min: 40 });
A.deepEqual(T.nextInfo(rw, tm, 50, 550), { kind: 'next', p: 3, cls: '1-3 영어', min: 70 });
A.equal(T.nextInfo(rw, tm, 50, 670).kind, 'done'); A.equal(T.nextInfo({}, tm, 50, 0).kind, 'none');
// 배치: 겹치면 아래로 밀고, 없는 카드는 빈자리에
const G = require('./layout.js');
const L = G.settle({ a: { x: 0, y: 0, w: 6, h: 4 }, b: { x: 3, y: 2, w: 6, h: 4 }, c: { x: 9, y: 0, w: 3, h: 2 } }, 'b');
A.deepEqual(L.b, { x: 3, y: 2, w: 6, h: 4 }); A.equal(L.a.y, 6); A.equal(L.c.y, 0); A.ok(!G.anyHit(L));
const F = G.fill({ a: { x: 0, y: 0, w: 4, h: 4 } }, ['a', 'b', 'c', 'd'], { a: [4, 4], b: [4, 4], c: [4, 4], d: [12, 2] });
A.ok(!G.anyHit(F)); A.equal(F.b.x, 4); A.equal(F.d.y, 4);
// 확인하지 않은 알림 합치기: 뺐다가 다시 넣어도 알림이 사라지지 않음
const nd = { d: '2026-12-30', p: 2 };
let nw = T.addNews([], [{ ...nd, from: '3-5', to: '' }]); nw = T.addNews(nw, [{ ...nd, from: '', to: '3-5' }]); A.deepEqual(nw, [{ ...nd, from: '3-5', to: '3-5' }]); A.match(T.changeText(nw[0]), /3-5 수업으로 되돌아왔어요/);
nw = T.addNews(T.addNews([], [{ ...nd, from: '', to: '3-5' }]), [{ ...nd, from: '3-5', to: '' }]); A.match(T.changeText(nw[0]), /취소됐어요/); nw = T.addNews(nw, [{ ...nd, from: '', to: '1-2' }]); A.match(T.changeText(nw[0]), /1-2 수업이 생겼어요/); A.equal(nw.length, 1);
// 스킨: 글자가 바탕에서 잘 보이는지 (명암비 4.5 이상)
const SK = require('./skins.js').SKINS, rgb = (h, under) => { const x = i => parseInt(h.substr(i, 2), 16), a = h.length > 7 ? x(7) / 255 : 1; return [1, 3, 5].map((i, k) => x(i) * a + (under ? under[k] : 255) * (1 - a)); };
const lum = c => { const f = c.map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return f[0] * .2126 + f[1] * .7152 + f[2] * .0722; }, cr = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
const weak = []; Object.entries(SK).filter(([, k]) => k.v).forEach(([id, k]) => { const v = { chg: '#fff0d6', chgInk: '#8a4b00', ...k.v }, bg = rgb(v.bg), card = rgb(v.card, bg), soft = rgb(v.soft, card), pop = rgb(v.pop || v.card, bg), main = rgb(v.main), on = rgb(v.on || v.card), chg = rgb(v.chg);
  [['ink', v.ink, 'card', card], ['ink', v.ink, 'bg', bg], ['ink', v.ink, 'soft', soft], ['ink', v.ink, 'chg', chg], ['sub', v.sub, 'card', card], ['sub', v.sub, 'bg', bg], ['sub', v.sub, 'soft', soft], ['main', v.main, 'card', card], ['main', v.main, 'soft', soft], ['main', v.main, 'pop', pop], ['chgInk', v.chgInk, 'chg', chg]].forEach(([a, x, b, y]) => { const r = cr(rgb(x), y); if (r < 4.5) weak.push(id + ' ' + a + '/' + b + ' ' + r.toFixed(2)); }); const r = cr(on, main); if (r < 4.5) weak.push(id + ' on/main ' + r.toFixed(2)); });
A.deepEqual(weak, []); A.ok(Object.keys(SK).length >= 17);
// 아이콘: 스킨이 고른 스타일이 있고, 스타일마다 모든 그림이 그려지는지
const IC = require('./icons.js'); Object.entries(SK).forEach(([k, s]) => A.ok(s.a || IC.STYLES[s.i], k)); A.equal(new Set(Object.values(SK).map(s => s.i).filter(Boolean)).size, Object.keys(IC.STYLES).length);
for (const s of Object.keys(IC.STYLES)) for (const a of Object.keys(IC.ART)) for (const d of [true, false]) { const x = IC.draw(s, a, d); A.ok(!/NaN/.test(IC.draw(s, a, d, '#000'))); A.ok(x.length > 200 && !/NaN|undefined|"D"|"C"/.test(x), s + ' ' + a); }
const wid = Function('return ' + require('fs').readFileSync(__dirname + '/index.html', 'utf8').match(/const WIDGETS = (\{.*?\});/)[1])(); Object.keys(wid).forEach(k => A.ok(IC.ART[k], '아이콘 없는 카드: ' + k));
// 시계: 모든 시각에서 그려지는지
const CK = require('./clocks.js'); for (const k of Object.keys(CK.LIST)) for (let h = 0; h < 24; h++) for (const m of [0, 7, 30, 59]) A.ok(!/NaN|undefined/.test(CK.draw(k, new Date(2026, 2, 4, h, m, 9), '', h % 2 ? { f: .5, t: '3교시' } : null)), k);
A.match(CK.draw('word', new Date(2026, 2, 4, 14, 20), ''), /오후.*두 시 이십 분/); A.match(CK.draw('word', new Date(2026, 2, 4, 0, 11), ''), /열두 시 십일 분/);
// 명렬
const R = require('./roster.js');
let q = R.fromRows([['2026학년도 명렬', '', ''], ['번호', '성명', '비고'], ['2', '홍 길동', ''], ['1', '김가나', '회장'], ['', '', '']]);
A.deepEqual(q.head, ['번호', '성명', '비고']); A.equal(q.rows.length, 2); A.equal(q.rows[0][q.name], '김가나');
q = R.fromRows([['1', '김가나'], ['2', '이다라']]); A.equal(q.name, 1); A.equal(q.no, 0); A.equal(q.rows.length, 2);
A.throws(() => R.fromRows([['1', '2']]));
A.deepEqual(R.csv('번호,이름\r\n1,"김, 가"\r\n'), [['번호', '이름'], ['1', '김, 가']]);
// 전체 반 파일에서 담임반 고르기
const S = (t, r) => Object.assign(r, { title: t }), H = ['학년', '반', '번호', '이름'], nm = x => x.rows.map(r => r[x.name]).join();
const B = [S('명렬', [['전체 명렬'], H, ['1', '1', '2', '가나다'], ['', '', '1', '나다라'], ['1', '2', '1', '다라마'], ['2', '1', '1', '라마바'], ['1', '12', '1', '마바사']])];
A.equal(nm(R.pick(B, '1-1')), '나다라,가나다'); A.equal(nm(R.pick(B, '2-1')), '라마바'); A.equal(nm(R.pick(B, '1-12')), '마바사');
A.throws(() => R.pick(B, '3-1'), /3-1반이 없어요/); A.throws(() => R.pick(B, ''), /담임반을 먼저/);
const Q = [S('1-1', [['번호', '이름'], ['1', '가나다']]), S('1학년 2반', [['번호', '이름'], ['1', '다라마']]), S('안내', [['글']])];
A.equal(nm(R.pick(Q, '1-2')), '다라마'); A.equal(nm(R.pick([S('Sheet1', [['학번', '이름'], ['10301', '가나다'], ['11201', '나다라'], ['1402', '다라마']])], '1-12')), '나다라');
A.equal(nm(R.pick([S('Sheet1', [['학번', '이름'], ['1301', '가나다'], ['1402', '다라마']])], '1-4')), '다라마');
A.equal(nm(R.pick([S('2학년', [['반', '번호', '이름'], ['1', '1', '가나다'], ['2반', '1', '나다라']])], '2-2')), '나다라');
A.throws(() => R.pick([S('Sheet1', [['반', '번호', '이름'], ['1', '1', '가나다']])], '1-1'), /학년/);
const NN = ['번호', '성명(한글)', '번호', '성명(한글)'];
A.equal(nm(R.pick([S('a', [['1학년 1반'], NN, ['1', '가나다', '3', '나다라'], ['2', '다라마', '4', '라마바']])], '1-1')), '가나다,다라마,나다라,라마바');   // 한 반이 두 줄로
A.equal(nm(R.pick([S('a', [['1학년 1반', '', '1학년 2반', ''], NN, ['1', '가나다', '1', '나다라'], ['2', '다라마', '', '']])], '1-2')), '나다라');   // 반이 옆으로 나란히
A.throws(() => R.pick([S('a', [NN, ['1', '가나다', '1', '나다라'], ['2', '다라마', '2', '라마바']])], '1-1'), /몇 반인지/);
const V = [['2026학년도 1학년 1반 명렬', '', ''], ['번호', '이름', '비고'], ['1', '가나다', '1-3에서 옴'], ['2', '나다라', ''], ['합계', '2명', ''], ['1학년 2반 (담임 홍길동)', '', ''], ['번호', '이름', '비고'], ['1', '다라마', ''], ['번호', '이름', '비고'], ['2', '라마바', '']];
A.equal(nm(R.pick([S('Sheet1', V)], '1-1')), '가나다,나다라'); A.equal(nm(R.pick([S('Sheet1', V)], '1-2')), '다라마,라마바');   // 위아래로 이어짐, 쪽마다 머리글
A.throws(() => R.pick([S('Sheet1', [['번호', '이름'], ['1', '가나다'], ['2', '나다라'], ['번호', '이름'], ['1', '다라마'], ['2', '라마바']])], '1-1'), /몇 반인지/);
const C = [['2학년 명렬표'], ['번호', '1반', '2반', '10반'], ['1', '가나다', '나다라', '다라마'], ['2', '라마바', '', '마바사']];
A.equal(nm(R.pick([S('Sheet1', C)], '2-10')), '다라마,마바사'); A.equal(R.pick([S('Sheet1', C)], '2-1').rows[1][0], '2'); A.throws(() => R.pick([S('Sheet1', C)], '2-3'), /2-3반이 없어요/);   // 반마다 한 열
A.equal(nm(R.pick([S('Sheet1', [['1. 가나다'], ['2. 나다라']])], '')), '가나다,나다라'); A.equal(nm(R.pick([S('Sheet1', [['10301', '가나다'], ['10402', '나다라'], ['10403', '다라마']])], '1-4')), '나다라,다라마');
A.throws(() => R.pick([S('1학년 5반 명렬', [['번호', '이름'], ['1', '가나다']])], '1-3'), /1-3반이 없어요/); A.throws(() => R.pick([S('Sheet1', [['1학년 5반'], ['번호', '이름'], ['1', '가나다']])], '1-3'), /1-3반이 없어요/);
A.equal(R.pick([S('2023-12-1', [['2026학년도 1학기 명렬 (2026-1학기)'], ['번호', '이름', '성별', '보호자 성명'], ['1', '가나다', '남', '나나나'], ['2', '나다라', '여', '다다다']])], '1-3').cls, '');
A.equal(nm(R.pick([S('Sheet1', [['번호', '이름'], ['1', '가나다']])], '1-1')), '가나다');
A.deepEqual(R.changes(R.pick(Q, '1-1'), R.pick(Q, '1-2')), { add: ['다라마'], out: ['가나다'] });
// 담당교과 명렬 (반별 / 한 덩어리)
let grp = R.groups(B); A.deepEqual(grp.classes.map(x => x.cls), ['1-1', '1-2', '1-12', '2-1']); A.ok(grp.multi && grp.small); A.equal(grp.wholes.length, 1); A.equal(grp.wholes[0].rows.length, 5); A.equal(grp.wholes[0].rows[0][grp.wholes[0].head.indexOf('학급')], '1-1');
grp = R.groups(Q); A.deepEqual(grp.classes.map(x => x.cls), ['1-1', '1-2']); A.ok(!grp.multi);
grp = R.groups([S('영어A', [['연번', '학번', '이름'], ['1', '10301', '가나다'], ['2', '10402', '나다라']])]); A.ok(grp.small); A.equal(nm(grp.wholes[0]), '가나다,나다라'); A.ok(grp.wholes[0].head.includes('학번')); A.equal(grp.wholes[0].title, '영어A');
grp = R.groups([S('물리', [['반', '번호', '이름'], ['1', '3', '가나다'], ['2', '3', '나다라']])]); A.equal(grp.classes.length, 1); A.ok(grp.wholes[0].mix); A.equal(grp.wholes[0].rows.length, 2);   // 학년을 몰라도 한 명렬로는 읽음
grp = R.groups([S('Sheet1', [['번호', '이름'], ['1', '가나다'], ['2', '나다라']])]); A.equal(grp.classes.length, 1); A.equal(grp.classes[0].cls, '');
A.throws(() => R.groups([S('빈 시트', [['글']])]));
A.equal(R.pick([S('1-1', [['연번', '번호', '이름'], ['1', '2', '가나다'], ['2', '1', '나다라']])], '1-1').rows[0][2], '나다라');   // 연번보다 번호
// 엑셀로 내보내기: 묶음 파일 모양과 특수 글자
const xo = Buffer.from(R.toXlsx([['이름', '메모'], ['가나다', '=1+1 <b>&\u0001'], [3, '둘\n줄']], [10, 20], '학생 메모')), xt = xo.toString();
A.equal(xo.readUInt32LE(0), 0x04034b50); A.equal(xo.readUInt16LE(xo.length - 12), 6); A.equal(xo.readUInt32LE(xo.readUInt32LE(xo.length - 6)), 0x02014b50);
A.ok(xt.includes('=1+1 &lt;b&gt;&amp;</t>') && xt.includes('<v>3</v>') && xt.includes('둘\n줄') && !xt.includes('<f>'));
// 담당자가 정한 교시 시각
const bs = { ...st, bell: { base: { times: ['08:30'], len: 45 }, days: { '2027-01-07': { times: ['09:00'], len: 40, label: '단축수업' } } } };
A.equal(T.bellOf(st, '2027-01-07').len, 50); A.equal(T.bellOf(bs, '2027-01-06').times[0], '08:30'); A.equal(T.bellOf(bs, '2027-01-07').label, '단축수업'); A.equal(T.bellOf(null, 'x').times.length, 8);
const F0 = { a: { x: 0, y: 0, w: 4, h: 4 }, b: { x: 0, y: 4, w: 2, h: 5 }, c: { x: 2, y: 4, w: 4, h: 5 } };
A.deepEqual(G.starter(F0, ['a', 'b', 'c'], {}), F0); A.equal(G.starter(F0, ['b', 'c'], {}).b.y, 0); A.ok(!G.anyHit(G.starter(F0, ['c', 'z'], { z: [4, 4] }))); A.equal(F0.b.y, 4);
// 잘게 바뀌는 크기와 가장자리 맞춤
A.equal(G.clamp({ x: 0, y: 0, w: 3.3, h: 5.6 }).w, 3.3125); A.equal(G.clamp({ x: 0, y: 0, w: 3.3, h: 5.6 }).h, 5.5); A.equal(G.clamp({ x: 0, y: 0, w: .2, h: 4 }).w, 1);
A.equal(G.snap({ x: 0, y: 0, w: 3.95, h: 4 }, [{ x: 4, y: 0, w: 4, h: 4 }], true, .08, .3).w, 4); A.equal(G.snap({ x: 0, y: 0, w: 3.7, h: 4 }, [{ x: 4, y: 0, w: 4, h: 4 }], true, .08, .3).w, 3.7);
A.equal(G.snap({ x: 4.05, y: 6, w: 3, h: 4 }, [{ x: 0, y: 0, w: 4, h: 4 }], false, .08, .3).x, 4); A.equal(G.snap({ x: 8.97, y: 6, w: 3, h: 4 }, [], false, .08, .3).x, 9);
console.log('모두 통과');
