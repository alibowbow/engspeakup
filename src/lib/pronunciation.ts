import type { LearnLanguage } from '../types';

export interface ShadowToken {
  text: string;
  heard: boolean;
}

export interface ShadowResult {
  /** Share of the sentence the recognizer heard, 0 to 100. */
  score: number;
  tokens: ShadowToken[];
}

const CONTRACTIONS: Record<string, string[]> = {
  "i'm": ['i', 'am'], "i'll": ['i', 'will'], "i've": ['i', 'have'], "i'd": ['i', 'would'],
  "you're": ['you', 'are'], "we're": ['we', 'are'], "they're": ['they', 'are'], "we'll": ['we', 'will'],
  "it's": ['it', 'is'], "that's": ['that', 'is'], "what's": ['what', 'is'], "there's": ['there', 'is'], "here's": ['here', 'is'], "let's": ['let', 'us'],
  "don't": ['do', 'not'], "didn't": ['did', 'not'], "can't": ['can', 'not'], cannot: ['can', 'not'], "won't": ['will', 'not'], "isn't": ['is', 'not'], "wasn't": ['was', 'not'], "hasn't": ['has', 'not'],
};
const NUMBERS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

/** The comparable words of one written token: "I'll," is "i will". */
function englishWords(token: string): string[] {
  const word = token.toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9']/g, '').replace(/^'+|'+$/g, '');
  if (!word) return [];
  if (CONTRACTIONS[word]) return CONTRACTIONS[word];
  return [/^\d+$/.test(word) && Number(word) <= 10 ? NUMBERS[Number(word)] : word];
}

const toHiragana = (text: string) => text.replace(/[\u30a1-\u30f6]/g, (char) => String.fromCharCode(char.charCodeAt(0) - 0x60));
const japaneseUnits = (char: string) => (/[\p{L}\p{N}ー]/u.test(char) ? [toHiragana(char.toLowerCase())] : []);

/** Marks which expected units appear in the heard ones, in order (longest common subsequence). */
function align(expected: string[], heard: string[]): boolean[] {
  const table = Array.from({ length: expected.length + 1 }, () => new Array<number>(heard.length + 1).fill(0));
  for (let i = expected.length - 1; i >= 0; i -= 1) {
    for (let j = heard.length - 1; j >= 0; j -= 1) {
      table[i][j] = expected[i] === heard[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  const matched = new Array<boolean>(expected.length).fill(false);
  for (let i = 0, j = 0; i < expected.length && j < heard.length; ) {
    if (expected[i] === heard[j]) {
      matched[i] = true;
      i += 1;
      j += 1;
    } else if (table[i + 1][j] >= table[i][j + 1]) i += 1;
    else j += 1;
  }
  return matched;
}

function compare(parts: string[], units: (part: string) => string[], heard: string[]): ShadowResult {
  const perPart = parts.map(units);
  const matched = align(perPart.flat(), heard);
  let at = 0;
  const tokens = parts.map((text, index) => {
    const marks = matched.slice(at, (at += perPart[index].length));
    return { text, heard: marks.every(Boolean) };
  });
  return { score: matched.length ? Math.round((matched.filter(Boolean).length / matched.length) * 100) : 0, tokens };
}

/**
 * How much of a sentence the speech recognizer understood when the learner read
 * it aloud. It measures being understood, not accent.
 */
export function compareSpeech(target: string, heard: string, language: LearnLanguage, reading = ''): ShadowResult {
  if (language === 'en') {
    return compare(target.split(/\s+/).filter(Boolean), englishWords, heard.split(/\s+/).flatMap(englishWords));
  }
  const units = [...heard].flatMap(japaneseUnits);
  const written = compare([...target], japaneseUnits, units);
  if (!reading) return written;
  // The recognizer may write kanji the sentence spells in kana, or the other way round.
  const spoken = compare([...reading], japaneseUnits, units);
  return spoken.score > written.score ? spoken : written;
}
