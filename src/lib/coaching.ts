import type {
  AnalysisEntry,
  ChallengeReview,
  CoachMode,
  Message,
  Scenario,
  Session,
  SessionSummary,
  Settings,
  SuggestionBundle,
  TurnCoach,
  VocabularyCard,
} from '../types';
import { scenarioKit } from '../data/kits';
import { languageName } from '../data/languages';

const coachModeGuide: Record<CoachMode, string> = {
  gentle: 'Be warm, encouraging, and low-pressure. Prefer confidence building over correction density.',
  balanced: 'Balance realism and encouragement. Correct selectively when it helps progress.',
  push: 'Coach at a high standard. Challenge vague language, weak logic, and unnatural phrasing.',
};

type ChallengeSubscores = ChallengeReview['subscores'];

const challengeLevelBands = [
  {
    min: 97,
    label: 'Lv.10 정교한 실전형',
    summary: '상황 대응, 확장 설명, 질문 주도권, 자연스러운 표현 운영이 모두 매우 안정적입니다.',
  },
  {
    min: 93,
    label: 'Lv.9 상급 실전형',
    summary: '실전 대화를 거의 끊김 없이 운영하지만 정교한 뉘앙스나 문장 다듬기는 조금 더 남아 있습니다.',
  },
  {
    min: 88,
    label: 'Lv.8 설득·설명형',
    summary: '의견 설명과 근거 확장이 가능하고, 대화 주도권도 어느 정도 가져갈 수 있습니다.',
  },
  {
    min: 82,
    label: 'Lv.7 안정적 대화형',
    summary: '핵심 전달은 안정적이지만 표현 폭과 자연스러움에서 아직 상위권과 차이가 납니다.',
  },
  {
    min: 75,
    label: 'Lv.6 독립 대화형',
    summary: '짧은 문답을 넘어 기본적인 실전 대화를 이어 갈 수 있지만 확장성과 세밀함은 제한적입니다.',
  },
  {
    min: 68,
    label: 'Lv.5 확장 응답형',
    summary: '기본 응답은 가능하지만 설명을 길게 밀고 가거나 자연스럽게 연결하는 힘은 더 필요합니다.',
  },
  {
    min: 60,
    label: 'Lv.4 기초 실전형',
    summary: '핵심 의도는 전달하지만 짧은 답변과 단순한 구조에 자주 머무릅니다.',
  },
  {
    min: 50,
    label: 'Lv.3 문장 연결 시작형',
    summary: '한 문장 응답은 가능하지만 흐름 유지와 이유 확장이 자주 끊깁니다.',
  },
  {
    min: 40,
    label: 'Lv.2 기본 응답형',
    summary: '아주 익숙한 표현으로는 대응하지만 응답 길이와 정확도가 불안정합니다.',
  },
  {
    min: 0,
    label: 'Lv.1 생존 단답형',
    summary: '단답이나 외운 표현 중심의 반응이 많아 실전 대화 운영까지는 아직 거리가 있습니다.',
  },
] as const;

function clampScore(value: number) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function normalizeSubscore(value: unknown, fallback: number) {
  return typeof value === 'number' && Number.isFinite(value) ? clampScore(value) : fallback;
}

function normalizeSubscores(
  payload: Partial<ChallengeSubscores> | undefined,
  fallback: ChallengeSubscores,
): ChallengeSubscores {
  return {
    taskCompletion: normalizeSubscore(payload?.taskCompletion, fallback.taskCompletion),
    interaction: normalizeSubscore(payload?.interaction, fallback.interaction),
    fluency: normalizeSubscore(payload?.fluency, fallback.fluency),
    accuracy: normalizeSubscore(payload?.accuracy, fallback.accuracy),
    vocabulary: normalizeSubscore(payload?.vocabulary, fallback.vocabulary),
    naturalness: normalizeSubscore(payload?.naturalness, fallback.naturalness),
  };
}

export function deriveChallengeScoreFromSubscores(subscores: ChallengeSubscores) {
  return clampScore(
    subscores.taskCompletion * 0.24 +
      subscores.interaction * 0.2 +
      subscores.fluency * 0.18 +
      subscores.accuracy * 0.18 +
      subscores.vocabulary * 0.1 +
      subscores.naturalness * 0.1,
  );
}

