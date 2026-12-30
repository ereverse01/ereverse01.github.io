// eReverse (이레버스) — Apps Script
//
// 1) 새 구글 시트를 만들고 확장 프로그램 > Apps Script 에 이 파일 내용을 그대로 붙여넣고 저장
// 2) 아래 TEACHER_PW 의 따옴표 안에 선생님 비밀번호를 적고 저장 (이 비밀번호로 앱에서 선생님 로그인)
// 3) 배포 > 새 배포 > 유형: 웹 앱, 실행: 나, 액세스: 모든 사용자 > 배포 (권한 허용)
// 4) 나온 웹 앱 URL(…/exec)을 index.html 의 SHEET_URL 에 넣기
// 5) 코드를 고치면: 배포 > 배포 관리 > 연필(수정) > 버전: 새 버전 > 배포 (URL 은 그대로)
//
// 필요한 시트 탭(학생, 게시글, 제출, 선택판, 내집, 아바타 등)이 자동으로 생겨요. 엑셀처럼 열어서 볼 수 있어요.
// - 제출: 학생이 낸 답안.  - 지급: 선생님이 준 재료와 피드백(이 시트에서 직접 고쳐도 앱에 반영돼요).
// - 학생: 접속 코드·닉네임. 학번과 이름은 저장하지 않아요.
// 열 순서와 맨 윗줄 제목은 바꾸지 마세요.
//
// ※ 이 파일은 core.js 에서 만들어졌어요(node build.js). 앱 규칙을 고칠 때는 core.js 를 고치고 다시 만드세요.

var TEACHER_PW = ""; // 예: "my-secret-1234"

/* eReverse 핵심 규칙 (저장소와 무관한 순수 로직)
   - 구글 시트(Apps Script)와 연습 모드(브라우저 localStorage)가 같은 코드를 쓴다.
   - 이 파일을 고친 뒤에는 `node build.js` 로 apps-script.gs 를 다시 만든다. */
