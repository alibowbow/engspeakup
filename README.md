# SpeakUp Studio

영어와 일본어 말하기를 AI와 역할극으로 연습하는 앱입니다. 웹(<https://engspeakup.vercel.app>)에서 쓰거나, 안드로이드 앱 들퍼레(`myaide`)의 **나의학교**에서 쓸 수 있습니다.

## 할 수 있는 것

- **음성으로 대화**: 상대가 말하면 바로 듣기가 켜지고, 말을 마치면 그대로 전송됩니다. 글로도 할 수 있습니다.
- **말할 때마다 교정**: 보낸 문장 아래에 더 자연스러운 표현과 이유가 나오고, 끝낸 미션이 자동으로 표시됩니다.
- **따라 말하기**: 문장을 듣고 따라 하면 음성 인식이 알아듣지 못한 부분을 표시합니다. 숫자는 알아들은 비율이며 억양 점수는 아닙니다.
- **복습 카드**: 고친 문장과 어휘를 담아 두면 잊을 만할 때 다시 나옵니다.
- **챌린지**: 정한 턴을 채우면 여섯 항목으로 채점합니다.
- **시나리오 217개, 카테고리 22개**: 영어와 일본어 각각의 문장·뜻·읽는 법이 있습니다.

## 실행

```bash
npm install
npm run dev           # 개발 서버
npm test              # 테스트
npm run build         # 웹 배포용 (dist/)
npm run build:myaide  # 들퍼레에 넣을 페이지 (dist-myaide/)
```

## AI 연결

| 어디서 | 쓰는 AI | 로그인 정보 |
| --- | --- | --- |
| 웹 | Gemini API (`gemma-4-31b-it` 등) | 사용자가 넣은 키. `이 브라우저에 키 저장`을 켰을 때만 `localStorage`에 남습니다. |
| 들퍼레 | 들퍼레에 연결된 AI (ChatGPT 구독 포함) | 페이지는 키나 토큰을 받지 않습니다. 답만 앱에서 건네받습니다. |

무료 Gemini 키를 받는 방법은 [`docs/gemini-api-setup.md`](docs/gemini-api-setup.md)에 있습니다. 내보내는 JSON에는 키가 들어가지 않습니다.

## 들퍼레에 넣기

`npm run build:myaide`로 만든 세 파일을 `myaide/app/src/main/assets/speakup/`에 복사합니다. 외부 글꼴과 네트워크 요청이 없는 빌드입니다. 앱과 주고받는 메시지는 `src/lib/host.ts`에 정의돼 있고, 안드로이드 쪽은 `SpeakUpPane.java`입니다. 둘 중 하나를 바꾸면 다른 쪽도 맞춰야 합니다.

## 코드 구조

- `src/hooks/useStudio.ts`: 앱 상태와 동작 전부. 화면은 이것을 받아 그리기만 합니다.
- `src/hooks/useVoiceChat.ts`: 음성 대화의 말하기 → 듣기 → 보내기 순환
- `src/components/`: 화면별 컴포넌트
- `src/lib/ai.ts`, `voice.ts`: 웹과 들퍼레의 차이를 가리는 AI·음성 창구
- `src/lib/srs.ts`, `stats.ts`, `pronunciation.ts`, `challenge.ts`: 복습 간격, 학습 통계, 따라 말하기 비교, 챌린지 채점
- `src/data/`: 카테고리(`categories.ts`)와 시나리오. 새 시나리오는 `packs/`에 한 줄 묶음으로 넣으면 영어·일본어·뜻이 함께 들어갑니다. 예전 시나리오의 일본어 문장과 뜻은 `japaneseKits.ts`, `englishMeanings.ts`에 있습니다.
- `src/styles.css`: 모든 스타일. 예전 정적 페이지(`analyses.html`, `favorites.html`)도 이 파일을 씁니다.