export function deriveChallengeGrade(score100: number): ChallengeReview['grade'] {
  if (score100 >= 97) return 'S';
  if (score100 >= 89) return 'A';
  if (score100 >= 78) return 'B';
  if (score100 >= 66) return 'C';
  return 'D';
}

export function deriveChallengeMedal(score100: number) {
  if (score100 >= 97) return '다이아';
  if (score100 >= 89) return '플래티넘';
  if (score100 >= 78) return '골드';
  if (score100 >= 66) return '실버';
  return '브론즈';
}

export function deriveChallengeLevel(score100: number) {
  return challengeLevelBands.find((band) => score100 >= band.min) ?? challengeLevelBands.at(-1)!;
}

export function resolveScenarioDetails(scenario: Scenario, session: Session): Scenario {
  if (!scenario.isCustom) {
    return scenario;
  }
  const customBrief = session.customScenario.trim();
  if (!customBrief) {
    return {
      ...scenario,
      description: '사용자 정의 상황 설명이 아직 없습니다. 먼저 어떤 상황을 연습할지 적어 주세요.',
    };
  }
  return {
    ...scenario,
    subtitle: '사용자가 직접 정의한 실전 상황',
    description: customBrief,
  };
}

export function buildConversationSystemPrompt(
  scenario: Scenario,
  session: Session,
  settings: Settings,
): string {
  const resolved = resolveScenarioDetails(scenario, session);
  const userRole = session.roleplayMode === 'normal' ? resolved.userRole : resolved.aiRole;
  const aiRole = session.roleplayMode === 'normal' ? resolved.aiRole : resolved.userRole;
  const learnerName = settings.userName.trim() || 'the learner';
  const lang = languageName(settings.targetLanguage);
  const expressions = settings.targetLanguage === 'en' ? resolved.keyExpressions : scenarioKit(resolved, settings.targetLanguage).phrases.map((phrase) => phrase.text);
  return `
You are SpeakUp Studio, an elite ${lang} speaking coach and roleplay partner.
The learner is a Korean speaker practicing ${lang}. Their name is ${learnerName}.
Respond in ${lang} unless the learner explicitly asks for Korean.
Stay fully inside the scenario and move the conversation forward naturally.
Your replies are read aloud: 1-3 short spoken sentences, no lists, markdown, emoji or stage directions.
Ask at most one follow-up question at a time.
If the learner makes a mistake, model the correct form naturally inside your response. The app shows corrections separately, so never explain grammar here.

Scenario title: ${resolved.title}
Scenario category: ${resolved.category}
Scenario description: ${resolved.description}
Difficulty: ${resolved.difficulty}
Learner role: ${userRole}
Your role: ${aiRole}
Conversation goals: ${resolved.goals.join(' | ')}
Mission steps: ${resolved.missionSteps.join(' | ')}
Expressions worth drawing out: ${expressions.join(' | ') || 'none'}
Focus skill: ${session.focusSkill}
Learner notes: ${session.notes || 'none'}
Scenario tone: ${resolved.systemTone}
Coach mode instruction: ${coachModeGuide[settings.coachMode]}

If the learner seems hesitant, make the next turn easier.
If the learner is doing well, raise the realism and detail.
`.trim();
}

export function buildSuggestionPrompt(scenario: Scenario, session: Session, language = 'English'): string {
  const resolved = resolveScenarioDetails(scenario, session);
  const lastTurns = session.messages
    .slice(-6)
    .map((message) => `${message.role.toUpperCase()}: ${message.text}`)
    .join('\n');
  return `
You are helping a Korean learner of ${language} produce the next reply in a roleplay.
Return strict JSON with this shape:
{
  "suggestions": ["", "", ""],
  "coachTip": "",
  "focusPoint": ""
}

Scenario: ${resolved.title}
Description: ${resolved.description}
Focus skill: ${session.focusSkill}
Mission steps: ${resolved.missionSteps.join(' | ')}
Recent turns:
${lastTurns || 'No conversation yet.'}

Rules:
- Give exactly 3 suggestions, from simplest to most advanced.
- Write every suggestion in ${language}, natural and sayable aloud.
- Keep them short to medium length.
- Make the learner sound competent, not robotic.
- Write coachTip and focusPoint in Korean.
`.trim();
}

