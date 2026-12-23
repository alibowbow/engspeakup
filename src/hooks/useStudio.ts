import { useEffect, useMemo, useRef, useState } from 'react';
import { languageConfig } from '../data/languages';
import { scenarios, spotlightScenarioIds } from '../data/scenarios';
import { askJson, createAiClient, explainAiError } from '../lib/ai';
import { challengeSnapshot, offlineChallengeReview } from '../lib/challenge';
import {
  buildAnalysisPrompt, buildChallengeReviewPrompt, buildConversationSystemPrompt, buildRecapPrompt, buildSuggestionPrompt,
  buildTranslationPrompt, buildTurnCoachPrompt, normalizeAnalysisEntry, normalizeChallengeReview, normalizeSuggestionBundle,
  normalizeSummary, normalizeTurnCheck, resolveScenarioDetails,
} from '../lib/coaching';
import { hostOpenFile, hostSaveFile, hostState, inHost, watchHost } from '../lib/host';
import { mergeCards, nextSchedule, type Recall } from '../lib/srs';
import { dayKey, minutesByDay, streakDays } from '../lib/stats';
import {
  clearWorkspace, createExportBundle, defaultSettings, loadActiveSessionId, loadAnalyses, loadSessions, loadSettings, loadVocabulary,
  parseImport, saveActiveSessionId, saveAnalyses, saveSessions, saveSettings, saveVocabulary,
} from '../lib/storage';
import { hush, speak } from '../lib/voice';
import type {
  AnalysisEntry, ChallengeReview, LearnLanguage, Message, PracticeView, RoleplayMode, Session, SessionSummary, Settings, SuggestionBundle, VocabularyCard,
} from '../types';

export type Busy = 'chat' | 'suggestions' | 'analysis' | 'recap' | 'challenge' | null;
export type ToolTab = 'guide' | 'suggestions' | 'analysis' | 'challenge' | 'recap';
export type Tone = 'info' | 'success' | 'error';
export interface Notice { text: string; tone: Tone; id: number }

/** A sentence opened for reading aloud after the voice. */
export interface ShadowLine { text: string; reading?: string; meaningKo?: string; language: LearnLanguage }

/** Choices for the conversation: the next one's while none is open, the open one's after. */
export interface Setup {
  scenarioId: string;
  focusSkill: string;
  roleplayMode: RoleplayMode;
  challengeTargetTurns: number;
  notes: string;
  customScenario: string;
}

const newSetup = (scenarioId: string): Setup => ({ scenarioId, focusSkill: 'Fluency', roleplayMode: 'normal', challengeTargetTurns: 8, notes: '', customScenario: '' });
const uid = (prefix: string) => `${prefix}-${crypto.randomUUID?.() ?? Math.random().toString(36).slice(2)}`;
const byRecent = (items: Session[]) => [...items].sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
const message = (role: Message['role'], text: string): Message => ({ id: uid('msg'), role, text, createdAt: new Date().toISOString() });

export const scenarioById = (id: string) => scenarios.find((item) => item.id === id) ?? scenarios[0];
export const sessionLanguage = (session: Session): LearnLanguage => session.language ?? 'en';
const HISTORY = 14;