var EreverseCore = (function () {
  var MK = ["wood", "brick", "glass", "stone"];
  var BUILD = {
    road: { cost: { stone: 1 } }, garden: { cost: { wood: 1 } }, cabin: { cost: { wood: 3 } },
    house: { cost: { wood: 2, brick: 3 } }, shop: { cost: { brick: 4, glass: 2 } },
    school: { cost: { brick: 5, glass: 3, stone: 2 } }, fountain: { cost: { stone: 4, glass: 1 } },
    tower: { cost: { stone: 6, glass: 4, brick: 4 } }
  };
  /* 집 벽: p=무늬, c=바탕색, c2=줄눈·무늬색, special=선생님만 줄 수 있는 특별 벽 */
  var WALLS = [
    { id: "log", n: "통나무", g: "나무", p: "log", c: "#a9713f", c2: "#6f4522" },
    { id: "plankW", n: "흰 나무판자", g: "나무", p: "plank", c: "#f4f0e6", c2: "#c9c1ad" },
    { id: "plankM", n: "민트 판자", g: "나무", p: "plank", c: "#a8dfcc", c2: "#6fb8a1" },
    { id: "brickR", n: "빨간 벽돌", g: "벽돌", p: "brick", c: "#bf5540", c2: "#ead9c6" },
    { id: "brickY", n: "노란 벽돌", g: "벽돌", p: "brick", c: "#e0ac4a", c2: "#f6ead0" },
    { id: "brickW", n: "흰 벽돌", g: "벽돌", p: "brick", c: "#efece4", c2: "#b9b4a8" },
    { id: "stone", n: "회색 돌담", g: "돌", p: "stone", c: "#9aa0a6", c2: "#666c73" },
    { id: "basalt", n: "제주 현무암", g: "돌", p: "stone", c: "#4a4a4e", c2: "#232326" },
    { id: "marble", n: "대리석", g: "돌", p: "marble", c: "#eeedf0", c2: "#a9a6b4" },
    { id: "sky", n: "하늘색", g: "색칠", p: "paint", c: "#9fd0f5", c2: "#7fb4de" },
    { id: "pink", n: "분홍색", g: "색칠", p: "paint", c: "#f7b8cb", c2: "#de97ac" },
    { id: "lemon", n: "레몬색", g: "색칠", p: "paint", c: "#fbe577", c2: "#ddc651" },
    { id: "hanok", n: "한옥 흙벽", g: "특색", p: "hanok", c: "#e8dcc0", c2: "#6b4426" },
    { id: "glass", n: "통유리", g: "특색", p: "glass", c: "#8fd3ee", c2: "#3f5a70" },
    { id: "brickP", n: "분홍 벽돌", g: "벽돌", p: "brick", c: "#eba0ad", c2: "#fff1ee" },
    { id: "brickT", n: "청록 벽돌", g: "벽돌", p: "brick", c: "#3f9c9a", c2: "#d8f0ea" },
    { id: "plankN", n: "남색 판자", g: "나무", p: "plank", c: "#4b6596", c2: "#2f4570" },
    { id: "ivy", n: "담쟁이 벽", g: "자연", p: "ivy", c: "#d8a182", c2: "#4f9440" },
    { id: "stripeB", n: "파란 줄무늬", g: "무늬", p: "stripe", c: "#f7fbff", c2: "#7db4e6" },
    { id: "stripeR", n: "빨간 줄무늬", g: "무늬", p: "stripe", c: "#fff6f0", c2: "#e4695f" },
    { id: "checkG", n: "연두 체크", g: "무늬", p: "check", c: "#f3fae6", c2: "#a5d16b" },
    { id: "dotY", n: "노랑 물방울", g: "무늬", p: "dot", c: "#ffd968", c2: "#ffffff" },
    { id: "floral", n: "꽃무늬 벽", g: "무늬", p: "floral", c: "#e6dcfa", c2: "#f08ab4" },
    { id: "zigzag", n: "지그재그 벽", g: "무늬", p: "zigzag", c: "#fff3df", c2: "#f0934f" },
    { id: "honey", n: "벌집 벽", g: "무늬", p: "hex", c: "#f7c548", c2: "#a8701c" },
    { id: "scale", n: "인어 비늘 벽", g: "타일", p: "scale", c: "#62c4c0", c2: "#d9fbf3" },
    { id: "mosaic", n: "모자이크 타일", g: "타일", p: "mosaic", c: "#f4f0e6", c2: "#4aa3c7" },
    { id: "cookie", n: "과자 집 벽", g: "특색", p: "cookie", c: "#c98647", c2: "#fffaf0" },
    { id: "gold", n: "황금 벽", g: "선생님 특별", p: "brick", c: "#f2c43d", c2: "#fff3b0", special: true },
    { id: "rainbow", n: "무지개 벽", g: "선생님 특별", p: "rainbow", c: "#f28aa0", c2: "#ffffff", special: true },
    { id: "starry", n: "별밤 벽", g: "선생님 특별", p: "starry", c: "#22306b", c2: "#ffe58a", special: true }
  ];
  /* 집 짓기 전체판. 순서대로 열고, multi 는 여러 개를 모으는 단계(진도에 따라 선택판을 몇 번이든 다시 열 수 있음).
     아이템을 늘리려면 아래 CAT 의 맨 끝에 한 줄 더하고, 모양(k)을 house.js(바깥)·interior.js(실내)에 그린다. id 는 바꾸지 말 것. */
  var STEPS = [
    { id: "wall", n: "벽", e: "🧱", where: "out" }, { id: "roof", n: "지붕", e: "🏠", where: "out" }, { id: "door", n: "대문", e: "🚪", where: "out" },
    { id: "fence", n: "마당 펜스", e: "🪵", where: "out" }, { id: "yard", n: "마당 조경", e: "🌳", where: "out", multi: true },
    { id: "room", n: "인테리어 (방 구조)", e: "📐", where: "in" }, { id: "paper", n: "벽지", e: "🖼", where: "in" },
    { id: "appl", n: "가전", e: "📺", where: "in", multi: true }, { id: "furn", n: "가구", e: "🛋", where: "in", multi: true },
    { id: "kitchen", n: "부엌", e: "🍳", where: "in" }, { id: "bath", n: "화장실", e: "🛁", where: "in" }
  ];
  /* 순서와 상관없이 중간중간 주는 것 */
  var EXTRA = [{ id: "extra", n: "방 늘리기", e: "✨", where: "in", multi: true, extra: true }, { id: "costume", n: "아바타 코스튬", e: "🎭", where: "av", multi: true, extra: true }];
  /* [id, 이름, 모양, 색1, 색2, 특별(선생님만)] */
  var CAT = {
    roof: [["rfRed", "빨간 박공지붕", "gable", "#d2533c", "#8f3325"], ["rfBlue", "파란 박공지붕", "gable", "#3f78b8", "#28517f"], ["rfGreen", "초록 모임지붕", "hip", "#4d9a5c", "#2f6b3d"], ["rfThatch", "초가지붕", "thatch", "#d9b662", "#a8843a"], ["rfHanok", "한옥 기와지붕", "hanok", "#4a525e", "#2c323b"], ["rfGarden", "옥상 정원", "flat", "#7cc46a", "#e6eaef"], ["rfGlass", "유리 온실지붕", "glass", "#a8e2f2", "#ffffff"], ["rfDome", "하얀 돔지붕", "dome", "#f3f5f8", "#b9c4d0"], ["rfTall", "뾰족 보라지붕", "tall", "#8a63c4", "#5d3f91"], ["rfSolar", "태양광 지붕", "shed", "#2b4a86", "#dfe6ee"], ["rfYellow", "노란 박공지붕", "gable", "#f3c14b", "#b9862a"], ["rfPink", "분홍 모임지붕", "hip", "#f29bb7", "#c4688a"], ["rfBarn", "빨간 헛간지붕", "barn", "#b8443a", "#f4ede0"], ["rfBarnG", "초록 헛간지붕", "barn", "#5a9a6a", "#eef4e4"], ["rfTier", "2층 탑지붕", "tier", "#3f7f78", "#d9a94a"], ["rfTierR", "붉은 탑지붕", "tier", "#c2503f", "#f0c96a"], ["rfBlueTile", "청기와지붕", "hanok", "#2f7fa8", "#1f5877"], ["rfSky", "하늘색 돔지붕", "dome", "#8ccbf0", "#ffffff"], ["rfWitch", "주황 뾰족지붕", "tall", "#ef8a3c", "#a9551c"], ["rfGrass", "풀잎 지붕", "thatch", "#83b84c", "#527d2b"], ["rfGold", "황금 돔", "dome", "#f2c43d", "#fff3b0", 1], ["rfCastle", "성 지붕", "castle", "#5b7fb8", "#e6dcc6", 1], ["rfMush", "버섯 지붕", "mushroom", "#e0443a", "#ffffff", 1]],
    door: [["drWood", "나무 대문", "plain", "#9a6237", "#5e3a1e"], ["drRed", "빨간 대문", "plain", "#cf3f36", "#8d251f"], ["drMint", "민트 대문", "plain", "#5fbfa5", "#33806b"], ["drArch", "노란 아치문", "arch", "#f0bd3c", "#b1831b"], ["drRound", "초록 둥근 문", "round", "#4a9a55", "#2c6334"], ["drHanok", "한옥 대문", "double", "#7a4b2a", "#c9a24a"], ["drGlass", "유리 미닫이문", "glass", "#9fdcf5", "#ffffff"], ["drBlue", "파란 양문", "double", "#3f6fb5", "#e9eef6"], ["drSky", "하늘색 대문", "plain", "#6fb6e8", "#3c7fb3"], ["drPurple", "보라 대문", "plain", "#9a78d0", "#654a9a"], ["drPink", "분홍 아치문", "arch", "#f39ab8", "#c46286"], ["drHobbit", "파란 둥근 문", "round", "#3f7fc4", "#e2b04a"], ["drBarn", "빨간 헛간문", "barn", "#b8443a", "#f7f1e6"], ["drBarnW", "나무 헛간문", "barn", "#b98650", "#6b4426"], ["drHeart", "하트 창문 문", "heart", "#fff3ea", "#ee6f8f"], ["drStar", "별 창문 문", "star", "#3a4f8f", "#ffd95e"], ["drGold", "황금 대문", "double", "#f2c43d", "#a87a10", 1], ["drMagic", "마법의 문", "portal", "#b56bff", "#ffe08a", 1]],
    fence: [["fnWhite", "하얀 울타리", "picket", "#ffffff", "#d9dee4"], ["fnLog", "통나무 울타리", "rail", "#a9713f", "#6f4522"], ["fnBrick", "벽돌 담장", "low", "#bf5540", "#ead9c6"], ["fnStone", "돌담", "low", "#9aa0a6", "#6d747b"], ["fnHedge", "나무 울타리", "hedge", "#4f9440", "#7fc062"], ["fnIron", "철제 펜스", "iron", "#2f3744", "#59636f"], ["fnBamboo", "대나무 울타리", "bamboo", "#a5b84a", "#6d7d28"], ["fnGlass", "유리 펜스", "glass", "#a8e2f2", "#ffffff"], ["fnPink", "분홍 울타리", "picket", "#f7b3c8", "#ffffff"], ["fnSky", "하늘색 울타리", "picket", "#9fd3f5", "#ffffff"], ["fnPencil", "색연필 울타리", "pencil", "#f0c14b", "#e0483c"], ["fnBunt", "깃발 울타리", "bunting", "#b98650", "#ff7aa8"], ["fnWhiteB", "흰 벽돌 담장", "low", "#efece4", "#b9b4a8"], ["fnRose", "장미 산울타리", "rosehedge", "#4f9440", "#e8567a"], ["fnFlower", "꽃덩굴 울타리", "flower", "#5cab4c", "#ff7aa8", 1], ["fnCrystal", "수정 울타리", "crystal", "#9fe8ff", "#c79bff", 1]],
    yard: [["ydApple", "사과나무", "apple", "#4f9a3c", "#e0483c"], ["ydCherry", "벚꽃나무", "cherry", "#f7a8c4", "#8a5a32"], ["ydPine", "소나무", "pine", "#35805a", "#8a5a32"], ["ydFlower", "꽃밭", "flowers", "#ff7aa8", "#ffd33d"], ["ydVeg", "텃밭", "veg", "#9a6b42", "#5cab4c"], ["ydPond", "작은 연못", "pond", "#5fc4e8", "#9aa0a6"], ["ydFount", "분수대", "fountain", "#cfd6de", "#6fc8ee"], ["ydSwing", "그네", "swing", "#b07d4c", "#e0483c"], ["ydBench", "벤치", "bench", "#b07d4c", "#3b4254"], ["ydTable", "파라솔 테이블", "parasol", "#e8564a", "#ffffff"], ["ydDog", "강아지집", "doghouse", "#d2533c", "#f1e2c0"], ["ydMail", "우체통", "mailbox", "#d3302a", "#ffffff"], ["ydLamp", "정원등", "lamp", "#3b4254", "#ffe08a"], ["ydSnow", "눈사람", "snowman", "#ffffff", "#f08a2c"], ["ydPalm", "야자수", "palm", "#4fae5a", "#b98650"], ["ydMaple", "단풍나무", "cherry", "#e8743c", "#7a4a2c"], ["ydSun", "해바라기밭", "sunflower", "#ffcf3a", "#6b4426"], ["ydSand", "모래놀이터", "sandbox", "#f3dca0", "#e0584a"], ["ydSlide", "미끄럼틀", "slide", "#f0b63c", "#3f8fe0"], ["ydBird", "새집", "birdhouse", "#6fb6e8", "#e0584a"], ["ydTent", "캠핑 텐트", "tent", "#f28a3c", "#fff3df"], ["ydTramp", "트램펄린", "trampoline", "#2b6fd0", "#2f3744", 1], ["ydUni", "유니콘 동상", "unicorn", "#f7f4ff", "#ffd33d", 1], ["ydXmas", "크리스마스트리", "xmas", "#2f7a48", "#ffd33d", 1]],
    room: [["rmOne", "아늑한 원룸", "one"], ["rmTwo", "거실과 방 하나", "two"], ["rmThree", "거실과 방 둘", "three"], ["rmLong", "긴 복도 집", "long"], ["rmWide", "넓은 거실 집", "wide"], ["rmL", "ㄱ자 집", "ell"], ["rmPalace", "궁전 홀", "palace", "", "", 1]],
    paper: [["ppWhite", "깨끗한 흰색", "plain", "#f6f3ec", "#e6e0d3"], ["ppStripe", "크림 줄무늬", "stripe", "#fbf0d9", "#ecd6a8"], ["ppDot", "분홍 물방울", "dot", "#fbdbe5", "#f29ab8"], ["ppCloud", "하늘 구름", "cloud", "#a9dbf7", "#ffffff"], ["ppCheck", "민트 체크", "check", "#d3f0e4", "#8fd1ba"], ["ppFlower", "꽃무늬", "flower", "#fdf3e4", "#ef8f7a"], ["ppWood", "나무 벽", "wood", "#c99a66", "#9a6d3f"], ["ppBrick", "벽돌 벽", "brick", "#c97a60", "#efdfce"], ["ppDia", "연보라 마름모", "dia", "#e4d9f7", "#b79be6"], ["ppNavy", "남색 별밤", "star", "#2b3a72", "#ffe58a"], ["ppLeaf", "초록 잎사귀", "leaf", "#eaf5dc", "#6fae5a"], ["ppGold", "황금 무늬", "dia", "#f6e2a0", "#d9a520", 1], ["ppSpace", "우주", "space", "#1b1740", "#c79bff", 1]],
    appl: [["apTv", "텔레비전", "tv", "#2a2f3a", "#5fc4f0"], ["apAir", "에어컨", "aircon", "#ffffff", "#9fd0f5"], ["apPc", "컴퓨터", "pc", "#3b4254", "#7ce0c0"], ["apWash", "세탁기", "washer", "#f3f5f8", "#7fb4de"], ["apPure", "공기청정기", "purifier", "#f3f5f8", "#7cd6a0"], ["apLamp", "스탠드 조명", "floorlamp", "#3b4254", "#ffe08a"], ["apRobot", "로봇청소기", "vacuum", "#3b4254", "#5fc4f0"], ["apAudio", "스피커", "speaker", "#4a3a30", "#c9a24a"], ["apFan", "선풍기", "fan", "#f3f5f8", "#5fbfe0"], ["apGame", "게임기", "arcade", "#7b4fd0", "#ffd33d"], ["apHolo", "홀로그램 TV", "holo", "#22c4e4", "#c79bff", 1], ["apBot", "반려 로봇", "bot", "#f3f5f8", "#22c4e4", 1]],
    furn: [["fuBed", "침대", "bed", "#5f8fd0", "#f7f4ec"], ["fuBunk", "이층침대", "bunk", "#c99a66", "#f28aa0"], ["fuSofa", "소파", "sofa", "#e07a5f", "#f6d0c4"], ["fuDesk", "책상", "desk", "#c99a66", "#5e3a1e"], ["fuBook", "책장", "bookcase", "#a9713f", "#3f7fd0"], ["fuCloset", "옷장", "closet", "#e9d6b0", "#a9713f"], ["fuTable", "식탁", "table", "#c99a66", "#f3e6cf"], ["fuRock", "흔들의자", "rocker", "#9a6237", "#5fbfa5"], ["fuRug", "동그란 러그", "rug", "#f2c43d", "#f28aa0"], ["fuPlant", "큰 화분", "plant", "#4f9440", "#d98a5a"], ["fuMirror", "전신 거울", "mirror", "#c9a24a", "#cfeaf7"], ["fuBean", "빈백 의자", "bean", "#7cc46a", "#4d9a5c"], ["fuThrone", "왕좌", "throne", "#f2c43d", "#c8323c", 1], ["fuCanopy", "공주님 캐노피 침대", "canopy", "#f7b8d8", "#ffffff", 1]],
    kitchen: [["ktWhite", "하얀 주방", "line", "#ffffff", "#c9d0d8"], ["ktWood", "원목 주방", "line", "#c99a66", "#f3e6cf"], ["ktMint", "민트 주방", "line", "#a8dfcc", "#ffffff"], ["ktBlack", "검정 모던 주방", "line", "#2f3744", "#c9a24a"], ["ktIsland", "아일랜드 주방", "island", "#e8edf2", "#7fa3c4"], ["ktRetro", "빨간 레트로 주방", "line", "#d9483b", "#fff3d6"], ["ktChef", "요리사의 주방", "island", "#c9ced6", "#f2c43d", 1]],
    bath: [["btWhite", "하얀 욕실", "tub", "#ffffff", "#d5e4ee"], ["btBlue", "파란 타일 욕실", "tub", "#8fc8ea", "#3f8fc4"], ["btWood", "원목 스파", "round", "#b07d4c", "#6fc8ee"], ["btPink", "분홍 욕실", "tub", "#fbc6d6", "#f28aa8"], ["btMarble", "대리석 욕실", "tub", "#eeedf0", "#a9a6b4"], ["btShower", "샤워 부스", "shower", "#c9d6df", "#9fdcf5"], ["btGold", "황금 욕실", "round", "#f2c43d", "#9fe8ff", 1], ["btBubble", "거품 온천", "round", "#c9b6f2", "#ffffff", 1]],
    extra: [["exStudy", "서재", "study", "#8a5a32", "#c99a66"], ["exPlay", "놀이방", "play", "#ffd33d", "#f28aa0"], ["exMusic", "음악실", "music", "#7b4fd0", "#e6d9f7"], ["exGym", "운동방", "gym", "#4a525e", "#7cc46a"], ["exGreen", "온실방", "green", "#5cab4c", "#d6f2e0"], ["exCinema", "영화관", "cinema", "#8d251f", "#2a2f3a"], ["exSpace", "우주방", "space", "#1b1740", "#c79bff", 1], ["exAqua", "수족관방", "aqua", "#2a8fc4", "#bfeaff", 1]]
  };
  /* 아바타. 앞에서부터 번호로 저장하니 새 항목은 맨 끝에만 더할 것. sp 가 있는 것은 선생님이 준 학생만 쓸 수 있다 */
  var AV = {
    skin: ["#ffe0c9", "#f8cfa9", "#e8b48a", "#cf9466", "#a86e45", "#7a4a2c", "#a8d8f5", "#b9e6a8", "#d9c2f7"],
    hairC: ["#35303a", "#a06f62", "#85705f", "#e2d8cc", "#8a90a8", "#645e68", "#5a3a24", "#c98a3e", "#f0cf6a", "#d9502f", "#f28ab2", "#9a63d9", "#3f7fd9", "#3fb59a", "#f6f6fa"],
    color: ["#e0483c", "#f08a2c", "#f6c53a", "#58b947", "#2fae9a", "#3f8fe0", "#4a57c4", "#9a5bd0", "#f07fb0", "#e4e4ea", "#6b7280", "#2b2f3a", "#ffffff", "#f3d9c0", "#bfe3d6"],
    hair: ["없음", "가르마 머리", "짧은 머리", "바가지 머리", "펌 머리", "울프컷", "올백 머리", "댄디컷", "스포츠머리", "곱슬", "아프로", "뾰족 머리", "리젠트", "가일컷", "덮은 머리", "모히칸"],
    eyes: ["동글", "반짝", "웃는 눈", "졸린 눈", "윙크", "별눈", "하트눈", "깜짝", "화난 눈"],
    mouth: ["미소", "활짝", "오", "새침", "혀 쏙", "이 보이기", "시무룩"],
    top: ["후드티", "맨투맨", "반팔 티", "줄무늬 티", "셔츠", "니트 조끼", "야구 점퍼", "후드 집업", "가디건", "패딩 조끼", "청재킷", "떡볶이 코트"],
    bottom: ["카고 바지", "와이드 청바지", "조거 바지", "슬랙스", "체크 바지", "반바지", "농구 반바지", "청반바지", "카고 청바지"],
    colorB: ["#3a3a44", "#4f74a8", "#8fa9c9", "#9a9da8", "#c4ab84", "#2f3f66", "#5f4a3a", "#f1f1f4", "#4d6650", "#b8576f", "#e6a9c2", "#8a74c0"],
    shoes: ["흰 운동화", "검정 운동화", "색깔 운동화", "하이탑", "워커", "구두", "슬리퍼"],
    bag: ["없음", "검정 책가방", "색깔 책가방", "곰돌이 키링 가방", "슬링백"],
    outfit: ["평상복", "멜빵바지", "교복", "한복", "체육복", "농구 유니폼", "정장", "우주복", "해적", "마법사", "닌자", "요리사", "의사", "소방관", "공룡", "곰", "토끼", "펭귄", "로봇", "꿀벌", "딸기", "축구 유니폼", "탐정", { n: "황금 기사", sp: "csKnight" }, { n: "용", sp: "csDragon" }, { n: "임금님 망토", sp: "csKing" }, { n: "천사 날개", sp: "csAngel" }, { n: "은하 슈트", sp: "csGalaxy" }, { n: "번개 히어로", sp: "csHero" }],
    hat: ["없음", "야구모자", "비니", "밀짚모자", "마법사 모자", "헤드폰", "고양이 귀", "버킷햇", "요리사 모자", "해적 모자", "고깔모자", "갓", "거꾸로 쓴 모자", "베레모", "새싹", { n: "왕관", sp: "csCrown" }, { n: "유니콘 뿔", sp: "csHorn" }, { n: "후광", sp: "csHalo" }],
    acc: ["없음", "동그란 안경", "선글라스", "목도리", "볼터치", "콧수염", "안대", "주근깨", "나비넥타이"],
    held: ["없음", "책", "연필", "마법 지팡이", "풍선", "기타", "축구공", "아이스크림", "깃발", "꽃다발", "우산", "돋보기", "엄지척"],
    pet: ["없음", "강아지", "고양이", "병아리", "토끼", "펭귄", "거북이", { n: "아기 용", sp: "csBabyDragon" }, { n: "작은 유니콘", sp: "csBabyUni" }, { n: "꼬마 로봇", sp: "csBabyBot" }]
  };
  var AV_N = { outfit: "코스튬", hat: "모자", pet: "반려동물" };
  var ITEMS = {}, LIST = [];
  function addItem(o) { ITEMS[o.id] = o; LIST.push(o); }
  WALLS.forEach(function (w) { addItem({ id: w.id, step: "wall", n: w.n, k: w.p, c: w.c, c2: w.c2, special: !!w.special }); });
  STEPS.concat(EXTRA).forEach(function (st) { (CAT[st.id] || []).forEach(function (a) { addItem({ id: a[0], step: st.id, n: a[1], k: a[2], c: a[3] || "", c2: a[4] || "", special: !!a[5] }); }); });
  Object.keys(AV_N).forEach(function (part) { AV[part].forEach(function (o, i) { if (o.sp) addItem({ id: o.sp, step: "costume", n: o.n, k: part, i: i, c: "", c2: "", special: true }); }); });
  function itemOf(id) { return Object.prototype.hasOwnProperty.call(ITEMS, id) ? ITEMS[id] : null; }
  function stepOf(id) { var l = STEPS.concat(EXTRA); for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return null; }
  /* 선택판에 나오는 아이템: 선생님이 고른 목록이 있으면 그것만, 없으면 그 단계의 보통 아이템 전부 */
  function boardItems(b) {
    var step = S(b.step) || "wall", only = (Array.isArray(b.items) ? b.items : S(b.items).split(",")).filter(Boolean);
    return LIST.filter(function (o) { return o.step === step && (only.length ? only.indexOf(o.id) >= 0 : !o.special || step === "costume"); });
  }
  function parseParts(s) { var o; try { o = JSON.parse(S(s) || "{}"); } catch (e) { o = {}; } o = o && typeof o === "object" ? o : {}; return { u: o.u || {}, m: Array.isArray(o.m) ? o.m : [], p: o.p || {} }; }
  function houseRow(st, no) { var r = st.rows("houses").filter(function (h) { return S(h.no) === no; })[0], h = parseParts(r && r.parts); h.wall = r ? S(r.wall) : ""; return h; }
  function saveHouse(st, stu, h, now) { st.put("houses", ["no"], { no: stu.no, nick: stu.nick, wall: h.wall, updatedAt: now, parts: JSON.stringify({ u: h.u, m: h.m, p: h.p }) }); }
  /* 집에 달기(on=false 면 떼기) */
  function equip(st, stu, it, on, now) {
    if (it.step === "costume") return;
    var h = houseRow(st, stu.no);
    if (it.step === "wall") h.wall = on ? it.id : h.wall;
    else if (stepOf(it.step).multi) { h.m = h.m.filter(function (x) { return x !== it.id; }); if (on) h.m.push(it.id); else delete h.p[it.id]; }
    else if (on) h.u[it.step] = it.id; else delete h.u[it.step];
    saveHouse(st, stu, h, now);
  }
  function validLook(st, no, k) {
    var o = {}; if (!k || typeof k !== "object") return null;
    for (var part in AV) { var i = Math.floor(N(k[part])), v = AV[part][i]; if (v == null) return null; if (v.sp && !owns(st, no, v.sp)) return null; o[part] = i; }
    return o;
  }
  function wallOf(id) { for (var i = 0; i < WALLS.length; i++) if (WALLS[i].id === id) return WALLS[i]; return null; }
  var ADJ = ["용감한", "씩씩한", "반짝이는", "행복한", "똑똑한", "다정한", "신나는", "빛나는", "든든한", "상냥한", "활기찬", "재빠른", "멋진", "즐거운", "명랑한", "슬기로운", "부지런한", "당당한", "친절한", "포근한", "따뜻한", "유쾌한", "차분한", "푸른", "꿈꾸는"];
  var ANI = ["수달", "여우", "파랑새", "사슴", "코알라", "돌고래", "토끼", "다람쥐", "펭귄", "부엉이", "호랑이", "고양이", "강아지", "햄스터", "참새", "제비", "백조", "사자", "치타", "표범", "두루미", "독수리", "알파카", "얼룩말", "나비"];
  /* 표(시트)마다 열 순서와 시트에 보이는 한글 제목 */
  var TABLES = {
    students: { name: "학생", cols: ["no", "nick", "seed", "plot", "pin", "claimedAt"], labels: ["접속 코드", "닉네임", "아바타 씨앗", "땅 번호", "(사용 안 함)", "처음 접속 시각"] },
    posts: { name: "게시글", cols: ["id", "board", "title", "body", "due", "at", "place", "cls"], labels: ["글 번호", "게시판(activity/homework)", "제목", "내용", "마감일", "올린 시각", "건물", "반(0=모두)"] },
    config: { name: "설정", cols: ["key", "value"], labels: ["항목", "값"] },
    subs: { name: "제출", cols: ["postId", "no", "nick", "text", "at", "updatedAt", "place"], labels: ["과제 번호", "접속 코드", "닉네임", "답안", "처음 제출", "마지막 수정", "건물"] },
    grants: { name: "지급", cols: ["id", "no", "nick", "wood", "brick", "glass", "stone", "note", "ref", "at"], labels: ["지급 번호", "접속 코드", "닉네임", "목재", "벽돌", "유리", "돌", "피드백·사유", "과제 번호", "지급 시각"] },
    homes: { name: "집터", cols: ["no", "nick", "x", "z", "at"], labels: ["접속 코드", "닉네임", "가로 위치(x)", "세로 위치(z)", "집터 정한 시각"] },
    lands: { name: "땅", cols: ["no", "nick", "tiles", "openedAt", "updatedAt"], labels: ["접속 코드", "닉네임", "건물 배치(JSON)", "땅 받은 시각", "마지막 수정"] },
    boards: { name: "선택판", cols: ["id", "title", "limit", "postId", "open", "at", "step", "per", "items"], labels: ["선택판 번호", "제목", "한 보기당 인원(0=제한 없음)", "제출해야 하는 과제 번호", "열림(1)/마감(0)", "만든 시각", "집 짓기 단계", "한 사람이 고를 개수", "나오는 아이템(비우면 전부)"] },
    picks: { name: "선택", cols: ["boardId", "no", "nick", "item", "at"], labels: ["선택판 번호", "접속 코드", "닉네임", "고른 아이템", "고른 시각"] },
    gifts: { name: "특별지급", cols: ["id", "no", "nick", "item", "note", "at"], labels: ["지급 번호", "접속 코드", "닉네임", "받은 아이템", "사유", "지급 시각"] },
    lots: { name: "마을집터", cols: ["no", "nick", "lot", "at"], labels: ["접속 코드", "닉네임", "집터 번호", "고른 시각"] },
    houses: { name: "내집", cols: ["no", "nick", "wall", "updatedAt", "parts"], labels: ["접속 코드", "닉네임", "지금 쓰는 벽", "마지막 수정", "집에 단 아이템과 자리(JSON)"] },
    avatars: { name: "아바타", cols: ["no", "nick", "look", "updatedAt"], labels: ["접속 코드", "닉네임", "꾸미기(JSON)", "마지막 수정"] },
    rewards: { name: "보상", cols: ["id", "secret", "title", "wood", "brick", "glass", "stone", "items", "open", "at"], labels: ["보상 번호", "비밀 열쇠(고치지 마세요)", "차시·제목", "목재", "벽돌", "유리", "돌", "아이템", "열림(1)/마감(0)", "만든 시각"] },
    claims: { name: "보상수령", cols: ["code", "rewardId", "title", "no", "nick", "at"], labels: ["쓴 보상 코드", "보상 번호", "차시·제목", "접속 코드", "닉네임", "받은 시각"] }
  };
  var HOME_R = 92 * 1.8, HOME_GAP = 26, TOWN_X = 40, TOWN_Z = -17, TOWN_KEEP = 54; // 대륙 안쪽 반지름, 집터 사이 최소 거리(미터)
  var LIM = { text: 3000, body: 5000, title: 100, note: 300 };

  function S(v) { return v == null ? "" : String(v); }
  function N(v) { var n = Number(v); return isFinite(n) ? n : 0; }
  function fail(code) { return { ok: false, error: code }; }
  function pid(plot) { return "p" + plot; }

  function students(st) { return st.rows("students").map(function (r) { return { no: S(r.no), nick: S(r.nick), seed: S(r.seed), plot: N(r.plot), pin: S(r.pin), claimedAt: N(r.claimedAt) }; }); }
  /* 접속 코드: "반-다섯 글자" (예: 3-K7P2M). 헷갈리는 글자(0 O 1 I L)는 뺀다. 학번·이름은 받지 않는다. */
  var CODE_ABC = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  function normCode(c) { var m = /^(\d{1,2})([A-Z0-9]{5})$/.exec(S(c).toUpperCase().replace(/[^A-Z0-9]/g, "")); return m ? m[1] + "-" + m[2] : ""; }
  /* 반 번호가 두 자리면 "-" 없이 붙여 써도 뒤의 다섯 글자가 코드 */
  function newCode(st, cls) {
    for (;;) {
      var c = cls + "-";
      for (var i = 0; i < 5; i++) c += CODE_ABC[Math.floor(Math.random() * CODE_ABC.length)];
      if (!byNo(st, c)) return c;
    }
  }
  /* ----- 보상 코드 (지문 어휘 체크 앱과 함께 씀) -----
     선생님이 보상을 만들면 열쇠 16자(보상 번호 3 + 비밀 13)가 나온다. 어휘 앱 서버가 이 열쇠로 학생마다 다른 코드 12자(보상 번호 3 + 일련 5 + 확인 4)를 만든다.
     코드 만드는 방법은 class/vocab-check/apps-script.gs 의 couponFor_ 와 똑같아야 한다. */
  function sha256(str) {
    var K = [], H = [], n = 2, i, j;
    for (; K.length < 64; n++) { for (j = 2; j * j <= n && n % j; j++) ; if (j * j > n) { if (H.length < 8) H.push((Math.pow(n, 1 / 2) * 4294967296) | 0); K.push((Math.pow(n, 1 / 3) * 4294967296) | 0); } }
    var s = unescape(encodeURIComponent(str)) + "\x80", w = [], len = (s.length - 1) * 8;
    while (s.length % 64 !== 56) s += "\x00";
    for (i = 0; i < s.length; i++) w[i >> 2] = (w[i >> 2] || 0) | (s.charCodeAt(i) << (24 - (i % 4) * 8));
    w.push(0, len);
    var rot = function (x, k) { return (x >>> k) | (x << (32 - k)); };
    for (j = 0; j < w.length; j += 16) {
      var x = w.slice(j, j + 16), a = H.slice();
      for (i = 0; i < 64; i++) {
        if (i > 15) { var p = x[i - 15], q = x[i - 2]; x[i] = (x[i - 16] + (rot(p, 7) ^ rot(p, 18) ^ (p >>> 3)) + x[i - 7] + (rot(q, 17) ^ rot(q, 19) ^ (q >>> 10))) | 0; }
        var t1 = (a[7] + (rot(a[4], 6) ^ rot(a[4], 11) ^ rot(a[4], 25)) + ((a[4] & a[5]) ^ (~a[4] & a[6])) + K[i] + x[i]) | 0;
        var t2 = ((rot(a[0], 2) ^ rot(a[0], 13) ^ rot(a[0], 22)) + ((a[0] & a[1]) ^ (a[0] & a[2]) ^ (a[1] & a[2]))) | 0;
        a = [(t1 + t2) | 0, a[0], a[1], a[2], (a[3] + t1) | 0, a[4], a[5], a[6]];
      }
      for (i = 0; i < 8; i++) H[i] = (H[i] + a[i]) | 0;
    }
    var out = []; H.forEach(function (h) { out.push(h >>> 24, (h >>> 16) & 255, (h >>> 8) & 255, h & 255); });
    return out;
  }
  function rnd(n) { var s = ""; for (var i = 0; i < n; i++) s += CODE_ABC[Math.floor(Math.random() * CODE_ABC.length)]; return s; }
  function enc(str, n) { return sha256(str).slice(0, n).map(function (b) { return CODE_ABC[b % CODE_ABC.length]; }).join(""); }
  function couponOk(secret, code) { return enc(secret + "|m|" + code.slice(3, 8), 4) === code.slice(8); }
  /* 보상에 담긴 선택권: items 칸에 "?단계*개수:내놓을 아이템|…" 으로 적는다. 코드를 넣은 학생에게 그 학생만의 선택판이 열린다 */
  function rewardBoards(r) {
    return S(r.items).split(",").map(function (t) {
      var m = /^\?(\w+)\*(\d)(?::(.*))?$/.exec(t), s = m && stepOf(m[1]);
      return s ? { id: "~" + S(r.id) + ":" + s.id, title: S(r.title) + " · " + s.n + " 고르기", limit: 0, postId: "", open: S(r.open), at: r.at, step: s.id, per: s.multi ? Number(m[2]) || 1 : 1, items: (m[3] || "").replace(/\|/g, ",") } : null;
    }).filter(Boolean);
  }
  function boardOut(b) { return { id: S(b.id), title: S(b.title), limit: N(b.limit), postId: S(b.postId), open: S(b.open) === "1", at: N(b.at), step: S(b.step) || "wall", per: Math.max(1, N(b.per)), items: boardItems(b).map(function (o) { return o.id; }) }; }
  function rewardItems(r) { return S(r.items).split(",").map(itemOf).filter(Boolean); }
  var PLACES = { command: 1, school: 1, library: 1, plaza: 1, gym: 1, post: 1 }; // 본도의 건물
  /* 반마다 있는 광장게시판(class/post-board)의 판 코드. 1반부터 차례로 */
  var PLAZA = ["rkk5shatjqky", "vsp6sffguztr", "vff2e2jnwv7m", "xfzjdsb4ehaa", "kj45hjb6vwer", "nhztnry5xj3w"];
  var sameName = function (x) { return S(x).replace(/\s/g, ""); };
  var LOTS = 36; // 반마다 있는 섬 마을의 집터 수
  function clsOf(no) { return parseInt(no, 10) || 0; }
  /* 학생의 접속 코드를 바꿀 때 모든 표를 함께 옮긴다 */
  function moveRows(st, from, patch) {
    ["subs", "grants", "lands", "homes", "picks", "gifts", "houses", "lots", "avatars", "claims", "students"].forEach(function (t) {
      var hit = st.rows(t).filter(function (r) { return S(r.no) === from; });
      if (!hit.length) return;
      st.del(t, function (r) { return S(r.no) === from; });
      hit.forEach(function (r) { for (var k in patch) if (t === "students" || r[k] !== undefined) r[k] = patch[k]; st.add(t, r); });
    });
  }
  function byNo(st, no) { no = S(no); var l = students(st); for (var i = 0; i < l.length; i++) if (l[i].no === no) return l[i]; return null; }
  function byPid(st, id) { var l = students(st); for (var i = 0; i < l.length; i++) if (pid(l[i].plot) === S(id)) return l[i]; return null; }
  function parseTiles(s) { try { var o = JSON.parse(S(s) || "{}"); return o && typeof o === "object" ? o : {}; } catch (e) { return {}; } }
  function costOf(tiles) {
    var c = { wood: 0, brick: 0, glass: 0, stone: 0 };
    Object.keys(tiles).forEach(function (k) { var b = BUILD[tiles[k]]; if (b) for (var m in b.cost) c[m] += b.cost[m]; });
    return c;
  }
  function earned(st, no) {
    var e = { wood: 0, brick: 0, glass: 0, stone: 0 };
    st.rows("grants").forEach(function (g) { if (S(g.no) === S(no)) MK.forEach(function (m) { e[m] += N(g[m]); }); });
    return e;
  }
  function ensureLand(st, stu, now) {
    var has = st.rows("lands").some(function (l) { return S(l.no) === stu.no; });
    if (!has) st.put("lands", ["no"], { no: stu.no, nick: stu.nick, tiles: "{}", openedAt: now, updatedAt: now });
  }

  function owns(st, no, item) {
    var f = function (r) { return S(r.no) === S(no) && S(r.item) === item; };
    return st.rows("picks").some(f) || st.rows("gifts").some(f);
  }

  /* ----- 로그인 확인 ----- */
  function who(st, req) {
    if (req.tpw != null && req.tpw !== "") {
      var pw = S(st.cfg("teacherPw"));
      if (!pw) return { err: "setup" };
      return S(req.tpw) === pw ? { role: "teacher" } : { err: "badtpw" };
    }
    if (req.code != null && req.code !== "") {
      var code = normCode(req.code), stu = code && byNo(st, code);
      return stu ? { role: "student", stu: stu } : { err: "badcode" };
    }
    return { role: "guest" };
  }

  /* ----- 화면에 보낼 상태 ----- */
  function stateFor(st, w) {
    var list = students(st), idOf = {};
    list.forEach(function (s) { idOf[s.no] = pid(s.plot); });
    var out = { ok: true, v: st.version(), role: w.role, now: Date.now() };
    out.students = list.sort(function (a, b) { return a.plot - b.plot; }).map(function (s) {
      var o = { id: pid(s.plot), cls: clsOf(s.no), nick: s.nick, seed: s.seed, plot: s.plot, claimed: s.claimedAt > 0 };
      if (w.role === "teacher") o.no = s.no;
      return o;
    });
    out.posts = st.rows("posts").map(function (p) { return { id: S(p.id), board: S(p.board), title: S(p.title), body: S(p.body), due: S(p.due), at: N(p.at), place: S(p.place), cls: N(p.cls) }; }).sort(function (a, b) { return b.at - a.at; });
    out.lands = {};
    st.rows("lands").forEach(function (l) { if (idOf[S(l.no)]) out.lands[idOf[S(l.no)]] = { tiles: parseTiles(l.tiles), openedAt: N(l.openedAt) }; });
    out.homes = {};
    st.rows("homes").forEach(function (h) { if (idOf[S(h.no)]) out.homes[idOf[S(h.no)]] = { x: N(h.x), z: N(h.z) }; });
    var mine = w.role === "student" ? w.stu.no : null;
    if (mine) out.me = idOf[mine];
    out.grants = st.rows("grants").filter(function (g) { return w.role === "teacher" || (mine && S(g.no) === mine); }).map(function (g) {
      return { id: S(g.id), no: idOf[S(g.no)] || "", items: { wood: N(g.wood), brick: N(g.brick), glass: N(g.glass), stone: N(g.stone) }, note: S(g.note), ref: S(g.ref), at: N(g.at) };
    });
    out.subs = st.rows("subs").filter(function (s) { return w.role === "teacher" || (mine && S(s.no) === mine); }).map(function (s) {
      return { postId: S(s.postId), no: idOf[S(s.no)] || "", text: S(s.text), at: N(s.at), updatedAt: N(s.updatedAt) };
    });
    var claims = st.rows("claims"), rewards = st.rows("rewards"), prize = [];
    if (mine) rewards.forEach(function (r) { if (claims.some(function (c) { return S(c.no) === mine && S(c.rewardId) === S(r.id); })) prize = prize.concat(rewardBoards(r)); });
    out.boards = st.rows("boards").concat(prize).map(boardOut).sort(function (a, b) { return b.at - a.at; });
    out.picks = st.rows("picks").filter(function (p) { return idOf[S(p.no)]; }).map(function (p) { return { boardId: S(p.boardId), no: idOf[S(p.no)], item: S(p.item), at: N(p.at) }; });
    out.gifts = st.rows("gifts").filter(function (g) { return w.role === "teacher" || (mine && S(g.no) === mine); }).map(function (g) { return { no: idOf[S(g.no)] || "", item: S(g.item), note: S(g.note), at: N(g.at) }; });
    /* 본도 문명 단계를 정하는 건물별 누적 제출 수 (모든 반 합산) */
    out.progress = {};
    st.rows("subs").forEach(function (s) { var k = S(s.place) || "post"; out.progress[k] = (out.progress[k] || 0) + 1; });
    out.config = {};
    st.rows("config").forEach(function (c) { out.config[S(c.key)] = S(c.value); });
    out.lots = {};
    st.rows("lots").forEach(function (l) { if (idOf[S(l.no)]) out.lots[idOf[S(l.no)]] = N(l.lot); });
    out.houses = {};
    st.rows("houses").forEach(function (h) { if (!idOf[S(h.no)]) return; var p = parseParts(h.parts); out.houses[idOf[S(h.no)]] = { wall: wallOf(S(h.wall)) ? S(h.wall) : "", u: p.u, m: p.m.filter(itemOf), p: p.p }; });
    /* 보상: 열쇠는 선생님에게만. 학생에게는 받은 것만 */
    out.plaza = 1; // 광장게시판 글을 확인할 수 있는 서버
    out.coupon = 2; // 2: 보상에 선택권을 담을 수 있는 서버
    out.rewards = w.role !== "teacher" ? [] : rewards.map(function (r) { return { id: S(r.id), key: S(r.id) + S(r.secret), title: S(r.title), mats: { wood: N(r.wood), brick: N(r.brick), glass: N(r.glass), stone: N(r.stone) }, items: rewardItems(r).map(function (o) { return o.id; }), picks: rewardBoards(r).map(boardOut), open: S(r.open) === "1", at: N(r.at) }; }).sort(function (a, b) { return b.at - a.at; });
    out.claims = claims.filter(function (c) { return w.role === "teacher" || (mine && S(c.no) === mine); }).map(function (c) { return { rewardId: S(c.rewardId), title: S(c.title), no: idOf[S(c.no)] || "", at: N(c.at) }; });
    out.avatars = {}; out.steps = 1; // steps: 집 짓기 전체판을 아는 서버라는 표시
    st.rows("avatars").forEach(function (a) { if (idOf[S(a.no)]) out.avatars[idOf[S(a.no)]] = parseTiles(a.look); });
    return out;
  }

  function newNick(st, taken) {
    for (var i = 0; i < 2000; i++) {
      var n = ADJ[Math.floor(Math.random() * ADJ.length)] + ANI[Math.floor(Math.random() * ANI.length)];
      if (!taken[n]) return n;
    }
    return "시민" + Math.floor(Math.random() * 9000 + 1000);
  }
  function validTiles(t) {
    if (!t || typeof t !== "object") return false;
    var ks = Object.keys(t);
    if (ks.length > 64) return false;
    for (var i = 0; i < ks.length; i++) {
      var m = /^([0-7]),([0-7])$/.exec(ks[i]);
      if (!m || !BUILD[t[ks[i]]]) return false;
    }
    return true;
  }
  function items(it) {
    var o = { wood: 0, brick: 0, glass: 0, stone: 0 }, any = false;
    MK.forEach(function (m) { var n = Math.floor(N(it && it[m])); if (n > 0) { o[m] = Math.min(99, n); any = true; } });
    return { o: o, any: any };
  }

  var WRITES = { setTower: 1, setLot: 1, login: 1, newCode: 1, submit: 1, saveLand: 1, setHome: 1, addPost: 1, delPost: 1, addStudents: 1, reroll: 1, delStudent: 1, openLand: 1, grant: 1, addBoard: 1, setBoard: 1, delBoard: 1, gift: 1, pick: 1, setWall: 1, useItem: 1, placeItems: 1, setLook: 1, addReward: 1, setReward: 1, delReward: 1, redeem: 1, plazaCheck: 1 };
  var TEACHER = { setTower: 1, newCode: 1, addPost: 1, delPost: 1, addStudents: 1, reroll: 1, delStudent: 1, openLand: 1, grant: 1, addBoard: 1, setBoard: 1, delBoard: 1, gift: 1, addReward: 1, setReward: 1, delReward: 1 };

  function route(st, req) {
    var a = S(req.action), now = Date.now();
    if (a === "ping") return { ok: true, app: "ereverse" };
    var w = who(st, req);
    if (w.err) return fail(w.err);
    if (TEACHER[a] && w.role !== "teacher") return fail("needteacher");
    if (a === "state") {
      if (req.v != null && S(req.v) === S(st.version())) return { ok: true, same: true, v: st.version(), role: w.role };
      return stateFor(st, w);
    }
    if (a === "here") { if (w.role === "guest" || !st.live) return fail("action"); return meet(st.live, w.stu ? pid(w.stu.plot) : "", req); }
    if (a === "myid") return w.stu ? { ok: true, id: pid(w.stu.plot) } : fail("badcode");
    if (!WRITES[a]) return fail("action");

    if (a === "login") {
      if (w.role !== "student") return fail("badcode");
      if (w.stu.claimedAt) return stateFor(st, w);
      var me = w.stu;
      st.put("students", ["no"], { no: me.no, nick: me.nick, seed: me.seed, plot: me.plot, pin: "", claimedAt: now });
    } else if (a === "submit") {
      if (w.role !== "student") return fail("needstudent");
      var post = st.rows("posts").filter(function (p) { return S(p.id) === S(req.postId) && S(p.board) === "homework"; })[0];
      if (!post) return fail("nopost");
      var text = S(req.text).trim();
      if (!text) return fail("empty");
      if (text.length > LIM.text) return fail("toolong");
      var old = st.rows("subs").filter(function (s) { return S(s.postId) === S(post.id) && S(s.no) === w.stu.no; })[0];
      st.put("subs", ["postId", "no"], { postId: S(post.id), no: w.stu.no, nick: w.stu.nick, text: text, at: old ? N(old.at) : now, updatedAt: now, place: PLACES[S(post.place)] ? S(post.place) : "post" });
      ensureLand(st, w.stu, now);
    } else if (a === "plazaCheck") {
      /* 광장 활동: 우리 반 게시판에 내 닉네임으로 쓴 새 글이 있으면 제출로 친다. 글 하나는 활동 하나에만 쓴다 */
      if (w.role !== "student") return fail("needstudent");
      var pp = st.rows("posts").filter(function (p) { return S(p.id) === S(req.postId) && S(p.board) === "plaza"; })[0], cl = clsOf(w.stu.no);
      if (!pp || (N(pp.cls) && N(pp.cls) !== cl)) return fail("nopost");
      var ms = st.rows("subs").filter(function (s) { return S(s.no) === w.stu.no; });
      if (ms.some(function (s) { return S(s.postId) === S(pp.id); })) return stateFor(st, w);
      if (!PLAZA[cl - 1]) return fail("noplaza");
      var bp = st.boardPosts ? st.boardPosts(cl, w.stu) : null;
      if (!bp) return fail("plazadown");
      var KST = 324e5, from = Math.floor((N(pp.at) + KST) / 864e5) * 864e5 - KST; // 활동을 연 날(한국 시간) 0시부터 쓴 글
      var hit = bp.filter(function (p) { return !p.parent && sameName(p.name) === sameName(w.stu.nick) && N(p.at) >= from && !ms.some(function (s) { return S(s.text).indexOf("(글 번호 " + p.id + ")") >= 0; }); }).sort(function (x, y) { return N(x.at) - N(y.at); })[0];
      if (!hit) return fail("noplazapost");
      st.put("subs", ["postId", "no"], { postId: S(pp.id), no: w.stu.no, nick: w.stu.nick, text: "광장게시판에 올린 글: " + (S(hit.title).slice(0, 60) || "제목 없음") + " (글 번호 " + S(hit.id) + ")", at: now, updatedAt: now, place: "plaza" });
    } else if (a === "saveLand") {
      if (w.role !== "student") return fail("needstudent");
      var land = st.rows("lands").filter(function (l) { return S(l.no) === w.stu.no; })[0];
      if (!land) return fail("noland");
      if (!validTiles(req.tiles)) return fail("badtiles");
      var spent = costOf(req.tiles), have = earned(st, w.stu.no);
      for (var i = 0; i < MK.length; i++) if (spent[MK[i]] > have[MK[i]]) return fail("lack");
      st.put("lands", ["no"], { no: w.stu.no, nick: w.stu.nick, tiles: JSON.stringify(req.tiles), openedAt: N(land.openedAt), updatedAt: now });
    } else if (a === "setHome") {
      if (w.role !== "student") return fail("needstudent");
      var ln = st.rows("lands").filter(function (l) { return S(l.no) === w.stu.no; })[0];
      if (!ln) return fail("noland");
      var hx = Math.round(N(req.x) * 10) / 10, hz = Math.round(N(req.z) * 10) / 10;
      if (!isFinite(hx) || !isFinite(hz) || Math.hypot(hx, hz) > HOME_R || Math.hypot(hx - TOWN_X, hz - TOWN_Z) < TOWN_KEEP) return fail("badspot");
      var clash = st.rows("homes").some(function (h) { return S(h.no) !== w.stu.no && Math.hypot(N(h.x) - hx, N(h.z) - hz) < HOME_GAP; });
      if (clash) return fail("spotTaken");
      st.put("homes", ["no"], { no: w.stu.no, nick: w.stu.nick, x: hx, z: hz, at: now });
    } else if (a === "pick") {
      if (w.role !== "student") return fail("needstudent");
      var bd = st.rows("boards").filter(function (b) { return S(b.id) === S(req.boardId); })[0];
      if (/^~/.test(S(req.boardId))) st.rows("rewards").forEach(function (r) { // 보상 코드로 받은 선택권
        if (st.rows("claims").some(function (c) { return S(c.no) === w.stu.no && S(c.rewardId) === S(r.id); })) rewardBoards(r).forEach(function (b) { if (b.id === S(req.boardId)) bd = b; });
      });
      if (!bd || S(bd.open) !== "1") return fail("closed");
      var it0 = itemOf(S(req.item)), step = stepOf(S(bd.step) || "wall"), per = step.multi ? Math.max(1, N(bd.per)) : 1;
      if (!it0 || boardItems(bd).indexOf(it0) < 0) return fail("baditem");
      if (S(bd.postId) && !st.rows("subs").some(function (s) { return S(s.postId) === S(bd.postId) && S(s.no) === w.stu.no; })) return fail("needsub");
      var here = st.rows("picks").filter(function (p) { return S(p.boardId) === S(bd.id); }), my = here.filter(function (p) { return S(p.no) === w.stu.no; });
      var drop = function (id) { st.del("picks", function (p) { return S(p.boardId) === S(bd.id) && S(p.no) === w.stu.no && S(p.item) === id; }); if (!owns(st, w.stu.no, id)) equip(st, w.stu, itemOf(id), false, now); };
      if (my.some(function (p) { return S(p.item) === it0.id; })) { if (!step.multi) return stateFor(st, w); drop(it0.id); }  // 모으는 단계에서 다시 누르면 취소
      else {
        if (step.multi && owns(st, w.stu.no, it0.id)) return fail("have");
        var others = here.filter(function (p) { return S(p.item) === it0.id && S(p.no) !== w.stu.no && clsOf(p.no) === clsOf(w.stu.no); }).length;
        if (N(bd.limit) > 0 && others >= N(bd.limit)) return fail("full");
        if (my.length >= per) { if (per > 1) return fail("permax"); drop(S(my[0].item)); }
        st.add("picks", { boardId: S(bd.id), no: w.stu.no, nick: w.stu.nick, item: it0.id, at: now });
        ensureLand(st, w.stu, now);
        equip(st, w.stu, it0, true, now);
      }
    } else if (a === "setTower") {
      st.put("config", ["key"], { key: "tower", value: S(Math.max(1, Math.min(4, Math.floor(N(req.tower)) || 1))) });
    } else if (a === "setLot") {
      if (w.role !== "student") return fail("needstudent");
      var lot = Math.floor(N(req.lot));
      if (!(lot >= 1 && lot <= LOTS)) return fail("badspot");
      if (st.rows("lots").some(function (l) { return N(l.lot) === lot && clsOf(l.no) === clsOf(w.stu.no) && S(l.no) !== w.stu.no; })) return fail("lotTaken");
      st.put("lots", ["no"], { no: w.stu.no, nick: w.stu.nick, lot: lot, at: now });
      ensureLand(st, w.stu, now);
    } else if (a === "setWall" || a === "useItem") {
      if (w.role !== "student") return fail("needstudent");
      var ui = itemOf(S(req.item));
      if (!ui || !owns(st, w.stu.no, ui.id)) return fail("notowned");
      equip(st, w.stu, ui, req.on !== false, now);
    } else if (a === "placeItems") {
      if (w.role !== "student") return fail("needstudent");
      var hp = houseRow(st, w.stu.no), pos = {};
      hp.m.forEach(function (id) { var v = req.pos && req.pos[id]; if (Array.isArray(v) && v.length === 3) pos[id] = v.map(function (n) { return Math.round(Math.max(-99, Math.min(99, N(n))) * 10) / 10; }); });
      hp.p = pos; saveHouse(st, w.stu, hp, now);
    } else if (a === "setLook") {
      if (w.role !== "student") return fail("needstudent");
      var look = validLook(st, w.stu.no, req.look);
      if (!look) return fail("notowned");
      st.put("avatars", ["no"], { no: w.stu.no, nick: w.stu.nick, look: JSON.stringify(look), updatedAt: now });
    } else if (a === "addBoard") {
      var bt = S(req.title).trim().slice(0, LIM.title);
      if (!bt) return fail("empty");
      var bs = stepOf(S(req.step) || "wall");
      if (!bs) return fail("baditem");
      var bi = (Array.isArray(req.items) ? req.items : []).filter(function (id) { var o = itemOf(S(id)); return o && o.step === bs.id; });
      st.add("boards", { id: st.uid(), title: bt, limit: Math.max(0, Math.min(99, Math.floor(N(req.limit)))), postId: S(req.postId), open: "1", at: now, step: bs.id, per: bs.multi ? Math.max(1, Math.min(5, Math.floor(N(req.per)) || 1)) : 1, items: bi.join(",") });
    } else if (a === "setBoard") {
      var b1 = st.rows("boards").filter(function (b) { return S(b.id) === S(req.id); })[0];
      if (!b1) return fail("closed");
      b1.open = req.open ? "1" : "0";
      st.put("boards", ["id"], b1);
    } else if (a === "delBoard") {
      st.del("boards", function (b) { return S(b.id) === S(req.id); });
    } else if (a === "gift") {
      var gw = itemOf(S(req.item));
      if (!gw) return fail("baditem");
      var tg = (Array.isArray(req.ids) ? req.ids : []).map(function (x) { return byPid(st, x); }).filter(Boolean);
      if (!tg.length) return fail("nostudent");
      tg.forEach(function (t) {
        st.add("gifts", { id: st.uid(), no: t.no, nick: t.nick, item: gw.id, note: S(req.note).trim().slice(0, LIM.note), at: now });
        ensureLand(st, t, now);
        equip(st, t, gw, true, now);
      });
    } else if (a === "addReward") {
      var rt = S(req.title).trim().slice(0, LIM.title), rm = items(req.mats), rl = (Array.isArray(req.items) ? req.items : []).filter(function (id, i, l) { return itemOf(S(id)) && l.indexOf(id) === i; }).slice(0, 20);
      (Array.isArray(req.picks) ? req.picks : []).slice(0, 5).forEach(function (p) {
        var ps = p && stepOf(S(p.step)); if (!ps) return;
        var only = (Array.isArray(p.items) ? p.items : []).map(S).filter(function (id) { var o = itemOf(id); return o && o.step === ps.id; });
        rl.push("?" + ps.id + "*" + (ps.multi ? Math.max(1, Math.min(5, Math.floor(N(p.per)) || 1)) : 1) + (only.length ? ":" + only.join("|") : ""));
      });
      if (!rt || (!rm.any && !rl.length)) return fail("empty");
      var rid; do { rid = rnd(3); } while (st.rows("rewards").some(function (r) { return S(r.id) === rid; }));
      st.add("rewards", { id: rid, secret: rnd(13), title: rt, wood: rm.o.wood, brick: rm.o.brick, glass: rm.o.glass, stone: rm.o.stone, items: rl.join(","), open: "1", at: now });
    } else if (a === "setReward") {
      var r1 = st.rows("rewards").filter(function (r) { return S(r.id) === S(req.id); })[0];
      if (!r1) return fail("badcoupon");
      r1.open = req.open ? "1" : "0";
      st.put("rewards", ["id"], r1);
    } else if (a === "delReward") {
      st.del("rewards", function (r) { return S(r.id) === S(req.id); });
    } else if (a === "redeem") {
      if (w.role !== "student") return fail("needstudent");
      var cp = S(req.coupon).toUpperCase().replace(/[^A-Z0-9]/g, "");
      var rw = cp.length === 12 && st.rows("rewards").filter(function (r) { return S(r.id) === cp.slice(0, 3); })[0];
      if (!rw || !couponOk(S(rw.secret), cp)) return fail("badcoupon");
      if (S(rw.open) !== "1") return fail("rewardoff");
      var used = st.rows("claims");
      if (used.some(function (c) { return S(c.rewardId) === S(rw.id) && S(c.no) === w.stu.no; })) return fail("gotreward");
      if (used.some(function (c) { return S(c.code) === cp; })) return fail("usedcoupon");
      var gi = rewardItems(rw), gm = items(rw), why = "보상 코드: " + S(rw.title);
      st.add("claims", { code: cp, rewardId: S(rw.id), title: S(rw.title), no: w.stu.no, nick: w.stu.nick, at: now });
      ensureLand(st, w.stu, now);
      if (gm.any) st.add("grants", { id: st.uid(), no: w.stu.no, nick: w.stu.nick, wood: gm.o.wood, brick: gm.o.brick, glass: gm.o.glass, stone: gm.o.stone, note: why, ref: "", at: now });
      gi.forEach(function (o) {
        if (owns(st, w.stu.no, o.id)) return;
        st.add("gifts", { id: st.uid(), no: w.stu.no, nick: w.stu.nick, item: o.id, note: why, at: now });
        equip(st, w.stu, o, true, now);
      });
      st.bump(); var rs = stateFor(st, w); rs.got = { title: S(rw.title), mats: gm.o, items: gi.map(function (o) { return o.id; }), picks: rewardBoards(rw).map(function (b) { return b.step; }) }; return rs;
    } else if (a === "addPost") {
      var board = S(req.board) === "homework" || S(req.board) === "plaza" ? S(req.board) : "activity", title = S(req.title).trim().slice(0, LIM.title);
      if (!title) return fail("empty");
      st.add("posts", { id: st.uid(), board: board, title: title, body: S(req.body).slice(0, LIM.body), due: /^\d{4}-\d{2}-\d{2}$/.test(S(req.due)) ? S(req.due) : "", at: now, place: PLACES[S(req.place)] ? S(req.place) : "", cls: Math.max(0, Math.min(20, Math.floor(N(req.cls)))) });
    } else if (a === "delPost") {
      st.del("posts", function (p) { return S(p.id) === S(req.id); });
    } else if (a === "addStudents") {
      var cls = Math.floor(N(req.cls)), num = Math.floor(N(req.count));
      if (!(cls >= 1 && cls <= 20 && num >= 1 && num <= 40)) return fail("badclass");
      var cur = students(st), taken = {}, maxPlot = -1;
      cur.forEach(function (s) { taken[s.nick] = 1; maxPlot = Math.max(maxPlot, s.plot); });
      for (var k = 0; k < num; k++) {
        var nick = newNick(st, taken); taken[nick] = 1;
        st.add("students", { no: newCode(st, cls), nick: nick, seed: nick + st.uid(), plot: ++maxPlot, pin: "", claimedAt: "" });
      }
      st.bump(); var r = stateFor(st, w); r.added = num; return r;
    } else if (a === "reroll" || a === "delStudent" || a === "newCode" || a === "openLand") {
      var s0 = byPid(st, req.id);
      if (!s0) return fail("nostudent");
      if (a === "reroll") {
        var tk = {}; students(st).forEach(function (s) { tk[s.nick] = 1; });
        var nn = newNick(st, tk);
        moveRows(st, s0.no, { nick: nn, seed: nn + st.uid() });
      } else if (a === "delStudent") {
        st.del("students", function (r) { return S(r.no) === s0.no; });
        ["subs", "grants", "lands", "homes", "picks", "gifts", "houses", "lots", "avatars", "claims"].forEach(function (t) { st.del(t, function (r) { return S(r.no) === s0.no; }); });
      } else if (a === "newCode") {
        moveRows(st, s0.no, { no: newCode(st, parseInt(s0.no, 10) || 1) });
      } else ensureLand(st, s0, now);
    } else if (a === "grant") {
      var it = items(req.items), note = S(req.note).trim().slice(0, LIM.note);
      if (!it.any && !note) return fail("empty");
      var targets = (Array.isArray(req.ids) ? req.ids : [req.id]).map(function (x) { return byPid(st, x); }).filter(Boolean);
      if (!targets.length) return fail("nostudent");
      targets.forEach(function (t) {
        st.add("grants", { id: st.uid(), no: t.no, nick: t.nick, wood: it.o.wood, brick: it.o.brick, glass: it.o.glass, stone: it.o.stone, note: note, ref: S(req.ref), at: now });
      });
    }
    st.bump();
    return stateFor(st, who(st, req));
  }

  /* 걸어 다니는 친구 위치: 시트에 적지 않고 잠깐만 기억한다. live: { put(id, 글자), all([id]) → {id: 글자} }. room: m 본도, v+반 마을 */
  function meet(live, id, req) {
    var room = S(req.room).slice(0, 8), n = function (x) { x = Number(x); return isFinite(x) ? Math.round(Math.max(-200, Math.min(200, x)) * 10) / 10 : 0; }, now = Date.now(), out = [];
    if (!/^(m|v\d+)$/.test(room)) return fail("bad");
    if (id) live.put(id, JSON.stringify([room, n(req.x), n(req.z), n(req.r), now]));
    var ids = (Array.isArray(req.ids) ? req.ids : []).map(S).filter(function (x) { return /^p\d+$/.test(x) && x !== id; }).slice(0, 250), got = ids.length ? live.all(ids) : {};
    ids.forEach(function (x) { try { var p = JSON.parse(got[x]); if (p && p[0] === room && now - p[4] < 15000) out.push([x, p[1], p[2], p[3]]); } catch (e) {} });
    return { ok: true, near: out };
  }

  function handle(st, req) {
    try { return route(st, req || {}); }
    catch (e) { return { ok: false, error: "server", msg: String(e && e.message || e) }; }
  }

  return { HOME_R: HOME_R, HOME_GAP: HOME_GAP, handle: handle, meet: meet, PLAZA: PLAZA, isWrite: function (a) { return !!WRITES[a]; }, TABLES: TABLES, MK: MK, BUILD: BUILD, WALLS: WALLS, wallOf: wallOf, STEPS: STEPS, EXTRA: EXTRA, LIST: LIST, itemOf: itemOf, stepOf: stepOf, AV: AV, LIM: LIM, enc: enc };
})();


