import { CATEGORY_META } from '../data/categories';
import { scenarios } from '../data/scenarios';
import { formatMinutes } from '../lib/stats';
import { scenarioById, type Studio } from '../hooks/useStudio';
import type { ChallengeReview } from '../types';
import { EmptyState } from './ui';

const SKILLS: Array<[keyof ChallengeReview['subscores'], string]> = [
  ['taskCompletion', '미션 수행'], ['interaction', '대화 운영'], ['fluency', '유창성'], ['accuracy', '정확성'], ['vocabulary', '어휘 폭'], ['naturalness', '자연스러움'],
];

export function AnalyticsView({ studio }: { studio: Studio }) {
  const { sessions, days, streak, cards } = studio;
  const turns = sessions.flatMap((session) => session.messages.filter((line) => line.role === 'user'));
  if (!turns.length) return <EmptyState icon="chart" title="대화를 나누면 기록이 쌓여요" action={<button type="button" className="btn btn-primary btn-sm" onClick={() => studio.setView('library')}>상황 고르기</button>} />;

  const total = [...days.values()].reduce((sum, minutes) => sum + minutes, 0);
  const checked = turns.filter((line) => line.coach);
  const natural = checked.filter((line) => line.coach?.ok).length;
  const practiced = new Set(sessions.filter((session) => session.messages.length > 2).map((session) => session.scenarioId));
  const graded = sessions.filter((session) => session.challengeReview).sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt));
  const recent = graded.slice(-5);
  const skill = (key: keyof ChallengeReview['subscores']) => Math.round(recent.reduce((sum, session) => sum + (session.challengeReview?.subscores?.[key] ?? 0), 0) / recent.length);
  const stats: Array<[string, string]> = [
    ['말한 시간', formatMinutes(total)], ['연속 학습', `${streak}일`], ['내가 한 말', `${turns.length}번`],
    ['자연스러운 문장', checked.length ? `${Math.round((natural / checked.length) * 100)}%` : '—'], ['해본 상황', `${practiced.size}/${scenarios.length - 1}`], ['복습 카드', `${cards.length}장`],
  ];
  const progress = CATEGORY_META.filter((meta) => meta.key !== 'Custom Lab').map((meta) => ({
    meta,
    all: scenarios.filter((scenario) => scenario.category === meta.key).length,
    done: [...practiced].filter((id) => scenarioById(id).category === meta.key).length,
  }));
  const tried = progress.filter((item) => item.done);
  const untried = progress.filter((item) => !item.done);

  return (
    <div className="analytics">
      <dl className="stats">{stats.map(([label, value]) => <div key={label} className="card"><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      <div className="analytics-pair">
        <section className="card">
          <h2>챌린지 점수</h2>
          {recent.length ? (
            <>
              <p className="hint">최근 {recent.length}번의 평균이에요.</p>
              <dl className="subscores">{SKILLS.map(([key, label]) => <div key={key}><dt>{label}</dt><dd><span className="bar"><i style={{ width: `${skill(key)}%` }} /></span>{skill(key)}</dd></div>)}</dl>
              <ul className="rows tight">{[...recent].reverse().map((session) => <li key={session.id} className="row"><button type="button" className="row-main" onClick={() => studio.openSession(session)}><b>{session.scenarioTitle}</b></button><span className="row-tail">{session.challengeReview?.score100}점</span></li>)}</ul>
            </>
          ) : <p className="hint">챌린지로 대화를 마치면 여섯 항목의 점수가 여기에 보여요.</p>}
        </section>
        <section className="card">
          <h2>상황별 진도</h2>
          <dl className="subscores wide">
            {tried.map(({ meta, all, done }) => <div key={meta.key}><dt>{meta.emoji} {meta.label}</dt><dd><span className="bar"><i style={{ width: `${(done / all) * 100}%`, background: meta.color }} /></span>{done}/{all}</dd></div>)}
          </dl>
          {untried.length ? <p className="hint">아직 안 해본 곳: {untried.map(({ meta }) => meta.label).join(', ')}</p> : null}
        </section>
      </div>
      <p className="hint">말한 시간은 보낸 문장의 길이로 어림한 값이에요.</p>
    </div>
  );
}
