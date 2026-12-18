'use strict';
/* ============================================================
   별메모장 — 구글 로그인 + 내 구글 드라이브('별메모장' 폴더) 동기화
   파일: n.{페이지 id}.json = 페이지 한 장, img.{번호} = 사진 한 장
   drive.file 권한: 이 앱이 만든 파일만 볼 수 있어요 (다른 드라이브 파일은 못 봐요).
   index.html 의 S, cfg, DB 등을 함께 씁니다 (실행할 때만 참조).
   ============================================================ */
const CONF = window.STAR_CONFIG || {};
const SESSION_KEY = 'smemo.session';
const SCOPE = 'https://www.googleapis.com/auth/drive.file';
const POLL_MS = 10000;
const GAPI = 'https://www.googleapis.com/';
const FOLDER_NAME = '별메모장';
const configured = () => !!CONF.clientId;
const syncOn = () => !!(S.user && !cfg.localOnly);
const loadSession = () => { try { return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch (e) { return null; } };
const saveSession = s => { try { s ? localStorage.setItem(SESSION_KEY, JSON.stringify(s)) : localStorage.removeItem(SESSION_KEY); } catch (e) {} };
const failure = (code, message) => Object.assign(new Error(message || code), { code });
const timed = (url, opt = {}, ms = 45000) => fetch(url, Object.assign({ signal: AbortSignal.timeout(ms) }, opt));

/* ---------- 구글 로그인 (토큰 1시간짜리 · 서버 필요 없음) ---------- */
async function accessToken() {
  const s = loadSession();
  if (!s || !s.t || s.exp - Date.now() < 60000) throw failure('relogin', '구글에 다시 로그인해 주세요 (1시간마다 필요해요)');
  return s.t;
}
const redirectUri = () => new URL('oauth.html', location.origin + location.pathname).href;
const PENDING_KEY = 'smemo.login';
const rand = n => [...crypto.getRandomValues(new Uint8Array(n))].map(x => x.toString(16).padStart(2, '0')).join('');
async function startLogin() {
  if (!configured()) { toast('구글 연결 설정이 아직 안 되어 있어요'); return; }
  if (/KAKAOTALK|NAVER\(inapp|Instagram|FBAN|FBAV|Line\//i.test(navigator.userAgent)) { alert('카톡 같은 앱 안에서는 구글 로그인이 막혀요. 크롬이나 사파리에서 열어 주세요.'); return; }
  const nonce = rand(12);
  // PC 프로그램: 구글 로그인은 프로그램 속 화면에서 막히므로 기본 브라우저에서 로그인하고, 결과만 이 컴퓨터 안에서 돌려받음
  const port = host ? await askHost('loginstart', 'loginport:') : '';
  const state = port ? `pc.${port}.${nonce}` : `web.${nonce}`;
  localStorage.setItem(PENDING_KEY, JSON.stringify({ state }));
  const prev = loadSession();
  const q = { client_id: CONF.clientId, redirect_uri: redirectUri(), response_type: 'token', scope: SCOPE, state };
  if (prev && prev.email) q.login_hint = prev.email;
  const url = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams(q);
  if (port) { host.postMessage('openlogin:' + url); toast('열린 인터넷 창에서 구글 로그인을 마쳐 주세요'); }
  else location.assign(url);
}
function askHost(message, prefix) {
  return new Promise(resolve => {
    const done = v => { clearTimeout(t); host.removeEventListener('message', on); resolve(v); };
    const on = e => { if (typeof e.data === 'string' && e.data.startsWith(prefix)) done(e.data.slice(prefix.length)); };
    const t = setTimeout(() => done(''), 3000);
    host.addEventListener('message', on); host.postMessage(message);
  });
}
// 로그인 뒤 돌아온 값(access_token, state) 처리
async function finishLogin(query) {
  const p = new URLSearchParams(query);
  let pend = null; try { pend = JSON.parse(localStorage.getItem(PENDING_KEY) || 'null'); } catch (e) {}
  if (!pend || p.get('state') !== pend.state) return;
  localStorage.removeItem(PENDING_KEY);
  if (p.get('error') || !p.get('access_token')) { toast('로그인을 취소했어요'); return; }
  if (!(p.get('scope') || '').split(' ').includes(SCOPE)) { toast('드라이브 사용에 체크해야 쓸 수 있어요. 다시 눌러서 체크해 주세요.'); return; }
  setStatus('syncing');
  try {
    const token = p.get('access_token');
    const r = await timed(GAPI + 'drive/v3/about?fields=user(emailAddress)', { headers: { Authorization: 'Bearer ' + token } });
    if (!r.ok) throw failure('auth', '계정 확인 오류 ' + r.status);
    const email = (await r.json()).user.emailAddress;
    saveSession({ t: token, exp: Date.now() + (Number(p.get('expires_in')) || 3600) * 1000, email });
    await onUser({ email });
  } catch (e) { console.warn(e); setStatus('auth', e.message); toast('로그인하지 못했어요: ' + e.message); }
}

/* ---------- 구글 드라이브 ---------- */
let FOLDER_ID = '';
const FILE_ID = new Map();   // 파일 이름 → 드라이브 파일 id
async function api(path, opt = {}, tries = 0) {
  const headers = Object.assign({}, opt.headers, { Authorization: 'Bearer ' + await accessToken() });
  const r = await timed(path.startsWith('http') ? path : GAPI + path, Object.assign({}, opt, { headers }));
  if (r.status === 401) { const s = loadSession(); if (s) saveSession(Object.assign({}, s, { exp: 0 })); throw failure('relogin', '구글에 다시 로그인해 주세요'); }
  if (r.status === 429 && tries < 3) {   // 너무 자주 요청함 → 잠깐 쉬었다가
    await new Promise(ok => setTimeout(ok, (Number(r.headers.get('Retry-After')) || 2) * 1000));
    return api(path, opt, tries + 1);
  }
  if (!r.ok) {
    const text = await r.text().catch(() => '');
    if (text.includes('storageQuotaExceeded')) throw failure('quota', '구글 드라이브 저장 공간이 가득 찼어요');
    if (r.status === 403 && /rateLimit/i.test(text) && tries < 3) { await new Promise(ok => setTimeout(ok, 2000 * (tries + 1))); return api(path, opt, tries + 1); }
    if (r.status === 403 && /insufficient|scope/i.test(text)) throw failure('relogin', '구글에 다시 로그인해 주세요');
    if (r.status === 404) throw failure('missing', '드라이브에서 파일을 찾지 못했어요');
    throw failure('http', `구글 드라이브 오류 ${r.status}`);
  }
  return r;
}
const enc = encodeURIComponent;
// '별메모장' 폴더 찾기 (없으면 만들기). 폴더가 둘이면 먼저 만든 것을 씀
async function folderId() {
  if (FOLDER_ID) return FOLDER_ID;
  const q = "appProperties has { key='starmemo' and value='root' } and trashed=false";
  const r = await (await api(`drive/v3/files?q=${enc(q)}&orderBy=createdTime&fields=files(id)&pageSize=10`)).json();
  if (r.files.length) return (FOLDER_ID = r.files[0].id);
  const made = await (await api('drive/v3/files?fields=id', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: FOLDER_NAME, mimeType: 'application/vnd.google-apps.folder', appProperties: { starmemo: 'root' } }) })).json();
  return (FOLDER_ID = made.id);
}
async function listFiles() {
  const dir = await folderId(), out = []; let page = '';
  do {
    const q = `'${dir}' in parents and trashed=false`;
    const r = await (await api(`drive/v3/files?q=${enc(q)}&orderBy=createdTime&fields=nextPageToken,files(id,name,version)&pageSize=1000${page ? '&pageToken=' + enc(page) : ''}`)).json();
    out.push(...r.files); page = r.nextPageToken || '';
  } while (page);
  FILE_ID.clear();
  const seen = new Set();
  return out.filter(f => { if (seen.has(f.name)) return false; seen.add(f.name); FILE_ID.set(f.name, f.id); return true; }).map(f => ({ name: f.name, rev: String(f.version) }));
}
// rev 를 주면 그 판일 때만 덮어씀. 안 주면 새 파일로만 만듦 → 그사이 다른 기기가 바꿨으면 conflict
async function writeFile(name, body, rev) {
  const id = FILE_ID.get(name);
  if (id && !rev) throw failure('conflict', '다른 기기에서 먼저 만들었어요');
  if (id) {
    const cur = await (await api(`drive/v3/files/${id}?fields=version`)).json();
    if (String(cur.version) !== String(rev)) throw failure('conflict', '다른 기기에서 먼저 바꿨어요');
  }
  const meta = id ? {} : { name, parents: [await folderId()] };
  const b = 'smemo' + rand(8);
  const payload = new Blob([`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: text/plain; charset=UTF-8\r\n\r\n`, body, `\r\n--${b}--`]);
  const url = id ? `upload/drive/v3/files/${id}?uploadType=multipart&fields=id,version` : 'upload/drive/v3/files?uploadType=multipart&fields=id,version';
  const res = await (await api(url, { method: id ? 'PATCH' : 'POST', headers: { 'Content-Type': `multipart/related; boundary=${b}` }, body: payload })).json();
  FILE_ID.set(name, res.id);
  return { rev: String(res.version) };
}
const readFile = async name => {
  const id = FILE_ID.get(name); if (!id) throw failure('missing', '파일을 찾지 못했어요');
  return (await api(`drive/v3/files/${id}?alt=media`)).text();
};