export function useStudio() {
  const [view, setView] = useState<PracticeView>('home');
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [sessions, setSessions] = useState<Session[]>(() => byRecent(loadSessions()));
  const [analyses, setAnalyses] = useState<AnalysisEntry[]>(loadAnalyses);
  const [cards, setCards] = useState<VocabularyCard[]>(loadVocabulary);
  const [activeId, setActiveId] = useState(loadActiveSessionId);
  const [setup, setSetup] = useState<Setup>(() => newSetup(spotlightScenarioIds[0]));
  const [composer, setComposer] = useState('');
  const [busy, setBusy] = useState<Busy>(null);
  const [streaming, setStreaming] = useState('');
  /** Learner turns being checked right now. */
  const [checking, setChecking] = useState<ReadonlySet<string>>(new Set());
  const [bundle, setBundle] = useState<SuggestionBundle | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisEntry | null>(null);
  const [toolTab, setToolTab] = useState<ToolTab | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [shadow, setShadow] = useState<ShadowLine | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [host, setHost] = useState(hostState);

  // Answers arrive after later edits, so async work reads and writes the newest sessions through this ref.
  const latest = useRef(sessions);
  const running = useRef(false);

  const ai = useMemo(() => createAiClient(settings, host), [settings.apiKey, settings.model, host.ready]);
  const language = settings.targetLanguage;
  const languageLabel = languageConfig(language).promptLabel;
  const active = sessions.find((item) => item.id === activeId) ?? null;
  const base = scenarioById(active?.scenarioId ?? setup.scenarioId);
  const scenario = active ? resolveScenarioDetails(base, active) : base;
  const current: Setup = active
    ? { scenarioId: active.scenarioId, focusSkill: active.focusSkill, roleplayMode: active.roleplayMode, challengeTargetTurns: active.challengeTargetTurns ?? 8, notes: active.notes, customScenario: active.customScenario }
    : setup;

  useEffect(() => saveSettings(settings), [settings]);
  useEffect(() => saveSessions(sessions), [sessions]);
  useEffect(() => saveAnalyses(analyses), [analyses]);
  useEffect(() => saveVocabulary(cards), [cards]);
  useEffect(() => saveActiveSessionId(activeId), [activeId]);
  useEffect(() => (inHost ? watchHost(setHost) : undefined), []);
  useEffect(() => {
    // 들퍼레 puts in its own colors and theme.
    if (inHost) return;
    document.documentElement.dataset.theme = settings.themeMode;
    document.documentElement.style.colorScheme = settings.themeMode;
  }, [settings.themeMode]);
  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(null), notice.tone === 'error' ? 5000 : 2200);
    return () => window.clearTimeout(timer);
  }, [notice]);
  useEffect(() => hush, []);

  const notify = (text: string, tone: Tone = 'info') => setNotice({ text, tone, id: Date.now() });
  const fail = (error: unknown) => notify(explainAiError(error), 'error');

  const commit = (next: Session[]) => {
    latest.current = byRecent(next);
    setSessions(latest.current);
  };
  /** Changes one session as it is now; touch moves it to the top of the history. */
  const change = (id: string, edit: (session: Session) => Session, touch = true): Session | undefined => {
    commit(latest.current.map((item) => (item.id === id ? { ...edit(item), updatedAt: touch ? new Date().toISOString() : item.updatedAt } : item)));
    return latest.current.find((item) => item.id === id);
  };

  const updateSettings = (patch: Partial<Settings>) => setSettings((now) => ({ ...now, ...patch }));
  const updateSetup = (patch: Partial<Setup>) => {
    setSetup((now) => ({ ...now, ...patch }));
    if (active) change(active.id, (session) => ({ ...session, ...patch, scenarioId: session.scenarioId }), false);
  };

  /** Without an AI the settings open, where one is connected; in 들퍼레 its own model menu does that. */
  const needAi = () => {
    if (inHost) notify('아래 모델 이름을 눌러 AI를 연결해 주세요.', 'error');
    else {
      setShowSettings(true);
      notify('대화하려면 Gemini API 키를 먼저 연결해 주세요.', 'info');
    }
  };

  /** Puts the open conversation away; it stays in the history. */
  const leaveSession = () => {
    hush();
    setActiveId('');
    setComposer('');
    setBundle(null);
    setAnalysis(null);
    setToolTab(null);
  };

  /** Leaving a conversation while its answer is on the way would drop the answer. */
  const answering = () => {
    if (running.current) notify('답을 받는 중이에요. 잠시 뒤에 다시 눌러 주세요.');
    return running.current;
  };

  const chooseScenario = (id: string) => {
    if (answering()) return;
    leaveSession();
    setSetup(newSetup(id));
  };

  const setLanguage = (code: LearnLanguage) => {
    if (code === language || answering()) return;
    // A conversation stays in the language it was held in.
    if (active) {
      setSetup({ ...current });
      leaveSession();
    }
    updateSettings({ targetLanguage: code });
  };

  const openSession = (session: Session) => {
    if (answering()) return;
    leaveSession();
    updateSettings({ targetLanguage: sessionLanguage(session) });
    setActiveId(session.id);
    setView('practice');
  };

  /** One AI job at a time; returns undefined when it failed (the learner was told). */
  const work = async <T,>(kind: Exclude<Busy, null>, job: () => Promise<T>): Promise<T | undefined> => {
    if (running.current) return undefined;
    running.current = true;
    setBusy(kind);
    try {
      return await job();
    } catch (error) {
      fail(error);
      return undefined;
    } finally {
      running.current = false;
      setBusy(null);
      setStreaming('');
    }
  };

  const say = async (text: string, spoken = language) => {
    const problem = await speak(text, spoken, settings);
    if (problem) notify(problem, 'error');
  };

  const grade = async (session: Session) => {
    if (!ai) return;
    setBusy('challenge');
    setToolTab('challenge');
    const resolved = resolveScenarioDetails(scenarioById(session.scenarioId), session);
    const rough = offlineChallengeReview(resolved, session, analyses);
    let review: ChallengeReview = rough;
    try {
      review = normalizeChallengeReview(await askJson<Partial<ChallengeReview>>(ai, buildChallengeReviewPrompt(resolved, session, session.challengeTargetTurns ?? 8, languageLabel), 2000), rough);
    } catch (error) {
      fail(error);
    }
    change(session.id, (now) => ({ ...now, challengeReview: review }));
  };

  /** The partner's next line: the opening when nothing was said yet, else the answer to the newest turn. */
  const answer = async (sessionId: string): Promise<string | undefined> => {
    if (!ai) {
      needAi();
      return undefined;
    }
    return work('chat', async () => {
      const session = latest.current.find((item) => item.id === sessionId);
      if (!session) return undefined;
      const last = session.messages.at(-1);
      const opening = `Begin the roleplay now in ${languageLabel}. In character, open the scene in one or two short sentences and end with one easy question.`;
      const reply = await ai.ask({
        system: buildConversationSystemPrompt(scenarioById(session.scenarioId), session, settings),
        history: session.messages.slice(0, -1).slice(-HISTORY),
        prompt: last ? last.text : opening,
      }, setStreaming);
      if (!reply) throw new Error('AI가 빈 답을 보냈어요. 다시 시도해 주세요.');
      const next = change(sessionId, (now) => ({ ...now, messages: [...now.messages, message('assistant', reply)] }));
      if (next?.challengeMode && !next.challengeReview && challengeSnapshot(next, scenarioById(next.scenarioId)).completed) await grade(next);
      return reply;
    });
  };

  /** Corrects one learner turn and ticks off finished mission steps, beside the conversation. */
  const checkTurn = async (sessionId: string, turn: Message) => {
    const session = latest.current.find((item) => item.id === sessionId);
    if (!ai || !session) return;
    setChecking((now) => new Set(now).add(turn.id));
    try {
      const resolved = resolveScenarioDetails(scenarioById(session.scenarioId), session);
      const check = normalizeTurnCheck(await askJson(ai, buildTurnCoachPrompt(resolved, session, turn.text, languageLabel), 500), turn.text, resolved.missionSteps);
      change(sessionId, (now) => ({
        ...now,
        completedMissionSteps: resolved.missionSteps.filter((step) => now.completedMissionSteps.includes(step) || check.doneSteps.includes(step)),
        messages: now.messages.map((item) => (item.id === turn.id ? { ...item, coach: check.coach } : item)),
      }), false);
    } catch {
      // The conversation goes on; the bubble keeps its 교정 button to try again.
    } finally {
      setChecking((now) => {
        const next = new Set(now);
        next.delete(turn.id);
        return next;
      });
    }
  };

  const createSession = (challenge: boolean): Session | null => {
    if (base.isCustom && !current.customScenario.trim()) {
      setView('practice');
      setToolTab('guide');
      notify('어떤 상황을 연습할지 먼저 적어 주세요.', 'info');
      return null;
    }
    const now = new Date().toISOString();
    const { scenarioId, ...choices } = current;
    const session: Session = {
      ...choices, id: uid('session'), scenarioId, scenarioTitle: base.title, language, startedAt: now, updatedAt: now,
      messages: [], challengeMode: challenge, challengeReview: null, completedMissionSteps: [], summary: null,
    };
    leaveSession();
    commit([session, ...latest.current]);
    setActiveId(session.id);
    return session;
  };

  /**
   * Starts a conversation; the partner speaks first. Resolves with the opening
   * line, which quiet leaves to the caller to read aloud (a voice conversation).
   */
  const startSession = async ({ challenge = false, quiet = false } = {}): Promise<string | undefined> => {
    if (running.current) return undefined;
    if (!ai) {
      needAi();
      return undefined;
    }
    const session = createSession(challenge);
    if (!session) return undefined;
    setView('practice');
    const line = await answer(session.id);
    // Nothing was said yet, so a failed opening leaves no empty conversation behind.
    if (!line && !latest.current.find((item) => item.id === session.id)?.messages.length) {
      commit(latest.current.filter((item) => item.id !== session.id));
      setActiveId('');
      setSetup(current);
    }
    if (line && !quiet && settings.autoSpeakAi) void say(line);
    return line;
  };

  /** Sends a learner turn and resolves with the partner's answer. */
  const send = async (raw = composer, { quiet = false } = {}): Promise<string | undefined> => {
    const text = raw.trim();
    if (!text || running.current) return undefined;
    if (!ai) {
      needAi();
      return undefined;
    }
    const session = active ?? createSession(false);
    if (!session) return undefined;
    const turn = message('user', text);
    change(session.id, (now) => ({ ...now, messages: [...now.messages, turn] }));
    setComposer('');
    setBundle(null);
    if (settings.autoCoach) void checkTurn(session.id, turn);
    const reply = await answer(session.id);
    if (reply && !quiet && settings.autoSpeakAi) void say(reply);
    return reply;
  };

  const suggest = async () => {
    if (!ai) return needAi();
    if (!active) return undefined;
    setToolTab('suggestions');
    await work('suggestions', async () => setBundle(normalizeSuggestionBundle(await askJson(ai, buildSuggestionPrompt(base, active, languageLabel), 700))));
    return undefined;
  };

  /** The full explanation of one learner turn, in the side panel. */
  const analyze = async (turn: Message) => {
    if (!active) return;
    setToolTab('analysis');
    const known = analyses.find((entry) => entry.sessionId === active.id && entry.sentence === turn.text);
    setAnalysis(known ?? null);
    if (known) return;
    if (!ai) return needAi();
    await work('analysis', async () => {
      const payload = await askJson<Partial<AnalysisEntry>>(ai, buildAnalysisPrompt(base, active, turn.text, languageLabel));
      const entry: AnalysisEntry = { id: uid('analysis'), createdAt: new Date().toISOString(), ...normalizeAnalysisEntry(payload, turn.text, active.scenarioTitle, active.id) };
      setAnalyses((now) => [entry, ...now]);
      setAnalysis(entry);
    });
  };

  const recap = async () => {
    if (!active) return;
    setToolTab('recap');
    if (!ai) return needAi();
    await work('recap', async () => {
      const summary = normalizeSummary(await askJson<Partial<SessionSummary>>(ai, buildRecapPrompt(base, active, languageLabel)));
      change(active.id, (now) => ({ ...now, summary }));
    });
  };

  const translate = async (line: Message) => {
    if (!active) return;
    if (!ai) return needAi();
    const sessionId = active.id;
    try {
      const translationKo = await ai.ask({ system: 'You translate for a Korean learner.', prompt: buildTranslationPrompt(line.text, languageLabel), temperature: 0.2 });
      change(sessionId, (now) => ({ ...now, messages: now.messages.map((item) => (item.id === line.id ? { ...item, translationKo } : item)) }), false);
    } catch (error) {
      fail(error);
    }
  };

  const toggleFavorite = (line: Message) => {
    if (active) change(active.id, (now) => ({ ...now, messages: now.messages.map((item) => (item.id === line.id ? { ...item, favorite: !item.favorite } : item)) }), false);
  };

  const addCards = (incoming: VocabularyCard[]) => {
    setCards((now) => mergeCards(now, incoming.map((card) => ({ language, ...card }))));
    notify(incoming.length > 1 ? `복습 카드 ${incoming.length}장을 담았어요.` : '복습 카드에 담았어요.', 'success');
  };
  const removeCard = (card: VocabularyCard) => setCards((now) => now.filter((item) => item !== card));
  const rateCard = (card: VocabularyCard, recall: Recall) =>
    setCards((now) => now.map((item) => (item.phrase === card.phrase ? { ...item, schedule: nextSchedule(item, recall) } : item)));

  const exportData = async () => {
    const name = `speakup-${dayKey(new Date())}.json`;
    const text = JSON.stringify(createExportBundle(settings, sessions, analyses, cards), null, 2);
    if (inHost) {
      const problem = await hostSaveFile(name, text);
      if (problem) notify(problem, 'error');
      return;
    }
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    URL.revokeObjectURL(url);
  };

  /** Adds an exported file to what is here; nothing already here is lost. */
  const importText = (text: string) => {
    try {
      const imported = parseImport(text);
      const known = new Set(latest.current.map((item) => item.id));
      const fresh = imported.sessions.filter((item) => !known.has(item.id));
      commit([...latest.current, ...fresh]);
      setAnalyses((now) => [...now, ...imported.analyses.filter((entry) => !now.some((item) => item.id === entry.id))]);
      setCards((now) => mergeCards(imported.vocabulary, now));
      setShowSettings(false);
      setView('home');
      notify(`대화 ${fresh.length}개와 복습 카드 ${imported.vocabulary.length}장을 불러왔어요.`, 'success');
    } catch (error) {
      notify(error instanceof Error && /[가-힣]/.test(error.message) ? error.message : 'SpeakUp에서 내보낸 파일이 아니에요.', 'error');
    }
  };
  const importFromHost = async () => {
    try {
      const text = await hostOpenFile();
      if (text !== null) importText(text);
    } catch (error) {
      fail(error);
    }
  };

  const reset = () => {
    if (!window.confirm('이 기기에 저장된 대화, 교정, 복습 카드를 모두 지울까요? 되돌릴 수 없어요.')) return;
    clearWorkspace();
    leaveSession();
    commit([]);
    setAnalyses([]);
    setCards([]);
    setSetup(newSetup(spotlightScenarioIds[0]));
    setSettings(defaultSettings);
    setShowSettings(false);
    setView('home');
    notify('모두 지웠어요.', 'success');
  };

  const days = useMemo(() => minutesByDay(sessions), [sessions]);

  return {
    view, setView, settings, updateSettings, sessions, analyses, cards, active, scenario, setup: current, updateSetup, composer, setComposer,
    busy, streaming, checking, bundle, analysis, toolTab, setToolTab, notice, setNotice, notify, shadow, setShadow, showSettings, setShowSettings,
    host, hasAi: Boolean(ai), language, setLanguage, chooseScenario, openSession, leaveSession, startSession, send, retry: () => active && void answer(active.id),
    checkTurn: (turn: Message) => active && void checkTurn(active.id, turn), suggest, analyze, recap, translate, toggleFavorite,
    regrade: () => active && void work('challenge', () => grade(active)), say, addCards, removeCard, rateCard, exportData, importText, importFromHost, reset,
    days, streak: streakDays(days), todayMinutes: days.get(dayKey(new Date())) ?? 0,
  };
}

export type Studio = ReturnType<typeof useStudio>;
