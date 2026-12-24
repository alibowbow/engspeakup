import type { Difficulty, JapaneseKit, Scenario } from '../../types';

/** One sentence or word in every language: English, Japanese, how the Japanese is read, Korean. */
export type Row = [en: string, ja: string, reading: string, ko: string];
/** A chunk; the Korean of the Japanese is added where it differs from that of the English. */
export type Word = [en: string, ja: string, reading: string, ko: string, japaneseKo?: string];
type Three<T> = [T, T, T];

export type Scene = [
  id: string, level: Difficulty, title: string, about: string,
  me: string, partner: string,
  missions: Three<string>, challenge: string,
  /** How the partner behaves, for the AI. */
  tone: string,
  lines: Three<Row>,
  /** Chunks worth keeping; a challenge counts the ones used. */
  words: Three<Word>,
];

export interface PackedScenario {
  scenario: Scenario;
  meanings: Three<string>;
  japanese: JapaneseKit;
}

const lower = (text: string) => text.toLowerCase();

/** Scenes written on one page per category, unfolded into what the app uses. */
export function pack(category: string, scenes: Scene[]): PackedScenario[] {
  return scenes.map(([id, difficulty, title, about, userRole, aiRole, missions, challenge, systemTone, lines, words]) => ({
    scenario: {
      id, title, category, difficulty, userRole, aiRole, challenge, systemTone,
      subtitle: about,
      description: about,
      goals: missions,
      missionSteps: missions,
      keyExpressions: words.map(([en]) => en),
      warmups: lines.map(([en]) => en),
      vocabulary: words.map(([en, , , ko]) => ({ phrase: en, meaningKo: ko, example: lines.find((line) => lower(line[0]).includes(lower(en)))?.[0] ?? '' })),
      tags: [],
    },
    meanings: lines.map(([, , , ko]) => ko) as Three<string>,
    japanese: {
      phrases: lines.map(([, text, reading, meaningKo]) => ({ text, reading, meaningKo })),
      vocabulary: words.map(([, text, reading, ko, japaneseKo]) => ({ text, reading, meaningKo: japaneseKo ?? ko })),
    },
  }));
}
