import { useMemo, useState } from 'react';
import { languageConfig } from '../data/languages';
import { describeWait, isDue, nextSchedule, type Recall } from '../lib/srs';
import { sessionLanguage, type Studio } from '../hooks/useStudio';
import type { VocabularyCard } from '../types';
import { EmptyState, Icon } from './ui';

const formatDate = (value: string) => new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric' }).format(new Date(value));
const RECALLS: Array<{ id: Recall; label: string }> = [{ id: 'again', label: '모르겠어요' }, { id: 'good', label: '떠올렸어요' }, { id: 'easy', label: '쉬웠어요' }];

function Flashcards({ studio, cards }: { studio: Studio; cards: VocabularyCard[] }) {
  // The round is fixed when it starts, so a card rated "again" comes back at its end and not in the middle.
  const [round, setRound] = useState(() => cards.filter((card) => isDue(card)).slice(0, 20).map((card) => card.phrase));
  const [shown, setShown] = useState(false);
  const [seen, setSeen] = useState(0);
  const queue = round.map((phrase) => cards.find((card) => card.phrase === phrase)).filter((card): card is VocabularyCard => Boolean(card));
  const card = queue[0];

  if (!card) {
    const due = cards.filter((item) => isDue(item)).length;
    return (
      <EmptyState
        icon={cards.length ? 'check' : 'bookmark'}
        title={!cards.length ? '아직 복습 카드가 없어요' : seen ? `${seen}번 떠올려 봤어요` : '오늘 볼 카드를 다 봤어요'}
        action={due ? <button type="button" className="btn btn-primary btn-sm" onClick={() => { setSeen(0); setRound(cards.filter((item) => isDue(item)).slice(0, 20).map((item) => item.phrase)); }}>{due}장 더 보기</button> : undefined}
      >
        {cards.length ? '카드는 잊을 만할 때 다시 나와요.' : '대화에서 고친 문장이나 시나리오 어휘에서 ‘복습에 담기’를 누르면 여기에 모여요.'}
      </EmptyState>
    );
  }
  const rate = (recall: Recall) => {
    studio.rateCard(card, recall);
    setRound((now) => (recall === 'again' ? [...now.slice(1), now[0]] : now.slice(1)));
    setShown(false);
    setSeen((now) => now + 1);
  };
  return (
    <div className="flash">
      <p className="flash-left">남은 카드 {queue.length}장</p>
      <div className="card flash-card">
        {card.original ? (
          <><span className="flash-ask">더 자연스럽게 말하면?</span><p className="flash-front" lang={card.language}>{card.original}</p></>
        ) : (
          <><span className="flash-ask">{languageConfig(card.language ?? 'en').label}로 뭐라고 할까요?</span><p className="flash-front">{card.meaningKo}</p></>
        )}
        {shown ? (
          <div className="flash-back">
            <strong lang={card.language}>{card.phrase}</strong>
            {card.reading && card.reading !== card.phrase ? <span lang="ja">{card.reading}</span> : null}
            {card.original && card.meaningKo ? <p>{card.meaningKo}</p> : null}
            {card.example ? <p lang={card.language}>{card.example}</p> : null}
            <div className="row-actions center">
              <button type="button" className="btn btn-soft btn-sm" onClick={() => void studio.say(card.phrase, card.language)}><Icon name="speaker" /> 듣기</button>
              <button type="button" className="btn btn-soft btn-sm" onClick={() => studio.setShadow({ text: card.phrase, reading: card.reading, language: card.language ?? 'en' })}><Icon name="mic" /> 따라 말하기</button>
            </div>
          </div>
        ) : null}
      </div>
      {shown ? (
        <div className="flash-rate">
          {RECALLS.map(({ id, label }) => <button key={id} type="button" className="btn btn-ghost" onClick={() => rate(id)}><b>{label}</b><small>{describeWait(nextSchedule(card, id))}</small></button>)}
        </div>
      ) : <button type="button" className="btn btn-primary btn-lg" onClick={() => setShown(true)}>답 보기</button>}
    </div>
  );
}

type Tab = 'cards' | 'all' | 'saved' | 'history';

export function ReviewView({ studio }: { studio: Studio }) {
  const [tab, setTab] = useState<Tab>('cards');
  const { language, sessions } = studio;
  const cards = useMemo(() => studio.cards.filter((card) => (card.language ?? 'en') === language), [studio.cards, language]);
  const mine = sessions.filter((session) => sessionLanguage(session) === language && session.messages.length > 0);
  const saved = mine.flatMap((session) => session.messages.filter((line) => line.favorite).map((line) => ({ session, line })));
  const tabs: Array<[Tab, string]> = [['cards', '카드 복습'], ['all', `카드 ${cards.length}`], ['saved', `저장한 문장 ${saved.length}`], ['history', `지난 대화 ${mine.length}`]];

  return (
    <div className="review">
      <div className="tabs" role="tablist">{tabs.map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>{label}</button>)}</div>
      {tab === 'cards' ? <Flashcards key={language} studio={studio} cards={cards} /> : null}
      {tab === 'all' ? (
        cards.length ? <ul className="rows">{cards.map((card) => (
          <li key={card.phrase} className="row">
            <button type="button" className="row-main" onClick={() => studio.setShadow({ text: card.phrase, reading: card.reading, meaningKo: card.original ? undefined : card.meaningKo, language: card.language ?? 'en' })}><b lang={card.language}>{card.phrase}</b><span>{card.meaningKo || card.original}</span></button>
            <span className="row-tail">{isDue(card) ? '지금' : formatDate(card.schedule!.due)}</span>
            <button type="button" className="btn-icon plain" onClick={() => studio.removeCard(card)} aria-label={`${card.phrase} 카드 빼기`}><Icon name="trash" /></button>
          </li>
        ))}</ul> : <EmptyState icon="bookmark" title="아직 복습 카드가 없어요" />
      ) : null}
      {tab === 'saved' ? (
        saved.length ? <ul className="rows">{saved.map(({ session, line }) => (
          <li key={line.id} className="row"><button type="button" className="row-main" onClick={() => studio.setShadow({ text: line.text, meaningKo: line.translationKo, language })}><b lang={language}>{line.text}</b><span>{line.translationKo ?? session.scenarioTitle}</span></button><Icon name="mic" /></li>
        ))}</ul> : <EmptyState icon="bookmark" title="저장한 문장이 없어요">대화 말풍선 아래 ‘저장’을 누르면 여기에 모여요.</EmptyState>
      ) : null}
      {tab === 'history' ? (
        mine.length ? <ul className="rows">{mine.map((session) => (
          <li key={session.id} className="row"><button type="button" className="row-main" onClick={() => studio.openSession(session)}><b>{session.scenarioTitle}</b><span>{formatDate(session.updatedAt)} · 내가 한 말 {session.messages.filter((line) => line.role === 'user').length}번</span></button>{session.challengeReview ? <span className="row-tail">{session.challengeReview.score100}점</span> : null}<Icon name="chevron" /></li>
        ))}</ul> : <EmptyState icon="chat" title="아직 나눈 대화가 없어요" action={<button type="button" className="btn btn-primary btn-sm" onClick={() => studio.setView('library')}>상황 고르기</button>} />
      ) : null}
    </div>
  );
}
