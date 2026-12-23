export type Role = 'user' | 'assistant';

export type Difficulty = 'Starter' | 'Builder' | 'Momentum' | 'Mastery';

export type CoachMode = 'gentle' | 'balanced' | 'push';

export type PracticeView = 'practice' | 'library' | 'review' | 'analytics';

export type RoleplayMode = 'normal' | 'reverse';

export type ThemeMode = 'dark' | 'light';

export type LearnLanguage = 'en' | 'ja';

export interface VocabularyCard {
  phrase: string;
  meaningKo: string;
  example: string;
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

export interface Message {
  id: string;
  role: Role;
  text: string;
  createdAt: string;
  favorite?: boolean;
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
  dailyMinutesGoal: number;
}

export interface ExportBundle {
  settings: Omit<Settings, 'apiKey'>;
  sessions: Session[];
  analyses: AnalysisEntry[];
  vocabulary: VocabularyCard[];
}
