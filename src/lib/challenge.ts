import type { AnalysisEntry, ChallengeReview, LearnLanguage, Scenario, Session } from '../types';
import { scenarioKit } from '../data/kits';
import { deriveChallengeGrade, deriveChallengeLevel, deriveChallengeMedal, deriveChallengeScoreFromSubscores } from './coaching';
import { wordCount } from './text';

export const CHALLENGE_TURNS = [4, 6, 8, 10, 12];

const clean = (text: string) => text.toLowerCase().replace(/[’‘]/g, "'").replace(/[.,!?;:…。、！？\s]+/g, ' ').trim();

/** The expressions a scenario wants used, in the session's language. */
function targetExpressions(scenario: Scenario, language: LearnLanguage): string[] {
  return language === 'ja' ? scenarioKit(scenario, 'ja').vocabulary.map((card) => card.phrase) : scenario.keyExpressions;
}

/** Whether a sentence uses an expression; "Can I change that to...?" matches on its fixed parts. */
export function usesExpression(sentence: string, expression: string): boolean {
  const parts = expression.split(/\.{3}|…/).map(clean).filter(Boolean);
  const text = clean(sentence);
  let from = 0;
  return parts.length > 0 && parts.every((part) => {
    const at = text.indexOf(part, from);
    from = at + part.length;
    return at >= 0;
  });
}

export interface ChallengeSnapshot {
  enabled: boolean;
  targetTurns: number;
  userTurns: number;
  remainingTurns: number;
  completed: boolean;
  expressionHits: number;
  review: ChallengeReview | null;
}

export function challengeSnapshot(session: Session, scenario: Scenario): ChallengeSnapshot {
  const said = session.messages.filter((message) => message.role === 'user');
  const targetTurns = session.challengeTargetTurns ?? 8;
  const expressions = targetExpressions(scenario, session.language ?? 'en');
  const enabled = session.challengeMode ?? false;
  return {
    enabled,
    targetTurns,
    userTurns: said.length,
    remainingTurns: Math.max(0, targetTurns - said.length),
    completed: enabled && said.length >= targetTurns,
    expressionHits: expressions.filter((expression) => said.some((message) => usesExpression(message.text, expression))).length,
    review: session.challengeReview ?? null,
  };
}

const CONNECTORS: Record<LearnLanguage, RegExp> = {
  en: /\b(because|so|but|actually|instead|maybe|probably|first|then|also)\b/gi,
  ja: /(から|ので|けど|でも|それで|まず|実は|たぶん|じゃあ|また)/g,
};
const QUESTION: Record<LearnLanguage, RegExp> = {
  en: /\?|^(who|what|when|where|why|how|do|did|are|is|can|could|would|should)\b/i,
  ja: /[?？]|(か|かな|の)[。.！!]*$/,
};

/** A rough score from turn length, variety and questions, for when no AI can grade. */
export function offlineChallengeReview(scenario: Scenario, session: Session, analyses: AnalysisEntry[] = []): ChallengeReview {
  const language = session.language ?? 'en';
  const snapshot = challengeSnapshot(session, scenario);
  const said = session.messages.filter((message) => message.role === 'user').map((message) => message.text.trim());
  const count = Math.max(1, said.length);
  const share = (test: (text: string) => boolean) => said.filter(test).length / count;
  const clamp = (value: number) => Math.max(0, Math.min(100, Math.round(value)));

  const totalWords = said.reduce((sum, text) => sum + wordCount(text), 0);
  const averageWords = totalWords / count;
  const turnRatio = Math.min(1, snapshot.userTurns / snapshot.targetTurns);
  const expressionRatio = Math.min(1, snapshot.expressionHits / Math.max(1, targetExpressions(scenario, language).length));
  const longTurns = share((text) => wordCount(text) >= 8);
  const shortTurns = share((text) => wordCount(text) <= 3);
  const questions = share((text) => QUESTION[language].test(text));
  const connectors = Math.min(1, said.reduce((sum, text) => sum + (text.match(CONNECTORS[language])?.length ?? 0), 0) / (count * 1.5));
  const tokens = said.flatMap((text) => (language === 'ja' ? text.match(/[\u30a0-\u30ff]+|[\u3400-\u9fff]+|[\u3040-\u309f]{2}/g) : text.toLowerCase().match(/[a-z']{2,}/g)) ?? []);
  const variety = tokens.length ? new Set(tokens).size / tokens.length : 0;
  const repetition = Math.max(0, 0.48 - variety) * 1.8;
  const richness = Math.min(1, variety / 0.62);

  const subscores: ChallengeReview['subscores'] = {
    taskCompletion: clamp(turnRatio * 56 + expressionRatio * 24 + questions * 10 + longTurns * 10),
    interaction: clamp(22 + questions * 32 + longTurns * 16 + connectors * 14 + (1 - shortTurns) * 18 - repetition * 22),
    fluency: clamp(20 + Math.min(1, averageWords / 11) * 20 + longTurns * 24 + connectors * 14 - shortTurns * 28 - repetition * 14),
    accuracy: clamp(18 + Math.min(1, averageWords / 10) * 14 + (1 - shortTurns) * 24 + connectors * 12 - repetition * 18),
    vocabulary: clamp(16 + richness * 44 + expressionRatio * 22 + connectors * 8 - repetition * 18),
    naturalness: clamp(16 + connectors * 20 + questions * 18 + longTurns * 16 + richness * 14 - shortTurns * 24 - repetition * 20),
  };
  const score100 = deriveChallengeScoreFromSubscores(subscores);
  const level = deriveChallengeLevel(score100);
  const corrected = analyses.filter((entry) => entry.sessionId === session.id).length;
  return {
    score100,
    grade: deriveChallengeGrade(score100),
    medal: deriveChallengeMedal(score100),
    conversationLevel: level.label,
    levelSummary: level.summary,
    subscores,
    summary: `${scenario.title} 챌린지에서 ${snapshot.userTurns}번 말했어요. AI 채점을 하지 못해 문장 길이와 다양성으로 어림한 점수예요.`,
    verdict: 'AI 채점 없이 어림한 점수예요. 연결을 확인한 뒤 다시 채점해 보세요.',
    strengths: [
      `${snapshot.userTurns}번 직접 문장을 만들어 말했어요.`,
      ...(snapshot.expressionHits ? [`핵심 표현 ${snapshot.expressionHits}개를 사용했어요.`] : []),
      ...(corrected ? [`대화 중 ${corrected}문장을 교정까지 했어요.`] : []),
    ],
    improvements: [
      ...(shortTurns > 0.3 ? ['짧은 대답에 이유를 한 문장 붙여 보세요.'] : []),
      ...(questions < 0.2 ? ['상대에게 되묻는 질문을 넣어 보세요.'] : []),
      ...(snapshot.expressionHits === 0 ? ['가이드의 핵심 표현을 하나 써 보세요.'] : []),
    ],
    rewards: [`${snapshot.userTurns}턴 완주`],
    nextMission: '같은 상황을 이유와 질문을 하나씩 넣어 다시 말해 보세요.',
  };
}