// ---------------- 구글 시트 저장소 ----------------
function _sheet(t) {
  var def = EreverseCore.TABLES[t], ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(def.name);
  if (!sh) {
    sh = ss.insertSheet(def.name);
    sh.getRange(1, 1, 1, def.labels.length).setValues([def.labels]).setFontWeight("bold");
    sh.setFrozenRows(1);
    sh.getRange(1, 1, sh.getMaxRows(), def.cols.length).setNumberFormat("@");
  }
  else if (sh.getLastColumn() < def.labels.length) { // 앱이 새로워져 열이 늘었을 때: 새 제목만 덧붙인다
    if (sh.getMaxColumns() < def.labels.length) sh.insertColumnsAfter(sh.getMaxColumns(), def.labels.length - sh.getMaxColumns());
    sh.getRange(1, 1, 1, def.labels.length).setValues([def.labels]).setFontWeight("bold");
    sh.getRange(1, 1, sh.getMaxRows(), def.cols.length).setNumberFormat("@");
  }
  return sh;
}
/* 시트를 읽는 일이 가장 느리다. 표를 통째로 5분 동안 기억해 두고, 자료가 바뀌면(번호 V가 오르면) 새로 읽는다 */
var FORMAT = "2-", MEM, KEPT, DIRTY, MISS, SHEETS, PROPS, BUMPED, PARTS = 20, PART = 30000;
function _begin() { MEM = {}; KEPT = null; DIRTY = {}; MISS = false; SHEETS = {}; PROPS = null; BUMPED = false; }
function _props() { return PROPS || (PROPS = PropertiesService.getScriptProperties().getProperties()); }
function _tab(t) { return SHEETS[t] || (SHEETS[t] = _sheet(t)); }
function _keys() { var k = []; for (var i = 0; i < PARTS; i++) k.push("T" + STORE.version() + "_" + i); return k; }
function _kept() {
  if (KEPT) return KEPT;
  KEPT = {};
  try {
    var k = _keys(), got = CacheService.getScriptCache().getAll(k), s = "", n = Number((got[k[0]] || "0|").split("|")[0]);
    for (var i = 0; i < n; i++) { if (!got[k[i]]) return KEPT; s += got[k[i]].slice(got[k[i]].indexOf("|") + 1); }
    if (n) KEPT = JSON.parse(s);
  } catch (e) { KEPT = {}; }
  return KEPT;
}
function _keep() {
  if (!MISS) return;
  for (var t in EreverseCore.TABLES) if (!MEM[t]) return;
  try {
    var s = JSON.stringify(MEM), n = Math.ceil(s.length / PART), k = _keys(), o = {};
    if (n > PARTS) return;
    for (var i = 0; i < n; i++) o[k[i]] = n + "|" + s.slice(i * PART, (i + 1) * PART);
    CacheService.getScriptCache().putAll(o, 300);
  } catch (e) {}
}
function _read(t) {
  var cols = EreverseCore.TABLES[t].cols, sh = SHEETS[t] || SpreadsheetApp.getActiveSpreadsheet().getSheetByName(EreverseCore.TABLES[t].name);
  if (!sh) { _tab(t); return []; }
  return sh.getDataRange().getValues().slice(1).map(function (v) {
    var o = {}; cols.forEach(function (c, i) { var x = v[i]; o[c] = x == null ? "" : typeof x === "number" || typeof x === "boolean" ? x : String(x); }); return o;
  });
}
function _rows(t) {
  if (!MEM[t]) { if (!DIRTY[t] && _kept()[t]) MEM[t] = _kept()[t]; else { MEM[t] = _read(t); MISS = true; } }
  return MEM[t].map(function (r) { var o = {}; for (var k in r) o[k] = r[k]; return o; });
}
function _touch(t) { delete MEM[t]; DIRTY[t] = true; }
function _vals(t, o) { return EreverseCore.TABLES[t].cols.map(function (c) { return o[c] == null ? "" : String(o[c]); }); }
function _same(r, keys, o) { return keys.every(function (k) { return String(r[k]) === String(o[k]); }); }
var STORE = {
  rows: _rows,
  put: function (t, keys, o) {
    var list = _read(t), sh = _tab(t), cols = EreverseCore.TABLES[t].cols, row = -1;   // 줄 번호가 필요하니 시트를 직접 읽는다
    for (var i = 0; i < list.length; i++) if (_same(list[i], keys, o)) { row = i + 2; break; }
    if (row < 0) row = sh.getLastRow() + 1;
    sh.getRange(row, 1, 1, cols.length).setValues([_vals(t, o)]); _touch(t);
  },
  add: function (t, o) {
    var sh = _tab(t), cols = EreverseCore.TABLES[t].cols;
    sh.getRange(sh.getLastRow() + 1, 1, 1, cols.length).setValues([_vals(t, o)]); DIRTY[t] = true;
    if (MEM[t]) { var row = {}; _vals(t, o).forEach(function (x, i) { row[cols[i]] = x; }); MEM[t].push(row); }   // 여러 줄을 더할 때 시트를 되풀이해 읽지 않게
  },
  del: function (t, pred) {
    var list = _read(t), sh = _tab(t);
    for (var i = list.length - 1; i >= 0; i--) if (pred(list[i])) { sh.deleteRow(i + 2); _touch(t); }
  },
  cfg: function (n) { return n === "teacherPw" ? (_props().TEACHER_PW || TEACHER_PW) : ""; },
  version: function () { return FORMAT + (_props().V || "1"); },
  bump: function () { SpreadsheetApp.flush(); var v = String(Number(_props().V || "1") + 1); PropertiesService.getScriptProperties().setProperty("V", v); PROPS.V = v; BUMPED = true; },
  uid: function () { return Utilities.getUuid().slice(0, 8); }
};

