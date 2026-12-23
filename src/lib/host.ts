import type { LearnLanguage } from '../types';

/**
 * The bridge to 들퍼레 (myaide) when SpeakUp runs inside its 나의학교 screen.
 *
 * The app answers with its own AI sign-in, microphone and voice, so this page
 * never sees a key or token and needs no network. Page to app goes through
 * SpeakUpApp.post(json); app to page through window.speakupReceive(message).
 * The Android side is SpeakUpPane.java in the myaide repository.
 */
interface NativeApp {
  post(json: string): void;
}

export interface HostState {
  model: string;
  level: string;
  /** An AI is connected and can answer. */
  ready: boolean;
}

type Incoming =
  | ({ type: 'state' } & HostState)
  | { type: 'ai.delta'; id: string; text: string }
  | { type: 'ai.done'; id: string; text: string }
  | { type: 'ai.error'; id: string; message: string }
  | { type: 'listen.ready'; id: string }
  | { type: 'listen.partial'; id: string; text: string }
  | { type: 'listen.final'; id: string; text: string }
  | { type: 'listen.error'; id: string; message: string; silent?: boolean }
  | { type: 'speak.done'; id: string; error?: string }
  | { type: 'file.text'; id: string; text: string }
  | { type: 'file.done'; id: string; message?: string };

declare global {
  interface Window {
    SpeakUpApp?: NativeApp;
    speakupReceive?: (message: Incoming) => void;
    /** Returns true when the page used the back gesture itself. */
    speakupBack?: () => boolean;
    /** The page is about to be covered: a voice conversation waits for the learner to come back. */
    speakupPause?: () => void;
  }
}

const native = typeof window === 'undefined' ? undefined : window.SpeakUpApp;
export const inHost = Boolean(native);

type Handler = (message: Incoming) => void;
const waiting = new Map<string, Handler>();
const stateListeners = new Set<(state: HostState) => void>();
let lastState: HostState = { model: '', level: '', ready: false };
let sequence = 0;

const post = (message: Record<string, unknown>) => native?.post(JSON.stringify(message));

if (native) {
  window.speakupReceive = (message) => {
    if (message.type === 'state') {
      lastState = { model: message.model, level: message.level, ready: message.ready };
      stateListeners.forEach((listener) => listener(lastState));
      return;
    }
    waiting.get(message.id)?.(message);
  };
}

/** Sends one request and routes its answers to handler until done() is called. */
function open(message: Record<string, unknown>, handler: (message: Incoming, done: () => void) => void): string {
  const id = `${Date.now().toString(36)}-${(sequence += 1)}`;
  const done = () => waiting.delete(id);
  waiting.set(id, (incoming) => handler(incoming, done));
  post({ ...message, id });
  return id;
}

export const hostState = () => lastState;

export function watchHost(listener: (state: HostState) => void): () => void {
  stateListeners.add(listener);
  post({ type: 'hello' });
  return () => stateListeners.delete(listener);
}

/** Opens the app's own model menu at the given element. */
export function openHostModelMenu(anchor: HTMLElement) {
  const box = anchor.getBoundingClientRect();
  post({ type: 'model', x: box.left, y: box.top, w: box.width, h: box.height });
}

export function hostAsk(instructions: string, input: string, onText?: (text: string) => void): Promise<string> {
  return new Promise((resolve, reject) => {
    let text = '';
    open({ type: 'ai', instructions, input }, (message, done) => {
      if (message.type === 'ai.delta') {
        text += message.text;
        onText?.(text);
      } else if (message.type === 'ai.done') {
        done();
        resolve(message.text || text);
      } else if (message.type === 'ai.error') {
        done();
        reject(new Error(message.message));
      }
    });
  });
}

export interface ListenHandlers {
  /** The microphone is open; words before this are lost. */
  onReady?: () => void;
  onPartial?: (text: string) => void;
  onFinal: (text: string) => void;
  /** silent: nothing was said, as opposed to a microphone or network problem. */
  onError: (message: string, silent: boolean) => void;
}

const SPEECH_LANG: Record<LearnLanguage, string> = { en: 'en-US', ja: 'ja-JP' };

export function hostListen(language: LearnLanguage, handlers: ListenHandlers): { finish: () => void; cancel: () => void } {
  const id = open({ type: 'listen', lang: SPEECH_LANG[language] }, (message, done) => {
    if (message.type === 'listen.ready') handlers.onReady?.();
    else if (message.type === 'listen.partial') handlers.onPartial?.(message.text);
    else if (message.type === 'listen.final') {
      done();
      handlers.onFinal(message.text);
    } else if (message.type === 'listen.error') {
      done();
      handlers.onError(message.message, Boolean(message.silent));
    }
  });
  return {
    finish: () => post({ type: 'listen.finish', id }),
    cancel: () => {
      waiting.delete(id);
      post({ type: 'listen.cancel', id });
    },
  };
}

let speaking: (() => void) | null = null;

/** Resolves when the app has finished reading aloud, or was told to stop. */
export function hostSpeak(text: string, language: LearnLanguage, rate: number): Promise<string | undefined> {
  hostStopSpeaking();
  return new Promise((resolve) => {
    const id = open({ type: 'speak', text, lang: SPEECH_LANG[language], rate }, (message, done) => {
      if (message.type !== 'speak.done') return;
      done();
      speaking = null;
      resolve(message.error);
    });
    speaking = () => {
      waiting.delete(id);
      speaking = null;
      resolve(undefined);
    };
  });
}

export function hostStopSpeaking() {
  if (!speaking) return;
  post({ type: 'speak.stop' });
  speaking();
}

/** Saves a file through Android's own dialog; resolves with a message when it could not. */
export const hostSaveFile = (name: string, text: string): Promise<string | undefined> =>
  new Promise((resolve) => {
    open({ type: 'file.save', name, text }, (message, done) => {
      if (message.type !== 'file.done') return;
      done();
      resolve(message.message);
    });
  });

/** Lets the learner pick a saved file; null when they closed the picker. */
export const hostOpenFile = (): Promise<string | null> =>
  new Promise((resolve, reject) => {
    open({ type: 'file.open' }, (message, done) => {
      if (message.type === 'file.text') {
        done();
        resolve(message.text);
      } else if (message.type === 'file.done') {
        done();
        if (message.message) reject(new Error(message.message));
        else resolve(null);
      }
    });
  });
