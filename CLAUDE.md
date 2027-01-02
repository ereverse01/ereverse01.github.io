# 앱 모음 저장소 — Claude용 안내

이 저장소에는 여러 개의 작은 웹앱이 분류 폴더(class·work·family·kids·game·church)별로 들어 있다.
사용자가 "○○ 고쳐줘"라고 하면 **먼저 아래 표에서 앱을 찾고, 그 폴더 안에서만 작업**한다.
저장소 전체를 뒤지지 않는다.

## 이 저장소에 있는 앱

| 사용자가 부르는 이름 (예) | 폴더 | 주요 파일 |
|---|---|---|
| 단어장, 내 맘대로 단어장 | `class/my-vocab/` | index.html, apps-script/ |
| 낱말 조각 공방, 낱말 퍼즐, 단어 퍼즐 | `class/my-vocab/word-puzzle/` | index.html, app.js, app.css |
| 지문 어휘 체크, 어휘 체크, 어휘 앱, 어휘 진단 | `class/vocab-check/` | index.html, app.js(화면. 맨 위 `API_URL`에 Apps Script 주소), core.js(출제·판정 계산), dict.js(사전), apps-script.gs. core.js를 고치면 `node test.js`로 시험. 확인은 단어마다 많아야 2번(`core.js`의 `MAX`)이고, 모르면 한 번에 단어장으로 가며, 연습은 학생이 고를 때만 한다(테스트가 길다는 선생님 요청이니 다시 늘리지 말 것). 확인 중에는 맞았는지 알려 주지 않는 것이 규칙(찍은 단어를 가려내려고). 학생 드라이브에 단어장을 쌓는 시트는 `english-mentoring` 저장소의 `sheet-gas`(`MY_SHEETS_URL`)를 함께 씀. 학생은 학번·이름 대신 이레버스 닉네임으로 들어오니(개인정보) 학번·이름을 받는 칸을 다시 만들지 말 것. 이레버스 보상 코드를 발급하며, 코드 규칙은 `class/ereverse-city/core.js`와 같아야 함(`node test-coupon.js`로 시험). `my-vocab`(학생이 직접 단어를 고르는 단어장)과 다른 앱 |
| 전치사, Preposition Room | `class/preposition-room/` | index.html, gas/ |
| Finding What Defines Us, 정체성 수업 | `class/finding-what-defines-us/` | index.html, 선생님용.html |
| 인포그래픽, 인포그래픽 수행평가, 인포그래픽 발표 | `class/infographic-presentation/` | index.html, google-apps-script.gs |
| 독서 멘토링, 독서 기록장 | `class/reading-mentoring/` | index.html |
| 학습지, 지문 학습지 | `class/worksheet-maker/` | index.html |
| 몽타주 | `class/montage-maker/` | index.html, parts.js |
| 보상카드, 강화카드 | `class/reinforcement-cards/` | index.html, cards.js |
| 롤링페이퍼 | `class/rolling-paper/` | index.html, apps-script.gs |
| 광장게시판, 광장 게시판, 붙임판(예전 이름), 패들렛 | `class/post-board/` | index.html, app.js(화면), style.css(모양·판 무늬), skins.js·skins.css(재질), palettes.js(배색. 고치면 `node test.js`로 글자 대비 시험), config.js(Apps Script 주소. 비어 있으면 체험 모드), demo.js(체험 모드), xlsx.js(엑셀 만들기), apps-script.gs. 서버나 엑셀을 고치면 `node test.js`로 시험하고 demo.js도 같은 동작으로 맞출 것. .js·.css를 고치면 index.html의 `?v=`를 올릴 것. 학생 이름 대신 닉네임을 받음 |
| eReverse, 이레버스, 시민 도시, 땅 | `class/ereverse-city/` | index.html, core.js(규칙·아이템 목록), house.js(집 바깥), interior.js(집 안), avatar.js(아바타), wardrobe.js(꾸미기 화면), hub.js(본도), village.js(섬 마을), walk.js(1인칭 걷기·닉네임 간판), sky.js(시대별 하늘·먼 풍경), command.js·command.css(사령탑과 다섯 건물의 3D 실내 7단계, 광장의 반 문. command/의 jpg는 3D가 켜지기 전과 3D를 못 쓰는 기기에서 보이는 방 사진이니 방을 고치면 `EreverseCommand.shot(단계,1280,720,건물,.76)`으로 다시 만들 것), apps-script.gs(`node build.js`로 만듦). .js·.css를 고치면 `node stamp.js`를 꼭 실행할 것(index.html의 버전이 바뀌어야 휴대폰이 새 파일을 받음). 광장 활동은 서버가 `class/post-board`의 `load`를 읽어 확인하니 그 응답 모양(posts의 id·parent·name·title·at)이나 config.js 주소를 바꾸면 여기도 고치고 `node build.js`를 다시 할 것. 시험은 주소 끝에 `?sim=1` |
| 진도표, 수업 진도표 | `work/class-progress/` | index.html, google-apps-script.gs |
| 모두의 진도표, 배포용 진도표 | `work/jindo-share/` | index.html, app.js(화면), core.js(계산), excel.js(엑셀 읽기), google-apps-script.gs. 여러 선생님이 쓰는 앱이라 개인 시간표·주소를 코드에 넣지 말 것. core.js를 고치면 `node test.js`로 시험. PC 프로그램은 desktop/(소스, `build.cmd`로 빌드. lib/의 WebView2 DLL은 download/JindoShare.zip 안에 있음)이고, 고치면 download/JindoShare.zip도 새로 묶을 것. 안내는 guide.html 하나(#pc 설치, #web 웹앱)이고 pc.html은 그리로 넘겨 주는 주소라 지우지 말 것. 위의 `class-progress`는 개인용으로 따로임 |
| 개인시간표, 시간표, 학급시간표 | `work/personal-timetable/` | index.html, parser.js(시간표 엑셀 읽기), upload.js(담임 명단·일과시간표 PDF·한글·엑셀 읽기. 고치면 `node test-upload.js`), gas/. `?embed=1`은 `bogang` 저장소의 면목 일과(보강 신청) 앱 안에 띄우는 화면. 담임·부담임 명단은 담당자에게만 내주는 자료이니 load 응답에 넣지 말 것. 시간표에 선생님 이름이 있어 서버를 열람 암호로 잠금(담당자 화면 ‘🔒 열람 암호’에서 정함. gas/Code.gs의 `vpw`). 잠겼을 때 GET load는 꼭 JSON이 아닌 글자 `LOCKED`로 답할 것. 읽는 앱은 이 앱·시간표 알리미·`bogang` 세 곳이라 읽는 방식을 바꾸면 셋 다 고칠 것 |
| 시간표 알리미, 알리미, 선생님용 대시보드 | `work/timetable-alimi/` | index.html(화면: 심플·대시보드), skins.js(스킨 색. 알림 창도 이 색을 따라감), icons.js(카드 아이콘 10가지 스타일), clocks.js(시계 모양), layout.js(카드 배치), sw.js(화면 파일을 PC에 저장해 인터넷이 없어도 뜨게 함. .js를 고치면 index.html의 `?v=` 숫자를 꼭 올리고, index.html이 새 .js를 불러도 저절로 저장됨), roster.js(명렬 엑셀 읽기. 학생 이름이니 밖으로 보내는 코드를 넣지 말 것), core.js(계산. 개인시간표의 dayCells·classCell과 같은 규칙이라 그쪽을 바꾸면 여기도 고칠 것. 고치면 `node test.js`), guide.html(설치 안내). 데이터는 `personal-timetable` 저장소를 읽기만 함. 여러 선생님이 쓰니 선생님 이름·캐릭터 그림을 코드에 넣지 말 것. PC 프로그램은 desktop/(`build.cmd`로 빌드)이고, 고치면 download/TimetableAlimi.zip도 새로 묶을 것. 그때 cs의 AssemblyVersion과 index.html의 NEWVER를 같은 값으로 올려야 선생님들 PC에 업데이트 팝업이 뜸 |
| 학력평가 시간표, 시간표 교체, 감독 교체 | `work/teacher-slot/` | index.html, gas/ |
| 시험지, 시험문제 편집, 시험지 편집기 | `work/exam-maker/` | index.html, hwpx.js, template.js |
| QR 파일 교환, 파일 교환 | `work/file-share/` | index.html, privacy.html, gas/ (`family/file-share/`는 지우지 말 것: 구글 로그인 리디렉션 주소이며 새 주소로 넘겨줌) |
| 나만의 이모티콘, 이모티콘, 임티 | `work/my-emoticon/` | index.html(설치·사용 안내), desktop/(PC 프로그램. MyEmoticon.cs, `build.cmd`로 빌드, 기본 이모티콘/), download/MyEmoticon.zip. cs를 고치면 zip도 새로 묶을 것(exe·기본 이모티콘 폴더·읽어 주세요.txt). 이모티콘 창은 쪽지창의 커서를 빼앗으면 안 되니(WS_EX_NOACTIVATE) 안에 단추 같은 컨트롤을 넣지 말고 직접 그릴 것. 사용자가 만든 이모티콘은 각자 PC의 [문서 → 나만의 이모티콘]에만 있음 |
| 별메모장, 스타메모, star memo | `work/star-memo/` | index.html, dropbox.js(드롭박스 동기화), oauth.html, sw.js, desktop/ |
| 메모장, 내 메모장 | `family/my-memo/` | index.html, sw.js, desktop/ |
| 가계부 | `family/family-budget/` | index.html |
| 주유카드 | `family/family-fuel/` | index.html |
| 바로잠금, 폰 잠금, 갤럭시 락 앱 | `family/one-lock/` | index.html(설치 안내), one-lock.apk, android/(소스). 고치면 `android/build.sh`의 VERSION을 올리고, GitHub Actions `one-lock APK`가 만든 APK로 one-lock.apk를 바꾼다. 서명 키는 저장소 Secret에만 있음 |
| 생일카드, 생신 카드, 3D 생일카드 | `family/birthday-card/` | index.html (원래 Claude 아티팩트용. 글 쓰기·저장은 claude.ai 링크에서만 되고, GitHub 주소에서는 글 쓰기 버튼이 안 나와 빈 편지로 보임. 실제 편지 글은 이 공개 저장소에 올리지 말 것) |
| 원서 읽기 놀이터, 원서놀이터, 원서 읽기 | `kids/reading-playground/` | index.html 하나(화면·AI 연결·게임·노래). 영어 그림책을 찍으면 글자를 읽어 주고 단어·게임·퀴즈·노래를 만듦. AI는 쓰는 사람이 자기 키로 연결함(구글 Gemini 키 또는 OpenRouter 로그인. 코드의 `AI`). 누구나 쓰는 공개 앱이라 선생님 키·서버를 넣지 말 것(각자 사용량은 각자 책임). 키·책·사진은 각자 기기에만 저장됨(localStorage `eb-`, IndexedDB `ebook-img`). Gemini 약관 때문에 보호자(만 18세 이상)가 연결하는 앱으로 안내함. 원래 Claude 아티팩트(원서 읽기 놀이터)에서 옮긴 것이고 아티팩트는 따로 남아 있음. 책 원문·사진은 이 공개 저장소에 올리지 말 것 |
| 다모음, 다모음 문장 게임, 문장 만들기 보드게임 | `kids/damoum/` | index.html(화면·규칙), cards.js(카드 그림·한국어·영어 단어. 저장된 게임이 순서를 기억하니 새 카드는 맨 끝에만 더할 것). 3장 모드와 4장 모드(목적어 + 타동사 `tr`)가 있음. 누구나 쓰는 공개 게임이라 가족 이름을 코드에 넣지 말 것. 이름·미션·진행 기록은 각자 기기에만 저장됨. 종이 카드용 말판(Claude 아티팩트)과는 다른 앱. 예전 주소 `family/damoum/`은 404.html이 넘겨줌 |
| 워드몬 킹덤, 워드몬, 워드몬게임, 단어 몬스터 게임 | `game/monster-kingdom/` | index.html, game.js(규칙·화면), words.js(단어·콜로케이션 표), mon.js(몬스터 모양), stage.js(3D), castle3d.js(성), real.js(실시간 전투), minigames.js, app.css, sw.js(파일을 고치면 캐시 버전을 올릴 것), PLAN.md(정해진 규칙. 먼저 읽을 것) |
| 기도제목, 이음교구 | `church/ieum-prayer/` | index.html |
| 출석부, 목원 출석부, 목장 출석 | `church/mokjang-attendance/` | index.html, apps-script.template.gs |
| 은혜 잭팟 대잔치, 질문 슬롯머신, 크리스마스 슬롯머신, 산타 슬롯 | `church/christmas-slot/` | index.html(TV), play.html(휴대폰), host.js, data.js, firebase-config.js |
| 예수님과 동행하는 하루, 동행하는 하루, 묵상 요약, 묵상집 요약, 책 사진 요약 | `church/devotion-summary/` | index.html (사진을 Gemini로 바로 보냄. API 키는 기기에만 저장하고 코드에 넣지 말 것. 책 원문·요약문도 이 공개 저장소에 올리지 말 것. `sermon-notes`(설교 녹음 요약)와 다른 앱) |
| 하루한장, 하루 한 장, 데일리 디보션, Daily Devotion, 매일 묵상·하루묵상(예전 이름), 성경읽기, 묵상 나눔, 성경읽기표 | `church/daily-devotion/` | index.html, app.js(화면), style.css, plan.js(성경 목록·읽기 순서·날짜 계산), bible/(개역한글 본문. 책 번호별 json, 글자를 고치지 말 것), config.js(Apps Script 주소. 비어 있으면 체험 모드), apps-script.gs, gas-mock.js(구글 시트 흉내. 체험 모드와 시험이 apps-script.gs를 그대로 돌림). 고치면 `node test.js`로 시험하고, .js·.css를 고치면 index.html의 `?v=`를 올릴 것. 읽기표 공개는 각자 정하며 기본은 비공개이고, 비공개인 사람은 이름도 기록도 서버가 내보내지 않음. 묵상은 언제나 모임 모두에게 보임(‘나만 보기’는 사용자가 빼 달라고 함). 묵상 글은 촘촘하게, 반응은 🙏(아멘) 하나만, 댓글은 접어 두었다가 누르면 펼침(사용자 요청). 구절을 누르면 형광펜·복사 막대가 뜨고, 형광펜은 각자 기기(localStorage)에만 저장됨. 본문은 장 전체만 보여 줌(핵심 구절 표시도 빼 달라고 함). NIV·NLT·MSG(메시지 성경)는 저작권이 있어 파일이나 시트에 저장하지 말고, 읽을 때마다 서버가 공식 서비스(API.Bible, api.nlt.to)에서 받아 보여 줌. API.Bible 이용 조건인 저작권 문구 표시와 보기 횟수 보고(app.js의 `report`)는 빼지 말 것. 개역개정은 링크만 둘 것. 스크립트 속성은 `GROUP_CODE`(모임 코드)·`ADMIN_PASSWORD`(관리자)·`API_BIBLE_KEY`·`NLT_KEY`(api.bible에서 NLT를 못 고를 때만). `devotion-summary`(책 사진 요약)와 다른 앱 |
| 이레버스, ereverse, 연수 발표 3D 세계 | `ereverse/` | index.html, img/ (Claude 아티팩트에서 만든 정적 사본) |

- "시간표"처럼 두 앱에 걸치는 이름이면 어느 앱인지 사용자에게 한 번 확인한다.
- 두 표 어디에도 없는 앱이면 추측하지 말고 사용자에게 물어본다.

## 이 저장소 밖에 있는 앱 (각자 따로 된 저장소)

아래 앱은 **이 저장소에 코드가 없다.** 사용자가 이 앱을 고쳐 달라고 하면,
이 저장소에서 비슷한 파일을 만들거나 고치지 말고 다음처럼 안내한다:
"이 앱은 `ereverse01/저장소이름` 저장소에 있어요. 그 저장소를 선택해서 새 세션을 열어 주세요."

| 사용자가 부르는 이름 (예) | 저장소 | 주소 / 비고 |
|---|---|---|
| 면목맨션 탈출, 방탈출, 귀신 탈출 | `ereverse01/haunted-escape` | https://ereverse01.github.io/haunted-escape/ |
| 영어 독해 멘토링, 영어 멘토링, 레벨테스트 | `ereverse01/english-mentoring` | https://ereverse01.github.io/english-mentoring/ |
| 금화 대탐험, 보드게임 | `ereverse01/gold-board` | https://ereverse01.github.io/gold-board/ |
| 웹툰 스튜디오, 쌤 웹툰 | `ereverse01/webtoon-studio` | https://ereverse01.github.io/webtoon-studio/ |
| 구름 메모장 | `ereverse01/cloud-memo` | https://ereverse01.github.io/cloud-memo/ (위 표의 '내 메모장'과 다른 앱일 수 있음) |
| 수업 진도 달력, 진도 달력 | `ereverse01/jindo-calendar` | https://ereverse01.github.io/jindo-calendar/ (위 표의 '수업 진도표'와 다른 앱일 수 있음) |
| 주차별 목표진도표, 목표 진도 | `ereverse01/goal-progress` | https://ereverse01.github.io/goal-progress/ |
| 우리 가족 달력, 가족 달력 | `ereverse01/family-calendar` | https://ereverse01.github.io/family-calendar/ |
| 오늘은 내가 선생님 | `ereverse01/today-teacher` | https://ereverse01.github.io/today-teacher/ |
| 내 안의 조각상, 조각상 | `ereverse01/inner-statue` | https://ereverse01.github.io/inner-statue/ |
| 면목 일과, 보강 신청, 보강 | `ereverse01/bogang` (비공개) | Google Apps Script |
| 설교노트, 설교 요약 | `ereverse01/sermon-notes` (비공개) | https://sermon-notes-three.vercel.app (Vercel) |

**주의 — 같은 앱이 두 군데 있음:** 시험지 편집기는 이 저장소(`work/exam-maker/`)와
따로 된 저장소 `ereverse01/exam-maker` 두 곳에 있다. 따로 된 쪽에는 이 저장소에 없는
`layout.js`, `preview.js`가 있다. 시험지 편집기를 고쳐 달라고 하면 어느 쪽을 고칠지 먼저 사용자에게 확인한다.

## 새 앱을 추가하거나 옮길 때

다음 네 곳을 함께 고친다.
1. 이 파일(CLAUDE.md)의 표
2. `README.md`의 표
3. 첫 화면 `index.html`의 앱 목록
4. 앱을 옮겼다면 `404.html`의 예전 주소 → 새 주소 표

## 기타

- 앱 주소: `https://ereverse01.github.io/폴더/` (예: `.../work/class-progress/`)
- GitHub Pages로 바로 배포된다. main에 올라가면 곧 실제 사이트에 반영된다.
- `.gs` 파일은 Google Apps Script 코드다. 고친 뒤에는 사용자가 Apps Script 편집기에 직접 붙여넣고 다시 배포해야 할 수 있으니, 그 경우 꼭 알려준다.
- **비밀번호·API 키는 코드에 적지 않는다.** Apps Script 비밀번호는 언제나 [프로젝트 설정 → 스크립트 속성]에 넣도록 만들고, 사용자에게도 그렇게 안내한다(속성 이름과 값을 넣는 순서까지). 코드에는 `PropertiesService.getScriptProperties().getProperty('TEACHER_PASSWORD')`처럼 읽는 부분만 둔다. 코드를 새로 붙여넣어도 비밀번호가 지워지지 않고, 공개 저장소에 새지 않는다. 이레버스의 속성 이름은 `TEACHER_PW`.
- 커밋 메시지는 `앱이름: 바뀐 내용` 형식의 한국어로 쓴다 (예: `진도표: 오늘 크게 보기 버튼 추가`).
