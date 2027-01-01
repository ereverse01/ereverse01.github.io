// 구글 시트 흉내. 체험 모드와 test.js 에서 apps-script.gs 를 그대로 돌리는 데 쓴다.
(function (root) {
  // store: { get(): 저장된 값 또는 null, set(값) }
  function makeServer(code, store, props, fetchText) {
    const db = store.get() || { sheets: {}, props: {} };
    Object.assign(db.props, props);
    const save = () => store.set(db);
    const cache = {};
    // 진짜 시트처럼: 앞의 ' 는 사라지고 글자로 남는다. ' 없이 들어온 수식은 바로 드러나게 오류를 낸다.
    const cell = v => {
      v = String(v);
      if (v[0] === "'") return v.slice(1);
      if (/^[=+]/.test(v)) throw new Error("수식으로 바뀔 값: " + v);
      return v;
    };
    const wrap = name => ({
      getLastRow: () => db.sheets[name].length,
      appendRow: r => { db.sheets[name].push(r.map(cell)); save(); },
      deleteRow: n => { db.sheets[name].splice(n - 1, 1); save(); },
      setFrozenRows() {},
      getRange: (r, c, nr, nc) => ({
        getValues: () => db.sheets[name].slice(r - 1, r - 1 + nr).map(x => Array.from({ length: nc }, (_, i) => x[c - 1 + i] ?? "")),
        setValues: v => { v.forEach((row, i) => row.forEach((x, j) => db.sheets[name][r - 1 + i][c - 1 + j] = cell(x))); save(); }
      })
    });
    const env = {
      SpreadsheetApp: {
        flush() {},
        getActiveSpreadsheet: () => ({
          getSheetByName: n => db.sheets[n] ? wrap(n) : null,
          insertSheet: n => { db.sheets[n] = []; return wrap(n); }
        })
      },
      PropertiesService: { getScriptProperties: () => ({ getProperty: k => db.props[k] ?? null, setProperty: (k, v) => { db.props[k] = v; save(); } }) },
      LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
      CacheService: { getScriptCache: () => ({ get: k => cache[k] ?? null, put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; } }) },
      Utilities: {
        sleep() {},
        getUuid: () => "xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx".replace(/x/g, () => (Math.random() * 16 | 0).toString(16)),
        DigestAlgorithm: {}, Charset: {},
        computeDigest: (a, s) => s, base64Encode: s => "demo:" + s // 체험용이라 암호화하지 않음
      },
      UrlFetchApp: { fetch: (url, opt) => { const r = fetchText(url, opt); return { getResponseCode: () => r.code, getContentText: () => r.text }; } },
      ContentService: {}
    };
    const handle = new Function(...Object.keys(env), code + "\nreturn handle;")(...Object.values(env));
    return { handle: b => JSON.parse(JSON.stringify(handle(JSON.parse(JSON.stringify(b))))), db };
  }
  if (typeof module !== "undefined") module.exports = makeServer; else root.makeServer = makeServer;
})(this);
