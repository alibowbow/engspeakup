import { languageConfig } from '../data/languages';
import type { LearnLanguage, Settings } from '../types';
import { hostListen, hostSpeak, hostStopSpeaking, inHost, type ListenHandlers } from './host';
import { browserListen, isSpeechRecognitionSupported, speakText, stopSpeaking } from './speech';

/** Listening and reading aloud, through 들퍼레 when it hosts the page and the browser otherwise. */
export const canListen = () => inHost || isSpeechRecognitionSupported();

export const listen = (language: LearnLanguage, handlers: ListenHandlers) =>
  inHost ? hostListen(language, handlers) : browserListen(languageConfig(language).speechLang, handlers);

/** Resolves when the reading ends; the text explains a problem worth telling the learner. */
export async function speak(text: string, language: LearnLanguage, settings: Settings): Promise<string | undefined> {
  if (inHost) return hostSpeak(text, language, settings.speechRate);
  const config = languageConfig(language);
  const result = await speakText({
    text,
    apiKey: settings.apiKey.trim(),
    voiceName: settings.voiceName,
    rate: settings.speechRate,
    languageName: config.promptLabel,
    speechLang: config.speechLang,
  });
  if (result === 'none') return '이 브라우저에서 읽어 줄 음성을 찾지 못했어요.';
  // Without a key the browser voice is the normal voice, not a fallback worth a notice.
  if (result === 'browser-fallback-daily') return 'Gemini 음성의 오늘 한도를 다 써서 브라우저 음성으로 읽었어요.';
  return undefined;
}

export function hush() {
  if (inHost) hostStopSpeaking();
  else stopSpeaking();
}
