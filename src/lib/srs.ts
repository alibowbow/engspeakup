import type { CardSchedule, VocabularyCard } from '../types';

export type Recall = 'again' | 'good' | 'easy';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

/** A card nobody has reviewed yet is due at once. */
export const isDue = (card: VocabularyCard, now = Date.now()) => !card.schedule || Date.parse(card.schedule.due) <= now;

/** When to show a card next, after the learner says how well they remembered it (a light SM-2). */
export function nextSchedule(card: VocabularyCard, recall: Recall, now = Date.now()): CardSchedule {
  const previous = card.schedule ?? { due: '', intervalDays: 0, ease: 2.3, reps: 0 };
  if (recall === 'again') {
    return { due: new Date(now + 10 * MINUTE).toISOString(), intervalDays: 0, ease: Math.max(1.4, previous.ease - 0.2), reps: 0 };
  }
  const ease = recall === 'easy' ? Math.min(3, previous.ease + 0.15) : previous.ease;
  const first = recall === 'easy' ? 3 : 1;
  const intervalDays = previous.intervalDays < 1 ? first : Math.min(180, Math.round(previous.intervalDays * ease * (recall === 'easy' ? 1.3 : 1)));
  return { due: new Date(now + intervalDays * DAY).toISOString(), intervalDays, ease, reps: previous.reps + 1 };
}

/** "10분 뒤", "3일 뒤": what a choice means, for its button. */
export function describeWait(schedule: CardSchedule): string {
  return schedule.intervalDays < 1 ? '10분 뒤' : `${schedule.intervalDays}일 뒤`;
}

const cardKey = (card: VocabularyCard) => card.phrase.trim().toLowerCase();

/** Adds cards without losing the review progress of ones already kept. */
export function mergeCards(current: VocabularyCard[], incoming: VocabularyCard[]): VocabularyCard[] {
  const cards = new Map(current.map((card) => [cardKey(card), card]));
  for (const card of incoming) {
    if (!card.phrase.trim()) continue;
    const known = cards.get(cardKey(card));
    cards.set(cardKey(card), known ? { ...known, ...card, schedule: known.schedule } : card);
  }
  return [...cards.values()];
}
