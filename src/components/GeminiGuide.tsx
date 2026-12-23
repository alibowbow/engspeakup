import { Dialog, Icon } from './ui';

const AI_STUDIO_URL = 'https://aistudio.google.com/apikey';
const GEMINI_RATE_LIMIT_URL = 'https://ai.google.dev/gemini-api/docs/rate-limits';

const GEMINI_MODEL_USAGE: Array<{ use: string; model: string }> = [
  { use: '대화 · 코칭 · 추천 · 요약 · 채점 (텍스트)', model: 'gemma-4-31b-it' },
  { use: 'AI 응답 음성 낭독 (TTS)', model: 'gemini-2.5-flash-preview-tts' },
];

const GEMINI_ISSUE_STEPS: string[] = [
  'Google AI Studio에 접속해 Google 계정으로 로그인해요. (결제 정보 등록은 필요 없어요.)',
  '약관 동의(Agree to Terms) 화면이 나오면 동의를 눌러요.',
  '“API 키 만들기(Create API key)” 버튼을 눌러요. 프로젝트가 없으면 새 프로젝트에 자동으로 만들어져요.',
  '“AIza…”로 시작하는 키가 만들어지면 복사(Copy) 아이콘을 눌러 복사해요.',
];

const GEMINI_CONNECT_STEPS: string[] = [
  '이 설정 패널의 “API 키” 칸에 복사한 키를 붙여 넣어요.',
  '새로고침 후에도 유지하려면 “API 키 로컬 저장”을 켜요. (이 브라우저에만 저장돼요.)',
  '시나리오를 고르고 대화를 시작하면 연결 완료예요.',
];

const GEMINI_LIMITS: Array<{ tier: string; rpm: string; tpm: string; rpd: string }> = [
  { tier: '무료 (Free)', rpm: '약 30', tpm: '약 15,000', rpd: '약 14,400' },
  { tier: '유료 (Tier 1~)', rpm: '대폭 상향', tpm: '대폭 상향', rpd: '대폭 상향' },
];

const GEMINI_TROUBLESHOOTING: Array<{ symptom: string; fix: string }> = [
  { symptom: 'API key not valid', fix: '키를 잘못 복사했거나 삭제된 키예요. AI Studio에서 다시 발급·복사하세요.' },
  { symptom: '429 · RESOURCE_EXHAUSTED', fix: '분당·하루 한도를 초과했어요. 잠시 후 다시 시도하거나 다음 날 사용하세요.' },
  { symptom: '음성만 안 나와요', fix: 'TTS 하루 한도를 다 썼을 수 있어요. 텍스트 대화는 계속 사용할 수 있어요.' },
];

export function GeminiGuide({ onClose }: { onClose: () => void }) {
  return (
    <Dialog title="Gemini API 키 발급 · 설정 안내" onClose={onClose} wide>
      <div className="guide-body">
        <p className="guide-lead">
          SpeakUp Studio는 대화·코칭에 Google Gemini API를 사용해요.
          <strong> Google AI Studio에서 결제 정보 없이 무료로 API 키를 발급</strong>받아 연결하면 바로 사용할 수 있어요.
        </p>

        <div className="guide-section">
          <h4><Icon name="grid" /> 사용하는 모델</h4>
          <table className="guide-table">
            <thead>
              <tr><th>용도</th><th>모델</th></tr>
            </thead>
            <tbody>
              {GEMINI_MODEL_USAGE.map((row) => (
                <tr key={row.model}><td>{row.use}</td><td><code>{row.model}</code></td></tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="guide-section">
          <h4><Icon name="sparkles" /> 1. 무료 API 키 발급 (Google AI Studio)</h4>
          <ol className="guide-steps">
            {GEMINI_ISSUE_STEPS.map((step) => <li key={step}>{step}</li>)}
          </ol>
          <a className="btn btn-primary btn-block guide-cta" href={AI_STUDIO_URL} target="_blank" rel="noreferrer" aria-label="Google AI Studio 열기 (새 탭에서 열림)">
            Google AI Studio 열기 <span className="guide-newtab">(새 탭)</span>
          </a>
          <div className="note amber">
            <span className="block-label">보안 주의</span>
            API 키는 비밀번호처럼 다루세요. 스크린샷·채팅·공개 저장소에 붙여 넣지 마세요.
            노출되면 AI Studio에서 해당 키를 삭제하고 새로 발급하면 돼요.
          </div>
        </div>

        <div className="guide-section">
          <h4><Icon name="check" /> 2. 앱에 API 키 연결</h4>
          <ol className="guide-steps">
            {GEMINI_CONNECT_STEPS.map((step) => <li key={step}>{step}</li>)}
          </ol>
          <div className="note green">
            <span className="block-label">개인정보 안전</span>
            API 키는 이 브라우저에서만 사용되고 서버로 전송되지 않아요. 학습 데이터를 내보내도 키는 파일에 포함되지 않아요.
          </div>
        </div>

        <div className="guide-section">
          <h4><Icon name="bolt" /> 3. 무료 한도 (Rate limit)</h4>
          <table className="guide-table">
            <thead>
              <tr><th>등급</th><th>분당 요청</th><th>분당 토큰</th><th>하루 요청</th></tr>
            </thead>
            <tbody>
              {GEMINI_LIMITS.map((row) => (
                <tr key={row.tier}><td>{row.tier}</td><td>{row.rpm}</td><td>{row.tpm}</td><td>{row.rpd}</td></tr>
              ))}
            </tbody>
          </table>
          <p className="guide-fine">
            위 수치는 참고용 기준값이며 Google 정책에 따라 변동될 수 있어요. 최신 한도는{' '}
            <a href={GEMINI_RATE_LIMIT_URL} target="_blank" rel="noreferrer" aria-label="공식 문서 (새 탭에서 열림)">공식 문서<span className="guide-newtab"> (새 탭)</span></a>에서 확인하세요.
            한도를 넘으면 <code>429</code> 오류가 나며, 하루 한도는 태평양 표준시 자정에 초기화돼요.
            음성(TTS)은 텍스트와 별도의 한도를 사용해요.
          </p>
          <div className="note">
            <span className="block-label">데이터 정책</span>
            무료 등급에서는 입력한 내용이 Google 서비스 개선에 활용될 수 있어요. 민감한 개인정보는 입력하지 마세요.
          </div>
        </div>

        <div className="guide-section">
          <h4><Icon name="target" /> 4. 자주 겪는 문제</h4>
          <dl className="guide-faq">
            {GEMINI_TROUBLESHOOTING.map((item) => (
              <div key={item.symptom} className="guide-faq-row">
                <dt><code>{item.symptom}</code></dt>
                <dd>{item.fix}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </Dialog>
  );
}