/**
 * The quick check after every learner turn: a correction, and which mission
 * steps the conversation has completed so far.
 */
export function buildTurnCoachPrompt(scenario: Scenario, session: Session, sentence: string, language: string): string {
  const resolved = resolveScenarioDetails(scenario, session);
  const recent = session.messages
    .slice(-7)
    .map((message) => `${message.role === 'user' ? 'LEARNER' : 'PARTNER'}: ${message.text}`)
    .join('\n');
  return `
You check one sentence a Korean learner just said in a ${language} roleplay.
Return only this JSON:
{"ok": true, "corrected": "", "noteKo": "", "doneSteps": []}

Situation: ${resolved.title}
Learner role: ${session.roleplayMode === 'normal' ? resolved.userRole : resolved.aiRole}
Mission steps:
${resolved.missionSteps.map((step, index) => `${index}. ${step}`).join('\n')}
Conversation:
${recent}

Sentence to check: ${sentence}

Rules:
- It may come from speech recognition: ignore capitalization and punctuation.
- ok is true when a native speaker would find it natural enough here. Then corrected is the sentence itself and noteKo is "".
- Otherwise corrected is the closest natural ${language} sentence, keeping the learner's meaning and level.
- noteKo is one short Korean sentence saying what changed and why.
- doneSteps lists the numbers of the mission steps the learner has completed anywhere in the conversation.
`.trim();
}

export interface TurnCheck {
  coach: TurnCoach;
  doneSteps: string[];
}

