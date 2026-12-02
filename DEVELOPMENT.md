# 펀펀영어 (woojin-phonics) 개발 노트

유지보수와 기능 개선을 이어서 하기 위한 문서입니다. 설계 판단의 이유, 구현된 기능, 변경 이력, 앞으로 하기로 한 일을 한곳에 모았습니다.

- 사용법은 `매뉴얼.html`(부모용)에 있습니다. 이 문서는 **코드를 고치는 사람**을 위한 것입니다.
- `PROJECT.md`는 2026년 6월 기준이라 현재 코드와 맞지 않습니다(이미지 출처, 파일 크기, 게임 구성 등). 이 문서를 우선하세요.
- 코드와 이 문서가 다르면 코드가 맞습니다. 고친 뒤에는 해당 절을 함께 고쳐 주세요.

---

## 0. 현재 상태 한눈에

| 항목 | 값 |
|---|---|
| 마지막 배포 | `release-20260901-1842` |
| 배포 후 아직 안 올라간 코드 | 세트학습 단계 라벨 `퀴즈` → `활동` (`WordSetCourse.js`, `App.js`) |
| 저장소에 없는 새 파일 | `매뉴얼.html`, `활동-샘플.html`, `DEVELOPMENT.md` (다음 배포 때 함께 커밋됨) |
| 진행 중이던 작업 | 세트학습 "활동" 단계에 새 활동 3종 추가 — **샘플 UI까지만 만들었고 앱에는 미구현** (9.1절) |
| 빌드 | 통과 (경고는 기존 것만) |

---

## 1. 프로젝트 개요

8세 아이를 위한 한국어 기반 영어 파닉스·읽기 학습 PWA입니다.

| 항목 | 내용 |
|---|---|
| 주소 | `https://jychoi0858-wj.github.io/woojin-phonics` |
| 저장소 | `github.com/jychoi0858-wj/woojin-phonics` — **공개** (무료 계정으로 Pages를 쓰려면 공개여야 함) |
| 스택 | React 19 + Create React App 5, Firebase Auth + Firestore (Spark 무료 요금제) |
| 음성 | Azure Speech SDK (TTS + 발음 평가), 미설정 시 브라우저 TTS |
| 번역 | Gemini → Azure Translator → 무료 번역 순서로 시도 |
| 그림 | ARASAAC 픽토그램 API (키 불필요, CC BY-NC-SA) |
| OCR | Azure Vision Read API → 실패 시 Tesseract.js |
| 사용 기기 | 아이패드, 안드로이드 태블릿(레노버 샤오신패드) **가로모드** |

### 배포

`deploy.bat`을 **직접 실행**합니다. 빌드 → `gh-pages` 브랜치 배포 → `git add -A` → 커밋 → `pull --rebase` → push → 태그 순서입니다.

- `gh-pages` 도구가 `node_modules/.cache/gh-pages`에 저장소 사본을 들고 있습니다. 저장소를 다시 만들었거나 `couldn't find remote ref refs/heads/gh-pages` 오류가 나면 `npx gh-pages-clean` 후 다시 실행합니다.
- 태블릿에 반영이 안 되면 설정의 **🔄 최신 버전으로 업데이트**를 누릅니다(`updateCheck.js`).

---

## 2. 지켜야 할 원칙

사용자가 명시적으로 정한 것들입니다. 어기면 되돌리는 비용이 큽니다.

1. **자동 배포 금지.** 배포는 사용자가 `deploy.bat`으로만 합니다. 코드 작업 중 배포 명령을 실행하지 않습니다.
2. **저작권 음원은 공개 저장소에 넣지 않습니다.** Read Naturally 발음 음원(`phonics-mp3`, `phonics-cut`)은 Firestore에만 둡니다. `deploy.bat`이 `git add -A`를 쓰므로 **새 폴더·파일을 만들면 `.gitignore`부터 확인**합니다. 한 번 실수로 올라가서 저장소를 삭제하고 다시 만든 이력이 있습니다(7절).
3. **Firebase Storage는 못 씁니다.** Blaze 요금제가 필요해서입니다. 바이너리는 Firestore에 base64로 넣습니다(문서당 1MiB 한도).
4. **가로모드만 고려합니다.**
5. **그림 매칭은 믿지 않습니다.** ARASAAC 검색 결과가 단어와 어긋나는 일이 잦습니다. 그림에 의존하는 활동(그림 보고 고르기, 단어↔그림 짝맞추기)은 만들지 않습니다.
6. **큰 기능은 제안 → 선택 → 구현 순서.** 사용자가 "코딩하지 말고 제안만"을 자주 요청합니다. 설계 질문에는 먼저 안을 내고 고르게 합니다.
7. **새 UI는 실제 화면 구조를 먼저 확인하고 만듭니다.** CSS 값만 베끼면 안 어울립니다. 세트학습 화면은 바깥 틀(`.wsc-embed`)까지 포함해 봐야 합니다(9.1절의 교훈).
8. **기존 기능과 겹치는지 먼저 확인합니다.** "받아쓰기"를 새 활동으로 만들었다가 기존 `HintQuiz`와 같은 조작이라 철회했습니다.
9. **AI 번역은 묶어서 한 번에.** 단어를 하나씩 등록할 때 자동 번역하지 않습니다. 무료 한도(하루 약 20회)를 모든 기기가 함께 씁니다.

---

## 3. 코드 구조

`src/` 기준입니다. 줄 수는 2026년 12월 시점 값입니다.

### 뼈대

| 파일 | 줄 | 역할 |
|---|---|---|
| `App.js` | 5396 | 최상위. 화면 전환, 단어학습 화면, 설정, 단어·문장 관리, OCR, 번역 체인, TTS, 약점 기록 |
| `App.css` | 7086 | 전체 스타일 |
| `index.css` | 131 | CSS 변수(`--font-kr: Jua`, `--font-en: Nunito`), 전역 초기화, **버튼 폰트 상속 규칙** |
| `firebase.js` | 648 | Auth, Firestore 읽기·쓰기 전부 |
| `LoginScreen.js` | 218 | 로그인·가입 |
| `ErrorBoundary.js` | 67 | 흰 화면 대신 복구 화면. `woojin-crash-logs`에 최근 10건 |
| `useBackHandler.js` | 60 | 뒤로가기를 한 단계씩 처리하는 전역 핸들러 스택 |
| `notice.js` | 40 | 상단 안내 배너(음성 실패·한도) |
| `updateCheck.js` | 58 | 캐시를 무시하고 새 버전 받기 |
| `patchNotes.js` | 62 | 첫 화면 패치 노트. 맨 위 항목의 `version`을 바꾸면 한 번 다시 뜸 |
| `logger.js` | 70 | 진단 로그 |

