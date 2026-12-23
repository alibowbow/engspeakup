export type Role = 'user' | 'assistant';

export type Difficulty = 'Starter' | 'Builder' | 'Momentum' | 'Mastery';

export type CoachMode = 'gentle' | 'balanced' | 'push';

export type PracticeView = 'home' | 'practice' | 'library' | 'review' | 'analytics';

export type RoleplayMode = 'normal' | 'reverse';

export type ThemeMode = 'dark' | 'light';

export type LearnLanguage = 'en' | 'ja';

/** Where a review card stands in spaced repetition. */
export interface CardSchedule {
  /** ISO time from which the card is shown again. */
  due: string;
  intervalDays: number;
  ease: number;
  reps: number;
}

export interface VocabularyCard {
  phrase: string;
  meaningKo: string;
  example: string;
  /** Hiragana reading for Japanese. */
  reading?: string;
  language?: LearnLanguage;
  /** What the learner first wrote, when the card is a corrected sentence. */
  original?: string;
  schedule?: CardSchedule;
}

export interface JapanesePhrase {
  text: string;
  /** Hiragana reading, spaced for learners. */
  reading: string;
  meaningKo: string;
}

export interface JapaneseKit {
  phrases: JapanesePhrase[];
  vocabulary: JapanesePhrase[];
}

export interface Scenario {
  id: string;
  title: string;
  category: string;
  subtitle: string;
  description: string;
  difficulty: Difficulty;
  userRole: string;
  aiRole: string;
  goals: string[];
  keyExpressions: string[];
  missionSteps: string[];
  warmups: string[];
  vocabulary: VocabularyCard[];
  challenge: string;
  tags: string[];
  systemTone: string;
  isCustom?: boolean;
}

/** Short feedback on one learner turn, shown under the bubble. */
export interface TurnCoach {
  /** The sentence was already natural. */
  ok: boolean;
  corrected: string;
  noteKo: string;
}

export interface Message {
  id: string;
  role: Role;
  text: string;
  createdAt: string;
  favorite?: boolean;
  coach?: TurnCoach;
  translationKo?: string;
}

export interface SessionSummary {
  summary: string;
  wins: string[];
  nextFocus: string[];
  homework: string[];
  notableVocabulary: VocabularyCard[];
}

export interface ChallengeReview {
  score100: number;
  grade: 'S' | 'A' | 'B' | 'C' | 'D';
  medal: string;
  conversationLevel: string;
  levelSummary: string;
  subscores: {
    taskCompletion: number;
    interaction: number;
    fluency: number;
    accuracy: number;
    vocabulary: number;
    naturalness: number;
  };
  summary: string;
  verdict: string;
  strengths: string[];
  improvements: string[];
  rewards: string[];
  nextMission: string;
}

export interface Session {
  id: string;
  scenarioId: string;
  scenarioTitle: string;
  /** Missing on sessions saved before Japanese was added: English. */
  language?: LearnLanguage;
  startedAt: string;
  updatedAt: string;
  messages: Message[];
  focusSkill: string;
  customScenario: string;
  roleplayMode: RoleplayMode;
  challengeMode?: boolean;
  challengeTargetTurns?: number;
  challengeReview?: ChallengeReview | null;
  notes: string;
  completedMissionSteps: string[];
  summary: SessionSummary | null;
}

export interface AnalysisEntry {
  id: string;
  sessionId: string;
  sentence: string;
  scenarioTitle: string;
  createdAt: string;
  overview: string;
  strengths: string[];
  grammar: string[];
  naturalness: string[];
  revision: string;
  koreanSummary: string;
  vocabulary: VocabularyCard[];
}

export interface SuggestionBundle {
  suggestions: string[];
  coachTip: string;
  focusPoint: string;
}

export interface Settings {
  apiKey: string;
  model: string;
  saveApiKey: boolean;
  themeMode: ThemeMode;
  targetLanguage: LearnLanguage;
  userName: string;
  coachMode: CoachMode;
  voiceName: string;
  speechRate: number;
  autoSpeakAi: boolean;
  /** Correct every learner turn right after it is sent. */
  autoCoach: boolean;
  dailyMinutesGoal: number;
}

export interface ExportBundle {
  settings: Omit<Settings, 'apiKey'>;
  sessions: Session[];
  analyses: AnalysisEntry[];
  vocabulary: VocabularyCard[];
}
