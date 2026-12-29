// node test-coupon.js — 어휘 앱이 발급한 보상 코드를 이레버스가 알아보는지. 두 서버 코드를 가짜 시트 위에서 함께 돌린다.
const fs = require('fs'), vm = require('vm'), crypto = require('crypto'), assert = require('assert');
const dir = __dirname + '/', city = dir + '../ereverse-city/';
const T = (n, f) => { f(); console.log('ok', n); };
const tabs = {};
const sheet = () => { const d = []; return { d, appendRow: (r) => d.push([...r]), setFrozenRows() {}, getLastRow: () => d.length, getLastColumn: () => Math.max(0, ...d.map((r) => r.length)), deleteRow: (n) => d.splice(n - 1, 1),
  getDataRange() { const w = this.getLastColumn(); return { getValues: () => d.map((r) => Array.from({ length: w }, (_, i) => r[i] ?? '')) }; },
  getRange: (r, c, n, m) => ({ getValues: () => d.slice(r - 1, r - 1 + n).map((x) => Array.from({ length: m }, (_, i) => x[c - 1 + i] ?? '')), setValues: (v) => v.forEach((x, i) => x.forEach((y, j) => { d[r - 1 + i][c - 1 + j] = y; })) }) }; };
const g = vm.createContext({ SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: (n) => tabs[n], insertSheet: (n) => (tabs[n] = sheet()) }), flush() {} }, ContentService: { MimeType: {}, createTextOutput: (s) => ({ setMimeType: () => s }) }, LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  Utilities: { getUuid: () => crypto.randomUUID(), DigestAlgorithm: {}, Charset: {}, computeDigest: (a, s) => [...crypto.createHash('sha256').update(s, 'utf8').digest()].map((b) => (b > 127 ? b - 256 : b)) }, PropertiesService: { getScriptProperties: () => ({ getProperty: () => 'pw' }) } });
vm.runInContext(fs.readFileSync(dir + 'apps-script.gs', 'utf8'), g);
const voc = (b) => JSON.parse(g.doPost({ postData: { contents: JSON.stringify(b) } }));
const E = vm.createContext({}); ['core.js', 'local.js'].forEach((f) => vm.runInContext(fs.readFileSync(city + f, 'utf8'), E));
const st = vm.runInContext('EreverseLocal.create(function(){return null},function(){},"tp")', E);
const ere = (b) => JSON.parse(JSON.stringify(E.EreverseCore.handle(st, b)));
const link = (c) => 'https://docs.google.com/spreadsheets/d/' + c.repeat(30) + '/edit#gid=1';

ere({ action: 'addStudents', tpw: 'tp', cls: 1, count: 3 });
const kids = st.rows('students').map((s) => s.no), items = E.EreverseCore.LIST.filter((o) => ['wall', 'roof'].includes(o.step)).slice(0, 2).map((o) => o.id);
let key, code;
T('SHA-256이 표준과 같음', () => { for (const s of ['', 'abc', '한글 시험', 'x'.repeat(55), 'x'.repeat(56), 'y'.repeat(200)]) assert.equal(E.EreverseCore.enc(s, 32), g.enc_(s, 32)); });
T('보상 만들기: 열쇠는 선생님에게만', () => { assert.equal(ere({ action: 'addReward', code: kids[0], title: 'x', mats: { wood: 1 } }).error, 'needteacher'); const r = ere({ action: 'addReward', tpw: 'tp', title: '3차시', mats: { wood: 5, brick: 2 }, items }); key = r.rewards[0].key; assert.equal(key.length, 16); assert(!JSON.stringify(ere({ action: 'state', code: kids[0] })).includes(key.slice(3))); assert(!JSON.stringify(ere({ action: 'state' })).includes(key.slice(3))); });
T('예전 지문 탭에 열쇠 열이 붙고, 밖으로 새지 않음', () => { tabs['지문'] = sheet(); tabs['지문'].appendRow(['id', '제목', '지문', '단어(데이터)', '동형문제 횟수', '저장한 때']); tabs['지문'].appendRow(['v1', '본문', 'text', '[]', 3, '']); assert.equal(JSON.parse(g.doGet()).sets[0].reward, false);
  const s = { id: 'v1', title: '본문', text: 'text', words: [{ w: 'a', k: '가' }], rounds: 3 }; assert.equal(voc({ action: 'save', password: 'pw', set: { ...s, rkey: '짧음' } }).ok, false); assert.equal(voc({ action: 'save', password: 'pw', set: { ...s, rkey: 'ABC' } }).ok, false);
  assert.equal(voc({ action: 'save', password: 'pw', set: { ...s, rkey: key.replace(/(.{4})/g, '$1-') } }).reward, true); assert.equal(voc({ action: 'save', password: 'pw', set: s }).reward, true); assert.equal(tabs['지문'].d[0][6], '이레버스 열쇠'); assert(!g.doGet().includes(key.slice(3))); });
