// TV(아이패드)와 휴대폰을 잇는 실시간 연결.
// Firebase Realtime Database 주소가 있으면 Firebase를, 없거나 ?local=1 이면
// 같은 브라우저 안에서만 통하는 연습용 저장소를 쓴다.
import { DEFAULT_DB } from './firebase-config.js?v=20261219j';

const FB = '10.12.2';

// Firebase 콘솔에서 복사한 설정 덩어리나 주소만 붙여 넣어도 주소를 찾아낸다.
export function parseDb(text) {
  const s = String(text || '').trim();
  const m = s.match(/https:\/\/[a-z0-9.-]+\.(?:firebaseio\.com|firebasedatabase\.app)/i);
  return m ? m[0] : '';
}

export function defaultDb() { return parseDb(DEFAULT_DB); }

export async function connect(dbUrl, { local = false } = {}) {
  if (!local && dbUrl) return connectFirebase(dbUrl);
  return connectLocal();
}

async function connectFirebase(databaseURL) {
  const { initializeApp } = await import(`https://www.gstatic.com/firebasejs/${FB}/firebase-app.js`);
  const D = await import(`https://www.gstatic.com/firebasejs/${FB}/firebase-database.js`);
  const app = initializeApp({ databaseURL }, 'xmas-' + Math.random().toString(36).slice(2));
  const db = D.getDatabase(app);
  const r = p => D.ref(db, p);
  return {
    mode: 'firebase',
    TS: () => D.serverTimestamp(),
    set: (p, v) => D.set(r(p), v),
    update: (p, v) => D.update(r(p), v),
    remove: p => D.remove(r(p)),
    get: async p => (await D.get(r(p))).val(),
    on: (p, cb) => D.onValue(r(p), s => cb(s.val())),
    onConnected: cb => D.onValue(r('.info/connected'), s => cb(!!s.val())),
  };
}

// ---- 연습용: localStorage에 저장하고 탭끼리 storage 이벤트로 알린다 ----
function connectLocal() {
  const KEY = 'xmas-slot-local-db';
  const SENT = '__ts__';
  const listeners = new Set();
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  const parts = p => p.split('/').filter(Boolean);
  const at = (tree, p) => parts(p).reduce((o, k) => (o == null ? null : o[k] ?? null), tree);
  const fill = v => {
    if (v === SENT) return Date.now();
    if (v && typeof v === 'object') { const o = Array.isArray(v) ? [] : {}; for (const k in v) o[k] = fill(v[k]); return o; }
    return v;
  };
  const prune = o => { if (o && typeof o === 'object') for (const k in o) { if (o[k] == null) delete o[k]; else prune(o[k]); } return o; };
  const write = (p, v, merge) => {
    const tree = read();
    const ks = parts(p);
    let o = tree;
    ks.slice(0, -1).forEach(k => { if (!o[k] || typeof o[k] !== 'object') o[k] = {}; o = o[k]; });
    const last = ks[ks.length - 1];
    v = fill(v);
    if (merge) { o[last] = o[last] && typeof o[last] === 'object' ? o[last] : {}; for (const k in v) { const sub = parts(k); let t = o[last]; sub.slice(0, -1).forEach(s => { t[s] = t[s] && typeof t[s] === 'object' ? t[s] : {}; t = t[s]; }); t[sub[sub.length - 1]] = v[k]; } }
    else if (v == null) delete o[last];
    else o[last] = v;
    localStorage.setItem(KEY, JSON.stringify(prune(tree)));
    notify();
    return Promise.resolve();
  };
  const notify = () => { const t = read(); listeners.forEach(l => l.fire(t)); };
  addEventListener('storage', e => { if (e.key === KEY) notify(); });
  return {
    mode: 'local',
    TS: () => SENT,
    set: (p, v) => write(p, v, false),
    update: (p, v) => write(p, v, true),
    remove: p => write(p, null, false),
    get: async p => at(read(), p),
    on: (p, cb) => {
      let last;
      const l = { fire: t => { const v = at(t, p); const j = JSON.stringify(v); if (j !== last) { last = j; cb(v); } } };
      listeners.add(l); l.fire(read());
      return () => listeners.delete(l);
    },
    onConnected: cb => cb(true),
  };
}
