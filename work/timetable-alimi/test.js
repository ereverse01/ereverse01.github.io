// node test.js : 가짜 시간표로 계산 시험
const T = require('./core.js'), A = require('assert');
const st = {
  data: { teachers: ['다'], rangeNotes: [], dayInfo: { '2027-01-06': { note: '', events: [], excluded: ['다'], maxP: 6 }, '2027-01-07': { note: '', events: [{ text: '행사', periods: [1, 2, 3, 4, 5, 6] }], excluded: [], maxP: 6 }, '2027-01-08': { note: '', events: [{ text: '종업식', periods: [1, 2, 3, 4] }], excluded: [], maxP: 4 } },
    lessons: [{ date: '2027-01-06', p: 1, place: '2반', teacher: '다' }] },
  g12: { teachers: ['가', '나'], cols: [{ key: '1-1', label: '1-1' }], maxP: { 수: 7, 목: 7, 금: 4 }, lessons: [{ dow: '수', p: 2, col: '1-1', subject: '영어', teacher: '가' }, { dow: '목', p: 5, col: '1-1', subject: '국어', teacher: '나' }] }, cal: {}, chg: {} };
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
console.log('모두 통과');