### 단어 학습

| 파일 | 줄 | 역할 |
|---|---|---|
| `WordList.js` | 322 | 단어 학습(목록형). 듣기·읽기·뜻·그림, 소리 조각, 같은 소리 듣기, ⚠️ 이유 팝업 |
| `WordSetCourse.js` | 280 | 세트 학습. 듣기 → 쓰기 → 활동 → 말하기, 진도 저장, 마지막 게임 |
| `HintQuiz.js` | 244 | 글자 타일로 단어 완성 ("활동" 단계의 현재 유일한 내용) |
| `TraceWord.js` | 272 | 따라쓰기. 겹친 정도 55% 이상이면 통과 |
| `PronunceCheck.js` | 326 | 말하기 평가. 연속 인식 + 수동 종료 |
| `ReviewQuiz.js` | 77 | 복습 퀴즈. 약점 단어 우선 |
| `learningStats.js` | 45 | ⚠️ 판정 기준과 이유 문구 |
| `setProgress.js` | 120 | 세트학습 이어서 하기. 기기 저장 + 계정 동기화 |
| `speechMatch.js` | 102 | 인식 결과와 정답 비교(편집 거리, 동음어, 토큰 병합) |
| `lessonSort.js` | 36 | Lesson 정렬 |

### 파닉스

| 파일 | 줄 | 역할 |
|---|---|---|
| `phonics.js` | 730 | **규칙 엔진.** 단어 → 소리 조각 분리, 예외 단어, 소리로 단어 찾기 |
| `phonicsData.js` | 235 | 7단계 구성, 소리별 표시 정보·예시 단어, 설명 문구 |
| `phonicsAudio.js` | 293 | 음원 저장·캐시·재생, 음량 정규화, 순차 재생 예약 |
| `PhonicsCourse.js` | 708 | 소리 지도 + 한 소리 학습 4단계 + 단어 추가 팝업 |
| `PhonicsCourse.css` | 373 | 위 화면 스타일 |
| `phonicsProgress.js` | 79 | 소리별 별·정답률 |
| `phonicsWords.js` | 58 | 소리별 직접 넣은 연습 단어 |
| `phonicsSync.js` | 61 | 위 둘을 계정과 동기화 |

### 문장·책·게임

| 파일 | 줄 | 역할 |
|---|---|---|
| `SentenceLearning.js` | 1819 | 문장 학습, 끊어읽기, 발음 평가, 문장 퀴즈 |
| `SentenceSetCourse.js` | 309 | 문장 세트학습. 듣기 → 따라 말하기 → 읽기 |
| `SentenceMemorize.js` | 734 | 문장 암기, 자체 관리 팝업 |
| `BackgroundPlay.js` | 358 | 잠금화면 재생(문장을 하나의 WAV로 합성) |
| `SongModal.js` | 340 | 유튜브 노래 |
| `syllableUtils.js` | 329 | 음절 분리(CMU 사전) |
| `BookReading.js` | 1148 | 서재, 리더, 책 등록 |
| `SliceGame.js` | 752 | 단어 베기 |
| `SlingshotGame.js` | 742 | 새총 |
| `ttsCache.js` | 302 | TTS 음성 IndexedDB 캐시(최대 1000개), 재생 |

### 쓰지 않는 코드

`import`가 없어 실행되지 않습니다. 정리 대상입니다(9.4절).

- `MatchGame.js`(단어↔그림 짝맞추기), `AlphabetMatchGame.js`, `SentenceRunGame.js`
- `App.js`의 `startLearning`과 구형 인라인 학습 흐름(`learnView === 'home'`의 이미지·마이크 UI)
- `App.js`의 Pixabay 조회 함수(설정 입력란만 남아 있음)
- `screen === 'slice'` / `'shoot'` 전체화면 경로(헤더 버튼이 주석 처리됨)

---

## 4. 데이터

### Firestore

```
users/{uid}/data/
  words               단어 Lesson 전체 (뜻, 지정 그림, wordStats 포함)
  sentences           문장 Lesson 전체 (뜻, sentStats 포함)
  memorize            문장 암기
  logs                학습 기록
  reading_progress    책 읽던 페이지
  alphabet_progress   (미사용 게임용)
  phonics_learning    { progress: {소리id: {stars,tries,best}}, words: {소리id: [단어]} }
  set_progress        { items: {"word-{id}": {idx, stage, at}} }

shared/
  config              API 키들 — 모든 기기 공용
  ai-usage            AI 번역 사용량 (날짜별, 전 기기 합산)
  profiles, migration

books/{bookId}        책 본문 + 이미지 주소 (모든 계정이 같은 서재)
phonics/{파일명}      { data: base64, updatedAt } — 파닉스 음원 56개
```

- `firebase.js`의 로더는 **실패와 없음을 구분**합니다. 실패는 `undefined` 또는 `null`(함수마다 다름, 주석 확인), 없음은 빈 값입니다. 실패했을 때 기기 저장분을 빈 값으로 덮어쓰지 않게 하려는 장치이니 새 로더도 같은 방식으로 만듭니다.
- 책 그림은 Firestore가 아니라 저장소 `main` 브랜치의 `book-images/{bookId}/p{n}.jpg`에 있고, raw 주소만 저장합니다. 지금 62MB인데 그중 한 권(`book-1782097416793`)이 PNG라 52MB입니다.

### localStorage

