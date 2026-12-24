import type { ReactNode } from 'react';
import { scenarioKit } from '../data/kits';
import { focusSkillOptions } from '../data/scenarios';
import { CHALLENGE_TURNS, challengeSnapshot } from '../lib/challenge';
import { deriveChallengeLevel } from '../lib/coaching';
import type { Studio, ToolTab } from '../hooks/useStudio';
import type { ChallengeReview, RoleplayMode } from '../types';
import { EmptyState, Icon, Line, Ring } from './ui';

export const FOCUS_LABELS: Record<string, string> = {
  Fluency: '유창성', Accuracy: '정확성', Confidence: '자신감', 'Small Talk': '스몰토크', Interview: '면접', Pronunciation: '발음', Negotiation: '협상', Storytelling: '스토리텔링',
};
const SUBSCORES: Record<keyof ChallengeReview['subscores'], string> = {
  taskCompletion: '미션 수행', interaction: '대화 운영', fluency: '유창성', accuracy: '정확성', vocabulary: '어휘 폭', naturalness: '자연스러움',
};
const TITLES: Record<ToolTab, string> = { guide: '미션과 표현', suggestions: '이렇게 말해 보세요', analysis: '문장 자세히 보기', challenge: '챌린지 결과', recap: '대화 요약' };

const Bullets = ({ title, items }: { title: string; items: string[] }) =>
  items.length ? <div className="block"><h3>{title}</h3><ul className="bullets">{items.map((item) => <li key={item}>{item}</li>)}</ul></div> : null;
const Working = ({ children }: { children: ReactNode }) => <div className="working"><span className="spinner" />{children}</div>;

/** onUse: a sentence was picked to say. */
interface BodyProps {
  studio: Studio;
  onUse: (text: string) => void;
}

function Guide({ studio, onUse }: BodyProps) {
  const { scenario, setup, updateSetup, active, language } = studio;
  const kit = scenarioKit(scenario, language);
  const done = active?.completedMissionSteps ?? [];
  return (
    <>
      <div className="block">
        <h3>미션</h3>
        <ol className="missions">
          {scenario.missionSteps.map((step) => <li key={step} className={done.includes(step) ? 'done' : ''}><i>{done.includes(step) ? <Icon name="check" /> : null}</i>{step}</li>)}
        </ol>
        <p className="hint">{scenario.challenge}</p>
      </div>
      {scenario.isCustom ? (
        <label className="field"><span className="field-label">연습할 상황</span>
          <textarea className="textarea" value={setup.customScenario} onChange={(event) => updateSetup({ customScenario: event.target.value })} placeholder="예: 화난 고객을 진정시키는 상담원 역할. 상대는 배송이 늦어 화가 났어요." />
        </label>
      ) : null}
      {kit.phrases.length ? (
        <div className="block"><h3>쓸 수 있는 문장</h3>
          {kit.phrases.map((phrase) => (
            <div key={phrase.text} className="phrase-row">
              <button type="button" className="phrase" onClick={() => onUse(phrase.text)}><Line {...phrase} /></button>
              <button type="button" className="btn-icon plain" onClick={() => studio.setShadow({ ...phrase, language })} aria-label="따라 말하기"><Icon name="mic" /></button>
            </div>
          ))}
        </div>
      ) : null}
      {kit.vocabulary.length ? (
        <div className="block"><h3>어휘 <button type="button" className="link" onClick={() => studio.addCards(kit.vocabulary)}>모두 복습에 담기</button></h3>
          <div className="words">{kit.vocabulary.map((card) => <span key={card.phrase} className="word"><b>{card.phrase}</b>{card.reading && card.reading !== card.phrase ? <small>{card.reading}</small> : null}<span>{card.meaningKo}</span></span>)}</div>
        </div>
      ) : null}
      <details className="more">
        <summary>대화 설정</summary>
        <div className="field-row">
          <label className="field"><span className="field-label">집중할 것</span>
            <select className="select" value={setup.focusSkill} onChange={(event) => updateSetup({ focusSkill: event.target.value })}>{focusSkillOptions.map((option) => <option key={option} value={option}>{FOCUS_LABELS[option] ?? option}</option>)}</select>
          </label>
          <label className="field"><span className="field-label">역할</span>
            <select className="select" value={setup.roleplayMode} onChange={(event) => updateSetup({ roleplayMode: event.target.value as RoleplayMode })}><option value="normal">기본</option><option value="reverse">서로 바꾸기</option></select>
          </label>
        </div>
        <label className="field"><span className="field-label">챌린지 길이</span>
          <select className="select" value={setup.challengeTargetTurns} onChange={(event) => updateSetup({ challengeTargetTurns: Number(event.target.value) })} disabled={Boolean(active?.challengeMode)}>{CHALLENGE_TURNS.map((turns) => <option key={turns} value={turns}>{turns}턴</option>)}</select>
        </label>
        <label className="field"><span className="field-label">AI에게 부탁할 것</span>
          <textarea className="textarea" value={setup.notes} onChange={(event) => updateSetup({ notes: event.target.value })} placeholder="예: 과거형을 많이 쓰게 유도해 줘" />
        </label>
      </details>
    </>
  );
}