export function normalizeTurnCheck(
  payload: { ok?: unknown; corrected?: unknown; noteKo?: unknown; doneSteps?: unknown },
  sentence: string,
  missionSteps: string[],
): TurnCheck {
  const corrected = typeof payload.corrected === 'string' && payload.corrected.trim() ? payload.corrected.trim() : sentence;
  const same = (text: string) => text.toLowerCase().replace(/[\s.,!?'"’‘“”。、！？]/g, '');
  const ok = payload.ok === true || same(corrected) === same(sentence);
  const steps = Array.isArray(payload.doneSteps) ? payload.doneSteps : [];
  return {
    coach: { ok, corrected: ok ? sentence : corrected, noteKo: ok || typeof payload.noteKo !== 'string' ? '' : payload.noteKo.trim() },
    doneSteps: missionSteps.filter((_, index) => steps.some((step) => Number(step) === index)),
  };
}

export const buildTranslationPrompt = (text: string, language: string) =>
  `Translate this ${language} line from a conversation into natural spoken Korean. Return only the translation.\n\n${text}`;

export function buildAnalysisPrompt(
  scenario: Scenario,
  session: Session,
  sentence: string,
  language = 'English',
): string {
  const resolved = resolveScenarioDetails(scenario, session);
  return `
You are a ${language} speaking coach for a Korean learner of ${language}.
The learner sentence is written in ${language}.
Analyze one learner sentence in context and return strict JSON with this shape:
{
  "overview": "",
  "strengths": ["", ""],
  "grammar": ["", ""],
  "naturalness": ["", ""],
  "revision": "",
  "koreanSummary": "",
  "vocabulary": [
    {
      "phrase": "",
      "reading": "hiragana for Japanese, otherwise empty",
      "meaningKo": "",
      "example": ""
    }
  ]
}

Scenario: ${resolved.title}
Scenario context: ${resolved.description}
Focus skill: ${session.focusSkill}
Learner sentence: ${sentence}

Rules:
- Keep the tone constructive and specific.
- If grammar is solid, say so plainly.
- Revision should be one polished ${language} sentence.
- overview, strengths, grammar, naturalness and koreanSummary must be written in Korean.
- Vocabulary phrases must be in ${language}, with up to 3 useful chunks from the improved sentence or scenario.
`.trim();
}

export function buildRecapPrompt(scenario: Scenario, session: Session, language = 'English'): string {
  const resolved = resolveScenarioDetails(scenario, session);
  const transcript = session.messages
    .map((message) => `${message.role.toUpperCase()}: ${message.text}`)
    .join('\n');
  return `
You are summarizing a ${language} speaking practice session for a Korean learner.
Return strict JSON with this shape:
{
  "summary": "",
  "wins": ["", ""],
  "nextFocus": ["", ""],
  "homework": ["", ""],
  "notableVocabulary": [
    {
      "phrase": "",
      "reading": "hiragana for Japanese, otherwise empty",
      "meaningKo": "",
      "example": ""
    }
  ]
}

Scenario: ${resolved.title}
Focus skill: ${session.focusSkill}
Mission steps: ${resolved.missionSteps.join(' | ')}
Transcript:
${transcript}

Rules:
- Write summary, wins, nextFocus and homework in Korean. notableVocabulary phrases and examples stay in ${language}.
- Summary should be short and concrete.
- Wins should point to what the learner did well.
- Next focus should identify specific improvement targets.
- Homework should be practical speaking drills.
`.trim();
}

export function buildChallengeReviewPrompt(
  scenario: Scenario,
  session: Session,
  targetTurns: number,
  language = 'English',
): string {
  const resolved = resolveScenarioDetails(scenario, session);
  const transcript = session.messages
    .map((message) => `${message.role.toUpperCase()}: ${message.text}`)
    .join('\n');
  return `
You are grading a completed ${language} speaking challenge for a Korean learner.
Return strict JSON with this shape:
{
  "score100": 0,
  "grade": "S",
  "medal": "",
  "conversationLevel": "",
  "levelSummary": "",
  "subscores": {
    "taskCompletion": 0,
    "interaction": 0,
    "fluency": 0,
    "accuracy": 0,
    "vocabulary": 0,
    "naturalness": 0
  },
  "summary": "",
  "verdict": "",
  "strengths": ["", ""],
  "improvements": ["", ""],
  "rewards": ["", ""],
  "nextMission": ""
}

Scenario: ${resolved.title}
Scenario context: ${resolved.description}
Focus skill: ${session.focusSkill}
Target turns: ${targetTurns}
Mission steps: ${resolved.missionSteps.join(' | ')}
Key expressions: ${resolved.keyExpressions.join(' | ')}
Transcript:
${transcript}

Rules:
- Evaluate the learner strictly against realistic spoken ${language} performance, not effort.
- Reaching ${targetTurns} turns alone must not earn a high score.
- score100 must be an integer from 0 to 100.
- grade must match this strict scale exactly: S = 97-100, A = 89-96, B = 78-88, C = 66-77, D = 0-65.
- medal should be exactly one of 다이아, 플래티넘, 골드, 실버, 브론즈.
- conversationLevel must be exactly one of:
  Lv.10 정교한 실전형
  Lv.9 상급 실전형
  Lv.8 설득·설명형
  Lv.7 안정적 대화형
  Lv.6 독립 대화형
  Lv.5 확장 응답형
  Lv.4 기초 실전형
  Lv.3 문장 연결 시작형
  Lv.2 기본 응답형
  Lv.1 생존 단답형
- levelSummary, summary, verdict, strengths, improvements, rewards, nextMission must all be in Korean.
- Give six subscores from 0 to 100 for taskCompletion, interaction, fluency, accuracy, vocabulary, naturalness.
- score100 must not be higher than the weighted average of the six subscores.
- Use this weighting mindset:
  taskCompletion 24, interaction 20, fluency 18, accuracy 18, vocabulary 10, naturalness 10.
- Scoring discipline:
  90+ only if the transcript shows sustained, detailed, natural multi-turn conversation with low error density and clear initiative.
  80-89 only if the learner can hold an independent conversation but still shows noticeable awkwardness or language limits.
  70-79 for functional conversation that works, but stays simple, repetitive, or only moderately natural.
  60-69 for basic back-and-forth with short answers, weak expansion, or uneven control.
  0-59 for fragmented, memorized, repetitive, or poorly completed performance.
- If the learner rarely asks follow-up questions, rarely adds reasons/examples, repeats the same wording, or gives very short replies, lower the score materially.
- strengths and improvements should each have 2-3 concrete points.
- rewards should sound game-like, short, and in Korean.
- nextMission should be one actionable Korean sentence for the next run.
`.trim();
}

export function normalizeSuggestionBundle(payload: Partial<SuggestionBundle>): SuggestionBundle {
  const suggestions = (Array.isArray(payload.suggestions) ? payload.suggestions : []).filter(Boolean).slice(0, 3);
  if (!suggestions.length) throw new Error('AI가 추천을 만들지 못했어요. 다시 시도해 주세요.');
  return { suggestions, coachTip: payload.coachTip?.trim() ?? '', focusPoint: payload.focusPoint?.trim() ?? '' };
}

export function normalizeAnalysisEntry(
  payload: Partial<AnalysisEntry>,
  fallbackSentence: string,
  fallbackScenarioTitle: string,
  sessionId: string,
): Omit<AnalysisEntry, 'id' | 'createdAt'> {
  return {
    sessionId,
    sentence: payload.sentence?.trim() || fallbackSentence,
    scenarioTitle: payload.scenarioTitle?.trim() || fallbackScenarioTitle,
    overview:
      payload.overview?.trim() ||
      '핵심 메시지는 전달됐지만 조금 더 자연스럽게 다듬을 수 있습니다.',
    strengths: (payload.strengths ?? []).filter(Boolean).slice(0, 3),
    grammar: (payload.grammar ?? []).filter(Boolean).slice(0, 3),
    naturalness: (payload.naturalness ?? []).filter(Boolean).slice(0, 3),
    revision: payload.revision?.trim() || fallbackSentence,
    koreanSummary:
      payload.koreanSummary?.trim() ||
      '의도는 잘 전달됐고, 더 자연스러운 표현 선택이 핵심 포인트입니다.',
    vocabulary: normalizeVocabularyList(payload.vocabulary ?? []),
  };
}

export function normalizeSummary(payload: Partial<SessionSummary>): SessionSummary {
  const list = (items?: string[]) => (Array.isArray(items) ? items : []).filter(Boolean).slice(0, 4);
  if (!payload.summary?.trim()) throw new Error('AI가 요약을 만들지 못했어요. 다시 시도해 주세요.');
  return {
    summary: payload.summary.trim(),
    wins: list(payload.wins),
    nextFocus: list(payload.nextFocus),
    homework: list(payload.homework),
    notableVocabulary: normalizeVocabularyList(payload.notableVocabulary ?? []),
  };
}

export function normalizeChallengeReview(
  payload: Partial<ChallengeReview>,
  fallback: ChallengeReview,
): ChallengeReview {
  const subscores = normalizeSubscores(payload.subscores, fallback.subscores);
  const rawScore = typeof payload.score100 === 'number' ? payload.score100 : fallback.score100;
  const weightedScore = deriveChallengeScoreFromSubscores(subscores);
  const score100 = clampScore(payload.subscores ? Math.min(rawScore, weightedScore) : rawScore);
  const grade = deriveChallengeGrade(score100);
  const strengths = (payload.strengths ?? []).filter(Boolean).slice(0, 3);
  const improvements = (payload.improvements ?? []).filter(Boolean).slice(0, 3);
  const rewards = (payload.rewards ?? []).filter(Boolean).slice(0, 4);
  const level = deriveChallengeLevel(score100);
  return {
    score100,
    grade,
    medal: deriveChallengeMedal(score100),
    conversationLevel: level.label,
    levelSummary: payload.levelSummary?.trim() || fallback.levelSummary || level.summary,
    subscores,
    summary: payload.summary?.trim() || fallback.summary,
    verdict: payload.verdict?.trim() || fallback.verdict,
    strengths: strengths.length ? strengths : fallback.strengths,
    improvements: improvements.length ? improvements : fallback.improvements,
    rewards: rewards.length ? rewards : fallback.rewards,
    nextMission: payload.nextMission?.trim() || fallback.nextMission,
  };
}

export function normalizeVocabularyList(cards: VocabularyCard[]): VocabularyCard[] {
  return cards
    .map((card) => ({
      phrase: card.phrase?.trim() ?? '',
      meaningKo: card.meaningKo?.trim() ?? '',
      example: card.example?.trim() ?? '',
      ...(card.reading?.trim() ? { reading: card.reading.trim() } : {}),
    }))
    .filter((card) => card.phrase && card.meaningKo)
    .slice(0, 8);
}

export function lastUserMessage(messages: Message[]): Message | undefined {
  return [...messages].reverse().find((message) => message.role === 'user');
}