| 키 | 내용 | 계정 동기화 |
|---|---|---|
| `woojin-phonics-prog` | 파닉스 별·정답률 | ✅ `phonicsSync.js` |
| `woojin-phonics-words` | 소리별 직접 넣은 단어 | ✅ `phonicsSync.js` |
| `woojin-setprog` | 세트학습 진도(한 덩어리). 예전 `woojin-setprog-*` 키는 열 때 자동 이전 | ✅ `setProgress.js` |
| 단어·문장·암기 데이터 키 | Firestore 사본(오프라인용) | ✅ 원본이 Firestore |
| `woojin-azure-*`, `woojin-github-token` 등 키 | `shared/config`의 캐시 | ✅ |
| `woojin-judge-mode`, `woojin-pass-threshold` | 읽기 판정 방식, 합격 점수 | ❌ 기기별 |
| `woojin-lesson-sort-key` / `-order` | Lesson 정렬 | ❌ |
| `sl-content-scale`, `woojin-cc-size` | 글자·자막 크기 | ❌ |
| `woojin-prompt-story-template` / `-image-template` | 책 프롬프트 골격 | ❌ |
| `woojin-patch-seen` | 패치 노트 본 기록 | ❌ |
| `woojin-gemini-model`, `woojin-gemini-nothink` | 그 기기에서 되는 모델 학습 결과 | ❌ (의도) |
| `woojin-crash-logs`, `woojin-translate-log` | 진단 | ❌ (의도) |

### IndexedDB

- `woojin-phonics-audio` — 파닉스 음원 바이트. 한 번 받으면 오프라인 재생
- TTS 캐시 — `ttsCache.js`, LRU 1000개

### 동기화 방식 (파닉스·세트학습 공통)

1. 로그인 직후 `pull…(uid)` — 서버 것과 기기 것을 **합쳐서** 양쪽에 저장
   - 파닉스 진도: 별·시도·최고점 모두 큰 쪽
   - 직접 넣은 단어: 합집합(소리당 30개)
   - 세트학습: `at`이 더 최근인 쪽, 24시간 지난 것은 버림
2. 변경 시 `push…()` — 0.7~0.9초 모아서 한 번 저장
3. 서버 조회 실패 시 기기 내용을 건드리지 않음

새로 계정 저장으로 옮길 데이터가 생기면 이 패턴을 그대로 씁니다.

---

## 5. 기능 설명

### 5.1 화면

헤더 순서: `🔤 파닉스` · `🍎 단어학습`(기본) · `📝 문장 학습` · `📖 문장 암기` · `📚 책 읽기` · `⚙️ 설정`

`App.js`의 `screen` 상태로 갈립니다. 파닉스 화면만 `<main className="learning-main phonics-main">`으로 세로 스크롤을 엽니다(`.learning-main`은 기본이 `overflow: hidden`).

### 5.2 단어학습

`learnView` 값으로 왼쪽 패널이 바뀝니다.

| 값 | 화면 | 진행 |
|---|---|---|
| `list` | 📖 단어 학습 | 목록에서 자유롭게 듣기·읽기·뜻·그림 |
| `course` | 🎒 세트 학습 | 단어마다 듣기 → 쓰기 → 활동 → 말하기, 끝에 게임 |
| `review` | 🔁 오늘 복습 | 활동 → 말하기만 |
| `fixweak` | ⚠️ 어려워한 단어 다시 | ⚠️ 단어만 활동 → 말하기. 진도 저장 안 함 |
| `reviewquiz` | 📝 복습 퀴즈 | 여러 Lesson에서 최대 10문제 |

**세트 학습 화면 구조** — 새 활동을 만들 때 이 틀 안에 들어갑니다.

```
.wsc-embed                 흰 패널, max 760px, padding 18px 52px
  .wsc-progress
    .wsc-word-count        "단어 3 / 8"
    .wsc-stages            알약 4개 (.active 파랑 / .done 연두)
    .wsc-bar > .wsc-bar-fill
  .wsc-stage-body
    .wa-card               흰 바탕 위 흰 블록 — 테두리·그림자가 없어 카드로 보이지 않음
  .wsc-nav-side.wsc-prev   왼쪽 가장자리 둥근 ‹ 버튼
```

단계 정의는 `WordSetCourse.js`의 `STAGE_DEFS`입니다. 키는 `quiz`로 남아 있고 **라벨만 `활동`**입니다.

**메달(🏅)** — 세트 학습을 끝까지 하고 이어지는 게임까지 깼을 때만 붙습니다. `wordGameFromCourseRef`로 "세트학습 경유"인지 구분합니다. 목록 아래 `🎮 도전!`으로 깬 것, "나중에 할래요"로 건너뛴 것은 메달이 없습니다.

**단어 학습 목록의 잠금 규칙** — 재생 중에는 그 단어의 멈춤만 누를 수 있고, 다른 단어의 뜻·그림은 닫힙니다. `playing` 상태 문자열(`"{i}-word"`, `"{i}-phsound"`, `"{i}-phfriends"`)로 구분합니다.

### 5.3 약점 기록

`day.wordStats[단어] = { ok, ng, streak, lastNgAt, reasons }` (문장은 `sentStats`).

- **⚠️ 조건**: `ng > 0 && streak < 3` (`learningStats.js`의 `isWeakStat`, `GRADUATE_STREAK = 3`)
- **깔끔한 성공**만 `streak`을 올립니다. 활동(HintQuiz)은 틀린 조합 0회 + 힌트 0회, 말하기는 첫 시도 통과
- **말하기 실패·건너뛰기는 감점하지 않습니다.** 음성 인식이 불안정해서 기계 탓일 수 있는 걸로 아이를 깎지 않으려는 결정입니다
- 같은 단어가 여러 Lesson에 있으면 **날짜가 가장 최근인 Lesson 한 곳**에만 기록합니다
- 단어를 지우면 기록도 지웁니다
- 게임 결과는 반영하지 않습니다(사용자 결정)

**복습 퀴즈** — 대상 단어는 1·3·7·14·30일 전(`SPACED_TARGETS`)에 가까운 Lesson에서 모읍니다. 10문제 중 최대 6문제를 약점 단어로 채웁니다. Lesson 날짜가 비어 있으면 대상에서 빠집니다.

### 5.4 파닉스

