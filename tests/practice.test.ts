import { describe, expect, it } from 'vitest';
import { CATEGORY_META } from '../src/data/categories';
import { scenarioKit } from '../src/data/kits';
import { packed } from '../src/data/packs';
import { scenarios } from '../src/data/scenarios';
import { challengeSnapshot, usesExpression } from '../src/lib/challenge';
import { normalizeTurnCheck } from '../src/lib/coaching';
import { extractText } from '../src/lib/gemini';
import { compareSpeech } from '../src/lib/pronunciation';
import { isDue, mergeCards, nextSchedule } from '../src/lib/srs';
import { dayKey, lastWeek, minutesByDay, streakDays } from '../src/lib/stats';
import { wordCount } from '../src/lib/text';
import type { Session, VocabularyCard } from '../src/types';

const session = (texts: string[], extra: Partial<Session> = {}): Session => ({
  id: 's', scenarioId: 'cafe-rescue', scenarioTitle: '카페', category: 'Daily Life', difficulty: 'Starter', focusSkill: 'Fluency',
  startedAt: '2026-01-10T03:00:00Z', updatedAt: '2026-01-10T03:00:00Z', notes: '', customScenario: '', roleplayMode: 'normal',
  completedMissionSteps: [], summary: null,
  messages: texts.map((text, index) => ({ id: String(index), role: 'user', text, createdAt: '2026-01-10T03:00:00Z' })),
  ...extra,
} as Session);

describe('scenario kits', () => {
  it('gives every scenario lines with a Korean meaning in both languages', () => {
    for (const scenario of scenarios) {
      for (const language of ['en', 'ja'] as const) {
        const { phrases } = scenarioKit(scenario, language);
        expect(phrases, `${scenario.id} ${language}`).toHaveLength(3);
        for (const phrase of phrases) expect(phrase.meaningKo, `${scenario.id} ${phrase.text}`).toMatch(/[가-힣]/);
        if (language === 'ja') for (const phrase of phrases) expect(phrase.reading, phrase.text).toMatch(/[\u3040-\u309f]/);
      }
    }
  });
  it('files every scenario once, under a category that exists', () => {
    expect(new Set(scenarios.map((scenario) => scenario.id)).size).toBe(scenarios.length);
    expect(new Set(scenarios.map((scenario) => scenario.title)).size).toBe(scenarios.length);
    expect(new Set(scenarios.map((scenario) => scenario.category))).toEqual(new Set(CATEGORY_META.map((meta) => meta.key)));
  });
  it('teaches expressions that its own lines use', () => {
    for (const { scenario } of packed) {
      for (const language of ['en', 'ja'] as const) {
        const { phrases, vocabulary } = scenarioKit(scenario, language);
        const used = vocabulary.filter((word) => phrases.some((phrase) => usesExpression(phrase.text, word.phrase)));
        expect(used.length, `${scenario.id} ${language}`).toBeGreaterThan(0);
        for (const word of vocabulary) expect(word.meaningKo, `${scenario.id} ${word.phrase}`).toMatch(/[가-힣]/);
      }
    }
  });
});

describe('review cards', () => {
  const card: VocabularyCard = { phrase: 'oat milk', meaningKo: '오트밀크', example: '' };
  const now = Date.parse('2026-01-10T00:00:00Z');
  it('spaces a card further apart each time it is remembered', () => {
    expect(isDue(card, now)).toBe(true);
    const first = nextSchedule(card, 'good', now);
    const second = nextSchedule({ ...card, schedule: first }, 'good', now);
    const third = nextSchedule({ ...card, schedule: second }, 'good', now);
    expect([first, second, third].map((item) => item.intervalDays)).toEqual([1, 2, 5]);
    expect(isDue({ ...card, schedule: first }, now)).toBe(false);
  });
  it('starts over after a miss', () => {
    const missed = nextSchedule({ ...card, schedule: { due: '', intervalDays: 30, ease: 2.3, reps: 5 } }, 'again', now);
    expect(missed).toMatchObject({ intervalDays: 0, reps: 0 });
    expect(isDue({ ...card, schedule: missed }, now + 11 * 60_000)).toBe(true);
  });
  it('keeps the progress of a card that is added again', () => {
    const schedule = nextSchedule(card, 'good', now);
    expect(mergeCards([{ ...card, schedule }], [{ ...card, phrase: 'Oat Milk ', meaningKo: '귀리 우유' }])).toEqual([
      { phrase: 'Oat Milk ', meaningKo: '귀리 우유', example: '', schedule },
    ]);
  });
});

