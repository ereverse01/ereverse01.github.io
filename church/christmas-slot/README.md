# 산타의 질문 슬롯머신

크리스마스 목장 나눔용. 아이패드(TV 연결)에서 슬롯머신을 돌리고, 퀴즈는 각자 휴대폰으로 제출한다.

- TV(아이패드): `index.html` — 설정 → QR 입장 → 게임
- 휴대폰: `play.html` — TV의 QR로 들어옴
- 질문·퀴즈·순서표: `data.js`
- 그림: `icons.js`
- 연습 모드: `index.html?local=1` (같은 브라우저의 다른 탭에서 휴대폰 화면을 열어 시험)

## Firebase 준비 (한 번만)

1. https://console.firebase.google.com 에서 프로젝트 추가 (애널리틱스는 꺼도 됨)
2. 왼쪽 메뉴 빌드 → Realtime Database → 데이터베이스 만들기 → 위치 아무거나 → **테스트 모드로 시작**
3. 화면 맨 위의 주소(`https://…firebaseio.com` 또는 `…firebasedatabase.app`)를 복사
4. TV 설정 화면의 "휴대폰 연결" 칸에 붙여 넣기 (또는 `firebase-config.js`에 넣기)

테스트 모드 규칙은 30일 뒤 만료된다. 계속 쓰려면 규칙을 아래처럼 바꾼다.

```json
{ "rules": { "rooms": { ".read": true, ".write": true } } }
```

## 배경음악

- 기본은 내장 오르골(고요한 밤). TV 설정 화면 → 배경음악 → MP3 파일 고르기로 바꾸면 그 아이패드에 저장된다.
- 모든 기기에서 같은 곡을 쓰려면 `music/` 폴더에 파일을 넣고 `music/list.json`에 파일 이름을 적는다. 예: `["silent-night.mp3", "joy.mp3"]`
- 저작권 걱정 없는 곡만 넣을 것 (예: Pixabay Music, YouTube 오디오 보관함의 무료 곡).
