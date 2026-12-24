import { useState } from 'react';
import { CATEGORY_META, categoryMeta, difficultyMeta } from '../data/categories';
import { scenarioKit } from '../data/kits';
import { scenarios } from '../data/scenarios';
import type { Studio } from '../hooks/useStudio';
import type { Scenario } from '../types';
import { EmptyState, Icon, Line } from './ui';

const searchText = (scenario: Scenario) => [
  scenario.title, scenario.subtitle, scenario.description, scenario.category, categoryMeta(scenario.category).label, difficultyMeta(scenario.difficulty).label,
  scenario.userRole, scenario.aiRole, ...scenario.missionSteps, ...scenario.warmups, ...scenario.vocabulary.map((word) => word.meaningKo), ...scenario.tags,
].join(' ').toLowerCase();

/** Every category at a glance; one at a time folds open to its scenarios, and searching opens all that match. */
export function ScenarioTree({ studio, selected, onSelect }: { studio: Studio; selected: string; onSelect: (id: string) => void }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState('');
  const wanted = query.trim().toLowerCase();
  const best = new Map<string, number>();
  const practiced = new Set<string>();
  for (const session of studio.sessions) {
    if (session.messages.length > 2) practiced.add(session.scenarioId);
    if (session.challengeReview) best.set(session.scenarioId, Math.max(best.get(session.scenarioId) ?? 0, session.challengeReview.score100));
  }
  const current = scenarios.find((scenario) => scenario.id === selected)?.category;
  const groups = CATEGORY_META
    .map((meta) => ({
      meta,
      items: scenarios
        .filter((scenario) => scenario.category === meta.key && (!wanted || searchText(scenario).includes(wanted)))
        .sort((a, b) => difficultyMeta(a.difficulty).level - difficultyMeta(b.difficulty).level),
    }))
    .filter((group) => group.items.length);

  const toggle = (key: string, row: HTMLElement) => {
    setOpen((now) => (now === key ? '' : key));
    // Bring what opened into view, then keep its category in view above it.
    requestAnimationFrame(() => {
      row.nextElementSibling?.scrollIntoView({ block: 'nearest' });
      row.scrollIntoView({ block: 'nearest' });
    });
  };

  return (
    <div className="tree" data-finding={Boolean(wanted)}>
      <div className="tree-search">
        <Icon name="search" />
        <input className="input" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="상황, 상대, 난이도로 찾기" aria-label="시나리오 찾기" />
      </div>
      <div className="tree-grid">{groups.map(({ meta, items }) => {
        const shown = Boolean(wanted) || open === meta.key;
        const count = items.filter((item) => practiced.has(item.id)).length;
        return (
          <section key={meta.key}>
            <button type="button" className={`tree-cat ${meta.key === current ? 'sel' : ''}`} aria-expanded={shown} onClick={(event) => toggle(meta.key, event.currentTarget)}>
              <span className={`tree-chevron ${shown ? 'open' : ''}`}><Icon name="chevron" /></span>
              <span className="tree-emoji" style={{ background: meta.soft }}>{meta.emoji}</span>
              <b>{meta.label}</b>
              <span className="tree-count">{count ? `${count}/${items.length}` : items.length}</span>
            </button>
            {shown ? (
              <div className="tree-children">
                {items.map((scenario) => (
                  <button key={scenario.id} type="button" className={`tree-leaf ${scenario.id === selected ? 'sel' : ''}`} aria-current={scenario.id === selected} onClick={() => onSelect(scenario.id)}>
                    <span className="tree-mark">{practiced.has(scenario.id) ? <Icon name="check" /> : null}</span>
                    <span className="tree-title">{scenario.title}</span>
                    <span className="tree-level">{best.has(scenario.id) ? `${best.get(scenario.id)}점` : difficultyMeta(scenario.difficulty).label}</span>
                  </button>
                ))}
              </div>
            ) : null}
          </section>
        );
      })}</div>
      {!groups.length ? <EmptyState icon="search" title="찾는 상황이 없어요">‘커스텀’에서 원하는 상황을 직접 만들 수 있어요.</EmptyState> : null}
    </div>
  );
}

export function LibraryView({ studio }: { studio: Studio }) {
  const [selected, setSelected] = useState(studio.scenario.id);
  /** On a narrow screen the list and the detail take turns. */
  const [reading, setReading] = useState(false);
  const scenario = scenarios.find((item) => item.id === selected) ?? scenarios[0];
  const category = categoryMeta(scenario.category);
  const kit = scenarioKit(scenario, studio.language);

  const practice = () => {
    if (studio.scenario.id !== scenario.id || studio.active) studio.chooseScenario(scenario.id);
    studio.setView('practice');
  };

  return (
    <div className="library" data-reading={reading}>
      <aside className="card library-list"><ScenarioTree studio={studio} selected={selected} onSelect={(id) => { setSelected(id); setReading(true); }} /></aside>
      <article className="card library-detail">
        <button type="button" className="link narrow-only" onClick={() => setReading(false)}><Icon name="back" /> 목록</button>
        <header className="detail-head">
          <span className="ctx-emoji" style={{ background: category.soft }}>{category.emoji}</span>
          <div><h2>{scenario.title}</h2><p>{category.label} · {difficultyMeta(scenario.difficulty).label} · 나 {scenario.userRole} / 상대 {scenario.aiRole}</p></div>
        </header>
        <p>{scenario.description}</p>
        <button type="button" className="btn btn-primary" onClick={practice}><Icon name="play" /> 이 상황으로 연습하기</button>
        <div className="block"><h3>미션</h3><ol className="missions plain">{scenario.missionSteps.map((step) => <li key={step}>{step}</li>)}</ol><p className="hint">{scenario.challenge}</p></div>
        {kit.phrases.length ? (
          <div className="block"><h3>쓸 수 있는 문장</h3>
            {kit.phrases.map((phrase) => (
              <button key={phrase.text} type="button" className="phrase" onClick={() => studio.setShadow({ ...phrase, language: studio.language })}><Line {...phrase} /><Icon name="mic" /></button>
            ))}
          </div>
        ) : null}
        {kit.vocabulary.length ? (
          <div className="block"><h3>어휘 <button type="button" className="link" onClick={() => studio.addCards(kit.vocabulary)}>모두 복습에 담기</button></h3>
            <div className="words">{kit.vocabulary.map((card) => <span key={card.phrase} className="word"><b>{card.phrase}</b>{card.reading && card.reading !== card.phrase ? <small>{card.reading}</small> : null}<span>{card.meaningKo}</span></span>)}</div>
          </div>
        ) : null}
      </article>
    </div>
  );
}