**소리 지도** — 7단계 54개 소리(`phonicsData.js`의 `STAGES`). 잠금 없이 아무 소리나 고를 수 있습니다(`isStageOpen`은 항상 `true` — 사용자가 잠금을 빼 달라고 함). 별은 정답률 90% 이상 3개, 70% 이상 2개, 40% 이상 1개이고 내려가지 않습니다.

**한 소리 학습 4단계** (`PhonicsLesson`)

| 단계 | 키 | 내용 |
|---|---|---|
| ① 소리 듣기 | `listen` | 음원 3회(1.5초 간격), 입 모양 힌트, "혼자 낼 때 vs 단어 속" 안내, 예시 단어 4개, ➕ 단어 추가 |
| ② 이어 읽기 | `blend` | 조각 타일이 3번 돌며 점점 빨라지다 합쳐짐 → TTS → 🎤 읽기. 조각별 설명 카드. 채점 없음 |
| ③ 귀로 찾기 | `ear` | 글자를 가리고 소리로 3문제 |
| ④ 눈으로 찾기 | `eye` | 그 소리를 내는 글자 짚기 3문제. 짚을 단어가 없으면 건너뜀 |

연습 단어 우선순위: **직접 넣은 단어 → 등록된 단어 → 기본 예시**. 그 소리로 시작하는 단어를 앞에 둡니다(`wordsForSound`).

**단어학습 쪽 소리 조각** — `WordList.js`에서 단어를 펼치면 대표 패턴 강조, `🔈 소리 듣기`(위 반복·간격 설정을 따름), `👬 같은 소리 듣기`가 나옵니다. 예외 단어는 "통째로 기억해요" 안내로 바뀝니다.

### 5.5 문장·책·게임·설정

`매뉴얼.html`에 사용 관점으로 정리돼 있습니다. 코드 관점에서 알아둘 것만 적습니다.

- **읽기 평가**(단어·문장 공통) — `startContinuousRecognitionAsync`로 계속 듣고, 아이가 **다 말했어요**를 눌러야 채점합니다. 조용하다고 끊지 않습니다(사용자 요구). 단어 판정 모드에서는 `PronunciationAssessmentConfig`를 붙이지 않습니다 — 붙이면 Azure가 인식 결과를 정답 문장 쪽으로 끌어당깁니다.
- **단어 판정의 관대함** — `speechMatch.js`가 편집 거리, 동음어 묶음(`HOMO_GROUPS`), 숫자→영단어, 인접 토큰 병합(`o` + `kay` → `okay`)을 봅니다. `fridge`가 `bridge`로만 인식되어 못 넘어가던 문제에서 출발했습니다.
- **잠금화면 재생** — 문장과 침묵을 하나의 WAV로 합쳐 단일 `<audio>`로 돌립니다. 여러 음원을 이어 틀면 화면이 꺼질 때 멈춥니다.
- **게임** — 세트학습 끝에 베기·새총 중 하나가 50% 확률로 나옵니다. 오답 보기는 그 Lesson 단어에서 뽑습니다.
- **번역 체인** — Gemini(묶음 요청, 같은 Lesson 단어를 문맥으로 전달) → Azure → 무료. `thinkingConfig`를 거부하는 모델은 옵션 없이 재시도하고, 404면 사용 가능 모델을 조회합니다. 429에서는 모델을 바꾸지 않고 `retryDelay`만큼 기다립니다(모델을 돌리면 한도만 낭비). 단어는 사전형(`파다`), 문장은 `~해요` 말투로 통일합니다.

---

## 6. 핵심 설계 상세

### 6.1 파닉스 규칙 엔진 (`phonics.js`)

**함수가 두 갈래입니다. 이게 가장 큰 기술 부채입니다.**

| 함수 | 방식 | 쓰는 곳 |
|---|---|---|
| `findPattern(word)` | 정규식 `RULES`를 위에서부터 훑어 **대표 소리 하나** 반환 | `WordList`의 소리 조각 강조, `findSoundFriends` |
| `splitGraphemes(word)` | 단어를 **소리 조각 전체**로 분리 | 파닉스 탭 전부 (`wordHasSound`, `marksForSound`, `wordsForSound`, `checkWordForSound`) |

두 함수는 예외 목록을 따로 갖고 있어 결과가 어긋날 수 있습니다(예: `th-voiced` 목록이 서로 다름). `findPattern`을 `splitGraphemes` 기반으로 다시 만드는 것이 올바른 정리 방향입니다(9.3절).

**`splitGraphemes` 처리 순서**

1. 예외 단어(`IRREGULAR`, 193개)면 `[{ text, whole: true }]` 반환 — 쪼개지 않음
2. 어미 분리: `-ing` → `-ed` → `-s` (하나만)
3. 매직 e 위치 계산(`longVowelAt`). `making`·`placed`처럼 e를 떼고 붙인 `-ing`/`-ed`에만 가상 e 적용. **복수 `-s`에는 적용하지 않음**
4. 왼쪽부터 `GRAPHEMES`(65개, 긴 것 먼저)로 묶고, 안 묶이면 글자 하나씩. 위치 조건 다수(`kn`/`gn`/`wr`/`gh`는 맨 앞만, `tion`/`ture`/`are`/`ure`는 끝만 등)
5. 떼어 둔 어미 붙이기(`-ed`는 앞 소리에 따라 t/d)
6. `applyBlendExceptions` → `applySilentLetters` — 낱말 목록 기반 보정

조각 형태: `{ text, sound, silent?, whole?, tail? }`. `sound`는 `SOUND_FILES`의 키입니다.

**정확도** — CMU 발음 사전과 대조한 값입니다.

| 대상 | 정확도 |
|---|---|
| 1음절 단어 1200개 | 95.1% |
| 1~2음절 2000개 | 78.4% |
| 빈출 1000개 | 약 75% |
| 빈출 3000개 | 약 66% |

남은 오차는 대부분 강세 없는 음절의 schwa 축약(`different`, `government`)이라 글자 규칙으로는 못 잡습니다. 측정 방법은 10절에 있습니다. **규칙을 고치면 반드시 다시 측정**하세요. 한 줄 고쳐서 다른 계통이 무너진 일이 여러 번 있었습니다.

