import type { LearnLanguage, Scenario, VocabularyCard } from '../types';
import { ENGLISH_MEANINGS } from './englishMeanings';
import { JAPANESE_KITS } from './japaneseKits';
import { packed } from './packs';

const PACKED = new Map(packed.map((entry) => [entry.scenario.id, entry]));

export interface Phrase {
  text: string;
  reading?: string;
  meaningKo?: string;
}

export interface ScenarioKit {
  /** Lines to say in this situation. */
  phrases: Phrase[];
  vocabulary: VocabularyCard[];
}

/** The phrases and words of a scenario in the language being practiced. */
export function scenarioKit(scenario: Scenario, language: LearnLanguage): ScenarioKit {
  if (language === 'ja') {
    const kit = PACKED.get(scenario.id)?.japanese ?? JAPANESE_KITS[scenario.id];
    return {
      phrases: kit?.phrases ?? [],
      vocabulary: (kit?.vocabulary ?? []).map((word) => ({ phrase: word.text, reading: word.reading, meaningKo: word.meaningKo, example: '', language })),
    };
  }
  const meanings = PACKED.get(scenario.id)?.meanings ?? ENGLISH_MEANINGS[scenario.id];
  return {
    phrases: scenario.warmups.map((text, index) => ({ text, meaningKo: meanings?.[index] })),
    vocabulary: scenario.vocabulary.map((card) => ({ ...card, language })),
  };
}
