import { useEffect, useRef, useState } from 'react';
import { hush, listen, speak } from '../lib/voice';
import type { Studio } from './useStudio';

export type VoicePhase = 'off' | 'thinking' | 'speaking' | 'opening' | 'listening' | 'paused';

/**
 * A conversation by voice alone: the partner speaks, the microphone opens, and
 * what the learner says is sent as soon as they stop. Quiet twice in a row, or a
 * problem, pauses it.
 */
export function useVoiceChat(studio: Studio) {
  const [phase, setPhase] = useState<VoicePhase>('off');
  const [partial, setPartial] = useState('');
  const [problem, setProblem] = useState('');
  // The loop outlives renders, so it reads the newest studio through a ref.
  const now = useRef(studio);
  now.current = studio;
  const turn = useRef(0);
  const microphone = useRef<ReturnType<typeof listen> | null>(null);
  const quiet = useRef(0);

  /** Ends whatever is going on; loops from an earlier run see a newer number and stop. */
  const interrupt = () => {
    turn.current += 1;
    microphone.current?.cancel();
    microphone.current = null;
    hush();
    setPartial('');
    return turn.current;
  };
  const pause = (why = '') => {
    interrupt();
    setProblem(why);
    setPhase('paused');
  };

  const hear = (run: number) => {
    setPhase('opening');
    setProblem('');
    microphone.current = listen(now.current.language, {
      onReady: () => run === turn.current && setPhase('listening'),
      onPartial: (text) => {
        if (run !== turn.current) return;
        setPhase('listening');
        setPartial(text);
      },
      onFinal: (text) => {
        if (run !== turn.current) return;
        quiet.current = 0;
        setPartial('');
        setPhase('thinking');
        void now.current.send(text, { quiet: true }).then((reply) => (reply ? tell(run, reply) : run === turn.current && pause('답을 받지 못했어요.')));
      },
      onError: (text, silent) => {
        if (run !== turn.current) return;
        quiet.current += 1;
        if (silent && quiet.current < 2) hear(run);
        else pause(silent ? '들리는 말이 없어 잠시 멈췄어요.' : text);
      },
    });
  };

  const tell = async (run: number, line: string) => {
    if (run !== turn.current) return;
    setPhase('speaking');
    const trouble = await speak(line, now.current.language, now.current.settings);
    if (run !== turn.current) return;
    if (trouble) now.current.notify(trouble, 'error');
    // A finished challenge shows its result instead of listening again.
    if (now.current.active?.challengeReview) stop();
    else hear(run);
  };

  const start = async () => {
    const run = interrupt();
    quiet.current = 0;
    setProblem('');
    const last = now.current.active?.messages.at(-1);
    if (last?.role === 'assistant') {
      await tell(run, last.text);
      return;
    }
    if (last) {
      hear(run);
      return;
    }
    setPhase('thinking');
    const line = await now.current.startSession({ quiet: true });
    if (run !== turn.current) return;
    if (line) await tell(run, line);
    else setPhase('off');
  };

  const stop = () => {
    interrupt();
    setPhase('off');
  };

  useEffect(() => () => void interrupt(), []);
  useEffect(() => {
    if (studio.view !== 'practice' && phase !== 'off') stop();
  }, [studio.view]);

  useEffect(() => {
    window.speakupPause = () => {
      if (phase !== 'off') pause();
      else hush();
    };
  });

  return {
    phase, partial, problem, start, stop, pause: () => pause(),
    /** Skips the reading, or sends what was heard so far. */
    next: () => {
      if (phase === 'speaking') hear(interrupt());
      else if (phase === 'listening') microphone.current?.finish();
      else if (phase === 'paused') {
        quiet.current = 0;
        hear(interrupt());
      }
    },
  };
}

export type VoiceChat = ReturnType<typeof useVoiceChat>;