**기본 예시 단어 216개(54소리 × 4)는 전부 엔진을 통과해야 합니다.** 예외 단어를 추가했는데 그게 어느 소리의 예시 단어였던 적이 두 번 있습니다(`quiet`, `sure`, `the`, `use`). 10절의 검사 스크립트로 확인합니다.

### 6.2 파닉스 음원 (`phonicsAudio.js`)

- 읽는 순서: 메모리 → IndexedDB → Firestore. **없는 음원도 `null`로 기록**해 매번 네트워크를 타지 않습니다
- **음량 정규화** — 디코딩 때 최대 진폭을 재서 0.92로 맞추는 배수(최대 8배)를 구해 `GainNode`로 겁니다. 원본이 Azure 음성보다 작고 파일마다 달랐습니다
- **끝나는 시점은 `onended`가 아니라 계산값** — `예약 여유 + 길이 + outputLatency + 0.08초`. `onended`는 오디오 그래프 기준이라 블루투스·태블릿에서 실제 소리보다 먼저 옵니다. 버튼이 먼저 풀리던 원인이었습니다
- `playPhonicsSound(file, onStart)` — `onStart`는 소리가 스피커에 닿을 시점에 불립니다. 화면 강조는 여기에 겁니다
- `playPhonicsSequence(items, onIndex)` — **한 패스의 소리 전체를 오디오 클럭에 한 번에 예약**하고 강조 타이머도 같은 시각 기준으로 겁니다. 이어 읽기에서 자바스크립트 타이머로 넘기던 방식은 음원 길이(300~900ms)가 제각각이라 싱크가 깨졌습니다
- `ttsCache.js`의 `playCachedAudio`도 `onended` 뒤에 출력 지연만큼 늦춰 resolve합니다

**이어 읽기 타이밍** (`PhonicsCourse.js`)

```
BLEND_GAPS = [900, 420, 60]   조각 소리가 끝난 뒤 쉬는 시간(ms)
FAST_HOLD  = 0.36             마지막 패스: 조각 하나에 쓰는 최대 시간(초)
SILENT_HOLD = 0.28            묵음 글자를 보여 주는 시간(초)
마지막 패스 뒤 60ms + 110ms 후 단어 TTS
```

사용자가 여러 번 조정해 맞춘 값입니다. 바꾸려면 직접 들어보고 정해야 합니다.

### 6.3 재생 상태와 버튼 잠금

"재생 중엔 멈춤 버튼, 끝나면 원래대로"는 사용자가 반복해서 요구한 동작입니다.

- 재생마다 **회차 토큰**을 발급하고, 끝날 때 자기 토큰이 최신일 때만 상태를 풉니다(`WordList.js`의 `beginRun`/`endRun`, `PhonicsCourse.js`의 `begin`/`end`). 겹쳐 눌렀을 때 먼저 끝난 재생이 상태를 풀어 버리는 것을 막습니다
- 멈춤은 토큰을 올려 진행 중 회차를 무효화합니다

### 6.4 뒤로가기 (`useBackHandler.js`)

history에 더미 항목을 쌓아 두고, `popstate`에서 **나중에 등록된 핸들러부터** 실행합니다. `true`를 반환한 곳에서 멈추고 더미를 다시 쌓습니다. 아무도 처리하지 않으면 실제로 나갑니다. 안쪽 화면(`PhonicsCourse`의 한 소리 학습 등)은 자기 핸들러를 등록하면 됩니다.

### 6.5 글꼴

- 영문은 전부 `var(--font-en)`(Nunito), 한글은 `var(--font-kr)`(Jua). **Andika는 앱 전체에서 뺐습니다**(딱딱해 보인다는 지적)
- `index.css`에 `button, input, select, textarea, optgroup { font-family: inherit }`가 있습니다. 이게 없으면 버튼 안 글자가 시스템 폰트로 나옵니다
- `TraceWord.js`도 Nunito로 바꿨습니다. Andika는 `a`가 손글씨 모양(한 층)이라 따라쓰기에 맞았을 수 있으니, 쓰기 연습에서 어색하면 이 파일만 되돌립니다

---

## 7. 변경 이력

시기 순서입니다. 세부 날짜는 git 태그(`release-YYYYMMDD-HHMM`)가 정확하지만, 저장소를 다시 만들면서 이전 히스토리는 사라졌습니다.

### 게임 다듬기
- 베기·새총: 힌트 주기(3회), 정답 공개 연출, 효과음 지연 제거, HUD 한 줄 유지, 하트 수(단어 수 + 1)
- 생명·돌을 얻을 때 그 단어를 화면 가운데 크게 표시
- 새총: 틀린 과녁은 사라진 채 유지, 듣기를 눌러도 돌이 발사되지 않게, 새총 왼쪽으로 쏘면 무효, 새가 위아래 고르게 등장
- 베기: 정답이 먼저·많이 나오던 편향 제거(완전 무작위, 단 정답 등장은 보장)
- 헤더의 게임 버튼 제거 → 학습 끝에서 무작위(50%)로 실행, 선택된 Lesson 내용으로 출제

### 읽기 평가 개편
- 단어 판정 관대화(`speechMatch.js`)
- 마이크가 켜진 채 남던 경로 6곳 차단(뒤로가기로 팝업 닫기, 화면 전환, 다음 단어, 언마운트, 권한 지연, 녹음기 실패)
- 묵음으로 끊기지 않는 수동 종료 방식 — 30초 무발화 종료도 뺌
- 세트학습 말하기에 수동 넘기기 버튼

### 안전장치
- 오프라인에서 빈 데이터로 덮어쓰지 않게 로더의 실패·없음 구분
- `ErrorBoundary`, 음성 실패 안내 배너, 뒤로가기 한 단계씩

### 오답 기록
- 약점 판정·이유 기록·⚠️ 표시·이유 팝업·약한 것만 다시 하기
- 복습 범위를 지난달까지 확장, 1·3·7·14·30일 간격

### 진도·필수 게임
- 세트학습 이어서 하기, 게임까지 해야 메달, "나중에 할래요"

