const JAPANESE = /[\u3040-\u30ff\u3400-\u9fff]/g;

export const isJapanese = (text: string) => /[\u3040-\u30ff\u3400-\u9fff]/.test(text);

/**
 * Roughly how many words a sentence holds. Japanese has no spaces, so its
 * characters are counted instead (about two per word).
 */
export function wordCount(text: string): number {
  const japanese = text.match(JAPANESE)?.length ?? 0;
  const rest = text.replace(JAPANESE, ' ').trim().split(/\s+/).filter((part) => /[\p{L}\p{N}]/u.test(part)).length;
  return Math.round(japanese / 2) + rest;
}

const WORDS_PER_MINUTE = 110;

/** Estimated speaking time of a sentence. */
export const spokenMinutes = (text: string) => wordCount(text) / WORDS_PER_MINUTE;