function Suggestions({ studio, onUse }: BodyProps) {
  if (studio.busy === 'suggestions') return <Working>지금 할 만한 말을 찾고 있어요…</Working>;
  if (!studio.bundle) return <EmptyState icon="sparkles" title="막힐 때 눌러 보세요">쉬운 문장부터 도전하는 문장까지 세 가지를 보여 드려요.</EmptyState>;
  return (
    <>
      {studio.bundle.suggestions.map((text) => (
        <div key={text} className="phrase-row">
          <button type="button" className="phrase" lang={studio.language} onClick={() => onUse(text)}><Line text={text} /></button>
          <button type="button" className="btn-icon plain" onClick={() => studio.setShadow({ text, language: studio.language })} aria-label="따라 말하기"><Icon name="mic" /></button>
        </div>
      ))}
      {studio.bundle.coachTip ? <p className="hint">{studio.bundle.coachTip}</p> : null}
      <button type="button" className="btn btn-soft btn-sm" onClick={() => void studio.suggest()}><Icon name="refresh" /> 다른 문장 보기</button>
    </>
  );
}

function Analysis({ studio }: { studio: Studio }) {
  const entry = studio.analysis;
  if (studio.busy === 'analysis') return <Working>문장을 자세히 보고 있어요…</Working>;
  if (!entry) return <EmptyState icon="check" title="내 말풍선에서 ‘자세히’를 눌러 보세요">문법과 자연스러움을 나눠서 설명해 드려요.</EmptyState>;
  return (
    <>
      <div className="compare"><p lang={studio.language}>{entry.sentence}</p><p className="better" lang={studio.language}>{entry.revision}</p></div>
      <p>{entry.koreanSummary}</p>
      <Bullets title="잘한 점" items={entry.strengths} />
      <Bullets title="문법" items={entry.grammar} />
      <Bullets title="자연스러움" items={entry.naturalness} />
      {entry.vocabulary.length ? (
        <div className="block"><h3>같이 익힐 표현 <button type="button" className="link" onClick={() => studio.addCards(entry.vocabulary)}>모두 복습에 담기</button></h3>
          <div className="words">{entry.vocabulary.map((card) => <span key={card.phrase} className="word"><b>{card.phrase}</b><span>{card.meaningKo}</span></span>)}</div>
        </div>
      ) : null}
    </>
  );
}

function Challenge({ studio }: { studio: Studio }) {
  const { active, scenario, busy } = studio;
  const review = active?.challengeReview;
  if (busy === 'challenge') return <Working>대화 전체를 채점하고 있어요…</Working>;
  if (!active || !review) return <EmptyState icon="bolt" title="아직 채점 전이에요">목표 턴을 채우면 여섯 항목으로 채점해 드려요.</EmptyState>;
  const { expressionHits } = challengeSnapshot(active, scenario);
  return (
    <>
      <div className="score-hero">
        <div className="score-ring"><Ring value={review.score100} /><span className="num">{review.score100}</span></div>
        <div><strong>{review.medal} · {review.grade}</strong><p>{review.conversationLevel || deriveChallengeLevel(review.score100).label}</p></div>
      </div>
      <p>{review.verdict}</p>
      <dl className="subscores">
        {(Object.entries(review.subscores) as Array<[keyof ChallengeReview['subscores'], number]>).map(([key, value]) => (
          <div key={key}><dt>{SUBSCORES[key]}</dt><dd><span className="bar"><i style={{ width: `${value}%` }} /></span>{value}</dd></div>
        ))}
      </dl>
      <p className="hint">핵심 표현 {expressionHits}개를 썼어요.</p>
      <Bullets title="잘한 점" items={review.strengths} />
      <Bullets title="다음에 고칠 점" items={review.improvements} />
      <div className="block"><h3>다음 도전</h3><p>{review.nextMission}</p></div>
      <div className="row-actions">
        <button type="button" className="btn btn-primary btn-sm" onClick={() => void studio.startSession({ challenge: true })}><Icon name="refresh" /> 다시 도전</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={studio.regrade}>다시 채점</button>
      </div>
    </>
  );
}

function Recap({ studio }: { studio: Studio }) {
  const summary = studio.active?.summary;
  if (studio.busy === 'recap') return <Working>대화를 정리하고 있어요…</Working>;
  if (!summary) return <EmptyState icon="wave" title="아직 요약이 없어요" action={<button type="button" className="btn btn-soft btn-sm" onClick={() => void studio.recap()}>요약하기</button>} />;
  return (
    <>
      <p>{summary.summary}</p>
      <Bullets title="잘한 점" items={summary.wins} />
      <Bullets title="다음에 집중할 것" items={summary.nextFocus} />
      <Bullets title="혼자 해볼 연습" items={summary.homework} />
      {summary.notableVocabulary.length ? (
        <div className="block"><h3>이번 대화의 표현 <button type="button" className="link" onClick={() => studio.addCards(summary.notableVocabulary)}>모두 복습에 담기</button></h3>
          <div className="words">{summary.notableVocabulary.map((card) => <span key={card.phrase} className="word"><b>{card.phrase}</b><span>{card.meaningKo}</span></span>)}</div>
        </div>
      ) : null}
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => void studio.recap()}><Icon name="refresh" /> 다시 요약</button>
    </>
  );
}

const BODIES = { guide: Guide, suggestions: Suggestions, analysis: Analysis, challenge: Challenge, recap: Recap };

export function ToolsPanel({ studio, tab, onUse }: BodyProps & { tab: ToolTab }) {
  const Body = BODIES[tab];
  return (
    <aside className="tools" aria-label={TITLES[tab]}>
      <header className="tools-head"><h2>{TITLES[tab]}</h2><button type="button" className="btn-icon plain" onClick={() => studio.setToolTab(null)} aria-label="닫기"><Icon name="close" /></button></header>
      <div className="tools-body"><Body studio={studio} onUse={onUse} /></div>
    </aside>
  );
}