/* ---------- 사진 따로 저장 ----------
   드라이브의 페이지에는 사진 대신 작은 그림 주소(번호)만 넣고, 사진은 img.{번호} 로 한 번만 올림 → 글자만 고치면 글자만 오감 */
const IMG_BY_H = new Map(), H_BY_IMG = new Map(), REMOTE_IMG = new Set();   // REMOTE_IMG = 드라이브에 이미 있는 사진 번호
const IMG_SRC_RE = /src="(data:image\/[^"]+)"/g, CM_SRC_RE = /src="data:image\/svg\+xml;cmimg=([a-z0-9]+)\.\d+,[^"]*"/g;
const CM_PH = encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="320" height="80"><rect width="100%" height="100%" fill="#eee"/><text x="50%" y="55%" text-anchor="middle" font-size="15" fill="#888">사진을 아직 못 받았어요</text></svg>');
const isCm = d => d.startsWith('data:image/svg+xml;cmimg=');
function imgHash(d) {
  let h = H_BY_IMG.get(d); if (h) return h;
  let a = 0xdeadbeef ^ d.length, b = 0x41c6ce57 ^ d.length;
  for (let i = 0; i < d.length; i++) { const k = d.charCodeAt(i); a = Math.imul(a ^ k, 2654435761); b = Math.imul(b ^ k, 1597334677); }
  h = (a >>> 0).toString(36).padStart(7, '0') + (b >>> 0).toString(36).padStart(7, '0') + d.length.toString(36);
  H_BY_IMG.set(d, h); IMG_BY_H.set(h, d);
  return h;
}
async function packImgs(html) {
  const map = new Map();
  for (const m of html.matchAll(IMG_SRC_RE)) {
    const d = m[1]; if (map.has(d) || isCm(d)) continue;
    const h = imgHash(d);
    if (!REMOTE_IMG.has(h)) {
      try { await writeFile('img.' + h, d); } catch (e) { if (e.code !== 'conflict') throw e; }   // 같은 번호 = 같은 사진
      REMOTE_IMG.add(h);
    }
    map.set(d, `data:image/svg+xml;cmimg=${h}.1,${CM_PH}`);
  }
  return html.replace(IMG_SRC_RE, (all, d) => map.has(d) ? `src="${map.get(d)}"` : all);
}
async function unpackImgs(html) {
  if (html.indexOf(';cmimg=') < 0) return html;
  const need = [...new Set([...html.matchAll(CM_SRC_RE)].map(m => m[1]))];
  if (need.some(h => !IMG_BY_H.has(h))) for (const n of S.notes.values()) for (const m of (n.content || '').matchAll(IMG_SRC_RE)) if (!isCm(m[1])) imgHash(m[1]);
  for (const h of need) {
    if (IMG_BY_H.has(h) || !REMOTE_IMG.has(h)) continue;
    const d = await readFile('img.' + h);
    IMG_BY_H.set(h, d); H_BY_IMG.set(d, h);
  }
  return html.replace(CM_SRC_RE, (all, h) => IMG_BY_H.has(h) ? `src="${IMG_BY_H.get(h)}"` : all);
}

/* ---------- 동기화 ---------- */
const wire = n => ({ id: n.id, parentId: n.parentId || '', title: n.title || '', icon: n.icon || '', content: n.content || '', created: n.created || 0, updated: n.updated || 0, order: n.order || 0, pinned: !!n.pinned, deleted: n.deleted || 0 });
// _base = 마지막으로 드라이브와 맞춘 판 번호(rev). 드라이브 것이 이것과 다르면 다른 기기에서 바꾼 것
let syncT;
function scheduleSync(ms = 1500) { if (!syncOn()) return; clearTimeout(syncT); syncT = setTimeout(sync, ms); }
const typingNow = () => Date.now() - (S.lastInput || 0) < 1800;
async function sync(force) {
  if (!syncOn()) { setStatus(cfg.localOnly || !configured() ? 'local' : 'auth'); return; }
  if (!force && typingNow()) { clearTimeout(syncT); syncT = setTimeout(sync, 2000); return; }
  if (S.syncing) { S.again = true; return; }
  if (!navigator.onLine) { setStatus('offline'); return; }
  clearTimeout(syncT);
  S.syncing = true;
  const email = S.user.email, same = () => S.user && S.user.email === email;
  if (force || anyDirty()) setStatus('syncing');
  flushEditor();
  try {
    const remote = new Map(), files = await listFiles();
    for (const f of files) {
      if (f.name.startsWith('img.')) { REMOTE_IMG.add(f.name.slice(4)); continue; }
      const m = /^n\.([a-z0-9]+)\.json$/.exec(f.name); if (m) remote.set(m[1], f.rev);
    }
    await pull(remote, same);
    for (const n of [...S.notes.values()].filter(n => n._dirty)) {
      if (!same()) return;
      try { await push(n, remote.get(n.id)); }
      catch (e) { if (e.code !== 'conflict') throw e; S.again = true; }   // 다음 번에 받아서 둘 다 남김
    }
    if (!same()) return;
    S.lastSync = Date.now(); S.err = 0;
    setStatus(anyDirty() ? 'pending' : 'ok');
    if (anyDirty()) scheduleSync(2000);
    if (!S.first) { S.first = true; afterFirstSync(); }
  } catch (e) {
    if (!same()) return;
    console.warn('동기화 오류', e);
    if (e.code === 'relogin') { setStatus('auth', e.message); return; }
    S.err++;
    setStatus(navigator.onLine ? 'error' : 'offline', e.name === 'TimeoutError' ? '응답이 너무 늦어요' : e.message);
    scheduleSync(Math.min(60000, 4000 * S.err));
  } finally {
    S.syncing = false;
    if (S.again) { S.again = false; scheduleSync(300); }
  }
}
async function pull(remote, same) {
  const got = [];
  for (const [id, rev] of remote) {
    const l = get(id);
    if (l && l._base === rev) continue;
    const r = JSON.parse(await readFile(`n.${id}.json`));
    r.content = await unpackImgs(r.content || '');
    if (!same()) return;
    const cur = get(id), u = r.updated || 0;
    if (cur && cur._dirty) {
      if (cur.content === r.content && cur.title === r.title) { cur._base = rev; if (cur.updated <= u) cur._dirty = false; persist(cur); continue; }
      if (cur._base !== undefined) {
        // 두 곳에서 같은 페이지를 고침 → 다른 기기 것은 새 페이지로 남기고, 이 기기 것을 올림
        cur._base = rev;
        newNote(cur.parentId, { title: (r.title || '제목 없음') + ' (다른 기기에서 쓴 내용)', icon: r.icon, content: r.content, order: cur.order + 1 });
        persist(cur); renderSide(); toast('두 기기에서 같이 고친 페이지가 있어 둘 다 남겼어요');
        continue;
      }
      if (cur.updated > u) { cur._base = rev; persist(cur); continue; }
    }
    got.push(Object.assign(wire(r), { id, _base: rev }));
  }
  applyRemote(got);
}
async function push(n, rev) {
  const w = wire(n);
  w.content = await packImgs(w.content);
  const res = await writeFile(`n.${n.id}.json`, JSON.stringify(w), rev);
  const l = get(n.id); if (!l) return;
  l._base = res.rev;
  if (l.updated === w.updated) l._dirty = false;
  persist(l);
}

/* ---------- 로그인 상태 ---------- */
async function onUser(u) {
  const owner = (await DB.get('owner')) || '';
  if (owner && owner !== u.email) {
    // 이 기기에 다른 계정의 메모가 남아 있으면 비우고 새 계정 것을 받음
    S.notes.clear(); await DB.clearNotes(); await DB.verClear(); verPrev.clear(); verT.clear(); S.cur = null; renderSide(); showEmpty('메모를 불러오는 중…');
  } else if (!owner) {
    for (const n of [...S.notes.values()]) {   // 로그인 전 이 기기에서 쓴 메모 올리기 (손대지 않은 '시작하기'는 빼고)
      if (n.title === '시작하기' && n.content === WELCOME) { S.notes.delete(n.id); DB.del(n.id); if (S.cur === n) S.cur = null; continue; }
      n._dirty = true; delete n._base; persist(n);
    }
    renderSide();
  }
  await DB.set('owner', u.email);
  S.user = u; cfg.localOnly = false; saveCfg(); S.first = false;
  if (S.modal && $('#loginBox', S.modal)) closeModal();
  setStatus('syncing');
  sync(true);
}
function cloudInit() {
  setInterval(() => { if (!document.hidden && syncOn() && S.status !== 'auth' && !S.err) sync(); }, POLL_MS);
  const back = () => { if (!document.hidden && syncOn() && Date.now() - S.lastSync > 3000) sync(); };
  document.addEventListener('visibilitychange', back);
  window.addEventListener('focus', back);
  if (host) host.addEventListener('message', e => { if (typeof e.data === 'string' && e.data.startsWith('oauth:')) finishLogin(e.data.slice(6)); });
  // oauth.html 이 넘겨준 로그인 결과
  let ret = ''; try { ret = sessionStorage.getItem('smemo.oauth') || ''; sessionStorage.removeItem('smemo.oauth'); } catch (e) {}
  if (ret) { finishLogin(ret); return; }
  const s = loadSession();
  if (s && !cfg.localOnly) onUser({ email: s.email }).catch(e => console.warn(e));
  else if (configured() && !cfg.localOnly) { setStatus('auth'); askLogin(); }
  else { setStatus('local'); afterFirstSync(true); }
}
// 처음 켰을 때 뜨는 안내
function askLogin() {
  if (S.modal && $('#loginBox', S.modal)) return;
  const back = modal('별메모장 시작하기', `<div class="modal-b" id="loginBox">
    <p>내 <b>구글 드라이브</b>에 저장해서 PC·휴대폰에서 같은 메모를 써요.</p>
    <ol style="padding-left:20px;line-height:1.8">
      <li>아래 <b>구글로 로그인</b>을 눌러요</li>
      <li>쓰는 구글 계정을 골라요 (학교 계정이 막히면 개인 Gmail)</li>
      <li>'Google Drive 파일 사용' 항목에 <b>체크하고 계속</b>을 눌러요</li>
    </ol>
    <p style="font-size:13px;color:var(--muted)">별메모장은 자기가 만든 '별메모장' 폴더만 쓰고, 드라이브의 다른 파일은 볼 수 없어요. 로그인은 1시간마다 한 번 눌러 주세요.</p>
    <div class="btns"><button class="btn primary" id="lgDropbox" style="width:100%">구글로 로그인</button></div>
    <div class="btns" style="margin-top:14px"><button class="btn" id="lgLocal" style="border:0;color:var(--muted)">로그인 없이 이 기기에서만 쓰기</button></div></div>`);
  $('#lgDropbox', back).onclick = () => startLogin().catch(e => toast(e.message));
  $('#lgLocal', back).onclick = () => { cfg.localOnly = true; saveCfg(); closeModal(); setStatus('local'); afterFirstSync(true); };
}
async function logout() {
  if (!S.user) return;
  flushEditor(); flushPersist();
  if (anyDirty()) await sync(true);
  if (!confirm(anyDirty() ? '아직 올라가지 않은 메모가 있어요. 로그아웃하면 이 기기에서 지워져요. 그래도 로그아웃할까요?' : '로그아웃하면 이 기기에 있던 메모가 화면에서 사라져요 (드라이브에는 그대로 있어요). 로그아웃할까요?')) return;
  const token = await accessToken().catch(() => '');
  saveSession(null); FOLDER_ID = ''; FILE_ID.clear(); S.user = null; S.notes.clear(); S.cur = null; REMOTE_IMG.clear();
  await DB.clearNotes(); await DB.set('owner', ''); await DB.verClear(); verPrev.clear(); verT.clear();
  closeModal(); renderSide(); showEmpty(''); setStatus('auth');
  if (token) timed('https://oauth2.googleapis.com/revoke?token=' + enc(token), { method: 'POST' }).catch(() => {});
}
// 동기화 버튼: 바로 맞추고 상황을 보여 줌
function openSync() {
  if (S.status === 'auth' || !S.user) { askLogin(); return; }
  modal('동기화', `<div class="modal-b"><div id="syncInfo" style="line-height:1.9"></div>
    <div class="btns"><button class="btn primary" id="syNow">지금 동기화</button></div></div>`);
  const draw = () => {
    const box = $('#syncInfo'); if (!box) { clearInterval(t); return; }
    const wait = [...S.notes.values()].filter(n => n._dirty);
    box.innerHTML = `<p><b>${esc(STATUS[S.status] || '')}</b>${S.statusDetail ? '<br>' + esc(S.statusDetail) : ''}</p>
      <p>마지막 동기화: ${S.lastSync ? new Date(S.lastSync).toLocaleTimeString('ko-KR') : '아직 없어요'}<br>
      아직 안 올라간 페이지: ${wait.length ? wait.map(n => esc(n.title || '제목 없음')).join(', ') : '없어요'}<br>
      연결된 계정: ${esc(S.user ? S.user.email : '')}</p>`;
  };
  const t = setInterval(draw, 500);
  $('#syNow').onclick = () => sync(true);
  draw(); sync(true);
}