const rec = (phase, c) => ({ set: 'v1', title: '본문', run: 1, n: 3, rounds: 3, phase, words: { a: { d: 'X', c, k: '가' } } });
const ask = (sid, l) => voc({ action: 'code', sid, name: '가나', set: 'v1', link: l });
T('1단계를 마치고 시트 주소를 내야 발급, 다시 물어도 같은 코드', () => { assert.equal(ask('1', link('a')).ok, false); voc({ action: 'record', sid: '1', name: '가나', rec: rec('diag', 'unk') }); assert.equal(ask('1', link('a')).ok, false);
  for (const s of ['1', '2']) voc({ action: 'record', sid: s, name: '가나', rec: { ...rec('learn', 'unk'), n: 4 } }); assert.equal(ask('1', 'https://example.com').ok, false); code = ask('1', link('a')).code; assert.match(code, /^(\w{4}-){2}\w{4}$/); assert.equal(ask('1', '').code, code); });
T('친구 시트 주소는 안 됨, 학생마다 코드가 다름', () => { assert.match(ask('2', link('a')).error, /다른 학생/); assert.notEqual(ask('2', link('b')).code, code); });
T('모르는 단어가 없으면 시트 없이', () => { voc({ action: 'record', sid: '3', name: '가나', rec: rec('done', '') }); assert.equal(ask('3', '').ok, true); });
T('이레버스에서 받기: 재료·아이템이 들어오고 한 번만', () => { assert.equal(ere({ action: 'redeem', code: kids[0], coupon: code.slice(0, -1) + (code.endsWith('A') ? 'B' : 'A') }).error, 'badcoupon');
  const r = ere({ action: 'redeem', code: kids[0], coupon: ' ' + code.toLowerCase().replace(/-/g, ' ') }); assert.equal(r.ok, true); assert.equal(r.grants[0].items.wood, 5); assert.deepEqual(r.gifts.map((x) => x.item).sort(), [...items].sort()); assert(r.lands[r.me]); assert.equal(r.claims.length, 1);
  assert.equal(ere({ action: 'redeem', code: kids[0], coupon: code }).error, 'gotreward'); assert.equal(ere({ action: 'redeem', code: kids[1], coupon: code }).error, 'usedcoupon'); assert.equal(ere({ action: 'redeem', code: kids[0], coupon: ask('2', '').code }).error, 'gotreward'); });
T('마감하면 못 받고, 새 접속 코드를 받아도 기록이 따라감', () => { const id = key.slice(0, 3), c2 = ask('2', '').code; ere({ action: 'setReward', tpw: 'tp', id, open: false }); assert.equal(ere({ action: 'redeem', code: kids[1], coupon: c2 }).error, 'rewardoff'); ere({ action: 'setReward', tpw: 'tp', id, open: true });
  ere({ action: 'newCode', tpw: 'tp', id: 'p0' }); const n = st.rows('students').find((s) => +s.plot === 0).no; assert.notEqual(n, kids[0]); assert.equal(ere({ action: 'redeem', code: n, coupon: c2 }).error, 'gotreward'); assert.equal(ere({ action: 'redeem', code: kids[1], coupon: c2 }).ok, true); });
T('이레버스 배포 파일에 새 규칙이 들어 있음', () => assert(fs.readFileSync(city + 'apps-script.gs', 'utf8').includes(fs.readFileSync(city + 'core.js', 'utf8'))));
