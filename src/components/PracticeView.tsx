import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { categoryMeta, difficultyMeta } from '../data/categories';
import { scenarioKit } from '../data/kits';
import { languageConfig } from '../data/languages';
import { challengeSnapshot } from '../lib/challenge';
import { inHost, openHostModelMenu } from '../lib/host';
import { canListen, listen } from '../lib/voice';
import type { Studio } from '../hooks/useStudio';
import type { VoiceChat } from '../hooks/useVoiceChat';
import type { Message } from '../types';
import { ToolsPanel } from './ToolsPanel';
import { Icon, Line } from './ui';

function Bubble({ line, studio }: { line: Message; studio: Studio }) {
  const [translating, setTranslating] = useState(false);
  const mine = line.role === 'user';
  const checking = studio.checking.has(line.id);
  const { coach } = line;
  const translate = async () => {
    setTranslating(true);
    await studio.translate(line);
    setTranslating(false);
  };
  return (
    <article className={`msg ${mine ? 'user' : 'ai'}`}>
      <div className="bubble" lang={studio.language}>{line.text}</div>
      {line.translationKo ? <div className="msg-ko">{line.translationKo}</div> : null}
      <div className="msg-actions">
        {!mine ? (
          <>
            <button type="button" onClick={() => void studio.say(line.text)}><Icon name="speaker" />듣기</button>
            {!line.translationKo ? <button type="button" onClick={() => void translate()} disabled={translating}><Icon name="translate" />{translating ? '번역 중' : '번역'}</button> : null}
          </>
        ) : null}
        <button type="button" onClick={() => studio.setShadow({ text: line.text, language: studio.language })}><Icon name="mic" />따라 하기</button>
        <button type="button" onClick={() => studio.toggleFavorite(line)} aria-pressed={Boolean(line.favorite)}><Icon name={line.favorite ? 'bookmarkFilled' : 'bookmark'} />{line.favorite ? '저장됨' : '저장'}</button>
        {mine && !coach && !checking ? <button type="button" onClick={() => studio.checkTurn(line)}><Icon name="check" />교정</button> : null}
      </div>
      {checking ? <div className="coach-note muted">문장을 살펴보는 중…</div> : null}
      {coach?.ok ? (
        <div className="coach-note good"><Icon name="check" /> 자연스러운 문장이에요</div>
      ) : coach ? (
        <div className="coach-note">
          <b lang={studio.language}>{coach.corrected}</b>
          {coach.noteKo ? <span>{coach.noteKo}</span> : null}
          <div className="coach-note-actions">
            <button type="button" onClick={() => studio.setShadow({ text: coach.corrected, language: studio.language })}>따라 말하기</button>
            <button type="button" onClick={() => studio.addCards([{ phrase: coach.corrected, meaningKo: coach.noteKo, example: '', original: line.text }])}>복습에 담기</button>
            <button type="button" onClick={() => void studio.analyze(line)}>자세히</button>
          </div>
        </div>
      ) : null}
    </article>
  );
}

function VoiceBar({ voice, language }: { voice: VoiceChat; language: string }) {
  const label = { off: '', thinking: '답을 생각하고 있어요', speaking: '말하는 중이에요', opening: '마이크를 켜고 있어요', listening: '듣고 있어요. 편하게 말해 보세요', paused: voice.problem || '잠시 멈췄어요' }[voice.phase];
  const next = { off: '', thinking: '', speaking: '바로 말하기', opening: '', listening: '말 끝내기', paused: '이어서 말하기' }[voice.phase];
  return (
    <div className="voice" data-phase={voice.phase}>
      <div className="voice-orb" aria-hidden="true"><i /><i /><i /></div>
      <div className="voice-text" aria-live="polite">
        <strong>{label}</strong>
        {voice.partial ? <span lang={language}>{voice.partial}</span> : null}
      </div>
      <div className="voice-actions">
        {next ? <button type="button" className="btn btn-primary btn-sm" onClick={voice.next}>{next}</button> : null}
        <button type="button" className="btn btn-ghost btn-sm" onClick={voice.stop}>끝내기</button>
      </div>
    </div>
  );
}