describe('practice days', () => {
  const today = new Date(2026, 0, 10, 0, 30);
  const day = (offset: number) => dayKey(new Date(2026, 0, 10 + offset));
  it('counts local days, so practice just after midnight is today', () => expect(dayKey(today)).toBe('2026-01-10'));
  it('keeps yesterday’s streak until today ends, and drops an older one', () => {
    expect(streakDays(new Map([[day(-1), 2], [day(-2), 2]]), today)).toBe(2);
    expect(streakDays(new Map([[day(0), 1], [day(-1), 2]]), today)).toBe(2);
    expect(streakDays(new Map([[day(-3), 2], [day(-4), 2]]), today)).toBe(0);
  });
  it('shows seven days ending today', () => {
    const week = lastWeek(new Map([[day(0), 3]]), today);
    expect(week).toHaveLength(7);
    expect(week.at(-1)).toMatchObject({ minutes: 3, isToday: true });
  });
  it('counts Japanese, which has no spaces, as more than one word', () => {
    expect(wordCount('ホットのカフェラテをお願いします')).toBeGreaterThan(5);
    expect(minutesByDay([session(['ホットのカフェラテをお願いします'])]).size).toBe(1);
  });
});

describe('repeating a line aloud', () => {
  it('ignores case, punctuation and contractions', () => {
    expect(compareSpeech("I'll pay with this card.", 'I will pay with this card', 'en').score).toBe(100);
  });
  it('marks the word that was not understood', () => {
    const { score, tokens } = compareSpeech('I would like a latte.', 'I would like latte', 'en');
    expect(score).toBe(80);
    expect(tokens.filter((token) => !token.heard).map((token) => token.text)).toEqual(['a']);
  });
  it('accepts kana for kanji through the reading', () => {
    expect(compareSpeech('水をください', 'みずをください', 'ja', 'みずを ください').score).toBe(100);
  });
  it('scores silence as nothing', () => expect(compareSpeech('Hello there', '', 'en').score).toBe(0));
});

describe('challenge progress', () => {
  it('matches expressions that have a blank in them', () => {
    expect(usesExpression('Actually, can I change that to iced?', 'Can I change that to...?')).toBe(true);
    expect(usesExpression('Can I pay now?', 'Can I change that to...?')).toBe(false);
  });
  it('is complete at the target number of turns', () => {
    const scenario = scenarios.find((item) => item.id === 'cafe-rescue')!;
    const four = session(['a', 'b', 'c', 'd'], { challengeMode: true, challengeTargetTurns: 4 });
    expect(challengeSnapshot(four, scenario).completed).toBe(true);
    expect(challengeSnapshot({ ...four, challengeTargetTurns: 6 }, scenario)).toMatchObject({ completed: false, remainingTurns: 2 });
  });
});

describe('correcting a turn', () => {
  const steps = ['음료 말하기', '변경하기', '확인하기'];
  it('keeps the correction and the finished steps', () => {
    expect(normalizeTurnCheck({ ok: false, corrected: 'I would like a latte.', noteKo: ' 공손해요 ', doneSteps: [0, 9, '2'] }, 'I want latte', steps)).toEqual({
      coach: { ok: false, corrected: 'I would like a latte.', noteKo: '공손해요' }, doneSteps: ['음료 말하기', '확인하기'],
    });
  });
  it('does not call a missing period a mistake', () => {
    expect(normalizeTurnCheck({ ok: false, corrected: 'I want a latte.' }, 'i want a latte', steps).coach).toMatchObject({ ok: true, corrected: 'i want a latte' });
  });
});

describe('streamed answers', () => {
  it('keep the space at the edge of a piece', () => {
    expect(extractText({ candidates: [{ content: { parts: [{ text: 'What can ' }] } }] } as never)).toBe('What can ');
  });
});
