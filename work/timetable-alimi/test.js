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
A.throws(() => R.pick([S('a', [['번호', '이름', '번호', '이름'], ['1', '가나다', '2', '나다라']])], '1-1'), /여러 개/);
A.equal(nm(R.pick([S('Sheet1', [['번호', '이름'], ['1', '가나다']])], '1-1')), '가나다');
A.deepEqual(R.changes(R.pick(Q, '1-1'), R.pick(Q, '1-2')), { add: ['다라마'], out: ['가나다'] });
// 담당자가 정한 교시 시각
const bs = { ...st, bell: { base: { times: ['08:30'], len: 45 }, days: { '2027-01-07': { times: ['09:00'], len: 40, label: '단축수업' } } } };
A.equal(T.bellOf(st, '2027-01-07').len, 50); A.equal(T.bellOf(bs, '2027-01-06').times[0], '08:30'); A.equal(T.bellOf(bs, '2027-01-07').label, '단축수업'); A.equal(T.bellOf(null, 'x').times.length, 8);
const F0 = { a: { x: 0, y: 0, w: 4, h: 4 }, b: { x: 0, y: 4, w: 2, h: 5 }, c: { x: 2, y: 4, w: 4, h: 5 } };
A.deepEqual(G.starter(F0, ['a', 'b', 'c'], {}), F0); A.equal(G.starter(F0, ['b', 'c'], {}).b.y, 0); A.ok(!G.anyHit(G.starter(F0, ['c', 'z'], { z: [4, 4] }))); A.equal(F0.b.y, 4);
console.log('모두 통과');
