import { useEffect, useRef, useState } from 'react';
import { compareSpeech, type ShadowResult } from '../lib/pronunciation';
import { canListen, hush, listen } from '../lib/voice';
import type { ShadowLine, Studio } from '../hooks/useStudio';
import { Dialog, Icon, Ring } from './ui';

const verdict = (score: number) =>
  score >= 95 ? '또렷하게 전달됐어요' : score >= 75 ? '거의 다 들렸어요. 표시된 부분만 다시 해볼까요?' : score >= 40 ? '표시된 부분을 천천히 끊어 읽어 보세요' : '먼저 한 번 더 듣고 따라 해 보세요';

/** Hear a line, say it, and see which parts the speech recognizer understood. */
export function ShadowDialog({ studio, line }: { studio: Studio; line: ShadowLine }) {
  const [phase, setPhase] = useState<'idle' | 'playing' | 'opening' | 'listening'>('idle');
  const [heard, setHeard] = useState('');
  const [result, setResult] = useState<ShadowResult | null>(null);
  const [problem, setProblem] = useState('');
  const microphone = useRef<ReturnType<typeof listen> | null>(null);
  const open = useRef(true);

  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
      microphone.current?.cancel();
      hush();
    };
  }, []);

  const recording = phase === 'opening' || phase === 'listening';

  const play = async () => {
    if (phase === 'playing') {
      hush();
      return;
    }
    setPhase('playing');
    await studio.say(line.text, line.language);
    if (open.current) setPhase('idle');
  };
  const record = () => {
    if (recording) {
      microphone.current?.finish();
      return;
    }
    hush();
    setPhase('opening');
    setHeard('');
    setResult(null);
    setProblem('');
    microphone.current = listen(line.language, {
      onReady: () => setPhase('listening'),
      onPartial: setHeard,
      onFinal: (text) => {
        setPhase('idle');
        setHeard(text);
        setResult(compareSpeech(line.text, text, line.language, line.reading));
      },
      onError: (text) => {
        setPhase('idle');
        setProblem(text);
      },
    });
  };

  return (
    <Dialog title="따라 말하기" onClose={() => studio.setShadow(null)}>
      <p className="shadow-line" lang={line.language}>
        {result
          ? result.tokens.map((token, index) => <span key={index} className={token.heard ? 'heard' : 'missed'}>{token.text}{line.language === 'en' ? ' ' : ''}</span>)
          : line.text}
      </p>
      {line.reading && line.reading !== line.text ? <p className="shadow-reading" lang="ja">{line.reading}</p> : null}
      {line.meaningKo ? <p className="shadow-ko">{line.meaningKo}</p> : null}

      <div className="shadow-result" aria-live="polite">
        {recording ? <p className="shadow-heard" lang={line.language}>{heard || (phase === 'opening' ? '마이크를 켜고 있어요…' : '듣고 있어요. 말해 보세요')}</p> : null}
        {result ? (
          <>
            <div className="score-ring"><Ring value={result.score} color={result.score >= 75 ? 'var(--green)' : 'var(--amber)'} /><span className="num">{result.score}</span></div>
            <div><strong>{verdict(result.score)}</strong><p>들린 말: <span lang={line.language}>{heard}</span></p></div>
          </>
        ) : null}
        {problem ? <p className="shadow-problem">{problem}</p> : null}
      </div>

      <div className="row-actions center">
        <button type="button" className="btn btn-soft" onClick={() => void play()} disabled={recording}><Icon name={phase === 'playing' ? 'pause' : 'speaker'} /> {phase === 'playing' ? '멈추기' : '듣기'}</button>
        <button type="button" className={`btn ${recording ? 'btn-live' : 'btn-primary'}`} onClick={record} disabled={!canListen()}><Icon name="mic" /> {recording ? '다 말했어요' : result ? '다시 말하기' : '말하기'}</button>
      </div>
      <p className="hint center">{canListen() ? '숫자는 음성 인식이 알아들은 비율이에요. 억양 점수는 아니에요.' : '이 브라우저는 음성 인식이 없어 듣기만 할 수 있어요.'}</p>
    </Dialog>
  );
}