### 뜻·그림
- 뜻 자동 채우기: Google(결제 문제로 포기) → Azure → **Gemini**. 등록 시 자동 번역은 없애고 수동 일괄로
- 그림: Pixabay → **ARASAAC**. 못 찾으면 "이미지를 찾을 수 없어요", 단어별 그림 직접 고르기

### 파닉스 소리 조각
- Read Naturally 음원 56개를 받아 소리 부분만 잘라 Firestore에 저장
- 단어학습에 패턴 강조 + 같은 소리 친구
- 버튼 분리: `소리 듣기`(반복 횟수 따름) / `같은 소리 듣기`

### 저장소 사고와 복구
- `deploy.bat`의 `git add -A`가 mp3 112개를 공개 저장소에 올림
- force push로는 이전 커밋이 해시로 계속 받아졌고, 릴리스 태그도 그 커밋을 가리킴
- **저장소를 삭제하고 같은 이름으로 다시 만듦.** 이어서 히스토리도 비움(orphan 브랜치) — `build2/`, `public/audio1/`, 백업 효과음 제거
- `.gitignore`에 음원·도구 파일·미사용 음원 추가

### 파닉스 학습 탭
- 소리 지도 + 한 소리 학습(듣기·귀로 찾기·눈으로 찾기) → 단어학습 안에서 **헤더의 독립 화면**으로 이동, 단계 잠금 제거
- 정답·오답 효과음(Web Audio로 즉석 생성)
- **이어 읽기(블렌딩)** 추가, 🎤 읽기 연결
- "혼자 낼 때 vs 단어 속" 안내(54개 소리 전부), 조각별 설명 카드
- 묵음(`mb`, `mn`, `bt`, `alk`), 겹자음, `-le`, 긴 모음 패턴
- 소리와 화면 싱크: 미리 디코딩 → `onStart` → 오디오 클럭 예약으로 단계적으로 해결
- 음량 정규화, 간격 조정(2초 → 1.5초), 마지막 패스 속도 조정
- 소리별 연습 단어 직접 추가(검색 팝업, 넣기 전 조각 미리보기, 못 넣는 이유 안내)
- **예외 단어** 개념 도입(`eye` 지적에서 시작) → 193개
- CMU 사전 대조로 엔진 정확도 측정, 1음절 50% → 95%
- `wordHasSound`를 `findPattern` 기반에서 조각 기반으로 교체

### 저장·글꼴·문서
- 파닉스 진도·직접 넣은 단어, 세트학습 진도를 계정 저장으로
- Andika 제거, 버튼 폰트 상속 전역 규칙
- 파닉스 화면 세로 스크롤
- 패치 노트 첫 화면 표시
- `매뉴얼.html`(부모용, 12개 항목)
- 세트학습 단계 라벨 `퀴즈` → `활동` **(미배포)**

---

## 8. 반복해서 밟은 함정

같은 실수를 여러 번 했습니다. 고치기 전에 한 번 읽어 보세요.

**`'abc'.includes('')`는 `true`입니다.** 단어 끝에서 다음 글자를 볼 때 `undefined`를 `''`로 바꾸면 모음 판정이 참이 됩니다. `her`·`after`·`music`이 이걸로 두 번 깨졌습니다. `phonics.js`의 `look()`은 범위를 벗어나면 `'\u0000'`을 돌려줍니다.

**컴포넌트 안 선언 순서(TDZ).** `useCallback`의 의존성 배열에 아래쪽에서 선언되는 변수를 쓰면 `Cannot access 'X' before initialization`으로 앱이 죽습니다. 세 번 났습니다. 새 훅은 쓰는 변수보다 아래에 둡니다.

**정규식 `^(flow|show|than|with)\w*$`.** 접두사로 걸려 `flower`, `shower`, `thank`, `without`을 잡습니다. 낱말 목록에 `\w*`를 붙일 때는 겹치는 낱말을 따로 막아야 합니다(`OW_OU_WORDS`, `than(?!k)`).

**짧은 낱말과 어미.** `-ed` 규칙이 `bed`·`red`에, `-s` 규칙이 `this`·`bus`에 걸렸습니다. 길이 조건과 제외 목록이 있습니다.

**`w.length - 3`이 음수.** 두 글자 단어에서 `-1 === -1`이 참이 되어 `be`·`he`의 e가 묵음 처리됐습니다.

**버튼은 폰트를 상속하지 않습니다.** 6.5절.

**`.learning-main`은 `overflow: hidden`입니다.** 긴 화면은 별도 클래스로 스크롤을 열어야 합니다.

**`git add -A`.** 2절 2번.

**cmd에 여러 줄 붙여넣기.** 줄이 붙어 `resetgit` 같은 오류가 났습니다. 사용자에게 git 명령을 안내할 때는 한 줄씩 줍니다.

**경로 하나가 틀리면 git 명령 전체가 취소됩니다.** `git rm --cached a b c`에서 `c`가 없으면 아무것도 안 지워집니다.

**정규식 리터럴은 줄을 넘길 수 없습니다.** 긴 낱말 목록을 편집하다 줄바꿈이 들어간 적이 있습니다.

**sandbox에서 본 `git status`는 줄바꿈(CRLF) 때문에 거의 모든 파일이 수정된 것으로 나옵니다.** 실제 변경은 `git diff --ignore-cr-at-eol --stat`으로 봅니다.

**빌드는 `build/`에 못 씁니다(sandbox).** `BUILD_PATH=/tmp/…`로 돌립니다(10절).

---

## 9. 앞으로 할 일

### 9.1 진행 중 — 세트학습 "활동" 단계에 새 활동 넣기

**배경**: 세트학습이 단어마다 같은 4단계를 반복해 지루하다는 지적. "활동" 자리에 여러 종류가 무작위로 나오게 하기로 했습니다.

**확정된 활동 3종** — `활동-샘플.html`에 눌러 볼 수 있는 샘플이 있습니다.

