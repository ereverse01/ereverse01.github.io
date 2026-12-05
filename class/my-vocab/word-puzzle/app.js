"use strict";
(() => {
  /* ---------- helpers ---------- */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const cssVar = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  };

  const MAX_WORDS = 12;
  const DRAFT_KEY = "wordpuzzle-draft-v1";
  // ▼ 구글 Apps Script 웹 앱 주소 (배포 후 여기에 붙여 넣기)
  const API_URL = "https://script.google.com/macros/s/AKfycbwyU9VuGUg81cgPViydJUTwc_AcMVKw_JF22wfNuOrwnYiDXebcOL34W4VNJSMa8U3Q/exec";

  const SAMPLE = {
    title: "Maya and the Comet (예시)",
    passage: "Maya was curious about the night sky. Every evening she would observe the stars from her small balcony. One winter, she noticed a faint light that moved slowly across the sky. She decided to record its path in a notebook. Her teacher encouraged her to share the discovery with a local astronomy club. The members were impressed by her patience, and they helped her confirm that it was a new comet.",
    selected: ["curious", "observe", "faint", "record", "encouraged", "patience", "confirm"],
    items: [
      { word: "curious", pos: "형용사", meaning: "호기심이 많은", sentence: "The curious boy asked many questions in class.", answer: "curious", sentenceKo: "호기심 많은 소년은 수업 시간에 질문을 많이 했다.", object: "bulb" },
      { word: "observe", pos: "동사", meaning: "관찰하다", sentence: "We observe birds in the park every Sunday.", answer: "observe", sentenceKo: "우리는 매주 일요일 공원에서 새를 관찰한다.", object: "magnifier" },
      { word: "faint", pos: "형용사", meaning: "희미한", sentence: "I heard a faint sound from the kitchen.", answer: "faint", sentenceKo: "부엌에서 희미한 소리가 들렸다.", object: "moon" },
      { word: "record", pos: "동사", meaning: "기록하다", sentence: "Please record your answers on this paper.", answer: "record", sentenceKo: "이 종이에 답을 기록하세요.", object: "pencil" },
      { word: "encouraged", pos: "동사", meaning: "격려했다", sentence: "My coach encouraged me to try again.", answer: "encouraged", sentenceKo: "코치님은 내가 다시 도전하도록 격려했다.", object: "heart" },
      { word: "patience", pos: "명사", meaning: "인내심", sentence: "Learning a new language takes patience.", answer: "patience", sentenceKo: "새로운 언어를 배우는 데는 인내심이 필요하다.", object: "clock" },
      { word: "confirm", pos: "동사", meaning: "확인하다", sentence: "Can you confirm the time of the meeting?", answer: "confirm", sentenceKo: "회의 시간을 확인해 줄 수 있나요?", object: "key" },
    ],
  };

  /* ---------- 다 끝내면 생기는 곳: 교사가 문제마다 고른다 (기본은 본섬 기관) ---------- */
  const WORLDS = {
    main: { name: "본섬 마을", emo: "🏘️", noun: "기관", subj: "기관이", site: "기관 건설 현장", made: "완공", got: "새 기관이 나왔어요", wait: "기관을 짓는 중…", done: "지었어요", one: "마을에 기관이 하나 세워져요", step: "빈칸 채우고 기관 짓기", arrive: "마을에 세워졌어요!", empty: "빈칸을 맞히면 에너지 블록이 쌓여요.<br>어떤 기관이 나올지는 끝나야 알 수 있어요!" },
    dino: { name: "쥬라기 공룡섬", emo: "🦖", noun: "공룡", subj: "공룡이", site: "공룡 알 부화장", made: "탄생", got: "새 공룡이 알에서 깨어났어요", wait: "알이 깨어나는 중…", done: "만났어요", step: "빈칸 채우고 알 깨우기", one: "쥬라기 공룡섬에 공룡이 한 마리 깨어나요", arrive: "쥬라기 공룡섬에서 살게 됐어요!", empty: "빈칸을 맞히면 공룡 알에 에너지가 모여요.<br>어떤 공룡이 깨어날지는 끝나야 알 수 있어요!" },
    sea: { name: "바닷속 왕국", emo: "🐠", noun: "해양생물", subj: "해양생물이", site: "바닷속 알 부화장", made: "부화", got: "새 해양생물이 알에서 부화했어요", wait: "알이 부화하는 중…", done: "만났어요", step: "빈칸 채우고 알 깨우기", one: "바닷속 왕국에 해양생물이 한 마리 부화해요", arrive: "바닷속 왕국에서 살게 됐어요!", empty: "빈칸을 맞히면 바닷속 알에 에너지가 모여요.<br>어떤 해양생물이 부화할지는 끝나야 알 수 있어요!" },
    mon: { name: "몬스터산", emo: "⛰️", noun: "몬스터", subj: "몬스터가", site: "몬스터 알 부화장", made: "탄생", got: "새 몬스터가 알에서 깨어났어요", wait: "알이 깨어나는 중…", done: "만났어요", step: "빈칸 채우고 알 깨우기", one: "몬스터산에 몬스터가 한 마리 깨어나요", arrive: "몬스터산에서 살게 됐어요!", empty: "빈칸을 맞히면 몬스터 알에 에너지가 모여요.<br>어떤 몬스터가 깨어날지는 끝나야 알 수 있어요!" },
    room: { name: "나의 방", emo: "🛏️", noun: "물건", subj: "물건이", site: "선물 상자", made: "도착", got: "선물 상자에서 새 물건이 나왔어요", wait: "선물 상자를 여는 중…", done: "받았어요", step: "빈칸 채우고 선물 열기", one: "나의 방에 가구나 물건이 하나 들어와요", arrive: "나의 방에 놓였어요!", empty: "빈칸을 맞히면 선물 상자에 에너지가 모여요.<br>어떤 물건이 들어 있을지는 끝나야 알 수 있어요!", opt: "🛏️ 나의 방에 가구·물건 하나", hint: "학생이 다 끝내면 반마다 나의 방이 다리로 이어지고, 선물 상자에서 가구나 물건이 하나씩 나와요.", s2: "선물 상자가 열리고 우리 반 나의 방에 놓일 물건이 나와요" },
    car: { name: "탈것 시장", emo: "🚗", noun: "탈것", subj: "탈것이", site: "탈것 차고", made: "출고", got: "차고에서 새 탈것이 나왔어요", wait: "차고 문을 여는 중…", done: "받았어요", step: "빈칸 채우고 차고 열기", one: "탈것 시장에 탈것이 하나 들어와요", arrive: "탈것 시장에 들어왔어요!", empty: "빈칸을 맞히면 차고에 에너지가 모여요.<br>자동차일까, 중장비일까, 비행기일까? 끝나야 알 수 있어요!", opt: "🚗 탈것 시장에 탈것 하나", hint: "학생이 다 끝내면 반마다 탈것 시장이 다리로 이어지고, 차고에서 자동차·중장비·비행기 같은 탈것이 하나씩 나와요.", s2: "차고 문이 열리고 우리 반 탈것 시장에 들어갈 탈것이 나와요" },
    tower: { name: "모두의 빌딩 마을", emo: "🏙️", noun: "층", subj: "층이", site: "우리 반 빌딩 공사장", made: "완공", got: "", wait: "우리 반 빌딩에 층을 올리는 중…", done: "올렸어요", step: "빈칸 채우고 층 올리기", one: "빌딩에 내가 쌓은 층이 올라가요. 실수가 적고 빠를수록 더 높이 올라가요", arrive: "", empty: "빈칸을 맞히면 에너지 블록이 쌓여요.<br>실수가 적고 빠를수록 우리 반 빌딩에 더 많은 층을 올려요!", opt: "🏙️ 반 협동 빌딩에 층 올리기", hint: "반 전체가 빌딩 하나를 함께 올려요. 실수가 적고 빨리 끝낸 학생일수록 더 많은 층을 올리고, 모든 반 빌딩이 한 마을에 서서 높이를 겨뤄요.", s2: "실수가 적고 빠를수록 우리 반 빌딩에 더 많은 층이 올라가요" },
  };
  // 섬으로 이어지는 세계(본섬 옆). tower는 섬이 아니라 모든 반이 함께 쓰는 빌딩 마을
  const ISLES = ["dino", "sea", "mon", "room", "car"];
  const HATCH = ["dino", "sea", "mon"]; // 알에서 깨어나는 세계 (room·car는 선물 상자·차고)
  const W_opt = (k) => WORLDS[k].opt || `${WORLDS[k].emo} ${WORLDS[k].name}에 ${WORLDS[k].noun}${k === "main" ? "" : " 한 마리"}`;
  const W_hint = (k) => k === "main" ? "" : WORLDS[k].hint || `학생이 다 끝내면 반마다 ${WORLDS[k].name}이 다리로 이어지고, 알에서 ${WORLDS[k].subj} 한 마리씩 나와요.`;
  // 협동 빌딩: 참여 1층 + 정확 0~4층 + 속도 0~3층 (WordPuzzle.gs의 floors_와 같은 계산)
  function towerFloors(miss, seconds, words) {
    const n = Math.max(1, Number(words) || 1), r = (Number(miss) || 0) / n, per = (Number(seconds) || 0) / n;
    const acc = r === 0 ? 4 : r <= 0.15 ? 3 : r <= 0.3 ? 2 : r <= 0.5 ? 1 : 0;
    const speed = per <= 20 ? 3 : per <= 30 ? 2 : per <= 45 ? 1 : 0;
    return { acc, speed, total: 1 + acc + speed };
  }
  const isTower = (k) => /^tower:\d+$/.test(String(k || ""));
  const towerN = (k) => (isTower(k) ? Number(String(k).slice(6)) : 0);
  const worldOf = (key) => BUILDINGS[key]?.[3] || "main";
  const W_ = (w) => WORLDS[w] || WORLDS.main;
  const params = new URLSearchParams(location.search);
  const SET_ID = params.get("set");
  const VILLAGE = params.has("village") ? (params.get("village") || "") : null;
  let villageOpen = VILLAGE || null; // ?village=2-3 이면 그 반을 바로 펼친다
  const STUDENT = !!SET_ID;
  let draft = store.get(DRAFT_KEY);
  if (!draft || !Array.isArray(draft.items) || typeof draft.passage !== "string") draft = clone(SAMPLE);
  if (!Array.isArray(draft.selected)) draft.selected = draft.items.map((i) => i.word.toLowerCase());
  const saveDraft = () => store.set(DRAFT_KEY, draft);

  const API = {
    ready: () => !!API_URL,
    async get(q) {
      const res = await fetch(API_URL + "?" + new URLSearchParams(q), { cache: "no-store" });
      const j = await res.json(); if (!j.ok) throw new Error(j.error || "불러오지 못했어요."); return j;
    },
    async post(body) {
      const res = await fetch(API_URL, { method: "POST", body: JSON.stringify(body) });
      const j = await res.json(); if (!j.ok) throw new Error(j.error || "저장하지 못했어요."); return j;
    },
  };
  const getPw = () => { try { return sessionStorage.getItem("wp-pw") || ""; } catch { return ""; } };
  const setPw = (v) => { try { sessionStorage.setItem("wp-pw", v); } catch {} };
  // 새로고침해도 보던 화면(탭·열어 둔 마을·명단·게임 진행)을 그대로 — 이 탭 안에서만 기억한다
  const UI_KEY = "wp-ui:" + location.pathname + location.search;
  const ui = (() => { try { return JSON.parse(sessionStorage.getItem(UI_KEY)) || {}; } catch { return {}; } })();
  const saveUI = () => { try { sessionStorage.setItem(UI_KEY, JSON.stringify(ui)); } catch {} };

  /* ---------- text tools ---------- */
  function tokenize(text) {
    const out = []; const re = /[A-Za-z]+(?:['’-][A-Za-z]+)*/g; let last = 0, m;
    while ((m = re.exec(text))) {
      if (m.index > last) out.push({ t: text.slice(last, m.index) });
      out.push({ t: m[0], w: true, i: m.index });
      last = m.index + m[0].length;
    }
    if (last < text.length) out.push({ t: text.slice(last) });
    return out;
  }
  function sentenceAt(text, idx) {
    let s = idx; while (s > 0 && !/[.!?\n]/.test(text[s - 1])) s--;
    let e = idx; while (e < text.length && !/[.!?\n]/.test(text[e])) e++;
    if (e < text.length && text[e] !== "\n") e++;
    return text.slice(s, e).trim();
  }
  function findAnswer(sentence, answer) {
    if (!sentence || !answer) return null;
    const m = new RegExp("(^|[^A-Za-z])(" + escRe(answer) + ")(?![A-Za-z])", "i").exec(sentence);
    return m ? { index: m.index + m[1].length, text: m[2] } : null;
  }
  function fixItem(it, i) {
    it.word = String(it.word || "").trim();
    for (const k of ["pos", "meaning", "sentence", "answer", "sentenceKo"]) it[k] = String(it[k] ?? "").trim();
    if (!it.answer) it.answer = it.word;
    let f = findAnswer(it.sentence, it.answer) || findAnswer(it.sentence, it.word);
    if (f) it.answer = f.text;
    return it;
  }
  function itemProblems(it) {
    const p = [];
    if (!it.meaning) p.push("문맥상 뜻을 적어 주세요.");
    if (!it.sentence) p.push("예문을 적어 주세요.");
    else if (!findAnswer(it.sentence, it.answer)) p.push("빈칸 정답이 예문 속에 그대로 있어야 해요.");
    return p;
  }

  /* ---------- shell ---------- */
  const LOGO = `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M6 6h11a4 4 0 1 1 6 0h11v11a4 4 0 1 0 0 6v11H23a4 4 0 1 0-6 0H6V23a4 4 0 1 1 0-6z" fill="var(--pop)" stroke="var(--ink)" stroke-width="2.4" stroke-linejoin="round"/></svg>`;
  $("#app").innerHTML = `
  <header class="top">
    <div class="brand">${LOGO}<h1>낱말 조각 공방</h1></div>
    <nav class="tabs" id="tabs" role="tablist">
      <button role="tab" id="tab-setup" data-view="setup">출제</button>
      <button role="tab" id="tab-saved" data-view="saved">내 문제·명단</button>
      <button role="tab" id="tab-game" data-view="game">미리보기</button>
      <button role="tab" id="tab-village" data-view="village">반별 마을</button>
    </nav>
  </header>
  <p class="notice" id="api-notice" hidden>아직 구글 시트가 연결되지 않았어요. 문제 저장과 학생 명단은 연결 후에 쓸 수 있어요. 안내는 <b>README</b>에 있어요.</p>

  <section id="view-setup" class="view stack">
    <div class="setup-top">
      <article class="panel">
        <div class="panel-head"><span class="step">1</span><h2>지문 넣기</h2><button class="btn link push" id="new-set">새 문제 만들기</button></div>
        <input id="title" class="title-input" placeholder="지문 제목 (예: 3과 본문 1)" autocomplete="off">
        <textarea id="passage" rows="9" placeholder="영어 지문을 붙여 넣으세요." spellcheck="false"></textarea>
        <div class="row">
          <label class="btn" for="file">텍스트 파일 불러오기</label>
          <input type="file" id="file" accept=".txt,text/plain" hidden>
          <span class="status" id="file-status"></span>
        </div>
      </article>
      <article class="panel">
        <div class="panel-head"><span class="step">2</span><h2>출제할 단어 고르기</h2><span class="pill" id="sel-count"></span></div>
        <p class="hint">지문 속 단어를 눌러 고르세요. 다시 누르면 빠져요. 최대 ${MAX_WORDS}개.</p>
        <div id="picker" class="picker"></div>
      </article>
    </div>
    <article class="panel">
      <div class="panel-head"><span class="step">3</span><h2>AI로 문맥상 뜻·예문 만들기</h2></div>
      <ol class="how">
        <li><button class="btn primary" id="copy-prompt">AI에게 보낼 질문 복사</button> <span class="status" id="prompt-status"></span></li>
        <li>Claude(또는 다른 AI) 대화창에 붙여 넣고 보내기</li>
        <li>AI가 준 답(코드)을 통째로 복사해 아래에 붙여 넣고 <b>적용</b></li>
      </ol>
      <textarea id="paste" class="paste" rows="4" placeholder="AI 답을 여기에 붙여 넣으세요. Claude 앱 페이지의 '깃허브로 내보내기' 코드도 여기에 넣으면 돼요." spellcheck="false"></textarea>
      <div class="row"><button class="btn" id="apply-paste">적용</button><span class="status" id="paste-status"></span></div>
    </article>
    <article class="panel">
      <div class="panel-head"><span class="step">4</span><h2>문제 확인·수정</h2></div>
      <p class="hint">뜻과 쉬운 예문을 고칠 수 있어요. 2단계에서는 예문 속 '빈칸 정답'이 빈칸이 됩니다.</p>
      <div id="items" class="items"></div>
    </article>
    <article class="panel">
      <div class="panel-head"><span class="step">5</span><h2>저장하고 학생 링크 만들기</h2></div>
      <div class="row world-row">
        <label class="lbl2" for="world">다 끝내면 생기는 것</label>
        <select id="world" class="wsel">${Object.keys(WORLDS).map((k) => `<option value="${k}">${W_opt(k)}</option>`).join("")}</select>
        <span class="hint" id="world-hint"></span>
      </div>
      <div class="row">
        <input type="password" id="pw" class="title-input pw" placeholder="교사 비밀번호" autocomplete="current-password">
        <button class="btn" id="play">미리 해 보기</button>
        <button class="btn" id="save-over" hidden>이 문제에 덮어쓰기</button>
        <button class="btn primary" id="save">새 문제로 저장하고 링크 만들기</button>
      </div>
      <span class="status" id="save-status"></span>
      <div class="linkbox" id="linkbox" hidden></div>
    </article>
  </section>

  <section id="view-saved" class="view stack">
    <article class="panel">
      <div class="panel-head"><h2>저장한 문제</h2><button class="btn small push" id="reload-sets">새로고침</button></div>
      <div id="sets" class="sets"></div>
    </article>
    <article class="panel" id="roster-panel">
      <div class="panel-head"><h2 id="roster-title">명단</h2><span class="pill" id="roster-count"></span><button class="btn small push" id="reload-roster" hidden>새로고침</button></div>
      <div class="row"><input type="password" id="pw2" class="title-input pw" placeholder="교사 비밀번호" autocomplete="current-password"><span class="status" id="roster-status">위 목록에서 '명단 보기'를 누르세요.</span></div>
      <div class="table-wrap"><table class="roster" id="roster" hidden><thead><tr><th>이름</th><th>끝낸 시각</th><th>걸린 시간</th><th>실수</th><th>별</th><th>기관</th></tr></thead><tbody></tbody></table></div>
    </article>
  </section>

  <section id="view-village" class="view stack" hidden>
    <article class="panel" id="vil-list">
      <div class="panel-head"><h2>반별 마을</h2><span class="pill" id="vil-count"></span><button class="btn small push" id="vil-back" hidden>← 활동으로 돌아가기</button><button class="btn small" id="reload-village">새로고침</button></div>
      <p class="hint">학생이 단어 활동 한 세트를 끝낼 때마다 그 반 마을에 기관이 하나씩 무작위로 세워져요. 선생님이 고른 활동에서는 쥬라기 공룡섬·바닷속 왕국·몬스터산·나의 방·탈것 시장이 다리로 이어지고, 협동 빌딩 활동은 모든 반 빌딩이 모두의 빌딩 마을에 함께 서요. 마을을 누르면 크게 볼 수 있어요.</p>
      <span class="status" id="village-status"></span>
      <div class="villages" id="villages"></div>
    </article>
    <article class="panel" id="vil-detail" hidden>
      <div class="panel-head"><h2 id="vd-title"></h2><span class="pill" id="vd-level"></span><button class="btn small push" id="vd-close">← 모든 반</button></div>
      <div class="village-host" id="village-host"><canvas id="village-canvas"></canvas>
        <div class="vctl" id="vctl">
          <button type="button" data-v="in" title="확대" aria-label="확대">＋</button>
          <button type="button" data-v="out" title="축소" aria-label="축소">－</button>
          <button type="button" data-v="left" title="왼쪽으로 돌리기" aria-label="왼쪽으로 돌리기">↺</button>
          <button type="button" data-v="right" title="오른쪽으로 돌리기" aria-label="오른쪽으로 돌리기">↻</button>
          <button type="button" data-v="up" title="위에서 보기" aria-label="위에서 보기">▲</button>
          <button type="button" data-v="down" title="옆에서 보기" aria-label="옆에서 보기">▼</button>
          <button type="button" data-v="home" title="처음 모습" aria-label="처음 모습">🏠</button>
          <button type="button" data-v="full" title="화면 가득" aria-label="화면 가득">⛶</button>
        </div>
        <p class="vhelp">끌기: 이동 · 두 손가락: 확대/돌리기 · 두 번 톡: 가까이</p>
      </div>
      <p class="hint">끌면 이동하고, 두 손가락으로 벌리면 커져요. 돌리기·기울이기는 화면 속 ↺ ↻ ▲ ▼ 단추를 눌러요.</p>
      <ul class="vd-list" id="vd-list"></ul>
      <ol class="tw-rank" id="vd-rank" hidden></ol>
    </article>
    <article class="panel" id="vil-reset" hidden>
      <div class="panel-head"><h2>마을 초기화</h2></div>
      <p class="hint">새 학기나 새 단원을 시작할 때 마을을 빈 땅으로 되돌려요. 학생 명단과 점수는 그대로 남고, 지었던 기관은 시트 결과 탭의 archived 칸에 기록으로 남아요. 초기화 뒤에는 같은 지문을 다시 끝내도 새 기관이 나와요.</p>
      <div class="row">
        <select id="reset-cls" class="title-input pw" aria-label="초기화할 반"></select>
        <input type="password" id="pw3" class="title-input pw" placeholder="교사 비밀번호" autocomplete="current-password">
        <button class="btn danger" id="reset-go">초기화</button>
      </div>
      <span class="status" id="reset-status"></span>
    </article>
  </section>

  <section id="view-game" class="view stack">
    <div class="gate" id="gate" hidden>
      <article class="panel gate-card">
        <h2 class="gate-title" id="gate-title">낱말 조각 공방</h2>
        <p class="hint" id="gate-sub">학번 5자리와 이름을 적고 시작하세요. 다 끝내면 선생님께 제출되고, 우리 반 마을에 기관이 하나 세워져요.</p>
        <label class="field"><span class="lbl2">학번 이름</span><input id="student-name" class="title-input" placeholder="예: 20315 김민지" autocomplete="name" maxlength="30"></label>
        <button class="btn primary big" id="gate-go">시작하기</button>
        <button class="btn big" id="gate-village">🏘️ 반별 마을 구경하기</button>
        <span class="status" id="gate-status"></span>
      </article>
    </div>
    <div id="game-body" class="stack">
    <div class="game-head">
      <div class="stepper"><span id="st1">1 · 짝 맞추고 퍼즐 완성</span><span id="st2">2 · 빈칸 채우고 기관 짓기</span></div>
      <div class="game-meta"><span class="game-title" id="g-title"></span><span class="pill" id="g-name" hidden></span><span class="pill" id="g-miss">실수 0</span><button class="btn small" id="restart">처음부터</button></div>
    </div>
    <div class="done" id="done" hidden></div>

    <div id="stage1" class="stage">
      <div class="skip-bar" id="skip1" hidden><span id="skip1-text">선생님이 1단계를 건너뛰어도 된다고 했어요.</span><button class="btn primary" id="skip1-go">2단계로 바로 가기 →</button></div>
      <article class="panel">
        <div class="panel-head"><h2>영어 ↔ 우리말 짝 맞추기</h2><span class="pill" id="match-count"></span></div>
        <p class="hint">영어 단어와 문맥상 뜻을 하나씩 누르세요. 맞히면 퍼즐 조각이 생겨요.</p>
        <div class="match">
          <div class="col" id="col-en"><span class="col-label">ENGLISH</span></div>
          <div class="col" id="col-ko"><span class="col-label">우리말 뜻</span></div>
        </div>
        <div class="sentence-card" id="sent-card"><span class="lbl">문장</span><p class="ko">짝을 맞히면 그 단어가 들어간 쉬운 문장이 여기 나와요.</p></div>
      </article>
      <article class="panel">
        <div class="panel-head"><h2>2D 퍼즐</h2><span class="pill" id="puzzle-count"></span></div>
        <p class="hint">아래 조각 상자의 조각을 끌어서 그림 위 제자리에 놓으세요.</p>
        <div class="puzzle-host" id="puzzle-host"><div class="pstage" id="pstage"><canvas id="board"></canvas><div class="tray-bg" id="tray-bg"><span>조각 상자</span></div></div></div>
        <button class="btn primary big" id="to-stage2" hidden>다음 단계: 빈칸 채우기 →</button>
      </article>
    </div>

    <div id="stage2" class="stage two" hidden>
      <article class="panel">
        <div class="panel-head"><h2>빈칸에 알맞은 단어</h2><span class="pill" id="blank-count"></span></div>
        <p class="hint" id="s2-hint">단어 카드를 누른 다음 빈칸을 누르세요. 맞힐 때마다 에너지가 모이고, 가득 차면 우리 반 마을에 세울 기관이 나와요.</p>
        <div class="bank" id="bank"></div>
        <ol class="blanks" id="blanks"></ol>
      </article>
      <article class="panel shelf-panel">
        <div class="panel-head"><h2 id="site-h">기관 건설 현장</h2><span class="hint" style="margin-left:auto">끌어서 돌려 보세요</span></div>
        <div class="energy" id="energy"><span class="bolt" aria-hidden="true">⚡</span><div class="bar"><i id="energy-fill"></i></div><b id="energy-num"></b></div>
        <div class="three-host" id="three-host"><canvas id="three"></canvas><div class="three-empty" id="three-empty">빈칸을 맞히면 에너지 블록이 쌓여요.<br>어떤 기관이 나올지는 끝나야 알 수 있어요!</div><div class="three-msg" id="three-msg"></div></div>
        <ul class="collected" id="collected"></ul>
      </article>
    </div>
    </div>
  </section>`;

  /* ---------- view switching ---------- */
  let view = null;
  function showView(v) {
    view = v; ui.view = v; saveUI();
    for (const k of ["setup", "saved", "game", "village"]) {
      $("#view-" + k).hidden = v !== k;
      $("#tab-" + k).setAttribute("aria-selected", v === k);
    }
    if (v === "game" && !STUDENT) {
      if (!G && ui.game?.set) startGame(ui.game.set, ui.game);
      else if (!G) startGame(validSet(draft) || SAMPLE);
      else requestAnimationFrame(layoutPuzzle);
    }
    if (v === "game" && STUDENT && G) requestAnimationFrame(layoutPuzzle);
    if (v === "saved") loadSets();
    if (v === "village") { closeVillage(); ui.cls = villageOpen; saveUI(); loadVillage(villageOpen); villageOpen = null; }
  }
  $("#tabs").addEventListener("click", (e) => { const b = e.target.closest("[data-view]"); if (b) showView(b.dataset.view); });

  /* ---------- setup: passage & picker ---------- */
  const passageEl = $("#passage"), titleEl = $("#title");
  function fillSetupFields() { passageEl.value = draft.passage; titleEl.value = draft.title || ""; showWorld(); }
  // 제목이 '추가자료 5~10'이면 공룡섬·바닷속·몬스터산·나의 방·탈것 시장·협동 빌딩을 먼저 골라 둔다 (직접 고르면 그대로)
  const AUTO_WORLD = { 5: "dino", 6: "sea", 7: "mon", 8: "room", 9: "car", 10: "tower" };
  function autoWorld() {
    if (draft.worldSet) return;
    const m = (draft.title || "").match(/추가\s*자료\s*(\d+)/);
    const w = (m && AUTO_WORLD[m[1]]) || "main";
    if (w !== (draft.world || "main")) { draft.world = w === "main" ? undefined : w; saveDraft(); showWorld(); }
  }
  function showWorld() {
    const w = WORLDS[draft.world] ? draft.world : "main";
    $("#world").value = w;
    $("#world-hint").textContent = W_hint(w);
  }
  $("#world").addEventListener("change", (e) => { draft.world = e.target.value === "main" ? undefined : e.target.value; draft.worldSet = true; saveDraft(); showWorld(); });
  fillSetupFields();

  function wordsInPassage() {
    const seen = new Map();
    for (const tk of tokenize(draft.passage)) if (tk.w) { const k = tk.t.toLowerCase(); if (!seen.has(k)) seen.set(k, tk); }
    return seen;
  }
  function renderPicker() {
    const sel = new Set(draft.selected);
    const pk = $("#picker");
    pk.innerHTML = tokenize(draft.passage).map((tk) => tk.w
      ? `<button type="button" class="tok${sel.has(tk.t.toLowerCase()) ? " on" : ""}" data-w="${esc(tk.t.toLowerCase())}">${esc(tk.t)}</button>`
      : esc(tk.t)).join("");
    pk.classList.toggle("full", sel.size >= MAX_WORDS);
    $("#sel-count").textContent = `${sel.size} / ${MAX_WORDS}`;
  }
  function pendingWords() {
    const have = new Set(draft.items.map((i) => i.word.toLowerCase()));
    return draft.selected.filter((w) => !have.has(w));
  }
  function orderSelected() {
    const order = [...wordsInPassage().keys()];
    draft.selected = draft.selected.filter((w) => order.includes(w)).sort((a, b) => order.indexOf(a) - order.indexOf(b));
    const sel = new Set(draft.selected);
    draft.items = draft.items.filter((i) => sel.has(i.word.toLowerCase()))
      .sort((a, b) => order.indexOf(a.word.toLowerCase()) - order.indexOf(b.word.toLowerCase()));
  }
  $("#picker").addEventListener("click", (e) => {
    const b = e.target.closest(".tok"); if (!b) return;
    const w = b.dataset.w; const i = draft.selected.indexOf(w);
    if (i >= 0) draft.selected.splice(i, 1);
    else if (draft.selected.length >= MAX_WORDS) { setStatus("#prompt-status", `최대 ${MAX_WORDS}개까지 고를 수 있어요.`, "err"); return; }
    else draft.selected.push(w);
    orderSelected(); saveDraft(); renderPicker(); renderItems();
  });
  let pTimer;
  passageEl.addEventListener("input", () => {
    clearTimeout(pTimer);
    pTimer = setTimeout(() => { draft.passage = passageEl.value; orderSelected(); saveDraft(); renderPicker(); renderItems(); }, 250);
  });
  titleEl.addEventListener("input", () => { draft.title = titleEl.value; saveDraft(); autoWorld(); });
  $("#new-set").addEventListener("click", () => {
    draft = { title: "", passage: "", selected: [], items: [], id: null };
    saveDraft(); fillSetupFields(); renderPicker(); renderItems(); $("#linkbox").hidden = true; setStatus("#save-status", "");
    passageEl.focus();
  });

  function setStatus(sel, html, kind = "") { const s = $(sel); s.className = "status" + (kind ? " " + kind : ""); s.innerHTML = html; }

  $("#file").addEventListener("change", (e) => {
    const f = e.target.files?.[0]; e.target.value = ""; if (!f) return;
    const r = new FileReader();
    r.onload = () => { passageEl.value = String(r.result); draft.passage = passageEl.value; draft.selected = []; draft.items = []; saveDraft(); renderPicker(); renderItems(); setStatus("#file-status", `'${esc(f.name)}' 파일을 불러왔어요.`, "good"); };
    r.onerror = () => setStatus("#file-status", "파일을 읽지 못했어요. .txt 파일인지 확인해 주세요.", "err");
    r.readAsText(f);
  });

  /* ---------- AI prompt copy / paste ---------- */
  function buildPrompt(words) {
    const pos = wordsInPassage();
    const list = words.map((w) => pos.get(w)?.t || w);
    const ex = list[0] || "observe";
    return `아래 영어 지문으로 고등학생 단어 게임을 만들려고 해.

[지문]
${draft.passage.trim().slice(0, 12000)}

[단어] ${list.join(", ")}

단어마다 아래 모양으로 채워서, JSON 배열 하나만 코드 블록으로 답해 줘. 다른 설명은 쓰지 마.
[{"word":"${ex}","pos":"품사","meaning":"지문 속 뜻","sentence":"쉬운 새 영어 문장","answer":"${ex}","sentenceKo":"문장 해석"}]

- meaning: 이 지문 문맥에 맞는 우리말 뜻 하나, 짧게
- sentence: 같은 뜻으로 쓴 쉬운 새 문장 (6~12단어, 지문 문장 복사 금지)
- answer: sentence 속에 들어간 그 단어의 철자 그대로`;
  }
  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; }
    catch {
      const ta = document.createElement("textarea"); ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.append(ta); ta.select();
      let ok = false; try { ok = document.execCommand("copy"); } catch {} ta.remove(); return ok;
    }
  }
  $("#copy-prompt").addEventListener("click", async () => {
    const words = pendingWords().length ? pendingWords() : draft.selected.slice();
    if (!words.length) { setStatus("#prompt-status", "먼저 2번에서 단어를 골라 주세요.", "err"); return; }
    const ok = await copyText(buildPrompt(words));
    setStatus("#prompt-status", ok ? `${words.length}개 단어 질문을 복사했어요. AI 대화창에 붙여 넣으세요.` : "복사가 안 됐어요. 다른 브라우저로 열어 주세요.", ok ? "good" : "err");
  });
  function extractJson(text) {
    const t = text.trim();
    try { return JSON.parse(t); } catch {}
    const fence = /```(?:json)?\s*([\s\S]*?)```/i.exec(t);
    if (fence) { try { return JSON.parse(fence[1]); } catch {} }
    const a = t.search(/[[{]/), b = Math.max(t.lastIndexOf("]"), t.lastIndexOf("}"));
    if (a >= 0 && b > a) { try { return JSON.parse(t.slice(a, b + 1)); } catch {} }
    return null;
  }
  $("#apply-paste").addEventListener("click", () => {
    const data = extractJson($("#paste").value);
    if (!data) { setStatus("#paste-status", "답을 읽지 못했어요. AI 답 전체(코드 부분)를 그대로 붙여 넣어 주세요.", "err"); return; }
    if (!Array.isArray(data) && Array.isArray(data.items)) {
      // a whole set exported from the Claude page
      draft = { id: null, title: String(data.title || ""), passage: String(data.passage || ""), items: data.items.map((it, i) => fixItem({ ...it }, i)), selected: [] };
      draft.selected = draft.items.map((i) => i.word.toLowerCase());
      orderSelected(); saveDraft(); fillSetupFields(); renderPicker(); renderItems();
      $("#paste").value = ""; setStatus("#paste-status", `문제 ${draft.items.length}개를 불러왔어요.`, "good"); return;
    }
    const arr = Array.isArray(data) ? data : [];
    const pos = wordsInPassage(); let n = 0;
    for (const r of arr) {
      const w = String(r?.word || "").toLowerCase();
      if (!w || !draft.selected.includes(w)) continue;
      const it = fixItem({ ...r, word: pos.get(w)?.t || r.word }, draft.items.length);
      draft.items = draft.items.filter((i) => i.word.toLowerCase() !== w); draft.items.push(it); n++;
    }
    orderSelected(); saveDraft(); renderPicker(); renderItems();
    if (n) { $("#paste").value = ""; setStatus("#paste-status", `${n}개 단어에 뜻과 예문을 넣었어요. 아래에서 확인하세요.`, "good"); }
    else setStatus("#paste-status", "고른 단어와 맞는 답이 없어요. 질문을 다시 복사해서 물어봐 주세요.", "err");
  });

  /* ---------- items editor ---------- */
  function renderItems() {
    const box = $("#items");
    const byWord = new Map(draft.items.map((i) => [i.word.toLowerCase(), i]));
    const pos = wordsInPassage();
    if (!draft.selected.length) { box.innerHTML = `<p class="notice">아직 고른 단어가 없어요. 2번에서 지문 속 단어를 눌러 주세요.</p>`; updatePlayState(); return; }
    box.innerHTML = draft.selected.map((w) => {
      const it = byWord.get(w);
      const tk = pos.get(w);
      const ctx = tk ? sentenceAt(draft.passage, tk.i) : "";
      const ctxHtml = esc(ctx).replace(new RegExp("(^|[^A-Za-z])(" + escRe(esc(tk?.t || w)) + ")(?![A-Za-z])", "i"), "$1<b>$2</b>");
      const k = esc(w);
      if (!it) return `<div class="item pending" data-w="${k}"><div class="item-head"><span class="w">${esc(tk?.t || w)}</span><button class="btn small" data-act="manual">직접 입력</button></div><p class="ctx">${ctxHtml}</p><p class="hint">3번에서 AI 답을 붙여 넣거나 '직접 입력'을 누르세요.</p></div>`;
      const probs = itemProblems(it);
      return `<div class="item${probs.length ? " bad" : ""}" data-w="${k}">
        <div class="item-head"><span class="w">${esc(it.word)}</span>
          <button class="icon-btn" data-act="remove" title="빼기" aria-label="${esc(it.word)} 빼기">✕</button></div>
        <p class="ctx">${ctxHtml}</p>
        <div class="fields">
          <div class="field"><label for="pos-${k}">품사</label><input id="pos-${k}" data-f="pos" value="${esc(it.pos)}"></div>
          <div class="field"><label for="mean-${k}">문맥상 뜻</label><input id="mean-${k}" data-f="meaning" value="${esc(it.meaning)}"></div>
          <div class="field wide"><label for="sent-${k}">쉬운 예문</label><input class="en" id="sent-${k}" data-f="sentence" value="${esc(it.sentence)}"></div>
          <div class="field"><label for="ans-${k}">빈칸 정답</label><input class="en" id="ans-${k}" data-f="answer" value="${esc(it.answer)}"></div>
          <div class="field"><label for="ko-${k}">예문 해석</label><input id="ko-${k}" data-f="sentenceKo" value="${esc(it.sentenceKo)}"></div>
        </div>
        ${probs.length ? `<p class="warn">${probs.map(esc).join(" ")}</p>` : ""}
      </div>`;
    }).join("");
    updatePlayState();
  }
  function itemFor(node) { const w = node.closest(".item")?.dataset.w; return draft.items.find((i) => i.word.toLowerCase() === w); }
  $("#items").addEventListener("input", (e) => {
    const f = e.target.dataset.f; if (!f) return; const it = itemFor(e.target); if (!it) return;
    it[f] = e.target.value; saveDraft();
    const card = e.target.closest(".item"); const probs = itemProblems(it);
    card.classList.toggle("bad", !!probs.length);
    let w = card.querySelector(".warn");
    if (probs.length) { if (!w) { w = document.createElement("p"); w.className = "warn"; card.append(w); } w.textContent = probs.join(" "); }
    else w?.remove();
    updatePlayState();
  });
  $("#items").addEventListener("click", (e) => {
    const act = e.target.closest("[data-act]")?.dataset.act; if (!act) return;
    const w = e.target.closest(".item").dataset.w;
    if (act === "remove") draft.selected = draft.selected.filter((x) => x !== w);
    if (act === "manual") {
      const tk = wordsInPassage().get(w);
      draft.items.push(fixItem({ word: tk?.t || w, sentence: tk ? sentenceAt(draft.passage, tk.i) : "", answer: tk?.t || w }, draft.items.length));
    }
    orderSelected(); saveDraft(); renderPicker(); renderItems();
  });
  function validSet(d) {
    if (!d.items?.length || pendingWordsOf(d).length || d.items.some((i) => itemProblems(i).length)) return null;
    return { title: d.title || "", passage: d.passage, ...(d.skip1 ? { skip1: true } : {}), ...(WORLDS[d.world] && d.world !== "main" ? { world: d.world } : {}), items:d.items.map((i) => ({ word: i.word, pos: i.pos, meaning: i.meaning, sentence: i.sentence, answer: i.answer, sentenceKo: i.sentenceKo })) };
  }
  function pendingWordsOf(d) { const have = new Set(d.items.map((i) => i.word.toLowerCase())); return (d.selected || []).filter((w) => !have.has(w)); }
  function updatePlayState() {
    const ok = !!validSet(draft);
    $("#play").disabled = !ok;
    $("#save").disabled = !ok || !API.ready();
    $("#save-over").hidden = !draft.id;
    $("#save-over").disabled = !ok || !API.ready();
    if (!draft.selected.length) setStatus("#save-status", "");
    else if (!ok) setStatus("#save-status", pendingWords().length ? "뜻을 아직 넣지 않은 단어가 있어요." : "빨간 칸을 먼저 고쳐 주세요.");
    else if (!API.ready()) setStatus("#save-status", "구글 시트를 연결하면 저장할 수 있어요. 지금은 '미리 해 보기'만 돼요.");
    else setStatus("#save-status", `${draft.items.length}문제 준비 완료`, "good");
  }
  $("#play").addEventListener("click", () => { const s = validSet(draft); if (!s) return; startGame(s); showView("game"); });

  /* ---------- save to sheet ---------- */
  for (const id of ["#pw", "#pw2", "#pw3"]) { $(id).value = getPw(); $(id).addEventListener("input", (e) => { setPw(e.target.value); $("#pw").value = $("#pw2").value = $("#pw3").value = e.target.value; }); }
  const studentLink = (id) => location.origin + location.pathname + "?set=" + encodeURIComponent(id);
  function drawQR(el, url, px) {
    el.innerHTML = "";
    if (!window.QRCode) { el.textContent = "QR을 불러오지 못했어요."; return; }
    try { new QRCode(el, { text: url, width: px, height: px, colorDark: "#000000", colorLight: "#FFFFFF", correctLevel: QRCode.CorrectLevel.M }); }
    catch { el.textContent = "QR을 만들지 못했어요."; }
  }
  function showQRBig(url, title) {
    let ov = $("#qr-big");
    if (!ov) {
      ov = document.createElement("div"); ov.id = "qr-big"; ov.className = "qr-big"; ov.hidden = true;
      ov.innerHTML = `<div class="qr-big-card"><h2 class="qr-big-title" id="qr-big-title"></h2><div class="qr-img" id="qr-big-img"></div><p class="hint">카메라로 찍고, 이름을 적고 시작하세요.</p><code class="qr-big-url" id="qr-big-url"></code><button class="btn big" id="qr-big-close">닫기</button></div>`;
      document.body.append(ov);
      $("#qr-big-close").onclick = () => { ov.hidden = true; };
      ov.addEventListener("click", (e) => { if (e.target === ov) ov.hidden = true; });
      document.addEventListener("keydown", (e) => { if (e.key === "Escape") ov.hidden = true; });
    }
    $("#qr-big-title").textContent = title || "낱말 조각 공방";
    $("#qr-big-url").textContent = url;
    drawQR($("#qr-big-img"), url, 900);
    ov.hidden = false;
  }
  function showLink(id) {
    const url = studentLink(id);
    const box = $("#linkbox"); box.hidden = false;
    box.innerHTML = `<div class="qr-img small" id="qr-small"></div>
      <div class="link-side"><span class="lbl2">학생용 링크</span><code id="link-text">${esc(url)}</code>
      <div class="row"><button class="btn small" id="copy-link">링크 복사</button><button class="btn small primary" id="qr-open">QR 크게 보기</button></div></div>`;
    drawQR($("#qr-small"), url, 360);
    $("#copy-link").onclick = async () => { const ok = await copyText(url); $("#copy-link").textContent = ok ? "복사했어요" : "길게 눌러 복사하세요"; };
    $("#qr-open").onclick = () => showQRBig(url, draft.title);
  }
  async function doSave(overwrite) {
    const set = validSet(draft); if (!set) return;
    const pw = $("#pw").value.trim(); if (!pw) { setStatus("#save-status", "교사 비밀번호를 적어 주세요.", "err"); $("#pw").focus(); return; }
    const btn = $(overwrite ? "#save-over" : "#save"); btn.disabled = true;
    setStatus("#save-status", `<span class="spin"></span> 저장하는 중…`);
    try {
      const j = await API.post({ action: "save", password: pw, id: overwrite ? (draft.id || "") : "", title: set.title || "(제목 없음)", data: JSON.stringify(set) });
      draft.id = j.id; saveDraft(); updatePlayState();
      setStatus("#save-status", overwrite ? "덮어썼어요. 링크는 그대로예요." : "새 문제로 저장했어요. 예전 문제와 링크도 그대로 남아 있어요.", "good");
      showLink(j.id);
    } catch (e) { setStatus("#save-status", esc(e.message || "저장하지 못했어요."), "err"); }
    btn.disabled = false;
  }


  $("#save").addEventListener("click", () => doSave(false));
  $("#save-over").addEventListener("click", () => doSave(true));

  /* ---------- saved sets & roster ---------- */
  let rosterId = null;
  async function loadSets() {
    const box = $("#sets");
    if (!API.ready()) { box.innerHTML = `<p class="notice">구글 시트가 연결되면 저장한 문제가 여기에 나와요.</p>`; return; }
    box.innerHTML = `<p class="hint"><span class="spin"></span> 불러오는 중…</p>`;
    try {
      const { sets } = await API.get({ action: "list" });
      if (!sets.length) { box.innerHTML = `<p class="notice">아직 저장한 문제가 없어요. '출제' 탭에서 만들어 저장하세요.</p>`; return; }
      box.innerHTML = sets.map((s) => `<div class="set-row" data-id="${esc(s.id)}">
        <div class="set-info"><b>${esc(s.title)}</b><span class="hint">${esc(fmtTime(s.updated))} · 단어 ${s.words}개 · 제출 ${s.done}명</span></div>
        <div class="set-acts">
          <button class="btn small" data-act="roster">명단 보기</button>
          <button class="btn small skip-toggle" data-act="skip" disabled>1단계 건너뛰기 …</button>
          <select class="wsel small" data-sel="world" disabled aria-label="다 끝내면 생기는 것">${Object.entries(WORLDS).map(([k, w]) => `<option value="${k}">${w.emo} ${w.name}</option>`).join("")}</select>
          <button class="btn small" data-act="qr">QR</button>
          <button class="btn small" data-act="link">링크 복사</button>
          <button class="btn small" data-act="edit">불러와 고치기</button>
          <button class="btn small danger" data-act="del">삭제</button>
        </div></div>`).join("");
      box._sets = sets;
      // 목록에는 문제 내용이 없어서, 건너뛰기 허용 여부는 문제마다 따로 읽어 온다
      for (const s of sets) API.get({ action: "set", id: s.id })
        .then(({ set }) => { const d = JSON.parse(set.data); s.skip1 = !!d.skip1; s.world = WORLDS[d.world] ? d.world : "main"; showSkip(s); showSetWorld(s); })
        .catch(() => { s.skip1 = false; showSkip(s); });
    } catch (e) { box.innerHTML = `<p class="notice">${esc(e.message || "불러오지 못했어요.")}</p>`; }
  }
  function showSkip(s) {
    const b = $(`#sets .set-row[data-id="${CSS.escape(s.id)}"] [data-act="skip"]`); if (!b) return;
    b.disabled = false; b.classList.toggle("on", s.skip1);
    b.textContent = s.skip1 ? "1단계 건너뛰기 허용됨 ✓" : "1단계 건너뛰기 허용";
  }
  function showSetWorld(s) {
    const sel = $(`#sets .set-row[data-id="${CSS.escape(s.id)}"] [data-sel="world"]`); if (!sel) return;
    sel.disabled = false; sel.value = s.world || "main";
  }
  // 이미 저장한 문제도 '다 끝내면 생기는 것'을 바꿀 수 있다 (이미 받은 기관·생물은 그대로)
  async function changeWorld(s, sel) {
    const pw = $("#pw2").value.trim(); if (!pw) { sel.value = s.world || "main"; setStatus("#roster-status", "바꾸려면 교사 비밀번호를 적어 주세요.", "err"); $("#pw2").focus(); return; }
    const w = sel.value; sel.disabled = true;
    try {
      const { set } = await API.get({ action: "set", id: s.id });
      const d = JSON.parse(set.data);
      if (w === "main") delete d.world; else d.world = w;
      await API.post({ action: "save", password: pw, id: s.id, title: set.title, data: JSON.stringify(d) });
      s.world = w;
      if (draft.id === s.id) { draft.world = d.world; draft.worldSet = true; saveDraft(); showWorld(); }
      setStatus("#roster-status", w === "tower" ? `'${esc(s.title)}'을(를) 끝내면 ${WORLDS[w].emo} 우리 반 빌딩에 층이 올라가요.` : `'${esc(s.title)}'을(를) 끝내면 ${WORLDS[w].emo} ${WORLDS[w].name}에 ${WORLDS[w].subj} 생겨요.`, "good");
    } catch (e) { sel.value = s.world || "main"; setStatus("#roster-status", esc(e.message || "바꾸지 못했어요."), "err"); }
    sel.disabled = false;
  }
  $("#sets").addEventListener("change", (e) => {
    const sel = e.target.closest('[data-sel="world"]'); if (!sel) return;
    const s = $("#sets")._sets.find((x) => x.id === sel.closest(".set-row").dataset.id); if (s) changeWorld(s, sel);
  });
  async function toggleSkip(s, b) {
    const pw = $("#pw2").value.trim(); if (!pw) { setStatus("#roster-status", "건너뛰기를 바꾸려면 교사 비밀번호를 적어 주세요.", "err"); $("#pw2").focus(); return; }
    b.disabled = true; b.innerHTML = `<span class="spin"></span> 바꾸는 중…`;
    try {
      const { set } = await API.get({ action: "set", id: s.id });
      const d = JSON.parse(set.data);
      if (s.skip1) delete d.skip1; else d.skip1 = true;
      await API.post({ action: "save", password: pw, id: s.id, title: set.title, data: JSON.stringify(d) });
      s.skip1 = !!d.skip1;
      if (draft.id === s.id) { draft.skip1 = s.skip1; saveDraft(); }
      setStatus("#roster-status", s.skip1 ? `'${esc(s.title)}' 학생들에게 '2단계로 바로 가기' 버튼이 나와요. (이미 하고 있는 학생은 30초 안에 나와요)` : `'${esc(s.title)}' 건너뛰기를 껐어요.`, "good");
    } catch (e) { setStatus("#roster-status", esc(e.message || "바꾸지 못했어요."), "err"); }
    showSkip(s);
  }
  $("#reload-sets").addEventListener("click", loadSets);
  $("#sets").addEventListener("click", async (e) => {
    const b = e.target.closest("[data-act]"); if (!b) return;
    const row = b.closest(".set-row"); const id = row.dataset.id; const s = $("#sets")._sets.find((x) => x.id === id);
    if (b.dataset.act === "qr") showQRBig(studentLink(id), s.title);
    if (b.dataset.act === "link") { const ok = await copyText(studentLink(id)); b.textContent = ok ? "복사했어요" : studentLink(id); }
    if (b.dataset.act === "skip") toggleSkip(s, b);
    if (b.dataset.act === "roster") { rosterId = id; $("#roster-title").textContent = `명단 · ${s.title}`; ui.roster = { id, title: s.title }; saveUI(); loadRoster(); }
    if (b.dataset.act === "edit") {
      try {
        const { set } = await API.get({ action: "set", id });
        const d = JSON.parse(set.data);
        draft = { id, title: d.title || "", passage: d.passage || "", skip1: !!d.skip1, world: d.world, worldSet: true, items: d.items.map((it, i) => fixItem({ ...it }, i)), selected: d.items.map((it) => it.word.toLowerCase()) };
        orderSelected(); saveDraft(); fillSetupFields(); renderPicker(); renderItems(); showLink(id); showView("setup");
      } catch (err) { b.textContent = "불러오지 못했어요"; }
    }
    if (b.dataset.act === "del") {
      if (b.dataset.confirm !== "1") { b.dataset.confirm = "1"; b.textContent = "한 번 더 누르면 삭제"; setTimeout(() => { b.dataset.confirm = ""; b.textContent = "삭제"; }, 3000); return; }
      const pw = $("#pw2").value.trim(); if (!pw) { $("#roster-status").textContent = "삭제하려면 교사 비밀번호를 적어 주세요."; $("#pw2").focus(); return; }
      try { await API.post({ action: "delete", password: pw, id }); loadSets(); } catch (err) { b.textContent = err.message || "삭제 실패"; }
    }
  });
  function fmtTime(v) { const d = new Date(v); return isNaN(d) ? String(v || "") : `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; }
  function fmtDur(sec) { sec = Number(sec) || 0; const m = Math.floor(sec / 60), s = sec % 60; return m ? `${m}분 ${s}초` : `${s}초`; }
  async function loadRoster() {
    if (!rosterId) return;
    const pw = $("#pw2").value.trim(); if (!pw) { setStatus("#roster-status", "명단을 보려면 교사 비밀번호를 적어 주세요.", "err"); $("#pw2").focus(); return; }
    setStatus("#roster-status", `<span class="spin"></span> 불러오는 중…`); $("#reload-roster").hidden = false;
    try {
      const { results } = await API.post({ action: "results", password: pw, id: rosterId });
      const tb = $("#roster tbody");
      tb.innerHTML = results.map((r) => `<tr><td>${esc(r.name)}</td><td>${esc(fmtTime(r.time))}</td><td>${esc(fmtDur(r.seconds))}</td><td>${esc(r.miss)}</td><td class="stars-cell">${"★".repeat(Number(r.stars) || 0)}</td><td>${isTower(r.building) ? `🏙️ ${towerN(r.building)}층` : r.building && BUILDINGS[r.building] ? esc(BUILDINGS[r.building][1] + " " + BUILDINGS[r.building][0]) : ""}</td></tr>`).join("");
      $("#roster").hidden = !results.length; $("#roster-count").textContent = `${results.length}명`;
      setStatus("#roster-status", results.length ? "끝낸 순서대로 보여요. 같은 시트의 '결과' 탭에도 쌓여 있어요." : "아직 끝낸 학생이 없어요.", results.length ? "good" : "");
    } catch (e) { setStatus("#roster-status", esc(e.message || "불러오지 못했어요."), "err"); }
  }
  $("#reload-roster").addEventListener("click", loadRoster);
  $("#pw2").addEventListener("keydown", (e) => { if (e.key === "Enter") loadRoster(); });

  /* ======================================================
     GAME
     ====================================================== */
  let G = null;
  let fontsReady = null;
  function waitFonts() {
    if (!fontsReady) fontsReady = Promise.race([
      Promise.all([document.fonts.load('800 60px "Bricolage Grotesque"'), document.fonts.load('400 30px "Bagel Fat One"')]).catch(() => {}),
      sleep(2000),
    ]);
    return fontsReady;
  }

  async function startGame(set, prog) {
    disposeThree();
    G = {
      set: clone(set),
      items: set.items.map((it, id) => ({ ...it, id })),
      matched: new Set(), placed: new Set(), filled: new Set(),
      miss: 0, energy: 0, stage: 1, t0: Date.now(), submitted: false, selEn: null, selKo: null, selChip: null, selSlot: null,
    };
    if (prog) Object.assign(G, { restoring: true, miss: prog.miss || 0, t0: prog.t0 || Date.now(), endAt: prog.endAt, built: prog.built, builtMsg: prog.builtMsg, builtCls: prog.builtCls });
    const g = G;
    $("#g-title").textContent = set.title || "";
    G.world = WORLDS[set.world] ? set.world : "main";
    $("#st2").textContent = `2 · ${W_(G.world).step}`;
    $("#done").hidden = true; $("#done").innerHTML = "";
    $("#stage1").hidden = false; $("#stage2").hidden = true; $("#to-stage2").hidden = true;
    $("#sent-card").className = "sentence-card";
    $("#sent-card").innerHTML = `<span class="lbl">문장</span><p class="ko">짝을 맞히면 그 단어가 들어간 쉬운 문장이 여기 나와요.</p>`;
    updateStepper(); updateMiss(); updateSkip();
    buildMatch();
    await waitFonts();
    if (G !== g) return;
    buildPuzzle();
    layoutPuzzle();
    if (prog) restoreGame(prog);
    saveGame();
  }
  $("#restart").addEventListener("click", () => { if (G) startGame(G.set); });
  function updateStepper() {
    $("#st1").className = G.stage === 1 ? "on" : "done";
    $("#st2").className = G.stage === 2 ? "on" : "";
    saveGame();
  }
  function updateMiss() { $("#g-miss").textContent = `실수 ${G.miss}`; saveGame(); }

  /* ---------- 진행 저장·복원 (새로고침해도 이어서) ---------- */
  function saveGame() {
    if (!G || G.restoring) return;
    ui.game = { set: G.set, stage: G.stage, matched: [...G.matched], placed: [...G.placed], filled: [...G.filled], miss: G.miss, t0: G.t0, endAt: G.endAt, built: G.built, builtMsg: G.builtMsg, builtCls: G.builtCls };
    saveUI();
  }
  // 같은 문제일 때만 이어서 한다 (선생님이 문제를 고쳤으면 처음부터)
  const progFor = (set) => (ui.game?.set && JSON.stringify(ui.game.set.items) === JSON.stringify(set.items) ? ui.game : null);
  function restoreGame(prog) {
    const has = (id) => id >= 0 && id < G.items.length;
    for (const id of prog.matched || []) {
      if (!has(id) || G.matched.has(id)) continue;
      G.matched.add(id);
      for (const c of [$(`#col-en .card[data-id="${id}"]`), $(`#col-ko .card[data-id="${id}"]`)]) if (c) { c.classList.add("ok"); c.disabled = true; }
      unlockPiece(id);
    }
    for (const id of prog.placed || []) {
      const p = G.matched.has(id) && G.pz.pieces.find((q) => q.itemId === id); if (!p) continue;
      p.state = "placed"; p.el.classList.add("placed"); p.el.style.zIndex = 2; G.placed.add(id);
    }
    updateMatchCount(); updatePuzzleCount(); layoutPuzzle();
    if (prog.stage !== 2) { G.restoring = false; checkStage1(); return; }
    startStage2();
    for (const id of prog.filled || []) {
      if (!has(id) || G.filled.has(id)) continue;
      G.filled.add(id);
      $(`#bank .chip[data-id="${id}"]`)?.remove();
      const slot = $(`#blanks .slot[data-id="${id}"]`);
      slot.textContent = G.items[id].answer; slot.classList.add("ok"); slot.disabled = true; slot.closest("li").classList.add("ok");
      $("#collected").insertAdjacentHTML("beforeend", `<li><b>${esc(G.items[id].word)}</b> · ${esc(G.items[id].meaning)}</li>`);
      G.energy++; addEnergyBlock();
    }
    if (G.energy) $("#three-empty").hidden = true;
    updateBlankCount(); updateEnergy();
    G.restoring = false;
    if (G.filled.size === G.items.length) finish();
  }

  /* ---------- 1단계 건너뛰기: 교사가 '내 문제' 탭에서 허용하면 버튼이 나온다 (미리보기에서는 늘 보임) ---------- */
  function updateSkip() {
    const on = !!G && G.stage === 1 && (!STUDENT || !!G.set.skip1);
    $("#skip1").hidden = !on;
    $("#skip1-text").textContent = STUDENT ? "선생님이 1단계를 건너뛰어도 된다고 했어요." : "미리보기: 학생 화면에는 '내 문제' 탭에서 허용해야 나와요.";
  }
  $("#skip1-go").addEventListener("click", () => { if (G && G.stage === 1) startStage2(); });
  // 학생이 1단계를 하는 동안 30초마다 허용 여부를 다시 확인한다
  setInterval(async () => {
    if (!STUDENT || SET_ID === "sample" || !API.ready() || !G || G.stage !== 1 || document.hidden) return;
    try {
      const { set } = await API.get({ action: "set", id: SET_ID });
      if (G && G.stage === 1) { G.set.skip1 = !!JSON.parse(set.data).skip1; updateSkip(); }
    } catch {}
  }, 30000);

  /* ---------- stage 1: matching ---------- */
  function buildMatch() {
    const en = $("#col-en"), ko = $("#col-ko");
    $$(".card", en).forEach((n) => n.remove()); $$(".card", ko).forEach((n) => n.remove());
    for (const it of shuffle(G.items)) en.insertAdjacentHTML("beforeend", `<button class="card en" data-id="${it.id}">${esc(it.word)}</button>`);
    for (const it of shuffle(G.items)) ko.insertAdjacentHTML("beforeend", `<button class="card ko" data-id="${it.id}">${esc(it.meaning)}</button>`);
    updateMatchCount();
  }
  function updateMatchCount() { $("#match-count").textContent = `${G.matched.size} / ${G.items.length}`; saveGame(); }
  function onCard(e) {
    const b = e.target.closest(".card"); if (!b || !G || G.stage !== 1) return;
    const id = Number(b.dataset.id); const side = b.classList.contains("en") ? "selEn" : "selKo";
    if (G.matched.has(id) || G.lock) return;
    G[side] = G[side] === id ? null : id;
    renderSel();
    if (G.selEn != null && G.selKo != null) checkPair();
  }
  $("#col-en").addEventListener("click", onCard); $("#col-ko").addEventListener("click", onCard);
  function renderSel() {
    for (const c of $$("#col-en .card")) c.classList.toggle("sel", Number(c.dataset.id) === G.selEn);
    for (const c of $$("#col-ko .card")) c.classList.toggle("sel", Number(c.dataset.id) === G.selKo);
  }
  function checkPair() {
    const a = G.selEn, b = G.selKo;
    const en = $(`#col-en .card[data-id="${a}"]`), ko = $(`#col-ko .card[data-id="${b}"]`);
    const same = a === b || G.items[a].meaning.trim() === G.items[b].meaning.trim() && G.items[a].word.toLowerCase() === G.items[b].word.toLowerCase();
    if (same) {
      G.matched.add(a);
      en.classList.remove("sel"); ko.classList.remove("sel");
      en.classList.add("ok"); ko.classList.add("ok"); en.disabled = true; ko.disabled = true;
      if (a !== b) { ko.dataset.id = a; }
      G.selEn = G.selKo = null;
      showSentence(G.items[a]);
      unlockPiece(a);
      updateMatchCount(); checkStage1();
    } else {
      G.miss++; updateMiss(); G.lock = true;
      en.classList.add("no"); ko.classList.add("no");
      setTimeout(() => { en.classList.remove("no", "sel"); ko.classList.remove("no", "sel"); G.selEn = G.selKo = null; G.lock = false; }, 450);
    }
  }
  function highlight(sentence, answer) {
    const f = findAnswer(sentence, answer);
    if (!f) return esc(sentence);
    return esc(sentence.slice(0, f.index)) + "<mark>" + esc(f.text) + "</mark>" + esc(sentence.slice(f.index + f.text.length));
  }
  function showSentence(it) {
    const c = $("#sent-card");
    c.innerHTML = `<span class="lbl">${esc(it.word)} · ${esc(it.meaning)}${it.pos ? " · " + esc(it.pos) : ""}</span><p class="en">${highlight(it.sentence, it.answer)}</p>${it.sentenceKo ? `<p class="ko">${esc(it.sentenceKo)}</p>` : ""}`;
    c.classList.remove("fresh"); void c.offsetWidth; c.classList.add("fresh");
  }

  /* ---------- stage 1: jigsaw ---------- */
  const C = 240, TAB = Math.round(C * 0.32), RES = 1.5;
  const POSTER = ["#1F7A8C", "#F3B12B", "#E4572E", "#2448D8", "#3DAA6D", "#F28CA6", "#7A4FD1"];
  function gridFor(n) {
    let best = null;
    for (let rows = 1; rows <= 4; rows++) for (let cols = 1; cols <= 5; cols++) {
      const cells = cols * rows; if (cells < n) continue;
      const score = (cells - n) * 1.0 + Math.abs(cols / rows - 4 / 3) * 1.4;
      if (!best || score < best.score) best = { cols, rows, score };
    }
    return best;
  }
  function tabEdge(ctx, ax, ay, bx, by, s) {
    if (!s) { ctx.lineTo(bx, by); return; }
    const dx = bx - ax, dy = by - ay, nx = dy, ny = -dx;
    const P = (u, v) => [ax + dx * u + nx * v * s, ay + dy * u + ny * v * s];
    const L = (u, v) => ctx.lineTo(...P(u, v));
    const B = (a, b, c) => ctx.bezierCurveTo(...P(...a), ...P(...b), ...P(...c));
    L(0.37, 0);
    B([0.43, 0], [0.44, 0.06], [0.41, 0.10]);
    B([0.34, 0.18], [0.39, 0.30], [0.50, 0.30]);
    B([0.61, 0.30], [0.66, 0.18], [0.59, 0.10]);
    B([0.56, 0.06], [0.57, 0], [0.63, 0]);
    L(1, 0);
  }
  function piecePath(ctx, e) {
    ctx.beginPath(); ctx.moveTo(0, 0);
    tabEdge(ctx, 0, 0, C, 0, e.top); tabEdge(ctx, C, 0, C, C, e.right);
    tabEdge(ctx, C, C, 0, C, e.bottom); tabEdge(ctx, 0, C, 0, 0, e.left);
    ctx.closePath();
  }
  function starPath(ctx, cx, cy, r1, r2) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? r2 : r1; ctx[i ? "lineTo" : "moveTo"](cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
    ctx.closePath();
  }
  function drawPoster(W, H, cells, cols) {
    const cv = document.createElement("canvas"); cv.width = W * RES; cv.height = H * RES;
    const ctx = cv.getContext("2d"); ctx.scale(RES, RES);
    const pal = shuffle(POSTER);
    ctx.fillStyle = pal[0]; ctx.fillRect(0, 0, W, H);
    // diagonal bands
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(-0.42);
    const span = Math.hypot(W, H); const bw = 150;
    for (let x = -span, i = 0; x < span; x += bw, i++) { ctx.fillStyle = pal[i % pal.length]; ctx.fillRect(x, -span, bw + 1, span * 2); }
    ctx.restore();
    // big soft rings
    for (let i = 0; i < Math.max(4, cells.length); i++) {
      ctx.beginPath(); ctx.arc(Math.random() * W, Math.random() * H, 60 + Math.random() * 160, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,255,255,.14)"; ctx.fill();
      ctx.lineWidth = 10; ctx.strokeStyle = "rgba(255,255,255,.18)"; ctx.stroke();
    }
    // dots
    ctx.fillStyle = "rgba(20,25,40,.18)";
    for (let y = 18; y < H; y += 36) for (let x = 18 + (y / 36 % 2) * 18; x < W; x += 36) { ctx.beginPath(); ctx.arc(x, y, 2.4, 0, Math.PI * 2); ctx.fill(); }
    // words / bonus stars
    cells.forEach((word, idx) => {
      const r = Math.floor(idx / cols), c = idx % cols;
      const cx = c * C + C / 2, cy = r * C + C / 2;
      ctx.save(); ctx.translate(cx, cy); ctx.rotate((Math.random() - 0.5) * 0.22);
      if (word) {
        let size = 64; ctx.font = `800 ${size}px "Bricolage Grotesque", sans-serif`;
        const w = ctx.measureText(word).width; if (w > C * 0.74) size = Math.floor(size * C * 0.74 / w);
        ctx.font = `800 ${size}px "Bricolage Grotesque", sans-serif`;
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.lineJoin = "round"; ctx.lineWidth = Math.max(6, size * 0.16); ctx.strokeStyle = "#14202A"; ctx.strokeText(word, 0, 0);
        ctx.fillStyle = "#FFFFFF"; ctx.fillText(word, 0, 0);
      } else {
        starPath(ctx, 0, 0, 70, 30); ctx.fillStyle = "#FFFFFF"; ctx.fill(); ctx.lineWidth = 6; ctx.lineJoin = "round"; ctx.strokeStyle = "#14202A"; ctx.stroke();
      }
      ctx.restore();
    });
    return cv;
  }
  function buildPuzzle() {
    const stage = $("#pstage");
    $$(".piece", stage).forEach((n) => n.remove());
    stage.classList.remove("complete");
    const n = G.items.length; const { cols, rows } = gridFor(n);
    const W = cols * C, H = rows * C;
    const order = shuffle([...Array(cols * rows).keys()]);
    const cellItem = Array(cols * rows).fill(null);
    G.items.forEach((it, i) => { cellItem[order[i]] = it.id; });
    const hE = [...Array(rows)].map(() => [...Array(cols)].map(() => (Math.random() < 0.5 ? 1 : -1)));
    const vE = [...Array(rows)].map(() => [...Array(cols)].map(() => (Math.random() < 0.5 ? 1 : -1)));
    const poster = drawPoster(W, H, cellItem.map((id) => (id == null ? null : G.items[id].word)), cols);
    const pieces = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const cell = r * cols + c; const itemId = cellItem[cell];
      const e = { top: r ? -vE[r - 1][c] : 0, right: c < cols - 1 ? hE[r][c] : 0, bottom: r < rows - 1 ? vE[r][c] : 0, left: c ? -hE[r][c - 1] : 0 };
      const S = C + 2 * TAB;
      const cv = document.createElement("canvas"); cv.width = S * RES; cv.height = S * RES; cv.className = "piece";
      const ctx = cv.getContext("2d", { willReadFrequently: true });
      ctx.scale(RES, RES); ctx.translate(TAB, TAB); piecePath(ctx, e);
      ctx.save(); ctx.clip(); ctx.drawImage(poster, -c * C, -r * C, W, H); ctx.restore();
      ctx.lineJoin = "round"; ctx.lineWidth = 4; ctx.strokeStyle = "rgba(255,255,255,.6)"; ctx.stroke();
      ctx.lineWidth = 1.5; ctx.strokeStyle = "rgba(10,15,25,.45)"; ctx.stroke();
      const p = { r, c, e, itemId, el: cv, ctx, x: 0, y: 0, k: 1, state: itemId == null ? "placed" : "hidden", slot: -1 };
      cv.hidden = p.state === "hidden";
      if (p.state === "placed") cv.classList.add("placed");
      cv._p = p; stage.append(cv); pieces.push(p);
    }
    G.pz = { cols, rows, W, H, poster, pieces, trayOrder: [], s: 1, z: 10 };
    updatePuzzleCount();
  }
  function updatePuzzleCount() { $("#puzzle-count").textContent = `조각 ${G.placed.size} / ${G.items.length}`; saveGame(); }
  function layoutPuzzle() {
    if (!G?.pz || G.stage !== 1 || $("#view-game").hidden) return;
    const pz = G.pz, host = $("#puzzle-host"), stage = $("#pstage");
    const availW = host.clientWidth; if (!availW) return;
    const maxH = Math.max(220, window.innerHeight * 0.4);
    const boardW = Math.min(availW, maxH * pz.W / pz.H), s = boardW / pz.W, boardH = pz.H * s;
    const cellCss = C * s, n = G.items.length;
    let k = 0.62, perRow, trayRows, slotH;
    for (;;) { const slot = cellCss * k * 1.5; perRow = Math.max(1, Math.floor(boardW / slot)); trayRows = Math.ceil(n / perRow); slotH = slot; if (trayRows <= 2 || k <= 0.34) break; k -= 0.04; }
    const slotW = boardW / perRow, gap = 12, trayTop = boardH + gap, trayH = trayRows * slotH + 22;
    Object.assign(pz, { s, boardW, boardH, k, perRow, slotW, slotH, trayTop });
    stage.style.width = boardW + "px"; stage.style.height = trayTop + trayH + "px";
    const tb = $("#tray-bg"); tb.style.top = trayTop + "px"; tb.style.height = trayH + "px";
    drawBoard();
    const pw = (C + 2 * TAB) * s;
    for (const p of pz.pieces) {
      p.el.style.width = pw + "px"; p.el.style.height = pw + "px";
      if (p.state === "placed") { p.x = (p.c * C + C / 2) * s; p.y = (p.r * C + C / 2) * s; p.k = 1; }
      else if (p.state === "tray" || p.state === "drag") { setTrayPos(p); if (p.state === "drag") p.state = "tray"; }
      applyPiece(p);
    }
  }
  function setTrayPos(p) {
    const pz = G.pz; const j = p.slot; const col = j % pz.perRow, row = Math.floor(j / pz.perRow);
    p.x = pz.slotW * (col + 0.5); p.y = pz.trayTop + 18 + pz.slotH * (row + 0.5); p.k = pz.k;
  }
  function applyPiece(p) {
    const pw = (C + 2 * TAB) * G.pz.s;
    p.el.style.left = p.x - pw / 2 + "px"; p.el.style.top = p.y - pw / 2 + "px"; p.el.style.scale = p.k;
  }
  function drawBoard() {
    const pz = G.pz, cv = $("#board"), dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(pz.boardW * dpr); cv.height = Math.round(pz.boardH * dpr);
    cv.style.width = pz.boardW + "px"; cv.style.height = pz.boardH + "px";
    const ctx = cv.getContext("2d"); ctx.setTransform(dpr * pz.s, 0, 0, dpr * pz.s, 0, 0);
    ctx.fillStyle = cssVar("--surface-2") || "#eee"; ctx.fillRect(0, 0, pz.W, pz.H);
    ctx.globalAlpha = 0.16; ctx.drawImage(pz.poster, 0, 0, pz.W, pz.H); ctx.globalAlpha = 1;
    ctx.strokeStyle = cssVar("--muted") || "#888"; ctx.globalAlpha = 0.45; ctx.lineWidth = 2 / pz.s; ctx.setLineDash([8, 7]);
    for (const p of pz.pieces) { ctx.save(); ctx.translate(p.c * C, p.r * C); piecePath(ctx, p.e); ctx.stroke(); ctx.restore(); }
    ctx.setLineDash([]); ctx.globalAlpha = 1;
  }
  function unlockPiece(itemId) {
    const p = G.pz?.pieces.find((q) => q.itemId === itemId); if (!p || p.state !== "hidden") return;
    p.slot = G.pz.trayOrder.length; G.pz.trayOrder.push(p);
    p.state = "tray"; p.el.hidden = false; setTrayPos(p); applyPiece(p);
    p.el.style.zIndex = ++G.pz.z;
    p.el.classList.remove("born"); void p.el.offsetWidth; p.el.classList.add("born");
  }

  let drag = null;
  function pickPiece(cx, cy) {
    for (const node of document.elementsFromPoint(cx, cy)) {
      const p = node._p; if (!p || p.state !== "tray") continue;
      const r = node.getBoundingClientRect();
      const lx = Math.floor((cx - r.left) / r.width * node.width), ly = Math.floor((cy - r.top) / r.height * node.height);
      try { if (p.ctx.getImageData(lx, ly, 1, 1).data[3] > 20) return p; } catch { return p; }
    }
    return null;
  }
  const pstage = $("#pstage");
  pstage.addEventListener("pointerdown", (e) => {
    if (!G?.pz || drag) return;
    const p = pickPiece(e.clientX, e.clientY); if (!p) return;
    e.preventDefault();
    const rect = pstage.getBoundingClientRect(); const px = e.clientX - rect.left, py = e.clientY - rect.top;
    const L = (px - p.x) / p.k, M = (py - p.y) / p.k;
    drag = { p, id: e.pointerId, ox: -L, oy: -M };
    p.state = "drag"; p.k = 1; p.x = px - L; p.y = py - M;
    p.el.classList.remove("anim", "born", "snap"); p.el.classList.add("dragging"); p.el.style.zIndex = ++G.pz.z;
    try { pstage.setPointerCapture(e.pointerId); } catch {}
    applyPiece(p);
  });
  pstage.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const rect = pstage.getBoundingClientRect(); const p = drag.p;
    p.x = Math.min(rect.width, Math.max(0, e.clientX - rect.left + drag.ox));
    p.y = Math.min(rect.height, Math.max(0, e.clientY - rect.top + drag.oy));
    applyPiece(p);
  });
  function endDrag(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const p = drag.p; drag = null;
    const s = G.pz.s, tx = (p.c * C + C / 2) * s, ty = (p.r * C + C / 2) * s;
    p.el.classList.remove("dragging"); p.el.classList.add("anim");
    if (Math.hypot(p.x - tx, p.y - ty) < C * s * 0.36) {
      p.state = "placed"; p.x = tx; p.y = ty; p.k = 1; p.el.classList.add("placed", "snap"); p.el.style.zIndex = 2;
      G.placed.add(p.itemId); updatePuzzleCount(); checkStage1();
    } else { p.state = "tray"; setTrayPos(p); }
    applyPiece(p);
  }
  pstage.addEventListener("pointerup", endDrag);
  pstage.addEventListener("pointercancel", endDrag);
  new ResizeObserver(() => { if (!drag) layoutPuzzle(); }).observe($("#puzzle-host"));

  function checkStage1() {
    if (G.matched.size === G.items.length && G.placed.size === G.items.length) {
      $("#pstage").classList.add("complete");
      $("#to-stage2").hidden = false;
      $("#to-stage2").scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "nearest" });
    }
  }
  $("#to-stage2").addEventListener("click", startStage2);

  /* ---------- stage 2: blanks + 3D ---------- */
  function startStage2() {
    G.stage = 2; updateStepper(); updateSkip();
    $("#stage1").hidden = true; $("#stage2").hidden = false;
    $("#bank").innerHTML = shuffle(G.items).map((it) => `<button class="chip" data-id="${it.id}">${esc(it.answer)}</button>`).join("");
    $("#blanks").innerHTML = G.items.map((it) => {
      const f = findAnswer(it.sentence, it.answer);
      const before = f ? it.sentence.slice(0, f.index) : it.sentence + " ";
      const after = f ? it.sentence.slice(f.index + f.text.length) : "";
      return `<li data-id="${it.id}"><p class="en">${esc(before)}<button class="slot" data-id="${it.id}" aria-label="${it.id + 1}번 빈칸">?</button>${esc(after)}</p>${it.sentenceKo ? `<p class="ko">${esc(it.sentenceKo)}</p>` : ""}</li>`;
    }).join("");
    $("#collected").innerHTML = "";
    $("#three-empty").hidden = false; $("#three-msg").innerHTML = "";
    const W = W_(G.world);
    $("#site-h").textContent = W.site;
    $("#three-empty").innerHTML = W.empty;
    $("#s2-hint").textContent = `단어 카드를 누른 다음 빈칸을 누르세요. 맞힐 때마다 에너지가 모이고, 가득 차면 ${G.world === "main" ? "우리 반 마을에 세울 기관이 나와요" : W.s2 || `알에서 ${W.subj} 깨어나 우리 반 ${W.name}에 살게 돼요`}.`;
    updateBlankCount(); G.energy = 0; updateEnergy();
    initThree();
    window.scrollTo({ top: 0, behavior: reduced() ? "auto" : "smooth" });
  }
  function updateBlankCount() { $("#blank-count").textContent = `${G.filled.size} / ${G.items.length}`; saveGame(); }
  function renderS2Sel() {
    for (const c of $$("#bank .chip")) c.classList.toggle("sel", Number(c.dataset.id) === G.selChip);
    for (const s of $$("#blanks .slot")) s.classList.toggle("target", Number(s.dataset.id) === G.selSlot);
  }
  $("#bank").addEventListener("click", (e) => {
    const b = e.target.closest(".chip"); if (!b || G.lock) return;
    const id = Number(b.dataset.id); G.selChip = G.selChip === id ? null : id; renderS2Sel();
    if (G.selChip != null && G.selSlot != null) checkBlank();
  });
  $("#blanks").addEventListener("click", (e) => {
    const s = e.target.closest(".slot"); if (!s || G.lock) return;
    const id = Number(s.dataset.id); if (G.filled.has(id)) return;
    G.selSlot = G.selSlot === id ? null : id; renderS2Sel();
    if (G.selChip != null && G.selSlot != null) checkBlank();
  });
  function checkBlank() {
    const chipId = G.selChip, slotId = G.selSlot;
    const chip = $(`#bank .chip[data-id="${chipId}"]`), slot = $(`#blanks .slot[data-id="${slotId}"]`);
    const ok = chipId === slotId || G.items[chipId].answer.toLowerCase() === G.items[slotId].answer.toLowerCase();
    if (ok) {
      G.filled.add(slotId); G.selChip = G.selSlot = null;
      chip.remove(); slot.textContent = G.items[slotId].answer; slot.classList.remove("target"); slot.classList.add("ok"); slot.disabled = true;
      slot.closest("li").classList.add("ok");
      reveal(G.items[slotId], slot); updateBlankCount();
      if (G.filled.size === G.items.length) setTimeout(finish, reduced() ? 1100 : 2000);
    } else {
      G.miss++; updateMiss(); G.lock = true;
      chip.classList.add("no"); slot.classList.add("no");
      setTimeout(() => { chip.classList.remove("no", "sel"); slot.classList.remove("no", "target"); G.selChip = G.selSlot = null; G.lock = false; }, 450);
    }
  }
  function reveal(it, slotEl) {
    const m = $("#three-msg");
    m.innerHTML = `<span class="big">${esc(it.answer)}</span>${esc(it.meaning)} · 에너지 +1`;
    $("#collected").insertAdjacentHTML("beforeend", `<li><b>${esc(it.word)}</b> · ${esc(it.meaning)}</li>`);
    const g = G;
    flyEnergy(slotEl, () => {
      if (G !== g) return;
      G.energy++;
      $("#three-empty").hidden = true;
      m.classList.remove("pop"); void m.offsetWidth; m.classList.add("pop");
      updateEnergy(); addEnergyBlock();
    });
  }
  function updateEnergy() {
    const n = G.items.length, e = Math.min(G.energy, n);
    $("#energy-fill").style.width = (n ? (e / n) * 100 : 0) + "%";
    $("#energy-num").textContent = `${e} / ${n}`;
    $("#energy").classList.toggle("full", e >= n);
  }

  /* ---------- energy bolt: bursts at the answered blank, then flies into the energy bar ---------- */
  function flyEnergy(fromEl, done) {
    let box = $("#bolt-fly");
    if (!box) {
      box = document.createElement("div"); box.id = "bolt-fly"; box.className = "bolt-fly"; box.hidden = true; box.setAttribute("aria-hidden", "true");
      box.innerHTML = `<div class="pop-burst"></div><span class="bolt-icon">⚡</span><span class="bolt-plus">+1</span>`;
      document.body.append(box);
    }
    const vw = window.innerWidth, vh = window.innerHeight, size = 120;
    const fr = (fromEl || $("#blanks")).getBoundingClientRect();
    const sx = Math.min(vw - size / 2, Math.max(size / 2, fr.left + fr.width / 2));
    const sy = Math.min(vh - size / 2, Math.max(size / 2, fr.top + fr.height / 2));
    const tr = $("#energy").getBoundingClientRect();
    const tx = Math.min(vw, Math.max(0, tr.left + tr.width / 2)), ty = Math.min(vh + 40, Math.max(-40, tr.top + tr.height / 2));
    box.style.width = box.style.height = size + "px";
    box.style.left = sx + "px"; box.style.top = sy + "px";
    box.hidden = false;
    box._anim?.cancel(); clearTimeout(box._t);
    const finishFly = () => { box.hidden = true; done && done(); };
    if (reduced() || !box.animate) { box._t = setTimeout(finishFly, 400); return; }
    const T = (x, y, s) => `translate(calc(-50% + ${x}px), calc(-50% + ${y}px)) scale(${s})`;
    const dx = tx - sx, dy = ty - sy;
    box._anim = box.animate([
      { transform: T(0, 0, 0.3), opacity: 0, offset: 0 },
      { transform: T(0, 0, 1.15), opacity: 1, offset: 0.2 },
      { transform: T(0, 0, 1), opacity: 1, offset: 0.4 },
      { transform: T(dx, dy, 0.35), opacity: 0.9, offset: 1 },
    ], { duration: 1000, easing: "ease-in-out" });
    box._anim.onfinish = finishFly;
    box.querySelector(".pop-burst").animate([{ transform: "scale(.3)", opacity: 0 }, { transform: "scale(1.3)", opacity: 1, offset: 0.2 }, { transform: "scale(1.6)", opacity: 0, offset: 0.6 }, { opacity: 0 }], { duration: 1000 });
  }

  function finish() {
    const n = G.items.length, miss = G.miss;
    const stars = miss === 0 ? 3 : miss <= Math.ceil(n / 3) ? 2 : 1;
    if (!G.endAt) { G.endAt = Date.now(); saveGame(); }
    const seconds = Math.round((G.endAt - G.t0) / 1000);
    const d = $("#done");
    d.innerHTML = `<span class="stars" aria-label="별 ${stars}개">${"★".repeat(stars)}${"☆".repeat(3 - stars)}</span><div class="done-text"><h2 id="done-h">에너지 가득!</h2><p>${n}개 단어 · 실수 ${miss}번 · ${fmtDur(seconds)}</p><p id="submit-status"></p></div><div class="done-acts" id="done-acts"><button class="btn big" id="again">다시 하기</button></div>`;
    d.hidden = false;
    $("#again").addEventListener("click", () => startGame(G.set));
    $("#st2").className = "done";
    if (G.built) { showBuilt(); return; } // 새로고침 뒤: 이미 지은 기관을 다시 보여 준다
    const real = STUDENT && studentName && SET_ID !== "sample" && API.ready();
    if (real) { if (!G.submitted) submitResult({ stars, seconds, miss, n }); return; }
    // 미리보기·연습: 마을에는 넣지 않고 기관만 뽑아 보여 준다
    G.built = G.world === "tower" ? "tower:" + towerFloors(miss, seconds, n).total : pickBuildingLocal(G.world);
    G.builtMsg = (STUDENT ? "연습용 문제라" : "미리보기라") + (G.world === "main" ? " 마을에는 세워지지 않아요." : G.world === "tower" ? " 우리 반 빌딩에는 올라가지 않아요." : ` ${W_(G.world).name}에는 가지 않아요.`);
    saveGame(); showBuilt();
  }
  function showBuilt() {
    $("#submit-status").textContent = G.builtMsg || "";
    completeBuilding(G.built);
    const cls = G.builtCls;
    if (cls && !$("#to-village")) {
      const tw = isTower(G.built);
      $("#done-acts").insertAdjacentHTML("afterbegin", `<button class="btn primary big" id="to-village">${tw ? "🏙️ 모두의 빌딩 마을 보기 →" : "우리 반 마을 보기 →"}</button>`);
      $("#to-village").addEventListener("click", () => openVillageFromGame(tw ? "tower" : cls));
    }
  }
  async function submitResult(r) {
    G.submitted = true;
    const s = $("#submit-status");
    s.innerHTML = `<span class="spin"></span> ${W_(G.world).wait}`;
    setSiteBusy(true);
    try {
      const j = await API.post({ action: "result", id: SET_ID, name: studentName, miss: r.miss, stars: r.stars, seconds: r.seconds, words: r.n });
      setSiteBusy(false);
      if (isTower(j.building)) {
        const cls = parseSid(studentName);
        G.built = j.building; G.builtCls = cls ? cls.cls : null;
        G.builtMsg = j.dup ? `이 활동으로는 이미 ${towerN(j.building)}층을 올렸어요. 처음 올린 층이 그대로 남아요.` : `${cls ? clsLabel(cls.cls) + " " : ""}빌딩에 ${towerN(j.building)}층이 올라갔어요!`;
        saveGame(); showBuilt(); return;
      }
      if (!j.building || !BUILDINGS[j.building]) { s.textContent = `${studentName} 이름으로 선생님께 제출했어요.`; return; }
      const b = BUILDINGS[j.building], cls = parseSid(studentName), W = W_(worldOf(j.building));
      G.built = j.building; G.builtCls = cls ? cls.cls : null;
      G.builtMsg = j.dup
        ? `이 활동으로는 이미 ${b[0]}을(를) ${W.done}. ${W === WORLDS.main ? "마을" : W.name}에는 그대로 하나만 있어요.`
        : `${cls ? clsLabel(cls.cls) + " " : ""}${W.arrive}`;
      saveGame(); showBuilt();
    } catch (e) {
      setSiteBusy(false);
      G.submitted = false;
      s.innerHTML = `제출하지 못했어요. <button class="btn small" id="resubmit">다시 제출</button>`;
      $("#resubmit").onclick = () => submitResult(r);
    }
  }
  function completeBuilding(key) {
    if (isTower(key)) {
      const f = towerN(key), d = G.endAt && G.t0 ? towerFloors(G.miss, Math.round((G.endAt - G.t0) / 1000), G.items.length) : null;
      $("#done-h").textContent = `🏙️ ${f}층 올렸어요!`;
      const m = $("#three-msg");
      m.innerHTML = `<span class="big">🏙️ +${f}층</span>${d && d.total === f ? `참여 1 · 정확 ${d.acc} · 속도 ${d.speed}` : "우리 반 빌딩에 올라가요"}`;
      m.classList.remove("pop"); void m.offsetWidth; m.classList.add("pop");
      showSiteBuilding(key); return;
    }
    const b = BUILDINGS[key]; if (!b) return;
    const tag = RARITY[b[2]], W = W_(worldOf(key));
    $("#done-h").textContent = `${b[1]} ${b[0]} ${W.made}!`;
    const m = $("#three-msg");
    m.innerHTML = `<span class="big">${b[1]} ${esc(b[0])}</span>${tag ? `<span class="rare r${b[2]}">${tag}</span> ` : ""}${W.got}`;
    m.classList.remove("pop"); void m.offsetWidth; m.classList.add("pop");
    showSiteBuilding(key);
  }

  /* ---------- buildings ---------- */
  // key: [이름, 이모지, 희귀도(0 보통·1 희귀·2 전설)] — WordPuzzle.gs의 BUILDINGS와 키를 맞춘다
  const BUILDINGS = {
    hospital: ["병원", "🏥", 0], school: ["학교", "🏫", 0], fire: ["소방서", "🚒", 0], police: ["경찰서", "🚓", 0],
    library: ["도서관", "📚", 0], post: ["우체국", "📮", 0], bank: ["은행", "🏦", 0], cafe: ["카페", "☕", 0],
    bakery: ["빵집", "🥐", 0], market: ["시장", "🛒", 0], park: ["공원", "🌳", 0], station: ["기차역", "🚉", 0],
    cityhall: ["시청", "🏛️", 0], museum: ["박물관", "🖼️", 0], theater: ["극장", "🎭", 0], stadium: ["경기장", "🏟️", 0],
    pool: ["수영장", "🏊", 0], flowershop: ["꽃집", "💐", 0], windmill: ["풍차 방앗간", "🌾", 0],
    pcroom: ["PC방", "🖥️", 0], convenience: ["편의점", "🏪", 0], pharmacy: ["약국", "💊", 0], bookstore: ["서점", "📖", 0],
    cinema: ["영화관", "🎬", 0], karaoke: ["노래방", "🎤", 0], gym: ["체육관", "🏋️", 0], bunsik: ["분식집", "🍢", 0],
    chicken: ["치킨집", "🍗", 0], icecream: ["아이스크림 가게", "🍦", 0], laundry: ["빨래방", "🧺", 0], hairshop: ["미용실", "💈", 0],
    apartment: ["아파트", "🏢", 0], hotel: ["호텔", "🏨", 0], gas: ["주유소", "⛽", 0], bus: ["버스 터미널", "🚌", 0],
    playground: ["놀이터", "🎠", 0], farm: ["농장", "🐄", 0], arcade: ["오락실", "🕹️", 0], toystore: ["장난감 가게", "🧸", 0],
    vet: ["동물병원", "🐾", 0], camp: ["캠핑장", "⛺", 0], court: ["농구장", "🏀", 0],
    dentist: ["치과", "🦷", 0], academy: ["학원", "✏️", 0], kindergarten: ["유치원", "🖍️", 0], burger: ["햄버거 가게", "🍔", 0],
    pizza: ["피자 가게", "🍕", 0], ramen: ["라면 가게", "🍜", 0], donut: ["도넛 가게", "🍩", 0], bubbletea: ["버블티 가게", "🧋", 0],
    fruit: ["과일 가게", "🍎", 0], fishmarket: ["수산 시장", "🐟", 0], bowling: ["볼링장", "🎳", 0], tennis: ["테니스장", "🎾", 0],
    soccer: ["축구장", "⚽", 0], skate: ["스케이트장", "⛸️", 0], baseball: ["야구장", "⚾", 0], photo: ["사진관", "📷", 0],
    clothes: ["옷 가게", "👕", 0], shoes: ["신발 가게", "👟", 0], glasses: ["안경점", "👓", 0], music: ["악기점", "🎸", 0],
    artshop: ["화방", "🎨", 0], parking: ["주차장", "🅿️", 0], carwash: ["세차장", "🧽", 0], subway: ["지하철역", "🚇", 0],
    bike: ["자전거 대여소", "🚲", 0], recycling: ["분리수거장", "♻️", 0], solar: ["태양광 발전소", "☀️", 0], windpower: ["풍력 발전기", "💨", 0],
    greenhouse: ["비닐하우스", "🌱", 0], orchard: ["과수원", "🍊", 0], beehive: ["양봉장", "🐝", 0], broadcast: ["방송국", "📺", 0],
    hanok: ["한옥", "🏯", 1], tower: ["전망 타워", "🗼", 1], ferris: ["관람차", "🎡", 1], lighthouse: ["등대", "🔦", 1], observatory: ["천문대", "🔭", 1],
    cheomseongdae: ["첨성대", "🏺", 1], zoo: ["동물원", "🦒", 1], aquarium: ["아쿠아리움", "🐠", 1], coaster: ["롤러코스터", "🎢", 1],
    pyramid: ["피라미드", "🔺", 1], balloon: ["열기구", "🎈", 1],
    airport: ["공항", "✈️", 1], port: ["항구", "⚓", 1], waterpark: ["워터파크", "🌊", 1], circus: ["서커스", "🎪", 1],
    skyscraper: ["초고층 빌딩", "🏙️", 1], igloo: ["이글루", "🧊", 1], treehouse: ["나무 위 집", "🌲", 1], dino: ["공룡 공원", "🦕", 1],
    cablecar: ["케이블카", "🚡", 1],
    castle: ["성", "🏰", 2], bulguksa: ["불국사", "🛕", 2], rocket: ["우주 발사대", "🚀", 2],
    geobukseon: ["거북선", "🐢", 2], liberty: ["자유의 여신상", "🗽", 2], ufo: ["UFO 착륙장", "🛸", 2],
  };
  const RARITY = ["", "희귀", "전설"];
  function pickBuildingLocal(world = "main") {
    const keys = Object.keys(BUILDINGS).filter((k) => worldOf(k) === world), w = keys.map((k) => [10, 4, 1][BUILDINGS[k][2]]);
    let r = Math.random() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < keys.length; i++) { r -= w[i]; if (r < 0) return keys[i]; }
    return keys[0];
  }
  // "20315 김민지" → { grade: 2, cls: "2-3", num: 15, name: "김민지" }
  function parseSid(s) {
    const m = String(s || "").trim().match(/^(\d)(\d{2})(\d{2})\s*(.+)$/);
    if (!m || Number(m[2]) < 1) return null;
    return { grade: Number(m[1]), cls: `${Number(m[1])}-${Number(m[2])}`, num: Number(m[3]), name: m[4].trim() };
  }
  const clsLabel = (c) => { const [g, k] = String(c).split("-"); return `${g}학년 ${k}반`; };

  const MATS = new Map();
  function M(color, o = {}) {
    const k = color + JSON.stringify(o);
    if (!MATS.has(k)) {
      const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.6, metalness: 0.05, flatShading: true }, o));
      m.color.convertSRGBToLinear(); m.emissive.convertSRGBToLinear(); // 렌더러가 sRGB로 내보내므로 적은 색 그대로 보이게
      MATS.set(k, m);
    }
    return MATS.get(k);
  }
  const CL = { wall: 0xF3E3C3, white: 0xF4F5F2, glass: 0x6FB8EA, door: 0x7A4B2E, red: 0xD9534F, gray: 0x9AA4AE, dark: 0x2E3A46, gold: 0xF2B632, green: 0x4CAF62, stone: 0xC9CED3, wood: 0x8A5A3B };
  function buildBuilding(key) {
    if (isTower(key)) return buildTowerPiece(towerN(key));
    if (BUILDINGS[key]?.[3]) return buildCreature(key);
    const g = new THREE.Group();
    const add = (m) => (g.add(m), m);
    const at = (geo, color, x = 0, y = 0, z = 0, o) => { const m = new THREE.Mesh(geo, typeof color === "number" ? M(color, o) : color); m.position.set(x, y, z); return add(m); };
    const box = (w, h, d, c, x = 0, y = 0, z = 0, o) => at(new THREE.BoxGeometry(w, h, d), c, x, y, z, o);
    const cyl = (rt, rb, h, c, x = 0, y = 0, z = 0, seg = 12, o) => at(new THREE.CylinderGeometry(rt, rb, h, seg), c, x, y, z, o);
    const cone = (r, h, c, x = 0, y = 0, z = 0, seg = 8, o) => at(new THREE.ConeGeometry(r, h, seg), c, x, y, z, o);
    const ball = (r, c, x = 0, y = 0, z = 0, o) => at(new THREE.SphereGeometry(r, 14, 10), c, x, y, z, o);
    const dome = (r, c, x = 0, y = 0, z = 0) => at(new THREE.SphereGeometry(r, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2), c, x, y, z);
    const wins = (w, z, y, cols, rows = 1, gap = 0.22, s = 0.13, c = CL.glass) => { for (let i = 0; i < cols; i++) for (let r = 0; r < rows; r++) box(s, s, 0.02, c, -w / 2 + (i + 0.5) * (w / cols), y + r * gap, z, { metalness: 0.25, roughness: 0.3 }); };
    // 박공(삼각) 지붕: x축으로 len만큼 길고, 폭 d, 높이 h, 밑면이 y
    const prism = (len, d, h, c, x, y, z) => { const s = new THREE.Shape(); s.moveTo(-d / 2, 0); s.lineTo(d / 2, 0); s.lineTo(0, h); s.closePath(); const geo = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false }); geo.translate(0, 0, -len / 2); const m = at(geo, c, x, y, z); m.rotation.y = Math.PI / 2; return m; };
    const tree = (x, z, s = 1) => { cyl(0.03 * s, 0.04 * s, 0.16 * s, CL.wood, x, 0.08 * s, z, 6); cone(0.13 * s, 0.3 * s, 0x3E9E57, x, 0.3 * s, z, 7); };
    const awning = (w, z, y, c1, c2) => { const n = 6; for (let i = 0; i < n; i++) { const m = box(w / n, 0.03, 0.2, i % 2 ? c2 : c1, -w / 2 + (i + 0.5) * (w / n), y, z + 0.1); m.rotation.x = 0.45; } };
    // 작은 가게 한 채(지붕 윗면 y≈0.59, 가운데 z=-0.1) — 지붕 위 상징물만 바꿔 쓴다
    const shop = (wall, roof, a1, a2, door = CL.door) => { box(0.86, 0.54, 0.65, wall, 0, 0.27, -0.1); box(0.9, 0.05, 0.69, roof, 0, 0.565, -0.1); wins(0.86, 0.235, 0.26, 2, 1, 0.2, 0.2); box(0.18, 0.28, 0.02, door, 0, 0.14, 0.235); awning(0.86, 0.2, 0.44, a1, a2); };
    const lawn = (c = 0x9BCB6B, o) => box(1.15, 0.04, 1.15, c, 0, 0.02, 0, o);
    const car = (x, z, c, alongZ) => {
      const [w, d] = alongZ ? [0.14, 0.26] : [0.26, 0.14];
      box(w, 0.08, d, c, x, 0.08, z); box(alongZ ? 0.125 : 0.14, 0.07, alongZ ? 0.14 : 0.125, CL.glass, x, 0.155, z, { metalness: 0.3 }); box(alongZ ? 0.13 : 0.15, 0.02, alongZ ? 0.15 : 0.13, c, x, 0.195, z);
      [-1, 1].forEach((a) => [-1, 1].forEach((b) => { cyl(0.035, 0.035, 0.03, CL.dark, x + (alongZ ? b * 0.075 : a * 0.08), 0.04, z + (alongZ ? a * 0.08 : b * 0.075), 10).rotation[alongZ ? "z" : "x"] = Math.PI / 2; }));
    };
    // 두 점을 잇는 막대(케이블·사다리 등)
    const rod = (p, q, r, c) => { const d = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]); const m = cyl(r, r, d.length(), c, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, 5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return m; };
    const B = {
      hospital() {
        box(1.0, 0.9, 0.8, CL.white, 0, 0.45); box(1.04, 0.06, 0.84, CL.gray, 0, 0.93);
        wins(1.0, 0.41, 0.4, 4, 2); box(0.3, 0.28, 0.02, CL.glass, 0, 0.14, 0.41, { metalness: 0.3 });
        box(0.5, 0.5, 0.06, CL.white, 0, 1.25, 0); box(0.34, 0.1, 0.08, 0xE5484D, 0, 1.25, 0); box(0.1, 0.34, 0.08, 0xE5484D, 0, 1.25, 0);
        cyl(0.02, 0.02, 0.3, CL.gray, 0, 1.0, 0, 6);
      },
      school() {
        box(1.15, 0.55, 0.6, 0xF1D9A8, 0, 0.275); box(1.18, 0.05, 0.63, CL.red, 0, 0.575);
        wins(1.15, 0.31, 0.2, 6, 2, 0.2); box(0.2, 0.26, 0.02, CL.door, 0, 0.13, 0.31);
        box(0.3, 0.45, 0.3, 0xF1D9A8, 0, 0.8); const r = cone(0.26, 0.3, CL.red, 0, 1.17, 0, 4); r.rotation.y = Math.PI / 4;
        const ck = cyl(0.09, 0.09, 0.03, CL.white, 0, 0.85, 0.16, 16); ck.rotation.x = Math.PI / 2;
        cyl(0.012, 0.012, 0.8, CL.gray, 0.5, 0.4, 0.45, 6); box(0.18, 0.11, 0.01, 0x2E66D9, 0.59, 0.74, 0.45);
      },
      fire() {
        box(1.0, 0.62, 0.75, 0xD9433B, 0, 0.31); box(1.04, 0.05, 0.79, CL.dark, 0, 0.645);
        box(0.36, 0.38, 0.02, 0xEDEDED, -0.24, 0.19, 0.38); box(0.36, 0.38, 0.02, 0xEDEDED, 0.24, 0.19, 0.38);
        box(0.8, 0.07, 0.02, CL.white, 0, 0.5, 0.38);
        box(0.26, 0.55, 0.26, 0xB8352E, 0.38, 0.92, -0.22); box(0.3, 0.04, 0.3, CL.dark, 0.38, 1.21, -0.22);
        ball(0.05, 0xFFD23F, 0.38, 1.27, -0.22, { emissive: 0xFFB300, emissiveIntensity: 0.6 });
      },
      police() {
        box(1.0, 0.66, 0.75, 0x3B5BA9, 0, 0.33); box(1.02, 0.08, 0.77, CL.white, 0, 0.47); box(1.04, 0.05, 0.79, CL.dark, 0, 0.685);
        wins(1.0, 0.38, 0.27, 4, 1); box(0.24, 0.3, 0.02, CL.glass, 0, 0.15, 0.38, { metalness: 0.3 });
        box(0.14, 0.08, 0.1, 0xE5484D, -0.09, 0.75, 0, { emissive: 0xE5484D, emissiveIntensity: 0.5 }); box(0.14, 0.08, 0.1, 0x3D7BFF, 0.09, 0.75, 0, { emissive: 0x3D7BFF, emissiveIntensity: 0.5 });
        const st = cyl(0.09, 0.09, 0.02, CL.gold, 0, 0.58, 0.385, 5, { metalness: 0.5 }); st.rotation.x = Math.PI / 2;
      },
      library() {
        box(1.12, 0.08, 0.9, CL.stone, 0, 0.04); box(1.0, 0.55, 0.65, 0xE9DCC3, 0, 0.355, -0.05);
        for (let i = 0; i < 4; i++) cyl(0.045, 0.05, 0.52, CL.white, -0.36 + i * 0.24, 0.34, 0.33, 10);
        box(1.04, 0.05, 0.75, 0xE9DCC3, 0, 0.62, 0); prism(1.04, 0.75, 0.22, 0x9C5B3B, 0, 0.645, 0);
        [[0x2F55D4, 0.06], [0xE5484D, 0.12], [0x2FA36B, 0.18]].forEach(([c, y], i) => box(0.24 - i * 0.03, 0.06, 0.16, c, 0.36, y + 0.02, 0.48));
      },
      post() {
        box(0.92, 0.55, 0.7, 0xF28C28, 0, 0.275); box(0.96, 0.06, 0.74, CL.red, 0, 0.58);
        wins(0.92, 0.36, 0.32, 3, 1); box(0.22, 0.28, 0.02, CL.door, 0, 0.14, 0.36);
        box(0.34, 0.22, 0.03, CL.white, 0, 0.75, 0); box(0.34, 0.04, 0.035, CL.red, 0, 0.75, 0);
        cyl(0.02, 0.02, 0.2, CL.dark, 0.38, 0.1, 0.48, 6); box(0.12, 0.14, 0.1, 0xE5484D, 0.38, 0.27, 0.48);
      },
      bank() {
        box(1.12, 0.08, 0.9, CL.stone, 0, 0.04); box(1.0, 0.6, 0.65, CL.stone, 0, 0.38, -0.05);
        for (let i = 0; i < 5; i++) cyl(0.04, 0.045, 0.56, CL.white, -0.4 + i * 0.2, 0.36, 0.33, 10);
        box(1.04, 0.05, 0.75, CL.stone, 0, 0.66, 0); prism(1.04, 0.75, 0.2, CL.stone, 0, 0.685, 0);
        const coin = cyl(0.13, 0.13, 0.04, CL.gold, 0, 0.78, 0.3, 20, { metalness: 0.6, roughness: 0.25 }); coin.rotation.x = Math.PI / 2;
      },
      cafe() {
        box(0.82, 0.5, 0.65, 0x8B5E3C, 0, 0.25, -0.1); box(0.86, 0.05, 0.69, CL.dark, 0, 0.525, -0.1);
        wins(0.82, 0.235, 0.24, 2, 1, 0.2, 0.2); box(0.18, 0.28, 0.02, 0xF6EEDC, 0, 0.14, 0.235);
        awning(0.82, 0.2, 0.42, 0x2F9E5B, CL.white);
        cyl(0.09, 0.08, 0.14, CL.white, 0, 0.62, -0.1, 14); const h = at(new THREE.TorusGeometry(0.045, 0.015, 6, 12), CL.white, 0.1, 0.63, -0.1);
        [-0.28, 0.28].forEach((x) => { cyl(0.09, 0.09, 0.02, CL.white, x, 0.16, 0.45, 12); cyl(0.015, 0.015, 0.15, CL.dark, x, 0.08, 0.45, 6); });
        void h;
      },
      bakery() {
        box(0.82, 0.55, 0.65, 0xF6B8C4, 0, 0.275, -0.1); box(0.86, 0.05, 0.69, 0xC0566E, 0, 0.575, -0.1);
        wins(0.82, 0.235, 0.26, 2, 1, 0.2, 0.2); box(0.18, 0.28, 0.02, CL.door, 0, 0.14, 0.235);
        awning(0.82, 0.2, 0.46, 0xE5484D, CL.white);
        ball(0.2, 0xD9A05B, 0, 0.7, -0.1, { flatShading: false }).scale.set(1.5, 0.6, 0.8);
      },
      market() {
        box(1.15, 0.04, 1.0, 0xD8C9A8, 0, 0.02);
        [[-0.38, -0.2, 0xE5484D], [0.0, 0.22, 0xF2B632], [0.38, -0.2, 0x3D7BFF]].forEach(([x, z, c]) => {
          [[-0.14, -0.14], [0.14, -0.14], [-0.14, 0.14], [0.14, 0.14]].forEach(([dx, dz]) => cyl(0.012, 0.012, 0.38, CL.wood, x + dx, 0.21, z + dz, 5));
          prism(0.38, 0.38, 0.14, c, x, 0.4, z);
          box(0.26, 0.1, 0.18, CL.wood, x, 0.1, z); [0xF27BA8, 0x7BC96F, 0xF5A524].forEach((fc, i) => ball(0.035, fc, x - 0.08 + i * 0.08, 0.18, z));
        });
      },
      park() {
        box(1.15, 0.04, 1.15, 0x5DBB63, 0, 0.02); box(1.15, 0.045, 0.16, 0xE2D3AE, 0, 0.022); box(0.16, 0.045, 1.15, 0xE2D3AE, 0, 0.022);
        cyl(0.22, 0.24, 0.1, CL.stone, 0, 0.07, 0, 16); cyl(0.18, 0.18, 0.02, 0x4FB3E8, 0, 0.12, 0, 16, { metalness: 0.2, roughness: 0.2 });
        cyl(0.03, 0.04, 0.2, CL.stone, 0, 0.2, 0, 8); ball(0.05, 0x8FD3FF, 0, 0.32, 0);
        tree(-0.38, -0.38, 1.3); tree(0.38, -0.38, 1.1); tree(-0.38, 0.38, 1.0); tree(0.38, 0.38, 1.25);
        box(0.22, 0.03, 0.07, CL.wood, 0.3, 0.1, 0.12);
      },
      station() {
        box(1.15, 0.1, 0.55, CL.stone, 0, 0.05, -0.2);
        [[-0.48, -0.38], [0.48, -0.38], [-0.48, -0.02], [0.48, -0.02]].forEach(([x, z]) => cyl(0.02, 0.02, 0.45, CL.gray, x, 0.32, z, 6));
        box(1.15, 0.04, 0.5, 0x2E7DD8, 0, 0.56, -0.2); box(0.4, 0.12, 0.03, CL.white, 0, 0.66, -0.2);
        box(1.15, 0.02, 0.04, CL.dark, 0, 0.01, 0.2); box(1.15, 0.02, 0.04, CL.dark, 0, 0.01, 0.36);
        box(0.8, 0.24, 0.22, 0x2FA36B, -0.05, 0.15, 0.28); box(0.8, 0.04, 0.24, CL.white, -0.05, 0.28, 0.28);
        wins(0.7, 0.395, 0.18, 5, 1, 0, 0.09);
        box(0.16, 0.18, 0.2, 0x2FA36B, 0.42, 0.2, 0.28);
      },
      cityhall() {
        box(1.12, 0.55, 0.7, CL.white, 0, 0.275); box(1.14, 0.05, 0.72, CL.gray, 0, 0.575);
        wins(1.12, 0.36, 0.2, 6, 2, 0.2); box(0.24, 0.28, 0.02, CL.door, 0, 0.14, 0.36);
        cyl(0.24, 0.26, 0.18, CL.white, 0, 0.69, 0, 16); dome(0.24, 0x5FA8A0, 0, 0.78, 0);
        cyl(0.01, 0.01, 0.3, CL.gray, 0, 1.12, 0, 5); box(0.14, 0.09, 0.01, 0xE5484D, 0.07, 1.22, 0);
      },
      museum() {
        box(1.15, 0.05, 1.15, 0xE9E4D8, 0, 0.025);
        const p = cone(0.58, 0.62, CL.glass, 0, 0.36, 0, 4, { transparent: true, opacity: 0.75, metalness: 0.4, roughness: 0.1 }); p.rotation.y = Math.PI / 4;
        [[-0.45, 0.45], [0.45, 0.45]].forEach(([x, z]) => { const s = cone(0.13, 0.15, CL.glass, x, 0.12, z, 4, { transparent: true, opacity: 0.75, metalness: 0.4, roughness: 0.1 }); s.rotation.y = Math.PI / 4; });
        cyl(0.16, 0.16, 0.02, 0x4FB3E8, -0.42, 0.06, -0.42, 14);
      },
      theater() {
        box(0.95, 0.72, 0.75, 0x7A3E9D, 0, 0.36); box(0.99, 0.06, 0.79, CL.dark, 0, 0.75);
        box(0.4, 0.36, 0.02, 0xC2263B, 0, 0.18, 0.38);
        box(1.0, 0.15, 0.14, 0xF2B632, 0, 0.5, 0.44, { emissive: 0xF2B632, emissiveIntensity: 0.35 });
        for (let i = 0; i < 6; i++) ball(0.025, 0xFFF4C2, -0.42 + i * 0.168, 0.59, 0.51, { emissive: 0xFFE27A, emissiveIntensity: 0.9 });
        box(0.5, 0.3, 0.04, 0x2E3A46, 0, 0.95, 0); box(0.42, 0.22, 0.045, 0xF2B632, 0, 0.95, 0, { emissive: 0xF2B632, emissiveIntensity: 0.3 });
      },
      stadium() {
        const o = cyl(0.56, 0.6, 0.3, 0xD8DEE4, 0, 0.15, 0, 28); o.scale.z = 0.78;
        const r = cyl(0.57, 0.57, 0.06, 0x3D7BFF, 0, 0.27, 0, 28); r.scale.z = 0.79;
        const f = cyl(0.42, 0.42, 0.04, 0x4CAF62, 0, 0.29, 0, 28); f.scale.z = 0.72;
        box(0.02, 0.005, 0.5, CL.white, 0, 0.312, 0);
        [[-0.48, -0.36], [0.48, -0.36], [-0.48, 0.36], [0.48, 0.36]].forEach(([x, z]) => { cyl(0.012, 0.012, 0.7, CL.gray, x, 0.35, z, 5); box(0.1, 0.06, 0.04, 0xFFF4C2, x, 0.72, z, { emissive: 0xFFE27A, emissiveIntensity: 0.8 }); });
      },
      pool() {
        box(1.12, 0.1, 0.92, 0xE6EEF2, 0, 0.05); box(0.84, 0.02, 0.62, 0x3BB3E8, 0, 0.1, 0, { metalness: 0.2, roughness: 0.15 });
        for (let i = 1; i < 4; i++) box(0.84, 0.005, 0.01, CL.white, 0, 0.112, -0.31 + i * 0.155);
        box(0.12, 0.45, 0.12, 0xF2B632, 0.45, 0.32, -0.35); const s = box(0.1, 0.02, 0.5, 0xF5A524, 0.45, 0.32, -0.08); s.rotation.x = 0.7;
        cyl(0.01, 0.01, 0.4, CL.white, -0.45, 0.3, 0.38, 5); cone(0.16, 0.08, 0xF27BA8, -0.45, 0.52, 0.38, 10);
      },
      flowershop() {
        box(0.82, 0.5, 0.62, 0xFFF1D6, 0, 0.25, -0.12); box(0.86, 0.05, 0.66, 0x4CAF62, 0, 0.525, -0.12);
        wins(0.82, 0.195, 0.24, 2, 1, 0.2, 0.2); box(0.18, 0.28, 0.02, 0x4CAF62, 0, 0.14, 0.195);
        awning(0.82, 0.18, 0.42, 0xF27BA8, CL.white);
        [0xE5484D, 0xF2B632, 0xF27BA8, 0x9B6BDE, 0xF5A524].forEach((c, i) => { const x = -0.36 + i * 0.18; cyl(0.05, 0.04, 0.08, 0xC8643B, x, 0.04, 0.42, 8); ball(0.055, c, x, 0.12, 0.42); });
      },
      windmill() {
        box(0.9, 0.04, 0.9, 0x9BCB6B, 0, 0.02);
        cyl(0.18, 0.32, 0.9, CL.white, 0, 0.47, 0, 8); cone(0.22, 0.22, CL.red, 0, 1.03, 0, 8);
        box(0.12, 0.2, 0.02, CL.door, 0, 0.12, 0.29);
        const hub = new THREE.Group(); hub.position.set(0, 0.85, 0.22); g.add(hub);
        for (let i = 0; i < 4; i++) { const arm = new THREE.Group(); arm.rotation.z = (i * Math.PI) / 2; const bl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.5, 0.015), M(0xC69A6B)); bl.position.y = 0.28; arm.add(bl); hub.add(arm); }
        hub.add(new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), M(CL.dark)));
        hub.userData.spin = [0, 0, 0.8];
      },
      hanok() {
        box(1.12, 0.12, 0.78, 0xA9A49A, 0, 0.06); box(0.92, 0.42, 0.56, 0xF2E6CF, 0, 0.33);
        for (let i = 0; i < 5; i++) box(0.04, 0.42, 0.04, 0x6B3F23, -0.44 + i * 0.22, 0.33, 0.29);
        box(0.92, 0.04, 0.04, 0x6B3F23, 0, 0.52, 0.29);
        [[-0.22], [0.22]].forEach(([x]) => box(0.16, 0.24, 0.02, 0xFFF8E8, x, 0.32, 0.3));
        const r = cone(0.78, 0.36, 0x4A4F57, 0, 0.72, 0, 4); r.rotation.y = Math.PI / 4; r.scale.set(1.25, 1, 0.85);
        box(0.6, 0.05, 0.06, 0x3B3F46, 0, 0.9, 0);
      },
      tower() {
        cone(0.55, 0.3, 0x5DBB63, 0, 0.15, 0, 10);
        cyl(0.045, 0.08, 1.2, CL.white, 0, 0.85, 0, 10);
        cyl(0.2, 0.16, 0.16, CL.white, 0, 1.35, 0, 16); cyl(0.21, 0.21, 0.06, CL.glass, 0, 1.32, 0, 16, { metalness: 0.3, roughness: 0.2 });
        cyl(0.012, 0.02, 0.45, 0xE5484D, 0, 1.65, 0, 6); ball(0.03, 0xFF6B6B, 0, 1.88, 0, { emissive: 0xFF3B3B, emissiveIntensity: 0.8 });
      },
      ferris() {
        box(1.0, 0.05, 0.5, CL.stone, 0, 0.025);
        [-0.12, 0.12].forEach((z) => { const a = box(0.04, 0.75, 0.04, CL.gray, -0.15, 0.37, z); a.rotation.z = -0.38; const b = box(0.04, 0.75, 0.04, CL.gray, 0.15, 0.37, z); b.rotation.z = 0.38; });
        const wheel = new THREE.Group(); wheel.position.set(0, 0.72, 0); g.add(wheel);
        wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.02, 6, 32), M(0xE5484D)));
        const cols = [0xF2B632, 0x3D7BFF, 0x2FA36B, 0xF27BA8, 0x9B6BDE, 0xF5A524, 0x38C6D9, 0xE5484D];
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const sp = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.46, 0.015), M(CL.white)); sp.position.set(Math.cos(a) * 0.23, Math.sin(a) * 0.23, 0); sp.rotation.z = a - Math.PI / 2; wheel.add(sp);
          const cab = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, 0.12), M(cols[i])); cab.position.set(Math.cos(a) * 0.46, Math.sin(a) * 0.46, 0); wheel.add(cab);
        }
        wheel.userData.spin = [0, 0, 0.35];
      },
      lighthouse() {
        const rk = at(new THREE.DodecahedronGeometry(0.42), 0x8F969E, 0, 0.12, 0); rk.scale.y = 0.45;
        for (let i = 0; i < 4; i++) cyl(0.2 - (i + 1) * 0.02, 0.2 - i * 0.02, 0.24, i % 2 ? CL.white : 0xE5484D, 0, 0.32 + i * 0.24, 0, 14);
        cyl(0.12, 0.12, 0.16, 0xFFE27A, 0, 1.36, 0, 12, { emissive: 0xFFC83D, emissiveIntensity: 0.9, transparent: true, opacity: 0.9 });
        cone(0.16, 0.18, 0xE5484D, 0, 1.53, 0, 12); box(0.34, 0.02, 0.34, CL.dark, 0, 1.27, 0);
      },
      observatory() {
        box(0.9, 0.06, 0.9, CL.stone, 0, 0.03);
        cyl(0.4, 0.42, 0.42, CL.white, 0, 0.27, 0, 20); dome(0.4, 0xC9D1DA, 0, 0.48, 0);
        const sl = box(0.12, 0.42, 0.06, CL.dark, 0, 0.7, 0.28); sl.rotation.x = -0.75;
        const sc = cyl(0.05, 0.06, 0.4, 0x3E4A58, 0, 0.82, 0.18, 10); sc.rotation.x = 0.7;
        box(0.14, 0.24, 0.02, CL.door, 0, 0.12, 0.415);
      },
      castle() {
        box(1.0, 0.36, 1.0, 0xBFB7A8, 0, 0.18);
        for (let i = 0; i < 5; i++) for (const z of [-0.5, 0.5]) box(0.08, 0.08, 0.06, 0xBFB7A8, -0.4 + i * 0.2, 0.4, z);
        [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]].forEach(([x, z]) => { cyl(0.14, 0.15, 0.62, 0xCFC8BA, x, 0.31, z, 12); cone(0.18, 0.3, 0x3D63C9, x, 0.77, z, 12); });
        box(0.42, 0.75, 0.42, 0xD9D2C4, 0, 0.55, -0.05); cone(0.32, 0.38, 0x3D63C9, 0, 1.11, -0.05, 4).rotation.y = Math.PI / 4;
        cyl(0.01, 0.01, 0.25, CL.gray, 0, 1.4, -0.05, 5); box(0.14, 0.08, 0.01, CL.gold, 0.07, 1.48, -0.05);
        box(0.22, 0.26, 0.04, 0x5A3A26, 0, 0.13, 0.5);
        wins(0.42, 0.165, 0.62, 2, 2, 0.2, 0.08, 0x3E4A58);
      },
      pcroom() {
        box(0.95, 0.72, 0.72, 0x343A52, 0, 0.36); box(0.99, 0.05, 0.76, 0x1E2233, 0, 0.745);
        box(0.8, 0.26, 0.02, 0x7FD8FF, 0, 0.36, 0.365, { emissive: 0x38B6FF, emissiveIntensity: 0.55 });
        for (let i = 0; i < 4; i++) box(0.12, 0.08, 0.02, 0x1E2233, -0.3 + i * 0.2, 0.33, 0.375);
        box(0.22, 0.2, 0.02, CL.dark, 0, 0.1, 0.365);
        box(0.7, 0.14, 0.05, 0x1E2233, 0, 0.6, 0.38); box(0.64, 0.08, 0.055, 0xFF4FD8, 0, 0.6, 0.38, { emissive: 0xFF4FD8, emissiveIntensity: 0.8 });
        box(0.22, 0.03, 0.14, CL.dark, 0, 0.785, -0.05); box(0.05, 0.12, 0.05, CL.dark, 0, 0.85, -0.05);
        box(0.54, 0.34, 0.05, CL.dark, 0, 1.06, -0.05); box(0.48, 0.28, 0.055, 0x5CE1E6, 0, 1.06, -0.045, { emissive: 0x2EC4F0, emissiveIntensity: 0.7 });
        box(0.34, 0.025, 0.11, 0xDDE3EA, -0.04, 0.785, 0.2); ball(0.035, 0xDDE3EA, 0.24, 0.79, 0.2).scale.set(1, 0.6, 1.4);
      },
      convenience() {
        box(1.0, 0.6, 0.7, CL.white, 0, 0.3); box(1.04, 0.05, 0.74, CL.gray, 0, 0.625);
        box(1.01, 0.06, 0.71, 0x7A3FC4, 0, 0.52); box(1.01, 0.04, 0.71, 0x2EC4B6, 0, 0.465);
        box(0.84, 0.3, 0.02, CL.glass, 0, 0.2, 0.355, { metalness: 0.3, roughness: 0.2 }); box(0.02, 0.3, 0.025, CL.white, 0, 0.2, 0.36);
        box(0.06, 0.06, 0.06, CL.gray, 0, 0.68, 0); box(0.5, 0.18, 0.05, CL.white, 0, 0.8, 0);
        box(0.46, 0.06, 0.055, 0x7A3FC4, 0, 0.82, 0); box(0.46, 0.035, 0.055, 0x2EC4B6, 0, 0.765, 0);
        cyl(0.012, 0.012, 0.4, CL.gray, 0.42, 0.2, 0.5, 5); cone(0.18, 0.08, 0x2EC4B6, 0.42, 0.43, 0.5, 10); cyl(0.1, 0.1, 0.02, CL.white, 0.42, 0.16, 0.5, 12);
      },
      pharmacy() {
        box(0.9, 0.58, 0.68, 0xEAF6EE, 0, 0.29); box(0.94, 0.05, 0.72, 0x2FA36B, 0, 0.605);
        wins(0.9, 0.345, 0.32, 3); box(0.22, 0.28, 0.02, CL.glass, 0, 0.14, 0.345, { metalness: 0.3 });
        box(0.34, 0.1, 0.06, 0x2FA36B, -0.1, 0.82, 0, { emissive: 0x2FA36B, emissiveIntensity: 0.4 }); box(0.1, 0.34, 0.06, 0x2FA36B, -0.1, 0.82, 0, { emissive: 0x2FA36B, emissiveIntensity: 0.4 });
        [[0.25, 0xE5484D], [0.37, CL.white]].forEach(([x, c]) => { cyl(0.055, 0.055, 0.12, c, x, 0.69, 0.2, 12).rotation.z = Math.PI / 2; });
        ball(0.055, 0xE5484D, 0.19, 0.69, 0.2); ball(0.055, CL.white, 0.43, 0.69, 0.2);
      },
      bookstore() {
        box(0.92, 0.58, 0.68, 0xD9E4F5, 0, 0.29); box(0.96, 0.05, 0.72, 0x2F55D4, 0, 0.605);
        wins(0.92, 0.345, 0.3, 2, 1, 0.2, 0.22); box(0.2, 0.28, 0.02, CL.door, 0, 0.14, 0.345);
        awning(0.92, 0.32, 0.5, 0x2F55D4, CL.white);
        [[-1, -0.35], [1, 0.35]].forEach(([s, rz]) => {
          box(0.36, 0.03, 0.3, 0xC0392B, s * 0.16, 0.71, 0).rotation.z = rz;
          box(0.34, 0.03, 0.27, CL.white, s * 0.16, 0.735, 0).rotation.z = rz;
        });
      },
      cinema() {
        box(1.0, 0.75, 0.75, 0x9E2A3A, 0, 0.375); box(1.04, 0.05, 0.79, CL.dark, 0, 0.775);
        box(0.36, 0.3, 0.02, CL.dark, 0, 0.15, 0.38);
        box(0.86, 0.2, 0.06, CL.dark, 0, 0.5, 0.4); box(0.8, 0.14, 0.065, 0xFFF4C2, 0, 0.5, 0.4, { emissive: 0xFFE27A, emissiveIntensity: 0.6 });
        box(0.1, 0.06, 0.1, CL.dark, 0, 0.83, 0);
        const reel = new THREE.Group(); reel.position.set(0, 1.1, 0); g.add(reel);
        const disk = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.06, 24), M(0x3E4A58, { metalness: 0.4 })); disk.rotation.x = Math.PI / 2; reel.add(disk);
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2, h = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.07, 12), M(0xD8DEE4));
          h.rotation.x = Math.PI / 2; h.position.set(Math.cos(a) * 0.15, Math.sin(a) * 0.15, 0); reel.add(h);
        }
        reel.userData.spin = [0, 0, 0.6];
        cyl(0.1, 0.07, 0.18, 0xE5484D, 0.4, 0.09, 0.5, 10); ball(0.09, 0xFFF4C2, 0.4, 0.2, 0.5);
      },
      karaoke() {
        box(0.9, 0.66, 0.7, 0x5B3FA8, 0, 0.33); box(0.94, 0.05, 0.74, 0x2B1F55, 0, 0.685);
        box(0.92, 0.04, 0.72, 0xFF4FD8, 0, 0.6, 0, { emissive: 0xFF4FD8, emissiveIntensity: 0.6 });
        [-0.3, 0.3].forEach((x) => box(0.2, 0.16, 0.02, 0xFFB3F0, x, 0.36, 0.355, { emissive: 0xFF7AD9, emissiveIntensity: 0.5 }));
        box(0.22, 0.28, 0.02, CL.dark, 0, 0.14, 0.355);
        cyl(0.04, 0.06, 0.36, CL.dark, 0, 0.89, 0, 10); cyl(0.065, 0.065, 0.03, 0xFF4FD8, 0, 1.06, 0, 12, { emissive: 0xFF4FD8, emissiveIntensity: 0.6 });
        ball(0.1, 0xC9D1DA, 0, 1.15, 0, { metalness: 0.6, roughness: 0.3 });
      },
      gym() {
        box(1.05, 0.6, 0.75, 0xE8EDF2, 0, 0.3);
        at(new THREE.CylinderGeometry(0.38, 0.38, 1.07, 16, 1, false, 0, Math.PI), 0xE5484D, 0, 0.6, 0).rotation.z = Math.PI / 2;
        wins(1.05, 0.38, 0.4, 5); box(0.26, 0.28, 0.02, CL.glass, 0, 0.14, 0.38, { metalness: 0.3 });
        cyl(0.025, 0.025, 0.42, CL.gray, 0, 0.78, 0.41, 8).rotation.z = Math.PI / 2;
        [-0.17, 0.17].forEach((x) => { cyl(0.09, 0.09, 0.06, CL.dark, x, 0.78, 0.41, 14).rotation.z = Math.PI / 2; });
      },
      bunsik() {
        box(0.86, 0.52, 0.65, 0xFFE3B3, 0, 0.26, -0.1); box(0.9, 0.05, 0.69, 0xE5484D, 0, 0.545, -0.1);
        wins(0.86, 0.235, 0.26, 2, 1, 0.2, 0.2); box(0.18, 0.28, 0.02, CL.door, 0, 0.14, 0.235);
        awning(0.86, 0.2, 0.44, 0xF28C28, CL.white);
        cyl(0.24, 0.22, 0.1, CL.dark, 0, 0.62, -0.1, 16); cyl(0.22, 0.22, 0.02, 0xE5484D, 0, 0.665, -0.1, 16);
        for (let i = 0; i < 7; i++) { const a = i * 0.9; cyl(0.025, 0.025, 0.12, 0xF0603C, Math.cos(a) * 0.12, 0.69, -0.1 + Math.sin(a) * 0.12, 8).rotation.set(Math.PI / 2, 0, a); }
        box(0.3, 0.16, 0.18, CL.wood, 0.32, 0.08, 0.42);
        [0.24, 0.32, 0.4].forEach((x) => { cyl(0.008, 0.008, 0.3, CL.wood, x, 0.3, 0.42, 4); box(0.06, 0.12, 0.02, 0xE8C27A, x, 0.3, 0.42); });
      },
      chicken() {
        box(0.86, 0.55, 0.65, 0xF5C542, 0, 0.275, -0.1); box(0.9, 0.05, 0.69, 0xC0392B, 0, 0.575, -0.1);
        wins(0.86, 0.235, 0.26, 2, 1, 0.2, 0.2); box(0.18, 0.28, 0.02, CL.door, 0, 0.14, 0.235);
        awning(0.86, 0.2, 0.44, 0xC0392B, 0xF5C542);
        ball(0.17, 0xC8762E, -0.08, 0.78, -0.1, { flatShading: false }).scale.set(1.3, 0.95, 0.95);
        cyl(0.03, 0.03, 0.24, 0xF6EEDC, 0.18, 0.72, -0.1, 8).rotation.z = 1.2;
        ball(0.04, 0xF6EEDC, 0.3, 0.69, -0.13); ball(0.04, 0xF6EEDC, 0.3, 0.67, -0.07);
      },
      icecream() {
        box(0.82, 0.52, 0.65, 0xFFD6E7, 0, 0.26, -0.1); box(0.86, 0.05, 0.69, 0x7FD1E8, 0, 0.545, -0.1);
        wins(0.82, 0.235, 0.26, 2, 1, 0.2, 0.2); box(0.18, 0.28, 0.02, CL.door, 0, 0.14, 0.235);
        awning(0.82, 0.2, 0.44, 0x7FD1E8, CL.white);
        cone(0.14, 0.34, 0xE0A458, 0, 0.75, -0.1, 10).rotation.x = Math.PI;
        ball(0.15, 0xFFB3C7, 0, 0.97, -0.1, { flatShading: false }); ball(0.12, 0xFFF4C2, 0, 1.13, -0.1, { flatShading: false }); ball(0.035, 0xE5484D, 0, 1.27, -0.1);
      },
      laundry() {
        box(0.9, 0.58, 0.68, 0xDDF1F7, 0, 0.29); box(0.94, 0.05, 0.72, 0x3D7BFF, 0, 0.605);
        [-0.3, -0.04].forEach((x) => {
          box(0.22, 0.26, 0.02, CL.white, x, 0.24, 0.345);
          at(new THREE.TorusGeometry(0.07, 0.015, 6, 16), CL.gray, x, 0.22, 0.358);
          cyl(0.06, 0.06, 0.01, CL.glass, x, 0.22, 0.356, 14, { metalness: 0.3 }).rotation.x = Math.PI / 2;
        });
        box(0.2, 0.28, 0.02, CL.glass, 0.3, 0.14, 0.345, { metalness: 0.3 });
        cyl(0.18, 0.14, 0.16, 0xC69A6B, 0, 0.71, 0, 12);
        [[0xF27BA8, -0.06, 0], [0x7FD1E8, 0.06, 0.03], [0xF2B632, 0, -0.06]].forEach(([c, x, z]) => ball(0.07, c, x, 0.8, z));
        [[0.16, 0.95, 0.05, 0.06], [-0.12, 1.02, -0.04, 0.045], [0.04, 1.12, 0.02, 0.035]].forEach(([x, y, z, r]) => ball(r, 0xBFE9FF, x, y, z, { transparent: true, opacity: 0.6, roughness: 0.1 }));
      },
      hairshop() {
        box(0.86, 0.56, 0.65, 0xF4F5F2, 0, 0.28, -0.1); box(0.9, 0.05, 0.69, CL.dark, 0, 0.585, -0.1);
        wins(0.86, 0.235, 0.28, 2, 1, 0.2, 0.2); box(0.18, 0.28, 0.02, CL.glass, 0, 0.14, 0.235, { metalness: 0.3 });
        const pole = new THREE.Group(); pole.position.set(0.36, 0.3, 0.32); g.add(pole);
        for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 10), M([0xE5484D, CL.white, 0x3D7BFF][i % 3])); s.position.y = -0.15 + i * 0.06; s.rotation.z = 0.3; pole.add(s); }
        [-0.2, 0.2].forEach((y) => { const c = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), M(CL.white)); c.position.y = y; pole.add(c); });
        pole.userData.spin = [0, 1.5, 0];
        [0.35, -0.35].forEach((rz) => { box(0.04, 0.4, 0.02, 0xC9D1DA, 0, 0.9, -0.1, { metalness: 0.6 }).rotation.z = rz; });
        [-0.09, 0.09].forEach((x) => at(new THREE.TorusGeometry(0.06, 0.018, 6, 14), 0xE5484D, x, 0.69, -0.1));
      },
      apartment() {
        box(1.1, 0.04, 0.9, CL.stone, 0, 0.02);
        [[-0.27, 1.5, 0xF1E3C8], [0.3, 1.15, 0xDCE6F0]].forEach(([x, h, c]) => {
          box(0.46, h, 0.5, c, x, 0.04 + h / 2, -0.05); box(0.48, 0.05, 0.52, CL.gray, x, 0.065 + h, -0.05);
          for (let y = 0.22; y < h - 0.05; y += 0.2) {
            for (let i = 0; i < 3; i++) box(0.1, 0.1, 0.02, CL.glass, x - 0.14 + i * 0.14, y, 0.205, { metalness: 0.25, roughness: 0.3 });
            box(0.42, 0.025, 0.04, CL.white, x, y - 0.06, 0.22);
          }
        });
        box(0.12, 0.16, 0.02, CL.door, 0.3, 0.12, 0.205); tree(-0.42, 0.36, 0.9); tree(0.0, 0.38, 0.8);
      },
      hotel() {
        box(0.8, 1.25, 0.6, 0xE9D8C0, 0, 0.625, -0.1); box(0.84, 0.06, 0.64, 0x7A4B2E, 0, 1.28, -0.1);
        for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) box(0.11, 0.12, 0.02, CL.glass, -0.27 + i * 0.18, 0.47 + r * 0.22, 0.205, { metalness: 0.25, roughness: 0.3 });
        box(0.24, 0.28, 0.02, CL.glass, 0, 0.14, 0.205, { metalness: 0.3 });
        box(0.5, 0.04, 0.3, 0x7A4B2E, 0, 0.32, 0.34); [-0.22, 0.22].forEach((x) => cyl(0.015, 0.015, 0.3, CL.gold, x, 0.16, 0.46, 6, { metalness: 0.5 }));
        const neon = { emissive: 0xE5484D, emissiveIntensity: 0.6 };
        box(0.06, 0.3, 0.05, 0xE5484D, -0.08, 1.46, -0.1, neon); box(0.06, 0.3, 0.05, 0xE5484D, 0.08, 1.46, -0.1, neon); box(0.12, 0.06, 0.05, 0xE5484D, 0, 1.46, -0.1, neon);
      },
      gas() {
        box(1.15, 0.03, 1.0, 0xB9C0C7, 0, 0.015);
        [-0.32, 0.32].forEach((x) => cyl(0.03, 0.03, 0.54, CL.gray, x, 0.3, 0.12, 8));
        box(0.92, 0.07, 0.62, 0xE5484D, 0, 0.57, 0.12); box(0.9, 0.04, 0.6, CL.white, 0, 0.625, 0.12);
        [-0.14, 0.14].forEach((x) => { box(0.12, 0.3, 0.1, 0x2FA36B, x, 0.18, 0.12); box(0.08, 0.06, 0.01, 0x5CE1E6, x, 0.26, 0.175, { emissive: 0x2EC4F0, emissiveIntensity: 0.6 }); cyl(0.01, 0.01, 0.16, CL.dark, x + 0.07, 0.16, 0.12, 5); });
        box(0.72, 0.4, 0.3, CL.white, 0, 0.215, -0.34); box(0.74, 0.04, 0.32, 0xE5484D, 0, 0.435, -0.34); box(0.5, 0.18, 0.02, CL.glass, 0, 0.2, -0.185, { metalness: 0.3 });
        cyl(0.015, 0.015, 0.66, CL.gray, 0.5, 0.33, 0.44, 6); box(0.16, 0.24, 0.04, CL.dark, 0.5, 0.78, 0.44);
        [0.84, 0.74].forEach((y) => box(0.12, 0.05, 0.045, 0xFFB300, 0.5, y, 0.44, { emissive: 0xFFB300, emissiveIntensity: 0.7 }));
      },
      bus() {
        box(1.15, 0.04, 0.95, CL.stone, 0, 0.02);
        box(1.0, 0.45, 0.35, 0xDCE6F0, 0, 0.245, -0.28); box(1.04, 0.05, 0.4, 0x2E7DD8, 0, 0.495, -0.26);
        wins(1.0, -0.104, 0.3, 5); box(0.3, 0.12, 0.05, 0xF2B632, 0, 0.58, -0.28);
        box(0.8, 0.3, 0.28, 0x2FA36B, 0, 0.24, 0.24); box(0.8, 0.04, 0.29, CL.white, 0, 0.16, 0.24);
        for (let i = 0; i < 5; i++) box(0.11, 0.09, 0.01, CL.glass, -0.3 + i * 0.14, 0.3, 0.385, { metalness: 0.3 });
        box(0.01, 0.14, 0.24, CL.glass, 0.405, 0.28, 0.24, { metalness: 0.3 });
        [-0.25, 0.25].forEach((x) => { cyl(0.06, 0.06, 0.3, CL.dark, x, 0.07, 0.24, 12).rotation.x = Math.PI / 2; });
      },
      playground() {
        box(1.15, 0.04, 1.15, 0xE8C99A, 0, 0.02);
        box(0.24, 0.03, 0.24, 0xF2B632, -0.25, 0.42, -0.15);
        [[-0.36, -0.26], [-0.14, -0.26], [-0.36, -0.04], [-0.14, -0.04]].forEach(([x, z]) => cyl(0.015, 0.015, 0.62, 0xE5484D, x, 0.33, z, 6));
        cone(0.2, 0.16, 0xE5484D, -0.25, 0.72, -0.15, 4).rotation.y = Math.PI / 4;
        box(0.18, 0.02, 0.57, 0x3D7BFF, -0.25, 0.23, 0.185).rotation.x = 0.72;
        [-0.34, -0.16].forEach((x) => { box(0.02, 0.06, 0.57, 0x3D7BFF, x, 0.26, 0.185).rotation.x = 0.72; });
        cyl(0.015, 0.015, 0.5, 0x2FA36B, 0.3, 0.6, 0, 6).rotation.z = Math.PI / 2;
        [0.07, 0.53].forEach((x) => [-1, 1].forEach((s) => { box(0.03, 0.62, 0.03, 0x2FA36B, x, 0.3, s * 0.075).rotation.x = -s * 0.245; }));
        [0.2, 0.4].forEach((x) => { box(0.1, 0.02, 0.06, 0xF2B632, x, 0.22, 0); [-0.04, 0.04].forEach((dx) => cyl(0.004, 0.004, 0.37, CL.gray, x + dx, 0.41, 0, 4)); });
        box(0.4, 0.03, 0.06, 0xF27BA8, 0.28, 0.13, 0.42).rotation.z = 0.2; cone(0.05, 0.1, CL.gray, 0.28, 0.09, 0.42, 3);
      },
      farm() {
        box(1.15, 0.04, 1.15, 0x9BCB6B, 0, 0.02);
        box(0.55, 0.42, 0.5, 0xC0392B, -0.18, 0.25, -0.1); prism(0.54, 0.6, 0.25, 0x7A2E22, -0.18, 0.46, -0.1).rotation.y = 0;
        box(0.22, 0.26, 0.02, 0x8A2A20, -0.18, 0.17, 0.155);
        [0.85, -0.85].forEach((rz) => { box(0.025, 0.32, 0.025, CL.white, -0.18, 0.17, 0.168).rotation.z = rz; });
        cyl(0.14, 0.14, 0.75, 0xD8DEE4, 0.32, 0.415, -0.2, 14); dome(0.14, 0xC0392B, 0.32, 0.79, -0.2);
        for (let i = 0; i < 7; i++) box(0.03, 0.14, 0.03, CL.wood, -0.5 + i * 0.167, 0.11, 0.5);
        [0.1, 0.16].forEach((y) => box(1.0, 0.02, 0.015, CL.wood, 0, y, 0.5));
        box(0.2, 0.1, 0.1, CL.white, 0.3, 0.17, 0.25); box(0.07, 0.07, 0.07, CL.white, 0.43, 0.21, 0.25);
        [[0.22, 0.21], [0.22, 0.29], [0.38, 0.21], [0.38, 0.29]].forEach(([x, z]) => box(0.025, 0.12, 0.025, CL.dark, x, 0.06, z));
        box(0.06, 0.05, 0.102, CL.dark, 0.28, 0.19, 0.25);
        cyl(0.08, 0.08, 0.12, 0xE8C27A, -0.42, 0.1, 0.3, 12).rotation.z = Math.PI / 2;
      },
      arcade() {
        box(0.92, 0.66, 0.7, 0x22304A, 0, 0.33); box(0.96, 0.05, 0.74, 0x111827, 0, 0.685);
        const n = (c) => ({ emissive: c, emissiveIntensity: 0.8 });
        box(0.92, 0.03, 0.02, 0x38E1FF, 0, 0.64, 0.355, n(0x38E1FF)); box(0.03, 0.62, 0.02, 0x38E1FF, -0.445, 0.33, 0.355, n(0x38E1FF)); box(0.03, 0.62, 0.02, 0x38E1FF, 0.445, 0.33, 0.355, n(0x38E1FF));
        [-0.27, 0.27].forEach((x) => box(0.24, 0.22, 0.02, 0x9B6BDE, x, 0.36, 0.355, n(0x7A3FC4)));
        box(0.2, 0.28, 0.02, CL.dark, 0, 0.14, 0.355);
        box(0.5, 0.1, 0.32, 0xF2B632, 0, 0.76, 0);
        cyl(0.025, 0.025, 0.25, CL.dark, -0.12, 0.93, 0, 8); ball(0.07, 0xE5484D, -0.12, 1.07, 0);
        [[0.08, 0x3D7BFF], [0.18, 0x2FA36B]].forEach(([x, c]) => cyl(0.04, 0.04, 0.03, c, x, 0.82, 0.04, 12));
      },
      toystore() {
        box(0.86, 0.55, 0.65, 0xBFE3FF, 0, 0.275, -0.1); box(0.9, 0.05, 0.69, 0xF27BA8, 0, 0.575, -0.1);
        wins(0.86, 0.235, 0.26, 2, 1, 0.2, 0.2); box(0.18, 0.28, 0.02, CL.door, 0, 0.14, 0.235);
        awning(0.86, 0.2, 0.46, 0xF2B632, 0x3D7BFF);
        const fur = { flatShading: false };
        ball(0.2, 0xC68B59, 0, 0.8, -0.1, fur); [-0.15, 0.15].forEach((x) => ball(0.07, 0xC68B59, x, 0.95, -0.1, fur));
        ball(0.08, 0xEBD3B5, 0, 0.76, 0.08, fur); ball(0.025, CL.dark, 0, 0.78, 0.16); [-0.07, 0.07].forEach((x) => ball(0.022, CL.dark, x, 0.86, 0.08));
        [[0xE5484D, 0.05], [0x3D7BFF, 0.15], [0xF2B632, 0.25]].forEach(([c, y]) => box(0.1, 0.1, 0.1, c, 0.34, y, 0.38));
      },
      vet() {
        box(0.9, 0.56, 0.68, 0xFFF6E5, 0, 0.28); box(0.94, 0.05, 0.72, 0x38A3A5, 0, 0.585);
        wins(0.9, 0.345, 0.32, 3); box(0.22, 0.28, 0.02, CL.glass, 0, 0.14, 0.345, { metalness: 0.3 });
        box(0.42, 0.36, 0.04, CL.white, 0, 0.8, 0);
        ball(0.08, 0x38A3A5, 0, 0.76, 0.03).scale.set(1.1, 0.9, 0.3);
        [-0.09, -0.03, 0.03, 0.09].forEach((x, i) => ball(0.035, 0x38A3A5, x, i % 3 ? 0.88 : 0.85, 0.03).scale.z = 0.4);
        box(0.18, 0.14, 0.18, 0xC69A6B, 0.36, 0.07, 0.48); prism(0.2, 0.22, 0.1, 0x7A4B2E, 0.36, 0.14, 0.48);
        box(0.06, 0.08, 0.01, CL.dark, 0.36, 0.05, 0.575);
      },
      camp() {
        box(1.15, 0.04, 1.15, 0x6FBF73, 0, 0.02);
        [[-0.28, -0.2, 0xF28C28, Math.PI / 4], [0.3, -0.25, 0x3D7BFF, 0.3]].forEach(([x, z, c, ry]) => { cone(0.26, 0.38, c, x, 0.23, z, 4).rotation.y = ry; });
        [0, Math.PI / 2].forEach((ry) => { box(0.2, 0.03, 0.03, CL.wood, 0, 0.055, 0.3).rotation.y = ry; });
        cone(0.06, 0.16, 0xF28C28, 0, 0.14, 0.3, 6, { emissive: 0xF26B1D, emissiveIntensity: 0.8 }); cone(0.035, 0.1, 0xFFE27A, 0, 0.13, 0.3, 6, { emissive: 0xFFC83D, emissiveIntensity: 0.9 });
        for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; ball(0.03, CL.gray, Math.cos(a) * 0.14, 0.05, 0.3 + Math.sin(a) * 0.14); }
        tree(-0.42, 0.38, 1.2); tree(0.45, 0.3, 1.0); tree(0.0, -0.45, 1.3);
      },
      court() {
        box(1.15, 0.04, 0.9, 0x3B7A57, 0, 0.02); box(1.0, 0.01, 0.75, 0xE07B39, 0, 0.045);
        box(0.01, 0.005, 0.75, CL.white, 0, 0.052, 0); at(new THREE.TorusGeometry(0.12, 0.006, 4, 24), CL.white, 0, 0.052, 0).rotation.x = Math.PI / 2;
        [-0.375, 0.375].forEach((z) => box(1.0, 0.005, 0.01, CL.white, 0, 0.052, z)); [-0.5, 0.5].forEach((x) => box(0.01, 0.005, 0.75, CL.white, x, 0.052, 0));
        [-1, 1].forEach((s) => {
          cyl(0.015, 0.015, 0.62, CL.gray, s * 0.53, 0.33, 0, 6); box(0.02, 0.16, 0.24, CL.white, s * 0.5, 0.58, 0);
          at(new THREE.TorusGeometry(0.05, 0.008, 6, 16), 0xE5484D, s * 0.44, 0.52, 0).rotation.x = Math.PI / 2;
        });
        ball(0.05, 0xE07B39, 0.1, 0.1, 0.15);
      },
      cheomseongdae() {
        box(0.9, 0.06, 0.9, 0x9BCB6B, 0, 0.03);
        box(0.62, 0.08, 0.62, 0xCFC3A6, 0, 0.1); box(0.52, 0.06, 0.52, 0xCFC3A6, 0, 0.17);
        const pts = [[0.24, 0], [0.25, 0.12], [0.24, 0.3], [0.2, 0.5], [0.15, 0.72], [0.12, 0.9], [0.115, 1.0]];
        at(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 16), 0xD9CBA8, 0, 0.2, 0);
        pts.slice(1, -1).forEach(([r, y]) => { at(new THREE.TorusGeometry(r, 0.008, 4, 16), 0xB9AD90, 0, 0.2 + y, 0).rotation.x = Math.PI / 2; });
        box(0.1, 0.1, 0.08, CL.dark, 0, 0.62, 0.17);
        [1.22, 1.28].forEach((y) => { [-0.135, 0.135].forEach((p) => { box(0.32, 0.05, 0.05, 0xCFC3A6, 0, y, p); box(0.05, 0.05, 0.32, 0xCFC3A6, p, y, 0); }); });
      },
      zoo() {
        box(1.15, 0.04, 1.15, 0x8BC34A, 0, 0.02);
        [-0.25, 0.25].forEach((x) => box(0.08, 0.4, 0.08, CL.wood, x, 0.2, 0.48)); box(0.62, 0.12, 0.06, 0xF2B632, 0, 0.44, 0.48);
        const gf = 0xE8B04A;
        [[-0.22, -0.14], [-0.08, -0.14], [-0.22, -0.06], [-0.08, -0.06]].forEach(([x, z]) => box(0.03, 0.3, 0.03, gf, x, 0.15, z));
        box(0.22, 0.14, 0.12, gf, -0.15, 0.36, -0.1); box(0.05, 0.45, 0.05, gf, 0.0, 0.62, -0.1).rotation.z = -0.3;
        box(0.12, 0.06, 0.06, gf, 0.09, 0.87, -0.1); [-0.12, -0.08].forEach((z) => cyl(0.008, 0.008, 0.05, CL.wood, 0.06, 0.92, z, 4));
        [[-0.2, 0.38], [-0.1, 0.34], [-0.15, 0.4]].forEach(([x, y]) => box(0.04, 0.04, 0.125, 0x8A5A3B, x, y, -0.1));
        ball(0.15, 0x9AA4AE, 0.3, 0.27, 0.05).scale.x = 1.3;
        [[0.2, -0.03], [0.4, -0.03], [0.2, 0.13], [0.4, 0.13]].forEach(([x, z]) => cyl(0.04, 0.04, 0.16, 0x9AA4AE, x, 0.08, z, 8));
        ball(0.1, 0x9AA4AE, 0.12, 0.33, 0.05); [-0.1, 0.2].forEach((z) => ball(0.08, 0x8A939C, 0.16, 0.34, z).scale.x = 0.3);
        cyl(0.025, 0.035, 0.18, 0x9AA4AE, 0.04, 0.22, 0.05, 8).rotation.z = -0.3;
        tree(0.4, -0.38, 1.2); cyl(0.16, 0.16, 0.02, 0x4FB3E8, -0.38, 0.05, 0.2, 16, { metalness: 0.2, roughness: 0.2 });
      },
      aquarium() {
        box(1.1, 0.1, 1.1, 0xDCE6F0, 0, 0.05); cyl(0.48, 0.5, 0.12, 0x2E7DD8, 0, 0.16, 0, 24);
        [-0.2, 0.05, 0.22].forEach((x, i) => cone(0.04, 0.22 + i * 0.05, 0x2FA36B, x, 0.33 + i * 0.025, -0.15 + i * 0.1, 5));
        ball(0.06, 0xF27BA8, -0.12, 0.25, 0.2); ball(0.05, 0xF5A524, 0.25, 0.25, -0.2);
        const fish = new THREE.Group(); fish.position.y = 0.42; g.add(fish);
        [0xF5A524, 0xE5484D, 0xF2B632, 0x38C6D9].forEach((c, i) => {
          const f = new THREE.Group(); f.rotation.y = -(i / 4) * Math.PI * 2; f.position.y = (i % 2) * 0.1 - 0.05; fish.add(f);
          const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), M(c)); b.scale.set(0.7, 1, 1.6); b.position.x = 0.25; f.add(b);
          const t = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.07, 6), M(c)); t.rotation.x = -Math.PI / 2; t.position.set(0.25, 0, 0.11); f.add(t);
        });
        fish.userData.spin = [0, 0.6, 0];
        at(new THREE.SphereGeometry(0.46, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), CL.glass, 0, 0.22, 0, { transparent: true, opacity: 0.4, metalness: 0.3, roughness: 0.1 });
        box(0.22, 0.14, 0.04, 0x2E7DD8, 0, 0.17, 0.5);
      },
      coaster() {
        box(1.15, 0.04, 0.9, CL.stone, 0, 0.02);
        const curve = new THREE.CatmullRomCurve3([[-0.5, 0.1, 0.3], [-0.35, 0.85, 0.3], [-0.15, 0.15, 0.3], [0.2, 0.45, 0.35], [0.48, 0.2, 0.1], [0.4, 0.3, -0.3], [0, 0.55, -0.35], [-0.45, 0.2, -0.2]].map((p) => new THREE.Vector3(...p)), true);
        at(new THREE.TubeGeometry(curve, 90, 0.025, 6, true), 0xE5484D, 0, 0, 0);
        for (let i = 0; i < 18; i++) { const p = curve.getPoint(i / 18); if (p.y > 0.12) cyl(0.012, 0.012, p.y, CL.white, p.x, p.y / 2, p.z, 5); }
        const p = curve.getPoint(0.03), q = curve.getPoint(0.05);
        const cart = box(0.12, 0.08, 0.08, 0xF2B632, p.x, p.y + 0.05, p.z); cart.lookAt(q.x, q.y + 0.05, q.z);
        box(0.3, 0.2, 0.2, 0x3D7BFF, 0.3, 0.12, -0.05); box(0.32, 0.03, 0.22, CL.white, 0.3, 0.235, -0.05);
      },
      pyramid() {
        box(1.15, 0.04, 1.15, 0xE8D3A0, 0, 0.02);
        cone(0.6, 0.75, 0xD9B56E, -0.05, 0.415, -0.05, 4).rotation.y = Math.PI / 4;
        cone(0.08, 0.1, CL.gold, -0.05, 0.745, -0.05, 4, { metalness: 0.6, roughness: 0.3 }).rotation.y = Math.PI / 4;
        cone(0.25, 0.3, 0xD9B56E, 0.4, 0.19, 0.38, 4).rotation.y = Math.PI / 4;
        cyl(0.025, 0.035, 0.5, CL.wood, -0.42, 0.29, 0.4, 6);
        for (let i = 0; i < 5; i++) { const lf = box(0.24, 0.015, 0.07, 0x3E9E57, -0.42, 0.53, 0.4); lf.rotation.set(0, (i / 5) * Math.PI * 2, -0.35); lf.translateX(0.1); }
      },
      balloon() {
        box(0.8, 0.04, 0.8, 0x9BCB6B, 0, 0.02); cyl(0.2, 0.22, 0.05, CL.wood, 0, 0.065, 0, 12);
        cyl(0.004, 0.004, 0.42, CL.wood, 0.05, 0.3, 0, 4);
        const b = new THREE.Group(); b.position.y = 0.1; g.add(b);
        const cols = [0xE5484D, 0xF2B632, 0x3D7BFF, 0xF4F5F2];
        for (let i = 0; i < 8; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.34, 3, 12, (i * Math.PI) / 4, Math.PI / 4), M(cols[i % 4])); s.position.y = 1.0; s.scale.y = 1.15; b.add(s); }
        const c = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.3, 16), M(cols[0])); c.rotation.x = Math.PI; c.position.y = 0.6; b.add(c);
        const k = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.14), M(CL.wood)); k.position.y = 0.36; b.add(k);
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.12, 4), M(CL.dark)); r.position.set(sx * 0.07, 0.47, sz * 0.07); b.add(r); });
        const fl = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), M(0xFFB300, { emissive: 0xFF8A00, emissiveIntensity: 0.9 })); fl.position.y = 0.47; b.add(fl);
        b.userData.spin = [0, 0.3, 0];
      },
      bulguksa() {
        box(1.15, 0.04, 1.15, 0x9BCB6B, 0, 0.02);
        box(1.1, 0.26, 0.62, 0xCFC3A6, 0, 0.17, -0.2); box(1.11, 0.015, 0.625, 0xB9AD90, 0, 0.17, -0.2);
        [-0.25, 0.25].forEach((x) => { for (let i = 0; i < 5; i++) { const h = 0.055 * (i + 1); box(0.22, h, 0.07, 0xD9CBA8, x, 0.04 + h / 2, 0.425 - i * 0.07); } });
        const tile = 0x4A4F57, wood = 0xF2E6CF, red = 0xB0352B;
        box(0.62, 0.26, 0.3, wood, 0, 0.43, -0.3);
        for (let i = 0; i < 5; i++) cyl(0.018, 0.018, 0.26, red, -0.28 + i * 0.14, 0.43, -0.14, 8);
        box(0.66, 0.02, 0.34, red, 0, 0.57, -0.3); box(0.66, 0.04, 0.34, 0x2F8F6B, 0, 0.6, -0.3);
        const r = cone(0.62, 0.26, tile, 0, 0.75, -0.3, 4); r.rotation.y = Math.PI / 4; r.scale.set(1.25, 1, 0.6);
        box(0.4, 0.04, 0.05, 0x3B3F46, 0, 0.87, -0.3); [-0.2, 0.2].forEach((x) => ball(0.025, CL.gold, x, 0.9, -0.3, { metalness: 0.6 }));
        [-0.47, 0.47].forEach((x) => { box(0.14, 0.14, 0.42, wood, x, 0.37, -0.3); prism(0.44, 0.2, 0.1, tile, x, 0.44, -0.3).rotation.y = 0; });
        const st = 0xBDB5A6;
        box(0.14, 0.06, 0.14, st, -0.3, 0.33, 0.02);
        for (let i = 0; i < 3; i++) { const y = 0.39 + i * 0.075; box(0.08 - i * 0.012, 0.05, 0.08 - i * 0.012, st, -0.3, y, 0.02); box(0.15 - i * 0.02, 0.02, 0.15 - i * 0.02, st, -0.3, y + 0.035, 0.02); }
        cyl(0.008, 0.008, 0.1, st, -0.3, 0.66, 0.02, 6);
        box(0.15, 0.05, 0.15, st, 0.3, 0.325, 0.02);
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => box(0.02, 0.06, 0.02, st, 0.3 + sx * 0.05, 0.38, 0.02 + sz * 0.05));
        box(0.13, 0.03, 0.13, st, 0.3, 0.425, 0.02); cyl(0.05, 0.06, 0.06, st, 0.3, 0.47, 0.02, 8); cyl(0.08, 0.08, 0.015, st, 0.3, 0.51, 0.02, 8);
        cyl(0.035, 0.04, 0.05, st, 0.3, 0.54, 0.02, 8); cone(0.03, 0.08, st, 0.3, 0.6, 0.02, 8); ball(0.015, st, 0.3, 0.65, 0.02);
      },
      rocket() {
        box(1.0, 0.06, 1.0, CL.stone, 0, 0.03); cyl(0.3, 0.32, 0.08, CL.gray, 0, 0.1, 0, 16);
        cyl(0.12, 0.12, 0.8, CL.white, 0, 0.62, 0, 16); cone(0.12, 0.3, 0xE5484D, 0, 1.17, 0, 16);
        cyl(0.122, 0.122, 0.06, 0xE5484D, 0, 0.8, 0, 16);
        cyl(0.04, 0.04, 0.02, CL.glass, 0, 0.92, 0.12, 14, { metalness: 0.3 }).rotation.x = Math.PI / 2;
        for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4; box(0.02, 0.18, 0.12, 0xE5484D, Math.sin(a) * 0.15, 0.3, Math.cos(a) * 0.15).rotation.y = a; }
        cone(0.08, 0.08, CL.dark, 0, 0.19, 0, 12); cone(0.06, 0.12, 0xFFB300, 0, 0.13, 0, 10, { emissive: 0xFF8A00, emissiveIntensity: 0.9 }).rotation.x = Math.PI;
        box(0.08, 1.1, 0.08, 0x9AA4AE, -0.38, 0.6, -0.1);
        for (let y = 0.2; y < 1.1; y += 0.15) box(0.1, 0.02, 0.1, CL.red, -0.38, y, -0.1);
        [0.5, 0.9].forEach((y) => box(0.24, 0.03, 0.04, 0x9AA4AE, -0.24, y, -0.06));
      },
      dentist() {
        shop(0xEAF6FB, 0x38C6D9, 0x38C6D9, CL.white);
        ball(0.15, CL.white, 0, 0.8, -0.1, { flatShading: false }).scale.set(1, 0.8, 0.8);
        [-0.06, 0.06].forEach((x) => { cone(0.05, 0.16, CL.white, x, 0.66, -0.1, 8).rotation.x = Math.PI; });
      },
      academy() {
        box(0.95, 0.85, 0.65, 0xF1E3C8, 0, 0.425, -0.05); box(0.99, 0.05, 0.69, 0x2F55D4, 0, 0.875, -0.05);
        wins(0.95, 0.276, 0.36, 5, 3, 0.2); box(0.2, 0.26, 0.02, CL.glass, 0, 0.13, 0.276, { metalness: 0.3 });
        cyl(0.05, 0.05, 0.46, 0xF2B632, -0.02, 0.95, -0.05, 6).rotation.z = Math.PI / 2;
        cone(0.05, 0.12, 0xEBD3B5, 0.27, 0.95, -0.05, 6).rotation.z = -Math.PI / 2; cone(0.02, 0.045, CL.dark, 0.315, 0.95, -0.05, 6).rotation.z = -Math.PI / 2;
        cyl(0.05, 0.05, 0.08, 0xF27BA8, -0.29, 0.95, -0.05, 6).rotation.z = Math.PI / 2; cyl(0.053, 0.053, 0.03, CL.gray, -0.24, 0.95, -0.05, 6).rotation.z = Math.PI / 2;
      },
      kindergarten() {
        box(0.95, 0.5, 0.65, 0xFFF1D6, 0, 0.25, -0.05);
        [[-0.32, 0xE5484D], [0, 0xF2B632], [0.32, 0x3D7BFF]].forEach(([x, c]) => prism(0.32, 0.72, 0.22, c, x, 0.5, -0.05));
        [-0.3, 0.3].forEach((x) => { cyl(0.08, 0.08, 0.02, CL.glass, x, 0.3, 0.276, 16, { metalness: 0.3 }).rotation.x = Math.PI / 2; });
        box(0.18, 0.26, 0.02, 0xF27BA8, 0, 0.13, 0.276);
        [[0.13, 0xE5484D], [0.105, 0xF2B632], [0.08, 0x3D7BFF]].forEach(([r, c]) => at(new THREE.TorusGeometry(r, 0.012, 6, 16, Math.PI), c, 0, 0.28, 0.29));
      },
      burger() {
        shop(0xFFE3B3, 0xE5484D, 0xF2B632, 0xE5484D);
        cyl(0.17, 0.15, 0.06, 0xD9A05B, 0, 0.62, -0.1, 16); cyl(0.19, 0.19, 0.05, 0x6B3F23, 0, 0.675, -0.1, 16);
        box(0.3, 0.015, 0.3, 0xF2B632, 0, 0.705, -0.1).rotation.y = 0.4; cyl(0.2, 0.2, 0.02, 0x5DBB63, 0, 0.72, -0.1, 12); dome(0.18, 0xD9A05B, 0, 0.73, -0.1);
        [[-0.06, 0.03], [0.05, -0.05], [0.02, 0.08], [-0.08, -0.07], [0.1, 0.04]].forEach(([x, z]) => ball(0.015, 0xFFF4C2, x, 0.73 + Math.sqrt(0.0324 - x * x - z * z), -0.1 + z));
      },
      pizza() {
        shop(0xF6EEDC, 0x2FA36B, 0xE5484D, CL.white); box(0.06, 0.12, 0.06, CL.dark, 0, 0.65, -0.1);
        [[0.27, 0xE0A458, 0], [0.23, 0xF2B632, 0.01]].forEach(([r, c, z]) => { cyl(r, r, 0.03, c, 0, 0.96, -0.1 + z, 20).rotation.x = Math.PI / 2; });
        [[0.1, 0.05], [-0.09, 0.08], [0.02, -0.12], [-0.1, -0.07], [0.12, -0.08], [0, 0.01]].forEach(([x, y]) => { cyl(0.04, 0.04, 0.02, 0xC0392B, x, 0.96 + y, -0.07, 12).rotation.x = Math.PI / 2; });
      },
      ramen() {
        shop(0xFFF4E0, 0x2E3A46, 0xE5484D, CL.white);
        at(new THREE.SphereGeometry(0.2, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), 0xE5484D, 0, 0.8, -0.1, { side: THREE.DoubleSide });
        cyl(0.185, 0.185, 0.02, 0xF2D57A, 0, 0.78, -0.1, 16);
        ball(0.05, CL.white, 0.07, 0.8, -0.05).scale.y = 0.5; ball(0.025, 0xF5A524, 0.07, 0.81, -0.05);
        [-0.02, 0.02].forEach((dz) => { cyl(0.008, 0.008, 0.4, 0x8A5A3B, -0.05, 0.9, -0.1 + dz, 5).rotation.z = 0.5; });
      },
      donut() {
        shop(0xFFD6E7, 0xC0566E, 0xF27BA8, CL.white); box(0.06, 0.1, 0.06, CL.dark, 0, 0.64, -0.1);
        at(new THREE.TorusGeometry(0.15, 0.07, 10, 20), 0xD9A05B, 0, 0.86, -0.1, { flatShading: false });
        at(new THREE.TorusGeometry(0.15, 0.072, 10, 20), 0xF27BA8, 0, 0.86, -0.08, { flatShading: false }).scale.z = 0.6;
        for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; box(0.03, 0.01, 0.01, [0xF2B632, 0x3D7BFF, CL.white][i % 3], Math.cos(a) * 0.15, 0.86 + Math.sin(a) * 0.15, -0.03).rotation.z = a * 2; }
      },
      bubbletea() {
        shop(0xE9F5E1, 0x8B5E3C, 0x8B5E3C, 0xF6EEDC);
        cyl(0.14, 0.1, 0.36, 0xD9B48F, 0, 0.77, -0.1, 14); dome(0.14, 0xF6EEDC, 0, 0.95, -0.1);
        cyl(0.015, 0.015, 0.35, 0xE5484D, 0.04, 1.1, -0.1, 6).rotation.z = -0.2;
        for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; ball(0.03, 0x2E1A12, Math.cos(a) * 0.1, 0.64, -0.1 + Math.sin(a) * 0.1); }
      },
      fruit() {
        box(0.9, 0.45, 0.55, 0xFFF6E5, 0, 0.225, -0.25); box(0.94, 0.05, 0.59, 0x2FA36B, 0, 0.475, -0.25);
        box(0.2, 0.26, 0.02, CL.door, 0, 0.13, 0.026); awning(0.9, 0.03, 0.38, 0x2FA36B, CL.white);
        [[-0.3, 0xE5484D], [0, 0xF5A524], [0.3, 0xF2B632]].forEach(([x, c]) => { box(0.24, 0.1, 0.18, CL.wood, x, 0.05, 0.38); for (let i = 0; i < 4; i++) ball(0.045, c, x - 0.06 + (i % 2) * 0.12, 0.13, 0.34 + Math.floor(i / 2) * 0.08); });
        ball(0.17, 0xE5484D, 0, 0.66, -0.25, { flatShading: false }); cyl(0.012, 0.012, 0.08, CL.wood, 0, 0.85, -0.25, 5);
        box(0.08, 0.015, 0.04, 0x4CAF62, 0.05, 0.86, -0.25).rotation.z = 0.4;
      },
      fishmarket() {
        box(1.0, 0.5, 0.65, 0xDCE6F0, 0, 0.25, -0.15); box(1.04, 0.05, 0.69, 0x2E7DD8, 0, 0.525, -0.15);
        box(0.8, 0.22, 0.02, CL.dark, 0, 0.2, 0.18); box(0.9, 0.08, 0.22, CL.white, 0, 0.08, 0.32);
        for (let i = 0; i < 5; i++) ball(0.04, i % 2 ? 0xE5484D : 0x9AA4AE, -0.32 + i * 0.16, 0.13, 0.32).scale.set(1.8, 0.6, 0.8);
        ball(0.16, 0x5FA8C8, 0, 0.72, -0.15).scale.set(1.8, 1, 0.5);
        cone(0.12, 0.16, 0x5FA8C8, 0.38, 0.72, -0.15, 4).rotation.z = Math.PI / 2; ball(0.025, CL.dark, -0.18, 0.76, -0.08);
      },
      bowling() {
        box(1.0, 0.55, 0.7, 0x3D4A8A, 0, 0.275); box(1.04, 0.05, 0.74, 0x1E2233, 0, 0.575);
        box(1.0, 0.04, 0.02, 0xFF4FD8, 0, 0.5, 0.355, { emissive: 0xFF4FD8, emissiveIntensity: 0.7 });
        wins(1.0, 0.355, 0.32, 4); box(0.22, 0.26, 0.02, CL.glass, 0, 0.13, 0.355, { metalness: 0.3 });
        const pin = [[0, 0], [0.08, 0.02], [0.11, 0.12], [0.08, 0.26], [0.045, 0.34], [0.065, 0.42], [0.05, 0.48], [0, 0.5]];
        at(new THREE.LatheGeometry(pin.map(([r, y]) => new THREE.Vector2(r, y)), 14), CL.white, -0.1, 0.6, 0);
        [0.94, 0.98].forEach((y) => { at(new THREE.TorusGeometry(0.05, 0.01, 4, 14), 0xE5484D, -0.1, y, 0).rotation.x = Math.PI / 2; });
        ball(0.13, 0x2E3A46, 0.25, 0.73, 0.05, { metalness: 0.3, roughness: 0.3 });
        [[0.21, 0.8], [0.27, 0.8], [0.24, 0.74]].forEach(([x, y]) => ball(0.018, 0x111827, x, y, 0.17));
      },
      tennis() {
        lawn(0x5DBB63); box(1.0, 0.01, 0.7, 0x2E7DD8, 0, 0.045);
        [-0.35, 0.35].forEach((z) => box(1.0, 0.005, 0.012, CL.white, 0, 0.052, z)); [-0.5, 0.5].forEach((x) => box(0.012, 0.005, 0.7, CL.white, x, 0.052, 0));
        box(0.6, 0.005, 0.01, CL.white, 0, 0.052, 0);
        box(0.01, 0.1, 0.72, CL.white, 0, 0.1, 0, { transparent: true, opacity: 0.7 }); [-0.37, 0.37].forEach((z) => cyl(0.012, 0.012, 0.14, CL.gray, 0, 0.11, z, 5));
        box(1.1, 0.3, 0.01, CL.dark, 0, 0.19, -0.5, { transparent: true, opacity: 0.35 });
        ball(0.035, 0xD7F23F, 0.25, 0.12, 0.15);
      },
      soccer() {
        lawn(0x4CAF62);
        for (let i = 0; i < 7; i++) if (i % 2) box(0.16, 0.005, 0.9, 0x5DBB63, -0.48 + i * 0.16, 0.043, 0);
        [-0.45, 0.45].forEach((z) => box(1.0, 0.005, 0.012, CL.white, 0, 0.046, z)); [-0.5, 0, 0.5].forEach((x) => box(0.012, 0.005, 0.9, CL.white, x, 0.046, 0));
        at(new THREE.TorusGeometry(0.12, 0.006, 4, 24), CL.white, 0, 0.046, 0).rotation.x = Math.PI / 2;
        [-1, 1].forEach((s) => {
          [-0.15, 0.15].forEach((z) => box(0.02, 0.18, 0.02, CL.white, s * 0.5, 0.13, z)); box(0.02, 0.02, 0.32, CL.white, s * 0.5, 0.22, 0);
          box(0.1, 0.18, 0.3, CL.white, s * 0.55, 0.13, 0, { transparent: true, opacity: 0.35 });
        });
        ball(0.045, CL.white, 0.1, 0.085, 0.1);
      },
      skate() {
        lawn(0xD8DEE4);
        cyl(0.5, 0.5, 0.04, 0xD8F0FF, 0, 0.06, 0, 28, { metalness: 0.2, roughness: 0.15 }).scale.z = 0.75;
        const rim = at(new THREE.TorusGeometry(0.5, 0.03, 6, 28), 0x3D7BFF, 0, 0.08, 0); rim.rotation.x = Math.PI / 2; rim.scale.y = 0.75;
        [[0.12, 0.05, 0xE5484D], [-0.15, -0.1, 0x9B6BDE]].forEach(([x, z, c]) => { cone(0.05, 0.16, c, x, 0.16, z, 8); ball(0.035, 0xF1C9A5, x, 0.27, z); box(0.06, 0.02, 0.03, CL.gray, x, 0.085, z); });
        tree(0.5, -0.48, 1.1); tree(-0.5, 0.48, 0.9);
      },
      baseball() {
        lawn(0x4CAF62);
        box(0.55, 0.01, 0.55, 0xC8925B, 0, 0.045, 0.05).rotation.y = Math.PI / 4; box(0.36, 0.012, 0.36, 0x5DBB63, 0, 0.047, 0.05).rotation.y = Math.PI / 4;
        [[0, 0.38], [0.33, 0.05], [0, -0.28], [-0.33, 0.05]].forEach(([x, z]) => box(0.05, 0.015, 0.05, CL.white, x, 0.055, z).rotation.y = Math.PI / 4);
        cyl(0.05, 0.06, 0.03, 0xC8925B, 0, 0.06, 0.05, 12);
        box(0.4, 0.3, 0.02, CL.dark, 0, 0.17, 0.5, { transparent: true, opacity: 0.35 });
        box(0.44, 0.24, 0.04, CL.dark, 0, 0.4, -0.52); box(0.38, 0.16, 0.045, 0x2FA36B, 0, 0.42, -0.52); [-0.15, 0.15].forEach((x) => cyl(0.015, 0.015, 0.3, CL.gray, x, 0.15, -0.52, 5));
        [-0.52, 0.52].forEach((x) => { cyl(0.012, 0.012, 0.85, CL.gray, x, 0.45, -0.45, 5); box(0.12, 0.06, 0.04, 0xFFF4C2, x, 0.88, -0.45, { emissive: 0xFFE27A, emissiveIntensity: 0.8 }); });
      },
      photo() {
        shop(0xF4F5F2, 0x2E3A46, 0x2E3A46, CL.white);
        box(0.42, 0.24, 0.18, CL.dark, 0, 0.72, -0.1);
        cyl(0.09, 0.1, 0.1, 0x3E4A58, 0, 0.72, 0.02, 16).rotation.x = Math.PI / 2; cyl(0.065, 0.065, 0.02, CL.glass, 0, 0.72, 0.075, 16, { metalness: 0.5 }).rotation.x = Math.PI / 2;
        box(0.1, 0.05, 0.1, 0x9AA4AE, -0.12, 0.86, -0.1); box(0.06, 0.04, 0.02, 0xFFF4C2, 0.14, 0.8, -0.005, { emissive: 0xFFE27A, emissiveIntensity: 0.6 });
      },
      clothes() {
        shop(0xFDE8EF, 0x9B6BDE, 0x9B6BDE, CL.white);
        box(0.26, 0.3, 0.04, 0x3D7BFF, 0, 0.76, -0.1);
        [-1, 1].forEach((s) => { box(0.13, 0.1, 0.04, 0x3D7BFF, s * 0.17, 0.86, -0.1).rotation.z = -s * 0.5; });
        box(0.08, 0.025, 0.045, CL.white, 0, 0.9, -0.1); cyl(0.01, 0.01, 0.08, CL.gray, 0, 0.95, -0.1, 5); at(new THREE.TorusGeometry(0.025, 0.006, 4, 10, Math.PI), CL.gray, 0.025, 0.99, -0.1);
      },
      shoes() {
        shop(0xE6F4FF, 0x2E3A46, 0x3D7BFF, CL.white);
        box(0.5, 0.05, 0.18, CL.white, 0, 0.62, -0.1); box(0.3, 0.14, 0.16, 0xE5484D, -0.08, 0.715, -0.1);
        ball(0.09, 0xE5484D, 0.12, 0.67, -0.1).scale.set(1.4, 0.8, 0.95); box(0.1, 0.04, 0.165, CL.white, -0.2, 0.8, -0.1);
        for (let i = 0; i < 3; i++) box(0.02, 0.01, 0.1, CL.white, -0.1 + i * 0.05, 0.79, -0.1);
      },
      glasses() {
        shop(0xFFF8E8, 0x2E3A46, 0x2E3A46, 0xF2B632);
        [-0.13, 0.13].forEach((x) => { at(new THREE.TorusGeometry(0.1, 0.018, 6, 20), CL.dark, x, 0.71, -0.05); cyl(0.09, 0.09, 0.01, 0xBFE9FF, x, 0.71, -0.05, 16, { transparent: true, opacity: 0.6 }).rotation.x = Math.PI / 2; });
        box(0.08, 0.02, 0.02, CL.dark, 0, 0.73, -0.05); [-1, 1].forEach((s) => box(0.02, 0.02, 0.24, CL.dark, s * 0.23, 0.73, -0.17));
      },
      music() {
        shop(0xF1E3C8, 0x7A3E9D, 0x7A3E9D, 0xF2B632);
        ball(0.13, 0xE07B39, 0, 0.73, -0.05).scale.z = 0.35; ball(0.1, 0xE07B39, 0, 0.89, -0.05).scale.z = 0.35;
        cyl(0.035, 0.035, 0.01, CL.dark, 0, 0.8, -0.002, 12).rotation.x = Math.PI / 2;
        box(0.05, 0.36, 0.03, 0x6B3F23, 0, 1.13, -0.05); box(0.08, 0.1, 0.03, CL.dark, 0, 1.35, -0.05);
        box(0.06, 0.015, 0.02, CL.dark, 0, 0.66, -0.01);
      },
      artshop() {
        shop(0xFFFDF5, 0xF2B632, 0xE5484D, 0x3D7BFF); box(0.06, 0.1, 0.06, CL.dark, 0, 0.64, -0.1);
        cyl(0.25, 0.25, 0.03, 0xE9C28A, 0, 0.84, -0.08, 20).rotation.x = Math.PI / 2;
        [0xE5484D, 0xF2B632, 0x3D7BFF, 0x2FA36B, 0x9B6BDE].forEach((c, i) => { const a = 0.4 + i * 0.85; cyl(0.04, 0.04, 0.02, c, Math.cos(a) * 0.16, 0.84 + Math.sin(a) * 0.16, -0.06, 12).rotation.x = Math.PI / 2; });
        cyl(0.035, 0.035, 0.04, 0x8A5A3B, -0.05, 0.76, -0.08, 12).rotation.x = Math.PI / 2;
        cyl(0.012, 0.012, 0.4, CL.wood, 0.25, 0.85, -0.02, 6).rotation.z = -0.6; cone(0.02, 0.06, CL.dark, 0.37, 1.02, -0.02, 6).rotation.z = -0.6;
      },
      parking() {
        lawn(0x8F969E);
        for (let i = 0; i < 5; i++) [-0.3, 0.3].forEach((z) => box(0.012, 0.005, 0.3, CL.white, -0.45 + i * 0.225, 0.045, z));
        car(-0.3375, -0.3, 0xE5484D, true); car(0.1125, -0.3, 0x3D7BFF, true); car(-0.1125, 0.3, 0x2FA36B, true); car(0.3375, 0.3, 0xF2B632, true);
        cyl(0.015, 0.015, 0.6, CL.gray, 0.5, 0.33, 0, 5); box(0.18, 0.18, 0.03, 0x2E66D9, 0.5, 0.66, 0);
        box(0.03, 0.12, 0.035, CL.white, 0.47, 0.66, 0); box(0.06, 0.025, 0.035, CL.white, 0.5, 0.71, 0); box(0.06, 0.025, 0.035, CL.white, 0.5, 0.65, 0); box(0.025, 0.06, 0.035, CL.white, 0.53, 0.68, 0);
      },
      carwash() {
        lawn(0xB9C0C7);
        [-0.41, 0.41].forEach((x) => box(0.08, 0.55, 0.6, 0x38C6D9, x, 0.315, -0.1));
        box(0.9, 0.1, 0.6, 0x38C6D9, 0, 0.54, -0.1); box(0.92, 0.04, 0.62, CL.white, 0, 0.61, -0.1); box(0.74, 0.45, 0.04, 0x2E7DD8, 0, 0.265, -0.38);
        [-0.28, 0.28].forEach((x) => { cyl(0.08, 0.08, 0.4, 0x3D7BFF, x, 0.27, 0.05, 10).userData.spin = [0, 3, 0]; });
        car(0, -0.05, 0xF2B632, false);
        [[-0.05, 0.25, 0], [0.06, 0.27, -0.08], [0.0, 0.3, 0.04]].forEach(([x, y, z]) => ball(0.04, 0xEAF6FB, x, y, -0.05 + z, { transparent: true, opacity: 0.7 }));
        box(0.4, 0.14, 0.04, CL.white, 0, 0.7, -0.1); cone(0.04, 0.08, 0x3D7BFF, 0, 0.72, -0.075, 10);
      },
      subway() {
        lawn(0xCFD6DD);
        box(0.9, 0.35, 0.3, 0xDCE6F0, 0, 0.215, -0.38); box(0.94, 0.04, 0.34, 0x2FA36B, 0, 0.41, -0.38); wins(0.9, -0.228, 0.24, 5);
        box(0.36, 0.005, 0.5, 0x1E2233, 0, 0.043, 0.12); for (let i = 1; i < 6; i++) box(0.34, 0.006, 0.01, 0x5B6670, 0, 0.046, -0.13 + i * 0.085);
        [-0.2, 0.2].forEach((x) => box(0.04, 0.16, 0.5, CL.stone, x, 0.12, 0.12));
        [[-0.2, -0.12], [0.2, -0.12], [-0.2, 0.36], [0.2, 0.36]].forEach(([x, z]) => cyl(0.01, 0.01, 0.4, CL.gray, x, 0.24, z, 5));
        box(0.46, 0.02, 0.54, CL.glass, 0, 0.44, 0.12, { transparent: true, opacity: 0.55, metalness: 0.3 });
        cyl(0.015, 0.015, 0.6, CL.gray, -0.38, 0.33, 0.35, 5); cyl(0.08, 0.08, 0.02, 0x2FA36B, -0.38, 0.66, 0.35, 16, { emissive: 0x2FA36B, emissiveIntensity: 0.5 }).rotation.x = Math.PI / 2;
      },
      bike() {
        lawn(0xCFD6DD);
        box(1.0, 0.03, 0.03, CL.gray, 0, 0.18, -0.3); [-0.45, 0.45].forEach((x) => cyl(0.015, 0.015, 0.16, CL.gray, x, 0.1, -0.3, 5));
        [0xE5484D, 0x2FA36B, 0x3D7BFF, 0xF2B632].forEach((c, i) => {
          const x = -0.36 + i * 0.22;
          [-0.18, 0.08].forEach((z) => { at(new THREE.TorusGeometry(0.075, 0.012, 6, 16), CL.dark, x, 0.09, z).rotation.y = Math.PI / 2; });
          box(0.015, 0.015, 0.22, c, x, 0.17, -0.05); box(0.015, 0.13, 0.015, c, x, 0.12, -0.12).rotation.x = -0.3; box(0.015, 0.13, 0.015, c, x, 0.13, 0.06).rotation.x = 0.3;
          box(0.03, 0.015, 0.06, CL.dark, x, 0.21, -0.14); box(0.1, 0.015, 0.015, CL.dark, x, 0.22, 0.08);
        });
        box(0.2, 0.4, 0.15, 0x2FA36B, 0.4, 0.24, 0.4); box(0.12, 0.1, 0.01, 0x5CE1E6, 0.4, 0.32, 0.478, { emissive: 0x2EC4F0, emissiveIntensity: 0.5 });
      },
      recycling() {
        lawn(0xCFD6DD);
        [[0x3D7BFF, -0.36], [0x2FA36B, -0.12], [0xF2B632, 0.12], [0xE5484D, 0.36]].forEach(([c, x]) => { box(0.2, 0.32, 0.24, c, x, 0.2, -0.05); box(0.22, 0.03, 0.26, CL.dark, x, 0.375, -0.05); box(0.12, 0.04, 0.01, CL.white, x, 0.28, 0.075); });
        [-0.5, 0.5].forEach((x) => cyl(0.015, 0.015, 0.52, CL.gray, x, 0.3, -0.05, 5)); box(1.05, 0.03, 0.4, 0x5DBB63, 0, 0.57, -0.05);
        at(new THREE.TorusGeometry(0.12, 0.025, 6, 3), 0x2FA36B, 0, 0.75, -0.05);
      },
      solar() {
        lawn(0x9BCB6B);
        for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
          const x = -0.36 + c * 0.36, z = -0.35 + r * 0.3;
          box(0.3, 0.02, 0.2, 0x1F3A93, x, 0.18, z, { metalness: 0.5, roughness: 0.25 }).rotation.x = 0.5;
          box(0.005, 0.021, 0.2, CL.white, x, 0.181, z).rotation.x = 0.5; cyl(0.01, 0.01, 0.16, CL.gray, x, 0.1, z, 4);
        }
        cyl(0.012, 0.012, 0.6, CL.gray, 0.52, 0.32, 0.45, 5); ball(0.07, 0xFFD23F, 0.52, 0.66, 0.45, { emissive: 0xFFB300, emissiveIntensity: 0.8 });
      },
      windpower() {
        lawn(0x9BCB6B);
        cyl(0.03, 0.06, 1.4, CL.white, 0, 0.74, 0, 10); box(0.1, 0.08, 0.22, CL.white, 0, 1.46, 0);
        const hub = new THREE.Group(); hub.position.set(0, 1.46, 0.13); g.add(hub);
        for (let i = 0; i < 3; i++) { const arm = new THREE.Group(); arm.rotation.z = (i * Math.PI * 2) / 3; const bl = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.55, 0.015), M(CL.white)); bl.position.y = 0.29; arm.add(bl); hub.add(arm); }
        hub.add(new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), M(CL.gray)));
        hub.userData.spin = [0, 0, 1.2];
        box(0.24, 0.18, 0.2, 0xDCE6F0, 0.35, 0.13, 0.35); prism(0.26, 0.22, 0.08, 0x2E7DD8, 0.35, 0.22, 0.35);
      },
      greenhouse() {
        lawn(0x9C7A54);
        at(new THREE.CylinderGeometry(0.4, 0.4, 1.0, 16, 1, false, 0, Math.PI), 0xE6F4FF, 0, 0.04, 0, { transparent: true, opacity: 0.4, side: THREE.DoubleSide }).rotation.z = Math.PI / 2;
        [-0.5, -0.25, 0, 0.25, 0.5].forEach((x) => { at(new THREE.TorusGeometry(0.4, 0.008, 4, 16, Math.PI), CL.white, x, 0.04, 0).rotation.y = Math.PI / 2; });
        [-0.2, 0, 0.2].forEach((z) => { for (let i = 0; i < 6; i++) { const x = -0.38 + i * 0.15; ball(0.05, 0x4CAF62, x, 0.08, z); if (i % 2) ball(0.02, 0xE5484D, x + 0.03, 0.11, z + 0.03); } });
      },
      orchard() {
        lawn(0x8BC34A);
        [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.2], [0.3, 0.2]].forEach(([x, z]) => {
          cyl(0.035, 0.045, 0.25, CL.wood, x, 0.165, z, 6); ball(0.17, 0x3E9E57, x, 0.42, z);
          for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; ball(0.03, 0xF5A524, x + Math.cos(a) * 0.15, 0.4 + (i % 2) * 0.08, z + Math.sin(a) * 0.15); }
        });
        cyl(0.1, 0.08, 0.1, 0xC69A6B, 0.02, 0.09, 0.45, 12); [-0.03, 0.04, 0.0].forEach((x, i) => ball(0.03, 0xF5A524, 0.02 + x, 0.15, 0.45 + (i - 1) * 0.03));
      },
      beehive() {
        lawn(0x9BCB6B);
        [-0.32, 0, 0.32].forEach((x) => { box(0.22, 0.12, 0.2, CL.white, x, 0.1, -0.15); box(0.22, 0.1, 0.2, 0xF2B632, x, 0.21, -0.15); box(0.26, 0.03, 0.24, CL.wood, x, 0.275, -0.15); box(0.08, 0.02, 0.01, CL.dark, x, 0.06, -0.045); });
        [0xE5484D, 0xF27BA8, 0x9B6BDE, CL.white, 0xF5A524, 0xE5484D, 0xF27BA8].forEach((c, i) => { const x = -0.42 + i * 0.14; cyl(0.006, 0.006, 0.1, 0x3E9E57, x, 0.09, 0.35, 4); ball(0.035, c, x, 0.15, 0.35); });
        const bees = new THREE.Group(); bees.position.set(0, 0.45, 0.1); g.add(bees);
        [[0.2, 0, 0], [-0.15, 0.08, 0.12], [0.02, -0.04, -0.2]].forEach(([x, y, z]) => { const b = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), M(0xF2B632)); b.position.set(x, y, z); bees.add(b); const s = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.062, 0.062), M(CL.dark)); s.position.set(x, y, z); bees.add(s); });
        bees.userData.spin = [0, 1, 0];
        cyl(0.012, 0.012, 0.35, CL.wood, 0, 0.47, -0.3, 5); cyl(0.17, 0.17, 0.04, 0xF2B632, 0, 0.75, -0.3, 6).rotation.x = Math.PI / 2;
      },
      broadcast() {
        box(0.8, 0.7, 0.6, 0xDCE6F0, 0, 0.35, 0.05); box(0.84, 0.05, 0.64, 0x2E3A46, 0, 0.725, 0.05);
        wins(0.8, 0.355, 0.3, 4, 2, 0.22); box(0.2, 0.24, 0.02, CL.glass, 0, 0.12, 0.355, { metalness: 0.3 });
        cone(0.12, 1.0, 0xE5484D, -0.2, 1.25, -0.05, 4, { wireframe: true }); ball(0.03, 0xFF6B6B, -0.2, 1.77, -0.05, { emissive: 0xFF3B3B, emissiveIntensity: 0.8 });
        dome(0.15, CL.white, 0.22, 0.78, 0.05).rotation.x = -0.8;
      },
      airport() {
        lawn(0x9BCB6B);
        box(1.15, 0.01, 0.26, 0x3E4A58, 0, 0.045, 0.3); for (let i = 0; i < 6; i++) box(0.1, 0.005, 0.02, CL.white, -0.45 + i * 0.18, 0.052, 0.3);
        box(0.7, 0.28, 0.3, 0xDCE6F0, -0.15, 0.18, -0.25); box(0.66, 0.16, 0.01, CL.glass, -0.15, 0.2, -0.098, { metalness: 0.3 });
        at(new THREE.CylinderGeometry(0.17, 0.17, 0.72, 12, 1, false, 0, Math.PI), 0xB9C0C7, -0.15, 0.32, -0.25).rotation.z = Math.PI / 2;
        cyl(0.05, 0.06, 0.6, CL.white, 0.42, 0.34, -0.3, 10); cyl(0.11, 0.08, 0.1, CL.glass, 0.42, 0.69, -0.3, 10, { metalness: 0.3 }); cone(0.12, 0.06, CL.dark, 0.42, 0.77, -0.3, 10);
        cyl(0.05, 0.05, 0.5, CL.white, 0, 0.13, 0.3, 12).rotation.z = Math.PI / 2; ball(0.05, CL.white, 0.25, 0.13, 0.3);
        cone(0.05, 0.12, CL.white, -0.31, 0.13, 0.3, 12).rotation.z = Math.PI / 2;
        box(0.14, 0.015, 0.6, CL.white, 0.02, 0.12, 0.3); box(0.08, 0.1, 0.015, 0x2E66D9, -0.29, 0.21, 0.3); box(0.06, 0.01, 0.2, CL.white, -0.29, 0.14, 0.3);
        box(0.36, 0.015, 0.102, 0x2E66D9, 0, 0.145, 0.3);
      },
      port() {
        lawn(0x3BA3D9, { metalness: 0.2, roughness: 0.2 });
        box(1.15, 0.1, 0.5, 0xA9A49A, 0, 0.07, -0.32);
        [[-0.42, 0.18, 0xE5484D], [-0.42, 0.28, 0x3D7BFF], [-0.16, 0.18, 0x2FA36B], [-0.42, 0.38, 0xF2B632], [-0.16, 0.28, 0xF5A524]].forEach(([x, y, c]) => box(0.24, 0.1, 0.13, c, x, y, -0.35));
        [-0.4, -0.2].forEach((z) => box(0.04, 0.6, 0.04, 0xF2B632, 0.25, 0.42, z)); box(0.04, 0.04, 0.75, 0xF2B632, 0.25, 0.74, -0.05);
        cyl(0.005, 0.005, 0.2, CL.dark, 0.25, 0.62, 0.22, 4); box(0.05, 0.04, 0.05, CL.dark, 0.25, 0.5, 0.22);
        box(0.6, 0.1, 0.18, 0xC0392B, -0.1, 0.08, 0.32); box(0.58, 0.03, 0.17, CL.white, -0.1, 0.145, 0.32); box(0.12, 0.12, 0.12, CL.white, -0.32, 0.22, 0.32);
        [[0x3D7BFF, -0.1], [0x2FA36B, 0.06]].forEach(([c, x]) => box(0.14, 0.07, 0.12, c, x, 0.195, 0.32));
      },
      waterpark() {
        lawn(0xE6EEF2);
        box(0.96, 0.06, 0.56, CL.white, 0, 0.07, 0.25); box(0.9, 0.02, 0.5, 0x3BB3E8, 0, 0.1, 0.25, { metalness: 0.2, roughness: 0.15 });
        box(0.25, 0.7, 0.25, 0xF2B632, -0.35, 0.39, -0.35); cone(0.2, 0.18, 0xE5484D, -0.35, 0.83, -0.35, 4).rotation.y = Math.PI / 4;
        [[[-0.3, 0.7, -0.25], [0.1, 0.62, -0.4], [0.38, 0.42, -0.2], [0.15, 0.26, 0.0], [0.05, 0.12, 0.2]], 0xE5484D, [[-0.25, 0.5, -0.22], [-0.48, 0.36, 0.0], [-0.22, 0.22, 0.08], [-0.28, 0.12, 0.25]], 0x2E66D9]
          .reduce((a, v, i, arr) => (i % 2 ? a : a.concat([[v, arr[i + 1]]])), [])
          .forEach(([pts, c]) => at(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 40, 0.04, 8, false), c, 0, 0, 0));
        [[0.05, 0.16, 0.22], [-0.28, 0.16, 0.28]].forEach(([x, y, z]) => ball(0.05, CL.white, x, y, z, { transparent: true, opacity: 0.7 }));
        [0.38, 0.22].forEach((x) => { cyl(0.008, 0.008, 0.3, CL.gray, x, 0.25, -0.05, 4); cone(0.12, 0.06, 0xF27BA8, x, 0.42, -0.05, 10); });
      },
      circus() {
        lawn(0x9BCB6B);
        for (let i = 0; i < 12; i++) {
          const c = i % 2 ? CL.white : 0xE5484D, a = (i * Math.PI) / 6;
          at(new THREE.CylinderGeometry(0.42, 0.42, 0.4, 2, 1, true, a, Math.PI / 6), c, 0, 0.24, 0);
          at(new THREE.ConeGeometry(0.48, 0.45, 2, 1, false, a, Math.PI / 6), c, 0, 0.665, 0);
        }
        cyl(0.008, 0.008, 0.2, CL.gray, 0, 0.98, 0, 4); box(0.12, 0.07, 0.01, 0xF2B632, 0.06, 1.04, 0);
        box(0.2, 0.26, 0.02, 0x7A3E9D, 0, 0.17, 0.42); box(0.24, 0.04, 0.03, 0xF2B632, 0, 0.32, 0.42);
      },
      skyscraper() {
        box(1.0, 0.04, 1.0, 0xCFD6DD, 0, 0.02);
        box(0.5, 1.5, 0.5, 0x5A7FA8, 0, 0.79, 0, { metalness: 0.5, roughness: 0.2 });
        for (let y = 0.2; y < 1.5; y += 0.18) box(0.51, 0.02, 0.51, 0xDCE6F0, 0, y, 0);
        box(0.36, 0.25, 0.36, 0x5A7FA8, 0, 1.665, 0, { metalness: 0.5, roughness: 0.2 }); box(0.22, 0.15, 0.22, 0x5A7FA8, 0, 1.865, 0, { metalness: 0.5, roughness: 0.2 });
        cyl(0.01, 0.015, 0.4, CL.gray, 0, 2.14, 0, 5); ball(0.025, 0xFF6B6B, 0, 2.35, 0, { emissive: 0xFF3B3B, emissiveIntensity: 0.8 });
        box(0.2, 0.18, 0.02, CL.door, 0, 0.13, 0.255);
      },
      igloo() {
        lawn(0xF4F7FA);
        dome(0.36, CL.white, 0, 0.04, 0);
        [0.12, 0.24].forEach((h) => { at(new THREE.TorusGeometry(Math.sqrt(0.1296 - h * h), 0.008, 4, 20), 0xD8E2EA, 0, 0.04 + h, 0).rotation.x = Math.PI / 2; });
        cyl(0.13, 0.13, 0.25, CL.white, 0, 0.04, 0.36, 12).rotation.x = Math.PI / 2; cyl(0.09, 0.09, 0.01, CL.dark, 0, 0.04, 0.49, 12).rotation.x = Math.PI / 2;
        ball(0.07, CL.dark, 0.38, 0.13, 0.3).scale.y = 1.3; ball(0.055, CL.white, 0.38, 0.12, 0.34).scale.y = 1.2; cone(0.015, 0.04, 0xF5A524, 0.38, 0.2, 0.37, 6).rotation.x = Math.PI / 2;
        cyl(0.12, 0.12, 0.01, 0x3BA3D9, -0.35, 0.045, 0.35, 16);
        [[-0.4, -0.35], [-0.3, -0.42]].forEach(([x, z]) => box(0.1, 0.08, 0.1, 0xD8F0FF, x, 0.08, z, { transparent: true, opacity: 0.8 }));
      },
      treehouse() {
        lawn(0x8BC34A);
        cyl(0.1, 0.14, 0.9, CL.wood, 0, 0.49, -0.1, 8);
        ball(0.36, 0x3E9E57, 0, 1.25, -0.15); ball(0.24, 0x4CAF62, -0.3, 1.1, -0.1); ball(0.24, 0x4CAF62, 0.3, 1.12, -0.2);
        box(0.6, 0.03, 0.5, 0x8A5A3B, 0, 0.55, 0); box(0.36, 0.26, 0.3, 0xC69A6B, 0.05, 0.695, 0.05); prism(0.4, 0.36, 0.14, 0xC0392B, 0.05, 0.825, 0.05);
        box(0.1, 0.1, 0.01, CL.glass, 0.1, 0.72, 0.205); box(0.08, 0.16, 0.01, CL.door, -0.05, 0.65, 0.205);
        [-0.25, -0.15].forEach((x) => rod([x, 0.04, 0.42], [x, 0.56, 0.24], 0.01, CL.wood));
        for (let i = 1; i < 6; i++) { const t = i / 6; box(0.1, 0.012, 0.012, CL.wood, -0.2, 0.04 + t * 0.52, 0.42 - t * 0.18); }
      },
      dino() {
        lawn(0x8BC34A);
        const c = 0x9B6BDE;
        ball(0.22, c, 0, 0.38, 0).scale.set(1.4, 1, 0.9);
        [[-0.16, -0.1], [0.16, -0.1], [-0.16, 0.1], [0.16, 0.1]].forEach(([x, z]) => cyl(0.05, 0.06, 0.25, c, x, 0.16, z, 8));
        cyl(0.05, 0.07, 0.55, c, 0.25, 0.72, 0, 8).rotation.z = -0.5; ball(0.08, c, 0.42, 1.0, 0).scale.x = 1.4;
        [-0.04, 0.04].forEach((z) => ball(0.015, CL.dark, 0.48, 1.03, z));
        cone(0.08, 0.5, c, -0.45, 0.35, 0, 8).rotation.z = Math.PI / 2 + 0.3;
        [[-0.1, 0.6], [0.05, 0.6], [0.18, 0.55]].forEach(([x, y]) => ball(0.04, 0xC9B3F0, x, y, 0));
        cyl(0.025, 0.035, 0.5, CL.wood, -0.42, 0.29, -0.38, 6);
        for (let i = 0; i < 5; i++) { const lf = box(0.24, 0.015, 0.07, 0x3E9E57, -0.42, 0.53, -0.38); lf.rotation.set(0, (i / 5) * Math.PI * 2, -0.35); lf.translateX(0.1); }
      },
      cablecar() {
        lawn(0x9BCB6B);
        cone(0.45, 0.8, 0x7A8C6E, -0.25, 0.44, -0.2, 7); cone(0.152, 0.27, CL.white, -0.25, 0.705, -0.2, 7);
        box(0.25, 0.2, 0.25, CL.white, 0.4, 0.14, 0.35); box(0.27, 0.03, 0.27, 0xE5484D, 0.4, 0.255, 0.35);
        const a = [0.4, 0.34, 0.35], b = [-0.2, 0.86, -0.18];
        rod(a, b, 0.006, CL.dark);
        const t = 0.45, p = a.map((v, i) => v + (b[i] - v) * t);
        rod(p, [p[0], p[1] - 0.1, p[2]], 0.005, CL.dark); box(0.12, 0.1, 0.1, 0xE5484D, p[0], p[1] - 0.15, p[2]); box(0.1, 0.04, 0.102, CL.glass, p[0], p[1] - 0.13, p[2], { metalness: 0.3 });
      },
      geobukseon() {
        lawn(0x3BA3D9, { metalness: 0.2, roughness: 0.2 });
        ball(0.4, 0x8A5A3B, 0, 0.12, 0).scale.set(1.3, 0.35, 0.55);
        ball(0.36, 0x4A4F57, 0, 0.2, 0).scale.set(1.25, 0.45, 0.5);
        for (let i = -3; i <= 3; i++) for (const zz of [-0.08, 0, 0.08]) { const x = i * 0.1, q = 1 - (x / 0.45) ** 2 - (zz / 0.18) ** 2; if (q > 0) cone(0.012, 0.05, CL.gray, x, 0.2 + 0.162 * Math.sqrt(q) + 0.02, zz, 4); }
        box(0.12, 0.08, 0.1, 0xC0392B, 0.52, 0.24, 0); ball(0.06, 0xF2B632, 0.6, 0.3, 0); [-0.03, 0.03].forEach((z) => cone(0.012, 0.06, 0xF2B632, 0.6, 0.37, z, 4));
        for (let i = 0; i < 6; i++) [-1, 1].forEach((s) => { box(0.015, 0.015, 0.2, CL.wood, -0.3 + i * 0.12, 0.1, s * 0.26).rotation.x = s * 0.5; });
        [-0.15, 0.15].forEach((x) => { cyl(0.012, 0.012, 0.6, CL.wood, x, 0.55, 0, 5); box(0.2, 0.24, 0.01, 0xF2E6CF, x, 0.6, 0.02); box(0.06, 0.04, 0.005, 0xE5484D, x + 0.03, 0.87, 0); });
      },
      liberty() {
        lawn(0x3BA3D9, { metalness: 0.2, roughness: 0.2 });
        cyl(0.5, 0.52, 0.06, 0x9BCB6B, 0, 0.07, 0, 8);
        box(0.4, 0.12, 0.4, CL.stone, 0, 0.16, 0); box(0.3, 0.35, 0.3, 0xD9CFBF, 0, 0.395, 0); box(0.34, 0.04, 0.34, CL.stone, 0, 0.59, 0);
        const c = 0x6FB5A0;
        cone(0.13, 0.55, c, 0, 0.885, 0, 10); cyl(0.06, 0.08, 0.15, c, 0, 1.1, 0, 10); ball(0.06, c, 0, 1.22, 0);
        for (let i = 0; i < 7; i++) { const a = (i / 6 - 0.5) * Math.PI * 0.8; cone(0.012, 0.07, c, Math.sin(a) * 0.07, 1.25 + Math.cos(a) * 0.05, 0, 4).rotation.z = -a; }
        cyl(0.022, 0.022, 0.3, c, 0.08, 1.31, 0, 6).rotation.z = -0.2; cyl(0.03, 0.02, 0.04, CL.gold, 0.11, 1.48, 0, 8, { metalness: 0.5 });
        cone(0.035, 0.09, 0xF2B632, 0.11, 1.54, 0, 8, { emissive: 0xFFB300, emissiveIntensity: 0.9 });
        box(0.07, 0.11, 0.03, c, -0.07, 1.08, 0.06).rotation.z = 0.3;
      },
      ufo() {
        lawn(0x6B7B8C);
        cyl(0.42, 0.44, 0.04, 0xCFD6DD, 0, 0.06, 0, 24);
        for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; ball(0.025, 0x5BFF8A, Math.cos(a) * 0.38, 0.09, Math.sin(a) * 0.38, { emissive: 0x2EE86A, emissiveIntensity: 0.9 }); }
        cone(0.32, 0.6, 0x9BFFB0, 0, 0.38, 0, 24, { transparent: true, opacity: 0.3, emissive: 0x5BFF8A, emissiveIntensity: 0.5 });
        const u = new THREE.Group(); u.position.y = 0.82; g.add(u);
        const disk = new THREE.Mesh(new THREE.SphereGeometry(0.4, 24, 12), M(0xB9C0C7, { metalness: 0.6, roughness: 0.3 })); disk.scale.y = 0.22; u.add(disk);
        const top = new THREE.Mesh(new THREE.SphereGeometry(0.17, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2), M(CL.glass, { transparent: true, opacity: 0.6, metalness: 0.3, roughness: 0.1 })); top.position.y = 0.05; u.add(top);
        const al = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), M(0x7BE07B)); al.position.y = 0.1; u.add(al);
        for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, l = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), M(i % 2 ? 0xFFE27A : 0xFF7AD9, { emissive: i % 2 ? 0xFFC83D : 0xFF4FD8, emissiveIntensity: 0.9 })); l.position.set(Math.cos(a) * 0.36, -0.01, Math.sin(a) * 0.36); u.add(l); }
        u.userData.spin = [0, 0.8, 0];
      },
    };
    (B[key] || B.hospital)();
    return g;
  }
  /* ---------- 공룡·해양생물·몬스터 (WORLDS 참고) ---------- */
  // key: [이름, 이모지, 희귀도, 모양] — WordPuzzle.gs의 DINOS·SEAS·MONS와 키를 맞춘다
  const CREATURES = {
    dino: {
      d_trex: ["티라노사우루스", "🦖", 2, { t: "thero", c: 0x6E7F3E, c2: 0xC9C08A, s: 1.25, head: 1.45, arms: 0.45, teeth: 1 }],
      d_spino: ["스피노사우루스", "🦖", 2, { t: "thero", c: 0x5B7A8C, c2: 0xD9C9A0, s: 1.25, sail: 0xD9643A, snout: 1, teeth: 1 }],
      d_brachio: ["브라키오사우루스", "🦕", 1, { t: "sauro", c: 0x7C9A6A, c2: 0xC8D3A8, neck: 1.2, neckZ: 0.35, tail: 0.5, front: 1 }],
      d_diplo: ["디플로도쿠스", "🦕", 0, { t: "sauro", c: 0x9A8C6A, c2: 0xD8CFAE, neck: 0.55, neckZ: 0.75, tail: 0.95 }],
      d_apato: ["아파토사우루스", "🦕", 0, { t: "sauro", c: 0x8C6F5A, c2: 0xD3BFA4, neck: 0.75, neckZ: 0.6, tail: 0.8, s: 1.05 }],
      d_bugyeong: ["부경고사우루스", "🦕", 1, { t: "sauro", c: 0x6E8AA0, c2: 0xD2DEE6, neck: 0.95, neckZ: 0.5, tail: 0.6, s: 0.95 }],
      d_trice: ["트리케라톱스", "🦕", 0, { t: "cera", c: 0x7D8F4F, c2: 0xE0B85A, horns: 3 }],
      d_styraco: ["스티라코사우루스", "🦕", 0, { t: "cera", c: 0xA0704A, c2: 0xE8D29A, horns: 1, spikes: 6 }],
      d_proto: ["프로토케라톱스", "🦕", 0, { t: "cera", c: 0xC9A46A, c2: 0xE9D7AE, horns: 0, s: 0.75 }],
      d_korea: ["코리아케라톱스", "🦕", 1, { t: "cera", c: 0x5E8C7A, c2: 0xF2D16B, horns: 0, s: 0.75, finTail: 1 }],
      d_stego: ["스테고사우루스", "🦕", 0, { t: "stego", c: 0x7A8E5A, c2: 0xD9733A }],
      d_kentro: ["켄트로사우루스", "🦕", 0, { t: "stego", c: 0x9A7F55, c2: 0xE3C46A, spiky: 1, s: 0.85 }],
      d_ankylo: ["안킬로사우루스", "🦕", 0, { t: "ankylo", c: 0x8A7A5E, c2: 0xBFA77E }],
      d_parasaur: ["파라사우롤로푸스", "🦕", 0, { t: "hadro", c: 0x6D9A8A, c2: 0xE07A3A, crest: "tube" }],
      d_corytho: ["코리토사우루스", "🦕", 0, { t: "hadro", c: 0xB07A4A, c2: 0xE4C77A, crest: "helmet" }],
      d_lambeo: ["람베오사우루스", "🦕", 0, { t: "hadro", c: 0x7E8BB0, c2: 0xF0C060, crest: "hatchet" }],
      d_maia: ["마이아사우라", "🦕", 0, { t: "hadro", c: 0x8FA35A, c2: 0xE6D59A, nest: 1 }],
      d_iguano: ["이구아노돈", "🦕", 0, { t: "hadro", c: 0x6F8F55, c2: 0xD8D2A0, thumb: 1 }],
      d_pachy: ["파키케팔로사우루스", "🦖", 0, { t: "thero", c: 0x9A6E4E, c2: 0xE8C36A, s: 0.9, dome: 1, arms: 0.4 }],
      d_raptor: ["벨로키랍토르", "🦖", 0, { t: "thero", c: 0xA8743E, c2: 0xEBD4A4, s: 0.7, feathers: 0x3E6FA8, teeth: 1 }],
      d_dilo: ["딜로포사우루스", "🦖", 0, { t: "thero", c: 0x6E9A5A, c2: 0xF0D27A, s: 0.9, crest2: 0xE0543A }],
      d_carno: ["카르노타우루스", "🦖", 0, { t: "thero", c: 0xA2483A, c2: 0xE3B48A, horns: 1, arms: 0.25, teeth: 1 }],
      d_allo: ["알로사우루스", "🦖", 0, { t: "thero", c: 0x8A6A4A, c2: 0xDCC49A, s: 1.05, brow: 0xC0503A, teeth: 1 }],
      d_giga: ["기가노토사우루스", "🦖", 1, { t: "thero", c: 0x5E5A6E, c2: 0xB9B0A0, s: 1.3, head: 1.25, teeth: 1 }],
      d_therizino: ["테리지노사우루스", "🦖", 1, { t: "thero", c: 0x7A6A8A, c2: 0xD8CCE0, claws: 1, upright: 1, feathers: 0x9A86B0, head: 0.7 }],
      d_galli: ["갈리미무스", "🦖", 0, { t: "thero", c: 0xC0985A, c2: 0xEFE0BA, hip: 0.58, neck: 0.3, body: 0.75, head: 0.55, beak: 1, arms: 0.7 }],
      d_compy: ["콤프소그나투스", "🦖", 0, { t: "tiny", c: 0x6A9A4A, c2: 0xE0E09A }],
      d_ovi: ["오비랍토르", "🦖", 0, { t: "thero", c: 0x5A7AA0, c2: 0xF2C66A, s: 0.65, crest: 0xE0743A, beak: 1, nest: 1, feathers: 0x5A7AA0 }],
      d_archae: ["시조새", "🪶", 1, { t: "bird", c: 0x2F5E8C, c2: 0xE0B040 }],
      d_ptera: ["프테라노돈", "🦅", 1, { t: "ptero", c: 0x8E7A6A, c2: 0xD9653A }],
      d_quetzal: ["케찰코아틀루스", "🦅", 1, { t: "ptero", c: 0xC9B8A0, c2: 0xE04A4A, s: 1.3 }],
      d_mosa: ["모사사우루스", "🌊", 1, { t: "marine", c: 0x3E5E7A, c2: 0xD8E0E6, kind: "mosa" }],
      d_plesio: ["플레시오사우루스", "🌊", 0, { t: "marine", c: 0x5E8A8A, c2: 0xD8E6DA, kind: "plesio" }],
    },
    sea: {
      s_turtle: ["바다거북", "🐢", 0, { t: "turtle", c: 0x7FAE6A, c2: 0x9A7A4A }],
      s_dolphin: ["돌고래", "🐬", 0, { t: "whale", c: 0x7FA6C9, c2: 0xE6EEF4, s: 0.9, beak: 1 }],
      s_orca: ["범고래", "🐋", 1, { t: "whale", c: 0x22262E, c2: 0xF4F5F2, s: 1.1, orca: 1 }],
      s_humpback: ["혹등고래", "🐋", 1, { t: "whale", c: 0x47566E, c2: 0xD9DEE6, s: 1.3, flippers: 1 }],
      s_bluewhale: ["대왕고래", "🐋", 2, { t: "whale", c: 0x4C6E9A, c2: 0xA9C0D9, s: 1.6 }],
      s_beluga: ["벨루가", "🐳", 0, { t: "whale", c: 0xEEF1F4, c2: 0xF8F9FA, melon: 1 }],
      s_narwhal: ["일각고래", "🦄", 1, { t: "whale", c: 0x9AA6B0, c2: 0xE6EAEE, tusk: 1 }],
      s_whaleshark: ["고래상어", "🦈", 2, { t: "shark", c: 0x3E5A7A, c2: 0xE6EEF4, s: 1.45, spots: 1 }],
      s_shark: ["백상아리", "🦈", 0, { t: "shark", c: 0x8A96A3, c2: 0xF4F5F2, s: 1.05 }],
      s_hammer: ["귀상어", "🦈", 1, { t: "shark", c: 0x7A8C99, c2: 0xE6EEF4, hammer: 1 }],
      s_manta: ["쥐가오리", "🪁", 0, { t: "manta", c: 0x2E3A4A, c2: 0xF0F2F4 }],
      s_octopus: ["문어", "🐙", 0, { t: "octopus", c: 0xD9604A }],
      s_squid: ["대왕오징어", "🦑", 1, { t: "squid", c: 0xE07A7A, s: 1.15 }],
      s_jelly: ["해파리", "🪼", 0, { t: "jelly", c: 0xC9A0F0 }],
      s_seahorse: ["해마", "🐉", 0, { t: "seahorse", c: 0xF2B632 }],
      s_starfish: ["불가사리", "⭐", 0, { t: "starfish", c: 0xF07A3A }],
      s_crab: ["꽃게", "🦀", 0, { t: "crab", c: 0xD9433B }],
      s_lobster: ["바닷가재", "🦞", 0, { t: "lobster", c: 0xC0392B }],
      s_hermit: ["소라게", "🐚", 0, { t: "hermit", c: 0xE07A4A, c2: 0xE9D7B0 }],
      s_urchin: ["성게", "🟣", 0, { t: "urchin", c: 0x4A2E6E }],
      s_clown: ["흰동가리", "🐠", 0, { t: "fish", c: 0xF27A1A, c2: 0xFFFFFF, stripes: 3, s: 0.8, anemone: 1 }],
      s_bluetang: ["블루탱", "🐟", 0, { t: "fish", c: 0x2F6FD9, c2: 0x1B2A55, tail: 0xF2D23A, tall: 1.3, s: 0.85 }],
      s_marlin: ["청새치", "🐟", 1, { t: "fish", c: 0x2E4E8C, c2: 0xDDE6F0, s: 1.2, bill: 1, sail: 1, long: 1.5, belly: 1 }],
      s_puffer: ["복어", "🐡", 0, { t: "puffer", c: 0xE8C66A, c2: 0xF4F0DA }],
      s_angler: ["아귀", "🏮", 1, { t: "angler", c: 0x4A4A5E }],
      s_sunfish: ["개복치", "🌕", 1, { t: "sunfish", c: 0x9AA8B8, c2: 0xDDE4EA }],
      s_moray: ["곰치", "🐍", 0, { t: "eel", c: 0x8A9A3A, c2: 0xE8E07A }],
      s_nautilus: ["앵무조개", "🐚", 1, { t: "nautilus", c: 0xF0E6D2, c2: 0xB0603A }],
      s_seal: ["물범", "🦭", 0, { t: "seal", c: 0x9AA3AC, c2: 0x6E7780 }],
      s_otter: ["해달", "🦦", 0, { t: "otter", c: 0x7A5A3E, c2: 0xD9BC94 }],
      s_penguin: ["펭귄", "🐧", 0, { t: "penguin", c: 0x22262E }],
    },
    mon: {
      m_flamefox: ["화르릉", "🔥", 0, { t: "quad", c: 0xF0803A, c2: 0xFFE2B0, ears: "cat", tail: "flame" }],
      m_lavamole: ["용암두더지", "🌋", 0, { t: "biped", c: 0x6E4A3E, c2: 0xF0A06A, ears: "round", extra: "lava" }],
      m_emberchick: ["숯불병아리", "🐣", 0, { t: "biped", c: 0xF2C640, c2: 0xFFE9A0, ears: "flame", beak: 1, s: 0.85 }],
      m_droplet: ["퐁당이", "💧", 0, { t: "float", c: 0x5BB8F0, c2: 0xDDF2FF, ears: "fin", extra: "drop" }],
      m_snail: ["소라달팽", "🐌", 0, { t: "snail", c: 0xA9D2E8, c2: 0xF0B07A }],
      m_otterpup: ["물보라수달", "🌊", 0, { t: "biped", c: 0x6A8FB0, c2: 0xE0EEF6, ears: "round", tail: "fish" }],
      m_sproutbun: ["새싹토끼", "🌱", 0, { t: "biped", c: 0xB8E08A, c2: 0xFFFFFF, ears: "rabbit", extra: "sprout" }],
      m_mossturtle: ["이끼거북", "🍄", 0, { t: "quad", c: 0x8AB06A, c2: 0x6A8A4A, extra: "garden" }],
      m_petalfly: ["꽃잎나비", "🌸", 0, { t: "float", c: 0xF6A6C8, c2: 0xFFE07A, wings: "petal", s: 0.85 }],
      m_zaphog: ["찌릿고슴", "⚡", 0, { t: "quad", c: 0xF2D23A, c2: 0x3A3A4A, ears: "round", extra: "boltspikes", s: 0.85 }],
      m_boltsheep: ["번개양", "🐑", 0, { t: "quad", c: 0xF4F4F0, c2: 0x3A3A4A, extra: "wool", tail: "bolt" }],
      m_glowbug: ["반딧불이", "✨", 0, { t: "float", c: 0x5A6A3A, c2: 0xE8FF6A, wings: "bug", extra: "glow", s: 0.8 }],
      m_snowpeng: ["눈꽃펭", "❄️", 0, { t: "biped", c: 0x3A5A8A, c2: 0xFFFFFF, beak: 1, extra: "snowflake" }],
      m_frostfox: ["서리여우", "🧊", 1, { t: "quad", c: 0xBFE6F6, c2: 0xFFFFFF, ears: "cat", tail: "crystal" }],
      m_icedeer: ["고드름사슴", "🦌", 1, { t: "quad", c: 0xA9C6E0, c2: 0xFFFFFF, ears: "round", extra: "antlers", legs: 1 }],
      m_pebble: ["돌돌이", "🪨", 0, { t: "biped", c: 0x9A9A8E, c2: 0x7A7A70, extra: "rock" }],
      m_crystal: ["수정고슴", "💎", 1, { t: "quad", c: 0x8A6AB0, c2: 0xD8B8FF, ears: "round", extra: "crystals" }],
      m_cloudbird: ["솜구름새", "☁️", 0, { t: "float", c: 0xFFFFFF, c2: 0x7AC0F0, wings: "feather", beak: 1, extra: "cloud" }],
      m_starbun: ["별빛토끼", "🌟", 1, { t: "biped", c: 0x3A3A7A, c2: 0xF2D23A, ears: "rabbit", extra: "stars" }],
      m_dreamy: ["꿈뭉치", "💤", 0, { t: "float", c: 0xF6B8D8, c2: 0xFFFFFF, extra: "sleepy", ears: "round" }],
      m_fairy: ["반짝요정", "🧚", 1, { t: "float", c: 0xE0F0FF, c2: 0xF6A6E8, wings: "bug", extra: "halo", s: 0.85 }],
      m_ghost: ["둥실유령", "👻", 0, { t: "ghost", c: 0xC9C2F0 }],
      m_shadowcat: ["그림자냥", "🐈‍⬛", 0, { t: "quad", c: 0x3A3048, c2: 0xB070F0, ears: "cat", tail: "long" }],
      m_gearbot: ["톱니로봇", "🤖", 0, { t: "robot", c: 0xA9B4C0, c2: 0xF2B632 }],
      m_mushroom: ["버섯돌이", "🍄", 0, { t: "biped", c: 0xF4E6D0, c2: 0xD9433B, extra: "mushroom" }],
      m_cactus: ["선인장군", "🌵", 0, { t: "biped", c: 0x5AA05A, c2: 0xF6A6C8, extra: "cactus" }],
      m_bubblefish: ["방울물고기", "🫧", 0, { t: "float", c: 0xF09A3A, c2: 0xFFFFFF, tail: "fish", ears: "fin", extra: "bubbles", s: 0.85 }],
      m_thundertiger: ["번개호랑", "🐯", 1, { t: "quad", c: 0xF2C83A, c2: 0x2E2E3A, ears: "round", tail: "bolt", extra: "stripes" }],
      m_rainbowdragon: ["무지개용", "🐉", 2, { t: "dragon", c: 0x7AC8F0, c2: 0xF2D23A, s: 1.3 }],
      m_sunlion: ["해님사자", "☀️", 2, { t: "quad", c: 0xF2B632, c2: 0xF07A1A, ears: "round", extra: "mane", tail: "fluff", s: 1.15 }],
      m_moonwhale: ["달빛고래", "🌙", 2, { t: "skywhale", c: 0x3A4A8A, c2: 0xE8E0FF, s: 1.3 }],
    },
    room: {
      f_bed: ["침대", "🛏️", 0, { t: "bed", c: 0xA8754A, c2: 0x6FA8DC }],
      f_bunk: ["2층 침대", "🛏️", 0, { t: "bed", bunk: 1, c: 0x8A6A4A, c2: 0xF2A65A }],
      f_canopy: ["캐노피 침대", "👑", 2, { t: "bed", canopy: 1, c: 0xF4F0E8, c2: 0xF6A6C8 }],
      f_desk: ["책상", "📝", 0, { t: "desk", c: 0xC9A06A }],
      f_computer: ["컴퓨터 책상", "💻", 0, { t: "desk", pc: 1, c: 0x6A7480 }],
      f_chair: ["나무 의자", "🪑", 0, { t: "chair", c: 0xB07A4A }],
      f_rocking: ["흔들의자", "🪑", 0, { t: "chair", kind: "rocking", c: 0x9A6A3A, c2: 0xD9733A }],
      f_gaming: ["게이밍 의자", "🎮", 1, { t: "chair", kind: "gaming", c: 0x26262E, c2: 0xE5484D }],
      f_massage: ["안마 의자", "💆", 1, { t: "chair", kind: "massage", c: 0x5A4A3A, c2: 0xC9B8A0 }],
      f_throne: ["황금 왕좌", "👑", 2, { t: "chair", kind: "throne", c: 0xF2B632, c2: 0xC0392B }],
      f_sofa: ["소파", "🛋️", 0, { t: "sofa", c: 0x5B8DB8, c2: 0xF2D23A }],
      f_beanbag: ["빈백", "🟠", 0, { t: "beanbag", c: 0xF29A3A }],
      f_shelf: ["책장", "📚", 0, { t: "shelf", c: 0xA87A4A }],
      f_wardrobe: ["옷장", "🚪", 0, { t: "wardrobe", c: 0xE8DCC8 }],
      f_lamp: ["스탠드 조명", "💡", 0, { t: "lamp", c: 0xF2D23A }],
      f_tv: ["텔레비전", "📺", 0, { t: "tv", c: 0x2E3A46 }],
      f_console: ["게임기", "🎮", 0, { t: "tv", game: 1, c: 0x2E3A46 }],
      f_piano: ["피아노", "🎹", 1, { t: "piano", c: 0x1E1E26 }],
      f_guitar: ["기타", "🎸", 0, { t: "guitar", c: 0xD98A3A }],
      f_drums: ["드럼 세트", "🥁", 1, { t: "drums", c: 0xD9534F }],
      f_plant: ["화분", "🪴", 0, { t: "plant", c: 0xD9733A }],
      f_clock: ["괘종시계", "🕰️", 0, { t: "clock", c: 0x7A4B2E }],
      f_mirror: ["전신 거울", "🪞", 0, { t: "mirror", c: 0xE8C88A }],
      f_bear: ["곰 인형", "🧸", 0, { t: "bear", c: 0xC98A5A }],
      f_tank: ["어항", "🐟", 0, { t: "tank" }],
      f_fridge: ["미니 냉장고", "🧊", 0, { t: "fridge", c: 0xF4F5F2 }],
      f_fan: ["선풍기", "🌀", 0, { t: "fan", c: 0x6FB8EA }],
      f_globe: ["지구본", "🌍", 0, { t: "globe" }],
      f_telescope: ["망원경", "🔭", 1, { t: "telescope", c: 0x2448D8 }],
      f_arcade: ["오락기", "🕹️", 1, { t: "arcade", c: 0x7A4FD1 }],
      f_chest: ["보물 상자", "💰", 2, { t: "chest", c: 0x8A5A3B }],
    },
    car: {
      v_sedan: ["승용차", "🚗", 0, { t: "car", c: 0x4A9AE8 }],
      v_taxi: ["택시", "🚕", 0, { t: "car", c: 0xF2C23A, top: "taxi" }],
      v_police: ["경찰차", "🚓", 0, { t: "car", c: 0xF4F5F2, top: "police" }],
      v_suv: ["SUV", "🚙", 0, { t: "car", body: "suv", c: 0x3E7A4A }],
      v_sport: ["스포츠카", "🏎️", 1, { t: "car", body: "sport", c: 0xE5484D }],
      v_super: ["황금 슈퍼카", "🏎️", 2, { t: "car", body: "sport", c: 0xF2B632, wing: 1, s: 1.1 }],
      v_monster: ["몬스터 트럭", "🛻", 2, { t: "car", body: "suv", c: 0x7A4FD1, big: 1 }],
      v_ambulance: ["구급차", "🚑", 0, { t: "van", c: 0xF4F5F2, kind: "ambulance" }],
      v_camper: ["캠핑카", "🚐", 0, { t: "van", c: 0xE8DCC8, c2: 0x3E9E57, kind: "camper" }],
      v_bus: ["버스", "🚌", 0, { t: "bus", c: 0x3DAA6D }],
      v_schoolbus: ["통학 버스", "🚌", 0, { t: "bus", c: 0xF2C23A, school: 1 }],
      v_double: ["2층 버스", "🚌", 1, { t: "bus", c: 0xD9534F, double: 1 }],
      v_truck: ["트럭", "🚚", 0, { t: "truck", c: 0x2448D8, bed: "box" }],
      v_fire: ["소방차", "🚒", 0, { t: "truck", c: 0xD9302F, bed: "ladder" }],
      v_dump: ["덤프트럭", "🚛", 0, { t: "truck", c: 0xF2A93A, bed: "dump" }],
      v_mixer: ["레미콘", "🚛", 0, { t: "truck", c: 0xE5484D, bed: "mixer" }],
      v_crane: ["크레인 트럭", "🏗️", 1, { t: "truck", c: 0xF2C23A, bed: "crane" }],
      v_excavator: ["굴착기", "🚜", 0, { t: "excavator", c: 0xF2B632 }],
      v_dozer: ["불도저", "🚜", 0, { t: "dozer", c: 0xF2A93A }],
      v_forklift: ["지게차", "📦", 0, { t: "forklift", c: 0xF29A3A }],
      v_tractor: ["트랙터", "🚜", 0, { t: "tractor", c: 0x3DAA6D }],
      v_moto: ["오토바이", "🏍️", 0, { t: "moto", c: 0x2E3A46, c2: 0xE5484D }],
      v_scooter: ["스쿠터", "🛵", 0, { t: "moto", scooter: 1, c: 0x6FC8E8, c2: 0xF4F5F2 }],
      v_bike: ["자전거", "🚲", 0, { t: "bike", c: 0xE5484D }],
      v_train: ["증기 기관차", "🚂", 0, { t: "train", c: 0x2E3A46, c2: 0xD9534F }],
      v_bullet: ["고속열차", "🚄", 1, { t: "train", bullet: 1, c: 0xF4F5F2, c2: 0x2448D8 }],
      v_plane: ["여객기", "✈️", 1, { t: "plane", c: 0xF4F5F2, c2: 0x2448D8 }],
      v_heli: ["헬리콥터", "🚁", 1, { t: "heli", c: 0xE5484D }],
      v_boat: ["모터보트", "🚤", 0, { t: "boat", c: 0xF4F5F2, c2: 0x2448D8 }],
      v_sub: ["잠수함", "🟡", 1, { t: "sub", c: 0xF2C23A }],
      v_shuttle: ["우주왕복선", "🚀", 2, { t: "shuttle" }],
    },
  };
  for (const [w, tbl] of Object.entries(CREATURES)) for (const [k, v] of Object.entries(tbl)) BUILDINGS[k] = [v[0], v[1], v[2], w, v[3]];

  /* ---------- creatures: 모양 한 줄(위 표의 넷째 칸)로 공룡·해양생물·몬스터를 만든다. 앞(+z)을 바라본다 ---------- */
  function buildCreature(key) {
    const [, , , world, sp] = BUILDINGS[key];
    const g = new THREE.Group();
    let P = g; // 지금 붙이는 곳 (머리 그룹 등)
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const put = (geo, c, x = 0, y = 0, z = 0, o) => { const m = new THREE.Mesh(geo, typeof c === "number" ? M(c, o) : c); m.position.set(x, y, z); P.add(m); return m; };
    const ell = (rx, ry, rz, c, x, y, z, o) => { const m = put(new THREE.SphereGeometry(1, 16, 12), c, x, y, z, o); m.scale.set(rx, ry, rz); return m; };
    const ball = (r, c, x, y, z, o) => ell(r, r, r, c, x, y, z, o);
    const box = (w, h, d, c, x, y, z, o) => put(new THREE.BoxGeometry(w, h, d), c, x, y, z, o);
    // p → q 로 이어지는 원기둥 (굵기 rp → rq, rq=0 이면 뿔)
    const limb = (p, q, rp, rq, c, o) => {
      const a = V(...p), b = V(...q), d = b.clone().sub(a);
      const m = put(new THREE.CylinderGeometry(Math.max(rq, 0.002), rp, d.length(), 8), c, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, o);
      m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return m;
    };
    const chain = (pts, r0, r1, c, o) => { for (let i = 0; i < pts.length - 1; i++) limb(pts[i], pts[i + 1], r0 + (r1 - r0) * (i / (pts.length - 1)), r0 + (r1 - r0) * ((i + 1) / (pts.length - 1)), c, o); };
    // 얇은 판(지느러미·날개·돛·볏). "yz": 옆에서 보이는 판(모양의 x → 앞뒤 z), "xz": 눕힌 판((a,b) → x=a, z=-b), "xy": 앞에서 보이는 판
    const fin = (pts, c, plane, x = 0, y = 0, z = 0, o) => {
      const sh = new THREE.Shape(); pts.forEach(([a, b], i) => (i ? sh.lineTo(a, b) : sh.moveTo(a, b)));
      const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.016, bevelEnabled: false }); geo.translate(0, 0, -0.008);
      const m = put(geo, c, x, y, z, Object.assign({ side: THREE.DoubleSide }, o));
      if (plane === "yz") m.rotation.y = -Math.PI / 2;
      if (plane === "xz") m.rotation.x = -Math.PI / 2;
      return m;
    };
    const arc = (r, a0, a1, n = 10, cx = 0, cy = 0) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * (i / n); return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
    // 눈: 좌우 한 쌍. fwd 1 = 정면을 봄, 0 = 옆을 봄
    const eyes = (x, y, z, r, fwd = 0.5, cute) => [-1, 1].forEach((k) => {
      ball(r, 0xFFFFFF, k * x, y, z);
      const d = V(k * Math.sqrt(1 - fwd * fwd), 0, fwd).normalize().multiplyScalar(r * 0.55);
      ball(r * (cute ? 0.72 : 0.58), 0x1B1B22, k * x + d.x, y + d.y, z + d.z);
      if (cute) ball(r * 0.22, 0xFFFFFF, k * x + d.x * 1.5 + k * r * 0.1, y + r * 0.3, z + d.z * 1.6);
    });
    const group = (x, y, z, s = 1) => { const h = new THREE.Group(); h.position.set(x, y, z); h.scale.setScalar(s); P.add(h); return h; };
    const inside = (h, fn) => { const prev = P; P = h; fn(); P = prev; };
    const WHITE = 0xF2EEE4, DARK = 0x1B1B22, PINK = 0xF6A0B0;
    const eggs = (x, z, n, c) => { put(new THREE.TorusGeometry(0.17, 0.05, 6, 14), 0xB89A5A, x, 0.04, z).rotation.x = Math.PI / 2; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; ell(0.045, 0.06, 0.045, c, x + Math.cos(a) * 0.07, 0.07, z + Math.sin(a) * 0.07); } };
    const rock = (x, y, z, r, c = 0x8D8B85) => { const m = put(new THREE.DodecahedronGeometry(r, 0), c, x, y, z); m.scale.y = 0.7; return m; };
    const D = {}; // 모양별 만드는 법

    /* --- 공룡 --- */
    D.thero = (sp) => {
      const c = sp.c, c2 = sp.c2, h = sp.hip || (sp.upright ? 0.48 : 0.42), bs = sp.body || 1, nk = sp.neck || (sp.upright ? 0.4 : 0.26);
      const body = ell(0.15 * bs, 0.16 * bs, 0.28 * bs, c, 0, h + 0.05, 0); if (sp.upright) body.rotation.x = -0.6;
      ell(0.11 * bs, 0.1 * bs, 0.21 * bs, c2, 0, h - 0.01, 0.04).rotation.x = sp.upright ? -0.6 : 0;
      [-1, 1].forEach((k) => {
        ell(0.065, 0.12, 0.09, c, k * 0.1 * bs, h - 0.02, -0.03);
        limb([k * 0.1 * bs, h - 0.1, -0.03], [k * 0.1 * bs, 0.05, 0.03], 0.045, 0.03, c);
        ell(0.05, 0.025, 0.08, c, k * 0.1 * bs, 0.025, 0.07);
      });
      limb([0, h + 0.06, -0.2 * bs], [0, h - 0.06, -0.72 * (sp.hip ? 0.8 : 1)], 0.12 * bs, 0, c);
      const hz = sp.upright ? 0.28 : 0.36 * bs + 0.04, hy = h + nk + 0.02;
      limb([0, h + 0.1, 0.16 * bs], [0, hy - 0.02, hz - 0.04], 0.085 * bs, 0.06 * Math.max(0.6, sp.head || 1), c);
      const hd = group(0, hy, hz, sp.head || 1);
      inside(hd, () => {
        const L = sp.snout ? 1.35 : 1;
        if (sp.dome) { ell(0.08, 0.07, 0.11, c, 0, 0, 0.05); ell(0.09, 0.085, 0.09, c2, 0, 0.06, 0.0); for (let i = 0; i < 7; i++) { const a = (i / 6) * Math.PI; limb([Math.cos(a) * 0.08, 0.03, -0.05 + Math.sin(a) * 0.02], [Math.cos(a) * 0.11, 0.05, -0.07], 0.012, 0, c2); } }
        else if (sp.beak) { ell(0.07, 0.075, 0.1, c, 0, 0, 0.03); limb([0, -0.01, 0.1], [0, -0.03, 0.2], 0.04, 0, c2); }
        else { ell(0.085, 0.085, 0.16 * L, c, 0, 0, 0.05); ell(0.07, 0.035, 0.13 * L, c2, 0, -0.05, 0.07); }
        if (sp.teeth) for (let i = 0; i < 5; i++) for (const k of [-1, 1]) limb([k * 0.05, -0.03, 0.06 + i * 0.03 * L], [k * 0.05, -0.065, 0.065 + i * 0.03 * L], 0.008, 0, WHITE);
        eyes(0.06, 0.035, sp.dome ? 0.09 : 0.04, 0.022, 0.3);
        if (sp.crest2) [-1, 1].forEach((k) => fin([[-0.06, 0], [-0.02, 0.1], [0.06, 0.06], [0.1, 0]], sp.crest2, "yz", k * 0.025, 0.06, 0.02));
        if (sp.crest) fin(arc(0.09, 0, Math.PI, 10, 0.02, 0), sp.crest, "yz", 0, 0.05, 0);
        if (sp.horns) [-1, 1].forEach((k) => limb([k * 0.05, 0.06, 0.0], [k * 0.09, 0.14, -0.02], 0.025, 0, c2));
        if (sp.brow) [-1, 1].forEach((k) => limb([k * 0.045, 0.06, 0.07], [k * 0.045, 0.1, 0.08], 0.02, 0, sp.brow));
        if (sp.feathers) fin([[-0.12, 0], [-0.02, 0.06], [0.04, 0]], sp.feathers, "yz", 0, 0.07, -0.02);
      });
      const al = sp.arms ?? 0.6;
      if (sp.claws) [-1, 1].forEach((k) => {
        limb([k * 0.12, h + 0.12, 0.16], [k * 0.17, h - 0.06, 0.3], 0.035, 0.025, c);
        for (let i = 0; i < 3; i++) limb([k * 0.17, h - 0.06, 0.3], [k * (0.15 + i * 0.02), h - 0.26, 0.38], 0.012, 0, WHITE);
        if (sp.feathers) fin([[0, 0], [-0.1, -0.16], [0.04, -0.12]], sp.feathers, "yz", k * 0.16, h + 0.08, 0.2);
      });
      else [-1, 1].forEach((k) => {
        limb([k * 0.1 * bs, h + 0.05, 0.18 * bs], [k * 0.13 * bs, h - 0.04 * al, (0.18 + 0.13 * al) * bs], 0.03, 0.018, c);
        if (sp.feathers) fin([[0, 0], [-0.12, -0.04], [-0.02, -0.06]], sp.feathers, "yz", k * 0.13 * bs, h, 0.26 * bs);
      });
      if (sp.feathers) fin([[0, 0], [-0.16, 0.05], [-0.18, -0.04], [-0.02, -0.03]], sp.feathers, "yz", 0, h - 0.04, -0.6);
      if (sp.sail) fin([[-0.24, 0], [-0.16, 0.2], [0, 0.3], [0.14, 0.22], [0.22, 0]], sp.sail, "yz", 0, h + 0.15, 0);
      if (sp.nest) eggs(0.32, 0.18, 4, 0xEEE4CC);
    };
    D.tiny = (sp) => [[0, 0, 0.1, 0], [-0.32, 0, -0.2, 0.6], [0.3, 0, -0.25, -0.5]].forEach(([x, , z, r]) => { const t = group(x, 0, z, 0.42); t.rotation.y = r; inside(t, () => D.thero({ ...sp, feathers: 0 })); });
    D.bird = (sp) => {
      limb([0, 0, 0], [0, 0.32, 0], 0.08, 0.07, 0x8A5A3B); limb([0, 0.3, 0], [0, 0.3, 0.25], 0.03, 0.025, 0x8A5A3B);
      const b = group(0, 0.32, 0, 0.55); b.rotation.x = -0.15;
      inside(b, () => {
        D.thero({ ...sp, hip: 0.3, neck: 0.22, body: 0.8, head: 0.75, beak: 1, teeth: 0, arms: 0.2 });
        [-1, 1].forEach((k) => { const w = fin([[0, 0], [0.42, 0.1], [0.5, -0.04], [0.3, -0.14], [0.05, -0.08]], sp.c, "xz", k * 0.08, 0.42, 0.06); w.scale.x = k; w.rotation.z = k * 0.4; });
        fin([[0, 0], [-0.3, 0.1], [-0.36, -0.02], [-0.3, -0.12]], sp.c2, "yz", 0, 0.32, -0.45);
      });
    };
    D.sauro = (sp) => {
      const c = sp.c, by = 0.42, fr = sp.front ? 0.12 : 0;
      ell(0.2, 0.18, 0.34, c, 0, by + fr / 2, 0).rotation.x = -fr; ell(0.15, 0.1, 0.27, sp.c2, 0, by - 0.08 + fr / 2, 0.02).rotation.x = -fr;
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([kx, kz]) => limb([kx * 0.12, by - 0.05 + (kz > 0 ? fr : 0), kz * 0.18], [kx * 0.12, 0, kz * 0.2], 0.065, 0.06, c));
      const s0 = [0, by + 0.08 + fr, 0.26], top = [0, by + 0.12 + fr + sp.neck, 0.28 + sp.neckZ];
      const mid = [0, s0[1] + (top[1] - s0[1]) * 0.6, s0[2] + (top[2] - s0[2]) * 0.4];
      limb(s0, mid, 0.1, 0.07, c); limb(mid, top, 0.07, 0.045, c);
      ell(0.06, 0.05, 0.1, c, 0, top[1] + 0.01, top[2] + 0.05); eyes(0.045, top[1] + 0.03, top[2] + 0.06, 0.016, 0.3);
      chain([[0, by + 0.02, -0.28], [0, by - 0.06, -0.28 - sp.tail * 0.45], [0, 0.18, -0.3 - sp.tail * 0.8], [0, 0.12, -0.3 - sp.tail]], 0.1, 0.01, c);
    };
    D.cera = (sp) => {
      const c = sp.c, by = 0.3;
      ell(0.2, 0.17, 0.3, c, 0, by, -0.02); ell(0.15, 0.1, 0.22, sp.c2, 0, by - 0.08, 0.02);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([kx, kz]) => limb([kx * 0.13, by - 0.05, kz * 0.17], [kx * 0.14, 0, kz * 0.18], 0.06, 0.055, c));
      if (sp.finTail) fin([[0, 0], [-0.1, 0.2], [-0.35, 0.12], [-0.38, 0]], c, "yz", 0, by, -0.26);
      limb([0, by, -0.26], [0, by - 0.1, -0.62], 0.1, 0, c);
      const hd = group(0, by + 0.05, 0.32);
      inside(hd, () => {
        ell(0.11, 0.1, 0.15, c, 0, 0, 0.04); limb([0, -0.02, 0.14], [0, -0.06, 0.24], 0.05, 0, sp.c2);
        const fr = put(new THREE.CylinderGeometry(sp.horns ? 0.22 : 0.17, sp.horns ? 0.22 : 0.17, 0.03, 20), sp.c2, 0, 0.1, -0.08); fr.rotation.x = Math.PI / 2 - 0.55;
        const rim = put(new THREE.TorusGeometry(sp.horns ? 0.22 : 0.17, 0.018, 6, 24), c, 0, 0.1, -0.08); rim.rotation.x = -0.55;
        eyes(0.085, 0.04, 0.09, 0.022, 0.35);
        if (sp.horns === 3) { [-1, 1].forEach((k) => limb([k * 0.06, 0.07, 0.07], [k * 0.08, 0.18, 0.28], 0.026, 0, WHITE)); limb([0, 0.02, 0.17], [0, 0.1, 0.23], 0.025, 0, WHITE); }
        if (sp.horns === 1) limb([0, 0.02, 0.15], [0, 0.17, 0.24], 0.035, 0, WHITE);
        for (let i = 0; i < (sp.spikes || 0); i++) { const a = Math.PI * (0.1 + 0.8 * (i / (sp.spikes - 1))); limb([Math.cos(a) * 0.2, 0.1 + Math.sin(a) * 0.2 * 0.85, -0.08 - Math.sin(a) * 0.1], [Math.cos(a) * 0.34, 0.1 + Math.sin(a) * 0.34 * 0.85, -0.16 - Math.sin(a) * 0.16], 0.025, 0, WHITE); }
      });
    };
    D.stego = (sp) => {
      const c = sp.c, by = 0.36, rz = 0.34, ry = 0.2;
      ell(0.18, ry, rz, c, 0, by, 0); ell(0.13, 0.11, 0.26, 0xD8D0A8, 0, by - 0.1, 0.02);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([kx, kz]) => limb([kx * 0.11, by - 0.05, kz * 0.18], [kx * 0.12, 0, kz * 0.2], 0.06, 0.05, c));
      limb([0, by - 0.02, 0.28], [0, 0.22, 0.42], 0.07, 0.05, c); ell(0.05, 0.045, 0.09, c, 0, 0.21, 0.47); eyes(0.04, 0.23, 0.5, 0.014, 0.3);
      for (let i = 0; i < 7; i++) {
        const t = i / 6, z = 0.24 - t * 0.5, y = by + ry * Math.sqrt(Math.max(0, 1 - (z / rz) ** 2)) - 0.02, s = 0.07 + 0.06 * Math.sin(Math.PI * Math.min(1, t * 1.1));
        if (sp.spiky && t > 0.45) [-1, 1].forEach((k) => limb([k * 0.04, y, z], [k * 0.12, y + 0.14, z - 0.03], 0.025, 0, sp.c2));
        else fin([[-s * 0.8, 0], [0, s * 1.6], [s * 0.8, 0], [0, -0.02]], sp.c2, "yz", (i % 2 ? 1 : -1) * 0.03, y, z);
      }
      limb([0, by, -0.3], [0, by - 0.12, -0.7], 0.09, 0.02, c);
      [-1, 1].forEach((k) => [-0.6, -0.68].forEach((z) => limb([0, by - 0.1, z], [k * 0.13, by - 0.0, z - 0.06], 0.016, 0, WHITE)));
    };
    D.ankylo = (sp) => {
      const c = sp.c, by = 0.24;
      ell(0.25, 0.14, 0.3, c, 0, by, 0);
      for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
        const x = i * 0.09, z = j * 0.11, q = 1 - (x / 0.25) ** 2 - (z / 0.3) ** 2; if (q < 0.15) continue;
        const y = by + 0.14 * Math.sqrt(q); limb([x, y - 0.01, z], [x * 1.1, y + 0.05, z], 0.03, 0, sp.c2);
      }
      [-1, 1].forEach((k) => [-0.15, 0, 0.15].forEach((z) => limb([k * 0.23, by, z], [k * 0.33, by + 0.02, z], 0.025, 0, sp.c2)));
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([kx, kz]) => limb([kx * 0.15, by - 0.06, kz * 0.17], [kx * 0.16, 0, kz * 0.18], 0.05, 0.045, c));
      ell(0.1, 0.07, 0.1, c, 0, by - 0.02, 0.33); eyes(0.07, by + 0.0, 0.38, 0.017, 0.35); [-1, 1].forEach((k) => limb([k * 0.08, by + 0.02, 0.3], [k * 0.13, by + 0.05, 0.26], 0.02, 0, sp.c2));
      limb([0, by, -0.28], [0, by - 0.08, -0.66], 0.07, 0.035, c); ell(0.09, 0.06, 0.08, sp.c2, 0, by - 0.08, -0.7);
    };
    D.hadro = (sp) => {
      const c = sp.c, by = 0.45;
      ell(0.15, 0.17, 0.28, c, 0, by, 0).rotation.x = -0.25; ell(0.11, 0.1, 0.2, 0xE4DDBA, 0, by - 0.06, 0.05).rotation.x = -0.25;
      [-1, 1].forEach((k) => {
        ell(0.065, 0.13, 0.1, c, k * 0.1, by - 0.04, -0.04); limb([k * 0.1, by - 0.12, -0.04], [k * 0.1, 0.05, 0.02], 0.045, 0.03, c); ell(0.05, 0.025, 0.08, c, k * 0.1, 0.025, 0.06);
        limb([k * 0.08, by + 0.0, 0.2], [k * 0.1, 0.03, 0.28], 0.03, 0.025, c);
        if (sp.thumb) limb([k * 0.1, 0.08, 0.28], [k * 0.12, 0.15, 0.33], 0.012, 0, WHITE);
      });
      limb([0, by + 0.04, -0.22], [0, by - 0.1, -0.75], 0.11, 0, c);
      limb([0, by + 0.08, 0.2], [0, by + 0.3, 0.33], 0.08, 0.06, c);
      const hd = group(0, by + 0.33, 0.38);
      inside(hd, () => {
        ell(0.07, 0.07, 0.12, c, 0, 0, 0.02); ell(0.06, 0.025, 0.07, 0xD8C8A0, 0, -0.03, 0.14); eyes(0.055, 0.025, 0.04, 0.018, 0.3);
        if (sp.crest === "tube") limb([0, 0.04, -0.02], [0, 0.14, -0.28], 0.032, 0.026, sp.c2);
        if (sp.crest === "helmet") fin(arc(0.08, 0, Math.PI, 10), sp.c2, "yz", 0, 0.04, 0.0);
        if (sp.crest === "hatchet") fin([[0.02, 0], [0.04, 0.15], [-0.1, 0.16], [-0.12, 0.08], [-0.04, 0.03]], sp.c2, "yz", 0, 0.04, 0);
      });
      if (sp.nest) eggs(0.34, 0.22, 5, 0xD9E8C8);
    };
    D.ptero = (sp) => {
      rock(0, 0.12, 0, 0.24);
      const b = group(0, 0.32, 0);
      inside(b, () => {
        ell(0.07, 0.07, 0.14, sp.c, 0, 0.06, 0); [-1, 1].forEach((k) => limb([k * 0.04, 0.0, -0.04], [k * 0.05, -0.12, -0.02], 0.015, 0.01, sp.c));
        [-1, 1].forEach((k) => { const w = fin([[0, 0.08], [0.55, 0.02], [0.62, -0.02], [0.2, -0.1], [0, -0.1]], sp.c, "xz", k * 0.05, 0.1, 0.02, { transparent: true, opacity: 0.92 }); w.scale.x = k; w.rotation.z = k * 0.25; });
        limb([0, 0.08, 0.1], [0, 0.18, 0.16], 0.04, 0.03, sp.c);
        ell(0.04, 0.045, 0.06, sp.c, 0, 0.2, 0.18); limb([0, 0.19, 0.22], [0, 0.17, 0.42], 0.025, 0, 0xE8D9A8); limb([0, 0.22, 0.15], [0, 0.29, -0.02], 0.025, 0, sp.c2);
        eyes(0.03, 0.22, 0.2, 0.013, 0.3);
      });
    };
    D.marine = (sp) => {
      put(new THREE.CylinderGeometry(0.52, 0.52, 0.03, 28), 0x4FA8D8, 0, 0.035, 0, { metalness: 0.2, roughness: 0.25 });
      for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; rock(Math.cos(a) * 0.52, 0.04, Math.sin(a) * 0.52, 0.07); }
      if (sp.kind === "mosa") {
        ell(0.11, 0.07, 0.36, sp.c, 0, 0.06, -0.05); ell(0.08, 0.04, 0.3, sp.c2, 0, 0.03, -0.03);
        const hd = group(0, 0.16, 0.36); hd.rotation.x = -0.35;
        inside(hd, () => { ell(0.075, 0.055, 0.17, sp.c, 0, 0.02, 0); ell(0.06, 0.025, 0.15, sp.c2, 0, -0.035, 0.02); for (let i = 0; i < 6; i++) for (const k of [-1, 1]) limb([k * 0.045, -0.01, -0.02 + i * 0.03], [k * 0.045, -0.04, -0.01 + i * 0.03], 0.007, 0, WHITE); eyes(0.05, 0.05, 0.02, 0.016, 0.3); });
        fin([[0, 0], [-0.12, 0.14], [-0.08, 0], [-0.12, -0.08]], sp.c, "yz", 0, 0.08, -0.38);
        [-1, 1].forEach((k) => { const f = fin([[0, 0], [0.16, -0.06], [0.04, -0.08]], sp.c, "xz", k * 0.09, 0.06, 0.1); f.scale.x = k; });
      } else {
        ell(0.17, 0.08, 0.24, sp.c, 0, 0.06, -0.05); ell(0.13, 0.04, 0.2, sp.c2, 0, 0.03, -0.04);
        chain([[0, 0.1, 0.15], [0, 0.4, 0.3], [0, 0.66, 0.28], [0, 0.74, 0.34]], 0.06, 0.035, sp.c);
        ell(0.05, 0.045, 0.09, sp.c, 0, 0.76, 0.4); eyes(0.04, 0.78, 0.42, 0.014, 0.3);
        [[-1, 0.12], [1, 0.12], [-1, -0.18], [1, -0.18]].forEach(([k, z]) => { const f = fin([[0, 0], [0.22, -0.05], [0.04, -0.08]], sp.c, "xz", k * 0.13, 0.06, z); f.scale.x = k; });
        limb([0, 0.06, -0.26], [0, 0.04, -0.5], 0.05, 0, sp.c);
      }
    };

    /* --- 해양생물 (물속에 떠 있다) --- */
    const SY = 0.45; // 헤엄치는 높이
    D.fish = (sp) => {
      const L = 0.26 * (sp.long || 1), H = 0.14 * (sp.tall || 1), Wd = 0.075, c = sp.c, y = SY;
      if (sp.anemone) { put(new THREE.CylinderGeometry(0.16, 0.2, 0.08, 14), 0xB0508A, 0, 0.04, 0); for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 0.04 + (i % 4) * 0.035; limb([Math.cos(a) * r, 0.07, Math.sin(a) * r], [Math.cos(a) * r * 1.6, 0.26 + (i % 3) * 0.04, Math.sin(a) * r * 1.6], 0.018, 0.01, 0xF27AB8); } }
      ell(Wd, H, L, c, 0, y, 0);
      if (sp.belly) ell(Wd * 0.95, H * 0.6, L * 0.9, sp.c2, 0, y - H * 0.4, 0.01);
      for (let i = 0; i < (sp.stripes || 0); i++) { const z = L * (0.62 - i * 0.55), k = Math.sqrt(Math.max(0.05, 1 - (z / L) ** 2)); ell(Wd * k + 0.006, H * k + 0.006, 0.028, sp.c2, 0, y, z); }
      if (sp.c2 && !sp.stripes && !sp.belly) ell(Wd * 0.8, H * 0.5, L * 0.55, sp.c2, 0, y + H * 0.15, -L * 0.15);
      fin([[0, 0], [-0.13, 0.11], [-0.09, 0], [-0.13, -0.11]], sp.tail || c, "yz", 0, y, -L + 0.03);
      fin(sp.sail ? [[0.1, 0], [0.02, 0.22], [-0.16, 0.12], [-0.22, 0]] : [[0.08, 0], [-0.03, 0.09], [-0.12, 0]], c, "yz", 0, y + H * 0.8, 0);
      fin([[0.04, 0], [-0.04, -0.07], [-0.1, 0]], c, "yz", 0, y - H * 0.85, -L * 0.3);
      [-1, 1].forEach((k) => { const f = fin([[0, 0], [0.09, -0.05], [0.02, -0.07]], sp.tail || c, "xz", k * Wd * 0.9, y - H * 0.3, L * 0.3); f.scale.x = k; f.rotation.z = k * 0.4; });
      eyes(Wd * 0.75, y + H * 0.25, L * 0.62, 0.024, 0.2);
      if (sp.bill) limb([0, y + 0.01, L * 0.9], [0, y + 0.02, L + 0.24], 0.022, 0, c);
    };
    D.whale = (sp) => {
      const c = sp.c, y = SY;
      ell(0.13, 0.12, 0.38, c, 0, y, 0); ell(0.11, 0.08, 0.32, sp.c2, 0, y - 0.05, 0.04);
      if (sp.orca) { [-1, 1].forEach((k) => ell(0.03, 0.025, 0.06, WHITE, k * 0.105, y + 0.04, 0.2)); ell(0.11, 0.05, 0.12, 0xB9C0C7, 0, y + 0.08, -0.1); }
      if (sp.melon) ell(0.11, 0.1, 0.1, c, 0, y + 0.04, 0.3);
      limb([0, y, -0.26], [0, y + 0.02, -0.42], 0.08, 0.03, c);
      fin([[0, 0], [0.18, 0.12], [0.08, 0.07], [0, 0.1], [-0.08, 0.07], [-0.18, 0.12]], c, "xz", 0, y + 0.02, -0.4);
      if (!sp.melon && !sp.tusk) fin(sp.orca ? [[0.06, 0], [-0.04, 0.24], [-0.08, 0]] : [[0.05, 0], [-0.04, 0.07], [-0.07, 0]], c, "yz", 0, y + 0.1, -0.12);
      const fl = sp.flippers ? 0.32 : 0.14;
      [-1, 1].forEach((k) => { const f = fin([[0, 0], [fl, -0.08], [fl * 0.85, -0.12], [0.02, -0.07]], sp.flippers ? sp.c2 : c, "xz", k * 0.11, y - 0.05, 0.14); f.scale.x = k; f.rotation.z = k * -0.35; });
      if (sp.beak) limb([0, y - 0.02, 0.34], [0, y - 0.03, 0.48], 0.045, 0.03, c);
      if (sp.tusk) chain([[0.0, y + 0.01, 0.36], [0.0, y + 0.04, 0.62], [0.0, y + 0.07, 0.9]], 0.018, 0.004, 0xF0EAD6);
      eyes(0.11, y + 0.0, 0.26, 0.018, 0.2);
    };
    D.shark = (sp) => {
      const c = sp.c, y = SY;
      ell(0.1, 0.11, 0.38, c, 0, y, 0); ell(0.08, 0.06, 0.32, sp.c2, 0, y - 0.05, 0.03);
      fin([[0.08, 0], [-0.04, 0.2], [-0.1, 0]], c, "yz", 0, y + 0.09, 0);
      fin([[0, 0], [-0.1, 0.22], [-0.08, 0.02], [-0.06, -0.1]], c, "yz", 0, y, -0.36);
      [-1, 1].forEach((k) => { const f = fin([[0, 0], [0.18, -0.12], [0.04, -0.1]], c, "xz", k * 0.08, y - 0.05, 0.1); f.scale.x = k; f.rotation.z = k * -0.3; });
      if (sp.hammer) { box(0.36, 0.035, 0.08, c, 0, y + 0.01, 0.36); [-1, 1].forEach((k) => ball(0.02, DARK, k * 0.18, y + 0.02, 0.37)); }
      else eyes(0.08, y + 0.03, 0.26, 0.016, 0.2);
      for (let i = 0; i < 4; i++) [-1, 1].forEach((k) => box(0.005, 0.05, 0.008, 0x2E3A46, k * 0.095, y, 0.16 - i * 0.025));
      if (sp.spots) for (let i = 0; i < 26; i++) { const z = -0.3 + (i % 9) * 0.07, a = 0.3 + Math.floor(i / 9) * 0.45, k = Math.sqrt(Math.max(0, 1 - (z / 0.38) ** 2)); [-1, 1].forEach((s) => ball(0.012, WHITE, s * Math.sin(a) * 0.1 * k, y + Math.cos(a) * 0.11 * k, z)); }
    };
    D.manta = (sp) => {
      const y = SY + 0.05;
      fin([[0, -0.22], [0.42, 0.02], [0.1, 0.06], [0, 0.18], [-0.1, 0.06], [-0.42, 0.02]], sp.c, "xz", 0, y, 0);
      ell(0.12, 0.04, 0.2, sp.c, 0, y, 0.02); ell(0.1, 0.02, 0.16, sp.c2, 0, y - 0.025, 0.02);
      [-1, 1].forEach((k) => limb([k * 0.06, y, 0.2], [k * 0.07, y - 0.02, 0.3], 0.02, 0.01, sp.c));
      limb([0, y, -0.16], [0, y - 0.02, -0.55], 0.012, 0, sp.c); eyes(0.1, y + 0.02, 0.18, 0.014, 0.3);
    };
    D.turtle = (sp) => {
      const y = SY;
      ell(0.22, 0.09, 0.26, sp.c2, 0, y + 0.02, 0); ell(0.2, 0.05, 0.24, 0xE8DCA8, 0, y - 0.03, 0);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) ell(0.055, 0.02, 0.06, 0x7A5A34, i * 0.1, y + 0.08 - (Math.abs(i) + Math.abs(j)) * 0.018, j * 0.12);
      [[-1, 0.12, 0.3], [1, 0.12, 0.3], [-1, -0.16, 0.16], [1, -0.16, 0.16]].forEach(([k, z, l]) => { const f = fin([[0, 0], [l, -0.06], [l * 0.8, -0.1], [0, -0.06]], sp.c, "xz", k * 0.16, y - 0.01, z); f.scale.x = k; });
      ell(0.065, 0.055, 0.09, sp.c, 0, y + 0.01, 0.31); eyes(0.05, y + 0.03, 0.35, 0.014, 0.4);
    };
    D.octopus = (sp) => {
      ell(0.15, 0.17, 0.15, sp.c, 0, 0.46, -0.02); eyes(0.07, 0.42, 0.11, 0.035, 0.7);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, cx = Math.cos(a), cz = Math.sin(a); chain([[cx * 0.08, 0.36, cz * 0.08], [cx * 0.2, 0.22, cz * 0.2], [cx * 0.3, 0.07, cz * 0.3], [cx * 0.38, 0.12, cz * 0.38]], 0.05, 0.012, sp.c); }
      for (let i = 0; i < 5; i++) ball(0.02, 0xF6C0B0, -0.08 + i * 0.04, 0.55, 0.11);
    };
    D.squid = (sp) => {
      const c = sp.c, b = group(0, 0.42, 0); b.rotation.x = -1.2;
      inside(b, () => {
        limb([0, 0, 0], [0, 0.55, 0], 0.11, 0.01, c); fin([[0, 0], [0.16, 0.04], [0, 0.16]], c, "xy", 0.05, 0.38, 0); fin([[0, 0], [-0.16, 0.04], [0, 0.16]], c, "xy", -0.05, 0.38, 0);
        eyes(0.09, 0.02, 0.0, 0.035, 0.0);
        for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; limb([Math.cos(a) * 0.05, -0.04, Math.sin(a) * 0.05], [Math.cos(a) * 0.1, -0.26, Math.sin(a) * 0.1], 0.025, 0.006, c); }
        [-1, 1].forEach((k) => chain([[k * 0.04, -0.04, 0], [k * 0.06, -0.3, 0], [k * 0.1, -0.5, 0]], 0.014, 0.03, c));
      });
    };
    D.jelly = (sp) => {
      const y = 0.62, o = { transparent: true, opacity: 0.6, emissive: sp.c, emissiveIntensity: 0.35 };
      put(new THREE.SphereGeometry(0.2, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), sp.c, 0, y, 0, o).scale.y = 0.75;
      ell(0.1, 0.06, 0.1, 0xF6E0FF, 0, y + 0.04, 0, { emissive: 0xE0B0FF, emissiveIntensity: 0.6 });
      for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, r = 0.16; chain([[Math.cos(a) * r, y, Math.sin(a) * r], [Math.cos(a) * r * 1.1, y - 0.2, Math.sin(a) * r * 1.1], [Math.cos(a) * r * 0.9, y - 0.42, Math.sin(a) * r * 0.9]], 0.008, 0.004, sp.c, o); }
      for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.4; ell(0.025, 0.14, 0.04, 0xE8C8FF, Math.cos(a) * 0.04, y - 0.14, Math.sin(a) * 0.04, o); }
      g.userData.spin = [0, 0.3, 0];
    };
    D.seahorse = (sp) => {
      const c = sp.c;
      chain([[0.25, 0, -0.1], [0.24, 0.3, -0.12], [0.27, 0.6, -0.08]], 0.025, 0.012, 0x3E9E57); chain([[-0.25, 0, -0.15], [-0.22, 0.4, -0.16]], 0.025, 0.012, 0x3E9E57);
      [[0, 0.66, 0.0, 0.065], [0, 0.57, 0.02, 0.075], [0, 0.48, 0.04, 0.078], [0, 0.39, 0.04, 0.07], [0, 0.31, 0.02, 0.06], [0, 0.25, -0.02, 0.05], [0, 0.2, -0.06, 0.042], [0, 0.17, -0.11, 0.035], [0, 0.19, -0.15, 0.03], [0, 0.24, -0.16, 0.025], [0, 0.27, -0.13, 0.02]].forEach(([x, y, z, r], i) => ell(r * 0.85, r, r, i % 2 ? c : 0xE8A020, x, y, z));
      ell(0.05, 0.055, 0.07, c, 0, 0.74, 0.03); limb([0, 0.73, 0.08], [0, 0.71, 0.2], 0.026, 0.02, c); limb([0, 0.78, 0.0], [0, 0.84, -0.03], 0.02, 0, 0xE8A020);
      fin([[0.04, 0], [-0.02, 0.07], [-0.08, 0]], 0xFFE07A, "yz", 0, 0.45, -0.04).rotation.z = -1.4;
      eyes(0.04, 0.76, 0.05, 0.015, 0.2);
    };
    D.starfish = (sp) => {
      rock(0, 0.06, 0, 0.2, 0xB9A98A);
      const s = group(0, 0.16, 0); s.rotation.x = -0.25;
      inside(s, () => { ball(0.08, sp.c, 0, 0, 0).scale.y = 0.4; for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + Math.PI / 2; ell(0.16, 0.035, 0.055, sp.c, Math.cos(a) * 0.13, 0, Math.sin(a) * 0.13).rotation.y = -a; for (let j = 1; j < 4; j++) ball(0.012, 0xFFE0B0, Math.cos(a) * 0.07 * j, 0.03, Math.sin(a) * 0.07 * j); } });
    };
    D.crab = (sp) => {
      const c = sp.c, y = 0.16;
      ell(0.18, 0.08, 0.13, c, 0, y, 0);
      [-1, 1].forEach((k) => {
        for (let i = 0; i < 3; i++) { const z = -0.08 + i * 0.07; limb([k * 0.15, y, z], [k * 0.27, y + 0.05, z - 0.02], 0.022, 0.018, c); limb([k * 0.27, y + 0.05, z - 0.02], [k * 0.33, 0, z - 0.04], 0.018, 0.006, c); }
        limb([k * 0.12, y, 0.08], [k * 0.2, y + 0.06, 0.22], 0.025, 0.02, c); ell(0.065, 0.05, 0.075, c, k * 0.22, y + 0.08, 0.28); limb([k * 0.2, y + 0.06, 0.32], [k * 0.19, y + 0.03, 0.4], 0.025, 0, c);
        limb([k * 0.05, y + 0.05, 0.1], [k * 0.06, y + 0.15, 0.12], 0.01, 0.01, c); ball(0.025, DARK, k * 0.06, y + 0.17, 0.12);
      });
    };
    D.lobster = (sp) => {
      const c = sp.c, y = 0.12;
      ell(0.08, 0.07, 0.14, c, 0, y, 0.12);
      for (let i = 0; i < 5; i++) ell(0.07 - i * 0.008, 0.05 - i * 0.004, 0.05, c, 0, y - i * 0.004, -0.04 - i * 0.075);
      [-1, 0, 1].forEach((k) => fin([[0, 0], [-0.08, 0.04 * k + 0.0], [-0.08, 0.04 * k - 0.05]], c, "xz", k * 0.03, y - 0.02, -0.38));
      [-1, 1].forEach((k) => {
        chain([[k * 0.06, y, 0.2], [k * 0.15, y + 0.04, 0.3], [k * 0.14, y + 0.06, 0.4]], 0.025, 0.02, c); ell(0.06, 0.04, 0.11, c, k * 0.15, y + 0.06, 0.48);
        chain([[k * 0.02, y + 0.04, 0.24], [k * 0.08, y + 0.2, 0.45], [k * 0.2, y + 0.26, 0.6]], 0.008, 0.002, c);
        for (let i = 0; i < 3; i++) limb([k * 0.07, y, 0.1 - i * 0.06], [k * 0.18, 0, 0.08 - i * 0.07], 0.012, 0.005, c);
        ball(0.018, DARK, k * 0.04, y + 0.06, 0.24);
      });
    };
    D.hermit = (sp) => {
      const s = group(0, 0.2, -0.05); s.rotation.x = -0.9;
      inside(s, () => { for (let i = 0; i < 5; i++) put(new THREE.TorusGeometry(0.15 - i * 0.028, 0.06 - i * 0.009, 8, 16), i % 2 ? sp.c2 : 0xD9A07A, 0, i * 0.07, 0).rotation.x = Math.PI / 2; ball(0.03, sp.c2, 0, 0.36, 0); });
      ell(0.1, 0.07, 0.08, sp.c, 0, 0.12, 0.13);
      [-1, 1].forEach((k) => { ell(0.06, 0.045, 0.06, sp.c, k * 0.09, 0.1, 0.24); for (let i = 0; i < 2; i++) limb([k * 0.08, 0.1, 0.1 - i * 0.05], [k * 0.2, 0, 0.12 - i * 0.06], 0.015, 0.006, sp.c); limb([k * 0.03, 0.16, 0.16], [k * 0.04, 0.26, 0.18], 0.01, 0.01, sp.c); ball(0.022, DARK, k * 0.04, 0.27, 0.18); });
    };
    D.urchin = (sp) => {
      rock(0, 0.06, 0, 0.22, 0x9C8E78);
      ball(0.13, sp.c, 0, 0.24, 0);
      for (let i = 0; i < 46; i++) { const yv = 1 - (i / 45) * 1.6, r = Math.sqrt(Math.max(0, 1 - yv * yv)), a = i * 2.4; const d = [Math.cos(a) * r, yv, Math.sin(a) * r]; limb([d[0] * 0.12, 0.24 + d[1] * 0.12, d[2] * 0.12], [d[0] * 0.3, 0.24 + d[1] * 0.3, d[2] * 0.3], 0.012, 0, 0x6E4A9A); }
    };
    D.puffer = (sp) => {
      const y = SY;
      ball(0.18, sp.c, 0, y, 0); ell(0.15, 0.1, 0.15, sp.c2, 0, y - 0.08, 0.02);
      for (let i = 0; i < 40; i++) { const yv = 1 - (i / 39) * 2, r = Math.sqrt(Math.max(0, 1 - yv * yv)), a = i * 2.4; if (r * Math.sin(a) > 0.75) continue; const d = [Math.cos(a) * r, yv, Math.sin(a) * r]; limb([d[0] * 0.17, y + d[1] * 0.17, d[2] * 0.17], [d[0] * 0.24, y + d[1] * 0.24, d[2] * 0.24], 0.012, 0, 0xB8963A); }
      fin([[0, 0], [-0.1, 0.07], [-0.1, -0.07]], sp.c, "yz", 0, y, -0.17); [-1, 1].forEach((k) => ell(0.015, 0.04, 0.05, sp.c, k * 0.18, y, 0.02));
      eyes(0.09, y + 0.06, 0.13, 0.04, 0.55); ell(0.03, 0.02, 0.02, 0xD9705A, 0, y - 0.02, 0.18);
    };
    D.angler = (sp) => {
      const y = 0.38;
      ell(0.17, 0.15, 0.2, sp.c, 0, y, 0); ell(0.13, 0.06, 0.06, 0x7A2E3A, 0, y - 0.04, 0.17);
      for (let i = 0; i < 7; i++) { const x = -0.11 + i * 0.037; limb([x, y + 0.02, 0.18], [x, y - 0.03, 0.2], 0.01, 0, WHITE); limb([x, y - 0.1, 0.17], [x, y - 0.05, 0.19], 0.01, 0, WHITE); }
      chain([[0, y + 0.14, 0.08], [0, y + 0.3, 0.18], [0, y + 0.3, 0.3]], 0.012, 0.008, sp.c);
      ball(0.04, 0xFFF08A, 0, y + 0.27, 0.32, { emissive: 0xFFD84A, emissiveIntensity: 1.1 });
      fin([[0, 0], [-0.12, 0.1], [-0.12, -0.1]], sp.c, "yz", 0, y, -0.18); [-1, 1].forEach((k) => ell(0.015, 0.05, 0.06, sp.c, k * 0.17, y - 0.04, 0));
      eyes(0.08, y + 0.11, 0.1, 0.018, 0.4);
    };
    D.sunfish = (sp) => {
      const y = 0.55;
      ell(0.07, 0.28, 0.27, sp.c, 0, y, 0); ell(0.072, 0.16, 0.18, sp.c2, 0, y - 0.08, 0.04);
      fin([[0.05, 0], [-0.04, 0.34], [-0.12, 0]], sp.c, "yz", 0, y + 0.2, -0.1); fin([[0.05, 0], [-0.04, -0.34], [-0.12, 0]], sp.c, "yz", 0, y - 0.2, -0.1);
      ell(0.05, 0.22, 0.05, sp.c, 0, y, -0.27); eyes(0.06, y + 0.07, 0.17, 0.022, 0.2); ball(0.025, 0x6E7A8A, 0, y - 0.02, 0.27);
    };
    D.eel = (sp) => {
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; rock(Math.cos(a) * 0.22, 0.12, Math.sin(a) * 0.22, 0.14); }
      const pts = [[0, 0.05, 0], [0, 0.3, 0.02], [0, 0.5, 0.08], [0, 0.62, 0.18], [0, 0.66, 0.28]];
      chain(pts, 0.07, 0.055, sp.c);
      pts.forEach(([x, y, z], i) => i && [-1, 1].forEach((k) => ball(0.014, sp.c2, k * 0.05, y, z + 0.01)));
      ell(0.06, 0.07, 0.1, sp.c, 0, 0.67, 0.33); ell(0.04, 0.02, 0.06, 0x7A2E3A, 0, 0.62, 0.38); eyes(0.045, 0.72, 0.36, 0.016, 0.3);
      fin([[0.1, 0], [-0.1, 0.05], [-0.3, 0]], 0xA9B84A, "yz", 0, 0.66, 0.1).rotation.z = -1;
    };
    D.nautilus = (sp) => {
      const y = SY, s = group(0, y, -0.04); s.rotation.y = Math.PI / 2;
      inside(s, () => { ell(0.21, 0.21, 0.09, sp.c, 0, 0, 0); for (let i = 0; i < 5; i++) put(new THREE.TorusGeometry(0.2 - i * 0.035, 0.012, 6, 24, Math.PI * 1.2), sp.c2, -i * 0.012, i * 0.008, 0.075).rotation.z = 0.4 + i * 0.3; ball(0.04, 0xD9C4A0, 0, 0, 0.085); });
      for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; limb([Math.cos(a) * 0.04, y - 0.06 + Math.sin(a) * 0.04, 0.16], [Math.cos(a) * 0.07, y - 0.14 + Math.sin(a) * 0.06, 0.3], 0.012, 0.006, 0xE8B88A); }
      ell(0.07, 0.06, 0.06, 0xE8B88A, 0, y - 0.07, 0.15); eyes(0.07, y - 0.04, 0.17, 0.018, 0.3);
    };
    D.seal = (sp) => {
      rock(0, 0.1, 0, 0.32, 0x8D8B85);
      const b = group(0, 0.22, 0); b.rotation.x = -0.3;
      inside(b, () => {
        ell(0.13, 0.11, 0.3, sp.c, 0, 0.08, 0); for (let i = 0; i < 8; i++) ball(0.016, sp.c2, ((i * 37) % 7) / 7 * 0.16 - 0.08, 0.18, -0.2 + i * 0.05);
        ell(0.1, 0.09, 0.11, sp.c, 0, 0.18, 0.28); ball(0.022, DARK, 0, 0.17, 0.39); eyes(0.05, 0.22, 0.35, 0.022, 0.75);
        [-1, 1].forEach((k) => { const f = fin([[0, 0], [0.14, -0.05], [0.03, -0.08]], sp.c, "xz", k * 0.1, 0.02, 0.12); f.scale.x = k; });
        fin([[0, 0], [0.08, -0.12], [-0.08, -0.12]], sp.c, "xz", 0, 0.06, -0.28);
      });
    };
    D.otter = (sp) => {
      const y = 0.75, b = group(0, y, 0);
      inside(b, () => {
        ell(0.11, 0.09, 0.25, sp.c, 0, 0, 0); ell(0.08, 0.04, 0.16, sp.c2, 0, 0.06, 0.04);
        ell(0.1, 0.085, 0.09, sp.c2, 0, 0.05, 0.27); ball(0.02, DARK, 0, 0.08, 0.36); [-1, 1].forEach((k) => { ball(0.015, DARK, k * 0.04, 0.12, 0.31); ball(0.025, sp.c, k * 0.07, 0.1, 0.22); });
        [-1, 1].forEach((k) => ell(0.03, 0.03, 0.04, sp.c, k * 0.06, 0.1, 0.13)); ell(0.04, 0.02, 0.04, 0xE8D9C0, 0, 0.12, 0.11);
        ell(0.05, 0.02, 0.12, sp.c, 0, 0.01, -0.3); [-1, 1].forEach((k) => ell(0.03, 0.04, 0.05, sp.c, k * 0.07, 0.05, -0.2));
      });
    };
    D.penguin = (sp) => {
      put(new THREE.CylinderGeometry(0.3, 0.32, 0.08, 7), 0xF4F8FA, 0, 0.04, 0);
      ell(0.13, 0.2, 0.12, sp.c, 0, 0.3, 0); ell(0.1, 0.16, 0.06, WHITE, 0, 0.28, 0.07);
      ball(0.1, sp.c, 0, 0.52, 0.0); ell(0.07, 0.06, 0.04, WHITE, 0, 0.5, 0.07); limb([0, 0.5, 0.09], [0, 0.48, 0.17], 0.025, 0, 0xF2A23A); eyes(0.035, 0.54, 0.08, 0.016, 0.8);
      [-1, 1].forEach((k) => { ell(0.03, 0.11, 0.05, sp.c, k * 0.13, 0.3, 0).rotation.z = k * 0.35; ell(0.04, 0.015, 0.06, 0xF2A23A, k * 0.05, 0.09, 0.06); });
    };

    /* --- 몬스터 (몬스터산, 모두 새로 만든 친구들) --- */
    const ears = (sp, x, y, z, r) => {
      const c = sp.c, c2 = sp.c2;
      if (sp.ears === "cat") [-1, 1].forEach((k) => { limb([k * r * 0.55, y, z], [k * r * 0.8, y + r * 0.75, z - 0.01], r * 0.32, 0, c); limb([k * r * 0.56, y + 0.01, z + 0.02], [k * r * 0.76, y + r * 0.6, z + 0.01], r * 0.18, 0, PINK); });
      if (sp.ears === "rabbit") [-1, 1].forEach((k) => { const e = ell(r * 0.22, r * 0.8, r * 0.14, c, k * r * 0.38, y + r * 0.62, z - 0.02); e.rotation.z = -k * 0.15; const i2 = ell(r * 0.12, r * 0.6, r * 0.05, PINK, k * r * 0.38, y + r * 0.6, z + r * 0.06); i2.rotation.z = -k * 0.15; });
      if (sp.ears === "round") [-1, 1].forEach((k) => { ell(r * 0.3, r * 0.3, r * 0.14, c, k * r * 0.68, y + r * 0.1, z - 0.02); ell(r * 0.17, r * 0.17, r * 0.05, PINK, k * r * 0.68, y + r * 0.1, z + r * 0.08); });
      if (sp.ears === "fin") [-1, 1].forEach((k) => { const e = ell(r * 0.1, r * 0.45, r * 0.35, c2, k * r * 0.95, y - r * 0.35, z - 0.02); e.rotation.z = k * 0.7; });
      if (sp.ears === "flame") [[0, 0.5, 0xF0703A], [-0.25, 0.32, 0xF29A3A], [0.25, 0.32, 0xF29A3A]].forEach(([dx, h, col]) => limb([dx * r, y + r * 0.1, z], [dx * r * 1.3, y + h * r, z - 0.03], r * 0.18, 0, col, { emissive: col, emissiveIntensity: 0.4 }));
    };
    const face = (sp, y, z, r, closed) => {
      if (closed) [-1, 1].forEach((k) => box(r * 0.28, r * 0.05, 0.01, DARK, k * r * 0.38, y + r * 0.05, z));
      else eyes(r * 0.38, y + r * 0.05, z - r * 0.08, r * 0.24, 0.9, true);
      [-1, 1].forEach((k) => ell(r * 0.15, r * 0.08, r * 0.04, PINK, k * r * 0.62, y - r * 0.22, z - r * 0.15, { transparent: true, opacity: 0.85 }));
      if (sp.beak) limb([0, y - r * 0.15, z - 0.02], [0, y - r * 0.2, z + r * 0.35], r * 0.17, 0, 0xF2A23A);
      else ell(r * 0.1, r * 0.06, r * 0.03, 0x7A2E3A, 0, y - r * 0.3, z - r * 0.06);
    };
    const flame = (x, y, z, s = 1) => { limb([x, y, z], [x, y + 0.2 * s, z], 0.07 * s, 0, 0xF0703A, { emissive: 0xF05A1A, emissiveIntensity: 0.6 }); limb([x, y + 0.01, z + 0.02], [x, y + 0.13 * s, z + 0.02], 0.04 * s, 0, 0xFFD23F, { emissive: 0xFFB300, emissiveIntensity: 0.8 }); };
    const bolt = (c, x, y, z, s = 1) => fin([[0, 0], [0.07, 0.11], [0.02, 0.11], [0.1, 0.25], [-0.03, 0.1], [0.02, 0.1], [-0.04, 0]].map(([a, b]) => [a * s, b * s]), c, "yz", x, y, z, { emissive: c, emissiveIntensity: 0.3 });
    const star = (c, x, y, z, r) => fin(Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r; return [Math.cos(a) * rr, Math.sin(a) * rr]; }), c, "xy", x, y, z, { emissive: c, emissiveIntensity: 0.6 });
    const tail = (sp, x, y, z) => {
      if (sp.tail === "flame") { chain([[x, y, z], [x, y + 0.08, z - 0.15], [x, y + 0.2, z - 0.2]], 0.05, 0.035, sp.c); flame(x, y + 0.2, z - 0.2, 0.9); }
      if (sp.tail === "bolt") bolt(0xF2C83A, x, y - 0.02, z - 0.02, 1.1);
      if (sp.tail === "fluff") { ell(0.1, 0.1, 0.13, sp.c2, x, y + 0.03, z - 0.08); }
      if (sp.tail === "crystal") [[0, 0.22, -0.1], [-0.06, 0.16, -0.16], [0.06, 0.16, -0.16]].forEach(([dx, dy, dz]) => limb([x, y, z], [x + dx, y + dy, z + dz], 0.045, 0, 0xBFEFFF, { transparent: true, opacity: 0.85, emissive: 0x7AD8FF, emissiveIntensity: 0.3 }));
      if (sp.tail === "fish") fin([[0, 0], [-0.14, 0.1], [-0.1, 0], [-0.14, -0.1]], sp.c2, "yz", x, y, z + 0.02);
      if (sp.tail === "long") chain([[x, y, z], [x + 0.05, y + 0.06, z - 0.15], [x + 0.03, y + 0.24, z - 0.22], [x - 0.04, y + 0.32, z - 0.17]], 0.03, 0.02, sp.c);
    };
    const extras = (sp, hy, r, by) => {
      const c2 = sp.c2;
      if (sp.extra === "lava") { for (let i = 0; i < 6; i++) { const a = i * 1.1; ball(0.03, 0xF06A2A, Math.cos(a) * 0.17, by + Math.sin(i) * 0.08, Math.sin(a) * 0.17 * 0.9, { emissive: 0xF05A1A, emissiveIntensity: 0.8 }); } limb([0, hy + r * 0.85, 0], [0, hy + r * 1.3, -0.02], r * 0.2, 0, 0x4A3A34); }
      if (sp.extra === "drop") limb([0, hy + r * 0.8, -0.02], [0, hy + r * 1.55, -0.06], r * 0.55, 0, sp.c, { transparent: true, opacity: 0.9 });
      if (sp.extra === "sprout") [-1, 1].forEach((k) => { limb([0, hy + r * 0.9, 0], [k * 0.02, hy + r * 1.15, 0], 0.012, 0.012, 0x3E9E57); const l = ell(0.07, 0.025, 0.035, 0x5CC46A, k * 0.07, hy + r * 1.18, 0); l.rotation.z = k * 0.4; });
      if (sp.extra === "garden") { put(new THREE.SphereGeometry(0.26, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), c2, 0, by + 0.08, -0.04); [[0.08, -0.05, 0xD9433B], [-0.1, 0.02, 0xF2B632], [0.02, 0.12, 0xF6A6C8]].forEach(([x, z, col]) => { limb([x, by + 0.28, z], [x, by + 0.36, z], 0.015, 0.012, 0xF4E6D0); put(new THREE.SphereGeometry(0.06, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), col, x, by + 0.35, z); }); }
      if (sp.extra === "boltspikes") for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (i / 8) * Math.PI, z0 = -0.05 + Math.cos(i) * 0.04; limb([Math.sin(a) * 0.14, by + 0.12 + Math.cos(a) * 0.04, z0 - 0.08], [Math.sin(a) * 0.26, by + 0.3 + Math.cos(a) * 0.08, z0 - 0.2], 0.04, 0, i % 2 ? 0x3A3A4A : 0xF2C83A); }
      if (sp.extra === "wool") for (let i = 0; i < 14; i++) { const a = i * 2.4, yy = by + 0.05 + (i % 3) * 0.06; ball(0.09, 0xFFFFFF, Math.cos(a) * 0.17, yy, Math.sin(a) * 0.22 - 0.02); }
      if (sp.extra === "glow") ball(0.08, sp.c2, 0, by - 0.05, -0.18, { emissive: 0xD8FF4A, emissiveIntensity: 1 });
      if (sp.extra === "snowflake") { for (let i = 0; i < 3; i++) box(0.16, 0.018, 0.018, 0xFFFFFF, 0, hy + r * 1.05, 0, { emissive: 0xBFEFFF, emissiveIntensity: 0.4 }).rotation.z = (i * Math.PI) / 3; }
      if (sp.extra === "antlers") [-1, 1].forEach((k) => { chain([[k * 0.06, hy + r * 0.8, 0], [k * 0.12, hy + r * 1.4, -0.02], [k * 0.2, hy + r * 1.9, -0.04]], 0.022, 0.012, 0xBFEFFF, { transparent: true, opacity: 0.9 }); limb([k * 0.12, hy + r * 1.4, -0.02], [k * 0.22, hy + r * 1.5, 0.02], 0.014, 0, 0xBFEFFF); });
      if (sp.extra === "rock") { for (let i = 0; i < 5; i++) { const a = i * 1.3; rock(Math.cos(a) * 0.15, by + 0.08 + (i % 2) * 0.1, Math.sin(a) * 0.12 - 0.05, 0.07, sp.c2); } ell(0.12, 0.03, 0.1, 0x6CBF6A, 0, hy + r * 0.85, 0); }
      if (sp.extra === "crystals") for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (i / 6) * Math.PI; limb([Math.sin(a) * 0.12, by + 0.12, -0.05 - Math.cos(a) * 0.05], [Math.sin(a) * 0.2, by + 0.36 + (i % 2) * 0.06, -0.12 - Math.cos(a) * 0.06], 0.045, 0, c2, { transparent: true, opacity: 0.85, emissive: c2, emissiveIntensity: 0.35 }); }
      if (sp.extra === "cloud") for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; ball(0.08, 0xFFFFFF, Math.cos(a) * 0.2, by - 0.15, Math.sin(a) * 0.2); }
      if (sp.extra === "stars") { star(0xF2D23A, 0, hy + r * 0.45, r * 0.9, 0.05); [[-0.3, 0.1], [0.32, 0.25], [0.2, -0.1]].forEach(([x, dy], i) => star(0xF2D23A, x, hy + dy, -0.05 + i * 0.05, 0.04)); }
      if (sp.extra === "halo") put(new THREE.TorusGeometry(0.1, 0.014, 6, 20), 0xF2D23A, 0, hy + r * 1.2, 0, { emissive: 0xF2B632, emissiveIntensity: 0.7 }).rotation.x = Math.PI / 2;
      if (sp.extra === "mushroom") { put(new THREE.SphereGeometry(r * 1.15, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), c2, 0, hy + r * 0.45, 0).scale.y = 0.7; for (let i = 0; i < 6; i++) { const a = i * 1.05; ball(r * 0.14, 0xFFFFFF, Math.cos(a) * r * 0.75, hy + r * 0.8, Math.sin(a) * r * 0.75); } }
      if (sp.extra === "cactus") { for (let i = 0; i < 14; i++) { const a = i * 2.4, yy = by - 0.1 + (i / 14) * 0.6; limb([Math.cos(a) * 0.18, yy, Math.sin(a) * 0.18], [Math.cos(a) * 0.24, yy + 0.02, Math.sin(a) * 0.24], 0.008, 0, 0xF4F0DA); } [-1, 1].forEach((k) => ball(0.04, c2, k * 0.04, hy + r * 0.95, 0)); ball(0.035, 0xF2D23A, 0, hy + r * 1.0, 0.02); }
      if (sp.extra === "bubbles") for (let i = 0; i < 5; i++) ball(0.03 + (i % 3) * 0.015, 0xBFEFFF, -0.15 + i * 0.08, hy + 0.2 + (i % 2) * 0.12, 0.15, { transparent: true, opacity: 0.5, metalness: 0.3 });
      if (sp.extra === "stripes") for (let i = 0; i < 4; i++) ell(0.012, 0.12, 0.03, c2, 0, by + 0.04, -0.15 + i * 0.09).scale.x = 0.23;
      if (sp.extra === "mane") { for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; limb([Math.cos(a) * r * 0.8, hy + Math.sin(a) * r * 0.8, -0.05], [Math.cos(a) * r * 1.5, hy + Math.sin(a) * r * 1.5, -0.08], r * 0.25, 0, i % 2 ? 0xF07A1A : 0xF2D23A, { emissive: 0xF29A1A, emissiveIntensity: 0.35 }); } }
    };
    const wings = (sp, y, z) => {
      if (sp.wings === "petal") [-1, 1].forEach((k) => [[0.2, 0.12, 0.6], [0.16, -0.08, -0.5]].forEach(([d, dy, rz], i) => { const w = ell(0.14 - i * 0.03, 0.09 - i * 0.02, 0.012, i ? sp.c2 : 0xF6A6C8, k * d, y + dy, z - 0.12); w.rotation.z = k * rz; }));
      if (sp.wings === "bug") [-1, 1].forEach((k) => [0.3, -0.3].forEach((rz) => { const w = ell(0.16, 0.06, 0.01, 0xE8F6FF, k * 0.16, y + rz * 0.15, z - 0.14, { transparent: true, opacity: 0.55, emissive: 0xBFEFFF, emissiveIntensity: 0.3 }); w.rotation.z = k * rz; }));
      if (sp.wings === "feather") [-1, 1].forEach((k) => { const w = fin([[0, 0], [0.26, 0.14], [0.3, 0.04], [0.24, -0.02], [0.2, -0.08], [0.02, -0.06]], 0xFFFFFF, "xy", k * 0.16, y, z - 0.05); w.scale.x = k; });
    };
    D.biped = (sp) => {
      const by = 0.27, hy = 0.62, r = 0.22;
      ell(0.2, 0.2, 0.19, sp.c, 0, by, 0); ell(0.14, 0.14, 0.05, sp.c2, 0, by - 0.02, 0.15);
      [-1, 1].forEach((k) => { ell(0.07, 0.04, 0.09, sp.c, k * 0.1, 0.04, 0.03); ell(0.05, 0.08, 0.05, sp.c, k * 0.19, by + 0.03, 0.04).rotation.z = k * 0.6; });
      ell(r * 1.05, r * 0.95, r * 0.95, sp.c, 0, hy, 0.02);
      face(sp, hy, 0.02 + r * 0.95, r);
      ears(sp, 0, hy + r * 0.55, 0, r); tail(sp, 0, by - 0.05, -0.18); extras(sp, hy, r, by);
    };
    D.quad = (sp) => {
      const by = sp.legs ? 0.36 : 0.28, r = 0.19, hy = by + 0.2, hz = 0.26;
      ell(0.2, 0.16, 0.26, sp.c, 0, by, -0.03); ell(0.14, 0.08, 0.2, sp.c2, 0, by - 0.08, 0.0);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([kx, kz]) => { limb([kx * 0.11, by - 0.05, kz * 0.14 - 0.03], [kx * 0.11, 0.03, kz * 0.15 - 0.03], 0.05, 0.045, sp.c); ell(0.05, 0.03, 0.06, sp.c, kx * 0.11, 0.03, kz * 0.15); });
      ell(r, r * 0.95, r * 0.92, sp.c, 0, hy, hz); ell(r * 0.5, r * 0.38, r * 0.3, sp.c2, 0, hy - r * 0.3, hz + r * 0.7);
      face(sp, hy, hz + r * 0.9, r);
      ears(sp, 0, hy + r * 0.55, hz, r); tail(sp, 0, by + 0.05, -0.26); extras(sp, hy, r, by);
      if (sp.extra === "mane") put(new THREE.SphereGeometry(r * 1.1, 14, 10), 0xF07A1A, 0, hy, hz - 0.06, { emissive: 0xF05A1A, emissiveIntensity: 0.2 }).scale.set(1, 1, 0.5);
    };
    D.float = (sp) => {
      const hy = 0.6, r = 0.22;
      ell(r, r * 0.95, r * 0.95, sp.c, 0, hy, 0, sp.extra === "drop" ? { transparent: true, opacity: 0.92 } : undefined);
      ell(r * 0.6, r * 0.5, r * 0.25, sp.c2, 0, hy - r * 0.35, r * 0.72);
      face(sp, hy + 0.02, r * 0.93, r, sp.extra === "sleepy");
      [-1, 1].forEach((k) => ell(0.045, 0.06, 0.045, sp.c, k * r * 0.95, hy - 0.06, 0.04).rotation.z = k * 0.8);
      ears(sp, 0, hy + r * 0.55, 0, r); tail(sp, 0, hy - 0.02, -r * 0.9); wings(sp, hy, 0); extras(sp, hy, r, hy - 0.05);
      g.userData.spin = [0, 0.5, 0];
    };
    D.ghost = (sp) => {
      const o = { transparent: true, opacity: 0.82, emissive: sp.c, emissiveIntensity: 0.25 }, y = 0.5;
      ball(0.22, sp.c, 0, y + 0.12, 0, o); limb([0, y + 0.1, 0], [0, y - 0.22, 0], 0.22, 0.26, sp.c, o);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; limb([Math.cos(a) * 0.2, y - 0.22, Math.sin(a) * 0.2], [Math.cos(a) * 0.24, y - 0.34, Math.sin(a) * 0.24], 0.07, 0, sp.c, o); }
      [-1, 1].forEach((k) => limb([k * 0.2, y + 0.02, 0.02], [k * 0.32, y + 0.1, 0.06], 0.05, 0.03, sp.c, o));
      eyes(0.08, y + 0.16, 0.18, 0.05, 0.9, true); ell(0.05, 0.04, 0.02, 0x7A2E3A, 0, y + 0.04, 0.21); ell(0.025, 0.03, 0.02, PINK, 0, y + 0.01, 0.215);
      g.userData.spin = [0, 0.4, 0];
    };
    D.robot = (sp) => {
      box(0.32, 0.3, 0.26, sp.c, 0, 0.32, 0, { metalness: 0.5, roughness: 0.35 }); box(0.2, 0.12, 0.02, 0x3A4A5A, 0, 0.34, 0.135);
      for (let i = 0; i < 3; i++) ball(0.018, [0xE5484D, 0xF2D23A, 0x5BFF8A][i], -0.05 + i * 0.05, 0.34, 0.15, { emissive: [0xE5484D, 0xF2D23A, 0x2EE86A][i], emissiveIntensity: 0.8 });
      box(0.3, 0.22, 0.24, sp.c, 0, 0.6, 0, { metalness: 0.5, roughness: 0.35 }); box(0.24, 0.12, 0.02, 0x1B2A3A, 0, 0.6, 0.125);
      [-1, 1].forEach((k) => { ball(0.03, 0x6FE8FF, k * 0.06, 0.61, 0.135, { emissive: 0x3AD8FF, emissiveIntensity: 1 }); const w = put(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 16), 0x3A3A44, k * 0.13, 0.08, 0); w.rotation.z = Math.PI / 2; limb([k * 0.17, 0.42, 0], [k * 0.26, 0.28, 0.06], 0.03, 0.025, sp.c, { metalness: 0.5 }); ball(0.04, sp.c2, k * 0.27, 0.26, 0.07); });
      limb([0, 0.71, 0], [0, 0.83, 0], 0.01, 0.01, 0x9AA4AE); ball(0.03, 0xE5484D, 0, 0.85, 0, { emissive: 0xE5484D, emissiveIntensity: 0.7 });
      const gear = new THREE.Group(); gear.position.set(0.17, 0.62, 0); gear.rotation.y = Math.PI / 2; P.add(gear);
      inside(gear, () => { put(new THREE.CylinderGeometry(0.07, 0.07, 0.03, 12), sp.c2, 0, 0, 0, { metalness: 0.5 }).rotation.x = Math.PI / 2; for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; box(0.03, 0.03, 0.03, sp.c2, Math.cos(a) * 0.085, Math.sin(a) * 0.085, 0, { metalness: 0.5 }).rotation.z = a; } });
      gear.userData.spin = [0, 0, 1.5];
    };
    D.snail = (sp) => {
      ell(0.12, 0.08, 0.3, sp.c, 0, 0.08, 0.02); limb([0, 0.08, 0.2], [0, 0.32, 0.28], 0.08, 0.075, sp.c); ball(0.1, sp.c, 0, 0.36, 0.28);
      [-1, 1].forEach((k) => { limb([k * 0.04, 0.42, 0.28], [k * 0.07, 0.56, 0.3], 0.012, 0.01, sp.c); ball(0.03, sp.c, k * 0.07, 0.57, 0.3); });
      eyes(0.045, 0.39, 0.36, 0.032, 0.9, true); ell(0.03, 0.015, 0.01, 0x7A2E3A, 0, 0.31, 0.37);
      const s = group(0, 0.26, -0.08); s.rotation.y = Math.PI / 2;
      inside(s, () => { for (let i = 0; i < 4; i++) put(new THREE.TorusGeometry(0.17 - i * 0.04, 0.06 - i * 0.012, 8, 20), i % 2 ? sp.c2 : 0xF6D0A0, i * 0.01, 0, 0.0 + i * 0.03); ball(0.03, sp.c2, 0, 0, 0.12); });
    };
    D.dragon = (sp) => {
      const RB = [0xE5484D, 0xF29A3A, 0xF2D23A, 0x5CC46A, 0x4A9AE8, 0x7A5AD8, 0xD86AC8];
      const pts = Array.from({ length: 13 }, (_, i) => { const t = i / 12; return [Math.sin(t * Math.PI * 2) * 0.22, 0.55 + Math.sin(t * Math.PI * 3) * 0.12 - t * 0.05, 0.4 - t * 0.9]; });
      pts.forEach(([x, y, z], i) => ball(0.13 - i * 0.006, RB[i % RB.length], x, y, z, { emissive: RB[i % RB.length], emissiveIntensity: 0.15 }));
      const hd = group(pts[0][0], pts[0][1] + 0.08, pts[0][2] + 0.08);
      inside(hd, () => {
        ell(0.16, 0.14, 0.18, sp.c, 0, 0, 0); ell(0.1, 0.07, 0.1, 0xE8F6FF, 0, -0.04, 0.15); eyes(0.08, 0.05, 0.12, 0.04, 0.8, true);
        [-1, 1].forEach((k) => { limb([k * 0.05, 0.08, -0.04], [k * 0.08, 0.22, -0.14], 0.025, 0, sp.c2, { emissive: 0xF2B632, emissiveIntensity: 0.3 }); limb([k * 0.08, -0.02, 0.15], [k * 0.22, -0.05, 0.2], 0.008, 0.004, 0xF2D23A); });
      });
      [-1, 1].forEach((k) => { const w = fin([[0, 0], [0.45, 0.32], [0.58, 0.08], [0.42, -0.02], [0.28, -0.1], [0.02, -0.1]], 0xBFEFFF, "xy", k * 0.1, pts[3][1] + 0.08, pts[3][2], { transparent: true, opacity: 0.75, emissive: 0x7AD8FF, emissiveIntensity: 0.3 }); w.scale.x = k; });
      for (let i = 0; i < 5; i++) star(0xF2D23A, Math.cos(i * 1.3) * 0.45, 0.4 + (i % 3) * 0.25, Math.sin(i * 1.3) * 0.45, 0.04);
      g.userData.spin = [0, 0.25, 0];
    };
    D.skywhale = (sp) => {
      const y = 0.72, o = { emissive: sp.c, emissiveIntensity: 0.25 };
      ell(0.17, 0.15, 0.42, sp.c, 0, y, 0, o); ell(0.14, 0.09, 0.34, sp.c2, 0, y - 0.07, 0.04);
      fin([[0, 0], [0.2, 0.14], [0.08, 0.08], [0, 0.11], [-0.08, 0.08], [-0.2, 0.14]], sp.c, "xz", 0, y + 0.02, -0.44, o);
      [-1, 1].forEach((k) => { const f = fin([[0, 0], [0.26, -0.1], [0.22, -0.16], [0.02, -0.08]], sp.c2, "xz", k * 0.14, y - 0.05, 0.12); f.scale.x = k; f.rotation.z = k * -0.4; });
      eyes(0.13, y + 0.02, 0.3, 0.035, 0.6, true);
      for (let i = 0; i < 9; i++) star(0xFFF0A0, Math.sin(i * 2.1) * 0.12, y + 0.08 + Math.cos(i * 1.7) * 0.06, -0.3 + i * 0.07, 0.025);
      put(new THREE.TorusGeometry(0.06, 0.02, 6, 16, Math.PI * 1.3), 0xFFF0A0, 0, y + 0.2, -0.05, { emissive: 0xFFE07A, emissiveIntensity: 0.8 }).rotation.y = Math.PI / 2;
      g.userData.spin = [0, 0.3, 0];
    };

    /* --- 나의 방: 가구·물건 --- */
    const cyl = (rt, rb, h, c, x, y, z, o, seg = 14) => put(new THREE.CylinderGeometry(rt, rb, h, seg), c, x, y, z, o);
    const GLS = { metalness: 0.3, roughness: 0.2 }, GLASS = 0x6FB8EA, SHINE = { metalness: 0.6, roughness: 0.3 };
    const glowO = (c, k = 0.8) => ({ emissive: c, emissiveIntensity: k });
    const legs4 = (w, d, h, c, y0 = 0, r = 0.025) => [-1, 1].forEach((a) => [-1, 1].forEach((b) => box(r * 2, h, r * 2, c, a * w, y0 + h / 2, b * d)));
    D.bed = (sp) => {
      const c = sp.c, c2 = sp.c2;
      const deck = (y) => { box(0.92, 0.12, 1.22, c, 0, y, 0); box(0.86, 0.12, 1.14, WHITE, 0, y + 0.12, 0); box(0.88, 0.06, 0.78, c2, 0, y + 0.2, 0.19); ell(0.22, 0.05, 0.12, WHITE, 0, y + 0.23, -0.4); };
      legs4(0.42, 0.57, 0.12, c);
      deck(0.18);
      box(0.92, 0.55, 0.06, c, 0, 0.42, -0.62); box(0.92, 0.3, 0.06, c, 0, 0.3, 0.62);
      if (sp.bunk) {
        [-1, 1].forEach((a) => [-1, 1].forEach((b) => box(0.06, 1.25, 0.06, c, a * 0.44, 0.62, b * 0.6)));
        deck(0.85);
        [-1, 1].forEach((a) => box(0.9, 0.12, 0.04, c, 0, 1.1, a * 0.6));
        [-0.05, 0.25].forEach((x) => box(0.035, 0.9, 0.035, c, 0.47, 0.55, x === -0.05 ? 0.35 : 0.55));
        for (let i = 0; i < 4; i++) box(0.035, 0.03, 0.22, c, 0.47, 0.25 + i * 0.2, 0.45);
      }
      if (sp.canopy) {
        [-1, 1].forEach((a) => [-1, 1].forEach((b) => { box(0.05, 1.4, 0.05, 0xF2B632, a * 0.44, 0.7, b * 0.6, SHINE); ball(0.045, 0xF2B632, a * 0.44, 1.42, b * 0.6, SHINE); }));
        box(0.94, 0.03, 1.24, c2, 0, 1.4, 0, { transparent: true, opacity: 0.75 });
        [-1, 1].forEach((a) => [-1, 1].forEach((b) => { const cu = ell(0.09, 0.62, 0.05, c2, a * 0.42, 1.0, b * 0.58, { transparent: true, opacity: 0.6 }); cu.rotation.z = a * 0.08; }));
        for (let i = 0; i < 5; i++) ell(0.05, 0.03, 0.05, 0xF2B632, -0.3 + i * 0.15, 0.44, 0.63, SHINE);
      }
    };
    D.desk = (sp) => {
      const c = sp.c;
      box(1.0, 0.05, 0.56, c, 0, 0.56, 0); legs4(0.46, 0.24, 0.54, c);
      box(0.3, 0.32, 0.5, c, 0.33, 0.37, 0); [0.45, 0.3].forEach((y) => box(0.07, 0.02, 0.02, 0x9AA4AE, 0.33, y, 0.26));
      if (sp.pc) {
        box(0.46, 0.3, 0.03, DARK, -0.08, 0.86, -0.14); box(0.42, 0.26, 0.01, 0x4FB3E8, -0.08, 0.86, -0.12, glowO(0x2F8FD8, 0.6));
        box(0.04, 0.12, 0.04, DARK, -0.08, 0.64, -0.15); box(0.16, 0.015, 0.1, DARK, -0.08, 0.59, -0.15);
        box(0.36, 0.02, 0.12, 0xC9CED3, -0.08, 0.595, 0.1); ell(0.035, 0.015, 0.05, 0xC9CED3, 0.2, 0.595, 0.1);
        box(0.12, 0.34, 0.36, DARK, 0.38, 0.75, -0.05); box(0.01, 0.2, 0.01, 0x5BFF8A, 0.32, 0.75, 0.13, glowO(0x2EE86A));
      } else {
        [[0xE5484D, 0.05], [0x4A9AE8, 0.04], [0x3DAA6D, 0.05]].reduce((y, [col, h]) => { box(0.26, h, 0.18, col, -0.3, y + h / 2, -0.1); return y + h; }, 0.585);
        box(0.22, 0.01, 0.16, WHITE, 0, 0.59, 0.08); limb([0.05, 0.6, 0.1], [0.14, 0.6, 0.04], 0.008, 0.008, 0xF2D23A);
        cyl(0.05, 0.06, 0.02, DARK, 0.3, 0.59, -0.15); limb([0.3, 0.6, -0.15], [0.26, 0.82, -0.08], 0.01, 0.01, DARK); cyl(0.03, 0.08, 0.08, 0xF2D23A, 0.24, 0.82, -0.04, glowO(0xF2B632, 0.4));
      }
    };
    D.chair = (sp) => {
      const c = sp.c, c2 = sp.c2 || c, k = sp.kind;
      if (k === "gaming") {
        for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; limb([0, 0.08, 0], [Math.cos(a) * 0.28, 0.05, Math.sin(a) * 0.28], 0.02, 0.02, DARK); ball(0.035, DARK, Math.cos(a) * 0.28, 0.035, Math.sin(a) * 0.28); }
        cyl(0.03, 0.03, 0.3, 0x9AA4AE, 0, 0.22, 0, SHINE);
        box(0.52, 0.1, 0.5, c, 0, 0.42, 0); box(0.3, 0.02, 0.46, c2, 0, 0.475, 0);
        const b = box(0.52, 0.8, 0.1, c, 0, 0.88, -0.23); b.rotation.x = -0.12; const s = box(0.2, 0.7, 0.02, c2, 0, 0.88, -0.17); s.rotation.x = -0.12;
        box(0.3, 0.14, 0.12, c, 0, 1.35, -0.29); [-1, 1].forEach((a) => { box(0.06, 0.04, 0.3, c2, a * 0.3, 0.62, 0); box(0.03, 0.15, 0.03, DARK, a * 0.3, 0.53, 0); });
        return;
      }
      if (k === "massage") {
        box(0.62, 0.32, 0.6, c, 0, 0.16, 0); box(0.5, 0.1, 0.5, c2, 0, 0.37, 0.02);
        const b = box(0.62, 0.85, 0.24, c, 0, 0.72, -0.3); b.rotation.x = -0.28; const bc = box(0.46, 0.7, 0.04, c2, 0, 0.74, -0.17); bc.rotation.x = -0.28;
        [-1, 1].forEach((a) => { box(0.12, 0.3, 0.62, c, a * 0.37, 0.5, 0); box(0.02, 0.03, 0.08, 0x5BFF8A, a * 0.37, 0.66, 0.2, glowO(0x2EE86A)); });
        const f = box(0.5, 0.36, 0.14, c, 0, 0.18, 0.4); f.rotation.x = 0.3; ell(0.24, 0.12, 0.24, c, 0, 1.18, -0.42);
        return;
      }
      if (k === "throne") {
        box(0.72, 0.36, 0.66, c, 0, 0.18, 0, SHINE); box(0.6, 0.1, 0.56, c2, 0, 0.41, 0.02);
        box(0.66, 1.05, 0.1, c, 0, 0.95, -0.28, SHINE); box(0.48, 0.78, 0.03, c2, 0, 0.9, -0.22);
        for (let i = 0; i < 5; i++) { put(new THREE.ConeGeometry(0.06, 0.2, 6), c, -0.26 + i * 0.13, 1.56, -0.28, SHINE); ball(0.03, [0xE5484D, 0x4A9AE8, 0x3DAA6D][i % 3], -0.26 + i * 0.13, 1.68, -0.28, glowO([0xE5484D, 0x4A9AE8, 0x3DAA6D][i % 3], 0.5)); }
        ball(0.07, 0xE5484D, 0, 1.3, -0.22, glowO(0xE5484D, 0.6));
        [-1, 1].forEach((a) => { box(0.1, 0.24, 0.6, c, a * 0.36, 0.55, 0, SHINE); ball(0.06, c, a * 0.36, 0.7, 0.3, SHINE); });
        box(0.9, 0.06, 0.6, c2, 0, 0.03, 0.55);
        return;
      }
      const rock = k === "rocking";
      box(0.46, 0.05, 0.46, c, 0, 0.45, 0);
      if (rock) { [-1, 1].forEach((a) => { box(0.04, 0.38, 0.04, c, a * 0.2, 0.26, 0.18); box(0.04, 0.38, 0.04, c, a * 0.2, 0.26, -0.18); const r = ell(0.03, 0.05, 0.42, c, a * 0.2, 0.06, 0); r.scale.y = 0.06; }); box(0.4, 0.06, 0.4, c2, 0, 0.5, 0); }
      else legs4(0.2, 0.2, 0.43, c);
      [-1, 1].forEach((a) => box(0.04, 0.55, 0.04, c, a * 0.2, 0.72, -0.21));
      for (let i = 0; i < 3; i++) box(0.4, 0.06, 0.03, c, 0, 0.62 + i * 0.14, -0.21);
      if (rock) [-1, 1].forEach((a) => box(0.05, 0.04, 0.42, c, a * 0.22, 0.7, 0));
    };
    D.sofa = (sp) => {
      const c = sp.c;
      box(1.12, 0.24, 0.56, c, 0, 0.2, 0); [-1, 1].forEach((a) => box(0.52, 0.1, 0.48, c, a * 0.27, 0.37, 0.03));
      box(1.12, 0.42, 0.16, c, 0, 0.5, -0.22); [-1, 1].forEach((a) => box(0.15, 0.4, 0.56, c, a * 0.56, 0.3, 0));
      legs4(0.5, 0.22, 0.08, 0x5A3A22);
      const p = ell(0.14, 0.13, 0.05, sp.c2, -0.3, 0.52, -0.1); p.rotation.z = 0.3; ell(0.13, 0.12, 0.05, 0xF6A6C8, 0.32, 0.5, -0.1).rotation.z = -0.2;
    };
    D.beanbag = (sp) => { ell(0.4, 0.24, 0.38, sp.c, 0, 0.24, 0.04); ell(0.34, 0.3, 0.14, sp.c, 0, 0.42, -0.24); ell(0.26, 0.04, 0.24, 0xF6B86A, 0, 0.45, 0.06); };
    D.shelf = (sp) => {
      const c = sp.c, BK = [0xE5484D, 0x4A9AE8, 0x3DAA6D, 0xF2D23A, 0x7A4FD1, 0xF29A3A, 0xF4F5F2];
      [-1, 1].forEach((a) => box(0.04, 1.14, 0.32, c, a * 0.46, 0.57, 0));
      [0.02, 0.38, 0.74, 1.12].forEach((y) => box(0.96, 0.04, 0.32, c, 0, y, 0));
      box(0.96, 1.14, 0.02, 0x7A5232, 0, 0.57, -0.15);
      [0.04, 0.4, 0.76].forEach((y, i) => { let x = -0.42; for (let j = 0; x < 0.36; j++) { const w = 0.05 + ((i * 5 + j * 3) % 3) * 0.015, h = 0.22 + ((i + j * 7) % 4) * 0.025; box(w, h, 0.22, BK[(i * 3 + j) % BK.length], x + w / 2, y + 0.02 + h / 2, 0.02); x += w + 0.008; } });
    };
    D.wardrobe = (sp) => {
      const c = sp.c;
      box(0.92, 1.3, 0.52, c, 0, 0.72, 0); box(0.98, 0.06, 0.56, 0xC9B898, 0, 1.4, 0); legs4(0.4, 0.2, 0.07, 0x7A5232);
      box(0.012, 1.2, 0.01, 0x9A8A70, 0, 0.72, 0.262); [-1, 1].forEach((a) => { ball(0.025, 0xF2B632, a * 0.06, 0.8, 0.27, SHINE); box(0.36, 0.5, 0.01, 0xF4EEDF, a * 0.22, 0.95, 0.262); box(0.36, 0.5, 0.01, 0xF4EEDF, a * 0.22, 0.4, 0.262); });
    };
    D.lamp = (sp) => {
      cyl(0.16, 0.18, 0.04, DARK, 0, 0.02, 0); cyl(0.015, 0.015, 1.15, DARK, 0, 0.6, 0);
      cyl(0.13, 0.24, 0.28, sp.c, 0, 1.22, 0, glowO(0xF2B632, 0.5)); ball(0.06, 0xFFF6C8, 0, 1.12, 0, glowO(0xFFF0A0, 1.2));
    };
    D.tv = (sp) => {
      box(1.0, 0.3, 0.4, 0xA87A4A, 0, 0.15, 0); box(0.3, 0.02, 0.01, 0x7A5232, -0.25, 0.15, 0.2); box(0.3, 0.02, 0.01, 0x7A5232, 0.25, 0.15, 0.2);
      box(0.08, 0.1, 0.06, sp.c, 0, 0.35, -0.05); box(0.92, 0.56, 0.05, sp.c, 0, 0.68, -0.06);
      box(0.86, 0.5, 0.01, sp.game ? 0x7A4FD1 : 0x4FB3E8, 0, 0.68, -0.03, glowO(sp.game ? 0x6A3AD8 : 0x2F8FD8, 0.6));
      if (sp.game) {
        [[-0.2, 0.6, 0xF2D23A], [0.1, 0.75, 0x5BFF8A], [0.25, 0.6, 0xE5484D]].forEach(([x, y, col]) => box(0.08, 0.08, 0.01, col, x, y, -0.02, glowO(col, 0.6)));
        box(0.22, 0.05, 0.16, WHITE, -0.3, 0.33, 0.05); [-1, 1].forEach((a) => { ell(0.07, 0.025, 0.045, a < 0 ? 0xE5484D : 0x4A9AE8, 0.2 + a * 0.1, 0.32, 0.1); });
      }
    };
    D.piano = (sp) => {
      const c = sp.c, o = { roughness: 0.15, metalness: 0.2 };
      box(1.04, 0.9, 0.36, c, 0, 0.5, -0.08, o); box(1.04, 0.06, 0.26, c, 0, 0.56, 0.22, o); box(0.96, 0.025, 0.17, WHITE, 0, 0.6, 0.25);
      for (let i = 0; i < 15; i++) if (i % 7 !== 2 && i % 7 !== 6) box(0.025, 0.02, 0.1, DARK, -0.45 + i * 0.064 + 0.032, 0.62, 0.2);
      [-1, 1].forEach((a) => box(0.06, 0.53, 0.06, c, a * 0.48, 0.27, 0.3, o));
      const m = box(0.34, 0.22, 0.01, WHITE, 0, 0.82, 0.12); m.rotation.x = -0.25;
      box(0.62, 0.06, 0.26, c, 0, 0.42, 0.62, o); legs4(0.27, 0.1, 0.39, c, 0, 0.02);
    };
    D.guitar = (sp) => {
      const g2 = group(0, 0, 0); g2.rotation.x = -0.15;
      inside(g2, () => {
        ell(0.24, 0.26, 0.07, sp.c, 0, 0.38, 0); ell(0.18, 0.19, 0.07, sp.c, 0, 0.66, 0); put(new THREE.CylinderGeometry(0.06, 0.06, 0.01, 18), DARK, 0, 0.6, 0.07).rotation.x = Math.PI / 2;
        box(0.07, 0.6, 0.04, 0x5A3A22, 0, 1.08, 0); box(0.1, 0.15, 0.04, DARK, 0, 1.44, 0); box(0.12, 0.03, 0.02, DARK, 0, 0.3, 0.07);
        for (let i = 0; i < 4; i++) box(0.005, 0.95, 0.005, 0xE8E8E8, -0.018 + i * 0.012, 0.85, 0.075);
      });
      limb([0, 0.25, -0.08], [0, 0, -0.3], 0.015, 0.015, DARK); [-1, 1].forEach((a) => limb([0, 0.15, 0.02], [a * 0.2, 0, 0.12], 0.015, 0.015, DARK));
    };
    D.drums = (sp) => {
      const c = sp.c;
      const bd = cyl(0.27, 0.27, 0.24, c, 0, 0.29, 0, undefined, 20); bd.rotation.x = Math.PI / 2; const f = cyl(0.25, 0.25, 0.01, WHITE, 0, 0.29, 0.125, undefined, 20); f.rotation.x = Math.PI / 2;
      [-1, 1].forEach((a) => { const t = cyl(0.11, 0.11, 0.1, c, a * 0.13, 0.66, 0.02); t.rotation.x = 0.3; cyl(0.1, 0.1, 0.01, WHITE, a * 0.13, 0.715, 0.04).rotation.x = 0.3; });
      cyl(0.13, 0.13, 0.08, 0xC9CED3, 0.42, 0.5, 0.15, SHINE); cyl(0.12, 0.12, 0.01, WHITE, 0.42, 0.545, 0.15); limb([0.42, 0.46, 0.15], [0.42, 0, 0.15], 0.012, 0.012, 0x9AA4AE);
      [-0.42, 0.45].forEach((x, i) => { limb([x, 0, -0.15], [x, 0.85 + i * 0.1, -0.15], 0.012, 0.012, 0x9AA4AE); const cy = cyl(0.17, 0.17, 0.008, 0xF2B632, x, 0.86 + i * 0.1, -0.15, SHINE, 20); cy.rotation.x = 0.15; });
      cyl(0.13, 0.13, 0.06, DARK, 0, 0.42, -0.45); limb([0, 0.4, -0.45], [0, 0, -0.45], 0.02, 0.03, 0x9AA4AE);
      [-1, 1].forEach((a) => limb([a * 0.05, 0.75, 0.25], [a * 0.15, 0.6, 0.45], 0.01, 0.006, 0xE8C88A));
    };
    D.plant = (sp) => {
      cyl(0.19, 0.14, 0.32, sp.c, 0, 0.16, 0); cyl(0.17, 0.17, 0.02, 0x5A3A22, 0, 0.31, 0);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2, r = 0.18 + (i % 2) * 0.08, y = 0.55 + (i % 3) * 0.16;
        limb([0, 0.3, 0], [Math.cos(a) * r * 0.8, y, Math.sin(a) * r * 0.8], 0.012, 0.01, 0x3E8A45);
        const lf = ell(0.13, 0.025, 0.2, i % 2 ? 0x3E9E57 : 0x4CAF62, Math.cos(a) * r, y + 0.02, Math.sin(a) * r); lf.rotation.y = -a + Math.PI / 2; lf.rotation.x = 0.4;
      }
    };
    D.clock = (sp) => {
      const c = sp.c;
      box(0.44, 0.12, 0.3, c, 0, 0.06, 0); box(0.36, 1.05, 0.24, c, 0, 0.62, 0); box(0.46, 0.42, 0.28, c, 0, 1.34, 0); put(new THREE.ConeGeometry(0.28, 0.16, 4), c, 0, 1.63, 0).rotation.y = Math.PI / 4;
      const f = cyl(0.16, 0.16, 0.02, WHITE, 0, 1.34, 0.145, undefined, 24); f.rotation.x = Math.PI / 2;
      box(0.012, 0.11, 0.01, DARK, 0, 1.38, 0.16); const h = box(0.012, 0.08, 0.01, DARK, 0.03, 1.33, 0.16); h.rotation.z = -1.2;
      box(0.24, 0.7, 0.01, 0xBFE3F2, 0, 0.66, 0.125, { transparent: true, opacity: 0.5 }); limb([0, 0.95, 0.11], [0, 0.55, 0.11], 0.006, 0.006, 0xF2B632); ball(0.06, 0xF2B632, 0, 0.5, 0.11, SHINE);
    };
    D.mirror = (sp) => {
      const g2 = group(0, 0.78, 0); g2.scale.set(1, 1.9, 1); g2.rotation.x = -0.12;
      inside(g2, () => { put(new THREE.TorusGeometry(0.27, 0.035, 10, 32), sp.c, 0, 0, 0, SHINE); const m = cyl(0.27, 0.27, 0.01, 0xD8ECF6, 0, 0, 0, { metalness: 0.95, roughness: 0.05 }, 32); m.rotation.x = Math.PI / 2; });
      [-1, 1].forEach((a) => limb([a * 0.2, 0.3, -0.05], [a * 0.28, 0, 0.15], 0.02, 0.02, sp.c, SHINE)); limb([0, 0.5, -0.1], [0, 0, -0.35], 0.02, 0.02, sp.c, SHINE);
    };
    D.bear = (sp) => {
      const c = sp.c, L = 0xEBC9A0;
      ell(0.25, 0.27, 0.21, c, 0, 0.3, 0); ell(0.16, 0.17, 0.06, L, 0, 0.3, 0.16);
      ball(0.21, c, 0, 0.66, 0.02); [-1, 1].forEach((k) => { ball(0.075, c, k * 0.15, 0.83, 0); ball(0.04, L, k * 0.15, 0.83, 0.04); });
      ell(0.1, 0.075, 0.07, L, 0, 0.6, 0.19); ball(0.032, DARK, 0, 0.635, 0.26); eyes(0.075, 0.71, 0.17, 0.028, 0.9, true);
      [-1, 1].forEach((k) => { limb([k * 0.2, 0.42, 0.02], [k * 0.3, 0.25, 0.12], 0.07, 0.06, c); ell(0.09, 0.08, 0.15, c, k * 0.14, 0.1, 0.16); ell(0.06, 0.06, 0.02, L, k * 0.14, 0.1, 0.31); });
      put(new THREE.TorusGeometry(0.12, 0.025, 8, 16), 0xE5484D, 0, 0.48, 0.05).rotation.x = Math.PI / 2 - 0.2;
    };
    D.tank = () => {
      box(0.92, 0.42, 0.42, 0x4A5560, 0, 0.21, 0); box(0.88, 0.04, 0.38, 0x2E3A46, 0, 0.94, 0);
      box(0.88, 0.5, 0.38, 0xBFE3F2, 0, 0.67, 0, { transparent: true, opacity: 0.28, depthWrite: false });
      box(0.86, 0.42, 0.36, 0x3FA6E0, 0, 0.64, 0, { transparent: true, opacity: 0.3, depthWrite: false });
      box(0.86, 0.04, 0.36, 0xD9C9A0, 0, 0.44, 0);
      for (let i = 0; i < 4; i++) limb([-0.35 + i * 0.22, 0.45, -0.1 + (i % 2) * 0.12], [-0.33 + i * 0.22, 0.7 + (i % 2) * 0.1, -0.1], 0.015, 0.006, 0x3E9E57);
      [[-0.2, 0.68, 0.05, 0xF29A3A], [0.15, 0.6, -0.05, 0xF2D23A], [0.3, 0.75, 0.08, 0xE5484D]].forEach(([x, y, z, col]) => { ell(0.06, 0.04, 0.025, col, x, y, z); fin([[0, 0], [0.05, 0.035], [0.05, -0.035]], col, "xy", x + 0.05, y, z); });
    };
    D.fridge = (sp) => {
      box(0.52, 0.82, 0.48, sp.c, 0, 0.42, 0, { roughness: 0.3 }); box(0.5, 0.01, 0.01, 0xC9CED3, 0, 0.58, 0.245);
      box(0.03, 0.18, 0.03, 0x9AA4AE, 0.2, 0.72, 0.255, SHINE); box(0.03, 0.18, 0.03, 0x9AA4AE, 0.2, 0.4, 0.255, SHINE);
      [[-0.12, 0.7, 0xE5484D], [0, 0.4, 0x4A9AE8], [-0.1, 0.3, 0xF2D23A]].forEach(([x, y, col]) => box(0.06, 0.06, 0.01, col, x, y, 0.245));
      [[-0.1, 0xE5484D], [0.08, 0x3DAA6D]].forEach(([x, col]) => cyl(0.04, 0.04, 0.12, col, x, 0.89, 0));
    };
    D.fan = (sp) => {
      cyl(0.18, 0.2, 0.05, WHITE, 0, 0.025, 0); cyl(0.022, 0.022, 0.72, WHITE, 0, 0.4, 0); ell(0.08, 0.08, 0.12, WHITE, 0, 0.8, -0.04);
      const cage = put(new THREE.TorusGeometry(0.27, 0.012, 6, 32), 0xC9CED3, 0, 0.8, 0.07); cage.rotation.y = 0;
      for (let i = 0; i < 8; i++) { const sp2 = box(0.006, 0.54, 0.006, 0xC9CED3, 0, 0.8, 0.07); sp2.rotation.z = (i / 8) * Math.PI; }
      const bl = group(0, 0.8, 0.06); bl.userData.spin = [0, 0, 6];
      inside(bl, () => { ball(0.04, sp.c, 0, 0, 0.01); for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; const b = ell(0.1, 0.05, 0.01, sp.c, Math.cos(a) * 0.12, Math.sin(a) * 0.12, 0, { transparent: true, opacity: 0.85 }); b.rotation.z = a; } });
    };
    D.globe = () => {
      cyl(0.16, 0.2, 0.06, 0x7A4B2E, 0, 0.03, 0); limb([0, 0.06, 0], [0, 0.3, 0], 0.025, 0.02, 0x7A4B2E);
      const g2 = group(0, 0.62, 0); g2.rotation.z = 0.4;
      inside(g2, () => {
        put(new THREE.TorusGeometry(0.33, 0.015, 6, 32, Math.PI), 0xF2B632, 0, 0, 0, SHINE).rotation.z = -Math.PI / 2;
        const gl = group(0, 0, 0); gl.userData.spin = [0, 0.6, 0];
        inside(gl, () => { ball(0.3, 0x4A9AE8, 0, 0, 0); [[0.6, 0.3, 0.12], [2.2, -0.2, 0.15], [3.8, 0.5, 0.1], [5.1, -0.4, 0.13], [1.4, -0.7, 0.08]].forEach(([a, y, r]) => { const k = ell(r, r * 0.8, 0.04, 0x3DAA6D, Math.cos(a) * 0.29 * Math.cos(y), Math.sin(y) * 0.29, Math.sin(a) * 0.29 * Math.cos(y)); k.lookAt(0, 0, 0); }); });
      });
    };
    D.telescope = (sp) => {
      [0, 2.1, 4.2].forEach((a) => limb([0, 0.62, 0], [Math.cos(a) * 0.32, 0, Math.sin(a) * 0.32], 0.018, 0.015, 0x5A3A22));
      ball(0.05, DARK, 0, 0.64, 0); limb([0, 0.58, -0.32], [0, 1.0, 0.36], 0.07, 0.1, sp.c, SHINE);
      cyl(0.105, 0.105, 0.04, 0xC9CED3, 0, 1.0, 0.36, SHINE).quaternion.setFromUnitVectors(V(0, 1, 0), V(0, 0.42, 0.68).normalize());
      limb([0, 0.57, -0.33], [0, 0.5, -0.42], 0.025, 0.025, DARK); limb([0.06, 0.82, 0.1], [0.06, 0.92, 0.25], 0.02, 0.02, DARK);
    };
    D.arcade = (sp) => {
      const c = sp.c;
      box(0.58, 1.25, 0.52, c, 0, 0.62, 0); box(0.6, 0.18, 0.54, 0xF2D23A, 0, 1.33, 0.02, glowO(0xF2B632, 0.5));
      const sc = box(0.44, 0.34, 0.02, 0x2EE8C0, 0, 0.98, 0.25, glowO(0x1AC8A0, 0.6)); sc.rotation.x = -0.2;
      const p = box(0.58, 0.05, 0.26, DARK, 0, 0.7, 0.34); p.rotation.x = 0.25;
      limb([-0.12, 0.72, 0.36], [-0.12, 0.8, 0.37], 0.012, 0.012, DARK); ball(0.035, 0xE5484D, -0.12, 0.82, 0.37);
      [0.05, 0.13, 0.21].forEach((x, i) => ball(0.025, [0x4A9AE8, 0xF2D23A, 0x3DAA6D][i], x, 0.74, 0.37, glowO([0x4A9AE8, 0xF2D23A, 0x3DAA6D][i], 0.5)));
      [-1, 1].forEach((a) => box(0.02, 1.2, 0.5, 0xF4F5F2, a * 0.3, 0.62, 0));
    };
    D.chest = (sp) => {
      const c = sp.c, G2 = 0xF2B632;
      box(0.82, 0.4, 0.52, c, 0, 0.2, 0);
      const lid = group(0, 0.4, -0.26); lid.rotation.x = -0.9;
      inside(lid, () => { const h = put(new THREE.CylinderGeometry(0.26, 0.26, 0.82, 18, 1, false, 0, Math.PI), c, 0, 0, 0.26); h.rotation.z = Math.PI / 2; h.rotation.x = Math.PI / 2; [-0.3, 0.3].forEach((x) => { const b = put(new THREE.CylinderGeometry(0.27, 0.27, 0.06, 18, 1, false, 0, Math.PI), G2, x, 0, 0.26, SHINE); b.rotation.z = Math.PI / 2; b.rotation.x = Math.PI / 2; }); });
      [-0.3, 0.3].forEach((x) => box(0.06, 0.41, 0.53, G2, x, 0.2, 0, SHINE)); box(0.1, 0.12, 0.03, G2, 0, 0.3, 0.27, SHINE);
      for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 0.05 + (i % 5) * 0.06; const co = cyl(0.045, 0.045, 0.015, G2, Math.cos(a) * r * 1.4, 0.4 + (4 - (i % 5)) * 0.025, Math.sin(a) * r * 0.7, glowO(0xF2B632, 0.35), 12); co.rotation.x = (i % 3) * 0.4; }
      [[0.15, 0.48, 0.05, 0xE5484D], [-0.18, 0.46, -0.05, 0x4A9AE8], [0, 0.52, 0, 0x3DAA6D]].forEach(([x, y, z, col]) => put(new THREE.OctahedronGeometry(0.05, 0), col, x, y, z, glowO(col, 0.6)));
      for (let i = 0; i < 6; i++) { const co = cyl(0.045, 0.045, 0.015, G2, -0.3 + i * 0.12, 0.01, 0.4 + (i % 2) * 0.08, SHINE, 12); co.rotation.z = (i % 3) * 0.2; }
    };

    /* --- 탈것 시장: 자동차·중장비·열차·비행기·배 (앞 = +z) --- */
    const wheel = (x, y, z, r, w = 0.07, c = 0x2A2A30) => { cyl(r, r, w, c, x, y, z, undefined, 18).rotation.z = Math.PI / 2; cyl(r * 0.5, r * 0.5, w + 0.006, 0xC9CED3, x, y, z, SHINE, 12).rotation.z = Math.PI / 2; };
    const lights = (W, y, zf, zb) => { [-1, 1].forEach((k) => { ball(0.035, 0xFFF6C8, k * W * 0.34, y, zf, glowO(0xFFF0A0, 1)); box(0.07, 0.035, 0.01, 0xE5484D, k * W * 0.34, y, zb, glowO(0xE5484D, 0.6)); }); };
    const beacon = (y, z, a = 0xE5484D, b = 0x2F6FE8) => { box(0.3, 0.05, 0.1, DARK, 0, y, z); box(0.12, 0.05, 0.08, a, -0.08, y + 0.045, z, glowO(a, 0.9)); box(0.12, 0.05, 0.08, b, 0.08, y + 0.045, z, glowO(b, 0.9)); };
    const tracks = (x, len = 0.9, c = DARK) => { box(0.2, 0.16, len - 0.16, c, x, 0.1, 0); [-1, 1].forEach((k) => { cyl(0.08, 0.08, 0.2, c, x, 0.1, k * (len / 2 - 0.08)).rotation.z = Math.PI / 2; }); for (let i = 0; i < 3; i++) wheel(x, 0.1, -0.25 + i * 0.25, 0.055, 0.21, 0x6A7480); };
    D.car = (sp) => {
      const c = sp.c, b = sp.body, big = sp.big;
      const [L, W, H, cl, ch] = b === "suv" ? [1.0, 0.52, 0.28, 0.66, 0.24] : b === "sport" ? [1.06, 0.52, 0.16, 0.42, 0.15] : [1.0, 0.5, 0.22, 0.52, 0.2];
      const r = big ? 0.22 : b === "sport" ? 0.1 : 0.12, yb = big ? 0.34 : r * 0.7;
      box(W, H, L, c, 0, yb + H / 2, 0, { roughness: 0.35, metalness: 0.2 });
      const cz = b === "sport" ? -0.08 : -0.06;
      box(W * 0.86, ch, cl, GLASS, 0, yb + H + ch / 2, cz, GLS); box(W * 0.9, 0.03, cl * 0.92, c, 0, yb + H + ch, cz - 0.01, { roughness: 0.35, metalness: 0.2 });
      [-1, 1].forEach((k) => box(0.02, ch * 0.9, 0.05, c, k * W * 0.43, yb + H + ch / 2, cz));
      lights(W, yb + H * 0.6, L / 2 + 0.005, -L / 2 - 0.005);
      box(W * 0.6, 0.05, 0.02, 0x9AA4AE, 0, yb + 0.06, L / 2 + 0.01, SHINE);
      [-1, 1].forEach((a) => [-1, 1].forEach((k) => wheel(a * (W / 2 + (big ? 0.06 : 0)), r, k * L * 0.32, r, big ? 0.16 : 0.07)));
      if (big) [-1, 1].forEach((a) => [-1, 1].forEach((k) => limb([a * 0.18, yb, k * L * 0.32], [a * 0.28, r, k * L * 0.32], 0.025, 0.025, 0xF2D23A)));
      if (sp.top === "taxi") { box(0.2, 0.08, 0.1, 0xF4F5F2, 0, yb + H + ch + 0.055, cz, glowO(0xFFF0A0, 0.4)); box(W + 0.01, 0.04, L * 0.5, DARK, 0, yb + H * 0.5, 0); }
      if (sp.top === "police") { beacon(yb + H + ch + 0.04, cz); box(W + 0.01, H * 0.6, L * 0.45, DARK, 0, yb + H * 0.45, 0); }
      if (sp.wing) { box(W * 0.95, 0.025, 0.12, DARK, 0, yb + H + 0.13, -L / 2 + 0.06); [-1, 1].forEach((k) => box(0.025, 0.12, 0.04, DARK, k * 0.16, yb + H + 0.06, -L / 2 + 0.06)); box(W + 0.01, 0.03, L * 0.9, DARK, 0, yb + H + 0.005, 0); }
    };
    D.van = (sp) => {
      const c = sp.c, L = 1.06, W = 0.54, yb = 0.09;
      box(W, 0.55, L, c, 0, yb + 0.275, 0, { roughness: 0.4 });
      const ws = box(W * 0.88, 0.2, 0.02, GLASS, 0, yb + 0.42, L / 2 + 0.005, GLS);
      [-1, 1].forEach((k) => box(0.01, 0.16, 0.22, GLASS, k * (W / 2 + 0.004), yb + 0.42, L / 2 - 0.16, GLS));
      lights(W, yb + 0.15, L / 2 + 0.005, -L / 2 - 0.005);
      [-1, 1].forEach((a) => [-1, 1].forEach((k) => wheel(a * W / 2, 0.12, k * L * 0.33, 0.12)));
      if (sp.kind === "ambulance") {
        beacon(yb + 0.58, L / 2 - 0.15); [-1, 1].forEach((k) => { box(0.01, 0.06, L * 0.95, 0xE5484D, k * (W / 2 + 0.004), yb + 0.18, 0); box(0.01, 0.16, 0.05, 0xE5484D, k * (W / 2 + 0.006), yb + 0.36, -0.15); box(0.01, 0.05, 0.16, 0xE5484D, k * (W / 2 + 0.006), yb + 0.36, -0.15); });
      } else {
        [-1, 1].forEach((k) => { box(0.01, 0.09, L * 0.95, sp.c2, k * (W / 2 + 0.004), yb + 0.2, 0); box(0.01, 0.13, 0.3, GLASS, k * (W / 2 + 0.004), yb + 0.42, -0.15, GLS); });
        box(W * 0.8, 0.12, 0.5, c, 0, yb + 0.61, -0.1); box(0.3, 0.02, 0.3, 0x2448D8, 0, yb + 0.68, -0.18, SHINE);
        box(0.01, 0.3, 0.16, sp.c2, W / 2 + 0.006, yb + 0.3, 0.12);
      }
    };
    D.bus = (sp) => {
      const c = sp.c, L = 1.34, W = 0.54, H = sp.double ? 0.9 : 0.58, yb = 0.08;
      box(W, H, L, c, 0, yb + H / 2, 0, { roughness: 0.4 });
      const rows = sp.double ? [yb + 0.36, yb + 0.73] : [yb + 0.38];
      rows.forEach((y) => [-1, 1].forEach((k) => { for (let i = 0; i < 5; i++) box(0.01, 0.15, 0.2, GLASS, k * (W / 2 + 0.004), y, -0.5 + i * 0.23, GLS); }));
      box(W * 0.88, 0.22, 0.02, GLASS, 0, yb + 0.38, L / 2 + 0.005, GLS); if (sp.double) box(W * 0.88, 0.16, 0.02, GLASS, 0, yb + 0.73, L / 2 + 0.005, GLS);
      box(0.01, 0.34, 0.16, 0x2E3A46, W / 2 + 0.005, yb + 0.22, 0.48);
      if (sp.school) [-1, 1].forEach((k) => box(0.01, 0.03, L * 0.98, DARK, k * (W / 2 + 0.005), yb + 0.22, 0));
      box(0.3, 0.06, 0.01, DARK, 0, yb + H - 0.06, L / 2 + 0.006); box(0.22, 0.03, 0.01, 0xF29A3A, 0, yb + H - 0.06, L / 2 + 0.012, glowO(0xF29A3A, 0.8));
      lights(W, yb + 0.12, L / 2 + 0.005, -L / 2 - 0.005);
      [-1, 1].forEach((a) => [-0.4, 0.4].forEach((z) => wheel(a * W / 2, 0.12, z, 0.12)));
    };
    D.truck = (sp) => {
      const c = sp.c, W = 0.54, bed = sp.bed;
      box(0.42, 0.08, 1.3, DARK, 0, 0.17, 0);
      box(W, 0.42, 0.36, c, 0, 0.42, 0.45, { roughness: 0.4 }); box(W * 0.86, 0.17, 0.02, GLASS, 0, 0.53, 0.635, GLS);
      [-1, 1].forEach((k) => box(0.01, 0.15, 0.2, GLASS, k * (W / 2 + 0.004), 0.53, 0.47, GLS));
      lights(W, 0.3, 0.635, -0.66);
      [-1, 1].forEach((a) => [0.42, -0.25, -0.48].forEach((z) => wheel(a * 0.25, 0.13, z, 0.13, 0.09)));
      if (bed === "box") { box(W + 0.02, 0.56, 0.86, 0xF4F5F2, 0, 0.5, -0.2); [-1, 1].forEach((k) => box(0.01, 0.12, 0.8, c, k * (W / 2 + 0.015), 0.5, -0.2)); }
      if (bed === "ladder") {
        box(W, 0.34, 0.86, c, 0, 0.38, -0.2); for (let i = 0; i < 3; i++) [-1, 1].forEach((k) => box(0.01, 0.1, 0.18, 0xC9CED3, k * (W / 2 + 0.004), 0.4, -0.5 + i * 0.25, SHINE));
        beacon(0.67, 0.45);
        [-1, 1].forEach((k) => limb([k * 0.1, 0.58, -0.6], [k * 0.1, 0.86, 0.42], 0.018, 0.018, 0xC9CED3, SHINE));
        for (let i = 0; i < 8; i++) { const t = i / 7; box(0.2, 0.02, 0.02, 0xC9CED3, 0, 0.58 + t * 0.28 + 0.01, -0.6 + t * 1.02, SHINE); }
        cyl(0.05, 0.05, 0.12, 0xF2D23A, 0.2, 0.6, -0.55).rotation.z = Math.PI / 2;
      }
      if (bed === "dump") {
        const d = group(0, 0.24, -0.62); d.rotation.x = 0.35;
        inside(d, () => { box(W, 0.04, 0.84, c, 0, 0, 0.42); [-1, 1].forEach((k) => box(0.04, 0.3, 0.84, c, k * (W / 2 - 0.02), 0.15, 0.42)); box(W, 0.36, 0.04, c, 0, 0.18, 0.84); ell(0.22, 0.12, 0.34, 0x8A6A4A, 0, 0.22, 0.42); });
        limb([0, 0.22, -0.1], [0, 0.4, -0.2], 0.03, 0.03, 0x9AA4AE, SHINE);
      }
      if (bed === "mixer") {
        const d = group(0, 0.56, -0.2); d.rotation.x = 0.22; d.userData.spin = [0, 0, 1.5];
        inside(d, () => { put(new THREE.CylinderGeometry(0.2, 0.27, 0.8, 18), 0xF4F5F2, 0, 0, 0).rotation.x = Math.PI / 2; for (let i = 0; i < 4; i++) { const s = put(new THREE.TorusGeometry(0.25 - i * 0.015, 0.02, 6, 18), c, 0, 0, -0.28 + i * 0.18); s.rotation.y = 0.3; } });
        box(0.3, 0.3, 0.06, 0x9AA4AE, 0, 0.4, 0.22);
      }
      if (bed === "crane") {
        box(W, 0.12, 0.86, 0x6A7480, 0, 0.27, -0.2); [-1, 1].forEach((k) => { limb([k * 0.25, 0.25, 0.15], [k * 0.4, 0.02, 0.15], 0.02, 0.03, 0x9AA4AE); limb([k * 0.25, 0.25, -0.55], [k * 0.4, 0.02, -0.55], 0.02, 0.03, 0x9AA4AE); });
        const t = group(0, 0.33, -0.4); t.userData.spin = [0, 0.25, 0];
        inside(t, () => {
          box(0.36, 0.22, 0.36, c, 0, 0.11, 0); box(0.16, 0.18, 0.16, GLASS, 0.12, 0.3, 0.1, GLS);
          limb([0, 0.18, 0], [0, 1.25, 0.55], 0.05, 0.035, c); for (let i = 1; i < 8; i++) { const k = i / 8; box(0.075, 0.01, 0.01, DARK, 0, 0.18 + k * 1.07, k * 0.55); }
          limb([0, 1.25, 0.55], [0, 0.55, 0.55], 0.004, 0.004, DARK); box(0.06, 0.08, 0.03, DARK, 0, 0.52, 0.55); box(0.14, 0.14, 0.14, 0x9AA4AE, 0, -0.04, -0.22);
        });
      }
    };
    D.excavator = (sp) => {
      const c = sp.c; [-1, 1].forEach((k) => tracks(k * 0.27));
      const t = group(0, 0.2, 0); inside(t, () => {
        cyl(0.12, 0.12, 0.06, DARK, 0, 0.03, 0); box(0.58, 0.28, 0.62, c, 0, 0.2, -0.05); box(0.56, 0.14, 0.18, DARK, 0, 0.24, -0.38);
        box(0.24, 0.32, 0.26, c, 0.15, 0.5, 0.12); box(0.2, 0.22, 0.01, GLASS, 0.15, 0.52, 0.255, GLS); box(0.01, 0.2, 0.2, GLASS, 0.275, 0.52, 0.12, GLS);
        limb([-0.12, 0.32, 0.2], [-0.12, 0.85, 0.55], 0.06, 0.05, c); limb([-0.12, 0.85, 0.55], [-0.12, 0.25, 0.78], 0.045, 0.04, c);
        limb([-0.12, 0.4, 0.28], [-0.12, 0.78, 0.5], 0.02, 0.02, 0xC9CED3, SHINE);
        const bk = group(-0.12, 0.22, 0.8); bk.rotation.x = 0.6; inside(bk, () => { box(0.24, 0.16, 0.04, DARK, 0, 0, 0.06); box(0.24, 0.04, 0.16, DARK, 0, -0.08, 0); for (let i = 0; i < 4; i++) put(new THREE.ConeGeometry(0.02, 0.06, 4), 0x9AA4AE, -0.09 + i * 0.06, -0.1, 0.1).rotation.x = Math.PI / 2; });
      });
    };
    D.dozer = (sp) => {
      const c = sp.c; [-1, 1].forEach((k) => tracks(k * 0.26, 0.85));
      box(0.46, 0.3, 0.62, c, 0, 0.35, -0.04); box(0.32, 0.34, 0.3, c, 0, 0.66, -0.15); box(0.28, 0.22, 0.01, GLASS, 0, 0.68, 0.005, GLS); [-1, 1].forEach((k) => box(0.01, 0.22, 0.24, GLASS, k * 0.165, 0.68, -0.15, GLS));
      limb([0.12, 0.5, 0.15], [0.12, 0.72, 0.18], 0.025, 0.02, DARK);
      [-1, 1].forEach((k) => limb([k * 0.24, 0.3, 0.2], [k * 0.3, 0.2, 0.52], 0.03, 0.03, DARK));
      const bl = box(0.86, 0.32, 0.05, c, 0, 0.2, 0.56); bl.rotation.x = -0.15; box(0.86, 0.04, 0.08, 0x9AA4AE, 0, 0.05, 0.58, SHINE);
      [-1, 0, 1].forEach((k) => put(new THREE.ConeGeometry(0.03, 0.12, 4), 0x9AA4AE, k * 0.15, 0.1, -0.42).rotation.x = Math.PI);
    };
    D.forklift = (sp) => {
      const c = sp.c;
      box(0.46, 0.3, 0.62, c, 0, 0.27, -0.06); box(0.44, 0.22, 0.2, DARK, 0, 0.25, -0.38);
      [-1, 1].forEach((a) => [-1, 1].forEach((k) => box(0.03, 0.55, 0.03, DARK, a * 0.2, 0.68, -0.05 + k * 0.2))); box(0.46, 0.03, 0.48, DARK, 0, 0.96, -0.05);
      box(0.2, 0.06, 0.2, DARK, 0, 0.45, -0.1); limb([0, 0.48, 0.08], [0, 0.6, 0.16], 0.012, 0.012, DARK);
      [-1, 1].forEach((k) => box(0.04, 1.05, 0.04, 0x6A7480, k * 0.15, 0.55, 0.3, SHINE)); box(0.34, 0.04, 0.04, 0x6A7480, 0, 1.05, 0.3, SHINE);
      [-1, 1].forEach((k) => box(0.06, 0.02, 0.42, 0x6A7480, k * 0.1, 0.32, 0.52, SHINE)); box(0.36, 0.08, 0.36, 0xC9A06A, 0, 0.37, 0.53); box(0.32, 0.26, 0.32, 0xC9A06A, 0, 0.54, 0.53); box(0.33, 0.04, 0.01, 0x9A7448, 0, 0.6, 0.69);
      [-1, 1].forEach((a) => { wheel(a * 0.24, 0.12, 0.15, 0.12, 0.09); wheel(a * 0.22, 0.09, -0.3, 0.09, 0.08); });
    };
    D.tractor = (sp) => {
      const c = sp.c;
      box(0.3, 0.26, 0.6, c, 0, 0.4, 0.15); box(0.28, 0.08, 0.02, DARK, 0, 0.36, 0.455); box(0.36, 0.1, 0.4, c, 0, 0.36, -0.25);
      [-1, 1].forEach((a) => [-1, 1].forEach((k) => box(0.03, 0.45, 0.03, DARK, a * 0.18, 0.66, -0.25 + k * 0.17))); box(0.44, 0.04, 0.44, c, 0, 0.9, -0.25);
      box(0.18, 0.06, 0.16, DARK, 0, 0.47, -0.28); limb([0, 0.48, -0.12], [0, 0.6, -0.04], 0.012, 0.012, DARK); limb([0.1, 0.52, 0.3], [0.1, 0.82, 0.3], 0.025, 0.025, DARK);
      [-1, 1].forEach((a) => { wheel(a * 0.3, 0.28, -0.25, 0.28, 0.14); wheel(a * 0.22, 0.14, 0.35, 0.14, 0.09); box(0.16, 0.03, 0.36, c, a * 0.3, 0.58, -0.25); });
    };
    D.moto = (sp) => {
      const c = sp.c, c2 = sp.c2;
      [0.38, -0.36].forEach((z) => wheel(0, 0.15, z, 0.15, 0.06));
      if (sp.scooter) {
        box(0.2, 0.05, 0.42, c, 0, 0.2, -0.02); ell(0.15, 0.13, 0.3, c, 0, 0.33, -0.25); box(0.22, 0.06, 0.26, c2, 0, 0.47, -0.22);
        const sh = box(0.24, 0.42, 0.06, c, 0, 0.42, 0.28); sh.rotation.x = -0.25; limb([0, 0.2, 0.38], [0, 0.66, 0.3], 0.02, 0.02, 0x9AA4AE); limb([-0.2, 0.68, 0.3], [0.2, 0.68, 0.3], 0.015, 0.015, DARK); ball(0.04, 0xFFF6C8, 0, 0.58, 0.33, glowO(0xFFF0A0, 1));
        return;
      }
      ell(0.12, 0.1, 0.18, c2, 0, 0.45, 0.1); box(0.14, 0.05, 0.3, DARK, 0, 0.44, -0.16); box(0.16, 0.14, 0.2, 0x6A7480, 0, 0.28, 0.0, SHINE);
      limb([0, 0.15, 0.38], [0, 0.58, 0.26], 0.02, 0.02, 0xC9CED3, SHINE); limb([0, 0.15, -0.36], [0, 0.3, 0.0], 0.02, 0.02, 0xC9CED3, SHINE); limb([-0.22, 0.6, 0.24], [0.22, 0.6, 0.24], 0.013, 0.013, DARK);
      ball(0.045, 0xFFF6C8, 0, 0.5, 0.32, glowO(0xFFF0A0, 1)); limb([0.08, 0.2, -0.05], [0.08, 0.25, -0.4], 0.025, 0.02, 0xC9CED3, SHINE);
      box(0.16, 0.03, 0.18, c2, 0, 0.32, 0.38);
    };
    D.bike = (sp) => {
      const c = sp.c;
      [0.32, -0.32].forEach((z) => { const t = put(new THREE.TorusGeometry(0.19, 0.016, 8, 24), DARK, 0, 0.2, z); t.rotation.y = Math.PI / 2; for (let i = 0; i < 6; i++) { const s = box(0.004, 0.36, 0.004, 0xC9CED3, 0, 0.2, z); s.rotation.x = (i / 6) * Math.PI; } });
      limb([0, 0.2, -0.32], [0, 0.48, -0.08], 0.014, 0.014, c); limb([0, 0.2, -0.32], [0, 0.22, 0.0], 0.014, 0.014, c); limb([0, 0.22, 0.0], [0, 0.48, -0.08], 0.014, 0.014, c);
      limb([0, 0.22, 0.0], [0, 0.5, 0.24], 0.014, 0.014, c); limb([0, 0.48, -0.08], [0, 0.5, 0.24], 0.014, 0.014, c); limb([0, 0.2, 0.32], [0, 0.6, 0.24], 0.012, 0.012, c);
      ell(0.06, 0.02, 0.1, DARK, 0, 0.53, -0.1); limb([-0.18, 0.62, 0.22], [0.18, 0.62, 0.22], 0.01, 0.01, DARK); box(0.12, 0.08, 0.1, 0xC9A06A, 0, 0.55, 0.34);
      put(new THREE.TorusGeometry(0.04, 0.01, 6, 12), 0x9AA4AE, 0.02, 0.22, 0.0).rotation.y = Math.PI / 2;
    };
    D.train = (sp) => {
      const c = sp.c, c2 = sp.c2;
      [-1, 1].forEach((k) => box(0.03, 0.03, 1.5, 0x9AA4AE, k * 0.17, 0.015, 0, SHINE)); for (let i = 0; i < 8; i++) box(0.5, 0.02, 0.07, 0x7A5232, 0, 0.005, -0.66 + i * 0.19);
      if (sp.bullet) {
        box(0.46, 0.4, 0.9, c, 0, 0.36, -0.22, { roughness: 0.3 }); ell(0.23, 0.2, 0.5, c, 0, 0.36, 0.24, { roughness: 0.3 });
        ell(0.15, 0.07, 0.18, GLASS, 0, 0.47, 0.42, GLS);
        [-1, 1].forEach((k) => { box(0.01, 0.05, 0.9, c2, k * 0.234, 0.28, -0.22); for (let i = 0; i < 5; i++) box(0.01, 0.1, 0.11, GLASS, k * 0.234, 0.43, -0.6 + i * 0.16, GLS); });
        [-1, 1].forEach((a) => [-0.55, 0.1].forEach((z) => wheel(a * 0.17, 0.08, z, 0.07, 0.05)));
        return;
      }
      box(0.46, 0.12, 1.2, c, 0, 0.2, 0); const bo = cyl(0.21, 0.21, 0.72, c, 0, 0.47, 0.22); bo.rotation.x = Math.PI / 2;
      cyl(0.2, 0.2, 0.02, c2, 0, 0.47, 0.59).rotation.x = Math.PI / 2; ball(0.05, 0xFFF6C8, 0, 0.6, 0.6, glowO(0xFFF0A0, 1));
      cyl(0.07, 0.05, 0.22, DARK, 0, 0.76, 0.42); cyl(0.09, 0.09, 0.04, DARK, 0, 0.88, 0.42); ball(0.06, 0xF2B632, 0, 0.7, 0.15, SHINE);
      for (let i = 0; i < 3; i++) ell(0.08 + i * 0.03, 0.06 + i * 0.02, 0.08 + i * 0.03, 0xE8E8E8, 0, 1.0 + i * 0.14, 0.42 - i * 0.12, { transparent: true, opacity: 0.7 });
      box(0.5, 0.5, 0.38, c2, 0, 0.55, -0.38); box(0.56, 0.05, 0.44, c, 0, 0.82, -0.38); [-1, 1].forEach((k) => box(0.01, 0.15, 0.16, GLASS, k * 0.255, 0.62, -0.36, GLS));
      const cc = put(new THREE.ConeGeometry(0.22, 0.2, 4), DARK, 0, 0.13, 0.66); cc.rotation.x = Math.PI / 2 + 0.3; cc.rotation.y = Math.PI / 4;
      [-1, 1].forEach((a) => { [0.32, 0.05, -0.22].forEach((z) => wheel(a * 0.2, 0.12, z, 0.12, 0.05, c2)); limb([a * 0.25, 0.12, 0.32], [a * 0.25, 0.12, -0.22], 0.012, 0.012, 0xC9CED3, SHINE); });
    };
    D.plane = (sp) => {
      const c = sp.c, c2 = sp.c2, y = 0.42;
      const f = cyl(0.13, 0.13, 1.1, c, 0, y, 0.02, { roughness: 0.3 }); f.rotation.x = Math.PI / 2;
      ell(0.13, 0.13, 0.2, c, 0, y, 0.57, { roughness: 0.3 }); ell(0.1, 0.05, 0.08, DARK, 0, y + 0.06, 0.62);
      limb([0, y, -0.53], [0, y + 0.08, -0.82], 0.13, 0.03, c);
      [-1, 1].forEach((k) => {
        const w = fin([[0, 0.12], [0.72, -0.18], [0.72, -0.27], [0, -0.12]], c, "xz", k * 0.1, y - 0.04, 0.02); w.scale.x = k;
        const e = cyl(0.055, 0.05, 0.22, c2, k * 0.38, y - 0.09, 0.08, SHINE); e.rotation.x = Math.PI / 2;
        const h = fin([[0, 0.05], [0.25, -0.08], [0.25, -0.13], [0, -0.06]], c, "xz", k * 0.02, y + 0.05, -0.72); h.scale.x = k;
        for (let i = 0; i < 7; i++) box(0.01, 0.035, 0.04, DARK, k * 0.128, y + 0.04, 0.38 - i * 0.12);
      });
      fin([[-0.62, 0], [-0.88, 0.32], [-0.78, 0.33], [-0.5, 0.02]], c2, "yz", 0, y + 0.08, -0.1);
      box(0.262, 0.04, 1.0, c2, 0, y - 0.02, 0.02);
      [[0, 0.45], [-0.13, -0.05], [0.13, -0.05]].forEach(([x, z]) => { limb([x, y - 0.1, z], [x, 0.06, z], 0.012, 0.012, 0x9AA4AE); wheel(x, 0.05, z, 0.05, 0.04); });
    };
    D.heli = (sp) => {
      const c = sp.c;
      ell(0.24, 0.24, 0.36, c, 0, 0.48, 0.02); ell(0.19, 0.17, 0.17, GLASS, 0, 0.52, 0.22, GLS);
      limb([0, 0.52, -0.25], [0, 0.6, -0.86], 0.075, 0.03, c); fin([[0, 0], [-0.12, 0.2], [-0.04, 0.2], [0.06, 0]], c, "yz", 0, 0.58, -0.82);
      [-1, 1].forEach((k) => { box(0.03, 0.03, 0.62, DARK, k * 0.2, 0.04, 0.02); limb([k * 0.12, 0.3, 0.12], [k * 0.2, 0.05, 0.14], 0.012, 0.012, DARK); limb([k * 0.12, 0.3, -0.12], [k * 0.2, 0.05, -0.12], 0.012, 0.012, DARK); });
      cyl(0.03, 0.03, 0.12, DARK, 0, 0.76, 0); const r = group(0, 0.83, 0); r.userData.spin = [0, 9, 0];
      inside(r, () => { box(1.3, 0.015, 0.07, DARK, 0, 0, 0); box(0.07, 0.015, 1.3, DARK, 0, 0, 0); ball(0.04, 0x9AA4AE, 0, 0.01, 0); });
      const tr = group(0.04, 0.62, -0.84); tr.userData.spin = [9, 0, 0]; inside(tr, () => { box(0.01, 0.26, 0.04, DARK, 0, 0, 0); box(0.01, 0.04, 0.26, DARK, 0, 0, 0); });
    };
    D.boat = (sp) => {
      const c = sp.c, c2 = sp.c2;
      const hull = new THREE.Shape(); [[-0.26, 0.48], [0.26, 0.48], [0.26, -0.18], [0, -0.58], [-0.26, -0.18]].forEach(([a, b], i) => (i ? hull.lineTo(a, b) : hull.moveTo(a, b)));
      const hm = put(new THREE.ExtrudeGeometry(hull, { depth: 0.24, bevelEnabled: false }), c, 0, 0.12, 0); hm.rotation.x = -Math.PI / 2;
      const st = put(new THREE.ExtrudeGeometry(hull, { depth: 0.05, bevelEnabled: false }), c2, 0, 0.18, 0); st.rotation.x = -Math.PI / 2; st.scale.set(1.02, 1.01, 1);
      box(0.4, 0.02, 0.5, 0xC9A06A, 0, 0.365, -0.15); const ws = box(0.4, 0.16, 0.02, GLASS, 0, 0.44, 0.1, GLS); ws.rotation.x = -0.4;
      box(0.18, 0.12, 0.16, 0xF4F5F2, 0.08, 0.43, -0.12); cyl(0.04, 0.04, 0.02, DARK, -0.06, 0.48, 0.0).rotation.x = -0.6;
      box(0.12, 0.22, 0.1, DARK, 0, 0.3, -0.55); limb([0, 0.25, -0.58], [0, 0.08, -0.6], 0.02, 0.02, DARK);
      [-1, 1].forEach((k) => { box(0.03, 0.04, 1.0, 0x6A7480, k * 0.2, 0.08, -0.05); wheel(k * 0.3, 0.07, -0.15, 0.07, 0.05); }); box(0.04, 0.04, 0.3, 0x6A7480, 0, 0.08, 0.55);
    };
    D.sub = (sp) => {
      const c = sp.c;
      [-0.3, 0.3].forEach((z) => { box(0.3, 0.12, 0.08, 0x7A5232, 0, 0.06, z); });
      ell(0.22, 0.22, 0.62, c, 0, 0.36, 0); box(0.14, 0.22, 0.3, c, 0, 0.62, -0.02); limb([0.03, 0.72, 0.05], [0.03, 0.92, 0.05], 0.015, 0.015, DARK); limb([0.03, 0.92, 0.05], [0.03, 0.92, 0.12], 0.015, 0.015, DARK);
      [-1, 1].forEach((k) => { for (let i = 0; i < 3; i++) { const p = cyl(0.045, 0.045, 0.02, GLASS, k * 0.205, 0.4, 0.25 - i * 0.2, GLS, 14); p.rotation.z = Math.PI / 2; put(new THREE.TorusGeometry(0.045, 0.01, 6, 14), 0xC9CED3, k * 0.21, 0.4, 0.25 - i * 0.2, SHINE).rotation.y = Math.PI / 2; } const fn = fin([[0, 0], [0.16, -0.04], [0.16, -0.1], [0, -0.1]], c, "xz", k * 0.06, 0.36, -0.5); fn.scale.x = k; });
      fin([[-0.5, 0], [-0.66, 0.16], [-0.6, 0.16], [-0.44, 0]], c, "yz", 0, 0.42, 0);
      const pr = group(0, 0.36, -0.64); pr.userData.spin = [0, 0, 6]; inside(pr, () => { for (let i = 0; i < 3; i++) { const b = ell(0.1, 0.03, 0.01, 0x9AA4AE, Math.cos(i * 2.1) * 0.07, Math.sin(i * 2.1) * 0.07, 0, SHINE); b.rotation.z = i * 2.1; } });
    };
    D.shuttle = () => {
      box(1.0, 0.1, 0.8, 0x6A7480, 0, 0.05, 0); box(0.08, 1.7, 0.08, 0xD9534F, -0.42, 0.95, -0.25); for (let i = 0; i < 5; i++) box(0.3, 0.03, 0.03, 0xD9534F, -0.3, 0.4 + i * 0.3, -0.25);
      cyl(0.17, 0.17, 1.2, 0xE07A2E, 0, 0.75, -0.08); put(new THREE.ConeGeometry(0.17, 0.3, 18), 0xE07A2E, 0, 1.5, -0.08);
      [-1, 1].forEach((k) => { cyl(0.065, 0.065, 1.1, WHITE, k * 0.24, 0.7, -0.08); put(new THREE.ConeGeometry(0.065, 0.16, 14), WHITE, k * 0.24, 1.33, -0.08); cyl(0.06, 0.08, 0.08, DARK, k * 0.24, 0.12, -0.08); });
      cyl(0.11, 0.12, 0.8, WHITE, 0, 0.72, 0.15); put(new THREE.ConeGeometry(0.11, 0.22, 16), WHITE, 0, 1.23, 0.15); put(new THREE.ConeGeometry(0.111, 0.1, 16), DARK, 0, 1.3, 0.15);
      box(0.12, 0.1, 0.06, DARK, 0, 1.08, 0.22); [-1, 1].forEach((k) => { const w = fin([[0, 0], [0.26, 0], [0.04, 0.42]], WHITE, "xy", k * 0.1, 0.32, 0.2); w.scale.x = k; });
      fin([[0, 0], [-0.16, 0.0], [-0.12, 0.24]], WHITE, "yz", 0, 0.7, 0.2);
      for (let i = 0; i < 3; i++) ell(0.1 + i * 0.04, 0.06, 0.1 + i * 0.04, 0xF2D23A, (i - 1) * 0.15, 0.12, 0.3, glowO(0xF29A3A, 0.9));
    };
    (D[sp.t] || D.biped)(sp);
    if (sp.s) g.scale.setScalar(sp.s);
    return g;
  }
  function spinners(root) { const out = []; root.traverse((o) => { if (o.userData.spin) out.push(o); }); return out; }
  function disposeScene(scene) { scene.traverse((o) => { o.geometry?.dispose?.(); if (o.material?.map) o.material.map.dispose(); if (o.isSprite) o.material.dispose(); }); }
  function textSprite(text, { size = 0.22, bg = "rgba(21,37,44,.82)", fg = "#fff", weight = 600 } = {}) {
    const c = document.createElement("canvas"), x = c.getContext("2d"), fs = 44;
    x.font = `${weight} ${fs}px "IBM Plex Sans KR", system-ui, sans-serif`;
    const w = Math.ceil(x.measureText(text).width) + 36, h = fs + 24;
    c.width = w; c.height = h;
    x.font = `${weight} ${fs}px "IBM Plex Sans KR", system-ui, sans-serif`;
    x.fillStyle = bg; const r = h / 2; x.beginPath(); x.moveTo(r, 0); x.arcTo(w, 0, w, h, r); x.arcTo(w, h, 0, h, r); x.arcTo(0, h, 0, 0, r); x.arcTo(0, 0, w, 0, r); x.fill();
    x.fillStyle = fg; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(text, w / 2, h / 2 + 2);
    const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 4;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true }));
    sp.scale.set(size * (w / h), size, 1);
    return sp;
  }
  function shadowDisc(r) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(r, 24), M(0x000000, { transparent: true, opacity: 0.12, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.006; return m;
  }

  /* ---------- Three.js construction site (stage 2) ---------- */
  let T3 = null;
  const SITE_H = 1.5;
  function initThree() {
    disposeThree();
    const host = $("#three-host");
    if (!window.THREE) { $("#three-empty").textContent = "이 기기에서는 3D를 불러오지 못했어요. 에너지는 위 막대에 모여요."; return; }
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ canvas: $("#three"), antialias: true, alpha: true }); }
    catch { $("#three-empty").textContent = "이 기기에서는 3D를 표시할 수 없어요. 에너지는 위 막대에 모여요."; return; }
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.outputEncoding = THREE.sRGBEncoding;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8796a8, 0.95));
    const sun = new THREE.DirectionalLight(0xffffff, 0.85); sun.position.set(3, 6, 5); scene.add(sun);
    const root = new THREE.Group(); scene.add(root);
    const ground = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.8, 0.2, 48), new THREE.MeshStandardMaterial({ color: groundColor(), roughness: 0.9 }));
    ground.position.y = -0.1; root.add(ground);
    const dirt = new THREE.Mesh(HATCH.includes(G?.world) ? new THREE.CylinderGeometry(0.85, 0.85, 0.03, 32) : new THREE.BoxGeometry(1.5, 0.03, 1.5), M(0xC9B48A)); dirt.position.y = 0.015; root.add(dirt);
    const site = new THREE.Group(); root.add(site);
    const world = G?.world || "main";
    let egg = null, lids = null;
    if (world === "room" || world === "car") {
      // 선물 상자(나의 방) · 차고(탈것 시장): 에너지가 모일수록 빛나며 들썩이고, 끝나면 뚜껑·셔터가 날아간다
      const glow = (c, e) => new THREE.MeshStandardMaterial({ color: c, emissive: e, emissiveIntensity: 0, roughness: 0.5 });
      if (world === "room") {
        dirt.material = M(0xC99A64);
        const rug = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.02, 32), M(0x7FB3D5)); rug.position.y = 0.04; site.add(rug);
        egg = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.62, 0.8), glow(0xF28CA6, 0xF25C8A)); egg.position.y = 0.36; site.add(egg);
        const rib = M(0xF3B12B);
        for (const [w, d] of [[0.14, 0.82], [0.82, 0.14]]) { const r = new THREE.Mesh(new THREE.BoxGeometry(w, 0.63, d), rib); egg.add(r); }
        const lid = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.14, 0.9), glow(0xF6A6C0, 0xF25C8A)); lid.position.y = 0.74; site.add(lid);
        for (const [w, d] of [[0.15, 0.92], [0.92, 0.15]]) { const r = new THREE.Mesh(new THREE.BoxGeometry(w, 0.15, d), rib); lid.add(r); }
        [-1, 1].forEach((k) => { const bow = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.035, 8, 16), rib); bow.position.set(k * 0.1, 0.14, 0); bow.rotation.y = k * 0.5; lid.add(bow); });
        lids = [[lid, 1], [egg, -1]];
      } else {
        dirt.material = M(0x5A6068);
        const frame = M(0x8C98A4);
        for (const x of [-0.5, 0.5]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.9, 0.8), frame); p.position.set(x, 0.45, 0); site.add(p); }
        const roof = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.12, 0.9), M(0xD9534F)); roof.position.y = 0.96; site.add(roof);
        const back = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.06), M(0x6A7480)); back.position.set(0, 0.45, -0.37); site.add(back);
        egg = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.86, 0.05), glow(0xC9D3DC, 0x4FB3E8)); egg.position.set(0, 0.45, 0.38); site.add(egg);
        for (let i = 0; i < 8; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.015, 0.02), M(0x8C98A4)); s.position.set(0, -0.38 + i * 0.105, 0.03); egg.add(s); }
        lids = [[egg, 1]];
      }
      const sign = textSprite("?", { size: 0.5, bg: "rgba(243,177,43,.95)", fg: "#1B1400", weight: 800 }); sign.position.set(0, SITE_H + 0.1, 0); site.add(sign);
    } else if (HATCH.includes(world)) {
      // 알 부화장: 에너지가 모일수록 빛 구슬이 알 둘레를 돌고, 알이 빛나며 흔들린다
      dirt.material = M({ dino: 0xB89A5A, sea: 0xEADFB8, mon: 0x9C9486 }[world]);
      const [shell, spot] = { dino: [0xF2E6C8, 0x9A6A3A], sea: [0xCDEFFF, 0x4FB3E8], mon: [0xFFFFFF, 0xB070F0] }[world];
      if (world === "dino") { const nest = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.14, 8, 22), M(0xC9A45A)); nest.rotation.x = Math.PI / 2; nest.position.y = 0.12; site.add(nest); }
      if (world === "sea") for (let k = 0; k < 7; k++) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.03, 0.6, 4), M(0x3E9E57)); w.position.set(Math.cos(k) * 0.62, 0.3, Math.sin(k) * 0.62); w.rotation.z = Math.sin(k * 3) * 0.3; site.add(w); }
      if (world === "mon") for (let k = 0; k < 8; k++) { const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.13, 0), M(0x8D8B85)); r.position.set(Math.cos(k * 0.785) * 0.55, 0.08, Math.sin(k * 0.785) * 0.55); r.scale.y = 0.7; site.add(r); }
      egg = new THREE.Mesh(new THREE.SphereGeometry(0.42, 26, 18), new THREE.MeshStandardMaterial({ color: shell, emissive: spot, emissiveIntensity: 0, roughness: 0.45, transparent: world === "sea", opacity: world === "sea" ? 0.88 : 1 }));
      egg.scale.set(1, 1.3, 1); egg.position.y = 0.58; site.add(egg);
      for (let k = 0; k < 14; k++) {
        const yv = 1 - (k / 13) * 1.7, r = Math.sqrt(Math.max(0, 1 - yv * yv)), a = k * 2.4;
        const d = new THREE.Mesh(new THREE.SphereGeometry(world === "mon" ? 0.05 : 0.06, 8, 6), M(spot)); d.position.set(Math.cos(a) * r * 0.42, yv * 0.42, Math.sin(a) * r * 0.42); d.scale.set(1, 0.5, 1); d.lookAt(0, 0, 0); egg.add(d);
      }
      const sign = textSprite("?", { size: 0.5, bg: "rgba(243,177,43,.95)", fg: "#1B1400", weight: 800 }); sign.position.set(0, SITE_H + 0.3, 0); site.add(sign);
    } else {
    // 비계(뼈대) + 물음표 간판: 에너지가 모일수록 블록이 쌓인다
    const pole = M(0xF5A524);
    [[-0.62, -0.62], [0.62, -0.62], [-0.62, 0.62], [0.62, 0.62]].forEach(([x, z]) => { const p = new THREE.Mesh(new THREE.BoxGeometry(0.05, SITE_H + 0.1, 0.05), pole); p.position.set(x, (SITE_H + 0.1) / 2, z); site.add(p); });
    for (const y of [SITE_H / 2, SITE_H + 0.05]) for (const [w, d, x, z] of [[1.29, 0.04, 0, -0.62], [1.29, 0.04, 0, 0.62], [0.04, 1.29, -0.62, 0], [0.04, 1.29, 0.62, 0]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, d), pole); b.position.set(x, y, z); site.add(b); }
    const sign = textSprite("?", { size: 0.5, bg: "rgba(243,177,43,.95)", fg: "#1B1400", weight: 800 }); sign.position.set(0, SITE_H + 0.45, 0); site.add(sign);
    }
    camera.position.set(0, 2.3, 4.6); camera.lookAt(0, 0.7, 0);
    T3 = { renderer, scene, camera, root, ground, site, egg, lids, shell: null, blocks: [], building: null, spins: [], rot: 0.5, dragging: null, raf: 0, last: performance.now(), host, busy: false };
    const resize = () => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
    T3.ro = new ResizeObserver(resize); T3.ro.observe(host); resize();
    host.onpointerdown = (e) => { T3.dragging = { x: e.clientX, rot: T3.rot, id: e.pointerId }; try { host.setPointerCapture(e.pointerId); } catch {} };
    host.onpointermove = (e) => { if (T3?.dragging && e.pointerId === T3.dragging.id) T3.rot = T3.dragging.rot + (e.clientX - T3.dragging.x) * 0.01; };
    host.onpointerup = host.onpointercancel = () => { if (T3) T3.dragging = null; };
    T3.mql = window.matchMedia("(prefers-color-scheme: dark)");
    T3.onTheme = () => { if (T3) T3.ground.material.color.set(groundColor()); };
    T3.mql.addEventListener?.("change", T3.onTheme);
    const loop = (now) => {
      if (!T3) return;
      T3.raf = requestAnimationFrame(loop);
      if ($("#stage2").hidden || $("#view-game").hidden) return;
      const dt = Math.min(0.05, (now - T3.last) / 1000); T3.last = now;
      if (!T3.dragging && !reduced()) T3.rot += dt * (T3.busy ? 1.2 : 0.18);
      T3.root.rotation.y = T3.rot;
      const t = now / 1000;
      if (T3.egg) {
        const fill = Math.min(1, T3.blocks.length / Math.max(1, G?.items.length || 1));
        T3.egg.material.emissiveIntensity = 0.55 * fill;
        T3.egg.rotation.z = reduced() || T3.lids ? 0 : Math.sin(t * (T3.busy ? 22 : 9)) * (T3.busy ? 0.12 : 0.05 * fill);
        if (T3.lids) T3.lids.forEach(([p]) => (p.material.emissiveIntensity = 0.55 * fill));
        if (T3.lids && T3.lids.length > 1) T3.lids[0][0].position.y = 0.74 + (reduced() ? 0 : Math.abs(Math.sin(t * (T3.busy ? 18 : 5))) * (T3.busy ? 0.08 : 0.04 * fill));
        T3.blocks.forEach((b) => { const a = t * 1.4 + (b.i / Math.max(1, T3.blocks.length)) * Math.PI * 2; b.mesh.position.set(Math.cos(a) * 0.82, 0.25 + (b.i / Math.max(1, G?.items.length || 1)) * 1.1, Math.sin(a) * 0.82); });
      }
      if (T3.shell) {
        const age = t - T3.shell.t0;
        for (const [m, dir] of T3.shell.parts) { m.position.y += dt * (dir > 0 ? 1.8 : -0.2); m.position.x += dt * dir * 0.6; m.rotation.z += dt * dir * 2.5; m.traverse((o) => o.material && (o.material.opacity = Math.max(0, 1 - age / 1.1))); }
        if (age > 1.2) { T3.shell.parts.forEach(([m]) => { T3.root.remove(m); m.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); }); T3.shell = null; }
      }
      for (const b of T3.blocks) {
        const age = t - b.t0;
        b.mesh.scale.setScalar(reduced() || age > 0.5 ? 1 : Math.max(0.001, easeOutBack(age / 0.5)));
        b.mesh.material.emissiveIntensity = 0.35 + 0.15 * Math.sin(t * 3 + b.i);
      }
      if (T3.building) {
        const age = t - T3.building.t0;
        T3.building.obj.scale.setScalar(T3.building.s * (reduced() || age > 0.7 ? 1 : Math.max(0.001, easeOutBack(age / 0.7))));
        if (T3.site.visible) { const s = Math.max(0, 1 - age / 0.35); T3.site.scale.setScalar(s); if (s <= 0) T3.site.visible = false; }
      }
      if (!reduced()) for (const s of T3.spins) { const [x, y, z] = s.userData.spin; s.rotation.x += x * dt; s.rotation.y += y * dt; s.rotation.z += z * dt; }
      renderer.render(scene, camera);
    };
    T3.raf = requestAnimationFrame(loop);
  }
  function addEnergyBlock() {
    if (!T3) return;
    const n = G.items.length, i = T3.blocks.length; if (i >= n) return;
    const h = SITE_H / n;
    if (T3.egg) {
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 9), new THREE.MeshStandardMaterial({ color: 0xFFD45C, emissive: 0xF3B12B, emissiveIntensity: 0.4, roughness: 0.4 }));
      orb.visible = T3.egg.visible; T3.root.add(orb); T3.blocks.push({ mesh: orb, i, t0: performance.now() / 1000 }); return;
    }
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.1, h * 0.86, 1.1), new THREE.MeshStandardMaterial({ color: 0xFFD45C, emissive: 0xF3B12B, emissiveIntensity: 0.4, transparent: true, opacity: 0.82, roughness: 0.4 }));
    mesh.position.y = h * i + h / 2;
    T3.site.add(mesh); T3.blocks.push({ mesh, i, t0: performance.now() / 1000 });
  }
  function setSiteBusy(v) { if (T3) T3.busy = v; }
  function showSiteBuilding(key) {
    if (!T3) return;
    if (T3.building) { T3.root.remove(T3.building.obj); disposeScene(T3.building.obj); }
    if (T3.lids && T3.egg.visible) {
      // 선물 상자 뚜껑·차고 셔터가 날아간다 (조각을 복제해 root에 띄운다)
      const parts = T3.lids.map(([src, dir]) => {
        const m = src.clone(true); m.traverse((o) => { if (o.material) { o.material = o.material.clone(); o.material.transparent = true; } }); src.visible = false;
        src.getWorldPosition(m.position); T3.root.worldToLocal(m.position); m.rotation.set(0, 0, 0); T3.root.add(m); return [m, dir];
      });
      T3.egg.visible = false; T3.blocks.forEach((b) => (b.mesh.visible = false));
      T3.shell = { parts, t0: performance.now() / 1000 };
    } else if (T3.egg && T3.egg.visible) {
      // 알이 위아래로 깨지며 날아간다
      T3.egg.visible = false;
      T3.blocks.forEach((b) => (b.mesh.visible = false));
      const parts = [[0, Math.PI / 2, 1], [Math.PI / 2, Math.PI / 2, -1]].map(([t0, tl, dir]) => {
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.42, 22, 10, 0, Math.PI * 2, t0, tl), T3.egg.material.clone());
        m.material.transparent = true; m.material.side = THREE.DoubleSide; m.scale.copy(T3.egg.scale); m.position.y = 0.58 + (dir > 0 ? 0.04 : 0); T3.root.add(m); return [m, dir];
      });
      T3.shell = { parts, t0: performance.now() / 1000 };
    }
    const obj = buildBuilding(key);
    const h = new THREE.Box3().setFromObject(obj).max.y; // 키 큰 기관(타워·등대)도 화면에 들어오게
    obj.scale.setScalar(0.001);
    T3.root.add(obj); T3.building = { obj, s: Math.min(1.6, 2.4 / Math.max(h, 0.1)), t0: performance.now() / 1000 }; T3.spins = spinners(obj);
  }
  function groundColor() { return new THREE.Color(cssVar("--line") || "#cfdad6"); }
  function disposeThree() {
    if (!T3) return;
    cancelAnimationFrame(T3.raf); T3.ro?.disconnect(); T3.mql?.removeEventListener?.("change", T3.onTheme);
    disposeScene(T3.scene); T3.ground.material.dispose(); T3.blocks.forEach((b) => b.mesh.material.dispose()); T3.egg?.material.dispose(); T3.shell?.parts.forEach(([m]) => m.traverse((o) => o.material?.dispose()));
    T3.renderer.dispose();
    const h = T3.host; h.onpointerdown = h.onpointermove = h.onpointerup = h.onpointercancel = null;
    T3 = null;
  }
  const easeOutBack = (x) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };

  /* ---------- 협동 빌딩 (추가자료 10): 학생마다 층을 올리고, 모든 반 빌딩이 한 마을에 선다 ---------- */
  const TW_COLORS = [0x5B8DEF, 0xF29A3A, 0x3DAA6D, 0xE5484D, 0x9B6BDE, 0x2EC4B6, 0xF2C23A, 0xF27AB8, 0x6C7A89, 0x8BC34A, 0xFF7F50, 0x4FB3E8];
  const twHex = (i) => "#" + TW_COLORS[i % TW_COLORS.length].toString(16).padStart(6, "0");
  let WIN_IMG = null;
  // 한 층짜리 창문 무늬(흰 바탕 → 재질 색이 그대로, 창은 어둡게). 층 수만큼 세로로 되풀이한다
  function winTex(floors, across = 3) {
    if (!WIN_IMG) {
      const c = document.createElement("canvas"); c.width = 64; c.height = 32; const x = c.getContext("2d");
      x.fillStyle = "#fff"; x.fillRect(0, 0, 64, 32); x.fillStyle = "#6E8496";
      for (let i = 0; i < 4; i++) x.fillRect(3 + i * 16, 7, 10, 18);
      x.fillStyle = "#d9d9d9"; x.fillRect(0, 30, 64, 2);
      WIN_IMG = c;
    }
    const t = new THREE.CanvasTexture(WIN_IMG); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(across / 4 * 1.33, floors); t.encoding = THREE.sRGBEncoding; return t;
  }
  function towerSeg(w, h, floors, color) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), new THREE.MeshStandardMaterial({ color, map: winTex(floors), roughness: 0.55, metalness: 0.05 }));
    return m;
  }
  // 현장에 올라가는 내 층: 바닥 + n층 + 지붕
  function buildTowerPiece(n) {
    const g = new THREE.Group(), fh = 0.2;
    const lob = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.16, 0.9), M(0xC9CED3)); lob.position.y = 0.08; g.add(lob);
    const s = towerSeg(0.72, n * fh, n, TW_COLORS[0]); s.material.color.set(0xF3B12B); s.position.y = 0.16 + (n * fh) / 2; g.add(s);
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.05, 0.78), M(0x2E3A46)); top.position.y = 0.16 + n * fh + 0.025; g.add(top);
    const lb = textSprite(`+${n}층`, { size: 0.28, bg: "rgba(243,177,43,.95)", fg: "#1B1400", weight: 800 }); lb.position.y = 0.16 + n * fh + 0.3; g.add(lb);
    return g;
  }
  let TOWER = null; // 반 → [{ name, building: "tower:n", time }]
  // 반마다 학생별 층 합계(먼저 올린 학생이 아래층) + 순위
  function towerStats() {
    const rows = Object.entries(TOWER || {}).map(([cls, list]) => {
      const by = new Map();
      [...list].sort((x, y) => String(x.time).localeCompare(String(y.time))).forEach((b) => { const k = b.name || "?"; by.set(k, (by.get(k) || 0) + towerN(b.building)); });
      const people = [...by].map(([name, floors], i) => ({ name, floors, color: i }));
      return { cls, people, total: people.reduce((s, p) => s + p.floors, 0) };
    }).filter((r) => r.total > 0);
    const rank = [...rows].sort((x, y) => y.total - x.total);
    rank.forEach((r, i) => (r.rank = i > 0 && rank[i - 1].total === r.total ? rank[i - 1].rank : i + 1));
    return rank;
  }
  const medal = (r) => ["🥇", "🥈", "🥉"][r - 1] || "";
  function buildTowerTown(labels = false) {
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x7d8c9c, 0.95));
    const sun = new THREE.DirectionalLight(0xffffff, 0.85); sun.position.set(4, 10, 6); scene.add(sun);
    const root = new THREE.Group(); scene.add(root);
    const stats = towerStats();
    // 자리는 학년·반 순서로 고정(순위가 바뀌어도 빌딩이 움직이지 않게), 높이로 순위가 보인다
    const order = [...stats].sort((x, y) => { const [ga, ca] = x.cls.split("-").map(Number), [gb, cb] = y.cls.split("-").map(Number); return ga - gb || ca - cb; });
    const n = Math.max(1, order.length), cols = Math.ceil(Math.sqrt(n * 1.5)), rows = Math.ceil(n / cols), S = 1.7;
    const w = (cols - 1) * S, d = (rows - 1) * S, half = Math.max(w, d) / 2 + 1.1;
    // 가장 높은 빌딩이 마을 폭의 0.9배쯤 되게 층 높이를 맞춘다 (한 화면에 다 들어오게)
    const maxT = Math.max(1, ...stats.map((r) => r.total)), fh = Math.min(0.14, Math.max(2.5, half * 1.8) / maxT);
    const at = (geo, c, x, y, z, o) => { const m = new THREE.Mesh(geo, typeof c === "number" ? M(c, o) : c); m.position.set(x, y, z); root.add(m); return m; };
    at(new THREE.BoxGeometry(w + 2.2, 0.24, d + 2.2), 0x8C7A5B, 0, -0.12, 0);
    at(new THREE.BoxGeometry(w + 2.0, 0.02, d + 2.0), 0x6A7078, 0, 0.01, 0);
    order.forEach((r, i) => {
      const x = (i % cols) * S - w / 2, z = Math.floor(i / cols) * S - d / 2;
      at(new THREE.BoxGeometry(1.25, 0.04, 1.25), 0xD9D2C2, x, 0.04, z);
      at(new THREE.BoxGeometry(0.96, 0.24, 0.96), 0xE8E2D4, x, 0.18, z); at(new THREE.BoxGeometry(0.22, 0.16, 0.01), 0x6FB8EA, x, 0.14, z + 0.485, { metalness: 0.3 });
      let y = 0.3;
      r.people.forEach((p) => { const h = p.floors * fh; const s = towerSeg(0.84, h - 0.004, p.floors, TW_COLORS[p.color % TW_COLORS.length]); s.position.set(x, y + h / 2, z); root.add(s); y += h; });
      at(new THREE.BoxGeometry(0.9, 0.06, 0.9), 0x2E3A46, x, y + 0.03, z);
      at(new THREE.CylinderGeometry(0.012, 0.02, 0.4, 6), CL.gray, x, y + 0.26, z);
      if (r.rank === 1) {
        at(new THREE.CylinderGeometry(0.3, 0.34, 0.12, 8), 0xF2B632, x, y + 0.12, z, { metalness: 0.6, roughness: 0.3 });
        for (let k = 0; k < 5; k++) { const ang = (k / 5) * Math.PI * 2; at(new THREE.ConeGeometry(0.06, 0.18, 6), 0xF2B632, x + Math.cos(ang) * 0.26, y + 0.26, z + Math.sin(ang) * 0.26, { metalness: 0.6, roughness: 0.3 }); }
      }
      const lb = textSprite(`${medal(r.rank) ? medal(r.rank) + " " : ""}${clsLabel(r.cls)} ${r.total}층`, { size: labels ? 0.3 : 0.4, bg: r.rank === 1 ? "rgba(214,150,20,.95)" : "rgba(36,72,216,.95)", weight: 700 });
      lb.position.set(x, y + (r.rank === 1 ? 0.75 : 0.6), z); root.add(lb);
    });
    // 길가 나무
    for (let i = 0; i <= cols; i++) for (let j = 0; j <= rows; j++) {
      if ((i + j) % 2) continue;
      const x = i * S - w / 2 - S / 2, z = j * S - d / 2 - S / 2;
      at(new THREE.CylinderGeometry(0.03, 0.04, 0.16, 6), CL.wood, x, 0.1, z); at(new THREE.ConeGeometry(0.14, 0.32, 7), 0x3E9E57, x, 0.33, z);
    }
    const H = 0.3 + maxT * fh;
    root.position.y = -H * 0.5;
    return { scene, root, half: Math.max(half, H * 1.05), spins: [] };
  }

  /* ======================================================
     VILLAGE — 반마다 마을 하나, 기관 = 학생이 끝낸 활동 1세트
     ====================================================== */
  const LOT = 1.6;
  const LEVELS = [[0, "빈 땅"], [1, "새싹 마을"], [5, "작은 마을"], [10, "읍내"], [20, "소도시"], [35, "도시"], [60, "대도시"]];
  const levelOf = (n) => LEVELS.filter(([m]) => n >= m).pop()[1];
  // "기관 40개 · 🦖 12 · 🐠 3" — 본섬 기관 수로 마을 등급을 정한다
  function countText(list) {
    const c = { main: 0 }; ISLES.forEach((w) => (c[w] = 0)); list.forEach((b) => { const w = worldOf(b.building); if (w in c) c[w]++; });
    return [`${levelOf(c.main)} · 기관 ${c.main}개`, ...ISLES.filter((w) => c[w]).map((w) => `${WORLDS[w].emo} ${WORLDS[w].noun} ${c[w]}`)].join(" · ");
  }
  // 가운데 광장(0,0)에서 바깥으로 한 칸씩 나선형으로 자리를 채운다
  function lotCells(count) {
    const cells = [];
    for (let ring = 1; cells.length < count; ring++) {
      const ringCells = [];
      for (let i = -ring; i <= ring; i++) for (let j = -ring; j <= ring; j++) if (Math.max(Math.abs(i), Math.abs(j)) === ring) ringCells.push([i, j]);
      ringCells.sort((a, b) => Math.atan2(a[1], a[0]) - Math.atan2(b[1], b[0]));
      cells.push(...ringCells);
    }
    return cells.slice(0, count);
  }
  const rand = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  // 섬 하나. 자리는 어느 섬이든 광장(0,0)에서 나선형으로 채우고, 땅·장식·높이만 다르다
  //   main: 본섬 마을(예전 모습 그대로) · dino: 정글과 화산 · sea: 물속으로 내려간 모래 바닥 · mon: 가운데가 높은 계단식 산
  function buildIsland(world, cls, list, labels) {
    const grp = new THREE.Group(), spins = [];
    const at = (geo, c, x, y, z, o) => { const m = new THREE.Mesh(geo, typeof c === "number" ? M(c, o) : c); m.position.set(x, y, z); grp.add(m); return m; };
    const n = list.length;
    const ring = n ? Math.max(1, ...lotCells(n).map(([i, j]) => Math.max(Math.abs(i), Math.abs(j)))) : 1;
    const half = (ring + 0.5) * LOT + 0.35;
    const cellsAll = [];
    for (let i = -ring; i <= ring; i++) for (let j = -ring; j <= ring; j++) cellsAll.push([i, j]);
    const used = lotCells(n);
    const usedKey = new Set(used.map(([i, j]) => i + "," + j));
    const rnd = rand(([...String(world === "main" ? cls : cls + world)].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 2147483646) + 1);
    const floor = world === "sea" ? -1.15 : 0;                                            // 바닷속은 물 아래로
    const lotY = (i, j) => floor + (world === "mon" ? (ring + 1 - Math.max(Math.abs(i), Math.abs(j))) * 0.3 : 0); // 산은 가운데가 높다
    const pine = (x, y, z, s, c = 0x3E9E57) => { at(new THREE.CylinderGeometry(0.03 * s, 0.04 * s, 0.16 * s, 6), CL.wood, x, y + 0.08 * s, z); at(new THREE.ConeGeometry(0.15 * s, 0.34 * s, 7), c, x, y + 0.33 * s, z); };
    const palm = (x, y, z, s) => {
      const tr = at(new THREE.CylinderGeometry(0.025 * s, 0.04 * s, 0.5 * s, 6), 0x9A7448, x, y + 0.25 * s, z); tr.rotation.z = 0.15;
      for (let k = 0; k < 5; k++) { const lf = at(new THREE.ConeGeometry(0.05 * s, 0.32 * s, 4), 0x3E9E57, x + 0.04 * s + Math.cos(k * 1.26) * 0.12 * s, y + 0.5 * s, z + Math.sin(k * 1.26) * 0.12 * s); lf.rotation.set(Math.sin(k * 1.26) * 1.2, 0, -Math.cos(k * 1.26) * 1.2); }
    };
    const fern = (x, y, z, s) => { for (let k = 0; k < 5; k++) { const lf = at(new THREE.ConeGeometry(0.04 * s, 0.24 * s, 4), 0x2F8A45, x, y + 0.08 * s, z); lf.rotation.set(Math.sin(k * 1.26) * 0.8, 0, -Math.cos(k * 1.26) * 0.8); } };
    const coral = (x, y, z, s) => {
      const col = [0xF27AB8, 0xF29A3A, 0xB070F0, 0xF2D23A][Math.floor(rnd() * 4)];
      for (let k = 0; k < 4; k++) { const b = at(new THREE.CylinderGeometry(0.012 * s, 0.025 * s, 0.26 * s, 5), col, x + (rnd() - 0.5) * 0.12, y + 0.12 * s, z + (rnd() - 0.5) * 0.12); b.rotation.set((rnd() - 0.5) * 0.9, 0, (rnd() - 0.5) * 0.9); }
    };
    const weed = (x, y, z, s) => { for (let k = 0; k < 3; k++) { const b = at(new THREE.CylinderGeometry(0.008, 0.02, 0.45 * s, 4), 0x3E9E57, x + k * 0.04, y + 0.22 * s, z); b.rotation.z = (k - 1) * 0.25; } };
    const stone = (x, y, z, s, c = 0x9C9486) => { const r = at(new THREE.DodecahedronGeometry(0.09 * s, 0), c, x, y + 0.04 * s, z); r.scale.y = 0.6; };
    const cushion = (x, y, z, s) => { const m = at(new THREE.SphereGeometry(0.12 * s, 12, 8), [0xF6A6C8, 0x7FB3D5, 0xF2D23A, 0xB8E0A0][Math.floor(rnd() * 4)], x, y + 0.04 * s, z); m.scale.y = 0.35; };
    const blocks = (x, y, z, s) => { for (let k = 0; k < 3; k++) at(new THREE.BoxGeometry(0.09 * s, 0.09 * s, 0.09 * s), [0xE5484D, 0x4A9AE8, 0xF2D23A, 0x3DAA6D][Math.floor(rnd() * 4)], x + (k === 2 ? 0.045 : k * 0.1) * s, y + (k === 2 ? 0.135 : 0.045) * s, z).rotation.y = rnd(); };
    const books = (x, y, z, s) => { for (let k = 0; k < 3; k++) at(new THREE.BoxGeometry(0.2 * s, 0.04 * s, 0.14 * s), [0xE5484D, 0x4A9AE8, 0x3DAA6D, 0x7A4FD1][Math.floor(rnd() * 4)], x, y + (0.02 + k * 0.04) * s, z).rotation.y = (rnd() - 0.5) * 0.6; };
    const cone = (x, y, z, s) => { at(new THREE.BoxGeometry(0.14 * s, 0.02, 0.14 * s), 0xF28C28, x, y + 0.01, z); at(new THREE.ConeGeometry(0.05 * s, 0.2 * s, 10), 0xF28C28, x, y + 0.1 * s, z); at(new THREE.CylinderGeometry(0.028 * s, 0.036 * s, 0.035 * s, 10), 0xF4F5F2, x, y + 0.1 * s, z); };
    const tires = (x, y, z, s) => { const k = 1 + Math.floor(rnd() * 3); for (let t = 0; t < k; t++) { const m = at(new THREE.TorusGeometry(0.08 * s, 0.035 * s, 8, 16), 0x2A2A30, x, y + (0.035 + t * 0.07) * s, z); m.rotation.x = Math.PI / 2; } };
    const flower = (x, y, z) => { at(new THREE.CylinderGeometry(0.006, 0.006, 0.08, 4), 0x3E9E57, x, y + 0.04, z); at(new THREE.SphereGeometry(0.025, 6, 5), [0xF6A6C8, 0xF2D23A, 0xFFFFFF][Math.floor(rnd() * 3)], x, y + 0.09, z); };

    // 땅
    const BASE = { main: [0x8C7A5B, 0x9AA1A8, 0x6CBF6A, 0xE2D9C6], dino: [0x5E4A32, 0x4E7A3A, 0x6BAF4F, 0x8A6E4A], sea: [0x2B6E9A, 0xC9B27A, 0xD4BE86, 0xE6D6A8], mon: [0x8C8678, 0x8C8678, 0x8CCB6A, 0xF4F8FA], room: [0x8A6A4A, 0xB98A58, 0xD9AE78, 0x7FB3D5], car: [0x3E434A, 0x50565E, 0x646A72, 0xF2C23A] }[world];
    if (world !== "mon") {
      at(new THREE.BoxGeometry(half * 2, 0.24, half * 2), BASE[0], 0, floor - 0.12, 0);
      at(new THREE.BoxGeometry(half * 2 - 0.2, 0.02, half * 2 - 0.2), BASE[1], 0, floor + 0.01, 0);
    } else at(new THREE.BoxGeometry(half * 2, 0.24, half * 2), BASE[0], 0, -0.12, 0);
    for (const [i, j] of cellsAll) {
      const x = i * LOT, z = j * LOT, y = lotY(i, j), center = i === 0 && j === 0;
      if (world === "mon") {
        // 계단 한 칸: 바위 기둥 + 풀(가운데 꼭대기는 눈)
        at(new THREE.BoxGeometry(LOT, y + 0.02, LOT), BASE[0], x, (y + 0.02) / 2 - 0.0, z);
        at(new THREE.BoxGeometry(LOT - 0.06, 0.05, LOT - 0.06), center ? BASE[3] : BASE[2], x, y + 0.03, z);
      } else at(new THREE.BoxGeometry(LOT - 0.34, 0.04, LOT - 0.34), center ? BASE[3] : BASE[2], x, y + 0.04, z);
      if (world === "car" && !center) [-1, 1].forEach((s) => at(new THREE.BoxGeometry(0.035, 0.012, LOT - 0.42), 0xF4F5F2, x + s * (LOT / 2 - 0.2), y + 0.066, z));
      if (center || usedKey.has(i + "," + j)) continue;
      // 빈 땅 장식
      const k = 1 + Math.floor(rnd() * 3);
      for (let t = 0; t < k; t++) {
        const tx = x + (rnd() - 0.5) * 0.8, tz = z + (rnd() - 0.5) * 0.8, s = 0.8 + rnd() * 0.6, ty = y + 0.06;
        if (world === "main") pine(tx, ty, tz, s);
        if (world === "dino") (rnd() < 0.5 ? palm : fern)(tx, ty, tz, s);
        if (world === "sea") (rnd() < 0.55 ? coral : rnd() < 0.6 ? weed : stone)(tx, ty, tz, s, 0xB9A98A);
        if (world === "mon") (rnd() < 0.4 ? pine : rnd() < 0.5 ? stone : flower)(tx, ty, tz, s * 0.8);
        if (world === "room") (rnd() < 0.4 ? cushion : rnd() < 0.5 ? blocks : books)(tx, ty, tz, s);
        if (world === "car") (rnd() < 0.55 ? cone : tires)(tx, ty, tz, s);
      }
    }
    // 가운데 광장: 본섬은 분수+반 깃발, 다른 섬은 상징물+섬 이름
    const cy = lotY(0, 0);
    if (world === "main") {
      at(new THREE.CylinderGeometry(0.34, 0.38, 0.12, 20), CL.stone, 0, 0.12, 0);
      at(new THREE.CylinderGeometry(0.29, 0.29, 0.02, 20), 0x4FB3E8, 0, 0.18, 0, { metalness: 0.2, roughness: 0.2 });
      at(new THREE.CylinderGeometry(0.015, 0.015, 1.1, 6), CL.gray, 0, 0.6, 0);
    }
    if (world === "dino") {
      at(new THREE.ConeGeometry(0.62, 0.9, 9), 0x6E5A44, 0, 0.5, 0);
      at(new THREE.CylinderGeometry(0.16, 0.2, 0.06, 9), 0xF0703A, 0, 0.93, 0, { emissive: 0xF05A1A, emissiveIntensity: 0.8 });
      for (let k = 0; k < 3; k++) at(new THREE.SphereGeometry(0.07 + k * 0.03, 8, 6), 0xC9C2B8, 0.05 * k, 1.05 + k * 0.14, -0.04 * k, { transparent: true, opacity: 0.7 });
    }
    if (world === "sea") {
      const sh = at(new THREE.SphereGeometry(0.4, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0xF2B8C8, 0, cy + 0.06, -0.05); sh.scale.y = 0.35;
      const lid = at(new THREE.SphereGeometry(0.4, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0xF6C8D6, 0, cy + 0.12, -0.3); lid.scale.y = 0.35; lid.rotation.x = -1.1;
      at(new THREE.SphereGeometry(0.12, 16, 12), 0xF8F4FF, 0, cy + 0.22, 0.0, { emissive: 0xE8E0FF, emissiveIntensity: 0.6, metalness: 0.3, roughness: 0.2 });
    }
    if (world === "mon") {
      at(new THREE.ConeGeometry(0.5, 0.9, 8), 0x9C9486, 0, cy + 0.5, 0);
      at(new THREE.ConeGeometry(0.26, 0.36, 8), 0xF4F8FA, 0, cy + 0.78, 0);
      at(new THREE.CylinderGeometry(0.012, 0.012, 0.4, 6), CL.gray, 0, cy + 1.1, 0);
    }
    if (world === "room") {
      at(new THREE.CylinderGeometry(0.55, 0.55, 0.02, 28), 0x7FB3D5, 0, 0.07, 0); at(new THREE.CylinderGeometry(0.4, 0.4, 0.022, 28), 0xF4F0E8, 0, 0.075, 0);
      at(new THREE.BoxGeometry(0.42, 0.26, 0.3), 0xF28CA6, 0, 0.21, 0); at(new THREE.BoxGeometry(0.46, 0.06, 0.34), 0xF6A6C0, 0, 0.36, 0); at(new THREE.BoxGeometry(0.08, 0.27, 0.31), 0xF3B12B, 0, 0.21, 0);
      const bear = at(new THREE.SphereGeometry(0.09, 12, 10), 0xC98A5A, 0.05, 0.45, 0); [-1, 1].forEach((k) => at(new THREE.SphereGeometry(0.035, 8, 6), 0xC98A5A, 0.05 + k * 0.065, 0.53, 0));
    }
    if (world === "car") {
      at(new THREE.BoxGeometry(0.5, 0.36, 0.4), 0xF4F5F2, 0, 0.24, 0); at(new THREE.BoxGeometry(0.56, 0.05, 0.46), 0xE5484D, 0, 0.44, 0); at(new THREE.BoxGeometry(0.3, 0.16, 0.01), 0x6FB8EA, 0, 0.28, 0.205, { metalness: 0.3 });
      at(new THREE.CylinderGeometry(0.015, 0.015, 1.1, 6), CL.gray, 0.3, 0.6, 0.25);
      [0xE5484D, 0xF2D23A, 0x2F6FE8, 0x3DAA6D].forEach((col, k) => { const f = at(new THREE.ConeGeometry(0.06, 0.16, 3), col, 0.3 - 0.1 - k * 0.12, 1.08 - k * 0.1, 0.25); f.rotation.z = Math.PI / 2; });
    }
    const signY = { main: labels ? 1.35 : 1.5, dino: 1.55, sea: labels ? 0.45 : 0.6, mon: cy + 1.45, room: labels ? 1.0 : 1.15, car: 1.45 }[world];
    const W = W_(world);
    const flag = textSprite(world === "main" ? clsLabel(cls) : `${W.emo} ${W.name}`, { size: labels ? 0.3 : 0.36, bg: world === "main" ? "rgba(36,72,216,.95)" : { dino: "rgba(94,74,50,.95)", sea: "rgba(23,110,170,.95)", mon: "rgba(90,70,150,.95)", room: "rgba(196,90,130,.95)", car: "rgba(62,67,74,.95)" }[world], weight: 700 });
    flag.position.set(0, signY, 0); grp.add(flag);
    // 기관·생물
    list.forEach((b, idx) => {
      const [i, j] = used[idx]; const x = i * LOT, z = j * LOT, y = lotY(i, j) + (world === "mon" ? 0.05 : 0.06);
      const o = buildBuilding(b.building);
      o.rotation.y = Math.abs(i) >= Math.abs(j) ? (i > 0 ? -Math.PI / 2 : Math.PI / 2) : (j > 0 ? Math.PI : 0);
      o.position.set(x, y, z); grp.add(o); spins.push(...spinners(o));
      const sh = shadowDisc(0.62); sh.position.set(x, y + 0.005, z); grp.add(sh);
      if (labels) { const lb = textSprite(b.name || "", { size: 0.2 }); const bb = new THREE.Box3().setFromObject(o); lb.position.set(x, bb.max.y + 0.2, z); grp.add(lb); }
    });
    // 나의 방: 낮은 벽 두 면(창문·액자) — 방 안을 들여다보는 느낌
    if (world === "room") {
      const WH = 0.62, wall = 0xF4E6D0;
      at(new THREE.BoxGeometry(half * 2, WH, 0.08), wall, 0, WH / 2, -half + 0.04); at(new THREE.BoxGeometry(0.08, WH, half * 2), wall, -half + 0.04, WH / 2, 0);
      at(new THREE.BoxGeometry(half * 2, 0.06, 0.1), 0x8A6A4A, 0, 0.03, -half + 0.05); at(new THREE.BoxGeometry(0.1, 0.06, half * 2), 0x8A6A4A, -half + 0.05, 0.03, 0);
      at(new THREE.BoxGeometry(0.7, 0.34, 0.02), 0x9FD8F2, 0.4, 0.36, -half + 0.09, { metalness: 0.3, roughness: 0.2 }); at(new THREE.BoxGeometry(0.78, 0.04, 0.05), 0xFFFFFF, 0.4, 0.17, -half + 0.1);
      at(new THREE.BoxGeometry(0.02, 0.3, 0.42), 0xF2B632, -half + 0.09, 0.36, 0.3); at(new THREE.BoxGeometry(0.022, 0.24, 0.36), 0x7FB3D5, -half + 0.1, 0.36, 0.3);
    }
    // 바닷속: 위를 덮는 물
    if (world === "sea") {
      at(new THREE.BoxGeometry(half * 2, -floor - 0.04, half * 2), 0x1F7FC8, 0, floor / 2 - 0.02, 0, { transparent: true, opacity: 0.3, depthWrite: false, roughness: 0.1, side: THREE.BackSide });
      at(new THREE.BoxGeometry(half * 2, 0.01, half * 2), 0x6FC8F0, 0, -0.045, 0, { transparent: true, opacity: 0.22, depthWrite: false, roughness: 0.1 });
      for (let k = 0; k < 14; k++) at(new THREE.SphereGeometry(0.03 + rnd() * 0.04, 8, 6), 0xDDF4FF, (rnd() - 0.5) * half * 1.8, floor + 0.3 + rnd() * 0.8, (rnd() - 0.5) * half * 1.8, { transparent: true, opacity: 0.55 });
      const rim = 0xEADFB8;
      for (const [w, d, x, z] of [[half * 2 + 0.2, 0.1, 0, -half - 0.05], [half * 2 + 0.2, 0.1, 0, half + 0.05], [0.1, half * 2, -half - 0.05, 0], [0.1, half * 2, half + 0.05, 0]]) at(new THREE.BoxGeometry(w, 0.1, d), rim, x, -0.06, z);
    }
    return { grp, half, spins };
  }
  function buildVillage(cls, list, { labels = false } = {}) {
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x7d8c9c, 0.95));
    const sun = new THREE.DirectionalLight(0xffffff, 0.85); sun.position.set(4, 8, 6); scene.add(sun);
    const root = new THREE.Group(); scene.add(root);
    const byWorld = { main: [] }; ISLES.forEach((w) => (byWorld[w] = []));
    list.forEach((b) => byWorld[worldOf(b.building)]?.push(b));
    const main = buildIsland("main", cls, byWorld.main, labels);
    const spins = [...main.spins];
    const others = ISLES.filter((w) => byWorld[w].length);
    if (!others.length) { root.add(main.grp); return { scene, root, half: main.half, spins }; } // 섬이 없으면 예전 모습 그대로
    // 섬 군도: 본섬 오른쪽 = 공룡섬, 뒤 = 바닷속 왕국, 왼쪽 = 몬스터산, 앞 = 나의 방, 오른쪽 앞 = 탈것 시장. 다리로 잇고 바다를 깐다
    const content = new THREE.Group(); root.add(content); content.add(main.grp);
    const DIR = { dino: [1, 0], sea: [0, -1], mon: [-1, 0], room: [0, 1], car: [1, 1] }, GAP = 1.2;
    let [x0, x1, z0, z1] = [-main.half, main.half, -main.half, main.half];
    const holes = [], halves = {};
    // 나무 다리 + 난간: (ax,az) → (bx,bz)
    const bridge = (ax, az, bx, bz) => {
      const g = new THREE.Group(), len = Math.hypot(bx - ax, bz - az) + 0.3;
      g.position.set((ax + bx) / 2, 0, (az + bz) / 2); g.rotation.y = -Math.atan2(bz - az, bx - ax); content.add(g);
      const add = (w, h, d, c, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M(c)); m.position.set(x, y, z); g.add(m); };
      add(len, 0.05, 0.5, 0xA87A4A, 0, 0.02, 0);
      for (const s of [-1, 1]) { add(len, 0.03, 0.03, 0x7A5232, 0, 0.2, s * 0.24); for (const t of [-0.45, 0, 0.45]) add(0.035, 0.18, 0.035, 0x7A5232, t * len, 0.11, s * 0.24); }
    };
    for (const w of [...others.filter((w) => w !== "car"), ...others.filter((w) => w === "car")]) {
      const isl = buildIsland(w, cls, byWorld[w], labels), [dx, dz] = DIR[w];
      halves[w] = isl.half;
      if (dx && dz) {
        // 대각선 섬: 이웃 섬(공룡섬·나의 방)과 겹치지 않게 조금 더 멀리
        const a = Math.max(main.half, halves.dino || 0, halves.room || 0) + GAP + isl.half;
        isl.grp.position.set(dx * a, 0, dz * a);
        x0 = Math.min(x0, dx * a - isl.half); x1 = Math.max(x1, dx * a + isl.half); z0 = Math.min(z0, dz * a - isl.half); z1 = Math.max(z1, dz * a + isl.half);
        const p = main.half - 0.25, q = a - isl.half + 0.25;
        bridge(dx * p, dz * p, dx * q, dz * q);
      } else {
        const d = main.half + GAP + isl.half;
        isl.grp.position.set(dx * d, 0, dz * d);
        x0 = Math.min(x0, dx * d - isl.half); x1 = Math.max(x1, dx * d + isl.half); z0 = Math.min(z0, dz * d - isl.half); z1 = Math.max(z1, dz * d + isl.half);
        if (w === "sea") holes.push([dx * d, dz * d, isl.half + 0.1]);
        bridge(dx * main.half, dz * main.half, dx * (d - isl.half), dz * (d - isl.half));
      }
      content.add(isl.grp); spins.push(...isl.spins);
    }
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    content.position.set(-cx, 0, -cz);
    // 바다(바닷속 왕국 자리는 구멍을 뚫어 물속이 보이게). 모양 (a,b) → 바닥 (x=a, z=-b)
    const m = 1.6, sh = new THREE.Shape();
    sh.moveTo(x0 - m, -(z0 - m)); sh.lineTo(x1 + m, -(z0 - m)); sh.lineTo(x1 + m, -(z1 + m)); sh.lineTo(x0 - m, -(z1 + m)); sh.closePath();
    for (const [hx, hz, hh] of holes) { const p = new THREE.Path(); p.moveTo(hx - hh, -(hz - hh)); p.lineTo(hx - hh, -(hz + hh)); p.lineTo(hx + hh, -(hz + hh)); p.lineTo(hx + hh, -(hz - hh)); p.closePath(); sh.holes.push(p); }
    const sea = new THREE.Mesh(new THREE.ShapeGeometry(sh), M(0x5DB7E3, { transparent: true, opacity: 0.92, roughness: 0.3, metalness: 0.1 }));
    sea.rotation.x = -Math.PI / 2; sea.position.y = -0.1; content.add(sea);
    return { scene, root, half: Math.max(x1 - x0, z1 - z0) / 2 + 0.3, spins };
  }
  const TILT = Math.atan2(0.62, 0.78);
  const frameDistance = (half, aspect) => ((half * 2.6 + 1.2) / Math.min(1.25, Math.max(0.7, aspect))) * Math.hypot(0.62, 0.78);
  function frameCamera(camera, half, aspect) {
    const d = frameDistance(half, aspect);
    camera.position.set(0, d * Math.sin(TILT), d * Math.cos(TILT)); camera.lookAt(0, 0, 0);
  }

  let VIL = null; // 반별 데이터
  // 시트가 "2-3"을 날짜로 바꿔 보낸 경우("Tue Feb 03 2026 …", "2026-02-02T15:00…")도 "2-3"으로 되돌린다.
  function normCls(k) {
    if (/^\d+-\d+$/.test(k)) return k;
    const m = String(k).match(/^\w{3} (\w{3}) (\d{1,2}) \d{4}/);
    if (m) { const mo = "JanFebMarAprMayJunJulAugSepOctNovDec".indexOf(m[1]) / 3 + 1; if (mo > 0) return `${mo}-${Number(m[2])}`; }
    const d = new Date(k); return isNaN(d) ? k : `${d.getMonth() + 1}-${d.getDate()}`;
  }
  function normClasses(c) { const o = {}; Object.entries(c).forEach(([k, v]) => { const n = normCls(k); (o[n] = o[n] || []).push(...v); }); return o; }
  let VD = null;  // 크게 보기 렌더러
  async function loadVillage(openCls) {
    const st = $("#village-status");
    if (!API.ready()) { st.textContent = "구글 시트가 연결되면 마을을 볼 수 있어요."; return; }
    setStatus("#village-status", `<span class="spin"></span> 마을을 불러오는 중…`);
    try {
      const j = await API.get({ action: "village" });
      if (!j.classes) throw new Error("선생님이 시트 코드를 새 버전으로 바꿔야 마을이 보여요.");
      VIL = normClasses(j.classes); TOWER = {};
      for (const k of Object.keys(VIL)) {
        const t = VIL[k].filter((b) => isTower(b.building));
        if (t.length) TOWER[k] = t;
        VIL[k] = VIL[k].filter((b) => !isTower(b.building));
        if (!VIL[k].length) delete VIL[k];
      }
      renderVillages(); renderResetPanel();
      setStatus("#village-status", "");
      if (openCls) openVillage(openCls);
    } catch (e) { setStatus("#village-status", esc(e.message || "불러오지 못했어요."), "err"); }
  }
  function sortedClasses() {
    return Object.keys(VIL || {}).sort((a, b) => { const [ga, ca] = a.split("-").map(Number), [gb, cb] = b.split("-").map(Number); return ga - gb || ca - cb; });
  }
  function renderVillages() {
    const box = $("#villages");
    const keys = sortedClasses();
    $("#vil-count").textContent = `${keys.length}개 반`;
    const ts = towerStats();
    if (!keys.length && !ts.length) { box.innerHTML = `<p class="notice">아직 세워진 기관이 없어요. 학생이 단어 활동을 끝내면 반마다 마을이 생겨요.</p>`; return; }
    const tcard = ts.length ? `<button class="vcard tcard" data-cls="tower"><span class="vimg"><img alt="모두의 빌딩 마을" data-cls="tower"></span><span class="vinfo"><b>🏙️ 모두의 빌딩 마을</b><span>${ts.length}개 반 · 1위 ${esc(ts.filter((r) => r.rank === 1).map((r) => clsLabel(r.cls)).join(", "))} ${ts[0].total}층</span></span></button>` : "";
    let lastG = null;
    box.innerHTML = tcard + keys.map((k) => {
      const list = VIL[k], g = k.split("-")[0];
      const rare = list.filter((b) => BUILDINGS[b.building]?.[2] > 1 || (BUILDINGS[b.building]?.[2] > 0 && worldOf(b.building) === "main")).map((b) => BUILDINGS[b.building][1]).join("");
      const head = g !== lastG ? `<h3 class="grade-h">${g}학년</h3>` : ""; lastG = g;
      return `${head}<button class="vcard" data-cls="${esc(k)}"><span class="vimg"><img alt="${esc(clsLabel(k))} 마을" data-cls="${esc(k)}"></span><span class="vinfo"><b>${esc(clsLabel(k))}</b><span>${esc(countText(list))}</span>${rare ? `<span class="vrare" title="희귀 기관">${rare}</span>` : ""}</span></button>`;
    }).join("");
    snapshotVillages(ts.length ? ["tower", ...keys] : keys);
  }
  function renderResetPanel() {
    // 교사 화면(탭이 보이는 경우)에서만
    const show = !STUDENT && VILLAGE === null;
    $("#vil-reset").hidden = !show; if (!show) return;
    const keys = sortedClasses();
    $("#reset-cls").innerHTML = `<option value="">전체 반</option>` + keys.map((k) => `<option value="${esc(k)}">${esc(clsLabel(k))} (기관 ${VIL[k].length}개)</option>`).join("");
    $("#reset-go").disabled = !keys.length;
  }
  $("#reset-go").addEventListener("click", async () => {
    const pw = $("#pw3").value.trim(); if (!pw) { setStatus("#reset-status", "교사 비밀번호를 적어 주세요.", "err"); $("#pw3").focus(); return; }
    const cls = $("#reset-cls").value, label = cls ? clsLabel(cls) : "전체 반";
    if (!confirm(`${label} 마을을 빈 땅으로 되돌릴까요?
학생 명단과 점수는 그대로 남아요.`)) return;
    setStatus("#reset-status", `<span class="spin"></span> 초기화하는 중…`);
    try {
      const j = await API.post({ action: "resetVillage", password: pw, cls });
      if (j.cleared == null) throw new Error("시트 코드를 새 버전으로 바꿔야 초기화할 수 있어요.");
      closeVillage(); await loadVillage();
      setStatus("#reset-status", `${esc(label)} 마을을 초기화했어요. (기관 ${j.cleared}개 정리)`, "good");
    } catch (e) { setStatus("#reset-status", esc(e.message || "초기화하지 못했어요."), "err"); }
  });
  // 렌더러 하나로 반마다 사진을 찍어 카드에 넣는다 (태블릿에서 WebGL 창을 여러 개 띄우지 않으려고)
  function snapshotVillages(keys) {
    if (!window.THREE) return;
    let r;
    try { r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); } catch { return; }
    const W = 560, H = 380; r.setPixelRatio(1); r.setSize(W, H, false); r.outputEncoding = THREE.sRGBEncoding;
    const cam = new THREE.PerspectiveCamera(36, W / H, 0.1, 200);
    for (const k of keys) {
      const v = k === "tower" ? buildTowerTown() : buildVillage(k, VIL[k]);
      v.root.rotation.y = -0.5; frameCamera(cam, v.half, W / H);
      r.render(v.scene, cam);
      const img = $(`img[data-cls="${CSS.escape(k)}"]`); if (img) img.src = r.domElement.toDataURL("image/png");
      disposeScene(v.scene);
    }
    r.dispose(); r.forceContextLoss?.();
  }
  function openTower() {
    const ts = towerStats();
    if (!ts.length) { setStatus("#village-status", "아직 올라간 빌딩이 없어요. 협동 빌딩 활동을 끝내면 반마다 빌딩이 올라가요."); return; }
    ui.cls = "tower"; saveUI();
    $("#vil-list").hidden = true; $("#vil-reset").hidden = true; $("#vil-detail").hidden = false;
    $("#vd-title").textContent = "🏙️ 모두의 빌딩 마을";
    $("#vd-level").textContent = `${ts.length}개 반 · 모두 ${ts.reduce((s, r) => s + r.total, 0)}층`;
    $("#vd-list").hidden = true; $("#vd-list").innerHTML = "";
    const top = ts[0].total;
    $("#vd-rank").hidden = false;
    $("#vd-rank").innerHTML = ts.map((r) => {
      const ppl = [...r.people].sort((x, y) => y.floors - x.floors);
      return `<li class="tw-row${r.rank === 1 ? " first" : ""}"><div class="tw-head"><span class="tw-pos">${medal(r.rank) || r.rank + "위"}</span><b>${esc(clsLabel(r.cls))}</b><span class="tw-sub">${r.people.length}명이 함께</span><b class="tw-total">${r.total}층</b></div>
        <div class="tw-bar" title="색 한 칸 = 학생 한 명이 올린 층">${r.people.map((p) => `<i style="width:${(p.floors / top) * 100}%;background:${twHex(p.color)}" title="${esc(p.name)} ${p.floors}층"></i>`).join("")}</div>
        <details><summary>누가 몇 층 올렸나</summary><ul class="tw-people">${ppl.map((p) => `<li><span class="dot" style="background:${twHex(p.color)}"></span>${esc(p.name)} <b>${p.floors}층</b></li>`).join("")}</ul></details></li>`;
    }).join("");
    initVillageView("tower", null, true);
    window.scrollTo({ top: 0, behavior: reduced() ? "auto" : "smooth" });
  }
  function openVillage(cls) {
    if (cls === "tower") return openTower();
    $("#vd-list").hidden = false; $("#vd-rank").hidden = true;
    const list = VIL?.[cls];
    if (!list) { setStatus("#village-status", TOWER?.[cls] ? `${esc(clsLabel(cls))}은(는) 아직 빌딩만 있어요. 위의 모두의 빌딩 마을을 눌러 보세요.` : `${esc(clsLabel(cls))}에는 아직 기관이 없어요.`); return; }
    ui.cls = cls; saveUI();
    $("#vil-list").hidden = true; $("#vil-reset").hidden = true; $("#vil-detail").hidden = false;
    $("#vd-title").textContent = `${clsLabel(cls)} 마을`;
    $("#vd-level").textContent = countText(list);
    const byName = new Map();
    list.forEach((b) => { if (!byName.has(b.name)) byName.set(b.name, []); byName.get(b.name).push(b.building); });
    $("#vd-list").innerHTML = [...byName].map(([nm, bs]) => `<li><b>${esc(nm)}</b> ${bs.map((k) => `<span title="${esc(BUILDINGS[k]?.[0] || "")}">${BUILDINGS[k]?.[1] || "🏠"} ${esc(BUILDINGS[k]?.[0] || "")}</span>`).join(" ")}</li>`).join("");
    initVillageView(cls, list);
    window.scrollTo({ top: 0, behavior: reduced() ? "auto" : "smooth" });
  }
  function closeVillage() {
    disposeVillageView();
    if (ui.cls) { ui.cls = null; saveUI(); }
    $("#vil-detail").hidden = true; $("#vil-list").hidden = false; if (VIL) renderResetPanel();
  }
  function initVillageView(cls, list, tower = false) {
    disposeVillageView();
    const host = $("#village-host");
    if (!window.THREE) return;
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ canvas: $("#village-canvas"), antialias: true, alpha: true }); } catch { return; }
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); renderer.outputEncoding = THREE.sRGBEncoding;
    const v = tower ? buildTowerTown(true) : buildVillage(cls, list, { labels: true });
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 200);
    VD = { renderer, camera, ...v, rot: -0.5, tilt: TILT, zoom: 1, tx: 0, tz: 0, pts: new Map(), raf: 0, last: performance.now(), host, touched: false, tap: null };
    const resize = () => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
    VD.ro = new ResizeObserver(resize); VD.ro.observe(host); resize();
    // 한 손가락(왼쪽 버튼) 끌기 = 이동, 두 손가락 = 확대·돌리기·이동, 휠 = 마우스 자리로 확대, 오른쪽 버튼 끌기 = 돌리기·기울이기
    const local = (e) => { const r = host.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    host.onpointerdown = (e) => {
      if (e.target.closest(".vctl")) return;
      VD.touched = true;
      VD.pts.set(e.pointerId, { ...local(e), spin: e.button === 2 || e.shiftKey || e.ctrlKey });
      try { host.setPointerCapture(e.pointerId); } catch {}
      VD.down = VD.pts.size === 1 ? { ...local(e), t: performance.now() } : null;
    };
    host.onpointermove = (e) => {
      const old = VD && VD.pts.get(e.pointerId);
      if (!old) return;
      const p = { ...local(e), spin: old.spin };
      if (VD.down && Math.hypot(p.x - VD.down.x, p.y - VD.down.y) > 8) VD.down = null;
      if (VD.pts.size === 1) {
        VD.pts.set(e.pointerId, p);
        if (old.spin) { turn((p.x - old.x) * 0.01); tiltBy((p.y - old.y) * 0.006); }
        else pan(old, p);
        return;
      }
      const two = () => { const [a, b] = [...VD.pts.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x) }; };
      const m0 = two(); VD.pts.set(e.pointerId, p); const m1 = two();
      pan(m0, m1);
      if (m0.d > 10 && m1.d > 10) {
        zoomAt(m1, m1.d / m0.d);
        turn(-Math.atan2(Math.sin(m1.a - m0.a), Math.cos(m1.a - m0.a)), m1);
      }
    };
    host.onpointerup = host.onpointercancel = (e) => {
      if (!VD || !VD.pts.delete(e.pointerId)) return;
      const d = VD.down; VD.down = null;
      if (!d || e.type !== "pointerup" || performance.now() - d.t > 300) return;
      const now = performance.now(), last = VD.tap;
      if (last && now - last.t < 350 && Math.hypot(d.x - last.x, d.y - last.y) < 30) { zoomAt(d, 1.8); VD.tap = null; }
      else VD.tap = { x: d.x, y: d.y, t: now };
    };
    host.onwheel = (e) => { e.preventDefault(); VD.touched = true; zoomAt(local(e), Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * 0.0016)); };
    host.oncontextmenu = (e) => e.preventDefault();
    $("#vctl").onclick = (e) => {
      const b = e.target.closest("button"); if (!b || !VD) return;
      const k = b.dataset.v, mid = { x: host.clientWidth / 2, y: host.clientHeight / 2 };
      VD.touched = true;
      if (k === "in") zoomAt(mid, 1.4);
      else if (k === "out") zoomAt(mid, 1 / 1.4);
      else if (k === "left") turn(-Math.PI / 8);
      else if (k === "right") turn(Math.PI / 8);
      else if (k === "up") tiltBy(0.17);
      else if (k === "down") tiltBy(-0.17);
      else if (k === "home") Object.assign(VD, { rot: -0.5, tilt: TILT, zoom: 1, tx: 0, tz: 0, touched: false });
      else if (k === "full") setVillageFull(!host.classList.contains("full"));
    };
    const loop = (now) => {
      if (!VD) return;
      VD.raf = requestAnimationFrame(loop);
      if ($("#view-village").hidden) return;
      const dt = Math.min(0.05, (now - VD.last) / 1000); VD.last = now;
      if (!VD.touched && !reduced()) VD.rot += dt * 0.12; // 손대기 전까지만 저절로 돈다
      VD.root.rotation.y = VD.rot;
      if (!reduced()) for (const s of VD.spins) { const [x, y, z] = s.userData.spin; s.rotation.x += x * dt; s.rotation.y += y * dt; s.rotation.z += z * dt; }
      aimCamera();
      renderer.render(VD.scene, camera);
    };
    VD.raf = requestAnimationFrame(loop);
  }
  function aimCamera() {
    const { camera, tx, tz, tilt } = VD;
    const d = frameDistance(VD.half, camera.aspect) / VD.zoom;
    camera.position.set(tx, d * Math.sin(tilt), tz + d * Math.cos(tilt)); camera.lookAt(tx, 0, tz);
    camera.updateMatrixWorld();
  }
  // 화면의 한 점이 가리키는 땅 위 자리
  function groundAt(p) {
    aimCamera();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((p.x / VD.host.clientWidth) * 2 - 1, 1 - (p.y / VD.host.clientHeight) * 2), VD.camera);
    return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
  }
  function moveTarget(dx, dz) {
    const lim = VD.half * 1.2, c = (v) => Math.min(lim, Math.max(-lim, v));
    VD.tx = c(VD.tx + dx); VD.tz = c(VD.tz + dz);
  }
  function pan(from, to) {
    const a = groundAt(from), b = groundAt(to);
    if (a && b) moveTarget(a.x - b.x, a.z - b.z);
  }
  function zoomAt(p, k) {
    const a = groundAt(p);
    // 제일 가까이: 건물 한두 채가 화면에 꽉 차는 거리(2.5)
    const max = Math.max(3.5, frameDistance(VD.half, VD.camera.aspect) / 2.5);
    VD.zoom = Math.min(max, Math.max(0.6, VD.zoom * k));
    const b = groundAt(p);
    if (a && b) moveTarget(a.x - b.x, a.z - b.z);
  }
  // 보고 있는 자리(또는 두 손가락 가운데)를 축으로 마을을 돌린다
  function turn(da, p) {
    const c = (p && groundAt(p)) || { x: VD.tx, z: VD.tz };
    const dx = VD.tx - c.x, dz = VD.tz - c.z, cos = Math.cos(da), sin = Math.sin(da);
    const spin = (x, z) => ({ x: x * cos + z * sin, z: -x * sin + z * cos });
    const pivot = spin(c.x, c.z), off = { x: dx, z: dz }; // 마을은 원점을 중심으로 도니, 축 자리도 같이 옮긴다
    VD.rot += da; VD.tx = 0; VD.tz = 0; moveTarget(pivot.x + off.x, pivot.z + off.z);
  }
  function tiltBy(d) { VD.tilt = Math.min(1.45, Math.max(0.2, VD.tilt + d)); }
  function setVillageFull(on) {
    $("#village-host").classList.toggle("full", on);
    document.body.classList.toggle("vfull", on);
    const b = $('#vctl [data-v="full"]'); b.textContent = on ? "✕" : "⛶"; b.title = on ? "작게 보기" : "화면 가득"; b.setAttribute("aria-label", b.title);
  }
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && VD) setVillageFull(false); });
  function disposeVillageView() {
    if (!VD) return;
    cancelAnimationFrame(VD.raf); VD.ro?.disconnect(); disposeScene(VD.scene); VD.renderer.dispose();
    const h = VD.host; h.onpointerdown = h.onpointermove = h.onpointerup = h.onpointercancel = h.onwheel = h.oncontextmenu = null;
    $("#vctl").onclick = null; setVillageFull(false);
    VD = null;
  }
  $("#villages").addEventListener("click", (e) => { const c = e.target.closest(".vcard"); if (c) openVillage(c.dataset.cls); });
  $("#vd-close").addEventListener("click", closeVillage);
  $("#reload-village").addEventListener("click", () => { closeVillage(); loadVillage(); });
  // 학생 화면: 활동 중에도 앱 안에서 마을을 보고 다시 돌아온다
  function openVillageFromGame(cls) {
    villageOpen = cls || null;
    $("#vil-back").hidden = false;
    showView("village");
  }
  $("#vil-back").addEventListener("click", () => { closeVillage(); showView("game"); window.scrollTo({ top: 0 }); });

  /* ---------- boot ---------- */
  let studentName = "";
  if (!API.ready()) $("#api-notice").hidden = STUDENT;
  if (!API.ready() && !STUDENT) $("#api-notice").hidden = false;

  const lastView = ui.view, lastCls = ui.cls;
  if (VILLAGE !== null) {
    $("#tabs").hidden = true;
    if (lastView === "village" && lastCls) villageOpen = lastCls;
    showView("village");
  } else if (!STUDENT) {
    renderPicker(); renderItems();
    if (lastView === "village" && lastCls) villageOpen = lastCls;
    if (ui.roster) { rosterId = ui.roster.id; $("#roster-title").textContent = `명단 · ${ui.roster.title}`; if ($("#pw2").value) loadRoster(); }
    showView(["setup", "saved", "game", "village"].includes(lastView) ? lastView : "setup");
  } else {
    $("#tabs").hidden = true;
    for (const k of ["setup", "saved"]) $("#view-" + k).hidden = true;
    $("#view-game").hidden = false;
    $("#game-body").hidden = true; $("#gate").hidden = false;
    $("#restart").hidden = true;
    let theSet = null;
    try { studentName = sessionStorage.getItem("wp-name") || ""; } catch {}
    $("#student-name").value = studentName;
    const go = $("#gate-go"); go.disabled = true;
    $("#gate-village").addEventListener("click", () => openVillageFromGame(null));
    const loadSet = async () => {
      if (SET_ID === "sample") return clone(SAMPLE);
      if (!API.ready()) throw new Error("선생님이 아직 연결을 마치지 않았어요.");
      const { set } = await API.get({ action: "set", id: SET_ID });
      const d = JSON.parse(set.data); d.title = d.title || set.title; return d;
    };
    setStatus("#gate-status", `<span class="spin"></span> 문제를 불러오는 중…`);
    loadSet().then((s) => {
      theSet = s; go.disabled = false; setStatus("#gate-status", "");
      $("#gate-title").textContent = s.title || "낱말 조각 공방";
      $("#gate-sub").textContent = `학번 5자리와 이름을 적고 시작하세요. 다 끝내면 선생님께 제출되고, 우리 반 ${W_(s.world).one}.`;
      if (ui.playing && studentName) begin(); // 새로고침 전에 하던 활동으로 바로
    }).catch((e) => setStatus("#gate-status", esc(e.message || "문제를 불러오지 못했어요. 링크를 다시 확인해 주세요."), "err"));
    if (lastView === "village") openVillageFromGame(lastCls);
    const begin = () => {
      const nm = $("#student-name").value.trim();
      if (!nm) { setStatus("#gate-status", "학번과 이름을 적어 주세요.", "err"); $("#student-name").focus(); return; }
      if (SET_ID !== "sample" && !parseSid(nm)) { setStatus("#gate-status", "학번 5자리 다음에 이름을 적어 주세요. 예: 20315 김민지", "err"); $("#student-name").focus(); return; }
      if (!theSet) return;
      studentName = nm; try { sessionStorage.setItem("wp-name", nm); } catch {}
      $("#gate").hidden = true; $("#game-body").hidden = false;
      $("#g-name").hidden = false; $("#g-name").textContent = nm;
      const prog = ui.playing ? progFor(theSet) : null;
      ui.playing = true; saveUI();
      startGame(theSet, prog);
    };
    go.addEventListener("click", begin);
    $("#student-name").addEventListener("keydown", (e) => { if (e.key === "Enter") begin(); });
  }
})();