function Composer({ studio, voice }: { studio: Studio; voice: VoiceChat }) {
  const [heard, setHeard] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const microphone = useRef<ReturnType<typeof listen> | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const { composer, setComposer, host, language } = studio;
  const waiting = studio.busy === 'chat' || studio.busy === 'challenge';

  useEffect(() => () => microphone.current?.cancel(), []);
  useEffect(() => {
    const box = field.current;
    if (!box) return;
    box.style.height = 'auto';
    box.style.height = `${Math.min(140, box.scrollHeight)}px`;
  }, [composer]);

  const dictate = () => {
    if (microphone.current) {
      microphone.current.finish();
      return;
    }
    const end = () => {
      microphone.current = null;
      setHeard(null);
    };
    setHeard('');
    setOpen(false);
    microphone.current = listen(language, {
      onReady: () => setOpen(true),
      onPartial: setHeard,
      onFinal: (text) => {
        end();
        setComposer((now) => (now.trim() ? `${now.trim()} ${text}` : text));
        field.current?.focus();
      },
      onError: (text) => {
        end();
        studio.notify(text, 'error');
      },
    });
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    void studio.send();
  };

  return (
    <form className="composer" onSubmit={(event) => { event.preventDefault(); void studio.send(); }}>
      <div className="composer-box">
        <textarea
          ref={field} rows={1} lang={language} value={heard !== null ? heard : composer} readOnly={heard !== null}
          onChange={(event) => setComposer(event.target.value)} onKeyDown={onKeyDown}
          placeholder={heard !== null ? (open ? '듣고 있어요…' : '마이크를 켜고 있어요…') : languageConfig(language).composerPlaceholder} aria-label="보낼 문장"
        />
        <button type="button" className={`mic-btn ${heard !== null ? 'live' : ''}`} onClick={dictate} disabled={!canListen()} aria-label={heard !== null ? '받아쓰기 끝내기' : '말로 입력하기'}><Icon name="mic" /></button>
        <button type="submit" className="send-btn" disabled={waiting || heard !== null || !composer.trim()} aria-label="보내기"><Icon name="send" /></button>
      </div>
      <div className="composer-foot">
        <button type="button" className="voice-start" onClick={() => void voice.start()} disabled={waiting || !canListen()}><Icon name="headphones" /> 음성으로 대화하기</button>
        {inHost ? (
          <button type="button" className="model-line" onClick={(event) => openHostModelMenu(event.currentTarget)}>
            <b>{host.model || 'AI 연결·선택'}</b>{host.level ? <span>{host.level}</span> : null}<Icon name="chevron" />
          </button>
        ) : null}
      </div>
    </form>
  );
}