| 활동 | 내용 | 설계 요점 |
|---|---|---|
| 👂 듣고 고르기 | 단어를 들려주고 보기 4개 중 선택 | 오답을 `cat·cap·cut`처럼 **철자가 비슷한 같은 Lesson 단어**로. 그림 자리에 큰 듣기 버튼 |
| 💡 뜻 고르기 | 영어→한글, 한글→영어를 **번갈아** | 등록된 뜻만 사용. **뜻이 비어 있으면 이 활동은 건너뜀** |
| 🔤 빠진 조각 채우기 | `fl ? er`에서 `ow` 고르기 | 글자가 아니라 **소리 조각 단위**(`splitGraphemes` 사용). 오답은 헷갈리는 조각. **보기가 왼쪽→오른쪽으로 흐르는 레일**, 맞히면 멈춤, 틀린 보기는 흐려진 채 계속 흐름, 속도 3단계 |

**추가로 하기로 한 것** — `HintQuiz`에 **그림·뜻 가리기 옵션**. "받아쓰기"를 따로 만들려다 조작이 `HintQuiz`와 같아서 옵션으로 바꿨습니다. 그림이 보이면 아이가 소리를 안 듣고 풉니다.

**남은 일**
1. 샘플 디자인 최종 확인 — 처음 두 번은 "기존과 안 어울린다"는 평가를 받았고, 바깥 틀(`.wsc-embed`)까지 재현한 세 번째 판은 아직 명시적 승인을 받지 못했습니다. 샘플의 `🧩 지금 활동 (비교용)` 탭과 실제 앱을 나란히 놓고 확인받는 것이 먼저입니다
2. 세 활동을 컴포넌트로 구현. `HintQuiz`와 같은 계약을 따릅니다: props `{ word, meaningKo, speak, onComplete }`, `onComplete({ misses, hintsUsed, clean })`. `.wa-card` / `.wa-tile` / `.wa-actions` / `.wa-success`를 재사용하고, 오답은 `wa-shake` + 그 보기만 비활성화
3. `WordSetCourse.js`의 `stage === 'quiz'` 분기에서 단어마다 종류를 뽑기. 뜻이 없으면 뜻 고르기 제외, 조각이 하나뿐이거나 예외 단어면 빠진 조각 제외, Lesson 단어가 4개 미만이면 고르기류 제외
4. 약점 기록 연결 — 현재 이유 코드는 `quizMiss` / `quizHint`. 새 활동의 오답도 `quizMiss`로 넣을지, 이유 문구("글자를 여러 번 틀렸어요")를 활동별로 나눌지 정해야 합니다
5. 오늘 복습·어려워한 단어 다시·복습 퀴즈에도 같은 활동을 쓸지 결정
6. 패치 노트, `매뉴얼.html` 갱신

### 9.2 제안했지만 아직 고르지 않은 것

| 안 | 내용 | 메모 |
|---|---|---|
| 단어별 단계 조절 | 처음 보는 단어는 4단계 전부, ⚠️ 단어는 쓰기 생략, 3연속 성공 단어는 말하기만 | **지루함과 효율을 함께 잡는 안으로 가장 먼저 권했던 것.** 약점 기록을 그대로 씀 |
| 뜻↔단어 짝맞추기 | 단어 5개마다 묶음으로 한 판. 개별 단어 리듬을 끊음 | `MatchGame.js`를 그림 대신 뜻으로 바꿔 재활용 |
| 소리 개수 세기 | "`cat`은 소리가 몇 개?" | 엔진으로 바로 가능. 30초짜리 전환용 |
| 글자 순서 맞추기 | 오답 글자 없이 순서만 | 쓰기 자리에 따라쓰기와 교대 |
| 오늘의 미션 | 학습 전 미션 카드 3~4장 | 위 활동들이 들어간 뒤 포장으로 |
| 단어 도감 | 배운 단어가 카드로 쌓임 | 그림 의존이라 원칙 5와 충돌 — 다시 설계 필요 |

### 9.3 파닉스

| 항목 | 내용 |
|---|---|
| **`findPattern` 통합** | `splitGraphemes` 기반으로 대표 조각을 고르게 다시 만들기. 예외 목록 이원화 해소 (6.1절) |
| 단어 사슬 | `cat → cot → cop → top`. 한 글자만 바뀌는 연쇄. 효과가 크다고 권했던 것 |
| 누적 복습 | 새 소리에 지난 소리 2~3개를 섞어 출제 |
| 소리별 약점 기록 | 지금은 별만 있음. `learningStats`식으로 "어려워한 소리만 다시" |
| 귀로 찾기 오답 품질 | 지금은 무작위 단어. 비슷한 소리로 깔면 변별 훈련이 됨 |
| 분절 보정 | 이상하게 쪼개지는 단어가 나오면 규칙 또는 `IRREGULAR`에 추가. 알려진 근사치: `question`의 `stion`, `national`, `open`·`later`의 열린 음절, 강세 없는 `-ar`/`-or`, `here`, `closed`·`raised`의 `-ed` |
| 한계 | 다음절어의 schwa 축약은 규칙으로 못 잡음. 손대지 않기로 함 |

### 9.4 보류 중

사용자가 "나중에" 또는 건너뛰기로 한 것들입니다.

- **설정 부모 잠금** — 아이가 설정을 건드리지 못하게
- **PWA 오프라인** — 서비스워커. 설명만 하고 구현은 보류
- **부모용 통계 화면** — 학습량, 약점 추이
- **미사용 코드 정리** — 3절 "쓰지 않는 코드". 약 1000줄
- **GitHub 토큰 평문 저장** — localStorage와 `shared/config`에 그대로. 부모 잠금 뒤로 숨기거나 Firestore에만 두는 안
- **기기별 설정을 계정으로** — 판정 방식, 합격 점수, 정렬, 글자 크기
- **접근성 라벨** — 아이콘만 있는 버튼
- **책 이미지 용량** — `book-1782097416793`을 JPG로 다시 올리면 52MB → 약 5MB
- **아이용 도움말** — 설정 안 화면. 우선순위 낮음
- **매뉴얼을 인터넷 주소로** — 제안만 했고 답을 받지 못함

### 9.5 자잘한 정리

- 루트의 0바이트 파일 `git` — 명령 오타로 생긴 찌꺼기. 인덱스에서만 빼고 디스크에 남아 다시 커밋됐습니다. `git rm git` 후 커밋
- `PROJECT.md` — 낡았습니다. 지우거나 이 문서로 대체
- `README.md` — CRA 기본 문서 그대로
- `build2/` — 디스크에 남은 예전 빌드. 지워도 됩니다
- 설정의 Pixabay 입력란 — 쓰지 않으니 제거
- `활동-샘플.html` — 활동 구현이 끝나면 삭제

