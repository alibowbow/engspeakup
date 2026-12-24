import { categoryMeta } from '../data/categories';
import { scenarios } from '../data/scenarios';
import { inHost } from '../lib/host';
import { isDue } from '../lib/srs';
import { formatMinutes, lastWeek } from '../lib/stats';
import { sessionLanguage, type Studio } from '../hooks/useStudio';
import type { Scenario, Session } from '../types';
import { Icon, Ring } from './ui';

/** Three situations to try today: ones not practiced yet first, from different categories, the same all day. */
function picksForToday(sessions: Session[]): Scenario[] {
  const done = new Set(sessions.filter((session) => session.messages.length > 2).map((session) => session.scenarioId));
  const pool = scenarios.filter((scenario) => !scenario.isCustom);
  const fresh = pool.filter((scenario) => !done.has(scenario.id));
  const from = fresh.length >= 3 ? fresh : pool;
  const day = Math.floor(Date.now() / 86_400_000);
  const picks: Scenario[] = [];
  // A prime stride larger than the list visits every scenario once.
  for (let step = 0; step < from.length && picks.length < 3; step += 1) {
    const next = from[(day * 67 + step * 1009) % from.length];
    if (!picks.some((item) => item.category === next.category)) picks.push(next);
  }
  return picks;
}

export function HomeView({ studio }: { studio: Studio }) {
  const { settings, sessions, cards, days, streak, todayMinutes, language } = studio;
  const goal = Math.max(1, settings.dailyMinutesGoal);
  const progress = Math.min(100, Math.round((todayMinutes / goal) * 100));
  const week = lastWeek(days);
  const tallest = Math.max(goal, ...week.map((day) => day.minutes));
  const due = cards.filter((card) => (card.language ?? 'en') === language && isDue(card)).length;
  const last = sessions.find((session) => session.messages.length > 0 && sessionLanguage(session) === language && !session.challengeReview);

  return (
    <div className="home">
      {!studio.hasAi && !inHost ? (
        <section className="card banner">
          <div>
            <strong>AI를 연결하면 대화를 시작할 수 있어요</strong>
            <p>Google에서 무료로 받는 Gemini 키 하나면 돼요. 시나리오 둘러보기와 따라 말하기는 지금도 할 수 있어요.</p>
          </div>
          <button type="button" className="btn btn-primary" onClick={() => studio.setShowSettings(true)}>연결하기</button>
        </section>
      ) : null}

      <section className="card today">
        <div className="ring-lg"><Ring value={progress} /><span className="pct">{progress}%</span></div>
        <div className="today-info">
          <h2>{progress >= 100 ? '오늘 목표를 채웠어요' : `오늘 ${formatMinutes(todayMinutes)} 말했어요`}</h2>
          <p>목표 {goal}분 · {streak > 0 ? `${streak}일 연속` : '오늘 시작하면 1일째'}</p>
          <div className="week" role="img" aria-label={week.map((day) => `${day.label} ${formatMinutes(day.minutes)}`).join(', ')}>
            {week.map((day) => (
              <div key={day.key} className={`week-day ${day.isToday ? 'now' : ''}`}>
                <span className="week-bar"><i style={{ height: `${day.minutes ? Math.max(8, (day.minutes / tallest) * 100) : 0}%` }} /></span>
                <span>{day.label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="home-next">
        {last ? (
          <button type="button" className="card next-card" onClick={() => studio.openSession(last)}>
            <span className="next-ic"><Icon name="chat" /></span>
            <span className="next-text"><b>이어서 대화하기</b><span>{last.scenarioTitle}</span></span>
            <Icon name="chevron" />
          </button>
        ) : null}
        <button type="button" className="card next-card" onClick={() => studio.setView('review')}>
          <span className="next-ic amber"><Icon name="bookmark" /></span>
          <span className="next-text"><b>복습 카드</b><span>{due ? `지금 볼 카드 ${due}장` : cards.length ? '오늘 볼 카드를 다 봤어요' : '대화에서 고친 문장을 담아 보세요'}</span></span>
          <Icon name="chevron" />
        </button>
      </div>

      <section>
        <div className="section-head"><h2>오늘 해볼 상황</h2><button type="button" className="link" onClick={() => studio.setView('library')}>전체 보기</button></div>
        <div className="picks">
          {picksForToday(sessions).map((scenario) => {
            const category = categoryMeta(scenario.category);
            return (
              <button key={scenario.id} type="button" className="card pick" onClick={() => { studio.chooseScenario(scenario.id); studio.setView('practice'); }}>
                <span className="pick-emoji" style={{ background: category.soft }}>{category.emoji}</span>
                <b>{scenario.title}</b>
                <span>{scenario.subtitle}</span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