function Welcome({ studio, voice }: { studio: Studio; voice: VoiceChat }) {
  const { scenario, setup, language } = studio;
  const kit = scenarioKit(scenario, language);
  const [mine, theirs] = setup.roleplayMode === 'normal' ? [scenario.userRole, scenario.aiRole] : [scenario.aiRole, scenario.userRole];
  return (
    <div className="welcome">
      <p className="welcome-roles">나는 <b>{mine}</b>, 상대는 <b>{theirs}</b></p>
      <p className="welcome-about">{scenario.description}</p>
      <div className="welcome-actions">
        <button type="button" className="btn btn-primary btn-lg" onClick={() => void voice.start()} disabled={!canListen()}><Icon name="headphones" /> 음성으로 시작</button>
        <button type="button" className="btn btn-soft btn-lg" onClick={() => void studio.startSession()}><Icon name="chat" /> 글로 시작</button>
        <button type="button" className="btn btn-ghost btn-lg" onClick={() => void studio.startSession({ challenge: true })}><Icon name="bolt" /> 챌린지 {setup.challengeTargetTurns}턴</button>
      </div>
      {!canListen() ? <p className="welcome-hint">이 브라우저는 음성 인식이 없어 글로만 대화할 수 있어요. Chrome이나 Edge에서는 음성으로도 할 수 있어요.</p> : null}
      {kit.phrases.length ? (
        <div className="welcome-kit">
          <h3>시작 전에 입에 붙여 볼 문장</h3>
          {kit.phrases.map((phrase) => (
            <button key={phrase.text} type="button" className="phrase" onClick={() => studio.setShadow({ ...phrase, language })}>
              <Line {...phrase} /><Icon name="mic" />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** Up to this width the tools lie over the conversation (styles.css, .tools). */
const PANEL_COVERS = '(max-width: 1020px)';

export function PracticeView({ studio, voice, onPick }: { studio: Studio; voice: VoiceChat; onPick: () => void }) {
  const { active, scenario, busy, streaming, toolTab } = studio;
  const feed = useRef<HTMLDivElement>(null);
  const category = categoryMeta(scenario.category);
  const difficulty = difficultyMeta(scenario.difficulty);
  const lines = active?.messages ?? [];
  const last = lines.at(-1);
  const challenge = active?.challengeMode ? challengeSnapshot(active, scenario) : null;
  const done = active?.completedMissionSteps.length ?? 0;
  const said = lines.filter((line) => line.role === 'user').length;

  useEffect(() => {
    feed.current?.scrollTo({ top: feed.current.scrollHeight });
  }, [lines.length, streaming, voice.phase, last?.coach]);

  /** Puts a picked sentence in the input, where it can be seen and sent: out of the voice bar, and out from under the panel. */
  const use = (text: string) => {
    if (voice.phase !== 'off') voice.stop();
    studio.setComposer(text);
    if (window.matchMedia(PANEL_COVERS).matches) studio.setToolTab(null);
  };

  return (
    <div className="practice" data-tools={Boolean(toolTab)}>
      <section className="chat-col">
        <header className="ctx-bar">
          <span className="ctx-emoji" style={{ background: category.soft }}>{category.emoji}</span>
          <div className="ctx-info">
            <h2>{scenario.title}</h2>
            <p>
              {active ? `미션 ${done}/${scenario.missionSteps.length}` : `${category.label} · ${difficulty.label}`}
              {challenge ? ` · 챌린지 ${Math.min(challenge.userTurns, challenge.targetTurns)}/${challenge.targetTurns}` : ''}
            </p>
          </div>
          {active ? <button type="button" className="btn btn-ghost btn-sm" onClick={studio.leaveSession} disabled={Boolean(busy)}><Icon name="refresh" /><span className="wide-only">새 대화</span></button> : null}
          <button type="button" className="btn btn-ghost btn-sm" aria-label="상황 바꾸기" onClick={onPick} disabled={Boolean(busy)}><Icon name="grid" /><span className="wide-only">상황 바꾸기</span></button>
        </header>

        <div ref={feed} className="chat-feed">
          {!active ? <Welcome studio={studio} voice={voice} /> : null}
          {lines.map((line) => <Bubble key={line.id} line={line} studio={studio} />)}
          {busy === 'chat' ? (
            <article className="msg ai"><div className={`bubble ${streaming ? '' : 'typing'}`} lang={studio.language}>{streaming || <><span /><span /><span /></>}</div></article>
          ) : null}
          {last?.role === 'user' && !busy ? (
            <div className="retry"><span>답을 받지 못했어요.</span><button type="button" className="btn btn-soft btn-sm" onClick={studio.retry}><Icon name="refresh" /> 다시 받기</button></div>
          ) : null}
        </div>

        {active ? (
          <div className="coach-bar">
            <button type="button" className="coach-btn" onClick={() => studio.setToolTab(toolTab === 'guide' ? null : 'guide')} aria-pressed={toolTab === 'guide'}><Icon name="target" /> 미션·표현</button>
            <button type="button" className="coach-btn" onClick={() => void studio.suggest()} disabled={Boolean(busy)}><Icon name="sparkles" /> 뭐라고 할까?</button>
            <button type="button" className="coach-btn" onClick={() => (active.summary ? studio.setToolTab('recap') : void studio.recap())} disabled={Boolean(busy) || said < 2}><Icon name="wave" /> 대화 요약</button>
            {active.challengeReview ? <button type="button" className="coach-btn" onClick={() => studio.setToolTab('challenge')}><Icon name="trophy" /> 결과 {active.challengeReview.score100}점</button> : null}
          </div>
        ) : null}
        {voice.phase !== 'off' ? <VoiceBar voice={voice} language={studio.language} /> : active ? <Composer studio={studio} voice={voice} /> : inHost ? (
          <div className="composer-foot lone">
            <button type="button" className="model-line" onClick={(event) => openHostModelMenu(event.currentTarget)}>
              <b>{studio.host.model || 'AI 연결·선택'}</b>{studio.host.level ? <span>{studio.host.level}</span> : null}<Icon name="chevron" />
            </button>
          </div>
        ) : null}
      </section>
      {toolTab ? <ToolsPanel studio={studio} tab={toolTab} onUse={use} /> : null}
    </div>
  );
}