---

## 10. 검증 방법

### 빌드 (sandbox)

```bash
cd <프로젝트>
NODE_OPTIONS=--max-old-space-size=4096 GENERATE_SOURCEMAP=false CI=false \
  BUILD_PATH=/tmp/wjbuild npx react-scripts build 2>&1 \
  | grep -iE "Failed to compile|^src/|Compiled" -A5
```

기존 경고(`App.js`의 미사용 변수, `WordSetCourse.js`·`TraceWord.js`의 훅 의존성)는 무시합니다. 새 파일에서 경고가 나오면 고칩니다.

빌드 산출물의 한글은 `\uXXXX`로 들어가므로, 문구가 들어갔는지 확인하려면 디코딩 후 검색합니다.

```bash
node -e '
const fs=require("fs"),cp=require("child_process");
const f=cp.execSync("ls /tmp/wjbuild/static/js/main.*.js").toString().trim();
const d=fs.readFileSync(f,"utf8").replace(/\\u([0-9a-fA-F]{4})/g,(_,h)=>String.fromCharCode(parseInt(h,16)));
console.log(d.includes("찾을 문구"));'
```

### 파닉스 엔진 단위 확인

`src/`의 ES 모듈을 esbuild로 묶어 node에서 돌립니다.

```bash
cat > /tmp/t.mjs <<'EOF'
import { splitGraphemes, isIrregular, wordHasSound } from '<프로젝트>/src/phonics.js';
import { SOUND_INFO, ALL_SOUNDS } from '<프로젝트>/src/phonicsData.js';
const show = w => splitGraphemes(w).map(c => c.whole ? '통째로' : c.text + (c.silent ? '(묵음)' : ':' + c.sound)).join(' | ');
for (const w of ['cat','cake','ship','lamb','ball','flower','snow','jumped','dogs']) console.log(w.padEnd(8), show(w));

// 기본 예시 216개가 전부 통과하는지
let bad = 0;
for (const id of ALL_SOUNDS) for (const w of SOUND_INFO[id].words) {
  const cs = splitGraphemes(w);
  if (isIrregular(w) || cs.some(c => !c.sound && !c.silent) || !wordHasSound(w, id)) { console.log('문제:', id, w); bad++; }
}
console.log(bad ? bad + '건 문제' : '기본 예시 전부 정상');
EOF
npx --yes esbuild --bundle /tmp/t.mjs --outfile=/tmp/t.cjs --platform=node --format=cjs --log-level=error && node /tmp/t.cjs
```

### 파닉스 정확도 측정 (CMU 사전 대조)

```bash
pip install cmudict wordfreq --break-system-packages
```

1. `wordfreq.top_n_list('en', N)`에서 영문자만으로 된 단어를 뽑고, CMU 사전의 강세 숫자 개수로 음절 수를 세어 대상을 고릅니다(1음절 1200개 등)
2. node로 각 단어의 `splitGraphemes` 결과를 JSON으로 떨굽니다
3. 조각의 `sound`를 CMU 기호로 바꿔 사전 발음과 비교합니다

소리 id → CMU 기호 대응:

```
short-a AE   short-e EH   short-i IH   short-o AA   short-u AH   schwa AH
long-a EY    long-e IY    long-i AY    long-o OW    long-u UW    yoo Y UW
ou AW   oi OY   oo-long UW   oo-short UH   aw AO
ar AA R   or AO R   er ER   air EH R   ear IH R   ure UH R
sh SH   ch CH   th TH   th-voiced DH   ng NG   qu K W   wh W   ks K S
soft-c S   soft-g JH   silent-kn N   silent-gn N   silent-wr R
자음은 대문자 그대로 (h만 HH, j는 JH)        끝의 le 조각은 AH L
```

판정: 완전 일치 = 정답. 길이가 같고 차이가 모음↔`AH`/`IH`/`ER`(축약)이거나 `AA↔AO`, `IH↔IY`, `UH↔UW`, `EH↔AE`, `AA↔AH`, `OW↔UW`, `R↔ER`이면 근사 정답. 예외 단어는 분모에서 뺍니다.

틀린 예를 20~60개 출력해 **계통**을 봅니다. 낱개를 고치지 말고 같은 원인으로 틀린 묶음을 찾아 규칙을 고칩니다.

### 손으로 확인할 것

자동으로 못 잡는 것들입니다. 배포 후 태블릿에서 확인합니다.

- 소리와 화면 강조가 맞는지, 버튼이 소리가 끝난 뒤 풀리는지 (블루투스 스피커에서 특히)
- 파닉스 음량이 Azure 음성과 비슷한지
- 이어 읽기 마지막 패스 속도
- 새 화면이 기존 화면과 어울리는지

---

## 11. 부속 파일

| 파일 | 내용 | 저장소 |
|---|---|---|
| `매뉴얼.html` | 부모용 사용 설명. 12개 항목, 찾기 기능, 인쇄 가능, 외부 의존 없음 | 포함 |
| `활동-샘플.html` | 새 활동 3종 + 현재 활동 비교용. 구현 후 삭제 | 포함(임시) |
| `DEVELOPMENT.md` | 이 문서 | 포함 |
| `PROJECT.md`, `README.md` | 낡음 | 포함 |
| `phonics-cut/` | 소리 부분만 자른 음원 56개 — **Firestore에 올린 원본** | 제외 |
| `phonics-mp3/` | 자르기 전 원본 56개 | 제외 |
| `phonics-download.ps1` / `.bat` / `.html`, `phonics-check.html` | 음원 받기·비교 도구 | 제외 |
| `arasaac-preview.html` | 그림 후보 확인 도구 | 제외 |

음원을 다시 올려야 하면 설정의 **🔤 파닉스 음원 등록**에서 `phonics-cut` 폴더의 56개를 한 번에 선택합니다. 파일명이 `phonics.js`의 `SOUND_FILES` 값과 같아야 합니다.