/* 걸어 다니는 친구 위치: 구글의 임시 기억 공간(캐시)에 20초만 둔다. 자주 불리므로 시트를 읽지 않는다 */
var LIVE = {
  put: function (id, s) { CacheService.getScriptCache().put("P" + id, s, 20); },
  all: function (ids) { var got = CacheService.getScriptCache().getAll(ids.map(function (x) { return "P" + x; })), o = {}; for (var k in got) o[k.slice(1)] = got[k]; return o; }
};
STORE.live = LIVE;
function _here(req) {
  if (req.tpw || !req.code) return EreverseCore.handle(STORE, req);
  var c = CacheService.getScriptCache(), k = "W" + String(req.code).slice(0, 20), id = c.get(k);
  if (!id) { var r = EreverseCore.handle(STORE, { action: "myid", code: req.code }); _keep(); if (!r.ok) return r; id = r.id; c.put(k, id, 1800); }
  return EreverseCore.meet(LIVE, id, req);
}

/* 광장게시판 글 읽기: 한 반이 한꺼번에 눌러도 괜찮게 10초 동안 기억하고, 자료를 잠그기(lock) 전에 읽는다 */
var BOARD_URL = "https://script.google.com/macros/s/AKfycbz4ssayOuO9Kc3UbP7df7SnE84OeIj_8ElQ3XimEuP50APtX_iZY2sKiDRQLQOXaHnvxg/exec", BOARD = null;
function _board(cls, fresh) {
  var id = EreverseCore.PLAZA[cls - 1], c = CacheService.getScriptCache(), k = "B" + cls;
  BOARD = null; if (!id) return false;
  var kept = !fresh && c.get(k);
  if (kept) { BOARD = JSON.parse(kept); return true; }
  try {
    var r = JSON.parse(UrlFetchApp.fetch(BOARD_URL, { method: "post", contentType: "text/plain;charset=utf-8", payload: JSON.stringify({ action: "load", board: id }), muteHttpExceptions: true }).getContentText());
    if (!r.ok) return false;
    BOARD = r.posts.filter(function (p) { return !p.parent; }).map(function (p) { return { id: p.id, name: p.name, title: p.title, at: p.at }; });
    try { c.put(k, JSON.stringify(BOARD), 10); } catch (e) {}
  } catch (e) { console.error("광장게시판을 읽지 못했어요: " + e); }
  return false;
}
STORE.boardPosts = function () { return BOARD; };
/* 처음 한 번: 위쪽 함수 고르는 칸에서 allowBoard 를 고르고 [실행]을 누르면 게시판을 읽는 권한을 물어봐요 */
function allowBoard() { _board(1, true); console.log(BOARD ? "됐어요! 1반 게시판의 글 " + BOARD.length + "개를 읽었어요." : "읽지 못했어요. 위에 나온 오류를 확인하세요."); }

function doGet() { return _out({ ok: true, app: "ereverse" }); }

function doPost(e) {
  var req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return _out({ ok: false, error: "bad" }); }
  _begin();
  if (req.action === "here") return _out(_here(req));
  if (!EreverseCore.isWrite(req.action)) { var seen = EreverseCore.handle(STORE, req); _keep(); return _out(seen); }
  if (req.action === "plazaCheck") {
    var cls = parseInt(req.code, 10), old = _board(cls, false), ans = _write(req);
    if (old && ans.error === "noplazapost") { _board(cls, true); _begin(); ans = _write(req); }   // 기억해 둔 목록에 없으면 새로 읽는다
    return _out(ans);
  }
  return _out(_write(req));
}
function _write(req) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { var done = EreverseCore.handle(STORE, req); if (!Object.keys(DIRTY).length || BUMPED) _keep(); return done; }
  finally { try { if (Object.keys(DIRTY).length && !BUMPED) STORE.bump(); } finally { lock.releaseLock(); } }
}

function _out(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }
